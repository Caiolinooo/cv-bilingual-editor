import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  coercePublicCv, handleCvPost, loadFactoryCv, parseFactoryObject, projectPublicCv,
} from "./cv.ts";

const factory = loadFactoryCv();

describe("publication and skill synchronization", () => {
  for (const lang of ["pt", "en"] as const) {
    it(`upgrades the ${lang} legacy record, keeping custom fields and deliberate removals`, () => {
      const old = JSON.parse(readFileSync(new URL(`./fixtures/v122_cv.${lang}.json`, import.meta.url), "utf8"));
      const published = projectPublicCv(factory, lang);
      assert.deepEqual(coercePublicCv(old, lang), published);
      old.headline = "Custom headline";
      old.publications.push({ title: "Another preprint", meta: "Draft" });
      const upgraded = coercePublicCv(old, lang);
      assert.equal(upgraded?.headline, old.headline);
      assert.equal(upgraded?.publications[1]?.title, "Another preprint");
      published.publications = [];
      published.contact.orcid = "";
      assert.deepEqual(coercePublicCv(published, lang), published);
    });

    it(`preserves edits through the ${lang} storage round trip and limits public fields`, () => {
      const next = structuredClone(factory);
      next.publications[0].description[lang] = "Independent research";
      next.skills[0].items[lang] = "PCA and FAISS";
      const data = projectPublicCv(next, lang);
      const reloaded = coercePublicCv({ ...data, draft: "private" }, lang);
      assert.deepEqual(reloaded, data);
      assert.equal(reloaded?.publications[0].description, "Independent research");
      assert.equal(reloaded?.skillGroups[0].items, "PCA and FAISS");
      assert.doesNotMatch(JSON.stringify(reloaded), /<strong>|"draft"|"projects"/);
    });
  }
  it("normalizes pasted links and rejects unsafe or invalid identifiers", () => {
    const next = structuredClone(factory);
    next.orcid = "https://orcid.org/" + factory.orcid;
    next.publications[0].doi = "https://doi.org/" + factory.publications[0].doi;
    assert.deepEqual(parseFactoryObject(next), factory);
    assert.throws(() => parseFactoryObject({ ...next, orcid: "0009-0000-5431-6608" }));
    next.publications[0].doi = '10.14293/"><img>';
    assert.throws(() => parseFactoryObject(next));
    const data = projectPublicCv(next, "en");
    assert.equal(coercePublicCv(data, "en"), null);
  });
  it("does not let an outdated browser tab erase structured data", async () => {
    const legacy: Partial<typeof factory> = { ...factory };
    delete legacy.orcid;
    const res = await handleCvPost(new Request("https://cv.example/api/cv", {
      method: "POST", body: JSON.stringify(legacy),
    }), {
      env: { SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "test" },
      verifySession: async () => true,
      fetchImpl: async () => assert.fail("obsolete data must not be published"),
    });
    assert.equal(res.status, 409);
  });
});
