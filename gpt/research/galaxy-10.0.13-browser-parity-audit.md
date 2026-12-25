# Galaxy 10.0.13 — browser parity audit

Scope: current `gpt/public/index.html`, `gpt/public/styles.css`, `gpt/public/game.js`, and the verified APK layout research. This report separates what the browser currently contains from what the original APK proves.

## Main room

| Area | Current browser implementation | Evidence status |
|---|---|---|
| Toolbar | Back, planet title, online count/label, rocket, kebab menu | View IDs and static drawable mapping are verified. The click actions are not; controls must remain inert until their DEX handlers are traced. |
| Chat | Custom HTML message rows and CSS bubbles | The APK has separate incoming, own-message, action, and join/part row layouts. The browser rows are not yet a faithful port of those templates. |
| Planet | Canvas in a flexible container | The original uses `PlanetView`; its rendering contract is not yet fully reconstructed. No placeholder scenery is drawn. |
| Bottom navigation | Five original-ID slots exist in the DOM but are hidden and empty | The XML proves five slots, not their runtime labels, icons, visibility or click behavior. |
| Composer | Five controls in the verified original child order | Static order and drawable mapping are verified. Click behavior and mention-state visibility still require DEX tracing. |
| Emoticons | Hidden six-column grid container, currently empty | Container and column count are verified. Adapter, ordering, item binding and click behavior are not. |
| Reconnection | Browser-specific overlay | The APK contains a reconnecting panel and its child IDs, but pixel/behavior parity has not been established. |

## Browser-only layout assumptions

The current stylesheet contains values that are not established by the decoded main layout and must not be mistaken for original Galaxy measurements:

- `.game-shell` has `max-width: 900px`.
- `.chat-panel` uses `flex-basis: 34%`, with a 42% maximum.
- `.world-wrap` receives the remaining flex space and has a 120px minimum.
- The toolbar is 56 CSS pixels high. The source layout's 56dp toolbar dimension is known, but CSS pixels are not automatically equivalent to Android dp on every display.
- The composer uses browser flex sizing and safe-area padding. The source layout defines Android dimensions and weights; responsive equivalence has not been demonstrated.

These values are provisional browser layout choices. Do not tune them by visual guesswork and call the result original. Recover the remaining constraints, dimensions and runtime visibility from the source layout and DEX first.

## Login and registration

- The browser currently presents a project-specific nickname/gender form and a recovery-code form.
- The APK proves that the original login activity has saved-character rows, an add-character row and recovery UI. The browser has not yet reproduced those exact row templates and transitions.
- The original registration activity loads a WebView route. The old route now returns a deprecation page, so the current nickname/gender form is not an authenticated copy of the original registration page.
- The browser's 8–10 character recovery input matches the inspected native EditText constraints and handler minimum, but this does not prove equivalence of the complete recovery server protocol.

## Character rendering

- The browser renderer draws only when it receives a normalized visual object that the asset renderer understands.
- The original `yw1` parser and the full `pl0`/`gz1` layer composition are not yet integrated as a verified end-to-end parser/renderer.
- The i41 asset path allow-list and xw1 aura threshold mapping do not establish layer placement, scaling, z-order, animation timing or complete character appearance.
- Therefore the absence of a character sprite is a known integration gap, not permission to insert a generic avatar.

## Next implementation gates

1. Recover and map the exact remaining child hierarchy and layout constraints in `ac_galaxy_full.xml`, including visibility and dimensions.
2. Trace the DEX event wiring for the toolbar, composer, five bottom-navigation slots and emoticon adapter.
3. Recover the saved-character row binding and original login transitions.
4. Complete a validated `yw1.g()` parser fixture and the `pl0`/`gz1`/ `xw1` composition contract before enabling character rendering.
5. Keep the current browser-only dimensions and provisional login/chat templates explicitly marked as provisional until each is replaced by source-backed behavior.

No new UI labels, icons, scene objects, character parts or actions are introduced by this audit.
