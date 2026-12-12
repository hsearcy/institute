import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createSoftGlowTexture, createStarSparkTexture } from './painterlyTextures.js';

const loader = new GLTFLoader();

/**
 * Custom GLSL Painterly Fire Shader:
 * Organic turbulent upward-licking multi-tongue fire with rich crimson -> blazing orange -> golden-white core!
 */
function createFireShaderMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 1.0 }
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vec4 originW = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vSeed = originW.x * 4.73 + originW.z * 7.19;
        vec3 p = position;
        float sway = smoothstep(0.0, 1.0, uv.y);
        p.x += sin(uTime * 11.5 + uv.y * 5.2 + vSeed) * 0.14 * sway;
        p.z += cos(uTime * 9.2 + uv.y * 4.4 + vSeed * 1.7) * 0.08 * sway;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uAlpha;
      varying vec2 vUv;
      varying float vSeed;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.55;
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        float x = (uv.x - 0.5) * 2.0;
        float n1 = fbm(vec2(uv.x * 3.4 + vSeed, uv.y * 2.8 - uTime * 3.4));
        float n2 = fbm(vec2(uv.x * 6.8 - vSeed * 0.5, uv.y * 4.6 - uTime * 5.2));
        float turb = n1 * 0.65 + n2 * 0.35;

        float width = mix(1.08, 0.16, pow(uv.y, 0.72));
        float licks = sin(uv.x * 13.0 + vSeed + n1 * 4.2) * 0.18 * uv.y;
        float dist = abs(x) / max(0.08, width) - turb * 0.68 - licks;
        float shape = 1.0 - smoothstep(0.16, 0.46, dist + uv.y * 0.36);
        shape *= smoothstep(0.0, 0.08, uv.y) * (1.0 - smoothstep(0.86, 1.0, uv.y));

        if (shape < 0.02) discard;

        float coreDist = length(vec2(x * 1.45, (uv.y - 0.18) * 1.35));
        float heat = clamp(1.0 - coreDist * 0.95 + (n2 - 0.45) * 0.28, 0.0, 1.0);
        float pHeat = mix(heat, floor(heat * 6.0) / 6.0, 0.32);

        vec3 cDeep = vec3(0.42, 0.03, 0.01);
        vec3 cRed = vec3(0.86, 0.16, 0.02);
        vec3 cOrange = vec3(1.0, 0.44, 0.05);
        vec3 cGold = vec3(1.0, 0.80, 0.18);
        vec3 cWhite = vec3(1.0, 0.97, 0.78);

        vec3 col = mix(cDeep, cRed, smoothstep(0.05, 0.32, pHeat));
        col = mix(col, cOrange, smoothstep(0.30, 0.62, pHeat));
        col = mix(col, cGold, smoothstep(0.60, 0.84, pHeat));
        col = mix(col, cWhite, smoothstep(0.84, 0.99, pHeat));

        gl_FragColor = vec4(col, shape * uAlpha * 0.97);
      }`
  });
}

/**
 * Custom GLSL Tapered Painterly Motion-Smear Arc Shader (scrolling energy swipe!)
 */
function createSmearShaderMaterial(colorA, colorB) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uProgress;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        // vUv.x = along arc (0..1), vUv.y = across width (0..1)
        float head = uProgress * 1.35;
        float tail = head - 0.72;
        float along = smoothstep(tail, head - 0.08, vUv.x) * (1.0 - smoothstep(head - 0.05, head + 0.05, vUv.x));
        float streak = 0.65 + 0.35 * sin(vUv.y * 18.0 + vUv.x * 9.0);
        float edge = sin(vUv.y * 3.14159);
        float alpha = along * pow(edge, 0.75) * streak * (1.0 - uProgress * 0.65);
        if (alpha < 0.01) discard;
        vec3 col = mix(uColorA, uColorB, smoothstep(0.35, 0.95, vUv.y * along + 0.25));
        gl_FragColor = vec4(col, alpha * 0.95);
      }`
  });
}

/**
 * Builds an asymmetric jagged crystalline shard geometry (much richer than plain cones!)
 */
function buildCrystalShardGeometry() {
  const geo = new THREE.CylinderGeometry(0.02, 0.16, 1.0, 5, 2, false);
  geo.translate(0, 0.5, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // Bulge slightly at 35% height then taper sharply to a crystal point
    const profile = y < 0.35 ? 1.0 + (y / 0.35) * 0.25 : 1.25 * (1.0 - (y - 0.35) / 0.68);
    const twist = y * 0.35;
    const nx = (x * Math.cos(twist) - z * Math.sin(twist)) * Math.max(0.02, profile);
    const nz = (x * Math.sin(twist) + z * Math.cos(twist)) * Math.max(0.02, profile);
    p.setXYZ(i, nx, y, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom GLSL Fresnel Translucent Ice Crystal Shader
 */
function createFrostCrystalMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uAlpha: { value: 0.95 }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vHeight;
      void main() {
        vHeight = position.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uAlpha;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vHeight;
      void main() {
        float fresnel = pow(1.0 - abs(dot(vNormal, vView)), 2.2);
        float light = max(0.25, dot(vNormal, normalize(vec3(-0.5, 0.85, 0.6))));
        vec3 deepIce = vec3(0.12, 0.48, 0.72);
        vec3 brightIce = vec3(0.56, 0.92, 1.0);
        vec3 tipGlow = vec3(0.92, 0.99, 1.0);
        vec3 col = mix(deepIce, brightIce, light * 0.75 + vHeight * 0.35);
        col = mix(col, tipGlow, clamp(fresnel * 0.85 + pow(vHeight, 2.0) * 0.45, 0.0, 1.0));
        gl_FragColor = vec4(col, uAlpha);
      }`
  });
}

/**
 * Builds a curved ribbon strip mesh for our GLSL smear arc!
 */
function buildSmearRibbonGeometry(radius = 1.65, width = 0.52, arcRad = Math.PI * 0.92, segs = 28) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * arcRad;
    const taper = Math.sin(u * Math.PI);
    const rIn = radius - width * 0.5 * taper;
    const rOut = radius + width * 0.5 * taper;
    pos.push(Math.sin(a) * rIn, 0, Math.cos(a) * rIn);
    pos.push(Math.sin(a) * rOut, 0.08 * taper, Math.cos(a) * rOut);
    uv.push(u, 0, u, 1);
    if (i < segs) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

export function createCombatVfx(scene, world, calloutLayer, camera) {
  const glowTex = createSoftGlowTexture();
  const starTex = createStarSparkTexture();
  const shardGeo = buildCrystalShardGeometry();
  const sharedFireMat = createFireShaderMaterial();
  const sharedFrostMat = createFrostCrystalMaterial();
  const sharedSmearMat = createSmearShaderMaterial(0xff5a12, 0xfff098);
  const sharedFlamePlane = new THREE.PlaneGeometry(0.94, 1.24, 2, 5);
  sharedFlamePlane.translate(0, 0.58, 0);
  const sharedFireballGeo = new THREE.SphereGeometry(0.24, 14, 10);
  const sharedFireballCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff2a8 });
  const sharedFireballHaloMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xff6a14,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const sharedSmearGeo = buildSmearRibbonGeometry(1.6, 0.58, Math.PI * 0.95, 28);
  const sharedShockGeo = new THREE.PlaneGeometry(3.2, 3.2);

  const vfxGroup = new THREE.Group();
  scene.add(vfxGroup);

  function warmup(renderer) {
    const dummyGroup = new THREE.Group();
    const m1 = new THREE.Mesh(sharedFlamePlane, sharedFireMat);
    const m2 = new THREE.Mesh(shardGeo, sharedFrostMat);
    const m3 = new THREE.Mesh(sharedSmearGeo, sharedSmearMat);
    for (const m of [m1, m2, m3]) {
      m.position.set(0, -50, 0);
      m.scale.setScalar(0.001);
      m.frustumCulled = false;
      dummyGroup.add(m);
    }
    vfxGroup.add(dummyGroup);
    renderer.compile(scene, camera);
    vfxGroup.remove(dummyGroup);
  }

  // Preload sculpted Capture Orb GLB!
  let orbTemplate = null;
  loader
    .loadAsync('./assets/capture-orb.glb')
    .then(gltf => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const s = size.y > 0.001 ? 0.58 / size.y : 1;
      const wrap = new THREE.Group();
      root.scale.setScalar(s);
      root.position.set(-center.x * s, -center.y * s, -center.z * s);
      root.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m && m.emissiveMap) {
              m.emissive = new THREE.Color(0xffffff);
              m.emissiveIntensity = 1.9;
            }
          }
        }
      });
      wrap.add(root);
      orbTemplate = wrap;
    })
    .catch(err => console.warn('capture-orb.glb not ready yet:', err.message));

  // Dynamic spell light
  const spellLight = new THREE.PointLight(0xff8828, 0, 12, 1.45);
  spellLight.position.set(0, 1.2, 0);
  vfxGroup.add(spellLight);

  // Floating particles pool
  const particles = [];
  const pGeo = new THREE.PlaneGeometry(1, 1);

  function spawnParticles(origin, count, opts = {}) {
    const {
      color = 0xffaa44,
      speed = 2.8,
      upBias = 1.6,
      size = 0.22,
      life = 0.85,
      gravity = 3.5,
      spread = 1.0,
      star = false,
      additive = true
    } = opts;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: star ? starTex : glowTex,
        color,
        transparent: true,
        opacity: additive ? 0.95 : 0.45,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
      });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.position.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.32 + Math.random() * 0.85) * speed;
      const vel = new THREE.Vector3(
        Math.cos(a) * spd * spread,
        (0.35 + Math.random() * 0.85) * upBias,
        Math.sin(a) * spd * spread
      );
      const s = size * (0.65 + Math.random() * 0.75);
      mesh.scale.setScalar(s);
      vfxGroup.add(mesh);
      particles.push({ mesh, vel, life, maxLife: life, gravity, baseScale: s, additive });
    }
  }

  // Ambient fireflies drifting lazily over the Inkwell clearing
  const firefliesGroup = new THREE.Group();
  vfxGroup.add(firefliesGroup);
  const fireflies = [];
  for (let i = 0; i < 22; i++) {
    const col = i % 3 === 0 ? 0xc77dff : i % 3 === 1 ? 0xffe27a : 0x76ffe6;
    const mat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: col,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const m = new THREE.Mesh(pGeo, mat);
    const s = 0.12 + Math.random() * 0.1;
    m.scale.setScalar(s);
    firefliesGroup.add(m);
    fireflies.push({
      mesh: m,
      base: new THREE.Vector3((Math.random() - 0.5) * 11, 0.55 + Math.random() * 2.2, (Math.random() - 0.5) * 9),
      phase: Math.random() * Math.PI * 2,
      speed: 0.55 + Math.random() * 0.65
    });
  }

  const effects = [];

  // 1. Floating Inkwell-style combat callout popups
  function spawnCallout(worldPos, text, kind = 'crit') {
    if (!calloutLayer) return;
    const el = document.createElement('div');
    el.className = `callout callout-${kind}`;
    el.textContent = text;
    calloutLayer.appendChild(el);
    effects.push({
      age: 0,
      dur: 1.4,
      update(t) {
        const p = worldPos.clone();
        p.y += 1.55 + t * 0.9;
        p.project(camera);
        const x = (p.x * 0.5 + 0.5) * calloutLayer.clientWidth;
        const y = (-p.y * 0.5 + 0.5) * calloutLayer.clientHeight;
        const scale = t < 0.14 ? 0.55 + (t / 0.14) * 0.65 : t < 0.28 ? 1.2 - ((t - 0.14) / 0.14) * 0.2 : 1.0;
        el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale.toFixed(2)})`;
        el.style.opacity = t > 0.72 ? String(Math.max(0, 1 - (t - 0.72) / 0.28)) : '1';
      },
      done() {
        el.remove();
      }
    });
  }

  // 2. GLSL Painterly Motion-Smear Swipe Arc (uses pre-compiled sharedSmearMat!)
  function spawnSmearArc(origin, yaw, colorA = 0xff6218, colorB = 0xfff0a0, radius = 1.6) {
    sharedSmearMat.uniforms.uColorA.value.setHex(colorA);
    sharedSmearMat.uniforms.uColorB.value.setHex(colorB);
    sharedSmearMat.uniforms.uProgress.value = 0;
    const mesh = new THREE.Mesh(sharedSmearGeo, sharedSmearMat);
    mesh.position.copy(origin);
    mesh.position.y += 0.72;
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw;
    mesh.rotation.z = 0.28;
    const baseScale = radius / 1.6;
    vfxGroup.add(mesh);

    effects.push({
      age: 0,
      dur: 0.32,
      update(t) {
        sharedSmearMat.uniforms.uProgress.value = t;
        mesh.scale.setScalar(baseScale * (0.85 + t * 0.38));
      },
      done() {
        vfxGroup.remove(mesh);
      }
    });
  }

  // 3. Custom GLSL Painterly Fire Ring (ONE shared pre-compiled shader across all 11 crossed plumes!)
  function spawnFireRing(targetPos) {
    world.stampScorch(targetPos.x, targetPos.z, 1.85);
    world.triggerGrassBlast(targetPos, 1.35);

    const group = new THREE.Group();
    group.position.set(targetPos.x, 0.02, targetPos.z);
    vfxGroup.add(group);

    // Soft feathered fiery ground heat-glow disc
    const ringMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xff5a10,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const shockRing = new THREE.Mesh(sharedShockGeo, ringMat);
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.y = 0.035;
    group.add(shockRing);

    // 11 organic 3D crossed-quad GLSL flame clusters sharing ONE pre-compiled ShaderMaterial!
    const clusters = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const r = 0.62 + Math.random() * 0.72;
      const cg = new THREE.Group();
      cg.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      cg.rotation.y = a + Math.random();

      const p1 = new THREE.Mesh(sharedFlamePlane, sharedFireMat);
      const p2 = new THREE.Mesh(sharedFlamePlane, sharedFireMat);
      p2.rotation.y = Math.PI * 0.5;
      cg.add(p1, p2);

      const baseScale = 0.72 + Math.random() * 0.52;
      cg.scale.setScalar(0.01);
      group.add(cg);
      clusters.push({ cg, baseScale, delay: Math.random() * 0.08 });
    }

    // Rising embers + smoky dark soot puffs
    spawnParticles(targetPos.clone().add(new THREE.Vector3(0, 0.45, 0)), 24, {
      color: 0xff9a2e,
      speed: 3.4,
      upBias: 3.3,
      size: 0.2,
      life: 1.0,
      gravity: 1.8
    });
    spawnParticles(targetPos.clone().add(new THREE.Vector3(0, 0.35, 0)), 8, {
      color: 0x241816,
      speed: 1.5,
      upBias: 1.9,
      size: 0.7,
      life: 1.15,
      gravity: -0.6,
      additive: false
    });

    effects.push({
      age: 0,
      dur: 2.35,
      update(t, elapsed) {
        const env = t < 0.1 ? t / 0.1 : t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
        shockRing.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.55);
        ringMat.opacity = env * (0.62 + Math.sin(elapsed * 22) * 0.14);

        spellLight.color.setHex(0xff7218);
        spellLight.position.set(targetPos.x, 1.05, targetPos.z);
        spellLight.intensity = env * (7.2 + Math.sin(elapsed * 26) * 1.5);

        sharedFireMat.uniforms.uTime.value = elapsed;
        sharedFireMat.uniforms.uAlpha.value = env;
        for (const c of clusters) {
          const lt = Math.max(0, Math.min(1, (t - c.delay) / 0.12));
          const pop = lt < 1 ? 1 - Math.pow(1 - lt, 3) : 1;
          c.cg.scale.set(c.baseScale * pop, c.baseScale * pop * (0.75 + 0.25 * env), c.baseScale * pop);
        }
      },
      done() {
        spellLight.intensity = 0;
        vfxGroup.remove(group);
        ringMat.dispose();
      }
    });
  }

  // 3b. Blazing Fireball Projectile (streaks across the meadow casting moving firelight -> erupts into fire ring!)
  function spawnFireball(fromPos, targetPos, onImpact) {
    const start = fromPos.clone();
    const end = targetPos.clone();
    end.y += 0.45;
    const dist = start.distanceTo(end);
    const flightDur = THREE.MathUtils.clamp(0.18 + dist * 0.055, 0.24, 0.48);

    const ballGroup = new THREE.Group();
    ballGroup.position.copy(start);

    // Hot incandescent heart
    const core = new THREE.Mesh(sharedFireballGeo, sharedFireballCoreMat);
    ballGroup.add(core);

    // Crossed GLSL turbulent flame shell wrapped around the fireball (zero new shaders!)
    const f1 = new THREE.Mesh(sharedFlamePlane, sharedFireMat);
    f1.position.y = -0.34;
    f1.scale.set(0.75, 0.72, 0.75);
    const f2 = f1.clone();
    f2.rotation.y = Math.PI * 0.5;
    ballGroup.add(f1, f2);

    // Additive fiery glow halo billboard
    const halo = new THREE.Mesh(pGeo, sharedFireballHaloMat);
    halo.scale.setScalar(1.25);
    ballGroup.add(halo);

    vfxGroup.add(ballGroup);

    // Launch muzzle flash sparks
    spawnParticles(start, 10, {
      color: 0xffb23a,
      speed: 2.2,
      upBias: 1.2,
      size: 0.18,
      life: 0.35,
      gravity: 1.4
    });

    let lastTrail = 0;
    effects.push({
      age: 0,
      dur: flightDur,
      update(t, elapsed) {
        // Snappy slightly accelerating parabolic arc
        const u = Math.pow(t, 0.92);
        ballGroup.position.lerpVectors(start, end, u);
        ballGroup.position.y += Math.sin(u * Math.PI) * Math.min(1.15, 0.35 + dist * 0.14);

        // Spin flame shell and keep halo facing camera
        f1.rotation.y = elapsed * 14;
        f2.rotation.y = elapsed * 14 + Math.PI * 0.5;
        const pulse = 0.9 + Math.sin(elapsed * 36) * 0.15;
        core.scale.setScalar(pulse);
        halo.quaternion.copy(camera.quaternion);
        halo.scale.setScalar(1.15 * pulse);

        sharedFireMat.uniforms.uTime.value = elapsed;
        sharedFireMat.uniforms.uAlpha.value = 1.0;

        // Moving orange point light sweeps across grass blades underneath!
        spellLight.color.setHex(0xff7c1e);
        spellLight.position.copy(ballGroup.position).add(new THREE.Vector3(0, 0.25, 0));
        spellLight.intensity = 6.2;

        // Continuous trailing ember sparks & dark wisps
        if (elapsed - lastTrail > 0.018) {
          lastTrail = elapsed;
          spawnParticles(ballGroup.position, 2, {
            color: Math.random() > 0.35 ? 0xff9a28 : 0xffe472,
            speed: 1.05,
            upBias: 0.85,
            size: 0.19,
            life: 0.34,
            gravity: 0.6
          });
          if (Math.random() > 0.55) {
            spawnParticles(ballGroup.position, 1, {
              color: 0x261714,
              speed: 0.65,
              upBias: 0.9,
              size: 0.36,
              life: 0.42,
              gravity: -0.4,
              additive: false
            });
          }
        }
      },
      done() {
        vfxGroup.remove(ballGroup);
        spawnFireRing(targetPos);
        if (onImpact) onImpact();
      }
    });
  }

  // 4. Custom GLSL Crystalline Frost / Spore Burst (uses pre-compiled sharedFrostMat!)
  function spawnFrostBurst(fromPos, toPos, onImpact) {
    const group = new THREE.Group();
    vfxGroup.add(group);
    const shards = [];

    for (let step = 0; step < 3; step++) {
      const frac = 0.34 + step * 0.33;
      const base = new THREE.Vector3().lerpVectors(fromPos, toPos, frac);
      const count = step === 2 ? 9 : 4;
      for (let k = 0; k < count; k++) {
        const m = new THREE.Mesh(shardGeo, sharedFrostMat);
        const a = (k / count) * Math.PI * 2 + step * 0.7;
        const r = step === 2 ? 0.12 + Math.random() * 0.65 : Math.random() * 0.32;
        m.position.set(base.x + Math.cos(a) * r, -0.06, base.z + Math.sin(a) * r);
        m.rotation.set((Math.random() - 0.5) * 0.75, a, (Math.random() - 0.5) * 0.75);
        const sc = (step === 2 ? 0.85 : 0.55) + Math.random() * 0.65;
        m.scale.set(sc, 0.001, sc);
        group.add(m);
        shards.push({ mesh: m, delay: step * 0.12, scale: sc });
      }
    }

    let impacted = false;
    effects.push({
      age: 0,
      dur: 1.55,
      update(t) {
        if (t >= 0.26 && !impacted) {
          impacted = true;
          world.stampFrost(toPos.x, toPos.z, 1.55);
          world.triggerGrassBlast(toPos, 1.2);
          spawnParticles(toPos.clone().add(new THREE.Vector3(0, 0.65, 0)), 24, {
            color: 0x9ef6ff,
            speed: 3.8,
            upBias: 2.7,
            size: 0.22,
            life: 0.85,
            gravity: 3.6,
            star: true
          });
          spawnParticles(toPos.clone().add(new THREE.Vector3(0, 0.3, 0)), 8, {
            color: 0xbceeff,
            speed: 1.8,
            upBias: 1.1,
            size: 0.68,
            life: 0.95,
            gravity: -0.2,
            additive: false
          });
          if (onImpact) onImpact();
        }
        const fade = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
        sharedFrostMat.uniforms.uAlpha.value = fade * 0.94;
        spellLight.color.setHex(0x70e8ff);
        spellLight.position.set(toPos.x, 1.15, toPos.z);
        spellLight.intensity = (t < 0.28 ? t / 0.28 : fade) * 5.8;

        for (const s of shards) {
          const lt = Math.max(0, Math.min(1, (t - s.delay) / 0.13));
          const pop = lt < 1 ? 1 + Math.sin(lt * Math.PI) * 0.22 - Math.pow(1 - lt, 3) : 1;
          s.mesh.scale.set(s.scale * fade, Math.max(0.001, s.scale * pop * fade), s.scale * fade);
        }
      },
      done() {
        spellLight.intensity = 0;
        vfxGroup.remove(group);
      }
    });
  }

  // 5. Sculpted GLB Math Capture Orb + Swirling Energy Beam + Ground-Pivoted Wiggles!
  function spawnCaptureOrb(fromPos, targetPos, hooks = {}) {
    // Pivot sits at ground contact bottom when rocking on the meadow!
    const orbPivot = new THREE.Group();
    const orbMesh = orbTemplate
      ? orbTemplate.clone(true)
      : new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 20, 16),
          new THREE.MeshStandardMaterial({ color: 0xc95a2c, roughness: 0.4, metalness: 0.35 })
        );
    orbMesh.position.y = 0.29;
    orbPivot.add(orbMesh);
    vfxGroup.add(orbPivot);

    // Swirling golden-cyan capture absorption ring/beam
    const beamGeo = new THREE.CylinderGeometry(0.08, 0.72, 1.15, 20, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x76ffe8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(targetPos.x, 0.75, targetPos.z);
    vfxGroup.add(beamMesh);

    const start = fromPos.clone().add(new THREE.Vector3(0.15, 0.95, 0.1));
    const apexHit = targetPos.clone().add(new THREE.Vector3(0, 1.15, 0));
    const groundPoint = targetPos.clone().add(new THREE.Vector3(0, 0, 0.12));

    let didHit = false;
    let didLand = false;
    let didCatch = false;
    let lastTrail = 0;

    effects.push({
      age: 0,
      dur: 4.5,
      update(t, elapsed) {
        // Phase 1 (0..0.17): Arcing throw with sparkling star ribbon trail
        if (t < 0.17) {
          const u = t / 0.17;
          orbPivot.position.lerpVectors(start, apexHit, u);
          orbPivot.position.y += Math.sin(u * Math.PI) * 1.95;
          orbMesh.rotation.x = u * Math.PI * 5;
          orbMesh.rotation.y = u * Math.PI * 2;
          if (elapsed - lastTrail > 0.025) {
            lastTrail = elapsed;
            spawnParticles(orbPivot.position.clone().add(new THREE.Vector3(0, 0.29, 0)), 2, {
              color: 0x80ffe8,
              speed: 0.6,
              upBias: 0.4,
              size: 0.18,
              life: 0.35,
              gravity: 0.3,
              star: true
            });
          }
          return;
        }

        // Impact & swirling absorption beam!
        if (!didHit) {
          didHit = true;
          world.triggerGrassBlast(targetPos, 0.95);
          spawnParticles(apexHit, 32, {
            color: 0x8affea,
            speed: 3.4,
            upBias: 2.4,
            size: 0.24,
            life: 0.72,
            gravity: 1.4,
            star: true
          });
          if (hooks.onHit) hooks.onHit();
        }

        // Phase 2 (0.17..0.33): Hover absorbing Sporecap, then drop with bounce onto meadow
        if (t < 0.33) {
          const u = (t - 0.17) / 0.16;
          if (u < 0.45) {
            const bu = u / 0.45;
            orbPivot.position.copy(apexHit);
            orbPivot.position.y += Math.sin(bu * Math.PI) * 0.25;
            orbMesh.rotation.set(0, elapsed * 8, 0);
            beamMat.opacity = Math.sin(bu * Math.PI) * 0.72;
            beamMesh.rotation.y = elapsed * 10;
            beamMesh.scale.set(1 - bu * 0.45, 1, 1 - bu * 0.45);
          } else {
            beamMat.opacity = 0;
            const du = (u - 0.45) / 0.55;
            orbPivot.position.lerpVectors(apexHit, groundPoint, du * du);
            orbMesh.rotation.set(0, 0.55, 0);
          }
          spellLight.color.setHex(0x76ffe6);
          spellLight.position.copy(orbPivot.position).add(new THREE.Vector3(0, 0.5, 0));
          spellLight.intensity = (1 - u) * 7.2;
          return;
        }

        if (!didLand) {
          didLand = true;
          spawnParticles(groundPoint.clone().add(new THREE.Vector3(0, 0.1, 0)), 10, {
            color: 0xc9b48a,
            speed: 1.6,
            upBias: 0.9,
            size: 0.32,
            life: 0.45,
            gravity: 1.2,
            additive: false
          });
        }

        // Phase 3 (0.33..0.78): 3 snappy, weighty ground-pivoted wiggles!
        if (t < 0.78) {
          const u = (t - 0.33) / 0.45;
          const wiggleBeat = u * 3;
          const frac = wiggleBeat % 1;
          const active = frac < 0.46;
          const dir = Math.floor(wiggleBeat) % 2 === 0 ? 1 : -1;
          const rock = active ? Math.sin((frac / 0.46) * Math.PI * 2) * 0.55 * dir * (1 - frac * 0.5) : 0;
          const hop = active ? Math.sin((frac / 0.46) * Math.PI) * 0.14 : 0;
          const squish = active ? Math.sin((frac / 0.46) * Math.PI * 2) * 0.1 : 0;

          orbPivot.position.copy(groundPoint);
          orbPivot.position.y += hop;
          orbPivot.rotation.set(0, 0.55, rock);
          orbPivot.scale.set(1 + squish, 1 - squish, 1 + squish);

          spellLight.color.setHex(active ? 0xffd564 : 0x76ffe6);
          spellLight.position.copy(groundPoint).add(new THREE.Vector3(0, 0.45, 0));
          spellLight.intensity = active ? 3.2 : 0.9;
          return;
        }

        // Phase 4 (0.78..1.0): CAUGHT! Golden star burst + fade out
        if (!didCatch) {
          didCatch = true;
          orbPivot.rotation.set(0, 0.55, 0);
          orbPivot.scale.setScalar(1);
          spawnParticles(groundPoint.clone().add(new THREE.Vector3(0, 0.35, 0)), 38, {
            color: 0xffe06b,
            speed: 3.8,
            upBias: 4.0,
            size: 0.32,
            life: 1.05,
            gravity: 2.6,
            star: true
          });
          spawnCallout(targetPos, 'CAUGHT! +125 XP', 'catch');
          if (hooks.onCaught) hooks.onCaught();
        }
        const fade = Math.max(0, 1 - (t - 0.86) / 0.14);
        orbPivot.scale.setScalar(Math.max(0.001, fade));
        spellLight.intensity = fade * 3.0;
      },
      done() {
        spellLight.intensity = 0;
        vfxGroup.remove(orbPivot);
        vfxGroup.remove(beamMesh);
        beamGeo.dispose();
        beamMat.dispose();
        if (hooks.onRelease) hooks.onRelease();
      }
    });
  }

  function update(dt, elapsed) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        vfxGroup.remove(p.mesh);
        p.mesh.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const frac = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.baseScale * (p.additive ? 0.35 + frac * 0.85 : 0.7 + (1 - frac) * 0.9));
      p.mesh.material.opacity = frac * (p.additive ? 0.95 : 0.42);
      p.mesh.quaternion.copy(camera.quaternion);
    }

    for (const f of fireflies) {
      f.mesh.position.set(
        f.base.x + Math.sin(elapsed * f.speed + f.phase) * 0.65,
        f.base.y + Math.sin(elapsed * (f.speed * 1.4) + f.phase) * 0.35,
        f.base.z + Math.cos(elapsed * f.speed + f.phase) * 0.65
      );
      f.mesh.material.opacity = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 2.5 + f.phase));
      f.mesh.quaternion.copy(camera.quaternion);
    }

    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.dur);
      fx.update(t, elapsed);
      if (fx.age >= fx.dur) {
        if (fx.done) fx.done();
        effects.splice(i, 1);
      }
    }
  }

  return {
    warmup,
    spawnSmearArc,
    spawnFireball,
    spawnFireRing,
    spawnFrostBurst,
    spawnCaptureOrb,
    spawnCallout,
    spawnParticles,
    setFirefliesVisible: v => {
      firefliesGroup.visible = Boolean(v);
    },
    update
  };
}
