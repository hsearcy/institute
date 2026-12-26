// scripts/generate-graph.test.ts
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, test } from "bun:test";
import {
  BIOMEDICAL_SCIENCE_SUBGRAPHS,
  CompareMirrorColumnSchema,
  CurriculumPackFileSchema,
  checkFreeTextLocal,
  validateTopicDag,
} from "../shared/src/curriculum.ts";
import {
  ingestLocalSource,
  lintAndFixTopicTiers,
  mergeSubgraphIntoPack,
  parseCliArgs,
  sanitizeNoDashes,
  slugifyId,
  stripHtmlToText,
  stripMarkdownFrontmatter,
  validatePackFile,
  validatePackObject,
} from "./generate-graph.ts";
import {
  buildArtPlatePrompt,
  formatSummaryTable,
  hasVerifiedOcclusionHotspots,
  parsePrebakeArgs,
  safeDiagramKey,
  sanitizeVisionHotspots,
  selectTargetTopics,
} from "./prebake-diagrams.ts";

const REPO_ROOT = resolve(import.meta.dir, "..");
const BIO_PACK_PATH = join(REPO_ROOT, "data/graphs/biomedical_science.json");
const GENERATOR_PATH = join(REPO_ROOT, "scripts/generate-graph.ts");
const PREBAKE_PATH = join(REPO_ROOT, "scripts/prebake-diagrams.ts");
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

  test("Phase 1 metadata: all topics have valid monotonic tiers, scaleLevel, zoomParentId, visualPlan, and provenance", async () => {
    const pack = CurriculumPackFileSchema.parse(await Bun.file(BIO_PACK_PATH).json());
    expect(pack.topics.length).toBeGreaterThanOrEqual(46);

    const topicById = new Map(pack.topics.map((t) => [t.id, t]));
    const sourceIds = new Set(pack.sources.map((s) => s.id).filter(Boolean));
    expect(sourceIds.size).toBeGreaterThanOrEqual(4);

    const tierCounts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };

    for (const t of pack.topics) {
      expect(t.tier).toBeDefined();
      tierCounts[t.tier!] = (tierCounts[t.tier!] ?? 0) + 1;
      expect(t.scaleLevel).toBeDefined();
      expect(t.zoomLabel).toBeTruthy();

      // Monotonic tier(node) >= max(tier(prereqs))
      for (const p of t.prereqs) {
        const prereq = topicById.get(p);
        expect(prereq).toBeDefined();
        expect(t.tier!).toBeGreaterThanOrEqual(prereq!.tier!);
      }

      // Acyclic spatial zoom chain terminating at bio_cb_cell_basics
      if (t.id === "bio_cb_cell_basics") {
        expect(t.zoomParentId).toBeUndefined();
      } else {
        expect(t.zoomParentId).toBeDefined();
        const visited = new Set<string>([t.id]);
        let curr: string | undefined = t.zoomParentId;
        let hops = 0;
        while (curr) {
          expect(visited.has(curr)).toBe(false);
          expect(topicById.has(curr)).toBe(true);
          visited.add(curr);
          hops++;
          curr = topicById.get(curr)?.zoomParentId;
        }
        expect(hops).toBeLessThanOrEqual(5);
        expect(visited.has("bio_cb_cell_basics")).toBe(true);
      }

      // Visual plan with >= 2 key structures
      expect(t.visualPlan).toBeDefined();
      expect(t.visualPlan?.plateMode).toBe("art_plate");
      expect(t.visualPlan?.keyStructures.length).toBeGreaterThanOrEqual(3);
      expect(t.visualPlan?.mentalModelHook).toBeTruthy();

      // Provenance links to declared pack sources
      expect((t.provenance ?? []).length).toBeGreaterThanOrEqual(1);
      for (const prov of t.provenance ?? []) {
        expect(sourceIds.has(prov.sourceId)).toBe(true);
      }
    }

    expect(tierCounts[0]).toBe(8);
    expect(tierCounts[1]).toBeGreaterThanOrEqual(12);
    expect(tierCounts[2]).toBeGreaterThanOrEqual(14);
    expect(tierCounts[3]).toBeGreaterThanOrEqual(6);
  });

  test("Phase 1 items: valid occlusionTargetIds, knockoutTargetIds, itemKind spread, and >= 12 compare_mirror sims", async () => {
    const pack = CurriculumPackFileSchema.parse(await Bun.file(BIO_PACK_PATH).json());
    const topicById = new Map(pack.topics.map((t) => [t.id, t]));
    const byTopic = new Map<string, typeof pack.items>();
    let compareMirrorCount = 0;
    const tier0CompareMirrors = new Set<string>();

    for (const item of pack.items) {
      const list = byTopic.get(item.topicId) ?? [];
      list.push(item);
      byTopic.set(item.topicId, list);

      const topic = topicById.get(item.topicId)!;
      const ksById = new Map((topic.visualPlan?.keyStructures ?? []).map((k) => [k.id, k]));

      for (const oid of item.occlusionTargetIds ?? []) {
        const ks = ksById.get(oid);
        expect(ks).toBeDefined();
        expect(ks?.occludable).not.toBe(false);
      }
      for (const kid of item.knockoutTargetIds ?? []) {
        expect(ksById.has(kid)).toBe(true);
      }

      if (item.visual?.kind === "interactive_sim" && item.visual.archetype === "compare_mirror") {
        const cols = item.visual.params.columns;
        expect(Array.isArray(cols)).toBe(true);
        expect((cols as unknown[]).length).toBeGreaterThanOrEqual(2);
        for (const col of cols as unknown[]) {
          expect(CompareMirrorColumnSchema.safeParse(col).success).toBe(true);
        }
        compareMirrorCount++;
        if (topic.tier === 0) tier0CompareMirrors.add(topic.id);
      }
    }

    expect(compareMirrorCount).toBeGreaterThanOrEqual(12);
    expect(tier0CompareMirrors.size).toBe(8);

    for (const topic of pack.topics) {
      const items = byTopic.get(topic.id) ?? [];
      const hasOcclusion = items.some(
        (i) => i.itemKind === "occlusion" && (i.occlusionTargetIds?.length ?? 0) > 0,
      );
      const hasTransfer = items.some((i) =>
        ["contrast", "perturbation", "synthesis"].includes(i.itemKind),
      );
      expect(hasOcclusion).toBe(true);
      expect(hasTransfer).toBe(true);
    }
  });
});

describe("scripts/generate-graph.ts CLI & helpers", () => {
  test("scripts/generate-graph.ts and scripts/prebake-diagrams.ts string literals contain zero em/en dashes", async () => {
    for (const filePath of [GENERATOR_PATH, PREBAKE_PATH]) {
      const src = await Bun.file(filePath).text();
      const offenders: string[] = [];
      src.split("\n").forEach((line, i) => {
        if (/^\s*[*/]/.test(line)) return;
        const code = line.split("//")[0] ?? "";
        if (code.includes("EM_EN_DASH_RE") || code.includes("replace(/\\s*[")) return;
        for (const m of code.matchAll(/'([^'\\]*)'|"([^"\\]*)"|`([^`]*)`/g)) {
          const lit = m[1] ?? m[2] ?? m[3] ?? "";
          if (EM_EN_DASH_RE.test(lit)) offenders.push(`${filePath} line ${i + 1}: ${lit}`);
        }
      });
      expect(offenders).toEqual([]);
    }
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

  test("validatePackObject flags tier monotonicity, zoomParentId, occlusionTargetIds, and compare_mirror issues", () => {
    const baseItem = (topicId: string, extra: Record<string, unknown> = {}) => ({
      topicId,
      difficulty: 0.4,
      itemKind: "occlusion",
      prompt: "Identify this structure?",
      spoken: "Identify this structure?",
      hint: "Look closely",
      input: {
        kind: "free_text",
        expectedAnswer: "Nucleus",
        acceptedAnswers: ["nucleus"],
        rubric: "Nucleus",
        fallbackOptions: [
          { value: "a", label: "Nucleus" },
          { value: "b", label: "Ribosome" },
          { value: "c", label: "Golgi" },
          { value: "d", label: "Lysosome" },
        ],
        fallbackCorrectValue: "a",
      },
      ...extra,
    });

    const badPhase1 = {
      graphId: "bad_p1",
      title: "Bad Phase 1",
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
          prereqs: [],
          helpPrereqs: [],
          subgraphId: "sg1",
          tier: 2,
          zoomParentId: "missing_parent",
          visualPlan: {
            archetype: "anatomical_plate",
            plateMode: "art_plate",
            keyStructures: [
              { id: "s1", label: "S1", role: "Role 1", occludable: true },
              { id: "s2", label: "S2", role: "Role 2", occludable: false },
            ],
          },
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
          tier: 1,
        },
      ],
      items: [
        baseItem("t1", { occlusionTargetIds: ["nonexistent_ks"] }),
        baseItem("t1", { occlusionTargetIds: ["s2"] }),
        baseItem("t1", {
          visual: {
            kind: "interactive_sim",
            archetype: "compare_mirror",
            mode: "explore",
            title: "Bad Mirror",
            params: { columns: [{ title: "Only One", rows: [{ label: "A", value: "B" }] }] },
          },
        }),
        baseItem("t2"),
        baseItem("t2"),
        baseItem("t2"),
      ],
    };

    const report = validatePackObject(badPhase1);
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes("No Tier 0") || e.includes("no Tier 0"))).toBe(true);
    expect(report.errors.some((e) => e.includes("Tier monotonicity violation"))).toBe(true);
    expect(report.errors.some((e) => e.includes("unknown zoomParentId"))).toBe(true);
    expect(report.errors.some((e) => e.includes('occlusionTargetId "nonexistent_ks"'))).toBe(true);
    expect(report.errors.some((e) => e.includes("occludable=false"))).toBe(true);
    expect(report.errors.some((e) => e.includes("compare_mirror"))).toBe(true);

    // lintAndFixTopicTiers repairs inverted tiers monotonically
    const fixed = lintAndFixTopicTiers(badPhase1.topics as any);
    expect(fixed[0]?.tier).toBe(2);
    expect(fixed[1]?.tier).toBe(2);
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

describe("scripts/prebake-diagrams.ts offline CLI & grounding helpers", () => {
  test("parsePrebakeArgs parses pack, max-tier, limit, topic, force, and dry-run flags", () => {
    const opts = parsePrebakeArgs([
      "--pack",
      "data/graphs/biomedical_science.json",
      "--max-tier",
      "1",
      "--limit",
      "15",
      "--topic",
      "bio_cb_cell_basics",
      "--force",
      "--dry-run",
    ]);
    expect(opts.packPath).toBe("data/graphs/biomedical_science.json");
    expect(opts.maxTier).toBe(1);
    expect(opts.limit).toBe(15);
    expect(opts.topicIds).toEqual(["bio_cb_cell_basics"]);
    expect(opts.force).toBe(true);
    expect(opts.dryRun).toBe(true);
  });

  test("selectTargetTopics filters by maxTier and limit and builds text-free 18% gutter prompts", async () => {
    const pack = CurriculumPackFileSchema.parse(await Bun.file(BIO_PACK_PATH).json());
    const tier0 = selectTargetTopics(pack.topics, { maxTier: 0, topicIds: [] });
    expect(tier0).toHaveLength(8);
    expect(tier0.every((t) => t.tier === 0)).toBe(true);

    const capped = selectTargetTopics(pack.topics, { maxTier: 1, limit: 15, topicIds: [] });
    expect(capped).toHaveLength(15);
    expect(capped.slice(0, 8).every((t) => t.tier === 0)).toBe(true);

    const prompt = buildArtPlatePrompt(tier0[0]!);
    expect(prompt).toContain("#fbf6ea");
    expect(prompt).toContain("18%");
    expect(prompt).toContain("ZERO TEXT");
    expect(prompt).toContain("Nucleus");
    expect(EM_EN_DASH_RE.test(prompt)).toBe(false);
    expect(safeDiagramKey("bio_cb_cell_basics", "plate")).toBe("bio_cb_cell_basics_plate");
  });

  test("sanitizeVisionHotspots clamps anchors, assigns left/right side, filters junk, and checks occlusion gate", () => {
    const keyStructures = [
      { id: "nucleus", label: "Nucleus", role: "Stores DNA", occludable: true },
      { id: "ribosomes", label: "Ribosomes", role: "Builds proteins", occludable: true },
      { id: "bg", label: "Background", role: "Context", occludable: false },
    ];
    const sanitized = sanitizeVisionHotspots(
      [
        { id: "nucleus", box2d: [100, 100, 400, 380], anchor: [50, 999], confidence: 0.92 },
        { id: "ribosomes", box2d: [200, 620, 450, 820], confidence: 0.85 },
        { id: "bad_box", box2d: [500, 500, 400, 400], confidence: 0.9 },
        { id: "bg", box2d: [100, 100, 300, 300], confidence: 0.9 },
      ],
      keyStructures,
    );
    expect(sanitized).toHaveLength(3);
    expect(sanitized[0]?.anchor).toEqual([100, 400]); // clamped inside [100..380] x [100..400]
    expect(sanitized[0]?.side).toBe("left");
    expect(sanitized[1]?.side).toBe("right");
    expect(sanitized[2]?.occludable).toBe(false);
    expect(hasVerifiedOcclusionHotspots(sanitized)).toBe(true);
    expect(hasVerifiedOcclusionHotspots(sanitized.slice(0, 1))).toBe(false);

    const table = formatSummaryTable([
      {
        topicId: "bio_cb_cell_basics",
        tier: 0,
        status: "dry_run",
        qaScore: 5,
        verifiedHotspots: 4,
        webpKb: 84.2,
        thumbKb: 22.1,
      },
    ]);
    expect(table).toContain("bio_cb_cell_basics");
    expect(table).toContain("5/5");
    expect(table).toContain("84.2");
  });
});
