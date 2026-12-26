# Galaxy 10.0.13 web-client source map

This note records only facts verified from the extracted APK and repository files.

## Source layout findings

Decoded from the APK's binary Android XML resources:

- `res/layout/ac_galaxy_login.xml`
  - Root: `androidx.constraintlayout.widget.ConstraintLayout`.
  - Empty-account state: `login_empty_icon`, `login_empty_title`, `login_empty_divider`, `login_empty_new_character`, `login_empty_recovery`.
  - Saved-account state: `login_main_list_title`, `login_main_list`, `login_divider`, `login_main_recovery`.
  - Recovery overlay contains a text input and two text actions.
- `res/layout/ac_galaxy_login2.xml`
  - A separate login/account-list layout with an image area, account RecyclerView, empty-state view, and recovery-code input.
- `res/layout/ac_galaxy_register.xml`
  - The registration screen is a `ru.mobstudio.andgalaxy.browser.ui.widget.GalaxyWebView`.
  - The image and two text views in this layout are initially `GONE`; the actual registration content is web content, not a native registration form.
- `res/layout/main_browser.xml`
  - Browser shell is `GalaxySwipeRefreshLayout` containing `GalaxyWebView`.
- `res/layout/fr_planet.xml`
  - Planet surface is the native `ru.mobstudio.andgalaxy.views.planetview.PlanetView`.
- `res/layout/fr_chat_list.xml`
  - Chat is `ru.mobstudio.andgalaxy.views.ChatView`; the XML includes the chat list and a small overlay view.
- `res/layout/fr_emoticons.xml`
  - A six-column Android `GridView`.
- `res/layout/emoticons_grid.xml`
  - The grid is an Android `GridView` with source-defined spacing and cell width.
- `res/layout/emoticons_item.xml`
  - Each picker cell is a clickable `LinearLayout` with an `ImageView`.

## Browser bridge evidence

The extracted `assets/browser_ios.js` is the APK's browser bridge bundle. It explicitly supports the platform values `android`, `ios`, and `web`, and Russian, English, Spanish, and Portuguese language codes. It contains web-page actions for registration and recovery, including `sendRegister` and `recoveryCode`. The bridge's default service URL is `https://galaxy.mobstudio.ru/services/`.

This confirms that registration content and a number of account flows are web-delivered. The APK does not contain the production service's server templates or its backend.

## Original resource serving in GPT Game

The Express server now serves the extracted source tree from inside `gpt/`:

- `/assets/galaxy/*` falls back to the original APK `assets/` directory after checking `gpt/public/assets/galaxy/`.
- `/assets/galaxy-source/*` exposes the same original APK `assets/` directory.
- `/assets/galaxy-res/*` exposes the extracted APK `res/` directory.

This makes the original 10.0.13 image/font/script resources available to the web client without replacing the existing PostgreSQL, recovery-code authentication, Socket.IO, or world server.

## Still unresolved

- Exact user-facing text for Android resource IDs requires decoding `resources.arsc`.
- Full registration HTML and its styles/scripts are served by Mobstudio's production web service and are not included in the APK archive.
- Exact original web registration flow cannot be reconstructed from the APK alone.
- The APK's private signing/authentication protocol is not reused by GPT Game.
- Native Android `PlanetView` rendering and all proprietary server-driven world data are not equivalent to a browser canvas; only the verified data/asset portions should be ported.

## Rebuild rule

Do not replace unresolved text, registration screens, backgrounds, menus, or interaction sequences with invented equivalents. Decode or locate the original source first, then port the verified behavior to the browser.

## Exact account-entry screen resources

The APK's `ac_galaxy_login2.xml` is the account-entry layout with:

- `logo_title` image at the top, with a 72dp source height.
- A `My characters` title and the saved-character RecyclerView.
- A 52dp `Create character` button.
- A separate `I have an account` action beneath it.
- The empty-character panel is present in the layout but marked `GONE` in the decoded XML.
- The create button drawable is `bu_start_register.xml`: solid `#58BA56`, 52dp high, 20dp corner radius.
- The secondary action uses `login_user_item_bg.xml`: `#414859` with 20dp corners.
- The empty-state icon is the APK vector `login_empty_icon.xml` (72dp square).

The resource table maps these original English labels:
- `CLIENT_TEXT_444`: “My characters”.
- `CLIENT_TEXT_273`: “Create character”.
- `CLIENT_TEXT_445`: “I have an account”.
- `CLIENT_TEXT_485`: “Create a new character or enter your recovery code”.
- `CLIENT_TEXT_283`: “Add another character”.
- `CLIENT_TEXT_275`: “Recovery code”.
- `CLIENT_TEXT_467`: “Forgot recovery code”.
- `CLIENT_TEXT_84`: “Continue”.

The browser APK's DEX contains the registration service action `a=user_reg`, and the registration activity layout itself contains a full-screen `GalaxyWebView`. Therefore the registration form's HTML/CSS and its full field sequence are server-delivered, not bundled in the APK. The browser bridge exposes `sendRegister`, `recoveryCode`, and `getRegInf`. The actual production page source was not included in the archive.

## Web-port boundary

The browser main-account screen now uses the original `logo_title.png`, the original `ac_galaxy_login2` content order, and the original source labels translated to Russian. The existing GPT Game account API remains the backend for its characters. The account creation form in GPT Game is still an adaptation of that backend, not a claim that the remote Mobstudio registration HTML has been recovered.


## Imported original APK assets

The original files from `Galaxy-10.0.13/assets/` are now committed under `gpt/public/assets/galaxy/`. The import reused the original Git blob objects from the extracted APK tree; it did not redraw, recompress, rename, or synthesize the files.

Verified import inventory:
- 438 source asset files present in the browser public directory.
- 186 files in `hb/`.
- 5 files in `aura/`.
- 20 files in `rating/`.
- 133 individual files in `smiles/`.
- Remaining root-level images, stylesheets, scripts, and supporting assets are preserved at their original relative paths.
- The two `assets/dexopt/` profiling files were not copied because they are runtime profiling metadata, not browser assets.

The existing `express.static(public)` middleware serves these committed files at `/assets/galaxy/*`. The original APK source and resource fallback routes remain available. No database, authentication, Socket.IO, or world-server code was changed by this asset import.


## Original smile picker in the browser client

The existing source-verified shortcode registry and 90-ID picker sequence from the Galaxy 10.0.13 client are now loaded by the GPT Game browser client from `gpt/public/galaxy-smiles.js`.

- The registry retains the source aliases and numeric IDs; the picker sequence is the original ordered list, not a newly arranged selection.
- Picker images load from the imported original files at `/assets/galaxy/smiles/smile_00.webp` through `smile_132.webp`.
- The composer smile button opens the six-column picker. Selecting a smile inserts its original shortcode into the message input.
- Incoming chat text is rendered as text nodes plus the corresponding original image, not injected as HTML.
- The source CSS confirms the original inline smile display size is 20 × 20 CSS pixels. The picker uses the original six-column structure; exact native Android cell metrics are not inferred for the browser.

The GitHub Actions run for commit `930d0dfcf057ab053ae409f1ce0f265989f785d4` completed the syntax checks and test step successfully.


## Original chat and profile-related Android layouts

Decoded binary XML from the Galaxy 10.0.13 APK confirms these structures:

- `chat_messageview.xml`: incoming message row uses a ConstraintLayout, a 40dp-class avatar ImageView in a 52dp-class frame, a message container with minimum/maximum width constraints, a bold single-line nickname, message text, a light-weight timestamp, and an overlay ImageView.
- `chat_messageview2.xml`: alternate compact incoming row uses the same avatar/frame and message content hierarchy in LinearLayouts.
- `chat_mymessageview.xml` and `chat_mymessageview2.xml`: outgoing messages use a right-aligned layout, message text and timestamp, and the same avatar/frame family. The compact layout also includes a delivery/status image.
- `chat_join_part_view.xml`: system join/leave text is centered in a ConstraintLayout using the original NonClippableTextView.
- `ad_nav_item_profile.xml`: navigation profile header uses a 300dp × 156dp-class card, a cover image, a dark overlay, a 80dp avatar frame, a name, a three-line description, and a bottom currency/balance row.
- `nav_menu.xml`: profile navigation is a collapsing app-bar with cover art, toolbar, nickname, two-line description, currency row, and a list below.
- `profile_layout.xml`: compact profile/balance widget contains an avatar, a bottom currency strip, balance text, and a trailing icon.
- `fr_action_menu.xml`: action menu is a centered vertical card with a header (avatar, title, description), optional four-column action strip, list area, and bottom action.
- `fr_tabbed_menu.xml`: tabbed menu is a centered vertical card with two equal-width tabs, a list area, and bottom action.
- `fr_input_text.xml`: text-entry dialog uses a centered CardView, optional title row, EditText, and two uppercase text actions.

The browser chat rows now carry the decoded source-layout identity and preserve the public character appearance object in the real-time event, matching the appearance already returned by chat history. The visual row structure and source-derived spacing are updated without fabricating profile fields or avatar art. The original default user-picture resource remains the fallback when the backend has no avatar URL.

The profile/menu layouts above are structural evidence only. The APK layout XML does not establish all menu labels, profile data fields, actions, or server responses; those are not fabricated in the browser client.


### Profile/navigation browser adaptation boundary

The profile cover now uses the original APK resource `nav_item_profile_bg0.jpg` through the APK-resource static route, and the original `default_userpic.png` is used as the avatar fallback. The web profile displays only fields already present in GPT Game's public character object: nickname, gender, and character ID. It deliberately omits the original navigation currency/balance row because the current GPT Game API does not expose a corresponding balance field. The profile and menu actions are GPT Game browser navigation, not a claim that the APK's server-driven menu actions or labels have been recovered.


## Original character avatar rendering

The profile header and chat rows now attempt to render the original layered character appearance from the public appearance payload (yw1, i, l, and decoded state fields). The browser uses the existing Galaxy 10.0.13 graphic-block decoder, original hb/ image assets, and the same I41 placement calculation and layered sprite renderer used by the world. The avatar crop is calculated from loaded source-image bounds rather than hard-coded character dimensions. If appearance data is absent, incomplete, or references unavailable resources, the original APK default user-picture remains the fallback. No appearance values or body parts are fabricated.


## Other-character profile entry

Chat message rows now expose a profile action through the nickname and avatar. The profile uses only data already present in the authenticated character payload or chat record: character ID, nickname, gender, and the original appearance descriptor. Historical chat loading selects the existing character gender and appearance alongside the message; live chat emits the same fields. The self-only logout action is hidden for other characters. No friend, gift, block, or other server action has been added because the APK layouts alone do not establish the corresponding backend behavior or permissions.


## Current browser room adaptation (project layout, not native APK weights)

- The browser room keeps the native screen roles distinct: toolbar, chat list, native `PlanetView` surface, composer, and six-column smile panel.
- Incoming/outgoing chat rows retain the APK layout identities `chat_messageview` and `chat_mymessageview`. The avatar is nested inside a 52dp-class frame and rendered at 40dp-class size, based on the decoded XML map.
- Default dark-theme color tokens are copied from `assets/themes.json` (themeId 1, `darkColors`).
- The 64% chat / 36% world split is a GPT Game composition requested for this browser adaptation. It is not represented as a recovered Android `fr_planet.xml` weight or an original Galaxy measurement.
- The source XML establishes that the planet surface is a custom native `PlanetView` and the chat list is a custom native `ChatView`; their complete internal rendering logic is not in the layout XML. The browser canvas therefore remains a port of the available world model, not an exact reproduction of the native renderer.


## Browser world-layer rendering follow-up

- The world engine already stored explicit project render layers on objects, and the asset registry already had a phase-aware `drawLayers` renderer.
- The browser room callback previously invoked only the character-specific Galaxy sprite renderer. As a result, saved world-object render layers were not sent to the asset renderer at all.
- The callback now renders explicit stored layers through the original APK asset registry in each phase, then renders the character-specific `yw1.g` sprite groups.
- These `renderLayers` records are GPT Game-owned JSON payloads. They are not represented as a decoded Mobstudio object-definition schema.
- The regression suite checks that a known asset layer is drawn at the object's world position plus its explicit layer offset, and that the browser room wires this renderer into the planet pass.
