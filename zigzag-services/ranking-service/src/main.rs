use axum::{
    extract::State,
    http::Method,
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use std::{cmp::Ordering, net::SocketAddr, sync::Arc};
use tower_http::cors::{Any, CorsLayer};
use tracing::info;

#[derive(Clone)]
struct AppState {}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
enum RankingMode {
    Discover,
    Search,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct RankingCandidate {
    id: String,
    name: String,
    handle: String,
    is_following: bool,
    follower_count: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RankUsersRequest {
    mode: RankingMode,
    query: Option<String>,
    users: Vec<RankingCandidate>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct RankedUser {
    id: String,
    name: String,
    handle: String,
    is_following: bool,
    follower_count: i64,
    score: i64,
    rank_source: &'static str,
}

#[derive(Debug, Serialize)]
struct RankUsersResponse {
    items: Vec<RankedUser>,
}

#[derive(Debug, Serialize)]
struct HealthResponse {
    status: &'static str,
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();

    let state = Arc::new(AppState {});

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::GET, Method::POST])
        .allow_headers(Any);

    let app = Router::new()
        .route("/health", get(health))
        .route("/rank/users", post(rank_users))
        .layer(cors)
        .with_state(state);

    let addr: SocketAddr = std::env::var("RANKING_ADDR")
        .unwrap_or_else(|_| "0.0.0.0:4100".to_string())
        .parse()
        .expect("invalid RANKING_ADDR");

    info!("ranking-service listening on {}", addr);
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("bind failed");
    axum::serve(listener, app).await.expect("server failed");
}

async fn health(State(_state): State<Arc<AppState>>) -> Json<HealthResponse> {
    Json(HealthResponse { status: "ok" })
}

async fn rank_users(
    State(_state): State<Arc<AppState>>,
    Json(payload): Json<RankUsersRequest>,
) -> Json<RankUsersResponse> {
    let query = payload.query.unwrap_or_default().to_lowercase();

    let mut ranked: Vec<RankedUser> = payload
        .users
        .into_iter()
        .map(|u| {
            let mut score = u.follower_count;

            if matches!(payload.mode, RankingMode::Search) && !query.is_empty() {
                let name = u.name.to_lowercase();
                let handle = u.handle.to_lowercase();

                if name.starts_with(&query) {
                    score += 50;
                }
                if handle.starts_with(&format!("@{}", query)) || handle.starts_with(&query) {
                    score += 40;
                }
                if name.contains(&query) {
                    score += 20;
                }
                if handle.contains(&query) {
                    score += 15;
                }
            }

            RankedUser {
                id: u.id,
                name: u.name,
                handle: u.handle,
                is_following: u.is_following,
                follower_count: u.follower_count,
                score,
                rank_source: match payload.mode {
                    RankingMode::Discover => "rust_v1_popularity",
                    RankingMode::Search => "rust_v1_text+popularity",
                },
            }
        })
        .collect();

    ranked.sort_by(|a, b| match b.score.cmp(&a.score) {
        Ordering::Equal => a.name.cmp(&b.name),
        ord => ord,
    });

    Json(RankUsersResponse { items: ranked })
}
