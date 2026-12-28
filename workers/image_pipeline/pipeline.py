"""Pipeline orchestration: one product in, one published image out."""

from __future__ import annotations

import mimetypes
import re
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlparse
from urllib.request import url2pathname

from .catalog import LocalCatalog, SupabaseCatalog, find_local_image
from .config import Settings
from .discover import DiscoveryError, discover_candidates, fetch_binary
from .models import ImageCandidate, JobResult, ProductRecord
from .optimize import OptimizeError, optimize
from .queue import Queue, make_queue
from .rights import classify
from .storage import LocalStorage, SupabaseStorage, make_storage
from .util import atomic_write_bytes, domain_of, ensure_dir, get_logger, human_bytes, normalize_url, truncate
from .validate import brand_tokens, cross_brand_conflict, inspect_image, match_score

# Origin labels the Provenance table accepts.
_DISCOVERED_VIA = {"og:image", "json-ld", "image_src", "img", "manual", "local-file"}

MAX_CANDIDATES_PER_PRODUCT = 20
MAX_QUEUE_ATTEMPTS = 3

_JUNK_URL_RE = re.compile(
    r"(\.svg(?:\?|$)|/logo|logo[-_]|footer|social-share|facebook|instagram|youtube|og_medicines)",
    re.I,
)


def _fix_candidate_url(url: str) -> str:
    # Fix Shopify {width} placeholders that 404
    url = url.replace("{width}", "1000").replace("%7Bwidth%7D", "1000")
    # Upscale small Shopify thumbnails (e.g. _200x.png -> _1000x.png)
    url = re.sub(r"_(\d{2,3})x(\.(?:jpg|jpeg|png|webp))", r"_1000x\2", url, flags=re.I)
    return url


def make_catalog(settings: Settings) -> LocalCatalog | SupabaseCatalog:
    if settings.uses_supabase:
        return SupabaseCatalog(settings)
    return LocalCatalog(settings)


def _file_url_to_path(url: str) -> Path:
    parsed = urlparse(url)
    return Path(url2pathname(parsed.path))


class Pipeline:
    def __init__(
        self,
        settings: Settings,
        *,
        catalog: LocalCatalog | SupabaseCatalog | None = None,
        queue: Queue | None = None,
        storage: LocalStorage | SupabaseStorage | None = None,
    ) -> None:
        self.settings = settings
        self.catalog = catalog or make_catalog(settings)
        self.queue = queue or make_queue(settings)
        self.storage = storage or make_storage(settings)
        self.log = get_logger()
        self._brand_tokens_cache: dict[str, set[str]] | None = None

    # -- helpers -----------------------------------------------------------
    def _all_brand_tokens(self) -> dict[str, set[str]]:
        if self._brand_tokens_cache is None:
            mapping: dict[str, set[str]] = {}
            for product in self.catalog.products():
                key = product.brand_slug or product.brand_name
                mapping.setdefault(key, set()).update(brand_tokens(product))
            self._brand_tokens_cache = mapping
        return self._brand_tokens_cache

    def _preview_path(self, slug: str, extension: str) -> Path:
        return ensure_dir(self.settings.state_dir / "preview") / f"{slug}{extension}"

    def _credit_for(self, product: ProductRecord, rights_status: str, page_url: str, image_url: str) -> str:
        if rights_status == "existing_local":
            return product.image_credit or f"{product.brand_name} product image"
        if rights_status == "brand_owned":
            return f"{product.brand_name} product page"
        domain = domain_of(page_url) or domain_of(image_url)
        return f"{domain} listing" if domain else f"{product.brand_name} product image"

    # -- single product ----------------------------------------------------
    def process(
        self,
        slug: str,
        *,
        source_url: str | None = None,
        image_url: str | None = None,
        from_file: str | None = None,
        force: bool = False,
        dry_run: bool = False,
        approved: bool = False,
    ) -> JobResult:
        product = self.catalog.get(slug)
        if product is None:
            return JobResult(slug, "failed", f"unknown product slug: {slug}")

        if not force and not approved and product.has_image and not image_url and not from_file:
            return JobResult(
                slug, "skipped", f"already has an image ({product.image_url})", public_url=product.image_url
            )

        page_url = source_url or product.source_url
        candidates: list[ImageCandidate]

        if from_file:
            path = Path(from_file)
            if not path.exists():
                return JobResult(slug, "failed", f"file not found: {path}")
            candidates = [
                ImageCandidate(url=path.resolve().as_uri(), origin="local-file", alt=path.name)
            ]
            page_url = page_url or "local"
        elif image_url:
            normalized = normalize_url(image_url) or image_url
            candidates = [ImageCandidate(url=normalized, origin="manual")]
        else:
            try:
                candidates, page_url = discover_candidates(
                    product, self.settings, source_url=source_url
                )
            except (DiscoveryError, RuntimeError) as error:
                return JobResult(slug, "failed", f"discovery failed: {error}")
            if not candidates:
                return JobResult(slug, "failed", "no image candidates found on the product page")

        attempts: list[dict[str, Any]] = []
        accepted: tuple[ImageCandidate, bytes, str | None, float] | None = None

        for candidate in candidates[:MAX_CANDIDATES_PER_PRODUCT]:
            if candidate.url.startswith("file://"):
                try:
                    data = _file_url_to_path(candidate.url).read_bytes()
                except OSError as error:
                    attempts.append({"url": candidate.url, "reason": f"could not read file ({error})"})
                    continue
                content_type = mimetypes.guess_type(candidate.url)[0]
            else:
                if _JUNK_URL_RE.search(candidate.url):
                    continue
                fixed_url = _fix_candidate_url(candidate.url)
                try:
                    data, content_type = fetch_binary(fixed_url, self.settings, referer=page_url)
                except Exception as error:
                    attempts.append({"url": fixed_url, "reason": f"download failed ({error})"})
                    continue
                candidate = ImageCandidate(url=fixed_url, origin=candidate.origin, alt=candidate.alt)

            # Work around 1mg.com returning malformed Content-Type: image/&
            if content_type and content_type.strip().lower() == "image/&":
                content_type = None

            ok, reason, width, height, _fmt = inspect_image(
                data, content_type, self.settings, enforce_min_size=not candidate.url.startswith("file://")
            )
            if not ok:
                attempts.append({"url": candidate.url, "reason": reason})
                continue

            score = match_score(product, candidate)
            if score < self.settings.min_score:
                attempts.append(
                    {
                        "url": candidate.url,
                        "reason": f"match score {score:.2f} below threshold {self.settings.min_score:.2f}",
                    }
                )
                continue

            conflict = cross_brand_conflict(product, candidate, self._all_brand_tokens())
            if conflict:
                attempts.append({"url": candidate.url, "reason": f"looks like another brand ({conflict})"})
                continue

            accepted = (candidate, data, content_type, score)
            break

        if accepted is None:
            summary = "; ".join(f"{truncate(item['url'], 60)} -> {item['reason']}" for item in attempts[-3:])
            self.catalog.record_candidate(
                {
                    "product_slug": slug,
                    "source_page_url": page_url,
                    "status": "failed",
                    "reason": truncate(summary, 300),
                    "attempts": attempts,
                }
            )
            return JobResult(
                slug, "failed", f"no usable candidate ({len(attempts)} tried): {summary}", details={"attempts": attempts}
            )

        candidate, data, content_type, score = accepted
        rights = classify(page_url, candidate.url, product, self.settings)

        try:
            processed = optimize(data, self.settings)
        except OptimizeError as error:
            return JobResult(slug, "failed", f"optimisation failed: {error}")

        if dry_run:
            preview = self._preview_path(slug, processed.extension)
            atomic_write_bytes(preview, processed.data)
            return JobResult(
                slug,
                "dry_run",
                (
                    f"dry run: {processed.width}x{processed.height} {processed.format} "
                    f"({human_bytes(len(processed.data))}) score {score:.2f}; rights={rights.status}; "
                    f"preview -> {preview}"
                ),
                score=score,
                source_url=candidate.url,
                details={
                    "rights": rights.status,
                    "rights_note": rights.note,
                    "preview": str(preview),
                    "page_url": page_url,
                    "attempts": attempts,
                },
            )

        publishable = approved or (rights.publishable and self.settings.auto_publish)

        if not publishable:
            preview = self._preview_path(slug, processed.extension)
            atomic_write_bytes(preview, processed.data)
            record = self._record(
                product=product,
                candidate=candidate,
                page_url=page_url,
                rights_status=rights.status,
                rights_note=rights.note,
                score=score,
                status="needs_review",
                reason=f"{rights.status}: {rights.note}",
                processed=processed,
                publish_result=None,
            )
            self.catalog.record_candidate(record)
            self.catalog.mark_image_status(slug, "needs_review")
            return JobResult(
                slug,
                "needs_review",
                f"held for review ({rights.status}) — preview at {preview}. Approve with: "
                f"python -m workers.image_pipeline.cli approve {slug}",
                score=score,
                source_url=candidate.url,
                details={"rights": rights.status, "rights_note": rights.note, "preview": str(preview)},
            )

        try:
            publish_result = self.storage.publish(slug, processed)
        except Exception as error:
            return JobResult(slug, "failed", f"storage upload failed: {error}")

        credit = self._credit_for(product, rights.status, page_url, candidate.url)
        self.catalog.update_image(slug, publish_result.public_url, credit)

        record = self._record(
            product=product,
            candidate=candidate,
            page_url=page_url,
            rights_status=rights.status,
            rights_note=rights.note,
            score=score,
            status="published",
            reason=rights.note,
            processed=processed,
            publish_result=publish_result,
        )
        self.catalog.record_candidate(record)

        return JobResult(
            slug,
            "published",
            (
                f"published {processed.width}x{processed.height} {processed.format} "
                f"({human_bytes(len(processed.data))}), rights={rights.status}, score={score:.2f} -> "
                f"{publish_result.public_url}"
            ),
            public_url=publish_result.public_url,
            score=score,
            source_url=candidate.url,
            details={
                "rights": rights.status,
                "rights_note": rights.note,
                "page_url": page_url,
                "storage_path": publish_result.storage_path,
                "local_path": publish_result.local_path,
                "credit": credit,
                "attempts": attempts,
            },
        )

    def _record(
        self,
        *,
        product: ProductRecord,
        candidate: ImageCandidate,
        page_url: str,
        rights_status: str,
        rights_note: str,
        score: float,
        status: str,
        reason: str,
        processed: Any,
        publish_result: Any,
    ) -> dict[str, Any]:
        return {
            "product_slug": product.slug,
            "source_page_url": page_url,
            "source_image_url": candidate.url,
            "discovered_via": (
                "og:image" if candidate.origin == "twitter:image" else (
                    candidate.origin if candidate.origin in _DISCOVERED_VIA else "manual"
                )
            ),
            "rights_status": rights_status,
            "rights_note": rights_note,
            "match_score": score,
            "status": status,
            "reason": truncate(reason, 400),
            "storage_bucket": publish_result.bucket if publish_result else None,
            "storage_path": publish_result.storage_path if publish_result else None,
            "public_url": publish_result.public_url if publish_result else None,
            "width": processed.width if processed else None,
            "height": processed.height if processed else None,
            "bytes": len(processed.data) if processed else None,
            "format": processed.format if processed else None,
            "checksum": processed.checksum if processed else None,
        }

    # -- bulk operations ---------------------------------------------------
    def seed_existing(self, *, dry_run: bool = False) -> list[JobResult]:
        """Register (and optionally upload) images already sitting in public/products/."""
        results: list[JobResult] = []
        for product in self.catalog.products():
            local = find_local_image(self.settings, product.slug)
            if local is None:
                continue

            data = local.read_bytes()
            # Operator-supplied local files are already a deliberate choice, so the
            # web-discovery size floor does not apply — they still must be real rasters.
            ok, reason, width, height, _fmt = inspect_image(data, None, self.settings, enforce_min_size=False)
            if not ok:
                results.append(JobResult(product.slug, "failed", f"{local.name}: {reason}"))
                continue

            try:
                processed = optimize(data, self.settings)
            except OptimizeError as error:
                results.append(JobResult(product.slug, "failed", f"{local.name}: {error}"))
                continue

            credit = product.image_credit or f"{product.brand_name} product image"

            if dry_run:
                results.append(
                    JobResult(
                        product.slug,
                        "dry_run",
                        "would "
                        + ("upload" if self.settings.uses_supabase else "register")
                        + f" {local.name} ({human_bytes(len(data))} -> {processed.format} "
                        f"{processed.width}x{processed.height})",
                        score=1.0,
                    )
                )
                continue

            if self.settings.uses_supabase:
                publish_result = self.storage.publish(product.slug, processed)
                public_url = publish_result.public_url
            else:
                publish_result = None
                public_url = f"/products/{local.name}"

            if product.image_url != public_url or product.image_credit != credit:
                self.catalog.update_image(product.slug, public_url, credit)

            record = {
                "product_slug": product.slug,
                "source_page_url": product.source_url,
                "source_image_url": local.as_uri(),
                "discovered_via": "local-file",
                "rights_status": "existing_local",
                "rights_note": (
                    f"Existing local file public/products/{local.name}; kept in place and "
                    "preserved as the offline copy."
                ),
                "match_score": 1.0,
                "status": "published",
                "reason": "seeded from local image folder",
                "storage_bucket": publish_result.bucket if publish_result else None,
                "storage_path": publish_result.storage_path if publish_result else f"products/{local.name}",
                "public_url": public_url,
                "width": processed.width,
                "height": processed.height,
                "bytes": len(processed.data),
                "format": processed.format,
                "checksum": processed.checksum,
            }
            self.catalog.record_candidate(record)
            results.append(
                JobResult(
                    product.slug,
                    "published",
                    f"{local.name} -> {public_url}",
                    public_url=public_url,
                    score=1.0,
                    source_url=local.as_uri(),
                )
            )
        return results

    def backfill(self) -> list[JobResult]:
        """Enqueue every product that has no image yet."""
        results: list[JobResult] = []
        for product in self.catalog.products():
            if product.has_image:
                continue
            if not self.settings.uses_supabase and find_local_image(self.settings, product.slug) is not None:
                continue  # a local file exists; `seed` registers it instead
            message_id = self.queue.send(
                {"product_slug": product.slug, "reason": "backfill", "requested_at": time.time()}
            )
            results.append(
                JobResult(product.slug, "queued", f"queued as message {message_id}")
            )
        return results

    def approve(self, slug: str) -> JobResult:
        """Publish the candidate that was held for review."""
        latest = None
        if isinstance(self.catalog, LocalCatalog):
            latest = self.catalog.latest_records().get(slug)
        else:
            rows = self.catalog._request(  # type: ignore[attr-defined]
                "GET",
                f"product_images?select=*&product_slug=eq.{slug}&status=eq.needs_review"
                "&order=created_at.desc&limit=1",
            )
            latest = rows[0] if rows else None

        if not latest or not latest.get("source_image_url"):
            return JobResult(slug, "failed", f"no image held for review for {slug}")

        source_image = latest["source_image_url"]
        if source_image.startswith("file://"):
            return self.process(slug, from_file=_file_url_to_path(source_image).as_posix(), force=True, approved=True)
        return self.process(slug, image_url=source_image, force=True, approved=True)

    # -- queue loop --------------------------------------------------------
    def run_once(self, limit: int = 1) -> list[JobResult]:
        messages = self.queue.read(limit=limit, visibility_timeout=120)
        results: list[JobResult] = []
        for message in messages:
            payload = dict(message.payload or {})
            slug = message.slug
            if not slug:
                self.queue.archive(message)
                continue

            result = self.process(slug, force=bool(payload.get("force")))
            results.append(result)

            if result.status in {"published", "dry_run", "skipped"}:
                self.queue.delete(message)
            elif result.status == "needs_review":
                # A human needs to look at it; do not spin on it.
                self.queue.delete(message)
            else:
                attempts = message.attempts + 1
                self.queue.delete(message)
                if attempts >= MAX_QUEUE_ATTEMPTS:
                    self.queue.archive(message)
                    result.message += f" (gave up after {attempts} attempts)"
                else:
                    self.queue.send({**payload, "attempt": attempts, "last_error": truncate(result.message, 200)})
        return results

    def run_forever(self, interval: float = 5.0, once: bool = False) -> None:
        self.log.info(
            "Image worker started (mode=%s, queue=%s). Press Ctrl+C to stop.",
            self.settings.effective_mode,
            self.queue.backend,
        )
        try:
            while True:
                results = self.run_once(limit=4)
                for result in results:
                    level = self.log.info if result.ok or result.status in {"skipped", "needs_review"} else self.log.warning
                    level("[%s] %s: %s", result.status, result.slug, result.message)
                if once:
                    return
                if not results:
                    time.sleep(interval)
        except KeyboardInterrupt:  # pragma: no cover - interactive
            self.log.info("Worker stopped.")


__all__ = ["Pipeline", "make_catalog", "MAX_CANDIDATES_PER_PRODUCT"]
