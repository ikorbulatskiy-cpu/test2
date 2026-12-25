# Galaxy 10.0.13 repository asset audit

Branch audited: `gpt-game-foundation`.
Scope: `gpt/public/assets/galaxy/` and `gpt/public/assets/galaxy-10.0.13-manifest.json`.

## What is actually present

The checked-in asset tree contains:
- A small subset of character-selection and character-rendering images.
- A subset of `hb` WebP files.
- Several toolbar/composer SVGs.
- Other isolated image files and directories.

The manifest describes 344 source assets: 186 `hb`, 5 `aura`, 20 `rating`, and 133 `smiles`. The manifest explicitly says it is metadata only and does not contain the binary image files.

## What is not established by this repository audit

- The manifest is not proof that all 344 binary files are deployed in the repository.
- The manifest's visual classifications are contact-sheet candidates, not authoritative server/shop taxonomy.
- The audited asset tree does not show a checked-in `smiles/` asset directory or the 133 smile image files.
- The original emoticon adapter, item binding, ordering, and click behavior have not been traced.
- The five bottom-navigation icons, labels, visibility logic, data source, and click handlers remain unresolved.

## Implementation consequence

Do not populate the browser emoticon grid from the manifest, substitute Unicode emoji, or generate navigation icons and labels. First recover the actual source binaries and trace the DEX adapter and event handlers. Until then, retain only the verified empty, initially hidden six-column grid structure.

This audit describes the checked-in branch contents, not the contents of the user's separate Library ZIP archives.


## Registration appearance cleanup

The browser registration previously exposed two hard-coded head choices (`100408_`, `101716_`) and two clothing choices (`b101_`, `b102_`) with generic labels "Вариант 1/2". The checked-in APK research does not establish these as the original registration choices or prove that these four assets form the registration selector catalog. Those selectors and their client-side preview handlers have been removed. New browser-created character records now store an empty appearance object rather than fabricated skin, hair, outfit, head, and clothing defaults.

This does not reconstruct the original registration form. The APK identifies `ac_galaxy_register.xml` as a WebView container; the actual remote registration page/form and its data contract remain unresolved. Nickname/gender fields in the current web registration are still part of the project's own backend flow, not a verified copy of the original WebView form.
