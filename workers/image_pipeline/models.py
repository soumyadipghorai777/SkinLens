"""Plain data containers shared by the pipeline stages."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class ProductRecord:
    slug: str
    name: str
    short_name: str
    brand_slug: str
    brand_name: str
    source_url: str
    brand_website: str | None = None
    spf: str | None = None
    pa: str | None = None
    size_value: str | None = None
    size_unit: str | None = None
    image_url: str | None = None
    image_credit: str | None = None

    @property
    def has_image(self) -> bool:
        return bool(self.image_url and self.image_url.strip())

    @property
    def display_name(self) -> str:
        return f"{self.brand_name} — {self.short_name}"


@dataclass
class ImageCandidate:
    url: str
    origin: str
    alt: str = ""
    width: int | None = None
    height: int | None = None

    def describe(self) -> str:
        label = self.alt.strip() or self.url.rsplit("/", 1)[-1]
        return f"{self.origin}: {label[:80]}"


@dataclass
class RightsDecision:
    status: str
    note: str
    publishable: bool


@dataclass
class ValidationResult:
    ok: bool
    score: float
    reason: str
    content_type: str | None = None
    width: int = 0
    height: int = 0
    size: int = 0
    data: bytes | None = None
    format: str | None = None


@dataclass
class ProcessedImage:
    data: bytes
    width: int
    height: int
    format: str
    extension: str
    checksum: str
    dual_store: bool = False


@dataclass
class PublishResult:
    public_url: str
    storage_path: str
    bucket: str | None
    local_path: str | None = None


@dataclass
class JobResult:
    slug: str
    status: str
    message: str
    public_url: str | None = None
    score: float = 0.0
    source_url: str | None = None
    details: dict = field(default_factory=dict)

    @property
    def ok(self) -> bool:
        return self.status in {"published", "dry_run"}
