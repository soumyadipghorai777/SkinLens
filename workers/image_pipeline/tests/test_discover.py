"""Offline tests for HTML candidate extraction (no network required)."""

from __future__ import annotations

import unittest

from workers.image_pipeline.discover import extract_candidates
from workers.image_pipeline.models import ProductRecord

PRODUCT = ProductRecord(
    slug="minimalist-multi-vitamin-sunscreen",
    name="Minimalist SPF 50 Sunscreen (Multi-Vitamin)",
    short_name="Multi-Vitamin SPF 50",
    brand_slug="minimalist",
    brand_name="Minimalist",
    source_url="https://beminimalist.co/products/multi-vitamin-spf-50",
    brand_website="https://beminimalist.co",
)

PAGE_URL = "https://beminimalist.co/products/multi-vitamin-spf-50"

HTML = """
<!doctype html>
<html>
<head>
  <meta property="og:image" content="https://scdn.speedsize.com/abc/images/SPF50New.jpg?width=800" />
  <meta name="twitter:image" content="//beminimalist.co/cdn/shop/files/twitter-card.jpg" />
  <link rel="image_src" href="/cdn/shop/files/image-src.jpg" />
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "Minimalist SPF 50 Sunscreen (Multi-Vitamin)",
    "image": [
      "https://beminimalist.co/cdn/shop/files/jsonld-main.jpg",
      {"@type": "ImageObject", "url": "https://cdn.shopify.com/s/files/1/files/jsonld-second.jpg?width=600"}
    ]
  }
  </script>
</head>
<body>
  <img src="https://beminimalist.co/cdn/shop/files/minimalist-multi-vitamin-pack.jpg"
       alt="Minimalist Multi-Vitamin SPF 50 Sunscreen pack" width="1200" height="1500" />
  <img src="/cdn/shop/files/generic-banner.jpg" alt="Free shipping" />
  <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Minimalist placeholder" />
  <img src="https://beminimalist.co/cdn/shop/files/logo.svg" alt="Minimalist logo" />
</body>
</html>
"""


class ExtractCandidatesTests(unittest.TestCase):
    def setUp(self) -> None:
        self.candidates = extract_candidates(HTML, PAGE_URL, PRODUCT)
        self.urls = [candidate.url for candidate in self.candidates]

    def test_json_ld_images_come_first(self) -> None:
        self.assertTrue(self.urls[0].endswith("/jsonld-main.jpg"), self.urls)
        self.assertIn("https://cdn.shopify.com/s/files/1/files/jsonld-second.jpg?width=1600", self.urls)
        self.assertEqual(self.candidates[0].origin, "json-ld")

    def test_og_image_is_extracted_and_width_bumped(self) -> None:
        self.assertIn("https://scdn.speedsize.com/abc/images/SPF50New.jpg?width=1600", self.urls)

    def test_protocol_relative_and_relative_urls_are_resolved(self) -> None:
        self.assertIn("https://beminimalist.co/cdn/shop/files/twitter-card.jpg", self.urls)
        self.assertIn("https://beminimalist.co/cdn/shop/files/image-src.jpg", self.urls)

    def test_product_img_is_kept_but_unrelated_and_data_uris_are_not(self) -> None:
        self.assertIn("https://beminimalist.co/cdn/shop/files/minimalist-multi-vitamin-pack.jpg", self.urls)
        self.assertFalse(any("generic-banner" in url for url in self.urls))
        self.assertFalse(any(url.startswith("data:") for url in self.urls))

    def test_logo_urls_are_dropped(self) -> None:
        self.assertFalse(any("logo" in url.lower() for url in self.urls))

    def test_candidates_are_unique(self) -> None:
        self.assertEqual(len(self.urls), len(set(self.urls)))


if __name__ == "__main__":
    unittest.main()
