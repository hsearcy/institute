import type { MonsterSaveState } from "./monsters";
import { isCompassBadgeActivated, WORLD_COLLECTIBLES } from "./wildreach";

export const CRAFT_BENCH = { x: -10, z: -35 };
export const WINS_PER_BUNDLE = 5;
export const RECIPE_IDS = ["orbs", "tonic", "berry"] as const;
export type RecipeId = typeof RECIPE_IDS[number];
export const RECIPES = {
  orbs: { label: "3 Capture Orbs", seeds: 0, dust: 2, item: "orbs", count: 3 },
  tonic: { label: "1 Healing Tonic", seeds: 2, dust: 0, item: "tonics", count: 1 },
  berry: { label: "1 XP Berry", seeds: 2, dust: 2, item: "xpBerries", count: 1 },
} as const;

export function craftMaterial(item: string) {
  if (item === "sunberry") return "Sun Seed";
  if (item === "sunstone_shard" || item === "driftglass_shard") return "Spark Dust";
  return null;
}

// A pickup contributes once, independently of whether its quest was turned in.
export function craftStock(state: MonsterSaveState) {
  const bundles = Math.floor(state.battlesWon / WINS_PER_BUNDLE);
  let seeds = bundles, dust = bundles;
  for (const col of WORLD_COLLECTIBLES) {
    if (!state.collectedItems.includes(col.id)) continue;
    const material = craftMaterial(col.itemId);
    if (material === "Sun Seed") seeds++;
    if (material === "Spark Dust") dust++;
  }
  return {
    seeds: Math.max(0, seeds - (state.crafting?.seeds ?? 0)),
    dust: Math.max(0, dust - (state.crafting?.dust ?? 0)),
    revision: state.crafting?.revision ?? 0,
  };
}

export function canUseBench(state: MonsterSaveState) {
  return state.currentZoneId === "r1_sunmeadow" && isCompassBadgeActivated("badge_sunleaf", state);
}

export function craftItem(state: MonsterSaveState, id: RecipeId, revision: number) {
  const stock = craftStock(state);
  const recipe = RECIPES[id];
  if (!canUseBench(state) || !RECIPE_IDS.includes(id) || revision !== stock.revision ||
      stock.seeds < recipe.seeds || stock.dust < recipe.dust) {
    return { state, meta: { crafted: false } };
  }
  const next: MonsterSaveState = {
    ...state,
    [recipe.item]: state[recipe.item] + recipe.count,
    crafting: {
      seeds: (state.crafting?.seeds ?? 0) + recipe.seeds,
      dust: (state.crafting?.dust ?? 0) + recipe.dust,
      revision: revision + 1,
    },
    updatedAt: Date.now(),
  };
  return { state: next, meta: { crafted: true } };
}
