# GPT · 2D browser game foundation

Separate game project inside `test2/gpt/`. Existing files in the repository root are not modified.

## Current implementation

- Russian responsive browser client with character creation and recovery-code login.
- PostgreSQL persistence in the isolated `gpt_game` schema.
- Signed session tokens; recovery codes are stored as SHA-256 hashes and shown only once at character creation.
- Socket.IO presence, server-validated movement, and persistent planet chat.
- Mobile pointer movement and desktop WASD/arrow-key controls.
- Additive database setup using `CREATE TABLE IF NOT EXISTS`.

## Run locally

Requires Node.js 20+ and PostgreSQL.

1. Create a database and set `DATABASE_URL`.
2. Set `SESSION_SECRET` to a random secret of at least 32 characters.
3. From this directory run `npm install` and `npm start`.
4. Open the configured local port.

## Deployment

Deploy this directory as the service root. Configure `DATABASE_URL`, `SESSION_SECRET`, and optionally `PGSSLMODE=disable` for a local PostgreSQL instance.

## Research fidelity

The implementation uses only the Galaxy 10.0.13 structures and command behavior established in the project research as reference points. It does not claim to implement undocumented packet formats, unknown asset IDs, or proprietary original art. The present world rendering is a replaceable engine scaffold; the verified original asset catalogue and exact visual mappings remain separate integration work.
