use crate::{auth::require_access_user_id, error::ApiError, state::AppState};
use axum::{extract::State, http::HeaderMap, Json};
use chrono::Utc;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::types::Uuid;
use std::sync::Arc;
use validator::Validate;

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct RegisterDeviceRequest {
    #[validate(length(min = 20))]
    pub fcm_token: String,
    pub platform: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterDeviceResponse {
    pub status: &'static str,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct SendTestNotificationRequest {
    #[validate(length(min = 2, max = 120))]
    pub title: String,
    #[validate(length(min = 2, max = 500))]
    pub body: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SendNotificationResponse {
    pub notification_id: Uuid,
    pub in_app_sent: bool,
    pub push_sent_count: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationItem {
    pub id: Uuid,
    pub r#type: String,
    pub title: String,
    pub subtitle: String,
    pub created_at: String,
}

#[derive(Debug, Serialize)]
pub struct NotificationListResponse {
    pub items: Vec<NotificationItem>,
}

#[derive(sqlx::FromRow)]
struct NotificationRow {
    id: Uuid,
    kind: String,
    title: String,
    body: String,
    created_at: chrono::DateTime<chrono::Utc>,
}

pub async fn list_notifications(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<NotificationListResponse>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;

    let rows = sqlx::query_as::<_, NotificationRow>(
        r#"
        SELECT id, kind, title, body, created_at
        FROM notifications
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT 100
        "#,
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    Ok(Json(NotificationListResponse {
        items: rows
            .into_iter()
            .map(|r| NotificationItem {
                id: r.id,
                r#type: if r.kind == "follow" || r.kind == "message" {
                    r.kind
                } else {
                    "message".to_string()
                },
                title: r.title,
                subtitle: r.body,
                created_at: r.created_at.to_rfc3339(),
            })
            .collect(),
    }))
}

pub async fn register_device(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<RegisterDeviceRequest>,
) -> Result<Json<RegisterDeviceResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let user_id = require_access_user_id(&state, &headers)?;

    let platform = payload.platform.to_lowercase();
    if platform != "android" && platform != "ios" {
        return Err(ApiError::BadRequest(
            "platform must be 'android' or 'ios'".to_string(),
        ));
    }

    sqlx::query(
        r#"
        INSERT INTO user_devices (user_id, platform, fcm_token, is_active, last_seen_at)
        VALUES ($1, $2, $3, TRUE, NOW())
        ON CONFLICT (fcm_token)
        DO UPDATE SET
          user_id = EXCLUDED.user_id,
          platform = EXCLUDED.platform,
          is_active = TRUE,
          last_seen_at = NOW(),
          updated_at = NOW()
        "#,
    )
    .bind(user_id)
    .bind(platform)
    .bind(payload.fcm_token.trim())
    .execute(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    Ok(Json(RegisterDeviceResponse { status: "registered" }))
}

pub async fn send_test_notification(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<SendTestNotificationRequest>,
) -> Result<Json<SendNotificationResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let user_id = require_access_user_id(&state, &headers)?;

    let data = json!({
        "kind": "test_notification",
        "timestamp": Utc::now().timestamp()
    });
    let result = notify_user(
        &state,
        user_id,
        "test_notification",
        payload.title.trim(),
        payload.body.trim(),
        data,
    )
    .await?;

    Ok(Json(result))
}

pub async fn notify_user(
    state: &Arc<AppState>,
    user_id: Uuid,
    kind: &str,
    title: &str,
    body: &str,
    data: serde_json::Value,
) -> Result<SendNotificationResponse, ApiError> {
    let notification_id = sqlx::query_scalar::<_, Uuid>(
        r#"
        INSERT INTO notifications (user_id, kind, title, body, data, is_read)
        VALUES ($1, $2, $3, $4, $5, FALSE)
        RETURNING id
        "#,
    )
    .bind(user_id)
    .bind(kind)
    .bind(title)
    .bind(body)
    .bind(&data)
    .fetch_one(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let in_app_sent = publish_in_app(state, user_id, kind, title, body, data.clone()).await;
    let push_sent_count = if in_app_sent {
        0
    } else {
        send_fcm_push(state, user_id, title, body, data).await?
    };

    Ok(SendNotificationResponse {
        notification_id,
        in_app_sent,
        push_sent_count,
    })
}

async fn publish_in_app(
    state: &Arc<AppState>,
    user_id: Uuid,
    kind: &str,
    title: &str,
    body: &str,
    data: serde_json::Value,
) -> bool {
    let mut conn = state.redis.clone();
    let online_key = format!("realtime:online:user:{user_id}");
    let exists: Result<i64, _> = redis::cmd("EXISTS").arg(&online_key).query_async(&mut conn).await;
    if !matches!(exists, Ok(v) if v > 0) {
        return false;
    }

    let envelope = json!({
      "instanceId": "core-api",
      "targetUserId": user_id,
      "serverMessage": {
        "kind": "directEvent",
        "fromUserId": Uuid::nil(),
        "eventType": "notification",
        "payload": {
          "kind": kind,
          "title": title,
          "body": body,
          "data": data
        },
        "sentAtUnix": Utc::now().timestamp()
      }
    });

    state
        .publish_json("realtime:user:deliver", &envelope)
        .await
        .is_ok()
}

async fn send_fcm_push(
    state: &Arc<AppState>,
    user_id: Uuid,
    title: &str,
    body: &str,
    data: serde_json::Value,
) -> Result<usize, ApiError> {
    let Some(server_key) = state.config.fcm_server_key.clone() else {
        return Ok(0);
    };

    let tokens = sqlx::query_scalar::<_, String>(
        r#"
        SELECT fcm_token
        FROM user_devices
        WHERE user_id = $1 AND is_active = TRUE
        "#,
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    if tokens.is_empty() {
        return Ok(0);
    }

    let client = Client::new();
    let mut sent = 0usize;
    for token in tokens {
        let payload = json!({
            "to": token,
            "notification": {
                "title": title,
                "body": body
            },
            "data": data
        });

        let resp = client
            .post("https://fcm.googleapis.com/fcm/send")
            .header("Authorization", format!("key={server_key}"))
            .header("Content-Type", "application/json")
            .json(&payload)
            .send()
            .await;

        if matches!(resp, Ok(r) if r.status().is_success()) {
            sent += 1;
        }
    }

    Ok(sent)
}
