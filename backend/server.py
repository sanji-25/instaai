from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from emergentintegrations.llm.chat import LlmChat, UserMessage
import json
import aiohttp
import re
import asyncio
import resend
import secrets
from bson import ObjectId
from auth_utils import (
    hash_password, verify_password, create_access_token, create_refresh_token,
    get_current_user, seed_admin
)
from scheduler_utils import scheduler, start_scheduler, shutdown_scheduler, run_scheduled_batch
from apscheduler.triggers.cron import CronTrigger
from export_utils import create_excel_export, create_csv_export

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Resend configuration
resend.api_key = os.environ.get('RESEND_API_KEY', '')
SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")
auth_router = APIRouter(prefix="/api/auth")

# Models
class InstagramProfile(BaseModel):
    url: str
    bio: Optional[str] = ""
    captions: Optional[str] = ""
    auto_fetch: Optional[bool] = True

class AnalyzeRequest(BaseModel):
    profile: InstagramProfile

class CompareRequest(BaseModel):
    profile1: InstagramProfile
    profile2: InstagramProfile

class BatchAnalyzeRequest(BaseModel):
    urls: List[str]
    auto_fetch: Optional[bool] = True

class EmailReportRequest(BaseModel):
    recipient_email: EmailStr
    analysis_id: str
    business_name: str

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class ScheduledJobRequest(BaseModel):
    name: str
    urls: List[str]
    schedule: str  # "daily", "weekly", "monthly"
    time: str  # "09:00"

class ServiceTag(BaseModel):
    name: str
    confidence: str

class EngagementMetrics(BaseModel):
    avg_likes: float = 0
    avg_comments: float = 0
    avg_video_views: float = 0
    total_likes: int = 0
    total_comments: int = 0
    engagement_rate: float = 0
    post_count: int = 0

class ProfileAnalysis(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    url: str
    business_name: str
    category: str
    followers_count: str
    profile_picture_url: Optional[str] = ""
    interest_level: str
    service_tags: List[ServiceTag]
    target_audience: str
    content_themes: List[str]
    keywords: List[str]
    business_score: float
    ai_insight: str
    recommendations: List[str]
    engagement_metrics: Optional[EngagementMetrics] = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MarketGapAnalysis(BaseModel):
    unique_to_profile1: List[str]
    unique_to_profile2: List[str]
    shared_services: List[str]
    competitive_advantage_1: str
    competitive_advantage_2: str

class ComparisonAnalysis(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    profile1_analysis: ProfileAnalysis
    profile2_analysis: ProfileAnalysis
    market_gap_analysis: MarketGapAnalysis
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Instagram Data Fetching
async def fetch_instagram_data(url: str) -> dict:
    """Fetch Instagram profile data from public API with engagement metrics."""
    try:
        # Extract username from URL
        username_match = re.search(r'instagram\.com/([^/?]+)', url)
        if not username_match:
            return {"error": "Invalid Instagram URL"}
        
        username = username_match.group(1)
        
        # Instagram public API endpoint
        api_url = f"https://i.instagram.com/api/v1/users/web_profile_info/?username={username}"
        
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'x-ig-app-id': '936619743392459',
            'Accept': 'application/json',
        }
        
        async with aiohttp.ClientSession() as session:
            async with session.get(api_url, headers=headers, timeout=10) as response:
                if response.status == 200:
                    data = await response.json()
                    user_data = data.get('data', {}).get('user', {})
                    
                    # Extract relevant information
                    bio = user_data.get('biography', '')
                    followers = user_data.get('edge_followed_by', {}).get('count', 0)
                    profile_picture_url = user_data.get('profile_pic_url_hd', user_data.get('profile_pic_url', ''))
                    
                    # Get recent posts with engagement metrics
                    edges = user_data.get('edge_owner_to_timeline_media', {}).get('edges', [])
                    captions = []
                    total_likes = 0
                    total_comments = 0
                    total_video_views = 0
                    post_count = 0
                    
                    for edge in edges[:12]:  # Get last 12 posts
                        node = edge.get('node', {})
                        
                        # Get caption
                        caption_edges = node.get('edge_media_to_caption', {}).get('edges', [])
                        if caption_edges and len(captions) < 3:
                            caption_text = caption_edges[0].get('node', {}).get('text', '')
                            if caption_text:
                                captions.append(caption_text)
                        
                        # Get engagement metrics
                        likes = node.get('edge_liked_by', {}).get('count', 0)
                        comments = node.get('edge_media_to_comment', {}).get('count', 0)
                        video_views = node.get('video_view_count', 0)
                        
                        total_likes += likes
                        total_comments += comments
                        total_video_views += video_views
                        post_count += 1
                    
                    # Calculate engagement metrics
                    avg_likes = total_likes / post_count if post_count > 0 else 0
                    avg_comments = total_comments / post_count if post_count > 0 else 0
                    avg_video_views = total_video_views / post_count if post_count > 0 else 0
                    
                    # Calculate engagement rate
                    total_engagement = total_likes + total_comments
                    engagement_rate = (total_engagement / (followers * post_count) * 100) if followers > 0 and post_count > 0 else 0
                    
                    return {
                        'bio': bio,
                        'followers': followers,
                        'profile_picture_url': profile_picture_url,
                        'captions': ' '.join(captions[:3]),
                        'engagement_metrics': {
                            'avg_likes': round(avg_likes, 2),
                            'avg_comments': round(avg_comments, 2),
                            'avg_video_views': round(avg_video_views, 2),
                            'total_likes': total_likes,
                            'total_comments': total_comments,
                            'engagement_rate': round(engagement_rate, 2),
                            'post_count': post_count
                        },
                        'success': True
                    }
                else:
                    logging.warning(f"Instagram API returned status {response.status}")
                    return {"error": f"API returned status {response.status}", "success": False}
    
    except Exception as e:
        logging.error(f"Instagram fetch error: {str(e)}")
        return {"error": str(e), "success": False}

# AI Analysis Engine
async def analyze_profile_with_ai(profile: InstagramProfile) -> ProfileAnalysis:
    """Use AI to analyze Instagram profile and extract business intelligence."""
    
    api_key = os.environ.get('EMERGENT_LLM_KEY')
    
    # Create analysis prompt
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
- target_audience: Who they serve (e.g., "Small businesses seeking digital marketing")
- content_themes: 3-5 main themes (Educational, Promotional, Behind-the-scenes, Portfolio, etc.)
- keywords: 5-8 relevant business keywords/tags
- business_score: Overall score 0-10 based on clarity, professionalism, engagement potential
- ai_insight: Executive summary of what makes this profile effective or what's missing
- recommendations: 3-5 specific, actionable improvements for better business results

Return ONLY valid JSON, no additional text."""
    
    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"analysis-{uuid.uuid4()}",
            system_message="You are a business intelligence analyst specializing in social media profile analysis. Always respond with valid JSON only."
        ).with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        # Parse AI response
        response_text = response.strip()
        if response_text.startswith('```json'):
            response_text = response_text[7:]
        if response_text.startswith('```'):
            response_text = response_text[3:]
        if response_text.endswith('```'):
            response_text = response_text[:-3]
        
        analysis_data = json.loads(response_text.strip())
        
        # Create ProfileAnalysis object
        return ProfileAnalysis(
            url=profile.url,
            business_name=analysis_data['business_name'],
            category=analysis_data['category'],
            followers_count=analysis_data['followers_count'],
            interest_level=analysis_data['interest_level'],
            service_tags=[ServiceTag(**tag) for tag in analysis_data['service_tags']],
            target_audience=analysis_data['target_audience'],
            content_themes=analysis_data['content_themes'],
            keywords=analysis_data['keywords'],
            business_score=analysis_data['business_score'],
            ai_insight=analysis_data['ai_insight'],
            recommendations=analysis_data['recommendations']
        )
    except Exception as e:
        logging.error(f"AI analysis error: {str(e)}")
        # Fallback to deterministic analysis
        return create_fallback_analysis(profile)

def create_fallback_analysis(profile: InstagramProfile) -> ProfileAnalysis:
    """Create a deterministic analysis when AI fails."""
    text = f"{profile.bio} {profile.captions}".lower()
    
    # Extract business name (simplified)
    business_name = "Business Profile"
    if profile.url:
        try:
            username = profile.url.split('/')[-1].replace('@', '')
            business_name = username.replace('_', ' ').title()
        except:
            pass
    
    # Determine category
    b2b_keywords = ['saas', 'agency', 'consulting', 'marketing', 'seo', 'development', 'design agency', 'b2b']
    b2c_keywords = ['shop', 'creator', 'influencer', 'local', 'handmade', 'boutique', 'coffee', 'food']
    
    b2b_score = sum(1 for keyword in b2b_keywords if keyword in text)
    b2c_score = sum(1 for keyword in b2c_keywords if keyword in text)
    
    category = "B2B" if b2b_score > b2c_score else "B2C"
    
    # Determine interest level
    clarity_indicators = ['contact', 'email', 'book', 'consultation', 'portfolio', 'services']
    clarity_score = sum(1 for indicator in clarity_indicators if indicator in text)
    
    if clarity_score >= 3:
        interest_level = "High"
    elif clarity_score >= 1:
        interest_level = "Medium"
    else:
        interest_level = "Low"
    
    # Extract service tags
    service_keywords = {
        'seo': 'SEO', 'design': 'Design', 'marketing': 'Marketing',
        'development': 'Development', 'consulting': 'Consulting',
        'branding': 'Branding', 'content': 'Content Creation'
    }
    
    service_tags = [
        ServiceTag(name=service, confidence="Medium")
        for keyword, service in service_keywords.items()
        if keyword in text
    ]
    
    if not service_tags:
        service_tags = [ServiceTag(name="General Services", confidence="Low")]
    
    # Calculate business score
    business_score = min((clarity_score * 1.5 + len(service_tags)) / 2, 10)
    
    return ProfileAnalysis(
        url=profile.url,
        business_name=business_name,
        category=category,
        followers_count="N/A",
        interest_level=interest_level,
        service_tags=service_tags,
        target_audience=f"{'Businesses' if category == 'B2B' else 'Consumers'} seeking {category.lower()} solutions",
        content_themes=["Professional", "Business"],
        keywords=["business", category.lower(), "services"],
        business_score=business_score,
        ai_insight=f"This {category} profile shows {interest_level.lower()} business potential with clear service offerings in their described areas.",
        recommendations=[
            "Add clear call-to-action in bio",
            "Increase posting frequency for better visibility",
            "Showcase customer testimonials or case studies"
        ]
    )

async def perform_market_gap_analysis(profile1: ProfileAnalysis, profile2: ProfileAnalysis) -> MarketGapAnalysis:
    """Analyze competitive differences between two profiles."""
    
    api_key = os.environ.get('EMERGENT_LLM_KEY')
    
    prompt = f"""Compare these two business profiles and identify market gaps and competitive advantages.

Profile 1: {profile1.business_name}
- Category: {profile1.category}
- Services: {', '.join([tag.name for tag in profile1.service_tags])}
- Target Audience: {profile1.target_audience}
- Business Score: {profile1.business_score}/10

Profile 2: {profile2.business_name}
- Category: {profile2.category}
- Services: {', '.join([tag.name for tag in profile2.service_tags])}
- Target Audience: {profile2.target_audience}
- Business Score: {profile2.business_score}/10

Provide analysis in JSON format:
{{
  "unique_to_profile1": ["service1", "service2"],
  "unique_to_profile2": ["service1", "service2"],
  "shared_services": ["service1"],
  "competitive_advantage_1": "description",
  "competitive_advantage_2": "description"
}}

Return ONLY valid JSON."""
    
    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"compare-{uuid.uuid4()}",
            system_message="You are a competitive analysis expert. Always respond with valid JSON only."
        ).with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        response_text = response.strip()
        if response_text.startswith('```json'):
            response_text = response_text[7:]
        if response_text.startswith('```'):
            response_text = response_text[3:]
        if response_text.endswith('```'):
            response_text = response_text[:-3]
        
        gap_data = json.loads(response_text.strip())
        
        return MarketGapAnalysis(**gap_data)
    except Exception as e:
        logging.error(f"Market gap analysis error: {str(e)}")
        # Fallback analysis
        services1 = set([tag.name for tag in profile1.service_tags])
        services2 = set([tag.name for tag in profile2.service_tags])
        
        return MarketGapAnalysis(
            unique_to_profile1=list(services1 - services2),
            unique_to_profile2=list(services2 - services1),
            shared_services=list(services1 & services2),
            competitive_advantage_1=f"Specializes in {profile1.category} with {profile1.business_score}/10 business score",
            competitive_advantage_2=f"Specializes in {profile2.category} with {profile2.business_score}/10 business score"
        )

# API Routes
@api_router.get("/")
async def root():
    return {"message": "ThaFam Instagram Business Intelligence API"}

@api_router.post("/analyze", response_model=ProfileAnalysis)
async def analyze_profile(request: AnalyzeRequest):
    """Analyze a single Instagram profile."""
    try:
        profile = request.profile
        instagram_data = None
        
        # Auto-fetch Instagram data if enabled and fields are empty
        if profile.auto_fetch and profile.url:
            if not profile.bio or not profile.captions:
                logging.info(f"Auto-fetching Instagram data for {profile.url}")
                instagram_data = await fetch_instagram_data(profile.url)
                
                if instagram_data.get('success'):
                    if not profile.bio:
                        profile.bio = instagram_data.get('bio', '')
                    if not profile.captions:
                        profile.captions = instagram_data.get('captions', '')
                    logging.info(f"Successfully fetched Instagram data: {instagram_data.get('followers', 'N/A')} followers")
        
        analysis = await analyze_profile_with_ai(profile)
        
        # Enrich with fetched data
        if instagram_data and instagram_data.get('success'):
            analysis.profile_picture_url = instagram_data.get('profile_picture_url', '')
            fetched_followers = instagram_data.get('followers', 0)
            if fetched_followers:
                analysis.followers_count = f"{fetched_followers:,}"
            metrics = instagram_data.get('engagement_metrics')
            if metrics:
                analysis.engagement_metrics = EngagementMetrics(**metrics)
        
        # Store in database
        doc = analysis.model_dump()
        doc['timestamp'] = doc['timestamp'].isoformat()
        await db.profile_analyses.insert_one(doc)
        
        return analysis
    except Exception as e:
        logging.error(f"Analysis error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/compare", response_model=ComparisonAnalysis)
async def compare_profiles(request: CompareRequest):
    """Compare two Instagram profiles for competitive analysis."""
    try:
        # Analyze both profiles
        profile1_analysis = await analyze_profile_with_ai(request.profile1)
        profile2_analysis = await analyze_profile_with_ai(request.profile2)
        
        # Perform market gap analysis
        gap_analysis = await perform_market_gap_analysis(profile1_analysis, profile2_analysis)
        
        comparison = ComparisonAnalysis(
            profile1_analysis=profile1_analysis,
            profile2_analysis=profile2_analysis,
            market_gap_analysis=gap_analysis
        )
        
        # Store in database
        doc = comparison.model_dump()
        doc['timestamp'] = doc['timestamp'].isoformat()
        doc['profile1_analysis']['timestamp'] = doc['profile1_analysis']['timestamp'].isoformat()
        doc['profile2_analysis']['timestamp'] = doc['profile2_analysis']['timestamp'].isoformat()
        await db.comparison_analyses.insert_one(doc)
        
        return comparison
    except Exception as e:
        logging.error(f"Comparison error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/history", response_model=List[ProfileAnalysis])
async def get_analysis_history():
    """Get recent analysis history."""
    try:
        analyses = await db.profile_analyses.find({}, {"_id": 0}).sort([("timestamp", -1)]).limit(20).to_list(20)
        
        for analysis in analyses:
            if isinstance(analysis.get('timestamp'), str):
                analysis['timestamp'] = datetime.fromisoformat(analysis['timestamp'])
        
        return analyses
    except Exception as e:
        logging.error(f"History fetch error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/analytics")
async def get_analytics(
    date_filter: Optional[str] = "all",  # "7days", "30days", "90days", "all"
    category_filter: Optional[str] = "all"  # "all", "B2B", "B2C"
):
    """Get analytics data for dashboard with filters."""
    try:
        # Build query based on filters
        query = {}
        
        # Date filter
        if date_filter != "all":
            days_map = {"7days": 7, "30days": 30, "90days": 90}
            days = days_map.get(date_filter, 0)
            if days > 0:
                cutoff_date = datetime.now(timezone.utc) - timedelta(days=days)
                query["timestamp"] = {"$gte": cutoff_date.isoformat()}
        
        # Category filter
        if category_filter and category_filter != "all":
            query["category"] = category_filter
        
        # Get filtered analyses
        all_analyses = await db.profile_analyses.find(query, {"_id": 0}).to_list(1000)
        
        if not all_analyses:
            return {
                "total_analyses": 0,
                "category_distribution": {"B2B": 0, "B2C": 0},
                "average_score": 0,
                "interest_levels": {"High": 0, "Medium": 0, "Low": 0},
                "trending_services": [],
                "recent_analyses": []
            }
        
        # Calculate metrics
        total = len(all_analyses)
        b2b_count = sum(1 for a in all_analyses if a.get('category') == 'B2B')
        b2c_count = total - b2b_count
        
        avg_score = sum(a.get('business_score', 0) for a in all_analyses) / total if total > 0 else 0
        
        # Interest levels
        interest_counts = {"High": 0, "Medium": 0, "Low": 0}
        for a in all_analyses:
            level = a.get('interest_level', 'Low')
            interest_counts[level] = interest_counts.get(level, 0) + 1
        
        # Trending services
        service_counts = {}
        for a in all_analyses:
            for tag in a.get('service_tags', []):
                service_name = tag.get('name')
                if service_name:
                    service_counts[service_name] = service_counts.get(service_name, 0) + 1
        
        trending = sorted(service_counts.items(), key=lambda x: x[1], reverse=True)[:8]
        trending_services = [{"name": name, "count": count} for name, count in trending]
        
        # Recent analyses (last 10)
        recent = sorted(all_analyses, key=lambda x: x.get('timestamp', ''), reverse=True)[:10]
        
        return {
            "total_analyses": total,
            "category_distribution": {"B2B": b2b_count, "B2C": b2c_count},
            "average_score": round(avg_score, 1),
            "interest_levels": interest_counts,
            "trending_services": trending_services,
            "recent_analyses": recent
        }
    except Exception as e:
        logging.error(f"Analytics error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/batch-analyze")
async def batch_analyze_profiles(request: BatchAnalyzeRequest):
    """Analyze multiple Instagram profiles in batch."""
    try:
        results = []
        errors = []
        
        for url in request.urls[:10]:  # Limit to 10 URLs
            try:
                profile = InstagramProfile(url=url.strip(), auto_fetch=request.auto_fetch)
                
                # Auto-fetch if enabled
                if profile.auto_fetch:
                    instagram_data = await fetch_instagram_data(profile.url)
                    if instagram_data.get('success'):
                        profile.bio = instagram_data.get('bio', '')
                        profile.captions = instagram_data.get('captions', '')
                
                # Analyze
                analysis = await analyze_profile_with_ai(profile)
                
                # Store in database
                doc = analysis.model_dump()
                doc['timestamp'] = doc['timestamp'].isoformat()
                await db.profile_analyses.insert_one(doc)
                
                results.append(analysis)
                
            except Exception as e:
                logging.error(f"Batch analysis error for {url}: {str(e)}")
                errors.append({"url": url, "error": str(e)})
        
        return {
            "success": True,
            "total_processed": len(results),
            "total_errors": len(errors),
            "results": results,
            "errors": errors
        }
    except Exception as e:
        logging.error(f"Batch analysis error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/email-report")
async def email_report(request: EmailReportRequest):
    """Send business intelligence report via email."""
    try:
        # Get analysis from database
        analysis = await db.profile_analyses.find_one(
            {"id": request.analysis_id},
            {"_id": 0}
        )
        
        if not analysis:
            raise HTTPException(status_code=404, detail="Analysis not found")
        
        # Create HTML email
        html_content = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                .header {{ background-color: #002FA7; color: white; padding: 20px; text-align: center; }}
                .content {{ padding: 20px; background-color: #f9f9f9; }}
                .metric {{ margin: 15px 0; padding: 15px; background-color: white; border-left: 4px solid #002FA7; }}
                .metric-label {{ font-size: 12px; color: #666; text-transform: uppercase; }}
                .metric-value {{ font-size: 24px; font-weight: bold; color: #002FA7; }}
                .section {{ margin: 20px 0; }}
                .section-title {{ font-size: 14px; font-weight: bold; color: #002FA7; text-transform: uppercase; margin-bottom: 10px; }}
                .tag {{ display: inline-block; padding: 5px 10px; margin: 5px; background-color: #002FA7; color: white; border-radius: 3px; font-size: 12px; }}
                .footer {{ text-align: center; padding: 20px; color: #666; font-size: 12px; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Business Intelligence Report</h1>
                    <p>{analysis.get('business_name', 'N/A')}</p>
                </div>
                
                <div class="content">
                    <div class="metric">
                        <div class="metric-label">Business Score</div>
                        <div class="metric-value">{analysis.get('business_score', 0)}/10</div>
                    </div>
                    
                    <div class="metric">
                        <div class="metric-label">Category</div>
                        <div class="metric-value">{analysis.get('category', 'N/A')}</div>
                    </div>
                    
                    <div class="metric">
                        <div class="metric-label">Interest Level</div>
                        <div class="metric-value">{analysis.get('interest_level', 'N/A')}</div>
                    </div>
                    
                    <div class="section">
                        <div class="section-title">Target Audience</div>
                        <p>{analysis.get('target_audience', 'N/A')}</p>
                    </div>
                    
                    <div class="section">
                        <div class="section-title">Identified Services</div>
                        {''.join([f'<span class="tag">{tag.get("name", "")}</span>' for tag in analysis.get('service_tags', [])])}
                    </div>
                    
                    <div class="section">
                        <div class="section-title">AI-Generated Insight</div>
                        <p>{analysis.get('ai_insight', 'N/A')}</p>
                    </div>
                    
                    <div class="section">
                        <div class="section-title">Recommendations</div>
                        <ol>
                            {''.join([f'<li>{rec}</li>' for rec in analysis.get('recommendations', [])])}
                        </ol>
                    </div>
                </div>
                
                <div class="footer">
                    <p>Generated by ThaFam Intelligence API</p>
                    <p>{analysis.get('url', '')}</p>
                </div>
            </div>
        </body>
        </html>
        """
        
        # Send email using Resend
        params = {
            "from": SENDER_EMAIL,
            "to": [request.recipient_email],
            "subject": f"Business Intelligence Report: {request.business_name}",
            "html": html_content
        }
        
        email_response = await asyncio.to_thread(resend.Emails.send, params)
        
        return {
            "success": True,
            "message": f"Report sent to {request.recipient_email}",
            "email_id": email_response.get("id")
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Email send error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to send email: {str(e)}")

# Authentication Endpoints
@auth_router.post("/register")
async def register(request: RegisterRequest, response: Response):
    """Register a new user"""
    try:
        email = request.email.lower()
        
        # Check if user exists
        existing = await db.users.find_one({"email": email})
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")
        
        # Create user
        hashed_pwd = hash_password(request.password)
        user_doc = {
            "email": email,
            "name": request.name,
            "password_hash": hashed_pwd,
            "role": "user",
            "created_at": datetime.now(timezone.utc)
        }
        
        result = await db.users.insert_one(user_doc)
        user_id = str(result.inserted_id)
        
        # Create tokens
        access_token = create_access_token(user_id, email)
        refresh_token = create_refresh_token(user_id)
        
        # Set cookies
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
        response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
        
        return {"email": email, "name": request.name, "role": "user"}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Registration error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@auth_router.post("/login")
async def login(request: LoginRequest, response: Response, req: Request):
    """Login user"""
    try:
        email = request.email.lower()
        
        # Check brute force
        identifier = f"{req.client.host}:{email}"
        attempts_doc = await db.login_attempts.find_one({"identifier": identifier})
        
        if attempts_doc:
            if attempts_doc.get("locked_until") and datetime.fromisoformat(attempts_doc["locked_until"]) > datetime.now(timezone.utc):
                raise HTTPException(status_code=429, detail="Too many failed attempts. Try again later.")
        
        # Find user
        user = await db.users.find_one({"email": email})
        if not user:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        
        # Verify password
        if not verify_password(request.password, user["password_hash"]):
            # Increment failed attempts
            if attempts_doc:
                new_count = attempts_doc.get("count", 0) + 1
                update_doc = {"count": new_count}
                if new_count >= 5:
                    update_doc["locked_until"] = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
                await db.login_attempts.update_one({"identifier": identifier}, {"$set": update_doc})
            else:
                await db.login_attempts.insert_one({"identifier": identifier, "count": 1})
            
            raise HTTPException(status_code=401, detail="Invalid credentials")
        
        # Clear failed attempts
        await db.login_attempts.delete_one({"identifier": identifier})
        
        # Create tokens
        user_id = str(user["_id"])
        access_token = create_access_token(user_id, email)
        refresh_token = create_refresh_token(user_id)
        
        # Set cookies
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
        response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
        
        return {"email": email, "name": user.get("name"), "role": user.get("role", "user")}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Login error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@auth_router.post("/logout")
async def logout(response: Response):
    """Logout user"""
    response.delete_cookie("access_token")
    response.delete_cookie("refresh_token")
    return {"message": "Logged out successfully"}

@auth_router.get("/me")
async def get_me(request: Request):
    """Get current user"""
    user = await get_current_user(request, db)
    return user

# Scheduled Jobs Endpoints
@api_router.post("/scheduled-jobs")
async def create_scheduled_job(request: ScheduledJobRequest, req: Request):
    """Create a scheduled batch analysis job"""
    try:
        user = await get_current_user(req, db)
        
        job_id = str(uuid.uuid4())
        
        # Determine cron trigger
        hour, minute = request.time.split(":")
        if request.schedule == "daily":
            trigger = CronTrigger(hour=int(hour), minute=int(minute))
        elif request.schedule == "weekly":
            trigger = CronTrigger(day_of_week=0, hour=int(hour), minute=int(minute))
        elif request.schedule == "monthly":
            trigger = CronTrigger(day=1, hour=int(hour), minute=int(minute))
        else:
            raise HTTPException(status_code=400, detail="Invalid schedule")
        
        # Add job to scheduler
        scheduler.add_job(
            run_scheduled_batch,
            trigger=trigger,
            id=job_id,
            args=[job_id, request.urls, db, analyze_profile_with_ai],
            replace_existing=True
        )
        
        # Store in database
        job_doc = {
            "job_id": job_id,
            "name": request.name,
            "urls": request.urls,
            "schedule": request.schedule,
            "time": request.time,
            "user_id": user["_id"],
            "created_at": datetime.now(timezone.utc).isoformat(),
            "active": True
        }
        await db.scheduled_jobs.insert_one(job_doc)
        
        return {"job_id": job_id, "message": "Scheduled job created successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Scheduled job creation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/scheduled-jobs")
async def get_scheduled_jobs(request: Request):
    """Get all scheduled jobs for current user"""
    try:
        user = await get_current_user(request, db)
        jobs = await db.scheduled_jobs.find({"user_id": user["_id"]}, {"_id": 0}).to_list(100)
        return jobs
    except Exception as e:
        logging.error(f"Get scheduled jobs error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.delete("/scheduled-jobs/{job_id}")
async def delete_scheduled_job(job_id: str, request: Request):
    """Delete a scheduled job"""
    try:
        user = await get_current_user(request, db)
        
        # Remove from scheduler
        scheduler.remove_job(job_id)
        
        # Remove from database
        await db.scheduled_jobs.delete_one({"job_id": job_id, "user_id": user["_id"]})
        
        return {"message": "Scheduled job deleted successfully"}
    except Exception as e:
        logging.error(f"Delete scheduled job error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# CSV/Excel Export Endpoints
@api_router.get("/export/csv")
async def export_csv(date_filter: str = "all", category_filter: str = "all"):
    """Export analysis results as CSV"""
    try:
        query = {}
        
        if date_filter != "all":
            days_map = {"7days": 7, "30days": 30, "90days": 90}
            days = days_map.get(date_filter, 0)
            if days > 0:
                cutoff_date = datetime.now(timezone.utc) - timedelta(days=days)
                query["timestamp"] = {"$gte": cutoff_date.isoformat()}
        
        if category_filter and category_filter != "all":
            query["category"] = category_filter
        
        analyses = await db.profile_analyses.find(query, {"_id": 0}).to_list(1000)
        
        csv_data = create_csv_export(analyses)
        
        return StreamingResponse(
            iter([csv_data]),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=instagram_analysis_{datetime.now().strftime('%Y%m%d')}.csv"}
        )
    except Exception as e:
        logging.error(f"CSV export error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/export/excel")
async def export_excel(date_filter: str = "all", category_filter: str = "all"):
    """Export analysis results as Excel"""
    try:
        query = {}
        
        if date_filter != "all":
            days_map = {"7days": 7, "30days": 30, "90days": 90}
            days = days_map.get(date_filter, 0)
            if days > 0:
                cutoff_date = datetime.now(timezone.utc) - timedelta(days=days)
                query["timestamp"] = {"$gte": cutoff_date.isoformat()}
        
        if category_filter and category_filter != "all":
            query["category"] = category_filter
        
        analyses = await db.profile_analyses.find(query, {"_id": 0}).to_list(1000)
        
        excel_file = create_excel_export(analyses)
        
        return StreamingResponse(
            excel_file,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=instagram_analysis_{datetime.now().strftime('%Y%m%d')}.xlsx"}
        )
    except Exception as e:
        logging.error(f"Excel export error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Include the routers in the main app
app.include_router(auth_router)
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=[
        os.environ.get("FRONTEND_URL", "http://localhost:3000"),
        "https://insta-intel-1.preview.emergentagent.com",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    """Initialize on startup"""
    # Seed admin user
    await seed_admin(db)
    
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.scheduled_jobs.create_index("job_id")
    
    # Start scheduler
    start_scheduler()
    
    logger.info("✓ Application started successfully")

@app.on_event("shutdown")
async def shutdown_db_client():
    shutdown_scheduler()
    client.close()
    logger.info("✓ Application shutdown complete")