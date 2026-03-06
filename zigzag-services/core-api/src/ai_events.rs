use crate::{notifications::notify_user, state::AppState};
use futures_util::StreamExt;
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;
use tracing::{error, info, warn};
use uuid::Uuid;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AiVerificationCompletedEvent {
    event_type: String,
    submission_id: Uuid,
    session_id: Option<Uuid>,
    user_id: Uuid,
    challenge_id: Option<Uuid>,
    verification: String,
    ai_confidence: Option<f64>,
    ai_labels: Option<Vec<String>>,
    completed_at: i64,
}

pub async fn run_ai_events_listener(state: Arc<AppState>) -> anyhow::Result<()> {
    let client = redis::Client::open(state.config.redis_url.clone())?;
    let mut pubsub = client.get_async_pubsub().await?;
    pubsub
        .subscribe(&state.config.ai_verification_events_channel)
        .await?;
    info!(
        "ai events listener subscribed to {}",
        state.config.ai_verification_events_channel
    );

    let mut stream = pubsub.on_message();
    while let Some(msg) = stream.next().await {
        let payload: Result<String, _> = msg.get_payload::<String>();
        let Ok(payload) = payload else {
            continue;
        };

        let parsed: Result<AiVerificationCompletedEvent, _> = serde_json::from_str(&payload);
        let Ok(event) = parsed else {
            warn!("invalid ai event payload: {}", payload);
            continue;
        };

        if event.event_type != "ai_verification_completed" {
            continue;
        }

        let title = if event.verification == "verified" {
            "Submission Verified"
        } else {
            "Submission Rejected"
        };
        let body = if event.verification == "verified" {
            "Your hunt submission passed AI verification."
        } else {
            "Your hunt submission failed AI verification."
        };

        if let Err(err) = notify_user(
            &state,
            event.user_id,
            "ai_verification_completed",
            title,
            body,
            json!({
              "submissionId": event.submission_id,
              "sessionId": event.session_id,
              "challengeId": event.challenge_id,
              "verification": event.verification,
              "aiConfidence": event.ai_confidence,
              "aiLabels": event.ai_labels,
              "completedAt": event.completed_at
            }),
        )
        .await
        {
            error!("failed to send ai completion notification: {err}");
        }
    }

    Ok(())
}
