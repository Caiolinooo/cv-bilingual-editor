import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { handleCvGet } from "./cv.ts";

const CANONICAL_SHA256 = {
  pt: "01013257cb103547a6312ff1accf5aa9f27f2d5946075d1079e62a340eae28fc",
  en: "08440687b2521304e80a015ddec3425a63d490a464d29f46be37c634e02807e4",
} as const;

type Entry = { title: string; meta: string };
type Job = Entry & { bullets: string[] };
type PublicCvJson = {
  experience: Job[];
  education: Entry[];
  certifications: Entry[];
  publications?: Entry[];
  [key: string]: unknown;
};

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      sorted[key] = sortValue(source[key]);
    }
    return sorted;
  }
  return value;
}

function canonicalSha256(value: unknown): string {
  const encoded = JSON.stringify(sortValue(value));
  return createHash("sha256").update(encoded).digest("hex");
}

function loadFixture(version: "v112" | "v120", lang: "pt" | "en"): PublicCvJson {
  const raw = readFileSync(new URL(`./fixtures/${version}_cv.${lang}.json`, import.meta.url), "utf8");
  return JSON.parse(raw) as PublicCvJson;
}

async function fallback(lang: "pt" | "en"): Promise<PublicCvJson> {
  const response = await handleCvGet(new Request(`https://cv.example/api/cv?lang=${lang}`), {
    env: {},
    fetchImpl: async () => {
      throw new Error("supabase must not be called");
    },
  });
  assert.equal(response.status, 200);
  return JSON.parse(await response.text()) as PublicCvJson;
}

describe("v1.2.0 fallback matches the canonical CV JSON", () => {
  for (const lang of ["pt", "en"] as const) {
    it(`returns the ${lang} v1.2.0 fixture when Supabase is not configured`, async () => {
      const actual = await fallback(lang);
      const expected = loadFixture("v120", lang);
      assert.deepEqual(actual, expected);
      assert.equal(canonicalSha256(actual), CANONICAL_SHA256[lang]);
    });
  }
});

describe("v1.2.0 only adds to v1.1.2", () => {
  for (const lang of ["pt", "en"] as const) {
    it(`keeps every v1.1.2 ${lang} field and bullet unchanged and in order`, async () => {
      const before = loadFixture("v112", lang);
      const after = await fallback(lang);
      for (const key of Object.keys(before)) {
        if (key === "experience") continue;
        assert.deepEqual(after[key], before[key], key);
      }
      assert.equal(after.experience.length, before.experience.length);
      let added = 0;
      before.experience.forEach((job, index) => {
        const next = after.experience[index];
        assert.ok(next, `experience.${index}`);
        assert.equal(next.title, job.title);
        assert.equal(next.meta, job.meta);
        assert.deepEqual(next.bullets.slice(0, job.bullets.length), job.bullets);
        added += next.bullets.length - job.bullets.length;
      });
      assert.equal(added, 1);
      assert.equal(after.experience[0]?.bullets.length, 7);
      assert.equal(after.publications?.length, 1);
      const text = JSON.stringify({ e: after.experience[0]?.bullets.at(-1), p: after.publications });
      assert.equal(text.includes("\u2014"), false);
      assert.equal(text.includes("2970177"), true);
    });
  }
});
