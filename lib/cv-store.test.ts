import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  CV_CACHE_CONTROL,
  CV_FALLBACK_CACHE_CONTROL,
  handleCvGet,
  handleCvPost,
  loadFactoryCv,
  projectPublicCv,
} from "./cv.ts";
import { createSessionValue, verifySessionValue } from "./session.ts";

const factory = loadFactoryCv();
const secret = "unit-test-secret-not-for-deployment";
const serviceRoleKey = "test-service-role";
const storeEnv = {
  SUPABASE_URL: "https://example.test",
  SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
  AUTH_SECRET: secret,
} as NodeJS.ProcessEnv;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("GET /api/cv fallback", () => {
  it("uses the embedded CV when Supabase env is missing and does not fetch", async () => {
    let called = false;
    const response = await handleCvGet(new Request("https://cv.example/api/cv?lang=pt"), {
      env: {},
      fetchImpl: async () => {
        called = true;
        return jsonResponse([]);
      },
    });
    assert.equal(called, false);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), CV_FALLBACK_CACHE_CONTROL);
    const body = await response.json();
    assert.equal(body.experience[0].title, "Analista de Sistemas");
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
  });

  it("falls back when the request fails, the row is missing, or the payload is invalid", async () => {
    const cases: Array<typeof fetch> = [
      async () => {
        throw new Error("offline");
      },
      async () => jsonResponse({ message: "nope" }, 500),
      async () => jsonResponse([]),
      async () => jsonResponse([{ data: { lang: "pt" } }]),
    ];
    for (const fetchImpl of cases) {
      const response = await handleCvGet(new Request("https://cv.example/api/cv?lang=pt"), {
        env: storeEnv,
        fetchImpl,
      });
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), CV_FALLBACK_CACHE_CONTROL);
      assert.equal(body.headline, factory.headline.pt);
    }
  });

  it("uses a 60s public cache on fallback and 60s plus SWR only for a Supabase row", async () => {
    const missingEnv = await handleCvGet(new Request("https://cv.example/api/cv?lang=en"), {
      env: {},
      fetchImpl: async () => jsonResponse([]),
    });
    assert.equal(missingEnv.headers.get("cache-control"), CV_FALLBACK_CACHE_CONTROL);

    const failed = await handleCvGet(new Request("https://cv.example/api/cv?lang=en"), {
      env: storeEnv,
      fetchImpl: async () => {
        throw new Error("offline");
      },
    });
    assert.equal(failed.headers.get("cache-control"), "public, s-maxage=60");

    const stored = projectPublicCv(factory, "en");
    const published = await handleCvGet(new Request("https://cv.example/api/cv?lang=en"), {
      env: storeEnv,
      fetchImpl: async () => jsonResponse([{ data: stored }]),
    });
    assert.equal(published.headers.get("cache-control"), CV_CACHE_CONTROL);
    assert.equal(published.headers.get("cache-control")?.includes("stale-while-revalidate"), true);
  });

  it("returns the published row when it matches the contract", async () => {
    const stored = projectPublicCv(factory, "en");
    stored.headline = "Published headline";
    const response = await handleCvGet(new Request("https://cv.example/api/cv?lang=en"), {
      env: storeEnv,
      fetchImpl: async (input, init) => {
        const url = String(input);
        assert.equal(url.startsWith("https://example.test/rest/v1/cv_data?"), true);
        assert.equal(url.includes("lang=eq.en"), true);
        assert.equal(url.includes("published=eq.true"), true);
        const headers = new Headers(init?.headers);
        assert.equal(headers.get("authorization"), `Bearer ${serviceRoleKey}`);
        return jsonResponse([{ data: stored, secret: "ignored" }]);
      },
    });
    const body = await response.json();
    assert.equal(body.headline, "Published headline");
    assert.equal(body.lang, "en");
    assert.equal(JSON.stringify(body).includes("ignored"), false);
  });
});

describe("GET /api/cv rows published before 1.2.0", () => {
  it("accepts a published row without publications and returns an empty list", async () => {
    const stored: Record<string, unknown> = { ...projectPublicCv(factory, "pt") };
    delete stored.publications;
    const response = await handleCvGet(new Request("https://cv.example/api/cv?lang=pt"), {
      env: storeEnv,
      fetchImpl: async () => jsonResponse([{ data: stored }]),
    });
    assert.equal(response.headers.get("cache-control"), CV_CACHE_CONTROL);
    const body = await response.json();
    assert.deepEqual(body.publications, []);
    assert.equal(body.experience.length, factory.experience.length);
  });

  it("falls back when publications is present but malformed", async () => {
    const stored = { ...projectPublicCv(factory, "pt"), publications: [{ title: 1 }] };
    const response = await handleCvGet(new Request("https://cv.example/api/cv?lang=pt"), {
      env: storeEnv,
      fetchImpl: async () => jsonResponse([{ data: stored }]),
    });
    assert.equal(response.headers.get("cache-control"), CV_FALLBACK_CACHE_CONTROL);
  });
});

describe("POST /api/cv auth", () => {
  it("rejects a missing or invalid session before calling Supabase", async () => {
    let called = false;
    const fetchImpl: typeof fetch = async () => {
      called = true;
      return jsonResponse([]);
    };
    const missing = await handleCvPost(new Request("https://cv.example/api/cv", { method: "POST" }), {
      env: storeEnv,
      fetchImpl,
      verifySession: verifySessionValue,
    });
    assert.equal(missing.status, 401);
    assert.deepEqual(await missing.json(), { error: "Unauthorized" });

    const bad = await handleCvPost(new Request("https://cv.example/api/cv", { method: "POST" }), {
      env: storeEnv,
      fetchImpl,
      verifySession: verifySessionValue,
      sessionToken: "v1.1.00",
    });
    assert.equal(bad.status, 401);
    assert.equal(called, false);
  });

  it("does not upsert when the store env is missing", async () => {
    const token = await createSessionValue(secret);
    let called = false;
    const response = await handleCvPost(
      new Request("https://cv.example/api/cv", {
        method: "POST",
        body: JSON.stringify(factory),
      }),
      {
        env: { AUTH_SECRET: secret },
        fetchImpl: async () => {
          called = true;
          return new Response(null, { status: 201 });
        },
        verifySession: verifySessionValue,
        sessionToken: token,
      },
    );
    assert.equal(response.status, 503);
    assert.equal(called, false);
  });

  it("upserts pt and en with the service role after a valid session", async () => {
    const token = await createSessionValue(secret);
    let posted: { url: string; body: string; authorization: string | null; prefer: string | null } | null =
      null;
    const response = await handleCvPost(
      new Request("https://cv.example/api/cv", {
        method: "POST",
        body: JSON.stringify(factory),
      }),
      {
        env: storeEnv,
        verifySession: verifySessionValue,
        sessionToken: token,
        fetchImpl: async (input, init) => {
          const headers = new Headers(init?.headers);
          posted = {
            url: String(input),
            body: String(init?.body ?? ""),
            authorization: headers.get("authorization"),
            prefer: headers.get("prefer"),
          };
          return new Response(null, { status: 201 });
        },
      },
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.ok(posted);
    assert.equal(posted.url, "https://example.test/rest/v1/cv_data?on_conflict=lang");
    assert.equal(posted.authorization, `Bearer ${serviceRoleKey}`);
    assert.equal(posted.prefer, "resolution=merge-duplicates,return=minimal");
    const rows = JSON.parse(posted.body) as Array<{ lang: string; published: boolean; data: { lang: string; headline: string } }>;
    assert.deepEqual(rows.map((row) => row.lang), ["pt", "en"]);
    assert.equal(rows[0]?.published, true);
    assert.equal(rows[0]?.data.lang, "pt");
    assert.equal(rows[1]?.data.headline, factory.headline.en);
  });
});

describe("cv_data migration", () => {
  const sql = readFileSync(
    new URL("../supabase/migrations/20261029144007_cv_data.sql", import.meta.url),
    "utf8",
  );

  it("only creates public.cv_data and the cv_ trigger", () => {
    assert.match(sql, /create table if not exists public\.cv_data/i);
    assert.match(sql, /lang text primary key check \(lang in \('pt', 'en'\)\)/i);
    assert.match(sql, /data jsonb not null/i);
    assert.match(sql, /published boolean default true/i);
    assert.match(sql, /updated_at timestamptz default now\(\)/i);
    assert.match(sql, /alter table public\.cv_data enable row level security/i);
    assert.match(sql, /create policy cv_data_select_published/i);
    assert.match(sql, /for select/i);
    assert.match(sql, /to anon, authenticated/i);
    assert.match(sql, /using \(published\)/i);
    assert.match(sql, /function public\.cv_set_cv_data_updated_at/i);
    assert.match(sql, /create trigger cv_set_cv_data_updated_at/i);
    assert.equal(/\bdrop\b/i.test(sql), false);
    assert.equal(/create extension/i.test(sql), false);
    assert.equal(/for insert/i.test(sql), false);
    assert.equal(/for update/i.test(sql), false);
    assert.equal(/for delete/i.test(sql), false);
    assert.equal((sql.match(/alter table/gi) ?? []).length, 1);
    const objects = [...sql.matchAll(/public\.[a-z0-9_]+/gi)].map((match) => match[0].toLowerCase());
    assert.deepEqual([...new Set(objects)].sort(), [
      "public.cv_data",
      "public.cv_set_cv_data_updated_at",
    ]);
  });
});
