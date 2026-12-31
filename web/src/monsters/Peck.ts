import { MathUtils } from "three";

const { clamp, smoothstep } = MathUtils;

export type PeckStepKind = "launch" | "skid" | "stride";

export interface PeckStepCue {
  readonly time: number;
  readonly intensity: number;
  readonly kind: PeckStepKind;
}

export interface PeckPose {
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
  peckJabR: number;
  peckJabL: number;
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
}

export interface PeckDefenderPose {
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

const LAUNCH_AT = 0.105;
const ARRIVE_AT = 0.305;
const EXIT_START = 0.765;

// Uneven 1-2-3 syncopation: crisp 0.10s gap between Jab 1 & Jab 2, then a deliberate
// 0.18s micro-pause + deeper recoil wind-up before the explosive step-in finisher Jab 3.
export const PECK_JAB1 = 0.395;
export const PECK_JAB2 = 0.495;
export const PECK_HIT = 0.675;
export const PECK_PLANT = 1.11;
export const PECK_END = 1.22;

export const PECK_FOLEY = {
  launch: LAUNCH_AT,
  checkSkid: 0.32,
  jab1: PECK_JAB1,
  jab2: PECK_JAB2,
  windupHold: 0.59,
  finisherStep: 0.655,
  hit: PECK_HIT,
  plant: 1.095,
} as const;

export const PECK_STEP_CUES: readonly PeckStepCue[] = [
  { time: PECK_FOLEY.launch, intensity: 0.82, kind: "launch" },
  { time: PECK_FOLEY.checkSkid, intensity: 0.8, kind: "skid" },
  { time: PECK_FOLEY.finisherStep, intensity: 0.72, kind: "launch" },
  { time: 0.785, intensity: 0.52, kind: "stride" },
  { time: 0.925, intensity: 0.44, kind: "stride" },
  { time: PECK_FOLEY.plant, intensity: 0.46, kind: "skid" },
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

// Staggered 3-step uneven backpedal: brisk push-off hop, steadying mid-stride, short plant.
export function peckExit(age: number): number {
  if (age <= EXIT_START) return 0;
  if (age >= PECK_PLANT) return 1;
  return (
    0.44 * smoothstep(age, EXIT_START, 0.905) +
    0.35 * smoothstep(age, 0.87, 1.015) +
    0.21 * smoothstep(age, 0.975, PECK_PLANT)
  );
}

export function peckAdvance(age: number, distance: number, sumR: number): number {
  if (age <= 0 || age >= PECK_PLANT) return 0;
  const reach = Math.max(0, distance - clamp(sumR * 0.98, 0.58, 1.1));
  const load = smoothstep(age, 0, LAUNCH_AT);
  const uRun = clamp((age - LAUNCH_AT) / (ARRIVE_AT - LAUNCH_AT), 0, 1);
  const run = uRun ** 1.38;

  const avail = Math.min(reach, Math.max(0, distance - reach));
  const pressScale = avail > 0 ? Math.min(1, avail / 0.26) : 0;

  const check = 0.04 * smoothstep(age, 0.295, 0.36);
  const jab1 = 0.065 * pulse(age, 0.365, PECK_JAB1, 0.448);
  const jab2 = 0.095 * pulse(age, 0.468, PECK_JAB2, 0.545);
  // Deliberate recoil pull-back during the micro-pause wind-up before Jab 3.
  const windupPull = -0.095 * smoothstep(age, 0.545, 0.62) * (1 - smoothstep(age, 0.632, 0.668));
  // Explosive step-in lunge peaking at PECK_HIT, then easing cleanly into backpedal.
  const jab3Step =
    0.22 * smoothstep(age, 0.632, 0.678) - 0.1 * smoothstep(age, 0.695, EXIT_START);

  const press = (check + jab1 + jab2 + windupPull + jab3Step) * pressScale;
  const raw = -0.095 * load * (1 - uRun) + reach * run + press;
  return raw * (1 - peckExit(age));
}

// Motion-blur accents for the agile dart-in and the 1-2-3 jab snaps.
export function peckBlur(age: number): number {
  if (age <= 0.12 || age >= 1.05) return 0;
  const dart = 0.58 * smoothstep(age, 0.12, 0.24) * (1 - smoothstep(age, 0.27, 0.34));
  const j1 = 0.36 * pulse(age, 0.37, PECK_JAB1, 0.435);
  const j2 = 0.44 * pulse(age, 0.47, PECK_JAB2, 0.535);
  const j3 = 0.84 * pulse(age, 0.635, PECK_HIT, 0.755);
  const hop = 0.3 * pulse(age, 0.77, 0.84, 0.96);
  return clamp(Math.max(dart, j1, j2, j3, hop), 0, 1);
}

export function peckPose(age: number): PeckPose {
  if (age <= 0 || age >= PECK_END) {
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
      peckJabR: 0,
      peckJabL: 0,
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
    };
  }

  const coil = pulse(age, 0, LAUNCH_AT, 0.185);
  const sprint = smoothstep(age, LAUNCH_AT, 0.175) * (1 - smoothstep(age, 0.265, 0.34));
  const checkPlant = pulse(age, 0.285, 0.34, 0.39);

  // Uneven 1-2-3 jab envelopes with distinct chambering between beats.
  const cock1 = pulse(age, 0.305, 0.355, 0.388);
  const jab1 = pulse(age, 0.365, PECK_JAB1, 0.448);
  const cock2 = pulse(age, 0.432, 0.462, 0.488);
  const jab2 = pulse(age, 0.468, PECK_JAB2, 0.545);
  // Deeper recoil wind-up + micro-pause hold (0.55–0.635s) before explosive Jab 3!
  const windup3 =
    smoothstep(age, 0.54, 0.605) * (1 - smoothstep(age, 0.625, 0.665));
  const jab3 = pulse(age, 0.632, PECK_HIT, 0.76);

  const retreat = peckExit(age);
  const backStride = smoothstep(age, EXIT_START, 0.83) * (1 - smoothstep(age, 1.03, PECK_PLANT));
  const settle = pulse(age, 1.075, 1.135, 1.195);

  const peckJabR = clamp(jab1 + jab3, 0, 1);
  const peckJabL = clamp(jab2 + 0.55 * jab3, 0, 1);

  const pz =
    -0.11 * cock1 +
    0.21 * jab1 -
    0.1 * cock2 +
    0.23 * jab2 -
    0.2 * windup3 +
    0.29 * jab3;

  const bPitch =
    0.16 * coil +
    0.23 * sprint -
    0.16 * cock1 +
    0.26 * jab1 -
    0.18 * cock2 +
    0.29 * jab2 -
    0.26 * windup3 +
    0.35 * jab3 -
    0.15 * backStride +
    0.075 * settle;

  const bYaw =
    0.18 * jab1 -
    0.22 * jab2 -
    0.1 * windup3 +
    0.12 * backStride * Math.sin(Math.PI * 3 * retreat);

  const bRoll =
    0.09 * jab1 -
    0.12 * jab2 +
    0.06 * backStride * Math.cos(Math.PI * 3 * retreat);

  const hPitch =
    -0.11 * coil -
    0.15 * sprint -
    0.34 * cock1 +
    0.38 * jab1 -
    0.35 * cock2 +
    0.42 * jab2 -
    0.44 * windup3 +
    0.5 * jab3 +
    0.09 * backStride -
    0.04 * settle;
  const hYaw = -0.45 * bYaw;
  const hRoll = -0.4 * bRoll;

  const sy =
    1 -
    0.17 * coil -
    0.06 * sprint +
    0.07 * cock1 -
    0.1 * jab1 +
    0.06 * cock2 -
    0.11 * jab2 -
    0.14 * windup3 -
    0.14 * jab3 -
    0.09 * settle;
  const zStretch =
    1 +
    0.04 * coil +
    0.09 * sprint -
    0.11 * cock1 +
    0.16 * jab1 -
    0.1 * cock2 +
    0.18 * jab2 -
    0.15 * windup3 +
    0.22 * jab3 -
    0.04 * settle;
  const [sx, safeSy, sz] = volumeScale(sy, zStretch);

  const brakePose = clamp(0.85 * checkPlant + 0.45 * windup3 + 0.42 * settle, 0, 1);
  const legCycle = clamp(sprint + 0.92 * backStride, 0, 1);
  const lift = 0.04 * sprint + 0.052 * backStride * Math.sin(Math.PI * retreat);
  const owlLift =
    0.18 * smoothstep(age, 0.1, 0.22) * (1 - smoothstep(age, 0.96, PECK_PLANT)) +
    0.045 * (jab1 + jab2 + jab3);

  return {
    px: 0,
    py: 0,
    pz,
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
    peckJabR,
    peckJabL,
    landBounce: 0.52 * settle,
    lift,
    owlLift,
    owlWingLift: 0.42 * coil + 0.35 * windup3,
    owlFlapAmp: 0.9 * sprint + 0.72 * backStride,
    legCycle,
    gaitMul: age >= EXIT_START ? 0 : 1,
    isGallop: age > LAUNCH_AT && age < ARRIVE_AT,
    isBackpedal: age >= EXIT_START && age < PECK_PLANT,
    allowStrideStep: (age > 0.12 && age < 0.3) || (age > 0.78 && age < 1.07),
    strideIntensity: clamp(0.75 * sprint + 0.54 * backStride, 0, 1),
  };
}

// Sharp head-snap recoil on Jab 1, opposite-angle snap on Jab 2, deep torso pushback +
// rear-foot catch-plant on Jab 3, settling smoothly back to mark AFTER attacker plants.
export function peckDefender(age: number): PeckDefenderPose {
  if (age <= PECK_JAB1 || age >= PECK_END) {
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

  // Jab 1: quick right-angle head snap recoil (0.395s)
  const hit1 = pulse(age, PECK_JAB1, 0.435, 0.52);
  // Jab 2: sharper opposite-angle snap (0.495s), lingering slightly into attacker's wind-up
  const hit2 = pulse(age, PECK_JAB2, 0.535, 0.685);

  // Jab 3 finisher: deep torso pushback + rear-foot catch-plant + staggered 2-step settle.
  const recover =
    0.56 * smoothstep(age, 0.92, 1.1) + 0.44 * smoothstep(age, 1.045, PECK_END);
  const rem = 1 - recover;
  const hit3Onset = smoothstep(age, PECK_HIT, 0.745);
  const hit3Snap = pulse(age, PECK_HIT, 0.74, 0.95);
  const catchPlant = pulse(age, 0.76, 0.89, 1.13);
  const squareUp = pulse(age, 1.06, 1.14, PECK_END);

  const z = (-0.065 * hit1 - 0.105 * hit2 - 0.34 * hit3Onset) * rem;
  const x = (0.055 * hit1 - 0.07 * hit2 + 0.04 * catchPlant) * rem;
  const y = 0.03 * pulse(age, PECK_HIT + 0.02, 0.75, 0.86);

  const pitch = (-0.11 * hit1 - 0.15 * hit2 - 0.34 * hit3Snap + 0.19 * catchPlant - 0.07 * squareUp);
  const yaw = (0.2 * hit1 - 0.26 * hit2 + 0.14 * hit3Snap) * rem;
  const roll = (0.11 * hit1 - 0.15 * hit2 + 0.1 * catchPlant) * rem;

  // Crisp head whiplash slightly lagging torso impact.
  const head1 = pulse(age, PECK_JAB1 + 0.012, 0.445, 0.535);
  const head2 = pulse(age, PECK_JAB2 + 0.012, 0.548, 0.695);
  const head3 = pulse(age, PECK_HIT + 0.02, 0.765, 1.02);

  const headPitch = -0.32 * head1 - 0.36 * head2 - 0.48 * head3 + 0.12 * catchPlant;
  const headYaw = 0.42 * head1 - 0.48 * head2 + 0.18 * head3;
  const headRoll = 0.18 * head1 - 0.22 * head2;

  const sy = 1 - 0.06 * hit1 - 0.08 * hit2 - 0.16 * hit3Snap - 0.1 * catchPlant - 0.05 * squareUp;
  const zStretch = 1 - 0.04 * hit1 - 0.05 * hit2 - 0.09 * hit3Snap + 0.05 * catchPlant;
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
    actionArmL: -0.3 * hit1 - 0.58 * hit3Snap - 0.35 * catchPlant,
    actionArmR: -0.3 * hit2 - 0.58 * hit3Snap - 0.35 * catchPlant,
    actionFrontLeg: -0.48 * catchPlant,
    actionBackLeg: 0.42 * catchPlant + 0.22 * hit3Snap,
    actionWing: 0.38 * (hit1 + hit2) + 0.76 * hit3Snap,
  };
}
