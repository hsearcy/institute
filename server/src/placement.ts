// server/src/placement.ts — granular multi-strand adaptive onboarding placement
// ("Professor Ares's Field Check").
//
// Probes 4 independent strands so a learner with spiky skills (e.g. strong in
// addition/subtraction, brand new to multiplication or clocks) gets placed
// accurately in EACH domain instead of lumped into one coarse grade bucket:
//   1. arithmetic  — Counting, Place Value, Addition & Subtraction (rungs 0..6)
//   2. muldiv      — Multiplication & Division (rungs 1..5, probed if arithmetic >= 2)
//   3. fractions   — Fractions & Decimals (rungs 1..4, probed if arithmetic >= 3)
//   4. applied     — Shapes, Money, Clocks, Charts & Measurement (rungs 1..5)
//
// Question budget scales gently with level:
//   - Pre-K / Early K (arithmetic 0..1): ~7 to 9 gentle visual questions
//   - Grades 1..2     (arithmetic 2..3): ~10 to 16 questions
//   - Grades 3..5     (arithmetic 4..6): ~13 to 20 questions
import {
  TOPICS,
  topicById,
  type GradeBand,
  type PlacementAnswerRecord,
  type PlacementStrand,
  type PlacementSummary,
} from "@institute/shared";
import { effectiveMastered, frontierTopics } from "./graph.ts";
import { problemForTopic, type TopicProblemDraft } from "./topicgen.ts";

export interface StrandRung {
  rung: number;
  probes: readonly { topicId: string; difficulty: number }[];
  /** Topics credited in THIS strand when this rung is cleared (hard prereqs are
   *  transitively credited via effectiveMastered). */
  creditTopicIds: readonly string[];
}

export interface StrandSpec {
  id: PlacementStrand;
  label: string;
  startRung: number;
  rungs: readonly StrandRung[];
}

export const STRAND_SPECS: Record<PlacementStrand, StrandSpec> = {
  arithmetic: {
    id: "arithmetic",
    label: "Numbers & Sums",
    startRung: 2,
    rungs: [
      {
        rung: 0,
        probes: [
          { topicId: "mt_WcfaSfVT33", difficulty: 0.35 }, // Count Them (1-10)
          { topicId: "mt_t9BICauBSI", difficulty: 0.5 },  // Quick Dots (subitising 1-5)
          { topicId: "mt__h7hvT4tEb", difficulty: 0.45 }, // More or Fewer (visual compare)
        ],
        creditTopicIds: [],
      },
      {
        rung: 1,
        probes: [
          { topicId: "mt_ghF3Vv6taM", difficulty: 0.55 }, // Add & Take to 5
          { topicId: "mt_M5PPDJStGm", difficulty: 0.45 }, // Counting to 100
        ],
        creditTopicIds: [
          "mt_t9BICauBSI", "mt_WcfaSfVT33", "mt__h7hvT4tEb", "mt_sYpKWbq5ra",
          "mt_yqAL6O5i_v", "mt_OvyoRo47K-", "mt_zuKAX6lcYR",
          "mt_ghF3Vv6taM", "mt_M5PPDJStGm",
        ],
      },
      {
        rung: 2,
        probes: [
          { topicId: "mt__we2TDqnJx", difficulty: 0.6 },  // Add & Take to 10
          { topicId: "mt_THl9GLxwoL", difficulty: 0.55 }, // Tens & Ones
          { topicId: "mt_e8CZ7E5qW7", difficulty: 0.55 }, // Number Bonds (tiebreaker on Q1 slip)
        ],
        creditTopicIds: [
          "mt__we2TDqnJx", "mt_e8CZ7E5qW7", "mt_THl9GLxwoL", "mt__YRJ23GuIK",
          "mt_dJOKkYMsCv", "mt_nvdpxAJTBG", "mt_kw7xmp68rU",
        ],
      },
      {
        rung: 3,
        probes: [
          { topicId: "mt_m1W6nTQJ2b", difficulty: 0.65 }, // Add & Take to 20
          { topicId: "mt_U0waNfD8PB", difficulty: 0.6 },  // Number Battles (to 99)
        ],
        creditTopicIds: [
          "mt_m1W6nTQJ2b", "mt__t4afSyZRm", "mt_Zx1xZM-RbX", "mt_ezc2m_0dzN",
          "mt_s2mfRBoTal", "mt_I5j1ZWo2cn", "mt_U0waNfD8PB", "mt_aHAM29nidj",
          "mt_OkSJfrmFb_", "mt_VAWV_l7J0D",
        ],
      },
      {
        rung: 4,
        probes: [
          { topicId: "mt_UQnAFPs83F", difficulty: 0.65 }, // Double Digits (2d ± 2d)
          { topicId: "mt_aPBzD28_mT", difficulty: 0.6 },  // Hundreds & More
        ],
        creditTopicIds: [
          "mt_AKAtWEwpcj", "mt_glPPG-kTQY", "mt_UQnAFPs83F", "mt_3JgrHY221M",
          "mt_aPBzD28_mT", "mt_izien3ZX51", "mt_M2v1A9OEuM", "mt_IzQvs7k_sE",
          "mt_Bt-iORUzdO",
        ],
      },
      {
        rung: 5,
        probes: [
          { topicId: "mt_ewmuMMPAzP", difficulty: 0.6 },  // Big Add to 1000
          { topicId: "mt_QaYfeVL-0C", difficulty: 0.6 },  // Rounding Ranger
        ],
        creditTopicIds: [
          "mt_cChv2j_-Da", "mt_ewmuMMPAzP", "mt_HFRYjTb-Z5", "mt_QaYfeVL-0C",
          "mt_3XJkeIn6J6", "mt_7rJM8eWUfw", "mt_AQcVRBddko", "mt_oDU_8zMZjp",
          "mt_XuHmIn2xje",
        ],
      },
      {
        rung: 6,
        probes: [
          { topicId: "mt_mpS-JK_p_m", difficulty: 0.55 }, // 4 Digit Math
          { topicId: "mt_vXRzMbiPff", difficulty: 0.55 }, // Below Zero (negatives)
        ],
        creditTopicIds: [
          "mt_mpS-JK_p_m", "mt_9XVFje6Tyr", "mt_NLSfvB9vUl", "mt_vXRzMbiPff",
          "mt_TiQbi027PE", "mt_SrrsLiJkr3",
        ],
      },
    ],
  },

  muldiv: {
    id: "muldiv",
    label: "Times & Sharing",
    startRung: 2,
    rungs: [
      {
        rung: 1,
        probes: [
          { topicId: "mt_PZ909yPrEC", difficulty: 0.5 }, // Groups Of (2, 5, 10)
          { topicId: "mt_LpSuPgL31x", difficulty: 0.5 }, // Fair Shares (division)
        ],
        creditTopicIds: ["mt_PZ909yPrEC", "mt_LpSuPgL31x", "mt_0u4KLbvBa1", "mt_GRWwTDZ3wD"],
      },
      {
        rung: 2,
        probes: [
          { topicId: "mt_HhuSDxwDNM", difficulty: 0.6 }, // Times Tables (2, 5, 10)
          { topicId: "mt_wh3UqnWsa7", difficulty: 0.6 }, // Groups Galore (2,3,4,5,10)
        ],
        creditTopicIds: ["mt_HhuSDxwDNM", "mt_wh3UqnWsa7", "mt_g3W0mdADVu"],
      },
      {
        rung: 3,
        probes: [
          { topicId: "mt_wQ89AEXhz3", difficulty: 0.65 }, // Times Tables II (3, 4, 8)
          { topicId: "mt_xZvDCYA5Ae", difficulty: 0.6 },  // Missing Factor
        ],
        creditTopicIds: ["tt_3", "tt_4", "tt_8", "mt_wQ89AEXhz3", "mt_xZvDCYA5Ae"],
      },
      {
        rung: 4,
        probes: [
          { topicId: "mt_K5jM7vlVhA", difficulty: 0.6 }, // Times Tables Master (to 12×12)
          { topicId: "mt_DyGBW3ZHh3", difficulty: 0.6 }, // Written Times (2d×1d)
        ],
        creditTopicIds: [
          "tt_6", "tt_7", "tt_9", "tt_11", "tt_12",
          "mt_K5jM7vlVhA", "mt_DyGBW3ZHh3", "mt_pjfmCMMPjO",
        ],
      },
      {
        rung: 5,
        probes: [
          { topicId: "mt_q9EaJc2FP8", difficulty: 0.5 }, // Long Multiply (2d×2d)
          { topicId: "mt_MCu_SNg_OW", difficulty: 0.5 }, // Short Division
        ],
        creditTopicIds: ["mt_18fK9sQdIz", "mt_q9EaJc2FP8", "mt_MCu_SNg_OW", "mt_p-nbe0w_lf"],
      },
    ],
  },

  fractions: {
    id: "fractions",
    label: "Fractions & Decimals",
    startRung: 2,
    rungs: [
      {
        rung: 1,
        probes: [
          { topicId: "mt_-hTTat0mBR", difficulty: 0.5 }, // Fair Halves
          { topicId: "mt_gC-6JXAG5S", difficulty: 0.5 }, // Halves & Eighths
        ],
        creditTopicIds: ["mt_-hTTat0mBR", "mt_gC-6JXAG5S"],
      },
      {
        rung: 2,
        probes: [
          { topicId: "mt_cFltwUQi-d", difficulty: 0.6 }, // Fair Fractions (1/4 of 20)
          { topicId: "mt_IfEgu0X449", difficulty: 0.6 }, // Fraction Battles
        ],
        creditTopicIds: ["mt_cFltwUQi-d", "mt_IfEgu0X449"],
      },
      {
        rung: 3,
        probes: [
          { topicId: "mt_a1FdAsRKOF", difficulty: 0.6 }, // Fraction Sums
          { topicId: "mt_Ep7TDFuYUa", difficulty: 0.6 }, // Twin Fractions
        ],
        creditTopicIds: ["mt_a1FdAsRKOF", "mt_Ep7TDFuYUa", "mt_3y7xKP9MjU"],
      },
      {
        rung: 4,
        probes: [
          { topicId: "mt_TqDq6jyOmL", difficulty: 0.6 }, // Tenths Decimals
          { topicId: "mt_DRlbMok2lT", difficulty: 0.6 }, // Quarter Decimals
        ],
        creditTopicIds: ["mt_TqDq6jyOmL", "mt_DRlbMok2lT", "mt_Fl7b8q9pI1"],
      },
    ],
  },

  applied: {
    id: "applied",
    label: "Clocks, Shapes & Charts",
    startRung: 2,
    rungs: [
      {
        rung: 1,
        probes: [
          { topicId: "mt_KJeEeTutJI", difficulty: 0.45 }, // 2D Shapes
          { topicId: "mt_WXW0hjNhph", difficulty: 0.45 }, // Shape Patterns
        ],
        creditTopicIds: ["mt_KJeEeTutJI", "mt_WXW0hjNhph"],
      },
      {
        rung: 2,
        probes: [
          { topicId: "mt_cPZwlUk8Nd", difficulty: 0.55 }, // Coin Counter
          { topicId: "mt_0XxyaQLRhn", difficulty: 0.55 }, // Clock Hours
          { topicId: "mt_c29FaCTNsx", difficulty: 0.5 },  // Tally Charts
        ],
        creditTopicIds: ["mt_cPZwlUk8Nd", "mt_0XxyaQLRhn", "mt_c29FaCTNsx", "mt_sBcRdUfAzV"],
      },
      {
        rung: 3,
        probes: [
          { topicId: "mt_HNOPGJYiRK", difficulty: 0.55 }, // Five Min Clock
          { topicId: "mt_1VSfm9yiLn", difficulty: 0.55 }, // Bar Charts
        ],
        creditTopicIds: ["mt_AF2BeFQwfX", "mt_2XDGT5tei1", "mt_HNOPGJYiRK", "mt_1VSfm9yiLn", "mt_W3VOAuFwVw"],
      },
      {
        rung: 4,
        probes: [
          { topicId: "mt_wE7-Gs9ENL", difficulty: 0.6 },  // Fence Fixer (perimeter)
          { topicId: "mt_6_O6THdEDK", difficulty: 0.6 },  // Giving Change
        ],
        creditTopicIds: ["mt_wE7-Gs9ENL", "mt_Jvvh5P06NV", "mt_6_O6THdEDK", "mt_Mnodea7mG_", "mt_iFFKZd-Vgv"],
      },
      {
        rung: 5,
        probes: [
          { topicId: "mt_UNzojLkNdm", difficulty: 0.55 }, // Exact Clock
          { topicId: "mt_h0CVtqI2xo", difficulty: 0.55 }, // Angle Hunter
        ],
        creditTopicIds: ["mt_UNzojLkNdm", "mt_h0CVtqI2xo", "mt_r8XnXwRA6g", "mt_d8al9JcajP"],
      },
    ],
  },
};

/** Legacy compatibility export (maps 0..6 overall ranks & arithmetic spine). */
export const PLACEMENT_RUNGS = STRAND_SPECS.arithmetic.rungs;

const MAX_TOTAL_QUESTIONS = 20;

const RANK_BY_LEVEL: readonly { gradeBand: GradeBand; rankTitle: string }[] = [
  { gradeBand: "prek", rankTitle: "Seedling Explorer" },
  { gradeBand: "k1", rankTitle: "Sprout Explorer" },
  { gradeBand: "k1", rankTitle: "Sprout Explorer" },
  { gradeBand: "g23", rankTitle: "Trail Ranger" },
  { gradeBand: "g23", rankTitle: "Trail Ranger" },
  { gradeBand: "g45", rankTitle: "Frontier Champion" },
  { gradeBand: "g45", rankTitle: "Master Pathfinder" },
];

type RungStats = { passed: number; failed: number; askedTopics: Set<string> };

function inferStrand(rec: PlacementAnswerRecord): PlacementStrand {
  if (rec.strand) return rec.strand;
  for (const spec of Object.values(STRAND_SPECS)) {
    for (const r of spec.rungs) {
      if (r.probes.some((p) => p.topicId === rec.topicId)) return spec.id;
    }
  }
  return "arithmetic";
}

function strandHistory(
  history: readonly PlacementAnswerRecord[],
  strand: PlacementStrand,
): PlacementAnswerRecord[] {
  return history.filter((h) => inferStrand(h) === strand);
}

function statsForStrand(
  spec: StrandSpec,
  items: readonly PlacementAnswerRecord[],
): Map<number, RungStats> {
  const map = new Map<number, RungStats>();
  for (const r of spec.rungs) {
    map.set(r.rung, { passed: 0, failed: 0, askedTopics: new Set() });
  }
  for (const h of items) {
    const st = map.get(h.rung);
    if (!st) continue;
    if (h.correct && !h.skipped) st.passed += 1;
    else st.failed += 1;
    st.askedTopics.add(h.topicId);
  }
  return map;
}

interface StrandProbeOptions {
  startRung?: number;
  maxRung?: number;
  minQuestions?: number;
  maxQuestions?: number;
}

function nextProbeInStrand(
  spec: StrandSpec,
  items: readonly PlacementAnswerRecord[],
  opts: StrandProbeOptions = {},
): { rung: number; topicId: string; difficulty: number } | null {
  const maxForStrand = opts.maxQuestions ?? 6;
  const minForStrand = opts.minQuestions ?? 2;
  if (items.length >= maxForStrand) return null;

  const stats = statsForStrand(spec, items);
  const minRung = spec.rungs[0]!.rung;
  const specMaxRung = spec.rungs[spec.rungs.length - 1]!.rung;
  const maxRung = Math.max(minRung, Math.min(specMaxRung, opts.maxRung ?? specMaxRung));
  const start = Math.max(minRung, Math.min(maxRung, opts.startRung ?? spec.startRung));

  const pickAt = (rung: number) => {
    if (rung < minRung || rung > maxRung) return null;
    const def = spec.rungs.find((r) => r.rung === rung);
    const st = stats.get(rung);
    if (!def || !st) return null;
    const probe = def.probes.find((p) => !st.askedTopics.has(p.topicId));
    return probe ? { rung, topicId: probe.topicId, difficulty: probe.difficulty } : null;
  };

  const resultOf = (rung: number): "pass" | "fail" | "mixed" | "none" => {
    const st = stats.get(rung);
    if (!st || (st.passed === 0 && st.failed === 0)) return "none";
    if (st.passed > 0 && st.failed === 0) return "pass";
    // Majority pass on a 3-probe tiebreaker (2 right, 1 miss) recovers from a single Q1 slip
    if (st.passed >= 2 && st.passed > st.failed) return "pass";
    if (st.failed > 0 && st.passed === 0) return "fail";
    return "mixed";
  };

  if (items.length === 0) return pickAt(start);

  // Determine current bracket [loPass, hiFail] within [minRung, maxRung]:
  //   loPass = highest rung with a clean (or tiebreak-recovered) pass, or -1
  //   hiFail = lowest rung with any unresolved fail/mixed result, or maxRung + 1
  let loPass = -1;
  let hiFail = maxRung + 1;
  for (const r of spec.rungs) {
    if (r.rung < minRung || r.rung > maxRung) continue;
    const res = resultOf(r.rung);
    if (res === "pass" && r.rung > loPass) loPass = r.rung;
    if ((res === "fail" || res === "mixed") && r.rung < hiFail) hiFail = r.rung;
  }

  // Case 1: Nothing passed yet — step downward gently toward minRung
  if (loPass === -1) {
    if (hiFail > minRung) {
      const lower = Math.max(minRung, hiFail - 1);
      const p = pickAt(lower);
      if (p) return p;
    }
    // At minRung:
    // - For Pre-K rung 0, give all gentle visual probes (counting, dots, more/fewer).
    // - For strands starting at rung 1, always check at least minForStrand probes so one miss
    //   never zeros out a whole domain in a single click!
    const stMin = stats.get(minRung);
    if (stMin) {
      if (minRung === 0) {
        const p = pickAt(0);
        if (p) return p;
      } else if (items.length < minForStrand || stMin.passed + stMin.failed < 2) {
        const p = pickAt(minRung);
        if (p) return p;
      }
    }
    return null;
  }

  // Case 2: Nothing failed yet — climb up aggressively (+2 if room, else +1)
  if (hiFail > maxRung) {
    if (loPass < maxRung) {
      const jump = loPass + 2 <= maxRung ? loPass + 2 : maxRung;
      const p = pickAt(jump);
      if (p) return p;
    }
    // Reached maxRung cleanly — confirm maxRung with its 2nd (and if still under min, 3rd) probe!
    const stMax = stats.get(maxRung);
    if (stMax && (stMax.passed + stMax.failed < 2 || items.length < minForStrand)) {
      const p = pickAt(maxRung);
      if (p) return p;
    }
    return null;
  }

  // Case 3: We have a bracket loPass < hiFail — binary search the gap!
  if (hiFail - loPass > 1) {
    const mid = Math.floor((loPass + hiFail) / 2);
    const p = pickAt(mid);
    if (p) return p;
  }

  // Case 4: Tight bracket (hiFail === loPass + 1) — confirm loPass with its 2nd sub-skill!
  // For Pre-K rung 0, check all 3 gentle visual probes (Count Them, Quick Dots, More or Fewer)
  // so early learners get a calm, thorough visual warmup before Shapes & Patterns.
  const stLo = stats.get(loPass);
  const loConfirmTarget = loPass === 0 ? 3 : 2;
  if (stLo && stLo.passed + stLo.failed < loConfirmTarget) {
    const confirm = pickAt(loPass);
    if (confirm) return confirm;
  }

  // Anti-slip / tiebreaker check on hiFail:
  //   a) If hiFail is mixed (1 pass, 1 fail) and has a 3rd probe (e.g. Number Bonds on a2),
  //      run the tiebreaker so a single typo on Q1 can recover cleanly.
  //   b) If we haven't met minForStrand yet and hiFail was only probed once, check its 2nd sub-skill.
  const stHi = stats.get(hiFail);
  if (stHi) {
    const isMixedTie = stHi.passed === 1 && stHi.failed === 1;
    const singleMissUnderMin =
      items.length < minForStrand && stHi.failed === 1 && stHi.passed === 0;
    if (isMixedTie || singleMissUnderMin) {
      const checkHi = pickAt(hiFail);
      if (checkHi) return checkHi;
    }
  }

  return null;
}

/** Compute the cleared rung within a single strand (0 = none cleared). */
export function computeStrandRung(
  spec: StrandSpec,
  items: readonly PlacementAnswerRecord[],
): number {
  if (items.length === 0) return 0;
  const stats = statsForStrand(spec, items);
  const rungsDesc = [...spec.rungs].sort((a, b) => b.rung - a.rung);

  for (const r of rungsDesc) {
    if (r.rung === 0) continue;
    const st = stats.get(r.rung)!;
    if (st.passed >= 2 && (st.failed === 0 || st.passed > st.failed)) return r.rung;
    if (st.passed >= 1 && st.failed === 0) {
      // Only credit if no lower rung was completely failed
      let lowerFailed = false;
      for (const low of spec.rungs) {
        if (low.rung > 0 && low.rung < r.rung) {
          const lst = stats.get(low.rung)!;
          if (lst.failed > 0 && lst.passed === 0) lowerFailed = true;
        }
      }
      if (!lowerFailed) return r.rung;
    }
    if (st.passed >= 1 && st.failed >= 1) {
      return Math.max(0, r.rung - 1);
    }
  }
  return 0;
}

/** Decide the next multi-strand probe or null when all relevant strands have converged. */
export function nextPlacementProbe(
  history: readonly PlacementAnswerRecord[],
): {
  strand: PlacementStrand;
  strandLabel: string;
  rung: number;
  topicId: string;
  difficulty: number;
  estimatedTotal: number;
} | null {
  if (history.length >= MAX_TOTAL_QUESTIONS) return null;

  // 1. Always finish the Arithmetic spine first (4..6 questions).
  const arithHist = strandHistory(history, "arithmetic");
  const nextArith = nextProbeInStrand(STRAND_SPECS.arithmetic, arithHist, {
    startRung: 2,
    minQuestions: 4,
    maxQuestions: 6,
  });
  if (nextArith) {
    const missed2 = arithHist.some((h) => h.rung === 2 && (!h.correct || h.skipped));
    const missed1 = arithHist.some((h) => h.rung === 1 && (!h.correct || h.skipped));
    const est = missed2 && missed1 ? 7 : missed2 ? 8 : 14;
    return {
      strand: "arithmetic",
      strandLabel: STRAND_SPECS.arithmetic.label,
      ...nextArith,
      estimatedTotal: Math.min(MAX_TOTAL_QUESTIONS, Math.max(history.length + 1, est)),
    };
  }

  const arithLevel = computeStrandRung(STRAND_SPECS.arithmetic, arithHist);

  // 2. Pre-K (arithLevel === 0): always check BOTH gentle visual geometry probes
  //    (2D Shapes & Shape Patterns) so Pre-K gets 7..8 calm visual questions and
  //    never sees multiplication, fractions, or clocks.
  if (arithLevel === 0) {
    const appHist = strandHistory(history, "applied");
    const nextApp = nextProbeInStrand(STRAND_SPECS.applied, appHist, {
      startRung: 1,
      maxRung: 1,
      minQuestions: 2,
      maxQuestions: 2,
    });
    if (nextApp) {
      return {
        strand: "applied",
        strandLabel: "Shapes & Patterns",
        ...nextApp,
        estimatedTotal: history.length + Math.max(1, 2 - appHist.length),
      };
    }
    return null;
  }

  // 3. Early K-1 (arithLevel === 1): check visual Applied World across Shapes,
  //    Coins, Clocks, and Tally Charts (3..4 questions) without scary mult/fractions.
  if (arithLevel === 1) {
    const appHist = strandHistory(history, "applied");
    const nextApp = nextProbeInStrand(STRAND_SPECS.applied, appHist, {
      startRung: 2,
      maxRung: 2,
      minQuestions: 3,
      maxQuestions: 4,
    });
    if (nextApp) {
      const targetApp = appHist.some((h) => h.rung === 2 && (!h.correct || h.skipped)) ? 4 : 3;
      return {
        strand: "applied",
        strandLabel: "Shapes, Coins & Clocks",
        ...nextApp,
        estimatedTotal: Math.min(
          MAX_TOTAL_QUESTIONS,
          history.length + Math.max(1, targetApp - appHist.length),
        ),
      };
    }
    return null;
  }

  // 4. Multiplication & Division (for arithLevel >= 2, 2..5 questions)
  const mulHist = strandHistory(history, "muldiv");
  const mulStart = arithLevel >= 5 ? 3 : arithLevel >= 4 ? 2 : 1;
  const nextMul = nextProbeInStrand(STRAND_SPECS.muldiv, mulHist, {
    startRung: mulStart,
    minQuestions: 2,
    maxQuestions: 5,
  });
  if (nextMul) {
    const est = arithLevel >= 3 ? 16 : 12;
    return {
      strand: "muldiv",
      strandLabel: STRAND_SPECS.muldiv.label,
      ...nextMul,
      estimatedTotal: Math.min(MAX_TOTAL_QUESTIONS, Math.max(history.length + 1, est)),
    };
  }

  const mulLevel = computeStrandRung(STRAND_SPECS.muldiv, mulHist);

  // 5. Fractions & Decimals (for arithLevel >= 3, or Grade 1-2 learners who cleared muldiv >= 1)
  if (arithLevel >= 3 || mulLevel >= 1) {
    const fracHist = strandHistory(history, "fractions");
    const fracStart = arithLevel >= 5 ? 3 : arithLevel >= 4 ? 2 : 1;
    const fracMax = arithLevel >= 3 ? 4 : 2;
    const nextFrac = nextProbeInStrand(STRAND_SPECS.fractions, fracHist, {
      startRung: fracStart,
      maxRung: fracMax,
      minQuestions: 2,
      maxQuestions: 4,
    });
    if (nextFrac) {
      return {
        strand: "fractions",
        strandLabel: STRAND_SPECS.fractions.label,
        ...nextFrac,
        estimatedTotal: Math.min(MAX_TOTAL_QUESTIONS, Math.max(history.length + 1, 16)),
      };
    }
  }

  // 6. Applied World: Clocks, Money, Charts & Geometry (3..5 questions)
  const appHist = strandHistory(history, "applied");
  const appStart = arithLevel >= 5 ? 4 : arithLevel >= 4 ? 3 : 2;
  const nextApp = nextProbeInStrand(STRAND_SPECS.applied, appHist, {
    startRung: appStart,
    minQuestions: 3,
    maxQuestions: 5,
  });
  if (nextApp) {
    return {
      strand: "applied",
      strandLabel: STRAND_SPECS.applied.label,
      ...nextApp,
      estimatedTotal: Math.min(
        MAX_TOTAL_QUESTIONS,
        history.length + Math.max(1, 3 - appHist.length),
      ),
    };
  }

  return null;
}

/** Overall placed rung (0..6) combining arithmetic spine with multi-strand progress. */
export function computePlacedRung(
  history: readonly PlacementAnswerRecord[],
  forceRung?: number,
): number {
  if (forceRung !== undefined) {
    return Math.max(0, Math.min(6, Math.round(forceRung)));
  }
  if (history.length === 0) return 0;
  return computeStrandRung(STRAND_SPECS.arithmetic, strandHistory(history, "arithmetic"));
}

/** Build the granular multi-strand placement summary: credits ONLY each strand's
 *  verified topics (+ transitive hard prereqs), never over-crediting untested or
 *  missed domains! */
export function buildPlacementSummary(
  history: readonly PlacementAnswerRecord[],
  forceRung?: number,
): PlacementSummary {
  const strandLevels: Record<PlacementStrand, number> = {
    arithmetic: 0,
    muldiv: 0,
    fractions: 0,
    applied: 0,
  };

  if (forceRung !== undefined) {
    const r = Math.max(0, Math.min(6, Math.round(forceRung)));
    strandLevels.arithmetic = r;
    strandLevels.muldiv = r >= 2 ? Math.min(5, r - 1) : 0;
    strandLevels.fractions = r >= 3 ? Math.min(4, r - 2) : 0;
    strandLevels.applied = r >= 1 ? Math.min(5, r) : 0;
  } else {
    for (const id of Object.keys(STRAND_SPECS) as PlacementStrand[]) {
      strandLevels[id] = computeStrandRung(STRAND_SPECS[id], strandHistory(history, id));
    }
  }

  const direct = new Set<string>();
  for (const id of Object.keys(STRAND_SPECS) as PlacementStrand[]) {
    const cleared = strandLevels[id];
    for (const r of STRAND_SPECS[id].rungs) {
      if (r.rung > 0 && r.rung <= cleared) {
        for (const tid of r.creditTopicIds) {
          if (topicById(tid)) direct.add(tid);
        }
      }
    }
  }

  // Transitive hard prereqs ensure every credited topic has a coherent mastered tree beneath it
  const allMastered = effectiveMastered(TOPICS, direct);
  const masteredTopicIds = [...allMastered];

  // Overall Explorer Rank combines arithmetic + verified mastery breadth
  const overallLevel =
    forceRung !== undefined
      ? Math.max(0, Math.min(6, Math.round(forceRung)))
      : Math.max(
          0,
          Math.min(
            6,
            Math.round(
              strandLevels.arithmetic * 0.55 +
                Math.min(6, strandLevels.muldiv + 1) * 0.2 +
                Math.min(6, strandLevels.fractions + 1) * 0.1 +
                Math.min(6, strandLevels.applied) * 0.15,
            ),
          ),
        );
  // Never inflate a Pre-K child above 0 if arithmetic is 0
  const placedRung = strandLevels.arithmetic === 0 && forceRung === undefined ? 0 : overallLevel;
  const rankMeta = RANK_BY_LEVEL[placedRung] ?? RANK_BY_LEVEL[0]!;

  const frontier = frontierTopics(TOPICS, allMastered)
    .sort((a, b) => a.ageRange[0] - b.ageRange[0] || a.kidLabel.localeCompare(b.kidLabel));
  const unlockedPreviewLabels = frontier.slice(0, 6).map((t) => t.kidLabel);

  return {
    placedRung,
    gradeBand: rankMeta.gradeBand,
    rankTitle: rankMeta.rankTitle,
    masteredTopicIds,
    unlockedPreviewLabels,
    strandLevels,
  };
}

/** Synthesize one placement problem (never costumed, deterministic & clean). */
export function generatePlacementProblem(topicId: string, difficulty: number): TopicProblemDraft {
  const topic = topicById(topicId);
  if (!topic) throw new Error(`Unknown placement topic: ${topicId}`);
  return problemForTopic(topic, difficulty);
}
