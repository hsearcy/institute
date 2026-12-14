import { describe, expect, test } from "bun:test";
import {
  MONSTER_SPECIES,
  MONSTER_SPECIES_IDS,
  STARTER_SPECIES_IDS,
  applyMonsterXp,
  calculateCatchChance,
  calculateMoveDamage,
  createOwnedMonster,
  elementMultiplier,
  getActiveMonsterMoves,
  monsterDisplayName,
  replaceMonsterMove,
} from "./monsters";

describe("monsters catalog & combat math", () => {
  test("all 7 original species exist with full Lv 1..54 learnsets and exclude Sporecap", () => {
    expect(MONSTER_SPECIES_IDS.length).toBe(7);
    expect(MONSTER_SPECIES_IDS).not.toContain("sporecap" as never);
    expect(STARTER_SPECIES_IDS).toEqual(["emberfox", "twigkin", "dewshell"]);
    for (const id of MONSTER_SPECIES_IDS) {
      const sp = MONSTER_SPECIES[id];
      expect(sp.moves.length).toBe(9);
      expect(sp.moves[0].learnLevel).toBe(1);
      expect(sp.moves[sp.moves.length - 1].learnLevel).toBe(54);
      expect(sp.modelPath).toBe(`/assets/monsters/${id}.glb`);
    }
  });

  test("authentic Pokemon type effectiveness matchups work", () => {
    expect(elementMultiplier("fire", "grass")).toBeGreaterThan(1);
    expect(elementMultiplier("grass", "fire")).toBeLessThan(1);
    expect(elementMultiplier("water", "fire")).toBeGreaterThan(1);
    expect(elementMultiplier("water", "rock")).toBeGreaterThan(1);
    expect(elementMultiplier("electric", "water")).toBeGreaterThan(1);
    expect(elementMultiplier("electric", "flying")).toBeGreaterThan(1);
    expect(elementMultiplier("rock", "fire")).toBeGreaterThan(1);
    expect(elementMultiplier("normal", "rock")).toBeLessThan(1);
    expect(elementMultiplier("fire", "fire")).toBeLessThan(1);
  });

  test("XP leveling scales HP, queues 5th+ moves for replacement, and supports move swapping", () => {
    const mon = createOwnedMonster("twigkin", 1, "m1");
    const r = applyMonsterXp(mon, 45);
    expect(r.leveledUp).toBe(true);
    expect(r.newLevel).toBe(2);
    expect(r.monster.maxHp).toBeGreaterThan(mon.maxHp);
    expect(r.monster.hp).toBeGreaterThan(mon.hp);

    const lv15 = createOwnedMonster("emberfox", 15, "m15");
    expect(getActiveMonsterMoves(lv15).length).toBe(4);
    const up16 = applyMonsterXp(lv15, 900);
    expect(up16.newLevel).toBe(16);
    expect(up16.pendingMovesToLearn.map((m) => m.id)).toContain("flame_dash");
    const swapped = replaceMonsterMove(up16.monster, "flame_dash", "scratch");
    expect(getActiveMonsterMoves(swapped).map((m) => m.id)).toContain("flame_dash");
    expect(getActiveMonsterMoves(swapped).map((m) => m.id)).not.toContain("scratch");
  });

  test("damage and catch odds respond to streaks, weakness, stat stages, burn, and low HP", () => {
    const quickFire = MONSTER_SPECIES.emberfox.moves.find(
      (m) => m.element === "fire" && m.power > 0,
    )!;
    const normal = calculateMoveDamage({
      attackerSpeciesId: "emberfox",
      attackerLevel: 8,
      defenderSpeciesId: "voltkit",
      defenderLevel: 8,
      move: quickFire,
      streak: 0,
    });
    const boosted = calculateMoveDamage({
      attackerSpeciesId: "emberfox",
      attackerLevel: 8,
      defenderSpeciesId: "voltkit",
      defenderLevel: 8,
      move: quickFire,
      streak: 0,
      attackerAtkStage: 2,
    });
    const burned = calculateMoveDamage({
      attackerSpeciesId: "emberfox",
      attackerLevel: 8,
      defenderSpeciesId: "voltkit",
      defenderLevel: 8,
      move: quickFire,
      streak: 0,
      attackerBurned: true,
    });
    expect(boosted.damage).toBeGreaterThan(normal.damage);
    expect(burned.damage).toBeLessThan(normal.damage);

    const superCrit = calculateMoveDamage({
      attackerSpeciesId: "emberfox",
      attackerLevel: 8,
      defenderSpeciesId: "twigkin",
      defenderLevel: 8,
      move: quickFire,
      streak: 2,
    });
    expect(superCrit.effectiveness).toBe("super");
    expect(superCrit.isCrit).toBe(true);
    expect(superCrit.damage).toBeGreaterThan(normal.damage);

    const fullHpCatch = calculateCatchChance({
      speciesId: "voltkit",
      hpRatio: 1,
      isSneak: false,
    });
    const lowHpSneak = calculateCatchChance({
      speciesId: "voltkit",
      hpRatio: 0.2,
      isSneak: true,
      streak: 3,
    });
    expect(lowHpSneak).toBeGreaterThan(fullHpCatch);
  });

  test("monsterDisplayName prefers nickname over species name", () => {
    const m = createOwnedMonster("dewshell", 2, "m2", { nickname: "Splashy" });
    expect(monsterDisplayName(m)).toBe("Splashy");
    expect(monsterDisplayName({ ...m, nickname: "   " })).toBe("Dewshell");
  });
});
