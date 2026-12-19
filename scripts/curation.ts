// scripts/curation.ts — THE curated topic list. Adding a topic to the game = add a
// row here (+ a GenSpec) and re-run `bun scripts/curate-topics.ts`.
import type { GenSpec } from "../shared/src/topics.ts";

export type CurationRow = {
  id: string;             // taxonomy id (mt_… or tt_…)
  kidLabel: string;       // short HUD label (no dashes!)
  legacySkill: "add_within_20" | "subtraction" | "skip_counting" | "place_value" | "multiplication" | "division";
  gen: GenSpec;
  fluentMs: number | null; // median first-try solve-time bar for mastery (null = accuracy only)
  /** Replace taxonomy text that doesn't fit this household (e.g. UK-curriculum
   *  money topics talk pounds/pence — this is an American kid). Feeds the LLM
   *  prompts AND the parent dashboard. */
  override?: { description?: string; evidence?: string[]; assessmentPrompt?: string };
  /** Hand-authored remediation edges the Marble taxonomy is missing. Soft only:
   *  they never gate/lock the topic. */
  extraHelpPrereqs?: string[];
  /** Hand-authored HARD prereqs (unlock gates) merged with the taxonomy's. */
  extraPrereqs?: string[];
  /** When true, ignore taxonomy edges for this row and use only extraPrereqs / extraHelpPrereqs. */
  skipTaxonomyPrereqs?: boolean;
  /** A topic not present in the current upstream taxonomy (custom tt_* tables or
   *  preserved legacy Marble IDs so existing learner saves never break). */
  custom?: { name: string; domain: string; ageRange: [number, number]; description: string; evidence: string[]; assessmentPrompt: string };
};

const TT = "mt_HhuSDxwDNM";       // Times Tables (2, 5, 10)
const TT2 = "mt_wQ89AEXhz3";      // Times Tables II (3, 4, 8 mixed)
const TT_MASTER = "mt_K5jM7vlVhA";

/** One times table per topic (2026-10-07). Learning 3/4/8 and 2..12 as one mixed
 *  bag of random facts was slow and frustrating; each table now gets its own
 *  topic with a fading fact ladder (server/src/visuals.ts), and the mixed topics
 *  become the interleaved review that unlocks once its tables are mastered. */
function tableRow(n: number, prereqs: string[], helps: string[], age: [number, number]): CurationRow {
  return {
    id: `tt_${n}`, kidLabel: `${n}s Table`, legacySkill: "multiplication",
    gen: { kind: "table", table: n }, fluentMs: 7000,
    extraPrereqs: prereqs, extraHelpPrereqs: helps,
    custom: {
      name: `The ${n} times table`, domain: "Multiplication & Division", ageRange: age,
      description: `Know the ${n} times table from ${n} × 1 to ${n} × 12 by heart`,
      evidence: [
        `Say ${n} × 7 without counting up from the start`,
        `Use a known fact like ${n} × 5 to work out a nearby one`,
        `Answer any ${n} times fact within a few seconds`,
      ],
      assessmentPrompt: `Can {{name}} tell you ${n} × 6, ${n} × 7 and ${n} × 8 quickly, without counting by ${n}s from the start?`,
    },
  };
}
const TABLES: CurationRow[] = [
  tableRow(3, [TT], ["mt_aHAM29nidj"], [6, 7]),           // ← Counting by 3s
  tableRow(4, [TT], ["mt_IzQvs7k_sE"], [6, 7]),           // ← Super Skips (4s)
  tableRow(6, ["tt_3"], ["mt_7rJM8eWUfw"], [7, 8]),       // ← Big Skips (6s)
  tableRow(8, ["tt_4"], ["mt_IzQvs7k_sE"], [7, 8]),
  tableRow(9, ["tt_3"], ["mt_7rJM8eWUfw"], [7, 8]),
  tableRow(7, ["tt_6"], ["mt_7rJM8eWUfw"], [7, 8]),
  tableRow(11, ["tt_9"], [], [8, 9]),
  tableRow(12, ["tt_9"], ["tt_6"], [8, 9]),
];

export const CURATION: CurationRow[] = [
  // ============================================================================
  // WAVE 1: EARLY-YEARS VISUAL FOUNDATIONS (ages 3–6)
  // True Day-1 roots for young learners; automatically credited via
  // effectiveMastered() for older learners who already mastered higher topics.
  // ============================================================================
  { id: "mt_t9BICauBSI", kidLabel: "Quick Dots",       legacySkill: "skip_counting",  gen: { kind: "subitise", max: 5 },                         fluentMs: null },
  { id: "mt_WcfaSfVT33", kidLabel: "Count Them",       legacySkill: "skip_counting",  gen: { kind: "count_objects", min: 1, max: 10 },         fluentMs: null },
  { id: "mt__h7hvT4tEb", kidLabel: "More or Fewer",    legacySkill: "skip_counting",  gen: { kind: "compare_groups", max: 10 },                fluentMs: null },
  { id: "mt_sYpKWbq5ra", kidLabel: "One More",         legacySkill: "skip_counting",  gen: { kind: "one_more", max: 15 },                      fluentMs: null, extraPrereqs: ["mt_WcfaSfVT33"] },
  { id: "mt_yqAL6O5i_v", kidLabel: "Count to 20",      legacySkill: "skip_counting",  gen: { kind: "count_objects", min: 6, max: 20 },         fluentMs: null, extraPrereqs: ["mt_WcfaSfVT33", "mt_sYpKWbq5ra"] },
  { id: "mt_BK5xwkrD5C", kidLabel: "Parts of Ten",     legacySkill: "add_within_20",  gen: { kind: "parts_of_ten", max: 10 },                  fluentMs: null, extraPrereqs: ["mt_t9BICauBSI"] },
  { id: "mt_7XcCG43ZZW", kidLabel: "Ten Pairs",        legacySkill: "add_within_20",  gen: { kind: "parts_of_ten", max: 10 },                  fluentMs: null, extraPrereqs: ["mt_BK5xwkrD5C"] },
  { id: "mt_OvyoRo47K-", kidLabel: "Put Together",     legacySkill: "add_within_20",  gen: { kind: "visual_add_sub", op: "add", max: 10 },     fluentMs: null, extraPrereqs: ["mt_WcfaSfVT33"] },
  { id: "mt_zuKAX6lcYR", kidLabel: "Take Away",        legacySkill: "subtraction",    gen: { kind: "visual_add_sub", op: "sub", max: 10 },     fluentMs: null, extraPrereqs: ["mt_WcfaSfVT33"] },
  { id: "mt_dJOKkYMsCv", kidLabel: "Order to 20",      legacySkill: "place_value",    gen: { kind: "order_pick", max: 20 },                    fluentMs: null, extraPrereqs: ["mt__YRJ23GuIK"] },
  { id: "mt_xmmgAzxe5j", kidLabel: "Teen Builders",    legacySkill: "place_value",    gen: { kind: "teen_compose" },                           fluentMs: null, extraPrereqs: ["mt_yqAL6O5i_v"] },
  { id: "mt_r0VXbfAmsH", kidLabel: "Make a Ten",       legacySkill: "place_value",    gen: { kind: "make_ten_blocks", mode: "tens" },          fluentMs: null, extraPrereqs: ["mt_xmmgAzxe5j"] },
  { id: "mt_8gy7uxRlF6", kidLabel: "Ten Tens",         legacySkill: "place_value",    gen: { kind: "make_ten_blocks", mode: "hundreds" },      fluentMs: null, extraPrereqs: ["mt_THl9GLxwoL"] },
  { id: "mt_-hTTat0mBR", kidLabel: "Fair Halves",      legacySkill: "division",       gen: { kind: "half_visual" },                            fluentMs: null, extraPrereqs: ["mt_WcfaSfVT33"] },

  // ============================================================================
  // ORIGINAL 58 CURATED TOPICS (ALL IDs preserved verbatim for existing saves!)
  // ============================================================================
  { id: "mt_M5PPDJStGm", kidLabel: "Counting",         legacySkill: "skip_counting",  gen: { kind: "next_number", max: 100 },                  fluentMs: null, extraPrereqs: ["mt_yqAL6O5i_v"] },
  { id: "mt_ghF3Vv6taM", kidLabel: "Add & Take to 5",  legacySkill: "add_within_20",  gen: { kind: "add_sub", max: 5 },                        fluentMs: 7000, extraPrereqs: ["mt_OvyoRo47K-", "mt_zuKAX6lcYR"] },
  { id: "mt_e8CZ7E5qW7", kidLabel: "Number Bonds",     legacySkill: "add_within_20",  gen: { kind: "missing_addend", totalMax: 10 },           fluentMs: null, extraPrereqs: ["mt_7XcCG43ZZW"] },
  // Preserved legacy Marble ID (merged upstream into mt_s2mfRBoTal)
  { id: "mt__we2TDqnJx", kidLabel: "Add & Take to 10", legacySkill: "add_within_20",  gen: { kind: "add_sub", max: 10 },                       fluentMs: 6000,
    extraPrereqs: ["mt_e8CZ7E5qW7", "mt_ghF3Vv6taM"],
    custom: {
      name: "Fluent adding and subtracting within 10", domain: "Addition & Subtraction", ageRange: [6, 7],
      description: "Fluently add and subtract within 10 using mental strategies and known number bonds",
      evidence: ["Answer addition facts within 10 quickly", "Answer subtraction facts within 10 quickly", "Use number bonds to 10 without counting by ones"],
      assessmentPrompt: "Can {{name}} answer addition and subtraction facts within 10 quickly without counting on fingers?",
    } },
  { id: "mt_m1W6nTQJ2b", kidLabel: "Add & Take to 20", legacySkill: "add_within_20",  gen: { kind: "add_sub", max: 20, carry: true },          fluentMs: null, extraPrereqs: ["mt__we2TDqnJx", "mt_e8CZ7E5qW7"] },
  { id: "mt__t4afSyZRm", kidLabel: "Lightning 20s",    legacySkill: "add_within_20",  gen: { kind: "add_sub", max: 20, carry: true },          fluentMs: 8000, extraPrereqs: ["mt__we2TDqnJx", "mt_m1W6nTQJ2b"] },
  { id: "mt_Zx1xZM-RbX", kidLabel: "Triple Add",       legacySkill: "add_within_20",  gen: { kind: "add3", sumMax: 20 },                       fluentMs: null, extraPrereqs: ["mt_ghF3Vv6taM"], extraHelpPrereqs: ["mt_e8CZ7E5qW7"] },
  { id: "mt_ezc2m_0dzN", kidLabel: "Mystery Number",   legacySkill: "add_within_20",  gen: { kind: "missing_addend", totalMax: 20 },           fluentMs: null, extraPrereqs: ["mt_e8CZ7E5qW7"] },
  { id: "mt_nvdpxAJTBG", kidLabel: "Counting by 2s",   legacySkill: "skip_counting",  gen: { kind: "skip", steps: [2] },                       fluentMs: null },
  { id: "mt_kw7xmp68rU", kidLabel: "Ten Jumps",        legacySkill: "place_value",    gen: { kind: "ten_more_less", max: 90 },                 fluentMs: null },
  { id: "mt_THl9GLxwoL", kidLabel: "Tens & Ones",      legacySkill: "place_value",    gen: { kind: "compose_tens", tensMax: 9 },               fluentMs: null, extraPrereqs: ["mt_r0VXbfAmsH"] },
  // Preserved legacy Marble ID (merged upstream into mt_glPPG-kTQY)
  { id: "mt_I5j1ZWo2cn", kidLabel: "Tens Math",        legacySkill: "place_value",    gen: { kind: "add_sub_tens" },                           fluentMs: null,
    extraPrereqs: ["mt_THl9GLxwoL", "mt_kw7xmp68rU"],
    custom: {
      name: "Adding and subtracting tens mentally", domain: "Addition & Subtraction", ageRange: [6, 7],
      description: "Mentally add and subtract multiples of 10 within 100 using place value",
      evidence: ["Add multiples of ten like 30 + 40 = 70", "Subtract multiples of ten like 80 − 30 = 50", "Explain why only the tens digit changes"],
      assessmentPrompt: "Can {{name}} mentally add and subtract multiples of ten like 40 + 30 and 70 − 20?",
    } },
  { id: "mt_PZ909yPrEC", kidLabel: "Groups Of",        legacySkill: "multiplication", gen: { kind: "mul", tables: [2, 5, 10] },                fluentMs: null, extraPrereqs: ["mt_nvdpxAJTBG"] },
  { id: TT, kidLabel: "Times Tables",                  legacySkill: "multiplication", gen: { kind: "mul_div", tables: [2, 5, 10] },            fluentMs: 7000 },
  { id: "mt_LpSuPgL31x", kidLabel: "Fair Shares",      legacySkill: "division",       gen: { kind: "div", divisors: [2, 3, 4, 5], quotientMax: 5 }, fluentMs: null,
    extraPrereqs: ["mt_nvdpxAJTBG"],
    extraHelpPrereqs: ["mt_aHAM29nidj", "mt_OkSJfrmFb_", "tt_3", "tt_4"] },
  // ---- expansion batch (2026-07-10) ----
  { id: "mt_s2mfRBoTal", kidLabel: "Bond Master",      legacySkill: "add_within_20",  gen: { kind: "missing_addend", totalMax: 20 },           fluentMs: 7000,
    extraPrereqs: ["mt_e8CZ7E5qW7", "mt_ghF3Vv6taM"],
    extraHelpPrereqs: ["mt__we2TDqnJx"] },
  // Preserved legacy Marble ID (merged upstream into mt_glPPG-kTQY)
  { id: "mt_AKAtWEwpcj", kidLabel: "Big Number Add",   legacySkill: "add_within_20",  gen: { kind: "two_digit_ones" },                         fluentMs: null,
    extraPrereqs: ["mt_THl9GLxwoL", "mt_s2mfRBoTal"],
    custom: {
      name: "Mental addition and subtraction (age 6+)", domain: "Addition & Subtraction", ageRange: [6, 7],
      description: "Mentally add and subtract a two-digit number and ones, including crossing a ten",
      evidence: ["Add 34 + 5 and 38 + 6 mentally", "Subtract 47 − 4 and 52 − 6 mentally", "Bridge through a multiple of ten when needed"],
      assessmentPrompt: "Can {{name}} work out 38 + 6 and 52 − 5 mentally without counting by ones?",
    } },
  { id: "mt_glPPG-kTQY", kidLabel: "Climb to 100",     legacySkill: "add_within_20",  gen: { kind: "add_within_100" },                         fluentMs: null, extraPrereqs: ["mt_THl9GLxwoL", "mt_m1W6nTQJ2b"] },
  // Preserved legacy Marble ID (merged upstream into mt_cChv2j_-Da)
  { id: "mt_UQnAFPs83F", kidLabel: "Double Digits",    legacySkill: "add_within_20",  gen: { kind: "add_2d2d" },                               fluentMs: null,
    extraPrereqs: ["mt_AKAtWEwpcj", "mt_I5j1ZWo2cn"],
    custom: {
      name: "Adding two two-digit numbers", domain: "Addition & Subtraction", ageRange: [6, 7],
      description: "Add and subtract two two-digit numbers using place value strategies",
      evidence: ["Add tens and ones separately like 34 + 25 = 59", "Regroup when ones cross ten like 38 + 26 = 64", "Subtract two-digit numbers accurately"],
      assessmentPrompt: "Can {{name}} add and subtract two-digit numbers like 37 + 25 and 62 − 28?",
    } },
  { id: "mt_cChv2j_-Da", kidLabel: "Lightning 100s",   legacySkill: "add_within_20",  gen: { kind: "add_2d2d" },                               fluentMs: 10000, extraPrereqs: ["mt__t4afSyZRm", "mt_glPPG-kTQY"] },
  { id: "mt_3JgrHY221M", kidLabel: "Mystery Master",   legacySkill: "add_within_20",  gen: { kind: "missing_any", max: 20 },                   fluentMs: null, extraPrereqs: ["mt_ezc2m_0dzN"] },
  { id: "mt__YRJ23GuIK", kidLabel: "Bigger or Smaller",legacySkill: "skip_counting",  gen: { kind: "compare_pick", max: 10 },                  fluentMs: null, extraPrereqs: ["mt__h7hvT4tEb"] },
  { id: "mt_aHAM29nidj", kidLabel: "Counting by 3s",   legacySkill: "skip_counting",  gen: { kind: "skip", steps: [3], back: true },           fluentMs: null },
  { id: "mt_OkSJfrmFb_", kidLabel: "Ten Hops Anywhere",legacySkill: "skip_counting",  gen: { kind: "skip", steps: [10], offset: true },        fluentMs: null },
  { id: "mt_IzQvs7k_sE", kidLabel: "Super Skips",      legacySkill: "skip_counting",  gen: { kind: "skip", steps: [4, 8, 50, 100] },           fluentMs: null },
  { id: "mt_M2v1A9OEuM", kidLabel: "Counting to 1000", legacySkill: "skip_counting",  gen: { kind: "skip", steps: [5, 10, 100], offset: true },fluentMs: null },
  // Preserved legacy Marble ID (merged upstream into mt_Zdv-b-iW5K)
  { id: "mt_wh3UqnWsa7", kidLabel: "Groups Galore",    legacySkill: "multiplication", gen: { kind: "mul_div", tables: [2, 3, 4, 5, 10] },      fluentMs: null,
    extraPrereqs: [TT],
    extraHelpPrereqs: ["tt_3", "tt_4", "mt_LpSuPgL31x", "mt_PZ909yPrEC"],
    custom: {
      name: "Multiplication as repeated addition (age 6+)", domain: "Multiplication & Division", ageRange: [6, 7],
      description: "Multiply and divide using facts from the 2, 3, 4, 5, and 10 times tables",
      evidence: ["Solve mixed multiplication and division problems for 2, 3, 4, 5, and 10", "Use known table facts to work out related division facts"],
      assessmentPrompt: "Can {{name}} solve mixed multiplication and division facts for 2, 3, 4, 5, and 10?",
    } },
  { id: TT2, kidLabel: "Times Tables II",              legacySkill: "multiplication", gen: { kind: "mul_div", tables: [3, 4, 8] },             fluentMs: 7000,
    extraPrereqs: ["tt_3", "tt_4", "tt_8"] },
  { id: TT_MASTER, kidLabel: "Times Tables Master",    legacySkill: "multiplication", gen: { kind: "mul_div", tables: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], maxFactor: 12 }, fluentMs: 8000,
    extraPrereqs: TABLES.map((t) => t.id) },
  { id: "mt_0u4KLbvBa1", kidLabel: "Odd One Out",      legacySkill: "division",       gen: { kind: "odd_pick" },                               fluentMs: null },
  { id: "mt_U0waNfD8PB", kidLabel: "Number Battles",   legacySkill: "place_value",    gen: { kind: "compare_pick", max: 99 },                  fluentMs: null, extraPrereqs: ["mt_dJOKkYMsCv"] },
  { id: "mt_aPBzD28_mT", kidLabel: "Hundreds & More",  legacySkill: "place_value",    gen: { kind: "compose_hundreds" },                       fluentMs: null, extraPrereqs: ["mt_8gy7uxRlF6"] },
  { id: "mt_izien3ZX51", kidLabel: "Jump 10s & 100s",  legacySkill: "place_value",    gen: { kind: "ten_more_less", max: 900, steps: [10, 100] }, fluentMs: null },
  { id: "mt_cPZwlUk8Nd", kidLabel: "Coin Counter",     legacySkill: "skip_counting",  gen: { kind: "coins" },                                  fluentMs: null, extraPrereqs: ["mt_M5PPDJStGm"],
    override: {
      description: "Recognize US coins and know their values in cents",
      evidence: [
        "Know a penny is 1 cent, a nickel is 5, a dime is 10, and a quarter is 25",
        "Add up a small handful of coins to a total in cents",
        "Know a quarter is worth more than a dime even though it is not much bigger",
      ],
      assessmentPrompt: "If {{name}} is given a handful of coins, can they name each one (penny, nickel, dime, quarter) and tell you how many cents each is worth?",
    } },
  { id: "mt_AF2BeFQwfX", kidLabel: "Money Maker",      legacySkill: "skip_counting",  gen: { kind: "money_sum" },                              fluentMs: null, extraPrereqs: ["mt_cPZwlUk8Nd"],
    override: {
      description: "Make amounts of money in cents using different combinations of US coins",
      evidence: [
        "Show that 50 cents can be made with 2 quarters, or 5 dimes, or 10 nickels",
        "Work out how many more cents are needed to reach an amount",
        "Count up by 5s, 10s, and 25s to total mixed coins",
      ],
      assessmentPrompt: "If {{name}} needs to make exactly 30 cents, can they find two different ways to do it, like a quarter and a nickel, or three dimes?",
    } },
  { id: "mt_QaYfeVL-0C", kidLabel: "Rounding Ranger",  legacySkill: "place_value",    gen: { kind: "round_to", bases: [10, 100] },             fluentMs: null },
  // ---- expansion batch (2026-09-08) ----
  { id: "mt_7rJM8eWUfw", kidLabel: "Big Skips",        legacySkill: "skip_counting",  gen: { kind: "skip", steps: [6, 7, 8, 9] },                fluentMs: null },
  // Preserved legacy ID (retired upstream; fixed domain to Addition & Subtraction!)
  { id: "mt_3XJkeIn6J6", kidLabel: "Round & Add",      legacySkill: "place_value",    gen: { kind: "estimate_sum" },                           fluentMs: null,
    extraPrereqs: ["mt_QaYfeVL-0C"],
    extraHelpPrereqs: ["mt_I5j1ZWo2cn"],
    custom: {
      name: "Estimating sums by rounding", domain: "Addition & Subtraction", ageRange: [7, 8],
      description: "Estimate a sum by rounding each number to the nearest ten first, then adding the tens",
      evidence: ["Round 48 to 50 and 31 to 30 before adding", "Say that 48 + 31 is about 80", "Use the estimate to check whether an exact answer is sensible"],
      assessmentPrompt: "If {{name}} sees 48 + 31, can they say it is about 80 by rounding each number to the nearest ten first?",
    } },
  { id: "mt_ewmuMMPAzP", kidLabel: "Big Add to 1000",  legacySkill: "add_within_20",  gen: { kind: "add_sub_3d", op: "add" },                    fluentMs: null },
  { id: "mt_HFRYjTb-Z5", kidLabel: "Big Take to 1000", legacySkill: "subtraction",    gen: { kind: "add_sub_3d", op: "sub" },                    fluentMs: null },
  { id: "mt_XuHmIn2xje", kidLabel: "Mystery to 100",   legacySkill: "add_within_20",  gen: { kind: "missing_any", max: 100 },                    fluentMs: null },
  // Preserved legacy Marble ID (merged upstream into mt_GDG9_SZmsO)
  { id: "mt_xZvDCYA5Ae", kidLabel: "Missing Factor",   legacySkill: "multiplication", gen: { kind: "missing_factor", maxFactor: 10 },            fluentMs: null,
    extraPrereqs: [TT],
    custom: {
      name: "Unknown in Multiplication & Division", domain: "Multiplication & Division", ageRange: [8, 9],
      description: "Find the missing number in multiplication and division equations such as 3 × ? = 24 or 28 ÷ ? = 7",
      evidence: ["Find the missing factor in 4 × ? = 32", "Find the missing divisor in 36 ÷ ? = 6"],
      assessmentPrompt: "Can {{name}} find the missing number in 6 × ? = 42 and 28 ÷ ? = 4?",
    } },
  { id: "mt_DyGBW3ZHh3", kidLabel: "Written Times",    legacySkill: "multiplication", gen: { kind: "mul_2d1d" },                               fluentMs: null },
  { id: "mt_p-nbe0w_lf", kidLabel: "Leftovers",        legacySkill: "division",       gen: { kind: "div_rem", maxDivisor: 9 },                   fluentMs: null },
  { id: "mt_cFltwUQi-d", kidLabel: "Fair Fractions",   legacySkill: "division",       gen: { kind: "frac_of", dens: [2, 3, 4, 5, 10] },          fluentMs: null },
  { id: "mt_g3W0mdADVu", kidLabel: "Double & Half",    legacySkill: "add_within_20",  gen: { kind: "double_half", max: 100 },                    fluentMs: null,
    skipTaxonomyPrereqs: true,
    extraPrereqs: ["mt_LpSuPgL31x"],
    extraHelpPrereqs: ["mt_aPBzD28_mT", "mt_I5j1ZWo2cn"],
    override: {
      description: "Double a number and find half of an even number, up to 200",
      evidence: ["Double 34 by doubling the tens and the ones", "Find half of 60 by halving the tens", "Know that halving undoes doubling"],
      assessmentPrompt: "Can {{name}} tell you double 34, and half of 60, without counting one by one?",
    } },
  { id: "mt_6_O6THdEDK", kidLabel: "Giving Change",    legacySkill: "subtraction",    gen: { kind: "change_from" },                            fluentMs: null,
    override: {
      description: "Work out the change from 50 cents or a dollar by counting up from the price",
      evidence: ["Count up from 65 cents to a dollar to find 35 cents change", "Use jumps of 5 and 10 to reach the next ten and then the dollar"],
      assessmentPrompt: "If something costs 65 cents and {{name}} pays with a dollar, can they work out the change by counting up?",
    } },
  // Preserved legacy Marble ID (merged upstream into mt_EXlmTURK_o)
  { id: "mt_2XDGT5tei1", kidLabel: "Minute Math",      legacySkill: "skip_counting",  gen: { kind: "time_minutes" },                           fluentMs: null,
    extraPrereqs: ["mt_M2v1A9OEuM"],
    custom: {
      name: "Number of minutes in an hour", domain: "Measurement", ageRange: [6, 7],
      description: "Know there are 60 minutes in an hour and count elapsed minutes across five-minute jumps",
      evidence: ["Know 1 hour is 60 minutes and 2 hours is 120 minutes", "Find the minutes between two times like 3:15 and 3:50"],
      assessmentPrompt: "Does {{name}} know how many minutes are in an hour and how many minutes pass from 3:15 to 3:45?",
    } },
  { id: "mt_wE7-Gs9ENL", kidLabel: "Fence Fixer",      legacySkill: "add_within_20",  gen: { kind: "perimeter_rect" },                         fluentMs: null, extraPrereqs: ["mt_m1W6nTQJ2b"] },
  // Preserved legacy Marble ID (merged upstream into mt_GzcJEVkNRn)
  { id: "mt_Jvvh5P06NV", kidLabel: "Tile Floor",       legacySkill: "multiplication", gen: { kind: "area_tiles" },                             fluentMs: null,
    extraPrereqs: ["mt_PZ909yPrEC"],
    custom: {
      name: "Area by Tiling", domain: "Measurement", ageRange: [8, 9],
      description: "Find the area of a rectangle by counting or multiplying rows and columns of unit tiles",
      evidence: ["Find total tiles in a 6 by 4 rectangle by multiplying rows and columns", "Connect area tiling to multiplication arrays"],
      assessmentPrompt: "If a floor has 6 rows of 4 square tiles, can {{name}} find the total area without counting every tile one by one?",
    } },
  ...TABLES,

  // ============================================================================
  // WAVE 2: UPPER-ELEMENTARY EXPANSION (ages 7–11, beyond 0..999!)
  // ============================================================================
  // Arithmetic & Place Value
  { id: "mt_0ZDouU664X", kidLabel: "Group Counting",   legacySkill: "skip_counting",  gen: { kind: "group_count", steps: [2, 5, 10] },         fluentMs: null },
  { id: "mt_Bt-iORUzdO", kidLabel: "Trade a Ten",      legacySkill: "place_value",    gen: { kind: "rename_tens" },                            fluentMs: null },
  { id: "mt_oDU_8zMZjp", kidLabel: "3 Digit Mental",   legacySkill: "add_within_20",  gen: { kind: "mental_3d" },                              fluentMs: null },
  { id: "mt_TiQbi027PE", kidLabel: "Four Sums",        legacySkill: "add_within_20",  gen: { kind: "add4_2d" },                                fluentMs: null },
  { id: "mt_SrrsLiJkr3", kidLabel: "Column Math",      legacySkill: "add_within_20",  gen: { kind: "add_sub_3d", op: "add" },                  fluentMs: null },
  { id: "mt_AQcVRBddko", kidLabel: "Big Battles",      legacySkill: "place_value",    gen: { kind: "order_pick", max: 1000 },                  fluentMs: null },
  { id: "mt_mpS-JK_p_m", kidLabel: "4 Digit Math",     legacySkill: "add_within_20",  gen: { kind: "add_sub_4d" },                             fluentMs: null },
  { id: "mt_9XVFje6Tyr", kidLabel: "Thousand Jumps",   legacySkill: "place_value",    gen: { kind: "thousand_more_less" },                     fluentMs: null, extraPrereqs: ["mt_izien3ZX51"] },
  { id: "mt_NLSfvB9vUl", kidLabel: "Mega Rounding",    legacySkill: "place_value",    gen: { kind: "round_large" },                            fluentMs: null, extraPrereqs: ["mt_QaYfeVL-0C"] },
  { id: "mt_vXRzMbiPff", kidLabel: "Below Zero",       legacySkill: "subtraction",    gen: { kind: "negative_step" },                          fluentMs: null, extraPrereqs: ["mt_izien3ZX51"] },

  // Multiplication & Division
  { id: "mt_GRWwTDZ3wD", kidLabel: "Array Builder",    legacySkill: "multiplication", gen: { kind: "array_mul" },                              fluentMs: null },
  { id: "mt_pjfmCMMPjO", kidLabel: "Mental Mult Div",  legacySkill: "multiplication", gen: { kind: "mental_mul_div" },                         fluentMs: null },
  { id: "mt_18fK9sQdIz", kidLabel: "Big Written Times",legacySkill: "multiplication", gen: { kind: "mul_3d1d" },                               fluentMs: null },
  { id: "mt_q9EaJc2FP8", kidLabel: "Long Multiply",    legacySkill: "multiplication", gen: { kind: "mul_2d2d" },                               fluentMs: null },
  { id: "mt_MCu_SNg_OW", kidLabel: "Short Division",   legacySkill: "division",       gen: { kind: "short_div" },                              fluentMs: null },
  { id: "mt_nZkL5-XjRX", kidLabel: "Factor Pairs",     legacySkill: "multiplication", gen: { kind: "factor_pair" },                            fluentMs: null },
  { id: "mt_gxCIASSezX", kidLabel: "Squares & Cubes",  legacySkill: "multiplication", gen: { kind: "square_cube" },                            fluentMs: null },

  // Fractions & Decimals
  { id: "mt_gC-6JXAG5S", kidLabel: "Halves & Eighths", legacySkill: "division",       gen: { kind: "halves_quarters_eighths" },                fluentMs: null },
  { id: "mt_IfEgu0X449", kidLabel: "Fraction Battles", legacySkill: "division",       gen: { kind: "compare_fractions" },                      fluentMs: null },
  { id: "mt_3y7xKP9MjU", kidLabel: "Fraction Parts",   legacySkill: "division",       gen: { kind: "frac_of", dens: [3, 4, 5, 6, 8, 10], nonUnit: true }, fluentMs: null },
  { id: "mt_a1FdAsRKOF", kidLabel: "Fraction Sums",    legacySkill: "add_within_20",  gen: { kind: "frac_add_sub" },                           fluentMs: null },
  { id: "mt_Ep7TDFuYUa", kidLabel: "Twin Fractions",   legacySkill: "division",       gen: { kind: "equiv_fraction" },                         fluentMs: null },
  { id: "mt_TqDq6jyOmL", kidLabel: "Tenths Decimals",  legacySkill: "place_value",    gen: { kind: "decimal_equiv", mode: "tenths_hundredths" }, fluentMs: null },
  { id: "mt_DRlbMok2lT", kidLabel: "Quarter Decimals", legacySkill: "place_value",    gen: { kind: "decimal_equiv", mode: "quarters" },        fluentMs: null },
  { id: "mt_Fl7b8q9pI1", kidLabel: "Round Decimals",   legacySkill: "place_value",    gen: { kind: "round_decimal" },                          fluentMs: null, extraPrereqs: ["mt_TqDq6jyOmL"] },
  { id: "mt_kDMKJ5Ztt6", kidLabel: "Divide by 10",     legacySkill: "division",       gen: { kind: "div_by_10_100" },                          fluentMs: null, extraPrereqs: ["mt_TqDq6jyOmL"] },

  // Word Problems, Measurement & Algebra
  { id: "mt_VAWV_l7J0D", kidLabel: "Story Math 20",    legacySkill: "add_within_20",  gen: { kind: "word_problem", tier: "add_20" },           fluentMs: null },
  { id: "mt_yTWxkzzoOZ", kidLabel: "Two Step Stories", legacySkill: "add_within_20",  gen: { kind: "word_problem", tier: "two_step_100" },     fluentMs: null },
  { id: "mt_Zdv-b-iW5K", kidLabel: "Group Stories",    legacySkill: "multiplication", gen: { kind: "word_problem", tier: "mul_div" },          fluentMs: null },
  { id: "mt_d8al9JcajP", kidLabel: "Unit Switcher",    legacySkill: "multiplication", gen: { kind: "unit_convert" },                           fluentMs: null },
  { id: "mt_WtcFrxGOgw", kidLabel: "Polygon Fence",    legacySkill: "add_within_20",  gen: { kind: "polygon_perimeter" },                      fluentMs: null, extraPrereqs: ["mt_wE7-Gs9ENL"] },
  { id: "mt_eMtV6tBSJm", kidLabel: "L Shape Area",     legacySkill: "multiplication", gen: { kind: "compound_area" },                          fluentMs: null, extraPrereqs: ["mt_Jvvh5P06NV"] },
  { id: "mt_W3VOAuFwVw", kidLabel: "Number Patterns",  legacySkill: "skip_counting",  gen: { kind: "number_pattern" },                         fluentMs: null },

  // ============================================================================
  // WAVE 3: VISUAL-FIRST DOMAINS (Clocks, Geometry, Data & Statistics, Probability)
  // ============================================================================
  // Clocks & Time
  { id: "mt_0XxyaQLRhn", kidLabel: "Clock Hours",      legacySkill: "skip_counting",  gen: { kind: "clock_read", precision: "half" },          fluentMs: null, extraPrereqs: ["mt_M5PPDJStGm"] },
  { id: "mt_HNOPGJYiRK", kidLabel: "Five Min Clock",   legacySkill: "skip_counting",  gen: { kind: "clock_read", precision: "five" },          fluentMs: null, extraPrereqs: ["mt_0XxyaQLRhn"] },
  { id: "mt_UNzojLkNdm", kidLabel: "Exact Clock",      legacySkill: "skip_counting",  gen: { kind: "clock_read", precision: "minute" },        fluentMs: null, extraPrereqs: ["mt_HNOPGJYiRK"] },
  { id: "mt_4emC463IyW", kidLabel: "Time Jumps",       legacySkill: "add_within_20",  gen: { kind: "elapsed_clock" },                          fluentMs: null, extraPrereqs: ["mt_HNOPGJYiRK"] },
  { id: "mt_5J2quSTspi", kidLabel: "Roman Clocks",     legacySkill: "skip_counting",  gen: { kind: "clock_read", precision: "roman" },         fluentMs: null, extraPrereqs: ["mt_HNOPGJYiRK"] },

  // Geometry (2D Shapes & Shape Patterns are gentle Day-1 visual roots for ages 3–6!)
  { id: "mt_WXW0hjNhph", kidLabel: "Shape Patterns",   legacySkill: "skip_counting",  gen: { kind: "shape_pattern" },                          fluentMs: null },
  { id: "mt_KJeEeTutJI", kidLabel: "2D Shapes",        legacySkill: "place_value",    gen: { kind: "shape_name" },                             fluentMs: null },
  { id: "mt_sBcRdUfAzV", kidLabel: "Shape Sides",      legacySkill: "skip_counting",  gen: { kind: "shape_sides" },                            fluentMs: null, extraPrereqs: ["mt_KJeEeTutJI"] },
  { id: "mt_Mnodea7mG_", kidLabel: "3D Solids",        legacySkill: "place_value",    gen: { kind: "solid_props" },                            fluentMs: null, extraPrereqs: ["mt_sBcRdUfAzV"] },
  { id: "mt_h0CVtqI2xo", kidLabel: "Angle Hunter",     legacySkill: "place_value",    gen: { kind: "angle_type" },                             fluentMs: null, extraPrereqs: ["mt_sBcRdUfAzV"] },
  { id: "mt_jBQS-CicNn", kidLabel: "Grid Explorer",    legacySkill: "place_value",    gen: { kind: "coord_read" },                             fluentMs: null, extraPrereqs: ["mt_M5PPDJStGm", "mt_sBcRdUfAzV"] },

  // Data & Statistics + Probability
  { id: "mt_c29FaCTNsx", kidLabel: "Tally Charts",     legacySkill: "skip_counting",  gen: { kind: "chart_read", chartType: "pictogram" },     fluentMs: null, extraPrereqs: ["mt_yqAL6O5i_v"] },
  { id: "mt_1VSfm9yiLn", kidLabel: "Bar Charts",       legacySkill: "add_within_20",  gen: { kind: "chart_read", chartType: "bar" },           fluentMs: null, extraPrereqs: ["mt_c29FaCTNsx"] },
  { id: "mt_r8XnXwRA6g", kidLabel: "Scaled Graphs",    legacySkill: "multiplication", gen: { kind: "chart_read", chartType: "scaled_bar" },    fluentMs: null, extraPrereqs: ["mt_1VSfm9yiLn", TT] },
  { id: "mt_ryyJWULiP5", kidLabel: "Most Common",      legacySkill: "skip_counting",  gen: { kind: "stat_measure", stat: "mode" },             fluentMs: null, extraPrereqs: ["mt_1VSfm9yiLn"] },
  { id: "mt_qwFJvRRucu", kidLabel: "Middle Value",     legacySkill: "place_value",    gen: { kind: "stat_measure", stat: "median" },           fluentMs: null, extraPrereqs: ["mt_ryyJWULiP5", "mt_U0waNfD8PB"] },
  { id: "mt_iFFKZd-Vgv", kidLabel: "Chance Words",     legacySkill: "place_value",    gen: { kind: "chance_word" },                            fluentMs: null, extraPrereqs: ["mt__h7hvT4tEb", "mt_M5PPDJStGm"] },
];
