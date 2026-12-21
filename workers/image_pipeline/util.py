"""Shared helpers: logging, hashing, safe file writes, URL and token utilities."""

from __future__ import annotations

import hashlib
import logging
import os
import re
import tempfile
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit

LOGGER_NAME = "skinlens.images"

# Words that carry no product-identifying signal. Deliberately conservative:
# numbers ("50") and finish words ("matte") stay, because they help distinguish
# two SKUs from the same brand.
STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "co", "com", "for", "from",
    "in", "inc", "is", "it", "ltd", "of", "on", "or", "the", "to", "with",
    "www", "http", "https", "html", "htm", "php", "jpg", "jpeg", "png", "webp",
    "image", "images", "img", "photo", "product", "products", "cdn", "static",
    "media", "assets", "files", "uploads",
    # query-string noise
    "v", "w", "h", "q", "width", "height", "quality", "format", "fit", "crop",
    "auto", "dpr", "version", "id",
}

GENERIC_PRODUCT_WORDS = {
    "spf", "pa", "sunscreen", "sun", "screen", "sunblock", "lotion", "cream",
    "gel", "fluid", "serum", "new", "pack", "size", "ml", "gm", "g", "oz",
}

TWO_LEVEL_SUFFIXES = {
    "co.in", "co.uk", "co.jp", "co.nz", "co.za", "co.kr", "com.au", "com.br",
    "com.mx", "com.sg", "com.tr", "com.cn", "com.my", "com.ph", "com.pk",
    "net.in", "org.in", "ac.in", "gov.in", "edu.in",
}


def configure_logging(verbose: bool = False) -> logging.Logger:
    logger = logging.getLogger(LOGGER_NAME)
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(asctime)s  %(levelname)-7s  %(message)s", "%H:%M:%S"))
        logger.addHandler(handler)
    logger.setLevel(logging.DEBUG if verbose else logging.INFO)
    logger.propagate = False
    return logger


def get_logger() -> logging.Logger:
    return logging.getLogger(LOGGER_NAME)


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def ensure_dir(path: Path) -> Path:
    path.mkdir(parents=True, exist_ok=True)
    return path


def atomic_write_bytes(path: Path, data: bytes) -> None:
    """Write bytes via a temp file in the same directory, then replace."""
    ensure_dir(path.parent)
    fd, tmp_name = tempfile.mkstemp(dir=str(path.parent), prefix=f".{path.name}.", suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
        os.replace(tmp_name, path)
    except BaseException:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def atomic_write_text(path: Path, text: str, encoding: str = "utf-8", bom: bool = False) -> None:
    payload = text.encode("utf-8")
    if bom:
        payload = b"\xef\xbb\xbf" + payload
    atomic_write_bytes(path, payload)


def read_text_with_bom(path: Path) -> tuple[str, bool]:
    """Read a UTF-8 text file and report whether it started with a BOM."""
    raw = path.read_bytes()
    has_bom = raw.startswith(b"\xef\xbb\xbf")
    if has_bom:
        raw = raw[3:]
    return raw.decode("utf-8"), has_bom


def tokenize(value: str | None) -> list[str]:
    if not value:
        return []
    cleaned = re.sub(r"[^a-z0-9]+", " ", value.lower())
    return [token for token in cleaned.split() if token and token not in STOPWORDS]


def token_set(value: str | None) -> set[str]:
    return set(tokenize(value))


def registrable_domain(host: str | None) -> str:
    host = (host or "").strip().lower().strip(".")
    if not host:
        return ""
    if host.startswith("www."):
        host = host[4:]
    parts = [part for part in host.split(".") if part]
    if len(parts) <= 2:
        return ".".join(parts)
    last_two = ".".join(parts[-2:])
    if last_two in TWO_LEVEL_SUFFIXES:
        return ".".join(parts[-3:])
    return last_two


def host_of(url: str | None) -> str:
    if not url:
        return ""
    try:
        return (urlsplit(url).hostname or "").lower()
    except ValueError:
        return ""


def domain_of(url: str | None) -> str:
    return registrable_domain(host_of(url))


def normalize_url(url: str, base: str | None = None) -> str:
    """Resolve relative URLs, drop fragments and common tracking params."""
    if not url:
        return ""
    absolute = urljoin(base or "", url.strip())
    try:
        parts = urlsplit(absolute)
    except ValueError:
        return ""
    if parts.scheme not in ("http", "https"):
        return ""
    query = [
        (key, value)
        for key, value in parse_qsl(parts.query, keep_blank_values=True)
        if not key.lower().startswith(("utm_", "gclid", "fbclid", "ref", "source"))
    ]
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), ""))


def bump_shopify_width(url: str, width: int = 1600) -> str:
    """Shopify CDN URLs accept ?width=; ask for a usable resolution."""
    try:
        parts = urlsplit(url)
    except ValueError:
        return url
    if not any(host in parts.netloc for host in ("shopify", "speedsize")):
        return url
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    if "width" in query:
        try:
            if int(query["width"]) >= width:
                return url
        except ValueError:
            pass
        query["width"] = str(width)
        return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))
    return url


def looks_like_image_url(url: str) -> bool:
    path = urlsplit(url).path.lower()
    return path.endswith((".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"))


def human_bytes(size: int) -> str:
    value = float(size)
    for unit in ("B", "KB", "MB", "GB"):
        if value < 1024 or unit == "GB":
            return f"{value:.0f} {unit}" if unit == "B" else f"{value:.1f} {unit}"
        value /= 1024
    return f"{value:.1f} GB"


def truncate(value: str, limit: int = 90) -> str:
    value = " ".join((value or "").split())
    return value if len(value) <= limit else value[: limit - 1] + "…"
