from datetime import datetime, time, timedelta
from typing import Optional
from zoneinfo import ZoneInfo

from app.models.models import AppSettings, NewsStory, ScheduleConfig, VideoJob
from app.schemas.schemas import (
    DashboardVideoSummary,
    NewsStoryOut,
    ScheduleOut,
    SettingsOut,
    VideoJobOut,
)


def _media_url(relative_path: Optional[str]) -> Optional[str]:
    if not relative_path:
        return None
    normalized = relative_path.replace("\\", "/").lstrip("/")
    return f"/media/{normalized}"


def serialize_story(story: NewsStory) -> NewsStoryOut:
    return NewsStoryOut(
        id=story.id,
        title=story.title,
        summary=story.summary,
        category=story.category,
        source_name=story.source_name,
        source_url=story.source_url,
        published_at=story.published_at,
        score=round(story.score, 2),
        is_saved=story.is_saved,
        verified_facts=story.verified_facts or [],
        created_at=story.created_at.isoformat(),
    )


def serialize_job(job: VideoJob) -> VideoJobOut:
    return VideoJobOut(
        id=job.id,
        story_id=job.story_id,
        title=job.title,
        category=job.category,
        status=job.status,
        progress=job.progress,
        current_step=job.current_step,
        retry_count=job.retry_count,
        error_message=job.error_message,
        hook=job.hook,
        script_text=job.script_text,
        scene_plan=job.scene_plan or [],
        sources=job.sources or [],
        research_notes=job.research_notes or {},
        audio_url=_media_url(job.audio_path),
        video_url=_media_url(job.video_path),
        thumbnail_url=_media_url(job.thumbnail_path),
        duration_seconds=round(job.duration_seconds, 2),
        render_engine=job.render_engine,
        created_at=job.created_at.isoformat(),
        updated_at=job.updated_at.isoformat(),
        completed_at=job.completed_at.isoformat() if job.completed_at else None,
    )


def serialize_video_summary(job: VideoJob) -> DashboardVideoSummary:
    return DashboardVideoSummary(
        id=job.id,
        title=job.title,
        category=job.category,
        status=job.status,
        created_at=job.created_at.isoformat(),
        thumbnail_url=_media_url(job.thumbnail_path),
        video_url=_media_url(job.video_path),
        duration_seconds=round(job.duration_seconds, 2),
    )


def compute_next_run(cfg: ScheduleConfig) -> Optional[str]:
    if not cfg.enabled:
        return None
    try:
        tz = ZoneInfo(cfg.timezone or "Asia/Kolkata")
    except Exception:
        tz = ZoneInfo("Asia/Kolkata")

    try:
        hour_str, minute_str = (cfg.preferred_time or "06:00").split(":", 1)
        target_time = time(int(hour_str), int(minute_str))
    except Exception:
        target_time = time(6, 0)

    now = datetime.now(tz)
    candidate = datetime.combine(now.date(), target_time, tzinfo=tz)
    if candidate <= now:
        candidate = candidate + timedelta(days=1)
    return candidate.isoformat()


def serialize_schedule(cfg: ScheduleConfig) -> ScheduleOut:
    return ScheduleOut(
        enabled=cfg.enabled,
        daily_target=cfg.daily_target,
        preferred_time=cfg.preferred_time,
        timezone=cfg.timezone,
        categories=cfg.categories or [],
        next_run=compute_next_run(cfg),
        last_run_at=cfg.last_run_at.isoformat() if cfg.last_run_at else None,
    )


def serialize_settings(row: AppSettings) -> SettingsOut:
    return SettingsOut(
        voice=row.voice,
        language=row.language,
        video_template=row.video_template,
        notifications_enabled=row.notifications_enabled,
        auto_publish=row.auto_publish,
    )
