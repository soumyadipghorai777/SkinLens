"""Image optimisation: normalise, downscale and re‑encode to WebP or AVIF."""

from __future__ import annotations

import io
from typing import Optional

from .config import Settings
from .models import ProcessedImage
from .util import sha256_hex


class OptimizeError(RuntimeError):
    pass


def _avif_available() -> bool:
    """Return True when Pillow can encode .avif files."""
    try:
        from PIL import Image
        test = Image.new("RGBA", (1, 1))
        import io
        buf = io.BytesIO()
        test.save(buf, format="AVIF", quality=82)
        return True
    except Exception:  # pragma: no cover
        return False


def _save_as(image: object, fmt: str, quality: int) -> tuple[bytes, str]:
    """Save *image* as *fmt* and return (binary_data, mime_type)."""
    buf = io.BytesIO()
    if fmt == "AVIF":
        image.save(buf, format="AVIF", quality=quality, method=6)
        return buf.getvalue(), "image/avif"
    if fmt == "WEBP":
        image.save(buf, format="WEBP", quality=quality, method=6)
        return buf.getvalue(), "image/webp"
    if fmt == "JPEG":
        rgb = image.convert("RGB") if hasattr(image, "convert") else image
        rgb.save(buf, format="JPEG", quality=quality + 4, optimize=True, progressive=True)
        return buf.getvalue(), "image/jpeg"
    raise ValueError(f"unknown format {fmt}")


def optimize(data: bytes, settings: Settings) -> ProcessedImage:
    """Return the smallest of AVIF / WebP / JPEG as *ProcessedImage*.

    The returned object carries the chosen format's data and extension.
    A new attribute ``dual_store`` notifies the caller that both WebP and AVIF
    were generated (the caller may persist both if it wishes).
    """

    try:
        from PIL import Image, ImageOps
    except ImportError as error:  # pragma: no cover
        raise OptimizeError("Pillow is required: pip install -r requirements.txt") from error

    try:
        image = Image.open(io.BytesIO(data))
        image.load()
        image = ImageOps.exif_transpose(image)
    except Exception as error:
        raise OptimizeError(f"could not open image: {error}") from error

    # Normalise alpha handling.
    has_alpha = image.mode in ("RGBA", "LA", "PA") or (
        image.mode == "P" and "transparency" in image.info
    )
    if has_alpha:
        image = image.convert("RGBA")
    elif image.mode != "RGB":
        image = image.convert("RGB")

    original_width, original_height = image.size

    max_side = max(1, settings.target_width)
    if max(image.size) > max_side:
        image.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)

    # Generate WebP and AVIF, track file sizes.
    webp_data: Optional[bytes] = None
    avif_data: Optional[bytes] = None
    webp_size: Optional[int] = None
    avif_size: Optional[int] = None

    # WebP (always available).
    try:
        buf = io.BytesIO()
        image.save(buf, format="WEBP", quality=settings.webp_quality, method=6)
        webp_data = buf.getvalue()
        webp_size = len(webp_data)
    except Exception:
        pass

    # AVIF (may fail if the encoder is not compiled in).
    if _avif_available():
        try:
            buf = io.BytesIO()
            image.save(buf, format="AVIF", quality=settings.webp_quality, method=6)
            avif_data = buf.getvalue()
            avif_size = len(avif_data)
        except Exception:
            pass

    # JPEG fallback (always available).
    jpeg_data: Optional[bytes] = None
    jpeg_size: Optional[int] = None
    try:
        rgb = image.convert("RGB") if hasattr(image, "convert") else image
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=settings.webp_quality + 4, optimize=True, progressive=True)
        jpeg_data = buf.getvalue()
        jpeg_size = len(jpeg_data)
    except Exception:
        pass

    # Pick the smallest eligible format.
    candidates: list[tuple[int, int, bytes, str]] = []  # (size, priority, data, fmt)
    priority = {"AVIF": 0, "WEBP": 1, "JPEG": 2}

    if avif_data is not None and avif_size is not None:
        candidates.append((avif_size, priority["AVIF"], avif_data, "AVIF"))
    if webp_data is not None and webp_size is not None:
        candidates.append((webp_size, priority["WEBP"], webp_data, "WEBP"))
    if jpeg_data is not None and jpeg_size is not None:
        candidates.append((jpeg_size, priority["JPEG"], jpeg_data, "JPEG"))

    if not candidates:  # pragma: no cover
        raise OptimizeError("no format could encode the image")

    candidates.sort(key=lambda t: (t[0], t[1]))
    size, _pri, chosen_data, chosen_fmt = candidates[0]

    extension = ".avif" if chosen_fmt == "AVIF" else ".webp" if chosen_fmt == "WEBP" else ".jpg"

    dual_store = avif_data is not None and webp_data is not None

    return ProcessedImage(
        data=chosen_data,
        width=original_width,
        height=original_height,
        format=chosen_fmt,
        extension=extension,
        checksum=sha256_hex(chosen_data),
        dual_store=dual_store,
    )
