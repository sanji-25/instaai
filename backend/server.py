import asyncio
import html
import logging
import os
import sys
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional

import resend
from apscheduler.jobstores.base import JobLookupError
from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

load_dotenv(ROOT_DIR / ".env")

from ai_engine import analyze_profile_with_ai, perform_market_gap_analysis  # noqa: E402
from auth_utils import (  # noqa: E402
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    hash_password,
    seed_admin,
    verify_password,
)
from export_utils import create_csv_export, create_excel_export  # noqa: E402
from instagram_fetcher import fetch_instagram_data  # noqa: E402
from models import (  # noqa: E402
    AnalyzeRequest,
    BatchAnalyzeRequest,
    CompareRequest,
    ComparisonAnalysis,
    EmailReportRequest,
    EngagementMetrics,
    InstagramProfile,
    LoginRequest,
    ProfileAnalysis,
    RegisterRequest,
    ScheduledJobRequest,
)
from scheduler_utils import (  # noqa: E402
    build_cron_trigger,
    run_scheduled_batch,
    scheduler,
    shutdown_scheduler,
    start_scheduler,
)
from storage import create_store  # noqa: E402

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

# Resend configuration
resend.api_key = os.environ.get("RESEND_API_KEY", "").strip()
SENDER_EMAIL = os.environ.get("SENDER_EMAIL", "onboarding@resend.dev").strip() or "onboarding@resend.dev"

IS_SERVERLESS = bool(os.environ.get("VERCEL"))

store = create_store()
_init_lock = asyncio.Lock()
_initialized = False


async def ensure_initialized() -> None:
    """Lazily initialize storage and seed default admin (safe for serverless cold starts)."""
    global _initialized
    if _initialized:
        return
    async with _init_lock:
        if _initialized:
            return
        await store.init()
        await seed_admin(store)
        if not IS_SERVERLESS:
            start_scheduler()
            try:
                active_jobs = await store.list_scheduled_jobs(active_only=True)
                for job in active_jobs:
                    try:
                        trigger = build_cron_trigger(job["schedule"], job["time"])
                        scheduler.add_job(
                            run_scheduled_batch,
                            trigger=trigger,
                            id=job["job_id"],
                            args=[job["job_id"], job["urls"], store, analyze_profile_with_ai],
                            replace_existing=True,
                        )
                    except Exception as exc:
                        logger.warning("Could not restore scheduled job %s: %s", job.get("job_id"), exc)
            except Exception as exc:
                logger.warning("Could not load scheduled jobs on startup: %s", exc)
        _initialized = True
        logger.info("Application initialized using %s storage", store.name)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await ensure_initialized()
    yield
    if not IS_SERVERLESS:
        shutdown_scheduler()
    await store.close()
    logger.info("Application shutdown complete")


app = FastAPI(title="ThaFam Intelligence API", lifespan=lifespan)
api_router = APIRouter(prefix="/api")
auth_router = APIRouter(prefix="/api/auth")


def _active_ai_provider() -> str:
    if os.environ.get("GROQ_API_KEY", "").strip():
        return "groq"
    if os.environ.get("OPENAI_API_KEY", "").strip():
        return "openai"
    if os.environ.get("GEMINI_API_KEY", "").strip() or os.environ.get("GOOGLE_API_KEY", "").strip():
        return "gemini"
    return "fallback"


def _is_secure_request(request: Request) -> bool:
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return proto == "https" or IS_SERVERLESS


def _set_auth_cookies(response: Response, request: Request, access_token: str, refresh_token: str) -> None:
    secure = _is_secure_request(request)
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=secure,
        samesite="lax",
        max_age=900,
        path="/",
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=secure,
        samesite="lax",
        max_age=604800,
        path="/",
    )


def _clear_auth_cookies(response: Response, request: Request) -> None:
    secure = _is_secure_request(request)
    response.delete_cookie("access_token", path="/", httponly=True, secure=secure, samesite="lax")
    response.delete_cookie("refresh_token", path="/", httponly=True, secure=secure, samesite="lax")


async def _enrich_and_analyze(profile: InstagramProfile) -> ProfileAnalysis:
    instagram_data = None
    if profile.auto_fetch and profile.url and (not profile.bio or not profile.captions):
        instagram_data = await fetch_instagram_data(profile.url, store=store)
        if instagram_data.get("success"):
            if not profile.bio:
                profile.bio = instagram_data.get("bio", "")
            if not profile.captions:
                profile.captions = instagram_data.get("captions", "")

    analysis = await analyze_profile_with_ai(profile)
    if instagram_data and instagram_data.get("success"):
        analysis.profile_picture_url = instagram_data.get("profile_picture_url", "")
        fetched_followers = instagram_data.get("followers", 0)
        if fetched_followers:
            analysis.followers_count = f"{fetched_followers:,}"
        metrics = instagram_data.get("engagement_metrics")
        if metrics:
            analysis.engagement_metrics = EngagementMetrics(**metrics)
    return analysis


def _cutoff_for_date_filter(date_filter: Optional[str]) -> Optional[str]:
    if not date_filter or date_filter == "all":
        return None
    days_map = {"7days": 7, "30days": 30, "90days": 90}
    days = days_map.get(date_filter, 0)
    if days <= 0:
        return None
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


@api_router.get("/")
async def root():
    return {"message": "ThaFam Instagram Business Intelligence API"}


@api_router.get("/health")
async def health_check():
    await ensure_initialized()
    return {
        "status": "ok",
        "storage": store.name,
        "ai_provider": _active_ai_provider(),
        "email_configured": bool(resend.api_key),
    }


@api_router.post("/analyze", response_model=ProfileAnalysis)
async def analyze_profile(request: AnalyzeRequest):
    await ensure_initialized()
    try:
        analysis = await _enrich_and_analyze(request.profile)
        doc = analysis.model_dump()
        doc["timestamp"] = doc["timestamp"].isoformat()
        await store.save_analysis(doc)
        return analysis
    except Exception as exc:
        logger.error("Analysis error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to analyze profile")


@api_router.post("/compare", response_model=ComparisonAnalysis)
async def compare_profiles(request: CompareRequest):
    await ensure_initialized()
    try:
        profile1_analysis, profile2_analysis = await asyncio.gather(
            _enrich_and_analyze(request.profile1),
            _enrich_and_analyze(request.profile2),
        )
        gap_analysis = await perform_market_gap_analysis(profile1_analysis, profile2_analysis)
        comparison = ComparisonAnalysis(
            profile1_analysis=profile1_analysis,
            profile2_analysis=profile2_analysis,
            market_gap_analysis=gap_analysis,
        )
        doc = comparison.model_dump()
        doc["timestamp"] = doc["timestamp"].isoformat()
        doc["profile1_analysis"]["timestamp"] = doc["profile1_analysis"]["timestamp"].isoformat()
        doc["profile2_analysis"]["timestamp"] = doc["profile2_analysis"]["timestamp"].isoformat()
        await store.save_comparison(doc)
        return comparison
    except Exception as exc:
        logger.error("Comparison error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to compare profiles")


@api_router.get("/history", response_model=List[ProfileAnalysis])
async def get_analysis_history():
    await ensure_initialized()
    try:
        analyses = await store.list_analyses(limit=20)
        for analysis in analyses:
            if isinstance(analysis.get("timestamp"), str):
                analysis["timestamp"] = datetime.fromisoformat(analysis["timestamp"])
        return analyses
    except Exception as exc:
        logger.error("History fetch error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to fetch history")


@api_router.get("/analytics")
async def get_analytics(
    date_filter: Optional[str] = "all",
    category_filter: Optional[str] = "all",
):
    await ensure_initialized()
    try:
        cutoff_iso = _cutoff_for_date_filter(date_filter)
        all_analyses = await store.list_analyses(cutoff_iso=cutoff_iso, category=category_filter, limit=1000)

        if not all_analyses:
            return {
                "total_analyses": 0,
                "category_distribution": {"B2B": 0, "B2C": 0},
                "average_score": 0,
                "interest_levels": {"High": 0, "Medium": 0, "Low": 0},
                "trending_services": [],
                "recent_analyses": [],
            }

        total = len(all_analyses)
        b2b_count = sum(1 for a in all_analyses if a.get("category") == "B2B")
        b2c_count = total - b2b_count
        avg_score = sum(float(a.get("business_score", 0) or 0) for a in all_analyses) / total

        interest_counts = {"High": 0, "Medium": 0, "Low": 0}
        service_counts: dict[str, int] = {}
        for a in all_analyses:
            level = a.get("interest_level", "Low")
            interest_counts[level] = interest_counts.get(level, 0) + 1
            for tag in a.get("service_tags", []):
                service_name = tag.get("name")
                if service_name:
                    service_counts[service_name] = service_counts.get(service_name, 0) + 1

        trending = sorted(service_counts.items(), key=lambda x: x[1], reverse=True)[:8]
        trending_services = [{"name": name, "count": count} for name, count in trending]
        recent = sorted(all_analyses, key=lambda x: x.get("timestamp", ""), reverse=True)[:10]

        return {
            "total_analyses": total,
            "category_distribution": {"B2B": b2b_count, "B2C": b2c_count},
            "average_score": round(avg_score, 1),
            "interest_levels": interest_counts,
            "trending_services": trending_services,
            "recent_analyses": recent,
        }
    except Exception as exc:
        logger.error("Analytics error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to load analytics")


@api_router.post("/batch-analyze")
async def batch_analyze_profiles(request: BatchAnalyzeRequest):
    await ensure_initialized()
    try:
        results = []
        errors = []
        for raw_url in request.urls[:10]:
            cleaned_url = (raw_url or "").strip()
            if not cleaned_url:
                continue
            try:
                profile = InstagramProfile(url=cleaned_url, auto_fetch=request.auto_fetch)
                analysis = await _enrich_and_analyze(profile)
                doc = analysis.model_dump()
                doc["timestamp"] = doc["timestamp"].isoformat()
                await store.save_analysis(doc)
                results.append(analysis)
            except Exception as exc:
                logger.error("Batch analysis error for %s: %s", cleaned_url, exc)
                errors.append({"url": cleaned_url, "error": str(exc)})

        return {
            "success": True,
            "total_processed": len(results),
            "total_errors": len(errors),
            "results": results,
            "errors": errors,
        }
    except Exception as exc:
        logger.error("Batch analysis error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to run batch analysis")


@api_router.post("/email-report")
async def email_report(request: EmailReportRequest):
    await ensure_initialized()
    if not resend.api_key:
        raise HTTPException(status_code=503, detail="Email service is not configured (missing RESEND_API_KEY)")

    try:
        analysis = await store.get_analysis(request.analysis_id)
        if not analysis:
            raise HTTPException(status_code=404, detail="Analysis not found")

        esc_name = html.escape(str(analysis.get("business_name", "N/A")))
        esc_score = html.escape(str(analysis.get("business_score", 0)))
        esc_category = html.escape(str(analysis.get("category", "N/A")))
        esc_interest = html.escape(str(analysis.get("interest_level", "N/A")))
        esc_audience = html.escape(str(analysis.get("target_audience", "N/A")))
        esc_insight = html.escape(str(analysis.get("ai_insight", "N/A")))
        esc_url = html.escape(str(analysis.get("url", "")))
        tags_html = "".join(
            f'<span class="tag">{html.escape(str(tag.get("name", "")))}</span>'
            for tag in analysis.get("service_tags", [])
        )
        recs_html = "".join(
            f"<li>{html.escape(str(rec))}</li>" for rec in analysis.get("recommendations", [])
        )

        html_content = f"""<!DOCTYPE html>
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
      <p>{esc_name}</p>
    </div>
    <div class="content">
      <div class="metric"><div class="metric-label">Business Score</div><div class="metric-value">{esc_score}/10</div></div>
      <div class="metric"><div class="metric-label">Category</div><div class="metric-value">{esc_category}</div></div>
      <div class="metric"><div class="metric-label">Interest Level</div><div class="metric-value">{esc_interest}</div></div>
      <div class="section"><div class="section-title">Target Audience</div><p>{esc_audience}</p></div>
      <div class="section"><div class="section-title">Identified Services</div>{tags_html}</div>
      <div class="section"><div class="section-title">AI-Generated Insight</div><p>{esc_insight}</p></div>
      <div class="section"><div class="section-title">Recommendations</div><ol>{recs_html}</ol></div>
    </div>
    <div class="footer">
      <p>Generated by ThaFam Intelligence API</p>
      <p>{esc_url}</p>
    </div>
  </div>
</body>
</html>"""

        params = {
            "from": SENDER_EMAIL,
            "to": [request.recipient_email],
            "subject": f"Business Intelligence Report: {request.business_name}",
            "html": html_content,
        }
        email_response = await asyncio.to_thread(resend.Emails.send, params)
        return {
            "success": True,
            "message": f"Report sent to {request.recipient_email}",
            "email_id": email_response.get("id") if isinstance(email_response, dict) else None,
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Email send error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to send email")


# Authentication Endpoints
@auth_router.post("/register")
async def register(request: RegisterRequest, response: Response, req: Request):
    await ensure_initialized()
    try:
        if len(request.password) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
        email = request.email.lower()
        name = request.name.strip()
        if not name:
            raise HTTPException(status_code=400, detail="Name is required")

        hashed_pwd = hash_password(request.password)
        created = await store.create_user(
            {
                "email": email,
                "name": name,
                "password_hash": hashed_pwd,
                "role": "user",
                "created_at": datetime.now(timezone.utc),
            }
        )
        if created is None:
            raise HTTPException(status_code=400, detail="Email already registered")

        user_id = created["_id"]
        access_token = create_access_token(user_id, email)
        refresh_token = create_refresh_token(user_id)
        _set_auth_cookies(response, req, access_token, refresh_token)
        return {"email": email, "name": name, "role": "user"}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Registration error: %s", exc)
        raise HTTPException(status_code=500, detail="Registration failed")


@auth_router.post("/login")
async def login(request: LoginRequest, response: Response, req: Request):
    await ensure_initialized()
    try:
        email = request.email.lower()
        client_host = req.client.host if req.client else "unknown"
        identifier = f"{client_host}:{email}"

        attempts_doc = await store.get_login_attempt(identifier)
        if attempts_doc and attempts_doc.get("locked_until"):
            if datetime.fromisoformat(attempts_doc["locked_until"]) > datetime.now(timezone.utc):
                raise HTTPException(status_code=429, detail="Too many failed attempts. Try again later.")

        user = await store.get_user_by_email(email)
        if not user or not verify_password(request.password, user["password_hash"]):
            new_count = (attempts_doc.get("count", 0) if attempts_doc else 0) + 1
            locked_until = None
            if new_count >= 5:
                locked_until = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
            await store.set_login_attempt(identifier, new_count, locked_until=locked_until)
            raise HTTPException(status_code=401, detail="Invalid credentials")

        if attempts_doc:
            await store.clear_login_attempt(identifier)

        user_id = user["_id"]
        access_token = create_access_token(user_id, email)
        refresh_token = create_refresh_token(user_id)
        _set_auth_cookies(response, req, access_token, refresh_token)
        return {"email": email, "name": user.get("name"), "role": user.get("role", "user")}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Login error: %s", exc)
        raise HTTPException(status_code=500, detail="Login failed")


@auth_router.post("/refresh")
async def refresh_session(response: Response, req: Request):
    await ensure_initialized()
    refresh_token = req.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Missing refresh token")
    payload = decode_token(refresh_token, "refresh")
    user = await store.get_user_by_id(payload["sub"])
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    new_access = create_access_token(user["_id"], user["email"])
    new_refresh = create_refresh_token(user["_id"])
    _set_auth_cookies(response, req, new_access, new_refresh)
    return {"email": user["email"], "name": user.get("name"), "role": user.get("role", "user")}


@auth_router.post("/logout")
async def logout(response: Response, req: Request):
    _clear_auth_cookies(response, req)
    return {"message": "Logged out successfully"}


@auth_router.get("/me")
async def get_me(request: Request):
    await ensure_initialized()
    return await get_current_user(request, store)


# Scheduled Jobs Endpoints
@api_router.post("/scheduled-jobs")
async def create_scheduled_job(request: ScheduledJobRequest, req: Request):
    await ensure_initialized()
    try:
        user = await get_current_user(req, store)
        cleaned_urls = [u.strip() for u in request.urls if u and u.strip()][:10]
        if not request.name.strip():
            raise HTTPException(status_code=400, detail="Job name is required")
        if not cleaned_urls:
            raise HTTPException(status_code=400, detail="At least one Instagram URL is required")

        try:
            trigger = build_cron_trigger(request.schedule, request.time)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

        job_id = str(uuid.uuid4())
        if not IS_SERVERLESS:
            scheduler.add_job(
                run_scheduled_batch,
                trigger=trigger,
                id=job_id,
                args=[job_id, cleaned_urls, store, analyze_profile_with_ai],
                replace_existing=True,
            )

        job_doc = {
            "job_id": job_id,
            "name": request.name.strip(),
            "urls": cleaned_urls,
            "schedule": request.schedule,
            "time": request.time.strip(),
            "user_id": user["_id"],
            "created_at": datetime.now(timezone.utc).isoformat(),
            "active": True,
        }
        await store.save_scheduled_job(job_doc)
        return {"job_id": job_id, "message": "Scheduled job created successfully"}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Scheduled job creation error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to create scheduled job")


@api_router.get("/scheduled-jobs")
async def get_scheduled_jobs(request: Request):
    await ensure_initialized()
    try:
        user = await get_current_user(request, store)
        return await store.list_scheduled_jobs(user_id=user["_id"])
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Get scheduled jobs error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to fetch scheduled jobs")


@api_router.post("/scheduled-jobs/{job_id}/run")
async def trigger_scheduled_job(job_id: str, request: Request):
    await ensure_initialized()
    try:
        user = await get_current_user(request, store)
        job = await store.get_scheduled_job(job_id, user_id=user["_id"])
        if not job:
            raise HTTPException(status_code=404, detail="Scheduled job not found")
        summary = await run_scheduled_batch(job_id, job["urls"], store, analyze_profile_with_ai)
        return {"message": "Scheduled job executed", **summary}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Run scheduled job error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to run scheduled job")


@api_router.get("/cron/run-scheduled-jobs")
async def cron_run_scheduled_jobs(request: Request):
    """Endpoint for Vercel Cron to execute active scheduled jobs."""
    await ensure_initialized()
    cron_secret = os.environ.get("CRON_SECRET", "").strip()
    if not cron_secret or request.headers.get("Authorization") != f"Bearer {cron_secret}":
        raise HTTPException(status_code=401, detail="Unauthorized")

    jobs = await store.list_scheduled_jobs(active_only=True)
    summaries = []
    for job in jobs:
        summaries.append(await run_scheduled_batch(job["job_id"], job["urls"], store, analyze_profile_with_ai))
    return {"executed": len(summaries), "summaries": summaries}


@api_router.delete("/scheduled-jobs/{job_id}")
async def delete_scheduled_job(job_id: str, request: Request):
    await ensure_initialized()
    try:
        user = await get_current_user(request, store)
        deleted = await store.delete_scheduled_job(job_id, user_id=user["_id"])
        if not deleted:
            raise HTTPException(status_code=404, detail="Scheduled job not found")
        if not IS_SERVERLESS:
            try:
                scheduler.remove_job(job_id)
            except JobLookupError:
                pass
        return {"message": "Scheduled job deleted successfully"}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Delete scheduled job error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to delete scheduled job")


# CSV/Excel Export Endpoints
@api_router.get("/export/csv")
async def export_csv(date_filter: str = "all", category_filter: str = "all"):
    await ensure_initialized()
    try:
        cutoff_iso = _cutoff_for_date_filter(date_filter)
        analyses = await store.list_analyses(cutoff_iso=cutoff_iso, category=category_filter, limit=1000)
        csv_data = create_csv_export(analyses)
        return StreamingResponse(
            iter([csv_data]),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=instagram_analysis_{datetime.now().strftime('%Y%m%d')}.csv"},
        )
    except Exception as exc:
        logger.error("CSV export error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to export CSV")


@api_router.get("/export/excel")
async def export_excel(date_filter: str = "all", category_filter: str = "all"):
    await ensure_initialized()
    try:
        cutoff_iso = _cutoff_for_date_filter(date_filter)
        analyses = await store.list_analyses(cutoff_iso=cutoff_iso, category=category_filter, limit=1000)
        excel_file = create_excel_export(analyses)
        return StreamingResponse(
            excel_file,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=instagram_analysis_{datetime.now().strftime('%Y%m%d')}.xlsx"},
        )
    except Exception as exc:
        logger.error("Excel export error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to export Excel")


app.include_router(auth_router)
app.include_router(api_router)

allowed_origins = [
    os.environ.get("FRONTEND_URL", "http://localhost:3000"),
    "http://localhost:3000",
]
vercel_url = os.environ.get("VERCEL_URL", "").strip()
if vercel_url:
    allowed_origins.append(f"https://{vercel_url}")
vercel_prod_url = os.environ.get("VERCEL_PROJECT_PRODUCTION_URL", "").strip()
if vercel_prod_url:
    allowed_origins.append(f"https://{vercel_prod_url}")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=list(dict.fromkeys(o for o in allowed_origins if o)),
    allow_methods=["*"],
    allow_headers=["*"],
)