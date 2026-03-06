# ZigZag AI Worker

Python service for asynchronous AI verification pipeline.

## Components

- FastAPI app (`app.main`) for health checks
- Redis queue consumer (`app.queue_consumer`) that `BLPOP`s jobs from `AI_VERIFICATION_QUEUE_KEY`
- Celery task (`ai.verify_submission`) that updates `submissions` and publishes completion events

## Queue Contract

Expected job payload from core-api:

```json
{
  "submission_id": "uuid",
  "session_id": "uuid",
  "user_id": "uuid",
  "challenge_id": "uuid",
  "queued_at": 1234567890
}
```

## Local Setup

```bash
cd ai-worker
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

## Run

```bash
# 1) API health server
uvicorn app.main:app --host ${AI_WORKER_HOST:-0.0.0.0} --port ${AI_WORKER_PORT:-8001}

# 2) Celery worker
celery -A app.celery_app:celery_app worker -l info

# 3) Queue consumer
python -c "from app.queue_consumer import consume_queue_forever; consume_queue_forever()"
```

## Event Output

On completion, publishes JSON events to `AI_VERIFICATION_EVENTS_CHANNEL`:
- `eventType = ai_verification_completed`
- includes verdict, confidence, labels, and entity IDs.
