# Vercel deploy (web)

## Sozlamalar

- **Root Directory** (Vercel loyihasida): `web`
- Build: `npm run build`
- Output: `out` (Vite `vite.config.ts` ichida `build.outDir`)

`vercel.json` loyiha ildizida (`web/`) — Vercel uni avtomatik o'qiydi.

## SPA routing

`react-router-dom` uchun barcha yo'llar `index.html` ga yo'naltiriladi; `assets/` statik fayllarga tegmaslik uchun istisno qoldirilgan.

## Environment

Agar `vite.config.ts` da `BASE_PATH`, `PROJECT_ID` va hokazo ishlatilsa, Vercel **Settings → Environment Variables** dan qo'shing.

Mahalliy tekshirish:

```bash
cd web
npm ci
npm run build
npx vite preview --outDir out
```
