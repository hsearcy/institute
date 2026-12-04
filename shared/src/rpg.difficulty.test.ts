import { expect, test } from 'bun:test';
import { RPG_REGIONS, rpgEncounterCombat, rpgDifficultyDepth, type RpgExpedition } from './rpg';
import { rpgDescentTier } from './rpgLoot';
import { rpgEnemyStrike, rpgSteadyDust } from './rpgWard';

const floor = (extra: Partial<RpgExpedition> = {}): RpgExpedition => ({
  id: 'same-pack', regionId: 'embercrypt', tier: 4, depth: 1, difficultyModel: 'tier-only',
  encounterIndex: 0, encountersTotal: 6, cleared: false, startedAt: 0, ...extra,
});

test('new floors use identical health and attacks across regions and depths, including guardians', () => {
  for (const room of [0, 2, 5]) {
    const expected = rpgEncounterCombat({ level: 10, expedition: floor({ encounterIndex: room }) });
    for (const region of RPG_REGIONS) for (const depth of [1, 2, 4, 99]) {
      const expedition = floor({ regionId: region.id, depth, encounterIndex: room });
      expect(rpgEncounterCombat({ level: 10, expedition })).toEqual(expected);
      expect(rpgDifficultyDepth(expedition)).toBe(1);
      expect(rpgEnemyStrike(expected.enemies[0], room, 4, rpgDifficultyDepth(expedition)))
        .toBe(rpgEnemyStrike(expected.enemies[0], room, 4, 1));
      expect(rpgSteadyDust(100, 100, rpgDifficultyDepth(expedition))).toBe(2);
    }
  }
});

test('tier ramp and normal pack/guardian variety are unchanged', () => {
  for (const tier of [1, 2, 20, 100]) {
    const pack = rpgEncounterCombat({ level: 10, expedition: floor({ tier }) });
    expect(pack.enemies[0].maxHp).toBe(Math.ceil(12 * (tier + 3) / 4));
    expect(pack.enemies[1].maxHp).toBe(Math.ceil(6 * (tier + 3) / 4));
    const boss = rpgEncounterCombat({ level: 10, expedition: floor({ tier, encounterIndex: 5 }) });
    expect(boss.enemies[0].maxHp).toBe(Math.ceil(36 * (tier + 3) / 4));
    expect(rpgEnemyStrike({ id: 'enemy-1' }, 0, tier)).toBe(8 * (1 + (tier - 1) * .06));
  }
});

test('unmarked legacy floors retain region and depth health; saved wounds stay exact', () => {
  const expedition = floor({ difficultyModel: undefined, regionId: 'frostvault', depth: 4 });
  const difficulty = RPG_REGIONS.find(r => r.id === expedition.regionId)!.combatDifficulty ?? 0;
  const combat = rpgEncounterCombat({ level: 10, expedition });
  expect(combat.enemies[0].maxHp).toBe(Math.ceil(Math.ceil((12 + difficulty * 2) * 7 / 4) * 13 / 10));
  expect(rpgDifficultyDepth(expedition)).toBe(4);
  combat.enemies[0].hp = 3; combat.casts = 2; combat.ward = 17;
  expedition.combat = combat;
  expect(rpgEncounterCombat({ level: 10, expedition })).toEqual(combat);
});

test('descent advances the actual tier once, bounded by unlocks and tier 100', () => {
  for (const [current, bestTier, next] of [[1, 1, 2], [2, 20, 3], [8, 4, 5], [99, 99, 100], [100, 100, 100]]) {
    expect(rpgDescentTier({ expedition: floor({ tier: current }), dungeonTier: 1, bestTier })).toBe(next);
  }
});
