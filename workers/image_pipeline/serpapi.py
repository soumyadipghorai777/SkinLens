"""Optional SerpAPI helper to find exact product pages when search engines return category pages."""

from __future__ import annotations

import os
from typing import Any

import httpx

from .source_urls import is_product_url


def serpapi_search_product_page(brand: str, name: str, api_key: str | None = None) -> str | None:
    key = api_key or os.getenv("SERPAPI_API_KEY") or os.getenv("SERPAPI_KEY")
    if not key:
        return None
    query = f'"{brand}" "{name}" sunscreen'
    params = {
        "engine": "google",
        "q": query,
        "api_key": key,
        "num": 10,
        "gl": "in",
        "hl": "en",
    }
    try:
        response = httpx.get("https://serpapi.com/search.json", params=params, timeout=20.0)
        response.raise_for_status()
        data = response.json()
    except Exception:
        return None

    candidates: list[str] = []
    for result in data.get("organic_results", []) or []:
        link = result.get("link")
        if isinstance(link, str) and is_product_url(link):
            candidates.append(link)
    # Prefer retailer/D2C product URLs over generic blog pages
    for preferred in ("nykaa.com", "1mg.com", "amazon.in", "beminimalist.co", "clinikally.com"):
        for link in candidates:
            if preferred in link.lower():
                return link
    return candidates[0] if candidates else None