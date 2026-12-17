import * as THREE from "three";
import type { Level } from "./Graphics";

const { sin, cos, floor, PI } = Math;
const tau = 2 * PI;
const fract = (x: number) => x - floor(x);
const noise = (i: number) => fract(sin(i * 113.17 + 1.1) * 43758.5);
const white = 0xf5fff9,
  gold = 0xffc453,
  mint = 0x70ffed;
export const springs = [130, 154] as const;

// One double-sided draw for small translucent accents. Pool points and only upload
// the used prefix. No lights, raycasts, animal AI or changes to the gameplay RNG.
function brush(root: THREE.Group) {
  const capacity = 8192;
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const rgba = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", pos);
  geo.setAttribute("color", rgba);
  const mat = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    forceSinglePass: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "Field details";
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  root.add(mesh);
  geo.setDrawRange(0, 0);
  geo.addEventListener("dispose", () => mat.dispose());
  const points: THREE.Vector3[] = [];
  const colors = new Map<number, THREE.Color>();
  let n = 0,
    cursor = 0;
  function p(x: number, y: number, z: number) {
    const v = (points[cursor] ??= new THREE.Vector3());
    cursor++;
    return v.set(x, y, z);
  }
  function vertex(v: THREE.Vector3, c: THREE.Color, a: number) {
    pos.setXYZ(n, v.x, v.y, v.z);
    rgba.setXYZW(n++, c.r, c.g, c.b, a);
  }
  function tri(color: number, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, alpha = 1, edge = alpha) {
    if (n + 3 > capacity) return;
    let tint = colors.get(color);
    if (!tint) colors.set(color, (tint = new THREE.Color(color)));
    vertex(a, tint, alpha);
    vertex(b, tint, edge);
    vertex(c, tint, edge);
  }
  function quad(
    color: number,
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    alpha = 1,
  ) {
    tri(color, a, b, c, alpha);
    tri(color, a, c, d, alpha);
  }
  function finish() {
    mesh.visible = n > 0;
    geo.setDrawRange(0, n);
    if (n)
      for (const attr of [pos, rgba]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, n * attr.itemSize);
        attr.needsUpdate = true;
      }
    n = cursor = 0;
  }
  return { p, tri, quad, finish };
}

export function fieldDetails(
  root: THREE.Group,
  coast: boolean,
  height: (x: number, z: number) => number,
  creek: (z: number) => number,
  ripples: THREE.Vector4[],
) {
  const { p, tri, quad, finish } = brush(root);
  const eye = new THREE.Vector3(),
    right = new THREE.Vector3(),
    up = new THREE.Vector3();
  let t = 0,
    tier = 0,
    dusk = 0;
  const near = (x: number, z: number, r: number) => (eye.x - x) ** 2 + (eye.z - z) ** 2 < r * r;
  function mist(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: number,
    alpha: number,
    flat = false,
  ) {
    const center = p(x, y, z);
    let prev = flat ? p(x + w, y, z) : p(x, y, z).addScaledVector(right, w);
    for (let j = 1; j <= 10; j++) {
      const a = (j * tau) / 10;
      const end = flat
        ? p(x + w * cos(a), y, z + h * sin(a))
        : p(x, y, z)
            .addScaledVector(right, w * cos(a))
            .addScaledVector(up, h * sin(a));
      tri(color, center, prev, end, alpha, 0);
      prev = end;
    }
  }
  function fleck(x: number, y: number, z: number, w: number, h: number, c: number, alpha: number) {
    tri(
      c,
      p(x, y + h, z),
      p(x, y - h, z).addScaledVector(right, w),
      p(x, y - h, z).addScaledVector(right, -w),
      alpha,
    );
  }
  function town() {
    // The cottages pivot at the middle of the GLB bounds, not the roof ridge.
    for (const [z0, yaw] of [
      [-54, -2.42],
      [-30, -0.82],
    ]) {
      const x0 = 21 - 1.585 * cos(yaw) - 0.933 * sin(yaw),
        z = z0 + 1.585 * sin(yaw) - 0.933 * cos(yaw);
      const count = 8 + 3 * tier;
      for (let i = 0; i < count; i++) {
        const f = fract(t * 0.137 + i / count + z),
          r = 0.51 + 1.46 * f;
        mist(
          x0 + f * (2.8 + 0.45 * sin(8 * f - t)),
          6.64 + 6 * f,
          z + 0.55 * f * cos(10 * f - t),
          r,
          r * 0.93,
          dusk > 0.6 ? 0xb7c4e4 : 0x787281,
          (0.72 - 0.1 * tier) * (1 - f),
        );
      }
    }
    for (const side of [-1, 1]) {
      for (const z of [-44, -36, -29]) {
        const pulse = 0.9 + 0.06 * sin(t * 6 + z) + 0.04 * sin(t * 11 + side);
        const x = 5.32 * side;
        mist(x, 0.39, z, 2.65, 2.65, 0xff9a34, 0.58 * dusk * pulse, true);
        mist(x, 3.39, z, 1.55, 1.69, 0xffb139, (0.06 + 0.23 * dusk) * pulse);
      }
      // A stitched swallowtail pinned along its inner edge.
      let a = p(side * 5.96, 4.54, -29),
        b = p(side * 5.96, 3.79, -29);
      for (let j = 1; j <= 10; j++) {
        const u = j / 10,
          x = side * (5.96 + u * 1.74),
          z = -29 + u * 0.34 * sin(7 * u - 3.8 * t + side);
        const y = 4.54 + u * (0.12 * sin(9 * u - t * 4) - 0.13);
        const c = p(x, y, z),
          d = p(x, y - 0.75, z);
        quad(j === 2 || j === 8 ? gold : j % 2 ? 0x15978b : 0x138477, a, b, d, c);
        a = c;
        b = d;
      }
      const mid = p(side * 7.68, 4, -29);
      tri(0x138477, a, mid, p(side * 8.18, a.y, -29));
      tri(0x15978b, b, mid, p(side * 8.18, b.y, -29));
    }
  }
  // Folded wings, narrow tails and coherent flight paths give each silhouette
  // a different read without loading models or adding encounters.
  function wings(
    x: number,
    y: number,
    z: number,
    yaw: number,
    span: number,
    flap: number,
    c: number,
    bird: boolean,
  ) {
    const dx = cos(yaw) * span,
      dz = sin(yaw) * span;
    const head = p(x + dx * 0.44, y, z + dz * 0.44),
      tail = p(x - dx * 0.58, y, z - dz * 0.58);
    for (const s of [-1, 1]) {
      const elbow = p(
        x - s * dz * 0.58 + dx * 0.14,
        y + span * (flap * 0.5 + 0.21),
        z + s * dx * 0.58 + dz * 0.14,
      );
      const tip = p(x - s * dz - dx * 0.34, y + span * flap, z + s * dx - dz * 0.34);
      tri(c, head, elbow, tail);
      tri(bird ? 0x344058 : c, tail, elbow, tip);
      if (!bird)
        tri(
          white,
          head,
          elbow,
          p(x - s * dz * 0.64 + dx * 0.38, y + span * (flap * 0.54 + 0.24), z + s * dx * 0.64 + dz * 0.38),
          0.86,
        );
    }
  }
  function flock(cx: number, cz: number) {
    for (let i = 0; i < 5 + tier * 2; i++) {
      const a = t * 0.23 + i * 0.31 + sin(i) * 0.4,
        r = 18 + 8 * noise(i);
      wings(
        cx + r * cos(a),
        (coast ? 7 : 10) + noise(i + 5) * 3 + 0.6 * sin(2 * a),
        cz + r * sin(a),
        a + PI / 2,
        0.81,
        0.15 + 0.39 * sin(5 * t + i) * Math.max(0, sin(t + i)),
        coast ? white : 0x374253,
        true,
      );
    }
  }
  function meadow(cx: number, cz: number, mill: boolean) {
    for (let i = 0; i < 28 + tier * 14; i++) {
      const seed = noise(i),
        f = fract(t * 0.1 + seed),
        x = cx + 52 * (f - 0.5),
        z = cz + 44 * (noise(i + 91) - 0.5) + sin(6 * f + i);
      const y = height(x, z) + 0.3 + 4.7 * (1 - f) + 0.53 * sin(12 * f + i),
        a = t * 3 + i;
      const c = mill || i % 3 === 0 ? gold : i % 2 ? 0x98cf44 : 0xea7243;
      tri(
        c,
        p(x + 0.21, y, z),
        p(x, y + 0.11 * cos(a), z + 0.1 * sin(a)),
        p(x - 0.16, y - 0.04, z),
        sin(PI * f),
      );
      tri(
        c,
        p(x + 0.21, y, z),
        p(x, y - 0.11 * cos(a), z - 0.1 * sin(a)),
        p(x - 0.16, y - 0.04, z),
        sin(PI * f),
      );
    }
    if (mill || dusk > 0.74) return;
    for (let i = 0; i < 12 + tier * 5; i++) {
      const a = t * 1.2 + i,
        x = cx + 32 * (noise(i + 70) - 0.5) + 2 * cos(a),
        z = cz + 28 * (noise(i + 89) - 0.5) + sin(2 * a);
      wings(
        x,
        height(x, z) + 1.16 + 0.37 * cos(a * 2),
        z,
        a + PI / 2,
        0.21,
        0.78 * sin(t * 16 + i),
        [0xf98435, 0x78cdff, 0xffcd47][i % 3],
        false,
      );
    }
  }
  function splash(x: number, z: number, i: number, h: number, r: number, age: number) {
    const a = i * 2.4,
      d = r * age,
      y = 0.085 + h * 4 * age * (1 - age);
    fleck(
      x + d * cos(a),
      y,
      z + d * sin(a),
      0.026 + 0.024 * noise(i),
      0.047 + 0.045 * age,
      white,
      1 - age * age,
    );
  }
  function pond() {
    for (let i = 0; i < 11 + tier * 5; i++) {
      const a = i * 2.4 + t * 0.12,
        x = -56 + 15 * cos(a) + sin(3 * t + i),
        z = 36 + 11.6 * sin(a) + 0.8 * cos(t * 2 + i);
      const y = 0.62 + 0.26 * sin(2 * t + i) + noise(i) * 0.48;
      const head = p(x + 0.12, y, z);
      tri(0x158383, head, p(x - 0.32, y - 0.04, z), p(x, y + 0.07, z + 0.04));
      for (const s of [-1, 1])
        for (const k of [-1, 1]) {
          const tip = p(x + 0.085 * k, y + 0.084 * sin(31 * t + i), z + s * 0.245);
          tri(k > 0 ? mint : white, p(x, y, z), tip, p(tip.x + 0.052, tip.y, tip.z - 0.02 * s), 0.9);
        }
    }
  }
  function cascade(springZ: number) {
    const x = creek(springZ) - 4.9;
    for (let j = 0; j < 14; j++) {
      const z = springZ + (j - 7) * 0.174,
        lip = 1.62 + 0.05 * sin(0.8 * j + t * 2);
      let a = p(x - 0.48, lip, z),
        b = p(x - 0.48, lip, z + 0.18);
      for (let k = 1; k <= 6; k++) {
        const f = k / 6,
          y = lip * (1 - f * f),
          u = x - 0.48 + f * (1.81 + 0.07 * cos(j * 0.83));
        const c = p(u, y, z),
          d = p(u, y, z + 0.18);
        quad(j % 4 === 0 ? 0xb2ffff : j % 2 ? 0x53cdd3 : 0x6be1e7, a, b, d, c, 0.8);
        a = c;
        b = d;
      }
      const f = fract(t * 1.43 + noise(j));
      fleck(
        x - 0.43 + f * (1.81 + 0.07 * cos(j * 0.83)),
        lip * (1 - f * f) + 0.02,
        z,
        0.052,
        0.14,
        white,
        0.84,
      );
    }
    for (let j = 0; j < 34 + 12 * tier; j++) {
      const z = springZ + 2.4 * (noise(j) - 0.5);
      splash(x + 1.34, z, j, 0.25 + 0.61 * noise(j + 63), 1.22, fract(t * 1.3 + noise(j + 23)));
      if (j < 10) mist(x + 1.4, 0.21 + 0.12 * sin(j + t * 5), z, 0.83, 0.36, white, 0.48);
    }
  }
  function falls() {
    for (const z of springs) cascade(z);
    for (let j = 0; j < 35 + tier * 16; j++) {
      const z = 125 + fract(0.071 * t + noise(j)) * 32;
      const off = (noise(j + 61) - 0.5) * 7;
      const x = creek(z) + off,
        u = creek(z + 0.89) + off;
      tri(0xc1fffa, p(x, 0.065, z), p(x + 0.069, 0.065, z), p(u, 0.065, z + 0.89), 0.36 + 0.25 * sin(t + j));
    }
  }
  // Scatter sea spray only at sampled waterline breaks, never across the dock.
  const breakers: [number, number][] = [];
  if (coast)
    for (let j = 0; j < 1800; j++) {
      const x = noise(j) * 122 - 60,
        z = noise(j + 2100) * 83 - 48;
      if (Math.abs(height(x, z)) < 0.15 && Math.abs(z - 5) > 2.8) breakers.push([x, z]);
    }
  function shore() {
    for (const [x, z] of breakers)
      if (near(x, z, 36)) {
        const swell = 0.6 + 0.4 * sin(t * 2 + x * 0.44 + z * 0.57);
        for (let j = 0; j < 6 + tier * 3; j++)
          splash(x, z, j, swell * 0.94, 1.34, fract(t * 1.18 + x + j * 0.17));
      }
  }
  function cavern() {
    for (let j = 0; j < 9 + tier * 3; j++) {
      const x = 48 + 4.55 * (noise(j) - 0.5),
        z = 28 + 3.3 * (noise(43 + j) - 0.5),
        f = fract(t * 0.68 + noise(j + 9));
      const y = height(x, z) + 0.055;
      if (f < 0.72) fleck(x, y + 5.9 * (1 - (f / 0.72) ** 2), z, 0.037, 0.126, mint, 0.86);
      else mist(x, y, z, (f - 0.72) * 2.2, (f - 0.72) * 2.2, mint, (1 - f) * 2.85, true);
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const x = 48 + s * (4.38 + i * 0.12),
          z = 25.6 + i * 0.95;
        mist(x, 1.55, z, 0.89, 0.91, i % 2 ? 0x2cfad7 : 0x669cff, 0.43 + 0.14 * sin(t * 2 + i));
      }
  }
  return (camera: THREE.Camera, level: Level, elapsed: number, night: number, reduced: boolean) => {
    t = reduced ? 0 : elapsed;
    tier = level === "low" ? 0 : level === "balanced" ? 1 : 2;
    dusk = night;
    eye.setFromMatrixPosition(camera.matrixWorld);
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    if (coast) {
      shore();
      if (near(48, 28, 43)) cavern();
      if (near(20, -8, 103)) flock(20, -8);
    } else {
      if (near(0, -42, 69)) town();
      if (near(-56, 36, 46)) pond();
      if (near(62, 141, 51)) falls();
      if (near(168, 96, 75)) flock(168, 96);
      if (near(168, 96, 52)) meadow(168, 96, true);
      for (const [x, z] of meadows) if (near(x, z, 48)) meadow(x, z, false);
      if (eye.x > 102 && eye.x < 200 && eye.z > -36 && eye.z < 61) {
        for (let i = 0; i < 58 + 21 * tier; i++) {
          const u = fract(noise(i) + t * 0.12 - eye.x / 32),
            v = fract(noise(i + 63) - eye.z / 32);
          const x = eye.x + 32 * (u - 0.5),
            z = eye.z + 32 * (v - 0.5);
          fleck(
            x,
            height(x, z) + 0.18 + noise(i + 64) * 1.85,
            z,
            0.056,
            0.047,
            0xffb560,
            0.8 * sin(PI * u) * sin(PI * v),
          );
        }
      }
    }
    if (!reduced)
      for (const r of ripples) {
        const age = elapsed - r.z;
        if (age >= 0 && age < 0.53 && r.w > 0.1 && near(r.x, r.y, 24)) {
          for (let i = 0; i < 8 + 4 * tier; i++)
            splash(r.x, r.y, i, r.w * (0.18 + 0.56 * noise(i)), 0.52 + noise(i + 32) * 0.49, age / 0.53);
        }
      }
    finish();
  };
}
const meadows = [
  [-24, 36],
  [0, 13],
  [-67, -4],
  [-73, 38],
  [15, 68],
  [35, 116],
  [172, -58],
];
