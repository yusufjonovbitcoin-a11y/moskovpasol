# 🤖 Auto Login Bot

## O'rnatish

```bash
# 1. Kerakli kutubxonalarni o'rnatish
pip install playwright

# 2. Playwright brauzerini o'rnatish
playwright install chromium

# 3. Botni ishga tushirish
python bot.py
```

## Sozlamalar (bot.py ichida)

```python
LOGIN_URL = "http://localhost:3000"   # Sayt manzili
EMAIL    = "emailingiz@gmail.com"      # Emailingiz
PASSWORD = "parolingiz"                # Parolingiz
```

## Natija
- Bot avtomatik email va parolni to'ldiradi
- Sign In tugmasini bosadi
- `login_result.png` — screenshot saqlaydi

## Telegram sozlash

`.env` ichida quyidagilarni to'ldiring:

```env
TELEGRAM_BOT_TOKEN=123456:ABC...
TELEGRAM_CHAT_ID=123456789
TELEGRAM_PROXY_URL=
TELEGRAM_API_BASE=https://api.telegram.org
```

Ro'yxatdan o'tish to'liq tugasa, bot Telegramga ism-familiya va har bir qism screenshotlarini yuboradi.

Agar `api.telegram.org timeout` chiqsa, VPN/proxy yoqing yoki `TELEGRAM_PROXY_URL` ga HTTP proxy yozing, masalan `http://127.0.0.1:7890`.
