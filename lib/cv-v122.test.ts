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

describe("v1.2.2 fallback matches the canonical CV JSON", () => {
  for (const lang of ["pt", "en"] as const) {
    it(`returns the ${lang} v1.2.2 fixture when Supabase is not configured`, async () => {
      const actual = await fallback(lang);
      const expected = loadFixture("v122", lang);
      assert.deepEqual(actual, expected);
      assert.equal(canonicalSha256(actual), CANONICAL_SHA256[lang]);
    });
  }
});

describe("v1.2.2 only adds to v1.1.2", () => {
  for (const lang of ["pt", "en"] as const) {
    it(`keeps every v1.1.2 ${lang} field and bullet unchanged and in order`, async () => {
      const before = loadFixture("v112", lang);
      const after = await fallback(lang);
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


const BEFORE_C2 = {
  summary: {
    en: "Backend engineer with 9+ years of technical experience building and maintaining APIs, services, and developer-facing tools — primarily in TypeScript and Node.js, with deep Python alongside. Shipped and operates a production HR/operations platform (200+ employees) whose Node.js/TypeScript backend exposes 600+ API routes secured by JWT authentication, two-factor authentication, and role-based authorization (PostgreSQL Row-Level Security + ACL) under strict LGPD/PII constraints. Defines cross-product API contracts (HMAC-authenticated sync between systems) and hardens third-party API integrations with retries and fallback on rate-limit/503 responses. Maintains open-source developer tools on GitHub, including MCP tool servers and an SGLang inference-server manager. AI depth: LLM training and evaluation (SFT, DPO/RLHF, LoRA/QLoRA), local serving (vLLM, SGLang, llama.cpp), and RAG. PostgreSQL/Supabase, Docker, GitHub Actions CI/CD, AWS. Fluent English (C1), remote-first experience with international teams. Mechanical engineering background.",
    pt: "Engenheiro backend com mais de 9 anos de experiência técnica construindo e mantendo APIs, serviços e ferramentas para desenvolvedores — principalmente em TypeScript e Node.js, com Python profundo em paralelo. Entregou e opera uma plataforma de RH/operações em produção (200+ colaboradores) cujo backend Node.js/TypeScript expõe mais de 600 rotas de API protegidas por autenticação JWT, autenticação em dois fatores e autorização baseada em papéis (Row-Level Security + ACL) sob restrições rigorosas de LGPD/PII. Define contratos de API entre produtos (sync autenticado via HMAC entre sistemas) e robustece integrações com APIs de terceiros com retries e fallback em respostas de rate-limit/503. Mantém ferramentas de desenvolvedor open source no GitHub, incluindo servidores de ferramentas MCP e um gerenciador de servidores de inferência SGLang. Profundidade em IA: treinamento e avaliação de LLMs (SFT, DPO/RLHF, LoRA/QLoRA), serving local (vLLM, SGLang, llama.cpp) e RAG. PostgreSQL/Supabase, Docker, CI/CD com GitHub Actions, AWS. Inglês fluente (C1), experiência remota com times internacionais. Formação em Engenharia Mecânica.",
  },
  languages: {
    en: "<strong>Portuguese:</strong> Native | <strong>English:</strong> Fluent (C1 — technical and conversational) | <strong>Spanish / Italian:</strong> Professional working proficiency, advanced technical reading.",
    pt: "<strong>Português:</strong> Nativo | <strong>Inglês:</strong> Fluente (C1 — técnico e conversacional) | <strong>Espanhol / Italiano:</strong> Proficiência profissional, leitura técnica avançada.",
  },
} as const;

function cefrC1toC2(value: string): string {
  return value.replace(/\bC1\b/g, "C2");
}

describe("English level C1 to C2 is the only change vs the v1.1.2 wording", () => {
  const factory = JSON.parse(extractDefaultCvJson(readFileSync(CV_HTML_PATH, "utf8"))) as {
    summary: { en: string; pt: string };
    languages: { en: string; pt: string };
  };

  it("changes only the CEFR code in summary and languages, in EN and PT", () => {
    assert.equal(factory.summary.en, cefrC1toC2(BEFORE_C2.summary.en));
    assert.equal(factory.summary.pt, cefrC1toC2(BEFORE_C2.summary.pt));
    assert.equal(factory.languages.en, cefrC1toC2(BEFORE_C2.languages.en));
    assert.equal(factory.languages.pt, cefrC1toC2(BEFORE_C2.languages.pt));
    const blob = JSON.stringify({ summary: factory.summary, languages: factory.languages });
    assert.equal(blob.includes("C1"), false);
    assert.equal(blob.includes("C2"), true);
  });

  it("keeps Fluent/Fluente and does not alter Advanced/Avançado wording", () => {
    assert.match(factory.languages.en, /Fluent \(C2 — technical and conversational\)/);
    assert.match(factory.languages.pt, /Fluente \(C2 — técnico e conversacional\)/);
    assert.match(factory.languages.en, /advanced technical reading/);
    assert.match(factory.languages.pt, /leitura técnica avançada/);
  });
});
