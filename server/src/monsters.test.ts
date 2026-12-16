import { MAX_PARTY_SIZE, getMonsterMoves, getPartyMonsters } from "@institute/shared";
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
      "Tail Glow",
    ]);
    expect(getMonsterMoves("emberfox", 8).length).toBe(3);
    expect(getMonsterMoves("emberfox", 12).length).toBe(4);
    expect(getMonsterMoves("emberfox", 54).map((m) => m.name)).toContain("Solar Nova");

    // Replacing a move via learn_move persists custom knownMoveIds
    const replaced = applyMonsterAction(db, {
      type: "learn_move",
      profileId: profile.profileId,
      monsterId: leadId,
      newMoveId: "ember_lob",
      replaceMoveId: "scratch",
    });
    expect(replaced.state.monsters[0].knownMoveIds).toContain("ember_lob");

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

    // Use Meadow Tonic to heal full
    const tonicHeal = applyMonsterAction(db, {
      type: "use_tonic",
      profileId: profile.profileId,
      monsterId: leadId,
    });
    expect(tonicHeal.state.tonics).toBe(1);
    expect(tonicHeal.state.monsters[0].hp).toBe(tonicHeal.state.monsters[0].maxHp);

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

    // Travel to Driftglass Coast
    const moved = applyMonsterAction(db, {
      type: "set_zone",
      profileId: profile.profileId,
      zoneId: "r2_driftglass",
    });
    expect(moved.state.currentZoneId).toBe("r2_driftglass");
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
});
