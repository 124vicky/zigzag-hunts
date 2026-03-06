from __future__ import annotations

from fastapi import FastAPI

from .config import settings

app = FastAPI(title="zigzag-ai-worker", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "zigzag-ai-worker", "queue": settings.queue_key}
