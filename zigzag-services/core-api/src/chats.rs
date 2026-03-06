use crate::{auth::require_access_user_id, error::ApiError, state::AppState};
use axum::{
    extract::{Path, State},
    http::HeaderMap,
    Json,
};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::types::Uuid;
use std::sync::Arc;
use validator::Validate;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserListItem {
    pub id: Uuid,
    pub name: String,
    pub handle: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatThread {
    pub id: Uuid,
    pub user: UserListItem,
    pub preview: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessage {
    pub id: Uuid,
    pub body: String,
    pub created_at: String,
    pub sender: UserListItem,
}

#[derive(Debug, Serialize)]
pub struct ItemsResponse<T> {
    pub items: Vec<T>,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct CreateThreadRequest {
    pub user_id: Uuid,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct SendMessageRequest {
    #[validate(length(min = 1, max = 2000))]
    pub body: String,
}

#[derive(sqlx::FromRow)]
struct ThreadRow {
    id: Uuid,
    user_id: Uuid,
    user_name: String,
    user_username: String,
    preview: Option<String>,
    updated_at: chrono::DateTime<chrono::Utc>,
}

#[derive(sqlx::FromRow)]
struct MessageRow {
    id: Uuid,
    body: String,
    created_at: chrono::DateTime<chrono::Utc>,
    sender_id: Uuid,
    sender_name: String,
    sender_username: String,
}

pub async fn threads(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<ItemsResponse<ChatThread>>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;

    let rows = sqlx::query_as::<_, ThreadRow>(
        r#"
        SELECT
          t.id,
          u.id AS user_id,
          u.display_name AS user_name,
          u.username::text AS user_username,
          m.body AS preview,
          t.updated_at
        FROM chat_threads t
        JOIN users u
          ON u.id = CASE WHEN t.user_a_id = $1 THEN t.user_b_id ELSE t.user_a_id END
        LEFT JOIN LATERAL (
          SELECT body
          FROM messages
          WHERE thread_id = t.id
          ORDER BY created_at DESC
          LIMIT 1
        ) m ON TRUE
        WHERE t.user_a_id = $1 OR t.user_b_id = $1
        ORDER BY t.updated_at DESC
        "#,
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    Ok(Json(ItemsResponse {
        items: rows
            .into_iter()
            .map(|r| ChatThread {
                id: r.id,
                user: UserListItem {
                    id: r.user_id,
                    name: r.user_name,
                    handle: format!("@{}", r.user_username),
                },
                preview: r.preview.unwrap_or_else(|| "No messages yet".to_string()),
                updated_at: r.updated_at.to_rfc3339(),
            })
            .collect(),
    }))
}

pub async fn create_or_open_thread(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<CreateThreadRequest>,
) -> Result<Json<ChatThread>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let user_id = require_access_user_id(&state, &headers)?;
    let other_id = payload.user_id;
    if other_id == user_id {
        return Err(ApiError::BadRequest("cannot chat with yourself".to_string()));
    }

    let row = sqlx::query_as::<_, ThreadRow>(
        r#"
        INSERT INTO chat_threads (user_a_id, user_b_id)
        VALUES ($1, $2)
        ON CONFLICT ((LEAST(user_a_id, user_b_id)), (GREATEST(user_a_id, user_b_id)))
        DO UPDATE SET updated_at = NOW()
        RETURNING
          id,
          $2 AS user_id,
          ''::text AS user_name,
          ''::text AS user_username,
          NULL::text AS preview,
          updated_at
        "#,
    )
    .bind(user_id)
    .bind(other_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let user = sqlx::query_as::<_, (Uuid, String, String)>(
        "SELECT id, display_name, username::text FROM users WHERE id = $1",
    )
    .bind(other_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::NotFound("user not found".to_string()))?;

    Ok(Json(ChatThread {
        id: row.id,
        user: UserListItem {
            id: user.0,
            name: user.1,
            handle: format!("@{}", user.2),
        },
        preview: "No messages yet".to_string(),
        updated_at: row.updated_at.to_rfc3339(),
    }))
}

pub async fn messages(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(thread_id): Path<Uuid>,
) -> Result<Json<ItemsResponse<ChatMessage>>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;
    ensure_participant(&state, thread_id, user_id).await?;

    let rows = sqlx::query_as::<_, MessageRow>(
        r#"
        SELECT
          m.id,
          m.body,
          m.created_at,
          u.id AS sender_id,
          u.display_name AS sender_name,
          u.username::text AS sender_username
        FROM messages m
        JOIN users u ON u.id = m.sender_id
        WHERE m.thread_id = $1
        ORDER BY m.created_at ASC
        "#,
    )
    .bind(thread_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    Ok(Json(ItemsResponse {
        items: rows
            .into_iter()
            .map(|r| ChatMessage {
                id: r.id,
                body: r.body,
                created_at: r.created_at.to_rfc3339(),
                sender: UserListItem {
                    id: r.sender_id,
                    name: r.sender_name,
                    handle: format!("@{}", r.sender_username),
                },
            })
            .collect(),
    }))
}

pub async fn send_message(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(thread_id): Path<Uuid>,
    Json(payload): Json<SendMessageRequest>,
) -> Result<Json<ChatMessage>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let user_id = require_access_user_id(&state, &headers)?;
    ensure_participant(&state, thread_id, user_id).await?;

    let row = sqlx::query_as::<_, MessageRow>(
        r#"
        WITH inserted AS (
          INSERT INTO messages (thread_id, sender_id, body)
          VALUES ($1, $2, $3)
          RETURNING id, body, created_at, sender_id
        )
        SELECT
          i.id,
          i.body,
          i.created_at,
          u.id AS sender_id,
          u.display_name AS sender_name,
          u.username::text AS sender_username
        FROM inserted i
        JOIN users u ON u.id = i.sender_id
        "#,
    )
    .bind(thread_id)
    .bind(user_id)
    .bind(payload.body.trim())
    .fetch_one(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let _ = sqlx::query("UPDATE chat_threads SET updated_at = NOW() WHERE id = $1")
        .bind(thread_id)
        .execute(&state.db)
        .await;

    publish_thread_event(
        &state,
        thread_id,
        user_id,
        "chat_message",
        json!({
            "message": {
                "id": row.id,
                "body": row.body,
                "createdAt": row.created_at.to_rfc3339(),
                "sender": {
                    "id": row.sender_id,
                    "name": row.sender_name,
                    "handle": format!("@{}", row.sender_username),
                }
            }
        }),
    )
    .await;

    Ok(Json(ChatMessage {
        id: row.id,
        body: row.body,
        created_at: row.created_at.to_rfc3339(),
        sender: UserListItem {
            id: row.sender_id,
            name: row.sender_name,
            handle: format!("@{}", row.sender_username),
        },
    }))
}

async fn ensure_participant(
    state: &Arc<AppState>,
    thread_id: Uuid,
    user_id: Uuid,
) -> Result<(), ApiError> {
    let exists = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(1)
        FROM chat_threads
        WHERE id = $1 AND (user_a_id = $2 OR user_b_id = $2)
        "#,
    )
    .bind(thread_id)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    if exists == 0 {
        return Err(ApiError::NotFound("thread not found".to_string()));
    }
    Ok(())
}

async fn publish_thread_event(
    state: &Arc<AppState>,
    thread_id: Uuid,
    from_user_id: Uuid,
    event_type: &str,
    payload: serde_json::Value,
) {
    let envelope = json!({
      "instanceId": "core-api",
      "serverMessage": {
        "kind": "roomEvent",
        "roomId": thread_id,
        "fromUserId": from_user_id,
        "eventType": event_type,
        "payload": payload,
        "sentAtUnix": Utc::now().timestamp()
      },
      "targetUserId": serde_json::Value::Null
    });
    let channel = format!("realtime:room:{thread_id}");
    let _ = state.publish_json(&channel, &envelope).await;
}
