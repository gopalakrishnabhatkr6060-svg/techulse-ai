from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class NewsStory(Base):
    """Discovered and ranked technology news item or research paper."""

    __tablename__ = "news_stories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(400), nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(String(80), index=True)
    source_name: Mapped[str] = mapped_column(String(120), default="RSS")
    source_url: Mapped[str] = mapped_column(String(700), unique=True, nullable=False)
    published_at: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    score: Mapped[float] = mapped_column(Float, default=0.5)
    is_saved: Mapped[bool] = mapped_column(Boolean, default=False)
    verified_facts: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    jobs: Mapped[list["VideoJob"]] = relationship(back_populates="story")


class VideoJob(Base):
    """Persistent video production job tracking the full 9-state lifecycle."""

    __tablename__ = "video_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    story_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("news_stories.id", ondelete="SET NULL"),
        nullable=True,
    )
    title: Mapped[str] = mapped_column(String(400), nullable=False)
    category: Mapped[str] = mapped_column(String(80), default="AI & Machine Learning")
    status: Mapped[str] = mapped_column(String(40), default="PENDING", index=True)
    progress: Mapped[int] = mapped_column(Integer, default=0)
    current_step: Mapped[str] = mapped_column(String(160), default="Queued for processing")
    retry_count: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Research & script artifacts
    research_notes: Mapped[dict] = mapped_column(JSON, default=dict)
    hook: Mapped[str] = mapped_column(Text, default="")
    script_text: Mapped[str] = mapped_column(Text, default="")
    scene_plan: Mapped[list] = mapped_column(JSON, default=list)
    sources: Mapped[list] = mapped_column(JSON, default=list)

    # Media outputs (relative paths under storage/ and served via /media/...)
    audio_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    video_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    thumbnail_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    duration_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    render_engine: Mapped[str] = mapped_column(String(60), default="remotion")

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        onupdate=utcnow,
    )
    completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    story: Mapped[Optional[NewsStory]] = relationship(back_populates="jobs")


class ScheduleConfig(Base):
    """Server-side automation schedule settings (Asia/Kolkata by default)."""

    __tablename__ = "schedule_configs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    daily_target: Mapped[int] = mapped_column(Integer, default=3)
    preferred_time: Mapped[str] = mapped_column(String(16), default="06:00")
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata")
    categories: Mapped[list] = mapped_column(JSON, default=list)
    last_run_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        onupdate=utcnow,
    )


class AppSettings(Base):
    """User preferences for voice, language, video template, and alerts."""

    __tablename__ = "app_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    voice: Mapped[str] = mapped_column(String(80), default="en-US-AndrewNeural")
    language: Mapped[str] = mapped_column(String(40), default="English")
    video_template: Mapped[str] = mapped_column(String(80), default="TechPulse Dark 3D")
    notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    auto_publish: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        onupdate=utcnow,
    )
