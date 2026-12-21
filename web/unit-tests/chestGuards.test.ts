import { expect, test } from "bun:test";
import { MonsterGame } from "../src/monsters/MonsterGame";
import { MathGateClient } from "../src/monsters/MathGateClient";
import { TRAINERS } from "../../shared/src/wildreach";

for (const [id, trainerId, x, z] of [
  ["r1_sunmeadow_chest_2", "tr_r1_nia", -105, 42],
  ["r2_driftglass_chest_1", "tr_r2_leo", -68, -42],
  ["r2_driftglass_chest_3", "tr_r2_eli", 74, -52],
  ["r3_canopy_chest_4", "tr_r3_orlo", 80, 42],
] as const) test(`${trainerId} guards ${id} from all directions`, async () => {
  const game = Object.create(MonsterGame.prototype) as any;
  const guard = { id: trainerId, trainer: TRAINERS.find(t => t.id === trainerId)! };
  const chest = { id, x, z, opened: false };
  const state = { defeatedTrainers: [] as string[], chestsOpened: [], coins: 0, orbs: 0, xpBerries: 0 };
  let challenges = 0;
  Object.assign(game, { state, npcs: [guard], world: { chests: [chest] },
    interactWithTrainer: (npc: unknown) => { expect(npc).toBe(guard); challenges++; } });
  for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    game.tamerPos = { x: x + dx * 9, z: z + dz * 9 };
    expect(game.nearbyChestGuard()).toBeNull();
    game.tamerPos = { x: x + dx * 5, z: z + dz * 5 };
    expect(game.nearbyChestGuard()).toBe(guard);
  }
  await game.tryOpenChest(chest);
  expect(challenges).toBe(1);
  let battles = 0;
  Object.assign(guard, { actor: { playEmote() {} } });
  Object.assign(game, { keys: new Set(), tamerVel: { set() {} }, faceNpcInDialogue() {},
    sound: { playBattleStart() {} }, ui: { showDialogue: (opts: any) => game.dialogue = opts },
    startTrainerBattle: async (def: unknown) => { expect(def).toBe(guard.trainer); battles++; } });
  MonsterGame.prototype["interactWithTrainer"].call(game, guard as any, true);
  expect(game.dialogue.actions).toBeUndefined();
  expect(game.dialogue.required).toBe(true);
  await game.dialogue.onClose();
  expect(battles).toBe(1);
  const client = Object.create(MathGateClient.prototype) as any;
  const open = (chestId: string) => client.applyOfflineAction(state, { type: "open_chest", chestId });
  expect(open(id).meta.locked).toBe(true);
  expect(open("r1_sunmeadow_chest_1").state.chestsOpened).toContain("r1_sunmeadow_chest_1");
  chest.opened = true;
  expect(game.nearbyChestGuard()).toBeNull();
  chest.opened = false;
  state.defeatedTrainers.push(trainerId);
  expect(game.nearbyChestGuard()).toBeNull();
  expect(open(id).state.chestsOpened).toContain(id);
});
