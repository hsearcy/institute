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

/**
 * Smooth rolling Inkwell Valley terrain height:
 * - Gently flat around Campfire Glade, Starter Shrine, and Arch clearing
 * - Soft recessed Pebble Pond basin on the west bank
 * - Gentle rolling hills + protective valley bowl rim around r > 18m
 */
export function terrainHeight(x: number, z: number): number {
  const dCamp = Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z);
  const dShrine = Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z);
  const dArch = Math.hypot(x - ARCH_POS.x, z - ARCH_POS.z);
  const flatMask =
    THREE.MathUtils.smoothstep(dCamp, 3.0, 7.2) *
    THREE.MathUtils.smoothstep(dShrine, 3.2, 6.8) *
    THREE.MathUtils.smoothstep(dArch, 2.8, 6.2);

  const hills =
    (Math.sin(x * 0.14 + 0.4) * Math.cos(z * 0.13 - 0.3) * 0.82 +
      Math.sin(x * 0.31 - z * 0.24) * 0.24) *
    flatMask;

  // Pond basin depression
  const pdx = (x - POND_CENTER.x) / POND_CENTER.rx;
  const pdz = (z - POND_CENTER.z) / POND_CENTER.rz;
  const pd = Math.hypot(pdx, pdz);
  const pondDip = (1 - THREE.MathUtils.smoothstep(pd, 0.35, 1.12)) * -0.95;

  // Valley bowl rim rise
  const rad = Math.hypot(x, z);
  const rim = Math.max(0, rad - 18.5) * 0.34;

  return hills + pondDip + rim;
}

export function terrainSlope(x: number, z: number): { hx: number; hz: number } {
  const eps = 0.28;
  const hx = (terrainHeight(x + eps, z) - terrainHeight(x - eps, z)) / (2 * eps);
  const hz = (terrainHeight(x, z + eps) - terrainHeight(x, z - eps)) / (2 * eps);
  return { hx, hz };
}

function buildGrassTuftGeometry(): THREE.BufferGeometry {
  // Soft, lush, painterly 5-blade clover-clump meadow tuft (BOTW / Studio Ghibli style):
  // - Broader curved tapered ribbons with gentle organic arch (no spiky needles!)
  // - Upward-biased smoothed vertex normals so sunlight washes across the meadow like velvet!
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const blades = [
    { ox: 0.0, oz: 0.0, rot: 0.15, h: 0.33, w: 0.058, lean: 0.17 },
    { ox: -0.068, oz: 0.038, rot: 1.4, h: 0.27, w: 0.054, lean: 0.15 },
    { ox: 0.066, oz: 0.032, rot: 2.65, h: 0.30, w: 0.056, lean: 0.16 },
    { ox: -0.044, oz: -0.058, rot: 3.9, h: 0.24, w: 0.05, lean: 0.14 },
    { ox: 0.052, oz: -0.052, rot: 5.15, h: 0.28, w: 0.052, lean: 0.16 },
  ];

  // Velvety linear-space painterly olive-meadow palette (tight value range so blades group into soft painted masses!)
  const rootCol = [0.072, 0.106, 0.030];
  const lowMidCol = [0.098, 0.146, 0.036];
  const hiMidCol = [0.132, 0.194, 0.044];
  const tipCol = [0.172, 0.246, 0.056];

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
    // Soft upward-blended normals eliminate harsh triangular specular/shadow flicker!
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
  update: (dt: number, elapsed: number) => void;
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

  // 1. Undulating painterly terrain
  const terrainGeo = new THREE.PlaneGeometry(worldSpan, worldSpan, 112, 112);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainPaint.texture,
    roughness: 0.94,
    metalness: 0.0,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  envPropsGroup.add(terrainMesh);

  // 2. Painterly Pebble Pond animated water surface
  const waterUniforms = {
    uTime: { value: 0 },
  };
  const pondGeo = new THREE.CircleGeometry(1, 48);
  pondGeo.rotateX(-Math.PI / 2);
  const pondMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: waterUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;
        float wave1 = sin(vWorld.x * 2.6 + uTime * 1.9 + cos(vWorld.z * 2.2 - uTime * 1.3));
        float wave2 = cos(vWorld.z * 3.4 - uTime * 2.2 + sin(vWorld.x * 1.9));
        float ripple = 0.5 + 0.5 * (wave1 * 0.6 + wave2 * 0.4);
        vec3 deepCol = vec3(0.14, 0.38, 0.46);
        vec3 shallowCol = vec3(0.32, 0.66, 0.72);
        vec3 glintCol = vec3(0.84, 0.96, 0.98);
        vec3 col = mix(deepCol, shallowCol, smoothstep(0.25, 0.92, r));
        col = mix(col, glintCol, smoothstep(0.76, 0.96, ripple) * 0.35);
        // Soft shoreline foam ring
        float foam = smoothstep(0.83, 0.96, r + wave1 * 0.03) * (1.0 - smoothstep(0.95, 1.0, r));
        col = mix(col, vec3(0.92, 0.97, 0.95), foam * 0.68);
        float alpha = (1.0 - smoothstep(0.86, 1.0, r)) * 0.86;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const pondMesh = new THREE.Mesh(pondGeo, pondMat);
  pondMesh.position.set(POND_CENTER.x, -0.22, POND_CENTER.z);
  pondMesh.scale.set(POND_CENTER.rx * 0.96, 1, POND_CENTER.rz * 0.96);
  envPropsGroup.add(pondMesh);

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

  // 3. Soft, Velvety Wind-Swept Painterly Meadow Grass (12,400 lush 5-blade clumps, uniform sky normals + directional force wake!)
  const tuftCount = 12400;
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

  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.98,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  grassMat.customProgramCacheKey = () => "meadow-wake";
  grassMat.onBeforeCompile = (shader) => {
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
         varying float vBlastGlow;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 instW = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = smoothstep(0.0, 0.34, position.y);
         bend = bend * bend;
         float wave = sin(uTime * 1.45 + instW.x * 0.28 + instW.z * 0.22);
         float ripple = sin(uTime * 2.8 + instW.x * 0.82 - instW.z * 0.64) * 0.32;
         float gust = (wave + ripple) * 0.125;
         vWindSheen = smoothstep(-0.2, 1.0, wave) * bend;
         vBlastGlow = 0.0;
         transformed.x += gust * bend;
         transformed.z += gust * 0.55 * bend;
         transformed.y -= abs(gust) * 0.18 * bend;

         // Smooth grass parting around Tamer, partner, and nearby wild monsters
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
           float ripple = sin(dist * 6. - age * 17. + behind * 2. + cluster);
           float force = falloff * recovery * uBlastStrength * bend;
           vec2 outward = offset / max(.01, dist);
           vec2 dir = mix(uBlastDir, outward, fire ? .78 : .34);
           dir = mix(dir, outward, uBlastRadial);
           float push = force * (.55 + .11 * cluster + (star ? .32 : .09) * ripple);
           // Undo each tuft's random yaw before applying the world-space impulse.
           vec2 shift = dir * push;
           if (fire) shift.x += force * .055 * sin(uTime * 35. + instW.z * 7.);
           transformed.xz += vec2(dot(shift, normalize(instanceMatrix[0].xz)),
                                  dot(shift, normalize(instanceMatrix[2].xz)));
           transformed.y -= min(.24, push * (water ? .72 : .46));
           float glint = star ? smoothstep(.92, 1., ripple) : water ? .35 + .28 * ripple : 0.;
           vBlastGlow = clamp(force * (.42 + glint), 0., 1.);
         }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform vec3 uBlastTint;
         varying float vWindSheen;
         varying float vBlastGlow;`,
      )
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
         // Keep skyward smoothed normal on BOTH sides of every blade — eliminates black backface shards!
         normal = normalize(vNormal);`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         // Soft sunlit golden-green wind-wave sheen rolling across the painterly meadow!
         diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.13, 1.11, 0.94), vWindSheen * 0.38);
         // Subtle elemental pressure-wave light response on displaced grass
         diffuseColor.rgb = mix(diffuseColor.rgb, uBlastTint * 0.62, vBlastGlow * 0.45);`,
      );
  };

  const grassMesh = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
  grassMesh.receiveShadow = true;
  const rng = makeRng(202612);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let placed = 0;

  for (let attempt = 0; attempt < tuftCount * 3 && placed < tuftCount; attempt++) {
    const rad = Math.sqrt(rng()) * 22.5;
    const ang = rng() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (terrainPaint.isOnDirtPath(x, z)) continue;
    if (terrainPaint.isInPond(x, z, 0.35)) continue;

    const y = terrainHeight(x, z);
    dummy.position.set(x, y - 0.025, z);
    dummy.rotation.set(
      (rng() - 0.5) * 0.16,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.16,
    );
    const scale = 0.72 + rng() * 0.78;
    dummy.scale.set(scale, scale * (0.85 + rng() * 0.38), scale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);

    // Broad low-frequency painted color masses (Ghibli/BOTW meadow pools) with tiny micro-variation
    const broadPatch =
      0.90 +
      0.13 * Math.sin(x * 0.18 + z * 0.15) +
      0.07 * Math.cos(x * 0.11 - z * 0.21);
    const warmPool = 0.96 + 0.08 * Math.sin(x * 0.14 - z * 0.17);
    const jitter = 0.97 + rng() * 0.06;
    cTmp.setRGB(
      0.94 * broadPatch * warmPool * jitter,
      0.98 * broadPatch * jitter,
      0.86 * broadPatch * jitter,
    );
    grassMesh.setColorAt(placed, cTmp);
    placed++;
  }
  grassMesh.count = placed;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(grassMesh);

  // Soft meadow wildflower dots (tiny warm golden & lavender painted blooms)
  const flowerGeo = new THREE.PlaneGeometry(0.16, 0.16);
  const glowTex = createSoftGlowTexture();
  const flowerMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flowerCount = 180;
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerColors = [0xffdf78, 0xf8c3d8, 0xa8e0ff, 0xfff4c2];
  let fPlaced = 0;
  for (let i = 0; i < 420 && fPlaced < flowerCount; i++) {
    const rad = 2.8 + Math.sqrt(rng()) * 18.0;
    const ang = rng() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (terrainPaint.isOnDirtPath(x, z) || terrainPaint.isInPond(x, z, 0.5)) continue;
    dummy.position.set(x, terrainHeight(x, z) + 0.28 + rng() * 0.15, z);
    dummy.rotation.set(-Math.PI / 2 + (rng() - 0.5) * 0.4, rng() * Math.PI * 2, 0);
    const sc = 0.75 + rng() * 0.7;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(fPlaced, dummy.matrix);
    cTmp.setHex(flowerColors[Math.floor(rng() * flowerColors.length)]);
    flowerMesh.setColorAt(fPlaced, cTmp);
    fPlaced++;
  }
  flowerMesh.count = fPlaced;
  flowerMesh.instanceMatrix.needsUpdate = true;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(flowerMesh);

  // 4. Ambient warm meadow fireflies drifting softly
  const fireflyCount = 42;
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

  // 5. Sculpted Ink Studio GLB Props & Interactive Landmarks
  const animatedTrees: { obj: THREE.Object3D; phase: number }[] = [];
  const pulsingLights: { light: THREE.PointLight; base: number; phase: number; amp: number }[] = [];
  const colliders: { x: number; z: number; r: number }[] = [];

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
    scale = 1,
    yOffset = -0.06,
    colliderRadius = 0,
  ): THREE.Group | null {
    if (!template) return null;
    const inst = template.clone(true);
    inst.position.set(x, terrainHeight(x, z) + yOffset, z);
    inst.rotation.y = rotY;
    inst.scale.setScalar(scale);
    envPropsGroup.add(inst);
    if (colliderRadius > 0) colliders.push({ x, z, r: colliderRadius });
    return inst;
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

    // Campfire Glade Hub
    placeProp(campfireTpl, CAMPFIRE_POS.x, CAMPFIRE_POS.z, 0.2, 1.15, -0.02, 1.05);
    const campLight = new THREE.PointLight(0xff9b42, 4.2, 12.0, 1.5);
    campLight.position.set(
      CAMPFIRE_POS.x,
      terrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z) + 1.05,
      CAMPFIRE_POS.z,
    );
    envPropsGroup.add(campLight);
    pulsingLights.push({ light: campLight, base: 4.2, phase: 0, amp: 0.75 });

    // Starter Shrine / Bestiary Pedestal
    placeProp(shrineTpl, SHRINE_POS.x, SHRINE_POS.z, Math.PI, 1.08, -0.05, 1.65);
    const shrineLight = new THREE.PointLight(0x6de8d8, 2.6, 9.5, 1.6);
    shrineLight.position.set(
      SHRINE_POS.x,
      terrainHeight(SHRINE_POS.x, SHRINE_POS.z) + 1.8,
      SHRINE_POS.z - 0.5,
    );
    envPropsGroup.add(shrineLight);
    pulsingLights.push({ light: shrineLight, base: 2.6, phase: 1.7, amp: 0.45 });

    // Iconic Ruined Stone Archway (Briarstag Guardian sanctuary)
    placeProp(archTpl, ARCH_POS.x, ARCH_POS.z, 0.16, 1.12, -0.1, 0);
    // Arch pillars colliders left & right so player can walk right through the arch!
    colliders.push({ x: ARCH_POS.x - 1.9, z: ARCH_POS.z, r: 0.8 });
    colliders.push({ x: ARCH_POS.x + 1.9, z: ARCH_POS.z, r: 0.8 });

    // Sculpted Cliff Outcrops around valley rim & Amethyst Cliffs
    const cliffSpecs: [number, number, number, number, number][] = [
      [-17.5, -10.0, 0.4, 1.45, 2.6],
      [-7.5, -16.8, -0.25, 1.55, 2.8],
      [9.5, -16.4, -0.75, 1.6, 2.8],
      [16.8, -8.5, -1.25, 1.48, 2.6],
      [17.8, 3.2, -1.75, 1.35, 2.3],
      [13.4, 14.5, 2.4, 1.3, 2.2],
      [-14.2, 13.8, 1.1, 1.35, 2.3],
      [-18.2, 2.4, 1.55, 1.3, 2.2],
      [11.8, -11.5, 0.7, 0.9, 1.5],
      [-15.8, -3.5, 1.1, 0.8, 1.35],
    ];
    for (const [cx, cz, ry, sc, cr] of cliffSpecs) {
      placeProp(cliffTpl, cx, cz, ry, sc, -0.24, cr);
    }

    // Sculpted Storybook Trees around glades & perimeter
    const treeSpecs: [number, number, number, number][] = [
      [-6.8, 10.6, 0.4, 1.05],
      [7.4, 10.2, -0.7, 1.12],
      [-13.5, 6.2, 1.2, 1.08],
      [12.8, 5.4, 2.1, 1.04],
      [-15.6, -7.8, 0.8, 1.15],
      [-4.2, -14.8, 1.9, 1.0],
      [13.4, -4.4, -1.1, 1.12],
      [6.2, -14.4, 0.2, 0.95],
      [-11.2, 12.2, -0.5, 0.94],
      [11.0, 12.6, 1.6, 0.96],
    ];
    for (const [tx, tz, ry, sc] of treeSpecs) {
      const t = placeProp(treeTpl, tx, tz, ry, sc, -0.14, 1.05);
      if (t) animatedTrees.push({ obj: t, phase: tx * 0.4 + tz * 0.35 });
    }

    // Glowing Amethyst Crystal Clusters
    const crystalSpecs: [number, number, number, number][] = [
      [6.4, -12.6, 0.4, 1.18],
      [-1.5, -13.6, -0.6, 0.96],
      [11.2, -7.4, 1.3, 0.88],
      [-5.6, -5.8, 0.9, 0.72],
    ];
    for (const [cx, cz, ry, sc] of crystalSpecs) {
      placeProp(crystalTpl, cx, cz, ry, sc, -0.06, 0.72);
      const cl = new THREE.PointLight(0xb25aff, 2.6, 8.0, 1.6);
      cl.position.set(cx, terrainHeight(cx, cz) + 0.95, cz);
      envPropsGroup.add(cl);
      pulsingLights.push({ light: cl, base: 2.6, phase: cx + cz, amp: 0.45 });
    }

    // Math-Locked Treasure Chests
    for (const ch of chests) {
      const m = placeProp(chestTpl, ch.x, ch.z, -0.5, 1.05, -0.02, 0.72);
      if (m) ch.mesh = m;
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

  // 6. Layered Inkwell Sky Dome with distant mountain ridge silhouettes
  const skyUniforms = {
    uZenith: { value: new THREE.Color("#253147") },
    uMid: { value: new THREE.Color("#6a5667") },
    uHorizon: { value: new THREE.Color("#e29864") },
    uGround: { value: new THREE.Color("#21292d") },
    uMountain: { value: new THREE.Color("#2f3548") },
    uShowMountains: { value: 1.0 },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(95, 48, 24),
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
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uMountain;
        uniform float uShowMountains;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          float ang = atan(vDir.x, vDir.z);
          vec3 sky;
          if (h >= 0.0) {
            float t1 = smoothstep(0.0, 0.22, h);
            float t2 = smoothstep(0.18, 0.72, h);
            sky = mix(uHorizon, uMid, t1);
            sky = mix(sky, uZenith, t2);
            if (uShowMountains > 0.5) {
              float wisp = sin(ang * 5.0 + h * 18.0) * cos(ang * 3.0 - h * 12.0);
              float band = smoothstep(0.06, 0.16, h) * (1.0 - smoothstep(0.24, 0.42, h));
              sky = mix(sky, uHorizon * 1.08, max(0.0, wisp) * band * 0.26);
            }
          } else {
            sky = mix(uHorizon, uGround, clamp(-h * 3.5, 0.0, 1.0));
          }
          if (uShowMountains > 0.5) {
            float ridgeFar = 0.095 + 0.042 * sin(ang * 3.0 + 0.8) + 0.022 * sin(ang * 7.0 - 1.2) + 0.01 * cos(ang * 13.0);
            float ridgeNear = 0.055 + 0.028 * sin(ang * 4.0 + 2.4) + 0.015 * cos(ang * 9.0);
            float mFar = 1.0 - smoothstep(ridgeFar - 0.008, ridgeFar + 0.008, h);
            float mNear = 1.0 - smoothstep(ridgeNear - 0.006, ridgeNear + 0.006, h);
            sky = mix(sky, mix(uMountain, uHorizon, 0.25), mFar * 0.72);
            sky = mix(sky, uMountain * 0.78, mNear * 0.92);
          }
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    }),
  );
  scene.add(skyDome);

  // 7. Real-Time Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0xa4b8cf, 0x323a29, 1.05);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffd4a0, 2.45);
  sunLight.position.set(-12, 18, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 55;
  const sc = 22;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x92c9de, 1.15);
  rimLight.position.set(11, 8, -12);
  scene.add(rimLight);

  const MOODS: Record<
    WorldMood,
    {
      zenith: string;
      mid: string;
      horizon: string;
      ground: string;
      mountain: string;
      showMountains: number;
      fogColor: string;
      fogDensity: number;
      sunColor: string;
      sunIntensity: number;
      hemiSky: string;
      hemiGround: string;
      hemiIntensity: number;
      rimColor: string;
      rimIntensity: number;
      showEnv: boolean;
    }
  > = {
    inkwellDusk: {
      zenith: "#253147",
      mid: "#6a5667",
      horizon: "#e29864",
      ground: "#21292d",
      mountain: "#2f3548",
      showMountains: 1.0,
      fogColor: "#373c4a",
      fogDensity: 0.015,
      sunColor: "#ffd4a0",
      sunIntensity: 2.45,
      hemiSky: "#a4b8cf",
      hemiGround: "#323a29",
      hemiIntensity: 1.05,
      rimColor: "#92c9de",
      rimIntensity: 1.15,
      showEnv: true,
    },
    sunlitMeadow: {
      zenith: "#4c8ac7",
      mid: "#87bbe0",
      horizon: "#d8ecf2",
      ground: "#4a5c38",
      mountain: "#536c7a",
      showMountains: 1.0,
      fogColor: "#a8cbe0",
      fogDensity: 0.009,
      sunColor: "#fff4d6",
      sunIntensity: 2.8,
      hemiSky: "#cce7ff",
      hemiGround: "#4c5c34",
      hemiIntensity: 1.18,
      rimColor: "#fff0c8",
      rimIntensity: 0.9,
      showEnv: true,
    },
    slateStudio: {
      zenith: "#1e3034",
      mid: "#294045",
      horizon: "#355156",
      ground: "#1a292c",
      mountain: "#24383c",
      showMountains: 0.0,
      fogColor: "#293f43",
      fogDensity: 0.006,
      sunColor: "#fff1dc",
      sunIntensity: 2.8,
      hemiSky: "#b4d6da",
      hemiGround: "#29383a",
      hemiIntensity: 1.25,
      rimColor: "#a2dce2",
      rimIntensity: 1.55,
      showEnv: false,
    },
  };

  let currentMood: WorldMood = "inkwellDusk";

  function setMood(moodKey: WorldMood) {
    currentMood = moodKey;
    const m = MOODS[moodKey] ?? MOODS.inkwellDusk;
    skyUniforms.uZenith.value.set(m.zenith);
    skyUniforms.uMid.value.set(m.mid);
    skyUniforms.uHorizon.value.set(m.horizon);
    skyUniforms.uGround.value.set(m.ground);
    skyUniforms.uMountain.value.set(m.mountain);
    skyUniforms.uShowMountains.value = m.showMountains;
    scene.fog = new THREE.FogExp2(m.fogColor, m.fogDensity);
    sunLight.color.set(m.sunColor);
    sunLight.intensity = m.sunIntensity;
    hemiLight.color.set(m.hemiSky);
    hemiLight.groundColor.set(m.hemiGround);
    hemiLight.intensity = m.hemiIntensity;
    rimLight.color.set(m.rimColor);
    rimLight.intensity = m.rimIntensity;
    envPropsGroup.visible = m.showEnv;
    studioStageGroup.visible = !m.showEnv;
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
    grassUniforms.uWake.value.set(opts?.trailLength ?? 0, 0,
      element === "fire" ? 1 : element === "water" ? 2 : element === "starlight" ? 3 : 0);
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

    // Keep out of deep pond water (wade smoothly to shore edge)
    const pdx = (posVec.x - POND_CENTER.x) / (POND_CENTER.rx * 0.84);
    const pdz = (posVec.z - POND_CENTER.z) / (POND_CENTER.rz * 0.84);
    const pd = Math.hypot(pdx, pdz);
    if (pd < 1.0 && pd > 0.0001) {
      const push = 1.0 / pd;
      posVec.x = POND_CENTER.x + pdx * push * POND_CENTER.rx * 0.84;
      posVec.z = POND_CENTER.z + pdz * push * POND_CENTER.rz * 0.84;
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
    if (grassUniforms.uBlastStrength.value > 0) {
      grassUniforms.uWake.value.y += dt;
      if (grassUniforms.uWake.value.y >= 0.8) grassUniforms.uBlastStrength.value = 0;
    }
    for (const tr of animatedTrees) {
      tr.obj.rotation.z = Math.sin(elapsed * 1.1 + tr.phase) * 0.016;
      tr.obj.rotation.x = Math.cos(elapsed * 0.92 + tr.phase) * 0.011;
    }
    for (const pl of pulsingLights) {
      pl.light.intensity =
        pl.base + Math.sin(elapsed * 3.1 + pl.phase) * pl.amp;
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
        (0.21 + 0.19 * Math.sin(elapsed * 2.4 + f.phase)) *
        dimming;
    }
  }

  return {
    loadProps,
    setMood,
    getMood: () => currentMood,
    update,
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
