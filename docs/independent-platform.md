# Independent platform foundation

This document describes the first-party backend and its separate login page. It makes no requests to Mobstudio.

## Implemented

- `GET /api/v1/status`: independent API status.
- `POST /api/v1/accounts`: account registration using a unique username and password.
- `POST /api/v1/sessions`: account login.
- `POST /api/v1/sessions/recovery`: sign in using a character recovery code.
- `DELETE /api/v1/sessions/current`: revoke the current session.
- `GET /api/v1/account`: return the signed-in account.
- `GET /api/v1/characters`: list characters owned by the signed-in account.
- `POST /api/v1/characters`: create a character and issue its recovery code once.

Passwords are stored as salted scrypt hashes. Session and recovery codes are stored as SHA-256 hashes. Session cookies are HttpOnly and SameSite=Lax; production mode also marks them Secure.

## Source-backed login screen

The independent page is served by Express at `/` and `/independent/`. The GitHub Pages deployment remains a static build and does not provide the API; the independent login requires the Express host and PostgreSQL. Its entry screen and recovery sheet follow the verified Android layout `ac_galaxy_login.xml`: empty-state message, create-character action, existing-account action, character-list heading, add-character action, recovery-code input limited to 10 characters, Continue and Forgot recovery code labels.

The original Android registration activity contains only a WebView container. The actual registration form and its fields are not present in the supplied APK. The page therefore does not fabricate a registration form. The create-character action explains this limitation until source material for that form is available.

The original APK states a 10-character recovery-code limit. The independent platform currently issues 10-character uppercase alphanumeric codes; this alphabet is an explicit first-party implementation choice, not a claim about the original server.

## Database setup

Set `DATABASE_URL` and, if required by the provider, `DATABASE_SSL=true`. Then run:

```bash
npm install
npm run db:migrate
npm test
npm start
```

The migration runner creates a `schema_migrations` table and applies numbered SQL migrations once. Migration 001 creates account/character tables; migration 002 adds a hashed recovery-code column. Both are additive.

## Limitations

- Account routes return HTTP 503 until PostgreSQL is configured and reachable.
- Registration UI is not implemented because the actual form is not present in the APK.
- Recovery-code recovery, rate limiting, moderation, planets, rooms, presence and chat are not implemented yet.
- The API does not contact or impersonate Mobstudio services.
