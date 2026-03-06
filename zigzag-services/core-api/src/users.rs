use crate::{auth::require_access_user_id, error::ApiError, state::AppState};
use axum::{
    extract::{Path, Query, State},
    http::HeaderMap,
    Json,
};
use serde::{Deserialize, Serialize};
use sqlx::types::Uuid;
use std::sync::Arc;
use validator::Validate;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StatsResponse {
    pub followers: i64,
    pub following: i64,
    pub likes: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MeResponse {
    pub id: Uuid,
    pub email: String,
    pub name: String,
    pub username: Option<String>,
    pub phone: Option<String>,
    pub bio: Option<String>,
    pub handle: String,
    pub stats: StatsResponse,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct UpdateMeRequest {
    #[validate(length(min = 2))]
    pub display_name: Option<String>,
    #[validate(email)]
    pub email: Option<String>,
    #[validate(length(min = 3))]
    pub username: Option<String>,
    pub phone: Option<String>,
    pub bio: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserListItem {
    pub id: Uuid,
    pub name: String,
    pub handle: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoverUserItem {
    pub id: Uuid,
    pub name: String,
    pub handle: String,
    pub is_following: bool,
    pub follower_count: i64,
    pub score: i64,
    pub rank_source: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemsResponse<T> {
    pub items: Vec<T>,
}

#[derive(Debug, Deserialize)]
pub struct DiscoverQuery {
    pub limit: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct SearchQuery {
    pub q: Option<String>,
    pub limit: Option<i64>,
}

#[derive(sqlx::FromRow)]
struct MeRow {
    id: Uuid,
    email: String,
    display_name: String,
    username: String,
    bio: Option<String>,
    followers: i64,
    following: i64,
    likes: i64,
}

#[derive(sqlx::FromRow)]
struct UserListRow {
    id: Uuid,
    display_name: String,
    username: String,
}

#[derive(sqlx::FromRow)]
struct DiscoverRow {
    id: Uuid,
    display_name: String,
    username: String,
    followers: i64,
    is_following: bool,
}

pub async fn me(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<MeResponse>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;

    let row = sqlx::query_as::<_, MeRow>(
        r#"
        SELECT
          id,
          email::text AS email,
          display_name,
          username::text AS username,
          bio,
          followers,
          following,
          likes
        FROM users
        WHERE id = $1
        "#,
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::NotFound("user not found".to_string()))?;

    Ok(Json(MeResponse {
        id: row.id,
        email: row.email,
        name: row.display_name,
        username: Some(row.username.clone()),
        phone: None,
        bio: row.bio,
        handle: format!("@{}", row.username),
        stats: StatsResponse {
            followers: row.followers,
            following: row.following,
            likes: row.likes,
        },
    }))
}

pub async fn update_me(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<UpdateMeRequest>,
) -> Result<Json<MeResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let user_id = require_access_user_id(&state, &headers)?;
    let _ignored_phone = payload.phone.as_deref();

    let _ = sqlx::query(
        r#"
        UPDATE users
        SET
          display_name = COALESCE($2, display_name),
          email = COALESCE($3, email),
          username = COALESCE($4, username),
          bio = COALESCE($5, bio),
          updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(user_id)
    .bind(payload.display_name.map(|v| v.trim().to_string()))
    .bind(payload.email.map(|v| v.trim().to_lowercase()))
    .bind(payload.username.map(|v| v.trim().to_lowercase()))
    .bind(payload.bio.map(|v| v.trim().to_string()))
    .execute(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    me(State(state), headers).await
}

pub async fn my_followers(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<ItemsResponse<UserListItem>>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;
    let rows = sqlx::query_as::<_, UserListRow>(
        r#"
        SELECT u.id, u.display_name, u.username::text AS username
        FROM user_follows f
        JOIN users u ON u.id = f.follower_id
        WHERE f.followee_id = $1
        ORDER BY f.created_at DESC
        "#,
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    Ok(Json(ItemsResponse {
        items: rows
            .into_iter()
            .map(|r| UserListItem {
                id: r.id,
                name: r.display_name,
                handle: format!("@{}", r.username),
            })
            .collect(),
    }))
}

pub async fn my_following(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<ItemsResponse<UserListItem>>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;
    let rows = sqlx::query_as::<_, UserListRow>(
        r#"
        SELECT u.id, u.display_name, u.username::text AS username
        FROM user_follows f
        JOIN users u ON u.id = f.followee_id
        WHERE f.follower_id = $1
        ORDER BY f.created_at DESC
        "#,
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    Ok(Json(ItemsResponse {
        items: rows
            .into_iter()
            .map(|r| UserListItem {
                id: r.id,
                name: r.display_name,
                handle: format!("@{}", r.username),
            })
            .collect(),
    }))
}

pub async fn discover(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<DiscoverQuery>,
) -> Result<Json<ItemsResponse<DiscoverUserItem>>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;
    let limit = query.limit.unwrap_or(20).clamp(1, 100);

    let rows = sqlx::query_as::<_, DiscoverRow>(
        r#"
        SELECT
          u.id,
          u.display_name,
          u.username::text AS username,
          u.followers,
          EXISTS (
            SELECT 1
            FROM user_follows f
            WHERE f.follower_id = $1 AND f.followee_id = u.id
          ) AS is_following
        FROM users u
        WHERE u.id <> $1
        ORDER BY u.followers DESC, u.created_at DESC
        LIMIT $2
        "#,
    )
    .bind(user_id)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    Ok(Json(ItemsResponse {
        items: rows
            .into_iter()
            .map(|r| DiscoverUserItem {
                id: r.id,
                name: r.display_name,
                handle: format!("@{}", r.username),
                is_following: r.is_following,
                follower_count: r.followers,
                score: r.followers,
                rank_source: "rust_popularity".to_string(),
            })
            .collect(),
    }))
}

pub async fn search(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<SearchQuery>,
) -> Result<Json<ItemsResponse<DiscoverUserItem>>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;
    let q = query.q.unwrap_or_default().trim().to_lowercase();
    let limit = query.limit.unwrap_or(30).clamp(1, 100);

    if q.is_empty() {
        return Ok(Json(ItemsResponse { items: vec![] }));
    }

    let like = format!("%{q}%");
    let rows = sqlx::query_as::<_, DiscoverRow>(
        r#"
        SELECT
          u.id,
          u.display_name,
          u.username::text AS username,
          u.followers,
          EXISTS (
            SELECT 1
            FROM user_follows f
            WHERE f.follower_id = $1 AND f.followee_id = u.id
          ) AS is_following
        FROM users u
        WHERE u.id <> $1
          AND (
            LOWER(u.display_name) LIKE $2 OR
            LOWER(u.username::text) LIKE $2 OR
            LOWER(u.email::text) LIKE $2
          )
        ORDER BY u.followers DESC, u.created_at DESC
        LIMIT $3
        "#,
    )
    .bind(user_id)
    .bind(like)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    Ok(Json(ItemsResponse {
        items: rows
            .into_iter()
            .map(|r| {
                let handle = format!("@{}", r.username);
                let mut score = r.followers;
                let name_l = r.display_name.to_lowercase();
                let handle_l = handle.to_lowercase();
                if name_l.starts_with(&q) {
                    score += 50;
                }
                if handle_l.starts_with(&format!("@{q}")) || handle_l.starts_with(&q) {
                    score += 40;
                }
                if name_l.contains(&q) {
                    score += 20;
                }
                if handle_l.contains(&q) {
                    score += 15;
                }
                DiscoverUserItem {
                    id: r.id,
                    name: r.display_name,
                    handle,
                    is_following: r.is_following,
                    follower_count: r.followers,
                    score,
                    rank_source: "rust_text+popularity".to_string(),
                }
            })
            .collect(),
    }))
}

#[derive(Debug, Serialize)]
pub struct SuccessResponse {
    pub success: bool,
}

pub async fn follow(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(target_user_id): Path<Uuid>,
) -> Result<Json<SuccessResponse>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;
    if user_id == target_user_id {
        return Err(ApiError::BadRequest("cannot follow yourself".to_string()));
    }

    let mut tx = state.db.begin().await.map_err(|_| ApiError::Internal)?;
    let inserted = sqlx::query(
        r#"
        INSERT INTO user_follows (follower_id, followee_id)
        VALUES ($1, $2)
        ON CONFLICT DO NOTHING
        "#,
    )
    .bind(user_id)
    .bind(target_user_id)
    .execute(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?
    .rows_affected();

    if inserted > 0 {
        sqlx::query("UPDATE users SET following = following + 1 WHERE id = $1")
            .bind(user_id)
            .execute(&mut *tx)
            .await
            .map_err(|_| ApiError::Internal)?;
        sqlx::query("UPDATE users SET followers = followers + 1 WHERE id = $1")
            .bind(target_user_id)
            .execute(&mut *tx)
            .await
            .map_err(|_| ApiError::Internal)?;
    }

    tx.commit().await.map_err(|_| ApiError::Internal)?;
    Ok(Json(SuccessResponse { success: true }))
}

pub async fn unfollow(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(target_user_id): Path<Uuid>,
) -> Result<Json<SuccessResponse>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;
    if user_id == target_user_id {
        return Err(ApiError::BadRequest("cannot unfollow yourself".to_string()));
    }

    let mut tx = state.db.begin().await.map_err(|_| ApiError::Internal)?;
    let deleted = sqlx::query(
        r#"
        DELETE FROM user_follows
        WHERE follower_id = $1 AND followee_id = $2
        "#,
    )
    .bind(user_id)
    .bind(target_user_id)
    .execute(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?
    .rows_affected();

    if deleted > 0 {
        sqlx::query("UPDATE users SET following = GREATEST(following - 1, 0) WHERE id = $1")
            .bind(user_id)
            .execute(&mut *tx)
            .await
            .map_err(|_| ApiError::Internal)?;
        sqlx::query("UPDATE users SET followers = GREATEST(followers - 1, 0) WHERE id = $1")
            .bind(target_user_id)
            .execute(&mut *tx)
            .await
            .map_err(|_| ApiError::Internal)?;
    }

    tx.commit().await.map_err(|_| ApiError::Internal)?;
    Ok(Json(SuccessResponse { success: true }))
}
