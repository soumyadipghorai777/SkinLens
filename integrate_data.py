"""Integrate downloaded SkinLens data files."""

import csv
import io
import shutil
from pathlib import Path

downloads = Path('C:/Users/Soumy/Downloads')
skinlens = Path('C:/Users/Soumy/skinlens')

# 1. Replace products.csv with downloaded version (it has 16 rows with proper data)
shutil.copy(downloads / 'products.csv', skinlens / 'data/csv/products.csv')
print("Replaced products.csv with downloaded version")

# 2. Update brands.csv - add beminimalist if needed
with open(skinlens / 'data/csv/brands.csv', 'rb') as f:
    raw = f.read()
text = raw.decode('utf-8-sig')
our_brands = list(csv.DictReader(io.StringIO(text)))
our_slugs = {r['slug'] for r in our_brands}

# Check if beminimalist is in downloaded but not ours
with open(downloads / 'brands_rows.csv', 'rb') as f:
    raw = f.read()
text = raw.decode('utf-8-sig')
down_brands = list(csv.DictReader(io.StringIO(text)))

beminimalist = next((r for r in down_brands if r['slug'] == 'beminimalist'), None)
if beminimalist and beminimalist['slug'] not in our_slugs:
    our_brands.append({
        'slug': beminimalist['slug'],
        'name': beminimalist['name'],
        'website': beminimalist['website'],
        'tagline': ''
    })
    print(f"Added brand: beminimalist")

# Write updated brands.csv
with open(skinlens / 'data/csv/brands.csv', 'w', newline='', encoding='utf-8-sig') as f:
    writer = csv.DictWriter(f, fieldnames=['slug', 'name', 'website', 'tagline'], lineterminator='\r\n')
    writer.writeheader()
    for r in our_brands:
        writer.writerow(r)
print(f"Updated brands.csv: {len(our_brands)} brands")

# 2. Copy other CSV files
csv_files_to_copy = [
    'sources_rows.csv',
    'references_rows.csv', 
    'categories_rows.csv',
    'claims_rows.csv',
    'ingredients_rows.csv',
    'product_ingredients_rows.csv'
]

for fname in csv_files_to_copy:
    src = downloads / fname
    dest = skinlens / 'data/csv' / fname
    if src.exists():
        shutil.copy(src, dest)
        print(f"Copied {fname}")
    else:
        print(f"File not found: {fname}")

# 3. Verify the data
print("\n--- Verification ---")
import os

# Products
with open(skinlens / 'data/csv/products.csv', 'rb') as f:
    raw = f.read()
text = raw.decode('utf-8-sig')
rows = list(csv.DictReader(io.StringIO(text)))
print(f"Products: {len(rows)} rows")
if rows:
    print(f"First row slug: {rows[0].get('slug')}")
    print(f"First row image_status: {rows[0].get('image_status')}")
    print(f"First row verification_status: {rows[0].get('verification_status')}")

# Brands
with open(skinlens / 'data/csv/brands.csv', 'rb') as f:
    raw = f.read()
text = raw.decode('utf-8-sig')
br_rows = list(csv.DictReader(io.StringIO(text)))
print(f"\nBrands: {len(br_rows)} rows")
print(f"Brand slugs: {[r['slug'] for r in br_rows]}")

# Sources
with open(skinlens / 'data/csv/sources.csv', 'rb') as f:
    raw = f.read()
text = raw.decode('utf-8-sig')
s_rows = list(csv.DictReader(io.StringIO(text)))
print(f"\nSources: {len(s_rows)} rows")

# Claims
with open(skinlens / 'data/csv/claims.csv', 'rb') as f:
    raw = f.read()
text = raw.decode('utf-8-sig')
c_rows = list(csv.DictReader(io.StringIO(text)))
print(f"\nClaims: {len(c_rows)} rows")

# Ingredients
with open(skinlens / 'data/csv/ingredients.csv', 'rb') as f:
    raw = f.read()
text = raw.decode('utf-8-sig')
i_rows = list(csv.DictReader(io.StringIO(text)))
print(f"\nIngredients: {len(i_rows)} rows")

# Product ingredients
with open(skinlens / 'data/csv/product_ingredients.csv', 'rb') as f:
    raw = f.read()
text = raw.decode('utf-8-sig')
pi_rows = list(csv.DictReader(io.StringIO(text)))
print(f"\nProduct ingredients: {len(pi_rows)} rows")
PYEOF