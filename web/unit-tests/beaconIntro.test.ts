import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { MonsterGame } from "../src/monsters/MonsterGame";

function fixture() {
  const noop = () => {};
  const game = Object.create(MonsterGame.prototype) as any;
  Object.assign(game, {
    keys: new Set(), tamerPos: new Vector3(), tamerVel: new Vector3(),
    world: { shrinePos: new Vector3(0, 0, -40) }, npcs: [], wilds: [], starterShowcase: [],
    ui: { closeDialogue: noop, setModeVisibility: noop, toast: noop,
      showDialogue: (opts: unknown) => game.dialogue = opts },
    sound: { playUiPop: noop }, client: { setProfile: noop,
      sendAction: async (state: any, action: any) => { game.action = action; return { state }; } },
    loadZone: noop, loadTamer: noop, enterExploreMode: noop, syncStudioBounceLight: noop,
    setOverworldActorsVisible: noop, applyMood: noop, ensurePlazaStarters: noop,
  });
  return game;
}

test("Beacon welcome teaches controls and points to Ares only before the first partner", async () => {
  const game = fixture();
  const fresh = { profileId: "test", storyFlags: [], monsters: [] };
  await game.enterProfile(fresh);
  const text = game.dialogue.lines.join(" ");
  for (const hint of ["W", "?", "press E", "Professor Ares"]) expect(text).toContain(hint);
  expect(game.action).toBeUndefined();
  game.dialogue.onClose();
  expect(game.action.type).toBe("set_flag");
  game.dialogue = null;
  await game.enterProfile({ ...fresh, storyFlags: [game.action.flagId] });
  expect(game.dialogue).toBeNull();
  await game.enterProfile({ ...fresh, starterChosen: true, monsters: [{}] });
  expect(game.dialogue).toBeNull();
});

test("starter walk clears Atlas models and the west lamps from every approach to Ares", async () => {
  const game = fixture();
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18;
    game.tamerPos.set(-12 + 3 * Math.cos(a), 0, -43 + 3 * Math.sin(a));
    await game.enterStarterShrine();
    const points: Vector3[] = game.starterCeremony.tamerPath.getSpacedPoints(200);
    for (const [x, z] of [[-2.73, -38.425], [2.73, -38.425], [0, -43.15], [-6, -36], [-6, -44]]) {
      expect(Math.min(...points.map(p => Math.hypot(p.x - x, p.z - z)))).toBeGreaterThan(1.2);
    }
    expect(points.at(-1)!.z).toBeCloseTo(-36.8);
  }
});

test("rival rounds the open doors before turning into the center lane", () => {
  for (const x of [-4, 0, 4]) {
    const game = fixture();
    game.state = { storyFlags: [], monsters: [] };
    game.tamerPos.set(x, 0, -25);
    const position = new Vector3();
    game.npcs = [{ id: "tr_r1_rival1", actor: { anchor: { position }, setFacing() {}, setWalking() {} } }];
    game.triggerSouthGateRivalIntro();
    const path = [position, ...game.activeRivalIntro.waypoints, new Vector3(1.2, 0, -10.5)];
    for (let i = 1; i < path.length; i++) {
      for (let step = 0; step <= 100; step++) {
        const p = path[i - 1].clone().lerp(path[i], step / 100);
        if (p.z < -17) expect(Math.abs(p.x)).toBeLessThan(1.8);
        expect(Math.hypot(p.x - 8.5, p.z + 16)).toBeGreaterThan(1.6);
      }
    }
  }
});

test("rivals stay hidden until staged for an ambush and hide again after sprinting away", () => {
  const game = fixture();
  game.activeZoneId = "r1_sunmeadow";
  game.wilds = [];
  game.pastureActors = [];
  game.npcWalks = [];
  game.activeRivalIntro = null;
  game.activeRivalAmbush = null;
  game.stagedRivalNpc = null;
  game.battle = null;

  const rivalNpc = {
    id: "tr_r1_rival1",
    kind: "trainer",
    trainer: { id: "tr_r1_rival1", role: "rival", displayName: { boy: "Flint", girl: "Briar" } },
    pos: new Vector3(74, 0, 142),
    baseYaw: -Math.PI * 0.5,
    actor: {
      anchor: { position: new Vector3(74, 0, 142), visible: true },
      setFacing() {},
      setWalking() {},
    },
  };
  const regularNpc = {
    id: "tr_r1_owen",
    kind: "trainer",
    trainer: { id: "tr_r1_owen", role: "gatekeeper", displayName: "Bridgekeeper Owen" },
    pos: new Vector3(53, 0, 139.5),
    baseYaw: 0,
    actor: {
      anchor: { position: new Vector3(53, 0, 139.5), visible: false },
      setFacing() {},
      setWalking() {},
    },
  };
  game.npcs = [rivalNpc, regularNpc];

  // Unstaged rival must remain hidden in overworld while regular trainers show normally
  MonsterGame.prototype["setOverworldActorsVisible"].call(game, true);
  expect(rivalNpc.actor.anchor.visible).toBe(false);
  expect(regularNpc.actor.anchor.visible).toBe(true);

  // Staged rival stays visible during ambush / intro dialogue, then hides once unstaged
  game.stagedRivalNpc = rivalNpc;
  MonsterGame.prototype["setOverworldActorsVisible"].call(game, true);
  expect(rivalNpc.actor.anchor.visible).toBe(true);
  game.stagedRivalNpc = null;
  MonsterGame.prototype["setOverworldActorsVisible"].call(game, true);
  expect(rivalNpc.actor.anchor.visible).toBe(false);

  // Ambush spawn distances stage ~13-15u ahead in all 3 zones
  game.tamerPos.set(74, 0, 142);
  const r1Spawn = game.getRivalAmbushSpawn("tr_r1_rival1", "r1_sunmeadow");
  expect(Math.hypot(r1Spawn.x - 74, r1Spawn.z - 142)).toBeCloseTo(15, 1);

  game.tamerPos.set(85, 0, 6);
  const r2Spawn = game.getRivalAmbushSpawn("tr_r2_rival2", "r2_driftglass");
  expect(Math.hypot(r2Spawn.x - 85, r2Spawn.z - 6)).toBeCloseTo(15, 1);

  game.tamerPos.set(42, 0, -26);
  const r3Spawn = game.getRivalAmbushSpawn("tr_r3_rival3", "r3_canopy");
  expect(Math.hypot(r3Spawn.x - 42, r3Spawn.z + 26)).toBeCloseTo(13.5, 1);

  game.tamerPos.set(42, 0, -34);
  const r4Spawn = game.getRivalAmbushSpawn("tr_r4_rival4", "r4_cindersteppe");
  expect(Math.hypot(r4Spawn.x - 42, r4Spawn.z + 34)).toBeCloseTo(13.5, 1);

  game.tamerPos.set(42, 0, -34);
  const r5Spawn = game.getRivalAmbushSpawn("tr_r5_rival5", "r5_frostspire");
  expect(Math.hypot(r5Spawn.x - 42, r5Spawn.z + 34)).toBeCloseTo(13.5, 1);

  game.tamerPos.set(52, 0, 12);
  const c1Spawn = game.getRivalAmbushSpawn("tr_c1_rival6", "c1_starfall_citadel");
  expect(Math.hypot(c1Spawn.x - 52, c1Spawn.z - 12)).toBeCloseTo(13.5, 1);
});
