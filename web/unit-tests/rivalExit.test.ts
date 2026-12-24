import { expect, test } from "bun:test";
import { Group, Vector3 } from "three";
import { createOwnedMonster, getActiveObjectiveSummary, normalizeMonsterSave, rivalHasLeft, TRAINERS } from "@institute/shared";
import { MonsterGame } from "../src/monsters/MonsterGame";

const rivals = TRAINERS.filter(t => t.role === "rival");
const before = [
  ["tr_r1_milo", "tr_r1_owen"],
  ["tr_r2_sammy", "tr_r2_juno"],
  ["tr_r3_ivy", "tr_r3_bramble"],
  ["tr_r4_kellan", "tr_r4_bren", "tr_r4_rook"],
  ["tr_r5_bjorn", "tr_r5_halvor", "tr_r5_bram_trix_5"],
];
for (const [i, def] of rivals.entries()) {
  if (i < before.length) {
    test(`${def.id}: a loss advances the same objective as a win without needing win credit`, () => {
      const state = { currentZoneId: def.zoneId, badges: ["badge_sunleaf", "badge_tidecrest", "badge_lantern", "badge_emberstone"].slice(0, i),
        defeatedTrainers: before[i], storyFlags: ["r3_pillars_cleared", "r4_gorge_cleared", "r5_camp_cleared"] };
      const objective = getActiveObjectiveSummary(state);
      expect(objective.title).toContain("Rival");
      const won = getActiveObjectiveSummary({ ...state, defeatedTrainers: [...before[i], def.id] });
      expect(won).not.toEqual(objective);
      expect(getActiveObjectiveSummary({ ...state, storyFlags: [...state.storyFlags, def.grantsFlag!] })).toEqual(won);
      expect(getActiveObjectiveSummary({ ...state, storyFlags: [...state.storyFlags, rivals[(i+1)%rivals.length].grantsFlag!] })).toEqual(objective);
    });
  } else {
    test(`${def.id}: a loss marks the non-linear Citadel rival ambush cleared just like a win`, () => {
      const base = { defeatedTrainers: [] as string[], storyFlags: [] as string[] };
      expect(rivalHasLeft(def.id, base)).toBe(false);
      expect(rivalHasLeft(def.id, { ...base, defeatedTrainers: [def.id] })).toBe(true);
      expect(rivalHasLeft(def.id, { ...base, storyFlags: [def.grantsFlag!] })).toBe(true);
      expect(rivalHasLeft(def.id, { ...base, storyFlags: [rivals[0].grantsFlag!] })).toBe(false);
    });
  }

  for (const result of ["win", "loss"]) {
    test(`${def.id}: ${result} shows a parting shot, then runs from the battle spot`, async () => {
      const game = Object.create(MonsterGame.prototype) as any;
      const anchor = new Group();
      anchor.position.set(3, 0, 4);
      const npc = { actor: { anchor, setWalking() {}, setFacing() {}, setAlert() {}, playEmote() {}, update() {} } };
      let dialogue: any;
      const actions: unknown[] = [];
      Object.assign(game, {
        state: normalizeMonsterSave({ profileId: "scout", gender: i === 1 ? "girl" : "boy" }),
        battle: { trainer: { npc, def }, wild: { actor: { anchor: new Group() } } },
        ui: { setModeVisibility() {}, showDialogue(d: unknown) { dialogue = d; } },
        client: { async sendAction(state: object, action: unknown) { actions.push(action); return { state: { ...state, storyFlags: [def.grantsFlag] } }; } },
        camYaw: 0, camLookTarget: new Vector3(), positionOrbitCamera() {},
        world: { resolveWorldPosition(v: Vector3) {
          // One approach begins inside a hidden prop with only the left side clear.
          if (i === 1) v.x = Math.min(v.x, 2);
        } },
        elapsed: 0, vfx: { spawnDustPuff() {} }, keys: new Set(),
      });
      const done = game.playRivalExit(result);
      await Promise.resolve();
      expect(actions).toEqual(result === "loss" ? [{ type: "set_flag", flagId: def.grantsFlag }] : []);
      expect(dialogue.speaker).toBe(i === 1 ? "Briar" : "Flint");
      expect(dialogue.required).toBe(true);
      expect(dialogue.lines[1]).toBeTruthy();
      const start = anchor.position.clone();
      game.updateBattle(0.05);
      expect(anchor.position.equals(start)).toBe(true);
      dialogue.onClose();
      game.updateBattle(0.05);
      game.updateBattle(0.05);
      expect(anchor.visible).toBe(true);
      expect(anchor.position.distanceTo(start)).toBeGreaterThan(0);
      for (let j = 0; j < 50 && anchor.visible; j++) game.updateBattle(0.05);
      expect(anchor.visible).toBe(false);
      expect(Math.hypot(anchor.position.x - start.x, anchor.position.z - start.z)).toBeGreaterThan(5);
      await done;
    });
  }
}
test("a knockout with a replacement on either side does not end the encounter", async () => {
  const def = rivals[0];
  const lead = createOwnedMonster("emberfox", 12, "first", { inParty: true, partySlot: 0 });
  const ally = createOwnedMonster("dewshell", 10, "second", { inParty: true, partySlot: 1 });
  const events: string[] = [];
  const game = Object.create(MonsterGame.prototype) as any;
  Object.assign(game, {
    mode: "battle",
    state: { monsters: [lead, ally], gender: "boy" },
    battle: { playerMonsterId: lead.id, trainer: { def, team: def.team, teamIndex: 0 },
      wild: { spec: def.team[0], pos: new Vector3(), actor: { anchor: new Group() } } },
    vfx: { spawnDustPuff() {} }, renderBattleHud() {}, waitMs() {},
    awardAndAnimateKoXp: () => ({ completed: true }), promptPreSendoutSwitch() {},
    sendOutNextTrainerMember: () => events.push("next opponent"),
    openBattlePartyPicker: () => events.push("replacement"),
    playRivalExit: () => events.push("exit"),
  });
  await game.handleBattleVictory();
  lead.hp = 0;
  await game.handlePlayerFaint();
  expect(events).toEqual(["next opponent", "replacement"]);
});
