// server/src/topicgen.ts — synthesize a problem for a curated topic. The GenSpec is
// the topic's numeric envelope; difficulty (0..1) scales *within* it.
import type { ProblemVisual, Topic } from "@institute/shared";
import { addHint, subHint, type ProblemDraft } from "./generate.ts";
import { costume } from "./costume.ts";
import { factLadder, tableHint, TABLE_MAX } from "./visuals.ts";

const ri = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]): T => arr[ri(0, arr.length - 1)];
const shuffle = <T>(arr: readonly T[]): T[] => {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = ri(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** "Add a ten first, then adjust" for a missing addend `a + ? = total`. Builds
 *  place-value sense and skips the second hard sum the count-to-ten method ends
 *  in. Falls back to counting on when the answer doesn't cross ten. */
function missingAddendHint(a: number, total: number): string {
  const ans = total - a;
  if (ans < 10) return `Count up from ${a} to ${total}. How many more?`;
  if (ans === 10) return `Add a ten! ${a} plus 10 lands right on ${total}.`;
  return `Add a ten first: ${a} plus 10 is ${a + 10}. How many more to reach ${total}?`;
}

// ---- spoken-number helpers ---------------------------------------------------
// ElevenLabs garbles bare digit runs ("8, 10, 12" comes out mangled), so spoken
// forms use WORDS for number sequences while the on-screen prompt keeps digits.
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
export function numberWords(n: number): string {
  if (!Number.isInteger(n) || n < -999_999 || n > 999_999) return String(n);
  if (n < 0) return "minus " + numberWords(-n);
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
  if (n < 1000) return ONES[Math.floor(n / 100)] + " hundred" + (n % 100 ? " " + numberWords(n % 100) : "");
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  return numberWords(thousands) + " thousand" + (rest ? " " + numberWords(rest) : "");
}
/** "counting by twos/fifties/hundreds" — the plural step name, spoken. */
const STEP_WORDS: Record<number, string> = {
  2: "twos", 3: "threes", 4: "fours", 5: "fives", 6: "sixes", 7: "sevens", 8: "eights", 9: "nines",
  10: "tens", 25: "twenty fives", 50: "fifties", 100: "hundreds",
};
const stepWords = (n: number): string => STEP_WORDS[n] ?? `${numberWords(n)}s`;
const lerp = (lo: number, hi: number, d: number) => Math.round(lo + (hi - lo) * Math.max(0, Math.min(1, d)));

const FRAC_SINGULAR: Record<number, string> = {
  2: "half", 3: "third", 4: "quarter", 5: "fifth", 6: "sixth",
  7: "seventh", 8: "eighth", 9: "ninth", 10: "tenth", 12: "twelfth",
};
const FRAC_PLURAL: Record<number, string> = {
  2: "halves", 3: "thirds", 4: "quarters", 5: "fifths", 6: "sixths",
  7: "sevenths", 8: "eighths", 9: "ninths", 10: "tenths", 12: "twelfths",
};
function fracWord(den: number, plural: boolean): string {
  if (plural) return FRAC_PLURAL[den] ?? `${den}ths`;
  return FRAC_SINGULAR[den] ?? `${den}th`;
}
function fracSpoken(num: number, den: number): string {
  return `${numberWords(num)} ${fracWord(den, num !== 1)}`;
}

const STORY_ICONS = ["berry", "star", "gem", "acorn"] as const;
type StoryIcon = (typeof STORY_ICONS)[number];
const ICON_PLURALS: Record<StoryIcon | "dot", string> = {
  dot: "dots", berry: "berries", star: "stars", gem: "gems", acorn: "acorns",
};

const capFirst = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);

export type TopicProblemDraft = ProblemDraft & { topicId: string; topicLabel: string };

// ---- gem-shop costume (serve sites only) -------------------------------------
// The dice roll lives HERE, not in problemForTopic: that function is also called
// to render example prompts for the LLM and inside uniqueness retry loops, which
// must not consume randomness or the no-repeat state.
const COSTUME_RATE = 0.4;
let lastServedCostumed = false;

/** Maybe dress an EXISTING problem in gem-shop clothes (spoken only — prompt,
 *  answer, and hint untouched), never twice in a row across served problems. */
export function maybeCostume<T extends ProblemDraft>(p: T, topic: Topic): T {
  if (lastServedCostumed || Math.random() >= COSTUME_RATE) {
    lastServedCostumed = false;
    return p;
  }
  const c = costume(p, topic.gen.kind);
  if (!c) { lastServedCostumed = false; return p; }
  lastServedCostumed = true;
  return { ...p, spoken: c.spoken };
}

/** Generate a problem for serving to the kid, possibly costumed. */
export function serveProblem(topic: Topic, difficulty: number): TopicProblemDraft {
  return maybeCostume(problemForTopic(topic, difficulty), topic);
}

export function problemForTopic(topic: Topic, difficulty: number): TopicProblemDraft {
  const d = Math.max(0, Math.min(1, difficulty));
  const g = topic.gen;
  const base = { skill: topic.legacySkill as ProblemDraft["skill"], difficulty: d, topicId: topic.id, topicLabel: topic.kidLabel };

  switch (g.kind) {
    case "add_sub": {
      const cap = Math.max(4, lerp(Math.ceil(g.max / 2), g.max, d));
      if (Math.random() < 0.5) {
        // addition: sum ≤ cap; when carry allowed and d high, prefer crossing ten
        let a: number, b: number;
        if (g.carry && cap > 10 && d > 0.6) { a = ri(4, 9); b = ri(Math.max(2, 11 - a), Math.min(9, cap - a)); }
        else { a = ri(1, cap - 1); b = ri(1, cap - a); }
        return { ...base, prompt: `${a} + ${b}`, spoken: `What is ${a} plus ${b}?`, answer: a + b, hint: addHint(a, b) };
      }
      const a = ri(2, cap), b = ri(1, a);
      return { ...base, prompt: `${a} − ${b}`, spoken: `What is ${a} minus ${b}?`, answer: a - b, hint: subHint(a, b) };
    }
    case "missing_addend": {
      const total = ri(Math.max(4, lerp(4, g.totalMax, d) - 3), lerp(5, g.totalMax, d));
      const a = ri(1, total - 1);
      const tenFrame: ProblemVisual | undefined = g.totalMax <= 10
        ? { kind: "ten_frame", frames: 1, a, showEmptyAsQuestion: total === 10 }
        : undefined;
      return {
        ...base,
        prompt: `${a} + ? = ${total}`,
        spoken: `${a} plus what makes ${total}?`,
        answer: total - a,
        hint: missingAddendHint(a, total),
        visual: tenFrame && d < 0.65 ? tenFrame : undefined,
        helpVisual: tenFrame,
      };
    }
    case "add3": {
      const cap = lerp(9, g.sumMax, d);
      const a = ri(1, Math.max(1, cap - 4)), b = ri(1, Math.max(1, cap - a - 2)), c = ri(1, Math.max(1, cap - a - b));
      return { ...base, prompt: `${a} + ${b} + ${c}`, spoken: `What is ${a} plus ${b} plus ${c}?`, answer: a + b + c,
        hint: `Add two first: ${a} plus ${b} is ${a + b}. Then add ${c} more.` };
    }
    case "next_number": {
      const n = d < 0.35
        ? ri(1, Math.min(15, g.max - 1))
        : ri(lerp(5, 40, d), lerp(20, g.max - 1, d));
      return { ...base, prompt: `${n}, then?`, spoken: `What number comes right after ${n}?`, answer: n + 1,
        hint: `Count on: ${n}, and one more.` };
    }
    case "skip": {
      const step = g.steps[ri(0, g.steps.length - 1)];
      const back = !!g.back && Math.random() < 0.5;
      // offset ⇒ start anywhere (a non-multiple); back ⇒ start high enough to land ≥0.
      const start = g.offset
        ? ri(back ? 4 * step + 1 : step + 1, Math.min(899 - (back ? 0 : 3 * step), 4 * step + 60))
        : step * ri(back ? 4 : 1, lerp(back ? 5 : 1, back ? 8 : 5, d));
      const dir = back ? -step : step;
      const seq = [start, start + dir, start + 2 * dir];
      return { ...base, prompt: `${seq.join(", ")}, ?`,
        spoken: `Keep counting ${back ? "back " : ""}by ${stepWords(step)}. ${seq.map(numberWords).join(", ")}. What comes next?`,
        answer: start + 3 * dir,
        hint: `${back ? "Take away" : "Add"} ${step} ${back ? "from" : "to"} the last number: ${seq[2]} ${back ? "minus" : "plus"} ${step}.` };
    }
    case "ten_more_less": {
      const steps = g.steps ?? [10];
      const step = steps[ri(0, steps.length - 1)];
      // Range must clear the step at low difficulty AND keep n+step ≤ 999.
      const hi = Math.min(Math.max(step * 2, lerp(Math.min(40, g.max), g.max, d)), 999 - step);
      const n = ri(step + 1, hi);
      const more = Math.random() < 0.5;
      return { ...base, prompt: `${n} ${more ? "+" : "−"} ${step}`,
        spoken: `What is ${step === 10 ? "ten" : step === 100 ? "a hundred" : step} ${more ? "more" : "less"} than ${n}?`,
        answer: more ? n + step : n - step,
        hint: `Only the ${step === 100 ? "hundreds" : "tens"} digit changes: it goes ${more ? "up" : "down"} by one.` };
    }
    case "compose_tens": {
      const tens = ri(1, lerp(3, g.tensMax, d)), ones = ri(0, 9);
      const blocks: ProblemVisual = { kind: "base_ten", hundreds: 0, tens, ones };
      return {
        ...base,
        prompt: `${tens} tens ${ones} ones`,
        spoken: `${tens} tens and ${ones} ones make what number?`,
        answer: tens * 10 + ones,
        hint: `${tens} tens is ${tens * 10}, then add ${ones} more.`,
        visual: d < 0.65 ? blocks : undefined,
        helpVisual: blocks,
      };
    }
    case "add_sub_tens": {
      const a = 10 * ri(1, lerp(3, 6, d));
      if (Math.random() < 0.5) {
        const b = 10 * ri(1, Math.min(9, Math.floor((90 - a) / 10)));
        return { ...base, prompt: `${a} + ${b}`, spoken: `What is ${a} plus ${b}?`, answer: a + b,
          hint: `Think in tens: ${a / 10} tens plus ${b / 10} tens.` };
      }
      const b = 10 * ri(1, a / 10);
      return { ...base, prompt: `${a} − ${b}`, spoken: `What is ${a} minus ${b}?`, answer: a - b,
        hint: `Think in tens: ${a / 10} tens take away ${b / 10} tens.` };
    }
    case "mul": case "mul_div": {
      const t = g.tables[ri(0, g.tables.length - 1)];
      // The multiplier's FLOOR rises with difficulty, so a hard problem is
      // actually a big product (he was mastering on 2×3 while 5×7 never showed).
      const top = g.maxFactor ?? 9;
      const k = ri(lerp(2, Math.max(2, top - 3), d), lerp(3, top, d));
      if (g.kind === "mul_div" && Math.random() < 0.4) {
        return { ...base, prompt: `${t * k} ÷ ${t}`, spoken: `What is ${t * k} divided by ${t}?`, answer: k,
          hint: `How many ${t}s make ${t * k}? Count by ${t}s.` };
      }
      return { ...base, prompt: `${t} × ${k}`, spoken: `What is ${t} times ${k}?`, answer: t * k,
        hint: `${k} groups of ${t}. Skip count by ${t}, ${k} times.` };
    }
    case "table": {
      // Difficulty fades the ladder, NOT the factor: every fact from ×2 to ×12
      // must get recall practice, so k is uniform at every level.
      const t = g.table;
      const k = ri(2, TABLE_MAX);
      const visual = factLadder(t, k, d);
      // Asking for help always brings up the WHOLE table (difficulty 0 = full),
      // so the hint can point at the fact right before this one.
      const helpVisual = factLadder(t, k, 0);
      return { ...base, prompt: `${t} × ${k}`, spoken: `What is ${t} times ${k}?`, answer: t * k,
        hint: tableHint(t, k, helpVisual), visual, helpVisual };
    }
    case "div": {
      const b = g.divisors[ri(0, g.divisors.length - 1)];
      const q = ri(lerp(2, Math.max(2, g.quotientMax - 2), d), Math.max(2, lerp(2, g.quotientMax, d)));
      return { ...base, prompt: `${b * q} ÷ ${b}`, spoken: `If you share ${b * q} berries between ${b} friends, how many does each get?`,
        answer: q, hint: `Count by ${b}s up to ${b * q}: how many jumps did that take?` };
    }

    // ---- expansion batch (2026-07-10) ----------------------------------------
    case "two_digit_ones": {
      const a = ri(11, lerp(30, 89, d));
      if (Math.random() < 0.5) {
        const b = ri(1, Math.min(9, 99 - a));
        return { ...base, prompt: `${a} + ${b}`, spoken: `What is ${a} plus ${b}?`, answer: a + b,
          hint: `Only the ones change (unless they spill over ten): ${a % 10} plus ${b}.` };
      }
      const b = ri(1, Math.min(9, a % 10 === 0 ? 9 : a % 10 + (d > 0.6 ? 9 - a % 10 : 0) || 9));
      const bb = Math.min(b, 9);
      return { ...base, prompt: `${a} − ${bb}`, spoken: `What is ${a} minus ${bb}?`, answer: a - bb,
        hint: `Count back ${bb} from ${a}, or take ${bb} from the ones.` };
    }
    case "add_within_100": {
      if (Math.random() < 0.5) {
        const a = ri(11, 89), b = ri(1, Math.min(9, 99 - a));
        return { ...base, prompt: `${a} + ${b}`, spoken: `What is ${a} plus ${b}?`, answer: a + b,
          hint: `Start at ${a} and count on ${b}.` };
      }
      const a = ri(11, 79);
      const b = 10 * ri(1, Math.floor((99 - a) / 10));
      return { ...base, prompt: `${a} + ${b}`, spoken: `What is ${a} plus ${b}?`, answer: a + b,
        hint: `Only the tens change: ${Math.floor(a / 10)} tens plus ${b / 10} tens, keep the ${a % 10}.` };
    }
    case "add_2d2d": {
      const a = ri(10, lerp(20, 70, d));
      if (Math.random() < 0.5) {
        const b = ri(10, Math.min(89, 99 - a));
        return { ...base, prompt: `${a} + ${b}`, spoken: `What is ${a} plus ${b}?`, answer: a + b,
          hint: `Add the tens first (${Math.floor(a / 10)}0 + ${Math.floor(b / 10)}0), then the ones.` };
      }
      const big = Math.max(a, ri(10, 99)), small = ri(10, big);
      return { ...base, prompt: `${big} − ${small}`, spoken: `What is ${big} minus ${small}?`, answer: big - small,
        hint: `Take away the tens first, then the ones.` };
    }
    case "missing_any": {
      const whole = ri(5, lerp(8, g.max, d));
      const part = ri(1, whole - 1);
      const form = ri(0, 3);
      if (form === 0) return { ...base, prompt: `${part} + ? = ${whole}`, spoken: `${part} plus what makes ${whole}?`,
        answer: whole - part, hint: missingAddendHint(part, whole) };
      if (form === 1) return { ...base, prompt: `? + ${part} = ${whole}`, spoken: `What plus ${part} makes ${whole}?`,
        answer: whole - part, hint: `It's the other part of ${whole}: take ${part} away from ${whole}.` };
      if (form === 2) return { ...base, prompt: `${whole} − ? = ${part}`, spoken: `${whole} minus what leaves ${part}?`,
        answer: whole - part, hint: `How far is it from ${part} up to ${whole}?` };
      return { ...base, prompt: `? − ${part} = ${whole - part}`, spoken: `What number minus ${part} leaves ${whole - part}?`,
        answer: whole, hint: `Put the parts back together: ${part} plus ${whole - part}.` };
    }
    case "compare_pick": {
      const lo = ri(1, Math.max(2, lerp(5, g.max, d)) - 1);
      const hi = ri(lo + 1, Math.max(lo + 1, lerp(5, g.max, d)));
      const bigger = Math.random() < 0.5;
      const [x, y] = Math.random() < 0.5 ? [lo, hi] : [hi, lo];
      const ans = bigger ? Math.max(x, y) : Math.min(x, y);
      return {
        ...base,
        prompt: `${bigger ? "Bigger" : "Smaller"}: ${x} or ${y}?`,
        spoken: `Which number is ${bigger ? "bigger" : "smaller"}, ${x} or ${y}?`,
        answer: ans,
        input: {
          kind: "choice",
          options: [
            { value: String(x), label: String(x) },
            { value: String(y), label: String(y) },
          ],
          correctValue: String(ans),
        },
        hint: g.max > 10
          ? `Look at the tens first: more tens means a bigger number.`
          : `Count up, the number you say later is bigger.`,
      };
    }
    case "compose_hundreds": {
      const h = ri(1, lerp(3, 9, d)), t = ri(0, 9), o = ri(0, 9);
      const blocks: ProblemVisual = { kind: "base_ten", hundreds: h, tens: t, ones: o };
      return {
        ...base,
        prompt: `${h} hundreds ${t} tens ${o} ones`,
        spoken: `${h} hundreds, ${t} tens, and ${o} ones make what number?`,
        answer: h * 100 + t * 10 + o,
        hint: `${h} hundreds is ${h * 100}, add ${t * 10}, then ${o} more.`,
        visual: d < 0.65 ? blocks : undefined,
        helpVisual: blocks,
      };
    }
    case "coins": {
      // 1-2 coin types, totals ≤ 99¢. Higher difficulty mixes types and uses quarters.
      const kinds: readonly { name: "penny" | "nickel" | "dime" | "quarter"; v: number }[] = d < 0.4
        ? [{ name: "dime", v: 10 }, { name: "nickel", v: 5 }, { name: "penny", v: 1 }]
        : [{ name: "quarter", v: 25 }, { name: "dime", v: 10 }, { name: "nickel", v: 5 }, { name: "penny", v: 1 }];
      const a = kinds[ri(0, kinds.length - 1)];
      const useTwo = d > 0.3 && Math.random() < 0.7;
      const b = useTwo ? kinds.filter((k) => k.name !== a.name)[ri(0, kinds.length - 2)] : null;
      const na = ri(1, Math.min(3, Math.floor(60 / a.v)) || 1);
      const nb = b ? ri(1, Math.min(4, Math.floor((99 - na * a.v) / b.v)) || 1) : 0;
      const plural = (c: { name: string }) => (c.name === "penny" ? "pennies" : `${c.name}s`);
      const part = (n: number, c: { name: string }) => `${n} ${n > 1 ? plural(c) : c.name}`;
      const prompt = b && nb > 0 ? `${part(na, a)} + ${part(nb, b)} = ?¢` : `${part(na, a)} = ?¢`;
      const answer = na * a.v + (b ? nb * b.v : 0);
      const coinList: ("penny" | "nickel" | "dime" | "quarter")[] = [
        ...Array.from({ length: na }, () => a.name),
        ...(b && nb > 0 ? Array.from({ length: nb }, () => b.name) : []),
      ];
      return {
        ...base,
        prompt,
        answer,
        spoken: `How many cents is ${part(na, a)}${b && nb > 0 ? ` and ${part(nb, b)}` : ""}?`,
        hint: `Count the ${plural(a)} by ${a.v}s${b && nb > 0 ? `, then add the ${plural(b)} by ${b.v}s` : ""}.`,
        visual: { kind: "coins", coins: coinList },
      };
    }
    case "money_sum": {
      if (Math.random() < 0.5) {
        const coin = Math.random() < 0.5 ? { name: "nickel", v: 5 } : { name: "dime", v: 10 };
        const n = ri(2, lerp(3, 9, d));
        return { ...base, prompt: `How many ${coin.name}s make ${n * coin.v}¢?`,
          spoken: `How many ${coin.name}s do you need to make ${n * coin.v} cents?`,
          answer: n, hint: `Count by ${coin.v}s until you reach ${n * coin.v}.` };
      }
      const need = 5 * ri(4, lerp(6, 18, d));
      const have = 5 * ri(1, need / 5 - 1);
      return { ...base, prompt: `${have}¢ + ?¢ = ${need}¢`,
        spoken: `You have ${have} cents and need ${need} cents. How many more cents?`,
        answer: need - have, hint: `Count up from ${have} to ${need}, try jumps of 5 or 10.` };
    }
    case "round_to": {
      const base10 = g.bases[d > 0.55 && g.bases.length > 1 ? 1 : 0];
      let n = 0;
      do { n = ri(base10 + 1, base10 === 10 ? 94 : 949); } while (n % base10 === 0);
      const answer = Math.round(n / base10) * base10;
      return { ...base, prompt: `Round ${n} to the nearest ${base10}`,
        spoken: `Round ${n} to the nearest ${base10 === 10 ? "ten" : "hundred"}.`,
        answer,
        hint: `Which ${base10 === 10 ? "ten" : "hundred"} is ${n} closest to, ${Math.floor(n / base10) * base10} or ${Math.ceil(n / base10) * base10}?` };
    }

    // ---- expansion batch (2026-09-08) ----------------------------------------
    case "estimate_sum": {
      // Round each to the nearest ten, then add: 48 + 31 rounds to 50 + 30 = 80.
      const a = ri(11, lerp(48, 88, d)), b = ri(11, Math.min(88, 99 - a));
      const ra = Math.round(a / 10) * 10, rb = Math.round(b / 10) * 10;
      return { ...base, prompt: `Round each to nearest 10, then add: ${a} + ${b}`,
        spoken: `Round each number to the nearest ten, then add. What is ${a} plus ${b} after rounding each to the nearest ten?`,
        answer: ra + rb,
        hint: `${a} rounds to ${ra}, and ${b} rounds to ${rb}. Now add the tens: ${ra} plus ${rb}.` };
    }
    case "add_sub_3d": {
      if (g.op === "add") {
        const a = ri(100, lerp(300, 900, d));
        const b = d < 0.5 ? 10 * ri(1, Math.min(9, Math.floor((999 - a) / 10))) : ri(10, Math.min(99, 999 - a));
        return { ...base, prompt: `${a} + ${b}`, spoken: `What is ${a} plus ${b}?`, answer: a + b,
          hint: b % 10 === 0
            ? `Only the tens change: ${a} plus ${b / 10} tens. The ${a % 10} ones stay.`
            : `Add the tens first: ${a} plus ${Math.floor(b / 10) * 10} is ${a + Math.floor(b / 10) * 10}. Then add ${b % 10} more.` };
      }
      const a = ri(120, lerp(400, 999, d));
      const b = d < 0.5 ? 10 * ri(1, Math.min(9, Math.floor((a - 100) / 10))) : ri(10, Math.min(99, a - 100));
      return { ...base, prompt: `${a} − ${b}`, spoken: `What is ${a} minus ${b}?`, answer: a - b,
        hint: b % 10 === 0
          ? `Only the tens change: ${a} take away ${b / 10} tens. The ${a % 10} ones stay.`
          : `Take the tens first: ${a} minus ${Math.floor(b / 10) * 10} is ${a - Math.floor(b / 10) * 10}. Then take ${b % 10} more.` };
    }
    case "missing_factor": {
      const top = lerp(5, g.maxFactor, d);
      const a = ri(2, top), b = ri(2, top), prod = a * b;
      const form = Math.random();
      if (form < 0.4) return { ...base, prompt: `${a} × ? = ${prod}`, spoken: `${a} times what makes ${prod}?`, answer: b,
        hint: `Count by ${a}s up to ${prod}: how many jumps did it take?` };
      if (form < 0.7) return { ...base, prompt: `? × ${b} = ${prod}`, spoken: `What times ${b} makes ${prod}?`, answer: a,
        hint: `Count by ${b}s up to ${prod}: how many jumps did it take?` };
      return { ...base, prompt: `${prod} ÷ ? = ${a}`, spoken: `${prod} divided by what makes ${a}?`, answer: b,
        hint: `${a} groups make ${prod}. Count by ${a}s up to ${prod} and count the jumps.` };
    }
    case "mul_2d1d": {
      const b = ri(2, lerp(4, 9, d));
      const a = ri(11, Math.min(lerp(25, 99, d), Math.floor(999 / b)));
      const tens = Math.floor(a / 10) * 10, ones = a % 10;
      return { ...base, prompt: `${a} × ${b}`, spoken: `What is ${a} times ${b}?`, answer: a * b,
        hint: `Split ${a} into ${tens} and ${ones}. ${tens} times ${b} is ${tens * b}, and ${ones} times ${b} is ${ones * b}. Add them.` };
    }
    case "div_rem": {
      const b = ri(2, lerp(4, g.maxDivisor, d)), q = ri(2, lerp(4, 9, d)), r = ri(1, b - 1);
      const n = q * b + r;
      return { ...base, prompt: `${n} ÷ ${b}: how many left over?`,
        spoken: `Share ${n} into groups of ${b}. How many are left over?`, answer: r,
        hint: `Count by ${b}s but do not pass ${n}: you stop at ${q * b}. ${n} minus ${q * b} is the leftover.` };
    }
    case "frac_of": {
      const eligible = g.nonUnit ? g.dens.filter((x) => x >= 3) : g.dens;
      const pool = eligible.length ? eligible : g.dens;
      const dens = pool.slice(0, Math.max(1, lerp(2, pool.length, d)));
      const den = dens[ri(0, dens.length - 1)];
      const unit = ri(2, lerp(5, 12, d)), n = den * unit;
      const singular = fracWord(den, false);
      const plural = fracWord(den, true);
      if (g.nonUnit || (d > 0.6 && den > 2 && Math.random() < 0.5)) {
        const k = ri(2, den - 1);
        return {
          ...base,
          prompt: `${k}/${den} of ${n}`,
          spoken: `What is ${numberWords(k)} ${plural} of ${n}?`,
          answer: k * unit,
          hint: `First find one ${singular}: ${n} divided by ${den} is ${unit}. Then take ${k} of them: ${unit} times ${k}.`,
        };
      }
      return {
        ...base,
        prompt: `1/${den} of ${n}`,
        spoken: `What is one ${singular} of ${n}?`,
        answer: unit,
        hint: `One ${singular} means split into ${den} equal parts. ${n} divided by ${den}.`,
      };
    }
    case "double_half": {
      if (Math.random() < 0.5) {
        const n = ri(5, lerp(25, g.max, d)), tens = Math.floor(n / 10) * 10, ones = n % 10;
        return { ...base, prompt: `Double ${n}`, spoken: `What is double ${n}?`, answer: 2 * n,
          hint: tens ? `Double the tens and the ones: double ${tens} is ${2 * tens}, double ${ones} is ${2 * ones}. Add them.` : `${n} plus ${n}.` };
      }
      const n = 2 * ri(3, lerp(20, g.max, d));
      // Split into hundreds, tens, ones; halve each; add. Every part halves to a
      // whole number (n is even, and any tens halve to a multiple of 5).
      const parts = [Math.floor(n / 100) * 100, Math.floor((n % 100) / 10) * 10, n % 10].filter((v) => v > 0);
      const hint = parts.length > 1
        ? `Split ${n} into ${parts.join(" and ")}. ${parts.map((v) => `Half of ${v} is ${v / 2}`).join(", ")}. Add them.`
        : n >= 10
          ? `${n} is ${n / 10} tens. Half of ${n / 10} tens, then say it as a number.` // never states the answer
          : `Half of ${n} means two equal shares.`;
      return { ...base, prompt: `Half of ${n}`, spoken: `What is half of ${n}?`, answer: n / 2, hint };
    }
    case "change_from": {
      const from = d < 0.4 ? 50 : 100;
      const price = 5 * ri(1, from / 5 - 1);
      const nextTen = Math.ceil(price / 10) * 10;
      return { ...base, prompt: `Pay ${from}¢ for ${price}¢. How much change?`,
        spoken: `You pay with ${from} cents for something that costs ${price} cents. How much change do you get?`,
        answer: from - price,
        hint: nextTen === price || nextTen === from
          ? `Count up from ${price} to ${from} in tens.`
          : `Count up: ${price} to ${nextTen} is ${nextTen - price}, then ${nextTen} to ${from} is ${from - nextTen}. Add the two jumps.` };
    }
    case "time_minutes": {
      if (Math.random() < 0.4) {
        const h = ri(1, lerp(2, 5, d));
        return { ...base, prompt: `Minutes in ${h} hour${h > 1 ? "s" : ""}?`,
          spoken: `How many minutes are in ${h} hour${h > 1 ? "s" : ""}?`, answer: 60 * h,
          hint: h === 1 ? `One hour is 60 minutes.` : `One hour is 60 minutes. Count by 60s ${h} times.` };
      }
      const hr = ri(1, 12), m1 = 5 * ri(0, 6);
      const maxJumps = Math.max(1, Math.min(lerp(5, 11, d), (60 - m1) / 5)); // never past the hour
      const dur = 5 * ri(1, maxJumps), m2 = m1 + dur;
      const end = m2 >= 60 ? `${hr === 12 ? 1 : hr + 1}:00` : `${hr}:${String(m2).padStart(2, "0")}`;
      const start = `${hr}:${String(m1).padStart(2, "0")}`;
      return { ...base, prompt: `From ${start} to ${end}: how many minutes?`,
        spoken: `From ${start.replace(":", " ")} to ${end.replace(":00", " o'clock").replace(":", " ")}. How many minutes is that?`,
        answer: dur,
        hint: `Count by 5s from ${m1 || "the hour"} up to ${m2 >= 60 ? "60" : m2}. Each 5 is one jump on the clock.` };
    }
    case "perimeter_rect": {
      if (d < 0.35) {
        const sq = ri(2, 9);
        return {
          ...base,
          prompt: `Square (side ${sq}): distance all around?`,
          spoken: `A square has sides of ${sq}. How far is it all the way around?`,
          answer: 4 * sq,
          hint: `A square has 4 equal sides. Count by ${sq}s four times.`,
          visual: { kind: "array_grid", rows: sq, cols: sq, mode: "perimeter" },
        };
      }
      const w = ri(2, lerp(6, 12, d)), h = ri(1, lerp(5, 10, d));
      return {
        ...base,
        prompt: `Rectangle (${w} by ${h}): distance all around?`,
        spoken: `A rectangle is ${w} long and ${h} wide. How far is it all the way around?`,
        answer: 2 * (w + h),
        hint: `Add all four sides: ${w} plus ${h} plus ${w} plus ${h}. Or add ${w} and ${h}, then double it.`,
        visual: { kind: "array_grid", rows: h, cols: w, mode: "perimeter" },
      };
    }
    case "area_tiles": {
      const r = ri(2, lerp(5, 10, d)), c = ri(2, lerp(5, 10, d));
      return {
        ...base,
        prompt: `${r} rows of ${c} tiles, total?`,
        spoken: `A floor has ${r} rows with ${c} tiles in each row. How many tiles in all?`,
        answer: r * c,
        hint: `Count by ${c}s, one for each row: ${r} jumps. That is ${r} times ${c}.`,
        visual: { kind: "array_grid", rows: r, cols: c, mode: "tiles" },
      };
    }
    case "odd_pick": {
      const wantOdd = Math.random() < 0.5;
      const cap = lerp(12, 30, d);
      const target = ri(1, Math.floor(cap / 2)) * 2 - (wantOdd ? 1 : 0);
      const others: number[] = [];
      while (others.length < 2) {
        const n = ri(1, Math.floor(cap / 2)) * 2 - (wantOdd ? 0 : 1);
        if (n !== others[0]) others.push(n);
      }
      const nums = shuffle([target, ...others]);
      return {
        ...base,
        prompt: `${wantOdd ? "Odd" : "Even"} one: ${nums.join(", ")}`,
        spoken: `Which of these is ${wantOdd ? "odd" : "even"}: ${nums.map(numberWords).join(", ")}?`,
        answer: target,
        input: {
          kind: "choice",
          options: nums.map((n) => ({ value: String(n), label: String(n) })),
          correctValue: String(target),
        },
        hint: `Even numbers can be split into two equal teams, ${wantOdd ? "the odd one always has one left over" : "no leftovers"}. Check the last digit: 0, 2, 4, 6, 8 are even.`,
      };
    }

    // ---- Wave 1: Early-years visual foundations (ages 3 to 6) ----------------
    case "subitise": {
      const count = ri(1, Math.min(g.max, 10));
      const icon = pick(["dot", "berry", "star"] as const);
      const word = ICON_PLURALS[icon];
      return {
        ...base,
        prompt: `How many ${word}?`,
        spoken: `Quick look! How many ${word} do you see?`,
        answer: count,
        visual: { kind: "dot_count", count, layout: count <= 6 ? "dice" : "array", icon },
        hint: `Spot the pattern quickly, or point and count each one.`,
      };
    }
    case "count_objects": {
      const hi = Math.max(g.min, lerp(Math.min(g.min + 3, g.max), g.max, d));
      const count = ri(g.min, hi);
      const layout = d < 0.4 ? "line" : d < 0.75 ? "array" : "scattered";
      const icon = pick(STORY_ICONS);
      const word = ICON_PLURALS[icon];
      return {
        ...base,
        prompt: `How many ${word}?`,
        spoken: `Count carefully! How many ${word} are there?`,
        answer: count,
        visual: { kind: "dot_count", count, layout, icon },
        hint: `Point to each one as you count, one, two, three, without skipping any.`,
      };
    }
    case "compare_groups": {
      const cap = Math.max(3, lerp(Math.min(5, g.max), g.max, d));
      const left = ri(1, cap);
      let right = ri(1, cap);
      while (right === left) right = ri(1, cap);
      const askMore = Math.random() < 0.5;
      const leftWins = askMore ? left > right : left < right;
      const correctValue = leftWins ? "left" : "right";
      const correctLabel = leftWins ? "Left" : "Right";
      const correctCount = leftWins ? left : right;
      const icon = pick(STORY_ICONS);
      return {
        ...base,
        prompt: `Which group has ${askMore ? "more" : "fewer"}?`,
        spoken: `Look at both groups. Which side has ${askMore ? "more" : "fewer"}, Left or Right?`,
        answer: correctCount,
        answerText: correctLabel,
        input: {
          kind: "choice",
          options: [
            { value: "left", label: "Left" },
            { value: "right", label: "Right" },
          ],
          correctValue,
        },
        visual: { kind: "group_ops", mode: "compare", left, right, icon, labels: ["Left", "Right"] },
        hint: `Count the left group, then count the right group. Pick the ${askMore ? "bigger" : "smaller"} side.`,
      };
    }
    case "one_more": {
      const cap = Math.max(2, lerp(Math.min(6, g.max - 1), g.max - 1, d));
      const n = ri(1, cap);
      return {
        ...base,
        prompt: `One more than ${n}?`,
        spoken: `What number is one more than ${n}?`,
        answer: n + 1,
        visual: { kind: "ten_frame", frames: n >= 10 ? 2 : 1, a: n, b: 1 },
        hint: `Start at ${n} and say the very next counting number.`,
      };
    }
    case "parts_of_ten": {
      const total = Math.random() < 0.55 ? g.max : ri(4, g.max);
      const a = ri(1, total - 1);
      return {
        ...base,
        prompt: `${a} and ? make ${total}`,
        spoken: `${a} and how many more make ${total}?`,
        answer: total - a,
        visual: { kind: "ten_frame", frames: 1, a, showEmptyAsQuestion: total === 10 },
        hint: `Count on from ${a} up to ${total}. How many more did you add?`,
      };
    }
    case "visual_add_sub": {
      const cap = Math.max(3, lerp(Math.min(5, g.max), g.max, d));
      const icon = pick(STORY_ICONS);
      if (g.op === "add") {
        const a = ri(1, cap - 1);
        const b = ri(1, cap - a);
        return {
          ...base,
          prompt: `${a} + ${b}`,
          spoken: `Put ${a} and ${b} together. How many altogether?`,
          answer: a + b,
          visual: { kind: "group_ops", mode: "combine", left: a, right: b, icon },
          hint: `Start with ${a} and keep counting on ${b} more.`,
        };
      }
      const a = ri(2, cap);
      const b = ri(1, a - 1);
      return {
        ...base,
        prompt: `${a} − ${b}`,
        spoken: `Start with ${a} and take away ${b}. How many are left?`,
        answer: a - b,
        visual: { kind: "group_ops", mode: "take_away", left: a, right: b, icon },
        hint: `Count the ones that are still left. Start at ${a} and count back ${b}.`,
      };
    }
    case "order_pick": {
      const cap = g.max <= 20 ? lerp(10, g.max, d) : lerp(250, g.max, d);
      const picked = new Set<number>();
      while (picked.size < 3) picked.add(ri(1, Math.max(5, cap)));
      const nums = shuffle([...picked]);
      const wantBig = Math.random() < 0.5;
      const ans = wantBig ? Math.max(...nums) : Math.min(...nums);
      return {
        ...base,
        prompt: `Which is ${wantBig ? "biggest" : "smallest"}?`,
        spoken: `Look at ${nums.map(numberWords).join(", ")}. Which number is the ${wantBig ? "biggest" : "smallest"}?`,
        answer: ans,
        answerText: String(ans),
        input: {
          kind: "choice",
          options: nums.map((n) => ({ value: String(n), label: String(n) })),
          correctValue: String(ans),
        },
        hint: g.max > 100
          ? `Compare the hundreds digit first, then the tens, then the ones.`
          : `Think of counting in order. The ${wantBig ? "biggest" : "smallest"} number comes ${wantBig ? "last" : "first"}.`,
      };
    }
    case "teen_compose": {
      const ones = ri(1, 9);
      return {
        ...base,
        prompt: `10 and ${ones} more`,
        spoken: `One full ten and ${ones} more makes what number?`,
        answer: 10 + ones,
        visual: { kind: "ten_frame", frames: 2, a: 10, b: ones },
        hint: `The top frame is a full 10. Count on ${ones} more from 10.`,
      };
    }
    case "make_ten_blocks": {
      if (g.mode === "tens") {
        const k = ri(1, lerp(4, 9, d));
        return {
          ...base,
          prompt: `${k} ${k === 1 ? "ten" : "tens"} = ? ones`,
          spoken: `How many ones are in ${k} ${k === 1 ? "ten" : "tens"}?`,
          answer: k * 10,
          visual: { kind: "base_ten", hundreds: 0, tens: k, ones: 0, highlight: "tens" },
          hint: `Each ten rod holds 10 ones. Count by tens ${k} ${k === 1 ? "time" : "times"}.`,
        };
      }
      const h = ri(1, lerp(4, 9, d));
      return {
        ...base,
        prompt: `${h} ${h === 1 ? "hundred" : "hundreds"} = ? tens`,
        spoken: `How many tens make ${h * 100}?`,
        answer: h * 10,
        visual: { kind: "base_ten", hundreds: h, tens: 0, ones: 0, highlight: "hundreds" },
        hint: `Each hundred flat is made of 10 tens. Count by tens ${h} ${h === 1 ? "time" : "times"}.`,
      };
    }
    case "half_visual": {
      if (Math.random() < 0.72) {
        const half = ri(1, lerp(5, 8, d));
        const even = 2 * half;
        const icon = pick(STORY_ICONS);
        return {
          ...base,
          prompt: `Half of ${even}?`,
          spoken: `Share ${even} into two equal groups. How many are in one half?`,
          answer: half,
          visual: { kind: "group_ops", mode: "equal_groups", left: even, groups: 2, perGroup: half, icon },
          hint: `Halves are two equal shares. Count how many are in just one of the two groups.`,
        };
      }
      const shape = Math.random() < 0.5 ? "circle" : "bar";
      return {
        ...base,
        prompt: `How many equal parts make halves?`,
        spoken: `Look at this shape split in half. How many equal parts make halves?`,
        answer: 2,
        visual: { kind: "fraction_model", shape, parts: 2, shaded: 1 },
        hint: `Count all the equal pieces that make up the whole shape.`,
      };
    }

    // ---- Wave 2: Upper-elementary expansion (ages 7 to 11) -------------------
    case "group_count": {
      const step = pick(g.steps);
      const groups = ri(2, lerp(5, 10, d));
      const icon = pick(STORY_ICONS);
      return {
        ...base,
        prompt: `${groups} groups of ${step}`,
        spoken: `Count by ${stepWords(step)}. What is ${groups} groups of ${step}?`,
        answer: groups * step,
        visual: { kind: "group_ops", mode: "equal_groups", left: groups, groups, perGroup: step, icon },
        hint: `Skip count by ${step}s, ${groups} times.`,
      };
    }
    case "rename_tens": {
      const t = ri(2, lerp(5, 9, d));
      const o = ri(0, 9);
      return {
        ...base,
        prompt: `${t} tens ${o} ones = ${t - 1} tens ? ones`,
        spoken: `Trade one ten for ten ones. ${t} tens and ${o} ones equals ${t - 1} tens and how many ones?`,
        answer: o + 10,
        visual: { kind: "base_ten", hundreds: 0, tens: t, ones: o },
        hint: `Break one ten rod into 10 ones, then add the ${o} ones you already have.`,
      };
    }
    case "mental_3d": {
      const place = pick([1, 10, 100] as const);
      if (Math.random() < 0.5) {
        const a = ri(105, Math.min(999 - place, lerp(450, 880, d)));
        const maxJump = Math.min(9, Math.floor((999 - a) / place));
        const b = place * ri(1, Math.max(1, maxJump));
        return {
          ...base,
          prompt: `${a} + ${b}`,
          spoken: `What is ${a} plus ${b}?`,
          answer: a + b,
          hint: place === 100
            ? `Add ${b / 100} to the hundreds digit of ${a}.`
            : place === 10
              ? `Add ${b / 10} tens to ${a}, keeping the ones the same.`
              : `Count on ${b} ones from ${a}.`,
        };
      }
      const a = ri(Math.max(120, place + 100), lerp(550, 989, d));
      const maxJump = Math.min(9, Math.floor((a - 100) / place));
      const b = place * ri(1, Math.max(1, maxJump));
      return {
        ...base,
        prompt: `${a} − ${b}`,
        spoken: `What is ${a} minus ${b}?`,
        answer: a - b,
        hint: place === 100
          ? `Take ${b / 100} away from the hundreds digit of ${a}.`
          : place === 10
            ? `Take ${b / 10} tens away from ${a}, keeping the ones the same.`
            : `Count back ${b} ones from ${a}.`,
      };
    }
    case "add4_2d": {
      const count = d < 0.45 ? 3 : 4;
      const hi = lerp(24, 45, d);
      const nums = Array.from({ length: count }, () => ri(10, hi));
      const total = nums.reduce((s, x) => s + x, 0);
      return {
        ...base,
        prompt: nums.join(" + "),
        spoken: `What is ${nums.join(" plus ")}?`,
        answer: total,
        hint: `Add the first two: ${nums[0]} plus ${nums[1]} is ${nums[0] + nums[1]}. Then add the rest one at a time.`,
      };
    }
    case "add_sub_4d": {
      if (Math.random() < 0.5) {
        const a = ri(1000, lerp(3000, 6500, d));
        const b = ri(250, lerp(1500, 3400, d));
        return {
          ...base,
          prompt: `${a} + ${b}`,
          spoken: `What is ${a} plus ${b}?`,
          answer: a + b,
          hint: `Line up the places and add ones, then tens, then hundreds, then thousands.`,
        };
      }
      const a = ri(1500, lerp(4500, 9500, d));
      const b = ri(250, Math.min(a - 100, lerp(1500, 4900, d)));
      return {
        ...base,
        prompt: `${a} − ${b}`,
        spoken: `What is ${a} minus ${b}?`,
        answer: a - b,
        hint: `Subtract column by column starting from the ones, borrowing when needed.`,
      };
    }
    case "thousand_more_less": {
      const n = ri(1100, lerp(4500, 8900, d));
      const more = Math.random() < 0.5;
      return {
        ...base,
        prompt: `${n} ${more ? "+" : "−"} 1000`,
        spoken: `What is one thousand ${more ? "more" : "less"} than ${n}?`,
        answer: more ? n + 1000 : n - 1000,
        hint: `Only the thousands digit changes: it moves ${more ? "up" : "down"} by one.`,
      };
    }
    case "round_large": {
      const base10 = d < 0.35 ? pick([10, 100] as const) : pick([10, 100, 1000] as const);
      const lo = base10 === 10 ? 101 : 1001;
      const hi = base10 === 10 ? 999 : base10 === 100 ? 8999 : 9499;
      let n = 0;
      do { n = ri(lo, hi); } while (n % base10 === 0);
      const ans = Math.round(n / base10) * base10;
      const placeWord = base10 === 10 ? "ten" : base10 === 100 ? "hundred" : "thousand";
      return {
        ...base,
        prompt: `Round ${n} to the nearest ${base10}`,
        spoken: `Round ${n} to the nearest ${placeWord}.`,
        answer: ans,
        hint: `Check the digit right after the ${placeWord}s place. Five or more rounds up, four or less rounds down.`,
      };
    }
    case "negative_step": {
      const a = ri(0, lerp(4, 7, d));
      const maxJump = Math.min(10, a + lerp(5, 9, d));
      const b = ri(a + 1, Math.max(a + 1, maxJump));
      const ans = a - b;
      return {
        ...base,
        prompt: `${a} − ${b}`,
        spoken: `Start at ${a} and count back ${b}. Where do you land?`,
        answer: ans,
        input: { kind: "numeric", allowNegative: true },
        visual: { kind: "number_line", min: -10, max: 10, step: 2, hopFrom: a, hopBy: -b },
        hint: `Jump back ${a} to reach 0, then jump ${b - a} more below zero into negative numbers.`,
      };
    }
    case "array_mul": {
      const rows = ri(2, lerp(5, 8, d));
      const cols = ri(2, lerp(5, 9, d));
      return {
        ...base,
        prompt: `${rows} rows of ${cols}`,
        spoken: `How many dots are in ${rows} rows of ${cols}?`,
        answer: rows * cols,
        visual: { kind: "array_grid", rows, cols, mode: "dots" },
        hint: `Skip count by ${cols}s for each of the ${rows} rows.`,
      };
    }
    case "mental_mul_div": {
      const roll = Math.random();
      if (roll < 0.16) {
        const n = ri(2, 25);
        return {
          ...base,
          prompt: `${n} × 0`,
          spoken: `What is ${n} times zero?`,
          answer: 0,
          hint: `Any number multiplied by zero makes zero.`,
        };
      }
      if (roll < 0.32) {
        const n = ri(2, 50);
        return {
          ...base,
          prompt: `${n} × 1`,
          spoken: `What is ${n} times one?`,
          answer: n,
          hint: `One group of any number is just that same number.`,
        };
      }
      if (roll < 0.48) {
        const n = ri(2, 50);
        return {
          ...base,
          prompt: `${n} ÷ 1`,
          spoken: `What is ${n} divided by one?`,
          answer: n,
          hint: `Dividing any number by 1 leaves it unchanged.`,
        };
      }
      const a = ri(2, 5);
      const b = ri(2, lerp(4, 6, d));
      const c = ri(2, lerp(4, 7, d));
      return {
        ...base,
        prompt: `${a} × ${b} × ${c}`,
        spoken: `What is ${a} times ${b} times ${c}?`,
        answer: a * b * c,
        hint: `Multiply two easy factors first: ${a} times ${b} is ${a * b}. Then multiply by ${c}.`,
      };
    }
    case "mul_3d1d": {
      const b = ri(2, lerp(5, 9, d));
      const a = d < 0.3 ? ri(25, 99) : ri(102, lerp(350, 899, d));
      const hundreds = Math.floor(a / 100) * 100;
      const tens = Math.floor((a % 100) / 10) * 10;
      const ones = a % 10;
      return {
        ...base,
        prompt: `${a} × ${b}`,
        spoken: `What is ${a} times ${b}?`,
        answer: a * b,
        hint: hundreds
          ? `Split ${a} into ${hundreds}, ${tens}, and ${ones}. Multiply each part by ${b}, then add them.`
          : `Split ${a} into ${tens} and ${ones}. Multiply each part by ${b}, then add them.`,
      };
    }
    case "mul_2d2d": {
      const a = ri(12, lerp(28, 68, d));
      const b = ri(11, lerp(22, 46, d));
      const bt = Math.floor(b / 10) * 10;
      const bo = b % 10;
      return {
        ...base,
        prompt: `${a} × ${b}`,
        spoken: `What is ${a} times ${b}?`,
        answer: a * b,
        hint: `Split ${b} into ${bt} and ${bo}. Find ${a} times ${bt} and ${a} times ${bo}, then add them.`,
      };
    }
    case "short_div": {
      const b = ri(3, lerp(6, 9, d));
      const qMin = Math.max(12, Math.ceil(100 / b));
      const qMax = Math.min(lerp(35, 110, d), Math.floor(999 / b));
      const q = ri(qMin, Math.max(qMin, qMax));
      const n = b * q;
      return {
        ...base,
        prompt: `${n} ÷ ${b}`,
        spoken: `What is ${n} divided by ${b}?`,
        answer: q,
        hint: `Use short division: see how many ${b}s fit into the leading digits, carry any remainder, then divide the ones.`,
      };
    }
    case "factor_pair": {
      if (Math.random() < 0.5) {
        const composites = [12, 16, 18, 20, 24, 28, 30, 32, 36, 40, 42, 45, 48, 54, 56, 60];
        const n = pick(composites);
        const trueFactors: number[] = [];
        const nonFactors: number[] = [];
        for (let f = 2; f <= Math.min(12, n - 1); f++) {
          if (n % f === 0) trueFactors.push(f);
          else nonFactors.push(f);
        }
        const ans = pick(trueFactors);
        const distractors = shuffle(nonFactors).slice(0, 3);
        const opts = shuffle([ans, ...distractors]);
        return {
          ...base,
          prompt: `Which is a factor of ${n}?`,
          spoken: `Which of these numbers is a factor of ${n}?`,
          answer: ans,
          answerText: String(ans),
          input: {
            kind: "choice",
            options: opts.map((v) => ({ value: String(v), label: String(v) })),
            correctValue: String(ans),
          },
          hint: `A factor of ${n} divides ${n} evenly with zero left over.`,
        };
      }
      const a = ri(2, lerp(6, 9, d));
      const b = ri(2, lerp(6, 12, d));
      const n = a * b;
      return {
        ...base,
        prompt: `${a} × ? = ${n}`,
        spoken: `${a} times what number makes ${n}?`,
        answer: b,
        hint: `Divide ${n} by ${a} to find the matching factor.`,
      };
    }
    case "square_cube": {
      if (d > 0.35 && Math.random() < 0.4) {
        const n = ri(2, lerp(4, 6, d));
        return {
          ...base,
          prompt: `${n}³`,
          spoken: `What is ${n} cubed?`,
          answer: n * n * n,
          hint: `${n} cubed means ${n} times ${n} times ${n}. Start with ${n} times ${n} equals ${n * n}.`,
        };
      }
      const n = ri(2, lerp(7, 12, d));
      return {
        ...base,
        prompt: `${n}²`,
        spoken: `What is ${n} squared?`,
        answer: n * n,
        hint: `${n} squared means ${n} times ${n}.`,
      };
    }
    case "halves_quarters_eighths": {
      const parts = pick(d < 0.35 ? ([2, 4] as const) : ([2, 4, 8] as const));
      const shaded = ri(1, parts - 1);
      const shape = Math.random() < 0.5 ? "circle" : "bar";
      const text = `${shaded}/${parts}`;
      return {
        ...base,
        prompt: `What fraction is shaded?`,
        spoken: `Look at the shape. What fraction is shaded?`,
        answer: Number((shaded / parts).toFixed(4)),
        answerText: text,
        input: { kind: "fraction", numerator: shaded, denominator: parts, acceptEquivalent: true },
        visual: { kind: "fraction_model", shape, parts, shaded },
        hint: `Put the number of shaded pieces on top and the total equal pieces on the bottom.`,
      };
    }
    case "compare_fractions": {
      let a1: number, d1: number, a2: number, d2: number;
      if (Math.random() < 0.55) {
        // Same denominator
        d1 = pick([3, 4, 5, 6, 8, 10] as const);
        d2 = d1;
        a1 = ri(1, d1 - 1);
        a2 = ri(1, d1 - 1);
        while (a2 === a1) a2 = ri(1, d1 - 1);
      } else {
        // Unit fractions with different denominators
        const dens = shuffle([2, 3, 4, 5, 6, 8]);
        d1 = dens[0];
        d2 = dens[1];
        a1 = 1;
        a2 = 1;
      }
      const f1 = `${a1}/${d1}`;
      const f2 = `${a2}/${d2}`;
      const firstWins = a1 * d2 > a2 * d1;
      const winStr = firstWins ? f1 : f2;
      const winVal = Number((firstWins ? a1 / d1 : a2 / d2).toFixed(4));
      return {
        ...base,
        prompt: `Which fraction is bigger?`,
        spoken: `Which fraction is bigger, ${fracSpoken(a1, d1)} or ${fracSpoken(a2, d2)}?`,
        answer: winVal,
        answerText: winStr,
        input: {
          kind: "choice",
          options: [
            { value: f1, label: f1 },
            { value: f2, label: f2 },
          ],
          correctValue: winStr,
        },
        visual: {
          kind: "fraction_model",
          shape: "bar",
          parts: d1,
          shaded: a1,
          label: f1,
          compare: { parts: d2, shaded: a2, label: f2 },
        },
        hint: d1 === d2
          ? `The pieces are the same size, so more shaded pieces makes the bigger fraction.`
          : `Compare the shaded bars. Fewer equal pieces means each piece is larger.`,
      };
    }
    case "frac_add_sub": {
      const den = pick([4, 5, 6, 7, 8, 10, 12] as const);
      const isAdd = Math.random() < 0.55;
      let a: number, b: number, num: number;
      if (isAdd) {
        a = ri(1, den - 2);
        b = ri(1, den - 1 - a);
        num = a + b;
      } else {
        a = ri(2, den - 1);
        b = ri(1, a - 1);
        num = a - b;
      }
      const text = `${num}/${den}`;
      return {
        ...base,
        prompt: `${a}/${den} ${isAdd ? "+" : "−"} ${b}/${den}`,
        spoken: `What is ${fracSpoken(a, den)} ${isAdd ? "plus" : "minus"} ${fracSpoken(b, den)}?`,
        answer: Number((num / den).toFixed(4)),
        answerText: text,
        input: { kind: "fraction", numerator: num, denominator: den, acceptEquivalent: true },
        visual: { kind: "fraction_model", shape: "bar", parts: den, shaded: a, label: `${a}/${den}` },
        hint: `Keep the bottom number ${den} the same, and ${isAdd ? "add" : "subtract"} the top numbers: ${a} ${isAdd ? "plus" : "minus"} ${b}.`,
      };
    }
    case "equiv_fraction": {
      const pairs = [
        [1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5],
      ] as const;
      const [n, den] = pick(pairs);
      const maxK = Math.max(2, Math.floor(12 / den));
      const k = ri(2, Math.min(4, maxK));
      const targetDen = den * k;
      return {
        ...base,
        prompt: `${n}/${den} = ?/${targetDen}`,
        spoken: `${fracSpoken(n, den)} equals how many ${fracWord(targetDen, true)}?`,
        answer: n * k,
        visual: { kind: "fraction_model", shape: "bar", parts: den, shaded: n, label: `${n}/${den}` },
        hint: `The bottom number was multiplied by ${k}, so multiply the top number ${n} by ${k} as well.`,
      };
    }
    case "decimal_equiv": {
      if (g.mode === "quarters") {
        const item = pick([
          { frac: "1/4", val: 0.25, text: "0.25", spoken: "one quarter", shaded: 1 },
          { frac: "1/2", val: 0.5, text: "0.5", spoken: "one half", shaded: 2 },
          { frac: "3/4", val: 0.75, text: "0.75", spoken: "three quarters", shaded: 3 },
        ] as const);
        return {
          ...base,
          prompt: `Write ${item.frac} as a decimal`,
          spoken: `What is ${item.spoken} written as a decimal?`,
          answer: item.val,
          answerText: item.text,
          input: { kind: "numeric", allowDecimal: true },
          visual: { kind: "fraction_model", shape: "bar", parts: 4, shaded: item.shaded, label: item.frac },
          hint: `Think of quarters of a dollar: 1/4 is 0.25, 1/2 is 0.5, and 3/4 is 0.75.`,
        };
      }
      if (d < 0.45 || Math.random() < 0.5) {
        const n = ri(1, 9);
        const val = Number((n / 10).toFixed(1));
        return {
          ...base,
          prompt: `Write ${n}/10 as a decimal`,
          spoken: `Write ${fracSpoken(n, 10)} as a decimal.`,
          answer: val,
          answerText: val.toFixed(1),
          input: { kind: "numeric", allowDecimal: true },
          hint: `Tenths go in the first place right after the decimal point.`,
        };
      }
      const n = ri(1, 99);
      const val = Number((n / 100).toFixed(2));
      return {
        ...base,
        prompt: `Write ${n}/100 as a decimal`,
        spoken: `Write ${n} hundredths as a decimal.`,
        answer: val,
        answerText: String(val),
        input: { kind: "numeric", allowDecimal: true },
        hint: `Hundredths take two places after the decimal point.`,
      };
    }
    case "round_decimal": {
      const whole = ri(1, lerp(12, 49, d));
      const tenth = ri(1, 9);
      const ans = tenth >= 5 ? whole + 1 : whole;
      return {
        ...base,
        prompt: `Round ${whole}.${tenth} to the nearest whole`,
        spoken: `Round ${whole} point ${tenth} to the nearest whole number.`,
        answer: ans,
        hint: `Look at the tenths digit ${tenth}. Five or more rounds up to ${whole + 1}, four or less stays at ${whole}.`,
      };
    }
    case "div_by_10_100": {
      const by100 = d > 0.45 && Math.random() < 0.5;
      if (by100) {
        let n = ri(1, lerp(150, 999, d));
        if (n % 100 === 0) n += 5;
        const ans = Number((n / 100).toFixed(2));
        return {
          ...base,
          prompt: `${n} ÷ 100`,
          spoken: `What is ${n} divided by one hundred?`,
          answer: ans,
          answerText: String(ans),
          input: { kind: "numeric", allowDecimal: true },
          hint: `Dividing by 100 moves every digit two places to the right.`,
        };
      }
      let n = ri(1, lerp(65, 299, d));
      if (n % 10 === 0) n += 3;
      const ans = Number((n / 10).toFixed(1));
      return {
        ...base,
        prompt: `${n} ÷ 10`,
        spoken: `What is ${n} divided by ten?`,
        answer: ans,
        answerText: String(ans),
        input: { kind: "numeric", allowDecimal: true },
        hint: `Dividing by 10 moves every digit one place to the right.`,
      };
    }
    case "word_problem": {
      if (g.tier === "add_20") {
        if (Math.random() < 0.5) {
          const cap = lerp(10, 20, d);
          const a = ri(2, cap - 2);
          const b = ri(1, cap - a);
          const prompt = pick([
            `Pip found ${a} berries and ${b} more on the trail. How many berries now?`,
            `A Wildling gathered ${a} acorns, then found ${b} more. How many acorns in all?`,
            `Scout packed ${a} orbs and earned ${b} more. How many orbs altogether?`,
          ]);
          return {
            ...base,
            prompt,
            spoken: prompt,
            answer: a + b,
            hint: `Combine both amounts: ${a} plus ${b}.`,
          };
        }
        const a = ri(6, lerp(12, 20, d));
        const b = ri(1, a - 1);
        const prompt = pick([
          `A Wildling had ${a} berries and ate ${b}. How many berries are left?`,
          `Scout carried ${a} acorns and gave ${b} to Barkit. How many acorns left?`,
          `There were ${a} glowing orbs in camp and ${b} were used. How many remain?`,
        ]);
        return {
          ...base,
          prompt,
          spoken: prompt,
          answer: a - b,
          hint: `Start with ${a} and take away ${b}.`,
        };
      }
      if (g.tier === "two_step_100") {
        if (Math.random() < 0.5) {
          const a = ri(15, lerp(40, 65, d));
          const b = ri(5, Math.min(30, 95 - a));
          const c = ri(4, Math.min(25, a + b - 2));
          const prompt = `Scout had ${a} orbs, found ${b} more, then spent ${c}. How many orbs now?`;
          return {
            ...base,
            prompt,
            spoken: prompt,
            answer: a + b - c,
            hint: `First add ${a} plus ${b} to get ${a + b}. Then subtract ${c}.`,
          };
        }
        const a = ri(25, lerp(55, 85, d));
        const b = ri(5, a - 10);
        const c = ri(5, Math.min(25, 99 - (a - b)));
        const prompt = `A basket held ${a} berries. ${b} were shared, then ${c} more were picked. How many now?`;
        return {
          ...base,
          prompt,
          spoken: prompt,
          answer: a - b + c,
          hint: `First subtract ${b} from ${a} to get ${a - b}. Then add ${c}.`,
        };
      }
      // mul_div
      if (Math.random() < 0.5) {
        const a = ri(2, lerp(5, 9, d));
        const b = ri(3, lerp(6, 12, d));
        const prompt = pick([
          `${a} Wildlings each carry ${b} shiny acorns. How many acorns in all?`,
          `Scout fills ${a} pouches with ${b} berries in each. How many berries total?`,
        ]);
        return {
          ...base,
          prompt,
          spoken: prompt,
          answer: a * b,
          hint: `Equal groups mean multiply: ${a} times ${b}.`,
        };
      }
      const a = ri(2, lerp(5, 9, d));
      const b = ri(2, lerp(6, 12, d));
      const total = a * b;
      const prompt = pick([
        `${total} orbs are shared equally among ${a} Wildlings. How many orbs each?`,
        `${total} badges are packed into ${a} equal boxes. How many badges per box?`,
      ]);
      return {
        ...base,
        prompt,
        spoken: prompt,
        answer: b,
        hint: `Sharing equally means divide: ${total} divided by ${a}.`,
      };
    }
    case "unit_convert": {
      const conv = pick([
        { from: "hours", to: "minutes", factor: 60, max: 6, rate: "1 hour is 60 minutes" },
        { from: "minutes", to: "seconds", factor: 60, max: 5, rate: "1 minute is 60 seconds" },
        { from: "weeks", to: "days", factor: 7, max: 8, rate: "1 week is 7 days" },
        { from: "meters", to: "centimeters", factor: 100, max: 9, rate: "1 meter is 100 centimeters" },
        { from: "kilograms", to: "grams", factor: 1000, max: 9, rate: "1 kilogram is 1000 grams" },
        { from: "feet", to: "inches", factor: 12, max: 6, rate: "1 foot is 12 inches" },
      ] as const);
      const n = ri(2, lerp(Math.min(4, conv.max), conv.max, d));
      return {
        ...base,
        prompt: `How many ${conv.to} in ${n} ${conv.from}?`,
        spoken: `How many ${conv.to} are in ${n} ${conv.from}?`,
        answer: n * conv.factor,
        hint: `${conv.rate}. Multiply ${n} by ${conv.factor}.`,
      };
    }
    case "polygon_perimeter": {
      if (Math.random() < 0.5) {
        const poly = pick([
          { name: "Triangle", sides: 3 },
          { name: "Square", sides: 4 },
          { name: "Pentagon", sides: 5 },
          { name: "Hexagon", sides: 6 },
          { name: "Octagon", sides: 8 },
        ] as const);
        const side = ri(2, lerp(6, 12, d));
        return {
          ...base,
          prompt: `${poly.name} (side ${side}): perimeter?`,
          spoken: `A regular ${poly.name.toLowerCase()} has ${poly.sides} equal sides of ${side}. What is its perimeter?`,
          answer: poly.sides * side,
          visual: { kind: "geometry_figure", figure: "polygon", shapeName: poly.name, sides: poly.sides },
          hint: `A ${poly.name.toLowerCase()} has ${poly.sides} equal sides. Multiply ${poly.sides} by ${side}.`,
        };
      }
      const w = ri(3, lerp(8, 14, d));
      const h = ri(2, lerp(6, 10, d));
      const per = 2 * (w + h);
      return {
        ...base,
        prompt: `Rectangle: perimeter ${per}, length ${w}. Width?`,
        spoken: `A rectangle has perimeter ${per} and length ${w}. What is its width?`,
        answer: h,
        visual: { kind: "array_grid", rows: h, cols: w, mode: "perimeter" },
        hint: `Two lengths make ${2 * w}. Take ${2 * w} from ${per}, then divide by 2.`,
      };
    }
    case "compound_area": {
      const rows = ri(4, lerp(6, 10, d));
      const cols = ri(4, lerp(6, 10, d));
      const cr = ri(1, rows - 2);
      const cc = ri(1, cols - 2);
      const full = rows * cols;
      const cut = cr * cc;
      return {
        ...base,
        prompt: `Area of this L shape?`,
        spoken: `Find the total shaded area of this L shaped figure.`,
        answer: full - cut,
        visual: { kind: "array_grid", rows, cols, mode: "compound", cutout: { rows: cr, cols: cc } },
        hint: `The full ${rows} by ${cols} rectangle has area ${full}. Subtract the missing ${cr} by ${cc} corner (${cut}).`,
      };
    }
    case "number_pattern": {
      const step = ri(3, lerp(9, 15, d));
      const growing = Math.random() < 0.65;
      const start = growing
        ? ri(2, lerp(20, 45, d))
        : ri(4 * step + 2, 4 * step + lerp(20, 50, d));
      const dir = growing ? step : -step;
      const seq = [start, start + dir, start + 2 * dir, start + 3 * dir];
      const ans = start + 4 * dir;
      return {
        ...base,
        prompt: `${seq.join(", ")}, ?`,
        spoken: `Find the pattern: ${seq.map(numberWords).join(", ")}. What comes next?`,
        answer: ans,
        hint: `Each number ${growing ? "adds" : "subtracts"} ${step}. Apply that rule to ${seq[3]}.`,
      };
    }

    // ---- Wave 3: Visual-first domains (Clocks, Geometry, Data, Probability) --
    case "clock_read": {
      const hour = ri(1, 12);
      const minute = g.precision === "half"
        ? (Math.random() < 0.5 ? 0 : 30)
        : g.precision === "minute"
          ? ri(0, 59)
          : 5 * ri(0, 11);
      const timeText = `${hour}:${String(minute).padStart(2, "0")}`;
      return {
        ...base,
        prompt: `What time is shown?`,
        spoken: `Look at the clock face. What time does it show?`,
        answer: hour * 100 + minute,
        answerText: timeText,
        input: { kind: "time", hour, minute },
        visual: {
          kind: "clock_face",
          hour,
          minute,
          roman: g.precision === "roman",
          showMinuteTicks: g.precision === "minute",
        },
        hint: `The short hand points to the hour. The long hand counts minutes around the clock.`,
      };
    }
    case "elapsed_clock": {
      const h1 = ri(1, 12);
      const m1 = 5 * ri(0, 11);
      const dur = 5 * ri(2, lerp(6, 11, d));
      const totalMin = m1 + dur;
      const h2 = totalMin >= 60 ? (h1 === 12 ? 1 : h1 + 1) : h1;
      const m2 = totalMin % 60;
      return {
        ...base,
        prompt: `How many minutes passed?`,
        spoken: `Look at both clocks. How many minutes passed from the first clock to the second?`,
        answer: dur,
        visual: { kind: "clock_face", hour: h1, minute: m1, secondClock: { hour: h2, minute: m2 } },
        hint: `Count by fives as the minute hand moves from the first clock to the second clock.`,
      };
    }
    case "shape_pattern": {
      const pool = shuffle(["circle", "triangle", "square", "star"]);
      let patternItems: string[];
      let nextItem: string;
      let choicePool: string[];
      if (d < 0.5) {
        const [a, b] = pool;
        if (Math.random() < 0.5) {
          patternItems = [a, b, a, b, a];
          nextItem = b;
        } else {
          patternItems = [a, b, a, b];
          nextItem = a;
        }
        choicePool = shuffle(pool.slice(0, 3));
      } else {
        const [a, b, c] = pool;
        if (Math.random() < 0.55) {
          patternItems = [a, b, c, a, b];
          nextItem = c;
        } else {
          patternItems = [a, a, b, a, a];
          nextItem = b;
        }
        choicePool = shuffle(pool.slice(0, 3));
      }
      if (!choicePool.includes(nextItem)) choicePool[0] = nextItem;
      const options = shuffle(choicePool).map((s) => ({
        value: s,
        label: capFirst(s),
        icon: `shape:${s}`,
        iconOnly: true,
      }));
      return {
        ...base,
        prompt: `What shape comes next?`,
        spoken: `Look at the pattern: ${patternItems.join(", ")}. What shape comes next?`,
        answer: options.findIndex((o) => o.value === nextItem) + 1,
        answerText: capFirst(nextItem),
        input: { kind: "choice", options, correctValue: nextItem },
        visual: { kind: "geometry_figure", figure: "pattern", patternItems, showQuestionSlot: true },
        hint: `Say the shapes out loud in order to hear the repeating rule.`,
      };
    }
    case "shape_name": {
      const shapes = [
        { name: "Circle", sides: undefined },
        { name: "Triangle", sides: 3 },
        { name: "Square", sides: 4 },
        { name: "Rectangle", sides: 4 },
        { name: "Pentagon", sides: 5 },
        { name: "Hexagon", sides: 6 },
      ] as const;
      const target = pick(shapes);
      const others = shuffle(shapes.filter((s) => s.name !== target.name)).slice(0, 3);
      const options = shuffle([target, ...others]).map((s) => ({
        value: s.name,
        label: s.name,
        icon: `shape:${s.name.toLowerCase()}`,
        iconOnly: true,
      }));
      return {
        ...base,
        prompt: `Tap the ${target.name.toLowerCase()}!`,
        spoken: `Tap the ${target.name.toLowerCase()}!`,
        answer: target.sides ?? 0,
        answerText: target.name,
        input: { kind: "choice", options, correctValue: target.name },
        hint: target.sides !== undefined
          ? `A ${target.name.toLowerCase()} has ${target.sides} straight sides.`
          : `A circle is completely round with zero straight sides.`,
      };
    }
    case "shape_sides": {
      const shapes = d < 0.45
        ? [
          { name: "Triangle", sides: 3 },
          { name: "Square", sides: 4 },
          { name: "Rectangle", sides: 4 },
          { name: "Pentagon", sides: 5 },
          { name: "Hexagon", sides: 6 },
        ]
        : [
          { name: "Triangle", sides: 3 },
          { name: "Square", sides: 4 },
          { name: "Pentagon", sides: 5 },
          { name: "Hexagon", sides: 6 },
          { name: "Octagon", sides: 8 },
        ];
      const target = pick(shapes);
      return {
        ...base,
        prompt: `How many sides does a ${target.name.toLowerCase()} have?`,
        spoken: `How many straight sides does a ${target.name.toLowerCase()} have?`,
        answer: target.sides,
        visual: { kind: "geometry_figure", figure: "polygon", shapeName: target.name, sides: target.sides },
        hint: `Trace around the outside of the ${target.name.toLowerCase()} and count each straight side.`,
      };
    }
    case "solid_props": {
      const qs = [
        { solid: "Cube", prop: "faces", ans: 6, hint: "Think of a die: top, bottom, and 4 sides around." },
        { solid: "Cube", prop: "edges", ans: 12, hint: "Count 4 edges on top, 4 on the bottom, and 4 going up and down." },
        { solid: "Cube", prop: "vertices", ans: 8, hint: "Vertices are corners: 4 corners on top and 4 on the bottom." },
        { solid: "Cuboid", prop: "faces", ans: 6, hint: "A cuboid is shaped like a box: top, bottom, and 4 sides." },
        { solid: "Cuboid", prop: "edges", ans: 12, hint: "Count 4 edges on top, 4 on the bottom, and 4 going up and down." },
        { solid: "Cuboid", prop: "vertices", ans: 8, hint: "A box has 4 corners on top and 4 corners on the bottom." },
        { solid: "Square Pyramid", prop: "faces", ans: 5, hint: "One square base on the bottom plus 4 triangle sides." },
        { solid: "Square Pyramid", prop: "edges", ans: 8, hint: "4 edges around the square base plus 4 slanted edges meeting at the peak." },
        { solid: "Square Pyramid", prop: "vertices", ans: 5, hint: "4 corners on the square base plus 1 point at the top." },
        { solid: "Cylinder", prop: "flat faces", ans: 2, hint: "A cylinder is like a soup can: one flat circle on top and one on the bottom." },
        { solid: "Cylinder", prop: "vertices", ans: 0, hint: "A cylinder has smooth curved circles and zero sharp corners." },
        { solid: "Cone", prop: "flat faces", ans: 1, hint: "A cone has one flat circular base on the bottom." },
        { solid: "Sphere", prop: "flat faces", ans: 0, hint: "A sphere is a smooth ball with zero flat faces." },
        { solid: "Sphere", prop: "vertices", ans: 0, hint: "A sphere is completely round with zero corners." },
      ] as const;
      const q = pick(qs);
      return {
        ...base,
        prompt: `How many ${q.prop} does a ${q.solid.toLowerCase()} have?`,
        spoken: `How many ${q.prop} does a ${q.solid.toLowerCase()} have?`,
        answer: q.ans,
        visual: { kind: "geometry_figure", figure: "solid", shapeName: q.solid },
        hint: q.hint,
      };
    }
    case "angle_type": {
      const kind = pick(["Acute", "Right", "Obtuse"] as const);
      const angleDeg = kind === "Right" ? 90 : kind === "Acute" ? ri(25, 75) : ri(105, 155);
      return {
        ...base,
        prompt: `What kind of angle is this?`,
        spoken: `Look at this angle. Is it acute, right, or obtuse?`,
        answer: angleDeg,
        answerText: kind,
        input: {
          kind: "choice",
          options: [
            { value: "Acute", label: "Acute" },
            { value: "Right", label: "Right" },
            { value: "Obtuse", label: "Obtuse" },
          ],
          correctValue: kind,
        },
        visual: { kind: "geometry_figure", figure: "angle", angleDeg },
        hint: `A right angle is a square corner. Acute is smaller than a square corner, and obtuse is wider.`,
      };
    }
    case "coord_read": {
      const gridMax = 6;
      const x = ri(1, 5);
      let y = ri(1, 5);
      if (x === y && Math.random() < 0.8) y = (y % 5) + 1;
      const correct = `(${x}, ${y})`;
      const pairSet = new Set<string>([correct]);
      if (x !== y) pairSet.add(`(${y}, ${x})`);
      while (pairSet.size < 4) {
        pairSet.add(`(${ri(1, 5)}, ${ri(1, 5)})`);
      }
      const options = shuffle([...pairSet]).map((s) => ({ value: s, label: s }));
      return {
        ...base,
        prompt: `Pick the coordinates of the star`,
        spoken: `Go across first, then up. Pick the coordinates of the star.`,
        answer: x * 10 + y,
        answerText: correct,
        input: { kind: "choice", options, correctValue: correct },
        visual: { kind: "geometry_figure", figure: "grid_point", point: [x, y], gridMax },
        hint: `Walk along the bottom axis first for the first number, then climb up for the second number.`,
      };
    }
    case "chart_read": {
      const theme = pick([
        { title: "Berries Picked", labels: ["Red", "Blue", "Gold", "Pink"] },
        { title: "Wildlings Spotted", labels: ["Barkit", "Pipwool", "Wicklet", "Kelpup"] },
        { title: "Acorns Found", labels: ["Mon", "Tue", "Wed", "Thu"] },
      ] as const);
      const scale = g.chartType === "scaled_bar" ? pick([2, 5, 10] as const) : 1;
      const visualChartType = g.chartType === "pictogram"
        ? (Math.random() < 0.4 ? "tally" : "pictogram")
        : "bar";
      const usedVals = new Set<number>();
      const items = theme.labels.map((label) => {
        let raw = ri(1, g.chartType === "bar" ? 10 : 6);
        while (usedVals.has(raw)) raw = ri(1, g.chartType === "bar" ? 12 : 8);
        usedVals.add(raw);
        return { label, value: raw * scale };
      });
      const qType = pick(["single", "diff", "total"] as const);
      const visual: ProblemVisual = {
        kind: "data_chart",
        chartType: visualChartType,
        title: theme.title,
        ...(scale > 1 ? { scale } : {}),
        items,
      };
      if (qType === "single") {
        const target = pick(items);
        return {
          ...base,
          prompt: `How many for ${target.label}?`,
          spoken: `Look at the chart. How many are shown for ${target.label}?`,
          answer: target.value,
          visual,
          hint: scale > 1
            ? `Check the scale: each step stands for ${scale}. Read the bar for ${target.label}.`
            : `Find ${target.label} on the chart and count carefully.`,
        };
      }
      if (qType === "diff") {
        const sorted = [...items].sort((a, b) => b.value - a.value);
        const big = sorted[0];
        const small = sorted[sorted.length - 1];
        return {
          ...base,
          prompt: `How many more ${big.label} than ${small.label}?`,
          spoken: `How many more ${big.label} than ${small.label} are shown on the chart?`,
          answer: big.value - small.value,
          visual,
          hint: `Read ${big.label} (${big.value}) and ${small.label} (${small.value}), then subtract.`,
        };
      }
      const total = items.reduce((s, it) => s + it.value, 0);
      return {
        ...base,
        prompt: `How many in all?`,
        spoken: `Add all the bars on the chart. How many are there in all?`,
        answer: total,
        visual,
        hint: `Read each category value and add them together.`,
      };
    }
    case "stat_measure": {
      if (g.stat === "mode") {
        const modeVal = ri(2, 12);
        const others = new Set<number>();
        while (others.size < 4) {
          const n = ri(1, 12);
          if (n !== modeVal) others.add(n);
        }
        const list = shuffle([modeVal, modeVal, modeVal, ...others]);
        return {
          ...base,
          prompt: `Mode (most often): ${list.join(", ")}`,
          spoken: `Find the mode, the number that appears most often: ${list.map(numberWords).join(", ")}.`,
          answer: modeVal,
          hint: `Count how many times each number shows up. The mode appears the most times.`,
        };
      }
      const len = d < 0.5 ? 5 : 7;
      const hi = lerp(15, 30, d);
      const list = Array.from({ length: len }, () => ri(1, hi));
      const sorted = [...list].sort((a, b) => a - b);
      const medianVal = sorted[Math.floor(len / 2)];
      const display = shuffle(list);
      return {
        ...base,
        prompt: `Median (middle number): ${display.join(", ")}`,
        spoken: `Put these numbers in order and find the middle one: ${display.map(numberWords).join(", ")}.`,
        answer: medianVal,
        hint: `Line the numbers up from smallest to biggest, then pick the one right in the middle.`,
      };
    }
    case "chance_word": {
      const scenarios = [
        { text: "Pulling a red marble from a bag of all red marbles", ans: "Certain" },
        { text: "Rolling a number less than 7 on a standard 6 sided die", ans: "Certain" },
        { text: "Picking a berry from a basket full of only berries", ans: "Certain" },
        { text: "Tomorrow coming right after today", ans: "Certain" },
        { text: "Pulling a blue marble from a bag with only red marbles", ans: "Impossible" },
        { text: "Rolling a 9 on a standard 6 sided die", ans: "Impossible" },
        { text: "Picking an apple from a jar holding only acorns", ans: "Impossible" },
        { text: "A standard coin landing on the number 5", ans: "Impossible" },
        { text: "Pulling gold from a pouch with 9 gold coins and 1 silver coin", ans: "Likely" },
        { text: "Spinning green on a spinner that is almost all green", ans: "Likely" },
        { text: "Picking a star card from 8 star cards and 1 moon card", ans: "Likely" },
        { text: "Rolling a number bigger than 1 on a standard die", ans: "Likely" },
        { text: "Pulling the 1 blue marble from 9 red marbles and 1 blue", ans: "Unlikely" },
        { text: "Spinning red on a spinner with 1 tiny red slice and 7 blue slices", ans: "Unlikely" },
        { text: "Picking the single gold acorn from a jar of 10 acorns", ans: "Unlikely" },
        { text: "Rolling a 6 on your very first roll of a standard die", ans: "Unlikely" },
      ] as const;
      const sc = pick(scenarios);
      const cats = ["Certain", "Likely", "Unlikely", "Impossible"] as const;
      return {
        ...base,
        prompt: sc.text,
        spoken: `How likely is this? ${sc.text}. Certain, likely, unlikely, or impossible?`,
        answer: cats.indexOf(sc.ans),
        answerText: sc.ans,
        input: {
          kind: "choice",
          options: cats.map((v) => ({ value: v, label: v })),
          correctValue: sc.ans,
        },
        hint: `Certain means it must happen, impossible means it can never happen, likely means usually, unlikely means rarely.`,
      };
    }
    case "concept": {
      const expected = topic.keyConcepts?.[0] ?? topic.name;
      const distractors = [
        ...(topic.misconceptions ?? []).slice(0, 2),
        "Passive diffusion equilibrium",
        "Unregulated random assembly",
        "Non enzymatic thermal breakdown",
      ].filter((x) => x.toLowerCase() !== expected.toLowerCase()).slice(0, 3);
      const options = [expected, ...distractors].map((label) => ({ value: label, label }));
      return {
        ...base,
        prompt: `What core mechanism defines ${topic.name}?`,
        spoken: `What core mechanism defines ${topic.name}?`,
        answer: 0,
        answerText: expected,
        hint: topic.description.slice(0, 220),
        visual: {
          kind: "concept_card",
          badge: topic.domain.slice(0, 50),
          title: topic.name.slice(0, 100),
          facts: [{ label: "Focus", value: topic.description.slice(0, 120) }],
        },
        input: {
          kind: "free_text",
          expectedAnswer: expected.slice(0, 220),
          acceptedAnswers: [topic.name, topic.kidLabel].filter(Boolean).slice(0, 4),
          rubric: `Accept answers identifying ${expected} in the context of ${topic.name}.`,
          placeholder: "Type the mechanism or key concept...",
          fallbackOptions: options,
          fallbackCorrectValue: expected,
        },
      };
    }
  }
}
