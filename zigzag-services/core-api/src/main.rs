mod ai_queue;
mod ai_events;
mod admin;
mod anti_cheat;
mod auth;
mod challenges;
mod config;
mod error;
#[allow(dead_code)]
mod gps;
mod leaderboard;
mod media;
mod notifications;
mod sessions;
mod state;
mod streams;
mod users;
mod chats;
mod workers;

use auth::{login, logout, me as auth_me, refresh, signup};
use challenges::list_active;
use axum::{
    extract::State,
    http::Method,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use admin::{
    get_user_trust, list_admin_audit_logs, list_findings, list_pending_submissions, moderate_submission,
    requeue_ai_verification, requeue_ai_verification_batch,
};
use leaderboard::top as leaderboard_top;
use media::{complete_upload, presign_upload};
use notifications::{list_notifications, register_device, send_test_notification};
use sessions::{get_session_status, get_submission_status, start_session, submit_session};
use streams::{bounty_predict, end_stream, send_false_hint, spectator_guess, start_stream, stream_status};
use users::{discover, follow, me as users_me, my_followers, my_following, search, unfollow, update_me};
use chats::{create_or_open_thread, messages as list_messages, send_message, threads};
use config::AppConfig;
use serde::Serialize;
use state::AppState;
use std::sync::Arc;
use tower_http::cors::{Any, CorsLayer};
use tracing::{error, info};
use workers::spawn_workers;

#[derive(Debug, Serialize)]
struct HealthResponse {
    status: &'static str,
    service: &'static str,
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

    let config = AppConfig::from_env()?;
    let addr = config.addr;
    let state = Arc::new(AppState::bootstrap(config).await?);
    spawn_workers(state.clone());

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::GET, Method::POST, Method::PATCH, Method::DELETE])
        .allow_headers(Any);

    let app = Router::new()
        .route("/health", get(health))
        .route("/ready", get(ready))
        .route("/api/auth/signup", post(signup))
        .route("/api/auth/login", post(login))
        .route("/api/auth/refresh", post(refresh))
        .route("/api/auth/me", get(auth_me))
        .route("/api/auth/logout", post(logout))
        .route("/api/users/me", get(users_me).patch(update_me))
        .route("/api/users/me/followers", get(my_followers))
        .route("/api/users/me/following", get(my_following))
        .route("/api/users/discover", get(discover))
        .route("/api/users/search", get(search))
        .route("/api/users/:id/follow", post(follow).delete(unfollow))
        .route("/api/chats/threads", get(threads).post(create_or_open_thread))
        .route("/api/chats/threads/:thread_id/messages", get(list_messages).post(send_message))
        .route("/api/notifications", get(list_notifications))
        .route("/api/challenges/active", get(list_active))
        .route("/api/leaderboard/top", get(leaderboard_top))
        .route("/api/media/presign-upload", post(presign_upload))
        .route("/api/media/complete", post(complete_upload))
        .route("/api/notifications/device/register", post(register_device))
        .route("/api/notifications/test", post(send_test_notification))
        .route("/api/streams/start", post(start_stream))
        .route("/api/streams/:stream_id/status", get(stream_status))
        .route("/api/streams/:stream_id/end", post(end_stream))
        .route("/api/streams/:stream_id/false-hint", post(send_false_hint))
        .route("/api/streams/:stream_id/bounty/predict", post(bounty_predict))
        .route("/api/streams/:stream_id/spectator-guess", post(spectator_guess))
        .route("/api/admin/submissions/pending", get(list_pending_submissions))
        .route(
            "/api/admin/submissions/:submission_id/decision",
            post(moderate_submission),
        )
        .route(
            "/api/admin/ai/requeue/:submission_id",
            post(requeue_ai_verification),
        )
        .route(
            "/api/admin/ai/requeue-batch",
            post(requeue_ai_verification_batch),
        )
        .route("/api/admin/users/:user_id/trust", get(get_user_trust))
        .route("/api/admin/anti-cheat/findings", get(list_findings))
        .route("/api/admin/audit-logs", get(list_admin_audit_logs))
        .route("/api/hunts/sessions/start", post(start_session))
        .route("/api/hunts/sessions/:session_id", get(get_session_status))
        .route("/api/hunts/sessions/:session_id/submit", post(submit_session))
        .route("/api/hunts/submissions/:submission_id", get(get_submission_status))
        .layer(cors)
        .with_state(state);

    info!("core-api listening on {}", addr);
    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;
    Ok(())
}

async fn health(State(state): State<Arc<AppState>>) -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        service: "zigzag-core-api",
        addr: state.config.addr.to_string(),
    })
}

async fn ready(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    match state.check_ready().await {
        Ok(()) => Json(ReadyResponse { status: "ready" }).into_response(),
        Err(err) => {
            error!("readiness check failed: {err}");
            (
                axum::http::StatusCode::SERVICE_UNAVAILABLE,
                Json(ReadyResponse { status: "not_ready" }),
            )
                .into_response()
        }
    }
}
