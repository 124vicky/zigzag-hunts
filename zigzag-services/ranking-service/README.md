# ZigZag Ranking Service (Rust)

Rust sidecar service for user discover/search scoring.

## Run

```bash
cd /home/mufasa/Desktop/projects/zigzag-services/ranking-service
cargo run
```

Service defaults to `0.0.0.0:4100`.

## Endpoints

- `GET /health`
- `POST /rank/users`

Example request:

```json
{
  "mode": "discover",
  "users": [
    {
      "id": "u1",
      "name": "Alice",
      "handle": "@alice",
      "isFollowing": false,
      "followerCount": 120
    }
  ]
}
```

## Backend Integration

Set in backend `.env`:

```env
RANKING_SERVICE_URL=http://127.0.0.1:4100
RANKING_SERVICE_TIMEOUT_MS=1200
```

If unavailable, backend falls back to local scoring.
