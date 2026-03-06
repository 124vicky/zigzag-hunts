# Zig Zag Mobile Skeleton

React Native (Expo + TypeScript) skeleton mapped from your prototype images.

## Quick start

```bash
cd /home/mufasa/Desktop/projects/zigzag-mobile-skeleton
cp .env.example .env
# edit .env and set EXPO_PUBLIC_API_BASE_URL to your backend URL (include /api)
# optional realtime override: EXPO_PUBLIC_REALTIME_WS_URL=ws://<host>:<realtime-port>
# optional: EXPO_PUBLIC_ENABLE_ADMIN_TOOLS=true and EXPO_PUBLIC_ADMIN_API_KEY=<admin key>
npm install
npm run start -- --tunnel
```

## Auth API contract expected

- `POST /auth/login` -> `{ "token": "...", "user": { "id": "...", "name": "...", "email": "..." } }`
- `POST /auth/signup` -> same shape as login
- `GET /auth/me` (Bearer token) -> `{ "id": "...", "name": "...", "email": "..." }`

## What is scaffolded

- Navigation shell: bottom tabs + stack subflows
- Auth/session foundation:
  - persisted session in AsyncStorage
  - auth stack (sign in/up)
  - protected app stack
  - sign out from settings
- Shared UI primitives: header, list row, button, toggle, screen container, stat row
- Screen stubs for:
  - Home/feed
  - Live room
  - Profile + edit profile
  - Following/followers
  - Notifications
  - Chat list + chat thread
  - Leaderboard
  - Wallet/coins
  - Pro upgrade
  - Settings
  - Privacy/safety
  - Content preferences
  - Language
  - Digital wellbeing
  - Report
  - Help center
  - Admin moderation (feature-flagged)

## Added integrations in this pass

- Live room stream actions:
  - `POST /streams/start`
  - `POST /streams/:stream_id/end`
  - `POST /streams/:stream_id/false-hint`
  - `POST /streams/:stream_id/bounty/predict`
  - `POST /streams/:stream_id/spectator-guess`
- Hunt media upload flow:
  - `POST /media/presign-upload`
  - direct `PUT` to presigned URL
  - `POST /media/complete`
  - in-app media selection using `expo-image-picker` (gallery + camera)
  - device GPS capture (`expo-location`) for submission lat/lng/accuracy and mock-location signal
  - anti-cheat metadata capture (`expo-battery`, `expo-network`) for battery/network/integrity context
- Admin moderation flow (when enabled):
  - `GET /admin/submissions/pending`
  - `POST /admin/submissions/:submission_id/decision`
  - `POST /admin/ai/requeue/:submission_id`

## Next implementation pass

1. Add real backend URL in `.env`.
2. Implement API client token interceptor + refresh flow.
3. Replace mock data in profile/follow/chat screens with API hooks.
4. Integrate live provider SDK (Agora/100ms/Stream).
5. Wire wallet/coins payments.
