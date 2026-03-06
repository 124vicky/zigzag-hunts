use crate::state::{RedisEnvelope, RealtimeState, ServerMessage};
use anyhow::Result;
use futures_util::StreamExt;
use std::sync::Arc;
use tracing::{error, info};

pub async fn run_pubsub_bridge(state: Arc<RealtimeState>) -> Result<()> {
    let client = redis::Client::open(state.config.redis_url.clone())?;
    let mut pubsub = client.get_async_pubsub().await?;
    pubsub.psubscribe("realtime:room:*").await?;
    pubsub.subscribe("realtime:user:deliver").await?;

    info!("redis pubsub bridge active for instance {}", state.config.instance_id);
    let mut stream = pubsub.on_message();
    while let Some(msg) = stream.next().await {
        let payload: Result<String, _> = msg.get_payload();
        let Ok(payload) = payload else {
            continue;
        };

        let parsed: Result<RedisEnvelope, _> = serde_json::from_str(&payload);
        let Ok(envelope) = parsed else {
            continue;
        };

        if envelope.instance_id == state.config.instance_id {
            continue;
        }

        match envelope.server_message {
            ServerMessage::RoomEvent(event) => {
                let _ = state.room_sender(event.room_id).send(event);
            }
            other => {
                if let Some(target_user_id) = envelope.target_user_id {
                    let _ = state.send_to_user(target_user_id, other);
                }
            }
        }
    }

    error!("redis pubsub bridge loop exited unexpectedly");
    Ok(())
}
