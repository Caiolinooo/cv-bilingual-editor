# Changelog

## 1.3.0 - 2026-12-22

- Added ORCID and publication DOI fields, bilingual research descriptions and a first-page preprint citation. Updated the profile and research skills in both languages.
- Published the summary, skill groups, technology tags and plain-text language levels through the public CV API. Existing records and local drafts keep custom content. Older tabs must reload before publishing.
- Improved mobile editing, link validation, draft recovery and synchronization between inline edits and the side panel. Refreshed both PDF samples.

## 1.2.2 - 2026-12-06

Patch: corrected expected graduation date of the B.S. in Mechanical Engineering at Centro Universitário UniFatecie. The title and the rest of the CV are unchanged.

- EN education meta: "Centro Universitário UniFatecie • May 2024 – July 2027 (expected)" (was May 2027).
- PT education meta: "Centro Universitário UniFatecie • Mai 2024 – Jul 2027 (previsão)" (was Mai 2027). Same abbreviated-month pattern as before; the word "previsão" is unchanged.
- Tests: `lib/cv-v122.test.ts` (renamed from `lib/cv-v121.test.ts`) pins the v1.2.2 projection using `lib/fixtures/v122_cv.*.json`. The v1.1.2 comparison allows this one education-date change.
- No Supabase write from this repository. The matching additive seed is applied separately.

## 1.2.1 - 2026-12-04

Patch: corrected status line of the HLME-Ouroboros paper in Publications. The title and the rest of the CV are unchanged.

- EN meta: "Preprint submitted to ScienceOpen Preprints, under editorial review (Dec 2026) • ORCID 0009-0000-5431-6607".
- PT meta: "Preprint submetido ao ScienceOpen Preprints, em revisão editorial (dez/2026) • ORCID 0009-0000-5431-6607".
- Tests: `lib/cv-v121.test.ts` (renamed from `lib/cv-v120.test.ts`) pins the v1.2.1 projection (PT sha256 `8bdde6f29453cdd651c8ec706b35590a8616dc1551e94befa16c4f70d65afbab`, EN sha256 `ec8bb1074799053dcfbfd7c5cae4c2332cf78e15dfb06b3546517a9c640e616a`) using `lib/fixtures/v121_cv.*.json`.
- No Supabase write from this repository. The matching additive seed is applied separately.

## 1.2.0 - 2026-12-04

Additive content update for remote AI and Data Engineer roles. No existing title, date, description, or bullet was changed or removed.

- New `publications` section (EN "Publications", PT "Publicações") in `DEFAULT_CV`, the resume, the side panel (add, edit, remove), and the public `GET /api/cv` JSON (after `certifications`). One entry: "HLME-Ouroboros: Deconstructing the Scaling Paradox via Compact Reasoning Engines, TransMLA Spectral KV-Cache Compression, and Holographic Latent Manifold Score Distillation (LMSD)" (status line superseded in 1.2.1). No DOI and no publication date. A Supabase row saved before 1.2.0 (no `publications` key) is still accepted and served with an empty list. Browsers with an older `localStorage` draft get the factory publications on load.
- Skills: "Azure Databricks" appended to Data & Databases / Dados & Bancos de Dados. New category AI Coding Agents / Agentes de IA para Código (Cursor, Claude Code), backed by agent co-authored commits and agent config files in the EmployeeHub, PontoFlow, and Ticket-Manager repositories.
- System Analyst (ABZ SERVIÇOS LTDA): one bullet appended at the end of the list about Cursor and Claude Code in the production workflow. The six existing bullets are unchanged.
- Tests: `lib/cv-v120.test.ts` replaces `lib/cv-v112.test.ts`. It pins the v1.2.0 projection (PT sha256 `01013257cb103547a6312ff1accf5aa9f27f2d5946075d1079e62a340eae28fc`, EN sha256 `08440687b2521304e80a015ddec3425a63d490a464d29f46be37c634e02807e4`) and checks that every v1.1.2 field and bullet in `lib/fixtures/v112_cv.*.json` is still present, unchanged, and in order.
- English level in the summary and in the languages line (EN and PT) changed from C1 to C2, at Caio's request on 2026-12-04. Surrounding wording is unchanged (including "Fluent" / "Fluente" and "technical and conversational" / "técnico e conversacional"). This field is not part of the public `GET /api/cv` JSON, so the canonical public hashes stay `01013257…` / `08440687…`.
- No Supabase write from this repository. The matching additive seed is applied separately.

## 1.1.2 — 2026-10-29

- `DEFAULT_CV` now projects exactly to the approved v1.1.2 public JSON (PT sha256 `8c2faaac55ea3529b9705ec74a24ce3077237b74ad6e5e5e28a6eeeb3ecb4bf0`, EN sha256 `04cd102d2d8a22fef9ea9591afe5043efb0ebe4dd35a95ef30bd0233cb4aae88`). Owner / Director has 8 bullets and Laser Scanner Operator III has 5, after the v1.1.1 sentences were appended. TechFix (Partner / Systems Analyst) and the Industrial Automation Technical Assistant each have 2 bullets. Each language has 49 experience bullets. `GET /api/cv` without Supabase is covered by `lib/cv-v112.test.ts`.

## 1.1.1 — 2026-10-29

- Restore experience bullets removed in 1.1.0, taken from the CV before merge `820aa6a9` (`^1`). Owner / Director keeps the SmartStore documentation bullets. Technical Drafter II keeps the former BRTech3D survey-operator bullet. Automation Technician has empty bullets in EN and PT: the two sentences belong only to Training Specialist.
- Master Serviços (Macaé, Oct 2023 – Mar 2024): the title is Laser Scanner Operator III / Operador de Laser Scanner III. The laser-scanner bullets stay on that role.
- LinkedIn companies, titles, dates, locations, and the four exact descriptions stay as in 1.1.0: Python Developer (three sentences), Training Specialist, Technical Team Lead, and Technician (CRM). New roles with no prior text (TechFix, Jackkk Comercial assistant, Product Support) are not given invented bullets.
- No Supabase write.

## 1.1.0 — 2026-10-29

- CV data sync (EN/PT `DEFAULT_CV`) to the LinkedIn source: company names, titles, dates, and locations. `package.json` version set to `1.1.0` (minor above the existing `v1.0.0` tag; the manifest had no version field). No git tag.
- Experience order follows the source. ABZ is System Analyst / Analista de Sistemas (Mar 2025 – Present, Brazil, on-site); existing ABZ bullets kept. micro1 stays AI Specialist (Contract) with the San Francisco County, CA, US, Remote location; bullets kept.
- SmartStore is Owner / Director (May 2021 – Present, Rio das Ostras, RJ). The combined "SmartStore / Jackkk Connection" documentation role is gone; those bullets were not moved (they do not match Owner / Director).
- BRtech3D is two parallel roles (Mar 2024 – Mar 2025): Technical Drafter II at BRtech3D Laser Scanning Solutions (Macaé, RJ, hybrid; no bullets in the source) and Python Developer at BRTech3D (existing Python/PostGIS bullets kept). "Laser Master Engineering Services" is Master Serviços (Oct 2023 – Mar 2024, Macaé, RJ, on-site). The job title for that role was corrected in 1.1.1. Removed "Topographical Survey Operator II" (Dec 2022 – Aug 2023); that role is not in the source.
- Added TechFix (Partner / Systems Analyst, Feb 2018 – Dec 2018, Rio das Ostras), Jackkk Connection Comercial Automation Technician (Apr 2021 – Apr 2022, Macaé, RJ), and Jackkk Comercial onshore e offshore Industrial Automation Technical Assistant (Jun 2017 – Dec 2017, Granja dos Cavaleiros, Macaé). Training Specialist at Jackkk Connection Comercial keeps the training bullets (May 2017 – Mar 2021; source has no location).
- Diesel Line Cambuí split into Technical Team Lead (Aug 2016 – May 2017; LinkedIn lead sentences kept), Product Support (Aug 2015 – May 2017, Rio das Ostras; no bullets), and Technician (Oct 2015 – Aug 2016; the career/CRM sentence). BRTech3D Python Developer bullets are the three LinkedIn sentences.
- Education: Centro Universitário UniFatecie, May 2024 – May 2027 (expected); Instituto Federal Fluminense (high school, industrial automation, no dates in the source); Alternativa Colégio, 2013 – 2015; ETP Escola Técnica, 2013 – 2015 (replaces "ETP Escola Técnica Brasil", Jan 2014 – Jan 2016).
- New Certifications section, same entries as the source (names, issuers, dates, credential IDs). The source spelling "Micro1 Hackaton 2026" is kept.
- Headline set to the LinkedIn line (PT as published; EN is the faithful translation). Summary, projects, skills, languages, and contact fields were not rewritten. No new metrics or technologies. Browsers with a saved CV in `localStorage` (`caio_cv_editor_v1`) still show the old experience until "Reset to factory default"; a missing `certifications` array is filled from the factory default.
- Training Specialist (Jackkk Connection Comercial, May 2017 – Mar 2021) keeps the two LinkedIn sentences as bullets. PT is the source text; EN is the faithful translation. README and LEIA-ME cite version 1.1.0.
- PDF export (`editor/export_cv_pdf.py`) lets `.job-meta` wrap (`white-space: normal`, `max-width: 46%`). That line break is required so long company names and locations fit on the page.
- Public read-only `GET /api/cv?lang=pt|en` projects `DEFAULT_CV` from the editor HTML (headline, public contact, experience, education, certifications). No auth cookie. CORS only for `https://landingpage.caiodev.app`. `Cache-Control: s-maxage=3600, stale-while-revalidate`. No database or KV: browser Save stays in `localStorage` and is not part of this response.
- `public.cv_data` migration (create-only, shared Supabase project). `GET /api/cv` reads the published row and falls back to embedded `DEFAULT_CV` when env, the row, or the request fails. A Supabase hit uses `Cache-Control: s-maxage=3600, stale-while-revalidate`. The embedded fallback uses `Cache-Control: public, s-maxage=60`. `POST /api/cv` upserts `pt` and `en` with `SUPABASE_SERVICE_ROLE_KEY` after the existing session check. Editor Save publishes; `localStorage` stays the draft. Migration is not applied from this repo.

## 2026-10-06

- CV tailored (EN/PT `DEFAULT_CV`) for backend / developer-tools Software Engineer roles (JD keywords: TypeScript, Node.js, APIs, SDKs, CLI, auth, rate limits).
- Headline: "Backend Engineer (TypeScript/Node.js) · APIs & Developer Tools · AI Specialist".
- Summary rewritten to lead with building/maintaining APIs and developer-facing tools: 600+ API routes (EmployeeHub), JWT + 2FA + RLS/ACL authorization, cross-product API contracts (HMAC sync), retry/fallback on rate-limit/503, open-source developer tools.
- ABZ experience: new bullets for the Node.js/TypeScript API layer (600+ REST routes, JWT, 2FA, RLS/ACL, LGPD) and the PontoFlow↔EmployeeHub API contract; VPN bullet merged into CI/CD.
- BRTech3D: REST API bullet now states APIs were designed and maintained, not just "integrated".
- Projects: MCP project retitled "Developer Tools — MCP Servers & SGLang Commander (Open Source)"; CloudSec bullet makes 503/rate-limit retry explicit; PontoFlow stack names the Node.js server runtime.
- Skills (Backend): added API design & contracts, authentication & authorization (JWT, 2FA, RLS, ACL, HMAC), resilience patterns (retries, fallback, rate-limit/503 handling).
- Regenerated sample PDFs (EN/PT) via Chromium export.

## 2026-10-01

- CV data refresh (EN/PT `DEFAULT_CV`): headline "AI Specialist · Data Engineer · Backend Developer"; new summaries focused on LLM training/evaluation (SFT, DPO/RLHF, LoRA/QLoRA, red teaming) + backend/data engineering.
- Removed the "Core Competencies & Experience Matrix" table section (data, resume template, editor panel, CSS, i18n labels). The resume now goes from the summary straight into Professional Experience, matching the ATS-friendly DOCX layout.
- Experience: micro1 AI Specialist contract (Aug–Sep 2026) added with 5 bullets (SFT/DPO, red teaming, code benchmarking, local LLM serving with vLLM/SGLang/llama.cpp, dataset curation); ABZ dates corrected to Mar 2025 – Present with HR metrics (−40% workload, −95% approval time) and Ticket-Manager; BRTech3D condensed; "Laser Master Engineering Services" name fixed.
- Projects: Portal ABZ live URL → portal.groupabz.com; PontoFlow live URL → ponto-flow.vercel.app; Invoice ABZ marked private repo; MCP project repo → sglang-commander (SGLang Commander GUI bullet added).
- Skills reorganized into 6 categories: AI & LLM Engineering / Backend / Frontend / Data & Databases / Cloud & DevOps / Testing & QA.
- Education: UniFatecie B.S. dates → May 2024 – May 2027 (expected).
- Sample PDFs (EN/PT) regenerated with the new data via `editor/export_cv_pdf.py`.
- Note: browsers with a previously saved CV in localStorage keep showing the old copy until "Reset to factory default" is clicked.

## 2026-09-23

- Password gate: Next.js App Router serves the existing EN/PT editor only after an HMAC-SHA256 session cookie (`AUTH_USER` / `AUTH_PASS` / `AUTH_SECRET`). Static `/` rewrite removed so auth cannot be bypassed. Playwright PDF export remains local. Logout is POST-only so a cross-site GET cannot clear the session.

- Vercel static hosting: `vercel.json` rewrite `/` → editor HTML; Deploy section in README (PDF export stays local).

- PDF export: Playwright/Chromium native (`export_cv_pdf.py` + `Exportar_CV_PDF.bat`); html2canvas abandoned as primary engine (left-crop / header alignment fix).
- Print CSS: job blocks `break-inside: avoid`; section/job headers keep-with-next (no orphan EXPERIENCE + title without bullets).
- Editor: bilingual EN/PT console; header title left / meta right (CSS grid).
