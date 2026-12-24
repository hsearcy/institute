import assert from "node:assert/strict";
import { describe, test } from "bun:test";
import { REGION_PODS, WAY_ARCHES } from "../../shared/src/wildreach";
import { terrainHeight } from "../src/monsters/WildreachWorld";
import {
  DEFAULT_MINIMAP_WORLD_RADIUS,
  ZONE_BOUNDS,
  getMinimapWorldRadius,
  getZoneMapLabels,
  isMarkerVisibleThroughFog,
  playerArrowAngle,
  playerFacingVector,
  renderZoneMapToCanvas,
  worldToMinimapOffset,
  worldToZoneUv,
  type ZoneMinimapFrame,
} from "../src/monsters/ui/ZoneMinimap";
import {
  ZoneFogTracker,
  decodeFogBits,
  encodeFogBits,
  isWorldRevealed,
} from "../src/monsters/ui/MapFog";

const close = (actual: number, expected: number, eps = 1e-6) => {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
};

describe("ZoneMinimap coordinate projection (north-up)", () => {
  test("maps zone bounds corners accurately for all 6 playable zones", () => {
    for (const zoneId of ["r1_sunmeadow", "r2_driftglass", "r3_canopy", "r4_cindersteppe", "r5_frostspire", "c1_starfall_citadel"] as const) {
      const b = ZONE_BOUNDS[zoneId];
      // Northwest corner (-X, -Z) -> (0, 0)
      const nw = worldToZoneUv(b.minX, b.minZ, zoneId);
      close(nw.u, 0);
      close(nw.v, 0);

      // Northeast corner (+X, -Z) -> (1, 0)
      const ne = worldToZoneUv(b.maxX, b.minZ, zoneId);
      close(ne.u, 1);
      close(ne.v, 0);

      // Southwest corner (-X, +Z) -> (0, 1)
      const sw = worldToZoneUv(b.minX, b.maxZ, zoneId);
      close(sw.u, 0);
      close(sw.v, 1);

      // Southeast corner (+X, +Z) -> (1, 1)
      const se = worldToZoneUv(b.maxX, b.maxZ, zoneId);
      close(se.u, 1);
      close(se.v, 1);
    }
  });

  test("places Beacon Town north, Pebble Pond southwest, and Windmill Hill east in r1_sunmeadow", () => {
    const compass = worldToZoneUv(0, -52, "r1_sunmeadow");
    const atlas = worldToZoneUv(0, -40, "r1_sunmeadow");
    const beaconTown = worldToZoneUv(0, -42, "r1_sunmeadow");
    const pebblePond = worldToZoneUv(-56, 36, "r1_sunmeadow");
    const bridge = worldToZoneUv(62, 142, "r1_sunmeadow");
    const windmill = worldToZoneUv(168, 96, "r1_sunmeadow");

    // Grand Compass is directly north of Atlas Plaza
    close(compass.u, atlas.u);
    assert.ok(compass.v < atlas.v, "Grand Compass (-52) must be north (smaller v) of Atlas Plaza (-40)");

    // Beacon Town is in the northern sector (upper half of map)
    assert.ok(beaconTown.v < 0.25, `Beacon Town v=${beaconTown.v} should be near top/north`);

    // Pebble Pond is west (-X) and south (+Z) of Beacon Town, and underwater
    assert.ok(pebblePond.u < beaconTown.u, "Pebble Pond should be west of Beacon Town");
    assert.ok(pebblePond.v > beaconTown.v, "Pebble Pond should be south of Beacon Town");
    assert.ok(terrainHeight(-56, 36, "r1_sunmeadow") < 0.02, "Pebble Pond center should be underwater");

    // Pebblebrook Bridge is south and east of Beacon Town
    assert.ok(bridge.u > beaconTown.u, "Pebblebrook Bridge should be east of Beacon Town");
    assert.ok(bridge.v > pebblePond.v, "Pebblebrook Bridge should be south of Pebble Pond");

    // Old Windmill Hill is east of both Beacon Town and Pebblebrook Bridge
    assert.ok(windmill.u > bridge.u, "Old Windmill Hill should be east of Pebblebrook Bridge");
  });

  test("places expanded Driftglass Coast landmarks in accurate cardinal positions and uses world radius 105", () => {
    assert.equal(getMinimapWorldRadius("r2_driftglass"), 105);
    assert.deepEqual(ZONE_BOUNDS.r2_driftglass, { minX: -165, maxX: 175, minZ: -125, maxZ: 135 });

    const saltpray = worldToZoneUv(-122, 8, "r2_driftglass");
    const beach = worldToZoneUv(-48, 4, "r2_driftglass");
    const causeway = worldToZoneUv(44, 6, "r2_driftglass");
    const tidecave = worldToZoneUv(124, 72, "r2_driftglass");
    const lighthouse = worldToZoneUv(134, -84, "r2_driftglass");

    assert.ok(saltpray.u < beach.u && beach.u < causeway.u && causeway.u < lighthouse.u);
    assert.ok(lighthouse.v < causeway.v, "Leaning Lighthouse should be north of the causeway");
    assert.ok(tidecave.v > causeway.v, "Smuggler's Tidecave should be south of the causeway");
  });

  test("places Whispering Canopy landmarks in accurate cardinal positions and uses world radius 95", () => {
    assert.equal(getMinimapWorldRadius("r3_canopy"), 95);
    assert.deepEqual(ZONE_BOUNDS.r3_canopy, { minX: -130, maxX: 130, minZ: -120, maxZ: 120 });

    const fernhollow = worldToZoneUv(-86, 74, "r3_canopy");
    const lanternBoughs = worldToZoneUv(18, 22, "r3_canopy");
    const fireflyHollow = worldToZoneUv(52, -46, "r3_canopy");
    const treetopRing = worldToZoneUv(82, -76, "r3_canopy");
    const cinderArch = worldToZoneUv(98, -92, "r3_canopy");

    assert.ok(fernhollow.u < lanternBoughs.u && lanternBoughs.u < fireflyHollow.u);
    assert.ok(fireflyHollow.u < treetopRing.u && treetopRing.u < cinderArch.u);
    assert.ok(cinderArch.v < treetopRing.v && treetopRing.v < fireflyHollow.v);
    assert.ok(fireflyHollow.v < lanternBoughs.v && lanternBoughs.v < fernhollow.v);
  });

  test("places Cindersteppe Basin landmarks in accurate cardinal positions and uses world radius 95", () => {
    assert.equal(getMinimapWorldRadius("r4_cindersteppe"), 95);
    assert.deepEqual(ZONE_BOUNDS.r4_cindersteppe, { minX: -135, maxX: 135, minZ: -125, maxZ: 125 });

    const redrock = worldToZoneUv(-90, 74, "r4_cindersteppe");
    const sunMesa = worldToZoneUv(-84, -74, "r4_cindersteppe");
    const amberGorge = worldToZoneUv(36, 12, "r4_cindersteppe");
    const basaltRidge = worldToZoneUv(78, 54, "r4_cindersteppe");
    const obsidianForge = worldToZoneUv(84, -78, "r4_cindersteppe");
    const frostspireArch = worldToZoneUv(102, -94, "r4_cindersteppe");

    assert.ok(redrock.u < amberGorge.u && amberGorge.u < obsidianForge.u && obsidianForge.u < frostspireArch.u);
    assert.ok(sunMesa.v < redrock.v, "Sun Mesa Shrine should be north of Redrock Outpost");
    assert.ok(basaltRidge.v > amberGorge.v, "Basalt Ridge should be south of Amber Gorge");
    assert.ok(frostspireArch.v < obsidianForge.v && obsidianForge.v < amberGorge.v);
  });

  test("places Frostspire Peaks landmarks in accurate cardinal positions and uses world radius 95", () => {
    assert.equal(getMinimapWorldRadius("r5_frostspire"), 95);
    assert.deepEqual(ZONE_BOUNDS.r5_frostspire, { minX: -135, maxX: 135, minZ: -125, maxZ: 125 });

    const glacierWatch = worldToZoneUv(-90, 74, "r5_frostspire");
    const starlightShrine = worldToZoneUv(-84, -74, "r5_frostspire");
    const crystalGorge = worldToZoneUv(36, 12, "r5_frostspire");
    const icicleOverlook = worldToZoneUv(78, 54, "r5_frostspire");
    const observatory = worldToZoneUv(84, -78, "r5_frostspire");
    const skyboundArch = worldToZoneUv(102, -94, "r5_frostspire");

    assert.ok(glacierWatch.u < crystalGorge.u && crystalGorge.u < observatory.u && observatory.u < skyboundArch.u);
    assert.ok(starlightShrine.v < glacierWatch.v, "Starlight Shrine should be north of Glacier Watch Outpost");
    assert.ok(icicleOverlook.v > crystalGorge.v, "Icicle Overlook should be south of Crystal Gorge");
    assert.ok(skyboundArch.v < observatory.v && observatory.v < crystalGorge.v);
  });

  test("places Starfall Citadel landmarks in accurate cardinal positions and uses world radius 95", () => {
    assert.equal(getMinimapWorldRadius("c1_starfall_citadel"), 95);
    assert.deepEqual(ZONE_BOUNDS.c1_starfall_citadel, { minX: -135, maxX: 135, minZ: -125, maxZ: 125 });

    const cloudgate = worldToZoneUv(0, 88, "c1_starfall_citadel");
    const skycourt = worldToZoneUv(0, 18, "c1_starfall_citadel");
    const sunburst = worldToZoneUv(-72, 12, "c1_starfall_citadel");
    const prism = worldToZoneUv(72, 12, "c1_starfall_citadel");
    const dais = worldToZoneUv(0, -78, "c1_starfall_citadel");

    assert.ok(sunburst.u < skycourt.u && skycourt.u < prism.u);
    assert.ok(dais.v < skycourt.v && skycourt.v < cloudgate.v);
  });

  test("projects cardinal offsets accurately on the player-centered minimap", () => {
    const radiusPx = 66;
    const worldRadius = DEFAULT_MINIMAP_WORLD_RADIUS;

    // North (-Z) -> UP (-dy)
    const north = worldToMinimapOffset(10, 20 - worldRadius, 10, 20, radiusPx, worldRadius);
    close(north.dx, 0);
    close(north.dy, -radiusPx);
    close(north.distRatio, 1);

    // South (+Z) -> DOWN (+dy)
    const south = worldToMinimapOffset(10, 20 + worldRadius, 10, 20, radiusPx, worldRadius);
    close(south.dx, 0);
    close(south.dy, radiusPx);
    close(south.distRatio, 1);

    // East (+X) -> RIGHT (+dx)
    const east = worldToMinimapOffset(10 + worldRadius * 0.5, 20, 10, 20, radiusPx, worldRadius);
    close(east.dx, radiusPx * 0.5);
    close(east.dy, 0);
    close(east.distRatio, 0.5);

    // West (-X) -> LEFT (-dx)
    const west = worldToMinimapOffset(10 - worldRadius * 0.5, 20, 10, 20, radiusPx, worldRadius);
    close(west.dx, -radiusPx * 0.5);
    close(west.dy, 0);
    close(west.distRatio, 0.5);
  });
});

describe("ZoneMinimap player facing angle", () => {
  test("maps all four cardinal yaws to north-up screen directions", () => {
    // yaw = PI -> facing -Z (North = UP, canvas angle -PI/2)
    const northVec = playerFacingVector(Math.PI);
    close(northVec.dx, 0);
    close(northVec.dy, -1);
    close(playerArrowAngle(Math.PI), -Math.PI / 2);

    // yaw = 0 -> facing +Z (South = DOWN, canvas angle +PI/2)
    const southVec = playerFacingVector(0);
    close(southVec.dx, 0);
    close(southVec.dy, 1);
    close(playerArrowAngle(0), Math.PI / 2);

    // yaw = +PI/2 -> facing +X (East = RIGHT, canvas angle 0)
    const eastVec = playerFacingVector(Math.PI / 2);
    close(eastVec.dx, 1);
    close(eastVec.dy, 0);
    close(playerArrowAngle(Math.PI / 2), 0);

    // yaw = -PI/2 -> facing -X (West = LEFT, canvas angle ±PI)
    const westVec = playerFacingVector(-Math.PI / 2);
    close(westVec.dx, -1);
    close(westVec.dy, 0);
    close(Math.abs(playerArrowAngle(-Math.PI / 2)), Math.PI);
  });

  test("maps diagonal yaws to matching quadrants", () => {
    // Northeast (+X, -Z): yaw = 3*PI/4 -> (+dx, -dy), angle = -PI/4
    const ne = playerFacingVector((3 * Math.PI) / 4);
    assert.ok(ne.dx > 0 && ne.dy < 0);
    close(playerArrowAngle((3 * Math.PI) / 4), -Math.PI / 4);

    // Southeast (+X, +Z): yaw = PI/4 -> (+dx, +dy), angle = +PI/4
    const se = playerFacingVector(Math.PI / 4);
    assert.ok(se.dx > 0 && se.dy > 0);
    close(playerArrowAngle(Math.PI / 4), Math.PI / 4);

    // Southwest (-X, +Z): yaw = -PI/4 -> (-dx, +dy), angle = +3*PI/4
    const sw = playerFacingVector(-Math.PI / 4);
    assert.ok(sw.dx < 0 && sw.dy > 0);
    close(playerArrowAngle(-Math.PI / 4), (3 * Math.PI) / 4);

    // Northwest (-X, -Z): yaw = -3*PI/4 -> (-dx, -dy), angle = -3*PI/4
    const nw = playerFacingVector((-3 * Math.PI) / 4);
    assert.ok(nw.dx < 0 && nw.dy < 0);
    close(playerArrowAngle((-3 * Math.PI) / 4), (-3 * Math.PI) / 4);
  });
});

describe("ZoneMinimap sub-area labels and headless rendering safety", () => {
  test("includes Beacon Town in r1_sunmeadow and keeps all labels & Way Arches within bounds", () => {
    const valleyLabels = getZoneMapLabels("r1_sunmeadow");
    assert.ok(
      valleyLabels.some((l) => l.name === "Beacon Town" && l.x === 0 && l.z === -42),
      "r1_sunmeadow map labels must include Beacon Town at (0, -42)",
    );
    for (const sub of REGION_PODS.r1_sunmeadow.subAreas) {
      assert.ok(valleyLabels.some((l) => l.id === sub.id));
    }

    const coastLabels = getZoneMapLabels("r2_driftglass");
    assert.ok(
      coastLabels.some((l) => l.name === "Saltpray Post"),
      "r2_driftglass map labels must include Saltpray Post",
    );
    assert.ok(
      coastLabels.some((l) => l.name.includes("Shellwind")),
      "r2_driftglass map labels must include Shellwind Beach",
    );
    assert.ok(
      coastLabels.some((l) => l.name.includes("Causeway")),
      "r2_driftglass map labels must include Pier & Causeway",
    );
    assert.ok(
      coastLabels.some((l) => l.name.includes("Tidecave")),
      "r2_driftglass map labels must include Smuggler's Tidecave",
    );
    assert.ok(
      coastLabels.some((l) => l.name.includes("Lighthouse")),
      "r2_driftglass map labels must include The Leaning Lighthouse",
    );

    for (const zoneId of ["r1_sunmeadow", "r2_driftglass", "r3_canopy", "r4_cindersteppe", "r5_frostspire", "c1_starfall_citadel"] as const) {
      const labels = getZoneMapLabels(zoneId);
      assert.ok(labels.length > 0, `Zone ${zoneId} should have map labels`);
      for (const label of labels) {
        const { u, v } = worldToZoneUv(label.x, label.z, zoneId);
        assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1, `Label ${label.name} out of bounds`);
      }
    }

    for (const arch of WAY_ARCHES) {
      const { u, v } = worldToZoneUv(arch.x, arch.z, arch.zoneId);
      assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1, `Way arch ${arch.id} out of bounds`);
    }
  });

  test("renderZoneMapToCanvas runs cleanly in headless environments with a mock canvas", () => {
    const drawnTexts: string[] = [];
    const noop = () => {};
    const mockGradient = { addColorStop: noop };
    const mockCtx = {
      save: noop,
      restore: noop,
      setTransform: noop,
      clearRect: noop,
      fillRect: noop,
      strokeRect: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      arc: noop,
      arcTo: noop,
      fill: noop,
      stroke: noop,
      clip: noop,
      translate: noop,
      rotate: noop,
      drawImage: noop,
      createRadialGradient: () => mockGradient,
      createLinearGradient: () => mockGradient,
      measureText: (text: string) => ({ width: text.length * 6 }),
      strokeText: noop,
      fillText: (text: string) => {
        drawnTexts.push(text);
      },
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      lineCap: "butt",
      lineJoin: "miter",
      font: "",
      textAlign: "left",
      textBaseline: "alphabetic",
      shadowColor: "",
      shadowBlur: 0,
      shadowOffsetY: 0,
    };

    const mockCanvas = {
      width: 640,
      height: 460,
      clientWidth: 0,
      clientHeight: 0,
      getContext: () => mockCtx,
    } as unknown as HTMLCanvasElement;

    const frame: ZoneMinimapFrame = {
      zoneId: "r1_sunmeadow",
      playerX: 0,
      playerZ: -40,
      playerYaw: Math.PI,
      areaLabel: "Beacon Town",
      markers: [
        { x: 10, z: -37, kind: "campfire", label: "Beacon Town" },
        { x: 0, z: -52, kind: "compass_ready" },
        { x: 172, z: -62, kind: "warden" },
        { x: 206, z: -68, kind: "wayarch" },
        { x: -34, z: -54, kind: "chest" },
        { x: 6, z: 76, kind: "trainer" },
        { x: 22, z: 128, kind: "rival" },
        { x: 0, z: -45, kind: "npc_turnin" },
      ],
    };

    renderZoneMapToCanvas(mockCanvas, frame);

    assert.ok(drawnTexts.includes("Sunmeadow Valley"), "should draw zone title");
    assert.ok(drawnTexts.includes("Beacon Town"), "should draw Beacon Town sub-area label");
    assert.ok(drawnTexts.includes("Birchlight Meadow"), "should draw Birchlight Meadow label");
    assert.ok(drawnTexts.includes("Pebblebrook Crossing"), "should draw Pebblebrook Crossing label");
    assert.ok(drawnTexts.includes("N"), "should draw compass rose N label");
    assert.ok(drawnTexts.includes("You"), "should draw legend You entry");

    drawnTexts.length = 0;
    const canopyFrame: ZoneMinimapFrame = {
      zoneId: "r3_canopy",
      playerX: -88,
      playerZ: 76,
      playerYaw: 0.7,
      areaLabel: "Fernhollow Outpost",
      markers: [
        { x: -82, z: 70, kind: "campfire", label: "Fernhollow Outpost" },
        { x: 18, z: 22, kind: "campfire", label: "Lantern Boughs" },
        { x: 52, z: -46, kind: "campfire", label: "Firefly Hollow" },
        { x: 84, z: -76, kind: "warden" },
        { x: 98, z: -92, kind: "wayarch" },
      ],
    };
    renderZoneMapToCanvas(mockCanvas, canopyFrame);
    assert.ok(drawnTexts.includes("Whispering Canopy"), "should draw Whispering Canopy zone title");
    assert.ok(drawnTexts.includes("Fernhollow Outpost"), "should draw Fernhollow Outpost label");

    drawnTexts.length = 0;
    const cinderFrame: ZoneMinimapFrame = {
      zoneId: "r4_cindersteppe",
      playerX: -88,
      playerZ: 76,
      playerYaw: 0.7,
      areaLabel: "Redrock Outpost",
      markers: [
        { x: -84, z: 70, kind: "campfire", label: "Redrock Outpost" },
        { x: 24, z: 24, kind: "campfire", label: "Amber Gorge" },
        { x: 54, z: -46, kind: "campfire", label: "Obsidian Forge Approach" },
        { x: 84, z: -78, kind: "warden" },
        { x: 102, z: -94, kind: "wayarch" },
      ],
    };
    renderZoneMapToCanvas(mockCanvas, cinderFrame);
    assert.ok(drawnTexts.includes("Cindersteppe Basin"), "should draw Cindersteppe Basin zone title");
    assert.ok(drawnTexts.includes("Redrock Outpost"), "should draw Redrock Outpost label");

    drawnTexts.length = 0;
    const frostFrame: ZoneMinimapFrame = {
      zoneId: "r5_frostspire",
      playerX: -88,
      playerZ: 76,
      playerYaw: 0.7,
      areaLabel: "Glacier Watch Outpost",
      markers: [
        { x: -84, z: 70, kind: "campfire", label: "Glacier Watch Outpost" },
        { x: 24, z: 24, kind: "campfire", label: "Crystal Gorge" },
        { x: 54, z: -46, kind: "campfire", label: "Aurora Observatory Approach" },
        { x: 84, z: -78, kind: "warden" },
        { x: 102, z: -94, kind: "wayarch" },
      ],
    };
    renderZoneMapToCanvas(mockCanvas, frostFrame);
    assert.ok(drawnTexts.includes("Frostspire Peaks"), "should draw Frostspire Peaks zone title");
    assert.ok(drawnTexts.includes("Glacier Watch Outpost"), "should draw Glacier Watch Outpost label");

    drawnTexts.length = 0;
    const citadelFrame: ZoneMinimapFrame = {
      zoneId: "c1_starfall_citadel",
      playerX: 0,
      playerZ: 88,
      playerYaw: Math.PI,
      areaLabel: "Cloudgate Landing",
      markers: [
        { x: 12, z: 82, kind: "campfire", label: "Cloudgate Landing" },
        { x: -68, z: 22, kind: "campfire", label: "Sunburst Cloister" },
        { x: 68, z: 22, kind: "campfire", label: "Prism Observatory" },
        { x: -14, z: -58, kind: "campfire", label: "Starfall Dais Approach" },
        { x: 0, z: -82, kind: "warden" },
        { x: 0, z: 102, kind: "wayarch" },
      ],
    };
    renderZoneMapToCanvas(mockCanvas, citadelFrame);
    assert.ok(drawnTexts.includes("Starfall Citadel"), "should draw Starfall Citadel zone title");
    assert.ok(drawnTexts.includes("Cloudgate Landing"), "should draw Cloudgate Landing label");
    assert.ok(drawnTexts.includes("The Starfall Dais"), "should draw The Starfall Dais label");
  });

  test("hides unexplored markers & labels under local map fog until revealed, and persists across encode/decode", () => {
    const tracker = new ZoneFogTracker();
    tracker.loadProfile("fog-test");
    tracker.seedZoneOnEnter("c1_starfall_citadel");

    const snap = tracker.getSnapshot("c1_starfall_citadel");
    assert.equal(snap.fullyCharted, false);
    assert.ok(snap.chartedPct > 0 && snap.chartedPct < 50, "fresh zone starts mostly fogged");

    // Cloudgate Landing (safe town) is revealed, while far north Starfall Dais is hidden
    assert.equal(isWorldRevealed(snap.bits, "c1_starfall_citadel", 0, 88), true);
    assert.equal(isWorldRevealed(snap.bits, "c1_starfall_citadel", 0, -82), false);

    // Warden & chests under fog stay hidden; town quest turn-in pins stay visible
    assert.equal(
      isMarkerVisibleThroughFog({ x: 0, z: -82, kind: "warden" }, snap),
      false,
    );
    assert.equal(
      isMarkerVisibleThroughFog({ x: 0, z: 76, kind: "npc_turnin" }, snap),
      true,
    );

    // Walking to Starfall Dais reveals it and increments version
    const prevVersion = snap.version;
    assert.equal(tracker.revealAt("c1_starfall_citadel", 0, -82), true);
    const snapAfter = tracker.getSnapshot("c1_starfall_citadel");
    assert.ok(snapAfter.version > prevVersion);
    assert.equal(isWorldRevealed(snapAfter.bits, "c1_starfall_citadel", 0, -82), true);
    assert.equal(
      isMarkerVisibleThroughFog({ x: 0, z: -82, kind: "warden" }, snapAfter),
      true,
    );

    // Base64 persistence round-trips cleanly
    const encoded = encodeFogBits(snapAfter.bits);
    const decoded = decodeFogBits(encoded);
    assert.equal(isWorldRevealed(decoded, "c1_starfall_citadel", 0, -82), true);
    assert.equal(isWorldRevealed(decoded, "c1_starfall_citadel", -94, -18), false);

    // Headless render hides unrevealed sub-area labels and shows % Charted in header
    const drawnTexts: string[] = [];
    const mockCtx: Record<string, unknown> = {
      save() {}, restore() {}, setTransform() {}, clearRect() {}, fillRect() {},
      strokeRect() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
      arc() {}, arcTo() {}, ellipse() {}, quadraticCurveTo() {}, fill() {}, stroke() {}, clip() {},
      translate() {}, rotate() {}, drawImage() {},
      createRadialGradient() { return { addColorStop() {} }; },
      createLinearGradient() { return { addColorStop() {} }; },
      measureText(text: string) { return { width: text.length * 7 }; },
      strokeText() {},
      fillText(text: string) { drawnTexts.push(text); },
    };
    const mockCanvas = {
      width: 680, height: 500, clientWidth: 680, clientHeight: 500,
      getContext() { return mockCtx; },
    } as unknown as HTMLCanvasElement;

    renderZoneMapToCanvas(mockCanvas, {
      zoneId: "c1_starfall_citadel",
      playerX: 0,
      playerZ: 88,
      playerYaw: Math.PI,
      areaLabel: "Cloudgate Landing",
      markers: [
        { x: 12, z: 82, kind: "campfire" },
        { x: 0, z: -82, kind: "warden" },
      ],
      fog: snap,
    });
    assert.ok(drawnTexts.includes("Cloudgate Landing"), "revealed town label should draw");
    assert.ok(!drawnTexts.includes("The Starfall Dais"), "fogged Dais label should stay hidden");
    assert.ok(
      drawnTexts.some((t) => t.includes("% Charted")),
      "local map header should show % Charted progress",
    );
  });
});
