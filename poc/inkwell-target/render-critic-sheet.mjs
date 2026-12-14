import fs from 'node:fs';
import path from 'node:path';
import { previewNormals } from './preview-normals.mjs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(new URL(import.meta.url).pathname);
const inkRoot = path.resolve(__dirname, '../node_modules/@shapeshift-labs/ink-studio');
const ink = require(inkRoot);
const PNG = require(path.join(inkRoot, 'cli/png.js'));

const names = process.argv.slice(2);
if (!names.length) {
  console.error('Usage: node render-critic-sheet.mjs <name1> [name2 ...]');
  process.exit(1);
}

const kit = ink.load();
const { KIT: K, makeBuilder } = kit;

for (const name of names) {
  const outGlb = path.join(__dirname, 'assets', `${name}.glb`);
  const bakeDir = path.join(__dirname, 'renders', `${name}-bake`);
  const outSheet = path.join(__dirname, 'renders', `${name}-critic.png`);
  if (!fs.existsSync(outGlb) || !fs.existsSync(path.join(bakeDir, 'material-bake.json'))) {
    console.warn(`[skip] missing glb/bake for ${name}`);
    continue;
  }

  const read = ink.readMesh(outGlb, { attributes: true });
  const report = JSON.parse(fs.readFileSync(path.join(bakeDir, 'material-bake.json'), 'utf8'));
  const firstMesh = report.meshes[0];
  const downsamplePreview = (r) => {
    while (r && r.w * r.h > 1024 * 1024 && r.w >= 2 && r.h >= 2) {
      const nw = r.w >> 1;
      const nh = r.h >> 1;
      const ch = Math.round(r.data.length / (r.w * r.h));
      const out = new Uint8Array(nw * nh * ch);
      for (let y = 0; y < nh; y++) {
        for (let x = 0; x < nw; x++) {
          const i00 = ((y * 2) * r.w + (x * 2)) * ch;
          const i10 = i00 + ch;
          const i01 = i00 + r.w * ch;
          const i11 = i01 + ch;
          const dst = (y * nw + x) * ch;
          for (let c = 0; c < ch; c++) {
            out[dst + c] = (r.data[i00 + c] + r.data[i10 + c] + r.data[i01 + c] + r.data[i11 + c] + 2) >> 2;
          }
        }
      }
      r = { ...r, w: nw, h: nh, data: out };
    }
    return r;
  };
  const loadMap = key => {
    const entry = firstMesh?.maps?.[key];
    return entry ? downsamplePreview(PNG.raster(path.join(bakeDir, entry.file))) : null;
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

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < read.pos.length; i += 3) {
    minX = Math.min(minX, read.pos[i]); maxX = Math.max(maxX, read.pos[i]);
    minY = Math.min(minY, read.pos[i + 1]); maxY = Math.max(maxY, read.pos[i + 1]);
    minZ = Math.min(minZ, read.pos[i + 2]); maxZ = Math.max(maxZ, read.pos[i + 2]);
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const height = maxY - minY;
  const span = Math.max(maxX - minX, height, maxZ - minZ, 1);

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

  const makeWorld = (target, dist) => {
    const B = makeBuilder(42, [0x223336, 0x2e4346, 0x3b5356]);
    return B.finish({
      meshes: [meshObj],
      radius: span * 4,
      cam: { target, dist, pitch: 0.1, yaw: 0.35 },
      areaLights: [
        {
          id: 'key', shape: 'disk',
          at: [cx + span * 1.4, cy + span * 1.8, cz + span * 2.0],
          normal: [-0.45, -0.55, -0.7], size: [span * 0.6, span * 0.6],
          color: '#ffeed8', intensity: 5.2, radius: span * 8,
          sampleGrid: 1, visible: false, shadows: false
        },
        {
          id: 'rim', shape: 'disk',
          at: [cx - span * 1.8, cy + span * 1.2, cz - span * 1.4],
          normal: [0.65, -0.3, 0.7], size: [span * 0.5, span * 0.5],
          color: '#9fd0d6', intensity: 2.6, radius: span * 8,
          sampleGrid: 1, visible: false, shadows: false
        }
      ],
      skyEnvironment: {
        defaults: { zenith: '#263a3e', horizon: '#364f52', ground: '#182628', sunStrength: 0 }
      },
      look: { splatCoverage: 'continuous' },
      dither: 0
    });
  };

  const fullWorld = makeWorld([cx, cy, cz], span * 2.15);
  const headWorld = makeWorld([cx, minY + height * 0.68, cz + (maxZ - minZ) * 0.12], span * 1.15);

  const tileW = 360;
  const tileH = 360;
  const shots = [
    { world: fullWorld, yaw: 0.35, pitch: 0.12 },
    { world: fullWorld, yaw: -0.45, pitch: 0.12 },
    { world: fullWorld, yaw: 2.35, pitch: 0.15 },
    { world: headWorld, yaw: 0.18, pitch: 0.06 }
  ];
  const strip = new Uint8Array(tileW * shots.length * tileH * 3);
  for (let v = 0; v < shots.length; v++) {
    const img = ink.render(shots[v].world, {
      w: tileW, h: tileH, px: 1, raw: true, yaw: shots[v].yaw, pitch: shots[v].pitch
    });
    for (let y = 0; y < tileH; y++) {
      const srcOff = y * tileW * 3;
      const dstOff = (y * tileW * shots.length + v * tileW) * 3;
      strip.set(img.rgb.subarray(srcOff, srcOff + tileW * 3), dstOff);
    }
  }
  PNG.write(outSheet, tileW * shots.length, tileH, strip);
  console.log(`[critic-sheet] ${name} -> ${path.relative(process.cwd(), outSheet)}`);
}
