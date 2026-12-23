import logging
from datetime import datetime, timezone

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from instagram_fetcher import fetch_instagram_data
from models import EngagementMetrics, InstagramProfile

scheduler = AsyncIOScheduler()
logger = logging.getLogger(__name__)


def build_cron_trigger(schedule: str, time_str: str) -> CronTrigger:
    parts = time_str.strip().split(":")
    if len(parts) != 2:
        raise ValueError("Time must be in HH:MM format")
    hour, minute = int(parts[0]), int(parts[1])
    if not (0 <= hour <= 23 and 0 <= minute <= 59):
        raise ValueError("Hour must be 0-23 and minute must be 0-59")
    if schedule == "daily":
        return CronTrigger(hour=hour, minute=minute)
    if schedule == "weekly":
        return CronTrigger(day_of_week=0, hour=hour, minute=minute)
    if schedule == "monthly":
        return CronTrigger(day=1, hour=hour, minute=minute)
    raise ValueError("Invalid schedule; expected daily, weekly, or monthly")


async def run_scheduled_batch(job_id: str, urls: list, store, analyze_func) -> dict:
    """Execute a scheduled batch analysis job with auto-fetch enrichment."""
    results = []
    errors = []

    logger.info("Running scheduled job %s with %d URLs", job_id, len(urls))
    for url in urls[:10]:
        cleaned = (url or "").strip()
        if not cleaned:
            continue
        try:
            profile = InstagramProfile(url=cleaned, auto_fetch=True)
            ig_data = await fetch_instagram_data(profile.url, store=store)
            if ig_data.get("success"):
                profile.bio = ig_data.get("bio", "")
                profile.captions = ig_data.get("captions", "")

            analysis = await analyze_func(profile)
            if ig_data.get("success"):
                analysis.profile_picture_url = ig_data.get("profile_picture_url", "")
                if ig_data.get("followers"):
                    analysis.followers_count = f"{ig_data['followers']:,}"
                if ig_data.get("engagement_metrics"):
                    analysis.engagement_metrics = EngagementMetrics(**ig_data["engagement_metrics"])

            doc = analysis.model_dump()
            doc["timestamp"] = doc["timestamp"].isoformat()
            doc["scheduled_job_id"] = job_id
            await store.save_analysis(doc)
            results.append(analysis)
        except Exception as exc:
            logger.error("Error analyzing %s in job %s: %s", cleaned, job_id, exc)
            errors.append({"url": cleaned, "error": str(exc)})

    await store.update_scheduled_job(
        job_id,
        {
            "last_run": datetime.now(timezone.utc).isoformat(),
            "last_run_success": len(results),
            "last_run_errors": len(errors),
        },
    )
    logger.info("Completed job %s: %d success, %d errors", job_id, len(results), len(errors))
    return {"job_id": job_id, "success_count": len(results), "error_count": len(errors)}


def start_scheduler() -> None:
    if not scheduler.running:
        scheduler.start()
        logger.info("Scheduler started")


def shutdown_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("Scheduler stopped")
