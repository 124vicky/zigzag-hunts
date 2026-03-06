use chrono::{DateTime, Utc};

const EARTH_RADIUS_M: f64 = 6_371_000.0;
const DEFAULT_MAX_GROUND_SPEED_KMH: f64 = 150.0;
const DEFAULT_MAX_ACCURACY_M: f64 = 100.0;

#[derive(Debug, Clone)]
pub struct GpsPing {
    pub lat: f64,
    pub lng: f64,
    pub recorded_at: DateTime<Utc>,
    pub accuracy_m: f64,
    // 0.0 = stationary sensors, 1.0 = clear movement from device sensors.
    pub motion_confidence: Option<f64>,
}

#[derive(Debug, Clone)]
pub struct GpsVerificationInput {
    pub target_lat: f64,
    pub target_lng: f64,
    pub accept_radius_m: f64,
    pub submission: GpsPing,
    pub previous_ping: Option<GpsPing>,
    pub max_ground_speed_kmh: f64,
    pub max_accuracy_m: f64,
}

impl GpsVerificationInput {
    pub fn with_defaults(
        target_lat: f64,
        target_lng: f64,
        accept_radius_m: f64,
        submission: GpsPing,
        previous_ping: Option<GpsPing>,
    ) -> Self {
        Self {
            target_lat,
            target_lng,
            accept_radius_m,
            submission,
            previous_ping,
            max_ground_speed_kmh: DEFAULT_MAX_GROUND_SPEED_KMH,
            max_accuracy_m: DEFAULT_MAX_ACCURACY_M,
        }
    }
}

#[derive(Debug, Clone)]
pub struct GpsVerificationResult {
    pub distance_to_target_m: f64,
    pub within_radius: bool,
    pub in_kenya_bounds: bool,
    pub acceptable_accuracy: bool,
    pub plausible_trajectory: bool,
    pub sensor_motion_consistent: bool,
    pub estimated_speed_kmh: Option<f64>,
    pub accepted: bool,
    pub flags: Vec<String>,
}

pub fn verify_submission(input: &GpsVerificationInput) -> GpsVerificationResult {
    let mut flags = Vec::new();

    let distance_to_target_m = haversine_distance_m(
        input.submission.lat,
        input.submission.lng,
        input.target_lat,
        input.target_lng,
    );
    let within_radius = distance_to_target_m <= input.accept_radius_m;
    if !within_radius {
        flags.push("outside_accept_radius".to_string());
    }

    let in_kenya_bounds = is_within_kenya_bounds(input.submission.lat, input.submission.lng);
    if !in_kenya_bounds {
        flags.push("outside_kenya_bounds".to_string());
    }

    let acceptable_accuracy =
        input.submission.accuracy_m > 0.0 && input.submission.accuracy_m <= input.max_accuracy_m;
    if !acceptable_accuracy {
        flags.push("poor_gps_accuracy".to_string());
    }

    let (plausible_trajectory, estimated_speed_kmh, trajectory_flag) =
        check_trajectory_plausibility(
            input.previous_ping.as_ref(),
            &input.submission,
            input.max_ground_speed_kmh,
        );
    if let Some(flag) = trajectory_flag {
        flags.push(flag.to_string());
    }

    let sensor_motion_consistent = check_sensor_motion_consistency(
        estimated_speed_kmh,
        input.submission.motion_confidence,
        input.previous_ping
            .as_ref()
            .and_then(|p| p.motion_confidence)
            .or(input.submission.motion_confidence),
    );
    if !sensor_motion_consistent {
        flags.push("sensor_motion_mismatch".to_string());
    }

    let accepted = within_radius
        && in_kenya_bounds
        && acceptable_accuracy
        && plausible_trajectory
        && sensor_motion_consistent;

    GpsVerificationResult {
        distance_to_target_m,
        within_radius,
        in_kenya_bounds,
        acceptable_accuracy,
        plausible_trajectory,
        sensor_motion_consistent,
        estimated_speed_kmh,
        accepted,
        flags,
    }
}

pub fn haversine_distance_m(lat1: f64, lng1: f64, lat2: f64, lng2: f64) -> f64 {
    let dlat = (lat2 - lat1).to_radians();
    let dlng = (lng2 - lng1).to_radians();
    let lat1_rad = lat1.to_radians();
    let lat2_rad = lat2.to_radians();

    let a = (dlat / 2.0).sin().powi(2) + lat1_rad.cos() * lat2_rad.cos() * (dlng / 2.0).sin().powi(2);
    let c = 2.0 * a.sqrt().atan2((1.0 - a).sqrt());
    EARTH_RADIUS_M * c
}

pub fn is_within_kenya_bounds(lat: f64, lng: f64) -> bool {
    // Practical coarse bounding box for Kenya (anti-obvious spoof guard).
    const MIN_LAT: f64 = -4.9;
    const MAX_LAT: f64 = 5.6;
    const MIN_LNG: f64 = 33.5;
    const MAX_LNG: f64 = 41.9;

    (MIN_LAT..=MAX_LAT).contains(&lat) && (MIN_LNG..=MAX_LNG).contains(&lng)
}

fn check_trajectory_plausibility(
    previous: Option<&GpsPing>,
    current: &GpsPing,
    max_ground_speed_kmh: f64,
) -> (bool, Option<f64>, Option<&'static str>) {
    let Some(prev) = previous else {
        return (true, None, None);
    };

    let dt_seconds = (current.recorded_at - prev.recorded_at).num_seconds();
    if dt_seconds <= 0 {
        return (false, None, Some("invalid_ping_timestamps"));
    }

    let distance_m = haversine_distance_m(prev.lat, prev.lng, current.lat, current.lng);
    let speed_kmh = (distance_m / dt_seconds as f64) * 3.6;
    let plausible = speed_kmh <= max_ground_speed_kmh;

    if plausible {
        (true, Some(speed_kmh), None)
    } else {
        (false, Some(speed_kmh), Some("implausible_speed"))
    }
}

fn check_sensor_motion_consistency(
    speed_kmh: Option<f64>,
    current_motion_confidence: Option<f64>,
    fallback_motion_confidence: Option<f64>,
) -> bool {
    let Some(speed) = speed_kmh else {
        return true;
    };

    // When speed is high, sensors should indicate movement.
    if speed >= 15.0 {
        let motion = current_motion_confidence.or(fallback_motion_confidence);
        if let Some(motion) = motion {
            return motion >= 0.20;
        }
    }

    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::Duration;

    fn ping(
        lat: f64,
        lng: f64,
        t: DateTime<Utc>,
        accuracy_m: f64,
        motion_confidence: Option<f64>,
    ) -> GpsPing {
        GpsPing {
            lat,
            lng,
            recorded_at: t,
            accuracy_m,
            motion_confidence,
        }
    }

    #[test]
    fn haversine_nairobi_to_mombasa_is_reasonable() {
        // Rough straight-line distance should be around 440 km.
        let distance_m = haversine_distance_m(-1.286389, 36.817223, -4.043477, 39.668206);
        assert!(distance_m > 430_000.0 && distance_m < 470_000.0);
    }

    #[test]
    fn kenya_bounds_check_works() {
        assert!(is_within_kenya_bounds(-1.286389, 36.817223)); // Nairobi
        assert!(!is_within_kenya_bounds(51.5072, -0.1276)); // London
    }

    #[test]
    fn verify_submission_accepts_good_case() {
        let now = Utc::now();
        let prev = ping(-1.28640, 36.81720, now - Duration::seconds(30), 8.0, Some(0.65));
        let current = ping(-1.28639, 36.81722, now, 6.0, Some(0.72));

        let input = GpsVerificationInput::with_defaults(
            -1.28639,
            36.81722,
            60.0,
            current,
            Some(prev),
        );
        let result = verify_submission(&input);

        assert!(result.accepted);
        assert!(result.flags.is_empty());
        assert!(result.within_radius);
    }

    #[test]
    fn verify_submission_rejects_implausible_speed() {
        let now = Utc::now();
        let prev = ping(-1.286389, 36.817223, now - Duration::seconds(10), 5.0, Some(0.6));
        // Very far in 10 seconds -> impossible ground movement.
        let current = ping(-0.023559, 37.906193, now, 5.0, Some(0.8));

        let input = GpsVerificationInput::with_defaults(
            -0.023559,
            37.906193,
            200.0,
            current,
            Some(prev),
        );
        let result = verify_submission(&input);

        assert!(!result.accepted);
        assert!(!result.plausible_trajectory);
        assert!(result.flags.iter().any(|f| f == "implausible_speed"));
    }

    #[test]
    fn verify_submission_rejects_poor_accuracy() {
        let now = Utc::now();
        let current = ping(-1.28639, 36.81722, now, 250.0, Some(0.4));

        let input =
            GpsVerificationInput::with_defaults(-1.28639, 36.81722, 40.0, current, None);
        let result = verify_submission(&input);

        assert!(!result.accepted);
        assert!(!result.acceptable_accuracy);
        assert!(result.flags.iter().any(|f| f == "poor_gps_accuracy"));
    }

    #[test]
    fn verify_submission_rejects_sensor_mismatch() {
        let now = Utc::now();
        let prev = ping(-1.286389, 36.817223, now - Duration::seconds(10), 5.0, Some(0.1));
        // Big movement in short time but low sensor confidence.
        let current = ping(-1.280000, 36.900000, now, 5.0, Some(0.05));

        let input =
            GpsVerificationInput::with_defaults(-1.280000, 36.900000, 100.0, current, Some(prev));
        let result = verify_submission(&input);

        assert!(!result.accepted);
        assert!(!result.sensor_motion_consistent);
        assert!(result.flags.iter().any(|f| f == "sensor_motion_mismatch"));
    }

    #[test]
    fn verify_submission_rejects_outside_kenya() {
        let now = Utc::now();
        let current = ping(51.5072, -0.1276, now, 10.0, Some(0.7));
        let input = GpsVerificationInput::with_defaults(51.5072, -0.1276, 50.0, current, None);
        let result = verify_submission(&input);

        assert!(!result.accepted);
        assert!(!result.in_kenya_bounds);
        assert!(result.flags.iter().any(|f| f == "outside_kenya_bounds"));
    }
}
