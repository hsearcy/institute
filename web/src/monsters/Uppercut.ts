import { MathUtils } from "three";

const { clamp, lerp, smoothstep } = MathUtils;
const PI = Math.PI;

export const UPPERCUT_DIP = 0.42;
export const UPPERCUT_HIT = 0.54;
export const UPPERCUT_END = 1.24;

export const UPPERCUT_CUES = {
  closeLaunch: 0.11,
  dipPlant: 0.35,
  skywardImpact: UPPERCUT_HIT,
  touchdown: 0.7,
  step1: 0.92,
  step2: 1.04,
  finalPlant: 1.15,
} as const;

export interface UppercutPose {
  pitch: number;
  yaw: number;
  roll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  sx: number;
  sy: number;
  sz: number;
  coil: number;
  sprint: number;
  upperCockR: number;
  upperDriveR: number;
  brakePose: number;
  landBounce: number;
  legCycle: number;
  isGallop: boolean;
  isBackpedal: boolean;
  owlFlapAmp: number;
  retreat: number;
}

export interface UppercutDefenderPose {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  sx: number;
  sy: number;
  sz: number;
  armL: number;
  armR: number;
  frontLeg: number;
  backLeg: number;
  wing: number;
}

export interface UppercutBlur {
  strength: number;
  dirX: number;
  dirY: number;
  radial: number;
}

function pulse(t: number, a: number, b: number, c: number) {
  return smoothstep(t, a, b) * (1 - smoothstep(t, b, c));
}

function volumeScale(sy: number, zBias = 1) {
  const safeSy = clamp(sy, 0.65, 1.32);
  const invRoot = 1 / Math.sqrt(safeSy);
  const rootBias = Math.sqrt(clamp(zBias, 0.78, 1.28));
  return {
    sx: invRoot / rootBias,
    sy: safeSy,
    sz: invRoot * rootBias,
  };
}

// Crisp 3-step boxed-out footwork return back to the attacker's exact mark.
export function uppercutExit(age: number): number {
  if (age <= 0.81) return 0;
  if (age >= 1.15) return 1;
  return (
    0.38 * smoothstep(age, 0.81, 0.94) +
    0.36 * smoothstep(age, 0.92, 1.05) +
    0.26 * smoothstep(age, 1.03, 1.15)
  );
}

export function uppercutAdvance(age: number, distance: number, sumR: number): number {
  if (age <= 0 || age >= 1.15) return 0;
  const reach = Math.max(0, distance - clamp(sumR + 0.06, 0.56, 1.25));
  const stepInMax = Math.min(0.18, Math.max(0, distance - reach));
  const recoilBase = Math.max(0, reach - 0.14);

  if (age <= 0.11) {
    return -0.09 * smoothstep(age, 0, 0.11);
  }
  if (age <= 0.34) {
    const u = clamp((age - 0.11) / 0.23, 0, 1);
    return lerp(-0.09, reach, u ** 1.32);
  }
  if (age <= 0.47) {
    // Deep dip & right-shoulder wind-up with uneven anticipation pause at the bottom (0.415-0.47s).
    return reach + stepInMax * 0.14 * smoothstep(age, 0.34, 0.415);
  }
  if (age <= 0.68) {
    // Explosive step-in under the chin as the uppercut erupts skyward.
    const drive = smoothstep(age, 0.47, 0.545);
    return reach + stepInMax * lerp(0.14, 1, drive);
  }
  if (age <= 0.81) {
    // Athletic touchdown settle absorbing upward follow-through into boxed stance.
    return lerp(reach + stepInMax, recoilBase, smoothstep(age, 0.68, 0.81));
  }
  return recoilBase * (1 - uppercutExit(age));
}

export function uppercutLift(age: number, isOwl = false, gaitPhase = 0): number {
  if (age <= 0.11 || age >= 1.15) return 0;
  const gaitAbs = Math.abs(Math.sin(gaitPhase));

  if (age <= 0.34) {
    const u = clamp((age - 0.11) / 0.23, 0, 1);
    return isOwl
      ? 0.18 * smoothstep(u, 0, 0.25)
      : 0.04 * gaitAbs * smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.85, 1));
  }
  if (age <= 0.48) {
    // Planted deep dip before skyward launch.
    return isOwl ? lerp(0.18, 0.08, smoothstep(age, 0.34, 0.42)) : 0;
  }
  if (age <= 0.71) {
    // Slight airborne follow-through rising off the front foot right through UPPERCUT_HIT.
    const hop = pulse(age, 0.485, 0.575, 0.705);
    return (isOwl ? 0.08 : 0) + 0.38 * hop;
  }
  if (age <= 0.81) {
    return isOwl ? 0.08 * (1 - smoothstep(age, 0.71, 0.81)) : 0;
  }
  const retreat = uppercutExit(age);
  const stride = smoothstep(age, 0.81, 0.87) * (1 - smoothstep(age, 1.09, 1.15));
  return isOwl ? 0.15 * stride : 0.048 * Math.abs(Math.sin(PI * 3 * retreat)) * stride;
}

export function uppercutPose(age: number): UppercutPose {
  if (age <= 0 || age >= UPPERCUT_END) {
    return {
      pitch: 0,
      yaw: 0,
      roll: 0,
      headPitch: 0,
      headYaw: 0,
      headRoll: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      coil: 0,
      sprint: 0,
      upperCockR: 0,
      upperDriveR: 0,
      brakePose: 0,
      landBounce: 0,
      legCycle: 0,
      isGallop: false,
      isBackpedal: false,
      owlFlapAmp: 0,
      retreat: age >= UPPERCUT_END ? 1 : 0,
    };
  }

  const slipCoil = pulse(age, 0, 0.11, 0.18);
  const sprint = smoothstep(age, 0.11, 0.18) * (1 - smoothstep(age, 0.3, 0.36));
  // Sharp dip into uneven coiled hold (0.415-0.47s), then violent upward snap at 0.47-0.545s.
  const dipCock = smoothstep(age, 0.34, 0.415) * (1 - smoothstep(age, 0.47, 0.515));
  const riseSnap = smoothstep(age, 0.47, 0.545) * (1 - smoothstep(age, 0.655, 0.76));
  const touchdown = pulse(age, 0.685, 0.74, 0.835);
  const retreat = uppercutExit(age);
  const backStride = smoothstep(age, 0.81, 0.87) * (1 - smoothstep(age, 1.08, 1.15));
  const settle = pulse(age, 1.13, 1.165, 1.21);

  const sy = clamp(
    1 -
      0.14 * slipCoil -
      0.06 * sprint -
      0.3 * dipCock +
      0.24 * riseSnap -
      0.18 * touchdown -
      0.07 * settle,
    0.69,
    1.25,
  );
  const zBias = 1 + 0.08 * sprint - 0.05 * riseSnap;
  const { sx, sz } = volumeScale(sy, zBias);

  const pitch =
    0.16 * slipCoil +
    0.24 * sprint +
    0.36 * dipCock -
    0.42 * riseSnap +
    0.12 * touchdown -
    0.12 * backStride +
    0.06 * settle;
  const yaw =
    -0.18 * slipCoil -
    0.66 * dipCock +
    0.68 * riseSnap +
    0.11 * backStride * Math.sin(PI * 3 * retreat);
  const roll = -0.22 * dipCock + 0.3 * riseSnap + 0.06 * backStride * Math.sin(PI * 3 * retreat);

  const headPitch = -0.24 * dipCock - 0.14 * riseSnap + 0.1 * touchdown + 0.06 * backStride;
  const headYaw = -0.66 * yaw;
  const headRoll = -0.45 * roll;

  return {
    pitch,
    yaw,
    roll,
    headPitch,
    headYaw,
    headRoll,
    sx,
    sy,
    sz,
    coil: slipCoil + 0.65 * dipCock,
    sprint,
    upperCockR: dipCock,
    upperDriveR: smoothstep(age, 0.485, 0.535) * (1 - smoothstep(age, 0.66, 0.77)),
    brakePose: 0.72 * dipCock + 0.78 * touchdown + 0.35 * settle,
    landBounce: 0.72 * touchdown + 0.46 * settle,
    legCycle: sprint + 0.9 * backStride,
    isGallop: age >= 0.11 && age < 0.34,
    isBackpedal: age >= 0.81 && age < 1.16,
    owlFlapAmp: 0.82 * sprint + 0.65 * backStride,
    retreat,
  };
}

// Violent chin-snap upward + brief airborne pop + backward tilt + stumbling landing catch-step,
// squaring cleanly back to exact 0 mark at UPPERCUT_END (after attacker plants at 1.15s).
export function uppercutDefenderPose(age: number): UppercutDefenderPose {
  if (age < UPPERCUT_HIT || age >= UPPERCUT_END) {
    return {
      x: 0,
      y: 0,
      z: 0,
      pitch: 0,
      yaw: 0,
      roll: 0,
      headPitch: 0,
      headYaw: 0,
      headRoll: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      armL: 0,
      armR: 0,
      frontLeg: 0,
      backLeg: 0,
      wing: 0,
    };
  }

  const q = age - UPPERCUT_HIT;
  const dur = UPPERCUT_END - UPPERCUT_HIT; // 0.70s
  const liftPop = smoothstep(q, 0, 0.085) * (1 - smoothstep(q, 0.16, 0.31));
  const chinSnap = smoothstep(q, 0, 0.055) * (1 - smoothstep(q, 0.19, 0.39));
  const knock = smoothstep(q, 0, 0.11) * (1 - smoothstep(q, 0.34, 0.62));
  const landCatch = pulse(q, 0.28, 0.355, 0.56);
  const squareUp = pulse(q, 0.46, 0.56, dur);
  const stay = 1 - smoothstep(q, dur - 0.08, dur);

  const sy = clamp(1 + 0.15 * liftPop - 0.16 * landCatch - 0.05 * squareUp, 0.82, 1.18);
  const { sx, sz } = volumeScale(sy);

  return {
    x: (0.11 * landCatch - 0.04 * squareUp) * stay,
    y: Math.max(0, 0.3 * liftPop),
    z: (-0.34 * knock - 0.08 * landCatch) * stay,
    pitch: (-0.52 * liftPop + 0.26 * landCatch - 0.1 * squareUp) * stay,
    yaw: (0.32 * liftPop - 0.22 * landCatch + 0.08 * squareUp) * stay,
    roll: (0.24 * liftPop - 0.16 * landCatch) * stay,
    headPitch: (-0.7 * chinSnap + 0.24 * landCatch) * stay,
    headYaw: (0.22 * chinSnap - 0.18 * landCatch) * stay,
    headRoll: (0.16 * chinSnap - 0.1 * landCatch) * stay,
    sx: lerp(1, sx, stay),
    sy: lerp(1, sy, stay),
    sz: lerp(1, sz, stay),
    armL: (-1.3 * liftPop + 0.45 * landCatch) * stay,
    armR: (-0.85 * liftPop - 0.62 * landCatch) * stay,
    frontLeg: (0.62 * liftPop - 0.48 * landCatch) * stay,
    backLeg: (-0.42 * liftPop + 0.34 * landCatch) * stay,
    wing: (0.95 * liftPop + 0.35 * landCatch) * stay,
  };
}

export function uppercutBlur(age: number): UppercutBlur {
  if (age <= 0 || age >= UPPERCUT_END) {
    return { strength: 0, dirX: 0, dirY: 0, radial: 0 };
  }
  const closeIn = pulse(age, 0.16, 0.27, 0.35);
  const skyRise = smoothstep(age, 0.475, 0.53) * (1 - smoothstep(age, 0.555, 0.645));
  const strength = clamp(0.28 * closeIn + 0.86 * skyRise, 0, 1);
  if (strength < 1e-4) return { strength: 0, dirX: 0, dirY: 0, radial: 0 };

  const dirX = clamp(0.9 * closeIn + 0.18 * skyRise, -1, 1);
  const dirY = clamp(1.0 * skyRise, -1, 1);
  const radial = clamp(0.28 * skyRise + 0.1 * closeIn, 0, 1);
  return { strength, dirX, dirY, radial };
}
