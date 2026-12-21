// server/src/topicgen.test.ts
import { describe, expect, test } from "bun:test";
import { numberWords, problemForTopic } from "./topicgen.ts";
import {
  TOPICS, topicById, ProblemSchema, checkProblemAnswer, formatCorrectAnswer,
  type GenSpec, type Topic,
} from "@institute/shared";

const N = 120; // generators are random — property-test across many samples
const DASH = /[—–]/;

const makeTopic = (gen: GenSpec): Topic => ({
  id: "test", name: "test", kidLabel: "test", domain: "d", ageRange: [5, 10], description: "",
  evidence: [], assessmentPrompt: "", legacySkill: "add_within_20", gen, fluentMs: null, prereqs: [], helpPrereqs: [],
});

describe("problemForTopic", () => {
  test("all 122 curated topics generate valid schema-compliant problems across the difficulty range", () => {
    expect(TOPICS.length).toBe(122);
    for (const t of TOPICS) {
      for (let i = 0; i < N; i++) {
        const d = i / (N - 1);
        const draft = problemForTopic(t, d);
        const parsed = ProblemSchema.parse({ ...draft, id: `${t.id}_${i}` });
        expect(parsed.skill).toBe(t.legacySkill as typeof parsed.skill);
        expect(parsed.topicId).toBe(t.id);
        expect(DASH.test(parsed.prompt)).toBe(false);
        expect(DASH.test(parsed.spoken)).toBe(false);
        if (parsed.hint) expect(DASH.test(parsed.hint)).toBe(false);

        const formatted = formatCorrectAnswer(parsed);
        expect(checkProblemAnswer(parsed, formatted)).toBe(true);

        if (parsed.input?.kind === "choice") {
          const choice = parsed.input;
          expect(checkProblemAnswer(parsed, choice.correctValue)).toBe(true);
          expect(choice.options.some((o) => o.value === choice.correctValue)).toBe(true);
          const wrongOpt = choice.options.find((o) => o.value !== choice.correctValue);
          expect(wrongOpt).toBeDefined();
          expect(checkProblemAnswer(parsed, wrongOpt!.value)).toBe(false);
        } else if (parsed.input?.kind === "fraction") {
          const { numerator, denominator } = parsed.input;
          expect(checkProblemAnswer(parsed, `${numerator}/${denominator}`)).toBe(true);
          expect(checkProblemAnswer(parsed, `${numerator * 2}/${denominator * 2}`)).toBe(true);
          expect(checkProblemAnswer(parsed, `${numerator + 1}/${denominator}`)).toBe(false);
        } else if (parsed.input?.kind === "time") {
          const { hour, minute } = parsed.input;
          expect(checkProblemAnswer(parsed, `${hour}:${String(minute).padStart(2, "0")}`)).toBe(true);
          const wrongHour = (hour % 12) + 1;
          const wrongMin = (minute + 5) % 60;
          expect(checkProblemAnswer(parsed, `${wrongHour}:${String(wrongMin).padStart(2, "0")}`)).toBe(false);
        } else {
          expect(checkProblemAnswer(parsed, String(parsed.answer))).toBe(true);
          expect(checkProblemAnswer(parsed, String(parsed.answer + 1))).toBe(false);
        }
      }
    }
  });

  test("add_sub within 5 stays within 5", () => {
    const t = topicById("mt_ghF3Vv6taM")!;
    for (let i = 0; i < N; i++) {
      const p = problemForTopic(t, Math.random());
      const m = p.prompt.replace(/[−]/g, "-").match(/^(\d+) ([+-]) (\d+)$/);
      expect(m).not.toBeNull();
      const [a, op, b] = [Number(m![1]), m![2], Number(m![3])];
      expect(op === "+" ? a + b : a).toBeLessThanOrEqual(5); // sum ≤5 / minuend ≤5
      expect(p.answer).toBe(op === "+" ? a + b : a - b);
    }
  });

  test("missing_addend answers the missing part and attaches ten_frame for totalMax <= 10", () => {
    const t = topicById("mt_e8CZ7E5qW7")!;
    for (let i = 0; i < N; i++) {
      const d = i / (N - 1);
      const p = problemForTopic(t, d);
      const m = p.prompt.match(/^(\d+) \+ \? = (\d+)$/);
      expect(m).not.toBeNull();
      expect(p.answer).toBe(Number(m![2]) - Number(m![1]));
      expect(p.helpVisual?.kind).toBe("ten_frame");
      if (d < 0.65) expect(p.visual?.kind).toBe("ten_frame");
      else expect(p.visual).toBeUndefined();
    }
  });

  test("mul_div sometimes produces division", () => {
    const t = topicById("mt_HhuSDxwDNM")!;
    const kinds = new Set<string>();
    for (let i = 0; i < N; i++) kinds.add(problemForTopic(t, 0.8).prompt.includes("÷") ? "div" : "mul");
    expect(kinds.size).toBe(2);
  });

  test("numberWords handles negatives and integers up to 999,999", () => {
    expect(numberWords(0)).toBe("zero");
    expect(numberWords(-4)).toBe("minus four");
    expect(numberWords(-120)).toBe("minus one hundred twenty");
    expect(numberWords(1000)).toBe("one thousand");
    expect(numberWords(2405)).toBe("two thousand four hundred five");
    expect(numberWords(45000)).toBe("forty five thousand");
    expect(numberWords(999999)).toBe("nine hundred ninety nine thousand nine hundred ninety nine");
  });

  test("upgraded existing generators attach natural visuals and choice inputs", () => {
    const comp = problemForTopic(makeTopic({ kind: "compare_pick", max: 99 }), 0.5);
    expect(comp.input?.kind).toBe("choice");
    expect(comp.input?.kind === "choice" && comp.input.options.length).toBe(2);

    const odd = problemForTopic(makeTopic({ kind: "odd_pick" }), 0.5);
    expect(odd.input?.kind).toBe("choice");
    expect(odd.input?.kind === "choice" && odd.input.options.length).toBe(3);

    const tens = problemForTopic(makeTopic({ kind: "compose_tens", tensMax: 9 }), 0.3);
    expect(tens.visual?.kind).toBe("base_ten");
    expect(tens.helpVisual?.kind).toBe("base_ten");

    const hundreds = problemForTopic(makeTopic({ kind: "compose_hundreds" }), 0.8);
    expect(hundreds.visual).toBeUndefined();
    expect(hundreds.helpVisual?.kind).toBe("base_ten");

    const coin = problemForTopic(makeTopic({ kind: "coins" }), 0.5);
    expect(coin.visual?.kind).toBe("coins");
    if (coin.visual?.kind === "coins") {
      const val = { penny: 1, nickel: 5, dime: 10, quarter: 25 };
      const sum = coin.visual.coins.reduce((s, c) => s + val[c], 0);
      expect(sum).toBe(coin.answer);
    }

    const perim = problemForTopic(makeTopic({ kind: "perimeter_rect" }), 0.6);
    expect(perim.visual?.kind).toBe("array_grid");
    if (perim.visual?.kind === "array_grid") {
      expect(perim.visual.mode).toBe("perimeter");
      expect(2 * (perim.visual.rows + perim.visual.cols)).toBe(perim.answer);
    }

    const area = problemForTopic(makeTopic({ kind: "area_tiles" }), 0.6);
    expect(area.visual?.kind).toBe("array_grid");
    if (area.visual?.kind === "array_grid") {
      expect(area.visual.mode).toBe("tiles");
      expect(area.visual.rows * area.visual.cols).toBe(area.answer);
    }

    for (let i = 0; i < 60; i++) {
      const f = problemForTopic(makeTopic({ kind: "frac_of", dens: [3, 4, 5, 6, 8, 10], nonUnit: true }), Math.random());
      const m = f.prompt.match(/^(\d+)\/(\d+) of (\d+)$/);
      expect(m).not.toBeNull();
      const [k, den, n] = [Number(m![1]), Number(m![2]), Number(m![3])];
      expect(k).toBeGreaterThanOrEqual(2);
      expect(k).toBeLessThan(den);
      expect(f.answer).toBe(k * (n / den));
    }
  });

  test("Wave 1, 2, 3 generators produce mathematically consistent answers and visuals", () => {
    for (let i = 0; i < 60; i++) {
      const neg = problemForTopic(makeTopic({ kind: "negative_step" }), Math.random());
      expect(neg.answer).toBeLessThan(0);
      expect(neg.input?.kind).toBe("numeric");
      expect(neg.visual?.kind).toBe("number_line");

      const compArea = problemForTopic(makeTopic({ kind: "compound_area" }), Math.random());
      expect(compArea.visual?.kind).toBe("array_grid");
      if (compArea.visual?.kind === "array_grid" && compArea.visual.cutout) {
        expect(compArea.answer).toBe(
          compArea.visual.rows * compArea.visual.cols -
          compArea.visual.cutout.rows * compArea.visual.cutout.cols,
        );
      }

      const clk = problemForTopic(makeTopic({ kind: "clock_read", precision: "roman" }), Math.random());
      expect(clk.visual?.kind).toBe("clock_face");
      expect(clk.input?.kind).toBe("time");
      if (clk.visual?.kind === "clock_face") expect(clk.visual.roman).toBe(true);

      const coord = problemForTopic(makeTopic({ kind: "coord_read" }), Math.random());
      expect(coord.visual?.kind).toBe("geometry_figure");
      expect(coord.input?.kind).toBe("choice");
      if (coord.visual?.kind === "geometry_figure" && coord.visual.point) {
        const [x, y] = coord.visual.point;
        expect(coord.answerText).toBe(`(${x}, ${y})`);
      }

      const modeP = problemForTopic(makeTopic({ kind: "stat_measure", stat: "mode" }), Math.random());
      const nums = modeP.prompt.replace(/^Mode[^:]*:\s*/, "").split(", ").map(Number);
      const counts = new Map<number, number>();
      for (const n of nums) counts.set(n, (counts.get(n) ?? 0) + 1);
      const maxCount = Math.max(...counts.values());
      const modes = [...counts.entries()].filter(([, c]) => c === maxCount).map(([k]) => k);
      expect(modes).toEqual([modeP.answer]);

      const medP = problemForTopic(makeTopic({ kind: "stat_measure", stat: "median" }), Math.random());
      const mNums = medP.prompt.replace(/^Median[^:]*:\s*/, "").split(", ").map(Number).sort((a, b) => a - b);
      expect(medP.answer).toBe(mNums[Math.floor(mNums.length / 2)]);
    }
  });
});
