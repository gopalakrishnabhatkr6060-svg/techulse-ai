from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BASE_DIR.parent
STORAGE_DIR = PROJECT_ROOT / "storage"


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "TechPulse AI"
    app_version: str = "1.0.0"
    environment: str = "development"
    timezone: str = "Asia/Kolkata"

    # Database: defaults to local SQLite for zero-config Windows dev;
    # set DATABASE_URL=postgresql+psycopg://user:pass@host:5432/techpulse for Postgres.
    database_url: str = f"sqlite:///{(STORAGE_DIR / 'techpulse.db').as_posix()}"

    # Redis & Celery: disabled by default when running locally without Redis.
    use_celery: bool = False
    redis_url: str = "redis://localhost:6379/0"

    # Storage & Rendering
    storage_dir: str = str(STORAGE_DIR)
    video_engine_dir: str = str(PROJECT_ROOT / "video-engine")
    video_engine_url: str = ""
    render_with_remotion: bool = True

    # Optional external AI / TTS providers (deterministic fallbacks work offline)
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    tts_provider: str = "auto"  # auto | windows_sapi | qwen_http | kokoro_http | tone
    qwen_tts_url: str = ""
    kokoro_tts_url: str = ""

    # CORS
    cors_origins: list[str] = ["*"]


settings = Settings()

# Ensure required storage subdirectories exist
for sub in ("videos", "audio", "thumbnails", "renders"):
    (Path(settings.storage_dir) / sub).mkdir(parents=True, exist_ok=True)
