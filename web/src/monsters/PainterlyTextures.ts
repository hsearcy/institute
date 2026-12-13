import * as THREE from "three";

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export const POND_CENTER = { x: -10.5, z: -2.0, rx: 5.4, rz: 4.3 };
export const CAMPFIRE_POS = { x: 0.0, z: 7.5 };
export const SHRINE_POS = { x: 0.0, z: 12.6 };
export const ARCH_POS = { x: 2.4, z: -13.2 };

export type EnvMapMood = "inkwellDusk" | "sunlitMeadow" | "slateStudio";

export interface TerrainPaintSystem {
  texture: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  stampScorch: (wx: number, wz: number, radiusWorld?: number) => void;
  stampFrost: (wx: number, wz: number, radiusWorld?: number) => void;
  stampNature: (wx: number, wz: number, radiusWorld?: number) => void;
  clearDecals: () => void;
  isOnDirtPath: (wx: number, wz: number) => boolean;
  isInPond: (wx: number, wz: number, margin?: number) => boolean;
}

interface TrailSample {
  wx: number;
  wz: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  t: number;
}

function buildTrailSamples(
  count: number,
  evalPt: (t: number) => [number, number],
): TrailSample[] {
  const raw: [number, number][] = [];
  for (let i = 0; i <= count; i++) {
    raw.push(evalPt(i / count));
  }
  return raw.map(([wx, wz], i) => {
    const prev = raw[Math.max(0, i - 1)];
    const next = raw[Math.min(count, i + 1)];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    return { wx, wz, tx, tz, nx: -tz, nz: tx, t: i / count };
  });
}

function drawOrientedEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  angle: number,
) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  ctx.setTransform(c, s, -s, c, x, y);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function createSeamlessMeadowTile(rng: () => number): HTMLCanvasElement {
  const tileSize = 512;
  const tile = makeCanvas(tileSize, tileSize);
  const ctx = tile.getContext("2d")!;

  ctx.fillStyle = "#485930";
  ctx.fillRect(0, 0, tileSize, tileSize);

  const wrapOffsets = [-tileSize, 0, tileSize];

  // Layered soft gouache meadow dabs (seamless wrapped)
  const dabs = ["#536535", "#3f4f2b", "#5c6f3a", "#374626", "#64763d", "#4b5c32"];
  for (let i = 0; i < 420; i++) {
    const x = rng() * tileSize;
    const y = rng() * tileSize;
    const rx = 14 + rng() * 34;
    const ry = 7 + rng() * 17;
    const ang = -0.3 + (rng() - 0.5) * 0.85;
    ctx.fillStyle = dabs[Math.floor(rng() * dabs.length)];
    ctx.globalAlpha = 0.2 + rng() * 0.2;
    for (const ox of wrapOffsets) {
      const px = x + ox;
      if (px + rx < 0 || px - rx > tileSize) continue;
      for (const oy of wrapOffsets) {
        const py = y + oy;
        if (py + rx < 0 || py - rx > tileSize) continue;
        drawOrientedEllipse(ctx, px, py, rx, ry, ang);
      }
    }
  }

  // Crisp Impressionist directional turf brushstrokes (seamless wrapped)
  const strokes = ["#61743c", "#4e5f33", "#364527", "#6f8243", "#43532d", "#7b8a47"];
  for (let i = 0; i < 1600; i++) {
    const x = rng() * tileSize;
    const y = rng() * tileSize;
    const rx = 4.5 + rng() * 11.5;
    const ry = 1.1 + rng() * 2.4;
    const ang = -0.4 + (rng() - 0.5) * 0.72;
    ctx.fillStyle = strokes[Math.floor(rng() * strokes.length)];
    ctx.globalAlpha = 0.24 + rng() * 0.28;
    for (const ox of wrapOffsets) {
      const px = x + ox;
      if (px + rx < 0 || px - rx > tileSize) continue;
      for (const oy of wrapOffsets) {
        const py = y + oy;
        if (py + rx < 0 || py - rx > tileSize) continue;
        drawOrientedEllipse(ctx, px, py, rx, ry, ang);
      }
    }
  }

  // Micro sunlit leaf-tip & clover speckles
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const tips = ["#7e9149", "#697e40", "#303d22", "#889652"];
  for (let i = 0; i < 650; i++) {
    const x = rng() * tileSize;
    const y = rng() * tileSize;
    const r = 0.9 + rng() * 1.9;
    ctx.fillStyle = tips[Math.floor(rng() * tips.length)];
    ctx.globalAlpha = 0.22 + rng() * 0.25;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  return tile;
}

function createSeamlessTurfBumpTile(rng: () => number): HTMLCanvasElement {
  const tileSize = 256;
  const tile = makeCanvas(tileSize, tileSize);
  const ctx = tile.getContext("2d")!;

  ctx.fillStyle = "rgb(126,126,126)";
  ctx.fillRect(0, 0, tileSize, tileSize);

  const wrapOffsets = [-tileSize, 0, tileSize];
  for (let i = 0; i < 900; i++) {
    const x = rng() * tileSize;
    const y = rng() * tileSize;
    const rx = 2.8 + rng() * 7.2;
    const ry = 0.9 + rng() * 2.0;
    const ang = -0.35 + (rng() - 0.5) * 0.78;
    const v = rng() > 0.44 ? 142 + Math.floor(rng() * 28) : 96 + Math.floor(rng() * 22);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.globalAlpha = 0.34 + rng() * 0.28;
    for (const ox of wrapOffsets) {
      const px = x + ox;
      if (px + rx < 0 || px - rx > tileSize) continue;
      for (const oy of wrapOffsets) {
        const py = y + oy;
        if (py + rx < 0 || py - rx > tileSize) continue;
        drawOrientedEllipse(ctx, px, py, rx, ry, ang);
      }
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  return tile;
}

/**
 * Hand-painted Inkwell Valley 2048×2048 PBR terrain system (albedo + 1024×1024 bump & roughness)
 * with Impressionist meadow brushwork, organically feathered footpaths, embedded pebbles & stepping
 * stones, a layered underwater pebble pond basin with glossy wet shoreline, and live spell decals.
 */
export function createTerrainPaintSystem(worldSpan = 58): TerrainPaintSystem {
  const size = 2048;
  const pbrSize = 1024;
  const pxPerMeter = size / worldSpan;
  const pbrPxPerMeter = pbrSize / worldSpan;

  const baseCanvas = makeCanvas(size, size);
  const bctx = baseCanvas.getContext("2d")!;

  const bumpCanvas = makeCanvas(pbrSize, pbrSize);
  const hctx = bumpCanvas.getContext("2d")!;

  const baseRoughCanvas = makeCanvas(pbrSize, pbrSize);
  const rctx = baseRoughCanvas.getContext("2d")!;

  const rng = makeRng(42071);

  const worldToUV = (wx: number, wz: number): [number, number] => [
    (wx / worldSpan + 0.5) * size,
    (wz / worldSpan + 0.5) * size,
  ];
  const worldToPbr = (wx: number, wz: number): [number, number] => [
    (wx / worldSpan + 0.5) * pbrSize,
    (wz / worldSpan + 0.5) * pbrSize,
  ];

  // Helper to trace an organically perturbed oval path (used for pond & clearings)
  const traceOrganicOval = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    phase: number,
    wobble = 0.055,
    steps = 56,
  ) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const mod =
        1 +
        wobble * Math.sin(a * 3 + phase) +
        wobble * 0.62 * Math.cos(a * 5 - phase * 1.3) +
        wobble * 0.34 * Math.sin(a * 8 + phase * 0.7);
      const px = cx + Math.cos(a) * rx * mod;
      const py = cy + Math.sin(a) * ry * mod;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // =========================================================================
  // 1. BASE PBR LAYERS (Meadow Turf Grain + Matte Velvety Roughness)
  // =========================================================================
  const bumpTile = createSeamlessTurfBumpTile(makeRng(77113));
  const bumpPattern = hctx.createPattern(bumpTile, "repeat");
  if (bumpPattern) {
    hctx.fillStyle = bumpPattern;
    hctx.fillRect(0, 0, pbrSize, pbrSize);
  } else {
    hctx.fillStyle = "rgb(128,128,128)";
    hctx.fillRect(0, 0, pbrSize, pbrSize);
  }

  // Velvety matte grass base roughness (~0.92 -> rgb 235)
  rctx.fillStyle = "rgb(235,235,235)";
  rctx.fillRect(0, 0, pbrSize, pbrSize);
  for (let i = 0; i < 420; i++) {
    const x = rng() * pbrSize;
    const y = rng() * pbrSize;
    const rx = 18 + rng() * 58;
    const ry = 10 + rng() * 34;
    const v = 224 + Math.floor(rng() * 22);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.globalAlpha = 0.24;
    drawOrientedEllipse(rctx, x, y, rx, ry, rng() * Math.PI);
  }
  rctx.setTransform(1, 0, 0, 1, 0, 0);
  rctx.globalAlpha = 1;

  // =========================================================================
  // 2. RICH PAINTERLY MEADOW BED (2048×2048 Multi-Layer Impressionist Base)
  // =========================================================================
  const meadowTile = createSeamlessMeadowTile(makeRng(90317));
  const meadowPattern = bctx.createPattern(meadowTile, "repeat");
  if (meadowPattern) {
    bctx.fillStyle = meadowPattern;
    bctx.fillRect(0, 0, size, size);
  } else {
    bctx.fillStyle = "#485930";
    bctx.fillRect(0, 0, size, size);
  }

  // Valley lighting value vignette (warm sunlit central meadow -> deep mossy rim)
  const valleyGrad = bctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.06,
    size * 0.5,
    size * 0.5,
    size * 0.66,
  );
  valleyGrad.addColorStop(0, "rgba(116, 134, 62, 0.24)");
  valleyGrad.addColorStop(0.52, "rgba(62, 78, 42, 0.14)");
  valleyGrad.addColorStop(0.84, "rgba(34, 48, 30, 0.42)");
  valleyGrad.addColorStop(1, "rgba(22, 33, 24, 0.68)");
  bctx.fillStyle = valleyGrad;
  bctx.fillRect(0, 0, size, size);

  // Non-repeating macro gouache washes to break all tile periodicity
  const macroWashes = [
    "#576a38",
    "#3d4d2a",
    "#2f3e24",
    "#63743d",
    "#46562e",
    "#6e7e42",
  ];
  for (let i = 0; i < 480; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 64 + rng() * 170;
    const ry = 32 + rng() * 88;
    const ang = -0.28 + (rng() - 0.5) * 0.7;
    bctx.fillStyle = macroWashes[Math.floor(rng() * macroWashes.length)];
    bctx.globalAlpha = 0.14 + rng() * 0.14;
    drawOrientedEllipse(bctx, x, y, rx, ry, ang);
  }
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalAlpha = 1;

  // Sun-dappled warm spring-green glades in open meadow pockets
  const sunDapples: [number, number, number][] = [
    [4.4, -0.8, 5.2],
    [-2.8, -4.6, 4.6],
    [6.8, 2.4, 4.2],
    [-4.2, 4.2, 4.0],
    [1.6, -7.8, 4.5],
    [9.4, -2.5, 4.0],
  ];
  for (const [sx, sz, srad] of sunDapples) {
    const [ux, uy] = worldToUV(sx, sz);
    const r = srad * pxPerMeter;
    const sg = bctx.createRadialGradient(ux, uy, r * 0.1, ux, uy, r);
    sg.addColorStop(0, "rgba(134, 152, 74, 0.28)");
    sg.addColorStop(0.55, "rgba(108, 128, 60, 0.13)");
    sg.addColorStop(1, "rgba(86, 104, 52, 0)");
    bctx.fillStyle = sg;
    bctx.beginPath();
    bctx.arc(ux, uy, r, 0, Math.PI * 2);
    bctx.fill();
  }

  // Deep mossy canopy shade + sun-cast understory shade lobes under ALL 14 foreground trees & 10 cliff outcrops
  const treeShadeZones: [number, number, number, number][] = [
    [-6.8, 10.6, 4.2, 0.70],
    [7.4, 10.2, 4.4, 0.70],
    [-13.5, 6.2, 4.3, 0.74],
    [12.8, 5.4, 4.1, 0.68],
    [-15.6, -7.8, 4.4, 0.74],
    [-4.2, -14.8, 3.9, 0.70],
    [13.4, -4.4, 4.3, 0.70],
    [6.2, -14.4, 3.9, 0.68],
    [-11.2, 12.2, 3.9, 0.68],
    [11.0, 12.6, 4.0, 0.70],
    [-16.2, -1.0, 4.2, 0.70],
    [15.6, -0.8, 4.1, 0.68],
    [0.8, -17.2, 4.3, 0.70],
    [-9.5, -14.8, 4.1, 0.70],
  ];
  const cliffShadeZones: [number, number, number, number][] = [
    [-17.5, -10.0, 4.8, 0.56],
    [-7.5, -16.8, 5.0, 0.56],
    [9.5, -16.4, 5.2, 0.56],
    [16.8, -8.5, 4.8, 0.54],
    [17.8, 3.2, 4.4, 0.52],
    [13.4, 14.5, 4.4, 0.52],
    [-14.2, 13.8, 4.6, 0.52],
    [-18.2, 2.4, 4.4, 0.52],
    [11.8, -11.5, 3.2, 0.50],
    [-15.8, -3.5, 3.0, 0.50],
  ];
  const shadeZones: [number, number, number, number][] = [
    ...treeShadeZones,
    ...cliffShadeZones,
  ];
  for (let zIdx = 0; zIdx < shadeZones.length; zIdx++) {
    const [tx, tz, rad, alpha] = shadeZones[zIdx];
    const isTree = zIdx < treeShadeZones.length;
    const [ux, uy] = worldToUV(tx, tz);
    const r = rad * pxPerMeter;
    const tg = bctx.createRadialGradient(ux, uy, r * 0.08, ux, uy, r);
    tg.addColorStop(0, `rgba(11, 27, 20, ${alpha})`);
    tg.addColorStop(0.48, `rgba(20, 38, 25, ${alpha * 0.68})`);
    tg.addColorStop(0.80, `rgba(30, 46, 28, ${alpha * 0.28})`);
    tg.addColorStop(1, "rgba(40, 54, 32, 0)");
    bctx.fillStyle = tg;
    bctx.beginPath();
    bctx.arc(ux, uy, r, 0, Math.PI * 2);
    bctx.fill();

    // Directional sun-cast cool-emerald understory pool aligned with the sun shadow (+0.817, -0.577)
    if (isTree) {
      const castShift = rad * 0.48;
      const [cx, cy] = worldToUV(tx + 0.817 * castShift, tz - 0.577 * castShift);
      const cr = rad * 0.88 * pxPerMeter;
      const cg = bctx.createRadialGradient(cx, cy, cr * 0.12, cx, cy, cr);
      cg.addColorStop(0, `rgba(12, 29, 23, ${alpha * 0.52})`);
      cg.addColorStop(0.58, `rgba(22, 41, 28, ${alpha * 0.28})`);
      cg.addColorStop(1, "rgba(34, 48, 30, 0)");
      bctx.fillStyle = cg;
      bctx.beginPath();
      bctx.arc(cx, cy, cr, 0, Math.PI * 2);
      bctx.fill();
    }

    // Slightly damp cooler moss roughness under dense canopies (~0.83 -> 212)
    const [px, py] = worldToPbr(tx, tz);
    const pr = rad * pbrPxPerMeter;
    const rg = rctx.createRadialGradient(px, py, pr * 0.15, px, py, pr);
    rg.addColorStop(0, "rgba(210, 210, 210, 0.62)");
    rg.addColorStop(1, "rgba(235, 235, 235, 0)");
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(px, py, pr, 0, Math.PI * 2);
    rctx.fill();
  }

  // Subtle mossy root-collar mottling & humus around foreground tree trunks
  for (const [tx, tz] of treeShadeZones) {
    const [ux, uy] = worldToUV(tx, tz);
    const [px, py] = worldToPbr(tx, tz);
    const collarR = 1.65 * pxPerMeter;
    const hum = bctx.createRadialGradient(ux, uy, collarR * 0.12, ux, uy, collarR);
    hum.addColorStop(0, "rgba(46, 36, 25, 0.62)");
    hum.addColorStop(0.45, "rgba(34, 46, 24, 0.42)");
    hum.addColorStop(1, "rgba(38, 52, 26, 0)");
    bctx.fillStyle = hum;
    bctx.beginPath();
    bctx.arc(ux, uy, collarR, 0, Math.PI * 2);
    bctx.fill();

    // Radiating mossy root tendrils & woodland floor humus flecks
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + (rng() - 0.5) * 0.35;
      const dist = (0.45 + rng() * 0.95) * pxPerMeter;
      bctx.fillStyle = k % 3 === 0 ? "#4c3b2a" : k % 3 === 1 ? "#355226" : "#253a1d";
      bctx.globalAlpha = 0.38 + rng() * 0.24;
      drawOrientedEllipse(
        bctx,
        ux + Math.cos(a) * dist,
        uy + Math.sin(a) * dist,
        (0.28 + rng() * 0.34) * pxPerMeter,
        (0.07 + rng() * 0.11) * pxPerMeter,
        a,
      );

      const pDist = (dist / size) * pbrSize;
      const bv = k % 2 === 0 ? 158 : 102;
      hctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      hctx.globalAlpha = 0.44;
      drawOrientedEllipse(
        hctx,
        px + Math.cos(a) * pDist,
        py + Math.sin(a) * pDist,
        (0.24 + rng() * 0.28) * pbrPxPerMeter,
        (0.06 + rng() * 0.09) * pbrPxPerMeter,
        a,
      );
    }
  }
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  hctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalAlpha = 1;
  hctx.globalAlpha = 1;

  // Rocky talus & mossy scree mottling around perimeter cliff bases
  for (const [cx, cz, rad] of cliffShadeZones) {
    for (let k = 0; k < 14; k++) {
      const a = rng() * Math.PI * 2;
      const d = (0.35 + rng() * 0.72) * rad;
      const [ux, uy] = worldToUV(cx + Math.cos(a) * d, cz + Math.sin(a) * d);
      const [px, py] = worldToPbr(cx + Math.cos(a) * d, cz + Math.sin(a) * d);
      bctx.fillStyle = k % 3 === 0 ? "#484f52" : k % 3 === 1 ? "#344729" : "#3a3d3b";
      bctx.globalAlpha = 0.34 + rng() * 0.22;
      drawOrientedEllipse(
        bctx,
        ux,
        uy,
        (0.18 + rng() * 0.34) * pxPerMeter,
        (0.10 + rng() * 0.20) * pxPerMeter,
        rng() * Math.PI,
      );
      const bv = k % 2 === 0 ? 168 : 96;
      hctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      hctx.globalAlpha = 0.42;
      drawOrientedEllipse(
        hctx,
        px,
        py,
        (0.16 + rng() * 0.28) * pbrPxPerMeter,
        (0.09 + rng() * 0.16) * pbrPxPerMeter,
        rng() * Math.PI,
      );
    }
  }
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  hctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalAlpha = 1;
  hctx.globalAlpha = 1;

  // Amethyst cliff cool slate-violet mineral undertone in the northeast
  const [ax, ay] = worldToUV(6.5, -14.5);
  const ar = 9.8 * pxPerMeter;
  const cliffGrad = bctx.createRadialGradient(ax, ay, ar * 0.1, ax, ay, ar);
  cliffGrad.addColorStop(0, "rgba(68, 59, 86, 0.58)");
  cliffGrad.addColorStop(0.55, "rgba(58, 55, 72, 0.28)");
  cliffGrad.addColorStop(1, "rgba(56, 68, 42, 0)");
  bctx.fillStyle = cliffGrad;
  bctx.beginPath();
  bctx.arc(ax, ay, ar, 0, Math.PI * 2);
  bctx.fill();

  // Non-repeating crisp foreground directional grass brushstrokes across 2048×2048
  const fgStrokes = ["#63753d", "#516334", "#374626", "#728545", "#43532d", "#81904b"];
  for (let i = 0; i < 3800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 7 + rng() * 19;
    const ry = 1.6 + rng() * 3.8;
    const ang = -0.34 + (rng() - 0.5) * 0.72;
    bctx.fillStyle = fgStrokes[Math.floor(rng() * fgStrokes.length)];
    bctx.globalAlpha = 0.2 + rng() * 0.24;
    drawOrientedEllipse(bctx, x, y, rx, ry, ang);
  }
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalAlpha = 1;

  // Painterly clover-patch clusters & subtle meadow flower flecks
  const cloverCols = ["#587336", "#6b8540", "#49612f", "#79934a"];
  for (let i = 0; i < 150; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const clusterR = 14 + rng() * 28;
    const leaves = 6 + Math.floor(rng() * 7);
    const baseCol = cloverCols[Math.floor(rng() * cloverCols.length)];
    for (let j = 0; j < leaves; j++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * clusterR;
      const lx = cx + Math.cos(a) * d;
      const ly = cy + Math.sin(a) * d;
      const lr = 3.2 + rng() * 5.2;
      bctx.fillStyle = baseCol;
      bctx.globalAlpha = 0.34 + rng() * 0.24;
      bctx.beginPath();
      bctx.arc(lx, ly, lr, 0, Math.PI * 2);
      bctx.fill();
    }
    // Occasional subtle warm meadow bloom speck in clover patch
    if (rng() > 0.52) {
      bctx.fillStyle = rng() > 0.45 ? "#e6dfa8" : "#e6c96c";
      bctx.globalAlpha = 0.58;
      for (let k = 0; k < 2 + Math.floor(rng() * 3); k++) {
        bctx.beginPath();
        bctx.arc(
          cx + (rng() - 0.5) * clusterR * 1.1,
          cy + (rng() - 0.5) * clusterR * 1.1,
          1.4 + rng() * 1.4,
          0,
          Math.PI * 2,
        );
        bctx.fill();
      }
    }
    // Subtle raised moss pillow in bumpMap
    const bx = (cx / size) * pbrSize;
    const by = (cy / size) * pbrSize;
    const br = (clusterR / size) * pbrSize;
    const bg = hctx.createRadialGradient(bx, by, br * 0.1, bx, by, br);
    bg.addColorStop(0, "rgba(156, 156, 156, 0.34)");
    bg.addColorStop(1, "rgba(128, 128, 128, 0)");
    hctx.fillStyle = bg;
    hctx.beginPath();
    hctx.arc(bx, by, br, 0, Math.PI * 2);
    hctx.fill();
  }
  bctx.globalAlpha = 1;

  // =========================================================================
  // 3. ORGANIC FEATHERED TRAILS & CLEARINGS (Warm Earth, Ruts, Stepping Stones, Pebbles)
  // =========================================================================
  const mainTrail = buildTrailSamples(64, (t) => [
    Math.sin(t * Math.PI * 1.4) * 2.4 + t * 2.2,
    13.0 - t * 27.5,
  ]);
  const pondTrail = buildTrailSamples(40, (t) => [
    0.6 - t * 8.2,
    5.5 - t * 5.8 + Math.sin(t * Math.PI) * 1.4,
  ]);

  // Helper: paint a crisp hand-painted stone or pebble across albedo + bump + roughness
  const paintStone = (
    wx: number,
    wz: number,
    rxWorld: number,
    ryWorld: number,
    angle: number,
    faceColor: string,
    hiColor: string,
    rimColor: string,
    bumpHeight: number,
    roughByte: number,
    isFlatSlab = false,
  ) => {
    const [ux, uy] = worldToUV(wx, wz);
    const rx = rxWorld * pxPerMeter;
    const ry = ryWorld * pxPerMeter;

    // Albedo: recessed dark contact rim -> stone face -> sunlit warm bevel highlight
    bctx.fillStyle = rimColor;
    bctx.globalAlpha = isFlatSlab ? 0.62 : 0.48;
    drawOrientedEllipse(bctx, ux + rx * 0.08, uy + ry * 0.12, rx * 1.12, ry * 1.12, angle);

    bctx.fillStyle = faceColor;
    bctx.globalAlpha = isFlatSlab ? 0.92 : 0.88;
    drawOrientedEllipse(bctx, ux, uy, rx, ry, angle);

    bctx.fillStyle = hiColor;
    bctx.globalAlpha = isFlatSlab ? 0.44 : 0.56;
    drawOrientedEllipse(
      bctx,
      ux - rx * 0.2,
      uy - ry * 0.22,
      rx * (isFlatSlab ? 0.66 : 0.5),
      ry * (isFlatSlab ? 0.62 : 0.45),
      angle,
    );

    // BumpMap: dark recessed socket rim -> crisp raised pebble/stone dome
    const [px, py] = worldToPbr(wx, wz);
    const prx = Math.max(1.2, rxWorld * pbrPxPerMeter);
    const pry = Math.max(1.2, ryWorld * pbrPxPerMeter);

    hctx.fillStyle = isFlatSlab ? "rgb(76,76,76)" : "rgb(92,92,92)";
    hctx.globalAlpha = 0.72;
    drawOrientedEllipse(hctx, px, py, prx * 1.18, pry * 1.18, angle);

    hctx.fillStyle = `rgb(${bumpHeight},${bumpHeight},${bumpHeight})`;
    hctx.globalAlpha = 0.94;
    drawOrientedEllipse(hctx, px, py, prx, pry, angle);

    if (!isFlatSlab && prx > 2.2) {
      const crown = Math.min(248, bumpHeight + 22);
      hctx.fillStyle = `rgb(${crown},${crown},${crown})`;
      hctx.globalAlpha = 0.68;
      drawOrientedEllipse(hctx, px - prx * 0.12, py - pry * 0.12, prx * 0.55, pry * 0.55, angle);
    }

    // RoughnessMap: smoother satin/glossy stone surface
    rctx.fillStyle = `rgb(${roughByte},${roughByte},${roughByte})`;
    rctx.globalAlpha = 0.88;
    drawOrientedEllipse(rctx, px, py, prx * 1.02, pry * 1.02, angle);
  };

  // Paint organically feathered dirt trails with variable width, ruts, and sandy highlights
  const paintFeatheredTrail = (samples: TrailSample[], baseHalfWidth: number) => {
    const earthTones = ["#6a533e", "#5d4937", "#745c45", "#564433"];

    // Pass A: Soft mossy-umber outer verge with irregular organic wobble
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const mod = 1 + 0.18 * Math.sin(s.t * 17.3 + 0.4) + 0.11 * Math.cos(s.t * 31.7);
      const vergeR = baseHalfWidth * 1.52 * mod;
      const latJitter = (rng() - 0.5) * 0.28;
      const [ux, uy] = worldToUV(s.wx + s.nx * latJitter, s.wz + s.nz * latJitter);
      const rPx = vergeR * pxPerMeter;
      const vg = bctx.createRadialGradient(ux, uy, rPx * 0.2, ux, uy, rPx);
      vg.addColorStop(0, "rgba(76, 65, 45, 0.34)");
      vg.addColorStop(0.62, "rgba(68, 62, 42, 0.18)");
      vg.addColorStop(1, "rgba(64, 74, 42, 0)");
      bctx.fillStyle = vg;
      bctx.beginPath();
      bctx.arc(ux, uy, rPx, 0, Math.PI * 2);
      bctx.fill();

      // Satin-mineral trail roughness (~0.76 -> 194)
      const [px, py] = worldToPbr(s.wx, s.wz);
      const pr = baseHalfWidth * 1.32 * mod * pbrPxPerMeter;
      const rg = rctx.createRadialGradient(px, py, pr * 0.25, px, py, pr);
      rg.addColorStop(0, "rgba(192, 192, 192, 0.72)");
      rg.addColorStop(0.68, "rgba(208, 208, 208, 0.35)");
      rg.addColorStop(1, "rgba(235, 235, 235, 0)");
      rctx.fillStyle = rg;
      rctx.beginPath();
      rctx.arc(px, py, pr, 0, Math.PI * 2);
      rctx.fill();
    }

    // Pass B: Multi-tone warm packed earth body (dappled organic dabs, NOT sharp tubes)
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const mod = 1 + 0.15 * Math.sin(s.t * 15.1 + 1.2) + 0.09 * Math.cos(s.t * 27.9);
      const hw = baseHalfWidth * mod;
      const [ux, uy] = worldToUV(s.wx, s.wz);
      const rPx = hw * pxPerMeter;

      const eg = bctx.createRadialGradient(ux, uy, rPx * 0.12, ux, uy, rPx * 1.06);
      eg.addColorStop(0, "rgba(112, 89, 66, 0.62)");
      eg.addColorStop(0.58, "rgba(96, 75, 56, 0.44)");
      eg.addColorStop(0.86, "rgba(78, 63, 47, 0.2)");
      eg.addColorStop(1, "rgba(68, 66, 44, 0)");
      bctx.fillStyle = eg;
      bctx.beginPath();
      bctx.arc(ux, uy, rPx * 1.06, 0, Math.PI * 2);
      bctx.fill();

      // Painterly earth brush dabs aligned along the trail tangent
      const ang = Math.atan2(s.tz, s.tx);
      for (let d = 0; d < 4; d++) {
        const offN = (rng() - 0.5) * hw * 1.35;
        const offT = (rng() - 0.5) * 0.45;
        const [dx, dy] = worldToUV(
          s.wx + s.nx * offN + s.tx * offT,
          s.wz + s.nz * offN + s.tz * offT,
        );
        bctx.fillStyle = earthTones[Math.floor(rng() * earthTones.length)];
        bctx.globalAlpha = 0.24 + rng() * 0.2;
        drawOrientedEllipse(
          bctx,
          dx,
          dy,
          (0.32 + rng() * 0.42) * pxPerMeter,
          (0.12 + rng() * 0.19) * pxPerMeter,
          ang + (rng() - 0.5) * 0.35,
        );
      }
    }
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalAlpha = 1;

    // Pass C: Worn footpath/wagon ruts + sunlit sandy center crown
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const ang = Math.atan2(s.tz, s.tx);
      const rutSep = baseHalfWidth * 0.38;

      // Twin darker worn ruts (recessed in bumpMap!)
      for (const side of [-1, 1]) {
        const rxW = s.wx + s.nx * rutSep * side;
        const rzW = s.wz + s.nz * rutSep * side;
        const [ux, uy] = worldToUV(rxW, rzW);
        bctx.fillStyle = "#4f3d2e";
        bctx.globalAlpha = 0.25;
        drawOrientedEllipse(
          bctx,
          ux,
          uy,
          0.42 * pxPerMeter,
          0.16 * pxPerMeter,
          ang,
        );

        const [px, py] = worldToPbr(rxW, rzW);
        hctx.fillStyle = "rgb(94,94,94)";
        hctx.globalAlpha = 0.3;
        drawOrientedEllipse(
          hctx,
          px,
          py,
          0.42 * pbrPxPerMeter,
          0.16 * pbrPxPerMeter,
          ang,
        );
      }

      // Warm sun-baked sandy-ochre highlight ridge down the middle
      const [cx, cy] = worldToUV(s.wx, s.wz);
      bctx.fillStyle = i % 2 === 0 ? "#8a7054" : "#7e654b";
      bctx.globalAlpha = 0.28;
      drawOrientedEllipse(
        bctx,
        cx,
        cy,
        0.48 * pxPerMeter,
        0.22 * pxPerMeter,
        ang + (rng() - 0.5) * 0.15,
      );

      // Subtle raised packed crown in bumpMap
      const [pCx, pCy] = worldToPbr(s.wx, s.wz);
      hctx.fillStyle = "rgb(142,142,142)";
      hctx.globalAlpha = 0.22;
      drawOrientedEllipse(
        hctx,
        pCx,
        pCy,
        0.42 * pbrPxPerMeter,
        0.18 * pbrPxPerMeter,
        ang,
      );
    }
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    hctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalAlpha = 1;
    hctx.globalAlpha = 1;

  // Pass D: Crisp high-contrast irregular gravel, sand, soil cracks & micro-pebble grit (rich close-range trail texture!)
    const gritPalette: [string, string, string][] = [
      ["#7b6a56", "#a8957c", "#32271d"],
      ["#64584b", "#8d8070", "#2c241c"],
      ["#907d63", "#b9a68b", "#3c3125"],
      ["#58544b", "#7c776b", "#282621"],
      ["#765c47", "#9f8268", "#35261b"],
    ];

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const ang = Math.atan2(s.tz, s.tx);
      // High-frequency fine gravel & pebble grit along ruts and verges (crisp close-range soil texture!)
      const gritCount = 14 + Math.floor(rng() * 7);
      for (let p = 0; p < gritCount; p++) {
        const lat = (rng() - 0.5) * baseHalfWidth * 2.22;
        const along = (rng() - 0.5) * 0.64;
        const wx = s.wx + s.nx * lat + s.tx * along;
        const wz = s.wz + s.nz * lat + s.tz * along;
        const pal = gritPalette[Math.floor(rng() * gritPalette.length)];
        const pr = 0.022 + rng() * 0.048;
        paintStone(
          wx,
          wz,
          pr * (0.9 + rng() * 0.58),
          pr * (0.62 + rng() * 0.42),
          rng() * Math.PI,
          pal[0],
          pal[1],
          pal[2],
          166 + Math.floor(rng() * 54),
          172 + Math.floor(rng() * 32),
          false,
        );
      }

      // Fine warm sand, dark humus & micro-crevice flecks in albedo + high-contrast bumpMap
      for (let g = 0; g < 18; g++) {
        const lat = (rng() - 0.5) * baseHalfWidth * 2.02;
        const along = (rng() - 0.5) * 0.60;
        const wx = s.wx + s.nx * lat + s.tx * along;
        const wz = s.wz + s.nz * lat + s.tz * along;
        const [ux, uy] = worldToUV(wx, wz);
        bctx.fillStyle = g % 4 === 0 ? "#a99272" : g % 4 === 1 ? "#3e2f22" : g % 4 === 2 ? "#7a634b" : "#564535";
        bctx.globalAlpha = 0.34 + rng() * 0.28;
        bctx.beginPath();
        bctx.arc(ux, uy, 0.9 + rng() * 1.8, 0, Math.PI * 2);
        bctx.fill();

        const [px, py] = worldToPbr(wx, wz);
        const bv = g % 2 === 0 ? 158 + Math.floor(rng() * 36) : 78 + Math.floor(rng() * 26);
        hctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        hctx.globalAlpha = 0.54;
        hctx.beginPath();
        hctx.arc(px, py, 0.8 + rng() * 1.4, 0, Math.PI * 2);
        hctx.fill();
      }

      // Subtle dark packed-earth rain rills / soil texture streaks parallel to trail
      if (i % 2 === 0) {
        const lat = (rng() - 0.5) * baseHalfWidth * 1.15;
        const [ux, uy] = worldToUV(s.wx + s.nx * lat, s.wz + s.nz * lat);
        const [px, py] = worldToPbr(s.wx + s.nx * lat, s.wz + s.nz * lat);
        bctx.fillStyle = "#453426";
        bctx.globalAlpha = 0.24;
        drawOrientedEllipse(bctx, ux, uy, 0.34 * pxPerMeter, 0.032 * pxPerMeter, ang + (rng() - 0.5) * 0.22);
        hctx.fillStyle = "rgb(82,82,82)";
        hctx.globalAlpha = 0.42;
        drawOrientedEllipse(hctx, px, py, 0.34 * pbrPxPerMeter, 0.035 * pbrPxPerMeter, ang + (rng() - 0.5) * 0.22);
      }
    }
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    hctx.setTransform(1, 0, 0, 1, 0, 0);
    rctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalAlpha = 1;
    hctx.globalAlpha = 1;
    rctx.globalAlpha = 1;

    // Pass E: Organic feathered grass-to-dirt edges (encroaching moss creepers, tufts & edge dust)
    const edgeGrassCols = ["#586b37", "#485a30", "#687a3f", "#3e4f2a", "#5f7439"];
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const mod = 1 + 0.15 * Math.sin(s.t * 15.1 + 1.2) + 0.09 * Math.cos(s.t * 27.9);
      const edgeDist = baseHalfWidth * mod;

      for (const side of [-1, 1]) {
        // 3 irregular grass/moss tufts encroaching across the dirt verge
        for (let k = 0; k < 3; k++) {
          const lat = side * (edgeDist * (0.72 + rng() * 0.52));
          const along = (rng() - 0.5) * 0.55;
          const wx = s.wx + s.nx * lat + s.tx * along;
          const wz = s.wz + s.nz * lat + s.tz * along;
          const [ux, uy] = worldToUV(wx, wz);

          // Soft creeping moss patch
          bctx.fillStyle = edgeGrassCols[Math.floor(rng() * edgeGrassCols.length)];
          bctx.globalAlpha = 0.42 + rng() * 0.28;
          drawOrientedEllipse(
            bctx,
            ux,
            uy,
            (0.14 + rng() * 0.24) * pxPerMeter,
            (0.07 + rng() * 0.14) * pxPerMeter,
            rng() * Math.PI,
          );

          // Crisp grass-blade strokes pointing subtly over the trail margin
          const bladeAng = Math.atan2(-s.nz * side, -s.nx * side) + (rng() - 0.5) * 1.1;
          bctx.fillStyle = edgeGrassCols[Math.floor(rng() * edgeGrassCols.length)];
          bctx.globalAlpha = 0.55 + rng() * 0.25;
          drawOrientedEllipse(
            bctx,
            ux,
            uy,
            (0.14 + rng() * 0.16) * pxPerMeter,
            (0.025 + rng() * 0.035) * pxPerMeter,
            bladeAng,
          );
        }
      }
    }
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalAlpha = 1;
  };

  paintFeatheredTrail(mainTrail, 1.32);
  paintFeatheredTrail(pondTrail, 1.05);

  // Organic multi-lobe earth clearings (Campfire Glade, Shrine Plaza, Archway Threshold)
  const clearings: {
    cx: number;
    cz: number;
    rad: number;
    phase: number;
    ringStones: number;
    hearthAsh?: boolean;
    mossyPlaza?: boolean;
  }[] = [
    { cx: CAMPFIRE_POS.x, cz: CAMPFIRE_POS.z, rad: 4.3, phase: 0.4, ringStones: 14, hearthAsh: true },
    { cx: SHRINE_POS.x, cz: SHRINE_POS.z, rad: 4.1, phase: 1.9, ringStones: 18, mossyPlaza: true },
    { cx: ARCH_POS.x, cz: ARCH_POS.z + 1.6, rad: 4.0, phase: 3.1, ringStones: 12, mossyPlaza: true },
  ];

  for (const cl of clearings) {
    const [ux, uy] = worldToUV(cl.cx, cl.cz);
    const pr = cl.rad * pxPerMeter;

    // Irregular feathered earth base clipped gently via organic radial wash
    bctx.save();
    traceOrganicOval(bctx, ux, uy, pr * 1.04, pr * 0.98, cl.phase, 0.085, 48);
    bctx.clip();
    const cg = bctx.createRadialGradient(ux, uy, pr * 0.12, ux, uy, pr * 1.04);
    cg.addColorStop(0, "rgba(116, 92, 68, 0.78)");
    cg.addColorStop(0.55, "rgba(96, 76, 56, 0.56)");
    cg.addColorStop(0.84, "rgba(76, 65, 46, 0.24)");
    cg.addColorStop(1, "rgba(64, 74, 42, 0)");
    bctx.fillStyle = cg;
    bctx.fillRect(ux - pr * 1.15, uy - pr * 1.15, pr * 2.3, pr * 2.3);

    // Subtle sandy warm grit dabs inside the clearing
    for (let i = 0; i < 42; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * pr * 0.82;
      bctx.fillStyle = i % 2 === 0 ? "#8a7054" : "#614c39";
      bctx.globalAlpha = 0.22 + rng() * 0.16;
      drawOrientedEllipse(
        bctx,
        ux + Math.cos(a) * d,
        uy + Math.sin(a) * d,
        14 + rng() * 28,
        7 + rng() * 15,
        rng() * Math.PI,
      );
    }
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalAlpha = 1;
    bctx.restore();

    // Clearing roughness (~0.75 -> 191)
    const [px, py] = worldToPbr(cl.cx, cl.cz);
    const pbrR = cl.rad * pbrPxPerMeter;
    const rg = rctx.createRadialGradient(px, py, pbrR * 0.18, px, py, pbrR);
    rg.addColorStop(0, "rgba(188, 188, 188, 0.74)");
    rg.addColorStop(0.68, "rgba(204, 204, 204, 0.4)");
    rg.addColorStop(1, "rgba(235, 235, 235, 0)");
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(px, py, pbrR, 0, Math.PI * 2);
    rctx.fill();

    // Warm dark ash hearth bed under the campfire
    if (cl.hearthAsh) {
      const ashR = 1.45 * pxPerMeter;
      const ag = bctx.createRadialGradient(ux, uy, ashR * 0.12, ux, uy, ashR);
      ag.addColorStop(0, "rgba(34, 26, 22, 0.72)");
      ag.addColorStop(0.58, "rgba(68, 48, 34, 0.42)");
      ag.addColorStop(1, "rgba(96, 76, 56, 0)");
      bctx.fillStyle = ag;
      bctx.beginPath();
      bctx.arc(ux, uy, ashR, 0, Math.PI * 2);
      bctx.fill();
    }

    // Fine irregular gravel grit + subtle mossy cobble clusters (no blurry 2D polka-dot ovals!)
    const gritCount = cl.mossyPlaza ? 54 : 44;
    for (let i = 0; i < gritCount; i++) {
      const a = rng() * Math.PI * 2;
      const dist = 0.95 + Math.sqrt(rng()) * (cl.rad * 0.72);
      const wx = cl.cx + Math.cos(a) * dist;
      const wz = cl.cz + Math.sin(a) * dist;
      const stoneFace = cl.mossyPlaza
        ? i % 2 === 0
          ? "#726f64"
          : "#646158"
        : i % 2 === 0
          ? "#766654"
          : "#665747";
      const stoneHi = cl.mossyPlaza ? "#938f82" : "#96856f";
      const pr = 0.028 + rng() * 0.048;
      paintStone(
        wx,
        wz,
        pr * (0.9 + rng() * 0.5),
        pr * (0.68 + rng() * 0.35),
        rng() * Math.PI,
        stoneFace,
        stoneHi,
        "#383128",
        164 + Math.floor(rng() * 34),
        178 + Math.floor(rng() * 26),
        false,
      );
    }

    // Subtle mossy soil pockets & worn earth cracks inside mossy plazas
    if (cl.mossyPlaza) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + (rng() - 0.5) * 0.28;
        const dist = 1.65 + rng() * 1.45;
        const [mx, my] = worldToUV(cl.cx + Math.cos(a) * dist, cl.cz + Math.sin(a) * dist);
        bctx.fillStyle = i % 2 === 0 ? "#4c6130" : "#3f5228";
        bctx.globalAlpha = 0.38 + rng() * 0.22;
        drawOrientedEllipse(
          bctx,
          mx,
          my,
          (0.14 + rng() * 0.22) * pxPerMeter,
          (0.08 + rng() * 0.14) * pxPerMeter,
          rng() * Math.PI,
        );
      }
      bctx.setTransform(1, 0, 0, 1, 0, 0);
      bctx.globalAlpha = 1;
    }

    // Feathered mossy grass creepers around clearing edges
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const dist = cl.rad * (0.76 + rng() * 0.28);
      const [gx, gy] = worldToUV(cl.cx + Math.cos(a) * dist, cl.cz + Math.sin(a) * dist);
      bctx.fillStyle = i % 2 === 0 ? "#566a35" : "#45562e";
      bctx.globalAlpha = 0.46 + rng() * 0.24;
      drawOrientedEllipse(
        bctx,
        gx,
        gy,
        (0.18 + rng() * 0.26) * pxPerMeter,
        (0.08 + rng() * 0.14) * pxPerMeter,
        a + (rng() - 0.5) * 0.7,
      );
    }
  }
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  hctx.setTransform(1, 0, 0, 1, 0, 0);
  rctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalAlpha = 1;
  hctx.globalAlpha = 1;
  rctx.globalAlpha = 1;

  // =========================================================================
  // 4. RECESSED UNDERWATER PEBBLE POND BASIN (Wet Mud Rim -> Cobble Gravel -> Deep Teal)
  // =========================================================================
  const [pondUx, pondUy] = worldToUV(POND_CENTER.x, POND_CENTER.z);
  const pondRx = POND_CENTER.rx * pxPerMeter;
  const pondRy = POND_CENTER.rz * pxPerMeter;
  const [pondPx, pondPy] = worldToPbr(POND_CENTER.x, POND_CENTER.z);
  const pondPbrRx = POND_CENTER.rx * pbrPxPerMeter;
  const pondPbrRy = POND_CENTER.rz * pbrPxPerMeter;

  // 4A. Outer damp mossy-sedge perimeter (feathered smoothly into meadow, dark damp loam at waterline)
  bctx.save();
  bctx.translate(pondUx, pondUy);
  bctx.scale(1, pondRy / pondRx);
  const outerPondGrad = bctx.createRadialGradient(0, 0, pondRx * 0.80, 0, 0, pondRx * 1.32);
  outerPondGrad.addColorStop(0, "rgba(42, 38, 28, 0.90)");
  outerPondGrad.addColorStop(0.38, "rgba(44, 52, 30, 0.66)");
  outerPondGrad.addColorStop(0.72, "rgba(40, 54, 28, 0.30)");
  outerPondGrad.addColorStop(1, "rgba(50, 64, 34, 0)");
  bctx.fillStyle = outerPondGrad;
  bctx.beginPath();
  bctx.arc(0, 0, pondRx * 1.32, 0, Math.PI * 2);
  bctx.fill();
  bctx.restore();

  // 4B. Layered organic pond basin clipped tightly to shoreline so pale sand NEVER bleeds onto dry banks
  bctx.save();
  traceOrganicOval(bctx, pondUx, pondUy, pondRx * 1.03, pondRy * 1.03, 0.85, 0.042, 64);
  bctx.clip();

  bctx.save();
  bctx.translate(pondUx, pondUy);
  bctx.scale(1, pondRy / pondRx);
  const basinGrad = bctx.createRadialGradient(
    -pondRx * 0.08,
    -pondRx * 0.06,
    pondRx * 0.06,
    0,
    0,
    pondRx * 1.04,
  );
  // Deep mineral blue-teal center -> jade-teal shelf -> submerged warm river gravel -> dark damp river peat at waterline
  basinGrad.addColorStop(0.0, "#0d2732");
  basinGrad.addColorStop(0.32, "#153a46");
  basinGrad.addColorStop(0.56, "#23555d");
  basinGrad.addColorStop(0.73, "#586652");
  basinGrad.addColorStop(0.84, "#6f694f");
  basinGrad.addColorStop(0.93, "#3c3528");
  basinGrad.addColorStop(1.0, "#2f3323");
  bctx.fillStyle = basinGrad;
  bctx.beginPath();
  bctx.arc(0, 0, pondRx * 1.06, 0, Math.PI * 2);
  bctx.fill();
  bctx.restore();

  // Subtle submerged mineral depth mottling & underwater sun-caustic dapples
  for (let i = 0; i < 44; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * 0.56;
    const wx = POND_CENTER.x + Math.cos(a) * POND_CENTER.rx * d;
    const wz = POND_CENTER.z + Math.sin(a) * POND_CENTER.rz * d;
    const [cx, cy] = worldToUV(wx, wz);
    bctx.fillStyle = i % 3 === 0 ? "#38787e" : "#12323d";
    bctx.globalAlpha = 0.22 + rng() * 0.16;
    drawOrientedEllipse(
      bctx,
      cx,
      cy,
      (0.38 + rng() * 0.65) * pxPerMeter,
      (0.2 + rng() * 0.35) * pxPerMeter,
      rng() * Math.PI,
    );
  }
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalAlpha = 1;
  bctx.restore();

  // 4C. Damp river-bed & tight waterline roughness (kept strictly inside pond rim so dry SW bank never produces a pale specular smudge!)
  rctx.save();
  rctx.translate(pondPx, pondPy);
  rctx.scale(1, pondPbrRy / pondPbrRx);
  const wetRoughGrad = rctx.createRadialGradient(0, 0, pondPbrRx * 0.18, 0, 0, pondPbrRx * 1.07);
  wetRoughGrad.addColorStop(0.0, "rgba(116, 116, 116, 0.90)");
  wetRoughGrad.addColorStop(0.76, "rgba(128, 128, 128, 0.88)");
  wetRoughGrad.addColorStop(0.92, "rgba(156, 156, 156, 0.72)"); // damp earthy bank (~0.61), zero mirror-plastic smudge!
  wetRoughGrad.addColorStop(1.0, "rgba(228, 228, 228, 0)");
  rctx.fillStyle = wetRoughGrad;
  rctx.beginPath();
  rctx.arc(0, 0, pondPbrRx * 1.07, 0, Math.PI * 2);
  rctx.fill();
  rctx.restore();

  // Smoothly recessed river basin floor in bumpMap before stamping raised river cobbles
  hctx.save();
  hctx.translate(pondPx, pondPy);
  hctx.scale(1, pondPbrRy / pondPbrRx);
  const basinBumpGrad = hctx.createRadialGradient(0, 0, pondPbrRx * 0.2, 0, 0, pondPbrRx * 1.06);
  basinBumpGrad.addColorStop(0, "rgba(104, 104, 104, 0.62)");
  basinBumpGrad.addColorStop(0.82, "rgba(116, 116, 116, 0.45)");
  basinBumpGrad.addColorStop(1, "rgba(128, 128, 128, 0)");
  hctx.fillStyle = basinBumpGrad;
  hctx.beginPath();
  hctx.arc(0, 0, pondPbrRx * 1.06, 0, Math.PI * 2);
  hctx.fill();
  hctx.restore();

  // 4D. Crisp hand-painted submerged river gravel & mossy shoreline micro-pebbles (3D boulders own the big shore stones!)
  const riverCobblePalette: [string, string, string][] = [
    ["#62706d", "#879691", "#223134"], // slate riverstone
    ["#84765e", "#a99c82", "#352f24"], // warm sandstone cobble
    ["#525e46", "#748264", "#242c1f"], // mossy riverstone
    ["#8d846f", "#b0a68e", "#3c362a"], // muted river quartz
    ["#424f52", "#65757a", "#1c2629"], // smooth wet basalt
    ["#736350", "#97856d", "#30271e"], // ochre river pebble
  ];

  // Dense submerged shallow gravel ring (0.54× to 0.99× pond radius — inside water edge!)
  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2;
    const mod =
      1 +
      0.042 * Math.sin(a * 3 + 0.85) +
      0.026 * Math.cos(a * 5 - 1.1) +
      0.014 * Math.sin(a * 8 + 0.6);
    const band = 0.54 + Math.pow(rng(), 0.72) * 0.45;
    const wx = POND_CENTER.x + Math.cos(a) * POND_CENTER.rx * band * mod;
    const wz = POND_CENTER.z + Math.sin(a) * POND_CENTER.rz * band * mod;
    const pal = riverCobblePalette[Math.floor(rng() * riverCobblePalette.length)];
    const sizeScale = 0.036 + rng() * 0.068;
    const isWet = band < 0.95;
    paintStone(
      wx,
      wz,
      sizeScale * (1.0 + rng() * 0.42),
      sizeScale * (0.68 + rng() * 0.34),
      rng() * Math.PI,
      pal[0],
      pal[1],
      pal[2],
      182 + Math.floor(rng() * 44),
      isWet ? 108 + Math.floor(rng() * 28) : 172 + Math.floor(rng() * 30),
      false,
    );
  }

  // Feathered shoreline sedge, dark damp soil & mossy tufts blending pond rim naturally into meadow
  const shoreMoss = ["#384c25", "#475c2e", "#2c3f21", "#526634", "#3c3627"];
  for (let i = 0; i < 140; i++) {
    const a = (i / 140) * Math.PI * 2 + (rng() - 0.5) * 0.08;
    const band = 0.96 + rng() * 0.22;
    const wx = POND_CENTER.x + Math.cos(a) * POND_CENTER.rx * band;
    const wz = POND_CENTER.z + Math.sin(a) * POND_CENTER.rz * band;
    const [ux, uy] = worldToUV(wx, wz);
    bctx.fillStyle = shoreMoss[Math.floor(rng() * shoreMoss.length)];
    bctx.globalAlpha = 0.46 + rng() * 0.30;
    drawOrientedEllipse(
      bctx,
      ux,
      uy,
      (0.16 + rng() * 0.28) * pxPerMeter,
      (0.06 + rng() * 0.12) * pxPerMeter,
      a + (rng() - 0.5) * 0.8,
    );
  }

  bctx.setTransform(1, 0, 0, 1, 0, 0);
  hctx.setTransform(1, 0, 0, 1, 0, 0);
  rctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalAlpha = 1;
  hctx.globalAlpha = 1;
  rctx.globalAlpha = 1;

  // =========================================================================
  // 5. LIVE CANVASES & THREE.JS PBR TEXTURES
  // =========================================================================
  const liveCanvas = makeCanvas(size, size);
  const lctx = liveCanvas.getContext("2d")!;
  lctx.drawImage(baseCanvas, 0, 0);

  const liveRoughCanvas = makeCanvas(pbrSize, pbrSize);
  const lrctx = liveRoughCanvas.getContext("2d")!;
  lrctx.drawImage(baseRoughCanvas, 0, 0);

  const texture = new THREE.CanvasTexture(liveCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = 8;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;

  const roughnessMap = new THREE.CanvasTexture(liveRoughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 8;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;

  // =========================================================================
  // 6. ORGANIC SPELL DECALS & PATH/POND QUERIES
  // =========================================================================
  let decalSeq = 0;

  function stampScorch(wx: number, wz: number, radiusWorld = 1.65) {
    const [cx, cy] = worldToUV(wx, wz);
    const r = radiusWorld * pxPerMeter;
    decalSeq += 1;

    const g = lctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, "rgba(42, 30, 22, 0.52)");
    g.addColorStop(0.50, "rgba(54, 36, 24, 0.40)");
    g.addColorStop(0.78, "rgba(92, 46, 22, 0.24)");
    g.addColorStop(1, "rgba(78, 38, 18, 0)");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(cx, cy, r, 0, Math.PI * 2);
    lctx.fill();

    const srng = makeRng(Math.floor(Math.abs(wx * 997 + wz * 571) + decalSeq * 41));
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (srng() - 0.5) * 0.28;
      const dist = r * (0.42 + srng() * 0.5);
      lctx.fillStyle =
        i % 4 === 0 ? "rgba(104, 50, 24, 0.30)" : "rgba(42, 30, 22, 0.32)";
      drawOrientedEllipse(
        lctx,
        cx + Math.cos(a) * dist,
        cy + Math.sin(a) * dist,
        r * (0.14 + srng() * 0.14),
        r * (0.04 + srng() * 0.05),
        a,
      );
    }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    texture.needsUpdate = true;

    // Charred soot turns softly matte (~0.95 -> 244) without crushing meadow relief
    const [px, py] = worldToPbr(wx, wz);
    const pr = radiusWorld * pbrPxPerMeter;
    const rg = lrctx.createRadialGradient(px, py, pr * 0.15, px, py, pr);
    rg.addColorStop(0, "rgba(244, 244, 244, 0.62)");
    rg.addColorStop(1, "rgba(244, 244, 244, 0)");
    lrctx.fillStyle = rg;
    lrctx.beginPath();
    lrctx.arc(px, py, pr, 0, Math.PI * 2);
    lrctx.fill();
    roughnessMap.needsUpdate = true;
  }

  function stampFrost(wx: number, wz: number, radiusWorld = 1.55) {
    const [cx, cy] = worldToUV(wx, wz);
    const r = radiusWorld * pxPerMeter;
    decalSeq += 1;

    const g = lctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0, "rgba(195, 244, 255, 0.62)");
    g.addColorStop(0.52, "rgba(116, 206, 238, 0.36)");
    g.addColorStop(0.84, "rgba(92, 178, 220, 0.14)");
    g.addColorStop(1, "rgba(85, 165, 210, 0)");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(cx, cy, r, 0, Math.PI * 2);
    lctx.fill();

    // Organic feathered crystalline frost spokes
    const frng = makeRng(Math.floor(Math.abs(wx * 829 + wz * 643) + decalSeq * 53));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (frng() - 0.5) * 0.25;
      const dist = r * (0.38 + frng() * 0.5);
      lctx.fillStyle =
        i % 3 === 0 ? "rgba(224, 250, 255, 0.42)" : "rgba(130, 215, 242, 0.32)";
      drawOrientedEllipse(
        lctx,
        cx + Math.cos(a) * dist,
        cy + Math.sin(a) * dist,
        r * (0.16 + frng() * 0.14),
        r * (0.03 + frng() * 0.04),
        a,
      );
    }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    texture.needsUpdate = true;

    // Frost glaze catches glossy sky reflections (~0.24 -> 62)
    const [px, py] = worldToPbr(wx, wz);
    const pr = radiusWorld * pbrPxPerMeter;
    const rg = lrctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    rg.addColorStop(0, "rgba(58, 58, 58, 0.85)");
    rg.addColorStop(0.62, "rgba(96, 96, 96, 0.45)");
    rg.addColorStop(1, "rgba(180, 180, 180, 0)");
    lrctx.fillStyle = rg;
    lrctx.beginPath();
    lrctx.arc(px, py, pr, 0, Math.PI * 2);
    lrctx.fill();
    roughnessMap.needsUpdate = true;
  }

  function stampNature(wx: number, wz: number, radiusWorld = 1.55) {
    const [cx, cy] = worldToUV(wx, wz);
    const r = radiusWorld * pxPerMeter;
    decalSeq += 1;

    const g = lctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, "rgba(98, 172, 78, 0.54)");
    g.addColorStop(0.55, "rgba(68, 128, 54, 0.30)");
    g.addColorStop(1, "rgba(64, 122, 54, 0)");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(cx, cy, r, 0, Math.PI * 2);
    lctx.fill();

    // Organic feathered moss & petal flecks around nature bloom
    const nrng = makeRng(Math.floor(Math.abs(wx * 733 + wz * 911) + decalSeq * 29));
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + (nrng() - 0.5) * 0.3;
      const dist = r * (0.35 + nrng() * 0.55);
      lctx.fillStyle =
        i % 5 === 0 ? "rgba(232, 224, 152, 0.58)" : "rgba(86, 154, 68, 0.46)";
      drawOrientedEllipse(
        lctx,
        cx + Math.cos(a) * dist,
        cy + Math.sin(a) * dist,
        r * (0.07 + nrng() * 0.08),
        r * (0.04 + nrng() * 0.05),
        a + nrng(),
      );
    }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    texture.needsUpdate = true;
  }

  function clearDecals() {
    decalSeq = 0;
    lctx.drawImage(baseCanvas, 0, 0);
    texture.needsUpdate = true;
    lrctx.drawImage(baseRoughCanvas, 0, 0);
    roughnessMap.needsUpdate = true;
  }

  function isInPond(wx: number, wz: number, margin = 0): boolean {
    const dx = (wx - POND_CENTER.x) / (POND_CENTER.rx + margin);
    const dz = (wz - POND_CENTER.z) / (POND_CENTER.rz + margin);
    return dx * dx + dz * dz < 1.0;
  }

  function isOnDirtPath(wx: number, wz: number): boolean {
    // Main north-south trail
    if (wz >= -14.5 && wz <= 14.0) {
      const t = Math.max(0, Math.min(1, (13.0 - wz) / 27.5));
      const trailX = Math.sin(t * Math.PI * 1.4) * 2.4 + t * 2.2;
      if (Math.abs(wx - trailX) < 1.32) return true;
    }
    // Pond side trail (keeps 3D grass out of the center while allowing tufts on the mossy feathered verge)
    if (wx >= -7.8 && wx <= 1.2 && wz >= -1.2 && wz <= 6.8) {
      const t = Math.max(0, Math.min(1, (0.6 - wx) / 8.2));
      const trailZ = 5.5 - t * 5.8 + Math.sin(t * Math.PI) * 1.4;
      if (Math.abs(wz - trailZ) < 0.98) return true;
    }
    // Clearings around campfire, shrine, and arch
    if (Math.hypot(wx - CAMPFIRE_POS.x, wz - CAMPFIRE_POS.z) < 2.8) return true;
    if (Math.hypot(wx - SHRINE_POS.x, wz - SHRINE_POS.z) < 3.2) return true;
    if (Math.hypot(wx - ARCH_POS.x, wz - (ARCH_POS.z + 1.8)) < 2.2) return true;
    return false;
  }

  return {
    texture,
    bumpMap,
    roughnessMap,
    stampScorch,
    stampFrost,
    stampNature,
    clearDecals,
    isOnDirtPath,
    isInPond,
  };
}

// ===========================================================================
// STYLIZED PMREM ENVIRONMENT MAPS (Per-Renderer + Per-Mood Cached, Zero-Leak)
// ===========================================================================

interface CachedEnvEntry {
  rt: THREE.WebGLRenderTarget;
  texture: THREE.Texture;
}

const envMapCache = new WeakMap<
  THREE.WebGLRenderer,
  Partial<Record<EnvMapMood, CachedEnvEntry>>
>();

function createSoftboxCard(
  width: number,
  height: number,
  colorRgb: [number, number, number],
  softness = 0.24,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, height);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
    uniforms: {
      uColor: { value: new THREE.Vector3(colorRgb[0], colorRgb[1], colorRgb[2]) },
      uSoftness: { value: softness },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uSoftness;
      varying vec2 vUv;
      void main() {
        vec2 p = abs(vUv * 2.0 - 1.0);
        float edgeX = 1.0 - smoothstep(1.0 - uSoftness, 1.0, p.x);
        float edgeY = 1.0 - smoothstep(1.0 - uSoftness, 1.0, p.y);
        float mask = edgeX * edgeY;
        // Subtle gallery softbox center hotspot
        float hotspot = 0.82 + 0.28 * (1.0 - clamp(length(p) * 0.75, 0.0, 1.0));
        gl_FragColor = vec4(uColor * hotspot, mask);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Generates and caches a bespoke HDR PMREM pre-filtered environment map for each Inkwell mood:
 * - "inkwellDusk": warm amber-peach sunset disk, golden horizon band, twilight indigo zenith,
 *   warm rose cloud streaks, and soft olive-meadow lower bounce.
 * - "sunlitMeadow": bright sunlit sky disc, luminous cumulus clouds, crisp sky-blue dome,
 *   and lush sunlit warm-green lower meadow bounce.
 * - "slateStudio": 3-point collector-figurine gallery softbox reflection dome (warm key softbox,
 *   cool cyan rim strip, overhead gallery fill, dark slate lower bounce).
 */
export function createStylizedEnvMap(
  renderer: THREE.WebGLRenderer,
  mood: EnvMapMood,
): THREE.Texture {
  const resolvedMood: EnvMapMood =
    mood === "sunlitMeadow" || mood === "slateStudio" ? mood : "inkwellDusk";

  let rendererCache = envMapCache.get(renderer);
  if (!rendererCache) {
    rendererCache = {};
    envMapCache.set(renderer, rendererCache);
  }
  const existing = rendererCache[resolvedMood];
  if (existing) return existing.texture;

  const envScene = new THREE.Scene();
  const disposables: { dispose: () => void }[] = [];

  if (resolvedMood === "inkwellDusk") {
    const domeGeo = new THREE.SphereGeometry(24, 48, 32);
    const sunDir = new THREE.Vector3(-12, 9.5, 12).normalize();
    const rimDir = new THREE.Vector3(11, 8.5, -12).normalize();
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        uSunDir: { value: sunDir },
        uRimDir: { value: rimDir },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uRimDir;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;

          // Deep twilight violet-indigo zenith -> dusky plum mid -> radiant golden-amber horizon
          vec3 zenith = vec3(0.08, 0.11, 0.28);
          vec3 midSky = vec3(0.46, 0.28, 0.42);
          vec3 horizon = vec3(1.55, 0.78, 0.38);
          vec3 meadowEdge = vec3(0.24, 0.30, 0.16);
          vec3 meadowDeep = vec3(0.11, 0.16, 0.09);

          vec3 col;
          if (h >= 0.0) {
            float tMid = smoothstep(0.0, 0.34, h);
            float tZen = smoothstep(0.24, 0.88, h);
            col = mix(horizon, midSky, tMid);
            col = mix(col, zenith, tZen);

            // Warm rose-peach painted dusk cloud streaks across the sky dome
            float az = atan(d.z, d.x);
            float streak1 = sin(az * 4.0 + h * 7.5) * 0.5 + 0.5;
            float streak2 = cos(az * 7.0 - h * 11.0 + 1.4) * 0.5 + 0.5;
            float cloudBand = smoothstep(0.06, 0.22, h) * (1.0 - smoothstep(0.32, 0.62, h));
            float cloudMask = smoothstep(0.46, 0.86, streak1 * 0.65 + streak2 * 0.35) * cloudBand;
            vec3 roseCloud = mix(vec3(1.65, 0.72, 0.52), vec3(1.15, 0.56, 0.76), smoothstep(0.15, 0.48, h));
            col = mix(col, roseCloud, cloudMask * 0.68);
          } else {
            // Soft olive-green lower hemisphere meadow bounce
            float tG = smoothstep(0.0, -0.58, h);
            col = mix(horizon * 0.34 + meadowEdge * 0.66, meadowDeep, tG);
          }

          // Warm amber-peach glowing sunset disk + broad atmospheric bloom
          float sunDot = max(0.0, dot(d, uSunDir));
          float sunHalo = pow(sunDot, 7.0) * 1.15 + pow(sunDot, 28.0) * 1.85;
          float sunDisk = smoothstep(0.986, 0.996, sunDot) * 5.2;
          col += vec3(1.15, 0.64, 0.30) * sunHalo;
          col += vec3(1.35, 0.88, 0.46) * sunDisk;

          // Subtle cool twilight cyan-lavender rim glow opposite sunset
          float rimDot = max(0.0, dot(d, uRimDir));
          col += vec3(0.42, 0.72, 0.96) * pow(rimDot, 5.0) * 0.72;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));
    disposables.push(domeGeo, domeMat);

    // Extra warm golden-rose horizon streak accents for crisp curved reflections
    const streakCard = createSoftboxCard(14, 2.2, [2.1, 1.05, 0.68], 0.55);
    streakCard.position.set(-10, 4.5, 11);
    streakCard.lookAt(0, 0, 0);
    envScene.add(streakCard);
    disposables.push(streakCard.geometry, streakCard.material as THREE.Material);
  } else if (resolvedMood === "sunlitMeadow") {
    const domeGeo = new THREE.SphereGeometry(24, 48, 32);
    const sunDir = new THREE.Vector3(-12, 18, 12).normalize();
    const rimDir = new THREE.Vector3(11, 9, -12).normalize();
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        uSunDir: { value: sunDir },
        uRimDir: { value: rimDir },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uRimDir;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;

          // Crisp cerulean-blue sky dome -> luminous aqua-cream horizon -> lush sunlit olive meadow bounce
          vec3 zenith = vec3(0.18, 0.48, 0.92);
          vec3 midSky = vec3(0.46, 0.76, 1.05);
          vec3 horizon = vec3(1.12, 1.24, 1.28);
          vec3 meadowSun = vec3(0.46, 0.60, 0.24);
          vec3 meadowBase = vec3(0.24, 0.34, 0.14);

          vec3 col;
          if (h >= 0.0) {
            float tMid = smoothstep(0.0, 0.32, h);
            float tZen = smoothstep(0.28, 0.9, h);
            col = mix(horizon, midSky, tMid);
            col = mix(col, zenith, tZen);

            // Luminous Studio Ghibli cumulus cloud patches around the mid-sky
            float az = atan(d.z, d.x);
            float c1 = sin(az * 3.0 + 0.6) * cos(h * 9.0 - 1.2) * 0.5 + 0.5;
            float c2 = sin(az * 6.0 - h * 5.0 + 2.1) * 0.5 + 0.5;
            float band = smoothstep(0.05, 0.18, h) * (1.0 - smoothstep(0.36, 0.66, h));
            float cumulus = smoothstep(0.48, 0.78, c1 * 0.6 + c2 * 0.4) * band;
            vec3 cloudCol = vec3(1.95, 1.94, 1.86);
            col = mix(col, cloudCol, cumulus * 0.78);
          } else {
            float tG = smoothstep(0.0, -0.55, h);
            col = mix(meadowSun, meadowBase, tG);
          }

          // Bright warm sunlit sky disc + luminous corona
          float sunDot = max(0.0, dot(d, uSunDir));
          float corona = pow(sunDot, 8.0) * 0.95 + pow(sunDot, 36.0) * 1.9;
          float sunDisk = smoothstep(0.985, 0.996, sunDot) * 5.8;
          col += vec3(1.2, 1.08, 0.82) * corona;
          col += vec3(1.35, 1.26, 1.02) * sunDisk;

          // Warm sunlit secondary bounce opposite sun
          float rimDot = max(0.0, dot(d, uRimDir));
          col += vec3(1.05, 0.96, 0.78) * pow(rimDot, 5.0) * 0.62;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));
    disposables.push(domeGeo, domeMat);

    // Extra luminous cumulus bounce patch for crisp sky reflections in water & eyes
    const cloudPatch = createSoftboxCard(12, 4.2, [2.2, 2.18, 2.05], 0.65);
    cloudPatch.position.set(11, 7.5, 9);
    cloudPatch.lookAt(0, 0, 0);
    envScene.add(cloudPatch);
    disposables.push(cloudPatch.geometry, cloudPatch.material as THREE.Material);
  } else {
    // "slateStudio": Clean gallery 3-point softbox reflection dome for Bestiary collector figurines
    const domeGeo = new THREE.SphereGeometry(24, 48, 32);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          float h = normalize(vDir).y;
          vec3 zenith = vec3(0.07, 0.13, 0.16);
          vec3 horizon = vec3(0.16, 0.27, 0.30);
          vec3 floorBounce = vec3(0.06, 0.10, 0.12);
          vec3 col = h >= 0.0
            ? mix(horizon, zenith, smoothstep(0.0, 0.85, h))
            : mix(horizon * 0.75, floorBounce, smoothstep(0.0, -0.65, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));
    disposables.push(domeGeo, domeMat);

    // 1. Warm Key Softbox (front-left high, matching studio key light)
    const keySoftbox = createSoftboxCard(9.5, 6.5, [3.8, 3.45, 2.95], 0.24);
    keySoftbox.position.set(-9.5, 11.5, 10.5);
    keySoftbox.lookAt(0, 0, 0);
    envScene.add(keySoftbox);
    disposables.push(keySoftbox.geometry, keySoftbox.material as THREE.Material);

    // 2. Cool Cyan Rim Strip (back-right tall studio edge light)
    const rimStrip = createSoftboxCard(3.8, 12.5, [1.55, 3.15, 3.55], 0.26);
    rimStrip.position.set(11.5, 6.8, -10.5);
    rimStrip.lookAt(0, 0, 0);
    envScene.add(rimStrip);
    disposables.push(rimStrip.geometry, rimStrip.material as THREE.Material);

    // 3. Overhead Gallery Diffuser Fill Bar
    const overheadStrip = createSoftboxCard(12.0, 3.6, [1.75, 1.95, 2.1], 0.32);
    overheadStrip.position.set(0, 16.5, 1.5);
    overheadStrip.lookAt(0, 0, 0);
    envScene.add(overheadStrip);
    disposables.push(overheadStrip.geometry, overheadStrip.material as THREE.Material);

    // 4. Subtle Warm Lower-Right Collector Rim Accent
    const fillCard = createSoftboxCard(6.5, 4.5, [1.2, 0.96, 0.76], 0.45);
    fillCard.position.set(11.0, 2.6, 9.5);
    fillCard.lookAt(0, 0, 0);
    envScene.add(fillCard);
    disposables.push(fillCard.geometry, fillCard.material as THREE.Material);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.025, 0.1, 100);
  pmrem.dispose();

  for (const d of disposables) {
    d.dispose();
  }

  rendererCache[resolvedMood] = { rt, texture: rt.texture };
  return rt.texture;
}

/**
 * Reusable crisp soft-edge dark-olive-charcoal radial ambient occlusion contact shadow disc
 * for grounding trees, boulders, chests, landmarks, and creatures onto the painted terrain.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  const half = size * 0.5;

  // Painterly deep mossy-slate (#121f15) radial AO falloff (zero harsh clipping at quad edge)
  const g = ctx.createRadialGradient(half, half, 2, half, half, half * 0.94);
  g.addColorStop(0.0, "rgba(18, 31, 21, 0.86)");
  g.addColorStop(0.32, "rgba(18, 31, 21, 0.68)");
  g.addColorStop(0.62, "rgba(20, 34, 22, 0.30)");
  g.addColorStop(0.84, "rgba(22, 36, 24, 0.08)");
  g.addColorStop(1.0, "rgba(22, 36, 24, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.32, "rgba(255,250,228,0.82)");
  g.addColorStop(0.68, "rgba(255,220,160,0.22)");
  g.addColorStop(1, "rgba(255,200,120,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStarSparkTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  ctx.translate(32, 32);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 26);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(255,232,140,0.65)");
  g.addColorStop(1, "rgba(255,200,90,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fffdf0";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 27 : 5.5;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 1024×1024 seamless hand-painted Impressionist hillside diffuse + bump texture pair
 * for Layer-1 foothills & Layer-2 mid-distant ridges: rich lush heather/meadow clearings,
 * dark forested woodland belts, exposed weathered slate rock ridges, subtle hillside trails,
 * and dappled tree-canopy shade patches so background hills NEVER read as flat uniform slopes!
 */
export function createHillsidePainterlyTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const diffCanvas = makeCanvas(size, size);
  const ctx = diffCanvas.getContext("2d")!;

  const bumpCanvas = makeCanvas(size, size);
  const bctx = bumpCanvas.getContext("2d")!;

  const rng = makeRng(61489);
  const wrapOffsets = [-size, 0, size];

  const drawWrapped = (
    target: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    ry: number,
    ang: number,
  ) => {
    const reach = Math.max(rx, ry);
    for (const ox of wrapOffsets) {
      const px = x + ox;
      if (px + reach < 0 || px - reach > size) continue;
      for (const oy of wrapOffsets) {
        const py = y + oy;
        if (py + reach < 0 || py - reach > size) continue;
        drawOrientedEllipse(target, px, py, rx, ry, ang);
      }
    }
  };

  // High-key painterly gouache hillside base (calibrated to multiply richly with vertex colors!)
  ctx.fillStyle = "#cfd7bc";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "rgb(128,128,128)";
  bctx.fillRect(0, 0, size, size);

  // 1. Broad Impressionist heather / meadow clearing & sunlit slope washes
  const meadowWashes = [
    "#e2ecb8",
    "#edf0c4",
    "#ccdcae",
    "#e4d0b2", // Warm sunlit heather clearing
    "#d7e3ac",
    "#c1d0a4",
  ];
  for (let i = 0; i < 260; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 52 + rng() * 118;
    const ry = 22 + rng() * 56;
    const ang = -0.14 + (rng() - 0.5) * 0.45;
    ctx.fillStyle = meadowWashes[Math.floor(rng() * meadowWashes.length)];
    ctx.globalAlpha = 0.28 + rng() * 0.22;
    drawWrapped(ctx, x, y, rx, ry, ang);

    const bv = 138 + Math.floor(rng() * 24);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.24;
    drawWrapped(bctx, x, y, rx * 0.85, ry * 0.85, ang);
  }

  // 2. Sweeping dark forested woodland belts nestled across mid-slopes
  const woodlandTones = ["#6b836b", "#5d7662", "#799075", "#546b5a", "#70896f"];
  for (let band = 0; band < 7; band++) {
    const bandY = ((band + 0.35 + rng() * 0.3) / 7) * size;
    const beltNodes = 28;
    for (let k = 0; k < beltNodes; k++) {
      const u = k / beltNodes;
      const x = u * size;
      const y =
        (bandY +
          Math.sin(u * Math.PI * 2 * 2 + band * 1.7) * 46 +
          Math.cos(u * Math.PI * 2 * 3 - band) * 22 +
          size) %
        size;
      const rx = 38 + rng() * 58;
      const ry = 16 + rng() * 28;
      const ang = (rng() - 0.5) * 0.32;
      ctx.fillStyle = woodlandTones[Math.floor(rng() * woodlandTones.length)];
      ctx.globalAlpha = 0.42 + rng() * 0.26;
      drawWrapped(ctx, x, y, rx, ry, ang);

      // Textured bumpy tree-crown belt relief in bumpMap
      bctx.fillStyle = k % 2 === 0 ? "rgb(184,184,184)" : "rgb(88,88,88)";
      bctx.globalAlpha = 0.38;
      drawWrapped(bctx, x, y, rx * 0.72, ry * 0.72, ang);
    }
  }

  // 3. Exposed weathered slate rock ridges & diagonal cliff striations
  const rockLight = ["#d2d6da", "#deddd4", "#c0c8d1"];
  const rockDark = ["#6f7783", "#7e8691", "#606976"];
  for (let r = 0; r < 74; r++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 28 + rng() * 70;
    const ry = 6 + rng() * 15;
    const ang = -0.18 + (rng() - 0.5) * 0.38;

    // Dark recessed fissure underside
    ctx.fillStyle = rockDark[Math.floor(rng() * rockDark.length)];
    ctx.globalAlpha = 0.46 + rng() * 0.24;
    drawWrapped(ctx, x + 3, y + 5, rx * 1.04, ry * 0.92, ang);

    // Sun-kissed slate rock ledge face
    ctx.fillStyle = rockLight[Math.floor(rng() * rockLight.length)];
    ctx.globalAlpha = 0.40 + rng() * 0.24;
    drawWrapped(ctx, x, y, rx * 0.88, ry * 0.65, ang);

    // Crisp bumpMap ridge & crevice pair
    bctx.fillStyle = "rgb(66,66,66)";
    bctx.globalAlpha = 0.56;
    drawWrapped(bctx, x + 2, y + 6, rx * 1.02, ry * 0.85, ang);

    bctx.fillStyle = "rgb(212,212,212)";
    bctx.globalAlpha = 0.62;
    drawWrapped(bctx, x, y, rx * 0.86, ry * 0.58, ang);
  }

  // 4. Subtle winding hillside trails & sunlit meadow footpaths
  for (let tr = 0; tr < 3; tr++) {
    const baseY = ((tr + 0.5) / 3) * size;
    const steps = 64;
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      const x = u * size;
      const y =
        (baseY +
          Math.sin(u * Math.PI * 2 + tr * 2.1) * 68 +
          Math.sin(u * Math.PI * 4 - tr * 1.3) * 24 +
          size) %
        size;
      const nextU = (s + 1) / steps;
      const nextY =
        (baseY +
          Math.sin(nextU * Math.PI * 2 + tr * 2.1) * 68 +
          Math.sin(nextU * Math.PI * 4 - tr * 1.3) * 24 +
          size) %
        size;
      const ang = Math.atan2(nextY - y, size / steps);
      ctx.fillStyle = s % 2 === 0 ? "#eddaba" : "#dac6a6";
      ctx.globalAlpha = 0.36;
      drawWrapped(ctx, x, y, 16, 4.8 + rng() * 2.5, ang);

      bctx.fillStyle = "rgb(92,92,92)";
      bctx.globalAlpha = 0.38;
      drawWrapped(bctx, x, y, 15, 4.4, ang);
    }
  }

  // 5. Dappled tree-canopy shade pools & crisp Impressionist brushwork texture
  const canopyShade = ["#4d6552", "#58715a", "#647d64"];
  for (let i = 0; i < 460; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 12 + rng() * 36;
    const ry = 8 + rng() * 24;
    const ang = (rng() - 0.5) * 0.9;
    ctx.fillStyle = canopyShade[Math.floor(rng() * canopyShade.length)];
    ctx.globalAlpha = 0.22 + rng() * 0.24;
    drawWrapped(ctx, x, y, rx, ry, ang);
  }

  const brushStrokes = [
    "#e7f1ba",
    "#cadba4",
    "#90a785",
    "#758b73",
    "#f2f2c4",
    "#dacaaa",
    "#9daaa0",
  ];
  for (let i = 0; i < 2800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 6 + rng() * 19;
    const ry = 1.8 + rng() * 4.6;
    const ang = -0.22 + (rng() - 0.5) * 0.68;
    ctx.fillStyle = brushStrokes[Math.floor(rng() * brushStrokes.length)];
    ctx.globalAlpha = 0.26 + rng() * 0.30;
    drawWrapped(ctx, x, y, rx, ry, ang);

    const bv = i % 3 === 0 ? 174 : i % 3 === 1 ? 88 : 148;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.32;
    drawWrapped(bctx, x, y, rx * 0.8, ry * 0.85, ang);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;

  return { map, bumpMap };
}

// ===========================================================================
// WAVE H: DEDICATED 512×512 SEAMLESS PAINTERLY SURFACE TEXTURES & MICRO-DETAIL
// ===========================================================================

function drawWrappedEllipse(
  ctx: CanvasRenderingContext2D,
  size: number,
  x: number,
  y: number,
  rx: number,
  ry: number,
  ang: number,
) {
  const reach = Math.max(rx, ry);
  for (let ox = -size; ox <= size; ox += size) {
    const px = x + ox;
    if (px + reach < 0 || px - reach > size) continue;
    for (let oy = -size; oy <= size; oy += size) {
      const py = y + oy;
      if (py + reach < 0 || py - reach > size) continue;
      drawOrientedEllipse(ctx, px, py, rx, ry, ang);
    }
  }
}

/**
 * 512×512 seamless Ink Studio painterly foliage diffuse + bump pair.
 * High-key neutral-warm value map calibrated to multiply with species vertex colors
 * (Alpine Pine, Golden Birch, Midground Oak) for rich overlapping impressionist leaf dabs,
 * deep internal crown shade crevices, and crisp sunlit leaf-edge highlights matching tree.glb.
 */
export function createPainterlyFoliageTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const diffCanvas = makeCanvas(size, size);
  const ctx = diffCanvas.getContext("2d")!;
  const bumpCanvas = makeCanvas(size, size);
  const bctx = bumpCanvas.getContext("2d")!;
  const rng = makeRng(31907);

  // Neutral-warm leafy base so species vertex colors remain true & vivid
  ctx.fillStyle = "#c8cfbc";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "rgb(112,112,112)";
  bctx.fillRect(0, 0, size, size);

  // 1. Deep internal crown shadow crevices & shaded sub-cluster pockets
  const shadeCavities = ["#6c7864", "#798570", "#5f6c5a", "#828f78"];
  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 18 + rng() * 34;
    const ry = 12 + rng() * 24;
    const ang = rng() * Math.PI;
    ctx.fillStyle = shadeCavities[Math.floor(rng() * shadeCavities.length)];
    ctx.globalAlpha = 0.42 + rng() * 0.26;
    drawWrappedEllipse(ctx, size, x, y, rx, ry, ang);

    const bv = 56 + Math.floor(rng() * 32);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.50;
    drawWrappedEllipse(ctx, size, x, y, rx * 0.85, ry * 0.85, ang);
  }

  // 2. Layered hand-painted overlapping impressionist leaf-tuft dabs (mid-value body)
  const midDabs = ["#bac6a8", "#ccd6b8", "#aab89c", "#d6dfbf", "#c2cca8"];
  for (let i = 0; i < 950; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 9 + rng() * 17;
    const ry = 4.5 + rng() * 9.5;
    const ang = -0.45 + (rng() - 0.5) * 1.85;
    ctx.fillStyle = midDabs[Math.floor(rng() * midDabs.length)];
    ctx.globalAlpha = 0.48 + rng() * 0.30;
    drawWrappedEllipse(ctx, size, x, y, rx, ry, ang);

    // Subtle dark underside rim beneath each leaf cluster for tactile depth
    ctx.fillStyle = "#6e7a65";
    ctx.globalAlpha = 0.22;
    drawWrappedEllipse(ctx, size, x + 2.2, y + 3.0, rx * 0.88, ry * 0.72, ang);

    const bv = 136 + Math.floor(rng() * 54);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.46;
    drawWrappedEllipse(ctx, size, x, y, rx * 0.9, ry * 0.88, ang);
  }

  // 3. Crisp individual painted leaf strokes & sunlit leaf-edge highlights
  const leafHighlights = ["#eef4d6", "#f7f8dc", "#e2ecc6", "#faf9e0", "#d8e5b8"];
  for (let i = 0; i < 1500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 3.5 + rng() * 8.5;
    const ry = 1.6 + rng() * 3.8;
    const ang = rng() * Math.PI;
    const isDarkFleck = i % 5 === 0;
    ctx.fillStyle = isDarkFleck
      ? "#5d6a56"
      : leafHighlights[Math.floor(rng() * leafHighlights.length)];
    ctx.globalAlpha = isDarkFleck ? 0.42 : 0.36 + rng() * 0.34;
    drawWrappedEllipse(ctx, size, x, y, rx, ry, ang);

    const bv = isDarkFleck ? 48 + Math.floor(rng() * 24) : 186 + Math.floor(rng() * 58);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.52;
    drawWrappedEllipse(ctx, size, x, y, rx * 0.85, ry * 0.85, ang);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;

  return { map, bumpMap };
}

/**
 * 512×512 seamless gnarled hand-painted cedar/oak bark diffuse + bump pair.
 * Applied to Pine trunks, Midground Oak trunks, Birch bark relief, and wooden trail lantern posts.
 */
export function createPainterlyBarkTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const diffCanvas = makeCanvas(size, size);
  const ctx = diffCanvas.getContext("2d")!;
  const bumpCanvas = makeCanvas(size, size);
  const bctx = bumpCanvas.getContext("2d")!;
  const rng = makeRng(47821);

  // Warm neutral-toned wood/bark base (multiplies cleanly with species bark & timber color)
  ctx.fillStyle = "#c2b6a6";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "rgb(132,132,132)";
  bctx.fillRect(0, 0, size, size);

  // 1. Vertical gnarled bark plates & weathered timber grain bands
  const plates = ["#d6cab8", "#b2a492", "#dfd4c4", "#a49684", "#cabda9"];
  for (let i = 0; i < 220; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 5 + rng() * 14;
    const ry = 32 + rng() * 76;
    const ang = (rng() - 0.5) * 0.14;
    ctx.fillStyle = plates[Math.floor(rng() * plates.length)];
    ctx.globalAlpha = 0.36 + rng() * 0.26;
    drawWrappedEllipse(ctx, size, x, y, rx, ry, ang);

    const bv = 152 + Math.floor(rng() * 58);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.44;
    drawWrappedEllipse(ctx, size, x, y, rx * 0.85, ry * 0.92, ang);
  }

  // 2. Deep dark vertical bark fissures & gnarled grooves (high tactile contrast!)
  const grooves = ["#574b40", "#685a4d", "#483e35", "#766759"];
  for (let i = 0; i < 360; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 1.6 + rng() * 4.4;
    const ry = 18 + rng() * 62;
    const ang = (rng() - 0.5) * 0.16;
    ctx.fillStyle = grooves[Math.floor(rng() * grooves.length)];
    ctx.globalAlpha = 0.44 + rng() * 0.32;
    drawWrappedEllipse(ctx, size, x, y, rx, ry, ang);

    const bv = 34 + Math.floor(rng() * 42);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.68;
    drawWrappedEllipse(ctx, size, x, y, rx * 1.1, ry * 0.95, ang);
  }

  // 3. Subtle sunlit ridge crests, knots & mossy crevice flecks
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const isMoss = i % 7 === 0;
    const rx = isMoss ? 4.5 + rng() * 8.5 : 1.5 + rng() * 3.8;
    const ry = isMoss ? 8.0 + rng() * 18.0 : 12.0 + rng() * 34.0;
    const ang = (rng() - 0.5) * 0.22;
    ctx.fillStyle = isMoss ? "#8ea176" : "#ece2d2";
    ctx.globalAlpha = isMoss ? 0.34 + rng() * 0.22 : 0.24 + rng() * 0.22;
    drawWrappedEllipse(ctx, size, x, y, rx, ry, ang);

    const bv = isMoss ? 164 : 210 + Math.floor(rng() * 38);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = isMoss ? 0.34 : 0.42;
    drawWrappedEllipse(ctx, size, x, y, rx * 0.9, ry * 0.85, ang);
  }

  // 4. Fine horizontal bark cracks & lenticel wood checks
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 6 + rng() * 14;
    const ry = 1.0 + rng() * 1.8;
    ctx.fillStyle = "#54473c";
    ctx.globalAlpha = 0.32 + rng() * 0.22;
    drawWrappedEllipse(ctx, size, x, y, rx, ry, (rng() - 0.5) * 0.14);

    bctx.fillStyle = "rgb(52,52,52)";
    bctx.globalAlpha = 0.48;
    drawWrappedEllipse(ctx, size, x, y, rx, ry * 1.2, (rng() - 0.5) * 0.14);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;

  return { map, bumpMap };
}

/**
 * 512×512 seamless hand-chiseled slate stone diffuse + bump pair.
 * Features chiseled stone planes, crisp hairline mineral fractures, warm mineral flecks,
 * and subtle mossy crevice edges for 3D flagstones & river boulders.
 */
export function createPainterlyStoneTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const diffCanvas = makeCanvas(size, size);
  const ctx = diffCanvas.getContext("2d")!;
  const bumpCanvas = makeCanvas(size, size);
  const bctx = bumpCanvas.getContext("2d")!;
  const rng = makeRng(82463);

  // High-key neutral slate-grey stone base (multiplies cleanly with flagstone vertex colors)
  ctx.fillStyle = "#c8c8c0";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "rgb(134,134,134)";
  bctx.fillRect(0, 0, size, size);

  // 1. Hand-chiseled slate cleavage planes & crisp faceted mineral blocks (matches archway.glb masonry clarity!)
  const planes = ["#e0dfd3", "#aeb2ad", "#d0d0c5", "#99a09c", "#eae6d8", "#b9beb9"];
  for (let i = 0; i < 290; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 14 + rng() * 42;
    const ry = 6 + rng() * 22;
    const ang = -0.35 + (rng() - 0.5) * 1.45;
    ctx.fillStyle = planes[Math.floor(rng() * planes.length)];
    ctx.globalAlpha = 0.30 + rng() * 0.28;
    drawWrappedEllipse(ctx, size, x, y, rx, ry, ang);

    const bv = 96 + Math.floor(rng() * 94);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.42;
    drawWrappedEllipse(ctx, size, x, y, rx * 0.88, ry * 0.88, ang);
  }

  // 2. Crisp multi-scale stone fracture crevices, branching cracks & sunlit chiseled bevel edges
  for (let i = 0; i < 92; i++) {
    let x = rng() * size;
    let y = rng() * size;
    let ang = rng() * Math.PI * 2;
    const isMajor = i < 42;
    const segs = isMajor ? 5 + Math.floor(rng() * 5) : 3 + Math.floor(rng() * 3);
    const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < segs; s++) {
      ang += (rng() - 0.5) * (isMajor ? 0.88 : 1.15);
      const step = isMajor ? 11 + rng() * 20 : 6 + rng() * 12;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      pts.push([x, y]);
    }
    const lineW = isMajor ? 1.35 + rng() * 1.35 : 0.75 + rng() * 0.7;
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        // Deep dark chiseled fracture line
        ctx.strokeStyle = i % 4 === 0 ? "rgba(56, 66, 54, 0.66)" : "rgba(44, 49, 54, 0.70)";
        ctx.lineWidth = lineW;
        ctx.beginPath();
        pts.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px + ox, py + oy);
          else ctx.lineTo(px + ox, py + oy);
        });
        ctx.stroke();

        // Crisp sunlit chiseled bevel rim beside fracture
        ctx.strokeStyle = isMajor ? "rgba(250, 247, 236, 0.46)" : "rgba(242, 240, 230, 0.30)";
        ctx.lineWidth = isMajor ? 1.25 : 0.85;
        ctx.beginPath();
        pts.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px + ox - 1.5, py + oy - 1.5);
          else ctx.lineTo(px + ox - 1.5, py + oy - 1.5);
        });
        ctx.stroke();

        // Deep recessed fracture groove + crisp raised lip in bumpMap
        bctx.strokeStyle = isMajor ? "rgba(24, 24, 24, 0.84)" : "rgba(46, 46, 46, 0.72)";
        bctx.lineWidth = isMajor ? 2.2 : 1.35;
        bctx.beginPath();
        pts.forEach(([px, py], idx) => {
          if (idx === 0) bctx.moveTo(px + ox, py + oy);
          else bctx.lineTo(px + ox, py + oy);
        });
        bctx.stroke();

        if (isMajor) {
          bctx.strokeStyle = "rgba(218, 218, 218, 0.45)";
          bctx.lineWidth = 1.1;
          bctx.beginPath();
          pts.forEach(([px, py], idx) => {
            if (idx === 0) bctx.moveTo(px + ox - 1.6, py + oy - 1.6);
            else bctx.lineTo(px + ox - 1.6, py + oy - 1.6);
          });
          bctx.stroke();
        }
      }
    }
  }

  // 3. Crisp mineral flecks, quartz chips, weathered lichen speckles & fine mossy crevice touches
  for (let i = 0; i < 2100; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.7 + rng() * 2.1;
    const roll = i % 9;
    ctx.fillStyle =
      roll === 0
        ? "#849c6a" // mossy crevice fleck
        : roll <= 3
          ? "#f1ebd8" // bright quartz/mica chip
          : roll <= 6
            ? "#585e64" // crisp dark slate grit
            : "#d7cab0"; // warm sandstone grain
    ctx.globalAlpha = 0.34 + rng() * 0.38;
    drawWrappedEllipse(ctx, size, x, y, r * (0.9 + rng() * 0.5), r * 0.78, rng() * Math.PI);

    const bv = roll <= 3 ? 204 + Math.floor(rng() * 44) : roll <= 6 ? 56 + Math.floor(rng() * 32) : 162;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.52;
    drawWrappedEllipse(ctx, size, x, y, r, r * 0.82, rng() * Math.PI);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;

  return { map, bumpMap };
}

/**
 * 512×512 seamless high-frequency close-range terrain micro-detail data texture.
 * Packed linear channels (NoColorSpace):
 * - R: crisp soil grit, tiny pebbles, fine grass-root blades & impasto micro-albedo contrast (centered ~0.5)
 * - G: organic mossy tuft & loam edge-breakup mask (sharpens soft moss-to-soil transitions!)
 * - B: crisp micro-height & roughness grain for close-range micro-bump + satin pebble contrast
 */
export function createGroundMicroDetailTexture(): THREE.CanvasTexture {
  const size = 512;
  const cR = makeCanvas(size, size);
  const ctxR = cR.getContext("2d")!;
  const cG = makeCanvas(size, size);
  const ctxG = cG.getContext("2d")!;
  const cB = makeCanvas(size, size);
  const ctxB = cB.getContext("2d")!;

  const rng = makeRng(99413);

  ctxR.fillStyle = "rgb(128,128,128)";
  ctxR.fillRect(0, 0, size, size);
  ctxG.fillStyle = "rgb(128,128,128)";
  ctxG.fillRect(0, 0, size, size);
  ctxB.fillStyle = "rgb(128,128,128)";
  ctxB.fillRect(0, 0, size, size);

  // 1. Organic mossy tuft & loam patches in G (breaks up broad soft transitions into crisp tufted edges!)
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 8 + rng() * 22;
    const ry = 5 + rng() * 15;
    const ang = rng() * Math.PI;
    const gVal = rng() > 0.48 ? 168 + Math.floor(rng() * 72) : 48 + Math.floor(rng() * 58);
    ctxG.fillStyle = `rgb(${gVal},${gVal},${gVal})`;
    ctxG.globalAlpha = 0.34 + rng() * 0.28;
    drawWrappedEllipse(ctxG, size, x, y, rx, ry, ang);

    const rVal = gVal > 128 ? 142 + Math.floor(rng() * 26) : 96 + Math.floor(rng() * 22);
    ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    ctxR.globalAlpha = 0.22;
    drawWrappedEllipse(ctxR, size, x, y, rx * 0.9, ry * 0.9, ang);
  }

  // 2. Crisp painterly impasto turf & grass-root blade strokes in R & B
  for (let i = 0; i < 3400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 2.6 + rng() * 8.2;
    const ry = 0.8 + rng() * 1.9;
    const ang = -0.35 + (rng() - 0.5) * 1.65;
    const bright = rng() > 0.45;
    const rVal = bright ? 160 + Math.floor(rng() * 72) : 52 + Math.floor(rng() * 54);
    ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    ctxR.globalAlpha = 0.28 + rng() * 0.30;
    drawWrappedEllipse(ctxR, size, x, y, rx, ry, ang);

    const bVal = bright ? 156 + Math.floor(rng() * 64) : 64 + Math.floor(rng() * 44);
    ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bctxAlpha(ctxB, 0.34 + rng() * 0.26);
    drawWrappedEllipse(ctxB, size, x, y, rx * 0.9, ry * 0.95, ang);
  }

  // 3. High-frequency soil grit, sharp angular gravel chips, fine soil cracks & tiny embedded pebbles!
  for (let i = 0; i < 3200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 0.8 + rng() * 2.7;
    const ry = 0.65 + rng() * 1.9;
    const ang = rng() * Math.PI;
    const isPebble = i % 4 === 0;
    const isPore = i % 4 === 1;

    if (isPebble) {
      // Crisp dark contact socket rim + bright faceted pebble crown
      ctxR.fillStyle = "rgb(42,42,42)";
      ctxR.globalAlpha = 0.56;
      drawWrappedEllipse(ctxR, size, x + 0.8, y + 1.0, rx * 1.28, ry * 1.28, ang);
      const pv = 196 + Math.floor(rng() * 54);
      ctxR.fillStyle = `rgb(${pv},${pv},${pv})`;
      ctxR.globalAlpha = 0.72;
      drawWrappedEllipse(ctxR, size, x, y, rx, ry, ang);

      ctxB.fillStyle = "rgb(36,36,36)";
      ctxB.globalAlpha = 0.64;
      drawWrappedEllipse(ctxB, size, x, y, rx * 1.30, ry * 1.30, ang);
      ctxB.fillStyle = `rgb(${Math.min(254, pv + 14)},${Math.min(254, pv + 14)},${Math.min(254, pv + 14)})`;
      ctxB.globalAlpha = 0.84;
      drawWrappedEllipse(ctxB, size, x, y, rx, ry, ang);
    } else if (isPore) {
      ctxR.fillStyle = "rgb(34,34,34)";
      ctxR.globalAlpha = 0.50;
      drawWrappedEllipse(ctxR, size, x, y, rx, ry, ang);
      ctxB.fillStyle = "rgb(30,30,30)";
      ctxB.globalAlpha = 0.62;
      drawWrappedEllipse(ctxB, size, x, y, rx, ry, ang);
    } else {
      const gv = 88 + Math.floor(rng() * 98);
      ctxR.fillStyle = `rgb(${gv},${gv},${gv})`;
      ctxR.globalAlpha = 0.38;
      drawWrappedEllipse(ctxR, size, x, y, rx, ry, ang);
      ctxG.fillStyle = `rgb(${gv},${gv},${gv})`;
      ctxG.globalAlpha = 0.36;
      drawWrappedEllipse(ctxG, size, x, y, rx * 1.15, ry * 1.15, ang);
    }
  }
  // 4. Fine pressed-earth hairline micro-cracks & rootlet threads for tactile close-range soil crispness
  for (let i = 0; i < 64; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const ang = rng() * Math.PI * 2;
    const len = 8 + rng() * 18;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        if (x + ox < -24 || x + ox > size + 24 || y + oy < -24 || y + oy > size + 24) continue;
        ctxR.strokeStyle = "rgba(44,44,44,0.34)";
        ctxR.lineWidth = 0.85;
        ctxR.beginPath();
        ctxR.moveTo(x + ox, y + oy);
        ctxR.lineTo(ex + ox, ey + oy);
        ctxR.stroke();
        ctxB.strokeStyle = "rgba(38,38,38,0.46)";
        ctxB.lineWidth = 1.05;
        ctxB.beginPath();
        ctxB.moveTo(x + ox, y + oy);
        ctxB.lineTo(ex + ox, ey + oy);
        ctxB.stroke();
      }
    }
  }

  ctxR.setTransform(1, 0, 0, 1, 0, 0);
  ctxG.setTransform(1, 0, 0, 1, 0, 0);
  ctxB.setTransform(1, 0, 0, 1, 0, 0);

  // Pack R, G, B into one single linear RGBA canvas
  const out = makeCanvas(size, size);
  const octx = out.getContext("2d")!;
  const imgOut = octx.createImageData(size, size);
  const dR = ctxR.getImageData(0, 0, size, size).data;
  const dG = ctxG.getImageData(0, 0, size, size).data;
  const dB = ctxB.getImageData(0, 0, size, size).data;
  for (let i = 0; i < imgOut.data.length; i += 4) {
    imgOut.data[i] = dR[i];
    imgOut.data[i + 1] = dG[i];
    imgOut.data[i + 2] = dB[i];
    imgOut.data[i + 3] = 255;
  }
  octx.putImageData(imgOut, 0, 0);

  const tex = new THREE.CanvasTexture(out);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function bctxAlpha(ctx: CanvasRenderingContext2D, a: number) {
  ctx.globalAlpha = a;
}

/**
 * 256×256 organic multi-lobed dappled tree-canopy shadow texture.
 * Replaces smooth uniform shadow ovals under distant & foreground trees with scalloped,
 * sun-dappled irregular foliage shade pools!
 */
export function createDappledCanopyShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  const half = size * 0.5;
  const rng = makeRng(73301);

  // 1. Irregular multi-lobed core canopy shadow silhouette (9 asymmetric overlapping leafy lobes)
  //    Deep cool-emerald forest understory shade for vivid contrast against sunlit golden grass clearings!
  const lobes: [number, number, number, number][] = [
    [0.0, 0.0, 0.45, 0.84],
    [0.24, -0.14, 0.35, 0.70],
    [-0.26, 0.10, 0.36, 0.68],
    [0.14, 0.25, 0.33, 0.66],
    [-0.18, -0.24, 0.32, 0.66],
    [0.37, 0.08, 0.25, 0.54],
    [-0.37, -0.06, 0.26, 0.52],
    [0.04, -0.35, 0.24, 0.50],
    [-0.06, 0.37, 0.25, 0.50],
  ];
  for (const [ox, oy, radF, alpha] of lobes) {
    const cx = half + ox * half;
    const cy = half + oy * half;
    const r = radF * half;
    const g = ctx.createRadialGradient(cx, cy, r * 0.14, cx, cy, r);
    g.addColorStop(0.0, `rgba(10, 26, 22, ${alpha})`);
    g.addColorStop(0.54, `rgba(14, 32, 24, ${alpha * 0.66})`);
    g.addColorStop(0.84, `rgba(18, 36, 26, ${alpha * 0.20})`);
    g.addColorStop(1.0, "rgba(18, 36, 26, 0.0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Scalloped outer leaf-tuft fringe so silhouette breaks up organically
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + (rng() - 0.5) * 0.22;
    const d = (0.34 + rng() * 0.36) * half;
    const cx = half + Math.cos(a) * d;
    const cy = half + Math.sin(a) * d;
    const r = (0.09 + rng() * 0.11) * half;
    const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0.0, "rgba(12, 30, 23, 0.44)");
    g.addColorStop(0.7, "rgba(14, 32, 24, 0.16)");
    g.addColorStop(1.0, "rgba(14, 32, 24, 0.0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Crisp dappled sunlight pinholes filtering through outer canopy branches
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 20; i++) {
    const a = rng() * Math.PI * 2;
    const d = (0.22 + rng() * 0.44) * half;
    const cx = half + Math.cos(a) * d;
    const cy = half + Math.sin(a) * d;
    const r = (0.042 + rng() * 0.056) * half;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0.0, "rgba(0, 0, 0, 0.54)");
    g.addColorStop(0.62, "rgba(0, 0, 0, 0.18)");
    g.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * 1024×1024 museum-grade Bestiary studio turntable floor diffuse + roughness pair.
 * Features a rich radial slate-to-teal vignette gradient, soft inner spotlight pool,
 * delicate brushed stone grain, and subtle concentric etched plinth rings so Bestiary
 * creatures stand on a luminous dimensional pedestal rather than a flat uniform floor.
 */
export function createStudioFloorTexture(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const half = size * 0.5;
  const rng = makeRng(91247);

  const diffCanvas = makeCanvas(size, size);
  const ctx = diffCanvas.getContext("2d")!;
  const roughCanvas = makeCanvas(size, size);
  const rctx = roughCanvas.getContext("2d")!;

  // 1. Deep slate-teal outer vignette -> luminous painted teal-slate inner plinth core
  const baseGrad = ctx.createRadialGradient(
    half * 0.94,
    half * 0.92,
    size * 0.03,
    half,
    half,
    half * 1.02,
  );
  baseGrad.addColorStop(0.0, "#4c7278");
  baseGrad.addColorStop(0.24, "#3e5f65");
  baseGrad.addColorStop(0.52, "#2c464c");
  baseGrad.addColorStop(0.78, "#1d3136");
  baseGrad.addColorStop(1.0, "#122024");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // 2. Soft studio overhead spotlight pool (gentle warm-pearl falloff centered under creature)
  const spotGrad = ctx.createRadialGradient(
    half * 0.92,
    half * 0.90,
    size * 0.02,
    half * 0.96,
    half * 0.95,
    half * 0.58,
  );
  spotGrad.addColorStop(0.0, "rgba(182, 224, 222, 0.34)");
  spotGrad.addColorStop(0.38, "rgba(128, 184, 188, 0.16)");
  spotGrad.addColorStop(0.76, "rgba(62, 112, 118, 0.05)");
  spotGrad.addColorStop(1.0, "rgba(22, 42, 48, 0.0)");
  ctx.fillStyle = spotGrad;
  ctx.fillRect(0, 0, size, size);

  // 3. Subtle cool rim-side reflection sheen on back-right edge (echoing studio rim light)
  const rimGrad = ctx.createRadialGradient(
    half * 1.38,
    half * 0.66,
    size * 0.04,
    half * 1.32,
    half * 0.72,
    half * 0.56,
  );
  rimGrad.addColorStop(0.0, "rgba(140, 212, 220, 0.14)");
  rimGrad.addColorStop(0.6, "rgba(92, 158, 168, 0.05)");
  rimGrad.addColorStop(1.0, "rgba(28, 52, 58, 0.0)");
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, size, size);

  // 4. Tactile brushed-slate mineral grain & painterly stone washes (subtle museum finish)
  const grainCols = ["#587d82", "#22373c", "#46686e", "#192a2e", "#638a8e"];
  for (let i = 0; i < 1400; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * half * 0.98;
    const x = half + Math.cos(a) * r;
    const y = half + Math.sin(a) * r;
    const rx = 6 + rng() * 24;
    const ry = 2 + rng() * 8;
    ctx.fillStyle = grainCols[Math.floor(rng() * grainCols.length)];
    ctx.globalAlpha = 0.055 + rng() * 0.065;
    drawOrientedEllipse(ctx, x, y, rx, ry, a + Math.PI * 0.5 + (rng() - 0.5) * 0.5);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;

  // 5. Delicate recessed museum plinth inlay rings (refined architectural framing)
  const ringRadii = [half * 0.42, half * 0.74, half * 0.915];
  ringRadii.forEach((rad, idx) => {
    ctx.strokeStyle =
      idx === 2 ? "rgba(148, 198, 200, 0.24)" : "rgba(136, 186, 190, 0.14)";
    ctx.lineWidth = idx === 2 ? 3.0 : 1.8;
    ctx.beginPath();
    ctx.arc(half, half, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(10, 18, 22, 0.28)";
    ctx.lineWidth = idx === 2 ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.arc(half, half, rad + 2.2, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 6. Roughness map: satin-honed center spotlight zone (~0.62 -> 158) -> velvety matte rim (~0.93 -> 238)
  const rGrad = rctx.createRadialGradient(
    half * 0.94,
    half * 0.92,
    size * 0.04,
    half,
    half,
    half,
  );
  rGrad.addColorStop(0.0, "rgb(154,154,154)");
  rGrad.addColorStop(0.36, "rgb(176,176,176)");
  rGrad.addColorStop(0.72, "rgb(212,212,212)");
  rGrad.addColorStop(1.0, "rgb(238,238,238)");
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 800; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * half * 0.96;
    const x = half + Math.cos(a) * r;
    const y = half + Math.sin(a) * r;
    const v = 148 + Math.floor(rng() * 84);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.globalAlpha = 0.08;
    drawOrientedEllipse(rctx, x, y, 8 + rng() * 20, 3 + rng() * 8, rng() * Math.PI);
  }
  rctx.setTransform(1, 0, 0, 1, 0, 0);
  rctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 8;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;

  return { map, roughnessMap };
}

/**
 * 256×256 warm hand-painted amber lantern glass gradient texture with subtle wrought-iron
 * frame muntins so trail lanterns glow with warm glass detail instead of clipping flat white.
 */
export function createAmberLanternGlassTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;

  // Vertical warm honey-amber glass gradient (warmest flame heart in lower-mid pane)
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, "#7c4218");
  bg.addColorStop(0.18, "#cb7224");
  bg.addColorStop(0.52, "#f8c052");
  bg.addColorStop(0.76, "#e8922c");
  bg.addColorStop(1.0, "#6c3614");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle seeded-glass flame blooms per hex facet (6 panes across U)
  const panes = 6;
  const paneW = size / panes;
  for (let i = 0; i < panes; i++) {
    const cx = (i + 0.5) * paneW;
    const cy = size * 0.56;
    const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, paneW * 0.85);
    g.addColorStop(0.0, "rgba(255, 236, 168, 0.82)");
    g.addColorStop(0.45, "rgba(255, 178, 72, 0.34)");
    g.addColorStop(1.0, "rgba(180, 86, 22, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(i * paneW, 0, paneW, size);

    // Subtle dark leaded iron vertical seam between glass panes
    ctx.fillStyle = "rgba(42, 26, 18, 0.72)";
    ctx.fillRect(i * paneW - 1.5, 0, 3.0, size);
  }

  // Subtle top & bottom iron collar bands + delicate mid-pane cross muntin
  ctx.fillStyle = "rgba(42, 26, 18, 0.78)";
  ctx.fillRect(0, 0, size, 16);
  ctx.fillRect(0, size - 16, size, 16);
  ctx.fillStyle = "rgba(56, 34, 20, 0.42)";
  ctx.fillRect(0, size * 0.48, size, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
