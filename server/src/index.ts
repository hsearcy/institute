import { z } from 'zod';
// Institute tutor server (Bun + Hono + bun:sqlite).
//  - POST /tutor/first    → instant first problem (local; uses stored mastery)
//  - POST /tutor/branches → LLM pre-generates BOTH follow-ups for the on-screen
//                           problem (validated; local fallback). Hides latency.
//  - POST /tutor/attempt  → record an answer (drives mastery + adaptivity)
//  - POST /tts            → ElevenLabs reads text aloud
import { Hono, type Context } from "hono";
import { ensureRpgSchema, createRpgRoutes } from "./rpg.ts";
import { ensureMonsterSchema, createMonsterRoutes } from "./monsters.ts";
import { createRpgEconomyRoutes } from "./rpgEconomy.ts";
import { createRpgTraderRoutes } from "./rpgTrader.ts";
import { createSuggestionRoutes, startSuggestionDelivery } from "./suggestions.ts";
import { createSuggestionLiveRoutes, suggestionWebsocket } from "./suggestions-live.ts";
import { cors } from "hono/cors";
import { Database } from "bun:sqlite";
import {
  SKILLS, SKILL_LABELS, ProblemSchema, formatCorrectAnswer, type Problem,
  StartRequestSchema, BranchesRequestSchema, TtsRequestSchema, ExplainRequestSchema, DemoRequestSchema, DemoAckRequestSchema,
  DiagramStatusResponseSchema, ItemKindSchema,
  PlacementNextRequestSchema, PlacementCompleteRequestSchema,
  WorkshopActionRequestSchema, WorkshopCheckResponseSchema, WorkshopCoachRequestSchema,
  WorkshopCoachResponseSchema, WorkshopCompleteResponseSchema,
  WorkshopLessonRequestSchema, WorkshopLessonSchema,
  DailyRecordAckSchema,
  MATH_CURRICULUM_ID,
  GenerateGraphRequestSchema,
  GenerateSubgraphRequestSchema,
  ExpandNodeRequestSchema,
  GradeConceptRequestSchema,
  TOPICS, topicById, type Topic,
  applyMonsterXp, getPartyMonsters, normalizeMonsterSave,
} from "@institute/shared";
import {
  describeInputChoices, describeVisual, generateTutorText,
  leaksNumericAnswer, leaksProblemAnswer, resolveTutorConfig,
} from "./tutorLlm.ts";
import { localProblem, type ProblemDraft, type SkillStat } from "./generate.ts";
import { effectiveMastered, unlockedTopics, frontierTopics, hardDescendants, encompassingPrereqs } from "./graph.ts";
import { applyFireStep, fireDeltaForAttempt } from "./fire.ts";
import { problemForTopic, serveProblem, maybeCostume } from "./topicgen.ts";
import { buildPlacementSummary, generatePlacementProblem, nextPlacementProbe } from "./placement.ts";
import {
  buildConceptPlacementSummary,
  nextConceptPlacementProbe,
} from "./conceptPlacement.ts";
import {
  computeWorkshopStatus,
  generateWorkshopLesson,
  generateWorkshopStepCoaching,
  type WorkshopAttemptInput,
  type WorkshopCooldownInput,
} from "./workshop.ts";
import {
  generateConceptWorkshopCoach,
  generateConceptWorkshopLesson,
} from "./conceptWorkshop.ts";
import {
  buildZoomTrail,
  conceptItemToProblemDraft,
  countConceptItems,
  ensureCurriculumGraphSchema,
  findTopicAcrossGraphs,
  formatProvenanceLabel,
  getAllGraphTopicsRaw,
  getCachedConceptDemo,
  getGraphDetail,
  getMasteryRulesForProfile,
  getProfileCurriculumId,
  getPromptRecencyForTopic,
  getSubgraphMasterySummaries,
  getTopicForProfile,
  getTopicsForProfile,
  hasTransferItemForTopic,
  listConceptItemsForTopic,
  listGraphs,
  pickConceptItem,
  sanitizeNoDashes,
  saveCachedConceptDemo,
  saveConceptItems,
} from "./curriculumGraphs.ts";
import { gradeConceptAnswer } from "./conceptGrader.ts";
import {
  ensureTopicDiagram,
  ensureTopicPlate,
  getDiagramStatus,
  hasVerifiedOcclusionHotspots,
  resolveDiagramFilePath,
  triggerTopicDiagram,
  warmFrontierDiagrams,
} from "./conceptDiagrams.ts";
import {
  expandGraphNode,
  generateConceptItemsForTopic,
  generateCustomGraph,
  generateSubgraph,
  ingestLocalFile,
} from "./graphGenerator.ts";
import { rememberServed } from "./servedProblems.ts";
import { topicState } from "./mastery.ts";
import { TABLE_STEP_UP, UNAIDED_FROM } from "./visuals.ts";
import { SHOP_PRICES } from "./costume.ts";

const DETERMINISTIC_LOCAL_KINDS = new Set<Topic["gen"]["kind"]>([
  "table",
  "compare_pick", "odd_pick", "compose_tens", "compose_hundreds", "coins", "perimeter_rect", "area_tiles",
  "round_to", "round_large", "round_decimal", "estimate_sum", "div_rem", "change_from", "time_minutes",
  // Wave 1: early-years visual foundations
  "subitise", "count_objects", "compare_groups", "one_more", "parts_of_ten",
  "visual_add_sub", "order_pick", "teen_compose", "make_ten_blocks", "half_visual",
  // Wave 2: visual, choice, fraction, decimal, negative, and word-problem kinds
  "group_count", "rename_tens", "negative_step", "array_mul", "factor_pair",
  "halves_quarters_eighths", "compare_fractions", "frac_add_sub", "equiv_fraction",
  "decimal_equiv", "div_by_10_100", "word_problem", "polygon_perimeter", "compound_area",
  // Wave 3: clocks, geometry, data, probability
  "clock_read", "elapsed_clock", "shape_pattern", "shape_name", "shape_sides",
  "solid_props", "angle_type", "coord_read", "chart_read", "stat_measure", "chance_word",
]);

function isDeterministicLocalTopic(t: Topic | undefined): boolean {
  if (!t) return false;
  if (t.gen.kind === "missing_addend") return t.gen.totalMax <= 10;
  return DETERMINISTIC_LOCAL_KINDS.has(t.gen.kind);
}

const isTableTopic = (id: string | null | undefined): boolean => !!id && topicById(id)?.gen.kind === "table";
import { nextReview, type ReviewOutcome } from "./review.ts";
import { selectNext } from "./select.ts";
import { rescueTopic } from "./rescue.ts";
import { ttsText, speechSimilarity, transcribe, GARBLE_FLOOR } from "./tts.ts";
import {
  PLAYER_TIME_ZONE, acknowledgeRecordEvent, dailyProgress, dailyRecordState,
  ensureDailyRecordSchema, playerDay, playerDayWindow, recordDailySolve,
} from "./dailyRecord.ts";
import { ensureTopicTimelineSchema, topicTimelineState } from "./topicTimeline.ts";

const PORT = Number(process.env.PORT ?? 8787);
const TUTOR_CONFIG = resolveTutorConfig();
const TUTOR_MODEL = TUTOR_CONFIG.model;
const ELEVEN_VOICE = process.env.ELEVENLABS_VOICE_ID ?? "WtA85syCrJwasGeHGH2p";
const ELEVEN_MODEL = process.env.ELEVENLABS_MODEL_ID ?? "eleven_v4_turbo";

// ---- DB --------------------------------------------------------------------
const db = new Database(process.env.DB_PATH ?? "data/institute.db", { create: true });
db.exec(`
  CREATE TABLE IF NOT EXISTS skills (
    skill TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    ladder INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id TEXT NOT NULL,
    problem_id TEXT NOT NULL,
    skill TEXT NOT NULL,
    correct INTEGER NOT NULL,
    solve_ms INTEGER NOT NULL,
    difficulty REAL NOT NULL DEFAULT 0.5,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_attempts_profile ON attempts(profile_id, created_at);
  CREATE TABLE IF NOT EXISTS mastery (
    profile_id TEXT NOT NULL,
    skill TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    correct INTEGER NOT NULL DEFAULT 0,
    last_difficulty REAL NOT NULL DEFAULT 0.5,
    state TEXT NOT NULL DEFAULT 'practicing',
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (profile_id, skill)
  );
  CREATE TABLE IF NOT EXISTS profile_state (
    profile_id TEXT PRIMARY KEY,
    gems INTEGER DEFAULT 0,
    lifetime_gems INTEGER DEFAULT 0,
    streak INTEGER DEFAULT 0,
    best_streak INTEGER DEFAULT 0,
    shields INTEGER DEFAULT 0,
    updated_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS quests (
    profile_id TEXT,
    quest_key TEXT,
    day TEXT,
    label TEXT,
    target INTEGER,
    progress INTEGER DEFAULT 0,
    reward INTEGER,
    done INTEGER DEFAULT 0,
    PRIMARY KEY (profile_id, quest_key, day)
  );
  CREATE TABLE IF NOT EXISTS weekly_quests (
    profile_id TEXT,
    quest_key TEXT,
    week_start TEXT,
    label TEXT,
    target INTEGER,
    progress INTEGER DEFAULT 0,
    reward INTEGER,
    done INTEGER DEFAULT 0,
    PRIMARY KEY (profile_id, quest_key, week_start)
  );
  CREATE TABLE IF NOT EXISTS topic_mastery (
    profile_id TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    correct INTEGER NOT NULL DEFAULT 0,
    last_difficulty REAL NOT NULL DEFAULT 0.4,
    state TEXT NOT NULL DEFAULT 'practicing',
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (profile_id, topic_id)
  );
`);
// Attempts gain the curated-topic dimension (guarded — ALTER throws if present).
try { db.exec(`ALTER TABLE attempts ADD COLUMN topic_id TEXT`); } catch { /* column exists */ }
// "I'm not sure yet" presses: honest not-knowing, recorded WITHOUT any streak or
// shield cost. Counts as a not-correct attempt so the tutor eases up on its own.
try { db.exec(`ALTER TABLE attempts ADD COLUMN skipped INTEGER DEFAULT 0`); } catch { /* column exists */ }
// 1 = answered after the help visual (e.g. the whole times table) was shown.
try { db.exec(`ALTER TABLE attempts ADD COLUMN aided INTEGER DEFAULT 0`); } catch { /* column exists */ }
// Granular assistance level (0=unaided, 1=hint/primer, 2=4-choice fallback, 3=walkthrough/skip).
try { db.exec(`ALTER TABLE attempts ADD COLUMN assist_level INTEGER DEFAULT 0`); } catch { /* column exists */ }
// Cognitive item kind for transfer mastery tracking (occlusion/contrast/perturbation/synthesis/recall).
try { db.exec(`ALTER TABLE attempts ADD COLUMN item_kind TEXT DEFAULT NULL`); } catch { /* column exists */ }
// Which topics he has already been shown the worked demonstration for, so a
// brand-new kind of problem is never a cold graded question — and never
// demonstrated twice.
db.exec(`CREATE TABLE IF NOT EXISTS topic_demos (
  profile_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  seen_at INTEGER NOT NULL,
  PRIMARY KEY (profile_id, topic_id)
)`);
db.exec(`CREATE TABLE IF NOT EXISTS topic_workshops (
  profile_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  completed_count INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER,
  dismissed_at INTEGER,
  attempts_at_event INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_id, topic_id)
)`);
// Spaced-review schedule per mastered topic (guarded ALTERs).
try { db.exec(`ALTER TABLE topic_mastery ADD COLUMN review_interval_days REAL`); } catch { /* exists */ }
try { db.exec(`ALTER TABLE topic_mastery ADD COLUMN review_due_at INTEGER`); } catch { /* exists */ }
// The level he PROVED on a topic, kept as a high-water mark so reviews cannot
// drift easier than the mastery that earned them.
try { db.exec(`ALTER TABLE topic_mastery ADD COLUMN mastery_difficulty REAL`); } catch { /* exists */ }
// Set to 1 when a mastered concept topic misses a spaced review so it re-shows the primer.
try { db.exec(`ALTER TABLE topic_mastery ADD COLUMN needs_reprimer INTEGER DEFAULT 0`); } catch { /* exists */ }
// Bidirectional FIRe signed fractional credit/decay buffer on mastered topics.
try { db.exec(`ALTER TABLE topic_mastery ADD COLUMN fire_credit REAL DEFAULT 0`); } catch { /* exists */ }
// Backfill: mastered rows predating the column recover their mark from the
// hardest problem they ever got right. Reviews had been shaving 0.1 off
// last_difficulty each time, so that column has already drifted and cannot be
// trusted as the mark; the attempt history can.
db.exec(
  `UPDATE topic_mastery SET mastery_difficulty = COALESCE(
     (SELECT MAX(a.difficulty) FROM attempts a
      WHERE a.profile_id = topic_mastery.profile_id AND a.topic_id = topic_mastery.topic_id
        AND a.correct = 1),
     last_difficulty)
   WHERE state = 'mastered' AND mastery_difficulty IS NULL`,
);
// Parent-redeemed rewards. Amounts use whole coins and whole dimes.
try {
  db.exec(`ALTER TABLE profile_state ADD COLUMN crazy_coins INTEGER DEFAULT 0`);
} catch { /* column already present */ }
try {
  db.exec(`ALTER TABLE profile_state ADD COLUMN dimes INTEGER DEFAULT 0`);
} catch { /* column already present */ }
db.exec(`CREATE TABLE IF NOT EXISTS parent_redemptions (
  profile_id TEXT NOT NULL, request_id TEXT NOT NULL, currency TEXT NOT NULL,
  ok INTEGER NOT NULL, created_at INTEGER NOT NULL,
  PRIMARY KEY (profile_id, request_id)
)`);
// Lifetime earnings never fall when gems are spent.
try {
  db.exec(`ALTER TABLE profile_state ADD COLUMN lifetime_gems INTEGER DEFAULT 0`);
} catch { /* column already present */ }
// Per-player-day tally of problems he got right, and the record he is chasing.
// Creates the tables and, on an existing database, backfills what the attempt
// log can prove — recording how far back that count is actually complete.
// Restart-safe: an interrupted backfill simply runs again next boot.
ensureDailyRecordSchema(db);
ensureTopicTimelineSchema(db);
ensureRpgSchema(db);
ensureMonsterSchema(db);
ensureCurriculumGraphSchema(db);
console.log(`[institute] daily record days are ${PLAYER_TIME_ZONE} calendar days`);

const topicsForProfile = (profileId: string): Topic[] => getTopicsForProfile(db, profileId);
const topicForProfile = (profileId: string, topicId: string): Topic | undefined =>
  getTopicForProfile(db, profileId, topicId);

const conceptTopUpInFlight = new Set<string>();
const CONCEPT_ITEM_TARGET = 12;
const CONCEPT_ITEM_HARD_CAP = 18;

function maybeTopUpConceptTopic(graphId: string, topic: Topic, unseenCount?: number): void {
  const total = countConceptItems(db, graphId, topic.id);
  const needsMore =
    total < CONCEPT_ITEM_TARGET ||
    (unseenCount !== undefined && unseenCount <= 2 && total < CONCEPT_ITEM_HARD_CAP);
  if (!needsMore) return;
  const key = `${graphId}::${topic.id}`;
  if (conceptTopUpInFlight.has(key)) return;
  conceptTopUpInFlight.add(key);
  const existingPrompts = listConceptItemsForTopic(db, graphId, topic.id).map((i) => i.prompt);
  const batchSize = Math.min(6, Math.max(4, CONCEPT_ITEM_TARGET - total));
  void generateConceptItemsForTopic(topic, batchSize, existingPrompts, TUTOR_CONFIG)
    .then((items) => {
      if (items.length > 0) saveConceptItems(db, graphId, items);
    })
    .catch((e) => {
      console.warn(`[graphs] background item top-up failed for ${topic.id}:`, (e as Error)?.message);
    })
    .finally(() => {
      conceptTopUpInFlight.delete(key);
    });
}

async function serveProblemForProfile(
  profileId: string,
  topic: Topic,
  difficulty: number,
  excludePrompts?: Iterable<string>,
  mode: "learn" | "review" = "learn",
): Promise<Problem> {
  if (topic.gen.kind !== "concept") {
    return stampId(serveProblem(topic, difficulty));
  }
  const graphId = getProfileCurriculumId(db, profileId);
  const allTopics = topicsForProfile(profileId);
  const masteryRow = db.query(
    `SELECT attempts FROM topic_mastery WHERE profile_id = ? AND topic_id = ?`,
  ).get(profileId, topic.id) as { attempts: number } | null;
  const unaidedRow = db.query(
    `SELECT COUNT(*) AS n FROM attempts
     WHERE profile_id = ? AND topic_id = ? AND correct = 1
       AND COALESCE(assist_level, 0) = 0 AND COALESCE(aided, 0) = 0`,
  ).get(profileId, topic.id) as { n: number };
  const attempts = masteryRow?.attempts ?? 0;
  const unaidedSolves = unaidedRow?.n ?? 0;
  const diag = getDiagramStatus(topic.id);
  const verifiedHotspots = diag.status === "ready" ? diag.hotspots : [];
  const lastSeenAtByPrompt = getPromptRecencyForTopic(db, profileId, topic.id);

  const allItems = listConceptItemsForTopic(db, graphId, topic.id);
  const excludedSet = new Set(excludePrompts ?? []);
  const unseenCount = allItems.filter(
    (it) => !excludedSet.has(it.prompt) && !lastSeenAtByPrompt.has(it.prompt),
  ).length;

  let item = pickConceptItem(db, graphId, topic.id, difficulty, excludePrompts, {
    attempts,
    unaidedSolves,
    mode,
    verifiedHotspots,
    lastSeenAtByPrompt,
  });
  if (!item) {
    const generated = await generateConceptItemsForTopic(
      topic,
      5,
      [...(excludePrompts ?? [])],
      TUTOR_CONFIG,
    );
    saveConceptItems(db, graphId, generated);
    item = pickConceptItem(db, graphId, topic.id, difficulty, excludePrompts, {
      attempts,
      unaidedSolves,
      mode,
      verifiedHotspots,
      lastSeenAtByPrompt,
    }) ?? generated[0] ?? null;
  } else {
    maybeTopUpConceptTopic(graphId, topic, unseenCount);
  }
  if (item) {
    return ProblemSchema.parse(
      stampId(
        conceptItemToProblemDraft(item, topic, {
          allTopics,
          cfg: TUTOR_CONFIG,
          mode,
          reviewRotationIndex: attempts,
        }),
      ),
    );
  }
  return ProblemSchema.parse(stampId(serveProblem(topic, difficulty)));
}
// Seed the skill ladder (categories + descent order) from the shared schema.
const seedSkill = db.query(`INSERT OR IGNORE INTO skills (skill, label, ladder) VALUES (?, ?, ?)`);
SKILLS.forEach((s, i) => seedSkill.run(s, SKILL_LABELS[s], i));

/** Upsert per-skill mastery after each attempt (drives adaptivity + the deferred dashboard). */
function recordMastery(profileId: string, skill: string, correct: boolean, difficulty: number): void {
  const row = db.query(`SELECT attempts, correct FROM mastery WHERE profile_id = ? AND skill = ?`)
    .get(profileId, skill) as { attempts: number; correct: number } | null;
  const attempts = (row?.attempts ?? 0) + 1;
  const corr = (row?.correct ?? 0) + (correct ? 1 : 0);
  const state = attempts >= 8 && corr / attempts >= 0.85 ? "mastered" : "practicing";
  db.query(
    `INSERT INTO mastery (profile_id, skill, attempts, correct, last_difficulty, state, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(profile_id, skill) DO UPDATE SET
       attempts = excluded.attempts, correct = excluded.correct,
       last_difficulty = excluded.last_difficulty, state = excluded.state, updated_at = excluded.updated_at`,
  ).run(profileId, skill, attempts, corr, difficulty, state, Date.now());
}

// ---- Curated-topic mastery (the skill graph) --------------------------------

type TopicMasteryRow = {
  topic_id: string; attempts: number; correct: number; last_difficulty: number; state: string;
  mastery_difficulty: number | null;
  review_interval_days: number | null; review_due_at: number | null;
};

function topicMasteryRows(profileId: string): TopicMasteryRow[] {
  return db.query(
    `SELECT topic_id, attempts, correct, last_difficulty, state, mastery_difficulty,
            review_interval_days, review_due_at
     FROM topic_mastery WHERE profile_id = ?`,
  ).all(profileId) as TopicMasteryRow[];
}
const masteredTopicIds = (profileId: string): Set<string> =>
  new Set(topicMasteryRows(profileId).filter((r) => r.state === "mastered").map((r) => r.topic_id));

/** True when this topic is GENUINELY new to him (no mastery row, no attempts,
 *  and no demonstration shown yet), OR when a mastered concept topic missed a
 *  spaced review and is flagged `needs_reprimer = 1`. */
function needsDemo(profileId: string, topicId: string | undefined): boolean {
  if (!topicId) return false;
  const mastery = db.query(
    `SELECT COALESCE(needs_reprimer, 0) AS needs_reprimer FROM topic_mastery WHERE profile_id = ? AND topic_id = ?`,
  ).get(profileId, topicId) as { needs_reprimer: number } | null;
  if (mastery && mastery.needs_reprimer === 1) return true;
  const seen = db.query(`SELECT 1 FROM topic_demos WHERE profile_id = ? AND topic_id = ?`)
    .get(profileId, topicId);
  if (seen) return false;
  if (mastery) return false;
  const attempt = db.query(`SELECT 1 FROM attempts WHERE profile_id = ? AND topic_id = ? LIMIT 1`)
    .get(profileId, topicId);
  return !attempt;
}

/** Upsert per-topic mastery after an attempt. Accuracy is windowed (last 12
 *  attempts); fluency uses the last 8 correct solves. An attempt on an
 *  already-mastered topic is a REVIEW — it reschedules the next one. NOTE: the
 *  /tutor/attempt handler inserts the attempt row BEFORE calling this, so the
 *  windows include the attempt being recorded. */
function recordTopicMastery(
  profileId: string,
  topicId: string,
  correct: boolean,
  difficulty: number,
  assistLevel = 0,
): void {
  const topic = topicForProfile(profileId, topicId);
  if (!topic) return;
  const rules = getMasteryRulesForProfile(db, profileId);
  const row = db.query(
    `SELECT attempts, correct, state, review_interval_days, mastery_difficulty, mastered_at,
            COALESCE(needs_reprimer, 0) AS needs_reprimer
     FROM topic_mastery WHERE profile_id = ? AND topic_id = ?`,
  ).get(profileId, topicId) as
    { attempts: number; correct: number; state: string; review_interval_days: number | null;
      mastery_difficulty: number | null; mastered_at: number | null; needs_reprimer: number } | null;
  const now = Date.now();
  const wasMastered = row?.state === "mastered";
  const attempts = (row?.attempts ?? 0) + 1;
  const corr = (row?.correct ?? 0) + (correct ? 1 : 0);
  const recentResults = (db.query(
    `SELECT correct FROM attempts WHERE profile_id = ? AND topic_id = ?
     ORDER BY created_at DESC, id DESC LIMIT 12`,
  ).all(profileId, topicId) as { correct: number }[]).map((r) => !!r.correct);
  // Table topics fade a fact ladder in below UNAIDED_FROM; only the solves made
  // without it show recall, so only those count toward the speed gate.
  const aided = topic.gen.kind === "table";
  const recentSolveMs = (db.query(
    `SELECT solve_ms FROM attempts WHERE profile_id = ? AND topic_id = ? AND correct = 1
       AND difficulty >= ? AND COALESCE(aided, 0) <= ?
     ORDER BY created_at DESC, id DESC LIMIT 8`,
  ).all(profileId, topicId, aided ? UNAIDED_FROM : 0, aided ? 0 : 1) as { solve_ms: number }[]).map((r) => r.solve_ms);

  const isConcept = topic.gen.kind === "concept";
  let unaidedCorrectCount: number | undefined;
  let hasTransferItemInPool: boolean | undefined;
  let transferUnaidedCorrectCount: number | undefined;
  if (isConcept && recentResults.length > 0) {
    const graphId = getProfileCurriculumId(db, profileId);
    const unaidedRow = db.query(
      `SELECT COUNT(*) AS n FROM attempts
       WHERE profile_id = ? AND topic_id = ? AND correct = 1
         AND COALESCE(assist_level, 0) = 0 AND COALESCE(aided, 0) = 0`,
    ).get(profileId, topicId) as { n: number };
    const transferRow = db.query(
      `SELECT COUNT(*) AS n FROM attempts
       WHERE profile_id = ? AND topic_id = ? AND correct = 1
         AND COALESCE(assist_level, 0) = 0 AND COALESCE(aided, 0) = 0
         AND item_kind IN ('contrast', 'perturbation', 'synthesis')`,
    ).get(profileId, topicId) as { n: number };
    unaidedCorrectCount = unaidedRow?.n ?? 0;
    hasTransferItemInPool = hasTransferItemForTopic(db, graphId, topicId);
    transferUnaidedCorrectCount = transferRow?.n ?? 0;
  }

  const state = topicState({
    lifetimeAttempts: attempts, recentResults, lifetimeRatio: corr / attempts,
    recentSolveMs, fluentMs: topic.fluentMs, minFluentSolves: aided ? 4 : undefined,
    minAttempts: rules.minAttempts,
    minAccuracy: rules.minAccuracy,
    minUnaidedSolves: isConcept ? rules.minUnaidedSolves : undefined,
    unaidedCorrectCount,
    requireTransferSolve: isConcept ? rules.requireTransferSolve : undefined,
    hasTransferItemInPool,
    transferUnaidedCorrectCount,
  });
  // Mastery difficulty is a HIGH-WATER MARK: the hardest level he has proved on
  // this topic. It only rises, and only on a correct answer, so a review can
  // never be served easier than the mastery that earned it. A demotion back to
  // practicing clears it — the next mastery has to earn its own mark.
  const priorMark = row?.mastery_difficulty ?? null;
  const masteryDifficulty =
    state !== "mastered" ? null
    : correct ? Math.max(priorMark ?? 0, difficulty)
    : priorMark ?? difficulty;

  // Review schedule: any attempt while mastered is a review outcome; the moment
  // of first mastery schedules the first review.
  // Foundational (age-start ≤ 5) skills can graduate out of review once durable.
  let schedule: { intervalDays: number; dueAt: number | null; needsReprimer?: boolean } | null = null;
  const foundational = !isConcept && topic.ageRange[0] <= 5;
  const reviewOutcome: ReviewOutcome | undefined = isConcept
    ? (!correct ? "miss" : assistLevel > 0 ? "aided_pass" : "unaided_pass")
    : undefined;
  if (wasMastered) {
    schedule = nextReview(row?.review_interval_days ?? null, correct, now, foundational, rules.reviewLadderDays, reviewOutcome);
  } else if (state === "mastered") {
    schedule = nextReview(null, correct, now, foundational, rules.reviewLadderDays, reviewOutcome);
  }
  const nextNeedsReprimer =
    schedule?.needsReprimer === true
      ? 1
      : correct && assistLevel === 0
        ? 0
        : (row?.needs_reprimer ?? 0);
  // When there's a schedule we WRITE it (incl. a null due-date = retired); when
  // there isn't (an ordinary non-mastered attempt) we leave the schedule intact.
  // COALESCE can't express "set null on retire", so gate the write with a flag.
  const hasSchedule = schedule ? 1 : 0;
  const masteredAt = state !== "mastered" ? null : (wasMastered && row?.mastered_at != null ? row.mastered_at : now);
  db.query(
    `INSERT INTO topic_mastery (profile_id, topic_id, attempts, correct, last_difficulty, state, mastery_difficulty, review_interval_days, review_due_at, mastered_at, needs_reprimer, fire_credit, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
     ON CONFLICT(profile_id, topic_id) DO UPDATE SET
       attempts = excluded.attempts, correct = excluded.correct,
       last_difficulty = excluded.last_difficulty, state = excluded.state,
       mastery_difficulty = excluded.mastery_difficulty,
       review_interval_days = CASE WHEN ? THEN excluded.review_interval_days ELSE topic_mastery.review_interval_days END,
       review_due_at = CASE WHEN ? THEN excluded.review_due_at ELSE topic_mastery.review_due_at END,
       mastered_at = excluded.mastered_at,
       needs_reprimer = excluded.needs_reprimer,
       fire_credit = CASE WHEN ? THEN 0 ELSE topic_mastery.fire_credit END,
       updated_at = excluded.updated_at`,
  ).run(profileId, topicId, attempts, corr, difficulty, state, masteryDifficulty,
    schedule?.intervalDays ?? null, schedule?.dueAt ?? null, masteredAt, nextNeedsReprimer, now,
    hasSchedule, hasSchedule, hasSchedule);

  // Bidirectional FIRe propagation (applies to BOTH math and custom graphs):
  // propagate fractional implicit repetition (+0.5^d on unaided passes) or
  // fractional downward decay (-0.5^d on misses / heavy-scaffold struggles)
  // down hard prerequisites that are currently mastered.
  const allProfileTopics = topicsForProfile(profileId);
  const ancestors = encompassingPrereqs(allProfileTopics, topicId, 3);
  if (ancestors.length > 0) {
    const byId = new Map(allProfileTopics.map((t) => [t.id, t]));
    const selectAnc = db.query(
      `SELECT state, review_interval_days, review_due_at, COALESCE(fire_credit, 0) AS fire_credit
       FROM topic_mastery WHERE profile_id = ? AND topic_id = ?`,
    );
    const updateAnc = db.query(
      `UPDATE topic_mastery
       SET review_interval_days = ?, review_due_at = ?, fire_credit = ?, updated_at = ?
       WHERE profile_id = ? AND topic_id = ?`,
    );
    for (const anc of ancestors) {
      const ancRow = selectAnc.get(profileId, anc.topicId) as {
        state: string;
        review_interval_days: number | null;
        review_due_at: number | null;
        fire_credit: number;
      } | null;
      if (!ancRow || ancRow.state !== "mastered") continue;
      const ancTopic = byId.get(anc.topicId);
      const ancFoundational = !!ancTopic && ancTopic.gen.kind !== "concept" && ancTopic.ageRange[0] <= 5;
      const delta = fireDeltaForAttempt(correct, assistLevel, anc.weight);
      const res = applyFireStep(
        {
          intervalDays: ancRow.review_interval_days,
          dueAt: ancRow.review_due_at,
          fireCredit: ancRow.fire_credit ?? 0,
          foundational: ancFoundational,
        },
        delta,
        now,
        rules.reviewLadderDays,
      );
      if (res) {
        updateAnc.run(res.intervalDays, res.dueAt, res.fireCredit, now, profileId, anc.topicId);
      }
    }
  }

  // If a previously mastered topic just demoted back to practicing, also clear any
  // unverified (zero real attempts) placement-seeded descendants above it so
  // effectiveMastered() does not keep masking this demotion. Earned mastery with
  // real attempt history is never touched.
  if (wasMastered && state !== "mastered") {
    const clearMastery = db.query(
      `DELETE FROM topic_mastery
       WHERE profile_id = ? AND topic_id = ? AND state = 'mastered'
         AND NOT EXISTS (SELECT 1 FROM attempts WHERE profile_id = ? AND topic_id = ?)`,
    );
    const clearDemo = db.query(
      `DELETE FROM topic_demos
       WHERE profile_id = ? AND topic_id = ?
         AND NOT EXISTS (SELECT 1 FROM attempts WHERE profile_id = ? AND topic_id = ?)`,
    );
    for (const descId of hardDescendants(topicsForProfile(profileId), topicId)) {
      clearMastery.run(profileId, descId, profileId, descId);
      clearDemo.run(profileId, descId, profileId, descId);
    }
  }
}

/** Map an old-model mastered skill onto curated-topic grants (synthetic 8/8). */
const LEGACY_GRANTS: Record<string, string[]> = {
  add_within_20: ["mt_ghF3Vv6taM", "mt_e8CZ7E5qW7"],
  subtraction: ["mt_ghF3Vv6taM"],
  skip_counting: ["mt_M5PPDJStGm", "mt_nvdpxAJTBG"],
  place_value: ["mt_THl9GLxwoL"],
  multiplication: ["mt_PZ909yPrEC"],
  division: ["mt_LpSuPgL31x"],
};

/** Test hook: give a profile one shield without buying it. */
export function grantShieldForTest(profileId: string): void {
  const st = getProfileState(profileId);
  st.shields += 1;
  saveProfileState(profileId, st);
}

export function grantLegacyMastery(profileId: string, masteredSkills: string[]): void {
  for (const skill of masteredSkills) {
    for (const topicId of LEGACY_GRANTS[skill] ?? []) {
      db.query(
        `INSERT INTO topic_mastery (profile_id, topic_id, attempts, correct, last_difficulty, state, updated_at)
         VALUES (?, ?, 8, 8, 0.5, 'mastered', ?)
         ON CONFLICT(profile_id, topic_id) DO NOTHING`,
      ).run(profileId, topicId, Date.now());
    }
  }
}

// One-shot startup migration: any profile with legacy mastered skills but no
// topic_mastery rows gets its grants.
for (const row of db.query(
  `SELECT DISTINCT profile_id FROM mastery WHERE state = 'mastered'
   AND profile_id NOT IN (SELECT DISTINCT profile_id FROM topic_mastery)`,
).all() as { profile_id: string }[]) {
  const skills = (db.query(`SELECT skill FROM mastery WHERE profile_id = ? AND state = 'mastered'`)
    .all(row.profile_id) as { skill: string }[]).map((r) => r.skill);
  grantLegacyMastery(row.profile_id, skills);
}
// Backfill: mastered rows without a schedule (legacy grants) become due NOW —
// the first sessions verify granted knowledge before building on it.
db.query(`UPDATE topic_mastery SET review_interval_days = 1, review_due_at = ?
          WHERE state = 'mastered' AND review_due_at IS NULL`).run(Date.now());

// ---- Rewards: gems / streaks / daily quests / shield -----------------------

type ProfileStateRow = { gems: number; lifetime_gems: number; streak: number; best_streak: number; shields: number; crazy_coins: number; dimes: number };
type QuestRow = { quest_key: string; label: string; target: number; progress: number; reward: number; done: number };

/** The daily quests, regenerated lazily per player day. Keep the legacy keys
 *  for the first three so an in-progress day survives deploys. */
const QUEST_DEFS = [
  { key: "mine_gems", label: "Earn 50 gems today", target: 50, reward: 25 },
  { key: "solve_10", label: "Solve 20 problems", target: 20, reward: 20 },
  { key: "streak_5", label: "Reach a 10-streak", target: 10, reward: 20 },
  // Keep the legacy key so an in-progress daily board survives this deploy.
  { key: "speed_8", label: "Lightning: 5 under 20 seconds", target: 5, reward: 10 },
  { key: "topic_explorer", label: "Explore 4 math topics", target: 4, reward: 15 },
  { key: "complete_dungeon", label: "Defeat a dungeon boss", target: 1, reward: 25 },
] as const;

// Preserve earned board rewards when new quests are added to an existing day.
db.exec(`CREATE TABLE IF NOT EXISTS daily_board_rewards (
  profile_id TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY (profile_id, day)
)`);
db.exec(`INSERT OR IGNORE INTO daily_board_rewards (profile_id, day)
  SELECT profile_id, day FROM quests GROUP BY profile_id, day
  HAVING COUNT(*) >= 5 AND SUM(done) = COUNT(*)`);

const WEEKLY_QUEST_DEF = {
  key: "daily_quests_5_days",
  label: "Finish Daily Quests on 5 Days",
  target: 5,
  reward: 250,
} as const;

/** Streak bonus gems on top of the base +1 per correct answer. */
function streakBonus(streak: number): number {
  if (streak === 3) return 2;
  if (streak === 5) return 5;
  if (streak === 10) return 10;
  if (streak > 10 && streak % 5 === 0) return 10;
  return 0;
}

/** Read (creating if missing) the per-profile reward state. */
function getProfileState(profileId: string): ProfileStateRow {
  let row = db.query(`SELECT gems, lifetime_gems, streak, best_streak, shields, crazy_coins, dimes FROM profile_state WHERE profile_id = ?`)
    .get(profileId) as ProfileStateRow | null;
  if (!row) {
    db.query(`INSERT OR IGNORE INTO profile_state (profile_id, gems, lifetime_gems, streak, best_streak, shields, crazy_coins, updated_at)
              VALUES (?, 0, 0, 0, 0, 0, 0, ?)`).run(profileId, Date.now());
    row = { gems: 0, lifetime_gems: 0, streak: 0, best_streak: 0, shields: 0, crazy_coins: 0, dimes: 0 };
  }
  // Existing rows predating the columns come back with NULL — normalize to the defaults.
  if (!row.crazy_coins) row.crazy_coins = 0;
  if (!row.dimes) row.dimes = 0;
  return row;
}

function saveProfileState(profileId: string, s: ProfileStateRow): void {
  db.query(`UPDATE profile_state SET gems = ?, lifetime_gems = ?, streak = ?, best_streak = ?, shields = ?, crazy_coins = ?, dimes = ?, updated_at = ?
            WHERE profile_id = ?`)
    .run(s.gems, s.lifetime_gems, s.streak, s.best_streak, s.shields, s.crazy_coins, s.dimes, Date.now(), profileId);
}

function creditGems(state: ProfileStateRow, amount: number): void {
  state.gems += amount;
  state.lifetime_gems += amount;
}

/** Ensure today's quest rows exist; return them. */
function getQuests(profileId: string, day: string): QuestRow[] {
  const existing = db.query(
    `SELECT quest_key, label, target, progress, reward, done FROM quests WHERE profile_id = ? AND day = ?`,
  ).all(profileId, day) as QuestRow[];
  if (existing.length < QUEST_DEFS.length) {
    const ins = db.query(
      `INSERT OR IGNORE INTO quests (profile_id, quest_key, day, label, target, progress, reward, done)
       VALUES (?, ?, ?, ?, ?, 0, ?, 0)`,
    );
    for (const q of QUEST_DEFS) ins.run(profileId, q.key, day, q.label, q.target, q.reward);
  }
  // Apply definition changes to today's persisted rows. `done` is untouched, so
  // a quest completed before a balance change remains completed while its text,
  // target, and reward immediately match the current definition.
  const tune = db.query(
    `UPDATE quests SET label = ?, target = ?, reward = ?
     WHERE profile_id = ? AND quest_key = ? AND day = ?`,
  );
  for (const q of QUEST_DEFS) tune.run(q.label, q.target, q.reward, profileId, q.key, day);
  return db.query(
    `SELECT quest_key, label, target, progress, reward, done FROM quests WHERE profile_id = ? AND day = ?`,
  ).all(profileId, day) as QuestRow[];
}

const questView = (rows: QuestRow[]) => rows.map((r) => ({
  key: r.quest_key, label: r.label, target: r.target,
  progress: r.progress, reward: r.reward, done: !!r.done,
}));

/** Sunday that owns a player calendar day, formatted like the daily quest key. */
function weekStart(day: string): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - date.getUTCDay());
  return date.toISOString().slice(0, 10);
}

function getWeeklyQuest(profileId: string, day: string): QuestRow {
  const week = weekStart(day);
  db.query(
    `INSERT OR IGNORE INTO weekly_quests
       (profile_id, quest_key, week_start, label, target, progress, reward, done)
     VALUES (?, ?, ?, ?, ?, 0, ?, 0)`,
  ).run(profileId, WEEKLY_QUEST_DEF.key, week, WEEKLY_QUEST_DEF.label,
    WEEKLY_QUEST_DEF.target, WEEKLY_QUEST_DEF.reward);
  db.query(
    `UPDATE weekly_quests SET label = ?, target = ?, reward = ?
     WHERE profile_id = ? AND quest_key = ? AND week_start = ? AND done = 0`,
  ).run(WEEKLY_QUEST_DEF.label, WEEKLY_QUEST_DEF.target, WEEKLY_QUEST_DEF.reward,
    profileId, WEEKLY_QUEST_DEF.key, week);
  return db.query(
    `SELECT quest_key, label, target, progress, reward, done FROM weekly_quests
     WHERE profile_id = ? AND quest_key = ? AND week_start = ?`,
  ).get(profileId, WEEKLY_QUEST_DEF.key, week) as QuestRow;
}

function completedDailyBoards(profileId: string, day: string): number {
  const row = db.query(
    `SELECT COUNT(*) AS count FROM daily_board_rewards
     WHERE profile_id = ? AND day >= ? AND day <= ?`,
  ).get(profileId, weekStart(day), day) as { count: number };
  return row.count;
}

function advanceWeeklyQuest(
  profileId: string,
  day: string,
  state: ProfileStateRow,
): { key: string; label: string; reward: number }[] {
  const quest = getWeeklyQuest(profileId, day);
  if (quest.done) return [];
  const progress = completedDailyBoards(profileId, day);
  const done = progress >= quest.target ? 1 : 0;
  db.query(
    `UPDATE weekly_quests SET progress = ?, done = ?
     WHERE profile_id = ? AND quest_key = ? AND week_start = ?`,
  ).run(progress, done, profileId, quest.quest_key, weekStart(day));
  if (!done) return [];
  creditGems(state, quest.reward);
  return [{ key: quest.quest_key, label: quest.label, reward: quest.reward }];
}

type QuestEvent = {
  firstTry: boolean;
  gemsEarned: number;
  solveMs?: number;
  bossDefeated?: boolean;
};

/** Advance today's quests from one solved problem. Speed and topic breadth are
 *  deliberately first-try-only; retries still count as persistence/endurance. */
function advanceQuests(
  profileId: string,
  day: string,
  state: ProfileStateRow,
  event: QuestEvent,
): { completed: { key: string; label: string; reward: number }[]; allDailiesCrazyCoin: boolean } {
  const completed: { key: string; label: string; reward: number }[] = [];
  const { start, end } = playerDayWindow(day);
  const doneBefore = getQuests(profileId, day).filter((r) => r.done).length;
  // "Explore" means ENCOUNTER, not master: count every distinct topic he has
  // ATTEMPTED today, right or wrong. Requiring a first-try-correct answer denied
  // credit for the topics he bravely tried and struggled with — exactly the
  // exploring we want to reward (and recomputed on any attempt, not just wins).
  const distinctTopics = (db.query(
    `SELECT COUNT(DISTINCT topic_id) AS count FROM attempts
     WHERE profile_id = ? AND topic_id IS NOT NULL AND created_at >= ? AND created_at < ?`,
  ).get(profileId, start, end) as { count: number }).count;

  for (const r of getQuests(profileId, day)) {
    if (r.done) continue;
    let progress = r.progress;
    if (event.bossDefeated && r.quest_key !== "complete_dungeon") continue;
    if (r.quest_key === "complete_dungeon" && event.bossDefeated) progress += 1;
    else if (r.quest_key === "mine_gems") progress += event.gemsEarned;
    else if (r.quest_key === "solve_10") progress += 1;
    else if (r.quest_key === "streak_5" && event.firstTry) progress += 1;
    else if (r.quest_key === "speed_8" && event.firstTry && (event.solveMs ?? Infinity) < 20_000) progress += 1;
    else if (r.quest_key === "topic_explorer") progress = Math.max(progress, distinctTopics);

    const done = progress >= r.target ? 1 : 0;
    if (done) {
      creditGems(state, r.reward);
      completed.push({ key: r.quest_key, label: r.label, reward: r.reward });
    }
    db.query(`UPDATE quests SET progress = ?, done = ? WHERE profile_id = ? AND quest_key = ? AND day = ?`)
      .run(progress, done, profileId, r.quest_key, day);
  }
  // Finishing the whole daily board earns one real-world Crazy Coin.
  const doneAfter = getQuests(profileId, day).filter((r) => r.done).length;
  const allDailiesCrazyCoin = doneBefore < QUEST_DEFS.length && doneAfter >= QUEST_DEFS.length
    && db.query('INSERT OR IGNORE INTO daily_board_rewards (profile_id, day) VALUES (?, ?)').run(profileId, day).changes > 0;
  if (allDailiesCrazyCoin) state.crazy_coins += 1;
  completed.push(...advanceWeeklyQuest(profileId, day, state));
  return { completed, allDailiesCrazyCoin };
}

/** A daily streak is independent of the profile's cross-day streak. A shield
 *  skips this reset because it explicitly saves the streak. */
function resetDailyStreakQuest(profileId: string, day: string): void {
  db.query(
    `UPDATE quests SET progress = 0
     WHERE profile_id = ? AND quest_key = 'streak_5' AND day = ? AND done = 0`,
  ).run(profileId, day);
}

function skillStats(profileId: string): SkillStat[] {
  const rows = db.query(
    `SELECT skill, COUNT(*) n, SUM(correct) c, AVG(difficulty) d
     FROM attempts WHERE profile_id = ? GROUP BY skill`,
  ).all(profileId) as { skill: string; n: number; c: number; d: number }[];
  return rows
    .filter((r) => (SKILLS as readonly string[]).includes(r.skill))
    .map((r) => ({ skill: r.skill as SkillStat["skill"], attempts: r.n, correct: r.c ?? 0, avgDifficulty: r.d ?? 0.5 }));
}

function recentAttempts(profileId: string, n: number) {
  return db.query(
    `SELECT skill, topic_id, correct, solve_ms, difficulty FROM attempts
     WHERE profile_id = ? ORDER BY created_at DESC LIMIT ?`,
  ).all(profileId, n) as { skill: string; topic_id: string | null; correct: number; solve_ms: number; difficulty: number }[];
}

let idCounter = 0;
const stampId = (d: ProblemDraft): Problem => ({ ...d, id: `p${Date.now().toString(36)}_${idCounter++}` });

// ---- LLM tutor -------------------------------------------------------------

const PROBLEM_DRAFT_SCHEMA = {
  type: "object",
  properties: {
    skill: { type: "string", enum: [...SKILLS] },
    prompt: { type: "string", description: "Written form shown on screen, e.g. \"8 + 7\" or \"5, 10, 15, ?\"" },
    spoken: { type: "string", description: "Kid-friendly spoken form, e.g. \"What is 8 plus 7?\"" },
    answer: { type: "number", description: "The correct numeric answer the kid keys in" },
    difficulty: { type: "number", description: "0..1" },
    hint: { type: "string", description: "One warm, concrete strategy hint a 6-year-old can act on if stuck — e.g. make-a-ten: \"Make a ten! 8 plus 2 is 10, then 5 more makes 15.\" Not just the answer." },
  },
  required: ["skill", "prompt", "spoken", "answer", "difficulty", "hint"],
  additionalProperties: false,
} as const;

/** The next math problem for BOTH outcomes of the current one, as structured output
 *  (a forced tool call is refused by the newer models). */
const BRANCHES_SCHEMA = {
  type: "object",
  properties: { right: PROBLEM_DRAFT_SCHEMA, wrong: PROBLEM_DRAFT_SCHEMA },
  required: ["right", "wrong"],
  additionalProperties: false,
} as const;

const SYSTEM = `You are Professor Ares, the warm Frontier Institute field guide inside "Institute: The Wildreach", an open world creature catching math adventure for kids. Every right answer helps a Junior Explorer train Wildlings, throw Capture Orbs, and chart uncharted lands beyond Beacon Town. Each turn you produce the next problem for BOTH outcomes of the problem they are solving right now, "right" (they answer correctly) and "wrong" (they miss it), so the game can instantly load whichever happens.

You are given their LIVE per-skill mastery and concrete difficulty targets computed from their real attempts. Follow that data and those targets. Do NOT assume fixed strengths or weaknesses, they change as they learn.

Rules:
- You will be told the exact TOPIC each branch must exercise, with its teaching goal, what mastery looks like, and an example problem of the right shape. Stay inside that topic's numeric envelope, match the example's FORM (operation, number sizes, prompt shape) with different numbers.
- "difficulty" (0..1) must match the target you are given.
- Keep them productive: "right" stretches a little harder, "wrong" eases off and rebuilds confidence in the SAME topic.
- VARY the numbers a lot: consecutive problems must not share the same total and must not be permutations of one another (8+12, 9+11 are repetitive). Never reuse the problem they are on.
- "prompt" is the short written form; "spoken" is a warm, kid friendly sentence to read aloud (no emoji or markdown). "answer" is the exact number.
- In "spoken", write any SEQUENCE of numbers as words ("eight, ten, twelve", never "8, 10, 12"): the voice engine garbles digit runs. Single numbers inside a sentence may stay as digits.
- No dashes of any kind in "prompt", "spoken", or "hint". Use a comma or start a new sentence: the voice engine mangles dashes and can even switch language on them.
- Money is ALWAYS American dollars and cents (penny, nickel, dime, quarter), never pounds or pence.
- About 1 in 3 problems, when it fits naturally, tell the "spoken" story in the Wildreach world instead of plain arithmetic: Frontier scouts, Wildlings, berries, Capture Orbs, supply crates, and coins at Pippa's Supply Cart. Real Pippa's Cart prices you may reference, in coins: ${SHOP_PRICES.map((p) => `${p.name} ${p.price}`).join(", ")}. Use third person characters (Scout Milo, Ranger Maya, Pippa) and NEVER say "you have N coins" (kids compare it against their live coin counter). Never use dungeon, knight, wizard, goblin, or spell jargon. The numbers you were told to target stay EXACTLY the same; never invent a different price for a named item.
- "hint" teaches a concrete strategy a child can act on if stuck (make a ten, count on, count back), never just restating the answer. For a missing addend that crosses ten, the strategy is "add a ten first, then adjust the ones", never "count up to ten then add the two jumps". For division, the strategy is "skip count by the divisor" (count by 3s up to 12, four jumps, 4), not dealing items out one at a time.
Reply with the JSON object only.`;

type SkillSummary = { skill: string; label: string; attempts: number; accuracy: number; state: string; avgDifficulty: number };

/** Per-skill mastery summary built fresh each call from the DB (replaces a frozen persona). */
function learnerSummaries(profileId: string): SkillSummary[] {
  const rows = db.query(
    `SELECT s.skill, s.label, m.attempts, m.correct, m.last_difficulty, m.state
     FROM skills s LEFT JOIN mastery m ON m.skill = s.skill AND m.profile_id = ?
     ORDER BY s.ladder`,
  ).all(profileId) as { skill: string; label: string; attempts: number | null; correct: number | null; last_difficulty: number | null; state: string | null }[];
  return rows.map((r) => ({
    skill: r.skill,
    label: r.label,
    attempts: r.attempts ?? 0,
    accuracy: r.attempts ? (r.correct ?? 0) / r.attempts : 0,
    state: r.state ?? "unstarted",
    avgDifficulty: r.last_difficulty ?? 0.4,
  }));
}

function describeLearner(sums: SkillSummary[]): string {
  const lines = sums.map((s) => {
    if (s.attempts === 0) return `- ${s.label}: not started`;
    const pct = Math.round(s.accuracy * 100);
    const tag = s.state === "mastered" ? "mastered" : s.accuracy < 0.6 ? "shaky" : s.accuracy < 0.8 ? "developing" : "strong";
    return `- ${s.label}: ${tag} (${pct}% over ${s.attempts} attempts, recently around difficulty ${s.avgDifficulty.toFixed(2)})`;
  });
  return `His current mastery, computed from his real attempts:\n${lines.join("\n")}`;
}

const clampDiff = (x: number) => Math.max(0.1, Math.min(0.97, x));

/** Compute concrete difficulty targets + a solve-pace tag to steer the model. */
function adaptivePlan(
  profileId: string,
  current: Problem,
  recent: { skill: string; topic_id?: string | null; correct: number; solve_ms: number }[],
) {
  const cur = current.difficulty;
  // Prefer per-topic recency; fall back to per-skill for problems without a topic.
  const related = current.topicId
    ? recent.filter((r) => r.topic_id === current.topicId)
    : recent.filter((r) => r.skill === current.skill);
  const recentAcc = related.length ? related.filter((r) => r.correct).length / related.length : 0.7;
  const lastMs = recent[0]?.solve_ms ?? 0;
  const solveTag = lastMs === 0 ? "unknown" : lastMs < 4000 ? "fast" : lastMs < 9000 ? "steady" : "slow";
  // Push harder when he's accurate and fast; ease more when he's struggling.
  const baseUp = (recentAcc >= 0.8 ? 0.14 : recentAcc >= 0.6 ? 0.08 : 0.04) + (solveTag === "fast" ? 0.04 : 0);
  const up = isTableTopic(current.topicId) ? Math.min(baseUp, TABLE_STEP_UP) : baseUp;
  const down = 0.12 + (recentAcc < 0.5 ? 0.05 : 0);
  // Where the right branch goes: the unified selector (due reviews → focus run
  // → domain-rotating interleave). Staying put is selection returning current.
  const next = selectFor(profileId, current.topicId ?? null);
  const advanceTopic = next && next.topic.id !== current.topicId ? next.topic : null;
  return {
    // Moving to ANOTHER topic starts at that topic's own level (the selector's);
    // carrying this topic's difficulty over served a fresh table topic at 0.9+
    // straight after a hard Fair Shares run, with no ladder at all.
    rightTarget: next && (next.mode === "review" || advanceTopic) ? next.difficulty : +clampDiff(cur + up).toFixed(2),
    wrongTarget: +clampDiff(cur - down).toFixed(2),
    solveTag,
    recentAccuracyPct: Math.round(recentAcc * 100),
    advanceTopic,
    rightMode: next?.mode ?? "learn",
  };
}

/** Assemble selectNext inputs from the DB. `currentTopicId` null ⇒ session start. */
function selectFor(profileId: string, currentTopicId: string | null) {
  const topics = topicsForProfile(profileId);
  if (topics.length === 0) return null;
  const recent = recentAttempts(profileId, 20);
  const rows = topicMasteryRows(profileId);
  const masteredNow = new Set(rows.filter((r) => r.state === "mastered").map((r) => r.topic_id));
  // "last was review" ≈ the most recent attempt hit a topic that is currently mastered
  const lastWasReview = recent[0]?.topic_id != null && masteredNow.has(recent[0].topic_id);
  const isCustom = getProfileCurriculumId(db, profileId) !== MATH_CURRICULUM_ID;
  const rules = isCustom ? getMasteryRulesForProfile(db, profileId) : null;
  return selectNext({
    topics, now: Date.now(), currentTopicId,
    mastery: rows.map((r) => ({
      topicId: r.topic_id, state: r.state, lastDifficulty: r.last_difficulty, attempts: r.attempts,
      masteryDifficulty: r.mastery_difficulty,
      reviewDueAt: r.review_due_at, reviewIntervalDays: r.review_interval_days,
    })),
    recentTopicIds: recent.map((r) => r.topic_id ?? "").filter(Boolean),
    lastWasReview,
    stuckAttempts: rules ? rules.minAttempts + 2 : undefined,
    runCap: isCustom ? 3 : undefined,
  });
}

// Recently-served problem prompts per profile (in-memory) so the tutor avoids repeats.
const recentPrompts = new Map<string, string[]>();
function notePrompt(profileId: string, prompt: string): void {
  const arr = recentPrompts.get(profileId) ?? [];
  arr.push(prompt);
  while (arr.length > 30) arr.shift();
  recentPrompts.set(profileId, arr);
}
/** A locally-generated problem whose prompt isn't already in `taken`. Uses the
 *  topic's GenSpec when a topic is known; legacy per-skill generator otherwise. */
function freshLocal(topic: Topic | undefined, skill: Problem["skill"], difficulty: number, taken: Set<string>): Problem {
  const make = () => stampId(topic ? problemForTopic(topic, difficulty) : localProblem(skill, difficulty));
  // Costume only the SURVIVOR — never roll dice inside the uniqueness loop.
  const dress = (p: Problem): Problem => (topic ? maybeCostume(p, topic) : p);
  for (let i = 0; i < 10; i++) {
    const p = make();
    if (!taken.has(p.prompt)) { taken.add(p.prompt); return dress(p); }
  }
  return dress(make());
}

/** One topic's teaching brief for the model, with a concrete example at the target difficulty. */
function topicBlock(t: Topic, target: number): string {
  return [
    `TOPIC: ${t.name} (${t.kidLabel})`,
    `Goal: ${t.description}`,
    `Mastery looks like: ${t.evidence.join("; ")}`,
    `Example of the right shape: "${problemForTopic(t, target).prompt}"`,
  ].join("\n");
}

/** The wrong branch's target. Normally the current topic (easier numbers) — but if
 *  the PREVIOUS attempt already missed this topic, serving the wrong branch means a
 *  2nd consecutive miss: step DOWN the graph to a prereq he can win at instead. */
function wrongBranchPlan(
  profileId: string,
  current: Problem,
  recent: { topic_id?: string | null; correct: number }[],
): { topic: Topic | undefined; rescuing: boolean; difficulty: number } {
  const topics = topicsForProfile(profileId);
  const curTopic = current.topicId ? topicForProfile(profileId, current.topicId) : undefined;
  const fallback = { topic: curTopic, rescuing: false, difficulty: Math.max(0.15, current.difficulty - 0.12) };
  if (!curTopic) return fallback;
  const lastMissedHere = recent[0] && recent[0].topic_id === curTopic.id && !recent[0].correct;
  if (!lastMissedHere) return fallback;
  const rows = topicMasteryRows(profileId);
  const rescue = rescueTopic(curTopic, rows.map((r) => ({
    topicId: r.topic_id, state: r.state, lastDifficulty: r.last_difficulty, attempts: r.attempts,
    reviewDueAt: r.review_due_at, reviewIntervalDays: r.review_interval_days,
  })), topics);
  if (!rescue) return fallback;
  // Serve the warm-up at the level he PROVED on it (the review high-water mark),
  // a notch down. last_difficulty had drifted to the floor on old topics, which
  // made rescues trivial and useless (a 0.25 "9 divided by 3" for a kid stuck on
  // half of 158).
  const row = rows.find((r) => r.topic_id === rescue.id);
  const mark = row?.mastery_difficulty ?? row?.last_difficulty ?? 0.35;
  return { topic: rescue, rescuing: true, difficulty: Math.max(0.3, mark - 0.15) };
}

async function conceptBranches(profileId: string, current: Problem): Promise<{ right: Problem; wrong: Problem }> {
  const recent = recentAttempts(profileId, 10);
  const plan = adaptivePlan(profileId, current, recent);
  const curTopic = current.topicId ? topicForProfile(profileId, current.topicId) : undefined;
  const fallbackTopic = curTopic ?? topicsForProfile(profileId)[0];
  const rightTopic = plan.advanceTopic ?? fallbackTopic;
  const wrongPlan = wrongBranchPlan(profileId, current, recent);
  const wrongTopic = wrongPlan.topic ?? fallbackTopic;
  const wrongTarget = wrongPlan.rescuing ? +wrongPlan.difficulty.toFixed(2) : plan.wrongTarget;
  const avoid = recentPrompts.get(profileId) ?? [];
  const taken = new Set<string>([current.prompt, ...avoid]);

  const right = rightTopic
    ? await serveProblemForProfile(profileId, rightTopic, plan.rightTarget, taken, plan.rightMode)
    : freshLocal(undefined, current.skill, plan.rightTarget, taken);
  taken.add(right.prompt);
  const wrong = wrongTopic
    ? await serveProblemForProfile(profileId, wrongTopic, wrongTarget, taken, "learn")
    : freshLocal(undefined, current.skill, wrongTarget, taken);
  // Always record the prompt the learner actually saw; avoid poisoning concept anti-repeat
  // with unshown speculative branches (served_problems + attempts tracks actual solves!).
  notePrompt(profileId, current.prompt);
  if (rightTopic?.gen.kind !== "concept") notePrompt(profileId, right.prompt);
  if (wrongTopic?.gen.kind !== "concept") notePrompt(profileId, wrong.prompt);
  return {
    right: { ...right, newTopic: needsDemo(profileId, right.topicId) || undefined },
    wrong: { ...wrong, newTopic: needsDemo(profileId, wrong.topicId) || undefined },
  };
}

async function llmBranches(profileId: string, current: Problem): Promise<{ right: Problem; wrong: Problem }> {
  if (
    getProfileCurriculumId(db, profileId) !== MATH_CURRICULUM_ID ||
    current.input?.kind === "free_text"
  ) {
    return conceptBranches(profileId, current);
  }
  const sums = learnerSummaries(profileId);
  const recent = recentAttempts(profileId, 10);
  const plan = adaptivePlan(profileId, current, recent);
  const curTopic = current.topicId ? topicForProfile(profileId, current.topicId) : undefined;
  const rightTopic = plan.advanceTopic ?? curTopic;
  const wrongPlan = wrongBranchPlan(profileId, current, recent);
  const wrongTopic = wrongPlan.topic;
  const wrongTarget = wrongPlan.rescuing ? +wrongPlan.difficulty.toFixed(2) : plan.wrongTarget;
  const avoid = recentPrompts.get(profileId) ?? [];
  const taken = new Set<string>([current.prompt, ...avoid]);
  const rightLocal = isDeterministicLocalTopic(rightTopic);
  const wrongLocal = isDeterministicLocalTopic(wrongTopic);
  if (rightLocal && wrongLocal) {
    const right = freshLocal(rightTopic, (rightTopic?.legacySkill ?? current.skill) as Problem["skill"], plan.rightTarget, taken);
    const wrong = freshLocal(wrongTopic, (wrongTopic?.legacySkill ?? current.skill) as Problem["skill"], wrongTarget, taken);
    notePrompt(profileId, right.prompt);
    notePrompt(profileId, wrong.prompt);
    return {
      right: { ...right, newTopic: needsDemo(profileId, right.topicId) || undefined },
      wrong: { ...wrong, newTopic: needsDemo(profileId, wrong.topicId) || undefined },
    };
  }
  const userContent = [
    describeLearner(sums),
    "",
    `He is solving now: "${current.prompt}"  (topic: ${curTopic?.name ?? current.skill}, difficulty: ${current.difficulty.toFixed(2)}).`,
    `His last problem was answered ${plan.solveTag}; his recent accuracy here is ${plan.recentAccuracyPct}%.`,
    avoid.length ? `Recently shown already, do NOT repeat any of these: ${avoid.join("; ")}.` : "",
    "",
    "Produce the two follow-ups, matching difficulty to these targets:",
    `- "right" (he answers correctly): difficulty ≈ ${plan.rightTarget}` +
      (plan.rightMode === "review"
        ? `, as a REVIEW of an earlier skill, a friendly confidence check on this topic:`
        : plan.advanceTopic ? `, moving on to this topic:` : `, staying on this topic:`),
    rightTopic ? topicBlock(rightTopic, plan.rightTarget) : "",
    wrongPlan.rescuing
      ? `- "wrong" (he misses it): that would be his SECOND miss in a row here, so step down to a warm-up he already knows, difficulty ≈ ${wrongTarget}, on this easier prerequisite topic:`
      : `- "wrong" (he misses it): rebuild confidence at difficulty ≈ ${wrongTarget} with friendlier numbers, on this topic:`,
    wrongTopic ? topicBlock(wrongTopic, wrongTarget) : "",
    `Vary the numbers; do not reuse "${current.prompt}".`,
  ].filter(Boolean).join("\n");
  const rawText = await generateTutorText({
    system: SYSTEM,
    user: userContent,
    maxTokens: 1024,
    schema: BRANCHES_SCHEMA,
    thinking: "none",
  }, TUTOR_CONFIG);
  const raw = JSON.parse(rawText) as { right: unknown; wrong: unknown };
  // The model narrates; the code decides identity: stamp topic + skill authoritatively.
  const stampTopic = (p: Problem, t: Topic | undefined): Problem =>
    t ? { ...p, topicId: t.id, topicLabel: t.kidLabel, skill: t.legacySkill as Problem["skill"] } : p;
  // Costume the LLM's problems too — real play is almost entirely this path,
  // so without this the gem-shop framing only ever reached fallback problems.
  const dress = (p: Problem, t: Topic | undefined): Problem => (t ? maybeCostume(p, t) : p);
  let right = dress(stampTopic(ProblemSchema.parse(stampId(correctDraft(raw.right as ProblemDraft))), rightTopic), rightTopic);
  let wrong = dress(stampTopic(ProblemSchema.parse(stampId(correctDraft(raw.wrong as ProblemDraft))), wrongTopic), wrongTopic);
  // Reject repeats or topics that require exact visuals / input modes; regenerate locally.
  if (taken.has(right.prompt) || rightLocal)
    right = freshLocal(rightTopic, right.skill, rightLocal ? plan.rightTarget : right.difficulty, taken);
  else taken.add(right.prompt);
  if (taken.has(wrong.prompt) || wrongLocal)
    wrong = freshLocal(wrongTopic, wrong.skill, wrongLocal ? wrongTarget : wrong.difficulty, taken);
  notePrompt(profileId, right.prompt);
  notePrompt(profileId, wrong.prompt);
  // Stamp LAST, off each branch's FINAL topic — a regenerated or costumed branch
  // must never inherit a stale flag (and an LLM-emitted one must never survive).
  right = { ...right, newTopic: needsDemo(profileId, right.topicId) || undefined };
  wrong = { ...wrong, newTopic: needsDemo(profileId, wrong.topicId) || undefined };
  return { right, wrong };
}

/** Recompute the answer for a parseable binary arithmetic prompt; null otherwise. */
function arithmeticAnswer(prompt: string): number | null {
  const m = prompt.replace(/[−–—]/g, "-").match(/^\s*(\d+)\s*([+\-x×*÷/])\s*(\d+)\s*$/i);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[3]);
  switch (m[2].toLowerCase()) {
    case "+": return a + b;
    case "-": return a - b;
    case "x": case "×": case "*": return a * b;
    case "÷": case "/": return b === 0 ? null : a / b;
    default: return null;
  }
}

/** Trust math over the model: if the written prompt is a parseable expression whose
 *  true value differs from the model's answer, correct it. The kid is never shown a
 *  problem whose displayed answer is wrong. */
function correctDraft(d: ProblemDraft): ProblemDraft {
  if (d.input || d.answerText) return d;
  const truth = arithmeticAnswer(d.prompt);
  if (truth !== null && Number.isInteger(truth) && truth !== d.answer) {
    console.warn(`[tutor] corrected "${d.prompt}": answer ${d.answer} -> ${truth}`);
    return { ...d, answer: truth };
  }
  return d;
}

/** Local fallback branches: right side follows the unified selector (reviews,
 *  rotation); wrong side eases off on the same topic — or steps down to a prereq
 *  when this would be the 2nd consecutive miss (the soft-edge safety net). */
function localBranches(profileId: string, current: Problem): { right: Problem; wrong: Problem } {
  const curTopic = current.topicId ? topicForProfile(profileId, current.topicId) : undefined;
  const make = (topic: Topic | undefined, d: number) =>
    topic ? maybeCostume(stampId(problemForTopic(topic, d)), topic) : stampId(localProblem(current.skill, d));
  const next = curTopic ? selectFor(profileId, curTopic.id) : null;
  const step = isTableTopic(current.topicId) ? TABLE_STEP_UP : 0.12;
  const right = next
    ? make(next.topic, next.mode === "review" || next.topic.id !== current.topicId ? next.difficulty : Math.min(0.95, current.difficulty + step))
    : make(undefined, Math.min(0.95, current.difficulty + step));
  const wrongPlan = wrongBranchPlan(profileId, current, recentAttempts(profileId, 3));
  const wrong = make(wrongPlan.topic, wrongPlan.difficulty);
  return {
    right: { ...right, newTopic: needsDemo(profileId, right.topicId) || undefined },
    wrong: { ...wrong, newTopic: needsDemo(profileId, wrong.topicId) || undefined },
  };
}

// ---- App -------------------------------------------------------------------
const app = new Hono();
const legacyCors = cors();
// Suggestions deliberately have no broad CORS: browser writes are same-origin only.
// Do not trust forwarded host/proto headers; the public HTTPS origin is configured explicitly.
app.use("*", (c, next) => /^\/rpg\/suggestions(?:\/|$)/.test(c.req.path) ? next() : legacyCors(c, next));
app.route("/monsters", createMonsterRoutes(db));
app.route("/rpg", createRpgRoutes(db, applyMiss, (profileId, reward) => {
  const state = getProfileState(profileId);
  state.crazy_coins += reward.bossCrazyCoins ?? 0;
  state.dimes += reward.bossDimes ?? 0;
  advanceQuests(profileId, playerDay(Date.now()), state, { firstTry: false, gemsEarned: 0, bossDefeated: true });
  saveProfileState(profileId, state);
}));
app.route("/rpg", createRpgEconomyRoutes(db));
app.route("/rpg", createRpgTraderRoutes(db));
app.route("/rpg", createSuggestionLiveRoutes());
app.route("/rpg", createSuggestionRoutes(db));
// No delivery during tests; an absent URL/secret leaves every event durably queued.
if (process.env.NODE_ENV !== "test" && process.env.INSTITUTE_SUGGESTIONS_WEBHOOK_URL && process.env.INSTITUTE_SUGGESTIONS_WEBHOOK_SECRET) {
  startSuggestionDelivery(db);
}

app.get("/health", (c) => c.json({ ok: true, provider: TUTOR_CONFIG.provider, model: TUTOR_MODEL, voice: ELEVEN_VOICE, ttsModel: ELEVEN_MODEL }));

// ---- Custom Knowledge Graphs & Free-Text Recall Grading --------------------

app.get("/graphs", (c) => {
  return c.json({ graphs: listGraphs(db) });
});

app.get("/graphs/:graphId", (c) => {
  let graphId = c.req.param("graphId");
  try { graphId = decodeURIComponent(graphId); } catch { return c.json({ error: "Invalid graph ID." }, 400); }
  const detail = getGraphDetail(db, graphId);
  if (!detail) return c.json({ error: "Graph not found." }, 404);
  return c.json(detail);
});

app.post("/graphs/generate", async (c) => {
  const parsed = GenerateGraphRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid graph generation request.", issues: parsed.error.issues }, 400);
  }
  const graph = await generateCustomGraph(db, parsed.data, TUTOR_CONFIG);
  return c.json({ graph }, 201);
});

app.post("/graphs/:graphId/subgraphs/:subgraphId/generate", async (c) => {
  let graphId = c.req.param("graphId");
  let subgraphId = c.req.param("subgraphId");
  try {
    graphId = decodeURIComponent(graphId);
    subgraphId = decodeURIComponent(subgraphId);
  } catch {
    return c.json({ error: "Invalid graph or subgraph ID." }, 400);
  }
  const parsed = GenerateSubgraphRequestSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "Invalid subgraph generation request.", issues: parsed.error.issues }, 400);
  }
  try {
    const before = getGraphDetail(db, graphId);
    const beforeIds = new Set((before?.topics ?? []).map((t) => t.id));
    const graph = await generateSubgraph(db, graphId, subgraphId, parsed.data, TUTOR_CONFIG);
    const subgraph = graph.subgraphs.find((s) => s.id === subgraphId) ?? null;
    const addedTopics = graph.topics.filter((t) => !beforeIds.has(t.id)).length;
    const addedItemsRow = db
      .query(
        `SELECT COUNT(*) AS c FROM curriculum_items WHERE graph_id = ? AND topic_id IN (
           SELECT topic_id FROM curriculum_topics WHERE graph_id = ? AND subgraph_id = ?
         )`,
      )
      .get(graphId, graphId, subgraphId) as { c: number } | null;
    return c.json({
      graph,
      subgraph,
      addedTopics,
      addedItems: addedItemsRow?.c ?? 0,
    });
  } catch (e) {
    const msg = (e as Error)?.message ?? "Subgraph generation failed.";
    const status = msg.startsWith("Unknown ") ? 404 : 500;
    return c.json({ error: msg }, status);
  }
});

app.post("/graphs/:graphId/topics/:topicId/expand", async (c) => {
  let graphId = c.req.param("graphId");
  let topicId = c.req.param("topicId");
  try {
    graphId = decodeURIComponent(graphId);
    topicId = decodeURIComponent(topicId);
  } catch {
    return c.json({ error: "Invalid graph or topic ID." }, 400);
  }
  const parsed = ExpandNodeRequestSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "Invalid expand node request.", issues: parsed.error.issues }, 400);
  }
  try {
    const before = getGraphDetail(db, graphId);
    const beforeIds = new Set((before?.topics ?? []).map((t) => t.id));
    const graph = await expandGraphNode(db, graphId, topicId, parsed.data, TUTOR_CONFIG);
    const addedTopics = graph.topics.filter((t) => !beforeIds.has(t.id));
    return c.json({ graph, addedTopics });
  } catch (e) {
    const msg = (e as Error)?.message ?? "Node expansion failed.";
    const status = msg.startsWith("Unknown ") ? 404 : 500;
    return c.json({ error: msg }, status);
  }
});

const IngestFileBodySchema = z.union([
  z.object({
    path: z.string().min(1).max(600),
    label: z.string().max(160).optional(),
  }),
  z.object({
    filename: z.string().min(1).max(200),
    content: z.string().min(1).max(40_000),
    label: z.string().max(160).optional(),
  }),
]);

app.post("/graphs/ingest-file", async (c) => {
  const parsed = IngestFileBodySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Provide a local file path or uploaded filename and content." }, 400);
  }
  try {
    if ("path" in parsed.data) {
      const source = ingestLocalFile(parsed.data.path, parsed.data.label);
      return c.json({ label: source.label, content: source.content ?? "", source });
    }
    const cleanContent = sanitizeNoDashes(parsed.data.content).slice(0, 16_000).trim();
    if (!cleanContent) return c.json({ error: "Uploaded file content is empty." }, 400);
    const source = {
      type: "file" as const,
      label: sanitizeNoDashes((parsed.data.label?.trim() || parsed.data.filename).slice(0, 140)),
      uri: parsed.data.filename,
      content: cleanContent,
      addedAt: Date.now(),
    };
    return c.json({ label: source.label, content: source.content, source });
  } catch (e) {
    return c.json({ error: (e as Error)?.message ?? "Failed to ingest file." }, 400);
  }
});

app.post("/tutor/grade", async (c) => {
  const parsed = GradeConceptRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid grading request.", issues: parsed.error.issues }, 400);
  }
  const result = await gradeConceptAnswer(parsed.data, TUTOR_CONFIG);
  return c.json(result);
});

app.get("/diagrams/:key/status", (c) => {
  let key = c.req.param("key");
  try { key = decodeURIComponent(key); } catch { return c.json({ error: "Invalid diagram key." }, 400); }
  return c.json(DiagramStatusResponseSchema.parse(getDiagramStatus(key)));
});

app.post("/diagrams/:topicId/regenerate", async (c) => {
  let topicId = c.req.param("topicId");
  try { topicId = decodeURIComponent(topicId); } catch { return c.json({ error: "Invalid topic ID." }, 400); }
  const body = (await c.req.json().catch(() => ({}))) as {
    graphId?: string;
    profileId?: string;
  };
  let topic: Topic | undefined;
  if (typeof body.graphId === "string" && body.graphId.trim()) {
    const detail = getGraphDetail(db, body.graphId.trim());
    topic = detail?.topics.find((t) => t.id === topicId)
      ?? getAllGraphTopicsRaw(db, body.graphId.trim()).find((t) => t.id === topicId);
  }
  if (!topic && typeof body.profileId === "string" && body.profileId.trim()) {
    topic = topicForProfile(body.profileId.trim(), topicId);
  }
  if (!topic) {
    topic = findTopicAcrossGraphs(db, topicId);
  }
  if (!topic) return c.json({ error: "Topic not found." }, 404);
  const status = await ensureTopicPlate(topic, { force: true, cfg: TUTOR_CONFIG });
  return c.json(DiagramStatusResponseSchema.parse(status));
});

app.get("/diagrams/:filename", async (c) => {
  const filename = c.req.param("filename");
  const fullPath = resolveDiagramFilePath(filename);
  if (!fullPath) return c.json({ error: "Diagram not found." }, 404);
  const ext = filename.split(".").pop()?.toLowerCase();
  const contentType =
    ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  const file = Bun.file(fullPath);
  return new Response(file, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
});

app.get("/graphs/:graphId/topics/:topicId/plate", (c) => {
  let graphId = c.req.param("graphId");
  let topicId = c.req.param("topicId");
  try {
    graphId = decodeURIComponent(graphId);
    topicId = decodeURIComponent(topicId);
  } catch {
    return c.json({ error: "Invalid graph or topic ID." }, 400);
  }
  const detail = getGraphDetail(db, graphId);
  const topic =
    detail?.topics.find((t) => t.id === topicId) ??
    getAllGraphTopicsRaw(db, graphId).find((t) => t.id === topicId);
  if (!topic) return c.json({ error: "Topic not found." }, 404);
  let status = getDiagramStatus(topic.id);
  if (status.status === "missing") {
    status = triggerTopicDiagram(topic, { cfg: TUTOR_CONFIG });
  }
  return c.json({
    topicId: topic.id,
    name: topic.name,
    domain: topic.domain,
    description: topic.description,
    imageUrl: status.imageUrl,
    thumbUrl: status.thumbUrl,
    diagramKey: status.diagramKey,
    diagramStatus: status.status,
    hotspots: status.hotspots,
    provenanceLabel: formatProvenanceLabel(topic) ?? null,
  });
});

app.post("/graphs/:graphId/topics/:topicId/diagram", async (c) => {
  const graphId = decodeURIComponent(c.req.param("graphId"));
  const topicId = decodeURIComponent(c.req.param("topicId"));
  const detail = getGraphDetail(db, graphId);
  const topic = detail?.topics.find((t) => t.id === topicId);
  if (!topic) return c.json({ error: "Topic not found." }, 404);
  const body = (await c.req.json().catch(() => ({}))) as {
    mode?: "plate" | "overview" | "mechanism";
    force?: boolean;
  };
  const mode = body.mode === "mechanism" ? "mechanism" : body.mode === "overview" ? "overview" : "plate";
  const imageUrl = await ensureTopicDiagram(topic, mode, {
    force: body.force === true,
    cfg: TUTOR_CONFIG,
  });
  return c.json({ ok: Boolean(imageUrl), imageUrl });
});

// ---- Adaptive onboarding placement (Professor Ares Field Check) ------------
function isPlacementNeeded(profileId: string): boolean {
  const hasAttempts = db.query(`SELECT 1 FROM attempts WHERE profile_id = ? LIMIT 1`).get(profileId);
  if (hasAttempts) return false;
  const hasMastery = db.query(`SELECT 1 FROM topic_mastery WHERE profile_id = ? LIMIT 1`).get(profileId);
  if (hasMastery) return false;
  try {
    const row = db.query(`SELECT state_json FROM monster_saves WHERE profile_id = ?`).get(profileId) as { state_json: string } | null;
    if (row?.state_json) {
      const parsed = JSON.parse(row.state_json) as { storyFlags?: string[] };
      if (Array.isArray(parsed.storyFlags) && parsed.storyFlags.includes("placement_complete")) return false;
    }
  } catch { /* ignore */ }
  return true;
}

app.get("/tutor/placement/status", (c) => {
  const profileId = c.req.query("profileId") ?? "default";
  return c.json({ needed: isPlacementNeeded(profileId) });
});

app.post("/tutor/placement/next", async (c) => {
  const { profileId, history, familiarity } = PlacementNextRequestSchema.parse(await c.req.json());
  const curriculumId = getProfileCurriculumId(db, profileId);
  if (curriculumId !== MATH_CURRICULUM_ID) {
    const topics = topicsForProfile(profileId);
    const probe = nextConceptPlacementProbe(topics, history, familiarity);
    if (!probe) {
      return c.json({ done: true as const, summary: buildConceptPlacementSummary(topics, history) });
    }
    const problem = await serveProblemForProfile(profileId, probe.topic, probe.difficulty);
    return c.json({
      done: false as const,
      step: history.length + 1,
      estimatedTotal: Math.max(history.length + 1, probe.estimatedTotal),
      strand: probe.strand,
      strandLabel: probe.strandLabel,
      rung: probe.rung,
      problem,
    });
  }
  const probe = nextPlacementProbe(history);
  if (!probe) {
    return c.json({ done: true as const, summary: buildPlacementSummary(history) });
  }
  const problem = ProblemSchema.parse(stampId(generatePlacementProblem(probe.topicId, probe.difficulty)));
  return c.json({
    done: false as const,
    step: history.length + 1,
    estimatedTotal: Math.max(history.length + 1, probe.estimatedTotal),
    strand: probe.strand,
    strandLabel: probe.strandLabel,
    rung: probe.rung,
    problem,
  });
});

app.post("/tutor/placement/complete", async (c) => {
  const { profileId, history, forceRung } = PlacementCompleteRequestSchema.parse(await c.req.json());
  const curriculumId = getProfileCurriculumId(db, profileId);
  const isCustom = curriculumId !== MATH_CURRICULUM_ID;
  const summary = isCustom
    ? buildConceptPlacementSummary(topicsForProfile(profileId), history, forceRung)
    : buildPlacementSummary(history, forceRung);
  const rules = getMasteryRulesForProfile(db, profileId);
  // Safety guard: never overwrite an existing learner who already has attempts or mastery.
  const canSeed = isPlacementNeeded(profileId);
  const now = Date.now();
  if (canSeed) {
    const masteryStmt = db.query(
      `INSERT OR IGNORE INTO topic_mastery
       (profile_id, topic_id, attempts, correct, last_difficulty, state, updated_at, review_interval_days, review_due_at, mastery_difficulty)
       VALUES (?, ?, ?, ?, 0.75, 'mastered', ?, 4, ?, 0.75)`,
    );
    const demoStmt = db.query(
      `INSERT OR IGNORE INTO topic_demos (profile_id, topic_id, seen_at) VALUES (?, ?, ?)`,
    );
    summary.masteredTopicIds.forEach((topicId, idx) => {
      // Stagger initial review due dates 3..7 days out so Day 1 is fresh frontier learning.
      const dueAt = now + (3 + (idx % 5)) * 86_400_000;
      masteryStmt.run(profileId, topicId, rules.minAttempts, rules.minAttempts, now, dueAt);
      demoStmt.run(profileId, topicId, now);
    });
    // Persist calibrated gradeBand (math only) + placement_complete flag on the Wildreach profile/save.
    try {
      if (!isCustom) {
        db.query(`UPDATE monster_profiles SET grade_band = ? WHERE profile_id = ?`).run(summary.gradeBand, profileId);
      }
      const row = db.query(`SELECT state_json FROM monster_saves WHERE profile_id = ?`).get(profileId) as { state_json: string } | null;
      if (row?.state_json) {
        const parsed = JSON.parse(row.state_json) as { gradeBand?: string; storyFlags?: string[]; updatedAt?: number };
        if (!isCustom) parsed.gradeBand = summary.gradeBand;
        const flags = Array.isArray(parsed.storyFlags) ? parsed.storyFlags : [];
        if (!flags.includes("placement_complete")) flags.push("placement_complete");
        parsed.storyFlags = flags;
        parsed.updatedAt = now;
        db.query(`UPDATE monster_saves SET state_json = ?, updated_at = ? WHERE profile_id = ?`)
          .run(JSON.stringify(parsed), now, profileId);
      }
    } catch { /* ignore if monster tables absent */ }
  }
  return c.json({ applied: canSeed, summary });
});

// ---- Professor Ares's Field Workshop (Interactive Deep-Dive Lessons) -------

function currentTopicAttemptCount(profileId: string, topicId: string): number {
  const masteryRow = db.query(
    `SELECT attempts FROM topic_mastery WHERE profile_id = ? AND topic_id = ?`,
  ).get(profileId, topicId) as { attempts: number } | null;
  const attemptRow = db.query(
    `SELECT COUNT(*) AS n FROM attempts WHERE profile_id = ? AND topic_id = ?`,
  ).get(profileId, topicId) as { n: number };
  return Math.max(masteryRow?.attempts ?? 0, attemptRow.n);
}

app.get("/tutor/workshop/check", (c) => {
  const profileId = c.req.query("profileId") ?? "default";
  const mastery = topicMasteryRows(profileId).map((r) => ({
    topicId: r.topic_id,
    attempts: r.attempts,
    correct: r.correct,
    state: r.state,
    lastDifficulty: r.last_difficulty,
  }));

  const recentRows = db.query(
    `SELECT topic_id, correct, skipped FROM (
       SELECT topic_id, correct, COALESCE(skipped, 0) AS skipped,
              ROW_NUMBER() OVER (PARTITION BY topic_id ORDER BY created_at DESC, id DESC) AS rn
       FROM attempts
       WHERE profile_id = ? AND topic_id IS NOT NULL
     ) WHERE rn <= 8`,
  ).all(profileId) as { topic_id: string; correct: number; skipped: number }[];

  const recentAttemptsByTopic = new Map<string, WorkshopAttemptInput[]>();
  for (const row of recentRows) {
    const list = recentAttemptsByTopic.get(row.topic_id) ?? [];
    list.push({ topicId: row.topic_id, correct: !!row.correct, skipped: !!row.skipped });
    recentAttemptsByTopic.set(row.topic_id, list);
  }

  const cdRows = db.query(
    `SELECT topic_id, completed_count, completed_at, dismissed_at, attempts_at_event
     FROM topic_workshops WHERE profile_id = ?`,
  ).all(profileId) as {
    topic_id: string;
    completed_count: number;
    completed_at: number | null;
    dismissed_at: number | null;
    attempts_at_event: number;
  }[];

  const cooldowns = new Map<string, WorkshopCooldownInput>();
  for (const row of cdRows) {
    cooldowns.set(row.topic_id, {
      topicId: row.topic_id,
      completedCount: row.completed_count,
      completedAt: row.completed_at,
      dismissedAt: row.dismissed_at,
      attemptsAtEvent: row.attempts_at_event,
    });
  }

  const status = computeWorkshopStatus({
    topics: topicsForProfile(profileId),
    mastery,
    recentAttemptsByTopic,
    cooldowns,
  });
  return c.json(WorkshopCheckResponseSchema.parse(status));
});

app.post("/tutor/workshop/lesson", async (c) => {
  const { profileId, topicId, round, partnerSpeciesId } = WorkshopLessonRequestSchema.parse(await c.req.json());
  const topic = topicForProfile(profileId, topicId);
  if (!topic) return c.json({ error: "unknown topic" }, 404);
  if (topic.gen.kind === "concept") {
    const graphId = getProfileCurriculumId(db, profileId);
    const items = listConceptItemsForTopic(db, graphId, topic.id);
    const lesson = await generateConceptWorkshopLesson(
      topic,
      {
        round: round ?? 1,
        partnerSpeciesId,
        items,
        db,
        allTopics: topicsForProfile(profileId),
      },
      TUTOR_CONFIG,
    );
    return c.json(WorkshopLessonSchema.parse(lesson));
  }
  const lesson = await generateWorkshopLesson(
    topic,
    { round: round ?? 1, partnerSpeciesId },
    TUTOR_CONFIG,
  );
  return c.json(WorkshopLessonSchema.parse(lesson));
});

app.post("/tutor/workshop/coach", async (c) => {
  const req = WorkshopCoachRequestSchema.parse(await c.req.json());
  const topic = findTopicAcrossGraphs(db, req.topicId);
  if (
    topic?.gen.kind === "concept" ||
    req.input?.kind === "free_text" ||
    req.visual?.kind === "concept_card"
  ) {
    const coaching = await generateConceptWorkshopCoach(req, topic, TUTOR_CONFIG);
    return c.json(WorkshopCoachResponseSchema.parse(coaching));
  }
  const coaching = await generateWorkshopStepCoaching(req, TUTOR_CONFIG);
  return c.json(WorkshopCoachResponseSchema.parse(coaching));
});

app.post("/tutor/workshop/dismiss", async (c) => {
  const { profileId, topicId } = WorkshopActionRequestSchema.parse(await c.req.json());
  const now = Date.now();
  const attemptsNow = currentTopicAttemptCount(profileId, topicId);
  db.query(
    `INSERT INTO topic_workshops (profile_id, topic_id, completed_count, completed_at, dismissed_at, attempts_at_event)
     VALUES (?, ?, 0, NULL, ?, ?)
     ON CONFLICT(profile_id, topic_id) DO UPDATE SET
       dismissed_at = excluded.dismissed_at,
       attempts_at_event = excluded.attempts_at_event`,
  ).run(profileId, topicId, now, attemptsNow);
  return c.json({ ok: true });
});

const WorkshopCompleteRequestSchema = WorkshopActionRequestSchema.extend({
  youDoResults: z
    .array(
      z.object({
        correct: z.boolean(),
        unaided: z.boolean(),
        solveMs: z.number().int().min(0).optional(),
      }),
    )
    .max(10)
    .optional(),
});

app.post("/tutor/workshop/complete", async (c) => {
  const { profileId, topicId, youDoResults } = WorkshopCompleteRequestSchema.parse(await c.req.json());
  const now = Date.now();
  const attemptsNow = currentTopicAttemptCount(profileId, topicId);
  db.query(
    `INSERT INTO topic_workshops (profile_id, topic_id, completed_count, completed_at, dismissed_at, attempts_at_event)
     VALUES (?, ?, 1, ?, NULL, ?)
     ON CONFLICT(profile_id, topic_id) DO UPDATE SET
       completed_count = topic_workshops.completed_count + 1,
       completed_at = excluded.completed_at,
       attempts_at_event = excluded.attempts_at_event`,
  ).run(profileId, topicId, now, attemptsNow);

  // Completing a Workshop counts as having seen the primer and clears any reprimer flag.
  db.query(`INSERT OR IGNORE INTO topic_demos (profile_id, topic_id, seen_at) VALUES (?, ?, ?)`)
    .run(profileId, topicId, now);
  db.query(`UPDATE topic_mastery SET needs_reprimer = 0 WHERE profile_id = ? AND topic_id = ?`)
    .run(profileId, topicId);

  // Award real mastery credit for independent Workshop You Do solves!
  if (youDoResults && youDoResults.length > 0) {
    const topic = topicForProfile(profileId, topicId);
    const skill = topic?.legacySkill ?? "add_within_20";
    youDoResults.forEach((res, idx) => {
      const assistLevel = res.unaided ? 0 : 1;
      const probId = `ws_youdo_${topicId}_${now}_${idx}`;
      db.query(
        `INSERT INTO attempts (profile_id, problem_id, skill, topic_id, correct, solve_ms, difficulty, aided, assist_level, item_kind, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        profileId,
        probId,
        skill,
        topicId,
        res.correct ? 1 : 0,
        Math.round(res.solveMs ?? 4000),
        0.55,
        assistLevel > 0 ? 1 : 0,
        assistLevel,
        null,
        now + idx,
      );
      recordTopicMastery(profileId, topicId, res.correct, 0.55, assistLevel);
    });
  }

  // Gently ease difficulty on practicing topics only; never demote a mastered topic.
  db.query(
    `UPDATE topic_mastery
     SET last_difficulty = MIN(last_difficulty, 0.30), updated_at = ?
     WHERE profile_id = ? AND topic_id = ? AND state = 'practicing'`,
  ).run(now, profileId, topicId);

  const reward = { xpBerries: 2, captureOrbs: 1, partnerXp: 20 };

  // Persist the Workshop reward directly onto the Wildreach save so reloads keep it.
  try {
    const row = db.query(`SELECT state_json FROM monster_saves WHERE profile_id = ?`)
      .get(profileId) as { state_json: string } | null;
    if (row?.state_json) {
      const state = normalizeMonsterSave(JSON.parse(row.state_json), profileId);
      const lead = getPartyMonsters(state)[0] ?? state.monsters[0] ?? null;
      const monsters = state.monsters.map((m) =>
        lead && m.id === lead.id ? applyMonsterXp(m, reward.partnerXp).monster : m,
      );
      const updated = {
        ...state,
        xpBerries: state.xpBerries + reward.xpBerries,
        orbs: state.orbs + reward.captureOrbs,
        monsters,
        updatedAt: now,
      };
      db.query(`UPDATE monster_saves SET state_json = ?, updated_at = ? WHERE profile_id = ?`)
        .run(JSON.stringify(updated), now, profileId);
    }
  } catch { /* ignore if monster_saves row absent */ }

  return c.json(
    WorkshopCompleteResponseSchema.parse({
      ok: true,
      reward,
    }),
  );
});

app.post("/tutor/first", async (c) => {
  const { profileId } = StartRequestSchema.parse(await c.req.json());
  // Session start = the unified selector with no current topic: a due review
  // first (gentle re-entry), else the interleave rotation over the frontier.
  const picked = selectFor(profileId, null);
  if (!picked) {
    return c.json({ error: "No ready topics in this curriculum yet. Generate a subgraph first." }, 409);
  }
  const { topic, difficulty, mode } = picked;
  if (topic.gen.kind === "concept") {
    const allTopics = topicsForProfile(profileId);
    const frontier = frontierTopics(allTopics, effectiveMastered(allTopics, masteredTopicIds(profileId)));
    const warmList = [topic, ...frontier.filter((t) => t.id !== topic.id)];
    warmFrontierDiagrams(warmList, 3, TUTOR_CONFIG);
  }
  const problem = await serveProblemForProfile(profileId, topic, difficulty, recentPrompts.get(profileId), mode);
  notePrompt(profileId, problem.prompt);
  rememberServed(db, profileId, [problem]);
  return c.json({ ...problem, newTopic: needsDemo(profileId, topic.id) || undefined });
});

// Speculative pre-generation: both "if right" and "if wrong" follow-ups for the
// current problem. Spec names this /next-problems; /tutor/branches is kept as an alias.
async function nextProblems(c: Context) {
  const { profileId, current } = BranchesRequestSchema.parse(await c.req.json());
  let branches: { right: Problem; wrong: Problem };
  try {
    branches = await llmBranches(profileId, current);
  } catch (e) {
    console.warn("[tutor] LLM branches failed; local fallback:", (e as Error)?.message);
    branches = localBranches(profileId, current);
  }
  rememberServed(db, profileId, [branches.right, branches.wrong]);
  return c.json(branches);
}
app.post("/next-problems", nextProblems);
app.post("/tutor/branches", nextProblems);

app.post("/tutor/attempt", async (c) => {
  const body = await c.req.json();
  const { profileId, problemId, skill, correct, solveMs } = body;
  const now = Date.now();
  const difficulty = typeof body.difficulty === "number" ? body.difficulty : 0.5;
  const assistLevel =
    typeof body.assistLevel === "number" && Number.isInteger(body.assistLevel)
      ? Math.max(0, Math.min(3, body.assistLevel))
      : body.aided === true
        ? 2
        : 0;
  const parsedItemKind = ItemKindSchema.safeParse(body.itemKind);
  const itemKind = parsedItemKind.success ? parsedItemKind.data : null;
  const aidedFlag = body.aided === true || assistLevel > 0 ? 1 : 0;
  db.query(
    `INSERT INTO attempts (profile_id, problem_id, skill, topic_id, correct, solve_ms, difficulty, aided, assist_level, item_kind, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(profileId, problemId, skill, typeof body.topicId === "string" ? body.topicId : null,
    correct ? 1 : 0, Math.round(solveMs ?? 0), difficulty, aidedFlag, assistLevel, itemKind, now);
  recordMastery(profileId, skill, !!correct, difficulty);
  if (typeof body.topicId === "string") recordTopicMastery(profileId, body.topicId, !!correct, difficulty, assistLevel);

  // ---- Reward state update (one first-try answer) --------------------------
  const state = getProfileState(profileId);
  const day = playerDay(now);
  let gemsEarned = 0;
  let milestone: number | null = null;
  const shieldUsed = false;
  let allDailiesCrazyCoin = false;
  const questsCompleted: { key: string; label: string; reward: number }[] = [];
  // Today's correct-answer count, on HIS calendar day (PLAYER_TZ). Keyed by
  // problem id, so a re-posted attempt cannot inflate it — or re-fire the
  // record celebration.
  const daily = correct && typeof problemId === "string" && problemId
    ? recordDailySolve(db, profileId, problemId, now)
    : dailyProgress(db, profileId, day, false);

  if (correct) {
    state.streak += 1;
    state.best_streak = Math.max(state.best_streak, state.streak);
    const bonus = streakBonus(state.streak);
    gemsEarned = 1 + bonus;
    creditGems(state, gemsEarned);
    if (bonus > 0) milestone = state.streak;

    const q = advanceQuests(profileId, day, state, {
      firstTry: true,
      gemsEarned,
      solveMs: Math.round(solveMs ?? 0),
    });
    questsCompleted.push(...q.completed);
    allDailiesCrazyCoin = q.allDailiesCrazyCoin;
  } else {
    // A wrong FIRST try is learning data, not a punishable miss: he still has
    // retries. The streak/shield outcome happens at /reward/miss, which the
    // client calls only when the problem gives up and moves on.
    gemsEarned = 0;
  }
  saveProfileState(profileId, state);

  return c.json({
    ok: true,
    reward: {
      gemsEarned,
      totalGems: state.gems,
      lifetimeGems: state.lifetime_gems,
      streak: state.streak,
      bestStreak: state.best_streak,
      shields: state.shields,
      milestone,
      shieldUsed,
      questsCompleted,
      allDailiesCrazyCoin,
      daily,
    },
  });
});

// The problem gave up and moved on (3 tries exhausted) — THIS is the miss that
// counts: consume a shield if he has one, else the streak resets. bestStreak is
// untouched either way (it's his forever).
function applyMiss(profileId: string) {
  const state = getProfileState(profileId);
  let shieldUsed = false;
  let streakLost = 0;
  if (state.shields > 0) {
    state.shields -= 1;
    shieldUsed = true; // shield saved the streak — leave it unchanged
  } else {
    streakLost = state.streak;
    state.streak = 0;
    resetDailyStreakQuest(profileId, playerDay(Date.now()));
  }
  saveProfileState(profileId, state);
  return {
    ok: true,
    reward: {
      gemsEarned: 0, totalGems: state.gems, lifetimeGems: state.lifetime_gems, streak: state.streak, bestStreak: state.best_streak,
      shields: state.shields, milestone: null, shieldUsed, streakLost, questsCompleted: [],
    },
  };
}

app.post("/reward/miss", async (c) => {
  const { profileId } = await c.req.json();
  return c.json(applyMiss(profileId));
});

// A correct answer that wasn't his FIRST try: still earns a gem and counts toward
// the gem/solve quests, but NOT the streak (a streak needs a clean first-try win).
app.post("/reward/retry-solve", async (c) => {
  const { profileId, problemId } = await c.req.json();
  const state = getProfileState(profileId);
  const now = Date.now();
  const day = playerDay(now);
  // He got it right in the end, so it counts toward today's total — once. An
  // older client that doesn't send problemId simply isn't counted (a missing
  // count is recoverable; a double count would fake a record).
  const daily = typeof problemId === "string" && problemId
    ? recordDailySolve(db, profileId, problemId, now)
    : dailyProgress(db, profileId, day, false);
  creditGems(state, 1);
  const { completed: questsCompleted, allDailiesCrazyCoin } = advanceQuests(profileId, day, state, {
    firstTry: false,
    gemsEarned: 1,
  });
  saveProfileState(profileId, state);
  return c.json({
    ok: true,
    reward: {
      gemsEarned: 1, totalGems: state.gems, lifetimeGems: state.lifetime_gems, streak: state.streak, bestStreak: state.best_streak,
      shields: state.shields, milestone: null, shieldUsed: false, questsCompleted, allDailiesCrazyCoin,
      daily,
    },
  });
});

// Persisted per-profile reward state + today's quests (generated if missing).
app.get("/state", (c) => {
  const profileId = c.req.query("profileId") ?? "sam";
  const s = getProfileState(profileId);
  const daily = dailyRecordState(db, profileId, Date.now());
  return c.json({
    gems: s.gems,
    lifetimeGems: s.lifetime_gems,
    streak: s.streak,
    bestStreak: s.best_streak,
    shields: s.shields,
    quests: questView(getQuests(profileId, daily.day)),
    questResetAt: playerDayWindow(daily.day).end,
    weeklyQuest: questView([getWeeklyQuest(profileId, daily.day)])[0],
    daily,
  });
});

// The client has SHOWN a record celebration. Until this lands, /state keeps
// handing the event back — durable at-least-once delivery, so a dropped attempt
// response or a mid-party reload still gets its moment. The client de-dupes on
// the event id, which makes the visible result exactly-once in practice.
// Idempotent, and a no-op for an id that never existed.
app.post("/daily-record/ack", async (c) => {
  const { profileId, eventId } = DailyRecordAckSchema.parse(await c.req.json());
  acknowledgeRecordEvent(db, profileId, eventId, Date.now());
  return c.json({ ok: true });
});

// Redeem whole rewards. A stable request ID makes a lost response safe to retry.
for (const currency of ['crazy-coin', 'dime'] as const) app.post(`/shop/redeem-${currency}`, async (c) => {
  const body = z.object({ profileId: z.string().min(1).max(100), requestId: z.string().min(1).max(100).optional() }).safeParse(await c.req.json());
  if (!body.success) return c.json({ error: 'Invalid redemption request.' }, 400);
  const { profileId } = body.data, requestId = body.data.requestId ?? crypto.randomUUID();
  const result = db.transaction(() => {
    const receipt = db.query('SELECT currency, ok FROM parent_redemptions WHERE profile_id = ? AND request_id = ?')
      .get(profileId, requestId) as { currency: string; ok: number } | null;
    if (receipt && receipt.currency !== currency) return null;
    const state = getProfileState(profileId), field = currency === 'dime' ? 'dimes' : 'crazy_coins';
    const ok = receipt ? !!receipt.ok : state[field] > 0;
    if (!receipt) {
      if (ok) { state[field]--; saveProfileState(profileId, state); }
      db.query('INSERT INTO parent_redemptions VALUES (?, ?, ?, ?, ?)').run(profileId, requestId, currency, Number(ok), Date.now());
    }
    return { ok, ...(!ok ? { reason: currency === 'dime' ? 'no dimes' : 'no coins' } : {}),
      ...(currency === 'dime' ? { dimes: state.dimes } : { crazyCoins: state.crazy_coins }) };
  })();
  return result ? c.json(result) : c.json({ error: 'This request already redeemed a different reward.' }, 409);
});

// Topic-graph mastery view (parent / learner dashboard): per-topic state,
// unlock status, curriculum metadata, and per-subgraph progress counts.
app.get("/mastery", (c) => {
  const profileId = c.req.query("profileId") ?? "sam";
  const kidName = c.req.query("name") ?? "your child";
  const curriculumId = getProfileCurriculumId(db, profileId);
  const graphDetail = getGraphDetail(db, curriculumId);
  const profileTopics = topicsForProfile(profileId);
  const rows = new Map(topicMasteryRows(profileId).map((r) => [r.topic_id, r]));
  const skipCounts = new Map((db.query(
    `SELECT topic_id, COUNT(*) AS n FROM attempts
     WHERE profile_id = ? AND skipped = 1 AND topic_id IS NOT NULL GROUP BY topic_id`,
  ).all(profileId) as { topic_id: string; n: number }[]).map((r) => [r.topic_id, r.n]));
  const rawMastered = masteredTopicIds(profileId);
  const effMastered = effectiveMastered(profileTopics, rawMastered);
  const unlocked = new Set(unlockedTopics(profileTopics, effMastered).map((t) => t.id));
  const practicingIds = new Set(
    profileTopics
      .filter((t) => !effMastered.has(t.id) && (rows.get(t.id)?.attempts ?? 0) > 0)
      .map((t) => t.id),
  );
  const isCustomGraph = curriculumId !== MATH_CURRICULUM_ID;
  const topics = profileTopics.map((t) => {
    const r = rows.get(t.id);
    const isEffMastered = effMastered.has(t.id);
    const base = {
      id: t.id, name: t.name, kidLabel: t.kidLabel, domain: t.domain,
      subgraphId: t.subgraphId,
      prereqs: t.prereqs, unlocked: unlocked.has(t.id) || isEffMastered,
      attempts: r?.attempts ?? 0, correct: r?.correct ?? 0,
      state: isEffMastered ? "mastered" : (r?.state ?? "unstarted"),
      fluentMs: t.fluentMs,
      assessmentPrompt: t.assessmentPrompt.replaceAll("{{name}}", kidName),
      skips: skipCounts.get(t.id) ?? 0,
      reviewDueAt: r?.review_due_at ?? null,
      reviewIntervalDays: r?.review_interval_days ?? null,
    };
    if (!isCustomGraph) return base;
    const diag = getDiagramStatus(t.id);
    return {
      ...base,
      tier: t.tier,
      scaleLevel: t.scaleLevel,
      zoomParentId: t.zoomParentId,
      imageUrl: diag.imageUrl,
      thumbUrl: diag.thumbUrl,
      diagramKey: diag.diagramKey,
      diagramStatus: diag.status,
      hotspots: diag.hotspots,
      provenanceLabel: formatProvenanceLabel(t),
    };
  });
  const subgraphs = getSubgraphMasterySummaries(
    db,
    curriculumId,
    profileTopics,
    effMastered,
    practicingIds,
    unlocked,
  );
  return c.json({
    profileId,
    curriculumId,
    curriculumTitle: graphDetail?.title ?? "Wildreach Math",
    subgraphs,
    topics,
    crazyCoins: getProfileState(profileId).crazy_coins,
    dimes: getProfileState(profileId).dimes,
  });
});

// Chronological duration view for the parent Topic Timeline screen.
app.get("/mastery/timeline", (c) => {
  const profileId = c.req.query("profileId") ?? "sam";
  return c.json(topicTimelineState(db, profileId, Date.now(), PLAYER_TIME_ZONE, undefined, (id) => topicForProfile(profileId, id)));
});

// ---- Explain (the 🎓 button) ------------------------------------------------

/** True when the explanation states the answer as a standalone number token.
 *  Numbers FROM the prompt are fine; only the answer itself is forbidden. */
export function leaksAnswer(text: string, answer: number): boolean {
  return leaksNumericAnswer(text, answer);
}

/** Words a hint uses when it turns around mid-explanation ("well actually",
 *  "just kidding", "let's just..."). Heard aloud, a change of course leaves a
 *  six-year-old with two half-methods, so such a hint is never spoken. */
const COURSE_CHANGE = /\bwait[,.!]|\b(actually|hmm+|oops|just kidding|kidding|let me|let's just|lets just|or you could|another way|on second thought|never ?mind|hold on|scratch that|start over|i mean|correction|no,? no|well,)\b|(^|[.!?]\s+)instead\b/i;
export function changesCourse(text: string): boolean { return COURSE_CHANGE.test(text); }

const EXPLAIN_SYSTEM = `You are Professor Ares, the warm Frontier Institute field guide inside "Institute: The Wildreach", a creature catching nature adventure math game. You are coaching a young American Explorer over Field Comms who tapped "Hint" on ONE problem.
Reply with two fields. "solution" is the answer key for their grown up: the one strategy you chose, worked through with these exact numbers, every step and the final answer. "say" is what Professor Ares says aloud to the child, walking that same strategy. Rules for "say":
- Sound warm, steady, and encouraging like a field mentor on the trail. Never use dungeon, spell, wizard, or magic jargon.
- It must read like you knew the plan all along. Never search out loud, never change course (no "hmm", no "actually", no "wait", no "well", no "let's just", no "or you could", no "just kidding").
- Pick ONE strategy, the single most natural one for these exact numbers, and teach only that one. Never mention another way, a strategy you are NOT using, or why some other approach doesn't apply. Just teach the one that works.
- For adding several numbers: if two of them make exactly ten, start with that pair; otherwise just add the two biggest first and then the last one. Don't hunt for tens that aren't there.
- For a missing addend that crosses ten (like 6 + ? = 17): add a whole ten first, then adjust. Six plus ten is sixteen, and it just needs one more to reach seventeen. NEVER count up to ten and then add the two jumps together (4 then 7): that ends in a second hard sum and hurts more than it helps.
- For division (like 12 ÷ 3): teach SKIP COUNTING by the divisor. Count by threes up to twelve (three, six, nine, twelve) and count the jumps. Do NOT narrate dealing items out one at a time; that is slow and rambly.
- For a fraction of an amount (like 1/4 of 20): split into that many EQUAL parts, so divide by the bottom number; for 3/4, find one quarter first and then take three of them. For a leftover (like 23 ÷ 4): skip count by the divisor, stop before passing the number, then subtract to find what is left over.
- For halving a bigger number (like half of 158): split it into hundreds, tens, and ones (100, 50, 8), halve each part (50, 25, 4), then add them. Odd tens halve like money: half of 50 is 25, half of 30 is 15.
- At most 60 spoken words. Plain sentences a child can follow by ear. No emoji, no markdown, no lists.
- No dashes of any kind. Use a comma or start a new sentence: the voice engine mangles dashes and can even switch language on them.
- Walk the strategy with their actual numbers (make a ten, count on, count back, think in tens, skip count, count the shapes or dots on screen).
- Write any sequence of numbers as words ("five, ten, fifteen", never "5, 10, 15") so the voice engine reads it cleanly.
- For reading a clock, stop skip counting after two or three numbers so the child finishes counting to the minute hand themselves. For elapsed time, end by asking for the total minutes passed, not just the last hop.
- Money is ALWAYS American: dollars and cents, penny, nickel, dime, quarter. Never pounds, pence, or notes.
- NEVER say the final answer, and never spell it out in words either. Stop one step short.
- End with one small, encouraging leading question that points at the last step.`;

const EXPLAIN_SCHEMA = {
  type: "object",
  properties: { solution: { type: "string" }, say: { type: "string" } },
  required: ["solution", "say"],
  additionalProperties: false,
};

const explainCache = new Map<string, string>();

app.post("/tutor/explain", async (c) => {
  const { profileId, problem } = ExplainRequestSchema.parse(await c.req.json());
  const cached = explainCache.get(problem.id);
  if (cached) return c.json({ text: cached });
  const fallback = problem.hint ?? "Read it again slowly. What is it asking you to find?";
  const topic = problem.topicId ? topicForProfile(profileId, problem.topicId) : undefined;
  const ansDisplay = formatCorrectAnswer(problem);
  const userContent = [
    `The problem on screen: "${problem.prompt}" (read aloud as: "${problem.spoken}").`,
    describeVisual(problem.visual),
    describeInputChoices(problem.input),
    topic ? `It practices the topic "${topic.name}": ${topic.description}` : "",
    topic?.evidence.length ? `Mastery of this topic looks like: ${topic.evidence.join("; ")}` : "",
    `Explain how to work it out. Do NOT reveal that the answer is "${ansDisplay}", never say or spell out that answer.`,
  ].filter(Boolean).join("\n");
  try {
    let text = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const rawText = await generateTutorText({
        system: EXPLAIN_SYSTEM,
        user: userContent,
        maxTokens: 2000,
        schema: EXPLAIN_SCHEMA,
        thinking: "low",
      }, TUTOR_CONFIG);
      try { text = String(JSON.parse(rawText).say ?? "").trim(); } catch { text = ""; }
      if (text && !leaksProblemAnswer(text, problem) && !changesCourse(text)) break;
      if (text) console.warn(`[tutor] explain rejected (${changesCourse(text) ? "changes course" : "says the answer"}): ${text}`);
      text = ""; // leaked, turned around or empty → retry, then fall back
    }
    // Keep it speakable: TTS accepts ≤600 chars — trim overruns at a sentence end.
    if (text.length > 550) {
      const cut = text.slice(0, 550);
      text = cut.slice(0, Math.max(cut.lastIndexOf("."), cut.lastIndexOf("?"), cut.lastIndexOf("!")) + 1) || cut;
    }
    const out = text || fallback;
    explainCache.set(problem.id, out);
    if (explainCache.size > 50) explainCache.delete(explainCache.keys().next().value!);
    return c.json({ text: out });
  } catch (e) {
    console.warn("[tutor] explain failed; hint fallback:", (e as Error)?.message);
    explainCache.set(problem.id, fallback);
    return c.json({ text: fallback });
  }
});

// Short lines (praise/nudges) repeat thousands of times — cache their audio so
// they play instantly instead of re-synthesizing at ElevenLabs each time.
const ttsCache = new Map<string, ArrayBuffer>();
const TTS_CACHE_MAX_LEN = 90;   // only cache short, repeated lines
const TTS_CACHE_ENTRIES = 150;  // ~30-60KB each → a few MB tops

/** Listen back to a cached take and drop it if the voice did not say the line.
 *  Runs after the audio has already gone out, so it costs the child no wait: a
 *  garbled take plays once, then the cache entry goes and the next miss gets a
 *  fresh take. Without this, one bad take repeats for the life of the server. */
async function keepOnlyIfIntelligible(cacheKey: string, text: string, mp3: ArrayBuffer): Promise<void> {
  const heard = await transcribe(mp3.slice(0));
  if (heard === null) return; // no transcriber — keep the take, as before
  const score = speechSimilarity(text, heard);
  if (score >= GARBLE_FLOOR) return;
  if (ttsCache.get(cacheKey) === mp3) ttsCache.delete(cacheKey);
  console.warn(`[tts] garbled take dropped (${score.toFixed(2)}): sent "${text}" / heard "${heard}"`);
}

// ---- New-topic demonstration ------------------------------------------------

const DEMO_SYSTEM = `You are Professor Ares, the warm Frontier Institute field guide inside "Institute: The Wildreach", a creature catching nature adventure math game. A young American Explorer has just uncovered a BRAND NEW field skill they have never seen before. They are only WATCHING right now, nothing is being tested. Show them how this skill works, start to finish, using the example given. Rules:
- Think through it PRIVATELY first, then speak only the finished demonstration. Never search out loud or change course (no "hmm", no "actually", no "wait").
- At most 70 spoken words. Short plain sentences a child can follow by ear. No emoji, no markdown, no lists.
- No dashes of any kind. Use a comma or start a new sentence: the voice engine mangles dashes and can even switch language on them.
- Never use dungeon, wizard, spell, or magic jargon. Use warm frontier explorer framing instead (Field Guide, trail skill, Wildreach discovery).
- Pick ONE strategy and walk it all the way to the end. DO say the answer, because this is a demonstration, not a quiz.
- For a missing addend that crosses ten (like 6 + ? = 17): add a whole ten first, then adjust. Six plus ten is sixteen, and it just needs one more to reach seventeen. NEVER count up to ten and then add the two jumps together (4 then 7).
- For division (like 12 ÷ 3): teach SKIP COUNTING by the divisor. Count by threes up to twelve (three, six, nine, twelve) and count the jumps.
- For a fraction of an amount (like 1/4 of 20): split into that many EQUAL parts, so divide by the bottom number; for 3/4, find one quarter first and then take three of them. For a leftover (like 23 ÷ 4): skip count by the divisor, stop before passing the number, then subtract to find what is left over.
- For halving a bigger number (like half of 158): split it into hundreds, tens, and ones (100, 50, 8), halve each part (50, 25, 4), then add them. Odd tens halve like money: half of 50 is 25, half of 30 is 15.
- Sound excited about the discovery, never like a lecture: "New field discovery! Look what you uncovered in the Wildreach."
- Never ask them a question except the final invitation.
- Money is ALWAYS American: dollars and cents, penny, nickel, dime, quarter.
- Finish with "Now you try one!"`;

const CONCEPT_DEMO_SYSTEM = `You are Professor Ares, a clear, engaging science mentor inside "Institute: The Wildreach". An intelligent adult learner is encountering a BRAND NEW concept for the very first time and is hearing every specialized word for the first time. Teach them the core mental model from first principles using the worked example given. Rules:
- Start with an everyday real-world analogy (like butter vs olive oil, a shipping dock, or a rechargeable battery) BEFORE introducing technical terms.
- NEVER use ANY specialized term (like acyl chain, leaflet, allosteric, or kinase) without immediately translating it into plain English in parentheses right beside it.
- Keep it to 3 to 5 crisp sentences (at most 95 words total). No emoji, no markdown, no bullet lists.
- Never use em dashes or en dashes. Use commas, colons, or short sentences instead.
- Walk cleanly into the worked example and DO state the answer clearly, explaining WHY it works mechanistically.
- Finish with "Now you try one!"`;

const demoCache = new Map<string, string>();

// He met a topic he has never seen. Show one worked example BEFORE any graded
// question — the worked-example effect, and the thing his 🤔 usage was asking for.
app.post("/tutor/demo", async (c) => {
  const { profileId, topicId } = DemoRequestSchema.parse(await c.req.json());
  const topic = topicForProfile(profileId, topicId);
  if (!topic) return c.json({ error: "unknown topic" }, 404);
  const isConcept = topic.gen.kind === "concept";
  // Easiest end of the topic's range, and never costumed — a first look should
  // be as plain as possible.
  const example = isConcept
    ? await serveProblemForProfile(profileId, topic, 0.25)
    : problemForTopic(topic, 0.2);
  const ansDisplay = example.answerText ?? String(example.answer);
  const fallback = isConcept
    ? sanitizeNoDashes(`New concept unlocked: ${topic.name}. ${topic.description} For example, ${example.prompt} points to ${ansDisplay}. Now you try one!`)
    : `New field discovery! Here is how this trail skill works.${example.hint ? " " + example.hint : ""} So ${example.prompt} gives ${ansDisplay}. Now you try one!`;

  // Non-blocking Field Atlas plate lookup for concept topics (NEVER await cold image gen!).
  let diag = isConcept ? getDiagramStatus(topic.id) : null;
  if (isConcept && diag?.status === "missing") {
    diag = triggerTopicDiagram(topic, { cfg: TUTOR_CONFIG });
  }

  const buildDemoVisual = () => {
    if (!isConcept || !diag) return example.visual;
    const allTopics = topicsForProfile(profileId);
    const zoomTrail = buildZoomTrail(allTopics, topic);
    const attachedZoom = zoomTrail.length >= 2 || topic.scaleLevel ? zoomTrail : undefined;
    const provenanceLabel = formatProvenanceLabel(topic);
    const cardStatus =
      diag.status === "ready"
        ? ("ready" as const)
        : diag.status === "generating"
          ? ("generating" as const)
          : ("fallback" as const);
    const verifiedHotspots = diag.status === "ready" ? diag.hotspots : [];
    const baseCard =
      example.visual?.kind === "concept_card"
        ? example.visual
        : {
            kind: "concept_card" as const,
            badge: sanitizeNoDashes(topic.domain).slice(0, 50),
            title: sanitizeNoDashes(topic.name).slice(0, 110),
            facts: topic.keyConcepts?.[0]
              ? [{ label: "Core Idea", value: sanitizeNoDashes(topic.keyConcepts[0]).slice(0, 150) }]
              : undefined,
          };
    return {
      ...baseCard,
      imageUrl: diag.imageUrl ?? baseCard.imageUrl,
      thumbUrl: diag.thumbUrl ?? baseCard.thumbUrl,
      diagramKey: diag.diagramKey,
      topicId: topic.id,
      plateMode: diag.plateMode ?? "art_plate",
      diagramStatus: cardStatus,
      imageAlt: sanitizeNoDashes(`${topic.name} Field Atlas plate`).slice(0, 180),
      hotspots: hasVerifiedOcclusionHotspots(verifiedHotspots) ? verifiedHotspots : verifiedHotspots,
      occlusion: undefined,
      zoomTrail: attachedZoom,
      provenanceLabel,
    };
  };

  const reply = (script: string) => {
    // For math profiles, preserve legacy behavior (marks demo seen immediately).
    // For concept profiles, NEVER write topic_demos eagerly; client calls POST /tutor/demo/ack!
    if (!isConcept) {
      db.query(`INSERT OR IGNORE INTO topic_demos (profile_id, topic_id, seen_at) VALUES (?, ?, ?)`)
        .run(profileId, topicId, Date.now());
    }
    return c.json({
      kidLabel: topic.kidLabel, name: topic.name,
      example: {
        prompt: example.prompt,
        spoken: example.spoken,
        answer: example.answer,
        answerText: example.answerText,
        input: example.input,
        hint: example.hint,
        visual: buildDemoVisual(),
      },
      script,
    });
  };

  // Check persistent SQLite cache first for concept topics (<10ms, $0 across restarts).
  if (isConcept) {
    const dbCached = getCachedConceptDemo(db, topic.id);
    if (dbCached) return reply(dbCached.script);
  }
  const key = `${topicId}::${example.prompt}`;
  const cached = demoCache.get(key);
  if (cached) return reply(cached);

  try {
    const rawText = await generateTutorText({
      system: isConcept ? CONCEPT_DEMO_SYSTEM : DEMO_SYSTEM,
      user: [
        `New topic: "${topic.name}" (${topic.kidLabel}), ${topic.description}`,
        topic.keyConcepts?.length ? `Key ideas to introduce clearly: ${topic.keyConcepts.join("; ")}` : "",
        `Worked example to demonstrate: "${example.prompt}" (read aloud: "${example.spoken}"). The answer is ${ansDisplay}.`,
        describeVisual(example.visual),
        describeInputChoices(example.input),
        example.hint ? `A strategy that works: ${example.hint}` : "",
      ].filter(Boolean).join("\n"),
      maxTokens: 1400,
      thinking: "minimal",
    }, TUTOR_CONFIG);
    let text = isConcept ? sanitizeNoDashes(rawText.trim()) : rawText.trim();
    if (text.length > 550) {
      const cut = text.slice(0, 550);
      text = cut.slice(0, Math.max(cut.lastIndexOf("."), cut.lastIndexOf("!"), cut.lastIndexOf("?")) + 1) || cut;
    }
    const out = text || fallback;
    if (isConcept) {
      saveCachedConceptDemo(db, topic.id, { script: out, examplePrompt: example.prompt });
    }
    demoCache.set(key, out);
    if (demoCache.size > 60) demoCache.delete(demoCache.keys().next().value!);
    return reply(out);
  } catch (e) {
    console.warn("[tutor] demo failed; scripted fallback:", (e as Error)?.message);
    if (isConcept) {
      saveCachedConceptDemo(db, topic.id, { script: fallback, examplePrompt: example.prompt });
    }
    return reply(fallback);
  }
});

app.post("/tutor/demo/ack", async (c) => {
  const { profileId, topicId } = DemoAckRequestSchema.parse(await c.req.json());
  const now = Date.now();
  db.query(`INSERT OR IGNORE INTO topic_demos (profile_id, topic_id, seen_at) VALUES (?, ?, ?)`)
    .run(profileId, topicId, now);
  db.query(`UPDATE topic_mastery SET needs_reprimer = 0 WHERE profile_id = ? AND topic_id = ?`)
    .run(profileId, topicId);
  return c.json({ ok: true });
});

// ---- "I'm not sure yet" (the escape hatch) ---------------------------------

// He pressed 🤔. This is the most honest signal the tutor gets: he knows he
// doesn't know. It records as a not-correct attempt (so difficulty eases and the
// prereq step-down arms) but touches NO reward state — no streak loss, no shield
// burned, no gem earned. Being stuck must never be punished.
app.post("/tutor/skip", async (c) => {
  const body = await c.req.json();
  const { profileId, problemId, skill } = body;
  const topicId = typeof body.topicId === "string" ? body.topicId : null;
  const difficulty = typeof body.difficulty === "number" ? body.difficulty : 0.5;
  // Ignore a skip for a problem he already answered — one problem, one row.
  const seen = db.query(`SELECT 1 FROM attempts WHERE profile_id = ? AND problem_id = ?`)
    .get(profileId, problemId);
  if (seen) return c.json({ ok: true, duplicate: true });
  db.query(
    `INSERT INTO attempts (profile_id, problem_id, skill, topic_id, correct, solve_ms, difficulty, skipped, assist_level, created_at)
     VALUES (?, ?, ?, ?, 0, 0, ?, 1, 3, ?)`,
  ).run(profileId, problemId, skill, topicId, difficulty, Date.now());
  recordMastery(profileId, skill, false, difficulty);
  if (topicId) recordTopicMastery(profileId, topicId, false, difficulty, 3);
  return c.json({ ok: true });
});

const WALKTHROUGH_SYSTEM = `You are Professor Ares, the warm Frontier Institute field guide inside "Institute: The Wildreach", a creature catching nature adventure math game. A young American Explorer just pressed "I don't know", so this is a calm WORKED EXAMPLE over Field Comms, not a quiz. Rules:
- Think through the numbers PRIVATELY first, then speak only the finished walkthrough. Never search out loud, never change course (no "hmm", no "actually", no "wait").
- Never use dungeon, spell, wizard, or magic jargon.
- Pick ONE strategy and walk it all the way to the end using their actual numbers. DO say the final answer, because they need to see it done.
- For a missing addend that crosses ten (like 6 + ? = 17): add a whole ten first, then adjust. Six plus ten is sixteen, and it just needs one more to reach seventeen. NEVER count up to ten and then add the two jumps together (4 then 7).
- For division (like 12 ÷ 3): teach SKIP COUNTING by the divisor. Count by threes up to twelve (three, six, nine, twelve) and count the jumps.
- For a fraction of an amount (like 1/4 of 20): split into that many EQUAL parts, so divide by the bottom number; for 3/4, find one quarter first and then take three of them. For a leftover (like 23 ÷ 4): skip count by the divisor, stop before passing the number, then subtract to find what is left over.
- For halving a bigger number (like half of 158): split it into hundreds, tens, and ones (100, 50, 8), halve each part (50, 25, 4), then add them. Odd tens halve like money: half of 50 is 25, half of 30 is 15.
- At most 70 spoken words. Short plain sentences a child can follow by ear. No emoji, no markdown, no lists.
- No dashes of any kind. Use a comma or start a new sentence: the voice engine mangles dashes and can even switch language on them.
- NEVER label the problem or the topic as hard, tricky, tough, tangly, or confusing, and never say "these are hard" or "this one is a toughie". Open with a short warm line about asking for field backup: "No worries, let's check the Field Guide together.", "Good call checking in, watch this.", "Sure thing, Explorer, here is the trick.", "Easy once you see it, look." Vary it. Then go straight into the walkthrough.
- Be matter of fact and kind. Never say they are wrong, slow, or that it is too hard. Never ask a question.
- Money is ALWAYS American: dollars and cents, penny, nickel, dime, quarter.
- Finish by inviting the next try, e.g. "Now let's try one like it on the trail!"`;

const walkthroughCache = new Map<string, string>();

app.post("/tutor/walkthrough", async (c) => {
  const { profileId, problem } = ExplainRequestSchema.parse(await c.req.json());
  const cached = walkthroughCache.get(problem.id);
  if (cached) return c.json({ text: cached });
  const ansDisplay = problem.answerText ?? String(problem.answer);
  const fallback = `No worries, let's do it together. The answer is ${ansDisplay}.${problem.hint ? " " + problem.hint : ""} Now let's do one like it together!`;
  const topic = problem.topicId ? topicForProfile(profileId, problem.topicId) : undefined;
  const userContent = [
    `The problem on screen: "${problem.prompt}" (read aloud as: "${problem.spoken}").`,
    describeVisual(problem.visual),
    describeInputChoices(problem.input),
    topic ? `It practices the topic "${topic.name}": ${topic.description}` : "",
    `The answer is ${ansDisplay}. Show him how to get there, and say the answer.`,
  ].filter(Boolean).join("\n");
  try {
    const rawText = await generateTutorText({
      system: WALKTHROUGH_SYSTEM,
      user: userContent,
      maxTokens: 1400,
      thinking: "minimal",
    }, TUTOR_CONFIG);
    let text = rawText.trim();
    if (text.length > 550) {
      const cut = text.slice(0, 550);
      text = cut.slice(0, Math.max(cut.lastIndexOf("."), cut.lastIndexOf("!"), cut.lastIndexOf("?")) + 1) || cut;
    }
    const out = text || fallback;
    walkthroughCache.set(problem.id, out);
    if (walkthroughCache.size > 50) walkthroughCache.delete(walkthroughCache.keys().next().value!);
    return c.json({ text: out });
  } catch (e) {
    console.warn("[tutor] walkthrough failed; answer+hint fallback:", (e as Error)?.message);
    walkthroughCache.set(problem.id, fallback);
    return c.json({ text: fallback });
  }
});

app.post("/tts", async (c) => {
  const { text, speed } = TtsRequestSchema.parse(await c.req.json());
  const effectiveSpeed =
    typeof speed === "number" && Number.isFinite(speed)
      ? Math.max(0.75, Math.min(1.5, speed))
      : 0.88;
  const cacheKey = `${effectiveSpeed.toFixed(2)}::${text}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) return new Response(cached.slice(0), { headers: { "Content-Type": "audio/mpeg" } });
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return c.json({ error: "no tts key" }, 503);
  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE}/stream?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: {
        "xi-api-key": key,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      // ElevenLabs v4 Turbo API (eleven_v4_turbo): half credit cost + low latency, English pinned.
      // Note: eleven_v4_turbo uses stability, similarity_boost, and speed (legacy `style` is omitted).
      body: JSON.stringify({
        text: ttsText(text),
        model_id: ELEVEN_MODEL,
        language_code: "en",
        voice_settings: { stability: 0.5, similarity_boost: 0.78, speed: effectiveSpeed },
      }),
    },
  );
  if (!r.ok) return c.json({ error: `tts ${r.status}` }, 502);
  if (text.length <= TTS_CACHE_MAX_LEN) {
    const buf = await r.arrayBuffer();
    ttsCache.set(cacheKey, buf);
    if (ttsCache.size > TTS_CACHE_ENTRIES) ttsCache.delete(ttsCache.keys().next().value!);
    void keepOnlyIfIntelligible(cacheKey, text, buf); // after the response — a bad take never repeats
    return new Response(buf.slice(0), { headers: { "Content-Type": "audio/mpeg" } });
  }
  return new Response(r.body, { headers: { "Content-Type": "audio/mpeg" } });
});

console.log(`[institute] tutor server on :${PORT} (provider ${TUTOR_CONFIG.provider}, model ${TUTOR_MODEL})`);
export { suggestionWebsocket };
export default { port: PORT, fetch: app.fetch, websocket: suggestionWebsocket };
