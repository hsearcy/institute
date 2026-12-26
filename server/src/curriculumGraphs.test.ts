// server/src/curriculumGraphs.test.ts — unit and HTTP integration tests for
// Custom Knowledge Graphs, Biomedical Science blueprint, free-text recall
// grading, topological concept placement, concept workshop, and full routes.
process.env.DB_PATH = ":memory:";
process.env.GEMINI_API_KEY = "test-key-no-network";
process.env.GEMINI_BASE_URL = "http://127.0.0.1:9";
process.env.ANTHROPIC_API_KEY = "test-key-no-network";
process.env.ANTHROPIC_BASE_URL = "http://127.0.0.1:9";
process.env.TUTOR_MAX_RETRIES = "0";
process.env.TUTOR_TIMEOUT_MS = "250";
process.env.PLAYER_TZ = "America/New_York";

import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BIOMEDICAL_CURRICULUM_ID,
  BIOMEDICAL_SCIENCE_SUBGRAPHS,
  DEFAULT_ADULT_MASTERY_RULES,
  MATH_CURRICULUM_ID,
  TOPICS,
  type CurriculumPackFile,
  type PlacementAnswerRecord,
  type Topic,
} from "@institute/shared";
import {
  buildZoomTrail,
  conceptItemToProblemDraft,
  ensureCurriculumGraphSchema,
  getCachedConceptDemo,
  getCachedConceptWorkshop,
  getGraphDetail,
  getGraphTopics,
  getMasteryRulesForProfile,
  getProfileCurriculumId,
  listGraphs,
  loadCurriculumPacksFromDir,
  pickConceptItem,
  saveConceptItems,
  setProfileCurriculumId,
} from "./curriculumGraphs.ts";
import {
  ensureTopicPlate,
  getDiagramStatus,
  hasVerifiedOcclusionHotspots,
  normalizeGroundedHotspots,
  safeDiagramKey,
} from "./conceptDiagrams.ts";
import { lintAndFixTopicTiers } from "./graphGenerator.ts";
import { selectNext } from "./select.ts";
import { createMonsterProfile, ensureMonsterSchema } from "./monsters.ts";
import { gradeConceptAnswer } from "./conceptGrader.ts";
import {
  buildConceptPlacementSummary,
  nextConceptPlacementProbe,
} from "./conceptPlacement.ts";
import { topicState } from "./mastery.ts";
import { nextReview, DAY_MS } from "./review.ts";
import {
  describeInputChoices,
  describeVisual,
  generateTutorText,
  leaksProblemAnswer,
  resolveTutorConfig,
} from "./tutorLlm.ts";

const { default: server } = await import("./index.ts");

async function http(method: string, path: string, body?: unknown) {
  const res = await server.fetch(
    new Request(`http://x${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  const json = await res.json().catch(() => null);
  return { status: res.status, json: json as any };
}

function makeConceptTopic(
  id: string,
  name: string,
  domain: string,
  prereqs: string[] = [],
  subgraphId?: string,
): Topic {
  return {
    id,
    name,
    kidLabel: name,
    domain,
    ageRange: [18, 99],
    description: `Core principles of ${name}.`,
    evidence: [`Explain ${name} accurately.`],
    assessmentPrompt: `Explain ${name} in your own words.`,
    legacySkill: "add_within_20",
    gen: { kind: "concept", subgraphId },
    fluentMs: null,
    prereqs,
    helpPrereqs: [],
    subgraphId,
    keyConcepts: [name],
    misconceptions: ["Passive equilibrium without regulation"],
  };
}

describe("curriculumGraphs SQLite store & pack hydration", () => {
  test("seeds virtual math and 14-subgraph biomedical_science blueprint even without a pack file", () => {
    const db = new Database(":memory:");
    ensureMonsterSchema(db);
    ensureCurriculumGraphSchema(db, { packsDir: "/nonexistent/packs/dir" });

    const graphs = listGraphs(db);
    const math = graphs.find((g) => g.graphId === MATH_CURRICULUM_ID);
    const bio = graphs.find((g) => g.graphId === BIOMEDICAL_CURRICULUM_ID);
    expect(math).toBeDefined();
    expect(math!.builtIn).toBe(true);
    expect(math!.topicCount).toBe(TOPICS.length);

    expect(bio).toBeDefined();
    expect(bio!.builtIn).toBe(true);
    expect(bio!.totalSubgraphs).toBe(BIOMEDICAL_SCIENCE_SUBGRAPHS.length);
    expect(bio!.totalSubgraphs).toBe(14);
    expect(bio!.readySubgraphs).toBe(0);

    const detail = getGraphDetail(db, BIOMEDICAL_CURRICULUM_ID)!;
    expect(detail.subgraphs.map((s) => s.id)).toEqual(
      BIOMEDICAL_SCIENCE_SUBGRAPHS.map((s) => s.id),
    );
  });

  test("hydrates JSON packs, filters to ready subgraphs, and repairs dangling upstream prereqs", () => {
    const db = new Database(":memory:");
    ensureMonsterSchema(db);
    const dir = mkdtempSync(join(tmpdir(), "wildreach-packs-"));
    try {
      const pack: CurriculumPackFile = {
        graphId: BIOMEDICAL_CURRICULUM_ID,
        title: "Biomedical Science",
        subject: "Biomedical Science",
        description: "Hierarchical biomedical curriculum.",
        audience: "adult",
        masteryRules: DEFAULT_ADULT_MASTERY_RULES,
        sources: [],
        subgraphs: BIOMEDICAL_SCIENCE_SUBGRAPHS.map((s) => ({
          ...s,
          status: s.id === "cell_biology" ? "ready" : "planned",
          topicCount: s.id === "cell_biology" ? 2 : 0,
          sources: [],
          generatedAt: s.id === "cell_biology" ? Date.now() : null,
        })),
        topics: [
          // Points to a planned biology node; repairTopicDag must strip it so cell_biology unlocks immediately!
          makeConceptTopic("cb_membrane", "Phospholipid Bilayer", "Membranes", ["bio_planned_root"], "cell_biology"),
          makeConceptTopic("cb_transport", "Active Transport", "Membranes", ["cb_membrane"], "cell_biology"),
          // Belongs to a planned subgraph; must be hidden until planned subgraph becomes ready.
          makeConceptTopic("mol_dna", "DNA Replication", "Genetics", ["cb_transport"], "molecular_biology"),
        ],
        items: [
          {
            topicId: "cb_membrane",
            difficulty: 0.4,
            itemKind: "recall",
            prompt: "What drives spontaneous assembly of phospholipids into a bilayer in water?",
            spoken: "What drives spontaneous assembly of phospholipids into a bilayer in water?",
            hint: "Think about water entropy around nonpolar acyl tails.",
            answerText: "Hydrophobic effect",
            visual: {
              kind: "concept_card",
              badge: "Membranes",
              title: "Amphipathic Lipids",
              facts: [{ label: "Head", value: "Polar phosphate" }],
            },
            input: {
              kind: "free_text",
              expectedAnswer: "Hydrophobic effect",
              acceptedAnswers: ["hydrophobic interactions", "water entropy"],
              rubric: "Accept hydrophobic effect or entropy driven exclusion of nonpolar tails from water.",
              fallbackOptions: [
                { value: "Hydrophobic effect", label: "Hydrophobic effect" },
                { value: "Covalent bonds", label: "Covalent bonds between tails" },
                { value: "ATP hydrolysis", label: "ATP hydrolysis" },
                { value: "Peptide bonding", label: "Peptide bonding" },
              ],
              fallbackCorrectValue: "Hydrophobic effect",
            },
          },
        ],
      };
      writeFileSync(join(dir, "biomedical_science.json"), JSON.stringify(pack));

      ensureCurriculumGraphSchema(db, { packsDir: dir });
      const activeTopics = getGraphTopics(db, BIOMEDICAL_CURRICULUM_ID);
      expect(activeTopics.map((t) => t.id)).toEqual(["cb_membrane", "cb_transport"]);
      // Dangling prereq from planned "biology" subgraph was stripped so cb_membrane is an unlocked root!
      expect(activeTopics[0]!.prereqs).toEqual([]);
      expect(activeTopics[1]!.prereqs).toEqual(["cb_membrane"]);

      const picked = pickConceptItem(db, BIOMEDICAL_CURRICULUM_ID, "cb_membrane", 0.4);
      expect(picked).not.toBeNull();
      expect(picked!.input.expectedAnswer).toBe("Hydrophobic effect");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("profile curriculumId persists and skips math gradeBand seeding for non-math curricula", () => {
    const db = new Database(":memory:");
    db.exec(`
      CREATE TABLE topic_mastery (
        profile_id TEXT NOT NULL, topic_id TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
        correct INTEGER NOT NULL DEFAULT 0, last_difficulty REAL NOT NULL DEFAULT 0.4,
        state TEXT NOT NULL DEFAULT 'practicing', updated_at INTEGER NOT NULL,
        mastery_difficulty REAL, PRIMARY KEY (profile_id, topic_id)
      );
      CREATE TABLE attempts (profile_id TEXT, topic_id TEXT);
      CREATE TABLE topic_demos (profile_id TEXT, topic_id TEXT, seen_at INTEGER, PRIMARY KEY (profile_id, topic_id));
    `);
    ensureMonsterSchema(db);
    ensureCurriculumGraphSchema(db, { packsDir: "/nonexistent" });

    const adult = createMonsterProfile(db, {
      name: "Dr. Lin",
      cloakColor: "teal",
      gradeBand: "g45",
      curriculumId: BIOMEDICAL_CURRICULUM_ID,
    });
    expect(adult.profile.curriculumId).toBe(BIOMEDICAL_CURRICULUM_ID);
    expect(adult.state.curriculumId).toBe(BIOMEDICAL_CURRICULUM_ID);
    expect(getProfileCurriculumId(db, adult.profile.profileId)).toBe(BIOMEDICAL_CURRICULUM_ID);
    expect(getMasteryRulesForProfile(db, adult.profile.profileId)).toEqual(DEFAULT_ADULT_MASTERY_RULES);

    // Zero math topics seeded for adult custom curriculum!
    const seededCount = (
      db.query(`SELECT COUNT(*) AS n FROM topic_mastery WHERE profile_id = ?`).get(adult.profile.profileId) as { n: number }
    ).n;
    expect(seededCount).toBe(0);

    // Math profile still seeds gradeBand topics normally.
    const kid = createMonsterProfile(db, {
      name: "Sam",
      cloakColor: "sage",
      gradeBand: "g45",
      curriculumId: MATH_CURRICULUM_ID,
    });
    const mathSeeded = (
      db.query(`SELECT COUNT(*) AS n FROM topic_mastery WHERE profile_id = ?`).get(kid.profile.profileId) as { n: number }
    ).n;
    expect(mathSeeded).toBeGreaterThan(0);

    expect(setProfileCurriculumId(db, kid.profile.profileId, BIOMEDICAL_CURRICULUM_ID)).toBe(true);
    expect(getProfileCurriculumId(db, kid.profile.profileId)).toBe(BIOMEDICAL_CURRICULUM_ID);
    expect(setProfileCurriculumId(db, kid.profile.profileId, "does_not_exist")).toBe(false);
  });
});

describe("custom mastery & review rules preserve math defaults", () => {
  test("topicState supports adult 5-attempt mastery without altering 8-attempt math default", () => {
    const fiveRight = {
      lifetimeAttempts: 5,
      recentResults: [true, true, true, true, true],
      lifetimeRatio: 1,
      recentSolveMs: [],
      fluentMs: null,
    };
    expect(topicState(fiveRight)).toBe("practicing");
    expect(topicState({ ...fiveRight, minAttempts: 5, minAccuracy: 0.85 })).toBe("mastered");
  });

  test("nextReview supports adult ladder [1,3,7,14,30,60] while keeping math [1,2,3,5,8,13]", () => {
    const now = 1_750_000_000_000;
    const adultLadder = [1, 3, 7, 14, 30, 60];
    expect(nextReview(1, true, now).intervalDays).toBe(2);
    expect(nextReview(1, true, now, false, adultLadder).intervalDays).toBe(3);
    expect(nextReview(3, true, now, false, adultLadder).intervalDays).toBe(7);
    expect(nextReview(30, true, now, false, adultLadder)).toEqual({
      intervalDays: 60,
      dueAt: now + 60 * DAY_MS,
      retired: false,
    });
  });
});

describe("conceptGrader local match, heuristic fallback, and LLM leak guard", () => {
  const baseReq = {
    profileId: "p1",
    problemId: "prob1",
    topicId: "cb_na_k_pump",
    prompt: "How many Na+ and K+ ions does the Na+/K+ ATPase move per ATP hydrolyzed?",
    expectedAnswer: "3 Na+ out and 2 K+ in",
    acceptedAnswers: ["3 sodium out 2 potassium in", "3 Na+ out, 2 K+ in"],
    rubric: "Must specify 3 sodium ions exported and 2 potassium ions imported per ATP.",
    attemptNumber: 1,
  };

  test("matches exact and alias answers locally with matchedLocal: true", async () => {
    const exact = await gradeConceptAnswer({ ...baseReq, userAnswer: "3 Na+ out and 2 K+ in" }, resolveTutorConfig({}));
    expect(exact).toEqual({
      correct: true,
      partial: false,
      feedback: "Spot on!",
      matchedLocal: true,
    });

    const alias = await gradeConceptAnswer({ ...baseReq, userAnswer: "3 sodium out, 2 potassium in!" }, resolveTutorConfig({}));
    expect(alias.correct).toBe(true);
    expect(alias.matchedLocal).toBe(true);
  });

  test("heuristic fallback accepts close keyword match and never leaks on miss", async () => {
    const offlineCfg = resolveTutorConfig({});
    const close = await gradeConceptAnswer(
      { ...baseReq, userAnswer: "exports 3 sodium out while bringing 2 potassium in" },
      offlineCfg,
    );
    expect(close.correct).toBe(true);
    expect(close.matchedLocal).toBe(false);

    const miss = await gradeConceptAnswer(
      { ...baseReq, userAnswer: "passive diffusion of calcium" },
      offlineCfg,
    );
    expect(miss.correct).toBe(false);
    expect(miss.feedback.length).toBeLessThanOrEqual(220);
    expect(miss.feedback).not.toMatch(/[—–]/);
    expect(miss.feedback.toLowerCase()).not.toContain("3 na+ out");
  });

  test("sanitizes dashes and suppresses answer leaks returned by LLM on attempt 1", async () => {
    const srv = Bun.serve({
      port: 0,
      fetch() {
        return Response.json({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  correct: false,
                  partial: true,
                  feedback: "Almost — the exact ratio is 3 Na+ out and 2 K+ in.",
                }),
              }],
            },
          }],
        });
      },
    });
    try {
      const cfg = resolveTutorConfig({
        GEMINI_API_KEY: "AQ.mock",
        GEMINI_BASE_URL: `http://127.0.0.1:${srv.port}`,
        TUTOR_MAX_RETRIES: "0",
      });
      const res = await gradeConceptAnswer(
        { ...baseReq, userAnswer: "2 Na+ out and 3 K+ in", attemptNumber: 1 },
        cfg,
      );
      expect(res.correct).toBe(false);
      expect(res.partial).toBe(true);
      expect(res.feedback).not.toMatch(/[—–]/);
      expect(res.feedback.toLowerCase()).not.toContain("3 na+ out and 2 k+ in");
    } finally {
      srv.stop(true);
    }
  });
});

describe("tutorLlm googleSearch two-step & concept_card/free_text helpers", () => {
  test("sends google_search tool in step 1 and responseJsonSchema in step 2 when both requested", async () => {
    const bodies: any[] = [];
    const srv = Bun.serve({
      port: 0,
      async fetch(req: Request) {
        const body = await req.json();
        bodies.push(body);
        const text = bodies.length === 1
          ? "Research brief: phospholipids form bilayers via hydrophobic effect."
          : JSON.stringify({ ok: true });
        return Response.json({
          candidates: [{ content: { parts: [{ text }] } }],
        });
      },
    });
    try {
      const cfg = resolveTutorConfig({
        GEMINI_API_KEY: "AQ.mock",
        GEMINI_BASE_URL: `http://127.0.0.1:${srv.port}`,
        TUTOR_MAX_RETRIES: "0",
      });
      const out = await generateTutorText({
        system: "Synthesize JSON.",
        user: "Build Cell Biology graph.",
        maxTokens: 800,
        googleSearch: true,
        schema: {
          type: "object",
          properties: { ok: { type: "boolean" } },
          required: ["ok"],
          additionalProperties: false,
        },
      }, cfg);
      expect(JSON.parse(out)).toEqual({ ok: true });
      expect(bodies.length).toBe(2);
      expect(bodies[0].tools).toEqual([{ google_search: {} }]);
      expect(bodies[0].generationConfig.responseJsonSchema).toBeUndefined();
      expect(bodies[1].tools).toBeUndefined();
      expect(bodies[1].generationConfig.responseJsonSchema).toBeDefined();
    } finally {
      srv.stop(true);
    }
  });

  test("describes concept_card visuals and checks free_text answer leaks", () => {
    const desc = describeVisual({
      kind: "concept_card",
      badge: "Bioenergetics",
      title: "Oxidative Phosphorylation",
      steps: ["Electron transfer", "Proton pumping", "ATP synthesis"],
    });
    expect(desc).toContain("Oxidative Phosphorylation");
    expect(desc).toContain("Proton pumping");

    const input = {
      kind: "free_text" as const,
      expectedAnswer: "ATP synthase",
      acceptedAnswers: ["F0F1 ATPase"],
      rubric: "Names ATP synthase.",
      fallbackOptions: [
        { value: "ATP synthase", label: "ATP synthase" },
        { value: "Hexokinase", label: "Hexokinase" },
      ],
      fallbackCorrectValue: "ATP synthase",
    };
    expect(describeInputChoices(input)).toContain("ATP synthase");
    expect(leaksProblemAnswer("Protons flow back through ATP synthase.", { answer: 0, input })).toBe(true);
    expect(leaksProblemAnswer("Protons flow down their gradient through a rotary inner membrane enzyme.", { answer: 0, input })).toBe(false);
  });
});

describe("conceptPlacement topological binary search", () => {
  test("converges in <= 10 probes, credits prereqs downward, and prunes descendants on misses", () => {
    const topics: Topic[] = [
      makeConceptTopic("m1", "Lipid Bilayer", "Membranes", []),
      makeConceptTopic("m2", "Passive Diffusion", "Membranes", ["m1"]),
      makeConceptTopic("m3", "Active Transport", "Membranes", ["m2"]),
      makeConceptTopic("m4", "Vesicle Fusion", "Membranes", ["m3"]),
      makeConceptTopic("e1", "Glycolysis", "Bioenergetics", []),
      makeConceptTopic("e2", "Citric Acid Cycle", "Bioenergetics", ["e1"]),
      makeConceptTopic("e3", "Electron Transport", "Bioenergetics", ["e2"]),
      makeConceptTopic("e4", "Chemiosmosis", "Bioenergetics", ["e3"]),
      makeConceptTopic("s1", "GPCR Activation", "Signaling", []),
      makeConceptTopic("s2", "cAMP Cascade", "Signaling", ["s1"]),
      makeConceptTopic("s3", "RTK Dimerization", "Signaling", ["s2"]),
      makeConceptTopic("s4", "MAPK Pathway", "Signaling", ["s3"]),
    ];

    const history: PlacementAnswerRecord[] = [];
    // Learner knows all Membranes (depth 0..3), knows e1..e2 only, and misses Signaling.
    const known = new Set(["m1", "m2", "m3", "m4", "e1", "e2"]);

    for (let step = 0; step < 15; step++) {
      const probe = nextConceptPlacementProbe(topics, history);
      if (!probe) break;
      history.push({
        strand: probe.strand,
        rung: probe.rung,
        topicId: probe.topicId,
        correct: known.has(probe.topicId),
      });
    }

    expect(history.length).toBeGreaterThanOrEqual(4);
    expect(history.length).toBeLessThanOrEqual(10);

    const summary = buildConceptPlacementSummary(topics, history);
    // Credited prereqs downward for Membranes!
    expect(summary.masteredTopicIds).toContain("m1");
    expect(summary.masteredTopicIds).toContain("m2");
    expect(summary.masteredTopicIds).not.toContain("s4");
    expect(summary.unlockedPreviewLabels.length).toBeGreaterThan(0);
  });
});

describe("HTTP end-to-end custom knowledge graph & tutor flow", () => {
  test("full flow: list graphs -> generate subgraph -> create profile -> tutor/first -> grade -> attempt -> mastery -> math unaffected", async () => {
    // 1. Built-in math + biomedical_science blueprint exist at boot
    const listRes = await http("GET", "/graphs");
    expect(listRes.status).toBe(200);
    expect(listRes.json.graphs.some((g: any) => g.graphId === MATH_CURRICULUM_ID)).toBe(true);
    expect(listRes.json.graphs.some((g: any) => g.graphId === BIOMEDICAL_CURRICULUM_ID)).toBe(true);

    const bioRes = await http("GET", `/graphs/${BIOMEDICAL_CURRICULUM_ID}`);
    expect(bioRes.status).toBe(200);
    expect(bioRes.json.subgraphs.length).toBe(14);

    // 2. Generate the cell_biology subgraph (offline fallback in test env)
    const genSubRes = await http(
      "POST",
      `/graphs/${BIOMEDICAL_CURRICULUM_ID}/subgraphs/cell_biology/generate`,
      { webResearch: false, targetNodeCount: 8, depth: "undergrad" },
    );
    expect(genSubRes.status).toBe(200);
    const cellSg = genSubRes.json.graph.subgraphs.find((s: any) => s.id === "cell_biology");
    expect(cellSg.status).toBe("ready");
    expect(genSubRes.json.graph.topics.length).toBeGreaterThanOrEqual(4);

    // 3. Expand one node into 3 sub-skills
    const rootTopicId = genSubRes.json.graph.topics[0].id as string;
    const expandRes = await http(
      "POST",
      `/graphs/${BIOMEDICAL_CURRICULUM_ID}/topics/${encodeURIComponent(rootTopicId)}/expand`,
      { focus: "Deep dive membrane biophysics", count: 3, webResearch: false },
    );
    expect(expandRes.status).toBe(200);
    expect(expandRes.json.graph.topics.length).toBeGreaterThan(genSubRes.json.graph.topics.length);

    // 4. Ingest-file endpoint accepts uploaded text and blocks path traversal
    const ingestOk = await http("POST", "/graphs/ingest-file", {
      filename: "notes.md",
      content: "Mitochondrial proton gradient drives ATP synthase.",
    });
    expect(ingestOk.status).toBe(200);
    expect(ingestOk.json.source.type).toBe("file");

    const ingestBlocked = await http("POST", "/graphs/ingest-file", {
      path: "/etc/passwd",
    });
    expect(ingestBlocked.status).toBe(400);

    // 5. Create an adult Biomedical Science profile and a math profile
    const createBio = await http("POST", "/monsters/profiles", {
      name: "Dr Ada",
      cloakColor: "cobalt",
      gradeBand: "g45",
      curriculumId: BIOMEDICAL_CURRICULUM_ID,
    });
    expect(createBio.status).toBe(201);
    const bioProfileId = createBio.json.profile.profileId as string;
    expect(createBio.json.profile.curriculumId).toBe(BIOMEDICAL_CURRICULUM_ID);

    const createMath = await http("POST", "/monsters/profiles", {
      name: "Kid Leo",
      cloakColor: "sage",
      gradeBand: "k1",
    });
    expect(createMath.status).toBe(201);
    const mathProfileId = createMath.json.profile.profileId as string;
    expect(createMath.json.profile.curriculumId).toBe(MATH_CURRICULUM_ID);

    // 6. Concept /tutor/first serves free_text + 4-choice fallback
    const first = await http("POST", "/tutor/first", { profileId: bioProfileId });
    expect(first.status).toBe(200);
    expect(first.json.input?.kind).toBe("free_text");
    expect(first.json.input.fallbackOptions.length).toBeGreaterThanOrEqual(2);
    const conceptProblem = first.json;

    // 7. /tutor/branches returns concept follow-ups
    const branches = await http("POST", "/tutor/branches", {
      profileId: bioProfileId,
      current: conceptProblem,
    });
    expect(branches.status).toBe(200);
    expect(branches.json.right.input?.kind).toBe("free_text");
    expect(branches.json.wrong.input?.kind).toBe("free_text");

    // 8. /tutor/grade checks local exact match + non-leaking miss
    const gradeHit = await http("POST", "/tutor/grade", {
      profileId: bioProfileId,
      problemId: conceptProblem.id,
      topicId: conceptProblem.topicId,
      prompt: conceptProblem.prompt,
      userAnswer: conceptProblem.input.expectedAnswer,
      expectedAnswer: conceptProblem.input.expectedAnswer,
      acceptedAnswers: conceptProblem.input.acceptedAnswers,
      rubric: conceptProblem.input.rubric,
      attemptNumber: 1,
    });
    expect(gradeHit.status).toBe(200);
    expect(gradeHit.json.correct).toBe(true);
    expect(gradeHit.json.matchedLocal).toBe(true);

    // 9. Record 5 correct attempts -> masters topic under adult mastery rules (minAttempts = 5)
    for (let i = 0; i < 5; i++) {
      const att = await http("POST", "/tutor/attempt", {
        profileId: bioProfileId,
        problemId: `${conceptProblem.id}_${i}`,
        skill: conceptProblem.skill,
        topicId: conceptProblem.topicId,
        correct: true,
        solveMs: 4200,
        difficulty: conceptProblem.difficulty,
      });
      expect(att.status).toBe(200);
    }

    // 10. GET /mastery includes curriculumId, curriculumTitle, subgraphs with counts, and mastered concept topic
    const mastery = await http("GET", `/mastery?profileId=${encodeURIComponent(bioProfileId)}`);
    expect(mastery.status).toBe(200);
    expect(mastery.json.curriculumId).toBe(BIOMEDICAL_CURRICULUM_ID);
    expect(mastery.json.curriculumTitle).toBe("Biomedical Science");
    expect(mastery.json.subgraphs.length).toBe(14);
    const cellMastery = mastery.json.subgraphs.find((s: any) => s.id === "cell_biology");
    expect(cellMastery.masteredCount).toBeGreaterThanOrEqual(1);
    const masteredEntry = mastery.json.topics.find((t: any) => t.id === conceptProblem.topicId);
    expect(masteredEntry.state).toBe("mastered");

    // 11. /mastery/timeline resolves custom concept topics
    const timeline = await http("GET", `/mastery/timeline?profileId=${encodeURIComponent(bioProfileId)}`);
    expect(timeline.status).toBe(200);
    expect(timeline.json.topics.some((t: any) => t.id === conceptProblem.topicId)).toBe(true);

    // 12. Concept /tutor/demo, /tutor/explain, /tutor/walkthrough, and /tutor/workshop/lesson work
    const demo = await http("POST", "/tutor/demo", {
      profileId: bioProfileId,
      topicId: conceptProblem.topicId,
    });
    expect(demo.status).toBe(200);
    expect(demo.json.script.length).toBeGreaterThan(10);

    const explain = await http("POST", "/tutor/explain", {
      profileId: bioProfileId,
      problem: conceptProblem,
    });
    expect(explain.status).toBe(200);
    expect(explain.json.text.length).toBeGreaterThan(5);

    const wsLesson = await http("POST", "/tutor/workshop/lesson", {
      profileId: bioProfileId,
      topicId: conceptProblem.topicId,
    });
    expect(wsLesson.status).toBe(200);
    expect(wsLesson.json.iDo.length).toBeGreaterThanOrEqual(2);
    expect(wsLesson.json.iDo[0].visual.kind).toBe("concept_card");

    const wsCoach = await http("POST", "/tutor/workshop/coach", {
      topicId: conceptProblem.topicId,
      problemPrompt: conceptProblem.prompt,
      stepPrompt: conceptProblem.prompt,
      answer: 0,
      answerText: conceptProblem.input.expectedAnswer,
      input: conceptProblem.input,
      wrongGuess: "random guess",
      missCount: 1,
    });
    expect(wsCoach.status).toBe(200);
    expect(wsCoach.json.revealed).toBe(false);

    // 13. Custom graph placement works on a fresh adult profile
    const freshBio = await http("POST", "/monsters/profiles", {
      name: "Dr Nova",
      cloakColor: "plum",
      gradeBand: "g45",
      curriculumId: BIOMEDICAL_CURRICULUM_ID,
    });
    const freshBioId = freshBio.json.profile.profileId as string;
    const placeNext = await http("POST", "/tutor/placement/next", {
      profileId: freshBioId,
      history: [],
    });
    expect(placeNext.status).toBe(200);
    expect(placeNext.json.done).toBe(false);
    expect(placeNext.json.problem.input.kind).toBe("free_text");

    // 14. Custom single-module graph creation via POST /graphs/generate + PATCH curriculum
    const customGen = await http("POST", "/graphs/generate", {
      title: "Neuroscience Basics",
      subject: "Neuroscience",
      goal: "Understand action potentials and synaptic transmission",
      webResearch: false,
      targetNodeCount: 10,
      sources: [{ type: "text", label: "Notes", content: "Voltage gated Na+ channels initiate depolarization." }],
    });
    expect(customGen.status).toBe(201);
    const neuroId = customGen.json.graph.graphId as string;

    const patchRes = await http("PATCH", `/monsters/profiles/${encodeURIComponent(freshBioId)}/curriculum`, {
      curriculumId: neuroId,
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.json.curriculumId).toBe(neuroId);

    // 15. Verify math profile remains 100% unaffected!
    const mathFirst = await http("POST", "/tutor/first", { profileId: mathProfileId });
    expect(mathFirst.status).toBe(200);
    expect(mathFirst.json.input?.kind).not.toBe("free_text");
    const mathMastery = await http("GET", `/mastery?profileId=${encodeURIComponent(mathProfileId)}`);
    expect(mathMastery.status).toBe(200);
    expect(mathMastery.json.curriculumId).toBe(MATH_CURRICULUM_ID);
    expect(mathMastery.json.topics.length).toBe(TOPICS.length);
  });
});

describe("Phase 1 visual engine: diagrams, QA grounding, occlusion gate, zoom trail, tiers", () => {
  test("normalizeGroundedHotspots clamps anchors inside box2d, assigns side, and filters malformed boxes", () => {
    const hotspots = normalizeGroundedHotspots([
      {
        id: "heads",
        label: "Hydrophilic Heads",
        shortDef: "Polar phosphate groups facing water.",
        box2d: [100, 120, 300, 400],
        anchor: [999, 50], // out of bounds -> must clamp into [120..400, 100..300]
        confidence: 0.9,
      },
      {
        id: "tails",
        label: "Hydrophobic Tails",
        shortDef: "Nonpolar acyl chains tucked inside.",
        box2d: [320, 520, 700, 820],
        confidence: 0.85,
      },
      {
        id: "bad_zero",
        label: "Malformed",
        shortDef: "Inverted box",
        box2d: [500, 500, 400, 600],
        confidence: 0.99,
      },
    ]);

    expect(hotspots.length).toBe(2);
    expect(hotspots[0]!.anchor).toEqual([400, 100]);
    expect(hotspots[0]!.side).toBe("left");
    expect(hotspots[1]!.anchor).toEqual([670, 510]);
    expect(hotspots[1]!.side).toBe("right");
    expect(hasVerifiedOcclusionHotspots(hotspots)).toBe(true);
    expect(hasVerifiedOcclusionHotspots([hotspots[0]!])).toBe(false);
    expect(
      hasVerifiedOcclusionHotspots([
        { ...hotspots[0]!, confidence: 0.5 },
        { ...hotspots[1]!, confidence: 0.9 },
      ]),
    ).toBe(false);
  });

  test("ensureTopicPlate runs Vision QA auto-retry once, writes WebP + .meta.json, and falls back to legacy _overview.jpg", async () => {
    const prevDir = process.env.DIAGRAM_CACHE_DIR;
    const tmpDir = mkdtempSync(join(tmpdir(), "wildreach-diag-"));
    process.env.DIAGRAM_CACHE_DIR = tmpDir;

    // 1x1 PNG pixel (valid image for ffmpeg transcoding)
    const tinyPngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    let imageCalls = 0;
    let qaCalls = 0;

    const srv = Bun.serve({
      port: 0,
      async fetch(req: Request) {
        const url = new URL(req.url);
        if (url.pathname.includes("flash-image")) {
          imageCalls += 1;
          return Response.json({
            candidates: [{
              content: {
                parts: [{ inlineData: { mimeType: "image/png", data: tinyPngBase64 } }],
              },
            }],
          });
        }
        qaCalls += 1;
        if (qaCalls === 1) {
          // Force auto-retry on first QA pass
          return Response.json({
            candidates: [{
              content: {
                parts: [{
                  text: JSON.stringify({
                    accuracyScore: 3,
                    strayTextDetected: true,
                    critique: "Remove baked label text in top corner.",
                    hotspots: [],
                  }),
                }],
              },
            }],
          });
        }
        return Response.json({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  accuracyScore: 5,
                  strayTextDetected: false,
                  critique: "Clean text free plate.",
                  hotspots: [
                    {
                      id: "head",
                      label: "Phosphate Head",
                      shortDef: "Polar outer layer facing water.",
                      box2d: [150, 200, 350, 420],
                      confidence: 0.92,
                    },
                    {
                      id: "tail",
                      label: "Fatty Acid Tail",
                      shortDef: "Nonpolar core excluding water.",
                      box2d: [400, 520, 720, 780],
                      confidence: 0.88,
                    },
                  ],
                }),
              }],
            },
          }],
        });
      },
    });

    try {
      const cfg = resolveTutorConfig({
        GEMINI_API_KEY: "AQ.mock",
        GEMINI_BASE_URL: `http://127.0.0.1:${srv.port}`,
        TUTOR_MAX_RETRIES: "0",
      });
      const topic: Topic = {
        ...makeConceptTopic("bio_test_bilayer", "Phospholipid Bilayer", "Membranes"),
        visualPlan: {
          archetype: "anatomical_plate",
          plateMode: "art_plate",
          keyStructures: [
            { id: "head", label: "Phosphate Head", role: "Faces water", occludable: true },
            { id: "tail", label: "Fatty Acid Tail", role: "Forms hydrophobic core", occludable: true },
          ],
        },
      };

      const status = await ensureTopicPlate(topic, { cfg });
      expect(imageCalls).toBe(2); // auto-retried ONCE
      expect(qaCalls).toBe(2);
      expect(status.status).toBe("ready");
      expect(status.version?.length).toBe(8);
      expect(status.imageUrl).toContain("?v=");
      expect(status.hotspots.length).toBe(2);
      expect(status.accuracyScore).toBe(5);

      // Both raw topicId and diagramKey resolve cleanly via getDiagramStatus
      const byTopic = getDiagramStatus("bio_test_bilayer");
      const byKey = getDiagramStatus(safeDiagramKey("bio_test_bilayer", "plate"));
      expect(byTopic.status).toBe("ready");
      expect(byKey.imageUrl).toBe(status.imageUrl);

      // Legacy *_overview.jpg fallback when no *_plate exists
      writeFileSync(join(tmpDir, "legacy_node_overview.jpg"), Buffer.from(tinyPngBase64, "base64"));
      const legacyStatus = getDiagramStatus("legacy_node");
      expect(legacyStatus.status).toBe("ready");
      expect(legacyStatus.imageUrl).toBe("/diagrams/legacy_node_overview.jpg");
      expect(legacyStatus.hotspots).toEqual([]);
    } finally {
      srv.stop(true);
      if (prevDir === undefined) delete process.env.DIAGRAM_CACHE_DIR;
      else process.env.DIAGRAM_CACHE_DIR = prevDir;
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test("buildZoomTrail walks zoomParentId broadest-to-current and guards cycles; lintAndFixTopicTiers enforces monotonic tiers", () => {
    const t0: Topic = { ...makeConceptTopic("z_cell", "Cell", "Basics"), tier: 0, scaleLevel: "cellular", zoomLabel: "Cell" };
    const t1: Topic = { ...makeConceptTopic("z_mem", "Plasma Membrane", "Membranes", ["z_cell"]), tier: 2, scaleLevel: "organelle", zoomParentId: "z_cell", zoomLabel: "Membrane" };
    const t2: Topic = { ...makeConceptTopic("z_bilayer", "Lipid Bilayer", "Membranes", ["z_mem"]), tier: 1, scaleLevel: "molecular", zoomParentId: "z_mem", zoomLabel: "Bilayer" };

    const linted = lintAndFixTopicTiers([t0, t1, t2]);
    const byId = new Map(linted.map((t) => [t.id, t]));
    // Monotonic: t2 had tier 1 < prereq t1's tier 2 -> lifted to 2!
    expect(byId.get("z_bilayer")!.tier).toBe(2);

    const trail = buildZoomTrail(linted, byId.get("z_bilayer")!);
    expect(trail.map((c) => c.topicId)).toEqual(["z_cell", "z_mem", "z_bilayer"]);
    expect(trail.map((c) => c.label)).toEqual(["Cell", "Membrane", "Bilayer"]);

    // Cycle-guarded zoom walk
    const cycA: Topic = { ...makeConceptTopic("ca", "A", "D"), zoomParentId: "cb" };
    const cycB: Topic = { ...makeConceptTopic("cb", "B", "D"), zoomParentId: "ca" };
    const cycTrail = buildZoomTrail([cycA, cycB], cycA);
    expect(cycTrail.length).toBe(2);
  });

  test("mastery enforces minUnaidedSolves & requireTransferSolve; nextReview 3-outcome SM-2; selectNext custom runCap/stuckAttempts", () => {
    const baseSig = {
      lifetimeAttempts: 5,
      recentResults: [true, true, true, true, true],
      lifetimeRatio: 1,
      recentSolveMs: [],
      fluentMs: null,
      minAttempts: 5,
      minAccuracy: 0.85,
      minUnaidedSolves: 3,
      requireTransferSolve: true,
      hasTransferItemInPool: true,
    };
    // Only 2 unaided solves -> stays practicing
    expect(topicState({ ...baseSig, unaidedCorrectCount: 2, transferUnaidedCorrectCount: 1 })).toBe("practicing");
    // 3 unaided solves but 0 transfer solves when pool has transfer -> stays practicing
    expect(topicState({ ...baseSig, unaidedCorrectCount: 3, transferUnaidedCorrectCount: 0 })).toBe("practicing");
    // 3 unaided solves + 1 unaided transfer solve -> mastered!
    expect(topicState({ ...baseSig, unaidedCorrectCount: 3, transferUnaidedCorrectCount: 1 })).toBe("mastered");

    const now = 1_750_000_000_000;
    const adultLadder = [1, 3, 7, 14, 30, 60];
    // unaided_pass climbs 1 rung
    expect(nextReview(7, true, now, false, adultLadder, "unaided_pass")).toEqual({
      intervalDays: 14,
      dueAt: now + 14 * DAY_MS,
      retired: false,
      needsReprimer: false,
    });
    // aided_pass below 14 holds interval
    expect(nextReview(7, true, now, false, adultLadder, "aided_pass").intervalDays).toBe(7);
    // aided_pass at >= 14 steps back 1 rung (14 -> 7, 30 -> 14)
    expect(nextReview(14, true, now, false, adultLadder, "aided_pass").intervalDays).toBe(7);
    expect(nextReview(30, true, now, false, adultLadder, "aided_pass").intervalDays).toBe(14);
    // miss resets to Day 1 with needsReprimer: true
    expect(nextReview(14, false, now, false, adultLadder, "miss")).toEqual({
      intervalDays: 1,
      dueAt: now + DAY_MS,
      retired: false,
      needsReprimer: true,
    });

    // selectNext custom runCap=3 rotates after 3 consecutive attempts
    const a = makeConceptTopic("sa", "Topic A", "Dom1");
    const b = makeConceptTopic("sb", "Topic B", "Dom2");
    const sel = selectNext({
      topics: [a, b],
      now,
      currentTopicId: "sa",
      mastery: [{ topicId: "sa", state: "practicing", lastDifficulty: 0.4, attempts: 3, reviewDueAt: null, reviewIntervalDays: null }],
      recentTopicIds: ["sa", "sa", "sa"],
      lastWasReview: false,
      runCap: 3,
      stuckAttempts: 7,
    });
    expect(sel.topic.id).toBe("sb");
  });

  test("conceptPlacement familiarity:'beginner' exits immediately and 2 consecutive skips early-exit", () => {
    const topics = [
      { ...makeConceptTopic("p0", "Intro Cell", "Basics"), tier: 0 as const },
      { ...makeConceptTopic("p1", "Membrane", "Basics", ["p0"]), tier: 1 as const },
    ];
    expect(nextConceptPlacementProbe(topics, [], "beginner")).toBeNull();
    const afterTwoSkips = nextConceptPlacementProbe(topics, [
      { rung: 0, topicId: "p0", correct: false, skipped: true },
      { rung: 1, topicId: "p1", correct: false, skipped: true },
    ]);
    expect(afterTwoSkips).toBeNull();
  });

  test("HTTP Phase 1 endpoints: demo/ack, non-blocking diagram status & plate, familiarity:beginner, assistLevel mastery, Workshop You Do credit, TTS speed", async () => {
    // Ensure a fresh adult profile on biomedical_science (cell_biology is ready from previous test)
    const created = await http("POST", "/monsters/profiles", {
      name: "Dr Phase1",
      cloakColor: "teal",
      gradeBand: "g45",
      curriculumId: BIOMEDICAL_CURRICULUM_ID,
    });
    expect(created.status).toBe(201);
    const pid = created.json.profile.profileId as string;

    // 1. Placement with familiarity: "beginner" finishes immediately
    const placeBeg = await http("POST", "/tutor/placement/next", {
      profileId: pid,
      history: [],
      familiarity: "beginner",
    });
    expect(placeBeg.status).toBe(200);
    expect(placeBeg.json.done).toBe(true);
    expect(placeBeg.json.summary.masteredTopicIds).toEqual([]);

    // 2. First problem flags newTopic; POST /tutor/demo does NOT clear it until POST /tutor/demo/ack!
    const first1 = await http("POST", "/tutor/first", { profileId: pid });
    expect(first1.status).toBe(200);
    expect(first1.json.newTopic).toBe(true);
    const tid = first1.json.topicId as string;

    const demo = await http("POST", "/tutor/demo", { profileId: pid, topicId: tid });
    expect(demo.status).toBe(200);
    expect(demo.json.script.length).toBeGreaterThan(10);
    expect(demo.json.example.visual.diagramKey).toBe(safeDiagramKey(tid, "plate"));

    // Still flagged newTopic before /tutor/demo/ack!
    const beforeAck = await http("POST", "/tutor/first", { profileId: pid });
    if (beforeAck.json.topicId === tid) {
      expect(beforeAck.json.newTopic).toBe(true);
    }

    const ack = await http("POST", "/tutor/demo/ack", { profileId: pid, topicId: tid });
    expect(ack.status).toBe(200);
    expect(ack.json.ok).toBe(true);

    // Cleared after /tutor/demo/ack!
    const afterAck = await http("POST", "/tutor/first", { profileId: pid });
    if (afterAck.json.topicId === tid) {
      expect(afterAck.json.newTopic).toBeUndefined();
    }

    // 3. Diagram status + plate peek + regenerate endpoints
    const statusByKey = await http("GET", `/diagrams/${encodeURIComponent(safeDiagramKey(tid, "plate"))}/status`);
    expect(statusByKey.status).toBe(200);
    expect(["ready", "generating", "missing", "failed"]).toContain(statusByKey.json.status);

    const statusById = await http("GET", `/diagrams/${encodeURIComponent(tid)}/status`);
    expect(statusById.status).toBe(200);
    expect(statusById.json.diagramKey).toBe(safeDiagramKey(tid, "plate"));

    const plateRes = await http("GET", `/graphs/${BIOMEDICAL_CURRICULUM_ID}/topics/${encodeURIComponent(tid)}/plate`);
    expect(plateRes.status).toBe(200);
    expect(plateRes.json.topicId).toBe(tid);
    expect(plateRes.json.diagramKey).toBe(safeDiagramKey(tid, "plate"));

    const regenMissing = await http("POST", "/diagrams/does_not_exist_xyz/regenerate", {});
    expect(regenMissing.status).toBe(404);

    // 4. Workshop lesson is non-blocking, Beat 3 is compare_mirror, and Workshop You Do grants real mastery credit!
    const ws = await http("POST", "/tutor/workshop/lesson", { profileId: pid, topicId: tid, round: 1 });
    expect(ws.status).toBe(200);
    expect(ws.json.iDo.length).toBe(3);
    expect(ws.json.iDo[2].visual.kind).toBe("interactive_sim");
    expect(ws.json.iDo[2].visual.archetype).toBe("compare_mirror");

    const wsComplete = await http("POST", "/tutor/workshop/complete", {
      profileId: pid,
      topicId: tid,
      youDoResults: [
        { correct: true, unaided: true, solveMs: 3200 },
        { correct: true, unaided: true, solveMs: 3500 },
      ],
    });
    expect(wsComplete.status).toBe(200);
    expect(wsComplete.json.ok).toBe(true);

    // 5. Mastery includes Field Atlas fields + reflects the 2 Workshop You Do solves!
    const mAfterWs = await http("GET", `/mastery?profileId=${encodeURIComponent(pid)}`);
    expect(mAfterWs.status).toBe(200);
    const topicAfterWs = mAfterWs.json.topics.find((t: any) => t.id === tid);
    expect(topicAfterWs.attempts).toBe(2);
    expect(topicAfterWs.diagramKey).toBe(safeDiagramKey(tid, "plate"));
    expect(topicAfterWs.tier).toBeDefined();

    // 6. Aided solves alone do NOT satisfy minUnaidedSolves=3 (2 from WS + 3 aided = 5 attempts, only 2 unaided -> still practicing!)
    for (let i = 0; i < 3; i++) {
      const att = await http("POST", "/tutor/attempt", {
        profileId: pid,
        problemId: `aided_${tid}_${i}`,
        skill: first1.json.skill,
        topicId: tid,
        correct: true,
        solveMs: 4000,
        difficulty: 0.5,
        assistLevel: 2,
      });
      expect(att.status).toBe(200);
    }
    const mAided = await http("GET", `/mastery?profileId=${encodeURIComponent(pid)}`);
    expect(mAided.json.topics.find((t: any) => t.id === tid).state).toBe("practicing");

    // 1 more unaided solve reaches 3 unaided solves (total 6 attempts, 100% acc) -> mastered!
    const unaidedFinal = await http("POST", "/tutor/attempt", {
      profileId: pid,
      problemId: `unaided_${tid}_final`,
      skill: first1.json.skill,
      topicId: tid,
      correct: true,
      solveMs: 3100,
      difficulty: 0.6,
      assistLevel: 0,
    });
    expect(unaidedFinal.status).toBe(200);
    const mMastered = await http("GET", `/mastery?profileId=${encodeURIComponent(pid)}`);
    expect(mMastered.json.topics.find((t: any) => t.id === tid).state).toBe("mastered");

    // 7. POST /tts accepts speed parameter (503 since no ELEVENLABS_API_KEY in test env, 400 if out of bounds)
    const ttsSpeedOk = await http("POST", "/tts", { text: "Hello field atlas", speed: 1.25 });
    expect(ttsSpeedOk.status).toBe(503);
    const ttsSpeedBad = await http("POST", "/tts", { text: "Too fast", speed: 3.0 });
    expect(ttsSpeedBad.status).toBe(500);
  });

  test("pickConceptItem exhausts every unseen item before cycling in strict least-recently-seen order", () => {
    const db = new Database(":memory:");
    ensureCurriculumGraphSchema(db, "");
    const seeds = Array.from({ length: 6 }, (_, i) => ({
      topicId: "bio_anti_repeat",
      difficulty: 0.3 + i * 0.1,
      itemKind: (i % 2 === 0 ? "recall" : "perturbation") as "recall" | "perturbation",
      prompt: `Distinct biology question number ${i + 1}?`,
      spoken: `Distinct biology question number ${i + 1}?`,
      hint: `Hint ${i + 1}`,
      input: {
        kind: "free_text" as const,
        expectedAnswer: `Answer ${i + 1}`,
        acceptedAnswers: [],
        rubric: `Accept Answer ${i + 1}`,
        fallbackOptions: [
          { value: "a", label: `Answer ${i + 1}` },
          { value: "b", label: "Distractor" },
        ],
        fallbackCorrectValue: "a",
      },
    }));
    saveConceptItems(db, "g_anti", seeds);

    const seenAt = new Map<string, number>();
    const firstPass: string[] = [];
    for (let turn = 0; turn < 6; turn++) {
      const picked = pickConceptItem(db, "g_anti", "bio_anti_repeat", 0.5, [], {
        attempts: turn,
        lastSeenAtByPrompt: seenAt,
      });
      expect(picked).not.toBeNull();
      expect(firstPass).not.toContain(picked!.prompt);
      firstPass.push(picked!.prompt);
      seenAt.set(picked!.prompt, 1000 + turn * 100);
    }
    expect(new Set(firstPass).size).toBe(6);

    // 7th pick must return the oldest (least-recently-seen) prompt, never the most recent!
    const seventh = pickConceptItem(db, "g_anti", "bio_anti_repeat", 0.5, [firstPass[5]!], {
      attempts: 6,
      lastSeenAtByPrompt: seenAt,
    });
    expect(seventh?.prompt).toBe(firstPass[0]);
    db.close();
  });
});
