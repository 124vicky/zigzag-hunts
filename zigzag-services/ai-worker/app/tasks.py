from __future__ import annotations

import json
import random
from datetime import datetime, timezone
from typing import Any

import redis
from celery.utils.log import get_task_logger

from .celery_app import celery_app
from .config import settings
from .db import get_conn

logger = get_task_logger(__name__)
redis_client = redis.Redis.from_url(settings.redis_url, decode_responses=True)


@celery_app.task(name="ai.verify_submission")
def verify_submission_task(job: dict[str, Any]) -> dict[str, Any]:
    submission_id = job["submission_id"]
    user_id = job["user_id"]

    # Placeholder AI classifier signal until Vision/Rekognition integration.
    confidence = round(random.uniform(0.62, 0.97), 4)
    labels = ["landmark", "outdoor"] if confidence >= settings.ai_min_confidence else ["unclear"]
    verification = "verified" if confidence >= settings.ai_min_confidence else "rejected"

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, session_id, challenge_id, user_id, points_awarded
                FROM submissions
                WHERE id = %s
                FOR UPDATE
                """,
                (submission_id,),
            )
            current = cur.fetchone()
            if current is None:
                conn.rollback()
                raise ValueError(f"submission not found: {submission_id}")

            points_awarded = int(current["points_awarded"] or 0)
            cur.execute(
                """
                UPDATE submissions
                SET verification = %s::verification_status,
                    ai_confidence = %s,
                    ai_labels = %s::text[],
                    points_awarded = CASE WHEN %s = 'rejected' THEN 0 ELSE points_awarded END
                WHERE id = %s
                RETURNING id, session_id, challenge_id, user_id
                """,
                (verification, confidence, labels, verification, submission_id),
            )
            row = cur.fetchone()
            if row is None:
                conn.rollback()
                raise ValueError(f"submission not found: {submission_id}")

            session_status = "verified" if verification == "verified" else "failed"
            cur.execute(
                """
                UPDATE hunt_sessions
                SET status = %s::hunt_session_status,
                    updated_at = NOW()
                WHERE id = %s
                """,
                (session_status, row["session_id"]),
            )

            if verification == "rejected" and points_awarded > 0:
                # Remove provisional points granted before AI verdict.
                cur.execute(
                    """
                    UPDATE hunt_profiles hp
                    SET total_points = GREATEST(0, hp.total_points - s.points_awarded),
                        updated_at = NOW()
                    FROM submissions s
                    WHERE hp.user_id = s.user_id
                      AND s.id = %s
                    """,
                    (submission_id,),
                )

            conn.commit()

    event = {
        "eventType": "ai_verification_completed",
        "submissionId": submission_id,
        "sessionId": job.get("session_id"),
        "userId": user_id,
        "challengeId": job.get("challenge_id"),
        "verification": verification,
        "aiConfidence": confidence,
        "aiLabels": labels,
        "completedAt": int(datetime.now(tz=timezone.utc).timestamp()),
    }

    redis_client.publish(settings.events_channel, json.dumps(event))
    logger.info("ai verification completed submission_id=%s verification=%s", submission_id, verification)
    return event
