"""Backfill ingredient_source_url for all 216 products using SerpAPI.

Iterates every product from Supabase. For products whose source_url is not
a product page (homepage/collection/category pages), queries SerpAPI with
`"{brand}" "{name}" sunscreen` to find an exact product page URL, then
updates ingredient_source_url in the Supabase products table.

Usage:
    python -m workers.image_pipeline.backfill_sources   # run once against live Supabase data

This script reads .env and requires:
    SERPAPI_API_KEY     (already present in .env)
    SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY  (present in .env.local)
"""

from __future__ import annotations

import os
import sys
import time

from dotenv import load_dotenv

# Ensure repo root is on the path so we can import workers modules
sys.path.insert(0, r"c:\Users\Soumy\skinlens")

from workers.image_pipeline.source_urls import check_source_url, is_product_url
from workers.image_pipeline.serpapi import serpapi_search_product_page
from workers.image_pipeline.config import load_settings

# Load .env from repo root
load_dotenv(r"c:\Users\Soumy\skinlens\.env")


def backfill_sources() -> None:
    settings = load_settings()
    if not settings.uses_supabase:
        print("ERROR: Settings are not in Supabase mode. Check SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.")
        return

    from workers.image_pipeline.catalog import SupabaseCatalog
    catalog = SupabaseCatalog(settings)

    products = catalog.products()
    total = len(products)
    print(f"Fetching {total} products from Supabase…")

    updated = 0
    failed = 0
    already_ok = 0

    for i, product in enumerate(products, start=1):
        src = product.source_url or ""
        check = check_source_url(src)

        if check.ok:
            already_ok += 1
            if i % 20 == 0:
                print(f"  [{i}/{total}] {product.slug}: already OK ({src[:60]})")
            continue

        # Need SerpAPI fallback
        brand = product.brand_name or product.brand_slug or ""
        name = product.name or product.short_name or product.slug or ""

        if not brand or not name:
            print(f"  [{i}/{total}] {product.slug}: missing brand/name, skipping")
            failed += 1
            continue

        print(f"  [{i}/{total}] {product.slug}: source URL bad ({check.reason}), querying SerpAPI…")

        # Rate-limit: 1 request per second is safe for the free tier
        time.sleep(1.0)

        fallback = serpapi_search_product_page(brand, name)

        if not fallback:
            print(f"    X SerpAPI returned no result for {brand} {name}")
            failed += 1
            continue

        # Verify the fallback is actually a product URL
        fallback_check = check_source_url(fallback)
        if not fallback_check.ok:
            print(f"    X SerpAPI result is not a product URL: {fallback_check.reason}")
            failed += 1
            continue

        # Update ingredient_source_url in Supabase
        try:
            catalog._request(
                "PATCH",
                f"products?slug=eq.{product.slug}",
                headers={"Prefer": "return=minimal"},
                json={
                    "ingredient_source_url": fallback,
                },
            )
            updated += 1
            print(f"    OK Updated {product.slug} -> {fallback[:80]}")
        except Exception as error:
            print(f"    X Failed to update Supabase for {product.slug}: {error}")
            failed += 1

        # Small pause between batches to stay under free-tier quota
        if i % 10 == 0:
            print(f"    ... paused after {i} products")

    print(f"\n{'='*60}")
    print(f"Backfill complete: {total} products processed")
    print(f"  Already valid source URLs: {already_ok}")
    print(f"  Successfully updated:      {updated}")
    print(f"  Failed (no result/updates):  {failed}")
    print(f"{'='*60}")


if __name__ == "__main__":
    backfill_sources()
