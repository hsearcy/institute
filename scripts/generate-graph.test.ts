// scripts/generate-graph.test.ts
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, test } from "bun:test";
import {
  BIOMEDICAL_SCIENCE_SUBGRAPHS,
  CurriculumPackFileSchema,
  checkFreeTextLocal,
  validateTopicDag,
} from "../shared/src/curriculum.ts";
import {
  ingestLocalSource,
  mergeSubgraphIntoPack,
  parseCliArgs,
  sanitizeNoDashes,
  slugifyId,
  stripHtmlToText,
  stripMarkdownFrontmatter,
  validatePackFile,
  validatePackObject,
} from "./generate-graph.ts";

const REPO_ROOT = resolve(import.meta.dir, "..");
const BIO_PACK_PATH = join(REPO_ROOT, "data/graphs/biomedical_science.json");
const GENERATOR_PATH = join(REPO_ROOT, "scripts/generate-graph.ts");
const EM_EN_DASH_RE = /[\u2014\u2013]/;

describe("biomedical_science.json curriculum pack", () => {
  test("parses cleanly with CurriculumPackFileSchema and passes validatePackFile", async () => {
    const rawText = await Bun.file(BIO_PACK_PATH).text();
    expect(EM_EN_DASH_RE.test(rawText)).toBe(false);

    const parsed = CurriculumPackFileSchema.parse(JSON.parse(rawText));
    expect(parsed.graphId).toBe("biomedical_science");
    expect(parsed.title).toBe("Biomedical Science");
    expect(parsed.subject).toBe("Biomedical Science");
    expect(parsed.audience).toBe("adult");
    expect(parsed.masteryRules).toEqual({
      minAttempts: 5,
      minAccuracy: 0.85,
      reviewLadderDays: [1, 3, 7, 14, 30, 60],
    });
    expect(parsed.sources.length).toBeGreaterThanOrEqual(3);

    const report = await validatePackFile(BIO_PACK_PATH);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.valid).toBe(true);
  });

  test("declares all 14 BIOMEDICAL_SCIENCE_SUBGRAPHS with cell_biology ready and 13 planned", async () => {
    const pack = CurriculumPackFileSchema.parse(await Bun.file(BIO_PACK_PATH).json());
    expect(pack.subgraphs.map((s) => s.id)).toEqual(BIOMEDICAL_SCIENCE_SUBGRAPHS.map((s) => s.id));

    const cb = pack.subgraphs.find((s) => s.id === "cell_biology");
    expect(cb).toBeDefined();
    expect(cb?.status).toBe("ready");
    expect(cb?.topicCount).toBe(pack.topics.length);
    expect(cb?.generatedAt).toBe(1766560000000);

    const planned = pack.subgraphs.filter((s) => s.id !== "cell_biology");
    expect(planned).toHaveLength(13);
    for (const sg of planned) {
      expect(sg.status).toBe("planned");
      expect(sg.topicCount).toBe(0);
      expect(sg.generatedAt).toBeNull();
    }
  });

  test("contains 36-55 atomic Cell Biology topics across 6 domains with a valid acyclic DAG", async () => {
    const pack = CurriculumPackFileSchema.parse(await Bun.file(BIO_PACK_PATH).json());
    expect(pack.topics.length).toBeGreaterThanOrEqual(36);
    expect(pack.topics.length).toBeLessThanOrEqual(55);

    const domains = new Set(pack.topics.map((t) => t.domain));
    expect(domains.size).toBe(6);

    const dag = validateTopicDag(pack.topics);
    expect(dag.valid).toBe(true);
    expect(dag.cycles).toEqual([]);
    expect(dag.danglingPrereqs).toEqual([]);
    expect(dag.rootIds.length).toBeGreaterThanOrEqual(3);
    expect(dag.rootIds.length).toBeLessThanOrEqual(5);

    for (const topic of pack.topics) {
      expect(topic.id.startsWith("bio_cb_")).toBe(true);
      expect(topic.subgraphId).toBe("cell_biology");
      expect(topic.gen).toEqual({ kind: "concept", subgraphId: "cell_biology" });
      expect(topic.legacySkill).toBe("add_within_20");
      expect(topic.fluentMs).toBeNull();
      expect(topic.ageRange).toEqual([18, 99]);
      expect((topic.keyConcepts ?? []).length).toBeGreaterThanOrEqual(3);
      expect((topic.misconceptions ?? []).length).toBeGreaterThanOrEqual(2);
    }
  });

  test("contains >= 115 mechanistic items, >= 3 per topic, valid 4-choice fallbacks, and >= 40% concept_cards", async () => {
    const pack = CurriculumPackFileSchema.parse(await Bun.file(BIO_PACK_PATH).json());
    expect(pack.items.length).toBeGreaterThanOrEqual(115);

    const byTopic = new Map<string, typeof pack.items>();
    let visualCards = 0;

    for (const item of pack.items) {
      const bucket = byTopic.get(item.topicId) ?? [];
      bucket.push(item);
      byTopic.set(item.topicId, bucket);

      expect(item.prompt.length).toBeLessThanOrEqual(240);
      expect(item.input.kind).toBe("free_text");
      expect(item.input.fallbackOptions).toHaveLength(4);

      const values = new Set(item.input.fallbackOptions.map((o) => o.value));
      expect(values.size).toBe(4);
      expect(values.has(item.input.fallbackCorrectValue)).toBe(true);

      // Local matcher must accept canonical answer and every listed alias
      expect(checkFreeTextLocal(item.input, item.input.expectedAnswer)).toBe(true);
      expect(checkFreeTextLocal(item.input, item.input.fallbackCorrectValue, true)).toBe(true);
      for (const alias of item.input.acceptedAnswers) {
        expect(checkFreeTextLocal(item.input, alias)).toBe(true);
      }

      if (item.visual?.kind === "concept_card") {
        visualCards++;
      }
    }

    for (const topic of pack.topics) {
      const items = byTopic.get(topic.id) ?? [];
      expect(items.length).toBeGreaterThanOrEqual(3);
      const difficulties = items.map((i) => i.difficulty);
      expect(Math.max(...difficulties) - Math.min(...difficulties)).toBeGreaterThanOrEqual(0.35);
    }

    expect(visualCards / pack.items.length).toBeGreaterThanOrEqual(0.4);
  });
});

describe("scripts/generate-graph.ts CLI & helpers", () => {
  test("scripts/generate-graph.ts string literals contain zero em/en dashes", async () => {
    const src = await Bun.file(GENERATOR_PATH).text();
    const offenders: string[] = [];
    src.split("\n").forEach((line, i) => {
      if (/^\s*[*/]/.test(line)) return;
      const code = line.split("//")[0] ?? "";
      // Ignore the explicit regex literal checking for em/en dashes
      if (code.includes("EM_EN_DASH_RE") || code.includes("replace(/\\s*[")) return;
      for (const m of code.matchAll(/'([^'\\]*)'|"([^"\\]*)"|`([^`]*)`/g)) {
        const lit = m[1] ?? m[2] ?? m[3] ?? "";
        if (EM_EN_DASH_RE.test(lit)) offenders.push(`line ${i + 1}: ${lit}`);
      }
    });
    expect(offenders).toEqual([]);
  });

  test("parseCliArgs parses generation, repeatable sources, urls, and validation flags", () => {
    const gen = parseCliArgs([
      "--topic",
      "Biochemistry",
      "--graph",
      "biomedical_science",
      "--subgraph",
      "biochemistry",
      "--research",
      "--source",
      "./notes.md",
      "--source",
      "./vault",
      "--url",
      "https://example.org/biochem",
      "--depth",
      "advanced",
      "--nodes",
      "28",
      "--post",
    ]);
    expect(gen.topic).toBe("Biochemistry");
    expect(gen.graphId).toBe("biomedical_science");
    expect(gen.subgraphId).toBe("biochemistry");
    expect(gen.research).toBe(true);
    expect(gen.sources).toEqual(["./notes.md", "./vault"]);
    expect(gen.urls).toEqual(["https://example.org/biochem"]);
    expect(gen.depth).toBe("advanced");
    expect(gen.nodes).toBe(28);
    expect(gen.postUrl).toBe("http://localhost:8787");

    const val = parseCliArgs(["--validate", "data/graphs/biomedical_science.json"]);
    expect(val.validatePath).toBe("data/graphs/biomedical_science.json");
  });

  test("text helpers sanitize dashes, HTML, frontmatter, and slugs", () => {
    expect(slugifyId("Distributed Systems & Consensus!")).toBe("distributed_systems_consensus");
    expect(sanitizeNoDashes("ATP \u2014 energy \u2013 currency")).toBe("ATP, energy, currency");
    expect(stripMarkdownFrontmatter("---\ntitle: Bio\ntags: [cell]\n---\n# Heading\nBody")).toBe("# Heading\nBody");
    expect(stripHtmlToText("<html><script>x()</script><h1>Cell</h1><p>ATP &amp; GTP</p></html>")).toBe("Cell\nATP & GTP");
  });

  test("validatePackObject flags cycles, bad fallbackCorrectValue, missing items, and dashes", () => {
    const broken = {
      graphId: "broken",
      title: "Broken Pack",
      subject: "Biology",
      audience: "adult",
      subgraphs: [{ id: "sg1", title: "SG1", status: "ready", topicCount: 2, generatedAt: 1 }],
      topics: [
        {
          id: "t1",
          name: "Topic 1",
          kidLabel: "T1",
          domain: "D1",
          ageRange: [18, 99],
          description: "Desc",
          evidence: ["e1"],
          assessmentPrompt: "ap",
          legacySkill: "add_within_20",
          gen: { kind: "concept", subgraphId: "sg1" },
          fluentMs: null,
          prereqs: ["t2"],
          helpPrereqs: [],
          subgraphId: "sg1",
        },
        {
          id: "t2",
          name: "Topic 2",
          kidLabel: "T2",
          domain: "D1",
          ageRange: [18, 99],
          description: "Desc",
          evidence: ["e1"],
          assessmentPrompt: "ap",
          legacySkill: "add_within_20",
          gen: { kind: "concept", subgraphId: "sg1" },
          fluentMs: null,
          prereqs: ["t1"],
          helpPrereqs: [],
          subgraphId: "sg1",
        },
      ],
      items: [
        {
          topicId: "t1",
          difficulty: 0.5,
          prompt: "Short prompt?",
          spoken: "Short prompt?",
          hint: "Hint",
          input: {
            kind: "free_text",
            expectedAnswer: "ATP",
            acceptedAnswers: ["atp"],
            rubric: "ATP",
            fallbackOptions: [
              { value: "a", label: "A" },
              { value: "b", label: "B" },
            ],
            fallbackCorrectValue: "nonexistent",
          },
        },
      ],
    };

    const report = validatePackObject(broken, "contains \u2014 dash");
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes("forbidden em/en dash"))).toBe(true);
    expect(report.errors.some((e) => e.includes("cycle"))).toBe(true);
    expect(report.errors.some((e) => e.includes("fallbackCorrectValue"))).toBe(true);
    expect(report.errors.some((e) => e.includes("minimum required is 3"))).toBe(true);
  });

  test("mergeSubgraphIntoPack adds ready subgraph cleanly and preserves existing topics", async () => {
    const existing = CurriculumPackFileSchema.parse(await Bun.file(BIO_PACK_PATH).json());
    const bioTopic = {
      id: "bio_bc_enzyme_kinetics",
      name: "Michaelis-Menten Enzyme Kinetics",
      kidLabel: "Enzyme Kinetics",
      domain: "Enzymology",
      ageRange: [18, 99] as [number, number],
      description: "Km, Vmax, kcat, and competitive vs noncompetitive inhibition.",
      evidence: ["Calculates Km shifts under inhibitors"],
      assessmentPrompt: "Predict inhibitor effects on Km and Vmax.",
      legacySkill: "add_within_20",
      gen: { kind: "concept" as const, subgraphId: "biochemistry" },
      fluentMs: null,
      prereqs: [],
      helpPrereqs: [],
      subgraphId: "biochemistry",
      keyConcepts: ["Km", "Vmax", "Competitive inhibition"],
      misconceptions: ["Competitive inhibitors lower Vmax"],
    };
    const merged = mergeSubgraphIntoPack(existing, "biochemistry", [bioTopic], [], []);
    expect(merged.topics.length).toBe(existing.topics.length + 1);
    const bcSg = merged.subgraphs.find((s) => s.id === "biochemistry");
    expect(bcSg?.status).toBe("ready");
    expect(bcSg?.topicCount).toBe(1);
    const cbSg = merged.subgraphs.find((s) => s.id === "cell_biology");
    expect(cbSg?.status).toBe("ready");
    expect(cbSg?.topicCount).toBe(existing.topics.length);
  });

  test("ingestLocalSource reads markdown notes from a directory and strips frontmatter", async () => {
    const dir = await mkdtemp(join(tmpdir(), "graph-ingest-"));
    try {
      await Bun.write(join(dir, "cell.md"), "---\ntags: [bio]\n---\n# Membranes\nFluid mosaic model.");
      await Bun.write(join(dir, "ignore.bin"), "binary");
      const loaded = await ingestLocalSource(dir);
      expect(loaded).toHaveLength(1);
      expect(loaded[0]?.label).toBe("cell.md");
      expect(loaded[0]?.content).toBe("# Membranes\nFluid mosaic model.");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
