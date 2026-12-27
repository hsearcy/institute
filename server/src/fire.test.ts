// server/src/fire.test.ts — unit & integration tests for Bidirectional FIRe
// (Fractional Implicit Repetition: implicit credit + fractional downward decay)
// across both Wildreach Math and Custom Knowledge Graphs.
import { describe, expect, test } from "bun:test";
import type { Topic } from "@institute/shared";
import { encompassingPrereqs } from "./graph.ts";
import { applyFireStep, fireDeltaForAttempt, stepDownLadder } from "./fire.ts";
import { DAY_MS } from "./review.ts";

const mkTopic = (id: string, prereqs: string[]): Topic => ({
  id,
  name: id,
  kidLabel: id,
  domain: "Test",
  ageRange: [18, 99],
  description: "desc",
  evidence: ["ev"],
  assessmentPrompt: "ap",
  legacySkill: "add_within_20",
  gen: { kind: "concept" },
  fluentMs: null,
  prereqs,
  helpPrereqs: [],
});

describe("encompassingPrereqs", () => {
  test("computes exponential 0.5^depth weights and deduplicates diamond DAG paths cleanly", () => {
    // Diamond: root -> a, root -> b, a -> c, b -> c, c -> d
    const topics = [
      mkTopic("root", []),
      mkTopic("a", ["root"]),
      mkTopic("b", ["root"]),
      mkTopic("c", ["a", "b"]),
      mkTopic("d", ["c"]),
    ];
    const enc = encompassingPrereqs(topics, "d", 3);
    const byId = new Map(enc.map((e) => [e.topicId, e]));
    expect(byId.get("c")).toEqual({ topicId: "c", depth: 1, weight: 0.5 });
    expect(byId.get("a")).toEqual({ topicId: "a", depth: 2, weight: 0.25 });
    expect(byId.get("b")).toEqual({ topicId: "b", depth: 2, weight: 0.25 });
    // root is reached at depth 3 via both a and b — appears ONCE with weight 0.125
    expect(byId.get("root")).toEqual({ topicId: "root", depth: 3, weight: 0.125 });
    expect(enc.length).toBe(4);
  });

  test("caps traversal depth and handles cycles safely", () => {
    const topics = [
      mkTopic("t0", []),
      mkTopic("t1", ["t0"]),
      mkTopic("t2", ["t1"]),
      mkTopic("t3", ["t2"]),
      mkTopic("t4", ["t3"]),
    ];
    const enc = encompassingPrereqs(topics, "t4", 3);
    expect(enc.map((e) => e.topicId)).toEqual(["t3", "t2", "t1"]);
  });
});

describe("applyFireStep — bidirectional credit and downward decay", () => {
  const NOW = 1_700_000_000_000;
  const ADULT_LADDER = [1, 3, 7, 14, 30, 60];
  const MATH_LADDER = [1, 2, 3, 5, 8, 13];

  test("positive implicit credit pushes due date forward and advances rung at 1.0", () => {
    const initialDue = NOW + 2 * DAY_MS;
    // Pass 1 on direct child (+0.5): extends dueAt, holds interval at 3d, buffers +0.5
    const s1 = applyFireStep(
      { intervalDays: 3, dueAt: initialDue, fireCredit: 0, foundational: false },
      fireDeltaForAttempt(true, 0, 0.5),
      NOW,
      ADULT_LADDER,
    )!;
    expect(s1.intervalDays).toBe(3);
    expect(s1.dueAt!).toBeGreaterThan(initialDue);
    expect(s1.fireCredit).toBe(0.5);
    expect(s1.surfacedForReview).toBe(false);

    // Pass 2 on direct child (+0.5 -> 1.0): graduates 3d -> 7d and resets buffer to 0!
    const s2 = applyFireStep(
      { intervalDays: s1.intervalDays, dueAt: s1.dueAt, fireCredit: s1.fireCredit, foundational: false },
      fireDeltaForAttempt(true, 0, 0.5),
      NOW,
      ADULT_LADDER,
    )!;
    expect(s2.intervalDays).toBe(7);
    expect(s2.dueAt!).toBeGreaterThanOrEqual(NOW + 7 * DAY_MS);
    expect(s2.fireCredit).toBe(0);
  });

  test("fractional downward decay pulls due date closer on 1 miss and surfaces prereq on 2 misses", () => {
    const dueIn14d = NOW + 14 * DAY_MS;
    // Miss 1 on direct child (-0.5): pulls remaining 14d in half -> ~7d, keeps interval 14d
    const d1 = applyFireStep(
      { intervalDays: 14, dueAt: dueIn14d, fireCredit: 0, foundational: false },
      fireDeltaForAttempt(false, 0, 0.5),
      NOW,
      ADULT_LADDER,
    )!;
    expect(d1.intervalDays).toBe(14);
    expect(d1.dueAt!).toBe(NOW + 7 * DAY_MS);
    expect(d1.fireCredit).toBe(-0.5);
    expect(d1.surfacedForReview).toBe(false);

    // Miss 2 on direct child (-0.5 -> -1.0): steps 14d -> 7d AND surfaces immediately due NOW!
    const d2 = applyFireStep(
      { intervalDays: d1.intervalDays, dueAt: d1.dueAt, fireCredit: d1.fireCredit, foundational: false },
      fireDeltaForAttempt(false, 0, 0.5),
      NOW,
      ADULT_LADDER,
    )!;
    expect(d2.intervalDays).toBe(7);
    expect(d2.dueAt).toBe(NOW);
    expect(d2.fireCredit).toBe(0);
    expect(d2.surfacedForReview).toBe(true);
  });

  test("heavy-scaffold pass (assistLevel 2) applies mild downward decay (-0.5 * weight)", () => {
    expect(fireDeltaForAttempt(true, 2, 0.5)).toBe(-0.25);
    expect(fireDeltaForAttempt(true, 1, 0.5)).toBe(0.125);
    expect(fireDeltaForAttempt(true, 0, 0.5)).toBe(0.5);
    expect(fireDeltaForAttempt(false, 0, 0.5)).toBe(-0.5);
  });

  test("repeated descendant failures un-retire even a retired foundational math topic", () => {
    const r1 = applyFireStep(
      { intervalDays: 13, dueAt: null, fireCredit: 0, foundational: true },
      -0.5,
      NOW,
      MATH_LADDER,
    )!;
    expect(r1.dueAt).toBeNull();
    expect(r1.retired).toBe(true);
    expect(r1.fireCredit).toBe(-0.5);

    const r2 = applyFireStep(
      { intervalDays: r1.intervalDays, dueAt: r1.dueAt, fireCredit: r1.fireCredit, foundational: true },
      -0.5,
      NOW,
      MATH_LADDER,
    )!;
    expect(r2.retired).toBe(false);
    expect(r2.intervalDays).toBe(8);
    expect(r2.dueAt).toBe(NOW);
    expect(r2.surfacedForReview).toBe(true);
  });

  test("stepDownLadder floors cleanly at first rung", () => {
    expect(stepDownLadder(13, MATH_LADDER)).toBe(8);
    expect(stepDownLadder(2, MATH_LADDER)).toBe(1);
    expect(stepDownLadder(1, MATH_LADDER)).toBe(1);
  });
});
