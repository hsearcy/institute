import * as THREE from "three";
import { BEACON_WALLS } from "./partyLocation";
import type { Level } from "./Graphics";
import { sceneryBatch } from "./Scenery";
import { attachCameraOcclusionFade, setCameraOcclusionSuspended } from "./CameraOcclusionFade";
import { createGrandCompassVfx, compassOffset } from "./GrandCompassVfx";
import { wayArchMaterial } from "./WayArchPortal";
import { atmosphere } from "./Atmosphere";
import { wayside } from "./Wayside";
import { fieldDetails, springs } from "./FieldDetails";
import {
  type BadgeId,
  BADGE_ORDER,
  CRAFT_BENCH,
  FRIENDLY_NPCS,
  PROGRESSION_GATES,
  REGION_PODS,
  SANCTUM_SWITCHES,
  TRAINERS,
  WAY_ARCHES,
  WORLD_COLLECTIBLES,
  isCompassBadgeActivated,
  isProgressionGateOpen,
  type PlayableZoneId,
} from "@institute/shared";
import {
  createContactShadowTexture,
  createGroundMicroDetailTexture,
  createPainterlyBarkTexture,
  createPainterlyFoliageTexture,
  createPainterlyStoneTexture,
  createSoftGlowTexture,
  createStarSparkTexture,
  createStudioFloorTexture,
} from "./PainterlyTextures";
import {
  enqueueWorldMount,
  spawnInstancedWorldGlb,
  spawnWorldGlbInstance,
  type WorldGlbInstanceTransform,
} from "./WorldGlbLoader";

export type WorldMood = "inkwellDusk" | "sunlitMeadow" | "slateStudio";

export interface WorldChest {
  id: string;
  label: string;
  x: number;
  z: number;
  orbReward: number;
  berryReward: number;
  coinReward?: number;
  opened: boolean;
  mesh?: THREE.Group;
  beacon?: THREE.Sprite;
}

export interface WorldCampfire {
  id: string;
  label: string;
  x: number;
  z: number;
}

export interface WildreachStoryVisualState {
  badges: string[];
  storyFlags: string[];
  defeatedTrainers: string[];
  collectedItems: string[];
  currentZoneId?: PlayableZoneId;
}

type Circle = { x: number; z: number; r: number };
type WaterActor = { x: number; z: number; speed: number; airborne?: boolean };

export interface WildreachWorldHandle {
  currentZoneId: PlayableZoneId;
  setZone(zoneId: PlayableZoneId): void;
  getZoneSpawn(zoneId: PlayableZoneId): { x: number; z: number; yaw: number };
  getSubAreaLabel(x: number, z: number): string;
  setStoryVisuals(progress: WildreachStoryVisualState): void;
  shrinePos: THREE.Vector3;
  compassPos: THREE.Vector3;
  triggerCompassActivation(badgeId: BadgeId): void;
  chests: WorldChest[];
  campfires: WorldCampfire[];
  studioStageGroup: THREE.Group;
  envPropsGroup: THREE.Group;
  loadProps(): Promise<void>;
  markChestOpened(id: string): void;
  resolveWorldPosition(pos: THREE.Vector3, radius: number): void;
  getColliders(): Circle[];
  setActorPositions(actors: Array<{ x: number; z: number; r?: number }>): void;
  setWaterActors(actors: WaterActor[]): void;
  triggerWaterSplashRipple(x: number, z: number, strength?: number): void;
  triggerGrassBlast(pos: THREE.Vector3, strength: number, opts?: { radius?: number }): void;
  stampScorch(x: number, z: number, r?: number): void;
  stampFrost(x: number, z: number, r?: number): void;
  stampNature(x: number, z: number, r?: number): void;
  setBattlePropVisibility(hidden: Circle[]): void;
  setDetail(level: Level): void;
  prepareScenery(camera: THREE.PerspectiveCamera, reflect: boolean): void;
  renderPondReflection(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void;
  updateShadowFocus(x: number, z: number): void;
  setMood(mood: WorldMood): void;
  getMood(): WorldMood;
  setTimeOfDay(t: number): void;
  getTimeOfDay(): number;
  getDayNightState(): { timeOfDay: number; nightFactor: number; sunsetFactor: number };
  setEnvironmentMap(tex: THREE.Texture): void;
  update(dt: number, elapsed: number): void;
  getRenderStats(): { groveTriangles: number; treeSpecies: number };
}

const { sin, cos, PI, abs, hypot, max, min } = Math;
const { smoothstep, clamp, lerp } = THREE.MathUtils;
const TAU = 2 * PI;
const VALLEY = "r1_sunmeadow";
const COAST = "r2_driftglass";
const CANOPY = "r3_canopy";
const CINDER = "r4_cindersteppe";
const FROST = "r5_frostspire";
const CITADEL = "c1_starfall_citadel";
const bounds: Record<PlayableZoneId, [number, number, number, number]> = {
  [VALLEY]: [-190, 260, -105, 315],
  [COAST]: [-165, 175, -125, 135],
  [CANOPY]: [-130, 130, -120, 120],
  [CINDER]: [-135, 135, -125, 125],
  [FROST]: [-135, 135, -125, 125],
  [CITADEL]: [-135, 135, -125, 125],
};
let activeZone: PlayableZoneId = VALLEY;
const stoneLift = [0, 0];
const camps: Record<PlayableZoneId, WorldCampfire[]> = {
  [VALLEY]: [
    { id: "camp_town", label: "Beacon Town", x: 10, z: -37 },
    { id: "camp_birchlight", label: "Birchlight Meadow", x: -16, z: 48 },
    { id: "camp_sunstone", label: "Sunstone Ridge", x: 142, z: 42 },
  ],
  [COAST]: [
    { id: "camp_saltpray", label: "Saltpray Post", x: -122, z: 8 },
    { id: "camp_lighthouse", label: "Lighthouse Point", x: 104, z: -30 },
  ],
  [CANOPY]: [
    { id: "camp_fernhollow", label: "Fernhollow Outpost", x: -82, z: 70 },
    { id: "camp_lantern_boughs", label: "Lantern Boughs", x: 18, z: 22 },
    { id: "camp_firefly_hollow", label: "Firefly Hollow", x: 52, z: -46 },
  ],
  [CINDER]: [
    { id: "camp_redrock", label: "Redrock Outpost", x: -84, z: 70 },
    { id: "camp_amber_gorge", label: "Amber Gorge", x: 24, z: 24 },
    { id: "camp_forge_approach", label: "Obsidian Forge Approach", x: 54, z: -46 },
  ],
  [FROST]: [
    { id: "camp_glacier_watch", label: "Glacier Watch Outpost", x: -84, z: 70 },
    { id: "camp_crystal_gorge", label: "Crystal Gorge", x: 24, z: 24 },
    { id: "camp_observatory_approach", label: "Aurora Observatory Approach", x: 54, z: -46 },
  ],
  [CITADEL]: [
    { id: "camp_cloudgate", label: "Cloudgate Landing", x: 12, z: 82 },
    { id: "camp_sunburst", label: "Sunburst Cloister", x: -68, z: 22 },
    { id: "camp_prism_obs", label: "Prism Observatory", x: 68, z: 22 },
    { id: "camp_dais_approach", label: "Starfall Dais Approach", x: -14, z: -58 },
  ],
};

function treasures(zone: PlayableZoneId): WorldChest[] {
  const places: [string, number, number][] =
    zone === VALLEY
      ? [
          ["Orchard Cache", -34, -54],
          ["Birch Hollow", -105, 42],
          ["Brook Bend", 26, 212],
          ["Windmill Lookout", 198, 86],
          ["Mossy Steps", 150, -76],
          ["Northwoods Hollow", -86, -82],
          ["Far South Bluffs", 124, 256],
          ["Sunstone East Rim", 224, -18],
        ]
      : zone === COAST
        ? [
            ["Shellwind Dunes", -68, -42],
            ["Coral Strand", -62, 82],
            ["Gull Roost", 74, -52],
            ["Smuggler's Hoard", 142, 78],
            ["Keeper's Cache", 152, -98],
            ["Driftglass Overlook", 146, 6],
            ["South Stack Cache", 44, 62],
          ]
        : zone === CANOPY
          ? [
              ["Fernhollow Root Cache", -104, 52],
              ["Hollow Log Stash", -78, -14],
              ["Mossroot Glade Cache", -18, 86],
              ["Eastbough Canopy Chest", 80, 42],
              ["Lantern Hollow Trunk", 56, -8],
              ["Firefly Sanctum Hoard", 44, -84],
              ["Mossveil Shrine Cache", -98, -86],
            ]
          : zone === CINDER
            ? [
                ["Redrock Outpost Cache", -108, 50],
                ["Sun Mesa Shrine Hoard", -104, -88],
                ["Southwest Canyon Stash", -42, 92],
                ["Basalt Ridge Cache", 94, 72],
                ["Amber Gorge Excavations", 56, -6],
                ["East Rim Spire Cache", 112, 20],
                ["Obsidian Forge Rim Chest", 44, -84],
              ]
            : zone === FROST
              ? [
                  ["Glacier Watch Cache", -108, 50],
                  ["Starlight Shrine Hoard", -104, -88],
                  ["Snowdrift Basin Stash", -42, 92],
                  ["Icicle Overlook Cache", 94, 72],
                  ["Crystal Gorge Ice Chest", 64, -8],
                  ["East Glacier Spire Cache", 112, 20],
                  ["Observatory Rim Chest", 44, -84],
                ]
              : [
                  ["Cloudgate Spire Cache", -28, 92],
                  ["Sunburst Secret Cache", -108, 62],
                  ["Prism Secret Cache", 108, 62],
                  ["West Cloister Vault", -104, 18],
                  ["East Prism Vault", 104, 18],
                  ["Skycourt Starlight Chest", 0, 38],
                  ["Starfall Dais Sovereign Chest", 22, -62],
                ];
  return places.map(([label, x, z], i) => ({
    id: zone + "_chest_" + (i + 1),
    label,
    x,
    z,
    opened: false,
    orbReward: 2 + (i % 2),
    berryReward: 1 + (i % 3),
    coinReward: 10 + 5 * i,
  }));
}

function pond(x: number, z: number) {
  return hypot((x + 56) / 18, (z - 36) / 14) + 0.045 * sin(x * 0.45) * cos(z * 0.42);
}
function creek(z: number) {
  return 62 + sin((z - 142) * 0.09) * 5.2;
}
function bank(x: number, z: number) {
  return hypot(x - creek(z), z - clamp(z, -108, 318)) / (5.2 + 0.72 * sin(z * 0.22));
}

export function valleyCreekX(z: number): number {
  return creek(z);
}

export function isBlockedByValleyRiver(x: number, z: number, radius = 0.55): boolean {
  if (x >= 47 && x <= 77 && abs(z - 142) <= 3.35) return false;
  const cx = creek(z);
  const halfW = 5.2 + 0.72 * sin(z * 0.22) + radius;
  return abs(x - cx) < halfW;
}

export function keepOutOfValleyRiver(pos: THREE.Vector3, radius = 0.55): void {
  if (!isBlockedByValleyRiver(pos.x, pos.z, radius)) return;
  const cx = creek(pos.z);
  const halfW = 5.2 + 0.72 * sin(pos.z * 0.22) + radius;
  pos.x = pos.x < cx ? cx - halfW : cx + halfW;
}

function valleyFloor(x: number, z: number) {
  if (x >= 156 && x <= 188 && z >= -64 && z <= -60) return 2.45;
  const town =
    smoothstep(-z, 19, 25) *
    (1 - smoothstep(-z, 68, 76)) *
    (1 - smoothstep(x, 26, 35)) *
    (1 - smoothstep(-x, 34, 42));
  const hill = 1 - smoothstep(hypot(x - 168, z - 96), 14, 52);
  const ridge = smoothstep(-z, -48, 32) * smoothstep(x, 92, 138);
  const westKnoll = 1 - smoothstep(hypot(x + 125, z - 110), 18, 65);
  const southBluff = 1 - smoothstep(hypot(x - 125, z - 235), 20, 68);
  const rise =
    0.35 +
    0.22 * sin(0.065 * x) * cos(0.085 * z) +
    0.14 * sin(0.12 * z + x * 0.075);
  let y = lerp(rise, 0.35, town);
  y = lerp(y, 1.9, westKnoll * 0.75);
  y = lerp(y, 2.2, southBluff * 0.7);
  y = lerp(lerp(y, 3.4, hill), 3.4, ridge);
  const bridgeApproach =
    (1 - smoothstep(abs(x - 62), 14, 24)) * (1 - smoothstep(abs(z - 142), 4.5, 10));
  y = lerp(y, 0.35, bridgeApproach);
  if (x < -28 && x > -84 && abs(z - 36) < 22) y = lerp(-0.62, y, smoothstep(pond(x, z), 0.72, 1.24));
  if (abs(x - 62) < 16) y = lerp(-0.48, y, smoothstep(bank(x, z), 0.76, 1.38));
  return y;
}

// Long planked Fishing Pier & Sea Stack Causeway decks spanning the open channel from Shellwind Beach to the Eastern Headland.
const decks = [
  [-10, 86, 6, 6],
  [44, 44, 6, 58],
  [72, 72, -48, 6],
];
function onDeck(x: number, z: number) {
  return (
    (x >= -10 && x <= 86 && abs(z - 6) <= 2.85) ||
    (abs(x - 44) <= 2.85 && z >= 6 && z <= 58) ||
    (abs(x - 72) <= 2.85 && z >= -48 && z <= 6)
  );
}

function boxNorm(x: number, z: number, cx: number, cz: number, rx: number, rz: number) {
  const dx = max(0, abs(x - cx) - rx);
  const dz = max(0, abs(z - cz) - rz);
  return hypot(dx, dz);
}

function coastFloor(x: number, z: number) {
  const pierQuiet = smoothstep(min(hypot(x + 10, z - 6), hypot(x - 86, z - 6)), 4, 14);
  const edge = (1.35 * sin(0.11 * x + 0.08 * z) + 0.85 * cos(0.19 * z - 0.13 * x)) * pierQuiet;

  // District 1 & 2: Saltpray Post harbor terrace (x: -158..-86, z: -32..42) + Shellwind Beach & Coastal Dunes (x: -94..-10, z: -96..104)
  const townDist = boxNorm(x, z, -122, 5, 36, 37) + edge * 0.35;
  const beachEast = -10 - 0.0008 * (z - 6) * (z - 6);
  const beachWest = -94;
  const beachDist =
    boxNorm(x, z, (beachWest + beachEast) * 0.5, 4, (beachEast - beachWest) * 0.5, 100) + edge;
  const westDist = min(townDist, beachDist);
  const dunes =
    smoothstep(abs(z - 4), 38, 62) *
    smoothstep(x, -92, -74) *
    (1 - smoothstep(x, -30, -16)) *
    (0.32 + 0.22 * sin(x * 0.095) * cos(z * 0.085));
  const tidepools = min(hypot(x + 26, z - 74), hypot(x + 24, z + 46), hypot(x + 22, z - 32));
  const westH =
    lerp(1.04 + dunes, -1.45, smoothstep(westDist, 0.2, 8.0)) -
    1.22 * (1 - smoothstep(tidepools, 1.4, 3.6));

  // District 3A: 5 walkable chalk Sea Stacks linked by the Pier & Causeway
  const sEdge = 0.042 * sin(0.32 * x + 0.25 * z) + 0.032 * cos(0.41 * z - 0.28 * x);
  const stackNorm =
    min(
      hypot(x - 16, z - 6) / 9.2,
      hypot(x - 44, z - 6) / 9.8,
      hypot(x - 72, z - 6) / 8.8,
      hypot(x - 44, z - 58) / 11.4,
      hypot(x - 72, z + 48) / 11.6,
    ) + sEdge;
  const stackH = lerp(1.06, -1.45, smoothstep(stackNorm, 0.72, 1.12));

  // District 3B: Eastern Headland (Pierhead landing nose, Smuggler's Tidecave horseshoe cove & Lighthouse Point bluffs)
  const noseDist = boxNorm(x, z, 102, 6, 16, 18) + edge * 0.45;
  const mainHeadDist = boxNorm(x, z, 129, -14, 33, 92) + edge;
  const westCoveArm = boxNorm(x, z, 102, 86, 8, 16) + edge * 0.65;
  const eastCoveArm = boxNorm(x, z, 150, 86, 10, 16) + edge * 0.65;
  const eastDist = min(noseDist, mainHeadDist, westCoveArm, eastCoveArm);
  const headlandRise = 1.04 + 1.56 * smoothstep(-z, 18, 56);
  let eastH = lerp(headlandRise, -1.45, smoothstep(eastDist, 0.2, 7.8));
  // Carve the southern Smuggler's Tidecave cove bay around the moored Stray Crown skiff at (124, 96)
  const caveBay = hypot((x - 124) / 13, (z - 98) / 15) + 0.05 * sin(x * 0.35 + z * 0.28);
  eastH = lerp(-1.28, eastH, smoothstep(caveBay, 0.72, 1.16));

  return max(westH, stackH, eastH);
}

function bridgeY(x: number) {
  return 0.35 + 1.85 * sin((PI * (x - 48)) / 28) ** 2;
}

function segmentInfo(x: number, z: number, x0: number, z0: number, x1: number, z1: number) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const lenSq = dx * dx + dz * dz;
  const t = lenSq > 1e-6 ? clamp(((x - x0) * dx + (z - z0) * dz) / lenSq, 0, 1) : 0;
  return { t, dist: hypot(x - x0 - dx * t, z - z0 - dz * t) };
}

function canopyFloor(x: number, z: number) {
  const rise =
    0.76 +
    0.22 * sin(0.052 * x + 0.4) * cos(0.058 * z - 0.3) +
    0.14 * sin(0.088 * z - 0.055 * x);
  const outpost = 1 - smoothstep(hypot(x + 86, z - 74), 16, 30);
  const boughs =
    smoothstep(x, -4, 20) *
    (1 - smoothstep(x, 82, 114)) *
    smoothstep(z, -44, -22) *
    (1 - smoothstep(z, 46, 74));
  const hollow = 1 - smoothstep(hypot((x - 52) / 28, (z + 52) / 26), 0.72, 1.35);
  const midPad = 1 - smoothstep(hypot(x - 26, z - 4), 6.5, 12.5);
  const eastPad = max(
    1 - smoothstep(hypot(x - 68, z - 38), 11, 19),
    1 - smoothstep(hypot(x - 80, z - 42), 5.8, 11.5),
  );
  const ringPad = 1 - smoothstep(hypot(x - 82, z + 76), 19.5, 30);
  const archPad = 1 - smoothstep(hypot(x - 98, z + 92), 8.5, 17);
  const archBridge = 1 - smoothstep(segmentInfo(x, z, 88, -82, 98, -92).dist, 3.8, 6.8);

  let y = lerp(rise, 0.64, outpost);
  y = lerp(y, 2.12 + 0.14 * sin(0.06 * x) * cos(0.07 * z), boughs);
  y = lerp(y, 1.66, hollow * 0.85);
  y = lerp(y, 2.42, midPad);
  y = lerp(y, 2.45, eastPad);

  // Soft mossy fern gullies dipped below the three suspended rope bridges
  const gully1 = 1 - smoothstep(hypot((x - 3) / 6.2, (z - 27) / 13), 0.4, 1.15);
  const gully2 = 1 - smoothstep(hypot((x - 46) / 9.2, (z - 34) / 15), 0.4, 1.15);
  const gully3 = 1 - smoothstep(hypot((x - 22.2) / 10, (z - 12.8) / 3.2), 0.4, 1.15);
  y = lerp(y, 0.78, gully1 * 0.85);
  y = lerp(y, 0.88, gully2 * 0.85);
  y = lerp(y, 1.24, gully3 * 0.8);

  // Grand root-and-timber ramp from Firefly Hollow up onto The Treetop Ring
  const ramp = segmentInfo(x, z, 59, -53, 70, -64);
  const rampMask = 1 - smoothstep(ramp.dist, 4.4, 7.8);
  const rampY = lerp(1.66, 3.25, smoothstep(ramp.t, 0, 1));
  y = lerp(y, rampY, rampMask);

  y = lerp(y, 3.25, max(ringPad, archPad, archBridge));
  return y;
}

const CANOPY_BRIDGE_SPECS = [
  { x0: -5, z0: 30, x1: 11, z1: 24, halfW: 2.85, arch: 0.34 },
  { x0: 20, z0: 17, x1: 24.5, z1: 8.5, halfW: 2.75, arch: 0.22 },
  { x0: 34, z0: 31.5, x1: 58, z1: 36.5, halfW: 2.85, arch: 0.38 },
] as const;

const canopyBridges = CANOPY_BRIDGE_SPECS.map((b) => ({
  ...b,
  y0: canopyFloor(b.x0, b.z0),
  y1: canopyFloor(b.x1, b.z1),
  len: hypot(b.x1 - b.x0, b.z1 - b.z0),
}));

function canopyBridgeHeight(x: number, z: number): number | null {
  for (const b of canopyBridges) {
    const dx = b.x1 - b.x0;
    const dz = b.z1 - b.z0;
    const proj = ((x - b.x0) * dx + (z - b.z0) * dz) / (b.len * b.len);
    if (proj < 0 || proj > 1) continue;
    const px = b.x0 + dx * proj;
    const pz = b.z0 + dz * proj;
    if (hypot(x - px, z - pz) <= b.halfW) {
      return lerp(b.y0, b.y1, proj) + b.arch * sin(PI * proj);
    }
  }
  return null;
}

function onCanopyBridge(x: number, z: number, pad = 0): boolean {
  for (const b of canopyBridges) {
    const { dist } = segmentInfo(x, z, b.x0, b.z0, b.x1, b.z1);
    if (dist <= b.halfW + pad) return true;
  }
  return false;
}

function cinderFloor(x: number, z: number) {
  const rise =
    0.85 +
    0.22 * sin(0.048 * x + 0.3) * cos(0.052 * z - 0.2) +
    0.14 * sin(0.082 * z + 0.046 * x);
  const outpost = 1 - smoothstep(hypot(x + 90, z - 74), 18, 34);
  const sunMesa = 1 - smoothstep(hypot(x + 84, z + 74), 14, 28);
  const gorgeShelf = smoothstep(x, 6, 26);
  const basaltRidge = 1 - smoothstep(hypot(x - 78, z - 54), 14, 28);
  const eastSpire = 1 - smoothstep(hypot(x - 98, z - 14), 12, 24);
  const forgeApproach = 1 - smoothstep(hypot(x - 52, z + 44), 12, 24);
  const forgePad = 1 - smoothstep(hypot(x - 84, z + 78), 20.5, 29.0);
  const archPad = 1 - smoothstep(hypot(x - 102, z + 94), 9.5, 18);
  const archBridge = 1 - smoothstep(segmentInfo(x, z, 92, -85, 102, -94).dist, 4.0, 7.2);

  let y = lerp(rise, 0.72, outpost);
  y = lerp(y, 1.95, sunMesa);
  y = lerp(y, 1.62 + 0.12 * sin(0.05 * x) * cos(0.06 * z), gorgeShelf);
  y = lerp(y, 2.32, basaltRidge);
  y = lerp(y, 2.22, eastSpire);
  y = lerp(y, 1.85, forgeApproach * 0.88);

  // Shallow glowing ember rift gully dipping cleanly beneath the Gorge Span Bridge along x ≈ 4
  const riftBridge = 1 - smoothstep(hypot((x - 4) / 6.5, (z - 26) / 14), 0.35, 1.15);
  y = lerp(y, 0.58, riftBridge * 0.85);

  // Grand Obsidian Forge Ramp ascending smoothly from (58, -52) up to The Obsidian Forge rim (72, -66)
  const ramp = segmentInfo(x, z, 58, -52, 72, -66);
  const rampMask = 1 - smoothstep(ramp.dist, 4.8, 8.2);
  const rampY = lerp(1.85, 3.45, smoothstep(ramp.t, 0, 1));
  y = lerp(y, rampY, rampMask);

  y = lerp(y, 3.45, max(forgePad * (1 - rampMask * 0.5), archPad, archBridge));
  return y;
}

const CINDER_BRIDGE_SPECS = [
  { x0: -5.5, z0: 28.375, x1: 14, z1: 23.5, halfW: 3.2, arch: 0.34 },
] as const;

const cinderBridges = CINDER_BRIDGE_SPECS.map((b) => ({
  ...b,
  y0: cinderFloor(b.x0, b.z0),
  y1: cinderFloor(b.x1, b.z1),
  len: hypot(b.x1 - b.x0, b.z1 - b.z0),
}));

function cinderBridgeHeight(x: number, z: number): number | null {
  for (const b of cinderBridges) {
    const dx = b.x1 - b.x0;
    const dz = b.z1 - b.z0;
    const proj = ((x - b.x0) * dx + (z - b.z0) * dz) / (b.len * b.len);
    if (proj < 0 || proj > 1) continue;
    const px = b.x0 + dx * proj;
    const pz = b.z0 + dz * proj;
    if (hypot(x - px, z - pz) <= b.halfW) {
      return lerp(b.y0, b.y1, proj) + b.arch * sin(PI * proj);
    }
  }
  return null;
}

function onCinderBridge(x: number, z: number, pad = 0): boolean {
  for (const b of cinderBridges) {
    const { dist } = segmentInfo(x, z, b.x0, b.z0, b.x1, b.z1);
    if (dist <= b.halfW + pad) return true;
  }
  return false;
}

function frostFloor(x: number, z: number) {
  const rise =
    0.88 +
    0.22 * sin(0.048 * x + 0.5) * cos(0.052 * z - 0.3) +
    0.14 * sin(0.08 * z - 0.045 * x);
  const outpost = 1 - smoothstep(hypot(x + 90, z - 74), 18, 34);
  const mirrorlake = 1 - smoothstep(hypot((x + 34) / 22, (z - 22) / 18), 0.42, 1.15);
  const starlightShrine = 1 - smoothstep(hypot(x + 84, z + 74), 14, 28);
  const gorgeShelf = smoothstep(x, 6, 26);
  const icicleOverlook = 1 - smoothstep(hypot(x - 78, z - 54), 14, 28);
  const eastSpire = 1 - smoothstep(hypot(x - 98, z - 14), 12, 24);
  const obsApproach = 1 - smoothstep(hypot(x - 52, z + 44), 12, 24);
  const obsPad = 1 - smoothstep(hypot(x - 84, z + 78), 20.5, 29.0);
  const archPad = 1 - smoothstep(hypot(x - 102, z + 94), 9.5, 18);
  const archBridge = 1 - smoothstep(segmentInfo(x, z, 92, -85, 102, -94).dist, 4.0, 7.2);

  let y = lerp(rise, 0.72, outpost);
  y = lerp(y, 0.58, mirrorlake * 0.78);
  y = lerp(y, 1.98, starlightShrine);
  y = lerp(y, 1.64 + 0.12 * sin(0.05 * x) * cos(0.06 * z), gorgeShelf);
  y = lerp(y, 2.36, icicleOverlook);
  y = lerp(y, 2.24, eastSpire);
  y = lerp(y, 1.86, obsApproach * 0.88);

  // Shallow frozen crevasse dipping smoothly beneath the Mirrorlake Icebridge along x ≈ 4
  const crevasse = 1 - smoothstep(hypot((x - 4) / 6.5, (z - 26) / 14), 0.35, 1.15);
  y = lerp(y, 0.56, crevasse * 0.85);

  // Grand Observatory Ramp ascending smoothly from (58, -52) up to The Aurora Observatory rim (72, -66)
  const ramp = segmentInfo(x, z, 58, -52, 72, -66);
  const rampMask = 1 - smoothstep(ramp.dist, 4.8, 8.2);
  const rampY = lerp(1.86, 3.45, smoothstep(ramp.t, 0, 1));
  y = lerp(y, rampY, rampMask);

  y = lerp(y, 3.45, max(obsPad * (1 - rampMask * 0.5), archPad, archBridge));
  return y;
}

const FROST_BRIDGE_SPECS = [
  { x0: -5.5, z0: 28.375, x1: 14, z1: 23.5, halfW: 3.2, arch: 0.34 },
] as const;

const frostBridges = FROST_BRIDGE_SPECS.map((b) => ({
  ...b,
  y0: frostFloor(b.x0, b.z0),
  y1: frostFloor(b.x1, b.z1),
  len: hypot(b.x1 - b.x0, b.z1 - b.z0),
}));

function frostBridgeHeight(x: number, z: number): number | null {
  for (const b of frostBridges) {
    const dx = b.x1 - b.x0;
    const dz = b.z1 - b.z0;
    const proj = ((x - b.x0) * dx + (z - b.z0) * dz) / (b.len * b.len);
    if (proj < 0 || proj > 1) continue;
    const px = b.x0 + dx * proj;
    const pz = b.z0 + dz * proj;
    if (hypot(x - px, z - pz) <= b.halfW) {
      return lerp(b.y0, b.y1, proj) + b.arch * sin(PI * proj);
    }
  }
  return null;
}

function onFrostBridge(x: number, z: number, pad = 0): boolean {
  for (const b of frostBridges) {
    const { dist } = segmentInfo(x, z, b.x0, b.z0, b.x1, b.z1);
    if (dist <= b.halfW + pad) return true;
  }
  return false;
}

function citadelFloor(x: number, z: number) {
  // Floating radial twilight sky-sanctuary terraces over sunken golden cloud chasms (dry marble everywhere >= 0.65m)
  const baseShelf =
    1.12 +
    0.12 * sin(0.045 * x + 0.4) * cos(0.048 * z - 0.3) +
    0.08 * sin(0.075 * z + 0.04 * x);

  // Cloudgate Landing safe settlement (x in [-24..24], z in [68..106])
  const cloudgate =
    (1 - smoothstep(abs(x), 24, 34)) *
    (1 - smoothstep(abs(z - 87), 20, 30));

  // South Cloudbridge connecting Cloudgate North Gate (0, 68) to Central Skycourt (0, 44)
  const southBridge = segmentInfo(x, z, 0, 68, 0, 44);
  const southBridgeMask = 1 - smoothstep(southBridge.dist, 5.2, 9.2);

  // Central Skycourt radial terrace & North Starwalk to Comet Seal (0, -24)
  const skycourt = 1 - smoothstep(hypot(x / 36, (z - 12) / 36), 0.72, 1.18);
  const cometPad = 1 - smoothstep(hypot(x / 20, (z + 20) / 16), 0.6, 1.15);

  // West Terrace (Sunburst Cloister) & East Terrace (Prism Observatory)
  const sunburst = 1 - smoothstep(hypot((x + 78) / 42, (z - 8) / 42), 0.76, 1.18);
  const sunSealPad = 1 - smoothstep(hypot(x + 94, z + 18), 10, 22);
  const prism = 1 - smoothstep(hypot((x - 78) / 42, (z - 8) / 42), 0.76, 1.18);
  const moonSealPad = 1 - smoothstep(hypot(x - 94, z + 18), 10, 22);

  // SW & SE Secret Cloud Overlooks (holding Starfall Lore Tablets 1 & 2 at (-92, 66) & (92, 66))
  const swOverlook = 1 - smoothstep(hypot((x + 92) / 34, (z - 72) / 30), 0.68, 1.15);
  const seOverlook = 1 - smoothstep(hypot((x - 92) / 34, (z - 72) / 30), 0.68, 1.15);

  // Sunken sky-chasm gulleys between Central Skycourt and West/East terraces (bridged cleanly at z = 16)
  const westChasm =
    (1 - smoothstep(abs(x + 36), 3.2, 9.0)) *
    (1 - smoothstep(abs(z - 8), 26, 40)) *
    smoothstep(abs(z - 16), 3.6, 8.5);
  const eastChasm =
    (1 - smoothstep(abs(x - 36), 3.2, 9.0)) *
    (1 - smoothstep(abs(z - 8), 26, 40)) *
    smoothstep(abs(z - 16), 3.6, 8.5);

  // North Cloud Chasm along z ≈ -44 separating the terraces from The Starfall Dais (bridged ONLY at x = 0!)
  const northChasm =
    (1 - smoothstep(abs(z + 44), 3.2, 10.5)) *
    smoothstep(abs(x), 5.6, 11.5);

  // Grand North Starbridge ascending smoothly from (0, -34) through gate_c1_dais (0, -48) up to The Starfall Dais (0, -56)
  const northBridge = segmentInfo(x, z, 0, -34, 0, -56);
  const northBridgeMask = 1 - smoothstep(northBridge.dist, 5.4, 9.6);

  // The Starfall Dais royal floating summit (x in [-46..46], z in [-108..-48])
  const dais =
    (1 - smoothstep(abs(x), 45, 56)) *
    (1 - smoothstep(abs(z + 80), 28, 38));

  let y = baseShelf;
  y = lerp(y, 1.25, cloudgate);
  y = lerp(y, 1.56, max(swOverlook, seOverlook));
  y = lerp(y, 1.85, skycourt);
  y = lerp(y, 1.95, max(sunburst, prism));
  y = lerp(y, 2.25, cometPad);
  y = lerp(y, 2.35, max(sunSealPad, moonSealPad));
  y = lerp(y, 0.72, max(westChasm, eastChasm, northChasm) * 0.78);
  y = lerp(y, lerp(1.25, 1.85, smoothstep(southBridge.t, 0, 1)), southBridgeMask);
  y = lerp(y, lerp(2.25, 3.55, smoothstep(northBridge.t, 0, 1)), northBridgeMask);
  y = lerp(y, 3.55, dais * (1 - northBridgeMask * 0.55));
  return y;
}

const CITADEL_BRIDGE_SPECS = [
  { x0: -46, z0: 16, x1: -22, z1: 16, halfW: 3.6, arch: 0.24 },
  { x0: 22, z0: 16, x1: 46, z1: 16, halfW: 3.6, arch: 0.24 },
] as const;

const citadelBridges = CITADEL_BRIDGE_SPECS.map((b) => ({
  ...b,
  y0: citadelFloor(b.x0, b.z0),
  y1: citadelFloor(b.x1, b.z1),
  len: hypot(b.x1 - b.x0, b.z1 - b.z0),
}));

function citadelBridgeHeight(x: number, z: number): number | null {
  for (const b of citadelBridges) {
    const dx = b.x1 - b.x0;
    const dz = b.z1 - b.z0;
    const proj = ((x - b.x0) * dx + (z - b.z0) * dz) / (b.len * b.len);
    if (proj < 0 || proj > 1) continue;
    const px = b.x0 + dx * proj;
    const pz = b.z0 + dz * proj;
    if (hypot(x - px, z - pz) <= b.halfW) {
      return lerp(b.y0, b.y1, proj) + b.arch * sin(PI * proj);
    }
  }
  return null;
}

function onCitadelBridge(x: number, z: number, pad = 0): boolean {
  for (const b of citadelBridges) {
    const { dist } = segmentInfo(x, z, b.x0, b.z0, b.x1, b.z1);
    if (dist <= b.halfW + pad) return true;
  }
  return false;
}

const plazaFloor = 0.35;
const compassPlaza = { z: -52, radius: 5.55 };
const atlasPlaza = { z: -40, radius: 5.4 };

export function terrainHeight(x: number, z: number, zoneId: PlayableZoneId = activeZone): number {
  if (zoneId === COAST) {
    if (onDeck(x, z)) return 1.12;
    if ((x - 134) ** 2 + (z + 84) ** 2 <= 20.25) return 2.68;
    return coastFloor(x, z);
  }
  if (zoneId === CANOPY) {
    const bridge = canopyBridgeHeight(x, z);
    if (bridge !== null) return bridge;
    return canopyFloor(x, z);
  }
  if (zoneId === CINDER) {
    const bridge = cinderBridgeHeight(x, z);
    if (bridge !== null) return bridge;
    return cinderFloor(x, z);
  }
  if (zoneId === FROST) {
    const bridge = frostBridgeHeight(x, z);
    if (bridge !== null) return bridge;
    return frostFloor(x, z);
  }
  if (zoneId === CITADEL) {
    const bridge = citadelBridgeHeight(x, z);
    if (bridge !== null) return bridge;
    return citadelFloor(x, z);
  }
  if (abs(x) < compassPlaza.radius && z < -34 && z > -58) {
    const plaza = z < -46 ? compassPlaza : atlasPlaza;
    const r = hypot(x, z - plaza.z);
    if (r <= plaza.radius) {
      // Follow the 0.52-unit curb slope and the shallow relief of the central jewel.
      const rise = 0.14 * min(1, (plaza.radius - r) / 0.52);
      const boss = plaza === compassPlaza ? 0.05 * max(0, 1 - r / 0.84) : 0.025 * max(0, 1 - r / 0.435);
      return plazaFloor + rise + boss;
    }
  }
  if (z < -64 && (x - 172) ** 2 + (z + 70) ** 2 < 20) return 3.48;
  if (x >= 48 && x <= 76 && abs(z - 142) <= 3.5) return bridgeY(x);
  if (abs(x - 172) <= 2.8 && z >= -64 && z <= -60) {
    return 2.45 + 0.95 * stoneLift[z < -62 ? 1 : 0];
  }
  return valleyFloor(x, z);
}

export function terrainSlope(x: number, z: number, zoneId: PlayableZoneId = activeZone): number {
  const h = terrainHeight;
  return (
    hypot(h(x + 0.2, z, zoneId) - h(x - 0.2, z, zoneId), h(x, z + 0.2, zoneId) - h(x, z - 0.2, zoneId)) / 0.4
  );
}

type Point = [number, number];
const trails: Point[][] = [
  // Main Frontier Road: Beacon Town -> Birchlight Meadow -> Scout Milo -> Pebblebrook Bridge -> Old Windmill Hill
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
  // Western Birchlight & Pebble Pond Scenic Loop (Fallen Log -> Birch Hollow -> Forager Nia -> Campfire)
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
  // Southern Pebblebrook River Path to Brook Bend
  [
    [22, 128],
    [26, 168],
    [26, 212],
  ],
  // Sunstone Ridge Climb: Bridge East -> Hiker Tessa -> Sunstone Campfire -> Ranger Cole -> Moss Courtyard -> Way Arch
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
  // Windmill Spur connecting Old Miller Hale & Windmill Lookout to Sunstone Ridge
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
const canopyTrails: Point[][] = [
  // Main Whispering Canopy Trail: Way Arch -> Fernhollow -> Mossroot -> Bridges -> Lantern Boughs -> Firefly Hollow -> Treetop Ring -> Cindersteppe Way Arch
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
  // Western Deep Hollows Loop
  [
    [-36, 48],
    [-48, 30],
    [-58, 6],
    [-64, -2],
    [-40, 6],
    [-10, 32],
  ],
  // Eastbough Skybridge Spur
  [
    [18, 22],
    [28, 30],
    [34, 31.5],
    [58, 36.5],
    [68, 38],
    [80, 42],
  ],
  // Fernhollow Root Cache Spur
  [
    [-82, 70],
    [-94, 58],
    [-104, 52],
  ],
  // South Mossroot Glade Spur
  [
    [-46, 62],
    [-30, 74],
    [-18, 86],
  ],
];
const cinderTrails: Point[][] = [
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
  [
    [24, 24],
    [26, 6],
    [42, 6],
  ],
];

function pathDistance(x: number, z: number, paths: Point[][]) {
  let best = 100;
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        dx = path[i][0] - a,
        dz = path[i][1] - b;
      const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1);
      best = min(best, (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2);
    }
  return Math.sqrt(best);
}
function trailDistance(x: number, z: number) {
  return pathDistance(x, z, trails);
}
function canopyTrailDistance(x: number, z: number) {
  return pathDistance(x, z, canopyTrails);
}
function cinderTrailDistance(x: number, z: number) {
  return pathDistance(x, z, cinderTrails);
}
const frostTrails: Point[][] = [
  // Main Alpine Route: Cindersteppe Way Arch -> Glacier Watch Outpost -> Bjorn -> Halvor -> Mirrorlake Icebridge -> Crystal Gorge Camp -> Ice Camp -> Glacier Pass Gate -> Rival -> Observatory Approach -> Aurora Observatory -> Skybound Way Arch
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
  // West Mirrorlake Pass Loop to Ingrid & NW Starlight Shrine
  [
    [-64, 62],
    [-68, 32],
    [-68, 12],
    [-66, -24],
    [-76, -50],
    [-84, -74],
  ],
  // SE Icicle Overlook Trail from Crystal Gorge Camp to Nils & Glacier Key
  [
    [24, 24],
    [44, 34],
    [68, 46],
    [82, 58],
  ],
  // East Glacier Spire Spur
  [
    [44, 34],
    [68, 22],
    [96, 12],
  ],
];
function frostTrailDistance(x: number, z: number) {
  return pathDistance(x, z, frostTrails);
}
const citadelTrails: Point[][] = [
  // Main Central Spine: Cloudgate Return Arch -> Cloudgate Plaza -> North Gate -> Central Skycourt -> Star Knight Callum -> Comet Seal -> Grand North Starbridge (gate_c1_dais) -> Starfall Dais -> Captain Rook
  [
    [0, 102],
    [0, 88],
    [0, 76],
    [0, 68],
    [0, 44],
    [0, 16],
    [0, -14],
    [0, -24],
    [0, -48],
    [0, -64],
    [0, -82],
  ],
  // West Terrace Loop: Central Skycourt -> West Skybridge -> Sunburst Cloister -> Sun Seal Sanctuary
  [
    [0, 16],
    [-22, 16],
    [-44, 16],
    [-68, 22],
    [-56, 30],
    [-68, 22],
    [-82, 8],
    [-88, -6],
    [-92, -14],
    [-94, -18],
  ],
  // East Terrace Loop: Central Skycourt -> East Skybridge -> Rival Ambush -> Prism Observatory -> Moon Seal Sanctuary
  [
    [0, 16],
    [22, 16],
    [44, 16],
    [52, 12],
    [68, 22],
    [56, 30],
    [68, 22],
    [84, 6],
    [92, -14],
    [94, -18],
  ],
  // SW Secret Cloud Overlook Trail (Cloudgate Outer -> SW Secret Ledge -> Sunburst South Terrace)
  [
    [0, 56],
    [-34, 62],
    [-66, 64],
    [-92, 66],
    [-80, 48],
    [-66, 38],
    [-68, 22],
  ],
  // SE Secret Cloud Overlook Trail (Cloudgate Outer -> SE Secret Ledge -> Prism South Terrace)
  [
    [0, 56],
    [34, 62],
    [66, 64],
    [92, 66],
    [80, 48],
    [66, 38],
    [68, 22],
  ],
  // Central Skycourt East/West Overlooks (Lore Tablet 3 & Sky Shard 3)
  [
    [-24, -12],
    [0, -14],
    [24, -12],
  ],
  // Starfall Dais Approach Campfire Spur
  [
    [0, -58],
    [-14, -58],
  ],
];
function citadelTrailDistance(x: number, z: number) {
  return pathDistance(x, z, citadelTrails);
}

function randomStream(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Shared by both pods. Only transforms, geometry and animation callbacks belong to a zone.
function createArt() {
  const time = { value: 0 };
  const wind = { value: 0 };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const zenith = { value: new THREE.Color() },
    haze = { value: new THREE.Color() },
    cloudTint = { value: new THREE.Color(0xfff3dd) };
  const dusk = { value: 0 };
  const starAlpha = { value: 0 };
  const sunDir = { value: new THREE.Vector3(-0.62, 0.72, 0.34).normalize() };
  const moonDir = { value: new THREE.Vector3(0.62, -0.72, 0.34).normalize() };
  const actors = Array.from({ length: 8 }, () => new THREE.Vector3());
  const blast = new THREE.Vector4();
  const blastTime = { value: -10 };
  const ripples = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -10, 0));
  const reflection = new THREE.WebGLRenderTarget(384, 256);
  const reflectVP = new THREE.Matrix4();
  const reflectionWeight = { value: 0 };
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { time, zenith, haze, cloudTint, dusk, starAlpha, sunDir, moonDir },
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 zenith,haze,cloudTint,sunDir,moonDir;
      uniform float time,dusk,starAlpha;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(39.34,87.13)))*4318.4); }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(ray);
        float h=max(1e-5,d.y);
        vec3 sky=mix(haze,zenith,smoothstep(0.,.83,pow(h,.65)));
        vec2 p=d.xz*3./(.12+h)+time*.014;
        float n=noise(p)+.36*noise(p*2.5)+.15*noise(p*6.);
        vec3 clouds=mix(mix(zenith,haze,.68),cloudTint,smoothstep(.76,1.13,n));
        sky=mix(sky,clouds,smoothstep(.73,.82,n)*smoothstep(.01,.18,h));
        float sunVis=smoothstep(-.14,.10,sunDir.y);
        float sunDot=max(1e-5,dot(d,normalize(sunDir)));
        vec3 sunCol=mix(vec3(1.,.90,.66),vec3(1.,.58,.28),dusk);
        sky+=sunVis*sunCol*(.46*pow(sunDot,14.)+2.1*smoothstep(.9972,.9988,sunDot));
        float moonVis=smoothstep(-.12,.14,moonDir.y);
        float moonDot=max(1e-5,dot(d,normalize(moonDir)));
        sky+=moonVis*vec3(.86,.92,1.)*(.22*pow(moonDot,18.)+1.65*smoothstep(.9982,.9992,moonDot));
        if(starAlpha>0.01){
          float starAz=(abs(d.x)+abs(d.z)>1e-5)?atan(d.x,d.z):0.;
          vec2 su=vec2(starAz*95.,asin(clamp(d.y,-1.,1.))*95.);
          vec2 si=floor(su), sf=fract(su)-.5;
          float sh=hash(si);
          vec2 j=vec2(hash(si+11.7)-.5,hash(si+27.3)-.5)*.45;
          float dotStar=smoothstep(.16,.02,length(sf-j));
          float twinkle=0.62+0.38*sin(time*2.8+sh*90.);
          sky+=starAlpha*twinkle*step(.975,sh)*dotStar*smoothstep(.08,.42,h)*vec3(.92,.96,1.);
        }
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time,
      flowTime: wind,
      valley: { value: false },
      haze,
      dusk,
      ripples: { value: ripples },
      reflectVP: { value: reflectVP },
      reflectionWeight,
      reflection: { value: reflection.texture },
    },
    vertexShader: `
      uniform float time;
      attribute float depth;
      varying float shore;
      varying vec3 world;
      void main(){
        shore=depth;
        world=(modelMatrix*vec4(position,1.)).xyz;
        world.y+=.035*sin(world.x*1.8+time)*cos(world.z*2.4-time)*smoothstep(.05,.8,depth);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      uniform vec3 haze;
      uniform float time,dusk,reflectionWeight;
      uniform float flowTime;
      uniform bool valley;
      uniform vec4 ripples[8];
      uniform mat4 reflectVP;
      uniform sampler2D reflection;
      varying float shore;
      varying vec3 world;
      void main(){
        vec2 p=world.xz;
        float a=sin(p.x*2.5+p.y*.9+time*1.7);
        float b=sin(p.y*4.-time+a*1.6);
        float wave=a*.3+b*.4+.3*sin(p.y*9.+time+sin(p.x*5.));
        float foam=1.-smoothstep(.02,.085,abs(shore-.14-.068*wave));
        foam+=.5*(1.-smoothstep(.01,.04,abs(shore-.31+.073*b)));
        for(int i=0;i<8;i++){
          vec4 r=ripples[i];
          float age=time-r.z;
          if(age>=0. && age<1.6){
            float d=length(p-r.xy)-age*1.9;
            foam+=r.w*(1.-smoothstep(.01,.1,abs(d)))*(1.-age/1.6);
          }
        }
        vec3 c=mix(vec3(.06,.72,.61),vec3(.008,.16,.33),smoothstep(.04,.91,shore+.09*wave));
        if(valley && abs(p.x-62.)<16.){
          float crossStream=p.x-62.-5.2*sin((p.y-142.)*.09);
          float downstream=p.y-2.2*flowTime;
          float thread=sin(6.*crossStream+.8*sin(1.7*downstream+crossStream));
          float glint=smoothstep(.91,1.,thread)*smoothstep(.45,1.,sin(2.4*downstream+crossStream*3.));
          c=mix(c,vec3(.009,.135,.24),smoothstep(.12,.48,shore)*.83);
          c+=vec3(.42,.88,.93)*glint*smoothstep(.1,.35,shore);
        }
        vec3 toCam=cameraPosition-world;
        float skim=1.-clamp(toCam.y/max(length(toCam),1e-4),0.,1.);
        c=mix(c,haze,skim*skim*.32);
        float flash=smoothstep(.80,.94,wave)*smoothstep(-.3,.65,sin(p.x*1.9+p.y+time));
        c+=vec3(1.7,1.48,.82)*flash;
        c*=1.+wave*.12-dusk*.49;
        if(reflectionWeight>0. && distance(p,vec2(-56.,36.))<22.){
          vec4 clip=reflectVP*vec4(world,1.);
          vec2 uv=clip.xy/clip.w*.5+.5+vec2(a,b)*.009;
          c=mix(c,texture2D(reflection,uv).rgb,reflectionWeight*.38);
        }
        c+=vec3(.72,1.,.99)*foam+vec3(1.1,1.2,1.)*smoothstep(.89,.98,wave);
        c=mix(c,haze,smoothstep(75.,280.,distance(cameraPosition,world)));
        gl_FragColor=vec4(c,clamp(.76+shore*.28+foam,.65,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const grass = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true });
  grass.customProgramCacheKey = () => "wildreachGrass";
  grass.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { time, wind, actors: { value: actors }, blast: { value: blast }, blastTime });
    shader.vertexShader =
      `
      uniform vec3 actors[8];
      uniform vec4 blast;
      uniform float time,blastTime,wind;
    ` +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      vec4 mvPosition = instanceMatrix * vec4(transformed,1.);
      vec2 p=instanceMatrix[3].xz;
      float gust=sin(.44*p.x+.29*p.y+wind*1.8)+.35*sin(p.y*1.5-wind*3.);
      gust*=.77+.48*sin(dot(p,vec2(.21,.13))-wind*.34);
      vec2 bend=vec2(.11,.06)*gust;
      for(int i=0;i<8;i++){
        vec2 d=p-actors[i].xy;
        float len=length(d);
        bend+=d/max(.05,len)*max(0.,actors[i].z-len)*.45;
      }
      float age=time-blastTime;
      if(age<1.3){
        vec2 d=p-blast.xy;
        float r=length(d);
        float force=(1.-smoothstep(0.,1.4,abs(r-age*blast.z)))*(1.-smoothstep(.6,1.3,age));
        bend+=d/max(.05,r)*force*blast.w;
      }
      mvPosition.xz+=bend*position.y*2.;
      mvPosition.y-=min(.76,length(bend))*position.y;
      mvPosition.y-=smoothstep(32.,52.,distance(cameraPosition.xz,p))*position.y*1.5;
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;
    `,
      );
  };
  const glow = createSoftGlowTexture(),
    spark = createStarSparkTexture();
  const sprites = new Map<string, THREE.SpriteMaterial>();
  function halo(color: number, star: boolean) {
    const key = color + "/" + star;
    if (!sprites.has(key))
      sprites.set(
        key,
        new THREE.SpriteMaterial({
          color,
          map: star ? spark : glow,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: star ? 0.95 : 0.56,
        }),
      );
    return sprites.get(key)!;
  }
  function setNightGlow(glowLevel: number) {
    const softOp = lerp(0.42, 0.98, clamp(glowLevel, 0, 1));
    const starOp = lerp(0.86, 1.0, clamp(glowLevel, 0, 1));
    for (const [key, mat] of sprites) {
      mat.opacity = key.endsWith("/true") ? starOp : softOp;
    }
  }
  const micro = createGroundMicroDetailTexture();
  const ground = new THREE.MeshLambertMaterial({ vertexColors: true, map: micro });
  ground.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader = "uniform float wind;\n" + shader.vertexShader.replace(
      "#include <color_vertex>", `
      #include <color_vertex>
      vec2 p = position.xz;
      float fold = sin(dot(p,vec2(.21,.13)) - wind*.34) + .62*cos(dot(p,vec2(.08,-.22)) - wind*.21);
      float shade = smoothstep(-.54,1.13,fold);
      vColor.rgb *= mix(vec3(.58,.76,.91),vec3(1.12,1.045,.95),shade);
      `);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      vec3 brush=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=.21+dot(brush,vec3(.68,.8,.16));
    `,
    );
  };
  ground.customProgramCacheKey = () => "wildreachSoil";
  const painted = (maps: { map: THREE.Texture; bumpMap: THREE.Texture }) =>
    new THREE.MeshStandardMaterial({ ...maps, roughness: 0.86, bumpScale: 0.035 });
  const board = document.createElement("canvas");
  board.width = 512;
  board.height = 144;
  const ink = board.getContext("2d")!;
  ink.fillStyle = "#17736c";
  ink.fillRect(0, 0, 512, 144);
  ink.fillStyle = "#ffecae";
  ink.font = "bold 76px serif";
  ink.textAlign = "center";
  ink.fillText("Harbor Pier", 256, 96);
  const lettering = new THREE.CanvasTexture(board);
  lettering.colorSpace = THREE.SRGBColorSpace;
  return {
    sign: new THREE.MeshLambertMaterial({ map: lettering }),
    sky,
    time,
    wind, reduced,
    zenith,
    haze,
    cloudTint,
    dusk,
    starAlpha,
    sunDir,
    moonDir,
    setNightGlow,
    water,
    grass,
    actors,
    blast,
    blastTime,
    ripples,
    reflection,
    reflectVP,
    reflectionWeight,
    halo,
    ground,
    veil: wayArchMaterial("veil", wind),
    amber: wayArchMaterial("amber", wind),
    silver: wayArchMaterial("silver", wind),
    portal: wayArchMaterial("portal", wind),
    stone: painted(createPainterlyStoneTexture()),
    wood: painted(createPainterlyBarkTexture()),
    leaf: painted(createPainterlyFoliageTexture()),
    paint: new THREE.MeshLambertMaterial(),
    lit: new THREE.MeshLambertMaterial({ emissive: 0xffcc77, emissiveIntensity: 0.65 }),
    jewel: new THREE.MeshBasicMaterial({ toneMapped: false }),
    beam: new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
    }),
    shadow: new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    stamp: new THREE.MeshBasicMaterial({
      map: glow,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
  };
}
type Art = ReturnType<typeof createArt>;

function landscape(zoneId: PlayableZoneId, art: Art, parent: THREE.Group) {
  const coast = zoneId === COAST;
  const canopy = zoneId === CANOPY;
  const cinder = zoneId === CINDER;
  const frost = zoneId === FROST;
  const citadel = zoneId === CITADEL;
  const floor = coast
    ? coastFloor
    : canopy
      ? canopyFloor
      : cinder
        ? cinderFloor
        : frost
          ? frostFloor
          : citadel
            ? citadelFloor
            : valleyFloor;
  const cx = coast ? 5 : canopy || cinder || frost || citadel ? 0 : 35;
  const cz = coast ? 5 : canopy || cinder || frost || citadel ? 0 : 105;
  const land = coast
    ? new THREE.PlaneGeometry(380, 300, 190, 150).rotateX(-PI / 2).translate(cx, 0, cz)
    : canopy
      ? new THREE.PlaneGeometry(290, 270, 145, 135).rotateX(-PI / 2)
      : cinder || frost || citadel
        ? new THREE.PlaneGeometry(300, 280, 150, 140).rotateX(-PI / 2)
        : new THREE.PlaneGeometry(480, 450, 240, 225).rotateX(-PI / 2).translate(cx, 0, cz);
  const pos = land.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const depths = new Float32Array(pos.count);
  const color = new THREE.Color(),
    sand = new THREE.Color(coast ? 0xc29866 : 0xffd08a),
    wetSand = new THREE.Color(0x967048),
    path = new THREE.Color(
      canopy ? 0x916742 : cinder ? 0xf0c282 : frost ? 0x5d5654 : citadel ? 0x53627a : coast ? 0xb58a58 : 0xdfaa67,
    );
  const green = new THREE.Color(
      coast
        ? 0x6cb46a
        : canopy
          ? 0x4f9749
          : cinder
            ? 0xd97d46
            : frost
              ? 0x8ea8c2
              : citadel
                ? 0x8290a6
                : 0xa7d548,
    ),
    bluegrass = new THREE.Color(
      coast
        ? 0x2c7870
        : canopy
          ? 0x206141
          : cinder
            ? 0xb45735
            : frost
              ? 0x577290
              : citadel
                ? 0x62708a
                : 0x288562,
    ),
    wheat = new THREE.Color(0xfac555), mossBed = new THREE.Color(0x3c9869);
  const chalk = new THREE.Color(coast ? 0xb2a58c : 0xcabfa8),
    cliff = new THREE.Color(0xcf7949);
  const duff = new THREE.Color(0x6d472e),
    twilightMoss = new THREE.Color(0x28786d),
    boughGold = new THREE.Color(0x679e4a);
  const sandstone = new THREE.Color(0xe6a564),
    amberDust = new THREE.Color(0xeba63e),
    basalt = new THREE.Color(0x4b3b40),
    emberCrack = new THREE.Color(0xf26c24);
  const glacierIce = new THREE.Color(0x3a87b3),
    alpineSlate = new THREE.Color(0x364a63),
    auroraSnow = new THREE.Color(0x4ea39b),
    crevasseCyan = new THREE.Color(0x2d8ec4);
  const citadelShadow = new THREE.Color(0x3a4864),
    citadelGold = new THREE.Color(0xc69d4b),
    citadelAstral = new THREE.Color(0x56598c);
  const rng = randomStream(831);
  const sea = canopy || cinder || frost || citadel ? null : land.clone();
  art.water.uniforms.valley.value = zoneId === VALLEY;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = floor(x, z);
    const mottling =
      0.5 +
      0.21 * sin(x * 0.19 + z * 0.11) +
      0.16 * cos(z * 0.34 - x * 0.17) +
      0.12 * sin(x * 0.85 + z * 0.45);
    color.copy(bluegrass).lerp(green, mottling);
    if (coast) {
      if (x < -86 && z > -32 && z < 42) {
        // Saltpray Post harbor plaza turf & sandy cobblestone lane
        color.lerp(sand, 0.42 + 0.16 * mottling);
        if (abs(z - 6) < 6.5 && x > -148) color.lerp(path, 0.55);
      } else if (x < -4) {
        // Shellwind Beach & Coastal Dunes: warm anti-glare honey-tan sand with damp shoreline & sculpted dune tone
        const sandMask = 1 - smoothstep(y + 0.16 * mottling, 1.05, 1.56);
        const shoreDamp = (1 - smoothstep(y, 0.08, 0.58)) * 0.55 + (1 - mottling) * 0.24;
        color.lerp(sand, sandMask);
        color.lerp(wetSand, sandMask * clamp(shoreDamp, 0, 0.65));
      } else {
        // Sea Stacks & Eastern Headland chalk cliffs rising to coastal grass
        color.lerp(chalk, 1 - smoothstep(y, 0.25, 1.28));
      }
      if (sea && (abs(x - cx) >= 189.9 || abs(z - cz) >= 149.9)) {
        sea.attributes.position.setXYZ(i, cx + (x - cx) * 3, 0, cz + (z - cz) * 3);
      }
    } else if (cinder) {
      const mesaStrata = smoothstep(y, 1.35, 2.35);
      const amberGlow = max(
        1 - smoothstep(hypot((x + 84) / 24, (z + 74) / 24), 0.35, 1.25),
        (1 - smoothstep(hypot((x - 42) / 36, (z + 6) / 28), 0.35, 1.2)) * 0.72,
      );
      const basaltMask = max(
        1 - smoothstep(hypot((x - 84) / 30, (z + 78) / 30), 0.45, 1.25),
        (1 - smoothstep(hypot((x - 78) / 30, (z - 54) / 26), 0.4, 1.2)) * 0.78,
      );
      const riftMask = (1 - smoothstep(abs(x - 4), 0.8, 3.8)) * smoothstep(abs(z - 26), 2.5, 6.5);
      color.lerp(sandstone, mesaStrata * (0.42 + 0.35 * mottling));
      color.lerp(amberDust, amberGlow * (0.38 + 0.3 * mottling));
      color.lerp(basalt, basaltMask * (0.68 + 0.22 * (1 - mottling)));
      color.lerp(emberCrack, riftMask * (0.55 + 0.35 * mottling));
      color.lerp(path, 1 - smoothstep(cinderTrailDistance(x, z) + 0.48 * mottling, 1.9, 3.8));
    } else if (frost) {
      const mirrorIce = 1 - smoothstep(hypot((x + 34) / 22, (z - 22) / 18), 0.38, 1.1);
      const ridgeSlate = smoothstep(y, 1.65, 2.55);
      const auroraSheen = max(
        1 - smoothstep(hypot((x - 84) / 34, (z + 78) / 34), 0.35, 1.2),
        (1 - smoothstep(hypot((x + 84) / 24, (z + 74) / 24), 0.35, 1.2)) * 0.72,
      );
      const crevasseMask = (1 - smoothstep(abs(x - 4), 0.8, 3.8)) * smoothstep(abs(z - 26), 2.5, 6.5);
      color.lerp(glacierIce, mirrorIce * (0.62 + 0.25 * mottling));
      color.lerp(alpineSlate, ridgeSlate * (0.34 + 0.24 * (1 - mottling)));
      color.lerp(auroraSnow, auroraSheen * (0.34 + 0.28 * mottling));
      color.lerp(crevasseCyan, crevasseMask * (0.55 + 0.35 * mottling));
      color.lerp(path, 1 - smoothstep(frostTrailDistance(x, z) + 0.48 * mottling, 1.9, 3.8));
    } else if (citadel) {
      // Anti-glare twilight-gold marble & slate sky-sanctuary (sunlit ~0x8290a6, flagstone trails ~0x53627a, shadowed ledges ~0x3a4864, burnished gold inlays ~0xc69d4b)
      const ledgeDrop = 1 - smoothstep(y, 0.92, 1.48);
      const daisGold =
        (1 - smoothstep(hypot(x / 34, (z + 82) / 26), 0.3, 1.15)) * 0.42;
      const sunSanctuaryGold =
        (1 - smoothstep(hypot(x + 94, z + 18), 5.5, 19.0)) * 0.46;
      const moonSanctuaryIndigo =
        (1 - smoothstep(hypot(x - 94, z + 18), 5.5, 22.0)) * 0.48;
      const skycourtInlay =
        (1 - smoothstep(hypot(x / 22, (z - 14) / 22), 0.35, 1.1)) * 0.32;
      const cometIndigo =
        (1 - smoothstep(hypot(x, z + 24), 5.0, 18.0)) * 0.42;
      color.lerp(citadelShadow, ledgeDrop * (0.65 + 0.25 * (1 - mottling)));
      color.lerp(citadelAstral, max(moonSanctuaryIndigo, cometIndigo) * (0.62 + 0.24 * mottling));
      color.lerp(citadelGold, max(daisGold, sunSanctuaryGold, skycourtInlay) * (0.48 + 0.32 * mottling));
      color.lerp(path, 1 - smoothstep(citadelTrailDistance(x, z) + 0.42 * mottling, 2.1, 4.1));
    } else if (canopy) {
      const hollowGlow = 1 - smoothstep(hypot((x - 62) / 48, (z + 62) / 46), 0.55, 1.3);
      const boughLift = smoothstep(y, 1.6, 2.6);
      color.lerp(duff, (1 - mottling) * 0.36);
      color.lerp(boughGold, boughLift * 0.38);
      color.lerp(twilightMoss, hollowGlow * (0.35 + 0.35 * mottling));
      color.lerp(path, 1 - smoothstep(canopyTrailDistance(x, z) + 0.48 * mottling, 1.9, 3.6));
    } else {
      const ridge = smoothstep(x, 100, 134) * (1 - smoothstep(x, 194, 218)) * smoothstep(-z, -65, 18);
      const mill = 1 - smoothstep(hypot(x - 168, z - 96), 15, 54);
      color.lerp(wheat, mill * (.26 + .52 * mottling));
      color.lerp(cliff, ridge * (0.55 + 0.42 * mottling));
      color.lerp(path, 1 - smoothstep(trailDistance(x, z) + 0.57 * mottling, 1.8, 3.4));
      color.lerp(sand, 1 - smoothstep(pond(x, z), 1.04, 1.43));
      color.lerp(mossBed, 1 - smoothstep(bank(x, z), 1.04, 1.43));
      if (x >= 146 && x <= 198 && z >= -86 && z <= -36) color.lerp(chalk, 0.5).lerp(mossBed, .72 * mottling);
    }
    color.multiplyScalar(0.88 + rng() * 0.2).toArray(colors, i * 3);
    pos.setY(i, y);
    land.attributes.uv.setXY(i, x / 4, z / 4);
    depths[i] = -y;
  }
  land.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  land.computeVertexNormals();
  const ground = new THREE.Mesh(land, art.ground);
  ground.receiveShadow = true;
  let water: THREE.Mesh;
  if (sea) {
    // Remove dry triangles before drawing the transparent surface, especially inland.
    const indices = sea.index!.array,
      wet: number[] = [];
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2];
      if (max(depths[a], depths[b], depths[c]) >= 0) wet.push(a, b, c);
    }
    sea.setIndex(wet);
    sea.setAttribute("depth", new THREE.BufferAttribute(depths, 1));
    water = new THREE.Mesh(sea, art.water);
    parent.add(ground, water);
  } else {
    // Whispering Canopy has a soft twilight mist perimeter instead of an ocean border.
    water = new THREE.Mesh(new THREE.BufferGeometry(), art.water);
    water.visible = false;
    parent.add(ground);
  }
  if (zoneId === VALLEY) {
    addRidges(parent, art, cx, cz, 238, 223);
    const channel = new THREE.PlaneGeometry(32, 4, 32, 4).rotateX(-PI / 2);
    channel.setAttribute(
      "depth",
      new THREE.BufferAttribute(new Float32Array(channel.attributes.position.count).fill(0.48), 1),
    );
    const moat = new THREE.Mesh(channel, art.water);
    moat.position.set(172, 3.02, -62);
    parent.add(moat);
  } else if (canopy) {
    addCanopyPerimeter(parent, art);
  } else if (cinder) {
    addCinderPerimeter(parent, art);
  } else if (frost) {
    addFrostPerimeter(parent, art);
  } else if (citadel) {
    addCitadelPerimeter(parent, art);
  }
  return { water, ground };
}

// Floating distant twilight-gold sky-spire silhouettes surrounding Starfall Citadel (zero ocean border).
function addCitadelPerimeter(parent: THREE.Group, _art: Art) {
  const rng = randomStream(919);
  const islandGroup = new THREE.Group();
  islandGroup.name = "Starfall Distant Sky Spires";
  const stoneGeo = new THREE.ConeGeometry(1, 1, 7);
  const spireMat = new THREE.MeshLambertMaterial({ color: 0x4b5575 });
  const capMat = new THREE.MeshLambertMaterial({ color: 0x8290a6 });
  for (let i = 0; i < 28; i++) {
    const a = (i * TAU) / 28 + (rng() - 0.5) * 0.12;
    const dist = 166 + rng() * 58;
    const ix = cos(a) * dist;
    const iz = sin(a) * dist;
    const w = 9 + rng() * 14;
    const h = 14 + rng() * 22;
    const rock = new THREE.Mesh(stoneGeo, spireMat);
    rock.position.set(ix, -2.5 - h * 0.22, iz);
    rock.rotation.set(PI, rng() * TAU, 0);
    rock.scale.set(w, h, w * 0.86);
    const cap = new THREE.Mesh(stoneGeo, capMat);
    cap.position.set(ix, -2.5 + h * 0.34, iz);
    cap.rotation.set(0, rng() * TAU, 0);
    cap.scale.set(w * 0.92, h * 0.22, w * 0.78);
    islandGroup.add(rock, cap);
  }
  parent.add(islandGroup);
}

// Towering snow-capped alpine granite peaks + cool aurora-cyan mist Veil ringing Frostspire Peaks (no ocean border).
function addFrostPerimeter(parent: THREE.Group, art: Art) {
  const n = 160,
    rng = randomStream(739);
  const ridge = new THREE.PlaneGeometry(1, 1, n, 8);
  const pos = ridge.attributes.position,
    colors = new Float32Array(pos.count * 3);
  const base = [0x263954, 0x1a2a42],
    peak = [0x82a0bf, 0x9cb8d4];
  const halfW = 142,
    halfD = 132;
  for (let i = 0; i <= n; i++) {
    const a = (i * TAU) / n,
      dx = sin(a),
      dz = cos(a);
    const edge = 1 / max(abs(dx) / halfW, abs(dz) / halfD);
    for (let j = 0; j <= 8; j++) {
      const k = i + (n + 1) * j,
        layer = min(1, Math.floor(j / 4));
      const f = j % 4,
        noise = i === 0 || i === n ? 0.5 : rng();
      // Sharp jagged alpine spire silhouette
      const spireWave = abs(sin(a * 13 + layer * 0.7)) * 0.85 + 0.45 * abs(cos(a * 25 - layer));
      const r = edge + j * 10.5 + noise * 2.4;
      const h = (17 + layer * 18) * (0.72 + 0.45 * spireWave + 0.16 * noise);
      pos.setXYZ(k, dx * r, f === 0 ? -2 : h * [0, 0.56, 1, 0.62][f], dz * r);
      new THREE.Color(base[layer])
        .lerp(new THREE.Color(peak[layer]), f === 2 ? 0.78 + noise * 0.22 : f === 1 ? 0.32 : noise * 0.2)
        .toArray(colors, k * 3);
      ridge.attributes.uv.setXY(k, i / 6, j / 2);
    }
  }
  ridge.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  ridge.computeVertexNormals();
  parent.add(new THREE.Mesh(ridge, art.ground));

  // Cool translucent alpine glacier mist Veil hugging the outer snow peaks (single draw call)
  const veilGeo = new THREE.CylinderGeometry(174, 180, 26, 48, 1, true);
  const veilPos = veilGeo.attributes.position;
  const veilCol = new Float32Array(veilPos.count * 4);
  for (let i = 0; i < veilPos.count; i++) {
    const vx = veilPos.getX(i),
      vy = veilPos.getY(i),
      vz = veilPos.getZ(i);
    const scale = 1 / max(abs(vx) / 144, abs(vz) / 134);
    veilPos.setXYZ(i, vx * scale, vy + 10, vz * scale);
    const topFade = vy > 0 ? 0.0 : 0.22;
    veilCol[i * 4] = 0.18;
    veilCol[i * 4 + 1] = 0.30;
    veilCol[i * 4 + 2] = 0.46;
    veilCol[i * 4 + 3] = topFade;
  }
  veilGeo.setAttribute("color", new THREE.BufferAttribute(veilCol, 4));
  const veilMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
  });
  veilGeo.addEventListener("dispose", () => veilMat.dispose());
  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  veilMesh.name = "Frostspire Alpine Mist Veil";
  parent.add(veilMesh);
}

// Layered terracotta mesa canyon walls + warm sunset-ochre haze Veil ringing Cindersteppe Basin (no ocean border).
function addCinderPerimeter(parent: THREE.Group, art: Art) {
  const n = 160,
    rng = randomStream(613);
  const ridge = new THREE.PlaneGeometry(1, 1, n, 8);
  const pos = ridge.attributes.position,
    colors = new Float32Array(pos.count * 3);
  const base = [0x8c3f28, 0x6f3224],
    peak = [0xe69754, 0xf2b56b];
  const halfW = 142,
    halfD = 132;
  for (let i = 0; i <= n; i++) {
    const a = (i * TAU) / n,
      dx = sin(a),
      dz = cos(a);
    const edge = 1 / max(abs(dx) / halfW, abs(dz) / halfD);
    for (let j = 0; j <= 8; j++) {
      const k = i + (n + 1) * j,
        layer = min(1, Math.floor(j / 4));
      const f = j % 4,
        noise = i === 0 || i === n ? 0.5 : rng();
      // Stepped flat-topped mesa silhouette
      const rawWave = sin(a * 11 + layer) + 0.48 * cos(a * 23 + layer);
      const mesaWave = clamp(rawWave * 1.4, -0.65, 0.85);
      const r = edge + j * 10.5 + noise * 2.4;
      const h = (15 + layer * 15) * (1 + 0.28 * mesaWave + 0.16 * noise);
      pos.setXYZ(k, dx * r, f === 0 ? -2 : h * [0, 0.68, 1, 0.72][f], dz * r);
      new THREE.Color(base[layer])
        .lerp(new THREE.Color(peak[layer]), f === 2 ? 0.52 + noise * 0.42 : f === 1 ? 0.3 : noise * 0.25)
        .toArray(colors, k * 3);
      ridge.attributes.uv.setXY(k, i / 6, j / 2);
    }
  }
  ridge.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  ridge.computeVertexNormals();
  parent.add(new THREE.Mesh(ridge, art.ground));

  // Warm sunset-ochre canyon dust haze Veil hugging the outer mesa cliffs (single draw call)
  const veilGeo = new THREE.CylinderGeometry(174, 180, 26, 48, 1, true);
  const veilPos = veilGeo.attributes.position;
  const veilCol = new Float32Array(veilPos.count * 4);
  for (let i = 0; i < veilPos.count; i++) {
    const vx = veilPos.getX(i),
      vy = veilPos.getY(i),
      vz = veilPos.getZ(i);
    const scale = 1 / max(abs(vx) / 144, abs(vz) / 134);
    veilPos.setXYZ(i, vx * scale, vy + 10, vz * scale);
    const topFade = vy > 0 ? 0.0 : 0.3;
    veilCol[i * 4] = 0.86;
    veilCol[i * 4 + 1] = 0.48;
    veilCol[i * 4 + 2] = 0.24;
    veilCol[i * 4 + 3] = topFade;
  }
  veilGeo.setAttribute("color", new THREE.BufferAttribute(veilCol, 4));
  const veilMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
  });
  veilGeo.addEventListener("dispose", () => veilMat.dispose());
  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  veilMesh.name = "Cindersteppe Canyon Mist Veil";
  parent.add(veilMesh);
}

// Soft silhouetted redwood canopy ridges + translucent twilight mist Veil around Whispering Canopy (no ocean border).
function addCanopyPerimeter(parent: THREE.Group, art: Art) {
  const n = 160,
    rng = randomStream(519);
  const ridge = new THREE.PlaneGeometry(1, 1, n, 8);
  const pos = ridge.attributes.position,
    colors = new Float32Array(pos.count * 3);
  const base = [0x1c4536, 0x1b4244],
    peak = [0x2f6a4b, 0x3b716b];
  const halfW = 136,
    halfD = 126;
  for (let i = 0; i <= n; i++) {
    const a = (i * TAU) / n,
      dx = sin(a),
      dz = cos(a);
    const edge = 1 / max(abs(dx) / halfW, abs(dz) / halfD);
    for (let j = 0; j <= 8; j++) {
      const k = i + (n + 1) * j,
        layer = min(1, Math.floor(j / 4));
      const f = j % 4,
        noise = i === 0 || i === n ? 0.5 : rng();
      const wave = sin(a * 17 + layer) + 0.52 * cos(a * 31 + layer);
      const r = edge + j * 10 + noise * 2.5;
      const h = (14 + layer * 14) * (1 + 0.24 * wave + 0.22 * noise);
      pos.setXYZ(k, dx * r, f === 0 ? -2 : h * [0, 0.52, 1, 0.58][f], dz * r);
      new THREE.Color(base[layer])
        .lerp(new THREE.Color(peak[layer]), f === 2 ? 0.45 + noise * 0.45 : noise * 0.28)
        .toArray(colors, k * 3);
      ridge.attributes.uv.setXY(k, i / 6, j / 2);
    }
  }
  ridge.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  ridge.computeVertexNormals();
  parent.add(new THREE.Mesh(ridge, art.ground));

  // Soft twilight mist curtain hugging the outer redwood treeline (single draw call)
  const veilGeo = new THREE.CylinderGeometry(168, 174, 24, 48, 1, true);
  const veilPos = veilGeo.attributes.position;
  const veilCol = new Float32Array(veilPos.count * 4);
  for (let i = 0; i < veilPos.count; i++) {
    const vx = veilPos.getX(i),
      vy = veilPos.getY(i),
      vz = veilPos.getZ(i);
    const scale = 1 / max(abs(vx) / 138, abs(vz) / 128);
    veilPos.setXYZ(i, vx * scale, vy + 9, vz * scale);
    const topFade = vy > 0 ? 0.0 : 0.34;
    veilCol[i * 4] = 0.24;
    veilCol[i * 4 + 1] = 0.56;
    veilCol[i * 4 + 2] = 0.52;
    veilCol[i * 4 + 3] = topFade;
  }
  veilGeo.setAttribute("color", new THREE.BufferAttribute(veilCol, 4));
  const veilMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
  });
  veilGeo.addEventListener("dispose", () => veilMat.dispose());
  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  veilMesh.name = "Canopy Twilight Mist Veil";
  parent.add(veilMesh);
}

// The foot of every ridge follows the rectangular map edge, including the four corners.
function addRidges(parent: THREE.Group, art: Art, cx = 0, cz = 0, halfW = 87, halfD = 79) {
  const n = 256,
    rng = randomStream(281);
  const ridge = new THREE.PlaneGeometry(1, 1, n, 12);
  const pos = ridge.attributes.position,
    colors = new Float32Array(pos.count * 3);
  const base = [0x477b54, 0x4d8787, 0x7892b9],
    peak = [0x99b94f, 0x84b2a4, 0xffefd6];
  for (let i = 0; i <= n; i++) {
    const a = (i * TAU) / n,
      dx = sin(a),
      dz = cos(a);
    const edge = 1 / max(abs(dx) / halfW, abs(dz) / halfD);
    for (let j = 0; j <= 12; j++) {
      const k = i + (n + 1) * j,
        layer = min(2, Math.floor(j / 4));
      const f = j % 4,
        noise = i === 0 || i === n ? 0.5 : rng();
      const wave = sin(a * 11 + layer) + 0.58 * cos(a * 23 + layer) + 0.34 * sin(a * 45);
      const r = edge + j * 11 + noise * 3;
      const h = (9 + layer * 16) * (1 + 0.27 * wave + 0.25 * noise);
      pos.setXYZ(k, cx + dx * r, f === 0 ? -3 : h * [0, 0.45, 1, 0.52][f], cz + dz * r);
      new THREE.Color(base[layer])
        .lerp(new THREE.Color(peak[layer]), f === 2 ? 0.48 + noise * 0.51 : noise * 0.31)
        .toArray(colors, k * 3);
      ridge.attributes.uv.setXY(k, i / 7, j / 2);
    }
  }
  ridge.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  ridge.computeVertexNormals();
  parent.add(new THREE.Mesh(ridge, art.ground));
}

function tuftGeometry() {
  const vertices: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      x = 0.18 * sin(a),
      z = 0.18 * cos(a),
      dx = 0.058 * cos(a),
      dz = -0.058 * sin(a);
    vertices.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 1.7, 0.29 + 0.14 * sin(a * 3), z * 1.7);
    colors.push(0.36, 0.46, 0.29, 0.43, 0.61, 0.4, 1.5, 1.38, 0.86);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

type XYZ = [number, number, number];
const up = new THREE.Vector3(0, 1, 0);
const gold = 0xffc65a,
  timber = 0x975632,
  dark = 0x563336,
  ivory = 0xffedc2;
const stone = 0xc4bfa6,
  moss = 0x75a743,
  teal = 0x23988a,
  ruby = 0xc74432;

// Bake each local drawing frame into the instance matrices. Keep separate batches only for moving parts.
function createKit(root: THREE.Group, art: Art) {
  const shapes = {
    box: new THREE.BoxGeometry(),
    rock: new THREE.DodecahedronGeometry(1),
    post: new THREE.CylinderGeometry(1, 1, 1, 10),
    taper: new THREE.CylinderGeometry(0.67, 1, 1, 14),
    cone: new THREE.ConeGeometry(1, 1, 10),
    gem: new THREE.OctahedronGeometry(1),
    disc: new THREE.CylinderGeometry(1, 1, 1, 48),
    ring: new THREE.TorusGeometry(1, 0.047, 5, 36),
    plane: new THREE.PlaneGeometry(),
    grass: tuftGeometry(),
  };
  type Shape = keyof typeof shapes;
  type Batch = {
    parent: THREE.Group;
    shape: Shape;
    mat: THREE.Material;
    matrices: THREE.Matrix4[];
    colors: number[];
  };
  const scenery: ReturnType<typeof sceneryBatch>[] = [];
  let disposed = false;
  const batches = new Map<string, Batch>();
  const glbBatches = new Map<string, { parent: THREE.Group; url: string; transforms: WorldGlbInstanceTransform[] }>();
  const scratch = new THREE.Object3D();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpEuler = new THREE.Euler(0, 0, 0, "YXZ");
  let parent = root,
    frame = new THREE.Matrix4();
  function at(x: number, y: number, z: number, yaw: number, draw: () => void, roll = 0, pitch = 0) {
    const save = frame;
    frame = new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ"))
      .setPosition(x, y, z);
    frame.premultiply(save);
    draw();
    frame = save;
  }
  function moving(name: string, x: number, y: number, z: number, draw: () => void) {
    const group = new THREE.Group(),
      save = frame,
      owner = parent;
    group.name = name;
    group.position.set(x, y, z);
    group.applyMatrix4(frame);
    parent.add(group);
    parent = group;
    frame = new THREE.Matrix4();
    draw();
    frame = save;
    parent = owner;
    return group;
  }
  function part(
    shape: Shape,
    mat: THREE.Material,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const tile = shape === "grass" ? Math.floor(x / 24) + ":" + Math.floor(z / 24) : "";
    const key = parent.id + "/" + shape + "/" + mat.uuid + tile;
    let batch = batches.get(key);
    if (!batch) {
      batch = { parent, shape, mat, matrices: [], colors: [] };
      batches.set(key, batch);
    }
    scratch.position.set(x, y, z);
    scratch.scale.set(w, h, d);
    scratch.rotation.set(rx, ry, rz, "YXZ");
    scratch.updateMatrix();
    batch.matrices.push(scratch.matrix.clone().premultiply(frame));
    batch.colors.push(c);
  }
  function box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material = art.wood,
    roll = 0,
    yaw = 0,
  ) {
    part("box", mat, c, x, y, z, w, h, d, 0, yaw, roll);
  }
  function round(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    mat: THREE.Material = art.stone,
    shape: Shape = "post",
  ) {
    part(shape, mat, c, x, y, z, r, h, r);
  }
  function ring(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    mat: THREE.Material = art.paint,
    vertical = false,
  ) {
    part("ring", mat, c, x, y, z, r, r, r, vertical ? 0 : PI / 2);
  }
  function line(c: number, a: XYZ, b: XYZ, r: number, mat: THREE.Material = art.wood, shape: Shape = "post") {
    const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const rot = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize()),
      "YXZ",
    );
    part(
      shape,
      mat,
      c,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      dir.length(),
      r,
      rot.x,
      rot.y,
      rot.z,
    );
  }
  function glb(url: string, tr: WorldGlbInstanceTransform) {
    const key = parent.id + "|" + url;
    let entry = glbBatches.get(key);
    if (!entry) {
      entry = { parent, url, transforms: [] };
      glbBatches.set(key, entry);
    }
    scratch.position.set(tr.x, tr.y, tr.z);
    scratch.rotation.set(tr.pitch ?? 0, tr.yaw ?? 0, tr.roll ?? 0, "YXZ");
    scratch.scale.set(1, 1, 1);
    scratch.updateMatrix();
    const worldMat = scratch.matrix.clone().premultiply(frame);
    worldMat.decompose(tmpPos, tmpQuat, tmpScale);
    tmpEuler.setFromQuaternion(tmpQuat, "YXZ");
    entry.transforms.push({
      ...tr,
      x: tmpPos.x,
      y: tmpPos.y,
      z: tmpPos.z,
      pitch: tmpEuler.x,
      yaw: tmpEuler.y,
      roll: tmpEuler.z,
    });
  }
  function halo(c: number, x: number, y: number, z: number, size: number, star = false) {
    const s = new THREE.Sprite(art.halo(c, star));
    s.position.set(x, y, z).applyMatrix4(frame);
    s.scale.setScalar(size);
    parent.add(s);
    return s;
  }
  function shadow(x: number, y: number, z: number, r: number, d = r) {
    part("plane", art.shadow, 0xffffff, x, y + 0.028, z, r * 2.7, d * 2.7, 1, -PI / 2);
  }
  function finish() {
    const tint = new THREE.Color();
    let triangles = 0;
    for (const { parent, shape, mat, matrices, colors } of batches.values()) {
      const geo = shapes[shape];
      const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
      matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, tint.setHex(colors[i]));
      });
      if (mat === art.leaf || (mat === art.wood && shape === "taper")) {
        triangles += (matrices.length * (geo.index?.count ?? geo.attributes.position.count)) / 3;
      }
      mesh.castShadow = mat === art.stone || mat === art.wood || mat === art.leaf || mat === art.paint;
      mesh.receiveShadow = mesh.castShadow || mat === art.grass;
      if (shape === "grass") {
        mesh.computeBoundingSphere();
        const lod = new THREE.LOD();
        lod.position.copy(mesh.boundingSphere!.center);
        mesh.position.copy(lod.position).negate();
        lod.addLevel(mesh, 0);
        lod.addLevel(new THREE.Object3D(), 52 + mesh.boundingSphere!.radius);
        parent.add(lod);
      } else parent.add(mesh);
    }
    batches.clear();
    for (const { parent: targetParent, url, transforms } of glbBatches.values()) {
      void spawnInstancedWorldGlb(url, transforms).then((obj) => {
        if (!obj) return;
        enqueueWorldMount(() => {
          // Root is reused on travel; checking ancestry alone admits old-zone batches.
          if (disposed) {
            if (obj instanceof THREE.InstancedMesh) obj.dispose();
            return;
          }
          let cur: THREE.Object3D | null = targetParent;
          while (cur && cur !== root) cur = cur.parent;
          if (cur !== root && targetParent !== root) return;
          targetParent.add(obj);
          if (targetParent === root && obj instanceof THREE.InstancedMesh) {
            scenery.push(sceneryBatch(obj));
          }
        });
      });
    }
    glbBatches.clear();
    return triangles;
  }
  return { at, moving, part, box, round, ring, line, glb, halo, shadow, finish, shapes, scenery, retire: () => { disposed = true; } };
}

type Kit = ReturnType<typeof createKit>;
type Story = (progress: WildreachStoryVisualState) => void;
type Tick = (dt: number, t: number) => void;
type Zone = {
  id: PlayableZoneId;
  art: Art;
  kit: Kit;
  rng: () => number;
  height: (x: number, z: number) => number;
  colliders: Circle[];
  reserved: Circle[];
  story: Story[];
  ticks: Tick[];
  cleanup: Array<() => void>;
  block: (x: number, z: number, r: number) => void;
};

function populateWilds(zone: Zone) {
  const { id, art, kit, rng, height, reserved, colliders, block } = zone;
  const { part, shadow } = kit;
  const coast = id === COAST;
  const canopy = id === CANOPY;
  const cinder = id === CINDER;
  const frost = id === FROST;
  const citadel = id === CITADEL;
  const near = (x: number, z: number, r: number, list: Circle[]) =>
    list.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + r) ** 2);
  const species = new Set<number>();
  function tree(x: number, y: number, z: number, s: number, kind: number) {
    species.add(kind);
    const pine = kind === 2,
      birch = kind === 1;
    const url = pine
      ? "/assets/world/pine-tree.glb"
      : birch
        ? "/assets/world/birch-tree.glb"
        : "/assets/world/meadow-oak.glb";
    const targetHeight = (pine ? (canopy ? 9.4 : 6.9) : birch ? 6.5 : canopy ? 7.8 : 6.2) * s;
    const yaw = rng() * TAU;
    const windRoll = coast ? -0.14 : (rng() - 0.5) * 0.06;
    kit.glb(url, {
      x,
      y: y - 0.14,
      z,
      yaw,
      roll: windRoll,
      targetHeight,
    });
    // Coppiced birches grow from a common base; no new collision or spawn sites.
    if (id === VALLEY && x < 46 && z > -11 && z < 118 && sin(x + z) > -.24) {
      const side = cos(yaw), depth = sin(yaw);
      const h = targetHeight * .66;
      kit.line(0xe7dfc8, [x, y, z], [x + side, y + h, z + depth], .126 * s);
      for (let j = 0; j < 3; j++) {
        const a = j * 2.1, r = (1.34 - j * .19) * s;
        part("rock", art.leaf, [0x508539, 0x84ae36, 0xb3c842][j], x + side + .6 * cos(a),
          y + h - .61 + j * .8, z + depth + .68 * sin(a), r, r * 1.14, r, 0, a);
      }
    }
    shadow(x, y, z, s * 2);
    block(x, z, s * (birch ? 0.32 : 0.56));
  }

  if (coast)
    for (let i = 0; i < 48; i++) {
      const a = i * 2.4,
        rx = 215 + rng() * 55,
        rz = 175 + rng() * 48,
        x = 5 + cos(a) * rx,
        z = 5 + sin(a) * rz;
      const h = 7 + rng() * 19,
        w = 5 + rng() * 10;
      part("taper", art.stone, 0xa3b6af, x, h * 0.5 - 2, z, w, h, w * 0.83, 0, a);
      part("rock", art.leaf, 0x6ca16c, x, h - 2, z, w * 0.83, h * 0.19, w * 0.7, 0, a);
    }
  if (id === VALLEY) {
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const x = s * (8 + i * 2.4),
          z = -63 + sin(i * 5) * 3;
        tree(x, height(x, z), z, 0.87 + rng() * 0.43, i % 3);
      }
  }
  const [left, right, north, south] = bounds[id];
  const totalSamples = coast ? 22000 : canopy ? 26000 : cinder || frost ? 22000 : citadel ? 12000 : 54000;
  const largeLimit = coast ? 1500 : canopy ? 1750 : cinder || frost ? 1450 : citadel ? 680 : 2500;
  for (let i = 0; i < totalSamples; i++) {
    const x = lerp(left, right, rng()),
      z = lerp(north, south, rng()),
      y = height(x, z);
    const large = i < largeLimit;
    if (coast) {
      if (
        y < 0.14 ||
        onDeck(x, z) ||
        (x >= -159 && x <= -85 && z >= -31 && z <= 41) ||
        (x >= -26 && x <= -6 && abs(z - 6) < 7) ||
        (x >= 102 && x <= 146 && z >= 40 && z <= 104) ||
        (x >= 100 && x <= 162 && z >= -104 && z <= -22) ||
        (x >= 78 && x <= 96 && abs(z - 6) < 9)
      )
        continue;
      if (y < 0.76) {
        if (i % 7 === 0) {
          const c = [0xffb39d, 0xffecce, 0xd1b7f5][i % 3];
          part("rock", art.paint, c, x, y + 0.05, z, 0.16, 0.1, 0.12, 0, i);
        }
        continue;
      }
    } else if (cinder) {
      if (
        onCinderBridge(x, z, large ? 3.0 : 1.2) ||
        hypot(x + 90, z - 74) < (large ? 23 : 16) ||
        hypot(x + 84, z + 74) < (large ? 14 : 9) ||
        hypot(x - 24, z - 24) < 9.5 ||
        (x >= 16 && x <= 71 && z >= -27 && z <= 9) ||
        hypot(x - 82, z - 58) < 9.0 ||
        hypot(x - 96, z - 12) < 9.0 ||
        hypot(x - 54, z + 46) < 9.5 ||
        hypot(x - 84, z + 78) < 23.5 ||
        hypot(x - 102, z + 94) < 12.5 ||
        segmentInfo(x, z, 60, -54, 72, -66).dist < 7.2 ||
        segmentInfo(x, z, 92, -85, 102, -94).dist < 6.0 ||
        abs(x - 4) < 5.0 ||
        cinderTrailDistance(x, z) < (large ? 4.6 : 2.3)
      )
        continue;
    } else if (frost) {
      if (
        onFrostBridge(x, z, large ? 3.0 : 1.2) ||
        hypot(x + 90, z - 74) < (large ? 23 : 16) ||
        hypot(x + 84, z + 74) < (large ? 14 : 9) ||
        hypot(x - 24, z - 24) < 9.5 ||
        hypot(x - 38, z + 6) < 9.0 ||
        hypot(x - 52, z + 16) < 10.5 ||
        hypot(x - 82, z - 58) < 9.0 ||
        hypot(x - 96, z - 12) < 9.0 ||
        hypot(x - 54, z + 46) < 9.5 ||
        hypot(x - 84, z + 78) < 23.5 ||
        hypot(x - 102, z + 94) < 12.5 ||
        segmentInfo(x, z, 60, -54, 72, -66).dist < 7.2 ||
        segmentInfo(x, z, 92, -85, 102, -94).dist < 6.0 ||
        abs(x - 4) < 5.0 ||
        (x >= 4 && abs(z + 24) < 4.5) ||
        frostTrailDistance(x, z) < (large ? 4.6 : 2.3)
      )
        continue;
    } else if (citadel) {
      if (
        onCitadelBridge(x, z, large ? 3.5 : 1.5) ||
        (x >= -29 && x <= 29 && z >= 62 && z <= 112) ||
        (x >= -50 && x <= 50 && z <= -43) ||
        abs(z + 48) < 6.5 ||
        hypot(x, z - 14) < 18 ||
        hypot(x, z + 24) < 12 ||
        hypot(x + 94, z + 18) < 13 ||
        hypot(x - 94, z + 18) < 13 ||
        hypot(x + 92, z - 66) < 11 ||
        hypot(x - 92, z - 66) < 11 ||
        hypot(x + 68, z - 22) < 9.5 ||
        hypot(x - 68, z - 22) < 9.5 ||
        citadelTrailDistance(x, z) < (large ? 5.2 : 2.6)
      )
        continue;
    } else if (canopy) {
      if (
        onCanopyBridge(x, z, large ? 2.4 : 1.0) ||
        hypot(x + 86, z - 74) < (large ? 20 : 14) ||
        hypot(x - 18, z - 22) < 10.5 ||
        hypot(x - 26, z - 4) < 7.5 ||
        hypot(x - 68, z - 38) < 11.8 ||
        hypot(x - 80, z - 42) < 6.2 ||
        hypot(x - 40, z + 10) < (large ? 11 : 7) ||
        hypot(x - 82, z + 76) < 22.5 ||
        hypot(x - 98, z + 92) < 11.5 ||
        segmentInfo(x, z, 59, -53, 70, -64).dist < 6.5 ||
        segmentInfo(x, z, 88, -82, 98, -92).dist < 5.5 ||
        canopyTrailDistance(x, z) < (large ? 4.4 : 2.3)
      )
        continue;
    } else {
      if (
        y < 0.14 ||
        pond(x, z) < 1.24 ||
        bank(x, z) < 1.32 ||
        (abs(z - 142) < 5.2 && x > 45 && x < 79) ||
        (z < -19 && z > -70 && x > -40 && x < 33) ||
        (x > 144 && x < 204 && z < -34 && z > -92) ||
        (abs(x - 168) < 18 && abs(z - 96) < 16) ||
        trailDistance(x, z) < (large ? 3.8 : 2.1)
      )
        continue;
    }
    const patch = sin(x * 0.19 + z * 0.14) + cos(z * 0.31 - x * 0.09);
    if (large) {
      if (near(x, z, 2.2, reserved) || near(x, z, 3.2, colliders) || terrainSlope(x, z, id) > 0.28) continue;
      if (cinder) {
        if (patch > 0.25) {
          // GPU-instanced desert canyon cacti across the warm terracotta flats & mesas
          species.add(0);
          const h = 2.0 + rng() * 1.45;
          kit.glb("/assets/world/canyon-cactus-cluster.glb", {
            x,
            y: y - 0.06,
            z,
            yaw: rng() * TAU,
            targetHeight: h,
          });
          shadow(x, y, z, h * 0.45);
          block(x, z, 0.72);
        } else if (patch < -0.58) {
          // Layered terracotta & basalt canyon boulders
          species.add(1);
          const r = 0.85 + rng() * 1.35;
          const basaltArea = x > 45 && (z > 24 || z < -30);
          kit.glb("/assets/world/cliff-rock.glb", {
            x,
            y: y - 0.12,
            z,
            yaw: i * 1.67,
            targetHeight: r * 1.55,
            color: basaltArea ? 0x625056 : i % 2 ? 0xd97948 : 0xc26139,
          });
          shadow(x, y, z, r * 1.15);
          block(x, z, r * 0.92);
        } else if (i % 6 === 0 && (x > 10 || z < -20)) {
          // Scattered amber crystal spires erupting in Amber Gorge & NW Sun Mesa
          species.add(2);
          const h = 2.1 + rng() * 1.6;
          kit.glb("/assets/world/amber-crystal-spire.glb", {
            x,
            y: y - 0.08,
            z,
            yaw: rng() * TAU,
            targetHeight: h,
          });
          shadow(x, y, z, h * 0.42);
          block(x, z, 0.88);
        }
      } else if (frost) {
        if (patch > 0.16) {
          // GPU-instanced snow-laden alpine spruce/pine forest (native H = 6.80m)
          species.add(0);
          const h = 5.6 + rng() * 3.0;
          kit.glb("/assets/world/snow-pine-cluster.glb", {
            x,
            y: y - 0.08,
            z,
            yaw: rng() * TAU,
            targetHeight: h,
          });
          shadow(x, y, z, h * 0.34);
          block(x, z, 0.74);
        } else if (patch < -0.56) {
          // Scattered alpine basalt & glacier crystal outcrops (native H = 4.14m)
          species.add(1);
          const h = 1.9 + rng() * 1.85;
          kit.glb("/assets/world/glacier-crystal-cluster.glb", {
            x,
            y: y - 0.08,
            z,
            yaw: i * 1.67,
            targetHeight: h,
          });
          shadow(x, y, z, h * 0.44);
          block(x, z, 0.92);
        } else if (i % 5 === 0) {
          // Scattered faceted glacier crystal clusters (native H = 4.14m)
          species.add(2);
          const h = 2.1 + rng() * 1.75;
          kit.glb("/assets/world/glacier-crystal-cluster.glb", {
            x,
            y: y - 0.06,
            z,
            yaw: rng() * TAU,
            targetHeight: h,
          });
          shadow(x, y, z, h * 0.42);
          block(x, z, 0.86);
        }
      } else if (citadel) {
        // ZERO mossy rocks or meadow bushes in Starfall Citadel! Use sculpted prism obelisks (W 2.228 x H 4.136) & star braziers (W 1.234 x H 3.280) sparingly on open ledges.
        if (patch > 0.42 && i % 4 === 0) {
          species.add(0);
          const h = 3.4 + rng() * 2.0;
          kit.glb("/assets/world/starfall-prism-obelisk.glb", {
            x,
            y: y - 0.06,
            z,
            yaw: rng() * TAU,
            targetHeight: h,
          });
          shadow(x, y, z, h * 0.34);
          block(x, z, h * 0.24);
        } else if (patch < -0.62 && i % 5 === 0) {
          species.add(1);
          const h = 2.8 + rng() * 0.8;
          kit.glb("/assets/world/starfall-star-brazier.glb", {
            x,
            y: y - 0.04,
            z,
            yaw: rng() * TAU,
            targetHeight: h,
          });
          shadow(x, y, z, h * 0.32);
          block(x, z, 0.72);
        }
      } else if (patch > (canopy ? 0.12 : 0.45) && (!coast || x < -54 || x > 96 || abs(z) > 62)) {
        const treeKind = coast ? 2 : canopy ? (i % 4 === 0 ? 0 : 2) : i % 3;
        const treeScale = canopy ? 0.92 + rng() * 0.72 : 0.78 + rng() * 0.65;
        tree(x, y, z, treeScale, treeKind);
      } else if (patch < -0.78) {
        const r = 0.65 + rng() * 1.15;
        kit.glb("/assets/world/mossy-boulder.glb", {
          x,
          y: y - 0.08,
          z,
          yaw: i * 1.67,
          targetHeight: r * 1.42,
          color: coast ? 0xf6f0e4 : canopy ? 0xa9cfa8 : x > 110 ? 0xf4cfa8 : 0xffffff,
        });
        shadow(x, y, z, r);
        block(x, z, r * 0.9);
      } else {
        kit.glb("/assets/world/meadow-bush.glb", {
          x,
          y: y - 0.04,
          z,
          yaw: i * 2.13,
          targetHeight: (canopy ? 1.12 : 0.95) + rng() * 0.48,
        });
      }
    } else if (!citadel && patch > (cinder || frost ? -0.25 : -0.88)) {
      const s = (canopy ? 0.68 : cinder || frost ? 0.44 : 0.55) + rng() * (cinder || frost ? 0.42 : 0.8);
      part(
        "grass",
        art.grass,
        coast
          ? 0xacbb71
          : cinder
            ? i % 3
              ? 0xc89a4a
              : 0xa6743c
            : frost
              ? i % 3
                ? 0xc8e4f5
                : 0x8bb6cf
              : canopy
                ? i % 3
                  ? 0x357d4b
                  : 0x529b4d
                : i % 3
                  ? 0x95ba47
                  : 0x5f9f47,
        x,
        y - 0.035,
        z,
        s,
        s,
        s,
        0,
        i,
      );
      if (canopy && patch > 0.96 && i % 9 === 0) {
        // Subtle glowing forest mushrooms scattered in mossy clearings
        const capCol = i % 18 === 0 ? 0xffcb57 : 0x44f5d2;
        part("post", art.paint, ivory, x, y + 0.14, z, 0.06, 0.28, 0.06);
        part("rock", art.jewel, capCol, x, y + 0.3, z, 0.2, 0.12, 0.2, 0, i);
      } else if (!canopy && !cinder && !frost && patch > 0.84 && i % 4 === 0) {
        const c = [0xfff6ce, 0xffb934, 0xff8175, 0xbda5ff][(i / 4) % 4];
        for (let j = 0; j < 3; j++) {
          const a = i + j * 2.1;
          part(
            "gem",
            art.paint,
            c,
            x + 0.071 * cos(a),
            y + 0.29 * s,
            z + 0.071 * sin(a),
            0.1,
            0.059,
            0.073,
            0.21,
            a,
          );
        }
        part("gem", art.paint, gold, x, y + 0.32 * s, z, 0.06, 0.045, 0.06);
      }
    }
  }
  return species.size;
}

function lantern(zone: Zone, x: number, y: number, z: number, color = gold) {
  const { glb, halo } = zone.kit;
  glb("/assets/world/hanging-lantern.glb", {
    x,
    y: y - 0.06,
    z,
    yaw: (x + z) * 0.35,
    targetHeight: 0.94,
  });
  halo(color, x, y + 0.34, z, 1.52);
}
function crate({ kit: { glb } }: Zone, x: number, y: number, z: number) {
  glb("/assets/world/supply-crate.glb", {
    x,
    y,
    z,
    yaw: ((Math.round(x * 7 + z * 13) % 5) - 2) * 0.08,
    targetHeight: 0.95,
  });
}
function fire(zone: Zone, camp: WorldCampfire) {
  const {
    kit: { at, part, line, halo, moving, shadow },
    height,
    art,
    ticks,
  } = zone;
  const { x, z } = camp;
  const y = height(x, z);
  const campFallback = moving(`camp_stones_${camp.id}`, x, y, z, () => {
    shadow(0, 0, 0, 1.5);
    for (let i = 0; i < 11; i++)
      part(
        "rock",
        art.stone,
        stone,
        cos((i * TAU) / 11) * 0.9,
        0.14,
        sin((i * TAU) / 11) * 0.9,
        0.32,
        0.29,
        0.34,
        0.2,
        i,
      );
    for (const d of [-1, 1]) {
      line(dark, [-0.64, 0.2, d * 0.42], [0.64, 0.2, -d * 0.42], 0.15);
      line(timber, [-1.25, 0.34, d * 2.48], [1.25, 0.34, d * 2.48], 0.31);
    }
  });
  void spawnWorldGlbInstance("/assets/world/campfire.glb", {
    x,
    y,
    z,
    yaw: 0,
    targetHeight: 1.08,
  }).then((glb) => {
    if (!glb) return;
    enqueueWorldMount(() => {
      if (!campFallback.parent) return;
      campFallback.parent.add(glb);
      campFallback.visible = false;
    });
  });
  at(x, y, z, 0, () => {
    const flame = moving(camp.id, 0, 0.21, 0, () => {
      for (let i = 0; i < 5; i++)
        part(
          "cone",
          art.lit,
          i % 2 ? 0xff6824 : gold,
          0.3 * sin(i * 2.4),
          0.5,
          0.3 * cos(i * 2.4),
          0.32,
          1.05 + i * 0.12,
          0.31,
          0,
          i,
          0.21,
        );
      halo(0xff903c, 0, 0.48, 0, 3.8);
    });
    const ember = halo(gold, 0, 1, 0, 0.26, true);
    ticks.push((_, t) => {
      flame.scale.y = 0.87 + 0.13 * sin(t * 13 + x) + 0.11 * sin(t * 21);
      flame.rotation.y = t * 0.75;
      ember.position.y = height(x, z) + 1.1 + ((t * 1.45) % 1.56);
      ember.position.x = x + 0.32 * sin(t * 4);
    });
  });
}
function cart(zone: Zone, x: number, z: number) {
  const {
    kit: { moving, part, box, round, ring, halo },
    art,
    height,
    block,
  } = zone;
  const y = height(x, z);
  const fallback = moving(`cart_${x}_${z}`, x, y, z, () => {
    box(timber, 0, 0.71, 0, 3.6, 0.42, 1.55);
    for (const d of [-1, 1]) {
      for (const s of [-1, 1]) {
        box(dark, d * 1.47, 1.48, s * 0.59, 0.12, 2.3, 0.12);
        ring(dark, d * 1.16, 0.47, s * 0.86, 0.51, art.wood, true);
        for (let j = 0; j < 3; j++)
          box(timber, d * 1.16, 0.47, s * 0.86, 0.99, 0.065, 0.07, art.wood, (j * PI) / 3);
      }
      crate(zone, d * 1.12, 0.93, -0.12);
    }
    for (let i = -4; i <= 4; i++) {
      const c = i % 2 ? ivory : teal;
      for (const s of [-1, 1])
        part("box", art.paint, c, i * 0.45, 2.72, s * 0.59, 0.455, 0.12, 1.32, s * 0.37);
      part("rock", art.paint, c, i * 0.45, 2.38, 1.2, 0.265, 0.27, 0.12);
    }
    for (let i = -1; i <= 1; i++) {
      const c = [0x59ffdc, 0xff659a, gold][i + 1];
      round(c, i * 0.38, 1.14, 0.48, 0.16, 0.4, art.jewel, "taper");
      round(gold, i * 0.38, 1.41, 0.48, 0.08, 0.14, art.paint);
      halo(c, i * 0.38, 1.23, 0.48, 0.65);
    }
  });
  fallback.rotation.y = -1.12;
  block(x, z, 1.5);
  void spawnWorldGlbInstance("/assets/world/pippa-cart.glb", {
    x,
    y,
    z,
    yaw: -1.12,
    targetHeight: 3.35,
  }).then((glb) => {
    if (!glb) return;
    enqueueWorldMount(() => {
      if (!fallback.parent) return;
      fallback.parent.add(glb);
      fallback.visible = false;
    });
  });
}

function lodge(zone: Zone, x: number, z: number, yaw: number, roof: number, hall = false) {
  const {
    kit: { moving, box, round, ring, shadow, part, line },
    height,
    art,
    block,
  } = zone;
  const w = hall ? 4.5 : 2.55,
    d = hall ? 3.5 : 2.15;
  const y = height(x, z);
  const fallback = moving(hall ? "survey_hall" : `lodge_${x}_${z}`, x, y, z, () => {
    shadow(0, 0, 0, w * 1.6);
    box(stone, 0, 0.36, 0, w * 2 + 0.3, 1, d * 2 + 0.3, art.stone);
    box(hall ? ivory : 0xffce83, 0, 2.24, 0, w * 2, 3.1, d * 2, art.stone);
    box(timber, 0, 0.15, d + 0.64, w * 2, 0.36, 1.65);
    for (let i = 0; i < 9; i++) {
      const half = w * (1 - i / 9);
      box(0xffcf88, 0, 3.78 + (i + 0.5) * w * 0.073, 0, half * 2, w * 0.076, d * 2, art.paint);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 6; i++) {
        const dx = (i + 0.2) * w * 0.17;
        box(
          i % 2 ? roof : new THREE.Color(roof).multiplyScalar(0.8).getHex(),
          s * dx,
          3.92 + (w - dx) * 0.66,
          0,
          w * 0.251,
          0.24,
          2 * d + 1,
          art.stone,
          -s * 0.58,
        );
      }
      for (const j of [-1, 1]) {
        box(dark, s * w, 2, j * d, 0.24, 3.8, 0.24);
        box(timber, s * w * 0.52, 3.83 + w * 0.32, j * (d + 0.51), w * 1.36, 0.22, 0.2, art.wood, -s * 0.58);
      }
      box(dark, s * w, 1.12, 0, 0.22, 0.21, d * 2);
      line(timber, [s * w, 3.72, d + 0.14], [s * w * 0.74, 2.93, d + 0.14], 0.104);
      line(timber, [s * 0.87, 3.74, d + 0.14], [s * w * 0.57, 3.72 + w * 0.28, d + 0.14], 0.093);
      for (const j of [-1, 1]) box(roof, s * w * 0.64 + j * 0.87, 2.1, d + 0.14, 0.37, 1.56, 0.12, art.wood);
      box(timber, s * w * 0.64, 1.29, d + 0.33, 1.7, 0.29, 0.56);
      for (let j = -2; j <= 2; j++) {
        const u = s * w * 0.64 + j * 0.29;
        part("rock", art.leaf, moss, u, 1.51, d + 0.39, 0.26, 0.27, 0.23);
        part("gem", art.paint, j % 2 ? ruby : gold, u, 1.69, d + 0.48, 0.145, 0.13, 0.11);
      }
      box(timber, s * w * 0.64, 2.1, d + 0.02, 1.38, 1.54, 0.17);
      box(gold, s * w * 0.64, 2.1, d + 0.12, 1.14, 1.31, 0.08, art.lit);
      box(timber, s * w * 0.64, 2.1, d + 0.2, 0.1, 1.38, 0.09);
      box(timber, s * w * 0.64, 2.1, d + 0.2, 1.2, 0.12, 0.09);
      box(timber, s * 1, 2.08, d + 0.14, 0.22, 3.72, 0.23);
    }
    box(dark, 0, 1.63, d + 0.05, 1.87, 2.84, 0.18);
    for (let i = -2; i <= 2; i++) box(timber, i * 0.33, 1.58, d + 0.17, 0.314, 2.54, 0.12);
    round(gold, 0.59, 1.55, d + 0.28, 0.09, 0.15, art.lit);
    box(timber, 0, 3.72, d + 0.12, 2 * w, 0.26, 0.26);
    box(roof, 0, 3.15, d + 0.46, 2.6, 0.22, 1, art.wood);
    const dial = 3.74 + w * 0.24;
    part("post", art.paint, teal, 0, dial, d + 0.17, 0.65, 0.21, 0.65, PI / 2);
    ring(gold, 0, dial, d + 0.29, 0.59, art.paint, true);
    part("gem", art.lit, ivory, 0, dial, d + 0.3, 0.17, 0.5, 0.09, 0, 0, -0.49);
    box(stone, -w * 0.62, 4, -0.88, 0.94, 4.28, 0.93, art.stone);
    box(roof, -w * 0.62, 6.14, -0.88, 1.14, 0.42, 1.14, art.stone);
    box(dark, 0, 3.99 + w * 0.66, 0, 0.39, 0.31, 2 * d + 1.27);
    lantern(zone, 1.23, 2.14, d + 0.42);
  });
  fallback.rotation.y = yaw;
  for (const s of [-1, 1])
    block(x + s * (w - d * 0.65) * cos(yaw), z - s * (w - d * 0.65) * sin(yaw), d + 0.24);
  const glbUrl = hall
    ? "/assets/world/survey-hall.glb"
    : zone.id === COAST
      ? "/assets/world/dock-shack.glb"
      : "/assets/world/town-cottage.glb";
  void spawnWorldGlbInstance(glbUrl, {
    x,
    y,
    z,
    yaw,
    targetHeight: hall ? 8.8 : 6.4,
  }).then((glb) => {
    if (!glb) return;
    enqueueWorldMount(() => {
      if (!fallback.parent) return;
      fallback.parent.add(glb);
      fallback.visible = false;
      if (zone.id === VALLEY) {
        // Keep the baked window mask. Do not modify cached template materials.
        glb.traverse((mesh) => {
          if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshStandardMaterial)) return;
          if (!mesh.material.emissiveMap) return;
          const panes = mesh.material = mesh.material.clone();
          attachCameraOcclusionFade(panes);
          zone.cleanup.push(() => panes.dispose());
          zone.ticks.push(() => {
            panes.emissiveIntensity = .88 + art.dusk.value * (2.9 + .14 * sin(art.wind.value * 3 + z));
          });
        });
      }
    });
  });
}

function banner(zone: Zone, x: number, y: number, z: number) {
  zone.kit.glb("/assets/world/stray-banner.glb", {
    x,
    y: y - 1.15,
    z,
    targetHeight: 2.38,
  });
}

function fence(zone: Zone, x: number, z: number, dx: number, dz: number, n: number, gate = -1) {
  const {
    kit: { glb },
    height,
    block,
  } = zone;
  const segLen = hypot(dx, dz);
  const segYaw = Math.atan2(-dz, dx);
  for (let i = 0; i < n; i++) {
    const a = x + dx * i,
      b = z + dz * i;
    if (i === gate) {
      // Open swung gate leaf
      const gy = height(a, b - 0.95);
      glb("/assets/world/wooden-fence.glb", {
        x: a,
        y: gy - 0.04,
        z: b - 0.95,
        yaw: PI / 2,
        targetWidth: 1.9,
        targetHeight: 1.45,
      });
      continue;
    }
    const mx = a + dx * 0.5;
    const mz = b + dz * 0.5;
    const my = min(height(a, b), height(a + dx, b + dz), height(mx, mz));
    glb("/assets/world/wooden-fence.glb", {
      x: mx,
      y: my - 0.04,
      z: mz,
      yaw: segYaw,
      targetWidth: segLen + 0.22,
      targetHeight: 1.45,
    });
    for (const t of [0, 0.5, 1]) block(a + t * dx, b + t * dz, 0.45);
  }
}

function fencePolyline(zone: Zone, pts: ReadonlyArray<readonly [number, number]>, segLen = 2.15) {
  const {
    kit: { glb },
    height,
    block,
  } = zone;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i]!;
    const [x1, z1] = pts[i + 1]!;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = hypot(dx, dz);
    if (dist < 0.25) continue;
    const steps = max(1, Math.round(dist / segLen));
    const stepX = dx / steps;
    const stepZ = dz / steps;
    const stepLen = dist / steps;
    const yaw = Math.atan2(-dz, dx);
    for (let s = 0; s < steps; s++) {
      const ax = x0 + stepX * s;
      const az = z0 + stepZ * s;
      const mx = ax + stepX * 0.5;
      const mz = az + stepZ * 0.5;
      const my = min(height(ax, az), height(ax + stepX, az + stepZ), height(mx, mz));
      glb("/assets/world/wooden-fence.glb", {
        x: mx,
        y: my - 0.04,
        z: mz,
        yaw,
        targetWidth: stepLen + 0.26,
        targetHeight: 1.48,
      });
      for (const t of [0, 0.5, 1]) block(ax + t * stepX, az + t * stepZ, 0.62);
    }
  }
}

function boulderBarrier(
  zone: Zone,
  pts: ReadonlyArray<readonly [number, number]>,
  modelPath: string,
  opts: {
    step?: number;
    colliderRadius?: number;
    minH?: number;
    maxH?: number;
    color?: number;
    addLogs?: boolean;
  } = {},
) {
  const {
    kit: { glb },
    height,
    block,
  } = zone;
  const step = opts.step ?? 1.75;
  const colliderRadius = opts.colliderRadius ?? 1.3;
  const minH = opts.minH ?? 1.95;
  const maxH = opts.maxH ?? 3.15;
  let seq = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i]!;
    const [x1, z1] = pts[i + 1]!;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = hypot(dx, dz);
    if (dist < 0.2) continue;
    const steps = max(1, Math.ceil(dist / step));
    const segYaw = Math.atan2(-dz, dx);
    for (let s = 0; s <= steps; s++) {
      if (i > 0 && s === 0) continue;
      const t = s / steps;
      const px = x0 + dx * t;
      const pz = z0 + dz * t;
      block(px, pz, colliderRadius);
      // Place visual boulders slightly spaced while keeping colliders densely sealed
      if (s % 2 === 0 || s === steps) {
        const h = minH + ((seq * 0.6180339) % 1) * (maxH - minH);
        const jitterX = sin(seq * 2.7 + px * 0.13) * 0.35;
        const jitterZ = cos(seq * 2.1 + pz * 0.17) * 0.35;
        glb(modelPath, {
          x: px + jitterX,
          y: height(px + jitterX, pz + jitterZ) - 0.18,
          z: pz + jitterZ,
          yaw: seq * 1.37,
          targetHeight: h,
          color: opts.color,
        });
      } else if (opts.addLogs && s % 4 === 1) {
        glb("/assets/world/downed-log.glb", {
          x: px,
          y: height(px, pz) - 0.08,
          z: pz,
          yaw: segYaw + 0.18 * sin(seq),
          targetWidth: 4.4,
          targetHeight: 1.55,
        });
      }
      seq++;
    }
  }
}

function beaconTown(zone: Zone) {
  const {
    kit: { box, part, round, ring, line, glb, halo, moving },
    art,
    height,
    story,
    ticks,
    block,
  } = zone;
  lodge(zone, -18, -50, 0.71, 0xe85835, true);
  // Extra village cottages so Beacon Town feels like a real, grand Pokemon hometown!
  lodge(zone, 21, -54, -2.42, 0xd45b3a, false);
  lodge(zone, 21, -30, -0.82, 0x3b7c86, false);
  cart(zone, 15.5, -43);

  // =========================================================================
  // WALLED BEACON TOWN PERIMETER + 4 CORNER WATCHTOWERS + SOUTH GATEHOUSE
  // Encloses x in [-37, 29], z in [-66, -22] with wide South Gate at (0, -22)
  // =========================================================================
  const { west: wallMinX, east: wallMaxX, north: wallNorthZ, south: wallSouthZ } = BEACON_WALLS;

  const addWallSpan = (x0: number, z0: number, x1: number, z1: number, outwardYaw: number) => {
    const dx = x1 - x0,
      dz = z1 - z0;
    const len = hypot(dx, dz);
    if (len < 1.2) return;
    const steps = Math.max(1, Math.round(len / 4.35));
    const segLen = len / steps;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const wx = x0 + dx * t,
        wz = z0 + dz * t,
        wy = height(wx, wz);
      glb("/assets/world/town-wall-segment.glb", {
        x: wx,
        y: wy - 0.08,
        z: wz,
        yaw: outwardYaw,
        targetWidth: segLen + 0.14,
        targetHeight: 4.72,
      });
      // Solid wall colliders spaced smoothly along segment
      const cCount = Math.max(2, Math.ceil(segLen / 1.45));
      for (let c = 0; c < cCount; c++) {
        const ct = (i + (c + 0.5) / cCount) / steps;
        block(x0 + dx * ct, z0 + dz * ct, 0.92);
      }
    }
  };

  // South Wall flanking the arched South Town Gatehouse opening [-4.6, 4.6] (+Z outward)
  addWallSpan(wallMinX, wallSouthZ, -4.6, wallSouthZ, 0);
  addWallSpan(4.6, wallSouthZ, wallMaxX, wallSouthZ, 0);
  // North Wall flanking the Grand Citadel Archway [-5.0, 5.0] (-Z outward)
  addWallSpan(wallMinX, wallNorthZ, -5.0, wallNorthZ, PI);
  addWallSpan(5.0, wallNorthZ, wallMaxX, wallNorthZ, PI);
  // West & East Perimeter Walls (-X outward / +X outward)
  addWallSpan(wallMinX, wallNorthZ, wallMinX, wallSouthZ, -PI / 2);
  addWallSpan(wallMaxX, wallNorthZ, wallMaxX, wallSouthZ, PI / 2);

  // 4 Sculpted Round Corner Watchtowers with terracotta shingled roofs & glowing lookout lanterns
  for (const [tx, tz, tyaw] of [
    [wallMinX, wallSouthZ, PI * 0.25],
    [wallMaxX, wallSouthZ, -PI * 0.25],
    [wallMinX, wallNorthZ, PI * 0.75],
    [wallMaxX, wallNorthZ, -PI * 0.75],
  ]) {
    const ty = height(tx, tz);
    glb("/assets/world/town-watchtower.glb", {
      x: tx,
      y: ty - 0.08,
      z: tz,
      yaw: tyaw,
      targetHeight: 10.2,
    });
    halo(gold, tx, ty + 7.15, tz, 2.2);
    block(tx, tz, 2.45);
  }

  // Grand Arched South Town Gatehouse at (0, -22) — auto-upgrades to town-gatehouse.glb!
  const gateY = height(0, wallSouthZ);
  const gateFallback = moving("town_south_gatehouse", 0, gateY, wallSouthZ, () => {
    for (const s of [-1, 1]) {
      box(stone, s * 4.55, 2.65, 0, 2.25, 5.3, 2.6, art.stone);
      box(0xd9ccb2, s * 4.55, 5.42, 0, 2.52, 0.32, 2.82, art.stone);
      // Swung-open oak double gate doors welcoming explorers
      box(timber, s * 3.25, 1.85, -0.95, 0.24, 3.55, 1.9, art.wood);
      box(dark, s * 3.25, 1.05, -0.95, 0.3, 0.16, 1.94);
      box(dark, s * 3.25, 2.55, -0.95, 0.3, 0.16, 1.94);
      lantern(zone, s * 3.55, 3.55, 1.48);
      lantern(zone, s * 3.55, 3.55, -1.48);
      // Emerald-and-gold Institute pennant poles atop the gatehouse
      round(timber, s * 4.55, 6.8, 0, 0.1, 2.8, art.wood);
      box(0x2d7b54, s * 4.55 + s * 0.72, 7.6, 0, 1.4, 0.62, 0.08, art.paint);
      box(gold, s * 4.55 + s * 0.72, 7.6, 0.06, 0.34, 0.34, 0.04, art.paint);
    }
    // Overhead masonry arch lintel & crenellations
    box(stone, 0, 4.95, 0, 8.9, 1.65, 2.45, art.stone);
    box(0xd9ccb2, 0, 5.88, 0, 9.2, 0.28, 2.68, art.stone);
    for (let m = -3; m <= 3; m++) {
      box(m % 2 === 0 ? 0xd9ccb2 : stone, m * 1.25, 6.38, 0.95, 0.72, 0.78, 0.56, art.stone);
      box(m % 2 === 0 ? 0xd9ccb2 : stone, m * 1.25, 6.38, -0.95, 0.72, 0.78, 0.56, art.stone);
    }
    // Brass Institute compass emblem on the gate keystone
    ring(gold, 0, 4.95, 1.32, 0.62, art.paint, true);
    ring(gold, 0, 4.95, -1.32, 0.62, art.paint, true);
  });
  block(-4.6, wallSouthZ, 1.35);
  block(4.6, wallSouthZ, 1.35);
  void spawnWorldGlbInstance("/assets/world/town-gatehouse.glb", {
    x: 0,
    y: gateY,
    z: wallSouthZ,
    yaw: 0,
    targetHeight: 8.6,
  }).then((glb) => {
    if (!glb) return;
    enqueueWorldMount(() => {
      if (!gateFallback.parent) return;
      gateFallback.parent.add(glb);
      gateFallback.visible = false;
    });
  });

  // Sightline-blocking lush pine grove & mossy boulders just outside the South Wall (z = -18..-13)
  // so players standing inside Beacon Town look through the South Gate into a scenic wooded lane
  // and CANNOT see wild Wildlings right outside town!
  const southScreen: Array<[number, number, number]> = [
    [-26, -16, 1.25], [-19, -15, 1.35], [-13, -17, 1.2], [-8.5, -16, 1.15],
    [8.5, -16, 1.15], [13.5, -17, 1.25], [19.5, -15, 1.3], [25.5, -16, 1.2],
    [-11, -13, 1.1], [11.5, -13, 1.15], [-6.8, -11.5, 1.05], [7.2, -11.5, 1.05],
  ];
  for (const [px, pz, sc] of southScreen) {
    const py = height(px, pz);
    glb("/assets/world/pine-tree.glb", {
      x: px,
      y: py - 0.14,
      z: pz,
      yaw: px * 0.7,
      targetHeight: 7.4 * sc,
    });
    block(px, pz, 0.9 * sc);
  }
  glb("/assets/world/grand-compass-plaza.glb", {
    x: 0, y: plazaFloor, z: compassPlaza.z, targetWidth: 2 * compassPlaza.radius,
  });
  glb("/assets/world/field-atlas-plaza.glb", {
    x: 0, y: plazaFloor, z: atlasPlaza.z, targetWidth: 2 * atlasPlaza.radius,
  });
  for (const id of BADGE_ORDER) {
    const { x, z } = compassOffset(id);
    block(x, compassPlaza.z + z, 0.64);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    block(sin(a) * 3.15, atlasPlaza.z - cos(a) * 3.15, 0.6);
  }
  for (const s of [-1, 1])
    for (const z of [-44, -36, -29]) {
      const x = 6 * s;
      const ly = height(x, z);
      glb("/assets/world/town-lamppost.glb", {
        x,
        y: ly - 0.02,
        z,
        yaw: s < 0 ? PI / 2 : -PI / 2,
        targetHeight: 4.15,
      });
      const light = halo(gold, x - s * 0.62, ly + 3.05, z, 1.75);
      ticks.push(() => {
        const t = art.wind.value;
        light.scale.setScalar(1.2 + art.dusk.value * (.44 + .16 * sin(7 * t + z) + .09 * cos(13 * t + s)));
      });
      if (z === -29) {
        round(timber, x, ly + 4.04, z, .063, .62);
        part("gem", art.lit, gold, x, ly + 4.39, z, .13, .18, .13);
      }
      block(x, z, 0.65);
    }
  fence(zone, -29, -37, 2, 0, 7);
  fence(zone, -29, -27, 2, 0, 7, 3);
  for (const x of [-29, -15]) fence(zone, x, -37, 0, 2, 5);
  box(gold, -27, 0.96, -35, 2.3, 1.23, 1.6, art.leaf);
  for (const x of [-27.65, -26.35]) box(timber, x, 0.96, -35, 0.12, 1.32, 1.68);
  box(timber, -17, 0.72, -32, 1, 0.76, 3);
  box(0x6cdedd, -17, 1.12, -32, 0.86, 0.04, 2.8, art.paint);
  const craft = moving("Craft Bench", CRAFT_BENCH.x, 0.35, CRAFT_BENCH.z, () => {
    const oak = 0xc78042, walnut = 0x643525, iron = 0x536585;
    for (const side of [-1, 1]) {
      const x = side * 1.38;
      for (const z of [-0.55, 0.55]) {
        box(walnut, x, 0.45, z, 0.22, 1, 0.22);
        box(gold, x, 0.15, z, 0.24, 0.09, 0.24, art.paint);
      }
      box(walnut, x, 1.68, -0.56, 0.18, 1.46, 0.2);
      box(gold, x, 2.4, -0.56, 0.22, 0.1, 0.24, art.paint);
      box(teal, side * 0.62, 0.72, 0, 1.19, 0.32, 1.22, art.paint);
      box(gold, side * 0.62, 0.72, 0.65, 0.29, 0.08, 0.1, art.paint);
    }
    box(walnut, 0, 0.5, 0, 2.8, 0.1, 1.25);
    for (const z of [-0.5, 0, 0.5]) box(oak, 0, 0.98, z, 3.3, 0.2, 0.48);
    for (const y of [1.46, 1.8, 2.14]) box(0x925033, 0, y, -0.57, 2.7, 0.32, 0.12);
    ring(gold, 0, 1.82, -0.45, 0.4, art.paint, true);
    part("gem", art.jewel, 0x59ffcc, 0, 1.82, -0.36, 0.24, 0.34, 0.18);
    halo(0x79ffe8, 0, 1.82, -0.3, 0.87);
    // Hanging mallet and tongs above the recipe book.
    line(oak, [-1.04, 1.45, -0.39], [-0.86, 2.1, -0.39], 0.064);
    box(iron, -0.86, 2.04, -0.38, 0.58, 0.23, 0.22, art.paint, -0.27);
    for (const s of [-1, 1]) {
      line(iron, [0.9 + s * 0.17, 1.46, -0.4], [0.9 - s * 0.1, 2.11, -0.4], 0.047);
      box(ruby, s * 0.26, 1.11, 0.23, 0.53, 0.05, 0.69, art.paint);
      box(ivory, s * 0.24, 1.16, 0.23, 0.48, 0.07, 0.62, art.paint, s * 0.09);
    }
    for (const [x, color] of [[-1.23, ruby], [-0.84, gold], [1.18, teal]]) {
      part("rock", art.jewel, color, x, 1.26, 0.16, 0.19, 0.2, 0.19);
      round(color, x, 1.45, 0.16, 0.085, 0.16, art.jewel);
      round(oak, x, 1.55, 0.16, 0.09, 0.08, art.wood);
    }
    for (const z of [-9, -1, 6])
      for (let i = 0; i < 18; i++) {
        const y = (t: number) => 3.38 - 0.79 * sin((PI * t) / 18);
        line(timber, [4 + (i * 2) / 3, y(i), z], [4 + ((i + 1) * 2) / 3, y(i + 1), z], 0.027);
        part(
          "cone",
          art.paint,
          [0xed6643, gold, teal, ivory][i % 4],
          4 + ((i + 0.5) * 2) / 3,
          y(i) - 0.29,
          z,
          0.29,
          0.6,
          0.055,
          0,
          0,
          PI,
        );
      }
  });
  const pier = moving("Harbor Pier", 10, 0.35, -30, () => {
    round(timber, 0, 1.35, 0, 0.16, 2.7, art.wood);
    box(teal, 0, 1.92, 0, 2.65, 0.85, 0.2, art.paint);
    part("plane", art.sign, 0xffffff, 0, 1.92, 0.11, 2.52, 0.75, 1);
    for (const x of [-1.1, 1.1]) lantern(zone, x, 2.35, 0, 0x66ffff);
    for (const x of [-16, -4]) for (const z of [-14, -6, 1]) lantern(zone, x + 0.52, 2.65, z, 0x65faff);
  });
  story.push((p) => {
    craft.visible = isCompassBadgeActivated("badge_sunleaf", p);
    if (craft.visible) for (const dx of [-1, 0, 1]) block(CRAFT_BENCH.x + dx, CRAFT_BENCH.z, 0.72);
    pier.visible = isCompassBadgeActivated("badge_tidecrest", p);
  });
}

function meadow(zone: Zone) {
  const {
    height,
    art,
    kit: { part, box, round, line, at, moving, ring, glb },
    rng,
    ticks,
    story,
    block,
  } = zone;
  // Sculpted mossy downed logs (Pippa's satchel landmark + scenic valley logs!)
  const fallenLogs: Array<[number, number, number, number]> = [
    [-72, -4.4, 0.08, 6.2],
    [-102, 26, -0.52, 5.4],
    [38, 162, 0.72, 5.8],
    [118, 148, -0.35, 5.2],
  ];
  for (const [lx, lz, lyaw, lwidth] of fallenLogs) {
    const ly = height(lx, lz);
    glb("/assets/world/downed-log.glb", {
      x: lx,
      y: ly - 0.08,
      z: lz,
      yaw: lyaw,
      targetWidth: lwidth,
      targetHeight: lwidth * 0.34,
    });
    const dx = cos(lyaw),
      dz = -sin(lyaw);
    for (let s = -2; s <= 2; s++) block(lx + dx * s * 1.1, lz + dz * s * 1.1, 0.72);
  }
  // Pebble Pond & continuous Pebblebrook River (z = -108..318) shorelines: river stones + marsh reeds & lily pads!
  for (let i = 0; i < 460; i++) {
    const a = i * 2.4,
      pondSide = i < 130;
    const z = pondSide ? 36 + sin(a) * 14.4 : -108 + rng() * 426;
    const x = pondSide
      ? -56 + cos(a) * 18.3
      : creek(z) + (i % 2 ? 1 : -1) * (5.3 + 0.65 * sin(0.22 * z));
    if (abs(z - 142) < 6.5) continue;
    const y = height(x, z),
      r = 0.18 + rng() * 0.36;
    part("rock", art.stone, i % 3 ? stone : ivory, x, y, z, r, r * 0.68, r * 0.85, 0.24, a);
    if (i % 4 === 0) {
      glb("/assets/world/water-reeds.glb", {
        x,
        y: y - 0.12,
        z,
        yaw: a * 1.7,
        targetHeight: 1.35 + rng() * 0.55,
      });
    }
    if (pondSide && i % 4 === 0) {
      const frac = 0.52 + rng() * 0.3;
      const u = -56 + (x + 56) * frac,
        v = 36 + (z - 36) * frac;
      glb("/assets/world/lily-pad.glb", {
        x: u,
        y: 0.02,
        z: v,
        yaw: a * 2.1,
        targetHeight: 0.42 + rng() * 0.22,
      });
    }
  }
  // Keep the steep faces inside the river boundary and follow the bends with their long axis.
  for (const s of [-1, 1]) {
    for (let z = -108; z <= 318; z += 2.6 + 0.6 * sin(z * 3)) {
      if (abs(z - 142) < 5.6 || (s < 0 && springs.some((v) => abs(z - v) < 3))) continue;
      const bankX = (v: number) => creek(v) + s * (5.2 + 0.72 * sin(v * 0.22));
      const x = bankX(z) - s * 0.86;
      const yaw = Math.atan((bankX(z + 1) - bankX(z - 1)) / 2);
      const h = 0.78 + 0.33 * sin(z * 1.7 + s) + 0.21 * cos(z * 0.53);
      const span = 1.74 + 0.42 * cos(z + s);
      part("rock", art.stone, h > 0.9 ? 0x576765 : 0x718380, x, 0, z, 1.04, h, span, 0, yaw);
      part("rock", art.leaf, h > 0.9 ? moss : 0x599449, x + s * 0.12, h * 0.79, z,
        0.97, 0.19 + h * 0.1, span * 0.89, 0, yaw);
    }
  }
  // Flowering shallows and rushes around the pond; leave the central view open.
  for (let i = 0; i < 37; i++) {
    const a = i * 2.4, x = -56 + 16.8 * cos(a), z = 36 + 12.8 * sin(a);
    if (height(x, z) > .02) continue;
    for (let j = 0; j < 4; j++) {
      const u = x + sin(9 * j) * .27, v = z + cos(9 * j) * .26;
      const h = .65 + .24 * cos(i + j * 2);
      part("gem", art.leaf, 0x83ac43, u, .14, v, .085, h, .064, .22 * sin(j), a, .32 * cos(j));
      if (j === 0) {
        round(0x749044, u, .33, v, .025, 1.24);
        round(0x9f522b, u, .95, v, .063, .32);
      }
    }
    const px = -56 + 14.6 * cos(a), pz = 36 + 11.8 * sin(a);
    part("rock", art.leaf, 0x398960, px, .048, pz, .41, .046, .32, 0, a);
    for (let j = 0; j < 6; j++) {
      const b = j * PI / 3;
      part("gem", art.paint, j % 2 ? 0xff91af : 0xffdddc, px + .09 * sin(b), .162,
        pz + .09 * cos(b), .083, .16, .082, .84, b);
    }
    part("gem", art.lit, gold, px, .19, pz, .072, .09, .072);
  }
  // Twin springs on the west bank, clear of the bridge and its approaches.
  for (const springZ of springs) {
    const lip = creek(springZ) - 4.9;
    for (let j = -2; j <= 2; j++) {
      const h = abs(j) === 2 ? 2.08 : 1.42;
      const x = lip - .97 - .16 * sin(j), z = springZ + j * .91;
      part("rock", art.stone, 0x647a76, x, .21, z, 1.52, h, 1.13, .07, j);
      part("rock", art.leaf, moss, x - .33, .21 + h * .84, z, 1.24, .29, .91, 0, j);
    }
    for (const s of [-1, 1]) {
      part("rock", art.stone, 0x4c6666, lip + 1.27, .12, springZ + s * 1.28, .78, .53, .65);
    }
  }
  // Grand Pebblebrook Stone Arch Bridge (x in [48, 76], z = 142) with sealed stone parapet colliders
  for (let i = 0; i < 56; i++) {
    const x = 48.25 + i * 0.5,
      y = bridgeY(x);
    box(
      i % 3 ? stone : ivory,
      x,
      y - 0.17,
      142,
      0.52,
      0.34,
      7.0,
      art.stone,
      bridgeY(x + 0.5) - bridgeY(x - 0.5),
    );
    for (const s of [-1, 1]) {
      const z = 142 + s * 3.35;
      const slope = Math.atan(bridgeY(x + 0.5) - bridgeY(x - 0.5));
      box(i % 3 ? 0x998e7d : stone, x, y + 0.28, z, 0.505, 0.62, 0.45, art.stone, slope);
      box(0xffdfae, x, y + 0.64, z, 0.515, 0.15, 0.59, art.stone, slope);
      box(0x796c62, x, y - 0.34, z, 0.53, 0.38, 0.55, art.stone, slope);
      if (i % 8 === 4) {
        box(stone, x, y + 0.24, z, 0.75, 1.34, 0.68, art.stone);
        box(ivory, x, y + 0.95, z, 0.88, 0.17, 0.8, art.stone);
        for (const side of [-1, 1])
          part("gem", art.paint, teal, x, y + 0.49, z + side * 0.34, 0.19, 0.32, 0.065);
      }
    }
  }
  // Solid stone side-parapet colliders along z = 138.3 and z = 145.7 (x = 48.5..75.5) to keep crossings on the deck
  for (let x = 48.5; x <= 75.5; x += 0.75) {
    block(x, 138.3, 0.52);
    block(x, 145.7, 0.52);
  }
  for (const x of [48, 76])
    for (const z of [138.6, 145.4]) {
      round(stone, x, 1.06, z, 0.54, 2.08, art.stone, "taper");
      round(0x766658, x, 0.52, z, 0.65, 0.43);
      round(teal, x, 1.83, z, 0.43, 0.32, art.paint);
      round(gold, x, 1.99, z, 0.48, 0.09, art.paint);
      round(ivory, x, 2.14, z, 0.61, 0.23);
      lantern(zone, x, 2.3, z);
      block(x, z, 0.6);
    }
  const millY = height(168, 96);
  const millTowerFallback = moving("old_windmill_tower", 168, millY, 96, () => {
    round(ivory, 0, 4, 0, 3.18, 8, art.stone, "taper");
    for (let j = 0; j < 4; j++) round(timber, 0, j * 2.4 + 0.45, 0, 3.25 - j * 0.32, 0.24, art.wood);
    round(ruby, 0, 9.52, 0, 3.1, 3.5, art.stone, "cone");
    round(gold, 0, 11.36, 0, 0.21, 0.48, art.lit);
    box(timber, 0, 1.44, 3, 1.68, 2.87, 0.45);
    for (const h of [0.58, 2.24]) box(dark, 0, h, 3.24, 1.65, 0.14, 0.08);
    box(gold, 0.48, 1.32, 3.36, 0.16, 0.15, 0.17, art.paint);
    box(ruby, 0, 3.07, 3.08, 2.51, 0.19, 1.32, art.stone);
    for (const s of [-1, 1]) {
      box(gold, s * 1.29, 4.25, 2.22, 0.72, 1, 0.19, art.lit);
      box(dark, s * 1.29, 4.25, 2.33, 0.09, 1, 0.09);
    }
    line(dark, [0, 7, 1.6], [0, 7, 3.82], 0.44);
  });
  millTowerFallback.rotation.y = -0.28;
  void spawnWorldGlbInstance("/assets/world/old-windmill.glb", {
    x: 168,
    y: millY,
    z: 96,
    yaw: -0.28,
    targetHeight: 11.8,
  }).then((glbObj) => {
    if (!glbObj) return;
    enqueueWorldMount(() => {
      if (!millTowerFallback.parent) return;
      millTowerFallback.parent.add(glbObj);
      millTowerFallback.visible = false;
    });
  });
  at(168, millY, 96, -0.28, () => {
    const rotor = moving("Mill sails", 0, 7, 3.72, () => {
      for (let j = 0; j < 4; j++)
        at(
          0,
          0,
          0,
          0,
          () => {
            box(timber, 0, 2.96, 0, 0.21, 6.07, 0.19);
            box(ivory, 0.68, 3.79, 0, 1.21, 4.22, 0.085, art.paint);
            for (let i = 0; i < 7; i++) box(timber, 0.68, 1.68 + i * 0.7, 0.07, 1.44, 0.083, 0.09);
            box(ruby, 0.66, 5.54, 0.055, 1.22, 0.28, 0.05, art.paint);
          },
          (j * PI) / 2,
        );
      ring(gold, 0, 0, 0.29, 0.51, art.paint, true);
    });
    rotor.rotation.z = 0.34;
    const flags = moving("Stray Crown", 0, 0, 0, () => {
      for (const s of [-1, 1]) banner(zone, 1.97 * s, 2.83, 2.49);
    });
    story.push((p) => (flags.visible = !p.storyFlags.includes("r1_mill_cleared")));
    ticks.push((dt) => {
      if (!flags.visible) rotor.rotation.z += dt * 0.34;
    });
  });
  block(168, 96, 3.2);
  // Sealed Old Windmill Paddock Compound [150..188, 86..114] with the single locked entrance at gate_r1_windmill (150, 105)
  zone.reserved.push({ x: 150, z: 105, r: 6.5 });
  fencePolyline(zone, [
    [150, 100.6],
    [150, 86],
    [188, 86],
    [188, 114],
    [150, 114],
    [150, 109.4],
  ]);
  for (const [cx, cz] of [
    [150, 86],
    [188, 86],
    [188, 114],
    [150, 114],
  ]) {
    glb("/assets/world/mossy-boulder.glb", {
      x: cx,
      y: height(cx, cz) - 0.14,
      z: cz,
      yaw: cx * 0.1 + cz * 0.2,
      targetHeight: 1.55,
    });
  }
  for (let i = 0; i < 180; i++) {
    const x = 172 + rng() * 14,
      z = 88 + rng() * 18,
      y = height(x, z);
    round(0xd39d37, x, y + 0.44, z, 0.048, 0.9, art.paint);
    part("gem", art.paint, gold, x, y + 0.96, z, 0.13, 0.38, 0.13, 0, 0, 0.28);
  }
  // Layered ochre shelves at the ridge skyline, beyond the playable path.
  for (let i = 0; i < 14; i++) {
    const z = 54 - i * 7, x = 272 + 3 * cos(i), rise = 23 + 9 * sin(i * 1.45);
    for (let j = 0; j < 4; j++) {
      const r = 7.5 - j * 1.15;
      part("taper", art.stone, [0x975144, 0xd77b47, 0xab5540, 0xffbd6a][j],
        x, 2 + j * rise * .39, z, r, rise * .48, r * .94, 0, i, .085 * sin(i));
    }
  }
  // Sunstone Ridge stepping stones & terracotta boulders ascending north toward Moss Courtyard
  for (let i = 0; i < 24; i++) {
    const z = 44 - i * 3.1,
      x = 140 + i * 0.85;
    box(0xd8864f, x, height(x, z) - 0.14, z, 3.6, 0.36, 0.9, art.stone, 0, -0.3);
    for (const s of [-1, 1]) {
      const a = x + s * (7.2 + rng() * 5.5);
      if (zone.reserved.some((p) => hypot(p.x - a, p.z - z) < 4.5)) continue;
      glb("/assets/world/mossy-boulder.glb", {
        x: a,
        y: height(a, z) - 0.12,
        z,
        yaw: i * 1.9,
        targetHeight: 1.75 + rng() * 1.05,
        color: i % 2 ? 0xf2c596 : 0xe8a97b,
      });
      for (let band = 0; band < 3; band++) {
        const r = 1.81 - band * .21;
        part("rock", art.stone, [0x934838, 0xd5743a, 0xffc172][band], a, height(a,z) + band * .43,
          z, r, .46, r * .91, .02, i * 1.9, .12);
      }
      block(a, z, 1.85);
    }
  }
}

const COASTAL_ARCHES = [
  [-48, -50, 0.15],
  [-44, 68, -0.18],
] as const;

function saltpray(zone: Zone) {
  const {
    kit: { box, line, round, part, moving, halo, glb },
    height,
    art,
    story,
    ticks,
    block,
  } = zone;

  // =========================================================================
  // DISTRICT 1: SALTPRAY POST (Safe Harbor Town, x: -156..-88, z: -28..38)
  // =========================================================================
  lodge(zone, -142, -16, 0.45, 0x328ea7);
  lodge(zone, -112, -18, -0.42, 0xed6e4a);
  lodge(zone, -136, 26, 2.65, 0x3c8f7d);
  cart(zone, -105, 19);

  // Stagger the warm paving around the fire, with a darker quay edge on each plank run.
  const plazaY = height(-122, 8);
  const pavers = [0xd8a06c, 0xe9bd87, 0xffd69b, 0xd99868, 0xf2c995];
  for (let row = -9; row <= 9; row++) {
    for (let col = -7; col <= 7; col++) {
      const dx = col * 1.18 + (row & 1) * 0.59, dz = row * 0.86;
      const r = hypot(dx, dz);
      if (r > 8.3) continue;
      const tint = r > 7.5 || abs(r - 2.8) < 0.42 ? 0xb86b49 : pavers[(col + 2 * row + 25) % 5];
      box(tint, -122 + dx, plazaY - 0.034, 8 + dz, 1.14, 0.11, 0.82, art.stone);
    }
  }
  for (const [start, end] of [[-149, -130], [-114, -88]]) {
    for (let x = start + 0.25; x < end; x += 0.5)
      box(sin(x * 9) > 0 ? 0xb57d59 : 0xd9a677, x, plazaY - 0.04, 6, 0.48, 0.14, 4.6);
    for (const s of [-1, 1])
      box(0x83523e, (start + end) / 2, plazaY, 6 + s * 2.31, end - start, 0.13, 0.19);
  }

  // Timber harbor perimeter fences enclosing x in [-156, -88], z in [-28, 38]
  fence(zone, -156, -28, 4, 0, 17); // North fence (-156..-88)
  fence(zone, -156, 38, 4, 0, 17); // South fence (-156..-88)
  fence(zone, -156, -28, 0, 4.125, 16); // West fence (-28..38)
  fence(zone, -88, -28, 0, 4, 7); // East fence north of Town Gate (-28..0)
  fence(zone, -88, 12, 0, 26 / 6, 6); // East fence south of Town Gate (12..38)

  // Arched Harbor Town Gate opening east onto Shellwind Beach at (-88, 6)
  const gateY = height(-88, 6);
  glb("/assets/world/coastal-town-gate.glb", {
    x: -88, y: gateY - 0.08, z: 6, yaw: PI / 2, targetWidth: 12.8,
  });
  for (const s of [-1, 1]) {
    block(-88, 6 + s * 4.6, 0.95);
    halo(gold, -88.05, gateY + 4.64, 6 + s * 5.44, 2.1);
  }

  // Harbor lane lantern garlands inside Saltpray Post (north edge of the main lane)
  const garlandXs = [-144, -132, -120, -108, -96];
  for (let idx = 0; idx < garlandXs.length; idx++) {
    const gx = garlandXs[idx]!;
    const gy = height(gx, 1.5);
    line(timber, [gx, gy, 1.5], [gx, gy + 4.2, 1.5], 0.14);
    line(ivory, [gx, gy + 2.7, 1.5], [gx, gy + 2, 1.94], 0.034);
    part("rock", art.paint, ruby, gx, gy + 1.78, 1.94, 0.25, 0.4, 0.25);
    round(ivory, gx, gy + 1.78, 1.94, 0.25, 0.15, art.paint);
    block(gx, 1.5, 0.35);
    if (idx + 1 < garlandXs.length) {
      const nx = garlandXs[idx + 1]!;
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps,
          t1 = (i + 1) / steps;
        const h0 = gy + 4.15 - 0.72 * sin(PI * t0);
        const h1 = gy + 4.15 - 0.72 * sin(PI * t1);
        line(ivory, [lerp(gx, nx, t0), h0, 1.5], [lerp(gx, nx, t1), h1, 1.5], 0.048);
        if (i === 2 || i === 4) lantern(zone, lerp(gx, nx, t0), h0 - 0.75, 1.5);
        else if (i > 0) {
          const fx = lerp(gx, nx, t0);
          box([ruby, teal, gold][(idx + i) % 3], fx, h0 - 0.43, 1.5, 0.86, 1, 0.045, art.paint);
          box(ivory, fx, h0 - 0.55, 1.5, 0.87, 0.17, 0.06, art.paint);
        }
      }
    }
  }

  // Harbor supply crates & driftglass baskets inside Saltpray Post & Smuggler's Tidecave
  for (const [x, z] of [
    [-147, -11],
    [-118, -13],
    [-142, 20],
    [-101, 22],
    [-93, -3],
    [134, 70],
    [135, 70],
    [136, 70],
    [114, 72],
  ]) {
    crate(zone, x, height(x, z), z);
    block(x, z, 0.62);
    if (x === -147 || x === 135) crate(zone, x, height(x, z) + 0.91, z);
    else if (x < 0)
      for (let i = -1; i <= 1; i++)
        part("gem", art.paint, 0x8fe2de, x + i * 0.26, height(x, z) + 1, z, 0.13, 0.14, 0.48);
  }

  // =========================================================================
  // DISTRICT 2: SHELLWIND BEACH & COASTAL DUNES (x: -80..-12, z: -96..104)
  // =========================================================================
  // Bleached driftwood logs scattered across Shellwind Beach & Coral Strand
  for (const [lx, lz, lyaw, lw] of [
    [-38, -22, 0.42, 5.6],
    [-28, -68, -0.35, 5.8],
    [-54, 48, 0.28, 6.2],
    [-30, 82, -0.58, 5.4],
    [-70, 14, 0.85, 5.0],
  ]) {
    glb("/assets/world/downed-log.glb", {
      x: lx,
      y: height(lx, lz) - 0.08,
      z: lz,
      yaw: lyaw,
      targetWidth: lw,
      targetHeight: lw * 0.32,
      color: 0xe6dbc8,
    });
    block(lx, lz, 0.95);
  }

  // Scenic coastal rock arches framing the North Sea-Glass Dunes & South Coral Strand
  for (const [ax, az, yaw] of COASTAL_ARCHES) {
    const ay = height(ax, az);
    glb("/assets/world/coastal-rock-arch.glb", {
      x: ax, y: ay - 0.14, z: az, yaw, targetWidth: 14,
    });
    // Preserve the original tree exclusion radius (1.85 + 3.2) with the 2.2 reserved margin.
    for (const dx of [-5, 5]) zone.reserved.push({ x: ax + dx, z: az, r: 2.85 });
  }

  // Pierhead lamps face the Main Pier entrance.
  for (const s of [-1, 1]) {
    const z = 6 + s * 3.4;
    glb("/assets/world/town-lamppost.glb", {
      x: -11, y: height(-11, z) - 0.02, z, yaw: s < 0 ? 0 : PI, targetHeight: 3.4,
    });
    block(-11, z, 0.42);
  }

  // =========================================================================
  // DISTRICT 3: FISHING PIER, 5 SEA STACKS & SMUGGLER'S TIDECAVE
  // =========================================================================
  // Chalk rim boulders hugging all 5 walkable Sea Stacks
  for (const [x, z, r] of [
    [16, 6, 9.2],
    [44, 6, 9.8],
    [72, 6, 8.8],
    [44, 58, 11.4],
    [72, -48, 11.6],
  ]) {
    for (let i = 0; i < 20; i++) {
      const a = (i * PI) / 10,
        u = x + r * 0.84 * cos(a),
        v = z + r * 0.84 * sin(a);
      if (onDeck(u, v) || coastFloor(u, v) > 0.86) continue;
      part("rock", art.stone, i % 2 ? ivory : 0xe9e0cd, u, -0.22, v, r * 0.21, 1.12, r * 0.18, 0.1, a);
    }
  }

  // Long planked Fishing Pier & Causeway decks (Main Pier + South & North Branches)
  for (const [x, end, z, last] of decks) {
    const horizontal = x !== end,
      n = end - x + last - z;
    for (let i = 0; i < n; i++) {
      const a = x + (horizontal ? i + 0.5 : 0),
        b = z + (horizontal ? 0 : i + 0.5);
      if (!horizontal && abs(b - 6) < 2.85) continue;
      box(
        i % 3 ? 0xe6a366 : 0xc78956,
        a,
        0.985,
        b,
        horizontal ? 0.96 : 5.7,
        0.27,
        horizontal ? 5.7 : 0.96,
      );
      if (i % 4) continue;
      for (const side of [-1, 1]) {
        const u = a + (horizontal ? 0 : side * 2.72),
          v = b + (horizontal ? side * 2.72 : 0);
        // Keep sea-stack intersections & islet approaches unobstructed
        if (
          (horizontal && (abs(u - 16) < 5.5 || abs(u - 44) < 6.0 || abs(u - 72) < 5.5)) ||
          (!horizontal && x === 44 && (b < 14 || b > 50)) ||
          (!horizontal && x === 72 && (b > -2 || b < -40))
        )
          continue;
        round(timber, u, 0.38, v, 0.17, 3.36, art.wood);
        round(ivory, u, 1.82, v, 0.19, 0.13, art.paint);
        if (i % 12 === 0) lantern(zone, u, 2.04, v);
        if (i + 4 >= n) continue;
        for (let j = 0; j < 4; j++) {
          const anchor = (k: number): XYZ => [
            u + (horizontal ? k : 0),
            1.85 - 0.26 * sin((k * PI) / 4),
            v + (horizontal ? 0 : k),
          ];
          line(ivory, anchor(j), anchor(j + 1), 0.052, art.wood);
        }
      }
    }
  }

  // Caustic ribbons on the Smuggler's Tidecave sea-arch at (124, 66)
  const wetStone = art.stone.clone();
  wetStone.onBeforeCompile = (shader) => {
    shader.uniforms.tide = art.wind;
    shader.vertexShader =
      "varying vec3 rockPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      rockPos = (instanceMatrix * vec4(position,1.)).xyz;`,
      );
    shader.fragmentShader =
      "varying vec3 rockPos; uniform float tide;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
      float u = dot(rockPos.xz,vec2(2.1,1.3));
      float arc = sin(rockPos.y*5.+sin(u+tide)+.6*sin(u*1.8-tide*1.3)+tide);
      float shimmer = sin(rockPos.y*3.8-u*.63+sin(u*.7+tide*1.5)-tide);
      float light = smoothstep(.49,1.,arc*.64+shimmer*.36)*(1.-smoothstep(1.,6.5,rockPos.y));
      totalEmissiveRadiance += vec3(.02,.69,.83)*(.06+light*.36);`,
      );
  };
  attachCameraOcclusionFade(wetStone);
  zone.cleanup.push(() => wetStone.dispose());
  for (const s of [-1, 1])
    for (let i = 0; i < 17; i++) {
      const z = 62 + i * 0.72,
        x = 124 + s * (5.2 + 0.46 * sin(i * 4));
      const y = height(x, z),
        h = 0.57 + 0.34 * sin(i * 9);
      part("gem", art.paint, 0x297888, x, y + h * 0.45, z, 0.091, h * 0.75, 0.086, 0, i, 0.19);
      part("rock", art.jewel, i % 2 ? 0x50ffd6 : 0x8fb9ff, x, y + h, z, 0.32, 0.16, 0.31, 0.16, i);
      part("gem", art.jewel, 0xcaffff, x - s * 0.13, y + h + 0.09, z, 0.081, 0.061, 0.068);
    }
  // Carve the Smuggler's Tidecave arch at (124, 66) leaving the path to the Prism wide open
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const x = 124 + s * (7.2 - j * 0.92),
        y = 1 + j * 1.7;
      part("rock", wetStone, j % 2 ? 0x466475 : 0x586879, x, y, 66, 2.55, 2.54, 3.3, 0.15, j, s * 0.32);
    }
    block(124 + s * 7.2, 66, 2.55);
  }
  part("rock", wetStone, 0x516472, 124, 9.2, 66, 4.9, 2.65, 3.5);
  part("rock", art.leaf, moss, 124, 11.0, 66, 5.1, 1.15, 3.35);

  // Lighthouse Prism & Stray Crown banners inside Smuggler's Tidecave at (124, 76)
  const prismY = height(124, 76);
  const loot = moving("Lighthouse Prism", 124, prismY, 76, () => {
    part("gem", art.jewel, gold, 0, 2.05, 0, 0.56, 0.89, 0.56);
    halo(gold, 0, 2, 0, 3.5);
    for (const s of [-1, 1]) banner(zone, s * 4.2, 4, -7.2);
  });
  round(stone, 124, prismY + 0.65, 76, 0.79, 1.34, art.stone, "taper");
  story.push((p) => (loot.visible = !p.storyFlags.includes("r2_prism_recovered")));

  // Moored Stray Crown Skiff floating in the southern Smuggler's Tidecave bay at (124, 96)
  const skiffFallback = moving("skiff_body", 0, 0, 0, () => {
    part("rock", art.wood, timber, 0, 0.25, 0, 3.45, 0.93, 1.53);
    part("rock", art.wood, dark, 0, 0.69, 0, 3.08, 0.49, 1.35);
    round(timber, 0, 2.48, 0, 0.11, 3.94, art.wood);
    banner(zone, 0, 3.31, 0.13);
    for (const s of [-1, 1]) box(0xffcd77, 1.27 * s, 1.08, 0, 0.44, 0.09, 2.1);
  });
  const skiff = moving("Stray Crown skiff", 124, 0, 96, () => {});
  skiff.add(skiffFallback);
  void spawnWorldGlbInstance("/assets/world/coastal-skiff.glb", {
    x: 0,
    y: -0.1,
    z: 0,
    yaw: PI / 2,
    targetHeight: 5.4,
  }).then((glbObj) => {
    if (!glbObj) return;
    enqueueWorldMount(() => {
      if (!skiff.parent) return;
      skiff.add(glbObj);
      skiffFallback.visible = false;
    });
  });
  line(ivory, [124, height(124, 83) + 0.35, 83], [124, 0.85, 94], 0.055);
  ticks.push((_, t) => {
    skiff.position.y = 0.085 * sin(t * 1.5);
    skiff.rotation.z = 0.054 * cos(t * 1.9);
    loot.position.y = prismY + 0.12 * sin(t * 2);
  });

  // Frame the lighthouse gate without narrowing the headland trail.
  for (const s of [-1, 1]) {
    const lampX = 120 + s * 5.8;
    const pillarX = 120 + s * 6.8;
    glb("/assets/world/town-lamppost.glb", {
      x: lampX, y: height(lampX, -36) - 0.02, z: -36, yaw: -s * PI / 2, targetHeight: 3.6,
    });
    glb("/assets/world/ruin-pillar.glb", {
      x: pillarX, y: height(pillarX, -42) - 0.08, z: -42, targetHeight: 3.8,
    });
  }
}

function lighthouse(zone: Zone) {
  const {
    kit: { round, part, ring, box, line, halo, moving, glb },
    art,
    block,
    ticks,
    story,
    height,
  } = zone;
  const lhX = 134,
    lhZ = -96;
  const daisX = 134,
    daisZ = -84;
  const base = height(lhX, lhZ),
    angle = (-7 * PI) / 180;
  const dome: XYZ = [lhX - 14.4 * sin(angle), base + 14.4 * cos(angle), lhZ];
  const lens: XYZ = [lhX - 0.97, base + 12.64, lhZ - 0.25];
  const alignMirrors: Array<() => void> = [];
  block(lhX, lhZ, 3.85);
  glb("/assets/world/coastal-compass-dais.glb", {
    x: daisX, y: height(daisX, daisZ) - 0.24, z: daisZ, yaw: 0, targetWidth: 9, targetHeight: 0.92,
  });
  const lhFallback = moving("leaning_lighthouse_body", lhX, base, lhZ, () => {
    round(stone, 0, 0.42, 0, 3.14, 1.68);
    for (let i = 0; i < 6; i++) {
      round(i % 2 ? ruby : ivory, 0, 2 + i * 2, 0, 2.79 - i * 0.19, 2.04, art.stone, "disc");
      if (i % 2 === 0) box(0x4e5a60, 0, 2 + i * 2, 2.76 - i * 0.19, 0.62, 1.23, 0.2, art.paint);
    }
    box(ivory, 0, 1.65, 2.88, 1.82, 3.3, 0.63, art.stone);
    box(teal, 0, 1.58, 3.21, 1.42, 2.98, 0.15);
    box(ruby, 0, 3.3, 3.08, 2.14, 0.2, 1.23, art.paint);
    ring(gold, 0, 2.26, 3.31, 0.41, art.paint, true);
    box(gold, 0.42, 1.28, 3.37, 0.18, 0.18, 0.16, art.paint);
    for (const s of [-1, 1]) lantern(zone, s * 1.16, 1.92, 2.78);
    round(dark, 0, 13, 0, 2.72, 0.46, art.wood, "disc");
    ring(gold, 0, 14, 0, 2.55);
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      round(gold, 2.56 * sin(a), 13.51, 2.56 * cos(a), 0.064, 1.13, art.paint);
      if (i % 2 === 0) round(gold, 1.6 * sin(a), 14.38, 1.6 * cos(a), 0.092, 2.74, art.paint);
    }
    round(0x86fcff, 0, 14.4, 0, 1.58, 2.42, art.beam);
    part("gem", art.lit, gold, 0, 14.4, 0, 0.82, 1.15, 0.82);
    part("rock", art.beam, 0xa5efff, 0, 15.68, 0, 1.86, 1.23, 1.86);
    ring(gold, 0, 15.62, 0, 1.84);
    round(gold, 0, 17.23, 0, 0.22, 0.91, art.paint, "cone");
  });
  lhFallback.rotation.z = angle;
  void spawnWorldGlbInstance("/assets/world/leaning-lighthouse.glb", {
    x: lhX,
    y: base,
    z: lhZ,
    yaw: 0,
    targetHeight: 16.6,
  }).then((glb) => {
    if (!glb) return;
    enqueueWorldMount(() => {
      if (!lhFallback.parent) return;
      lhFallback.parent.add(glb);
      lhFallback.visible = false;
      sweep.position.set(...lens);
      for (const align of alignMirrors) align();
    });
  });
  // The loaded model leans in the opposite direction to the fallback.
  // Preserve the mirror puzzle: the sweep only starts once the lenses are aligned.
  const sweep = moving("Lighthouse beacon", ...dome, () => {
    halo(gold, 0, 0, 0, 10);
  });
  const cone = new THREE.CylinderGeometry(.52, 6.4, 96, 16, 12, true);
  const fade = new THREE.BufferAttribute(new Float32Array(cone.attributes.position.count * 4), 4);
  for (let i = 0; i < fade.count; i++) {
    const v = cone.attributes.uv.getY(i);
    fade.setXYZW(i, 1, .76 + .18 * v, .42 + .36 * v, v * v);
  }
  cone.setAttribute("color", fade);
  cone.rotateX(-PI / 2).translate(0, 0, 48);
  const ray = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true });
  zone.cleanup.push(() => ray.dispose());
  sweep.add(new THREE.Mesh(cone, ray));
  ticks.push(() => {
    sweep.rotation.y = art.reduced.matches ? -.73 : art.time.value * .48;
    ray.opacity = .22 + art.dusk.value * .34;
  });
  const mirrors = SANCTUM_SWITCHES.filter((s) => s.zoneId === COAST);
  story.push((p) => (sweep.visible = mirrors.every((s) => p.storyFlags.includes(s.flagId))));
  for (const { x, z, id, flagId } of mirrors) {
    const y = height(x, z);
    const mirror = moving(id, x, y - 0.04, z, () => {});
    block(x, z, 0.95);
    void spawnWorldGlbInstance("/assets/world/lighthouse-mirror-pedestal.glb", {
      x: 0, y: 0, z: 0, targetHeight: 3.15,
    }).then((model) => {
      if (!model) return;
      enqueueWorldMount(() => {
        if (mirror.parent) mirror.add(model);
      });
    });
    const beamY = y + 2.30;
    const beam = moving(flagId, x, beamY, z, () => {
      const target: XYZ = [dome[0] - x, dome[1] - beamY, dome[2] - z];
      line(0x58ffff, [0, 0, 0], target, 0.27, art.beam);
      line(0xffea8d, [0, 0, 0], target, 0.056, art.jewel);
      halo(0x6fffff, 0, 0, 0, 3.45);
    });
    alignMirrors.push(() => {
      const from = new THREE.Vector3(...dome).sub(beam.position);
      const to = new THREE.Vector3(...lens).sub(beam.position);
      beam.scale.setScalar(to.length() / from.length());
      beam.quaternion.setFromUnitVectors(from.normalize(), to.normalize());
    });
    story.push((p) => (beam.visible = p.storyFlags.includes(flagId)));
    ticks.push((dt, t) => {
      mirror.rotation.y = THREE.MathUtils.damp(
        mirror.rotation.y,
        beam.visible ? Math.atan2(sweep.position.x - x, sweep.position.z - z) : 0,
        5,
        dt,
      );
      beam.scale.x = beam.scale.y * (1 + 0.002 * sin(6 * t));
    });
  }

  // Sealed Shellwind Pierhead Jetty Wings flanking gate_r2_pier (-10.5, 6, halfWidth = 4.2) out into deep water
  // so players cannot wade around the pierhead in the shallow surf while the pier chain gate is locked.
  zone.reserved.push({ x: -10.5, z: 6, r: 5.5 });
  boulderBarrier(zone, [[-10.5, 1.9], [-10.5, -4.5], [-4.5, -4.5]], "/assets/world/coastal-boulder.glb", {
    minH: 2.0,
    maxH: 3.1,
  });
  boulderBarrier(zone, [[-10.5, 10.1], [-10.5, 16.5], [-4.5, 16.5]], "/assets/world/coastal-boulder.glb", {
    minH: 2.0,
    maxH: 3.1,
  });

  // Sealed Smuggler's Tidecave Harbor Stockade across z = 54 (west cliff x = 88 to east cliff x = 168),
  // leaving gate_r2_tidecave (118, 54, halfWidth = 5) as the sole entrance into Smuggler's Tidecave.
  zone.reserved.push({ x: 118, z: 54, r: 6.5 });
  boulderBarrier(zone, [[88, 54], [99, 54]], "/assets/world/coastal-boulder.glb", {
    minH: 2.3,
    maxH: 3.4,
  });
  fencePolyline(zone, [[98.5, 54], [113.2, 54]]);
  fencePolyline(zone, [[122.8, 54], [154.5, 54]]);
  boulderBarrier(zone, [[154, 54], [168, 54]], "/assets/world/coastal-boulder.glb", {
    minH: 2.3,
    maxH: 3.4,
  });

  // Sealed Lighthouse Precinct Wall across z = -38 (west cliff x = 88 to east cliff x = 168),
  // leaving gate_r2_lighthouse (120, -38, halfWidth = 5.2) as the sole entrance to Leaning Lighthouse Sanctum.
  zone.reserved.push({ x: 120, z: -38, r: 6.5 });
  boulderBarrier(zone, [[88, -38], [99, -38]], "/assets/world/coastal-boulder.glb", {
    minH: 2.4,
    maxH: 3.6,
  });
  fencePolyline(zone, [[98.5, -38], [115.0, -38]]);
  fencePolyline(zone, [[125.0, -38], [154.5, -38]]);
  boulderBarrier(zone, [[154, -38], [168, -38]], "/assets/world/coastal-boulder.glb", {
    minH: 2.4,
    maxH: 3.6,
  });
  for (const px of [104, 114.6, 125.4, 138, 152]) {
    glb("/assets/world/ruin-pillar.glb", {
      x: px,
      y: height(px, -38) - 0.1,
      z: -38,
      yaw: px * 0.25,
      targetHeight: 2.9,
    });
  }
}

function courtyard(zone: Zone) {
  const {
    art,
    kit: { round, ring, box, moving, halo, glb },
    height,
    block,
    story,
    ticks,
  } = zone;
  round(stone, 172, 3.32, -70, 4.4, 0.32, art.stone, "disc");
  ring(gold, 172, 3.49, -70, 4.05);
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12,
      x = 172 + 15.2 * sin(a),
      z = -62 + 14.5 * cos(a);
    if (i < 2 || i > 22 || abs(z + 62) < 3.4 || i === 8) continue;
    const h = 3.95 + 1.45 * cos(i * 4);
    glb("/assets/world/ruin-pillar.glb", {
      x,
      y: height(x, z) - 0.08,
      z,
      yaw: a,
      targetHeight: h,
    });
    block(x, z, 0.95);
    const top = height(x,z) + h - .16;
    zone.kit.part("rock", art.leaf, 0x759939, x, top, z, h * .19, .21, h * .19);
    for (let strand = 0; strand < 3; strand++) {
      const dir = a + PI + (strand - 1) * .69;
      const u = x + h * .155 * sin(dir), v = z + h * .155 * cos(dir);
      const len = h * (.36 + .22 * cos(i + strand * 23));
      zone.kit.line(0x387348, [u, top, v], [u, top - len, v], .039, art.leaf);
      for (let j = 0; j < len / .28; j++) {
        const s = j % 2 ? 1 : -1;
        zone.kit.part("gem", art.leaf, j % 3 ? 0x65a43e : 0xb2d93f, u + s * .1 * cos(dir),
          top - j * .28, v - s * .1 * sin(dir), .175, .26, .084, .18, dir, s * .62);
      }
    }
    for (let j = 1; j <= 3; j++) {
      const r = 15.1 + j;
      box(stone, 172 + r * sin(a), 3.21 + j * 0.25, -62 + r * cos(a), r * 0.265, 0.52, 1.14, art.stone, 0, a);
    }
  }
  SANCTUM_SWITCHES.filter((s) => s.zoneId === VALLEY).forEach(({ x, z, id, flagId }, i) => {
    const y = height(x, z);
    round(stone, x, y, z, 1.64, 0.18, art.stone);
    ring(0x66ffc4, x, y + 0.112, z, 1.24, art.jewel);
    for (let j = 0; j < 4; j++) box(moss, x, y + 0.119, z, 1.95, 0.05, 0.16, art.paint, 0, (j * PI) / 4);
    const rune = moving(id, x, y + 0.14, z, () => {
      ring(gold, 0, 0, 0, 1.42, art.jewel);
      for (let j = 0; j < 4; j++) box(0x79ff95, 0, 0.04, 0, 1.95, 0.05, 0.16, art.jewel, 0, (j * PI) / 4);
      halo(0x6bffa5, 0, 0.4, 0, 3.7);
    });
    const step = moving(flagId, 172, 2.45, -61 - i * 2, () => {
      box(stone, 0, -0.47, 0, 5.6, 0.94, 1.99, art.stone);
      for (const d of [-1, 1]) box(gold, d * 2.45, 0, 0, 0.09, 0.06, 1.96, art.jewel);
      ring(0x93ffb2, 0, 0.015, 0, 0.67, art.jewel);
    });
    story.push((p) => (rune.visible = p.storyFlags.includes(flagId)));
    ticks.push((dt) => {
      stoneLift[i] = clamp(stoneLift[i] + dt * (rune.visible ? 1.1 : -1.1), 0, 1);
      step.position.y = 2.45 + 0.95 * stoneLift[i];
    });
  });
}

// Giant ancient redwood landmarks shared conceptually with ZoneMinimap.ts
const CANOPY_REDWOODS: readonly (readonly [number, number, number, number])[] = [
  [-106, 94, 2.8, 26],
  [-72, 92, 2.5, 24],
  [-68, 46, 2.9, 28],
  [-26, 66, 2.6, 25],
  [-86, 22, 3.1, 30],
  [-82, -32, 2.9, 27],
  [-106, -54, 2.9, 28],
  [-62, -94, 3.0, 29],
  [-96, -24, 2.8, 27],
  [-44, -76, 2.7, 26],
  [-38, -24, 3.0, 29],
  [-16, -68, 2.8, 27],
  [2, 46, 2.7, 26],
  [4, 8, 2.9, 28],
  [19.5, 4, 2.2, 28],
  [33, 6, 2.2, 28],
  [46, 56, 2.9, 29],
  [68, 20, 2.6, 27],
  [92, 54, 3.0, 29],
  [102, 10, 3.1, 30],
  [18, -56, 2.8, 28],
  [30, -88, 3.0, 30],
  [74, -30, 2.8, 27],
  [108, -46, 2.9, 28],
];

const TREETOP_SUPPORT_ANGLES = [0.15, 0.95, 1.68, 3.1, 3.92, 4.72] as const;

function canopyZone(zone: Zone, root: THREE.Group) {
  const {
    art,
    kit: { at, box, round, ring, line, part, halo, moving, shadow, glb },
    height,
    block,
    story,
    ticks,
    rng,
  } = zone;

  const barkRed = 0x7b3b23;
  const barkDeep = 0x5c2b19;
  const plankWarm = 0xb87a46;
  const plankDark = 0x7c4a28;
  const emeraldMid = 0x2d7b47;

  function giantRedwood(x: number, z: number, r: number, h: number) {
    const y = canopyFloor(x, z);
    shadow(x, y, z, r * 3.1);
    glb("/assets/world/giant-redwood.glb", {
      x, y: y - 0.25, z, yaw: (x * 0.33 + z * 0.51) % TAU, targetHeight: h,
    });
    block(x, z, r * 0.86);
  }

  function glowMushrooms(cx: number, cz: number, count: number, withHalo: boolean) {
    const angle = cx * 0.27 + cz * 0.41;
    const clusters = count >= 7 ? 3 : count >= 6 ? 2 : 1;
    for (let i = 0; i < clusters; i++) {
      const yaw = angle + i * 2.4;
      const dist = i === 0 ? 0 : 1.4 + 0.2 * cos(yaw);
      const x = cx + cos(yaw) * dist;
      const z = cz + sin(yaw) * dist;
      const y = canopyFloor(x, z) - 0.04;
      const h = i === 0 ? 1.5 + 0.15 * sin(yaw) : 1 + 0.15 * sin(yaw);
      const bridgeY = canopyBridgeHeight(x, z);
      // Leave room for the planks and their slope in the shallow gullies.
      const targetHeight = bridgeY === null ? h : min(h, bridgeY - y - 0.25);
      glb("/assets/world/glow-mushroom-cluster.glb", { x, y, z, yaw, targetHeight });
    }
    if (withHalo) halo(0x46ffd4, cx, canopyFloor(cx, cz) + 0.65, cz, 2.3);
  }

  function rangerTent(x: number, z: number, yaw: number, canvasCol: number) {
    const y = height(x, z);
    at(x, y, z, yaw, () => {
      shadow(0, 0, 0, 2.6, 2.2);
      // Timber A-frame poles
      for (const s of [-1, 1]) {
        line(timber, [-1.55, 0, s * 1.35], [0, 2.55, s * 1.35], 0.1);
        line(timber, [1.55, 0, s * 1.35], [0, 2.55, s * 1.35], 0.1);
      }
      line(timber, [0, 2.55, -1.5], [0, 2.55, 1.5], 0.11);
      // Sloped woven canvas walls
      box(canvasCol, -0.82, 1.28, 0, 0.14, 2.75, 2.85, art.paint, -0.56);
      box(canvasCol, 0.82, 1.28, 0, 0.14, 2.75, 2.85, art.paint, 0.56);
      box(0x283a2d, 0, 1.05, -1.34, 2.35, 2.0, 0.14, art.paint);
      box(ivory, 0, 0.08, 0.2, 2.2, 0.12, 2.4, art.wood);
      lantern(zone, 0, 2.08, 1.48);
    });
    block(x, z, 1.8);
  }

  function hollowRedwoodLog(x: number, z: number, yaw: number, length: number, radius: number, walkableTunnel: boolean) {
    const y = height(x, z);
    at(x, y, z, yaw, () => {
      // Curved bark staves arching overhead so the trunk interior is genuinely hollow
      const staves = 9;
      for (let i = 0; i < staves; i++) {
        const a = -0.18 * PI + (i / (staves - 1)) * 1.36 * PI;
        const sx = cos(a) * radius;
        const sy = sin(a) * radius + radius * 0.36;
        box(
          i % 2 ? barkRed : barkDeep,
          sx,
          sy,
          0,
          radius * 0.56,
          radius * 0.34,
          length,
          art.wood,
          a - PI / 2,
        );
        if (i >= 2 && i <= 6) {
          part("rock", art.leaf, emeraldMid, sx * 1.05, sy + radius * 0.28, (i - 4) * (length * 0.16), 0.9, 0.42, 1.1, 0, i);
        }
      }
      if (walkableTunnel) {
        // Warm glowing lanterns hanging inside the hollow log archway
        lantern(zone, 0, radius * 1.18, -length * 0.36);
        lantern(zone, 0, radius * 1.18, length * 0.36);
      }
    });
    const fwdX = sin(yaw),
      fwdZ = cos(yaw);
    const rightX = cos(yaw),
      rightZ = -sin(yaw);
    if (walkableTunnel) {
      // Place colliders only along the two outer bark walls, leaving the tunnel center wide open
      for (const side of [-1, 1]) {
        for (let s = -2; s <= 2; s++) {
          const along = s * (length * 0.2);
          block(x + fwdX * along + rightX * side * (radius + 0.15), z + fwdZ * along + rightZ * side * (radius + 0.15), 0.62);
        }
      }
    } else {
      for (let s = -2; s <= 2; s++) {
        const along = s * (length * 0.2);
        block(x + fwdX * along, z + fwdZ * along, radius * 0.85);
      }
    }
  }

  function canopyDeck(cx: number, cz: number, r: number, openAngles: number[]) {
    const y = height(cx, cz);
    round(plankDark, cx, y - 0.22, cz, r + 0.35, 0.38, art.wood, "disc");
    round(plankWarm, cx, y - 0.06, cz, r, 0.14, art.wood, "disc");
    // Supporting redwood stilts under the deck perimeter
    const posts = Math.max(8, Math.round(r * 1.4));
    for (let i = 0; i < posts; i++) {
      const a = (i * TAU) / posts;
      const px = cx + cos(a) * (r - 0.25);
      const pz = cz + sin(a) * (r - 0.25);
      const groundY = canopyFloor(px, pz);
      const stiltH = max(1.2, y - groundY + 0.8);
      round(barkDeep, px, y - stiltH * 0.5, pz, 0.26, stiltH, art.wood);
      const isGap = openAngles.some((ga) => {
        let d = (a - ga) % TAU;
        if (d > PI) d -= TAU;
        if (d < -PI) d += TAU;
        return abs(d) < 0.52;
      });
      if (!isGap) {
        round(timber, px, y + 0.65, pz, 0.14, 1.35, art.wood);
        if (i % 3 === 0) lantern(zone, px, y + 1.32, pz);
      }
    }
  }

  function ropeBridge(b: (typeof canopyBridges)[number]) {
    const dx = b.x1 - b.x0;
    const dz = b.z1 - b.z0;
    const ux = dx / b.len;
    const uz = dz / b.len;
    const rx = -uz;
    const rz = ux;
    const bridgeYaw = Math.atan2(dx, dz);
    const steps = Math.max(12, Math.round(b.len * 1.45));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = b.x0 + dx * t;
      const pz = b.z0 + dz * t;
      const py = lerp(b.y0, b.y1, t) + b.arch * sin(PI * t);
      box(
        i % 3 === 0 ? plankDark : plankWarm,
        px,
        py - 0.11,
        pz,
        b.halfW * 2.04,
        0.2,
        b.len / steps + 0.08,
        art.wood,
        0,
        bridgeYaw,
      );
      if (i % 4 === 0 || i === steps) {
        for (const side of [-1, 1]) {
          const sx = px + rx * side * (b.halfW + 0.14);
          const sz = pz + rz * side * (b.halfW + 0.14);
          round(timber, sx, py + 0.62, sz, 0.14, 1.55, art.wood);
          if (i === 0 || i === steps || i === Math.floor(steps / 2)) {
            lantern(zone, sx, py + 1.42, sz);
          }
        }
      }
      if (i < steps) {
        const nt = (i + 1) / steps;
        const nx = b.x0 + dx * nt;
        const nz = b.z0 + dz * nt;
        const ny = lerp(b.y0, b.y1, nt) + b.arch * sin(PI * nt);
        for (const side of [-1, 1]) {
          const off = side * (b.halfW + 0.14);
          line(
            ivory,
            [px + rx * off, py + 1.18, pz + rz * off],
            [nx + rx * off, ny + 1.18, nz + rz * off],
            0.055,
            art.wood,
          );
          line(
            plankDark,
            [px + rx * off, py + 0.56, pz + rz * off],
            [nx + rx * off, ny + 0.56, nz + rz * off],
            0.04,
            art.wood,
          );
        }
      }
      // Side rail colliders strictly outside the walkable plank deck (leaving both ends open)
      if (i >= 2 && i <= steps - 2 && i % 2 === 0) {
        for (const side of [-1, 1]) {
          block(px + rx * side * (b.halfW + 0.42), pz + rz * side * (b.halfW + 0.42), 0.34);
        }
      }
    }
  }

  // 1. Place the colossal ancient redwoods across the forest
  for (const [rx, rz, rad, h] of CANOPY_REDWOODS) {
    giantRedwood(rx, rz, rad, h);
  }

  // 2. Sub-Area 1: Fernhollow Outpost & Mossroot Floor (SW)
  // Cozy woodland timber-fenced settlement compound (x in [-106, -69], z in [57, 89]) with East Gate at (-69, 67)
  const fhPlazaY = height(-82, 70);
  const fhPavers = [0xa88f68, 0xb99d73, 0xc8ad82, 0x9b825d, 0xb2966e];
  for (let row = -7; row <= 7; row++) {
    for (let col = -6; col <= 6; col++) {
      const dx = col * 1.24 + (row & 1) * 0.62;
      const dz = row * 0.92;
      const r = hypot(dx, dz);
      if (r > 7.4) continue;
      const tint = r > 6.6 || abs(r - 2.6) < 0.4 ? 0x6f5a42 : fhPavers[(col + 2 * row + 25) % 5];
      box(tint, -82 + dx, fhPlazaY - 0.036, 70 + dz, 1.18, 0.11, 0.86, art.stone);
    }
  }
  for (let x = -76; x <= -67; x += 0.9) {
    const z = lerp(69.2, 67, (x + 76) / 9);
    box(sin(x * 7) > 0 ? 0xa3855d : 0xb89a70, x, height(x, z) - 0.036, z, 0.84, 0.11, 4.2, art.stone);
  }

  lodge(zone, -92, 65, 0.65, 0x3b7d59, false);
  rangerTent(-76, 80, -2.5, 0x3e7d5d);
  rangerTent(-96, 72, 1.25, 0xb8763c);
  cart(zone, -74, 73);
  for (const [cx, cz] of [
    [-89, 71],
    [-87, 72],
    [-77, 76],
    [-95, 76],
  ]) {
    crate(zone, cx, height(cx, cz), cz);
    block(cx, cz, 0.58);
  }
  // 4-sided woodland timber perimeter fence enclosing Fernhollow Outpost with clear East Trailhead Gate (z: 63..71)
  fencePolyline(zone, [[-106, 57], [-69, 57]]); // North perimeter
  fencePolyline(zone, [[-106, 89], [-69, 89]]); // South perimeter
  fencePolyline(zone, [[-106, 57], [-106, 89]]); // West perimeter
  fencePolyline(zone, [[-69, 57], [-69, 63]]); // East perimeter north of gate
  fencePolyline(zone, [[-69, 71], [-69, 89]]); // East perimeter south of gate
  for (const [lx, lz, lyaw] of [
    [-106, 57, PI * 0.75],
    [-69, 57, -PI * 0.75],
    [-106, 89, PI * 0.25],
    [-69, 89, -PI * 0.25],
  ]) {
    const ly = height(lx, lz);
    glb("/assets/world/lantern-pillar.glb", {
      x: lx, y: ly - 0.05, z: lz, yaw: lyaw, targetHeight: 4.5,
    });
    halo(gold, lx, ly + 3.6, lz, 1.85);
    block(lx, lz, 0.65);
  }
  // Timber trailhead archway framing the East Gate of Fernhollow Outpost toward Mossroot Floor
  const gx = -69,
    gz = 67,
    gy = height(gx, gz);
  for (const s of [-1, 1]) {
    const pz = gz + s * 4.05;
    glb("/assets/world/lantern-pillar.glb", {
      x: gx, y: gy - 0.05, z: pz, yaw: PI / 2, targetHeight: 5.0,
    });
    halo(gold, gx, gy + 4.0, pz, 2.0);
    block(gx, pz, 0.62);
  }
  line(timber, [gx, gy + 4.65, gz - 4.3], [gx, gy + 4.65, gz + 4.3], 0.26);
  lantern(zone, gx, gy + 4.05, gz);

  // Giant walkable hollow redwood log tunnel & deep hollows fallen log
  hollowRedwoodLog(-48, 30, -0.46, 8.2, 2.95, true);
  hollowRedwoodLog(-76, -21, 0.55, 7.6, 2.2, false);
  for (const [lx, lz, lyaw, lw] of [
    [-58, 72, 0.34, 6.0],
    [-26, 22, -0.78, 5.4],
    [-92, 34, 0.18, 5.8],
    [4, -36, 0.62, 6.2],
  ]) {
    glb("/assets/world/downed-log.glb", {
      x: lx,
      y: height(lx, lz) - 0.08,
      z: lz,
      yaw: lyaw,
      targetWidth: lw,
      targetHeight: lw * 0.35,
    });
  }

  // Leave the pulley and the path through Mossveil Shrine clear.
  zone.reserved.push({ x: -82, z: -72, r: 8 });
  const shrineYaw = PI / 4;
  glb("/assets/world/root-shrine-arch.glb", {
    x: -82, y: height(-82, -72) - 0.12, z: -72, yaw: shrineYaw, targetHeight: 7.4,
  });
  for (const dx of [-3.2, 3.2]) {
    block(-82 + dx * cos(shrineYaw), -72 - dx * sin(shrineYaw), 1.1);
  }
  for (const [x, z] of [[-74, -64], [-88, -60]]) {
    glb("/assets/world/lantern-pillar.glb", {
      x, y: height(x, z) - 0.05, z, yaw: shrineYaw, targetHeight: 4.8,
    });
    block(x, z, 0.85);
  }

  // Bioluminescent turquoise & amber mushroom clusters across Mossroot Floor & under bridges
  for (const [mx, mz, cnt, hFlag] of [
    [-86, -68, 5, true],
    [-72, -56, 5, true],
    [-92, -80, 5, true],
    [-56, -42, 5, true],
    [-84, 84, 5, true],
    [-60, 56, 6, true],
    [-40, 66, 5, false],
    [-54, 18, 6, true],
    [-70, 4, 6, true],
    [-28, 38, 5, false],
    [3, 27, 7, true],
    [46, 34, 7, true],
    [22, 13, 5, false],
    [44, -44, 7, true],
    [60, -40, 6, true],
    [42, -62, 7, true],
    [54, -76, 8, true],
    [68, -46, 6, true],
    [48, -88, 7, true],
  ] as const) {
    glowMushrooms(mx, mz, cnt, hFlag);
  }

  // 3. Sub-Area 2: Lantern Boughs Treehouse Platforms, Rope Bridges & 3 Lantern Pillars
  canopyDeck(18, 22, 9.2, [2.75, 0.62, -1.18]);
  canopyDeck(26, 4, 6.2, [2.05, -0.95]);
  canopyDeck(68, 38, 10.5, [2.95, 0.32]);
  canopyDeck(80, 42, 4.9, [3.45]);
  for (const b of canopyBridges) ropeBridge(b);

  // Natural Mossroot Ravine boulder & fallen-redwood ridge running north & south from Mossroot Rope Bridge Gate (-5.5, 29.8)
  // all the way to the zone Veil so Mossroot Rope Bridge is the sole crossing from Mossroot Floor into Lantern Boughs.
  zone.reserved.push({ x: -5.5, z: 29.8, r: 5.5 }, { x: -9.5, z: 29, r: 4.0 });
  boulderBarrier(
    zone,
    [
      [-6.7, 26.6],
      [-2.5, 20],
      [2, 10],
      [2, -120],
    ],
    "/assets/world/mossy-boulder.glb",
    { minH: 2.2, maxH: 3.5, addLogs: true },
  );
  boulderBarrier(
    zone,
    [
      [-4.3, 33.0],
      [-0.5, 40],
      [2, 50],
      [2, 120],
    ],
    "/assets/world/mossy-boulder.glb",
    { minH: 2.2, maxH: 3.5, addLogs: true },
  );

  // 3 Glowing Lantern Pillars framing (40, -10) for the Stray Crown incident
  const pillarPositions: readonly [number, number][] = [
    [36, -16],
    [48, -6],
    [39, -2],
  ];
  const pillarBanners = moving("Canopy Stray Crown Banners", 0, 0, 0, () => {
    for (const [px, pz] of pillarPositions) {
      const py = height(px, pz);
      banner(zone, px + 1.15, py + 3.0, pz);
    }
  });
  story.push((p) => {
    pillarBanners.visible = !p.storyFlags.includes("r3_pillars_cleared");
  });
  for (let i = 0; i < pillarPositions.length; i++) {
    const [px, pz] = pillarPositions[i]!;
    const py = height(px, pz);
    shadow(px, py, pz, 1.7);
    glb("/assets/world/lantern-pillar.glb", {
      x: px, y: py - 0.06, z: pz, yaw: i * 1.15, targetHeight: 6.4,
    });
    const glow = halo(gold, px, py + 4.75, pz, 4.1);
    ticks.push((_, t) => {
      glow.scale.setScalar(art.reduced.matches ? 4.1 : 4.1 + 0.22 * sin(t * 2.1 + i * 2.1));
    });
    block(px, pz, 1.18);
  }

  // 4. Sub-Area 3: Grand Root-and-Timber Ramp, The Treetop Ring (82, -76) & Way Arch Terrace (98, -92)
  const rampSteps = 18;
  const rampYaw = Math.atan2(11, -11);
  const rampRx = cos(rampYaw),
    rampRz = -sin(rampYaw);
  for (let i = 0; i <= rampSteps; i++) {
    const t = i / rampSteps;
    const px = lerp(59, 70, t);
    const pz = lerp(-53, -64, t);
    const py = height(px, pz);
    box(i % 2 ? plankWarm : plankDark, px, py - 0.1, pz, 7.6, 0.22, 0.96, art.wood, 0, rampYaw);
    if (i % 5 === 0) {
      for (const s of [-1, 1]) {
        const lx = px + rampRx * s * 4.1;
        const lz = pz + rampRz * s * 4.1;
        round(barkRed, lx, py + 0.85, lz, 0.22, 1.85, art.wood);
        lantern(zone, lx, py + 1.85, lz);
      }
    }
  }

  // Sealed Grand Canopy Ramp & Treetop Ring Rim Balustrades so gate_r3_ramp (60.5, -54.5) is the sole way up onto The Treetop Ring.
  zone.reserved.push({ x: 60.5, z: -54.5, r: 5.5 });
  const ringRimR = 19.3;
  const ringArc = (a0: number, a1: number, steps: number): Array<[number, number]> =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const a = lerp(a0, a1, k / steps);
      return [82 + cos(a) * ringRimR, -76 + sin(a) * ringRimR];
    });
  // Twin ramp balustrades connecting gate_r3_ramp posts directly to the SW rim of The Treetop Ring
  const rampNwStart: [number, number] = [57.5, -57.5];
  const rampSeStart: [number, number] = [63.5, -51.5];
  const nwJoinAngle = 2.58;
  const seJoinAngle = 2.13;
  const neWestAngle = -1.01;
  const neEastAngle = -0.56;
  const archTerraceR = 9.4;
  const archOuterArc = (a0: number, a1: number, steps: number): Array<[number, number]> =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const a = lerp(a0, a1, k / steps);
      return [98 + cos(a) * archTerraceR, -92 + sin(a) * archTerraceR];
    });
  // Continuous NW ramp -> West/North Treetop Rim -> NW Arch Bridge -> Arch Terrace Rim -> SE Arch Bridge -> South/East Treetop Rim -> SE ramp
  fencePolyline(zone, [
    rampNwStart,
    ...ringArc(nwJoinAngle, TAU + neWestAngle, 26),
    ...archOuterArc(2.05, -0.48 + TAU, 16),
    ...ringArc(TAU + neEastAngle, TAU + seJoinAngle, 26),
    rampSeStart,
  ]);

  // The Treetop Ring circular suspended redwood sanctum arena centered at (82, -76)
  const ringCx = 82,
    ringCz = -76,
    ringY = height(ringCx, ringCz),
    ringR = 19.0;
  round(barkDeep, ringCx, ringY - 0.45, ringCz, ringR + 0.65, 0.82, art.wood, "disc");
  round(plankWarm, ringCx, ringY - 0.08, ringCz, ringR, 0.16, art.wood, "disc");
  ring(gold, ringCx, ringY + 0.03, ringCz, ringR - 0.85, art.paint);
  ring(gold, ringCx, ringY + 0.04, ringCz, 7.2, art.paint);
  ring(0x55ffd8, ringCx, ringY + 0.05, ringCz, 4.4, art.jewel);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    box(plankDark, ringCx + cos(a) * 12.6, ringY + 0.01, ringCz + sin(a) * 12.6, 10.6, 0.05, 0.42, art.wood, 0, -a);
  }

  // 6 colossal support redwoods holding The Treetop Ring + festooned golden lanterns
  const ringTrunks: XYZ[] = [];
  for (const a of TREETOP_SUPPORT_ANGLES) {
    const tx = ringCx + cos(a) * 20.6;
    const tz = ringCz + sin(a) * 20.6;
    giantRedwood(tx, tz, 2.45, 30);
    ringTrunks.push([tx, ringY + 6.4, tz]);
    lantern(zone, ringCx + cos(a) * 17.8, ringY + 3.6, ringCz + sin(a) * 17.8);
  }
  // Connect adjacent support trunks with golden lantern festoons (skipping SW ramp & NE arch openings)
  for (let i = 0; i < ringTrunks.length; i++) {
    const next = (i + 1) % ringTrunks.length;
    if (i === 2 || i === 5) continue;
    const a = ringTrunks[i]!;
    const b = ringTrunks[next]!;
    for (let s = 0; s < 6; s++) {
      const t0 = s / 6,
        t1 = (s + 1) / 6;
      const p0: XYZ = [lerp(a[0], b[0], t0), lerp(a[1], b[1], t0) - 1.35 * sin(PI * t0), lerp(a[2], b[2], t0)];
      const p1: XYZ = [lerp(a[0], b[0], t1), lerp(a[1], b[1], t1) - 1.35 * sin(PI * t1), lerp(a[2], b[2], t1)];
      line(ivory, p0, p1, 0.045, art.wood);
      if (s === 2 || s === 4) lantern(zone, p0[0], p0[1] - 0.55, p0[2]);
    }
  }

  // Suspended Grand Lantern Crown high above The Treetop Ring
  const crownPos: XYZ = [ringCx, ringY + 8.8, ringCz];
  const crown = moving("Treetop Lantern Crown", ...crownPos, () => {
    ring(gold, 0, 0, 0, 2.6, art.paint);
    ring(gold, 0, 0.9, 0, 1.55, art.paint);
    part("gem", art.jewel, gold, 0, 0.35, 0, 0.95, 1.45, 0.95);
    halo(gold, 0, 0.35, 0, 6.2);
  });
  const crownFlare = moving("Treetop Lantern Flare", ...crownPos, () => {
    halo(0xffea8a, 0, 0.35, 0, 12.5);
  });
  ticks.push((_, t) => {
    crown.rotation.y = art.reduced.matches ? 0 : t * 0.42;
    crown.position.y = crownPos[1] + 0.25 * sin(t * 1.4);
  });

  // 3 Glowing Color-Coded Lantern Switch Pedestals on The Treetop Ring
  // Uses SANCTUM_SWITCHES for r3_canopy if defined; otherwise pairs the 3 ring pedestals with Warden Kael's 3 Sanctum Apprentices.
  const canopySwitches = SANCTUM_SWITCHES.filter((s) => s.zoneId === CANOPY);
  const ringApprentices = TRAINERS.filter(
    (t) => t.zoneId === CANOPY && t.role === "sanctum_apprentice",
  );
  const switchColors = [0x4dff9e, 0xffcc44, 0x56e4ff] as const;
  const fallbackPedestals: readonly [number, number][] = [
    [68.5, -77],
    [81, -61.5],
    [94.5, -75],
  ];
  const pedestalSpecs =
    canopySwitches.length > 0
      ? canopySwitches.map((s) => ({
          id: s.id,
          x: s.x,
          z: s.z,
          isLit: (p: WildreachStoryVisualState) => p.storyFlags.includes(s.flagId),
        }))
      : fallbackPedestals.map(([x, z], i) => {
          const apprenticeId = ringApprentices[i]?.id;
          return {
            id: `treetop_lantern_pedestal_${i + 1}`,
            x,
            z,
            isLit: (p: WildreachStoryVisualState) =>
              apprenticeId ? p.defeatedTrainers.includes(apprenticeId) : false,
          };
        });
  story.push((p) => {
    crownFlare.visible =
      pedestalSpecs.length > 0 && pedestalSpecs.every((spec) => spec.isLit(p));
  });
  pedestalSpecs.forEach(({ x, z, id, isLit }, idx) => {
    const y = height(x, z);
    const col = switchColors[idx % switchColors.length]!;
    glb("/assets/world/lantern-pillar.glb", {
      x, y: y - 0.05, z, yaw: idx * 2.09, targetHeight: 3,
    });
    const gemY = y + 3.55;
    block(x, z, 0.85);
    const lanternGem = moving(id, x, gemY, z, () => {
      // At the bottom of the bob, only 0.5 m separates the center from the cap.
      ring(gold, 0, 0, 0, 0.46, art.paint, true);
      part("gem", art.jewel, col, 0, 0, 0, 0.27, 0.4, 0.27);
      halo(col, 0, 0, 0, 2.8);
    });
    const beam = moving(`${id}_beam`, x, gemY, z, () => {
      const target: XYZ = [crownPos[0] - x, crownPos[1] - gemY, crownPos[2] - z];
      line(col, [0, 0, 0], target, 0.22, art.beam);
      line(0xfff0aa, [0, 0, 0], target, 0.055, art.jewel);
      halo(col, 0, 0, 0, 4.2);
    });
    story.push((p) => (beam.visible = isLit(p)));
    ticks.push((_, t) => {
      lanternGem.rotation.y = t * (beam.visible ? 1.8 : 0.6) + idx;
      lanternGem.position.y = gemY + 0.1 * sin(t * 2.4 + idx);
    });
  });

  // Timber skywalk & circular terrace for the Cindersteppe Way Arch at (98, -92)
  const archTerraceY = height(98, -92);
  round(plankDark, 98, archTerraceY - 0.24, -92, 8.6, 0.44, art.wood, "disc");
  round(plankWarm, 98, archTerraceY - 0.06, -92, 8.2, 0.14, art.wood, "disc");
  ring(gold, 98, archTerraceY + 0.03, -92, 7.6, art.paint);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const px = lerp(89, 97, t);
    const pz = lerp(-83, -91, t);
    box(i % 2 ? plankWarm : plankDark, px, archTerraceY - 0.08, pz, 6.2, 0.2, 0.96, art.wood, 0, rampYaw);
  }

  // 5. Drifting golden-emerald fireflies across Firefly Hollow, Treetop Ring & Lantern Boughs (1 GPU draw call!)
  const fireflyCount = 150;
  const fSeeds = new Float32Array(fireflyCount * 3);
  const fPos = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    // 65% concentrated in Firefly Hollow & The Treetop Ring; 35% scattered through Lantern Boughs & Mossroot
    const inHollow = i < 98;
    const fx = inHollow ? 28 + rng() * 82 : -95 + rng() * 175;
    const fz = inHollow ? -102 + rng() * 76 : -30 + rng() * 125;
    const fy = height(fx, fz) + 0.7 + rng() * 4.8;
    fPos[i * 3] = fx;
    fPos[i * 3 + 1] = fy;
    fPos[i * 3 + 2] = fz;
    fSeeds[i * 3] = rng() * TAU;
    fSeeds[i * 3 + 1] = 0.6 + rng() * 1.4;
    fSeeds[i * 3 + 2] = i % 5 === 0 ? 1.0 : 0.0; // 20% bioluminescent teal, 80% warm golden fireflies
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
  fireflyGeo.setAttribute("aSeed", new THREE.BufferAttribute(fSeeds, 3));
  const fireflyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: art.wind, dusk: art.dusk },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float time, dusk;
      varying float vBlink;
      varying float vKind;
      void main() {
        vec3 p = position;
        float ph = aSeed.x + time * aSeed.y;
        p.x += sin(ph * 0.7) * 1.2;
        p.y += sin(ph * 1.1) * 0.65;
        p.z += cos(ph * 0.6) * 1.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((78.0 + 36.0 * dusk) / max(1.5, -mv.z), 2.5, 16.0);
        vBlink = (0.45 + 0.55 * sin(ph * 2.1)) * (0.62 + 0.38 * dusk);
        vKind = aSeed.z;
      }`,
    fragmentShader: `
      varying float vBlink;
      varying float vKind;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;
        float core = exp(-r2 * 22.0);
        vec3 col = mix(vec3(1.0, 0.86, 0.36), vec3(0.32, 1.0, 0.84), vKind);
        gl_FragColor = vec4(col * (1.2 + core * 0.9), core * vBlink);
      }`,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  fireflies.name = "Canopy Fireflies";
  fireflies.frustumCulled = false;
  root.add(fireflies);
  zone.cleanup.push(() => {
    fireflyGeo.dispose();
    fireflyMat.dispose();
  });
}

// Scenic terracotta canyon arches framing Zone 4 trails (outer pillar colliders added cleanly after wilds).
const CINDER_ARCHES: readonly (readonly [number, number, number, number])[] = [
  [-84, -62, 0.12, 13.5], // Sun Mesa Shrine entrance
  [18, 24, 1.48, 13.5], // Amber Gorge entrance past Gorge Span Bridge
];

const CINDER_BUTTES: readonly (readonly [number, number, number, number])[] = [
  [-110, 20, 7.2, 11.5],
  [-110, -42, 7.8, 12.8],
  [-48, -42, 6.4, 10.6],
  [-24, -84, 7.0, 11.8],
  [-22, 88, 6.2, 10.2],
  [26, 84, 6.8, 11.2],
  [104, 86, 7.4, 12.2],
  [114, -28, 7.2, 12.0],
  [26, -86, 6.8, 11.4],
];

function cinderZone(zone: Zone, root: THREE.Group) {
  const {
    art,
    kit: { at, box, round, ring, line, part, halo, moving, shadow, glb },
    height,
    block,
    story,
    ticks,
    rng,
  } = zone;

  const basaltDark = 0x3b2d34;
  const basaltMid = 0x574348;
  const terracotta = 0xc9653b;
  const sandstone = 0xe8a45c;
  const plankWarm = 0xb87a46;
  const plankDark = 0x7a4829;
  const moltenOrange = 0xff6b1c;
  const moltenGold = 0xffbd38;

  function desertTent(x: number, z: number, yaw: number, canvasCol: number) {
    const y = height(x, z);
    at(x, y, z, yaw, () => {
      shadow(0, 0, 0, 2.6, 2.2);
      for (const s of [-1, 1]) {
        line(timber, [-1.55, 0, s * 1.35], [0, 2.55, s * 1.35], 0.1);
        line(timber, [1.55, 0, s * 1.35], [0, 2.55, s * 1.35], 0.1);
      }
      line(timber, [0, 2.55, -1.5], [0, 2.55, 1.5], 0.11);
      box(canvasCol, -0.82, 1.28, 0, 0.14, 2.75, 2.85, art.paint, -0.56);
      box(canvasCol, 0.82, 1.28, 0, 0.14, 2.75, 2.85, art.paint, 0.56);
      box(0x523124, 0, 1.05, -1.34, 2.35, 2.0, 0.14, art.paint);
      box(ivory, 0, 0.08, 0.2, 2.2, 0.12, 2.4, art.wood);
      lantern(zone, 0, 2.08, 1.48);
    });
    block(x, z, 1.8);
  }

  function emberVent(x: number, z: number, yaw: number, len = 4.2) {
    const y = cinderFloor(x, z);
    at(x, y, z, yaw, () => {
      // Dark volcanic basalt lip framing a glowing molten lava crack (emissive only, zero PointLights!)
      box(basaltDark, 0, 0.08, 0, 1.45, 0.24, len + 0.6, art.stone);
      box(moltenOrange, 0, 0.16, 0, 0.58, 0.16, len, art.jewel);
      box(moltenGold, 0, 0.21, 0, 0.24, 0.12, len * 0.82, art.jewel);
    });
    const glow = halo(moltenOrange, x, y + 0.55, z, 2.8);
    ticks.push((_, t) => {
      glow.scale.setScalar(art.reduced.matches ? 2.8 : 2.8 + 0.35 * sin(t * 2.6 + x * 0.4 + z * 0.3));
    });
  }

  function mesaButte(x: number, z: number, r: number, h: number) {
    const y = cinderFloor(x, z);
    shadow(x, y, z, r * 1.45);
    // Layered terracotta sandstone strata base + sculpted cliff-rock crown
    round(0xa3482c, x, y + h * 0.22, z, r, h * 0.48, art.stone, "taper");
    round(terracotta, x, y + h * 0.56, z, r * 0.82, h * 0.36, art.stone, "taper");
    round(sandstone, x, y + h * 0.82, z, r * 0.64, h * 0.24, art.stone, "disc");
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + x * 0.13;
      glb("/assets/world/cliff-rock.glb", {
        x: x + cos(a) * (r * 0.62),
        y: y - 0.18,
        z: z + sin(a) * (r * 0.62),
        yaw: a,
        targetHeight: h * 0.46,
        color: i % 2 ? 0xd97948 : 0xb85832,
      });
    }
    block(x, z, r * 0.92);
  }

  // 1. Towering Sculpted Terracotta Mesa Buttes across the basin
  for (const [mx, mz, r, h] of CINDER_BUTTES) {
    mesaButte(mx, mz, r, h);
  }

  // 2. Sub-Area 1: Redrock Outpost (SW, walled frontier settlement x in [-110, -70], z in [57, 89])
  const roPlazaY = height(-84, 70);
  const roPavers = [0xdba26e, 0xe8b985, 0xf2cb9a, 0xcf915d, 0xe2ae7a];
  for (let row = -8; row <= 8; row++) {
    for (let col = -7; col <= 7; col++) {
      const dx = col * 1.22 + (row & 1) * 0.61;
      const dz = row * 0.9;
      const r = hypot(dx, dz);
      if (r > 7.8) continue;
      const tint = r > 7.0 || abs(r - 2.8) < 0.42 ? 0x9c5534 : roPavers[(col + 2 * row + 25) % 5];
      box(tint, -84 + dx, roPlazaY - 0.036, 70 + dz, 1.16, 0.11, 0.84, art.stone);
    }
  }
  for (let x = -78; x <= -68; x += 0.9) {
    const z = lerp(68.5, 66, (x + 78) / 10);
    box(sin(x * 7) > 0 ? 0xcf8c56 : 0xe4ab77, x, height(x, z) - 0.036, z, 0.84, 0.11, 4.6, art.stone);
  }

  lodge(zone, -96, 65, 0.65, 0xc8552f, false);
  desertTent(-79, 82, -2.4, 0xd47d3d);
  desertTent(-101, 74, 1.25, 0x9c4832);
  cart(zone, -76, 74);
  for (const [cx, cz] of [
    [-91, 72],
    [-89, 73],
    [-79, 77],
    [-96, 77],
  ]) {
    crate(zone, cx, height(cx, cz), cz);
    block(cx, cz, 0.58);
  }

  // 4-sided sculpted terracotta-sandstone outpost walls enclosing x in [-110, -70], z in [57, 89]
  // with a wide arched East Outpost Gate opening at x = -70, z in [61.5, 70.5]
  const addRedrockWallSpan = (x0: number, z0: number, x1: number, z1: number, outwardYaw: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = hypot(dx, dz);
    if (len < 1.2) return;
    const steps = Math.max(1, Math.round(len / 4.4));
    const segLen = len / steps;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const wx = x0 + dx * t;
      const wz = z0 + dz * t;
      const wy = height(wx, wz);
      glb("/assets/world/town-wall-segment.glb", {
        x: wx,
        y: wy - 0.08,
        z: wz,
        yaw: outwardYaw,
        targetWidth: segLen + 0.16,
        targetHeight: 3.65,
        color: 0xd68556,
      });
      const cCount = Math.max(2, Math.ceil(segLen / 1.45));
      for (let c = 0; c < cCount; c++) {
        const ct = (i + (c + 0.5) / cCount) / steps;
        block(x0 + dx * ct, z0 + dz * ct, 0.9);
      }
    }
  };
  addRedrockWallSpan(-110, 57, -70, 57, PI); // North outpost wall
  addRedrockWallSpan(-110, 89, -70, 89, 0); // South outpost wall
  addRedrockWallSpan(-110, 57, -110, 89, -PI / 2); // West outpost wall
  addRedrockWallSpan(-70, 57, -70, 61.5, PI / 2); // East wall north of gate
  addRedrockWallSpan(-70, 70.5, -70, 89, PI / 2); // East wall south of gate

  // 4 glowing corner watch-lantern pillars on Redrock Outpost's sandstone wall corners
  for (const [lx, lz, lyaw] of [
    [-110, 57, PI * 0.75],
    [-70, 57, -PI * 0.75],
    [-110, 89, PI * 0.25],
    [-70, 89, -PI * 0.25],
  ]) {
    const ly = height(lx, lz);
    glb("/assets/world/lantern-pillar.glb", {
      x: lx,
      y: ly - 0.05,
      z: lz,
      yaw: lyaw,
      targetHeight: 5.2,
    });
    halo(moltenGold, lx, ly + 4.2, lz, 2.1);
    block(lx, lz, 0.95);
  }

  // Grand Redrock Outpost East Gatehouse Archway at (-70, 66) using our Astra 6.3 Terracotta Mesa Arch
  const ogx = -70;
  const ogz = 66;
  const ogy = height(ogx, ogz);
  glb("/assets/world/terracotta-mesa-arch.glb", {
    x: ogx,
    y: ogy - 0.14,
    z: ogz,
    yaw: PI / 2,
    targetWidth: 13.8,
    targetHeight: 8.6,
  });
  for (const s of [-1, 1]) {
    const pz = ogz + s * 4.85;
    glb("/assets/world/lantern-pillar.glb", {
      x: ogx + 0.65,
      y: ogy - 0.05,
      z: pz,
      yaw: PI / 2,
      targetHeight: 4.8,
    });
    halo(moltenGold, ogx + 0.65, ogy + 3.9, pz, 2.1);
    block(ogx, pz, 1.15);
  }

  // 3. NW Sun Mesa Shrine (-84, -74) holding col_r4_gorge_winch
  zone.reserved.push({ x: -84, z: -74, r: 9.5 });
  const smY = height(-84, -74);
  round(0xb86238, -84, smY - 0.08, -74, 6.2, 0.24, art.stone, "disc");
  ring(moltenGold, -84, smY + 0.06, -74, 5.4, art.paint);
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.22;
    const cx = -84 + cos(a) * 8.4;
    const cz = -74 + sin(a) * 8.4;
    // Leave southern trail entrance open!
    if (cz > -68 && abs(cx + 84) < 4.5) continue;
    glb("/assets/world/amber-crystal-spire.glb", {
      x: cx,
      y: height(cx, cz) - 0.1,
      z: cz,
      yaw: a,
      targetHeight: 4.6 + (i % 2) * 1.2,
    });
    halo(moltenGold, cx, height(cx, cz) + 3.2, cz, 2.6);
    block(cx, cz, 1.15);
  }
  for (const [lx, lz] of [
    [-77, -67],
    [-91, -67],
  ]) {
    glb("/assets/world/lantern-pillar.glb", {
      x: lx,
      y: height(lx, lz) - 0.05,
      z: lz,
      yaw: 0,
      targetHeight: 4.6,
    });
    block(lx, lz, 0.8);
  }

  // 4. Gorge Span Bridge & Physically Sealed Canyon Boulder Ridge for gate_r4_gorge (-4, 28)
  for (const b of cinderBridges) {
    const dx = b.x1 - b.x0;
    const dz = b.z1 - b.z0;
    const ux = dx / b.len;
    const uz = dz / b.len;
    const rx = -uz;
    const rz = ux;
    const bYaw = Math.atan2(dx, dz);
    const steps = Math.max(14, Math.round(b.len * 1.4));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = b.x0 + dx * t;
      const pz = b.z0 + dz * t;
      const py = lerp(b.y0, b.y1, t) + b.arch * sin(PI * t);
      box(
        i % 3 === 0 ? plankDark : plankWarm,
        px,
        py - 0.12,
        pz,
        b.halfW * 2.04,
        0.22,
        b.len / steps + 0.1,
        art.wood,
        0,
        bYaw,
      );
      if (i % 4 === 0 || i === steps) {
        for (const side of [-1, 1]) {
          const sx = px + rx * side * (b.halfW + 0.16);
          const sz = pz + rz * side * (b.halfW + 0.16);
          round(basaltMid, sx, py + 0.65, sz, 0.18, 1.65, art.stone);
          if (i === 0 || i === steps || i === Math.floor(steps / 2)) {
            lantern(zone, sx, py + 1.5, sz);
          }
        }
      }
      if (i < steps) {
        const nt = (i + 1) / steps;
        const nx = b.x0 + dx * nt;
        const nz = b.z0 + dz * nt;
        const ny = lerp(b.y0, b.y1, nt) + b.arch * sin(PI * nt);
        for (const side of [-1, 1]) {
          const off = side * (b.halfW + 0.16);
          line(
            sandstone,
            [px + rx * off, py + 1.2, pz + rz * off],
            [nx + rx * off, ny + 1.2, nz + rz * off],
            0.06,
            art.wood,
          );
        }
      }
      // Side rail colliders strictly outside the walkable bridge deck
      if (i >= 2 && i <= steps - 2 && i % 2 === 0) {
        for (const side of [-1, 1]) {
          block(px + rx * side * (b.halfW + 0.45), pz + rz * side * (b.halfW + 0.45), 0.35);
        }
      }
    }
  }

  // Glowing lava-ember rift vents tucked inside the Gorge Rift north & south of Gorge Span Bridge
  for (const [vx, vz, vyaw] of [
    [4, 26, 0.08],
    [4.2, 16, -0.14],
    [3.8, -12, 0.12],
    [4.1, -46, -0.08],
    [3.9, 44, 0.15],
    [4.0, 76, -0.1],
    [72, -52, 0.65],
    [98, -64, -0.5],
    [68, -94, 0.45],
  ]) {
    emberVent(vx, vz, vyaw, 4.4);
  }

  // Full north-Veil-to-south-Veil canyon boulder ridge along x ≈ 4 open ONLY across Gorge Span plugged by gate_r4_gorge (-4, 28)
  zone.reserved.push({ x: -4, z: 28, r: 5.8 }, { x: -9.5, z: 28, r: 4.2 }, { x: 14, z: 23.5, r: 4.5 });
  boulderBarrier(
    zone,
    [
      [-5.0, 24.0],
      [-1.5, 16],
      [4, 6],
      [4, -125],
    ],
    "/assets/world/cliff-rock.glb",
    { step: 1.6, colliderRadius: 1.35, minH: 2.8, maxH: 4.6, color: 0xd47142 },
  );
  boulderBarrier(
    zone,
    [
      [-3.0, 32.0],
      [1.0, 40],
      [4, 50],
      [4, 125],
    ],
    "/assets/world/cliff-rock.glb",
    { step: 1.6, colliderRadius: 1.35, minH: 2.8, maxH: 4.6, color: 0xd47142 },
  );

  // 5. Sub-Area 2: Amber Gorge Dig Site, Stray Crown Quarry Stockade & Sealed Wall for gate_r4_quarry (42, 6)
  // Joins Gorge Ridge at (4, 0) -> quarry west post (37.2, 6) [gate_r4_quarry] (46.8, 6) -> quarry east edge -> East Veil (135, 2)
  // Leaves camp_amber_gorge (24, 24), tr_r4_grunt4a (26, 6), SE Basalt Ridge (82, 58) & East Rim Spire (96, 12) freely reachable BEFORE unlock!
  zone.reserved.push(
    { x: 42, z: 6, r: 6.0 },
    { x: 26, z: 6, r: 4.0 },
    { x: 40, z: -10, r: 4.5 },
    { x: 52, z: -16, r: 5.0 },
  );
  boulderBarrier(zone, [[4, 0], [20, 0]], "/assets/world/cliff-rock.glb", {
    step: 1.6,
    colliderRadius: 1.35,
    minH: 2.6,
    maxH: 4.2,
    color: 0xcc6b3c,
  });
  fencePolyline(zone, [
    [19.5, 0],
    [34, 0],
    [37.2, 6],
  ]);
  fencePolyline(zone, [
    [46.8, 6],
    [68, 6],
    [68, 2],
  ]);
  boulderBarrier(
    zone,
    [
      [67.5, 2],
      [90, 2],
      [112, 2],
      [135, 2],
    ],
    "/assets/world/cliff-rock.glb",
    { step: 1.6, colliderRadius: 1.35, minH: 2.8, maxH: 4.4, color: 0xc9673a },
  );
  // Quarry stockade side wings framing the dig site (x = 19.5..68, z = -24..6) with a wide 20m north canyon exit (x = 34..54, z = -24)
  fencePolyline(zone, [
    [19.5, 0],
    [19.5, -24],
    [34, -24],
  ]);
  fencePolyline(zone, [
    [68, 2],
    [68, -24],
    [54, -24],
  ]);

  // Amber Gorge excavation crates, glowing crystal spires & Stray Crown banners (vanish after Captain Rook is beaten!)
  const quarryBanners = moving("Cindersteppe Stray Crown Banners", 0, 0, 0, () => {
    for (const [bx, bz] of [
      [35, 4.5],
      [49, 4.5],
      [46, -12],
      [58, -16],
    ]) {
      banner(zone, bx, height(bx, bz) + 2.4, bz);
    }
  });
  story.push((p) => {
    quarryBanners.visible = !p.storyFlags.includes("r4_gorge_cleared");
  });
  for (const [cx, cz] of [
    [31, -6],
    [32, -6],
    [58, -12],
    [60, -12],
    [46, -19],
  ]) {
    crate(zone, cx, height(cx, cz), cz);
    block(cx, cz, 0.6);
  }

  // Hero Amber Crystal Spires throughout Amber Gorge, SE Basalt Ridge & East Rim Spire
  for (const [ax, az, ah] of [
    [28, -14, 5.2],
    [58, -2, 4.8],
    [62, -19, 5.4],
    [16, 14, 4.2],
    [34, 24, 4.4],
    [76, 62, 5.0],
    [88, 54, 4.6],
    [92, 6, 5.2],
    [102, 16, 5.6],
    [60, -34, 4.4],
  ]) {
    const ay = height(ax, az);
    glb("/assets/world/amber-crystal-spire.glb", {
      x: ax,
      y: ay - 0.1,
      z: az,
      yaw: ax * 0.29 + az * 0.17,
      targetHeight: ah,
    });
    halo(moltenGold, ax, ay + ah * 0.68, az, 2.8);
    block(ax, az, 1.15);
  }

  // Scenic Terracotta Mesa Arches spanning canyon roads (wide walkable inner clearance >= 60%)
  for (const [ax, az, ayaw, aw] of CINDER_ARCHES) {
    const ay = height(ax, az);
    glb("/assets/world/terracotta-mesa-arch.glb", {
      x: ax,
      y: ay - 0.16,
      z: az,
      yaw: ayaw,
      targetWidth: aw,
    });
    for (const dx of [-aw * 0.38, aw * 0.38]) {
      zone.reserved.push({ x: ax + dx * cos(ayaw), z: az - dx * sin(ayaw), r: 2.5 });
    }
  }

  // 6. Sub-Area 3: Grand Forge Ramp, The Obsidian Forge (84, -78, r=20) & NE Frostspire Way Arch Terrace (102, -94)
  const rampSteps = 18;
  const rampYaw = Math.atan2(12, -12);
  const rampRx = cos(rampYaw),
    rampRz = -sin(rampYaw);
  for (let i = 0; i <= rampSteps; i++) {
    const t = i / rampSteps;
    const px = lerp(60, 72, t);
    const pz = lerp(-54, -66, t);
    const py = height(px, pz);
    box(i % 2 ? basaltMid : basaltDark, px, py - 0.12, pz, 8.2, 0.24, 1.05, art.stone, 0, rampYaw);
    if (i % 5 === 0) {
      for (const s of [-1, 1]) {
        const lx = px + rampRx * s * 4.35;
        const lz = pz + rampRz * s * 4.35;
        glb("/assets/world/lantern-pillar.glb", {
          x: lx,
          y: py - 0.05,
          z: lz,
          yaw: rampYaw,
          targetHeight: 3.4,
        });
      }
    }
  }

  // Physically Sealed Forge Ramp + Continuous Obsidian Forge Rim (r=20.3) + NE Frostspire Arch Terrace (r=9.6) Balustrades
  // so gate_r4_forge (62, -56) is the SOLE entrance onto The Obsidian Forge!
  zone.reserved.push(
    { x: 62, z: -56, r: 5.8 },
    { x: 67, z: -61, r: 4.5 },
    { x: 84, z: -78, r: 5.0 },
    { x: 102, z: -94, r: 5.0 },
  );
  const forgeCx = 84,
    forgeCz = -78,
    forgeRimR = 20.3;
  const forgeArc = (a0: number, a1: number, steps: number): Array<[number, number]> =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const a = lerp(a0, a1, k / steps);
      return [forgeCx + cos(a) * forgeRimR, forgeCz + sin(a) * forgeRimR];
    });
  const archCx = 102,
    archCz = -94,
    archTerraceR = 9.6;
  const archOuterArc = (a0: number, a1: number, steps: number): Array<[number, number]> =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const a = lerp(a0, a1, k / steps);
      return [archCx + cos(a) * archTerraceR, archCz + sin(a) * archTerraceR];
    });
  // Twin ramp balustrades connecting gate_r4_forge posts (58.9, -59.1) & (65.1, -52.9) continuously around the Forge & Arch terrace
  fencePolyline(zone, [
    [58.9, -59.1],
    ...forgeArc(2.574, TAU - 0.9, 28),
    ...archOuterArc(2.788, 2.042 + TAU, 18),
    ...forgeArc(TAU - 0.553, TAU + 2.138, 28),
    [65.1, -52.9],
  ]);

  // The Obsidian Forge circular carved volcanic basalt & brass sanctum floor centered at (84, -78)
  const forgeY = height(forgeCx, forgeCz);
  const forgeR = 20.0;
  round(basaltDark, forgeCx, forgeY - 0.48, forgeCz, forgeR + 0.7, 0.88, art.stone, "disc");
  round(basaltMid, forgeCx, forgeY - 0.08, forgeCz, forgeR, 0.16, art.stone, "disc");
  ring(gold, forgeCx, forgeY + 0.03, forgeCz, forgeR - 0.9, art.paint);
  ring(moltenOrange, forgeCx, forgeY + 0.04, forgeCz, 10.5, art.jewel);
  ring(gold, forgeCx, forgeY + 0.04, forgeCz, 5.2, art.paint);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    box(
      i % 2 === 0 ? moltenOrange : basaltDark,
      forgeCx + cos(a) * 13.5,
      forgeY + 0.015,
      forgeCz + sin(a) * 13.5,
      11.0,
      0.05,
      i % 2 === 0 ? 0.28 : 0.5,
      i % 2 === 0 ? art.jewel : art.stone,
      0,
      -a,
    );
  }
  // 6 Forge Perimeter Lantern Pillars + Amber Crystal Spires flanking the Sanctum rim
  for (const a of [0.18, 1.02, 1.72, 3.05, 3.88, 4.7]) {
    const px = forgeCx + cos(a) * 18.6;
    const pz = forgeCz + sin(a) * 18.6;
    glb("/assets/world/lantern-pillar.glb", {
      x: px,
      y: forgeY - 0.05,
      z: pz,
      yaw: a,
      targetHeight: 4.8,
    });
    halo(moltenOrange, px, forgeY + 4.0, pz, 2.4);
  }

  // Hero Centerpiece: Astra 6.3 Obsidian Forge Hearth (5.20x3.82x5.00m native) placed just behind Forgemaster Torin (84, -78) at (85, -84.2)
  const hearthX = 85,
    hearthZ = -84.2;
  const hearthPos: XYZ = [hearthX, forgeY + 3.4, hearthZ];
  glb("/assets/world/obsidian-forge-hearth.glb", {
    x: hearthX,
    y: forgeY - 0.04,
    z: hearthZ,
    yaw: -0.78,
    targetHeight: 4.5,
  });
  block(hearthX, hearthZ, 3.05);
  const hearthGlow = halo(moltenOrange, hearthX, forgeY + 2.6, hearthZ, 5.0);
  const hearthFlare = moving("Obsidian Forge Hearth Flare", hearthX, forgeY + 3.6, hearthZ, () => {
    halo(0xffd268, 0, 0, 0, 10.5);
    halo(moltenOrange, 0, 0.7, 0, 6.8, true);
  });
  ticks.push((_, t) => {
    hearthGlow.scale.setScalar(art.reduced.matches ? 5.0 : 5.0 + 0.4 * sin(t * 2.3));
  });

  // 2 Cinder Bellows Sanctum Switches at (74, -80) & (94, -80) using Astra 6.3 cinder-bellows-pedestal.glb!
  const forgeSwitches = SANCTUM_SWITCHES.filter((s) => s.zoneId === CINDER);
  const bellowsSpecs =
    forgeSwitches.length > 0
      ? forgeSwitches.map((s) => ({ id: s.id, x: s.x, z: s.z, flagId: s.flagId }))
      : [
          { id: "sw_r4_1", x: 74, z: -80, flagId: "bellows_r4_1" },
          { id: "sw_r4_2", x: 94, z: -80, flagId: "bellows_r4_2" },
        ];
  story.push((p) => {
    hearthFlare.visible = bellowsSpecs.every((spec) => p.storyFlags.includes(spec.flagId));
  });
  bellowsSpecs.forEach(({ x, z, id, flagId }, idx) => {
    const y = height(x, z);
    const faceYaw = Math.atan2(hearthX - x, hearthZ - z);
    glb("/assets/world/cinder-bellows-pedestal.glb", {
      x,
      y: y - 0.04,
      z,
      yaw: faceYaw,
      targetHeight: 2.8,
    });
    block(x, z, 1.0);
    const nozzleY = y + 2.35;
    const emberCore = moving(id, x, nozzleY, z, () => {
      ring(gold, 0, 0, 0, 0.46, art.paint, true);
      part("gem", art.jewel, moltenGold, 0, 0, 0, 0.26, 0.38, 0.26);
      halo(moltenOrange, 0, 0, 0, 2.8);
    });
    const blastBeam = moving(`${id}_beam`, x, nozzleY, z, () => {
      const target: XYZ = [hearthPos[0] - x, hearthPos[1] - nozzleY, hearthPos[2] - z];
      line(moltenOrange, [0, 0, 0], target, 0.26, art.beam);
      line(0xffe696, [0, 0, 0], target, 0.065, art.jewel);
      halo(moltenGold, 0, 0, 0, 4.4);
    });
    story.push((p) => (blastBeam.visible = p.storyFlags.includes(flagId)));
    ticks.push((_, t) => {
      emberCore.rotation.y = t * (blastBeam.visible ? 2.2 : 0.65) + idx;
      emberCore.position.y = nozzleY + 0.1 * sin(t * 2.8 + idx);
    });
  });

  // NE basalt skybridge & circular Frostspire Way Arch terrace at (102, -94)
  const archTerraceY = height(archCx, archCz);
  round(basaltDark, archCx, archTerraceY - 0.26, archCz, 8.8, 0.46, art.stone, "disc");
  round(basaltMid, archCx, archTerraceY - 0.06, archCz, 8.4, 0.14, art.stone, "disc");
  ring(gold, archCx, archTerraceY + 0.03, archCz, 7.8, art.paint);
  const archSkyYaw = Math.atan2(archCx - 92, archCz + 85);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const px = lerp(92, archCx, t);
    const pz = lerp(-85, archCz, t);
    box(i % 2 ? basaltMid : basaltDark, px, archTerraceY - 0.08, pz, 6.4, 0.22, 1.05, art.stone, 0, archSkyYaw);
  }

  // 7. Golden-amber canyon dust motes & rising hearth embers (1 GPU draw call, zero extra PointLights!)
  const moteCount = 160;
  const mSeeds = new Float32Array(moteCount * 3);
  const mPos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const isEmber = i < 58;
    const mx = isEmber
      ? i % 2 === 0
        ? 60 + rng() * 52
        : -6 + rng() * 20
      : -120 + rng() * 240;
    const mz = isEmber
      ? i % 2 === 0
        ? -104 + rng() * 56
        : -70 + rng() * 145
      : -105 + rng() * 210;
    const my = height(mx, mz) + 0.6 + rng() * (isEmber ? 5.6 : 4.2);
    mPos[i * 3] = mx;
    mPos[i * 3 + 1] = my;
    mPos[i * 3 + 2] = mz;
    mSeeds[i * 3] = rng() * TAU;
    mSeeds[i * 3 + 1] = 0.5 + rng() * 1.2;
    mSeeds[i * 3 + 2] = isEmber ? 1.0 : 0.0;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(mPos, 3));
  moteGeo.setAttribute("aSeed", new THREE.BufferAttribute(mSeeds, 3));
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: art.wind, dusk: art.dusk },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float time, dusk;
      varying float vBlink;
      varying float vKind;
      void main() {
        vec3 p = position;
        float ph = aSeed.x + time * aSeed.y;
        p.x += sin(ph * 0.55) * 1.4;
        p.y += aSeed.z > 0.5 ? mod(time * 0.9 * aSeed.y + aSeed.x, 4.2) : sin(ph * 0.9) * 0.55;
        p.z += cos(ph * 0.5) * 1.3;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((72.0 + 30.0 * aSeed.z + 24.0 * dusk) / max(1.5, -mv.z), 2.5, 15.0);
        vBlink = (0.48 + 0.52 * sin(ph * 2.0)) * (0.68 + 0.32 * dusk);
        vKind = aSeed.z;
      }`,
    fragmentShader: `
      varying float vBlink;
      varying float vKind;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;
        float core = exp(-r2 * 22.0);
        vec3 col = mix(vec3(1.0, 0.84, 0.44), vec3(1.0, 0.45, 0.14), vKind);
        gl_FragColor = vec4(col * (1.15 + core * 0.85), core * vBlink);
      }`,
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  dustMotes.name = "Cindersteppe Dust Motes";
  dustMotes.frustumCulled = false;
  root.add(dustMotes);
  zone.cleanup.push(() => {
    moteGeo.dispose();
    moteMat.dispose();
  });
}

// Scenic Astra 6.3 Frostspire Ice Arches framing Zone 5 alpine passes (63.85% inner walkable clearance; outer pillar colliders added cleanly after wilds).
const FROST_ARCHES: readonly (readonly [number, number, number, number])[] = [
  [-84, -62, 0.12, 13.5], // NW Starlight Shrine entrance
];

const FROST_PEAKS: readonly (readonly [number, number, number, number])[] = [
  [-110, 20, 7.2, 13.0],
  [-110, -42, 7.8, 14.2],
  [-48, -42, 6.4, 12.0],
  [-24, -84, 7.0, 13.2],
  [-22, 88, 6.2, 11.5],
  [26, 84, 6.8, 12.6],
  [104, 86, 7.4, 13.8],
  [106, -38, 6.2, 12.8],
  [26, -86, 6.8, 12.8],
];

function frostZone(zone: Zone, root: THREE.Group) {
  const {
    art,
    kit: { at, box, round, ring, line, part, halo, moving, shadow, glb },
    height,
    block,
    story,
    ticks,
    rng,
  } = zone;

  const slateDark = 0x3b4d63;
  const slateMid = 0x4e6682;
  const frostStone = 0x7e99b5;
  const snowWhite = 0x9fb8d1;
  const iceCyan = 0x5ec2f2;
  const auroraTeal = 0x62f5df;
  const starViolet = 0xc2b0ff;
  const plankFrost = 0x7c93ab;
  const plankWarm = 0x8f6f54;

  function alpineTent(x: number, z: number, yaw: number, canvasCol: number) {
    const y = height(x, z);
    at(x, y, z, yaw, () => {
      shadow(0, 0, 0, 2.6, 2.2);
      for (const s of [-1, 1]) {
        line(timber, [-1.55, 0, s * 1.35], [0, 2.55, s * 1.35], 0.1);
        line(timber, [1.55, 0, s * 1.35], [0, 2.55, s * 1.35], 0.1);
      }
      line(timber, [0, 2.55, -1.5], [0, 2.55, 1.5], 0.11);
      box(canvasCol, -0.82, 1.28, 0, 0.14, 2.75, 2.85, art.paint, -0.56);
      box(canvasCol, 0.82, 1.28, 0, 0.14, 2.75, 2.85, art.paint, 0.56);
      box(0x30455e, 0, 1.05, -1.34, 2.35, 2.0, 0.14, art.paint);
      box(snowWhite, 0, 0.08, 0.2, 2.2, 0.12, 2.4, art.wood);
      lantern(zone, 0, 2.08, 1.48, auroraTeal);
    });
    block(x, z, 1.8);
  }

  function iceFissure(x: number, z: number, yaw: number, len = 4.2) {
    const y = frostFloor(x, z);
    at(x, y, z, yaw, () => {
      // Frosted glacier rock rim framing a luminous aurora-cyan ice fissure (emissive only, zero PointLights!)
      box(slateDark, 0, 0.08, 0, 1.45, 0.24, len + 0.6, art.stone);
      box(iceCyan, 0, 0.16, 0, 0.58, 0.16, len, art.jewel);
      box(auroraTeal, 0, 0.21, 0, 0.24, 0.12, len * 0.82, art.jewel);
    });
    const glow = halo(iceCyan, x, y + 0.55, z, 2.8);
    ticks.push((_, t) => {
      glow.scale.setScalar(art.reduced.matches ? 2.8 : 2.8 + 0.35 * sin(t * 2.4 + x * 0.4 + z * 0.3));
    });
  }

  function alpineCrag(x: number, z: number, r: number, h: number) {
    const y = frostFloor(x, z);
    shadow(x, y, z, r * 1.45);
    // Layered blue-slate alpine spire crowned in drifted snow
    round(slateDark, x, y + h * 0.22, z, r, h * 0.48, art.stone, "taper");
    round(slateMid, x, y + h * 0.56, z, r * 0.78, h * 0.38, art.stone, "taper");
    round(snowWhite, x, y + h * 0.82, z, r * 0.56, h * 0.26, art.stone, "taper");
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + x * 0.13;
      glb("/assets/world/glacier-crystal-cluster.glb", {
        x: x + cos(a) * (r * 0.62),
        y: y - 0.14,
        z: z + sin(a) * (r * 0.62),
        yaw: a,
        targetHeight: h * 0.42,
      });
    }
    block(x, z, r * 0.92);
  }

  // 1. Towering Snow-Capped Alpine Crags across Frostspire Peaks
  for (const [mx, mz, r, h] of FROST_PEAKS) {
    alpineCrag(mx, mz, r, h);
  }

  // 2. Sub-Area 1: Glacier Watch Outpost (SW, walled alpine settlement x in [-110, -70], z in [57, 89])
  const gwPlazaY = height(-84, 70);
  const gwPavers = [0x7e97b0, 0x8fa7bf, 0x6f88a3, 0x9bb2c9, 0x657d96];
  for (let row = -8; row <= 8; row++) {
    for (let col = -7; col <= 7; col++) {
      const dx = col * 1.22 + (row & 1) * 0.61;
      const dz = row * 0.9;
      const r = hypot(dx, dz);
      if (r > 7.8) continue;
      const tint = r > 7.0 || abs(r - 2.8) < 0.42 ? 0x3f556e : gwPavers[(col + 2 * row + 25) % 5];
      box(tint, -84 + dx, gwPlazaY - 0.036, 70 + dz, 1.16, 0.11, 0.84, art.stone);
    }
  }
  for (let x = -78; x <= -68; x += 0.9) {
    const z = lerp(68.5, 66, (x + 78) / 10);
    box(sin(x * 7) > 0 ? 0x6a829c : 0x839bb3, x, height(x, z) - 0.036, z, 0.84, 0.11, 4.6, art.stone);
  }

  lodge(zone, -96, 65, 0.65, 0x3b76a8, false);
  alpineTent(-79, 82, -2.4, 0x3b86a8);
  alpineTent(-101, 74, 1.25, 0x5c68a6);
  cart(zone, -76, 74);
  for (const [cx, cz] of [
    [-91, 72],
    [-89, 73],
    [-79, 77],
    [-96, 77],
  ]) {
    crate(zone, cx, height(cx, cz), cz);
    block(cx, cz, 0.58);
  }

  // 4-sided snow-dusted alpine stone outpost walls enclosing x in [-110, -70], z in [57, 89]
  // with a wide arched East Outpost Gate opening at x = -70, z in [61.5, 70.5]
  const addGlacierWallSpan = (x0: number, z0: number, x1: number, z1: number, outwardYaw: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = hypot(dx, dz);
    if (len < 1.2) return;
    const steps = Math.max(1, Math.round(len / 4.4));
    const segLen = len / steps;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const wx = x0 + dx * t;
      const wz = z0 + dz * t;
      const wy = height(wx, wz);
      glb("/assets/world/town-wall-segment.glb", {
        x: wx,
        y: wy - 0.08,
        z: wz,
        yaw: outwardYaw,
        targetWidth: segLen + 0.16,
        targetHeight: 3.65,
        color: 0x9bb4cc,
      });
      const cCount = Math.max(2, Math.ceil(segLen / 1.45));
      for (let c = 0; c < cCount; c++) {
        const ct = (i + (c + 0.5) / cCount) / steps;
        block(x0 + dx * ct, z0 + dz * ct, 0.9);
      }
    }
  };
  addGlacierWallSpan(-110, 57, -70, 57, PI); // North outpost wall
  addGlacierWallSpan(-110, 89, -70, 89, 0); // South outpost wall
  addGlacierWallSpan(-110, 57, -110, 89, -PI / 2); // West outpost wall
  addGlacierWallSpan(-70, 57, -70, 61.5, PI / 2); // East wall north of gate
  addGlacierWallSpan(-70, 70.5, -70, 89, PI / 2); // East wall south of gate

  // 4 glowing corner watch-lantern pillars on Glacier Watch Outpost's frost-slate wall corners
  for (const [lx, lz, lyaw] of [
    [-110, 57, PI * 0.75],
    [-70, 57, -PI * 0.75],
    [-110, 89, PI * 0.25],
    [-70, 89, -PI * 0.25],
  ]) {
    const ly = height(lx, lz);
    glb("/assets/world/lantern-pillar.glb", {
      x: lx,
      y: ly - 0.05,
      z: lz,
      yaw: lyaw,
      targetHeight: 5.2,
    });
    halo(auroraTeal, lx, ly + 4.2, lz, 2.2);
    block(lx, lz, 0.95);
  }

  // Grand Glacier Watch Outpost East Gatehouse Archway at (-70, 66) using Astra 6.3 frostspire-ice-arch.glb
  // Packed dims: W 10.400 x H 6.240 x D 3.000, walkable inner clearance = 63.85% (~8.81m clear at targetWidth 13.8!)
  const ogx = -70;
  const ogz = 66;
  const ogy = height(ogx, ogz);
  glb("/assets/world/frostspire-ice-arch.glb", {
    x: ogx,
    y: ogy - 0.12,
    z: ogz,
    yaw: PI / 2,
    targetWidth: 13.8,
    targetHeight: 8.3,
  });
  for (const s of [-1, 1]) {
    const pz = ogz + s * 4.85;
    glb("/assets/world/lantern-pillar.glb", {
      x: ogx + 0.65,
      y: ogy - 0.05,
      z: pz,
      yaw: PI / 2,
      targetHeight: 4.8,
    });
    halo(auroraTeal, ogx + 0.65, ogy + 3.9, pz, 2.2);
    block(ogx, pz, 1.15);
  }

  // 3. NW Starlight Shrine (-84, -74) holding col_r5_ice_crank
  zone.reserved.push({ x: -84, z: -74, r: 9.5 });
  const smY = height(-84, -74);
  round(slateMid, -84, smY - 0.08, -74, 6.2, 0.24, art.stone, "disc");
  ring(auroraTeal, -84, smY + 0.06, -74, 5.4, art.jewel);
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.22;
    const cx = -84 + cos(a) * 8.4;
    const cz = -74 + sin(a) * 8.4;
    // Leave southern trail entrance open through the Frostspire Ice Arch at (-84, -62)!
    if (cz > -68 && abs(cx + 84) < 4.5) continue;
    glb("/assets/world/glacier-crystal-cluster.glb", {
      x: cx,
      y: height(cx, cz) - 0.08,
      z: cz,
      yaw: a,
      targetHeight: 4.4 + (i % 2) * 1.1,
    });
    halo(iceCyan, cx, height(cx, cz) + 3.0, cz, 2.6);
    block(cx, cz, 1.15);
  }
  for (const [lx, lz] of [
    [-77, -67],
    [-91, -67],
  ]) {
    glb("/assets/world/lantern-pillar.glb", {
      x: lx,
      y: height(lx, lz) - 0.05,
      z: lz,
      yaw: 0,
      targetHeight: 4.6,
    });
    halo(auroraTeal, lx, height(lx, lz) + 3.7, lz, 2.0);
    block(lx, lz, 0.8);
  }

  // 4. Mirrorlake Icebridge & Physically Sealed Crevasse Barrier for gate_r5_icebridge (-4, 28)
  for (const b of frostBridges) {
    const dx = b.x1 - b.x0;
    const dz = b.z1 - b.z0;
    const ux = dx / b.len;
    const uz = dz / b.len;
    const rx = -uz;
    const rz = ux;
    const bYaw = Math.atan2(dx, dz);
    const steps = Math.max(14, Math.round(b.len * 1.4));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = b.x0 + dx * t;
      const pz = b.z0 + dz * t;
      const py = lerp(b.y0, b.y1, t) + b.arch * sin(PI * t);
      box(
        i % 3 === 0 ? plankWarm : plankFrost,
        px,
        py - 0.12,
        pz,
        b.halfW * 2.04,
        0.22,
        b.len / steps + 0.1,
        art.stone,
        0,
        bYaw,
      );
      if (i % 4 === 0 || i === steps) {
        for (const side of [-1, 1]) {
          const sx = px + rx * side * (b.halfW + 0.16);
          const sz = pz + rz * side * (b.halfW + 0.16);
          round(slateMid, sx, py + 0.65, sz, 0.18, 1.65, art.stone);
          if (i === 0 || i === steps || i === Math.floor(steps / 2)) {
            lantern(zone, sx, py + 1.5, sz, auroraTeal);
          }
        }
      }
      if (i < steps) {
        const nt = (i + 1) / steps;
        const nx = b.x0 + dx * nt;
        const nz = b.z0 + dz * nt;
        const ny = lerp(b.y0, b.y1, nt) + b.arch * sin(PI * nt);
        for (const side of [-1, 1]) {
          const off = side * (b.halfW + 0.16);
          line(
            frostStone,
            [px + rx * off, py + 1.2, pz + rz * off],
            [nx + rx * off, ny + 1.2, nz + rz * off],
            0.06,
            art.stone,
          );
        }
      }
      // Side rail colliders strictly outside the walkable bridge deck
      if (i >= 2 && i <= steps - 2 && i % 2 === 0) {
        for (const side of [-1, 1]) {
          block(px + rx * side * (b.halfW + 0.45), pz + rz * side * (b.halfW + 0.45), 0.35);
        }
      }
    }
  }

  // Luminous glacier ice fissures tucked along the crevasse north & south of Mirrorlake Icebridge
  for (const [vx, vz, vyaw] of [
    [4, 26, 0.08],
    [4.2, 16, -0.14],
    [3.8, -12, 0.12],
    [4.1, -46, -0.08],
    [3.9, 44, 0.15],
    [4.0, 76, -0.1],
    [72, -52, 0.65],
    [98, -64, -0.5],
    [68, -94, 0.45],
  ]) {
    iceFissure(vx, vz, vyaw, 4.4);
  }

  // Full north-Veil-to-south-Veil glacier boulder ridge along x ≈ 4 open ONLY across Mirrorlake Icebridge plugged by gate_r5_icebridge (-4, 28)
  zone.reserved.push({ x: -4, z: 28, r: 5.8 }, { x: -9.5, z: 28, r: 4.2 }, { x: 14, z: 23.5, r: 4.5 });
  boulderBarrier(
    zone,
    [
      [-5.0, 24.0],
      [-1.5, 16],
      [4, 6],
      [4, -125],
    ],
    "/assets/world/glacier-crystal-cluster.glb",
    { step: 1.6, colliderRadius: 1.35, minH: 3.1, maxH: 4.8 },
  );
  boulderBarrier(
    zone,
    [
      [-3.0, 32.0],
      [1.0, 40],
      [4, 50],
      [4, 125],
    ],
    "/assets/world/glacier-crystal-cluster.glb",
    { step: 1.6, colliderRadius: 1.35, minH: 3.1, maxH: 4.8 },
  );

  // 5. Sub-Area 2: Crystal Gorge, Stray Crown Ice Camp & Physically Sealed Glacier Wall for gate_r5_glacier (30, -24)
  // Spans continuously from Mirrorlake Crevasse (4, -24) -> west gate post (25.0, -24) [gate_r5_glacier (30, -24)] (35.0, -24) -> East Veil (135, -24).
  // Leaves Crystal Gorge Camp (24, 24), SE Icicle Overlook (82, 58), Stray Crown Ice Camp (52, -16) & col_r5_star_lens (56, -18) reachable BEFORE unlock,
  // while sealing tr_r5_rival5 (42, -36), camp_observatory_approach (54, -46) & The Aurora Observatory cleanly behind gate_r5_glacier!
  zone.reserved.push(
    { x: 30, z: -24, r: 6.2 },
    { x: 26, z: 6, r: 4.2 },
    { x: 38, z: -6, r: 4.5 },
    { x: 52, z: -16, r: 5.0 },
    { x: 56, z: -18, r: 4.0 },
  );
  boulderBarrier(
    zone,
    [
      [4, -24],
      [20, -24],
    ],
    "/assets/world/glacier-crystal-cluster.glb",
    { step: 1.6, colliderRadius: 1.35, minH: 3.0, maxH: 4.6 },
  );
  fencePolyline(zone, [
    [19.5, -24],
    [25.0, -24],
  ]);
  fencePolyline(zone, [
    [35.0, -24],
    [52, -24],
  ]);
  boulderBarrier(
    zone,
    [
      [52, -24],
      [84, -24],
      [112, -24],
      [135, -24],
    ],
    "/assets/world/glacier-crystal-cluster.glb",
    { step: 1.6, colliderRadius: 1.35, minH: 3.0, maxH: 4.7 },
  );

  // Stray Crown Ice Camp expedition crates & banners around Bram & Trix (52, -16) — banners vanish once r5_camp_cleared!
  const iceCampBanners = moving("Frostspire Stray Crown Banners", 0, 0, 0, () => {
    for (const [bx, bz] of [
      [33, -3],
      [44, -9],
      [46, -15],
      [59, -15],
    ]) {
      banner(zone, bx, height(bx, bz) + 2.4, bz);
    }
  });
  story.push((p) => {
    iceCampBanners.visible = !p.storyFlags.includes("r5_camp_cleared");
  });
  for (const [cx, cz] of [
    [32, -9],
    [34, -10],
    [47, -12],
    [60, -19],
    [50, -11],
  ]) {
    crate(zone, cx, height(cx, cz), cz);
    block(cx, cz, 0.6);
  }
  // Subtle luminous ice ring framing the stolen Aurora Star Lens at (56, -18)
  ring(auroraTeal, 56, height(56, -18) + 0.05, -18, 2.2, art.jewel);

  // Hero Astra 6.3 Glacier Crystal Clusters across Crystal Gorge, SE Icicle Overlook & Observatory Approach
  for (const [ax, az, ah] of [
    [20, -14, 5.0],
    [62, -2, 4.8],
    [66, -17, 5.4],
    [16, 14, 4.2],
    [34, 24, 4.4],
    [76, 62, 5.2],
    [88, 54, 4.8],
    [92, 6, 5.2],
    [102, 16, 5.6],
    [60, -34, 4.5],
  ]) {
    const ay = height(ax, az);
    glb("/assets/world/glacier-crystal-cluster.glb", {
      x: ax,
      y: ay - 0.08,
      z: az,
      yaw: ax * 0.29 + az * 0.17,
      targetHeight: ah,
    });
    halo(iceCyan, ax, ay + ah * 0.66, az, 2.8);
    block(ax, az, 1.15);
  }

  // Scenic Astra 6.3 Frostspire Ice Arches spanning alpine passes (inner clearance 63.85%!)
  for (const [ax, az, ayaw, aw] of FROST_ARCHES) {
    const ay = height(ax, az);
    glb("/assets/world/frostspire-ice-arch.glb", {
      x: ax,
      y: ay - 0.12,
      z: az,
      yaw: ayaw,
      targetWidth: aw,
    });
    for (const dx of [-aw * 0.4, aw * 0.4]) {
      zone.reserved.push({ x: ax + dx * cos(ayaw), z: az - dx * sin(ayaw), r: 2.5 });
    }
  }

  // 6. Sub-Area 3: Grand Observatory Ramp, The Aurora Observatory (84, -78, r=20) & NE Skybound Way Arch Terrace (102, -94)
  const rampSteps = 18;
  const rampYaw = Math.atan2(12, -12);
  const rampRx = cos(rampYaw),
    rampRz = -sin(rampYaw);
  for (let i = 0; i <= rampSteps; i++) {
    const t = i / rampSteps;
    const px = lerp(60, 72, t);
    const pz = lerp(-54, -66, t);
    const py = height(px, pz);
    box(i % 2 ? slateMid : slateDark, px, py - 0.12, pz, 8.2, 0.24, 1.05, art.stone, 0, rampYaw);
    if (i % 5 === 0) {
      for (const s of [-1, 1]) {
        const lx = px + rampRx * s * 4.35;
        const lz = pz + rampRz * s * 4.35;
        glb("/assets/world/lantern-pillar.glb", {
          x: lx,
          y: py - 0.05,
          z: lz,
          yaw: rampYaw,
          targetHeight: 3.4,
        });
        halo(auroraTeal, lx, py + 2.8, lz, 1.9);
      }
    }
  }

  // Physically Sealed Observatory Ramp + Continuous Aurora Observatory Rim (r=20.3) + NE Skybound Arch Terrace (r=9.6) Balustrades
  // so gate_r5_observatory (62, -56) is the SOLE entrance onto The Aurora Observatory!
  zone.reserved.push(
    { x: 62, z: -56, r: 5.8 },
    { x: 64, z: -58, r: 4.5 },
    { x: 84, z: -78, r: 5.2 },
    { x: 102, z: -94, r: 5.0 },
  );
  const obsCx = 84,
    obsCz = -78,
    obsRimR = 20.3;
  const obsArc = (a0: number, a1: number, steps: number): Array<[number, number]> =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const a = lerp(a0, a1, k / steps);
      return [obsCx + cos(a) * obsRimR, obsCz + sin(a) * obsRimR];
    });
  const archCx = 102,
    archCz = -94,
    archTerraceR = 9.6;
  const archOuterArc = (a0: number, a1: number, steps: number): Array<[number, number]> =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const a = lerp(a0, a1, k / steps);
      return [archCx + cos(a) * archTerraceR, archCz + sin(a) * archTerraceR];
    });
  fencePolyline(zone, [
    [58.9, -59.1],
    ...obsArc(2.574, TAU - 0.9, 28),
    ...archOuterArc(2.788, 2.042 + TAU, 18),
    ...obsArc(TAU - 0.553, TAU + 2.138, 28),
    [65.1, -52.9],
  ]);

  // The Aurora Observatory circular carved frost-slate & starlight-brass floor centered at (84, -78)
  const obsY = height(obsCx, obsCz);
  const obsR = 20.0;
  round(slateDark, obsCx, obsY - 0.48, obsCz, obsR + 0.7, 0.88, art.stone, "disc");
  round(slateMid, obsCx, obsY - 0.08, obsCz, obsR, 0.16, art.stone, "disc");
  ring(gold, obsCx, obsY + 0.03, obsCz, obsR - 0.9, art.paint);
  ring(iceCyan, obsCx, obsY + 0.04, obsCz, 10.6, art.jewel);
  ring(gold, obsCx, obsY + 0.04, obsCz, 5.2, art.paint);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    box(
      i % 2 === 0 ? iceCyan : slateDark,
      obsCx + cos(a) * 13.5,
      obsY + 0.015,
      obsCz + sin(a) * 13.5,
      11.0,
      0.05,
      i % 2 === 0 ? 0.26 : 0.5,
      i % 2 === 0 ? art.jewel : art.stone,
      0,
      -a,
    );
  }
  // 6 Observatory Perimeter Lantern Pillars flanking the Sanctum rim
  for (const a of [0.18, 1.02, 1.72, 3.05, 3.88, 4.7]) {
    const px = obsCx + cos(a) * 18.6;
    const pz = obsCz + sin(a) * 18.6;
    glb("/assets/world/lantern-pillar.glb", {
      x: px,
      y: obsY - 0.05,
      z: pz,
      yaw: a,
      targetHeight: 4.8,
    });
    halo(auroraTeal, px, obsY + 4.0, pz, 2.4);
  }

  // Hero Centerpiece: Astra 6.3 Aurora Observatory Dome (packed W 5.825 x H 6.741 x D 5.825) behind Warden Astrid (84, -78) at (84.5, -85.5)
  const domeX = 84.5,
    domeZ = -85.5;
  const domeFinialPos: XYZ = [domeX, obsY + 6.95, domeZ];
  glb("/assets/world/aurora-observatory-dome.glb", {
    x: domeX,
    y: obsY - 0.04,
    z: domeZ,
    yaw: -0.78,
    targetHeight: 7.4,
  });
  block(domeX, domeZ, 3.25);
  const domeGlow = halo(auroraTeal, domeX, obsY + 6.6, domeZ, 5.2);
  const domeFlare = moving("Aurora Observatory Dome Flare", domeX, obsY + 7.2, domeZ, () => {
    halo(auroraTeal, 0, 0, 0, 11.2);
    halo(starViolet, 0, 0.8, 0, 7.4, true);
  });
  ticks.push((_, t) => {
    domeGlow.scale.setScalar(art.reduced.matches ? 5.2 : 5.2 + 0.42 * sin(t * 2.1));
  });

  // 2 Aurora Prism Sanctum Switches at (72, -88) & (94, -68) using Astra 6.3 starfrost-prism-pedestal.glb (packed W 2.206 x H 3.058 x D 2.206)
  const obsSwitches = SANCTUM_SWITCHES.filter((s) => s.zoneId === FROST);
  const prismSpecs =
    obsSwitches.length > 0
      ? obsSwitches.map((s) => ({ id: s.id, x: s.x, z: s.z, flagId: s.flagId }))
      : [
          { id: "sw_r5_1", x: 72, z: -88, flagId: "prism_r5_1" },
          { id: "sw_r5_2", x: 94, z: -68, flagId: "prism_r5_2" },
        ];
  story.push((p) => {
    domeFlare.visible = prismSpecs.every((spec) => p.storyFlags.includes(spec.flagId));
  });
  prismSpecs.forEach(({ x, z, id, flagId }, idx) => {
    const y = height(x, z);
    const faceYaw = Math.atan2(domeX - x, domeZ - z);
    glb("/assets/world/starfrost-prism-pedestal.glb", {
      x,
      y: y - 0.04,
      z,
      yaw: faceYaw,
      targetHeight: 3.15,
    });
    block(x, z, 1.05);
    const crystalY = y + 2.65;
    const prismCore = moving(id, x, crystalY, z, () => {
      ring(gold, 0, 0, 0, 0.44, art.paint, true);
      part("gem", art.jewel, auroraTeal, 0, 0, 0, 0.24, 0.42, 0.24);
      halo(iceCyan, 0, 0, 0, 2.8);
    });
    const auroraBeam = moving(`${id}_beam`, x, crystalY, z, () => {
      const target: XYZ = [domeFinialPos[0] - x, domeFinialPos[1] - crystalY, domeFinialPos[2] - z];
      line(auroraTeal, [0, 0, 0], target, 0.24, art.beam);
      line(0xe8fdff, [0, 0, 0], target, 0.065, art.jewel);
      halo(starViolet, 0, 0, 0, 4.4);
    });
    story.push((p) => (auroraBeam.visible = p.storyFlags.includes(flagId)));
    ticks.push((_, t) => {
      prismCore.rotation.y = t * (auroraBeam.visible ? 2.4 : 0.7) + idx;
      prismCore.position.y = crystalY + 0.1 * sin(t * 2.6 + idx);
    });
  });

  // NE frost-slate skybridge & circular Skybound Way Arch terrace at (102, -94)
  const archTerraceY = height(archCx, archCz);
  round(slateDark, archCx, archTerraceY - 0.26, archCz, 8.8, 0.46, art.stone, "disc");
  round(slateMid, archCx, archTerraceY - 0.06, archCz, 8.4, 0.14, art.stone, "disc");
  ring(gold, archCx, archTerraceY + 0.03, archCz, 7.8, art.paint);
  const archSkyYaw = Math.atan2(archCx - 92, archCz + 85);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const px = lerp(92, archCx, t);
    const pz = lerp(-85, archCz, t);
    box(i % 2 ? slateMid : slateDark, px, archTerraceY - 0.08, pz, 6.4, 0.22, 1.05, art.stone, 0, archSkyYaw);
  }

  // 7. Shimmering Aurora Borealis Sky Curtains arching over Frostspire Peaks (1 GPU draw call, zero PointLights!)
  const auroraGeo = new THREE.PlaneGeometry(240, 42, 64, 10);
  const aPos = auroraGeo.attributes.position;
  for (let i = 0; i < aPos.count; i++) {
    const u = aPos.getX(i) / 120;
    const v = aPos.getY(i);
    const arcX = u * 125;
    const arcZ = -112 + u * u * 56 + sin(u * 3.8) * 16;
    const arcY = 48 + v + cos(u * 2.5) * 6;
    aPos.setXYZ(i, arcX, arcY, arcZ);
  }
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { time: art.wind, dusk: art.dusk },
    vertexShader: `
      uniform float time;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(uv.x * 12.0 + time * 0.42) * 5.2 + cos(uv.x * 23.0 - time * 0.3) * 2.4;
        p.y += sin(uv.x * 7.5 - time * 0.35) * 2.2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float time, dusk;
      varying vec2 vUv;
      void main() {
        float bands = 0.52 + 0.48 * sin(vUv.x * 26.0 + time * 0.55 + sin(vUv.x * 9.0 - time * 0.25) * 2.2);
        float streak = 0.55 + 0.45 * sin(vUv.x * 58.0 - time * 0.72);
        float vMask = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float hMask = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        vec3 emerald = vec3(0.24, 0.96, 0.78);
        vec3 cyan = vec3(0.36, 0.78, 1.0);
        vec3 violet = vec3(0.66, 0.48, 1.0);
        vec3 col = mix(emerald, cyan, smoothstep(0.25, 0.65, vUv.y));
        col = mix(col, violet, smoothstep(0.6, 0.98, vUv.y));
        float alpha = vMask * hMask * bands * streak * (0.26 + 0.36 * dusk);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const auroraCurtain = new THREE.Mesh(auroraGeo, auroraMat);
  auroraCurtain.name = "Frostspire Aurora Curtain";
  auroraCurtain.frustumCulled = false;
  root.add(auroraCurtain);

  // 8. Drifting crystalline snowflakes & starfrost motes (1 GPU draw call, zero extra PointLights!)
  const snowCount = 190;
  const sSeeds = new Float32Array(snowCount * 3);
  const sPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    const isAuroraSpark = i < 48;
    const mx = isAuroraSpark ? 56 + rng() * 58 : -124 + rng() * 248;
    const mz = isAuroraSpark ? -106 + rng() * 58 : -114 + rng() * 228;
    const my = height(mx, mz) + 0.8 + rng() * (isAuroraSpark ? 7.2 : 11.5);
    sPos[i * 3] = mx;
    sPos[i * 3 + 1] = my;
    sPos[i * 3 + 2] = mz;
    sSeeds[i * 3] = rng() * TAU;
    sSeeds[i * 3 + 1] = 0.55 + rng() * 1.1;
    sSeeds[i * 3 + 2] = isAuroraSpark ? 1.0 : 0.0;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  snowGeo.setAttribute("aSeed", new THREE.BufferAttribute(sSeeds, 3));
  const snowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: art.wind, dusk: art.dusk },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float time, dusk;
      varying float vBlink;
      varying float vKind;
      void main() {
        vec3 p = position;
        float ph = aSeed.x + time * aSeed.y;
        p.x += sin(ph * 0.6) * 1.6;
        p.y += aSeed.z > 0.5
          ? sin(ph * 0.85) * 0.85
          : 5.5 - mod(time * 1.15 * aSeed.y + aSeed.x * 2.0, 10.5);
        p.z += cos(ph * 0.52) * 1.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((66.0 + 34.0 * aSeed.z + 22.0 * dusk) / max(1.5, -mv.z), 2.5, 14.0);
        vBlink = (0.52 + 0.48 * sin(ph * 1.9)) * (0.72 + 0.28 * dusk);
        vKind = aSeed.z;
      }`,
    fragmentShader: `
      varying float vBlink;
      varying float vKind;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;
        float core = exp(-r2 * 20.0);
        vec3 col = mix(vec3(0.88, 0.96, 1.0), vec3(0.42, 0.96, 0.92), vKind);
        gl_FragColor = vec4(col * (1.1 + core * 0.85), core * vBlink);
      }`,
  });
  const snowMotes = new THREE.Points(snowGeo, snowMat);
  snowMotes.name = "Frostspire Snowflakes";
  snowMotes.frustumCulled = false;
  root.add(snowMotes);
  zone.cleanup.push(() => {
    auroraGeo.dispose();
    auroraMat.dispose();
    snowGeo.dispose();
    snowMat.dispose();
  });
}

// Starfall Citadel architectural thresholds ONLY using Astra 6.3 starfall-marble-arch.glb
// (packed bbox W 9.900 x H 6.500 x D 2.720, walkable inner width 63.43%, soffit 4.620m; outer pillars at +-0.409 * targetWidth).
// ZERO random open-field arches! Outer pillar colliders added cleanly after populateWilds().
const CITADEL_ARCHES: readonly (readonly [number, number, number, number])[] = [
  [0, 68, 0, 15.0], // Cloudgate Landing North Gateway (9.51m clear inner width!)
  [-44, 16, PI / 2, 13.8], // West Sunburst Cloister Entry (8.75m clear inner width!)
  [44, 16, PI / 2, 13.8], // East Prism Observatory Entry (8.75m clear inner width!)
  [0, -48, 0, 15.0], // North Starfall Dais Stairway framing gate_c1_dais (9.51m clear inner width!)
];

function citadelZone(zone: Zone, root: THREE.Group) {
  const {
    art,
    kit: { box, round, ring, line, halo, moving, shadow, glb },
    height,
    block,
    story,
    ticks,
    rng,
  } = zone;

  const marbleLight = 0x8290a6;
  const marbleSlate = 0x53627a;
  const marbleShadow = 0x3a4864;
  const burnishedGold = 0xc69d4b;
  const astralViolet = 0x7357d6;
  const starGold = 0xffdd8c;
  const moonSilver = 0xb8c4ff;
  const cometCyan = 0x82e6ff;

  // Modular starfall-balustrade-wall.glb perimeter spans (exact 4.000m packed span x 1.798m finial height)
  const addBalustradeSpan = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    outwardYaw: number,
    opts?: { wallH?: number; colliderRadius?: number },
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = hypot(dx, dz);
    if (len < 1.0) return;
    const steps = Math.max(1, Math.round(len / 4.0));
    const segLen = len / steps;
    const wallH = opts?.wallH ?? 2.05;
    const colR = opts?.colliderRadius ?? 0.95;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const wx = x0 + dx * t;
      const wz = z0 + dz * t;
      const wy = height(wx, wz);
      glb("/assets/world/starfall-balustrade-wall.glb", {
        x: wx,
        y: wy - 0.05,
        z: wz,
        yaw: outwardYaw,
        targetWidth: segLen + 0.12,
        targetHeight: wallH,
      });
      const cCount = Math.max(2, Math.ceil(segLen / 1.35));
      for (let c = 0; c < cCount; c++) {
        const ct = (i + (c + 0.5) / cCount) / steps;
        block(x0 + dx * ct, z0 + dz * ct, colR);
      }
    }
  };

  // Sculpted starfall-star-brazier.glb (packed W 1.234 x H 3.280 x D 1.234, baked emissive flame + additive halo, ZERO PointLights!)
  const addStarBrazier = (x: number, z: number, h = 3.5, flameCol = starGold, collide = true) => {
    const y = height(x, z);
    glb("/assets/world/starfall-star-brazier.glb", {
      x,
      y: y - 0.04,
      z,
      yaw: x * 0.17 + z * 0.11,
      targetHeight: h,
    });
    const glow = halo(flameCol, x, y + h * 0.86, z, 2.4);
    ticks.push((_, t) => {
      glow.scale.setScalar(art.reduced.matches ? 2.4 : 2.4 + 0.25 * sin(t * 2.6 + x * 0.3 + z * 0.2));
    });
    if (collide) block(x, z, 0.82);
  };

  // 1. Walled/Balustraded Safe Settlement: Cloudgate Landing (x in [-24, 24], z in [68, 106])
  // Paved marble-and-burnished-gold central plaza & ceremonial avenue from arch_c1_to_r1 (0, 102) north through North Gate (0, 68)
  const cgY = height(0, 87);
  const cgPavers = [marbleLight, 0x76859c, 0x677790, 0x8b98ae, marbleSlate];
  for (let row = -14; row <= 14; row++) {
    for (let col = -13; col <= 13; col++) {
      const dx = col * 1.48 + (row & 1) * 0.74;
      const dz = row * 1.15;
      if (abs(dx) > 21.5 || abs(dz) > 16.5) continue;
      const dist = hypot(dx, dz);
      const onRoad = abs(dx) < 3.6;
      const isTrim = abs(dist - 8.2) < 0.75 || (onRoad && abs(abs(dx) - 3.2) < 0.6);
      const tint = isTrim ? burnishedGold : onRoad ? marbleSlate : cgPavers[(col + 2 * row + 50) % 5];
      box(tint, dx, cgY - 0.04, 87 + dz, 1.42, 0.1, 1.08, art.stone);
    }
  }
  ring(burnishedGold, 0, cgY + 0.03, 87, 8.2, art.paint);
  ring(starGold, 0, cgY + 0.035, 87, 4.1, art.jewel);

  // 4-sided Cloudgate Landing balustrade perimeter enclosing [-24..24, 68..106] with single wide North Gate (x in [-6.8, +6.8] at z = 68)
  addBalustradeSpan(-24, 68, -6.8, 68, PI); // North wall west of North Gate
  addBalustradeSpan(6.8, 68, 24, 68, PI); // North wall east of North Gate
  addBalustradeSpan(-24, 106, 24, 106, 0); // South wall behind Cloudgate Return Arch
  addBalustradeSpan(-24, 68, -24, 106, -PI / 2); // West wall
  addBalustradeSpan(24, 68, 24, 106, PI / 2); // East wall

  // 4 Corner Star Braziers on Cloudgate Landing's walls + 2 flanking North Gate posts
  for (const [bx, bz] of [
    [-24, 68],
    [24, 68],
    [-24, 106],
    [24, 106],
  ]) {
    addStarBrazier(bx, bz, 4.2, starGold, true);
  }
  for (const sx of [-7.0, 7.0]) {
    addStarBrazier(sx, 66.2, 3.6, starGold, false);
  }
  // Ceremonial prism obelisks flanking Cloudgate Landing's inner court (strictly clear of NPCs & campfire)
  for (const [ox, oz] of [
    [-19, 74],
    [19, 74],
    [-19, 98],
    [19, 98],
  ]) {
    const oy = height(ox, oz);
    glb("/assets/world/starfall-prism-obelisk.glb", {
      x: ox,
      y: oy - 0.06,
      z: oz,
      yaw: Math.atan2(-ox, 87 - oz),
      targetHeight: 4.8,
    });
    halo(starGold, ox, oy + 4.1, oz, 2.0);
    block(ox, oz, 1.2);
  }

  // 2. South Cloudbridge (Cloudgate North Gate (0, 68) -> Central Skycourt (0, 44))
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const pz = lerp(67, 44, t);
    const py = height(0, pz);
    box(i % 2 ? marbleLight : marbleSlate, 0, py - 0.08, pz, 8.6, 0.2, 1.85, art.stone);
    box(burnishedGold, -4.1, py + 0.04, pz, 0.34, 0.12, 1.8, art.paint);
    box(burnishedGold, 4.1, py + 0.04, pz, 0.34, 0.12, 1.8, art.paint);
    if (i === 4 || i === 10) {
      addStarBrazier(-4.8, pz, 3.2, starGold, true);
      addStarBrazier(4.8, pz, 3.2, starGold, true);
    }
  }

  // 3. Central Skycourt (0, 14) & North Starwalk leading to Comet Seal Sanctuary (0, -24)
  const scY = height(0, 14);
  round(marbleShadow, 0, scY - 0.16, 14, 15.6, 0.28, art.stone, "disc");
  round(marbleLight, 0, scY - 0.05, 14, 14.8, 0.14, art.stone, "disc");
  ring(burnishedGold, 0, scY + 0.03, 14, 14.0, art.paint);
  ring(astralViolet, 0, scY + 0.04, 14, 7.6, art.jewel);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    box(
      i % 2 ? marbleSlate : burnishedGold,
      cos(a) * 10.2,
      scY + 0.01,
      14 + sin(a) * 10.2,
      7.2,
      0.06,
      0.34,
      i % 2 ? art.stone : art.paint,
      0,
      -a,
    );
  }
  for (const [ox, oz] of [
    [-14, 28],
    [14, 28],
    [-14, 0],
    [14, 0],
  ]) {
    const oy = height(ox, oz);
    glb("/assets/world/starfall-prism-obelisk.glb", {
      x: ox,
      y: oy - 0.06,
      z: oz,
      yaw: Math.atan2(-ox, 14 - oz),
      targetHeight: 5.4,
    });
    halo(astralViolet, ox, oy + 4.6, oz, 2.3);
    block(ox, oz, 1.35);
  }

  // Comet Seal Sanctuary dais at (0, -24) + Central Skycourt West/East Overlook medallions (-24, -12) & (24, -12)
  const cometY = height(0, -24);
  round(marbleShadow, 0, cometY - 0.12, -24, 7.2, 0.24, art.stone, "disc");
  round(marbleSlate, 0, cometY - 0.04, -24, 6.4, 0.12, art.stone, "disc");
  ring(cometCyan, 0, cometY + 0.04, -24, 5.6, art.jewel);
  for (const sx of [-7.8, 7.8]) {
    addStarBrazier(sx, -24, 3.6, cometCyan, true);
  }
  for (const [ox, oz, col] of [
    [-24, -12, starGold],
    [24, -12, cometCyan],
  ] as const) {
    const oy = height(ox, oz);
    round(marbleSlate, ox, oy - 0.05, oz, 4.4, 0.14, art.stone, "disc");
    ring(col, ox, oy + 0.03, oz, 3.8, art.jewel);
  }

  // 4. West & East Marble Skybridges spanning the cloud chasms to Sunburst Cloister & Prism Observatory
  for (const b of citadelBridges) {
    const dx = b.x1 - b.x0;
    const dz = b.z1 - b.z0;
    const ux = dx / b.len;
    const uz = dz / b.len;
    const rx = -uz;
    const rz = ux;
    const bYaw = Math.atan2(dx, dz);
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = b.x0 + dx * t;
      const pz = b.z0 + dz * t;
      const py = lerp(b.y0, b.y1, t) + b.arch * sin(PI * t);
      box(
        i % 2 ? marbleLight : marbleSlate,
        px,
        py - 0.12,
        pz,
        b.halfW * 2.04,
        0.24,
        b.len / steps + 0.12,
        art.stone,
        0,
        bYaw,
      );
      if (i % 4 === 0 || i === steps) {
        for (const side of [-1, 1]) {
          const sx = px + rx * side * (b.halfW + 0.18);
          const sz = pz + rz * side * (b.halfW + 0.18);
          round(marbleShadow, sx, py + 0.58, sz, 0.2, 1.45, art.stone);
          if (i === 0 || i === steps || i === 8) {
            halo(b.x0 < 0 ? starGold : moonSilver, sx, py + 1.45, sz, 1.5);
          }
        }
      }
      if (i < steps) {
        const nt = (i + 1) / steps;
        const nx = b.x0 + dx * nt;
        const nz = b.z0 + dz * nt;
        const ny = lerp(b.y0, b.y1, nt) + b.arch * sin(PI * nt);
        for (const side of [-1, 1]) {
          const off = side * (b.halfW + 0.18);
          line(
            burnishedGold,
            [px + rx * off, py + 1.15, pz + rz * off],
            [nx + rx * off, ny + 1.15, nz + rz * off],
            0.07,
            art.paint,
          );
        }
      }
      if (i >= 2 && i <= steps - 2 && i % 2 === 0) {
        for (const side of [-1, 1]) {
          block(px + rx * side * (b.halfW + 0.52), pz + rz * side * (b.halfW + 0.52), 0.35);
        }
      }
    }
  }

  // 5. West Terrace (Sunburst Cloister, Sun Seal at (-94, -18)) & East Terrace (Prism Observatory, Moon Seal at (94, -18))
  const buildSealSanctuary = (cx: number, cz: number, accent: number, haloCol: number) => {
    const sy = height(cx, cz);
    zone.reserved.push({ x: cx, z: cz, r: 9.5 });
    round(marbleShadow, cx, sy - 0.16, cz, 8.6, 0.28, art.stone, "disc");
    round(marbleLight, cx, sy - 0.05, cz, 7.8, 0.14, art.stone, "disc");
    ring(burnishedGold, cx, sy + 0.03, cz, 7.2, art.paint);
    ring(accent, cx, sy + 0.04, cz, 4.4, art.jewel);
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5 + (cx < 0 ? 0.65 : -0.65);
      const px = cx + cos(a) * 10.2;
      const pz = cz + sin(a) * 10.2;
      // Leave approach lane from the sanctuary guardian open!
      if (pz > cz + 3.0 && abs(px - cx) < 6.5) continue;
      const h = 5.2 + (i % 2) * 0.9;
      glb("/assets/world/starfall-prism-obelisk.glb", {
        x: px,
        y: height(px, pz) - 0.06,
        z: pz,
        yaw: a + PI,
        targetHeight: h,
      });
      halo(haloCol, px, height(px, pz) + h * 0.84, pz, 2.5);
      block(px, pz, h * 0.24);
    }
  };
  buildSealSanctuary(-94, -18, starGold, starGold); // Sun Constellation Seal Sanctuary
  buildSealSanctuary(94, -18, moonSilver, astralViolet); // Moon Constellation Seal Sanctuary

  // SW & SE Secret Cloud Overlook stone pavilions framing Lore Tablets 1 & 2 (-92, 66) & (92, 66)
  for (const sx of [-92, 92]) {
    const sy = height(sx, 66);
    round(marbleShadow, sx, sy - 0.12, 66, 6.8, 0.22, art.stone, "disc");
    round(marbleSlate, sx, sy - 0.04, 66, 6.1, 0.12, art.stone, "disc");
    ring(burnishedGold, sx, sy + 0.03, 66, 5.4, art.paint);
    addStarBrazier(sx - 6.6, 66, 3.2, starGold, true);
    addStarBrazier(sx + 6.6, 66, 3.2, starGold, true);
  }

  // 6. Architectural Threshold Arches ONLY (4 real thresholds using starfall-marble-arch.glb)
  for (const [ax, az, ayaw, aw] of CITADEL_ARCHES) {
    const ay = height(ax, az);
    glb("/assets/world/starfall-marble-arch.glb", {
      x: ax,
      y: ay - 0.1,
      z: az,
      yaw: ayaw,
      targetWidth: aw,
    });
    for (const dx of [-aw * 0.409, aw * 0.409]) {
      zone.reserved.push({ x: ax + dx * cos(ayaw), z: az - dx * sin(ayaw), r: 2.5 });
    }
  }

  // 7. BFS-Sealed North Summit: The Starfall Dais (x in [-46, 46], z in [-108, -48])
  // Completely separated from Central/West/East terraces along z = -48 EXCEPT the single Grand North Starbridge (x in [-6..+6], z = -48)
  // plugged 100% tight by gate_c1_dais (halfWidth: 6.0, blockDepth: 2.0)!
  zone.reserved.push(
    { x: 0, z: -48, r: 6.2 },
    { x: -14, z: -58, r: 4.8 },
    { x: 0, z: -82, r: 6.0 },
    { x: 0, z: -96, r: 6.5 },
  );

  // Continuous solid balustrade + chasm barrier from West Veil (-135, -48) -> (-7.2, -48) and (+7.2, -48) -> East Veil (+135, -48)
  addBalustradeSpan(-46, -48, -7.2, -48, 0, { wallH: 2.25, colliderRadius: 1.25 });
  addBalustradeSpan(7.2, -48, 46, -48, 0, { wallH: 2.25, colliderRadius: 1.25 });
  // Outer cloud-chasm edge solid seal west of Dais (-135..-46) & east of Dais (46..135) along z = -48
  addBalustradeSpan(-135, -48, -46, -48, 0, { wallH: 2.0, colliderRadius: 1.35 });
  addBalustradeSpan(46, -48, 135, -48, 0, { wallH: 2.0, colliderRadius: 1.35 });

  // Starfall Dais West, East, and North perimeter balustrades enclosing [-46..46, -108..-48]
  addBalustradeSpan(-46, -108, -46, -48, -PI / 2, { wallH: 2.25, colliderRadius: 1.1 });
  addBalustradeSpan(46, -108, 46, -48, PI / 2, { wallH: 2.25, colliderRadius: 1.1 });
  addBalustradeSpan(-46, -108, 46, -108, PI, { wallH: 2.25, colliderRadius: 1.1 });

  // Grand North Starbridge carved marble stairway ascending from (0, -34) through gate_c1_dais (0, -48) up to (0, -56)
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const pz = lerp(-34, -56, t);
    const py = height(0, pz);
    box(i % 2 ? marbleLight : marbleSlate, 0, py - 0.1, pz, 11.4, 0.22, 1.55, art.stone);
    box(burnishedGold, -5.5, py + 0.04, pz, 0.36, 0.14, 1.5, art.paint);
    box(burnishedGold, 5.5, py + 0.04, pz, 0.36, 0.14, 1.5, art.paint);
  }

  // Three Constellation Seal Light Beacons flanking gate_c1_dais (light up as player collects Sun, Moon, and Comet Seals!)
  const sunSealBeacon = moving("c1_sun_seal_beacon", -7.8, height(-7.8, -46.2) + 3.4, -46.2, () => {
    halo(starGold, 0, 0, 0, 4.6);
    halo(0xfff4c4, 0, 0, 0, 2.4, true);
  });
  const moonSealBeacon = moving("c1_moon_seal_beacon", 7.8, height(7.8, -46.2) + 3.4, -46.2, () => {
    halo(moonSilver, 0, 0, 0, 4.6);
    halo(astralViolet, 0, 0, 0, 2.6, true);
  });
  const cometSealBeacon = moving("c1_comet_seal_beacon", 0, height(0, -48) + 9.2, -48, () => {
    halo(cometCyan, 0, 0, 0, 5.4);
    halo(starGold, 0, 0, 0, 3.0, true);
  });
  addStarBrazier(-7.8, -46.2, 3.6, starGold, false);
  addStarBrazier(7.8, -46.2, 3.6, moonSilver, false);
  story.push((p) => {
    sunSealBeacon.visible = p.collectedItems.includes("col_c1_sun_seal");
    moonSealBeacon.visible = p.collectedItems.includes("col_c1_moon_seal");
    cometSealBeacon.visible = p.collectedItems.includes("col_c1_comet_seal");
  });

  // Radiant non-PointLight celestial floor sigil centered on Captain Rook's championship arena (0, -82)
  const daisY = height(0, -82);
  round(marbleShadow, 0, daisY - 0.16, -82, 22.4, 0.28, art.stone, "disc");
  round(marbleSlate, 0, daisY - 0.05, -82, 21.4, 0.14, art.stone, "disc");
  ring(burnishedGold, 0, daisY + 0.03, -82, 20.6, art.paint);
  ring(astralViolet, 0, daisY + 0.04, -82, 13.8, art.jewel);
  ring(starGold, 0, daisY + 0.045, -82, 7.6, art.jewel);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    box(
      i % 2 === 0 ? burnishedGold : astralViolet,
      cos(a) * 14.0,
      daisY + 0.02,
      -82 + sin(a) * 14.0,
      12.4,
      0.06,
      i % 2 === 0 ? 0.34 : 0.22,
      i % 2 === 0 ? art.paint : art.jewel,
      0,
      -a,
    );
  }

  // Monumental Starfall Astrolabe Spire (packed W 2.728 x H 4.577 x D 2.728 -> at H=10.6m base radius = 3.16m) behind Captain Rook at (0, -96)
  const spireY = height(0, -96);
  glb("/assets/world/starfall-astrolabe-spire.glb", {
    x: 0,
    y: spireY - 0.06,
    z: -96,
    yaw: 0,
    targetHeight: 10.6,
  });
  shadow(0, spireY, -96, 6.4);
  block(0, -96, 3.2);
  const spireHalo = halo(starGold, 0, spireY + 7.2, -96, 6.8);
  const spireCrown = halo(astralViolet, 0, spireY + 10.2, -96, 8.6, true);
  ticks.push((_, t) => {
    spireHalo.scale.setScalar(art.reduced.matches ? 6.8 : 6.8 + 0.55 * sin(t * 1.9));
    spireCrown.scale.setScalar(art.reduced.matches ? 8.6 : 8.6 + 0.65 * cos(t * 1.4));
  });

  // Flanking Prism Obelisk monoliths & Star Braziers framing The Starfall Dais
  for (const [ox, oz, oh] of [
    [-16, -90, 6.4],
    [16, -90, 6.4],
    [-26, -78, 5.8],
    [26, -78, 5.8],
  ]) {
    const oy = height(ox, oz);
    glb("/assets/world/starfall-prism-obelisk.glb", {
      x: ox,
      y: oy - 0.06,
      z: oz,
      yaw: Math.atan2(-ox, -82 - oz),
      targetHeight: oh,
    });
    halo(astralViolet, ox, oy + oh * 0.84, oz, 2.8);
    block(ox, oz, oh * 0.25);
  }
  for (const [bx, bz] of [
    [-9, -62],
    [9, -62],
    [-14, -72],
    [14, -72],
    [-46, -48],
    [46, -48],
    [-46, -108],
    [46, -108],
  ]) {
    addStarBrazier(bx, bz, 4.2, starGold, true);
  }

  // 8. 1-Draw-Call GPU Shader Drifting Golden Cloud Sea below the floating sanctuary edges (ZERO PointLights!)
  const cloudSeaGeo = new THREE.PlaneGeometry(820, 820, 48, 48).rotateX(-PI / 2);
  const cloudSeaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: art.wind, dusk: art.dusk },
    vertexShader: `
      uniform float time;
      varying vec2 vWorldXZ;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.022 + time * 0.16) * cos(p.z * 0.019 - time * 0.12);
        float w2 = sin((p.x + p.z) * 0.041 - time * 0.22) * 0.5;
        p.y += (w1 + w2) * 2.1;
        vWave = w1 * 0.5 + 0.5;
        vWorldXZ = p.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float time, dusk;
      varying vec2 vWorldXZ;
      varying float vWave;
      void main() {
        vec2 uv = vWorldXZ * 0.012;
        float billow = 0.5 + 0.28 * sin(uv.x * 5.2 + time * 0.14 + sin(uv.y * 4.1 - time * 0.1))
                           + 0.22 * cos(uv.y * 6.4 - time * 0.11 + cos(uv.x * 3.8));
        float dist = length(vWorldXZ);
        float outerFade = 1.0 - smoothstep(230.0, 405.0, dist);
        vec3 twilightIndigo = vec3(0.32, 0.36, 0.54);
        vec3 warmGold = vec3(0.84, 0.66, 0.44);
        vec3 creamCrest = vec3(0.95, 0.82, 0.64);
        vec3 col = mix(twilightIndigo, warmGold, smoothstep(0.24, 0.72, billow * 0.7 + vWave * 0.3));
        col = mix(col, creamCrest, smoothstep(0.68, 0.96, billow) * (0.72 - 0.25 * dusk));
        gl_FragColor = vec4(col, outerFade * 0.88);
      }`,
  });
  const cloudSea = new THREE.Mesh(cloudSeaGeo, cloudSeaMat);
  cloudSea.name = "Starfall Golden Cloud Sea";
  cloudSea.position.y = -4.2;
  cloudSea.frustumCulled = false;
  root.add(cloudSea);

  // 9. 1-Draw-Call GPU Shader Twinkling Astral Stardust & Golden Twilight Motes (ZERO PointLights!)
  const moteCount = 210;
  const mPos = new Float32Array(moteCount * 3);
  const mSeeds = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const isSkyStar = i < 90;
    const mx = isSkyStar ? -170 + rng() * 340 : -120 + rng() * 240;
    const mz = isSkyStar ? -160 + rng() * 320 : -110 + rng() * 215;
    const my = isSkyStar ? 22 + rng() * 34 : height(clamp(mx, -134, 134), clamp(mz, -124, 124)) + 0.9 + rng() * 8.5;
    mPos[i * 3] = mx;
    mPos[i * 3 + 1] = my;
    mPos[i * 3 + 2] = mz;
    mSeeds[i * 3] = rng() * TAU;
    mSeeds[i * 3 + 1] = 0.65 + rng() * 1.15;
    mSeeds[i * 3 + 2] = isSkyStar ? 1.0 : 0.0;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(mPos, 3));
  moteGeo.setAttribute("aSeed", new THREE.BufferAttribute(mSeeds, 3));
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: art.wind, dusk: art.dusk },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float time, dusk;
      varying float vBlink;
      varying float vKind;
      void main() {
        vec3 p = position;
        float ph = aSeed.x + time * aSeed.y;
        if (aSeed.z < 0.5) {
          p.x += sin(ph * 0.55) * 1.5;
          p.y += sin(ph * 0.85) * 0.9;
          p.z += cos(ph * 0.48) * 1.3;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((68.0 + 38.0 * aSeed.z + 18.0 * dusk) / max(1.5, -mv.z), 2.5, 14.0);
        vBlink = (0.48 + 0.52 * sin(ph * 2.1)) * (0.76 + 0.24 * dusk);
        vKind = aSeed.z;
      }`,
    fragmentShader: `
      varying float vBlink;
      varying float vKind;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;
        float core = exp(-r2 * 22.0);
        vec3 goldSpark = vec3(1.0, 0.88, 0.54);
        vec3 starTint = vec3(0.76, 0.72, 1.0);
        vec3 col = mix(goldSpark, starTint, vKind);
        gl_FragColor = vec4(col * (1.1 + core * 0.8), core * vBlink);
      }`,
  });
  const starMotes = new THREE.Points(moteGeo, moteMat);
  starMotes.name = "Starfall Twilight Stardust";
  starMotes.frustumCulled = false;
  root.add(starMotes);

  zone.cleanup.push(() => {
    cloudSeaGeo.dispose();
    cloudSeaMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
  });
}
function ways(zone: Zone) {
  const {
    id,
    kit: { at, round, part, box, ring, halo, moving },
    height,
    art,
    block,
    story,
    ticks,
  } = zone;
  for (const arch of WAY_ARCHES.filter((a) => a.zoneId === id)) {
    const { x, z, yaw, unlockRequiresBadgeId: badge } = arch;
    const grand = arch.id === "arch_grand_citadel",
      r = grand ? 4 : 2.85,
      h = grand ? 6 : 4.4;
    const archY = height(x, z);
    const archFallback = moving(`arch_stone_${arch.id}`, x, archY, z, () => {
      for (const d of [-1, 1]) {
        const u = r * d;
        block(x + u * cos(yaw), z - u * sin(yaw), 0.92);
        round(stone, u, 0.37, 0, 1.24, 0.94);
        for (let j = 0; j < 5; j++)
          box(j % 2 ? 0xd4cdb3 : stone, u, (h * (j + 0.5)) / 5, 0, 1.46, h / 5 - 0.04, 1.68, art.stone);
        box(0x727a69, u, h * 0.56, 0.844, 0.67, h * 0.65, 0.12, art.stone);
        for (let j = 0; j < 3; j++)
          part(
            "gem",
            art.jewel,
            grand ? 0xffdd96 : 0x7dffe8,
            u,
            h * (0.33 + 0.22 * j),
            0.92,
            0.2,
            0.41,
            0.08,
          );
        round(stone, u, h, 0, 1.13, 0.53);
        lantern(zone, u, 0.86, 1.01, grand ? gold : 0x9effed);
      }
      for (let j = 0; j < 13; j++) {
        const a = (PI * j) / 12;
        box(
          j === 6 ? gold : stone,
          r * cos(a),
          h + r * sin(a),
          0,
          j === 6 ? 2.08 : 1.53,
          r * 0.317,
          1.7,
          art.stone,
          a,
        );
        if (j % 3 === 1) part("rock", art.leaf, moss, r * cos(a), h + r * sin(a) + 0.73, 0, 1, 0.48, 1);
      }
      ring(gold, 0, h + r, 0.91, 0.64, art.paint, true);
      part("gem", art.jewel, 0xb8ffff, 0, h + r, 1, 0.39, 0.68, 0.27);
      halo(0x81fff4, 0, h + r, 1.21, 2.6);
    });
    archFallback.rotation.y = yaw;
    at(x, archY, z, yaw, () => {
      const curtain = grand ? art.silver : arch.targetZoneId ? art.veil : art.amber;
      const surface = (name: string, material: THREE.ShaderMaterial) =>
        moving(name, 0, 0, 0, () => {
          part("plane", material, ivory, 0, (h + r) / 2, 0, 2 * r - 1, h + r, 1);
        });
      const portal = surface(arch.id + "_portal", art.portal);
      const veil = surface(arch.id, curtain);
      // Draw after the transparent ocean, with the parting veil over the gateway.
      portal.renderOrder = 1;
      veil.renderOrder = 2;
      const targetHeight = grand ? 10.6 : 7.8;
      void spawnWorldGlbInstance("/assets/world/archway.glb", { x, y: archY, z, yaw, targetHeight }).then((glb) => {
        if (!glb) return;
        enqueueWorldMount(() => {
          if (!archFallback.parent) return;
          archFallback.parent.add(glb);
          archFallback.visible = false;
          // The sculpted doorway is narrower and lower than the block arch.
          veil.scale.set((targetHeight * 0.5) / (2 * r - 1), (targetHeight * 0.73) / (h + r), 1);
          portal.scale.copy(veil.scale);
        });
      });
      let open = false;
      const opening = curtain.uniforms.opening;
      story.push((p) => {
        open = !!arch.targetZoneId && (!badge || isCompassBadgeActivated(badge, p));
        portal.visible = open;
        if (!badge) veil.visible = false;
        if (!open) {
          // The Citadel arch sits two units inside the north wall. Seal the
          // veil and join both pillars to the wall so players cannot slip
          // behind them. Story refreshes discard these temporary colliders.
          if (grand) {
            for (let dx = 1 - r; dx < r; dx++) block(x + dx, z, 0.92);
            for (const side of [-1, 1]) {
              block(x + side * (r + 0.5), z - 1, 0.92);
              block(x + side * (r + 1), z - 2, 0.92);
            }
          }
          veil.visible = true;
          opening.value = 0;
        }
      });
      ticks.push((dt) => {
        if (open && veil.visible) {
          opening.value = min(1, opening.value + dt * 1.4);
          veil.visible = opening.value < 1;
        }
      });
    });
  }
}

function pickups(zone: Zone, chests: WorldChest[]) {
  const {
    id,
    height,
    kit: { moving, box, halo, shadow },
    art,
    story,
    ticks,
  } = zone;
  for (const item of WORLD_COLLECTIBLES.filter((c) => c.zoneId === id)) {
    const { x, z, kind } = item,
      y = height(x, z),
      c = new THREE.Color(item.colorHex).getHex();
    const model = moving(item.id, x, y, z, () => {
      halo(c, 0, 0, 0, 2.35);
      halo(ivory, 0.45, 0.45, 0.16, 0.58, true);
    });
    const glbSpec =
      kind === "satchel"
        ? { url: "/assets/world/collectible-satchel.glb", h: 1.02, dy: -0.46 }
        : kind === "berry"
          ? { url: "/assets/world/collectible-berry.glb", h: 0.92, dy: -0.42 }
          : kind === "hat"
            ? { url: "/assets/world/collectible-hat.glb", h: 0.78, dy: -0.34 }
            : { url: "/assets/world/crystals.glb", h: 1.04, dy: -0.48 };
    void spawnWorldGlbInstance(glbSpec.url, {
      x: 0,
      y: glbSpec.dy,
      z: 0,
      yaw: 0,
      targetHeight: glbSpec.h,
    }).then((glb) => {
      if (!glb) return;
      enqueueWorldMount(() => {
        if (!model.parent) return;
        model.add(glb);
      });
    });
    story.push((p) => (model.visible = !p.collectedItems.includes(item.id)));
    ticks.push((_, t) => {
      model.rotation.y = t * 1.21 + x;
      model.position.y = y + 1.1 + 0.16 * sin(t * 2.37 + x);
    });
  }
  for (const chest of chests) {
    const { x, z } = chest;
    const y = height(x, z);
    const chestFallback = moving("ChestBody", 0, 0, 0, () => {
      shadow(0, 0, 0, 1.08);
      box(0x994129, 0, 0.42, 0, 1.53, 0.75, 0.94);
      const lid = moving("Lid", 0, 0.74, -0.48, () => {
        box(0xc35325, 0, 0.16, 0.48, 1.58, 0.34, 1.01);
        for (const s of [-1, 1]) box(gold, s * 0.57, 0.16, 0.48, 0.14, 0.39, 1.06, art.paint);
        box(gold, 0, -0.036, 1.04, 0.31, 0.33, 0.1, art.paint);
      });
      for (const d of [-1, 1]) box(gold, d * 0.57, 0.41, 0, 0.13, 0.73, 1, art.paint);
      ticks.push((dt) => {
        lid.rotation.x = THREE.MathUtils.damp(lid.rotation.x, chest.opened ? -1.91 : 0, 10, dt);
      });
    });
    chest.mesh = moving(chest.id, x, y, z, () => {
      chest.beacon = halo(gold, 0, 1.6, 0, 1.54, true);
      ticks.push((_, t) => {
        chest.beacon!.position.y = 1.55 + 0.16 * sin(t * 2 + x);
        chest.beacon!.visible = !chest.opened && chest.mesh!.visible;
      });
    });
    chest.mesh.add(chestFallback);
    void spawnWorldGlbInstance("/assets/world/chest.glb", {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      targetHeight: 1.12,
    }).then((glb) => {
      if (!glb) return;
      enqueueWorldMount(() => {
        if (!chest.mesh || !chest.mesh.parent) return;
        chest.mesh.add(glb);
        chestFallback.visible = false;
      });
    });
  }
}

function buildZone(
  id: PlayableZoneId,
  root: THREE.Group,
  art: Art,
  chests: WorldChest[],
  campfires: WorldCampfire[],
) {
  const kit = createKit(root, art);
  const { ground, water } = landscape(id, art, root);
  const colliders: Circle[] = [];
  const reserved = [
    ...TRAINERS,
    ...FRIENDLY_NPCS,
    ...WORLD_COLLECTIBLES,
    ...SANCTUM_SWITCHES,
    ...WAY_ARCHES,
  ]
    .filter((p) => p.zoneId === id)
    .map((p) => ({ x: p.x, z: p.z, r: 1.55 }));
  const pod = REGION_PODS[id];
  const spawnX =
    (id === CANOPY || id === CINDER || id === FROST) && pod.spawnX === 0 && pod.spawnZ === 0
      ? -88
      : pod.spawnX;
  const spawnZ =
    (id === CANOPY || id === CINDER || id === FROST) && pod.spawnX === 0 && pod.spawnZ === 0
      ? 76
      : pod.spawnZ;
  reserved.push({ x: spawnX, z: spawnZ, r: 3 });
  for (const { x, z } of [...chests, ...campfires]) reserved.push({ x, z, r: 2.8 });
  const zone: Zone = {
    id,
    kit,
    art,
    colliders,
    reserved,
    rng: randomStream(
      id === VALLEY
        ? 129
        : id === COAST
          ? 768
          : id === CANOPY
            ? 943
            : id === CINDER
              ? 1123
              : id === FROST
                ? 1381
                : 1627,
    ),
    height: (x, z) => terrainHeight(x, z, id),
    block: (x, z, r) => colliders.push({ x, z, r }),
    story: [],
    ticks: [],
    cleanup: [],
  };
  let compass: ReturnType<typeof createGrandCompassVfx> | undefined;
  if (id === VALLEY) {
    beaconTown(zone);
    const effects = new THREE.Group();
    effects.position.set(0, plazaFloor, compassPlaza.z);
    root.add(effects);
    compass = createGrandCompassVfx(effects, randomStream(71));
    zone.story.push(compass.setStory);
    zone.ticks.push(compass.update);
    zone.cleanup.push(compass.dispose);
    meadow(zone);
    courtyard(zone);
  } else if (id === COAST) {
    saltpray(zone);
    lighthouse(zone);
  } else if (id === CANOPY) {
    canopyZone(zone, root);
  } else if (id === CINDER) {
    cinderZone(zone, root);
  } else if (id === FROST) {
    frostZone(zone, root);
  } else {
    citadelZone(zone, root);
  }
  for (const gate of PROGRESSION_GATES.filter((g) => g.zoneId === id)) {
    const { x, z } = gate;
    const gateNode = kit.moving(`progression_gate_${gate.id}`, x, zone.height(x, z) - 0.04, z, () => {
      kit.halo(gold, 0, 1.55, 0, 2.2);
    });
    const facingYaw = gate.yaw + (gate.approachSign === -1 ? PI : 0);
    gateNode.rotation.y = facingYaw;
    // Follow the cross slope so the downhill post meets the ground on Windmill Hill.
    const dx = gate.halfWidth * cos(facingYaw);
    const dz = -gate.halfWidth * sin(facingYaw);
    const rise = zone.height(x + dx, z + dz) - zone.height(x - dx, z - dz);
    void spawnWorldGlbInstance("/assets/world/route-barrier-gate.glb", {
      x: 0, y: 0, z: 0, targetHeight: 2.65,
      roll: Math.atan2(rise, gate.halfWidth * 2),
      scaleMul: [(gate.halfWidth * 2) / 6.4, 1, 1],
    }).then((model) => {
      if (!model) return;
      enqueueWorldMount(() => {
        if (gateNode.parent) gateNode.add(model);
      });
    });
    zone.story.push((p) => {
      gateNode.visible = !isProgressionGateOpen(gate, p);
    });
  }
  for (const camp of campfires) fire(zone, camp);
  ways(zone);
  pickups(zone, chests);
  const treeSpecies = populateWilds(zone);
  // Rotated arch bases would change the seeded placement of unrelated trees and rocks.
  if (id === COAST) {
    for (const [ax, az, yaw] of COASTAL_ARCHES) {
      for (const dx of [-4.7, 4.7]) zone.block(ax + dx * cos(yaw), az - dx * sin(yaw), 1.85);
    }
  } else if (id === CINDER) {
    for (const [ax, az, yaw, aw] of CINDER_ARCHES) {
      for (const dx of [-aw * 0.4, aw * 0.4]) zone.block(ax + dx * cos(yaw), az - dx * sin(yaw), 1.55);
    }
  } else if (id === FROST) {
    for (const [ax, az, yaw, aw] of FROST_ARCHES) {
      for (const dx of [-aw * 0.41, aw * 0.41]) zone.block(ax + dx * cos(yaw), az - dx * sin(yaw), 1.45);
    }
  } else if (id === CITADEL) {
    for (const [ax, az, yaw, aw] of CITADEL_ARCHES) {
      for (const dx of [-aw * 0.409, aw * 0.409]) zone.block(ax + dx * cos(yaw), az - dx * sin(yaw), 1.35);
    }
  }
  const groveTriangles = kit.finish();
  // Separate seed: visual density must never advance the world-generation RNG.
  const flowers =
    id === CANOPY || id === CINDER || id === FROST || id === CITADEL
      ? () => {}
      : wayside(root, art.grass, id === COAST, randomStream(412), (x, z) => {
          if (id === COAST) {
            if (
              onDeck(x, z) ||
              (x >= -158 && x <= -86 && z >= -30 && z <= 40) ||
              (x >= 106 && x <= 142 && z >= 46 && z <= 100) ||
              (x >= 118 && x <= 152 && z >= -102 && z <= -62)
            )
              return null;
          } else {
            if (trailDistance(x, z) < 2.54 || (x >= 156 && x <= 188 && abs(z + 62) < 3)) return null;
            if (abs(x) < 12 && abs(z + 44) < 19) return null;
            if (abs(x - 62) < 16 && abs(z - 142) < 4) return null;
          }
          const y = zone.height(x, z);
          if (y < .08 || reserved.some(p => (x-p.x)**2 + (z-p.z)**2 < p.r**2)) return null;
          return y;
        });
  const details =
    id === CANOPY || id === CINDER || id === FROST || id === CITADEL
      ? () => {}
      : fieldDetails(root, id === COAST, zone.height, creek, art.ripples);
  // Add solid banks after tree generation so scenery elsewhere doesn't move.
  if (id === VALLEY) for (const z of springs) {
    for (const j of [-2, 0, 2]) zone.block(creek(z) - 5.87 - .16 * sin(j), z + j * .91, 1.12);
  }
  const fixed = colliders.length;
  return {
    ground,
    water,
    colliders,
    flowers,
    details,
    scenery: kit.scenery,
    stats: { groveTriangles, treeSpecies },
    ticks: zone.ticks,
    compass,
    setStory(p: WildreachStoryVisualState) {
      colliders.length = fixed;
      for (const apply of zone.story) apply(p);
    },
    dispose() {
      kit.retire();
      for (const release of zone.cleanup) release();
      const geometries = new Set<THREE.BufferGeometry>(Object.values(kit.shapes));
      root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) obj.dispose();
        if (obj instanceof THREE.Mesh && !obj.userData.sharedGlbGeometry) {
          geometries.add(obj.geometry);
        }
      });
      for (const geo of geometries) geo.dispose();
      root.clear();
      for (const c of chests) {
        delete c.mesh;
        delete c.beacon;
      }
    },
  };
}

function areaName(x: number, z: number, id: PlayableZoneId) {
  if (id === VALLEY) {
    if (z <= -22 && z >= -68 && x >= -39 && x <= 31) return REGION_PODS.beacon_town.name;
    if (x >= 142 && z <= -34) return "The Moss Courtyard";
    if (x >= 106 && z < 60) return "Sunstone Ridge";
    if (hypot(x - 168, z - 96) < 42) return "Old Windmill Hill";
    return z >= 96 ? "Pebblebrook Crossing" : "Birchlight Meadow";
  }
  if (id === CANOPY) {
    if (hypot(x + 86, z - 74) <= 22) return "Fernhollow Outpost";
    if (hypot(x - 82, z + 76) <= 24 || hypot(x - 98, z + 92) <= 13) return "The Treetop Ring";
    if (hypot(x + 82, z + 72) <= 28) return "Mossveil Shrine";
    if (x >= 26 && z <= -34) return "Firefly Hollow";
    if (x >= 4 && z > -34 && z <= 56) return "Lantern Boughs";
    return "Mossroot Floor";
  }
  if (id === CINDER) {
    if (hypot(x + 90, z - 74) <= 24) return "Redrock Outpost";
    if (hypot(x - 84, z + 78) <= 25 || hypot(x - 102, z + 94) <= 14) return "The Obsidian Forge";
    if (hypot(x + 84, z + 74) <= 24) return "Sun Mesa Shrine";
    if (x >= 52 && z >= 26) return "Basalt Ridge";
    if (x >= 4) return "Amber Gorge";
    return "Terracotta Mesas";
  }
  if (id === FROST) {
    if (hypot(x + 90, z - 74) <= 24) return "Glacier Watch Outpost";
    if (hypot(x - 84, z + 78) <= 25 || hypot(x - 102, z + 94) <= 14) return "The Aurora Observatory";
    if (hypot(x + 84, z + 74) <= 24) return "Starlight Shrine";
    if (x >= 52 && z >= 26) return "Icicle Overlook";
    if (x >= 4) return "Crystal Gorge";
    return "Mirrorlake Pass";
  }
  if (id === CITADEL) {
    if (x >= -24 && x <= 24 && z >= 68 && z <= 106) return "Cloudgate Landing";
    if (z <= -48 && abs(x) <= 48) return "The Starfall Dais";
    if (x <= -42) return "Sunburst Cloister";
    if (x >= 42) return "Prism Observatory";
    return "Central Skycourt";
  }
  if (x >= -162 && x <= -84 && z >= -34 && z <= 42) return "Saltpray Post";
  if (x < -10) return "Shellwind Beach";
  if (x >= 84 && z <= -18) return "The Leaning Lighthouse";
  if (x >= 84 && z >= 32) return "Smuggler's Tidecave";
  return "Pier & Sea Stack Causeway";
}

// Project a shore crossing back to shallow water, including the vertical edge of a timber deck.
function keepOnCoast(p: THREE.Vector3) {
  if (terrainHeight(p.x, p.z, COAST) >= -0.13) return;
  let x = 0,
    z = 0,
    dist = Infinity;
  for (const [a, b, c, d] of decks) {
    const u = clamp(p.x, a - (a === b ? 2.84 : 0), b + (a === b ? 2.84 : 0));
    const v = clamp(p.z, c - (c === d ? 2.84 : 0), d + (c === d ? 2.84 : 0));
    const delta = hypot(p.x - u, p.z - v);
    if (delta < dist) {
      x = u;
      z = v;
      dist = delta;
    }
  }
  if (dist > 0.55)
    for (let j = 0; j < 4; j++) {
      const { x: a, z: b } = p,
        y = coastFloor(a, b);
      if (y >= -0.13) return;
      const dx = coastFloor(a + 0.15, b) - coastFloor(a - 0.15, b);
      const dz = coastFloor(a, b + 0.15) - coastFloor(a, b - 0.15);
      const scale = min(4, (0.3 * (-0.1 - y)) / max(0.001, dx * dx + dz * dz));
      p.x += dx * scale;
      p.z += dz * scale;
    }
  if (coastFloor(p.x, p.z) < -0.13) {
    p.x = x;
    p.z = z;
  }
}

function makeStudio() {
  const stage = new THREE.Group(),
    floor = createStudioFloorTexture();
  const side = new THREE.MeshStandardMaterial({ color: 0x16252a });
  const top = new THREE.MeshStandardMaterial({ ...floor, roughness: 0.92 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.42, 0.18, 72), [side, top, side]);
  base.position.y = -0.09;
  base.receiveShadow = true;
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(3.04, 3.16, 72),
    new THREE.MeshStandardMaterial({ color: 0x679e9e }),
  );
  rim.rotation.x = -PI / 2;
  rim.position.y = 0.004;
  stage.add(base, rim);
  return stage;
}

export function createWildreachWorld(scene: THREE.Scene): WildreachWorldHandle {
  const art = createArt(),
    envPropsGroup = new THREE.Group(),
    studioStageGroup = makeStudio();
  for (const mat of [art.wood, art.leaf, art.stone, art.paint, art.lit]) attachCameraOcclusionFade(mat);
  const air = new THREE.Group();
  scene.add(air);
  const weather = atmosphere(air, randomStream(779));
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20), art.sky);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  const sun = new THREE.DirectionalLight(),
    fill = new THREE.DirectionalLight(0xbde9ff, 0.76);
  const hemi = new THREE.HemisphereLight(0xc2e2ff, 0x746141, 1.24);
  const ambient = new THREE.AmbientLight(0xffead6, 0.37);
  fill.position.set(12, 8, -16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 0.5, far: 100 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00034;
  sun.shadow.normalBias = 0.035;
  scene.add(envPropsGroup, studioStageGroup, sky, sun, sun.target, fill, hemi, ambient);
  const fog = new THREE.FogExp2(0xb4dcf0);
  scene.fog = fog;
  const focus = new THREE.Vector3(),
    offset = new THREE.Vector3();
  const mirror = new THREE.PerspectiveCamera(),
    look = new THREE.Vector3();
  const stamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(), art.stamp, 24);
  stamps.count = 0;
  stamps.frustumCulled = false;
  scene.add(stamps);
  const treasure: Record<PlayableZoneId, WorldChest[]> = {
    [VALLEY]: treasures(VALLEY),
    [COAST]: treasures(COAST),
    [CANOPY]: treasures(CANOPY),
    [CINDER]: treasures(CINDER),
    [FROST]: treasures(FROST),
    [CITADEL]: treasures(CITADEL),
  };
  let zone: ReturnType<typeof buildZone>;
  let current: PlayableZoneId = VALLEY;
  let mood: WorldMood = "sunlitMeadow";
  let progress: WildreachStoryVisualState = {
    badges: [],
    storyFlags: [],
    defeatedTrainers: [],
    collectedItems: [],
  };
  let nextRipple = 0,
    nextStamp = 0,
    lastWake = -1,
    lastReflection = -1;

  // Smooth real-time Day-Night Cycle (6 minutes = 360s per full 24-hour cycle; starts at 10:30 AM sunlit morning)
  const DAY_CYCLE_SECONDS = 360;
  let timeOfDay = 0.44;
  let curNightFactor = 0;
  let curSunsetFactor = 0;

  interface DayKeyframe {
    t: number;
    zenith: THREE.Color;
    haze: THREE.Color;
    fog: THREE.Color;
    fogDensity: number;
    keyColor: THREE.Color;
    keyInt: number;
    hemiSky: THREE.Color;
    hemiGround: THREE.Color;
    hemiInt: number;
    ambColor: THREE.Color;
    ambInt: number;
    fillColor: THREE.Color;
    fillInt: number;
    cloud: THREE.Color;
    star: number;
    night: number;
    sunset: number;
  }

  const DAY_KEYS: DayKeyframe[] = [
    {
      t: 0.0,
      zenith: new THREE.Color(0x0c1433),
      haze: new THREE.Color(0x1f305c),
      fog: new THREE.Color(0x1b284d),
      fogDensity: 0.0054,
      keyColor: new THREE.Color(0x8fb2ff),
      keyInt: 1.08,
      hemiSky: new THREE.Color(0x415b9e),
      hemiGround: new THREE.Color(0x1d233d),
      hemiInt: 0.64,
      ambColor: new THREE.Color(0x5a73b0),
      ambInt: 0.34,
      fillColor: new THREE.Color(0x4b68ad),
      fillInt: 0.36,
      cloud: new THREE.Color(0x4b5f90),
      star: 1.0,
      night: 1.0,
      sunset: 0.0,
    },
    {
      t: 0.22,
      zenith: new THREE.Color(0x233368),
      haze: new THREE.Color(0x966e8b),
      fog: new THREE.Color(0x725f84),
      fogDensity: 0.0052,
      keyColor: new THREE.Color(0xd2addc),
      keyInt: 1.65,
      hemiSky: new THREE.Color(0x7e87bd),
      hemiGround: new THREE.Color(0x4c444c),
      hemiInt: 1.04,
      ambColor: new THREE.Color(0xa695b8),
      ambInt: 0.48,
      fillColor: new THREE.Color(0x8e98cc),
      fillInt: 0.58,
      cloud: new THREE.Color(0xd99284),
      star: 0.52,
      night: 0.52,
      sunset: 0.55,
    },
    {
      t: 0.28,
      zenith: new THREE.Color(0x3669bf),
      haze: new THREE.Color(0xffc096),
      fog: new THREE.Color(0xebbca6),
      fogDensity: 0.0048,
      keyColor: new THREE.Color(0xffc288),
      keyInt: 2.52,
      hemiSky: new THREE.Color(0xb6cdf5),
      hemiGround: new THREE.Color(0x7c644c),
      hemiInt: 1.18,
      ambColor: new THREE.Color(0xffe2c9),
      ambInt: 0.42,
      fillColor: new THREE.Color(0xb8d6ff),
      fillInt: 0.7,
      cloud: new THREE.Color(0xffd2a0),
      star: 0.0,
      night: 0.06,
      sunset: 0.85,
    },
    {
      t: 0.5,
      zenith: new THREE.Color(0x2573d6),
      haze: new THREE.Color(0xb3ddf6),
      fog: new THREE.Color(0xb4dcf0),
      fogDensity: 0.0042,
      keyColor: new THREE.Color(0xffedcc),
      keyInt: 3.1,
      hemiSky: new THREE.Color(0xc2e2ff),
      hemiGround: new THREE.Color(0x746141),
      hemiInt: 1.24,
      ambColor: new THREE.Color(0xffead6),
      ambInt: 0.37,
      fillColor: new THREE.Color(0xbde9ff),
      fillInt: 0.8,
      cloud: new THREE.Color(0xfff4df),
      star: 0.0,
      night: 0.0,
      sunset: 0.0,
    },
    {
      t: 0.73,
      zenith: new THREE.Color(0x2b4085),
      haze: new THREE.Color(0xff9c6e),
      fog: new THREE.Color(0xc98e90),
      fogDensity: 0.0054,
      keyColor: new THREE.Color(0xffa759),
      keyInt: 2.42,
      hemiSky: new THREE.Color(0x9ca4d8),
      hemiGround: new THREE.Color(0x6e533e),
      hemiInt: 1.1,
      ambColor: new THREE.Color(0xffd2b3),
      ambInt: 0.44,
      fillColor: new THREE.Color(0x9eb5e8),
      fillInt: 0.56,
      cloud: new THREE.Color(0xff8954),
      star: 0.25,
      night: 0.22,
      sunset: 1.0,
    },
    {
      t: 0.82,
      zenith: new THREE.Color(0x131d47),
      haze: new THREE.Color(0x4b4170),
      fog: new THREE.Color(0x2d325c),
      fogDensity: 0.0054,
      keyColor: new THREE.Color(0x9d9ae0),
      keyInt: 1.22,
      hemiSky: new THREE.Color(0x5264a3),
      hemiGround: new THREE.Color(0x282b47),
      hemiInt: 0.72,
      ambColor: new THREE.Color(0x6877b0),
      ambInt: 0.38,
      fillColor: new THREE.Color(0x566eb0),
      fillInt: 0.4,
      cloud: new THREE.Color(0x7a6a94),
      star: 0.85,
      night: 0.85,
      sunset: 0.35,
    },
  ];

  const morningMist = new THREE.Color(0x689ca4),
    seaMist = new THREE.Color(0x5a9fb0),
    coastGroundBounce = new THREE.Color(0x6e5c45),
    canopyMist = new THREE.Color(0x3a6f5e),
    cinderMist = new THREE.Color(0xc97b52),
    frostMist = new THREE.Color(0x2c4a6e),
    frostZenith = new THREE.Color(0x162b4d),
    frostGroundBounce = new THREE.Color(0x2c425e),
    citadelMist = new THREE.Color(0x5b6488),
    citadelZenith = new THREE.Color(0x1b244c),
    citadelHaze = new THREE.Color(0xc48b6e),
    citadelGroundBounce = new THREE.Color(0x465178);
  const sunlight = new THREE.Color(0xffc775),
    cinderSun = new THREE.Color(0xffa95a),
    frostSun = new THREE.Color(0xffe6c7),
    citadelSun = new THREE.Color(0xffd9a8),
    skyBounce = new THREE.Color(0x7ecaff);
  function applyDayNight() {
    if (mood === "slateStudio") return;
    const tod = ((timeOfDay % 1) + 1) % 1;
    let i0 = DAY_KEYS.length - 1;
    let i1 = 0;
    for (let i = 0; i < DAY_KEYS.length; i++) {
      const next = (i + 1) % DAY_KEYS.length;
      const t0 = DAY_KEYS[i].t;
      const t1 = next === 0 ? 1.0 : DAY_KEYS[next].t;
      if (tod >= t0 && tod < t1) {
        i0 = i;
        i1 = next;
        break;
      }
    }
    const k0 = DAY_KEYS[i0];
    const k1 = DAY_KEYS[i1];
    const span = (i1 === 0 ? 1.0 : k1.t) - k0.t;
    const rawU = span > 0 ? clamp((tod - k0.t) / span, 0, 1) : 0;
    const u = rawU * rawU * (3 - 2 * rawU);

    art.zenith.value.copy(k0.zenith).lerp(k1.zenith, u);
    art.haze.value.copy(k0.haze).lerp(k1.haze, u);
    art.cloudTint.value.copy(k0.cloud).lerp(k1.cloud, u);
    fog.color.copy(k0.fog).lerp(k1.fog, u);
    fog.density = lerp(k0.fogDensity, k1.fogDensity, u);
    scene.background = fog.color;

    curNightFactor = lerp(k0.night, k1.night, u);
    curSunsetFactor = lerp(k0.sunset, k1.sunset, u);
    art.starAlpha.value = lerp(k0.star, k1.star, u);
    art.dusk.value = clamp(curSunsetFactor * 0.72 + curNightFactor * 0.82, 0, 1);
    art.setNightGlow(clamp(curNightFactor * 0.95 + curSunsetFactor * 0.58, 0, 1));

    // Smooth celestial arc: sun rises East (0.25), peaks Noon (0.50), sets West (0.75); moon rises opposite!
    const sunAngle = (tod - 0.25) * TAU;
    art.sunDir.value.set(cos(sunAngle) * 0.92, sin(sunAngle), 0.36).normalize();
    art.moonDir.value.set(-cos(sunAngle) * 0.92, -sin(sunAngle), 0.34).normalize();

    const useMoon = art.sunDir.value.y < 0.04;
    const activeDir = useMoon ? art.moonDir.value : art.sunDir.value;
    offset.set(activeDir.x * 42, max(16, abs(activeDir.y) * 42), activeDir.z * 42);

    sun.color.copy(k0.keyColor).lerp(k1.keyColor, u);
    sun.intensity = lerp(k0.keyInt, k1.keyInt, u);
    hemi.color.copy(k0.hemiSky).lerp(k1.hemiSky, u);
    hemi.groundColor.copy(k0.hemiGround).lerp(k1.hemiGround, u);
    hemi.intensity = lerp(k0.hemiInt, k1.hemiInt, u);
    ambient.color.copy(k0.ambColor).lerp(k1.ambColor, u);
    ambient.intensity = lerp(k0.ambInt, k1.ambInt, u);
    fill.color.copy(k0.fillColor).lerp(k1.fillColor, u);
    fill.intensity = lerp(k0.fillInt, k1.fillInt, u);
    // Keep the clock, silhouette contrast and a cool ambient floor after dusk.
    const day = 1 - curNightFactor;
    const coast = current === COAST;
    const canopy = current === CANOPY;
    const cinder = current === CINDER;
    const frost = current === FROST;
    const citadel = current === CITADEL;
    const mistColor = coast
      ? seaMist
      : canopy
        ? canopyMist
        : cinder
          ? cinderMist
          : frost
            ? frostMist
            : citadel
              ? citadelMist
              : morningMist;
    fog.color.lerp(
      mistColor,
      day *
        (canopy
          ? 0.64 + 0.2 * curSunsetFactor
          : frost || citadel
            ? 0.72 + 0.14 * curSunsetFactor
            : 0.58 + 0.26 * curSunsetFactor),
    );
    if (frost) {
      // Crisp, clear alpine mountain air — keep midground razor-sharp with zero whiteout glare!
      fog.density = fog.density * 0.44 + 0.0016 + 0.001 * curSunsetFactor;
    } else if (citadel) {
      // Light indigo-violet twilight horizon fog — midground architecture & Wildlings stay razor-sharp!
      fog.density = fog.density * 0.4 + 0.0019 + 0.0008 * curSunsetFactor;
      art.starAlpha.value = max(art.starAlpha.value, 0.55);
    } else if (coast) {
      // Crisp, anti-glare seaside air — keep Shellwind Beach sand & Wildlings vivid without milky washout!
      fog.density = fog.density * 0.52 + 0.0022 + 0.0012 * curSunsetFactor;
    } else {
      fog.density += (canopy ? .0062 : cinder ? .0054 : .0068) + .0025 * curSunsetFactor;
    }
    sun.color.lerp(
      cinder ? cinderSun : frost ? frostSun : citadel ? citadelSun : sunlight,
      day * (coast ? .28 : canopy ? .52 : cinder ? .56 : frost || citadel ? .56 : .46),
    );
    sun.intensity *=
      frost
        ? 0.78 + day * (0.04 + 0.16 * curSunsetFactor)
        : citadel
          ? 0.8 + day * (0.05 + 0.14 * curSunsetFactor)
          : coast
            ? 0.84 + day * (0.04 + 0.14 * curSunsetFactor)
            : 1 + day * (.12 + .37 * curSunsetFactor);
    if (coast) {
      hemi.groundColor.lerp(coastGroundBounce, day * 0.52);
    } else if (cinder) {
      art.haze.value.lerp(cinderMist, day * 0.42);
      hemi.groundColor.lerp(cinderMist, day * 0.48);
    } else if (frost) {
      art.zenith.value.lerp(frostZenith, day * 0.52);
      art.haze.value.lerp(frostMist, day * 0.58);
      hemi.groundColor.lerp(frostGroundBounce, day * 0.68);
    } else if (citadel) {
      // Warm golden-hour twilight horizon blending into starlit indigo zenith (zero glare!)
      art.zenith.value.lerp(citadelZenith, 0.68);
      art.haze.value.lerp(citadelHaze, 0.64);
      hemi.groundColor.lerp(citadelGroundBounce, 0.66);
    }
    hemi.color.lerp(skyBounce, day * (canopy ? .34 : cinder ? .24 : frost || citadel ? .32 : coast ? .42 : .56));
    hemi.intensity *= frost ? 0.72 * (1 - .12 * day) : citadel ? 0.76 * (1 - .1 * day) : coast ? 0.82 * (1 - .14 * day) : 1 - .16 * day;
    ambient.intensity *= frost ? 0.65 * (1 - .42 * day) : citadel ? 0.72 * (1 - .38 * day) : coast ? 0.8 * (1 - .44 * day) : 1 - .48 * day;
    fill.intensity *= frost ? 0.72 * (1 - .24 * day) : citadel ? 0.74 * (1 - .22 * day) : coast ? 0.82 * (1 - .26 * day) : 1 - .29 * day;
    scene.environmentIntensity = lerp(.8, 0.28, curNightFactor);

    updateShadowFocus(focus.x, focus.z);
  }

  function setTimeOfDay(t: number) {
    timeOfDay = ((t % 1) + 1) % 1;
    lastReflection = -1;
    applyDayNight();
  }

  function updateShadowFocus(x: number, z: number) {
    focus.set(x, terrainHeight(x, z, current), z);
    sun.target.position.copy(mood === "slateStudio" ? new THREE.Vector3() : focus);
    sun.position.copy(sun.target.position).add(offset);
    sun.target.updateMatrixWorld();
  }
  function setMood(value: WorldMood) {
    mood = value;
    const studio = mood === "slateStudio";
    studioStageGroup.visible = studio;
    sky.visible = envPropsGroup.visible = stamps.visible = !studio;
    if (studio) {
      fog.color.setHex(0x293f43);
      fog.density = 0.0042;
      scene.background = fog.color;
      offset.set(-28, 36, 22);
      sun.color.setHex(0xffedcc);
      sun.intensity = 2.8;
      hemi.color.setHex(0xc2e2ff);
      hemi.groundColor.setHex(0x746141);
      hemi.intensity = 1.24;
      ambient.color.setHex(0xffead6);
      ambient.intensity = 0.42;
      fill.color.setHex(0xbde9ff);
      fill.intensity = 1.5;
      scene.environmentIntensity = 1.0;
      updateShadowFocus(focus.x, focus.z);
    } else {
      lastReflection = -1;
      applyDayNight();
    }
  }
  function getZoneSpawn(id: PlayableZoneId) {
    const pod = REGION_PODS[id === VALLEY ? "beacon_town" : id];
    if (id === CANOPY || id === CINDER || id === FROST) {
      const hasSpawn = pod.spawnX !== 0 || pod.spawnZ !== 0;
      return { x: hasSpawn ? pod.spawnX : -88, z: hasSpawn ? pod.spawnZ : 76, yaw: 0.7 };
    }
    if (id === CITADEL) {
      return { x: pod.spawnX, z: pod.spawnZ, yaw: PI };
    }
    return { x: pod.spawnX, z: pod.spawnZ, yaw: id === VALLEY ? 0 : PI / 2 };
  }
  function setZone(id: PlayableZoneId) {
    if (zone && current === id) return;
    zone?.dispose();
    current = activeZone = id;
    art.reflectionWeight.value = 0;
    lastReflection = lastWake = -1;
    stamps.count = nextStamp = 0;
    art.blastTime.value = -10;
    for (const v of art.actors) v.set(0, 0, 0);
    for (const v of art.ripples) v.set(0, 0, -10, 0);
    stoneLift[0] = +progress.storyFlags.includes("plate_r1_1");
    stoneLift[1] = +progress.storyFlags.includes("plate_r1_2");
    zone = buildZone(id, envPropsGroup, art, treasure[id], camps[id]);
    zone.setStory(progress);
    for (const tick of zone.ticks) tick(0, art.time.value);
    const spawn = getZoneSpawn(id);
    updateShadowFocus(spawn.x, spawn.z);
    if (mood !== "slateStudio") applyDayNight();
  }
  function resolveWorldPosition(pos: THREE.Vector3, radius = 0.55) {
    const [left, right, north, south] = bounds[current];
    for (let pass = 0; pass < 3; pass++) {
      pos.x = clamp(pos.x, left, right);
      pos.z = clamp(pos.z, north, south);
      if (current === COAST) keepOnCoast(pos);
      else if (current === VALLEY) {
        keepOutOfValleyRiver(pos, radius);
        if (
          pos.x >= 156 &&
          pos.x <= 188 &&
          pos.z >= -64 &&
          pos.z <= -60 &&
          terrainHeight(pos.x, pos.z, current) < 3.35
        ) {
          pos.z = pos.z < -62 ? -64.01 : -59.99;
        }
      }
      let hit = false;
      for (const c of zone.colliders) {
        const dx = pos.x - c.x,
          dz = pos.z - c.z,
          r = c.r + radius;
        if (dx * dx + dz * dz >= r * r) continue;
        const dist = hypot(dx, dz);
        pos.x = c.x + (dist ? dx / dist : 1) * r;
        pos.z = c.z + (dist ? dz / dist : 0) * r;
        hit = true;
      }
      if (!hit) break;
    }
    pos.y = terrainHeight(pos.x, pos.z, current);
  }
  function stamp(color: number, x: number, z: number, r = 1.6) {
    const normal = new THREE.Vector3(
      terrainHeight(x - 0.1, z, current) - terrainHeight(x + 0.1, z, current),
      0.2,
      terrainHeight(x, z - 0.1, current) - terrainHeight(x, z + 0.1, current),
    ).normalize();
    const m = new THREE.Matrix4().lookAt(normal, new THREE.Vector3(), new THREE.Vector3(0, 0, -1));
    m.scale(new THREE.Vector3(r * 2, r * 2, 1)).setPosition(x, terrainHeight(x, z, current) + 0.045, z);
    stamps.setMatrixAt(nextStamp, m);
    stamps.setColorAt(nextStamp, new THREE.Color(color));
    stamps.instanceMatrix.needsUpdate = stamps.instanceColor!.needsUpdate = true;
    stamps.count = min(24, stamps.count + 1);
    nextStamp = (nextStamp + 1) % 24;
  }
  function ripple(x: number, z: number, strength = 1) {
    art.ripples[nextRipple].set(x, z, art.time.value, strength);
    nextRipple = (nextRipple + 1) % art.ripples.length;
  }
  let detail: Level = "balanced";
  function setDetail(level: Level) {
    detail = level;
    const size = { low: 768, balanced: 1024, high: 1536 }[level];
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(size, size);
    }
    art.reflectionWeight.value = 0;
    lastReflection = -1;
  }
  const view = new THREE.Frustum(), reflected = new THREE.Frustum();
  const vp = new THREE.Matrix4();
  function fitView(frustum: THREE.Frustum, camera: THREE.PerspectiveCamera) {
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // End decorative detail where exponential fog has hidden 99% of its contrast.
    const far = frustum.planes[4];
    far.constant = Math.min(camera.far, 2.16 / fog.density) - far.normal.dot(camera.position);
  }
  function prepareScenery(camera: THREE.PerspectiveCamera, reflect: boolean) {
    air.visible = envPropsGroup.visible;
    if (!envPropsGroup.visible) return;
    camera.updateMatrixWorld();
    zone.flowers(camera.position, detail);
    zone.details(camera, detail, art.time.value, art.dusk.value, art.reduced.matches);
    weather(camera, focus, detail, current === COAST, art.time.value, curNightFactor, curSunsetFactor, art.sunDir.value);
    fitView(view, camera);
    const pondView = reflect && current === VALLEY && hypot(camera.position.x + 56, camera.position.z - 36) < 44;
    if (pondView) {
      mirror.copy(camera, false);
      mirror.position.y *= -1;
      camera.getWorldDirection(look);
      look.y *= -1;
      mirror.up.set(0, -1, 0);
      mirror.lookAt(look.add(mirror.position));
      mirror.updateMatrixWorld();
      fitView(reflected, mirror);
    }
    for (const pack of zone.scenery) pack(view, focus, pondView ? reflected : undefined);
  }
  function renderPondReflection(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    const dist = hypot(camera.position.x + 56, camera.position.z - 36);
    art.reflectionWeight.value = 0;
    if (current !== VALLEY || !envPropsGroup.visible || dist >= 44) return;
    camera.getWorldDirection(look);
    if (dist > 18 && look.x * (-56 - camera.position.x) + look.z * (36 - camera.position.z) < 0) return;
    art.reflectionWeight.value = 1 - smoothstep(dist, 30, 44);
    if (art.time.value - lastReflection < 1 / (detail === "high" ? 24 : 12)) return;
    lastReflection = art.time.value;
    art.reflectVP.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const target = renderer.getRenderTarget(),
      auto = renderer.shadowMap.autoUpdate,
      xr = renderer.xr.enabled;
    setCameraOcclusionSuspended(true);
    try {
      renderer.shadowMap.autoUpdate = renderer.xr.enabled = false;
      zone.ground.visible = zone.water.visible = false;
      renderer.setRenderTarget(art.reflection);
      renderer.render(scene, mirror);
    } finally {
      setCameraOcclusionSuspended(false);
      zone.ground.visible = zone.water.visible = true;
      renderer.setRenderTarget(target);
      renderer.shadowMap.autoUpdate = auto;
      renderer.xr.enabled = xr;
    }
  }

  setMood(mood);
  setZone(VALLEY);
  return {
    get currentZoneId() {
      return current;
    },
    get chests() {
      return treasure[current];
    },
    get campfires() {
      return camps[current];
    },
    shrinePos: new THREE.Vector3(0, terrainHeight(0, atlasPlaza.z, VALLEY), atlasPlaza.z),
    triggerCompassActivation(id) { zone.compass?.trigger(id); },
    compassPos: new THREE.Vector3(0, terrainHeight(0, compassPlaza.z, VALLEY), compassPlaza.z),
    envPropsGroup,
    studioStageGroup,
    setZone,
    getZoneSpawn,
    resolveWorldPosition,
    getSubAreaLabel: (x, z) => areaName(x, z, current),
    setStoryVisuals(p) {
      progress = p;
      zone.setStory(p);
    },
    async loadProps() {
      envPropsGroup.updateMatrixWorld(true);
    },
    getColliders: () => zone.colliders,
    markChestOpened(id) {
      const chest = treasure[current].find((c) => c.id === id);
      if (chest) {
        chest.opened = true;
        if (chest.beacon) chest.beacon.visible = false;
      }
    },
    setBattlePropVisibility(hidden) {
      for (const c of treasure[current]) {
        const visible = !hidden.some((p) => hypot(c.x - p.x, c.z - p.z) < p.r + 0.72);
        if (c.mesh) c.mesh.visible = visible;
        if (c.beacon) c.beacon.visible = visible && !c.opened;
      }
    },
    setActorPositions(actors) {
      art.actors.forEach((v, i) => {
        const actor = actors[i];
        if (actor) v.set(actor.x, actor.z, actor.r ?? 1.36);
        else v.set(0, 0, 0);
      });
    },
    setWaterActors(actors) {
      if (art.time.value - lastWake < 0.23) return;
      lastWake = art.time.value;
      for (const a of actors)
        if (!a.airborne && a.speed > 0.05 && terrainHeight(a.x, a.z, current) < 0.06)
          ripple(a.x, a.z, min(1, a.speed * 0.3));
    },
    triggerWaterSplashRipple: ripple,
    triggerGrassBlast(pos, strength, opts) {
      art.blastTime.value = art.time.value;
      art.blast.set(pos.x, pos.z, opts?.radius ?? 5, strength);
    },
    stampScorch: (x, z, r) => stamp(0x362020, x, z, r),
    stampFrost: (x, z, r) => stamp(0xa9eaff, x, z, r),
    stampNature: (x, z, r) => stamp(0x86da48, x, z, r),
    setDetail,
    prepareScenery,
    renderPondReflection,
    updateShadowFocus,
    setMood,
    getMood: () => mood,
    setTimeOfDay,
    getTimeOfDay: () => timeOfDay,
    getDayNightState: () => ({
      timeOfDay,
      nightFactor: curNightFactor,
      sunsetFactor: curSunsetFactor,
    }),
    setEnvironmentMap(tex) {
      scene.environment = tex;
    },
    update(dt, elapsed) {
      art.time.value = elapsed;
      art.wind.value = art.reduced.matches ? 0 : elapsed;
      if (mood !== "slateStudio") {
        timeOfDay = (timeOfDay + dt / DAY_CYCLE_SECONDS) % 1;
        applyDayNight();
      }
      if (envPropsGroup.visible) for (const tick of zone.ticks) tick(dt, elapsed);
    },
    getRenderStats: () => zone.stats,
  };
}
