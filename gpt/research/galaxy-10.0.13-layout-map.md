# Galaxy 10.0.13: evidence-backed screen map

Source APK: `ru.mobstudio.andgalaxy`, version 10.0.13, versionCode 10001300.
APK SHA-256: `53a80494b52103f4816059125955e372f145d19a0a467707e3803a92d3de92a1`.

This document records only structures confirmed in the decoded APK resources and the existing reverse-engineering notes. It is not a claim that the browser implementation is already pixel-identical.

## Main planet screen: `res/layout/ac_galaxy_full.xml`

Root: `androidx.constraintlayout.widget.ConstraintLayout`.

Confirmed hierarchy and resource IDs:
- Top region: View `2131296280`.
- Planet icon: ImageView `2131296270`.
- Planet title: TextView `2131296278` (identified in toolbar layout as `ab_planet_name`).
- Online count: TextView `2131296281` (identified as `ab_user_number_online`).
- Online label: TextView `2131296282`.
- Top-right controls: ImageViews `2131296279`, `2131296277`.
- Main content container: FrameLayout `2131296890`.
- Planet/chat coordinator: `androidx.coordinatorlayout.widget.CoordinatorLayout` ID `2131296893`.
- Message composer: LinearLayout ID `2131296428`.
- Composer contains ImageViews `2131296993`, `2131296936`, `2131296971`, `2131296323`, and the custom `ru.mobstudio.andgalaxy.views.GalaxyEditText` ID `2131296661`.
- Additional in-room action controls and overlays are separate children of the root; preserve their original visibility states and IDs when implementing them. Do not replace them with guessed buttons.

The companion `tb_galaxy_toolbar.xml` confirms the toolbar's planet icon, planet title, online count/label and two image controls.

## Planet rendering

- `fr_planet.xml` is the dedicated planet view fragment/container.
- The APK research identifies the custom `PlanetView` renderer and `ChatView`; the web renderer must consume the decoded object/graphic data rather than invent room scenery.
- Room contents are server-fed. An empty or unavailable scene must remain empty instead of receiving placeholder furniture or characters.

## Login and registration

- `ac_galaxy_login.xml`: character/login selection screen.
- `ac_galaxy_login2.xml`: alternate saved-character/recovery layout.
- `ac_galaxy_register.xml`: registration WebView container.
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

The six referenced vector drawables were decoded from the APK's binary XML. The repository SVGs for `ab_back`, `rocket`, `ab_menu_kebab`, `mid_action`, `mid_cancel_mention`, `mid_emo`, and `mid_send` were checked against their original vector path data; the icon geometry matches. The original rocket drawable uses `#202020`, unlike the white toolbar icons.

The main layout encodes a 56dp top row and composer icon slots of 48dp wide by 56dp high. Composer order is emoticons, cancel-mention, text input, send, action. The browser CSS currently uses a 56px toolbar row and 48px composer controls; this is a density-independent browser approximation, not proof of device-density pixel equivalence.

The default APK string resources resolve:
- `CLIENT_TEXT_549`: `online`
- `CLIENT_TEXT_550`: `Message in chat`
- `CLIENT_TEXT_551`: `Move your character on Planet`
- `CLIENT_TEXT_526`: `Connecting...`

Do not infer click behavior from drawable names. The rocket control's event handler still needs to be traced through the DEX before implementing its action.


## Remaining main-screen children confirmed in `ac_galaxy_full.xml`

The main root also contains these elements, which are not represented in the current browser HTML yet:

- `bot_nav` (`2131296400`): bottom navigation container, declared height 68dp.
- `bot_nav_item1` through `bot_nav_item5` (`2131296402`, `2131296407`, `2131296412`, `2131296417`, `2131296422`): five equal navigation slots.
- Their icon ImageViews are `2131296405`, `2131296410`, `2131296415`, `2131296420`, `2131296425`; each is declared 24dp square. Their TextViews are `2131296406`, `2131296411`, `2131296416`, `2131296421`, `2131296426`; the XML text values are empty.
- Badge labels use IDs `2131296403`, `2131296408`, `2131296413`, `2131296418`, `2131296423`. Several default to `99`, but their visibility is INVISIBLE in the XML. Do not display those sample values.
- The five navigation icons and labels are not assigned drawable/text values in this layout XML. Their runtime population and click behavior must be traced in DEX before adding content or actions.
- `panel_smile` (`2131296894`) and `emoticons_grid` (`2131296582`) are present as a hidden picker container and grid. The picker should not be fabricated from a generic emoji list; inspect its adapter/data source first.
- The layout also contains the planet action overlay (`action_home_left`, `action_home_right`, `action_info`, `action_left_element`, `action_right_element`), movement controls (`action_move`, `action_move_cancel`) and a move-info panel. Their initial visibility and data binding must be preserved; no click behavior is inferred from their labels alone.

This section records a known gap in the current web screen. The missing navigation and picker are intentionally not populated with guessed labels, icons, or menu actions.
