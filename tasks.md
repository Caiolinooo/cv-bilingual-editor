# Tasks

## CV sync com LinkedIn (fonte da verdade, 2026-10-29)

- [x] Corrigir empresas, cargos, datas e locais em `DEFAULT_CV` (EN/PT)
- [x] Remover Topographical Survey Operator II
- [x] Incluir certificações da fonte (sem métricas novas)
- [x] Manter bullets só quando compatíveis com cargo/empresa
- [x] Bump minor `1.1.0` em `package.json` / lockfile; entrada no CHANGELOG
- [x] Não implementar a landing em si
- [x] `GET /api/cv?lang=pt|en` lê o `DEFAULT_CV` do HTML (sem KV/banco)
- [x] Migration `public.cv_data` (só criação) + POST autenticado + fallback do GET. Sem aplicar no Supabase.
- [ ] Push / PR só depois do QA (uma push). Sem merge, sem tag

## Password gate (Next.js)

- [x] Add minimal Next.js App Router (TypeScript)
- [x] Move editor HTML to `public/editor/` (no CV body invented)
- [x] `middleware.ts` redirects to `/login` without a valid HMAC session cookie
- [x] Login form + `/api/login` (`timingSafeEqual`) + POST-only `/api/logout` (no GET CSRF)
- [x] Session cookie: HMAC-SHA256, HttpOnly, Secure, SameSite=Lax, Path=/, 8h
- [x] Update README / LEIA-ME / vercel.json (no static rewrite that bypasses auth)
- [x] Document env names only; no secrets in the repo
