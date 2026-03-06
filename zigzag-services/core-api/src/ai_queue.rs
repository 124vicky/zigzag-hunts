use crate::state::AppState;
use chrono::Utc;
use redis::AsyncCommands;
use serde::Serialize;
use sqlx::types::Uuid;
use std::sync::Arc;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AiVerificationJob {
    submission_id: Uuid,
    session_id: Uuid,
    user_id: Uuid,
    challenge_id: Uuid,
    queued_at: i64,
}

pub async fn enqueue_submission_for_ai(
    state: &Arc<AppState>,
    submission_id: Uuid,
    session_id: Uuid,
    user_id: Uuid,
    challenge_id: Uuid,
) -> anyhow::Result<()> {
    let job = AiVerificationJob {
        submission_id,
        session_id,
        user_id,
        challenge_id,
        queued_at: Utc::now().timestamp(),
    };
    let payload = serde_json::to_string(&job)?;

    // FIFO queue: producers push right, workers consume left.
    let mut conn = state.redis.clone();
    let _: i64 = conn
        .rpush(&state.config.ai_verification_queue_key, payload)
        .await?;

    let event = serde_json::json!({
        "eventType": "ai_verification_queued",
        "submissionId": submission_id,
        "sessionId": session_id,
        "userId": user_id,
        "challengeId": challenge_id,
        "queuedAt": Utc::now().timestamp(),
    });
    if let Err(err) = state
        .publish_json(&state.config.ai_verification_events_channel, &event)
        .await
    {
        tracing::warn!("failed to publish ai queued event: {err}");
    }
    Ok(())
}
