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


## Direct DEX method inspection

The supplied APK's `classes.dex` was parsed at the DEX table/code-item level. The following details are taken from the actual method bodies, not inferred from class names.

### `yw1` data structure

The instance fields declared by `Lyw1;` are:

| Field | DEX type |
|---|---|
| `h`, `k`, `l`, `u`, `z` | String |
| `i`, `j`, `m`, `o`, `p`, `q`, `r`, `v`, `w` | int |
| `n` | boolean |
| `s`, `t` | ArrayList |
| `x`, `y` | float |

The class extends `rf`, whose declared instance fields are `a:int`, `b:float`, `c:float`, `d:String`, and `e:SparseArray`.

### `yw1.g(String)` parsing operations confirmed from bytecode

1. Trims the input and splits it on the regular expression `\\s+`.
2. Parses token index 2 as an integer; a caught parse failure sets the value to `-1`.
3. Constructs `yw1` using that integer and token index 1.
4. Copies token index 0 into field `h`.
5. Parses token index 3 as an integer.
6. Parses token index 4 as a signed integer; the absolute value is used as the loop count. The sign is also consulted by the record-processing branch.
7. For the repeated records, values in the ranges 2–52 and 54–102 dispatch to different helpers:
   - 2–52 call `yw1.d(value - 2, tokenA, tokenB, tokenC)`.
   - 54–102 call `yw1.f(value - 53, tokenA, tokenB, tokenC)`.
   - 53 follows a separate branch.
   - Other values enter a generic path that calls `rf.a(...)` or updates coordinate fields.
8. The method then processes additional integer/status data, calls `yw1.k(...)` with two ArrayLists, and calls the inherited float setter `rf.b(float)`.

This is a bytecode-derived control-flow outline, not yet a complete executable parser: the branch-specific token consumption, exception-table behavior, and every field assignment still need a validated packet fixture before integration.

### Helper methods and layer containers

- `yw1.c(int)` builds a `pl0` using a resource name derived from `hb/b`, three integer values (two zeroes and 33), wraps it in `gz1`, and stores the group in the inherited SparseArray.
- `yw1.d(int,String,String,String)` parses three integers, derives an `hb/b` resource name, creates `pl0`, wraps it in `gz1`, and stores the group.
- `yw1.e(int,int)` selects values from static integer arrays and creates an `hb/` resource-backed `pl0`/ `gz1` group.
- `yw1.f(int,String,String,String)` parses three integers, derives an `hb/` resource name, creates `pl0`, wraps it in `gz1`, and stores the group.
- `yw1.k(int,String,ArrayList,ArrayList)` stores the two lists in fields `s` and `t`, stores the integer in `v`, and normalizes the string in `u` to end in an underscore.
- `rf.a(int,int,String,String,String,String)` parses the final three strings as integers, creates `pl0(path, int1, int2, int3)`, looks up a `gz1` in the SparseArray by the first integer, and creates `gz1(firstInteger, 1, secondInteger)` when absent. It then adds the `pl0` to that group.
- `pl0` stores exactly one String and three integers in fields `a`, `b`, `c`, `d`.
- `gz1` has two ArrayLists and integer/boolean state fields. Its inspected insertion methods put entries at index 0 unless its internal `c` value equals 2, in which case they append. No names have been assigned to the three `pl0` integers because their semantic roles are not established by this code alone.

### `xw1` assembly and rendering operations

- The `xw1(yw1)` constructor copies the base object ID/name and selected `yw1` fields, initializes its Canvas/RectF/Paint and component lists, then calls `r(int,String)`, `t(int,String)`, and `s(int)`.
- `xw1.e(Canvas)` is the main character drawing method. It saves the Canvas, translates by the character's world coordinates, draws ordered component lists, draws optional `i41` images and additional `c20` components according to bit tests on field `G`, then restores the Canvas.
- `xw1.c(Canvas)` draws a separate `c20` component after checking animation/effect state and flags.
- `xw1.f(Canvas)` draws the `f51` effect drawable and its associated lines or image parts.
- `xw1.r(int,String)` parses a semicolon-separated visual descriptor. It creates `c20/j41` groups, constructs `i41` resources from descriptor entries, doubles two parsed integer coordinates before passing them to `i41`, and can construct an `e6` animation with duration and frame-order arrays. The exact meanings of all descriptor columns are not established yet.
- `xw1.s(int)` resolves an emotion image from `file:///android_asset/smiles/smile_` using a two-digit formatted number and constructs an `i41` image.
- `xw1.t(int,String)` resolves the default star/crown image paths and assigns the resulting `i41` object to the character's overlay field. The exact numeric enum mapping is not yet documented.

### `e6` animation object

The inspected instance fields are `m:int`, `n:int`, `o:int[]`, `p:int[]`, `q:long`, `r:int`, `s:int`, and `t:ArrayList`.

- `start()` initializes the frame-order array when absent, sets the starting frame and records `System.currentTimeMillis()`.
- `a()` advances the animation using elapsed wall-clock time, the duration array, the frame-order array, and its state fields. It handles terminal/repeat state and updates the linked `gz1` state.
- `j(Canvas,Paint)` draws the animation's image list and the selected current frame.
- The xw1 animation factory creates a 13-frame `e6` instance and configures its arrays from static data and bitmap inputs.

The exact interpretation of every `e6` integer field and all animation timing edge cases still needs cross-checking against captured runtime samples.

### `i41` image resource behavior

The inspected constructor:

- Accepts local `file:///android_asset` resources and remote `http://`/`https://` URLs.
- Uses the APK asset base for local resources.
- Uses `https://galaxy.mobstudio.ru/server_pics/` for relative server resources.
- Adds `.webp` to local asset paths without a recognized extension and `.png` to relative server paths without a recognized extension.
- Stores the resolved resource string and initializes source/destination rectangles and image sizing state.
- `a(Canvas,Paint)` draws the decoded Bitmap into the destination rectangle.
- `l(Object)` accepts the decoded Bitmap, updates the source rectangle and notifies registered callbacks.

This confirms the path resolver and the Android Canvas draw primitive. It does not by itself specify the correct HTML Canvas scaling, clipping, or z-order for every character component.

## Registration WebView: current evidence boundary

The DEX string pool contains `https://galaxy.mobstudio.ru/services/?a=user_reg`. The Android action dispatcher `AcGalaxyPlanet.t(ActionModel, ConfirmationModel)` recognizes the action strings `clientsettings`, `recover`, `photo`, `post`, `join`, `exit`, `back`, `get`, `billing`, `register`, `extlinkpost`, `extlink`, and `pickphoto`.

The string-pool entry and action names do not reveal the original HTML form, input names, request method, POST body, validation, cookies/session requirements, or response contract. The endpoint's live page was not accessible from the analysis environment. The temporary project registration flow therefore remains disconnected from this evidence; no guessed form or payload was added.

## Remaining integration blockers

1. The complete branch-by-branch `yw1.g()` grammar still needs a real captured character-description string and a validated parser test fixture.
2. The exact meaning of every `pl0` integer, every `gz1` state, the `xw1.r()` descriptor columns, and the animation timing fields remains partially unresolved.
3. The full original renderer must reproduce the component ordering and coordinate transforms using those decoded fields; a generic `renderLayers` DTO is not equivalent.
4. The 191-path allow-list is in the code, but the complete 186-file `hb` binary set and other local assets are not in the GitHub production tree. The runtime can attempt the APK's remote `server_pics` paths, but that is not the same as shipping the complete asset pack locally.
5. The original registration page contract must be captured from the actual WebView/runtime or a reachable original registration response before its form can be reproduced.


## Follow-up loader correction

The path registry now includes the 133 supplied local smile images `smiles/smile_00.webp` through `smiles/smile_132.webp`, in addition to the 186 `hb` and five aura paths (324 allow-listed paths total). `SpriteAssetRegistry.loadSmile(code)` follows the inspected `xw1.s(int)` transform: subtract 1000, format with a minimum width of two digits, and resolve the corresponding local smile path.

The remote fallback was corrected to match `i41`: only `hb` resources are sent to `server_pics`, and the remote URL uses `.png` where the packaged local inventory uses `.webp`. Aura and smile paths remain local APK-resource paths and are not incorrectly requested from `server_pics`.

This is a path-resolution correction, not a transfer of the binary resources. The GitHub production tree still needs the actual asset files.
