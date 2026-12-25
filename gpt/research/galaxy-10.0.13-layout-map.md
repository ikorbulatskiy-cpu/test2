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
