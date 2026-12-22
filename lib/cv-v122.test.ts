import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { extractDefaultCvJson, handleCvGet, CV_HTML_PATH } from "./cv.ts";

const CANONICAL_SHA256 = {
  pt: "d1e547fb0a824549b76a098a59a50a323f738d8c3a0ddf2bb14512c1ece3e369",
  en: "b34c5a2752d87def7cd09bfcfcf1a30b2b48ff7ba545c2fe37cfe783ba9c84cc",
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

function loadFixture(version: "v112" | "v122", lang: "pt" | "en"): PublicCvJson {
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

describe("research update preserves the v1.2.2 work history", () => {
  for (const lang of ["pt", "en"] as const) {
    it(`keeps every job, qualification and contact in ${lang}`, async () => {
      const before = loadFixture("v122", lang);
      assert.equal(canonicalSha256(before), CANONICAL_SHA256[lang]);
      const actual = await fallback(lang);
      for (const key of ["name", "experience", "education", "certifications"]) {
        assert.deepEqual(actual[key], before[key], key);
      }
      assert.deepEqual(actual.contact, { ...before.contact as object, orcid: "0009-0000-5431-6607" });
      assert.equal(actual.publications?.[0].title, before.publications?.[0].title);
      assert.match(String(actual.about), /91.*(PyTorch|FAISS)/);
      assert.match(String(actual.headline), /LLM/);
      assert.match(String(actual.languages), /C2/);
    });
  }
});

describe("v1.2.2 only adds to v1.1.2", () => {
  for (const lang of ["pt", "en"] as const) {
    it(`keeps every v1.1.2 ${lang} field and bullet unchanged and in order`, async () => {
      const before = loadFixture("v112", lang);
      const after = loadFixture("v122", lang);
      for (const key of Object.keys(before)) {
        if (key === "experience" || key === "education") continue;
        assert.deepEqual(after[key], before[key], key);
      }
      assert.equal(after.education.length, before.education.length);
      before.education.forEach((item, index) => {
        const next = after.education[index];
        assert.ok(next, `education.${index}`);
        assert.equal(next.title, item.title);
        const updated = item.meta
          .replace("May 2024 – May 2027 (expected)", "May 2024 – July 2027 (expected)")
          .replace("Mai 2024 – Mai 2027 (previsão)", "Mai 2024 – Jul 2027 (previsão)");
        assert.equal(next.meta, updated);
      });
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
      assert.equal(text.includes("ORCID 0009-0000-5431-6607"), true);
      assert.equal(/AIRR|SCIRP|ccepted|ublished|Aceito|publicado/.test(text), false);
    });
  }
});


describe("language levels", () => {
  const factory = JSON.parse(extractDefaultCvJson(readFileSync(CV_HTML_PATH, "utf8")));
  it("keeps the language qualifications in the editor", () => {
    assert.match(factory.languages.en, /Fluent \(C2 — technical and conversational\)/);
    assert.match(factory.languages.pt, /Fluente \(C2 — técnico e conversacional\)/);
    assert.match(factory.languages.en, /advanced technical reading/);
    assert.match(factory.languages.pt, /leitura técnica avançada/);
  });
});
