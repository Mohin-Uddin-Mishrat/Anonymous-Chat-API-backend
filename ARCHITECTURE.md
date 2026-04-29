# Architecture

## Overview

```text
Frontend / Tests
      |
      | HTTP /api/v1
      v
Nest REST controllers -> Services -> Drizzle ORM -> PostgreSQL
      |
      | Redis pub/sub chat events
      v
Nest Socket.io gateway -> Redis Socket.io adapter -> clients in /chat rooms

Redis also stores:
- session token records with 24-hour TTLs
- socket id -> room/user state
- room active user sets
```

The application is split into focused modules:

- `AuthModule`: username login, user lookup, session token creation, HTTP auth guard.
- `ChatModule`: room CRUD, message history, message creation, Redis-backed presence, Redis chat events, and Socket.io gateway.
- `DatabaseModule`: Drizzle database connection and schema bootstrap.
- `RedisModule`: shared Redis client used by sessions, presence, pub/sub, and the Socket.io adapter.

REST controllers do not directly emit WebSocket events. Message creation and room deletion publish Redis events. Every gateway instance subscribes to the Redis channel and broadcasts to Socket.io rooms.

## Session Strategy

Login is idempotent by username. If the username exists, the existing user is returned; otherwise a new user row is inserted.

For every login, the server generates a fresh opaque token with 32 random bytes encoded as base64url. The token payload is stored in Redis under `session:<token>` with a 24-hour expiry.

HTTP requests use `Authorization: Bearer <sessionToken>`. The guard validates the Redis session first, then confirms the user still exists in PostgreSQL.

WebSocket connections provide the same token as a query parameter. Invalid or expired tokens are rejected and disconnected with code `401`.

## Redis Pub/Sub Fan-out

The REST message endpoint:

1. Validates the room.
2. Trims and validates the content.
3. Persists the message with Drizzle.
4. Publishes a `message:new` event to the Redis `chat:events` channel.

Each gateway instance subscribes to `chat:events`. When it receives an event, it emits locally to sockets connected to that instance in the target Socket.io room. Because every instance receives the same Redis event, clients connected to any instance receive the same `message:new` or `room:deleted` payload without duplicate cross-instance adapter fan-out.

The Socket.io Redis adapter is still installed for native room broadcasts such as `room:user_joined` and `room:user_left`, so those gateway-originated events also reach clients across instances.

## Presence And Socket State

Presence is Redis-backed:

- `socket:<socketId> -> { roomId, userId, username }`
- `room:<roomId>:users -> set(username)`
- `room:<roomId>:user:<username>:sockets -> set(socketId)`

This handles multiple tabs for the same username. A username is removed from the active set only after their last socket leaves. `activeUsers` counts and lists are read live from Redis for REST and WebSocket responses.

## Single-instance Capacity Estimate

A single Node.js instance should handle roughly 5,000 to 10,000 mostly idle WebSocket connections on a modest container, assuming message volume is moderate. For active chat traffic, a safer estimate is about 1,000 to 2,000 concurrent users per instance.

These numbers are estimates; real capacity should be measured with k6 or Artillery against the deployed environment.

## Scaling To 10x Load

To scale by 10x:

- Run multiple stateless Node.js instances behind a load balancer.
- Use managed Redis or Redis Cluster for sessions, presence, pub/sub, and Socket.io adapter traffic.
- Add PostgreSQL connection pooling with PgBouncer.
- Use managed PostgreSQL with read replicas for history-heavy workloads.
- Replace startup schema creation with managed migrations.
- Add rate limits per session/user/room.
- Add structured logs, metrics, and tracing.

## Known Limitations

- Redis is now required at startup; the API will not run without it.
- Presence cleanup depends on normal Socket.io disconnect handling. If a process is killed abruptly, stale socket keys can remain until operational cleanup is added.
- The project uses startup schema creation for local convenience instead of a formal migration history.
- There is no rate limiting or spam protection yet.
