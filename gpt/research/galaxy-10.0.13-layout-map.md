# Galaxy 10.0.13: evidence-backed screen map

Source APK: `ru.mobstudio.andgalaxy`, version 10.0.13, versionCode 10001300.
APK SHA-256: `53a80494b52103f4816059125955e372f145d19a0a467707e3803a92d3de92a1`.

This document records only structures confirmed in the decoded APK resources and reverse-engineering notes. It is not a claim that the browser implementation is already pixel-identical.

## Main planet screen: `res/layout/ac_galaxy_full.xml`

Root: `androidx.constraintlayout.widget.ConstraintLayout`.

Confirmed hierarchy and resource IDs:
- Top region: View `2131296280`.
- Left toolbar navigation: ImageView `2131296270`, drawable `ab_back`.
- Planet title: TextView `2131296278` (`ab_planet_name`).
- Online count: TextView `2131296281` (`ab_user_number`).
- Online label: TextView `2131296282` (`ab_user_number_online`).
- Top-right controls: ImageViews `2131296279` (`rocket`) and `2131296277` (`ab_menu_kebab`).
- Main content container: FrameLayout `2131296890`.
- Planet/chat coordinator: `androidx.coordinatorlayout.widget.CoordinatorLayout` ID `2131296893`.
- Message composer: LinearLayout ID `2131296428`.
- Composer order: `smile_button` `2131296993`, `reply_icon` `2131296936`, custom `GalaxyEditText` `2131296661`, `send_button` `2131296971`, `action_action` `2131296323`.
- Additional in-room action controls and overlays are separate children of the root; preserve their original visibility states and IDs when implementing them. Do not replace them with guessed buttons.

The companion `tb_galaxy_toolbar.xml` confirms the toolbar's planet title, online count/label and two image controls.

## Planet rendering

- `fr_planet.xml` is the dedicated planet view fragment/container.
- The APK research identifies the custom `PlanetView` renderer and `ChatView`; the web renderer must consume decoded object/graphic data rather than invent room scenery.
- Room contents are server-fed. An empty or unavailable scene must remain empty instead of receiving placeholder furniture or characters.

## Login and registration

- `ac_galaxy_login.xml`: character/login selection screen with an empty-state group, saved-character list, and a recovery-code panel.
- `ac_galaxy_login2.xml`: alternate saved-character screen with a RecyclerView, empty-state view, and a separate recovery-code input panel.
- `login_user_item.xml`: saved-character row containing an avatar ImageView, nickname TextView and trailing ImageView.
- `login_adduser_item.xml`: add-character row with the same avatar/text structure and a different trailing image.
- `ac_galaxy_register.xml`: registration WebView container (`GalaxyWebView`) with loader and browser-tip views.
- In `ac_galaxy_login.xml`, the recovery input has maxLength 10 and password input type; in `ac_galaxy_login2.xml`, the recovery EditText also has maxLength 10. The native recovery handler additionally rejects codes shorter than 8 characters. This establishes the client-side 8–10 character range, not the full server-side validation rules.
- Exact registration fields and transitions must be taken from the registration WebView code and its server contract, not inferred from the container XML.

## Chat row templates

- `chat_messageview.xml`, `chat_messageview2.xml`: incoming message layouts.
- `chat_mymessageview.xml`, `chat_mymessageview2.xml`: own-message layouts.
- `chat_actionview.xml`, `chat_myactionview.xml`: action rows.
- `chat_join_part_view.xml`: join/part event row.
- `fr_chat_list.xml`: chat list container.
- Incoming and own messages have distinct alignment/layouts. Do not normalize them into one invented bubble component.

## Profile, navigation, emoticons and themes

- `profile_layout.xml`: compact profile layout.
- `ad_nav_item_profile.xml` and `nav_menu.xml`: expanded navigation/profile structure.
- `ad_nav_item_common.xml`: common navigation row template. It contains a 32dp icon ImageView, a text label and a badge TextView.
- `ad_nav_item_bottom.xml`: alternate bottom navigation row template containing a text label.
- `emoticons_grid.xml`, `fr_emoticons.xml`: emoticon picker.
- `theme_pick_bottom_sheet.xml`, `theme_pick_bottom_sheet2.xml`, `theme_pick_item.xml`, `theme_pick_auto_item.xml`: theme selection layouts.
- `menu_item_chat.xml`: chat menu item.

## Implementation rules

1. Preserve original screen/component names and separate templates.
2. Keep unknown resource IDs, packet fields and script instructions opaque until their semantics are verified.
3. Do not fabricate character options, room objects, menu items, colors, labels, or transitions.
4. Implement a behavior only when confirmed by decoded resources, code paths, or observed protocol.
5. Keep the existing browser/server/database infrastructure; adapt its rendering and UI to this evidence rather than replacing backend/auth/storage.
6. This map is a source-of-truth checklist, not a substitute for the remaining DEX and resource-ID analysis.

## Verified drawable and view-ID mapping

The resource table `resources.arsc` resolves the main-screen references as follows:

| Android view ID | Resource ID | Resource name | Verified role |
|---|---:|---|---|
| `2131296270` (`ab_back_button`) | `2131230762` | `ab_back` | Left toolbar navigation |
| `2131296279` (`ab_rocket`) | `2131231194` | `rocket` | First right-side toolbar control |
| `2131296277` (`ab_planet_menu`) | `2131230765` | `ab_menu_kebab` | Rightmost toolbar menu |
| `2131296993` (`smile_button`) | `2131231082` | `mid_emo` | First composer icon, emoticons |
| `2131296936` (`reply_icon`) | `2131231081` | `mid_cancel_mention` | Second composer icon, cancel mention |
| `2131296661` (`input`) | — | `GalaxyEditText` | Native chat text input |
| `2131296971` (`send_button`) | `2131231083` | `mid_send` | Fourth composer control, send |
| `2131296323` (`action_action`) | `2131231080` | `mid_action` | Fifth composer control, action |

The referenced vector drawables were decoded from the APK's binary XML. The rocket drawable uses `#202020`, unlike the white toolbar icons.

The main layout encodes a 56dp top row and composer icon slots of 48dp wide by 56dp high. Composer order is emoticons, cancel-mention, text input, send, action. The browser CSS currently uses a 56px toolbar row and 48px composer controls; this is a density-independent browser approximation, not proof of device-density pixel equivalence.

The default APK string resources resolve:
- `CLIENT_TEXT_549`: `online`
- `CLIENT_TEXT_550`: `Message in chat`
- `CLIENT_TEXT_551`: `Move your character on Planet`
- `CLIENT_TEXT_526`: `Connecting...`

Do not infer click behavior from drawable names. The rocket control's event handler still needs to be traced through the DEX before implementing its action.

## Bottom navigation: exact static structure

The `ac_galaxy_full.xml` root contains `bot_nav` (`2131296400`), a 68dp-high bottom container anchored to the bottom edge. It has five equal-width child slots:
- `bot_nav_item1` through `bot_nav_item5`: IDs `2131296402`, `2131296407`, `2131296412`, `2131296417`, `2131296422`.
- Each slot contains an ImageView of 24dp square and a TextView. The first pair is `2131296405` / `2131296406`; subsequent pairs are `2131296410` / `2131296411`, `2131296415` / `2131296416`, `2131296420` / `2131296421`, `2131296425` / `2131296426`.
- Labels are empty in the layout XML and icons have no static drawable assigned there.
- Each slot also has a badge panel and badge TextView. The sample text `99` is marked INVISIBLE by default and must not be shown as live data.
- `ad_nav_item_common.xml` independently confirms the runtime row pattern: 32dp icon, label, badge. This is a separate navigation-menu row template, not proof of the five bottom-slot labels.
- The actual five bottom-slot icon resources, labels, data source and click handlers remain unresolved. Do not fill the slots with guessed icons or labels.

## Emoticon picker: exact static structure

- `panel_smile` (`2131296894`) is a FrameLayout initially GONE.
- Its child `emoticons_grid` (`2131296582`) is a six-column GridView with spacing and padding defined in XML.
- `fr_emoticons.xml` also contains a six-column GridView; `emoticons_grid.xml` defines the item/grid container.
- The picker must use the original adapter/data and original smile resources. A generic Unicode emoji picker is not equivalent.

## Known implementation gaps

The browser page now contains the five-slot bottom-navigation DOM structure with the original view IDs. It remains hidden because the APK's runtime visibility, icon resources, labels, data source and click handlers have not yet been established. The page now contains the original emoticon picker container and six-column grid structure, initially hidden and empty. The actual adapter, item layout, data source, and click behavior remain unresolved, so no emoji have been inserted. The page still does not reproduce the native login selection layouts or original navigation drawer rows. These runtime details must be traced from the correct Galaxy 10.0.13 DEX. No labels, icons, tabs or actions have been invented to fill these gaps.

The browser toolbar IDs were aligned with the decoded resource table: `ab_user_number` is the online count (`2131296281`), `ab_user_number_online` is its label (`2131296282`), and the rocket view is `ab_rocket` (`2131296279`). The online-count update handler now targets `#ab_user_number`.


## Asset coverage audit

The checked-in branch's asset inventory has been compared with the APK asset manifest. The manifest is metadata only; it does not include the 133 smile binaries. The repository audit does not establish that the full original smile set is present. See [the asset audit](galaxy-10.0.13-asset-audit.md). Do not fill the emoticon grid from guessed emoji or manifest classifications.

The separate [toolbar and composer resource map](galaxy-10.0.13-toolbar-composer-resources.md) has been corrected to match the exact child order in `ac_galaxy_full.xml`.


## Browser compatibility note: recovery code length

The APK layout's recovery EditText has `maxLength=10`, and the inspected native recovery handler rejects codes shorter than 8. The current browser project's own server, however, generates 11-character recovery codes and validates exactly 11 characters in `gpt/server.js`. The browser input now allows 8–11 characters so characters created by this server can be recovered. This is an explicit compatibility difference in the current web backend, not a claim about the original APK's maximum accepted code length.


## Registration source boundary

The current registration screen is not yet a faithful copy of Galaxy's registration. The APK layout `ac_galaxy_register.xml` is a WebView container; the remote form contract is unresolved. The inspected Android dynamic action handler lists separate `register` and `recover` actions, but the list does not reveal the original remote URL or request schema. See [registration evidence](galaxy-10.0.13-registration-evidence.md).

Unverified head/clothing selectors and fabricated appearance defaults have been removed from the browser flow. This prevents assigning invented visual data to new characters while the original registration and character-description formats remain under investigation.


## Character runtime reconstruction

The i41 asset resolver and verified xw1 aura-rating thresholds are implemented in `public/world-engine.js`. The exact yw1 character-description grammar and pl0/gz1 layer-field semantics remain unresolved, so no guessed parser is connected. The temporary registration flow also remains distinct from the original remote WebView contract. Details and required source evidence: [character runtime research](galaxy-10.0.13-character-runtime.md).


## Recovery input parity correction

The browser recovery field now follows the inspected native login XML: password input, maximum length 10, with the native handler's minimum length of 8. The previous browser-only maximum of 11 was not supported by the inspected layout and has been removed. This does not claim that the server accepts every 8–10 character value; server-side validation remains authoritative.


## Browser parity audit

The current browser implementation's remaining non-source-backed layout and behavior differences are tracked separately in [the browser parity audit](galaxy-10.0.13-browser-parity-audit.md). In particular, its chat row templates, responsive proportions, login form and reconnect overlay are not yet a faithful reproduction of the original Android layouts. The audit distinguishes these provisional browser choices from verified APK structures.
