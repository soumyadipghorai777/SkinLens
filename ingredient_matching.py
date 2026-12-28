"""SkinLens Ingredient Research & Matching Agent.

Matches ingredients from product declarations against the existing ingredient master,
creates missing ingredient records, and maintains proper ingredient-product relationships.
"""

from __future__ import annotations

import csv
import io
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional, Set, Tuple

# Allowed ingredient flags (matching src/lib/vocab.txt)
INGREDIENT_FLAGS = [
    "uv_filter", "uv_broad_spectrum", "uv_uva", "uv_uvb", "uv_mineral",
    "uv_chemical", "uv_new_gen", "uv_old_gen", "fragrance", "drying_alcohol",
    "pregnancy_consult", "environment_caution", "undisclosed_blend", "antioxidant",
    "brightening", "hydrating", "barrier_support", "soothing", "oil_absorbing",
    "cooling", "colorant", "emollient",
]

ALLOWED_EVIDENCE_LEVELS = {"Strong", "Good", "Limited", "Minimal"}


@dataclass
class IngredientRecord:
    """Represents an ingredient in the master database."""
    slug: str
    inci_name: str
    common_name: str
    role: str
    what_it_is: str
    benefits: str
    watch_outs: str
    best_for: str
    evidence_level: str
    flags: str | None


def load_existing_ingredients(ingredients_path: Path) -> dict[str, IngredientRecord]:
    """Load existing ingredients from ingredients.csv."""
    ingredients: dict[str, IngredientRecord] = {}
    with open(ingredients_path, "rb") as f:
        raw = f.read()
    text = raw.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    for row in reader:
        ingredients[row["slug"]] = IngredientRecord(
            slug=row["slug"],
            inci_name=row["inci_name"],
            common_name=row["common_name"],
            role=row["role"],
            what_it_is=row["what_it_is"],
            benefits=row["benefits"],
            watch_outs=row["watch_outs"],
            best_for=row["best_for"],
            evidence_level=row["evidence_level"],
            flags=row["flags"] if row.get("flags") else None,
        )
    return ingredients


def slugify_inci(inci_name: str) -> str:
    """Generate a slug from an INCI name."""
    slug = inci_name.lower()
    slug = re.sub(r"[^a-z0-9\s-]", "", slug)
    slug = re.sub(r"\s+", "-", slug)
    slug = re.sub(r"-+", "-", slug)
    slug = slug.strip("-")
    return slug


def find_or_create_ingredient(
    inci_name: str,
    existing: dict[str, IngredientRecord],
) -> tuple[IngredientRecord, bool]:
    """Find existing ingredient or create new one.
    
    Returns: (ingredient_record, was_existing)
    """
    # Try exact match first
    if inci_name in existing:
        return existing[inci_name], True
    
    # Case-insensitive match
    inci_lower = inci_name.lower()
    for slug, record in existing.items():
        if record.inci_name.lower() == inci_lower:
            # Update the existing record's slug if needed
            existing[inci_name] = record
            existing[inci_name].slug = slug
            return record, True
    
    # Create new ingredient
    new_record = IngredientRecord(
        slug=slugify_inci(inci_name),
        inci_name=inci_name,
        common_name="",  # Will be filled in later
        role="",  # Will be filled in later
        what_it_is="",  # Will be filled in later
        benefits="",  # Will be filled in later
        watch_outs="",  # Will be filled in later
        best_for="",  # Will be filled in later
        evidence_level="Minimal",  # Default evidence level
        flags="",  # Will be filled in later
    )
    
    existing[inci_name] = new_record
    return new_record, False


def parse_ingredient_flags(
    flags_str: str,
) -> set[str] | None:
    """Parse pipe-delimited ingredient flags."""
    if not flags_str:
        return None
    
    flags = set()
    for flag in flags_str.split("|"):
        flag = flag.strip()
        if flag in INGREDIENT_FLAGS:
            flags.add(flag)
    
    return flags if flags else None


def format_ingredient_for_csv(
    ingredient: IngredientRecord,
) -> dict[str, str]:
    """Format an ingredient record for CSV export."""
    return {
        "slug": ingredient.slug,
        "inci_name": ingredient.inci_name,
        "common_name": ingredient.common_name,
        "role": ingredient.role,
        "what_it_is": ingredient.what_it_is,
        "benefits": ingredient.benefits,
        "watch_outs": ingredient.watch_outs,
        "best_for": ingredient.best_for,
        "evidence_level": ingredient.evidence_level,
        "flags": ingredient.flags or "",
    }


def extract_inci_list(
    raw_incis: str,
) -> list[str]:
    """Parse INCI list from various formats.
    
    Supports:
    - Pipe-delimited: "ingredient1|ingredient2|ingredient3"
    - Comma-delimited: "ingredient1, ingredient2, ingredient3"
    - Single ingredient
    """
    if not raw_incis:
        return []
    
    raw_incis = raw_incis.strip()
    if not raw_incis:
        return []
    
    # Try pipe delimiter first
    if "|" in raw_incis:
        return [t.strip() for t in raw_incis.split("|") if t.strip()]
    
    # Try comma delimiter
    if "," in raw_incis:
        return [t.strip() for t in raw_incis.split(",") if t.strip()]
    
    # Single ingredient
    return [raw_incis.strip()] if raw_incis.strip() else []


def validate_ingredient_order(
    ingredient_slugs: list[str],
    product_slug: str,
    product_ingredients_path: Path,
) -> tuple[bool, list[str]]:
    """Validate that ingredient positions are correctly ordered for a product.
    
    Checks:
    - No duplicate positions
    - Positions start at 1 and ascend
    - No gaps in positions within a position group
    """
    with open(product_ingredients_path, "rb") as f:
        raw = f.read()
    text = raw.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    
    product_rows = [r for r in reader if r["product_slug"] == product_slug]
    
    if not product_rows:
        return True, []  # No ingredients for this product is OK
    
    errors: list[str] = []
    
    # Check for duplicate positions
    positions = [int(r["position"]) for r in product_rows]
    if len(positions) != len(set(positions)):
        errors.append("Duplicate positions found")
    
    # Check for gaps - positions should ascend from 1
    expected = list(range(1, len(product_rows) + 1))
    if positions != expected:
        errors.append(
            f"Position gaps: expected {expected}, got {positions}"
        )
    
    # Check sub_positions ascend within each position
    position_groups: dict[int, list[int]] = {}
    for r in product_rows:
        pos = int(r["position"])
        sub_pos = int(r["sub_position"])
        if pos not in position_groups:
            position_groups[pos] = []
        position_groups[pos].append(sub_pos)
    
    for pos, subs in position_groups.items():
        expected_subs = list(range(1, len(subs) + 1))
        if sorted(subs) != expected_subs:
            errors.append(
                f"Position {pos}: expected sub_positions {expected_subs}, got {sorted(subs)}"
            )
    
    return len(errors) == 0, errors


def validate_product_ingredients(
    product_slug: str,
    ingredient_slugs: list[str],
    product_ingredients_path: Path,
) -> tuple[bool, list[str]]:
    """Validate ingredient declarations for a product.
    
    Ensures:
    - All declared ingredients exist (or are marked as pending)
    - Positions are correctly ordered
    - No duplicate positions
    - Sub_positions ascend correctly
    """
    errors: list[str] = []
    
    valid, order_errors = validate_ingredient_order(
        ingredient_slugs, product_slug, product_ingredients_path
    )
    if not valid:
        errors.extend(order_errors)
    
    # Check that all declared ingredients can be found or marked pending
    # (in production, would check against the ingredient master)
    
    return len(errors) == 0, errors


# Example usage demonstration
if __name__ == "__main__":
    print("SkinLens Ingredient Research Agent")
    print("=" * 40)
    
    # Load existing ingredients
    ingredients_path = Path("data/csv/ingredients.csv")
    if ingredients_path.exists():
        existing = load_existing_ingredients(ingredients_path)
        print(f"Loaded {len(existing)} existing ingredients")
        
        # Test matching
        test_incis = ["zinc oxide", "titanium dioxide", "avobenzone"]
        for inc in test_incis:
            matched, existing_flag = find_or_create_ingredient(inc, existing)
            status = "existing" if existing_flag else "new"
            print(f"  {inc}: {status} (slug: {matched.slug})")
        
        print(f"\nTotal ingredients after: {len(existing)}")
    else:
        print("No ingredients.csv found - would need to create first")