import assert from "node:assert/strict";
import { test } from "bun:test";
import { Group, Scene, Vector3 } from "three";
import { createGrandCompassVfx } from "../src/monsters/GrandCompassVfx";
import {
  BADGE_ORDER,
  compassFlagForBadge,
  findBlockingProgressionGate,
  FRIENDLY_NPCS,
  PROGRESSION_GATES,
  REGION_PODS,
  SANCTUM_SWITCHES,
  TRAINERS,
  WAY_ARCHES,
  WORLD_COLLECTIBLES,
  type PlayableZoneId,
  type ProgressionGateState,
} from "../../shared/src/wildreach";
import {
  createWildreachWorld,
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
    ["camp_lighthouse", 104, -30],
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

test("Cindersteppe Basin story locations, chests, Gorge Span bridge, and Obsidian Forge have dry, walkable ground", () => {
  const cinderPoints: Array<[string, number, number]> = [
    ["spawn", -88, 76],
    ["arch_r4_to_r3", -102, 82],
    ["arch_r4_to_r5", 102, -94],
    ["camp_redrock", -84, 70],
    ["camp_amber_gorge", 24, 24],
    ["camp_forge_approach", 54, -46],
    ["npc_prospector_dara", -80, 66],
    ["npc_smith_tavi", -86, 62],
    ["tr_r4_kellan", -42, 54],
    ["tr_r4_nora", -66, -24],
    ["tr_r4_bren", -9.5, 28],
    ["tr_r4_sable", 68, 46],
    ["tr_r4_grunt4a", 26, 6],
    ["tr_r4_grunt4b", 40, -10],
    ["tr_r4_rook", 52, -16],
    ["tr_r4_rival4", 42, -36],
    ["tr_r4_dante", 67, -61],
    ["tr_r4_ember", 74, -70],
    ["tr_r4_flintsmith", 90, -66],
    ["tr_r4_kora", 78, -88],
    ["tr_r4_torin", 84, -78],
    ["col_r4_gorge_winch", -84, -74],
    ["col_r4_quarry_seal", 82, 58],
    ["col_r4_forge_igniter", 96, 12],
    ["sw_r4_1", 74, -80],
    ["sw_r4_2", 94, -80],
    ["chest_1", -108, 50],
    ["chest_2", -104, -88],
    ["chest_3", -42, 92],
    ["chest_4", 94, 72],
    ["chest_5", 56, -6],
    ["chest_6", 112, 20],
    ["chest_7", 44, -84],
  ];

  for (const [label, x, z] of cinderPoints) {
    const y = terrainHeight(x, z, "r4_cindersteppe");
    const slope = terrainSlope(x, z, "r4_cindersteppe");
    assert(y >= 0.15, `Cindersteppe point ${label} (${x}, ${z}) height ${y} < 0.15`);
    assert(slope < 0.4, `Cindersteppe point ${label} (${x}, ${z}) slope ${slope} >= 0.4`);
  }

  // Entire playable canyon stays dry
  for (let x = -135; x <= 135; x += 10) {
    for (let z = -125; z <= 125; z += 10) {
      assert(terrainHeight(x, z, "r4_cindersteppe") >= 0.15, `Cindersteppe floor dry at (${x}, ${z})`);
    }
  }

  // Gorge Span bridge and Grand Forge Ramp transition smoothly step-by-step
  const spans: Array<[string, number, number, number, number]> = [
    ["gorge_span_bridge", -5.5, 28.375, 14, 23.5],
    ["obsidian_forge_ramp", 60, -54, 72, -66],
  ];
  for (const [name, x0, z0, x1, z1] of spans) {
    const steps = 32;
    let prevY = terrainHeight(x0, z0, "r4_cindersteppe");
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const y = terrainHeight(x, z, "r4_cindersteppe");
      assert(y >= 0.15, `${name} step ${i} dry`);
      assert(Math.abs(y - prevY) < 0.12, `${name} step ${i} smooth delta=${Math.abs(y - prevY)}`);
      prevY = y;
    }
  }

  // The Obsidian Forge sanctum plateau & Frostspire Way Arch terrace sit elevated at ~3.45m
  assert(terrainHeight(84, -78, "r4_cindersteppe") > 3.3);
  assert(terrainHeight(102, -94, "r4_cindersteppe") > 3.3);
});

test("Frostspire Peaks story locations, chests, Mirrorlake Icebridge, and Aurora Observatory have dry, walkable ground", () => {
  const frostPoints: Array<[string, number, number]> = [
    ["spawn", -88, 76],
    ["arch_r5_to_r4", -102, 82],
    ["arch_r5_to_r6", 102, -94],
    ["camp_glacier_watch", -84, 70],
    ["camp_crystal_gorge", 24, 24],
    ["camp_observatory_approach", 54, -46],
    ["npc_astronomer_soren", -80, 66],
    ["npc_guide_freya", -86, 62],
    ["tr_r5_bjorn", -42, 54],
    ["tr_r5_ingrid", -66, -24],
    ["tr_r5_halvor", -9.5, 28],
    ["tr_r5_nils", 68, 46],
    ["tr_r5_grunt5a", 26, 6],
    ["tr_r5_grunt5b", 38, -6],
    ["tr_r5_bram_trix_5", 52, -16],
    ["tr_r5_rival5", 42, -36],
    ["tr_r5_valen", 64, -58],
    ["tr_r5_lyra", 70, -70],
    ["tr_r5_orion", 88, -66],
    ["tr_r5_nova", 76, -88],
    ["tr_r5_astrid", 84, -78],
    ["col_r5_ice_crank", -84, -74],
    ["col_r5_glacier_key", 82, 58],
    ["col_r5_star_lens", 56, -18],
    ["sw_r5_1", 72, -88],
    ["sw_r5_2", 94, -68],
    ["chest_1", -108, 50],
    ["chest_2", -104, -88],
    ["chest_3", -42, 92],
    ["chest_4", 94, 72],
    ["chest_5", 64, -8],
    ["chest_6", 112, 20],
    ["chest_7", 44, -84],
  ];

  for (const [label, x, z] of frostPoints) {
    const y = terrainHeight(x, z, "r5_frostspire");
    const slope = terrainSlope(x, z, "r5_frostspire");
    assert(y >= 0.15, `Frostspire point ${label} (${x}, ${z}) height ${y} < 0.15`);
    assert(slope < 0.4, `Frostspire point ${label} (${x}, ${z}) slope ${slope} >= 0.4`);
  }

  // Entire playable alpine snowfield stays dry
  for (let x = -135; x <= 135; x += 10) {
    for (let z = -125; z <= 125; z += 10) {
      assert(terrainHeight(x, z, "r5_frostspire") >= 0.15, `Frostspire floor dry at (${x}, ${z})`);
    }
  }

  // Mirrorlake Icebridge and Grand Observatory Ramp transition smoothly step-by-step
  const spans: Array<[string, number, number, number, number]> = [
    ["mirrorlake_icebridge", -5.5, 28.375, 14, 23.5],
    ["aurora_observatory_ramp", 60, -54, 72, -66],
  ];
  for (const [name, x0, z0, x1, z1] of spans) {
    const steps = 32;
    let prevY = terrainHeight(x0, z0, "r5_frostspire");
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const y = terrainHeight(x, z, "r5_frostspire");
      assert(y >= 0.15, `${name} step ${i} dry`);
      assert(Math.abs(y - prevY) < 0.12, `${name} step ${i} smooth delta=${Math.abs(y - prevY)}`);
      prevY = y;
    }
  }

  // The Aurora Observatory plateau & Skybound Way Arch terrace sit elevated at ~3.45m
  assert(terrainHeight(84, -78, "r5_frostspire") > 3.3);
  assert(terrainHeight(102, -94, "r5_frostspire") > 3.3);
});

test("Starfall Citadel story locations, chests, skybridges, and Starfall Dais have dry, walkable ground", () => {
  const citadelPoints: Array<[string, number, number]> = [
    ["spawn", 0, 88],
    ["arch_c1_to_r1", 0, 102],
    ["camp_cloudgate", 12, 82],
    ["camp_sunburst", -68, 22],
    ["camp_prism_obs", 68, 22],
    ["camp_dais_approach", -14, -58],
    ["npc_c1_ares", -10, 84],
    ["npc_c1_celeste", 0, 76],
    ["npc_c1_orin", 14, 88],
    ["tr_c1_iris", -56, 30],
    ["tr_c1_grunt6a", -82, 8],
    ["tr_c1_bram_trix", -88, -6],
    ["tr_c1_aurelia", -92, -14],
    ["tr_c1_cyrus", 56, 30],
    ["tr_c1_rival6", 52, 12],
    ["tr_c1_vesper", 92, -14],
    ["tr_c1_callum", 0, -14],
    ["tr_c1_rook", 0, -82],
    ["col_c1_sun_seal", -94, -18],
    ["col_c1_moon_seal", 94, -18],
    ["col_c1_comet_seal", 0, -24],
    ["col_c1_tablet_1", -92, 66],
    ["col_c1_tablet_2", 92, 66],
    ["col_c1_tablet_3", -24, -12],
    ["col_c1_sky_shard_1", -66, 38],
    ["col_c1_sky_shard_2", 66, 38],
    ["col_c1_sky_shard_3", 24, -12],
    ["chest_1", -28, 92],
    ["chest_2", -108, 62],
    ["chest_3", 108, 62],
    ["chest_4", -104, 18],
    ["chest_5", 104, 18],
    ["chest_6", 0, 38],
    ["chest_7", 22, -62],
  ];

  for (const [label, x, z] of citadelPoints) {
    const y = terrainHeight(x, z, "c1_starfall_citadel");
    const slope = terrainSlope(x, z, "c1_starfall_citadel");
    assert(y >= 0.15, `Citadel point ${label} (${x}, ${z}) height ${y} < 0.15`);
    assert(slope < 0.4, `Citadel point ${label} (${x}, ${z}) slope ${slope} >= 0.4`);
  }

  // Entire playable floating sky-sanctuary stays dry
  for (let x = -135; x <= 135; x += 10) {
    for (let z = -125; z <= 125; z += 10) {
      assert(terrainHeight(x, z, "c1_starfall_citadel") >= 0.15, `Citadel floor dry at (${x}, ${z})`);
    }
  }

  // South Cloudbridge, West/East Marble Skybridges, and Grand North Starbridge ramp transition smoothly
  const spans: Array<[string, number, number, number, number]> = [
    ["south_cloudbridge", 0, 68, 0, 44],
    ["west_skybridge", -46, 16, -22, 16],
    ["east_skybridge", 22, 16, 46, 16],
    ["grand_north_starbridge", 0, -34, 0, -56],
  ];
  for (const [name, x0, z0, x1, z1] of spans) {
    const steps = 32;
    let prevY = terrainHeight(x0, z0, "c1_starfall_citadel");
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const y = terrainHeight(x, z, "c1_starfall_citadel");
      assert(y >= 0.15, `${name} step ${i} dry`);
      assert(Math.abs(y - prevY) < 0.12, `${name} step ${i} smooth delta=${Math.abs(y - prevY)}`);
      prevY = y;
    }
  }

  // The Starfall Dais summit sits elevated above Central Skycourt
  assert(terrainHeight(0, -82, "c1_starfall_citadel") > 3.4);
  assert(terrainHeight(0, -96, "c1_starfall_citadel") > 3.4);
});

test("all 14 progression gates are physically unbypassable when locked and passable when unlocked (real BFS audit)", () => {
  const prevWindow = (globalThis as any).window;
  const prevDocument = (globalThis as any).document;
  const noop = () => {};
  const fakeCtx = new Proxy(
    {
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      createImageData: (w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(w * h * 4),
      }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(w * h * 4),
      }),
      putImageData: noop,
    },
    { get: (target, prop) => (prop in target ? (target as any)[prop] : noop) },
  );
  (globalThis as any).window = { matchMedia: () => ({ matches: true }) };
  (globalThis as any).document = {
    createElement: () => ({ width: 256, height: 256, getContext: () => fakeCtx }),
  };

  try {
    const world = createWildreachWorld(new Scene());
    const boundsByZone: Record<PlayableZoneId, [number, number, number, number]> = {
      r1_sunmeadow: [-190, 260, -105, 315],
      r2_driftglass: [-165, 175, -125, 135],
      r3_canopy: [-130, 130, -120, 120],
      r4_cindersteppe: [-135, 135, -125, 125],
      r5_frostspire: [-135, 135, -125, 125],
      c1_starfall_citadel: [-135, 135, -125, 125],
    };

    const zoneCollidersCache = new Map<
      PlayableZoneId,
      Map<string, Array<{ x: number; z: number; r: number }>>
    >();
    const getSpatialColliders = (zoneId: PlayableZoneId) => {
      const hit = zoneCollidersCache.get(zoneId);
      if (hit) return hit;
      world.setZone(zoneId);
      const grid = new Map<string, Array<{ x: number; z: number; r: number }>>();
      for (const c of world.getColliders()) {
        const minCx = Math.floor((c.x - c.r - 1) / 8);
        const maxCx = Math.floor((c.x + c.r + 1) / 8);
        const minCz = Math.floor((c.z - c.r - 1) / 8);
        const maxCz = Math.floor((c.z + c.r + 1) / 8);
        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cz = minCz; cz <= maxCz; cz++) {
            const k = `${cx},${cz}`;
            let arr = grid.get(k);
            if (!arr) {
              arr = [];
              grid.set(k, arr);
            }
            arr.push(c);
          }
        }
      }
      zoneCollidersCache.set(zoneId, grid);
      return grid;
    };

    const isPointBlocked = (
      zoneId: PlayableZoneId,
      tx: number,
      tz: number,
      state: ProgressionGateState,
      grid: Map<string, Array<{ x: number; z: number; r: number }>>,
    ): boolean => {
      if (findBlockingProgressionGate(zoneId, tx, tz, state, 0.55)) return true;
      if (zoneId === "r1_sunmeadow" && isBlockedByValleyRiver(tx, tz, 0.55)) return true;
      if (zoneId === "r2_driftglass" && terrainHeight(tx, tz, "r2_driftglass") < -0.13) return true;
      const bucket = grid.get(`${Math.floor(tx / 8)},${Math.floor(tz / 8)}`);
      if (bucket) {
        for (const c of bucket) {
          const r = c.r + 0.5;
          const dx = tx - c.x;
          const dz = tz - c.z;
          if (dx * dx + dz * dz < r * r) return true;
        }
      }
      return false;
    };

    const canWalkBetween = (
      zoneId: PlayableZoneId,
      start: [number, number],
      goal: [number, number],
      state: ProgressionGateState,
      step = 1.0,
    ): boolean => {
      const grid = getSpatialColliders(zoneId);
      const [minX, maxX, minZ, maxZ] = boundsByZone[zoneId];
      const cols = Math.ceil((maxX - minX) / step) + 1;
      const rows = Math.ceil((maxZ - minZ) / step) + 1;
      const toCell = (x: number, z: number): [number, number] => [
        Math.max(0, Math.min(cols - 1, Math.round((x - minX) / step))),
        Math.max(0, Math.min(rows - 1, Math.round((z - minZ) / step))),
      ];
      const visited = new Uint8Array(cols * rows);
      const [sx, sz] = toCell(start[0], start[1]);
      const [gx, gz] = toCell(goal[0], goal[1]);
      const queue = new Int32Array(cols * rows);
      let head = 0;
      let tail = 0;
      const startIdx = sz * cols + sx;
      visited[startIdx] = 1;
      queue[tail++] = startIdx;
      const dirs: ReadonlyArray<readonly [number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];

      while (head < tail) {
        const idx = queue[head++];
        const cx = idx % cols;
        const cz = (idx - cx) / cols;
        if (Math.abs(cx - gx) <= 1 && Math.abs(cz - gz) <= 1) return true;
        const wx = minX + cx * step;
        const wz = minZ + cz * step;
        for (const [dx, dz] of dirs) {
          const nx = cx + dx;
          const nz = cz + dz;
          if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
          const nIdx = nz * cols + nx;
          if (visited[nIdx]) continue;
          const nwx = minX + nx * step;
          const nwz = minZ + nz * step;
          let blocked = false;
          for (const f of [0.33, 0.67, 1.0]) {
            if (isPointBlocked(zoneId, wx + (nwx - wx) * f, wz + (nwz - wz) * f, state, grid)) {
              blocked = true;
              break;
            }
          }
          if (blocked) continue;
          visited[nIdx] = 1;
          queue[tail++] = nIdx;
        }
      }
      return false;
    };

    const cases: Array<{
      gateId: string;
      zoneId: PlayableZoneId;
      start: [number, number];
      goal: [number, number];
      preState: ProgressionGateState;
    }> = [
      {
        gateId: "gate_r1_bridge",
        zoneId: "r1_sunmeadow",
        start: [0, -25],
        goal: [74, 142],
        preState: { badges: [], storyFlags: [], defeatedTrainers: [], collectedItems: [] },
      },
      {
        gateId: "gate_r1_windmill",
        zoneId: "r1_sunmeadow",
        start: [140, 105],
        goal: [162, 108],
        preState: {
          badges: [],
          storyFlags: [],
          defeatedTrainers: [],
          collectedItems: ["col_r1_bridge_crank"],
        },
      },
      {
        gateId: "gate_r2_pier",
        zoneId: "r2_driftglass",
        start: [-80, 6],
        goal: [16, 6],
        preState: { badges: [], storyFlags: [], defeatedTrainers: [], collectedItems: [] },
      },
      {
        gateId: "gate_r2_tidecave",
        zoneId: "r2_driftglass",
        start: [104, 6],
        goal: [130, 74],
        preState: {
          badges: [],
          storyFlags: [],
          defeatedTrainers: [],
          collectedItems: ["col_r2_pier_key_north", "col_r2_pier_key_south"],
        },
      },
      {
        gateId: "gate_r2_lighthouse",
        zoneId: "r2_driftglass",
        start: [104, -30],
        goal: [134, -84],
        preState: {
          badges: [],
          storyFlags: [],
          defeatedTrainers: [],
          collectedItems: ["col_r2_pier_key_north", "col_r2_pier_key_south", "col_r2_causeway_key"],
        },
      },
      {
        gateId: "gate_r3_bridge",
        zoneId: "r3_canopy",
        start: [-82, 70],
        goal: [18, 22],
        preState: { badges: [], storyFlags: [], defeatedTrainers: [], collectedItems: [] },
      },
      {
        gateId: "gate_r3_ramp",
        zoneId: "r3_canopy",
        start: [52, -46],
        goal: [84, -76],
        preState: {
          badges: [],
          storyFlags: [],
          defeatedTrainers: [],
          collectedItems: ["col_r3_bridge_pulley"],
        },
      },
      {
        gateId: "gate_r4_gorge",
        zoneId: "r4_cindersteppe",
        start: [-84, 70],
        goal: [24, 24],
        preState: { badges: [], storyFlags: [], defeatedTrainers: [], collectedItems: [] },
      },
      {
        gateId: "gate_r4_quarry",
        zoneId: "r4_cindersteppe",
        start: [24, 24],
        goal: [52, -16],
        preState: {
          badges: [],
          storyFlags: [],
          defeatedTrainers: [],
          collectedItems: ["col_r4_gorge_winch"],
        },
      },
      {
        gateId: "gate_r4_forge",
        zoneId: "r4_cindersteppe",
        start: [54, -46],
        goal: [84, -78],
        preState: {
          badges: [],
          storyFlags: [],
          defeatedTrainers: [],
          collectedItems: ["col_r4_gorge_winch", "col_r4_quarry_seal"],
        },
      },
      {
        gateId: "gate_r5_icebridge",
        zoneId: "r5_frostspire",
        start: [-84, 70],
        goal: [24, 24],
        preState: { badges: [], storyFlags: [], defeatedTrainers: [], collectedItems: [] },
      },
      {
        gateId: "gate_r5_glacier",
        zoneId: "r5_frostspire",
        start: [24, 24],
        goal: [42, -36],
        preState: {
          badges: [],
          storyFlags: [],
          defeatedTrainers: [],
          collectedItems: ["col_r5_ice_crank"],
        },
      },
      {
        gateId: "gate_r5_observatory",
        zoneId: "r5_frostspire",
        start: [54, -46],
        goal: [84, -78],
        preState: {
          badges: [],
          storyFlags: [],
          defeatedTrainers: [],
          collectedItems: ["col_r5_ice_crank", "col_r5_glacier_key"],
        },
      },
      {
        gateId: "gate_c1_dais",
        zoneId: "c1_starfall_citadel",
        start: [0, 88],
        goal: [0, -82],
        preState: { badges: [], storyFlags: [], defeatedTrainers: [], collectedItems: [] },
      },
    ];

    for (const c of cases) {
      const gate = PROGRESSION_GATES.find((g) => g.id === c.gateId)!;
      assert.equal(
        canWalkBetween(c.zoneId, c.start, c.goal, c.preState),
        false,
        `${c.gateId} MUST NOT be bypassable when locked`,
      );
      const unlockedState: ProgressionGateState = {
        ...c.preState,
        collectedItems: [...c.preState.collectedItems, ...gate.requiredCollectibles],
        storyFlags: [...c.preState.storyFlags, ...(gate.requiredFlags ?? [])],
      };
      assert.equal(
        canWalkBetween(c.zoneId, c.start, c.goal, unlockedState),
        true,
        `${c.gateId} MUST allow walking through once unlocked`,
      );
    }

    // Extra Zone 4 topological guarantees:
    // 1. Before gate_r4_quarry opens, camp_amber_gorge (24, 24) reaches SE Basalt Ridge (82, 58), East Rim Spire (96, 12), and tr_r4_grunt4a (26, 6),
    //    while tr_r4_rival4 (42, -36) and camp_forge_approach (54, -46) stay sealed.
    const preQuarryState: ProgressionGateState = {
      badges: [],
      storyFlags: [],
      defeatedTrainers: [],
      collectedItems: ["col_r4_gorge_winch"],
    };
    assert.equal(canWalkBetween("r4_cindersteppe", [24, 24], [82, 58], preQuarryState), true, "SE Basalt Ridge reachable before quarry unlocks");
    assert.equal(canWalkBetween("r4_cindersteppe", [24, 24], [96, 12], preQuarryState), true, "East Rim Spire reachable before quarry unlocks");
    assert.equal(canWalkBetween("r4_cindersteppe", [24, 24], [26, 6], preQuarryState), true, "tr_r4_grunt4a reachable before quarry unlocks");
    assert.equal(canWalkBetween("r4_cindersteppe", [24, 24], [42, -36], preQuarryState), false, "tr_r4_rival4 sealed before quarry unlocks");
    assert.equal(canWalkBetween("r4_cindersteppe", [24, 24], [54, -46], preQuarryState), false, "camp_forge_approach sealed before quarry unlocks");

    // 2. Once gate_r4_quarry unlocks, tr_r4_rival4 & camp_forge_approach open cleanly, while Frostspire Way Arch stays sealed behind gate_r4_forge.
    const postQuarryState: ProgressionGateState = {
      badges: [],
      storyFlags: [],
      defeatedTrainers: [],
      collectedItems: ["col_r4_gorge_winch", "col_r4_quarry_seal"],
    };
    assert.equal(canWalkBetween("r4_cindersteppe", [24, 24], [42, -36], postQuarryState), true, "tr_r4_rival4 opens after quarry unlocks");
    assert.equal(canWalkBetween("r4_cindersteppe", [24, 24], [54, -46], postQuarryState), true, "camp_forge_approach opens after quarry unlocks");
    assert.equal(canWalkBetween("r4_cindersteppe", [54, -46], [102, -94], postQuarryState), false, "Frostspire Way Arch sealed behind gate_r4_forge");

    // Town perimeter enclosure guarantees for Zones 3 & 4:
    // Players spawn inside the walled/fenced outpost, walk cleanly out the East Gate to the wilderness,
    // and can also loop around the outside to reach the NW outpost cache, while the outer walls physically block shortcuts.
    const emptyState: ProgressionGateState = { badges: [], storyFlags: [], defeatedTrainers: [], collectedItems: [] };
    assert.equal(canWalkBetween("r3_canopy", [-88, 76], [-54, 62], emptyState), true, "Fernhollow Outpost exits cleanly through East Gate");
    assert.equal(canWalkBetween("r3_canopy", [-88, 76], [-104, 52], emptyState), true, "Fernhollow Root Cache reachable around north fence");
    assert.equal(canWalkBetween("r4_cindersteppe", [-88, 76], [-54, 78], emptyState), true, "Redrock Outpost exits cleanly through East Gate");
    assert.equal(canWalkBetween("r4_cindersteppe", [-88, 76], [-108, 50], emptyState), true, "Redrock Outpost Cache reachable around north wall");
    assert.equal(canWalkBetween("r4_cindersteppe", [-88, 76], [-84, -74], emptyState), true, "Sun Mesa Shrine reachable from Redrock Outpost");

    const postForgeState: ProgressionGateState = {
      badges: [],
      storyFlags: ["r4_gorge_cleared"],
      defeatedTrainers: [],
      collectedItems: ["col_r4_gorge_winch", "col_r4_quarry_seal", "col_r4_forge_igniter"],
    };
    assert.equal(canWalkBetween("r4_cindersteppe", [54, -46], [102, -94], postForgeState), true, "Frostspire Way Arch opens after gate_r4_forge unlocks");

    // Zone 5 topological & Glacier Watch Outpost walled enclosure guarantees:
    assert.equal(canWalkBetween("r5_frostspire", [-88, 76], [-54, 78], emptyState), true, "Glacier Watch Outpost exits cleanly through East Gate");
    assert.equal(canWalkBetween("r5_frostspire", [-88, 76], [-108, 50], emptyState), true, "Glacier Watch Cache reachable around north wall");
    assert.equal(canWalkBetween("r5_frostspire", [-88, 76], [-84, -74], emptyState), true, "NW Starlight Shrine reachable from Glacier Watch Outpost");

    const preGlacierState: ProgressionGateState = {
      badges: [],
      storyFlags: [],
      defeatedTrainers: [],
      collectedItems: ["col_r5_ice_crank"],
    };
    assert.equal(canWalkBetween("r5_frostspire", [24, 24], [82, 58], preGlacierState), true, "SE Icicle Overlook reachable before glacier gate unlocks");
    assert.equal(canWalkBetween("r5_frostspire", [24, 24], [52, -16], preGlacierState), true, "Stray Crown Ice Camp reachable before glacier gate unlocks");
    assert.equal(canWalkBetween("r5_frostspire", [24, 24], [56, -18], preGlacierState), true, "Aurora Star Lens collectible reachable before glacier gate unlocks");
    assert.equal(canWalkBetween("r5_frostspire", [24, 24], [42, -36], preGlacierState), false, "tr_r5_rival5 sealed before gate_r5_glacier unlocks");
    assert.equal(canWalkBetween("r5_frostspire", [24, 24], [54, -46], preGlacierState), false, "camp_observatory_approach sealed before gate_r5_glacier unlocks");

    const postGlacierState: ProgressionGateState = {
      badges: [],
      storyFlags: [],
      defeatedTrainers: [],
      collectedItems: ["col_r5_ice_crank", "col_r5_glacier_key"],
    };
    assert.equal(canWalkBetween("r5_frostspire", [24, 24], [42, -36], postGlacierState), true, "tr_r5_rival5 opens after gate_r5_glacier unlocks");
    assert.equal(canWalkBetween("r5_frostspire", [24, 24], [54, -46], postGlacierState), true, "camp_observatory_approach opens after gate_r5_glacier unlocks");
    assert.equal(canWalkBetween("r5_frostspire", [54, -46], [102, -94], postGlacierState), false, "Skybound Way Arch sealed behind gate_r5_observatory");

    const postObservatoryState: ProgressionGateState = {
      badges: [],
      storyFlags: ["r5_camp_cleared"],
      defeatedTrainers: [],
      collectedItems: ["col_r5_ice_crank", "col_r5_glacier_key", "col_r5_star_lens"],
    };
    assert.equal(canWalkBetween("r5_frostspire", [54, -46], [102, -94], postObservatoryState), true, "Skybound Way Arch opens after gate_r5_observatory unlocks");
    assert.equal(canWalkBetween("r5_frostspire", [84, -78], [74, -86], postObservatoryState), true, "West Aurora Prism switch reachable inside Observatory");
    assert.equal(canWalkBetween("r5_frostspire", [84, -78], [92, -70], postObservatoryState), true, "East Aurora Prism switch reachable inside Observatory");

    // Zone 6 (Starfall Citadel) Cloudgate Landing enclosure, non-linear 3-seal & SW/SE Secret Overlook reachability, and BFS-sealed gate_c1_dais:
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [0, 14], emptyState), true, "Cloudgate Landing exits cleanly through North Gate to Central Skycourt");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [-28, 92], emptyState), true, "Cloudgate Spire Cache reachable by looping around outside balustrade");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [-92, 66], emptyState), true, "SW Secret Cloud Overlook (Lore Tablet 1) reachable from Cloudgate Landing");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [92, 66], emptyState), true, "SE Secret Cloud Overlook (Lore Tablet 2) reachable from Cloudgate Landing");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [-94, -18], emptyState), true, "Sun Constellation Seal reachable before gate_c1_dais unlocks");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [94, -18], emptyState), true, "Moon Constellation Seal reachable before gate_c1_dais unlocks");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [0, -24], emptyState), true, "Comet Constellation Seal reachable before gate_c1_dais unlocks");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [-14, -58], emptyState), false, "Starfall Dais Approach campfire sealed before all 3 seals are collected");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [0, -82], emptyState), false, "Captain Rook on Starfall Dais sealed before all 3 seals are collected");

    const twoSealsState: ProgressionGateState = {
      badges: [],
      storyFlags: [],
      defeatedTrainers: [],
      collectedItems: ["col_c1_sun_seal", "col_c1_moon_seal"],
    };
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [0, -82], twoSealsState), false, "Starfall Dais remains sealed with only 2 of 3 Constellation Seals");

    const allThreeSealsState: ProgressionGateState = {
      badges: [],
      storyFlags: [],
      defeatedTrainers: [],
      collectedItems: ["col_c1_sun_seal", "col_c1_moon_seal", "col_c1_comet_seal"],
    };
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [-14, -58], allThreeSealsState), true, "Starfall Dais Approach campfire opens once all 3 seals are collected");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [0, -82], allThreeSealsState), true, "Captain Rook on Starfall Dais opens once all 3 seals are collected");
    assert.equal(canWalkBetween("c1_starfall_citadel", [0, 88], [22, -62], allThreeSealsState), true, "Starfall Dais Sovereign Chest opens once all 3 seals are collected");
  } finally {
    (globalThis as any).window = prevWindow;
    (globalThis as any).document = prevDocument;
  }
});
