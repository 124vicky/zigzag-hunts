use anyhow::{Context, Result};
use std::net::SocketAddr;

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub addr: SocketAddr,
    pub database_url: String,
    pub redis_url: String,
    pub jwt_secret: String,
    pub access_token_ttl_minutes: i64,
    pub refresh_token_ttl_days: i64,
    pub r2_account_id: String,
    pub r2_bucket: String,
    pub r2_access_key_id: String,
    pub r2_secret_access_key: String,
    pub r2_region: String,
    pub r2_public_base_url: String,
    pub upload_url_ttl_seconds: u64,
    pub ai_verification_queue_key: String,
    pub ai_verification_events_channel: String,
    pub fcm_server_key: Option<String>,
    pub admin_api_key: Option<String>,
    pub false_hint_coin_cost: i32,
    pub clutch_threshold_secs: i32,
}

impl AppConfig {
    pub fn from_env() -> Result<Self> {
        let addr = std::env::var("CORE_API_ADDR")
            .unwrap_or_else(|_| "0.0.0.0:4200".to_string())
            .parse()
            .context("CORE_API_ADDR must be a valid socket address")?;

        let database_url =
            std::env::var("DATABASE_URL").context("DATABASE_URL is required for core-api")?;
        let redis_url = std::env::var("REDIS_URL").context("REDIS_URL is required for core-api")?;
        let jwt_secret =
            std::env::var("JWT_SECRET").context("JWT_SECRET is required for core-api")?;
        let access_token_ttl_minutes = std::env::var("ACCESS_TOKEN_TTL_MINUTES")
            .unwrap_or_else(|_| "15".to_string())
            .parse()
            .context("ACCESS_TOKEN_TTL_MINUTES must be an integer")?;
        let refresh_token_ttl_days = std::env::var("REFRESH_TOKEN_TTL_DAYS")
            .unwrap_or_else(|_| "7".to_string())
            .parse()
            .context("REFRESH_TOKEN_TTL_DAYS must be an integer")?;
        let r2_account_id =
            std::env::var("R2_ACCOUNT_ID").context("R2_ACCOUNT_ID is required for media uploads")?;
        let r2_bucket =
            std::env::var("R2_BUCKET").context("R2_BUCKET is required for media uploads")?;
        let r2_access_key_id = std::env::var("R2_ACCESS_KEY_ID")
            .context("R2_ACCESS_KEY_ID is required for media uploads")?;
        let r2_secret_access_key = std::env::var("R2_SECRET_ACCESS_KEY")
            .context("R2_SECRET_ACCESS_KEY is required for media uploads")?;
        let r2_region = std::env::var("R2_REGION").unwrap_or_else(|_| "auto".to_string());
        let r2_public_base_url = std::env::var("R2_PUBLIC_BASE_URL")
            .unwrap_or_else(|_| format!("https://pub-{r2_account_id}.r2.dev/{r2_bucket}"));
        let upload_url_ttl_seconds = std::env::var("UPLOAD_URL_TTL_SECONDS")
            .unwrap_or_else(|_| "900".to_string())
            .parse()
            .context("UPLOAD_URL_TTL_SECONDS must be an integer")?;
        let ai_verification_queue_key = std::env::var("AI_VERIFICATION_QUEUE_KEY")
            .unwrap_or_else(|_| "ai:verification:queue".to_string());
        let ai_verification_events_channel = std::env::var("AI_VERIFICATION_EVENTS_CHANNEL")
            .unwrap_or_else(|_| "ai:verification:events".to_string());
        let fcm_server_key = std::env::var("FCM_SERVER_KEY").ok();
        let admin_api_key = std::env::var("ADMIN_API_KEY").ok();
        let false_hint_coin_cost = std::env::var("FALSE_HINT_COIN_COST")
            .unwrap_or_else(|_| "50".to_string())
            .parse()
            .context("FALSE_HINT_COIN_COST must be an integer")?;
        let clutch_threshold_secs = std::env::var("CLUTCH_THRESHOLD_SECS")
            .unwrap_or_else(|_| "300".to_string())
            .parse()
            .context("CLUTCH_THRESHOLD_SECS must be an integer")?;

        Ok(Self {
            addr,
            database_url,
            redis_url,
            jwt_secret,
            access_token_ttl_minutes,
            refresh_token_ttl_days,
            r2_account_id,
            r2_bucket,
            r2_access_key_id,
            r2_secret_access_key,
            r2_region,
            r2_public_base_url,
            upload_url_ttl_seconds,
            ai_verification_queue_key,
            ai_verification_events_channel,
            fcm_server_key,
            admin_api_key,
            false_hint_coin_cost,
            clutch_threshold_secs,
        })
    }
}
