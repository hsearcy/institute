import { expect, test } from "bun:test";
import { craftItem, craftStock } from "./crafting";
import type { MonsterSaveState } from "./monsters";

test("past wins and distinct finds pay once, with another bundle every fifth victory", () => {
  const state = {
    collectedItems: ["col_sunberry_1", "col_sunberry_1", "col_shard_3"],
    currentZoneId: "r1_sunmeadow", badges: ["badge_sunleaf"], storyFlags: ["compass_sunleaf_lit"],
    battlesWon: 4, xpBerries: 1,
  } as MonsterSaveState;
  expect(craftStock(state)).toEqual({ seeds: 1, dust: 1, revision: 0 });
  state.battlesWon++;
  expect(craftItem({ ...state, currentZoneId: "r2_driftglass" }, "berry", 0).meta.crafted).toBe(false);
  const next = craftItem(state, "berry", 0).state;
  expect(next.xpBerries).toBe(2);
  expect(craftStock(next)).toEqual({ seeds: 0, dust: 0, revision: 1 });
  expect(craftStock({ ...next, battlesWon: 10 })).toEqual({ seeds: 1, dust: 1, revision: 1 });
});
