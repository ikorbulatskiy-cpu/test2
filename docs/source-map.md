# Source map: Galaxy Android 10.0.13

This map records references found directly in the supplied APK. It is not a claim that the original server implementation is included.

## Entry and recovery

APK layout: res/layout/ac_galaxy_login.xml

View IDs found in the binary XML:
- login_empty_icon
- login_empty_title
- login_empty_divider
- login_empty_new_character
- login_empty_recovery
- login_main_list_title
- login_main_list
- login_divider
- login_main_recovery

String resources found in resources.arsc:
- Create a new character or enter your recovery code
- Create character
- Enter recovery code
- Forgot recovery code
- Forgot recovery code?
- No characters
- No saved characters
- Recovery code contains 10 characters

The browser implementation translates these source labels into Russian. The recovery field length is 10 because that is the APK's stated limit.

## Room and chat

- res/layout/ac_galaxy_full.xml: main room container.
- Room view IDs found in the layout: ab_back_button, ab_planet_menu, panel_chat, panel_planet_parent, bottom_line, ab_planet_name, ab_user_number_online, bot_nav and bot_nav_item1 through bot_nav_item5.
- res/layout/fr_planet.xml: custom view class ru.mobstudio.andgalaxy.views.planetview.PlanetView.
- Chat row layouts: chat_messageview.xml, chat_messageview2.xml, chat_mymessageview.xml, chat_mymessageview2.xml.
- Chat event layouts: chat_actionview.xml, chat_myactionview.xml, chat_join_part_view.xml.

## Original web assets and bridge

The APK contains 440 files under assets/, including:
- browser_ios.js
- browser_new.css
- jquery.js
- themes.json
- smile and avatar/item asset folders

The original browser_ios.js exposes page helpers including sendRegister, sendPost, joinGalaxy, recoveryCode and sendToSocket. These helpers call the native galaBrowser bridge. The APK does not contain a standalone HTML registration site or a drop-in browser implementation of the original backend. The web project therefore does not report successful login, registration or room connection until a compatible service is available.

## Build behavior

The GitHub Pages build extracts the complete assets/ directory from Galaxy-10.0.13.apk inside Galaxy 2.zip into public/web/assets. It also places browser_new.css at the path expected by the web page.


## Official web bundle: references verified in the captured JavaScript

The official web bundle at `/web/app.53a039abe21773fe7f99.js` contains these additional server-side URL templates and service references:

- `/services/?a=user_reg`
- `/services/?a=mainmenu_help`
- `/services/?a=pay_get_balance`
- `/services/?a=user_pics_ajax&users_ids=%1`
- `/services/obj_scripts/get_obj_view.php?id=%1&v=3`
- `/clients/api/v1/%1`
- `/services/css/browser-%1.css`
- `/services/js/browser-%1.js`
- `/server_pics/%1`
- `/server_pics/%1.png`
- `/server_pics/adn/2/s8/%2.png`
- `/server_pics/adn/2/svg/%2.svg`

The WebSocket client constructs its connection from the server-provided `uri` and `port` values and chooses `ws` or `wss` based on the client protocol. The actual host and port are not hard-coded as one fixed endpoint in the captured bundle.

The capture script now also scans the official JavaScript bundle for literal static asset paths written as `/web/assets/...`, `./assets/...` or `assets/...`. URL templates containing numbered or brace placeholders are excluded because their concrete values are supplied dynamically by the original service. This does not turn the capture into a complete mirror of dynamic server content.

## Remaining source boundary

The official web bundle references server APIs, dynamically selected browser scripts/styles, user pictures, object views, theme previews and a server-provided WebSocket destination. These are remote service resources, not static files embedded in the entry HTML. The current repository does not contain the Mobstudio server implementation or its data. A static mirror cannot reproduce those services by copying the public HTML bundle alone.
