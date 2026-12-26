# Galaxy 10.0.13 APK research notes

Research branch: `feature/unpack-galaxy-2`  
Source archive: `Galaxy 2.zip` from repository `main`  
Main package: `Galaxy-10.0.13.apk`

## 1. Extraction inventory

The archive contained three APKs. Their contents are extracted under `apk-contents/`:

| Package | Extracted files |
|---|---:|
| `Galaxy-10.0.13.apk` | 1,779 |
| `config.ru.apk` | 3 |
| `config.xxhdpi.apk` | 68 |

The main APK has 440 files under `assets/`:

| Asset group | Files |
|---|---:|
| Asset root | 94 |
| `aura/` | 5 |
| `dexopt/` | 2 |
| `hb/` | 186 |
| `rating/` | 20 |
| `smiles/` | 133 |

The APK also contains `classes.dex`, a binary Android manifest, compiled Android resources and native app layouts. The extracted XML resources are Android binary XML, not editable source XML.

## 2. Browser client architecture

Key files:

- `assets/browser_ios.js` — 186,492 bytes; bundled/minified JavaScript client bridge.
- `assets/browser_new.css` — 29,850 bytes; shared browser UI styles.
- `assets/smiles20.css` — 7,269 bytes; exact smile sprite positioning.
- `assets/jquery.js` — bundled jQuery.
- `assets/themes.json` — theme configuration.

The browser client explicitly supports Android, iOS and web platforms, and the language codes `ru`, `en`, `es`, `pt`.

The JS bundle is a WebView/native bridge, not the Galaxy server or the complete website source. It exposes browser navigation, POST/AJAX, image loading, socket forwarding, storage, notifications, photo selection, menus, bottom sheets and smile-picker functions. On iOS it calls native WebKit message handlers for navigation, storage, dialogs, bottom sheets and request signing.

The service base URL embedded in the client is `https://galaxy.mobstudio.ru/services/?`. The client adds the account ID and password to service requests and asks the native layer to produce the `X-Galaxy-Http-Sign` header. The signing implementation is delegated to the native app; this JavaScript file alone does not provide the server implementation or the complete signing logic. Do not copy this legacy authentication model into GPT Game.

The client also contains the original server artwork URL families, including `server_pics/hb/`, `server_pics/aura/` and `server_pics/rating/`. These are asset URL patterns, not proof that the server catalogue or its APIs are available from the APK.

## 3. Smiles: mapping confirmed

The archive contains both the individual WebP images and the original sprite sheet:

- `assets/smiles/smile_00.webp` through `smile_132.webp`: 133 images, each 48×48.
- `assets/smiles@2x.png`: 160×1360 pixels.
- `assets/smiles20.css`: defines IDs `s1` through `s133` as a four-column sprite grid, 40×40 source pixels per cell, displayed at 20×20 CSS pixels.

The first sprite cells were visually compared with the first individual WebP files and match. This confirms the sequential relationship for the inspected cells: sprite ID 1 corresponds to `smile_00.webp`, ID 2 to `smile_01.webp`, etc.

The `browser_ios.js` shortcode table contains 143 shortcode/alias entries mapping to 119 unique smile IDs (IDs 1–122). Its picker order contains exactly 90 unique IDs. The picker order is explicitly recorded in the source bundle and should be preserved rather than sorted numerically.

Relevant current GPT Game implementation: `gpt/public/galaxy-smiles.js` already contains the shortcode table and 90-item picker order. It expects individual images at `/assets/galaxy/smiles/smile_NN.webp`; those runtime files have not yet been copied into the active game branch. The current fallback therefore shows shortcode text if the image is missing.

## 4. Character and cosmetic artwork

The `assets/hb/` directory contains 186 transparent WebP images. Visual inspection of the contact sheet and filename patterns suggests:

- 96 numeric-named head/face/hair portraits;
- 89 `b...`-named clothing/body images;
- 1 `default_body.webp` placeholder.

This is a visual grouping, not a decoded official shop taxonomy. The assets have varied dimensions and should retain their original aspect ratios. Do not stretch them into a common rectangle.

Additional groups:

- `assets/aura/`: 5 aura/effect images.
- `assets/rating/`: 20 rating/rank graphics, including `super1.webp`–`super3.webp`.
- Character creator controls include `male1@2x.png`, `male2@2x.png`, `female1@2x.png`, `female2@2x.png`, `head1@2x.png`, `head2@2x.png`, `body1@2x.png`, `body2@2x.png`.

The source bundle contains image URL logic for the `hb`, `aura` and `rating` groups. Exact in-world offsets, layering order, animation timing and the meaning of every numeric graphic field still need to be established from the original character data and decoded client code. Filenames alone do not establish those semantics.

## 5. Android UI structure visible in resource names

The main APK includes layouts named:

- Entry and account: `ac_galaxy_login.xml`, `ac_galaxy_login2.xml`, `ac_galaxy_register.xml`.
- Browser shell: `main_browser.xml`, `main_panel.xml`, `ac_browser_webview.xml`, `ac_browser_webview_new.xml`.
- Planet and chat: `fr_planet.xml`, `fr_chat_list.xml`, `chat_messageview.xml`, `chat_messageview2.xml`, `chat_mymessageview.xml`, `chat_mymessageview2.xml`, `chat_join_part_view.xml`.
- Composer and smiles: `fr_input_text.xml`, `fr_emoticons.xml`, `emoticons_grid.xml`, `emoticons_item.xml`.
- Navigation and menus: `ad_nav_item_bottom.xml`, `ad_nav_item_profile.xml`, `nav_menu.xml`, `nav_rec_menu.xml`, `fr_action_menu.xml`, `fr_tabbed_menu.xml`.
- Profile: `profile_layout.xml`.

These names establish that the APK includes dedicated native layouts for the corresponding areas. Their exact view hierarchy and attributes still need AXML decoding; names alone are not enough to reproduce the screens precisely.

## 6. What this archive does not contain

This extraction does not include the Galaxy production backend, database schema, server-side account logic, complete server-rendered page templates, or a complete authoritative catalogue of planets, clothing, shop prices and game objects. The main APK's `classes.dex` has not yet been decompiled in this pass. The bundled browser JS is not a substitute for those missing server components.

No production authentication, payment or private server operation was attempted.

## 7. Recommended implementation sequence for GPT Game

1. Copy the 133 original smile WebP files into the runtime path expected by `galaxy-smiles.js`, then test inline rendering and the exact 90-item picker.
2. Import the original `hb`, `aura` and `rating` images into a separate asset namespace. Preserve source filenames and dimensions.
3. Decode the Android binary XML and decompile `classes.dex` for view IDs, resource mappings and client-side character assembly details.
4. Compare decoded character assembly with GPT Game's existing `yw1`/graphic-layer parser. Add only fields and offsets supported by evidence.
5. Keep GPT Game's own recovery-code authentication, server-authoritative movement, PostgreSQL schema and Socket.IO protocol. Do not transplant Galaxy credentials, request signatures or private service calls.

The active runtime remains separate from this research directory. No production deployment is implied by this report.
