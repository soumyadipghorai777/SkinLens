"""Where optimised images live: Supabase Storage, or public/products/ locally."""

from __future__ import annotations

from .config import Settings
from .models import ProcessedImage, PublishResult
from .util import atomic_write_bytes, ensure_dir, get_logger


class LocalStorage:
    backend = "local"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.folder = settings.public_dir / "products"
        self.log = get_logger()

    def publish(self, slug: str, image: ProcessedImage) -> PublishResult:
        ensure_dir(self.folder)
        target = self.folder / f"{slug}{image.extension}"
        atomic_write_bytes(target, image.data)
        return PublishResult(
            public_url=f"/products/{target.name}",
            storage_path=f"products/{target.name}",
            bucket=None,
            local_path=str(target),
        )

    def mirror(self, slug: str, image: ProcessedImage) -> str | None:
        return self.publish(slug, image).local_path


class SupabaseStorage:
    """Uploads to a public Supabase Storage bucket and mirrors a local copy."""

    backend = "supabase"

    def __init__(self, settings: Settings) -> None:
        if not settings.supabase_url or not settings.supabase_service_key:
            raise RuntimeError("Supabase is not configured")
        self.settings = settings
        self.base_url = settings.supabase_url.rstrip("/")
        self.log = get_logger()
        self.local = LocalStorage(settings)

    def _object_path(self, slug: str, image: ProcessedImage) -> str:
        return f"products/{slug}{image.extension}"

    def publish(self, slug: str, image: ProcessedImage) -> PublishResult:
        try:
            import httpx
        except ImportError as error:  # pragma: no cover
            raise RuntimeError("httpx is required for Supabase storage") from error

        object_path = self._object_path(slug, image)
        bucket = self.settings.bucket
        upload_url = f"{self.base_url}/storage/v1/object/{bucket}/{object_path}"
        headers = {
            "Authorization": f"Bearer {self.settings.supabase_service_key}",
            "apikey": self.settings.supabase_service_key or "",
            "Content-Type": f"image/{'webp' if image.extension == '.webp' else 'jpeg'}",
            "Cache-Control": "public, max-age=31536000, immutable",
            "x-upsert": "true",
        }
        response = httpx.put(
            upload_url,
            headers=headers,
            content=image.data,
            timeout=max(30.0, self.settings.request_timeout),
        )
        if response.status_code >= 400:
            raise RuntimeError(
                f"Storage upload failed ({response.status_code}): {response.text[:300]}. "
                f"Did you run supabase/image_pipeline.sql and create bucket '{bucket}'?"
            )

        public_url = f"{self.base_url}/storage/v1/object/public/{bucket}/{object_path}"
        local_path = None
        if self.settings.mirror_local:
            local_path = self.local.mirror(slug, image)

        return PublishResult(
            public_url=public_url,
            storage_path=object_path,
            bucket=bucket,
            local_path=local_path,
        )


def make_storage(settings: Settings):
    if settings.uses_supabase:
        return SupabaseStorage(settings)
    return LocalStorage(settings)
