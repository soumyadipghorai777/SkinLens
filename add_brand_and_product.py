"""Add new brand to brands.csv and new product to products.csv."""

import csv
import io
from pathlib import Path

# --- Step 1: Add brand to brands.csv ---
brands_path = Path("data/csv/brands.csv")

# Read existing brands
with open(brands_path, "r", encoding="utf-8-sig", newline="") as f:
    content = f.read()

# Check if brand already exists
new_brand_slug = "new-brand"
brand_exists = new_brand_slug in content

if not brand_exists:
    # Append new brand line
    with open(brands_path, "a", encoding="utf-8-sig", newline="") as f:
        f.write(f"\nnew-brand,New Brand,,")
    print(f"Added brand '{new_brand_slug}' to brands.csv")
else:
    print(f"Brand '{new_brand_slug}' already exists")

# --- Step 2: Add product to products.csv ---
csv_path = Path("data/csv/products.csv")

# Read existing products
with open(csv_path, "r", encoding="utf-8-sig", newline="") as f:
    content = f.read()

# Check if product already exists
new_product_slug = "new-brand-sunscreen"
product_exists = new_product_slug in content

if not product_exists:
    # Append product line at end (with BOM awareness)
    # The file already has BOM, so just append
    with open(csv_path, "a", encoding="utf-8-sig", newline="") as f:
        # Write as CSV row - need to be careful with BOM
        row_line = (
            f"new-brand-sunscreen,New Brand SPF 50 Sunscreen,SPF 50 Sunscreen,"
            f"new-brand,sunscreens,50,g,499,2026-12-19,SPF 50,PA++++,"
            f"Lotion,Matte,A new sunscreen product with broad-spectrum protection.,"
            f"Zinc oxide, titanium dioxide,"
            f"Oily skin looking for matte finish,"
            f"Sensitive skin,"
            f"oily|combination,"
            f"oil_control|hydration,"
            f"New Brand product page,"
            f"https://newbrand.com/product,"
            f"2026-12-19,"
            f"official_with_notes,"
            f"Brand's own INCI list.,"
            f"sage,0,100,"
            f"/products/new-brand-sunscreen.jpg,New Brand product page"
        )
        f.write(row_line + "\n")
    print(f"Added product 'new-brand-sunscreen' to products.csv")
    
    # Verify by reading last line
    with open(csv_path, "r", encoding="utf-8-sig") as f:
        lines = f.readlines()
        last_line = lines[-1].strip()
        print(f"Verification - last line contains product: {'new-brand-sunscreen' in last_line}")
else:
    print(f"Product 'new-brand-sunscreen' already exists")