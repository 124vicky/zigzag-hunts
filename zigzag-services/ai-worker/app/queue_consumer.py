from __future__ import annotations

import json
import logging

import redis

from .celery_app import celery_app
from .config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("zigzag.ai.queue_consumer")


def consume_queue_forever() -> None:
    r = redis.Redis.from_url(settings.redis_url, decode_responses=True)
    logger.info("listening queue=%s", settings.queue_key)

    while True:
        item = r.blpop([settings.queue_key], timeout=0)
        if not item:
            continue

        _, payload = item
        try:
            job = json.loads(payload)
            celery_app.send_task("ai.verify_submission", args=[job])
        except Exception:  # pragma: no cover
            logger.exception("failed to dispatch job payload=%s", payload)
