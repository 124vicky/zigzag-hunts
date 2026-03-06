use crate::state::{RedisEnvelope, RealtimeState, RoomEvent, ServerMessage};
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    http::StatusCode,
    response::IntoResponse,
};
use chrono::Utc;
use futures_util::{sink::SinkExt, stream::StreamExt};
use jsonwebtoken::{decode, Algorithm, DecodingKey, Validation};
use serde::Deserialize;
use std::sync::Arc;
use tokio::sync::{mpsc, oneshot};
use tokio::time::{interval, Duration, MissedTickBehavior};
use tracing::{debug, warn};
use uuid::Uuid;

#[derive(Debug, Deserialize)]
pub struct WsConnectQuery {
    pub user_id: Uuid,
    pub room_id: Option<Uuid>,
    pub token: String,
}

#[derive(Debug, Deserialize)]
#[allow(dead_code)]
struct AccessClaims {
    sub: String,
    token_type: String,
    exp: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum ClientMessage {
    JoinRoom { room_id: Uuid },
    LeaveRoom { room_id: Uuid },
    RoomEvent {
        room_id: Uuid,
        event_type: String,
        payload: serde_json::Value,
    },
    DirectEvent {
        to_user_id: Uuid,
        event_type: String,
        payload: serde_json::Value,
    },
    Ping,
}

pub async fn ws_handler(
    ws: WebSocketUpgrade,
    Query(query): Query<WsConnectQuery>,
    State(state): State<Arc<RealtimeState>>,
) -> impl IntoResponse {
    if let Err(err) = validate_connect_token(&state, &query) {
        warn!("realtime ws auth failed for user {}: {err}", query.user_id);
        return StatusCode::UNAUTHORIZED.into_response();
    }
    ws.on_upgrade(move |socket| handle_socket(state, socket, query.user_id, query.room_id))
}

fn validate_connect_token(state: &Arc<RealtimeState>, query: &WsConnectQuery) -> anyhow::Result<()> {
    let mut validation = Validation::new(Algorithm::HS256);
    validation.validate_exp = true;

    let decoded = decode::<AccessClaims>(
        &query.token,
        &DecodingKey::from_secret(state.config.jwt_secret.as_bytes()),
        &validation,
    )?;

    if decoded.claims.token_type != "access" {
        anyhow::bail!("token type is not access");
    }
    let sub = Uuid::parse_str(&decoded.claims.sub)?;
    if sub != query.user_id {
        anyhow::bail!("token subject mismatch");
    }
    Ok(())
}

async fn handle_socket(
    state: Arc<RealtimeState>,
    socket: WebSocket,
    user_id: Uuid,
    initial_room: Option<Uuid>,
) {
    let (mut ws_tx, mut ws_rx) = socket.split();
    let (out_tx, mut out_rx) = mpsc::unbounded_channel::<ServerMessage>();

    state.user_registry.insert(user_id, out_tx.clone());
    let _ = state.mark_user_online(user_id, 90).await;
    let _ = out_tx.send(ServerMessage::Ack {
        message: "connected".to_string(),
    });

    let (hb_stop_tx, mut hb_stop_rx) = oneshot::channel::<()>();
    let hb_state = state.clone();
    let heartbeat_task = tokio::spawn(async move {
        let mut ticker = interval(Duration::from_secs(30));
        ticker.set_missed_tick_behavior(MissedTickBehavior::Skip);
        loop {
            tokio::select! {
                _ = ticker.tick() => {
                    let _ = hb_state.mark_user_online(user_id, 90).await;
                }
                _ = &mut hb_stop_rx => {
                    break;
                }
            }
        }
    });

    let outbound_task = tokio::spawn(async move {
        while let Some(msg) = out_rx.recv().await {
            match serde_json::to_string(&msg) {
                Ok(body) => {
                    if ws_tx.send(Message::Text(body)).await.is_err() {
                        break;
                    }
                }
                Err(_) => break,
            }
        }
    });

    if let Some(room_id) = initial_room {
        spawn_room_forwarder(state.clone(), room_id, out_tx.clone());
    }

    while let Some(next) = ws_rx.next().await {
        let Ok(message) = next else {
            break;
        };

        match message {
            Message::Text(text) => {
                if let Err(err) = handle_client_text(&state, &out_tx, user_id, &text).await {
                    warn!("ws message error for user {}: {err}", user_id);
                }
            }
            Message::Close(_) => break,
            Message::Ping(v) => {
                let _ = out_tx.send(ServerMessage::Ack {
                    message: format!("ping:{}", v.len()),
                });
            }
            _ => {}
        }
    }

    state.user_registry.remove(&user_id);
    let _ = hb_stop_tx.send(());
    heartbeat_task.abort();
    let _ = state.mark_user_offline(user_id).await;
    outbound_task.abort();
    debug!("ws disconnected user={}", user_id);
}

async fn handle_client_text(
    state: &Arc<RealtimeState>,
    out_tx: &mpsc::UnboundedSender<ServerMessage>,
    from_user_id: Uuid,
    text: &str,
) -> anyhow::Result<()> {
    let parsed: ClientMessage = serde_json::from_str(text)?;

    match parsed {
        ClientMessage::JoinRoom { room_id } => {
            spawn_room_forwarder(state.clone(), room_id, out_tx.clone());
            let _ = out_tx.send(ServerMessage::Ack {
                message: format!("joined:{room_id}"),
            });
        }
        ClientMessage::LeaveRoom { room_id } => {
            let _ = out_tx.send(ServerMessage::Ack {
                message: format!("left:{room_id}"),
            });
        }
        ClientMessage::RoomEvent {
            room_id,
            event_type,
            payload,
        } => {
            let event = RoomEvent {
                room_id,
                from_user_id,
                event_type,
                payload,
                sent_at_unix: Utc::now().timestamp(),
            };
            let _ = state.room_sender(room_id).send(event.clone());

            let envelope = RedisEnvelope {
                instance_id: state.config.instance_id.clone(),
                server_message: ServerMessage::RoomEvent(event),
                target_user_id: None,
            };
            let channel = format!("realtime:room:{room_id}");
            state.publish_redis(&channel, &envelope).await?;
        }
        ClientMessage::DirectEvent {
            to_user_id,
            event_type,
            payload,
        } => {
            let message = ServerMessage::DirectEvent {
                from_user_id,
                event_type,
                payload,
                sent_at_unix: Utc::now().timestamp(),
            };

            let delivered_local = state.send_to_user(to_user_id, message.clone());
            if !delivered_local {
                let envelope = RedisEnvelope {
                    instance_id: state.config.instance_id.clone(),
                    server_message: message,
                    target_user_id: Some(to_user_id),
                };
                state
                    .publish_redis("realtime:user:deliver", &envelope)
                    .await?;
            }
        }
        ClientMessage::Ping => {
            let _ = out_tx.send(ServerMessage::Ack {
                message: "pong".to_string(),
            });
        }
    }

    Ok(())
}

fn spawn_room_forwarder(
    state: Arc<RealtimeState>,
    room_id: Uuid,
    out_tx: mpsc::UnboundedSender<ServerMessage>,
) {
    let mut rx = state.room_sender(room_id).subscribe();
    tokio::spawn(async move {
        loop {
            match rx.recv().await {
                Ok(event) => {
                    let _ = out_tx.send(ServerMessage::RoomEvent(event));
                }
                Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => continue,
                Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
            }
        }
    });
}
