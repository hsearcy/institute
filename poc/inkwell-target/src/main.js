import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createInkwellWorld, terrainHeight, terrainSlope } from './inkwellWorld.js';
import { createCombatVfx } from './combatVfx.js';
import { loadCreatureRig } from './creatureRig.js';

const canvas = document.getElementById('stage');
const calloutLayer = document.getElementById('callouts');
const statusText = document.getElementById('status-text');
const loadingBanner = document.getElementById('loading-banner');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(-1.6, 4.3, 7.6);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.475;
controls.minDistance = 2.2;
controls.maxDistance = 17;
controls.target.set(-1.8, 0.85, 0.6);

const world = createInkwellWorld(scene);
const vfx = createCombatVfx(scene, world, calloutLayer, camera);

// Live actor states (Emberfox = player-controlled; Sporecap = autonomous wild creature!)
const foxState = {
  pos: new THREE.Vector3(-2.05, 0, 0.72),
  vel: new THREE.Vector3(),
  yaw: 1.15,
  turnRate: 0,
  jumpY: 0,
  jumpVel: 0,
  airborne: false,
  wasAirborne: false,
  sprintEmberTimer: 0
};

const sporeState = {
  pos: new THREE.Vector3(2.05, 0, -0.72),
  vel: new THREE.Vector3(),
  yaw: -1.9,
  turnRate: 0,
  goal: new THREE.Vector3(2.05, 0, -0.72),
  waitTimer: 1.8,
  retaliateTimer: -1,
  captured: false
};

let emberRig = null;
let sporeRig = null;
let busyCapture = false;
let autoShowcase = false;
let autoTimer = 0;
let autoStep = 0;
let turntable = false;
let camMode = 'explore'; // 'explore' | 'battle' | 'sporecap' | 'emberfox' | 'studioDuo'
let camLerp = null;
let shakeAmp = 0;
let activeMood = 'inkwellDusk';

// Smooth follow-camera tracking target for Explore mode
const followTarget = foxState.pos.clone();
followTarget.y += 0.85;
const camOffset = new THREE.Vector3(0.35, 3.8, 7.2);

// Keyboard state for smooth WASD + Shift Sprint + Space Jump
const keys = new Set();
let isDraggingOrbit = false;
controls.addEventListener('start', () => {
  isDraggingOrbit = true;
});
controls.addEventListener('end', () => {
  isDraggingOrbit = false;
  if (camMode === 'explore') {
    camOffset.copy(camera.position).sub(controls.target);
  }
});

const CAM_PRESETS = {
  battle: { pos: new THREE.Vector3(0.15, 3.35, 8.75), target: new THREE.Vector3(0, 0.92, 0) },
  sporecap: () => ({
    pos: sporeState.pos.clone().add(new THREE.Vector3(1.3, 1.18, 2.55)),
    target: sporeState.pos.clone().add(new THREE.Vector3(0, 0.85, 0))
  }),
  emberfox: () => ({
    pos: foxState.pos.clone().add(new THREE.Vector3(1.65, 1.22, 2.45)),
    target: foxState.pos.clone().add(new THREE.Vector3(0, 0.78, 0))
  }),
  studioDuo: { pos: new THREE.Vector3(0, 1.5, 6.2), target: new THREE.Vector3(0, 0.85, 0) }
};

function setCamMode(mode) {
  camMode = mode;
  document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === mode));
  if (mode === 'explore') {
    camLerp = null;
    camOffset.set(0.35, 3.85, 7.35);
    return;
  }
  const raw = CAM_PRESETS[mode];
  if (!raw) return;
  const p = typeof raw === 'function' ? raw() : raw;
  camLerp = {
    startPos: camera.position.clone(),
    endPos: p.pos.clone(),
    startTarget: controls.target.clone(),
    endTarget: p.target.clone(),
    age: 0,
    dur: 0.62
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Combat & Capture Actions — all work BOTH standing still AND on the move!
function triggerEmberCast() {
  if (!emberRig || !sporeRig) return;

  // Pick smart target: Sporecap if close & reasonably in front (or in battle mode), else 2.9u ahead in the meadow!
  const toSpore = new THREE.Vector3().subVectors(sporeState.pos, foxState.pos);
  const distToSpore = Math.hypot(toSpore.x, toSpore.z);
  const forward = new THREE.Vector3(Math.sin(foxState.yaw), 0, Math.cos(foxState.yaw));
  const facingSpore = distToSpore > 0.01 ? (toSpore.x * forward.x + toSpore.z * forward.z) / distToSpore : 1;
  const lockSpore = !sporeState.captured && (camMode !== 'explore' || (distToSpore < 6.2 && facingSpore > 0.2));

  // If standing still and targeting Sporecap, turn smoothly toward it
  if (lockSpore && foxState.vel.length() < 0.8) {
    foxState.yaw = Math.atan2(toSpore.x, toSpore.z);
  }

  emberRig.playAction('emberCast', {
    dur: foxState.vel.length() > 1.2 ? 0.72 : 1.18,
    triggerAt: foxState.vel.length() > 1.2 ? 0.28 : 0.38,
    onTrigger() {
      const castYaw = foxState.yaw;
      const fwdNow = new THREE.Vector3(Math.sin(castYaw), 0, Math.cos(castYaw));
      const launchPos = foxState.pos
        .clone()
        .addScaledVector(fwdNow, 0.72)
        .add(new THREE.Vector3(0, 0.88 + foxState.jumpY, 0));
      const impactPos = lockSpore
        ? sporeState.pos.clone()
        : foxState.pos.clone().addScaledVector(fwdNow, 3.6);
      world.resolveWorldPosition(impactPos, 0.2);

      vfx.spawnSmearArc(foxState.pos, castYaw, 0xff5a12, 0xfff098, 1.65);
      vfx.spawnFireball(launchPos, impactPos, () => {
        shakeAmp = 0.22;
        if (lockSpore || impactPos.distanceTo(sporeState.pos) < 2.05) {
          sporeRig.playAction('hit', { dur: 0.75 });
          vfx.spawnCallout(sporeState.pos, 'CRITICAL · -34', 'crit');
          if (camMode === 'explore' && !sporeState.captured) {
            sporeState.retaliateTimer = 1.25;
          }
        }
      });
    }
  });
}

function triggerFrostBurst() {
  if (!emberRig || !sporeRig || sporeState.captured) return;
  const toFox = new THREE.Vector3().subVectors(foxState.pos, sporeState.pos);
  sporeState.yaw = Math.atan2(toFox.x, toFox.z);
  sporeState.vel.set(0, 0, 0);

  sporeRig.playAction('sporeBurst', {
    dur: 1.12,
    triggerAt: 0.34,
    onTrigger() {
      const castFrom = sporeState.pos.clone();
      const targetSnap = foxState.pos.clone();
      vfx.spawnSmearArc(castFrom, sporeState.yaw, 0x2ec8ff, 0xe8ffff, 1.5);
      vfx.spawnFrostBurst(castFrom, targetSnap, () => {
        if (foxState.pos.distanceTo(targetSnap) < 2.15) {
          emberRig.playAction('hit', { dur: 0.78 });
          vfx.spawnCallout(foxState.pos, 'FROST BURST · -22', 'frost');
          shakeAmp = 0.18;
        }
      });
    }
  });
}

function triggerCaptureOrb() {
  if (!emberRig || !sporeRig || busyCapture) return;
  busyCapture = true;
  const toSpore = new THREE.Vector3().subVectors(sporeState.pos, foxState.pos);
  if (foxState.vel.length() < 0.8) {
    foxState.yaw = Math.atan2(toSpore.x, toSpore.z);
  }
  emberRig.playAction('orbThrow', {
    dur: 0.95,
    triggerAt: 0.34,
    onTrigger() {
      vfx.spawnCaptureOrb(foxState.pos, sporeState.pos, {
        onHit() {
          sporeState.captured = true;
          sporeRig.setCaptured(true);
          shakeAmp = 0.14;
        },
        onCaught() {
          shakeAmp = 0.1;
        },
        onRelease() {
          sporeState.captured = false;
          sporeRig.setCaptured(false);
          busyCapture = false;
        }
      });
    }
  });
}

// Wire UI buttons
document.querySelectorAll('[data-mood]').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('[data-mood]').forEach(b => b.classList.toggle('active', b === btn));
    activeMood = btn.dataset.mood;
    world.setMood(activeMood);
    vfx.setFirefliesVisible(activeMood !== 'slateStudio');
    if (activeMood === 'slateStudio') {
      // Stage both cleanly side-by-side in studio!
      foxState.pos.set(-2.05, 0, 0.45);
      foxState.vel.set(0, 0, 0);
      foxState.yaw = 1.25;
      sporeState.pos.set(2.05, 0, -0.45);
      sporeState.vel.set(0, 0, 0);
      sporeState.yaw = -1.7;
      setCamMode('studioDuo');
    } else {
      setCamMode('explore');
    }
  };
});

document.querySelectorAll('[data-cam]').forEach(btn => {
  btn.onclick = () => setCamMode(btn.dataset.cam);
});

document.getElementById('btn-ember').onclick = triggerEmberCast;
document.getElementById('btn-frost').onclick = triggerFrostBurst;
document.getElementById('btn-capture').onclick = triggerCaptureOrb;
document.getElementById('btn-clear').onclick = () => world.clearScorches();

const btnAuto = document.getElementById('btn-auto');
btnAuto.onclick = () => {
  autoShowcase = !autoShowcase;
  autoTimer = 0.35;
  btnAuto.classList.toggle('active', autoShowcase);
  btnAuto.textContent = autoShowcase ? '⏸ Auto Battle: ON' : '▶ Auto Battle';
  if (autoShowcase && camMode === 'explore') setCamMode('battle');
};

const btnTurn = document.getElementById('btn-turntable');
btnTurn.onclick = () => {
  turntable = !turntable;
  btnTurn.classList.toggle('active', turntable);
};

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    if (camMode !== 'explore' && activeMood !== 'slateStudio') setCamMode('explore');
  }
  if (e.key === '1') triggerEmberCast();
  else if (e.key === '2') triggerFrostBurst();
  else if (e.key === '3') triggerCaptureOrb();
  else if (e.code === 'Space') {
    e.preventDefault();
    if (!foxState.airborne && activeMood !== 'slateStudio') {
      foxState.airborne = true;
      foxState.jumpVel = 5.4;
      vfx.spawnParticles(foxState.pos.clone().add(new THREE.Vector3(0, 0.08, 0)), 7, {
        color: 0xc2ab82,
        speed: 1.5,
        upBias: 0.7,
        size: 0.24,
        life: 0.4,
        gravity: 1.2,
        additive: false
      });
    }
  }
});

window.addEventListener('keyup', e => {
  keys.delete(e.key.toLowerCase());
});

window.addEventListener('blur', () => keys.clear());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Load sculpted Inkwell world props + the two creatures!
async function initScene() {
  try {
    const [ember, spore] = await Promise.all([
      loadCreatureRig('./assets/emberfox.glb', {
        role: 'emberfox',
        position: foxState.pos,
        yaw: foxState.yaw,
        targetHeight: 1.55
      }),
      loadCreatureRig('./assets/sporecap.glb', {
        role: 'sporecap',
        position: sporeState.pos,
        yaw: sporeState.yaw,
        targetHeight: 1.65
      }),
      world.loadProps()
    ]);
    emberRig = ember;
    sporeRig = spore;
    scene.add(emberRig.anchor);
    scene.add(sporeRig.anchor);
    vfx.warmup(renderer);
    loadingBanner.style.display = 'none';
    statusText.textContent = `WASD: Run · Shift: Gallop · Space: Jump · 1: Ember Cast · 2: Frost Spore · 3: Capture Orb · Drag: Orbit`;
  } catch (err) {
    loadingBanner.textContent = 'Loading sculpted GLB assets… ' + err.message;
    console.error(err);
  }
}

initScene();

window.inkwellShowcase = {
  setMood: m => world.setMood(m),
  setCamMode,
  triggerEmberCast,
  triggerFrostBurst,
  triggerCaptureOrb
};

// Update player-controlled Emberfox locomotion (spring-damped trot -> sprint gallop + slope align + dust & embers!)
const camFwd = new THREE.Vector3();
const camRight = new THREE.Vector3();
const moveInput = new THREE.Vector3();

function updateEmberfoxLocomotion(dt) {
  const sprinting = keys.has('shift');
  const maxSpeed = sprinting ? 6.1 : 3.35;

  let inX = 0;
  let inZ = 0;
  if (keys.has('w') || keys.has('arrowup')) inZ += 1;
  if (keys.has('s') || keys.has('arrowdown')) inZ -= 1;
  if (keys.has('d') || keys.has('arrowright')) inX += 1;
  if (keys.has('a') || keys.has('arrowleft')) inX -= 1;

  if ((inX !== 0 || inZ !== 0) && activeMood !== 'slateStudio') {
    camera.getWorldDirection(camFwd);
    camFwd.y = 0;
    if (camFwd.lengthSq() < 0.001) camFwd.set(0, 0, -1);
    camFwd.normalize();
    camRight.set(-camFwd.z, 0, camFwd.x);

    moveInput.set(0, 0, 0).addScaledVector(camFwd, inZ).addScaledVector(camRight, inX).normalize();
    const desiredVel = moveInput.clone().multiplyScalar(maxSpeed);
    const accel = foxState.airborne ? 4.5 : 10.5;
    foxState.vel.lerp(desiredVel, 1 - Math.exp(-accel * dt));

    const targetYaw = Math.atan2(foxState.vel.x, foxState.vel.z);
    const diff = wrapAngle(targetYaw - foxState.yaw);
    const turnSpeed = 9.5;
    const stepYaw = diff * (1 - Math.exp(-turnSpeed * dt));
    foxState.turnRate = dt > 0.0001 ? stepYaw / dt : 0;
    foxState.yaw = wrapAngle(foxState.yaw + stepYaw);
  } else {
    const drag = foxState.airborne ? 2.2 : 9.0;
    foxState.vel.multiplyScalar(Math.exp(-drag * dt));
    if (foxState.vel.lengthSq() < 0.002) foxState.vel.set(0, 0, 0);
    foxState.turnRate *= Math.exp(-10 * dt);
  }

  // Integrate horizontal movement & resolve terrain/prop collisions
  foxState.pos.x += foxState.vel.x * dt;
  foxState.pos.z += foxState.vel.z * dt;
  if (activeMood !== 'slateStudio') {
    world.resolveWorldPosition(foxState.pos, 0.55);
  } else {
    foxState.pos.y = 0;
  }

  // Vertical jump physics
  foxState.wasAirborne = foxState.airborne;
  if (foxState.airborne) {
    foxState.jumpVel -= 15.5 * dt;
    foxState.jumpY += foxState.jumpVel * dt;
    if (foxState.jumpY <= 0) {
      foxState.jumpY = 0;
      foxState.jumpVel = 0;
      foxState.airborne = false;
      // Landing dust puff!
      vfx.spawnParticles(foxState.pos.clone().add(new THREE.Vector3(0, 0.08, 0)), 9, {
        color: 0xbba47d,
        speed: 1.8,
        upBias: 0.75,
        size: 0.26,
        life: 0.45,
        gravity: 1.4,
        additive: false
      });
    }
  }

  // Gentle slope alignment on rolling Inkwell hills
  let slopePitch = 0;
  let slopeRoll = 0;
  if (activeMood !== 'slateStudio') {
    const { hx, hz } = terrainSlope(foxState.pos.x, foxState.pos.z);
    const sinY = Math.sin(foxState.yaw);
    const cosY = Math.cos(foxState.yaw);
    const fwdSlope = hx * sinY + hz * cosY;
    const rightSlope = hx * cosY - hz * sinY;
    slopePitch = THREE.MathUtils.clamp(-Math.atan(fwdSlope) * 0.65, -0.25, 0.25);
    slopeRoll = THREE.MathUtils.clamp(Math.atan(rightSlope) * 0.55, -0.22, 0.22);
  }

  emberRig.anchor.position.set(foxState.pos.x, foxState.pos.y + foxState.jumpY, foxState.pos.z);
  emberRig.anchor.rotation.y = foxState.yaw;

  const speed = Math.hypot(foxState.vel.x, foxState.vel.z);
  if (typeof emberRig.setLocomotion === 'function') {
    emberRig.setLocomotion({
      speed,
      maxSpeed: 6.1,
      turnRate: foxState.turnRate,
      airborne: foxState.airborne,
      jumpVel: foxState.jumpVel,
      slopePitch,
      slopeRoll
    });
  }

  // Footstep dust puffs driven by actual rig footfall events!
  if (typeof emberRig.consumeStepEvent === 'function') {
    const stepEvt = emberRig.consumeStepEvent();
    if (stepEvt && !foxState.airborne && activeMood !== 'slateStudio') {
      vfx.spawnParticles(foxState.pos.clone().add(new THREE.Vector3(0, 0.06, 0)), 3, {
        color: 0xb9a27b,
        speed: 0.9 + stepEvt.intensity * 0.8,
        upBias: 0.55,
        size: 0.16 + stepEvt.intensity * 0.1,
        life: 0.36,
        gravity: 1.0,
        additive: false
      });
    }
  }

  // Trailing fiery tail embers while galloping!
  if (speed > 4.2 && !foxState.airborne) {
    foxState.sprintEmberTimer -= dt;
    if (foxState.sprintEmberTimer <= 0) {
      foxState.sprintEmberTimer = 0.07;
      const tailPos = foxState.pos
        .clone()
        .add(new THREE.Vector3(-Math.sin(foxState.yaw) * 0.85, 0.9 + foxState.jumpY, -Math.cos(foxState.yaw) * 0.85));
      vfx.spawnParticles(tailPos, 1, {
        color: 0xffa634,
        speed: 0.7,
        upBias: 1.1,
        size: 0.14,
        life: 0.42,
        gravity: -0.3
      });
    }
  }
}

// Autonomous curious wild Sporecap AI (waddles around meadow, turns to watch Emberfox, retaliates if singed!)
function updateSporecapAI(dt) {
  if (!sporeRig) return;

  if (activeMood === 'slateStudio' || camMode !== 'explore' || sporeState.captured) {
    sporeState.vel.multiplyScalar(Math.exp(-10 * dt));
    if (typeof sporeRig.setLocomotion === 'function') {
      sporeRig.setLocomotion({ speed: 0, maxSpeed: 1.8, turnRate: 0, airborne: false, jumpVel: 0 });
    }
    sporeRig.anchor.position.copy(sporeState.pos);
    sporeRig.anchor.rotation.y = sporeState.yaw;
    return;
  }

  // Retaliation Frost Spore after being hit!
  if (sporeState.retaliateTimer > 0) {
    sporeState.retaliateTimer -= dt;
    if (sporeState.retaliateTimer <= 0) {
      sporeState.retaliateTimer = -1;
      triggerFrostBurst();
    }
  }

  const toFox = new THREE.Vector3().subVectors(foxState.pos, sporeState.pos);
  const distFox = Math.hypot(toFox.x, toFox.z);

  if (distFox < 1.95) {
    // Hop/waddle politely back a step if Emberfox sprints right into its personal space!
    const away = toFox.clone().multiplyScalar(-1 / Math.max(0.01, distFox));
    sporeState.goal.copy(sporeState.pos).addScaledVector(away, 2.2);
    world.resolveWorldPosition(sporeState.goal, 0.65);
    sporeState.waitTimer = 0;
  } else if (distFox < 4.4) {
    // Pause and turn curiously to watch Emberfox!
    sporeState.vel.multiplyScalar(Math.exp(-8 * dt));
    const lookYaw = Math.atan2(toFox.x, toFox.z);
    const diff = wrapAngle(lookYaw - sporeState.yaw);
    const step = diff * (1 - Math.exp(-4.5 * dt));
    sporeState.turnRate = dt > 0.0001 ? step / dt : 0;
    sporeState.yaw = wrapAngle(sporeState.yaw + step);
  } else {
    // Gentle autonomous waddle between mossy spots
    const toGoal = new THREE.Vector3().subVectors(sporeState.goal, sporeState.pos);
    const distGoal = Math.hypot(toGoal.x, toGoal.z);
    if (distGoal < 0.45) {
      sporeState.vel.multiplyScalar(Math.exp(-8 * dt));
      sporeState.waitTimer -= dt;
      if (sporeState.waitTimer <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const r = 1.4 + Math.random() * 2.5;
        sporeState.goal.set(1.6 + Math.cos(ang) * r, 0, -0.5 + Math.sin(ang) * r);
        world.resolveWorldPosition(sporeState.goal, 0.65);
        sporeState.waitTimer = 2.0 + Math.random() * 2.2;
      }
    } else {
      const dir = toGoal.multiplyScalar(1 / distGoal);
      const targetVel = dir.multiplyScalar(1.35);
      sporeState.vel.lerp(targetVel, 1 - Math.exp(-5 * dt));
      const desiredYaw = Math.atan2(sporeState.vel.x, sporeState.vel.z);
      const diff = wrapAngle(desiredYaw - sporeState.yaw);
      const step = diff * (1 - Math.exp(-5.5 * dt));
      sporeState.turnRate = dt > 0.0001 ? step / dt : 0;
      sporeState.yaw = wrapAngle(sporeState.yaw + step);
    }
  }

  sporeState.pos.x += sporeState.vel.x * dt;
  sporeState.pos.z += sporeState.vel.z * dt;
  world.resolveWorldPosition(sporeState.pos, 0.55);

  sporeRig.anchor.position.copy(sporeState.pos);
  sporeRig.anchor.rotation.y = sporeState.yaw;

  const spSpeed = Math.hypot(sporeState.vel.x, sporeState.vel.z);
  if (typeof sporeRig.setLocomotion === 'function') {
    sporeRig.setLocomotion({
      speed: spSpeed,
      maxSpeed: 1.8,
      turnRate: sporeState.turnRate,
      airborne: false,
      jumpVel: 0
    });
  }
}

let lastNow = performance.now();
let elapsed = 0;
let fpsFrames = 0;
let fpsStamp = performance.now();
const fpsEl = document.getElementById('fps-badge');

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  elapsed += dt;

  if (emberRig) updateEmberfoxLocomotion(dt);
  if (sporeRig) updateSporecapAI(dt);

  // Feed live actor coordinates into the 16,800-blade grass shader for real-time grass parting!
  world.setActorPositions(foxState.pos, sporeState.pos);

  // Camera handling: smooth Inkwell 3/4 Follow Camera in Explore mode, or smooth preset lerp
  if (camMode === 'explore' && activeMood !== 'slateStudio') {
    // Subtle look-ahead bias in Emberfox's travel direction
    const desiredTarget = new THREE.Vector3(
      foxState.pos.x + foxState.vel.x * 0.22,
      foxState.pos.y + 0.85 + foxState.jumpY * 0.25,
      foxState.pos.z + foxState.vel.z * 0.22
    );
    const camSmooth = 1 - Math.exp(-6.5 * dt);
    followTarget.lerp(desiredTarget, camSmooth);
    if (!isDraggingOrbit) {
      controls.target.copy(followTarget);
      const desiredCamPos = followTarget.clone().add(camOffset);
      camera.position.lerp(desiredCamPos, 1 - Math.exp(-5.2 * dt));
    } else {
      controls.target.lerp(followTarget, camSmooth);
    }
  } else if (camLerp) {
    camLerp.age += dt;
    const u = Math.min(1, camLerp.age / camLerp.dur);
    const e = 1 - Math.pow(1 - u, 3);
    camera.position.lerpVectors(camLerp.startPos, camLerp.endPos, e);
    controls.target.lerpVectors(camLerp.startTarget, camLerp.endTarget, e);
    if (u >= 1) camLerp = null;
  }

  if (turntable && !camLerp && !isDraggingOrbit) {
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.35);
    camera.position.copy(controls.target).add(offset);
    if (camMode === 'explore') camOffset.copy(offset);
  }

  let shakeOffset = null;
  if (shakeAmp > 0.002) {
    shakeOffset = new THREE.Vector3(
      (Math.random() - 0.5) * shakeAmp,
      (Math.random() - 0.5) * shakeAmp * 0.7,
      0
    );
    camera.position.add(shakeOffset);
    shakeAmp *= Math.pow(0.015, dt);
  } else {
    shakeAmp = 0;
  }

  if (autoShowcase && emberRig && sporeRig) {
    autoTimer -= dt;
    if (autoTimer <= 0 && !busyCapture) {
      if (autoStep % 3 === 0) {
        triggerEmberCast();
        autoTimer = 2.6;
      } else if (autoStep % 3 === 1) {
        triggerFrostBurst();
        autoTimer = 2.5;
      } else {
        triggerCaptureOrb();
        autoTimer = 5.1;
      }
      autoStep++;
    }
  }

  world.update(dt, elapsed);
  if (emberRig) emberRig.update(dt, elapsed);
  if (sporeRig) sporeRig.update(dt, elapsed);
  vfx.update(dt, elapsed);

  controls.update();
  renderer.render(scene, camera);

  if (shakeOffset) camera.position.sub(shakeOffset);

  fpsFrames++;
  if (now - fpsStamp > 600) {
    fpsEl.textContent = `${Math.round((fpsFrames * 1000) / (now - fpsStamp))} FPS`;
    fpsFrames = 0;
    fpsStamp = now;
  }
}

requestAnimationFrame(animate);
