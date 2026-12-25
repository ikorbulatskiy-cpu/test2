# Galaxy 10.0.13: resolved default room strings

Resolved from `resources.arsc`, package `ru.mobstudio.andgalaxy`, string type ID 17:

| Resource ID | Resource entry | Default value | Referenced by |
|---|---:|---|---|
| `2131821038` | 494 | `online` | `ab_user_number_online` label |
| `2131821040` | 496 | `Message in chat` | `GalaxyEditText` hint |
| `2131821041` | 497 | `Move your character on Planet` | In-room movement hint |

The planet-name TextView in `ac_galaxy_full.xml` has the literal initial text `.`; the actual planet name is supplied at runtime. The online count's initial literal is `1`.

Only the default resource configuration is present for these strings in the inspected APK resource table. Do not invent Russian translations and label them as original APK strings.
