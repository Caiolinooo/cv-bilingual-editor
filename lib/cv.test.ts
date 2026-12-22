import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CV_FALLBACK_CACHE_CONTROL,
  LANDING_ORIGIN,
  extractDefaultCvJson,
  handleCvGet,
  handleCvOptions,
  loadFactoryCv,
  parseFactoryCv,
  projectPublicCv,
} from "./cv.ts";
import { isPublicCvRead } from "./cv-public.ts";

delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const cv = loadFactoryCv();

describe("factory CV source", () => {
  it("reads DEFAULT_CV from the editor HTML", () => {
    assert.equal(cv.name, "Caio Valerio Goulart Correia");
    assert.equal(cv.experience.length, 13);
    assert.equal(cv.education.length, 4);
    assert.equal(cv.certifications.length, 6);
    assert.equal(cv.experience[0]?.title.en, "System Analyst");
    assert.equal(cv.experience[0]?.title.pt, "Analista de Sistemas");
    assert.equal(cv.certifications[0]?.title.en, "Micro1 Hackaton 2026");
  });

  it("extracts DEFAULT_CV as JSON", () => {
    const json = extractDefaultCvJson(
      'prefix const DEFAULT_CV = {"name":"A"};\n\nlet cv = null',
    );
    assert.deepEqual(JSON.parse(json), { name: "A" });
    const parsed = parseFactoryCv(
      `const DEFAULT_CV = ${JSON.stringify({
        name: "A",
        headline: { en: "h", pt: "h" },
        location: { en: "l", pt: "l" },
        email: "a@example.com",
        phone: "+1",
        github: "https://github.com/example",
        linkedin: "https://linkedin.com/in/example",
        experience: [],
        education: [],
        certifications: [],
      })};\n\nlet cv = null`,
    );
    assert.equal(parsed.experience.length, 0);
    assert.deepEqual(parsed.publications, []);
    assert.equal(json.startsWith("{"), true);
  });
});

describe("public projection", () => {
  it("keeps a stable key order and only the public fields", () => {
    const body = projectPublicCv(cv, "pt");
    assert.deepEqual(Object.keys(body), [
      "lang",
      "name",
      "headline",
      "contact",
      "about",
      "languages",
      "stack",
      "skillGroups",
      "experience",
      "education",
      "certifications",
      "publications",
    ]);
    assert.deepEqual(Object.keys(body.contact), [
      "location",
      "email",
      "phone",
      "github",
      "linkedin",
      "orcid",
    ]);
    assert.equal(body.lang, "pt");
    assert.equal(body.headline, cv.headline.pt);
    assert.equal(body.experience[0]?.title, "Analista de Sistemas");
    assert.equal(body.education[3]?.meta.includes("2013"), true);
    assert.equal(body.certifications.length, 6);
    assert.equal(body.publications.length, 1);
    assert.equal(body.publications[0]?.meta, "Preprint · ScienceOpen · 22 de dezembro de 2026");
    assert.equal(body.contact.orcid, "0009-0000-5431-6607");
    assert.equal(body.publications[0]?.doi, "10.14293/PR2199.005031.v1");
    assert.ok(body.skillGroups[0]?.items.includes("FAISS"));
    assert.equal(body.languages.includes("<"), false);
    const serialized = JSON.stringify(body);
    assert.equal(serialized.includes("pragma"), false);
    assert.equal(serialized.includes("summary"), false);
    assert.equal(serialized.includes("AUTH_"), false);
    assert.equal(serialized.includes("Laser Master"), false);
    assert.equal(serialized.includes("Topographical"), false);
  });

  it("switches language without changing identity links", () => {
    const en = projectPublicCv(cv, "en");
    const pt = projectPublicCv(cv, "pt");
    assert.equal(en.experience[0]?.title, "System Analyst");
    assert.notEqual(en.headline, pt.headline);
    assert.equal(en.contact.email, pt.contact.email);
    assert.equal(en.contact.github, cv.github);
  });
});

describe("GET /api/cv", () => {
  it("returns cached JSON for pt and en without an auth cookie", async () => {
    const response = await handleCvGet(new Request("https://cv.example/api/cv?lang=en"));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), CV_FALLBACK_CACHE_CONTROL);
    assert.equal(response.headers.get("access-control-allow-origin"), null);
    const body = await response.json();
    assert.equal(body.lang, "en");
    assert.equal(body.experience[0].title, "System Analyst");
  });

  it("allows CORS only for the landing origin", async () => {
    const allowed = await handleCvGet(
      new Request("https://cv.example/api/cv?lang=pt", {
        headers: { origin: LANDING_ORIGIN },
      }),
    );
    assert.equal(allowed.headers.get("access-control-allow-origin"), LANDING_ORIGIN);
    assert.equal(allowed.headers.get("vary"), "Origin");

    const denied = await handleCvGet(
      new Request("https://cv.example/api/cv?lang=pt", {
        headers: { origin: "https://evil.example" },
      }),
    );
    assert.equal(denied.status, 200);
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
  });

  it("rejects a missing or unknown lang", async () => {
    const missing = await handleCvGet(new Request("https://cv.example/api/cv"));
    assert.equal(missing.status, 400);
    assert.equal(missing.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await missing.json(), { error: "lang must be en or pt" });

    const unknown = await handleCvGet(new Request("https://cv.example/api/cv?lang=es"));
    assert.equal(unknown.status, 400);
  });

  it("answers preflight only for the landing origin", () => {
    const allowed = handleCvOptions(
      new Request("https://cv.example/api/cv", { headers: { origin: LANDING_ORIGIN } }),
    );
    assert.equal(allowed.status, 204);
    assert.equal(allowed.headers.get("access-control-allow-origin"), LANDING_ORIGIN);
    assert.equal(allowed.headers.get("access-control-allow-methods"), "GET, OPTIONS");

    const denied = handleCvOptions(
      new Request("https://cv.example/api/cv", { headers: { origin: "https://evil.example" } }),
    );
    assert.equal(denied.status, 204);
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
  });
});

describe("auth bypass path", () => {
  it("keeps only GET and OPTIONS public", () => {
    assert.equal(isPublicCvRead("/api/cv", "GET"), true);
    assert.equal(isPublicCvRead("/api/cv", "options"), true);
    assert.equal(isPublicCvRead("/api/cv", "POST"), false);
    assert.equal(isPublicCvRead("/api/cv", "PUT"), false);
    assert.equal(isPublicCvRead("/api/login", "GET"), false);
    assert.equal(isPublicCvRead("/", "GET"), false);
  });
});
