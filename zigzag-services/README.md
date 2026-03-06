# ZigZag Rust Services Workspace

This directory is the shared Cargo workspace for ZigZag Rust microservices.

## Current Members

- `core-api` - Axum API service shell with Postgres + Redis shared state.
- `domain-models` - shared ZigZag domain entities and enums for Rust services.
- `ranking-service` - user ranking API used by the Nest backend boundary.
- `realtime-engine` - WebSocket room engine with DashMap registry + Redis Pub/Sub bridge.
- `ai-worker` - Python FastAPI + Celery service for AI verification pipeline.

## Why Workspace First

- One lockfile (`Cargo.lock`) for consistent dependency versions.
- Shared dependency versions in `[workspace.dependencies]`.
- Faster onboarding when adding new services (`core-api`, `realtime-engine`, etc.).

## Common Commands

```bash
# Check all services
cargo check --workspace

# Run a single service
cargo run -p zigzag-ranking-service
```

## Migrations

- SQL migration files live in `migrations/`.
- Current schema:
- `migrations/0001_init.sql`
- `migrations/0002_media_assets.sql`
- `migrations/0003_user_devices.sql`
- `migrations/0004_anti_cheat.sql`
- `migrations/0005_stream_hunt_integration.sql`
- Intended apply command (once core API crate is added with SQLx CLI/tooling):

```bash
sqlx migrate run
```

## Add New Service

1. Create crate folder (example `core-api/`).
2. Add crate path to workspace `members` in `Cargo.toml`.
3. Use `*.workspace = true` dependencies inside the crate `Cargo.toml`.
