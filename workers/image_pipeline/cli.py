"""Command line entry point for the SkinLens image worker.

    python -m workers.image_pipeline.cli status
    python -m workers.image_pipeline.cli seed [--dry-run]
    python -m workers.image_pipeline.cli backfill
    python -m workers.image_pipeline.cli enqueue SLUG [SLUG ...]
    python -m workers.image_pipeline.cli process SLUG [--image-url URL | --from-file PATH] [--force] [--dry-run]
    python -m workers.image_pipeline.cli run [--watch] [--interval SECONDS] [--max N]
    python -m workers.image_pipeline.cli review
    python -m workers.image_pipeline.cli approve SLUG
    python -m workers.image_pipeline.cli pull
"""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path
from typing import Any, Sequence

from .catalog import LocalCatalog, SupabaseCatalog, find_local_image
from .source_urls import check_source_url
from .config import Settings, load_settings
from .pipeline import Pipeline
from .util import configure_logging, truncate


def _pipeline(settings: Settings) -> Pipeline:
    return Pipeline(settings)


def cmd_validate_sources(settings: Settings, _args: argparse.Namespace) -> int:
    pipeline = _pipeline(settings)
    bad = 0
    for product in pipeline.catalog.products():
        result = check_source_url(product.source_url)
        if not result.ok:
            bad += 1
            print(f"[BAD ] {product.slug}: {result.reason} -> {product.source_url or '(blank)'}")
    print(f"\n{len(pipeline.catalog.products())} products, {bad} with non-product source URLs.")
    return 0 if bad == 0 else 1


def cmd_status(settings: Settings, _args: argparse.Namespace) -> int:
    pipeline = _pipeline(settings)
    summary = settings.as_summary()
    print(f"SkinLens image pipeline — mode: {summary['mode']}, queue: {summary['queue']}")
    print(f"storage bucket: {summary['bucket']}  |  auto-publish: {summary['auto_publish']}  |  min score: {summary['min_score']}")
    print()

    try:
        depth = pipeline.queue.depth()
    except Exception as error:  # pragma: no cover - network dependent
        depth = f"? ({error})"
    print(f"Queue depth: {depth}")
    print()

    records: dict[str, dict[str, Any]] = {}
    if isinstance(pipeline.catalog, LocalCatalog):
        records = pipeline.catalog.latest_records()

    header = f"{'slug':<46} {'image_url':<58} {'local':<6} {'last status':<13} {'score':>5}"
    print(header)
    print("-" * len(header))
    missing = 0
    for product in pipeline.catalog.products():
        local = find_local_image(settings, product.slug)
        record = records.get(product.slug) if isinstance(pipeline.catalog, LocalCatalog) else None
        last_status = (record or {}).get("status", "-")
        score = (record or {}).get("match_score")
        score_text = f"{float(score):.2f}" if isinstance(score, (int, float)) else "-"
        image_url = truncate(product.image_url or "—", 56)
        print(
            f"{product.slug:<46} {image_url:<58} {'yes' if local else 'no':<6} "
            f"{last_status:<13} {score_text:>5}"
        )
        if not product.has_image:
            missing += 1
    print()
    print(f"{len(pipeline.catalog.products())} products, {missing} without an image_url.")
    return 0


def cmd_seed(settings: Settings, args: argparse.Namespace) -> int:
    pipeline = _pipeline(settings)
    results = pipeline.seed_existing(dry_run=args.dry_run)
    if not results:
        print("No local images found in public/products/.")
        return 0
    for result in results:
        print(f"[{result.status:<10}] {result.slug}: {result.message}")
    published = sum(1 for result in results if result.ok)
    print(f"\n{published}/{len(results)} existing local image(s) {'checked' if args.dry_run else 'registered'}.")
    return 0


def cmd_backfill(settings: Settings, _args: argparse.Namespace) -> int:
    pipeline = _pipeline(settings)
    results = pipeline.backfill()
    if not results:
        print("Every product already has an image URL.")
        return 0
    for result in results:
        print(f"[{result.status:<10}] {result.slug}: {result.message}")
    print(f"\nQueued {len(results)} product(s). Start the worker with: images:worker")
    return 0


def cmd_enqueue(settings: Settings, args: argparse.Namespace) -> int:
    pipeline = _pipeline(settings)
    for slug in args.slugs:
        if pipeline.catalog.get(slug) is None:
            print(f"[failed    ] {slug}: unknown product slug")
            continue
        message_id = pipeline.queue.send({"product_slug": slug, "reason": "manual", "requested_at": time.time()})
        print(f"[queued    ] {slug}: message {message_id}")
    return 0


def cmd_process(settings: Settings, args: argparse.Namespace) -> int:
    pipeline = _pipeline(settings)
    result = pipeline.process(
        args.slug,
        source_url=args.source_url,
        image_url=args.image_url,
        from_file=args.from_file,
        force=args.force,
        dry_run=args.dry_run,
        approved=args.approve,
    )
    print(f"[{result.status:<12}] {result.slug}: {result.message}")
    if result.details.get("rights"):
        print(f"               rights={result.details['rights']} ({result.details.get('rights_note', '')})")
    for attempt in (result.details.get("attempts") or [])[-5:]:
        print(f"               skipped {truncate(attempt.get('url', ''), 80)} -> {attempt.get('reason', '')}")
    return 0 if result.ok or result.status in {"skipped", "needs_review"} else 1


def cmd_run(settings: Settings, args: argparse.Namespace) -> int:
    pipeline = _pipeline(settings)
    if args.watch:
        pipeline.run_forever(interval=args.interval)
        return 0
    results = pipeline.run_once(limit=args.max)
    if not results:
        print("Queue is empty — nothing to process.")
        return 0
    for result in results:
        print(f"[{result.status:<12}] {result.slug}: {result.message}")
    return 0


def cmd_review(settings: Settings, _args: argparse.Namespace) -> int:
    pipeline = _pipeline(settings)
    items: list[dict[str, Any]] = []
    if isinstance(pipeline.catalog, LocalCatalog):
        items = [
            record
            for record in pipeline.catalog.latest_records().values()
            if record.get("status") == "needs_review"
        ]
    elif isinstance(pipeline.catalog, SupabaseCatalog):
        items = pipeline.catalog._request(  # type: ignore[attr-defined]
            "GET",
            "product_images?select=*&status=eq.needs_review&order=created_at.desc",
        ) or []

    if not items:
        print("Nothing is waiting for review.")
        return 0

    for record in items:
        print(f"{record.get('product_slug')}  score={record.get('match_score')}  rights={record.get('rights_status')}")
        print(f"  source : {record.get('source_image_url')}")
        print(f"  note   : {record.get('rights_note')}")
        if record.get("reason") and record.get("status") != "needs_review":
            print(f"  reason : {record.get('reason')}")
        print()
    print("Approve with:  python -m workers.image_pipeline.cli approve <slug>")
    return 0


def cmd_approve(settings: Settings, args: argparse.Namespace) -> int:
    pipeline = _pipeline(settings)
    result = pipeline.approve(args.slug)
    print(f"[{result.status:<12}] {result.slug}: {result.message}")
    return 0 if result.ok else 1


def cmd_pull(settings: Settings, _args: argparse.Namespace) -> int:
    """Copy image fields from Supabase back into the local CSV/SQLite."""
    if not settings.supabase_url or not settings.supabase_service_key:
        print("pull needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.local.example).")
        return 1
    remote = SupabaseCatalog(settings)
    local = LocalCatalog(settings)
    updated = 0
    for product in remote.products():
        if not product.has_image:
            continue
        current = local.get(product.slug)
        if current is None:
            continue
        if current.image_url == product.image_url and current.image_credit == (product.image_credit or ""):
            continue
        local.update_image(product.slug, product.image_url or "", product.image_credit or "")
        updated += 1
        print(f"[pulled    ] {product.slug}: {truncate(product.image_url or '', 80)}")
    print(f"\n{updated} product(s) updated locally. Restart or reload the app to see them.")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m workers.image_pipeline.cli",
        description="SkinLens product image worker: discover, validate, optimise, upload, link.",
    )
    parser.add_argument("--verbose", "-v", action="store_true", help="debug logging")
    sub = parser.add_subparsers(dest="command", required=True)

    validate = sub.add_parser("validate-sources", help="flag blank/homepage/collection source URLs")
    validate.set_defaults(func=cmd_validate_sources)

    status = sub.add_parser("status", help="show products, image columns, queue depth")
    status.set_defaults(func=cmd_status)

    seed = sub.add_parser("seed", help="register/upload images already in public/products/")
    seed.add_argument("--dry-run", action="store_true")
    seed.set_defaults(func=cmd_seed)

    backfill = sub.add_parser("backfill", help="enqueue every product that has no image")
    backfill.set_defaults(func=cmd_backfill)

    enqueue = sub.add_parser("enqueue", help="enqueue one or more product slugs")
    enqueue.add_argument("slugs", nargs="+")
    enqueue.set_defaults(func=cmd_enqueue)

    process = sub.add_parser("process", help="run the pipeline for one product now")
    process.add_argument("slug")
    process.add_argument("--source-url", help="override the product page URL to scrape")
    process.add_argument("--image-url", help="use a specific image URL (skips discovery)")
    process.add_argument("--from-file", help="use a local image file (skips download)")
    process.add_argument("--force", action="store_true", help="replace an existing image")
    process.add_argument("--dry-run", action="store_true", help="write a preview only; touch nothing")
    process.add_argument("--approve", action="store_true", help="publish even if the rights/score gate would hold it")
    process.set_defaults(func=cmd_process)

    run = sub.add_parser("run", help="drain the queue (or watch it continuously)")
    run.add_argument("--watch", action="store_true", help="poll forever")
    run.add_argument("--interval", type=float, default=5.0, help="poll interval in seconds when watching")
    run.add_argument("--max", type=int, default=20, help="max messages to drain per pass")
    run.set_defaults(func=cmd_run)

    review = sub.add_parser("review", help="list images held for review")
    review.set_defaults(func=cmd_review)

    approve = sub.add_parser("approve", help="publish the candidate held for review")
    approve.add_argument("slug")
    approve.set_defaults(func=cmd_approve)

    pull = sub.add_parser("pull", help="copy Supabase image URLs back into local CSV/SQLite")
    pull.set_defaults(func=cmd_pull)

    return parser


def main(argv: Sequence[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[union-attr]
        except (AttributeError, ValueError):
            pass
    parser = build_parser()
    args = parser.parse_args(argv)
    configure_logging(verbose=args.verbose)
    settings = load_settings()
    try:
        return int(args.func(settings, args) or 0)
    except KeyboardInterrupt:  # pragma: no cover
        print("\nStopped.")
        return 130
    except RuntimeError as error:
        print(f"error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
