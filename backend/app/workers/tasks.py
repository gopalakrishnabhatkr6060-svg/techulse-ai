from datetime import datetime, timezone

from app.core.database import SessionLocal
from app.models.models import NewsStory, ScheduleConfig, VideoJob
from app.services.news import collect_and_store_news
from app.workers.celery_app import celery_app
from app.workers.pipeline import enqueue_video_job, execute_video_job


@celery_app.task(bind=True, max_retries=3, default_retry_delay=30)
def process_video_job(self, job_id: int) -> None:
    try:
        execute_video_job(job_id)
    except Exception as exc:
        raise self.retry(exc=exc)


def trigger_batch_generation(force: bool = False) -> list[int]:
    """Select top ranked stories matching schedule categories and enqueue daily jobs."""
    created_ids: list[int] = []
    with SessionLocal() as db:
        cfg = db.query(ScheduleConfig).first()
        if not cfg:
            return created_ids
        if not force and not cfg.enabled:
            return created_ids

        collect_and_store_news(db, max_per_feed=4)

        today = datetime.now(timezone.utc).date()
        existing_today = (
            db.query(VideoJob)
            .filter(VideoJob.status != "FAILED")
            .all()
        )
        today_count = sum(1 for j in existing_today if j.created_at.date() == today)
        needed = max(0, cfg.daily_target - today_count)
        if force and needed == 0:
            needed = 1

        if needed == 0:
            return created_ids

        used_story_ids = {j.story_id for j in db.query(VideoJob).all() if j.story_id}
        query = db.query(NewsStory).order_by(NewsStory.score.desc(), NewsStory.id.desc())
        candidates = [
            s
            for s in query.all()
            if s.id not in used_story_ids
            and (not cfg.categories or s.category in cfg.categories)
        ]
        if not candidates:
            candidates = query.limit(needed).all()

        for story in candidates[:needed]:
            job = VideoJob(
                story_id=story.id,
                title=story.title,
                category=story.category,
                status="PENDING",
                progress=5,
                current_step="Queued by schedule",
            )
            db.add(job)
            db.flush()
            created_ids.append(job.id)

        cfg.last_run_at = datetime.now(timezone.utc)
        db.commit()

    for jid in created_ids:
        enqueue_video_job(jid)
    return created_ids


@celery_app.task
def run_scheduled_batch() -> list[int]:
    return trigger_batch_generation(force=False)
