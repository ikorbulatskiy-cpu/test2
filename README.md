# Galaxy Web

Веб-перенос на основе предоставленного Galaxy Android 10.0.13 APK.

## Подтверждённые элементы исходника

- Экран входа: пустое состояние, создание персонажа, поле кода восстановления и список сохранённых персонажей (ac_galaxy_login.xml).
- Строки APK: Create a new character or enter your recovery code, Create character, Enter recovery code, Forgot recovery code, Recovery code contains 10 characters.
- Экран комнаты: ac_galaxy_full.xml, область игрового мира fr_planet.xml, отдельные XML-шаблоны входящих и собственных сообщений.
- Оригинальные клиентские ресурсы: 440 файлов в assets/, включая browser_ios.js, browser_new.css, jquery.js, themes.json, смайлы, ауры, рейтинги и графику.

## Текущая реализация

- Веб-страница входа использует подтверждённые строки и 10-символьный формат кода восстановления.
- Сборка извлекает оригинальные APK assets в public/web/assets.
- Экран регистрации в Android-клиенте размещён в GalaxyWebView; HTML формы не входит в APK.
- browser_ios.js обращается к нативному мосту galaBrowser и API-событиям Android/iOS. Он не является самостоятельным веб-сайтом и не может авторизовать пользователя без совместимого серверного API.
- Запросы входа и регистрации пока не отправляются. Локальная форма не имитирует успешную авторизацию.

## Запуск

npm install
npm run build
npm start

Проверка сервера: GET /health.
