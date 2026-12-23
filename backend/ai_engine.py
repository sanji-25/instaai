import asyncio
import json
import logging
import os
import re
from typing import Optional

import aiohttp

from instagram_fetcher import extract_username
from models import InstagramProfile, MarketGapAnalysis, ProfileAnalysis, ServiceTag

logger = logging.getLogger(__name__)


def _extract_json_object(text: str) -> dict:
    cleaned = text.strip()
    if cleaned.startswith("```json"):
        cleaned = cleaned[7:]
    elif cleaned.startswith("```"):
        cleaned = cleaned[3:]
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3]
    cleaned = cleaned.strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if not match:
            raise
        return json.loads(match.group(0))


async def _call_openai_compatible(
    url: str,
    api_key: str,
    model: str,
    system_message: str,
    prompt: str,
    timeout_s: int = 25,
) -> str:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_message},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.3,
        "response_format": {"type": "json_object"},
    }
    async with aiohttp.ClientSession() as session:
        async with session.post(
            url,
            headers=headers,
            json=payload,
            timeout=aiohttp.ClientTimeout(total=timeout_s),
        ) as resp:
            body = await resp.text()
            if resp.status >= 400:
                raise RuntimeError(f"LLM HTTP {resp.status}: {body[:200]}")
            data = json.loads(body)
            return data["choices"][0]["message"]["content"]


async def _call_gemini(
    api_key: str,
    model: str,
    system_message: str,
    prompt: str,
    timeout_s: int = 25,
) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    params = {"key": api_key}
    payload = {
        "systemInstruction": {"parts": [{"text": system_message}]},
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.3,
            "responseMimeType": "application/json",
        },
    }
    async with aiohttp.ClientSession() as session:
        async with session.post(
            url,
            params=params,
            json=payload,
            timeout=aiohttp.ClientTimeout(total=timeout_s),
        ) as resp:
            body = await resp.text()
            if resp.status >= 400:
                raise RuntimeError(f"Gemini HTTP {resp.status}: {body[:200]}")
            data = json.loads(body)
            return data["candidates"][0]["content"]["parts"][0]["text"]


async def _generate_json(system_message: str, prompt: str) -> Optional[dict]:
    groq_key = os.environ.get("GROQ_API_KEY", "").strip()
    if groq_key:
        model = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile").strip() or "llama-3.3-70b-versatile"
        raw = await _call_openai_compatible(
            "https://api.groq.com/openai/v1/chat/completions",
            groq_key,
            model,
            system_message,
            prompt,
        )
        return _extract_json_object(raw)

    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if openai_key:
        model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"
        raw = await _call_openai_compatible(
            "https://api.openai.com/v1/chat/completions",
            openai_key,
            model,
            system_message,
            prompt,
        )
        return _extract_json_object(raw)

    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip() or os.environ.get("GOOGLE_API_KEY", "").strip()
    if gemini_key:
        model = os.environ.get("GEMINI_MODEL", "gemini-2.0-flash").strip() or "gemini-2.0-flash"
        raw = await _call_gemini(gemini_key, model, system_message, prompt)
        return _extract_json_object(raw)

    return None


def _safe_service_tags(raw_tags: object) -> list[ServiceTag]:
    tags: list[ServiceTag] = []
    if isinstance(raw_tags, list):
        for item in raw_tags:
            if isinstance(item, dict) and item.get("name"):
                confidence = str(item.get("confidence", "Medium"))
                if confidence not in ("High", "Medium", "Low"):
                    confidence = "Medium"
                tags.append(ServiceTag(name=str(item["name"]), confidence=confidence))
            elif isinstance(item, str) and item.strip():
                tags.append(ServiceTag(name=item.strip(), confidence="Medium"))
    return tags or [ServiceTag(name="General Services", confidence="Low")]


async def analyze_profile_with_ai(profile: InstagramProfile) -> ProfileAnalysis:
    """Use configured LLM (Groq/OpenAI/Gemini) or deterministic fallback to analyze a profile."""
    prompt = f"""Analyze this Instagram business profile and transform it into professional business intelligence.

Profile URL: {profile.url}
Bio: {profile.bio if profile.bio else 'Not provided'}
Recent Captions/Content: {profile.captions if profile.captions else 'Not provided'}

Provide analysis in the following JSON format:
{{
  "business_name": "extracted business/brand name",
  "category": "B2B" or "B2C",
  "followers_count": "estimated or 'N/A' if not provided",
  "interest_level": "High", "Medium", or "Low",
  "service_tags": [
    {{"name": "service name", "confidence": "High/Medium/Low"}}
  ],
  "target_audience": "brief description of who they serve",
  "content_themes": ["theme1", "theme2", "theme3"],
  "keywords": ["keyword1", "keyword2", "keyword3"],
  "business_score": 7.5,
  "ai_insight": "2-3 sentences explaining profile's key strengths and business strategy",
  "recommendations": [
    "Improve reels frequency to boost engagement",
    "Add clear CTA in bio",
    "Diversify content themes"
  ]
}}

Return ONLY valid JSON, no additional text."""

    try:
        data = await _generate_json(
            "You are a business intelligence analyst specializing in social media profile analysis. Always respond with valid JSON only.",
            prompt,
        )
        if not data:
            return create_fallback_analysis(profile)

        fallback = create_fallback_analysis(profile)
        category = str(data.get("category", fallback.category)).upper()
        if category not in ("B2B", "B2C"):
            category = fallback.category

        interest_level = str(data.get("interest_level", fallback.interest_level)).capitalize()
        if interest_level not in ("High", "Medium", "Low"):
            interest_level = fallback.interest_level

        try:
            business_score = max(0.0, min(10.0, round(float(data.get("business_score", fallback.business_score)), 1)))
        except (TypeError, ValueError):
            business_score = fallback.business_score

        return ProfileAnalysis(
            url=profile.url,
            business_name=str(data.get("business_name") or fallback.business_name),
            category=category,
            followers_count=str(data.get("followers_count") or fallback.followers_count),
            interest_level=interest_level,
            service_tags=_safe_service_tags(data.get("service_tags")),
            target_audience=str(data.get("target_audience") or fallback.target_audience),
            content_themes=[str(t) for t in (data.get("content_themes") or fallback.content_themes)][:8],
            keywords=[str(k) for k in (data.get("keywords") or fallback.keywords)][:12],
            business_score=business_score,
            ai_insight=str(data.get("ai_insight") or fallback.ai_insight),
            recommendations=[str(r) for r in (data.get("recommendations") or fallback.recommendations)][:8],
        )
    except (aiohttp.ClientError, asyncio.TimeoutError, json.JSONDecodeError, RuntimeError, ValueError) as exc:
        logger.warning("AI analysis fallback triggered: %s", exc)
        return create_fallback_analysis(profile)


def create_fallback_analysis(profile: InstagramProfile) -> ProfileAnalysis:
    text = f"{profile.bio or ''} {profile.captions or ''}".lower()

    business_name = "Business Profile"
    if profile.url:
        try:
            username = extract_username(profile.url)
            business_name = username.replace("_", " ").replace(".", " ").strip().title() or "Business Profile"
        except ValueError:
            cleaned = profile.url.strip().rstrip("/").split("?")[0].split("#")[0].split("/")[-1].lstrip("@")
            if cleaned:
                business_name = cleaned.replace("_", " ").replace(".", " ").title()

    b2b_kw = ["saas", "agency", "consulting", "marketing", "seo", "development", "b2b", "software", "platform", "analytics", "enterprise", "shopify"]
    b2c_kw = ["shop", "creator", "influencer", "local", "handmade", "boutique", "coffee", "food", "fashion", "sport", "nike", "adidas", "fitness", "beauty"]
    b2b_score = sum(1 for k in b2b_kw if k in text or k in business_name.lower())
    b2c_score = sum(1 for k in b2c_kw if k in text or k in business_name.lower())
    category = "B2B" if b2b_score > b2c_score else "B2C"

    clarity_kw = ["contact", "email", "book", "consultation", "portfolio", "services", "http", "www.", "dm", "link", "@", "shop", "official"]
    clarity = sum(1 for k in clarity_kw if k in text)
    interest_level = "High" if clarity >= 3 else ("Medium" if clarity >= 1 else "Low")

    svc_map = {
        "seo": "SEO Optimization",
        "design": "Brand & Visual Design",
        "marketing": "Digital Marketing",
        "development": "Software Development",
        "consulting": "Strategy Consulting",
        "branding": "Branding",
        "content": "Content Creation",
        "commerce": "E-Commerce Solutions",
        "store": "Online Retail",
        "coffee": "Specialty Coffee & Hospitality",
        "fitness": "Fitness & Athletic Goods",
        "collection": "Product Launches & Retail",
        "saas": "SaaS Platform",
        "analytics": "Business Analytics",
    }
    service_tags = [ServiceTag(name=label, confidence="Medium") for kw, label in svc_map.items() if kw in text]
    if not service_tags:
        service_tags = [
            ServiceTag(name="Social Media Brand Presence", confidence="Medium"),
            ServiceTag(name="Customer Engagement", confidence="Low"),
        ]

    base_score = 4.0 if (profile.bio or profile.captions) else 3.5
    score = round(min(base_score + clarity * 0.8 + len(service_tags) * 0.6, 9.2), 1)

    words = re.findall(r"[a-zA-Z]{4,}", text)
    stop_words = {"this", "that", "with", "from", "your", "have", "will", "about", "more", "https", "instagram", "just", "soon", "here", "their", "they"}
    extracted_keywords = []
    for word in words:
        lw = word.lower()
        if lw not in stop_words and lw not in extracted_keywords:
            extracted_keywords.append(lw)
        if len(extracted_keywords) >= 6:
            break
    if not extracted_keywords:
        extracted_keywords = [category.lower(), "instagram", "brand", "services"]

    themes = ["Brand Positioning", "Product Showcase" if category == "B2C" else "Thought Leadership", "Audience Engagement"]

    return ProfileAnalysis(
        url=profile.url,
        business_name=business_name,
        category=category,
        followers_count="N/A",
        interest_level=interest_level,
        service_tags=service_tags[:5],
        target_audience=f"{'Businesses and decision-makers' if category == 'B2B' else 'Consumers and brand enthusiasts'} looking for {service_tags[0].name.lower()}",
        content_themes=themes,
        keywords=extracted_keywords,
        business_score=score,
        ai_insight=f"{business_name} operates as a {category} profile with {interest_level.lower()} commercial clarity, emphasizing {', '.join(t.name.lower() for t in service_tags[:3])}. (Rule-based analysis — connect GROQ_API_KEY, OPENAI_API_KEY, or GEMINI_API_KEY for full LLM enrichment.)",
        recommendations=[
            "Add a clear value proposition and contact CTA directly in the bio",
            "Increase short-form video / Reels cadence to improve organic reach",
            "Highlight customer proof points, case studies, or product reviews",
            "Use consistent service keywords in captions for discoverability",
        ],
    )


async def perform_market_gap_analysis(p1: ProfileAnalysis, p2: ProfileAnalysis) -> MarketGapAnalysis:
    prompt = f"""Compare these two business profiles and identify market gaps and competitive advantages.

Profile 1: {p1.business_name}
- Category: {p1.category}
- Services: {', '.join(t.name for t in p1.service_tags)}
- Target Audience: {p1.target_audience}
- Business Score: {p1.business_score}/10

Profile 2: {p2.business_name}
- Category: {p2.category}
- Services: {', '.join(t.name for t in p2.service_tags)}
- Target Audience: {p2.target_audience}
- Business Score: {p2.business_score}/10

Return ONLY valid JSON:
{{"unique_to_profile1": [], "unique_to_profile2": [], "shared_services": [], "competitive_advantage_1": "", "competitive_advantage_2": ""}}"""

    try:
        data = await _generate_json(
            "You are a competitive analysis expert. Always respond with valid JSON only.",
            prompt,
        )
        if data:
            return MarketGapAnalysis(
                unique_to_profile1=[str(x) for x in data.get("unique_to_profile1", [])],
                unique_to_profile2=[str(x) for x in data.get("unique_to_profile2", [])],
                shared_services=[str(x) for x in data.get("shared_services", [])],
                competitive_advantage_1=str(data.get("competitive_advantage_1") or ""),
                competitive_advantage_2=str(data.get("competitive_advantage_2") or ""),
            )
    except (aiohttp.ClientError, asyncio.TimeoutError, json.JSONDecodeError, RuntimeError, ValueError) as exc:
        logger.warning("Market gap fallback triggered: %s", exc)

    s1 = {t.name for t in p1.service_tags}
    s2 = {t.name for t in p2.service_tags}
    return MarketGapAnalysis(
        unique_to_profile1=sorted(s1 - s2),
        unique_to_profile2=sorted(s2 - s1),
        shared_services=sorted(s1 & s2),
        competitive_advantage_1=f"Specializes in {p1.category} with {p1.business_score}/10 business score and focus on {p1.target_audience}",
        competitive_advantage_2=f"Specializes in {p2.category} with {p2.business_score}/10 business score and focus on {p2.target_audience}",
    )
