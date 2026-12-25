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


## Additional direct DEX trace: incoming character records and manager

The network dispatcher `le0.x(String)` contains the call site for the character parser:

1. It splits the incoming line on whitespace for dispatch.
2. In the character-description branch it calls `yw1.g(originalLine)`.
3. It passes the integer to `rf.<init>(int)`, which stores it in inherited field `rf.a` (the character/object ID). The separate `le0.x` update later writes the xw1 rating to `yw1.i`.
4. It checks the current player ID and looks up the character in `m41.h(id)`.
5. If the character is absent, it adds the parsed `yw1` to `m41` through `m41.b(yw1)`.

The `m41` manager owns five `SparseArray` collections and two `ArrayList` collections. Its `e` SparseArray is the character map keyed by `rf.a`. The `b(yw1)` method removes any existing entry with the same ID and stores the new `yw1` instance. This establishes that `yw1.g` parses a live character-description record received through the original network dispatcher, rather than a local registration form.

### Exact helper for resource paths

The path helper `qt.h(int, String, String)` is a direct concatenation:

`prefix + integer + suffix`

Therefore the inspected `yw1` helpers construct these resource families:

- `yw1.d`: `hb/b<integer>_`
- `yw1.f`: `hb/<integer>_`
- `yw1.c`: `hb/b<integer>_`

`yw1.d` and `yw1.f` parse three integer parameters from their three string arguments and pass those values to `pl0`. `yw1.f` negates its first parsed integer before constructing `pl0`. Both wrap the `pl0` in a `gz1` and append that group to the inherited SparseArray.

### Exact xw1 visual descriptor structure

The `xw1.r(int, String)` bytecode confirms a semicolon-separated descriptor:

- The first value is an integer descriptor kind.
- Kind `1` creates a `j41` component group. Following entries are consumed in groups of four: resource path, X, Y, and an integer image parameter. X and Y are multiplied by 2 before creating `i41`. Resource paths are suffixed with `_` when missing.
- Kind `2` creates an `e6` animation. The next values configure an integer animation field and a frame count. Each frame entry also consumes four values: resource path, X, Y, and an integer image parameter. X and Y are multiplied by 2. A path beginning with `-` is stripped of that prefix and added to the animation's auxiliary image list; other paths are added to the normal `c20` image group.
- After the frame records, two comma-separated integer arrays are parsed and assigned to `e6.o` and `e6.p`.
- Other descriptor kinds fall through to the aura construction branch.

The aura thresholds are initialized in the APK as `[100, 500, 1000, 5000, 10000]`. The selected index is used to form `file:///android_asset/aura/0_<index+1>_`. This agrees with the existing `auraPathForRating` mapping.

### Original image scaling and placement evidence

The `i41(String, int, int, int)` constructor stores the supplied resource path, two signed placement values, and a flags integer. Its bitmap layout method `b()` uses the decoded bitmap's source rectangle, optional explicit width/height fields, the two placement values, a scale factor, and bit flags in `o` to compute destination rectangles. `a(Canvas, Paint)` draws the bitmap using source and destination rectangles.

The browser renderer ports the confirmed center/right and center/bottom alignment flags. The native method also has additional size modes that remain unported; treating the three integers as generic CSS width/height/rotation would be incorrect.

### Current implementation boundary

The `m41` parser call site and the `qt.h` path helper are now documented. The JavaScript project still does not receive original Mobstudio character-description packets, so the original `yw1.g` parser cannot populate live characters until the actual incoming record format is connected. The original `xw1.r` descriptor grammar is documented, but its `i41` destination-rectangle flag math and the complete `xw1.e(Canvas)` render state are not yet implemented in the browser renderer.


## Expanded DEX-derived parser and renderer implementation

The browser engine now contains a strict decoder for the confirmed branches of `yw1.g(String)`. This is a partial method port, not a claim that every possible input branch and all `yw1` fields are complete.

### `yw1.g` token structure

- Tokens are trimmed and split on whitespace.
- Token 0 is assigned to `yw1.h`; token 1 is passed to `yw1(int,String)` and stored in inherited `rf.d`; token 2 is passed to `rf.<init>(int)` and stored in inherited `rf.a` with the original `-1` fallback; token 3 is parsed as a validation integer.
- Token 4 is a signed record count. The record loop runs only when it is negative. Its magnitude determines the number of records, and each record advances by five tokens.
- Each record has a type token, three value tokens, and a fifth token retained separately. A leading `+` on the type token changes the two integer arguments passed to `rf.a`.
- Types 2–52 call `yw1.d`: resource path `hb/b{type-2}_`; three `pl0` integers are preserved as parsed.
- Types 54–102 call `yw1.f`: resource path `hb/{type-53}_`; the second `pl0` integer is negated.
- Other numeric types call `rf.a`: the path receives a trailing underscore; its second `pl0` integer is negated. The `gz1` group arguments are `(-1, 1, 1)` for a plus-prefixed record and `(1, 1, 0)` otherwise. Non-numeric markers are retained as opaque records instead of being assigned invented meaning.
- For non-negative counts, the separate `yw1.c` and `yw1.e` extra-definition branch is parsed using the static lookup arrays recovered from DEX.
- The following integer is converted to the inherited float field. The tail branch handles the `-2` marker and the separate `yw1.j` state form; the `yw1.k` branch retains its two arrays and normalized trailing string.

The decoder exposes `complete: false` deliberately. The coordinate-bearing/non-numeric branch and every field mutation are not yet fully mapped, and a captured original character-description fixture is still needed to validate the entire method end to end.

### `xw1.r`, `e6`, and `i41`

- `xw1.r` descriptor type 1 is parsed as ordered image components.
- Descriptor type 2 is parsed as frame entries, followed by `e6.o` durations, three preserved metadata tokens, and `e6.p` frame order.
- A leading minus on a frame resource sends it to the auxiliary-image list; the original `e6.j(Canvas,Paint)` draws auxiliary images before the selected frame.
- The `e6` timeline port uses the original fields: `o` durations, `p` frame order, `m` timing index, `n` selected frame, `q` start time, `r` mode, and `s` active/stopped state. Mode 1 stops when the index wraps to zero; mode 2 continues looping. A non-positive next duration stops the timeline.
- `xw1.r` doubles descriptor x/y before constructing `i41`. The `i41` constructor negates y. Its destination rectangle uses the bitmap's natural dimensions and the scale field; flag bit 1 centers horizontally, bit 8 anchors right, bit 2 centers vertically, and bit 32 anchors bottom. Center flags take precedence over right/bottom flags.
- The browser renderer now has the matching `i41` destination-rectangle calculation and draws parsed component, aura, and animation descriptors when a character object actually receives that parsed descriptor.

### Integration boundary

The production server's current character records do not contain the original `yw1` string or the `xw1` descriptor. The parser and renderer are connected, but the live room cannot display original Galaxy characters until those actual server records are obtained and fed into the decoder. No synthetic descriptions or made-up characters are inserted.

## Asset and registration status

- Production check: all 186 `hb` inventory paths returned image responses (185 through the same-origin proxy to the original Galaxy image server; `default_body.webp` is local).
- This does not mean all original assets are bundled locally. The 133 smile images, five aura images, 20 rating images, and the remaining interface assets still require a lawful asset pack deployment.
- The original `a=user_reg` WebView endpoint currently responds with a deprecation page, not the original form. The Android JavaScript bridge has been mapped, but the remote form contract is not recoverable from that response.


## Expanded DEX port and corrections

The browser-side decoder now goes beyond the initial record loop:

- Token 2 is the character/object ID passed to `rf.<init>(int)` and stored in inherited `rf.a`. It is not the xw1 rating; a later `le0.x` update writes the rating to `yw1.i`.
- Token 3 is parsed as an integer by `yw1.g`; it is retained as `validatedInteger` and is not treated as the rating field.
- The constructor string is stored in inherited `rf.d`; the constructor strips `+` or `@` and initializes `yw1.j` to 2 or 1. The separate graphic-record `+` marker changes `rf.a` grouping. `le0.d1` can later override `yw1.j` and set `yw1.k`.
- The sign of token 4 selects the branch: a negative value means repeated five-token graphic records; a non-negative value means the additional `yw1.c/e` definitions branch.
- Record types 2–52 use `yw1.d`; 54–102 use `yw1.f`; remaining numeric types use `rf.a`. Generic `rf.a` resource paths include the underscore appended by the DEX StringBuilder. The second `pl0` integer is negated by the original helper.
- The tail parser now reads the `rf.b(float)` integer-backed float, the hexadecimal `-2` marker, and the `yw1.j` or `yw1.k` state arrays. The `yw1.e` helper's two static offset arrays were extracted from the DEX fill-array-data payloads and are included verbatim in the port.
- The SparseArray grouping behavior is reproduced: default `gz1()` groups use key `SparseArray.size()`; `rf.a` groups use key -1 or 1; additions use the original index-0 insertion behavior; final iteration is by sorted SparseArray key.
- The `q41.f0` assembly path is ported into `buildGalaxyCharacterVisual`: `gz1.c == 1` becomes an `e6` group, `gz1.c == 2` becomes a `j41` group, and each `pl0` becomes an `i41` image descriptor.
- The xw1 visual descriptor is placed before the base SparseArray groups, matching the original constructor/assembly sequence. The renderer draws e6 auxiliary images before the selected frame and j41 image lists in order.
- The i41 destination rectangle uses the inspected horizontal flags 1/8, vertical flags 2/32, the constructor's negated second coordinate, and the default scale of 1 unless a scale is supplied.

### Separate xw1 fields, not part of yw1.g

The original `le0.x` update sets `yw1.i` (rating) and calls `yw1.i(String)` to set `yw1.l` (visual descriptor). This is separate from the `yw1.g` description string. The browser now uses the three original values only when present in stored character appearance data: `yw1`, `i`, and `l`. It does not derive rating from the character ID or token 3.

Other xw1 inputs are updated separately by the original dispatcher: `le0.d1` updates `yw1.j/k` (star/crown selection and optional resource name), and `le0.Q` updates `yw1.o/p/q/r` (view-state values). The update source for `yw1.m` (consumed by `xw1.s`) has not yet been established. These values are not inferred from the base description.

### Remaining exact-data gaps

1. The non-numeric special record branch in `yw1.g` is retained as opaque until a real packet fixture confirms its marker and coordinate behavior. Such a record makes the decoded character non-renderable rather than guessing.
2. Current application characters do not contain original `yw1`, `i`, and `l` data. The browser only renders when those values are present; it does not fabricate a character appearance.
3. The star/crown and emotion fields `j/k/m`, plus view flags `p`, are separate server updates. They are not yet fully integrated into the browser renderer.
4. The full room still requires the remaining world object, menu, weather, and state update paths. Character-layer assembly alone is not the complete Galaxy world.
5. The supplied APK asset archive contains additional root images (including `default_star.webp` and `default_crown.webp`), but those binary files have not been shipped in Production. The 186 `hb` resource paths are known; this does not mean every local APK asset is deployed.


## Field-provenance correction from direct constructor and command-handler inspection

Some earlier notes assigned meanings to the first `yw1.g` tokens that the bytecode does not prove. The implementation and tests now preserve the exact fields without guessing:

- Token 0 is assigned to `yw1.h`.
- Token 1 is passed to `yw1(int, String)` and stored in inherited `rf.d`. The constructor strips a leading `+` (sets `yw1.j=2`) or leading `@` (sets `yw1.j=1`) and stores the remaining string in `rf.d`. The raw value is preserved as `constructorString`.
- Token 2 is passed to `rf.<init>(int)` and stored in inherited `rf.a` (character/object ID). It is preserved as `characterId`; it must not be treated as the final rating value.
- The separate `le0.x(String)` command handler later updates `yw1.i` and invokes `yw1.i(String)` to update `yw1.l`. The `xw1` constructor passes the current `yw1.i` and `yw1.l` to `xw1.r(int,String)`. Therefore the xw1 descriptor/rating inputs are separate character-update data, not safely inferable from token 2 alone.
- In addition to the constructor's name marker handling, `yw1.g` has a separate `+` prefix branch on graphic-record type tokens inside the signed record loop. That second marker changes the `rf.a` group constructor arguments.
- The `le0.d1` update handler sets `yw1.j` and `yw1.k`, which are passed to `xw1.t(int,String)` for the crown/star overlay. The `yw1.m` value is passed to `xw1.s(int)`; its update source is not assigned here without further call-site evidence.

The browser decoder reports the raw constructor string as `constructorString` and the inherited `rf.a` value as `characterId`. The visual builder uses the separately supplied `yw1.i` and `yw1.l` update values when present; it does not guess them from the character ID.


## xw1 overlay state port

The character builder now also consumes the separate state fields when they are present in the stored original character record:

- `yw1.j` and `yw1.k` from `le0.d1`: role marker and optional crown/star resource name. `xw1.t(j,k)` uses `default_crown` for marker 1 and `default_star` for marker 2 when no custom path is supplied; its image uses i41 flags 33 and an offset of negative full character-bounds height.
- `yw1.m`: emotion code consumed by `xw1.s`; its update source remains unresolved. `xw1.s(m)` subtracts 1000, resolves `smiles/smile_XX`, and creates a 24×24 image at (20,120) with flags 0.
- `yw1.p` from `le0.Q`: xw1 drawing flags. The browser only draws the role overlay when bit 16 is set and bit 32 is clear; it only draws the emotion overlay when bit 64 is set and xw1's local toggle is false.
- The raw constructor string is preserved. The DEX constructor itself strips a leading `+` or `@` and initializes `yw1.j` to 2 or 1 respectively. This is a constructor behavior, not a rating inference. A later `le0.d1` update can override `j/k`.

The browser renderer uses these exact fields only when they exist. It does not create missing role, emotion, or view flags. The default crown/star and smile paths are allow-listed, but their binary files are not yet shipped in Production.

## Confirmed world-object state commands

The browser command adapter now handles these additional DEX-confirmed commands:

- `OBJ_STATUS_SET <id> <count> <tokens...>`: parses the integer count, then joins tokens at indices 2 through `2*count-1` with spaces before updating either primary or auxiliary object. It is not a two-field `<id> <status>` packet.
- `OBJ_DEL_BY_TYPE <typeId>`: removes matching primary objects and the finalized definition, leaving auxiliary objects untouched.
- `OBJ_DEL <id>`: removes only a primary object; when it was the last primary object of that type, its finalized definition is removed.
- `OBJ_ADD`: places an object in the primary collection only when its finalized object definition exists. Otherwise it is kept in the auxiliary collection and a pending definition record is created. Finalizing a definition promotes matching auxiliary objects to primary.

The object renderer path is still incomplete. DEX inspection identified `k11` as the original object renderer: it selects an `i11` state through the `j11` status map, uses render modes -1/0/1, and draws ordered `c20` groups. The full `OBJ_DEF_ADD`, `OBJ_DEF_END`, menu-definition, and `ADD_VIEW` payloads have not yet been ported because the exact wire token layout and image-group payload are not completely verified. The current room therefore is not yet a full original Galaxy world.


## Verified object-command field order

The original `le0.x(String)` dispatcher was traced through its command switch and helper calls:

- `OBJ_MOVE <id> <x> <y> <jumpHeight> <jumpTime>`: integer ID, floating-point x/y, integer jump height/time; dispatches to `le0.i0(I,F,F,I,I)`.
- `OBJ_POS_SET <x> <y> <id>`: floating-point x/y and integer ID; dispatches to `le0.N(F,F,I)`. The ID is the third field.
- `OBJ_DEL <id>`: integer ID; removes from the finalized primary-object map and removes its definition when no remaining primary object uses that type. It does not remove auxiliary objects.
- `OBJ_DEL_BY_TYPE <typeId>`: one integer type ID; removes matching finalized primary objects and the corresponding definition. Auxiliary objects remain.
- `OBJ_STATUS_SET <id> <count> <tokens...>`: integer ID and integer count; the original handler starts at token index 2 and appends exactly `count` tokens (stopping at index `count + 2`) with spaces, then calls `le0.t0(id,status)`. The browser adapter follows this boundary.

The adapter and tests were updated to use these exact layouts. Untraced command layouts remain unsupported.


### `OBJ_ADD` exact fields

The original `le0.F(String,String)` method splits its first string on whitespace and reads five fields:

1. object ID (integer), passed to `rf.<init>(int)`;
2. object type ID (integer), stored in `l11.h`;
3. owner ID (integer), stored in `l11.i`;
4. x (float), passed to `rf.b(float)), which multiplies by 2;
5. y (float), negated and multiplied by 2 before storage in `rf.c`.

The method's second string argument is stored in `l11.k`. The browser adapter preserves the owner ID separately and accepts that second string as its optional trailing argument.


- `OBJ_OWNER_SET <id> <ownerId>`: two integer fields; dispatches to `le0.r0(id,ownerId)`, which updates `l11.i` on the primary-object map.
- `OBJ_MOVE`, `OBJ_POS_SET`, and `OBJ_OWNER_SET` resolve objects through `m41.e(id)`, which reads the primary-object SparseArray. They do not operate on auxiliary objects. The browser adapter now preserves this distinction.
- `OBJ_MOVE` and `OBJ_POS_SET` pass coordinates through `float-to-int`, then `rf.b(x)` doubles x and the y path negates and doubles y. `OBJ_ADD` uses floating-point coordinates directly before the same x/y scale and sign transform.


## DEX sign-conversion correction

A cross-check of the helper calls against the yw1.f and inherited rf.a method bodies found a sign-placement error in the browser decoder. yw1.f negates its first parsed integer before constructing pl0; the decoder had negated the second. The generic rf.a path passes its three parsed integers to pl0 without that yw1.f conversion; the decoder had also negated its second integer there.

The decoder now applies the conversion only to yw1.f's first integer and preserves all three rf.a values. Regression tests cover both paths. No field names or visual meanings have been inferred from the numeric values.


## Parser assembly correction

A second pass over the parser implementation found that its previous browser-side assembly assigned sequential SparseArray keys to every d/f record and inferred generic `rf.a` group IDs from a leading plus sign. Neither inference is supported by the inspected DEX call sites.

- `yw1.d` receives `type - 2`; `yw1.f` receives `type - 53`. The decoder now uses those helper arguments as the corresponding group keys.
- Type 53 is a separate branch in `yw1.g`; it is no longer misclassified as generic `rf.a`.
- Other generic record branches remain opaque. Their `rf.a` integer arguments and coordinate-update conditions are not yet fully reconstructed, so they are not attached to invented groups.
- The decoder's `complete` flag now remains false while any such record is unresolved. A visually plausible but structurally guessed character is not treated as a complete original character.
