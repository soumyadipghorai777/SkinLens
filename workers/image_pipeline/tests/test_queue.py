"""Tests for the local queue, image inspection and disk registry."""

from __future__ import annotations

import io
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

from workers.image_pipeline.catalog import LocalCatalog, find_local_image
from workers.image_pipeline.config import load_settings
from workers.image_pipeline.queue import LocalQueue
from workers.image_pipeline.validate import inspect_image


class LocalQueueTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.queue = LocalQueue(Path(self.tmp.name))

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_send_read_delete(self) -> None:
        first = self.queue.send({"product_slug": "a"})
        second = self.queue.send({"product_slug": "b"})
        self.assertEqual(self.queue.depth(), 2)

        messages = self.queue.read(limit=1)
        self.assertEqual(len(messages), 1)
        self.assertEqual(messages[0].slug, "a")

        self.queue.delete(messages[0])
        self.assertEqual(self.queue.depth(), 1)
        self.assertEqual(self.queue.read(limit=5)[0].payload["product_slug"], "b")

        self.queue.archive(self.queue.read(limit=5)[0])
        self.assertEqual(self.queue.depth(), 0)
        self.assertNotEqual(first, second)


class InspectImageTests(unittest.TestCase):
    def setUp(self) -> None:
        self.settings = replace(load_settings(), min_width=16, min_height=16, max_bytes=1_000_000)

    def test_rejects_html_and_svg_text(self) -> None:
        ok, reason, *_ = inspect_image(b"<html>not an image</html>", "text/html", self.settings)
        self.assertFalse(ok)
        self.assertIn("raster", reason)

        ok, reason, *_ = inspect_image(b"<svg xmlns='http://www.w3.org/2000/svg'/>", "image/svg+xml", self.settings)
        self.assertFalse(ok)

    def test_accepts_a_real_png(self) -> None:
        try:
            from PIL import Image
        except ImportError:  # pragma: no cover
            self.skipTest("Pillow not installed")
        buffer = io.BytesIO()
        Image.new("RGB", (64, 64), (240, 220, 200)).save(buffer, format="PNG")
        ok, reason, width, height, fmt = inspect_image(buffer.getvalue(), "image/png", self.settings)
        self.assertTrue(ok, reason)
        self.assertEqual((width, height, fmt), (64, 64, "PNG"))

    def test_rejects_tiny_images(self) -> None:
        try:
            from PIL import Image
        except ImportError:  # pragma: no cover
            self.skipTest("Pillow not installed")
        buffer = io.BytesIO()
        Image.new("RGB", (8, 8), (0, 0, 0)).save(buffer, format="PNG")
        ok, reason, *_ = inspect_image(buffer.getvalue(), "image/png", self.settings)
        self.assertFalse(ok)
        self.assertIn("too small", reason)


class LocalCatalogTests(unittest.TestCase):
    def test_finds_extensions_from_public_products(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "public" / "products").mkdir(parents=True)
            (root / "public" / "products" / "demo-product.webp").write_bytes(b"x")
            settings = replace(load_settings(), root=root, public_dir=root / "public")
            found = find_local_image(settings, "demo-product")
            self.assertIsNotNone(found)
            self.assertEqual(found.name, "demo-product.webp")
            self.assertIsNone(find_local_image(settings, "missing-product"))

    def test_update_image_round_trips_csv(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            csv_dir = root / "data" / "csv"
            csv_dir.mkdir(parents=True)
            (csv_dir / "products.csv").write_text(
                "slug,name,short_name,brand_slug,ingredient_source_url,image_url,image_credit\n"
                "demo,Demo Product,Demo,demo-brand,https://example.com/p,,\n",
                encoding="utf-8",
            )
            (csv_dir / "brands.csv").write_text(
                "slug,name,website\n"
                "demo-brand,Demo Brand,https://example.com\n",
                encoding="utf-8",
            )
            settings = replace(
                load_settings(), root=root, data_dir=root / "data", csv_dir=csv_dir,
                public_dir=root / "public", state_dir=root / "state",
            )
            catalog = LocalCatalog(settings)
            catalog.update_image("demo", "/products/demo.webp", "Demo Brand product page")

            reloaded = LocalCatalog(settings).get("demo")
            self.assertIsNotNone(reloaded)
            self.assertEqual(reloaded.image_url, "/products/demo.webp")
            self.assertEqual(reloaded.image_credit, "Demo Brand product page")
            self.assertTrue((csv_dir / "products.csv.bak").exists())


if __name__ == "__main__":
    unittest.main()
