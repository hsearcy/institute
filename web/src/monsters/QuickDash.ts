import { MathUtils } from "three";

const { clamp, lerp, smoothstep } = MathUtils;

export type QuickDashStepKind = "launch" | "skid" | "stride";

export interface QuickDashStepCue {
  readonly time: number;
  readonly intensity: number;
  readonly kind: QuickDashStepKind;
}

export interface QuickDashCoords {
  fwd: number;
  lat: number;
}

export interface QuickDashVelocity {
  vfwd: number;
  vlat: number;
  speed: number;
}

export interface QuickDashPose {
  px: number;
  py: number;
  pz: number;
  bPitch: number;
  bYaw: number;
  bRoll: number;
  sx: number;
  sy: number;
  sz: number;
  hPitch: number;
  hYaw: number;
  hRoll: number;
  coil: number;
  sprint: number;
  brakePose: number;
  dashCock: number;
  dashSwipe: number;
  landBounce: number;
  lift: number;
  owlLift: number;
  owlWingLift: number;
  owlFlapAmp: number;
  legCycle: number;
  gaitMul: number;
  isGallop: boolean;
  isBackpedal: boolean;
  allowStrideStep: boolean;
  strideIntensity: number;
  /** 0 = face targetYaw, 1 = face travel tangent from quickDashVelocity. */
  tangentBlend: number;
}

export interface QuickDashDefenderPose {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
  sx: number;
  sy: number;
  sz: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  actionArmL: number;
  actionArmR: number;
  actionFrontLeg: number;
  actionBackLeg: number;
  actionWing: number;
}

const LAUNCH_AT = 0.125;
const SLASH_START = 0.365;
const UTURN_START = 0.465;
const RETURN_START = 0.635;
const FLANK_HANDOFF = Math.sin(Math.PI * 0.58);

export const QUICK_DASH_HIT = 0.39;
export const QUICK_DASH_PLANT = 1.0;
export const QUICK_DASH_END = 1.12;

export const QUICK_DASH_FOLEY = {
  launch: LAUNCH_AT,
  hit: QUICK_DASH_HIT,
  driftSkid1: 0.485,
  driftSkid2: 0.565,
  returnPush: 0.655,
  plant: 0.985,
} as const;

export const QUICK_DASH_STEP_CUES: readonly QuickDashStepCue[] = [
  { time: QUICK_DASH_FOLEY.launch, intensity: 0.94, kind: "launch" },
  { time: QUICK_DASH_FOLEY.driftSkid1, intensity: 0.92, kind: "skid" },
  { time: QUICK_DASH_FOLEY.driftSkid2, intensity: 0.78, kind: "skid" },
  { time: QUICK_DASH_FOLEY.returnPush, intensity: 0.74, kind: "launch" },
  { time: 0.815, intensity: 0.58, kind: "stride" },
  { time: QUICK_DASH_FOLEY.plant, intensity: 0.56, kind: "skid" },
];

function pulse(t: number, start: number, peak: number, end: number): number {
  return smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));
}

function volumeScale(sy: number, zStretch = 1): [number, number, number] {
  const safeSy = clamp(sy, 0.65, 1.35);
  const safeZ = clamp(zStretch, 0.78, 1.28);
  const spread = 1 / Math.sqrt(safeSy);
  return [spread / safeZ, safeSy, spread * safeZ];
}

// Three uneven strides out of the U-turn drift: gather push, blazing mid-zip, crisp brake plant.
export function quickDashExit(age: number): number {
  if (age <= RETURN_START) return 0;
  if (age >= QUICK_DASH_PLANT) return 1;
  return (
    0.26 * smoothstep(age, RETURN_START, 0.775) +
    0.46 * smoothstep(age, 0.725, 0.905) +
    0.28 * smoothstep(age, 0.855, QUICK_DASH_PLANT)
  );
}

export function quickDashCoords(
  age: number,
  distance: number,
  sumR: number,
  flankSign: 1 | -1 = 1,
  out: QuickDashCoords = { fwd: 0, lat: 0 },
): QuickDashCoords {
  if (age <= 0 || age >= QUICK_DASH_PLANT) {
    out.fwd = 0;
    out.lat = 0;
    return out;
  }

  const flankLat = clamp(sumR * 0.78, 0.44, 0.96);
  const approachEndFwd = Math.max(0, distance - 0.14);
  const passAdvance = distance + clamp(sumR * 0.64, 0.42, 0.74);
  const uTurnEndFwd = Math.max(0.12, distance + 0.06);

  if (age <= LAUNCH_AT) {
    // Low coiled sprint anticipation with a slight step-back.
    out.fwd = -0.11 * smoothstep(age, 0, LAUNCH_AT);
    out.lat = 0;
  } else if (age <= SLASH_START) {
    // Explosive nonlinear curved flank acceleration (u^1.55).
    const u = clamp((age - LAUNCH_AT) / (SLASH_START - LAUNCH_AT), 0, 1);
    out.fwd = lerp(-0.11, approachEndFwd, u ** 1.55);
    out.lat = flankSign * flankLat * Math.sin(u ** 1.25 * Math.PI * 0.58);
  } else if (age <= UTURN_START) {
    // Pass-through glancing slash carrying speed past the flank.
    const u = clamp((age - SLASH_START) / (UTURN_START - SLASH_START), 0, 1);
    out.fwd = lerp(approachEndFwd, passAdvance, 1 - (1 - u) ** 1.35);
    out.lat = flankSign * flankLat * lerp(FLANK_HANDOFF, 1.12, smoothstep(u, 0, 1));
  } else if (age <= RETURN_START) {
    // High-G banking U-turn drift with braking skid overshoot.
    const u = clamp((age - UTURN_START) / (RETURN_START - UTURN_START), 0, 1);
    out.fwd = lerp(passAdvance, uTurnEndFwd, smoothstep(u, 0.16, 1)) + 0.13 * Math.sin(u * Math.PI);
    out.lat = flankSign * flankLat * lerp(1.12, 0.56, smoothstep(u, 0, 1));
  } else {
    // Uneven zip-return carving cleanly back onto the exact home mark.
    const exit = quickDashExit(age);
    const rem = 1 - exit;
    out.fwd = uTurnEndFwd * rem;
    out.lat = flankSign * flankLat * 0.56 * rem ** 1.3;
  }
  return out;
}

const velA: QuickDashCoords = { fwd: 0, lat: 0 };
const velB: QuickDashCoords = { fwd: 0, lat: 0 };

export function quickDashVelocity(
  age: number,
  distance: number,
  sumR: number,
  flankSign: 1 | -1 = 1,
  out: QuickDashVelocity = { vfwd: 0, vlat: 0, speed: 0 },
): QuickDashVelocity {
  if (age <= 0 || age >= QUICK_DASH_PLANT) {
    out.vfwd = 0;
    out.vlat = 0;
    out.speed = 0;
    return out;
  }
  const eps = 1e-4;
  const t0 = Math.max(0, age - eps);
  const t1 = Math.min(QUICK_DASH_PLANT, age + eps);
  const dt = t1 - t0;
  if (dt <= 1e-9) {
    out.vfwd = 0;
    out.vlat = 0;
    out.speed = 0;
    return out;
  }
  quickDashCoords(t0, distance, sumR, flankSign, velA);
  quickDashCoords(t1, distance, sumR, flankSign, velB);
  out.vfwd = (velB.fwd - velA.fwd) / dt;
  out.vlat = (velB.lat - velA.lat) / dt;
  out.speed = Math.hypot(out.vfwd, out.vlat);
  return out;
}

// Motion-blur intensity envelope: peaks through the pass-through slash, dips during drift,
// rises on the zip-return burst, and hits exact 0 before the planted settle.
export function quickDashBlur(age: number): number {
  if (age <= 0.14 || age >= 0.985) return 0;
  const flankBurst = smoothstep(age, 0.14, 0.34) * (1 - smoothstep(age, 0.43, 0.56));
  const driftCarry = 0.42 * pulse(age, 0.44, 0.52, 0.64);
  const returnBurst = 0.78 * smoothstep(age, 0.65, 0.78) * (1 - smoothstep(age, 0.88, 0.985));
  return clamp(Math.max(flankBurst, driftCarry, returnBurst), 0, 1);
}

export function quickDashPose(age: number, flankSign: 1 | -1 = 1): QuickDashPose {
  if (age <= 0 || age >= QUICK_DASH_END) {
    return {
      px: 0,
      py: 0,
      pz: 0,
      bPitch: 0,
      bYaw: 0,
      bRoll: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      hPitch: 0,
      hYaw: 0,
      hRoll: 0,
      coil: 0,
      sprint: 0,
      brakePose: 0,
      dashCock: 0,
      dashSwipe: 0,
      landBounce: 0,
      lift: 0,
      owlLift: 0,
      owlWingLift: 0,
      owlFlapAmp: 0,
      legCycle: 0,
      gaitMul: 1,
      isGallop: false,
      isBackpedal: false,
      allowStrideStep: false,
      strideIntensity: 0,
      tangentBlend: 0,
    };
  }

  const coil = pulse(age, 0, LAUNCH_AT, 0.21);
  const outSprint = smoothstep(age, 0.125, 0.2) * (1 - smoothstep(age, 0.435, 0.51));
  const dashCock = pulse(age, 0.27, 0.355, 0.405);
  const dashSwipe = pulse(age, 0.355, QUICK_DASH_HIT, 0.465);
  const drift = pulse(age, 0.455, 0.545, 0.655);
  const retSprint = smoothstep(age, 0.625, 0.71) * (1 - smoothstep(age, 0.91, QUICK_DASH_PLANT));
  const settle = pulse(age, 0.975, 1.03, 1.098);

  const sprint = clamp(outSprint + retSprint, 0, 1);
  const brakePose = clamp(0.95 * drift + 0.52 * settle, 0, 1);
  const legCycle = clamp(outSprint + 0.42 * drift + 0.96 * retSprint, 0, 1);

  const bPitch =
    0.25 * coil +
    0.34 * outSprint -
    0.1 * drift +
    0.24 * retSprint +
    0.11 * settle;
  const bYaw = -flankSign * (0.4 * dashSwipe + 0.2 * drift);
  const bRoll =
    flankSign * 0.36 * outSprint * (1 - smoothstep(age, 0.39, 0.46)) -
    flankSign * (0.48 * drift + 0.26 * retSprint * (1 - smoothstep(age, 0.81, 0.95)));

  const hPitch = -0.15 * coil - 0.16 * outSprint - 0.06 * drift - 0.11 * retSprint - 0.06 * settle;
  const hYaw = -0.6 * bYaw;
  const hRoll = -0.48 * bRoll;

  const sy =
    1 -
    0.24 * coil -
    0.14 * outSprint +
    0.05 * dashSwipe -
    0.12 * drift -
    0.11 * retSprint -
    0.11 * settle;
  const zStretch =
    1 +
    0.09 * coil +
    0.16 * outSprint -
    0.11 * dashSwipe -
    0.07 * drift +
    0.11 * retSprint -
    0.05 * settle;
  const [sx, safeSy, sz] = volumeScale(sy, zStretch);

  const tangentBlend = smoothstep(age, LAUNCH_AT, 0.185) * (1 - smoothstep(age, 0.84, 0.97));
  const lift = 0.03 * outSprint + 0.012 * drift + 0.036 * retSprint;
  const owlLift = 0.15 * smoothstep(age, 0.12, 0.22) * (1 - smoothstep(age, 0.88, QUICK_DASH_PLANT));
  const owlWingLift = 0.48 * coil + 0.56 * drift;
  const owlFlapAmp = 0.56 * outSprint + 0.32 * drift + 0.72 * retSprint;

  const isGallop = age > LAUNCH_AT && age < QUICK_DASH_PLANT && drift < 0.5;
  const gaitMul = 1 + 0.52 * outSprint + 0.32 * retSprint + 0.1 * drift;
  const allowStrideStep = (age > 0.14 && age < 0.45) || (age > 0.65 && age < 0.97);
  const strideIntensity = clamp(0.62 * outSprint + 0.6 * retSprint, 0, 1);

  return {
    px: 0,
    py: 0,
    pz: 0.06 * dashSwipe,
    bPitch,
    bYaw,
    bRoll,
    sx,
    sy: safeSy,
    sz,
    hPitch,
    hYaw,
    hRoll,
    coil,
    sprint,
    brakePose,
    dashCock,
    dashSwipe,
    landBounce: 0.62 * settle,
    lift,
    owlLift,
    owlWingLift,
    owlFlapAmp,
    legCycle,
    gaitMul,
    isGallop,
    isBackpedal: false,
    allowStrideStep,
    strideIntensity,
    tangentBlend,
  };
}

// Clipped sideways twist + shoulder dip + off-balance side catch-step + staggered 2-step
// recovery that finishes AFTER the attacker has planted on its home mark.
export function quickDashDefender(age: number, flankSign: 1 | -1 = 1): QuickDashDefenderPose {
  if (age <= QUICK_DASH_HIT || age >= QUICK_DASH_END) {
    return {
      x: 0,
      y: 0,
      z: 0,
      pitch: 0,
      yaw: 0,
      roll: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      headPitch: 0,
      headYaw: 0,
      headRoll: 0,
      actionArmL: 0,
      actionArmR: 0,
      actionFrontLeg: 0,
      actionBackLeg: 0,
      actionWing: 0,
    };
  }

  // Two-beat staggered recovery back to 0: attacker plants at 1.00s while defender is still stepping home.
  const recover =
    0.58 * smoothstep(age, 0.77, 0.975) + 0.42 * smoothstep(age, 0.935, QUICK_DASH_END);
  const rem = 1 - recover;

  const clip = smoothstep(age, QUICK_DASH_HIT, 0.455);
  const clipSnap = pulse(age, QUICK_DASH_HIT, 0.45, 0.66);
  const catchStep = smoothstep(age, 0.485, 0.625);
  const brace = pulse(age, 0.56, 0.7, 0.94);
  const squareUp = pulse(age, 0.91, 1.02, QUICK_DASH_END);

  // Attacker passing on +flankSign (world +X) clips defender's local -X shoulder, pushing defender toward local +X.
  const x = flankSign * (0.15 * clip + 0.1 * catchStep) * rem;
  const y = 0.032 * pulse(age, 0.46, 0.54, 0.66);
  const z = (-0.14 * clipSnap - 0.06 * catchStep) * rem;

  const yaw = -flankSign * (0.46 * clipSnap + 0.28 * catchStep) * rem + flankSign * 0.03 * squareUp;
  const roll = -flankSign * (0.28 * clipSnap + 0.16 * brace) * rem;
  const pitch = (0.14 * clipSnap + 0.18 * brace - 0.08 * squareUp) * (1 - 0.3 * recover);

  // Slight neck whiplash lag (~18ms) behind the torso clip.
  const headLag = pulse(age, QUICK_DASH_HIT + 0.018, 0.475, 0.72);
  const headYaw = -flankSign * 0.36 * headLag;
  const headRoll = flankSign * 0.18 * headLag;
  const headPitch = -0.18 * clipSnap - 0.1 * brace;

  const sy = 1 - 0.14 * clipSnap - 0.1 * brace - 0.05 * squareUp;
  const zStretch = 1 - 0.05 * clipSnap + 0.04 * brace;
  const [sx, safeSy, sz] = volumeScale(sy, zStretch);

  return {
    x,
    y,
    z,
    pitch,
    yaw,
    roll,
    sx,
    sy: safeSy,
    sz,
    headPitch,
    headYaw,
    headRoll,
    actionArmL: -0.44 * brace - flankSign * 0.42 * clipSnap,
    actionArmR: -0.44 * brace + flankSign * 0.42 * clipSnap,
    actionFrontLeg: -0.42 * brace,
    actionBackLeg: 0.26 * clipSnap,
    actionWing: 0.52 * clipSnap + 0.34 * brace,
  };
}
