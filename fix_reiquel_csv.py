"""Update Re'equil CSV image_url to .jpeg, preserving all columns."""

import csv
import io
from pathlib import Path

csv_path = Path("data/csv/products.csv")

# Read ORIGINAL CSV with all columns
with open(csv_path, "rb") as f:
    raw = f.read()
text = raw.decode("utf-8-sig")
original_rows = list(csv.DictReader(io.StringIO(text)))

# Get the fieldnames
fieldnames = list(original_rows[0].keys()) if original_rows else []

# Find Re'equil row in original
requil_row = None
for row in original_rows:
    if row.get("slug") == "requil-ultra-matte-dry-touch-sunscreen":
        requil_row = row
        break

if requil_row is None:
    print("Re'equil row not found in original CSV!")
else:
    print("Found Re'equil row")
    print("Original image_url:", requil_row.get("image_url"))

    # Update image_url only
    requil_row["image_url"] = "/products/requil-ultra-matte-dry-touch-sunscreen.jpeg"
    requil_row["image_credit"] = "Re'equil product page"

    # Write back preserving all columns
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in original_rows:
            if row.get("slug") == "requil-ultra-matte-dry-touch-sunscreen":
                row["image_url"] = "/products/requil-ultra-matte-dry-touch-sunscreen.jpeg"
                row["image_credit"] = "Re'equil product page"
            writer.writerow(row)

    print("CSV updated successfully with all columns preserved")

    # Verify
    with open(csv_path, "rb") as f:
        verify = f.read()
        print("BOM:", verify[:3] == b"\xef\xbb\xbf")
        vtext = verify.decode("utf-8-sig")
        # Check Re'equil line
        for line in vtext.splitlines():
            if "requil" in line.lower():
                print("Re'equil line:", line)