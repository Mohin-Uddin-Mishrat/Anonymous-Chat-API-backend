# Architecture

## Overview

```text
Frontend / Tests
      |
      | HTTP /api/v1
      v
Nest REST controllers -> Services -> Drizzle ORM -> PostgreSQL
      |
      | in-process chat events
      v
Nest Socket.io gateway -> clients in /chat rooms

Memory also stores:
- session token records
- socket id -> room/user state
- room active user sets
```

The application is split into focused modules:

- `AuthModule`: username login, user lookup, session token creation, HTTP auth guard.
- `ChatModule`: room CRUD, message history, message creation, presence, in-process chat events, and Socket.io gateway.
- `DatabaseModule`: Drizzle database connection and schema bootstrap.

REST controllers do not directly emit WebSocket events. Message creation and room deletion publish in-process events. The gateway subscribes to those events and broadcasts to Socket.io rooms.

## Session Strategy

Login is idempotent by username. If the username exists, the existing user is returned; otherwise a new user row is inserted.

For every login, the server generates a fresh opaque token with 32 random bytes encoded as base64url. The token is stored in memory with a 24-hour expiry.

HTTP requests use `Authorization: Bearer <sessionToken>`. The guard validates the memory session first, then confirms the user still exists in PostgreSQL.

WebSocket connections provide the same token as a query parameter. Invalid or expired tokens are rejected and disconnected with code `401`.

## Real-time Fan-out

The REST message endpoint:

1. Validates the room.
2. Trims and validates the content.
3. Persists the message with Drizzle.
4. Publishes a `message:new` event through an in-process event bus.

The gateway receives that event and emits to all sockets in the Socket.io room. Room deletion follows the same path using `room:deleted`.

## Presence And Socket State

Presence is memory-backed:

- `socketId -> { roomId, userId, username }`
- `roomId -> username -> socketIds`

This handles multiple tabs for the same username. A username is removed from the active set only after their last socket leaves.

## Single-instance Capacity Estimate

A single Node.js instance should handle roughly 5,000 to 10,000 mostly idle WebSocket connections on a modest container, assuming message volume is moderate. For active chat traffic, a safer estimate is about 1,000 to 2,000 concurrent users per instance.

These numbers are estimates; real capacity should be measured with k6 or Artillery against the deployed environment.

## Scaling To 10x Load

To scale by 10x, this memory-only version would need shared infrastructure again:

- Move sessions and presence to a shared store.
- Add a cross-instance Socket.io adapter.
- Add PostgreSQL connection pooling with PgBouncer.
- Use managed PostgreSQL with read replicas for history-heavy workloads.
- Replace startup schema creation with managed migrations.
- Add rate limits per session/user/room.
- Add structured logs, metrics, and tracing.

## Known Limitations

- Sessions, presence, and event fan-out are in memory, so they are lost on restart.
- This version is single-instance only; multiple instances will not share sessions or room state.
- The project uses startup schema creation for local convenience instead of a formal migration history.
- There is no rate limiting or spam protection yet.
