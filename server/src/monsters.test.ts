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

  test("party holds up to 6 wildlings and battle victory levels up into 4-move learnset", () => {
    const db = makeTestDb();
    const { profile } = createMonsterProfile(db, {
      name: "Maya",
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
      name: "Virginia",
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
});
