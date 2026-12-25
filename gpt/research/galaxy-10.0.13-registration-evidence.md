# Galaxy 10.0.13: registration and dynamic navigation evidence

Source: inspected APK research for package `ru.mobstudio.andgalaxy`, version 10.0.13.

## Verified action dispatch

The Android handler `AcGalaxyPlanet.t(ActionModel, ConfirmationModel)` dispatches these dynamic action types:

- `billing`
- `get`
- `join`
- `post`
- `photo`
- `pickphoto`
- `extlink`
- `register`
- `recover`
- `clientsettings`
- `back`
- `exit`

This is a dispatch list only. It does not by itself establish the payload, destination URL, confirmation text, or side effects for each action.

## Registration boundary

- `ac_galaxy_register.xml` is a WebView container.
- The remote registration form is not embedded in that XML layout.
- `register` and `recover` are distinct dynamic action types in the inspected Android handler.
- The APK's `browser_ios.js` bridge methods belong to the iOS wrapper and are not an Android WebView method contract.
- The remote page URL, HTML, request fields, validation rules, and response schema are unresolved in the available local research.

## Implementation consequence

The current project's nickname/gender POST form remains a project-specific provisional flow, not a verified reproduction of the original Galaxy registration. No guessed remote URL, payload, or registration response schema should be introduced.

The current browser UI previously offered two hard-coded head choices and two hard-coded clothing choices. Those unverified selectors and appearance defaults have been removed. New records now store an empty appearance object until the actual character-registration and world-description contracts are reconstructed.


## Additional URL evidence extracted from classes.dex

The APK's DEX string pool contains the exact registration WebView endpoint:

`https://galaxy.mobstudio.ru/services/?a=user_reg`

The same string pool contains these related service endpoints:

- `https://galaxy.mobstudio.ru/services/?a=get_object_view`
- `https://galaxy.mobstudio.ru/services/?a=user_pics_ajax&userID=%1$d&password=%2$s&ajax=1`
- `https://galaxy.mobstudio.ru/services/?a=user_pics_ajax2&ajax=1`

This confirms the registration page route and two user-picture routes are referenced by the APK. It does **not** reveal the HTML form fields, POST parameters, validation, response contract, or the exact Android WebView call site. The live endpoint could not be retrieved through the available web reader, so no request has been fabricated from the URL alone.


## Confirmed Android WebView call site

The DEX control flow now confirms the registration URL is actually loaded by the original Android application:

- `AcGalaxyBrowserStart.onCreate(Bundle)` inflates layout resource ID `2131492900`, resolves `GalaxyWebView` at view ID `2131297154`, constructs the `Mj` WebView controller, and registers a global-layout listener.
- The listener's `AcGalaxyBrowserStart` branch reads the Intent extra `action`.
- If `action` equals `help`, it calls `Mj.d("https://galaxy.mobstudio.ru/services/?a=mainmenu_help", false)`.
- Otherwise it calls `Mj.d("https://galaxy.mobstudio.ru/services/?a=user_reg", false)`.
- `Mj.d(String, boolean)` wraps the URL in the original navigation request object and passes it to the WebView navigation controller.

Therefore `a=user_reg` is the actual default registration WebView destination, not merely an unused DEX string. The original form HTML and its submitted request/response contract remain unavailable; the WebView destination alone does not establish those details.


## Original JavaScript bridge exposed to the registration WebView

The `Mj` WebView controller's constructor calls Android `WebView.addJavascriptInterface` with these exact object names:

- `galaBrowser` — backed by class `Liq0;`
- `localStorageManager` — backed by `Lsq0;`
- `sessionStorageManager` — backed by `Lsq0;`
- `galaxyClipboard` — backed by `Lrq0;`

The `galaBrowser` object exposes these methods and signatures from DEX:

| Method | Java signature |
|---|---|
| `callback` | `callback(String)` |
| `escapeHtml` | `escapeHtml(String): String` |
| `getPageInformation` | `getPageInformation(String, String, String)` |
| `getSign` | `getSign(String): String` |
| `log` | `log(String, String)` |
| `observe` | `observe(String): String` |
| `onJsVersion` | `onJsVersion(String)` |
| `postExtBrowser` | `postExtBrowser(String, String, String)` |
| `recoveryCode` | `recoveryCode(String)` |
| `reportEvent` | `reportEvent(String)` |
| `sendPost` | `sendPost(String href, String postdata, String param)` |
| `sendRegister` | `sendRegister(String href, String postdata, String param)` |
| `showBottomSheet` | `showBottomSheet(String)` |
| `showNote` | `showNote(String)` |
| `showSmile` | `showSmile(String, String)` |

The storage interfaces expose `get(String)`, `set(String, String, long)`, and `remove(String)`. The clipboard interface exposes `copy(String)`.

### Exact registration bridge message

The DEX body of `galaBrowser.sendRegister(href, postdata, param)` constructs this internal navigation message before dispatching it through the original WebView controller:

`http://prefix/#   |action=register  |href=<href>  |param=<param>  |postdata=<postdata>`

The corresponding `sendPost(href, postdata, param)` uses a separate internal request model. This proves the registration page communicates its submission through a dedicated Android bridge call, rather than only relying on an ordinary browser form submit.

The exact page-side field names and values passed as `href`, `postdata`, and `param` remain unknown because the remote HTML/JavaScript response was not available. The bridge contract is now known; the form payload is not. A browser port must reproduce the four named bridge objects and the original action dispatch semantics, not invent a replacement form.


## Live endpoint check from the Production network

A Railway verifier fetched the exact original URL with redirects enabled:

- HTTP status: `200`
- Content type: `text/html; charset=UTF-8`
- Response size: 355 bytes
- Response body: a short deprecation notice, `This version is no longer supported.`, with a link to `https://in-galaxy.com`.
- No registration inputs, submit form, or registration JavaScript are present in that response.

This confirms that the old WebView destination is still reachable but no longer serves the Galaxy 10.0.13 registration experience. The newer site is a separate destination and is not being substituted for the original flow. The original form's request/response contract cannot be recovered from this current endpoint response.


## Original live browser.js registration helpers

The original service JavaScript is still served at `https://galaxy.mobstudio.ru/services/js/browser.js` (HTTP 200, 191,596 bytes at the time of inspection). The following registration behavior is directly present in that script:

- `sendRegister(url, param)` calls `galaBrowser.sendRegister(url, getPostParams(), param)`.
- `getPostParams()` serializes all inputs and selects inside the browser container as `"field"="value"&`.
- Checkboxes serialize as `1` or `0`; radio inputs serialize only the selected value; text/select inputs serialize their current value.
- The serializer also includes the selected indexes for the custom `pages` and `tabs` controls.
- `getRegParams()` separately extracts the three input names `reg_id`, `reg_nick`, and `reg_pass`, returning them as `name=value |` pairs.
- The Android bridge `sendRegister(href, postdata, param)` wraps those exact three arguments into the internal `action=register` navigation message documented above.

This establishes the generic form submission serialization and the three registration-specific input names. It does not establish the archived page's complete form HTML, labels, validation rules, or all field names.

## Registration page availability and archive check

The live `a=user_reg` endpoint was fetched with the Android WebView user agent and with the historical query parameters (`userID`, `password`, `usercur`, `dbl`, `kbv`, `lngg`, and `random`). Every tested URL returned the same deprecation page: `This version is no longer supported`. No form controls were returned.

Internet Archive CDX metadata lists historical captures of the registration route, including 2026-05-30, 2022-08-18, 2021-03-09, and earlier captures. The archive replay currently blocks retrieval from the analysis runtime with HTTP 429/403, so the archived HTML itself has not been recovered. No form has been reconstructed from guesses.
