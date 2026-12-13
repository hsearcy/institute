import fs from 'node:fs';
import path from 'node:path';
import { previewNormals } from './preview-normals.mjs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(new URL(import.meta.url).pathname);
const inkRoot = path.resolve(__dirname, '../node_modules/@shapeshift-labs/ink-studio');
const ink = require(inkRoot);
const PNG = require(path.join(inkRoot, 'cli/png.js'));

const name = process.argv[2];
if (!name) {
  console.error('Usage: node poc/inkwell-target/build-creature.mjs <sporecap|emberfox> [--tex 1024] [--tris 9000]');
  process.exit(1);
}

const getArg = (flag, fallback) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? Number(process.argv[i + 1]) : fallback;
};

const textureSize = getArg('--tex', 1024);
const targetTriangles = getArg('--tris', 9000);
const sculptFile = path.join(__dirname, 'sculpts', `${name}.js`);
const outGlb = path.join(__dirname, 'assets', `${name}.glb`);
const bakeDir = path.join(__dirname, 'renders', `${name}-bake`);
const outPreview = path.join(__dirname, 'renders', `${name}-studio.png`);

if (!fs.existsSync(sculptFile)) {
  console.error('Missing sculpt file:', sculptFile);
  process.exit(1);
}

fs.mkdirSync(path.dirname(outGlb), { recursive: true });
fs.mkdirSync(bakeDir, { recursive: true });

console.log(`[export-glb] ${name} (tex=${textureSize}, tris=${targetTriangles})...`);
const t0 = performance.now();
const creature = require(sculptFile)(ink.load());
const model = creature.model(creature.seed, { targetTriangles });
const exportResult = ink.exportGlb(model, {
  out: outGlb,
  bakeDir,
  textureSize
});
console.log(
  `[export-glb] done in ${Math.round(performance.now() - t0)} ms -> ${path.relative(process.cwd(), outGlb)} (${(
    fs.statSync(outGlb).size / 1024
  ).toFixed(1)} KB)`
);
console.log(JSON.stringify(exportResult, null, 2));

// Render a 3-angle Slate Crossing studio preview directly from the exported GLB + baked PBR maps!
const kit = ink.load();
const { KIT: K, makeBuilder } = kit;
const read = ink.readMesh(outGlb, { attributes: true });
const report = JSON.parse(fs.readFileSync(path.join(bakeDir, 'material-bake.json'), 'utf8'));
const firstMesh = report.meshes[0];
const loadMap = key => {
  const entry = firstMesh?.maps?.[key];
  return entry ? PNG.raster(path.join(bakeDir, entry.file)) : null;
};

const pigment = loadMap('pigment');
const normal = loadMap('normal');
const emission = loadMap('emission');

const uvBuf = new Float32Array((read.pos.length / 3) * 2);
if (read.uvs) {
  for (let i = 0; i < read.tri.length; i++) {
    const v = read.tri[i];
    const uv = read.uvs[Math.floor(i / 3)][i % 3];
    if (uv) uvBuf.set(uv, v * 2);
  }
}

// Compute bounding box to auto-frame studio camera cleanly
let minX = Infinity,
  minY = Infinity,
  minZ = Infinity,
  maxX = -Infinity,
  maxY = -Infinity,
  maxZ = -Infinity;
for (let i = 0; i < read.pos.length; i += 3) {
  minX = Math.min(minX, read.pos[i]);
  maxX = Math.max(maxX, read.pos[i]);
  minY = Math.min(minY, read.pos[i + 1]);
  maxY = Math.max(maxY, read.pos[i + 1]);
  minZ = Math.min(minZ, read.pos[i + 2]);
  maxZ = Math.max(maxZ, read.pos[i + 2]);
}
const cx = (minX + maxX) * 0.5;
const cy = (minY + maxY) * 0.5;
const cz = (minZ + maxZ) * 0.5;
const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1);

const meshObj = K.sceneMeshes.create({
  id: name,
  positions: read.pos,
  normals: previewNormals(outGlb, read.pos),
  indices: read.tri,
  uvs: uvBuf,
  materials: [
    {
      id: `${name}-pbr`,
      ...(pigment && { texture: { width: pigment.w, height: pigment.h, pixels: pigment.data } }),
      ...(normal && { normal: normal.data }),
      ...(emission && { emission: emission.data })
    }
  ]
});

const B = makeBuilder(42, [0x223336, 0x2e4346, 0x3b5356]);
const world = B.finish({
  meshes: [meshObj],
  radius: span * 4,
  cam: { target: [cx, cy, cz], dist: span * 2.35, pitch: 0.12, yaw: 0.35 },
  areaLights: [
    {
      id: 'key',
      shape: 'disk',
      at: [cx + span * 1.4, cy + span * 1.8, cz + span * 2.0],
      normal: [-0.45, -0.55, -0.7],
      size: [span * 0.6, span * 0.6],
      color: '#ffeed8',
      intensity: 5.2,
      radius: span * 8,
      sampleGrid: 1,
      visible: false,
      shadows: false
    },
    {
      id: 'rim',
      shape: 'disk',
      at: [cx - span * 1.8, cy + span * 1.2, cz - span * 1.4],
      normal: [0.65, -0.3, 0.7],
      size: [span * 0.5, span * 0.5],
      color: '#9fd0d6',
      intensity: 2.6,
      radius: span * 8,
      sampleGrid: 1,
      visible: false,
      shadows: false
    }
  ],
  skyEnvironment: {
    defaults: { zenith: '#263a3e', horizon: '#364f52', ground: '#182628', sunStrength: 0 }
  },
  look: { splatCoverage: 'continuous' },
  dither: 0
});

const tileW = 360;
const tileH = 360;
const views = [0.35, -0.45, 2.25];
const strip = new Uint8Array(tileW * views.length * tileH * 3);

for (let v = 0; v < views.length; v++) {
  const img = ink.render(world, { w: tileW, h: tileH, px: 1, raw: true, yaw: views[v], pitch: 0.14 });
  for (let y = 0; y < tileH; y++) {
    const srcOff = y * tileW * 3;
    const dstOff = (y * tileW * views.length + v * tileW) * 3;
    strip.set(img.rgb.subarray(srcOff, srcOff + tileW * 3), dstOff);
  }
}

PNG.write(outPreview, tileW * views.length, tileH, strip);
console.log(`[studio-preview] wrote ${path.relative(process.cwd(), outPreview)} (${tileW * views.length}x${tileH})`);
