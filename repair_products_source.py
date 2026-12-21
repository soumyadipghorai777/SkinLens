"""Restore ingredient source title/URL on the 15 products from the archived research file,
and de-duplicate pipe-separated vocab lists. Preserves 28 columns, BOM and CRLF."""

import csv
import json
from pathlib import Path

ALLOWED_CONCERNS = {
    "oil_control", "acne", "hydration", "dullness", "dark_spots", "redness", "barrier_support"
}
ALLOWED_SKIN = {"oily", "combination", "normal", "dry", "sensitive"}

root = Path(".")
csv_path = root / "data/csv/products.csv"
raw_path = root / "research/raw-incis.json"

raw = json.loads(raw_path.read_text(encoding="utf-8"))["products"]

with open(csv_path, "r", encoding="utf-8-sig", newline="") as f:
    reader = csv.DictReader(f)
    fieldnames = reader.fieldnames
    rows = list(reader)

changed = []
for row in rows:
    slug = row["slug"]
    archived = raw.get(slug)
    if archived:
        for col, key in (
            ("ingredient_source_title", "sourceTitle"),
            ("ingredient_source_url", "sourceUrl"),
        ):
            old = row.get(col, "")
            new = archived.get(key, old)
            if new and new != old:
                row[col] = new
                changed.append((slug, col, old, new))

    for col, allowed in (("concerns", ALLOWED_CONCERNS), ("skin_types", ALLOWED_SKIN)):
        parts = [p.strip() for p in (row.get(col) or "").split("|") if p.strip()]
        deduped = list(dict.fromkeys(p for p in parts if p in allowed))
        dropped = [p for p in parts if p not in allowed]
        if dropped:
            print(f"  dropped invalid {col} for {slug}: {dropped}")
        row[col] = "|".join(deduped)

with open(csv_path, "w", encoding="utf-8-sig", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=fieldnames, lineterminator="\r\n")
    writer.writeheader()
    writer.writerows(rows)

print(f"Updated {len(changed)} source fields:")
for slug, col, old, new in changed:
    print(f"  {slug} [{col}]\n    old: {old}\n    new: {new}")
