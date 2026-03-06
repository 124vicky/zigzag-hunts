use crate::gps::GpsVerificationResult;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AntiCheatSignals {
    pub mock_location_detected: Option<bool>,
    pub cell_tower_distance_m: Option<f64>,
    pub exif_captured_at: Option<DateTime<Utc>>,
    pub screenshot_detected: Option<bool>,
    pub ai_generated_suspected: Option<bool>,
    pub client_integrity_compromised: Option<bool>,
    pub media_reuse_count: Option<i32>,
    pub battery_level_pct: Option<i32>,
    pub network_type: Option<String>,
    pub app_integrity_verdict: Option<String>,
    pub device_uptime_secs: Option<i64>,
}

#[derive(Debug, Clone)]
pub struct AntiCheatInput {
    pub submitted_at: DateTime<Utc>,
    pub gps_result: GpsVerificationResult,
    pub trust_score: i32,
    pub signals: AntiCheatSignals,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AntiCheatResult {
    pub risk_score: i32,
    pub decision: String,
    pub accepted: bool,
    pub flags: Vec<String>,
}

pub fn evaluate_submission(input: &AntiCheatInput) -> AntiCheatResult {
    let mut risk = 0;
    let mut flags = Vec::<String>::new();

    if input.signals.mock_location_detected.unwrap_or(false) {
        risk += 80;
        flags.push("mock_location_detected".to_string());
    }
    if input.signals.client_integrity_compromised.unwrap_or(false) {
        risk += 70;
        flags.push("client_integrity_compromised".to_string());
    }
    if let Some(verdict) = input.signals.app_integrity_verdict.as_deref() {
        let lowered = verdict.to_lowercase();
        if lowered == "compromised" || lowered == "rooted" || lowered == "tampered" {
            risk += 70;
            flags.push("app_integrity_compromised".to_string());
        } else if lowered == "unknown" {
            risk += 10;
            flags.push("app_integrity_unknown".to_string());
        }
    }
    if input
        .gps_result
        .flags
        .iter()
        .any(|f| f == "implausible_speed")
    {
        risk += 35;
        flags.push("implausible_speed".to_string());
    }
    if input
        .gps_result
        .flags
        .iter()
        .any(|f| f == "sensor_motion_mismatch")
    {
        risk += 25;
        flags.push("sensor_motion_mismatch".to_string());
    }

    if let Some(distance) = input.signals.cell_tower_distance_m {
        if distance > 1_500.0 {
            risk += 25;
            flags.push("cell_tower_mismatch".to_string());
        }
    }

    if let Some(exif_time) = input.signals.exif_captured_at {
        let drift_secs = (input.submitted_at - exif_time).num_seconds();
        if drift_secs < -120 || drift_secs > 1800 {
            risk += 20;
            flags.push("exif_timestamp_mismatch".to_string());
        }
    } else {
        risk += 10;
        flags.push("missing_exif_timestamp".to_string());
    }

    if input.signals.screenshot_detected.unwrap_or(false) {
        risk += 30;
        flags.push("screenshot_detected".to_string());
    }
    if input.signals.ai_generated_suspected.unwrap_or(false) {
        risk += 40;
        flags.push("ai_generated_media_suspected".to_string());
    }
    if input.signals.media_reuse_count.unwrap_or(0) > 0 {
        risk += 30;
        flags.push("reused_media_pattern".to_string());
    }
    if let Some(level) = input.signals.battery_level_pct {
        if level <= 2 {
            risk += 5;
            flags.push("battery_critically_low".to_string());
        }
    }
    if let Some(network) = input.signals.network_type.as_deref() {
        if network.eq_ignore_ascii_case("unknown") {
            risk += 5;
            flags.push("network_type_unknown".to_string());
        }
    }
    if let Some(uptime) = input.signals.device_uptime_secs {
        if uptime <= 60 {
            risk += 5;
            flags.push("very_low_device_uptime".to_string());
        }
    }

    // Lower trust means stronger scrutiny.
    if input.trust_score < 30 {
        risk += 15;
        flags.push("low_social_trust".to_string());
    }

    let decision = if risk >= 75 {
        "reject"
    } else if risk >= 40 {
        "review"
    } else {
        "pass"
    };

    AntiCheatResult {
        risk_score: risk,
        decision: decision.to_string(),
        accepted: decision == "pass",
        flags,
    }
}

pub fn next_trust_score(current: i32, accepted: bool, decision: &str) -> i32 {
    let next = if accepted {
        current + 2
    } else if decision == "reject" {
        current - 12
    } else {
        current - 5
    };
    next.clamp(0, 100)
}
