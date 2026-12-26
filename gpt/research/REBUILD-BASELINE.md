# Rebuild baseline: evidence register

Status: source inventory started; runtime rewrite has not started.

## Non-negotiable boundaries

- Application root: `gpt/` only.
- Existing PostgreSQL schema and data remain unchanged.
- Existing recovery-code authentication remains the GPT Game authentication system.
- Existing Socket.IO event names and payload contracts remain authoritative until independently verified tests demonstrate otherwise.
- Existing server-authoritative movement remains server-owned.
- NEXORA, repository root application files and production deployment are out of scope.
- Galaxy APK assets and client code are evidence, not permission to copy Galaxy's private server protocol or credentials.
- No UI text, buttons, routes, actions, object semantics, offsets or game mechanics may be introduced unless supported by a decoded source resource, observed client behavior or existing GPT Game contract.

## Verified source inventory

Source package: Galaxy 10.0.13 APK extracted from `Galaxy 2.zip`.

Main APK extracted entries: 1,779. The two Android configuration APKs were also extracted separately (3 and 68 entries).

Main APK evidence:
- `assets/browser_ios.js` (186,492 bytes): minified WebView/native bridge.
- `assets/browser_new.css` (29,850 bytes): browser UI CSS.
- `assets/smiles20.css` (7,269 bytes): sprite map for 133 smile IDs.
- `assets/smiles@2x.png` (160 × 1360): original smile sprite sheet.
- `assets/smiles/smile_00.webp` … `smile_132.webp`: 133 individual images.
- `assets/hb/`: 186 character/cosmetic images.
- `assets/aura/`: 5 images.
- `assets/rating/`: 20 images.
- Android layouts include login/register, browser shell, planet, chat rows, composer, emoticons, menus and profile layouts. The extracted XML is binary AXML and has not yet been decoded.

## Verified smile mapping

The Galaxy client contains:
- 143 shortcode/alias records;
- 119 unique sprite IDs;
- IDs in the range 1–122;
- an exact picker sequence of 90 unique IDs.

The current implementation on `feature/galaxy-smiles-picker` was compared with the APK table. The picker sequence matches exactly. Two backslash aliases were corrected in commit `30c771f77177d12a7bda96fd4e8a8bbd67e08214`. This comparison is source-to-source; it does not mean the individual WebP runtime files are already installed in the app.

## Existing GPT Game baseline inspected

Files reviewed on `gpt-game-foundation`:
- `gpt/server.js`
- `gpt/public/index.html`
- `gpt/public/styles.css`
- `gpt/public/game.js`
- `gpt/public/world-engine.js`
- `gpt/package.json`
- `gpt/README.md`

The backend already owns character persistence, recovery-code authentication, Socket.IO presence/chat/movement, and world command processing. Those are retained. The present browser HTML includes elements whose exact Galaxy correspondence is not yet established from decoded AXML. Such elements must not be treated as verified simply because their IDs or labels look plausible.

## Unresolved evidence

1. Decode Android binary XML to recover actual view hierarchy, dimensions, constraints, visibility, text resources and drawable references.
2. Decompile `classes.dex` to trace Android-side WebView setup, native bridge calls, layout construction and character rendering.
3. Recover the exact source order and dimensions of every character graphic layer; visual filenames alone do not prove layering or offsets.
4. Distinguish browser page UI from Android-native UI. The APK contains both; they must not be merged into one invented screen.
5. Establish which client-side behaviors can be reproduced without Galaxy's unavailable server responses.

## Rebuild rule

Rebuild in evidence-backed slices. Each screen or behavior must carry a source reference (resource name, decoded view ID, JS function, CSS selector, captured asset, or existing GPT Game API contract) and an automated check. Unknowns stay explicitly unimplemented until evidence exists.

No production deployment, database migration, or authentication change is part of this baseline.
