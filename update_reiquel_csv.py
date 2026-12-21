"""Update Re'equil CSV to use .jpeg instead of .png."""

import csv
import io
from pathlib import Path

csv_path = Path("data/csv/products.csv")

# Read current CSV
with open(csv_path, "rb") as f:
    raw = f.read()
    text = raw.decode("utf-8-sig")
    rows = list(csv.DictReader(io.StringIO(text)))

# Find Re'equil row
for row in rows:
    if row["slug"] == "requil-ultra-matte-dry-touch-sunscreen":
        print("Current image_url:", row["image_url"])
        print("Current image_credit:", row["image_credit"])
        # Update image_url
        row["image_url"] = "/products/requil-ultra-matte-dry-touch-sunscreen.jpeg"
        row["image_credit"] = "Re'equil product page"
        break

# Write back with BOM and CRLF
new_text = "slug,name,short_name,brand_slug,ingredient_source_url,image_url,image_credit\r\n"
for row in rows:
    new_text += ",".join(
        [
            row.get("slug", ""),
            row.get("name", ""),
            row.get("short_name", ""),
            row.get("brand_slug", ""),
            row.get("ingredient_source_url", ""),
            row.get("image_url", ""),
            row.get("image_credit", ""),
        ]
    ) + "\r\n"

with open(csv_path, "wb") as f:
    f.write(new_text.encode("utf-8-sig"))

print("CSV updated successfully")

# Verify
with open(csv_path, "rb") as f:
    verify = f.read()
    print("BOM after update:", verify[:3] == b"\xef\xbb\xbf")
    verify_text = verify.decode("utf-8-sig")
    for line in verify_text.splitlines():
        if "requil" in line.lower():
            print("Re'equil line:", line)