from celery import Celery
from celery.schedules import crontab

from app.core.config import settings


celery_app = Celery(
    "techpulse",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.workers.tasks"],
)

celery_app.conf.update(
    timezone=settings.timezone,
    enable_utc=True,
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        "techpulse-daily-check": {
            "task": "app.workers.tasks.run_scheduled_batch",
            "schedule": crontab(minute="*"),
        }
    },
)
