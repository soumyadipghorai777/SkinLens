"""Discover candidate pack-image URLs on a product page."""

from __future__ import annotations

import html as html_lib
import json
import re
import time
from typing import Any

from urllib.parse import quote_plus, urlparse

from .config import Settings
from .models import ImageCandidate, ProductRecord
from .serpapi import serpapi_search_product_page
from .source_urls import check_source_url, is_product_url
from .util import bump_shopify_width, get_logger, host_of, normalize_url, token_set

META_IMAGE_KEYS = (
    "og:image",
    "og:image:secure_url",
    "og:image:url",
    "twitter:image",
    "twitter:image:src",
    "image",
)

ATTR_RE = re.compile(r"""([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))""")
META_RE = re.compile(r"<meta\b[^>]*>", re.IGNORECASE)
LINK_RE = re.compile(r"<link\b[^>]*>", re.IGNORECASE)
JSONLD_RE = re.compile(
    r"<script[^>]*type\s*=\s*[\"']application/ld\+json[\"'][^>]*>(.*?)</script>",
    re.IGNORECASE | re.DOTALL,
)
IMG_RE = re.compile(r"<img\b[^>]*>", re.IGNORECASE)


class DiscoveryError(RuntimeError):
    pass


def _parse_attrs(tag: str) -> dict[str, str]:
    attributes: dict[str, str] = {}
    for match in ATTR_RE.finditer(tag):
        key = match.group(1).lower()
        value = match.group(2) if match.group(2) is not None else (
            match.group(3) if match.group(3) is not None else match.group(4)
        )
        attributes[key] = html_lib.unescape(value or "").strip()
    return attributes


def _http_get(url: str, settings: Settings, *, accept: str, referer: str | None = None) -> tuple[bytes, str | None, str]:
    """GET with one polite retry. Returns (body, content_type, final_url)."""
    try:
        import httpx
    except ImportError as error:  # pragma: no cover
        raise RuntimeError("httpx is required for discovery: pip install -r requirements.txt") from error

    headers = {
        "User-Agent": settings.user_agent,
        "Accept": accept,
        "Accept-Language": "en-IN,en;q=0.9",
    }
    if referer:
        headers["Referer"] = referer

    last_error: Exception | None = None
    for attempt in range(2):
        try:
            response = httpx.get(
                url,
                headers=headers,
                follow_redirects=True,
                timeout=settings.request_timeout,
            )
            if response.status_code in (429, 500, 502, 503, 504) and attempt == 0:
                retry_after = response.headers.get("retry-after")
                delay = 1.2
                if retry_after and retry_after.strip().isdigit():
                    delay = min(3.0, float(retry_after))
                time.sleep(delay)
                continue
            if response.status_code >= 400:
                raise DiscoveryError(f"HTTP {response.status_code} for {url}")
            return response.content, response.headers.get("content-type"), str(response.url)
        except DiscoveryError:
            raise
        except Exception as error:  # network errors, timeouts
            last_error = error
            if attempt == 0:
                time.sleep(0.8)
                continue
    raise DiscoveryError(f"could not fetch {url}: {last_error}")


def fetch_html(url: str, settings: Settings) -> tuple[str, str]:
    """Fetch a product page. Returns (html, final_url)."""
    body, _content_type, final_url = _http_get(
        url,
        settings,
        accept="text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    )
    return body.decode("utf-8", errors="replace"), final_url


def fetch_binary(url: str, settings: Settings, referer: str | None = None) -> tuple[bytes, str | None]:
    body, content_type, _final = _http_get(
        url,
        settings,
        accept="image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8,*/*;q=0.5",
        referer=referer,
    )
    return body, content_type


def _collect_image_values(value: Any, out: list[str]) -> None:
    if isinstance(value, str):
        out.append(value)
    elif isinstance(value, dict):
        for key in ("url", "contentUrl", "contentURL", "thumbnailUrl"):
            if isinstance(value.get(key), str):
                out.append(value[key])
    elif isinstance(value, list):
        for item in value:
            _collect_image_values(item, out)


def _walk_json_ld(node: Any, out: list[str]) -> None:
    if isinstance(node, dict):
        for key, value in node.items():
            if key == "image":
                _collect_image_values(value, out)
            else:
                _walk_json_ld(value, out)
    elif isinstance(node, list):
        for item in node:
            _walk_json_ld(item, out)


def extract_candidates(html: str, page_url: str, product: ProductRecord) -> list[ImageCandidate]:
    """Extract candidate image URLs in descending order of trustworthiness."""
    found: list[ImageCandidate] = []
    seen: set[str] = set()

    def add(raw_url: str, origin: str, alt: str = "", width: int | None = None, height: int | None = None) -> None:
        raw_url = (raw_url or "").strip()
        if not raw_url or raw_url.startswith("data:"):
            return
        if raw_url.startswith("//"):
            raw_url = "https:" + raw_url
        url = normalize_url(raw_url, page_url)
        if not url:
            return
        url = _normalize_wix_url(bump_shopify_width(url, 1600))
        if url in seen:
            return
        if host_of(url) == host_of(page_url) and any(
            part in url.lower() for part in ("/cdn/shop/t/", "/assets/", "logo", "icon", "sprite")
        ):
            # Theme chrome, not a pack shot.
            if "logo" in url.lower() or "icon" in url.lower() or "sprite" in url.lower():
                return
        seen.add(url)
        found.append(ImageCandidate(url=url, origin=origin, alt=alt[:200], width=width, height=height))

    # 1. JSON-LD Product.image ------------------------------------------------
    for block in JSONLD_RE.findall(html):
        text = block.strip()
        if not text:
            continue
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            continue
        urls: list[str] = []
        _walk_json_ld(data, urls)
        for url in urls:
            add(url, "json-ld")

    # 2. Open Graph / Twitter card -------------------------------------------
    for tag in META_RE.findall(html):
        attributes = _parse_attrs(tag)
        key = (attributes.get("property") or attributes.get("name") or "").lower()
        if key in META_IMAGE_KEYS and attributes.get("content"):
            origin = "og:image" if key.startswith("og:") else ("twitter:image" if key.startswith("twitter:") else "og:image")
            add(attributes["content"], origin)

    # 3. <link rel="image_src"> ----------------------------------------------
    for tag in LINK_RE.findall(html):
        attributes = _parse_attrs(tag)
        if attributes.get("rel", "").lower() == "image_src":
            add(attributes.get("href") or attributes.get("content") or "", "image_src")

    # 4. Product-related <img> tags ------------------------------------------
    wanted = token_set(f"{product.brand_name} {product.slug.replace('-', ' ')} {product.name}")
    wanted = {token for token in wanted if len(token) >= 4}
    for tag in IMG_RE.findall(html):
        attributes = _parse_attrs(tag)
        src = (
            attributes.get("src")
            or attributes.get("data-src")
            or attributes.get("data-original")
            or attributes.get("data-lazy-src")
            or ""
        )
        if not src and attributes.get("srcset"):
            first = attributes["srcset"].split(",")[0].strip().split(" ")[0]
            src = first
        if not src or src.startswith("data:"):
            continue
        alt = attributes.get("alt", "")
        haystack = token_set(f"{src} {alt}")
        if wanted and not (wanted & haystack):
            continue
        width = int(attributes["width"]) if attributes.get("width", "").isdigit() else None
        height = int(attributes["height"]) if attributes.get("height", "").isdigit() else None
        add(src, "img", alt=alt, width=width, height=height)

    return found


def _normalize_wix_url(url: str) -> str:
    """Strip Wix CDN resize suffixes (`/v1/fill/...` or `/v1/fit/...`) to get the full-res image."""
    if "static.wixstatic.com/media/" in url and "/v1/" in url:
        return url.split("/v1/", 1)[0]
    return url


def _extract_shopify_images(
    product_obj: dict[str, Any],
    page_url: str,
    *,
    brand_name: str = "",
) -> list[ImageCandidate]:
    """Extract high-res images from a Shopify product JSON object."""
    results: list[ImageCandidate] = []
    seen: set[str] = set()
    title = str(product_obj.get("title") or "").strip()

    raw_images: list[dict[str, Any]] = []
    if isinstance(product_obj.get("images"), list):
        raw_images.extend(img for img in product_obj["images"] if isinstance(img, dict))
    featured = product_obj.get("image")
    if isinstance(featured, dict):
        raw_images.insert(0, featured)
    elif isinstance(featured, str) and featured.strip():
        raw_images.insert(0, {"src": featured.strip(), "alt": title})

    for img in raw_images:
        raw_src = str(img.get("src") or img.get("url") or "").strip()
        if not raw_src:
            continue
        if raw_src.startswith("//"):
            raw_src = "https:" + raw_src
        url = normalize_url(raw_src, page_url)
        if not url:
            continue
        url = _normalize_wix_url(bump_shopify_width(url, 1600))
        if url in seen:
            continue
        seen.add(url)
        raw_alt = str(img.get("alt") or title).strip()
        # Include the brand name & product title so match_score recognizes official
        # Shopify gallery images that use generic filenames like `4_23.jpg`.
        alt_parts = [p for p in (brand_name, title, raw_alt) if p]
        alt = " — ".join(dict.fromkeys(alt_parts))[:200]
        width = img.get("width") if isinstance(img.get("width"), int) else None
        height = img.get("height") if isinstance(img.get("height"), int) else None
        results.append(ImageCandidate(url=url, origin="json-ld", alt=alt, width=width, height=height))
    return results


def _try_shopify_product_json(
    page_url: str,
    settings: Settings,
    *,
    brand_name: str = "",
) -> tuple[list[ImageCandidate], str] | None:
    """Try `<product-url>.json` (supported by most Indian D2C Shopify stores)."""
    parsed = urlparse(page_url)
    if "/products/" not in parsed.path:
        return None
    clean_path = parsed.path.rstrip("/")
    if clean_path.endswith(".json"):
        json_url = page_url
    else:
        json_url = f"{parsed.scheme}://{parsed.netloc}{clean_path}.json"
    try:
        body, _ct, final_url = _http_get(json_url, settings, accept="application/json")
        payload = json.loads(body.decode("utf-8", errors="replace"))
    except Exception:
        return None
    product_obj = payload.get("product") if isinstance(payload, dict) else None
    if not isinstance(product_obj, dict):
        return None
    candidates = _extract_shopify_images(product_obj, final_url, brand_name=brand_name)
    if not candidates:
        return None
    return candidates, page_url


def _try_shopify_search_json(page_url: str, product: ProductRecord, settings: Settings) -> tuple[list[ImageCandidate], str] | None:
    """Fall back to Shopify predictive search API when a product URL 404s or moved."""
    parsed = urlparse(page_url)
    if not parsed.scheme or not parsed.netloc:
        return None
    query = product.short_name or product.name
    if not query:
        return None
    search_url = (
        f"{parsed.scheme}://{parsed.netloc}/search/suggest.json"
        f"?q={quote_plus(query)}&resources[type]=product&resources[limit]=5"
    )
    try:
        body, _ct, _final_url = _http_get(search_url, settings, accept="application/json")
        payload = json.loads(body.decode("utf-8", errors="replace"))
    except Exception:
        return None
    items = (
        payload.get("resources", {}).get("results", {}).get("products", [])
        if isinstance(payload, dict)
        else []
    )
    if not isinstance(items, list) or not items:
        return None

    wanted = token_set(f"{product.brand_name} {product.short_name} {product.name}")
    best_item: dict[str, Any] | None = None
    best_overlap = 0
    for item in items:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "")
        overlap = len(wanted & token_set(title))
        if overlap > best_overlap:
            best_overlap = overlap
            best_item = item

    if not best_item or best_overlap < 2:
        return None

    rel_url = str(best_item.get("url") or "")
    resolved_page = normalize_url(rel_url.split("?")[0], f"{parsed.scheme}://{parsed.netloc}/") or page_url
    direct = _try_shopify_product_json(resolved_page, settings, brand_name=product.brand_name)
    if direct:
        return direct

    candidates = _extract_shopify_images(best_item, resolved_page, brand_name=product.brand_name)
    if not candidates:
        return None
    return candidates, resolved_page


def _only_chrome_candidates(candidates: list[ImageCandidate]) -> bool:
    """True when discovery only found favicons, logos, or icons."""
    if not candidates:
        return True
    noise = ("favicon", "logo", "icon", "sprite")
    return all(any(hint in c.url.lower() for hint in noise) for c in candidates)


def discover_candidates(
    product: ProductRecord,
    settings: Settings,
    *,
    source_url: str | None = None,
    extra_urls: list[str] | None = None,
) -> tuple[list[ImageCandidate], str]:
    """Fetch product images via Shopify JSON, HTML scraping, or Shopify search fallback."""
    log = get_logger()
    page_url = source_url or product.source_url
    if not page_url:
        raise DiscoveryError(f"{product.slug}: no ingredient_source_url recorded")

    # Reject homepages/collection pages before scraping so we never grab a banner.
    if not is_product_url(page_url):
        fallback = serpapi_search_product_page(product.brand_name, product.name)
        if fallback:
            page_url = fallback
        else:
            raise DiscoveryError(f"{product.slug}: source URL is not a product page ({check_source_url(page_url).reason})")

    candidates: list[ImageCandidate] = []
    final_url = page_url
    html_error: DiscoveryError | None = None

    # 1. Fast path: Shopify product JSON (clean full-res images, handles many Indian D2C brands)
    shopify_direct = _try_shopify_product_json(page_url, settings, brand_name=product.brand_name)
    if shopify_direct:
        candidates, final_url = shopify_direct
        log.debug("%s: %d candidate(s) via Shopify JSON %s", product.slug, len(candidates), final_url)
    else:
        # 2. Standard HTML scraping (JSON-LD, og:image, image_src, <img>)
        try:
            html, final_url = fetch_html(page_url, settings)
            candidates = extract_candidates(html, final_url, product)
            log.debug("%s: %d candidate(s) from %s", product.slug, len(candidates), final_url)
        except DiscoveryError as error:
            html_error = error

        # 3. Fallback: Shopify predictive search (recovers when a product URL 404s,
        # moved, or only returned favicons/logos)
        if _only_chrome_candidates(candidates):
            shopify_search = _try_shopify_search_json(page_url, product, settings)
            if shopify_search:
                candidates, final_url = shopify_search
                log.debug("%s: %d candidate(s) via Shopify search %s", product.slug, len(candidates), final_url)
            elif html_error is not None:
                raise html_error

    for url in extra_urls or []:
        normalized = normalize_url(url, final_url)
        if normalized:
            candidates.insert(0, ImageCandidate(url=bump_shopify_width(normalized, 1600), origin="manual"))

    return candidates, final_url
