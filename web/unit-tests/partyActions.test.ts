import { describe, expect, test } from "bun:test";
import { MonsterGame } from "../src/monsters/MonsterGame";

function fixture() {
  const game = Object.create(MonsterGame.prototype) as any;
  const actions: any[] = [];
  const messages: string[] = [];
  game.state = { monsters: [{ id: "reserve", inParty: false }, { id: "active", inParty: true }] };
  game.mode = "explore";
  game.activeZoneId = "r1_sunmeadow";
  game.tamerPos = { x: 0, z: 0 };
  game.world = { campfires: [{ x: 10, z: 10 }] };
  game.client = { sendAction: async (state: any, action: any) => { actions.push(action); return { state }; } };
  game.ui = { toast: (text: string) => messages.push(text), isPartyOpen: () => false, showBestiary: () => {} };
  game.ensureLeadPartnerActor = async () => {};
  game.refreshMeadowPasture = async () => {};
  game.syncExploreHud = () => {};
  return { game, actions, messages };
}

describe("party action paths", () => {
  test("blocks roster swaps and reserve lead shortcuts in the field", async () => {
    const { game, actions, messages } = fixture();
    await game.swapPartySlot("reserve", 1);
    await game.swapPartySlot("active", null);
    await game.swapLead("reserve");
    await game.handleBestiaryAction("makeLead", game.state.monsters[0]);
    expect(actions).toEqual([]);
    expect(messages).toHaveLength(4);
  });
  test("permits roster swaps at camp and town but not during battle", async () => {
    const { game, actions } = fixture();
    game.tamerPos = { x: 10, z: 10 };
    await game.swapPartySlot("reserve", 1);
    game.tamerPos = { x: 0, z: -40 };
    await game.swapPartySlot("active", null);
    game.mode = "battle";
    await game.swapPartySlot("reserve", 1);
    expect(actions.map((a) => a.type)).toEqual(["swap_party", "swap_party"]);
  });
  test("campfire menu offers rest, party and leave as separate choices", () => {
    const { game } = fixture();
    let menu: any;
    let healed = 0;
    let opened = 0;
    game.keys = new Set(["w"]);
    game.ui.showDialogue = (value: any) => { menu = value; };
    game.healAtCampfire = () => { healed++; };
    game.openPartyMenu = () => { opened++; };
    game.openCampfireMenu("Test");
    expect([...game.keys]).toEqual([]);
    expect(menu.actions.map((a: any) => a.label)).toEqual(["Rest and Heal", "Manage Party", "Leave"]);
    menu.actions[1].onClick();
    menu.actions[0].onClick();
    menu.actions[2].onClick();
    expect([opened, healed]).toEqual([1, 1]);
  });
  test("party viewing and battle switches stay available away from camp", () => {
    const { game } = fixture();
    const menus: any[] = [];
    const picked: any[] = [];
    game.keys = new Set();
    game.sound = { playUiPop: () => {} };
    game.ui.showPartyMenu = (_state: any, opts: any) => menus.push(opts);
    game.openPartyMenu();
    expect(menus[0]).toMatchObject({ mode: "explore", canManageRoster: false });
    game.battle = { playerMonsterId: "active", busy: false };
    game.triggerBattleSwap = (id: string, mustChoose: boolean) => picked.push([id, mustChoose]);
    game.openBattlePartyPicker(false);
    expect(menus[1].mode).toBe("battle");
    menus[1].onBattlePick("active");
    expect(picked).toEqual([["active", false]]);
  });
});
