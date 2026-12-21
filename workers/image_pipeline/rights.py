"""Provenance / usage-rights classification.

This is a *provenance heuristic*, not a legal clearance. It answers one narrow
question: where did this file come from, and does SkinLens' stated policy allow
publishing it automatically?

Policy (change via env vars in config.py):
  * brand_owned   -> found on the brand's own product page (or the brand's own
                     CDN). Published automatically with credit.
  * retailer      -> hosted on a retailer listing. Held for review unless
                     IMAGE_PIPELINE_ALLOW_RETAILER=1.
  * marketplace   -> hosted on a marketplace (Amazon, Flipkart, ...). Held for review.
  * unknown       -> anything else. Held for review.
  * existing_local-> a file already sitting in public/products/. Trusted as-is.

When a candidate needs review it is still downloaded, checked and optimised, and
a preview is saved — it is simply not written to the product row until an
operator approves it.
"""

from __future__ import annotations

from .config import (
    BRAND_CDN_DOMAINS,
    MARKETPLACE_DOMAINS,
    RETAILER_DOMAINS,
    Settings,
)
from .models import ProductRecord, RightsDecision
from .util import domain_of, host_of


def classify(
    page_url: str,
    image_url: str,
    product: ProductRecord,
    settings: Settings,
) -> RightsDecision:
    if image_url.startswith("file://"):
        return RightsDecision(
            status="existing_local",
            note="Local file already stored in public/products/.",
            publishable=True,
        )

    page_domain = domain_of(page_url)
    image_domain = domain_of(image_url)
    brand_domain = domain_of(product.brand_website)
    image_host = host_of(image_url)

    trusted_override = bool(settings.allowed_domains) and (
        image_domain in settings.allowed_domains or image_host in settings.allowed_domains
    )
    if trusted_override:
        return RightsDecision(
            status="brand_owned",
            note=f"Host {image_domain} is on IMAGE_PIPELINE_ALLOWED_DOMAINS.",
            publishable=True,
        )

    on_brand_page = bool(brand_domain and page_domain == brand_domain)

    if image_domain == brand_domain and brand_domain:
        return RightsDecision(
            status="brand_owned",
            note=(
                f"Served from {brand_domain} (brand-owned domain). "
                f"Pack image used for product identification with credit to {product.brand_name}."
            ),
            publishable=True,
        )

    if on_brand_page and (image_domain in BRAND_CDN_DOMAINS or image_host == host_of(page_url)):
        return RightsDecision(
            status="brand_owned",
            note=(
                f"Published on {product.brand_name}'s own product page ({page_domain}) via "
                f"{image_domain or 'the same host'}. Used for product identification with credit."
            ),
            publishable=True,
        )

    if image_domain in RETAILER_DOMAINS or page_domain in RETAILER_DOMAINS:
        return RightsDecision(
            status="retailer",
            note=f"Retailer listing ({image_domain or page_domain}). Confirm usage before publishing.",
            publishable=settings.allow_retailer,
        )

    if image_domain in MARKETPLACE_DOMAINS or page_domain in MARKETPLACE_DOMAINS:
        return RightsDecision(
            status="marketplace",
            note=f"Marketplace listing ({image_domain or page_domain}). Confirm usage before publishing.",
            publishable=settings.allow_retailer,
        )

    return RightsDecision(
        status="unknown",
        note=(
            f"Unverified host ({image_domain or 'unknown'}). "
            "Operator review required before publishing."
        ),
        publishable=False,
    )
