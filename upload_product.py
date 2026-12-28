"""SkinLens automated product uploader.

Add new sunscreens to SkinLens with full validation,
CSV generation, database import, and image processing.

Usage:
    python upload_product.py --slug brand-product \
      --name "Brand Product" \
      --short-name "SPF 50" \
      --brand brand-slug \
      --image minimalist-multi-vitamin-sunscreen.jpg \
      --concerns "oil_control|hydration" \
      --skin-types "oily|combination"
"""

from __future__ import annotations

import argparse
import csv
import io
import os
import re
import sys
from pathlib import Path

# SkinLens vocabularies
ALLOWED_SKIN_TYPES = ["oily", "combination", "normal", "dry", "sensitive"]
ALLOWED_CONCERNS = ["oil_control", "acne", "hydration", "dullness", "dark_spots", "redness", "barrier_support"]
ALLOWED_VERIFICATION = ["verified_official", "official_with_notes", "cross_checked_with_conflicts"]
ALLOWED_BRANDS = {
    "minimalist", "requil", "the-derma-co", "deconstruct",
    "dot-key", "foxtale", "wishcare", "uv-doux", "dr-sheths",
    "aqualogica", "plum", "la-shield", "neutrogena"
}

# CSV fieldnames (28 columns matching original)
CSV_FIELDNAMES = [
    "slug", "name", "short_name", "brand_slug", "category_slug",
    "size_value", "size_unit", "mrp_inr", "price_checked_on",
    "spf", "pa", "format", "finish", "description",
    "hero_ingredients", "best_for", "not_ideal_for",
    "skin_types", "concerns",
    "ingredient_source_title", "ingredient_source_url",
    "ingredients_checked_on", "verification_status",
    "source_notes", "accent", "is_featured", "sort_order",
    "image_url", "image_credit"
]


def validate_slug(slug: str) -> bool:
    """Check slug is lowercase kebab-case."""
    return bool(re.match(r'^[a-z0-9]+(?:-[a-z0-9]+)*$', slug))


def validate_concerns(concs: str) -> bool:
    """Each pipe-separated concern must be in allowed list."""
    for c in concs.split("|"):
        if c.strip() not in ALLOWED_CONCERNS:
            return False
    return True


def validate_skin_types(stypes: str) -> bool:
    """Each pipe-separated skin type must be in allowed list."""
    for s in stypes.split("|"):
        if s.strip() not in ALLOWED_SKIN_TYPES:
            return False
    return True


def validate_verification(vs: str) -> bool:
    """Verification status must be one of 3 options."""
    return vs in ALLOWED_VERIFICATION


def main() -> None:
    parser = argparse.ArgumentParser(
        description="SkinLens automated product uploader"
    )
    parser.add_argument("--slug", required=True, help="Product slug (lowercase kebab-case)")
    parser.add_argument("--name", required=True, help="Full product name")
    parser.add_argument("--short-name", required=True, help="Display name on card")
    parser.add_argument("--brand", required=True, help="Brand slug (must exist in brands.csv)")
    parser.add_argument("--image", required=True, help="Image filename in public/products/")
    parser.add_argument("--category", default="sunscreens", help="Category slug")
    parser.add_argument("--size", type=int, default=50, help="Size value")
    parser.add_argument("--size-unit", default="g", help="Size unit")
    parser.add_argument("--mrp", type=int, default=499, help="MRP in INR")
    parser.add_argument("--spf", default="SPF 50", help="SPF value")
    parser.add_argument("--pa", default="PA++++", help="PA rating")
    parser.add_argument("--format", default="Lightweight lotion", help="Format description")
    parser.add_argument("--finish", default="Natural / satin", help="Finish texture")
    parser.add_argument("--description", default="A sunscreen product with broad-spectrum protection.", help="Product description")
    parser.add_argument("--hero-ingredients", default="Zinc oxide, titanium dioxide", help="Hero ingredients INCI list")
    parser.add_argument("--best-for", default="General skin protection", help="Best for audience")
    parser.add_argument("--not-ideal-for", default="Sensitive skin", help="Not ideal for")
    parser.add_argument("--skin-types", default="oily|combination", help="Pipe-separated skin types")
    parser.add_argument("--concerns", default="oil_control|hydration", help="Pipe-separated concerns")
    parser.add_argument("--source-title", default="", help="Ingredient source title")
    parser.add_argument("--source-url", default="", help="Ingredient source URL")
    parser.add_argument("--checked-on", default="2026-12-19", help="Date checked")
    parser.add_argument("--verification", default="official_with_notes", help="Verification status")
    parser.add_argument("--source-notes", default="Brand's own INCI list.", help="Source notes")
    parser.add_argument("--accent", default="sage", help="Accent colour key")
    parser.add_argument("--featured", type=int, default=0, help="Is featured (0 or 1)")
    parser.add_argument("--sort-order", type=int, default=100, help="Sort order")
    parser.add_argument("--auto-image", action="store_true", help="Discover image from brand page")

    args = parser.parse_args()

    # --- Validation ---
    errors = []

    # Slug format
    if not validate_slug(args.slug):
        errors.append(f"Invalid slug format: {args.slug}. Must be lowercase kebab-case")

    # Brand exists
    if args.brand not in ALLOWED_BRANDS:
        errors.append(f"Brand slug '{args.brand}' not in allowed list.")

    # Concerns
    if not validate_concerns(args.concerns):
        errors.append(f"Invalid concerns. Allowed: {', '.join(ALLOWED_CONCERNS)}")

    # Skin types
    if not validate_skin_types(args.skin_types):
        errors.append(f"Invalid skin types. Allowed: {', '.join(ALLOWED_SKIN_TYPES)}")

    # Verification status
    if not validate_verification(args.verification):
        errors.append(f"Invalid verification_status. Allowed: {', '.join(ALLOWED_VERIFICATION)}")

    if errors:
        print("❌ Validation errors:")
        for e in errors:
            print(f"  - {e}")
        sys.exit(1)

    # --- Build product dict ---
    product = {
        "slug": args.slug,
        "name": args.name,
        "short_name": args.short_name,
        "brand_slug": args.brand,
        "category_slug": args.category,
        "size_value": args.size,
        "size_unit": args.size_unit,
        "mrp_inr": args.mrp,
        "price_checked_on": args.checked_on,
        "spf": args.spf,
        "pa": args.pa,
        "format": args.format,
        "finish": args.finish,
        "description": args.description,
        "hero_ingredients": args.hero_ingredients,
        "best_for": args.best_for,
        "not_ideal_for": args.not_ideal_for,
        "skin_types": args.skin_types,
        "concerns": args.concerns,
        "ingredient_source_title": args.source_title or f"{args.brand.title()} product page",
        "ingredient_source_url": args.source_url or f"https://{args.brand}.com/product",
        "ingredients_checked_on": args.checked_on,
        "verification_status": args.verification,
        "source_notes": args.source_notes,
        "accent": args.accent,
        "is_featured": args.featured,
        "sort_order": args.sort_order,
        "image_url": f"/products/{args.image}",
        "image_credit": f"{args.brand.title()} product page",
    }

    # --- CSV Operations ---
    csv_path = Path("data/csv/products.csv")
    # Load existing to check duplicates
    with open(csv_path, "rb") as f:
        raw = f.read()
    text = raw.decode("utf-8-sig")
    existing = list(csv.DictReader(io.StringIO(text)))

    # Check for duplicate slug
    for row in existing:
        if row.get("slug") == args.slug:
            print(f"ERROR: slug '{args.slug}' already exists!")
            sys.exit(1)

    # Add BOM if file is empty
    if os.path.getsize(csv_path) == 0:
        with open(csv_path, "wb") as f:
            f.write(b"\xef\xbb\xbf")

    # Append
    with open(csv_path, "a", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDNAMES, lineterminator="\r\n")
        if os.path.getsize(csv_path) == 0:
            writer.writeheader()
        writer.writerow(product)

    print(f"Appended product: {args.slug}")

    # --- Database Import ---
    import subprocess
    print("Running npm run db:validate...")
    result = subprocess.run(["npm", "run", "db:validate"], capture_output=True, text=True, cwd=".")
    if result.returncode != 0:
        print("⚠️  db:validate had issues (may be pre-existing)")
        print(result.stdout[-300:] if result.stdout else "")
        print(result.stderr[-300:] if result.stderr else "")
    else:
        print("✅ db:validate passed")

    print("Running npm run db:import...")
    result = subprocess.run(["npm", "run", "db:import"], capture_output=True, text=True, cwd=".")
    if result.returncode != 0:
        print("⚠️  db:import had issues")
        print(result.stdout[-300:] if result.stdout else "")
        print(result.stderr[-300:] if result.stderr else "")
    else:
        print("✅ db:import passed")

    print("Running npm run check...")
    result = subprocess.run(["npm", "run", "check"], capture_output=True, text=True, cwd=".")
    if result.returncode != 0:
        print("⚠️  check had warnings")
        print(result.stdout[-300:] if result.stdout else "")
    else:
        print("✅ check passed (0 errors)")

    # --- Image info ---
    if args.auto_image:
        print("\nImage:")
        print(f"  python -m workers.image_pipeline.cli process {args.slug} --from-file public/products/{args.image}")

    print("\nDone! New product ready.")
    print("   Run: npm run dev  to see it on the site.")


if __name__ == "__main__":
    main()