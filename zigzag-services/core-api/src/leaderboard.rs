use crate::{error::ApiError, state::AppState};
use axum::{
    extract::{Query, State},
    Json,
};
use serde::{Deserialize, Serialize};
use sqlx::types::Uuid;
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct LeaderboardQuery {
    pub limit: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeaderboardItem {
    pub user_id: Uuid,
    pub username: String,
    pub display_name: String,
    pub total_points: i64,
    pub hunts_won: i32,
    pub current_tier: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LeaderboardResponse {
    pub items: Vec<LeaderboardItem>,
}

#[derive(sqlx::FromRow)]
struct LeaderboardRow {
    user_id: Uuid,
    username: String,
    display_name: String,
    total_points: i64,
    hunts_won: i32,
    current_tier: String,
}

pub async fn top(
    State(state): State<Arc<AppState>>,
    Query(query): Query<LeaderboardQuery>,
) -> Result<Json<LeaderboardResponse>, ApiError> {
    let limit = query.limit.unwrap_or(20).clamp(1, 100);
    let cache_key = format!("core:leaderboard:top:v1:limit:{limit}");

    if let Ok(Some(cached)) = state.cache_get_json::<LeaderboardResponse>(&cache_key).await {
        return Ok(Json(cached));
    }

    let rows = sqlx::query_as::<_, LeaderboardRow>(
        r#"
        SELECT
          hp.user_id,
          u.username::text AS username,
          u.display_name,
          hp.total_points,
          hp.hunts_won,
          hp.current_tier::text AS current_tier
        FROM hunt_profiles hp
        JOIN users u ON u.id = hp.user_id
        ORDER BY hp.total_points DESC, hp.hunts_won DESC, hp.updated_at ASC
        LIMIT $1
        "#,
    )
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let items = rows
        .into_iter()
        .map(|r| LeaderboardItem {
            user_id: r.user_id,
            username: r.username,
            display_name: r.display_name,
            total_points: r.total_points,
            hunts_won: r.hunts_won,
            current_tier: r.current_tier,
        })
        .collect();

    let response = LeaderboardResponse { items };
    if let Err(err) = state.cache_set_json(&cache_key, &response, 20).await {
        tracing::warn!("failed to set leaderboard cache: {err}");
    }

    Ok(Json(response))
}
