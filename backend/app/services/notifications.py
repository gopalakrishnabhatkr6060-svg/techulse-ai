import logging

logger = logging.getLogger("techpulse.notifications")


def notify_job_completed(job_id: int, title: str) -> None:
    """Hook for Firebase Cloud Messaging push notifications upon completed upload."""
    logger.info("Notification queued: Video #%s '%s' is ready in Library", job_id, title)


def notify_job_failed(job_id: int, title: str, error: str) -> None:
    """Hook for failure alerts after bounded retries are exhausted."""
    logger.warning("Notification queued: Video #%s '%s' failed: %s", job_id, title, error)
