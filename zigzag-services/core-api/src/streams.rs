use crate::{auth::require_access_user_id, error::ApiError, state::AppState};
use axum::{
    extract::{Path, State},
    http::HeaderMap,
    Json,
};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::{types::Uuid, Postgres, Transaction};
use std::sync::Arc;
use validator::Validate;

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct StartStreamRequest {
    #[validate(length(min = 3, max = 120))]
    pub title: String,
    pub hunt_session_id: Option<Uuid>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamResponse {
    pub stream_id: Uuid,
    pub channel_id: String,
    pub title: String,
    pub is_live: bool,
    pub hunt_session_id: Option<Uuid>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamStatusResponse {
    pub stream_id: Uuid,
    pub user_id: Uuid,
    pub title: String,
    pub is_live: bool,
    pub hunt_session_id: Option<Uuid>,
    pub hunt_session_status: Option<String>,
    pub hunt_session_expires_at: Option<chrono::DateTime<chrono::Utc>>,
    pub clutch_window: bool,
}

#[derive(sqlx::FromRow)]
struct StreamRow {
    id: Uuid,
    channel_id: String,
    title: String,
    is_live: bool,
    hunt_session_id: Option<Uuid>,
}

#[derive(sqlx::FromRow)]
struct StreamStatusRow {
    stream_id: Uuid,
    user_id: Uuid,
    title: String,
    is_live: bool,
    hunt_session_id: Option<Uuid>,
    hunt_session_status: Option<String>,
    hunt_session_expires_at: Option<chrono::DateTime<chrono::Utc>>,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct FalseHintRequest {
    #[validate(length(min = 3, max = 240))]
    pub hint: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FalseHintResponse {
    pub stream_id: Uuid,
    pub paid_coins: i32,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct BountyPredictRequest {
    pub prediction: String,
    pub eta_seconds: Option<i32>,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct SpectatorGuessRequest {
    #[validate(length(min = 2, max = 180))]
    pub guess_text: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GenericAck {
    pub status: &'static str,
}

pub async fn start_stream(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<StartStreamRequest>,
) -> Result<Json<StreamResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let user_id = require_access_user_id(&state, &headers)?;

    let mut tx = state.db.begin().await.map_err(|_| ApiError::Internal)?;
    if let Some(session_id) = payload.hunt_session_id {
        let session = sqlx::query_as::<_, (Uuid, String, chrono::DateTime<chrono::Utc>)>(
            r#"
            SELECT user_id, status::text, expires_at
            FROM hunt_sessions
            WHERE id = $1
            "#,
        )
        .bind(session_id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|_| ApiError::Internal)?
        .ok_or(ApiError::NotFound("hunt session not found".to_string()))?;
        if session.0 != user_id {
            return Err(ApiError::Forbidden(
                "cannot attach stream to another user's session".to_string(),
            ));
        }
        if session.1 != "active" {
            return Err(ApiError::Conflict(
                "only active hunt sessions can be attached to a stream".to_string(),
            ));
        }
        if session.2 <= chrono::Utc::now() {
            return Err(ApiError::Conflict(
                "hunt session already expired".to_string(),
            ));
        }
    }

    let stream_id = Uuid::new_v4();
    let channel_id = format!("stream:{stream_id}");
    let row = sqlx::query_as::<_, StreamRow>(
        r#"
        INSERT INTO streams (id, user_id, title, is_live, viewer_count, like_count, channel_id, started_at, hunt_session_id)
        VALUES ($1, $2, $3, TRUE, 0, 0, $4, NOW(), $5)
        RETURNING id, channel_id, title, is_live, hunt_session_id
        "#,
    )
    .bind(stream_id)
    .bind(user_id)
    .bind(payload.title.trim())
    .bind(&channel_id)
    .bind(payload.hunt_session_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    tx.commit().await.map_err(|_| ApiError::Internal)?;

    publish_room_event(
        &state,
        row.id,
        user_id,
        "stream_started",
        json!({
            "title": row.title,
            "channelId": row.channel_id,
            "huntSessionId": row.hunt_session_id
        }),
    )
    .await;

    Ok(Json(StreamResponse {
        stream_id: row.id,
        channel_id: row.channel_id,
        title: row.title,
        is_live: row.is_live,
        hunt_session_id: row.hunt_session_id,
    }))
}

pub async fn stream_status(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(stream_id): Path<Uuid>,
) -> Result<Json<StreamStatusResponse>, ApiError> {
    let _viewer_id = require_access_user_id(&state, &headers)?;

    let row = sqlx::query_as::<_, StreamStatusRow>(
        r#"
        SELECT
          s.id AS stream_id,
          s.user_id,
          s.title,
          s.is_live,
          s.hunt_session_id,
          hs.status::text AS hunt_session_status,
          hs.expires_at AS hunt_session_expires_at
        FROM streams s
        LEFT JOIN hunt_sessions hs ON hs.id = s.hunt_session_id
        WHERE s.id = $1
        "#,
    )
    .bind(stream_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::NotFound("stream not found".to_string()))?;

    let clutch_window = row.is_live
        && row
            .hunt_session_status
            .as_deref()
            .map(|s| s == "active")
            .unwrap_or(false)
        && row
            .hunt_session_expires_at
            .map(|expires| {
                let now = chrono::Utc::now();
                expires > now
                    && expires
                        <= now + chrono::Duration::seconds(state.config.clutch_threshold_secs as i64)
            })
            .unwrap_or(false);

    Ok(Json(StreamStatusResponse {
        stream_id: row.stream_id,
        user_id: row.user_id,
        title: row.title,
        is_live: row.is_live,
        hunt_session_id: row.hunt_session_id,
        hunt_session_status: row.hunt_session_status,
        hunt_session_expires_at: row.hunt_session_expires_at,
        clutch_window,
    }))
}

pub async fn end_stream(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(stream_id): Path<Uuid>,
) -> Result<Json<GenericAck>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;

    let updated = sqlx::query_scalar::<_, Uuid>(
        r#"
        UPDATE streams
        SET is_live = FALSE, ended_at = NOW()
        WHERE id = $1 AND user_id = $2 AND is_live = TRUE
        RETURNING id
        "#,
    )
    .bind(stream_id)
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    if updated.is_none() {
        return Err(ApiError::NotFound("live stream not found".to_string()));
    }

    publish_room_event(
        &state,
        stream_id,
        user_id,
        "stream_ended",
        json!({}),
    )
    .await;

    Ok(Json(GenericAck { status: "ended" }))
}

pub async fn send_false_hint(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(stream_id): Path<Uuid>,
    Json(payload): Json<FalseHintRequest>,
) -> Result<Json<FalseHintResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let viewer_id = require_access_user_id(&state, &headers)?;

    let mut tx = state.db.begin().await.map_err(|_| ApiError::Internal)?;
    let stream_owner = load_stream_owner_for_update(&mut tx, stream_id).await?;
    if stream_owner == viewer_id {
        return Err(ApiError::BadRequest(
            "stream owner cannot send false hint to own stream".to_string(),
        ));
    }

    let cost = state.config.false_hint_coin_cost.max(1);
    let viewer_balance = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT coin_balance
        FROM users
        WHERE id = $1
        FOR UPDATE
        "#,
    )
    .bind(viewer_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    if viewer_balance < cost as i64 {
        return Err(ApiError::Conflict("insufficient coins".to_string()));
    }

    sqlx::query("UPDATE users SET coin_balance = coin_balance - $2 WHERE id = $1")
        .bind(viewer_id)
        .bind(cost as i64)
        .execute(&mut *tx)
        .await
        .map_err(|_| ApiError::Internal)?;

    sqlx::query("UPDATE users SET coin_balance = coin_balance + $2 WHERE id = $1")
        .bind(stream_owner)
        .bind(cost as i64)
        .execute(&mut *tx)
        .await
        .map_err(|_| ApiError::Internal)?;

    sqlx::query(
        r#"
        INSERT INTO live_hunt_events (stream_id, actor_user_id, event_type, payload)
        VALUES ($1, $2, 'false_hint', $3)
        "#,
    )
    .bind(stream_id)
    .bind(viewer_id)
    .bind(json!({ "hint": payload.hint.trim(), "cost": cost }))
    .execute(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    tx.commit().await.map_err(|_| ApiError::Internal)?;

    publish_room_event(
        &state,
        stream_id,
        viewer_id,
        "false_hint",
        json!({
            "hint": payload.hint.trim(),
            "cost": cost
        }),
    )
    .await;

    Ok(Json(FalseHintResponse {
        stream_id,
        paid_coins: cost,
    }))
}

pub async fn bounty_predict(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(stream_id): Path<Uuid>,
    Json(payload): Json<BountyPredictRequest>,
) -> Result<Json<GenericAck>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let viewer_id = require_access_user_id(&state, &headers)?;

    let prediction = payload.prediction.to_lowercase();
    if prediction != "success" && prediction != "fail" {
        return Err(ApiError::BadRequest(
            "prediction must be success|fail".to_string(),
        ));
    }

    sqlx::query(
        r#"
        INSERT INTO stream_bounty_predictions (stream_id, user_id, prediction, eta_seconds)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (stream_id, user_id)
        DO UPDATE SET prediction = EXCLUDED.prediction, eta_seconds = EXCLUDED.eta_seconds
        "#,
    )
    .bind(stream_id)
    .bind(viewer_id)
    .bind(prediction.as_str())
    .bind(payload.eta_seconds)
    .execute(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    publish_room_event(
        &state,
        stream_id,
        viewer_id,
        "bounty_prediction",
        json!({ "prediction": prediction, "etaSeconds": payload.eta_seconds }),
    )
    .await;

    Ok(Json(GenericAck {
        status: "prediction_saved",
    }))
}

pub async fn spectator_guess(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(stream_id): Path<Uuid>,
    Json(payload): Json<SpectatorGuessRequest>,
) -> Result<Json<GenericAck>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let viewer_id = require_access_user_id(&state, &headers)?;

    let guess_id = sqlx::query_scalar::<_, Uuid>(
        r#"
        INSERT INTO spectator_guesses (stream_id, user_id, guess_text)
        VALUES ($1, $2, $3)
        RETURNING id
        "#,
    )
    .bind(stream_id)
    .bind(viewer_id)
    .bind(payload.guess_text.trim())
    .fetch_one(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    publish_room_event(
        &state,
        stream_id,
        viewer_id,
        "spectator_guess",
        json!({
          "guessId": guess_id,
          "guessText": payload.guess_text.trim()
        }),
    )
    .await;

    Ok(Json(GenericAck {
        status: "guess_recorded",
    }))
}

#[derive(sqlx::FromRow)]
struct ClutchCandidate {
    stream_id: Uuid,
    user_id: Uuid,
    session_expires_at: chrono::DateTime<chrono::Utc>,
}

pub async fn emit_clutch_candidates(state: &Arc<AppState>) -> anyhow::Result<()> {
    let rows = sqlx::query_as::<_, ClutchCandidate>(
        r#"
        SELECT s.id AS stream_id, s.user_id, hs.expires_at AS session_expires_at
        FROM streams s
        JOIN hunt_sessions hs ON hs.id = s.hunt_session_id
        WHERE s.is_live = TRUE
          AND hs.status = 'active'
          AND hs.expires_at > NOW()
          AND hs.expires_at <= NOW() + ($1::text || ' seconds')::interval
        "#,
    )
    .bind(state.config.clutch_threshold_secs)
    .fetch_all(&state.db)
    .await?;

    for row in rows {
        publish_room_event(
            state,
            row.stream_id,
            row.user_id,
            "clutch_window",
            json!({
              "expiresAt": row.session_expires_at
            }),
        )
        .await;
    }
    Ok(())
}

async fn publish_room_event(
    state: &Arc<AppState>,
    stream_id: Uuid,
    from_user_id: Uuid,
    event_type: &str,
    payload: serde_json::Value,
) {
    let envelope = json!({
      "instanceId": "core-api",
      "serverMessage": {
        "kind": "roomEvent",
        "roomId": stream_id,
        "fromUserId": from_user_id,
        "eventType": event_type,
        "payload": payload,
        "sentAtUnix": Utc::now().timestamp()
      },
      "targetUserId": serde_json::Value::Null
    });
    let channel = format!("realtime:room:{stream_id}");
    let _ = state.publish_json(&channel, &envelope).await;
}

async fn load_stream_owner_for_update(
    tx: &mut Transaction<'_, Postgres>,
    stream_id: Uuid,
) -> Result<Uuid, ApiError> {
    sqlx::query_scalar::<_, Uuid>(
        r#"
        SELECT user_id
        FROM streams
        WHERE id = $1 AND is_live = TRUE
        FOR UPDATE
        "#,
    )
    .bind(stream_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::NotFound("live stream not found".to_string()))
}
