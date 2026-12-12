import * as THREE from 'three';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Cohesive Inkwell painterly meadow & worn footpath terrain canvas with live scorch & frost decals!
 * Terrain world space maps [-15, 15] x [-15, 15] -> [0, 1024] x [0, 1024].
 */
export function createTerrainPaintSystem(worldSpan = 30) {
  const size = 512;
  const baseCanvas = makeCanvas(size, size);
  const bctx = baseCanvas.getContext('2d');
  const rng = makeRng(4207);

  // Lush muted olive-moss Inkwell base (grounded, never neon!)
  const grad = bctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.06, size * 0.5, size * 0.5, size * 0.68);
  grad.addColorStop(0, '#46542f');
  grad.addColorStop(0.55, '#384628');
  grad.addColorStop(1, '#263122');
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, size, size);

  // Soft wide painterly washes first (cohesive atmospheric ground value zones)
  const washes = ['#4e5d33', '#3b4929', '#2e3b24', '#556338', '#424d2c'];
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 28 + rng() * 68;
    const ry = 14 + rng() * 34;
    bctx.save();
    bctx.translate(x, y);
    bctx.rotate(-0.25 + (rng() - 0.5) * 0.55);
    bctx.fillStyle = washes[Math.floor(rng() * washes.length)];
    bctx.globalAlpha = 0.16 + rng() * 0.16;
    bctx.beginPath();
    bctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }

  // Fine directional grass-stroke brushwork across meadow
  const strokes = ['#586839', '#4a5831', '#344126', '#61703e', '#3e4c2b'];
  for (let i = 0; i < 3200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 8 + rng() * 20;
    const wid = 1.6 + rng() * 3.8;
    bctx.save();
    bctx.translate(x, y);
    bctx.rotate(-0.35 + (rng() - 0.5) * 0.65);
    bctx.fillStyle = strokes[Math.floor(rng() * strokes.length)];
    bctx.globalAlpha = 0.18 + rng() * 0.24;
    bctx.beginPath();
    bctx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }

  // Winding worn dirt footpath (soft feathered edges, matching Inkwell frame_0004 & frame_0010!)
  const pathPts = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const wx = -13 + t * 26;
    const wz = Math.sin(t * Math.PI * 1.55 - 0.45) * 1.9 - (t - 0.5) * 2.1;
    pathPts.push([(wx / worldSpan + 0.5) * size, (wz / worldSpan + 0.5) * size]);
  }

  const drawPath = (width, color, alpha) => {
    bctx.save();
    bctx.strokeStyle = color;
    bctx.lineWidth = width;
    bctx.lineCap = 'round';
    bctx.lineJoin = 'round';
    bctx.globalAlpha = alpha;
    bctx.beginPath();
    pathPts.forEach(([x, y], idx) => (idx === 0 ? bctx.moveTo(x, y) : bctx.lineTo(x, y)));
    bctx.stroke();
    bctx.restore();
  };

  drawPath(122, '#3d3929', 0.34);
  drawPath(90, '#4f3e31', 0.55);
  drawPath(64, '#5e4839', 0.72);
  drawPath(38, '#6a5241', 0.55);

  // Subtle worn battle clearing earth blend (soft organic gradient, no harsh ring!)
  const clearGrad = bctx.createRadialGradient(size * 0.5, size * 0.5, 18, size * 0.5, size * 0.5, 155);
  clearGrad.addColorStop(0, 'rgba(98, 76, 60, 0.52)');
  clearGrad.addColorStop(0.55, 'rgba(78, 63, 47, 0.32)');
  clearGrad.addColorStop(1, 'rgba(56, 68, 40, 0)');
  bctx.fillStyle = clearGrad;
  bctx.fillRect(size * 0.25, size * 0.25, size * 0.5, size * 0.5);

  // Subtle painterly soil strokes along path (no harsh dots!)
  for (let i = 0; i < 460; i++) {
    const pt = pathPts[Math.floor(rng() * pathPts.length)];
    const x = pt[0] + (rng() - 0.5) * 86;
    const y = pt[1] + (rng() - 0.5) * 86;
    bctx.save();
    bctx.translate(x, y);
    bctx.rotate((rng() - 0.5) * 0.8);
    bctx.fillStyle = rng() > 0.5 ? '#755c48' : '#3d2f26';
    bctx.globalAlpha = 0.14 + rng() * 0.16;
    bctx.beginPath();
    bctx.ellipse(0, 0, 10 + rng() * 20, 3 + rng() * 6, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }
  bctx.globalAlpha = 1;

  // Live canvas copies base + accumulates persistent spell scorch & frost decals
  const liveCanvas = makeCanvas(size, size);
  const lctx = liveCanvas.getContext('2d');
  lctx.drawImage(baseCanvas, 0, 0);

  const texture = new THREE.CanvasTexture(liveCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const decals = [];

  function worldToUV(wx, wz) {
    return [(wx / worldSpan + 0.5) * size, (wz / worldSpan + 0.5) * size];
  }

  function stampScorch(wx, wz, radiusWorld = 1.7) {
    const [cx, cy] = worldToUV(wx, wz);
    const r = (radiusWorld / worldSpan) * size;
    decals.push({ type: 'scorch', x: wx, z: wz, r: radiusWorld });

    // Rich smoky charred earth patch matching Inkwell combat_07 / frame_0002!
    const g = lctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
    g.addColorStop(0, 'rgba(14, 10, 9, 0.94)');
    g.addColorStop(0.54, 'rgba(24, 15, 12, 0.86)');
    g.addColorStop(0.78, 'rgba(64, 24, 12, 0.48)');
    g.addColorStop(1, 'rgba(64, 24, 12, 0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(cx, cy, r, 0, Math.PI * 2);
    lctx.fill();

    const srng = makeRng(Math.floor(Math.abs(wx * 997 + wz * 571) + decals.length * 41));
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + (srng() - 0.5) * 0.25;
      const dist = r * (0.48 + srng() * 0.42);
      lctx.save();
      lctx.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist);
      lctx.rotate(a);
      lctx.fillStyle = i % 3 === 0 ? 'rgba(54, 22, 11, 0.5)' : 'rgba(16, 11, 10, 0.62)';
      lctx.beginPath();
      lctx.ellipse(0, 0, r * (0.14 + srng() * 0.16), r * (0.05 + srng() * 0.08), 0, 0, Math.PI * 2);
      lctx.fill();
      lctx.restore();
    }
    texture.needsUpdate = true;
  }

  function stampFrost(wx, wz, radiusWorld = 1.55) {
    const [cx, cy] = worldToUV(wx, wz);
    const r = (radiusWorld / worldSpan) * size;
    decals.push({ type: 'frost', x: wx, z: wz, r: radiusWorld });

    const g = lctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, 'rgba(175, 238, 255, 0.62)');
    g.addColorStop(0.55, 'rgba(105, 198, 232, 0.36)');
    g.addColorStop(1, 'rgba(85, 165, 210, 0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(cx, cy, r, 0, Math.PI * 2);
    lctx.fill();

    // Radiating frost crystal rime veins
    const frng = makeRng(Math.floor(Math.abs(wx * 613 + wz * 829) + decals.length * 29));
    lctx.save();
    lctx.strokeStyle = 'rgba(215, 248, 255, 0.52)';
    lctx.lineWidth = 2.2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + (frng() - 0.5) * 0.25;
      const len = r * (0.45 + frng() * 0.45);
      lctx.beginPath();
      lctx.moveTo(cx, cy);
      lctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      lctx.stroke();
    }
    lctx.restore();
    texture.needsUpdate = true;
  }

  function clearDecals() {
    decals.length = 0;
    lctx.drawImage(baseCanvas, 0, 0);
    texture.needsUpdate = true;
  }

  function isOnDirtPath(wx, wz) {
    const t = Math.max(0, Math.min(1, (wx + 13) / 26));
    const pathZ = Math.sin(t * Math.PI * 1.55 - 0.45) * 1.9 - (t - 0.5) * 2.1;
    if (Math.abs(wz - pathZ) < 0.92) return true;
    if (Math.hypot(wx, wz) < 1.55) return true;
    return false;
  }

  return { texture, stampScorch, stampFrost, clearDecals, isOnDirtPath };
}

/**
 * Soft glowing radial particle sprite (fireflies, sparks, spore motes)
 */
export function createSoftGlowTexture() {
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(255,250,228,0.82)');
  g.addColorStop(0.68, 'rgba(255,220,160,0.22)');
  g.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp four-point painted star sparkle sprite (for Capture Orb catch burst & treasure gleams)
 */
export function createStarSparkTexture() {
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.translate(32, 32);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 26);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,232,140,0.65)');
  g.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fffdf0';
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
