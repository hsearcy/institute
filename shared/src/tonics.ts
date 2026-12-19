import { z } from "zod";
import type { MonsterSaveState } from "./monsters";

export const TONIC_IDS = ["tonic", "sunleaf", "driftglass"] as const;
export type TonicId = typeof TONIC_IDS[number];
export const TONICS = {
  tonic: { name: "Meadow Tonic", hp: 60, item: "tonics" },
  sunleaf: { name: "Sunleaf Tonic", hp: 100, item: "sunleafTonics" },
  driftglass: { name: "Driftglass Tonic", hp: 200, item: "driftglassTonics" },
} as const;

export function tonicCount(state: MonsterSaveState): number {
  return TONIC_IDS.reduce((total, id) => total + (state[TONICS[id].item] ?? 0), 0);
}

export const UseTonicActionSchema = z.object({
  type: z.literal("use_tonic"),
  monsterId: z.string().min(1),
  tonic: z.enum(TONIC_IDS).optional(),
  partyHp: z.record(z.string(), z.number().int().nonnegative()).optional(),
  revision: z.number().int().nonnegative().optional(),
});
export type UseTonicAction = z.infer<typeof UseTonicActionSchema>;

export function useTonic(state: MonsterSaveState, action: UseTonicAction) {
  const { monsterId, partyHp, tonic = "tonic", revision = 0 } = action;
  if (revision !== (state.tonicRevision ?? 0)) return { state, meta: { healed: 0, stale: true } };
  const { item, hp } = TONICS[tonic];
  if (!state[item]) return { state, meta: { healed: 0, empty: true } };
  const target = state.monsters.find(m => m.id === monsterId);
  if (!target) return { state, meta: { healed: 0 } };

  // Battles keep damage, drain and move healing locally between server actions.
  // Never use a missing snapshot entry as permission to revive a fallen ally.
  if (partyHp && (!target.inParty || !target.hp || !partyHp[monsterId])) {
    return { state, meta: { healed: 0 } };
  }
  const before = partyHp ? partyHp[monsterId] : target.hp;
  const healed = Math.min(hp, target.maxHp - before);
  if (healed <= 0) return { state, meta: { healed: 0, alreadyFull: true } };
  const monsters = state.monsters.map(m => {
    if (m.id === monsterId) return { ...m, hp: before + healed };
    if (!m.inParty || !m.hp || partyHp?.[m.id] === undefined) return m;
    return { ...m, hp: Math.min(m.maxHp, partyHp[m.id]) };
  });
  return {
    state: { ...state, monsters, [item]: state[item] - 1, tonicRevision: revision + 1, updatedAt: Date.now() },
    meta: { healed },
  };
}
