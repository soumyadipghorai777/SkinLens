"""Product sources: local CSV + SQLite (default) and Supabase (when configured)."""

from __future__ import annotations

import csv
import io
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .config import Settings
from .models import ProductRecord
from .util import atomic_write_text, ensure_dir, get_logger, read_text_with_bom

IMAGE_EXTENSIONS = (".webp", ".avif", ".jpg", ".jpeg", ".png")
PRODUCT_FIELDS = (
    "slug",
    "name",
    "short_name",
    "brand_slug",
    "brand_name",
    "source_url",
    "brand_website",
    "spf",
    "pa",
    "size_value",
    "size_unit",
    "image_url",
    "image_credit",
)


def find_local_image(settings: Settings, slug: str) -> Path | None:
    """Return the first existing public/products/{slug}.{ext} file."""
    folder = settings.public_dir / "products"
    for ext in IMAGE_EXTENSIONS:
        candidate = folder / f"{slug}{ext}"
        if candidate.exists():
            return candidate
    return None


class LocalCatalog:
    """Reads data/csv/products.csv (+ brands.csv) and writes back to CSV + SQLite.

    Keeping the CSV and SQLite in sync means the running Next.js dev server picks
    up a new image on the very next request, and ``npm run db:import`` stays
    consistent.
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.csv_path = settings.csv_dir / "products.csv"
        self.brands_path = settings.csv_dir / "brands.csv"
        self.db_path = settings.data_dir / "skinlens.db"
        self.log = get_logger()

    # -- reading -----------------------------------------------------------
    def _read_csv(self, path: Path) -> tuple[list[str], list[dict[str, str]], bool, str]:
        if not path.exists():
            raise FileNotFoundError(f"CSV not found: {path}")
        text, had_bom = read_text_with_bom(path)
        newline = "\r\n" if "\r\n" in text else "\n"
        reader = csv.DictReader(io.StringIO(text, newline=""))
        rows = [dict(row) for row in reader]
        return list(reader.fieldnames or []), rows, had_bom, newline

    def _write_csv(
        self, path: Path, fieldnames: list[str], rows: list[dict[str, str]], had_bom: bool, newline: str
    ) -> None:
        buffer = io.StringIO(newline="")
        writer = csv.DictWriter(
            buffer,
            fieldnames=fieldnames,
            extrasaction="ignore",
            lineterminator=newline,
            quoting=csv.QUOTE_MINIMAL,
        )
        writer.writeheader()
        for row in rows:
            writer.writerow({key: row.get(key, "") for key in fieldnames})
        atomic_write_text(path, buffer.getvalue(), bom=had_bom)

    def brands(self) -> dict[str, dict[str, str]]:
        if not self.brands_path.exists():
            return {}
        _, rows, _, _ = self._read_csv(self.brands_path)
        return {row["slug"]: row for row in rows if row.get("slug")}

    def products(self) -> list[ProductRecord]:
        fieldnames, rows, _, _ = self._read_csv(self.csv_path)
        brands = self.brands()
        records: list[ProductRecord] = []
        for row in rows:
            brand = brands.get(row.get("brand_slug", ""), {})
            records.append(
                ProductRecord(
                    slug=row.get("slug", ""),
                    name=row.get("name", ""),
                    short_name=row.get("short_name", ""),
                    brand_slug=row.get("brand_slug", ""),
                    brand_name=brand.get("name") or row.get("brand_slug", ""),
                    brand_website=(brand.get("website") or "").strip() or None,
                    source_url=(row.get("ingredient_source_url") or "").strip(),
                    spf=(row.get("spf") or "").strip() or None,
                    pa=(row.get("pa") or "").strip() or None,
                    size_value=(row.get("size_value") or "").strip() or None,
                    size_unit=(row.get("size_unit") or "").strip() or None,
                    image_url=(row.get("image_url") or "").strip() or None,
                    image_credit=(row.get("image_credit") or "").strip() or None,
                )
            )
        # Keep the declared column set honest so a renamed CSV column fails loudly.
        if fieldnames and "slug" not in fieldnames:
            raise ValueError("products.csv is missing the slug column")
        return records

    def get(self, slug: str) -> ProductRecord | None:
        return next((product for product in self.products() if product.slug == slug), None)

    def missing_images(self) -> list[ProductRecord]:
        return [
            product
            for product in self.products()
            if not product.has_image or find_local_image(self.settings, product.slug) is None
        ]

    # -- writing -----------------------------------------------------------
    def update_image(self, slug: str, image_url: str, credit: str) -> None:
        fieldnames, rows, had_bom, newline = self._read_csv(self.csv_path)
        if "image_url" not in fieldnames:
            fieldnames.extend(["image_url", "image_credit"])
        if "image_credit" not in fieldnames:
            fieldnames.append("image_credit")

        matched = False
        for row in rows:
            if row.get("slug") == slug:
                row["image_url"] = image_url
                row["image_credit"] = credit
                matched = True
                break
        if not matched:
            raise KeyError(f"unknown product slug: {slug}")

        backup = self.csv_path.with_suffix(".csv.bak")
        if not backup.exists():
            backup.write_bytes(self.csv_path.read_bytes())

        self._write_csv(self.csv_path, fieldnames, rows, had_bom, newline)
        self._update_sqlite(slug, image_url, credit)

    def _update_sqlite(self, slug: str, image_url: str, credit: str) -> None:
        if not self.db_path.exists():
            self.log.debug("SQLite database not found at %s; skipped direct update", self.db_path)
            return
        try:
            connection = sqlite3.connect(str(self.db_path), timeout=15)
            try:
                connection.execute("PRAGMA busy_timeout = 15000")
                columns = {
                    row[1] for row in connection.execute("PRAGMA table_info(products)").fetchall()
                }
                if "image_url" not in columns:
                    connection.execute("ALTER TABLE products ADD COLUMN image_url TEXT")
                if "image_credit" not in columns:
                    connection.execute("ALTER TABLE products ADD COLUMN image_credit TEXT")
                connection.execute(
                    "UPDATE products SET image_url = ?, image_credit = ? WHERE slug = ?",
                    (image_url, credit, slug),
                )
                connection.commit()
            finally:
                connection.close()
        except sqlite3.Error as error:  # pragma: no cover - environment dependent
            self.log.warning("Could not update SQLite directly (%s); run `npm run db:import`.", error)

    # -- provenance log ----------------------------------------------------
    def mark_image_status(self, slug: str, status: str) -> None:
        """The local schema has no image_status column; the review queue lives in state/."""
        del slug, status

    @property
    def records_path(self) -> Path:
        return self.settings.state_dir / "product_images.jsonl"

    def record_candidate(self, record: dict[str, Any]) -> None:
        ensure_dir(self.settings.state_dir)
        with self.records_path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")

    def latest_records(self) -> dict[str, dict[str, Any]]:
        """Most recent recorded candidate per product slug."""
        latest: dict[str, dict[str, Any]] = {}
        if not self.records_path.exists():
            return latest
        for line in self.records_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError:
                continue
            slug = record.get("product_slug")
            if slug:
                latest[slug] = record
        return latest


class SupabaseCatalog:
    """Products live in Postgres; images are uploaded to Storage + updated by REST."""

    def __init__(self, settings: Settings) -> None:
        if not settings.supabase_url or not settings.supabase_service_key:
            raise RuntimeError("Supabase is not configured (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)")
        self.settings = settings
        self.base_url = settings.supabase_url.rstrip("/")
        self.log = get_logger()

    def _headers(self, extra: dict[str, str] | None = None) -> dict[str, str]:
        headers = {
            "apikey": self.settings.supabase_service_key or "",
            "Authorization": f"Bearer {self.settings.supabase_service_key}",
            "Content-Type": "application/json",
        }
        if extra:
            headers.update(extra)
        return headers

    def _request(self, method: str, path: str, **kwargs: Any) -> Any:
        try:
            import httpx
        except ImportError as error:  # pragma: no cover
            raise RuntimeError("httpx is required for Supabase mode: pip install -r requirements.txt") from error

        url = f"{self.base_url}/rest/v1/{path.lstrip('/')}"
        headers = self._headers(kwargs.pop("headers", None))
        response = httpx.request(
            method, url, headers=headers, timeout=self.settings.request_timeout, **kwargs
        )
        if response.status_code >= 400:
            raise RuntimeError(f"Supabase {method} {path} -> {response.status_code}: {response.text[:300]}")
        if not response.content:
            return None
        return response.json()

    def products(self) -> list[ProductRecord]:
        rows = self._request(
            "GET",
            "products?select=*,brands(name,website)&order=sort_order.asc,id.asc",
        )
        records: list[ProductRecord] = []
        for row in rows or []:
            brand = row.get("brands") or {}
            records.append(
                ProductRecord(
                    slug=row.get("slug", ""),
                    name=row.get("name", ""),
                    short_name=row.get("short_name", ""),
                    brand_slug="",
                    brand_name=brand.get("name") or "",
                    brand_website=(brand.get("website") or "").strip() or None,
                    source_url=(row.get("ingredient_source_url") or "").strip(),
                    spf=row.get("spf"),
                    pa=row.get("pa"),
                    size_value=str(row["size_value"]) if row.get("size_value") is not None else None,
                    size_unit=row.get("size_unit"),
                    image_url=row.get("image_url"),
                    image_credit=row.get("image_credit"),
                )
            )
        return records

    def get(self, slug: str) -> ProductRecord | None:
        return next((product for product in self.products() if product.slug == slug), None)

    def missing_images(self) -> list[ProductRecord]:
        return [product for product in self.products() if not product.has_image]

    def update_image(self, slug: str, image_url: str, credit: str, status: str = "published") -> None:
        self._request(
            "PATCH",
            f"products?slug=eq.{slug}",
            headers={"Prefer": "return=minimal"},
            json={
                "image_url": image_url,
                "image_credit": credit,
                "image_status": status,
                "image_updated_at": datetime.now(timezone.utc).isoformat(),
            },
        )

    def mark_image_status(self, slug: str, status: str) -> None:
        try:
            self._request(
                "PATCH",
                f"products?slug=eq.{slug}",
                headers={"Prefer": "return=minimal"},
                json={"image_status": status},
            )
        except RuntimeError as error:
            self.log.warning("Could not set image_status=%s for %s: %s", status, slug, error)

    def record_candidate(self, record: dict[str, Any]) -> None:
        slug = record.get("product_slug")
        checksum = record.get("checksum")
        if slug and checksum:
            existing = self._request(
                "GET",
                f"product_images?select=id&product_slug=eq.{slug}&checksum=eq.{checksum}&limit=1",
            )
            if existing:
                self._request(
                    "PATCH",
                    f"product_images?id=eq.{existing[0]['id']}",
                    headers={"Prefer": "return=minimal"},
                    json={key: value for key, value in record.items() if key != "product_slug"},
                )
                return
        self._request(
            "POST",
            "product_images",
            headers={"Prefer": "return=minimal"},
            json=record,
        )
