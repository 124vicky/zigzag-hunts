use anyhow::{Context, Result};
use std::net::SocketAddr;

#[derive(Debug, Clone)]
pub struct RealtimeConfig {
    pub addr: SocketAddr,
    pub redis_url: String,
    pub instance_id: String,
    pub jwt_secret: String,
}

impl RealtimeConfig {
    pub fn from_env() -> Result<Self> {
        let addr = std::env::var("REALTIME_ADDR")
            .unwrap_or_else(|_| "0.0.0.0:4300".to_string())
            .parse()
            .context("REALTIME_ADDR must be a valid socket address")?;

        let redis_url =
            std::env::var("REDIS_URL").context("REDIS_URL is required for realtime-engine")?;
        let instance_id =
            std::env::var("REALTIME_INSTANCE_ID").unwrap_or_else(|_| uuid::Uuid::new_v4().to_string());
        let jwt_secret =
            std::env::var("JWT_SECRET").context("JWT_SECRET is required for realtime-engine")?;

        Ok(Self {
            addr,
            redis_url,
            instance_id,
            jwt_secret,
        })
    }
}
