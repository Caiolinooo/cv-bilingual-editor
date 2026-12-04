import { readFileSync, statSync } from "node:fs";
import path from "node:path";

export const CV_HTML_PATH = path.join(
  process.cwd(),
  "public",
  "editor",
  "cv_editor_caio_bilingual.html",
);

export const LANDING_ORIGIN = "https://landingpage.caiodev.app";
export const CV_CACHE_CONTROL = "s-maxage=3600, stale-while-revalidate";
export const CV_FALLBACK_CACHE_CONTROL = "public, s-maxage=60";

const DEFAULT_CV_START = "const DEFAULT_CV = ";
const DEFAULT_CV_END = ";\n\nlet cv";

export type CvLang = "en" | "pt";

type Bilingual = {
  en: string;
  pt: string;
};

type BilingualBullets = {
  en: string[];
  pt: string[];
};

export type FactoryCv = {
  name: string;
  headline: Bilingual;
  location: Bilingual;
  email: string;
  phone: string;
  github: string;
  linkedin: string;
  experience: Array<{
    title: Bilingual;
    meta: Bilingual;
    bullets: BilingualBullets;
  }>;
  education: Array<{ title: Bilingual; meta: Bilingual }>;
  certifications: Array<{ title: Bilingual; meta: Bilingual }>;
  publications: Array<{ title: Bilingual; meta: Bilingual }>;
};

export type PublicCvEntry = {
  title: string;
  meta: string;
};

export type PublicCvExperience = PublicCvEntry & {
  bullets: string[];
};

export type PublicCv = {
  lang: CvLang;
  name: string;
  headline: string;
  contact: {
    location: string;
    email: string;
    phone: string;
    github: string;
    linkedin: string;
  };
  experience: PublicCvExperience[];
  education: PublicCvEntry[];
  certifications: PublicCvEntry[];
  publications: PublicCvEntry[];
};

type CacheEntry = {
  mtimeMs: number;
  cv: FactoryCv;
};

let cache: CacheEntry | null = null;

export function parseCvLang(value: string | null): CvLang | null {
  if (value === "en" || value === "pt") return value;
  return null;
}

export function extractDefaultCvJson(html: string): string {
  const start = html.indexOf(DEFAULT_CV_START);
  if (start < 0) {
    throw new Error("DEFAULT_CV not found");
  }
  const jsonStart = start + DEFAULT_CV_START.length;
  const end = html.indexOf(DEFAULT_CV_END, jsonStart);
  if (end < 0) {
    throw new Error("DEFAULT_CV terminator not found");
  }
  return html.slice(jsonStart, end);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readBilingual(value: unknown, label: string): Bilingual {
  if (!isRecord(value) || typeof value.en !== "string" || typeof value.pt !== "string") {
    throw new Error(`Invalid bilingual field: ${label}`);
  }
  return { en: value.en, pt: value.pt };
}

function readBullets(value: unknown, label: string): BilingualBullets {
  if (!isRecord(value) || !Array.isArray(value.en) || !Array.isArray(value.pt)) {
    throw new Error(`Invalid bullets: ${label}`);
  }
  const en = value.en.map((item) => {
    if (typeof item !== "string") throw new Error(`Invalid bullet: ${label}`);
    return item;
  });
  const pt = value.pt.map((item) => {
    if (typeof item !== "string") throw new Error(`Invalid bullet: ${label}`);
    return item;
  });
  return { en, pt };
}

function readEntries(value: unknown, label: string): Array<{ title: Bilingual; meta: Bilingual }> {
  if (!Array.isArray(value)) throw new Error(`Invalid list: ${label}`);
  return value.map((item, index) => {
    if (!isRecord(item)) throw new Error(`Invalid entry: ${label}.${index}`);
    return {
      title: readBilingual(item.title, `${label}.${index}.title`),
      meta: readBilingual(item.meta, `${label}.${index}.meta`),
    };
  });
}

export function parseFactoryCv(html: string): FactoryCv {
  return parseFactoryObject(JSON.parse(extractDefaultCvJson(html)));
}

export function parseFactoryObject(raw: unknown): FactoryCv {
  if (!isRecord(raw)) throw new Error("DEFAULT_CV is not an object");
  if (typeof raw.name !== "string") throw new Error("Invalid name");
  if (typeof raw.email !== "string" || typeof raw.phone !== "string") {
    throw new Error("Invalid contact");
  }
  if (typeof raw.github !== "string" || typeof raw.linkedin !== "string") {
    throw new Error("Invalid contact links");
  }
  if (!Array.isArray(raw.experience)) throw new Error("Invalid experience");

  const experience = raw.experience.map((item, index) => {
    if (!isRecord(item)) throw new Error(`Invalid experience.${index}`);
    return {
      title: readBilingual(item.title, `experience.${index}.title`),
      meta: readBilingual(item.meta, `experience.${index}.meta`),
      bullets: readBullets(item.bullets, `experience.${index}.bullets`),
    };
  });

  return {
    name: raw.name,
    headline: readBilingual(raw.headline, "headline"),
    location: readBilingual(raw.location, "location"),
    email: raw.email,
    phone: raw.phone,
    github: raw.github,
    linkedin: raw.linkedin,
    experience,
    education: readEntries(raw.education, "education"),
    certifications: readEntries(raw.certifications, "certifications"),
    publications:
      raw.publications === undefined ? [] : readEntries(raw.publications, "publications"),
  };
}

export function loadFactoryCv(): FactoryCv {
  const mtimeMs = statSync(CV_HTML_PATH).mtimeMs;
  if (cache && cache.mtimeMs === mtimeMs) return cache.cv;
  const cv = parseFactoryCv(readFileSync(CV_HTML_PATH, "utf8"));
  cache = { mtimeMs, cv };
  return cv;
}

function pick(text: Bilingual, lang: CvLang): string {
  switch (lang) {
    case "en":
      return text.en;
    case "pt":
      return text.pt;
    default: {
      const unexpected: never = lang;
      return unexpected;
    }
  }
}

function pickBullets(bullets: BilingualBullets, lang: CvLang): string[] {
  switch (lang) {
    case "en":
      return bullets.en;
    case "pt":
      return bullets.pt;
    default: {
      const unexpected: never = lang;
      return unexpected;
    }
  }
}

export function projectPublicCv(cv: FactoryCv, lang: CvLang): PublicCv {
  return {
    lang,
    name: cv.name,
    headline: pick(cv.headline, lang),
    contact: {
      location: pick(cv.location, lang),
      email: cv.email,
      phone: cv.phone,
      github: cv.github,
      linkedin: cv.linkedin,
    },
    experience: cv.experience.map((job) => ({
      title: pick(job.title, lang),
      meta: pick(job.meta, lang),
      bullets: pickBullets(job.bullets, lang),
    })),
    education: cv.education.map((item) => ({
      title: pick(item.title, lang),
      meta: pick(item.meta, lang),
    })),
    certifications: cv.certifications.map((item) => ({
      title: pick(item.title, lang),
      meta: pick(item.meta, lang),
    })),
    publications: cv.publications.map((item) => ({
      title: pick(item.title, lang),
      meta: pick(item.meta, lang),
    })),
  };
}

function corsHeaders(request: Request): Headers {
  const headers = new Headers();
  headers.set("Vary", "Origin");
  const origin = request.headers.get("origin");
  if (origin === LANDING_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", LANDING_ORIGIN);
    headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  }
  return headers;
}

export function handleCvOptions(request: Request): Response {
  const headers = corsHeaders(request);
  headers.set("Cache-Control", "private, no-store");
  return new Response(null, { status: 204, headers });
}

export type VerifySession = (
  value: string | undefined,
  secret: string,
) => Promise<boolean>;

export type CvHandlerDeps = {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  verifySession?: VerifySession;
  sessionToken?: string;
};

type SupabaseEnv = {
  url: string;
  serviceRoleKey: string;
};

const CV_LANGS: readonly CvLang[] = ["pt", "en"];

export function readSupabaseEnv(env: NodeJS.ProcessEnv): SupabaseEnv | null {
  const url = env.SUPABASE_URL?.trim() ?? "";
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!url || !serviceRoleKey) return null;
  return { url: url.replace(/\/$/, ""), serviceRoleKey };
}

function supabaseHeaders(env: SupabaseEnv, extra?: Record<string, string>): Headers {
  const headers = new Headers(extra);
  headers.set("apikey", env.serviceRoleKey);
  headers.set("Authorization", `Bearer ${env.serviceRoleKey}`);
  headers.set("Accept", "application/json");
  return headers;
}

function readStringList(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) return null;
  return value;
}

function readPublicEntries(value: unknown): PublicCvEntry[] | null {
  if (!Array.isArray(value)) return null;
  const entries: PublicCvEntry[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.title !== "string" || typeof item.meta !== "string") {
      return null;
    }
    entries.push({ title: item.title, meta: item.meta });
  }
  return entries;
}

export function coercePublicCv(value: unknown, lang: CvLang): PublicCv | null {
  if (!isRecord(value) || value.lang !== lang) return null;
  if (typeof value.name !== "string" || typeof value.headline !== "string") return null;
  if (!isRecord(value.contact)) return null;
  const contact = value.contact;
  if (
    typeof contact.location !== "string" ||
    typeof contact.email !== "string" ||
    typeof contact.phone !== "string" ||
    typeof contact.github !== "string" ||
    typeof contact.linkedin !== "string"
  ) {
    return null;
  }
  if (!Array.isArray(value.experience)) return null;
  const experience: PublicCvExperience[] = [];
  for (const item of value.experience) {
    if (!isRecord(item) || typeof item.title !== "string" || typeof item.meta !== "string") {
      return null;
    }
    const bullets = readStringList(item.bullets);
    if (!bullets) return null;
    experience.push({ title: item.title, meta: item.meta, bullets });
  }
  const education = readPublicEntries(value.education);
  const certifications = readPublicEntries(value.certifications);
  if (!education || !certifications) return null;
  const publications =
    value.publications === undefined ? [] : readPublicEntries(value.publications);
  if (!publications) return null;
  return {
    lang,
    name: value.name,
    headline: value.headline,
    contact: {
      location: contact.location,
      email: contact.email,
      phone: contact.phone,
      github: contact.github,
      linkedin: contact.linkedin,
    },
    experience,
    education,
    certifications,
    publications,
  };
}

export async function readPublishedCv(
  lang: CvLang,
  env: SupabaseEnv,
  fetchImpl: typeof fetch,
): Promise<PublicCv | null> {
  const endpoint = new URL("/rest/v1/cv_data", env.url);
  endpoint.searchParams.set("lang", `eq.${lang}`);
  endpoint.searchParams.set("published", "eq.true");
  endpoint.searchParams.set("select", "data");
  const response = await fetchImpl(endpoint, {
    method: "GET",
    headers: supabaseHeaders(env),
  });
  if (!response.ok) return null;
  const rows: unknown = await response.json();
  if (!Array.isArray(rows) || rows.length === 0 || !isRecord(rows[0])) return null;
  return coercePublicCv(rows[0].data, lang);
}

export async function upsertPublishedCv(
  cv: FactoryCv,
  env: SupabaseEnv,
  fetchImpl: typeof fetch,
): Promise<void> {
  const endpoint = new URL("/rest/v1/cv_data", env.url);
  endpoint.searchParams.set("on_conflict", "lang");
  const rows = CV_LANGS.map((lang) => ({
    lang,
    data: projectPublicCv(cv, lang),
    published: true,
  }));
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: supabaseHeaders(env, {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify(rows),
  });
  if (!response.ok) {
    throw new Error("CV publish failed");
  }
}

function jsonResponse(body: unknown, status: number, headers: Headers): Response {
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { status, headers });
}

function factoryResponse(lang: CvLang, headers: Headers): Response {
  try {
    const body = projectPublicCv(loadFactoryCv(), lang);
    headers.set("Cache-Control", CV_FALLBACK_CACHE_CONTROL);
    return jsonResponse(body, 200, headers);
  } catch {
    headers.set("Cache-Control", "private, no-store");
    return jsonResponse({ error: "CV source is unavailable" }, 500, headers);
  }
}

export async function handleCvGet(request: Request, deps: CvHandlerDeps = {}): Promise<Response> {
  const headers = corsHeaders(request);
  const lang = parseCvLang(new URL(request.url).searchParams.get("lang"));
  if (!lang) {
    headers.set("Cache-Control", "private, no-store");
    return jsonResponse({ error: "lang must be en or pt" }, 400, headers);
  }

  const env = deps.env ?? process.env;
  const supabase = readSupabaseEnv(env);
  if (supabase) {
    try {
      const published = await readPublishedCv(lang, supabase, deps.fetchImpl ?? fetch);
      if (published) {
        headers.set("Cache-Control", CV_CACHE_CONTROL);
        return jsonResponse(published, 200, headers);
      }
    } catch {
      // Missing row, bad payload, and transport errors use the embedded CV.
    }
  }
  return factoryResponse(lang, headers);
}

export async function handleCvPost(request: Request, deps: CvHandlerDeps = {}): Promise<Response> {
  const headers = new Headers();
  headers.set("Cache-Control", "private, no-store");
  const env = deps.env ?? process.env;
  const secret = env.AUTH_SECRET ?? "";
  const verifySession = deps.verifySession;
  const allowed = verifySession ? await verifySession(deps.sessionToken, secret) : false;
  if (!allowed) {
    return jsonResponse({ error: "Unauthorized" }, 401, headers);
  }

  const supabase = readSupabaseEnv(env);
  if (!supabase) {
    return jsonResponse({ error: "CV store is not configured" }, 503, headers);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid CV" }, 400, headers);
  }

  let factory: FactoryCv;
  try {
    factory = parseFactoryObject(payload);
  } catch {
    return jsonResponse({ error: "Invalid CV" }, 400, headers);
  }

  try {
    await upsertPublishedCv(factory, supabase, deps.fetchImpl ?? fetch);
  } catch {
    return jsonResponse({ error: "CV publish failed" }, 502, headers);
  }
  return jsonResponse({ ok: true }, 200, headers);
}
