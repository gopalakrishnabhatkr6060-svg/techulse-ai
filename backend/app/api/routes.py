import asyncio
from datetime import datetime, timezone
import importlib.util
from pathlib import Path
import shutil
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal, get_db
from app.models.models import AppSettings, NewsStory, ScheduleConfig, VideoJob
from app.schemas.schemas import (
    CreateJobRequest,
    DashboardOut,
    NewsStoryOut,
    ScheduleOut,
    ScheduleUpdate,
    SettingsOut,
    SettingsUpdate,
    VideoJobOut,
)
from app.services.news import collect_and_store_news
from app.services.serializers import (
    compute_next_run,
    serialize_job,
    serialize_schedule,
    serialize_settings,
    serialize_story,
    serialize_video_summary,
)
from app.workers.pipeline import enqueue_video_job
from app.workers.tasks import trigger_batch_generation


router = APIRouter(prefix="/api")

RUNNING_STATES = {
    "RESEARCHING",
    "SCRIPTING",
    "GENERATING_AUDIO",
    "GENERATING_VISUALS",
    "RENDERING",
    "UPLOADING",
}


@router.get("/health")
async def health(db: Session = Depends(get_db)):
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    engine_dir = Path(settings.video_engine_dir)
    remotion_ready = (engine_dir / "node_modules").exists()
    manim_ready = importlib.util.find_spec("manim") is not None
    ffmpeg_ready = shutil.which("ffmpeg") is not None

    return {
        "status": "healthy" if db_ok else "degraded",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "database": "connected" if db_ok else "error",
        "database_backend": "postgresql"
        if settings.database_url.startswith("postgresql")
        else "sqlite",
        "queue_mode": "celery+redis" if settings.use_celery else "local-worker",
        "manim_ready": manim_ready,
        "remotion_ready": remotion_ready,
        "ffmpeg_ready": ffmpeg_ready,
    }


@router.get("/dashboard", response_model=DashboardOut)
async def dashboard(db: Session = Depends(get_db)):
    today = datetime.now(timezone.utc).date()
    all_jobs = db.query(VideoJob).order_by(VideoJob.id.desc()).all()
    cfg = db.query(ScheduleConfig).first()

    completed_today = sum(
        1
        for job in all_jobs
        if job.status == "COMPLETED" and job.created_at.date() == today
    )
    running = sum(1 for job in all_jobs if job.status in RUNNING_STATES)
    queued = sum(1 for job in all_jobs if job.status == "PENDING")

    completed_videos = [j for j in all_jobs if j.status == "COMPLETED"][:5]
    active_jobs = [
        serialize_job(j)
        for j in all_jobs
        if j.status in RUNNING_STATES or j.status == "PENDING"
    ][:5]

    return DashboardOut(
        today_generated=completed_today,
        daily_target=cfg.daily_target if cfg else 3,
        jobs_running=running,
        jobs_queued=queued,
        schedule_enabled=cfg.enabled if cfg else False,
        next_run=compute_next_run(cfg) if cfg else None,
        latest_videos=[serialize_video_summary(j) for j in completed_videos],
        active_jobs=active_jobs,
        total_stories=db.query(NewsStory).count(),
    )


@router.get("/news", response_model=dict)
async def list_news(
    category: Optional[str] = Query(default=None),
    saved_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    if db.query(NewsStory).count() == 0:
        collect_and_store_news(db, max_per_feed=4)

    query = db.query(NewsStory)
    if category and category != "All":
        query = query.filter(NewsStory.category == category)
    if saved_only:
        query = query.filter(NewsStory.is_saved.is_(True))

    stories = query.order_by(NewsStory.score.desc(), NewsStory.id.desc()).limit(50).all()
    return {
        "stories": [serialize_story(s).model_dump() for s in stories],
        "total": len(stories),
    }


@router.post("/news/refresh")
async def refresh_news(db: Session = Depends(get_db)):
    stats = collect_and_store_news(db, max_per_feed=5)
    total = db.query(NewsStory).count()
    return {
        "status": "ok",
        "fetched": stats["fetched"],
        "inserted": stats["inserted"],
        "total": total,
    }


@router.post("/news/{story_id}/save", response_model=NewsStoryOut)
async def toggle_save_story(story_id: int, db: Session = Depends(get_db)):
    story = db.get(NewsStory, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    story.is_saved = not story.is_saved
    db.commit()
    db.refresh(story)
    return serialize_story(story)


@router.get("/jobs")
async def list_jobs(db: Session = Depends(get_db)):
    jobs = db.query(VideoJob).order_by(VideoJob.id.desc()).limit(50).all()
    return {
        "jobs": [serialize_job(j).model_dump() for j in jobs],
        "total": len(jobs),
    }


@router.get("/jobs/{job_id}", response_model=VideoJobOut)
async def get_job(job_id: int, db: Session = Depends(get_db)):
    job = db.get(VideoJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return serialize_job(job)


@router.post("/jobs", response_model=VideoJobOut, status_code=201)
async def create_job(payload: CreateJobRequest, db: Session = Depends(get_db)):
    story: Optional[NewsStory] = None
    title = (payload.title or "").strip()
    category = payload.category

    if payload.story_id is not None:
        story = db.get(NewsStory, payload.story_id)
        if not story:
            raise HTTPException(status_code=404, detail="Story not found")
        title = title or story.title
        category = story.category
    elif not title:
        raise HTTPException(status_code=400, detail="Provide either story_id or title")

    job = VideoJob(
        story_id=story.id if story else None,
        title=title,
        category=category,
        status="PENDING",
        progress=5,
        current_step="Queued for AI research & rendering",
        sources=(
            [{"name": story.source_name, "url": story.source_url, "verified": True}]
            if story
            else (
                [{"name": "Custom Source", "url": payload.source_url, "verified": False}]
                if payload.source_url
                else []
            )
        ),
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    enqueue_video_job(job.id)
    return serialize_job(job)


@router.post("/jobs/{job_id}/retry", response_model=VideoJobOut)
async def retry_job(job_id: int, db: Session = Depends(get_db)):
    job = db.get(VideoJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.status == "COMPLETED":
        return serialize_job(job)

    job.status = "PENDING"
    job.progress = 5
    job.current_step = "Re-queued for retry"
    job.error_message = None
    db.commit()
    db.refresh(job)

    enqueue_video_job(job.id)
    return serialize_job(job)


@router.get("/videos")
async def get_videos(db: Session = Depends(get_db)):
    completed = (
        db.query(VideoJob)
        .filter(VideoJob.status == "COMPLETED")
        .order_by(VideoJob.id.desc())
        .all()
    )
    return {
        "videos": [serialize_job(v).model_dump() for v in completed],
        "total": len(completed),
    }


@router.delete("/videos/{job_id}")
async def delete_video(job_id: int, db: Session = Depends(get_db)):
    job = db.get(VideoJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Video job not found")
    db.delete(job)
    db.commit()
    return {"deleted": True, "id": job_id}


@router.get("/schedule", response_model=ScheduleOut)
async def get_schedule(db: Session = Depends(get_db)):
    cfg = db.query(ScheduleConfig).first()
    if not cfg:
        raise HTTPException(status_code=404, detail="Schedule configuration missing")
    return serialize_schedule(cfg)


@router.put("/schedule", response_model=ScheduleOut)
async def update_schedule(payload: ScheduleUpdate, db: Session = Depends(get_db)):
    cfg = db.query(ScheduleConfig).first()
    if not cfg:
        raise HTTPException(status_code=404, detail="Schedule configuration missing")
    cfg.enabled = payload.enabled
    cfg.daily_target = payload.daily_target
    cfg.preferred_time = payload.preferred_time
    cfg.timezone = payload.timezone or "Asia/Kolkata"
    cfg.categories = payload.categories
    db.commit()
    db.refresh(cfg)
    return serialize_schedule(cfg)


@router.post("/schedule/run-now")
async def run_schedule_now():
    job_ids = trigger_batch_generation(force=True)
    return {
        "status": "queued",
        "created_job_ids": job_ids,
        "count": len(job_ids),
    }


@router.get("/settings", response_model=SettingsOut)
async def get_settings(db: Session = Depends(get_db)):
    row = db.query(AppSettings).first()
    if not row:
        raise HTTPException(status_code=404, detail="Settings missing")
    return serialize_settings(row)


@router.put("/settings", response_model=SettingsOut)
async def update_settings(payload: SettingsUpdate, db: Session = Depends(get_db)):
    row = db.query(AppSettings).first()
    if not row:
        raise HTTPException(status_code=404, detail="Settings missing")
    row.voice = payload.voice
    row.language = payload.language
    row.video_template = payload.video_template
    row.notifications_enabled = payload.notifications_enabled
    row.auto_publish = payload.auto_publish
    db.commit()
    db.refresh(row)
    return serialize_settings(row)


@router.websocket("/ws/jobs")
async def jobs_websocket(websocket: WebSocket):
    """Stream live VideoJob updates over WebSocket for Studio progress tracking."""
    await websocket.accept()
    try:
        while True:
            with SessionLocal() as db:
                jobs = db.query(VideoJob).order_by(VideoJob.id.desc()).limit(25).all()
                payload = {
                    "jobs": [serialize_job(j).model_dump() for j in jobs],
                    "total": len(jobs),
                }
            await websocket.send_json(payload)
            await asyncio.sleep(2.0)
    except WebSocketDisconnect:
        return
    except Exception:
        return
