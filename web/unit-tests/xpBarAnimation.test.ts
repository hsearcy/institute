import { expect, test } from "bun:test";
import { monsterXpForNextLevel } from "@institute/shared";
import { buildXpFillSegments } from "../src/monsters/MonsterGame";

test("XP bar fill takes a fixed total duration and maintains constant speed across level-ups", () => {
  const cap10 = monsterXpForNextLevel(10);
  const cap11 = monsterXpForNextLevel(11);

  // Crossing a level boundary: 20% left in Lv 10, then 60% into Lv 11
  const segs = buildXpFillSegments(10, Math.round(cap10 * 0.8), 11, Math.round(cap11 * 0.6), 1200);
  expect(segs).toHaveLength(2);
  expect(segs[0].triggersLevelUp).toBe(true);
  expect(segs[1].triggersLevelUp).toBe(false);

  const totalDuration = segs.reduce((sum, s) => sum + s.durationMs, 0);
  expect(totalDuration).toBeCloseTo(1200, 6);

  // Visual bar velocity (barFraction / ms) is identical before and after leveling up
  const speedBefore = segs[0].barFraction / segs[0].durationMs;
  const speedAfter = segs[1].barFraction / segs[1].durationMs;
  expect(speedBefore).toBeCloseTo(speedAfter, 6);
});

test("larger XP gains move proportionally faster within the same total duration", () => {
  const cap10 = monsterXpForNextLevel(10);
  const smallGain = buildXpFillSegments(10, 0, 10, Math.round(cap10 * 0.2), 1200);
  const bigGain = buildXpFillSegments(10, 0, 12, Math.round(monsterXpForNextLevel(12) * 0.4), 1200);

  expect(smallGain.reduce((s, x) => s + x.durationMs, 0)).toBeCloseTo(1200, 6);
  expect(bigGain.reduce((s, x) => s + x.durationMs, 0)).toBeCloseTo(1200, 6);

  const smallSpeed = smallGain[0].barFraction / smallGain[0].durationMs;
  const bigSpeed = bigGain[0].barFraction / bigGain[0].durationMs;
  expect(bigSpeed).toBeGreaterThan(smallSpeed * 10);
});
