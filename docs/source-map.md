# Source map: Galaxy Android 10.0.13

This map records references found directly in the supplied APK. It is not a claim that the original server implementation is included.

## Entry and recovery

APK layout: res/layout/ac_galaxy_login.xml

View IDs found in the binary XML:
- login_empty_icon
- login_empty_title
- login_empty_divider
- login_empty_new_character
- login_empty_recovery
- login_main_list_title
- login_main_list
- login_divider
- login_main_recovery

String resources found in resources.arsc:
- Create a new character or enter your recovery code
- Create character
- Enter recovery code
- Forgot recovery code
- Forgot recovery code?
- No characters
- No saved characters
- Recovery code contains 10 characters

The browser implementation translates these source labels into Russian. The recovery field length is 10 because that is the APK's stated limit.

## Room and chat

- res/layout/ac_galaxy_full.xml: main room container.
- Room view IDs found in the layout: ab_back_button, ab_planet_menu, panel_chat, panel_planet_parent, bottom_line, ab_planet_name, ab_user_number_online, bot_nav and bot_nav_item1 through bot_nav_item5.
- res/layout/fr_planet.xml: custom view class ru.mobstudio.andgalaxy.views.planetview.PlanetView.
- Chat row layouts: chat_messageview.xml, chat_messageview2.xml, chat_mymessageview.xml, chat_mymessageview2.xml.
- Chat event layouts: chat_actionview.xml, chat_myactionview.xml, chat_join_part_view.xml.

## Original web assets and bridge

The APK contains 445 files under assets/, including:
- browser_ios.js
- browser_new.css
- jquery.js
- themes.json
- smile and avatar/item asset folders

The original browser_ios.js exposes page helpers including sendRegister, sendPost, joinGalaxy, recoveryCode and sendToSocket. The first four registration/navigation helpers call methods on the native galaBrowser bridge. The socket helper delegates to the browser API implementation, which in the iOS build also reaches the native bridge. These are integration points supplied by the official app container, not implementations of the account or game services.

The APK does not contain a standalone HTML registration site or a drop-in browser implementation of the original backend. The web project therefore does not report successful login, registration or room connection until a compatible service is available.

## Build behavior

The GitHub Pages build preserves the APK's complete assets/ directory separately at public/web/original-source/apk-assets, Android layout/value resources at public/web/original-source/res, and all other decoded Android resource directories at public/web/original-resources. This includes drawable/mipmap resources and any animation, animator, font, raw, menu, navigation, color, XML or other resource directories present in the APK. The generated public/web/original-source/apk-resource-catalog.json indexes the extracted visual assets and records animation-related resource candidates. APK resources are not merged into the official web asset directory: the APK and web bundle contain overlapping filenames, so merging them would overwrite one source with another. The official web bundle's own resources remain under public/web/assets.

## Official web bundle: references verified in the captured JavaScript

The official web bundle at `/web/app.53a039abe21773fe7f99.js` contains these additional server-side URL templates and service references:

- `/services/?a=user_reg`
- `/services/?a=mainmenu_help`
- `/services/?a=pay_get_balance`
- `/services/?a=user_pics_ajax&users_ids=%1`
- `/services/obj_scripts/get_obj_view.php?id=%1&v=3`
- `/clients/api/v1/%1`
- `/services/css/browser-%1.css`
- `/services/js/browser-%1.js`
- `/server_pics/%1`
- `/server_pics/%1.png`
- `/server_pics/adn/2/s8/%2.png`
- `/server_pics/adn/2/svg/%2.svg`

The WebSocket client constructs its connection from the server-provided `uri` and `port` values and chooses `ws` or `wss` based on the client protocol. When the socket opens, the captured bundle sends an identification line in this format:

```text
:<locale> IDENT <kbv> -2 4030 1 2 :GALA
```

Here, `locale` and `kbv` are runtime values. This is evidence of the client-side opening handshake only; it does not provide the server's authentication rules, message handlers, persistence, room state or response logic. The actual WebSocket destination is supplied at runtime rather than being one fixed host and port in the captured bundle.

The capture script scans the official JavaScript bundle for literal static asset paths written as `/web/assets/...`, `./assets/...` or `assets/...`. URL templates containing numbered or brace placeholders are excluded because their concrete values are supplied dynamically by the original service. This does not turn the capture into a complete mirror of dynamic server content.

## Latest captured asset audit

The successful preview artifact for commit `e3a741584fd6fb619fca823a7a2f543d080ca71b` reports 106 discovered official web asset URLs, of which 103 were saved. The earlier, broader JavaScript scan produced 241 entries because it mistook bundled locale-module names for URLs; that matcher was narrowed and the resulting artifact was checked. The same artifact contains 1,300 inventory-tracked APK files, 12 captured external font resources, and an asset audit with zero integrity or missing-reference problems. The subsequent extraction update expands preservation to every decoded Android resource directory and creates a visual/animation resource catalog; that new catalog is not yet verified until its next build completes. The three remaining HTTP 404 responses are listed below and are explicitly recorded as expected official 404s. The remaining three official URLs returned HTTP 404 during that build:

- `/web/assets/themes/polygons/bg.png`
- `/web/assets/appstore@2x.png`
- `/web/assets/googleplay@2x.png`

The supplied APK asset directory also does not contain files with the two exact store-icon paths. The similarly named `themes/polygons_1/bg.png` and `themes/polygons_2/bg.png` are different paths; they are not substituted for the missing `themes/polygons/bg.png` without source evidence. The final Pages artifact for this commit completed both build and deploy jobs successfully.

## Remaining source boundary

The official web bundle references server APIs, dynamically selected browser scripts/styles, user pictures, object views, theme previews and a server-provided WebSocket destination. These are remote service resources, not static files embedded in the entry HTML. The current repository does not contain the Mobstudio server implementation or its data. A static mirror cannot reproduce those services by copying the public HTML bundle alone.

## Original client protocol references found by static inspection

The following command strings and client transitions were found in the captured JavaScript bundle. They document client behavior only; they are not a server implementation and have not been sent to the live service.

- Initial socket identification: `:<locale> IDENT <kbv> -2 4030 1 2 :GALA`.
- Recovery-code authentication request: `RECOVER <code>`.
- Saved-account authentication request: `USER <id> <password> <nick> <authCode>`.
- Post-authentication client requests: `FWLISTVER`, `ADDONS`, `MYADDONS`, `PHONE`.
- Room/channel entry uses `JOIN`.
- Private chat sends `PRIVMSG 0 <targetUserId> :<escaped text>`.
- The client treats `num999` as a signed-in response marker in the inspected code path.

The captured client appends CRLF to outgoing socket messages and parses server responses using IRC-like command framing. The actual command validation, authentication, user database, channel membership, moderation, persistence, presence and message delivery are implemented remotely and are not present in the supplied APK or static web bundle.

## Native application bridge boundary

The APK's `browser_ios.js` references the `galaBrowser` native bridge for actions such as registration, posting, joining the game, recovery and socket transport. Those bridge methods are supplied by the official mobile application container. Extracting the JavaScript does not extract the native iOS/Android implementation. The web capture therefore preserves the original references and does not replace them with guessed browser behavior.

## Publicly documented Galaxy behavior (official FAQ, checked 2026-12-27)

Official reference: https://web.in-galaxy.com/faq

The FAQ describes the following product rules and features. These are documented product facts, not inferred server implementation details:

- A Planet is a chat room; the FAQ states a Planet can contain up to 50 users simultaneously.
- A character can be used for chatting without completing a personal dating profile; the FAQ says a nickname and character are sufficient to use Planets and entertainment services.
- Each account has a unique recovery code made from Latin letters and digits. The FAQ instructs users to keep it private.
- The FAQ describes inactivity handling: after 60 days or more offline, a character is reset; if the account has never been topped up, it is deleted after 45 days of inactivity.
- Phone number linking is optional for registration and use, but is described as an additional account-recovery route.
- The FAQ publicly describes Planets, Authority, titles/effects, pets, gangs, games, events, Ask Me and WatsUp as product systems.

Official Google Play listing: https://play.google.com/store/apps/details?id=ru.mobstudio.andgalaxy

The store listing also describes Planets/chat rooms, private messages, character customization, gifts, games, events, pets, gangs and social services. Store descriptions are feature summaries, not protocol specifications.

## Source boundaries and implementation status

These public sources establish user-facing product behavior only. They do not reveal the private server code, database schema, complete request/response contract, anti-abuse rules, authorization checks, or all runtime asset URLs. No server behavior should be implemented from these descriptions alone. The static APK/web bundle analysis above remains the only source for the protocol strings documented in this file.

## Official update history checked 2026-12-27

Official update history: https://in-galaxy.com/news

The official news page states:
- On 11 February 2026, Android version 10.0 introduced updated navigation, moved the chat input panel below the planet, a full-screen main menu, a night chat theme, color themes, a new Home section, and new smileys/emotions. This is specifically an Android release note and must not be assumed to describe the web layout.
- On 14 July 2026, 29 new stickers were added to private messages.
- On 13 December 2024, the private-message service was updated with messages appearing without page reload, a typing status, recently used smileys/stickers and a page for all dialogue photos.
- On 24 September 2025, WatsUp posts changed to a seven-day retention period. The FAQ separately states that messages are stored for seven days; these statements refer to their respective product areas and should not be conflated.

These release notes are evidence of product features and dated changes, not implementation specifications. They do not establish the web client's exact DOM, API payloads or server protocol.

## Official browser session storage reference

The official privacy policy states that the browser version uses cookies to store authorization data as part of the service's security policy: https://www.in-galaxy.com/privacy

This confirms the existence and purpose of browser-side authorization cookies at a high level. The public policy does not specify cookie names, formats, expiration, refresh rules, CSRF protections or the server-side validation flow. Those details remain unknown and must not be guessed or replaced with a homemade session scheme.

## Additional server-response handlers mapped in the original JavaScript

A second static pass over the official bundle mapped the following inbound command handlers. The meanings below are limited to what the client code itself does:

- `haaapsi`: reads the first response parameter as an authentication code, enables the sign-in path and may continue with a locally saved account.
- `register`: reads three response parameters as the new user's ID, password and nickname, then stores the registration result in client state.
- `num900`: reads planet/channel metadata: name, capacity and an opened/closed flag, plus an optional mode value.
- `join`: parses a user's transmitted profile data, gender and appearance data, including color/image descriptors, then dispatches the user-joined event.
- `num366`: marks the first-join phase as complete in the client and dispatches the corresponding event.
- `privmsg`: receives a message, applies the client's local spam-text check and dispatches the message event.
- `ping`: responds with `PONG`.
- `js` and `css`: read a version/index parameter and dispatch the corresponding dynamic JavaScript or CSS update event.
- `num451`, `num452` and `num601`: display a server-provided message and sign the client out in the inspected code paths.

This mapping is useful for understanding what the original client expects from the remote server. It does not disclose the server's validation, exact response-generation rules, data storage or complete message schemas.

## Static Android movement and animation references

The full APK decode (including DEX-to-smali output) scanned 6,455 smali files. The first-party package contains these relevant classes:

- `ru.mobstudio.andgalaxy.views.planetview.PlanetView`: direct references to touch input, drawing/rendering and the planet view itself.
- `ru.mobstudio.andgalaxy.activities.AcGalaxyPlanet`: references to the planet view and Android property-animation APIs.
- `GalaxyWebView` and browser UI classes: touch and view handling for embedded browser content.

The bytecode report is generated as `public/web/original-source/apk-behavior-map.json`. Its scan also found Android animation/property-animation APIs and touch/rendering references across app and Android support classes. The broad totals include Android libraries, so they must not be interpreted as counts of Galaxy-specific animations.

The extracted resource catalog is `public/web/original-source/apk-resource-catalog.json`. The verified build indexed 1,723 APK files, including 605 visual assets, 63 `anim` resources, 40 `animator` resources and 68 drawable XML files containing animation-related tags. GIF/WebP files are listed as candidates only; extension alone does not prove that a file is animated.

## Client commands associated with room interaction

Static inspection of the original web bundle identifies these outgoing command forms:

- `JOIN [planet name]`: request room entry.
- `PRIVMSG 0 <target user id> :<escaped text>`: send a private/channel message through the client method inspected.
- `REMOVE <integer>`: the client derives the integer from half of the selected horizontal coordinate in its `moveUser` method.
- `T <target user id> 1`: typing notification.
- `OBJ_CMD <type> OBJ_DEF <type>`: request an object definition.
- `OBJ_ACT <type> <object id> <menu id> <action>`: object action.
- `OBJ_UACT <type> <menu id> <target user id> <parameter count> <parameters...>`: action directed at a user through an object.
- `MENU_CMD <action> <target user id>`: menu action.
- `ACTION <action id> <user id>`, `OP <user id>`, `DEOP <user id>`, `KICK <user id>`, `BAN <user id>`, `INVITE <user id>`: user actions exposed by the inspected client methods.
- `CLI_BACKGROUND` and `CLI_FOREGROUND`: application focus-state notifications.

The original bundle also sends `IDENT`, `RECOVER`, `USER`, `FWLISTVER`, `ADDONS`, `MYADDONS`, `PHONE`, `HISTORY`, `PONG`, `EMO` and `QUIT` in the inspected client paths.

Inbound handlers include `obj_move`, `obj_pos_set`, `obj_speed_set`, `obj_owner_set`, `obj_status_add`, `user_view_set`, `num863` and `num881`, alongside room, user and message handlers. These names show that the client consumes object position/speed/ownership/status updates and user-view/emotion updates. They do not reveal the full parameter schemas or authoritative server-side movement rules.

These references are extracted from public client code and APK bytecode only. No commands were sent to the live Galaxy service. A new server must not claim protocol compatibility until each request and response shape is established from source evidence or a separately authorized test environment.

## Verified room movement and animation data flow

A deeper static pass over the captured official JavaScript resolved the movement payloads and interpolation used by the browser client:

- Incoming `obj_pos_set` reads `[objectId, x, y]`, doubles both coordinates and dispatches an immediate position update.
- Incoming `obj_speed_set` reads `[objectId, oldX, oldY, newX, newY, duration]`, doubles all coordinates and dispatches a non-parabolic movement.
- Incoming `obj_move` reads `[objectId, x, y, maxY, duration]`, doubles the destination coordinates and dispatches a parabolic movement. If `maxY` is `-1`, the client derives it from horizontal displacement, capped at 40 before halving. If duration is `-1`, the client uses 600 ms.
- The object renderer has separate movement paths: `moveObject1` uses a parabolic path; `moveObject2` uses a non-parabolic path.
- User movement is rendered through the same jump/interpolation engine with `parabola: true`.
- The interpolation computes horizontal and vertical offsets from the old and new coordinates, derives velocities from the supplied duration, updates offsets on a roughly 60 Hz timer, and either follows a two-phase vertical arc or a straight transition. The client clamps the vertical arc to `maxY` and stops when the horizontal offset reaches zero.

The original client method `moveUser` sends `REMOVE <integer>`, where the integer is `parseInt(coordX / 2)`. This establishes the browser client's movement request form and coordinate scaling; it does not establish server-side collision, permission or pathfinding rules.

These are client-side transformations directly visible in the captured JavaScript bundle. They provide a concrete specification for reproducing the visible motion, while server authority and the full semantics of other commands remain separate questions.

## Verified implementation modules

The repository now contains source-backed, separately tested client-data modules:

- `src/galaxy-movement.js` decodes the captured `obj_move`, `obj_speed_set` and `obj_pos_set` packets and reproduces the original browser client's parabolic/linear offset interpolation.
- `src/galaxy-visual-protocol.js` decodes the captured `num860` rating/aura records, including static image layers, animated frame records, timing arrays and sequence arrays; it also decodes the `user_view_set` visibility mask, `num900` planet metadata and `num863` user emotions.
- `test/galaxy-movement.test.js` and `test/galaxy-visual-protocol.test.js` exercise these source-backed decoders and interpolation rules.
- `npm test` runs the tests, and the GitHub Pages workflow runs them before extracting and publishing assets.

These modules are protocol/data foundations. They are not yet wired into the visible room renderer or a live multiplayer server. That integration remains a separate implementation and verification stage.

## Verified avatar assets and local image routing

The published client now keeps the raw official JavaScript response at `public/web/original-source/official-web/app.53a039abe21773fe7f99.js` and records its SHA-256 separately from the normalized and published bundle.

The published JavaScript changes only the two official `server_pics` URL templates used for avatar, aura and rating images. They now resolve against `./web/original-source/apk-assets/`, so the original client can load those images from the extracted APK rather than the live Mobstudio image host.

The verified local directories contain:

- `hb`: 186 files.
- `aura`: 5 files.
- `rating`: 20 files.

The rewrite report is `public/web/original-source/client-asset-rewrites.json`. The build audit checks the raw bundle SHA-256, published bundle SHA-256, both rewritten templates and the presence of all three local image directories. The successful build reports zero local-avatar integrity problems and zero other audit problems.

This local routing covers the captured APK files in those directories. It does not prove that every dynamic image ever served by the original game exists in the APK; the three official web assets that returned 404 remain explicitly listed as expected 404s.

## Additional tested client modules

The repository now also includes:

- `src/galaxy-user-protocol.js`: parses the original `num353` and `join` user records, including nickname status, clan, view layers, crown/star offsets and doubled horizontal position.
- `src/galaxy-planet-controls.js`: reproduces the observed 300 ms double-click threshold, 3 px drag threshold, 200 ms click delay, 20 px item hit range, object-first tie-breaking, wheel direction and `REMOVE` movement command.
- `src/galaxy-aura-animation.js`: reproduces the original aura animation state machine for types 1, 2 and 3, including timing arrays, sequence arrays, null-frame skipping, one-shot playback and looping.
- `src/galaxy-avatar-rendering.js`: reproduces original anchor-bit placement and pixel-ratio/crop draw geometry.
- `src/galaxy-wire-protocol.js`: parses and serializes CRLF-delimited socket frames without guessing the client's private text decoder.

Their tests are run by `npm test` before asset extraction and publication. They are tested data/logic components, not yet integrated into a newly implemented multiplayer server or a replacement room UI.
