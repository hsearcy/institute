import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  ARCH_POS,
  CAMPFIRE_POS,
  POND_CENTER,
  SHRINE_POS,
  createAmberLanternGlassTexture,
  createContactShadowTexture,
  createDappledCanopyShadowTexture,
  createGroundMicroDetailTexture,
  createHillsidePainterlyTexture,
  createPainterlyBarkTexture,
  createPainterlyFoliageTexture,
  createPainterlyStoneTexture,
  createSoftGlowTexture,
  createStarSparkTexture,
  createStudioFloorTexture,
  createTerrainPaintSystem,
} from "./PainterlyTextures";

const loader = new GLTFLoader();

const _mergeDummy = new THREE.Object3D();

/**
 * Normalize & merge static BufferGeometries that share a material into a single draw call.
 * Safely handles mixed indexed/non-indexed inputs, fills missing optional attributes, and
 * disposes all source geometries so GPU/CPU memory stays leak-free.
 */
function mergeStaticGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geos.length === 0) return new THREE.BufferGeometry();
  const hasNonIndexed = geos.some((g) => !g.index);
  const hasUv = geos.some((g) => Boolean(g.attributes.uv));
  const hasColor = geos.some((g) => Boolean(g.attributes.color));
  const normalized = geos.map((src) => {
    const g = hasNonIndexed && src.index ? src.toNonIndexed() : src;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (hasUv && !g.attributes.uv) {
      g.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2),
      );
    }
    if (hasColor && !g.attributes.color) {
      const cols = new Float32Array(g.attributes.position.count * 3);
      cols.fill(1.0);
      g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== "position" && key !== "normal" && key !== "uv" && key !== "color") {
        g.deleteAttribute(key);
      }
    }
    if (g !== src) src.dispose();
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    throw new Error("[ValleyWorld] mergeStaticGeometries failed to merge geometries");
  }
  return merged;
}

function bakeGeoTransform(
  geo: THREE.BufferGeometry,
  px: number,
  py: number,
  pz: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.BufferGeometry {
  _mergeDummy.position.set(px, py, pz);
  _mergeDummy.rotation.set(rx, ry, rz);
  _mergeDummy.scale.set(sx, sy, sz);
  _mergeDummy.updateMatrix();
  geo.applyMatrix4(_mergeDummy.matrix);
  return geo;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export type WorldMood = "inkwellDusk" | "sunlitMeadow" | "slateStudio";

export interface WorldChest {
  id: string;
  label: string;
  x: number;
  z: number;
  orbReward: number;
  berryReward: number;
  opened: boolean;
  mesh?: THREE.Group;
  beacon?: THREE.Sprite;
}

const POND_WATER_Y = -0.18;

/**
 * Gentle organic shoreline contour modulation so Pebble Pond forms natural coves
 * rather than a geometric ellipse while staying aligned with the painted sandy bank.
 */
function pondContourScale(x: number, z: number): number {
  const ang = Math.atan2(
    (z - POND_CENTER.z) / POND_CENTER.rz,
    (x - POND_CENTER.x) / POND_CENTER.rx,
  );
  return (
    1.0 +
    0.068 * Math.sin(ang * 2.0 + 0.7) +
    0.046 * Math.cos(ang * 3.0 - 1.1) +
    0.024 * Math.sin(ang * 5.0 + 2.2)
  );
}

function pondNormalizedDist(x: number, z: number): { raw: number; organic: number } {
  const pdx = (x - POND_CENTER.x) / POND_CENTER.rx;
  const pdz = (z - POND_CENTER.z) / POND_CENTER.rz;
  const raw = Math.hypot(pdx, pdz);
  return { raw, organic: raw / pondContourScale(x, z) };
}

/**
 * Smooth rolling Inkwell Valley terrain height:
 * - Gently flat around Campfire Glade, Starter Shrine, Arch clearing, and Pebble Pond lip
 * - Natural recessed Pebble Pond basin with clear shallows and deep center
 * - Sculpted rolling meadow hills + protective valley bowl rim around r > 18m
 */
export function terrainHeight(x: number, z: number): number {
  const dCamp = Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z);
  const dShrine = Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z);
  const dArch = Math.hypot(x - ARCH_POS.x, z - ARCH_POS.z);
  const { raw: pdRaw, organic: pd } = pondNormalizedDist(x, z);

  // Level the hills gently around landmarks & the pond's outer lip so water never hovers above a tilted bank
  const flatMask =
    THREE.MathUtils.smoothstep(dCamp, 3.0, 7.2) *
    THREE.MathUtils.smoothstep(dShrine, 3.2, 6.8) *
    THREE.MathUtils.smoothstep(dArch, 2.8, 6.2) *
    THREE.MathUtils.smoothstep(pdRaw, 0.94, 1.52);

  const hills =
    (Math.sin(x * 0.14 + 0.4) * Math.cos(z * 0.13 - 0.3) * 0.88 +
      Math.sin(x * 0.31 - z * 0.24) * 0.25 +
      Math.cos(x * 0.09 + z * 0.11 + 1.2) * 0.22) *
    flatMask;

  // Recessed natural pond basin: ~1.0m deep at center, shallow shelf near shore, rising cleanly above POND_WATER_Y at bank
  const pondDip = (1 - THREE.MathUtils.smoothstep(pd, 0.26, 1.15)) * -1.18;

  // Subtle organic bank undulation just outside the shoreline
  const bankBerm =
    THREE.MathUtils.smoothstep(pd, 0.96, 1.18) *
    (1 - THREE.MathUtils.smoothstep(pd, 1.24, 1.65)) *
    (0.08 + 0.06 * Math.sin(x * 0.55 - z * 0.42));

  // Gentle valley bowl rim rise so the meadow opens cleanly toward the layered horizon & vast painted sky
  const rad = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  const rimWave = 1.0 + 0.16 * Math.sin(ang * 3.0 + 0.6) + 0.09 * Math.cos(ang * 5.0 - 1.1);
  const rimDist = Math.min(Math.max(0, rad - 18.5), 11.0);
  const rim = rimDist * 0.18 * rimWave;

  return hills + pondDip + bankBerm + rim;
}

export function terrainSlope(x: number, z: number): { hx: number; hz: number } {
  const eps = 0.28;
  const hx = (terrainHeight(x + eps, z) - terrainHeight(x - eps, z)) / (2 * eps);
  const hz = (terrainHeight(x, z + eps) - terrainHeight(x, z - eps)) / (2 * eps);
  return { hx, hz };
}

/**
 * Signed-ish distance to the nearest dirt trail or clearing edge (0 when inside, >0 outside).
 * Used to feather low tender clover-turf grass smoothly along path borders.
 */
function distanceToDirtPath(x: number, z: number): number {
  let minD = 99;
  // Main north-south winding trail
  if (z >= -16.5 && z <= 16.0) {
    const t = Math.max(0, Math.min(1, (13.0 - z) / 27.5));
    const trailX = Math.sin(t * Math.PI * 1.4) * 2.4 + t * 2.2;
    minD = Math.min(minD, Math.max(0, Math.abs(x - trailX) - 1.52));
  }
  // Pond spur trail & calm east shore viewing path
  if (x <= 2.4 && x >= -9.8 && z >= -2.5 && z <= 7.8) {
    const t = Math.max(0, Math.min(1, (0.6 - x) / 8.2));
    const pz = 5.5 - t * 5.8 + Math.sin(t * Math.PI) * 1.4;
    minD = Math.min(minD, Math.max(0, Math.abs(z - pz) - 1.26));
  }
  minD = Math.min(minD, Math.max(0, Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z) - 3.25));
  minD = Math.min(minD, Math.max(0, Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z) - 3.65));
  minD = Math.min(minD, Math.max(0, Math.hypot(x - ARCH_POS.x, z - (ARCH_POS.z + 1.8)) - 2.65));
  return minD;
}

/**
 * Multi-species velvety painterly 7-blade meadow grass tuft:
 * deep forest-emerald shaded roots -> rich woodland mid -> warm sunlit olive-gold tips
 * (zero washed-out mint), with varied broad basal leaves & slender arching plumes.
 */
function buildGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const blades = [
    // Two gracefully arching slender meadow blades of distinct lengths
    { ox: 0.0, oz: 0.0, rot: 0.15, h: 0.39, w: 0.046, lean: 0.25 },
    { ox: 0.068, oz: 0.032, rot: 2.38, h: 0.32, w: 0.052, lean: 0.20 },
    // Three medium varied pasture blades with differing lean angles
    { ox: -0.074, oz: 0.042, rot: 1.25, h: 0.27, w: 0.060, lean: 0.17 },
    { ox: -0.048, oz: -0.064, rot: 3.55, h: 0.22, w: 0.062, lean: 0.14 },
    { ox: 0.058, oz: -0.056, rot: 4.72, h: 0.29, w: 0.054, lean: 0.19 },
    // Two broad low basal clover/sedge leaves for lush soft layered turf volume
    { ox: -0.018, oz: 0.072, rot: 5.68, h: 0.15, w: 0.078, lean: 0.13 },
    { ox: 0.022, oz: -0.074, rot: 0.85, h: 0.13, w: 0.074, lean: 0.11 },
  ];

  const rootCol = [0.028, 0.062, 0.018];
  const lowMidCol = [0.056, 0.114, 0.024];
  const hiMidCol = [0.116, 0.180, 0.036];
  const tipCol = [0.214, 0.244, 0.048];

  let vOffset = 0;
  for (const b of blades) {
    const c = Math.cos(b.rot);
    const s = Math.sin(b.rot);
    const rotPt = (x: number, y: number, z: number): [number, number, number] => [
      b.ox + x * c - z * s,
      y,
      b.oz + x * s + z * c,
    ];

    const pts: [number, number, number][] = [
      rotPt(-b.w, 0, 0),
      rotPt(b.w, 0, 0),
      rotPt(-b.w * 0.82, b.h * 0.36, b.lean * 0.2),
      rotPt(b.w * 0.82, b.h * 0.36, b.lean * 0.2),
      rotPt(-b.w * 0.48, b.h * 0.74, b.lean * 0.62),
      rotPt(b.w * 0.48, b.h * 0.74, b.lean * 0.62),
      rotPt(0, b.h, b.lean),
    ];
    const cols = [rootCol, rootCol, lowMidCol, lowMidCol, hiMidCol, hiMidCol, tipCol];
    const nx = -s * 0.18;
    const nz = c * 0.18;
    const ny = 0.967;
    for (let i = 0; i < pts.length; i++) {
      positions.push(...pts[i]);
      normals.push(nx, ny, nz);
      colors.push(...cols[i]);
    }
    indices.push(
      vOffset + 0, vOffset + 1, vOffset + 2,
      vOffset + 1, vOffset + 3, vOffset + 2,
      vOffset + 2, vOffset + 3, vOffset + 4,
      vOffset + 3, vOffset + 5, vOffset + 4,
      vOffset + 4, vOffset + 5, vOffset + 6,
    );
    vOffset += 7;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Tall swaying golden meadow seed plumes (3 slender arching stalks + feathery amber-wheat panicles)
 * rising gently above regular meadow turf for rich BOTW / Ghibli silhouette depth.
 */
function buildSeedPlumeGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const stalks = [
    { ox: 0.0, oz: 0.0, rot: 0.4, h: 0.74, lean: 0.26 },
    { ox: -0.06, oz: 0.05, rot: 2.3, h: 0.62, lean: 0.22 },
    { ox: 0.07, oz: -0.04, rot: 4.5, h: 0.66, lean: 0.24 },
  ];

  const stemRoot = [0.05, 0.10, 0.024];
  const stemMid = [0.15, 0.19, 0.052];
  const plumeBase = [0.30, 0.26, 0.10];
  const plumeTip = [0.54, 0.45, 0.19];

  for (const st of stalks) {
    const c = Math.cos(st.rot);
    const s = Math.sin(st.rot);
    const pt = (x: number, y: number, z: number): [number, number, number] => [
      st.ox + x * c - z * s,
      y,
      st.oz + x * s + z * c,
    ];
    // Slender curved lower stem
    const segs = 4;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = t * st.h * 0.68;
      const z = t * t * st.lean * 0.58;
      const hw = 0.011 * (1 - t * 0.35);
      const col = [
        THREE.MathUtils.lerp(stemRoot[0], stemMid[0], t),
        THREE.MathUtils.lerp(stemRoot[1], stemMid[1], t),
        THREE.MathUtils.lerp(stemRoot[2], stemMid[2], t),
      ];
      positions.push(...pt(-hw, y, z), ...pt(hw, y, z));
      normals.push(-s * 0.2, 0.96, c * 0.2, -s * 0.2, 0.96, c * 0.2);
      colors.push(...col, ...col);
    }
    for (let i = 0; i < segs; i++) {
      const b = vOff + i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    vOff += (segs + 1) * 2;

    // Crossed feathery golden-wheat seed head (2 perpendicular diamond ribbons)
    for (let plane = 0; plane < 2; plane++) {
      const ang = st.rot + plane * (Math.PI * 0.5);
      const cp = Math.cos(ang);
      const sp = Math.sin(ang);
      const headPt = (x: number, y: number, z: number): [number, number, number] => [
        st.ox + z * (-s) + x * cp,
        y,
        st.oz + z * c + x * sp,
      ];
      const y0 = st.h * 0.64;
      const y1 = st.h * 0.80;
      const y2 = st.h * 0.93;
      const y3 = st.h * 1.04;
      const z0 = st.lean * 0.54;
      const z1 = st.lean * 0.78;
      const z2 = st.lean * 0.96;
      const z3 = st.lean * 1.08;
      const hw1 = 0.044;
      const hw2 = 0.028;

      const hPts: [number, number, number][] = [
        headPt(0, y0, z0),
        headPt(-hw1, y1, z1),
        headPt(hw1, y1, z1),
        headPt(-hw2, y2, z2),
        headPt(hw2, y2, z2),
        headPt(0, y3, z3),
      ];
      const hCols = [plumeBase, plumeBase, plumeBase, plumeTip, plumeTip, plumeTip];
      for (let i = 0; i < hPts.length; i++) {
        positions.push(...hPts[i]);
        normals.push(0, 0.94, 0.34);
        colors.push(...hCols[i]);
      }
      indices.push(
        vOff + 0, vOff + 1, vOff + 2,
        vOff + 1, vOff + 3, vOff + 2,
        vOff + 2, vOff + 3, vOff + 4,
        vOff + 3, vOff + 5, vOff + 4,
      );
      vOff += 6;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Broad leafy dark-emerald understory fern/shrub bush (3 overlapping rosettes of sculpted
 * arched woodland leaves with rich deep-forest inner AO -> sunlit olive-emerald leaf tips).
 */
function buildUnderstoryShrubGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const tiers = [
    { count: 6, rLen: 0.58, archH: 0.24, yOff: 0.02, w: 0.18, colBase: [0.022, 0.056, 0.020], colTip: [0.056, 0.128, 0.036], phase: 0.1 },
    { count: 5, rLen: 0.48, archH: 0.38, yOff: 0.08, w: 0.16, colBase: [0.034, 0.082, 0.026], colTip: [0.092, 0.175, 0.044], phase: 0.7 },
    { count: 4, rLen: 0.34, archH: 0.48, yOff: 0.14, w: 0.13, colBase: [0.052, 0.115, 0.032], colTip: [0.132, 0.222, 0.052], phase: 1.3 },
  ];

  for (const tier of tiers) {
    for (let l = 0; l < tier.count; l++) {
      const ang = (l / tier.count) * Math.PI * 2 + tier.phase + (l % 2) * 0.16;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = -sa;
      const pz = ca;
      const len = tier.rLen * (0.88 + (l % 3) * 0.12);

      // 4-step cupped broad leaf (base -> wide mid -> tapered shoulder -> pointed tip)
      const r0 = 0.03, y0 = tier.yOff;
      const r1 = len * 0.38, y1 = tier.yOff + tier.archH * 0.72, w1 = tier.w * 0.88;
      const r2 = len * 0.74, y2 = tier.yOff + tier.archH * 0.84, w2 = tier.w * 0.62;
      const r3 = len, y3 = tier.yOff + tier.archH * 0.38;

      const cupDrop = 0.035;
      const pts: [number, number, number][] = [
        [ca * r0, y0, sa * r0],
        [ca * r1 + px * w1, y1 - cupDrop, sa * r1 + pz * w1],
        [ca * r1, y1 + 0.025, sa * r1],
        [ca * r1 - px * w1, y1 - cupDrop, sa * r1 - pz * w1],
        [ca * r2 + px * w2, y2 - cupDrop * 0.8, sa * r2 + pz * w2],
        [ca * r2, y2 + 0.02, sa * r2],
        [ca * r2 - px * w2, y2 - cupDrop * 0.8, sa * r2 - pz * w2],
        [ca * r3, y3, sa * r3],
      ];

      const midCol = [
        (tier.colBase[0] + tier.colTip[0]) * 0.5,
        (tier.colBase[1] + tier.colTip[1]) * 0.5,
        (tier.colBase[2] + tier.colTip[2]) * 0.5,
      ];
      const cols = [
        tier.colBase,
        midCol,
        midCol,
        midCol,
        tier.colTip,
        tier.colTip,
        tier.colTip,
        tier.colTip,
      ];

      // Soft outward-puffed painterly normals so shrub catches sunlight as a lush botanical mass
      const nOut: [number, number, number] = [ca * 0.34, 0.90, sa * 0.34];
      for (let i = 0; i < pts.length; i++) {
        positions.push(...pts[i]);
        normals.push(...nOut);
        colors.push(...cols[i]);
      }

      indices.push(
        vOff + 0, vOff + 1, vOff + 2,
        vOff + 0, vOff + 2, vOff + 3,
        vOff + 1, vOff + 4, vOff + 2,
        vOff + 2, vOff + 4, vOff + 5,
        vOff + 2, vOff + 5, vOff + 3,
        vOff + 3, vOff + 5, vOff + 6,
        vOff + 4, vOff + 7, vOff + 5,
        vOff + 5, vOff + 7, vOff + 6,
      );
      vOff += 8;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Distinct broad-leaf clover & wild-herb ground mat (5 low radiating 3-leaf clover rosettes &
 * broad cupped meadow herb leaves hugging the ground at 0.06..0.16m) to frame clearings & trails
 * gracefully without spiky grass clutter!
 */
function buildCloverMatGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const baseCol = new THREE.Color(0x2a451c);
  const midCol = new THREE.Color(0x466d29);
  const tipCol = new THREE.Color(0x6c8c36);
  const paleHerb = new THREE.Color(0x88a244);
  const cTmp = new THREE.Color();

  const rosettes = [
    { ox: 0.0, oz: 0.0, y: 0.065, sc: 1.0, phase: 0.2 },
    { ox: 0.14, oz: 0.08, y: 0.052, sc: 0.86, phase: 1.4 },
    { ox: -0.13, oz: 0.10, y: 0.058, sc: 0.90, phase: 2.6 },
    { ox: -0.10, oz: -0.12, y: 0.048, sc: 0.82, phase: 3.9 },
    { ox: 0.12, oz: -0.11, y: 0.055, sc: 0.88, phase: 5.1 },
  ];

  for (let rIdx = 0; rIdx < rosettes.length; rIdx++) {
    const ros = rosettes[rIdx];
    const leaflets = rIdx === 0 ? 4 : 3;
    for (let l = 0; l < leaflets; l++) {
      const ang = (l / leaflets) * Math.PI * 2 + ros.phase;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = -sa;
      const pz = ca;
      const len = 0.125 * ros.sc;
      const hw = 0.072 * ros.sc;

      // Broad heart/obovate clover leaflet slightly cupped upward
      const p0: [number, number, number] = [ros.ox, ros.y * 0.45, ros.oz];
      const p1: [number, number, number] = [
        ros.ox + ca * len * 0.48 + px * hw,
        ros.y + 0.022 * ros.sc,
        ros.oz + sa * len * 0.48 + pz * hw,
      ];
      const p2: [number, number, number] = [
        ros.ox + ca * len * 0.48 - px * hw,
        ros.y + 0.022 * ros.sc,
        ros.oz + sa * len * 0.48 - pz * hw,
      ];
      const p3: [number, number, number] = [
        ros.ox + ca * len * 1.02 + px * hw * 0.55,
        ros.y + 0.012 * ros.sc,
        ros.oz + sa * len * 1.02 + pz * hw * 0.55,
      ];
      const p4: [number, number, number] = [
        ros.ox + ca * len * 0.88,
        ros.y + 0.018 * ros.sc,
        ros.oz + sa * len * 0.88,
      ];
      const p5: [number, number, number] = [
        ros.ox + ca * len * 1.02 - px * hw * 0.55,
        ros.y + 0.012 * ros.sc,
        ros.oz + sa * len * 1.02 - pz * hw * 0.55,
      ];

      const n: [number, number, number] = [ca * 0.18, 0.97, sa * 0.18];
      const usePale = (rIdx + l) % 4 === 0;
      const outerC = usePale ? paleHerb : tipCol;
      const pts = [p0, p1, p2, p3, p4, p5];
      const cols = [baseCol, midCol, midCol, outerC, outerC, outerC];
      for (let k = 0; k < pts.length; k++) {
        positions.push(...pts[k]);
        normals.push(...n);
        cTmp.copy(cols[k]);
        colors.push(cTmp.r, cTmp.g, cTmp.b);
      }
      indices.push(
        vOff + 0, vOff + 1, vOff + 4,
        vOff + 0, vOff + 4, vOff + 2,
        vOff + 1, vOff + 3, vOff + 4,
        vOff + 2, vOff + 4, vOff + 5,
      );
      vOff += 6;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

type CragProfile = "ledge" | "pinnacle" | "buttress";

/**
 * Procedurally sculpted stratified granite & mossy slate crag with 3 genuinely distinct cliff profiles:
 * - "ledge": dramatic cantilevered overhanging slate ledge with deeply undercut shadow cavity
 * - "pinnacle": jagged stepped irregular pinnacle spire with angular fracture flutes
 * - "buttress": wide grounded mossy boulder buttress with terraced granite ribs
 */
function buildStratifiedCragGeometry(
  seed: number,
  rx: number,
  ry: number,
  rz: number,
  profile: CragProfile = "ledge",
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 28, 18);
  const pos = geo.attributes.position;
  const s1 = seed * 1.37 + 0.8;
  const s2 = seed * 2.13 - 1.4;
  const overhangDirX = Math.cos(s1);
  const overhangDirZ = Math.sin(s1);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ang = Math.atan2(z, x);
    // Angular stepped cliff facet ridges + horizontal sedimentary ledges
    const facet =
      0.84 +
      0.18 * Math.cos(ang * 3.0 + s1) +
      0.11 * Math.sin(ang * 5.0 - s2) +
      0.07 * Math.cos(ang * 7.0 + y * 2.8 + s1);
    const strataStep =
      0.095 * Math.sin(y * 7.6 + Math.sin(ang * 2.0 + s1) * 0.9) +
      0.048 * Math.cos(y * 14.0 - ang * 3.0 + s2);

    let baseFlare: number;
    let shapedY = y;
    let leanX = 0;
    let leanZ = 0;

    if (profile === "ledge") {
      // Overhanging cantilevered slate shelf: undercut lower face -> jutting upper terrace -> flat mossy cap
      const shelfCantilever = THREE.MathUtils.smoothstep(y, -0.05, 0.62) * 0.36;
      const undercut = 1.0 - Math.abs(y + 0.18) * 1.65;
      baseFlare =
        y < -0.32
          ? 1.0 + Math.pow(-(y + 0.32), 1.2) * 0.38
          : 0.94 + shelfCantilever - Math.max(0, undercut) * 0.18;
      leanX = overhangDirX * THREE.MathUtils.smoothstep(y, -0.25, 0.75) * 0.38;
      leanZ = overhangDirZ * THREE.MathUtils.smoothstep(y, -0.25, 0.75) * 0.38;
      if (y > 0.52) shapedY = 0.52 + (y - 0.52) * 0.30;
      else if (y < -0.58) shapedY = -0.58 + (y + 0.58) * 0.52;
    } else if (profile === "pinnacle") {
      // Rugged stepped granite crag ridge: wide talus anchor -> 3 receding rock terraces -> broad asymmetric mossy crest
      const stepQuant = Math.floor((y + 1.0) * 2.5) * 0.10;
      const taper = 1.0 - THREE.MathUtils.smoothstep(y, -0.25, 0.95) * 0.34;
      const flute = 0.08 * Math.abs(Math.sin(ang * 4.0 + s2));
      baseFlare = (y < -0.15 ? 1.10 + Math.pow(-y, 1.3) * 0.30 : taper + stepQuant * 0.20) + flute;
      leanX = overhangDirX * y * 0.14;
      leanZ = overhangDirZ * y * 0.12;
      if (y > 0.56) shapedY = 0.56 + (y - 0.56) * 0.36;
      else if (y < -0.55) shapedY = -0.55 + (y + 0.55) * 0.52;
      else shapedY = y * 1.02;
    } else {
      // Broad mossy boulder buttress: sturdy stepped shoulder tapering organically
      baseFlare = y < 0.0 ? 1.08 + Math.pow(-y, 1.25) * 0.36 : 1.02 - Math.pow(y, 1.35) * 0.36;
      if (y > 0.60) shapedY = 0.60 + (y - 0.60) * 0.44;
      else if (y < -0.55) shapedY = -0.55 + (y + 0.55) * 0.52;
    }

    const rMod = Math.max(0.28, facet * baseFlare + strataStep);
    x = (x * rMod + leanX) * rx;
    y = (shapedY + 0.44) * ry * (1.0 + 0.07 * Math.sin(ang * 4.0 + s2));
    z = (z * rMod + leanZ) * rz;
    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const ny = norm.getY(i);
    const hNorm = THREE.MathUtils.clamp(py / Math.max(0.2, ry * 1.45), 0, 1);
    // Balanced vertex-baked basal AO & overhang shading (lifted floor so lower rock faces never crush to black!)
    const baseAO = THREE.MathUtils.lerp(0.72, 1.06, THREE.MathUtils.smoothstep(hNorm, 0.0, 0.42));
    const overhangAO = ny < -0.05 ? THREE.MathUtils.lerp(1.0, 0.72, THREE.MathUtils.smoothstep(-ny, 0.05, 0.65)) : 1.0;
    const v = THREE.MathUtils.clamp(baseAO * overhangAO, 0.62, 1.08);
    c.setRGB(v, v, v);
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return geo;
}

/**
 * Lightweight hanging painterly vine garlands (3 cascading tendrils + diamond-ovate emerald leaves)
 * draping cleanly down cliff faces & ruined archway stone ledges.
 */
function buildHangingVineGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const strands = [
    { ox: 0.0, oz: 0.0, len: 1.85, swayX: 0.14, phase: 0.2 },
    { ox: -0.24, oz: 0.06, len: 1.38, swayX: -0.11, phase: 1.7 },
    { ox: 0.22, oz: 0.04, len: 1.52, swayX: 0.10, phase: 3.1 },
  ];

  const stemCol = [0.05, 0.11, 0.032];
  const leafDark = [0.045, 0.115, 0.034];
  const leafLit = [0.125, 0.225, 0.054];

  for (const st of strands) {
    const segs = 6;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = -t * st.len;
      const x = st.ox + Math.sin(t * Math.PI * 1.4 + st.phase) * st.swayX;
      const z = st.oz + Math.sin(t * Math.PI) * 0.06;
      const hw = 0.012;
      positions.push(x - hw, y, z, x + hw, y, z);
      normals.push(0, 0.25, 0.96, 0, 0.25, 0.96);
      colors.push(...stemCol, ...stemCol);
    }
    for (let i = 0; i < segs; i++) {
      const b = vOff + i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    vOff += (segs + 1) * 2;

    // Alternating paired emerald leaves cascading down each vine strand
    const leafPairs = 7;
    for (let l = 1; l <= leafPairs; l++) {
      const t = l / (leafPairs + 0.5);
      const y = -t * st.len;
      const cx = st.ox + Math.sin(t * Math.PI * 1.4 + st.phase) * st.swayX;
      const cz = st.oz + Math.sin(t * Math.PI) * 0.06;
      const side = l % 2 === 0 ? 1 : -1;
      const sz = (0.095 + (1 - t) * 0.045);
      const col = l % 3 === 0 ? leafLit : leafDark;

      const p0: [number, number, number] = [cx, y, cz];
      const p1: [number, number, number] = [cx + side * sz * 0.62, y - sz * 0.18, cz + 0.04];
      const p2: [number, number, number] = [cx + side * sz * 1.15, y - sz * 0.82, cz + 0.02];
      const p3: [number, number, number] = [cx + side * sz * 0.22, y - sz * 0.65, cz - 0.02];

      positions.push(...p0, ...p1, ...p2, ...p3);
      normals.push(side * 0.25, 0.35, 0.90, side * 0.25, 0.35, 0.90, side * 0.25, 0.35, 0.90, side * 0.25, 0.35, 0.90);
      colors.push(...col, ...col, ...leafLit, ...col);
      indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
      vOff += 4;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * 3D Multi-petal wildflower sprig (curved stems + basal leaves + 2 cupped 5-petal blossom heads).
 * Uses `aPetal` attribute (0 = stem/leaf/stamen, 1 = petals) so per-instance bloom colors tint only petals.
 */
function buildWildflowerSprigGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const petalMask: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const pushTri = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    n: [number, number, number],
    col: [number, number, number],
    pMask: number,
  ) => {
    positions.push(...p0, ...p1, ...p2);
    normals.push(...n, ...n, ...n);
    colors.push(...col, ...col, ...col);
    petalMask.push(pMask, pMask, pMask);
    indices.push(vOff, vOff + 1, vOff + 2);
    vOff += 3;
  };

  const stems = [
    { bx: 0.0, bz: 0.0, tx: 0.045, ty: 0.36, tz: 0.03, r: 0.085, tiltX: 0.18, tiltZ: -0.14 },
    { bx: -0.05, bz: 0.03, tx: -0.09, ty: 0.27, tz: 0.06, r: 0.068, tiltX: -0.22, tiltZ: 0.18 },
    { bx: 0.045, bz: -0.04, tx: 0.085, ty: 0.24, tz: -0.075, r: 0.062, tiltX: 0.2, tiltZ: 0.22 },
  ];

  const stemCol: [number, number, number] = [0.11, 0.21, 0.06];
  const leafCol: [number, number, number] = [0.14, 0.25, 0.07];
  const stamenCol: [number, number, number] = [0.95, 0.72, 0.16];
  const petalWhite: [number, number, number] = [0.96, 0.96, 0.96];

  for (const st of stems) {
    // Slender crossed stem ribbon
    const w = 0.011;
    const mx = (st.bx + st.tx) * 0.52;
    const my = st.ty * 0.52;
    const mz = (st.bz + st.tz) * 0.52;
    pushTri([st.bx - w, 0, st.bz], [st.bx + w, 0, st.bz], [mx, my, mz], [0, 0.4, 0.9], stemCol, 0);
    pushTri([mx - w * 0.8, my, mz], [mx + w * 0.8, my, mz], [st.tx, st.ty, st.tz], [0, 0.4, 0.9], stemCol, 0);

    // 5 cupped 3D petals radiating around flower head
    const petals = 5;
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2 + st.bx * 4.0;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = -sa;
      const pz = ca;
      const pw = st.r * 0.44;
      const cupLift = st.r * 0.34;
      const base: [number, number, number] = [st.tx + ca * st.r * 0.12, st.ty, st.tz + sa * st.r * 0.12];
      const left: [number, number, number] = [
        st.tx + ca * st.r * 0.62 + px * pw,
        st.ty + cupLift * 0.72 + ca * st.tiltX * st.r,
        st.tz + sa * st.r * 0.62 + pz * pw,
      ];
      const right: [number, number, number] = [
        st.tx + ca * st.r * 0.62 - px * pw,
        st.ty + cupLift * 0.72 + ca * st.tiltX * st.r,
        st.tz + sa * st.r * 0.62 - pz * pw,
      ];
      const tip: [number, number, number] = [
        st.tx + ca * st.r * 1.05,
        st.ty + cupLift + (ca * st.tiltX + sa * st.tiltZ) * st.r,
        st.tz + sa * st.r * 1.05,
      ];
      const n: [number, number, number] = [ca * 0.16, 0.97, sa * 0.16];
      pushTri(base, left, tip, n, petalWhite, 1);
      pushTri(base, tip, right, n, petalWhite, 1);
    }

    // Tiny golden center bud (4-sided pyramid cap, outward-facing winding)
    const cr = st.r * 0.24;
    const ch = st.r * 0.24;
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * Math.PI * 2;
      const a1 = ((k + 1) / 4) * Math.PI * 2;
      pushTri(
        [st.tx + Math.cos(a0) * cr, st.ty + 0.004, st.tz + Math.sin(a0) * cr],
        [st.tx, st.ty + ch, st.tz],
        [st.tx + Math.cos(a1) * cr, st.ty + 0.004, st.tz + Math.sin(a1) * cr],
        [0, 1, 0],
        stamenCol,
        0,
      );
    }
  }

  // Two small arched basal leaves
  for (let l = 0; l < 3; l++) {
    const a = l * 2.1 + 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const pz = ca;
    pushTri(
      [px * 0.025, 0.01, pz * 0.025],
      [-px * 0.025, 0.01, -pz * 0.025],
      [ca * 0.13, 0.09, sa * 0.13],
      [ca * 0.15, 0.96, sa * 0.15],
      leafCol,
      0,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("aPetal", new THREE.Float32BufferAttribute(petalMask, 1));
  geo.setIndex(indices);
  return geo;
}

/**
 * 3D Meadow fern rosette (5 radiating arched multi-segment painterly fronds).
 */
function buildMeadowFernGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const fronds = 5;
  const baseCol = [0.052, 0.105, 0.038];
  const midCol = [0.088, 0.175, 0.056];
  const tipCol = [0.145, 0.245, 0.074];

  for (let f = 0; f < fronds; f++) {
    const ang = (f / fronds) * Math.PI * 2 + 0.32;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const px = -sa;
    const pz = ca;
    const len = 0.42 + (f % 2) * 0.09;
    const archH = 0.22 + (f % 3) * 0.04;

    const segs = 4;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const r = t * len;
      const y = Math.sin(t * Math.PI * 0.78) * archH + 0.015;
      const halfW = (1.0 - t * 0.86) * (0.045 + Math.sin(t * Math.PI) * 0.055);
      const col = t < 0.45 ? baseCol : t < 0.8 ? midCol : tipCol;

      positions.push(
        ca * r + px * halfW, y, sa * r + pz * halfW,
        ca * r - px * halfW, y, sa * r - pz * halfW,
      );
      normals.push(ca * 0.18, 0.96, sa * 0.18, ca * 0.18, 0.96, sa * 0.18);
      colors.push(...col, ...col);
    }

    for (let s = 0; s < segs; s++) {
      const i0 = vOff + s * 2;
      indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
    vOff += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Shoreline reeds & velvety cattail cluster geometry for Pebble Pond banks.
 */
function buildReedClusterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const addRibbon = (
    ox: number,
    oz: number,
    rot: number,
    h: number,
    w: number,
    lean: number,
    rootC: [number, number, number],
    tipC: [number, number, number],
  ) => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const pt = (x: number, y: number, z: number): [number, number, number] => [
      ox + x * c - z * s,
      y,
      oz + x * s + z * c,
    ];
    const segs = 4;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const hw = w * (1 - t * 0.85);
      const y = t * h;
      const z = t * t * lean;
      const col: [number, number, number] = [
        THREE.MathUtils.lerp(rootC[0], tipC[0], t),
        THREE.MathUtils.lerp(rootC[1], tipC[1], t),
        THREE.MathUtils.lerp(rootC[2], tipC[2], t),
      ];
      positions.push(...pt(-hw, y, z), ...pt(hw, y, z));
      normals.push(-s * 0.25, 0.94, c * 0.25, -s * 0.25, 0.94, c * 0.25);
      colors.push(...col, ...col);
    }
    for (let i = 0; i < segs; i++) {
      const b = vOff + i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    vOff += (segs + 1) * 2;
  };

  // 7 swaying reed blades
  const reeds = [
    { ox: 0.0, oz: 0.0, rot: 0.3, h: 1.05, w: 0.036, lean: 0.24 },
    { ox: -0.11, oz: 0.06, rot: 1.4, h: 0.88, w: 0.034, lean: 0.22 },
    { ox: 0.10, oz: 0.07, rot: 2.5, h: 0.95, w: 0.035, lean: 0.26 },
    { ox: -0.08, oz: -0.09, rot: 3.7, h: 0.82, w: 0.032, lean: 0.20 },
    { ox: 0.09, oz: -0.08, rot: 4.8, h: 0.90, w: 0.034, lean: 0.23 },
    { ox: -0.16, oz: -0.01, rot: 5.5, h: 0.72, w: 0.030, lean: 0.19 },
    { ox: 0.15, oz: 0.01, rot: 0.9, h: 0.76, w: 0.030, lean: 0.21 },
  ];
  for (const rd of reeds) {
    addRibbon(rd.ox, rd.oz, rd.rot, rd.h, rd.w, rd.lean, [0.07, 0.13, 0.045], [0.19, 0.28, 0.08]);
  }

  // 2 tall slender cattail stalks + dark velvety brown cylindrical seed heads
  const cattails = [
    { ox: -0.03, oz: -0.02, h: 1.18, leanX: 0.08, leanZ: 0.06 },
    { ox: 0.07, oz: 0.03, h: 0.98, leanX: -0.07, leanZ: 0.08 },
  ];
  for (const ct of cattails) {
    // Slender stalk
    const sw = 0.013;
    const headBaseY = ct.h * 0.68;
    const headTopY = ct.h * 0.92;
    const sides = 6;
    // Lower green stalk
    for (let s = 0; s < sides; s++) {
      const a0 = (s / sides) * Math.PI * 2;
      const a1 = ((s + 1) / sides) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const p0: [number, number, number] = [ct.ox + c0 * sw, 0, ct.oz + s0 * sw];
      const p1: [number, number, number] = [ct.ox + c1 * sw, 0, ct.oz + s1 * sw];
      const p2: [number, number, number] = [
        ct.ox + ct.leanX * 0.7 + c0 * sw * 0.85,
        headBaseY,
        ct.oz + ct.leanZ * 0.7 + s0 * sw * 0.85,
      ];
      const p3: [number, number, number] = [
        ct.ox + ct.leanX * 0.7 + c1 * sw * 0.85,
        headBaseY,
        ct.oz + ct.leanZ * 0.7 + s1 * sw * 0.85,
      ];
      positions.push(...p0, ...p1, ...p2, ...p3);
      normals.push(c0, 0.2, s0, c1, 0.2, s1, c0, 0.2, s0, c1, 0.2, s1);
      colors.push(0.08, 0.16, 0.05, 0.08, 0.16, 0.05, 0.14, 0.23, 0.07, 0.14, 0.23, 0.07);
      indices.push(vOff, vOff + 2, vOff + 1, vOff + 1, vOff + 2, vOff + 3);
      vOff += 4;

      // Cattail velvety chocolate-brown head
      const hw = 0.036;
      const hb0: [number, number, number] = [
        ct.ox + ct.leanX * 0.72 + c0 * hw,
        headBaseY,
        ct.oz + ct.leanZ * 0.72 + s0 * hw,
      ];
      const hb1: [number, number, number] = [
        ct.ox + ct.leanX * 0.72 + c1 * hw,
        headBaseY,
        ct.oz + ct.leanZ * 0.72 + s1 * hw,
      ];
      const ht0: [number, number, number] = [
        ct.ox + ct.leanX * 0.95 + c0 * hw * 0.82,
        headTopY,
        ct.oz + ct.leanZ * 0.95 + s0 * hw * 0.82,
      ];
      const ht1: [number, number, number] = [
        ct.ox + ct.leanX * 0.95 + c1 * hw * 0.82,
        headTopY,
        ct.oz + ct.leanZ * 0.95 + s1 * hw * 0.82,
      ];
      positions.push(...hb0, ...hb1, ...ht0, ...ht1);
      normals.push(c0, 0.18, s0, c1, 0.18, s1, c0, 0.35, s0, c1, 0.35, s1);
      colors.push(0.20, 0.095, 0.042, 0.20, 0.095, 0.042, 0.28, 0.135, 0.06, 0.28, 0.135, 0.06);
      indices.push(vOff, vOff + 2, vOff + 1, vOff + 1, vOff + 2, vOff + 3);
      vOff += 4;

      // Short pointed tip spire above cattail
      const tip: [number, number, number] = [ct.ox + ct.leanX * 1.05, ct.h + 0.07, ct.oz + ct.leanZ * 1.05];
      positions.push(...ht0, ...ht1, ...tip);
      normals.push(c0, 0.5, s0, c1, 0.5, s1, 0, 1, 0);
      colors.push(0.24, 0.14, 0.06, 0.24, 0.14, 0.06, 0.34, 0.26, 0.12);
      indices.push(vOff, vOff + 2, vOff + 1);
      vOff += 3;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Smooth deformed weathered slate boulder / mossy stepping flagstone with vertex-colored
 * cool slate underside AO, cliff-matched slate body, and upward-facing moss tinting.
 */
function buildRiverBoulderGeometry(
  seed: number,
  rx: number,
  ry: number,
  rz: number,
  mossy = true,
  submerged = false,
  style: "slate" | "flagstone" = "slate",
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;
  const s1 = seed * 1.7 + 0.4;
  const s2 = seed * 2.9 - 1.1;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const n =
      1.0 +
      (style === "flagstone" ? 0.11 : 0.16) * Math.sin(x * 2.8 + s1) * Math.cos(z * 2.5 + s2) +
      (style === "flagstone" ? 0.05 : 0.09) * Math.cos(y * 3.6 - x * 2.1 + s2);
    // Flatten underside slightly (and top for flagstone) so stones sit naturally embedded
    let flatY = y < -0.25 ? -0.25 + (y + 0.25) * 0.45 : y;
    if (style === "flagstone" && flatY > 0.45) {
      flatY = 0.45 + (flatY - 0.45) * 0.35;
    }
    x *= rx * n;
    y = flatY * ry * n;
    z *= rz * n;
    pos.setXYZ(i, x, y, z);
  }

  // Compute deformed normals before vertex coloring so upward moss & underside AO match true facets
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  const cols = new Float32Array(pos.count * 3);

  const slateDark = new THREE.Color(0x525e66);
  const slateLight = new THREE.Color(0x6b7775);
  const slateAO = new THREE.Color(0x404c56);
  const mossCol = new THREE.Color(0x4e6839);
  const wetDeep = new THREE.Color(0x3a4e52);
  const wetMid = new THREE.Color(0x6e7f76);
  const wetPebbleHi = new THREE.Color(0x8e9a8a);
  const flagTop = new THREE.Color(0x6b675c);
  const flagEdge = new THREE.Color(0x3f3c35);
  const flagMoss = new THREE.Color(0x4d5f39);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const ny = norm.getY(i);
    const hNorm = THREE.MathUtils.clamp((py / Math.max(0.01, ry) + 0.65) / 1.55, 0, 1);
    const patchNoise = 0.5 + 0.5 * Math.sin(px * 4.2 + s1) * Math.cos(pz * 3.9 - s2);
    const tuftNoise = 0.5 + 0.5 * Math.sin(px * 11.4 - pz * 9.8 + s2) * Math.cos(py * 8.2 + px * 6.5 - s1);

    if (submerged) {
      c.copy(wetDeep).lerp(wetMid, THREE.MathUtils.clamp(hNorm * 0.72 + patchNoise * 0.28, 0, 1));
      if (ny > 0.45) {
        c.lerp(wetPebbleHi, THREE.MathUtils.smoothstep(ny, 0.45, 0.92) * (0.28 + 0.34 * patchNoise));
      }
      if (ny < -0.1) {
        c.lerp(slateAO, THREE.MathUtils.smoothstep(-ny, 0.1, 0.75) * 0.55);
      }
    } else if (style === "flagstone") {
      // Warm weathered mossy flagstone (0x6b675c) with darker embedded edges
      const radial = Math.hypot(px / Math.max(0.01, rx), pz / Math.max(0.01, rz));
      const edgeDark = THREE.MathUtils.clamp(
        THREE.MathUtils.smoothstep(radial, 0.62, 1.05) * 0.78 +
          (1.0 - THREE.MathUtils.smoothstep(ny, 0.15, 0.78)) * 0.65,
        0,
        1,
      );
      c.copy(flagTop).lerp(flagEdge, edgeDark * 0.85);
      c.multiplyScalar(0.92 + patchNoise * 0.16);
      if (mossy && ny > 0.45) {
        const mossMix = THREE.MathUtils.smoothstep(ny, 0.45, 0.88) * (0.28 + 0.36 * patchNoise);
        c.lerp(flagMoss, mossMix);
      }
    } else {
      // Rich weathered dark-slate matching cliff rocks (0x4d585f..0x636e6c)
      const toneT = THREE.MathUtils.clamp(hNorm * 0.62 + patchNoise * 0.38, 0, 1);
      c.copy(slateDark).lerp(slateLight, toneT);
      // Darker cool slate AO near underside (normal.y < -0.1) & low base
      const underAO =
        ny < -0.1
          ? THREE.MathUtils.smoothstep(-ny, 0.1, 0.82) * 0.82
          : (1.0 - THREE.MathUtils.smoothstep(hNorm, 0.0, 0.32)) * 0.42;
      c.lerp(slateAO, THREE.MathUtils.clamp(underAO, 0, 0.85));
      // Crisp tufted moss cap (0x4e6839) on upward-facing surfaces (tightened boundary, zero fuzzy airbrush!)
      if (mossy && ny > 0.42) {
        const mossField = ny + (patchNoise - 0.5) * 0.22 + (tuftNoise - 0.5) * 0.14;
        const mossMix = THREE.MathUtils.smoothstep(mossField, 0.54, 0.68) * (0.68 + 0.30 * tuftNoise);
        c.lerp(mossCol, THREE.MathUtils.clamp(mossMix, 0, 0.90));
      }
    }

    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return geo;
}

/**
 * Irregular hand-hewn 6–8 sided polygonal mossy slate flagstone slab:
 * beveled chiseled rim, subtle slate cleavage & stone grain micro-relief on walking face,
 * warm-cool weathered slate tones, mossy corners, and darkened earth-embedded skirt (ZERO smooth ovals!).
 */
function buildChiseledFlagstoneGeometry(
  seed: number,
  rx: number,
  ry: number,
  rz: number,
  mossy = true,
): THREE.BufferGeometry {
  const rng = makeRng(Math.floor(Math.abs(seed * 9137)) + 17);
  const sides = 6 + (Math.floor(rng() * 3) % 3); // 6, 7, or 8 irregular hewn sides

  const baseAngles: number[] = [];
  const radii: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + (rng() - 0.5) * (Math.PI / sides) * 0.44;
    baseAngles.push(a);
    radii.push(0.76 + rng() * 0.38);
  }
  const contour: { x: number; z: number; chip: number }[] = [];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const x0 = Math.cos(baseAngles[i]) * rx * radii[i];
    const z0 = Math.sin(baseAngles[i]) * rz * radii[i];
    const x1 = Math.cos(baseAngles[j]) * rx * radii[j];
    const z1 = Math.sin(baseAngles[j]) * rz * radii[j];
    contour.push({ x: x0, z: z0, chip: rng() });
    const midScale = 0.94 + rng() * 0.12;
    contour.push({
      x: (x0 + x1) * 0.5 * midScale,
      z: (z0 + z1) * 0.5 * midScale,
      chip: rng(),
    });
  }
  const N = contour.length;

  const positions: number[] = [];
  const indices: number[] = [];

  // Ring 0: center vertex
  const centerY = ry * (0.94 + (rng() - 0.5) * 0.14);
  positions.push(0, centerY, 0);

  // Ring 1 (mid walking face, r = 0.54): subtle natural slate cleavage undulation
  const ring1Start = 1;
  for (let i = 0; i < N; i++) {
    const pt = contour[i];
    const grain = Math.sin(pt.x * 13.0 + seed) * Math.cos(pt.z * 11.5 - seed * 0.7) * ry * 0.14;
    positions.push(pt.x * 0.54, ry * 0.96 + grain, pt.z * 0.54);
  }

  // Ring 2 (top chiseled bevel shoulder, r = 0.88): crisp hand-hewn rim
  const ring2Start = ring1Start + N;
  for (let i = 0; i < N; i++) {
    const pt = contour[i];
    const chipDrop = (pt.chip - 0.5) * ry * 0.16;
    positions.push(pt.x * 0.88, ry * 0.88 + chipDrop, pt.z * 0.88);
  }

  // Ring 3 (beveled stone cheek, r = 1.00)
  const ring3Start = ring2Start + N;
  for (let i = 0; i < N; i++) {
    const pt = contour[i];
    positions.push(pt.x * 1.0, ry * (0.40 + (pt.chip - 0.5) * 0.14), pt.z * 1.0);
  }

  // Ring 4 (rough earth-embedded base skirt, r = 1.06)
  const ring4Start = ring3Start + N;
  for (let i = 0; i < N; i++) {
    const pt = contour[i];
    positions.push(pt.x * 1.06, -ry * 0.36, pt.z * 1.06);
  }

  for (let i = 0; i < N; i++) {
    const next = (i + 1) % N;
    indices.push(0, ring1Start + next, ring1Start + i);
    indices.push(
      ring1Start + i, ring1Start + next, ring2Start + i,
      ring1Start + next, ring2Start + next, ring2Start + i,
    );
    indices.push(
      ring2Start + i, ring2Start + next, ring3Start + i,
      ring2Start + next, ring3Start + next, ring3Start + i,
    );
    indices.push(
      ring3Start + i, ring3Start + next, ring4Start + i,
      ring3Start + next, ring4Start + next, ring4Start + i,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const uvs = new Float32Array(posAttr.count * 2);
  const uvOffU = (Math.sin(seed * 3.1) * 0.5 + 0.5) * 1.7;
  const uvOffV = (Math.cos(seed * 2.7) * 0.5 + 0.5) * 1.7;
  const cols = new Float32Array(posAttr.count * 3);
  const slateWarm = new THREE.Color(0x767266);
  const slateCool = new THREE.Color(0x5c6467);
  const bevelHi = new THREE.Color(0x908c7e);
  const skirtDark = new THREE.Color(0x36332d);
  const mossEdge = new THREE.Color(0x4c6634);
  const c = new THREE.Color();
  const baseMix = rng();

  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const ny = normAttr.getY(i);

    // Crisp planar + bevel-drop UV coordinates for hand-chiseled slate stone texture & bumpMap
    const sideDrop = i >= ring3Start ? (i >= ring4Start ? 0.24 : 0.12) : 0.0;
    uvs[i * 2] = px * 1.25 + uvOffU + sideDrop;
    uvs[i * 2 + 1] = pz * 1.25 + uvOffV - sideDrop;

    const grain = 0.5 + 0.5 * Math.sin(px * 9.5 + seed * 1.9) * Math.cos(pz * 8.8 - seed * 1.3);
    const fineCrevice = Math.sin((px - pz) * 16.5 + seed) * 0.5 + 0.5;
    c.copy(slateWarm).lerp(slateCool, THREE.MathUtils.clamp(baseMix * 0.6 + grain * 0.4, 0, 1));
    c.multiplyScalar(0.84 + fineCrevice * 0.24);

    if (i >= ring2Start && i < ring3Start) {
      c.lerp(bevelHi, 0.28 + (contour[i - ring2Start]?.chip ?? 0.5) * 0.22);
    }
    if (i >= ring3Start) {
      const sideT = i >= ring4Start ? 0.92 : 0.55;
      c.lerp(skirtDark, sideT);
    }
    if (mossy && i >= ring1Start && i < ring4Start && ny > 0.22) {
      const mossPatch = 0.5 + 0.5 * Math.sin(px * 6.2 - seed * 2.1 + pz * 5.4);
      const rimBias = i >= ring2Start ? 0.72 : 0.24;
      const mMix = THREE.MathUtils.smoothstep(mossPatch, 0.42, 0.85) * rimBias;
      c.lerp(mossEdge, mMix);
    }
    if (py < ry * 0.25) c.multiplyScalar(0.82);

    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return geo;
}

/**
 * Notched painterly lily pad disc with subtle upward lip and vein shading.
 */
function buildLilyPadGeometry(radius = 0.42): THREE.BufferGeometry {
  const segs = 22;
  const notchAngle = 0.42;
  const positions: number[] = [0, 0.008, 0];
  const normals: number[] = [0, 1, 0];
  const colors: number[] = [0.09, 0.22, 0.08];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = notchAngle * 0.5 + t * (Math.PI * 2 - notchAngle);
    const wave = 1.0 + 0.045 * Math.sin(a * 5.0);
    const r = radius * wave;
    positions.push(Math.cos(a) * r, 0.018, Math.sin(a) * r);
    normals.push(0, 1, 0);
    const vein = 0.5 + 0.5 * Math.sin(a * 8.0);
    colors.push(0.14 + vein * 0.05, 0.33 + vein * 0.07, 0.12 + vein * 0.03);
    if (i < segs) {
      indices.push(0, i + 2, i + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

let _lotusSharedCache: {
  outerGeo: THREE.BufferGeometry;
  innerGeo: THREE.BufferGeometry;
  coreGeo: THREE.BufferGeometry;
  outerMat: THREE.MeshStandardMaterial;
  innerMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
} | null = null;

/**
 * Tiny sculpted painterly pink/cream lotus blossom resting atop a lily pad.
 * Merges outer petals (6→1) and inner petals (5→1) into shared geometries & materials
 * so each blossom renders in 3 lean draw calls instead of 12 (27 calls saved across pond!).
 */
function buildLotusBlossom(): THREE.Group {
  if (!_lotusSharedCache) {
    const outerMat = new THREE.MeshStandardMaterial({
      color: 0xf7bfd4,
      emissive: 0x3b1824,
      emissiveIntensity: 0.25,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xfff1f5,
      emissive: 0x44222c,
      emissiveIntensity: 0.22,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffd75e,
      emissive: 0xffb830,
      emissiveIntensity: 0.45,
      roughness: 0.6,
    });

    const basePetal = new THREE.ConeGeometry(0.048, 0.135, 5);
    basePetal.scale(1.0, 1.0, 0.35);
    basePetal.translate(0, 0.06, 0);

    const outerGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      outerGeos.push(bakeGeoTransform(basePetal.clone(), 0, 0, 0, 0, a, 0.78));
    }
    const innerGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      innerGeos.push(bakeGeoTransform(basePetal.clone(), 0, 0, 0, 0, a, 0.42, 0.76, 0.76, 0.76));
    }
    basePetal.dispose();

    const coreGeo = new THREE.SphereGeometry(0.036, 8, 6);
    coreGeo.translate(0, 0.035, 0);

    _lotusSharedCache = {
      outerGeo: mergeStaticGeometries(outerGeos),
      innerGeo: mergeStaticGeometries(innerGeos),
      coreGeo,
      outerMat,
      innerMat,
      coreMat,
    };
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(_lotusSharedCache.outerGeo, _lotusSharedCache.outerMat));
  g.add(new THREE.Mesh(_lotusSharedCache.innerGeo, _lotusSharedCache.innerMat));
  g.add(new THREE.Mesh(_lotusSharedCache.coreGeo, _lotusSharedCache.coreMat));
  return g;
}

interface MountainBandOpts {
  innerR: number;
  peakR: number;
  outerR: number;
  radialSegs: number;
  baseY: number;
  minPeakH: number;
  maxPeakH: number;
  seed: number;
  northernMassif?: boolean;
  vistaDip?: number;
  cragAmp?: number;
  alpineSharpness?: number;
  stitchToTerrain?: boolean;
  uvTileU?: number;
  uvTileV?: number;
  lowColor: THREE.Color;
  midColor: THREE.Color;
  peakColor: THREE.Color;
}

/**
 * Exact deterministic height evaluator shared by both the mountain mesh builder
 * and distant grove/canopy placement so every tree/mass sits flush on the true surface.
 * When `stitchToTerrain` is true (Layer 1 foothills), the inner skirt flows continuously
 * out of `terrainHeight(x, z)` from every azimuth (0..2π) with zero gap or cliff drop-off!
 */
function evalMountainBandY(opts: MountainBandOpts, ang: number, rad: number): number {
  let v: number;
  if (rad <= opts.peakR) {
    const t = THREE.MathUtils.clamp(
      (rad - opts.innerR) / Math.max(0.001, opts.peakR - opts.innerR),
      0,
      1,
    );
    v = t * 0.58;
  } else {
    const t = THREE.MathUtils.clamp(
      (rad - opts.peakR) / Math.max(0.001, opts.outerR - opts.peakR),
      0,
      1,
    );
    v = 0.58 + t * 0.42;
  }
  const ridgeEnv =
    v <= 0.58
      ? Math.pow(Math.sin((v / 0.58) * Math.PI * 0.5), 1.18)
      : 0.22 + 0.78 * Math.cos(((v - 0.58) / 0.42) * Math.PI * 0.5);

  const seed = opts.seed;
  // Non-periodic domain-warped azimuth breaks all uniform repeating sawtooth spacing around the 360° horizon!
  const wAng =
    ang +
    0.34 * Math.sin(ang * 2.0 + seed * 0.9) +
    0.19 * Math.cos(ang * 3.0 - seed * 1.4) +
    0.09 * Math.sin(ang * 5.0 + seed * 2.2);

  // Broad multi-shouldered rolling ridge envelope with sweeping asymmetrical saddles
  const hNoise =
    0.50 +
    0.26 * Math.sin(wAng * 2.0 + seed * 1.1) +
    0.19 * Math.cos(wAng * 3.0 - seed * 1.5) +
    0.13 * Math.sin(wAng * 5.0 + seed * 2.3) +
    0.07 * Math.cos(wAng * 8.0 - seed * 0.7) +
    0.035 * Math.sin(wAng * 13.0 + seed * 3.1);
  let ridgeCrestSharp = Math.pow(THREE.MathUtils.clamp(hNoise, 0.06, 1.12), 1.08);

  // Grand multi-shouldered alpine massifs with sculpted terraced crag benches & gentle rounded timberline shoulders
  // (replaces repeating sharp 1-|sin| sawtooth cones with broad, majestic Ghibli / Dolomite silhouettes!)
  const alpineSharp = opts.alpineSharpness ?? 0.0;
  if (alpineSharp > 0.001) {
    const smoothCrest = (s: number, roundness: number) =>
      Math.max(0, 1.0 - Math.sqrt(s * s + roundness));
    const m1 = smoothCrest(Math.sin(wAng * 2.5 + seed * 1.1), 0.085);
    const m2 = smoothCrest(Math.sin(wAng * 4.5 - seed * 1.8 + Math.cos(ang * 2.0) * 0.65), 0.095);
    const m3 = smoothCrest(Math.sin(wAng * 8.0 + seed * 2.5), 0.12);
    // Broad sweeping massif base + secondary rocky shoulder + subtle crag crown
    let massif =
      Math.pow(m1, 1.35) * 0.56 +
      Math.pow(m2, 1.55) * 0.30 +
      Math.pow(m3, 1.45) * 0.14;
    // Subtle terraced alpine shoulder shelf around 55-75% elevation (gives authentic multi-shouldered silhouettes!)
    const shoulderShelf = THREE.MathUtils.smoothstep(massif, 0.42, 0.72);
    massif = massif + Math.sin(shoulderShelf * Math.PI * 2.0) * 0.045;
    // Gentle rolling timberline foothills lift so saddles flow gracefully instead of plunging to flat V-notches
    const timberline = 0.24 + 0.76 * THREE.MathUtils.smoothstep(massif, 0.06, 0.94);
    ridgeCrestSharp = THREE.MathUtils.lerp(ridgeCrestSharp, timberline * 1.18, alpineSharp * 0.64);
  }

  // Grand asymmetrical northern alpine massif behind the Stone Archway (broad twin-shouldered peak + glacial saddle + western buttress)
  let massifBoost = 0;
  if (opts.northernMassif) {
    const dMain = Math.atan2(Math.sin(ang + Math.PI * 0.43), Math.cos(ang + Math.PI * 0.43));
    const dEastShoulder = Math.atan2(Math.sin(ang + Math.PI * 0.34), Math.cos(ang + Math.PI * 0.34));
    const dWestPeak = Math.atan2(Math.sin(ang + Math.PI * 0.60), Math.cos(ang + Math.PI * 0.60));
    const dWestFlank = Math.atan2(Math.sin(ang + Math.PI * 0.70), Math.cos(ang + Math.PI * 0.70));
    // Smooth asymmetrical Gaussian shoulders (no sharp |d|^1.45 ice-cream-cone cusps!)
    const skewMain = dMain > 0 ? dMain * 0.86 : dMain * 1.18;
    const mainMassif = Math.exp(-skewMain * skewMain * 18.0);
    const eastButtress = Math.exp(-dEastShoulder * dEastShoulder * 24.0);
    const westHorn = Math.exp(-dWestPeak * dWestPeak * 26.0);
    const westTimberline = Math.exp(-dWestFlank * dWestFlank * 16.0);
    const saddleBridge = Math.exp(-Math.pow(dMain + 0.26, 2.0) * 14.0);
    massifBoost =
      mainMassif * 9.2 +
      eastButtress * 5.1 +
      westHorn * 6.4 +
      westTimberline * 3.0 +
      saddleBridge * 2.4;
  }

  // Gentle saddle dip in foreground/midground bands along the northern archway vista so distant alpine massifs & sky shine through
  let vistaFactor = 1.0;
  if (opts.vistaDip && opts.vistaDip > 0) {
    const dNorth = Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5));
    vistaFactor = 1.0 - opts.vistaDip * Math.exp(-dNorth * dNorth * 8.5);
  }

  // Sculpted rocky spurs, terraced crag benches & gentle gullies across mountain flanks
  const cragAmp = opts.cragAmp ?? 0.95;
  const gully =
    (Math.sin(wAng * 12.0 + v * 5.5 + seed) * 0.48 +
      Math.cos(wAng * 7.5 - v * 4.2 + seed * 1.7) * 0.34 +
      Math.sin(wAng * 19.0 + v * 8.4 - seed * 0.9) * 0.18) *
    (1.0 - Math.abs(v - 0.48) * 1.25);
  const alpineSpur =
    alpineSharp > 0.001
      ? (1.0 - Math.sqrt(Math.pow(Math.sin(wAng * 9.5 + v * 2.8 + seed * 0.9), 2.0) + 0.08)) *
        Math.sin(v * Math.PI) *
        alpineSharp *
        1.28
      : 0.0;

  const peakH = (THREE.MathUtils.lerp(opts.minPeakH, opts.maxPeakH, ridgeCrestSharp) + massifBoost) * vistaFactor;
  let y = opts.baseY + ridgeEnv * peakH + Math.max(0, ridgeEnv) * (gully * cragAmp + alpineSpur);

  // Seamless terrain-to-foothill stitch: tuck slightly below meadow at innerR, rise smoothly
  // above the 58×58 square meadow rim before r = 28.5m, and flow continuously into rolling hills!
  if (opts.stitchToTerrain && rad < opts.innerR + 10.5) {
    const wx = Math.cos(ang) * rad;
    const wz = Math.sin(ang) * rad;
    const tY = terrainHeight(wx, wz);
    const tBlend = THREE.MathUtils.smoothstep(rad, opts.innerR, opts.innerR + 9.5);
    const innerEdgeY = tY - 0.34 + tBlend * 0.72;
    const targetY = Math.max(tY + 0.16, y);
    y = THREE.MathUtils.lerp(innerEdgeY, targetY, tBlend);
  }

  return y;
}

/**
 * Sculpted 360° layered mountain / rolling ridge ring geometry.
 * Uses exact evalMountainBandY with zero radial distortion so trees & canopy masses ground accurately.
 */
function buildMountainRingGeometry(opts: MountainBandOpts): THREE.BufferGeometry {
  const { innerR, peakR, outerR, radialSegs, baseY, maxPeakH, seed, lowColor, midColor, peakColor } =
    opts;
  const uvTileU = opts.uvTileU ?? 16;
  const uvTileV = opts.uvTileV ?? 3;
  const rings = opts.alpineSharpness && opts.alpineSharpness > 0 ? 22 : 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const profileR = (v: number): number => {
    if (v <= 0.58) return THREE.MathUtils.lerp(innerR, peakR, v / 0.58);
    return THREE.MathUtils.lerp(peakR, outerR, (v - 0.58) / 0.42);
  };

  const cTmp = new THREE.Color();

  for (let rIdx = 0; rIdx <= rings; rIdx++) {
    const v = rIdx / rings;
    const rad = profileR(v);

    for (let sIdx = 0; sIdx <= radialSegs; sIdx++) {
      const u = sIdx / radialSegs;
      const ang = u * Math.PI * 2;
      const y = evalMountainBandY(opts, ang, rad);
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      positions.push(x, y, z);
      uvs.push(u * uvTileU, v * uvTileV);

      // Vertical painterly elevation gradient + organic wooded/rocky slope color breakup
      const elev = THREE.MathUtils.clamp((y - baseY) / Math.max(1.0, maxPeakH + 2.5), 0, 1);
      if (elev < 0.52) {
        cTmp.copy(lowColor).lerp(midColor, elev / 0.52);
      } else {
        cTmp.copy(midColor).lerp(peakColor, (elev - 0.52) / 0.48);
      }

      // Painterly grove & crag color patches along slopes to eliminate flat uniform hills
      const patch =
        0.5 * Math.sin(ang * 13.0 + v * 7.5 + seed) +
        0.35 * Math.cos(ang * 23.0 - v * 5.2 + seed * 2.1) +
        0.15 * Math.sin(ang * 37.0 + v * 11.0);
      const shadeMod = 1.0 + patch * 0.13;
      // Subtle sun-facing warmth along west-southwest ridges
      const sunFace = Math.max(0, Math.cos(ang - 2.35)) * 0.18 * (0.35 + 0.65 * elev);
      colors.push(
        THREE.MathUtils.clamp(cTmp.r * shadeMod + sunFace * 0.92, 0, 1),
        THREE.MathUtils.clamp(cTmp.g * shadeMod + sunFace * 0.74, 0, 1),
        THREE.MathUtils.clamp(cTmp.b * shadeMod + sunFace * 0.42, 0, 1),
      );
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Front-facing upward & inward toward the valley viewer
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ===========================================================================
// THREE GENUINELY DISTINCT PAINTERLY TREE SPECIES (~840–900 tris each!)
// Separate bark & foliage geometries/materials so bark & canopy tint cleanly
// and midground groves stay ~7× leaner (~50K tris vs 345K tris!)
// ===========================================================================

interface TreeTextureSet {
  foliage: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  bark: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
}

interface TreeSpeciesParts {
  barkGeo: THREE.BufferGeometry;
  foliageGeo: THREE.BufferGeometry;
  barkMat: THREE.MeshStandardMaterial;
  foliageMat: THREE.MeshStandardMaterial;
  triCount: number;
}

interface MeshAccumulator {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
  vOff: number;
}

function createMeshAcc(): MeshAccumulator {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [], vOff: 0 };
}

function finalizeMeshAcc(acc: MeshAccumulator): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(acc.positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(acc.normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(acc.uvs, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(acc.colors, 3));
  geo.setIndex(acc.indices);
  return geo;
}

function appendTaperedTube(
  acc: MeshAccumulator,
  pts: [number, number, number][],
  radii: number[],
  sides: number,
  colorFn: (t: number, ringIdx: number, ang: number, y: number) => THREE.Color,
  fluteAmp = 0.0,
  uvVScale = 2.6,
) {
  const rings = pts.length;
  const colsPerRing = sides + 1; // +1 seam column for clean wrapped UVs (zero extra tris!)
  const startV = acc.vOff;
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const prevP = new THREE.Vector3();
  const nextP = new THREE.Vector3();

  for (let r = 0; r < rings; r++) {
    const t = r / Math.max(1, rings - 1);
    const p = pts[r];
    const pPrev = pts[Math.max(0, r - 1)];
    const pNext = pts[Math.min(rings - 1, r + 1)];
    prevP.set(pPrev[0], pPrev[1], pPrev[2]);
    nextP.set(pNext[0], pNext[1], pNext[2]);
    tangent.subVectors(nextP, prevP);
    if (tangent.lengthSq() < 1e-6) tangent.set(0, 1, 0);
    else tangent.normalize();

    const ref = Math.abs(tangent.dot(upRef)) > 0.92 ? altRef : upRef;
    right.crossVectors(ref, tangent).normalize();
    fwd.crossVectors(tangent, right).normalize();

    const rad = radii[r];
    for (let s = 0; s <= sides; s++) {
      const uFrac = s / sides;
      const ang = uFrac * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const fluting = fluteAmp > 0 ? 1.0 + fluteAmp * Math.sin(ang * 4.0 + t * 5.0) * (1.0 - t * 0.7) : 1.0;
      const rr = rad * fluting;
      const nx = right.x * ca + fwd.x * sa;
      const ny = right.y * ca + fwd.y * sa;
      const nz = right.z * ca + fwd.z * sa;
      const vx = p[0] + nx * rr;
      const vy = p[1] + ny * rr;
      const vz = p[2] + nz * rr;
      acc.positions.push(vx, vy, vz);
      acc.normals.push(nx, ny, nz);
      acc.uvs.push(uFrac * 2.0, t * uvVScale);
      const col = colorFn(t, r, ang, vy);
      acc.colors.push(col.r, col.g, col.b);
    }
  }

  for (let r = 0; r < rings - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const a = startV + r * colsPerRing + s;
      const b = a + 1;
      const c = startV + (r + 1) * colsPerRing + s;
      const d = c + 1;
      acc.indices.push(a, b, c, b, d, c);
    }
  }
  acc.vOff += rings * colsPerRing;
}

/**
 * Hand-sculpted ruffled multi-lobe painterly leaf cluster with clean UVs and deep internal crown shading.
 * Breaks away from smooth spheres via multi-harmonic botanical lobe ruffling, scalloped undersides,
 * and strong internal crown shadow cavity darkening.
 */
function appendLeafBillow(
  acc: MeshAccumulator,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  crownCenterY: number,
  shadeCol: THREE.Color,
  midCol: THREE.Color,
  litCol: THREE.Color,
  opts?: { wSegs?: number; hSegs?: number; ruffleAmp?: number; droop?: number; uvScale?: number },
) {
  const wSegs = opts?.wSegs ?? 6;
  const hSegs = opts?.hSegs ?? 5;
  const ruffleAmp = opts?.ruffleAmp ?? 0.24;
  const droop = opts?.droop ?? 0.14;
  const uvScale = opts?.uvScale ?? 2.4;

  const base = new THREE.SphereGeometry(1, wSegs, hSegs);
  const pos = base.attributes.position;
  const uvAttr = base.attributes.uv;
  const idx = base.index;
  const vStart = acc.vOff;
  const cTmp = new THREE.Color();
  const deepCav = shadeCol.clone().multiplyScalar(0.62);

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);
    const ang = Math.atan2(uz, ux);

    // Multi-harmonic irregular botanical foliage lobe ruffling (zero smooth spherical globes!)
    const lobe =
      1.0 +
      ruffleAmp * Math.sin(ang * 3.0 + uy * 2.6 + seed) +
      ruffleAmp * 0.68 * Math.cos(ang * 5.0 - uy * 3.4 + seed * 1.45) +
      ruffleAmp * 0.42 * Math.sin(ux * 6.2 - uz * 5.4 + uy * 4.8 + seed * 0.7);
    // Slightly flatten/scallop the shaded lower skirt & add subtle organic branch droop on outer lobes
    const radialOut = Math.hypot(ux, uz);
    const lowerSquash = uy < -0.15 ? 0.74 : 1.0;
    const tipDroop = droop * radialOut * Math.max(0, Math.sin(ang * 3.0 + seed) * 0.5 + 0.5);

    const px = cx + ux * rx * lobe;
    const py = cy + uy * ry * lobe * lowerSquash - tipDroop * ry;
    const pz = cz + uz * rz * lobe;
    acc.positions.push(px, py, pz);

    // Blended crown + ruffled sub-lobe normals so sunlight wraps naturally across painterly leaf tufts
    const gnx = px * 0.34 + ux * 0.66;
    const gny = Math.max(-0.45, (py - crownCenterY) * 0.30 + uy * 0.70 + 0.20);
    const gnz = pz * 0.34 + uz * 0.66;
    const nLen = Math.hypot(gnx, gny, gnz) || 1;
    acc.normals.push(gnx / nLen, gny / nLen, gnz / nLen);

    const u = uvAttr.getX(i) * uvScale + (seed * 0.31);
    const v = uvAttr.getY(i) * uvScale + (seed * 0.19);
    acc.uvs.push(u, v);

    // Rich internal crown shading: deep cavity underside + inward core shade -> sunlit outer/upper leaf tips!
    const distFromAxis = Math.hypot(px, pz);
    const coreOcclusion = THREE.MathUtils.smoothstep(distFromAxis, 0.15, 1.45) * 0.26;
    const upT = THREE.MathUtils.clamp(uy * 0.52 + 0.46 + (py - crownCenterY) * 0.16 + coreOcclusion, 0, 1);
    const leafBreakup = 0.5 + 0.5 * Math.sin(px * 3.1 + py * 2.5 - pz * 2.7 + seed);
    const t = THREE.MathUtils.clamp(upT * 0.76 + leafBreakup * 0.24, 0, 1);

    if (t < 0.28) cTmp.copy(deepCav).lerp(shadeCol, t / 0.28);
    else if (t < 0.62) cTmp.copy(shadeCol).lerp(midCol, (t - 0.28) / 0.34);
    else cTmp.copy(midCol).lerp(litCol, (t - 0.62) / 0.38);
    acc.colors.push(cTmp.r, cTmp.g, cTmp.b);
  }

  if (idx) {
    for (let i = 0; i < idx.count; i++) acc.indices.push(vStart + idx.getX(i));
  } else {
    for (let i = 0; i < pos.count; i++) acc.indices.push(vStart + i);
  }
  acc.vOff += pos.count;
  base.dispose();
}

interface WoodlandMoodUniforms {
  uIndirectCol: { value: THREE.Color };
  uRimCol: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
}

function applyPainterlyTreeShader(
  mat: THREE.MeshStandardMaterial,
  cacheKey: string,
  mode: "foliage" | "bark" | "birchBark",
  moodUniforms?: WoodlandMoodUniforms,
) {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    if (moodUniforms) {
      shader.uniforms.uIndirectCol = moodUniforms.uIndirectCol;
      shader.uniforms.uRimCol = moodUniforms.uRimCol;
      shader.uniforms.uSunDir = moodUniforms.uSunDir;
    }
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vTreeWPos;
         varying vec3 vTreeWNorm;
         varying vec3 vTreeLPos;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vTreeLPos = transformed;
         #ifdef USE_INSTANCING
           mat4 tWm = modelMatrix * instanceMatrix;
         #else
           mat4 tWm = modelMatrix;
         #endif
         vTreeWPos = (tWm * vec4(transformed, 1.0)).xyz;
         vTreeWNorm = normalize(mat3(tWm) * objectNormal);`,
      );
    const fragExtra =
      mode === "foliage"
        ? `
          vec3 wp = vTreeWPos;
          vec3 wn = normalize(vTreeWNorm);
          float dapple = 0.5 + 0.5 * sin(wp.x * 3.6 + sin(wp.z * 3.3 + wp.y * 2.8)) * cos(wp.y * 4.4 - wp.x * 2.5);
          float stroke = 0.5 + 0.5 * sin(wp.x * 9.6 - wp.z * 8.8 + wp.y * 7.5);
          float upSun = smoothstep(-0.25, 0.88, wn.y);
          float underShade = smoothstep(0.12, -0.78, wn.y);
          // Deep internal crown cavity occlusion + crisp sunlit outer leaf-edge lift
          diffuseColor.rgb *= mix(1.0, 0.68, underShade * 0.68);
          diffuseColor.rgb *= mix(0.84, 1.18, dapple * 0.62 + stroke * 0.38);
          diffuseColor.rgb += diffuseColor.rgb * vec3(0.28, 0.25, 0.07) * upSun * (0.45 + 0.55 * dapple);
        `
        : mode === "birchBark"
          ? `
            vec3 lp = vTreeLPos;
            float ring = sin(lp.y * 22.0 + sin(lp.x * 8.5 + lp.z * 8.5) * 1.65);
            float lenticel = smoothstep(0.74, 0.93, ring) * (0.45 + 0.55 * sin(atan(lp.z, lp.x + 1e-4) * 3.0 + lp.y * 6.5));
            float baseMoss = 1.0 - smoothstep(0.0, 0.95, lp.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.026, 0.022, 0.020), lenticel * 0.80);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.088, 0.032), baseMoss * 0.62);
          `
          : `
            vec3 lp = vTreeLPos;
            float furrow = 0.5 + 0.5 * sin(atan(lp.z, lp.x + 1e-4) * 11.0 + lp.y * 2.4 + sin(lp.y * 5.2));
            diffuseColor.rgb *= mix(0.78, 1.14, furrow);
          `;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         ${moodUniforms ? "uniform vec3 uIndirectCol; uniform vec3 uRimCol; uniform vec3 uSunDir;" : ""}
         varying vec3 vTreeWPos;
         varying vec3 vTreeWNorm;
         varying vec3 vTreeLPos;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         {
           ${fragExtra}
         }`,
      );
    if (mode === "foliage" && moodUniforms) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         {
           vec3 wnF = normalize(vTreeWNorm);
           vec3 vdF = normalize(cameraPosition - vTreeWPos);
           float fresnelRim = pow(1.0 - max(dot(wnF, vdF), 0.0), 2.8);
           float sunRimMask = smoothstep(-0.15, 0.78, dot(wnF, normalize(uSunDir)) * 0.55 + wnF.y * 0.45);
           float skyFillMask = smoothstep(-0.65, 0.55, wnF.y) * 0.55 + 0.45;
           // Gentle cool-indigo sky indirect bounce + crisp sunlit grazing crown rim so dusk pines never merge into dark boulders!
           totalEmissiveRadiance += uIndirectCol * diffuseColor.rgb * (0.14 + 0.16 * skyFillMask);
           totalEmissiveRadiance += uRimCol * fresnelRim * (0.045 + 0.085 * sunRimMask);
         }`,
      );
    }
  };
}

/**
 * Species 1 (Midground): Hand-Painted Sculpted Broadleaf Valley Oak (~944 tris)
 * Wide gnarled spreading branches + 13 ruffled overlapping mossy leaf clusters with Ink Studio brushwork!
 */
function buildMidgroundOakParts(
  tex: TreeTextureSet,
  moodUniforms: WoodlandMoodUniforms,
): TreeSpeciesParts {
  const barkAcc = createMeshAcc();
  const foliageAcc = createMeshAcc();
  const cTmp = new THREE.Color();
  const rootMoss = new THREE.Color(0x2c3c22);
  const barkMid = new THREE.Color(0x5c4432);
  const barkLit = new THREE.Color(0x7a5c44);

  const barkColFn = (t: number) => {
    if (t < 0.25) return cTmp.copy(rootMoss).lerp(barkMid, t / 0.25);
    return cTmp.copy(barkMid).lerp(barkLit, (t - 0.25) / 0.75);
  };

  // Gnarled tapering oak trunk
  appendTaperedTube(
    barkAcc,
    [
      [0.0, -0.35, 0.0],
      [0.05, 0.55, -0.04],
      [-0.08, 1.45, 0.06],
      [0.04, 2.35, -0.05],
      [0.02, 3.15, 0.02],
    ],
    [0.44, 0.34, 0.27, 0.21, 0.13],
    7,
    barkColFn,
    0.11,
    3.0,
  );
  // 4 flared gnarled root buttresses
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.4;
    const ca = Math.cos(a), sa = Math.sin(a);
    appendTaperedTube(
      barkAcc,
      [
        [ca * 0.22, 0.62, sa * 0.22],
        [ca * 0.56, 0.08, sa * 0.56],
        [ca * 0.84, -0.34, sa * 0.84],
      ],
      [0.16, 0.12, 0.07],
      5,
      () => cTmp.copy(rootMoss),
      0.0,
      1.4,
    );
  }
  // 4 thick spreading forked limbs
  const limbs: [number, number, number, number][] = [
    [0.4, 2.25, 1.45, 3.55],
    [2.0, 2.40, 1.38, 3.65],
    [3.65, 2.15, 1.50, 3.45],
    [5.15, 2.55, 1.28, 3.80],
  ];
  for (const [ang, startY, reach, endY] of limbs) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    appendTaperedTube(
      barkAcc,
      [
        [ca * 0.12, startY, sa * 0.12],
        [ca * reach * 0.55, (startY + endY) * 0.52, sa * reach * 0.55],
        [ca * reach, endY, sa * reach],
      ],
      [0.16, 0.11, 0.06],
      5,
      (t) => cTmp.copy(barkMid).lerp(barkLit, t),
      0.0,
      1.8,
    );
  }

  // 13 ruffled irregular mossy oak leaf clusters matching hero tree.glb silhouette & crown depth!
  const oakShade = new THREE.Color(0x143018);
  const oakMid = new THREE.Color(0x316126);
  const oakLit = new THREE.Color(0x6b8f38);
  const clusters: [number, number, number, number, number, number, number][] = [
    [0.0, 4.38, 0.0, 1.24, 0.88, 1.18, 1.1],
    [1.26, 3.68, 0.54, 1.02, 0.74, 0.96, 2.3],
    [-1.28, 3.56, 0.66, 1.08, 0.76, 0.98, 3.5],
    [0.64, 3.58, -1.24, 1.04, 0.72, 1.02, 4.7],
    [-0.82, 3.74, -1.06, 0.98, 0.72, 0.94, 5.9],
    [0.20, 3.42, 1.28, 0.98, 0.70, 0.92, 7.1],
    [0.86, 4.54, -0.44, 0.88, 0.68, 0.84, 8.3],
    [-0.72, 4.60, 0.38, 0.86, 0.66, 0.82, 9.5],
    [1.56, 4.18, -0.18, 0.72, 0.56, 0.68, 10.7],
    [-1.48, 4.22, -0.22, 0.74, 0.58, 0.70, 11.9],
    [0.12, 4.98, -0.14, 0.84, 0.64, 0.78, 13.1],
    [-0.36, 3.92, 1.46, 0.68, 0.52, 0.66, 14.3],
    [0.98, 3.96, 1.06, 0.70, 0.54, 0.68, 15.5],
  ];
  for (const [cx, cy, cz, rx, ry, rz, sd] of clusters) {
    appendLeafBillow(foliageAcc, cx, cy, cz, rx, ry, rz, sd, 3.92, oakShade, oakMid, oakLit, {
      wSegs: 7,
      hSegs: 5,
      ruffleAmp: 0.25,
      droop: 0.14,
      uvScale: 2.3,
    });
  }

  const barkGeo = finalizeMeshAcc(barkAcc);
  const foliageGeo = finalizeMeshAcc(foliageAcc);
  const barkMat = new THREE.MeshStandardMaterial({
    map: tex.bark.map,
    bumpMap: tex.bark.bumpMap,
    bumpScale: 0.22,
    vertexColors: true,
    roughness: 0.93,
    metalness: 0.0,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    map: tex.foliage.map,
    bumpMap: tex.foliage.bumpMap,
    bumpScale: 0.24,
    vertexColors: true,
    roughness: 0.87,
    metalness: 0.0,
  });
  applyPainterlyTreeShader(barkMat, "tree-oak-bark-v3", "bark", moodUniforms);
  applyPainterlyTreeShader(foliageMat, "tree-oak-foliage-v3", "foliage", moodUniforms);

  const triCount = (barkAcc.indices.length + foliageAcc.indices.length) / 3;
  return { barkGeo, foliageGeo, barkMat, foliageMat, triCount };
}

/**
 * Species 2a: Tall Slender Alpine Spruce (~1,074 tris)
 * Gnarled cedar trunk + 5 asymmetric, deeply notched steeply-pitched bough whorls with deep
 * underside shadow cavities + 8 irregular jutting painterly bough tuft clusters & tall apex spire!
 */
function buildAlpinePineTreeParts(
  tex: TreeTextureSet,
  moodUniforms: WoodlandMoodUniforms,
): TreeSpeciesParts {
  const barkAcc = createMeshAcc();
  const foliageAcc = createMeshAcc();
  const cTmp = new THREE.Color();
  const rootMoss = new THREE.Color(0x283820);
  const cedarBark = new THREE.Color(0x683e2b);
  const cedarDark = new THREE.Color(0x462b1f);

  // Tall tapering gnarled redwood/cedar trunk with gentle wind-curve character
  appendTaperedTube(
    barkAcc,
    [
      [0.0, -0.38, 0.0],
      [0.04, 0.9, -0.02],
      [-0.03, 2.2, 0.04],
      [0.05, 3.6, -0.03],
      [0.08, 5.0, 0.02],
      [0.10, 6.28, 0.04],
    ],
    [0.34, 0.27, 0.21, 0.15, 0.095, 0.045],
    7,
    (t) =>
      t < 0.18
        ? cTmp.copy(rootMoss).lerp(cedarBark, t / 0.18)
        : cTmp.copy(cedarBark).lerp(cedarDark, (t - 0.18) / 0.82),
    0.09,
    4.2,
  );
  // 4 mossy root buttresses gripping the earth
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.7;
    const ca = Math.cos(a), sa = Math.sin(a);
    appendTaperedTube(
      barkAcc,
      [
        [ca * 0.18, 0.56, sa * 0.18],
        [ca * 0.48, 0.04, sa * 0.48],
        [ca * 0.74, -0.36, sa * 0.74],
      ],
      [0.13, 0.10, 0.06],
      5,
      () => cTmp.copy(rootMoss),
      0.0,
      1.4,
    );
  }

  // 5 asymmetric, wind-swept, deeply notched bough whorls with rich internal shadow cavity darkening!
  const pineCavity = new THREE.Color(0x071814);
  const pineDeep = new THREE.Color(0x0e2922);
  const pineMid = new THREE.Color(0x215035);
  const pineTip = new THREE.Color(0x588444);

  const whorls = [
    { yTop: 2.78, yMid: 2.02, yTip: 1.52, yUnder: 1.84, rOuter: 1.98, rNotch: 0.92, boughs: 9, phase: 0.2, offX: 0.06, offZ: -0.05 },
    { yTop: 3.74, yMid: 3.04, yTip: 2.58, yUnder: 2.88, rOuter: 1.66, rNotch: 0.78, boughs: 9, phase: 1.15, offX: -0.08, offZ: 0.06 },
    { yTop: 4.68, yMid: 4.02, yTip: 3.60, yUnder: 3.88, rOuter: 1.36, rNotch: 0.64, boughs: 8, phase: 1.95, offX: 0.09, offZ: 0.05 },
    { yTop: 5.54, yMid: 4.96, yTip: 4.60, yUnder: 4.86, rOuter: 1.02, rNotch: 0.50, boughs: 8, phase: 2.72, offX: 0.06, offZ: -0.04 },
    { yTop: 6.28, yMid: 5.76, yTip: 5.46, yUnder: 5.66, rOuter: 0.68, rNotch: 0.34, boughs: 7, phase: 3.45, offX: 0.09, offZ: 0.04 },
  ];

  for (let wIdx = 0; wIdx < whorls.length; wIdx++) {
    const w = whorls[wIdx];
    const ptsPerRing = w.boughs * 2;
    const colsPerRing = ptsPerRing + 1;
    const vStart = foliageAcc.vOff;

    for (let s = 0; s <= ptsPerRing; s++) {
      const sWrap = s % ptsPerRing;
      const isTip = sWrap % 2 === 0;
      const ang =
        (sWrap / ptsPerRing) * Math.PI * 2 +
        w.phase +
        Math.sin(sWrap * 2.7 + wIdx * 1.9) * 0.14;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      // Strong asymmetric wind-swept bough reach & individual branch sag
      const windBias = 1.0 + 0.18 * Math.cos(ang - 0.55) + 0.10 * Math.sin(ang * 2.0 + wIdx);
      const irr = (0.76 + 0.42 * (0.5 + 0.5 * Math.sin(sWrap * 3.9 + wIdx * 2.4))) * windBias;
      const r2 = (isTip ? w.rOuter : w.rNotch) * irr;
      const r1 = r2 * (isTip ? 0.58 : 0.48);
      const r0 = Math.max(0.08, w.rOuter * 0.14);
      const r3 = r2 * 0.38;
      const droop = isTip ? -0.22 * irr + Math.sin(sWrap * 4.3 + wIdx) * 0.09 : 0.10;
      const uVal = (s / ptsPerRing) * (w.boughs * 0.62) + wIdx * 0.37;

      // Band 0: inner shaded trunk collar beneath upper whorl
      foliageAcc.positions.push(w.offX + ca * r0, w.yTop, w.offZ + sa * r0);
      foliageAcc.normals.push(ca * 0.35, 0.92, sa * 0.35);
      foliageAcc.uvs.push(uVal, 0.0);
      cTmp.copy(pineCavity).lerp(pineDeep, 0.55);
      foliageAcc.colors.push(cTmp.r, cTmp.g, cTmp.b);

      // Band 1: bumpy mid-bough shoulder
      const bumpY = Math.sin(sWrap * 3.1 + wIdx * 1.7) * 0.11;
      foliageAcc.positions.push(w.offX + ca * r1, w.yMid + droop * 0.38 + bumpY, w.offZ + sa * r1);
      foliageAcc.normals.push(ca * 0.52, 0.84, sa * 0.52);
      foliageAcc.uvs.push(uVal, 0.65);
      cTmp.copy(pineDeep).lerp(pineMid, isTip ? 0.68 + wIdx * 0.06 : 0.32);
      foliageAcc.colors.push(cTmp.r, cTmp.g, cTmp.b);

      // Band 2: sunlit jagged needle-tuft bough tips
      foliageAcc.positions.push(w.offX + ca * r2, w.yTip + droop, w.offZ + sa * r2);
      foliageAcc.normals.push(ca * 0.76, 0.58, sa * 0.76);
      foliageAcc.uvs.push(uVal, 1.35);
      cTmp.copy(pineMid).lerp(pineTip, isTip ? 0.82 + wIdx * 0.04 : 0.22);
      foliageAcc.colors.push(cTmp.r, cTmp.g, cTmp.b);

      // Band 3: deeply darkened internal shadow cavity underneath each whorl!
      foliageAcc.positions.push(w.offX + ca * r3, w.yUnder, w.offZ + sa * r3);
      foliageAcc.normals.push(ca * 0.22, -0.94, sa * 0.22);
      foliageAcc.uvs.push(uVal, 1.95);
      cTmp.copy(pineCavity);
      foliageAcc.colors.push(cTmp.r, cTmp.g, cTmp.b);
    }

    for (let s = 0; s < ptsPerRing; s++) {
      for (let band = 0; band < 3; band++) {
        const a = vStart + s * 4 + band;
        const b = vStart + (s + 1) * 4 + band;
        const c = a + 1;
        const d = b + 1;
        foliageAcc.indices.push(a, b, c, b, d, c);
      }
    }
    foliageAcc.vOff += colsPerRing * 4;
  }

  // 8 asymmetric jutting bumpy painterly bough tuft clusters breaking up the cone silhouette completely!
  const pineTufts: [number, number, number, number, number, number, number][] = [
    [1.22, 1.98, 0.54, 0.72, 0.36, 0.64, 1.7],
    [-1.18, 2.24, -0.62, 0.68, 0.34, 0.62, 3.2],
    [-0.52, 2.12, 1.24, 0.66, 0.34, 0.60, 4.8],
    [0.72, 3.12, -1.04, 0.64, 0.34, 0.58, 6.1],
    [-1.02, 3.36, 0.62, 0.60, 0.32, 0.56, 7.6],
    [0.92, 4.18, 0.58, 0.54, 0.30, 0.50, 9.1],
    [-0.68, 4.44, -0.64, 0.50, 0.28, 0.46, 10.4],
    [0.54, 5.18, -0.32, 0.44, 0.26, 0.42, 11.8],
  ];
  for (const [cx, cy, cz, rx, ry, rz, sd] of pineTufts) {
    appendLeafBillow(foliageAcc, cx, cy, cz, rx, ry, rz, sd, cy - 0.35, pineDeep, pineMid, pineTip, {
      wSegs: 6,
      hSegs: 5,
      ruffleAmp: 0.28,
      droop: 0.22,
      uvScale: 2.0,
    });
  }

  // Asymmetric wind-swept tufted pine crown spire at apex (y = 6.1..7.12m)
  appendLeafBillow(foliageAcc, 0.10, 6.56, 0.04, 0.40, 0.62, 0.36, 14.4, 5.4, pineDeep, pineMid, pineTip, {
    wSegs: 6,
    hSegs: 5,
    ruffleAmp: 0.26,
    droop: 0.10,
    uvScale: 1.8,
  });

  const barkGeo = finalizeMeshAcc(barkAcc);
  const foliageGeo = finalizeMeshAcc(foliageAcc);
  const barkMat = new THREE.MeshStandardMaterial({
    map: tex.bark.map,
    bumpMap: tex.bark.bumpMap,
    bumpScale: 0.24,
    vertexColors: true,
    roughness: 0.93,
    metalness: 0.0,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    map: tex.foliage.map,
    bumpMap: tex.foliage.bumpMap,
    bumpScale: 0.26,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  applyPainterlyTreeShader(barkMat, "tree-pine-bark-v3", "bark", moodUniforms);
  applyPainterlyTreeShader(foliageMat, "tree-pine-foliage-v3", "foliage", moodUniforms);

  const triCount = (barkAcc.indices.length + foliageAcc.indices.length) / 3;
  return { barkGeo, foliageGeo, barkMat, foliageMat, triCount };
}

/**
 * Species 2b: Organic Hand-Sculpted Ancient Mountain Cedar (~1,120 tris)
 * Expressive curving reddish-cedar trunk + 5 staggered, non-coplanar gnarled sweeping limbs +
 * lush asymmetric drooping multi-lobe bough clouds & tilted irregular needle tufts
 * (Studio Ghibli ancient cedar silhouette — ZERO stacked flat horizontal pancake discs!).
 */
function buildWindsweptCedarTreeParts(
  tex: TreeTextureSet,
  moodUniforms: WoodlandMoodUniforms,
): TreeSpeciesParts {
  const barkAcc = createMeshAcc();
  const foliageAcc = createMeshAcc();
  const cTmp = new THREE.Color();
  const rootMoss = new THREE.Color(0x283a22);
  const cedarBark = new THREE.Color(0x74442e);
  const cedarDark = new THREE.Color(0x4b2c1e);

  // Expressive wind-curved mountain cedar trunk with visible gnarled character
  appendTaperedTube(
    barkAcc,
    [
      [0.0, -0.38, 0.0],
      [0.10, 0.85, -0.06],
      [0.24, 2.05, 0.04],
      [0.16, 3.25, 0.14],
      [0.04, 4.35, 0.08],
      [-0.08, 5.28, -0.04],
    ],
    [0.39, 0.31, 0.24, 0.18, 0.12, 0.06],
    7,
    (t) =>
      t < 0.20
        ? cTmp.copy(rootMoss).lerp(cedarBark, t / 0.20)
        : cTmp.copy(cedarBark).lerp(cedarDark, (t - 0.20) / 0.80),
    0.10,
    3.8,
  );
  // 4 flared cedar roots
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.35;
    const ca = Math.cos(a), sa = Math.sin(a);
    appendTaperedTube(
      barkAcc,
      [
        [ca * 0.20, 0.54, sa * 0.20],
        [ca * 0.54, 0.04, sa * 0.54],
        [ca * 0.82, -0.36, sa * 0.82],
      ],
      [0.15, 0.11, 0.06],
      5,
      () => cTmp.copy(rootMoss),
      0.0,
      1.4,
    );
  }
  // 5 staggered, non-coplanar sweeping cedar bough arms reaching out at asymmetric heights & drooping tips!
  const cedarLimbs: [number, number, number][][] = [
    [[0.20, 1.72, 0.02], [1.14, 1.98, 0.46], [2.06, 1.88, 0.78]],
    [[0.22, 2.28, 0.06], [-0.94, 2.58, -0.44], [-1.76, 2.46, -0.82]],
    [[0.18, 2.94, 0.11], [0.46, 3.24, -1.04], [0.84, 3.12, -1.78]],
    [[0.12, 3.58, 0.12], [-0.82, 3.88, 0.74], [-1.48, 3.74, 1.18]],
    [[0.02, 4.24, 0.06], [0.84, 4.52, -0.48], [1.38, 4.42, -0.78]],
  ];
  for (const pts of cedarLimbs) {
    appendTaperedTube(
      barkAcc,
      pts,
      [0.125, 0.082, 0.038],
      5,
      (t) => cTmp.copy(cedarBark).lerp(cedarDark, t),
      0.0,
      1.8,
    );
  }

  // Rich blue-emerald-to-olive mountain cedar palette (distinct hue from dark alpine spruce!)
  const cedarCav = new THREE.Color(0x0a1e1b);
  const cedarDeep = new THREE.Color(0x15362c);
  const cedarMid = new THREE.Color(0x2c5f3f);
  const cedarLit = new THREE.Color(0x6b954b);

  // 2 strongly tilted, deeply scalloped organic inner bough trusses (non-coplanar, NOT flat pancake plates!)
  // giving shadowed woody-understory depth between the 16 lush drooping outer needle-tuft bough clouds.
  const organicTrusses = [
    {
      yBase: 2.58,
      rOuter: 1.92,
      rNotch: 0.78,
      boughs: 7,
      phase: 0.42,
      offX: 0.24,
      offZ: 0.08,
      tiltX: 0.34,
      tiltZ: -0.26,
      droopAmt: 0.42,
    },
    {
      yBase: 3.96,
      rOuter: 1.44,
      rNotch: 0.58,
      boughs: 6,
      phase: 2.15,
      offX: -0.14,
      offZ: -0.12,
      tiltX: -0.28,
      tiltZ: 0.32,
      droopAmt: 0.34,
    },
  ];

  for (let wIdx = 0; wIdx < organicTrusses.length; wIdx++) {
    const w = organicTrusses[wIdx];
    const ptsPerRing = w.boughs * 2;
    const colsPerRing = ptsPerRing + 1;
    const vStart = foliageAcc.vOff;

    for (let s = 0; s <= ptsPerRing; s++) {
      const sWrap = s % ptsPerRing;
      const isTip = sWrap % 2 === 0;
      const ang =
        (sWrap / ptsPerRing) * Math.PI * 2 +
        w.phase +
        Math.sin(sWrap * 2.5 + wIdx * 1.9) * 0.24;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const windSweep = 1.0 + 0.26 * Math.cos(ang - 0.38) + 0.16 * Math.sin(ang * 2.0 - wIdx * 1.4);
      const irr = (0.68 + 0.52 * (0.5 + 0.5 * Math.sin(sWrap * 3.9 + wIdx * 2.3))) * windSweep;
      const r2 = (isTip ? w.rOuter : w.rNotch) * irr;
      const r1 = r2 * (isTip ? 0.58 : 0.46);
      const r0 = Math.max(0.12, w.rOuter * 0.16);
      const r3 = r2 * 0.42;

      // Non-coplanar tilted height modulation + staggered per-bough height offsets & drooping outer needle tips!
      const planeTilt = (ca * w.tiltX + sa * w.tiltZ) * r2 * 0.42;
      const staggerY = Math.sin(ang * 2.0 + wIdx * 1.7) * 0.28 + Math.cos(sWrap * 3.3 + wIdx) * 0.16;
      const tipDroop = isTip ? -w.droopAmt * (0.68 + 0.52 * Math.abs(Math.sin(sWrap * 2.1 + wIdx))) : 0.08;
      const uVal = (s / ptsPerRing) * (w.boughs * 0.62) + wIdx * 0.43;

      foliageAcc.positions.push(w.offX + ca * r0, w.yBase + 0.32 + staggerY * 0.35, w.offZ + sa * r0);
      foliageAcc.normals.push(ca * 0.28, 0.94, sa * 0.28);
      foliageAcc.uvs.push(uVal, 0.0);
      cTmp.copy(cedarCav).lerp(cedarDeep, 0.52);
      foliageAcc.colors.push(cTmp.r, cTmp.g, cTmp.b);

      foliageAcc.positions.push(
        w.offX + ca * r1,
        w.yBase + 0.08 + planeTilt * 0.55 + staggerY * 0.72 + tipDroop * 0.25,
        w.offZ + sa * r1,
      );
      foliageAcc.normals.push(ca * 0.44, 0.88, sa * 0.44);
      foliageAcc.uvs.push(uVal, 0.65);
      cTmp.copy(cedarDeep).lerp(cedarMid, isTip ? 0.68 + wIdx * 0.08 : 0.32);
      foliageAcc.colors.push(cTmp.r, cTmp.g, cTmp.b);

      foliageAcc.positions.push(
        w.offX + ca * r2,
        w.yBase - 0.14 + planeTilt + staggerY + tipDroop,
        w.offZ + sa * r2,
      );
      foliageAcc.normals.push(ca * 0.72, 0.60, sa * 0.72);
      foliageAcc.uvs.push(uVal, 1.35);
      cTmp.copy(cedarMid).lerp(cedarLit, isTip ? 0.80 + wIdx * 0.06 : 0.26);
      foliageAcc.colors.push(cTmp.r, cTmp.g, cTmp.b);

      foliageAcc.positions.push(
        w.offX + ca * r3,
        w.yBase - 0.38 + planeTilt * 0.45 + staggerY * 0.55,
        w.offZ + sa * r3,
      );
      foliageAcc.normals.push(ca * 0.18, -0.96, sa * 0.18);
      foliageAcc.uvs.push(uVal, 1.95);
      cTmp.copy(cedarCav);
      foliageAcc.colors.push(cTmp.r, cTmp.g, cTmp.b);
    }

    for (let s = 0; s < ptsPerRing; s++) {
      for (let band = 0; band < 3; band++) {
        const a = vStart + s * 4 + band;
        const b = vStart + (s + 1) * 4 + band;
        const c = a + 1;
        const d = b + 1;
        foliageAcc.indices.push(a, b, c, b, d, c);
      }
    }
    foliageAcc.vOff += colsPerRing * 4;
  }

  // 16 lush, staggered, asymmetric multi-lobe drooping cedar needle-tuft bough clouds
  // arranged spirally around the gnarled limbs & broad windswept ancient crown (zero flat pancake stacking!)
  const cedarBoughClouds: [number, number, number, number, number, number, number, number][] = [
    // Lower sweeping +X/+Z primary limb cloud (multi-lobe cluster with drooping outer skirt!)
    [1.34, 2.26, 0.56, 1.06, 0.54, 0.92, 1.9, 0.30],
    [2.12, 2.02, 0.84, 0.84, 0.44, 0.72, 3.1, 0.36],
    [0.82, 2.08, 1.24, 0.78, 0.46, 0.74, 4.4, 0.28],
    // Staggered -X/-Z mid-lower bough cloud (distinct height from +X limb!)
    [-1.18, 2.74, -0.58, 0.98, 0.52, 0.86, 5.7, 0.30],
    [-1.88, 2.52, -0.88, 0.78, 0.42, 0.70, 6.9, 0.36],
    [-0.78, 2.66, 0.88, 0.86, 0.48, 0.78, 8.2, 0.28],
    // Back -Z cantilevered limb cloud at intermediate height
    [0.52, 3.36, -1.26, 0.94, 0.50, 0.86, 9.5, 0.30],
    [0.98, 3.18, -1.86, 0.72, 0.40, 0.68, 10.8, 0.35],
    [1.48, 3.56, 0.16, 0.88, 0.48, 0.80, 12.1, 0.28],
    // Upper-left -X/+Z sweeping limb cloud
    [-1.08, 3.96, 0.82, 0.88, 0.48, 0.78, 13.4, 0.30],
    [-1.56, 3.74, 1.24, 0.68, 0.38, 0.64, 14.6, 0.34],
    [-0.74, 4.18, -0.92, 0.82, 0.46, 0.74, 15.9, 0.28],
    // Upper-right cantilevered bough + rich asymmetrical wind-sculpted ancient crown canopy!
    [1.04, 4.58, -0.56, 0.84, 0.48, 0.76, 17.2, 0.30],
    [1.46, 4.38, -0.88, 0.64, 0.38, 0.60, 18.5, 0.34],
    [-0.42, 5.04, 0.34, 0.92, 0.54, 0.82, 19.8, 0.26],
    [0.24, 5.44, -0.14, 1.04, 0.60, 0.92, 21.3, 0.24],
  ];
  for (const [cx, cy, cz, rx, ry, rz, sd, droop] of cedarBoughClouds) {
    appendLeafBillow(foliageAcc, cx, cy, cz, rx, ry, rz, sd, cy - 0.36, cedarDeep, cedarMid, cedarLit, {
      wSegs: 6,
      hSegs: 4,
      ruffleAmp: 0.32,
      droop,
      uvScale: 2.1,
    });
  }

  const barkGeo = finalizeMeshAcc(barkAcc);
  const foliageGeo = finalizeMeshAcc(foliageAcc);
  const barkMat = new THREE.MeshStandardMaterial({
    map: tex.bark.map,
    bumpMap: tex.bark.bumpMap,
    bumpScale: 0.24,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    map: tex.foliage.map,
    bumpMap: tex.foliage.bumpMap,
    bumpScale: 0.26,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  applyPainterlyTreeShader(barkMat, "tree-cedar-bark-v2", "bark", moodUniforms);
  applyPainterlyTreeShader(foliageMat, "tree-cedar-foliage-v2", "foliage", moodUniforms);

  const triCount = (barkAcc.indices.length + foliageAcc.indices.length) / 3;
  return { barkGeo, foliageGeo, barkMat, foliageMat, triCount };
}

/**
 * Species 3: Graceful Pale-Bark Golden Birch (~976 tris)
 * Twin silver-cream bark trunks with crisp painterly papery bark relief & lenticels +
 * 16 ruffled multi-lobe drooping painterly leafy sub-clusters with rich internal underside shade!
 */
function buildSunlitBirchTreeParts(
  tex: TreeTextureSet,
  moodUniforms: WoodlandMoodUniforms,
): TreeSpeciesParts {
  const barkAcc = createMeshAcc();
  const foliageAcc = createMeshAcc();
  const cTmp = new THREE.Color();
  const birchBase = new THREE.Color(0x7c7b72);
  const birchCream = new THREE.Color(0xdfd9cc);
  const birchSilver = new THREE.Color(0xeee9dd);

  const birchBarkColFn = (t: number, _r: number, _ang: number, y: number) => {
    cTmp.copy(birchBase).lerp(birchCream, THREE.MathUtils.smoothstep(t, 0.0, 0.25));
    cTmp.lerp(birchSilver, THREE.MathUtils.smoothstep(t, 0.35, 0.95) * 0.55);
    const stripe = Math.sin(y * 15.0 + t * 4.0);
    if (stripe > 0.72) cTmp.multiplyScalar(0.56);
    return cTmp;
  };

  // Graceful primary slender silver-cream trunk leaning gently
  appendTaperedTube(
    barkAcc,
    [
      [-0.08, -0.35, 0.04],
      [-0.14, 0.85, 0.08],
      [-0.24, 2.05, 0.14],
      [-0.36, 3.25, 0.22],
      [-0.48, 4.35, 0.28],
    ],
    [0.21, 0.16, 0.125, 0.095, 0.055],
    6,
    birchBarkColFn,
    0.0,
    3.6,
  );
  // Graceful companion twin trunk diverging into a delicate V silhouette
  appendTaperedTube(
    barkAcc,
    [
      [0.10, -0.35, -0.05],
      [0.20, 0.90, -0.10],
      [0.36, 2.15, -0.18],
      [0.54, 3.35, -0.24],
      [0.68, 4.45, -0.30],
    ],
    [0.18, 0.135, 0.105, 0.08, 0.045],
    6,
    birchBarkColFn,
    0.0,
    3.6,
  );
  // 4 slender ascending upper forks reaching into the airy golden canopy
  const forks: [number, number, number][][] = [
    [[-0.24, 2.25, 0.14], [-0.72, 3.15, 0.58], [-1.08, 3.98, 0.90]],
    [[-0.32, 2.85, 0.18], [-0.15, 3.78, -0.46], [-0.08, 4.55, -0.82]],
    [[0.36, 2.35, -0.18], [0.92, 3.28, 0.34], [1.26, 4.04, 0.64]],
    [[0.50, 3.05, -0.22], [0.42, 3.95, -0.78], [0.36, 4.72, -1.08]],
  ];
  for (const pts of forks) {
    appendTaperedTube(barkAcc, pts, [0.085, 0.06, 0.032], 5, birchBarkColFn, 0.0, 2.0);
  }
  // 2 delicate arching outer twiglets peeking between feathery leaf clusters
  const twigs: [number, number, number][][] = [
    [[-0.40, 3.55, 0.24], [-0.95, 4.25, -0.18], [-1.32, 4.62, -0.45]],
    [[0.58, 3.65, -0.26], [1.08, 4.32, -0.62], [1.42, 4.68, -0.84]],
  ];
  for (const pts of twigs) {
    appendTaperedTube(barkAcc, pts, [0.055, 0.038, 0.020], 4, birchBarkColFn, 0.0, 1.5);
  }

  // 16 ruffled multi-lobe drooping painterly leafy sub-clusters (replaces simple rounded spheres!)
  const birchShade = new THREE.Color(0x284319);
  const birchMid = new THREE.Color(0x769432);
  const birchGold = new THREE.Color(0xd8c352);
  const clusters: [number, number, number, number, number, number, number][] = [
    // Left primary crown sub-clusters
    [-0.58, 4.86, 0.28, 0.72, 0.50, 0.66, 1.3],
    [-0.98, 4.52, 0.46, 0.58, 0.42, 0.54, 2.4],
    [-0.36, 5.26, 0.08, 0.60, 0.46, 0.56, 3.5],
    [-1.24, 4.08, 0.88, 0.64, 0.44, 0.58, 4.6],
    [-0.86, 3.84, 1.06, 0.52, 0.38, 0.48, 5.7],
    [-1.36, 4.66, -0.44, 0.56, 0.42, 0.52, 6.8],
    // Right companion crown sub-clusters
    [0.74, 4.98, -0.28, 0.74, 0.52, 0.68, 7.9],
    [1.14, 4.68, -0.04, 0.58, 0.42, 0.54, 9.0],
    [1.30, 4.12, 0.64, 0.66, 0.46, 0.60, 10.1],
    [0.92, 3.88, 0.82, 0.50, 0.38, 0.48, 11.2],
    [1.42, 4.72, -0.82, 0.56, 0.42, 0.54, 12.3],
    // Back & upper airy crown tufts with open sky breathing gaps
    [-0.14, 4.74, -0.88, 0.64, 0.48, 0.60, 13.4],
    [0.40, 5.08, -1.08, 0.60, 0.46, 0.58, 14.5],
    [0.14, 5.56, 0.06, 0.68, 0.50, 0.64, 15.6],
    [0.58, 5.42, 0.34, 0.52, 0.40, 0.50, 16.7],
    [-0.44, 4.38, -0.62, 0.54, 0.40, 0.50, 17.8],
  ];
  for (const [cx, cy, cz, rx, ry, rz, sd] of clusters) {
    appendLeafBillow(foliageAcc, cx, cy, cz, rx, ry, rz, sd, 4.52, birchShade, birchMid, birchGold, {
      wSegs: 6,
      hSegs: 5,
      ruffleAmp: 0.28,
      droop: 0.24,
      uvScale: 2.1,
    });
  }

  const barkGeo = finalizeMeshAcc(barkAcc);
  const foliageGeo = finalizeMeshAcc(foliageAcc);
  const barkMat = new THREE.MeshStandardMaterial({
    bumpMap: tex.bark.bumpMap,
    bumpScale: 0.20,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.02,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    map: tex.foliage.map,
    bumpMap: tex.foliage.bumpMap,
    bumpScale: 0.24,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.0,
  });
  applyPainterlyTreeShader(barkMat, "tree-birch-bark-v3", "birchBark", moodUniforms);
  applyPainterlyTreeShader(foliageMat, "tree-birch-foliage-v3", "foliage", moodUniforms);

  const triCount = (barkAcc.indices.length + foliageAcc.indices.length) / 3;
  return { barkGeo, foliageGeo, barkMat, foliageMat, triCount };
}

function buildForegroundTreeGroup(parts: TreeSpeciesParts): THREE.Group {
  const g = new THREE.Group();
  const bark = new THREE.Mesh(parts.barkGeo, parts.barkMat);
  bark.castShadow = true;
  bark.receiveShadow = true;
  const foliage = new THREE.Mesh(parts.foliageGeo, parts.foliageMat);
  foliage.castShadow = true;
  foliage.receiveShadow = true;
  g.add(bark, foliage);
  return g;
}

/**
 * Varied painterly distant woodland ridge clusters for hillsides (r = 29..92m).
 * Supports two distinct organic silhouettes ("mixed" & "broadleaf") so the 360° horizon mixes
 * gentle rolling broadleaf ridges with varied soft-crowned mountain pines/cedars — ZERO uniform
 * pointy sawtooth triangles!
 */
function buildWoodlandCanopyMassGeometry(
  variant: "mixed" | "broadleaf" = "mixed",
): THREE.BufferGeometry {
  const acc = createMeshAcc();

  const deepBase = new THREE.Color(0x132624);
  const forestMid = new THREE.Color(0x284d36);
  const coniferMid = new THREE.Color(0x1e4033);
  const sunlitCrest = new THREE.Color(0x6d8e4e);
  const cTmp = new THREE.Color();

  // Helper: append an organically softened mountain conifer crown (tufted blunted crown, NEVER a sharp pointy cone!)
  const appendOrganicConifer = (
    cx: number,
    cz: number,
    baseY: number,
    height: number,
    radius: number,
    seed: number,
    leanX: number,
    leanZ: number,
  ) => {
    const notches = 6;
    const ptsPerRing = notches * 2;
    const cols = ptsPerRing + 1;
    // Softly tufted multi-tiered conifer profile (blunted rounded crown top instead of needle-sharp triangle!)
    const bands = [
      { yFrac: -0.35, rOut: 1.10, rIn: 0.90, v: 0.0, colT: 0.02 },
      { yFrac: 0.22, rOut: 1.06, rIn: 0.62, v: 0.72, colT: 0.26 },
      { yFrac: 0.50, rOut: 0.74, rIn: 0.48, v: 1.25, colT: 0.50 },
      { yFrac: 0.76, rOut: 0.56, rIn: 0.36, v: 1.78, colT: 0.78 },
      { yFrac: 0.96, rOut: 0.24, rIn: 0.16, v: 2.25, colT: 0.96 },
    ];
    const vStart = acc.vOff;

    for (let b = 0; b < bands.length; b++) {
      const bd = bands[b];
      const y = baseY + bd.yFrac * height;
      const lx = leanX * Math.max(0, bd.yFrac);
      const lz = leanZ * Math.max(0, bd.yFrac);
      for (let s = 0; s <= ptsPerRing; s++) {
        const sWrap = s % ptsPerRing;
        const isTip = sWrap % 2 === 0;
        const twist = b * 0.28;
        const ang = (sWrap / ptsPerRing) * Math.PI * 2 + seed + twist;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const irr = 0.78 + 0.42 * (0.5 + 0.5 * Math.sin(sWrap * 3.1 + seed * 1.9 + b));
        const r = radius * (isTip ? bd.rOut : bd.rIn) * irr;
        const yJit =
          b === 4
            ? 0.12 * Math.sin(sWrap * 2.1 + seed)
            : isTip && b > 0
              ? -0.15 * (0.5 + 0.5 * Math.sin(sWrap * 2.7 + seed))
              : 0.0;
        acc.positions.push(cx + lx + ca * r, y + yJit, cz + lz + sa * r);

        const ny = b === 4 ? 0.90 : b === 0 ? 0.18 : 0.48;
        const nLen = Math.hypot(ca * 0.84, ny, sa * 0.84) || 1;
        acc.normals.push((ca * 0.84) / nLen, ny / nLen, (sa * 0.84) / nLen);
        acc.uvs.push((s / ptsPerRing) * 2.2 + seed * 0.3, bd.v);

        const tipLift = isTip ? 0.12 : -0.05;
        const t = THREE.MathUtils.clamp(bd.colT + tipLift, 0, 1);
        if (t < 0.48) cTmp.copy(deepBase).lerp(coniferMid, t / 0.48);
        else cTmp.copy(coniferMid).lerp(sunlitCrest, (t - 0.48) / 0.52);
        acc.colors.push(cTmp.r, cTmp.g, cTmp.b);
      }
    }
    for (let b = 0; b < bands.length - 1; b++) {
      for (let s = 0; s < ptsPerRing; s++) {
        const i0 = vStart + b * cols + s;
        const i1 = i0 + 1;
        const i2 = i0 + cols;
        const i3 = i2 + 1;
        acc.indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
    acc.vOff += bands.length * cols;
  };

  // Helper: append an organically ruffled broadleaf woodland crown (multi-lobed rolling forest mass)
  const appendBroadleafCrown = (
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    seed: number,
    warmShift = 0.0,
  ) => {
    const base = new THREE.SphereGeometry(1, 7, 5);
    const pPos = base.attributes.position;
    const pUv = base.attributes.uv;
    const pIdx = base.index;
    const vStart = acc.vOff;

    for (let i = 0; i < pPos.count; i++) {
      const ux = pPos.getX(i);
      const uy = pPos.getY(i);
      const uz = pPos.getZ(i);
      const ang = Math.atan2(uz, ux);
      const ruffle =
        1.0 +
        0.24 * Math.sin(ang * 3.0 + uy * 2.2 + seed) +
        0.16 * Math.cos(ang * 5.0 - uy * 3.0 + seed * 1.6) +
        0.09 * Math.sin(ang * 7.0 + seed * 2.1);
      const groundedUy = uy < -0.15 ? uy * 1.50 : uy;
      const px = cx + ux * rx * ruffle;
      const py = cy + groundedUy * ry * (uy > 0 ? 0.90 + 0.16 * Math.sin(ang * 3.0 + seed) : 1.0);
      const pz = cz + uz * rz * ruffle;
      acc.positions.push(px, py, pz);

      const nLen = Math.hypot(ux * 0.76, Math.max(-0.2, uy * 0.86 + 0.36), uz * 0.76) || 1;
      acc.normals.push(
        (ux * 0.76) / nLen,
        Math.max(-0.2, uy * 0.86 + 0.36) / nLen,
        (uz * 0.76) / nLen,
      );
      acc.uvs.push(pUv.getX(i) * 2.5 + seed * 0.23, pUv.getY(i) * 2.1 + seed * 0.17);

      const hGrad = THREE.MathUtils.clamp((py + 0.55) / 2.65, 0, 1);
      const upGrad = THREE.MathUtils.clamp((uy + 0.72) * 0.62, 0, 1);
      const t = THREE.MathUtils.clamp(hGrad * 0.56 + upGrad * 0.44 + warmShift, 0, 1);
      if (t < 0.46) cTmp.copy(deepBase).lerp(forestMid, t / 0.46);
      else cTmp.copy(forestMid).lerp(sunlitCrest, (t - 0.46) / 0.54);
      acc.colors.push(cTmp.r, cTmp.g, cTmp.b);
    }
    if (pIdx) {
      for (let i = 0; i < pIdx.count; i++) acc.indices.push(vStart + pIdx.getX(i));
    } else {
      for (let i = 0; i < pPos.count; i++) acc.indices.push(vStart + i);
    }
    acc.vOff += pPos.count;
    base.dispose();
  };

  if (variant === "broadleaf") {
    // Sweeping low-slung asymmetrical woodland ridge (flatter overlapping forest shoulders, ZERO uniform round mounds!)
    const rollingCrowns: [number, number, number, number, number, number, number, number][] = [
      [-2.65, 0.20, 0.32, 1.56, 0.78, 1.18, 1.4, -0.04],
      [-1.18, 0.56, -0.28, 1.62, 1.04, 1.24, 2.9, 0.07],
      [0.36, 0.68, 0.36, 1.48, 1.12, 1.16, 4.5, 0.11],
      [1.68, 0.38, -0.32, 1.58, 0.86, 1.26, 6.2, 0.02],
      [2.82, 0.16, 0.24, 1.38, 0.68, 1.08, 7.8, -0.06],
      [-0.42, 0.24, -0.82, 1.50, 0.76, 1.16, 9.4, -0.02],
      [0.92, 0.30, 0.86, 1.42, 0.74, 1.10, 11.1, 0.05],
    ];
    for (const [cx, cy, cz, rx, ry, rz, sd, ws] of rollingCrowns) {
      appendBroadleafCrown(cx, cy, cz, rx, ry, rz, sd, ws);
    }
  } else {
    // Varied mixed timberline: 6 rolling broadleaf crowns accented asymmetrically by only 3 staggered soft-crowned pines/cedars!
    const conifers: [number, number, number, number, number, number, number, number][] = [
      [-1.42, -0.28, -0.32, 3.05, 1.06, 1.7, -0.18, 0.08],
      [0.86, 0.24, -0.34, 2.52, 0.94, 4.4, 0.14, -0.10],
      [2.16, -0.18, -0.38, 1.98, 0.84, 6.9, 0.16, 0.06],
    ];
    for (const [cx, cz, baseY, h, r, sd, lx, lz] of conifers) {
      appendOrganicConifer(cx, cz, baseY, h, r, sd, lx, lz);
    }
    const crowns: [number, number, number, number, number, number, number, number][] = [
      [-2.38, 0.36, 0.34, 1.22, 0.98, 1.08, 1.9, -0.02],
      [-0.44, 0.72, 0.44, 1.34, 1.24, 1.16, 3.4, 0.08],
      [0.28, 0.48, -0.58, 1.28, 1.04, 1.10, 5.1, 0.02],
      [1.56, 0.52, 0.48, 1.18, 1.00, 1.02, 6.8, 0.05],
      [-1.12, 0.42, 0.72, 1.14, 0.92, 1.04, 8.5, -0.04],
      [2.44, 0.26, 0.22, 1.08, 0.84, 0.98, 10.2, 0.0],
    ];
    for (const [cx, cy, cz, rx, ry, rz, sd, ws] of crowns) {
      appendBroadleafCrown(cx, cy, cz, rx, ry, rz, sd, ws);
    }
  }

  return finalizeMeshAcc(acc);
}

/**
 * Append one handcrafted wooden trail lantern's static geometry into shared world-batched arrays
 * (1 wood draw call + 1 iron draw call + 1 stone collar draw call + 1 amber glass draw call across ALL lanterns!)
 * while returning its additive glow halo sprite & warm PointLight.
 */
function collectWoodenTrailLanternParts(
  wx: number,
  wy: number,
  wz: number,
  rotY: number,
  glowTex: THREE.Texture,
  woodGeos: THREE.BufferGeometry[],
  ironGeos: THREE.BufferGeometry[],
  collarGeos: THREE.BufferGeometry[],
  glassGeos: THREE.BufferGeometry[],
): {
  halo: THREE.Sprite;
  light: THREE.PointLight;
} {
  const worldMat = new THREE.Matrix4().compose(
    new THREE.Vector3(wx, wy, wz),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
    new THREE.Vector3(1, 1, 1),
  );
  const pushLocal = (
    target: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    bakeGeoTransform(geo, px, py, pz, rx, ry, rz);
    geo.applyMatrix4(worldMat);
    target.push(geo);
  };

  // Slightly gnarled vertical timber post + overhanging arm + diagonal brace
  pushLocal(woodGeos, new THREE.CylinderGeometry(0.085, 0.115, 2.25, 8), 0, 1.1, 0, 0, 0, 0.03);
  pushLocal(woodGeos, new THREE.BoxGeometry(0.68, 0.085, 0.085), 0.28, 2.1, 0, 0, 0, 0.08);
  pushLocal(woodGeos, new THREE.BoxGeometry(0.42, 0.06, 0.06), 0.18, 1.88, 0, 0, 0, 0.72);

  // Hand-chiseled mossy stone base collar
  pushLocal(collarGeos, buildRiverBoulderGeometry(11.3, 0.24, 0.14, 0.22, true, false), 0, 0.09, 0);

  // Wrought-iron bracket strap, hook, cap, 6 corner ribs, and base cap
  pushLocal(ironGeos, new THREE.CylinderGeometry(0.096, 0.10, 0.08, 8), 0.03, 2.04, 0);
  pushLocal(ironGeos, new THREE.CylinderGeometry(0.016, 0.016, 0.18, 5), 0.54, 2.02, 0);
  pushLocal(ironGeos, new THREE.ConeGeometry(0.19, 0.14, 6), 0.54, 1.9, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pushLocal(
      ironGeos,
      new THREE.CylinderGeometry(0.008, 0.008, 0.27, 4),
      0.54 + Math.cos(a) * 0.112,
      1.72,
      Math.sin(a) * 0.112,
    );
  }
  pushLocal(ironGeos, new THREE.CylinderGeometry(0.12, 0.09, 0.06, 6), 0.54, 1.57, 0);

  // Warm amber leaded glass housing
  pushLocal(glassGeos, new THREE.CylinderGeometry(0.115, 0.095, 0.26, 6), 0.54, 1.72, 0);

  // Transform lantern flame/glass center (0.54, 1.72, 0) into world space for halo & light
  const lampPos = new THREE.Vector3(0.54, 1.72, 0).applyMatrix4(worldMat);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffbe5c,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.position.copy(lampPos);
  halo.scale.set(0.42, 0.42, 1);

  const light = new THREE.PointLight(0xffb454, 1.85, 7.8, 1.6);
  light.position.copy(lampPos);

  return { halo, light };
}

/**
 * Append one handcrafted fallen mossy log & its shelf mushrooms into shared world-batched arrays.
 */
function collectFallenMossyLogParts(
  seed: number,
  wx: number,
  wy: number,
  wz: number,
  rotY: number,
  logGeos: THREE.BufferGeometry[],
  shelfGeos: THREE.BufferGeometry[],
): void {
  const rng = makeRng(seed);
  const worldMat = new THREE.Matrix4().compose(
    new THREE.Vector3(wx, wy, wz),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
    new THREE.Vector3(1, 1, 1),
  );

  const logGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.35, 9, 6);
  logGeo.rotateZ(Math.PI / 2);
  const pos = logGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const bark = 1.0 + 0.09 * Math.sin(Math.atan2(y, z) * 5.0 + x * 2.1);
    y = y * bark + Math.sin(x * 1.1) * 0.05;
    z = z * bark + Math.cos(x * 0.9) * 0.06;
    pos.setXYZ(i, x, y, z);

    const topMoss = THREE.MathUtils.smoothstep(y, 0.06, 0.24);
    cols[i * 3] = THREE.MathUtils.lerp(0.32, 0.22, topMoss);
    cols[i * 3 + 1] = THREE.MathUtils.lerp(0.23, 0.36, topMoss);
    cols[i * 3 + 2] = THREE.MathUtils.lerp(0.15, 0.13, topMoss);
  }
  logGeo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  logGeo.computeVertexNormals();
  bakeGeoTransform(logGeo, 0, 0.22, 0);
  logGeo.applyMatrix4(worldMat);
  logGeos.push(logGeo);

  // Layered cream-amber shelf/bracket mushrooms sprouting along the log
  const baseShelf = new THREE.CylinderGeometry(0.14, 0.09, 0.045, 7);
  baseShelf.scale(1.0, 1.0, 0.68);
  for (let i = 0; i < 6; i++) {
    const lx = -0.82 + i * 0.32 + (rng() - 0.5) * 0.12;
    const side = i % 2 === 0 ? 1 : -1;
    const py = 0.24 + rng() * 0.16;
    const pz = side * (0.24 + rng() * 0.06);
    const rx = (rng() - 0.5) * 0.22;
    const ry = rng() * Math.PI;
    const rz = (rng() - 0.5) * 0.25;
    const sc = 0.65 + rng() * 0.65;
    const shGeo = bakeGeoTransform(baseShelf.clone(), lx, py, pz, rx, ry, rz, sc, sc, sc);
    shGeo.applyMatrix4(worldMat);
    shelfGeos.push(shGeo);
  }
  baseShelf.dispose();
}

/**
 * Append one stacked painterly trail stone cairn's 4 stones into a shared world-batched array.
 */
function collectStoneCairnParts(
  seed: number,
  wx: number,
  wy: number,
  wz: number,
  cairnGeos: THREE.BufferGeometry[],
): void {
  const layers = [
    { rx: 0.42, ry: 0.19, rz: 0.38, y: 0.14 },
    { rx: 0.31, ry: 0.16, rz: 0.29, y: 0.36 },
    { rx: 0.22, ry: 0.13, rz: 0.20, y: 0.54 },
    { rx: 0.13, ry: 0.10, rz: 0.12, y: 0.68 },
  ];
  layers.forEach((l, idx) => {
    const geo = buildRiverBoulderGeometry(seed + idx * 3.7, l.rx, l.ry, l.rz, idx >= 1, false);
    bakeGeoTransform(
      geo,
      wx + (idx % 2 === 0 ? 1 : -1) * 0.015 * idx,
      wy + l.y,
      wz,
      0,
      seed + idx * 1.1,
      0,
    );
    cairnGeos.push(geo);
  });
}

export interface GrassBlastOptions {
  dirX?: number;
  dirZ?: number;
  radial?: boolean;
  tintHex?: number;
  trailLength?: number;
  element?: "fire" | "water" | "starlight" | "nature" | "wind" | "electric" | "crystal";
}

export interface ValleyWorldHandle {
  loadProps: () => Promise<void>;
  setMood: (mood: WorldMood) => void;
  getMood: () => WorldMood;
  setEnvironmentMap: (tex: THREE.Texture | null) => void;
  update: (dt: number, elapsed: number) => void;
  updateShadowFocus: (x: number, z: number) => void;
  renderPondReflection: (
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
  ) => void;
  setActorPositions: (
    p0?: THREE.Vector3,
    p1?: THREE.Vector3,
    p2?: THREE.Vector3,
    p3?: THREE.Vector3,
  ) => void;
  setWaterActors: (
    actors: Array<{ x: number; z: number; speed: number; airborne?: boolean }>,
  ) => void;
  triggerWaterSplashRipple?: (x: number, z: number, strength?: number) => boolean;
  getWaterRippleDebugState?: () => {
    activeRipplePulses: number;
    maxStrength: number;
    actorSlots?: Array<{ x: number; z: number; strength: number; airborne: boolean }>;
  };
  setBattlePropVisibility?: (hiddenBoxes: Array<{ x: number; z: number; r: number }>) => void;
  triggerGrassBlast: (
    pos: THREE.Vector3,
    strength?: number,
    opts?: GrassBlastOptions,
  ) => void;
  resolveWorldPosition: (pos: THREE.Vector3, radius?: number) => THREE.Vector3;
  getColliders: () => ReadonlyArray<{ x: number; z: number; r: number }>;
  stampScorch: (x: number, z: number, r?: number) => void;
  stampFrost: (x: number, z: number, r?: number) => void;
  stampNature: (x: number, z: number, r?: number) => void;
  clearDecals: () => void;
  chests: WorldChest[];
  markChestOpened: (chestId: string) => void;
  studioStageGroup: THREE.Group;
  envPropsGroup: THREE.Group;
  sunLight: THREE.DirectionalLight;
  getRenderStats?: () => { groveTriangles: number; treeSpecies: number };
  getPondPassStats?: () => {
    reflectionCalls: number;
    reflectionTris: number;
    refractionCalls: number;
    refractionTris: number;
    skipped: boolean;
  };
}

type TreeArchetype = "oak" | "pine" | "cedar" | "birch";

const TREE_SPECS: [number, number, number, number, TreeArchetype][] = [
  [-6.8, 10.6, 0.4, 1.05, "oak"],
  [7.4, 10.2, -0.7, 1.10, "birch"],
  [-13.5, 6.2, 1.2, 1.08, "cedar"],
  [12.8, 5.4, 2.1, 1.06, "oak"],
  [-15.6, -7.8, 0.8, 1.14, "pine"],
  [-4.2, -14.8, 1.9, 1.04, "oak"],
  [13.4, -4.4, -1.1, 1.12, "birch"],
  [6.2, -14.4, 0.2, 1.08, "cedar"],
  [-11.2, 12.2, -0.5, 1.06, "pine"],
  [11.0, 12.6, 1.6, 1.02, "oak"],
  // Extra perimeter framing trees for rich multi-species silhouette variety
  [-16.2, -1.0, 2.3, 1.08, "birch"],
  [15.6, -0.8, -0.4, 1.08, "cedar"],
  [0.8, -17.2, 1.1, 1.14, "birch"],
  [-9.5, -14.8, -1.5, 1.04, "oak"],
];

export function createValleyWorld(scene: THREE.Scene): ValleyWorldHandle {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const envPropsGroup = new THREE.Group();
  worldGroup.add(envPropsGroup);

  const studioStageGroup = new THREE.Group();
  studioStageGroup.visible = false;
  worldGroup.add(studioStageGroup);

  const worldSpan = 58;
  const terrainPaint = createTerrainPaintSystem(worldSpan);
  const hillsideTex = createHillsidePainterlyTexture();
  const foliageTex = createPainterlyFoliageTexture();
  const barkTex = createPainterlyBarkTexture();
  const stoneTex = createPainterlyStoneTexture();
  const groundMicroTex = createGroundMicroDetailTexture();
  const dappledShadowTex = createDappledCanopyShadowTexture();
  const amberGlassTex = createAmberLanternGlassTexture();
  const glowTex = createSoftGlowTexture();
  const starSparkTex = createStarSparkTexture();
  const contactShadowTex = createContactShadowTexture();
  const studioFloorTex = createStudioFloorTexture();
  const rng = makeRng(202612);
  let activeEnvMap: THREE.Texture | null = null;
  let totalGroveTriangles = 0;

  // Mood-synced subtle indirect sky/dusk bounce & rim separation shared by woodland trees & stratified crags
  const woodlandMoodUniforms: WoodlandMoodUniforms = {
    uIndirectCol: { value: new THREE.Color("#566f9e") },
    uRimCol: { value: new THREE.Color("#ffb67a") },
    uSunDir: { value: new THREE.Vector3(-17, 13.5, 12).normalize() },
  };

  // Exact per-frame multi-pass telemetry for Pebble Pond reflection & refraction passes
  const lastPondPassStats = {
    reflectionCalls: 0,
    reflectionTris: 0,
    refractionCalls: 0,
    refractionTris: 0,
    skipped: true,
  };

  // Lightweight InstancedMesh of terrain-normal-aligned radial AO decals for grounded props (boulders, flagstones, chests, landmarks)
  // + companion InstancedMesh of organic multi-lobed dappled canopy shadows for trees & hillside woodland masses!
  const MAX_CONTACT_SHADOWS = 520;
  const MAX_CANOPY_SHADOWS = 420;
  const contactShadowGeo = new THREE.PlaneGeometry(2, 2, 1, 1);
  contactShadowGeo.rotateX(-Math.PI / 2);
  const contactShadowAlphas = new Float32Array(MAX_CONTACT_SHADOWS);
  const contactShadowAlphaAttr = new THREE.InstancedBufferAttribute(contactShadowAlphas, 1);
  contactShadowGeo.setAttribute("aShadowAlpha", contactShadowAlphaAttr);

  const canopyShadowGeo = new THREE.PlaneGeometry(2, 2, 1, 1);
  canopyShadowGeo.rotateX(-Math.PI / 2);
  const canopyShadowAlphas = new Float32Array(MAX_CANOPY_SHADOWS);
  const canopyShadowAlphaAttr = new THREE.InstancedBufferAttribute(canopyShadowAlphas, 1);
  canopyShadowGeo.setAttribute("aShadowAlpha", canopyShadowAlphaAttr);

  const canopyShadowUniforms = {
    uShadeBoost: { value: 1.04 },
    uShadeTint: { value: new THREE.Color("#10241c") },
  };

  const buildShadowDecalMat = (
    tex: THREE.Texture,
    cacheKey: string,
    moodUniforms?: { uShadeBoost: { value: number }; uShadeTint: { value: THREE.Color } },
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      if (moodUniforms) {
        shader.uniforms.uShadeBoost = moodUniforms.uShadeBoost;
        shader.uniforms.uShadeTint = moodUniforms.uShadeTint;
      }
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
           attribute float aShadowAlpha;
           varying float vShadowAlpha;`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           vShadowAlpha = aShadowAlpha;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
           ${moodUniforms ? "uniform float uShadeBoost; uniform vec3 uShadeTint;" : ""}
           varying float vShadowAlpha;`,
        )
        .replace(
          "#include <dithering_fragment>",
          `${moodUniforms ? "gl_FragColor.rgb = mix(gl_FragColor.rgb, uShadeTint, 0.55); gl_FragColor.a = clamp(gl_FragColor.a * vShadowAlpha * uShadeBoost, 0.0, 0.94);" : "gl_FragColor.a *= vShadowAlpha;"}
           #include <dithering_fragment>`,
        );
    };
    return mat;
  };

  const contactShadowMat = buildShadowDecalMat(contactShadowTex, "contact-shadow-inst-v2");
  const contactShadowInst = new THREE.InstancedMesh(
    contactShadowGeo,
    contactShadowMat,
    MAX_CONTACT_SHADOWS,
  );
  contactShadowInst.count = 0;
  contactShadowInst.renderOrder = 1;
  contactShadowInst.frustumCulled = false;
  envPropsGroup.add(contactShadowInst);

  const canopyShadowMat = buildShadowDecalMat(
    dappledShadowTex,
    "canopy-shadow-inst-v2",
    canopyShadowUniforms,
  );
  const canopyShadowInst = new THREE.InstancedMesh(
    canopyShadowGeo,
    canopyShadowMat,
    MAX_CANOPY_SHADOWS,
  );
  canopyShadowInst.count = 0;
  canopyShadowInst.renderOrder = 1;
  canopyShadowInst.frustumCulled = false;
  envPropsGroup.add(canopyShadowInst);

  const _aoDummy = new THREE.Object3D();
  const _aoUp = new THREE.Vector3(0, 1, 0);
  const _aoNorm = new THREE.Vector3();
  const _aoSlopeQ = new THREE.Quaternion();
  const _aoYawQ = new THREE.Quaternion();
  let contactShadowCount = 0;
  let canopyShadowCount = 0;

  // Forward-declared surface evaluator (overridden once foothillOpts is defined so outer groves align seamlessly!)
  let evalVisibleSurfaceY = (x: number, z: number): number => terrainHeight(x, z);

  function addContactShadow(
    cx: number,
    cz: number,
    rx: number,
    rz = rx,
    opacity = 0.72,
    rotY = 0,
    useFoothillSurface = false,
  ) {
    if (contactShadowCount >= MAX_CONTACT_SHADOWS) return;
    const sampleY = useFoothillSurface ? evalVisibleSurfaceY : terrainHeight;
    const eps = 0.35;
    const cy = sampleY(cx, cz);
    const hx = (sampleY(cx + eps, cz) - sampleY(cx - eps, cz)) / (2 * eps);
    const hz = (sampleY(cx, cz + eps) - sampleY(cx, cz - eps)) / (2 * eps);
    _aoNorm.set(-hx, 1.0, -hz).normalize();
    _aoSlopeQ.setFromUnitVectors(_aoUp, _aoNorm);
    _aoYawQ.setFromAxisAngle(_aoUp, rotY);
    _aoDummy.quaternion.copy(_aoSlopeQ).multiply(_aoYawQ);
    _aoDummy.position.set(cx, cy + (useFoothillSurface ? 0.045 : 0.026), cz);
    _aoDummy.scale.set(rx, 1, rz);
    _aoDummy.updateMatrix();
    contactShadowInst.setMatrixAt(contactShadowCount, _aoDummy.matrix);
    contactShadowAlphas[contactShadowCount] = THREE.MathUtils.clamp(opacity, 0.05, 0.96);
    contactShadowCount++;
  }

  function addCanopyShadow(
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    opacity: number,
    rotY: number,
    useFoothillSurface = false,
  ) {
    if (canopyShadowCount >= MAX_CANOPY_SHADOWS) return;
    const sampleY = useFoothillSurface ? evalVisibleSurfaceY : terrainHeight;
    const eps = 0.40;
    const cy = sampleY(cx, cz);
    const hx = (sampleY(cx + eps, cz) - sampleY(cx - eps, cz)) / (2 * eps);
    const hz = (sampleY(cx, cz + eps) - sampleY(cx, cz - eps)) / (2 * eps);
    _aoNorm.set(-hx, 1.0, -hz).normalize();
    _aoSlopeQ.setFromUnitVectors(_aoUp, _aoNorm);
    _aoYawQ.setFromAxisAngle(_aoUp, rotY);
    _aoDummy.quaternion.copy(_aoSlopeQ).multiply(_aoYawQ);
    _aoDummy.position.set(cx, cy + (useFoothillSurface ? 0.048 : 0.028), cz);
    _aoDummy.scale.set(rx, 1, rz);
    _aoDummy.updateMatrix();
    canopyShadowInst.setMatrixAt(canopyShadowCount, _aoDummy.matrix);
    canopyShadowAlphas[canopyShadowCount] = THREE.MathUtils.clamp(opacity, 0.05, 0.96);
    canopyShadowCount++;
  }

  // Horizontal sun-cast shadow direction (sun sits at [-17, 13.5, 12] -> casts shadow toward [+0.817, -0.577])
  const SUN_CAST_DX = 0.817;
  const SUN_CAST_DZ = -0.577;
  const SUN_CAST_YAW = Math.atan2(-SUN_CAST_DZ, SUN_CAST_DX);

  function addDirectionalTreeShadow(
    tx: number,
    tz: number,
    coreRad: number,
    castLen: number,
    castWidth: number,
    coreOpacity: number,
    castOpacity: number,
    useFoothillSurface = false,
    crownOffX = 0,
    crownOffZ = 0,
  ) {
    // Deterministic per-tree silhouette variation anchored cleanly to the tree's true crown offset!
    const h1 = Math.sin(tx * 12.9898 + tz * 78.233) * 43758.5453;
    const r1 = h1 - Math.floor(h1);
    const h2 = Math.sin(tx * 39.346 + tz * 11.135) * 24634.6345;
    const r2 = h2 - Math.floor(h2);
    const coreYaw = r1 * Math.PI * 2;
    const aspectMod = 0.86 + r2 * 0.28;
    const castYawJitter = (r1 - 0.5) * 0.20;

    // 1. Organic dappled multi-lobed canopy core shade centered right beneath the tree's actual crown
    const cx = tx + crownOffX;
    const cz = tz + crownOffZ;
    addCanopyShadow(
      cx,
      cz,
      coreRad * (0.96 + r2 * 0.14),
      coreRad * (0.90 + (1 - r2) * 0.14),
      coreOpacity,
      coreYaw,
      useFoothillSurface,
    );
    // 2. Irregular directional sun-cast dappled foliage pool projected directly along sun direction from crown center
    const shift = castLen * (0.54 + r2 * 0.12);
    const perpX = -SUN_CAST_DZ;
    const perpZ = SUN_CAST_DX;
    const latOff = (r1 - 0.5) * castWidth * 0.16;
    addCanopyShadow(
      cx + SUN_CAST_DX * shift + perpX * latOff,
      cz + SUN_CAST_DZ * shift + perpZ * latOff,
      castLen * (0.94 + r1 * 0.18),
      castWidth * aspectMod,
      castOpacity,
      SUN_CAST_YAW + castYawJitter,
      useFoothillSurface,
    );
  }

  function flushContactShadows() {
    contactShadowInst.count = contactShadowCount;
    contactShadowInst.instanceMatrix.needsUpdate = true;
    contactShadowAlphaAttr.needsUpdate = true;
    canopyShadowInst.count = canopyShadowCount;
    canopyShadowInst.instanceMatrix.needsUpdate = true;
    canopyShadowAlphaAttr.needsUpdate = true;
  }

  // 1. Undulating painterly terrain (with defensive PBR bumpMap + roughnessMap hookup!)
  const terrainGeo = new THREE.PlaneGeometry(worldSpan, worldSpan, 128, 128);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const rad = Math.hypot(x, z);
    // Gently tuck outer diagonal corners of the 58×58 square beneath Layer-1 foothills so zero corner seam ever pokes out
    const cornerTuck = rad > 28.0 ? (rad - 28.0) * 0.18 : 0.0;
    pos.setY(i, terrainHeight(x, z) - cornerTuck);
  }
  terrainGeo.computeVertexNormals();

  const tp = terrainPaint as typeof terrainPaint & {
    bumpMap?: THREE.Texture;
    roughnessMap?: THREE.Texture;
  };
  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainPaint.texture,
    bumpMap: tp.bumpMap ?? null,
    bumpScale: tp.bumpMap ? 0.26 : 0.0,
    roughnessMap: tp.roughnessMap ?? null,
    roughness: tp.roughnessMap ? 1.0 : 0.94,
    metalness: 0.0,
    envMapIntensity: 0.0,
  });
  // Painterly slope, height, non-repeating macro pools + razor-sharp close-range world-space micro-detail!
  terrainMat.customProgramCacheKey = () => "valley-terrain-slope-v3";
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMicroDetailTex = { value: groundMicroTex };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNormal;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform sampler2D uMicroDetailTex;
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNormal;

         float terrainNoise2D(vec2 p) {
           float n1 = sin(p.x * 1.13 + sin(p.y * 0.97 + 0.4));
           float n2 = cos(p.y * 1.31 - sin(p.x * 1.07 - 0.8));
           return 0.5 + 0.25 * (n1 + n2);
         }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         {
           vec2 wp = vTerrainWorldPos.xz;
           float wy = vTerrainWorldPos.y;
           float nMacro = terrainNoise2D(wp * 0.085);
           float nMid = terrainNoise2D(wp * 0.26 + vec2(3.7, -2.1));
           float nFine = terrainNoise2D(wp * 0.88 - vec2(1.4, 5.2));
           float nGrain = terrainNoise2D(wp * 2.45 + vec2(wy * 2.1, -wy * 1.6));

           // World-space multi-frequency close-range micro-detail (sharp pebble/soil/moss grit right down to battle foreground!)
           float camDistT = length(cameraPosition - vTerrainWorldPos);
           float closeMicro = 1.0 - smoothstep(9.0, 28.0, camDistT);
           float ultraClose = 1.0 - smoothstep(4.5, 16.5, camDistT);
           vec2 microUv1 = wp * 0.25;
           mat2 microRot = mat2(0.80, -0.60, 0.60, 0.80);
           vec2 microUv2 = (microRot * wp) * 0.145 + vec2(0.37, 0.61);
           vec2 microUvFine = (microRot * wp) * 0.52 + vec2(0.19, 0.73);
           vec3 mTap1 = texture2D(uMicroDetailTex, microUv1).rgb;
           vec3 mTap2 = texture2D(uMicroDetailTex, microUv2).rgb;
           vec3 mTapFine = texture2D(uMicroDetailTex, microUvFine).rgb;
           float microBase = mTap1.r * 0.64 + mTap2.r * 0.36;
           float microAlbedo = clamp(mix(microBase, microBase * 0.54 + mTapFine.r * 0.46, ultraClose), 0.0, 1.0);
           float microMoss = clamp(mTap1.g * 0.58 + mTap2.g * 0.24 + mTapFine.g * 0.18, 0.0, 1.0);

           // Non-repeating large-scale painterly meadow color pools + sunlit hilltop warmth
           float hillElev = smoothstep(0.32, 2.25, wy);
           float lowHollow = 1.0 - smoothstep(-0.25, 0.45, wy);
           vec3 macroTint = mix(vec3(0.88, 0.95, 0.89), vec3(1.08, 1.03, 0.88), nMacro * 0.65 + hillElev * 0.35);
           macroTint = mix(macroTint, vec3(0.85, 0.96, 0.90), lowHollow * 0.28);
           float brushBreakup = 0.94 + 0.12 * (nMid * 0.6 + nFine * 0.4);
           diffuseColor.rgb *= macroTint * brushBreakup;

           // Crisp organic moss-to-soil border sharpening & extra tactile close-range soil/gravel crispness near player & battle arena!
           float greenBias = diffuseColor.g - diffuseColor.r;
           float isWarmEarth = 1.0 - smoothstep(-0.01, 0.045, greenBias);
           float transZone = 1.0 - smoothstep(0.012, 0.088, abs(greenBias - 0.012));
           float mossEdgeTuft = smoothstep(0.36, 0.62, microMoss);
           vec3 crispMossTint = mix(vec3(1.08, 0.95, 0.84), vec3(0.84, 1.10, 0.82), mossEdgeTuft);
           diffuseColor.rgb *= mix(vec3(1.0), crispMossTint, transZone * (0.60 + 0.28 * ultraClose) * closeMicro);
           float gritLow = mix(0.80, 0.72, isWarmEarth * ultraClose);
           float gritHigh = mix(1.20, 1.28, isWarmEarth * ultraClose);
           float microMult = mix(1.0, mix(gritLow, gritHigh, microAlbedo), 0.42 + 0.58 * closeMicro);
           diffuseColor.rgb *= microMult;

           // Slope-based weathered slate & mineral strata blending on steeper banks and rim hills
           float slope = smoothstep(0.28, 0.62, 1.0 - clamp(vTerrainWorldNormal.y, 0.0, 1.0));
           float strata = 0.5 + 0.5 * sin(wy * 4.6 + nMid * 3.2 + nFine * 1.8);
           vec3 slateDark = vec3(0.14, 0.17, 0.18);
           vec3 slateMid = vec3(0.27, 0.29, 0.27);
           vec3 mossyCrevice = vec3(0.19, 0.26, 0.15);
           vec3 rockCol = mix(slateDark, slateMid, clamp(strata * 0.65 + nGrain * 0.35, 0.0, 1.0));
           rockCol = mix(rockCol, mossyCrevice, smoothstep(0.55, 0.88, nMid) * 0.42);
           diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, slope * 0.78);

           // Tight damp dark-loam rim immediately at Pebble Pond's waterline (zero pale grey specular smudge on dry SW bank!)
           float pondDist = length((wp - vec2(${POND_CENTER.x.toFixed(2)}, ${POND_CENTER.z.toFixed(2)})) / vec2(${POND_CENTER.rx.toFixed(2)}, ${POND_CENTER.rz.toFixed(2)}));
           float wetShore = (1.0 - smoothstep(0.88, 1.05, pondDist)) * (1.0 - smoothstep(-0.08, 0.11, wy - (${POND_WATER_Y.toFixed(2)})));
           diffuseColor.rgb *= mix(1.0, 0.72, wetShore);
         }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
         {
           vec2 wpR = vTerrainWorldPos.xz;
           float camDistR = length(cameraPosition - vTerrainWorldPos);
           float closeMicroR = 1.0 - smoothstep(9.0, 26.0, camDistR);
           float ultraCloseR = 1.0 - smoothstep(4.5, 16.0, camDistR);
           float microRough = mix(
             texture2D(uMicroDetailTex, wpR * 0.25).b,
             texture2D(uMicroDetailTex, wpR * 0.52).b,
             ultraCloseR * 0.48
           );
           roughnessFactor = clamp(roughnessFactor + (0.5 - microRough) * 0.28 * closeMicroR, 0.44, 0.99);
           float pondDistR = length((wpR - vec2(${POND_CENTER.x.toFixed(2)}, ${POND_CENTER.z.toFixed(2)})) / vec2(${POND_CENTER.rx.toFixed(2)}, ${POND_CENTER.rz.toFixed(2)}));
           float wetShoreR = (1.0 - smoothstep(0.86, 1.03, pondDistR)) * (1.0 - smoothstep(-0.08, 0.09, vTerrainWorldPos.y - (${POND_WATER_Y.toFixed(2)})));
           roughnessFactor = mix(roughnessFactor, 0.58, wetShoreR * 0.65);
         }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
         {
           float camDistB = length(cameraPosition - vTerrainWorldPos);
           float closeBump = 1.0 - smoothstep(7.5, 24.0, camDistB);
           float ultraBump = 1.0 - smoothstep(4.0, 14.5, camDistB);
           if (closeBump > 0.01) {
             vec2 bUv = vTerrainWorldPos.xz * 0.25;
             float epsUv = 0.0042;
             float hC = texture2D(uMicroDetailTex, bUv).b;
             float hX = texture2D(uMicroDetailTex, bUv + vec2(epsUv, 0.0)).b;
             float hZ = texture2D(uMicroDetailTex, bUv + vec2(0.0, epsUv)).b;
             vec3 microWorldGrad = vec3((hC - hX) * 0.92, 0.0, (hC - hZ) * 0.92);
             if (ultraBump > 0.01) {
               vec2 fUv = vTerrainWorldPos.xz * 0.54;
               float fEps = 0.0052;
               float fhC = texture2D(uMicroDetailTex, fUv).b;
               float fhX = texture2D(uMicroDetailTex, fUv + vec2(fEps, 0.0)).b;
               float fhZ = texture2D(uMicroDetailTex, fUv + vec2(0.0, fEps)).b;
               microWorldGrad += vec3((fhC - fhX) * 0.92, 0.0, (fhC - fhZ) * 0.92) * ultraBump;
             }
             vec3 microViewPerturb = (viewMatrix * vec4(microWorldGrad, 0.0)).xyz;
             normal = normalize(normal + microViewPerturb * (0.58 + 0.14 * ultraBump) * closeBump);
           }
         }`,
      );
  };
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  envPropsGroup.add(terrainMesh);

  // 2. Natural Depth-Rich Shoreline Pebble Pond (768×512 Crisp Planar Reflection + 256×192 Refraction + Staggered Frame Parity!)
  const pondReflectRT = new THREE.WebGLRenderTarget(768, 512, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: true,
    stencilBuffer: false,
  });
  pondReflectRT.texture.generateMipmaps = false;

  // Lean 256×192 screen-space underwater scene refraction target (captured only when distToPond < 14m, alternating frames!)
  const pondRefractRT = new THREE.WebGLRenderTarget(256, 192, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: true,
    stencilBuffer: false,
  });
  pondRefractRT.texture.generateMipmaps = false;

  const reflectCam = new THREE.PerspectiveCamera();
  const reflectBiasMatrix = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0,
  );
  const _reflCamPos = new THREE.Vector3();
  const _reflLookDir = new THREE.Vector3();
  const _reflTarget = new THREE.Vector3();

  const waterUniforms = {
    uTime: { value: 0 },
    uSkyZenith: { value: new THREE.Color("#253147") },
    uSkyHorizon: { value: new THREE.Color("#e29864") },
    uSunColor: { value: new THREE.Color("#ffd4a0") },
    uSunDir: { value: new THREE.Vector3(-12, 18, 12).normalize() },
    uWaterDeep: { value: new THREE.Color("#0e3942") },
    uWaterShallow: { value: new THREE.Color("#3b8a88") },
    uFogColor: { value: new THREE.Color("#373c4a") },
    uFogDensity: { value: 0.013 },
    uEnvStrength: { value: 0.85 },
    uWaterY: { value: POND_WATER_Y },
    uReflectTex: { value: pondReflectRT.texture },
    uReflectMatrix: { value: new THREE.Matrix4() },
    uHasPlanarReflect: { value: 0.0 },
    uRefractTex: { value: pondRefractRT.texture },
    uHasRefract: { value: 0.0 },
    // Up to 4 motion-coupled interactive wading actors: vec4(worldX, worldZ, rippleStrength, moveSpeed)
    uWaterActor0: { value: new THREE.Vector4(99, 99, 0, 0) },
    uWaterActor1: { value: new THREE.Vector4(99, 99, 0, 0) },
    uWaterActor2: { value: new THREE.Vector4(99, 99, 0, 0) },
    uWaterActor3: { value: new THREE.Vector4(99, 99, 0, 0) },
    // Up to 4 discrete footstep-cadence concentric ripple pulses: vec4(footX, footZ, ageSec, pulseStrength)
    uRipplePulse0: { value: new THREE.Vector4(99, 99, 9, 0) },
    uRipplePulse1: { value: new THREE.Vector4(99, 99, 9, 0) },
    uRipplePulse2: { value: new THREE.Vector4(99, 99, 9, 0) },
    uRipplePulse3: { value: new THREE.Vector4(99, 99, 9, 0) },
  };
  const waterActorSlots = [
    waterUniforms.uWaterActor0.value,
    waterUniforms.uWaterActor1.value,
    waterUniforms.uWaterActor2.value,
    waterUniforms.uWaterActor3.value,
  ];
  const waterPulseSlots = [
    waterUniforms.uRipplePulse0.value,
    waterUniforms.uRipplePulse1.value,
    waterUniforms.uRipplePulse2.value,
    waterUniforms.uRipplePulse3.value,
  ];

  const pondSpanX = POND_CENTER.rx * 2.5;
  const pondSpanZ = POND_CENTER.rz * 2.5;
  const pondGeo = new THREE.PlaneGeometry(pondSpanX, pondSpanZ, 84, 84);
  pondGeo.rotateX(-Math.PI / 2);
  const pPos = pondGeo.attributes.position;
  const pondDepths = new Float32Array(pPos.count);
  const pondBoulderMask = new Float32Array(pPos.count);
  for (let i = 0; i < pPos.count; i++) {
    const wx = POND_CENTER.x + pPos.getX(i);
    const wz = POND_CENTER.z + pPos.getZ(i);
    pondDepths[i] = POND_WATER_Y - terrainHeight(wx, wz);
  }
  pondGeo.setAttribute("aDepth", new THREE.BufferAttribute(pondDepths, 1));
  const pondBoulderAttr = new THREE.BufferAttribute(pondBoulderMask, 1);
  pondGeo.setAttribute("aShoreBoulder", pondBoulderAttr);

  const pondMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: waterUniforms,
    vertexShader: `
      attribute float aDepth;
      attribute float aShoreBoulder;
      uniform float uTime;
      varying float vDepth;
      varying float vShoreBoulder;
      varying vec3 vWorld;
      varying vec4 vClipPos;
      void main() {
        vDepth = aDepth;
        vShoreBoulder = aShoreBoulder;
        vec3 p = position;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        float depthFade = smoothstep(0.015, 0.32, aDepth);
        float swell =
          sin(wp.x * 1.9 + uTime * 1.5 + wp.z * 0.7) * 0.009 +
          cos(wp.z * 2.3 - uTime * 1.25 - wp.x * 0.6) * 0.007;
        wp.y += swell * depthFade;
        vWorld = wp.xyz;
        vec4 clipPos = projectionMatrix * viewMatrix * wp;
        vClipPos = clipPos;
        gl_Position = clipPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uWaterDeep;
      uniform vec3 uWaterShallow;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uEnvStrength;
      uniform float uWaterY;
      uniform sampler2D uReflectTex;
      uniform mat4 uReflectMatrix;
      uniform float uHasPlanarReflect;
      uniform sampler2D uRefractTex;
      uniform float uHasRefract;
      uniform vec4 uWaterActor0;
      uniform vec4 uWaterActor1;
      uniform vec4 uWaterActor2;
      uniform vec4 uWaterActor3;
      uniform vec4 uRipplePulse0;
      uniform vec4 uRipplePulse1;
      uniform vec4 uRipplePulse2;
      uniform vec4 uRipplePulse3;
      varying float vDepth;
      varying float vShoreBoulder;
      varying vec3 vWorld;
      varying vec4 vClipPos;

      float causticPattern(vec2 uv, float t) {
        vec2 warp = vec2(
          sin(uv.y * 2.9 + t * 1.15) * 0.44 + cos((uv.x + uv.y) * 1.9 - t * 0.85) * 0.26,
          cos(uv.x * 3.2 - t * 1.05) * 0.44 + sin((uv.x - uv.y) * 2.1 + t * 0.95) * 0.26
        );
        vec2 wp = uv + warp;
        float w1 = sin(wp.x * 3.7 + wp.y * 1.6 + t * 1.55);
        float w2 = sin(wp.x * -1.9 + wp.y * 4.1 - t * 1.35);
        float w3 = cos(wp.x * 2.6 - wp.y * 3.4 + t * 1.85);
        return pow(clamp((w1 * w2 + w2 * w3 + 1.15) * 0.42, 0.0, 1.0), 3.3);
      }

      void main() {
        // Strictly hug recessed pond waterline & natural pond ellipse with zero dry-land overlap
        vec2 pondRel = vec2(
          (vWorld.x - (${POND_CENTER.x.toFixed(2)})) / ${(POND_CENTER.rx * 0.95).toFixed(2)},
          (vWorld.z - (${POND_CENTER.z.toFixed(2)})) / ${(POND_CENTER.rz * 0.95).toFixed(2)}
        );
        float pondBound = 1.0 - smoothstep(0.84, 0.99, length(pondRel));
        if (vDepth < 0.006 || pondBound <= 0.004) discard;

        // Organic gentle shore lapping displacement kept strictly inside the water edge
        float shoreWave =
          (sin(vWorld.x * 2.3 + vWorld.z * 1.8 + uTime * 2.05) * 0.011 +
           cos(vWorld.x * 3.8 - vWorld.z * 3.1 - uTime * 1.55) * 0.007) *
          smoothstep(0.004, 0.06, vDepth);
        float dPos = max(0.0, vDepth + shoreWave);
        float dNorm = clamp(dPos / 0.92, 0.0, 1.0);

        // Multi-octave calm painterly wave gradients + motion-coupled concentric wading ripples!
        vec2 p = vWorld.xz;
        float t = uTime;
        float dhx =
          0.030 * cos(p.x * 2.4 + p.y * 1.3 + t * 1.75) +
          0.020 * sin(p.x * 4.7 - p.y * 3.2 - t * 2.2) +
          0.013 * cos(p.x * 8.1 + p.y * 6.5 + t * 3.0);
        float dhz =
          0.028 * sin(p.y * 2.7 - p.x * 1.5 - t * 1.55) +
          0.018 * cos(p.y * 5.1 + p.x * 3.8 + t * 2.0) +
          0.012 * sin(p.y * 8.7 - p.x * 5.9 - t * 2.8);

        // Motion-coupled wake + discrete footstep-cadence concentric ripple pulses (decays to 0 when stationary!)
        vec4 wActors[4];
        wActors[0] = uWaterActor0;
        wActors[1] = uWaterActor1;
        wActors[2] = uWaterActor2;
        wActors[3] = uWaterActor3;
        float actorRippleCrest = 0.0;
        for (int i = 0; i < 4; i++) {
          float str = wActors[i].z;
          if (str > 0.004) {
            vec2 delta = p - wActors[i].xy;
            float dist = length(delta);
            if (dist > 0.02 && dist < 3.6) {
              float spd = 4.0 + wActors[i].w * 2.0;
              float freq = 13.5 + wActors[i].w * 2.2;
              float env = exp(-dist * 1.15) * smoothstep(0.06, 0.24, dist) * (1.0 - smoothstep(2.0, 3.5, dist));
              float phase = dist * freq - t * spd;
              float ringGrad = cos(phase) * env * str * 0.65;
              vec2 rDir = delta / dist;
              dhx += rDir.x * ringGrad * 0.11;
              dhz += rDir.y * ringGrad * 0.11;
              float ringPeak = smoothstep(0.58, 0.96, sin(phase)) * env * str * 0.52;
              actorRippleCrest += ringPeak;
            }
          }
        }

        // Crisp discrete footstep-cadence expanding concentric rings anchored at each footfall position!
        vec4 rPulses[4];
        rPulses[0] = uRipplePulse0;
        rPulses[1] = uRipplePulse1;
        rPulses[2] = uRipplePulse2;
        rPulses[3] = uRipplePulse3;
        for (int i = 0; i < 4; i++) {
          float pStr = rPulses[i].w;
          float pAge = rPulses[i].z;
          if (pStr > 0.004 && pAge >= 0.0 && pAge < 1.45) {
            vec2 delta = p - rPulses[i].xy;
            float dist = length(delta);
            float waveR = 0.14 + pAge * 1.72;
            float packetDiff = dist - waveR;
            if (abs(packetDiff) < 0.72 && dist > 0.02) {
              float lifeFade = (1.0 - smoothstep(0.55, 1.42, pAge)) * smoothstep(0.0, 0.08, pAge);
              float packetEnv = exp(-(packetDiff * packetDiff) / 0.085) * lifeFade * pStr;
              float waveCos = cos(packetDiff * 22.0);
              float waveSin = sin(packetDiff * 22.0);
              vec2 rDir = delta / dist;
              dhx += rDir.x * waveCos * packetEnv * 0.20;
              dhz += rDir.y * waveCos * packetEnv * 0.20;
              actorRippleCrest += smoothstep(0.32, 0.95, waveSin) * packetEnv * 0.92;
            }
          }
        }

        float calmShore = mix(0.45, 1.0, smoothstep(0.0, 0.34, dPos));
        vec3 N = normalize(vec3(-dhx * calmShore, 1.0, -dhz * calmShore));
        vec3 V = normalize(cameraPosition - vWorld);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);

        // Crisp physically-inspired Fresnel contrast balanced across BOTH high and low grazing angles:
        // steep down-looking angles reveal crystal-clear refracted shallow pebbles + subtle sky/crown mirror,
        // transitioning smoothly into vivid mirror reflections of tree crowns, shoreline reeds, sky & creatures!
        float fresnel = clamp(0.11 + 0.87 * pow(1.0 - ndotv, 2.55), 0.11, 0.96);
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, smoothstep(-0.04, 0.62, max(R.y, 0.0)));
        float sunAlign = max(dot(R, normalize(uSunDir)), 0.0);
        skyRefl += uSunColor * (pow(sunAlign, 16.0) * 0.26 + pow(sunAlign, 128.0) * 1.28);

        // Razor-crisp 1024×680 planar reflection with clean unsharp clarity, balanced high/low angle contrast & ripple shimmer!
        vec3 reflCol = skyRefl;
        if (uHasPlanarReflect > 0.001) {
          vec4 reflClip = uReflectMatrix * vec4(vWorld.x, uWaterY, vWorld.z, 1.0);
          if (reflClip.w > 0.001) {
            vec2 reflUV = reflClip.xy / reflClip.w;
            // Calm mirror clarity near shoreline coves; subtle wave shimmer in open water + visible deflection on active ripples
            float rippleAmt = mix(0.0018, 0.0056, smoothstep(0.05, 0.56, dNorm)) + actorRippleCrest * 0.0065;
            vec2 perturbedUV = reflUV + N.xz * rippleAmt;
            float inBounds =
              smoothstep(0.0, 0.032, perturbedUV.x) * (1.0 - smoothstep(0.968, 1.0, perturbedUV.x)) *
              smoothstep(0.0, 0.032, perturbedUV.y) * (1.0 - smoothstep(0.968, 1.0, perturbedUV.y));
            vec2 uvC = clamp(perturbedUV, vec2(0.003), vec2(0.997));
            vec2 texel = vec2(1.0 / 768.0, 1.0 / 512.0);
            vec3 pC = texture2D(uReflectTex, uvC).rgb;
            vec3 pBlur = (
              texture2D(uReflectTex, clamp(uvC + vec2(texel.x, 0.0), vec2(0.003), vec2(0.997))).rgb +
              texture2D(uReflectTex, clamp(uvC - vec2(texel.x, 0.0), vec2(0.003), vec2(0.997))).rgb +
              texture2D(uReflectTex, clamp(uvC + vec2(0.0, texel.y), vec2(0.003), vec2(0.997))).rgb +
              texture2D(uReflectTex, clamp(uvC - vec2(0.0, texel.y), vec2(0.003), vec2(0.997))).rgb
            ) * 0.25;
            vec3 sharpPlanar = max(pC + (pC - pBlur) * 0.38, vec3(0.0));
            // Clean dark-crown lift with smooth highlight protection so clouds stay airy and emerald crowns read crisply
            vec3 crispPlanar = clamp(pow(sharpPlanar, vec3(0.94)) * 1.18 + vec3(0.008), vec3(0.0), vec3(2.2));
            reflCol = mix(skyRefl, crispPlanar, uHasPlanarReflect * inBounds);
          }
        }

        // Depth-tinted clear refractive water body + TRUE screen-space underwater scene refraction with Beer-Lambert absorption!
        vec3 bodyCol = mix(uWaterShallow, uWaterDeep, smoothstep(0.10, 0.88, dNorm));
        vec3 underwaterCol = bodyCol;
        if (uHasRefract > 0.001 && vClipPos.w > 0.001) {
          vec2 screenUv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
          float depthFactor = smoothstep(0.018, 0.46, dPos) * pondBound;
          vec2 waveNormalXZ = clamp(N.xz * 2.2, vec2(-0.36), vec2(0.36));
          vec2 refractUv = clamp(screenUv + waveNormalXZ * (0.024 * depthFactor), vec2(0.004), vec2(0.996));
          vec3 refrScene = texture2D(uRefractTex, refractUv).rgb;
          // Beer-Lambert wavelength absorption (red absorbs fastest -> luminous jade-teal shallows -> deep emerald-indigo)
          vec3 absorption = vec3(1.85, 0.72, 0.52);
          vec3 transmittance = exp(-dPos * absorption * 1.42);
          vec3 beerTinted = refrScene * transmittance + bodyCol * (1.0 - transmittance) * 0.86;
          underwaterCol = mix(bodyCol, beerTinted, uHasRefract);
        }

        // Snell-law refractive RGB chromatic caustics dancing across the refracted pond bed & cobbles
        vec3 refrRay = refract(-V, N, 1.0 / 1.333);
        vec2 snellOffset = refrRay.xz * (dPos / max(0.28, -refrRay.y));
        vec2 refractP = p + snellOffset * 0.45 + N.xz * (0.16 * (1.0 - dNorm * 0.4));
        float cR = causticPattern(refractP + vec2(0.018, 0.010), t);
        float cG = causticPattern(refractP, t);
        float cB = causticPattern(refractP - vec2(0.016, 0.012), t);
        float causticNet = cG;
        vec3 causticRGB = vec3(cR, cG, cB);
        float shallowBand = smoothstep(0.016, 0.14, dPos) * (1.0 - smoothstep(0.46, 0.90, dPos));
        vec3 causticTint = mix(vec3(0.56, 0.96, 0.90), uSunColor * 1.15, 0.46);
        underwaterCol += causticTint * causticRGB * shallowBand * 0.56;

        // Harmonize shallow refracted stones & mirror reflection via crisp angle + depth separation (no visual competition!)
        float depthReflRamp = mix(0.42, 1.0, smoothstep(0.03, 0.34, dNorm));
        float reflWeight = clamp(
          fresnel * (0.78 + 0.22 * uEnvStrength) * depthReflRamp,
          0.08,
          0.95
        );
        vec3 col = mix(underwaterCol, reflCol, reflWeight);

        // Crisp sparkling sun glints on wave crests + subtle sheen on active motion-coupled ripple crests
        float crestGlint = pow(sunAlign, 108.0) * (0.65 + 0.35 * causticNet);
        col += uSunColor * crestGlint * 0.72;
        vec3 rippleCol = mix(vec3(0.90, 0.97, 0.98), uSunColor * 1.08, 0.30);
        col = mix(col, rippleCol, clamp(actorRippleCrest * 0.52, 0.0, 0.58));

        // Animated lacy shoreline foam lapping gently around BOTH pond rim AND shore boulders!
        float foamNoise = 0.5 + 0.5 * sin(p.x * 7.2 + p.y * 5.8 - t * 2.1) * cos(p.x * 4.1 - p.y * 6.4 + t * 1.4);
        float collar = smoothstep(0.016, 0.036, vDepth) * (1.0 - smoothstep(0.054, 0.125, vDepth));
        float rippleRing =
          smoothstep(0.56, 0.95, sin(dPos * 36.0 - t * 3.0 + foamNoise * 2.1)) *
          smoothstep(0.020, 0.048, vDepth) *
          (1.0 - smoothstep(0.088, 0.155, vDepth));
        float boulderLap =
          vShoreBoulder *
          smoothstep(0.014, 0.055, vDepth) *
          (0.52 + 0.48 * sin(t * 2.6 + p.x * 4.5 - p.y * 3.8 + foamNoise * 2.0));
        float foamMask = clamp(
          collar * (0.58 + 0.42 * foamNoise) + rippleRing * 0.36 + boulderLap * 0.62,
          0.0,
          1.0
        );
        vec3 foamCol = mix(vec3(0.93, 0.98, 0.97), uSkyHorizon * 1.06, 0.20);
        col = mix(col, foamCol, foamMask * 0.74);

        // When true scene refraction is active, composite optically refracted bed cleanly (no ghost double-blend!);
        // when distant (uHasRefract == 0), fall back smoothly to translucent depth alpha.
        float edgeFeather = smoothstep(0.006, 0.068, vDepth) * pondBound;
        float depthAlpha = mix(0.22, 0.82, smoothstep(0.03, 0.78, dNorm));
        float reflAlpha = fresnel * mix(0.38, 0.82, smoothstep(0.04, 0.38, dNorm));
        float legacyAlpha = clamp(
          max(depthAlpha, reflAlpha) + foamMask * 0.38 + actorRippleCrest * 0.24 + causticNet * shallowBand * 0.10,
          0.0,
          0.92
        );
        float refractAlpha = mix(legacyAlpha, 0.97, uHasRefract * smoothstep(0.018, 0.09, vDepth));
        float alpha = edgeFeather * clamp(refractAlpha, 0.0, 0.98);

        // Match scene FogExp2
        float camDist = length(cameraPosition - vWorld);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const pondMesh = new THREE.Mesh(pondGeo, pondMat);
  pondMesh.position.set(POND_CENTER.x, POND_WATER_Y, POND_CENTER.z);
  pondMesh.renderOrder = 2;
  envPropsGroup.add(pondMesh);

  // Separate group for submerged cobbles so planar reflection pass cleanly sees above-water reflections without underwater occlusion
  const submergedCobblesGroup = new THREE.Group();
  envPropsGroup.add(submergedCobblesGroup);

  // 2b. Natural Shoreline Dressing around Pebble Pond:
  //     mossy river boulders, half-submerged stepping stones, underwater cobbles, swaying reeds & floating lily pads!
  const riverStoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.24,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.03,
    envMapIntensity: 0.45,
  });
  const wetShoreStoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.26,
    vertexColors: true,
    roughness: 0.44,
    metalness: 0.04,
    envMapIntensity: 0.58,
  });
  const wetCobbleMat = new THREE.MeshStandardMaterial({
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.12,
    vertexColors: true,
    roughness: 0.38,
    metalness: 0.04,
    envMapIntensity: 0.60,
  });

  // Ring of varied smooth mossy river boulders hugging the bank (merged by wet/dry material -> 2 draw calls!)
  const shoreBoulderCoords: { x: number; z: number; r: number }[] = [];
  const shoreWetStoneGeos: THREE.BufferGeometry[] = [];
  const shoreDryStoneGeos: THREE.BufferGeometry[] = [];
  const boulderAngles = [
    -2.95, -2.62, -2.30, -1.98, -1.72, -1.42, -1.08, -0.78, -0.46, -0.18,
    0.88, 1.18, 1.46, 1.76, 2.08, 2.38, 2.68, 2.94,
    -2.46, -1.24, -0.62, 1.32, 1.92, 2.52,
  ];
  boulderAngles.forEach((ang, idx) => {
    const radialJitter = idx >= 18 ? 1.08 + (idx % 3) * 0.05 : 0.96 + (idx % 4) * 0.042;
    const tx = POND_CENTER.x + Math.cos(ang) * POND_CENTER.rx * radialJitter;
    const tz = POND_CENTER.z + Math.sin(ang) * POND_CENTER.rz * radialJitter;
    const cs = pondContourScale(tx, tz);
    const bx = POND_CENTER.x + Math.cos(ang) * POND_CENTER.rx * radialJitter * cs;
    const bz = POND_CENTER.z + Math.sin(ang) * POND_CENTER.rz * radialJitter * cs;
    const size = idx >= 18 ? 0.24 + (idx % 3) * 0.1 : 0.36 + ((idx * 7) % 5) * 0.11;
    const geo = buildRiverBoulderGeometry(
      idx * 4.3 + 1.2,
      size * (1.05 + (idx % 3) * 0.18),
      size * (0.56 + (idx % 2) * 0.22),
      size * (0.95 + ((idx + 1) % 3) * 0.16),
      true,
      false,
    );
    const bankY = terrainHeight(bx, bz);
    const isShoreWet = radialJitter <= 1.02 || bankY < POND_WATER_Y + 0.18;
    const rotX = (rng() - 0.5) * 0.18;
    const rotY = rng() * Math.PI * 2;
    const rotZ = (rng() - 0.5) * 0.18;
    bakeGeoTransform(geo, bx, bankY + size * 0.14, bz, rotX, rotY, rotZ);
    if (isShoreWet) {
      shoreWetStoneGeos.push(geo);
      shoreBoulderCoords.push({ x: bx, z: bz, r: size * 1.35 + 0.32 });
    } else {
      shoreDryStoneGeos.push(geo);
    }
    // Grounded contact shadow under EVERY single pond boulder!
    addContactShadow(bx, bz, size * 1.34, size * 1.20, 0.66, rotY);
  });

  // Populate shoreline boulder foam mask on pondGeo vertices so gentle animated foam laps around shore stones!
  for (let i = 0; i < pPos.count; i++) {
    const wx = POND_CENTER.x + pPos.getX(i);
    const wz = POND_CENTER.z + pPos.getZ(i);
    let mask = 0;
    for (let b = 0; b < shoreBoulderCoords.length; b++) {
      const sb = shoreBoulderCoords[b];
      const d = Math.hypot(wx - sb.x, wz - sb.z);
      if (d < sb.r) {
        mask = Math.max(mask, 1.0 - THREE.MathUtils.smoothstep(d, sb.r * 0.35, sb.r));
      }
    }
    pondBoulderMask[i] = mask;
  }
  pondBoulderAttr.needsUpdate = true;

  // 4 flat half-submerged chiseled mossy flagstones at the pond trail water's edge (batched into wetShoreStoneMat!)
  const shoreSteppingAngles = [0.22, 0.36, 0.50, 0.64];
  shoreSteppingAngles.forEach((ang, i) => {
    const rFactor = 0.90 + (i % 2) * 0.12;
    const sx = POND_CENTER.x + Math.cos(ang) * POND_CENTER.rx * rFactor;
    const sz = POND_CENTER.z + Math.sin(ang) * POND_CENTER.rz * rFactor;
    const geo = buildChiseledFlagstoneGeometry(90 + i * 5.1, 0.44, 0.11, 0.35, true);
    bakeGeoTransform(
      geo,
      sx,
      Math.max(terrainHeight(sx, sz) + 0.01, POND_WATER_Y - 0.04),
      sz,
      0,
      ang + 0.4 + i * 0.6,
      0,
    );
    shoreWetStoneGeos.push(geo);
  });

  if (shoreWetStoneGeos.length > 0) {
    const shoreWetMesh = new THREE.Mesh(mergeStaticGeometries(shoreWetStoneGeos), wetShoreStoneMat);
    shoreWetMesh.castShadow = true;
    shoreWetMesh.receiveShadow = true;
    envPropsGroup.add(shoreWetMesh);
  }
  if (shoreDryStoneGeos.length > 0) {
    const shoreDryMesh = new THREE.Mesh(mergeStaticGeometries(shoreDryStoneGeos), riverStoneMat);
    shoreDryMesh.castShadow = true;
    shoreDryMesh.receiveShadow = true;
    envPropsGroup.add(shoreDryMesh);
  }

  // 24 submerged underwater river cobbles merged into 1 single batched mesh inside submergedCobblesGroup!
  const submergedCobbleGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2 + rng() * 0.25;
    const isShallowShelf = i < 16;
    const rf = isShallowShelf ? 0.62 + rng() * 0.32 : 0.28 + rng() * 0.34;
    const tx = POND_CENTER.x + Math.cos(ang) * POND_CENTER.rx * rf;
    const tz = POND_CENTER.z + Math.sin(ang) * POND_CENTER.rz * rf;
    const cs = pondContourScale(tx, tz);
    const cx = POND_CENTER.x + Math.cos(ang) * POND_CENTER.rx * rf * cs;
    const cz = POND_CENTER.z + Math.sin(ang) * POND_CENTER.rz * rf * cs;
    const r = isShallowShelf ? 0.15 + rng() * 0.22 : 0.22 + rng() * 0.24;
    const cobbleGeo = buildRiverBoulderGeometry(200 + i * 3.1, r * 1.18, r * 0.46, r, false, true);
    bakeGeoTransform(cobbleGeo, cx, terrainHeight(cx, cz) + r * 0.22, cz, 0, rng() * Math.PI * 2, 0);
    submergedCobbleGeos.push(cobbleGeo);
  }
  if (submergedCobbleGeos.length > 0) {
    const cobblesMergedMesh = new THREE.Mesh(mergeStaticGeometries(submergedCobbleGeos), wetCobbleMat);
    cobblesMergedMesh.receiveShadow = true;
    submergedCobblesGroup.add(cobblesMergedMesh);
  }

  // Floating painterly lily pads + 3 tiny pink/cream lotus blossoms
  const lilyPads: { obj: THREE.Object3D; baseY: number; phase: number }[] = [];
  const lilyPadMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const lilySpecs: [number, number, number, boolean][] = [
    [-0.58, -0.32, 0.44, true],
    [-0.44, -0.44, 0.34, false],
    [-0.65, -0.18, 0.30, false],
    [0.36, -0.52, 0.42, true],
    [0.50, -0.38, 0.32, false],
    [-0.36, 0.52, 0.46, true],
    [-0.22, 0.62, 0.31, false],
  ];
  lilySpecs.forEach(([fx, fz, rad, hasLotus], idx) => {
    const lx = POND_CENTER.x + fx * POND_CENTER.rx;
    const lz = POND_CENTER.z + fz * POND_CENTER.rz;
    const group = new THREE.Group();
    const pad = new THREE.Mesh(buildLilyPadGeometry(rad), lilyPadMat);
    pad.receiveShadow = true;
    group.add(pad);
    if (hasLotus) {
      const lotus = buildLotusBlossom();
      lotus.position.set(0.03, 0.02, -0.02);
      lotus.scale.setScalar(0.95 + (idx % 2) * 0.18);
      group.add(lotus);
    }
    group.position.set(lx, POND_WATER_Y + 0.012, lz);
    group.rotation.y = idx * 1.45;
    envPropsGroup.add(group);
    lilyPads.push({ obj: group, baseY: POND_WATER_Y + 0.012, phase: idx * 1.15 });
  });

  // Museum-grade painted Bestiary studio turntable plinth with radial slate-to-teal vignette & inner spotlight pool!
  const studioSideMat = new THREE.MeshStandardMaterial({
    color: 0x16252a,
    roughness: 0.78,
    metalness: 0.12,
  });
  const studioTopMat = new THREE.MeshStandardMaterial({
    map: studioFloorTex.map,
    roughnessMap: studioFloorTex.roughnessMap,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.032,
    roughness: 1.0,
    metalness: 0.06,
    envMapIntensity: 0.42,
  });
  const studioDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.42, 0.18, 72),
    [studioSideMat, studioTopMat, studioSideMat],
  );
  studioDisc.position.y = -0.09;
  studioDisc.receiveShadow = true;
  studioStageGroup.add(studioDisc);

  // Subtle etched satin-teal rim ring framing the studio pedestal edge
  const studioRim = new THREE.Mesh(
    new THREE.RingGeometry(3.04, 3.16, 72),
    new THREE.MeshStandardMaterial({
      color: 0x5d8d94,
      emissive: 0x1e383e,
      emissiveIntensity: 0.25,
      roughness: 0.48,
      metalness: 0.32,
    }),
  );
  studioRim.rotation.x = -Math.PI / 2;
  studioRim.position.y = 0.003;
  studioRim.receiveShadow = true;
  studioStageGroup.add(studioRim);

  // 3. Soft, Velvety Wind-Swept Painterly Meadow Grass (12,800 multi-scale tufts + botanical color pools!)
  const tuftCount = 12800;
  const tuftGeo = buildGrassTuftGeometry();
  const grassUniforms = {
    uTime: { value: 0 },
    uBlastOrigin: { value: new THREE.Vector3(0, -10, 0) },
    uBlastDir: { value: new THREE.Vector2(1, 0) },
    uWake: { value: new THREE.Vector3() }, // trail length, seconds since last impulse, element
    uBlastStrength: { value: 0 },
    uBlastRadial: { value: 1 },
    uBlastTint: { value: new THREE.Color(1, 1, 1) },
    uActor0: { value: new THREE.Vector3(0, 0, 7.5) },
    uActor1: { value: new THREE.Vector3(1.5, 0, 7.5) },
    uActor2: { value: new THREE.Vector3(99, 0, 99) },
    uActor3: { value: new THREE.Vector3(99, 0, 99) },
  };

  // Shared wake & wind vertex injection used by grass, 3D wildflowers, and meadow ferns
  const applyFoliageWakeShader = (
    mat: THREE.MeshStandardMaterial,
    cacheKey: string,
    bendMaxY: number,
    options?: { petalTint?: boolean; windScale?: number },
  ) => {
    const windScale = options?.windScale ?? 1.0;
    const petalTint = options?.petalTint ?? false;
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.uniforms.uWake = grassUniforms.uWake;
      shader.uniforms.uBlastOrigin = grassUniforms.uBlastOrigin;
      shader.uniforms.uBlastDir = grassUniforms.uBlastDir;
      shader.uniforms.uBlastStrength = grassUniforms.uBlastStrength;
      shader.uniforms.uBlastRadial = grassUniforms.uBlastRadial;
      shader.uniforms.uBlastTint = grassUniforms.uBlastTint;
      shader.uniforms.uActor0 = grassUniforms.uActor0;
      shader.uniforms.uActor1 = grassUniforms.uActor1;
      shader.uniforms.uActor2 = grassUniforms.uActor2;
      shader.uniforms.uActor3 = grassUniforms.uActor3;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
           uniform float uTime;
           uniform vec3 uBlastOrigin;
           uniform vec2 uBlastDir;
           uniform float uBlastStrength;
           uniform vec3 uWake;
           uniform float uBlastRadial;
           uniform vec3 uActor0;
           uniform vec3 uActor1;
           uniform vec3 uActor2;
           uniform vec3 uActor3;
           varying float vWindSheen;
           varying float vBlastGlow;
           ${petalTint ? "attribute float aPetal; attribute vec3 aBloomColor; varying float vPetal; varying vec3 vBloomColor;" : ""}`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           ${petalTint ? "vPetal = aPetal; vBloomColor = aBloomColor;" : ""}
           vec4 instW = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float bend = smoothstep(0.0, ${bendMaxY.toFixed(3)}, position.y);
           bend = bend * bend;
           float wave = sin(uTime * 1.45 + instW.x * 0.28 + instW.z * 0.22);
           float ripple = sin(uTime * 2.8 + instW.x * 0.82 - instW.z * 0.64) * 0.32;
           float gust = (wave + ripple) * ${(0.125 * windScale).toFixed(4)};
           vWindSheen = smoothstep(-0.2, 1.0, wave) * bend;
           vBlastGlow = 0.0;
           transformed.x += gust * bend;
           transformed.z += gust * 0.55 * bend;
           transformed.y -= abs(gust) * 0.18 * bend;

           vec3 actors[4];
           actors[0] = uActor0;
           actors[1] = uActor1;
           actors[2] = uActor2;
           actors[3] = uActor3;
           for (int i = 0; i < 4; i++) {
             vec2 d = instW.xz - actors[i].xz;
             float l = length(d);
             if (l < 1.38) {
               float p = (1.0 - l / 1.38);
               p = p * p * 0.44 * bend;
               vec2 dir = l > 0.01 ? d / l : vec2(1.0, 0.0);
               transformed.x += dir.x * p;
               transformed.z += dir.y * p;
               transformed.y -= p * 0.42;
             }
           }

           if (uBlastStrength > 0.001) {
             vec2 away = instW.xz - uBlastOrigin.xz;
             float cluster = sin(instW.x * 2.3 + instW.z * 1.9);
             float age = uWake.y;
             float recovery = 1.0 - smoothstep(.045, .61 + .16 * cluster, age);
             bool fire = uWake.z == 1.;
             bool water = uWake.z == 2.;
             bool star = uWake.z == 3.;
             float behind = clamp(-dot(away, uBlastDir), 0., uWake.x);
             vec2 offset = away + behind * uBlastDir;
             float dist = length(offset);
             float width = star ? .85 : water ? 3.3 : 2.1;
             float radius = (1. + .14 * cluster) * mix(width, 4.6, uBlastRadial);
             float falloff = 1. - smoothstep(.04, 1., dist / radius);
             float rippleB = sin(dist * 6. - age * 17. + behind * 2. + cluster);
             float force = falloff * recovery * uBlastStrength * bend;
             vec2 outward = offset / max(.01, dist);
             vec2 dir = mix(uBlastDir, outward, fire ? .78 : .34);
             dir = mix(dir, outward, uBlastRadial);
             float push = force * (.55 + .11 * cluster + (star ? .32 : .09) * rippleB);
             vec2 shift = dir * push;
             if (fire) shift.x += force * .055 * sin(uTime * 35. + instW.z * 7.);
             transformed.xz += vec2(dot(shift, normalize(instanceMatrix[0].xz)),
                                    dot(shift, normalize(instanceMatrix[2].xz)));
             transformed.y -= min(.24, push * (water ? .72 : .46));
             float glint = star ? smoothstep(.92, 1., rippleB) : water ? .35 + .28 * rippleB : 0.;
             vBlastGlow = clamp(force * (.42 + glint), 0., 1.);
           }`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
           uniform vec3 uBlastTint;
           varying float vWindSheen;
           varying float vBlastGlow;
           ${petalTint ? "varying float vPetal; varying vec3 vBloomColor;" : ""}`,
        )
        .replace(
          "#include <normal_fragment_begin>",
          `#include <normal_fragment_begin>
           normal = normalize(vNormal);`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           ${petalTint ? "diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vBloomColor, vPetal);" : ""}
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.13, 1.11, 0.94), vWindSheen * 0.38);
           diffuseColor.rgb = mix(diffuseColor.rgb, uBlastTint * 0.62, vBlastGlow * 0.45);`,
        );
    };
  };

  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.0,
  });
  applyFoliageWakeShader(grassMat, "meadow-wake-v2", 0.36);

  const grassMesh = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
  grassMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let placed = 0;

  // Habitat-based organic meadow density & calmer hero clearing aprons (low-cut clover frames characters & paws cleanly!)
  const WILD_CLEARING_CENTERS: [number, number, number][] = [
    [4.8, -1.4, 3.65], // Voltkit sunny battle glade
    [-3.2, -4.2, 3.55], // Puffowl birch battle glade
    [-6.2, 2.2, 3.45], // Dewshell pond bank clearing
    [8.0, -8.6, 3.55], // Pebblit ridge clearing
    [10.6, -1.8, 3.45], // East meadow clearing
    [CAMPFIRE_POS.x, CAMPFIRE_POS.z, 5.10], // Campfire Glade generous paw-clear apron
    [SHRINE_POS.x, SHRINE_POS.z, 5.25], // Starter Shrine calm clearing
    [ARCH_POS.x, ARCH_POS.z + 1.6, 4.25], // Ruined Archway sanctuary clearing
    [-4.0, 2.8, 2.95], // Pond walkway clearing
    [-5.4, 0.4, 2.95], // Pebble Pond east shore viewing path
    [0.8, 2.6, 2.85], // Central trail hero junction
  ];

  const meadowHabitatDensity = (x: number, z: number): { density: number; clump: number; clearing: number; barePocket: number } => {
    // Higher-contrast organic meadow clumping noise producing lush tall drifts, wildflower lawns & calm clearings
    const n1 = Math.sin(x * 0.23 + 0.7) * Math.cos(z * 0.21 - 0.5);
    const n2 = Math.sin(x * 0.41 - z * 0.36 + 1.35) * 0.55;
    const n3 = Math.cos(x * 0.15 + z * 0.27 + 2.2) * 0.45;
    const rawClump = THREE.MathUtils.clamp(0.5 + (n1 + n2 + n3) * 0.36, 0, 1);
    const clumpBase = THREE.MathUtils.smoothstep(rawClump, 0.28, 0.74);
    const clump = clumpBase * (0.45 + 0.55 * clumpBase);

    // Intentional bare mossy-earth / clover clearings so sharp soil detail & wildflower lawns breathe naturally
    const pocketNoise =
      Math.sin(x * 0.54 + 1.9) * Math.cos(z * 0.58 - 0.8) * 0.62 +
      Math.sin((x - z) * 0.36 + 0.4) * 0.38;
    const barePocket = THREE.MathUtils.smoothstep(pocketNoise, 0.44, 0.78);

    // Preserve natural low-cut breathing room in key hero clearings & battle spaces
    let clearing = 0;
    for (let i = 0; i < WILD_CLEARING_CENTERS.length; i++) {
      const [cx, cz, cr] = WILD_CLEARING_CENTERS[i];
      const d = Math.hypot(x - cx, z - cz);
      if (d < cr * 1.06) {
        clearing = Math.max(clearing, 1.0 - THREE.MathUtils.smoothstep(d, cr * 0.46, cr * 1.06));
      }
    }

    const density = THREE.MathUtils.clamp(
      (clump * (1.0 - clearing * 0.94) + 0.04 * (1.0 - clearing)) * (1.0 - barePocket * 0.90),
      0.012,
      1.0,
    );
    return { density, clump, clearing, barePocket };
  };

  for (let attempt = 0; attempt < tuftCount * 6 && placed < tuftCount; attempt++) {
    const rad = Math.sqrt(rng()) * 23.8;
    const ang = rng() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (terrainPaint.isOnDirtPath(x, z)) continue;
    const pd = pondNormalizedDist(x, z).organic;
    if (pd < 1.04) continue;

    const y = terrainHeight(x, z);
    const dPath = distanceToDirtPath(x, z);

    // Compute tree canopy shade proximity (trunk core + directional sun-cast crown pool!) for lush cool-emerald understory contrast
    let treeShade = 0;
    for (let ti = 0; ti < TREE_SPECS.length; ti++) {
      const tx = TREE_SPECS[ti][0];
      const tz = TREE_SPECS[ti][1];
      const dT = Math.hypot(x - tx, z - tz);
      if (dT < 4.6) {
        treeShade = Math.max(treeShade, 1.0 - dT / 4.6);
      }
      const dCast = Math.hypot(x - (tx + SUN_CAST_DX * 2.15), z - (tz + SUN_CAST_DZ * 2.15));
      if (dCast < 3.6) {
        treeShade = Math.max(treeShade, (1.0 - dCast / 3.6) * 0.78);
      }
    }

    const { density: baseHabitat, clump, clearing, barePocket } = meadowHabitatDensity(x, z);
    const pondClusterBoost = pd < 1.38 ? (1.0 - (pd - 1.04) / 0.34) * 0.55 : 0;
    const treeClusterBoost = treeShade * 0.48;
    const pathSuppress = dPath < 1.55 ? 0.22 + 0.78 * (dPath / 1.55) : 1.0;
    const acceptProb = THREE.MathUtils.clamp(
      (baseHabitat + pondClusterBoost + treeClusterBoost) * pathSuppress,
      0.02,
      0.98,
    );
    if (rng() > acceptProb) continue;

    // Multi-species habitat-driven width & height bands (0.42x..1.38x):
    // shorter calmer turf near trails, campfire, shrine & battle clearings; undulating mid-meadow patches;
    // richer billowing tall drifts along outer meadow edges, pond sedge banks, and hill borders!
    let baseScale: number;
    let widthVar = 0.78 + rng() * 0.54;
    let heightMult: number;
    const outerBorder = THREE.MathUtils.smoothstep(rad, 11.5, 20.5);
    const heightPatch =
      0.5 +
      0.32 * Math.sin(x * 0.34 + 0.9) * Math.cos(z * 0.31 - 0.7) +
      0.18 * Math.cos((x + z) * 0.48 + 1.5);
    if (dPath < 1.95 || clearing > 0.24 || barePocket > 0.45) {
      const edge = Math.min(dPath / 1.95, 1.0 - Math.max(clearing, barePocket * 0.8) * 0.92);
      baseScale = THREE.MathUtils.lerp(0.36 + rng() * 0.14, 0.62 + rng() * 0.22, THREE.MathUtils.clamp(edge, 0, 1));
      heightMult = THREE.MathUtils.lerp(0.34 + rng() * 0.12, 0.62 + rng() * 0.18, THREE.MathUtils.clamp(edge, 0, 1));
      widthVar = 1.14 + rng() * 0.34; // Calm, low-cut meadow turf framing clearings & trails without crowding paws!
    } else if (pd < 1.38) {
      baseScale = 0.82 + rng() * 0.38;
      heightMult = 0.98 + rng() * 0.40; // Billowing sedge blades near pond banks
      widthVar = 0.76 + rng() * 0.34;
    } else {
      const hillBand = THREE.MathUtils.smoothstep(y, 0.22, 1.25);
      const lushZone = THREE.MathUtils.clamp(clump * 0.64 + treeShade * 0.34 + hillBand * 0.24 + outerBorder * 0.32, 0, 1);
      const isTallDrift = (outerBorder > 0.32 || lushZone > 0.58) && rng() < 0.38 * (0.45 + lushZone);
      if (isTallDrift) {
        baseScale = 0.92 + rng() * 0.36;
        heightMult = 1.12 + rng() * 0.36; // Richer tall billowing outer & lush meadow drifts (up to ~1.48x)
        widthVar = 0.76 + rng() * 0.30;
      } else {
        baseScale = 0.46 + heightPatch * 0.34 + rng() * 0.32;
        heightMult = 0.42 + heightPatch * 0.42 + outerBorder * 0.16 + rng() * 0.24;
      }
    }

    dummy.position.set(x, y - 0.028, z);
    dummy.rotation.set(
      (rng() - 0.5) * 0.28,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.28,
    );
    dummy.scale.set(baseScale * widthVar, baseScale * heightMult, baseScale * (0.85 + rng() * 0.35));
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);

    // Rich painterly botanical color pools (deep shaded forest-emerald roots -> warm sunlit olive-gold tips, ZERO mint wash!)
    const broadPatch =
      0.84 +
      0.18 * Math.sin(x * 0.17 + z * 0.14) +
      0.10 * Math.cos(x * 0.11 - z * 0.21);
    const hillSun = THREE.MathUtils.smoothstep(y, 0.18, 1.35);
    const warmPool = 0.96 + 0.14 * Math.sin(x * 0.13 - z * 0.16) + hillSun * 0.24;
    const pondLush = pd < 1.42 ? 1.0 - (pd - 1.04) / 0.38 : 0;
    const jitter = 0.90 + rng() * 0.20;

    let cr = 1.02 * broadPatch * warmPool * jitter;
    let cg = 0.98 * broadPatch * (1.0 + hillSun * 0.05) * jitter;
    let cb = 0.68 * broadPatch * (1.0 - hillSun * 0.14) * jitter;

    // Deep cool-emerald understory shade pools under foreground tree canopies (rich daylight contrast vs golden clearings!)
    if (treeShade > 0.01) {
      const sh = treeShade * 0.78;
      cr *= 1.0 - sh * 0.56;
      cg *= 1.0 - sh * 0.26;
      cb *= 1.0 + sh * 0.18;
    }
    // Deep cool emerald sedge near Pebble Pond banks
    if (pondLush > 0.01) {
      cr *= 1.0 - pondLush * 0.22;
      cg *= 1.0 + pondLush * 0.04;
      cb *= 1.0 + pondLush * 0.14;
    }
    // Earthier warm clover along path & pocket borders
    if (dPath < 1.1 || barePocket > 0.42) {
      const pm = Math.max(dPath < 1.1 ? 1.0 - dPath / 1.1 : 0, barePocket * 0.7);
      cr *= 1.0 + pm * 0.10;
      cg *= 1.0 - pm * 0.04;
    }

    cTmp.setRGB(cr, cg, cb);
    grassMesh.setColorAt(placed, cTmp);
    placed++;
  }
  grassMesh.count = placed;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(grassMesh);

  // 3a2. Distinct Broad-Leaf Clover & Wild-Herb Ground Mat framing clearings, trails, tree roots & mossy pockets!
  const cloverCount = 920;
  const cloverGeo = buildCloverMatGeometry();
  const cloverMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.0,
  });
  applyFoliageWakeShader(cloverMat, "clover-mat-v1", 0.16, { windScale: 0.32 });
  const cloverMesh = new THREE.InstancedMesh(cloverGeo, cloverMat, cloverCount);
  cloverMesh.receiveShadow = true;
  let cloverPlaced = 0;
  for (let i = 0; i < 3600 && cloverPlaced < cloverCount; i++) {
    let x: number;
    let z: number;
    if (i < 520) {
      // Concentrate softly around clearing borders (Campfire, Shrine, Archway, battle glades)
      const cl = WILD_CLEARING_CENTERS[i % WILD_CLEARING_CENTERS.length];
      const a = rng() * Math.PI * 2;
      const d = cl[2] * (0.64 + rng() * 0.56);
      x = cl[0] + Math.cos(a) * d;
      z = cl[1] + Math.sin(a) * d;
    } else if (i < 980) {
      // Cluster around tree root collars
      const tr = TREE_SPECS[i % TREE_SPECS.length];
      const a = rng() * Math.PI * 2;
      const d = 0.95 + rng() * 2.5;
      x = tr[0] + Math.cos(a) * d;
      z = tr[1] + Math.sin(a) * d;
    } else {
      const rad = 2.0 + Math.sqrt(rng()) * 19.6;
      const ang = rng() * Math.PI * 2;
      x = Math.cos(ang) * rad;
      z = Math.sin(ang) * rad;
    }
    if (pondNormalizedDist(x, z).organic < 1.05) continue;
    const dPath = distanceToDirtPath(x, z);
    // Allow clover mats right up to trail verges (outside bare center) & inside quiet mossy pockets!
    if (terrainPaint.isOnDirtPath(x, z) && dPath <= 0.0) {
      // Keep dirt center clean, only allow sparse edge tufts near outer clearing margins
      const nearCamp = Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z) < 2.35;
      const nearShrine = Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z) < 2.65;
      if (nearCamp || nearShrine || rng() > 0.16) continue;
    }
    const { clearing, barePocket } = meadowHabitatDensity(x, z);
    const keepBias = dPath < 1.8 || clearing > 0.18 || barePocket > 0.32 ? 0.85 : 0.34;
    if (rng() > keepBias) continue;

    const y = terrainHeight(x, z);
    dummy.position.set(x, y - 0.015, z);
    dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
    const sc = 0.78 + rng() * 0.68;
    dummy.scale.set(sc * (0.92 + rng() * 0.28), sc * (0.76 + rng() * 0.34), sc * (0.92 + rng() * 0.28));
    dummy.updateMatrix();
    cloverMesh.setMatrixAt(cloverPlaced, dummy.matrix);
    const tintJ = 0.86 + rng() * 0.26;
    cTmp.setRGB(tintJ * 0.96, tintJ * 1.04, tintJ * 0.84);
    cloverMesh.setColorAt(cloverPlaced, cTmp);
    cloverPlaced++;
  }
  cloverMesh.count = cloverPlaced;
  cloverMesh.instanceMatrix.needsUpdate = true;
  if (cloverMesh.instanceColor) cloverMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(cloverMesh);

  // 3b. Swaying Shoreline Reeds & Cattails (InstancedMesh animated softly in the breeze!)
  const reedGeo = buildReedClusterGeometry();
  const reedMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  applyFoliageWakeShader(reedMat, "shore-reed-v1", 1.15, { windScale: 1.35 });
  const reedAngles = [
    -2.85, -2.50, -2.15, -1.86, -1.58, -1.25, -0.92, -0.58, -0.28,
    0.96, 1.24, 1.54, 1.84, 2.18, 2.48, 2.78, 3.04,
    -2.02, -0.74, 1.38, 2.02, 2.64,
  ];
  const reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, reedAngles.length);
  reedMesh.castShadow = true;
  reedMesh.receiveShadow = true;
  reedAngles.forEach((ang, idx) => {
    const rf = idx >= 17 ? 1.06 : 0.94 + (idx % 3) * 0.045;
    const tx = POND_CENTER.x + Math.cos(ang) * POND_CENTER.rx * rf;
    const tz = POND_CENTER.z + Math.sin(ang) * POND_CENTER.rz * rf;
    const cs = pondContourScale(tx, tz);
    const rx = POND_CENTER.x + Math.cos(ang) * POND_CENTER.rx * rf * cs;
    const rz = POND_CENTER.z + Math.sin(ang) * POND_CENTER.rz * rf * cs;
    dummy.position.set(rx, Math.min(terrainHeight(rx, rz) - 0.04, POND_WATER_Y - 0.04), rz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const sc = 0.78 + rng() * 0.44;
    dummy.scale.set(sc, sc * (0.88 + rng() * 0.3), sc);
    dummy.updateMatrix();
    reedMesh.setMatrixAt(idx, dummy.matrix);
  });
  reedMesh.instanceMatrix.needsUpdate = true;
  envPropsGroup.add(reedMesh);

  // 3c. Real 3D Multi-Petal Wildflower Sprigs (buttercups, lavender bells, white daisies, rose blooms)
  const flowerCount = 340;
  const flowerGeo = buildWildflowerSprigGeometry();
  const bloomColors = new Float32Array(flowerCount * 3);
  const flowerPalette = [
    0xffe169, // Buttercup gold
    0xc8a8ff, // Lavender bell
    0xfff8e6, // Meadow daisy cream
    0xf8b2cc, // Wild rose pink
    0x98dcff, // Forget-me-not sky blue
  ];
  const flowerMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  applyFoliageWakeShader(flowerMat, "wildflower-wake-v1", 0.38, {
    petalTint: true,
    windScale: 1.05,
  });

  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  flowerMesh.receiveShadow = true;
  let fPlaced = 0;
  for (let i = 0; i < 1400 && fPlaced < flowerCount; i++) {
    const rad = 2.6 + Math.sqrt(rng()) * 18.8;
    const ang = rng() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (terrainPaint.isOnDirtPath(x, z) || pondNormalizedDist(x, z).organic < 1.08) continue;
    const { clump, clearing } = meadowHabitatDensity(x, z);
    // Concentrate wildflowers organically inside lush meadow clusters, keeping clearings uncluttered
    if (clearing > 0.35 || rng() > 0.18 + clump * 0.82) continue;

    // Cluster flowers organically in natural meadow drifts (same palette within a drift!)
    const driftIdx = Math.abs(Math.floor(Math.sin(x * 0.25 + z * 0.21) * 5 + Math.cos(x * 0.19 - z * 0.27) * 5)) % flowerPalette.length;
    const hex = rng() < 0.76 ? flowerPalette[driftIdx] : flowerPalette[Math.floor(rng() * flowerPalette.length)];
    cTmp.setHex(hex);
    bloomColors[fPlaced * 3] = cTmp.r;
    bloomColors[fPlaced * 3 + 1] = cTmp.g;
    bloomColors[fPlaced * 3 + 2] = cTmp.b;

    dummy.position.set(x, terrainHeight(x, z) - 0.015, z);
    dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
    const sc = 0.78 + rng() * 0.68;
    dummy.scale.set(sc, sc * (0.88 + rng() * 0.34), sc);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(fPlaced, dummy.matrix);
    fPlaced++;
  }
  flowerGeo.setAttribute("aBloomColor", new THREE.InstancedBufferAttribute(bloomColors, 3));
  flowerMesh.count = fPlaced;
  flowerMesh.instanceMatrix.needsUpdate = true;
  envPropsGroup.add(flowerMesh);

  // 3d. 3D Meadow Ferns (lush undergrowth near trees, pond banks & shady edges)
  const fernCount = 220;
  const fernGeo = buildMeadowFernGeometry();
  const fernMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  applyFoliageWakeShader(fernMat, "fern-wake-v1", 0.30, { windScale: 0.78 });
  const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  fernMesh.receiveShadow = true;
  let fernPlaced = 0;
  for (let i = 0; i < 650 && fernPlaced < fernCount; i++) {
    let x: number;
    let z: number;
    if (i < 340) {
      // Cluster near trees & shaded meadow edges
      const tree = TREE_SPECS[i % TREE_SPECS.length];
      const a = rng() * Math.PI * 2;
      const d = 1.45 + rng() * 3.1;
      x = tree[0] + Math.cos(a) * d;
      z = tree[1] + Math.sin(a) * d;
    } else {
      // Cluster near Pebble Pond banks & outer glade edges
      const a = rng() * Math.PI * 2;
      const r = i % 2 === 0 ? 1.12 + rng() * 0.35 : 0;
      if (r > 0) {
        x = POND_CENTER.x + Math.cos(a) * POND_CENTER.rx * r;
        z = POND_CENTER.z + Math.sin(a) * POND_CENTER.rz * r;
      } else {
        const rr = 12.0 + rng() * 8.5;
        x = Math.cos(a) * rr;
        z = Math.sin(a) * rr;
      }
    }
    if (terrainPaint.isOnDirtPath(x, z) || pondNormalizedDist(x, z).organic < 1.07) continue;
    if (meadowHabitatDensity(x, z).clearing > 0.26) continue;
    dummy.position.set(x, terrainHeight(x, z) - 0.02, z);
    dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16);
    const sc = 0.75 + rng() * 0.65;
    dummy.scale.set(sc, sc * (0.85 + rng() * 0.32), sc);
    dummy.updateMatrix();
    fernMesh.setMatrixAt(fernPlaced, dummy.matrix);
    cTmp.setRGB(0.86 + rng() * 0.22, 0.94 + rng() * 0.18, 0.82 + rng() * 0.2);
    fernMesh.setColorAt(fernPlaced, cTmp);
    fernPlaced++;
  }
  fernMesh.count = fernPlaced;
  fernMesh.instanceMatrix.needsUpdate = true;
  if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(fernMesh);

  // 3e. Restrained Golden Meadow Seed Plumes (260 tufts biased toward outer meadow borders, pond reeds & hill edges,
  // keeping Campfire Glade & central battle arenas visually calm so creatures & ground detail shine!)
  const plumeCount = 260;
  const plumeGeo = buildSeedPlumeGeometry();
  const plumeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  applyFoliageWakeShader(plumeMat, "seed-plume-v1", 0.72, { windScale: 1.45 });
  const plumeMesh = new THREE.InstancedMesh(plumeGeo, plumeMat, plumeCount);
  plumeMesh.receiveShadow = true;
  let plumePlaced = 0;
  for (let i = 0; i < 2400 && plumePlaced < plumeCount; i++) {
    const isPondRim = i % 5 === 0;
    let x: number;
    let z: number;
    if (isPondRim) {
      const a = rng() * Math.PI * 2;
      const rf = 1.14 + rng() * 0.34;
      x = POND_CENTER.x + Math.cos(a) * POND_CENTER.rx * rf;
      z = POND_CENTER.z + Math.sin(a) * POND_CENTER.rz * rf;
    } else {
      // Bias strongly toward outer meadow borders & gentle hill rims (r = 9.5..22.5m)
      const rad = 9.2 + Math.pow(rng(), 0.72) * 13.4;
      const ang = rng() * Math.PI * 2;
      x = Math.cos(ang) * rad;
      z = Math.sin(ang) * rad;
    }
    const pd = pondNormalizedDist(x, z).organic;
    if (terrainPaint.isOnDirtPath(x, z) || pd < 1.12) continue;
    // Keep plumes cleanly out of Campfire Glade & central battle clearings!
    const dCamp = Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z);
    const dBattleCenter = Math.hypot(x - 1.0, z + 1.5);
    if (dCamp < 6.5 || (dBattleCenter < 7.8 && !isPondRim)) continue;
    const { clump, clearing, barePocket } = meadowHabitatDensity(x, z);
    if (clearing > 0.14 || barePocket > 0.32 || rng() > 0.16 + clump * 0.80) continue;

    dummy.position.set(x, terrainHeight(x, z) - 0.02, z);
    dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
    const sc = 0.76 + rng() * 0.54;
    dummy.scale.set(sc, sc * (0.86 + rng() * 0.34), sc);
    dummy.updateMatrix();
    plumeMesh.setMatrixAt(plumePlaced, dummy.matrix);
    cTmp.setRGB(0.86 + rng() * 0.16, 0.86 + rng() * 0.14, 0.74 + rng() * 0.14);
    plumeMesh.setColorAt(plumePlaced, cTmp);
    plumePlaced++;
  }
  plumeMesh.count = plumePlaced;
  plumeMesh.instanceMatrix.needsUpdate = true;
  if (plumeMesh.instanceColor) plumeMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(plumeMesh);

  // 3f. Broad Leafy Dark-Emerald Understory Fern/Shrub Bushes clustered around trees, cliffs, pond & woodland-edge hedgerows!
  const shrubMaxCount = 460;
  const shrubGeo = buildUnderstoryShrubGeometry();
  const shrubMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  applyFoliageWakeShader(shrubMat, "understory-shrub-v1", 0.52, { windScale: 0.38 });
  const shrubMesh = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubMaxCount);
  shrubMesh.castShadow = true;
  shrubMesh.receiveShadow = true;
  let shrubPlaced = 0;

  const pushShrub = (x: number, z: number, sc: number, useFoothill = false, withShadow = false) => {
    if (shrubPlaced >= shrubMaxCount) return;
    if (!useFoothill && (terrainPaint.isOnDirtPath(x, z) || pondNormalizedDist(x, z).organic < 1.04)) return;
    const y = useFoothill ? evalVisibleSurfaceY(x, z) : terrainHeight(x, z);
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
    dummy.scale.set(sc * (0.9 + rng() * 0.26), sc * (0.85 + rng() * 0.34), sc * (0.9 + rng() * 0.26));
    dummy.updateMatrix();
    shrubMesh.setMatrixAt(shrubPlaced, dummy.matrix);
    const shadeTone = 0.80 + rng() * 0.30;
    cTmp.setRGB(shadeTone * 0.92, shadeTone * 1.04, shadeTone * 0.86);
    shrubMesh.setColorAt(shrubPlaced, cTmp);
    shrubPlaced++;
    if (withShadow) {
      addContactShadow(x, z, sc * 0.68, sc * 0.64, 0.56, rng() * Math.PI, useFoothill);
    }
  };

  // Cluster understory shrubs naturally around foreground tree trunks
  for (const [tx, tz] of TREE_SPECS) {
    const count = 3 + Math.floor(rng() * 2);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + rng() * 0.85;
      const d = 1.05 + rng() * 1.65;
      pushShrub(tx + Math.cos(a) * d, tz + Math.sin(a) * d, 0.82 + rng() * 0.58, false, k === 0);
    }
  }
  // Cluster lush emerald shrubs around Pebble Pond banks (avoiding trail entry)
  const pondShrubAngles = [-2.8, -2.35, -1.9, -1.45, -1.0, -0.55, 1.05, 1.55, 2.05, 2.55, 2.95, -1.68, 1.82];
  for (const ang of pondShrubAngles) {
    const rf = 1.12 + rng() * 0.20;
    const sx = POND_CENTER.x + Math.cos(ang) * POND_CENTER.rx * rf;
    const sz = POND_CENTER.z + Math.sin(ang) * POND_CENTER.rz * rf;
    pushShrub(sx, sz, 0.78 + rng() * 0.48, false, true);
  }
  // Cluster shrubs around Ruined Archway pillars
  pushShrub(ARCH_POS.x - 2.4, ARCH_POS.z + 0.8, 1.05, false, true);
  pushShrub(ARCH_POS.x + 2.5, ARCH_POS.z + 0.6, 0.98, false, true);
  pushShrub(ARCH_POS.x - 2.1, ARCH_POS.z - 0.9, 0.88, false, false);
  pushShrub(ARCH_POS.x + 2.2, ARCH_POS.z - 1.0, 0.92, false, false);

  shrubMesh.count = shrubPlaced;
  shrubMesh.instanceMatrix.needsUpdate = true;
  if (shrubMesh.instanceColor) shrubMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(shrubMesh);

  // 4. Ambient warm meadow fireflies drifting softly (44 GPU-billboarded instances -> 1 draw call!)
  const fireflyCount = 44;
  const fireflyGeo = new THREE.PlaneGeometry(1, 1);
  const fireflyBasePos = new Float32Array(fireflyCount * 3);
  const fireflyParams = new Float32Array(fireflyCount * 3); // phase, speed, size
  const fireflyColors = new Float32Array(fireflyCount * 3);
  const ffColor = new THREE.Color();
  for (let i = 0; i < fireflyCount; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = 2.0 + rng() * 19.0;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    const by = terrainHeight(bx, bz) + 0.7 + rng() * 2.1;
    const s = 0.10 + rng() * 0.085;
    const phase = rng() * Math.PI * 2;
    const speed = 0.6 + rng() * 0.8;
    fireflyBasePos[i * 3] = bx;
    fireflyBasePos[i * 3 + 1] = by;
    fireflyBasePos[i * 3 + 2] = bz;
    fireflyParams[i * 3] = phase;
    fireflyParams[i * 3 + 1] = speed;
    fireflyParams[i * 3 + 2] = s;
    ffColor.setHex(i % 4 === 0 ? 0xa4f4ff : 0xffe484);
    fireflyColors[i * 3] = ffColor.r;
    fireflyColors[i * 3 + 1] = ffColor.g;
    fireflyColors[i * 3 + 2] = ffColor.b;
  }
  fireflyGeo.setAttribute("aBasePos", new THREE.InstancedBufferAttribute(fireflyBasePos, 3));
  fireflyGeo.setAttribute("aParams", new THREE.InstancedBufferAttribute(fireflyParams, 3));
  fireflyGeo.setAttribute("aColor", new THREE.InstancedBufferAttribute(fireflyColors, 3));

  const fireflyUniforms = {
    uTime: { value: 0 },
    uDimming: { value: 1.0 },
    uMap: { value: glowTex },
  };
  const fireflyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: fireflyUniforms,
    vertexShader: `
      attribute vec3 aBasePos;
      attribute vec3 aParams;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uDimming;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vOpacity;
      void main() {
        vUv = uv;
        vColor = aColor;
        float phase = aParams.x;
        float spd = aParams.y;
        float sz = aParams.z;
        vec3 wp = aBasePos + vec3(
          sin(uTime * spd + phase) * 0.85,
          sin(uTime * (spd * 1.3) + phase) * 0.36,
          cos(uTime * (spd * 0.9) + phase) * 0.85
        );
        vOpacity = (0.21 + 0.19 * sin(uTime * 2.4 + phase)) * uDimming;
        vec4 mvCenter = viewMatrix * modelMatrix * vec4(wp, 1.0);
        mvCenter.xy += position.xy * sz;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vOpacity;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        gl_FragColor = vec4(vColor * tex.rgb, tex.a * vOpacity);
      }
    `,
  });
  const fireflyMesh = new THREE.InstancedMesh(fireflyGeo, fireflyMat, fireflyCount);
  fireflyMesh.frustumCulled = false;
  // Identity instance matrices (world positions are driven directly by aBasePos + uTime on GPU)
  dummy.position.set(0, 0, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  for (let i = 0; i < fireflyCount; i++) {
    fireflyMesh.setMatrixAt(i, dummy.matrix);
  }
  fireflyMesh.instanceMatrix.needsUpdate = true;
  envPropsGroup.add(fireflyMesh);

  // 5. Three Seamlessly Stitched, Hand-Painted Atmospheric Horizon Bands + Continuous Woodland Canopy Ridges!
  const horizonUniforms = {
    uTime: { value: 0 },
    uHazeColor: { value: new THREE.Color("#7b6d85") },
    uSunRimColor: { value: new THREE.Color("#ffb570") },
    uSunDir: { value: new THREE.Vector3(-17, 13.5, 12).normalize() },
  };

  // Hand-painted Studio Ghibli / BOTW vista shader (Wave H):
  // - Dual-scale rotated UV texture blend for ZERO tiled hill repetition
  // - Crisp exposed dark-slate ridge seams & irregular domain-warped woodland boundary curves
  // - Stronger Layer 1 -> Layer 2 -> Layer 3 cool aerial-perspective valley mist separation!
  const applyHorizonBandShader = (
    mat: THREE.MeshStandardMaterial,
    cacheKey: string,
    hazeStrength: number,
    rimStrength: number,
    crestMinY: number,
    crestMaxY: number,
    bandDetail = 1.0,
    layerMistBand = 0.0,
  ) => {
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = horizonUniforms.uTime;
      shader.uniforms.uHazeColor = horizonUniforms.uHazeColor;
      shader.uniforms.uSunRimColor = horizonUniforms.uSunRimColor;
      shader.uniforms.uSunDir = horizonUniforms.uSunDir;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
           varying vec3 vHorizWorldPos;
           varying vec3 vHorizWorldNorm;`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             mat4 horizWorldM = modelMatrix * instanceMatrix;
           #else
             mat4 horizWorldM = modelMatrix;
           #endif
           vHorizWorldPos = (horizWorldM * vec4(transformed, 1.0)).xyz;
           vHorizWorldNorm = normalize(mat3(horizWorldM) * objectNormal);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
           uniform float uTime;
           uniform vec3 uHazeColor;
           uniform vec3 uSunRimColor;
           uniform vec3 uSunDir;
           varying vec3 vHorizWorldPos;
           varying vec3 vHorizWorldNorm;

           float horizFbm(vec2 p) {
             float v = 0.0;
             v += 0.50 * (0.5 + 0.5 * sin(p.x * 1.15 + sin(p.y * 0.92 + 0.5)));
             v += 0.30 * (0.5 + 0.5 * cos(p.y * 2.18 - sin(p.x * 1.84 - 1.1)));
             v += 0.20 * (0.5 + 0.5 * sin((p.x + p.y) * 3.85 + cos(p.x * 2.7 - p.y * 3.1)));
             return v;
           }`,
        )
        .replace(
          "#include <map_fragment>",
          `#ifdef USE_MAP
             // Dual-scale rotated UV blend eliminates ALL periodic hillside texture repetition!
             mat2 hRot = mat2(0.848, -0.530, 0.530, 0.848);
             vec2 hUvA = vMapUv;
             vec2 hUvB = (hRot * vMapUv) * 0.43 + vec2(0.37, 0.61);
             vec4 hTexA = texture2D( map, hUvA );
             vec4 hTexB = texture2D( map, hUvB );
             float hBlend = smoothstep(0.24, 0.76, 0.5 + 0.5 * sin(vHorizWorldPos.x * 0.052 + cos(vHorizWorldPos.z * 0.046)));
             diffuseColor *= mix(hTexA, hTexB, 0.34 + hBlend * 0.36);
           #endif`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           {
             vec3 wp = vHorizWorldPos;
             vec3 wn = normalize(vHorizWorldNorm);
             float fMacro = horizFbm(wp.xz * 0.036);
             float fWarp = horizFbm(wp.xz * 0.068 + vec2(-2.9, 4.1));
             float fMid = horizFbm(wp.xz * 0.13 + vec2(4.2, -3.1) + fWarp * 1.6);
             float fFine = horizFbm(wp.xz * 0.34 - vec2(1.7, 5.4));
             float steep = smoothstep(0.16, 0.54, 1.0 - clamp(wn.y, 0.0, 1.0));
             float sunFace = smoothstep(-0.20, 0.85, dot(wn, normalize(uSunDir)));

             // 1. Irregular domain-warped woodland boundary separating sunlit heather clearings from forested belts!
             float woodMask = smoothstep(0.42, 0.62, fMacro * 0.58 + fWarp * 0.42 + (wp.y * 0.03 - 0.14));
             vec3 meadowCol = diffuseColor.rgb * vec3(1.26, 1.24, 0.88) + vec3(0.035, 0.045, 0.01);
             vec3 woodCol = diffuseColor.rgb * vec3(0.58, 0.74, 0.68);
             float clearWeight = (1.0 - woodMask) * (1.0 - steep * 0.82) * 0.46 * ${bandDetail.toFixed(2)};
             float forestWeight = woodMask * (1.0 - steep * 0.48) * 0.52 * ${bandDetail.toFixed(2)};
             diffuseColor.rgb = mix(diffuseColor.rgb, meadowCol, clearWeight);
             diffuseColor.rgb = mix(diffuseColor.rgb, woodCol, forestWeight);

             // 2. Crisp exposed dark-slate ridge seams, stratified rock ledges & sun-facing granite crags on steep flanks
             float strata = 0.5 + 0.5 * sin(wp.y * 1.85 + fMid * 4.6 + fFine * 2.4);
             float seam = 1.0 - smoothstep(0.0, 0.20, abs(sin(wp.y * 1.25 + fWarp * 4.0)));
             vec3 cragShadow = diffuseColor.rgb * vec3(0.46, 0.53, 0.68);
             vec3 cragLit = mix(diffuseColor.rgb * vec3(1.12, 1.06, 0.96), uSunRimColor * 0.85, sunFace * 0.26);
             vec3 rockShade = mix(cragShadow, cragLit, clamp(strata * 0.58 + sunFace * 0.42, 0.0, 1.0));
             rockShade *= (1.0 - seam * 0.32);
             diffuseColor.rgb = mix(diffuseColor.rgb, rockShade, clamp(steep * 0.84 + seam * steep * 0.24, 0.0, 0.94));

             // 3. Painterly brush-stroke & gentle drifting cloud-shadow mottling across distant ridges
             float brush = 0.90 + 0.20 * (fMid * 0.55 + fFine * 0.45);
             float cloudShadow = horizFbm(wp.xz * 0.026 + vec2(uTime * 0.012, uTime * 0.006));
             float cloudDim = mix(0.82, 1.08, smoothstep(0.32, 0.76, cloudShadow));
             diffuseColor.rgb *= brush * cloudDim;

             // 4. Crisp sunlit ridge-rim highlights (sunRim) along high alpine crests & sun-facing peaks
             float crest = smoothstep(${crestMinY.toFixed(2)}, ${crestMaxY.toFixed(2)}, wp.y);
             vec3 viewDirH = normalize(cameraPosition - wp);
             float ridgeEdge = pow(1.0 - max(dot(wn, viewDirH), 0.0), 2.2);
             float sunRim = crest * (0.28 + 0.72 * sunFace) * (0.75 + 0.55 * ridgeEdge);
             diffuseColor.rgb = mix(diffuseColor.rgb, uSunRimColor, clamp(sunRim * ${rimStrength.toFixed(3)}, 0.0, 0.78));

             // 5. Crisp multi-layer aerial perspective & cool inter-layer valley mist separating Layers 1 -> 2 -> 3!
             float baseMist = 1.0 - smoothstep(${(crestMinY - 2.2).toFixed(2)}, ${(crestMaxY * 0.90).toFixed(2)}, wp.y);
             float distFade = smoothstep(26.0, 128.0, length(wp.xz));
             vec3 coolMistCol = mix(uHazeColor, uHazeColor * vec3(0.84, 0.96, 1.18) + vec3(0.035, 0.055, 0.095), 0.44);
             float mistBandAmt = clamp(baseMist * ${layerMistBand.toFixed(3)}, 0.0, 0.74);
             diffuseColor.rgb = mix(diffuseColor.rgb, coolMistCol, mistBandAmt);
             float hazeAmt = clamp(${hazeStrength.toFixed(3)} + baseMist * ${(hazeStrength * 0.52).toFixed(3)} + distFade * 0.16, 0.0, 0.86);
             diffuseColor.rgb = mix(diffuseColor.rgb, uHazeColor, hazeAmt);
           }`,
        );
    };
  };

  // Layer 1 (r = 23.5..68m): Hand-painted textured rolling sunlit/dusk wooded foothills (ZERO tiling repetition!)
  const foothillOpts: MountainBandOpts = {
    innerR: 23.5,
    peakR: 45.0,
    outerR: 68.0,
    radialSegs: 160,
    baseY: 1.75,
    minPeakH: 2.6,
    maxPeakH: 6.8,
    seed: 1.4,
    northernMassif: false,
    vistaDip: 0.34,
    cragAmp: 0.78,
    stitchToTerrain: true,
    uvTileU: 16,
    uvTileV: 2.5,
    lowColor: new THREE.Color("#547240"),
    midColor: new THREE.Color("#5e7c50"),
    peakColor: new THREE.Color("#7e9a66"),
  };
  const foothillGeo = buildMountainRingGeometry(foothillOpts);
  const foothillMat = new THREE.MeshStandardMaterial({
    map: hillsideTex.map,
    bumpMap: hillsideTex.bumpMap,
    bumpScale: 0.30,
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  applyHorizonBandShader(foothillMat, "horizon-band-1-v5", 0.06, 0.20, 3.8, 8.2, 1.0, 0.06);
  const foothillMesh = new THREE.Mesh(foothillGeo, foothillMat);
  foothillMesh.receiveShadow = true;
  envPropsGroup.add(foothillMesh);

  // Exact true rendered ground height across BOTH meadow & seamless Layer-1 foothills
  evalVisibleSurfaceY = (x: number, z: number): number => {
    const rad = Math.hypot(x, z);
    const tY = terrainHeight(x, z);
    if (rad <= foothillOpts.innerR + 0.2) return tY;
    const ang = Math.atan2(z, x);
    const fY = evalMountainBandY(foothillOpts, ang, rad);
    if (Math.abs(x) <= 28.4 && Math.abs(z) <= 28.4) {
      const cornerTuck = rad > 28.0 ? (rad - 28.0) * 0.18 : 0.0;
      return Math.max(tY - cornerTuck, fY);
    }
    return fY;
  };

  // Layer 2 (r = 54..102m): Broad multi-shouldered alpine ridges separated by cool aerial-perspective valley mist
  const midRidgeOpts: MountainBandOpts = {
    innerR: 54.0,
    peakR: 76.0,
    outerR: 102.0,
    radialSegs: 200,
    baseY: 1.4,
    minPeakH: 6.4,
    maxPeakH: 14.4,
    seed: 3.1,
    northernMassif: false,
    vistaDip: 0.32,
    cragAmp: 1.38,
    alpineSharpness: 0.34,
    uvTileU: 20,
    uvTileV: 3.5,
    lowColor: new THREE.Color("#3e5e68"),
    midColor: new THREE.Color("#567886"),
    peakColor: new THREE.Color("#8da8b4"),
  };
  const midRidgeGeo = buildMountainRingGeometry(midRidgeOpts);
  const midRidgeMat = new THREE.MeshStandardMaterial({
    map: hillsideTex.map,
    bumpMap: hillsideTex.bumpMap,
    bumpScale: 0.24,
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  applyHorizonBandShader(midRidgeMat, "horizon-band-2-v5", 0.34, 0.36, 7.6, 15.6, 0.88, 0.34);
  const midRidgeMesh = new THREE.Mesh(midRidgeGeo, midRidgeMat);
  midRidgeMesh.receiveShadow = false;
  envPropsGroup.add(midRidgeMesh);

  // Layer 3 (r = 86..146m): Grand multi-shouldered alpine massifs with sweeping saddles & terraced crag faces!
  const farMountainOpts: MountainBandOpts = {
    innerR: 86.0,
    peakR: 115.0,
    outerR: 146.0,
    radialSegs: 200,
    baseY: -0.4,
    minPeakH: 11.4,
    maxPeakH: 23.2,
    seed: 4.9,
    northernMassif: true,
    vistaDip: 0.0,
    cragAmp: 2.05,
    alpineSharpness: 0.78,
    lowColor: new THREE.Color("#384c6c"),
    midColor: new THREE.Color("#5d7498"),
    peakColor: new THREE.Color("#d0cee0"),
  };
  const farMountainGeo = buildMountainRingGeometry(farMountainOpts);
  const farMountainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.10,
  });
  applyHorizonBandShader(farMountainMat, "horizon-band-3-v5", 0.54, 0.56, 12.8, 27.5, 0.68, 0.50);
  const farMountainMesh = new THREE.Mesh(farMountainGeo, farMountainMat);
  envPropsGroup.add(farMountainMesh);

  // Varied Non-Repeating Distant Woodland Ridges (splits smoothly between rolling broadleaf & mixed soft-crowned conifer silhouettes!)
  const canopyMassCount = 136;
  const canopyBroadleafCount = 136;
  const canopyMassGeo = buildWoodlandCanopyMassGeometry("mixed");
  const canopyBroadleafGeo = buildWoodlandCanopyMassGeometry("broadleaf");
  const canopyMassMat = new THREE.MeshStandardMaterial({
    map: foliageTex.map,
    bumpMap: foliageTex.bumpMap,
    bumpScale: 0.24,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  applyHorizonBandShader(canopyMassMat, "woodland-canopy-mass-v3", 0.14, 0.26, 4.2, 14.5, 0.72, 0.12);
  const canopyMassMesh = new THREE.InstancedMesh(canopyMassGeo, canopyMassMat, canopyMassCount);
  const canopyBroadleafMesh = new THREE.InstancedMesh(canopyBroadleafGeo, canopyMassMat, canopyBroadleafCount);
  const canopyDark = new THREE.Color(0x526e58);
  const canopyMid = new THREE.Color(0x7e9a70);
  const canopyWarm = new THREE.Color(0xa6bc84);
  const canopyOliveSlate = new THREE.Color(0x698856);
  const canopyMossSage = new THREE.Color(0x587d5c);
  const canopyMeadowOlive = new THREE.Color(0x8ea668);
  let canopyPlaced = 0;
  let canopyBroadleafPlaced = 0;

  const pushCanopyCluster = (preferBroadleaf: boolean, color: THREE.Color) => {
    const useBroadleaf =
      (preferBroadleaf && canopyBroadleafPlaced < canopyBroadleafCount) ||
      canopyPlaced >= canopyMassCount;
    if (useBroadleaf && canopyBroadleafPlaced < canopyBroadleafCount) {
      canopyBroadleafMesh.setMatrixAt(canopyBroadleafPlaced, dummy.matrix);
      canopyBroadleafMesh.setColorAt(canopyBroadleafPlaced, color);
      canopyBroadleafPlaced++;
    } else if (canopyPlaced < canopyMassCount) {
      canopyMassMesh.setMatrixAt(canopyPlaced, dummy.matrix);
      canopyMassMesh.setColorAt(canopyPlaced, color);
      canopyPlaced++;
    }
  };

  // Band 0: Stepped rolling woodland edge canopy skirts behind Shrine (south/SW) & Pebble Pond (west) (r = 29..42m)
  for (let i = 0; i < 64; i++) {
    const baseAng = (i / 64) * Math.PI * 2;
    const ang = baseAng + (rng() - 0.5) * 0.08;
    const dNorth = Math.abs(Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5)));
    if (dNorth < 0.34) continue; // Keep northern alpine vista wide open
    const isSouthOrWest = (ang > 0.65 && ang < 3.65) || ang < -2.45;
    if (!isSouthOrWest && i % 2 === 1) continue;
    const rad = (isSouthOrWest ? 29.5 : 34.0) + rng() * 11.5;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    const surfaceY = evalVisibleSurfaceY(tx, tz);
    const westPondSector = THREE.MathUtils.smoothstep(-Math.cos(ang), 0.15, 0.85);

    dummy.position.set(tx, surfaceY - 0.82 - westPondSector * 0.18, tz);
    // Full non-repeating 360° yaw variation + non-uniform organic height/width scaling!
    dummy.rotation.set((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08);
    const sx = (1.02 + rng() * 0.72) * (1.0 + westPondSector * (0.14 + rng() * 0.28));
    const sy = (0.68 + rng() * 0.48) * (1.0 - westPondSector * (0.16 + (i % 3 === 0 ? -0.14 : 0.12)));
    const sz = (0.90 + rng() * 0.58) * (1.0 + westPondSector * (0.08 + rng() * 0.20));
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    cTmp.copy(canopyDark).lerp(rng() < 0.52 ? canopyMid : canopyWarm, 0.38 + rng() * 0.62);
    if (westPondSector > 0.05) {
      const westCol = i % 3 === 0 ? canopyOliveSlate : i % 3 === 1 ? canopyMossSage : canopyMeadowOlive;
      cTmp.lerp(westCol, westPondSector * (0.34 + rng() * 0.38));
    }
    pushCanopyCluster(rng() < (westPondSector > 0.35 ? 0.36 : 0.56), cTmp);

    // Elongated directional hillside shade pool under each stepped woodland-edge canopy cluster
    addDirectionalTreeShadow(tx, tz, sx * 2.2, sx * 3.0, sz * 1.9, 0.54, 0.46, true);
  }

  // Band A: Outer Layer-1 rolling wooded treeline ridges (r = 44..62m)
  for (let i = 0; i < 92 && (canopyPlaced < canopyMassCount || canopyBroadleafPlaced < canopyBroadleafCount); i++) {
    const baseAng = (i / 92) * Math.PI * 2;
    const ang = baseAng + Math.sin(baseAng * 6.0 + 0.8) * 0.07 + (rng() - 0.5) * 0.05;
    const dNorth = Math.abs(Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5)));
    const archVista = dNorth < 0.24;
    const rad = archVista ? 48.0 + rng() * 13.0 : 44.0 + rng() * 18.0;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    const surfaceY = evalMountainBandY(foothillOpts, ang, rad);
    const westPondSector = THREE.MathUtils.smoothstep(-Math.cos(ang), 0.15, 0.85);

    dummy.position.set(tx, surfaceY - 0.95 - westPondSector * 0.24, tz);
    dummy.rotation.set((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08);
    const sx = (1.30 + rng() * 1.05) * (archVista ? 0.78 : 1.0) * (1.0 + westPondSector * (0.18 + rng() * 0.34));
    const sy = (0.82 + rng() * 0.64) * (archVista ? 0.70 : 1.0) * (1.0 - westPondSector * (0.24 + (i % 4 === 0 ? -0.18 : 0.12)));
    const sz = (1.12 + rng() * 0.78) * (1.0 + westPondSector * (0.10 + rng() * 0.24));
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    cTmp.copy(canopyDark).lerp(rng() < 0.55 ? canopyMid : canopyWarm, 0.35 + rng() * 0.65);
    if (westPondSector > 0.05) {
      const westCol = i % 3 === 0 ? canopyOliveSlate : i % 3 === 1 ? canopyMossSage : canopyMeadowOlive;
      cTmp.lerp(westCol, westPondSector * (0.38 + rng() * 0.36));
    }
    pushCanopyCluster(rng() < (westPondSector > 0.35 ? 0.34 : 0.54), cTmp);
  }
  // Band B: Layer-2 distant forested slope bands (r = 64..92m)
  for (let i = 0; i < 60 && (canopyPlaced < canopyMassCount || canopyBroadleafPlaced < canopyBroadleafCount); i++) {
    const baseAng = (i / 60) * Math.PI * 2 + 0.05;
    const ang = baseAng + (rng() - 0.5) * 0.08;
    const dNorth = Math.abs(Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5)));
    if (dNorth < 0.20) continue; // Keep northern alpine vista crisp
    const rad = 64.0 + rng() * 24.0;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    const surfaceY = evalMountainBandY(midRidgeOpts, ang, rad);
    const westPondSector = THREE.MathUtils.smoothstep(-Math.cos(ang), 0.15, 0.85);

    dummy.position.set(tx, surfaceY - 1.35 - westPondSector * 0.32, tz);
    dummy.rotation.set((rng() - 0.5) * 0.1, rng() * Math.PI * 2, (rng() - 0.5) * 0.1);
    const sx = (1.95 + rng() * 1.5) * (1.0 + westPondSector * (0.22 + rng() * 0.36));
    const sy = (1.12 + rng() * 0.82) * (1.0 - westPondSector * (0.28 + (i % 3 === 0 ? -0.14 : 0.10)));
    const sz = (1.60 + rng() * 1.15) * (1.0 + westPondSector * (0.12 + rng() * 0.22));
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    cTmp.copy(canopyDark).lerp(canopyMid, 0.25 + rng() * 0.55);
    if (westPondSector > 0.05) {
      const westCol = i % 2 === 0 ? canopyOliveSlate : canopyMossSage;
      cTmp.lerp(westCol, westPondSector * (0.36 + rng() * 0.32));
    }
    pushCanopyCluster(rng() < (westPondSector > 0.35 ? 0.28 : 0.44), cTmp);
  }
  canopyMassMesh.count = canopyPlaced;
  canopyMassMesh.instanceMatrix.needsUpdate = true;
  if (canopyMassMesh.instanceColor) canopyMassMesh.instanceColor.needsUpdate = true;
  canopyBroadleafMesh.count = canopyBroadleafPlaced;
  canopyBroadleafMesh.instanceMatrix.needsUpdate = true;
  if (canopyBroadleafMesh.instanceColor) canopyBroadleafMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(canopyMassMesh, canopyBroadleafMesh);

  // 5b. Handcrafted Painterly Storytelling Details (3D mossy flagstones, trail lanterns, mossy logs, stone cairns!)
  const animatedTrees: { obj: THREE.Object3D; phase: number; baseLeanX: number; baseLeanZ: number }[] = [];
  const pulsingLights: { light: THREE.PointLight; base: number; phase: number; amp: number; flicker?: boolean }[] = [];
  const colliders: { x: number; z: number; r: number }[] = [];

  // Irregular Chiseled Polygonal Mossy Slate Flagstones (all ~31+ flagstones batched into 1 draw call!)
  const stepStoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.22,
    vertexColors: true,
    roughness: 0.83,
    metalness: 0.02,
  });
  const flagstoneGeos: THREE.BufferGeometry[] = [];
  const placeChiseledFlagstone = (
    wx: number,
    wz: number,
    rx: number,
    rz: number,
    seed: number,
    mossy: boolean,
  ) => {
    const ry = 0.072 + (seed % 3) * 0.012;
    const geo = buildChiseledFlagstoneGeometry(seed, rx, ry, rz, mossy);
    const rotX = (rng() - 0.5) * 0.05;
    const rotY = rng() * Math.PI * 2;
    const rotZ = (rng() - 0.5) * 0.05;
    bakeGeoTransform(geo, wx, terrainHeight(wx, wz) - 0.018, wz, rotX, rotY, rotZ);
    flagstoneGeos.push(geo);
    // Crisp dark ground AO socket rim under every chiseled flagstone!
    addContactShadow(wx, wz, rx * 1.18, rz * 1.18, 0.54, rotY);
  };

  for (let i = 0; i < 18; i++) {
    const t = 0.06 + (i / 17) * 0.88;
    const wz = 13.0 - t * 27.5;
    const wx = Math.sin(t * Math.PI * 1.4) * 2.4 + t * 2.2 + (i % 2 === 0 ? 0.36 : -0.34) + (rng() - 0.5) * 0.18;
    if (Math.hypot(wx - CAMPFIRE_POS.x, wz - CAMPFIRE_POS.z) < 2.3) continue;
    const rx = 0.32 + (i % 4) * 0.075;
    const rz = 0.25 + ((i + 2) % 3) * 0.07;
    placeChiseledFlagstone(wx, wz, rx, rz, 400 + i * 3.7, i % 3 !== 2);
  }
  // Chiseled mossy flagstones leading down the pond spur walkway
  for (let i = 0; i < 7; i++) {
    const t = 0.14 + (i / 6) * 0.76;
    const wx = 0.6 - t * 7.4;
    const wz = 5.5 - t * 5.8 + Math.sin(t * Math.PI) * 1.4 + (i % 2 === 0 ? 0.24 : -0.22);
    if (Math.hypot(wx - CAMPFIRE_POS.x, wz - CAMPFIRE_POS.z) < 2.2) continue;
    placeChiseledFlagstone(wx, wz, 0.30 + (i % 3) * 0.065, 0.24 + ((i + 1) % 3) * 0.055, 510 + i * 4.3, true);
  }
  // Chiseled polygonal flagstones framing Campfire Glade & Shrine plaza (varied sizes & hand-hewn shapes!)
  const gladeFlagstones: [number, number, number, number][] = [
    [CAMPFIRE_POS.x - 2.0, CAMPFIRE_POS.z - 1.5, 0.42, 0.31],
    [CAMPFIRE_POS.x + 2.1, CAMPFIRE_POS.z - 1.2, 0.36, 0.29],
    [CAMPFIRE_POS.x + 1.85, CAMPFIRE_POS.z + 1.65, 0.44, 0.32],
    [CAMPFIRE_POS.x - 1.85, CAMPFIRE_POS.z + 1.75, 0.34, 0.27],
    [SHRINE_POS.x - 2.2, SHRINE_POS.z - 1.4, 0.48, 0.36],
    [SHRINE_POS.x + 2.15, SHRINE_POS.z - 1.35, 0.44, 0.33],
    [SHRINE_POS.x - 0.68, SHRINE_POS.z - 2.25, 0.50, 0.35],
    [SHRINE_POS.x + 0.85, SHRINE_POS.z - 2.15, 0.41, 0.31],
  ];
  gladeFlagstones.forEach(([fx, fz, rx, rz], idx) => {
    placeChiseledFlagstone(fx, fz, rx, rz, 460 + idx * 5.3, idx % 2 === 0);
  });
  const stepStoneMesh = new THREE.Mesh(mergeStaticGeometries(flagstoneGeos), stepStoneMat);
  stepStoneMesh.receiveShadow = true;
  stepStoneMesh.castShadow = true;
  envPropsGroup.add(stepStoneMesh);

  // 2 Warm Glowing Wooden Trail Lanterns (batched by material across ALL lanterns -> 4 static meshes instead of 30!)
  const lanternSpecs: [number, number, number][] = [
    [-2.7, 5.2, -0.45],
    [-0.4, -10.5, 0.35],
  ];
  const lanternWoodGeos: THREE.BufferGeometry[] = [];
  const lanternIronGeos: THREE.BufferGeometry[] = [];
  const lanternCollarGeos: THREE.BufferGeometry[] = [];
  const lanternGlassGeos: THREE.BufferGeometry[] = [];
  const lanternHalos: THREE.Sprite[] = [];
  lanternSpecs.forEach(([lx, lz, rotY], idx) => {
    const { halo, light } = collectWoodenTrailLanternParts(
      lx,
      terrainHeight(lx, lz) - 0.04,
      lz,
      rotY,
      glowTex,
      lanternWoodGeos,
      lanternIronGeos,
      lanternCollarGeos,
      lanternGlassGeos,
    );
    envPropsGroup.add(halo, light);
    lanternHalos.push(halo);
    addContactShadow(lx, lz, 0.62, 0.62, 0.72);
    colliders.push({ x: lx, z: lz, r: 0.32 });
    pulsingLights.push({ light, base: 1.85, phase: 2.1 + idx * 1.8, amp: 0.24, flicker: true });
  });
  const lanternWoodMat = new THREE.MeshStandardMaterial({
    color: 0x704e36,
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.22,
    roughness: 0.90,
    metalness: 0.02,
  });
  const lanternIronMat = new THREE.MeshStandardMaterial({
    color: 0x363b42,
    roughness: 0.52,
    metalness: 0.58,
  });
  const lanternCollarMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.16,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.03,
  });
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffd07a,
    map: amberGlassTex,
    emissive: 0xff9a34,
    emissiveMap: amberGlassTex,
    emissiveIntensity: 1.46,
    roughness: 0.28,
    metalness: 0.0,
  });
  const lanternWoodMesh = new THREE.Mesh(mergeStaticGeometries(lanternWoodGeos), lanternWoodMat);
  lanternWoodMesh.castShadow = true;
  lanternWoodMesh.receiveShadow = true;
  const lanternIronMesh = new THREE.Mesh(mergeStaticGeometries(lanternIronGeos), lanternIronMat);
  lanternIronMesh.castShadow = true;
  const lanternCollarMesh = new THREE.Mesh(mergeStaticGeometries(lanternCollarGeos), lanternCollarMat);
  lanternCollarMesh.castShadow = true;
  lanternCollarMesh.receiveShadow = true;
  const lanternGlassMesh = new THREE.Mesh(mergeStaticGeometries(lanternGlassGeos), lanternGlassMat);
  envPropsGroup.add(lanternWoodMesh, lanternIronMesh, lanternCollarMesh, lanternGlassMesh);

  // 2 Fallen Mossy Logs with tiny shelf mushrooms (merged -> 2 draw calls instead of 14!)
  const logSpecs: [number, number, number][] = [
    [9.0, 5.8, 0.55],
    [-11.4, 8.2, -0.78],
  ];
  const fallenLogGeos: THREE.BufferGeometry[] = [];
  const fallenLogShelfGeos: THREE.BufferGeometry[] = [];
  logSpecs.forEach(([lx, lz, rotY], idx) => {
    collectFallenMossyLogParts(
      710 + idx * 19,
      lx,
      terrainHeight(lx, lz) - 0.04,
      lz,
      rotY,
      fallenLogGeos,
      fallenLogShelfGeos,
    );
    addContactShadow(lx, lz, 1.44, 0.68, 0.76, rotY);
    colliders.push({ x: lx, z: lz, r: 0.92 });
  });
  const fallenLogMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.20,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  const fallenLogShelfMat = new THREE.MeshStandardMaterial({
    color: 0xe9cf9e,
    emissive: 0x3b2a14,
    emissiveIntensity: 0.18,
    roughness: 0.78,
  });
  const fallenLogsMesh = new THREE.Mesh(mergeStaticGeometries(fallenLogGeos), fallenLogMat);
  fallenLogsMesh.castShadow = true;
  fallenLogsMesh.receiveShadow = true;
  const fallenLogShelvesMesh = new THREE.Mesh(mergeStaticGeometries(fallenLogShelfGeos), fallenLogShelfMat);
  fallenLogShelvesMesh.castShadow = true;
  envPropsGroup.add(fallenLogsMesh, fallenLogShelvesMesh);

  // 3 Clustered Meadow Stone Cairns (all 12 stacked rocks merged -> 1 draw call!)
  const cairnSpecs: [number, number][] = [
    [5.4, -5.8],
    [-5.2, -9.8],
    [-4.8, 9.6],
  ];
  const cairnGeos: THREE.BufferGeometry[] = [];
  cairnSpecs.forEach(([cx, cz], idx) => {
    collectStoneCairnParts(840 + idx * 23, cx, terrainHeight(cx, cz) - 0.03, cz, cairnGeos);
    addContactShadow(cx, cz, 0.70, 0.66, 0.72);
    colliders.push({ x: cx, z: cz, r: 0.45 });
  });
  const cairnsMesh = new THREE.Mesh(mergeStaticGeometries(cairnGeos), lanternCollarMat);
  cairnsMesh.castShadow = true;
  cairnsMesh.receiveShadow = true;
  envPropsGroup.add(cairnsMesh);

  // Flush initial synchronous contact shadows (refreshed again after loadProps() completes!)
  flushContactShadows();

  // 5c. Sculpted Ink Studio GLB Props & Interactive Landmarks
  const chests: WorldChest[] = [
    {
      id: "meadow-east",
      label: "Sunlit Meadow Chest",
      x: 7.4,
      z: 1.8,
      orbReward: 4,
      berryReward: 1,
      opened: false,
    },
    {
      id: "pond-bank",
      label: "Pebble Pond Chest",
      x: -14.2,
      z: -6.2,
      orbReward: 4,
      berryReward: 2,
      opened: false,
    },
    {
      id: "arch-cliff",
      label: "Amethyst Ridge Chest",
      x: 9.2,
      z: -11.4,
      orbReward: 5,
      berryReward: 2,
      opened: false,
    },
  ];

  function tuneEnvMapOnObject(root: THREE.Object3D, envActive: boolean) {
    root.traverse((obj) => {
      if (!((obj as THREE.Mesh).isMesh || (obj as THREE.SkinnedMesh).isSkinnedMesh)) return;
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std || !("envMapIntensity" in std)) continue;
        if (!envActive) {
          std.envMapIntensity = 0.0;
        } else if (std === terrainMat) {
          std.envMapIntensity = 0.22;
        } else if (
          std === grassMat ||
          std === cloverMat ||
          std === fernMat ||
          std === flowerMat ||
          std === reedMat ||
          std === plumeMat ||
          std === shrubMat
        ) {
          std.envMapIntensity = 0.16;
        } else if (
          std === foothillMat ||
          std === midRidgeMat ||
          std === farMountainMat ||
          std === canopyMassMat
        ) {
          std.envMapIntensity = 0.12;
        } else if (std.roughness < 0.45 || std.emissiveIntensity > 1.0) {
          std.envMapIntensity = 1.05;
        } else {
          std.envMapIntensity = 0.36;
        }
      }
    });
  }

  async function loadNormalizedGlb(
    url: string,
    targetHeight: number,
    enhanceEmissive = 1.35,
  ): Promise<THREE.Group | null> {
    try {
      const gltf = await loader.loadAsync(url);
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const s = size.y > 0.001 ? targetHeight / size.y : 1;

      const wrapper = new THREE.Group();
      root.scale.setScalar(s);
      root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.SkinnedMesh).isSkinnedMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            const std = m as THREE.MeshStandardMaterial;
            if (!std) continue;
            if (std.emissiveMap) {
              std.emissive = new THREE.Color(0xffffff);
              std.emissiveIntensity = Math.max(std.emissiveIntensity || 1, enhanceEmissive);
            }
          }
        }
      });
      wrapper.add(root);
      return wrapper;
    } catch (err) {
      console.warn(`[ValleyWorld] Could not load prop ${url}:`, err);
      return null;
    }
  }

  function placeProp(
    template: THREE.Group | null,
    x: number,
    z: number,
    rotY = 0,
    scale: number | [number, number, number] = 1,
    yOffset = -0.06,
    colliderRadius = 0,
  ): THREE.Group | null {
    if (!template) return null;
    const inst = template.clone(true);
    inst.position.set(x, terrainHeight(x, z) + yOffset, z);
    inst.rotation.y = rotY;
    if (Array.isArray(scale)) {
      inst.scale.set(scale[0], scale[1], scale[2]);
    } else {
      inst.scale.setScalar(scale);
    }
    envPropsGroup.add(inst);
    if (activeEnvMap) tuneEnvMapOnObject(inst, true);
    if (colliderRadius > 0) colliders.push({ x, z, r: colliderRadius });
    return inst;
  }

  /**
   * Prepare hero foreground Valley Oak template from tree.glb with gentle mossy-oak tonal balance.
   */
  function prepareHeroOakTemplate(baseTpl: THREE.Group): THREE.Group {
    const clone = baseTpl.clone(true);
    const oakCanopyTint = new THREE.Color(0xd2f0d2);
    const oakBarkTint = new THREE.Color(0xe5ddd4);

    clone.updateMatrixWorld(true);
    clone.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const box = new THREE.Box3().setFromObject(mesh);
      const midY = (box.min.y + box.max.y) * 0.5;
      const isFoliageByName = /leaf|leaves|foliage|canopy|crown|bush/i.test(mesh.name);
      const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const newMats = origMats.map((m) => {
        const clonedMat = m.clone() as THREE.MeshStandardMaterial;
        const c = clonedMat.color;
        const isGreenish = c ? c.g > c.r * 0.94 && c.g > c.b * 1.02 : false;
        const isCanopy = isFoliageByName || isGreenish || midY > 2.0;
        if (clonedMat.color) {
          clonedMat.color.multiply(isCanopy ? oakCanopyTint : oakBarkTint);
        }
        return clonedMat;
      });
      mesh.material = Array.isArray(mesh.material) ? newMats : newMats[0];
    });
    return clone;
  }

  // Track distant grove instanced meshes + batched static meshes for lean pond reflection/refraction culling
  const midgroundGroveMeshes: THREE.InstancedMesh[] = [];
  let edgeOutcropsMesh: THREE.Mesh | null = null;
  let vineInstMesh: THREE.InstancedMesh | null = null;
  const battleHiddenChestIds = new Set<string>();

  // World-space triplanar chiseled granite & sharp tufted-moss slate shader matching archway.glb detail!
  const cliffCragMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.40,
  });
  cliffCragMat.customProgramCacheKey = () => "stratified-crag-rock-v4";
  cliffCragMat.onBeforeCompile = (shader) => {
    shader.uniforms.uStoneTex = { value: stoneTex.map };
    shader.uniforms.uStoneBumpTex = { value: stoneTex.bumpMap };
    shader.uniforms.uMicroDetailTex = { value: groundMicroTex };
    shader.uniforms.uIndirectCol = woodlandMoodUniforms.uIndirectCol;
    shader.uniforms.uRimCol = woodlandMoodUniforms.uRimCol;
    shader.uniforms.uSunDir = woodlandMoodUniforms.uSunDir;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vCragWorldPos;
         varying vec3 vCragWorldNorm;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vCragWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vCragWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform sampler2D uStoneTex;
         uniform sampler2D uStoneBumpTex;
         uniform sampler2D uMicroDetailTex;
         uniform vec3 uIndirectCol;
         uniform vec3 uRimCol;
         uniform vec3 uSunDir;
         varying vec3 vCragWorldPos;
         varying vec3 vCragWorldNorm;

         float cragFbm(vec3 p) {
           float n1 = sin(p.x * 1.45 + cos(p.z * 1.32 + p.y * 0.85));
           float n2 = cos(p.y * 2.35 - sin(p.x * 2.15 - p.z * 1.95));
           float n3 = sin((p.x - p.z) * 4.10 + p.y * 3.60);
           return 0.5 + 0.24 * n1 + 0.16 * n2 + 0.10 * n3;
         }

         vec3 sampleTriplanar(sampler2D tex, vec3 wp, vec3 wn, float scale) {
           vec3 bw = pow(abs(wn), vec3(4.0));
           bw /= max(bw.x + bw.y + bw.z, 0.0001);
           vec3 xS = texture2D(tex, wp.zy * scale).rgb;
           vec3 yS = texture2D(tex, wp.xz * scale).rgb;
           vec3 zS = texture2D(tex, wp.xy * scale).rgb;
           return xS * bw.x + yS * bw.y + zS * bw.z;
         }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         {
           vec3 wp = vCragWorldPos;
           vec3 wn = normalize(vCragWorldNorm);
           float fMacro = cragFbm(wp * 0.48);
           float fFine = cragFbm(wp * 1.85 + vec3(3.1, -1.7, 2.4));

           // Stretch-free world-space triplanar chiseled stone planes, hairline fractures & fine tufted-moss detail!
           vec3 stoneDetail = sampleTriplanar(uStoneTex, wp, wn, 0.46);
           vec3 stoneFine = sampleTriplanar(uStoneTex, wp + vec3(1.7, 0.9, -2.3), wn, 1.08);
           vec3 microDetail = sampleTriplanar(uMicroDetailTex, wp, wn, 0.52);
           vec3 microFine = sampleTriplanar(uMicroDetailTex, wp + vec3(-2.1, 1.3, 0.7), wn, 1.28);
           float stoneGrain = clamp(dot(stoneDetail * 0.62 + stoneFine * 0.38, vec3(0.333)), 0.0, 1.0);

           // Crisp horizontal sedimentary strata bands, sunlit ledge bevels & recessed crevices
           float strataWave = sin(wp.y * 3.95 + fMacro * 2.9 + fFine * 1.15);
           float strataBand = smoothstep(-0.75, 0.72, strataWave);
           float horizCrevice = 1.0 - smoothstep(-0.98, -0.68, strataWave);
           float ledgeBevel = smoothstep(0.62, 0.92, strataWave) * smoothstep(-0.1, 0.7, dot(wn, normalize(uSunDir)));

           // Intersecting vertical + diagonal chiseled fracture fissures matching archway.glb stonework!
           float fissureWave = abs(sin(wp.x * 1.82 - wp.z * 1.60 + fMacro * 2.6));
           float vertCrack = 1.0 - smoothstep(0.0, 0.14, fissureWave);
           float diagWave = abs(sin((wp.x + wp.z) * 2.35 + wp.y * 1.95 + fFine * 2.2));
           float diagCrack = 1.0 - smoothstep(0.0, 0.11, diagWave);

           // Richer cool-slate blue-grey & weathered chiseled granite matching archway.glb clarity!
           vec3 slateDark = vec3(0.034, 0.052, 0.082);
           vec3 slateBody = vec3(0.066, 0.090, 0.128);
           vec3 warmGranite = vec3(0.110, 0.108, 0.098);
           vec3 rockCol = mix(slateDark, slateBody, clamp(strataBand * 0.62 + fFine * 0.38, 0.0, 1.0));
           rockCol = mix(rockCol, warmGranite, smoothstep(0.46, 0.84, fMacro) * (0.42 + 0.34 * strataBand));
           // Multiply triplanar chiseled stone fracture & mineral grain contrast (0.64..1.38!)
           rockCol *= mix(vec3(0.64), vec3(1.38), stoneDetail * 0.62 + stoneFine * 0.38);
           rockCol += vec3(0.022, 0.021, 0.018) * ledgeBevel;

           // Subtle weathered golden-sage lichen accents clinging to rock faces
           float lichenMask = smoothstep(0.68, 0.86, cragFbm(wp * 2.25 + vec3(-4.2, 1.5, 6.1))) * smoothstep(-0.1, 0.55, wn.y);
           rockCol = mix(rockCol, vec3(0.122, 0.142, 0.050), lichenMask * 0.44);

           // Crisp chiseled crevices without crushing rock shadows into solid black
           rockCol *= clamp(1.0 - horizCrevice * 0.40 - vertCrack * 0.32 - diagCrack * 0.24, 0.34, 1.0);

           // Subtle upward meadow-bounce & cool sky-fill term on downward/overhang rock faces!
           float underBounce = smoothstep(0.18, -0.72, wn.y);
           rockCol += vec3(0.024, 0.034, 0.042) * underBounce;

           // CRISP, FINELY TUFTED moss-to-slate breakup matching archway.glb moss edges!
           float mossTuftNoise =
             (microDetail.g - 0.5) * 0.28 +
             (microFine.g - 0.5) * 0.22 +
             (fFine - 0.5) * 0.14 +
             (fMacro - 0.5) * 0.20;
           float mossField = wn.y + mossTuftNoise;
           float mossMask = smoothstep(0.55, 0.63, mossField);
           // Crisp dark damp-humus contact fringe right beneath overhanging velvety moss lips!
           float mossEdgeRim = smoothstep(0.47, 0.55, mossField) * (1.0 - mossMask);
           rockCol *= (1.0 - mossEdgeRim * 0.40);

           vec3 mossDark = vec3(0.022, 0.058, 0.014);
           vec3 mossLit = vec3(0.074, 0.152, 0.030);
           float mossTuftTex = clamp(microDetail.r * 0.48 + microFine.r * 0.26 + stoneGrain * 0.26, 0.0, 1.0);
           vec3 mossCol = mix(mossDark, mossLit, clamp(mossTuftTex * 0.65 + fMacro * 0.35, 0.0, 1.0));
           mossCol *= mix(0.82, 1.22, microDetail.g * 0.58 + microFine.g * 0.42);
           rockCol = mix(rockCol, mossCol, mossMask * 0.96);

           // Multiply with lifted vertex AO (basal & overhang shading)
           diffuseColor.rgb = rockCol * diffuseColor.rgb;
         }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
         {
           vec3 wpB = vCragWorldPos;
           vec3 wnB = normalize(vCragWorldNorm);
           float epsB = 0.038;
           float isMossB = smoothstep(0.55, 0.63, wnB.y + (sampleTriplanar(uMicroDetailTex, wpB, wnB, 0.52).g - 0.5) * 0.32);
           float hC = mix(
             sampleTriplanar(uStoneBumpTex, wpB, wnB, 0.54).r * 0.65 + sampleTriplanar(uStoneBumpTex, wpB, wnB, 1.15).r * 0.35,
             sampleTriplanar(uMicroDetailTex, wpB, wnB, 0.72).b,
             isMossB
           );
           float hX = mix(
             sampleTriplanar(uStoneBumpTex, wpB + vec3(epsB, 0.0, 0.0), wnB, 0.54).r * 0.65 + sampleTriplanar(uStoneBumpTex, wpB + vec3(epsB, 0.0, 0.0), wnB, 1.15).r * 0.35,
             sampleTriplanar(uMicroDetailTex, wpB + vec3(epsB, 0.0, 0.0), wnB, 0.72).b,
             isMossB
           );
           float hY = mix(
             sampleTriplanar(uStoneBumpTex, wpB + vec3(0.0, epsB, 0.0), wnB, 0.54).r * 0.65 + sampleTriplanar(uStoneBumpTex, wpB + vec3(0.0, epsB, 0.0), wnB, 1.15).r * 0.35,
             sampleTriplanar(uMicroDetailTex, wpB + vec3(0.0, epsB, 0.0), wnB, 0.72).b,
             isMossB
           );
           float hZ = mix(
             sampleTriplanar(uStoneBumpTex, wpB + vec3(0.0, 0.0, epsB), wnB, 0.54).r * 0.65 + sampleTriplanar(uStoneBumpTex, wpB + vec3(0.0, 0.0, epsB), wnB, 1.15).r * 0.35,
             sampleTriplanar(uMicroDetailTex, wpB + vec3(0.0, 0.0, epsB), wnB, 0.72).b,
             isMossB
           );
           vec3 gradW = vec3(hC - hX, hC - hY, hC - hZ) * mix(1.58, 0.92, isMossB);
           vec3 perturbV = (viewMatrix * vec4(gradW, 0.0)).xyz;
           normal = normalize(normal + perturbV * 0.62);
         }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         {
           vec3 wnE = normalize(vCragWorldNorm);
           vec3 vdE = normalize(cameraPosition - vCragWorldPos);
           float bounceUp = smoothstep(0.35, -0.65, wnE.y);
           float sideFace = 1.0 - abs(wnE.y);
           float rimFres = pow(1.0 - max(dot(wnE, vdE), 0.0), 3.0);
           float sunCatch = smoothstep(-0.2, 0.8, dot(wnE, normalize(uSunDir)));
           // Cool-indigo sky bounce + subtle grazing rim separation so dusk rocks separate cleanly from dark pines!
           totalEmissiveRadiance += uIndirectCol * (0.042 * bounceUp + 0.032 * sideFace);
           totalEmissiveRadiance += mix(uIndirectCol, uRimCol, 0.35 + 0.55 * sunCatch) * rimFres * 0.068;
         }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
         {
           vec3 wnR = normalize(vCragWorldNorm);
           float mNoiseR = (sampleTriplanar(uMicroDetailTex, vCragWorldPos, wnR, 0.48).g - 0.5) * 0.32;
           float mossR = smoothstep(0.54, 0.64, wnR.y + mNoiseR);
           roughnessFactor = mix(0.74, 0.96, mossR);
         }`,
      );
  };

  // Chest orbiting sparkle motes (replaces giant blurry yellow beacon blob!)
  const chestMotes = new Map<
    string,
    { sprite: THREE.Sprite; angle: number; radius: number; baseY: number; speed: number; phase: number; baseScale: number }[]
  >();

  async function loadProps() {
    const [archTpl, cliffTpl, treeTpl, chestTpl, crystalTpl, campfireTpl, shrineTpl] =
      await Promise.all([
        loadNormalizedGlb("/assets/world/archway.glb", 4.1, 1.0),
        loadNormalizedGlb("/assets/world/cliff-rock.glb", 2.8, 1.0),
        loadNormalizedGlb("/assets/world/tree.glb", 5.2, 1.0),
        loadNormalizedGlb("/assets/world/chest.glb", 0.92, 1.5),
        loadNormalizedGlb("/assets/world/crystals.glb", 1.55, 1.15),
        loadNormalizedGlb("/assets/world/campfire.glb", 0.78, 1.65),
        loadNormalizedGlb("/assets/world/shrine.glb", 2.35, 1.8),
      ]);

    // Campfire Glade Hub: tune flame emissive so petals show rich orange-gold-amber contrast
    // without clipping flat white while bathing logs, rocks & Emberfox in warm hearth light!
    if (campfireTpl) {
      campfireTpl.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std) continue;
          if (std.emissiveIntensity && std.emissiveIntensity > 1.0) {
            std.emissiveIntensity = Math.min(std.emissiveIntensity * 0.72, 1.38);
            if (std.emissive) {
              std.emissive.multiply(new THREE.Color(1.0, 0.76, 0.44));
            }
            if (std.color) {
              std.color.multiply(new THREE.Color(1.0, 0.84, 0.62));
            }
          }
        }
      });
    }
    placeProp(campfireTpl, CAMPFIRE_POS.x, CAMPFIRE_POS.z, 0.2, 1.15, -0.02, 1.05);
    addContactShadow(CAMPFIRE_POS.x, CAMPFIRE_POS.z, 1.58, 1.54, 0.78);
    const campLight = new THREE.PointLight(0xff943a, 3.9, 13.2, 1.5);
    campLight.position.set(
      CAMPFIRE_POS.x,
      terrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z) + 1.1,
      CAMPFIRE_POS.z,
    );
    envPropsGroup.add(campLight);
    pulsingLights.push({ light: campLight, base: 3.9, phase: 0, amp: 0.68, flicker: true });

    // Starter Shrine / Bestiary Pedestal + grounded base AO + cool teal rune glow
    placeProp(shrineTpl, SHRINE_POS.x, SHRINE_POS.z, Math.PI, 1.08, -0.05, 1.65);
    addContactShadow(SHRINE_POS.x, SHRINE_POS.z, 2.28, 2.18, 0.78);
    const shrineLight = new THREE.PointLight(0x6de8d8, 2.9, 10.5, 1.55);
    shrineLight.position.set(
      SHRINE_POS.x,
      terrainHeight(SHRINE_POS.x, SHRINE_POS.z) + 1.85,
      SHRINE_POS.z - 0.5,
    );
    envPropsGroup.add(shrineLight);
    pulsingLights.push({ light: shrineLight, base: 2.9, phase: 1.7, amp: 0.48 });

    // Iconic Ruined Stone Archway (Briarstag Guardian sanctuary) + grounded pillar AO
    placeProp(archTpl, ARCH_POS.x, ARCH_POS.z, 0.16, 1.12, -0.1, 0);
    addContactShadow(ARCH_POS.x - 1.85, ARCH_POS.z + 0.15, 1.48, 1.38, 0.82);
    addContactShadow(ARCH_POS.x + 1.85, ARCH_POS.z - 0.15, 1.48, 1.38, 0.82);
    colliders.push({ x: ARCH_POS.x - 1.9, z: ARCH_POS.z, r: 0.8 });
    colliders.push({ x: ARCH_POS.x + 1.9, z: ARCH_POS.z, r: 0.8 });

    // Irregular Composite Cliff Formations:
    // - Eliminate heavy vertical Y-stretching on cliff-rock.glb (aspect kept natural!)
    // - Layer procedurally sculpted stratified granite & mossy slate crag ledges (world-space triplanar shader!)
    // - Add terraced boulder aprons, hanging vine garlands & dark mossy AO skirts at every cliff base!
    const buildCliffVariant = (baseTpl: THREE.Group, tintHex: number, roughOffset: number): THREE.Group => {
      const clone = baseTpl.clone(true);
      const tint = new THREE.Color(tintHex);
      clone.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const newMats = origMats.map((m) => {
          const clonedMat = m.clone() as THREE.MeshStandardMaterial;
          if (clonedMat.color) clonedMat.color.multiply(tint);
          if ("roughness" in clonedMat) {
            clonedMat.roughness = THREE.MathUtils.clamp(clonedMat.roughness + roughOffset, 0.62, 0.98);
          }
          return clonedMat;
        });
        mesh.material = Array.isArray(mesh.material) ? newMats : newMats[0];
      });
      return clone;
    };

    const cliffVariants: (THREE.Group | null)[] = cliffTpl
      ? [
          buildCliffVariant(cliffTpl, 0xcad6d0, 0.04), // Weathered mossy slate
          buildCliffVariant(cliffTpl, 0xddd6c9, 0.0), // Warm sunlit granite
          buildCliffVariant(cliffTpl, 0xb8c5d2, 0.06), // Cool shadow basalt
        ]
      : [null, null, null];

    // Collect hanging vine anchor points around cliff overhangs & ruined archway
    const vineAnchors: { x: number; y: number; z: number; rotY: number; sc: number }[] = [
      { x: ARCH_POS.x - 1.35, y: terrainHeight(ARCH_POS.x, ARCH_POS.z) + 3.65, z: ARCH_POS.z + 0.55, rotY: 0.16, sc: 0.95 },
      { x: ARCH_POS.x + 1.25, y: terrainHeight(ARCH_POS.x, ARCH_POS.z) + 3.72, z: ARCH_POS.z + 0.42, rotY: 0.16, sc: 0.88 },
      { x: ARCH_POS.x + 0.25, y: terrainHeight(ARCH_POS.x, ARCH_POS.z) + 4.15, z: ARCH_POS.z + 0.48, rotY: 0.16, sc: 0.72 },
    ];

    // Irregular 3-Profile Cliff Formations:
    // - 7 of 10 formations are pure sculpted multi-profile stratified crags ("ledge" | "pinnacle" | "buttress")
    // - Only 3 varied cliff-rock.glb accents kept asymmetrically tucked inside multi-rock clusters (ZERO repeated flat-topped cylinders!)
    // [x, z, rotY, sx, sy, sz, mirrorX, tiltX, tiltZ, colliderR, variantIdx, useGlbAccent, primaryProfile]
    const cliffSpecs: [number, number, number, number, number, number, boolean, number, number, number, number, boolean, CragProfile][] = [
      [-17.5, -10.0, 0.42, 1.16, 1.12, 1.14, false, 0.06, -0.06, 2.6, 0, true, "ledge"],
      [-7.5, -16.8, -0.28, 1.48, 1.36, 1.34, true, -0.04, 0.05, 2.8, 1, false, "pinnacle"],
      [9.5, -16.4, -0.78, 1.22, 1.18, 1.16, false, 0.06, 0.05, 2.8, 2, true, "pinnacle"],
      [16.8, -8.5, -1.22, 1.42, 1.26, 1.32, true, -0.05, -0.04, 2.6, 0, false, "ledge"],
      [17.8, 3.2, -1.78, 1.24, 1.22, 1.32, false, 0.04, -0.05, 2.3, 1, false, "buttress"],
      [13.4, 14.5, 2.38, 1.36, 1.18, 1.24, true, -0.03, 0.05, 2.2, 2, false, "ledge"],
      [-14.2, 13.8, 1.08, 1.14, 1.10, 1.16, false, 0.06, -0.05, 2.3, 0, true, "buttress"],
      [-18.2, 2.4, 1.58, 1.38, 1.24, 1.22, true, -0.04, 0.05, 2.2, 2, false, "pinnacle"],
      [11.8, -11.5, 0.72, 0.92, 0.96, 0.94, false, 0.06, -0.05, 1.5, 1, false, "pinnacle"],
      [-15.8, -3.5, 1.14, 0.96, 0.88, 0.90, true, -0.05, 0.06, 1.35, 0, false, "buttress"],
    ];

    const secondaryProfiles: CragProfile[] = ["ledge", "pinnacle", "buttress"];
    const mainCragGeos: THREE.BufferGeometry[] = [];
    const cliffApronGeos: THREE.BufferGeometry[] = [];
    const edgeOutcropGeos: THREE.BufferGeometry[] = [];

    cliffSpecs.forEach(([cx, cz, ry, sx, sy, sz, mirrorX, tiltX, tiltZ, cr, vIdx, useGlbAccent, primaryProfile], idx) => {
      const baseGroundY = terrainHeight(cx, cz);

      if (!useGlbAccent) {
        // Pure sculpted 3-profile stratified granite & mossy slate monolith (batched into mainCragsMesh!)
        const mainH =
          primaryProfile === "pinnacle"
            ? 2.65 + (idx % 3) * 0.42
            : primaryProfile === "ledge"
              ? 2.25 + (idx % 2) * 0.38
              : 1.90 + (idx % 3) * 0.28;
        const mainCragGeo = buildStratifiedCragGeometry(110 + idx * 13.7, cr * 0.98, mainH, cr * 0.84, primaryProfile);
        bakeGeoTransform(mainCragGeo, cx, baseGroundY - 0.52, cz, tiltX, ry, tiltZ);
        mainCragGeos.push(mainCragGeo);
        colliders.push({ x: cx, z: cz, r: cr });
      } else {
        // Only 3 varied cliff-rock.glb accents tucked asymmetrically into sculpted multi-profile crag ensembles!
        const tpl = cliffVariants[vIdx] ?? cliffTpl;
        const scaleVec: [number, number, number] = [mirrorX ? -sx : sx, sy, sz];
        const tuckAng = ry + 1.1;
        const cliff = placeProp(
          tpl,
          cx + Math.cos(tuckAng) * 0.55,
          cz + Math.sin(tuckAng) * 0.55,
          ry,
          scaleVec,
          -0.62,
          cr,
        );
        if (cliff) {
          cliff.rotation.x = tiltX;
          cliff.rotation.z = tiltZ;
        }
      }
      addContactShadow(cx, cz, cr * 1.48, cr * 1.34, 0.82, ry);

      // Wrap 2-3 varied-profile stratified crag slabs/pinnacles/buttresses around every cliff zone (batched!)
      const cragCount = idx < 8 ? 3 : 2;
      for (let s = 0; s < cragCount; s++) {
        const sAng = ry + s * 2.08 + idx * 0.91;
        const sDist = cr * (s === 0 ? 0.52 : 0.80);
        const sxPos = cx + Math.cos(sAng) * sDist;
        const szPos = cz + Math.sin(sAng) * sDist;
        const subProfile = secondaryProfiles[(idx + s + 1) % secondaryProfiles.length];
        const crx = cr * (s === 0 ? 0.72 : 0.54 + (s % 2) * 0.14);
        const cry =
          (subProfile === "pinnacle"
            ? 2.15 + ((idx + s) % 3) * 0.38
            : subProfile === "ledge"
              ? 1.72 + (idx % 3) * 0.30
              : 1.25 + ((idx + s) % 3) * 0.28) *
          (cr / 2.4);
        const crz = cr * (0.52 + ((idx + s) % 3) * 0.12);

        const slabGeo = buildStratifiedCragGeometry(240 + idx * 19 + s * 8.3, crx, cry, crz, subProfile);
        const sGroundY = terrainHeight(sxPos, szPos);
        const slabRotX = (rng() - 0.5) * 0.18;
        const slabRotY = sAng + rng() * 0.8;
        const slabRotZ = (rng() - 0.5) * 0.18;
        bakeGeoTransform(slabGeo, sxPos, sGroundY - 0.46, szPos, slabRotX, slabRotY, slabRotZ);
        mainCragGeos.push(slabGeo);
        addContactShadow(sxPos, szPos, crx * 1.32, crz * 1.24, 0.72, slabRotY);

        // Drape hanging vine garlands off the valley-facing upper ledges of taller crags!
        const toCenterAng = Math.atan2(-szPos, -sxPos);
        if (s < 2 && cry > 1.15) {
          vineAnchors.push({
            x: sxPos + Math.cos(toCenterAng) * (crx * 0.76),
            y: sGroundY + cry * 0.92,
            z: szPos + Math.sin(toCenterAng) * (crz * 0.76),
            rotY: toCenterAng + Math.PI * 0.5,
            sc: 0.78 + rng() * 0.42,
          });
        }
      }

      // Terraced talus boulder apron + dark-emerald cliff-base understory shrubs (all 28 outcrops batched -> 1 draw call!)
      const apronCount = idx < 8 ? 3 : 2;
      for (let b = 0; b < apronCount; b++) {
        const bAng = ry + b * 2.2 + 0.9 + idx * 0.5;
        const bDist = cr * (0.92 + (b % 2) * 0.28);
        const bx = cx + Math.cos(bAng) * bDist;
        const bz = cz + Math.sin(bAng) * bDist;
        const brx = (0.46 + ((idx + b * 3) % 4) * 0.18) * (cr / 2.3);
        const bry = (0.34 + ((idx * 2 + b) % 3) * 0.22) * (cr / 2.3);
        const brz = (0.42 + ((idx + b) % 3) * 0.16) * (cr / 2.3);
        const outcropGeo = buildRiverBoulderGeometry(520 + idx * 17 + b * 7.3, brx, bry, brz, true, false);
        const oRotX = (rng() - 0.5) * 0.24;
        const oRotY = bAng + rng() * 0.9;
        const oRotZ = (rng() - 0.5) * 0.24;
        bakeGeoTransform(outcropGeo, bx, terrainHeight(bx, bz) + bry * 0.16 - 0.12, bz, oRotX, oRotY, oRotZ);
        cliffApronGeos.push(outcropGeo);
        addContactShadow(bx, bz, brx * 1.35, brz * 1.25, 0.64, oRotY);

        // Tuck a lush dark-emerald shrub against the valley-facing cliff base
        if (b === 0) {
          const toCenter = Math.atan2(-cz, -cx);
          pushShrub(
            cx + Math.cos(toCenter + 0.35) * (cr * 1.15),
            cz + Math.sin(toCenter + 0.35) * (cr * 1.15),
            0.95 + rng() * 0.45,
            false,
            false,
          );
          pushShrub(
            cx + Math.cos(toCenter - 0.42) * (cr * 1.18),
            cz + Math.sin(toCenter - 0.42) * (cr * 1.18),
            0.85 + rng() * 0.42,
            false,
            false,
          );
        }
      }
    });

    if (mainCragGeos.length > 0) {
      const mainCragsMesh = new THREE.Mesh(mergeStaticGeometries(mainCragGeos), cliffCragMat);
      mainCragsMesh.castShadow = true;
      mainCragsMesh.receiveShadow = true;
      envPropsGroup.add(mainCragsMesh);
      if (activeEnvMap) tuneEnvMapOnObject(mainCragsMesh, true);
    }
    if (cliffApronGeos.length > 0) {
      const cliffApronMesh = new THREE.Mesh(mergeStaticGeometries(cliffApronGeos), riverStoneMat);
      cliffApronMesh.castShadow = true;
      cliffApronMesh.receiveShadow = true;
      envPropsGroup.add(cliffApronMesh);
      if (activeEnvMap) tuneEnvMapOnObject(cliffApronMesh, true);
    }

    // Overlapping Woodland-Edge Skirts (r = 18.5..34m, especially behind Shrine in south/SW & Pebble Pond in west!):
    // All 14 woodland-edge rock outcrops merged into 1 single batched mesh (castShadow = false)!
    const edgeOutcropSpecs: [number, number, number, CragProfile][] = [
      // South / Southwest behind Starter Shrine (eliminates bare slope gap in Campfire Glade view!)
      [-6.5, 20.8, 1.55, "buttress"],
      [0.4, 22.6, 1.85, "ledge"],
      [6.8, 21.4, 1.65, "buttress"],
      [-11.8, 22.2, 1.70, "pinnacle"],
      [11.4, 22.8, 1.60, "buttress"],
      [-3.2, 26.5, 2.05, "ledge"],
      [5.2, 27.2, 1.95, "buttress"],
      // West behind Pebble Pond (frames pond bank seamlessly into hillside forest!)
      [-21.2, -0.5, 1.75, "buttress"],
      [-22.8, 5.2, 1.85, "ledge"],
      [-20.5, -6.2, 1.65, "pinnacle"],
      [-24.2, -11.4, 2.05, "buttress"],
      // East & Southeast rim transitions
      [21.6, -2.8, 1.70, "buttress"],
      [20.4, 8.6, 1.80, "ledge"],
      [18.8, -14.2, 1.75, "pinnacle"],
    ];
    edgeOutcropSpecs.forEach(([ox, oz, orad, prof], idx) => {
      const oy = evalVisibleSurfaceY(ox, oz);
      const rockGeo = buildStratifiedCragGeometry(710 + idx * 11.3, orad * 1.15, orad * 0.88, orad * 0.92, prof);
      bakeGeoTransform(
        rockGeo,
        ox,
        oy - 0.48,
        oz,
        (rng() - 0.5) * 0.14,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 0.14,
      );
      edgeOutcropGeos.push(rockGeo);
      addDirectionalTreeShadow(ox, oz, orad * 1.35, orad * 1.85, orad * 1.15, 0.62, 0.46, true);

      // Dense mossy hedgerow shrub cluster hugging each woodland-edge rock outcrop
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + rng() * 0.8;
        const d = orad * (0.75 + rng() * 0.85);
        pushShrub(ox + Math.cos(a) * d, oz + Math.sin(a) * d, 1.10 + rng() * 0.72, true, k === 0);
      }
    });
    if (edgeOutcropGeos.length > 0) {
      edgeOutcropsMesh = new THREE.Mesh(mergeStaticGeometries(edgeOutcropGeos), cliffCragMat);
      edgeOutcropsMesh.castShadow = false;
      edgeOutcropsMesh.receiveShadow = true;
      envPropsGroup.add(edgeOutcropsMesh);
      if (activeEnvMap) tuneEnvMapOnObject(edgeOutcropsMesh, true);
    }

    // Dense rolling dark-emerald berry/fern hedgerow belts along r = 18.5..33m (heaviest behind Shrine & Pond!)
    const hedgeRng = makeRng(55219);
    for (let i = 0; i < 115; i++) {
      const isSouthWestFocus = i < 72;
      const ang = isSouthWestFocus
        ? 0.55 + hedgeRng() * 3.15 // South, Southwest (behind Shrine), and West (behind Pebble Pond)
        : (i / 115) * Math.PI * 2 + (hedgeRng() - 0.5) * 0.25;
      const dNorth = Math.abs(Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5)));
      if (dNorth < 0.24) continue; // Keep northern archway vista clean
      const rad = 18.8 + hedgeRng() * 14.2;
      const hx = Math.cos(ang) * rad;
      const hz = Math.sin(ang) * rad;
      pushShrub(hx, hz, 1.05 + hedgeRng() * 0.85, rad > 22.0, i % 4 === 0);
    }

    // Instanced Hanging Vine Garlands draping softly down cliff faces & ruined archway!
    if (vineAnchors.length > 0) {
      const vineGeo = buildHangingVineGeometry();
      const vineMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.0,
        side: THREE.DoubleSide,
        envMapIntensity: activeEnvMap ? 0.18 : 0.0,
      });
      const vineMesh = new THREE.InstancedMesh(vineGeo, vineMat, vineAnchors.length);
      vineMesh.castShadow = false;
      vineMesh.receiveShadow = true;
      vineAnchors.forEach((va, idx) => {
        dummy.position.set(va.x, va.y, va.z);
        dummy.rotation.set(0, va.rotY, 0);
        dummy.scale.set(va.sc, va.sc * (0.85 + rng() * 0.35), va.sc);
        dummy.updateMatrix();
        vineMesh.setMatrixAt(idx, dummy.matrix);
        cTmp.setRGB(0.84 + rng() * 0.24, 0.94 + rng() * 0.16, 0.80 + rng() * 0.18);
        vineMesh.setColorAt(idx, cTmp);
      });
      vineMesh.instanceMatrix.needsUpdate = true;
      if (vineMesh.instanceColor) vineMesh.instanceColor.needsUpdate = true;
      envPropsGroup.add(vineMesh);
      vineInstMesh = vineMesh;
    }

    // FOUR GENUINELY DISTINCT HAND-PAINTED TREE SPECIES (all matching hero tree.glb brushwork!):
    // 1. Hero Broadleaf Valley Oak (tree.glb in foreground + sculpted ~944-tri painterly oak in midground)
    // 2. Tall Slender Alpine Spruce (~1,074 tris, irregular bough whorls + bumpy tufts + cedar bark)
    // 3. Wider Wind-Swept Mountain Cedar (~980 tris, asymmetrical cantilevered flat shelves + open sky gaps!)
    // 4. Graceful Pale-Bark Golden Birch (~976 tris, twin silver-bark trunks + 16 ruffled drooping sub-clusters)
    const treeTexSet: TreeTextureSet = { foliage: foliageTex, bark: barkTex };
    const midOakParts = buildMidgroundOakParts(treeTexSet, woodlandMoodUniforms);
    const alpinePineParts = buildAlpinePineTreeParts(treeTexSet, woodlandMoodUniforms);
    const windsweptCedarParts = buildWindsweptCedarTreeParts(treeTexSet, woodlandMoodUniforms);
    const sunlitBirchParts = buildSunlitBirchTreeParts(treeTexSet, woodlandMoodUniforms);
    for (const parts of [midOakParts, alpinePineParts, windsweptCedarParts, sunlitBirchParts]) {
      parts.barkMat.envMapIntensity = activeEnvMap ? 0.22 : 0.0;
      parts.foliageMat.envMapIntensity = activeEnvMap ? 0.24 : 0.0;
    }

    const heroOakTpl = treeTpl ? prepareHeroOakTemplate(treeTpl) : buildForegroundTreeGroup(midOakParts);
    const fgPineTpl = buildForegroundTreeGroup(alpinePineParts);
    const fgCedarTpl = buildForegroundTreeGroup(windsweptCedarParts);
    const fgBirchTpl = buildForegroundTreeGroup(sunlitBirchParts);

    // Place all 4 genuinely distinct species around foreground valley perimeter + deep canopy shade pools!
    for (const [tx, tz, ry, sc, archetype] of TREE_SPECS) {
      const tpl =
        archetype === "oak"
          ? heroOakTpl
          : archetype === "pine"
            ? fgPineTpl
            : archetype === "cedar"
              ? fgCedarTpl
              : fgBirchTpl;
      // Distinct per-instance non-uniform silhouette aspect so adjacent pines & cedars look individually grown!
      const aspectSeed = Math.sin(tx * 1.37 + tz * 0.89);
      const propScale: [number, number, number] =
        archetype === "oak"
          ? [sc * 1.02, sc * 1.12, sc * 1.02]
          : archetype === "pine"
            ? [sc * (0.86 + aspectSeed * 0.09), sc * (1.16 - aspectSeed * 0.08), sc * (0.90 - aspectSeed * 0.08)]
            : archetype === "cedar"
              ? [sc * (1.10 + aspectSeed * 0.11), sc * (0.98 + aspectSeed * 0.08), sc * (1.04 - aspectSeed * 0.09)]
              : [sc * 1.04, sc * 1.02, sc * 1.04];
      const t = placeProp(tpl, tx, tz, ry, propScale, -0.18, archetype === "birch" ? 0.85 : 1.05);
      let leanX = 0;
      let leanZ = 0;
      if (t) {
        leanX =
          archetype === "oak"
            ? Math.sin(tx * 0.7) * 0.045
            : archetype === "cedar"
              ? Math.sin(tz * 0.65) * 0.068
              : archetype === "pine"
                ? Math.sin(tz * 0.55) * 0.052
                : Math.sin(tz * 0.5) * 0.028;
        leanZ =
          archetype === "oak"
            ? Math.cos(tz * 0.6) * 0.045
            : archetype === "cedar"
              ? Math.cos(tx * 0.65) * 0.068
              : archetype === "pine"
                ? Math.cos(tx * 0.55) * 0.052
                : Math.cos(tx * 0.5) * 0.028;
        t.rotation.x = leanX;
        t.rotation.z = leanZ;
        animatedTrees.push({ obj: t, phase: tx * 0.4 + tz * 0.35, baseLeanX: leanX, baseLeanZ: leanZ });
      }
      // Align each foreground tree's dappled canopy shade closely to its actual species crown width, scale & lean!
      const crownHeight = archetype === "pine" ? 4.4 : archetype === "birch" ? 4.6 : 3.9;
      const crownOffX = -Math.sin(leanZ) * crownHeight * sc + (archetype === "cedar" ? Math.cos(ry) * 0.28 * sc : 0);
      const crownOffZ = Math.sin(leanX) * crownHeight * sc + (archetype === "cedar" ? Math.sin(ry) * 0.28 * sc : 0);
      const crownWidthFactor = (propScale[0] + propScale[2]) * 0.5;
      const coreRad =
        (archetype === "oak"
          ? 2.48
          : archetype === "cedar"
            ? 2.52
            : archetype === "pine"
              ? 1.98
              : 2.08) * crownWidthFactor;
      const castLen = (archetype === "pine" ? 3.85 : archetype === "cedar" ? 3.55 : 3.20) * propScale[1];
      addDirectionalTreeShadow(
        tx,
        tz,
        coreRad,
        castLen,
        coreRad * (archetype === "pine" ? 0.76 : 0.92),
        0.88,
        0.58,
        false,
        crownOffX,
        crownOffZ,
      );
    }

    // Midground Woodland Groves (r = 21.5..35.5m):
    // Mix ALL 3 genuinely distinct species via 6 lean InstancedMeshes (bark + foliage per species) ->
    // cuts midground grove triangle budget from ~345,000 tris down to ~48,000 tris (~7× leaner!)
    // while casting directional sun-elongated hillside shadow pools under EVERY single grove tree!
    interface GrovePlacement {
      species: TreeArchetype;
      x: number;
      y: number;
      z: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      sx: number;
      sy: number;
      sz: number;
      canopyColor: THREE.Color;
      barkColor: THREE.Color;
      rad: number;
    }

    const grovePlacements: GrovePlacement[] = [];
    const targetGroveCount = 54;
    const groveRng = makeRng(88421);
    // 13 organic woodland grove clusters ringing the valley (heavier lush groves behind Shrine & Pebble Pond!)
    const groveCenters: { ang: number; rad: number; spreadAng: number; spreadRad: number }[] = [
      { ang: -2.65, rad: 25.5, spreadAng: 0.32, spreadRad: 5.5 },
      { ang: -2.05, rad: 26.8, spreadAng: 0.28, spreadRad: 5.8 },
      { ang: -0.95, rad: 25.8, spreadAng: 0.28, spreadRad: 5.5 },
      { ang: -0.35, rad: 25.0, spreadAng: 0.32, spreadRad: 5.2 },
      { ang: 0.32, rad: 26.2, spreadAng: 0.34, spreadRad: 5.8 },
      { ang: 0.98, rad: 25.2, spreadAng: 0.34, spreadRad: 5.8 }, // SE behind Shrine
      { ang: 1.52, rad: 26.2, spreadAng: 0.36, spreadRad: 6.2 }, // Direct south behind Shrine!
      { ang: 2.08, rad: 25.8, spreadAng: 0.36, spreadRad: 6.0 }, // SW behind Shrine!
      { ang: 2.75, rad: 25.6, spreadAng: 0.34, spreadRad: 5.8 }, // West behind Pebble Pond!
      { ang: 3.12, rad: 27.4, spreadAng: 0.30, spreadRad: 5.5 }, // WNW behind Pebble Pond!
      { ang: 1.32, rad: 31.8, spreadAng: 0.32, spreadRad: 3.6 }, // Upper hillside tier behind Shrine
      { ang: -1.26, rad: 30.2, spreadAng: 0.20, spreadRad: 3.4 }, // Soft framing east of arch vista
      { ang: -1.88, rad: 30.2, spreadAng: 0.20, spreadRad: 3.4 }, // Soft framing west of arch vista
    ];

    const oakTintA = new THREE.Color(0xeaf5e2);
    const oakTintB = new THREE.Color(0xcde2c4);
    const pineTintA = new THREE.Color(0xdcf0e2);
    const pineTintB = new THREE.Color(0xb8d8c8);
    const cedarTintA = new THREE.Color(0xe2f4d8);
    const cedarTintB = new THREE.Color(0xbedec6);
    const birchTintA = new THREE.Color(0xfff0b8);
    const birchTintB = new THREE.Color(0xe6e4a0);
    const farCoolTint = new THREE.Color(0x9ec0ba);
    const barkWarm = new THREE.Color(0xf0e8dc);
    const barkMoss = new THREE.Color(0xc8d4c0);

    for (let attempt = 0; attempt < 720 && grovePlacements.length < targetGroveCount; attempt++) {
      const gc = groveCenters[attempt % groveCenters.length];
      const ang = gc.ang + (groveRng() - 0.5) * gc.spreadAng * 2.0;
      const dNorth = Math.abs(Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5)));
      if (dNorth < 0.20) continue; // Keep northern archway alpine skyline vista clear!

      const rad = THREE.MathUtils.clamp(
        gc.rad + (groveRng() - 0.5) * gc.spreadRad * 2.0,
        21.2,
        35.5,
      );
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;

      // Avoid colliding with foreground trees, cliffs, or previously placed grove trees
      let tooClose = false;
      for (const [fx, fz] of TREE_SPECS) {
        if (Math.hypot(tx - fx, tz - fz) < 3.4) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      for (const cs of cliffSpecs) {
        if (Math.hypot(tx - cs[0], tz - cs[1]) < cs[9] + 2.3) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      for (const gp of grovePlacements) {
        if (Math.hypot(tx - gp.x, tz - gp.z) < 2.55) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const surfaceY = evalVisibleSurfaceY(tx, tz);
      const distT = THREE.MathUtils.clamp((rad - 21.2) / 18.0, 0, 1);
      const baseSc = 0.86 + groveRng() * 0.48;
      // Natural ecological 4-species mix: higher ridges alternate Slender Spruce & Wind-Swept Cedar!
      const roll = groveRng();
      const species: TreeArchetype =
        rad > 30.0 && roll < 0.58
          ? roll < 0.30
            ? "pine"
            : "cedar"
          : roll < 0.32
            ? "oak"
            : roll < 0.54
              ? "pine"
              : roll < 0.76
                ? "cedar"
                : "birch";

      const cCol = new THREE.Color();
      if (species === "oak") cCol.copy(oakTintA).lerp(oakTintB, groveRng());
      else if (species === "pine") cCol.copy(pineTintA).lerp(pineTintB, groveRng());
      else if (species === "cedar") cCol.copy(cedarTintA).lerp(cedarTintB, groveRng());
      else cCol.copy(birchTintA).lerp(birchTintB, groveRng());
      cCol.lerp(farCoolTint, distT * 0.24);

      const bCol =
        species === "birch"
          ? new THREE.Color(0xf6f2ea).lerp(new THREE.Color(0xded9ce), groveRng() * 0.45)
          : barkWarm.clone().lerp(barkMoss, groveRng() * 0.65);

      const isConifer = species === "pine" || species === "cedar";
      const leanAmp = isConifer ? 0.14 : 0.09;
      const sxMult =
        species === "pine"
          ? 0.78 + groveRng() * 0.30
          : species === "cedar"
            ? 0.96 + groveRng() * 0.34
            : 0.88 + groveRng() * 0.28;
      const syMult =
        species === "pine"
          ? 0.96 + groveRng() * 0.38
          : species === "cedar"
            ? 0.82 + groveRng() * 0.34
            : 0.90 + groveRng() * 0.32;
      const szMult =
        species === "pine"
          ? 0.78 + groveRng() * 0.30
          : species === "cedar"
            ? 0.92 + groveRng() * 0.34
            : 0.88 + groveRng() * 0.28;

      grovePlacements.push({
        species,
        x: tx,
        y: surfaceY - 0.38, // Deeply seated so root buttresses grip slopes with zero floating!
        z: tz,
        rotX: (groveRng() - 0.5) * leanAmp,
        rotY: groveRng() * Math.PI * 2,
        rotZ: (groveRng() - 0.5) * leanAmp,
        sx: baseSc * sxMult,
        sy: baseSc * syMult,
        sz: baseSc * szMult,
        canopyColor: cCol,
        barkColor: bCol,
        rad,
      });

      // Tight core AO + elongated directional sun-cast hillside shadow pool under EVERY midground grove tree!
      const coreR = (species === "oak" ? 2.15 : species === "cedar" ? 2.18 : species === "pine" ? 1.82 : 1.65) * baseSc;
      const castL = (isConifer ? 3.45 : 2.85) * baseSc;
      addDirectionalTreeShadow(
        tx,
        tz,
        coreR,
        castL,
        coreR * 0.82,
        0.74 - distT * 0.14,
        0.54 - distT * 0.12,
        true,
      );

      // Cluster mossy dark-emerald understory shrubs around the closer midground grove trees
      if (rad < 34.0 && groveRng() < 0.64) {
        const sa = groveRng() * Math.PI * 2;
        const sd = 0.95 + groveRng() * 1.15;
        pushShrub(tx + Math.cos(sa) * sd, tz + Math.sin(sa) * sd, 0.98 + groveRng() * 0.58, true, false);
      }
    }

    const speciesPartsMap: Record<TreeArchetype, TreeSpeciesParts> = {
      oak: midOakParts,
      pine: alpinePineParts,
      cedar: windsweptCedarParts,
      birch: sunlitBirchParts,
    };

    totalGroveTriangles = 0;
    for (const spKey of ["oak", "pine", "cedar", "birch"] as TreeArchetype[]) {
      const list = grovePlacements.filter((gp) => gp.species === spKey);
      if (list.length === 0) continue;
      const parts = speciesPartsMap[spKey];
      totalGroveTriangles += Math.round(parts.triCount * list.length);

      const barkIm = new THREE.InstancedMesh(parts.barkGeo, parts.barkMat, list.length);
      barkIm.castShadow = false;
      barkIm.receiveShadow = true;
      const foliageIm = new THREE.InstancedMesh(parts.foliageGeo, parts.foliageMat, list.length);
      foliageIm.castShadow = false;
      foliageIm.receiveShadow = true;

      list.forEach((gp, idx) => {
        dummy.position.set(gp.x, gp.y, gp.z);
        dummy.rotation.set(gp.rotX, gp.rotY, gp.rotZ);
        dummy.scale.set(gp.sx, gp.sy, gp.sz);
        dummy.updateMatrix();
        barkIm.setMatrixAt(idx, dummy.matrix);
        foliageIm.setMatrixAt(idx, dummy.matrix);
        barkIm.setColorAt(idx, gp.barkColor);
        foliageIm.setColorAt(idx, gp.canopyColor);
      });
      barkIm.instanceMatrix.needsUpdate = true;
      foliageIm.instanceMatrix.needsUpdate = true;
      if (barkIm.instanceColor) barkIm.instanceColor.needsUpdate = true;
      if (foliageIm.instanceColor) foliageIm.instanceColor.needsUpdate = true;
      envPropsGroup.add(barkIm, foliageIm);
      midgroundGroveMeshes.push(barkIm, foliageIm);
    }

    // Glowing Amethyst Crystal Clusters + grounded AO contact shadows
    const crystalSpecs: [number, number, number, number][] = [
      [6.4, -12.6, 0.4, 1.18],
      [-1.5, -13.6, -0.6, 0.96],
      [11.2, -7.4, 1.3, 0.88],
      [-5.6, -5.8, 0.9, 0.72],
    ];
    for (const [cx, cz, ry, sc] of crystalSpecs) {
      placeProp(crystalTpl, cx, cz, ry, sc, -0.06, 0.72);
      addContactShadow(cx, cz, 1.18 * sc, 1.12 * sc, 0.76, ry);
      const cl = new THREE.PointLight(0xb25aff, 2.5, 8.2, 1.58);
      cl.position.set(cx, terrainHeight(cx, cz) + 0.95, cz);
      envPropsGroup.add(cl);
      pulsingLights.push({ light: cl, base: 2.5, phase: cx + cz, amp: 0.42 });
    }

    // Math-Locked Treasure Chests + grounded AO + subtle crisp warm sparkle motes (NO giant yellow blob!)
    for (const ch of chests) {
      const m = placeProp(chestTpl, ch.x, ch.z, -0.5, 1.05, -0.02, 0.72);
      if (m) ch.mesh = m;
      addContactShadow(ch.x, ch.z, 0.94, 0.82, 0.78, -0.5);

      const baseY = terrainHeight(ch.x, ch.z);
      // Small crisp central star-sparkle glint (~64% smaller & ~66% lower opacity than Wave E blob!)
      const bMat = new THREE.SpriteMaterial({
        map: starSparkTex,
        color: 0xffe694,
        transparent: true,
        opacity: ch.opened ? 0 : 0.30,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(bMat);
      sp.position.set(ch.x, baseY + 1.06, ch.z);
      sp.scale.set(0.34, 0.34, 1);
      sp.visible = !ch.opened;
      envPropsGroup.add(sp);
      ch.beacon = sp;

      // 4 tiny crisp orbiting warm sparkle motes drifting softly above each unopened chest
      const motes: {
        sprite: THREE.Sprite;
        angle: number;
        radius: number;
        baseY: number;
        speed: number;
        phase: number;
        baseScale: number;
      }[] = [];
      for (let k = 0; k < 4; k++) {
        const mMat = new THREE.SpriteMaterial({
          map: starSparkTex,
          color: k % 2 === 0 ? 0xfff0b0 : 0xffd268,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mote = new THREE.Sprite(mMat);
        const ms = 0.085 + (k % 3) * 0.022;
        mote.scale.set(ms, ms, 1);
        mote.visible = !ch.opened;
        mote.position.set(ch.x, baseY + 0.85 + k * 0.14, ch.z);
        envPropsGroup.add(mote);
        motes.push({
          sprite: mote,
          angle: (k / 4) * Math.PI * 2,
          radius: 0.26 + (k % 2) * 0.14,
          baseY: baseY + 0.72 + k * 0.14,
          speed: 0.95 + k * 0.22,
          phase: ch.x * 0.5 + k * 1.65,
          baseScale: ms,
        });
      }
      chestMotes.set(ch.id, motes);
    }

    // Commit all cliff-base & midground-grove shrubs + all contact shadows in one clean batch!
    shrubMesh.count = shrubPlaced;
    shrubMesh.instanceMatrix.needsUpdate = true;
    if (shrubMesh.instanceColor) shrubMesh.instanceColor.needsUpdate = true;
    flushContactShadows();
  }

  function markChestOpened(chestId: string) {
    const ch = chests.find((c) => c.id === chestId);
    if (!ch) return;
    ch.opened = true;
    if (ch.beacon) ch.beacon.visible = false;
    const motes = chestMotes.get(chestId);
    if (motes) {
      for (const m of motes) m.sprite.visible = false;
    }
  }

  function setBattlePropVisibility(hiddenBoxes: Array<{ x: number; z: number; r: number }>) {
    battleHiddenChestIds.clear();
    for (const ch of chests) {
      const hidden = hiddenBoxes.some(
        (b) => Math.hypot(ch.x - b.x, ch.z - b.z) <= b.r + 0.65,
      );
      if (hidden) battleHiddenChestIds.add(ch.id);
      if (ch.mesh) ch.mesh.visible = !hidden;
      const showSparkles = !hidden && !ch.opened;
      if (ch.beacon) ch.beacon.visible = showSparkles;
      const motes = chestMotes.get(ch.id);
      if (motes) {
        for (const mt of motes) mt.sprite.visible = showSparkles;
      }
    }
  }

  // 6. Painted Sky Dome with Luminous Atmospheric Horizon Glow, Layered Studio Ghibli Cumulus Cloud Banks & Dusk Stars
  const skyUniforms = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color("#1d2b4f") },
    uMid: { value: new THREE.Color("#96637d") },
    uHorizon: { value: new THREE.Color("#ffae68") },
    uGround: { value: new THREE.Color("#3a3748") },
    uMountain: { value: new THREE.Color("#635470") },
    uSunDir: { value: new THREE.Vector3(-17, 13.5, 12).normalize() },
    uSunColor: { value: new THREE.Color("#ffd08e") },
    uCloudColor: { value: new THREE.Color("#ffdcb0") },
    uCloudShadow: { value: new THREE.Color("#5c4a74") },
    uCloudRim: { value: new THREE.Color("#ff9b6a") },
    uStarIntensity: { value: 0.85 },
    uShowMountains: { value: 1.0 },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(150, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uMountain;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uCloudColor;
        uniform vec3 uCloudShadow;
        uniform vec3 uCloudRim;
        uniform float uStarIntensity;
        uniform float uShowMountains;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float hash31(vec3 p) {
          p = fract(p * vec3(123.34, 456.21, 789.18));
          p += dot(p, p.yzx + 45.32);
          return fract((p.x + p.y) * p.z);
        }

        float vNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float vNoise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          vec3 u = f * f * (3.0 - 2.0 * f);
          float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
          float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
          float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
          float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
          float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
          float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
          float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
          float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
          return mix(
            mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
            mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
            u.z
          );
        }

        float cloudFbm(vec2 p) {
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          float v = 0.0;
          float amp = 0.52;
          for (int i = 0; i < 4; i++) {
            v += amp * vNoise(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            amp *= 0.48;
          }
          return v;
        }

        float cloudFbm3(vec3 p) {
          float v = 0.0;
          float amp = 0.52;
          for (int i = 0; i < 4; i++) {
            v += amp * vNoise3(p);
            p = p * 2.04 + vec3(1.7, 9.2, 4.3);
            amp *= 0.48;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;
          vec3 sky;

          if (h >= -0.06) {
            float hPos = max(h, 0.0);
            float t1 = smoothstep(0.0, 0.24, hPos);
            float t2 = smoothstep(0.16, 0.74, hPos);
            sky = mix(uHorizon, uMid, t1);
            sky = mix(sky, uZenith, t2);

            // Rich luminous atmospheric horizon scattering + subtle soft azimuthal sky color variation
            // (warmer golden-aqua glow toward sun azimuth -> deeper serene cerulean/twilight indigo opposite sun!)
            vec3 sDir = normalize(uSunDir);
            float sDot = max(dot(dir, sDir), 0.0);
            vec2 dirHoriz = normalize(vec2(dir.x, dir.z) + vec2(0.0001));
            vec2 sunHoriz = normalize(vec2(sDir.x, sDir.z) + vec2(0.0001));
            float azAlign = dot(dirHoriz, sunHoriz); // -1 anti-solar .. +1 solar
            float azCross = dirHoriz.x * sunHoriz.y - dirHoriz.y * sunHoriz.x;
            float horizonBand = pow(1.0 - clamp(hPos, 0.0, 1.0), 3.8);
            float sunHorizonGlow = pow(max(azAlign, 0.0), 2.8) * horizonBand;
            float antiSunDeep = smoothstep(0.15, -0.85, azAlign) * smoothstep(0.04, 0.62, hPos);
            float sideTint = smoothstep(-0.6, 0.8, azCross) * smoothstep(0.02, 0.45, hPos) * (1.0 - smoothstep(0.50, 0.85, hPos));
            sky = mix(sky, sky * vec3(0.86, 0.92, 1.08), antiSunDeep * 0.28);
            sky = mix(sky, mix(uMid, uHorizon, 0.42) * vec3(0.96, 1.03, 1.05), sideTint * 0.16);
            sky = mix(sky, uHorizon * 1.18, horizonBand * 0.44);
            sky += uCloudRim * sunHorizonGlow * 0.28;

            if (uShowMountains > 0.5) {
              // Glowing sun / sunset halo disk
              float sunHalo = pow(sDot, 5.5) * 0.42 + pow(sDot, 32.0) * 0.55;
              float sunDisk = smoothstep(0.9962, 0.9988, sDot);
              sky += uSunColor * sunHalo;
              sky = mix(sky, mix(uSunColor, vec3(1.0, 0.99, 0.95), 0.68), sunDisk * 0.96);

              // Twinkling dusk stars in the upper zenith sky
              if (uStarIntensity > 0.01 && hPos > 0.14) {
                vec2 starUv = dir.xz / (hPos + 0.35) * 44.0;
                vec2 cell = floor(starUv);
                vec2 f = fract(starUv) - 0.5;
                float rnd = hash21(cell);
                if (rnd > 0.966) {
                  float dist = length(f - (vec2(hash21(cell + 1.3), hash21(cell + 7.1)) - 0.5) * 0.55);
                  float twinkle = 0.58 + 0.42 * sin(uTime * (2.2 + rnd * 3.5) + rnd * 62.0);
                  float star = smoothstep(0.14, 0.01, dist) * twinkle * smoothstep(0.14, 0.38, hPos);
                  sky += vec3(0.98, 0.95, 0.88) * star * uStarIntensity * 0.90;
                }
              }

              // 1. High windswept sunlit cirrus streaks drifting asymmetrically across upper dome
              vec2 cirrusUv = dir.xz / (hPos + 0.28) * vec2(0.82, 2.45) + vec2(uTime * 0.0045, uTime * 0.0018);
              float cirrusWarp = cloudFbm(cirrusUv * 0.72 + vec2(1.4, -0.9));
              float cirrusDens = cloudFbm(cirrusUv + vec2(cirrusWarp * 1.18, -cirrusWarp * 0.48));
              float cirrusGroup = smoothstep(0.32, 0.76, cloudFbm(dir.xz * 0.95 + vec2(2.3, -1.7)));
              float cirrusMask =
                smoothstep(0.54, 0.82, cirrusDens) *
                (0.45 + 0.55 * cirrusGroup) *
                smoothstep(0.15, 0.36, hPos) *
                (1.0 - smoothstep(0.70, 0.95, hPos));
              vec3 cirrusCol = mix(uCloudColor, uCloudRim, 0.34 + 0.40 * pow(sDot, 2.4));
              sky = mix(sky, cirrusCol, cirrusMask * 0.36);

              // 2. Asymmetrical billowing horizon cumulus towers (100% seamless 3D unit-direction FBM — ZERO atan seam!)
              float hLen = max(length(dir.xz), 0.0001);
              vec2 hDir = dir.xz / hLen;
              // Exact continuous 2nd & 3rd azimuthal harmonics from unit direction (hDir.x = cos, hDir.y = sin)
              float cos2a = hDir.x * hDir.x - hDir.y * hDir.y;
              float sin2a = 2.0 * hDir.x * hDir.y;
              float cos3a = 4.0 * hDir.x * hDir.x * hDir.x - 3.0 * hDir.x;
              float sin3a = 3.0 * hDir.y - 4.0 * hDir.y * hDir.y * hDir.y;
              float bankPresence = smoothstep(
                0.28,
                0.72,
                0.5 + 0.32 * (sin2a * 0.796 + cos2a * 0.605) + 0.24 * (cos3a * 0.219 + sin3a * 0.976)
              );
              float driftAng1 = uTime * 0.0036;
              float cD1 = cos(driftAng1);
              float sD1 = sin(driftAng1);
              vec2 hDrift1 = vec2(hDir.x * cD1 - hDir.y * sD1, hDir.x * sD1 + hDir.y * cD1);
              float driftAng2 = -uTime * 0.0052;
              float cD2 = cos(driftAng2);
              float sD2 = sin(driftAng2);
              vec2 hDrift2 = vec2(hDir.x * cD2 - hDir.y * sD2, hDir.x * sD2 + hDir.y * cD2);
              float bankBillow = cloudFbm3(vec3(hDrift1 * 2.95, hPos * 5.0));
              float bankFine = cloudFbm3(vec3(hDrift2 * 6.0, hPos * 12.6));
              float bankTop = (0.11 + bankPresence * 0.09) + bankBillow * (0.18 + bankPresence * 0.12) + bankFine * 0.055;
              float bankBase = 0.032 + bankBillow * 0.026;
              float bankShape =
                smoothstep(bankBase - 0.018, bankBase + 0.022, hPos) *
                (1.0 - smoothstep(bankTop - 0.040, bankTop + 0.016, hPos)) *
                (0.38 + 0.62 * bankPresence);
              float bankElev = clamp((hPos - bankBase) / max(0.05, bankTop - bankBase), 0.0, 1.0);
              float bankPuff = smoothstep(0.26, 0.82, bankElev * 0.74 + bankFine * 0.44);
              vec3 bankCol = mix(uCloudShadow, uCloudColor, bankPuff);
              float bankRim = smoothstep(0.58, 0.96, bankElev) * (0.48 + 0.52 * pow(sDot, 1.7));
              bankCol = mix(bankCol, uCloudRim, bankRim * 0.76);
              bankCol += uSunColor * pow(sDot, 4.8) * (0.28 + 0.38 * bankElev);
              sky = mix(sky, bankCol, bankShape * 0.78);

              // 3. Mid-sky asymmetrical Studio Ghibli sunlit cumulus formations (grand clustered clouds + open clear-sky bays!)
              vec2 cloudPlane = dir.xz / (hPos + 0.19);
              vec2 driftMain = cloudPlane * 0.58 + vec2(uTime * 0.0082, uTime * 0.0030);
              float cloudGroupMask = smoothstep(0.30, 0.74, cloudFbm(cloudPlane * 0.24 + vec2(-1.8, 2.6) + vec2(uTime * 0.003, 0.0)));
              float warp = cloudFbm(driftMain * 0.88 + vec2(3.1, -2.4));
              float cDens = cloudFbm(driftMain + vec2(warp * 0.68, -warp * 0.44));
              float cDetail = cloudFbm(driftMain * 2.15 - vec2(warp * 0.35, warp * 0.48));
              float cSculpted = cDens * 0.78 + cDetail * 0.22;
              // Sample toward sun for painterly vertical self-shadowing (luminous sunlit tops vs cool shaded bellies!)
              vec2 sunStep = normalize(sDir.xz + vec2(0.0001)) * 0.17;
              float cSunSample = cloudFbm(driftMain + sunStep + vec2(warp * 0.68, -warp * 0.44));
              float cloudFade = smoothstep(0.05, 0.16, hPos) * (1.0 - smoothstep(0.66, 0.92, hPos));
              float threshLow = mix(0.58, 0.44, cloudGroupMask);
              float threshHigh = threshLow + 0.20;
              float cloudMask = smoothstep(threshLow, threshHigh, cSculpted) * cloudFade;
              float crestLit = clamp(0.46 + (cDens - cSunSample) * 3.1 + sDot * 0.30 + (cDetail - 0.5) * 0.28, 0.0, 1.0);
              vec3 cCol = mix(uCloudShadow, uCloudColor, smoothstep(0.22, 0.80, crestLit));
              // Backlit silver-gold (meadow) / warm coral-amber (dusk) cloud rim along sunlit billow crests
              float edgeRim = smoothstep(threshLow, threshLow + 0.14, cSculpted) * (1.0 - smoothstep(threshHigh - 0.03, threshHigh + 0.12, cSculpted));
              float rimFactor = clamp(edgeRim * (0.68 + 0.85 * pow(sDot, 2.1)) + smoothstep(0.70, 0.94, crestLit) * 0.48, 0.0, 1.0);
              cCol = mix(cCol, uCloudRim, rimFactor * 0.68);
              cCol += uSunColor * pow(sDot, 5.5) * (0.34 + 0.38 * edgeRim);
              sky = mix(sky, cCol, cloudMask * 0.86);
            }

            // Soft horizon-to-ground skirt only below y = 0
            if (h < 0.0) {
              sky = mix(sky, mix(uHorizon, uGround, 0.35), smoothstep(0.0, -0.06, h));
            }
          } else {
            sky = mix(mix(uHorizon, uGround, 0.35), uGround, clamp((-h - 0.06) * 3.5, 0.0, 1.0));
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    }),
  );
  scene.add(skyDome);

  // 7. Real-Time Lighting Rig (Dominant Sculpted Sun + Balanced Cool Shadow Fill + Tight ±14.5 Texel-Snapped Shadows!)
  const hemiLight = new THREE.HemisphereLight(0x7e96c6, 0x25303b, 0.48);
  scene.add(hemiLight);

  const SHADOW_FRUSTUM_HALF = 14.5;
  const SHADOW_MAP_SIZE = 2048;
  const sunLight = new THREE.DirectionalLight(0xffc97c, 2.2);
  sunLight.position.set(-17, 13.5, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 62;
  sunLight.shadow.camera.left = -SHADOW_FRUSTUM_HALF;
  sunLight.shadow.camera.right = SHADOW_FRUSTUM_HALF;
  sunLight.shadow.camera.top = SHADOW_FRUSTUM_HALF;
  sunLight.shadow.camera.bottom = -SHADOW_FRUSTUM_HALF;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.024;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x8ac4e2, 0.66);
  rimLight.position.set(11, 8, -12);
  scene.add(rimLight);

  // Subtle shadow-side cool contrast bounce (kept restrained so sunlit tops & shaded faces separate cleanly!)
  const bounceLight = new THREE.DirectionalLight(0x4c6288, 0.24);
  bounceLight.position.set(15, 5.2, -13);
  scene.add(bounceLight);

  const currentSunOffset = new THREE.Vector3(-17, 13.5, 12);
  const _shadowSunDir = new THREE.Vector3();
  const _shadowRight = new THREE.Vector3();
  const _shadowUp = new THREE.Vector3();
  const _shadowWorldUp = new THREE.Vector3(0, 1, 0);
  const _shadowFocus = new THREE.Vector3();
  const _shadowSnapped = new THREE.Vector3();
  let lastShadowFocusX = 0;
  let lastShadowFocusZ = 0;

  function updateShadowFocus(x: number, z: number) {
    lastShadowFocusX = x;
    lastShadowFocusZ = z;
    const focusY = currentMood === "slateStudio" ? 0 : terrainHeight(x, z);
    _shadowFocus.set(x, focusY, z);

    // Texel-snap focus point in light view space so tight ±14.5 shadows stay rock-steady with zero edge shimmer
    _shadowSunDir.copy(currentSunOffset).normalize();
    _shadowRight.crossVectors(_shadowWorldUp, _shadowSunDir).normalize();
    _shadowUp.crossVectors(_shadowSunDir, _shadowRight).normalize();

    const texelWorld = (SHADOW_FRUSTUM_HALF * 2) / SHADOW_MAP_SIZE;
    const projR = Math.round(_shadowFocus.dot(_shadowRight) / texelWorld) * texelWorld;
    const projU = Math.round(_shadowFocus.dot(_shadowUp) / texelWorld) * texelWorld;
    const projD = _shadowFocus.dot(_shadowSunDir);

    _shadowSnapped
      .copy(_shadowRight)
      .multiplyScalar(projR)
      .addScaledVector(_shadowUp, projU)
      .addScaledVector(_shadowSunDir, projD);

    sunLight.target.position.copy(_shadowSnapped);
    sunLight.position.copy(_shadowSnapped).add(currentSunOffset);
    sunLight.target.updateMatrixWorld();
  }

  let pondRenderFrameParity = 0;
  let pondBuffersDirty = true;
  let pondRefractDirty = true;
  const _lastPondCamPos = new THREE.Vector3(999, 999, 999);
  const _lastPondLookDir = new THREE.Vector3(0, 0, -1);
  const _curPondCamPos = new THREE.Vector3();
  const _curPondLookDir = new THREE.Vector3();

  function renderPondReflection(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
  ) {
    const resetSkippedStats = () => {
      lastPondPassStats.reflectionCalls = 0;
      lastPondPassStats.reflectionTris = 0;
      lastPondPassStats.refractionCalls = 0;
      lastPondPassStats.refractionTris = 0;
      lastPondPassStats.skipped = true;
    };

    if (currentMood === "slateStudio" || !envPropsGroup.visible) {
      waterUniforms.uHasPlanarReflect.value = 0.0;
      waterUniforms.uHasRefract.value = 0.0;
      pondBuffersDirty = true;
      pondRefractDirty = true;
      resetSkippedStats();
      return;
    }
    const distToPond = Math.hypot(
      camera.position.x - POND_CENTER.x,
      camera.position.z - POND_CENTER.z,
    );
    if (distToPond > 32.0) {
      waterUniforms.uHasPlanarReflect.value = 0.0;
      waterUniforms.uHasRefract.value = 0.0;
      pondBuffersDirty = true;
      pondRefractDirty = true;
      resetSkippedStats();
      return;
    }

    camera.updateMatrixWorld();
    camera.getWorldPosition(_curPondCamPos);
    camera.getWorldDirection(_curPondLookDir);

    // Skip planar reflection pass cleanly whenever Pebble Pond is behind the camera to save GPU work!
    const toPondX = POND_CENTER.x - _curPondCamPos.x;
    const toPondZ = POND_CENTER.z - _curPondCamPos.z;
    const toPondLen = Math.hypot(toPondX, toPondZ) || 1;
    const facingDot = (_curPondLookDir.x * toPondX + _curPondLookDir.z * toPondZ) / toPondLen;
    if (facingDot < -0.25 && distToPond > 8.0) {
      waterUniforms.uHasPlanarReflect.value = 0.0;
      waterUniforms.uHasRefract.value = 0.0;
      pondBuffersDirty = true;
      pondRefractDirty = true;
      resetSkippedStats();
      return;
    }

    // Detect camera teleport / large cut so both buffers populate cleanly on the very first frame
    const camJumped =
      _curPondCamPos.distanceToSquared(_lastPondCamPos) > 1.44 ||
      _curPondLookDir.dot(_lastPondLookDir) < 0.94;
    if (camJumped) {
      pondBuffersDirty = true;
      pondRefractDirty = true;
    }
    _lastPondCamPos.copy(_curPondCamPos);
    _lastPondLookDir.copy(_curPondLookDir);

    const wantRefract = distToPond < 14.0;
    if (!wantRefract) {
      waterUniforms.uHasRefract.value = 0.0;
      pondRefractDirty = true;
    } else {
      waterUniforms.uHasRefract.value = THREE.MathUtils.clamp((14.0 - distToPond) / 3.0, 0, 1);
    }
    waterUniforms.uHasPlanarReflect.value = THREE.MathUtils.clamp((32.0 - distToPond) / 6.0, 0, 1);

    // Alternating frame parity cuts per-frame pond GPU passes in HALF while keeping the initial/mood-change/cut frame 100% populated!
    const isEven = (pondRenderFrameParity & 1) === 0;
    pondRenderFrameParity++;
    const doReflect = pondBuffersDirty || isEven;
    const doRefract = wantRefract && (pondBuffersDirty || pondRefractDirty || !isEven);

    if (!doReflect && !doRefract) {
      lastPondPassStats.reflectionCalls = 0;
      lastPondPassStats.reflectionTris = 0;
      lastPondPassStats.refractionCalls = 0;
      lastPondPassStats.refractionTris = 0;
      lastPondPassStats.skipped = false;
      return;
    }

    const prevTarget = renderer.getRenderTarget();
    const prevXrEnabled = renderer.xr.enabled;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;

    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    pondMesh.visible = false;

    // Hide small ground-level & non-contributing meshes during pond reflection/refraction passes!
    // Keeps foreground trees, midground groves, cliffs, shoreline boulders, reeds, lily pads, creatures, archway & sky crisp!
    grassMesh.visible = false;
    cloverMesh.visible = false;
    plumeMesh.visible = false;
    flowerMesh.visible = false;
    fernMesh.visible = false;
    contactShadowInst.visible = false;
    canopyShadowInst.visible = false;
    canopyMassMesh.visible = false;
    canopyBroadleafMesh.visible = false;
    fireflyMesh.visible = false;
    stepStoneMesh.visible = false;
    cairnsMesh.visible = false;
    fallenLogsMesh.visible = false;
    fallenLogShelvesMesh.visible = false;
    if (edgeOutcropsMesh) edgeOutcropsMesh.visible = false;
    if (vineInstMesh) vineInstMesh.visible = false;
    for (const h of lanternHalos) h.visible = false;
    for (const ch of chests) {
      if (ch.beacon) ch.beacon.visible = false;
      const motes = chestMotes.get(ch.id);
      if (motes) for (const mt of motes) mt.sprite.visible = false;
    }

    lastPondPassStats.reflectionCalls = 0;
    lastPondPassStats.reflectionTris = 0;
    lastPondPassStats.refractionCalls = 0;
    lastPondPassStats.refractionTris = 0;

    if (doReflect) {
      // Mirror virtual camera across horizontal water plane y = POND_WATER_Y
      _reflCamPos.copy(_curPondCamPos);
      _reflLookDir.copy(_curPondLookDir);
      _reflCamPos.y = 2.0 * POND_WATER_Y - _reflCamPos.y;
      _reflLookDir.y = -_reflLookDir.y;
      _reflTarget.copy(_reflCamPos).add(_reflLookDir);

      reflectCam.fov = camera.fov;
      reflectCam.aspect = camera.aspect;
      reflectCam.near = camera.near;
      reflectCam.far = camera.far;
      reflectCam.up.set(0, 1, 0);
      reflectCam.position.copy(_reflCamPos);
      reflectCam.lookAt(_reflTarget);
      reflectCam.updateProjectionMatrix();
      reflectCam.updateMatrixWorld(true);

      // Update world-to-reflection-UV projection matrix strictly when pondReflectRT is updated!
      waterUniforms.uReflectMatrix.value
        .copy(reflectBiasMatrix)
        .multiply(reflectCam.projectionMatrix)
        .multiply(reflectCam.matrixWorldInverse);

      submergedCobblesGroup.visible = false;
      const rCallsBefore = renderer.info.autoReset ? 0 : renderer.info.render.calls;
      const rTrisBefore = renderer.info.autoReset ? 0 : renderer.info.render.triangles;
      renderer.setRenderTarget(pondReflectRT);
      renderer.clear();
      renderer.render(scene, reflectCam);
      lastPondPassStats.reflectionCalls = Math.max(0, renderer.info.render.calls - rCallsBefore);
      lastPondPassStats.reflectionTris = Math.max(0, renderer.info.render.triangles - rTrisBefore);
    }

    // Lean 256×192 underwater scene refraction capture (ONLY when distToPond < 14m!)
    // Keeps submergedCobblesGroup, terrain, shoreline boulders, reeds, lily pads & wading creatures visible;
    // skips distant horizon rings & midground groves that never refract through the pond basin!
    if (doRefract) {
      submergedCobblesGroup.visible = true;
      foothillMesh.visible = false;
      midRidgeMesh.visible = false;
      farMountainMesh.visible = false;
      for (const gm of midgroundGroveMeshes) gm.visible = false;

      const fCallsBefore = renderer.info.autoReset ? 0 : renderer.info.render.calls;
      const fTrisBefore = renderer.info.autoReset ? 0 : renderer.info.render.triangles;
      renderer.setRenderTarget(pondRefractRT);
      renderer.clear();
      renderer.render(scene, camera);
      lastPondPassStats.refractionCalls = Math.max(0, renderer.info.render.calls - fCallsBefore);
      lastPondPassStats.refractionTris = Math.max(0, renderer.info.render.triangles - fTrisBefore);

      foothillMesh.visible = true;
      midRidgeMesh.visible = true;
      farMountainMesh.visible = true;
      for (const gm of midgroundGroveMeshes) gm.visible = true;
      pondRefractDirty = false;
    }

    pondBuffersDirty = false;
    lastPondPassStats.skipped = false;

    pondMesh.visible = true;
    submergedCobblesGroup.visible = true;
    grassMesh.visible = true;
    cloverMesh.visible = true;
    plumeMesh.visible = true;
    flowerMesh.visible = true;
    fernMesh.visible = true;
    contactShadowInst.visible = true;
    canopyShadowInst.visible = true;
    canopyMassMesh.visible = true;
    canopyBroadleafMesh.visible = true;
    fireflyMesh.visible = true;
    stepStoneMesh.visible = true;
    cairnsMesh.visible = true;
    fallenLogsMesh.visible = true;
    fallenLogShelvesMesh.visible = true;
    if (edgeOutcropsMesh) edgeOutcropsMesh.visible = true;
    if (vineInstMesh) vineInstMesh.visible = true;
    for (const h of lanternHalos) h.visible = true;
    for (const ch of chests) {
      const showSparkles = !ch.opened && !battleHiddenChestIds.has(ch.id);
      if (ch.beacon) ch.beacon.visible = showSparkles;
      const motes = chestMotes.get(ch.id);
      if (motes) for (const mt of motes) mt.sprite.visible = showSparkles;
    }
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    renderer.xr.enabled = prevXrEnabled;
    renderer.setRenderTarget(prevTarget);
  }

  const MOODS: Record<
    WorldMood,
    {
      zenith: string;
      mid: string;
      horizon: string;
      ground: string;
      mountain: string;
      cloudColor: string;
      cloudShadow: string;
      cloudRim: string;
      starIntensity: number;
      showMountains: number;
      fogColor: string;
      fogDensity: number;
      sunPos: [number, number, number];
      sunColor: string;
      sunIntensity: number;
      hemiSky: string;
      hemiGround: string;
      hemiIntensity: number;
      rimColor: string;
      rimIntensity: number;
      bounceColor: string;
      bounceIntensity: number;
      indirectCol: string;
      rimBounceCol: string;
      waterDeep: string;
      waterShallow: string;
      foothillTint: string;
      midRidgeTint: string;
      farMountainTint: string;
      horizonHaze: string;
      horizonSunRim: string;
      showEnv: boolean;
    }
  > = {
    inkwellDusk: {
      zenith: "#1c2a4d",
      mid: "#96647e",
      horizon: "#ffae68",
      ground: "#353345",
      mountain: "#584f6c",
      cloudColor: "#ffe0b4",
      cloudShadow: "#5c4a74",
      cloudRim: "#ff9b64",
      starIntensity: 0.90,
      showMountains: 1.0,
      fogColor: "#635a70",
      fogDensity: 0.0068,
      sunPos: [-17, 13.5, 12],
      sunColor: "#ffc97c",
      sunIntensity: 2.38,
      hemiSky: "#849ed0",
      hemiGround: "#24313b",
      hemiIntensity: 0.52,
      rimColor: "#8ac4e2",
      rimIntensity: 0.66,
      bounceColor: "#5a74a4",
      bounceIntensity: 0.30,
      indirectCol: "#5a76aa",
      rimBounceCol: "#ffbe80",
      waterDeep: "#0e3743",
      waterShallow: "#3e8b8a",
      foothillTint: "#cec6b4",
      midRidgeTint: "#aba0bc",
      farMountainTint: "#9f94b6",
      horizonHaze: "#88738e",
      horizonSunRim: "#ffb36e",
      showEnv: true,
    },
    sunlitMeadow: {
      zenith: "#226ec7",
      mid: "#5caee8",
      horizon: "#d6f0fb",
      ground: "#5f7a58",
      mountain: "#6a95b4",
      cloudColor: "#ffffff",
      cloudShadow: "#8fb4dc",
      cloudRim: "#fff8df",
      starIntensity: 0.0,
      showMountains: 1.0,
      fogColor: "#aad4ee",
      fogDensity: 0.0046,
      sunPos: [-16, 17.5, 11],
      sunColor: "#ffefc8",
      sunIntensity: 3.12,
      hemiSky: "#72aee2",
      hemiGround: "#1c3327",
      hemiIntensity: 0.44,
      rimColor: "#c2e0ff",
      rimIntensity: 0.36,
      bounceColor: "#3e6c78",
      bounceIntensity: 0.16,
      indirectCol: "#5b89a8",
      rimBounceCol: "#fff2c6",
      waterDeep: "#0f4e60",
      waterShallow: "#4ab0ac",
      foothillTint: "#c8dcc2",
      midRidgeTint: "#9fc4d4",
      farMountainTint: "#9ab9d8",
      horizonHaze: "#9ec9e4",
      horizonSunRim: "#fff0c4",
      showEnv: true,
    },
    slateStudio: {
      zenith: "#1e3034",
      mid: "#294045",
      horizon: "#355156",
      ground: "#1a292c",
      mountain: "#24383c",
      cloudColor: "#446268",
      cloudShadow: "#25393e",
      cloudRim: "#5c7d84",
      starIntensity: 0.0,
      showMountains: 0.0,
      fogColor: "#293f43",
      fogDensity: 0.006,
      sunPos: [-12, 18, 12],
      sunColor: "#fff1dc",
      sunIntensity: 2.8,
      hemiSky: "#b4d6da",
      hemiGround: "#29383a",
      hemiIntensity: 1.25,
      rimColor: "#a2dce2",
      rimIntensity: 1.55,
      bounceColor: "#6ca6ae",
      bounceIntensity: 0.65,
      indirectCol: "#5a8c96",
      rimBounceCol: "#b4e6ea",
      waterDeep: "#123842",
      waterShallow: "#35787c",
      foothillTint: "#ffffff",
      midRidgeTint: "#ffffff",
      farMountainTint: "#ffffff",
      horizonHaze: "#293f43",
      horizonSunRim: "#fff1dc",
      showEnv: false,
    },
  };

  let currentMood: WorldMood = "inkwellDusk";

  function setMood(moodKey: WorldMood) {
    currentMood = moodKey;
    const m = MOODS[moodKey] ?? MOODS.inkwellDusk;
    currentSunOffset.set(m.sunPos[0], m.sunPos[1], m.sunPos[2]);
    const sunDirNorm = currentSunOffset.clone().normalize();

    skyUniforms.uZenith.value.set(m.zenith);
    skyUniforms.uMid.value.set(m.mid);
    skyUniforms.uHorizon.value.set(m.horizon);
    skyUniforms.uGround.value.set(m.ground);
    skyUniforms.uMountain.value.set(m.mountain);
    skyUniforms.uCloudColor.value.set(m.cloudColor);
    skyUniforms.uCloudShadow.value.set(m.cloudShadow);
    skyUniforms.uCloudRim.value.set(m.cloudRim);
    skyUniforms.uStarIntensity.value = m.starIntensity;
    skyUniforms.uShowMountains.value = m.showMountains;
    skyUniforms.uSunDir.value.copy(sunDirNorm);
    skyUniforms.uSunColor.value.set(m.sunColor);

    // Sync subtle cool-indigo/warm-dusk indirect bounce & rim separation on woodland trees & stratified crags
    woodlandMoodUniforms.uIndirectCol.value.set(m.indirectCol);
    woodlandMoodUniforms.uRimCol.value.set(m.rimBounceCol);
    woodlandMoodUniforms.uSunDir.value.copy(sunDirNorm);

    // Sync mood-aware reflections, water tint & fog on Pebble Pond water shader
    waterUniforms.uSkyZenith.value.set(m.zenith);
    waterUniforms.uSkyHorizon.value.set(m.horizon);
    waterUniforms.uSunColor.value.set(m.sunColor);
    waterUniforms.uSunDir.value.copy(sunDirNorm);
    waterUniforms.uWaterDeep.value.set(m.waterDeep);
    waterUniforms.uWaterShallow.value.set(m.waterShallow);
    waterUniforms.uFogColor.value.set(m.fogColor);
    waterUniforms.uFogDensity.value = m.fogDensity;

    // Sync layered atmospheric haze & sunlit crest highlights across the 3 horizon mountain bands & canopy ridges
    foothillMat.color.set(m.foothillTint);
    midRidgeMat.color.set(m.midRidgeTint);
    farMountainMat.color.set(m.farMountainTint);
    canopyMassMat.color.set(m.foothillTint);
    horizonUniforms.uHazeColor.value.set(m.horizonHaze);
    horizonUniforms.uSunRimColor.value.set(m.horizonSunRim);
    horizonUniforms.uSunDir.value.copy(sunDirNorm);

    scene.fog = new THREE.FogExp2(m.fogColor, m.fogDensity);
    sunLight.color.set(m.sunColor);
    sunLight.intensity = m.sunIntensity;
    hemiLight.color.set(m.hemiSky);
    hemiLight.groundColor.set(m.hemiGround);
    hemiLight.intensity = m.hemiIntensity;
    rimLight.color.set(m.rimColor);
    rimLight.intensity = m.rimIntensity;
    bounceLight.color.set(m.bounceColor);
    bounceLight.intensity = m.bounceIntensity;
    envPropsGroup.visible = m.showEnv;
    studioStageGroup.visible = !m.showEnv;

    // Deepen cool-emerald tree-understory shade contrast cleanly in Sunlit Meadow daylight!
    if (moodKey === "sunlitMeadow") {
      canopyShadowUniforms.uShadeBoost.value = 1.24;
      canopyShadowUniforms.uShadeTint.value.set("#0b241d");
    } else {
      canopyShadowUniforms.uShadeBoost.value = 1.04;
      canopyShadowUniforms.uShadeTint.value.set("#11211c");
    }

    pondBuffersDirty = true;
    pondRefractDirty = true;
    updateShadowFocus(lastShadowFocusX, lastShadowFocusZ);
  }

  function setEnvironmentMap(tex: THREE.Texture | null) {
    activeEnvMap = tex;
    scene.environment = tex;
    const enabled = Boolean(tex);
    waterUniforms.uEnvStrength.value = enabled ? 1.0 : 0.85;
    tuneEnvMapOnObject(envPropsGroup, enabled);
    tuneEnvMapOnObject(studioStageGroup, enabled);
  }

  setMood("inkwellDusk");

  let hasExplicitWaterActors = false;
  // Motion-coupled per-slot wading & footstep-cadence ripple state:
  // - Grounded moving actors in/near water (!airborne && pondDist <= 1.08) update (lastContactX, lastContactZ) and emit ripples.
  // - Airborne actors OR actors on dry land (pondDist > 1.08) FREEZE shader position (uWaterActor.xy) at (lastContactX, lastContactZ)
  //   while their wake smoothly decays to 0.0 (ZERO wake following airborne/dry-land players!).
  const waterRippleStates = [0, 1, 2, 3].map(() => ({
    x: 99,
    z: 99,
    lastContactX: 99,
    lastContactZ: 99,
    hasContact: false,
    prevX: 99,
    prevZ: 99,
    targetStrength: 0,
    currentStrength: 0,
    targetSpeed: 0,
    currentSpeed: 0,
    airborne: false,
    inWater: false,
    stepPhase: 0.65,
    footSide: 1,
    prevFallbackX: 99,
    prevFallbackZ: 99,
    hasFallbackPrev: false,
  }));

  const footstepPulses = [0, 1, 2, 3].map(() => ({
    x: 99,
    z: 99,
    age: 9.0,
    strength: 0.0,
  }));
  let nextFootstepPulseIdx = 0;

  function emitFootstepRipplePulse(x: number, z: number, strength: number) {
    const idx = nextFootstepPulseIdx;
    const slot = footstepPulses[idx];
    nextFootstepPulseIdx = (nextFootstepPulseIdx + 1) % footstepPulses.length;
    slot.x = x;
    slot.z = z;
    slot.age = 0.0;
    slot.strength = THREE.MathUtils.clamp(strength, 0.15, 1.45);
    waterPulseSlots[idx].set(slot.x, slot.z, slot.age, slot.strength);
  }

  function triggerWaterSplashRipple(x: number, z: number, strength = 1.0): boolean {
    const pd = pondNormalizedDist(x, z).organic;
    if (pd > 1.04) return false;
    const proximity = Math.max(0.45, 1.0 - THREE.MathUtils.smoothstep(pd, 0.86, 1.04));
    emitFootstepRipplePulse(x, z, THREE.MathUtils.clamp(strength * proximity * 1.15, 0.28, 1.45));
    return true;
  }

  function getWaterRippleDebugState(): {
    activeRipplePulses: number;
    maxStrength: number;
    actorSlots: Array<{ x: number; z: number; strength: number; airborne: boolean }>;
  } {
    let activeRipplePulses = 0;
    let maxStrength = 0;
    for (let i = 0; i < footstepPulses.length; i++) {
      const p = footstepPulses[i];
      if (p.strength > 0.004 && p.age >= 0.0 && p.age < 1.45) {
        activeRipplePulses++;
        if (p.strength > maxStrength) maxStrength = p.strength;
      }
    }
    const actorSlots: Array<{ x: number; z: number; strength: number; airborne: boolean }> = [];
    for (let i = 0; i < waterRippleStates.length; i++) {
      const st = waterRippleStates[i];
      if (st.currentStrength > maxStrength) maxStrength = st.currentStrength;
      actorSlots.push({
        x: waterActorSlots[i].x,
        z: waterActorSlots[i].y,
        strength: st.currentStrength,
        airborne: st.airborne,
      });
    }
    return { activeRipplePulses, maxStrength, actorSlots };
  }

  function setWaterActors(
    actors: Array<{ x: number; z: number; speed: number; airborne?: boolean }>,
  ) {
    hasExplicitWaterActors = true;
    // Preserve stable 1-to-1 slot identity (0=player, 1=partner, 2..3=wilds) so a jumping or dry-land actor's
    // fading wake stays strictly anchored at its (lastContactX, lastContactZ) without slot-swap drift!
    for (let i = 0; i < 4; i++) {
      const st = waterRippleStates[i];
      const a = actors[i];
      if (!a) {
        st.targetStrength = 0;
        st.targetSpeed = 0;
        st.airborne = false;
        st.inWater = false;
        continue;
      }
      const pd = pondNormalizedDist(a.x, a.z).organic;
      const isAirborne = Boolean(a.airborne);
      const inWater = !isAirborne && pd <= 1.08;
      st.airborne = isAirborne;
      st.inWater = inWater;

      if (inWater) {
        st.lastContactX = a.x;
        st.lastContactZ = a.z;
        st.hasContact = true;
        st.x = a.x;
        st.z = a.z;
        const spd = THREE.MathUtils.clamp(a.speed, 0, 6);
        if (spd <= 0.12) {
          st.targetStrength = 0;
          st.targetSpeed = 0;
        } else {
          const proximity = 1.0 - THREE.MathUtils.smoothstep(pd, 0.84, 1.12);
          const motionFactor = THREE.MathUtils.smoothstep(spd, 0.12, 0.85);
          st.targetStrength =
            proximity * motionFactor * THREE.MathUtils.clamp(0.48 + spd * 0.25, 0.0, 1.30);
          st.targetSpeed = Math.min(spd, 2.5);
        }
      } else {
        // Freeze (lastContactX, lastContactZ) while airborne or on dry land as existing wake decays to 0!
        st.targetStrength = 0;
        st.targetSpeed = 0;
      }
    }
  }

  function setActorPositions(
    p0?: THREE.Vector3,
    p1?: THREE.Vector3,
    p2?: THREE.Vector3,
    p3?: THREE.Vector3,
  ) {
    if (p0) grassUniforms.uActor0.value.copy(p0);
    if (p1) grassUniforms.uActor1.value.copy(p1);
    if (p2) grassUniforms.uActor2.value.copy(p2);
    if (p3) grassUniforms.uActor3.value.copy(p3);

    // Motion-coupled fallback if caller has not invoked setWaterActors directly
    if (!hasExplicitWaterActors) {
      const pts = [p0, p1, p2, p3];
      for (let i = 0; i < 4; i++) {
        const pt = pts[i];
        const st = waterRippleStates[i];
        if (pt) {
          const moved = st.hasFallbackPrev
            ? Math.hypot(pt.x - st.prevFallbackX, pt.z - st.prevFallbackZ)
            : 0;
          st.prevFallbackX = pt.x;
          st.prevFallbackZ = pt.z;
          st.hasFallbackPrev = true;
          const estSpeed = moved / 0.016;
          const pd = pondNormalizedDist(pt.x, pt.z).organic;
          if (pd <= 1.08) {
            st.inWater = true;
            st.airborne = false;
            st.lastContactX = pt.x;
            st.lastContactZ = pt.z;
            st.hasContact = true;
            st.x = pt.x;
            st.z = pt.z;
            if (estSpeed > 0.15) {
              const prox = 1.0 - THREE.MathUtils.smoothstep(pd, 0.84, 1.12);
              const motion = THREE.MathUtils.smoothstep(estSpeed, 0.15, 0.85);
              st.targetStrength = prox * motion * 0.72;
              st.targetSpeed = Math.min(estSpeed, 2.2);
            } else {
              st.targetStrength = 0;
              st.targetSpeed = 0;
            }
          } else {
            st.inWater = false;
            st.targetStrength = 0;
            st.targetSpeed = 0;
          }
        } else {
          st.inWater = false;
          st.targetStrength = 0;
          st.targetSpeed = 0;
          st.hasFallbackPrev = false;
        }
      }
    }
  }

  function triggerGrassBlast(
    posVec: THREE.Vector3,
    strength = 1.0,
    opts?: GrassBlastOptions,
  ) {
    const element = opts?.element;
    grassUniforms.uWake.value.set(
      opts?.trailLength ?? 0,
      0,
      element === "fire" ? 1 : element === "water" ? 2 : element === "starlight" ? 3 : 0,
    );
    grassUniforms.uBlastOrigin.value.copy(posVec);
    grassUniforms.uBlastStrength.value = Math.max(grassUniforms.uBlastStrength.value * 0.5, strength);
    const dx = opts?.dirX ?? 1;
    const dz = opts?.dirZ ?? 0;
    const len = Math.hypot(dx, dz) || 1;
    grassUniforms.uBlastDir.value.set(dx / len, dz / len);
    grassUniforms.uBlastRadial.value = opts?.radial === false ? 0.0 : 1.0;
    grassUniforms.uBlastTint.value.setHex(opts?.tintHex ?? 0x99cc66);
  }

  function resolveWorldPosition(
    posVec: THREE.Vector3,
    radius = 0.55,
  ): THREE.Vector3 {
    // Keep smoothly inside Inkwell Valley bowl
    const dist = Math.hypot(posVec.x, posVec.z);
    const maxR = 19.6;
    if (dist > maxR) {
      const s = maxR / dist;
      posVec.x *= s;
      posVec.z *= s;
    }

    // Keep out of deep pond water (wade smoothly to organic shore edge)
    const contour = pondContourScale(posVec.x, posVec.z);
    const pdx = (posVec.x - POND_CENTER.x) / (POND_CENTER.rx * 0.84 * contour);
    const pdz = (posVec.z - POND_CENTER.z) / (POND_CENTER.rz * 0.84 * contour);
    const pd = Math.hypot(pdx, pdz);
    if (pd < 1.0 && pd > 0.0001) {
      const push = 1.0 / pd;
      posVec.x = POND_CENTER.x + pdx * push * POND_CENTER.rx * 0.84 * contour;
      posVec.z = POND_CENTER.z + pdz * push * POND_CENTER.rz * 0.84 * contour;
    }

    for (const c of colliders) {
      const dx = posVec.x - c.x;
      const dz = posVec.z - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.r + radius;
      if (d < minD && d > 0.0001) {
        const push = (minD - d) / d;
        posVec.x += dx * push;
        posVec.z += dz * push;
      }
    }

    posVec.y = terrainHeight(posVec.x, posVec.z);
    return posVec;
  }

  function update(dt: number, elapsed: number) {
    grassUniforms.uTime.value = elapsed;
    waterUniforms.uTime.value = elapsed;
    skyUniforms.uTime.value = elapsed;
    horizonUniforms.uTime.value = elapsed;

    // Smoothly ramp active wading ripples & emit discrete footstep-cadence concentric ripple pulses;
    // when airborne OR on dry land (pondDist > 1.08), FREEZE (uWaterActor.xy) at (lastContactX, lastContactZ)
    // and let existing ripples decay smoothly to 0.0 without ever following the airborne player!
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    for (let i = 0; i < 4; i++) {
      const st = waterRippleStates[i];
      const canEmit = st.inWater && !st.airborne;
      const decayTime = st.airborne ? 0.90 : 1.35;
      if (canEmit && st.targetStrength > st.currentStrength) {
        st.currentStrength = Math.min(st.targetStrength, st.currentStrength + safeDt * 5.5);
      } else {
        st.currentStrength = Math.max(canEmit ? st.targetStrength : 0, st.currentStrength - safeDt / decayTime);
      }
      if (st.currentStrength < 0.004 && (!canEmit || st.targetStrength === 0)) {
        st.currentStrength = 0;
        st.currentSpeed = 0;
        st.stepPhase = 0.65;
        st.hasContact = false;
        waterActorSlots[i].set(99, 99, 0, 0);
      } else if (st.hasContact) {
        st.currentSpeed += (st.targetSpeed - st.currentSpeed) * Math.min(1, safeDt * 6.0);
        // Always anchor shader wake position at (lastContactX, lastContactZ)!
        waterActorSlots[i].set(st.lastContactX, st.lastContactZ, st.currentStrength, st.currentSpeed);

        // Advance stride phase ONLY while grounded & genuinely moving in/near water -> discrete footstep ripple rings!
        if (canEmit && st.targetStrength > 0.04 && st.targetSpeed > 0.12) {
          const moveDx = st.lastContactX - st.prevX;
          const moveDz = st.lastContactZ - st.prevZ;
          const moveLen = Math.hypot(moveDx, moveDz);
          st.stepPhase += safeDt * (1.85 + st.currentSpeed * 1.15);
          if (st.stepPhase >= 1.0) {
            st.stepPhase -= 1.0;
            st.footSide = -st.footSide;
            const perpX = moveLen > 0.001 ? -moveDz / moveLen : 1;
            const perpZ = moveLen > 0.001 ? moveDx / moveLen : 0;
            const footX = st.lastContactX + perpX * st.footSide * 0.16;
            const footZ = st.lastContactZ + perpZ * st.footSide * 0.16;
            emitFootstepRipplePulse(footX, footZ, st.targetStrength * 1.08);
          }
          st.prevX = st.lastContactX;
          st.prevZ = st.lastContactZ;
        }
      }
    }

    // Advance & expire discrete footstep ripple pulses
    for (let i = 0; i < 4; i++) {
      const p = footstepPulses[i];
      if (p.strength > 0.0) {
        p.age += safeDt;
        if (p.age >= 1.45) {
          p.strength = 0.0;
          p.age = 9.0;
          waterPulseSlots[i].set(99, 99, 9.0, 0.0);
        } else {
          waterPulseSlots[i].set(p.x, p.z, p.age, p.strength);
        }
      } else {
        waterPulseSlots[i].set(99, 99, 9.0, 0.0);
      }
    }

    if (grassUniforms.uBlastStrength.value > 0) {
      grassUniforms.uWake.value.y += dt;
      if (grassUniforms.uWake.value.y >= 0.8) grassUniforms.uBlastStrength.value = 0;
    }
    for (const tr of animatedTrees) {
      tr.obj.rotation.z = tr.baseLeanZ + Math.sin(elapsed * 1.1 + tr.phase) * 0.017;
      tr.obj.rotation.x = tr.baseLeanX + Math.cos(elapsed * 0.92 + tr.phase) * 0.012;
    }
    for (const lp of lilyPads) {
      lp.obj.position.y = lp.baseY + Math.sin(elapsed * 1.7 + lp.phase) * 0.012;
      lp.obj.rotation.z = Math.sin(elapsed * 1.35 + lp.phase) * 0.032;
      lp.obj.rotation.x = Math.cos(elapsed * 1.15 + lp.phase) * 0.028;
    }
    for (const pl of pulsingLights) {
      if (pl.flicker) {
        pl.light.intensity =
          pl.base +
          Math.sin(elapsed * 5.2 + pl.phase) * (pl.amp * 0.55) +
          Math.sin(elapsed * 11.7 + pl.phase * 1.7) * (pl.amp * 0.45);
      } else {
        pl.light.intensity =
          pl.base + Math.sin(elapsed * 3.1 + pl.phase) * pl.amp;
      }
    }
    for (const ch of chests) {
      const hidden = battleHiddenChestIds.has(ch.id);
      if (ch.beacon && !ch.opened && !hidden) {
        ch.beacon.position.y =
          terrainHeight(ch.x, ch.z) + 1.06 + Math.sin(elapsed * 2.4 + ch.x) * 0.08;
        (ch.beacon.material as THREE.SpriteMaterial).opacity =
          0.22 + 0.12 * Math.sin(elapsed * 3.2 + ch.z);
      }
      const motes = chestMotes.get(ch.id);
      if (motes && !ch.opened && !hidden) {
        for (const mt of motes) {
          const ang = mt.angle + elapsed * mt.speed;
          const lift = ((elapsed * 0.28 + mt.phase) % 1.0);
          mt.sprite.position.set(
            ch.x + Math.cos(ang) * mt.radius,
            mt.baseY + lift * 0.62,
            ch.z + Math.sin(ang) * mt.radius,
          );
          const fade = Math.sin(lift * Math.PI);
          const sc = mt.baseScale * (0.72 + 0.45 * fade);
          mt.sprite.scale.set(sc, sc, 1);
          (mt.sprite.material as THREE.SpriteMaterial).opacity = 0.62 * fade;
        }
      }
    }
    const wakeFade = Math.max(0, 1 - grassUniforms.uWake.value.y / 0.8);
    const dimming = 1 - 0.78 * Math.min(1, grassUniforms.uBlastStrength.value * 2 * wakeFade);
    fireflyUniforms.uTime.value = elapsed;
    fireflyUniforms.uDimming.value = dimming;
  }

  return {
    loadProps,
    setMood,
    getMood: () => currentMood,
    setEnvironmentMap,
    update,
    updateShadowFocus,
    renderPondReflection,
    setActorPositions,
    setWaterActors,
    triggerWaterSplashRipple,
    getWaterRippleDebugState,
    setBattlePropVisibility,
    triggerGrassBlast,
    resolveWorldPosition,
    getColliders: () => colliders,
    stampScorch: terrainPaint.stampScorch,
    stampFrost: terrainPaint.stampFrost,
    stampNature: terrainPaint.stampNature,
    clearDecals: terrainPaint.clearDecals,
    chests,
    markChestOpened,
    studioStageGroup,
    envPropsGroup,
    sunLight,
    getRenderStats: () => ({
      groveTriangles: totalGroveTriangles,
      treeSpecies: 4,
    }),
    getPondPassStats: () => ({ ...lastPondPassStats }),
  };
}
