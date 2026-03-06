use crate::{
    ai_queue::enqueue_submission_for_ai,
    anti_cheat::{evaluate_submission, next_trust_score, AntiCheatInput, AntiCheatSignals},
    auth::require_access_user_id,
    error::ApiError,
    gps::{verify_submission, GpsPing, GpsVerificationInput},
    state::AppState,
};
use axum::{
    extract::{Path, State},
    http::HeaderMap,
    Json,
};
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{types::Uuid, Postgres, Transaction};
use std::sync::Arc;
use validator::Validate;

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct StartSessionRequest {
    pub challenge_id: Uuid,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct SessionResponse {
    pub id: Uuid,
    pub challenge_id: Uuid,
    pub started_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
    pub status: String,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct SessionStatusResponse {
    pub id: Uuid,
    pub challenge_id: Uuid,
    pub started_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
    pub status: String,
    pub submission_id: Option<Uuid>,
}

#[derive(sqlx::FromRow)]
struct StartChallengeRow {
    id: Uuid,
    time_limit_secs: i32,
    expires_at: DateTime<Utc>,
}

#[derive(sqlx::FromRow)]
struct SessionChallengeRow {
    session_id: Uuid,
    user_id: Uuid,
    challenge_id: Uuid,
    started_at: DateTime<Utc>,
    session_expires_at: DateTime<Utc>,
    status: String,
    target_lat: f64,
    target_lng: f64,
    accept_radius_m: f64,
    point_reward: i32,
    bonus_per_min_early: i32,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct SubmitSessionRequest {
    #[validate(url)]
    pub media_url: String,
    pub submitted_lat: f64,
    pub submitted_lng: f64,
    pub accuracy_m: f64,
    pub motion_confidence: Option<f64>,
    pub previous_ping: Option<PreviousPingInput>,
    pub anti_cheat: Option<AntiCheatSignals>,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct PreviousPingInput {
    pub lat: f64,
    pub lng: f64,
    pub recorded_at: DateTime<Utc>,
    pub accuracy_m: f64,
    pub motion_confidence: Option<f64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmitSessionResponse {
    pub session_id: Uuid,
    pub submission_id: Uuid,
    pub accepted: bool,
    pub verification: String,
    pub status: String,
    pub points_awarded: i32,
    pub distance_m: f64,
    pub estimated_speed_kmh: Option<f64>,
    pub anti_cheat_risk_score: i32,
    pub trust_score: i32,
    pub ai_queued: bool,
    pub flags: Vec<String>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct SubmissionStatusResponse {
    pub id: Uuid,
    pub session_id: Uuid,
    pub challenge_id: Uuid,
    pub verification: String,
    pub points_awarded: i32,
    pub ai_confidence: Option<f64>,
    pub submitted_at: DateTime<Utc>,
}

pub async fn start_session(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<StartSessionRequest>,
) -> Result<Json<SessionResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    let user_id = require_access_user_id(&state, &headers)?;

    let mut tx = state.db.begin().await.map_err(|_| ApiError::Internal)?;

    let challenge = sqlx::query_as::<_, StartChallengeRow>(
        r#"
        SELECT id, time_limit_secs, expires_at
        FROM challenges
        WHERE id = $1
          AND is_active = TRUE
          AND starts_at <= NOW()
          AND expires_at > NOW()
        "#,
    )
    .bind(payload.challenge_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::NotFound("challenge not active or not found".to_string()))?;

    let existing = sqlx::query_scalar::<_, Uuid>(
        r#"
        SELECT id
        FROM hunt_sessions
        WHERE user_id = $1
          AND challenge_id = $2
          AND status = 'active'
          AND expires_at > NOW()
        LIMIT 1
        "#,
    )
    .bind(user_id)
    .bind(challenge.id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    if existing.is_some() {
        return Err(ApiError::Conflict(
            "an active session already exists for this challenge".to_string(),
        ));
    }

    let started_at = Utc::now();
    let session_expires = started_at + Duration::seconds(challenge.time_limit_secs as i64);
    let expires_at = if session_expires > challenge.expires_at {
        challenge.expires_at
    } else {
        session_expires
    };

    let created = sqlx::query_as::<_, SessionResponse>(
        r#"
        INSERT INTO hunt_sessions (user_id, challenge_id, started_at, expires_at, status)
        VALUES ($1, $2, $3, $4, 'active'::hunt_session_status)
        RETURNING id, challenge_id, started_at, expires_at, status::text AS status
        "#,
    )
    .bind(user_id)
    .bind(challenge.id)
    .bind(started_at)
    .bind(expires_at)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    tx.commit().await.map_err(|_| ApiError::Internal)?;
    Ok(Json(created))
}

pub async fn get_session_status(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(session_id): Path<Uuid>,
) -> Result<Json<SessionStatusResponse>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;

    let row = sqlx::query_as::<_, SessionStatusResponse>(
        r#"
        SELECT
          id,
          challenge_id,
          started_at,
          expires_at,
          status::text AS status,
          submission_id
        FROM hunt_sessions
        WHERE id = $1
          AND user_id = $2
        "#,
    )
    .bind(session_id)
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::NotFound("session not found".to_string()))?;

    Ok(Json(row))
}

pub async fn get_submission_status(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(submission_id): Path<Uuid>,
) -> Result<Json<SubmissionStatusResponse>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;

    let row = sqlx::query_as::<_, SubmissionStatusResponse>(
        r#"
        SELECT
          id,
          session_id,
          challenge_id,
          verification::text AS verification,
          points_awarded,
          ai_confidence,
          submitted_at
        FROM submissions
        WHERE id = $1
          AND user_id = $2
        "#,
    )
    .bind(submission_id)
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::NotFound("submission not found".to_string()))?;

    Ok(Json(row))
}

pub async fn submit_session(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(session_id): Path<Uuid>,
    Json(payload): Json<SubmitSessionRequest>,
) -> Result<Json<SubmitSessionResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    if let Some(prev) = &payload.previous_ping {
        prev.validate()
            .map_err(|e| ApiError::BadRequest(e.to_string()))?;
    }
    let user_id = require_access_user_id(&state, &headers)?;

    let mut tx = state.db.begin().await.map_err(|_| ApiError::Internal)?;
    let session = load_session_for_submit(&mut tx, session_id).await?;

    if session.user_id != user_id {
        return Err(ApiError::Forbidden("session does not belong to user".to_string()));
    }
    if session.status != "active" {
        return Err(ApiError::Conflict("session is not active".to_string()));
    }

    let now = Utc::now();
    if now > session.session_expires_at {
        sqlx::query(
            r#"
            UPDATE hunt_sessions
            SET status = 'failed'::hunt_session_status, updated_at = NOW()
            WHERE id = $1
            "#,
        )
        .bind(session.session_id)
        .execute(&mut *tx)
        .await
        .map_err(|_| ApiError::Internal)?;
        tx.commit().await.map_err(|_| ApiError::Internal)?;
        return Err(ApiError::Conflict("session expired".to_string()));
    }

    let current_ping = GpsPing {
        lat: payload.submitted_lat,
        lng: payload.submitted_lng,
        recorded_at: now,
        accuracy_m: payload.accuracy_m,
        motion_confidence: payload.motion_confidence,
    };
    let prev_ping = payload.previous_ping.as_ref().map(|p| GpsPing {
        lat: p.lat,
        lng: p.lng,
        recorded_at: p.recorded_at,
        accuracy_m: p.accuracy_m,
        motion_confidence: p.motion_confidence,
    });

    let gps_result = verify_submission(&GpsVerificationInput::with_defaults(
        session.target_lat,
        session.target_lng,
        session.accept_radius_m,
        current_ping,
        prev_ping,
    ));

    let current_trust = sqlx::query_scalar::<_, i32>(
        r#"
        SELECT trust_score
        FROM social_trust_scores
        WHERE user_id = $1
        "#,
    )
    .bind(user_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?
    .unwrap_or(50);

    let anti_result = evaluate_submission(&AntiCheatInput {
        submitted_at: now,
        gps_result: gps_result.clone(),
        trust_score: current_trust,
        signals: payload.anti_cheat.clone().unwrap_or_default(),
    });
    let final_accepted = gps_result.accepted && anti_result.accepted;

    let time_taken_s = (now - session.started_at).num_seconds().max(0) as i32;
    let minutes_remaining = (session.session_expires_at - now).num_minutes().max(0) as i32;
    let points_awarded = if final_accepted {
        session.point_reward + minutes_remaining * session.bonus_per_min_early
    } else {
        0
    };

    let verification = if final_accepted {
        "pending"
    } else if anti_result.decision != "pass" {
        "flagged"
    } else {
        "rejected"
    };
    let next_status = if final_accepted {
        "submitted"
    } else {
        "failed"
    };

    let submission_id = sqlx::query_scalar::<_, Uuid>(
        r#"
        INSERT INTO submissions (
          session_id,
          user_id,
          challenge_id,
          media_url,
          submitted_lat,
          submitted_lng,
          distance_m,
          submitted_at,
          verification,
          ai_confidence,
          ai_labels,
          points_awarded,
          rank,
          time_taken_s
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8::verification_status, NULL, $9, $10, NULL, $11)
        RETURNING id
        "#,
    )
    .bind(session.session_id)
    .bind(user_id)
    .bind(session.challenge_id)
    .bind(payload.media_url.trim())
    .bind(payload.submitted_lat)
    .bind(payload.submitted_lng)
    .bind(gps_result.distance_to_target_m)
    .bind(verification)
    .bind(Vec::<String>::new())
    .bind(points_awarded)
    .bind(time_taken_s)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    let anti_signals = payload.anti_cheat.clone().unwrap_or_default();
    sqlx::query(
        r#"
        INSERT INTO anti_cheat_findings (
          submission_id, session_id, user_id, risk_score, decision, flags, signals
        )
        VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
        "#,
    )
    .bind(submission_id)
    .bind(session.session_id)
    .bind(user_id)
    .bind(anti_result.risk_score)
    .bind(&anti_result.decision)
    .bind(serde_json::to_value(&anti_result.flags).map_err(|_| ApiError::Internal)?)
    .bind(serde_json::to_value(&anti_signals).map_err(|_| ApiError::Internal)?)
    .execute(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    sqlx::query(
        r#"
        UPDATE hunt_sessions
        SET status = $2::hunt_session_status,
            submission_id = $3,
            updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(session.session_id)
    .bind(next_status)
    .bind(submission_id)
    .execute(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    if final_accepted {
        sqlx::query(
            r#"
            INSERT INTO hunt_profiles (user_id, total_points, hunts_attempted, updated_at)
            VALUES ($1, $2, 1, NOW())
            ON CONFLICT (user_id)
            DO UPDATE SET
              total_points = hunt_profiles.total_points + EXCLUDED.total_points,
              hunts_attempted = hunt_profiles.hunts_attempted + 1,
              updated_at = NOW()
            "#,
        )
        .bind(user_id)
        .bind(points_awarded as i64)
        .execute(&mut *tx)
        .await
        .map_err(|_| ApiError::Internal)?;
    } else {
        sqlx::query(
            r#"
            INSERT INTO hunt_profiles (user_id, total_points, hunts_attempted, updated_at)
            VALUES ($1, 0, 1, NOW())
            ON CONFLICT (user_id)
            DO UPDATE SET
              hunts_attempted = hunt_profiles.hunts_attempted + 1,
              updated_at = NOW()
            "#,
        )
        .bind(user_id)
        .execute(&mut *tx)
        .await
        .map_err(|_| ApiError::Internal)?;
    }

    let next_trust = next_trust_score(current_trust, final_accepted, &anti_result.decision);
    let verified_inc = if final_accepted { 1 } else { 0 };
    let flagged_inc = if anti_result.decision == "pass" { 0 } else { 1 };
    sqlx::query(
        r#"
        INSERT INTO social_trust_scores (user_id, trust_score, verified_submissions, flagged_submissions)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (user_id)
        DO UPDATE SET
          trust_score = $2,
          verified_submissions = social_trust_scores.verified_submissions + $3,
          flagged_submissions = social_trust_scores.flagged_submissions + $4,
          updated_at = NOW()
        "#,
    )
    .bind(user_id)
    .bind(next_trust)
    .bind(verified_inc)
    .bind(flagged_inc)
    .execute(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    tx.commit().await.map_err(|_| ApiError::Internal)?;

    let mut flags = gps_result.flags;
    flags.extend(anti_result.flags);
    let mut ai_queued = false;
    if final_accepted {
        match enqueue_submission_for_ai(
            &state,
            submission_id,
            session.session_id,
            user_id,
            session.challenge_id,
        )
        .await
        {
            Ok(()) => {
                ai_queued = true;
            }
            Err(err) => {
                tracing::warn!("failed to enqueue submission for ai verification: {err}");
                flags.push("ai_enqueue_failed".to_string());
            }
        }
    }

    Ok(Json(SubmitSessionResponse {
        session_id: session.session_id,
        submission_id,
        accepted: final_accepted,
        verification: verification.to_string(),
        status: next_status.to_string(),
        points_awarded,
        distance_m: gps_result.distance_to_target_m,
        estimated_speed_kmh: gps_result.estimated_speed_kmh,
        anti_cheat_risk_score: anti_result.risk_score,
        trust_score: next_trust,
        ai_queued,
        flags,
    }))
}

async fn load_session_for_submit(
    tx: &mut Transaction<'_, Postgres>,
    session_id: Uuid,
) -> Result<SessionChallengeRow, ApiError> {
    sqlx::query_as::<_, SessionChallengeRow>(
        r#"
        SELECT
          hs.id AS session_id,
          hs.user_id,
          hs.challenge_id,
          hs.started_at,
          hs.expires_at AS session_expires_at,
          hs.status::text AS status,
          c.target_lat,
          c.target_lng,
          c.accept_radius_m::float8 AS accept_radius_m,
          c.point_reward,
          c.bonus_per_min_early
        FROM hunt_sessions hs
        JOIN challenges c ON c.id = hs.challenge_id
        WHERE hs.id = $1
        FOR UPDATE
        "#,
    )
    .bind(session_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::NotFound("session not found".to_string()))
}
