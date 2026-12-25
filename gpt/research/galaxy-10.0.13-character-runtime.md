# Galaxy 10.0.13 — character runtime reconstruction

Source: the supplied and hash-verified Android 10.0.13 APK research and its asset inventory.

## Implemented from verified evidence

### i41 resource inventory and resolution

- The inspected client contains 186 `hb/*.webp` resource paths and five `aura/0_1_.webp` through `aura/0_5_.webp` paths.
- The inspected `i41` loader uses the local APK resources and the remote base `https://galaxy.mobstudio.ru/server_pics/` when a local resource is unavailable.
- `gpt/public/world-engine.js` now carries an explicit allow-list of those 191 paths. It does not accept arbitrary path traversal or unknown resource names.
- Resolution checks the local `/assets/galaxy/` path first, then attempts the researched `server_pics/` base.
- The existing local GitHub tree currently contains only four `hb` WebP files. The loader therefore has a complete path inventory but not a complete local binary asset pack.
- The CSV contact-sheet categories are visual candidates only. They are not treated as original shop taxonomy, gender restrictions, slot types, or item metadata.

### xw1 aura thresholds

The inspected `xw1.r()` mapping is implemented as `auraPathForRating(rating)`:

| Rating | Resource |
|---:|---|
| below 100 | no aura |
| 100–499 | `aura/0_1_.webp` |
| 500–999 | `aura/0_2_.webp` |
| 1,000–4,999 | `aura/0_3_.webp` |
| 5,000–9,999 | `aura/0_4_.webp` |
| 10,000+ | `aura/0_5_.webp` |

This resolver returns the resource path. It does not invent aura placement, size, draw order, or character-layer offsets.

## Character assembly: confirmed structure, unresolved wire format

The research identifies these original components:

- `yw1.g()`: parses the server character description and its graphic layers.
- `rf`: stores graphic layers in a `SparseArray`.
- `gz1`: stores graphic-part collections and their order.
- `pl0`: describes a resource path and three integer parameters.
- `i41`: resolves local and remote image resources.
- `xw1`: draws the assembled character and additional visual effects.

The current research notes do **not** contain the complete `yw1.g()` input grammar, token boundaries, field indices, the `pl0` three-integer semantics, or the exact `gz1` ordering rules. A parser that assigns meanings to those fields now would be fabricated. No such parser or field mapping has been added.

The browser engine still accepts its existing normalized `renderLayers` DTO for project-side world snapshots. This DTO is not represented as the original Galaxy `yw1` payload.

## Registration: unresolved remote WebView contract

- `ac_galaxy_register.xml` is a WebView container.
- The inspected Android dynamic action handler distinguishes `register` and `recover`.
- The APK research available here does not establish the original remote registration URL, HTML form, request fields, validation, or response schema.
- The current web project's nickname/gender registration endpoint is therefore still a temporary project-specific flow. It is not connected to the original Galaxy registration protocol.
- The unverified head/clothing selectors and hard-coded appearance defaults were removed. New records currently store an empty appearance object.

## Next evidence required before exact integration

1. Extract the complete decompiled body or Smali for `yw1.g()`, `rf`, `gz1`, `pl0`, and `i41` from the supplied APK.
2. Record the exact character-description sample or server packet used by `yw1.g()`, including all delimiters and fields.
3. Trace the registration WebView URL and the Android `register` action arguments/response.
4. Only then implement a parser and replace the temporary registration endpoint.

No guessed character schema, field meaning, registration URL, or shop category is introduced by this change.


## Rendering guard

The browser client no longer feeds its project-specific `appearance.renderLayers` DTO into the renderer. The original `yw1` parser and `pl0/gz1` layer semantics have not been reconstructed, so treating the web DTO fields as Galaxy wire fields would be an unsupported assumption. Character and object graphics remain intentionally unrendered until the original parser/renderer contract is recovered. The i41 path resolver remains isolated and tested; it does not by itself establish sprite placement or composition.
