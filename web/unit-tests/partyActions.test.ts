import { describe, expect, test } from "bun:test";
import { createOwnedMonster, getActiveMonsterMoves, getPartyMonsters, monsterXpForNextLevel } from "@institute/shared";
import { MathGateClient } from "../src/monsters/MathGateClient";
import { MonsterGame } from "../src/monsters/MonsterGame";

test("a wild win keeps the victory tune through XP and restores the map on Continue", async () => {
  const game = Object.create(MonsterGame.prototype);
  const lead = createOwnedMonster("galeblade", 12, "blade");
  const zones: string[] = [];
  game.state = { monsters: [lead] };
  game.mode = "battle";
  game.tamerPos = { x: 0, z: 0 };
  game.battle = { playerMonsterId: lead.id, wild: {
    spec: { speciesId: lead.speciesId, level: 5 }, actor: { anchor: {} },
  } };
  game.vfx = { spawnDustPuff() {} };
  game.sound = {
    setBattleDuck() {}, isMusicMuted: () => false,
    setMusicZone: (zone: string) => zones.push(zone),
  };
  game.awardAndAnimateKoXp = async (opts: any) => {
    opts.onActionResolved();
    game.syncMusicZone();
    expect(zones).toEqual(["victory", "victory"]);
    return { completed: true };
  };
  game.enterExploreMode = async () => {
    game.mode = "explore";
    game.syncMusicZone();
  };
  await game.handleBattleVictory();
  expect(zones.at(-1)).toBe("valley");
});

test("buff text and effects reflect only the stages actually gained", () => {
  const { game } = fixture();
  const player = createOwnedMonster("galeblade", 12, "blade");
  const sounds: string[] = [];
  game.battle = { playerAtkStage: 4, playerDefStage: 3, wild: { actor: { getWorldCenter: () => null } } };
  game.partner = { anchor: {}, playAction: (_: string, opts: any) => opts.onTrigger() };
  game.vfx = { spawnChargeAura() {}, spawnHealBurst() {} };
  game.sound = { playSpellCharge() {}, playBuff: (stat: string) => sounds.push(stat) };
  game.renderBattleHud = () => {};
  const cast = () => game.executePlayerAttack(player, { name: "Focus", power: 0, effect: { atkStageDelta: 1, defStageDelta: 2 } });
  cast();
  expect(game.battle.statusText).toContain("Attack is already at max! Defense rose!");
  expect(game.battle.playerDefStage).toBe(4);
  cast();
  expect(game.battle.statusText).toContain("Defense is already at max!");
  expect(sounds).toEqual(["def"]);
  expect(game.battle.pendingCounterTimer).toBeGreaterThan(0);
});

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

test("battle tonic locks one turn, keeps the pending question and uses the switched partner", async () => {
  const { game, actions } = fixture();
  const ally = createOwnedMonster("burrpup", 12, "one", { inParty: true, partySlot: 0 });
  const active = createOwnedMonster("galeblade", 12, "two", { inParty: true, partySlot: 1 });
  ally.hp = 7;
  game.state = { monsters: [ally, active], tonics: 1 };
  game.mode = "battle";
  const pendingMath = { problem: { id: 3 } };
  game.battle = { busy: false, playerMonsterId: active.id, pendingMath };
  game.renderBattleHud = () => {};
  game.sound = { playHeal() {} };
  game.vfx = { spawnHealBurst() {} };
  let picks = 0;
  game.ui.chooseTonic = async () => ++picks === 1 ? null : "tonic";
  await game.useBattleTonic();
  expect(picks).toBe(0);
  active.hp = 10;
  await game.useBattleTonic();
  expect(game.battle.busy).toBe(false);
  expect(actions).toHaveLength(0);
  game.client.sendAction = async (state: any, action: any) => {
    actions.push(action);
    return { state: { ...state, tonics: 0, monsters: [ally, { ...active, hp: 70 }] }, meta: { healed: 60 } };
  };
  await Promise.all([game.useBattleTonic(), game.useBattleTonic()]);
  expect(actions).toHaveLength(1);
  expect(actions[0]).toMatchObject({ type: "use_tonic", monsterId: active.id, tonic: "tonic", partyHp: { [ally.id]: 7, [active.id]: 10 } });
  expect(game.battle.pendingMath).toBe(pendingMath);
  expect(game.battle.busy).toBe(true);
  expect(game.battle.pendingCounterTimer).toBeGreaterThan(0);
  expect(game.battle.statusText).toContain("60 HP");
});

test("an unconfirmed tonic never restores old HP or costs a battle turn", async () => {
  const { game } = fixture();
  const mon = createOwnedMonster("burrpup", 12, "one", { inParty: true, partySlot: 0 });
  mon.hp = 7;
  game.state = { monsters: [mon], tonics: 1 };
  game.mode = "battle";
  game.battle = { busy: false, playerMonsterId: mon.id };
  game.renderBattleHud = () => {};
  game.ui.chooseTonic = async () => "tonic";
  game.client.sendAction = async () => ({ state: { monsters: [{ ...mon, hp: mon.maxHp }] }, meta: { healed: 0 } });
  await game.useBattleTonic();
  expect(game.getBattlePlayer().hp).toBe(7);
  expect(game.battle.busy).toBe(false);
  game.client.sendAction = async () => { throw new Error("offline"); };
  await game.useBattleTonic();
  expect(game.state.tonics).toBe(1);
  expect(game.battle.pendingCounterTimer).toBeUndefined();
  expect(game.battle.busy).toBe(false);
});

describe("party action paths", () => {
  test("I don't know replaces the question without spending the move or orb", async () => {
    const { game } = fixture();
    game.battle = { busy: false, streak: 2, wild: { spec: { speciesId: "puffowl" } } };
    game.state.orbs = 1;
    game.getBattlePlayer = () => game.state.monsters[1];
    game.renderBattleHud = () => {};
    let gate: any, served = 0, attacks = 0;
    const recorded: number[] = [];
    game.client.nextProblem = async () => ({ id: ++served });
    game.client.recordAttempt = game.client.recordSkip = (p: any) => recorded.push(p.id);
    game.ui.showMathGate = (opts: any) => { gate = opts; };
    game.sound = { playMathCorrect() {} };
    game.executePlayerAttack = () => { attacks++; };
    await game.triggerBattleOrb();
    const orb = gate.actionLabel;
    gate.onRecordSkip(gate.problem);
    await gate.onResolve({ usedWalkthrough: true, skipped: true, answer: -1 });
    expect(gate.actionLabel).toBe(orb);
    expect(gate.problem.id).toBe(2);
    expect(game.state.orbs).toBe(1);
    gate.onCancel({ wrongCount: 1, lastWrongNum: 7, aided: true, elapsedMs: 600 });
    await game.triggerBattleMove({ name: "Peck" });
    expect(gate.problem.id).toBe(2);
    await gate.onResolve({ usedWalkthrough: true, skipped: true, answer: 7 });
    expect(gate.problem.id).toBe(3);
    expect(gate.progress).toBeUndefined();
    expect(game.battle.streak).toBe(2);
    expect(game.battle.busy).toBe(true);
    expect(attacks).toBe(0);
    expect(recorded).toEqual([1, 2]);
    gate.onResolve({ correct: true });
    expect(attacks).toBe(1);
    expect(recorded).toEqual([1, 2, 3]);
  });

  test("Back keeps the battle question across moves and orbs until resolved", async () => {
    const { game } = fixture();
    const battle = () => ({ busy: false, streak: 0, wild: { spec: { speciesId: "puffowl" } } });
    game.battle = battle();
    game.state.orbs = 1;
    game.getBattlePlayer = () => game.state.monsters[1];
    game.renderBattleHud = () => {};
    game.sound = { playMathCorrect() {} };
    let served = 0;
    let gate: any;
    const attempts: number[] = [];
    game.client.nextProblem = async () => ({ id: ++served });
    game.client.recordAttempt = (problem: any) => attempts.push(problem.id);
    game.ui.showMathGate = (opts: any) => { gate = opts; };
    game.executePlayerAttack = (_player: any, move: any) => {
      expect(move.name).toBe("Gust Wing");
      game.battle.busy = false;
    };
    await game.triggerBattleMove({ name: "Peck" });
    const original = gate.problem;
    const progress = { wrongCount: 1, aided: true, lastWrongNum: 7, elapsedMs: 400 };
    gate.onCancel(progress);
    await game.triggerBattleOrb();
    expect(gate.problem).toBe(original);
    expect(gate.progress).toEqual(progress);
    gate.onCancel(progress);
    await game.triggerBattleMove({ name: "Gust Wing" });
    expect(gate.problem).toBe(original);
    expect(served).toBe(1);
    expect(attempts).toEqual([]);
    gate.onResolve({ correct: true });
    expect(attempts).toEqual([1]);
    await game.triggerBattleOrb();
    expect(gate.problem.id).toBe(2);
    gate.onCancel();
    game.battle = battle();
    await game.triggerBattleMove({ name: "Peck" });
    expect(gate.problem.id).toBe(3);
  });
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
  test("Beacon Town party healing works inside the walls and never in battle or the field", () => {
    const { game } = fixture();
    let menu: any;
    let heals = 0;
    game.ui.showPartyMenu = (_state: any, opts: any) => { menu = opts; };
    game.healAtCampfire = () => { heals++; };
    for (const [x, z] of [[0, -25], [-34, -40], [10, -37]]) {
      game.tamerPos = { x, z };
      game.showExplorePartyMenu();
      menu.onRest();
    }
    expect(heals).toBe(3);
    game.mode = "battle";
    menu.onRest();
    expect(heals).toBe(3);
    game.mode = "explore";
    for (const [x, z] of [[0, -20], [31, -40], [-39, -40], [0, -70]]) {
      game.tamerPos = { x, z };
      game.showExplorePartyMenu();
      expect(menu.onRest).toBeUndefined();
    }
    game.activeZoneId = "r2_driftglass";
    game.tamerPos = { x: 0, z: -40 };
    game.showExplorePartyMenu();
    expect(menu.onRest).toBeUndefined();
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
      isWorkshopPickerOpen: () => false,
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

    // The rival gets a last word before the loss fade. Only dialogue can take input.
    game.blackoutInProgress = true;
    game.rivalExit = () => {};
    game.ui.isDialogueOpen = () => true;
    game.ui.handleDialogueKeyDown = (e: KeyboardEvent) => e.preventDefault();
    expect(press("Enter")).toBe(true);
    game.ui.isDialogueOpen = () => false;
    expect(press("Digit1")).toBe(false);
    game.rivalExit = null;
    game.blackoutInProgress = false;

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

  test("reordering active party slots works anywhere in explore mode while camp swaps remain blocked in the field", async () => {
    const { game, actions, messages } = fixture();
    const m0 = createOwnedMonster("emberfox", 6, "active0", { nickname: "Blaze", inParty: true, partySlot: 0 });
    const m1 = createOwnedMonster("dewshell", 5, "active1", { nickname: "Bubbles", inParty: true, partySlot: 1 });
    const m2 = createOwnedMonster("twigkin", 5, "active2", { nickname: "Sprout", inParty: true, partySlot: 2 });
    const reserve = createOwnedMonster("glimstar", 4, "reserve0", { inParty: false, partySlot: null });
    game.state = { monsters: [m0, m1, m2, reserve] };

    const client = Object.create(MathGateClient.prototype) as any;
    const popPitches: number[] = [];
    let leadRefreshes = 0;
    let pastureRefreshes = 0;
    let partyRerenders = 0;
    game.sound = { playUiPop: (pitch: number) => popPitches.push(pitch) };
    game.ensureLeadPartnerActor = async () => { leadRefreshes += 1; };
    game.refreshMeadowPasture = async () => { pastureRefreshes += 1; };
    game.ui.isPartyOpen = () => true;
    game.ui.showPartyMenu = () => { partyRerenders += 1; };
    game.client.sendAction = async (state: any, action: any) => {
      actions.push(action);
      return client.applyOfflineAction(state, action);
    };

    // Camp reserve -> party and active -> camp are still blocked in the field
    await game.swapPartySlot("reserve0", 1);
    await game.swapPartySlot("active1", null);
    expect(actions).toEqual([]);
    expect(messages).toHaveLength(2);

    // Non-lead active reorder (slot 1 <-> slot 2) works away from camp without reloading lead actor
    await game.swapPartySlot("active1", 2);
    expect(actions).toEqual([{ type: "swap_party", monsterId: "active1", slot: 2 }]);
    expect(leadRefreshes).toBe(0);
    expect(pastureRefreshes).toBe(0);
    expect(messages[2]).toBe("Swapped party order!");

    // Active reorder into slot 0 (new lead) works away from camp and refreshes lead actor
    await game.swapPartySlot("active2", 0);
    expect(actions[1]).toEqual({ type: "swap_party", monsterId: "active2", slot: 0 });
    expect(leadRefreshes).toBe(1);
    expect(pastureRefreshes).toBe(0);
    expect(popPitches).toEqual([1.2, 1.2]);
    expect(messages[3]).toBe("Sprout is now leading your party!");
    expect(partyRerenders).toBe(2);
    expect(getPartyMonsters(game.state).map((m) => [m.id, m.partySlot])).toEqual([
      ["active2", 0],
      ["active0", 1],
      ["active1", 2],
    ]);
  });

  test("MathGateClient swap_party swaps slot 5 and slot 0 1-for-1 cleanly", () => {
    const client = Object.create(MathGateClient.prototype) as any;
    const party = [
      createOwnedMonster("emberfox", 6, "slot0", { inParty: true, partySlot: 0 }),
      createOwnedMonster("dewshell", 5, "slot1", { inParty: true, partySlot: 1 }),
      createOwnedMonster("twigkin", 5, "slot2", { inParty: true, partySlot: 2 }),
      createOwnedMonster("galeblade", 5, "slot3", { inParty: true, partySlot: 3 }),
      createOwnedMonster("gritclaw", 5, "slot4", { inParty: true, partySlot: 4 }),
      createOwnedMonster("brimhorn", 5, "slot5", { inParty: true, partySlot: 5 }),
    ];
    const state = { monsters: party, updatedAt: 0 };

    const { state: swapped } = client.applyOfflineAction(state, {
      type: "swap_party",
      monsterId: "slot5",
      slot: 0,
    });

    expect(getPartyMonsters(swapped).map((m) => [m.id, m.partySlot])).toEqual([
      ["slot5", 0],
      ["slot1", 1],
      ["slot2", 2],
      ["slot3", 3],
      ["slot4", 4],
      ["slot0", 5],
    ]);
  });

  test("trainer mid-KO sends award_battle_xp for both swapped-in participants, resets participants, and flushes deferred rewards on final KO", async () => {
    const { game, actions } = fixture();
    const offlineClient = Object.create(MathGateClient.prototype) as any;

    const lead = createOwnedMonster("emberfox", 5, "m_lead", { inParty: true, partySlot: 0 });
    lead.xp = Math.max(0, monsterXpForNextLevel(5) - 10); // 50 split XP pushes Lv. 5 Emberfox past Lv. 6!
    const ally = createOwnedMonster("dewshell", 5, "m_ally", { inParty: true, partySlot: 1 });

    game.mode = "battle";
    game.state = {
      profileId: "test_profile",
      name: "Alex",
      gender: "boy",
      orbs: 5,
      coins: 0,
      xpBerries: 0,
      tonics: 0,
      battlesWon: 0,
      badges: [],
      defeatedTrainers: [],
      storyFlags: [],
      chestsOpened: [],
      collectedItems: [],
      claimedQuests: [],
      monsters: [lead, ally],
      updatedAt: 0,
    };

    const victoryBanners: Array<{ title: string; subtitle?: string }> = [];
    const promptedMoves: Array<{ monsterId: string; moveIds: string[] }> = [];
    const promptedEvos: string[] = [];
    let nextMembersSent = 0;

    game.waitMs = async () => {};
    game.animateBattleXpSegment = async () => {};
    game.applyBattleStance = () => {};
    game.executeWildCounterattack = () => {};
    game.renderBattleHud = () => {};
    game.hasCaughtSpecies = () => false;
    game.partnerPos = { x: 0, y: 0, z: 0 };
    game.tamer = { playAction: () => {} };
    game.partner = { playAction: () => {} };
    game.vfx = { spawnDustPuff: () => {}, spawnHealBurst: () => {} };
    const zones: string[] = [];
    let closeTrainer!: () => void;
    game.activeZoneId = "r2_driftglass";
    game.sound = {
      isMusicMuted: () => false,
      setMusicZone: (zone: string) => zones.push(zone),
      setBattleDuck: () => {},
      playLevelUp: () => {},
      playVictory: () => {},
      playMathCorrect: () => {},
      playXpTick: () => {},
      playUiPop: () => {},
    };
    game.ui = {
      renderBattleHud: (hud: any) => {
        if (hud.victoryBanner) victoryBanners.push(hud.victoryBanner);
      },
      setBattleVictoryBanner: (banner: any) => {
        victoryBanners.push(banner);
        if (banner.canContinue && banner.onContinue) {
          banner.onContinue();
        } else if (Array.isArray(banner.actions) && banner.actions.length > 0) {
          // Click "Keep ..." on the Shift prompt so ally stays active for the reset assertion
          banner.actions[1]?.onClick();
        }
      },
      updateBattleXpBar: () => {},
      resetBattleHpGhosts: () => {},
      showDialogue: (dialogue: any) => { closeTrainer = dialogue.onClose; },
    };
    game.enterExploreMode = async () => {
      game.battle = null;
      game.mode = "explore";
    };
    game.promptPendingMovesToLearn = async (monsterId: string, moves: any[]) => {
      promptedMoves.push({ monsterId, moveIds: moves.map((m) => m.id) });
    };
    game.promptPendingEvolution = async (evo: any) => {
      promptedEvos.push(evo.monsterId);
    };

    const trainerDef = {
      id: "tr_test",
      displayName: "Ranger Test",
      portraitId: "trainer_scout",
      title: "Scout",
      rewardCoins: 40,
      victoryLine: "Great match!",
    };
    const team = [
      { speciesId: "twigkin", level: 6 },
      { speciesId: "brimhorn", level: 7 },
    ];
    const makeWild = (speciesId: string, level: number) => ({
      spec: { id: `tr_${speciesId}`, speciesId, level },
      actor: { anchor: { visible: true } },
      pos: { clone: () => ({ x: 1, y: 0, z: 1 }) },
      yaw: 0,
      active: true,
      respawnTimer: 0,
    });

    game.battle = {
      wild: makeWild("twigkin", 6),
      playerMonsterId: lead.id,
      wildHp: 40,
      wildMaxHp: 40,
      streak: 1,
      busy: false,
      statusText: "",
      playerAtkStage: 0,
      playerDefStage: 0,
      wildAtkStage: 0,
      wildDefStage: 0,
      trainer: {
        def: trainerDef,
        npc: { actor: { playEmote: () => {} } },
        team,
        teamIndex: 0,
      },
      participants: new Set([lead.id]),
      deferredPendingMoves: [],
      deferredEvolutions: [],
    };

    const fakePendingEvo = {
      monsterId: lead.id,
      fromSpeciesId: "emberfox",
      toSpeciesId: "flaremane",
      atLevel: 10,
    };
    const fakePendingMove = {
      id: "ember_nova",
      name: "Ember Nova",
      element: "fire",
      power: 55,
      slot: "power",
      category: "damage",
      description: "Test move",
    };

    game.client.sendAction = async (state: any, action: any) => {
      actions.push(action);
      const res = offlineClient.applyOfflineAction(state, action);
      if (action.type === "award_battle_xp" && Array.isArray(res.meta?.xpAwards)) {
        res.meta.xpAwards = res.meta.xpAwards.map((entry: any) =>
          entry.monsterId === lead.id
            ? {
                ...entry,
                learnedMoves: [getActiveMonsterMoves(lead)[0]],
                pendingMovesToLearn: [fakePendingMove],
                pendingEvolution: fakePendingEvo,
              }
            : entry,
        );
      }
      return res;
    };

    game.sendOutNextTrainerMember = async (tr: any) => {
      nextMembersSent += 1;
      tr.teamIndex += 1;
      const next = tr.team[tr.teamIndex];
      game.battle.wild = makeWild(next.speciesId, next.level);
      game.battle.wildHp = 50;
      game.battle.wildMaxHp = 50;
      game.battle.busy = false;
    };

    // 1. Voluntary battle swap adds ally to battle participants
    await game.triggerBattleSwap(ally.id, false);
    expect([...game.battle.participants]).toEqual([lead.id, ally.id]);
    expect(game.battle.playerMonsterId).toBe(ally.id);

    // 2. First trainer KO sends award_battle_xp for both participants and resets participants
    await game.handleBattleVictory();

    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      type: "award_battle_xp",
      leadMonsterId: ally.id,
      participantIds: [lead.id, ally.id],
      opponent: team[0],
    });
    expect(nextMembersSent).toBe(1);
    expect(victoryBanners.some((b: any) => b.canContinue && b.title.includes("Emberfox learned") && b.learnedMoves?.length)).toBe(true);
    expect([...game.battle.participants]).toEqual([ally.id]);
    expect(
      victoryBanners.some((b) => b.title === "Dewshell gained 110 XP!" &&
        b.subtitle === "Emberfox also got 110 XP!"),
    ).toBe(true);
    expect(
      victoryBanners.some((b) => b.title.includes("Emberfox learned") &&
        b.subtitle?.includes("Dewshell gained 110 XP! Emberfox also got 110 XP!")),
    ).toBe(true);
    expect(
      victoryBanners.some((b) => (b.subtitle ?? "").includes("Emberfox grew to Lv.")),
    ).toBe(true);
    expect(game.battle.deferredPendingMoves).toEqual([
      { monsterId: lead.id, moves: [fakePendingMove] },
    ]);
    expect(game.battle.deferredEvolutions).toEqual([fakePendingEvo]);

    // 3. Final trainer KO sends defeat_trainer with only the reset participant and the final opponent
    game.syncMusicZone();
    expect(zones).toEqual(["battle"]);
    await game.handleBattleVictory();
    game.syncMusicZone();
    expect(zones).toEqual(["battle", "victory", "victory"]);
    closeTrainer();
    expect(zones.at(-1)).toBe("coast");

    expect(actions).toHaveLength(2);
    expect(actions[1]).toMatchObject({
      type: "defeat_trainer",
      trainerId: "tr_test",
      leadMonsterId: ally.id,
      participantIds: [ally.id],
      opponent: team[1],
    });
    expect(promptedMoves).toEqual([{ monsterId: lead.id, moveIds: ["ember_nova"] }]);
    expect(promptedEvos).toEqual([lead.id]);
    expect(
      victoryBanners.some((b) => b.title === "Ranger Test's Twigkin was knocked out!"),
    ).toBe(true);
    expect(
      victoryBanners.some((b) => b.title === "Ranger Test's Brimhorn was knocked out!"),
    ).toBe(true);
  });

  test("pre-sendout Shift switch swaps cleanly for free, updates participants, and handlePlayerFaint announces knockout first", async () => {
    const { game } = fixture();
    const offlineClient = Object.create(MathGateClient.prototype) as any;

    const lead = createOwnedMonster("emberfox", 6, "m_lead", { inParty: true, partySlot: 0 });
    const ally = createOwnedMonster("dewshell", 6, "m_ally", { inParty: true, partySlot: 1 });

    game.mode = "battle";
    game.state = {
      profileId: "test_profile",
      name: "Alex",
      gender: "boy",
      orbs: 5,
      coins: 0,
      xpBerries: 0,
      tonics: 0,
      battlesWon: 0,
      badges: [],
      defeatedTrainers: [],
      storyFlags: [],
      chestsOpened: [],
      collectedItems: [],
      claimedQuests: [],
      monsters: [lead, ally],
      updatedAt: 0,
    };

    const banners: any[] = [];
    const partyMenuCalls: any[] = [];
    const reloadedActors: string[] = [];
    let counterattacks = 0;
    let nextMembersSent = 0;

    game.waitMs = async () => {};
    game.animateBattleXpSegment = async () => {};
    game.applyBattleStance = () => {};
    game.executeWildCounterattack = () => { counterattacks += 1; };
    game.ensureLeadPartnerActor = async (id: string) => { reloadedActors.push(id); };
    game.renderBattleHud = () => {};
    game.hasCaughtSpecies = () => false;
    game.partnerPos = { x: 0, y: 0, z: 0 };
    game.tamer = { playAction: () => {} };
    game.partner = { playAction: () => {} };
    game.vfx = { spawnDustPuff: () => {}, spawnHealBurst: () => {} };
    game.sound = {
      playLevelUp: () => {},
      playVictory: () => {},
      playMathCorrect: () => {},
      playXpTick: () => {},
      playUiPop: () => {},
    };
    game.ui = {
      renderBattleHud: (hud: any) => {
        if (hud.victoryBanner) banners.push(hud.victoryBanner);
      },
      setBattleVictoryBanner: (banner: any) => {
        banners.push(banner);
        if (Array.isArray(banner.actions) && banner.actions.length > 0) {
          // Click "Switch Wildling" on the pre-sendout Shift prompt
          banner.actions[0].onClick();
        }
      },
      showPartyMenu: (_state: any, opts: any) => {
        partyMenuCalls.push(opts);
        opts.onBattlePick(ally.id);
      },
      updateBattleXpBar: () => {},
      resetBattleHpGhosts: () => {},
    };
    game.client.sendAction = async (state: any, action: any) =>
      offlineClient.applyOfflineAction(state, action);

    const trainerDef = {
      id: "tr_shift",
      displayName: "Ranger Shift",
      portraitId: "trainer_scout",
      title: "Scout",
      rewardCoins: 40,
      victoryLine: "Nicely played!",
    };
    const team = [
      { speciesId: "twigkin", level: 5 },
      { speciesId: "brimhorn", level: 7 },
    ];
    game.battle = {
      wild: {
        spec: { id: "tr_twigkin", speciesId: "twigkin", level: 5 },
        actor: { anchor: { visible: true } },
        pos: { clone: () => ({ x: 1, y: 0, z: 1 }) },
        yaw: 0,
        active: true,
        respawnTimer: 0,
      },
      playerMonsterId: lead.id,
      wildHp: 35,
      wildMaxHp: 35,
      streak: 1,
      busy: false,
      statusText: "",
      playerAtkStage: 2,
      playerDefStage: 1,
      playerStatus: "burn",
      wildAtkStage: 0,
      wildDefStage: 0,
      trainer: {
        def: trainerDef,
        npc: { actor: { playEmote: () => {} } },
        team,
        teamIndex: 0,
      },
      participants: new Set([lead.id]),
      deferredPendingMoves: [],
      deferredEvolutions: [],
    };
    game.sendOutNextTrainerMember = async (tr: any) => {
      nextMembersSent += 1;
      tr.teamIndex += 1;
    };

    await game.handleBattleVictory();

    const shiftBanner = banners.find(
      (b) => b.title === "Ranger Shift is about to send out Brimhorn (Lv. 7)!",
    );
    expect(shiftBanner).toBeDefined();
    expect(shiftBanner.subtitle).toBe("Do you want to switch Wildlings?");
    expect(shiftBanner.actions.map((a: any) => a.label)).toEqual([
      "Switch Wildling",
      "Keep Emberfox",
    ]);
    expect(partyMenuCalls[0]).toMatchObject({
      mode: "battle",
      activeBattleId: lead.id,
      mustChoose: false,
      freeSwitch: true,
    });
    expect(game.battle.playerMonsterId).toBe(ally.id);
    expect(reloadedActors).toEqual([ally.id]);
    expect(game.battle.playerAtkStage).toBe(0);
    expect(game.battle.playerDefStage).toBe(0);
    expect(game.battle.playerStatus).toBeUndefined();
    expect(counterattacks).toBe(0);
    expect([...game.battle.participants]).toEqual([ally.id]);
    expect(nextMembersSent).toBe(1);

    // Verify handlePlayerFaint announces knockout before opening forced switch picker
    const hudStatuses: string[] = [];
    const forcedPickers: boolean[] = [];
    const waits: number[] = [];
    game.blackoutInProgress = false;
    game.waitMs = async (ms: number) => { waits.push(ms); };
    game.renderBattleHud = () => { hudStatuses.push(game.battle.statusText); };
    game.openBattlePartyPicker = (mustChoose: boolean) => { forcedPickers.push(mustChoose); };
    game.state.monsters = game.state.monsters.map((m: any) =>
      m.id === ally.id ? { ...m, hp: 0 } : m,
    );

    await game.handlePlayerFaint();

    expect(hudStatuses).toEqual(["Dewshell was knocked out!", "Choose your next Wildling!"]);
    expect(waits).toEqual([850]);
    expect(forcedPickers).toEqual([true]);
  });

  test("reordering into the first conscious slot when slot 0 is fainted refreshes the follower partner actor", async () => {
    const { game, messages } = fixture();
    const faintedLead = createOwnedMonster("emberfox", 8, "slot0_fainted", {
      inParty: true,
      partySlot: 0,
    });
    faintedLead.hp = 0;
    const gale = createOwnedMonster("galeblade", 8, "slot1_gale", {
      inParty: true,
      partySlot: 1,
    });
    const volt = createOwnedMonster("voltkit", 8, "slot2_volt", {
      inParty: true,
      partySlot: 2,
    });
    game.state = {
      ...game.state,
      monsters: [faintedLead, gale, volt],
    };
    game.partnerSpeciesId = "galeblade";
    game.partner = { playAction: () => {} };
    game.vfx = { spawnHealBurst: () => {} };

    let refreshCount = 0;
    game.ensureLeadPartnerActor = async () => {
      refreshCount += 1;
      const party = game.state.monsters
        .filter((m: any) => m.inParty)
        .sort((a: any, b: any) => (a.partySlot ?? 99) - (b.partySlot ?? 99));
      const effective = party.find((m: any) => m.hp > 0) ?? party[0];
      game.partnerSpeciesId = effective?.speciesId ?? null;
    };

    const offlineClient = new MathGateClient();
    game.client.sendAction = async (state: any, action: any) =>
      offlineClient.applyOfflineAction(state, action);

    // Drag Voltkit (slot 2) onto Galeblade (slot 1) while slot 0 is fainted
    await game.swapPartySlot(volt.id, 1);

    expect(refreshCount).toBe(1);
    expect(game.partnerSpeciesId).toBe("voltkit");
    expect(messages.at(-1)).toBe("Voltkit is now leading your party!");
  });
});
