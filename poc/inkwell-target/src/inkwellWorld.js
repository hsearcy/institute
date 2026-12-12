import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createTerrainPaintSystem } from './painterlyTextures.js';

const loader = new GLTFLoader();

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Smooth rolling Inkwell meadow height function — flat in the battle clearing, gentle rises around edges.
 */
export function terrainHeight(x, z) {
  const d = Math.hypot(x, z);
  const clearing = THREE.MathUtils.smoothstep(d, 3.1, 7.6);
  const hills =
    Math.sin(x * 0.22 + 0.5) * Math.cos(z * 0.2 - 0.3) * 0.92 +
    Math.sin(x * 0.48 - z * 0.34) * 0.22;
  const rimRise = Math.max(0, d - 6.6) * 0.18;
  return (hills + rimRise) * clearing;
}

/**
 * Samples local terrain slope normal for grounding running creatures smoothly over hills.
 */
export function terrainSlope(x, z) {
  const eps = 0.25;
  const hx = (terrainHeight(x + eps, z) - terrainHeight(x - eps, z)) / (2 * eps);
  const hz = (terrainHeight(x, z + eps) - terrainHeight(x, z - eps)) / (2 * eps);
  return { hx, hz };
}

/**
 * Builds a single graceful 3-blade fanned grass tuft geometry (slender, curved, soft root-to-tip gradient!)
 */
function buildGrassTuftGeometry() {
  const positions = [];
  const colors = [];
  const indices = [];
  const blades = [
    { ox: 0.0, oz: 0.0, rot: 0.0, h: 0.46, w: 0.032, lean: 0.09 },
    { ox: -0.055, oz: 0.03, rot: 1.95, h: 0.37, w: 0.028, lean: 0.08 },
    { ox: 0.05, oz: -0.025, rot: 4.15, h: 0.41, w: 0.029, lean: 0.085 }
  ];

  // Root matches deep meadow olive (#374426), mid rises to warm olive (#566734), tip catches warm golden-sage (#7c8d49)
  const rootCol = [0.22, 0.27, 0.14];
  const midCol = [0.38, 0.47, 0.22];
  const tipCol = [0.62, 0.71, 0.35];

  let vOffset = 0;
  for (const b of blades) {
    const c = Math.cos(b.rot);
    const s = Math.sin(b.rot);
    const rotPt = (x, y, z) => [b.ox + x * c - z * s, y, b.oz + x * s + z * c];

    const pts = [
      rotPt(-b.w, 0, 0),
      rotPt(b.w, 0, 0),
      rotPt(-b.w * 0.65, b.h * 0.48, b.lean * 0.35),
      rotPt(b.w * 0.65, b.h * 0.48, b.lean * 0.35),
      rotPt(0, b.h, b.lean)
    ];
    const cols = [rootCol, rootCol, midCol, midCol, tipCol];
    for (let i = 0; i < pts.length; i++) {
      positions.push(...pts[i]);
      colors.push(...cols[i]);
    }
    indices.push(
      vOffset + 0, vOffset + 1, vOffset + 2,
      vOffset + 1, vOffset + 3, vOffset + 2,
      vOffset + 2, vOffset + 3, vOffset + 4
    );
    vOffset += 5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createInkwellWorld(scene) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const envPropsGroup = new THREE.Group();
  worldGroup.add(envPropsGroup);

  const studioStageGroup = new THREE.Group();
  studioStageGroup.visible = false;
  worldGroup.add(studioStageGroup);

  const worldSpan = 30;
  const terrainPaint = createTerrainPaintSystem(worldSpan);

  // 1. Undulating painterly terrain clearing
  const terrainGeo = new THREE.PlaneGeometry(worldSpan, worldSpan, 84, 84);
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
    roughness: 0.95,
    metalness: 0.0
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  envPropsGroup.add(terrainMesh);

  // Studio dark slate disc (shown cleanly in Slate Studio preset!)
  const studioDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 4.8, 0.18, 64),
    new THREE.MeshStandardMaterial({ color: 0x26393d, roughness: 0.88, metalness: 0.04 })
  );
  studioDisc.position.y = -0.09;
  studioDisc.receiveShadow = true;
  studioStageGroup.add(studioDisc);

  // 2. Dense, Soft, Multi-Blade Wind-Swaying Painterly Meadow Grass (5,600 tufts = 16,800 slender curved blades!)
  const tuftCount = 5600;
  const tuftGeo = buildGrassTuftGeometry();

  const grassUniforms = {
    uTime: { value: 0 },
    uBlastOrigin: { value: new THREE.Vector3(0, -10, 0) },
    uBlastStrength: { value: 0 },
    uActor0: { value: new THREE.Vector3(-2.05, 0, 0.72) },
    uActor1: { value: new THREE.Vector3(2.05, 0, -0.72) }
  };

  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  grassMat.onBeforeCompile = shader => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.uniforms.uBlastOrigin = grassUniforms.uBlastOrigin;
    shader.uniforms.uBlastStrength = grassUniforms.uBlastStrength;
    shader.uniforms.uActor0 = grassUniforms.uActor0;
    shader.uniforms.uActor1 = grassUniforms.uActor1;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform vec3 uBlastOrigin;
         uniform float uBlastStrength;
         uniform vec3 uActor0;
         uniform vec3 uActor1;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instW = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = smoothstep(0.0, 0.44, position.y);
         bend = bend * bend;
         float gust = sin(uTime * 1.9 + instW.x * 0.55 + instW.z * 0.42) * 0.14
                    + sin(uTime * 3.4 + instW.x * 1.25 - instW.z * 0.95) * 0.045;
         transformed.x += gust * bend;
         transformed.z += gust * 0.5 * bend;

         // Smooth real-time grass parting underfoot around Emberfox & Sporecap!
         vec2 d0 = instW.xz - uActor0.xz;
         float l0 = length(d0);
         if (l0 < 1.35) {
           float p0 = (1.0 - l0 / 1.35);
           p0 = p0 * p0 * 0.48 * bend;
           vec2 dir0 = l0 > 0.01 ? d0 / l0 : vec2(1.0, 0.0);
           transformed.x += dir0.x * p0;
           transformed.z += dir0.y * p0;
           transformed.y -= p0 * 0.42;
         }
         vec2 d1 = instW.xz - uActor1.xz;
         float l1 = length(d1);
         if (l1 < 1.25) {
           float p1 = (1.0 - l1 / 1.25);
           p1 = p1 * p1 * 0.44 * bend;
           vec2 dir1 = l1 > 0.01 ? d1 / l1 : vec2(1.0, 0.0);
           transformed.x += dir1.x * p1;
           transformed.z += dir1.y * p1;
           transformed.y -= p1 * 0.4;
         }

         vec2 away = instW.xz - uBlastOrigin.xz;
         float dist = length(away);
         if (uBlastStrength > 0.001 && dist < 4.8) {
           float push = (1.0 - dist / 4.8) * uBlastStrength * 0.44 * bend;
           vec2 dir = dist > 0.01 ? away / dist : vec2(1.0, 0.0);
           transformed.x += dir.x * push;
           transformed.z += dir.y * push;
           transformed.y -= push * 0.3;
         }`
      );
  };

  const grassMesh = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
  grassMesh.receiveShadow = true;
  const rng = makeRng(202607);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let placed = 0;

  for (let attempt = 0; attempt < tuftCount * 3 && placed < tuftCount; attempt++) {
    const rad = Math.sqrt(rng()) * 11.8;
    const ang = rng() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (terrainPaint.isOnDirtPath(x, z)) continue;
    // Keep clean footing directly beneath both creatures & right in front of camera lens
    if (Math.hypot(x + 2.05, z - 0.72) < 0.92 || Math.hypot(x - 2.05, z + 0.72) < 0.92) continue;
    if (z > 6.2 && Math.abs(x) < 3.0) continue;

    const y = terrainHeight(x, z);
    dummy.position.set(x, y - 0.025, z);
    dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16);
    const scale = 0.68 + rng() * 0.74;
    dummy.scale.set(scale, scale * (0.85 + rng() * 0.35), scale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);

    // Subtle organic meadow color modulation (warm olive patches vs cool shaded patches)
    const wavePatch = 0.88 + 0.16 * Math.sin(x * 0.45 + z * 0.38);
    const jitter = 0.88 + rng() * 0.24;
    cTmp.setRGB(0.88 * wavePatch * jitter, 0.94 * wavePatch * jitter, 0.78 * wavePatch * jitter);
    grassMesh.setColorAt(placed, cTmp);
    placed++;
  }
  grassMesh.count = placed;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  envPropsGroup.add(grassMesh);

  // 3. Sculpted Ink Studio GLB Environment Props (zero primitive boxes/spheres!)
  const animatedTrees = [];
  const crystalLights = [];

  async function loadNormalizedGlb(url, targetHeight, enhanceEmissive = 1.3) {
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
    root.traverse(obj => {
      if (obj.isMesh || obj.isSkinnedMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.emissiveMap) {
            m.emissive = new THREE.Color(0xffffff);
            m.emissiveIntensity = Math.max(m.emissiveIntensity || 1, enhanceEmissive);
          }
        }
      }
    });
    wrapper.add(root);
    return wrapper;
  }

  function placeProp(template, x, z, rotY = 0, scale = 1, yOffset = -0.06) {
    const inst = template.clone(true);
    inst.position.set(x, terrainHeight(x, z) + yOffset, z);
    inst.rotation.y = rotY;
    inst.scale.setScalar(scale);
    envPropsGroup.add(inst);
    return inst;
  }

  async function loadProps() {
    const [archTpl, cliffTpl, treeTpl, chestTpl, crystalTpl] = await Promise.all([
      loadNormalizedGlb('./assets/archway.glb', 3.15, 1.0),
      loadNormalizedGlb('./assets/cliff-rock.glb', 2.35, 1.0),
      loadNormalizedGlb('./assets/tree.glb', 4.4, 1.0),
      loadNormalizedGlb('./assets/chest.glb', 0.85, 1.5),
      loadNormalizedGlb('./assets/crystals.glb', 1.38, 1.85)
    ]);

    // Iconic weathered Inkwell stone archway framing back-left!
    placeProp(archTpl, -3.55, -4.15, 0.34, 1.05, -0.08);

    // Sculpted slate cliff outcrops framing the clearing perimeter
    placeProp(cliffTpl, -6.9, -5.2, 0.45, 1.25, -0.22);
    placeProp(cliffTpl, 1.3, -6.5, -0.35, 1.38, -0.25);
    placeProp(cliffTpl, 5.8, -4.6, -1.15, 1.22, -0.22);
    placeProp(cliffTpl, -7.2, 0.8, 1.45, 0.72, -0.15);
    placeProp(cliffTpl, 6.4, 1.9, -1.9, 0.68, -0.15);
    placeProp(cliffTpl, 4.65, -2.55, 0.85, 0.46, -0.12);

    // Sculpted painterly storybook trees with gentle wind sway
    const treePlacements = [
      [-5.95, -2.15, 0.5, 1.05],
      [5.15, -3.4, -0.8, 1.12],
      [-0.75, -6.35, 2.1, 0.92],
      [7.4, -0.5, 1.1, 0.88]
    ];
    for (const [tx, tz, ry, sc] of treePlacements) {
      const t = placeProp(treeTpl, tx, tz, ry, sc, -0.12);
      animatedTrees.push({ obj: t, phase: tx * 0.6 + tz * 0.4, baseRotY: ry });
    }

    // Handcrafted banded treasure chest tucked beside mossy rock & path
    placeProp(chestTpl, 3.82, -2.05, -0.62, 1.05, -0.03);

    // Glowing sculpted amethyst crystal clusters + soft purple point light bounce!
    const crystalSpots = [
      [-1.95, -3.35, 0.4, 1.08],
      [3.95, 1.35, -0.9, 0.78],
      [-4.65, 2.05, 1.4, 0.72]
    ];
    for (const [cx, cz, ry, sc] of crystalSpots) {
      placeProp(crystalTpl, cx, cz, ry, sc, -0.05);
    }

    const cLight1 = new THREE.PointLight(0xb25aff, 3.0, 7.5, 1.6);
    cLight1.position.set(-1.95, terrainHeight(-1.95, -3.35) + 0.95, -3.2);
    envPropsGroup.add(cLight1);
    crystalLights.push({ light: cLight1, base: 3.0, phase: 0.4 });

    const cLight2 = new THREE.PointLight(0xa84dff, 2.1, 5.5, 1.7);
    cLight2.position.set(3.95, terrainHeight(3.95, 1.35) + 0.75, 1.35);
    envPropsGroup.add(cLight2);
    crystalLights.push({ light: cLight2, base: 2.1, phase: 2.3 });
  }

  // 4. Layered Golden-Hour Inkwell Sunset Sky Dome (with distant twilight mountain ridge silhouette like frame_0020!)
  const skyUniforms = {
    uZenith: { value: new THREE.Color('#273348') },
    uMid: { value: new THREE.Color('#6f5b6b') },
    uHorizon: { value: new THREE.Color('#e69c68') },
    uGround: { value: new THREE.Color('#212a2e') },
    uMountain: { value: new THREE.Color('#2e3345') },
    uShowMountains: { value: 1.0 }
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(68, 48, 24),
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
        }`,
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
            // Soft painterly sunset cloud wisps
            if (uShowMountains > 0.5) {
              float wisp = sin(ang * 5.0 + h * 18.0) * cos(ang * 3.0 - h * 12.0);
              float band = smoothstep(0.06, 0.16, h) * (1.0 - smoothstep(0.24, 0.42, h));
              sky = mix(sky, uHorizon * 1.08, max(0.0, wisp) * band * 0.28);
            }
          } else {
            sky = mix(uHorizon, uGround, clamp(-h * 3.5, 0.0, 1.0));
          }

          // Layered distant dusk mountain ridge silhouettes (exact nod to Inkwell frame_0020!)
          if (uShowMountains > 0.5) {
            float ridgeFar = 0.095 + 0.042 * sin(ang * 3.0 + 0.8) + 0.022 * sin(ang * 7.0 - 1.2) + 0.01 * cos(ang * 13.0);
            float ridgeNear = 0.055 + 0.028 * sin(ang * 4.0 + 2.4) + 0.015 * cos(ang * 9.0);
            float mFar = 1.0 - smoothstep(ridgeFar - 0.008, ridgeFar + 0.008, h);
            float mNear = 1.0 - smoothstep(ridgeNear - 0.006, ridgeNear + 0.006, h);
            sky = mix(sky, mix(uMountain, uHorizon, 0.25), mFar * 0.72);
            sky = mix(sky, uMountain * 0.78, mNear * 0.92);
          }

          gl_FragColor = vec4(sky, 1.0);
        }`
    })
  );
  scene.add(skyDome);

  // 5. Real-Time Lighting Rig (Warm Golden Key + Soft Hemisphere + Cool Rim)
  const hemiLight = new THREE.HemisphereLight(0x9fb8c9, 0x323b2c, 0.98);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffd8aa, 2.4);
  sunLight.position.set(-7.5, 10.8, 7.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 34;
  const sc = 10.5;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.032;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x8ec8d8, 1.05);
  rimLight.position.set(7.2, 5.2, -8.2);
  scene.add(rimLight);

  const MOODS = {
    inkwellDusk: {
      zenith: '#253147',
      mid: '#6a5667',
      horizon: '#e29864',
      ground: '#21292d',
      mountain: '#2f3548',
      showMountains: 1.0,
      fogColor: '#373c4a',
      fogDensity: 0.022,
      sunColor: '#ffd4a0',
      sunIntensity: 2.45,
      hemiSky: '#a4b8cf',
      hemiGround: '#323a29',
      hemiIntensity: 1.0,
      rimColor: '#92c9de',
      rimIntensity: 1.15,
      showEnv: true
    },
    slateStudio: {
      zenith: '#1e3034',
      mid: '#294045',
      horizon: '#355156',
      ground: '#1a292c',
      mountain: '#24383c',
      showMountains: 0.0,
      fogColor: '#293f43',
      fogDensity: 0.006,
      sunColor: '#fff1dc',
      sunIntensity: 2.75,
      hemiSky: '#b4d6da',
      hemiGround: '#29383a',
      hemiIntensity: 1.2,
      rimColor: '#a2dce2',
      rimIntensity: 1.5,
      showEnv: false
    },
    sunlitMeadow: {
      zenith: '#4c8ac7',
      mid: '#87bbe0',
      horizon: '#d8ecf2',
      ground: '#4a5c38',
      mountain: '#536c7a',
      showMountains: 1.0,
      fogColor: '#a8cbe0',
      fogDensity: 0.012,
      sunColor: '#fff4d6',
      sunIntensity: 2.85,
      hemiSky: '#cce7ff',
      hemiGround: '#4c5c34',
      hemiIntensity: 1.15,
      rimColor: '#fff0c8',
      rimIntensity: 0.85,
      showEnv: true
    }
  };

  function setMood(moodKey) {
    const m = MOODS[moodKey] || MOODS.inkwellDusk;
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

  setMood('inkwellDusk');

  function triggerGrassBlast(posVec3, strength = 1.0) {
    grassUniforms.uBlastOrigin.value.copy(posVec3);
    grassUniforms.uBlastStrength.value = strength;
  }

  function update(dt, elapsed) {
    grassUniforms.uTime.value = elapsed;
    if (grassUniforms.uBlastStrength.value > 0) {
      grassUniforms.uBlastStrength.value = Math.max(0, grassUniforms.uBlastStrength.value - dt * 1.85);
    }
    for (const tr of animatedTrees) {
      tr.obj.rotation.z = Math.sin(elapsed * 1.15 + tr.phase) * 0.018;
      tr.obj.rotation.x = Math.cos(elapsed * 0.95 + tr.phase) * 0.012;
    }
    for (const cl of crystalLights) {
      cl.light.intensity = cl.base + Math.sin(elapsed * 2.9 + cl.phase) * 0.45;
    }
  }

  // Simple solid obstacle circles so running Emberfox glides smoothly around cliffs/trees/chest
  const colliders = [
    { x: -5.95, z: -2.15, r: 1.05 },
    { x: 5.15, z: -3.4, r: 1.1 },
    { x: -0.75, z: -6.35, r: 1.0 },
    { x: 3.82, z: -2.05, r: 0.9 },
    { x: -1.95, z: -3.35, r: 0.78 },
    { x: 3.95, z: 1.35, r: 0.65 },
    { x: -4.65, z: 2.05, r: 0.65 },
    { x: -4.95, z: -4.6, r: 0.85 },
    { x: -2.15, z: -3.7, r: 0.85 },
    { x: -6.9, z: -5.2, r: 2.4 },
    { x: 1.3, z: -6.5, r: 2.5 },
    { x: 5.8, z: -4.6, r: 2.2 },
    { x: -7.2, z: 0.8, r: 1.5 },
    { x: 6.4, z: 1.9, r: 1.4 }
  ];

  function resolveWorldPosition(posVec, radius = 0.55) {
    // Keep smoothly inside scenic clearing
    const dist = Math.hypot(posVec.x, posVec.z);
    const maxR = 7.4;
    if (dist > maxR) {
      const s = maxR / dist;
      posVec.x *= s;
      posVec.z *= s;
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

  function setActorPositions(p0, p1) {
    if (p0) grassUniforms.uActor0.value.copy(p0);
    if (p1) grassUniforms.uActor1.value.copy(p1);
  }

  return {
    loadProps,
    setMood,
    update,
    stampScorch: terrainPaint.stampScorch,
    stampFrost: terrainPaint.stampFrost,
    clearScorches: terrainPaint.clearDecals,
    triggerGrassBlast,
    setActorPositions,
    resolveWorldPosition
  };
}
