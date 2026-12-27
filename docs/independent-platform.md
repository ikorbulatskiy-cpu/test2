# Independent platform foundation

This document describes the first-party backend. It is separate from the captured official web client and makes no requests to Mobstudio.

## Implemented in this branch

- `GET /api/v1/status`: reports the independent API status.
- `POST /api/v1/accounts`: creates an account using a unique username and password.
- `POST /api/v1/sessions`: verifies credentials and creates an opaque 30-day session.
- `DELETE /api/v1/sessions/current`: revokes the current session.
- `GET /api/v1/account`: returns the signed-in account.
- `GET /api/v1/characters`: lists characters owned by the signed-in account.
- `POST /api/v1/characters`: creates another character for the signed-in account.

Passwords are stored as salted scrypt hashes. Session tokens are random, stored only as SHA-256 hashes, and sent in HttpOnly, SameSite=Lax cookies. Production mode also marks cookies Secure. SQL uses parameterized queries.

## Account rules currently implemented

- Username: 3-24 Latin letters, digits or underscores; stored lowercase.
- Password: 8-128 characters.
- Character: first name, last name and gender are required; appearance and starting clothing are JSON objects.
- One account can own multiple characters.

These are the current independent platform rules, not claims about the private Mobstudio backend.

## Database setup

Set `DATABASE_URL` and, if required by the provider, `DATABASE_SSL=true`. Then run:

```bash
npm install
npm run db:migrate
npm test
npm start
```

The migration runner creates a `schema_migrations` table and applies numbered SQL migrations once. It does not modify any other database schema.

## API limitations

- Account routes return HTTP 503 until `DATABASE_URL` is configured and the database is reachable.
- There is no account-recovery flow, email/phone verification, character deletion, character selection state, or web registration interface yet.
- Rate limiting, abuse monitoring, moderation and operational backup policy are not implemented yet.
- The API foundation does not implement planets, room membership, presence or chat.

## Source and behavior limits

Public Galaxy materials establish user-facing concepts, but they do not disclose the original server implementation or its complete rules. The independent platform uses its own explicit data model. It does not impersonate Mobstudio services or reuse private server protocols.
