import { expect, test } from "bun:test";
import { MonsterGame } from "../src/monsters/MonsterGame";

for (const [zone, x, z, fieldX, fieldZ] of [
  ["r1_sunmeadow", 0, -40, 6, 76],
  ["r2_driftglass", -110, 6, 38, 6],
  ["r3_canopy", -86, 74, 18, 22],
] as const) test(`${zone} opens the local map outside town and respects explicit tabs`, () => {
  const tabs: string[] = [];
  const game = Object.assign(Object.create(MonsterGame.prototype), {
    state: {}, mode: "explore", activeZoneId: zone, tamerPos: { x, z },
    keys: new Set(), sound: { playUiPop() {} }, buildMinimapFrame: () => ({}),
    ui: { updateMinimap() {}, showWorldMap(_: unknown, __: unknown, opts: { initialTab: string }) {
      tabs.push(opts.initialTab);
    } },
  });
  game.openWorldMap();
  game.openWorldMap("local");
  game.tamerPos = { x: fieldX, z: fieldZ };
  game.openWorldMap();
  game.openWorldMap("world");
  game.openWorldMap();
  expect(tabs).toEqual(["world", "local", "local", "world", "local"]);
});
