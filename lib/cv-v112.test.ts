import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { handleCvGet } from "./cv.ts";

const CANONICAL_SHA256 = {
  pt: "e4c6055bef6a0a51cbb0280655ab554a75e71a2c57d33e335048db2f47fae901",
  en: "42c91bfacba7dd0d37b1dced1327fbd3f9d3c4d6694f872501060ff8daf6f67f",
} as const;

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

function loadFixture(lang: "pt" | "en"): unknown {
  const raw = readFileSync(new URL(`./fixtures/v112_cv.${lang}.json`, import.meta.url), "utf8");
  return JSON.parse(raw);
}

describe("v1.1.2 fallback matches the canonical CV JSON", () => {
  for (const lang of ["pt", "en"] as const) {
    it(`returns the ${lang} fixture when Supabase is not configured`, async () => {
      let called = false;
      const response = await handleCvGet(new Request(`https://cv.example/api/cv?lang=${lang}`), {
        env: {},
        fetchImpl: async () => {
          called = true;
          throw new Error("supabase must not be called");
        },
      });
      assert.equal(called, false);
      assert.equal(response.status, 200);
      const actual: unknown = JSON.parse(await response.text());
      const expected = loadFixture(lang);
      assert.deepEqual(actual, expected);
      assert.equal(canonicalSha256(actual), CANONICAL_SHA256[lang]);
      assert.equal(canonicalSha256(expected), CANONICAL_SHA256[lang]);
    });
  }
});
