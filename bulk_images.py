import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import replace
from pathlib import Path

from workers.image_pipeline.catalog import SupabaseCatalog
from workers.image_pipeline.config import load_settings
from workers.image_pipeline.models import JobResult
from workers.image_pipeline.pipeline import Pipeline, make_catalog

WORKERS = 10            # parallel threads
ALLOW_RETAILER = True   # accept Nykaa/Amazon/1mg/etc. when brand sites block or fail
MIN_SCORE = 0.35        # lowered from 0.55 to reduce false rejections

VALID_PRODUCT_IMAGE_COLUMNS = frozenset({
    "product_slug",
    "source_page_url",
    "source_image_url",
    "discovered_via",
    "rights_status",
    "rights_note",
    "match_score",
    "status",
    "reason",
    "storage_bucket",
    "storage_path",
    "public_url",
    "width",
    "height",
    "bytes",
    "format",
    "checksum",
    "phash",
})


class CachedCatalog:
    def __init__(self, inner):
        self._inner = inner
        self._products = inner.products()
        self._by_slug = {p.slug: p for p in self._products}
        self._lock = threading.Lock()

    def products(self):
        return self._products

    def get(self, slug):
        return self._by_slug.get(slug)

    def missing_images(self):
        return [p for p in self._products if not p.has_image]

    def update_image(self, slug, url, credit, status="published"):
        with self._lock:
            if isinstance(self._inner, SupabaseCatalog):
                self._inner.update_image(slug, url, credit, status)
            else:
                self._inner.update_image(slug, url, credit)

    def mark_image_status(self, slug, status):
        with self._lock:
            self._inner.mark_image_status(slug, status)

    def record_candidate(self, record):
        cleaned = {k: v for k, v in record.items() if k in VALID_PRODUCT_IMAGE_COLUMNS}
        with self._lock:
            self._inner.record_candidate(cleaned)


def main():
    settings = replace(
        load_settings(),
        mirror_local=False,
        allow_retailer=ALLOW_RETAILER,
        min_score=MIN_SCORE,
    )
    catalog = CachedCatalog(make_catalog(settings))
    targets = catalog.missing_images()

    if not targets:
        print("Every product already has an image.")
        return

    pipeline = Pipeline(settings, catalog=catalog)
    pipeline._all_brand_tokens()

    print(
        f"Processing {len(targets)} missing product(s) with {WORKERS} workers "
        f"(mode={settings.effective_mode}, allow_retailer={ALLOW_RETAILER}, min_score={MIN_SCORE})..."
    )
    started = time.monotonic()
    results = []
    counts = {}

    def run_one(slug):
        try:
            return pipeline.process(slug)
        except Exception as err:
            return JobResult(slug, "failed", f"unexpected error: {err}")

    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futures = {pool.submit(run_one, p.slug): p for p in targets}
        for i, future in enumerate(as_completed(futures), 1):
            r = future.result()
            counts[r.status] = counts.get(r.status, 0) + 1
            print(f"[{i:>3}/{len(targets)}] [{r.status:<12}] {r.slug}: {r.message}")
            results.append({
                "slug": r.slug,
                "status": r.status,
                "message": r.message,
                "public_url": r.public_url,
                "source_url": r.source_url,
            })

    report = Path("workers/.state/bulk_report.json")
    report.parent.mkdir(parents=True, exist_ok=True)
    report.write_text(
        json.dumps({"counts": counts, "items": results}, indent=2),
        encoding="utf-8",
    )
    print(f"\nDone in {time.monotonic() - started:.1f}s: {counts}")
    print(f"Report saved to {report}")


if __name__ == "__main__":
    main()
