// server/src/placement.ts — adaptive onboarding placement ("Professor Ares's Field Check").
// Stair-steps a brand-new Explorer across 7 calibrated rungs of the 122-topic graph
// in ~5 to 9 quick questions so pre-readers land on gentle visual counting and older
// kids jump straight into their real frontier without guessing a grade level.
import {
  TOPICS,
  topicById,
  type GradeBand,
  type PlacementAnswerRecord,
  type PlacementSummary,
} from "@institute/shared";
import { effectiveMastered, frontierTopics } from "./graph.ts";
import { problemForTopic, type TopicProblemDraft } from "./topicgen.ts";

export interface PlacementRung {
  rung: number;
  gradeBand: GradeBand;
  rankTitle: string;
  /** Ordered probe topics for this rung (1st is primary, 2nd confirms a second strand). */
  probes: readonly { topicId: string; difficulty: number }[];
  /** Topics credited as mastered when this rung is cleared (transitive hard prereqs
   *  are credited automatically via effectiveMastered!). */
  creditTopicIds: readonly string[];
}

export const PLACEMENT_RUNGS: readonly PlacementRung[] = [
  {
    rung: 0,
    gradeBand: "prek",
    rankTitle: "Seedling Explorer",
    probes: [
      { topicId: "mt_WcfaSfVT33", difficulty: 0.35 }, // Count Them (1-10 objects)
      { topicId: "mt_t9BICauBSI", difficulty: 0.5 },  // Quick Dots (subitising 1-5)
    ],
    creditTopicIds: [],
  },
  {
    rung: 1,
    gradeBand: "k1",
    rankTitle: "Sprout Explorer",
    probes: [
      { topicId: "mt_ghF3Vv6taM", difficulty: 0.55 }, // Add & Take to 5
      { topicId: "mt_M5PPDJStGm", difficulty: 0.45 }, // Counting to 100
    ],
    creditTopicIds: [
      "mt_t9BICauBSI", "mt_WcfaSfVT33", "mt__h7hvT4tEb", "mt_sYpKWbq5ra",
      "mt_yqAL6O5i_v", "mt_OvyoRo47K-", "mt_zuKAX6lcYR", "mt_KJeEeTutJI",
      "mt_WXW0hjNhph", "mt_ghF3Vv6taM", "mt_M5PPDJStGm",
    ],
  },
  {
    rung: 2,
    gradeBand: "k1",
    rankTitle: "Sprout Explorer",
    probes: [
      { topicId: "mt__we2TDqnJx", difficulty: 0.6 }, // Add & Take to 10
      { topicId: "mt_THl9GLxwoL", difficulty: 0.55 }, // Tens & Ones
    ],
    creditTopicIds: [
      "mt__we2TDqnJx", "mt_e8CZ7E5qW7", "mt_THl9GLxwoL", "mt__YRJ23GuIK",
      "mt_dJOKkYMsCv", "mt_nvdpxAJTBG", "mt_kw7xmp68rU", "mt_cPZwlUk8Nd",
    ],
  },
  {
    rung: 3,
    gradeBand: "g23",
    rankTitle: "Trail Ranger",
    probes: [
      { topicId: "mt_m1W6nTQJ2b", difficulty: 0.65 }, // Add & Take to 20
      { topicId: "mt_U0waNfD8PB", difficulty: 0.6 },  // Number Battles (to 99)
    ],
    creditTopicIds: [
      "mt_m1W6nTQJ2b", "mt__t4afSyZRm", "mt_Zx1xZM-RbX", "mt_ezc2m_0dzN",
      "mt_s2mfRBoTal", "mt_I5j1ZWo2cn", "mt_U0waNfD8PB", "mt_aHAM29nidj",
      "mt_OkSJfrmFb_", "mt_PZ909yPrEC", "mt_0XxyaQLRhn", "mt_c29FaCTNsx",
    ],
  },
  {
    rung: 4,
    gradeBand: "g23",
    rankTitle: "Trail Ranger",
    probes: [
      { topicId: "mt_UQnAFPs83F", difficulty: 0.65 }, // Double Digits (2d ± 2d)
      { topicId: "mt_HhuSDxwDNM", difficulty: 0.65 }, // Times Tables (2, 5, 10)
    ],
    creditTopicIds: [
      "mt_AKAtWEwpcj", "mt_glPPG-kTQY", "mt_UQnAFPs83F", "mt_3JgrHY221M",
      "mt_HhuSDxwDNM", "mt_LpSuPgL31x", "mt_0u4KLbvBa1", "mt_aPBzD28_mT",
      "mt_izien3ZX51", "mt_AF2BeFQwfX", "mt_M2v1A9OEuM", "mt_IzQvs7k_sE",
      "mt_sBcRdUfAzV", "mt_VAWV_l7J0D", "mt_-hTTat0mBR",
    ],
  },
  {
    rung: 5,
    gradeBand: "g45",
    rankTitle: "Frontier Champion",
    probes: [
      { topicId: "mt_ewmuMMPAzP", difficulty: 0.6 },  // Big Add to 1000
      { topicId: "mt_wQ89AEXhz3", difficulty: 0.65 }, // Times Tables II (3, 4, 8)
    ],
    creditTopicIds: [
      "mt_cChv2j_-Da", "mt_ewmuMMPAzP", "mt_QaYfeVL-0C", "mt_3XJkeIn6J6",
      "mt_7rJM8eWUfw", "mt_wh3UqnWsa7", "mt_wQ89AEXhz3", "tt_3", "tt_4", "tt_8",
      "mt_2XDGT5tei1", "mt_HNOPGJYiRK", "mt_wE7-Gs9ENL", "mt_Jvvh5P06NV",
      "mt_1VSfm9yiLn", "mt_AQcVRBddko", "mt_gC-6JXAG5S",
    ],
  },
  {
    rung: 6,
    gradeBand: "g45",
    rankTitle: "Master Pathfinder",
    probes: [
      { topicId: "mt_DyGBW3ZHh3", difficulty: 0.6 }, // Written Times (2d × 1d)
      { topicId: "mt_a1FdAsRKOF", difficulty: 0.6 }, // Fraction Sums
    ],
    creditTopicIds: [
      "mt_HFRYjTb-Z5", "mt_XuHmIn2xje", "mt_xZvDCYA5Ae", "mt_DyGBW3ZHh3",
      "mt_cFltwUQi-d", "mt_g3W0mdADVu", "mt_6_O6THdEDK", "mt_IfEgu0X449",
      "mt_a1FdAsRKOF", "mt_oDU_8zMZjp", "mt_GRWwTDZ3wD",
    ],
  },
];

const MAX_QUESTIONS = 8;

type RungStats = { passed: number; failed: number; askedTopics: Set<string> };

function statsByRung(history: readonly PlacementAnswerRecord[]): Map<number, RungStats> {
  const map = new Map<number, RungStats>();
  for (let r = 0; r < PLACEMENT_RUNGS.length; r++) {
    map.set(r, { passed: 0, failed: 0, askedTopics: new Set() });
  }
  for (const h of history) {
    const st = map.get(h.rung);
    if (!st) continue;
    if (h.correct && !h.skipped) st.passed += 1;
    else st.failed += 1;
    st.askedTopics.add(h.topicId);
  }
  return map;
}

/** Decide the next probe { rung, topicId, difficulty } or null when placement has converged. */
export function nextPlacementProbe(
  history: readonly PlacementAnswerRecord[],
): { rung: number; topicId: string; difficulty: number; estimatedTotal: number } | null {
  if (history.length >= MAX_QUESTIONS) return null;

  const stats = statsByRung(history);
  const pickForRung = (rung: number) => {
    const def = PLACEMENT_RUNGS[rung];
    const st = stats.get(rung)!;
    const probe = def.probes.find((p) => !st.askedTopics.has(p.topicId));
    return probe ? { rung, topicId: probe.topicId, difficulty: probe.difficulty } : null;
  };

  // Step 1: Always start at Rung 2 (Add & Take to 10) — friendly middle probe.
  if (history.length === 0) {
    const p = pickForRung(2)!;
    return { ...p, estimatedTotal: 6 };
  }

  // Compute current search bounds [lo, hi]:
  //   lo = highest rung where learner has at least 1 pass and 0 fails (or >=1 pass if confirmed)
  //   hi = lowest rung where learner has failed (cannot place at or above a failed rung unless confirmed)
  const rungResult = (r: number): "pass" | "fail" | "mixed" | "none" => {
    const st = stats.get(r)!;
    if (st.passed === 0 && st.failed === 0) return "none";
    if (st.passed > 0 && st.failed === 0) return "pass";
    if (st.failed > 0 && st.passed === 0) return "fail";
    return "mixed";
  };

  // Track highest cleanly passed rung and lowest failed/mixed rung above it
  const r2 = rungResult(2);

  // Branch A: missed Rung 2 → explore downward (Rung 1 → Rung 0) gently, never push higher!
  if (r2 === "fail") {
    const r1 = rungResult(1);
    if (r1 === "none") {
      const p = pickForRung(1);
      if (p) return { ...p, estimatedTotal: 5 };
    }
    if (r1 === "fail") {
      // Missed both Rung 2 and Rung 1 → check Rung 0 gently, then stop at 3–4 questions!
      const st0 = stats.get(0)!;
      if (st0.passed + st0.failed < 2) {
        const p = pickForRung(0);
        if (p) return { ...p, estimatedTotal: 4 };
      }
      return null;
    }
    // Passed Rung 1 (or mixed) → confirm Rung 1 with its second probe, then finish cleanly!
    const st1 = stats.get(1)!;
    if (st1.passed + st1.failed < 2) {
      const p = pickForRung(1);
      if (p) return { ...p, estimatedTotal: 4 };
    }
    return null;
  }

  // Branch B: passed Rung 2 → jump up to Rung 4!
  const r4 = rungResult(4);
  if (r4 === "none") {
    const p = pickForRung(4);
    if (p) return { ...p, estimatedTotal: 6 };
  }

  // Sub-branch B1: missed Rung 4 → test Rung 3 to pinpoint between 2 and 4!
  if (r4 === "fail") {
    const r3 = rungResult(3);
    if (r3 === "none") {
      const p = pickForRung(3);
      if (p) return { ...p, estimatedTotal: 6 };
    }
    if (r3 === "pass") {
      // Passed Rung 3 → confirm with 2nd Rung 3 probe
      const p = pickForRung(3);
      if (p) return { ...p, estimatedTotal: 5 };
      return null;
    }
    // Missed Rung 3 too → confirm Rung 2 with its 2nd probe (Tens & Ones)
    const p = pickForRung(2);
    if (p) return { ...p, estimatedTotal: 5 };
    return null;
  }

  // Sub-branch B2: passed Rung 4 → jump up to Rung 5!
  const r5 = rungResult(5);
  if (r5 === "none") {
    const p = pickForRung(5);
    if (p) return { ...p, estimatedTotal: 7 };
  }

  if (r5 === "fail") {
    // Confirm Rung 4 with its 2nd probe (Times Tables)
    const p = pickForRung(4);
    if (p) return { ...p, estimatedTotal: 6 };
    return null;
  }

  // Sub-branch B3: passed Rung 5 → probe Rung 6!
  const r6 = rungResult(6);
  if (r6 === "none") {
    const p = pickForRung(6);
    if (p) return { ...p, estimatedTotal: 7 };
  }
  if (r6 === "pass") {
    // Confirm Rung 6 with its 2nd probe (Fraction Sums)
    const p = pickForRung(6);
    if (p) return { ...p, estimatedTotal: 7 };
    return null;
  }
  if (r6 === "fail" || r6 === "mixed") {
    // Confirm Rung 5 with its 2nd probe (Times Tables II)
    const p = pickForRung(5);
    if (p) return { ...p, estimatedTotal: 7 };
    return null;
  }

  // Fallback confirmation on highest passed rung if we still have room
  for (let r = 6; r >= 1; r--) {
    if (rungResult(r) === "pass") {
      const p = pickForRung(r);
      if (p) return { ...p, estimatedTotal: history.length + 1 };
      break;
    }
  }
  return null;
}

/** Determine the final placed rung (0..6) from the full answer history.
 *  Conservative: never over-places on a single lucky guess when a confirmation fails. */
export function computePlacedRung(
  history: readonly PlacementAnswerRecord[],
  forceRung?: number,
): number {
  if (forceRung !== undefined) {
    return Math.max(0, Math.min(PLACEMENT_RUNGS.length - 1, Math.round(forceRung)));
  }
  if (history.length === 0) return 0;

  const stats = statsByRung(history);
  // A rung is "cleared" if:
  //  - 2 passes and 0 fails, OR
  //  - 1 pass and 0 fails AND a higher rung was also passed (implied by stair-step), OR
  //  - 1 pass and 0 fails as the only probe taken at that rung and no lower rung failed
  for (let r = PLACEMENT_RUNGS.length - 1; r >= 1; r--) {
    const st = stats.get(r)!;
    if (st.passed >= 2 && st.failed === 0) return r;
    if (st.passed >= 1 && st.failed === 0) {
      // Check whether any lower rung was explicitly failed
      let lowerFailed = false;
      for (let low = 1; low < r; low++) {
        if (stats.get(low)!.failed > 0 && stats.get(low)!.passed === 0) lowerFailed = true;
      }
      if (!lowerFailed) return r;
    }
    // If mixed (1 pass, 1 fail) at rung r, drop to r - 1 so they get solid practice here
    if (st.passed >= 1 && st.failed >= 1) {
      return Math.max(0, r - 1);
    }
  }
  return 0;
}

/** Build the complete placement summary: credited mastered topics, inferred gradeBand,
 *  rank title, and preview of the top newly-unlocked frontier topics. */
export function buildPlacementSummary(
  history: readonly PlacementAnswerRecord[],
  forceRung?: number,
): PlacementSummary {
  const placedRung = computePlacedRung(history, forceRung);
  const def = PLACEMENT_RUNGS[placedRung]!;

  const direct = new Set<string>();
  for (let r = 1; r <= placedRung; r++) {
    for (const id of PLACEMENT_RUNGS[r]!.creditTopicIds) {
      if (topicById(id)) direct.add(id);
    }
  }
  // Include transitive hard prereqs so DB and UI stay completely consistent
  const allMastered = effectiveMastered(TOPICS, direct);
  const masteredTopicIds = [...allMastered];

  const frontier = frontierTopics(TOPICS, allMastered)
    .sort((a, b) => a.ageRange[0] - b.ageRange[0] || a.kidLabel.localeCompare(b.kidLabel));
  const unlockedPreviewLabels = frontier.slice(0, 6).map((t) => t.kidLabel);

  return {
    placedRung,
    gradeBand: def.gradeBand,
    rankTitle: def.rankTitle,
    masteredTopicIds,
    unlockedPreviewLabels,
  };
}

/** Synthesize one placement problem (never costumed, deterministic & clean). */
export function generatePlacementProblem(topicId: string, difficulty: number): TopicProblemDraft {
  const topic = topicById(topicId);
  if (!topic) throw new Error(`Unknown placement topic: ${topicId}`);
  return problemForTopic(topic, difficulty);
}
