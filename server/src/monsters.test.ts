import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import {
  applyMonsterAction,
  createMonsterProfile,
  ensureMonsterSchema,
  getMonsterState,
  listMonsterProfiles,
} from "./monsters";

function makeTestDb(): Database {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id TEXT NOT NULL,
      problem_id TEXT NOT NULL,
      skill TEXT NOT NULL,
      correct INTEGER NOT NULL,
      solve_ms INTEGER NOT NULL,
      difficulty REAL NOT NULL DEFAULT 0.5,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE profile_state (profile_id TEXT PRIMARY KEY);
    CREATE TABLE topic_mastery (
      profile_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      correct INTEGER NOT NULL DEFAULT 0,
      last_difficulty REAL NOT NULL DEFAULT 0.4,
      state TEXT NOT NULL DEFAULT 'practicing',
      updated_at INTEGER NOT NULL,
      mastery_difficulty REAL,
      PRIMARY KEY (profile_id, topic_id)
    );
    CREATE TABLE topic_demos (
      profile_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      seen_at INTEGER NOT NULL,
      PRIMARY KEY (profile_id, topic_id)
    );
  `);
  ensureMonsterSchema(db);
  return db;
}

describe("server monsters persistence & multi-kid profiles", () => {
  test("surfaces existing legacy profile without modifying its mastery", () => {
    const db = makeTestDb();
    db.query(
      `INSERT INTO attempts (profile_id, problem_id, skill, correct, solve_ms, created_at)
       VALUES ('son-existing', 'p1', 'add_within_20', 1, 2000, 1000)`,
    ).run();

    const profiles = listMonsterProfiles(db);
    expect(profiles.some((p) => p.profileId === "son-existing")).toBe(true);

    // Creating a separate daughter profile seeds only her own profile_id
    const daughter = createMonsterProfile(db, {
      name: "Luna",
      cloakColor: "plum",
      gradeBand: "k1",
    });
    expect(daughter.profile.profileId).toBe("luna");
    const seededRows = db
      .query(`SELECT COUNT(*) AS c FROM topic_mastery WHERE profile_id = ?`)
      .get(daughter.profile.profileId) as { c: number };
    expect(seededRows.c).toBe(0);

    // Creating an older g23 profile seeds K-1 mastery for THAT profile only
    const older = createMonsterProfile(db, {
      name: "Max",
      cloakColor: "cobalt",
      gradeBand: "g23",
    });
    const olderSeeded = db
      .query(`SELECT COUNT(*) AS c FROM topic_mastery WHERE profile_id = ?`)
      .get(older.profile.profileId) as { c: number };
    expect(olderSeeded.c).toBeGreaterThan(0);

    const legacyTopics = db
      .query(`SELECT COUNT(*) AS c FROM topic_mastery WHERE profile_id = 'son-existing'`)
      .get() as { c: number };
    expect(legacyTopics.c).toBe(0);
  });

  test("starter pick, catch, nickname, party swap, chest, and campfire heal persist", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "Sam",
      cloakColor: "amber",
      gradeBand: "k1",
    });

    const picked = applyMonsterAction(db, {
      type: "pick_starter",
      profileId: profile.profileId,
      speciesId: "twigkin",
      nickname: "Branchy",
    });
    expect(picked.state.starterChosen).toBe(true);
    expect(picked.state.monsters.length).toBe(1);
    expect(picked.state.monsters[0].nickname).toBe("Branchy");

    const caught = applyMonsterAction(db, {
      type: "catch",
      profileId: profile.profileId,
      speciesId: "voltkit",
      level: 2,
      nickname: "Sparky",
    });
    expect(caught.state.monsters.length).toBe(2);
    expect(caught.state.orbs).toBe(9);
    const voltId = caught.state.monsters[1].id;

    // Rename and set as lead
    applyMonsterAction(db, {
      type: "nickname",
      profileId: profile.profileId,
      monsterId: voltId,
      nickname: "Zappy",
    });
    const leadSwapped = applyMonsterAction(db, {
      type: "set_lead",
      profileId: profile.profileId,
      monsterId: voltId,
    });
    const zappy = leadSwapped.state.monsters.find((m) => m.id === voltId)!;
    expect(zappy.nickname).toBe("Zappy");
    expect(zappy.partySlot).toBe(0);

    // Damage and heal at campfire
    applyMonsterAction(db, {
      type: "sync_hp",
      profileId: profile.profileId,
      partyHp: { [voltId]: 5 },
      orbsDelta: -8,
    });
    const healed = applyMonsterAction(db, {
      type: "heal_campfire",
      profileId: profile.profileId,
    });
    expect(healed.state.monsters.find((m) => m.id === voltId)!.hp).toBe(zappy.maxHp);
    expect(healed.state.orbs).toBeGreaterThanOrEqual(6);

    // Chest open is idempotent
    const c1 = applyMonsterAction(db, {
      type: "open_chest",
      profileId: profile.profileId,
      chestId: "meadow-1",
      orbReward: 3,
      berryReward: 1,
    });
    const orbsAfterFirst = c1.state.orbs;
    const c2 = applyMonsterAction(db, {
      type: "open_chest",
      profileId: profile.profileId,
      chestId: "meadow-1",
      orbReward: 3,
      berryReward: 1,
    });
    expect(c2.state.orbs).toBe(orbsAfterFirst);
    expect(getMonsterState(db, profile.profileId).chestsOpened).toEqual(["meadow-1"]);
  });
});
