from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from datetime import datetime, timezone
import logging

scheduler = AsyncIOScheduler()

async def run_scheduled_batch(job_id: str, urls: list, db, analyze_func):
    """Execute a scheduled batch analysis job"""
    try:
        logging.info(f"Running scheduled job {job_id} with {len(urls)} URLs")
        
        results = []
        errors = []
        
        for url in urls:
            try:
                from server import InstagramProfile
                profile = InstagramProfile(url=url.strip(), auto_fetch=True)
                analysis = await analyze_func(profile)
                
                # Store in database
                doc = analysis.model_dump()
                doc['timestamp'] = doc['timestamp'].isoformat()
                doc['scheduled_job_id'] = job_id
                await db.profile_analyses.insert_one(doc)
                
                results.append(analysis)
            except Exception as e:
                logging.error(f"Error analyzing {url}: {str(e)}")
                errors.append({"url": url, "error": str(e)})
        
        # Update job status
        await db.scheduled_jobs.update_one(
            {"job_id": job_id},
            {
                "$set": {
                    "last_run": datetime.now(timezone.utc).isoformat(),
                    "last_run_success": len(results),
                    "last_run_errors": len(errors)
                }
            }
        )
        
        logging.info(f"Completed job {job_id}: {len(results)} success, {len(errors)} errors")
        
    except Exception as e:
        logging.error(f"Scheduled job {job_id} failed: {str(e)}")

def start_scheduler():
    """Start the scheduler"""
    if not scheduler.running:
        scheduler.start()
        logging.info("✓ Scheduler started")

def shutdown_scheduler():
    """Shutdown the scheduler"""
    if scheduler.running:
        scheduler.shutdown()
        logging.info("✓ Scheduler stopped")
