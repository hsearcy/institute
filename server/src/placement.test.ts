// server/src/placement.test.ts — verify granular 4-strand adaptive onboarding
// placement: independent domain calibration, Pre-K gentle early exit, spiky
// learner accuracy, conservative confirmation, and HTTP/SQLite persistence.
import { describe, expect, test } from "bun:test";
import {
  ProblemSchema,
  topicById,
  type PlacementAnswerRecord,
  type PlacementStrand,
} from "@institute/shared";
import {
  STRAND_SPECS,
  buildPlacementSummary,
  computePlacedRung,
  generatePlacementProblem,
  nextPlacementProbe,
} from "./placement.ts";

/** Simulate a learner with independent true ceilings per strand. */
function runMultiStrandSim(ceilings: Record<PlacementStrand, number>) {
  const history: PlacementAnswerRecord[] = [];
  for (let i = 0; i < 24; i++) {
    const probe = nextPlacementProbe(history);
    if (!probe) break;
    const p = ProblemSchema.parse({
      id: `pl_${i}`,
      ...generatePlacementProblem(probe.topicId, probe.difficulty),
    });
    expect(p.topicId).toBe(probe.topicId);
    const correct = probe.rung <= ceilings[probe.strand];
    history.push({
      strand: probe.strand,
      rung: probe.rung,
      topicId: probe.topicId,
      correct,
      skipped: !correct,
    });
  }
  return { history, summary: buildPlacementSummary(history) };
}

describe("Professor Ares multi-strand onboarding placement", () => {
  test("every probe and credit topic across all 4 strands resolves to a valid curated topic", () => {
    for (const spec of Object.values(STRAND_SPECS)) {
      for (const r of spec.rungs) {
        for (const probe of r.probes) {
          expect(topicById(probe.topicId)).toBeDefined();
          const p = ProblemSchema.parse({
            id: `check_${probe.topicId}`,
            ...generatePlacementProblem(probe.topicId, probe.difficulty),
          });
          expect(p.prompt.length).toBeGreaterThan(0);
        }
        for (const cid of r.creditTopicIds) {
          expect(topicById(cid)).toBeDefined();
        }
      }
    }
  });

  test("a Pre-K learner finishes gently in 7..8 visual questions and never sees mult/fractions/clocks", () => {
    const { history, summary } = runMultiStrandSim({
      arithmetic: -1, muldiv: 0, fractions: 0, applied: 0,
    });
    expect(history.length).toBeGreaterThanOrEqual(7);
    expect(history.length).toBeLessThanOrEqual(8);
    expect(history.some((h) => h.strand === "muldiv" || h.strand === "fractions")).toBe(false);
    expect(summary.placedRung).toBe(0);
    expect(summary.gradeBand).toBe("prek");
    expect(summary.masteredTopicIds).toEqual([]);
  });

  test("a K-1 learner who misses Q1 still gets 7..10 visual questions across numbers, shapes, coins, and clocks", () => {
    const { history, summary } = runMultiStrandSim({
      arithmetic: 1, muldiv: 0, fractions: 0, applied: 2,
    });
    expect(history.length).toBeGreaterThanOrEqual(7);
    expect(history.length).toBeLessThanOrEqual(10);
    expect(history.some((h) => h.strand === "muldiv" || h.strand === "fractions")).toBe(false);
    expect(summary.strandLevels).toEqual({
      arithmetic: 1,
      muldiv: 0,
      fractions: 0,
      applied: 2,
    });
    expect(summary.masteredTopicIds).toContain("mt_0XxyaQLRhn"); // Clock Hours
    expect(summary.masteredTopicIds).toContain("mt_cPZwlUk8Nd"); // Coin Counter
  });

  test("a single slip on Question 1 recovers cleanly via Tens & Ones + Number Bonds tiebreaker", () => {
    const ceilings: Record<PlacementStrand, number> = {
      arithmetic: 4, muldiv: 2, fractions: 2, applied: 3,
    };
    const history: PlacementAnswerRecord[] = [];
    for (let i = 0; i < 24; i++) {
      const probe = nextPlacementProbe(history);
      if (!probe) break;
      const correct = i === 0 ? false : probe.rung <= ceilings[probe.strand];
      history.push({
        strand: probe.strand,
        rung: probe.rung,
        topicId: probe.topicId,
        correct,
        skipped: !correct,
      });
    }
    const summary = buildPlacementSummary(history);
    expect(history.length).toBeGreaterThanOrEqual(14);
    expect(summary.strandLevels).toEqual(ceilings);
  });

  test("exhaustive decision-tree check guarantees no path ever exits before 7 questions or exceeds 20", () => {
    let minLen = Infinity;
    let maxLen = 0;
    let leaves = 0;
    const walk = (hist: PlacementAnswerRecord[]) => {
      const next = nextPlacementProbe(hist);
      if (!next) {
        leaves += 1;
        if (hist.length < minLen) minLen = hist.length;
        if (hist.length > maxLen) maxLen = hist.length;
        return;
      }
      for (const correct of [false, true]) {
        walk([
          ...hist,
          { strand: next.strand, rung: next.rung, topicId: next.topicId, correct, skipped: !correct },
        ]);
      }
    };
    walk([]);
    expect(leaves).toBeGreaterThan(1000);
    expect(minLen).toBeGreaterThanOrEqual(7);
    expect(maxLen).toBeLessThanOrEqual(20);
  });

  test("spiky learner (strong arithmetic A4, weak mult/fractions/clocks) is placed independently per strand", () => {
    const { history, summary } = runMultiStrandSim({
      arithmetic: 4, muldiv: 0, fractions: 0, applied: 1,
    });
    expect(history.length).toBeGreaterThanOrEqual(12);
    expect(history.length).toBeLessThanOrEqual(20);
    expect(summary.strandLevels).toEqual({
      arithmetic: 4,
      muldiv: 0,
      fractions: 0,
      applied: 1,
    });
    // Credited arithmetic up to Double Digits + Hundreds & More
    expect(summary.masteredTopicIds).toContain("mt_UQnAFPs83F");
    expect(summary.masteredTopicIds).toContain("mt_aPBzD28_mT");
    // NOT falsely credited multiplication, fractions, or clocks!
    expect(summary.masteredTopicIds).not.toContain("mt_PZ909yPrEC"); // Groups Of
    expect(summary.masteredTopicIds).not.toContain("mt_HhuSDxwDNM"); // Times Tables
    expect(summary.masteredTopicIds).not.toContain("mt_-hTTat0mBR"); // Fair Halves
    expect(summary.masteredTopicIds).not.toContain("mt_0XxyaQLRhn"); // Clock Hours
  });

  test("advanced Grade 4-5 learner probes all 4 strands in 12..20 questions and places accurately", () => {
    const { history, summary } = runMultiStrandSim({
      arithmetic: 6, muldiv: 5, fractions: 4, applied: 5,
    });
    expect(history.length).toBeGreaterThanOrEqual(12);
    expect(history.length).toBeLessThanOrEqual(20);
    const strandsSeen = new Set(history.map((h) => h.strand));
    expect(strandsSeen).toEqual(new Set(["arithmetic", "muldiv", "fractions", "applied"]));
    expect(summary.strandLevels).toEqual({
      arithmetic: 6, muldiv: 5, fractions: 4, applied: 5,
    });
    expect(summary.placedRung).toBe(6);
    expect(summary.gradeBand).toBe("g45");
    expect(summary.masteredTopicIds.length).toBeGreaterThan(60);
  });

  test("mixed results at a rung step down conservatively so lucky guesses do not over-place", () => {
    const mixedRung4: PlacementAnswerRecord[] = [
      { strand: "arithmetic", rung: 2, topicId: "mt__we2TDqnJx", correct: true },
      { strand: "arithmetic", rung: 4, topicId: "mt_UQnAFPs83F", correct: true },
      { strand: "arithmetic", rung: 5, topicId: "mt_ewmuMMPAzP", correct: false },
      { strand: "arithmetic", rung: 4, topicId: "mt_aPBzD28_mT", correct: false },
    ];
    expect(computePlacedRung(mixedRung4)).toBe(3);
  });

  test("forceRung = 0 produces clean Pre-K Seedling summary with zero credited topics", () => {
    const summary = buildPlacementSummary([], 0);
    expect(summary.placedRung).toBe(0);
    expect(summary.gradeBand).toBe("prek");
    expect(summary.masteredTopicIds).toEqual([]);
  });

  test("HTTP placement endpoints seed a brand-new multi-strand profile and never overwrite an existing learner", async () => {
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

    const created = await call("POST", "/monsters/profiles", {
      name: "Nova", cloakColor: "cobalt", gradeBand: "k1", gender: "girl",
    });
    const pid = created.profile.profileId as string;
    expect((await call("GET", `/tutor/placement/status?profileId=${pid}`)).needed).toBe(true);

    const ceilings: Record<PlacementStrand, number> = {
      arithmetic: 4, muldiv: 2, fractions: 1, applied: 3,
    };
    const history: PlacementAnswerRecord[] = [];
    let next = await call("POST", "/tutor/placement/next", { profileId: pid, history });
    while (!next.done) {
      expect(next.strandLabel).toBeTruthy();
      const correct = next.rung <= ceilings[next.strand as PlacementStrand];
      history.push({
        strand: next.strand,
        rung: next.rung,
        topicId: next.problem.topicId,
        correct,
        skipped: !correct,
      });
      next = await call("POST", "/tutor/placement/next", { profileId: pid, history });
    }
    expect(next.summary.strandLevels).toEqual(ceilings);
    expect(history.length).toBeGreaterThanOrEqual(12);

    const done = await call("POST", "/tutor/placement/complete", { profileId: pid, history });
    expect(done.applied).toBe(true);
    expect(done.summary.masteredTopicIds).toContain("mt_HhuSDxwDNM"); // Times Tables (muldiv 2)
    expect(done.summary.masteredTopicIds).not.toContain("mt_wQ89AEXhz3"); // Times Tables II (muldiv 3)
    expect(done.summary.masteredTopicIds).toContain("mt_HNOPGJYiRK"); // Five Min Clock (applied 3)
    expect(done.summary.masteredTopicIds).not.toContain("mt_cFltwUQi-d"); // Fair Fractions (fractions 2)
    expect((await call("GET", `/tutor/placement/status?profileId=${pid}`)).needed).toBe(false);

    const reloaded = await call("GET", `/monsters/state?profileId=${pid}`);
    expect(reloaded.state.storyFlags).toContain("placement_complete");

    const replay = await call("POST", "/tutor/placement/complete", { profileId: pid, history: [], forceRung: 0 });
    expect(replay.applied).toBe(false);
  });

  test("demoting a placement-seeded prerequisite clears unverified descendants without touching earned mastery", async () => {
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

    // Profile A: placement-seeded at rung 3 (Add & Take to 10 + Add & Take to 20 both unverified mastered)
    const profA = await call("POST", "/monsters/profiles", {
      name: "Milo", cloakColor: "sage", gradeBand: "k1", gender: "boy",
    });
    const pidA = profA.profile.profileId as string;
    await call("POST", "/tutor/placement/complete", { profileId: pidA, history: [], forceRung: 3 });

    const beforeA = await call("GET", `/mastery?profileId=${pidA}`);
    const stateOf = (res: { topics: { id: string; state: string }[] }, id: string) =>
      res.topics.find((t) => t.id === id)?.state;
    expect(stateOf(beforeA, "mt__we2TDqnJx")).toBe("mastered"); // Add & Take to 10
    expect(stateOf(beforeA, "mt_m1W6nTQJ2b")).toBe("mastered"); // Add & Take to 20

    // Miss Add & Take to 10 (e.g., on a rescue or review) -> demotes it AND clears unverified Add & Take to 20
    await call("POST", "/tutor/attempt", {
      profileId: pidA,
      problemId: "demote_1",
      skill: "add_within_20",
      topicId: "mt__we2TDqnJx",
      correct: false,
      solveMs: 3000,
      difficulty: 0.5,
    });
    const afterA = await call("GET", `/mastery?profileId=${pidA}`);
    expect(stateOf(afterA, "mt__we2TDqnJx")).toBe("practicing");
    expect(stateOf(afterA, "mt_m1W6nTQJ2b")).toBe("unstarted");

    // Profile B: earned real attempt on Add & Take to 20 -> must NOT be wiped if a lower topic demotes
    const profB = await call("POST", "/monsters/profiles", {
      name: "PaxLike", cloakColor: "crimson", gradeBand: "k1", gender: "boy",
    });
    const pidB = profB.profile.profileId as string;
    await call("POST", "/tutor/placement/complete", { profileId: pidB, history: [], forceRung: 3 });
    await call("POST", "/tutor/attempt", {
      profileId: pidB,
      problemId: "earned_1",
      skill: "add_within_20",
      topicId: "mt_m1W6nTQJ2b",
      correct: true,
      solveMs: 2000,
      difficulty: 0.7,
    });
    await call("POST", "/tutor/attempt", {
      profileId: pidB,
      problemId: "demote_2",
      skill: "add_within_20",
      topicId: "mt__we2TDqnJx",
      correct: false,
      solveMs: 3000,
      difficulty: 0.5,
    });
    const afterB = await call("GET", `/mastery?profileId=${pidB}`);
    expect(stateOf(afterB, "mt_m1W6nTQJ2b")).toBe("mastered");
  });
});
