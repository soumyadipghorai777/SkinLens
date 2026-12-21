"""Unit tests for candidate <-> product matching.

Run from the repo root:

    python -m unittest discover -s workers/image_pipeline/tests -t .
"""

from __future__ import annotations

import unittest
from dataclasses import replace

from workers.image_pipeline.config import load_settings
from workers.image_pipeline.models import ImageCandidate, ProductRecord
from workers.image_pipeline.validate import (
    brand_tokens,
    cross_brand_conflict,
    distinctive_tokens,
    match_score,
)

MINIMALIST = ProductRecord(
    slug="minimalist-multi-vitamin-sunscreen",
    name="Minimalist SPF 50 Sunscreen (Multi-Vitamin)",
    short_name="Multi-Vitamin SPF 50",
    brand_slug="minimalist",
    brand_name="Minimalist",
    source_url="https://beminimalist.co/products/multi-vitamin-spf-50",
    brand_website="https://beminimalist.co",
    spf="SPF 50",
    size_value="50",
    size_unit="g",
)

REQUIL = ProductRecord(
    slug="requil-ultra-matte-dry-touch-sunscreen",
    name="Re'equil Ultra Matte Dry Touch Sunscreen Gel",
    short_name="Ultra Matte Dry Touch",
    brand_slug="requil",
    brand_name="Re'equil",
    source_url="https://www.requil.com/products/ultra-matte-dry-touch-sunscreen",
    brand_website="https://www.requil.com",
    spf="SPF 50",
    size_value="50",
    size_unit="g",
)


def all_brand_tokens(*products: ProductRecord) -> dict[str, set[str]]:
    mapping: dict[str, set[str]] = {}
    for product in products:
        mapping.setdefault(product.brand_slug, set()).update(brand_tokens(product))
    return mapping


class MatchScoreTests(unittest.TestCase):
    def setUp(self) -> None:
        self.settings = load_settings()

    def test_brand_tokens_cover_name_slug_and_domain(self) -> None:
        tokens = brand_tokens(MINIMALIST)
        self.assertIn("minimalist", tokens)
        self.assertIn("beminimalist", tokens)

    def test_distinctive_tokens_strip_brand_and_generic_words(self) -> None:
        tokens = distinctive_tokens(MINIMALIST)
        self.assertNotIn("minimalist", tokens)
        self.assertNotIn("sunscreen", tokens)
        self.assertIn("multi", tokens)
        self.assertIn("vitamin", tokens)

    def test_real_og_image_scores_above_threshold(self) -> None:
        candidate = ImageCandidate(
            url="https://scdn.speedsize.com/abc123/images/SPF50New.jpg?width=1600",
            origin="og:image",
            alt="Minimalist SPF 50 Sunscreen Multi-Vitamin",
        )
        score = match_score(MINIMALIST, candidate)
        self.assertGreaterEqual(score, self.settings.min_score, f"score={score}")

    def test_exact_slug_in_url_is_a_perfect_match(self) -> None:
        candidate = ImageCandidate(
            url="https://beminimalist.co/cdn/shop/files/minimalist-multi-vitamin-sunscreen.webp",
            origin="json-ld",
        )
        self.assertEqual(match_score(MINIMALIST, candidate), 1.0)

    def test_logo_urls_are_rejected(self) -> None:
        candidate = ImageCandidate(
            url="https://beminimalist.co/cdn/shop/files/minimalist-logo.png",
            origin="img",
            alt="Minimalist logo",
        )
        self.assertEqual(match_score(MINIMALIST, candidate), 0.0)

    def test_unrelated_image_scores_below_threshold(self) -> None:
        candidate = ImageCandidate(
            url="https://cdn.shopify.com/s/files/1/0001/banner-summer-sale.jpg",
            origin="img",
            alt="Summer sale",
        )
        self.assertLess(match_score(MINIMALIST, candidate), self.settings.min_score)

    def test_other_brand_image_is_flagged(self) -> None:
        candidate = ImageCandidate(
            url="https://cdn.shopify.com/s/files/1/files/requil-ultra-matte-dry-touch.jpg",
            origin="img",
            alt="Re'equil Ultra Matte Dry Touch Sunscreen",
        )
        mapping = all_brand_tokens(MINIMALIST, REQUIL)
        conflict = cross_brand_conflict(MINIMALIST, candidate, mapping)
        self.assertIsNotNone(conflict)

    def test_own_image_is_not_flagged(self) -> None:
        candidate = ImageCandidate(
            url="https://scdn.speedsize.com/abc/SPF50New.jpg",
            origin="og:image",
            alt="Minimalist SPF 50 Sunscreen",
        )
        mapping = all_brand_tokens(MINIMALIST, REQUIL)
        self.assertIsNone(cross_brand_conflict(MINIMALIST, candidate, mapping))


if __name__ == "__main__":
    unittest.main()
