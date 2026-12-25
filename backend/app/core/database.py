from collections.abc import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


connect_args = (
    {"check_same_thread": False}
    if settings.database_url.startswith("sqlite")
    else {}
)

engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request and ensure cleanup."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create all database tables and seed default schedule/settings rows."""
    from app.models import models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        if db.query(models.ScheduleConfig).first() is None:
            db.add(
                models.ScheduleConfig(
                    enabled=False,
                    daily_target=3,
                    preferred_time="06:00",
                    timezone=settings.timezone,
                    categories=[
                        "AI & Machine Learning",
                        "Generative AI",
                        "Cybersecurity",
                        "Programming",
                        "Robotics & Technology",
                        "Research Papers",
                    ],
                )
            )
        if db.query(models.AppSettings).first() is None:
            db.add(
                models.AppSettings(
                    voice="en-US-AndrewNeural",
                    language="English",
                    video_template="Manim Scientific",
                    notifications_enabled=True,
                    auto_publish=False,
                )
            )
        else:
            existing_cfg = db.query(models.AppSettings).first()
            if existing_cfg and existing_cfg.voice == "en-US-Neural":
                existing_cfg.voice = "en-US-AndrewNeural"
            if existing_cfg and existing_cfg.video_template == "TechPulse Dark 3D":
                existing_cfg.video_template = "Manim Scientific"
        db.commit()
