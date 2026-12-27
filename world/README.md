# Independent Social World Core

This directory contains a clean, independently implemented multiplayer backend. It does not import the captured Mobstudio web bundle, APK assets, or decompiled client modules.

## Included in this foundation

- PostgreSQL schema for accounts, sessions, characters, rooms, inventory, and persistent room chat.
- Nickname-based account creation with a one-time recovery code.
- Hashed recovery codes and hashed bearer sessions.
- Authenticated Socket.IO rooms, presence, bounded player movement, and persistent shared chat.
- Health endpoint that reports database connectivity.

## Setup

Use Node.js 22+ and PostgreSQL. Create a database, then apply the migration:

```bash
psql "$DATABASE_URL" -f db/migrations/001_initial.sql
npm install
npm test
npm start
```

Set `DATABASE_URL` in the hosting service. Set `ALLOWED_ORIGIN` to a comma-separated allow-list of browser origins when the web client is hosted on a different origin. Set `DATABASE_SSL=true` only when the database provider requires verified TLS.

This is a backend foundation, not a finished game client. Character customization screens, world artwork, item catalog, moderation tools, localization content, and full gameplay rules still need their own approved specifications and implementation.
