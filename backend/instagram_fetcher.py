import asyncio
import logging
import random
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

import aiohttp

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.4; rv:125.0) Gecko/20100101 Firefox/125.0",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
]

IG_APP_IDS = [
    "936619743392459",
    "1217981644879628",
]

CACHE_TTL_HOURS = 6
USERNAME_RE = re.compile(r"^[A-Za-z0-9._]{1,30}$")


def extract_username(url: str) -> str:
    match = re.search(r"instagram\.com/([^/?#]+)", url)
    if not match:
        raise ValueError("Invalid Instagram URL")
    username = match.group(1).strip().rstrip("/").lstrip("@")
    if username in ("p", "reel", "reels", "stories", "explore", "accounts"):
        raise ValueError("Not a profile URL")
    if not USERNAME_RE.match(username):
        raise ValueError("Invalid Instagram username")
    return username


def _parse_user_data(user_data: dict) -> dict:
    bio = user_data.get("biography", "")
    followers = user_data.get("edge_followed_by", {}).get("count", 0)
    profile_picture_url = user_data.get("profile_pic_url_hd") or user_data.get("profile_pic_url", "")

    edges = user_data.get("edge_owner_to_timeline_media", {}).get("edges", [])
    captions = []
    total_likes = 0
    total_comments = 0
    total_video_views = 0
    post_count = 0

    for edge in edges[:12]:
        node = edge.get("node", {})
        caption_edges = node.get("edge_media_to_caption", {}).get("edges", [])
        if caption_edges and len(captions) < 3:
            text = caption_edges[0].get("node", {}).get("text", "")
            if text:
                captions.append(text)
        total_likes += node.get("edge_liked_by", {}).get("count", 0)
        total_comments += node.get("edge_media_to_comment", {}).get("count", 0)
        total_video_views += node.get("video_view_count", 0)
        post_count += 1

    avg_likes = total_likes / post_count if post_count else 0
    avg_comments = total_comments / post_count if post_count else 0
    avg_video_views = total_video_views / post_count if post_count else 0
    engagement_rate = (
        (total_likes + total_comments) / (followers * post_count) * 100
        if followers > 0 and post_count > 0
        else 0
    )

    return {
        "bio": bio,
        "followers": followers,
        "profile_picture_url": profile_picture_url,
        "captions": " ".join(captions[:3]),
        "engagement_metrics": {
            "avg_likes": round(avg_likes, 2),
            "avg_comments": round(avg_comments, 2),
            "avg_video_views": round(avg_video_views, 2),
            "total_likes": total_likes,
            "total_comments": total_comments,
            "engagement_rate": round(engagement_rate, 2),
            "post_count": post_count,
        },
        "success": True,
    }


async def _try_web_profile_info(session: aiohttp.ClientSession, username: str) -> Optional[dict]:
    url = f"https://i.instagram.com/api/v1/users/web_profile_info/?username={username}"
    headers = {
        "User-Agent": random.choice(USER_AGENTS),
        "x-ig-app-id": random.choice(IG_APP_IDS),
        "Accept": "application/json",
    }
    try:
        async with session.get(url, headers=headers, timeout=aiohttp.ClientTimeout(total=8)) as resp:
            if resp.status == 200:
                data = await resp.json()
                user_data = data.get("data", {}).get("user")
                if user_data:
                    return _parse_user_data(user_data)
            logging.warning("web_profile_info returned %s for %s", resp.status, username)
    except Exception as exc:
        logging.warning("web_profile_info error for %s: %s", username, exc)
    return None


async def _try_graphql_query(session: aiohttp.ClientSession, username: str) -> Optional[dict]:
    url = f"https://www.instagram.com/{username}/?__a=1&__d=dis"
    headers = {
        "User-Agent": random.choice(USER_AGENTS),
        "Accept": "application/json",
    }
    try:
        async with session.get(url, headers=headers, timeout=aiohttp.ClientTimeout(total=8)) as resp:
            if resp.status == 200:
                data = await resp.json()
                user_data = data.get("graphql", {}).get("user") or data.get("user")
                if user_data:
                    return _parse_user_data(user_data)
            logging.warning("graphql query returned %s for %s", resp.status, username)
    except Exception as exc:
        logging.warning("graphql query error for %s: %s", username, exc)
    return None


async def fetch_instagram_data(url: str, store=None) -> dict:
    """Fetch Instagram profile data with validation, fallback strategies, and caching."""
    try:
        username = extract_username(url)
    except ValueError as exc:
        return {"error": str(exc), "success": False}

    cutoff = (datetime.now(timezone.utc) - timedelta(hours=CACHE_TTL_HOURS)).isoformat()
    if store is not None:
        try:
            cached = await store.get_ig_cache(username, cutoff)
            if cached:
                logging.info("Cache hit for @%s", username)
                return cached
        except Exception as exc:
            logging.warning("Instagram cache read failed: %s", exc)

    strategies = [_try_web_profile_info, _try_graphql_query]
    random.shuffle(strategies)

    async with aiohttp.ClientSession() as session:
        for attempt, strategy in enumerate(strategies):
            result = await strategy(session, username)
            if result and result.get("success"):
                if store is not None:
                    try:
                        await store.set_ig_cache(username, result, datetime.now(timezone.utc).isoformat())
                    except Exception as exc:
                        logging.warning("Instagram cache write failed: %s", exc)
                return result
            if attempt < len(strategies) - 1:
                await asyncio.sleep(0.5 + random.random() * 0.5)

    return {"error": "All fetch strategies failed", "success": False}
