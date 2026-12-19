// server/src/curriculum-regression.test.ts — end-to-end invariants for the
// 122-topic Wildreach curriculum expansion:
//  1. Young beginners (prek / k1) start ONLY on gentle visual foundations.
//  2. Advanced learners (Pax's dense backlog) get automatic transitive mastery
//     for new foundations beneath already-mastered topics — zero regression.
//  3. Every input mode (numeric signed/decimal/large, choice, fraction, time)
//     and every visual manipulative kind is reachable and grades deterministically.
import { describe, expect, test } from "bun:test";
import {
  TOPICS,
  topicById,
  checkProblemAnswer,
  formatCorrectAnswer,
  ProblemSchema,
  type ProblemVisual,
} from "@institute/shared";
import { effectiveMastered, frontierTopics, unlockedTopics } from "./graph.ts";
import { selectNext, type MasteryLite } from "./select.ts";
import { problemForTopic } from "./topicgen.ts";

describe("122-topic curriculum expansion invariants", () => {
  test("brand-new beginner unlocks only the 5 gentle visual Day-1 roots", () => {
    const roots = unlockedTopics(TOPICS, new Set());
    expect(roots.map((t) => t.id).sort()).toEqual([
      "mt_KJeEeTutJI", // 2D Shapes
      "mt_WXW0hjNhph", // Shape Patterns
      "mt_WcfaSfVT33", // Count Them (1-to-1 counting)
      "mt__h7hvT4tEb", // More or Fewer (comparing groups)
      "mt_t9BICauBSI", // Quick Dots (subitising to 5)
    ]);
    // Every Day-1 root must render a visual manipulative OR visual icon choices so a 4-year-old never faces raw text
    for (const root of roots) {
      const p = ProblemSchema.parse({ id: `test_${root.id}`, ...problemForTopic(root, 0.25) });
      const hasVisualChoices =
        p.input?.kind === "choice" && p.input.options.every((o) => Boolean(o.icon));
      expect(Boolean(p.visual) || hasVisualChoices).toBe(true);
    }
  });

  test("Pax's mastered topics transitively credit every new early-years foundation beneath them", () => {
    const paxMastered = new Set([
      "mt_M5PPDJStGm", "mt_ghF3Vv6taM", "mt_e8CZ7E5qW7", "mt__we2TDqnJx",
      "mt_m1W6nTQJ2b", "mt__t4afSyZRm", "mt_Zx1xZM-RbX", "mt_ezc2m_0dzN",
      "mt_nvdpxAJTBG", "mt_kw7xmp68rU", "mt_THl9GLxwoL", "mt_I5j1ZWo2cn",
      "mt_PZ909yPrEC", "mt_LpSuPgL31x", "mt_s2mfRBoTal", "mt_AKAtWEwpcj",
      "mt_glPPG-kTQY", "mt_UQnAFPs83F", "mt_3JgrHY221M", "mt__YRJ23GuIK",
      "mt_aHAM29nidj", "mt_OkSJfrmFb_", "mt_IzQvs7k_sE", "mt_M2v1A9OEuM",
      "mt_0u4KLbvBa1", "mt_U0waNfD8PB", "mt_aPBzD28_mT", "mt_izien3ZX51",
      "mt_cPZwlUk8Nd", "mt_AF2BeFQwfX", "mt_QaYfeVL-0C",
    ]);
    const eff = effectiveMastered(TOPICS, paxMastered);
    const earlyFoundations = [
      "mt_t9BICauBSI", // Quick Dots
      "mt_WcfaSfVT33", // Count Them
      "mt__h7hvT4tEb", // More or Fewer
      "mt_sYpKWbq5ra", // One More
      "mt_yqAL6O5i_v", // Count to 20
      "mt_BK5xwkrD5C", // Parts of Ten
      "mt_7XcCG43ZZW", // Ten Pairs
      "mt_OvyoRo47K-", // Put Together
      "mt_zuKAX6lcYR", // Take Away
      "mt_dJOKkYMsCv", // Order to 20
      "mt_xmmgAzxe5j", // Teen Builders
      "mt_r0VXbfAmsH", // Make a Ten
      "mt_8gy7uxRlF6", // Ten Tens
    ];
    for (const id of earlyFoundations) {
      expect(eff.has(id)).toBe(true);
    }
    const frontierIds = new Set(frontierTopics(TOPICS, paxMastered).map((t) => t.id));
    for (const id of earlyFoundations) {
      expect(frontierIds.has(id)).toBe(false);
    }
    // Verify selectNext never serves any early arithmetic foundation to Pax
    const mastery: MasteryLite[] = [...paxMastered].map((topicId) => ({
      topicId, state: "mastered", lastDifficulty: 0.85, attempts: 12,
      reviewDueAt: Date.now() + 9e9, reviewIntervalDays: 8,
    }));
    const sel = selectNext({
      topics: TOPICS, now: Date.now(), currentTopicId: null,
      mastery, recentTopicIds: [], lastWasReview: false,
    });
    expect(earlyFoundations).not.toContain(sel.topic.id);
  });

  test("all 12 visual kinds and all 4 input modes are exercised across the 122 topics", () => {
    const visualKinds = new Set<ProblemVisual["kind"]>();
    const inputKinds = new Set<string>();
    let sawOver999 = false;
    let sawNegative = false;
    let sawDecimal = false;

    for (const t of TOPICS) {
      for (const d of [0.1, 0.35, 0.65, 0.95]) {
        const p = ProblemSchema.parse({ id: `test_${t.id}_${d}`, ...problemForTopic(t, d) });
        if (p.visual) visualKinds.add(p.visual.kind);
        if (p.helpVisual) visualKinds.add(p.helpVisual.kind);
        inputKinds.add(p.input?.kind ?? "numeric");
        if (p.answer > 999) sawOver999 = true;
        if (p.answer < 0) sawNegative = true;
        if (!Number.isInteger(p.answer) && (p.input?.kind === "numeric" && p.input.allowDecimal)) sawDecimal = true;
      }
    }

    expect(visualKinds.has("fact_ladder")).toBe(true);
    expect(visualKinds.has("dot_count")).toBe(true);
    expect(visualKinds.has("ten_frame")).toBe(true);
    expect(visualKinds.has("group_ops")).toBe(true);
    expect(visualKinds.has("base_ten")).toBe(true);
    expect(visualKinds.has("coins")).toBe(true);
    expect(visualKinds.has("array_grid")).toBe(true);
    expect(visualKinds.has("number_line")).toBe(true);
    expect(visualKinds.has("fraction_model")).toBe(true);
    expect(visualKinds.has("clock_face")).toBe(true);
    expect(visualKinds.has("data_chart")).toBe(true);
    expect(visualKinds.has("geometry_figure")).toBe(true);

    expect(inputKinds).toEqual(new Set(["numeric", "choice", "fraction", "time"]));
    expect(sawOver999).toBe(true);
    expect(sawNegative).toBe(true);
    expect(sawDecimal).toBe(true);
  });

  test("checkProblemAnswer grades signed, decimal, choice, fraction, and time inputs accurately", () => {
    const neg = { answer: -4, input: { kind: "numeric" as const, allowNegative: true } };
    expect(checkProblemAnswer(neg, "-4")).toBe(true);
    expect(checkProblemAnswer(neg, "−4")).toBe(true);
    expect(checkProblemAnswer(neg, "4")).toBe(false);

    const dec = { answer: 0.25, input: { kind: "numeric" as const, allowDecimal: true } };
    expect(checkProblemAnswer(dec, "0.25")).toBe(true);
    expect(checkProblemAnswer(dec, ".25")).toBe(true);
    expect(checkProblemAnswer(dec, "0.250")).toBe(true);
    expect(checkProblemAnswer(dec, "0.5")).toBe(false);

    const frac = {
      answer: 0.5, answerText: "2/4",
      input: { kind: "fraction" as const, numerator: 2, denominator: 4, acceptEquivalent: true },
    };
    expect(checkProblemAnswer(frac, "2/4")).toBe(true);
    expect(checkProblemAnswer(frac, "1/2")).toBe(true);
    expect(checkProblemAnswer(frac, "3/6")).toBe(true);
    expect(checkProblemAnswer(frac, "2/5")).toBe(false);
    expect(checkProblemAnswer(frac, "1/0")).toBe(false);
    expect(formatCorrectAnswer(frac)).toBe("2/4");

    const clock = {
      answer: 245, answerText: "2:45",
      input: { kind: "time" as const, hour: 2, minute: 45 },
    };
    expect(checkProblemAnswer(clock, "2:45")).toBe(true);
    expect(checkProblemAnswer(clock, "14:45")).toBe(true);
    expect(checkProblemAnswer(clock, "2:40")).toBe(false);
    expect(formatCorrectAnswer(clock)).toBe("2:45");

    const choice = {
      answer: 8,
      input: {
        kind: "choice" as const,
        options: [{ value: "5", label: "5" }, { value: "8", label: "8" }],
        correctValue: "8",
      },
    };
    expect(checkProblemAnswer(choice, "8")).toBe(true);
    expect(checkProblemAnswer(choice, "5")).toBe(false);
    expect(formatCorrectAnswer(choice)).toBe("8");
  });

  test("every curated topic is reachable from the 5 Day-1 roots", () => {
    const mastered = new Set<string>();
    while (true) {
      const frontier = frontierTopics(TOPICS, mastered);
      if (frontier.length === 0) break;
      for (const t of frontier) mastered.add(t.id);
    }
    expect(mastered.size).toBe(TOPICS.length);
    // Double check Round & Add is now properly in Addition & Subtraction
    expect(topicById("mt_3XJkeIn6J6")?.domain).toBe("Addition & Subtraction");
  });
});
