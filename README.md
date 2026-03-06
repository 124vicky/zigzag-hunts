# ZigZag Hunts

Clean project root for the ZigZag app, containing only:

- `zigzag-mobile-skeleton` (Expo React Native frontend)
- `zigzag-services` (Rust backend services workspace)

## Repository Structure

```text
zigzag-hunts/
  zigzag-mobile-skeleton/
  zigzag-services/
```

## Architecture

- Mobile app talks to `core-api` over HTTPS (`/api/*`).
- `core-api` persists data in Postgres and uses Redis for cache/pubsub.
- `realtime-engine` serves WebSocket `/ws` and fans out room/user events.
- `ranking-service` provides ranking/discovery scoring endpoints.

## Prerequisites

- Node.js + npm (for mobile)
- Rust + Cargo (for services)
- Postgres
- Redis
- Expo Go (for device testing) or emulator

## 1) Mobile Setup

```bash
cd zigzag-mobile-skeleton
cp .env.example .env
npm install
npm run start
```

### Mobile env values (example)

```env
EXPO_PUBLIC_API_BASE_URL=https://<api-domain>/api
EXPO_PUBLIC_REALTIME_WS_URL=wss://<realtime-domain>
EXPO_PUBLIC_ENABLE_REALTIME=true
```

## 2) Backend Setup (Rust Services)

```bash
cd zigzag-services
cargo check --workspace
```

Run services in separate terminals:

```bash
# core API
cd zigzag-services/core-api
cargo run

# realtime engine
cd zigzag-services/realtime-engine
cp .env.example .env
cargo run

# ranking service
cd zigzag-services/ranking-service
cargo run
```

Default service ports:

- `core-api`: `3000`
- `realtime-engine`: `4300`
- `ranking-service`: `4100`
- Expo Metro: `8081`

## Realtime Chat Note

Chat thread UI is wired for websocket push via `realtime-engine` (`/ws`), with initial message load from `core-api`.

## Useful Commands

```bash
# check all Rust crates
cd zigzag-services
cargo check --workspace

# mobile typecheck
cd zigzag-mobile-skeleton
npm run typecheck
```

## Commit Scope Guideline

When working in this repo, keep changes scoped to:

- `zigzag-mobile-skeleton/*`
- `zigzag-services/*`

Avoid adding unrelated files from outside this root.
