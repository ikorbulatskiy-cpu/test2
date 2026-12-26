# GPT Game reconstruction baseline

Status: source-backed browser reconstruction is in progress. This document replaces the earlier inventory-only baseline.

## Scope and safety

- Application root: `gpt/` only, except the GitHub Actions workflow that runs this application's tests.
- Production PostgreSQL schema and data remain unchanged.
- GPT Game recovery-code authentication, Socket.IO event contracts, and server-authoritative movement remain in place.
- NEXORA and other repository applications are out of scope.
- Galaxy APK assets and client code are evidence, not permission to copy private service credentials or undocumented backend behavior.
- Unknown fields, menu actions, server semantics, offsets, and gameplay mechanics stay opaque until verified.
- No production deploy or production database migration is part of this reconstruction.

## Verified source package

Source: Galaxy 10.0.13 APK extracted from the user-provided archive.

Verified client materials include:
- `assets/browser_ios.js`: WebView/native bridge.
- `assets/browser_new.css`: web-delivered browser-page styling.
- `assets/themes.json`: theme palettes, including Default Theme darkColors.
- `assets/smiles20.css` and 133 original smile images.
- `assets/hb/`, `assets/aura/`, and `assets/rating/` source resources.
- Binary Android layouts for login, registration WebView, browser shell, planet, chat rows, emoticons, menus, and profile.

The original 438 asset files have been copied without recompression or renaming into `gpt/public/assets/galaxy/`. The server also exposes the extracted APK assets and resources through dedicated static paths.

## Verified UI facts

- `fr_planet.xml` uses the native `ru.mobstudio.andgalaxy.views.planetview.PlanetView`.
- `fr_chat_list.xml` uses the native `ru.mobstudio.andgalaxy.views.ChatView`.
- `chat_messageview.xml` uses a 40dp-class avatar inside a 52dp-class frame, a message container, nickname, message text, timestamp, and overlay image.
- Outgoing rows have separate `chat_mymessageview` layouts.
- `fr_emoticons.xml` uses a six-column GridView.
- The APK's registration view is a full-screen GalaxyWebView; actual registration page markup is server-delivered and is not in the APK.
- Default Theme dark colors are read from `assets/themes.json`.

The browser implementation keeps native screen roles distinct. Its 64% chat / 36% world split is a requested GPT Game composition, not a recovered Android layout weight. The browser canvas is not claimed to reproduce the custom native PlanetView renderer exactly.

## Verified client data concepts

The source and client decoder establish concepts for characters, appearance graphic records, aura/emotion/crown-star channels, world group/object definitions, primary and auxiliary world objects, interior elements, object states, animation timelines, and weather.

The client command adapter implements only commands whose fields and transforms have been traced. Unsupported commands are rejected. Unknown record types and unparsed payload tails are retained as opaque data rather than guessed.

## Database boundary

The APK does not contain Mobstudio's production server implementation or SQL schema. The original database's physical table names, columns, SQL types, constraints, indexes, foreign keys, and transaction rules therefore remain unknown.

GPT Game's `gpt_game` PostgreSQL schema is application-owned. Its current tables are not labelled as Mobstudio's original schema. See `DATABASE-RECONSTRUCTION.md` for the confirmed concepts, current project tables, and evidence required before any migration.

## Automated checks

- GitHub Actions workflow: `.github/workflows/gpt-game-tests.yml`.
- Node syntax checks and the test suite run from `gpt/`.
- The source-reconstruction follow-up PR's workflow run completed successfully on commit `4b8e749db0cb209e08714ede4d3392d9a44f0e8a`.
- Railway preview services started healthy with an empty isolated PostgreSQL instance; this does not verify a production database or visual rendering.

## Next evidence required

1. Authoritative Mobstudio server schema or a documented server contract before claiming the original DB has been reconstructed.
2. Further decoding of native layout attributes and DEX call sites before reproducing additional room controls or world behavior.
3. Captured/authorized reference behavior for server-driven planet state and native PlanetView rendering.
4. Visual review in the browser preview; automated health status alone is not a visual comparison.

