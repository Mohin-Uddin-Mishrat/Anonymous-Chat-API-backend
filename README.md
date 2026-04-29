# Anonymous Chat API

NestJS back end for anonymous username login, room management, persisted messages, and Socket.io real-time delivery.

## Stack

- NestJS + TypeScript
- PostgreSQL + Drizzle ORM
- Socket.io namespace: `/chat`
- Swagger docs: `/docs`

## Local Setup

```bash
npm install
copy .env.example .env
docker compose up -d
npm run start:dev
```

The API runs at `http://localhost:3000/api/v1`.

Swagger is available at `http://localhost:3000/docs`.

The app creates the required tables at startup when `AUTO_MIGRATE=true`. Set it to `false` in production if you prefer external migrations.

## Environment

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/chat` | PostgreSQL connection string |
| `AUTO_MIGRATE` | `true` | Creates tables/indexes on boot through Drizzle |

## REST Contract

Base path: `/api/v1`

All protected routes require:

```http
Authorization: Bearer <sessionToken>
```

Implemented endpoints:

- `POST /login`
- `GET /rooms`
- `POST /rooms`
- `GET /rooms/:id`
- `DELETE /rooms/:id`
- `GET /rooms/:id/messages`
- `POST /rooms/:id/messages`

Every HTTP response is wrapped:

```json
{ "success": true, "data": {} }
```

or:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable message"
  }
}
```

## WebSocket

Connect to:

```text
ws://localhost:3000/chat?token=<sessionToken>&roomId=<roomId>
```

Server events:

- `room:joined`
- `room:user_joined`
- `message:new`
- `room:user_left`
- `room:deleted`

Client event:

- `room:leave`

Messages are only sent through `POST /rooms/:id/messages`. The REST service persists the message, publishes an in-process event, and the gateway broadcasts it.

## Useful Commands

```bash
npm run build
npm run lint
npm run test
```

## Notes

- Session tokens are opaque 32-byte random tokens stored in memory for 24 hours.
- Active users and socket state are stored in memory.
- This version has no Redis dependency and is intended for single-instance runtime.
