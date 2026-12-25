# Galaxy 10.0.13: verified toolbar and composer resources

Source: `res/layout/ac_galaxy_full.xml`, `res/drawable/*.xml`, and the APK `resources.arsc` resource table.

## Toolbar

The main layout defines:
- View ID `2131296270`, source drawable ID `2131230762` = `ab_back`.
- Planet title TextView ID `2131296278`.
- Online count TextView ID `2131296281`.
- Online label TextView ID `2131296282`.
- Right ImageView ID `2131296279`, source drawable ID `2131231194` = `rocket`.
- Right ImageView ID `2131296277`, source drawable ID `2131230765` = `ab_menu_kebab`.

The resource table maps drawable entry indexes 42, 45 and 474 to `ab_back`, `ab_menu_kebab` and `rocket` respectively.

## Composer

The original horizontal LinearLayout is view ID `2131296428`. Its child order is:
1. ImageView view ID `2131296993`, drawable ID `2131231082` = `mid_emo`.
2. ImageView view ID `2131296936`, drawable ID `2131231081` = `mid_cancel_mention`.
3. `ru.mobstudio.andgalaxy.views.GalaxyEditText`, view ID `2131296661`.
4. ImageView view ID `2131296971`, drawable ID `2131231083` = `mid_send`.
5. ImageView view ID `2131296323`, drawable ID `2131231080` = `mid_action`.

The drawable resource table maps entry indexes 360-363 to those four exact names. The order above follows the child sequence in `ac_galaxy_full.xml`; do not reorder by resource-table index. Each ImageView has a 48dp width and 56dp height in the source layout. The text field has width 0dp and weight 1.

## Browser implementation changes

- Replaced the two-button composer with the five-child original order above.
- Added the original vector path data for the four composer icons and toolbar drawables as SVG assets.
- Added the second right-side toolbar control, the rocket.
- Removed the guessed menu/logout and back-button click handlers. Their exact original actions have not yet been confirmed from the DEX call sites, so the controls are visual only until verified.
- Did not assign guessed behavior to the action, cancel-mention, or emoticon controls.

Do not infer the meaning of an icon's click action from its appearance or resource name. Confirm it from the original event wiring before implementing.
