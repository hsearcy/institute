import * as THREE from "three";
import type { Level } from "./Graphics";

// A tiny painted sprig. All petals, stems and leaves share a single draw.
function sprig() {
  const v: number[] = [], c: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const x = Math.sin(a), z = Math.cos(a);
    const h = 0.22 + 0.1 * Math.sin(7 * a);
    v.push(-z * .044, 0, x * .044, z * .044, 0, -x * .044, x * .23, h, z * .23);
    c.push(.03,.17,.08, .06,.31,.12, .55,1.35,.42);
    v.push(0,.34,0, .113*x+.05*z,.39,.113*z-.05*x, .11*x-.05*z,.40,.11*z+.05*x);
    c.push(1.5,.68,.08, 1.65,1.5,1.4, 1.4,1.2,1.3);
  }
  v.push(-.018,0,0, .018,0,0, 0,.37,0, 0,0,-.018, 0,0,.018, 0,.37,0);
  for (let i = 0; i < 6; i++) c.push(.1,.47,.11);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  geo.computeVertexNormals();
  return geo;
}

// Stable world-space tiles. Build positions once per zone, upload only the
// neighbourhood when crossing a tile. No per-frame terrain or physics queries.
export function wayside(root: THREE.Group, grass: THREE.Material, coast: boolean,
  rng: () => number, sample: (x: number, z: number) => number | null) {
  const tile = 16;
  type Flower = { x: number; y: number; z: number; size: number; tint: number; order: number };
  const tiles = new Map<number, Flower[]>();
  const sites = coast ? [[-36,4,32],[14,4,24],[48,28,20],[54,-40,18]] :
    [[-56,36,32],[-24,36,44],[58,146,38],[168,96,46],[148,12,36],[172,-62,25],[0,-45,31]];
  const palettes = coast ? [[0xffaa89,0xffebbd,0xc6caff],[0x9bf5e1,0xffcf9f,0xfdfaea]] :
    [[0xffab9b,0xffedb4,0xd1b5ff],[0xffdc65,0xffab69,0xfffbc3],[0xa8ebff,0xa399ff,0xffbbda]];
  for (const [cx, cz, radius] of sites) {
    const palette = palettes[coast ? +(cx > 0) : cz < -50 ? 2 : cx > 40 ? 1 : 0];
    for (let i = 0; i < radius * radius * .22; i++) {
      const a = rng() * Math.PI * 2, r = radius * Math.sqrt(rng());
      const px = cx + r * Math.sin(a), pz = cz + r * Math.cos(a);
      const tint = palette[Math.floor(rng() * palette.length)];
      for (let k = 0; k < 7; k++) {
        const x = px + (rng() - .5) * 2.2, z = pz + (rng() - .5) * 2.2;
        const y = sample(x, z);
        if (y === null) continue;
        const key = Math.floor(x / tile) * 1000 + Math.floor(z / tile);
        if (!tiles.has(key)) tiles.set(key, []);
        tiles.get(key)!.push({ x, y, z, size: .64 + rng() * .88, tint, order: k });
      }
    }
  }
  const patch = new THREE.InstancedMesh(sprig(), grass, 4096);
  patch.name = "Wayside blossoms";
  patch.frustumCulled = false;
  patch.receiveShadow = true;
  patch.count = 0;
  patch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(patch);
  const m = new THREE.Matrix4(), tint = new THREE.Color();
  let lastX = Infinity, lastZ = Infinity, lastLevel: Level | undefined;
  return (eye: THREE.Vector3, level: Level) => {
    const tx = Math.floor(eye.x / tile), tz = Math.floor(eye.z / tile);
    if (tx === lastX && tz === lastZ && level === lastLevel) return;
    lastX = tx; lastZ = tz; lastLevel = level;
    const density = { low: 3, balanced: 5, high: 7 }[level];
    let n = 0;
    for (let i = tx - 3; i <= tx + 3; i++) {
      for (let j = tz - 3; j <= tz + 3; j++) {
        const cell = tiles.get(i * 1000 + j);
        if (!cell) continue;
        for (const f of cell) {
          if (f.order >= density || n >= patch.instanceMatrix.count) continue;
          m.makeScale(f.size, f.size, f.size).setPosition(f.x, f.y - .024, f.z);
          patch.setMatrixAt(n, m);
          patch.setColorAt(n++, tint.setHex(f.tint));
        }
      }
    }
    patch.count = n;
    patch.instanceMatrix.needsUpdate = true;
    if (patch.instanceColor) patch.instanceColor.needsUpdate = true;
  };
}
