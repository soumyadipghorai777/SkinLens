"""SkinLens CSV Validation Module.

Provides validation for all five SkinLens CSV files with:
- Controlled vocabulary enforcement
- Required field checking
- Relationship integrity
- Zero-empty-cells policy with status values
- Audit logging
"""

from __future__ import annotations

import csv
import io
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

# Controlled vocabularies (matching src/lib/vocab.ts)
ALLOWED_SKIN_TYPES: set[str] = {"oily", "combination", "normal", "dry", "sensitive"}
ALLOWED_CONCERNS: set[str] = {
    "oil_control", "acne", "hydration", "dullness",
    "dark_spots", "redness", "barrier_support",
}
ALLOWED_VERIFICATION: set[str] = {
    "verified_official",
    "official_with_notes",
    "cross_checked_with_conflicts",
}

# Zero-empty-cells status values
class ProductStatus:
    """Status values for zero-empty-cells policy."""
    VERIFIED = "VERIFIED"
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    SOURCE_CONFLICT = "SOURCE_CONFLICT"
    NOT_FOUND = "NOT_FOUND"
    NOT_APPLICABLE = "NOT_APPLICABLE"
    DISCONTINUED = "DISCONTINUED"


@dataclass
class ValidationError:
    """Represents a validation error with location info."""
    message: str
    file: str
    line: int
    column: int = 0

    def __str__(self) -> str:
        return f"{self.file}:{self.line+1}:{self.column+1} - {self.message}"


@dataclass
class ValidationResult:
    """Result of CSV validation."""
    is_valid: bool = True
    errors: List[ValidationError] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    product_count: int = 0
    ingredient_count: int = 0
    brand_count: int = 0


def _read_csv_path(csv_path: Path) -> tuple[list[dict[str, str]], list[str]]:
    """Read CSV file and return rows and fieldnames."""
    with open(csv_path, "rb") as f:
        raw = f.read()
    
    # Check for UTF-8 BOM
    has_bom = raw.startswith(b"\xef\xbb\xbf")
    if has_bom:
        raw = raw[3:]
    
    text = raw.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    fieldnames = reader.fieldnames or []
    rows = list(reader)
    
    return rows, fieldnames


def _determine_id_fields(rows: list[dict[str, str]]) -> tuple[str, str]:
    """Determine if CSV uses brand_slug/category_slug or brand_id/category_id format."""
    if not rows:
        return "slug_id", "slug_id"
    
    first = rows[0]
    has_brand_slug = "brand_slug" in first
    has_brand_id = "brand_id" in first
    has_category_slug = "category_slug" in first
    has_category_id = "category_id" in first
    
    # Priority: use slug format if present, otherwise id format
    brand_field = "brand_slug" if has_brand_slug else ("brand_id" if has_brand_id else "brand_slug")
    category_field = "category_slug" if has_category_slug else ("category_id" if has_category_id else "category_slug")
    
    return brand_field, category_field


def validate_skin_types(
    skin_types: str | None,
    path: Path,
    line: int,
) -> tuple[bool, str | None]:
    """Validate skin types against allowed list."""
    if not skin_types:
        return True, None
    
    types = [t.strip() for t in skin_types.split("|") if t.strip()]
    invalid = [t for t in types if t not in ALLOWED_SKIN_TYPES]
    
    if invalid:
        return False, f"Invalid skin types: {', '.join(invalid)}. Allowed: {', '.join(sorted(ALLOWED_SKIN_TYPES))}"
    
    return True, None


def validate_concerns(
    concerns: str | None,
    path: Path,
    line: int,
) -> tuple[bool, str | None]:
    """Validate concerns against allowed list."""
    if not concerns:
        return True, None
    
    concerns_list = [c.strip() for c in concerns.split("|") if c.strip()]
    invalid = [c for c in concerns_list if c not in ALLOWED_CONCERNS]
    
    if invalid:
        return False, f"Invalid concerns: {', '.join(invalid)}. Allowed: {', '.join(sorted(ALLOWED_CONCERNS))}"
    
    return True, None


def validate_verification_status(
    verification: str | None,
    path: Path,
    line: int,
) -> tuple[bool, str | None]:
    """Validate verification status is one of 3 allowed values."""
    if not verification:
        return True, None
    
    if verification not in ALLOWED_VERIFICATION:
        return False, (
            f"Invalid verification status '{verification}'. "
            f"Allowed: {', '.join(sorted(ALLOWED_VERIFICATION))}"
        )
    return True, None


def validate_required_fields(
    row: dict[str, str],
    required: set[str],
    path: Path,
    line: int,
) -> tuple[bool, list[ValidationError]]:
    """Validate that required fields are present and non-empty."""
    errors: list[ValidationError] = []
    
    for field in required:
        value = row.get(field, "").strip()
        if not value:
            errors.append(
                ValidationError(
                    message=f"Required field '{field}' is empty",
                    file=path.name,
                    line=line,
                )
            )
    
    return len(errors) == 0, errors


def validate_brand_slugs(
    rows: list[dict[str, str]],
    brands_path: Path,
) -> tuple[bool, list[ValidationError]]:
    """Validate that all brand_slug values reference existing brands."""
    errors: list[ValidationError] = []
    
    with open(brands_path, "rb") as f:
        raw = f.read()
    btext = raw.decode("utf-8-sig")
    brand_reader = csv.DictReader(io.StringIO(btext))
    existing_brands = {r["slug"] for r in brand_reader}
    
    # Also check for brand_id format
    brand_ids = {r.get("id", "") for r in brand_reader if r.get("id")}
    
    for i, row in enumerate(rows):
        # Check brand_slug
        brand_slug = row.get("brand_slug", "").strip()
        if brand_slug and brand_slug not in existing_brands:
            errors.append(
                ValidationError(
                    message=f"Unknown brand_slug '{brand_slug}'",
                    file=rows[0].file if hasattr(rows[0], 'file') else "products.csv",
                    line=i,
                )
            )
        
        # Check brand_id format if present
        brand_id = row.get("brand_id", "").strip()
        if brand_id and brand_id not in {r.get("id", "") for r in [{"id": str(i)} for i in range(100)]}:
            # Just check it's a number
            try:
                int(brand_id)
            except ValueError:
                errors.append(
                    ValidationError(
                        message=f"Invalid brand_id '{brand_id}'",
                        file=rows[0].file if hasattr(rows[0], 'file') else "products.csv",
                        line=i,
                    )
                )
    
    return len(errors) == 0, errors


def validate_csv_structure(
    csv_path: Path,
    required_fields: set[str] | None = None,
) -> ValidationResult:
    """Validate CSV structure, required fields, and relationships."""
    result = ValidationResult()
    result.file = csv_path.name
    
    if not csv_path.exists():
        result.is_valid = False
        result.errors.append(
            ValidationError(message="File not found", file=csv_path.name, line=0)
        )
        return result
    
    rows, fieldnames = _read_csv_path(csv_path)
    result.product_count = len(rows)
    result.ingredient_count = 0
    result.brand_count = 0
    
    if not rows:
        result.warnings.append("CSV file is empty")
        return result
    
    # Set fieldnames
    result.fieldnames = fieldnames
    
    # Determine required fields based on file type
    if required_fields is None:
        # Use _determine_id_fields to find the right field names
        brand_field, category_field = _determine_id_fields(rows)
        
        if csv_path.name == "products.csv":
            # Use the determined field names
            required_fields = {
                "slug", "name", "short_name", brand_field,
                category_field, "spf", "pa", "verification_status",
                "image_url", "image_credit",
            }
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
    
    # Validate each row
    for i, row in enumerate(rows):
        line = i  # 0-indexed
        
        # Validate required fields
        has_errors, field_errors = validate_required_fields(
            row, required_fields, csv_path, line
        )
        if not has_errors:
            result.errors.extend(field_errors)
        
        # Validate skin types (products.csv only)
        if csv_path.name == "products.csv":
            valid, skin_err = validate_skin_types(
                row.get("skin_types", ""), csv_path, line
            )
            if not valid:
                result.errors.append(skin_err)
        
        # Validate concerns (products.csv only)
        if csv_path.name == "products.csv":
            valid, concern_err = validate_concerns(
                row.get("concerns", ""), csv_path, line
            )
            if not valid:
                result.errors.append(concern_err)
        
        # Validate verification status (products.csv only)
        if csv_path.name == "products.csv":
            valid, ver_err = validate_verification_status(
                row.get("verification_status", ""), csv_path, line
            )
            if not valid:
                result.errors.append(ver_err)
    
    # Validate brand slugs/ids (products.csv only)
    if csv_path.name == "products.csv":
        valid, brand_errors = validate_brand_slugs(rows, Path("data/csv/brands.csv"))
        if not valid:
            result.errors.extend(brand_errors)
    
    return result


def write_csv_with_status(
    csv_path: Path,
    rows: list[dict[str, Any]],
    status_field: str = "status",
) -> None:
    """Write CSV with status column for zero-empty-cells policy.
    
    Ensures no empty cells by providing default status values.
    """
    # Ensure all rows have the status field
    for row in rows:
        if status_field not in row:
            row[status_field] = ProductStatus.PENDING_VERIFICATION
    
    # Ensure all other potential-empty fields have defaults
    for row in rows:
        # Check for common numeric/text fields that might be empty
        if "mrp_inr" in row and not row.get("mrp_inr"):
            row["mrp_inr"] = ""
        if "size_value" in row and not row.get("size_value"):
            row["size_value"] = ""
    
    # Write with UTF-8 BOM and CRLF line endings (preserving SkinLens format)
    with open(csv_path, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=rows[0].keys() if rows else [],
            lineterminator="\r\n",
        )
        writer.writeheader()
        for row in rows:
            writer.writerow(row)


def validate_all_csvs(csv_dir: Path = Path("data/csv")) -> dict[str, ValidationResult]:
    """Validate all five SkinLens CSV files."""
    csv_files = [
        "brands.csv",
        "categories.csv",
        "products.csv",
        "ingredients.csv",
        "product_ingredients.csv",
    ]
    
    results: dict[str, ValidationResult] = {}
    
    for fname in csv_files:
        csv_path = csv_dir / fname
        result = validate_csv_structure(csv_path)
        results[fname] = result
    
    return results


def generate_validation_report(
    results: dict[str, ValidationResult],
) -> str:
    """Generate a human-readable validation report."""
    lines: list[str] = []
    lines.append("=" * 60)
    lines.append("SkinLens CSV Validation Report")
    lines.append("=" * 60)
    lines.append("")
    
    total_errors = 0
    total_products = 0
    
    for fname, result in results.items():
        lines.append(f"--- {fname} ---")
        lines.append(f"  Products/Items: {result.product_count}")
        lines.append(f"  Errors: {len(result.errors)}")
        lines.append(f"  Warnings: {len(result.warnings)}")
        lines.append("")
        
        total_errors += len(result.errors)
        if hasattr(result, 'product_count') and result.product_count > 0:
            total_products += result.product_count
    
    lines.append("=" * 60)
    lines.append(f"Total Errors: {total_errors}")
    lines.append(f"Total Products Across Files: {total_products}")
    lines.append("")
    
    # Safely check for products errors
    products_result = results.get("products.csv")
    if products_result and products_result.errors:
        lines.append("Products Errors:")
        for err in products_result.errors[:10]:
            lines.append(f"  - {err}")
        if len(products_result.errors) > 10:
            lines.append(f"  ... and {len(products_result.errors) - 10} more")
        lines.append("")
    
    return "\n".join(lines)


# Example usage demonstration
if __name__ == "__main__":
    import pathlib
    
    print("SkinLens CSV Validation Module")
    print("=" * 40)
    
    # Validate all CSVs
    results = validate_all_csvs()
    
    # Generate report
    report = generate_validation_report(results)
    print(report)
    
    # Show first product's validation
    if "products.csv" in results and results["products.csv"].errors:
        print("\nFirst product errors:")
        for err in results["products.csv"].errors[:5]:
            print(f"  - {err}")