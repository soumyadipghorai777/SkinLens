"""Configuration: environment loading + typed settings."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

DEFAULT_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 SkinLensImageBot/1.0"
)

# Image hosts that brands commonly serve their own pack shots from. These are
# only treated as brand-owned when the page we found them on is the brand's own
# product page — a CDN host alone proves nothing.
BRAND_CDN_DOMAINS = {
    "speedsize.com",
    "shopify.com",
    "shopifycdn.com",
    "shopifypreview.com",
    "cloudinary.com",
    "imgix.net",
    "imagekit.io",
    "akamaized.net",
    "cloudfront.net",
    "fastly.net",
    "bigcommerce.com",
    "wixstatic.com",
    "squarespace.com",
    "wp.com",
    "azureedge.net",
}

RETAILER_DOMAINS = {
    "nykaa.com",
    "nykaa.in",
    "purplle.com",
    "myntra.com",
    "smytten.com",
    "tirabeauty.com",
    "lookfantastic.in",
    "beautybazaar.com",
    "cureka.com",
    "healthkart.com",
}

MARKETPLACE_DOMAINS = {
    "amazon.in",
    "amazon.com",
    "flipkart.com",
    "meesho.com",
    "jiomart.com",
    "snapdeal.com",
    "tatacliq.com",
    "1mg.com",
    "netmeds.com",
    "pharmeasy.in",
}


def _load_env_files(root: Path) -> None:
    """Minimal .env loader so python-dotenv stays optional."""
    for name in (".env.local", ".env"):
        path = root / name
        if not path.exists():
            continue
        try:
            lines = path.read_text(encoding="utf-8").splitlines()
        except OSError:
            continue
        for line in lines:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


def _env(name: str, default: str | None = None) -> str | None:
    value = os.environ.get(name)
    if value is None or value.strip() == "":
        return default
    return value.strip()


def _env_int(name: str, default: int) -> int:
    try:
        return int(_env(name, str(default)) or default)
    except (TypeError, ValueError):
        return default


def _env_float(name: str, default: float) -> float:
    try:
        return float(_env(name, str(default)) or default)
    except (TypeError, ValueError):
        return default


def _env_bool(name: str, default: bool) -> bool:
    value = _env(name)
    if value is None:
        return default
    return value.lower() in {"1", "true", "yes", "on"}


def _env_list(name: str) -> tuple[str, ...]:
    value = _env(name, "") or ""
    return tuple(part.strip().lower() for part in value.split(",") if part.strip())


@dataclass(frozen=True)
class Settings:
    root: Path
    data_dir: Path
    csv_dir: Path
    public_dir: Path
    state_dir: Path

    supabase_url: str | None
    supabase_service_key: str | None
    supabase_db_url: str | None
    bucket: str

    mode: str
    allowed_domains: tuple[str, ...]
    user_agent: str

    min_width: int
    min_height: int
    max_bytes: int
    target_width: int
    webp_quality: int

    min_score: float
    auto_publish: bool
    allow_retailer: bool
    request_timeout: float
    mirror_local: bool
    queue_name: str

    extra: dict = field(default_factory=dict)

    # -- derived -----------------------------------------------------------
    @property
    def effective_mode(self) -> str:
        if self.mode in {"local", "supabase"}:
            return self.mode
        return "supabase" if (self.supabase_url and self.supabase_service_key) else "local"

    @property
    def uses_supabase(self) -> bool:
        return self.effective_mode == "supabase"

    @property
    def queue_backend(self) -> str:
        """Postgres (pgmq) is the only reliable queue transport."""
        return "supabase" if (self.uses_supabase and self.supabase_db_url) else "local"

    def as_summary(self) -> dict:
        return {
            "mode": self.effective_mode,
            "queue": self.queue_backend,
            "bucket": self.bucket if self.uses_supabase else "(local public/products)",
            "min_score": self.min_score,
            "auto_publish": self.auto_publish,
            "allow_retailer": self.allow_retailer,
            "target_width": self.target_width,
        }


def load_settings(root: Path | None = None) -> Settings:
    resolved_root = Path(root) if root else Path(_env("SKINLENS_ROOT", str(REPO_ROOT)) or REPO_ROOT)
    resolved_root = resolved_root.resolve()
    _load_env_files(resolved_root)

    data_dir = Path(_env("SKINLENS_DATA_DIR", str(resolved_root / "data")) or "")
    csv_dir = data_dir / "csv"
    public_dir = Path(_env("SKINLENS_PUBLIC_DIR", str(resolved_root / "public")) or "")
    state_dir = Path(_env("IMAGE_PIPELINE_STATE_DIR", str(resolved_root / "workers" / ".state")) or "")

    return Settings(
        root=resolved_root,
        data_dir=data_dir,
        csv_dir=csv_dir,
        public_dir=public_dir,
        state_dir=state_dir,
        supabase_url=(_env("SUPABASE_URL") or _env("NEXT_PUBLIC_SUPABASE_URL")),
        supabase_service_key=_env("SUPABASE_SERVICE_ROLE_KEY"),
        supabase_db_url=_env("SUPABASE_DB_URL"),
        bucket=_env("IMAGE_PIPELINE_BUCKET", "product-images") or "product-images",
        mode=(_env("IMAGE_PIPELINE_MODE", "auto") or "auto").lower(),
        allowed_domains=_env_list("IMAGE_PIPELINE_ALLOWED_DOMAINS"),
        user_agent=_env("IMAGE_PIPELINE_USER_AGENT", DEFAULT_USER_AGENT) or DEFAULT_USER_AGENT,
        min_width=_env_int("IMAGE_PIPELINE_MIN_WIDTH", 400),
        min_height=_env_int("IMAGE_PIPELINE_MIN_HEIGHT", 400),
        max_bytes=_env_int("IMAGE_PIPELINE_MAX_BYTES", 8_000_000),
        target_width=_env_int("IMAGE_PIPELINE_TARGET_WIDTH", 1200),
        webp_quality=_env_int("IMAGE_PIPELINE_WEBP_QUALITY", 82),
        min_score=_env_float("IMAGE_PIPELINE_MIN_SCORE", 0.55),
        auto_publish=_env_bool("IMAGE_PIPELINE_AUTO_PUBLISH", True),
        allow_retailer=_env_bool("IMAGE_PIPELINE_ALLOW_RETAILER", False),
        request_timeout=_env_float("IMAGE_PIPELINE_TIMEOUT", 20.0),
        mirror_local=_env_bool("IMAGE_PIPELINE_MIRROR_LOCAL", True),
        queue_name=_env("IMAGE_PIPELINE_QUEUE", "product_images") or "product_images",
    )
