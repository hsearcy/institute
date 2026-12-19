// server/src/tutorLlm.test.ts — unit tests for Gemini Helium provider resolution,
// REST payload shaping, visual context descriptions, and input-aware leak checks.
import { describe, expect, test } from "bun:test";
import {
  describeInputChoices,
  describeVisual,
  generateTutorText,
  leaksProblemAnswer,
  resolveTutorConfig,
} from "./tutorLlm.ts";

describe("resolveTutorConfig", () => {
  test("defaults to gemini-helium when GEMINI_API_KEY is present", () => {
    const cfg = resolveTutorConfig({ GEMINI_API_KEY: "AQ.test", ANTHROPIC_API_KEY: "sk-ant-test" });
    expect(cfg.provider).toBe("gemini");
    expect(cfg.model).toBe("gemini-helium");
  });

  test("falls back to claude-sonnet-5-5 when only ANTHROPIC_API_KEY is present", () => {
    const cfg = resolveTutorConfig({ ANTHROPIC_API_KEY: "sk-ant-test" });
    expect(cfg.provider).toBe("anthropic");
    expect(cfg.model).toBe("claude-sonnet-5-5");
  });

  test("respects explicit TUTOR_MODEL overrides for both providers", () => {
    const claude = resolveTutorConfig({ GEMINI_API_KEY: "AQ.test", ANTHROPIC_API_KEY: "sk-ant", TUTOR_MODEL: "claude-sonnet-5-5" });
    expect(claude.provider).toBe("anthropic");
    expect(claude.model).toBe("claude-sonnet-5-5");

    const gemini = resolveTutorConfig({ GEMINI_API_KEY: "AQ.test", TUTOR_MODEL: "gemini-4-helium" });
    expect(gemini.provider).toBe("gemini");
    expect(gemini.model).toBe("gemini-4-helium");
  });
});

describe("generateTutorText (Gemini REST client)", () => {
  test("sends thinkingLevel, responseJsonSchema, x-goog-api-key, and ignores thought parts", async () => {
    let seenPath = "";
    let seenKey = "";
    let seenBody: any = null;
    const srv = Bun.serve({
      port: 0,
      async fetch(req) {
        const u = new URL(req.url);
        seenPath = u.pathname;
        seenKey = req.headers.get("x-goog-api-key") ?? "";
        seenBody = await req.json();
        return Response.json({
          candidates: [{
            content: {
              parts: [
                { text: "internal reasoning", thought: true },
                { text: '{"solution":"8+2+5=15","say":"Make a ten!"}' },
              ],
            },
          }],
        });
      },
    });
    try {
      const cfg = resolveTutorConfig({
        GEMINI_API_KEY: "AQ.mock-key",
        GEMINI_BASE_URL: `http://127.0.0.1:${srv.port}`,
        TUTOR_MAX_RETRIES: "0",
      });
      const schema = {
        type: "object",
        properties: { solution: { type: "string" }, say: { type: "string" } },
        required: ["solution", "say"],
        additionalProperties: false,
      };
      const out = await generateTutorText({
        system: "Be warm.",
        user: "Explain 8 + 7",
        maxTokens: 1024,
        schema,
        thinking: "low",
      }, cfg);

      expect(seenPath).toBe("/v1beta/models/gemini-helium:generateContent");
      expect(seenKey).toBe("AQ.mock-key");
      expect(seenBody.generationConfig.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
      expect(seenBody.generationConfig.responseMimeType).toBe("application/json");
      expect(seenBody.generationConfig.responseJsonSchema).toEqual(schema);
      expect(JSON.parse(out)).toEqual({ solution: "8+2+5=15", say: "Make a ten!" });
    } finally {
      srv.stop(true);
    }
  });

  test("maps none/minimal thinking to MINIMAL and retries transient 503", async () => {
    let calls = 0;
    let seenThinking: any = null;
    const srv = Bun.serve({
      port: 0,
      async fetch(req) {
        calls++;
        const body = await req.json() as any;
        seenThinking = body.generationConfig.thinkingConfig;
        if (calls === 1) return new Response("overloaded", { status: 503 });
        return Response.json({
          candidates: [{ content: { parts: [{ text: "Hello Explorer!" }] } }],
        });
      },
    });
    try {
      const cfg = resolveTutorConfig({
        GEMINI_API_KEY: "AQ.mock-key",
        GEMINI_BASE_URL: `http://127.0.0.1:${srv.port}`,
        TUTOR_MAX_RETRIES: "1",
      });
      const out = await generateTutorText({
        system: "Be warm.",
        user: "Say hi",
        maxTokens: 200,
        thinking: "minimal",
      }, cfg);
      expect(calls).toBe(2);
      expect(seenThinking).toEqual({ thinkingLevel: "MINIMAL" });
      expect(out).toBe("Hello Explorer!");
    } finally {
      srv.stop(true);
    }
  });
});

describe("describeVisual & describeInputChoices", () => {
  test("describes analog clocks, elapsed clocks, shapes, angles, coins, and charts", () => {
    expect(describeVisual({ kind: "clock_face", hour: 3, minute: 45 }))
      .toContain("3:45");
    expect(describeVisual({ kind: "clock_face", hour: 9, minute: 15, roman: true }))
      .toContain("Roman numerals");
    expect(describeVisual({ kind: "clock_face", hour: 2, minute: 15, secondClock: { hour: 2, minute: 50 } }))
      .toContain("2:15");
    expect(describeVisual({ kind: "geometry_figure", figure: "angle", angleDeg: 135 }))
      .toContain("135 degrees");
    expect(describeVisual({ kind: "geometry_figure", figure: "grid_point", point: [4, 2], gridMax: 6 }))
      .toContain("x=4, y=2");
    expect(describeVisual({ kind: "coins", coins: ["quarter", "dime", "penny"] }))
      .toContain("quarter, dime, penny");
    expect(describeVisual({
      kind: "data_chart", chartType: "bar", title: "Berries", scale: 5,
      items: [{ label: "Red", value: 25 }, { label: "Pink", value: 10 }],
    })).toContain("Red=25");
    expect(describeInputChoices({
      kind: "choice",
      options: [{ value: "Acute", label: "Acute" }, { value: "Obtuse", label: "Obtuse" }],
      correctValue: "Obtuse",
    })).toBe("Answer choices shown: Acute, Obtuse.");
  });
});

describe("leaksProblemAnswer", () => {
  test("catches clock leaks without rejecting partial hour + counting hints", () => {
    const clock = {
      answer: 345,
      answerText: "3:45",
      input: { kind: "time" as const, hour: 3, minute: 45 },
      topicId: "mt_HNOPGJYiRK",
    };
    expect(leaksProblemAnswer("The time is 3:45.", clock)).toBe(true);
    expect(leaksProblemAnswer("The hour is three, and the minutes are forty five.", clock)).toBe(true);
    expect(leaksProblemAnswer("That is quarter to four.", clock)).toBe(true);
    expect(leaksProblemAnswer("The short hand is between 3 and 4, so the hour is three. Now count by fives: five, ten, fifteen, and keep going to the 9.", clock)).toBe(false);
  });

  test("catches choice leaks for angles, patterns, and coordinates, while allowing shape_name side counts", () => {
    const angle = {
      answer: 135,
      answerText: "Obtuse",
      input: {
        kind: "choice" as const,
        options: [{ value: "Acute", label: "Acute" }, { value: "Right", label: "Right" }, { value: "Obtuse", label: "Obtuse" }],
        correctValue: "Obtuse",
      },
      topicId: "mt_h0CVtqI2xo",
    };
    expect(leaksProblemAnswer("Wider than a right angle is obtuse.", angle)).toBe(true);
    expect(leaksProblemAnswer("It opens wider than a square corner. What do we call that?", angle)).toBe(false);

    const coord = {
      answer: 42,
      answerText: "(4, 2)",
      input: {
        kind: "choice" as const,
        options: [{ value: "(4, 2)", label: "(4, 2)" }, { value: "(2, 4)", label: "(2, 4)" }],
        correctValue: "(4, 2)",
      },
      topicId: "mt_jBQS-CicNn",
    };
    expect(leaksProblemAnswer("The star is at four, two.", coord)).toBe(true);
    expect(leaksProblemAnswer("Walk across four steps, then climb up to the star.", coord)).toBe(false);

    const shapeName = {
      answer: 5,
      answerText: "Pentagon",
      input: {
        kind: "choice" as const,
        options: [{ value: "Pentagon", label: "Pentagon" }, { value: "Triangle", label: "Triangle" }],
        correctValue: "Pentagon",
      },
      topicId: "mt_KJeEeTutJI",
    };
    expect(leaksProblemAnswer("A pentagon has 5 straight sides. Count the sides on each shape!", shapeName)).toBe(false);
  });
});
