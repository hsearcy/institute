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
