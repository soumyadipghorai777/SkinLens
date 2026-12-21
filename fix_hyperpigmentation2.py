"""Fix hyperpigmentation deduplication in products.csv."""

import csv
from pathlib import Path

csv_path = Path("data/csv/products.csv")

with open(csv_path, "r", encoding="utf-8-sig", newline="") as f:
    reader = csv.DictReader(f)
    rows = list(reader)

# Fix hyperpigmentation -> barrier_support for dot-key products, deduplicating
for row in rows:
    concerns = row.get("concerns", "")
    if "hyperpigmentation" in concerns:
        # Replace hyperpigmentation with barrier_support, but don't double-up
        if "barrier_support" not in concerns:
            concerns = concerns.replace("hyperpigmentation", "barrier_support")
        else:
            concerns = concerns.replace("hyperpigmentation", "")
        row["concerns"] = concerns

# Write back
with open(csv_path, "w", newline="", encoding="utf-8-sig") as f:
    writer = csv.DictWriter(f, fieldnames=rows[0].keys(), lineterminator="\r\n")
    writer.writeheader()
    for row in rows:
        writer.writerow(row)

print("Fixed hyperpigmentation deduplication")

# Verify
import csv, io
with open(csv_path, "rb") as f:
    raw = f.read()
print("BOM:", raw[:3] == b"\xef\xbb\xbf")
text = raw.decode("utf-8-sig")
rs = list(csv.DictReader(io.StringIO(text)))
print("dot-key concerns:", [r.get('concerns') for r in rs if 'dot-key' in r.get('slug','')])
" 2>&1