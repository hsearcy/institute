// server/src/conceptGrader.ts — hybrid free-text active-recall grader:
// 1. Instant deterministic local match (aliases / normalized exact match)
// 2. Semantic LLM rubric grading (Gemini Helium / Claude) with concise
//    non-leaking mechanistic nudge feedback
// 3. Offline / no-key keyword-overlap heuristic fallback
import {
  GradeConceptResponseSchema,
  checkFreeTextLocal,
  normalizeRecallText,
  type GradeConceptRequest,
  type GradeConceptResponse,
} from "@institute/shared";
import {
  generateTutorText,
  leaksProblemAnswer,
  resolveTutorConfig,
  type TutorConfig,
} from "./tutorLlm.ts";
import { sanitizeNoDashes } from "./curriculumGraphs.ts";

const STOPWORDS = new Set([
  "of", "in", "to", "for", "is", "are", "was", "were", "be", "been", "by", "on",
  "at", "with", "that", "this", "from", "into", "and", "or", "as", "it", "its",
  "they", "their", "them", "when", "where", "which", "who", "what", "how", "does",
  "do", "can", "will", "would", "than", "then", "also", "very", "more", "most",
]);

const GRADE_SCHEMA = {
  type: "object",
  properties: {
    correct: { type: "boolean" },
    partial: { type: "boolean" },
    feedback: {
      type: "string",
      description: "One concise mechanistic nudge or confirmation, at most 220 characters, zero em or en dashes.",
    },
  },
  required: ["correct", "partial", "feedback"],
  additionalProperties: false,
} as const;

const GRADER_SYSTEM = `You are a concise, rigorous domain tutor grading an adult learner's free text active recall answer inside Institute: The Wildreach.
Evaluate semantic accuracy against the expected answer, accepted aliases, and grading rubric.

Rules:
- Mark correct: true when the learner states the right concept, structure, or mechanism, even with different phrasing, standard abbreviations, or minor spelling typos.
- Mark correct: false, partial: true when the learner is on the right track or names a related component, but misses a required distinction in the rubric.
- Mark correct: false, partial: false when the answer reflects a misconception or unrelated concept.
- feedback MUST be 1 crisp sentence (at most 220 characters), warm and direct.
- ZERO em dashes or en dashes in feedback. Use commas or periods instead.
- CRITICAL: When correct is false and attemptNumber is 1 or 2, NEVER state or spell out the expectedAnswer or any acceptedAnswers verbatim in feedback! Give a mechanistic nudge pointing toward the process, location, or contrast that unlocks the answer.
Reply with the JSON object only.`;

function contentTokens(raw: string): string[] {
  return normalizeRecallText(raw)
    .split(" ")
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j]!;
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j]!, dp[j - 1]!);
      prev = tmp;
    }
  }
  return dp[b.length]!;
}

function tokenMatches(u: string, t: string): boolean {
  if (u === t) return true;
  if (u.length >= 4 && t.length >= 4 && (u.startsWith(t) || t.startsWith(u))) {
    return Math.abs(u.length - t.length) <= 3;
  }
  if (u.length >= 5 && t.length >= 5 && editDistance(u, t) <= 1) return true;
  return false;
}

function trimFeedback(raw: string, maxLen = 220): string {
  const cleaned = sanitizeNoDashes(raw).replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  const cut = cleaned.slice(0, maxLen - 1);
  const lastStop = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("!"), cut.lastIndexOf("?"));
  if (lastStop >= 60) return cut.slice(0, lastStop + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}.`;
}

function leaksExpected(feedback: string, req: GradeConceptRequest): boolean {
  return leaksProblemAnswer(feedback, {
    answer: 0,
    answerText: req.expectedAnswer,
    topicId: req.topicId,
    input: {
      kind: "free_text",
      expectedAnswer: req.expectedAnswer,
      acceptedAnswers: req.acceptedAnswers,
      rubric: req.rubric,
      fallbackOptions: [
        { value: req.expectedAnswer, label: req.expectedAnswer },
        { value: "other", label: "other" },
      ],
      fallbackCorrectValue: req.expectedAnswer,
    },
  });
}

function safeNonLeakingNudge(req: GradeConceptRequest, partial: boolean): string {
  if (partial) {
    return req.attemptNumber >= 2
      ? "You are very close. Narrow in on the exact structure or step that drives this mechanism."
      : "Close, you have part of the idea. Think about the specific mechanism or compartment involved.";
  }
  return req.attemptNumber >= 2
    ? "Not quite there yet. Trace what changes at the membrane, enzyme, or pathway step in this scenario."
    : "Not quite yet. Focus on the underlying mechanism and how the system responds here.";
}

/** Deterministic offline keyword-overlap fallback grader. */
export function heuristicGradeConceptAnswer(req: GradeConceptRequest): GradeConceptResponse {
  const userTokens = contentTokens(req.userAnswer);
  if (userTokens.length === 0) {
    return {
      correct: false,
      partial: false,
      feedback: safeNonLeakingNudge(req, false),
      matchedLocal: false,
    };
  }

  const targets = [req.expectedAnswer, ...(req.acceptedAnswers ?? [])].filter(Boolean);
  let bestScore = 0;
  let bestMatchedCount = 0;
  let bestTargetLen = 1;

  for (const target of targets) {
    const tTokens = contentTokens(target);
    if (tTokens.length === 0) continue;
    let matched = 0;
    for (const tt of tTokens) {
      if (userTokens.some((ut) => tokenMatches(ut, tt))) matched += 1;
    }
    const recall = matched / tTokens.length;
    if (recall > bestScore) {
      bestScore = recall;
      bestMatchedCount = matched;
      bestTargetLen = tTokens.length;
    }
  }

  // Require full match on 1-token answers (or 1-edit typo on >=5 char word) and
  // >=80% keyword coverage on multi-token answers.
  const isCorrect =
    (bestTargetLen === 1 && bestMatchedCount === 1 && userTokens.length <= 4) ||
    (bestTargetLen >= 2 && bestScore >= 0.8);

  if (isCorrect) {
    return {
      correct: true,
      partial: false,
      feedback: "Good recall! That captures the core mechanism.",
      matchedLocal: false,
    };
  }

  if (bestScore >= 0.4 || bestMatchedCount >= 1) {
    return {
      correct: false,
      partial: true,
      feedback: safeNonLeakingNudge(req, true),
      matchedLocal: false,
    };
  }

  return {
    correct: false,
    partial: false,
    feedback: safeNonLeakingNudge(req, false),
    matchedLocal: false,
  };
}

export async function gradeConceptAnswer(
  req: GradeConceptRequest,
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<GradeConceptResponse> {
  // 1. Fast deterministic local exact/alias match.
  const localHit = checkFreeTextLocal(
    {
      expectedAnswer: req.expectedAnswer,
      acceptedAnswers: req.acceptedAnswers,
      fallbackCorrectValue: req.expectedAnswer,
    },
    req.userAnswer,
    false,
  );
  if (localHit) {
    return {
      correct: true,
      partial: false,
      feedback: "Spot on!",
      matchedLocal: true,
    };
  }

  // 2. Semantic LLM rubric grading when an API key is available.
  const hasKey = cfg.provider === "gemini" ? !!cfg.geminiApiKey : !!cfg.anthropicApiKey;
  if (!hasKey) {
    return heuristicGradeConceptAnswer(req);
  }

  const userPayload = [
    `Question: ${req.prompt}`,
    `Expected answer: ${req.expectedAnswer}`,
    req.acceptedAnswers.length ? `Accepted aliases: ${req.acceptedAnswers.join(", ")}` : "",
    `Rubric: ${req.rubric}`,
    `Attempt number: ${req.attemptNumber}`,
    `Learner answer: ${req.userAnswer}`,
  ].filter(Boolean).join("\n");

  try {
    const raw = await generateTutorText(
      {
        system: GRADER_SYSTEM,
        user: userPayload,
        maxTokens: 280,
        schema: GRADE_SCHEMA as unknown as Record<string, unknown>,
        thinking: "minimal",
      },
      cfg,
    );
    const parsed = JSON.parse(raw) as { correct?: unknown; partial?: unknown; feedback?: unknown };
    const correct = Boolean(parsed.correct);
    const partial = !correct && Boolean(parsed.partial);
    let feedback = typeof parsed.feedback === "string" && parsed.feedback.trim()
      ? trimFeedback(parsed.feedback, 220)
      : correct
        ? "Spot on!"
        : safeNonLeakingNudge(req, partial);

    // Guard against answer leakage on misses (attempts 1 and 2).
    if (!correct && req.attemptNumber < 3 && leaksExpected(feedback, req)) {
      feedback = safeNonLeakingNudge(req, partial);
    }

    return GradeConceptResponseSchema.parse({
      correct,
      partial,
      feedback,
      matchedLocal: false,
    });
  } catch (e) {
    console.warn("[conceptGrader] LLM grading failed, heuristic fallback:", (e as Error)?.message);
    return heuristicGradeConceptAnswer(req);
  }
}
