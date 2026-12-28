import { MAX_PARTY_SIZE, battleXpReward, getMonsterMoves, getPartyMonsters } from "@institute/shared";
import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import {
  ActionSchema,
  applyMonsterAction,
  createMonsterProfile,
  createMonsterRoutes,
  deleteMonsterProfile,
  ensureMonsterSchema,
  getMonsterState,
  listDeletedMonsterProfiles,
  listMonsterProfiles,
  purgeExpiredDeletedProfiles,
  restoreMonsterProfile,
  type BattleXpAwardEntry,
} from "./monsters";
import { PROFILE_SOFT_DELETE_RETENTION_MS } from "@institute/shared";

test("field position survives actions but cannot rewind travel, blackout or another explorer", async () => {
  const db = makeTestDb();
  const routes = createMonsterRoutes(db);
  const make = (name: string) => createMonsterProfile(db, { name, cloakColor: "sage", gradeBand: "g23" }).profile.profileId;
  const profileId = make("Scout"), other = make("Ranger");
  const position = { zoneId: "r1_sunmeadow", x: 6.375, z: 76.25, yaw: 1.25, camYaw: -1.25, seq: 2 } as const;
  const post = async (changes = {}, visit = 0, id = profileId) => (await routes.request("/position", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ profileId: id, visit, position: { ...position, ...changes } }),
  })).status;
  const read = () => getMonsterState(db, profileId);
  const act = (a: object) => applyMonsterAction(db, ActionSchema.parse({ profileId, ...a })).state;
  expect(await post()).toBe(409);
  const initial = act({ type: "pick_starter", speciesId: "emberfox" });
  expect(await post({ x: 999 })).toBe(400);
  expect(await post({ z: null })).toBe(400);
  expect(await post({ zoneId: "r3_canopy" })).toBe(409);
  expect(await post({ coins: 99999 })).toBe(200);
  expect(read()).toEqual({ ...initial, position });
  expect(getMonsterState(db, other).position).toBeUndefined();
  act({ type: "set_flag", flagId: "a_story_beat" });
  expect(await post({ x: 0, seq: 1 })).toBe(409);
  expect(read().position).toEqual(position);
  expect(read().storyFlags).toContain("a_story_beat");
  for (const zoneId of ["r2_driftglass", "r3_canopy", "r4_cindersteppe", "r5_frostspire", "c1_starfall_citadel", "r1_sunmeadow"] as const) {
    const next = act({ type: "set_zone", zoneId });
    expect(read().position).toBeUndefined();
    expect(await post({ zoneId }, next.positionVisit)).toBe(200);
    expect(read().position).toEqual({ ...position, zoneId });
  }
  expect(await post({ seq: 99 })).toBe(409);
  expect(act({ type: "heal_campfire" }).position).toEqual(position);
  const prior = read().positionVisit;
  expect(act({ type: "heal_campfire", blackout: true }).position).toBeUndefined();
  expect(await post({ seq: 100 }, prior)).toBe(409);
  expect(await post({}, 0, "never_created")).toBe(409);
  expect(listMonsterProfiles(db)).toHaveLength(2);
  db.close();
});

test("guarded chests award nothing before victory and pay only once after", () => {
  const db = makeTestDb();
  const { profile: { profileId } } = createMonsterProfile(db, {
    name: "Scout", cloakColor: "sage", gradeBand: "g23",
  });
  const act = (a: object) => applyMonsterAction(db, ActionSchema.parse({ profileId, ...a }));
  const initial = act({ type: "pick_starter", speciesId: "emberfox" }).state;
  const open = () => act({ type: "open_chest", chestId: "r1_sunmeadow_chest_2", orbReward: 2, berryReward: 1, coinReward: 15 });
  expect(open().meta?.locked).toBe(true);
  expect(getMonsterState(db, profileId)).toEqual(initial);
  const win = act({ type: "defeat_trainer", trainerId: "tr_r1_nia", leadMonsterId: initial.monsters[0].id,
    opponent: { speciesId: "puffowl", level: 5 } });
  expect(open().state.coins).toBe(win.state.coins + 15);
  expect(open().meta?.alreadyOpened).toBe(true);
  db.close();
});

test("KO awards scale each conscious participant independently and persist", () => {
  const db = makeTestDb();
  const { profile: { profileId } } = createMonsterProfile(db, {
    name: "XpTest", cloakColor: "sage", gradeBand: "g23",
  });
  const picked = applyMonsterAction(db, { type: "pick_starter", profileId, speciesId: "emberfox" });
  const junior = picked.state.monsters[0].id;
  const caught = applyMonsterAction(db, {
    type: "catch", profileId, speciesId: "twigkin", level: 12, usedOrb: false,
  });
  const leadMonsterId = caught.state.monsters[1].id;
  const fields = { profileId, leadMonsterId, participantIds: [junior, leadMonsterId],
    opponent: { speciesId: "puffowl", level: 5 } };
  const result = applyMonsterAction(db, ActionSchema.parse({ ...fields, type: "award_battle_xp" }));
  // Classic split: 2 active participants each get ceil(pool / 2) (junior L4: ceil(200/2)=100; lead L12: ceil(100/2)=50).
  expect((result.meta?.xpAwards as BattleXpAwardEntry[]).map(a => a.xpGain)).toEqual([100, 50]);
  expect(result.meta?.perMonsterXp).toBe(50);
  expect(getMonsterState(db, profileId).monsters[1].xp).toBe(50);
  for (const type of ["battle_victory", "defeat_trainer", "award_battle_xp"]) {
    const win = applyMonsterAction(db, ActionSchema.parse({ ...fields, type, trainerId: "tr_r1_milo",
      opponent: { speciesId: "nighttalon", level: 99 }, participantIds: [leadMonsterId] }));
    // leadMonsterId is L12 vs L99 nighttalon -> +50% catch-up bonus on base 1700 (wild) / 2550 (trainer).
    expect(win.meta?.perMonsterXp).toBe(type === "battle_victory" ? 2550 : 3825);
  }
  db.close();
});

test("Craft Bench preserves quest finds, spends once and survives reloading", () => {
  const db = makeTestDb();
  const { profile: { profileId } } = createMonsterProfile(db, {
    name: "Smith", cloakColor: "sage", gradeBand: "g23",
  });
  const craft = (recipe: string, revision: number) => applyMonsterAction(db,
    ActionSchema.parse({ profileId, type: "craft", recipe, revision }));
  const finds = ["col_sunberry_1", "col_sunberry_2", "col_sunstone_1", "col_shard_3"];
  for (const itemId of finds) applyMonsterAction(db, { type: "collect_item", profileId, itemId });
  const before = getMonsterState(db, profileId);
  expect(craft("tonic", 0).meta?.crafted).toBe(false);
  const unlock = { ...before, badges: ["badge_sunleaf"], storyFlags: ["compass_sunleaf_lit"] };
  db.query("UPDATE monster_saves SET state_json = ? WHERE profile_id = ?").run(JSON.stringify(unlock), profileId);
  expect(craft("tonic", 0).meta?.crafted).toBe(true);
  expect(craft("tonic", 0).meta?.crafted).toBe(false);
  expect(craft("tonic", 1).meta?.crafted).toBe(false);
  expect(craft("orbs", 1).meta?.crafted).toBe(true);
  const after = getMonsterState(db, profileId);
  expect(after.tonics).toBe(before.tonics + 1);
  expect(after.orbs).toBe(before.orbs + 3);
  expect(after.coins).toBe(before.coins);
  expect(after.collectedItems).toEqual(finds);
  expect(after.claimedQuests).toEqual(before.claimedQuests);
  expect(after.crafting).toEqual({ seeds: 2, dust: 2, revision: 2 });
  expect(() => craft("free", 2)).toThrow();
  db.close();
});

test("battle tonics commit the party snapshot and spend one dose per revision", () => {
  const db = makeTestDb();
  const { profile: { profileId } } = createMonsterProfile(db, {
    name: "Healer", cloakColor: "sage", gradeBand: "g23",
  });
  const picked = applyMonsterAction(db, { type: "pick_starter", profileId, speciesId: "emberfox" });
  const partner = picked.state.monsters[0].id;
  const caught = applyMonsterAction(db, {
    type: "catch", profileId, speciesId: "twigkin", level: 30, usedOrb: false,
  });
  const monsterId = caught.state.monsters[1].id;
  const action = { type: "use_tonic", profileId, monsterId, tonic: "tonic", revision: 0,
    partyHp: { [partner]: 0, [monsterId]: 7 } };
  const use = (fields = {}) => applyMonsterAction(db, ActionSchema.parse({ ...action, ...fields }));
  expect(use().meta?.healed).toBe(60);
  const saved = getMonsterState(db, profileId);
  expect(saved.monsters.map(m => m.hp)).toEqual([0, 67]);
  expect(saved.tonics).toBe(1);
  expect(saved.tonicRevision).toBe(1);
  expect(use().meta?.healed).toBe(0);
  expect(use({ revision: 1, monsterId: partner, partyHp: { [partner]: 1 } }).meta?.healed).toBe(0);
  expect(getMonsterState(db, profileId)).toEqual(saved);
  const revived = use({ revision: 1, monsterId: partner, partyHp: undefined });
  expect(revived.meta?.healed).toBe(60);
  expect(getMonsterState(db, profileId).monsters.map(m => m.hp)).toEqual([60, 67]);
  for (const bad of [{ tonic: "free" }, { partyHp: { [monsterId]: -1 } }, { revision: 0.5 }]) {
    expect(() => use(bad)).toThrow();
  }
  db.close();
});

test("stronger tonics can be bought, crafted, used and reloaded independently", () => {
  const db = makeTestDb();
  const { state } = createMonsterProfile(db, { name: "Pippa", cloakColor: "sage", gradeBand: "g23" });
  const { profileId } = state;
  const act = (action: object) => applyMonsterAction(db, ActionSchema.parse({ profileId, ...action }));
  expect(act({ type: "buy_item", itemId: "sunleaf" }).meta?.insufficientCoins).toBe(true);
  const stock = { ...state, badges: ["badge_sunleaf"], storyFlags: ["compass_sunleaf_lit"],
    coins: 300, battlesWon: 80 };
  db.query("UPDATE monster_saves SET state_json = ? WHERE profile_id = ?").run(JSON.stringify(stock), profileId);
  const caught = act({ type: "catch", speciesId: "twigkin", level: 40, usedOrb: false });
  const monsterId = caught.state.monsters[0].id;
  for (const [revision, tonic] of ["sunleaf", "driftglass"].entries()) {
    expect(act({ type: "buy_item", itemId: tonic }).meta?.purchased).toBe(tonic);
    expect(act({ type: "craft", recipe: tonic, revision }).meta?.crafted).toBe(true);
    const result = act({ type: "use_tonic", tonic, monsterId, revision, partyHp: { [monsterId]: 10 } });
    expect(result.meta?.healed).toBe(tonic === "sunleaf" ? 100 : 200);
  }
  const saved = getMonsterState(db, profileId);
  expect(saved).toMatchObject({ tonics: 2, sunleafTonics: 1, driftglassTonics: 1, tonicRevision: 2 });
  expect(saved.monsters[0].hp).toBe(210);
  expect(saved.coins).toBe(130);
  db.close();
});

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
  test("surfaces existing legacy profiles with counts, inferred gradeBand, customization, and zero math mutation", () => {
    const db = makeTestDb();
    // Pre-existing legacy "default" profile with attempts, mastery (including an age 8-9 topic), and profile_state
    db.query(`INSERT INTO profile_state (profile_id) VALUES ('default')`).run();
    db.query(
      `INSERT INTO attempts (profile_id, problem_id, skill, correct, solve_ms, created_at)
       VALUES
         ('default', 'p1', 'add_within_20', 1, 2000, 1000),
         ('default', 'p2', 'multiplication', 1, 2400, 2000),
         ('default', 'p3', 'multiplication', 0, 3100, 3000)`,
    ).run();
    db.query(
      `INSERT INTO topic_mastery (profile_id, topic_id, attempts, correct, last_difficulty, state, updated_at, mastery_difficulty)
       VALUES
         ('default', 'mt_M5PPDJStGm', 5, 5, 0.8, 'mastered', 1000, 0.8),
         ('default', 'mt_K5jM7vlVhA', 6, 6, 0.85, 'mastered', 2000, 0.85),
         ('default', 'mt_p-nbe0w_lf', 2, 1, 0.5, 'practicing', 3000, NULL)`,
    ).run();

    // Another legacy profile present only in topic_demos + g45 mastered profile
    db.query(
      `INSERT INTO topic_demos (profile_id, topic_id, seen_at)
       VALUES ('demo-scout', 'mt_M5PPDJStGm', 1500)`,
    ).run();
    db.query(
      `INSERT INTO topic_mastery (profile_id, topic_id, attempts, correct, last_difficulty, state, updated_at, mastery_difficulty)
       VALUES ('champ-legacy', 'mt_p-nbe0w_lf', 4, 4, 0.9, 'mastered', 2500, 0.9)`,
    ).run();

    const snapshotBefore = {
      attempts: db.query(`SELECT * FROM attempts WHERE profile_id = 'default' ORDER BY id`).all(),
      mastery: db
        .query(`SELECT * FROM topic_mastery WHERE profile_id = 'default' ORDER BY topic_id`)
        .all(),
      profileState: db.query(`SELECT * FROM profile_state WHERE profile_id = 'default'`).all(),
    };

    const profiles = listMonsterProfiles(db);
    const legacyDefault = profiles.find((p) => p.profileId === "default");
    expect(legacyDefault).toBeDefined();
    expect(legacyDefault!.name).toBe("Explorer");
    expect(legacyDefault!.starterChosen).toBe(false);
    expect(legacyDefault!.gradeBand).toBe("g23");
    expect(legacyDefault!.legacyMasteredCount).toBe(2);
    expect(legacyDefault!.legacyAttemptCount).toBe(3);

    const demoScout = profiles.find((p) => p.profileId === "demo-scout");
    expect(demoScout).toBeDefined();
    expect(demoScout!.gradeBand).toBe("k1");
    expect(demoScout!.legacyMasteredCount).toBe(0);
    expect(demoScout!.legacyAttemptCount).toBe(0);

    const champLegacy = profiles.find((p) => p.profileId === "champ-legacy");
    expect(champLegacy).toBeDefined();
    expect(champLegacy!.gradeBand).toBe("g45");
    expect(champLegacy!.legacyMasteredCount).toBe(1);

    // Ensure monster_saves does not exist yet for "default" before customization
    const saveBeforeUpdate = db
      .query(`SELECT 1 FROM monster_saves WHERE profile_id = 'default'`)
      .get();
    expect(saveBeforeUpdate).toBeNull();

    // Customize legacy "default" profile straight from profile picker before choosing a starter
    const updated = applyMonsterAction(db, {
      type: "update_profile",
      profileId: "default",
      name: "Hero",
      cloakColor: "cobalt",
      gender: "girl",
      gradeBand: "g45",
    });
    expect(updated.state.profileId).toBe("default");
    expect(updated.state.name).toBe("Hero");
    expect(updated.state.cloakColor).toBe("cobalt");
    expect(updated.state.gender).toBe("girl");
    expect(updated.state.gradeBand).toBe("g45");
    expect(updated.state.starterChosen).toBe(false);

    const refreshedDefault = listMonsterProfiles(db).find((p) => p.profileId === "default")!;
    expect(refreshedDefault.profileId).toBe("default");
    expect(refreshedDefault.name).toBe("Hero");
    expect(refreshedDefault.cloakColor).toBe("cobalt");
    expect(refreshedDefault.gender).toBe("girl");
    expect(refreshedDefault.gradeBand).toBe("g45");
    expect(refreshedDefault.starterChosen).toBe(false);
    expect(refreshedDefault.legacyMasteredCount).toBe(2);
    expect(refreshedDefault.legacyAttemptCount).toBe(3);

    // Switching gender back to boy also persists cleanly
    applyMonsterAction(db, {
      type: "update_profile",
      profileId: "default",
      gender: "boy",
    });
    expect(listMonsterProfiles(db).find((p) => p.profileId === "default")!.gender).toBe("boy");

    // Pick a starter and play Wildreach on the ported legacy profile
    const picked = applyMonsterAction(db, {
      type: "pick_starter",
      profileId: "default",
      speciesId: "emberfox",
      nickname: "Cinder",
    });
    expect(picked.state.starterChosen).toBe(true);
    applyMonsterAction(db, {
      type: "battle_victory",
      profileId: "default",
      leadMonsterId: picked.state.monsters[0].id,
      xpGain: 45,
      orbReward: 0,
    });

    // All historical math rows for "default" remain 100% untouched
    expect(
      db.query(`SELECT * FROM attempts WHERE profile_id = 'default' ORDER BY id`).all(),
    ).toEqual(snapshotBefore.attempts);
    expect(
      db.query(`SELECT * FROM topic_mastery WHERE profile_id = 'default' ORDER BY topic_id`).all(),
    ).toEqual(snapshotBefore.mastery);
    expect(db.query(`SELECT * FROM profile_state WHERE profile_id = 'default'`).all()).toEqual(
      snapshotBefore.profileState,
    );

    // Creating a separate new K-1 profile seeds only its own profile_id
    const sprout = createMonsterProfile(db, {
      name: "Scout",
      cloakColor: "plum",
      gradeBand: "k1",
    });
    expect(sprout.profile.profileId).toBe("scout");
    const seededRows = db
      .query(`SELECT COUNT(*) AS c FROM topic_mastery WHERE profile_id = ?`)
      .get(sprout.profile.profileId) as { c: number };
    expect(seededRows.c).toBe(0);

    // Creating an older g23 profile seeds K-1 mastery for THAT profile only
    const ranger = createMonsterProfile(db, {
      name: "Ranger",
      cloakColor: "cobalt",
      gradeBand: "g23",
    });
    const rangerSeeded = db
      .query(`SELECT COUNT(*) AS c FROM topic_mastery WHERE profile_id = ?`)
      .get(ranger.profile.profileId) as { c: number };
    expect(rangerSeeded.c).toBeGreaterThan(0);

    // Legacy "default" mastery row count is still exactly 3 (2 mastered + 1 practicing)
    const legacyTopicCount = db
      .query(`SELECT COUNT(*) AS c FROM topic_mastery WHERE profile_id = 'default'`)
      .get() as { c: number };
    expect(legacyTopicCount.c).toBe(3);
  });

  test("syncLegacyProfiles works safely when topic_demos table does not exist", () => {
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
    `);
    ensureMonsterSchema(db);
    db.query(`INSERT INTO profile_state (profile_id) VALUES ('default')`).run();

    const profiles = listMonsterProfiles(db);
    expect(profiles.length).toBe(1);
    expect(profiles[0].profileId).toBe("default");
    expect(profiles[0].legacyMasteredCount).toBe(0);
    expect(profiles[0].legacyAttemptCount).toBe(0);
  });

  test("field catches can be sent to camp even with a free party slot", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "Explorer", cloakColor: "amber", gradeBand: "k1",
    });
    applyMonsterAction(db, { type: "pick_starter", profileId: profile.profileId, speciesId: "twigkin" });
    const caught = applyMonsterAction(db, {
      type: "catch", profileId: profile.profileId, speciesId: "voltkit", level: 2, sendToCamp: true,
    });
    expect(caught.state.monsters[1].inParty).toBe(false);
    expect(caught.state.monsters[1].partySlot).toBeNull();
    expect(getMonsterState(db, profile.profileId).monsters[1].inParty).toBe(false);
  });

  test("starter pick, catch, nickname, party swap, chest, and campfire heal persist", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "Explorer",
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

    // Damage and reduce orbs to 2, then heal at campfire: HP restores without refilling orbs
    const lowered = applyMonsterAction(db, {
      type: "sync_hp",
      profileId: profile.profileId,
      partyHp: { [voltId]: 5 },
      orbsDelta: -7,
    });
    expect(lowered.state.orbs).toBe(2);
    const healed = applyMonsterAction(db, {
      type: "heal_campfire",
      profileId: profile.profileId,
    });
    expect(healed.state.monsters.find((m) => m.id === voltId)!.hp).toBe(zappy.maxHp);
    expect(healed.state.orbs).toBe(2);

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

  test("party holds up to 6 wildlings and battle victory levels up into 4-move learnset", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "Tamer",
      cloakColor: "cobalt",
      gradeBand: "g23",
    });

    const picked = applyMonsterAction(db, {
      type: "pick_starter",
      profileId: profile.profileId,
      speciesId: "emberfox",
    });
    const leadId = picked.state.monsters[0].id;
    // Lv. 3 starter begins with its Lv. 1 vanilla Normal move and unlocks full 9-move learnset across Lv. 1..54.
    expect(getMonsterMoves("emberfox", 3).map((m) => m.name)).toEqual(["Scratch"]);

    // Battle victory enough XP to grow Emberfox from Lv. 3 -> Lv. 5 and learn Tail Glow (no free orbs!)
    const orbsBefore = picked.state.orbs;
    const win = applyMonsterAction(db, {
      type: "battle_victory",
      profileId: profile.profileId,
      leadMonsterId: leadId,
      xpGain: 230,
      orbReward: 0,
    });
    expect(win.state.orbs).toBe(orbsBefore);
    expect(win.meta?.leveledUp).toBe(true);
    expect(win.meta?.newLevel).toBe(5);
    expect((win.meta?.learnedMoves as Array<{ name: string }>).map((m) => m.name)).toEqual([
      "Ember Lob",
    ]);
    expect(getMonsterMoves("emberfox", 8).length).toBe(3);
    expect(getMonsterMoves("emberfox", 12).length).toBe(4);
    expect(getMonsterMoves("emberfox", 54).map((m) => m.name)).toContain("Solar Nova");

    // Replacing a move via learn_move persists custom knownMoveIds
    const replaced = applyMonsterAction(db, {
      type: "learn_move",
      profileId: profile.profileId,
      monsterId: leadId,
      newMoveId: "tail_glow",
      replaceMoveId: "scratch",
    });
    expect(replaced.state.monsters[0].knownMoveIds).toContain("tail_glow");

    // Catch 6 more wildlings -> first 5 fill party slots 1..5 (6 total), 7th goes to camp
    for (const sp of ["twigkin", "dewshell", "voltkit", "pebblit", "puffowl", "briarstag"] as const) {
      applyMonsterAction(db, {
        type: "catch",
        profileId: profile.profileId,
        speciesId: sp,
        level: 2,
        usedOrb: false,
      });
    }
    const state = getMonsterState(db, profile.profileId);
    expect(state.monsters.length).toBe(7);
    expect(getPartyMonsters(state).length).toBe(MAX_PARTY_SIZE);
    expect(state.monsters[6].inParty).toBe(false);
    expect(state.monsters[6].partySlot).toBeNull();
  });

  test("Wildreach gender, trainers, badges, flags, collectibles, quests, shop, tonics, and zone travel persist", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "Hero",
      cloakColor: "teal",
      gradeBand: "k1",
      gender: "girl",
    });
    expect(profile.gender).toBe("girl");

    const picked = applyMonsterAction(db, {
      type: "pick_starter",
      profileId: profile.profileId,
      speciesId: "dewshell",
    });
    const leadId = picked.state.monsters[0].id;
    expect(picked.state.coins).toBe(50);
    expect(picked.state.tonics).toBe(2);

    // Defeat Warden Rowan -> grants Sunleaf Badge + coins (idempotent on re-battle)
    for (const trainerId of ["tr_r1_fern", "tr_r1_jasper"]) {
      const locked = applyMonsterAction(db, {
        type: "defeat_trainer", profileId: profile.profileId, trainerId: "tr_r1_rowan",
        leadMonsterId: leadId, xpGain: 50, coinReward: 120, badgeId: "badge_sunleaf", partyHp: {},
      });
      expect(locked.state.badges).toEqual([]);
      expect(locked.state.coins).toBe(50);
      expect(locked.state.defeatedTrainers).not.toContain("tr_r1_rowan");
      applyMonsterAction(db, {
        type: "defeat_trainer", profileId: profile.profileId, trainerId,
        leadMonsterId: leadId, xpGain: 1, coinReward: 0, partyHp: {},
      });
    }
    const winRowan = applyMonsterAction(db, {
      type: "defeat_trainer",
      profileId: profile.profileId,
      trainerId: "tr_r1_rowan",
      leadMonsterId: leadId,
      xpGain: 50,
      coinReward: 120,
      badgeId: "badge_sunleaf",
      setsFlag: "r1_sanctum_cleared",
      partyHp: { [leadId]: 12 },
    });
    expect(winRowan.state.badges).toContain("badge_sunleaf");
    expect(winRowan.state.defeatedTrainers).toContain("tr_r1_rowan");
    expect(winRowan.state.storyFlags).toContain("r1_sanctum_cleared");
    expect(winRowan.state.coins).toBe(170);

    // A legacy action still selects the Meadow Tonic.
    const tonicHeal = applyMonsterAction(db, {
      type: "use_tonic",
      profileId: profile.profileId,
      monsterId: leadId,
    });
    expect(tonicHeal.state.tonics).toBe(1);
    const lead = winRowan.state.monsters[0];
    expect(tonicHeal.meta?.healed).toBe(Math.min(60, lead.maxHp - lead.hp));
    expect(tonicHeal.state.monsters[0].hp).toBe(Math.min(lead.maxHp, lead.hp + 60));

    // Collect Pippa's Satchel + Claim Quest + Buy Capture Orb
    applyMonsterAction(db, {
      type: "collect_item",
      profileId: profile.profileId,
      itemId: "col_r1_satchel",
    });
    const claimed = applyMonsterAction(db, {
      type: "claim_quest",
      profileId: profile.profileId,
      questId: "q_pippa_satchel",
    });
    expect(claimed.state.claimedQuests).toContain("q_pippa_satchel");
    expect(claimed.state.coins).toBe(230);
    expect(claimed.state.orbs).toBe(14);

    const bought = applyMonsterAction(db, {
      type: "buy_item",
      profileId: profile.profileId,
      itemId: "tonic",
    });
    expect(bought.state.coins).toBe(200);
    expect(bought.state.tonics).toBe(2);

    // Travel to Driftglass Coast and Cindersteppe Basin
    const moved = applyMonsterAction(db, {
      type: "set_zone",
      profileId: profile.profileId,
      zoneId: "r2_driftglass",
    });
    expect(moved.state.currentZoneId).toBe("r2_driftglass");

    const movedCinder = applyMonsterAction(db, {
      type: "set_zone",
      profileId: profile.profileId,
      zoneId: "r4_cindersteppe",
    });
    expect(movedCinder.state.currentZoneId).toBe("r4_cindersteppe");

    // Forgemaster Torin requires all 3 Forge Apprentices before awarding badge_emberstone
    for (const apprenticeId of ["tr_r4_ember", "tr_r4_flintsmith", "tr_r4_kora"]) {
      const blocked = applyMonsterAction(db, {
        type: "defeat_trainer",
        profileId: profile.profileId,
        trainerId: "tr_r4_torin",
        leadMonsterId: leadId,
        xpGain: 50,
        coinReward: 600,
        badgeId: "badge_emberstone",
        partyHp: {},
      });
      expect(blocked.meta?.locked).toBe(true);
      expect(blocked.state.badges).not.toContain("badge_emberstone");
      applyMonsterAction(db, {
        type: "defeat_trainer",
        profileId: profile.profileId,
        trainerId: apprenticeId,
        leadMonsterId: leadId,
        xpGain: 1,
        coinReward: 0,
        partyHp: {},
      });
    }
    const winTorin = applyMonsterAction(db, {
      type: "defeat_trainer",
      profileId: profile.profileId,
      trainerId: "tr_r4_torin",
      leadMonsterId: leadId,
      xpGain: 50,
      coinReward: 600,
      badgeId: "badge_emberstone",
      setsFlag: "town_upgrade_forge_anvil",
      partyHp: {},
    });
    expect(winTorin.state.badges).toContain("badge_emberstone");
    expect(winTorin.state.storyFlags).toContain("town_upgrade_forge_anvil");

    // Travel to Frostspire Peaks and verify Warden Astrid requires all 3 Observatory Apprentices
    const movedFrost = applyMonsterAction(db, {
      type: "set_zone",
      profileId: profile.profileId,
      zoneId: "r5_frostspire",
    });
    expect(movedFrost.state.currentZoneId).toBe("r5_frostspire");

    for (const apprenticeId of ["tr_r5_lyra", "tr_r5_orion", "tr_r5_nova"]) {
      const blocked = applyMonsterAction(db, {
        type: "defeat_trainer",
        profileId: profile.profileId,
        trainerId: "tr_r5_astrid",
        leadMonsterId: leadId,
        xpGain: 50,
        coinReward: 720,
        badgeId: "badge_starfrost",
        partyHp: {},
      });
      expect(blocked.meta?.locked).toBe(true);
      expect(blocked.state.badges).not.toContain("badge_starfrost");
      applyMonsterAction(db, {
        type: "defeat_trainer",
        profileId: profile.profileId,
        trainerId: apprenticeId,
        leadMonsterId: leadId,
        xpGain: 1,
        coinReward: 0,
        partyHp: {},
      });
    }
    const winAstrid = applyMonsterAction(db, {
      type: "defeat_trainer",
      profileId: profile.profileId,
      trainerId: "tr_r5_astrid",
      leadMonsterId: leadId,
      xpGain: 50,
      coinReward: 720,
      badgeId: "badge_starfrost",
      setsFlag: "town_upgrade_aurora_spire",
      partyHp: {},
    });
    expect(winAstrid.state.badges).toContain("badge_starfrost");
    expect(winAstrid.state.storyFlags).toContain("town_upgrade_aurora_spire");

    // Travel to Starfall Citadel and verify Captain Rook awards badge_starfall & c1_starfall_cleared
    const movedCitadel = applyMonsterAction(db, {
      type: "set_zone",
      profileId: profile.profileId,
      zoneId: "c1_starfall_citadel",
    });
    expect(movedCitadel.state.currentZoneId).toBe("c1_starfall_citadel");

    const winRook = applyMonsterAction(db, {
      type: "defeat_trainer",
      profileId: profile.profileId,
      trainerId: "tr_c1_rook",
      leadMonsterId: leadId,
      xpGain: 50,
      coinReward: 1000,
      badgeId: "badge_starfall",
      setsFlag: "c1_starfall_cleared",
      partyHp: {},
    });
    expect(winRook.state.badges).toContain("badge_starfall");
    expect(winRook.state.storyFlags).toContain("c1_starfall_cleared");
  });

  test("battle_victory surfaces pendingEvolution and evolve_monster persists evolved species & Bestiary discovery", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "EvoScout",
      cloakColor: "crimson",
      gradeBand: "k1",
    });
    const picked = applyMonsterAction(db, {
      type: "pick_starter",
      profileId: profile.profileId,
      speciesId: "emberfox",
      nickname: "Blaze",
    });
    const leadId = picked.state.monsters[0].id;

    // Cannot evolve at Lv 3
    const early = applyMonsterAction(db, {
      type: "evolve_monster",
      profileId: profile.profileId,
      monsterId: leadId,
    });
    expect(early.meta?.evolved).toBe(false);
    expect(early.state.monsters[0].speciesId).toBe("emberfox");

    // Win enough XP to cross Lv 16
    const leveled = applyMonsterAction(db, {
      type: "battle_victory",
      profileId: profile.profileId,
      leadMonsterId: leadId,
      xpGain: 5500,
      orbReward: 0,
    });
    expect(leveled.state.monsters[0].level).toBeGreaterThanOrEqual(16);
    expect(leveled.meta?.pendingEvolution).toEqual({
      monsterId: leadId,
      fromSpeciesId: "emberfox",
      toSpeciesId: "flarefang",
      requiredLevel: 16,
    });

    // Monster stays emberfox until evolve_monster is explicitly committed (supports Cancel!)
    expect(getMonsterState(db, profile.profileId).monsters[0].speciesId).toBe("emberfox");

    const evolved = applyMonsterAction(db, {
      type: "evolve_monster",
      profileId: profile.profileId,
      monsterId: leadId,
    });
    expect(evolved.meta?.evolved).toBe(true);
    expect(evolved.meta?.fromSpeciesId).toBe("emberfox");
    expect(evolved.meta?.toSpeciesId).toBe("flarefang");
    expect(evolved.state.monsters[0].speciesId).toBe("flarefang");
    expect(evolved.state.monsters[0].nickname).toBe("Blaze");
    expect(evolved.state.discoveredSpecies).toContain("flarefang");
  });

  test("award_battle_xp grants mid-battle split XP to conscious participants without incrementing battlesWon or defeating trainers", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "SplitTamer",
      cloakColor: "sage",
      gradeBand: "g23",
    });

    const picked = applyMonsterAction(db, {
      type: "pick_starter",
      profileId: profile.profileId,
      speciesId: "emberfox",
    });
    const leadId = picked.state.monsters[0].id;
    const caught1 = applyMonsterAction(db, {
      type: "catch",
      profileId: profile.profileId,
      speciesId: "twigkin",
      level: 3,
      usedOrb: false,
    });
    const secondId = caught1.state.monsters[1].id;
    const caught2 = applyMonsterAction(db, {
      type: "catch",
      profileId: profile.profileId,
      speciesId: "dewshell",
      level: 3,
      usedOrb: false,
    });
    const thirdId = caught2.state.monsters[2].id;

    // Validate schema parsing for award_battle_xp
    const parsed = ActionSchema.parse({
      type: "award_battle_xp",
      profileId: profile.profileId,
      leadMonsterId: leadId,
      participantIds: [leadId, secondId, thirdId, secondId],
      xpGain: 55,
      partyHp: { [leadId]: 0, [secondId]: 14, [thirdId]: 18 },
    });

    const xpBeforeLead = caught2.state.monsters[0].xp;
    const res = applyMonsterAction(db, parsed);

    // Does NOT increment battlesWon or mark any trainer defeated
    expect(res.state.battlesWon).toBe(0);
    expect(res.state.defeatedTrainers).toEqual([]);

    // Lead fainted (hp: 0) -> excluded; second & third are conscious (deduped) -> ceil(55 / 2) = 28 each
    expect(res.meta?.perMonsterXp).toBe(28);
    const awards = res.meta?.xpAwards as BattleXpAwardEntry[];
    expect(awards.map((a) => a.monsterId)).toEqual([secondId, thirdId]);
    expect(awards.every((a) => a.xpGain === 28)).toBe(true);

    const leadAfter = res.state.monsters.find((m) => m.id === leadId)!;
    const secondAfter = res.state.monsters.find((m) => m.id === secondId)!;
    const thirdAfter = res.state.monsters.find((m) => m.id === thirdId)!;

    expect(leadAfter.hp).toBe(0);
    expect(leadAfter.xp).toBe(xpBeforeLead);
    expect(secondAfter.hp).toBe(14);
    expect(secondAfter.xp).toBe(28);
    expect(thirdAfter.hp).toBe(18);
    expect(thirdAfter.xp).toBe(28);

    // Top-level meta falls back to first conscious award when lead fainted
    expect(res.meta?.oldLevel).toBe(awards[0].oldLevel);
    expect(res.meta?.newLevel).toBe(awards[0].newLevel);
    expect(res.meta?.leveledUp).toBe(awards[0].leveledUp);
  });

  test("battle_victory and defeat_trainer split XP with independent level-ups and pendingEvolution while staying backward compatible", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "SquadLeader",
      cloakColor: "cobalt",
      gradeBand: "g23",
    });

    const picked = applyMonsterAction(db, {
      type: "pick_starter",
      profileId: profile.profileId,
      speciesId: "emberfox",
    });
    const leadId = picked.state.monsters[0].id;
    const caught = applyMonsterAction(db, {
      type: "catch",
      profileId: profile.profileId,
      speciesId: "twigkin",
      level: 15,
      usedOrb: false,
    });
    const allyId = caught.state.monsters[1].id;

    // 1) Backward-compatible battle_victory without participantIds (only active lead earns XP; bench ally gets 0)
    const soloWin = applyMonsterAction(db, {
      type: "battle_victory",
      profileId: profile.profileId,
      leadMonsterId: leadId,
      xpGain: 30,
      orbReward: 1,
    });
    expect(soloWin.state.battlesWon).toBe(1);
    expect(soloWin.meta?.perMonsterXp).toBe(30);
    const soloAwards = soloWin.meta?.xpAwards as BattleXpAwardEntry[];
    expect(soloAwards.map((a) => ({ id: a.monsterId, xp: a.xpGain }))).toEqual([
      { id: leadId, xp: 30 },
    ]);
    expect(soloWin.state.monsters.find((m) => m.id === allyId)!.xp).toBe(0);

    // 2) Multi-participant battle_victory where ally (Lv. 15 -> 16+) hits pendingEvolution independently of lead
    const duoWin = applyMonsterAction(db, {
      type: "battle_victory",
      profileId: profile.profileId,
      leadMonsterId: leadId,
      participantIds: [leadId, allyId],
      xpGain: 1650,
      orbReward: 0,
      partyHp: { [leadId]: 20, [allyId]: 30 },
    });
    expect(duoWin.state.battlesWon).toBe(2);
    // Classic split across 2 active participants -> ceil(1650 / 2) = 825
    expect(duoWin.meta?.perMonsterXp).toBe(825);
    const duoAwards = duoWin.meta?.xpAwards as BattleXpAwardEntry[];
    expect(duoAwards.map((a) => a.monsterId)).toEqual([leadId, allyId]);

    const leadAward = duoAwards.find((a) => a.monsterId === leadId)!;
    const allyAward = duoAwards.find((a) => a.monsterId === allyId)!;
    expect(leadAward.leveledUp).toBe(true);
    expect(leadAward.pendingEvolution).toBeNull();
    expect(allyAward.leveledUp).toBe(true);
    expect(allyAward.newLevel).toBeGreaterThanOrEqual(16);
    expect(allyAward.pendingEvolution).toEqual({
      monsterId: allyId,
      fromSpeciesId: "twigkin",
      toSpeciesId: "thornkin",
      requiredLevel: 16,
    });
    // Top-level meta mirrors leadMonsterId
    expect(duoWin.meta?.newLevel).toBe(leadAward.newLevel);
    expect(duoWin.meta?.pendingEvolution).toBeNull();

    // 3) defeat_trainer splits XP across participantIds and also accepts xpGain: 0
    const parsedZeroTrainer = ActionSchema.parse({
      type: "defeat_trainer",
      profileId: profile.profileId,
      trainerId: "tr_r1_fern",
      leadMonsterId: leadId,
      participantIds: [leadId, allyId],
      xpGain: 0,
      coinReward: 35,
      partyHp: { [leadId]: 15, [allyId]: 25 },
    });
    const zeroWin = applyMonsterAction(db, parsedZeroTrainer);
    expect(zeroWin.state.battlesWon).toBe(3);
    expect(zeroWin.state.defeatedTrainers).toContain("tr_r1_fern");
    expect(zeroWin.meta?.perMonsterXp).toBe(0);
    expect(zeroWin.meta?.leveledUp).toBe(false);
    expect((zeroWin.meta?.xpAwards as BattleXpAwardEntry[]).map((a) => a.monsterId)).toEqual([
      leadId,
      allyId,
    ]);

    const trainerSplit = applyMonsterAction(db, {
      type: "defeat_trainer",
      profileId: profile.profileId,
      trainerId: "tr_r1_jasper",
      leadMonsterId: leadId,
      participantIds: [leadId, allyId],
      xpGain: 99,
      coinReward: 40,
      partyHp: { [leadId]: 18, [allyId]: 22 },
    });
    expect(trainerSplit.state.battlesWon).toBe(4);
    expect(trainerSplit.state.defeatedTrainers).toContain("tr_r1_jasper");
    // Classic split across 2 active participants -> ceil(99 / 2) = 50
    expect(trainerSplit.meta?.perMonsterXp).toBe(50);
    expect(
      (trainerSplit.meta?.xpAwards as BattleXpAwardEntry[]).map((a) => ({
        id: a.monsterId,
        xp: a.xpGain,
      })),
    ).toEqual([
      { id: leadId, xp: 50 },
      { id: allyId, xp: 50 },
    ]);
  });

  test("DELETE /profiles/:profileId soft-deletes for 30 days, supports Parent restore, and auto-purges expired profiles while preserving siblings", async () => {
    const db = makeTestDb();
    db.exec(`
      CREATE TABLE institute_suggestions (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        text TEXT NOT NULL
      );
    `);

    const keep = createMonsterProfile(db, {
      name: "KeepExplorer",
      cloakColor: "sage",
      gradeBand: "g23",
    });
    const doomed = createMonsterProfile(db, {
      name: "TempTester",
      cloakColor: "crimson",
      gradeBand: "g23",
    });

    applyMonsterAction(db, {
      type: "pick_starter",
      profileId: keep.profile.profileId,
      speciesId: "twigkin",
    });
    applyMonsterAction(db, {
      type: "pick_starter",
      profileId: doomed.profile.profileId,
      speciesId: "emberfox",
    });

    db.query(
      `INSERT INTO attempts (profile_id, problem_id, skill, correct, solve_ms, created_at) VALUES (?, 'p1', 'add_within_20', 1, 1200, 1000)`,
    ).run(keep.profile.profileId);
    db.query(
      `INSERT INTO attempts (profile_id, problem_id, skill, correct, solve_ms, created_at) VALUES (?, 'p2', 'add_within_20', 1, 1400, 1001)`,
    ).run(doomed.profile.profileId);
    db.query(`INSERT INTO profile_state (profile_id) VALUES (?)`).run(
      keep.profile.profileId,
    );
    db.query(`INSERT INTO profile_state (profile_id) VALUES (?)`).run(
      doomed.profile.profileId,
    );
    db.query(
      `INSERT INTO institute_suggestions (id, profile_id, text) VALUES ('s1', ?, 'More dragons!')`,
    ).run(doomed.profile.profileId);

    const routes = createMonsterRoutes(db);

    // 1. Missing or mismatched confirmName returns 400 and leaves everything intact
    const badEmpty = await routes.request(
      `/profiles/${encodeURIComponent(doomed.profile.profileId)}`,
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName: "   " }),
      },
    );
    expect(badEmpty.status).toBe(400);

    const badMismatch = await routes.request(
      `/profiles/${encodeURIComponent(doomed.profile.profileId)}`,
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName: "WrongName" }),
      },
    );
    expect(badMismatch.status).toBe(400);
    expect(listMonsterProfiles(db).map((p) => p.profileId)).toContain(
      doomed.profile.profileId,
    );

    // 2. Nonexistent profile returns 404
    const missing = await routes.request(`/profiles/no-such-profile`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmName: "Ghost" }),
    });
    expect(missing.status).toBe(404);

    // 3. Matching name (case-insensitive & trimmed) soft-deletes & hides from active list
    const ok = await routes.request(
      `/profiles/${encodeURIComponent(doomed.profile.profileId)}`,
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName: "  temptester  " }),
      },
    );
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as {
      deletedProfileId: string;
      deletedName: string;
      deletedAt: number;
      purgeAt: number;
      profiles: { profileId: string }[];
    };
    expect(body.deletedProfileId).toBe(doomed.profile.profileId);
    expect(body.deletedName).toBe("TempTester");
    expect(body.purgeAt - body.deletedAt).toBe(PROFILE_SOFT_DELETE_RETENTION_MS);
    expect(body.profiles.map((p) => p.profileId)).toEqual([
      keep.profile.profileId,
    ]);

    // 4. Subsequent GET /profiles never resurrects via syncLegacyProfiles
    const listedRes = await routes.request("/profiles");
    const listedBody = (await listedRes.json()) as {
      profiles: { profileId: string }[];
    };
    expect(listedBody.profiles.map((p) => p.profileId)).toEqual([
      keep.profile.profileId,
    ]);

    // 5. Appears in GET /profiles/deleted with 30-day countdown and data still intact
    const deletedRes = await routes.request("/profiles/deleted");
    const deletedBody = (await deletedRes.json()) as {
      profiles: { profileId: string; name: string; daysRemaining: number; monsterCount: number }[];
    };
    expect(deletedBody.profiles.length).toBe(1);
    expect(deletedBody.profiles[0]).toMatchObject({
      profileId: doomed.profile.profileId,
      name: "TempTester",
      daysRemaining: 30,
      monsterCount: 1,
    });

    // Creating a new profile with the same name never overwrites the soft-deleted save
    const sameName = createMonsterProfile(db, {
      name: "TempTester",
      cloakColor: "cobalt",
      gradeBand: "k1",
    });
    expect(sameName.profile.profileId).not.toBe(doomed.profile.profileId);

    // 6. Parent restore brings it back completely intact!
    const restoreRes = await routes.request(
      `/profiles/${encodeURIComponent(doomed.profile.profileId)}/restore`,
      { method: "POST" },
    );
    expect(restoreRes.status).toBe(200);
    const restoreBody = (await restoreRes.json()) as {
      restoredProfileId: string;
      restoredName: string;
      profiles: { profileId: string }[];
      deletedProfiles: { profileId: string }[];
    };
    expect(restoreBody.restoredProfileId).toBe(doomed.profile.profileId);
    expect(restoreBody.restoredName).toBe("TempTester");
    expect(restoreBody.profiles.map((p) => p.profileId)).toContain(
      doomed.profile.profileId,
    );
    expect(restoreBody.deletedProfiles).toEqual([]);
    expect(getMonsterState(db, doomed.profile.profileId).monsters[0]?.speciesId).toBe(
      "emberfox",
    );

    // 7. Re-delete and advance clock past 30 days -> auto-purged permanently across all tables
    const t0 = Date.now();
    const reDeleted = deleteMonsterProfile(db, doomed.profile.profileId, "TempTester", t0);
    expect(reDeleted.ok).toBe(true);
    expect(listDeletedMonsterProfiles(db, t0 + PROFILE_SOFT_DELETE_RETENTION_MS - 1000).length).toBe(1);

    const purged = purgeExpiredDeletedProfiles(db, t0 + PROFILE_SOFT_DELETE_RETENTION_MS + 1);
    expect(purged).toEqual([doomed.profile.profileId]);
    expect(listDeletedMonsterProfiles(db, t0 + PROFILE_SOFT_DELETE_RETENTION_MS + 1)).toEqual([]);

    for (const table of [
      "monster_profiles",
      "monster_saves",
      "attempts",
      "profile_state",
      "topic_mastery",
      "topic_demos",
    ]) {
      const doomedCount = (
        db
          .query(`SELECT COUNT(*) AS c FROM ${table} WHERE profile_id = ?`)
          .get(doomed.profile.profileId) as { c: number }
      ).c;
      expect(doomedCount).toBe(0);
    }
    expect(
      (
        db
          .query(`SELECT COUNT(*) AS c FROM attempts WHERE profile_id = ?`)
          .get(keep.profile.profileId) as { c: number }
      ).c,
    ).toBe(1);
    expect(getMonsterState(db, keep.profile.profileId).monsters.length).toBe(1);

    // 8. Submitted player suggestions are retained
    expect(
      (
        db
          .query(`SELECT COUNT(*) AS c FROM institute_suggestions WHERE id = 's1'`)
          .get() as { c: number }
      ).c,
    ).toBe(1);

    // Restoring an already purged profile returns 404
    const lateRestore = restoreMonsterProfile(db, doomed.profile.profileId);
    expect(lateRestore.ok).toBe(false);
    if (!lateRestore.ok) expect(lateRestore.status).toBe(404);
  });

  test("catching a Wildling awards the same full wild defeat XP split as knocking it out", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "CatchXp",
      cloakColor: "sage",
      gradeBand: "g23",
    });

    const picked = applyMonsterAction(db, {
      type: "pick_starter",
      profileId: profile.profileId,
      speciesId: "emberfox",
    });
    const lead = picked.state.monsters[0]!;
    const expectedSoloXp = battleXpReward({ speciesId: "twigkin", level: 5 }, false, lead.level);

    // 1) Overworld catch (no participantIds): slot-0 lead gets 100% of wild defeat XP; caught Wildling starts at 0 XP
    const soloCatch = applyMonsterAction(db, {
      type: "catch",
      profileId: profile.profileId,
      speciesId: "twigkin",
      level: 5,
      usedOrb: true,
    });
    expect(soloCatch.meta?.perMonsterXp).toBe(expectedSoloXp);
    const soloAwards = soloCatch.meta?.xpAwards as BattleXpAwardEntry[];
    expect(soloAwards).toHaveLength(1);
    expect(soloAwards[0]).toMatchObject({ monsterId: lead.id, xpGain: expectedSoloXp });
    const caughtAlly = soloCatch.state.monsters[1]!;
    expect(caughtAlly.speciesId).toBe("twigkin");
    expect(caughtAlly.xp).toBe(0);

    // 2) In-battle catch with 2 conscious participants + partyHp: splits full wild defeat XP identically to battle_victory
    const leadNow = soloCatch.state.monsters[0]!;
    const allyNow = soloCatch.state.monsters[1]!;
    const expectedLeadSplit = Math.ceil(
      battleXpReward({ speciesId: "puffowl", level: 7 }, false, leadNow.level) / 2,
    );
    const expectedAllySplit = Math.ceil(
      battleXpReward({ speciesId: "puffowl", level: 7 }, false, allyNow.level) / 2,
    );

    const battleCatch = applyMonsterAction(
      db,
      ActionSchema.parse({
        type: "catch",
        profileId: profile.profileId,
        speciesId: "puffowl",
        level: 7,
        usedOrb: true,
        leadMonsterId: allyNow.id,
        participantIds: [leadNow.id, allyNow.id],
        partyHp: { [leadNow.id]: 11, [allyNow.id]: 14 },
      }),
    );

    const battleAwards = battleCatch.meta?.xpAwards as BattleXpAwardEntry[];
    expect(battleAwards.map((a) => ({ id: a.monsterId, xp: a.xpGain }))).toEqual([
      { id: leadNow.id, xp: expectedLeadSplit },
      { id: allyNow.id, xp: expectedAllySplit },
    ]);
    expect(battleCatch.meta?.perMonsterXp).toBe(expectedAllySplit);
    expect(battleCatch.state.monsters.find((m) => m.id === leadNow.id)!.hp).toBeGreaterThanOrEqual(11);
    expect(battleCatch.state.monsters.find((m) => m.id === allyNow.id)!.hp).toBeGreaterThanOrEqual(14);
    expect(battleCatch.state.monsters[2]!.xp).toBe(0);
    db.close();
  });
});
