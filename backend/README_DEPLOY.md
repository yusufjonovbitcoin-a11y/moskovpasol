# Backend deploy

Bu papka **Playwright** brauzer avtomatlashtirishini ishlatadi. Vercel serverless muhitida brauzer odatda ishlamaydi.

## Tavsiya etilgan variantlar

- **Mahalliy kompyuter**: `python -m venv .venv`, `pip install -r requirements.txt`, `playwright install chromium`, keyin `python bot.py`
- **VPS / Windows server**: xuddi shu, `.env` ni serverda yarating (`cp .env.example .env`)

## `.env`

Asl kalitlarni gitga qo'ymang. `cp .env.example .env` va qiymatlarni to'ldiring.

## Katta fayllar

`fake_cam.y4m` va boshqa generatsiya qilingan fayllar `.gitignore` da. Videoni mahalliyda `ffmpeg` orqali yarating (bot ichidagi `prepare_fake_video`).
