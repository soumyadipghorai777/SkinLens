"""SkinLens Research Pipeline Orchestrator.

Coordinates the discovery, research, validation, and database update pipeline
for adding new sunscreens to SkinLens.
"""

from __future__ import annotations

import json
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional

# Import csv_validation functions directly
import csv
import io
from pathlib import Path

# Controlled vocabularies (matching src/lib/vocab.ts)
ALLOWED_SKIN_TYPES: set[str] = {"oily", "combination", "normal", "dry", "sensitive"}
ALLOWED_CONCERNS: set[str] = {
    "oil_control", "acne", "hydration", "dullness", "dark_spots", "redness", "barrier_support"
}
ALLOWED_VERIFICATION = {"verified_official", "official_with_notes", "cross_checked_with_conflicts"}


def validate_skin_types(skin_types: str | None, path: Path, line: int) -> tuple[bool, str | None]:
    """Validate skin types against allowed list."""
    if not skin_types:
        return True, None
    types = [t.strip() for t in skin_types.split("|") if t.strip()]
    invalid = [t for t in types if t not in ALLOWED_SKIN_TYPES]
    if invalid:
        return False, f"Invalid skin types: {', '.join(invalid)}. Allowed: {', '.join(sorted(ALLOWED_SKIN_TYPES))}"
    return True, None


def validate_concerns(concs: str | None, path: Path, line: int) -> tuple[bool, str | None]:
    """Validate concerns against allowed list."""
    if not concerns:
        return True, None
    concerns_list = [c.strip() for c in concerns.split("|") if c.strip()]
    invalid = [c for c in concerns_list if c not in ALLOWED_CONCERNS]
    if invalid:
        return False, f"Invalid concerns: {', '.join(invalid)}. Allowed: {', '.join(sorted(ALLOWED_CONCERNS))}"
    return True, None


def validate_verification_status(verification: str | None, path: Path, line: int) -> tuple[bool, str | None]:
    """Validate verification status is one of 3 allowed values."""
    if not verification:
        return True, None
    if verification not in ALLOWED_VERIFICATION:
        return False, f"Invalid verification status '{verification}'. Allowed: {', '.join(sorted(ALLOWED_VERIFICATION))}"
    return True, None


@dataclass
class ResearchResult:
    """Result of researching one product."""
    slug: str
    name: str
    success: bool = True
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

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
    research_date: str | None = None

    rights_status: str = "PENDING_VERIFICATION"
    csv_status: str = "PENDING_VERIFICATION"
    action: str = "create"


def _parse_hero_ingredients(hero: str) -> list[str]:
    """Parse hero ingredients string into list."""
    if not hero:
        return []
    if "\n" in hero:
        return [t.strip() for t in hero.split("\n") if t.strip()]
    elif "•" in hero:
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


@dataclass
class ResearchResult:
    """Result of researching one product."""
    slug: str
    name: str
    success: bool = True
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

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
    research_date: str | None = None

    rights_status: str = "PENDING_VERIFICATION"
    csv_status: str = "PENDING_VERIFICATION"
    action: str = "create"


def _determine_id_fields(rows: list[dict[str, str]]) -> tuple[str, str]:
    """Determine if CSV uses brand_slug/category_slug or brand_id/category_id format."""
    if not rows:
        return "slug_id", "slug_id"
    first = rows[0]
    has_brand_slug = "brand_slug" in first
    has_brand_id = "brand_id" in first
    has_category_slug = "category_slug" in first
    has_category_id = "category_id" in first
    brand_field = "brand_slug" if has_brand_slug else ("brand_id" if has_brand_id else "brand_slug")
    category_field = "category_slug" if has_category_slug else ("category_id" if has_category_id else "category_slug")
    return brand_field, category_field


def validate_csv_structure(csv_path: Path, required_fields: set[str] | None = None) -> dict[str, any]:
    """Validate CSV structure, required fields, and relationships."""
    result = {"is_valid": True, "errors": [], "warnings": [], "product_count": 0, "fieldnames": []}
    
    if not csv_path.exists():
        result["is_valid"] = False
        result["errors"].append("File not found")
        return result
    
    with open(csv_path, "rb") as f:
        raw = f.read()
    text = raw.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    rows = list(reader)
    fieldnames = reader.fieldnames or []
    result["fieldnames"] = fieldnames
    result["product_count"] = len(rows)
    
    if not rows:
        result["warnings"].append("CSV file is empty")
        return result
    
    # Determine required fields based on file type
    if required_fields is None:
        brand_field, category_field = _determine_id_fields(rows)
        if csv_path.name == "products.csv":
            required_fields = {"slug", "name", "short_name", brand_field, category_field, "spf", "pa", "verification_status", "image_url", "image_credit"}
        elif csv_path.name == "brands.csv":
            required_fields = {"slug", "name", "website"}
        elif csv_path.name == "ingredients.csv":
            required_fields = {"slug", "inci_name", "common_name", "role"}
        elif csv_path.name == "product_ingredients.csv":
            required_fields = {"product_slug", "ingredient_slug", "position", "sub_position"}
        elif csv_path.name == "sources.csv":
            required_fields = {"product_slug", "title", "url", "source_type"}
        elif csv_path.name == "claims.csv":
            required_fields = {"product_slug", "claim_text", "status", "headline", "detail"}
        else:
            required_fields = set()
    else:
        required_fields = set(required_fields)
    
    for i, row in enumerate(rows):
        line = i
        # Validate required fields
        for field in required_fields:
            value = row.get(field, "").strip()
            if not value:
                result["errors"].append(f"Missing required field '{field}' at row {i+2}")
        
        # Validate skin types (products.csv only)
        if csv_path.name == "products.csv":
            valid, err = validate_skin_types(row.get("skin_types", ""), csv_path, line)
            if not valid:
                result["errors"].append(err)
        
        # Validate concerns (products.csv only)
        if csv_path.name == "products.csv":
            valid, err = validate_concerns_input(row.get("concerns", ""), csv_path, line)
            if not valid:
                result["errors"].append(err)
        
        # Validate verification status (products.csv only)
        if csv_path.name == "products.csv":
            valid, err = validate_verification_status_input(row.get("verification_status", ""), csv_path, line)
            if not valid:
                result["errors"].append(err)
    
    return result


def write_csv_with_status(csv_path: Path, rows: list[dict[str, any]], status_field: str = "status") -> None:
    """Write CSV with status column for zero-empty-cells policy."""
    for row in rows:
        if status_field not in row:
            row[status_field] = "PENDING_VERIFICATION"
    
    for row in rows:
        if "mrp_inr" in row and not row.get("mrp_inr"):
            row["mrp_inr"] = ""
        if "size_value" in row and not row.get("size_value"):
            row["size_value"] = ""
    
    with open(csv_path, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys() if rows else [], lineterminator="\r\n")
        writer.writeheader()
        for row in rows:
            writer.writerow(row)


def validate_all_csvs(csv_dir: Path = Path("data/csv")) -> dict[str, dict[str, any]]:
    """Validate all five SkinLens CSV files."""
    csv_files = ["brands.csv", "categories.csv", "products.csv", "ingredients.csv", "product_ingredients.csv"]
    results = {}
    
    for fname in csv_files:
        csv_path = csv_dir / fname
        result = validate_csv_structure(csv_path)
        results[fname] = {
            "is_valid": result["is_valid"],
            "errors": result["errors"],
            "warnings": result["warnings"],
            "product_count": result["product_count"],
            "fieldnames": result["fieldnames"]
        }
    
    return results


def generate_validation_report(results: dict[str, dict[str, any]]) -> str:
    """Generate a human-readable validation report."""
    lines = ["=" * 60, "SkinLens CSV Validation Report", "=" * 60, ""]
    total_errors = 0
    total_products = 0
    
    for fname, result in results.items():
        lines.append(f"--- {fname} ---")
        lines.append(f"  Products/Items: {result['product_count']}")
        lines.append(f"  Errors: {len(result['errors'])}")
        lines.append(f"  Warnings: {len(result['warnings'])}")
        lines.append("")
        total_errors += len(result["errors"])
        if "product_count" in result and result["product_count"] > 0:
            total_products += result["product_count"]
    
    lines.append("=" * 60)
    lines.append(f"Total Errors: {total_errors}")
    lines.append(f"Total Products Across Files: {total_products}")
    lines.append("")
    
    products_result = results.get("products.csv", {})
    if products_result.get("errors"):
        lines.append("Products Errors:")
        for err in products_result["errors"][:5]:
            lines.append(f"  - {err}")
        if len(products_result["errors"]) > 5:
            lines.append(f"  ... and {len(products_result['errors']) - 5} more")
        lines.append("")
    
    return "\n".join(lines)


# Example usage
if __name__ == "__main__":
    print("SkinLens Research Pipeline")
    print("=" * 40)
    results = validate_all_csvs()
    report = generate_validation_report(results)
    print(report)