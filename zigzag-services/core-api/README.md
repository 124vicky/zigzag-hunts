# ZigZag Core API (Steps 4-14 Scaffold)

This service currently includes:

- PostgreSQL connection pool (`sqlx::PgPool`)
- Redis connection manager (`redis::aio::ConnectionManager`)
- Shared app state in `Arc<AppState>`
- Auth (`signup`, `login`, `refresh`) with Argon2 + JWT
- Challenges/session start + submit with GPS verification
- Redis cache-aside reads for active challenges and leaderboard
- Cloudflare R2 presigned upload flow
- Background Tokio workers for session/challenge timers
- AI verification Redis queue producer

## Endpoints

- `GET /health`
- `GET /ready`
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `GET /api/challenges/active`
- `GET /api/leaderboard/top`
- `POST /api/media/presign-upload`
- `POST /api/media/complete`
- `POST /api/notifications/device/register`
- `POST /api/notifications/test`
- `POST /api/hunts/sessions/start`
- `POST /api/hunts/sessions/:session_id/submit`

## Background Workers (Tokio)

- Session expiry worker (every 15s):
  - Marks expired `active` sessions as `failed`
  - Publishes `core:events:hunt_session_expired` on Redis
- Challenge timing worker (every 30s):
  - Emits `challenge_starting_soon` (<= 5 min)
  - Emits `challenge_expiring_soon` (<= 10 min)
  - Publishes `core:events:challenge_timing` on Redis

## Redis Cache-Aside Reads

- Active challenges:
  - key: `core:challenges:active:v1:limit:{N}`
  - TTL: 30 seconds
- Leaderboard top:
  - key: `core:leaderboard:top:v1:limit:{N}`
  - TTL: 20 seconds

Pattern:
1. Try Redis `GET` (cache hit returns immediately)
2. On miss, query PostgreSQL
3. Serialize response JSON into Redis with TTL
4. Serve response

## Media Upload (Cloudflare R2)

Flow:
1. Client calls `POST /api/media/presign-upload` with `contentType` and `fileExtension`.
2. API returns presigned `PUT` URL + required headers + canonical `objectKey`.
3. Client uploads file directly to R2 (bypasses API bandwidth).
4. Client calls `POST /api/media/complete` with `objectKey` (and optional `byteSize`).
5. API marks `media_assets` row as `completed` and publishes `core:events:media_upload`.

## AI Verification Queue

- AI events listener worker:
  - subscribes to `AI_VERIFICATION_EVENTS_CHANNEL`
  - on `ai_verification_completed`, sends in-app/push notification to affected user

- Queue key: `AI_VERIFICATION_QUEUE_KEY` (default `ai:verification:queue`)
- On accepted submission, API enqueues a JSON job to Redis via `RPUSH`.
- Expected worker behavior:
  - `BLPOP ai:verification:queue`
  - run AI verification
  - update `submissions.verification`, `ai_confidence`, `ai_labels`
  - publish result event to `AI_VERIFICATION_EVENTS_CHANNEL`

## Notification Delivery (Step 13)

- In-app path (online users):
  - `core-api` checks Redis presence key `realtime:online:user:{userId}`
  - publishes event envelope to `realtime:user:deliver`
  - `realtime-engine` forwards to active WebSocket connection
- Push fallback (offline users):
  - reads `user_devices` active FCM tokens
  - sends FCM push via `FCM_SERVER_KEY`
- Device registration:
  - `POST /api/notifications/device/register`
  - upserts into `user_devices`

## Local Run

```bash
cp .env.example .env
cargo run -p zigzag-core-api
```


## Anti-Cheat Pipeline

- `POST /api/hunts/sessions/:session_id/submit` accepts optional `antiCheat` signals.
- Server computes anti-cheat `riskScore`, `decision` (`pass|review|reject`), and flags.
- Final acceptance requires both GPS pass and anti-cheat pass.
- Findings persisted to `anti_cheat_findings` and trust updated in `social_trust_scores`.


## Admin API (Step 15)

All admin endpoints require `x-admin-key: <ADMIN_API_KEY>`.
Optional: `x-admin-actor: <email-or-operator-id>` (recorded in audit logs).

- `GET /api/admin/submissions/pending` (`limit`, `offset`, `verification=pending_or_flagged|pending|flagged`)
- `POST /api/admin/submissions/:submission_id/decision`
- `POST /api/admin/ai/requeue/:submission_id`
- `POST /api/admin/ai/requeue-batch`
- `GET /api/admin/users/:user_id/trust`
- `GET /api/admin/anti-cheat/findings` (`decision`, `limit`, `offset`)
- `GET /api/admin/audit-logs` (`action`, `limit`, `offset`)

Moderation decision values: `verified`, `rejected`, `flagged`.


## Live Stream Hunt Integration (Step 16)

Endpoints:
- `POST /api/streams/start`
- `GET /api/streams/:stream_id/status`
- `POST /api/streams/:stream_id/end`
- `POST /api/streams/:stream_id/false-hint`
- `POST /api/streams/:stream_id/bounty/predict`
- `POST /api/streams/:stream_id/spectator-guess`

Behavior:
- False Hint deducts viewer coins (`FALSE_HINT_COIN_COST`) and credits streamer in one DB transaction.
- Stream status returns attached hunt-session status and `clutchWindow` boolean.
- Stream room events are published via Redis channel `realtime:room:{streamId}` for realtime-engine fanout.
- Clutch worker emits `clutch_window` room events when attached hunt session has < `CLUTCH_THRESHOLD_SECS` remaining.
