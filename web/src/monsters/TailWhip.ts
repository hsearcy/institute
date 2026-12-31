import { MathUtils } from "three";

const { clamp, lerp, smoothstep } = MathUtils;

export type TailWhipStepKind = "launch" | "skid" | "stride";

export interface TailWhipStepCue {
  readonly time: number;
  readonly intensity: number;
  readonly kind: TailWhipStepKind;
}

export interface TailWhipPose {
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
  /** Additive facing yaw offset around targetYaw (coils back, whips 360+ deg, brakes to 2*PI). */
  spinYaw: number;
  /** Subtle lateral skid offset during the over-rotated brake and uneven return. */
  latOffset: number;
  coil: number;
  sprint: number;
  brakePose: number;
  tailWhipYaw: number;
  tailWhipPitch: number;
  spinFlare: number;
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

export interface TailWhipDefenderPose {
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

const LAUNCH_AT = 0.115;
const ARRIVE_AT = 0.345;
const SPIN_START = 0.445;
const SPIN_END = 0.64;
const EXIT_START = 0.755;

const WINDUP_RAD = 0.62;
const OVERROTATE_RAD = 0.34;
const FULL_TURN = Math.PI * 2;

export const TAIL_WHIP_HIT = 0.54;
export const TAIL_WHIP_PLANT = 1.125;
export const TAIL_WHIP_END = 1.24;

export const TAIL_WHIP_FOLEY = {
  launch: LAUNCH_AT,
  pivotSkid: 0.365,
  spinStart: SPIN_START,
  hit: TAIL_WHIP_HIT,
  brakeSkid: 0.655,
  plant: 1.105,
} as const;

export const TAIL_WHIP_STEP_CUES: readonly TailWhipStepCue[] = [
  { time: TAIL_WHIP_FOLEY.launch, intensity: 0.84, kind: "launch" },
  { time: TAIL_WHIP_FOLEY.pivotSkid, intensity: 0.82, kind: "skid" },
  { time: TAIL_WHIP_FOLEY.brakeSkid, intensity: 0.88, kind: "skid" },
  { time: 0.775, intensity: 0.5, kind: "stride" },
  { time: 0.925, intensity: 0.42, kind: "stride" },
  { time: TAIL_WHIP_FOLEY.plant, intensity: 0.44, kind: "skid" },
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

// Uneven 3-step backpedal out of the braking skid plant.
export function tailWhipExit(age: number): number {
  if (age <= EXIT_START) return 0;
  if (age >= TAIL_WHIP_PLANT) return 1;
  return (
    0.42 * smoothstep(age, EXIT_START, 0.905) +
    0.36 * smoothstep(age, 0.87, 1.02) +
    0.22 * smoothstep(age, 0.98, TAIL_WHIP_PLANT)
  );
}

export function tailWhipAdvance(age: number, distance: number, sumR: number): number {
  if (age <= 0 || age >= TAIL_WHIP_PLANT) return 0;
  const reach = Math.max(0, distance - clamp(sumR * 1.12, 0.68, 1.24));
  const load = smoothstep(age, 0, LAUNCH_AT);
  const uRun = clamp((age - LAUNCH_AT) / (ARRIVE_AT - LAUNCH_AT), 0, 1);
  const run = uRun ** 1.32;

  const avail = Math.min(reach, Math.max(0, distance - reach));
  const pressScale = avail > 0 ? Math.min(1, avail / 0.22) : 0;

  const plant = 0.04 * smoothstep(age, 0.34, 0.43);
  const spinDrive = 0.13 * pulse(age, SPIN_START, TAIL_WHIP_HIT, SPIN_END + 0.005);
  const brakeRecoil = -0.15 * smoothstep(age, SPIN_END - 0.005, EXIT_START);

  const raw =
    -0.1 * load * (1 - uRun) + reach * run + (plant + spinDrive + brakeRecoil) * pressScale;
  return raw * (1 - tailWhipExit(age));
}

// Continuous additive yaw angle: coils back (-WINDUP_RAD), accelerates explosively through
// 360 deg + OVERROTATE_RAD (peaking angular speed right at TAIL_WHIP_HIT), then brakes
// back to exact 2*PI (0 mod 2*PI) before the 3-step return.
export function tailWhipSpinYaw(age: number, flankSign: 1 | -1 = 1): number {
  if (age <= ARRIVE_AT) return 0;
  if (age <= SPIN_START) {
    return -flankSign * WINDUP_RAD * smoothstep(age, ARRIVE_AT, SPIN_START);
  }
  if (age <= SPIN_END) {
    const u = clamp((age - SPIN_START) / (SPIN_END - SPIN_START), 0, 1);
    const spinEase = smoothstep(u ** 0.95, 0, 1);
    const target = FULL_TURN + OVERROTATE_RAD;
    return flankSign * lerp(-WINDUP_RAD, target, spinEase);
  }
  if (age <= EXIT_START) {
    const unwind = smoothstep(age, SPIN_END, EXIT_START);
    return flankSign * lerp(FULL_TURN + OVERROTATE_RAD, FULL_TURN, unwind);
  }
  return flankSign * FULL_TURN;
}

// Motion-blur intensity peaking across the 360-degree whip spin.
export function tailWhipBlur(age: number): number {
  if (age <= 0.14 || age >= 0.76) return 0;
  const approach = 0.38 * smoothstep(age, 0.14, 0.25) * (1 - smoothstep(age, 0.3, 0.37));
  const spin = smoothstep(age, SPIN_START, 0.515) * (1 - smoothstep(age, 0.585, 0.69));
  const brake = 0.24 * pulse(age, 0.62, 0.67, 0.76);
  return clamp(Math.max(approach, spin, brake), 0, 1);
}

export function tailWhipPose(age: number, flankSign: 1 | -1 = 1): TailWhipPose {
  if (age <= 0 || age >= TAIL_WHIP_END) {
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
      spinYaw: 0,
      latOffset: 0,
      coil: 0,
      sprint: 0,
      brakePose: 0,
      tailWhipYaw: 0,
      tailWhipPitch: 0,
      spinFlare: 0,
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

  const coil = pulse(age, 0, LAUNCH_AT, 0.195);
  const sprint = smoothstep(age, LAUNCH_AT, 0.195) * (1 - smoothstep(age, 0.3, 0.375));
  const windup = smoothstep(age, ARRIVE_AT, SPIN_START) * (1 - smoothstep(age, SPIN_START, 0.495));
  const spinEnv = pulse(age, SPIN_START, TAIL_WHIP_HIT, SPIN_END + 0.015);
  const brakeSkid = pulse(age, SPIN_END - 0.015, 0.695, EXIT_START + 0.03);
  const retreat = tailWhipExit(age);
  const backStride = smoothstep(age, EXIT_START, 0.825) * (1 - smoothstep(age, 1.045, TAIL_WHIP_PLANT));
  const settle = pulse(age, 1.09, 1.15, 1.21);

  const spinYaw = tailWhipSpinYaw(age, flankSign);
  const latOffset =
    flankSign * (0.14 * brakeSkid + 0.09 * backStride * Math.sin(Math.PI * retreat));

  const bPitch =
    0.16 * coil +
    0.22 * sprint +
    0.12 * windup +
    0.18 * spinEnv -
    0.1 * brakeSkid -
    0.14 * backStride +
    0.08 * settle;
  const bYaw =
    flankSign * (-0.28 * windup + 0.3 * spinEnv - 0.16 * brakeSkid) +
    0.11 * backStride * Math.sin(Math.PI * 3 * retreat);
  const bRoll =
    flankSign * (-0.18 * windup + 0.38 * spinEnv - 0.22 * brakeSkid) +
    0.06 * backStride * Math.cos(Math.PI * 3 * retreat);

  const hPitch = -0.09 * coil - 0.12 * sprint - 0.08 * windup + 0.08 * backStride - 0.04 * settle;
  const hYaw = -0.45 * bYaw;
  const hRoll = -0.42 * bRoll;

  // Tail coils deeply opposite the spin, then whips ahead of the hips through impact!
  const tailWhipYaw =
    flankSign *
    (-0.92 * windup + 1.24 * pulse(age, 0.465, TAIL_WHIP_HIT + 0.01, 0.66) - 0.32 * brakeSkid);
  const tailWhipPitch = 0.14 * windup + 0.28 * spinEnv - 0.08 * brakeSkid;

  const sy =
    1 -
    0.17 * coil -
    0.07 * sprint -
    0.16 * windup -
    0.1 * spinEnv -
    0.13 * brakeSkid -
    0.09 * settle;
  const zStretch =
    1 +
    0.05 * coil +
    0.11 * sprint -
    0.06 * windup +
    0.02 * spinEnv -
    0.06 * brakeSkid -
    0.04 * settle;
  const [sx, safeSy, sz] = volumeScale(sy, zStretch);

  const brakePose = clamp(0.85 * windup + 0.92 * brakeSkid + 0.44 * settle, 0, 1);
  const legCycle = clamp(sprint + 0.9 * backStride, 0, 1);
  const lift = 0.04 * sprint + 0.085 * spinEnv + 0.058 * backStride * Math.sin(Math.PI * retreat);
  const owlLift =
    0.16 * smoothstep(age, 0.11, 0.22) * (1 - smoothstep(age, 0.97, TAIL_WHIP_PLANT)) +
    0.07 * spinEnv;

  return {
    px: 0,
    py: 0,
    pz: 0,
    bPitch,
    bYaw,
    bRoll,
    sx,
    sy: safeSy,
    sz,
    hPitch,
    hYaw,
    hRoll,
    spinYaw,
    latOffset,
    coil,
    sprint,
    brakePose,
    tailWhipYaw,
    tailWhipPitch,
    spinFlare: spinEnv,
    landBounce: 0.54 * settle,
    lift,
    owlLift,
    owlWingLift: 0.36 * coil + 0.4 * windup,
    owlFlapAmp: 0.82 * sprint + 0.68 * backStride,
    legCycle,
    gaitMul: age >= EXIT_START ? 0 : 1,
    isGallop: age > LAUNCH_AT && age < ARRIVE_AT,
    isBackpedal: age >= EXIT_START && age < TAIL_WHIP_PLANT,
    allowStrideStep: (age > 0.13 && age < 0.33) || (age > 0.77 && age < 1.09),
    strideIntensity: clamp(0.72 * sprint + 0.52 * backStride, 0, 1),
  };
}

// Tangential lateral whip reaction: for flankSign=+1 (CCW spin), the tail sweeps toward
// world +X which is defender local -X, whipping the defender sideways with roll, yaw spin,
// and a stumbling lateral catch-step before squaring up back to exact mark AFTER attacker plants.
export function tailWhipDefender(age: number, flankSign: 1 | -1 = 1): TailWhipDefenderPose {
  if (age <= TAIL_WHIP_HIT || age >= TAIL_WHIP_END) {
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

  // Two-beat staggered recovery: defender is still stepping home when attacker plants at 1.125s.
  const recover =
    0.55 * smoothstep(age, 0.9, 1.095) + 0.45 * smoothstep(age, 1.04, TAIL_WHIP_END);
  const rem = 1 - recover;

  const whipOnset = smoothstep(age, TAIL_WHIP_HIT, 0.62);
  const whipSnap = pulse(age, TAIL_WHIP_HIT, 0.62, 0.86);
  const stumble = smoothstep(age, 0.615, 0.745);
  const catchPlant = pulse(age, 0.64, 0.79, 1.08);
  const squareUp = pulse(age, 1.03, 1.135, TAIL_WHIP_END);

  // Tangential lateral displacement in defender local -flankSign direction.
  const x = -flankSign * (0.24 * whipOnset + 0.11 * stumble) * rem;
  const y = 0.048 * pulse(age, 0.56, 0.65, 0.79);
  // Mostly tangential force with a modest glancing pushback.
  const z = (-0.1 * whipSnap - 0.045 * stumble) * rem;

  // Torque around +Y spins defender nose toward -flankSign (-yaw); upper-body tilt toward -X is +roll.
  const yaw = -flankSign * (0.64 * whipSnap + 0.34 * stumble) * rem + flankSign * 0.03 * squareUp;
  const roll = flankSign * (0.38 * whipSnap + 0.18 * catchPlant) * rem;
  const pitch = (-0.14 * whipSnap + 0.2 * catchPlant - 0.08 * squareUp);

  // Head whiplash trails the torso snap by ~20ms.
  const headLag = pulse(age, TAIL_WHIP_HIT + 0.02, 0.645, 0.9);
  const headYaw = -flankSign * 0.46 * headLag;
  const headRoll = flankSign * 0.24 * headLag;
  const headPitch = -0.18 * whipSnap - 0.08 * catchPlant;

  const sy = 1 - 0.15 * whipSnap - 0.11 * catchPlant - 0.05 * squareUp;
  const zStretch = 1 - 0.07 * whipSnap + 0.04 * catchPlant;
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
    actionArmL: -0.46 * catchPlant + flankSign * 0.52 * whipSnap,
    actionArmR: -0.46 * catchPlant - flankSign * 0.52 * whipSnap,
    actionFrontLeg: -0.46 * catchPlant,
    actionBackLeg: 0.3 * whipSnap + 0.2 * catchPlant,
    actionWing: 0.68 * whipSnap + 0.36 * catchPlant,
  };
}
