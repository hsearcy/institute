import assert from "node:assert/strict";
import { test } from "bun:test";
import { Group, Vector3 } from "three";
import { createGrandCompassVfx } from "../src/monsters/GrandCompassVfx";
import {
  BADGE_ORDER,
  compassFlagForBadge,
  FRIENDLY_NPCS,
  GATE_BARRIERS,
  REGION_PODS,
  SANCTUM_SWITCHES,
  TRAINERS,
  WAY_ARCHES,
  WORLD_COLLECTIBLES,
} from "../../shared/src/wildreach";
import {
  isBlockedByValleyRiver,
  keepOutOfValleyRiver,
  terrainHeight,
  terrainSlope,
  valleyCreekX,
} from "../src/monsters/WildreachWorld";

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

test("Grand Compass grows only the new relic and restores all lit sockets on load", () => {
  const root = new Group();
  const compass = createGrandCompassVfx(root, () => .5);
  const progress = { badges: ["badge_sunleaf"], storyFlags: [], defeatedTrainers: [], collectedItems: [] };
  const sunleaf = root.getObjectByName("badge_sunleaf")!;
  compass.setStory(progress);
  assert(!sunleaf.visible);

  compass.setStory({ ...progress, storyFlags: ["compass_sunleaf_lit"] });
  compass.trigger("badge_sunleaf");
  compass.update(.3, .3);
  assert(!sunleaf.visible);
  compass.update(.45, .75);
  assert(sunleaf.visible && sunleaf.scale.y > 0 && sunleaf.scale.y < 1);
  assert(!root.getObjectByName("badge_tidecrest")!.visible);
  compass.update(1.25, 2);
  compass.setStory({ ...progress, badges: BADGE_ORDER, storyFlags: BADGE_ORDER.map(compassFlagForBadge) });
  for (const id of BADGE_ORDER) {
    const relic = root.getObjectByName(id)!;
    assert(relic.visible && relic.scale.y === 1);
    assert(Math.abs(Math.hypot(relic.position.x, relic.position.z) - 4.35) < 1e-6);
  }
  compass.dispose();
});

test("Wildreach story locations, chests, campfires, and spawns have dry, walkable ground", () => {
  for (const { id, x, z, zoneId } of [
    ...FRIENDLY_NPCS,
    ...GATE_BARRIERS,
    ...SANCTUM_SWITCHES,
    ...TRAINERS,
    ...WAY_ARCHES,
    ...WORLD_COLLECTIBLES,
  ]) {
    const y = terrainHeight(x, z, zoneId);
    const slope = terrainSlope(x, z, zoneId);
    assert(y >= 0.15, `${id} (${x}, ${z}) in ${zoneId} height ${y} < 0.15`);
    assert(slope < 0.4, `${id} (${x}, ${z}) in ${zoneId} slope ${slope} >= 0.4`);
  }

  // Zone 1 outer-corner treasure chests & campfires
  const valleyExtras: Array<[string, number, number]> = [
    ["chest_northwoods", -86, -82],
    ["chest_south_bluffs", 124, 256],
    ["chest_east_rim", 224, -18],
    ["camp_town", 10, -37],
    ["camp_birchlight", -16, 48],
    ["camp_sunstone", 142, 42],
  ];
  for (const [label, x, z] of valleyExtras) {
    assert(terrainHeight(x, z, "r1_sunmeadow") >= 0.15, `${label} dry`);
    assert(terrainSlope(x, z, "r1_sunmeadow") < 0.4, `${label} gentle slope`);
  }

  // Expanded Zone 2 (Driftglass Coast) chests, campfires, spawn, and key landmarks
  const coastPoints: Array<[string, number, number]> = [
    ["spawn", REGION_PODS.r2_driftglass.spawnX, REGION_PODS.r2_driftglass.spawnZ],
    ["camp_saltpray", -122, 8],
    ["camp_lighthouse", 104, -46],
    ["town_gate", -88, 6],
    ["tidecave_arch", 124, 66],
    ["tidecave_prism", 124, 76],
    ["lighthouse_dais", 134, -84],
    ["lighthouse_base", 134, -96],
    ["chest_dunes", -68, -42],
    ["chest_strand", -62, 82],
    ["chest_gull_roost", 74, -52],
    ["chest_smuggler", 142, 78],
    ["chest_keeper", 152, -98],
    ["chest_overlook", 146, 6],
  ];
  for (const [label, x, z] of coastPoints) {
    const y = terrainHeight(x, z, "r2_driftglass");
    const slope = terrainSlope(x, z, "r2_driftglass");
    assert(y >= 0.15, `Coast ${label} (${x}, ${z}) height ${y} < 0.15`);
    assert(slope < 0.4, `Coast ${label} (${x}, ${z}) slope ${slope} >= 0.4`);
  }

  // Smuggler's Tidecave bay water holds the moored skiff at (124, 96)
  assert(terrainHeight(124, 96, "r2_driftglass") < -0.2, "Stray Crown skiff floats in deep cave bay");
});

test("Pebblebrook River is continuous from north Veil to south Veil and impassable except across Pebblebrook Bridge", () => {
  // Bridge deck stays smooth and dry above water across x = 48..76, z = 142
  for (let x = 48; x <= 76; x += 0.25) {
    for (const z of [139, 142, 145]) {
      const y = terrainHeight(x, z, "r1_sunmeadow");
      assert(y >= 0.35);
      assert(Math.abs(y - terrainHeight(x - 0.25, z, "r1_sunmeadow")) < 0.08);
    }
    // Crossing on Pebblebrook Bridge (z = 142) is never blocked
    assert.equal(isBlockedByValleyRiver(x, 142), false, `Bridge should allow x=${x}`);
  }
  assert(terrainHeight(62, 142, "r1_sunmeadow") > 1.5);

  // Everywhere north and south of the bridge (z = -105..315), the river cuts underwater and blocks crossing!
  for (const z of [-100, -80, -30, 20, 100, 149, 200, 260, 300]) {
    const cx = valleyCreekX(z);
    assert(terrainHeight(cx, z, "r1_sunmeadow") < 0, `River underwater at z=${z} (cx=${cx})`);
    assert.equal(isBlockedByValleyRiver(cx, z), true, `River center blocked at z=${z}`);

    // Simulate walking east from the west bank (x = 46) across the river in 0.5m steps: player MUST stay on the west bank!
    const walker = new Vector3(46, 0, z);
    for (let step = 0; step < 80; step++) {
      walker.x += 0.5;
      keepOutOfValleyRiver(walker, 0.55);
    }
    assert(walker.x < cx, `Walker must not cross Pebblebrook River at z=${z} (ended at x=${walker.x}, cx=${cx})`);
  }

  // Walking east across Pebblebrook Bridge at z = 142 succeeds cleanly
  const bridgeWalker = new Vector3(44, 0, 142);
  for (let step = 0; step < 80; step++) {
    bridgeWalker.x += 0.5;
    keepOutOfValleyRiver(bridgeWalker, 0.55);
  }
  assert(bridgeWalker.x >= 80, `Bridge walker should cross to east bank (ended at x=${bridgeWalker.x})`);
});

test("Driftglass Coast pier & causeway decks carry the player across deep ocean to the Eastern Headland", () => {
  // All 3 planked piers (Main Pier, South Branch, North Branch) stay elevated at 1.12m
  for (const [x0, x1, z0, z1] of [
    [-10, 86, 4, 8],
    [42, 46, 6, 58],
    [70, 74, -48, 6],
  ]) {
    for (let x = x0; x <= x1; x += 1) {
      for (let z = z0; z <= z1; z += 1) {
        assert(terrainHeight(x, z, "r2_driftglass") >= 1.0, `Pier deck dry at (${x}, ${z})`);
      }
    }
  }

  // Deep ocean separates Shellwind Beach from the Eastern Headland everywhere off the piers & sea stacks
  for (const [x, z] of [
    [2, -40],
    [2, 45],
    [30, -30],
    [30, 30],
    [58, -25],
    [58, 35],
    [86, -48],
    [60, 58],
  ]) {
    assert(
      terrainHeight(x, z, "r2_driftglass") < -0.13,
      `Open ocean channel expected at (${x}, ${z}), got ${terrainHeight(x, z, "r2_driftglass")}`,
    );
  }
});

test("Whispering Canopy story locations, chests, bridges, and Treetop Ring have dry, walkable ground", () => {
  const canopyPoints: Array<[string, number, number]> = [
    ["spawn", -88, 76],
    ["arch_r3_to_r2", -98, 82],
    ["arch_r3_to_r4", 98, -92],
    ["camp_fernhollow", -82, 70],
    ["camp_lantern_boughs", 18, 22],
    ["camp_firefly_hollow", 52, -46],
    ["npc_outpost_1", -78, 66],
    ["npc_outpost_2", -84, 62],
    ["tr_1", -36, 48],
    ["tr_2", -58, 6],
    ["tr_3", -10, 32],
    ["tr_4", 68, 38],
    ["tr_5", 26, 4],
    ["tr_6", 34, -8],
    ["tr_7", 44, -12],
    ["tr_8", 38, -32],
    ["tr_9", 60, -54],
    ["tr_10", 72, -68],
    ["tr_11", 88, -64],
    ["tr_12", 76, -86],
    ["tr_13", 84, -76],
    ["col_1", -46, 62],
    ["col_2", -18, 44],
    ["col_3", 28, 30],
    ["col_4", 46, -28],
    ["col_5", -64, -2],
    ["chest_1", -104, 52],
    ["chest_2", -78, -14],
    ["chest_3", -18, 86],
    ["chest_4", 80, 42],
    ["chest_5", 56, -8],
    ["chest_6", 44, -84],
  ];

  for (const [label, x, z] of canopyPoints) {
    const y = terrainHeight(x, z, "r3_canopy");
    const slope = terrainSlope(x, z, "r3_canopy");
    assert(y >= 0.15, `Canopy point ${label} (${x}, ${z}) height ${y} < 0.15`);
    assert(slope < 0.4, `Canopy point ${label} (${x}, ${z}) slope ${slope} >= 0.4`);
  }

  // Entire playable forest stays dry (no ocean/water border)
  for (let x = -130; x <= 130; x += 10) {
    for (let z = -120; z <= 120; z += 10) {
      assert(terrainHeight(x, z, "r3_canopy") >= 0.15, `Canopy floor dry at (${x}, ${z})`);
    }
  }

  // All 3 suspended rope bridges and the Treetop Ring ramp transition smoothly step-by-step
  const spans: Array<[string, number, number, number, number]> = [
    ["mossroot_bridge", -5, 30, 11, 24],
    ["boughwalk_bridge", 20, 17, 24.5, 8.5],
    ["eastbough_bridge", 34, 31.5, 58, 36.5],
    ["treetop_ramp", 59, -53, 70, -64],
  ];
  for (const [name, x0, z0, x1, z1] of spans) {
    const steps = 32;
    let prevY = terrainHeight(x0, z0, "r3_canopy");
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const y = terrainHeight(x, z, "r3_canopy");
      assert(y >= 0.15, `${name} step ${i} dry`);
      assert(Math.abs(y - prevY) < 0.12, `${name} step ${i} smooth delta=${Math.abs(y - prevY)}`);
      prevY = y;
    }
  }

  // Treetop Ring central sanctum plateau sits elevated at ~3.25m above Firefly Hollow
  assert(terrainHeight(82, -76, "r3_canopy") > 3.1);
  assert(terrainHeight(98, -92, "r3_canopy") > 3.1);
});
