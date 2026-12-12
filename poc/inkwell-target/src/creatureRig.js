import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const qTmp = new THREE.Quaternion();
const eTmp = new THREE.Euler();

/**
 * Loads a procedurally sculpted & PBR-baked Ink Studio GLB creature and wraps its real skeleton
 * with snappy, weighty, anticipation -> impact -> follow-through Inkwell-style animation!
 */
export async function loadCreatureRig(url, opts = {}) {
  const {
    role = 'emberfox',
    position = new THREE.Vector3(),
    yaw = 0,
    targetHeight = 1.6
  } = opts;

  const anchor = new THREE.Group();
  anchor.position.copy(position);
  anchor.rotation.y = yaw;

  const motionRoot = new THREE.Group();
  anchor.add(motionRoot);

  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;
  motionRoot.add(model);

  // Measure bounds & normalize height + ground feet cleanly at y = 0
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.01 ? targetHeight / size.y : 1;
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  // Collect real GLB skeleton bones + enhance materials for soft painterly PBR & glowing eyes
  const bones = new Map();
  const materials = new Set();
  let triangles = 0;

  model.traverse(obj => {
    if (obj.isMesh || obj.isSkinnedMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;
      const geo = obj.geometry;
      if (geo) {
        triangles += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        // Boost emissive eyes & flame tips gently so they glow warmly under shadows
        if (m.emissiveMap) {
          m.emissive = new THREE.Color(0xffffff);
          materials.add(m);
        }
        m.needsUpdate = true;
      }
    }
    if (obj.isBone) {
      bones.set(obj.name, {
        bone: obj,
        pos: obj.position.clone(),
        quat: obj.quaternion.clone()
      });
    }
  });

  // Subtle warm eye-glow point light attached to each creature (echoes New Sporecap's glowing eye bounce!)
  const eyeLight = new THREE.PointLight(role === 'emberfox' ? 0xffa638 : 0xffdf72, 1.15, 3.2, 2);
  eyeLight.position.set(0, targetHeight * 0.56, 0.52);
  motionRoot.add(eyeLight);

  const fox = role === 'emberfox';
  const body = bones.get('body');
  const { sin, cos, PI, exp } = Math;
  const { smoothstep, lerp, clamp, damp } = THREE.MathUtils;
  const sides = [1, -1];
  const hip = new THREE.Vector3();
  const upInLeg = new THREE.Vector3();
  const inverseBody = new THREE.Quaternion();

  // Both GLBs turn the bind frame -90° about Y. Sculpt XYZ maps to bone -Z,Y,X.
  function turn(name, pitch, yaw = 0, roll = 0) {
    const { bone, quat } = bones.get(name);
    if (name === 'body') {
      qTmp.setFromEuler(eTmp.set(pitch, yaw, roll, 'YXZ'));
      bone.quaternion.copy(qTmp).multiply(quat);
      inverseBody.copy(bone.quaternion).invert();
    } else {
      bone.quaternion.setFromEuler(eTmp.set(roll, yaw, -pitch, 'YZX'));
    }
  }

  // Cache the sculpted pads and toes relative to their hips in model axes.
  const skin = model.getObjectByProperty('isSkinnedMesh', true);
  const { position: vertices, skinIndex } = skin.geometry.attributes;
  for (let i = 0; i < vertices.count; i++) {
    if (vertices.getY(i) > 0.16) continue;
    const name = skin.skeleton.bones[skinIndex.getX(i)].name;
    if (!name.startsWith('leg')) continue;
    const ref = bones.get(name);
    ref.pivot ??= ref.pos.clone().applyQuaternion(body.quat).add(body.pos);
    ref.pads ??= [];
    ref.pads.push(new THREE.Vector3().fromBufferAttribute(vertices, i).sub(ref.pivot));
  }

  // Each leg has one joint. Solve shin length from the lowest rotated toe.
  function leg(name, pitch, roll, free, idle, lift = 0) {
    const { bone, pos, pads, pivot } = bones.get(name);
    hip.copy(pos).applyQuaternion(body.bone.quaternion).add(body.bone.position);
    // Counter the breathing motion at the hip so the pad stays over its mark.
    hip.x = lerp(hip.x, pivot.x, idle);
    hip.z = lerp(hip.z, pivot.z + hip.y * sin(pitch), idle);
    bone.position.copy(hip).sub(body.bone.position).applyQuaternion(inverseBody);
    qTmp.setFromEuler(eTmp.set(pitch, 0, roll, 'YXZ'));
    bone.quaternion.copy(inverseBody).multiply(qTmp).multiply(body.quat);
    upInLeg.set(0, 1, 0).applyQuaternion(qTmp.invert());
    const height = hip.y - lift + motionRoot.position.y / (scale * motionRoot.scale.y);
    let reach = 1.18;
    for (const pad of pads) {
      const limit = (height + upInLeg.x * pad.x + upInLeg.z * pad.z) / (-upInLeg.y * pad.y);
      reach = Math.min(reach, limit);
    }
    bone.scale.y = Math.max(0.48, lerp(reach, Math.min(1, reach), free));
    return lift <= 0.001 && bone.scale.y >= reach - 0.002 && reach < 1.18;
  }

  let movement = {};
  let speedNorm = 0, turnSmooth = 0, bankRoll = 0, gaitPhase = 0, gallop = 0, moving = 0;
  let groundPitch = 0, groundRoll = 0, air = 0, rise = 0, wasAirborne = false;
  let landingAge = 1, capRoll = 0, capVelocity = 0, capYaw = 0;
  const steps = [];

  function setLocomotion(state) {
    movement = state;
  }

  function consumeStepEvent() {
    return steps.shift() ?? null;
  }

  function stepLeg(name, side, phase, swing, lift, angle, roll, free, idle, jumpAngle = 0, extraLift = 0) {
    const swingArc = Math.max(0, -sin(phase));
    const stance = (1 - moving) * (1 - air);
    const run = moving * (1 - air);
    const planted = leg(name, angle * stance - cos(phase) * swing * run + jumpAngle * air,
      roll * stance, free * stance + swingArc * run + air, idle,
      extraLift + lift * swingArc ** 2 * run);
    const ref = bones.get(name);
    if (planted && ref.planted === false && run > 0.1 && !movement.airborne &&
        movement.speed > 0 && !captureTarget && capturedState < 0.01) {
      steps.push({ side, intensity: speedNorm });
    }
    ref.planted = planted;
  }

  const defaults = {
    emberCast: [1.25, 0.4],
    orbThrow: [0.95, 0.34],
    sporeBurst: [1.1, 0.34],
    hit: [fox ? 0.78 : 0.75, 0.36]
  };
  let action = null;
  let capturedState = 0;
  let captureTarget = 0;
  let flashTimer = 0;
  let watchTime = 0;
  const previous = [motionRoot, ...Array.from(bones.values(), ref => ref.bone)].map(node => ({
    node, position: new THREE.Vector3(), rotation: new THREE.Quaternion(), scale: new THREE.Vector3()
  }));

  function playAction(type, { dur, triggerAt, onTrigger } = {}) {
    // shortcut: recognize the capture button's timing until main.js calls orbThrow.
    if (type === 'emberCast' && dur === 0.85 && triggerAt === 0.3) type = 'orbThrow';
    const [duration, trigger] = defaults[type] ?? [1.05, 0.36];
    for (const pose of previous) {
      pose.position.copy(pose.node.position);
      pose.rotation.copy(pose.node.quaternion);
      pose.scale.copy(pose.node.scale);
    }
    // Capture spin and shrink are applied after pose blending.
    previous[0].position.y -= capturedState * 0.85;
    previous[0].rotation.identity();
    previous[0].scale.divideScalar(Math.max(0.001, 1 - capturedState));
    action = { type, age: 0, dur: dur || duration, triggerAt: triggerAt ?? trigger, onTrigger };
    watchTime = 0;
    if (type === 'hit') flashTimer = 0.22;
  }

  function setCaptured(isCaptured) {
    captureTarget = isCaptured ? 1 : 0;
  }

  function pulse(t, start, peak, end) {
    return smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));
  }

  function spring(t, start, frequency, decay) {
    const u = Math.max(0, t - start);
    return sin(frequency * u) * exp(-decay * u) * (1 - smoothstep(t, 0.88, 1));
  }

  function update(dt, elapsed) {
    const current = action;
    if (current) current.age += dt;
    const type = current?.type;
    const t = current ? Math.min(1, current.age / current.dur) : 0;
    steps.length = 0;
    const { speed: pace = 0, maxSpeed = fox ? 6 : 1.8, turnRate = 0,
      airborne = false, jumpVel = 0, slopePitch = 0, slopeRoll = 0 } = movement;
    speedNorm = damp(speedNorm, maxSpeed > 0 ? clamp(pace / maxSpeed, 0, 1) : 0, 10, dt);
    turnSmooth = damp(turnSmooth, clamp(turnRate, -5, 5), 13, dt);
    bankRoll = damp(bankRoll, clamp(-turnSmooth * 0.14 * speedNorm, -0.32, 0.32), 11, dt);
    groundPitch = damp(groundPitch, slopePitch, 12, dt);
    groundRoll = damp(groundRoll, slopeRoll, 12, dt);
    gaitPhase += dt * (4.2 + speedNorm * 8.5);
    gallop = damp(gallop, smoothstep(speedNorm, 0.55, 1), 9, dt);
    air = damp(air, airborne ? 1 : 0, 18, dt);
    rise = damp(rise, smoothstep(jumpVel, -2, 2), 16, dt);
    landingAge = wasAirborne && !airborne ? 0 : landingAge + dt;
    wasAirborne = airborne;
    const landBounce = spring(landingAge, 0, 28, 11);
    moving = damp(moving, smoothstep(speedNorm, 0, fox ? 0.23 : 0.2), 20, dt);
    const running = moving * (1 - air);
    const locomotion = running + air;
    const idle = (current ? smoothstep(t, 0.78, 1) : 1) * (1 - locomotion);
    const phase = elapsed * 2.45 + (fox ? 0 : 1.7);
    const breath = sin(phase) * idle;
    const follow = sin(phase - 0.55) * idle;
    watchTime = Math.max(0, watchTime - dt);
    let watch = smoothstep(watchTime, 0, 0.45);
    let x = 0, y = 0, z = 0;
    let pitch = 0.025 * breath, yaw = 0, roll = fox ? 0 : 0.065 * breath;
    let width = 1, height = 1, depth = 1;
    let nod = 0.045 * follow, scan = sin(elapsed * 1.2) * 0.09 * idle, tilt = 0;
    let ears = 0, tail = 0, wag = 0;
    let front = 0, back = 0, spread = 0, stride = 0;
    let foreFree = 0, hindFree = 0, pawLift = 0;
    let arms = 0, open = 0;

    if (type === 'emberCast') {
      // Keep the whip on the caller's fire cue, including the shorter showcase cast.
      const cue = clamp(current.triggerAt, 0.34, 0.48);
      const wind = cue - 0.08;
      const coil = pulse(t, 0, wind, cue);
      const leap = pulse(t, wind, cue + 0.02, 0.54);
      const whip = pulse(t, wind, cue, 0.58);
      const slam = pulse(t, 0.48, 0.55, 0.64);
      const hop = pulse(t, 0.57, 0.67, 0.76);
      const step = pulse(t, 0.76, 0.83, 0.91);
      const land = pulse(t, 0.72, 0.76, 0.81) + pulse(t, 0.88, 0.92, 1);
      const sway = spring(t, 0.54, 32, 6);
      z = -0.26 * coil + 0.75 * smoothstep(t, wind, 0.51)
        - 0.49 * smoothstep(t, 0.58, 0.76) - 0.26 * smoothstep(t, 0.77, 0.92);
      y = -0.14 * coil + 0.48 * leap + 0.21 * hop + 0.1 * step;
      pitch += 0.26 * coil - 0.21 * leap + 0.18 * slam - 0.14 * hop + 0.08 * land;
      yaw = -0.22 * coil + 0.48 * whip - 0.11 * sway;
      width += 0.15 * slam + 0.07 * land - 0.07 * leap;
      height += 0.09 * leap - 0.16 * slam - 0.08 * land;
      depth += 0.14 * leap + 0.06 * slam;
      nod += -0.19 * coil + 0.17 * leap + 0.1 * slam - 0.09 * sway;
      scan -= yaw * 0.9;
      ears = -0.92 * coil - 0.52 * leap + 0.19 * sway;
      tail = -0.56 * coil + 0.21 * leap - 0.22 * sway;
      wag = -0.67 * coil + 0.96 * pulse(t, wind + 0.04, cue + 0.025, 0.56) - 0.6 * sway;
      front = -0.68 * coil - 1.03 * leap + 0.19 * slam + 0.58 * hop + 0.34 * step;
      pawLift = 0.065 * pulse(t, 0, wind * 0.55, wind);
      back = 0.31 * coil + 0.94 * leap - 0.57 * hop - 0.38 * step;
      spread = 0.34 * coil + 0.17 * slam;
      stride = 0.19 * hop - 0.15 * step;
      foreFree = pulse(t, wind, cue, 0.52) + pulse(t, 0.56, 0.68, 0.785) + step;
      hindFree = pulse(t, wind + 0.025, cue + 0.03, 0.58) + hop + pulse(t, 0.77, 0.82, 0.89);
    } else if (type === 'orbThrow') {
      const cue = clamp(current.triggerAt, 0.22, 0.48);
      const dip = pulse(t, 0, cue * 0.36, cue * 0.72);
      const rear = pulse(t, cue * 0.36, cue, 0.58);
      const bat = pulse(t, cue - 0.12, cue, cue + 0.16);
      const land = pulse(t, 0.5, 0.59, 0.72);
      watch = smoothstep(t, 0.59, 0.76);
      y = 0.14 * rear - 0.045 * dip;
      z = -0.12 * rear;
      pitch += 0.1 * dip - 0.38 * rear + 0.13 * land;
      height += 0.04 * rear - 0.11 * land;
      width += 0.09 * land;
      front = -0.38 * rear - 0.85 * bat;
      back = -0.26 * rear;
      stride = 0.18 * bat;
      foreFree = rear;
      nod += 0.14 * dip - 0.24 * bat + 0.18 * land;
      ears = -0.36 * rear + 0.17 * spring(t, 0.56, 30, 7);
      tail = -0.27 * rear + 0.16 * land;
      wag = 0.36 * rear - 0.22 * land;
    } else if (type === 'sporeBurst') {
      const charge = Math.min(1, t / 0.34) ** 2 * (1 - smoothstep(t, 0.34, 0.405));
      const pop = sin(PI * clamp((t - 0.34) / 0.28, 0, 1));
      const wobble = spring(t, 0.62, 2.5 * PI / 0.38, 3.5 / 0.38);
      width = depth = 1 + 0.24 * charge - 0.16 * pop + 0.16 * wobble;
      height += -0.28 * charge + 0.26 * pop - 0.18 * wobble;
      y = -0.05 * charge + 0.62 * pop;
      z = 0.36 * pop;
      nod += 0.15 * charge - 0.28 * pop + 0.32 * wobble;
      tilt = sin(t * 55) * 0.07 * charge + 0.21 * wobble;
      arms = -0.4 * charge - 0.95 * pop + 0.25 * wobble;
      open = 0.36 * charge + 0.86 * pop + 0.31 * wobble;
      back = -0.22 * charge + 0.38 * pop;
      stride = 0.32 * pop;
      hindFree = pop;
    } else if (type === 'hit') {
      const stop = fox ? 0.11 : Math.min(0.3, 0.065 / current.dur);
      const stun = 1 - smoothstep(t, stop, stop + 0.08);
      const arc = pulse(t, stop, 0.32, 0.52);
      const slam = pulse(t, 0.45, 0.54, 0.68);
      const step = pulse(t, 0.57, 0.69, 0.8) + 0.65 * pulse(t, 0.79, 0.86, 0.94);
      const wobble = spring(t, 0.49, 31, 7);
      x = 0.047 * sin(current.age * 157) * stun;
      z = -(fox ? 0.52 : 0.48) * (smoothstep(t, stop, 0.46)
        - 0.62 * smoothstep(t, 0.56, 0.8) - 0.38 * smoothstep(t, 0.79, 0.95));
      y = (fox ? 0.28 : 0.23) * arc + 0.085 * step;
      pitch += -0.32 * arc + 0.19 * slam + 0.06 * step;
      roll += 0.09 * arc - 0.05 * wobble;
      width = depth = 1 + 0.1 * stun + 0.16 * slam;
      height -= 0.11 * stun + 0.19 * slam;
      nod += (fox ? -0.17 : -0.48) * arc + (fox ? 0.28 : 0.59) * wobble;
      tilt = -0.16 * arc + 0.24 * wobble;
      scan += fox ? 0.42 * spring(t, 0.55, 52, 5) : 0;
      ears = -0.98 * stun - 0.67 * arc - 0.4 * slam + 0.24 * wobble;
      tail = 0.26 * arc - 0.25 * wobble;
      wag = -0.52 * arc + 0.47 * wobble;
      arms = -0.83 * arc + 0.35 * wobble;
      open = 0.18 * stun + 1.03 * arc + 0.32 * slam;
      front = -0.94 * arc + 0.18 * slam;
      back = (fox ? 0.49 : -0.52) * arc - 0.16 * slam;
      stride = 0.32 * arc * sin(t * 27) + 0.42 * step * sin(t * 30);
      foreFree = arc + step;
      hindFree = pulse(t, stop, 0.3, 0.475) + step;
    }

    // Keep the action's upper-body accent while world motion carries the stride.
    if (type === 'emberCast' || type === 'orbThrow') {
      z *= 1 - locomotion;
      y *= 1 - 0.94 * locomotion;
      pitch *= 1 - 0.7 * locomotion;
      yaw *= 1 - 0.55 * locomotion;
      width = lerp(width, 1, 0.7 * locomotion);
      height = lerp(height, 1, 0.7 * locomotion);
      depth = lerp(depth, 1, 0.85 * locomotion);
    }
    const beat = sin(gaitPhase);
    const bounce = cos(2 * gaitPhase);
    pitch += groundPitch;
    roll += groundRoll + bankRoll * (fox ? 1 : 0.28);
    height -= 0.17 * landBounce;
    width += 0.09 * landBounce;
    depth += 0.09 * landBounce;
    if (fox) {
      const rock = running * lerp(0.035 * beat, 0.18 * cos(gaitPhase), gallop);
      const twist = 0.085 * beat * running * (1 - gallop);
      y += running * lerp(0.028 * bounce, 0.065 + 0.095 * bounce, gallop);
      pitch += rock + air * lerp(0.19, -0.29, rise);
      yaw += twist;
      nod -= 0.72 * rock + 0.1 * landBounce;
      scan += 0.105 * turnSmooth - twist;
      tilt -= 0.5 * bankRoll;
      ears += running * (0.13 * sin(2 * gaitPhase - 1.1) - 0.52 * gallop)
        + air * lerp(0.22, -0.45, rise) - 0.25 * landBounce;
      tail += running * (0.2 * sin(gaitPhase - 0.85) - 0.32 * gallop) - 0.16 * air;
      wag += 0.24 * running * sin(gaitPhase - 1.4) - 0.95 * bankRoll;
    } else {
      const rock = 0.17 * beat * running;
      x -= 0.055 * beat * running;
      y += 0.035 * bounce * running;
      roll += rock;
      open += 0.38 * running;
      // Exact critically damped response keeps the cap trailing the shoulders.
      const lag = capRoll - rock;
      const impulse = (capVelocity + 16 * lag) * dt;
      capRoll = rock + (lag + impulse) * exp(-16 * dt);
      capVelocity = (capVelocity - 16 * impulse) * exp(-16 * dt);
      tilt += capRoll - rock;
      capYaw = damp(capYaw, -0.09 * turnSmooth, 7, dt);
      scan += capYaw;
    }

    motionRoot.position.set(x, y, z);
    motionRoot.scale.set(width, height, depth);
    motionRoot.rotation.set(0, 0, 0);
    body.bone.position.copy(body.pos);
    body.bone.position.y += 0.016 * breath;
    turn('body', pitch + 0.085 * watch, yaw, roll);
    if (fox) {
      turn('head', nod - 0.04 * idle - 0.11 * watch, scan, tilt + 0.17 * watch);
      turn('tail', tail + idle * 0.14 * sin(phase * 1.4),
        wag + idle * 0.36 * sin(phase * 1.4 - 0.8), idle * 0.13 * sin(phase * 2.8));
    } else {
      turn('cap', nod, scan, tilt - 0.09 * follow);
    }

    for (const side of sides) {
      const suffix = side > 0 ? 'L' : 'R';
      if (fox) {
        const time = (elapsed + 0.045 * side) % 4.3;
        const flick = pulse(time, 1, 1.065, 1.16) + 0.7 * pulse(time, 1.19, 1.245, 1.36);
        turn('ear' + suffix, ears + 0.13 * watch - idle * 0.36 * flick, 0,
          side * (0.13 * watch - idle * 0.22 * flick + 0.045 * follow));
        // Shift the right pair continuously from diagonal timing to a short lead.
        const fore = gaitPhase + (side > 0 ? 0 : lerp(PI, 0.4, gallop));
        const hind = gaitPhase + (side > 0 ? PI : (PI - 0.4) * gallop);
        const swing = 0.24 + 0.62 * speedNorm;
        stepLeg('legF' + suffix, side, fore, swing, 0.14,
          front + side * stride - 0.035 * breath, side * spread, foreFree, idle,
          lerp(-0.16, -0.93, rise), air * rise * 0.17);
        stepLeg('legB' + suffix, side, hind, swing, 0.12,
          back - side * stride + 0.023 * breath, side * spread * 0.46, hindFree, idle,
          lerp(0.24, 0.9, rise), pawLift * (1 - locomotion));
      } else {
        turn('arm' + suffix, arms + side * (0.16 * follow + 0.36 * running * cos(gaitPhase)), 0,
          side * (open + 0.1 * idle) - 0.08 * breath);
        stepLeg('leg' + suffix, side, gaitPhase + (side > 0 ? 0 : PI), 0.48, 0.095,
          back + side * (stride + 0.035 * breath), side * 0.22 * hindFree, hindFree, idle);
      }
    }

    if (current) {
      const blend = (1 - locomotion) * (1 - smoothstep(current.age, 0, type === 'hit' ? 0.03 : 0.085));
      if (blend > 0) {
        for (const pose of previous) {
          pose.node.position.lerp(pose.position, blend);
          pose.node.quaternion.slerp(pose.rotation, blend);
          pose.node.scale.lerp(pose.scale, blend);
        }
      }
      if (t === 1) {
        action = null;
        if (type === 'orbThrow') watchTime = 2.9;
      }
      if (current.onTrigger && t >= current.triggerAt) {
        const trigger = current.onTrigger;
        current.onTrigger = null;
        trigger();
      }
    }

    flashTimer = Math.max(0, flashTimer - dt);
    const flash = flashTimer / 0.22;
    eyeLight.intensity = 1 + 0.18 * sin(phase) + 2 * flash;
    for (const material of materials) material.emissiveIntensity = 1.45 + 2.5 * flash;

    const speed = captureTarget > capturedState ? 6.5 : 4.5;
    capturedState = lerp(capturedState, captureTarget, Math.min(1, dt * speed));
    motionRoot.visible = capturedState < 0.98;
    motionRoot.position.y += capturedState * 0.85;
    motionRoot.rotation.y = capturedState * PI * 3;
    motionRoot.scale.multiplyScalar(Math.max(0.001, 1 - capturedState));
  }

  return {
    anchor, motionRoot, playAction, setCaptured, setLocomotion, consumeStepEvent, update,
    stats: {
      triangles: Math.round(triangles),
      bones: Array.from(bones.keys(), name => name.toLowerCase())
    }
  };
}
