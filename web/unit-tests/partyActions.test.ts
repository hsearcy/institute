import { describe, expect, test } from "bun:test";
import { createOwnedMonster, getActiveMonsterMoves } from "@institute/shared";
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

  test("field catch auto-joins party without sending sendToCamp", async () => {
    const { game, actions, messages } = fixture();
    const starter = createOwnedMonster("emberfox", 5, "m_starter", { inParty: true, partySlot: 0 });
    const caught = createOwnedMonster("twigkin", 4, "m_caught", { inParty: true, partySlot: 1 });
    game.state = {
      monsters: [starter],
      storyFlags: ["first_capture_tutorial_done"],
    };
    game.firstHuntTutorial = null;
    game.tamer = { playAction: () => {} };
    game.partner = { playAction: () => {} };
    game.enterExploreMode = async () => {};
    game.ui.setExploreTutorialOverlay = () => {};

    let modalOpts: any;
    let finishModal: ((nickname: string, swapIntoSlot?: number | null) => Promise<void>) | null = null;
    game.ui.showCatchNicknameModal = (_mon: any, onDone: any, opts: any) => {
      finishModal = onDone;
      modalOpts = opts;
    };
    game.client.sendAction = async (state: any, action: any) => {
      actions.push(action);
      if (action.type === "catch") {
        return {
          state: { ...state, monsters: [...state.monsters, caught] },
          meta: { monster: caught },
        };
      }
      return { state };
    };

    const target = {
      active: true,
      respawnTimer: 0,
      spec: { speciesId: "twigkin", level: 4 },
      actor: { anchor: { visible: true }, setCaptured: () => {} },
    };
    await game.completeCatch(target, true);

    expect(actions[0]).toEqual({
      type: "catch",
      speciesId: "twigkin",
      level: 4,
      usedOrb: true,
    });
    expect("sendToCamp" in actions[0]).toBe(false);
    expect(modalOpts?.party).toBeUndefined();

    await finishModal!("Sparky", null);
    expect(actions.map((a) => a.type)).toEqual(["catch", "nickname"]);
    expect(messages[0]).toBe("Sparky joined your party!");
  });

  test("full-party field catch swaps into chosen slot away from camp", async () => {
    const { game, actions, messages } = fixture();
    const party = [
      createOwnedMonster("emberfox", 6, "m0", { nickname: "Blaze", inParty: true, partySlot: 0 }),
      createOwnedMonster("dewshell", 5, "m1", { inParty: true, partySlot: 1 }),
      createOwnedMonster("twigkin", 5, "m2", { inParty: true, partySlot: 2 }),
      createOwnedMonster("galeblade", 5, "m3", { inParty: true, partySlot: 3 }),
      createOwnedMonster("gritclaw", 5, "m4", { inParty: true, partySlot: 4 }),
      createOwnedMonster("brimhorn", 5, "m5", { inParty: true, partySlot: 5 }),
    ];
    const caught = createOwnedMonster("glimstar", 6, "m_caught", { inParty: false, partySlot: null });
    game.state = {
      monsters: party,
      storyFlags: ["first_capture_tutorial_done"],
    };
    game.firstHuntTutorial = null;
    game.tamer = { playAction: () => {} };
    game.partner = { playAction: () => {} };
    game.enterExploreMode = async () => {};
    game.ui.setExploreTutorialOverlay = () => {};

    let leadRefreshes = 0;
    game.ensureLeadPartnerActor = async () => {
      leadRefreshes += 1;
    };

    let modalOpts: any;
    let finishModal: ((nickname: string, swapIntoSlot?: number | null) => Promise<void>) | null = null;
    game.ui.showCatchNicknameModal = (_mon: any, onDone: any, opts: any) => {
      finishModal = onDone;
      modalOpts = opts;
    };
    game.client.sendAction = async (state: any, action: any) => {
      actions.push(action);
      if (action.type === "catch") {
        return {
          state: { ...state, monsters: [...state.monsters, caught] },
          meta: { monster: caught },
        };
      }
      return { state };
    };

    const target = {
      active: true,
      respawnTimer: 0,
      spec: { speciesId: "glimstar", level: 6 },
      actor: { anchor: { visible: true }, setCaptured: () => {} },
    };
    await game.completeCatch(target, true);

    expect(modalOpts?.party).toHaveLength(6);
    await finishModal!("Luna", 0);

    expect(actions.map((a) => a.type)).toEqual(["catch", "nickname", "swap_party"]);
    expect(actions[2]).toEqual({
      type: "swap_party",
      monsterId: caught.id,
      slot: 0,
    });
    expect(leadRefreshes).toBe(1);
    expect(messages[0]).toBe("Luna joined your party! Blaze headed to camp.");
  });

  test("battle hotkeys trigger moves and orb, and ignore input during math gate or busy", () => {
    const { game } = fixture();
    const lead = createOwnedMonster("emberfox", 12, "m_lead", { inParty: true, partySlot: 0 });
    const ally = createOwnedMonster("dewshell", 10, "m_ally", { inParty: true, partySlot: 1 });
    const moves = getActiveMonsterMoves(lead);
    const triggeredMoves: string[] = [];
    let orbCount = 0;
    let partyOpens = 0;
    let flees = 0;
    let mathOpen = false;

    game.mode = "battle";
    game.keys = new Set();
    game.sound = { unlock: () => {} };
    game.state = { monsters: [lead, ally], orbs: 3 };
    game.battle = {
      playerMonsterId: lead.id,
      busy: false,
      trainer: undefined,
      tutorialLock: null,
    };
    game.battleVictoryContinue = null;
    game.compassActivating = null;
    game.blackoutInProgress = false;
    game.ui = {
      isBlackoutActive: () => false,
      isDialogueOpen: () => false,
      isExplorerMenuOpen: () => false,
      isWorldMapOpen: () => false,
      isQuestJournalOpen: () => false,
      isIdeaOpen: () => false,
      isShopOpen: () => false,
      isPartyOpen: () => false,
      isMathGateOpen: () => mathOpen,
      isAnyOverlayOpen: () => false,
    };
    game.triggerBattleMove = (mv: any) => { triggeredMoves.push(mv.id); };
    game.triggerBattleOrb = () => { orbCount += 1; };
    game.openBattlePartyPicker = () => { partyOpens += 1; };
    game.fleeBattle = () => { flees += 1; };

    const press = (code: string) => {
      let prevented = false;
      game.handleKeyDown({
        code,
        target: null,
        preventDefault: () => { prevented = true; },
      } as unknown as KeyboardEvent);
      return prevented;
    };

    expect(press("Digit1")).toBe(true);
    expect(press("Numpad2")).toBe(moves.length >= 2);
    expect(press("KeyQ")).toBe(true);
    expect(press("KeyP")).toBe(true);
    expect(press("KeyR")).toBe(true);
    expect(triggeredMoves).toEqual(moves.slice(0, 2).map((m) => m.id));
    expect([orbCount, partyOpens, flees]).toEqual([1, 1, 1]);

    // Blocked while Math Gate is open
    mathOpen = true;
    expect(press("Digit1")).toBe(false);
    expect(press("KeyQ")).toBe(false);
    expect(triggeredMoves).toHaveLength(Math.min(2, moves.length));
    expect(orbCount).toBe(1);

    // Blocked while battle is busy
    mathOpen = false;
    game.battle.busy = true;
    expect(press("Digit1")).toBe(false);
    expect(press("KeyQ")).toBe(false);
    expect(triggeredMoves).toHaveLength(Math.min(2, moves.length));
    expect(orbCount).toBe(1);
  });

  test("renameFromParty renames active and camp Wildlings away from camp and clears nicknames cleanly", async () => {
    const { game, actions, messages } = fixture();
    const active = createOwnedMonster("emberfox", 6, "m_active", { inParty: true, partySlot: 0 });
    const reserve = createOwnedMonster("twigkin", 4, "m_reserve", { inParty: false, partySlot: null });
    game.state = { monsters: [active, reserve] };

    const popPitches: number[] = [];
    let hudSyncs = 0;
    const partyRerenders: any[] = [];
    game.sound = { playUiPop: (pitch: number) => popPitches.push(pitch) };
    game.syncExploreHud = () => { hudSyncs += 1; };
    game.ui.isPartyOpen = () => true;
    game.ui.showPartyMenu = (_state: any, opts: any) => partyRerenders.push(opts);
    game.client.sendAction = async (state: any, action: any) => {
      actions.push(action);
      if (action.type === "nickname") {
        const clean = String(action.nickname ?? "").trim().slice(0, 24);
        return {
          state: {
            ...state,
            monsters: state.monsters.map((m: any) =>
              m.id === action.monsterId ? { ...m, nickname: clean || undefined } : m,
            ),
          },
        };
      }
      return { state };
    };

    // Rename active party Wildling while away from camp
    await game.renameFromParty(active.id, "  Blaze  ");
    // Rename camp reserve Wildling while away from camp
    await game.renameFromParty(reserve.id, "Sprout");
    // Clear nickname back to species name
    await game.renameFromParty(active.id, "   ");

    expect(actions).toEqual([
      { type: "nickname", monsterId: active.id, nickname: "Blaze" },
      { type: "nickname", monsterId: reserve.id, nickname: "Sprout" },
      { type: "nickname", monsterId: active.id, nickname: "" },
    ]);
    expect(game.state.monsters.find((m: any) => m.id === active.id)?.nickname).toBeUndefined();
    expect(game.state.monsters.find((m: any) => m.id === reserve.id)?.nickname).toBe("Sprout");
    expect(popPitches).toEqual([1.2, 1.2, 1.2]);
    expect(messages).toEqual([
      "Renamed to Blaze!",
      "Renamed to Sprout!",
      "Restored name to Emberfox!",
    ]);
    expect(hudSyncs).toBe(3);
    expect(partyRerenders).toEqual([
      { mode: "explore", canManageRoster: false },
      { mode: "explore", canManageRoster: false },
      { mode: "explore", canManageRoster: false },
    ]);
  });
});
