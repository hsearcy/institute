import { REGION_PODS, ZONE_BOUNDS, type PlayableZoneId } from "@institute/shared";
import { terrainHeight } from "../WildreachWorld";
import type { MapLayout, MapRect } from "./MapViewport";
import {
  FOG_GRID_SIZE,
  getFogBit,
  isWorldRevealed,
  type MapFogSnapshot,
} from "./MapFog";

export interface MinimapMarker {
  x: number;
  z: number;
  kind:
    | "campfire"
    | "trainer"
    | "warden"
    | "rival"
    | "npc_turnin"
    | "compass_ready"
    | "wayarch"
    | "chest";
  label?: string;
}

export interface ZoneMinimapFrame {
  zoneId: PlayableZoneId;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  areaLabel: string;
  markers: MinimapMarker[];
  fog?: MapFogSnapshot;
}

const FOG_CANVAS_SIZE = 192;
const fogCanvasCache = new Map<
  PlayableZoneId,
  { version: number; canvas: HTMLCanvasElement }
>();

/**
 * Generates and caches a soft-edged storybook Veil fog mask for a zone.
 * Re-rasterizes only when the zone's fog exploration version increments.
 */
function getFogOverlayCanvas(fog: MapFogSnapshot): HTMLCanvasElement | null {
  if (fog.fullyCharted || typeof document === "undefined") return null;
  const cached = fogCanvasCache.get(fog.zoneId);
  if (cached && cached.version === fog.version) return cached.canvas;

  const canvas = cached?.canvas ?? document.createElement("canvas");
  if (canvas.width !== FOG_CANVAS_SIZE || canvas.height !== FOG_CANVAS_SIZE) {
    canvas.width = FOG_CANVAS_SIZE;
    canvas.height = FOG_CANVAS_SIZE;
  }
  const fctx = canvas.getContext("2d");
  if (!fctx) return null;

  const W = FOG_CANVAS_SIZE;
  const H = FOG_CANVAS_SIZE;
  fctx.clearRect(0, 0, W, H);
  fctx.globalCompositeOperation = "source-over";

  // Storybook Veil mist palette tailored softly to each biome's cartography
  const isCitadel = fog.zoneId === "c1_starfall_citadel";
  const isFrost = fog.zoneId === "r5_frostspire";
  const baseGrad = fctx.createLinearGradient(0, 0, W, H);
  if (isCitadel) {
    baseGrad.addColorStop(0, "rgba(210, 214, 232, 0.96)");
    baseGrad.addColorStop(1, "rgba(182, 188, 216, 0.96)");
  } else if (isFrost) {
    baseGrad.addColorStop(0, "rgba(222, 232, 242, 0.96)");
    baseGrad.addColorStop(1, "rgba(198, 214, 228, 0.96)");
  } else {
    baseGrad.addColorStop(0, "rgba(235, 225, 202, 0.96)");
    baseGrad.addColorStop(1, "rgba(218, 204, 174, 0.96)");
  }
  fctx.fillStyle = baseGrad;
  fctx.fillRect(0, 0, W, H);

  // Subtle painted cloud swirls across the Veil fog so uncharted space feels handcrafted
  for (let i = 0; i < 28; i++) {
    const cx = ((i * 53 + 17) % 100) * 0.01 * W;
    const cy = ((i * 37 + 29) % 100) * 0.01 * H;
    const rx = 14 + (i % 5) * 6;
    const ry = rx * 0.62;
    const g = fctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    g.addColorStop(0, isCitadel ? "rgba(242, 240, 255, 0.34)" : "rgba(255, 250, 238, 0.36)");
    g.addColorStop(1, "rgba(255, 250, 238, 0)");
    fctx.save();
    fctx.translate(cx, cy);
    fctx.scale(1, ry / rx);
    fctx.fillStyle = g;
    fctx.beginPath();
    fctx.arc(0, 0, rx, 0, Math.PI * 2);
    fctx.fill();
    fctx.restore();
  }

  // Faint antique cartography grid lines inside the mist
  fctx.strokeStyle = isCitadel ? "rgba(86, 94, 134, 0.12)" : "rgba(124, 98, 66, 0.11)";
  fctx.lineWidth = 0.8;
  for (let g = 1; g < 6; g++) {
    const p = (g / 6) * W;
    fctx.beginPath();
    fctx.moveTo(p, 0);
    fctx.lineTo(p, H);
    fctx.moveTo(0, p);
    fctx.lineTo(W, p);
    fctx.stroke();
  }

  // Carve smooth feathered exploration cutouts for every uncovered grid cell
  fctx.globalCompositeOperation = "destination-out";
  const cellPx = W / FOG_GRID_SIZE;
  const brushR = cellPx * 1.85;
  for (let gz = 0; gz < FOG_GRID_SIZE; gz++) {
    const cy = (gz + 0.5) * cellPx;
    for (let gx = 0; gx < FOG_GRID_SIZE; gx++) {
      if (!getFogBit(fog.bits, gx, gz)) continue;
      const cx = (gx + 0.5) * cellPx;
      const cut = fctx.createRadialGradient(cx, cy, cellPx * 0.48, cx, cy, brushR);
      cut.addColorStop(0, "rgba(0, 0, 0, 1)");
      cut.addColorStop(0.62, "rgba(0, 0, 0, 0.88)");
      cut.addColorStop(1, "rgba(0, 0, 0, 0)");
      fctx.fillStyle = cut;
      fctx.beginPath();
      fctx.arc(cx, cy, brushR, 0, Math.PI * 2);
      fctx.fill();
    }
  }
  fctx.globalCompositeOperation = "source-over";

  fogCanvasCache.set(fog.zoneId, { version: fog.version, canvas });
  return canvas;
}

export function isMarkerVisibleThroughFog(
  marker: MinimapMarker,
  fog: MapFogSnapshot | undefined,
): boolean {
  if (!fog || fog.fullyCharted) return true;
  if (marker.kind === "npc_turnin" || marker.kind === "compass_ready") return true;
  return isWorldRevealed(fog.bits, fog.zoneId, marker.x, marker.z);
}

export { ZONE_BOUNDS, type ZoneBounds } from "@institute/shared";

export const DEFAULT_MINIMAP_WORLD_RADIUS = 115;

export function getMinimapWorldRadius(zoneId: PlayableZoneId): number {
  if (zoneId === "r2_driftglass") return 105;
  if (zoneId === "r3_canopy") return 95;
  if (zoneId === "r4_cindersteppe") return 95;
  if (zoneId === "r5_frostspire") return 95;
  if (zoneId === "c1_starfall_citadel") return 95;
  return DEFAULT_MINIMAP_WORLD_RADIUS;
}

/**
 * Maps world (x, z) coordinates into normalized [0..1] zone UV coordinates.
 * North-up orientation: -Z maps toward v = 0 (top), +Z toward v = 1 (bottom),
 * -X maps toward u = 0 (left), +X toward u = 1 (right).
 */
export function worldToZoneUv(
  x: number,
  z: number,
  zoneId: PlayableZoneId,
): { u: number; v: number } {
  const b = ZONE_BOUNDS[zoneId];
  return {
    u: (x - b.minX) / (b.maxX - b.minX),
    v: (z - b.minZ) / (b.maxZ - b.minZ),
  };
}

/**
 * Projects a world point onto a player-centered north-up minimap offset in pixels.
 * +dx is East (+X), +dy is South (+Z), -dy is North (-Z).
 */
export function worldToMinimapOffset(
  worldX: number,
  worldZ: number,
  playerX: number,
  playerZ: number,
  radiusPx: number,
  worldRadius: number = DEFAULT_MINIMAP_WORLD_RADIUS,
): { dx: number; dy: number; distRatio: number } {
  const scale = radiusPx / worldRadius;
  const dx = (worldX - playerX) * scale;
  const dy = (worldZ - playerZ) * scale;
  const distRatio = Math.hypot(dx, dy) / Math.max(1e-6, radiusPx);
  return { dx, dy, distRatio };
}

/**
 * Unit facing vector in north-up 2D canvas coordinates (+x = East, +y = South, -y = North).
 * Matches Wildreach/Three.js yaw convention where forward = (sin(yaw), cos(yaw)).
 */
export function playerFacingVector(playerYaw: number): { dx: number; dy: number } {
  return {
    dx: Math.sin(playerYaw),
    dy: Math.cos(playerYaw),
  };
}

/**
 * Canvas rotation angle (radians, 0 = East/+x, +PI/2 = South/+y, -PI/2 = North/-y)
 * for a player arrow whose forward tip points along +x in local coordinates.
 */
export function playerArrowAngle(playerYaw: number): number {
  return Math.atan2(Math.cos(playerYaw), Math.sin(playerYaw));
}

/**
 * Sub-area labels shown on the full Local Zone Map (includes Beacon Town in r1_sunmeadow).
 */
export function getZoneMapLabels(
  zoneId: PlayableZoneId,
): Array<{ id: string; name: string; x: number; z: number }> {
  const pod = REGION_PODS[zoneId];
  const labels = pod.subAreas.map((area) => ({
    id: area.id,
    name: area.name,
    x: area.x,
    z: area.z,
  }));
  if (zoneId === "r1_sunmeadow") {
    labels.unshift({
      id: "beacon_town",
      name: "Beacon Town",
      x: 0,
      z: -42,
    });
  } else if (zoneId === "r2_driftglass") {
    const hasStandaloneSaltpray = labels.some(
      (l) => l.name.toLowerCase() === "saltpray post" && l.x <= -90,
    );
    if (!hasStandaloneSaltpray) {
      return [
        { id: "r2_saltpray", name: "Saltpray Post", x: -122, z: 6 },
        { id: "r2_beach", name: "Shellwind Beach", x: -48, z: 4 },
        { id: "r2_causeway", name: "Pier & Causeway", x: 44, z: 6 },
        { id: "r2_tidecave", name: "Smuggler's Tidecave", x: 124, z: 72 },
        { id: "r2_sanctum", name: "The Leaning Lighthouse", x: 134, z: -84 },
      ];
    }
  } else if (zoneId === "r3_canopy") {
    if (labels.length === 0) {
      labels.push(
        { id: "r3_outpost", name: "Fernhollow Outpost", x: -86, z: 74 },
        { id: "r3_mossroot", name: "Mossroot Floor", x: -42, z: 30 },
        { id: "r3_boughs", name: "Lantern Boughs", x: 34, z: 16 },
        { id: "r3_hollow", name: "Firefly Hollow", x: 52, z: -46 },
        { id: "r3_sanctum", name: "The Treetop Ring", x: 82, z: -76 },
      );
    } else if (!labels.some((l) => l.name.toLowerCase().includes("fernhollow"))) {
      labels.unshift({
        id: "r3_outpost",
        name: "Fernhollow Outpost",
        x: -86,
        z: 74,
      });
    }
    if (!labels.some((l) => l.id === "r3_mossveil_shrine")) {
      labels.push({
        id: "r3_mossveil_shrine",
        name: "Mossveil Shrine",
        x: -82,
        z: -72,
      });
    }
  } else if (zoneId === "r4_cindersteppe") {
    if (labels.length === 0) {
      labels.push(
        { id: "r4_outpost", name: "Redrock Outpost", x: -90, z: 74 },
        { id: "r4_mesas", name: "Terracotta Mesas", x: -56, z: 0 },
        { id: "r4_gorge", name: "Amber Gorge", x: 36, z: 12 },
        { id: "r4_sanctum", name: "The Obsidian Forge", x: 84, z: -78 },
      );
    } else if (!labels.some((l) => l.name.toLowerCase().includes("redrock"))) {
      labels.unshift({
        id: "r4_outpost",
        name: "Redrock Outpost",
        x: -90,
        z: 74,
      });
    }
    if (!labels.some((l) => l.id === "r4_sun_mesa_shrine")) {
      labels.push({
        id: "r4_sun_mesa_shrine",
        name: "Sun Mesa Shrine",
        x: -84,
        z: -74,
      });
    }
    if (!labels.some((l) => l.id === "r4_basalt_ridge")) {
      labels.push({
        id: "r4_basalt_ridge",
        name: "Basalt Ridge",
        x: 78,
        z: 54,
      });
    }
    if (!labels.some((l) => l.id === "r4_frostspire_arch")) {
      labels.push({
        id: "r4_frostspire_arch",
        name: "Frostspire Way Arch",
        x: 102,
        z: -94,
      });
    }
  } else if (zoneId === "r5_frostspire") {
    if (labels.length === 0) {
      labels.push(
        { id: "r5_outpost", name: "Glacier Watch Outpost", x: -90, z: 74 },
        { id: "r5_mirrorlake", name: "Mirrorlake Pass", x: -56, z: 0 },
        { id: "r5_glacier", name: "Crystal Gorge", x: 36, z: 12 },
        { id: "r5_sanctum", name: "The Aurora Observatory", x: 84, z: -78 },
      );
    } else if (!labels.some((l) => l.name.toLowerCase().includes("glacier watch"))) {
      labels.unshift({
        id: "r5_outpost",
        name: "Glacier Watch Outpost",
        x: -90,
        z: 74,
      });
    }
    if (!labels.some((l) => l.id === "r5_starlight_shrine")) {
      labels.push({
        id: "r5_starlight_shrine",
        name: "Starlight Shrine",
        x: -84,
        z: -74,
      });
    }
    if (!labels.some((l) => l.id === "r5_icicle_overlook")) {
      labels.push({
        id: "r5_icicle_overlook",
        name: "Icicle Overlook",
        x: 78,
        z: 54,
      });
    }
    if (!labels.some((l) => l.id === "r5_skybound_arch")) {
      labels.push({
        id: "r5_skybound_arch",
        name: "Skybound Way Arch",
        x: 102,
        z: -94,
      });
    }
  } else if (zoneId === "c1_starfall_citadel") {
    if (labels.length === 0) {
      labels.push(
        { id: "c1_cloudgate", name: "Cloudgate Landing", x: 0, z: 88 },
        { id: "c1_sunburst", name: "Sunburst Cloister", x: -72, z: 12 },
        { id: "c1_prism_spire", name: "Prism Observatory", x: 72, z: 12 },
        { id: "c1_overlooks", name: "Central Skycourt", x: 0, z: 18 },
        { id: "c1_dais", name: "The Starfall Dais", x: 0, z: -78 },
      );
    }
  }
  return labels;
}

// ---------- Zone Cartographic Data (mirrors WildreachWorld.ts) ----------

type Point2 = readonly [number, number];

const VALLEY_TRAILS: readonly (readonly Point2[])[] = [
  // Main Frontier Road: Beacon Town -> Birchlight Meadow -> Pebblebrook Bridge -> Old Windmill Hill
  [
    [0, -64],
    [0, -40],
    [-2, -26],
    [1, -10],
    [0, 14],
    [4, 42],
    [6, 76],
    [6, 98],
    [22, 128],
    [44, 142],
    [76, 142],
    [102, 134],
    [126, 118],
    [142, 108],
    [162, 108],
  ],
  // Beacon Town Inner Lanes
  [
    [-22, -32],
    [-12, -43],
    [0, -40],
    [13, -42],
    [10, -37],
    [0, -34],
  ],
  // Western Birchlight & Pebble Pond Scenic Loop
  [
    [0, -4],
    [-34, -8],
    [-72, -1],
    [-92, 18],
    [-105, 42],
    [-82, 62],
    [-44, 62],
    [-16, 48],
    [4, 44],
  ],
  // Southern Pebblebrook River Path
  [
    [22, 128],
    [26, 168],
    [26, 212],
  ],
  // Sunstone Ridge Climb -> Moss Courtyard
  [
    [102, 134],
    [114, 92],
    [124, 58],
    [124, 30],
    [142, 42],
    [148, 8],
    [152, -26],
    [164, -44],
    [172, -52],
  ],
  // Windmill Spur
  [
    [162, 108],
    [154, 84],
    [142, 42],
  ],
  [
    [168, 96],
    [198, 86],
  ],
  // Coastline Way Arch Path East of Moss Courtyard
  [
    [183, -54],
    [196, -64],
    [206, -68],
  ],
  // Beacon Town Orchard Spur
  [
    [-12, -43],
    [-27, -49],
    [-34, -54],
  ],
];

// Fishing Pier & Sea Stack Causeway decks in r2_driftglass: [x0, x1, z0, z1]
const COAST_DECKS: readonly (readonly [number, number, number, number])[] = [
  [-10, 86, 6, 6],
  [44, 44, 6, 58],
  [72, 72, -48, 6],
];

// Whispering Canopy (r3_canopy) root trails, rope bridges & ancient redwood trunk rings
const CANOPY_TRAILS: readonly (readonly Point2[])[] = [
  [
    [-98, 82],
    [-88, 76],
    [-82, 70],
    [-66, 66],
    [-46, 62],
    [-36, 48],
    [-18, 44],
    [-10, 32],
    [-5, 30],
    [11, 24],
    [18, 22],
    [20, 17],
    [24.5, 8.5],
    [26, 4],
    [34, -8],
    [40, -10],
    [44, -12],
    [46, -28],
    [38, -32],
    [52, -46],
    [60, -54],
    [70, -64],
    [82, -76],
    [98, -92],
  ],
  [
    [-36, 48],
    [-48, 30],
    [-58, 6],
    [-64, -2],
    [-40, 6],
    [-10, 32],
  ],
  [
    [18, 22],
    [28, 30],
    [34, 31.5],
    [58, 36.5],
    [68, 38],
    [80, 42],
  ],
  [
    [-82, 70],
    [-94, 58],
    [-104, 52],
  ],
  [
    [-46, 62],
    [-30, 74],
    [-18, 86],
  ],
  [
    [-64, -2],
    [-70, -24],
    [-66, -48],
    [-82, -72],
  ],
];

// Suspended Canopy Rope Bridges: [x0, z0, x1, z1, halfW]
const CANOPY_BRIDGES: readonly (readonly [number, number, number, number, number])[] = [
  [-5, 30, 11, 24, 2.85],
  [20, 17, 24.5, 8.5, 2.75],
  [34, 31.5, 58, 36.5, 2.85],
];

// Giant Ancient Redwood Trunk Rings: [x, z, radius]
const CANOPY_REDWOOD_RINGS: readonly (readonly [number, number, number])[] = [
  [-106, 94, 2.8],
  [-72, 92, 2.5],
  [-68, 46, 2.9],
  [-26, 66, 2.6],
  [-86, 22, 3.1],
  [-82, -32, 2.9],
  [-38, -24, 3.0],
  [-16, -68, 2.8],
  [2, 46, 2.7],
  [4, 8, 2.9],
  [19.5, 4, 2.2],
  [33, 6, 2.2],
  [46, 56, 2.9],
  [68, 20, 2.6],
  [92, 54, 3.0],
  [102, 10, 3.1],
  [18, -56, 2.8],
  [30, -88, 3.0],
  [74, -30, 2.8],
  [108, -46, 2.9],
];

// Cindersteppe Basin (r4_cindersteppe) canyon trails, Gorge Span bridge & sandstone mesa buttes
const CINDER_TRAILS: readonly (readonly Point2[])[] = [
  // Main Canyon Road: Way Arch -> Redrock Outpost -> Kellan -> Bren -> Gorge Span -> Amber Gorge Camp -> Quarry -> Rival -> Forge Approach -> Obsidian Forge -> Frostspire Way Arch
  [
    [-102, 82],
    [-88, 76],
    [-84, 70],
    [-64, 62],
    [-42, 54],
    [-22, 42],
    [-9.5, 28],
    [-4, 28],
    [14, 23.5],
    [24, 24],
    [34, 16],
    [42, 6],
    [40, -10],
    [52, -16],
    [44, -26],
    [42, -36],
    [54, -46],
    [62, -56],
    [67, -61],
    [84, -78],
    [102, -94],
  ],
  // West Terracotta Mesa Loop to Nora & NW Sun Mesa Shrine
  [
    [-64, 62],
    [-68, 32],
    [-68, 12],
    [-66, -24],
    [-76, -50],
    [-84, -74],
  ],
  // SE Basalt Ridge Trail from Amber Gorge Camp to Sable & Quarry Seal
  [
    [24, 24],
    [44, 34],
    [68, 46],
    [82, 58],
  ],
  // East Rim Spire Spur from Amber Gorge to Forge Igniter
  [
    [44, 34],
    [68, 22],
    [96, 12],
  ],
  // Amber Gorge West Quarry Approach (to Grunt 4a)
  [
    [24, 24],
    [26, 6],
    [42, 6],
  ],
];

const CINDER_MESA_BUTTES: readonly (readonly [number, number, number])[] = [
  [-110, 20, 7.5],
  [-110, -42, 8.2],
  [-48, -42, 6.8],
  [-24, -84, 7.4],
  [-22, 88, 6.6],
  [26, 84, 7.0],
  [104, 86, 7.8],
  [114, -28, 7.6],
  [26, -86, 7.2],
];

// Frostspire Peaks (r5_frostspire) alpine trails & snow-capped granite peaks
const FROST_TRAILS: readonly (readonly Point2[])[] = [
  [
    [-102, 82],
    [-88, 76],
    [-84, 70],
    [-64, 62],
    [-42, 54],
    [-22, 42],
    [-9.5, 28],
    [-4, 28],
    [14, 23.5],
    [24, 24],
    [26, 6],
    [38, -6],
    [52, -16],
    [30, -16],
    [30, -24],
    [42, -36],
    [54, -46],
    [62, -56],
    [67, -61],
    [84, -78],
    [102, -94],
  ],
  [
    [-64, 62],
    [-68, 32],
    [-68, 12],
    [-66, -24],
    [-76, -50],
    [-84, -74],
  ],
  [
    [24, 24],
    [44, 34],
    [68, 46],
    [82, 58],
  ],
  [
    [44, 34],
    [68, 22],
    [96, 12],
  ],
];

const FROST_PEAKS: readonly (readonly [number, number, number])[] = [
  [-110, 20, 7.2],
  [-110, -42, 7.8],
  [-48, -42, 6.4],
  [-24, -84, 7.0],
  [-22, 88, 6.2],
  [26, 84, 6.8],
  [104, 86, 7.4],
  [106, -38, 6.2],
  [26, -86, 6.8],
];

// Starfall Citadel (c1_starfall_citadel) radial floating marble walkways & bridges
const CITADEL_TRAILS: readonly (readonly Point2[])[] = [
  [
    [0, 102],
    [0, 88],
    [0, 68],
    [0, 44],
    [0, 16],
    [0, -14],
    [0, -24],
    [0, -48],
    [0, -82],
  ],
  [
    [0, 16],
    [-44, 16],
    [-68, 22],
    [-82, 8],
    [-94, -18],
  ],
  [
    [0, 16],
    [44, 16],
    [52, 12],
    [68, 22],
    [94, -18],
  ],
  [
    [0, 56],
    [-34, 62],
    [-92, 66],
    [-68, 22],
  ],
  [
    [0, 56],
    [34, 62],
    [92, 66],
    [68, 22],
  ],
  [
    [-24, -12],
    [0, -14],
    [24, -12],
  ],
];

// ---------- Terrain Backing Canvas Cache ----------

const TERRAIN_TEX_LONG_EDGE = 304;
const terrainCache = new Map<PlayableZoneId, HTMLCanvasElement>();

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function mixRgb(
  r0: number,
  g0: number,
  b0: number,
  r1: number,
  g1: number,
  b1: number,
  t: number,
): [number, number, number] {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [r0 + (r1 - r0) * k, g0 + (g1 - g0) * k, b0 + (b1 - b0) * k];
}

function elevationBand(h: number, thresholds: readonly number[]): number {
  let band = 0;
  for (let i = 0; i < thresholds.length; i++) {
    if (h >= thresholds[i]!) band = i + 1;
  }
  return band;
}

function parchmentHash(ix: number, iz: number): number {
  const n = Math.imul(ix * 374761393 + iz * 668265263, 1274126177);
  return (((n ^ (n >>> 13)) >>> 0) % 256) / 255 - 0.5;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function createTerrainCanvas(zoneId: PlayableZoneId): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;

  const b = ZONE_BOUNDS[zoneId];
  const worldW = b.maxX - b.minX;
  const worldH = b.maxZ - b.minZ;
  const texW =
    worldW >= worldH
      ? TERRAIN_TEX_LONG_EDGE
      : Math.max(128, Math.round((TERRAIN_TEX_LONG_EDGE * worldW) / worldH));
  const texH =
    worldH > worldW
      ? TERRAIN_TEX_LONG_EDGE
      : Math.max(128, Math.round((TERRAIN_TEX_LONG_EDGE * worldH) / worldW));

  const canvas = document.createElement("canvas");
  canvas.width = texW;
  canvas.height = texH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Sample heights once so hillshading and topographic contour bands are exact.
  const heights = new Float32Array(texW * texH);
  for (let py = 0; py < texH; py++) {
    const z = b.minZ + ((py + 0.5) / texH) * worldH;
    const rowOffset = py * texW;
    for (let px = 0; px < texW; px++) {
      const x = b.minX + ((px + 0.5) / texW) * worldW;
      heights[rowOffset + px] = terrainHeight(x, z, zoneId);
    }
  }

  const img = ctx.createImageData(texW, texH);
  const data = img.data;
  const isCoast = zoneId === "r2_driftglass";
  const isCanopy = zoneId === "r3_canopy";
  const isCinder = zoneId === "r4_cindersteppe";
  const isFrost = zoneId === "r5_frostspire";
  const isCitadel = zoneId === "c1_starfall_citadel";
  const isDryLand = isCanopy || isCinder || isFrost || isCitadel;
  const contourThresholds = isCoast
    ? [1.25, 1.85, 2.35]
    : isCanopy
      ? [1.15, 1.85, 2.35, 2.95]
      : isCinder || isFrost || isCitadel
        ? [1.2, 1.8, 2.35, 3.05]
        : [1.05, 1.8, 2.45, 3.05];

  for (let py = 0; py < texH; py++) {
    const rowOffset = py * texW;
    const prevRow = Math.max(0, py - 1) * texW;
    const nextRow = Math.min(texH - 1, py + 1) * texW;

    for (let px = 0; px < texW; px++) {
      const idx = rowOffset + px;
      const h = heights[idx]!;
      const hLeft = heights[rowOffset + Math.max(0, px - 1)]!;
      const hRight = heights[rowOffset + Math.min(texW - 1, px + 1)]!;
      const hUp = heights[prevRow + px]!;
      const hDown = heights[nextRow + px]!;

      let r = 0;
      let g = 0;
      let bl = 0;

      const nearWater =
        !isDryLand && (hLeft < 0.02 || hRight < 0.02 || hUp < 0.02 || hDown < 0.02);

      if (!isDryLand && h < 0.02) {
        // Painted coastal / pond turquoise-blue with gentle depth ramp.
        const depthT = Math.min(1, Math.max(0, (0.02 - h) / (isCoast ? 1.35 : 0.72)));
        [r, g, bl] = isCoast
          ? mixRgb(82, 192, 198, 42, 134, 152, depthT)
          : mixRgb(88, 194, 198, 48, 146, 162, depthT);
        // Subtle painted wave shimmer in open water.
        const wave = Math.sin(px * 0.28 + py * 0.14) * Math.cos(py * 0.22);
        if (wave > 0.72) {
          r += 10;
          g += 12;
          bl += 10;
        }
      } else if (!isDryLand && h < 0.22 && (isCoast || nearWater)) {
        // Crisp bright shoreline foam & damp shore rim (only on actual water shores, not meadow dips).
        const shoreT = (h - 0.02) / 0.2;
        [r, g, bl] = isCoast
          ? mixRgb(236, 246, 240, 224, 208, 166, shoreT)
          : mixRgb(226, 244, 232, 166, 198, 134, shoreT);
      } else if (isCinder) {
        // Cindersteppe Basin: warm terracotta steppe -> layered sandstone ochre -> obsidian basalt & glowing ember rifts.
        const wx = b.minX + ((px + 0.5) / texW) * worldW;
        const wz = b.minZ + ((py + 0.5) / texH) * worldH;
        const forgeAura = Math.max(0, 1 - Math.hypot((wx - 84) / 36, (wz + 78) / 36));
        const basaltAura = Math.max(0, 1 - Math.hypot((wx - 78) / 34, (wz - 54) / 28));
        const amberAura = Math.max(
          Math.max(0, 1 - Math.hypot((wx + 84) / 26, (wz + 74) / 26)),
          Math.max(0, 1 - Math.hypot((wx - 44) / 34, (wz + 8) / 26)) * 0.75,
        );
        if (h < 1.35) {
          const stepT = Math.max(0, Math.min(1, (h - 0.55) / 0.8));
          [r, g, bl] = mixRgb(198, 118, 72, 218, 146, 86, stepT);
        } else if (h <= 2.3) {
          const mesaT = (h - 1.35) / 0.95;
          [r, g, bl] = mixRgb(218, 146, 86, 230, 174, 108, mesaT);
        } else {
          const highT = Math.min(1, (h - 2.3) / 1.2);
          [r, g, bl] = mixRgb(204, 136, 84, 118, 86, 84, highT);
        }
        if (amberAura > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 236, 178, 76, amberAura * 0.45);
        }
        if (basaltAura > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 112, 84, 78, basaltAura * 0.46);
        }
        if (forgeAura > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 84, 64, 68, forgeAura * 0.62);
        }
        // Subtle glowing lava-ember crack line along the Gorge Rift (x ≈ 4)
        if (Math.abs(wx - 4) < 3.6 && Math.abs(wz - 26) > 4.2) {
          const riftGlow = Math.max(0, 1 - Math.abs(wx - 4) / 3.6);
          [r, g, bl] = mixRgb(r, g, bl, 245, 112, 42, riftGlow * 0.72);
        }
      } else if (isFrost) {
        // Frostspire Peaks: sunlit snowfields -> glacial Mirrorlake ice -> blue-slate alpine peaks & aurora observatory sheen.
        const wx = b.minX + ((px + 0.5) / texW) * worldW;
        const wz = b.minZ + ((py + 0.5) / texH) * worldH;
        const mirrorIce = Math.max(0, 1 - Math.hypot((wx + 34) / 22, (wz - 22) / 18));
        const obsAura = Math.max(0, 1 - Math.hypot((wx - 84) / 36, (wz + 78) / 36));
        const shrineAura = Math.max(0, 1 - Math.hypot((wx + 84) / 26, (wz + 74) / 26));
        if (h < 1.35) {
          const snowT = Math.max(0, Math.min(1, (h - 0.55) / 0.8));
          [r, g, bl] = mixRgb(208, 232, 246, 228, 242, 252, snowT);
        } else if (h <= 2.3) {
          const slopeT = (h - 1.35) / 0.95;
          [r, g, bl] = mixRgb(228, 242, 252, 196, 220, 238, slopeT);
        } else {
          const highT = Math.min(1, (h - 2.3) / 1.2);
          [r, g, bl] = mixRgb(186, 212, 234, 132, 164, 194, highT);
        }
        if (mirrorIce > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 124, 210, 242, mirrorIce * 0.65);
        }
        if (shrineAura > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 152, 234, 232, shrineAura * 0.42);
        }
        if (obsAura > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 126, 218, 224, obsAura * 0.45);
        }
        // Subtle glacier-cyan crevasse line along x ≈ 4
        if (Math.abs(wx - 4) < 3.6 && Math.abs(wz - 26) > 4.2) {
          const crevGlow = Math.max(0, 1 - Math.abs(wx - 4) / 3.6);
          [r, g, bl] = mixRgb(r, g, bl, 76, 186, 235, crevGlow * 0.72);
        }
      } else if (isCitadel) {
        // Starfall Citadel: twilight indigo cloud-chasm troughs -> sunlit alabaster-slate marble terraces -> burnished gold sanctuary accents
        const wx = b.minX + ((px + 0.5) / texW) * worldW;
        const wz = b.minZ + ((py + 0.5) / texH) * worldH;
        const daisGlow = Math.max(0, 1 - Math.hypot(wx / 42, (wz + 82) / 30));
        const sunGlow = Math.max(0, 1 - Math.hypot(wx + 94, wz + 18) / 22);
        const moonGlow = Math.max(0, 1 - Math.hypot(wx - 94, wz + 18) / 22);
        if (h < 1.15) {
          const chasmT = Math.max(0, Math.min(1, (h - 0.68) / 0.47));
          [r, g, bl] = mixRgb(64, 76, 112, 108, 122, 152, chasmT);
        } else if (h <= 2.35) {
          const terraceT = (h - 1.15) / 1.2;
          [r, g, bl] = mixRgb(130, 144, 168, 156, 166, 188, terraceT);
        } else {
          const summitT = Math.min(1, (h - 2.35) / 1.25);
          [r, g, bl] = mixRgb(156, 166, 188, 178, 168, 156, summitT);
        }
        if (daisGlow > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 198, 162, 92, daisGlow * 0.35);
        }
        if (sunGlow > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 224, 178, 86, sunGlow * 0.42);
        }
        if (moonGlow > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 144, 132, 224, moonGlow * 0.42);
        }
      } else if (isCanopy) {
        // Whispering Canopy: deep emerald moss forest floor -> sunlit boughs -> twilight-gold Treetop Ring.
        const wx = b.minX + ((px + 0.5) / texW) * worldW;
        const wz = b.minZ + ((py + 0.5) / texH) * worldH;
        const inHollow = Math.max(
          0,
          1 - Math.hypot((wx - 62) / 48, (wz + 62) / 46),
        );
        if (h < 1.35) {
          const mossT = Math.max(0, Math.min(1, (h - 0.35) / 1.0));
          [r, g, bl] = mixRgb(64, 124, 84, 88, 148, 96, mossT);
        } else if (h <= 2.55) {
          const boughT = (h - 1.35) / 1.2;
          [r, g, bl] = mixRgb(88, 148, 96, 124, 168, 108, boughT);
        } else {
          const highT = Math.min(1, (h - 2.55) / 0.9);
          [r, g, bl] = mixRgb(128, 168, 108, 174, 158, 112, highT);
        }
        if (inHollow > 0) {
          [r, g, bl] = mixRgb(r, g, bl, 64, 152, 142, inHollow * 0.34);
        }
      } else if (isCoast) {
        if (h < 1.15) {
          // Warm sunlit Driftglass beach sand.
          const sandT = (h - 0.22) / 0.93;
          [r, g, bl] = mixRgb(226, 211, 168, 210, 192, 144, sandT);
        } else {
          // Chalky coastal bluffs & headland grass.
          const bluffT = Math.min(1, (h - 1.15) / 1.5);
          [r, g, bl] = mixRgb(154, 182, 128, 204, 198, 156, bluffT);
        }
      } else {
        // Sunmeadow Valley: warm sunlit sage-olive lowlands -> golden-ochre highlands.
        if (h < 1.2) {
          const meadowT = (h - 0.22) / 0.98;
          [r, g, bl] = mixRgb(146, 186, 114, 132, 174, 102, meadowT);
        } else if (h <= 1.8) {
          const slopeT = (h - 1.2) / 0.6;
          [r, g, bl] = mixRgb(132, 174, 102, 172, 192, 114, slopeT);
        } else {
          const highT = Math.min(1, (h - 1.8) / 1.65);
          [r, g, bl] = mixRgb(176, 194, 118, 214, 204, 150, highT);
        }
      }

      // Painterly northwest directional hillshade on dry land.
      if (isDryLand || h >= 0.22) {
        const slopeX = hRight - hLeft;
        const slopeZ = hDown - hUp;
        const shade = Math.max(
          -1,
          Math.min(1, (-slopeX - slopeZ) * (isCoast ? 0.95 : isDryLand ? 1.08 : 1.15)),
        );
        r += shade * 20;
        g += shade * 18;
        bl += shade * 12;

        // Soft topographic contour rings across hills and ridges.
        const bHere = elevationBand(h, contourThresholds);
        const bLeft = elevationBand(hLeft, contourThresholds);
        const bUp = elevationBand(hUp, contourThresholds);
        if (bHere !== bLeft || bHere !== bUp) {
          [r, g, bl] = mixRgb(
            r,
            g,
            bl,
            isCanopy ? 44 : isCinder ? 112 : isFrost ? 74 : 96,
            isCanopy ? 72 : isCinder ? 54 : isFrost ? 110 : 78,
            isCanopy ? 54 : isCinder ? 36 : isFrost ? 146 : 56,
            0.28,
          );
        }
      }

      // Delicate vellum parchment grain.
      const grain = parchmentHash(px, py) * 6;
      const pIdx = idx * 4;
      data[pIdx] = clampByte(r + grain);
      data[pIdx + 1] = clampByte(g + grain * 0.95);
      data[pIdx + 2] = clampByte(bl + grain * 0.8);
      data[pIdx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Helper converting world coords to backing-canvas pixel coords.
  const toPx = (wx: number, wz: number): [number, number] => [
    ((wx - b.minX) / worldW) * texW,
    ((wz - b.minZ) / worldH) * texH,
  ];
  const scaleX = texW / worldW;
  const scaleZ = texH / worldH;

  // Faint cartographic survey gridlines baked softly into the parchment.
  ctx.save();
  ctx.strokeStyle = "rgba(75, 59, 49, 0.075)";
  ctx.lineWidth = 1;
  const gridStep = isCoast ? 40 : isDryLand ? 40 : 50;
  for (let gx = Math.ceil(b.minX / gridStep) * gridStep; gx <= b.maxX; gx += gridStep) {
    const [xPx] = toPx(gx, b.minZ);
    ctx.beginPath();
    ctx.moveTo(xPx, 0);
    ctx.lineTo(xPx, texH);
    ctx.stroke();
  }
  for (let gz = Math.ceil(b.minZ / gridStep) * gridStep; gz <= b.maxZ; gz += gridStep) {
    const [, yPx] = toPx(b.minX, gz);
    ctx.beginPath();
    ctx.moveTo(0, yPx);
    ctx.lineTo(texW, yPx);
    ctx.stroke();
  }
  ctx.restore();

  if (zoneId === "r1_sunmeadow") {
    // 1. Painted dirt trails across the valley.
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const trail of VALLEY_TRAILS) {
      ctx.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const [px, py] = toPx(trail[i]![0], trail[i]![1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = "rgba(104, 82, 56, 0.34)";
      ctx.lineWidth = Math.max(2.6, 5.2 * scaleX);
      ctx.stroke();

      ctx.strokeStyle = "rgba(234, 217, 178, 0.82)";
      ctx.lineWidth = Math.max(1.6, 3.2 * scaleX);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Moss Courtyard sanctum terrace (northeast).
    ctx.save();
    const [msX, msY] = toPx(156, -78);
    const msW = 32 * scaleX;
    const msH = 26 * scaleZ;
    ctx.fillStyle = "rgba(218, 212, 188, 0.84)";
    ctx.strokeStyle = "rgba(92, 88, 70, 0.65)";
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, msX, msY, msW, msH, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 3. Beacon Town walled plaza: x ∈ [-31, 31], z ∈ [-66, -18].
    ctx.save();
    const [btX, btY] = toPx(-31, -66);
    const btW = 62 * scaleX;
    const btH = 48 * scaleZ;

    // Warm cobblestone ivory/stone square
    ctx.fillStyle = "#e8dcc2";
    roundRectPath(ctx, btX, btY, btW, btH, 3);
    ctx.fill();

    // Subtle cobblestone inner tint
    ctx.fillStyle = "rgba(255, 251, 240, 0.42)";
    ctx.fillRect(btX + 2.5, btY + 2.5, btW - 5, btH - 5);

    // Dark stone border wall with south gateway opening at x ∈ [-6, 6], z = -18
    const [gateLeftX, southWallY] = toPx(-6, -18);
    const [gateRightX] = toPx(6, -18);
    ctx.strokeStyle = "#564538";
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(gateLeftX, southWallY);
    ctx.lineTo(btX, southWallY);
    ctx.lineTo(btX, btY);
    ctx.lineTo(btX + btW, btY);
    ctx.lineTo(btX + btW, southWallY);
    ctx.lineTo(gateRightX, southWallY);
    ctx.stroke();

    // Atlas Plaza medallion at (0, -40)
    const [apX, apY] = toPx(0, -40);
    const apR = Math.max(2.6, 5.4 * scaleX);
    ctx.fillStyle = "#efe5cf";
    ctx.strokeStyle = "rgba(75, 59, 49, 0.65)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(apX, apY, apR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Grand Compass Plaza brass circle at (0, -52)
    const [gcX, gcY] = toPx(0, -52);
    const gcR = Math.max(3.2, 5.55 * scaleX);
    ctx.fillStyle = "#e5b84b";
    ctx.strokeStyle = "#6b4a18";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(gcX, gcY, gcR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tiny compass rose inlay inside Grand Compass circle
    ctx.fillStyle = "#fff8dc";
    ctx.beginPath();
    ctx.arc(gcX, gcY, gcR * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Pebblebrook Bridge: x ∈ [48, 76], z ≈ 142
    ctx.save();
    const [brX0, brY] = toPx(48, 142);
    const [brX1] = toPx(76, 142);
    const brThick = Math.max(4.4, 7.2 * scaleZ);
    // Bridge shadow on creek
    ctx.strokeStyle = "rgba(32, 56, 62, 0.36)";
    ctx.lineWidth = brThick + 2.4;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(brX0, brY + 1.2);
    ctx.lineTo(brX1, brY + 1.2);
    ctx.stroke();
    // Dark wood rails
    ctx.strokeStyle = "#4d321b";
    ctx.lineWidth = brThick + 1.6;
    ctx.beginPath();
    ctx.moveTo(brX0, brY);
    ctx.lineTo(brX1, brY);
    ctx.stroke();
    // Warm timber bridge deck
    ctx.strokeStyle = "#b57e46";
    ctx.lineWidth = brThick - 0.6;
    ctx.beginPath();
    ctx.moveTo(brX0 + 0.6, brY);
    ctx.lineTo(brX1 - 0.6, brY);
    ctx.stroke();
    // Subtle cross-plank ticks
    ctx.strokeStyle = "rgba(77, 50, 27, 0.55)";
    ctx.lineWidth = 0.8;
    const planks = 6;
    for (let i = 1; i < planks; i++) {
      const px = brX0 + ((brX1 - brX0) * i) / planks;
      ctx.beginPath();
      ctx.moveTo(px, brY - brThick * 0.42);
      ctx.lineTo(px, brY + brThick * 0.42);
      ctx.stroke();
    }
    ctx.restore();
  } else if (zoneId === "r3_canopy") {
    // 1. Winding mossy earth trails across Whispering Canopy.
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const trail of CANOPY_TRAILS) {
      ctx.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const [px, py] = toPx(trail[i]![0], trail[i]![1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = "rgba(62, 42, 26, 0.42)";
      ctx.lineWidth = Math.max(2.6, 5.0 * scaleX);
      ctx.stroke();

      ctx.strokeStyle = "rgba(182, 138, 92, 0.82)";
      ctx.lineWidth = Math.max(1.5, 3.0 * scaleX);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Fernhollow Outpost fenced woodland settlement: x in [-106, -69], z in [57, 89], East Gate at x = -69, z in [63, 71].
    ctx.save();
    const [fhX, fhY] = toPx(-106, 57);
    const [fhX2, fhY2] = toPx(-69, 89);
    ctx.fillStyle = "rgba(216, 188, 138, 0.56)";
    ctx.fillRect(fhX, fhY, fhX2 - fhX, fhY2 - fhY);
    const [, fhGateTop] = toPx(-69, 63);
    const [, fhGateBot] = toPx(-69, 71);
    ctx.strokeStyle = "#5a3a22";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(fhX2, fhGateTop);
    ctx.lineTo(fhX2, fhY);
    ctx.lineTo(fhX, fhY);
    ctx.lineTo(fhX, fhY2);
    ctx.lineTo(fhX2, fhY2);
    ctx.lineTo(fhX2, fhGateBot);
    ctx.stroke();
    ctx.restore();

    // 3. Elevated Lantern Boughs timber treehouse platforms.
    ctx.save();
    for (const [dx, dz, dr] of [
      [18, 22, 9.2],
      [26, 4, 6.2],
      [68, 38, 10.5],
      [80, 42, 4.9],
    ] as const) {
      const [px, py] = toPx(dx, dz);
      const pr = Math.max(3.6, dr * scaleX);
      ctx.fillStyle = "#c28b52";
      ctx.strokeStyle = "#59351c";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4. Walkable Canopy Rope Bridges with dark rails, warm planks & plank ticks.
    ctx.lineCap = "butt";
    for (const [x0, z0, x1, z1, halfW] of CANOPY_BRIDGES) {
      const [px0, py0] = toPx(x0, z0);
      const [px1, py1] = toPx(x1, z1);
      const thick = Math.max(3.8, halfW * 2 * scaleX);
      ctx.strokeStyle = "#4d2c17";
      ctx.lineWidth = thick + 1.8;
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.stroke();

      ctx.strokeStyle = "#d0985c";
      ctx.lineWidth = thick - 0.5;
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.stroke();

      const bdx = px1 - px0;
      const bdy = py1 - py0;
      const bLen = Math.hypot(bdx, bdy);
      if (bLen > 2) {
        const nx = (-bdy / bLen) * (thick * 0.44);
        const ny = (bdx / bLen) * (thick * 0.44);
        const ticks = Math.max(4, Math.round(bLen / 4.2));
        ctx.strokeStyle = "rgba(77, 44, 23, 0.55)";
        ctx.lineWidth = 0.8;
        for (let i = 1; i < ticks; i++) {
          const t = i / ticks;
          const mx = px0 + bdx * t;
          const my = py0 + bdy * t;
          ctx.beginPath();
          ctx.moveTo(mx - nx, my - ny);
          ctx.lineTo(mx + nx, my + ny);
          ctx.stroke();
        }
      }
    }

    // 5. Three glowing Lantern Pillars around (40, -10).
    for (const [lx, lz] of [
      [36, -16],
      [48, -6],
      [39, -2],
    ] as const) {
      const [px, py] = toPx(lx, lz);
      ctx.fillStyle = "rgba(255, 208, 76, 0.45)";
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd65c";
      ctx.strokeStyle = "#6e4616";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(px, py, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 6. Grand Treetop Ring ramp, glowing circular redwood arena at (82, -76) & Way Arch terrace (98, -92).
    const [r0x, r0y] = toPx(59, -53);
    const [r1x, r1y] = toPx(70, -64);
    ctx.strokeStyle = "#59351c";
    ctx.lineWidth = Math.max(5.2, 8.2 * scaleX);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(r0x, r0y);
    ctx.lineTo(r1x, r1y);
    ctx.stroke();
    ctx.strokeStyle = "#c99257";
    ctx.lineWidth = Math.max(3.6, 6.4 * scaleX);
    ctx.beginPath();
    ctx.moveTo(r0x, r0y);
    ctx.lineTo(r1x, r1y);
    ctx.stroke();

    // NE skywalk to Cindersteppe Way Arch terrace
    const [a0x, a0y] = toPx(88, -82);
    const [a1x, a1y] = toPx(98, -92);
    ctx.strokeStyle = "#59351c";
    ctx.lineWidth = Math.max(4.4, 6.8 * scaleX);
    ctx.beginPath();
    ctx.moveTo(a0x, a0y);
    ctx.lineTo(a1x, a1y);
    ctx.stroke();
    ctx.strokeStyle = "#c99257";
    ctx.lineWidth = Math.max(3.0, 5.2 * scaleX);
    ctx.beginPath();
    ctx.moveTo(a0x, a0y);
    ctx.lineTo(a1x, a1y);
    ctx.stroke();

    const [atX, atY] = toPx(98, -92);
    const atR = Math.max(5.5, 8.2 * scaleX);
    ctx.fillStyle = "#c99257";
    ctx.strokeStyle = "#59351c";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(atX, atY, atR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // The Treetop Ring circular sanctum platform
    const [trX, trY] = toPx(82, -76);
    const trR = Math.max(12, 19 * scaleX);
    ctx.fillStyle = "rgba(255, 214, 96, 0.24)";
    ctx.beginPath();
    ctx.arc(trX, trY, trR + 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#c48c4f";
    ctx.strokeStyle = "#563218";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(trX, trY, trR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#f2c652";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(trX, trY, trR * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(84, 240, 208, 0.52)";
    ctx.strokeStyle = "#f2c652";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(trX, trY, trR * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 7. Giant ancient redwood trunk rings across Whispering Canopy.
    for (const [rx, rz, rad] of CANOPY_REDWOOD_RINGS) {
      const [px, py] = toPx(rx, rz);
      const pr = Math.max(2.2, rad * scaleX);
      ctx.fillStyle = "#7a3f24";
      ctx.strokeStyle = "#3f1e10";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(44, 108, 62, 0.45)";
      ctx.beginPath();
      ctx.arc(px, py, pr * 1.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (zoneId === "r4_cindersteppe") {
    // 1. Winding canyon dirt trails across Cindersteppe Basin.
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const trail of CINDER_TRAILS) {
      ctx.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const [px, py] = toPx(trail[i]![0], trail[i]![1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = "rgba(116, 52, 26, 0.42)";
      ctx.lineWidth = Math.max(2.6, 5.2 * scaleX);
      ctx.stroke();

      ctx.strokeStyle = "rgba(246, 214, 162, 0.86)";
      ctx.lineWidth = Math.max(1.5, 3.0 * scaleX);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Sculpted layered terracotta mesa buttes across the canyon.
    ctx.save();
    for (const [mx, mz, rad] of CINDER_MESA_BUTTES) {
      const [px, py] = toPx(mx, mz);
      const pr = Math.max(3.4, rad * scaleX);
      ctx.fillStyle = "rgba(164, 72, 42, 0.52)";
      ctx.strokeStyle = "rgba(96, 38, 22, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(222, 134, 76, 0.62)";
      ctx.beginPath();
      ctx.arc(px - pr * 0.12, py - pr * 0.12, pr * 0.56, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Redrock Outpost walled frontier settlement: x in [-110, -70], z in [57, 89], East Gate at x = -70, z in [61.5, 70.5].
    const [roX, roY] = toPx(-110, 57);
    const [roX2, roY2] = toPx(-70, 89);
    ctx.fillStyle = "rgba(242, 212, 164, 0.66)";
    ctx.fillRect(roX, roY, roX2 - roX, roY2 - roY);
    const [, roGateTop] = toPx(-70, 61.5);
    const [, roGateBot] = toPx(-70, 70.5);
    ctx.strokeStyle = "#7a3e22";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(roX2, roGateTop);
    ctx.lineTo(roX2, roY);
    ctx.lineTo(roX, roY);
    ctx.lineTo(roX, roY2);
    ctx.lineTo(roX2, roY2);
    ctx.lineTo(roX2, roGateBot);
    ctx.stroke();

    // 4. NW Sun Mesa Shrine amber crystal circle at (-84, -74).
    const [smX, smY] = toPx(-84, -74);
    const smR = Math.max(5.2, 9.5 * scaleX);
    ctx.fillStyle = "rgba(255, 198, 72, 0.36)";
    ctx.strokeStyle = "#b86b18";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(smX, smY, smR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5. Gorge Span Bridge across the ember rift from (-5.5, 28.4) to (14, 23.5).
    const [gb0x, gb0y] = toPx(-5.5, 28.4);
    const [gb1x, gb1y] = toPx(14, 23.5);
    const gbThick = Math.max(4.0, 6.4 * scaleX);
    ctx.lineCap = "butt";
    ctx.strokeStyle = "#4d2a1b";
    ctx.lineWidth = gbThick + 1.8;
    ctx.beginPath();
    ctx.moveTo(gb0x, gb0y);
    ctx.lineTo(gb1x, gb1y);
    ctx.stroke();
    ctx.strokeStyle = "#d99b56";
    ctx.lineWidth = gbThick - 0.5;
    ctx.beginPath();
    ctx.moveTo(gb0x, gb0y);
    ctx.lineTo(gb1x, gb1y);
    ctx.stroke();

    // 6. Amber Gorge Stray Crown Quarry enclosure (x: 19.5..68, z: -24..6).
    const [qX, qY] = toPx(19.5, -24);
    const qW = 48.5 * scaleX;
    const qH = 30 * scaleZ;
    ctx.fillStyle = "rgba(196, 132, 68, 0.24)";
    ctx.strokeStyle = "rgba(108, 52, 34, 0.65)";
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, qX, qY, qW, qH, 3);
    ctx.fill();
    ctx.stroke();

    // 7. Grand Forge Ramp, Obsidian Forge circular volcanic arena (84, -78) & Frostspire Way Arch terrace (102, -94).
    const [fr0x, fr0y] = toPx(60, -54);
    const [fr1x, fr1y] = toPx(72, -66);
    ctx.strokeStyle = "#3a2426";
    ctx.lineWidth = Math.max(5.2, 8.6 * scaleX);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(fr0x, fr0y);
    ctx.lineTo(fr1x, fr1y);
    ctx.stroke();
    ctx.strokeStyle = "#7a5b58";
    ctx.lineWidth = Math.max(3.6, 6.6 * scaleX);
    ctx.beginPath();
    ctx.moveTo(fr0x, fr0y);
    ctx.lineTo(fr1x, fr1y);
    ctx.stroke();

    // NE skybridge to Frostspire Way Arch terrace
    const [fa0x, fa0y] = toPx(92, -85);
    const [fa1x, fa1y] = toPx(102, -94);
    ctx.strokeStyle = "#3a2426";
    ctx.lineWidth = Math.max(4.4, 6.8 * scaleX);
    ctx.beginPath();
    ctx.moveTo(fa0x, fa0y);
    ctx.lineTo(fa1x, fa1y);
    ctx.stroke();
    ctx.strokeStyle = "#7a5b58";
    ctx.lineWidth = Math.max(3.0, 5.2 * scaleX);
    ctx.beginPath();
    ctx.moveTo(fa0x, fa0y);
    ctx.lineTo(fa1x, fa1y);
    ctx.stroke();

    const [ftX, ftY] = toPx(102, -94);
    const ftR = Math.max(5.5, 8.8 * scaleX);
    ctx.fillStyle = "#72595a";
    ctx.strokeStyle = "#382428";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ftX, ftY, ftR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // The Obsidian Forge circular basalt & molten-gold crucible arena
    const [ofX, ofY] = toPx(84, -78);
    const ofR = Math.max(12.5, 20 * scaleX);
    ctx.fillStyle = "rgba(255, 126, 44, 0.28)";
    ctx.beginPath();
    ctx.arc(ofX, ofY, ofR + 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#524046";
    ctx.strokeStyle = "#2b1c20";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(ofX, ofY, ofR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#f28e34";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ofX, ofY, ofR * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing molten hearth crucible jewel
    ctx.fillStyle = "rgba(255, 168, 54, 0.72)";
    ctx.strokeStyle = "#ffd66b";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ofX, ofY, ofR * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pair of glowing Cinder Bellows switch markers
    for (const [bx, bz] of [
      [74, -80],
      [94, -80],
    ] as const) {
      const [px, py] = toPx(bx, bz);
      ctx.fillStyle = "#ffae3d";
      ctx.strokeStyle = "#4d2310";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (zoneId === "r5_frostspire") {
    // 1. Snow-packed alpine trails across Frostspire Peaks.
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const trail of FROST_TRAILS) {
      ctx.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const [px, py] = toPx(trail[i]![0], trail[i]![1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = "rgba(64, 96, 132, 0.42)";
      ctx.lineWidth = Math.max(2.6, 5.2 * scaleX);
      ctx.stroke();

      ctx.strokeStyle = "rgba(242, 250, 255, 0.92)";
      ctx.lineWidth = Math.max(1.5, 3.0 * scaleX);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Sculpted snow-capped granite crags across the mountain basin.
    ctx.save();
    for (const [mx, mz, rad] of FROST_PEAKS) {
      const [px, py] = toPx(mx, mz);
      const pr = Math.max(3.4, rad * scaleX);
      ctx.fillStyle = "rgba(92, 118, 148, 0.56)";
      ctx.strokeStyle = "rgba(52, 74, 102, 0.72)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(238, 248, 255, 0.86)";
      ctx.beginPath();
      ctx.arc(px - pr * 0.1, py - pr * 0.1, pr * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Glacier Watch Outpost walled alpine settlement: x in [-110, -70], z in [57, 89], East Gate at x = -70, z in [61.5, 70.5].
    const [gwX, gwY] = toPx(-110, 57);
    const [gwX2, gwY2] = toPx(-70, 89);
    ctx.fillStyle = "rgba(214, 232, 246, 0.78)";
    ctx.fillRect(gwX, gwY, gwX2 - gwX, gwY2 - gwY);
    const [, gwGateTop] = toPx(-70, 61.5);
    const [, gwGateBot] = toPx(-70, 70.5);
    ctx.strokeStyle = "#3b5675";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(gwX2, gwGateTop);
    ctx.lineTo(gwX2, gwY);
    ctx.lineTo(gwX, gwY);
    ctx.lineTo(gwX, gwY2);
    ctx.lineTo(gwX2, gwY2);
    ctx.lineTo(gwX2, gwGateBot);
    ctx.stroke();

    // 4. NW Starlight Shrine glacier-crystal circle at (-84, -74).
    const [smX, smY] = toPx(-84, -74);
    const smR = Math.max(5.2, 9.5 * scaleX);
    ctx.fillStyle = "rgba(98, 245, 223, 0.32)";
    ctx.strokeStyle = "#2b7fa8";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(smX, smY, smR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5. Mirrorlake Icebridge spanning the frozen crevasse from (-5.5, 28.4) to (14, 23.5).
    const [ib0x, ib0y] = toPx(-5.5, 28.4);
    const [ib1x, ib1y] = toPx(14, 23.5);
    const ibThick = Math.max(4.0, 6.4 * scaleX);
    ctx.lineCap = "butt";
    ctx.strokeStyle = "#2f4a66";
    ctx.lineWidth = ibThick + 1.8;
    ctx.beginPath();
    ctx.moveTo(ib0x, ib0y);
    ctx.lineTo(ib1x, ib1y);
    ctx.stroke();
    ctx.strokeStyle = "#9fd8f5";
    ctx.lineWidth = ibThick - 0.5;
    ctx.beginPath();
    ctx.moveTo(ib0x, ib0y);
    ctx.lineTo(ib1x, ib1y);
    ctx.stroke();

    // 6. Crystal Glacier Pass barrier line along z = -24 (west & east of gate_r5_glacier at x = 30).
    const [gwl0x, gwlY] = toPx(4, -24);
    const [gwl1x] = toPx(25, -24);
    const [gwr0x] = toPx(35, -24);
    const [gwr1x] = toPx(135, -24);
    ctx.strokeStyle = "rgba(56, 92, 128, 0.72)";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(gwl0x, gwlY);
    ctx.lineTo(gwl1x, gwlY);
    ctx.moveTo(gwr0x, gwlY);
    ctx.lineTo(gwr1x, gwlY);
    ctx.stroke();

    // 7. Grand Observatory Ramp, Aurora Observatory circular dome arena (84, -78) & Skybound Way Arch terrace (102, -94).
    const [or0x, or0y] = toPx(60, -54);
    const [or1x, or1y] = toPx(72, -66);
    ctx.strokeStyle = "#2b3f57";
    ctx.lineWidth = Math.max(5.2, 8.6 * scaleX);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(or0x, or0y);
    ctx.lineTo(or1x, or1y);
    ctx.stroke();
    ctx.strokeStyle = "#85a6c7";
    ctx.lineWidth = Math.max(3.6, 6.6 * scaleX);
    ctx.beginPath();
    ctx.moveTo(or0x, or0y);
    ctx.lineTo(or1x, or1y);
    ctx.stroke();

    // NE skybridge to Skybound Way Arch terrace
    const [sa0x, sa0y] = toPx(92, -85);
    const [sa1x, sa1y] = toPx(102, -94);
    ctx.strokeStyle = "#2b3f57";
    ctx.lineWidth = Math.max(4.4, 6.8 * scaleX);
    ctx.beginPath();
    ctx.moveTo(sa0x, sa0y);
    ctx.lineTo(sa1x, sa1y);
    ctx.stroke();
    ctx.strokeStyle = "#85a6c7";
    ctx.lineWidth = Math.max(3.0, 5.2 * scaleX);
    ctx.beginPath();
    ctx.moveTo(sa0x, sa0y);
    ctx.lineTo(sa1x, sa1y);
    ctx.stroke();

    const [stX, stY] = toPx(102, -94);
    const stR = Math.max(5.5, 8.8 * scaleX);
    ctx.fillStyle = "#6e8cad";
    ctx.strokeStyle = "#2b3f57";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(stX, stY, stR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // The Aurora Observatory circular frost-slate & starlight arena
    const [aoX, aoY] = toPx(84, -78);
    const aoR = Math.max(12.5, 20 * scaleX);
    ctx.fillStyle = "rgba(98, 245, 223, 0.24)";
    ctx.beginPath();
    ctx.arc(aoX, aoY, aoR + 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#4d6785";
    ctx.strokeStyle = "#23354a";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(aoX, aoY, aoR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#62d8f5";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(aoX, aoY, aoR * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing Aurora Observatory Dome astrolabe centerpiece
    const [dmX, dmY] = toPx(84.5, -85.5);
    ctx.fillStyle = "rgba(110, 244, 232, 0.76)";
    ctx.strokeStyle = "#e8faff";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(dmX, dmY, Math.max(3.2, 3.8 * scaleX), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pair of glowing Aurora Prism switch markers
    for (const [bx, bz] of [
      [72, -88],
      [94, -68],
    ] as const) {
      const [px, py] = toPx(bx, bz);
      ctx.fillStyle = "#7cf7e4";
      ctx.strokeStyle = "#1c4a6b";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (zoneId === "c1_starfall_citadel") {
    // 1. Flagstone marble trails connecting Cloudgate Landing, Central Skycourt, Sunburst, Prism, Overlooks & Dais
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const trail of CITADEL_TRAILS) {
      ctx.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const [px, py] = toPx(trail[i]![0], trail[i]![1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = "rgba(42, 52, 82, 0.55)";
      ctx.lineWidth = Math.max(2.8, 5.6 * scaleX);
      ctx.stroke();

      ctx.strokeStyle = "rgba(218, 224, 238, 0.88)";
      ctx.lineWidth = Math.max(1.6, 3.2 * scaleX);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    // 2. Walled Cloudgate Landing safe settlement: x in [-24, 24], z in [68, 106], North Gate at z = 68, x in [-6.8, 6.8]
    const [cgX, cgY] = toPx(-24, 68);
    const [cgX2, cgY2] = toPx(24, 106);
    const [cgGateL] = toPx(-6.8, 68);
    const [cgGateR] = toPx(6.8, 68);
    ctx.fillStyle = "rgba(186, 198, 218, 0.82)";
    ctx.fillRect(cgX, cgY, cgX2 - cgX, cgY2 - cgY);
    ctx.strokeStyle = "#c69d4b";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cgGateL, cgY);
    ctx.lineTo(cgX, cgY);
    ctx.lineTo(cgX, cgY2);
    ctx.lineTo(cgX2, cgY2);
    ctx.lineTo(cgX2, cgY);
    ctx.lineTo(cgGateR, cgY);
    ctx.stroke();

    // 3. West & East Marble Skybridges spanning the cloud chasms
    for (const [x0, x1] of [
      [-46, -22],
      [22, 46],
    ] as const) {
      const [bx0, by0] = toPx(x0, 16);
      const [bx1, by1] = toPx(x1, 16);
      const bThick = Math.max(4.0, 7.2 * scaleX);
      ctx.strokeStyle = "#3a4864";
      ctx.lineWidth = bThick + 1.8;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(bx1, by1);
      ctx.stroke();
      ctx.strokeStyle = "#c69d4b";
      ctx.lineWidth = bThick - 0.8;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(bx1, by1);
      ctx.stroke();
    }

    // 4. Central Skycourt compass medallion + 3 Constellation Seal Sanctuaries (Sun, Moon, Comet)
    const [scX, scY] = toPx(0, 14);
    ctx.fillStyle = "rgba(115, 87, 214, 0.24)";
    ctx.strokeStyle = "#c69d4b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(scX, scY, Math.max(7.5, 14.8 * scaleX), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (const [sx, sz, fill, stroke] of [
      [-94, -18, "rgba(245, 184, 61, 0.42)", "#c69d4b"],
      [94, -18, "rgba(184, 156, 247, 0.42)", "#7357d6"],
      [0, -24, "rgba(115, 215, 255, 0.42)", "#4ca6d8"],
    ] as const) {
      const [px, py] = toPx(sx, sz);
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(4.6, 8.2 * scaleX), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 5. BFS-Sealed North Summit Barrier along z = -48 (leaving ONLY Grand North Starbridge x in [-6, +6] for gate_c1_dais)
    const [bl0x, bY] = toPx(-135, -48);
    const [bl1x] = toPx(-6.8, -48);
    const [br0x] = toPx(6.8, -48);
    const [br1x] = toPx(135, -48);
    ctx.strokeStyle = "rgba(198, 157, 75, 0.85)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bl0x, bY);
    ctx.lineTo(bl1x, bY);
    ctx.moveTo(br0x, bY);
    ctx.lineTo(br1x, bY);
    ctx.stroke();

    // 6. The Starfall Dais royal summit rectangle (x in [-46, 46], z in [-108, -48]) + Celestial Arena + Astrolabe Spire
    const [dX, dY] = toPx(-46, -108);
    const [dX2, dY2] = toPx(46, -48);
    ctx.fillStyle = "rgba(92, 102, 138, 0.44)";
    ctx.strokeStyle = "#c69d4b";
    ctx.lineWidth = 1.8;
    ctx.fillRect(dX, dY, dX2 - dX, dY2 - dY);
    ctx.strokeRect(dX, dY, dX2 - dX, dY2 - dY);

    const [daX, daY] = toPx(0, -82);
    const daR = Math.max(11.5, 21.4 * scaleX);
    ctx.fillStyle = "rgba(115, 87, 214, 0.26)";
    ctx.strokeStyle = "#e6b84c";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(daX, daY, daR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Monumental Starfall Astrolabe Spire marker behind Captain Rook at (0, -96)
    const [spX, spY] = toPx(0, -96);
    ctx.fillStyle = "#ffe28a";
    ctx.strokeStyle = "#4b2eb8";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(spX, spY, Math.max(3.4, 4.4 * scaleX), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  } else {
    // r2_driftglass: Saltpray Post harbor town plaza, long Fishing Pier & Sea Stack Causeway, Tidecave arch & Leaning Lighthouse.
    ctx.save();

    // 1. Saltpray Post fenced harbor plaza: x in [-156, -88], z in [-28, 38], East Town Gate opening at x = -88, z in [0, 12]
    const [spX, spY] = toPx(-156, -28);
    const spW = 68 * scaleX;
    const spH = 66 * scaleZ;
    ctx.fillStyle = "rgba(234, 219, 192, 0.88)";
    roundRectPath(ctx, spX, spY, spW, spH, 3);
    ctx.fill();

    // Harbor town inner lane leading east out the Town Gate
    const [laneX0, laneY] = toPx(-148, 6);
    const [laneX1] = toPx(-84, 6);
    ctx.strokeStyle = "rgba(218, 190, 142, 0.9)";
    ctx.lineWidth = Math.max(2.4, 6.5 * scaleZ);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(laneX0, laneY);
    ctx.lineTo(laneX1, laneY);
    ctx.stroke();

    // Timber harbor perimeter fence with East Town Gate opening at z in [0, 12]
    const [gateX, gateTopY] = toPx(-88, 0);
    const [, gateBotY] = toPx(-88, 12);
    ctx.strokeStyle = "#5c3d23";
    ctx.lineWidth = 2.0;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(gateX, gateTopY);
    ctx.lineTo(spX + spW, spY);
    ctx.lineTo(spX, spY);
    ctx.lineTo(spX, spY + spH);
    ctx.lineTo(spX + spW, spY + spH);
    ctx.lineTo(gateX, gateBotY);
    ctx.stroke();

    // Three Saltpray Post coastal lodge rooftops
    for (const [lx, lz, roofCol] of [
      [-142, -16, "#328ea7"],
      [-112, -18, "#ed6e4a"],
      [-136, 26, "#3c8f7d"],
    ] as const) {
      const [rx, ry] = toPx(lx, lz);
      const rw = Math.max(3.2, 6.4 * scaleX);
      const rh = Math.max(2.8, 5.2 * scaleZ);
      ctx.fillStyle = roofCol;
      ctx.strokeStyle = "#4b3322";
      ctx.lineWidth = 0.9;
      roundRectPath(ctx, rx - rw * 0.5, ry - rh * 0.5, rw, rh, 1.2);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Main Fishing Pier + South & North Sea Stack Causeway branches
    ctx.lineCap = "butt";
    const deckW = Math.max(3.6, 5.7 * scaleX);
    for (const [x0, x1, z0, z1] of COAST_DECKS) {
      const [px0, py0] = toPx(x0, z0);
      const [px1, py1] = toPx(x1, z1);
      ctx.strokeStyle = "#54381e";
      ctx.lineWidth = deckW + 1.8;
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.stroke();

      ctx.strokeStyle = "#c9955a";
      ctx.lineWidth = deckW - 0.3;
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.stroke();

      // Subtle timber cross-plank ticks along the piers
      const pdx = px1 - px0;
      const pdy = py1 - py0;
      const pLen = Math.hypot(pdx, pdy);
      if (pLen > 4) {
        const nx = (-pdy / pLen) * (deckW * 0.44);
        const ny = (pdx / pLen) * (deckW * 0.44);
        const ticks = Math.max(5, Math.round(pLen / 5.5));
        ctx.strokeStyle = "rgba(84, 56, 30, 0.48)";
        ctx.lineWidth = 0.75;
        for (let i = 1; i < ticks; i++) {
          const t = i / ticks;
          const mx = px0 + pdx * t;
          const my = py0 + pdy * t;
          ctx.beginPath();
          ctx.moveTo(mx - nx, my - ny);
          ctx.lineTo(mx + nx, my + ny);
          ctx.stroke();
        }
      }
    }

    // 3. Smuggler's Tidecave sea-arch marker at (124, 66)
    const [tcX, tcY] = toPx(124, 66);
    const tcW = Math.max(6.5, 13.5 * scaleX);
    ctx.strokeStyle = "#3f5968";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(tcX, tcY, tcW * 0.5, Math.PI, 0);
    ctx.stroke();

    // 4. Captain Mara's stone dais at (134, -84) and Leaning Lighthouse tower at (134, -96)
    const [daisX, daisY] = toPx(134, -84);
    const daisR = Math.max(3.6, 4.8 * scaleX);
    ctx.fillStyle = "#e8dec6";
    ctx.strokeStyle = "#6b4a18";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(daisX, daisY, daisR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const [lhX, lhY] = toPx(134, -96);
    const lhR = Math.max(4.4, 5.2 * scaleX);
    ctx.fillStyle = "#efe5cf";
    ctx.strokeStyle = "#564538";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(lhX, lhY, lhR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#5de0e6";
    ctx.beginPath();
    ctx.arc(lhX, lhY, lhR * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return canvas;
}

function getTerrainCanvas(zoneId: PlayableZoneId): HTMLCanvasElement | null {
  let cached = terrainCache.get(zoneId);
  if (!cached) {
    const built = createTerrainCanvas(zoneId);
    if (built) {
      terrainCache.set(zoneId, built);
      cached = built;
    }
  }
  return cached ?? null;
}

// ---------- Shared Painterly Drawing Primitives ----------

const MARKER_PRIORITY: Record<MinimapMarker["kind"], number> = {
  chest: 1,
  campfire: 2,
  trainer: 3,
  wayarch: 4,
  rival: 5,
  warden: 6,
  npc_turnin: 7,
  compass_ready: 8,
};

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
  rotationOffset = -Math.PI / 2,
): void {
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rotationOffset + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawMarkerIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: MinimapMarker["kind"],
  scale: number,
  pulsePhase: number,
): void {
  ctx.save();
  switch (kind) {
    case "campfire": {
      const r = 4.8 * scale;
      // Warm glowing halo
      ctx.fillStyle = "rgba(255, 146, 43, 0.34)";
      ctx.beginPath();
      ctx.arc(x, y, r * 1.65, 0, Math.PI * 2);
      ctx.fill();
      // Flame diamond
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.15);
      ctx.lineTo(x + r * 0.85, y);
      ctx.lineTo(x, y + r * 0.95);
      ctx.lineTo(x - r * 0.85, y);
      ctx.closePath();
      ctx.fillStyle = "#ff8524";
      ctx.fill();
      ctx.strokeStyle = "#4b2b18";
      ctx.lineWidth = Math.max(1.1, 1.3 * scale);
      ctx.stroke();
      // Bright yellow ember heart
      ctx.fillStyle = "#ffe885";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "trainer": {
      const r = 3.9 * scale;
      ctx.beginPath();
      ctx.arc(x, y, r + 1.1 * scale, 0, Math.PI * 2);
      ctx.fillStyle = "#fff9ec";
      ctx.fill();
      ctx.strokeStyle = "#4b2424";
      ctx.lineWidth = Math.max(1, 1.15 * scale);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
      ctx.fillStyle = "#e33d3d";
      ctx.fill();
      break;
    }

    case "rival": {
      const r = 4.9 * scale;
      // Outer bright ring
      ctx.beginPath();
      ctx.arc(x, y, r + 1.4 * scale, 0, Math.PI * 2);
      ctx.fillStyle = "#ffe066";
      ctx.fill();
      ctx.strokeStyle = "#593012";
      ctx.lineWidth = Math.max(1.1, 1.3 * scale);
      ctx.stroke();
      // Inner vibrant orange-gold ring
      ctx.beginPath();
      ctx.arc(x, y, r * 0.66, 0, Math.PI * 2);
      ctx.fillStyle = "#ff8c1a";
      ctx.fill();
      ctx.strokeStyle = "#fff9e6";
      ctx.lineWidth = Math.max(0.9, 1.0 * scale);
      ctx.stroke();
      break;
    }

    case "warden": {
      const r = 6.2 * scale;
      ctx.fillStyle = "rgba(255, 208, 79, 0.34)";
      ctx.beginPath();
      ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      drawStarPath(ctx, x, y, 5, r, r * 0.48);
      ctx.fillStyle = "#ffd042";
      ctx.fill();
      ctx.strokeStyle = "#563810";
      ctx.lineWidth = Math.max(1.1, 1.3 * scale);
      ctx.lineJoin = "round";
      ctx.stroke();

      ctx.fillStyle = "#fff8dc";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "npc_turnin": {
      const r = 5.8 * scale;
      ctx.fillStyle = "rgba(255, 212, 71, 0.36)";
      ctx.beginPath();
      ctx.arc(x, y, r * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd23f";
      ctx.fill();
      ctx.strokeStyle = "#4b3314";
      ctx.lineWidth = Math.max(1.2, 1.4 * scale);
      ctx.stroke();

      ctx.fillStyle = "#382b23";
      ctx.font = `900 ${Math.round(8.8 * scale)}px "Fredoka", "Nunito", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", x, y + 0.5 * scale);
      break;
    }

    case "compass_ready": {
      const pulse = 1 + 0.16 * Math.sin(pulsePhase);
      const r = 6.8 * scale * pulse;
      ctx.fillStyle = `rgba(255, 218, 92, ${0.28 + 0.18 * Math.sin(pulsePhase)})`;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      drawStarPath(ctx, x, y, 4, r, r * 0.36, -Math.PI / 2);
      ctx.fillStyle = "#ffe169";
      ctx.fill();
      ctx.strokeStyle = "#6a4510";
      ctx.lineWidth = Math.max(1.1, 1.3 * scale);
      ctx.lineJoin = "round";
      ctx.stroke();

      ctx.fillStyle = "#fffef4";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "wayarch": {
      const r = 5.4 * scale;
      // Luminous teal-violet aura
      ctx.fillStyle = "rgba(116, 110, 240, 0.32)";
      ctx.beginPath();
      ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      grad.addColorStop(0, "#5de0e6");
      grad.addColorStop(1, "#8e6cf5");
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * 0.88, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r * 0.88, y);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = "#2c2a4a";
      ctx.lineWidth = Math.max(1.1, 1.3 * scale);
      ctx.stroke();

      ctx.fillStyle = "#fffdf8";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "chest": {
      const half = 3.2 * scale;
      ctx.fillStyle = "#e6a23c";
      ctx.strokeStyle = "#4b3117";
      ctx.lineWidth = Math.max(1, 1.15 * scale);
      roundRectPath(ctx, x - half, y - half, half * 2, half * 2, 1.2 * scale);
      ctx.fill();
      ctx.stroke();

      // Tiny ivory clasp highlight
      ctx.fillStyle = "#fff3c4";
      ctx.fillRect(x - half * 0.45, y - half * 0.22, half * 0.9, half * 0.44);
      break;
    }
  }
  ctx.restore();
}

function drawPlayerArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  playerYaw: number,
  scale: number,
): void {
  const angle = playerArrowAngle(playerYaw);
  ctx.save();
  ctx.translate(x, y);

  // Soft locating halo beneath arrow
  ctx.fillStyle = "rgba(255, 253, 244, 0.42)";
  ctx.beginPath();
  ctx.arc(0, 0, 10.2 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(angle);

  // Crisp directional field-atlas chevron pointing toward +x in rotated frame
  const tip = 8.4 * scale;
  const back = 5.6 * scale;
  const wing = 5.8 * scale;
  const notch = 2.4 * scale;

  ctx.beginPath();
  ctx.moveTo(tip, 0);
  ctx.lineTo(-back, -wing);
  ctx.lineTo(-notch, 0);
  ctx.lineTo(-back, wing);
  ctx.closePath();

  // Warm drop shadow for readability over every biome
  ctx.shadowColor = "rgba(38, 26, 18, 0.42)";
  ctx.shadowBlur = 3.5 * scale;
  ctx.shadowOffsetY = 1 * scale;

  ctx.fillStyle = "#fffdf6";
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = "#382b23";
  ctx.lineWidth = Math.max(1.5, 1.85 * scale);
  ctx.lineJoin = "round";
  ctx.stroke();

  // Teal-enamel forward needle accent
  ctx.beginPath();
  ctx.moveTo(tip * 0.68, 0);
  ctx.lineTo(-notch * 0.6, -wing * 0.38);
  ctx.lineTo(-notch * 0.25, 0);
  ctx.lineTo(-notch * 0.6, wing * 0.38);
  ctx.closePath();
  ctx.fillStyle = "#1fa8b8";
  ctx.fill();

  ctx.restore();
}

function drawBrassCompassBezel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
): void {
  ctx.save();

  // Outer brass ring gradient
  const brass = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
  brass.addColorStop(0, "#f5dc93");
  brass.addColorStop(0.32, "#d8a449");
  brass.addColorStop(0.68, "#a67126");
  brass.addColorStop(1, "#e5bc68");

  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2, true);
  ctx.fillStyle = brass;
  ctx.fill();

  // Crisp ink outer rim & inner brass lip
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 0.8, 0, Math.PI * 2);
  ctx.strokeStyle = "#4b3b31";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, innerR + 0.6, 0, Math.PI * 2);
  ctx.strokeStyle = "#5c401c";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Delicate 16-tick brass compass graduations around the rim
  const midR = (outerR + innerR) * 0.5;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const isCardinal = i % 4 === 0;
    const r0 = innerR + (isCardinal ? 0.9 : 1.8);
    const r1 = outerR - (isCardinal ? 1.5 : 2.2);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = isCardinal ? "rgba(56, 43, 35, 0.78)" : "rgba(75, 55, 32, 0.36)";
    ctx.lineWidth = isCardinal ? 1.5 : 0.9;
    ctx.stroke();
  }

  // Subtle brass highlight glint along top-left bezel
  ctx.beginPath();
  ctx.arc(cx, cy, midR, -Math.PI * 0.88, -Math.PI * 0.12);
  ctx.strokeStyle = "rgba(255, 250, 224, 0.42)";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.restore();
}

function drawCompassRose(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
): void {
  ctx.save();

  // Soft ivory medallion backing
  ctx.fillStyle = "rgba(255, 250, 236, 0.88)";
  ctx.strokeStyle = "#6c5234";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4-point brass star
  drawStarPath(ctx, cx, cy, 4, radius * 0.72, radius * 0.22, -Math.PI / 2);
  ctx.fillStyle = "#d9a23b";
  ctx.fill();
  ctx.strokeStyle = "#4b3b31";
  ctx.lineWidth = 1;
  ctx.stroke();

  // North needle highlighted in crimson-terracotta
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius * 0.72);
  ctx.lineTo(cx + radius * 0.18, cy);
  ctx.lineTo(cx - radius * 0.18, cy);
  ctx.closePath();
  ctx.fillStyle = "#d94338";
  ctx.fill();

  // Crisp N label
  ctx.fillStyle = "#382b23";
  ctx.font = `800 ${Math.max(9, Math.round(radius * 0.56))}px "Fredoka", "Nunito", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("N", cx, cy - radius - 2);

  ctx.restore();
}

// ---------- Helpers for Redraw Throttling ----------

function angularDelta(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function markerSignature(markers: readonly MinimapMarker[]): string {
  let sig = String(markers.length);
  for (let i = 0; i < markers.length; i++) {
    const m = markers[i]!;
    sig += `|${m.kind}:${Math.round(m.x * 10)},${Math.round(m.z * 10)}`;
  }
  return sig;
}

// ---------- Circular HUD Minimap Component ----------

const MINIMAP_CSS_SIZE = 148;
const MINIMAP_BEZEL_PX = 7;
const MINIMAP_MIN_INTERVAL_MS = 66; // ~15Hz max redraw rate
const MINIMAP_POS_EPS = 0.15;
const MINIMAP_YAW_EPS = 0.03;

export class ZoneMinimap {
  readonly el: HTMLDivElement;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly areaEl: HTMLDivElement;
  private readonly onClickHandler?: () => void;
  private readonly handleClick: (ev: MouseEvent) => void;
  private readonly handleKeyDown: (ev: KeyboardEvent) => void;

  private visible = true;
  private disposed = false;
  private lastDrawMs = 0;
  private hasDrawn = false;
  private lastZoneId: PlayableZoneId | null = null;
  private lastX = Number.NaN;
  private lastZ = Number.NaN;
  private lastYaw = Number.NaN;
  private lastMarkerSig = "";
  private lastAreaLabel = "";
  private lastDpr = 0;
  private pendingFrame: ZoneMinimapFrame | null = null;

  constructor(opts?: { onClick?: () => void }) {
    this.onClickHandler = opts?.onClick;

    this.el = document.createElement("div");
    this.el.className = "iw-minimap-wrap iw-interactive";
    this.el.style.pointerEvents = "auto";
    this.el.title = "Open Local Map [M]";
    this.el.setAttribute("role", "button");
    this.el.setAttribute("tabindex", "0");
    this.el.setAttribute("aria-label", "Open Local Map");

    const northEl = document.createElement("span");
    northEl.className = "iw-minimap-north";
    northEl.setAttribute("aria-hidden", "true");
    northEl.textContent = "N";

    this.canvas = document.createElement("canvas");
    this.canvas.className = "iw-minimap-canvas";
    this.canvas.style.width = `${MINIMAP_CSS_SIZE}px`;
    this.canvas.style.height = `${MINIMAP_CSS_SIZE}px`;
    this.ctx = this.canvas.getContext("2d");

    this.areaEl = document.createElement("div");
    this.areaEl.className = "iw-minimap-area";

    this.el.appendChild(northEl);
    this.el.appendChild(this.canvas);
    this.el.appendChild(this.areaEl);

    this.handleClick = (ev: MouseEvent) => {
      ev.stopPropagation();
      this.onClickHandler?.();
    };
    this.handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        ev.stopPropagation();
        this.onClickHandler?.();
      }
    };

    this.el.addEventListener("click", this.handleClick);
    this.el.addEventListener("keydown", this.handleKeyDown);
  }

  setVisible(visible: boolean): void {
    if (this.disposed) return;
    const wasHidden = !this.visible;
    this.visible = visible;
    this.el.classList.toggle("iw-hidden", !visible);
    if (visible && wasHidden && this.pendingFrame) {
      const frame = this.pendingFrame;
      this.pendingFrame = null;
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      this.lastDrawMs = now;
      this.lastZoneId = frame.zoneId;
      this.lastX = frame.playerX;
      this.lastZ = frame.playerZ;
      this.lastYaw = frame.playerYaw;
      this.lastMarkerSig = markerSignature(frame.markers);
      this.hasDrawn = true;
      this.renderFrame(frame, now);
    }
  }

  update(frame: ZoneMinimapFrame): void {
    if (this.disposed) return;

    if (frame.areaLabel !== this.lastAreaLabel) {
      this.lastAreaLabel = frame.areaLabel;
      this.areaEl.textContent = frame.areaLabel;
    }

    if (!this.visible) {
      this.pendingFrame = frame;
      return;
    }

    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const sig = markerSignature(frame.markers);
    const hasPulse = frame.markers.some((m) => m.kind === "compass_ready");
    const zoneChanged = frame.zoneId !== this.lastZoneId;
    const moved =
      !this.hasDrawn ||
      zoneChanged ||
      Math.hypot(frame.playerX - this.lastX, frame.playerZ - this.lastZ) >= MINIMAP_POS_EPS ||
      angularDelta(frame.playerYaw, this.lastYaw) >= MINIMAP_YAW_EPS ||
      sig !== this.lastMarkerSig;

    // Throttle to ~15Hz max (except on very first frame or zone transition).
    if (this.hasDrawn && !zoneChanged) {
      if (now - this.lastDrawMs < MINIMAP_MIN_INTERVAL_MS) return;
      if (!moved && !hasPulse) return;
    }

    this.lastDrawMs = now;
    this.lastZoneId = frame.zoneId;
    this.lastX = frame.playerX;
    this.lastZ = frame.playerZ;
    this.lastYaw = frame.playerYaw;
    this.lastMarkerSig = sig;
    this.hasDrawn = true;

    this.renderFrame(frame, now);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.el.removeEventListener("click", this.handleClick);
    this.el.removeEventListener("keydown", this.handleKeyDown);
    this.el.remove();
    this.pendingFrame = null;
  }

  private syncCanvasResolution(): number {
    const dpr =
      typeof window !== "undefined" && typeof window.devicePixelRatio === "number"
        ? Math.min(2, Math.max(1, window.devicePixelRatio))
        : 1;
    if (dpr !== this.lastDpr) {
      this.lastDpr = dpr;
      this.canvas.width = Math.round(MINIMAP_CSS_SIZE * dpr);
      this.canvas.height = Math.round(MINIMAP_CSS_SIZE * dpr);
    }
    return dpr;
  }

  private renderFrame(frame: ZoneMinimapFrame, nowMs: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const dpr = this.syncCanvasResolution();
    const size = MINIMAP_CSS_SIZE;
    const cx = size * 0.5;
    const cy = size * 0.5;
    const outerR = size * 0.5 - 1;
    const innerR = outerR - MINIMAP_BEZEL_PX;
    const worldRadius = getMinimapWorldRadius(frame.zoneId);
    const pxPerWorld = innerR / worldRadius;
    const pulsePhase = nowMs * 0.006;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // Clip to circular dial interior
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.clip();

    // Out-of-bounds parchment/ocean/forest/canyon backdrop
    ctx.fillStyle =
      frame.zoneId === "r2_driftglass"
        ? "#2e8898"
        : frame.zoneId === "r3_canopy"
          ? "#2b5740"
          : frame.zoneId === "r4_cindersteppe"
            ? "#9c4b2c"
            : frame.zoneId === "r5_frostspire"
              ? "#5a8db5"
              : frame.zoneId === "c1_starfall_citadel"
                ? "#3a4668"
                : "#6c8f58";
    ctx.fillRect(0, 0, size, size);

    // Draw cached painterly terrain backing aligned to player center
    const terrain = getTerrainCanvas(frame.zoneId);
    if (terrain) {
      const b = ZONE_BOUNDS[frame.zoneId];
      const dstX = cx + (b.minX - frame.playerX) * pxPerWorld;
      const dstY = cy + (b.minZ - frame.playerZ) * pxPerWorld;
      const dstW = (b.maxX - b.minX) * pxPerWorld;
      const dstH = (b.maxZ - b.minZ) * pxPerWorld;
      ctx.drawImage(terrain, dstX, dstY, dstW, dstH);

      // Storybook Veil fog over uncharted territory
      const fogOverlay = frame.fog ? getFogOverlayCanvas(frame.fog) : null;
      if (fogOverlay) {
        ctx.drawImage(fogOverlay, dstX, dstY, dstW, dstH);
      }
    }

    // Subtle concentric range ring for spatial feel
    ctx.strokeStyle = "rgba(255, 250, 232, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR * 0.54, 0, Math.PI * 2);
    ctx.stroke();

    // Draw markers sorted by priority (only revealed landmarks show through the fog)
    const chestMaxWorldDist = Math.min(worldRadius * 0.72, 78);
    const sorted = frame.markers
      .filter((m) => isMarkerVisibleThroughFog(m, frame.fog))
      .sort((a, b) => MARKER_PRIORITY[a.kind] - MARKER_PRIORITY[b.kind]);

    for (let i = 0; i < sorted.length; i++) {
      const m = sorted[i]!;
      const worldDist = Math.hypot(m.x - frame.playerX, m.z - frame.playerZ);
      if (m.kind === "chest" && worldDist > chestMaxWorldDist) continue;

      const offset = worldToMinimapOffset(
        m.x,
        m.z,
        frame.playerX,
        frame.playerZ,
        innerR,
        worldRadius,
      );

      if (offset.distRatio <= 0.94) {
        drawMarkerIcon(ctx, cx + offset.dx, cy + offset.dy, m.kind, 0.92, pulsePhase);
      } else if (m.kind === "npc_turnin" || m.kind === "compass_ready") {
        // Subtle brass-gold rim pip pointing toward an off-viewport quest / compass beacon
        const a = Math.atan2(offset.dy, offset.dx);
        const rimR = innerR - 4.5;
        const rx = cx + Math.cos(a) * rimR;
        const ry = cy + Math.sin(a) * rimR;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(3.6, 0);
        ctx.lineTo(-2.6, -3);
        ctx.lineTo(-2.6, 3);
        ctx.closePath();
        ctx.fillStyle = "#ffd64f";
        ctx.fill();
        ctx.strokeStyle = "#4b3314";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Live directional player arrow at center
    drawPlayerArrow(ctx, cx, cy, frame.playerYaw, 0.96);

    // Inner glass/atlas vignette around circular edge
    const vignette = ctx.createRadialGradient(cx, cy, innerR * 0.68, cx, cy, innerR);
    vignette.addColorStop(0, "rgba(42, 30, 18, 0)");
    vignette.addColorStop(1, "rgba(42, 30, 18, 0.28)");
    ctx.fillStyle = vignette;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end circular clip

    // Ornate brushed-brass compass bezel
    drawBrassCompassBezel(ctx, cx, cy, outerR, innerR);

    ctx.restore();
  }
}

// ---------- Full Local Area Zone Map Renderer ----------

const LEGEND_ITEMS: ReadonlyArray<{ kind: MinimapMarker["kind"] | "player"; label: string }> = [
  { kind: "player", label: "You" },
  { kind: "campfire", label: "Camp" },
  { kind: "trainer", label: "Trainer" },
  { kind: "warden", label: "Warden" },
  { kind: "npc_turnin", label: "Quest" },
  { kind: "wayarch", label: "Way Arch" },
  { kind: "chest", label: "Chest" },
];

export function localMapLayout(cssW: number, cssH: number, zoneId: PlayableZoneId): MapLayout {
  const x = 10, y = 36;
  const width = Math.max(1, cssW - 2 * x);
  const height = Math.max(1, cssH - y - (cssW < 490 ? 58 : 36));
  const b = ZONE_BOUNDS[zoneId];
  const aspect = (b.maxX - b.minX) / (b.maxZ - b.minZ);
  const fitWidth = Math.min(width, height * aspect);
  return { x, y, width, height, fitWidth, fitHeight: fitWidth / aspect };
}

export function renderZoneMapToCanvas(
  canvas: HTMLCanvasElement,
  frame: ZoneMinimapFrame,
  view?: MapRect,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const hasLayoutSize = canvas.clientWidth > 0 && canvas.clientHeight > 0;
  const cssW = hasLayoutSize ? canvas.clientWidth : canvas.width || 620;
  const cssH = hasLayoutSize ? canvas.clientHeight : canvas.height || 460;
  const dpr =
    hasLayoutSize && typeof window !== "undefined" && typeof window.devicePixelRatio === "number"
      ? Math.min(2, Math.max(1, window.devicePixelRatio))
      : 1;

  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
  const pulsePhase = nowMs * 0.006;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  // 1. Warm Field Atlas vellum backdrop
  const bg = ctx.createRadialGradient(
    cssW * 0.5,
    cssH * 0.42,
    Math.min(cssW, cssH) * 0.1,
    cssW * 0.5,
    cssH * 0.5,
    Math.max(cssW, cssH) * 0.72,
  );
  bg.addColorStop(0, "#fbf4e2");
  bg.addColorStop(1, "#e8d8b5");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cssW, cssH);

  // Outer brass-and-ink cartography border
  ctx.strokeStyle = "#8a6735";
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, cssW - 10, cssH - 10);
  ctx.strokeStyle = "rgba(75, 59, 49, 0.25)";
  ctx.lineWidth = 1;
  ctx.strokeRect(9, 9, cssW - 18, cssH - 18);

  // Terrain, labels and markers share a projection. The legend stays put.
  const box = localMapLayout(cssW, cssH, frame.zoneId);
  const mapW = view?.width ?? box.fitWidth;
  const mapH = view?.height ?? box.fitHeight;
  const mapX = view?.x ?? box.x + (box.width - mapW) / 2;
  const mapY = view?.y ?? box.y + (box.height - mapH) / 2;

  const project = (wx: number, wz: number): { x: number; y: number } => {
    const { u, v } = worldToZoneUv(wx, wz, frame.zoneId);
    return {
      x: mapX + u * mapW,
      y: mapY + v * mapH,
    };
  };

  // Header title (Zone Name + Current Sub-Area)
  const pod = REGION_PODS[frame.zoneId];
  ctx.fillStyle = "#382b23";
  ctx.font = `700 ${Math.min(16, Math.max(12, Math.round(cssW * 0.025)))}px "Fredoka", "Nunito", sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  drawCompassRose(ctx, 26, 26, 8);
  ctx.fillText(pod.name, 43, 23);
  const nameWidth = ctx.measureText(pod.name).width;

  const rightHeaderText = frame.fog
    ? frame.areaLabel && frame.areaLabel !== pod.name
      ? `${frame.areaLabel} · ${frame.fog.chartedPct}% Charted`
      : `${frame.fog.chartedPct}% Charted`
    : frame.areaLabel && frame.areaLabel !== pod.name
      ? frame.areaLabel
      : "";
  if (rightHeaderText) {
    ctx.fillStyle = "#6c5a4e";
    ctx.font = `600 ${Math.min(12.5, Math.max(10.5, Math.round(cssW * 0.019)))}px "Nunito", sans-serif`;
    ctx.textAlign = "right";
    if (nameWidth + ctx.measureText(rightHeaderText).width < cssW - 70) {
      ctx.fillText(rightHeaderText, cssW - 17, 23);
    }
  }

  // 3. Draw framed terrain map
  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.width, box.height, 8);
  ctx.clip();
  ctx.save();
  ctx.shadowColor = "rgba(56, 43, 35, 0.22)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle =
    frame.zoneId === "r2_driftglass"
      ? "#2e8898"
      : frame.zoneId === "r3_canopy"
        ? "#2b5740"
        : frame.zoneId === "r4_cindersteppe"
          ? "#9c4b2c"
          : frame.zoneId === "r5_frostspire"
            ? "#5a8db5"
            : frame.zoneId === "c1_starfall_citadel"
              ? "#3a4668"
              : "#7ca864";
  roundRectPath(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.clip();

  const terrain = getTerrainCanvas(frame.zoneId);
  if (terrain) {
    ctx.drawImage(terrain, mapX, mapY, mapW, mapH);
  }

  // Storybook Veil fog overlay hides unexplored terrain until charted
  const fogOverlay = frame.fog ? getFogOverlayCanvas(frame.fog) : null;
  if (fogOverlay) {
    ctx.drawImage(fogOverlay, mapX, mapY, mapW, mapH);
  }

  // Soft interior parchment edge frame
  const edgeGrad = ctx.createRadialGradient(
    mapX + mapW * 0.5,
    mapY + mapH * 0.5,
    Math.min(mapW, mapH) * 0.38,
    mapX + mapW * 0.5,
    mapY + mapH * 0.5,
    Math.max(mapW, mapH) * 0.65,
  );
  edgeGrad.addColorStop(0, "rgba(56, 43, 35, 0)");
  edgeGrad.addColorStop(1, "rgba(56, 43, 35, 0.16)");
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(mapX, mapY, mapW, mapH);

  // 4. Sub-area labels from REGION_PODS[zoneId].subAreas (only revealed areas shown!)
  const labelFontSize = Math.min(18, Math.max(11, Math.round(mapW * 0.02)));
  ctx.font = `700 ${labelFontSize}px "Fredoka", "Nunito", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  const visibleMarkers = frame.markers.filter((m) => isMarkerVisibleThroughFog(m, frame.fog));
  const playerPos = project(frame.playerX, frame.playerZ);
  const occupied = visibleMarkers.map(m => ({ ...project(m.x, m.z), w: 11, h: 11 }));
  occupied.push({ ...playerPos, w: 17, h: 17 });
  const subLabels = getZoneMapLabels(frame.zoneId);
  for (let i = 0; i < subLabels.length; i++) {
    const area = subLabels[i]!;
    if (
      frame.fog &&
      !frame.fog.fullyCharted &&
      !isWorldRevealed(frame.fog.bits, frame.zoneId, area.x, area.z)
    ) {
      continue;
    }
    const pos = project(area.x, area.z);
    // Split long compound titles cleanly around "&" on narrower canvases
    const lines =
      area.name.includes(" & ") && mapW < 520 ? area.name.split(" & ").map((s, idx) => (idx === 0 ? `${s} &` : s)) : [area.name];
    const maxLineW = Math.max(...lines.map((line) => ctx.measureText(line).width));
    const left = Math.max(mapX, box.x), right = Math.min(mapX + mapW, box.x + box.width);
    const top = Math.max(mapY, box.y), bottom = Math.min(mapY + mapH, box.y + box.height);
    if (pos.x < left || pos.x > right || pos.y < top || pos.y > bottom) continue;
    const lineH = labelFontSize + 2;
    const totalH = lines.length * lineH;
    // Keep the whole name visible. Busy landmarks may only have room beside their icons.
    const w = maxLineW / 2 + 3, h = totalH / 2 + 2;
    const positions = [
      [0, -22], [0, 23], [-w - 19, 0], [w + 19, 0], [0, -40], [0, 41], [0, 0],
      [w + 34, 0], [-w - 34, 0], [-w - 19, 26], [w + 19, -26],
    ] as const;
    const label = positions.map(([dx, dy]) => ({
      x: Math.max(left + w, Math.min(right - w, pos.x + dx)),
      y: Math.max(top + h, Math.min(bottom - h, pos.y + dy)),
    })).find(({ x, y }) => !occupied.some(p => Math.abs(p.x - x) < p.w + w && Math.abs(p.y - y) < p.h + h));
    if (!label) continue;
    const { x: lx, y: ly } = label;
    occupied.push({ x: lx, y: ly, w, h });

    for (let li = 0; li < lines.length; li++) {
      const yLine = ly + (li - (lines.length - 1) * 0.5) * lineH;
      ctx.strokeStyle = "rgba(255, 250, 236, 0.92)";
      ctx.lineWidth = 3.6;
      ctx.strokeText(lines[li]!, lx, yLine);
      ctx.fillStyle = "#3a2c22";
      ctx.fillText(lines[li]!, lx, yLine);
    }
  }

  // 5. All revealed markers sorted by priority
  const markerScale = Math.min(1.25, Math.max(0.88, mapW / 440));
  const sorted = [...visibleMarkers].sort(
    (a, b) => MARKER_PRIORITY[a.kind] - MARKER_PRIORITY[b.kind],
  );
  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i]!;
    const pos = project(m.x, m.z);
    drawMarkerIcon(ctx, pos.x, pos.y, m.kind, markerScale, pulsePhase);
  }

  // 6. Live player directional arrow + subtle locator ring
  ctx.strokeStyle = "rgba(31, 168, 184, 0.65)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(playerPos.x, playerPos.y, 12.5 * markerScale, 0, Math.PI * 2);
  ctx.stroke();
  drawPlayerArrow(ctx, playerPos.x, playerPos.y, frame.playerYaw, markerScale * 1.12);

  ctx.restore(); // end map clip

  // Crisp ink & brass map frame border
  ctx.strokeStyle = "#4b3b31";
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.stroke();

  ctx.restore(); // end viewport clip

  // Keep every legend entry readable even when the map is a narrow overview.
  const rows = cssW < 490 ? [LEGEND_ITEMS.slice(0, 4), LEGEND_ITEMS.slice(4)] : [LEGEND_ITEMS];
  ctx.font = `800 ${cssW < 335 ? 11 : 12}px "Nunito", sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  rows.forEach((row, index) => {
    const y = box.y + box.height + 13 + index * 22;
    const widths = row.map(item => 18 + ctx.measureText(item.label).width);
    const gap = (box.width - widths.reduce((sum, n) => sum + n, 0)) / (row.length + 1);
    let x = box.x + gap;
    row.forEach((item, i) => {
      if (item.kind === "player") drawPlayerArrow(ctx, x + 6, y, Math.PI / 2, 0.78);
      else drawMarkerIcon(ctx, x + 6, y, item.kind, 0.85, pulsePhase);
      ctx.fillStyle = "#382b23";
      ctx.fillText(item.label, x + 18, y);
      x += widths[i]! + gap;
    });
  });

  ctx.restore();
}
