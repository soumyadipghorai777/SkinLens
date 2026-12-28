"""Validate product source URLs so the image worker never starts from a homepage/banner."""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import urlparse

BAD_PATH_TOKENS = {
    "collections", "category", "categories", "search", "cart", "account",
    "login", "register", "about", "contact", "blog", "blogs", "home",
    "shop", "all", "offers", "deals",
}

PRODUCT_PATH_TOKENS = {
    "product", "products", "p", "dp", "otc", "drug", "drugs", "item", "items",
}


@dataclass
class SourceUrlCheck:
    url: str
    ok: bool
    reason: str


def check_source_url(url: str | None) -> SourceUrlCheck:
    if not url or not url.strip():
        return SourceUrlCheck(url or "", False, "blank source_url")
    parsed = urlparse(url.strip())
    if parsed.scheme not in {"http", "https"}:
        return SourceUrlCheck(url, False, "invalid scheme")
    host = (parsed.hostname or "").lower()
    if not host:
        return SourceUrlCheck(url, False, "missing host")
    path = parsed.path.strip("/")
    if path == "":
        return SourceUrlCheck(url, False, "homepage URL")
    segments = [seg for seg in path.split("/") if seg]
    lowered = [seg.lower() for seg in segments]
    if any(seg in BAD_PATH_TOKENS for seg in lowered) and not any(
        tok in lowered for tok in PRODUCT_PATH_TOKENS
    ):
        return SourceUrlCheck(url, False, "collection/category/search page")
    if not any(tok in lowered for tok in PRODUCT_PATH_TOKENS):
        # Could still be a product page with a slug like /minimalist-multi-vitamin
        if len(segments) == 1 and "-" in segments[0]:
            return SourceUrlCheck(url, True, "slug-style product URL")
        return SourceUrlCheck(url, False, "no product path token")
    return SourceUrlCheck(url, True, "ok")


def is_product_url(url: str | None) -> bool:
    return check_source_url(url).ok