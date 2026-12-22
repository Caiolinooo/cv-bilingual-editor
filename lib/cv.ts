import { readFileSync, statSync } from "node:fs";
import path from "node:path";

export const CV_HTML_PATH = path.join(
  process.cwd(),
  "public",
  "editor",
  "cv_editor_caio_bilingual.html",
);

export const LANDING_ORIGIN = "https://landingpage.caiodev.app";
export const CV_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=60";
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
  orcid: string;
  summary: Bilingual;
  languages: Bilingual;
  stack: string[];
  skills: Array<{ cat: Bilingual; items: Bilingual }>;
  experience: Array<{
    title: Bilingual;
    meta: Bilingual;
    bullets: BilingualBullets;
  }>;
  education: Array<{ title: Bilingual; meta: Bilingual }>;
  certifications: Array<{ title: Bilingual; meta: Bilingual }>;
  publications: Array<{ title: Bilingual; meta: Bilingual; doi: string; description: Bilingual }>;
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
    orcid: string;
  };
  about: string;
  languages: string;
  stack: string[];
  skillGroups: Array<{ cat: string; items: string }>;
  experience: PublicCvExperience[];
  education: PublicCvEntry[];
  certifications: PublicCvEntry[];
  publications: Array<PublicCvEntry & { doi: string; description: string }>;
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

// Store identifiers, never arbitrary outbound URLs supplied by an import.
function orcidId(value: unknown): string {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string") throw new Error("Invalid ORCID");
  const id = value.trim().replace(/^https:\/\/orcid\.org\//i, "").toUpperCase();
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(id)) throw new Error("Invalid ORCID");
  const digits = id.replaceAll("-", "");
  let sum = 0;
  for (const c of digits.slice(0, 15)) sum = (sum + Number(c)) * 2;
  const check = (12 - sum % 11) % 11;
  if (digits[15] !== (check === 10 ? "X" : String(check))) throw new Error("Invalid ORCID");
  return id;
}

function doiId(value: unknown): string {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string") throw new Error("Invalid DOI");
  const id = value.trim().replace(/^https:\/\/doi\.org\//i, "");
  if (!/^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/i.test(id)) throw new Error("Invalid DOI");
  return id;
}

const emptyText = { en: "", pt: "" };

// Match only the former factory headline, so a customized headline survives.
const previousHeadline = {
  "pt": "AI Specialist - Desenvolvedor Full-Stack & Engenheiro DevOps | Especialista em Automação Industrial | Estudante de Engenharia Mecânica | Node.js • Python • AWS • TypeScript",
  "en": "AI Specialist - Full-Stack Developer & DevOps Engineer | Industrial Automation Specialist | Mechanical Engineering Student | Node.js • Python • AWS • TypeScript"
};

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

  const stack = readStringList(raw.stack ?? []);
  const groups = raw.skills ?? [];
  if (!stack || !Array.isArray(groups)) throw new Error("Invalid skills");
  const skills = groups.map((skill, index) => {
    if (!isRecord(skill)) throw new Error("Invalid skill");
    return {
      cat: readBilingual(skill.cat, `skills.${index}.cat`),
      items: readBilingual(skill.items, `skills.${index}.items`),
    };
  });
  const publications = raw.publications === undefined ? [] : raw.publications;
  if (!Array.isArray(publications)) throw new Error("Invalid publications");
  return {
    name: raw.name,
    headline: readBilingual(raw.headline, "headline"),
    location: readBilingual(raw.location, "location"),
    email: raw.email,
    phone: raw.phone,
    github: raw.github,
    linkedin: raw.linkedin,
    orcid: orcidId(raw.orcid),
    summary: readBilingual(raw.summary ?? emptyText, "summary"),
    languages: readBilingual(raw.languages ?? emptyText, "languages"),
    stack,
    skills,
    experience,
    education: readEntries(raw.education, "education"),
    certifications: readEntries(raw.certifications, "certifications"),
    publications: readEntries(publications, "publications").map((entry, i) => ({
      ...entry,
      doi: doiId(publications[i].doi),
      description: readBilingual(publications[i].description ?? emptyText, "description"),
    })),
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
      orcid: cv.orcid,
    },
    about: pick(cv.summary, lang),
    languages: pick(cv.languages, lang).replace(/<[^>]*>/g, ""),
    stack: cv.stack,
    skillGroups: cv.skills.map((skill) => ({
      cat: pick(skill.cat, lang),
      items: pick(skill.items, lang),
    })),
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
      doi: item.doi,
      description: pick(item.description, lang),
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
  const rows = value.publications === undefined ? [] : value.publications;
  if (!Array.isArray(rows)) return null;
  const entries = readPublicEntries(rows);
  if (!entries) return null;

  // Older published rows only contained the experience, contact and education
  // subset. Fill missing fields without replacing edits or explicit removals.
  const legacy = contact.orcid === undefined && value.name === loadFactoryCv().name;
  const defaults = legacy ? projectPublicCv(loadFactoryCv(), lang) : undefined;
  const about = value.about ?? defaults?.about;
  const languages = value.languages ?? defaults?.languages;
  const stack = readStringList(value.stack ?? defaults?.stack);
  const groups = value.skillGroups ?? defaults?.skillGroups;
  if (typeof about !== "string" || typeof languages !== "string" ||
      !stack || !Array.isArray(groups)) return null;
  const skillGroups: PublicCv["skillGroups"] = [];
  for (const group of groups) {
    if (!isRecord(group) || typeof group.cat !== "string" || typeof group.items !== "string") return null;
    skillGroups.push({ cat: group.cat, items: group.items });
  }
  const publications: PublicCv["publications"] = [];
  let orcid: string;
  try {
    orcid = orcidId(contact.orcid ?? defaults?.contact.orcid);
    for (const [index, entry] of entries.entries()) {
      const item = rows[index];
      const updated = defaults?.publications.find((p) => p.title === entry.title);
      if (updated && !item.doi && /under editorial review|em revisão editorial/i.test(entry.meta)) {
        publications.push(updated);
        continue;
      }
      const description = item.description === undefined ? "" : item.description;
      if (typeof description !== "string") return null;
      publications.push({ ...entry, doi: doiId(item.doi), description });
    }
  } catch {
    return null;
  }
  return {
    lang,
    name: value.name,
    headline: defaults && value.headline === previousHeadline[lang] ? defaults.headline : value.headline,
    contact: {
      location: contact.location,
      email: contact.email,
      phone: contact.phone,
      github: contact.github,
      linkedin: contact.linkedin,
      orcid,
    },
    about,
    languages,
    stack,
    skillGroups,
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
    signal: AbortSignal.timeout(3500),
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

  // A stale tab must not silently overwrite the new public fields.
  if (isRecord(payload) && Array.isArray(payload.experience) &&
      [payload.orcid, payload.stack, payload.summary, payload.languages, payload.skills].includes(undefined)) {
    return jsonResponse({ error: "Reload the editor before publishing" }, 409, headers);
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
