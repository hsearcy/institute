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
  ensureCurriculumGraphSchema,
  getGraphDetail,
  getGraphTopics,
  getMasteryRulesForProfile,
  getProfileCurriculumId,
  listGraphs,
  loadCurriculumPacksFromDir,
  pickConceptItem,
  setProfileCurriculumId,
} from "./curriculumGraphs.ts";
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
