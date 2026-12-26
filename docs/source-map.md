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
