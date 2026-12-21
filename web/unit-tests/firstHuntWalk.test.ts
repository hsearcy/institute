import { expect, test } from "bun:test";
import { Object3D, Vector3 } from "three";
import { MonsterGame } from "../src/monsters/MonsterGame";

for (const fps of [15, 60]) test(`first hunt walks to the perched Puffowl before accepting attacks at ${fps} fps`, () => {
  const game = Object.create(MonsterGame.prototype) as any;
  const perch = new Vector3(-1.6, 0, -4.2);
  const wild = { spec: { id: "r1-puffowl-1", speciesId: "puffowl" }, active: true,
    actor: { anchor: new Object3D() }, pos: perch.clone(), target: perch.clone() };
  wild.actor.anchor.position.copy(perch);
  let talking = true;
  Object.assign(game, {
    state: { name: "Scout", starterChosen: true, monsters: [{}], storyFlags: ["town_rival_intro_done"] },
    mode: "explore", activeZoneId: "r1_sunmeadow", wilds: [wild], keys: new Set(["KeyS"]),
    tamerPos: new Vector3(1, 0, -20.4), tamerVel: new Vector3(0, 0, 6),
    ui: { showDialogue() {}, isDialogueOpen: () => talking, isBlackoutActive: () => false },
    sound: { unlock() {} }, ambushTarget: null,
    stepExploreLocomotion(pos: Vector3, _vel: Vector3, x: number, z: number, speed: number, dt: number) {
      pos.addScaledVector(new Vector3(x, 0, z).normalize(), speed * dt);
      return { actualSpeed: speed, wedged: false };
    },
  });
  game.beginFirstHuntTutorial(null);
  expect(wild.pos).toEqual(perch);
  expect(wild.actor.anchor.position).toEqual(perch);
  game.stepFirstHuntWalk(1 / fps);
  expect(game.tamerPos.z).toBe(-20.4);
  talking = false;
  for (let i = 0; i < 4 * fps && game.firstHuntTutorial.stage !== "lead_out"; i++) {
    for (const code of ["KeyF", "KeyW", "Space"]) game.handleKeyDown({ code });
    game.launchOverworldAmbush(wild);
    expect(game.ambushTarget).toBeNull();
    expect(game.keys.size).toBe(0);
    const prev = game.tamerPos.clone();
    game.stepFirstHuntWalk(1 / fps);
    expect(prev.distanceTo(game.tamerPos)).toBeLessThanOrEqual(5 / fps);
  }
  expect(game.firstHuntTutorial.stage).toBe("lead_out");
  expect(game.tamerPos.distanceTo(perch)).toBeLessThanOrEqual(9.2);
  expect(game.tamerVel.length()).toBe(0);
  expect(wild.pos).toEqual(perch);
  expect(game.isAwaitingFirstHuntTutorial()).toBe(false);
});
