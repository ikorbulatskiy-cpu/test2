# Galaxy 10.0.13 — complete supplied asset bundle and public-source audit

Audit date: 2026-12-26
Target: `gpt-game-foundation`
Target asset directory: `gpt/public/assets/galaxy/`

## Supplied archive: verified

Archive: `Galaxy 10.0.13 original assets ready.zip`
Size: 980,536 bytes
SHA-256: `aebc85f608e6cba4af81a9a1c89e0fe21fb7675ead0726ebcf5a96a02e1d60ad`

The ZIP contains 434 entries: 433 manifest-listed files plus `ASSET-MANIFEST.json`.
All 433 manifest-listed paths exist and every SHA-256 digest matches.

| Group | Files | Bytes |
|---|---:|---:|
| hb | 186 | 347,050 |
| smiles | 133 | 178,370 |
| aura | 5 | 50,762 |
| rating | 20 | 16,866 |
| Root-level browser/UI resources | 89 | included in manifest total |
| **Total** | **433** | — |

The 89 root-level resources include original browser styling and UI images: `browser_new.css`, `smiles20.css`, character selection images, checkboxes, radio buttons, switches, pagination arrows, weather/planet effects, composer images and other controls. This archive is a separate, larger inventory from `galaxy-10.0.13-manifest.json`, which lists only the 344 hb/aura/rating/smiles resources.

## Newly verified smile-sheet mapping

The supplied `smiles20.css` directly references `smiles@2x.png` as a sprite sheet, with 20-by-20 CSS cells and a declared 80-by-680 background size. It defines classes `.s1` through `.s133` and their exact background positions. The archive also contains 133 individual WebP files named `smiles/smile_00.webp` through `smiles/smile_132.webp`.

These are two distinct representations in the supplied archive. The CSS sprite-sheet mapping is direct source evidence; the individual WebP files should not be substituted for the sprite sheet without tracing the original browser/client path.

## Existing repository state

The checked Git tree on this branch contains a small subset of image files under `gpt/public/assets/galaxy/`; it does not contain the full 433-file bundle. The existing installer `gpt/scripts/install-galaxy-assets.js` extracts the supplied ZIP, requires `ASSET-MANIFEST.json`, verifies every listed SHA-256, then copies the files into `public/assets/galaxy/`. The install command is already declared as `npm run assets:install` and accepts the archive path.

The verified archive is available in the ChatGPT working session, but this audit does not claim it has been committed to GitHub or deployed. The actual binary transfer remains outstanding.

## Public Galaxy feature evidence

The official public web entry is `https://galaxy.mobstudio.ru/web/`. Its currently indexed page exposes character creation/login and planet selection. Public app-store listing text describes these product areas: Planets/chat rooms, character appearance and clothing, Authority progression, games, seasonal events, pets, gangs, and social services including Ask Me and WatsUp.

This is a feature inventory, not evidence of private server implementation or exact protocol contracts. Public web search did not expose Mobstudio's server source, full game protocol, authority formulas, moderation/admin rules, or all remote asset catalogs.

## Confirmed client/runtime evidence already recorded in this repository

- Main planet screen and toolbar IDs are mapped in `galaxy-10.0.13-layout-map.md`.
- Composer order and original drawable names are mapped in `galaxy-10.0.13-toolbar-composer-resources.md`.
- The APK DEX action dispatcher includes `billing`, `get`, `join`, `post`, `photo`, `pickphoto`, `extlink`, `register`, `recover`, `clientsettings`, `back`, and `exit`. This list alone does not define each payload or side effect.
- The registration WebView endpoint is `https://galaxy.mobstudio.ru/services/?a=user_reg`; its HTML form and request/response schema remain unverified.
- The character pipeline references `yw1.g()`, `rf`, `gz1`, `pl0`, `i41`, and `xw1`. The complete parser grammar and layer composition contract remain unresolved.
- The researched aura rating thresholds are documented in `galaxy-10.0.13-character-runtime.md`; that mapping does not establish placement, dimensions, draw order, or animation.

## Remaining evidence gates

1. Install the complete supplied ZIP in the repository and verify the resulting Git tree contains all 433 assets with matching digests.
2. Trace `smiles20.css` and the actual browser resource path to determine whether the original browser uses the sprite sheet, individual WebP images, or both.
3. Retrieve and inspect the live public web bundles and their referenced static resources; distinguish public client files from private APIs.
4. Continue DEX/Smali tracing for the authority progression, aura rendering, profile, inventory, shop, planet controls, and navigation.
5. Capture or recover server-fed examples before implementing opaque character payloads, action payloads, or ranking/authority rules.

No missing asset, API response, server-side rule, label, or click action is synthesized in this audit.


## Additional public-source findings (2026-12-26)

The Google Play listing for package `ru.mobstudio.andgalaxy` describes the following currently advertised feature families:

- Planets and public/private chat.
- Character appearance, costumes, clothing, hairstyles, Shop and Wish List.
- Authority progression, Authority stars/gems, Lucky Stars and Achievements.
- Strategy and intellectual games, including special Game Planets and Cannons & Barrels.
- Seasonal events and event currency/quest games.
- Pets, gangs, Find a Match, Gifts, Ask Me and WatsUp.

The 10.0.13 release notes reproduced by APKFab state: new navigation, chat composer moved below the planet, full-screen main menu, night mode for the chat window, color themes, a new Main section, and new smiles/emotions. This gives a concrete 10.0.13 parity checklist; it does not provide implementation source or backend contracts.

Public version indexes identify package `ru.mobstudio.andgalaxy`, version `10.0.13`, versionCode `10001300`, with the XAPK/APKS release distributed around September 2026. Third-party APK mirrors are discovery references only; before treating a downloaded package as authoritative, compare its package ID, versionCode, signing certificate and file digest against a trusted store build.

References:
- Official Google Play listing: https://play.google.com/store/apps/details?id=ru.mobstudio.andgalaxy
- Official Galaxy web client: https://galaxy.mobstudio.ru/web/
- APKFab version 10.0.13 release notes and package metadata: https://apkfab.com/ru/anonymous-chat-rooms-galaxy/ru.mobstudio.andgalaxy
- APKCombo version history: https://apkcombo.com/galaxy/ru.mobstudio.andgalaxy/old-versions/

## Important distinction for "authority" and "aura"

The public product description confirms Authority as a progression system with stars/gems and unlockable benefits. The APK-derived runtime research confirms only the five aura image paths and the rating-to-aura threshold mapping. It does not establish that Authority rank, rating score, aura, and visual authority badge are the same data field. They must remain separate until the DEX model bindings and server responses prove their relationship.
