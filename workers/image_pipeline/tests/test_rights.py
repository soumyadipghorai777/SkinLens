"""Unit tests for the provenance / rights heuristic."""

from __future__ import annotations

import unittest
from dataclasses import replace

from workers.image_pipeline.config import load_settings
from workers.image_pipeline.models import ProductRecord
from workers.image_pipeline.rights import classify

PRODUCT = ProductRecord(
    slug="minimalist-multi-vitamin-sunscreen",
    name="Minimalist SPF 50 Sunscreen (Multi-Vitamin)",
    short_name="Multi-Vitamin SPF 50",
    brand_slug="minimalist",
    brand_name="Minimalist",
    source_url="https://beminimalist.co/products/multi-vitamin-spf-50",
    brand_website="https://beminimalist.co",
)


class RightsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.settings = load_settings()
        # Keep the tests independent from whatever is in .env.local.
        self.strict = replace(
            self.settings, allowed_domains=(), allow_retailer=False, mode="local"
        )

    def test_brand_page_with_brand_cdn_is_brand_owned(self) -> None:
        decision = classify(
            "https://beminimalist.co/products/multi-vitamin-spf-50",
            "https://scdn.speedsize.com/abc/images/SPF50New.jpg",
            PRODUCT,
            self.strict,
        )
        self.assertEqual(decision.status, "brand_owned")
        self.assertTrue(decision.publishable)

    def test_brand_domain_image_is_brand_owned(self) -> None:
        decision = classify(
            "https://beminimalist.co/products/multi-vitamin-spf-50",
            "https://beminimalist.co/cdn/shop/files/SPF50.jpg",
            PRODUCT,
            self.strict,
        )
        self.assertEqual(decision.status, "brand_owned")
        self.assertTrue(decision.publishable)

    def test_retailer_listing_is_held_for_review(self) -> None:
        decision = classify(
            "https://www.nykaa.com/minimalist-spf-50/p/123",
            "https://adn.nykaa.com/media/catalog/product/minimalist.jpg",
            PRODUCT,
            self.strict,
        )
        self.assertEqual(decision.status, "retailer")
        self.assertFalse(decision.publishable)

    def test_retailer_allowed_when_operator_opts_in(self) -> None:
        permissive = replace(self.strict, allow_retailer=True)
        decision = classify(
            "https://www.nykaa.com/minimalist-spf-50/p/123",
            "https://adn.nykaa.com/media/catalog/product/minimalist.jpg",
            PRODUCT,
            permissive,
        )
        self.assertEqual(decision.status, "retailer")
        self.assertTrue(decision.publishable)

    def test_unknown_host_needs_review(self) -> None:
        decision = classify(
            "https://beminimalist.co/products/multi-vitamin-spf-50",
            "https://random-blog.example/pics/pack.jpg",
            PRODUCT,
            self.strict,
        )
        self.assertEqual(decision.status, "unknown")
        self.assertFalse(decision.publishable)

    def test_marketplace_is_held_for_review(self) -> None:
        decision = classify(
            "https://www.amazon.in/dp/B000000000",
            "https://m.media-amazon.com/images/I/abc.jpg",
            PRODUCT,
            self.strict,
        )
        self.assertEqual(decision.status, "marketplace")
        self.assertFalse(decision.publishable)

    def test_local_file_is_trusted(self) -> None:
        decision = classify("local", "file:///C:/repo/public/products/x.jpg", PRODUCT, self.strict)
        self.assertEqual(decision.status, "existing_local")
        self.assertTrue(decision.publishable)

    def test_allowlist_override_trusts_host(self) -> None:
        override = replace(self.strict, allowed_domains=("random-blog.example",))
        decision = classify(
            "https://beminimalist.co/products/multi-vitamin-spf-50",
            "https://random-blog.example/pics/pack.jpg",
            PRODUCT,
            override,
        )
        self.assertEqual(decision.status, "brand_owned")
        self.assertTrue(decision.publishable)


if __name__ == "__main__":
    unittest.main()
