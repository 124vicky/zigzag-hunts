use crate::{auth::require_access_user_id, error::ApiError, state::AppState};
use aws_sdk_s3::presigning::PresigningConfig;
use axum::{extract::State, http::HeaderMap, Json};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use sqlx::types::Uuid;
use std::{collections::HashMap, sync::Arc, time::Duration};
use validator::Validate;

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct PresignUploadRequest {
    #[validate(length(min = 3, max = 120))]
    pub content_type: String,
    #[validate(length(min = 1, max = 10))]
    pub file_extension: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PresignUploadResponse {
    pub upload_url: String,
    pub method: &'static str,
    pub required_headers: HashMap<String, String>,
    pub object_key: String,
    pub media_url: String,
    pub expires_in_seconds: u64,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct CompleteUploadRequest {
    #[validate(length(min = 5))]
    pub object_key: String,
    pub byte_size: Option<i64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompleteUploadResponse {
    pub object_key: String,
    pub media_url: String,
    pub status: &'static str,
}

pub async fn presign_upload(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<PresignUploadRequest>,
) -> Result<Json<PresignUploadResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let user_id = require_access_user_id(&state, &headers)?;

    let ext = sanitize_extension(&payload.file_extension);
    if ext.is_empty() {
        return Err(ApiError::BadRequest("invalid file extension".to_string()));
    }
    let content_type = payload.content_type.trim().to_lowercase();
    if !content_type.contains('/') {
        return Err(ApiError::BadRequest("invalid content type".to_string()));
    }

    let object_key = format!("hunts/{user_id}/{}/upload.{ext}", Uuid::new_v4().simple());
    let media_url = format!(
        "{}/{}",
        state.r2.public_base_url.trim_end_matches('/'),
        object_key
    );

    let presign_cfg = PresigningConfig::expires_in(Duration::from_secs(
        state.config.upload_url_ttl_seconds,
    ))
    .map_err(|_| ApiError::Internal)?;

    let presigned = state
        .r2
        .client
        .put_object()
        .bucket(&state.r2.bucket)
        .key(&object_key)
        .content_type(content_type.clone())
        .presigned(presign_cfg)
        .await
        .map_err(|_| ApiError::Internal)?;

    sqlx::query(
        r#"
        INSERT INTO media_assets (user_id, object_key, media_url, mime_type, status)
        VALUES ($1, $2, $3, $4, 'pending')
        "#,
    )
    .bind(user_id)
    .bind(&object_key)
    .bind(&media_url)
    .bind(&content_type)
    .execute(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let mut required_headers = HashMap::new();
    for (k, v) in presigned.headers() {
        required_headers.insert(k.to_string(), v.to_string());
    }
    required_headers
        .entry("content-type".to_string())
        .or_insert(content_type);

    Ok(Json(PresignUploadResponse {
        upload_url: presigned.uri().to_string(),
        method: "PUT",
        required_headers,
        object_key,
        media_url,
        expires_in_seconds: state.config.upload_url_ttl_seconds,
    }))
}

pub async fn complete_upload(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<CompleteUploadRequest>,
) -> Result<Json<CompleteUploadResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let user_id = require_access_user_id(&state, &headers)?;

    let object_key = payload.object_key.trim();
    let updated = sqlx::query_as::<_, (String,)>(
        r#"
        UPDATE media_assets
        SET status = 'completed',
            byte_size = COALESCE($3, byte_size),
            completed_at = NOW()
        WHERE user_id = $1
          AND object_key = $2
        RETURNING media_url
        "#,
    )
    .bind(user_id)
    .bind(object_key)
    .bind(payload.byte_size)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let Some((media_url,)) = updated else {
        return Err(ApiError::NotFound("media upload intent not found".to_string()));
    };

    let event = serde_json::json!({
        "eventType": "media_upload_completed",
        "userId": user_id,
        "objectKey": object_key,
        "mediaUrl": media_url,
        "completedAt": Utc::now().timestamp(),
    });
    if let Err(err) = state.publish_json("core:events:media_upload", &event).await {
        tracing::warn!("failed to publish media upload event: {err}");
    }

    Ok(Json(CompleteUploadResponse {
        object_key: object_key.to_string(),
        media_url,
        status: "completed",
    }))
}

fn sanitize_extension(ext: &str) -> String {
    ext.trim_start_matches('.')
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect::<String>()
        .to_lowercase()
}
