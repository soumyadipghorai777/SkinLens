import json
import re
import threading
import time
from dataclasses import replace
from pathlib import Path
from urllib.parse import parse_qs, quote_plus, unquote, urlparse

from playwright.sync_api import sync_playwright

from workers.image_pipeline.catalog import SupabaseCatalog
from workers.image_pipeline.config import load_settings
from workers.image_pipeline.models import JobResult
from workers.image_pipeline.pipeline import Pipeline, make_catalog
from workers.image_pipeline.serpapi import serpapi_search_product_page
from workers.image_pipeline.source_urls import is_product_url

# Keep concurrency single-threaded for browser reliability.
ALLOW_RETAILER = True
MIN_SCORE = 0.35
HEADLESS = True  # set False if you want to watch or solve a captcha
TIMEOUT_MS = 25000
DELAY_BETWEEN_PRODUCTS_MS = 1200

PREFERRED_DOMAINS = (
    "nykaa.com",
    "1mg.com",
    "clinikally.com",
    "purplle.com",
    "tirabeauty.com",
    "myntra.com",
    "amazon.in",
)

BAD_IMG_RE = re.compile(
    r"(\.svg(?:\?|$)|/logo|logo[-_]|banner|footer|header|icon|badge|payment|social|"
    r"facebook|instagram|youtube|whatsapp|sprite|avatar|placeholder|og_medicines)",
    re.I,
)

VALID_PRODUCT_IMAGE_COLUMNS = frozenset({
    "product_slug",
    "source_page_url",
    "source_image_url",
    "discovered_via",
    "rights_status",
    "rights_note",
    "match_score",
    "status",
    "reason",
    "storage_bucket",
    "storage_path",
    "public_url",
    "width",
    "height",
    "bytes",
    "format",
    "checksum",
    "phash",
})


class CachedCatalog:
    def __init__(self, inner):
        self._inner = inner
        self._products = inner.products()
        self._by_slug = {p.slug: p for p in self._products}
        self._lock = threading.Lock()

    def products(self):
        return self._products

    def get(self, slug):
        return self._by_slug.get(slug)

    def missing_images(self):
        return [p for p in self._products if not p.has_image]

    def update_image(self, slug, url, credit, status="published"):
        with self._lock:
            if isinstance(self._inner, SupabaseCatalog):
                self._inner.update_image(slug, url, credit, status)
            else:
                self._inner.update_image(slug, url, credit)

    def mark_image_status(self, slug, status):
        with self._lock:
            self._inner.mark_image_status(slug, status)

    def record_candidate(self, record):
        cleaned = {k: v for k, v in record.items() if k in VALID_PRODUCT_IMAGE_COLUMNS}
        with self._lock:
            self._inner.record_candidate(cleaned)


def normalize_image_url(url: str) -> str:
    url = url.strip()
    if url.startswith("//"):
        url = "https:" + url
    url = url.replace("{width}", "1000").replace("%7Bwidth%7D", "1000")
    url = re.sub(r"_(\d{2,3})x(\.(?:jpg|jpeg|png|webp))", r"_1000x\2", url, flags=re.I)
    return url


def is_homepage(url: str) -> bool:
    path = urlparse(url).path.strip("/")
    return path == ""


def _build_query(brand: str, name: str) -> str:
    b = (brand or "").strip()
    n = (name or "").strip()
    if b and n.lower().startswith(b.lower()):
        return f"{n} buy"
    return f"{b} {n} buy".strip()


def _unwrap_ddg_url(href: str) -> str:
    if "uddg=" in href:
        parsed = urlparse(href if href.startswith("http") else "https:" + href)
        target = parse_qs(parsed.query).get("uddg")
        if target:
            return unquote(target[0])
    return href


def _pick_best_url(links: list[dict]) -> str | None:
    candidates = []
    for item in links[:15]:
        raw = item.get("href") or ""
        href = _unwrap_ddg_url(raw)
        if not href.startswith("http"):
            continue
        host = urlparse(href).netloc.lower()
        if any(bad in host for bad in ("duckduckgo.com", "bing.com", "microsoft.com", "youtube.com")):
            continue
        if is_homepage(href):
            continue
        priority = 2 if any(d in host for d in PREFERRED_DOMAINS) else 1
        if any(seg in href.lower() for seg in ("/p/", "/product/", "/products/", "/drugs/", "/otc/")):
            priority += 2
        candidates.append((priority, href))

    if not candidates:
        return None
    candidates.sort(key=lambda x: x[0], reverse=True)
    return candidates[0][1]


def find_product_page_url(page, brand: str, name: str) -> str | None:
    """Search Bing (with Nykaa and DuckDuckGo fallbacks) for the exact product page URL."""
    query = _build_query(brand, name)
    clean_name = query.removesuffix(" buy").strip()

    # 1. Bing search (fast & reliable in India)
    try:
        page.goto(
            f"https://www.bing.com/search?q={quote_plus(query)}",
            wait_until="domcontentloaded",
            timeout=TIMEOUT_MS,
        )
        page.wait_for_timeout(800)
        bing_links = page.eval_on_selector_all(
            "li.b_algo h2 a",
            "els => els.map(e => ({href: e.href || '', text: e.innerText || ''}))",
        )
        best = _pick_best_url(bing_links)
        if best and is_product_url(best):
            return best
        serp = serpapi_search_product_page(brand, name)
        if serp:
            return serp
    except Exception:
        pass

    # 2. Direct Nykaa search fallback
    try:
        page.goto(
            f"https://www.nykaa.com/search/result/?q={quote_plus(clean_name)}",
            wait_until="domcontentloaded",
            timeout=TIMEOUT_MS,
        )
        page.wait_for_timeout(1500)
        nykaa_links = page.eval_on_selector_all(
            "a[href*='/p/']",
            "els => els.map(e => ({href: e.href || '', text: e.innerText || ''}))",
        )
        if nykaa_links:
            return nykaa_links[0]["href"]
    except Exception:
        pass

    # 3. DuckDuckGo HTML fallback (wrapped so timeouts don't kill the product)
    try:
        page.goto(
            f"https://html.duckduckgo.com/html/?q={quote_plus(query)}",
            wait_until="domcontentloaded",
            timeout=10000,
        )
        links = page.eval_on_selector_all(
            "a.result__a",
            "els => els.map(e => ({href: e.getAttribute('href') || '', text: e.innerText || ''}))",
        )
        return _pick_best_url(links)
    except Exception:
        return None


def extract_hero_image(page, product_url: str) -> str | None:
    """Open the exact product page and extract the best product hero image."""
    page.goto(product_url, wait_until="domcontentloaded", timeout=TIMEOUT_MS)
    page.wait_for_timeout(1500)  # let JS hydrate PDP gallery

    # 1. Try JSON-LD Product.image (most accurate)
    json_ld_imgs = page.evaluate("""() => {
        const out = [];
        for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
            try {
                const data = JSON.parse(s.textContent || '{}');
                const items = Array.isArray(data) ? data : [data, ...(data['@graph'] || [])];
                for (const item of items) {
                    if (!item || !item['@type']) continue;
                    const t = Array.isArray(item['@type']) ? item['@type'].join(' ') : String(item['@type']);
                    if (/Product/i.test(t) && item.image) {
                        const imgs = Array.isArray(item.image) ? item.image : [item.image];
                        for (const im of imgs) {
                            if (typeof im === 'string') out.push(im);
                            else if (im && im.url) out.push(im.url);
                        }
                    }
                }
            } catch {}
        }
        return out;
    }""")
    for url in json_ld_imgs:
        if url and not BAD_IMG_RE.search(url):
            return normalize_image_url(url)

    # 2. Try og:image / twitter:image
    meta_imgs = page.evaluate("""() => {
        const selectors = [
            'meta[property="og:image"]',
            'meta[property="og:image:secure_url"]',
            'meta[name="twitter:image"]',
        ];
        const out = [];
        for (const sel of selectors) {
            const el = document.querySelector(sel);
            if (el && el.content) out.push(el.content);
        }
        return out;
    }""")
    for url in meta_imgs:
        if url and not BAD_IMG_RE.search(url):
            return normalize_image_url(url)

    # 3. Fallback: largest rendered product image above the fold
    dom_imgs = page.evaluate("""() => {
        const imgs = Array.from(document.querySelectorAll('img'));
        return imgs
            .map(img => {
                const r = img.getBoundingClientRect();
                const src = img.currentSrc || img.src || img.getAttribute('data-src') || '';
                return {
                    src,
                    area: r.width * r.height,
                    w: img.naturalWidth || r.width,
                    h: img.naturalHeight || r.height,
                    top: r.top,
                };
            })
            .filter(i => i.src && i.w >= 300 && i.h >= 300 && i.top < 1200)
            .sort((a, b) => b.area - a.area);
    }""")
    for item in dom_imgs:
        src = item.get("src") or ""
        if src.startswith("http") and not BAD_IMG_RE.search(src):
            return normalize_image_url(src)

    return None


def main():
    settings = replace(
        load_settings(),
        mirror_local=False,
        allow_retailer=ALLOW_RETAILER,
        min_score=MIN_SCORE,
    )
    catalog = CachedCatalog(make_catalog(settings))
    targets = catalog.missing_images()

    if not targets:
        print("Every product already has an image.")
        return

    pipeline = Pipeline(settings, catalog=catalog)
    pipeline._all_brand_tokens()

    print(f"Processing {len(targets)} missing product(s) with Playwright...")
    started = time.monotonic()
    results = []
    counts = {}

    with sync_playwright() as p:
        # Uses installed Google Chrome to avoid headless_shell ICU errors on Windows.
        # Switch to channel="msedge" if you only have Edge, or remove channel= if using Playwright Chromium.
        browser = p.chromium.launch(headless=HEADLESS, channel="chrome")
        context = browser.new_context(
            viewport={"width": 1280, "height": 900},
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            ),
        )
        page = context.new_page()

        for i, product in enumerate(targets, 1):
            try:
                product_url = find_product_page_url(page, product.brand_name, product.name)
                if not product_url:
                    r = JobResult(product.slug, "failed", "playwright: no exact product page found")
                else:
                    image_url = extract_hero_image(page, product_url)
                    if not image_url:
                        r = JobResult(
                            product.slug,
                            "failed",
                            f"playwright: no hero image on {product_url}",
                            source_url=product_url,
                        )
                    else:
                        r = pipeline.process(
                            product.slug,
                            source_url=product_url,
                            image_url=image_url,
                            force=True,
                        )
            except Exception as err:
                r = JobResult(product.slug, "failed", f"playwright error: {err}")

            counts[r.status] = counts.get(r.status, 0) + 1
            print(f"[{i:>3}/{len(targets)}] [{r.status:<12}] {r.slug}: {r.message}")
            results.append({
                "slug": r.slug,
                "status": r.status,
                "message": r.message,
                "public_url": r.public_url,
                "source_url": r.source_url,
            })

            page.wait_for_timeout(DELAY_BETWEEN_PRODUCTS_MS)

        browser.close()

    report = Path("workers/.state/playwright_report.json")
    report.parent.mkdir(parents=True, exist_ok=True)
    report.write_text(
        json.dumps({"counts": counts, "items": results}, indent=2),
        encoding="utf-8",
    )
    print(f"\nDone in {time.monotonic() - started:.1f}s: {counts}")
    print(f"Report saved to {report}")


if __name__ == "__main__":
    main()
