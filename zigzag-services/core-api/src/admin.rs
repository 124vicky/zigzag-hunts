use crate::{
    ai_queue::enqueue_submission_for_ai, error::ApiError, notifications::notify_user,
    state::AppState,
};
use axum::{
    extract::{Path, Query, State},
    http::HeaderMap,
    Json,
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::{types::Uuid, Postgres, Transaction};
use std::sync::Arc;
use validator::Validate;

#[derive(Debug, Deserialize)]
pub struct AdminListQuery {
    pub limit: Option<i64>,
    pub offset: Option<i64>,
    pub verification: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingSubmissionItem {
    pub submission_id: Uuid,
    pub session_id: Uuid,
    pub user_id: Uuid,
    pub challenge_id: Uuid,
    pub media_url: String,
    pub verification: String,
    pub risk_score: i32,
    pub decision: String,
    pub submitted_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Serialize)]
pub struct PendingSubmissionsResponse {
    pub items: Vec<PendingSubmissionItem>,
    pub limit: i64,
    pub offset: i64,
}

#[derive(sqlx::FromRow)]
struct PendingSubmissionRow {
    submission_id: Uuid,
    session_id: Uuid,
    user_id: Uuid,
    challenge_id: Uuid,
    media_url: String,
    verification: String,
    risk_score: i32,
    decision: String,
    submitted_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct AdminDecisionRequest {
    pub verification: String,
    pub points_awarded: Option<i32>,
    pub note: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminDecisionResponse {
    pub submission_id: Uuid,
    pub verification: String,
    pub points_awarded: i32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrustScoreResponse {
    pub user_id: Uuid,
    pub trust_score: i32,
    pub verified_submissions: i32,
    pub flagged_submissions: i32,
}

#[derive(sqlx::FromRow)]
struct TrustScoreRow {
    user_id: Uuid,
    trust_score: i32,
    verified_submissions: i32,
    flagged_submissions: i32,
}

#[derive(Debug, Deserialize)]
pub struct FindingsQuery {
    pub decision: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FindingItem {
    pub submission_id: Uuid,
    pub user_id: Uuid,
    pub decision: String,
    pub risk_score: i32,
    pub flags: serde_json::Value,
    pub created_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Serialize)]
pub struct FindingsResponse {
    pub items: Vec<FindingItem>,
    pub limit: i64,
    pub offset: i64,
}

#[derive(sqlx::FromRow)]
struct FindingRow {
    submission_id: Uuid,
    user_id: Uuid,
    decision: String,
    risk_score: i32,
    flags: serde_json::Value,
    created_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RequeueAiResponse {
    pub submission_id: Uuid,
    pub status: &'static str,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct RequeueBatchRequest {
    pub verification: Option<String>,
    pub limit: Option<i64>,
    pub since_minutes: Option<i64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RequeueBatchResponse {
    pub queued_count: usize,
    pub submission_ids: Vec<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct AdminAuditQuery {
    pub action: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminAuditItem {
    pub id: i64,
    pub actor: String,
    pub action: String,
    pub target_type: String,
    pub target_id: Option<Uuid>,
    pub details: serde_json::Value,
    pub created_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminAuditResponse {
    pub items: Vec<AdminAuditItem>,
    pub limit: i64,
    pub offset: i64,
}

#[derive(sqlx::FromRow)]
struct AdminAuditRow {
    id: i64,
    actor: String,
    action: String,
    target_type: String,
    target_id: Option<Uuid>,
    details: serde_json::Value,
    created_at: chrono::DateTime<chrono::Utc>,
}

pub async fn list_pending_submissions(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<AdminListQuery>,
) -> Result<Json<PendingSubmissionsResponse>, ApiError> {
    require_admin(&state, &headers)?;
    let _actor = admin_actor(&headers);
    let limit = query.limit.unwrap_or(50).clamp(1, 200);
    let offset = query.offset.unwrap_or(0).max(0);
    let verification = query
        .verification
        .map(|v| v.to_lowercase())
        .unwrap_or_else(|| "pending_or_flagged".to_string());

    if verification != "pending_or_flagged" && verification != "pending" && verification != "flagged" {
        return Err(ApiError::BadRequest(
            "verification must be pending_or_flagged|pending|flagged".to_string(),
        ));
    }

    let rows = if verification == "pending_or_flagged" {
        sqlx::query_as::<_, PendingSubmissionRow>(
            r#"
            SELECT
              s.id AS submission_id,
              s.session_id,
              s.user_id,
              s.challenge_id,
              s.media_url,
              s.verification::text AS verification,
              ac.risk_score,
              ac.decision,
              s.submitted_at
            FROM submissions s
            JOIN anti_cheat_findings ac ON ac.submission_id = s.id
            WHERE s.verification IN ('pending', 'flagged')
            ORDER BY s.submitted_at ASC
            LIMIT $1
            OFFSET $2
            "#,
        )
        .bind(limit)
        .bind(offset)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, PendingSubmissionRow>(
            r#"
            SELECT
              s.id AS submission_id,
              s.session_id,
              s.user_id,
              s.challenge_id,
              s.media_url,
              s.verification::text AS verification,
              ac.risk_score,
              ac.decision,
              s.submitted_at
            FROM submissions s
            JOIN anti_cheat_findings ac ON ac.submission_id = s.id
            WHERE s.verification::text = $1
            ORDER BY s.submitted_at ASC
            LIMIT $2
            OFFSET $3
            "#,
        )
        .bind(&verification)
        .bind(limit)
        .bind(offset)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| ApiError::Internal)?;

    let items = rows
        .into_iter()
        .map(|r| PendingSubmissionItem {
            submission_id: r.submission_id,
            session_id: r.session_id,
            user_id: r.user_id,
            challenge_id: r.challenge_id,
            media_url: r.media_url,
            verification: r.verification,
            risk_score: r.risk_score,
            decision: r.decision,
            submitted_at: r.submitted_at,
        })
        .collect();

    Ok(Json(PendingSubmissionsResponse {
        items,
        limit,
        offset,
    }))
}

pub async fn moderate_submission(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(submission_id): Path<Uuid>,
    Json(payload): Json<AdminDecisionRequest>,
) -> Result<Json<AdminDecisionResponse>, ApiError> {
    require_admin(&state, &headers)?;
    let actor = admin_actor(&headers);
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;

    let verification = payload.verification.to_lowercase();
    if verification != "verified" && verification != "rejected" && verification != "flagged" {
        return Err(ApiError::BadRequest(
            "verification must be verified|rejected|flagged".to_string(),
        ));
    }

    let mut tx = state.db.begin().await.map_err(|_| ApiError::Internal)?;
    let row = load_submission_for_moderation(&mut tx, submission_id).await?;

    let final_points = if verification == "verified" {
        payload.points_awarded.unwrap_or(row.points_awarded).max(0)
    } else {
        0
    };

    sqlx::query(
        r#"
        UPDATE submissions
        SET verification = $2::verification_status,
            points_awarded = $3
        WHERE id = $1
        "#,
    )
    .bind(submission_id)
    .bind(&verification)
    .bind(final_points)
    .execute(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    if verification == "verified" {
        let delta = final_points - row.points_awarded;
        if delta != 0 {
            sqlx::query(
                r#"
                INSERT INTO hunt_profiles (user_id, total_points, hunts_attempted, updated_at)
                VALUES ($1, $2, 0, NOW())
                ON CONFLICT (user_id)
                DO UPDATE SET
                  total_points = hunt_profiles.total_points + EXCLUDED.total_points,
                  updated_at = NOW()
                "#,
            )
            .bind(row.user_id)
            .bind(delta as i64)
            .execute(&mut *tx)
            .await
            .map_err(|_| ApiError::Internal)?;
        }
    } else if row.points_awarded > 0 {
        sqlx::query(
            r#"
            INSERT INTO hunt_profiles (user_id, total_points, hunts_attempted, updated_at)
            VALUES ($1, $2, 0, NOW())
            ON CONFLICT (user_id)
            DO UPDATE SET
              total_points = GREATEST(0, hunt_profiles.total_points + EXCLUDED.total_points),
              updated_at = NOW()
            "#,
        )
        .bind(row.user_id)
        .bind(-(row.points_awarded as i64))
        .execute(&mut *tx)
        .await
        .map_err(|_| ApiError::Internal)?;
    }

    let trust_target = if verification == "verified" { 2 } else { -6 };
    sqlx::query(
        r#"
        INSERT INTO social_trust_scores (user_id, trust_score, verified_submissions, flagged_submissions)
        VALUES ($1, LEAST(100, GREATEST(0, 50 + $2)), CASE WHEN $2 > 0 THEN 1 ELSE 0 END, CASE WHEN $2 > 0 THEN 0 ELSE 1 END)
        ON CONFLICT (user_id)
        DO UPDATE SET
          trust_score = LEAST(100, GREATEST(0, social_trust_scores.trust_score + $2)),
          verified_submissions = social_trust_scores.verified_submissions + CASE WHEN $2 > 0 THEN 1 ELSE 0 END,
          flagged_submissions = social_trust_scores.flagged_submissions + CASE WHEN $2 > 0 THEN 0 ELSE 1 END,
          updated_at = NOW()
        "#,
    )
    .bind(row.user_id)
    .bind(trust_target)
    .execute(&mut *tx)
    .await
    .map_err(|_| ApiError::Internal)?;

    tx.commit().await.map_err(|_| ApiError::Internal)?;

    let note = payload.note.unwrap_or_else(|| "moderated by admin".to_string());
    let _ = notify_user(
        &state,
        row.user_id,
        "submission_moderated",
        "Submission review complete",
        &format!("Result: {verification}. {note}"),
        json!({
          "submissionId": submission_id,
          "verification": verification,
          "pointsAwarded": final_points
        }),
    )
    .await;

    let _ = log_admin_action(
        &state,
        &actor,
        "moderate_submission",
        "submission",
        Some(submission_id),
        json!({
          "verification": verification,
          "pointsAwarded": final_points
        }),
    )
    .await;

    Ok(Json(AdminDecisionResponse {
        submission_id,
        verification,
        points_awarded: final_points,
    }))
}

pub async fn get_user_trust(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(user_id): Path<Uuid>,
) -> Result<Json<TrustScoreResponse>, ApiError> {
    require_admin(&state, &headers)?;
    let row = sqlx::query_as::<_, TrustScoreRow>(
        r#"
        SELECT user_id, trust_score, verified_submissions, flagged_submissions
        FROM social_trust_scores
        WHERE user_id = $1
        "#,
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?
    .unwrap_or(TrustScoreRow {
        user_id,
        trust_score: 50,
        verified_submissions: 0,
        flagged_submissions: 0,
    });

    Ok(Json(TrustScoreResponse {
        user_id: row.user_id,
        trust_score: row.trust_score,
        verified_submissions: row.verified_submissions,
        flagged_submissions: row.flagged_submissions,
    }))
}

pub async fn list_findings(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<FindingsQuery>,
) -> Result<Json<FindingsResponse>, ApiError> {
    require_admin(&state, &headers)?;
    let limit = query.limit.unwrap_or(100).clamp(1, 500);
    let offset = query.offset.unwrap_or(0).max(0);
    let decision = query.decision.map(|d| d.to_lowercase());

    let rows = if let Some(decision) = decision {
        sqlx::query_as::<_, FindingRow>(
            r#"
            SELECT submission_id, user_id, decision, risk_score, flags, created_at
            FROM anti_cheat_findings
            WHERE decision = $1
            ORDER BY created_at DESC
            LIMIT $2
            OFFSET $3
            "#,
        )
        .bind(decision)
        .bind(limit)
        .bind(offset)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, FindingRow>(
            r#"
            SELECT submission_id, user_id, decision, risk_score, flags, created_at
            FROM anti_cheat_findings
            ORDER BY created_at DESC
            LIMIT $1
            OFFSET $2
            "#,
        )
        .bind(limit)
        .bind(offset)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| ApiError::Internal)?;

    let items = rows
        .into_iter()
        .map(|r| FindingItem {
            submission_id: r.submission_id,
            user_id: r.user_id,
            decision: r.decision,
            risk_score: r.risk_score,
            flags: r.flags,
            created_at: r.created_at,
        })
        .collect();

    Ok(Json(FindingsResponse {
        items,
        limit,
        offset,
    }))
}

pub async fn requeue_ai_verification(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(submission_id): Path<Uuid>,
) -> Result<Json<RequeueAiResponse>, ApiError> {
    require_admin(&state, &headers)?;
    let actor = admin_actor(&headers);

    let row = sqlx::query_as::<_, RequeueAiRow>(
        r#"
        UPDATE submissions
        SET verification = 'pending'::verification_status
        WHERE id = $1
          AND verification <> 'verified'::verification_status
        RETURNING id AS submission_id, session_id, user_id, challenge_id
        "#,
    )
    .bind(submission_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let Some(row) = row else {
        let existing = sqlx::query_scalar::<_, String>(
            "SELECT verification::text FROM submissions WHERE id = $1",
        )
        .bind(submission_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| ApiError::Internal)?;

        return match existing {
            Some(v) if v == "verified" => Err(ApiError::Conflict(
                "cannot requeue a verified submission".to_string(),
            )),
            Some(_) => Err(ApiError::Internal),
            None => Err(ApiError::NotFound("submission not found".to_string())),
        };
    };

    enqueue_submission_for_ai(
        &state,
        row.submission_id,
        row.session_id,
        row.user_id,
        row.challenge_id,
    )
    .await
    .map_err(|_| ApiError::Internal)?;

    let _ = log_admin_action(
        &state,
        &actor,
        "requeue_ai_submission",
        "submission",
        Some(row.submission_id),
        json!({}),
    )
    .await;

    Ok(Json(RequeueAiResponse {
        submission_id: row.submission_id,
        status: "queued",
    }))
}

pub async fn requeue_ai_verification_batch(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<RequeueBatchRequest>,
) -> Result<Json<RequeueBatchResponse>, ApiError> {
    require_admin(&state, &headers)?;
    let actor = admin_actor(&headers);
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;

    let verification = payload
        .verification
        .unwrap_or_else(|| "rejected".to_string())
        .to_lowercase();
    if verification != "rejected" && verification != "flagged" && verification != "pending" {
        return Err(ApiError::BadRequest(
            "verification must be rejected|flagged|pending".to_string(),
        ));
    }

    let limit = payload.limit.unwrap_or(100).clamp(1, 500);
    let since_minutes = payload.since_minutes.unwrap_or(1_440).clamp(1, 100_800);

    let rows = sqlx::query_as::<_, RequeueAiRow>(
        r#"
        WITH picked AS (
          SELECT id, session_id, user_id, challenge_id
          FROM submissions
          WHERE verification::text = $1
            AND submitted_at >= NOW() - ($2::text || ' minutes')::interval
          ORDER BY submitted_at DESC
          LIMIT $3
        )
        UPDATE submissions s
        SET verification = 'pending'::verification_status
        FROM picked p
        WHERE s.id = p.id
        RETURNING s.id AS submission_id, s.session_id, s.user_id, s.challenge_id
        "#,
    )
    .bind(&verification)
    .bind(since_minutes)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let mut queued_ids = Vec::<Uuid>::with_capacity(rows.len());
    for row in rows {
        enqueue_submission_for_ai(
            &state,
            row.submission_id,
            row.session_id,
            row.user_id,
            row.challenge_id,
        )
        .await
        .map_err(|_| ApiError::Internal)?;
        queued_ids.push(row.submission_id);
    }

    let _ = log_admin_action(
        &state,
        &actor,
        "requeue_ai_batch",
        "submission_batch",
        None,
        json!({
          "verification": verification,
          "sinceMinutes": since_minutes,
          "queuedCount": queued_ids.len(),
          "submissionIds": queued_ids
        }),
    )
    .await;

    Ok(Json(RequeueBatchResponse {
        queued_count: queued_ids.len(),
        submission_ids: queued_ids,
    }))
}

pub async fn list_admin_audit_logs(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<AdminAuditQuery>,
) -> Result<Json<AdminAuditResponse>, ApiError> {
    require_admin(&state, &headers)?;
    let limit = query.limit.unwrap_or(100).clamp(1, 500);
    let offset = query.offset.unwrap_or(0).max(0);
    let action = query.action.map(|v| v.to_lowercase());

    let rows = if let Some(action) = action {
        sqlx::query_as::<_, AdminAuditRow>(
            r#"
            SELECT id, actor, action, target_type, target_id, details, created_at
            FROM admin_audit_logs
            WHERE action = $1
            ORDER BY created_at DESC
            LIMIT $2
            OFFSET $3
            "#,
        )
        .bind(action)
        .bind(limit)
        .bind(offset)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, AdminAuditRow>(
            r#"
            SELECT id, actor, action, target_type, target_id, details, created_at
            FROM admin_audit_logs
            ORDER BY created_at DESC
            LIMIT $1
            OFFSET $2
            "#,
        )
        .bind(limit)
        .bind(offset)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| ApiError::Internal)?;

    let items = rows
        .into_iter()
        .map(|row| AdminAuditItem {
            id: row.id,
            actor: row.actor,
            action: row.action,
            target_type: row.target_type,
            target_id: row.target_id,
            details: row.details,
            created_at: row.created_at,
        })
        .collect();

    Ok(Json(AdminAuditResponse {
        items,
        limit,
        offset,
    }))
}

#[derive(sqlx::FromRow)]
struct ModerationRow {
    user_id: Uuid,
    points_awarded: i32,
}

#[derive(sqlx::FromRow)]
struct RequeueAiRow {
    submission_id: Uuid,
    session_id: Uuid,
    user_id: Uuid,
    challenge_id: Uuid,
}

async fn load_submission_for_moderation(
    tx: &mut Transaction<'_, Postgres>,
    submission_id: Uuid,
) -> Result<ModerationRow, ApiError> {
    sqlx::query_as::<_, ModerationRow>(
        r#"
        SELECT user_id, points_awarded
        FROM submissions
        WHERE id = $1
        FOR UPDATE
        "#,
    )
    .bind(submission_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::NotFound("submission not found".to_string()))
}

fn require_admin(state: &Arc<AppState>, headers: &HeaderMap) -> Result<(), ApiError> {
    let Some(expected) = &state.config.admin_api_key else {
        return Err(ApiError::Forbidden(
            "admin access not configured".to_string(),
        ));
    };

    let presented = headers
        .get("x-admin-key")
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default();

    if presented == expected {
        Ok(())
    } else {
        Err(ApiError::Forbidden("invalid admin credentials".to_string()))
    }
}

fn admin_actor(headers: &HeaderMap) -> String {
    headers
        .get("x-admin-actor")
        .and_then(|v| v.to_str().ok())
        .map(|v| v.trim())
        .filter(|v| !v.is_empty())
        .map(|v| {
            if v.len() > 120 {
                v[..120].to_string()
            } else {
                v.to_string()
            }
        })
        .unwrap_or_else(|| "system".to_string())
}

async fn log_admin_action(
    state: &Arc<AppState>,
    actor: &str,
    action: &str,
    target_type: &str,
    target_id: Option<Uuid>,
    details: serde_json::Value,
) -> anyhow::Result<()> {
    sqlx::query(
        r#"
        INSERT INTO admin_audit_logs (actor, action, target_type, target_id, details)
        VALUES ($1, $2, $3, $4, $5)
        "#,
    )
    .bind(actor)
    .bind(action)
    .bind(target_type)
    .bind(target_id)
    .bind(details)
    .execute(&state.db)
    .await?;
    Ok(())
}
