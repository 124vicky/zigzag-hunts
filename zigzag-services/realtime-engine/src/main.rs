mod config;
mod redis_bridge;
mod state;
mod ws;

use axum::{extract::State, http::Method, response::IntoResponse, routing::get, Json, Router};
use config::RealtimeConfig;
use redis::cmd;
use serde::Serialize;
use state::RealtimeState;
use std::sync::Arc;
use tower_http::cors::{Any, CorsLayer};
use tracing::{error, info};
use ws::ws_handler;

#[derive(Debug, Serialize)]
struct HealthResponse {
    status: &'static str,
    service: &'static str,
    instance_id: String,
    addr: String,
}

#[derive(Debug, Serialize)]
struct ReadyResponse {
    status: &'static str,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();

    let config = RealtimeConfig::from_env()?;
    let addr = config.addr;
    let state = Arc::new(RealtimeState::bootstrap(config).await?);

    let bridge_state = state.clone();
    tokio::spawn(async move {
        if let Err(err) = redis_bridge::run_pubsub_bridge(bridge_state).await {
            error!("redis bridge failed: {err}");
        }
    });

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::GET, Method::POST])
        .allow_headers(Any);

    let app = Router::new()
        .route("/health", get(health))
        .route("/ready", get(ready))
        .route("/ws", get(ws_handler))
        .layer(cors)
        .with_state(state);

    info!("realtime-engine listening on {addr}");
    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;
    Ok(())
}

async fn health(State(state): State<Arc<RealtimeState>>) -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        service: "zigzag-realtime-engine",
        instance_id: state.config.instance_id.clone(),
        addr: state.config.addr.to_string(),
    })
}

async fn ready(State(state): State<Arc<RealtimeState>>) -> impl IntoResponse {
    let mut conn = state.redis.clone();
    let ping: Result<String, _> = cmd("PING").query_async(&mut conn).await;
    match ping {
        Ok(_) => Json(ReadyResponse { status: "ready" }).into_response(),
        Err(err) => {
            error!("realtime ready check failed: {err}");
            (
                axum::http::StatusCode::SERVICE_UNAVAILABLE,
                Json(ReadyResponse { status: "not_ready" }),
            )
                .into_response()
        }
    }
}
