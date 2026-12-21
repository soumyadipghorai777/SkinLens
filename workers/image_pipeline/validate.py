"""Candidate validation: does this image really show this product?

`inspect_image` answers "is this a usable raster image?" (magic bytes, Pillow
decode, size, aspect ratio).

`match_score` answers "does this file look like *this* product?" using only
signals available before a human looks at it: the URL path/filename and the
image's alt text. It deliberately refuses to guess when another brand's name
appears and this product's does not (e.g. a "related products" carousel).
"""

from __future__ import annotations

import io
from typing import Any

from .config import Settings
from .models import ImageCandidate, ProductRecord
from .util import token_set, truncate

GENERIC_PRODUCT_WORDS = {
    "spf", "pa", "sunscreen", "sun", "screen", "sunblock", "lotion", "cream",
    "gel", "fluid", "serum", "new", "pack", "size", "ml", "gm", "g", "oz",
}

BAD_URL_HINTS = {"logo", "icon", "favicon", "sprite", "placeholder", "banner", "badge", "payment"}


def candidate_text(candidate: ImageCandidate) -> str:
    return f"{candidate.url} {candidate.alt}"


def brand_tokens(product: ProductRecord) -> set[str]:
    tokens: set[str] = set()
    tokens |= token_set(product.brand_name)
    tokens |= token_set(product.brand_slug.replace("-", " "))
    tokens |= token_set(product.brand_name.replace("'", "").replace("&", " "))
    if product.brand_website:
        root = product.brand_website.split("//")[-1].split("/")[0].split(".")[0]
        tokens |= token_set(root)
    return {token for token in tokens if len(token) >= 3}


def distinctive_tokens(product: ProductRecord) -> set[str]:
    """Product-specific words that separate this SKU from its siblings."""
    brands = brand_tokens(product)
    all_tokens = token_set(product.name) | token_set(product.short_name)
    distinctive = {token for token in all_tokens - brands - GENERIC_PRODUCT_WORDS if len(token) >= 2}
    if distinctive:
        return distinctive
    return {token for token in all_tokens - brands if len(token) >= 2}


def _attribute_bonus(product: ProductRecord, tokens: set[str]) -> float:
    checks: list[bool] = []
    spf_digits = "".join(ch for ch in (product.spf or "") if ch.isdigit())
    if spf_digits:
        checks.append(spf_digits in tokens)
    if product.size_value:
        checks.append(product.size_value.lower() in tokens)
    if not checks:
        return 0.5
    return 1.0 if any(checks) else 0.0


def match_score(product: ProductRecord, candidate: ImageCandidate) -> float:
    text = candidate_text(candidate)
    tokens = token_set(text)

    if tokens & BAD_URL_HINTS:
        return 0.0

    brands = brand_tokens(product)
    distinctive = distinctive_tokens(product)
    brand_hit = 1.0 if brands & tokens else 0.0
    coverage = (len(distinctive & tokens) / len(distinctive)) if distinctive else 0.5

    # Exact slug in the image URL is the strongest possible filename signal.
    if product.slug and product.slug.lower() in text.lower():
        return 1.0

    if brand_hit == 0.0 and coverage == 0.0:
        return 0.0

    score = 0.40 * brand_hit + 0.45 * coverage + 0.15 * _attribute_bonus(product, tokens)
    return round(min(1.0, max(0.0, score)), 3)


def cross_brand_conflict(
    product: ProductRecord,
    candidate: ImageCandidate,
    all_brand_tokens: dict[str, set[str]],
) -> str | None:
    """Return the foreign brand whose distinctive name appears, if any."""
    tokens = token_set(candidate_text(candidate))
    own = brand_tokens(product)
    if own & tokens:
        return None

    for brand_slug, foreign in all_brand_tokens.items():
        if brand_slug == product.brand_slug:
            continue
        # Only long, distinctive tokens — avoids "plum" matching "plum cake" etc.
        hits = {token for token in foreign if len(token) >= 5} & tokens
        if hits:
            return sorted(hits)[0]
    return None


# -- raster checks ---------------------------------------------------------

SNIFF_TYPES = {
    "JPEG": ("image/jpeg", ".jpg"),
    "PNG": ("image/png", ".png"),
    "WEBP": ("image/webp", ".webp"),
    "AVIF": ("image/avif", ".avif"),
    "GIF": ("image/gif", ".gif"),
}
ALLOWED_CONTENT_TYPES = {
    "image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif", "image/gif",
}


def inspect_image(
    data: bytes,
    content_type: str | None,
    settings: Settings,
    *,
    enforce_min_size: bool = True,
) -> tuple[bool, str, int, int, str | None]:
    """Return (ok, reason, width, height, format).

    ``enforce_min_size`` is True for images discovered on the web (where tiny
    thumbnails are useless) and False for files an operator supplied directly.
    """
    if not data:
        return False, "empty response", 0, 0, None
    if len(data) > settings.max_bytes:
        return False, f"file too large ({len(data)} bytes)", 0, 0, None

    head = data.lstrip()[:64].lower()
    if head.startswith(b"<") or b"<svg" in head or b"<html" in head:
        return False, "not a raster image (HTML/SVG body)", 0, 0, None

    declared = (content_type or "").split(";")[0].strip().lower()
    if declared and declared not in ALLOWED_CONTENT_TYPES and declared != "application/octet-stream":
        return False, f"unexpected content-type {declared!r}", 0, 0, None

    try:
        from PIL import Image
    except ImportError:
        return False, "Pillow is not installed", 0, 0, None

    try:
        probe = Image.open(io.BytesIO(data))
        probe.verify()
        image = Image.open(io.BytesIO(data))
        image.load()
        width, height = image.size
        fmt = (image.format or "").upper()
    except Exception as error:  # Pillow raises a wide range of decode errors
        return False, f"could not decode image ({type(error).__name__})", 0, 0, None

    if fmt not in SNIFF_TYPES:
        return False, f"unsupported image format {fmt or 'unknown'}", 0, 0, None
    if enforce_min_size and (width < settings.min_width or height < settings.min_height):
        return False, f"image too small ({width}x{height})", width, height, fmt

    ratio = width / height if height else 0
    if ratio < 0.2 or ratio > 5.0:
        return False, f"unusual aspect ratio ({width}x{height})", width, height, fmt

    return True, "ok", width, height, fmt


def summarise_candidate(candidate: ImageCandidate) -> dict[str, Any]:
    return {
        "url": candidate.url,
        "origin": candidate.origin,
        "alt": truncate(candidate.alt, 160),
    }
