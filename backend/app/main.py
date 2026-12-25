import asyncio
from contextlib import asynccontextmanager
import threading

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import router as api_router
from app.core.config import settings
from app.core.database import SessionLocal, init_db
from app.models.models import NewsStory
from app.scheduler.local_scheduler import run_local_scheduler
from app.services.news import FALLBACK_STORIES, collect_and_store_news


def _seed_initial_stories() -> None:
    with SessionLocal() as db:
        if db.query(NewsStory).count() == 0:
            for item in FALLBACK_STORIES:
                db.add(
                    NewsStory(
                        title=item["title"],
                        summary=item["summary"],
                        category=item["category"],
                        source_name=item["source_name"],
                        source_url=item["source_url"],
                        score=item["score"],
                        verified_facts=[
                            f"Category: {item['category']}",
                            f"Reference: {item['source_url']}",
                        ],
                    )
                )
            db.commit()


def _refresh_feeds_background() -> None:
    try:
        with SessionLocal() as db:
            collect_and_store_news(db, max_per_feed=3)
    except Exception:
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    _seed_initial_stories()
    threading.Thread(target=_refresh_feeds_background, daemon=True).start()

    stop_event = asyncio.Event()
    scheduler_task = None
    if not settings.use_celery:
        scheduler_task = asyncio.create_task(run_local_scheduler(stop_event))

    try:
        yield
    finally:
        stop_event.set()
        if scheduler_task:
            await scheduler_task


app = FastAPI(
    title="TechPulse AI API",
    description="Cloud-based autonomous technology video generator",
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.mount("/media", StaticFiles(directory=settings.storage_dir), name="media")


@app.get("/")
async def home():
    return {
        "application": settings.app_name,
        "status": "online",
        "version": settings.app_version,
        "database": "postgresql"
        if settings.database_url.startswith("postgresql")
        else "sqlite",
    }
