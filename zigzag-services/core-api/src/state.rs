use crate::config::AppConfig;
use anyhow::Result;
use aws_config::BehaviorVersion;
use aws_sdk_s3::config::{Builder as S3ConfigBuilder, Credentials, Region};
use aws_sdk_s3::Client as S3Client;
use redis::AsyncCommands;
use redis::{aio::ConnectionManager, cmd};
use serde::{de::DeserializeOwned, Serialize};
use sqlx::{postgres::PgPoolOptions, PgPool};
use std::time::Duration;

#[derive(Clone)]
pub struct AppState {
    pub config: AppConfig,
    pub db: PgPool,
    pub redis: ConnectionManager,
    pub r2: R2State,
}

#[derive(Clone)]
pub struct R2State {
    pub client: S3Client,
    pub bucket: String,
    pub public_base_url: String,
}

impl AppState {
    pub async fn bootstrap(config: AppConfig) -> Result<Self> {
        let db = PgPoolOptions::new()
            .max_connections(20)
            .acquire_timeout(Duration::from_secs(5))
            .connect(&config.database_url)
            .await?;

        let client = redis::Client::open(config.redis_url.clone())?;
        let redis = client.get_connection_manager().await?;
        let r2_endpoint = format!(
            "https://{}.r2.cloudflarestorage.com",
            config.r2_account_id
        );
        let credentials = Credentials::new(
            config.r2_access_key_id.clone(),
            config.r2_secret_access_key.clone(),
            None,
            None,
            "zigzag-core-api",
        );
        let s3_conf = S3ConfigBuilder::new()
            .endpoint_url(r2_endpoint)
            .region(Region::new(config.r2_region.clone()))
            .credentials_provider(credentials)
            .behavior_version(BehaviorVersion::latest())
            .force_path_style(true)
            .build();
        let r2 = R2State {
            client: S3Client::from_conf(s3_conf),
            bucket: config.r2_bucket.clone(),
            public_base_url: config.r2_public_base_url.clone(),
        };

        Ok(Self {
            config,
            db,
            redis,
            r2,
        })
    }

    pub async fn check_ready(&self) -> Result<()> {
        sqlx::query_scalar::<_, i32>("SELECT 1")
            .fetch_one(&self.db)
            .await?;

        let mut conn = self.redis.clone();
        let _: String = cmd("PING").query_async(&mut conn).await?;

        Ok(())
    }

    pub async fn publish_json<T: Serialize>(&self, channel: &str, value: &T) -> Result<()> {
        let payload = serde_json::to_string(value)?;
        let mut conn = self.redis.clone();
        let _: i64 = cmd("PUBLISH")
            .arg(channel)
            .arg(payload)
            .query_async(&mut conn)
            .await?;
        Ok(())
    }

    pub async fn cache_get_json<T: DeserializeOwned>(&self, key: &str) -> Result<Option<T>> {
        let mut conn = self.redis.clone();
        let raw: Option<String> = conn.get(key).await?;
        match raw {
            Some(s) => Ok(Some(serde_json::from_str::<T>(&s)?)),
            None => Ok(None),
        }
    }

    pub async fn cache_set_json<T: Serialize>(
        &self,
        key: &str,
        value: &T,
        ttl_seconds: u64,
    ) -> Result<()> {
        let payload = serde_json::to_string(value)?;
        let mut conn = self.redis.clone();
        let _: () = conn.set_ex(key, payload, ttl_seconds).await?;
        Ok(())
    }
}
