from typing import Any, Optional
from pydantic import BaseModel, Field


class NewsStoryOut(BaseModel):
    id: int
    title: str
    summary: str
    category: str
    source_name: str
    source_url: str
    published_at: Optional[str] = None
    score: float
    is_saved: bool
    verified_facts: list[str] = []
    created_at: str


class CreateJobRequest(BaseModel):
    story_id: Optional[int] = None
    title: Optional[str] = Field(default=None, max_length=400)
    category: str = "AI & Machine Learning"
    summary: str = ""
    source_url: str = ""


class VideoJobOut(BaseModel):
    id: int
    story_id: Optional[int] = None
    title: str
    category: str
    status: str
    progress: int
    current_step: str
    retry_count: int
    error_message: Optional[str] = None
    hook: str
    script_text: str
    scene_plan: list[dict[str, Any]]
    sources: list[dict[str, Any]]
    research_notes: dict[str, Any]
    audio_url: Optional[str] = None
    video_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    duration_seconds: float
    render_engine: str
    created_at: str
    updated_at: str
    completed_at: Optional[str] = None


class ScheduleUpdate(BaseModel):
    enabled: bool
    daily_target: int = Field(default=3, ge=1, le=10)
    preferred_time: str = Field(default="06:00", pattern=r"^\d{2}:\d{2}$")
    timezone: str = "Asia/Kolkata"
    categories: list[str] = []


class ScheduleOut(BaseModel):
    enabled: bool
    daily_target: int
    preferred_time: str
    timezone: str
    categories: list[str]
    next_run: Optional[str] = None
    last_run_at: Optional[str] = None


class SettingsUpdate(BaseModel):
    voice: str
    language: str
    video_template: str
    notifications_enabled: bool
    auto_publish: bool = False


class SettingsOut(BaseModel):
    voice: str
    language: str
    video_template: str
    notifications_enabled: bool
    auto_publish: bool


class DashboardVideoSummary(BaseModel):
    id: int
    title: str
    category: str
    status: str
    created_at: str
    thumbnail_url: Optional[str] = None
    video_url: Optional[str] = None
    duration_seconds: float = 0.0


class DashboardOut(BaseModel):
    today_generated: int
    daily_target: int
    jobs_running: int
    jobs_queued: int
    schedule_enabled: bool
    next_run: Optional[str] = None
    latest_videos: list[DashboardVideoSummary]
    active_jobs: list[VideoJobOut] = []
    total_stories: int = 0
