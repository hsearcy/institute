// server/src/tutorLlm.ts — unified tutor LLM client (Gemini Helium default,
// Anthropic Claude fallback) plus visual-context & leak helpers for visual,
// clock, shape, coin, chart, and fraction problems.
import Anthropic from "@anthropic-ai/sdk";
import { formatCorrectAnswer, type Problem, type ProblemVisual } from "@institute/shared";

export type TutorProvider = "gemini" | "anthropic";
export type TutorThinking = "none" | "minimal" | "low";

export type TutorConfig = {
  provider: TutorProvider;
  model: string;
  geminiApiKey: string | undefined;
  geminiBaseUrl: string;
  anthropicApiKey: string | undefined;
  maxRetries: number;
  timeoutMs: number;
};

const DEFAULT_GEMINI_MODEL = "gemini-helium";
const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-5-5";
const DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com";

export function resolveTutorConfig(env: Record<string, string | undefined> = process.env): TutorConfig {
  const geminiApiKey = env.GEMINI_API_KEY?.trim() || undefined;
  const anthropicApiKey = env.ANTHROPIC_API_KEY?.trim() || undefined;
  const explicitModel = env.TUTOR_MODEL?.trim() || undefined;

  let provider: TutorProvider;
  let model: string;
  if (explicitModel) {
    model = explicitModel;
    if (/^claude/i.test(explicitModel)) provider = "anthropic";
    else if (/^gemini/i.test(explicitModel)) provider = "gemini";
    else provider = geminiApiKey ? "gemini" : "anthropic";
  } else if (geminiApiKey) {
    provider = "gemini";
    model = DEFAULT_GEMINI_MODEL;
  } else {
    provider = "anthropic";
    model = DEFAULT_ANTHROPIC_MODEL;
  }

  return {
    provider,
    model,
    geminiApiKey,
    geminiBaseUrl: (env.GEMINI_BASE_URL?.trim() || DEFAULT_GEMINI_BASE_URL).replace(/\/+$/, ""),
    anthropicApiKey,
    maxRetries: Number(env.TUTOR_MAX_RETRIES ?? 2),
    timeoutMs: Number(env.TUTOR_TIMEOUT_MS ?? 15_000),
  };
}

export type GenerateTutorOptions = {
  system: string;
  user: string;
  maxTokens: number;
  schema?: Record<string, unknown>;
  thinking?: TutorThinking;
  /** Enable Gemini Google Search grounding (`tools: [{ google_search: {} }]`).
   *  When combined with `schema`, automatically runs a two step flow:
   *  step 1 grounded web research brief -> step 2 structured JSON synthesis. */
  googleSearch?: boolean;
  /** Optional per-call timeout override (ms) for longer research/generation calls. */
  timeoutMs?: number;
};

let cachedAnthropicKey: string | undefined;
let cachedAnthropicClient: Anthropic | undefined;

function getAnthropicClient(cfg: TutorConfig): Anthropic {
  if (!cachedAnthropicClient || cachedAnthropicKey !== cfg.anthropicApiKey) {
    cachedAnthropicKey = cfg.anthropicApiKey;
    cachedAnthropicClient = new Anthropic({
      apiKey: cfg.anthropicApiKey,
      maxRetries: cfg.maxRetries,
      timeout: cfg.timeoutMs,
    });
  }
  return cachedAnthropicClient;
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

async function callGemini(cfg: TutorConfig, opts: GenerateTutorOptions): Promise<string> {
  if (!cfg.geminiApiKey) throw new Error("GEMINI_API_KEY is not set");
  const url = `${cfg.geminiBaseUrl}/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`;
  const thinkingLevel = opts.thinking === "low" ? "LOW" : "MINIMAL";
  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: opts.maxTokens,
    thinkingConfig: { thinkingLevel },
  };
  const payload: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: [{ role: "user", parts: [{ text: opts.user }] }],
    generationConfig,
  };
  if (opts.schema) {
    generationConfig.responseMimeType = "application/json";
    generationConfig.responseJsonSchema = opts.schema;
  } else if (opts.googleSearch) {
    payload.tools = [{ google_search: {} }];
  }
  const body = JSON.stringify(payload);
  const timeoutMs = opts.timeoutMs ?? cfg.timeoutMs;

  let lastErr: Error | undefined;
  const attempts = Math.max(1, cfg.maxRetries + 1);
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": cfg.geminiApiKey,
        },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => "");
        const err = new Error(`gemini HTTP ${resp.status}: ${errText.slice(0, 200)}`);
        if (attempt + 1 < attempts && isRetryableStatus(resp.status)) {
          lastErr = err;
          await Bun.sleep(250 * (attempt + 1));
          continue;
        }
        throw err;
      }
      const data = (await resp.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const text = parts
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text ?? "")
        .join("");
      if (!text.trim()) throw new Error("empty gemini response");
      return text;
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
      if (attempt + 1 >= attempts) throw lastErr;
      await Bun.sleep(250 * (attempt + 1));
    }
  }
  throw lastErr ?? new Error("gemini request failed");
}

async function callAnthropic(cfg: TutorConfig, opts: GenerateTutorOptions): Promise<string> {
  if (!cfg.anthropicApiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  const client = getAnthropicClient(cfg);
  const params: Record<string, unknown> = {
    model: cfg.model,
    max_tokens: opts.maxTokens,
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
  };
  const useThinking = opts.thinking === "low" || opts.thinking === "minimal";
  if (useThinking) {
    params.thinking = { type: "adaptive" };
    params.output_config = opts.schema
      ? { effort: "low", format: { type: "json_schema", schema: opts.schema } }
      : { effort: "low" };
  } else if (opts.schema) {
    params.output_config = { format: { type: "json_schema", schema: opts.schema } };
  }
  const resp = await client.messages.create(params as Parameters<Anthropic["messages"]["create"]>[0]);
  if (!("content" in resp)) throw new Error("unexpected anthropic stream");
  const block = resp.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") throw new Error("no text in anthropic response");
  return block.text;
}

export async function generateTutorText(
  opts: GenerateTutorOptions,
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<string> {
  // Gemini endpoints reject combining `google_search` tools with `responseJsonSchema`
  // in a single request, so run two steps automatically when both are requested.
  if (cfg.provider === "gemini" && opts.googleSearch && opts.schema) {
    const researchBrief = await callGemini(cfg, {
      system: "You are a rigorous domain researcher. Use web search to gather accurate, up to date curriculum structure, canonical mechanisms, definitions, prerequisite order, and common learner misconceptions. Output a concise, structured plain text research brief.",
      user: opts.user,
      maxTokens: Math.min(4096, Math.max(1200, opts.maxTokens)),
      thinking: opts.thinking ?? "low",
      googleSearch: true,
      timeoutMs: opts.timeoutMs ?? Math.max(cfg.timeoutMs, 30_000),
    });
    return callGemini(cfg, {
      ...opts,
      googleSearch: false,
      user: `${opts.user}\n\nVerified research brief:\n${researchBrief}`,
    });
  }
  return cfg.provider === "gemini" ? callGemini(cfg, opts) : callAnthropic(cfg, opts);
}

// ---- Visual & answer context helpers ---------------------------------------

/** Plain-English description of the on-screen manipulative so /tutor/explain,
 *  /tutor/demo, and /tutor/walkthrough can reference the exact clock hands,
 *  shapes, coins, bars, fractions, or grid point the child sees. */
export function describeVisual(v: ProblemVisual | undefined): string {
  if (!v) return "";
  switch (v.kind) {
    case "fact_ladder": {
      const shown = v.rows.map((r) => `${v.table} x ${r.factor} = ${r.product}`).join(", ");
      return `On screen visual: times table ladder for ${v.table}s showing ${shown} alongside ${v.table} x ${v.target} = ?`;
    }
    case "dot_count":
      return `On screen visual: ${v.count} ${v.icon} tokens in a ${v.layout} layout.`;
    case "ten_frame": {
      const parts = [`${v.frames} ten frame(s) with ${v.a} counters filled`];
      if (v.b) parts.push(`${v.b} more counters`);
      if (v.crossOut) parts.push(`${v.crossOut} crossed out`);
      if (v.showEmptyAsQuestion) parts.push("empty boxes marked ?");
      return `On screen visual: ${parts.join(", ")}.`;
    }
    case "group_ops": {
      if (v.mode === "equal_groups") {
        return `On screen visual: ${v.groups ?? 1} equal groups of ${v.perGroup ?? v.left} ${v.icon} tokens.`;
      }
      const leftLbl = v.labels?.[0] ?? "first group";
      const rightLbl = v.labels?.[1] ?? "second group";
      return v.right !== undefined
        ? `On screen visual: ${v.mode} with ${leftLbl} showing ${v.left} ${v.icon} tokens and ${rightLbl} showing ${v.right}.`
        : `On screen visual: ${v.mode} starting with ${v.left} ${v.icon} tokens.`;
    }
    case "base_ten": {
      const hl = v.highlight ? ` (${v.highlight} highlighted)` : "";
      return `On screen visual: base ten blocks showing ${v.hundreds} hundreds, ${v.tens} tens, and ${v.ones} ones${hl}.`;
    }
    case "coins":
      return `On screen visual: US coins shown: ${v.coins.join(", ")}.`;
    case "array_grid": {
      const cut = v.cutout ? ` with a ${v.cutout.rows} by ${v.cutout.cols} corner cut out` : "";
      const unit = v.unitLabel ? ` (unit: ${v.unitLabel})` : "";
      return `On screen visual: ${v.rows} by ${v.cols} ${v.mode} grid${cut}${unit}.`;
    }
    case "number_line": {
      const bits = [`number line from ${v.min} to ${v.max} stepping by ${v.step}`];
      if (v.marker !== undefined) bits.push(`marker at ${v.marker}`);
      if (v.hopFrom !== undefined && v.hopBy !== undefined) bits.push(`hop starting at ${v.hopFrom} by ${v.hopBy}`);
      if (v.fractionDenom) bits.push(`marked in 1/${v.fractionDenom} ticks`);
      return `On screen visual: ${bits.join(", ")}.`;
    }
    case "fraction_model": {
      const first = `${v.shape} split into ${v.parts} equal parts with ${v.shaded} shaded${v.label ? ` (${v.label})` : ""}`;
      if (v.compare) {
        const second = `${v.compare.shaded} of ${v.compare.parts} shaded${v.compare.label ? ` (${v.compare.label})` : ""}`;
        return `On screen visual: ${first}, beside a second ${v.shape} with ${second}.`;
      }
      return `On screen visual: ${first}.`;
    }
    case "clock_face": {
      const fmt = (h: number, m: number) => `${h}:${String(m).padStart(2, "0")}`;
      if (v.secondClock) {
        return `On screen visual: two analog clocks. First clock shows ${fmt(v.hour, v.minute)}. Second clock shows ${fmt(v.secondClock.hour, v.secondClock.minute)}.`;
      }
      const nextHour = (v.hour % 12) + 1;
      const handPos = v.minute === 0 ? `pointing at ${v.hour}` : `between ${v.hour} and ${nextHour}`;
      const style = v.roman ? " with Roman numerals" : v.showMinuteTicks ? " with minute ticks" : "";
      return `On screen visual: analog clock${style} showing ${fmt(v.hour, v.minute)} (short hour hand ${handPos}, long minute hand at ${v.minute} minutes).`;
    }
    case "data_chart": {
      const scale = v.scale && v.scale > 1 ? ` (scale: each step = ${v.scale})` : "";
      const items = v.items.map((i) => `${i.label}=${i.value}`).join(", ");
      return `On screen visual: ${v.chartType} chart titled "${v.title}"${scale} with values ${items}.`;
    }
    case "geometry_figure": {
      if (v.figure === "polygon") {
        return `On screen visual: 2D polygon (${v.shapeName ?? "shape"} with ${v.sides ?? "?"} straight sides).`;
      }
      if (v.figure === "solid") return `On screen visual: 3D solid (${v.shapeName ?? "solid"}).`;
      if (v.figure === "angle") return `On screen visual: an angle measuring ${v.angleDeg} degrees.`;
      if (v.figure === "grid_point") {
        return `On screen visual: coordinate grid up to ${v.gridMax ?? 6} with a star at x=${v.point?.[0]}, y=${v.point?.[1]}.`;
      }
      if (v.figure === "pattern") {
        return `On screen visual: shape pattern [${(v.patternItems ?? []).join(", ")}, ?].`;
      }
      return `On screen visual: ${v.figure} figure${v.shapeName ? ` (${v.shapeName})` : ""}.`;
    }
    case "concept_card": {
      const parts = [`concept card titled "${v.title}"`];
      if (v.badge) parts.push(`badge "${v.badge}"`);
      if (v.steps?.length) parts.push(`steps: ${v.steps.join(" -> ")}`);
      if (v.facts?.length) parts.push(`facts: ${v.facts.map((f) => `${f.label}: ${f.value}`).join("; ")}`);
      if (v.note) parts.push(`note: ${v.note}`);
      return `On screen visual: ${parts.join(", ")}.`;
    }
    case "interactive_sim": {
      const parts = [`interactive ${v.archetype} visual titled "${v.title}"`];
      if (v.badge) parts.push(`badge "${v.badge}"`);
      if (v.subtitle) parts.push(v.subtitle);
      return `On screen visual: ${parts.join(", ")}.`;
    }
  }
}

export function describeInputChoices(input: Problem["input"]): string {
  if (input?.kind === "choice") {
    return `Answer choices shown: ${input.options.map((o) => o.label).join(", ")}.`;
  }
  if (input?.kind === "free_text") {
    return `Free text active recall prompt (fallback choices after 2 misses: ${input.fallbackOptions.map((o) => o.label).join(", ")}).`;
  }
  return "";
}

const ONES_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS_WORDS = ["", "", "twenty", "thirty", "forty", "fifty"];

function minuteToWords(m: number): string {
  if (m < 20) return ONES_WORDS[m] ?? String(m);
  const t = Math.floor(m / 10), o = m % 10;
  return o === 0 ? TENS_WORDS[t] : `${TENS_WORDS[t]} ${ONES_WORDS[o]}`;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Numeric standalone token leak check (kept backwards-compatible for existing tests). */
export function leaksNumericAnswer(text: string, answer: number): boolean {
  return new RegExp(`(?<!\\d)${escapeRe(String(answer))}(?!\\d)`).test(text);
}

/** Input-aware answer leak check for /tutor/explain: catches numeric answers,
 *  choice labels ("Obtuse", "Square", "(4, 2)"), fractions ("3/4"), and clock
 *  times ("3:45", "three forty five", or stating both the hour AND full minute count).
 *  Avoids false positives on shape_name ("Tap the pentagon!", where answer=5 is side count). */
export function leaksProblemAnswer(
  text: string,
  problem: Pick<Problem, "answer" | "answerText" | "input" | "topicId">,
): boolean {
  const lower = text.toLowerCase();
  if (problem.input?.kind === "choice") {
    // For "Tap the pentagon!", the shape name is in the prompt and answer=5 is the side count.
    if (problem.topicId === "mt_KJeEeTutJI") return false;
    const rawVal = problem.input.correctValue.trim();
    const opt = problem.input.options.find((o) => o.value === rawVal);
    const targets = new Set([rawVal, opt?.label ?? "", problem.answerText ?? ""].filter(Boolean));
    for (const target of targets) {
      const tLower = target.toLowerCase();
      if (/^[a-z0-9 ]+$/i.test(tLower)) {
        if (new RegExp(`\\b${escapeRe(tLower)}\\b`, "i").test(lower)) return true;
      } else if (lower.includes(tLower)) {
        return true;
      }
      // Also catch coordinate pairs spoken as "4, 2" or "four, two"
      const coord = tLower.match(/^\(\s*(\d+)\s*,\s*(\d+)\s*\)$/);
      if (coord) {
        const a = Number(coord[1]), b = Number(coord[2]);
        const aw = ONES_WORDS[a] ?? String(a), bw = ONES_WORDS[b] ?? String(b);
        if (new RegExp(`\\b(?:${a}|${aw})\\s*,\\s*(?:${b}|${bw})\\b`, "i").test(lower)) return true;
      }
    }
    return false;
  }

  if (problem.input?.kind === "time") {
    const { hour, minute } = problem.input;
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    const formatted = formatCorrectAnswer(problem);
    if (text.includes(formatted)) return true;
    const hWord = ONES_WORDS[h12] ?? String(h12);
    const hasHour = new RegExp(`\\b(?:${h12}|${hWord})\\b`, "i").test(lower);
    if (minute === 0) {
      return new RegExp(`\\b(?:${h12}|${hWord})\\s*o'?clock\\b`, "i").test(lower);
    }
    const minWords = minuteToWords(minute);
    const hasMin =
      new RegExp(`(?<!\\d)${minute}(?!\\d)`).test(text) ||
      new RegExp(`\\b${escapeRe(minWords)}\\b`, "i").test(lower);
    if (hasHour && hasMin) return true;
    if (minute === 30 && new RegExp(`\\bhalf past (?:${h12}|${hWord})\\b`, "i").test(lower)) return true;
    if (minute === 15 && new RegExp(`\\bquarter past (?:${h12}|${hWord})\\b`, "i").test(lower)) return true;
    if (minute === 45) {
      const nextH = (h12 % 12) + 1;
      const nextW = ONES_WORDS[nextH] ?? String(nextH);
      if (new RegExp(`\\bquarter to (?:${nextH}|${nextW})\\b`, "i").test(lower)) return true;
    }
    return false;
  }

  if (problem.input?.kind === "fraction") {
    const frac = `${problem.input.numerator}/${problem.input.denominator}`;
    return text.includes(frac);
  }

  if (problem.input?.kind === "free_text") {
    const targets = new Set(
      [problem.input.expectedAnswer, ...(problem.input.acceptedAnswers ?? []), problem.answerText ?? ""]
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length >= 3),
    );
    for (const target of targets) {
      if (/^[a-z0-9 ]+$/i.test(target)) {
        if (new RegExp(`\\b${escapeRe(target)}\\b`, "i").test(lower)) return true;
      } else if (lower.includes(target)) {
        return true;
      }
    }
    return false;
  }

  if (problem.answerText && lower.includes(problem.answerText.toLowerCase())) return true;
  return leaksNumericAnswer(text, problem.answer);
}
