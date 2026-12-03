# Telegram launch integration 2.0.1

Uses Telegram Main Mini App direct links (https://core.telegram.org/bots/webapps). Configure a dedicated bot in BotFather, set Main Mini App HTTPS URL to a verified stable public YangiYil origin, and set the public build variable VITE_TELEGRAM_BOT_USERNAME to the actual bot username without @. No bot token is used in frontend. Without the variable, normal browser sharing remains available.

Friend tree route accepts validated UUID from browser hash, Telegram start_param or tgWebAppStartParam. These values are routing hints only, never authentication or ownership credentials. Telegram ready/expand is called defensively; sharing uses openTelegramLink when available. Bot registration, public stable URL, database migration 005 and integration testing remain pending. Do not register or replace any existing bot webhook or production configuration. No Telegram credentials, environment changes or messages were sent.
