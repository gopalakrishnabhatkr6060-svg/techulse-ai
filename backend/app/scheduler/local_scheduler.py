import asyncio
from datetime import datetime
import logging
from zoneinfo import ZoneInfo

from app.core.database import SessionLocal
from app.models.models import ScheduleConfig
from app.workers.tasks import trigger_batch_generation


logger = logging.getLogger("techpulse.scheduler")


async def run_local_scheduler(stop_event: asyncio.Event) -> None:
    """In-process Asia/Kolkata minute loop when running without Celery Beat."""
    last_triggered_date: str | None = None

    while not stop_event.is_set():
        try:
            with SessionLocal() as db:
                cfg = db.query(ScheduleConfig).first()
                if cfg and cfg.enabled:
                    tz = ZoneInfo(cfg.timezone or "Asia/Kolkata")
                    now = datetime.now(tz)
                    current_hhmm = now.strftime("%H:%M")
                    today_str = now.date().isoformat()
                    if current_hhmm == cfg.preferred_time and last_triggered_date != today_str:
                        last_triggered_date = today_str
                        logger.info("Triggering scheduled daily TechPulse batch (%s)", tz.key)
                        trigger_batch_generation(force=False)
        except Exception as exc:
            logger.warning("Local scheduler tick failed: %s", exc)

        try:
            await asyncio.wait_for(stop_event.wait(), timeout=30.0)
        except asyncio.TimeoutError:
            pass
