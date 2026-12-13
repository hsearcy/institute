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

export interface TerrainPaintSystem {
  texture: THREE.CanvasTexture;
  stampScorch: (wx: number, wz: number, radiusWorld?: number) => void;
  stampFrost: (wx: number, wz: number, radiusWorld?: number) => void;
  stampNature: (wx: number, wz: number, radiusWorld?: number) => void;
  clearDecals: () => void;
  isOnDirtPath: (wx: number, wz: number) => boolean;
  isInPond: (wx: number, wz: number, margin?: number) => boolean;
}

/**
 * Hand-painted Inkwell Valley terrain canvas (58×58m mapped to 768×768)
 * with winding dirt trails, campfire clearing, sandy pond shore, and live spell decals.
 */
export function createTerrainPaintSystem(worldSpan = 58): TerrainPaintSystem {
  const size = 768;
  const baseCanvas = makeCanvas(size, size);
  const bctx = baseCanvas.getContext("2d")!;
  const rng = makeRng(42071);

  const worldToUV = (wx: number, wz: number): [number, number] => [
    (wx / worldSpan + 0.5) * size,
    (wz / worldSpan + 0.5) * size,
  ];

  // Lush muted olive-moss Inkwell base
  const grad = bctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.08,
    size * 0.5,
    size * 0.5,
    size * 0.68,
  );
  grad.addColorStop(0, "#495831");
  grad.addColorStop(0.55, "#3a4829");
  grad.addColorStop(1, "#253022");
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, size, size);

  // Broad painterly meadow value washes
  const washes = ["#526236", "#3d4c2b", "#2f3d25", "#5a693b", "#45512e"];
  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 28 + rng() * 76;
    const ry = 14 + rng() * 38;
    bctx.save();
    bctx.translate(x, y);
    bctx.rotate(-0.25 + (rng() - 0.5) * 0.55);
    bctx.fillStyle = washes[Math.floor(rng() * washes.length)];
    bctx.globalAlpha = 0.16 + rng() * 0.15;
    bctx.beginPath();
    bctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }

  // Fine directional grass-stroke brushwork
  const strokes = ["#5c6c3b", "#4d5c33", "#364427", "#677743", "#404f2d"];
  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 8 + rng() * 20;
    const wid = 1.6 + rng() * 3.8;
    bctx.save();
    bctx.translate(x, y);
    bctx.rotate(-0.35 + (rng() - 0.5) * 0.65);
    bctx.fillStyle = strokes[Math.floor(rng() * strokes.length)];
    bctx.globalAlpha = 0.17 + rng() * 0.22;
    bctx.beginPath();
    bctx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }

  // Paint winding footpaths connecting Shrine -> Campfire Glade -> Sunlit Meadow -> Arch & Pond
  const mainTrail: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const wz = 13.0 - t * 27.5;
    const wx = Math.sin(t * Math.PI * 1.4) * 2.4 + t * 2.2;
    mainTrail.push(worldToUV(wx, wz));
  }
  const pondTrail: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const wx = 0.6 - t * 8.2;
    const wz = 5.5 - t * 5.8 + Math.sin(t * Math.PI) * 1.4;
    pondTrail.push(worldToUV(wx, wz));
  }

  const drawPath = (
    pts: [number, number][],
    width: number,
    color: string,
    alpha: number,
  ) => {
    bctx.save();
    bctx.strokeStyle = color;
    bctx.lineWidth = width;
    bctx.lineCap = "round";
    bctx.lineJoin = "round";
    bctx.globalAlpha = alpha;
    bctx.beginPath();
    pts.forEach(([x, y], idx) =>
      idx === 0 ? bctx.moveTo(x, y) : bctx.lineTo(x, y),
    );
    bctx.stroke();
    bctx.restore();
  };

  for (const trail of [mainTrail, pondTrail]) {
    drawPath(trail, 72, "#3f3b2a", 0.34);
    drawPath(trail, 52, "#514032", 0.54);
    drawPath(trail, 36, "#634d3c", 0.72);
    drawPath(trail, 20, "#705845", 0.52);
  }

  // Campfire Glade & Shrine warm earth clearings
  for (const [cx, cz, rad] of [
    [CAMPFIRE_POS.x, CAMPFIRE_POS.z, 4.4],
    [SHRINE_POS.x, SHRINE_POS.z, 4.0],
    [ARCH_POS.x, ARCH_POS.z + 1.8, 4.2],
  ] as const) {
    const [ux, uy] = worldToUV(cx, cz);
    const pr = (rad / worldSpan) * size;
    const cg = bctx.createRadialGradient(ux, uy, pr * 0.14, ux, uy, pr);
    cg.addColorStop(0, "rgba(104, 82, 64, 0.68)");
    cg.addColorStop(0.6, "rgba(82, 67, 49, 0.36)");
    cg.addColorStop(1, "rgba(58, 70, 42, 0)");
    bctx.fillStyle = cg;
    bctx.beginPath();
    bctx.arc(ux, uy, pr, 0, Math.PI * 2);
    bctx.fill();
  }

  // Sandy pebble pond shore + deep teal-slate pond bed
  const [px, py] = worldToUV(POND_CENTER.x, POND_CENTER.z);
  const prx = (POND_CENTER.rx / worldSpan) * size;
  const pry = (POND_CENTER.rz / worldSpan) * size;
  bctx.save();
  bctx.translate(px, py);
  bctx.scale(1, pry / prx);
  const pondGrad = bctx.createRadialGradient(0, 0, prx * 0.15, 0, 0, prx * 1.28);
  pondGrad.addColorStop(0, "#1d3d47");
  pondGrad.addColorStop(0.65, "#2b525a");
  pondGrad.addColorStop(0.86, "#887b5e");
  pondGrad.addColorStop(1, "rgba(70, 84, 48, 0)");
  bctx.fillStyle = pondGrad;
  bctx.beginPath();
  bctx.arc(0, 0, prx * 1.28, 0, Math.PI * 2);
  bctx.fill();
  bctx.restore();

  // Amethyst cliff cool slate undertone in the northeast
  const [ax, ay] = worldToUV(6.5, -14.5);
  const ar = (9.5 / worldSpan) * size;
  const cliffGrad = bctx.createRadialGradient(ax, ay, ar * 0.1, ax, ay, ar);
  cliffGrad.addColorStop(0, "rgba(63, 56, 78, 0.55)");
  cliffGrad.addColorStop(1, "rgba(56, 68, 42, 0)");
  bctx.fillStyle = cliffGrad;
  bctx.beginPath();
  bctx.arc(ax, ay, ar, 0, Math.PI * 2);
  bctx.fill();

  bctx.globalAlpha = 1;

  // Live canvas copies base + accumulates persistent battle decals
  const liveCanvas = makeCanvas(size, size);
  const lctx = liveCanvas.getContext("2d")!;
  lctx.drawImage(baseCanvas, 0, 0);

  const texture = new THREE.CanvasTexture(liveCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  let decalSeq = 0;

  function stampScorch(wx: number, wz: number, radiusWorld = 1.65) {
    const [cx, cy] = worldToUV(wx, wz);
    const r = (radiusWorld / worldSpan) * size;
    decalSeq += 1;

    const g = lctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
    g.addColorStop(0, "rgba(16, 11, 10, 0.90)");
    g.addColorStop(0.55, "rgba(28, 17, 12, 0.78)");
    g.addColorStop(0.8, "rgba(74, 28, 12, 0.42)");
    g.addColorStop(1, "rgba(64, 24, 12, 0)");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(cx, cy, r, 0, Math.PI * 2);
    lctx.fill();

    const srng = makeRng(Math.floor(Math.abs(wx * 997 + wz * 571) + decalSeq * 41));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (srng() - 0.5) * 0.25;
      const dist = r * (0.45 + srng() * 0.42);
      lctx.save();
      lctx.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist);
      lctx.rotate(a);
      lctx.fillStyle =
        i % 3 === 0 ? "rgba(60, 24, 11, 0.45)" : "rgba(16, 11, 10, 0.58)";
      lctx.beginPath();
      lctx.ellipse(0, 0, r * 0.22, r * 0.08, 0, 0, Math.PI * 2);
      lctx.fill();
      lctx.restore();
    }
    texture.needsUpdate = true;
  }

  function stampFrost(wx: number, wz: number, radiusWorld = 1.55) {
    const [cx, cy] = worldToUV(wx, wz);
    const r = (radiusWorld / worldSpan) * size;
    decalSeq += 1;

    const g = lctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, "rgba(175, 238, 255, 0.58)");
    g.addColorStop(0.55, "rgba(105, 198, 232, 0.34)");
    g.addColorStop(1, "rgba(85, 165, 210, 0)");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(cx, cy, r, 0, Math.PI * 2);
    lctx.fill();
    texture.needsUpdate = true;
  }

  function stampNature(wx: number, wz: number, radiusWorld = 1.55) {
    const [cx, cy] = worldToUV(wx, wz);
    const r = (radiusWorld / worldSpan) * size;
    decalSeq += 1;
    const g = lctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, "rgba(92, 166, 78, 0.52)");
    g.addColorStop(0.55, "rgba(64, 122, 54, 0.28)");
    g.addColorStop(1, "rgba(64, 122, 54, 0)");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(cx, cy, r, 0, Math.PI * 2);
    lctx.fill();
    texture.needsUpdate = true;
  }

  function clearDecals() {
    decalSeq = 0;
    lctx.drawImage(baseCanvas, 0, 0);
    texture.needsUpdate = true;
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
      if (Math.abs(wx - trailX) < 1.35) return true;
    }
    // Clearings around campfire, shrine, and arch
    if (Math.hypot(wx - CAMPFIRE_POS.x, wz - CAMPFIRE_POS.z) < 2.8) return true;
    if (Math.hypot(wx - SHRINE_POS.x, wz - SHRINE_POS.z) < 3.2) return true;
    if (Math.hypot(wx - ARCH_POS.x, wz - (ARCH_POS.z + 1.8)) < 2.2) return true;
    return false;
  }

  return {
    texture,
    stampScorch,
    stampFrost,
    stampNature,
    clearDecals,
    isOnDirtPath,
    isInPond,
  };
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
