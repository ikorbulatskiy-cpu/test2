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
