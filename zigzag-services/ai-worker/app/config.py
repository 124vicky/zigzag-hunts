from __future__ import annotations

import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    database_url: str
    redis_url: str
    queue_key: str
    events_channel: str
    celery_broker_url: str
    celery_result_backend: str
    ai_min_confidence: float


settings = Settings(
    database_url=os.getenv("DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:5432/zigzag"),
    redis_url=os.getenv("REDIS_URL", "redis://127.0.0.1:6379/0"),
    queue_key=os.getenv("AI_VERIFICATION_QUEUE_KEY", "ai:verification:queue"),
    events_channel=os.getenv("AI_VERIFICATION_EVENTS_CHANNEL", "ai:verification:events"),
    celery_broker_url=os.getenv("CELERY_BROKER_URL", "redis://127.0.0.1:6379/1"),
    celery_result_backend=os.getenv("CELERY_RESULT_BACKEND", "redis://127.0.0.1:6379/2"),
    ai_min_confidence=float(os.getenv("AI_MIN_CONFIDENCE", "0.72")),
)
