use crate::config::RealtimeConfig;
use anyhow::Result;
use dashmap::DashMap;
use redis::{aio::ConnectionManager, cmd};
use serde::{Deserialize, Serialize};
use tokio::sync::{broadcast, mpsc};
use uuid::Uuid;

pub type WsOutbound = mpsc::UnboundedSender<ServerMessage>;

#[derive(Clone)]
pub struct RealtimeState {
    pub config: RealtimeConfig,
    pub redis: ConnectionManager,
    pub user_registry: DashMap<Uuid, WsOutbound>,
    pub room_registry: DashMap<Uuid, broadcast::Sender<RoomEvent>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoomEvent {
    pub room_id: Uuid,
    pub from_user_id: Uuid,
    pub event_type: String,
    pub payload: serde_json::Value,
    pub sent_at_unix: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum ServerMessage {
    RoomEvent(RoomEvent),
    DirectEvent {
        from_user_id: Uuid,
        event_type: String,
        payload: serde_json::Value,
        sent_at_unix: i64,
    },
    Ack {
        message: String,
    },
    Error {
        message: String,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RedisEnvelope {
    pub instance_id: String,
    pub server_message: ServerMessage,
    pub target_user_id: Option<Uuid>,
}

impl RealtimeState {
    pub async fn bootstrap(config: RealtimeConfig) -> Result<Self> {
        let client = redis::Client::open(config.redis_url.clone())?;
        let redis = client.get_connection_manager().await?;
        Ok(Self {
            config,
            redis,
            user_registry: DashMap::new(),
            room_registry: DashMap::new(),
        })
    }

    pub fn room_sender(&self, room_id: Uuid) -> broadcast::Sender<RoomEvent> {
        if let Some(existing) = self.room_registry.get(&room_id) {
            return existing.clone();
        }

        let (tx, _rx) = broadcast::channel(512);
        self.room_registry.insert(room_id, tx.clone());
        tx
    }

    pub fn send_to_user(&self, user_id: Uuid, msg: ServerMessage) -> bool {
        self.user_registry
            .get(&user_id)
            .map(|tx| tx.send(msg).is_ok())
            .unwrap_or(false)
    }

    pub async fn publish_redis(&self, channel: &str, envelope: &RedisEnvelope) -> Result<()> {
        let payload = serde_json::to_string(envelope)?;
        let mut conn = self.redis.clone();
        let _: i64 = cmd("PUBLISH")
            .arg(channel)
            .arg(payload)
            .query_async(&mut conn)
            .await?;
        Ok(())
    }

    pub async fn mark_user_online(&self, user_id: Uuid, ttl_seconds: u64) -> Result<()> {
        let key = format!("realtime:online:user:{user_id}");
        let mut conn = self.redis.clone();
        let _: String = cmd("SET")
            .arg(key)
            .arg(&self.config.instance_id)
            .arg("EX")
            .arg(ttl_seconds)
            .query_async(&mut conn)
            .await?;
        Ok(())
    }

    pub async fn mark_user_offline(&self, user_id: Uuid) -> Result<()> {
        let key = format!("realtime:online:user:{user_id}");
        let mut conn = self.redis.clone();
        let _: i64 = cmd("DEL").arg(key).query_async(&mut conn).await?;
        Ok(())
    }
}
