use crate::{ai_events::run_ai_events_listener, state::AppState, streams::emit_clutch_candidates};
use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::types::Uuid;
use std::{collections::HashSet, sync::Arc, time::Duration};
use tokio::time::{interval, MissedTickBehavior};
use tracing::{error, info, warn};

#[derive(Debug, sqlx::FromRow)]
struct ExpiredSessionRow {
    id: Uuid,
    user_id: Uuid,
    challenge_id: Uuid,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SessionExpiredEvent {
    session_id: Uuid,
    user_id: Uuid,
    challenge_id: Uuid,
    event_type: &'static str,
    emitted_at: i64,
}

#[derive(Debug, sqlx::FromRow)]
struct ChallengeWindowRow {
    id: Uuid,
    starts_at: DateTime<Utc>,
    expires_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ChallengeTimingEvent {
    challenge_id: Uuid,
    event_type: &'static str,
    starts_at: DateTime<Utc>,
    expires_at: DateTime<Utc>,
    emitted_at: i64,
}

pub fn spawn_workers(state: Arc<AppState>) {
    let expiry_state = state.clone();
    tokio::spawn(async move {
        if let Err(err) = session_expiry_worker(expiry_state).await {
            error!("session_expiry_worker exited: {err}");
        }
    });

    let timing_state = state.clone();
    tokio::spawn(async move {
        if let Err(err) = challenge_timing_worker(timing_state).await {
            error!("challenge_timing_worker exited: {err}");
        }
    });

    let clutch_state = state.clone();
    tokio::spawn(async move {
        if let Err(err) = clutch_banner_worker(clutch_state).await {
            error!("clutch_banner_worker exited: {err}");
        }
    });

    let ai_events_state = state.clone();
    tokio::spawn(async move {
        if let Err(err) = run_ai_events_listener(ai_events_state).await {
            error!("ai_events_listener exited: {err}");
        }
    });
}

async fn session_expiry_worker(state: Arc<AppState>) -> anyhow::Result<()> {
    let mut ticker = interval(Duration::from_secs(15));
    ticker.set_missed_tick_behavior(MissedTickBehavior::Skip);
    info!("session expiry worker started");

    loop {
        ticker.tick().await;

        let expired = sqlx::query_as::<_, ExpiredSessionRow>(
            r#"
            UPDATE hunt_sessions
            SET status = 'failed'::hunt_session_status,
                updated_at = NOW()
            WHERE status = 'active'::hunt_session_status
              AND expires_at <= NOW()
            RETURNING id, user_id, challenge_id
            "#,
        )
        .fetch_all(&state.db)
        .await?;

        if expired.is_empty() {
            continue;
        }

        for row in &expired {
            let event = SessionExpiredEvent {
                session_id: row.id,
                user_id: row.user_id,
                challenge_id: row.challenge_id,
                event_type: "hunt_session_expired",
                emitted_at: Utc::now().timestamp(),
            };
            if let Err(err) = state
                .publish_json("core:events:hunt_session_expired", &event)
                .await
            {
                warn!("failed to publish session expiry event: {err}");
            }
        }

        info!("session expiry worker marked {} sessions failed", expired.len());
    }
}

async fn clutch_banner_worker(state: Arc<AppState>) -> anyhow::Result<()> {
    let mut ticker = interval(Duration::from_secs(20));
    ticker.set_missed_tick_behavior(MissedTickBehavior::Skip);
    info!("clutch banner worker started");

    loop {
        ticker.tick().await;
        if let Err(err) = emit_clutch_candidates(&state).await {
            warn!("failed to emit clutch candidates: {err}");
        }
    }
}

async fn challenge_timing_worker(state: Arc<AppState>) -> anyhow::Result<()> {
    let mut ticker = interval(Duration::from_secs(30));
    ticker.set_missed_tick_behavior(MissedTickBehavior::Skip);
    info!("challenge timing worker started");

    let mut started_soon_sent: HashSet<Uuid> = HashSet::new();
    let mut expiring_soon_sent: HashSet<Uuid> = HashSet::new();

    loop {
        ticker.tick().await;
        let now = Utc::now();

        let rows = sqlx::query_as::<_, ChallengeWindowRow>(
            r#"
            SELECT id, starts_at, expires_at
            FROM challenges
            WHERE is_active = TRUE
              AND (
                (starts_at > NOW() AND starts_at <= NOW() + INTERVAL '5 minutes')
                OR
                (expires_at > NOW() AND expires_at <= NOW() + INTERVAL '10 minutes')
              )
            "#,
        )
        .fetch_all(&state.db)
        .await?;

        for row in rows {
            let until_start = row.starts_at - now;
            let until_expiry = row.expires_at - now;

            if until_start.num_seconds() > 0
                && until_start.num_seconds() <= 300
                && !started_soon_sent.contains(&row.id)
            {
                let event = ChallengeTimingEvent {
                    challenge_id: row.id,
                    event_type: "challenge_starting_soon",
                    starts_at: row.starts_at,
                    expires_at: row.expires_at,
                    emitted_at: now.timestamp(),
                };
                if let Err(err) = state.publish_json("core:events:challenge_timing", &event).await {
                    warn!("failed to publish challenge starting soon event: {err}");
                } else {
                    started_soon_sent.insert(row.id);
                }
            }

            if until_expiry.num_seconds() > 0
                && until_expiry.num_seconds() <= 600
                && !expiring_soon_sent.contains(&row.id)
            {
                let event = ChallengeTimingEvent {
                    challenge_id: row.id,
                    event_type: "challenge_expiring_soon",
                    starts_at: row.starts_at,
                    expires_at: row.expires_at,
                    emitted_at: now.timestamp(),
                };
                if let Err(err) = state.publish_json("core:events:challenge_timing", &event).await {
                    warn!("failed to publish challenge expiring soon event: {err}");
                } else {
                    expiring_soon_sent.insert(row.id);
                }
            }
        }
    }
}
