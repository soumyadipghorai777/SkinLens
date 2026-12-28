"""Product Research Agent for SkinLens.

Extracts product details from brand pages and integrates with the
existing SkinLens CSV validation and ingredient matching systems.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# Controlled vocabularies
ALLOWED_SKIN_TYPES: set[str] = {"oily", "combination", "normal", "dry", "sensitive"}
ALLOWED_CONCERNS: set[str] = {
    "oil_control", "acne", "hydration", "dullness", "dark_spots", "redness", "barrier_support"
}
ALLOWED_VERIFICATION = {"verified_official", "official_with_notes", "cross_checked_with_conflicts"}


@dataclass
class ExtractedProduct:
    """Product details extracted from a brand page."""
    slug: str
    name: str
    spf: str | None = None
    pa: str | None = None
    size: str | None = None
    format: str | None = None
    finish: str | None = None
    description: str | None = None
    hero_ingredients: list[str] = field(default_factory=list)
    best_for: str | None = None
    not_ideal_for: str | None = None
    skin_types: str | None = None
    concerns: str | None = None
    full_incis: list[str] = field(default_factory=list)
    source_url: str | None = None
    image_url: str | None = None
    verification_status: str | None = None
    rights_status: str = "PENDING_VERIFICATION"
    csv_status: str = "PENDING_VERIFICATION"


def _parse_hero_ingredients(hero: str) -> list[str]:
    """Parse hero ingredients string into list."""
    if not hero:
        return []
    if "\n" in hero:
        return [t.strip() for t in hero.split("\n") if t.strip()]
    if "•" in hero:
        return [t.strip() for t in hero.split("•") if t.strip()]
    items = re.split(r"[•,;]\s*", hero)
    return [t.strip() for t in items if t.strip()]


def extract_inci_list(raw_incis: str) -> list[str]:
    """Parse INCI list from various formats."""
    if not raw_incis:
        return []
    raw_incis = raw_incis.strip()
    if not raw_incis:
        return []
    if "|" in raw_incis:
        return [t.strip() for t in raw_incis.split("|") if t.strip()]
    if "," in raw_incis:
        return [t.strip() for t in raw_incis.split(",") if t.strip()]
    return [raw_incis.strip()] if raw_incis.strip() else []


def validate_skin_types_input(skin_types: str | None, path: Path, line: int) -> tuple[bool, str | None]:
    """Validate skin types against allowed list."""
    if not skin_types:
        return True, None
    types = [t.strip() for t in skin_types.split("|") if t.strip()]
    invalid = [t for t in types if t not in ALLOWED_SKIN_TYPES]
    if invalid:
        return False, f"Invalid skin types: {', '.join(invalid)}. Allowed: {', '.join(sorted(ALLOWED_SKIN_TYPES))}"
    return True, None


def validate_concerns_input(concs_str: str | None, path: Path, line: int) -> tuple[bool, str | None]:
    """Validate concerns against allowed list."""
    concerns_str = concs_str or ""
    if not concerns_str:
        return True, None
    concerns_list = [c.strip() for c in concerns_str.split("|") if c.strip()]
    invalid = [c for c in concerns_list if c not in ALLOWED_CONCERNS]
    if invalid:
        return False, f"Invalid concerns: {', '.join(invalid)}. Allowed: {', '.join(sorted(ALLOWED_CONCERNS))}"
    return True, None


def validate_verification_status_input(verification: str | None, path: Path, line: int) -> tuple[bool, str | None]:
    """Validate verification status is one of 3 allowed values."""
    if not verification:
        return True, None
    if verification not in ALLOWED_VERIFICATION:
        return False, f"Invalid verification status '{verification}'. Allowed: {', '.join(sorted(ALLOWED_VERIFICATION))}"
    return True, None


def match_ingredient(
    inci_name: str,
    existing: dict[str, dict[str, any]],
) -> tuple[Optional[dict[str, any]], bool]:
    """Find existing ingredient or return None."""
    if inci_name in existing:
        return existing[inci_name], True
    inci_lower = inci_name.lower()
    for slug, record in existing.items():
        if record.get("inci_name", "").lower() == inci_lower:
            return record, True
    return None, False


def format_csv_row(slug: str, spf: str | None, pa: str | None,
                  finish: str | None, verification: str | None,
                  skin_types: str | None, concerns: str | None) -> dict[str, str]:
    """Format a product row for CSV export with status values."""
    return {
        "slug": slug,
        "spf": spf if spf else "NOT_FOUND",
        "pa": pa if pa else "NOT_FOUND",
        "finish": finish if finish else "NOT_APPLICABLE",
        "verification_status": verification if verification else "PENDING_VERIFICATION",
        "skin_types": skin_types if skin_types else "PENDING_VERIFICATION",
        "concerns": concerns if concerns else "PENDING_VERIFICATION",
    }


def validate_product_data(row: dict[str, str], 
                         products_path: Path,
                         brands_path: Path) -> tuple[bool, list[str]]:
    """Validate product data from CSV row."""
    errors: list[str] = []
    
    # Check required fields
    required = ["slug", "name", "brand_slug", "spf", "pa", "size_value", "size_unit"]
    missing = [f for f in required if not row.get(f)]
    if missing:
        errors.append(f"Missing required fields: {', '.join(missing)}")
    
    # Validate skin types
    valid, err = validate_skin_types_input(row.get("skin_types", ""), products_path, 0)
    if not valid:
        errors.append(err)
    
    # Validate concerns
    valid, err = validate_concerns_input(row.get("concerns", ""), products_path, 0)
    if not valid:
        errors.append(err)
    
    # Validate verification status
    valid, err = validate_verification_status_input(row.get("verification_status", ""), products_path, 0)
    if not valid:
        errors.append(err)
    
    # Check brand exists
    brand_slug = row.get("brand_slug", "").strip()
    with open(brands_path, "rb") as f:
        btext = f.read()
    brands = set(r["slug"] for r in csv.DictReader(io.StringIO(btext.decode("utf-8-sig"))))
    if brand_slug and brand_slug not in brands:
        errors.append(f"Unknown brand_slug: {brand_slug}")
    
    return len(errors) == 0, errors


# Example usage
if __name__ == "__main__":
    print("Product Research Agent module loaded successfully")
    print(f"Allowed skin types: {len(ALLOWED_SKIN_TYPES)}")
    print(f"Allowed concerns: {len(ALLOWED_CONCERNS)}")
    print(f"Allowed verification: {len(ALLOWED_VERIFICATION)}")