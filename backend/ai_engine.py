import os
import json
import uuid
import logging
from emergentintegrations.llm.chat import LlmChat, UserMessage
from models import InstagramProfile, ProfileAnalysis, ServiceTag, MarketGapAnalysis


async def analyze_profile_with_ai(profile: InstagramProfile) -> ProfileAnalysis:
    api_key = os.environ.get('EMERGENT_LLM_KEY')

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

Analysis Guidelines:
- business_name: Extract from bio or username, format professionally
- category: B2B (SaaS, Agencies, Consulting) or B2C (Creators, Local Brands, E-commerce)
- followers_count: If mentioned in bio/captions, extract it; otherwise estimate or mark 'N/A'
- interest_level: High (clear offering, active), Medium (some clarity), Low (unclear business)
- service_tags: List 3-5 specific services with confidence levels
- target_audience: Who they serve
- content_themes: 3-5 main themes
- keywords: 5-8 relevant business keywords/tags
- business_score: Overall score 0-10
- ai_insight: Executive summary
- recommendations: 3-5 specific, actionable improvements

Return ONLY valid JSON, no additional text."""

    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"analysis-{uuid.uuid4()}",
            system_message="You are a business intelligence analyst specializing in social media profile analysis. Always respond with valid JSON only."
        ).with_model("openai", "gpt-5.2")

        response = await chat.send_message(UserMessage(text=prompt))

        response_text = response.strip()
        if response_text.startswith('```json'):
            response_text = response_text[7:]
        if response_text.startswith('```'):
            response_text = response_text[3:]
        if response_text.endswith('```'):
            response_text = response_text[:-3]

        data = json.loads(response_text.strip())

        return ProfileAnalysis(
            url=profile.url,
            business_name=data['business_name'],
            category=data['category'],
            followers_count=data['followers_count'],
            interest_level=data['interest_level'],
            service_tags=[ServiceTag(**t) for t in data['service_tags']],
            target_audience=data['target_audience'],
            content_themes=data['content_themes'],
            keywords=data['keywords'],
            business_score=data['business_score'],
            ai_insight=data['ai_insight'],
            recommendations=data['recommendations'],
        )
    except Exception as e:
        logging.error(f"AI analysis error: {e}")
        return _create_fallback_analysis(profile)


def _create_fallback_analysis(profile: InstagramProfile) -> ProfileAnalysis:
    text = f"{profile.bio} {profile.captions}".lower()

    business_name = "Business Profile"
    if profile.url:
        try:
            username = profile.url.split('/')[-1].replace('@', '')
            business_name = username.replace('_', ' ').title()
        except Exception:
            pass

    b2b_kw = ['saas', 'agency', 'consulting', 'marketing', 'seo', 'development', 'design agency', 'b2b']
    b2c_kw = ['shop', 'creator', 'influencer', 'local', 'handmade', 'boutique', 'coffee', 'food']
    category = "B2B" if sum(k in text for k in b2b_kw) > sum(k in text for k in b2c_kw) else "B2C"

    clarity_kw = ['contact', 'email', 'book', 'consultation', 'portfolio', 'services']
    clarity = sum(k in text for k in clarity_kw)
    interest_level = "High" if clarity >= 3 else ("Medium" if clarity >= 1 else "Low")

    svc_map = {'seo': 'SEO', 'design': 'Design', 'marketing': 'Marketing', 'development': 'Development', 'consulting': 'Consulting', 'branding': 'Branding', 'content': 'Content Creation'}
    service_tags = [ServiceTag(name=s, confidence="Medium") for k, s in svc_map.items() if k in text]
    if not service_tags:
        service_tags = [ServiceTag(name="General Services", confidence="Low")]

    score = min((clarity * 1.5 + len(service_tags)) / 2, 10)

    return ProfileAnalysis(
        url=profile.url, business_name=business_name, category=category,
        followers_count="N/A", interest_level=interest_level, service_tags=service_tags,
        target_audience=f"{'Businesses' if category == 'B2B' else 'Consumers'} seeking {category.lower()} solutions",
        content_themes=["Professional", "Business"], keywords=["business", category.lower(), "services"],
        business_score=score,
        ai_insight=f"This {category} profile shows {interest_level.lower()} business potential with clear service offerings.",
        recommendations=["Add clear call-to-action in bio", "Increase posting frequency", "Showcase testimonials"],
    )


async def perform_market_gap_analysis(p1: ProfileAnalysis, p2: ProfileAnalysis) -> MarketGapAnalysis:
    api_key = os.environ.get('EMERGENT_LLM_KEY')

    prompt = f"""Compare these two business profiles and identify market gaps.

Profile 1: {p1.business_name}
- Category: {p1.category}, Services: {', '.join(t.name for t in p1.service_tags)}, Score: {p1.business_score}/10

Profile 2: {p2.business_name}
- Category: {p2.category}, Services: {', '.join(t.name for t in p2.service_tags)}, Score: {p2.business_score}/10

JSON format:
{{"unique_to_profile1": [], "unique_to_profile2": [], "shared_services": [], "competitive_advantage_1": "", "competitive_advantage_2": ""}}

Return ONLY valid JSON."""

    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"compare-{uuid.uuid4()}",
            system_message="You are a competitive analysis expert. Always respond with valid JSON only."
        ).with_model("openai", "gpt-5.2")

        response = await chat.send_message(UserMessage(text=prompt))
        text = response.strip()
        for prefix in ['```json', '```']:
            if text.startswith(prefix):
                text = text[len(prefix):]
        if text.endswith('```'):
            text = text[:-3]
        return MarketGapAnalysis(**json.loads(text.strip()))
    except Exception as e:
        logging.error(f"Market gap error: {e}")
        s1 = set(t.name for t in p1.service_tags)
        s2 = set(t.name for t in p2.service_tags)
        return MarketGapAnalysis(
            unique_to_profile1=list(s1 - s2), unique_to_profile2=list(s2 - s1),
            shared_services=list(s1 & s2),
            competitive_advantage_1=f"Specializes in {p1.category} with {p1.business_score}/10 score",
            competitive_advantage_2=f"Specializes in {p2.category} with {p2.business_score}/10 score",
        )
