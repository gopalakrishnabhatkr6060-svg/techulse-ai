import logging
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.models import AppSettings, NewsStory, VideoJob
from app.services.narration import generate_narration
from app.services.notifications import notify_job_completed, notify_job_failed
from app.services.renderer import render_video_asset
from app.services.research import verify_and_research
from app.services.scripts import generate_script_and_scenes
from app.services.visuals import generate_visual_assets


logger = logging.getLogger("techpulse.pipeline")
_executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="techpulse-worker")
MAX_RETRIES = 3


def _run_with_backoff(step_name: str, fn, *args, **kwargs):
    """Execute a pipeline step with bounded exponential backoff on transient errors."""
    last_exc: Exception | None = None
    for attempt in range(MAX_RETRIES):
        try:
            return fn(*args, **kwargs)
        except Exception as exc:
            last_exc = exc
            if attempt < MAX_RETRIES - 1:
                delay = 2 ** (attempt + 1)
                logger.warning(
                    "Step '%s' attempt %s failed (%s); retrying in %ss",
                    step_name,
                    attempt + 1,
                    exc,
                    delay,
                )
                time.sleep(delay)
    assert last_exc is not None
    raise last_exc


def _update_job(job_id: int, **fields) -> None:
    with SessionLocal() as db:
        job = db.get(VideoJob, job_id)
        if not job:
            return
        for key, value in fields.items():
            setattr(job, key, value)
        db.commit()


def execute_video_job(job_id: int) -> None:
    """Run the full autonomous video pipeline for a single VideoJob."""
    with SessionLocal() as db:
        job = db.get(VideoJob, job_id)
        if not job or job.status == "COMPLETED":
            return

        story = db.get(NewsStory, job.story_id) if job.story_id else None
        title = job.title
        category = job.category
        summary = story.summary if story else ""
        source_url = story.source_url if story else ""
        source_name = story.source_name if story else "TechPulse Research"

        app_cfg = db.query(AppSettings).first()
        voice = app_cfg.voice if app_cfg else "en-US-AndrewNeural"
        template = app_cfg.video_template if app_cfg else "TechPulse Dark 3D"

    try:
        # 1. RESEARCHING
        _update_job(
            job_id,
            status="RESEARCHING",
            progress=15,
            current_step="Verifying primary sources and extracting facts",
            error_message=None,
        )
        notes = _run_with_backoff(
            "research",
            verify_and_research,
            title=title,
            category=category,
            summary=summary,
            source_url=source_url,
            source_name=source_name,
        )
        sources = notes.get("sources", [])
        _update_job(job_id, research_notes=notes, sources=sources)

        # 2. SCRIPTING
        _update_job(
            job_id,
            status="SCRIPTING",
            progress=35,
            current_step="Writing short-form script and 30 FPS scene plan",
        )
        script_bundle = generate_script_and_scenes(
            title=title,
            category=category,
            research_notes=notes,
            job_id=job_id,
        )
        _update_job(
            job_id,
            hook=script_bundle["hook"],
            script_text=script_bundle["script_text"],
            scene_plan=script_bundle["scene_plan"],
        )

        # 3. GENERATING_AUDIO
        _update_job(
            job_id,
            status="GENERATING_AUDIO",
            progress=55,
            current_step="Synthesizing AI voice narration",
        )
        audio_rel, duration_seconds = _run_with_backoff(
            "narration",
            generate_narration,
            job_id=job_id,
            script_text=script_bundle["script_text"],
            voice=voice,
        )
        _update_job(job_id, audio_path=audio_rel, duration_seconds=duration_seconds)

        # 4. GENERATING_VISUALS
        _update_job(
            job_id,
            status="GENERATING_VISUALS",
            progress=70,
            current_step="Generating dynamic visual theme, charts & media assets",
        )
        visual_assets = generate_visual_assets(
            job_id=job_id,
            title=title,
            category=category,
            script_text=script_bundle["script_text"],
            sources=sources,
        )

        # 5. RENDERING
        _update_job(
            job_id,
            status="RENDERING",
            progress=85,
            current_step="Rendering 1080x1920 vertical MP4",
        )
        video_rel, thumb_rel, engine_used = _run_with_backoff(
            "render",
            render_video_asset,
            job_id=job_id,
            title=title,
            category=category,
            hook=script_bundle["hook"],
            scene_plan=script_bundle["scene_plan"],
            sources=sources,
            audio_rel_path=audio_rel,
            duration_seconds=duration_seconds,
            template=template,
            visual_assets=visual_assets,
        )

        # 6. UPLOADING
        _update_job(
            job_id,
            status="UPLOADING",
            progress=95,
            current_step="Publishing video and thumbnail to library storage",
            video_path=video_rel,
            thumbnail_path=thumb_rel,
            render_engine=engine_used,
        )

        # 7. COMPLETED
        _update_job(
            job_id,
            status="COMPLETED",
            progress=100,
            current_step="Video ready in library",
            completed_at=datetime.now(timezone.utc),
        )
        notify_job_completed(job_id, title)

    except Exception as exc:
        logger.exception("Video job %s failed", job_id)
        with SessionLocal() as db:
            job = db.get(VideoJob, job_id)
            if job:
                job.status = "FAILED"
                job.retry_count += 1
                job.current_step = "Failed during production"
                job.error_message = str(exc)[:600]
                db.commit()
        notify_job_failed(job_id, title, str(exc))


def enqueue_video_job(job_id: int) -> None:
    """Dispatch a job via Celery+Redis if enabled, else local background worker."""
    if settings.use_celery:
        from app.workers.tasks import process_video_job

        process_video_job.delay(job_id)
    else:
        _executor.submit(execute_video_job, job_id)
