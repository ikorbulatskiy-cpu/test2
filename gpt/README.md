# GPT · 2D browser game

Separate game project inside `test2/gpt/`. Existing files in the repository root and the NEXORA project are not modified.

## Current implementation

- Russian responsive browser client with character creation and recovery-code login.
- Original Galaxy 10.0.13 selector icons (male, female, head, body) are stored under `public/assets/galaxy/character-select/` and used in the character creation screen.
- Four original `hb` sprite samples (two head candidates and two clothing candidates) are stored under `public/assets/galaxy/hb/`; the creator previews and saves their asset IDs. Exact in-world layer offsets and full 186-file sprite integration are still pending source-level decoding.
- PostgreSQL persistence in the isolated `gpt_game` schema.
- Signed session tokens; recovery codes are stored as SHA-256 hashes and shown only once at character creation.
- Socket.IO presence, movement and persistent planet chat.
- Evidence-led world model in `public/world-engine.js`: characters, primary/auxiliary objects, group/object definitions, interior elements, object states and three rendering phases.
- Animation timeline model with frames, durations, ordering, looping and fixed final frame.
- Lazy sprite loader and normalized layer renderer. It can render imported `assetId` layers with local `x`, `y`, `width`, `height`, `opacity`, `rotation`, and `phase`; these are this project's normalized fields, not guessed meanings for Galaxy's opaque `pl0` integers.
- Explicit adapters for the researched packet layouts of `OBJ_ADD`, `OBJ_DEL`, `OBJ_MOVE`, `OBJ_POS_SET` and `WEATHER`.
- Authenticated server-side definition import at `POST /api/internal/world-definition` and command gateway at `POST /api/internal/world-command` (both require the private `WORLD_ADMIN_TOKEN` environment variable). Definition payloads are preserved as opaque JSON; accepted object commands are persisted and broadcast to online clients.
- Unknown packet layouts are rejected, not guessed. In particular, exact wire fields for `OBJ_STATUS_SET`, `OBJ_DEL_BY_TYPE`, dynamic `VIEW_SCRIPT` JSON and several menu commands still need further source-level verification.
- Asset metadata manifest: `public/assets/galaxy-10.0.13-manifest.json` (344 entries: 186 hb, 5 aura, 20 rating and 133 smiles).

## Automated checks

GitHub Actions runs the built-in Node.js test suite on changes under `gpt/`.

## Important asset status

The manifest records filenames, dimensions and visual classifications from the research catalogue. It does **not** contain the image binaries. No original Galaxy artwork is copied into this repository at this stage, and the 186 hb files are not treated as a verified shop taxonomy. The character layer parser and exact visual mapping still require the decoded APK resource files and the confirmed `yw1`/graphic-layer format.

## Run locally

Requires Node.js 20+ and PostgreSQL.

1. Set `DATABASE_URL`.
2. Set `SESSION_SECRET` to a random secret of at least 32 characters.
3. From this directory run `npm install`, `npm test`, then `npm start`.
4. Open the configured local port.

## Deployment

Deploy this directory as the service root. Configure `DATABASE_URL`, `SESSION_SECRET`, and optionally `PGSSLMODE=disable` for a local PostgreSQL instance.

## Research fidelity

This is an incremental implementation, not a completed Galaxy 10.0.13 recreation. Confirmed structures are implemented as reusable systems; undocumented protocol details, server-only catalogues, exact proprietary graphic placement and unprovided binary assets remain explicitly unresolved.
