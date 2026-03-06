use crate::{error::ApiError, state::AppState};
use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use axum::{extract::State, http::HeaderMap, Json};
use chrono::{Duration, Utc};
use jsonwebtoken::{decode, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::{types::Uuid, PgPool};
use std::sync::Arc;
use validator::Validate;

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct SignUpRequest {
    #[validate(email)]
    pub email: String,
    #[validate(length(min = 2))]
    pub display_name: String,
    #[validate(length(min = 8))]
    pub password: String,
    #[validate(length(min = 3))]
    pub username: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct LoginRequest {
    #[validate(email)]
    pub email: String,
    #[validate(length(min = 8))]
    pub password: String,
}

#[derive(Debug, Deserialize, Validate)]
#[serde(rename_all = "camelCase")]
pub struct RefreshRequest {
    #[validate(length(min = 20))]
    pub refresh_token: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthUser {
    pub id: Uuid,
    pub email: String,
    pub name: String,
    pub username: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthResponse {
    pub token: String,
    pub refresh_token: String,
    pub user: AuthUser,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Claims {
    sub: String,
    email: String,
    token_type: String,
    exp: i64,
    iat: i64,
}

#[derive(sqlx::FromRow)]
struct UserRow {
    id: Uuid,
    email: String,
    username: String,
    display_name: String,
    password_hash: String,
}

pub async fn signup(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<SignUpRequest>,
) -> Result<Json<AuthResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;

    let password_hash = hash_password(&payload.password).map_err(|_| ApiError::Internal)?;
    let mut username = payload
        .username
        .as_deref()
        .map(sanitize_username)
        .filter(|u| !u.is_empty())
        .unwrap_or_else(|| suggested_username(&payload.email));
    if username.len() < 3 {
        username = format!("user{}", &Uuid::new_v4().simple().to_string()[..8]);
    }

    let user = create_user_with_retry(
        &state.db,
        &payload.email,
        &payload.display_name,
        &password_hash,
        &username,
    )
    .await?;

    issue_session(&state, user).await.map(Json)
}

pub async fn login(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<AuthResponse>, ApiError> {
    payload
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;

    let user = sqlx::query_as::<_, UserRow>(
        r#"
        SELECT id, email::text AS email, username::text AS username, display_name, password_hash
        FROM users
        WHERE email = $1
        "#,
    )
    .bind(payload.email.to_lowercase())
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::Unauthorized)?;

    verify_password(&payload.password, &user.password_hash).map_err(|_| ApiError::Unauthorized)?;
    issue_session(&state, user).await.map(Json)
}

pub async fn refresh(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    payload: Option<Json<RefreshRequest>>,
) -> Result<Json<AuthResponse>, ApiError> {
    let refresh_token = if let Some(Json(body)) = payload {
        body.validate()
            .map_err(|e| ApiError::BadRequest(e.to_string()))?;
        body.refresh_token
    } else {
        extract_bearer_token(&headers).ok_or(ApiError::Unauthorized)?
    };

    RefreshRequest {
        refresh_token: refresh_token.clone(),
    }
        .validate()
        .map_err(|e| ApiError::BadRequest(e.to_string()))?;

    let claims = decode_token(&state, &refresh_token, "refresh")?;
    let user_id = Uuid::parse_str(&claims.sub).map_err(|_| ApiError::Unauthorized)?;
    let token_hash = hash_token(&refresh_token);

    let valid = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(1)
        FROM refresh_tokens
        WHERE user_id = $1
          AND token_hash = $2
          AND revoked_at IS NULL
          AND expires_at > NOW()
        "#,
    )
    .bind(user_id)
    .bind(token_hash)
    .fetch_one(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    if valid == 0 {
        return Err(ApiError::Unauthorized);
    }

    sqlx::query(
        r#"
        UPDATE refresh_tokens
        SET revoked_at = NOW()
        WHERE user_id = $1 AND token_hash = $2 AND revoked_at IS NULL
        "#,
    )
    .bind(user_id)
    .bind(hash_token(&refresh_token))
    .execute(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    let user = sqlx::query_as::<_, UserRow>(
        r#"
        SELECT id, email::text AS email, username::text AS username, display_name, password_hash
        FROM users
        WHERE id = $1
        "#,
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::Unauthorized)?;

    issue_session(&state, user).await.map(Json)
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MeResponse {
    pub id: Uuid,
    pub email: String,
    pub name: String,
}

#[derive(Debug, Serialize)]
pub struct SuccessResponse {
    pub success: bool,
}

pub async fn me(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<MeResponse>, ApiError> {
    let user_id = require_access_user_id(&state, &headers)?;
    let user = sqlx::query_as::<_, (Uuid, String, String)>(
        "SELECT id, email::text, display_name FROM users WHERE id = $1",
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?
    .ok_or(ApiError::Unauthorized)?;

    Ok(Json(MeResponse {
        id: user.0,
        email: user.1,
        name: user.2,
    }))
}

pub async fn logout(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<SuccessResponse>, ApiError> {
    let token = extract_bearer_token(&headers).ok_or(ApiError::Unauthorized)?;
    let claims = decode_token(&state, &token, "access")?;
    let user_id = Uuid::parse_str(&claims.sub).map_err(|_| ApiError::Unauthorized)?;

    let _ = sqlx::query("UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL")
        .bind(user_id)
        .execute(&state.db)
        .await;

    Ok(Json(SuccessResponse { success: true }))
}

async fn issue_session(state: &Arc<AppState>, user: UserRow) -> Result<AuthResponse, ApiError> {
    let now = Utc::now();
    let access_exp = now + Duration::minutes(state.config.access_token_ttl_minutes);
    let refresh_exp = now + Duration::days(state.config.refresh_token_ttl_days);

    let access_claims = Claims {
        sub: user.id.to_string(),
        email: user.email.clone(),
        token_type: "access".to_string(),
        exp: access_exp.timestamp(),
        iat: now.timestamp(),
    };
    let refresh_claims = Claims {
        sub: user.id.to_string(),
        email: user.email.clone(),
        token_type: "refresh".to_string(),
        exp: refresh_exp.timestamp(),
        iat: now.timestamp(),
    };

    let key = EncodingKey::from_secret(state.config.jwt_secret.as_bytes());
    let token = encode(&Header::new(Algorithm::HS256), &access_claims, &key)
        .map_err(|_| ApiError::Internal)?;
    let refresh_token = encode(&Header::new(Algorithm::HS256), &refresh_claims, &key)
        .map_err(|_| ApiError::Internal)?;

    sqlx::query(
        r#"
        INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
        VALUES ($1, $2, $3)
        "#,
    )
    .bind(user.id)
    .bind(hash_token(&refresh_token))
    .bind(refresh_exp)
    .execute(&state.db)
    .await
    .map_err(|_| ApiError::Internal)?;

    Ok(AuthResponse {
        token,
        refresh_token,
        user: AuthUser {
            id: user.id,
            email: user.email,
            name: user.display_name,
            username: user.username,
        },
    })
}

async fn create_user_with_retry(
    db: &PgPool,
    email: &str,
    display_name: &str,
    password_hash: &str,
    base_username: &str,
) -> Result<UserRow, ApiError> {
    let email_norm = email.to_lowercase();
    let display_name_trim = display_name.trim();

    for attempt in 0..5 {
        let username_candidate = if attempt == 0 {
            base_username.to_string()
        } else {
            format!("{}{}", base_username, &Uuid::new_v4().simple().to_string()[..4])
        };

        let created = sqlx::query_as::<_, UserRow>(
            r#"
            INSERT INTO users (email, display_name, password_hash, username)
            VALUES ($1, $2, $3, $4)
            RETURNING id, email::text AS email, username::text AS username, display_name, password_hash
            "#,
        )
        .bind(&email_norm)
        .bind(display_name_trim)
        .bind(password_hash)
        .bind(username_candidate)
        .fetch_one(db)
        .await;

        match created {
            Ok(user) => {
                let _ = sqlx::query(
                    r#"
                    INSERT INTO hunt_profiles (user_id)
                    VALUES ($1)
                    ON CONFLICT (user_id) DO NOTHING
                    "#,
                )
                .bind(user.id)
                .execute(db)
                .await;
                return Ok(user);
            }
            Err(err) => {
                if let Some(db_err) = err.as_database_error() {
                    if let Some(code) = db_err.code() {
                        if code == "23505" && db_err.message().contains("users_email_key") {
                            return Err(ApiError::Conflict("email already exists".to_string()));
                        }
                        if code == "23505" && db_err.message().contains("users_username_key") {
                            continue;
                        }
                    }
                }
                return Err(ApiError::Internal);
            }
        }
    }

    Err(ApiError::Conflict(
        "unable to allocate unique username".to_string(),
    ))
}

fn decode_token(state: &Arc<AppState>, token: &str, expected_type: &str) -> Result<Claims, ApiError> {
    let mut validation = Validation::new(Algorithm::HS256);
    validation.validate_exp = true;
    let claims = decode::<Claims>(
        token,
        &DecodingKey::from_secret(state.config.jwt_secret.as_bytes()),
        &validation,
    )
    .map_err(|_| ApiError::Unauthorized)?
    .claims;

    if claims.token_type != expected_type {
        return Err(ApiError::Unauthorized);
    }

    Ok(claims)
}

fn hash_password(password: &str) -> Result<String, argon2::password_hash::Error> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|hash| hash.to_string())
}

fn verify_password(password: &str, hash: &str) -> Result<(), argon2::password_hash::Error> {
    let parsed = PasswordHash::new(hash)?;
    Argon2::default().verify_password(password.as_bytes(), &parsed)
}

fn hash_token(token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(token.as_bytes());
    format!("{:x}", hasher.finalize())
}

fn sanitize_username(input: &str) -> String {
    input
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '.')
        .collect::<String>()
        .to_lowercase()
}

fn suggested_username(email: &str) -> String {
    let base = email.split('@').next().unwrap_or("user");
    let sanitized = sanitize_username(base);
    if sanitized.len() >= 3 {
        sanitized
    } else {
        format!("user{}", &Uuid::new_v4().simple().to_string()[..6])
    }
}

pub fn require_access_user_id(
    state: &Arc<AppState>,
    headers: &HeaderMap,
) -> Result<Uuid, ApiError> {
    let auth_header = headers
        .get("authorization")
        .and_then(|v| v.to_str().ok())
        .ok_or(ApiError::Unauthorized)?;

    let token = auth_header
        .strip_prefix("Bearer ")
        .or_else(|| auth_header.strip_prefix("bearer "))
        .ok_or(ApiError::Unauthorized)?;

    let claims = decode_token(state, token, "access")?;
    Uuid::parse_str(&claims.sub).map_err(|_| ApiError::Unauthorized)
}

fn extract_bearer_token(headers: &HeaderMap) -> Option<String> {
    let auth_header = headers.get("authorization")?.to_str().ok()?;
    auth_header
        .strip_prefix("Bearer ")
        .or_else(|| auth_header.strip_prefix("bearer "))
        .map(|token| token.trim().to_string())
}
