// server/src/topicTimeline.ts — "how long has he been on each topic?"
//
// Builds a parent-facing chronological duration view for every started topic:
//   - Calendar span (inclusive player-timezone days: started → today while
//     practicing, or started → mastered once mastered)
//   - Active practice days (distinct days with logged attempts) and post-mastery
//     spaced-review days
//   - Estimated active practice time (sum of solve_ms with a per-attempt cap so
//     an idle open browser tab never turns a 10-problem topic into 7 hours)
import type { Database } from "bun:sqlite";
import {
  topicById,
  type Topic,
  type TopicTimeline,
  type TopicTimelineDay,
  type TopicTimelineEntry,
} from "@institute/shared";
import { median, topicState } from "./mastery.ts";
import { PLAYER_TIME_ZONE, playerDay } from "./dailyRecord.ts";
import { UNAIDED_FROM } from "./visuals.ts";

/** Cap each problem's solve time at 3 minutes so a forgotten open tab cannot
 *  distort active practice totals while genuine hard thinking stays intact. */
export const ATTEMPT_CAP_MS = 180_000;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole civil days between two YYYY-MM-DD dates (positive when end > start). */
export function dayDiff(startDay: string, endDay: string): number {
  const [sy, sm, sd] = startDay.split("-").map(Number);
  const [ey, em, ed] = endDay.split("-").map(Number);
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / MS_PER_DAY);
}

type AttemptRow = {
  topic_id: string;
  correct: number;
  solve_ms: number;
  difficulty: number;
  skipped: number;
  aided: number;
  created_at: number;
};

type MasteryRow = {
  profile_id: string;
  topic_id: string;
  attempts: number;
  correct: number;
  state: string;
  updated_at: number;
  mastered_at: number | null;
};

/** Replay a topic's chronological attempt stream through `topicState` to find
 *  when the current mastery spell began. Used for one-shot backfill of mastered
 *  rows that predate the `mastered_at` column. */
export function reconstructMasteredAt(
  topic: Topic,
  attempts: readonly Pick<AttemptRow, "correct" | "solve_ms" | "difficulty" | "aided" | "created_at">[],
  priorAttempts: number,
  priorCorrect: number,
): number | null {
  const aided = topic.gen.kind === "table";
  const minDiff = aided ? UNAIDED_FROM : 0;
  let totalAttempts = Math.max(0, priorAttempts);
  let totalCorrect = Math.max(0, priorCorrect);
  const recentResults: boolean[] = [];
  const recentSolveMs: number[] = [];

  let wasMastered = totalAttempts >= 8 && totalCorrect / totalAttempts >= 0.85 && topic.fluentMs === null;
  let masteredAt: number | null = null;

  for (const a of attempts) {
    totalAttempts += 1;
    const ok = !!a.correct;
    if (ok) totalCorrect += 1;
    recentResults.push(ok);
    if (recentResults.length > 12) recentResults.shift();
    if (ok && a.difficulty >= minDiff && (!aided || a.aided <= 0)) {
      recentSolveMs.push(a.solve_ms);
      if (recentSolveMs.length > 8) recentSolveMs.shift();
    }
    const next = topicState({
      lifetimeAttempts: totalAttempts,
      recentResults,
      lifetimeRatio: totalCorrect / totalAttempts,
      recentSolveMs,
      fluentMs: topic.fluentMs,
      minFluentSolves: aided ? 4 : undefined,
    });
    if (next === "mastered" && !wasMastered) {
      masteredAt = a.created_at;
    } else if (next !== "mastered") {
      masteredAt = null;
    }
    wasMastered = next === "mastered";
  }

  return masteredAt;
}

/** Add `topic_mastery.mastered_at` if missing and backfill existing mastered
 *  rows from attempt history. Safe to call on every server boot. */
export function ensureTopicTimelineSchema(db: Database): void {
  try {
    db.exec(`ALTER TABLE topic_mastery ADD COLUMN mastered_at INTEGER`);
  } catch {
    /* column exists */
  }
  const missing = db.query(
    `SELECT profile_id, topic_id, attempts, correct, state, updated_at, mastered_at
     FROM topic_mastery
     WHERE state = 'mastered' AND mastered_at IS NULL`,
  ).all() as MasteryRow[];
  if (!missing.length) return;

  const fetchAttempts = db.query(
    `SELECT topic_id, correct, solve_ms, difficulty, COALESCE(skipped, 0) AS skipped,
            COALESCE(aided, 0) AS aided, created_at
     FROM attempts
     WHERE profile_id = ? AND topic_id = ?
     ORDER BY created_at ASC, id ASC`,
  );
  const writeMasteredAt = db.query(
    `UPDATE topic_mastery SET mastered_at = ? WHERE profile_id = ? AND topic_id = ? AND mastered_at IS NULL`,
  );

  db.transaction(() => {
    for (const row of missing) {
      const topic = topicById(row.topic_id);
      const logged = fetchAttempts.all(row.profile_id, row.topic_id) as AttemptRow[];
      const priorAttempts = Math.max(0, row.attempts - logged.length);
      const loggedCorrect = logged.reduce((sum, a) => sum + (a.correct ? 1 : 0), 0);
      const priorCorrect = Math.max(0, row.correct - loggedCorrect);
      const inferred = topic ? reconstructMasteredAt(topic, logged, priorAttempts, priorCorrect) : null;
      const fallback = logged[0]?.created_at ?? row.updated_at;
      writeMasteredAt.run(inferred ?? fallback, row.profile_id, row.topic_id);
    }
  })();
}

/** Build the chronological duration view for every started topic of a profile. */
export function topicTimelineState(
  db: Database,
  profileId: string,
  now: number = Date.now(),
  timeZone: string = PLAYER_TIME_ZONE,
  attemptCapMs: number = ATTEMPT_CAP_MS,
  topicLookup: (id: string) => Topic | undefined = topicById,
): TopicTimeline {
  const today = playerDay(now, timeZone);
  const masteryRows = db.query(
    `SELECT profile_id, topic_id, attempts, correct, state, updated_at, mastered_at
     FROM topic_mastery
     WHERE profile_id = ?`,
  ).all(profileId) as MasteryRow[];

  const attemptRows = db.query(
    `SELECT topic_id, correct, solve_ms, difficulty, COALESCE(skipped, 0) AS skipped,
            COALESCE(aided, 0) AS aided, created_at
     FROM attempts
     WHERE profile_id = ? AND topic_id IS NOT NULL
     ORDER BY created_at ASC, id ASC`,
  ).all(profileId) as AttemptRow[];

  const attemptsByTopic = new Map<string, AttemptRow[]>();
  for (const row of attemptRows) {
    let list = attemptsByTopic.get(row.topic_id);
    if (!list) {
      list = [];
      attemptsByTopic.set(row.topic_id, list);
    }
    list.push(row);
  }

  const masteryByTopic = new Map(masteryRows.map((r) => [r.topic_id, r]));
  const topicIds = new Set<string>([...masteryByTopic.keys(), ...attemptsByTopic.keys()]);

  const entries: TopicTimelineEntry[] = [];
  let rangeStart: string | null = null;
  let rangeEnd = today;

  for (const topicId of topicIds) {
    const topic = topicLookup(topicId);
    if (!topic) continue;
    const mastery = masteryByTopic.get(topicId);
    const logged = attemptsByTopic.get(topicId) ?? [];
    if (!mastery && logged.length === 0) continue;

    const state: "practicing" | "mastered" = mastery?.state === "mastered" ? "mastered" : "practicing";
    const startedAt = logged[0]?.created_at ?? mastery!.updated_at;
    const lastAttemptAt = logged.at(-1)?.created_at ?? mastery!.updated_at;
    const startedDay = playerDay(startedAt, timeZone);
    const lastAttemptDay = playerDay(lastAttemptAt, timeZone);

    let masteredAt: number | null = null;
    let masteredDay: string | null = null;
    if (state === "mastered") {
      masteredAt = mastery?.mastered_at ?? mastery?.updated_at ?? lastAttemptAt;
      if (masteredAt < startedAt) masteredAt = startedAt;
      masteredDay = playerDay(masteredAt, timeZone);
    }

    const dayBuckets = new Map<string, TopicTimelineDay>();
    let activePracticeMs = 0;
    let cappedAttempts = 0;
    let loggedCorrect = 0;
    let skips = 0;
    const validCorrectSolveMs: number[] = [];

    for (const a of logged) {
      const day = playerDay(a.created_at, timeZone);
      const isSkip = !!a.skipped;
      const rawMs = Math.max(0, a.solve_ms);
      const cappedMs = isSkip ? 0 : Math.min(rawMs, attemptCapMs);
      if (!isSkip && rawMs > attemptCapMs) cappedAttempts += 1;
      if (isSkip) skips += 1;
      if (a.correct) loggedCorrect += 1;
      activePracticeMs += cappedMs;
      if (a.correct && !isSkip && cappedMs > 0) validCorrectSolveMs.push(cappedMs);

      let bucket = dayBuckets.get(day);
      if (!bucket) {
        bucket = {
          day,
          attempts: 0,
          correct: 0,
          skips: 0,
          practiceMs: 0,
          review: masteredDay !== null && day > masteredDay,
        };
        dayBuckets.set(day, bucket);
      }
      bucket.attempts += 1;
      if (a.correct) bucket.correct += 1;
      if (isSkip) bucket.skips += 1;
      bucket.practiceMs += cappedMs;
    }

    const days = [...dayBuckets.values()].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    const endDay = state === "mastered" && masteredDay ? masteredDay : today;
    const spanDays = Math.max(1, dayDiff(startedDay, endDay) + 1);
    const idleDays = Math.max(0, dayDiff(lastAttemptDay, today));
    const activeDays = days.filter((d) => !d.review).length;
    const totalAttempts = Math.max(mastery?.attempts ?? 0, logged.length);
    const totalCorrect = Math.max(mastery?.correct ?? 0, loggedCorrect);
    const incompleteHistory = (mastery?.attempts ?? 0) > logged.length;
    const medianSolveMs = validCorrectSolveMs.length ? Math.round(median(validCorrectSolveMs)) : null;

    if (rangeStart === null || startedDay < rangeStart) rangeStart = startedDay;
    if (lastAttemptDay > rangeEnd) rangeEnd = lastAttemptDay;
    if (masteredDay && masteredDay > rangeEnd) rangeEnd = masteredDay;

    entries.push({
      id: topic.id,
      name: topic.name,
      kidLabel: topic.kidLabel,
      domain: topic.domain,
      state,
      attempts: totalAttempts,
      correct: totalCorrect,
      skips,
      startedAt,
      startedDay,
      lastAttemptAt,
      lastAttemptDay,
      masteredAt,
      masteredDay,
      spanDays,
      idleDays,
      activeDays,
      activePracticeMs,
      cappedAttempts,
      medianSolveMs,
      days,
      incompleteHistory,
    });
  }

  // Default order: practicing longest-span first, then mastered longest-span first.
  entries.sort((a, b) => {
    if (a.state !== b.state) return a.state === "practicing" ? -1 : 1;
    if (b.spanDays !== a.spanDays) return b.spanDays - a.spanDays;
    if (b.activePracticeMs !== a.activePracticeMs) return b.activePracticeMs - a.activePracticeMs;
    return a.startedAt - b.startedAt;
  });

  return {
    profileId,
    timeZone,
    today,
    attemptCapMs,
    rangeStart,
    rangeEnd,
    topics: entries,
  };
}
