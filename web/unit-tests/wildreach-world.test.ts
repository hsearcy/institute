import assert from "node:assert/strict";
import { test } from "bun:test";
import {
  FRIENDLY_NPCS,
  GATE_BARRIERS,
  SANCTUM_SWITCHES,
  TRAINERS,
  WAY_ARCHES,
  WORLD_COLLECTIBLES,
} from "../../shared/src/wildreach";
import { terrainHeight, terrainSlope } from "../src/monsters/WildreachWorld";

test("Beacon Town plaza curbs meet the path and slope up to the flagstones", () => {
  for (const [z, radius, boss] of [[-52, 5.55, 0.19], [-40, 5.4, 0.165]]) {
    const check = (r: number, rise: number) => {
      for (const [x, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
        const y = terrainHeight(x, z + dz, "r1_sunmeadow");
        assert(Math.abs(y - (0.35 + rise)) < 1e-6, `Plaza at ${z}, radius ${r}, height ${y}`);
      }
    };
    check(radius + 0.1, 0);
    check(radius, 0);
    check(radius - 0.26, 0.07);
    check(radius - 0.52, 0.14);
    check(1, 0.14);
    check(0, boss);
  }
});

test("Wildreach story locations have dry, walkable ground", () => {
  for (const { id, x, z, zoneId } of [
    ...FRIENDLY_NPCS,
    ...GATE_BARRIERS,
    ...SANCTUM_SWITCHES,
    ...TRAINERS,
    ...WAY_ARCHES,
    ...WORLD_COLLECTIBLES,
  ]) {
    assert(terrainHeight(x, z, zoneId) > 0, id);
    assert(terrainSlope(x, z, zoneId) < 0.4, id);
  }
});

test("Pebblebrook and the full causeway network carry the player above the water", () => {
  for (let x = 48; x <= 76; x += 0.25) {
    for (const z of [139, 142, 145]) {
      const y = terrainHeight(x, z, "r1_sunmeadow");
      assert(y >= 0.35);
      assert(Math.abs(y - terrainHeight(x - 0.25, z, "r1_sunmeadow")) < 0.08);
    }
  }
  assert(terrainHeight(62, 142, "r1_sunmeadow") > 1.5);
  assert(terrainHeight(62, 149, "r1_sunmeadow") < 0);
  for (const [x0, x1, z0, z1] of [
    [-41, 38, 4, 6],
    [11, 13, 5, 26],
    [21, 23, -16, 5],
    [-37, -35, 5, 23],
  ]) {
    for (let x = x0; x <= x1; x += 0.5) {
      for (let z = z0; z <= z1; z += 0.5) {
        assert(terrainHeight(x, z, "r2_driftglass") >= 1, `Deck at ${x}, ${z}`);
      }
    }
  }
});
