import type { MonsterSaveState } from "./monsters";
import { TONICS, TONIC_IDS, type TonicId } from "./tonics";
import { isCompassBadgeActivated, WORLD_COLLECTIBLES } from "./wildreach";

export const CRAFT_BENCH = { x: -10, z: -35 };
export const WINS_PER_BUNDLE = 5;
export const RECIPE_IDS = ["orbs", ...TONIC_IDS, "berry"] as const;
export type RecipeId = typeof RECIPE_IDS[number];

function tonicRecipe(id: TonicId, seeds: number, dust: number) {
  const { name, hp, item } = TONICS[id];
  return { label: `1 ${name} (${hp} HP)`, seeds, dust, item, count: 1 } as const;
}

export const RECIPES = {
  orbs: { label: "3 Capture Orbs", seeds: 0, dust: 2, item: "orbs", count: 3 },
  tonic: tonicRecipe("tonic", 2, 0),
  sunleaf: tonicRecipe("sunleaf", 3, 1),
  driftglass: tonicRecipe("driftglass", 4, 3),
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
    [recipe.item]: (state[recipe.item] ?? 0) + recipe.count,
    crafting: {
      seeds: (state.crafting?.seeds ?? 0) + recipe.seeds,
      dust: (state.crafting?.dust ?? 0) + recipe.dust,
      revision: revision + 1,
    },
    updatedAt: Date.now(),
  };
  return { state: next, meta: { crafted: true } };
}
