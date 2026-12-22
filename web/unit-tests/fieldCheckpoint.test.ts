import { expect, test } from "bun:test";
import { normalizeMonsterSave, type FieldPosition } from "@institute/shared";
import { FieldCheckpoint } from "../src/monsters/FieldCheckpoint";
import { MonsterGame } from "../src/monsters/MonsterGame";
import { Vector3 } from "three";

const pose = { x: 6.25, z: 76.5, yaw: 1.5, camYaw: -1.2 };
const position = { ...pose, zoneId: "r1_sunmeadow", seq: 5 } as const;
const state = normalizeMonsterSave({ profileId: "scout", starterChosen: true, position, positionVisit: 3 });

test("autosave coalesces movement, saves at rest and flushes a pending walk only once", () => {
  const writes: FieldPosition[] = [];
  const track = new FieldCheckpoint(state, pose, (id, visit, point) => {
    expect([id, visit]).toEqual(["scout", 3]);
    writes.push(point);
  });
  const now = performance.now();
  track.track(state, pose, now);
  track.flush();
  for (let i = 1; i < 25; i++) track.track(state, { ...pose, x: i }, now + i * 100);
  expect(writes).toHaveLength(0);
  track.track(state, { ...pose, x: 25 }, now + 3001);
  expect(writes).toEqual([{ ...position, x: 25, seq: 6 }]);
  track.track(state, { ...pose, x: 26 }, now + 3100);
  track.track(state, { ...pose, x: 26 }, now + 3400);
  track.track(state, { ...pose, x: 27 }, now + 3450);
  track.track({ ...state, profileId: "ranger" }, pose, now + 3460);
  track.track({ ...state, positionVisit: 4 }, pose, now + 3470);
  track.flush();
  track.flush();
  expect(writes.map(p => [p.x, p.seq])).toEqual([[25, 6], [26, 7], [27, 8]]);
});

test("legacy, malformed and wrong region positions cannot replace a valid save", () => {
  for (const bad of [undefined, { ...position, x: Infinity }, { ...position, z: 316 },
    { ...position, yaw: NaN }, { ...position, zoneId: "r3_canopy" as const }]) {
    const save = normalizeMonsterSave({ ...state, position: bad, coins: 345 });
    expect(save.position).toBeUndefined();
    expect(save.coins).toBe(345);
  }
});

for (const zoneId of ["r1_sunmeadow", "r2_driftglass", "r3_canopy"] as const) {
  test(`profile entry restores the field and camera in ${zoneId} without changing new explorer spawns`, async () => {
    const game = Object.create(MonsterGame.prototype);
    const spawns: unknown[] = [];
    Object.assign(game, {
      tamerPos: new Vector3(), tamerYaw: 0, client: { setProfile() {} },
      loadTamer() {}, enterExploreMode() {}, ui: { showDialogue() {} },
      loadZone(zone: string, spawn: unknown) { spawns.push([zone, spawn]); },
    });
    const saved = { ...position, zoneId };
    const explorer = { ...state, monsters: [{}], currentZoneId: zoneId, position: saved };
    await game.enterProfile(explorer);
    expect(game.camYaw).toBe(position.camYaw);
    await game.enterProfile({ ...explorer, position: undefined });
    await game.enterProfile({ ...explorer, starterChosen: false, monsters: [] });
    expect(spawns).toEqual([[zoneId, saved], [zoneId, undefined], ["r1_sunmeadow", { x: 0, z: -33, yaw: Math.PI }]]);
  });
}
