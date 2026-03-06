use crate::{error::ApiError, state::AppState};
use axum::{
    extract::{Query, State},
    Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::types::Uuid;
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct ActiveChallengesQuery {
    pub limit: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveChallenge {
    pub id: Uuid,
    pub title: String,
    pub description: String,
    pub hint: Option<String>,
    pub challenge_type: String,
    pub difficulty: String,
    pub zone_id: Uuid,
    pub accept_radius_m: i32,
    pub time_limit_secs: i32,
    pub point_reward: i32,
    pub bonus_per_min_early: i32,
    pub max_winners: i32,
    pub starts_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

#[derive(sqlx::FromRow)]
struct ActiveChallengeRow {
    id: Uuid,
    title: String,
    description: String,
    hint: Option<String>,
    challenge_type: String,
    difficulty: String,
    zone_id: Uuid,
    accept_radius_m: i32,
    time_limit_secs: i32,
    point_reward: i32,
    bonus_per_min_early: i32,
    max_winners: i32,
    starts_at: DateTime<Utc>,
    expires_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ActiveChallengesResponse {
    pub items: Vec<ActiveChallenge>,
}

pub async fn list_active(
    State(state): State<Arc<AppState>>,
    Query(query): Query<ActiveChallengesQuery>,
) -> Result<Json<ActiveChallengesResponse>, ApiError> {
    let limit = query.limit.unwrap_or(30).clamp(1, 100);
    let cache_key = format!("core:challenges:active:v1:limit:{limit}");

    if let Ok(Some(cached)) = state
        .cache_get_json::<ActiveChallengesResponse>(&cache_key)
        .await
    {
        return Ok(Json(cached));
    }

    let rows = sqlx::query_as::<_, ActiveChallengeRow>(
        r#"
        SELECT
          id,
          title,
          description,
          hint,
          challenge_type::text AS challenge_type,
          difficulty::text AS difficulty,
          zone_id,
          accept_radius_m,
          time_limit_secs,
          point_reward,
          bonus_per_min_early,
          max_winners,
          starts_at,
          expires_at
        FROM challenges
        WHERE is_active = TRUE
          AND starts_at <= NOW()
          AND expires_at > NOW()
        ORDER BY expires_at ASC
        LIMIT $1
        "#,
    )
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let items = rows
        .into_iter()
        .map(|r| ActiveChallenge {
            id: r.id,
            title: r.title,
            description: r.description,
            hint: r.hint,
            challenge_type: r.challenge_type,
            difficulty: r.difficulty,
            zone_id: r.zone_id,
            accept_radius_m: r.accept_radius_m,
            time_limit_secs: r.time_limit_secs,
            point_reward: r.point_reward,
            bonus_per_min_early: r.bonus_per_min_early,
            max_winners: r.max_winners,
            starts_at: r.starts_at,
            expires_at: r.expires_at,
        })
        .collect();

    let response = ActiveChallengesResponse { items };
    if let Err(err) = state.cache_set_json(&cache_key, &response, 30).await {
        tracing::warn!("failed to set active challenges cache: {err}");
    }

    Ok(Json(response))
}
