# Bilingual CV editor (EN/PT) with Chromium PDF export

Version **1.3.0**.

**PT:** Editor HTML bilingue (EN/PT) com export PDF via Playwright/Chromium (não html2canvas como motor principal). Ver também [`LEIA-ME.md`](LEIA-ME.md).

## What it is

A single-file HTML resume editor with EN | PT switching, live edit/preview, and print-stable PDF export through Playwright Chromium (`page.pdf`). html2canvas / html2pdf is not the primary engine (it cropped the left edge and mishandled flex/grid headers).

The site is a **minimal Next.js App Router** app. Unauthenticated visitors only see `/login`, except the public read-only CV JSON at `GET /api/cv`. The editor stays behind a session cookie.

## Requirements

- Node.js 20+ (Next.js app: `npm install` then `npm run dev` / `npm run build`)
- Python 3.10+ (local PDF export only)
- Playwright Chromium: `pip install playwright` then `python -m playwright install chromium`
- Windows: optional helper `editor/Exportar_CV_PDF.bat` (falls back to Microsoft Edge channel when Chromium is missing)

## Auth (required to use the editor)

The editor HTML is not public. `middleware.ts` redirects to `/login` unless the request carries a valid HMAC-SHA256 session cookie.

Set these environment variables in the host (local `.env.local`, or Vercel Project Settings → Environment Variables). **Do not commit values.**

| Name | Purpose |
| --- | --- |
| `AUTH_USER` | Login username |
| `AUTH_PASS` | Login password |
| `AUTH_SECRET` | Long random string used to sign the session cookie |

Cookie flags: HttpOnly, Secure, SameSite=Lax, Path=/, Max-Age 8 hours.

Sign out: `POST` `/api/logout` (GET does not clear the session — avoids logout CSRF via top-level navigation).

Copy [`.env.example`](.env.example) to `.env.local` and fill in values locally. Never put real credentials in git, README, or examples.

## Public CV JSON

`GET /api/cv?lang=pt` or `GET /api/cv?lang=en` is public. It does not require the session cookie. The handler reads the published row for that `lang` from Supabase table `public.cv_data` using `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server only. If those variables are missing, the query fails, or no published row exists, the response is the embedded `DEFAULT_CV` in [`public/editor/cv_editor_caio_bilingual.html`](public/editor/cv_editor_caio_bilingual.html) — the same factory object the editor loads when `localStorage` is empty. The JSON shape below does not change between the two sources.

`POST /api/cv` is behind the same session cookie as the editor. It upserts one row per language (`pt` and `en`) with the service role key. There is no browser key. The toolbar **Publish EN + PT** keeps a `localStorage` draft (`caio_cv_editor_v1`) and then calls this route. Typing still autosaves only the draft.

Set the names in the host environment. Do not commit values. The service role key bypasses RLS; it must not use a `NEXT_PUBLIC_` prefix.

| Name | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used to read and upsert `cv_data` |

The migration [`supabase/migrations/20261029144007_cv_data.sql`](supabase/migrations/20261029144007_cv_data.sql) only creates `public.cv_data` (RLS on, `SELECT` for `anon` and `authenticated` where `published` is true, no write policies). Apply it to the shared project separately. This repository does not run it.

Response `Content-Type` is `application/json; charset=utf-8`. A row loaded from Supabase sends `Cache-Control: public, s-maxage=60, stale-while-revalidate=60` and `Vary: Origin`. A fallback to the embedded `DEFAULT_CV` (missing env, request failure, or no published row) sends `Cache-Control: public, s-maxage=60`. `lang` missing or other than `en` / `pt` returns `400` with `{"error":"lang must be en or pt"}` and `Cache-Control: private, no-store`. A broken factory file returns `500` with `{"error":"CV source is unavailable"}`.

CORS: `Access-Control-Allow-Origin` is set only when the request `Origin` is exactly `https://landingpage.caiodev.app`. Other origins get the JSON (servers and `curl` can read it) without that header, so a browser on another site cannot read it. `OPTIONS` returns `204` with `Access-Control-Allow-Methods: GET, OPTIONS` for that same origin only.

Each response contains one language. The editor publishes only the fields below. Its project drafts stay local because the portfolio has a separate project catalog. The language line is plain text on the public API.

Paste a bare ORCID iD or DOI, or its official URL. The editor validates the ORCID check digit and stores both identifiers without URL prefixes. A blank identifier hides its link. The first load upgrades older drafts while preserving custom wording. A publish request from an outdated tab returns 409 to avoid losing new fields.

```json
{
  "lang": "pt",
  "name": "string",
  "headline": "string",
  "contact": {
    "location": "string",
    "email": "string",
    "phone": "string",
    "github": "string",
    "linkedin": "string",
    "orcid": "string"
  },
  "about": "string",
  "languages": "string",
  "stack": ["string"],
  "skillGroups": [{ "cat": "string", "items": "string" }],
  "experience": [
    { "title": "string", "meta": "string", "bullets": ["string"] }
  ],
  "education": [
    { "title": "string", "meta": "string" }
  ],
  "certifications": [
    { "title": "string", "meta": "string" }
  ],
  "publications": [
    { "title": "string", "meta": "string", "description": "string", "doi": "string" }
  ]
}
```

| Field | Source in `DEFAULT_CV` |
| --- | --- |
| `name` | `name` |
| `headline` | `headline[lang]` |
| `contact.location` | `location[lang]` |
| `contact.email` / `phone` / `github` / `linkedin` | the same header fields the editor shows |
| `contact.orcid` | `orcid` |
| `about`, `languages` | `summary[lang]`, `languages[lang]` without formatting |
| `stack`, `skillGroups[]` | Technology tags and localized `cat` and `items` from `skills` |
| `experience[]` | `title[lang]`, `meta[lang]`, `bullets[lang]` (empty array when the role has no bullets) |
| `education[]` | `title[lang]`, `meta[lang]` |
| `certifications[]` | `title[lang]`, `meta[lang]` |
| `publications[]` | `title[lang]`, `meta[lang]`, `description[lang]` and `doi` |

`contact.email` and `contact.phone` are the public header already printed on the CV. They are not auth secrets.

## Quick start

1. `npm install`
2. Create `.env.local` with `AUTH_USER`, `AUTH_PASS`, and `AUTH_SECRET` (names only here — set your own values).
3. `npm run dev` and open `http://localhost:3000`. Sign in, then the EN/PT editor loads.
4. Use **EN** / **PT** in the toolbar. **Edit** enables contenteditable fields; **Preview** shows the print layout. Autosave writes a `localStorage` draft. **Publish EN + PT** publishes both languages with `POST /api/cv`. Use Export/Import JSON for backups.
5. After changing `public/editor/cv_editor_caio_bilingual.html` on disk, hard-refresh (**Ctrl+F5**).

PDF export (preferred, **local only** — not run on Vercel):

```bat
cd editor
Exportar_CV_PDF.bat
```

Or:

```bash
cd editor
python export_cv_pdf.py en pt
```

The script reads `public/editor/cv_editor_caio_bilingual.html` from disk (file://), not through the password gate. Outputs land in `%USERPROFILE%\Downloads\` as `CV_Caio_Correia_EN.pdf` and `CV_Caio_Correia_PT.pdf`.

## Export notes

- The script targets the `#resume` node only.
- CSS keep-together: each `.job` uses `break-inside: avoid`; section titles and `.job-header` use `break-after: avoid` so a section/job header is not left alone at the bottom of a page without following bullets.
- Page size is A4.
- The in-editor **Export PDF** button opens the browser print dialog (Save as PDF, headers/footers off). Prefer the `.bat` / `export_cv_pdf.py` path for consistent margins.

## Samples

The current reference PDFs live under [`samples/`](samples/). Regenerate them after content or layout edits.

## Tests

Use Node.js 22.6+ for the TypeScript tests. Run `npm test` and `npm run build`. The tests use simulated storage and never write production data.

## Deploy (Vercel)

Framework: **Next.js** (`next build` / `next start`). Set `AUTH_USER`, `AUTH_PASS`, and `AUTH_SECRET` in the Vercel dashboard for Production (and Preview if you use those deploys). This repository does not store those values.

PDF export via Playwright remains **local** (`editor/Exportar_CV_PDF.bat` / `export_cv_pdf.py`). The Vercel deployment does not run Chromium export.

The previous static rewrite `/` → editor HTML was removed so the password gate cannot be bypassed. `GET /api/cv` is excluded from that gate on purpose.

Production is linked to this GitHub repo under the project owner's Vercel account.

## Layout / content

Do not invent CV metrics or body text in docs. Resume content lives in `public/editor/cv_editor_caio_bilingual.html`.

## License / content

Resume body content is personal data owned by the author. This repository packages the editor tooling and sample PDFs for layout reference.
