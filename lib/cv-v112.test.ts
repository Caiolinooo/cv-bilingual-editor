import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { handleCvGet } from "./cv.ts";

const CANONICAL_SHA256 = {
  pt: "ae947448ac11dc2087247d874effe3750378375bcb05dc1abe5ab327eb292668",
  en: "872004d765044d666a101f269dd56fcdc7bb46a59fb449885366ae9febc33ee5",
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
