"""Validate and append new rows to products.csv."""

import csv
import io
from pathlib import Path

csv_path = Path("data/csv/products.csv")

# Load existing CSV to get fieldnames
with open(csv_path, "rb") as f:
    raw = f.read()
text = raw.decode("utf-8-sig")
existing_rows = list(csv.DictReader(io.StringIO(text)))

# Get allowed vocabularies
ALLOWED_SKIN_TYPES = ["oily", "combination", "normal", "dry", "sensitive"]
ALLOWED_CONCERNS = ["oil_control", "acne", "hydration", "dullness", "dark_spots", "redness", "barrier_support"]
ALLOWED_VERIFICATION = ["verified_official", "official_with_notes", "cross_checked_with_conflicts"]

# NEW rows to add (example - user should add their own 100+ rows)
new_rows = [
    {
        "slug": "new-product-1",
        "name": "New Brand SPF 50 Sunscreen",
        "short_name": "SPF 50 Sunscreen",
        "brand_slug": "new-brand",
        "category_slug": "sunscreens",
        "size_value": 50,
        "size_unit": "g",
        "mrp_inr": 499,
        "price_checked_on": "2026-12-19",
        "spf": "SPF 50",
        "pa": "PA++++",
        "format": "Lotion",
        "finish": "Matte",
        "description": "A new sunscreen product.",
        "hero_ingredients": "Zinc oxide, titanium dioxide",
        "best_for": "Oily skin",
        "not_ideal_for": "Sensitive skin",
        "skin_types": "oily|combination",
        "concerns": "oil_control|hydration",
        "ingredient_source_title": "New Brand product page",
        "ingredient_source_url": "https://newbrand.com/product",
        "ingredients_checked_on": "2026-12-19",
        "verification_status": "official_with_notes",
        "source_notes": "Brand's own INCI list.",
        "accent": "sage",
        "is_featured": 0,
        "sort_order": 100,
        "image_url": "/products/new-brand-sunscreen.jpg",
        "image_credit": "New Brand product page"
    },
]

# Validate each new row
errors = []
for i, row in enumerate(new_rows):
    # Check skin_types
    for st in row["skin_types"].split("|"):
        if st.strip() not in ALLOWED_SKIN_TYPES:
            errors.append(f"Row {i}: invalid skin_type '{st.strip()}'")
    
    # Check concerns
    for c in row["concerns"].split("|"):
        if c.strip() not in ALLOWED_CONCERNS:
            errors.append(f"Row {i}: invalid concern '{c.strip()}'")
    
    # Check verification_status
    if row["verification_status"] not in ALLOWED_VERIFICATION:
        errors.append(f"Row {i}: invalid verification_status '{row['verification_status']}'")

if errors:
    print("VALIDATION ERRORS (fix these before import):")
    for e in errors:
        print(f"  - {e}")
else:
    print("All new rows pass vocabulary validation!")
    # Append to CSV
    with open(csv_path, "a", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=existing_rows[0].keys(), lineterminator="\r\n")
        # Add BOM if file is empty
        import os
        if os.path.getsize(csv_path) == 0:
            f.write(b"\xef\xbb\xbf")
        for row in new_rows:
            writer.writerow(row)
    print(f"Appended {len(new_rows)} rows to CSV")