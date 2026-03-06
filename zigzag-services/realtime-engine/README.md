# ZigZag Realtime Engine (Step 8)

WebSocket service for low-latency event fanout:

- User connection registry: `DashMap<UserId, WsSender>`
- Room broadcast registry: `DashMap<RoomId, broadcast::Sender<RoomEvent>>`
- Redis Pub/Sub bridge for horizontal scaling across instances
- Redis online presence keys for notification fallback decisions

## Endpoints

- `GET /health`
- `GET /ready`
- `GET /ws?user_id=<uuid>&room_id=<uuid optional>`

Presence behavior:
- On connect: sets `realtime:online:user:{userId}` with TTL (heartbeat refreshed)
- On disconnect: deletes `realtime:online:user:{userId}`

## Client Message Shapes

```json
{"kind":"ping"}
{"kind":"joinRoom","roomId":"<uuid>"}
{"kind":"leaveRoom","roomId":"<uuid>"}
{"kind":"roomEvent","roomId":"<uuid>","eventType":"chat_message","payload":{}}
{"kind":"directEvent","toUserId":"<uuid>","eventType":"typing","payload":{}}
```

## Local Run

```bash
cp .env.example .env
cargo run -p zigzag-realtime-engine
```
