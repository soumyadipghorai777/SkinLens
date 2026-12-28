import io
import json
import os
import random
import re
import time
from urllib.parse import urlparse, urljoin

import pandas as pd
import requests
from bs4 import BeautifulSoup
from PIL import Image
from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout

# Optional AVIF support for older Pillow versions (< 11.3)
try:
    import pillow_avif  # noqa: F401
except ImportError:
    pass

# ---------------------------------------------------------------------------
# CONFIG
# ---------------------------------------------------------------------------
INPUT_CSV = r"C:\Users\Soumy\Downloads\products_rows.csv"  # Change to "products_rows.csv" if starting fresh
OUTPUT_CSV = "products_rows_final.csv"
IMG_DIR = "downloaded_images"
os.makedirs(IMG_DIR, exist_ok=True)

PRIORITY_DOMAINS = [
    "clinikally.com",
    "tatacliq.com",
    "pharmeasy.in",
    "apollopharmacy.in",
    "tirabeauty.com",
    "myntra.com",
    "purplle.com",
    "flipkart.com",
    "netmeds.com",
    "1mg.com",
    "nykaa.com",
    "amazon.in",
]

BAD_PATH_KEYWORDS = (
    "/search", "/collection", "/collections/", "/category/", "/brand/",
    "/tag/", "/blog", "/pages/", "/cart", "/account", "/login",
)

# Removed "default" to prevent false positives on valid CDN paths
BAD_IMG_WORDS = (
    "logo", "site-icons", "sprite", "placeholder",
    "banner", "badge", "1mg-logo", "favicon",
)

MIN_IMG_SIDE = 220

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "en-IN,en;q=0.9",
}

# ---------------------------------------------------------------------------
# URL & IMAGE VALIDATION HELPERS
# ---------------------------------------------------------------------------
def is_clean_img_url(url: str) -> bool:
    if not url:
        return False
    u = str(url).strip().lower()
    if not u.startswith("http") or u.startswith("data:"):
        return False
    path_no_query = u.split("?")[0]
    if path_no_query.endswith(".svg"):
        return False
    return not any(w in u for w in BAD_IMG_WORDS)


def is_homepage_or_bad(url: str) -> bool:
    if not url or pd.isna(url):
        return True
    u = str(url).strip()
    if not u.startswith("http"):
        return True
    parsed = urlparse(u)
    path = parsed.path.rstrip("/")
    if not path or path in ("/in", "/en", "/en-in"):
        return True
    if any(k in path.lower() for k in BAD_PATH_KEYWORDS):
        return True
    return False


def domain_score(url: str) -> int:
    host = urlparse(url).netloc.lower()
    for idx, dom in enumerate(PRIORITY_DOMAINS):
        if dom in host:
            return len(PRIORITY_DOMAINS) - idx + 10
    return 19  # Official brand Shopify sites score above 1mg/Nykaa/Amazon


def is_valid_product_url(url: str) -> bool:
    if is_homepage_or_bad(url):
        return False
    u = url.lower()
    if "clinikally.com" in u and "/products/" in u:
        return True
    if "tatacliq.com" in u and "/p-" in u:
        return True
    if "pharmeasy.in" in u and "/products/" in u:
        return True
    if "apollopharmacy.in" in u and "/otc/" in u:
        return True
    if "tirabeauty.com" in u and "/product/" in u:
        return True
    if "myntra.com" in u and u.endswith("/buy"):
        return True
    if "flipkart.com" in u and "/p/" in u:
        return True
    if "netmeds.com" in u and ("/non-prescriptions/" in u or "/prescriptions/" in u):
        return True
    if "bigbasket.com" in u and "/pd/" in u:
        return True
    if "1mg.com" in u and ("/otc/" in u or "/drugs/" in u):
        return True
    if "nykaa.com" in u and "/p/" in u:
        return True
    if "amazon.in" in u and ("/dp/" in u or "/gp/product/" in u):
        return True
    if "/products/" in u or "/product/" in u or "/p/" in u or "/pd/" in u:
        return True
    return False


def search_exact_url(product_name: str, extra_filter: str = "") -> str | None:
    """Search via ddgs with cleaner, less throttled queries."""
    try:
        from ddgs import DDGS
    except ImportError:
        try:
            from duckduckgo_search import DDGS
        except ImportError:
            print("   [ERROR] Install ddgs first: pip install ddgs")
            return None

    short_name = re.sub(r"\s+(SPF|PA\+|with|for|\().*", "", product_name, flags=re.I).strip()
    queries = [
        f"{product_name} {extra_filter}".strip(),
        f"{short_name} sunscreen india {extra_filter}".strip(),
        f"{short_name} buy online {extra_filter}".strip(),
    ]

    candidates = []
    try:
        with DDGS() as ddgs:
            for q in queries:
                try:
                    results = list(ddgs.text(q, max_results=10))
                    for r in results:
                        href = r.get("href") or r.get("url") or ""
                        if is_valid_product_url(href):
                            candidates.append(href)
                    if candidates:
                        break
                except Exception as e:
                    print(f"   [SEARCH WARN] {type(e).__name__}: {e}")
                time.sleep(random.uniform(2.0, 3.8))
    except Exception as e:
        print(f"   [SEARCH ERR] {type(e).__name__}: {e}")
        return None

    if not candidates:
        return None

    candidates.sort(key=domain_score, reverse=True)
    return candidates[0]


# ---------------------------------------------------------------------------
# IMAGE EXTRACTION
# ---------------------------------------------------------------------------
def _extract_ld_json_image(raw_text: str, page_url: str) -> str | None:
    try:
        data = json.loads(raw_text)
    except Exception:
        return None

    stack = [data]
    while stack:
        node = stack.pop()
        if isinstance(node, list):
            stack.extend(node)
        elif isinstance(node, dict):
            node_type = str(node.get("@type", "")).lower()
            if "product" in node_type and node.get("image"):
                img = node["image"]
                img_url = img[0] if isinstance(img, list) else img
                if isinstance(img_url, dict):
                    img_url = img_url.get("url", "")
                cand = urljoin(page_url, str(img_url))
                if is_clean_img_url(cand):
                    return cand
            if "@graph" in node and isinstance(node["@graph"], list):
                stack.extend(node["@graph"])
    return None


def extract_image_from_html(html: str, page_url: str) -> str | None:
    """Fast extraction via BeautifulSoup (og:image -> twitter:image -> JSON-LD)."""
    soup = BeautifulSoup(html, "html.parser")

    for attr, val in (("property", "og:image"), ("name", "twitter:image"), ("property", "twitter:image")):
        tag = soup.find("meta", attrs={attr: val})
        if tag and tag.get("content"):
            cand = urljoin(page_url, tag["content"].strip())
            if is_clean_img_url(cand):
                return cand

    for script in soup.find_all("script", type="application/ld+json"):
        cand = _extract_ld_json_image(script.string or "", page_url)
        if cand:
            return cand

    return None


def try_requests_image_url(page_url: str) -> str | None:
    try:
        r = requests.get(page_url, headers=HEADERS, timeout=12)
        if r.status_code == 200 and r.text:
            return extract_image_from_html(r.text, page_url)
    except Exception:
        pass
    return None


def extract_image_url_from_page(page, page_url: str) -> str | None:
    """Pull product image from rendered Playwright DOM."""
    # 1. og:image / twitter:image
    for selector in (
        'meta[property="og:image"]',
        'meta[name="twitter:image"]',
        'meta[property="twitter:image"]',
    ):
        try:
            tag = page.locator(selector).first
            if tag.count() > 0:
                content = tag.get_attribute("content")
                if content and content.strip():
                    cand = urljoin(page_url, content.strip())
                    if is_clean_img_url(cand):
                        return cand
        except Exception:
            pass

    # 2. JSON-LD Product schema (supports @graph)
    try:
        scripts = page.locator('script[type="application/ld+json"]').all_inner_texts()
        for raw in scripts:
            cand = _extract_ld_json_image(raw, page_url)
            if cand:
                return cand
    except Exception:
        pass

    # 3. Largest visible non-logo raster image (reads srcset & data-src too)
    try:
        best = page.evaluate(r"""() => {
            const imgs = Array.from(document.querySelectorAll('img'));
            let bestUrl = null;
            let bestArea = 0;

            for (const img of imgs) {
                const srcset = img.getAttribute('srcset') || '';
                let srcsetBest = '';
                if (srcset) {
                    const parts = srcset.split(',').map(s => s.trim()).filter(Boolean);
                    if (parts.length > 0) {
                        srcsetBest = parts[parts.length - 1].split(/\s+/)[0];
                    }
                }
                const src =
                    srcsetBest ||
                    img.currentSrc ||
                    img.getAttribute('data-src') ||
                    img.getAttribute('data-lazy-src') ||
                    img.src ||
                    '';

                if (!src || src.startsWith('data:')) continue;
                if (/logo|site-icons|sprite|placeholder|banner|badge|1mg-logo|favicon/i.test(src)) continue;
                if (/\.svg(\?|$)/i.test(src)) continue;

                const rect = img.getBoundingClientRect();
                const w = Math.max(img.naturalWidth || 0, rect.width || 0);
                const h = Math.max(img.naturalHeight || 0, rect.height || 0);
                if (w < 180 || h < 180) continue;

                const area = w * h;
                if (area > bestArea) {
                    bestArea = area;
                    bestUrl = src;
                }
            }
            return bestUrl;
        }""")
        if best:
            cand = urljoin(page_url, best)
            if is_clean_img_url(cand):
                return cand
    except Exception:
        pass

    return None


def download_and_validate_image(img_url: str, slug: str, referer: str) -> str | None:
    """Download image (supports jpg/png/webp/avif), validate, save as <slug>.jpg."""
    if not is_clean_img_url(img_url):
        return None

    headers = dict(HEADERS)
    headers["Referer"] = referer

    try:
        resp = requests.get(img_url, headers=headers, timeout=20)
        resp.raise_for_status()
        ctype = resp.headers.get("Content-Type", "").lower()
        path_no_query = img_url.lower().split("?")[0]
        if "svg" in ctype or not (
            ctype.startswith("image/")
            or path_no_query.endswith((".jpg", ".jpeg", ".png", ".webp", ".avif"))
        ):
            return None

        img = Image.open(io.BytesIO(resp.content))
        if min(img.size) < MIN_IMG_SIDE:
            return None

        if img.mode in ("RGBA", "LA", "P"):
            bg = Image.new("RGB", img.size, (255, 255, 255))
            img = img.convert("RGBA")
            bg.paste(img, mask=img.split()[-1])
            img = bg
        else:
            img = img.convert("RGB")

        out_path = os.path.join(IMG_DIR, f"{slug}.jpg")
        img.save(out_path, "JPEG", quality=92, optimize=True)
        return out_path
    except Exception:
        return None


def fetch_image_with_playwright(page, url: str) -> tuple[str | None, str | None]:
    """Open url, wait for JS/lazy images to load, scroll slightly, then extract."""
    try:
        page.goto(url, wait_until="domcontentloaded", timeout=30000)
        try:
            page.wait_for_load_state("networkidle", timeout=6000)
        except Exception:
            pass
        # Trigger lazy-loaded gallery images
        try:
            page.evaluate("window.scrollTo(0, 350)")
        except Exception:
            pass
        page.wait_for_timeout(1500)
        return extract_image_url_from_page(page, url), None
    except PWTimeout:
        return None, "page_timeout"
    except Exception as e:
        return None, str(e)


# ---------------------------------------------------------------------------
# MAIN
# ---------------------------------------------------------------------------
def main():
    df = pd.read_csv(INPUT_CSV)

    for col in ("local_image_path", "scrape_status"):
        if col not in df.columns:
            df[col] = ""

    # Auto-resume from previous OUTPUT_CSV if present
    if os.path.exists(OUTPUT_CSV):
        prev = pd.read_csv(OUTPUT_CSV)
        for col in ("ingredient_source_url", "local_image_path", "scrape_status"):
            if col in prev.columns and len(prev) == len(df):
                df[col] = prev[col]

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=[
                "--disable-blink-features=AutomationControlled",
                "--disable-http2",
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--disable-gpu",
            ],
        )
        context = browser.new_context(
            user_agent=HEADERS["User-Agent"],
            viewport={"width": 1366, "height": 768},
            locale="en-IN",
        )
        page = context.new_page()
        page.set_default_timeout(30000)

        total = len(df)
        for idx, row in df.iterrows():
            pid = row["id"]
            name = str(row["name"]).strip()
            slug = re.sub(r"[^a-zA-Z0-9_-]", "-", str(row["slug"]).strip())
            current_url = str(row.get("ingredient_source_url", "")).strip()
            existing_img = os.path.join(IMG_DIR, f"{slug}.jpg")

            # Skip rows already downloaded successfully
            if os.path.exists(existing_img) and not is_homepage_or_bad(current_url):
                df.at[idx, "local_image_path"] = existing_img
                df.at[idx, "scrape_status"] = "ok"
                continue

            # Step 1: Resolve exact product URL if homepage/missing
            target_url = current_url
            if is_homepage_or_bad(target_url):
                print(f"[{idx+1}/{total}] Searching URL for ID {pid}: {name}")
                found = search_exact_url(name)
                if found:
                    target_url = found
                    df.at[idx, "ingredient_source_url"] = found
                else:
                    df.at[idx, "scrape_status"] = "url_not_found"
                    print("   -> [MISS] No exact product URL found")
                    continue

            # Step 2: Fast requests extraction first, then Playwright
            img_url = try_requests_image_url(target_url)
            err = None
            if not img_url:
                img_url, err = fetch_image_with_playwright(page, target_url)

            # Step 3: Fallback search if blocked or still no image
            if (not img_url) and any(d in target_url.lower() for d in ("nykaa.com", "amazon.in", "1mg.com", "pharmeasy.in")):
                print(f"   -> [NO IMG/BLOCKED] Retrying alt retailer for ID {pid}...")
                fallback_url = search_exact_url(name, extra_filter="-site:nykaa.com -site:amazon.in -site:1mg.com")
                if fallback_url and fallback_url != target_url:
                    target_url = fallback_url
                    df.at[idx, "ingredient_source_url"] = fallback_url
                    img_url = try_requests_image_url(target_url)
                    if not img_url:
                        img_url, err = fetch_image_with_playwright(page, target_url)

            if not img_url:
                status = err[:40] if err else "no_image_found"
                df.at[idx, "scrape_status"] = status
                print(f"[{idx+1}/{total}] [FAIL] ID {pid} ({status}): {target_url}")
                continue

            # Step 4: Download, validate, and save as <slug>.jpg
            saved = download_and_validate_image(img_url, slug, target_url)
            if saved:
                df.at[idx, "local_image_path"] = saved
                df.at[idx, "scrape_status"] = "ok"
                print(f"[{idx+1}/{total}] [OK] ID {pid} -> {saved}")
            else:
                df.at[idx, "scrape_status"] = "img_download_failed"
                print(f"[{idx+1}/{total}] [DL FAIL] ID {pid}: {img_url}")

            if (idx + 1) % 10 == 0:
                df.to_csv(OUTPUT_CSV, index=False)

            time.sleep(random.uniform(1.0, 2.0))

        browser.close()

    df.to_csv(OUTPUT_CSV, index=False)
    ok_count = (df["scrape_status"] == "ok").sum()
    print(f"\nDone! {ok_count}/{total} images saved to '{IMG_DIR}/'. Updated CSV: '{OUTPUT_CSV}'.")


if __name__ == "__main__":
    main()
