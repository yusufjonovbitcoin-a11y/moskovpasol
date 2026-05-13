# moskovpasol

Monorepo: React (Vite) frontend va Python (Playwright) avtomatlashtirish backend.

## Tuzilma

| Papka | Tavsif |
|--------|--------|
| `web/` | Face ID ro'yxatdan o'tish UI (Vite + React + TypeScript) |
| `backend/` | Playwright bot, 2Captcha, OpenAI Vision, IMAP/SMTP |

## GitHub

Remote: `https://github.com/yusufjonovbitcoin-a11y/moskovpasol.git`

Birinchi marta push:

```bash
cd moskovpasol
git init
git add .
git commit -m "Initial commit: web + backend"
git branch -M main
git remote add origin https://github.com/yusufjonovbitcoin-a11y/moskovpasol.git
git push -u origin main
```

## Vercel (faqat `web/`)

1. [Vercel](https://vercel.com) da **Add New Project** → GitHub dan `moskovpasol` ni tanlang.
2. **Root Directory**: `web`
3. Build sozlamalari `web/vercel.json` da; chiqish papkasi: `out` (Vite `vite.config.ts` bo'yicha).
4. `web` da kerak bo'lsa environment o'zgaruvchilarni qo'shing (`BASE_PATH` va boshqalar).

Backend (Playwright, brauzer) Vercel serverless da ishlamaydi — uni mahalliy, VPS yoki [Railway](https://railway.app/) / [Render](https://render.com/) da ishga tushiring.

Batafsil: [web/README_VERCEL.md](web/README_VERCEL.md), [backend/README_DEPLOY.md](backend/README_DEPLOY.md).
