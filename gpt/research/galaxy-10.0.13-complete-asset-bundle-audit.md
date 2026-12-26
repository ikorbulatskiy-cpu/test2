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


## Official FAQ and news: Authority, moderation and world systems

Primary official sources reviewed on 2026-12-26:
- FAQ: https://www.in-galaxy.com/faq
- Product news: https://in-galaxy.com/news
- Official web entry: https://galaxy.mobstudio.ru/web/

### Authority facts confirmed by the official FAQ

- Authority is a user status score measured in votes.
- Accumulating votes unlocks titles and additional capabilities.
- Titles can have visual effects ranging from a halo above the character to an aura around it.
- The FAQ lists buying Authority stars, winning games, completing quests and inviting users through a referral link as ways to increase Authority.
- Authority can govern the maximum duration for which a user can send another user to Prison.
- Prison is a separate planet; a jailed character cannot leave until the sentence ends.
- The FAQ warns that unjustified imprisonment can be reported to moderators and can itself be punished.
- The FAQ describes moderators as regular community members granted additional powers after extended participation and a selection process. They review reports and are accountable for decisions.

### Officially published Authority thresholds and benefits

The May 19, 2026 news post documents these thresholds for specific new privileges:

| Title shown by official news | Authority votes |
|---|---:|
| Всемогущий | 5,000+ |
| Мистер / Мисс Вселенная | 10,000+ |
| Легенда | 50,000+ |
| Премьер | 100,000+ |
| Страж | 500,000+ |
| Император / Императрица | 1,000,000+ |
| Повелитель / Повелительница | 5,000,000+ |
| Хранитель / Хранительница | 10,000,000+ |
| Бессмертный / Бессмертная | 50,000,000+ |
| Великий / Великая | 100,000,000+ (published in the Nov 6, 2025 feature update) |

These are thresholds attached to the named benefits in those dated news posts. They are not a complete rank ladder and must not be used to invent the missing lower titles, exact progression formula, or all privileges.

### Specific benefits documented by the official news

- 5,000+: up to 100 favorite planets.
- 10,000+: improved Lucky Stars lottery prizes, including chances for new auras and Authority rubies/diamonds.
- 50,000+: up to five favorite-gift and collection pages in Info.
- 100,000+: better Daily Tasks rewards.
- 500,000+: additional daily seasonal currency for VIP-card holders during events.
- 1,000,000+: improved lockpick chest odds.
- 5,000,000+: special comment effect.
- 10,000,000+: title badges next to the nickname; the news says 15 badge variants with eligibility conditions.
- 50,000,000+: ability to hide online and last-active status; additional privacy controls and improved prizes on selected game planets are described in the Nov 2025 update.
- 100,000,000+: ability to imprison a user with any Authority in the Cell feature, according to the Nov 2025 update.

### Official world and social-system scope

The FAQ confirms:
- Planets are chat rooms with up to 50 simultaneous users; users can create their own planets.
- Characters can be customized and upgraded.
- Pets can be accompanied on planets and require feeding/care; the FAQ states the catalog has grown beyond 500 pets.
- Clans have their own journal/blog; a user can join one clan and follow multiple clans.
- Games include Cannons & Barrels and event quests; games can award Authority.
- The product includes a built-in currency, gifts, and paid content.
- Recovery codes consist of Latin letters and digits; the FAQ says accounts inactive for 60 days may be reset, and never-funded characters may be deleted after 45 days.
- The FAQ describes the moderator/report system and the rules against abuse, threats, prohibited content and fraud.

This is product behavior documented by Mobstudio's own FAQ/news, not a recovered implementation. It must guide the parity checklist, while exact API fields, server formulas, permissions and DEX method wiring still require technical evidence.
