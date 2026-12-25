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
