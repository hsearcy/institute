import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  ARCH_POS,
  CAMPFIRE_POS,
  POND_CENTER,
  SHRINE_POS,
  createSoftGlowTexture,
  createTerrainPaintSystem,
} from "./PainterlyTextures";

const loader = new GLTFLoader();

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
    minD = Math.min(minD, Math.max(0, Math.abs(x - trailX) - 1.35));
  }
  // Pond spur trail
  if (x <= 2.4 && x >= -9.5 && z >= -2.5 && z <= 7.5) {
    const t = Math.max(0, Math.min(1, (0.6 - x) / 8.2));
    const pz = 5.5 - t * 5.8 + Math.sin(t * Math.PI) * 1.4;
    minD = Math.min(minD, Math.max(0, Math.abs(z - pz) - 1.05));
  }
  minD = Math.min(minD, Math.max(0, Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z) - 2.8));
  minD = Math.min(minD, Math.max(0, Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z) - 3.2));
  minD = Math.min(minD, Math.max(0, Math.hypot(x - ARCH_POS.x, z - (ARCH_POS.z + 1.8)) - 2.2));
  return minD;
}

/**
 * Soft dark-olive-charcoal radial AO contact shadow texture so every tree, boulder,
 * cliff, lantern, archway pillar, chest, and shrine sits firmly grounded on terrain.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 2, half, half, half - 2);
  g.addColorStop(0.0, "rgba(12, 17, 11, 0.78)");
  g.addColorStop(0.36, "rgba(14, 20, 12, 0.56)");
  g.addColorStop(0.68, "rgba(16, 23, 14, 0.20)");
  g.addColorStop(1.0, "rgba(16, 23, 14, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Velvety painterly 6-blade meadow grass tuft (varied taller arching plumes + shorter basal clover leaves).
 */
function buildGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const blades = [
    { ox: 0.0, oz: 0.0, rot: 0.15, h: 0.36, w: 0.056, lean: 0.19 },
    { ox: -0.072, oz: 0.04, rot: 1.25, h: 0.29, w: 0.054, lean: 0.16 },
    { ox: 0.07, oz: 0.032, rot: 2.38, h: 0.32, w: 0.055, lean: 0.17 },
    { ox: -0.046, oz: -0.062, rot: 3.55, h: 0.25, w: 0.052, lean: 0.14 },
    { ox: 0.056, oz: -0.054, rot: 4.72, h: 0.30, w: 0.052, lean: 0.16 },
    // Short broad basal clover blade for richer lush ground cover
    { ox: -0.015, oz: 0.068, rot: 5.68, h: 0.19, w: 0.064, lean: 0.13 },
  ];

  const rootCol = [0.066, 0.100, 0.028];
  const lowMidCol = [0.095, 0.146, 0.035];
  const hiMidCol = [0.135, 0.200, 0.046];
  const tipCol = [0.184, 0.258, 0.060];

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

  const slateDark = new THREE.Color(0x4d585f);
  const slateLight = new THREE.Color(0x636e6c);
  const slateAO = new THREE.Color(0x2f3840);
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
      // Subtle moss tinting (0x4e6839) on upward-facing surfaces (normal.y > 0.45)
      if (mossy && ny > 0.45) {
        const mossMix = THREE.MathUtils.smoothstep(ny, 0.45, 0.86) * (0.45 + 0.42 * patchNoise);
        c.lerp(mossCol, THREE.MathUtils.clamp(mossMix, 0, 0.82));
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

/**
 * Tiny sculpted painterly pink/cream lotus blossom resting atop a lily pad.
 */
function buildLotusBlossom(): THREE.Group {
  const g = new THREE.Group();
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
  const petalGeo = new THREE.ConeGeometry(0.048, 0.135, 5);
  petalGeo.scale(1.0, 1.0, 0.35);
  petalGeo.translate(0, 0.06, 0);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const m = new THREE.Mesh(petalGeo, outerMat);
    m.rotation.y = a;
    m.rotation.z = 0.78;
    g.add(m);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const m = new THREE.Mesh(petalGeo, innerMat);
    m.scale.setScalar(0.76);
    m.rotation.y = a;
    m.rotation.z = 0.42;
    g.add(m);
  }
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 8, 6),
    new THREE.MeshStandardMaterial({
      color: 0xffd75e,
      emissive: 0xffb830,
      emissiveIntensity: 0.45,
      roughness: 0.6,
    }),
  );
  core.position.y = 0.035;
  g.add(core);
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
  lowColor: THREE.Color;
  midColor: THREE.Color;
  peakColor: THREE.Color;
}

/**
 * Exact deterministic height evaluator shared by both the mountain mesh builder
 * and distant rim-tree placement so every tree base sits flush on the true surface.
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
      ? Math.pow(Math.sin((v / 0.58) * Math.PI * 0.5), 1.25)
      : Math.cos(((v - 0.58) / 0.42) * Math.PI * 0.5);

  const seed = opts.seed;
  const hNoise =
    0.5 +
    0.25 * Math.sin(ang * 3.0 + seed) +
    0.18 * Math.cos(ang * 5.0 - seed * 1.4) +
    0.13 * Math.sin(ang * 8.0 + seed * 2.1) +
    0.09 * Math.cos(ang * 13.0 - seed * 0.8) +
    0.05 * Math.sin(ang * 21.0 + seed * 3.3);
  const ridgeCrestSharp = Math.pow(THREE.MathUtils.clamp(hNoise, 0.05, 1.15), 1.14);

  // Iconic twin alpine peaks framing the northern horizon behind the Stone Archway (ang ~ -PI/2)
  let massifBoost = 0;
  if (opts.northernMassif) {
    const dNorth1 = Math.atan2(Math.sin(ang + Math.PI * 0.44), Math.cos(ang + Math.PI * 0.44));
    const dNorth2 = Math.atan2(Math.sin(ang + Math.PI * 0.59), Math.cos(ang + Math.PI * 0.59));
    massifBoost =
      Math.exp(-dNorth1 * dNorth1 * 18.0) * 7.8 +
      Math.exp(-dNorth2 * dNorth2 * 24.0) * 5.4;
  }

  // Gentle saddle dip in foreground/midground bands along the northern archway vista so distant alpine peaks & sky shine through
  let vistaFactor = 1.0;
  if (opts.vistaDip && opts.vistaDip > 0) {
    const dNorth = Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5));
    vistaFactor = 1.0 - opts.vistaDip * Math.exp(-dNorth * dNorth * 9.5);
  }

  // Multi-frequency radial ridges & gullies so slopes never look smooth or featureless
  const cragAmp = opts.cragAmp ?? 0.95;
  const gully =
    (Math.sin(ang * 17.0 + v * 6.5 + seed) * 0.48 +
      Math.cos(ang * 11.0 - v * 4.8 + seed * 1.7) * 0.34 +
      Math.sin(ang * 29.0 + v * 10.2 - seed * 0.9) * 0.18) *
    (1.0 - Math.abs(v - 0.48) * 1.35);

  const peakH = (THREE.MathUtils.lerp(opts.minPeakH, opts.maxPeakH, ridgeCrestSharp) + massifBoost) * vistaFactor;
  return opts.baseY + ridgeEnv * peakH + Math.max(0, ridgeEnv) * gully * cragAmp;
}

/**
 * Sculpted 360° layered mountain / rolling ridge ring geometry.
 * Uses exact evalMountainBandY with zero radial distortion so trees & props ground accurately.
 */
function buildMountainRingGeometry(opts: MountainBandOpts): THREE.BufferGeometry {
  const { innerR, peakR, outerR, radialSegs, baseY, maxPeakH, seed, lowColor, midColor, peakColor } =
    opts;
  const rings = 14;
  const positions: number[] = [];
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
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Soft, rounded multi-puff painterly broadleaf silhouette for the distant valley rim treeline.
 * Vertex-colored deep forest moss on undersides -> muted sage-olive on upper crowns.
 */
function buildDistantRimTreeGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const trunkLow = new THREE.Color(0x52453b);
  const trunkHigh = new THREE.Color(0x6b5a4d);
  const mossBottom = new THREE.Color(0x889b8a);
  const mossMid = new THREE.Color(0xc2d1bd);
  const sageTop = new THREE.Color(0xedf3dc);
  const cTmp = new THREE.Color();

  // 1. Deeply rooted tapered trunk extending down to y = -0.46 so trees never float on hillside slopes
  const trunkGeo = new THREE.CylinderGeometry(0.10, 0.19, 1.48, 5, 1, false);
  const tPos = trunkGeo.attributes.position;
  const tNorm = trunkGeo.attributes.normal;
  const tIdx = trunkGeo.index!;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const y = tPos.getY(i) + 0.28;
    const z = tPos.getZ(i);
    positions.push(x, y, z);
    normals.push(tNorm.getX(i), tNorm.getY(i), tNorm.getZ(i));
    const t = THREE.MathUtils.clamp((y + 0.45) / 1.45, 0, 1);
    cTmp.copy(trunkLow).lerp(trunkHigh, t);
    colors.push(cTmp.r, cTmp.g, cTmp.b);
  }
  for (let i = 0; i < tIdx.count; i++) {
    indices.push(vOff + tIdx.getX(i));
  }
  vOff += tPos.count;
  trunkGeo.dispose();

  // 2. Overlapping slightly squashed low-poly rounded foliage puffs (Ghibli oak/grove silhouette)
  const puffs = [
    { cx: 0.0, cy: 1.46, cz: 0.0, rx: 0.96, ry: 0.68, rz: 0.90, seed: 1.1 },
    { cx: 0.24, cy: 1.88, cz: -0.14, rx: 0.70, ry: 0.52, rz: 0.66, seed: 2.7 },
    { cx: -0.46, cy: 1.24, cz: 0.22, rx: 0.64, ry: 0.46, rz: 0.60, seed: 4.3 },
    { cx: 0.42, cy: 1.22, cz: 0.28, rx: 0.52, ry: 0.40, rz: 0.50, seed: 5.9 },
  ];

  const basePuff = new THREE.IcosahedronGeometry(1, 1);
  const pPos = basePuff.attributes.position;
  const pIdx = basePuff.index;

  for (const puff of puffs) {
    const vStart = vOff;
    for (let i = 0; i < pPos.count; i++) {
      const ux = pPos.getX(i);
      const uy = pPos.getY(i);
      const uz = pPos.getZ(i);
      const wob =
        1.0 +
        0.07 * Math.sin(ux * 3.1 + puff.seed) * Math.cos(uz * 2.9 - puff.seed) +
        0.05 * Math.cos(uy * 3.4 + puff.seed);
      const px = puff.cx + ux * puff.rx * wob;
      const py = puff.cy + uy * puff.ry * wob;
      const pz = puff.cz + uz * puff.rz * wob;
      positions.push(px, py, pz);

      const nx = ux * 0.85;
      const ny = uy * 0.9 + 0.25;
      const nz = uz * 0.85;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nLen, ny / nLen, nz / nLen);

      const hGrad = THREE.MathUtils.clamp((py - 0.82) / 1.58, 0, 1);
      const upGrad = THREE.MathUtils.clamp((uy + 1.0) * 0.5, 0, 1);
      const gT = THREE.MathUtils.clamp(hGrad * 0.62 + upGrad * 0.38, 0, 1);
      if (gT < 0.5) {
        cTmp.copy(mossBottom).lerp(mossMid, gT * 2.0);
      } else {
        cTmp.copy(mossMid).lerp(sageTop, (gT - 0.5) * 2.0);
      }
      colors.push(cTmp.r, cTmp.g, cTmp.b);
    }
    if (pIdx) {
      for (let i = 0; i < pIdx.count; i++) {
        indices.push(vStart + pIdx.getX(i));
      }
    } else {
      for (let i = 0; i < pPos.count; i++) {
        indices.push(vStart + i);
      }
    }
    vOff += pPos.count;
  }
  basePuff.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Handcrafted wooden trail lantern with warm glowing glass housing & brass cap.
 */
function buildWoodenTrailLantern(glowTex: THREE.Texture): {
  group: THREE.Group;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c402c,
    roughness: 0.9,
    metalness: 0.02,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3a3e44,
    roughness: 0.55,
    metalness: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffa63e,
    emissiveIntensity: 2.35,
    roughness: 0.25,
    metalness: 0.0,
  });

  // Slightly gnarled vertical timber post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 2.25, 7), woodMat);
  post.position.y = 1.1;
  post.rotation.z = 0.03;
  post.castShadow = true;
  post.receiveShadow = true;
  group.add(post);

  // Small stone base collar
  const collar = new THREE.Mesh(
    buildRiverBoulderGeometry(11.3, 0.24, 0.14, 0.22, true, false),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.03 }),
  );
  collar.position.y = 0.09;
  collar.castShadow = true;
  collar.receiveShadow = true;
  group.add(collar);

  // Overhanging timber arm + diagonal brace
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.085, 0.085), woodMat);
  arm.position.set(0.28, 2.1, 0);
  arm.rotation.z = 0.08;
  arm.castShadow = true;
  group.add(arm);

  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.06), woodMat);
  brace.position.set(0.18, 1.88, 0);
  brace.rotation.z = 0.72;
  brace.castShadow = true;
  group.add(brace);

  // Iron hook & hanging lantern housing
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 5), ironMat);
  hook.position.set(0.54, 2.02, 0);
  group.add(hook);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.14, 6), ironMat);
  cap.position.set(0.54, 1.9, 0);
  cap.castShadow = true;
  group.add(cap);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.26, 6), glassMat);
  glass.position.set(0.54, 1.72, 0);
  group.add(glass);

  const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.06, 6), ironMat);
  baseCap.position.set(0.54, 1.57, 0);
  group.add(baseCap);

  // Soft additive warm halo sprite
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffc66e,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.position.set(0.54, 1.72, 0);
  halo.scale.set(1.15, 1.15, 1);
  group.add(halo);

  const light = new THREE.PointLight(0xffb454, 2.4, 9.2, 1.55);
  light.position.set(0.54, 1.72, 0);
  group.add(light);

  return { group, light };
}

/**
 * Handcrafted fallen mossy log with tiny painterly shelf mushrooms.
 */
function buildFallenMossyLog(seed: number): THREE.Group {
  const g = new THREE.Group();
  const rng = makeRng(seed);

  const logGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.35, 9, 6);
  logGeo.rotateZ(Math.PI / 2);
  const pos = logGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Gentle organic bend + bark ridge waviness
    const bark = 1.0 + 0.09 * Math.sin(Math.atan2(y, z) * 5.0 + x * 2.1);
    y = y * bark + Math.sin(x * 1.1) * 0.05;
    z = z * bark + Math.cos(x * 0.9) * 0.06;
    pos.setXYZ(i, x, y, z);

    const topMoss = THREE.MathUtils.smoothstep(y, 0.06, 0.24);
    cols[i * 3] = THREE.MathUtils.lerp(0.27, 0.19, topMoss);
    cols[i * 3 + 1] = THREE.MathUtils.lerp(0.19, 0.33, topMoss);
    cols[i * 3 + 2] = THREE.MathUtils.lerp(0.12, 0.11, topMoss);
  }
  logGeo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  logGeo.computeVertexNormals();

  const logMesh = new THREE.Mesh(
    logGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0.0 }),
  );
  logMesh.position.y = 0.22;
  logMesh.castShadow = true;
  logMesh.receiveShadow = true;
  g.add(logMesh);

  // Layered cream-amber shelf/bracket mushrooms sprouting along the log
  const shelfMat = new THREE.MeshStandardMaterial({
    color: 0xe9cf9e,
    emissive: 0x3b2a14,
    emissiveIntensity: 0.18,
    roughness: 0.78,
  });
  const shelfGeo = new THREE.CylinderGeometry(0.14, 0.09, 0.045, 7);
  shelfGeo.scale(1.0, 1.0, 0.68);
  for (let i = 0; i < 6; i++) {
    const sh = new THREE.Mesh(shelfGeo, shelfMat);
    const lx = -0.82 + i * 0.32 + (rng() - 0.5) * 0.12;
    const side = i % 2 === 0 ? 1 : -1;
    sh.position.set(lx, 0.24 + rng() * 0.16, side * (0.24 + rng() * 0.06));
    sh.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI, (rng() - 0.5) * 0.25);
    sh.scale.setScalar(0.65 + rng() * 0.65);
    sh.castShadow = true;
    g.add(sh);
  }

  return g;
}

/**
 * Stacked painterly trail stone cairn (BOTW-style stacked river stones + mossy cap).
 */
function buildStoneCairn(seed: number): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.03,
  });
  const layers = [
    { rx: 0.42, ry: 0.19, rz: 0.38, y: 0.14 },
    { rx: 0.31, ry: 0.16, rz: 0.29, y: 0.36 },
    { rx: 0.22, ry: 0.13, rz: 0.20, y: 0.54 },
    { rx: 0.13, ry: 0.10, rz: 0.12, y: 0.68 },
  ];
  layers.forEach((l, idx) => {
    const stone = new THREE.Mesh(
      buildRiverBoulderGeometry(seed + idx * 3.7, l.rx, l.ry, l.rz, idx >= 1, false),
      stoneMat,
    );
    stone.position.set((idx % 2 === 0 ? 1 : -1) * 0.015 * idx, l.y, 0);
    stone.rotation.y = seed + idx * 1.1;
    stone.castShadow = true;
    stone.receiveShadow = true;
    g.add(stone);
  });
  return g;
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
  triggerGrassBlast: (
    pos: THREE.Vector3,
    strength?: number,
    opts?: GrassBlastOptions,
  ) => void;
  resolveWorldPosition: (pos: THREE.Vector3, radius?: number) => THREE.Vector3;
  stampScorch: (x: number, z: number, r?: number) => void;
  stampFrost: (x: number, z: number, r?: number) => void;
  stampNature: (x: number, z: number, r?: number) => void;
  clearDecals: () => void;
  chests: WorldChest[];
  markChestOpened: (chestId: string) => void;
  studioStageGroup: THREE.Group;
  envPropsGroup: THREE.Group;
  sunLight: THREE.DirectionalLight;
}

type TreeArchetype = "oak" | "sunlit" | "grove";

const TREE_SPECS: [number, number, number, number, TreeArchetype][] = [
  [-6.8, 10.6, 0.4, 1.05, "oak"],
  [7.4, 10.2, -0.7, 1.12, "sunlit"],
  [-13.5, 6.2, 1.2, 1.08, "grove"],
  [12.8, 5.4, 2.1, 1.06, "oak"],
  [-15.6, -7.8, 0.8, 1.14, "sunlit"],
  [-4.2, -14.8, 1.9, 1.04, "oak"],
  [13.4, -4.4, -1.1, 1.12, "sunlit"],
  [6.2, -14.4, 0.2, 0.96, "grove"],
  [-11.2, 12.2, -0.5, 0.95, "grove"],
  [11.0, 12.6, 1.6, 0.98, "oak"],
  // Extra perimeter framing trees for richer silhouette variety
  [-16.2, -1.0, 2.3, 1.08, "oak"],
  [15.6, -0.8, -0.4, 1.02, "grove"],
  [0.8, -17.2, 1.1, 1.16, "sunlit"],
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
  const glowTex = createSoftGlowTexture();
  const contactShadowTex = createContactShadowTexture();
  const rng = makeRng(202612);
  let activeEnvMap: THREE.Texture | null = null;

  // Helper: terrain-conformed grounded AO contact shadow patch (never clips or floats on slopes!)
  const contactShadowBaseMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const contactShadowMats = new Map<number, THREE.MeshBasicMaterial>();
  function getContactShadowMat(opacity: number): THREE.MeshBasicMaterial {
    const key = Math.round(opacity * 20);
    let mat = contactShadowMats.get(key);
    if (!mat) {
      mat = contactShadowBaseMat.clone();
      mat.opacity = key / 20;
      contactShadowMats.set(key, mat);
    }
    return mat;
  }

  function addContactShadow(
    cx: number,
    cz: number,
    rx: number,
    rz = rx,
    opacity = 0.68,
    rotY = 0,
  ) {
    const geo = new THREE.PlaneGeometry(rx * 2, rz * 2, 4, 4);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const lz = p.getZ(i);
      const wx = cx + lx * c - lz * s;
      const wz = cz + lx * s + lz * c;
      p.setXYZ(i, wx, terrainHeight(wx, wz) + 0.024, wz);
    }
    const mesh = new THREE.Mesh(geo, getContactShadowMat(opacity));
    mesh.renderOrder = 1;
    envPropsGroup.add(mesh);
  }

  // 1. Undulating painterly terrain (with defensive PBR bumpMap + roughnessMap hookup!)
  const terrainGeo = new THREE.PlaneGeometry(worldSpan, worldSpan, 128, 128);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const tp = terrainPaint as typeof terrainPaint & {
    bumpMap?: THREE.Texture;
    roughnessMap?: THREE.Texture;
  };
  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainPaint.texture,
    bumpMap: tp.bumpMap ?? null,
    bumpScale: tp.bumpMap ? 0.16 : 0.0,
    roughnessMap: tp.roughnessMap ?? null,
    roughness: tp.roughnessMap ? 1.0 : 0.94,
    metalness: 0.0,
    envMapIntensity: 0.0,
  });
  // Painterly slope, height & large-scale non-repeating terrain material blending
  terrainMat.customProgramCacheKey = () => "valley-terrain-slope-v1";
  terrainMat.onBeforeCompile = (shader) => {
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

           // Non-repeating large-scale painterly meadow color pools + sunlit hilltop warmth
           float hillElev = smoothstep(0.32, 2.25, wy);
           float lowHollow = 1.0 - smoothstep(-0.25, 0.45, wy);
           vec3 macroTint = mix(vec3(0.88, 0.95, 0.89), vec3(1.08, 1.03, 0.88), nMacro * 0.65 + hillElev * 0.35);
           macroTint = mix(macroTint, vec3(0.85, 0.96, 0.90), lowHollow * 0.28);
           float brushBreakup = 0.94 + 0.12 * (nMid * 0.6 + nFine * 0.4);
           diffuseColor.rgb *= macroTint * brushBreakup;

           // Slope-based weathered slate & mineral strata blending on steeper banks and rim hills
           float slope = smoothstep(0.28, 0.62, 1.0 - clamp(vTerrainWorldNormal.y, 0.0, 1.0));
           float strata = 0.5 + 0.5 * sin(wy * 4.6 + nMid * 3.2 + nFine * 1.8);
           vec3 slateDark = vec3(0.14, 0.17, 0.18);
           vec3 slateMid = vec3(0.27, 0.29, 0.27);
           vec3 mossyCrevice = vec3(0.19, 0.26, 0.15);
           vec3 rockCol = mix(slateDark, slateMid, clamp(strata * 0.65 + nGrain * 0.35, 0.0, 1.0));
           rockCol = mix(rockCol, mossyCrevice, smoothstep(0.55, 0.88, nMid) * 0.42);
           diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, slope * 0.78);

           // Damp darkened earth immediately along Pebble Pond's waterline
           float pondDist = length((wp - vec2(${POND_CENTER.x.toFixed(2)}, ${POND_CENTER.z.toFixed(2)})) / vec2(${POND_CENTER.rx.toFixed(2)}, ${POND_CENTER.rz.toFixed(2)}));
           float wetShore = (1.0 - smoothstep(0.88, 1.24, pondDist)) * (1.0 - smoothstep(-0.08, 0.24, wy - (${POND_WATER_Y.toFixed(2)})));
           diffuseColor.rgb *= mix(1.0, 0.68, wetShore);
         }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
         {
           vec2 wpR = vTerrainWorldPos.xz;
           float pondDistR = length((wpR - vec2(${POND_CENTER.x.toFixed(2)}, ${POND_CENTER.z.toFixed(2)})) / vec2(${POND_CENTER.rx.toFixed(2)}, ${POND_CENTER.rz.toFixed(2)}));
           float wetShoreR = (1.0 - smoothstep(0.88, 1.22, pondDistR)) * (1.0 - smoothstep(-0.08, 0.20, vTerrainWorldPos.y - (${POND_WATER_Y.toFixed(2)})));
           roughnessFactor = mix(roughnessFactor, 0.34, wetShoreR * 0.78);
         }`,
      );
  };
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  envPropsGroup.add(terrainMesh);

  // 2. Natural Depth-Rich Shoreline Pebble Pond (Half-Res Planar Reflection + Clear Refractive Water + Caustics!)
  const pondReflectRT = new THREE.WebGLRenderTarget(512, 512, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: true,
    stencilBuffer: false,
  });
  pondReflectRT.texture.generateMipmaps = false;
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
  };

  const pondSpanX = POND_CENTER.rx * 2.5;
  const pondSpanZ = POND_CENTER.rz * 2.5;
  const pondGeo = new THREE.PlaneGeometry(pondSpanX, pondSpanZ, 76, 76);
  pondGeo.rotateX(-Math.PI / 2);
  const pPos = pondGeo.attributes.position;
  const pondDepths = new Float32Array(pPos.count);
  for (let i = 0; i < pPos.count; i++) {
    const wx = POND_CENTER.x + pPos.getX(i);
    const wz = POND_CENTER.z + pPos.getZ(i);
    pondDepths[i] = POND_WATER_Y - terrainHeight(wx, wz);
  }
  pondGeo.setAttribute("aDepth", new THREE.BufferAttribute(pondDepths, 1));

  const pondMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: waterUniforms,
    vertexShader: `
      attribute float aDepth;
      uniform float uTime;
      varying float vDepth;
      varying vec3 vWorld;
      void main() {
        vDepth = aDepth;
        vec3 p = position;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        float depthFade = smoothstep(0.015, 0.32, aDepth);
        float swell =
          sin(wp.x * 1.9 + uTime * 1.6 + wp.z * 0.7) * 0.012 +
          cos(wp.z * 2.3 - uTime * 1.35 - wp.x * 0.6) * 0.009;
        wp.y += swell * depthFade;
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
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
      varying float vDepth;
      varying vec3 vWorld;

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
          (sin(vWorld.x * 2.3 + vWorld.z * 1.8 + uTime * 2.15) * 0.011 +
           cos(vWorld.x * 3.8 - vWorld.z * 3.1 - uTime * 1.65) * 0.007) *
          smoothstep(0.004, 0.06, vDepth);
        float dPos = max(0.0, vDepth + shoreWave);
        float dNorm = clamp(dPos / 0.92, 0.0, 1.0);

        // Multi-octave animated wave gradients for planar reflection ripple distortion & Fresnel glints
        vec2 p = vWorld.xz;
        float t = uTime;
        float dhx =
          0.044 * cos(p.x * 2.4 + p.y * 1.3 + t * 1.85) +
          0.028 * sin(p.x * 4.7 - p.y * 3.2 - t * 2.4) +
          0.019 * cos(p.x * 8.1 + p.y * 6.5 + t * 3.3);
        float dhz =
          0.042 * sin(p.y * 2.7 - p.x * 1.5 - t * 1.65) +
          0.026 * cos(p.y * 5.1 + p.x * 3.8 + t * 2.2) +
          0.018 * sin(p.y * 8.7 - p.x * 5.9 - t * 3.1);
        float calmShore = mix(0.42, 1.0, smoothstep(0.0, 0.34, dPos));
        vec3 N = normalize(vec3(-dhx * calmShore, 1.0, -dhz * calmShore));
        vec3 V = normalize(cameraPosition - vWorld);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);

        // Crisp Schlick Fresnel
        float fresnel = clamp(0.14 + 0.82 * pow(1.0 - ndotv, 3.2), 0.14, 0.94);
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, smoothstep(-0.04, 0.62, max(R.y, 0.0)));
        float sunAlign = max(dot(R, normalize(uSunDir)), 0.0);
        skyRefl += uSunColor * (pow(sunAlign, 16.0) * 0.32 + pow(sunAlign, 120.0) * 1.45);

        // True half-res planar reflection of nearby trees, cliffs, creatures, landmarks & sky clouds
        vec3 reflCol = skyRefl;
        if (uHasPlanarReflect > 0.001) {
          vec4 reflClip = uReflectMatrix * vec4(vWorld.x, uWaterY, vWorld.z, 1.0);
          if (reflClip.w > 0.001) {
            vec2 reflUV = reflClip.xy / reflClip.w;
            vec2 perturbedUV = reflUV + N.xz * 0.032;
            float inBounds =
              smoothstep(0.0, 0.05, perturbedUV.x) * (1.0 - smoothstep(0.95, 1.0, perturbedUV.x)) *
              smoothstep(0.0, 0.05, perturbedUV.y) * (1.0 - smoothstep(0.95, 1.0, perturbedUV.y));
            vec3 planarTex = texture2D(uReflectTex, clamp(perturbedUV, vec2(0.004), vec2(0.996))).rgb;
            reflCol = mix(skyRefl, planarTex, uHasPlanarReflect * inBounds);
          }
        }

        // Depth-tinted clear refractive water body (crystal-clear warm-aqua shallows -> deep emerald-teal center)
        vec3 bodyCol = mix(uWaterShallow, uWaterDeep, smoothstep(0.10, 0.88, dNorm));

        // Organic domain-warped animated sunlit water caustics (no regular grid artifacts!)
        vec2 refractP = p + N.xz * (0.28 * (1.0 - dNorm * 0.4));
        vec2 warp = vec2(
          sin(refractP.y * 2.9 + t * 1.15) * 0.46 + cos((refractP.x + refractP.y) * 1.9 - t * 0.85) * 0.28,
          cos(refractP.x * 3.2 - t * 1.05) * 0.46 + sin((refractP.x - refractP.y) * 2.1 + t * 0.95) * 0.28
        );
        vec2 wp = refractP + warp;
        float w1 = sin(wp.x * 3.7 + wp.y * 1.6 + t * 1.55);
        float w2 = sin(wp.x * -1.9 + wp.y * 4.1 - t * 1.35);
        float w3 = cos(wp.x * 2.6 - wp.y * 3.4 + t * 1.85);
        float causticNet = pow(clamp((w1 * w2 + w2 * w3 + 1.15) * 0.42, 0.0, 1.0), 3.4);
        float shallowBand = smoothstep(0.018, 0.15, dPos) * (1.0 - smoothstep(0.42, 0.88, dPos));
        vec3 causticTint = mix(vec3(0.58, 0.96, 0.90), uSunColor * 1.15, 0.48);
        bodyCol += causticTint * causticNet * shallowBand * 0.56;

        // Blend optically clear water body with real planar + Fresnel reflection
        float reflWeight = clamp(fresnel * (0.58 + 0.30 * uEnvStrength) * mix(0.52, 1.0, smoothstep(0.04, 0.36, dNorm)), 0.0, 0.92);
        vec3 col = mix(bodyCol, reflCol, reflWeight);

        // Crisp sparkling sun glints on wave crests
        float crestGlint = pow(sunAlign, 92.0) * (0.65 + 0.35 * causticNet);
        col += uSunColor * crestGlint * 0.78;

        // Tight lacy shoreline foam collar & lapping ripple ring strictly inside water edge (vDepth 0.02..0.14)
        float foamNoise = 0.5 + 0.5 * sin(p.x * 7.2 + p.y * 5.8 - t * 2.1) * cos(p.x * 4.1 - p.y * 6.4 + t * 1.4);
        float collar = smoothstep(0.018, 0.038, vDepth) * (1.0 - smoothstep(0.052, 0.118, vDepth));
        float rippleRing =
          smoothstep(0.60, 0.96, sin(dPos * 38.0 - t * 3.1 + foamNoise * 2.0)) *
          smoothstep(0.022, 0.048, vDepth) *
          (1.0 - smoothstep(0.082, 0.142, vDepth));
        float foamMask = clamp(collar * (0.58 + 0.42 * foamNoise) + rippleRing * 0.34, 0.0, 1.0);
        vec3 foamCol = mix(vec3(0.92, 0.97, 0.96), uSkyHorizon * 1.08, 0.22);
        col = mix(col, foamCol, foamMask * 0.72);

        // Crystal-clear refractive alpha: 0.18 in shallows (stones stay visible!) deepening cleanly to 0.78 in center
        float edgeFeather = smoothstep(0.006, 0.078, vDepth) * pondBound;
        float depthAlpha = mix(0.18, 0.78, smoothstep(0.03, 0.80, dNorm));
        float reflAlpha = fresnel * mix(0.32, 0.76, smoothstep(0.05, 0.42, dNorm));
        float alpha = edgeFeather * clamp(max(depthAlpha, reflAlpha) + foamMask * 0.36 + causticNet * shallowBand * 0.10, 0.0, 0.90);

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
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.03,
    envMapIntensity: 0.45,
  });
  const wetShoreStoneMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.04,
    envMapIntensity: 0.62,
  });
  const wetCobbleMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.04,
    envMapIntensity: 0.65,
  });

  // Ring of varied smooth mossy river boulders hugging the bank (leaving the pond trail entrance open!)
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
    const boulder = new THREE.Mesh(geo, isShoreWet ? wetShoreStoneMat : riverStoneMat);
    boulder.position.set(bx, bankY + size * 0.16, bz);
    boulder.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    envPropsGroup.add(boulder);

    if (size > 0.42) {
      addContactShadow(bx, bz, size * 1.28, size * 1.15, 0.58, boulder.rotation.y);
    }
  });

  // 4 flat half-submerged mossy stepping stones at the pond trail water's edge
  const shoreSteppingAngles = [0.22, 0.36, 0.50, 0.64];
  shoreSteppingAngles.forEach((ang, i) => {
    const rFactor = 0.90 + (i % 2) * 0.12;
    const sx = POND_CENTER.x + Math.cos(ang) * POND_CENTER.rx * rFactor;
    const sz = POND_CENTER.z + Math.sin(ang) * POND_CENTER.rz * rFactor;
    const stone = new THREE.Mesh(
      buildRiverBoulderGeometry(90 + i * 5.1, 0.42, 0.14, 0.34, true, false),
      wetShoreStoneMat,
    );
    stone.position.set(sx, Math.max(terrainHeight(sx, sz) + 0.03, POND_WATER_Y - 0.03), sz);
    stone.rotation.y = ang + 0.4;
    stone.receiveShadow = true;
    stone.castShadow = true;
    envPropsGroup.add(stone);
  });

  // 24 submerged underwater river cobbles clearly visible through the crystal-clear refractive shallows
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
    const cobble = new THREE.Mesh(
      buildRiverBoulderGeometry(200 + i * 3.1, r * 1.18, r * 0.46, r, false, true),
      wetCobbleMat,
    );
    cobble.position.set(cx, terrainHeight(cx, cz) + r * 0.22, cz);
    cobble.rotation.y = rng() * Math.PI * 2;
    cobble.receiveShadow = true;
    submergedCobblesGroup.add(cobble);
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

  // Studio dark slate disc for 3D Bestiary showcase
  const studioDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.4, 0.16, 64),
    new THREE.MeshStandardMaterial({
      color: 0x26393d,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );
  studioDisc.position.y = -0.08;
  studioDisc.receiveShadow = true;
  studioStageGroup.add(studioDisc);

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

  // Habitat-based organic meadow density & clearing mask (distinct lush clusters, sunlit clearings & height bands!)
  const WILD_CLEARING_CENTERS: [number, number, number][] = [
    [4.8, -1.4, 2.6], // Voltkit sunny glade
    [-3.2, -4.2, 2.5], // Puffowl birch glade
    [-6.2, 2.2, 2.2], // Dewshell pond bank clearing
    [8.0, -8.6, 2.6], // Pebblit ridge clearing
    [10.6, -1.8, 2.5], // East meadow clearing
    [CAMPFIRE_POS.x, CAMPFIRE_POS.z, 3.6], // Campfire Glade breathing room
    [SHRINE_POS.x, SHRINE_POS.z, 3.9], // Starter Shrine clearing
    [ARCH_POS.x, ARCH_POS.z + 1.6, 3.2], // Ruined Archway sanctuary clearing
  ];

  const meadowHabitatDensity = (x: number, z: number): { density: number; clump: number; clearing: number } => {
    // Low-frequency organic meadow clumping noise producing distinct grassy drifts and open sunny clearings
    const n1 = Math.sin(x * 0.23 + 0.7) * Math.cos(z * 0.21 - 0.5);
    const n2 = Math.sin(x * 0.41 - z * 0.36 + 1.35) * 0.55;
    const n3 = Math.cos(x * 0.15 + z * 0.27 + 2.2) * 0.45;
    const rawClump = THREE.MathUtils.clamp(0.5 + (n1 + n2 + n3) * 0.34, 0, 1);
    const clump = THREE.MathUtils.smoothstep(rawClump, 0.24, 0.78);

    // Preserve natural breathing room in key gameplay clearings so characters pop cleanly
    let clearing = 0;
    for (let i = 0; i < WILD_CLEARING_CENTERS.length; i++) {
      const [cx, cz, cr] = WILD_CLEARING_CENTERS[i];
      const d = Math.hypot(x - cx, z - cz);
      if (d < cr) {
        clearing = Math.max(clearing, 1.0 - THREE.MathUtils.smoothstep(d, cr * 0.45, cr));
      }
    }

    const density = THREE.MathUtils.clamp(clump * (1.0 - clearing * 0.84) + 0.08 * (1.0 - clearing), 0.03, 1.0);
    return { density, clump, clearing };
  };

  for (let attempt = 0; attempt < tuftCount * 6 && placed < tuftCount; attempt++) {
    const rad = Math.sqrt(rng()) * 23.0;
    const ang = rng() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (terrainPaint.isOnDirtPath(x, z)) continue;
    const pd = pondNormalizedDist(x, z).organic;
    if (pd < 1.04) continue;

    const y = terrainHeight(x, z);
    const dPath = distanceToDirtPath(x, z);

    // Compute tree canopy shade proximity for lush mossy grove clusters
    let treeShade = 0;
    for (let ti = 0; ti < TREE_SPECS.length; ti++) {
      const dT = Math.hypot(x - TREE_SPECS[ti][0], z - TREE_SPECS[ti][1]);
      if (dT < 4.3) {
        treeShade = Math.max(treeShade, 1.0 - dT / 4.3);
      }
    }

    const { density: baseHabitat, clump, clearing } = meadowHabitatDensity(x, z);
    const pondClusterBoost = pd < 1.38 ? (1.0 - (pd - 1.04) / 0.34) * 0.55 : 0;
    const treeClusterBoost = treeShade * 0.48;
    const pathSuppress = dPath < 1.15 ? 0.35 + 0.65 * (dPath / 1.15) : 1.0;
    const acceptProb = THREE.MathUtils.clamp(
      (baseHabitat + pondClusterBoost + treeClusterBoost) * pathSuppress,
      0.04,
      0.98,
    );
    if (rng() > acceptProb) continue;

    // Habitat-driven height bands:
    // - Clearings & path borders: short tender clover-turf (0.42..0.70)
    // - Pond bank sedges: lush upright blades near water
    // - Dense habitat clumps & grove rings: tall layered plumes (1.05..1.88)
    // - Mid meadow transitions: medium varied tufts (0.68..1.26)
    let baseScale: number;
    let heightMult: number;
    if (dPath < 1.35 || clearing > 0.45) {
      const edge = Math.min(dPath / 1.35, 1.0 - clearing * 0.85);
      baseScale = THREE.MathUtils.lerp(0.42 + rng() * 0.20, 0.70 + rng() * 0.36, THREE.MathUtils.clamp(edge, 0, 1));
      heightMult = THREE.MathUtils.lerp(0.55 + rng() * 0.18, 0.82 + rng() * 0.28, THREE.MathUtils.clamp(edge, 0, 1));
    } else if (pd < 1.36) {
      baseScale = 0.88 + rng() * 0.46;
      heightMult = 1.05 + rng() * 0.42;
    } else {
      const hillBand = THREE.MathUtils.smoothstep(y, 0.22, 1.25);
      const lushZone = THREE.MathUtils.clamp(clump * 0.72 + treeShade * 0.38 + hillBand * 0.25, 0, 1);
      const isTallPlume = lushZone > 0.58 && rng() < 0.34 * lushZone;
      if (isTallPlume) {
        baseScale = 1.05 + rng() * 0.36;
        heightMult = 1.35 + rng() * 0.44; // Tall clustered meadow plumes
      } else {
        baseScale = 0.62 + lushZone * 0.46 + rng() * 0.44;
        heightMult = 0.72 + lushZone * 0.38 + rng() * 0.36;
      }
    }

    dummy.position.set(x, y - 0.025, z);
    dummy.rotation.set(
      (rng() - 0.5) * 0.18,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.18,
    );
    dummy.scale.set(baseScale, baseScale * heightMult, baseScale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);

    // Broad organic painterly color pools:
    // mossy emerald under trees, sunlit meadow olive in glades, warm golden-wheat on hilltops
    const broadPatch =
      0.88 +
      0.16 * Math.sin(x * 0.17 + z * 0.14) +
      0.09 * Math.cos(x * 0.11 - z * 0.21);
    const hillSun = THREE.MathUtils.smoothstep(y, 0.18, 1.35);
    const warmPool = 0.94 + 0.12 * Math.sin(x * 0.13 - z * 0.16) + hillSun * 0.22;
    const pondLush = pd < 1.42 ? 1.0 - (pd - 1.04) / 0.38 : 0;
    const jitter = 0.92 + rng() * 0.16;

    let cr = 0.94 * broadPatch * warmPool * jitter;
    let cg = 1.01 * broadPatch * (1.0 + hillSun * 0.08) * jitter;
    let cb = 0.82 * broadPatch * (1.0 - hillSun * 0.10) * jitter;

    // Deep mossy emerald shade pools under tree canopies
    if (treeShade > 0.01) {
      const sh = treeShade * 0.55;
      cr *= 1.0 - sh * 0.46;
      cg *= 1.0 - sh * 0.20;
      cb *= 1.0 + sh * 0.14;
    }
    // Rich cool emerald near Pebble Pond banks
    if (pondLush > 0.01) {
      cr *= 1.0 - pondLush * 0.16;
      cg *= 1.0 + pondLush * 0.08;
      cb *= 1.0 + pondLush * 0.18;
    }
    // Slightly earthier tender clover along path borders
    if (dPath < 1.1) {
      const pm = 1.0 - dPath / 1.1;
      cr *= 1.0 + pm * 0.08;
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

  // 4. Ambient warm meadow fireflies drifting softly
  const fireflyCount = 44;
  const fireflies: {
    sprite: THREE.Sprite;
    bx: number;
    by: number;
    bz: number;
    phase: number;
    speed: number;
  }[] = [];
  for (let i = 0; i < fireflyCount; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = 2.0 + rng() * 19.0;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    const by = terrainHeight(bx, bz) + 0.7 + rng() * 2.1;
    const mat = new THREE.SpriteMaterial({
      map: glowTex,
      color: i % 4 === 0 ? 0xa4f4ff : 0xffe484,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const s = 0.10 + rng() * 0.085;
    sp.scale.set(s, s, 1);
    sp.position.set(bx, by, bz);
    envPropsGroup.add(sp);
    fireflies.push({
      sprite: sp,
      bx,
      by,
      bz,
      phase: rng() * Math.PI * 2,
      speed: 0.6 + rng() * 0.8,
    });
  }

  // 5. Three Overlapping Atmospheric Horizon Bands + Firmly Rooted Layer-1 Groves (Vast Ghibli Skyline!)
  const horizonUniforms = {
    uHazeColor: { value: new THREE.Color("#7b6d85") },
    uSunRimColor: { value: new THREE.Color("#ffb570") },
    uSunDir: { value: new THREE.Vector3(-17, 13.5, 12).normalize() },
  };

  // Painterly aerial perspective + sunlit ridge-top glow + slope detail shader for distant mountain bands
  const applyHorizonBandShader = (
    mat: THREE.MeshStandardMaterial,
    cacheKey: string,
    hazeStrength: number,
    rimStrength: number,
    crestMinY: number,
    crestMaxY: number,
  ) => {
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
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
           vHorizWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           vHorizWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
           uniform vec3 uHazeColor;
           uniform vec3 uSunRimColor;
           uniform vec3 uSunDir;
           varying vec3 vHorizWorldPos;
           varying vec3 vHorizWorldNorm;`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           {
             // Painterly brushstroke & treeline slope breakup so distant ridges never look smooth/empty
             vec3 wp = vHorizWorldPos;
             float p1 = sin(wp.x * 0.14 + wp.z * 0.11 + sin(wp.y * 0.65));
             float p2 = cos(wp.z * 0.23 - wp.x * 0.19 + wp.y * 0.42);
             float p3 = sin((wp.x - wp.z) * 0.42 + wp.y * 1.15);
             float paintVar = 0.88 + 0.16 * (p1 * 0.48 + p2 * 0.34 + p3 * 0.18);
             float steep = smoothstep(0.24, 0.68, 1.0 - clamp(vHorizWorldNorm.y, 0.0, 1.0));
             diffuseColor.rgb *= paintVar * mix(1.0, 0.84, steep * 0.55);

             // Catch warm sunlit / golden-sunset highlights along high ridge crests
             float crest = smoothstep(${crestMinY.toFixed(2)}, ${crestMaxY.toFixed(2)}, wp.y);
             float sunCatch = smoothstep(-0.25, 0.85, dot(normalize(vHorizWorldNorm), normalize(uSunDir)));
             diffuseColor.rgb = mix(diffuseColor.rgb, uSunRimColor, crest * (0.28 + 0.72 * sunCatch) * ${rimStrength.toFixed(3)});

             // Layered atmospheric aerial perspective haze (stronger in valley bases & distant layers)
             float baseMist = 1.0 - smoothstep(${(crestMinY - 2.0).toFixed(2)}, ${crestMaxY.toFixed(2)}, wp.y);
             float hazeAmt = clamp(${hazeStrength.toFixed(3)} + baseMist * ${(hazeStrength * 0.45).toFixed(3)}, 0.0, 0.78);
             diffuseColor.rgb = mix(diffuseColor.rgb, uHazeColor, hazeAmt);
           }`,
        );
    };
  };

  // Layer 1 (r = 28..52m): Gentle rolling sunlit/dusk wooded foothills opening cleanly to the sky
  const foothillOpts: MountainBandOpts = {
    innerR: 27.0,
    peakR: 40.5,
    outerR: 53.0,
    radialSegs: 128,
    baseY: 0.9,
    minPeakH: 2.0,
    maxPeakH: 5.2,
    seed: 1.4,
    northernMassif: false,
    vistaDip: 0.34,
    cragAmp: 0.65,
    lowColor: new THREE.Color("#2f4634"),
    midColor: new THREE.Color("#456145"),
    peakColor: new THREE.Color("#688159"),
  };
  const foothillGeo = buildMountainRingGeometry(foothillOpts);
  const foothillMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.97,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  applyHorizonBandShader(foothillMat, "horizon-band-1-v1", 0.12, 0.16, 3.2, 6.4);
  const foothillMesh = new THREE.Mesh(foothillGeo, foothillMat);
  foothillMesh.receiveShadow = false;
  envPropsGroup.add(foothillMesh);

  // Layer 2 (r = 56..92m): Mid-distant sculpted forested mountain ridges tinted with misty blue-teal / twilight purple haze
  const midRidgeOpts: MountainBandOpts = {
    innerR: 55.0,
    peakR: 72.5,
    outerR: 92.0,
    radialSegs: 128,
    baseY: -0.4,
    minPeakH: 6.0,
    maxPeakH: 13.0,
    seed: 3.1,
    northernMassif: false,
    vistaDip: 0.28,
    cragAmp: 1.25,
    lowColor: new THREE.Color("#334c54"),
    midColor: new THREE.Color("#4a6672"),
    peakColor: new THREE.Color("#738d94"),
  };
  const midRidgeGeo = buildMountainRingGeometry(midRidgeOpts);
  const midRidgeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.97,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  applyHorizonBandShader(midRidgeMat, "horizon-band-2-v1", 0.32, 0.26, 7.0, 13.8);
  const midRidgeMesh = new THREE.Mesh(midRidgeGeo, midRidgeMat);
  midRidgeMesh.receiveShadow = false;
  envPropsGroup.add(midRidgeMesh);

  // Layer 3 (r = 95..140m): Majestic distant alpine peaks catching warm sunlit / golden-sunset ridge highlights
  const farMountainOpts: MountainBandOpts = {
    innerR: 94.0,
    peakR: 117.0,
    outerR: 140.0,
    radialSegs: 128,
    baseY: -2.0,
    minPeakH: 10.5,
    maxPeakH: 21.0,
    seed: 4.9,
    northernMassif: true,
    vistaDip: 0.0,
    cragAmp: 1.85,
    lowColor: new THREE.Color("#425371"),
    midColor: new THREE.Color("#637596"),
    peakColor: new THREE.Color("#c5c2d1"),
  };
  const farMountainGeo = buildMountainRingGeometry(farMountainOpts);
  const farMountainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.10,
  });
  applyHorizonBandShader(farMountainMat, "horizon-band-3-v1", 0.46, 0.44, 13.0, 26.5);
  const farMountainMesh = new THREE.Mesh(farMountainGeo, farMountainMat);
  envPropsGroup.add(farMountainMesh);

  // Distant broadleaf groves firmly rooted on Layer 1 foothill slopes (r = 29..48m, height 2.8..4.8m, ZERO floating trees!)
  const rimTreeCount = 148;
  const rimTreeGeo = buildDistantRimTreeGeometry();
  const rimTreeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  const rimTreeMesh = new THREE.InstancedMesh(rimTreeGeo, rimTreeMat, rimTreeCount);
  const rimOliveDark = new THREE.Color(0x364a38);
  const rimOliveMid = new THREE.Color(0x4b6345);
  const rimOliveWarm = new THREE.Color(0x5e744c);
  for (let i = 0; i < rimTreeCount; i++) {
    // Organic wooded clusters along Layer 1 foothills
    const baseAng = (i / rimTreeCount) * Math.PI * 2;
    const clusterShift = Math.sin(baseAng * 7.0 + 1.2) * 0.08 + (rng() - 0.5) * 0.06;
    const ang = baseAng + clusterShift;
    const dNorth = Math.abs(Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5)));
    const archVista = dNorth < 0.26;
    // Keep northern archway horizon sightline cleanly open to the distant alpine skyline & painted sky
    const rad = archVista
      ? 35.5 + rng() * 11.5
      : 29.5 + rng() * 18.0;

    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    // Sample exact Layer 1 surface height AND check outer square terrain mesh where overlapping, then sink -0.55m!
    const foothillY = evalMountainBandY(foothillOpts, ang, rad);
    const terrainOverlapY =
      Math.abs(tx) <= 28.8 && Math.abs(tz) <= 28.8 ? terrainHeight(tx, tz) : -999;
    const surfaceY = Math.max(foothillY, terrainOverlapY);
    const ty = surfaceY - 0.55;

    dummy.position.set(tx, ty, tz);
    dummy.rotation.set((rng() - 0.5) * 0.05, rng() * Math.PI * 2, (rng() - 0.5) * 0.05);
    // Natural height 2.8..4.8m (geometry base height ~2.4m -> scale 1.16..2.00)
    const sc = (1.16 + rng() * 0.80) * (archVista ? 0.78 : 1.0);
    dummy.scale.set(
      sc * (0.94 + rng() * 0.22),
      sc * (0.92 + rng() * 0.18),
      sc * (0.94 + rng() * 0.22),
    );
    dummy.updateMatrix();
    rimTreeMesh.setMatrixAt(i, dummy.matrix);
    const tintRoll = rng();
    if (tintRoll < 0.55) {
      cTmp.copy(rimOliveDark).lerp(rimOliveMid, rng());
    } else {
      cTmp.copy(rimOliveMid).lerp(rimOliveWarm, rng());
    }
    rimTreeMesh.setColorAt(i, cTmp);
  }
  rimTreeMesh.instanceMatrix.needsUpdate = true;
  if (rimTreeMesh.instanceColor) rimTreeMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(rimTreeMesh);

  // 5b. Handcrafted Painterly Storytelling Details (stepping stones, trail lanterns, mossy logs, stone cairns!)
  const animatedTrees: { obj: THREE.Object3D; phase: number; baseLeanX: number; baseLeanZ: number }[] = [];
  const pulsingLights: { light: THREE.PointLight; base: number; phase: number; amp: number; flicker?: boolean }[] = [];
  const colliders: { x: number; z: number; r: number }[] = [];

  // Warm weathered mossy flagstone stepping stones sunk naturally into the main winding trail
  const stepStoneMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.02,
  });
  for (let i = 0; i < 16; i++) {
    const t = 0.07 + (i / 15) * 0.86;
    const wz = 13.0 - t * 27.5;
    const wx = Math.sin(t * Math.PI * 1.4) * 2.4 + t * 2.2 + (i % 2 === 0 ? 0.32 : -0.32);
    if (Math.hypot(wx - CAMPFIRE_POS.x, wz - CAMPFIRE_POS.z) < 2.2) continue;
    const st = new THREE.Mesh(
      buildRiverBoulderGeometry(
        400 + i * 2.7,
        0.36 + (i % 3) * 0.06,
        0.085,
        0.28 + ((i + 1) % 2) * 0.06,
        i % 2 === 0,
        false,
        "flagstone",
      ),
      stepStoneMat,
    );
    st.position.set(wx, terrainHeight(wx, wz) - 0.022, wz);
    st.rotation.y = rng() * Math.PI * 2;
    st.receiveShadow = true;
    envPropsGroup.add(st);
  }

  // 2 Warm Glowing Wooden Trail Lanterns (Campfire Glade junction + Archway entrance)
  const lanternSpecs: [number, number, number][] = [
    [-2.7, 5.2, -0.45],
    [-0.4, -10.5, 0.35],
  ];
  lanternSpecs.forEach(([lx, lz, rotY], idx) => {
    const { group, light } = buildWoodenTrailLantern(glowTex);
    group.position.set(lx, terrainHeight(lx, lz) - 0.04, lz);
    group.rotation.y = rotY;
    envPropsGroup.add(group);
    addContactShadow(lx, lz, 0.56, 0.56, 0.62);
    colliders.push({ x: lx, z: lz, r: 0.32 });
    pulsingLights.push({ light, base: 2.4, phase: 2.1 + idx * 1.8, amp: 0.35, flicker: true });
  });

  // 2 Fallen Mossy Logs with tiny shelf mushrooms
  const logSpecs: [number, number, number][] = [
    [9.0, 5.8, 0.55],
    [-11.4, 8.2, -0.78],
  ];
  logSpecs.forEach(([lx, lz, rotY], idx) => {
    const log = buildFallenMossyLog(710 + idx * 19);
    log.position.set(lx, terrainHeight(lx, lz) - 0.04, lz);
    log.rotation.y = rotY;
    envPropsGroup.add(log);
    addContactShadow(lx, lz, 1.38, 0.62, 0.66, rotY);
    colliders.push({ x: lx, z: lz, r: 0.92 });
  });

  // 3 Clustered Meadow Stone Cairns
  const cairnSpecs: [number, number][] = [
    [5.4, -5.8],
    [-5.2, -9.8],
    [-4.8, 9.6],
  ];
  cairnSpecs.forEach(([cx, cz], idx) => {
    const cairn = buildStoneCairn(840 + idx * 23);
    cairn.position.set(cx, terrainHeight(cx, cz) - 0.03, cz);
    envPropsGroup.add(cairn);
    addContactShadow(cx, cz, 0.66, 0.62, 0.62);
    colliders.push({ x: cx, z: cz, r: 0.45 });
  });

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
        } else if (std === grassMat || std === fernMat || std === flowerMat || std === reedMat) {
          std.envMapIntensity = 0.16;
        } else if (std === foothillMat || std === midRidgeMat || std === farMountainMat || std === rimTreeMat) {
          std.envMapIntensity = 0.12;
        } else if (std.roughness < 0.45 || std.emissiveIntensity > 1.0) {
          std.envMapIntensity = 1.05;
        } else {
          std.envMapIntensity = 0.38;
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
   * Build 3 distinct tree archetype templates from tree.glb by subtly tinting canopy & bark
   * materials so valley oaks, sunlit amber-olive canopies, and mossy grove trees read clearly apart.
   */
  function buildTreeArchetypeTemplate(
    baseTpl: THREE.Group,
    archetype: TreeArchetype,
  ): THREE.Group {
    const clone = baseTpl.clone(true);
    const canopyTint =
      archetype === "oak"
        ? new THREE.Color(0xd2f0d2) // Rich emerald-forest oak
        : archetype === "sunlit"
          ? new THREE.Color(0xf7e49e) // Warm golden-olive sunlit canopy
          : new THREE.Color(0xbce0c8); // Cool sage-moss grove tree
    const barkTint =
      archetype === "grove"
        ? new THREE.Color(0xc8d8be) // Mossy bark undertone
        : archetype === "sunlit"
          ? new THREE.Color(0xf4e4d0)
          : new THREE.Color(0xe5ddd4);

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
          clonedMat.color.multiply(isCanopy ? canopyTint : barkTint);
        }
        return clonedMat;
      });
      mesh.material = Array.isArray(mesh.material) ? newMats : newMats[0];
    });
    return clone;
  }

  async function loadProps() {
    const [archTpl, cliffTpl, treeTpl, chestTpl, crystalTpl, campfireTpl, shrineTpl] =
      await Promise.all([
        loadNormalizedGlb("/assets/world/archway.glb", 4.1, 1.0),
        loadNormalizedGlb("/assets/world/cliff-rock.glb", 2.8, 1.0),
        loadNormalizedGlb("/assets/world/tree.glb", 5.2, 1.0),
        loadNormalizedGlb("/assets/world/chest.glb", 0.92, 1.5),
        loadNormalizedGlb("/assets/world/crystals.glb", 1.55, 1.15),
        loadNormalizedGlb("/assets/world/campfire.glb", 0.78, 2.2),
        loadNormalizedGlb("/assets/world/shrine.glb", 2.35, 1.8),
      ]);

    // Campfire Glade Hub + grounded stone-ring AO + warm flickering bounce light
    placeProp(campfireTpl, CAMPFIRE_POS.x, CAMPFIRE_POS.z, 0.2, 1.15, -0.02, 1.05);
    addContactShadow(CAMPFIRE_POS.x, CAMPFIRE_POS.z, 1.52, 1.48, 0.72);
    const campLight = new THREE.PointLight(0xff9b42, 4.6, 13.5, 1.48);
    campLight.position.set(
      CAMPFIRE_POS.x,
      terrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z) + 1.1,
      CAMPFIRE_POS.z,
    );
    envPropsGroup.add(campLight);
    pulsingLights.push({ light: campLight, base: 4.6, phase: 0, amp: 0.85, flicker: true });

    // Starter Shrine / Bestiary Pedestal + grounded base AO + cool teal rune glow
    placeProp(shrineTpl, SHRINE_POS.x, SHRINE_POS.z, Math.PI, 1.08, -0.05, 1.65);
    addContactShadow(SHRINE_POS.x, SHRINE_POS.z, 2.2, 2.1, 0.72);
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
    addContactShadow(ARCH_POS.x - 1.85, ARCH_POS.z + 0.15, 1.4, 1.32, 0.76);
    addContactShadow(ARCH_POS.x + 1.85, ARCH_POS.z - 0.15, 1.4, 1.32, 0.76);
    colliders.push({ x: ARCH_POS.x - 1.9, z: ARCH_POS.z, r: 0.8 });
    colliders.push({ x: ARCH_POS.x + 1.9, z: ARCH_POS.z, r: 0.8 });

    // Varied Sculpted Cliff Formations (asymmetric scaling, mirrored X flips, mineral/moss variants + outcrop buttresses!)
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
            clonedMat.roughness = THREE.MathUtils.clamp(clonedMat.roughness + roughOffset, 0.55, 0.98);
          }
          return clonedMat;
        });
        mesh.material = Array.isArray(mesh.material) ? newMats : newMats[0];
      });
      return clone;
    };

    const cliffVariants: (THREE.Group | null)[] = cliffTpl
      ? [
          buildCliffVariant(cliffTpl, 0xd8e2dc, 0.02), // Weathered mossy slate
          buildCliffVariant(cliffTpl, 0xe8e1d6, -0.04), // Warm sunlit granite
          buildCliffVariant(cliffTpl, 0xc3d0dc, 0.05), // Cool shadow basalt
        ]
      : [null, null, null];

    // [x, z, rotY, sx, sy, sz, mirrorX, tiltX, tiltZ, colliderR, variantIdx]
    const cliffSpecs: [number, number, number, number, number, number, boolean, number, number, number, number][] = [
      [-17.5, -10.0, 0.42, 1.38, 1.72, 1.24, false, 0.05, -0.06, 2.6, 0],
      [-7.5, -16.8, -0.28, 1.76, 1.34, 1.42, true, -0.04, 0.05, 2.8, 1],
      [9.5, -16.4, -0.78, 1.44, 1.88, 1.36, false, 0.06, 0.04, 2.8, 2],
      [16.8, -8.5, -1.22, 1.66, 1.28, 1.38, true, -0.05, -0.04, 2.6, 0],
      [17.8, 3.2, -1.78, 1.22, 1.64, 1.44, false, 0.04, -0.05, 2.3, 1],
      [13.4, 14.5, 2.38, 1.52, 1.18, 1.26, true, -0.03, 0.06, 2.2, 2],
      [-14.2, 13.8, 1.08, 1.28, 1.56, 1.42, false, 0.05, -0.04, 2.3, 0],
      [-18.2, 2.4, 1.58, 1.54, 1.16, 1.22, true, -0.04, 0.05, 2.2, 2],
      [11.8, -11.5, 0.72, 0.84, 1.18, 0.96, false, 0.07, -0.05, 1.5, 1],
      [-15.8, -3.5, 1.14, 0.98, 0.74, 0.86, true, -0.05, 0.06, 1.35, 0],
    ];
    cliffSpecs.forEach(([cx, cz, ry, sx, sy, sz, mirrorX, tiltX, tiltZ, cr, vIdx], idx) => {
      const tpl = cliffVariants[vIdx] ?? cliffTpl;
      const scaleVec: [number, number, number] = [mirrorX ? -sx : sx, sy, sz];
      const cliff = placeProp(tpl, cx, cz, ry, scaleVec, -0.32, cr);
      if (cliff) {
        cliff.rotation.x = tiltX;
        cliff.rotation.z = tiltZ;
      }
      addContactShadow(cx, cz, cr * 1.32, cr * 1.18, 0.74, ry);

      // Cluster 2-3 sculpted mossy outcrop boulders & rock buttresses around each cliff base for unique silhouettes
      const buttressCount = idx < 8 ? 3 : 2;
      for (let b = 0; b < buttressCount; b++) {
        const bAng = ry + b * 2.15 + idx * 0.73;
        const bDist = cr * (0.62 + (b % 2) * 0.24);
        const bx = cx + Math.cos(bAng) * bDist;
        const bz = cz + Math.sin(bAng) * bDist;
        const brx = (0.58 + ((idx + b * 3) % 4) * 0.22) * (cr / 2.2);
        const bry = (0.44 + ((idx * 2 + b) % 3) * 0.34) * (b === 0 ? 1.35 : 0.85) * (cr / 2.2);
        const brz = (0.52 + ((idx + b) % 3) * 0.20) * (cr / 2.2);
        const outcrop = new THREE.Mesh(
          buildRiverBoulderGeometry(520 + idx * 17 + b * 7.3, brx, bry, brz, true, false),
          riverStoneMat,
        );
        outcrop.position.set(bx, terrainHeight(bx, bz) + bry * 0.24 - 0.16, bz);
        outcrop.rotation.set(
          (rng() - 0.5) * 0.26,
          bAng + rng() * 0.9,
          (rng() - 0.5) * 0.26,
        );
        outcrop.castShadow = true;
        outcrop.receiveShadow = true;
        envPropsGroup.add(outcrop);
        if (activeEnvMap) tuneEnvMapOnObject(outcrop, true);
      }
    });

    // 3 Distinct Storybook Tree Archetypes around glades & perimeter + grounded canopy/trunk AO
    const treeTemplates: Record<TreeArchetype, THREE.Group | null> = treeTpl
      ? {
          oak: buildTreeArchetypeTemplate(treeTpl, "oak"),
          sunlit: buildTreeArchetypeTemplate(treeTpl, "sunlit"),
          grove: buildTreeArchetypeTemplate(treeTpl, "grove"),
        }
      : { oak: null, sunlit: null, grove: null };

    for (const [tx, tz, ry, sc, archetype] of TREE_SPECS) {
      const tpl = treeTemplates[archetype];
      const propScale: [number, number, number] =
        archetype === "oak"
          ? [sc * 0.92, sc * 1.24, sc * 0.96]
          : archetype === "sunlit"
            ? [sc * 1.24, sc * 0.95, sc * 1.22]
            : [sc * 0.88, sc * 0.84, sc * 0.90];
      const t = placeProp(tpl, tx, tz, ry, propScale, -0.16, 1.05);
      if (t) {
        const leanX = archetype === "oak" ? Math.sin(tx * 0.7) * 0.055 : Math.sin(tz * 0.5) * 0.025;
        const leanZ = archetype === "oak" ? Math.cos(tz * 0.6) * 0.055 : Math.cos(tx * 0.5) * 0.025;
        t.rotation.x = leanX;
        t.rotation.z = leanZ;
        animatedTrees.push({ obj: t, phase: tx * 0.4 + tz * 0.35, baseLeanX: leanX, baseLeanZ: leanZ });
      }
      const shadowRad = archetype === "sunlit" ? 2.15 * sc : archetype === "oak" ? 1.75 * sc : 1.55 * sc;
      addContactShadow(tx, tz, shadowRad, shadowRad * 0.94, 0.70, ry);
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
      addContactShadow(cx, cz, 1.12 * sc, 1.06 * sc, 0.68, ry);
      const cl = new THREE.PointLight(0xb25aff, 2.8, 8.5, 1.55);
      cl.position.set(cx, terrainHeight(cx, cz) + 0.95, cz);
      envPropsGroup.add(cl);
      pulsingLights.push({ light: cl, base: 2.8, phase: cx + cz, amp: 0.48 });
    }

    // Math-Locked Treasure Chests + grounded AO contact shadows
    for (const ch of chests) {
      const m = placeProp(chestTpl, ch.x, ch.z, -0.5, 1.05, -0.02, 0.72);
      if (m) ch.mesh = m;
      addContactShadow(ch.x, ch.z, 0.86, 0.76, 0.72, -0.5);
      const bMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffdf68,
        transparent: true,
        opacity: ch.opened ? 0 : 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(bMat);
      sp.position.set(ch.x, terrainHeight(ch.x, ch.z) + 1.25, ch.z);
      sp.scale.set(0.95, 0.95, 1);
      envPropsGroup.add(sp);
      ch.beacon = sp;
    }
  }

  function markChestOpened(chestId: string) {
    const ch = chests.find((c) => c.id === chestId);
    if (!ch) return;
    ch.opened = true;
    if (ch.beacon) ch.beacon.visible = false;
  }

  // 6. Painted Sky Dome with Luminous Horizon Glow, Drifting Ghibli Cumulus Clouds & Dusk Stars
  const skyUniforms = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color("#1d2b4f") },
    uMid: { value: new THREE.Color("#96637d") },
    uHorizon: { value: new THREE.Color("#ffae68") },
    uGround: { value: new THREE.Color("#3a3748") },
    uMountain: { value: new THREE.Color("#635470") },
    uSunDir: { value: new THREE.Vector3(-17, 13.5, 12).normalize() },
    uSunColor: { value: new THREE.Color("#ffd08e") },
    uCloudColor: { value: new THREE.Color("#ffdaa8") },
    uCloudShadow: { value: new THREE.Color("#6d5578") },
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
        uniform float uStarIntensity;
        uniform float uShowMountains;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float cloudNoise(vec2 p) {
          float v = 0.0;
          v += 0.50 * (0.5 + 0.5 * sin(p.x * 1.45 + sin(p.y * 1.12)));
          v += 0.30 * (0.5 + 0.5 * cos(p.y * 2.45 - p.x * 1.75 + 0.6));
          v += 0.20 * (0.5 + 0.5 * sin(p.x * 4.2 + p.y * 3.7 - 1.2));
          return v;
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;
          vec3 sky;

          if (h >= -0.06) {
            float hPos = max(h, 0.0);
            float t1 = smoothstep(0.0, 0.22, hPos);
            float t2 = smoothstep(0.16, 0.72, hPos);
            sky = mix(uHorizon, uMid, t1);
            sky = mix(sky, uZenith, t2);

            // Rich luminous horizon radiance extending cleanly down to y = 0 (zero dark enclosing wall!)
            float horizonBand = pow(1.0 - clamp(hPos, 0.0, 1.0), 4.2);
            sky = mix(sky, uHorizon * 1.22, horizonBand * 0.52);

            if (uShowMountains > 0.5) {
              // Glowing sun / sunset halo disk
              vec3 sDir = normalize(uSunDir);
              float sDot = max(dot(dir, sDir), 0.0);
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

              // Lush layered drifting Studio Ghibli cumulus clouds visible even near the horizon
              vec2 cloudPlane = dir.xz / (hPos + 0.17);
              vec2 drift1 = cloudPlane * 0.58 + vec2(uTime * 0.009, uTime * 0.003);
              vec2 drift2 = cloudPlane * 1.18 - vec2(uTime * 0.005, -uTime * 0.004);
              float cField = cloudNoise(drift1) * 0.66 + cloudNoise(drift2) * 0.34;
              float cloudFade = smoothstep(0.02, 0.13, hPos) * (1.0 - smoothstep(0.68, 0.96, hPos));
              float cloudMask = smoothstep(0.51, 0.74, cField) * cloudFade;
              float litSide = smoothstep(0.50, 0.82, cField + sDot * 0.22);
              vec3 cCol = mix(uCloudShadow, uCloudColor, litSide);
              cCol += uSunColor * pow(sDot, 5.0) * 0.32;
              sky = mix(sky, cCol, cloudMask * 0.78);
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

  function renderPondReflection(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
  ) {
    if (currentMood === "slateStudio" || !envPropsGroup.visible) {
      waterUniforms.uHasPlanarReflect.value = 0.0;
      return;
    }
    const distToPond = Math.hypot(
      camera.position.x - POND_CENTER.x,
      camera.position.z - POND_CENTER.z,
    );
    if (distToPond > 32.0) {
      waterUniforms.uHasPlanarReflect.value = 0.0;
      return;
    }

    camera.updateMatrixWorld();
    camera.getWorldPosition(_reflCamPos);
    camera.getWorldDirection(_reflLookDir);

    // Mirror virtual camera across horizontal water plane y = POND_WATER_Y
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

    // Compute world-to-reflection-UV projection matrix for pondMat fragment shader
    waterUniforms.uReflectMatrix.value
      .copy(reflectBiasMatrix)
      .multiply(reflectCam.projectionMatrix)
      .multiply(reflectCam.matrixWorldInverse);
    waterUniforms.uHasPlanarReflect.value = THREE.MathUtils.clamp((32.0 - distToPond) / 6.0, 0, 1);

    const prevTarget = renderer.getRenderTarget();
    const prevXrEnabled = renderer.xr.enabled;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;

    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    pondMesh.visible = false;
    submergedCobblesGroup.visible = false;

    renderer.setRenderTarget(pondReflectRT);
    renderer.clear();
    renderer.render(scene, reflectCam);

    pondMesh.visible = true;
    submergedCobblesGroup.visible = true;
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
      cloudColor: "#ffd8a6",
      cloudShadow: "#6d5578",
      starIntensity: 0.90,
      showMountains: 1.0,
      fogColor: "#635a70",
      fogDensity: 0.0068,
      sunPos: [-17, 13.5, 12],
      sunColor: "#ffc97c",
      sunIntensity: 2.2,
      hemiSky: "#7e96c6",
      hemiGround: "#25303b",
      hemiIntensity: 0.48,
      rimColor: "#8ac4e2",
      rimIntensity: 0.66,
      bounceColor: "#4c6288",
      bounceIntensity: 0.24,
      waterDeep: "#0e3743",
      waterShallow: "#3e8b8a",
      foothillTint: "#b2a4b0",
      midRidgeTint: "#a292b2",
      farMountainTint: "#9f94b6",
      horizonHaze: "#8f7592",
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
      cloudShadow: "#96bae0",
      starIntensity: 0.0,
      showMountains: 1.0,
      fogColor: "#aad4ee",
      fogDensity: 0.0046,
      sunPos: [-15, 18.5, 11],
      sunColor: "#fff1d4",
      sunIntensity: 2.65,
      hemiSky: "#7db8e8",
      hemiGround: "#3b5548",
      hemiIntensity: 0.62,
      rimColor: "#c9e6ff",
      rimIntensity: 0.46,
      bounceColor: "#5a8b96",
      bounceIntensity: 0.28,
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
    skyUniforms.uStarIntensity.value = m.starIntensity;
    skyUniforms.uShowMountains.value = m.showMountains;
    skyUniforms.uSunDir.value.copy(sunDirNorm);
    skyUniforms.uSunColor.value.set(m.sunColor);

    // Sync mood-aware reflections, water tint & fog on Pebble Pond water shader
    waterUniforms.uSkyZenith.value.set(m.zenith);
    waterUniforms.uSkyHorizon.value.set(m.horizon);
    waterUniforms.uSunColor.value.set(m.sunColor);
    waterUniforms.uSunDir.value.copy(sunDirNorm);
    waterUniforms.uWaterDeep.value.set(m.waterDeep);
    waterUniforms.uWaterShallow.value.set(m.waterShallow);
    waterUniforms.uFogColor.value.set(m.fogColor);
    waterUniforms.uFogDensity.value = m.fogDensity;

    // Sync layered atmospheric haze & sunlit crest highlights across the 3 horizon mountain bands
    foothillMat.color.set(m.foothillTint);
    midRidgeMat.color.set(m.midRidgeTint);
    farMountainMat.color.set(m.farMountainTint);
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
      if (ch.beacon && !ch.opened) {
        ch.beacon.position.y =
          terrainHeight(ch.x, ch.z) + 1.2 + Math.sin(elapsed * 2.6 + ch.x) * 0.14;
      }
    }
    const wakeFade = Math.max(0, 1 - grassUniforms.uWake.value.y / 0.8);
    const dimming = 1 - 0.78 * Math.min(1, grassUniforms.uBlastStrength.value * 2 * wakeFade);
    for (const f of fireflies) {
      f.sprite.position.x = f.bx + Math.sin(elapsed * f.speed + f.phase) * 0.85;
      f.sprite.position.y = f.by + Math.sin(elapsed * (f.speed * 1.3) + f.phase) * 0.36;
      f.sprite.position.z = f.bz + Math.cos(elapsed * (f.speed * 0.9) + f.phase) * 0.85;
      (f.sprite.material as THREE.SpriteMaterial).opacity =
        (0.21 + 0.19 * Math.sin(elapsed * 2.4 + f.phase)) * dimming;
    }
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
    triggerGrassBlast,
    resolveWorldPosition,
    stampScorch: terrainPaint.stampScorch,
    stampFrost: terrainPaint.stampFrost,
    stampNature: terrainPaint.stampNature,
    clearDecals: terrainPaint.clearDecals,
    chests,
    markChestOpened,
    studioStageGroup,
    envPropsGroup,
    sunLight,
  };
}
