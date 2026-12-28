from __future__ import annotations

import asyncio
import logging
import re
import time
from typing import Dict, List, Optional, Tuple

import httpx

logger = logging.getLogger(__name__)

WIKIMEDIA_API = "https://commons.wikimedia.org/w/api.php"
WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php"
USER_AGENT = "MedimateHealthApp/3.0 (https://medimate.local; contact@medimate.local)"

# Simple in-memory cache: query_lower -> (expires_at, image_dict_or_none)
_CACHE: Dict[str, Tuple[float, Optional[Dict[str, str]]]] = {}
_CACHE_TTL_SECONDS = 3600  # 1 hour

_BAD_TITLE_RE = re.compile(
    r"\b(?:logo|icon|flag|coat of arms|map|stamp|diagram|svg|chart|symbol|emblem|seal|button)\b",
    re.IGNORECASE,
)


def _clean_title(raw: str, fallback: str) -> str:
    title = re.sub(r"^File:", "", raw or "", flags=re.IGNORECASE)
    title = title.rsplit(".", 1)[0].replace("_", " ").strip()
    return (title[:60] if title else fallback.title()).strip()


async def _try_wikipedia_lead_image(client: httpx.AsyncClient, query: str) -> Optional[Dict[str, str]]:
    """Wikipedia pageimages gives clean, curated lead photos for exercises, foods, anatomy, etc."""
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": query,
        "gsrlimit": 5,
        "prop": "pageimages|info",
        "inprop": "url",
        "piprop": "thumbnail|original",
        "pithumbsize": 640,
    }
    try:
        resp = await client.get(WIKIPEDIA_API, params=params, timeout=5.0)
        resp.raise_for_status()
        pages = list((resp.json().get("query", {}).get("pages") or {}).values())
        pages.sort(key=lambda p: p.get("index", 999))
        for page in pages:
            thumb = (page.get("thumbnail") or {}).get("source")
            if not thumb:
                continue
            lower = thumb.lower()
            if any(bad in lower for bad in (".svg", ".gif", "commons-logo", "wiki-logo")):
                continue
            title = str(page.get("title") or query).strip()
            if _BAD_TITLE_RE.search(title):
                continue
            return {
                "title": title[:60],
                "query": query,
                "url": thumb,
                "source_url": page.get("fullurl") or thumb,
            }
    except Exception as exc:
        logger.debug("Wikipedia image lookup failed for %r: %s", query, exc)
    return None


async def _try_wikimedia_commons(client: httpx.AsyncClient, query: str) -> Optional[Dict[str, str]]:
    """Fallback to Wikimedia Commons bitmap search with strict size/type filtering."""
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": f"{query}",
        "gsrnamespace": 6,
        "gsrlimit": 8,
        "prop": "imageinfo",
        "iiprop": "url|mime|size",
        "iiurlwidth": 640,
    }
    try:
        resp = await client.get(WIKIMEDIA_API, params=params, timeout=5.0)
        resp.raise_for_status()
        pages = list((resp.json().get("query", {}).get("pages") or {}).values())
        pages.sort(key=lambda p: p.get("index", 999))
        for page in pages:
            info_list = page.get("imageinfo") or []
            if not info_list:
                continue
            info = info_list[0]
            mime = str(info.get("mime") or "")
            if mime not in ("image/jpeg", "image/png", "image/webp"):
                continue
            width = int(info.get("width") or 0)
            height = int(info.get("height") or 0)
            if width < 250 or height < 180:
                continue
            raw_title = str(page.get("title") or "")
            if _BAD_TITLE_RE.search(raw_title):
                continue
            thumb = info.get("thumburl") or info.get("url")
            if not thumb:
                continue
            return {
                "title": _clean_title(raw_title, query),
                "query": query,
                "url": thumb,
                "source_url": info.get("descriptionurl") or thumb,
            }
    except Exception as exc:
        logger.debug("Wikimedia Commons lookup failed for %r: %s", query, exc)
    return None


async def _fetch_one_image(client: httpx.AsyncClient, query: str) -> Optional[Dict[str, str]]:
    key = query.lower().strip()
    now = time.monotonic()
    cached = _CACHE.get(key)
    if cached and cached[0] > now:
        return cached[1]

    # Prefer curated Wikipedia lead photos first (faster & cleaner), then Wikimedia Commons
    item = await _try_wikipedia_lead_image(client, query)
    if not item:
        item = await _try_wikimedia_commons(client, query)

    _CACHE[key] = (now + (_CACHE_TTL_SECONDS if item else 120), item)
    return item


async def fetch_online_images(queries: List[str], max_images: int = 3) -> List[Dict[str, str]]:
    """Concurrently fetch up to max_images verified, high-relevance online images with caching."""
    clean_queries: List[str] = []
    seen_q = set()
    for q in queries:
        qn = q.strip()
        if qn and qn.lower() not in seen_q:
            seen_q.add(qn.lower())
            clean_queries.append(qn)
        if len(clean_queries) >= max_images + 2:
            break

    if not clean_queries:
        return []

    async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}, follow_redirects=True) as client:
        fetched = await asyncio.gather(*[_fetch_one_image(client, q) for q in clean_queries])

    images: List[Dict[str, str]] = []
    seen_urls = set()
    for item in fetched:
        if item and item["url"] not in seen_urls:
            seen_urls.add(item["url"])
            images.append(item)
        if len(images) >= max_images:
            break
    return images
