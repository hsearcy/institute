// server/src/placement.test.ts — verify adaptive onboarding placement stair-stepping,
// conservative ceiling rules, topic crediting, and existing-profile safety.
import { describe, expect, test } from "bun:test";
import {
  ProblemSchema,
  topicById,
  type PlacementAnswerRecord,
} from "@institute/shared";
import {
  PLACEMENT_RUNGS,
  buildPlacementSummary,
  computePlacedRung,
  generatePlacementProblem,
  nextPlacementProbe,
} from "./placement.ts";

/** Simulate a learner whose true mastery ceiling is `trueCeiling` (passes rungs <= trueCeiling). */
function runAdaptiveSim(trueCeiling: number) {
  const history: PlacementAnswerRecord[] = [];
  for (let i = 0; i < 12; i++) {
    const probe = nextPlacementProbe(history);
    if (!probe) break;
    const p = ProblemSchema.parse({ id: `pl_${i}`, ...generatePlacementProblem(probe.topicId, probe.difficulty) });
    expect(p.topicId).toBe(probe.topicId);
    const correct = probe.rung <= trueCeiling;
    history.push({ rung: probe.rung, topicId: probe.topicId, correct, skipped: !correct });
  }
  return { history, summary: buildPlacementSummary(history) };
}

describe("Professor Ares adaptive onboarding placement", () => {
  test("every rung probe and credit topic resolves to a valid curated topic", () => {
    for (const r of PLACEMENT_RUNGS) {
      for (const probe of r.probes) {
        expect(topicById(probe.topicId)).toBeDefined();
        const p = ProblemSchema.parse({ id: `check_${probe.topicId}`, ...generatePlacementProblem(probe.topicId, probe.difficulty) });
        expect(p.prompt.length).toBeGreaterThan(0);
      }
      for (const cid of r.creditTopicIds) {
        expect(topicById(cid)).toBeDefined();
      }
    }
  });

  test("a 4-year-old who misses Rung 2 and Rung 1 lands gently on Rung 0 (prek) in <= 4 questions", () => {
    const { history, summary } = runAdaptiveSim(-1);
    expect(history.length).toBeLessThanOrEqual(4);
    expect(summary.placedRung).toBe(0);
    expect(summary.gradeBand).toBe("prek");
    expect(summary.masteredTopicIds).toEqual([]);
    expect(summary.unlockedPreviewLabels.length).toBeGreaterThanOrEqual(5);
  });

  test("learners at every skill ceiling (Rungs 0..6) converge accurately in <= 8 questions", () => {
    for (let ceiling = 0; ceiling <= 6; ceiling++) {
      const { history, summary } = runAdaptiveSim(ceiling);
      expect(history.length).toBeLessThanOrEqual(8);
      expect(summary.placedRung).toBe(ceiling);
      expect(summary.unlockedPreviewLabels.length).toBeGreaterThan(0);
      if (ceiling === 0) {
        expect(summary.gradeBand).toBe("prek");
        expect(summary.masteredTopicIds.length).toBe(0);
      } else if (ceiling <= 2) {
        expect(summary.gradeBand).toBe("k1");
        expect(summary.masteredTopicIds.length).toBeGreaterThan(5);
      } else if (ceiling <= 4) {
        expect(summary.gradeBand).toBe("g23");
        expect(summary.masteredTopicIds.length).toBeGreaterThan(20);
      } else {
        expect(summary.gradeBand).toBe("g45");
        expect(summary.masteredTopicIds.length).toBeGreaterThan(40);
      }
    }
  });

  test("mixed results at a rung step down conservatively so lucky guesses do not over-place", () => {
    const mixedRung4: PlacementAnswerRecord[] = [
      { rung: 2, topicId: "mt__we2TDqnJx", correct: true },
      { rung: 4, topicId: "mt_UQnAFPs83F", correct: true },
      { rung: 5, topicId: "mt_ewmuMMPAzP", correct: false },
      { rung: 4, topicId: "mt_HhuSDxwDNM", correct: false }, // missed confirmation at rung 4
    ];
    expect(computePlacedRung(mixedRung4)).toBe(3);
  });

  test("forceRung = 0 produces clean Pre-K Seedling summary with zero credited topics", () => {
    const summary = buildPlacementSummary([], 0);
    expect(summary.placedRung).toBe(0);
    expect(summary.gradeBand).toBe("prek");
    expect(summary.masteredTopicIds).toEqual([]);
  });

  test("HTTP placement endpoints seed a brand-new profile and never overwrite an existing learner", async () => {
    process.env.DB_PATH = ":memory:";
    process.env.NODE_ENV = "test";
    const server = (await import("./index.ts")).default;

    const call = async (method: string, path: string, body?: unknown) => {
      const res = await server.fetch(new Request(`http://local${path}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      }));
      expect(res.ok).toBe(true);
      return res.json();
    };

    // 1. Fresh profile needs placement
    const created = await call("POST", "/monsters/profiles", {
      name: "Nova", cloakColor: "cobalt", gradeBand: "k1", gender: "girl",
    });
    const pid = created.profile.profileId as string;
    expect((await call("GET", `/tutor/placement/status?profileId=${pid}`)).needed).toBe(true);

    // 2. Drive adaptive placement at Rung 4 ceiling (2nd-grade level)
    const history: PlacementAnswerRecord[] = [];
    let next = await call("POST", "/tutor/placement/next", { profileId: pid, history });
    while (!next.done) {
      const correct = next.rung <= 4;
      history.push({ rung: next.rung, topicId: next.problem.topicId, correct, skipped: !correct });
      next = await call("POST", "/tutor/placement/next", { profileId: pid, history });
    }
    expect(next.summary.placedRung).toBe(4);
    expect(next.summary.gradeBand).toBe("g23");

    // 3. Complete placement -> seeds mastery, updates gradeBand & placement_complete flag
    const done = await call("POST", "/tutor/placement/complete", { profileId: pid, history });
    expect(done.applied).toBe(true);
    expect(done.summary.masteredTopicIds.length).toBeGreaterThan(25);
    expect((await call("GET", `/tutor/placement/status?profileId=${pid}`)).needed).toBe(false);

    const reloaded = await call("GET", `/monsters/state?profileId=${pid}`);
    expect(reloaded.state.gradeBand).toBe("g23");
    expect(reloaded.state.storyFlags).toContain("placement_complete");

    // 4. Attempting to re-run placement on an already-placed profile is a safe no-op
    const replay = await call("POST", "/tutor/placement/complete", { profileId: pid, history: [], forceRung: 0 });
    expect(replay.applied).toBe(false);
  });
});
