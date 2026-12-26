// The contract shared by the web game and the tutor server. A single typed
// schema across the boundary — validated at runtime — so a malformed problem can
// never slip through (the v1 tutor's worst bug class was JS↔Ruby schema drift).
import { z } from "zod";
import {
  ConceptCardVisualSchema,
  FreeTextInputSchema,
  InteractiveSimVisualSchema,
  checkFreeTextLocal,
} from "./curriculum.ts";

/** The legacy per-skill ladder, kept for attempt rows and mastery stats. */
export const SKILLS = [
  "add_within_20",
  "subtraction",
  "skip_counting",
  "place_value",
  "multiplication",
  "division",
] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_LABELS: Record<Skill, string> = {
  add_within_20: "Addition to 20",
  subtraction: "Subtraction",
  skip_counting: "Skip-counting",
  place_value: "Place value",
  multiplication: "Multiplication",
  division: "Division",
};

/** Extra on-screen context shown with a problem. Pure serializable specs rendered
 *  as crisp storybook SVGs/HTML in Wildreach so young and older learners alike get
 *  real manipulatives (dot patterns, ten frames, base ten blocks, coins, clocks,
 *  fraction models, number lines, charts, and geometry figures). */
export const ProblemVisualSchema = z.discriminatedUnion("kind", [
  /** Nearby facts from the same times table, e.g. 8 × 6 = 48 above 8 × 7 = ?.
   *  `rows` never contains the target factor; the client inserts the "?" row. */
  z.object({
    kind: z.literal("fact_ladder"),
    table: z.number().int(),
    target: z.number().int(),
    rows: z.array(z.object({ factor: z.number().int(), product: z.number().int() })),
  }),
  /** Countable collection of storybook tokens for subitising (1..5) and counting (1..20). */
  z.object({
    kind: z.literal("dot_count"),
    count: z.number().int().min(1).max(30),
    layout: z.enum(["dice", "line", "array", "scattered"]),
    icon: z.enum(["dot", "berry", "star", "gem", "acorn"]),
  }),
  /** One or two 10-frames (2×5 grids) for parts of 10, number bonds, and teen numbers. */
  z.object({
    kind: z.literal("ten_frame"),
    frames: z.union([z.literal(1), z.literal(2)]),
    a: z.number().int().min(0).max(20),
    b: z.number().int().min(0).max(20).optional(),
    showEmptyAsQuestion: z.boolean().optional(),
    crossOut: z.number().int().min(0).max(20).optional(),
  }),
  /** Two visual groups for comparing more/fewer, combining addition, take-away, or equal groups. */
  z.object({
    kind: z.literal("group_ops"),
    mode: z.enum(["compare", "combine", "take_away", "equal_groups"]),
    left: z.number().int().min(0).max(20),
    right: z.number().int().min(0).max(20).optional(),
    groups: z.number().int().min(1).max(12).optional(),
    perGroup: z.number().int().min(1).max(12).optional(),
    icon: z.enum(["berry", "star", "gem", "acorn"]),
    labels: z.tuple([z.string(), z.string()]).optional(),
  }),
  /** Base-ten manipulative blocks: hundred flats, ten rods, and unit cubes. */
  z.object({
    kind: z.literal("base_ten"),
    hundreds: z.number().int().min(0).max(9),
    tens: z.number().int().min(0).max(19),
    ones: z.number().int().min(0).max(19),
    highlight: z.enum(["hundreds", "tens", "ones"]).optional(),
  }),
  /** Stylized US coins for coin recognition, summing, and making change. */
  z.object({
    kind: z.literal("coins"),
    coins: z.array(z.enum(["penny", "nickel", "dime", "quarter"])).min(1).max(12),
  }),
  /** Array of dots, tiled area rectangle, perimeter sides, or L-shaped compound area. */
  z.object({
    kind: z.literal("array_grid"),
    rows: z.number().int().min(1).max(15),
    cols: z.number().int().min(1).max(15),
    mode: z.enum(["dots", "tiles", "perimeter", "compound"]),
    cutout: z.object({ rows: z.number().int().min(1), cols: z.number().int().min(1) }).optional(),
    unitLabel: z.string().optional(),
  }),
  /** Marked number line with optional marker, hop arc, negative range, or fraction ticks. */
  z.object({
    kind: z.literal("number_line"),
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    marker: z.number().optional(),
    targetUnknown: z.boolean().optional(),
    hopFrom: z.number().optional(),
    hopBy: z.number().optional(),
    fractionDenom: z.number().int().min(2).max(12).optional(),
  }),
  /** Shaded fraction strip or pie circle, with optional second model for comparison. */
  z.object({
    kind: z.literal("fraction_model"),
    shape: z.enum(["bar", "circle"]),
    parts: z.number().int().min(2).max(12),
    shaded: z.number().int().min(0).max(12),
    label: z.string().optional(),
    compare: z.object({
      parts: z.number().int().min(2).max(12),
      shaded: z.number().int().min(0).max(12),
      label: z.string().optional(),
    }).optional(),
  }),
  /** Analog clock face with hour and minute hands, optional Roman numerals. */
  z.object({
    kind: z.literal("clock_face"),
    hour: z.number().int().min(0).max(23),
    minute: z.number().int().min(0).max(59),
    roman: z.boolean().optional(),
    showMinuteTicks: z.boolean().optional(),
    secondClock: z.object({
      hour: z.number().int().min(0).max(23),
      minute: z.number().int().min(0).max(59),
    }).optional(),
  }),
  /** Simple storybook bar chart, pictogram, or tally table. */
  z.object({
    kind: z.literal("data_chart"),
    chartType: z.enum(["bar", "pictogram", "tally"]),
    title: z.string(),
    scale: z.number().int().positive().optional(),
    items: z.array(z.object({ label: z.string(), value: z.number().int().min(0) })).min(2).max(6),
  }),
  /** Geometry figure: 2D polygon, 3D solid, angle, symmetry, coordinate grid, or visual pattern. */
  z.object({
    kind: z.literal("geometry_figure"),
    figure: z.enum(["polygon", "solid", "angle", "symmetry", "grid_point", "pattern"]),
    shapeName: z.string().optional(),
    sides: z.number().int().min(3).max(12).optional(),
    angleDeg: z.number().min(10).max(175).optional(),
    point: z.tuple([z.number().int(), z.number().int()]).optional(),
    gridMax: z.number().int().min(4).max(10).optional(),
    patternItems: z.array(z.string()).optional(),
    showQuestionSlot: z.boolean().optional(),
  }),
  /** Structured concept card / Field Atlas plate visual for custom knowledge-graph subjects. */
  ConceptCardVisualSchema,
  /** Declarative parameterized interactive micro-simulation (e.g. compare_mirror, pathway_cascade). */
  InteractiveSimVisualSchema,
]);
export type ProblemVisual = z.infer<typeof ProblemVisualSchema>;

export const ChoiceOptionSchema = z.object({
  value: z.string(),
  label: z.string(),
  sublabel: z.string().optional(),
  /** Optional visual icon token rendered on the choice button (e.g. "shape:triangle"). */
  icon: z.string().optional(),
  /** When true, show the large visual icon instead of the text label (for non-readers). */
  iconOnly: z.boolean().optional(),
});
export type ChoiceOption = z.infer<typeof ChoiceOptionSchema>;

/** How the learner answers this problem. Omitted defaults to unsigned integer numeric input. */
export const ProblemInputSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("numeric"),
    allowNegative: z.boolean().optional(),
    allowDecimal: z.boolean().optional(),
    maxLength: z.number().int().min(1).max(10).optional(),
  }),
  z.object({
    kind: z.literal("choice"),
    options: z.array(ChoiceOptionSchema).min(2).max(6),
    correctValue: z.string(),
  }),
  z.object({
    kind: z.literal("fraction"),
    numerator: z.number().int(),
    denominator: z.number().int().positive(),
    acceptEquivalent: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal("time"),
    hour: z.number().int().min(0).max(23),
    minute: z.number().int().min(0).max(59),
    is24Hour: z.boolean().optional(),
  }),
  /** Active-recall free text with LLM semantic grading and 4-option fallback after 2 misses. */
  FreeTextInputSchema,
]);
export type ProblemInput = z.infer<typeof ProblemInputSchema>;

/** One math problem. */
export const ProblemSchema = z.object({
  /** Unique id (the server stamps this). */
  id: z.string(),
  skill: z.enum(SKILLS),
  /** Curated-graph topic this problem exercises (Marble taxonomy id). */
  topicId: z.string().optional(),
  /** Short kid-facing topic label for the HUD, e.g. "Number Bonds". */
  topicLabel: z.string().optional(),
  /** Cognitive item kind for custom Knowledge Graphs (occlusion, contrast, perturbation, synthesis, recall). */
  itemKind: z.enum(["occlusion", "contrast", "perturbation", "synthesis", "recall"]).optional(),
  /** He has never met this topic: show the worked demonstration first. */
  newTopic: z.boolean().optional(),
  /** Written form shown on screen, e.g. "8 + 7" or a short conceptual scenario. */
  prompt: z.string().min(1).max(400),
  /** Kid-friendly spoken form the tutor reads, e.g. "What is eight plus seven?". */
  spoken: z.string().min(1).max(480),
  /** The correct numeric answer (integers, signed integers, decimals, or canonical numeric code for non-numeric choices). */
  answer: z.number().min(-1_000_000).max(1_000_000),
  /** Optional display/canonical answer text for fractions ("3/4"), times ("2:45"), or concept answers. */
  answerText: z.string().max(240).optional(),
  /** Optional input mode (defaults to plain numeric input when absent). */
  input: ProblemInputSchema.optional(),
  /** 0..1 difficulty, for telemetry and adaptivity. */
  difficulty: z.number().min(0).max(1),
  /** A warm, helpful strategy hint, shown if the learner gets stuck. */
  hint: z.string().max(360).optional(),
  /** Optional on-screen context (see ProblemVisualSchema). */
  visual: ProblemVisualSchema.optional(),
  /** Fuller context shown only when he asks for help (or after a second miss),
   *  e.g. the whole times table with this fact as "?". */
  helpVisual: ProblemVisualSchema.optional(),
});
export type Problem = z.infer<typeof ProblemSchema>;

/** Human-friendly display string for a problem's correct answer. */
export function formatCorrectAnswer(p: Pick<Problem, "answer" | "answerText" | "input">): string {
  if (p.answerText) return p.answerText;
  if (p.input?.kind === "choice") {
    const choice = p.input;
    const opt = choice.options.find((o) => o.value === choice.correctValue);
    return opt?.label ?? choice.correctValue;
  }
  if (p.input?.kind === "fraction") return `${p.input.numerator}/${p.input.denominator}`;
  if (p.input?.kind === "time") {
    return `${p.input.hour}:${String(p.input.minute).padStart(2, "0")}`;
  }
  if (p.input?.kind === "free_text") {
    return p.input.expectedAnswer;
  }
  return String(p.answer);
}

/** Deterministic answer checker shared across client and server for every input mode. */
export function checkProblemAnswer(
  p: Pick<Problem, "answer" | "answerText" | "input">,
  rawInput: string,
): boolean {
  const cleaned = rawInput.trim().replace(/[−–—]/g, "-");
  if (!cleaned) return false;
  const mode = p.input;

  if (mode?.kind === "choice") {
    return cleaned.toLowerCase() === mode.correctValue.trim().toLowerCase();
  }

  if (mode?.kind === "free_text") {
    return (
      checkFreeTextLocal(mode, cleaned, false) ||
      checkFreeTextLocal(mode, cleaned, true)
    );
  }

  if (mode?.kind === "fraction") {
    const m = cleaned.match(/^(-?\d+)\s*\/\s*(\d+)$/);
    if (!m) return false;
    const num = Number(m[1]), den = Number(m[2]);
    if (!Number.isInteger(num) || !Number.isInteger(den) || den <= 0) return false;
    if (mode.acceptEquivalent !== false) {
      return num * mode.denominator === mode.numerator * den;
    }
    return num === mode.numerator && den === mode.denominator;
  }

  if (mode?.kind === "time") {
    const m = cleaned.match(/^(\d{1,2})\s*:\s*(\d{2})$/);
    if (!m) return false;
    const h = Number(m[1]), min = Number(m[2]);
    if (min !== mode.minute) return false;
    if (mode.is24Hour) return h === mode.hour;
    const norm12 = (x: number) => (x % 12 === 0 ? 12 : x % 12);
    return norm12(h) === norm12(mode.hour);
  }

  // Default: numeric (integer, signed integer, or decimal)
  const allowNeg = mode?.kind === "numeric" ? !!mode.allowNegative || p.answer < 0 : p.answer < 0;
  const allowDec = mode?.kind === "numeric" ? !!mode.allowDecimal || !Number.isInteger(p.answer) : !Number.isInteger(p.answer);
  const pattern = allowDec
    ? (allowNeg ? /^-?(?:\d+\.?\d*|\.\d+)$/ : /^(?:\d+\.?\d*|\.\d+)$/)
    : (allowNeg ? /^-?\d+$/ : /^\d+$/);
  if (!pattern.test(cleaned)) return false;
  const val = Number(cleaned);
  if (!Number.isFinite(val)) return false;
  return allowDec ? Math.abs(val - p.answer) < 1e-6 : val === p.answer;
}

/** Speculative pre-generation: the next problem for BOTH outcomes of the current
 *  one, so whichever the kid does, the next problem is already loaded (zero wait). */
export const BranchesSchema = z.object({
  right: ProblemSchema, // got it right → build on it / stretch
  wrong: ProblemSchema, // got it wrong → reinforce / ease off
});
export type Branches = z.infer<typeof BranchesSchema>;

/** One recorded answer — drives mastery + the LLM's next-difficulty decision. */
export const AttemptSchema = z.object({
  profileId: z.string(),
  problemId: z.string(),
  skill: z.enum(SKILLS),
  /** Curated-graph topic the problem exercised (drives topic mastery + unlocks). */
  topicId: z.string().optional(),
  correct: z.boolean(),
  solveMs: z.number().int().min(0),
  /** Granular assistance level: 0=unaided, 1=visual hint/primer, 2=4-choice fallback, 3=walkthrough/skip. */
  assistLevel: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).optional(),
  /** Cognitive item kind for transfer mastery tracking. */
  itemKind: z.enum(["occlusion", "contrast", "perturbation", "synthesis", "recall"]).optional(),
});
export type Attempt = z.infer<typeof AttemptSchema>;

// ---- API payloads ---------------------------------------------------------

export const StartRequestSchema = z.object({ profileId: z.string() });
export type StartRequest = z.infer<typeof StartRequestSchema>;

/** Pre-generate the two follow-ups for the problem currently on screen. */
export const BranchesRequestSchema = z.object({
  profileId: z.string(),
  current: ProblemSchema,
});
export type BranchesRequest = z.infer<typeof BranchesRequestSchema>;

/** A brand-new topic's demonstration: one worked example he only watches. */
export const DemoRequestSchema = z.object({
  profileId: z.string(),
  topicId: z.string(),
});
export type DemoRequest = z.infer<typeof DemoRequestSchema>;
export const DemoResponseSchema = z.object({
  kidLabel: z.string(),
  name: z.string(),
  example: z.object({
    prompt: z.string(),
    spoken: z.string(),
    answer: z.number(),
    answerText: z.string().optional(),
    input: ProblemInputSchema.optional(),
    hint: z.string().optional(),
    visual: ProblemVisualSchema.optional(),
  }),
  script: z.string(),
});
export type DemoResponse = z.infer<typeof DemoResponseSchema>;

/** Kid taps 🎓 → the tutor explains THIS problem aloud (never stating the answer). */
export const ExplainRequestSchema = z.object({
  profileId: z.string(),
  problem: ProblemSchema,
});
export type ExplainRequest = z.infer<typeof ExplainRequestSchema>;
export const ExplainResponseSchema = z.object({ text: z.string().min(1).max(600) });
export type ExplainResponse = z.infer<typeof ExplainResponseSchema>;

export const DemoAckRequestSchema = z.object({
  profileId: z.string().min(1),
  topicId: z.string().min(1),
});
export type DemoAckRequest = z.infer<typeof DemoAckRequestSchema>;

export const TtsRequestSchema = z.object({
  text: z.string().min(1).max(600),
  speed: z.number().min(0.75).max(1.5).optional(),
});
export type TtsRequest = z.infer<typeof TtsRequestSchema>;

// ---- Adaptive onboarding placement (Professor Ares Field Check) ------------

export const PlacementStrandSchema = z.enum(["arithmetic", "muldiv", "fractions", "applied"]);
export type PlacementStrand = z.infer<typeof PlacementStrandSchema>;

export const PlacementAnswerRecordSchema = z.object({
  strand: PlacementStrandSchema.optional(),
  rung: z.number().int().min(0).max(6),
  topicId: z.string(),
  correct: z.boolean(),
  skipped: z.boolean().optional(),
  solveMs: z.number().int().min(0).optional(),
});
export type PlacementAnswerRecord = z.infer<typeof PlacementAnswerRecordSchema>;

export const PlacementNextRequestSchema = z.object({
  profileId: z.string(),
  history: z.array(PlacementAnswerRecordSchema).max(24),
  /** Optional familiarity calibration for custom graphs: "beginner" skips straight to Tier-0 roots. */
  familiarity: z.enum(["beginner", "intermediate", "experienced"]).optional(),
});
export type PlacementNextRequest = z.infer<typeof PlacementNextRequestSchema>;

export const PlacementSummarySchema = z.object({
  placedRung: z.number().int().min(0).max(6),
  gradeBand: z.enum(["prek", "k1", "g23", "g45"]),
  rankTitle: z.string(),
  masteredTopicIds: z.array(z.string()),
  unlockedPreviewLabels: z.array(z.string()),
  strandLevels: z.record(z.string(), z.number().int().min(0).max(6)).optional(),
});
export type PlacementSummary = z.infer<typeof PlacementSummarySchema>;

export const PlacementNextResponseSchema = z.discriminatedUnion("done", [
  z.object({
    done: z.literal(false),
    step: z.number().int().min(1),
    estimatedTotal: z.number().int().min(1),
    strand: PlacementStrandSchema,
    strandLabel: z.string(),
    rung: z.number().int().min(0).max(6),
    problem: ProblemSchema,
  }),
  z.object({
    done: z.literal(true),
    summary: PlacementSummarySchema,
  }),
]);
export type PlacementNextResponse = z.infer<typeof PlacementNextResponseSchema>;

export const PlacementCompleteRequestSchema = z.object({
  profileId: z.string(),
  history: z.array(PlacementAnswerRecordSchema).max(24),
  /** Optional explicit starting rung (e.g. 0 when choosing "Start from the beginning"). */
  forceRung: z.number().int().min(0).max(6).optional(),
});
export type PlacementCompleteRequest = z.infer<typeof PlacementCompleteRequestSchema>;

// ---- Professor Ares's Field Workshop (Interactive Deep-Dive Lessons) -------

export const WorkshopSceneModeSchema = z.enum([
  "count",
  "add_join",
  "make_ten",
  "take_away",
  "equal_groups",
  "fair_share",
  "compare",
  "chalkboard",
]);
export type WorkshopSceneMode = z.infer<typeof WorkshopSceneModeSchema>;

export const WorkshopSceneActionSchema = z.enum([
  "idle",
  "highlight_left",
  "highlight_right",
  "join_together",
  "move_to_ten",
  "walk_away",
  "split_groups",
  "cheer",
]);
export type WorkshopSceneAction = z.infer<typeof WorkshopSceneActionSchema>;

export const WorkshopWildlingGroupSchema = z.object({
  speciesId: z.string(),
  speciesName: z.string(),
  count: z.number().int().min(0).max(20),
  label: z.string().optional(),
  role: z.enum(["left", "right", "stay", "leave", "moved", "group"]).optional(),
});
export type WorkshopWildlingGroup = z.infer<typeof WorkshopWildlingGroupSchema>;

export const WorkshopSceneCueSchema = z.object({
  mode: WorkshopSceneModeSchema,
  groups: z.array(WorkshopWildlingGroupSchema).max(6),
  action: WorkshopSceneActionSchema.default("idle"),
  /** Optional count of Wildlings that shift (e.g. move_to_ten or walk_away). */
  shiftCount: z.number().int().min(0).max(20).optional(),
  /** Optional number of equal rows/groups (for equal_groups / fair_share). */
  groupCount: z.number().int().min(1).max(6).optional(),
  callout: z.string().optional(),
});
export type WorkshopSceneCue = z.infer<typeof WorkshopSceneCueSchema>;

export const WorkshopIDoBeatSchema = z.object({
  title: z.string(),
  spoken: z.string(),
  equation: z.string().optional(),
  scene: WorkshopSceneCueSchema,
  visual: ProblemVisualSchema.optional(),
});
export type WorkshopIDoBeat = z.infer<typeof WorkshopIDoBeatSchema>;

export const WorkshopMicroStepSchema = z.object({
  prompt: z.string(),
  spoken: z.string(),
  answer: z.number(),
  answerText: z.string().optional(),
  input: ProblemInputSchema.optional(),
  hint: z.string(),
  praise: z.string(),
  scene: WorkshopSceneCueSchema,
  afterScene: WorkshopSceneCueSchema.optional(),
  visual: ProblemVisualSchema.optional(),
});
export type WorkshopMicroStep = z.infer<typeof WorkshopMicroStepSchema>;

export const WorkshopWeDoProblemSchema = z.object({
  intro: z.string(),
  problemPrompt: z.string(),
  steps: z.array(WorkshopMicroStepSchema).min(1).max(4),
});
export type WorkshopWeDoProblem = z.infer<typeof WorkshopWeDoProblemSchema>;

export const WorkshopYouDoProblemSchema = z.object({
  intro: z.string(),
  problem: ProblemSchema,
  scene: WorkshopSceneCueSchema,
});
export type WorkshopYouDoProblem = z.infer<typeof WorkshopYouDoProblemSchema>;

export const WorkshopLessonSchema = z.object({
  lessonId: z.string(),
  topicId: z.string(),
  topicLabel: z.string(),
  topicName: z.string(),
  strategyName: z.string(),
  welcomeLine: z.string(),
  iDo: z.array(WorkshopIDoBeatSchema).min(2).max(4),
  weDo: z.array(WorkshopWeDoProblemSchema).min(1).max(3),
  youDo: z.array(WorkshopYouDoProblemSchema).min(1).max(3),
  closingPrompt: z.string(),
});
export type WorkshopLesson = z.infer<typeof WorkshopLessonSchema>;

export const WorkshopTopicOptionSchema = z.object({
  topicId: z.string(),
  kidLabel: z.string(),
  name: z.string(),
  domain: z.string(),
  state: z.enum(["struggling", "practicing", "frontier", "mastered"]),
  struggleScore: z.number(),
  recentMisses: z.number().int().min(0),
  recentSkips: z.number().int().min(0),
  attempts: z.number().int().min(0),
  accuracyPct: z.number().int().min(0).max(100).nullable(),
  reason: z.string(),
});
export type WorkshopTopicOption = z.infer<typeof WorkshopTopicOptionSchema>;

export const WorkshopCheckResponseSchema = z.object({
  shouldInvite: z.boolean(),
  recommendedTopic: WorkshopTopicOptionSchema.nullable(),
  topics: z.array(WorkshopTopicOptionSchema),
});
export type WorkshopCheckResponse = z.infer<typeof WorkshopCheckResponseSchema>;

export const WorkshopLessonRequestSchema = z.object({
  profileId: z.string(),
  topicId: z.string(),
  round: z.number().int().min(1).max(20).optional(),
  partnerSpeciesId: z.string().optional(),
});
export type WorkshopLessonRequest = z.infer<typeof WorkshopLessonRequestSchema>;

export const WorkshopActionRequestSchema = z.object({
  profileId: z.string(),
  topicId: z.string(),
  roundsCompleted: z.number().int().min(1).max(20).optional(),
});
export type WorkshopActionRequest = z.infer<typeof WorkshopActionRequestSchema>;

export const WorkshopCompleteResponseSchema = z.object({
  ok: z.literal(true),
  reward: z.object({
    xpBerries: z.number().int().min(0),
    captureOrbs: z.number().int().min(0),
    partnerXp: z.number().int().min(0),
  }),
});
export type WorkshopCompleteResponse = z.infer<typeof WorkshopCompleteResponseSchema>;

export const WorkshopCoachRequestSchema = z.object({
  topicId: z.string(),
  problemPrompt: z.string(),
  stepPrompt: z.string(),
  answer: z.number(),
  answerText: z.string().optional(),
  input: ProblemInputSchema.optional(),
  wrongGuess: z.string(),
  missCount: z.number().int().min(1).max(20),
  previousHint: z.string().optional(),
  scene: WorkshopSceneCueSchema.optional(),
  visual: ProblemVisualSchema.optional(),
});
export type WorkshopCoachRequest = z.infer<typeof WorkshopCoachRequestSchema>;

export const WorkshopCoachResponseSchema = z.object({
  text: z.string().min(1),
  revealed: z.boolean(),
});
export type WorkshopCoachResponse = z.infer<typeof WorkshopCoachResponseSchema>;

// ---- Rewards (gems / streaks / daily quests / shield) ----------------------

/** A daily quest the kid can complete for bonus gems (refreshes at player midnight). */
export const QuestSchema = z.object({
  key: z.string(),
  label: z.string(),
  target: z.number().int(),
  progress: z.number().int(),
  reward: z.number().int(),
  done: z.boolean(),
});
export type Quest = z.infer<typeof QuestSchema>;

/** A quest reported as just-completed by an attempt. */
export const CompletedQuestSchema = z.object({
  key: z.string(),
  label: z.string(),
  reward: z.number().int(),
});
export type CompletedQuest = z.infer<typeof CompletedQuestSchema>;

// ---- Daily correct-answer count + the all-time daily record ----------------
//
// "Day" everywhere below is the PLAYER's calendar day in an explicitly
// configured IANA timezone (server env PLAYER_TZ, default America/New_York) —
// never the machine's ambient TZ. The zone travels with the payload so the UI
// can say which clock it means.

/** One calendar day's tally of problems he got right. */
export const DailyCountSchema = z.object({
  /** Player-timezone calendar day, YYYY-MM-DD. */
  day: z.string(),
  count: z.number().int(),
});
export type DailyCount = z.infer<typeof DailyCountSchema>;

/** How far back the count can be trusted. The pre-feature database recorded no
 *  problem id for a "solved on a retry" answer, so those are gone for good and
 *  cannot be reconstructed. Rather than pretend otherwise, the server publishes
 *  the first day it knows is fully counted, and the UI says so. */
export const DailyTrackingSchema = z.object({
  /** First day counted completely (null only if migration hasn't run). */
  completeSince: z.string().nullable(),
  /** True when history before `completeSince` was reconstructed from the attempt
   *  log and may under-count (legacy retry solves were never recorded). */
  backfilled: z.boolean(),
});
export type DailyTracking = z.infer<typeof DailyTrackingSchema>;

/** A record-breaking moment, persisted server-side so a lost response or a
 *  reload can still deliver the celebration. `id` is stable, which is what lets
 *  the client show it exactly once. */
export const DailyRecordEventSchema = z.object({
  /** Stable id: `${profileId}:${day}:${count}`. */
  id: z.string(),
  day: z.string(),
  /** Today's count at the moment the record fell. */
  count: z.number().int(),
  /** The record it beat. */
  previousRecord: z.number().int(),
});
export type DailyRecordEvent = z.infer<typeof DailyRecordEventSchema>;

/** Summary numbers for the stats panel — cheap to compute, all server-side. */
export const DailyStatsSchema = z.object({
  /** Problems right over the last 7 days (today included). */
  last7Total: z.number().int(),
  /** last7Total / 7, rounded to one decimal. */
  last7Average: z.number(),
  /** The all-time best day (null before he has ever solved one). */
  bestDay: DailyCountSchema.nullable(),
  /** Distinct days with at least one tracked correct answer. */
  daysPlayed: z.number().int(),
  /** Every problem counted, each exactly once. Named for what it really is:
   *  the total we TRACKED, which pre-dates-the-feature retries can undercount. */
  trackedSolves: z.number().int(),
  /** Consecutive days with at least one solve, ending today (or yesterday if
   *  today is still empty, so an unplayed morning doesn't read as a broken run). */
  currentStreakDays: z.number().int(),
});
export type DailyStats = z.infer<typeof DailyStatsSchema>;

/** Everything the HUD record chip and the stats panel need, in one payload. */
export const DailyRecordSchema = z.object({
  /** Today's calendar day, YYYY-MM-DD, in `timeZone`. */
  day: z.string(),
  /** The IANA zone that defines "today" for this player. */
  timeZone: z.string(),
  /** Problems he has got right today. */
  today: z.number().int(),
  /** The best single-day count ever, today included. */
  record: z.number().int(),
  /** The day that set `record` (null before any solve). */
  recordDay: z.string().nullable(),
  /** Today IS the record (or ties it) — the chip celebrates quietly. */
  isRecord: z.boolean(),
  /** Recent days oldest → newest, zero-filled, for the graph. */
  history: z.array(DailyCountSchema),
  stats: DailyStatsSchema,
  tracking: DailyTrackingSchema,
  /** Record moments the client has not acknowledged yet. Delivery is durable and
   *  at-least-once; the client de-dupes on `id` to present each exactly once. */
  pendingEvents: z.array(DailyRecordEventSchema),
});
export type DailyRecord = z.infer<typeof DailyRecordSchema>;

/** The daily-count delta returned alongside one solved problem. */
export const DailyProgressSchema = z.object({
  day: z.string(),
  today: z.number().int(),
  /** Best day ever, today included (so the HUD can render today vs record). */
  record: z.number().int(),
  /** Best day EXCLUDING today — the bar he had to clear. */
  previousRecord: z.number().int(),
  /** True on exactly the answer that beat an existing record. Requires a real
   *  earlier benchmark (`previousRecord > 0`), so the first-ever day — which has
   *  nothing to beat — never fires it. */
  newRecord: z.boolean(),
  /** The persisted record event's id when `newRecord` is true; null otherwise. */
  eventId: z.string().nullable(),
});
export type DailyProgress = z.infer<typeof DailyProgressSchema>;

/** Client → server: "I have shown this record celebration." Idempotent. */
export const DailyRecordAckSchema = z.object({
  profileId: z.string(),
  eventId: z.string(),
});
export type DailyRecordAck = z.infer<typeof DailyRecordAckSchema>;

/** The reward delta returned by POST /tutor/attempt for one first-try answer. */
export const RewardSchema = z.object({
  gemsEarned: z.number().int(),
  totalGems: z.number().int(),
  lifetimeGems: z.number().int(),
  streak: z.number().int(),
  bestStreak: z.number().int(),
  shields: z.number().int(),
  milestone: z.number().int().nullable(),
  shieldUsed: z.boolean(),
  questsCompleted: z.array(CompletedQuestSchema),
  /** The streak that was just lost to a counted miss (0 if shielded/none) — drives the best-streak trophy. */
  streakLost: z.number().int().optional(),
  /** True the moment the LAST daily quest completes: a Crazy Coin was just awarded. */
  allDailiesCrazyCoin: z.boolean().optional(),
  /** Today's correct-answer count + record after this answer (absent when the
   *  action didn't solve a problem, e.g. a miss). */
  daily: DailyProgressSchema.optional(),
});
export type Reward = z.infer<typeof RewardSchema>;

/** The persisted per-profile reward state returned by GET /state. */
export const StateSchema = z.object({
  gems: z.number().int(),
  lifetimeGems: z.number().int(),
  streak: z.number().int(),
  bestStreak: z.number().int(),
  shields: z.number().int(),
  quests: z.array(QuestSchema),
  /** Next midnight in the player timezone, in epoch milliseconds. */
  questResetAt: z.number().int().optional(),
  /** Sunday–Saturday quest for completing the full daily board on five days. */
  weeklyQuest: QuestSchema,
  /** Today vs his all-time daily record, plus history for the stats graph.
   *  Optional so a client running against an older server still parses. */
  daily: DailyRecordSchema.optional(),
});
export type State = z.infer<typeof StateSchema>;

// ---- Parent topic timeline (how long on each topic) -------------------------

/** One player-calendar day of activity on a single topic. */
export const TopicTimelineDaySchema = z.object({
  day: z.string(),
  attempts: z.number().int(),
  correct: z.number().int(),
  skips: z.number().int(),
  practiceMs: z.number().int(),
  /** True when this day is a spaced review strictly after the day the topic was mastered. */
  review: z.boolean(),
});
export type TopicTimelineDay = z.infer<typeof TopicTimelineDaySchema>;

/** Duration and chronological activity summary for one started math topic. */
export const TopicTimelineEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  kidLabel: z.string(),
  domain: z.string(),
  state: z.enum(["practicing", "mastered"]),
  attempts: z.number().int(),
  correct: z.number().int(),
  skips: z.number().int(),
  startedAt: z.number().int(),
  startedDay: z.string(),
  lastAttemptAt: z.number().int(),
  lastAttemptDay: z.string(),
  masteredAt: z.number().int().nullable(),
  masteredDay: z.string().nullable(),
  /** Inclusive calendar days: startedDay..today while practicing; startedDay..masteredDay once mastered. */
  spanDays: z.number().int(),
  /** Whole calendar days elapsed since lastAttemptDay (0 = practiced today). */
  idleDays: z.number().int(),
  /** Distinct calendar days with logged practice (excluding post-mastery reviews). */
  activeDays: z.number().int(),
  /** Sum of capped per-attempt solve times across all attempts on this topic. */
  activePracticeMs: z.number().int(),
  /** Count of attempts whose raw solve_ms exceeded attemptCapMs. */
  cappedAttempts: z.number().int(),
  /** Median capped solve time (ms) across valid correct attempts, or null if none. */
  medianSolveMs: z.number().int().nullable(),
  /** Chronological per-day activity buckets (oldest first). */
  days: z.array(TopicTimelineDaySchema),
  /** True when topic_mastery has more attempts than topic-tagged attempt rows (e.g. legacy grants). */
  incompleteHistory: z.boolean(),
});
export type TopicTimelineEntry = z.infer<typeof TopicTimelineEntrySchema>;

/** Full payload for GET /mastery/timeline. */
export const TopicTimelineSchema = z.object({
  profileId: z.string(),
  timeZone: z.string(),
  today: z.string(),
  attemptCapMs: z.number().int(),
  rangeStart: z.string().nullable(),
  rangeEnd: z.string(),
  topics: z.array(TopicTimelineEntrySchema),
});
export type TopicTimeline = z.infer<typeof TopicTimelineSchema>;

// ---- Curated skill graph (Marble taxonomy) ---------------------------------
export * from "./topics.ts";
export * from "./curriculum.ts";

export * from "./rpg";
export * from "./rpgLoot";
export * from "./rpgEconomy";
export * from "./chestStory";
export * from "./rpgTrader";
export * from "./rpgElite";
export * from "./rpgLocks";
export * from "./rpgGear";
export * from "./rpgWard";
export * from "./monsters";
export * from "./wildreach";
export * from "./crafting";
export * from "./tonics";
export * from "./wildreachStory";
