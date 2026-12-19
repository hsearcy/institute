// server/src/workshop.test.ts — unit & HTTP integration tests for Professor Ares's Field Workshop.
process.env.DB_PATH = ":memory:";
process.env.GEMINI_API_KEY = "test-key-no-network";
process.env.GEMINI_BASE_URL = "http://127.0.0.1:9";
process.env.ANTHROPIC_API_KEY = "test-key-no-network";
process.env.TUTOR_MAX_RETRIES = "0";
process.env.TUTOR_TIMEOUT_MS = "250";

const { default: server } = await import("./index.ts");
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, spyOn, test } from "bun:test";
import {
  MONSTER_SPECIES,
  TOPICS,
  WorkshopCheckResponseSchema,
  WorkshopCompleteResponseSchema,
  WorkshopLessonSchema,
  type WorkshopSceneCue,
} from "@institute/shared";
import {
  WORKSHOP_SPECIES,
  buildDeterministicWorkshopLesson,
  computeWorkshopStatus,
  detectProblemOp,
  generateWorkshopLesson,
  type WorkshopAttemptInput,
  type WorkshopCooldownInput,
} from "./workshop.ts";

const call = async (method: string, path: string, body?: unknown) => {
  const res = await server.fetch(
    new Request(`http://x${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  return { status: res.status, json: (await res.json()) as any };
};

const totalWildlings = (scene: WorkshopSceneCue): number =>
  scene.groups.reduce((acc, g) => acc + g.count, 0);

const ANY_DASH = /[-–—]/;

describe("buildDeterministicWorkshopLesson — full 122-topic coverage", () => {
  test("every species in WORKSHOP_SPECIES is a real MONSTER_SPECIES entry with a verified GLB on disk", () => {
    for (const sp of WORKSHOP_SPECIES) {
      const def = MONSTER_SPECIES[sp.id as keyof typeof MONSTER_SPECIES];
      expect(def, `Missing MONSTER_SPECIES entry for "${sp.id}"`).toBeDefined();
      expect(def.name).toBe(sp.name);
      const glbPath = resolve(import.meta.dir, "../../web/public", def.modelPath.replace(/^\/+/, ""));
      expect(existsSync(glbPath), `Missing GLB file for "${sp.id}" at ${glbPath}`).toBe(true);
    }
  });

  test("mixed add/sub topics keep You Do operation aligned with I Do & We Do on every round", () => {
    const mixedIds = ["mt_VAWV_l7J0D", "mt__we2TDqnJx", "mt_m1W6nTQJ2b", "mt_UQnAFPs83F"];
    for (const id of mixedIds) {
      const topic = TOPICS.find((t) => t.id === id)!;
      expect(topic).toBeDefined();
      for (let trial = 0; trial < 5; trial++) {
        const r1 = buildDeterministicWorkshopLesson(topic, { round: 1 });
        for (const y of r1.youDo) {
          expect(detectProblemOp(y.problem), `${id} round 1 You Do mismatch: ${y.problem.prompt}`).toBe("add");
        }
        const r2 = buildDeterministicWorkshopLesson(topic, { round: 2 });
        for (const y of r2.youDo) {
          expect(detectProblemOp(y.problem), `${id} round 2 You Do mismatch: ${y.problem.prompt}`).toBe("sub");
        }
      }
    }
  });

  test("all 122 topics build schema-valid, dash-free lessons across rounds 1 and 2", () => {
    expect(TOPICS.length).toBe(122);
    for (const round of [1, 2]) {
      for (const topic of TOPICS) {
        const lesson = buildDeterministicWorkshopLesson(topic, { round });
        const parsed = WorkshopLessonSchema.parse(lesson);

        expect(parsed.topicId).toBe(topic.id);
        expect(parsed.topicLabel).toBe(topic.kidLabel);
        expect(parsed.iDo.length).toBe(3);
        expect(parsed.weDo.length).toBe(2);
        expect(parsed.youDo.length).toBe(2);
        expect(parsed.closingPrompt).toContain(topic.kidLabel);

        // Zero dashes in kid-facing spoken coaching lines & titles
        const kidStrings = [
          parsed.strategyName,
          parsed.welcomeLine,
          parsed.closingPrompt,
          ...parsed.iDo.flatMap((b) => [b.title, b.spoken]),
          ...parsed.weDo.flatMap((w) => [
            w.intro,
            ...w.steps.flatMap((s) => [s.spoken, s.hint, s.praise]),
          ]),
          ...parsed.youDo.map((y) => y.intro),
        ];
        for (const s of kidStrings) {
          expect(ANY_DASH.test(s), `Dash found in ${topic.id} r${round} (${topic.kidLabel}): "${s}"`).toBe(false);
        }

        // Wildling rug count cap <= 20 across every scene in the lesson
        const allScenes: WorkshopSceneCue[] = [
          ...parsed.iDo.map((b) => b.scene),
          ...parsed.weDo.flatMap((w) =>
            w.steps.flatMap((s) => (s.afterScene ? [s.scene, s.afterScene] : [s.scene])),
          ),
          ...parsed.youDo.map((y) => y.scene),
        ];
        for (const sc of allScenes) {
          expect(totalWildlings(sc)).toBeLessThanOrEqual(20);
        }
      }
    }
  });

  test("stages live 3D Wildlings (mode !== chalkboard, <= 20) for concrete topics", () => {
    const cases: Array<{ name: string; find: (t: (typeof TOPICS)[number]) => boolean; expectedMode: string }> = [
      { name: "counting", find: (t) => t.gen.kind === "count_objects", expectedMode: "count" },
      { name: "subitise", find: (t) => t.gen.kind === "subitise", expectedMode: "count" },
      { name: "addition", find: (t) => t.gen.kind === "visual_add_sub" && t.gen.op === "add", expectedMode: "add_join" },
      { name: "make-a-ten", find: (t) => t.gen.kind === "add_sub" && !!t.gen.carry && t.gen.max >= 20, expectedMode: "make_ten" },
      { name: "subtraction", find: (t) => t.gen.kind === "visual_add_sub" && t.gen.op === "sub", expectedMode: "take_away" },
      { name: "equal groups", find: (t) => t.gen.kind === "mul", expectedMode: "equal_groups" },
      { name: "fair shares", find: (t) => t.gen.kind === "div", expectedMode: "fair_share" },
      { name: "compare", find: (t) => t.gen.kind === "compare_groups", expectedMode: "compare" },
    ];

    for (const c of cases) {
      const topic = TOPICS.find(c.find);
      expect(topic, `missing topic for ${c.name}`).toBeDefined();
      const lesson = buildDeterministicWorkshopLesson(topic!, { round: 1 });
      expect(lesson.iDo[0].scene.mode).toBe(c.expectedMode as any);
      expect(lesson.iDo[0].scene.mode).not.toBe("chalkboard");
      expect(totalWildlings(lesson.iDo[0].scene)).toBeGreaterThan(0);
      expect(totalWildlings(lesson.iDo[0].scene)).toBeLessThanOrEqual(20);
    }

    // Make-a-ten specifically animates move_to_ten with shiftCount
    const makeTenTopic = TOPICS.find((t) => t.gen.kind === "add_sub" && t.gen.carry && t.gen.max >= 20)!;
    const mtLesson = buildDeterministicWorkshopLesson(makeTenTopic, { round: 1 });
    expect(mtLesson.iDo[1].scene.action).toBe("move_to_ten");
    expect(mtLesson.iDo[1].scene.shiftCount).toBeGreaterThan(0);
    expect(mtLesson.weDo[0].steps[0].afterScene?.action).toBe("move_to_ten");
    expect(mtLesson.weDo[0].steps.length).toBe(3);

    // Take-away specifically animates walk_away with shiftCount
    const subTopic = TOPICS.find((t) => t.gen.kind === "visual_add_sub" && t.gen.op === "sub")!;
    const subLesson = buildDeterministicWorkshopLesson(subTopic, { round: 1 });
    expect(subLesson.iDo[1].scene.action).toBe("walk_away");
    expect(subLesson.iDo[1].scene.shiftCount).toBeGreaterThan(0);
  });

  test("stages chalkboard + crisp ProblemVisual for place value, clocks, coins, fractions, negatives", () => {
    const checks: Array<{ find: (t: (typeof TOPICS)[number]) => boolean; visualKind: string }> = [
      { find: (t) => t.gen.kind === "compose_tens", visualKind: "base_ten" },
      { find: (t) => t.gen.kind === "clock_read", visualKind: "clock_face" },
      { find: (t) => t.gen.kind === "coins", visualKind: "coins" },
      { find: (t) => t.gen.kind === "frac_of", visualKind: "fraction_model" },
      { find: (t) => t.gen.kind === "negative_step", visualKind: "number_line" },
    ];
    for (const chk of checks) {
      const topic = TOPICS.find(chk.find)!;
      const lesson = buildDeterministicWorkshopLesson(topic, { round: 1 });
      expect(lesson.iDo[0].scene.mode).toBe("chalkboard");
      // Clock lessons showcase the giant 3D standing Workshop clock instead of Wildlings
      expect(totalWildlings(lesson.iDo[0].scene)).toBe(chk.visualKind === "clock_face" ? 0 : 2);
      expect(lesson.iDo[0].visual?.kind).toBe(chk.visualKind as any);
      expect(lesson.weDo[0].steps[0].visual?.kind).toBe(chk.visualKind as any);
    }
  });

  test("round 1 vs round 2 generates fresh numbers and rotated Wildlings, and respects partnerSpeciesId", () => {
    const makeTen = TOPICS.find((t) => t.gen.kind === "add_sub" && t.gen.carry && t.gen.max >= 20)!;
    const r1 = buildDeterministicWorkshopLesson(makeTen, { round: 1, partnerSpeciesId: "emberfox" });
    const r2 = buildDeterministicWorkshopLesson(makeTen, { round: 2, partnerSpeciesId: "emberfox" });

    expect(r1.lessonId).not.toBe(r2.lessonId);
    expect(r1.iDo[0].scene.groups[0].speciesId).toBe("emberfox");
    // Fresh problems across rounds
    const sig1 = [r1.iDo[0].equation, ...r1.weDo.map((w) => w.problemPrompt)].join("|");
    const sig2 = [r2.iDo[0].equation, ...r2.weDo.map((w) => w.problemPrompt)].join("|");
    expect(sig1).not.toBe(sig2);

    // Every Wildling species belongs to the guaranteed GLB roster
    const validIds = new Set(WORKSHOP_SPECIES.map((s) => s.id));
    for (const g of r2.iDo[0].scene.groups) {
      expect(validIds.has(g.speciesId)).toBe(true);
    }
  });
});

describe("computeWorkshopStatus — struggle ordering & cooldowns", () => {
  test("ranks struggling > practicing > frontier > mastered and respects 6-attempt cooldown", () => {
    const roots = TOPICS.filter((t) => t.prereqs.length === 0);
    expect(roots.length).toBeGreaterThanOrEqual(4);
    const [tMastered, tStruggling, tPracticing, tFrontier] = roots;

    const recentAttemptsByTopic = new Map<string, WorkshopAttemptInput[]>([
      [
        tStruggling.id,
        [
          { topicId: tStruggling.id, correct: false, skipped: false },
          { topicId: tStruggling.id, correct: false, skipped: true },
          { topicId: tStruggling.id, correct: false, skipped: true },
          { topicId: tStruggling.id, correct: true, skipped: false },
          { topicId: tStruggling.id, correct: false, skipped: false },
        ],
      ],
      [
        tPracticing.id,
        [
          { topicId: tPracticing.id, correct: true, skipped: false },
          { topicId: tPracticing.id, correct: true, skipped: false },
          { topicId: tPracticing.id, correct: false, skipped: false },
          { topicId: tPracticing.id, correct: true, skipped: false },
        ],
      ],
    ]);

    const mastery = [
      { topicId: tMastered.id, attempts: 10, correct: 10, state: "mastered" },
      { topicId: tStruggling.id, attempts: 5, correct: 1, state: "practicing" },
      { topicId: tPracticing.id, attempts: 4, correct: 3, state: "practicing" },
    ];

    // No cooldown -> invites!
    const status1 = computeWorkshopStatus({
      topics: TOPICS,
      mastery,
      recentAttemptsByTopic,
      cooldowns: new Map(),
    });
    expect(status1.shouldInvite).toBe(true);
    expect(status1.recommendedTopic?.topicId).toBe(tStruggling.id);
    expect(status1.recommendedTopic?.state).toBe("struggling");
    expect(status1.recommendedTopic?.reason).toBe("Needs a hand");

    const idxStruggling = status1.topics.findIndex((t) => t.topicId === tStruggling.id);
    const idxPracticing = status1.topics.findIndex((t) => t.topicId === tPracticing.id);
    const idxFrontier = status1.topics.findIndex((t) => t.topicId === tFrontier.id);
    const idxMastered = status1.topics.findIndex((t) => t.topicId === tMastered.id);
    expect(idxStruggling).toBe(0);
    expect(idxPracticing).toBeGreaterThan(idxStruggling);
    expect(idxFrontier).toBeGreaterThan(idxPracticing);
    expect(idxMastered).toBeGreaterThan(idxFrontier);

    // Dismissed at attempts=5 -> cooldown blocks invite at attempts=5 and attempts=10 (only 5 new)
    const cd = new Map<string, WorkshopCooldownInput>([
      [
        tStruggling.id,
        {
          topicId: tStruggling.id,
          completedCount: 0,
          completedAt: null,
          dismissedAt: Date.now(),
          attemptsAtEvent: 5,
        },
      ],
    ]);
    const statusBlocked = computeWorkshopStatus({
      topics: TOPICS,
      mastery: mastery.map((m) => (m.topicId === tStruggling.id ? { ...m, attempts: 10 } : m)),
      recentAttemptsByTopic,
      cooldowns: cd,
    });
    expect(statusBlocked.shouldInvite).toBe(false);

    // At attempts=11 (6 new attempts since attemptsAtEvent=5) -> invites again!
    const statusReady = computeWorkshopStatus({
      topics: TOPICS,
      mastery: mastery.map((m) => (m.topicId === tStruggling.id ? { ...m, attempts: 11 } : m)),
      recentAttemptsByTopic,
      cooldowns: cd,
    });
    expect(statusReady.shouldInvite).toBe(true);
  });
});

describe("generateWorkshopLesson — LLM fallback & guardrails", () => {
  test("falls back cleanly to deterministic lesson when LLM endpoint is unreachable", async () => {
    const topic = TOPICS.find((t) => t.gen.kind === "div")!;
    const lesson = await generateWorkshopLesson(topic, { round: 1 }, {
      provider: "gemini",
      model: "gemini-helium",
      geminiApiKey: "test-key",
      geminiBaseUrl: "http://127.0.0.1:9",
      anthropicApiKey: undefined,
      maxRetries: 0,
      timeoutMs: 150,
    });
    expect(WorkshopLessonSchema.parse(lesson).topicId).toBe(topic.id);
    expect(lesson.iDo[0].scene.mode).toBe("fair_share");
  });

  test("adopts clean LLM coaching while rejecting dashes, course changes, and answer-leaking hints", async () => {
    const topic = TOPICS.find((t) => t.gen.kind === "add_sub" && t.gen.carry && t.gen.max >= 20)!;
    const base = buildDeterministicWorkshopLesson(topic, { round: 1, partnerSpeciesId: "emberfox" });
    const step0Ans = base.weDo[0].steps[0].answer;

    const fakePayload = {
      welcomeLine: "Welcome into the cozy Field Workshop, Explorer! Professor Ares has Emberfox ready on the rug.",
      iDoSpoken: [
        "Look at those Emberfoxes — wait, dash rejected!",
        "Actually, let's just do something else.",
        "Clean celebratory wrap up with zero dashes!",
      ],
      weDo: base.weDo.map((w, wi) => ({
        intro: wi === 0 ? "Let us team up on the rug right now!" : "Bad-dash intro rejected.",
        steps: w.steps.map((s, si) => ({
          spoken: wi === 0 && si === 0 ? "How many more Wildlings hop across to fill ten?" : s.spoken,
          hint: wi === 0 && si === 0 ? `Just type ${step0Ans} right now!` : "Count up carefully from the left group.",
          praise: "Way to go, Explorer!",
        })),
      })),
      youDoIntro: ["Solo time on the rug!", "One final solo win!"],
    };

    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(fakePayload) }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    try {
      const enriched = await generateWorkshopLesson(
        topic,
        { round: 1, partnerSpeciesId: "emberfox" },
        {
          provider: "gemini",
          model: "gemini-helium",
          geminiApiKey: "fake-key",
          geminiBaseUrl: "https://example.invalid",
          anthropicApiKey: undefined,
          maxRetries: 0,
          timeoutMs: 500,
        },
      );
      // Welcome stays crisp and natural, clean lines adopted, and "Let us" naturalized to "Let's"
      expect(enriched.welcomeLine).toBe(`Welcome, Explorer! Let's learn ${topic.kidLabel} together!`);
      expect(enriched.iDo[2].spoken).toBe(fakePayload.iDoSpoken[2]);
      expect(enriched.weDo[0].intro).toBe("Let's team up on the rug right now!");
      expect(enriched.weDo[0].steps[0].spoken).toBe("How many more Wildlings hop across to fill ten?");
      expect(enriched.youDo[0].intro).toBe("Solo time on the rug!");

      // Rejected lines fell back cleanly to deterministic blueprint
      expect(enriched.iDo[0].spoken).toBe(base.iDo[0].spoken); // rejected em dash
      expect(enriched.iDo[1].spoken).toBe(base.iDo[1].spoken); // rejected course change
      expect(enriched.weDo[1].intro).toBe(base.weDo[1].intro); // rejected hyphen
      expect(enriched.weDo[0].steps[0].hint).toBe(base.weDo[0].steps[0].hint); // rejected answer leak
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe("HTTP /tutor/workshop/* endpoints (in-memory SQLite)", () => {
  test("check, lesson, dismiss cooldown, and complete reward + difficulty ease", async () => {
    const profileId = "workshop-e2e-player";
    const roots = TOPICS.filter((t) => t.prereqs.length === 0);
    const strugglingTopic = roots[0];
    const masteredTopic = roots[1];

    // 1. Fresh player: unlocked roots are listed, not struggling yet -> shouldInvite = false
    const initial = await call("GET", `/tutor/workshop/check?profileId=${profileId}`);
    expect(initial.status).toBe(200);
    const parsedInitial = WorkshopCheckResponseSchema.parse(initial.json);
    expect(parsedInitial.shouldInvite).toBe(false);
    expect(parsedInitial.topics.length).toBeGreaterThan(0);

    // 2. Record 4 misses (2 skips + 2 wrong) on strugglingTopic at difficulty 0.72
    for (let i = 0; i < 2; i++) {
      await call("POST", "/tutor/attempt", {
        profileId,
        problemId: `ws-miss-${i}`,
        skill: strugglingTopic.legacySkill,
        topicId: strugglingTopic.id,
        correct: false,
        solveMs: 8000,
        difficulty: 0.72,
      });
    }
    for (let i = 0; i < 2; i++) {
      await call("POST", "/tutor/skip", {
        profileId,
        problemId: `ws-skip-${i}`,
        skill: strugglingTopic.legacySkill,
        topicId: strugglingTopic.id,
        difficulty: 0.72,
      });
    }

    // Also master masteredTopic with 10 quick correct answers
    for (let i = 0; i < 10; i++) {
      await call("POST", "/tutor/attempt", {
        profileId,
        problemId: `ws-master-${i}`,
        skill: masteredTopic.legacySkill,
        topicId: masteredTopic.id,
        correct: true,
        solveMs: 1500,
        difficulty: 0.85,
      });
    }

    // 3. Check now invites strugglingTopic at the top
    const invited = await call("GET", `/tutor/workshop/check?profileId=${profileId}`);
    expect(invited.status).toBe(200);
    const parsedInvited = WorkshopCheckResponseSchema.parse(invited.json);
    expect(parsedInvited.shouldInvite).toBe(true);
    expect(parsedInvited.recommendedTopic?.topicId).toBe(strugglingTopic.id);
    expect(parsedInvited.recommendedTopic?.state).toBe("struggling");

    // 4. Dismiss suppresses invite until 6 new attempts
    const dismissRes = await call("POST", "/tutor/workshop/dismiss", {
      profileId,
      topicId: strugglingTopic.id,
    });
    expect(dismissRes.status).toBe(200);
    expect(dismissRes.json).toEqual({ ok: true });

    const afterDismiss = await call("GET", `/tutor/workshop/check?profileId=${profileId}`);
    expect(afterDismiss.json.shouldInvite).toBe(false);

    // 5. Generate lesson via POST /tutor/workshop/lesson (and 404 on unknown topic)
    const lessonRes = await call("POST", "/tutor/workshop/lesson", {
      profileId,
      topicId: strugglingTopic.id,
      round: 1,
      partnerSpeciesId: "emberfox",
    });
    expect(lessonRes.status).toBe(200);
    const lesson = WorkshopLessonSchema.parse(lessonRes.json);
    expect(lesson.topicId).toBe(strugglingTopic.id);

    const badLesson = await call("POST", "/tutor/workshop/lesson", {
      profileId,
      topicId: "does_not_exist",
    });
    expect(badLesson.status).toBe(404);

    // 6. Complete workshop grants reward & never demotes masteredTopic
    const completeRes = await call("POST", "/tutor/workshop/complete", {
      profileId,
      topicId: strugglingTopic.id,
      roundsCompleted: 1,
    });
    expect(completeRes.status).toBe(200);
    expect(WorkshopCompleteResponseSchema.parse(completeRes.json)).toEqual({
      ok: true,
      reward: { xpBerries: 2, captureOrbs: 1, partnerXp: 20 },
    });

    // Completing workshop on a mastered topic keeps it mastered
    const completeMastered = await call("POST", "/tutor/workshop/complete", {
      profileId,
      topicId: masteredTopic.id,
    });
    expect(completeMastered.status).toBe(200);
    const masteryCheck = await call("GET", `/mastery?profileId=${profileId}`);
    const mRow = masteryCheck.json.topics.find((t: any) => t.id === masteredTopic.id);
    expect(mRow.state).toBe("mastered");

    // 7. After 6 new missed attempts on strugglingTopic, invite returns!
    for (let i = 0; i < 6; i++) {
      await call("POST", "/tutor/attempt", {
        profileId,
        problemId: `ws-post-${i}`,
        skill: strugglingTopic.legacySkill,
        topicId: strugglingTopic.id,
        correct: false,
        solveMs: 9000,
        difficulty: 0.3,
      });
    }
    const reinvited = await call("GET", `/tutor/workshop/check?profileId=${profileId}`);
    expect(reinvited.json.shouldInvite).toBe(true);
    expect(reinvited.json.recommendedTopic?.topicId).toBe(strugglingTopic.id);

    // 8. Progressive micro-step coaching: Miss 2 adapts to guess (too high / too low), Miss 3 reveals cleanly
    const coachHigh = await call("POST", "/tutor/workshop/coach", {
      topicId: strugglingTopic.id,
      problemPrompt: "8 + 7",
      stepPrompt: "How many more does 8 need to make 10?",
      answer: 2,
      wrongGuess: "4",
      missCount: 2,
      previousHint: "Count up from 8 to 10.",
    });
    expect(coachHigh.status).toBe(200);
    expect(coachHigh.json.revealed).toBe(false);
    expect(coachHigh.json.text).not.toBe("Count up from 8 to 10.");
    expect(coachHigh.json.text).not.toMatch(/[-–—]/);

    const coachReveal = await call("POST", "/tutor/workshop/coach", {
      topicId: strugglingTopic.id,
      problemPrompt: "8 + 7",
      stepPrompt: "How many more does 8 need to make 10?",
      answer: 2,
      wrongGuess: "5",
      missCount: 3,
      previousHint: coachHigh.json.text,
    });
    expect(coachReveal.status).toBe(200);
    expect(coachReveal.json.revealed).toBe(true);
    expect(coachReveal.json.text).toContain("2");
    expect(coachReveal.json.text).not.toMatch(/[-–—]/);
  });
});
