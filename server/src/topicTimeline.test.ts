import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { TOPICS } from "@institute/shared";
import {
  ATTEMPT_CAP_MS,
  dayDiff,
  ensureTopicTimelineSchema,
  reconstructMasteredAt,
  topicTimelineState,
} from "./topicTimeline.ts";

function makeDb(): Database {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id TEXT NOT NULL,
      problem_id TEXT NOT NULL,
      skill TEXT NOT NULL,
      topic_id TEXT,
      correct INTEGER NOT NULL,
      solve_ms INTEGER NOT NULL,
      difficulty REAL NOT NULL DEFAULT 0.5,
      skipped INTEGER DEFAULT 0,
      aided INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE topic_mastery (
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
  ensureTopicTimelineSchema(db);
  return db;
}

// Helper: UTC ms for a midday timestamp in America/New_York on YYYY-MM-DD (17:00 UTC = 12:00/13:00 NY).
const nyNoon = (day: string, offsetSec = 0) => Date.parse(`${day}T17:00:00Z`) + offsetSec * 1000;

const TOPIC_A = TOPICS[0]!;
const TOPIC_B = TOPICS[1]!;
const TOPIC_C = TOPICS.find((t) => t.fluentMs === null && t.id !== TOPIC_A.id && t.id !== TOPIC_B.id)!;

describe("topicTimeline", () => {
  test("empty profile returns no topics and null rangeStart", () => {
    const db = makeDb();
    const res = topicTimelineState(db, "brand-new", nyNoon("2026-09-15"), "America/New_York");
    expect(res.topics).toEqual([]);
    expect(res.rangeStart).toBeNull();
    expect(res.rangeEnd).toBe("2026-09-15");
    expect(res.today).toBe("2026-09-15");
    expect(res.attemptCapMs).toBe(ATTEMPT_CAP_MS);
  });

  test("practicing topic computes calendar span, idle days, active days, idle-tab capping, and skips", () => {
    const db = makeDb();
    const insAttempt = db.query(
      `INSERT INTO attempts (profile_id, problem_id, skill, topic_id, correct, solve_ms, difficulty, skipped, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0.5, ?, ?)`,
    );
    // Day 1: 2026-09-01 (two solves, one idle tab of 7 hours)
    insAttempt.run("sam", "p1", TOPIC_A.legacySkill, TOPIC_A.id, 1, 10_000, 0, nyNoon("2026-09-01", 0));
    insAttempt.run("sam", "p2", TOPIC_A.legacySkill, TOPIC_A.id, 1, 25_000_000, 0, nyNoon("2026-09-01", 60));
    // Day 2: 2026-09-05 (one skip, one correct)
    insAttempt.run("sam", "p3", TOPIC_A.legacySkill, TOPIC_A.id, 0, 0, 1, nyNoon("2026-09-05", 0));
    insAttempt.run("sam", "p4", TOPIC_A.legacySkill, TOPIC_A.id, 1, 20_000, 0, nyNoon("2026-09-05", 30));

    db.query(
      `INSERT INTO topic_mastery (profile_id, topic_id, attempts, correct, last_difficulty, state, updated_at)
       VALUES (?, ?, 4, 3, 0.5, 'practicing', ?)`,
    ).run("sam", TOPIC_A.id, nyNoon("2026-09-05", 30));

    const res = topicTimelineState(db, "sam", nyNoon("2026-09-10"), "America/New_York");
    expect(res.topics).toHaveLength(1);
    const t = res.topics[0]!;
    expect(t.state).toBe("practicing");
    expect(t.startedDay).toBe("2026-09-01");
    expect(t.lastAttemptDay).toBe("2026-09-05");
    expect(t.masteredDay).toBeNull();
    expect(t.spanDays).toBe(10); // Sep 1 .. Sep 10 inclusive
    expect(t.idleDays).toBe(5);  // Sep 5 -> Sep 10
    expect(t.activeDays).toBe(2);
    expect(t.skips).toBe(1);
    expect(t.cappedAttempts).toBe(1);
    // 10_000 + 180_000 (capped) + 0 (skip) + 20_000 = 210_000
    expect(t.activePracticeMs).toBe(210_000);
    // Valid correct solves (capped): [10_000, 20_000, 180_000] -> median 20_000
    expect(t.medianSolveMs).toBe(20_000);
    expect(t.days.map((d) => [d.day, d.attempts, d.correct, d.skips, d.review])).toEqual([
      ["2026-09-01", 2, 2, 0, false],
      ["2026-09-05", 2, 1, 1, false],
    ]);
  });

  test("mastered topic freezes span at masteredDay and flags post-mastery review days", () => {
    const db = makeDb();
    const insAttempt = db.query(
      `INSERT INTO attempts (profile_id, problem_id, skill, topic_id, correct, solve_ms, difficulty, skipped, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0.6, 0, ?)`,
    );
    // Started Sep 1, mastered Sep 3, spaced review on Sep 12
    for (let i = 0; i < 4; i++) insAttempt.run("sam", `a${i}`, TOPIC_C.legacySkill, TOPIC_C.id, 1, 4_000, nyNoon("2026-09-01", i * 10));
    for (let i = 0; i < 4; i++) insAttempt.run("sam", `b${i}`, TOPIC_C.legacySkill, TOPIC_C.id, 1, 5_000, nyNoon("2026-09-03", i * 10));
    insAttempt.run("sam", "rev1", TOPIC_C.legacySkill, TOPIC_C.id, 1, 3_000, nyNoon("2026-09-12", 0));

    db.query(
      `INSERT INTO topic_mastery (profile_id, topic_id, attempts, correct, last_difficulty, state, mastered_at, updated_at)
       VALUES (?, ?, 9, 9, 0.6, 'mastered', ?, ?)`,
    ).run("sam", TOPIC_C.id, nyNoon("2026-09-03", 30), nyNoon("2026-09-12", 0));

    const res = topicTimelineState(db, "sam", nyNoon("2026-09-20"), "America/New_York");
    const t = res.topics[0]!;
    expect(t.state).toBe("mastered");
    expect(t.startedDay).toBe("2026-09-01");
    expect(t.masteredDay).toBe("2026-09-03");
    expect(t.spanDays).toBe(3); // Sep 1..Sep 3 inclusive, NOT Sep 20
    expect(t.activeDays).toBe(2); // Sep 1 & Sep 3 (excludes Sep 12 review)
    expect(t.days.map((d) => [d.day, d.review])).toEqual([
      ["2026-09-01", false],
      ["2026-09-03", false],
      ["2026-09-12", true],
    ]);
  });

  test("ensureTopicTimelineSchema backfills mastered_at from chronological attempt replay", () => {
    const db = new Database(":memory:");
    db.exec(`
      CREATE TABLE attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        profile_id TEXT NOT NULL,
        problem_id TEXT NOT NULL,
        skill TEXT NOT NULL,
        topic_id TEXT,
        correct INTEGER NOT NULL,
        solve_ms INTEGER NOT NULL,
        difficulty REAL NOT NULL DEFAULT 0.5,
        skipped INTEGER DEFAULT 0,
        aided INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE topic_mastery (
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
    const ins = db.query(
      `INSERT INTO attempts (profile_id, problem_id, skill, topic_id, correct, solve_ms, difficulty, created_at)
       VALUES ('sam', ?, ?, ?, 1, 3000, 0.7, ?)`,
    );
    // 8th correct attempt on Sep 4 earns mastery; 9th attempt on Sep 14 is a later review.
    for (let i = 0; i < 4; i++) ins.run(`m${i}`, TOPIC_C.legacySkill, TOPIC_C.id, nyNoon("2026-09-01", i * 10));
    const eighthTs = nyNoon("2026-09-04", 30);
    for (let i = 0; i < 4; i++) ins.run(`m${4 + i}`, TOPIC_C.legacySkill, TOPIC_C.id, nyNoon("2026-09-04", i * 10));
    ins.run("m8", TOPIC_C.legacySkill, TOPIC_C.id, nyNoon("2026-09-14", 0));

    db.query(
      `INSERT INTO topic_mastery (profile_id, topic_id, attempts, correct, last_difficulty, state, updated_at)
       VALUES ('sam', ?, 9, 9, 0.7, 'mastered', ?)`,
    ).run(TOPIC_C.id, nyNoon("2026-09-14", 0));

    ensureTopicTimelineSchema(db);
    const row = db.query(`SELECT mastered_at FROM topic_mastery WHERE profile_id = 'sam' AND topic_id = ?`).get(TOPIC_C.id) as { mastered_at: number };
    expect(row.mastered_at).toBe(eighthTs);
  });

  test("respects player timezone at late-night UTC boundary", () => {
    const db = makeDb();
    // 2026-09-10 02:30 UTC is 2026-09-09 22:30 in America/New_York (EDT = UTC-4).
    const lateEveningNy = Date.parse("2026-09-10T02:30:00Z");
    db.query(
      `INSERT INTO attempts (profile_id, problem_id, skill, topic_id, correct, solve_ms, difficulty, created_at)
       VALUES ('sam', 'tz1', ?, ?, 1, 4000, 0.5, ?)`,
    ).run(TOPIC_A.legacySkill, TOPIC_A.id, lateEveningNy);
    db.query(
      `INSERT INTO topic_mastery (profile_id, topic_id, attempts, correct, last_difficulty, state, updated_at)
       VALUES ('sam', ?, 1, 1, 0.5, 'practicing', ?)`,
    ).run(TOPIC_A.id, lateEveningNy);

    const res = topicTimelineState(db, "sam", lateEveningNy, "America/New_York");
    expect(res.today).toBe("2026-09-09");
    expect(res.topics[0]!.startedDay).toBe("2026-09-09");
    expect(res.topics[0]!.spanDays).toBe(1);
    expect(dayDiff("2026-09-09", "2026-09-10")).toBe(1);
  });

  test("flags incomplete history for legacy grants with more mastery attempts than logged rows", () => {
    const db = makeDb();
    db.query(
      `INSERT INTO topic_mastery (profile_id, topic_id, attempts, correct, last_difficulty, state, mastered_at, updated_at)
       VALUES ('sam', ?, 8, 8, 0.5, 'mastered', ?, ?)`,
    ).run(TOPIC_B.id, nyNoon("2026-08-01"), nyNoon("2026-08-01"));

    const res = topicTimelineState(db, "sam", nyNoon("2026-09-10"), "America/New_York");
    expect(res.topics).toHaveLength(1);
    expect(res.topics[0]!.incompleteHistory).toBe(true);
    expect(res.topics[0]!.activeDays).toBe(0);
    expect(res.topics[0]!.spanDays).toBe(1);
  });

  test("reconstructMasteredAt returns null if attempts never reached mastery", () => {
    const res = reconstructMasteredAt(
      TOPIC_C,
      [
        { correct: 1, solve_ms: 4000, difficulty: 0.5, aided: 0, created_at: 1000 },
        { correct: 0, solve_ms: 5000, difficulty: 0.5, aided: 0, created_at: 2000 },
      ],
      0,
      0,
    );
    expect(res).toBeNull();
  });
});
