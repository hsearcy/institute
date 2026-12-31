import { MathUtils } from "three";
import {
  neutralRangedCasterPose,
  neutralRangedDefenderPose,
  type RangedBlurSample,
  type RangedCasterPose,
  type RangedDefenderPose,
  type RangedFoleyCue,
  type RangedSpellProfile,
  type RangedStepCue,
} from "./RangedStrike";

const { clamp, smoothstep } = MathUtils;
const PI = Math.PI;

export type RangedFrostAstralKind =
  | "frost"
  | "iceburst"
  | "starlight_horn"
  | "starlight"
  | "dragonbreath"
  | "cometburst";

export const RANGED_FROST_ASTRAL_KINDS: readonly RangedFrostAstralKind[] = [
  "frost",
  "iceburst",
  "starlight_horn",
  "starlight",
  "dragonbreath",
  "cometburst",
] as const;

const MAX_BLUR_STRENGTH = 0.65;

function pulse(t: number, a: number, b: number, c: number): number {
  return smoothstep(t, a, b) * (1 - smoothstep(t, b, c));
}

function plateau(t: number, a: number, b: number, c: number, d: number): number {
  return smoothstep(t, a, b) * (1 - smoothstep(t, c, d));
}

/**
 * Exact volume-preserving squash & stretch (sx * sy * sz === 1 within double precision).
 * `zBias > 1` elongates along the target axis (`sz`); `zBias < 1` widens laterally (`sx`).
 */
function volumeScale(
  sy: number,
  zBias = 1,
): { sx: number; sy: number; sz: number } {
  const safeSy = clamp(sy, 0.58, 1.38);
  const safeBias = clamp(zBias, 0.72, 1.38);
  const invRoot = 1 / Math.sqrt(safeSy);
  const rootBias = Math.sqrt(safeBias);
  return {
    sx: invRoot / rootBias,
    sy: safeSy,
    sz: invRoot * rootBias,
  };
}

function zeroBlur(): RangedBlurSample {
  return { strength: 0, dirX: 0, dirY: 0, radial: 0 };
}

function makeBlur(
  strength: number,
  dirX: number,
  dirY: number,
  radial: number,
): RangedBlurSample {
  const safeStrength = clamp(strength, 0, MAX_BLUR_STRENGTH);
  if (safeStrength <= 1e-5) return zeroBlur();
  return {
    strength: safeStrength,
    dirX: clamp(dirX, -1, 1),
    dirY: clamp(dirY, -1, 1),
    radial: clamp(radial, 0, 1),
  };
}

// Uneven 2-step smooth return fraction in [0, 1].
function twoStepReturn(
  t: number,
  start: number,
  mid1End: number,
  mid2Start: number,
  end: number,
  w1 = 0.56,
): number {
  if (t <= start) return 0;
  if (t >= end) return 1;
  return (
    w1 * smoothstep(t, start, mid1End) +
    (1 - w1) * smoothstep(t, mid2Start, end)
  );
}

// Uneven 3-step smooth return fraction in [0, 1].
function threeStepReturn(
  t: number,
  start: number,
  s1End: number,
  s2Start: number,
  s2End: number,
  s3Start: number,
  end: number,
  w1 = 0.34,
  w2 = 0.39,
): number {
  if (t <= start) return 0;
  if (t >= end) return 1;
  const w3 = 1 - w1 - w2;
  return (
    w1 * smoothstep(t, start, s1End) +
    w2 * smoothstep(t, s2Start, s2End) +
    w3 * smoothstep(t, s3Start, end)
  );
}

// ---------------------------------------------------------------------------
// 1. FROST: Crisp icy inhale + low aimed sight-line crouch -> razor-sharp
//    lance snap-release -> chilling snap-back + brittle freeze-shudder tremor
// ---------------------------------------------------------------------------

const FROST_RELEASE = 0.28;
const FROST_IMPACT = 0.84;
const FROST_CASTER_END = 1.16;
const FROST_END = 1.48;

const FROST_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.06, phase: "charge", intensity: 0.72 },
  { id: 2, time: FROST_RELEASE, phase: "release", intensity: 0.92 },
  { id: 3, time: 0.37, phase: "volley", beat: 1, intensity: 0.62 },
  { id: 4, time: FROST_IMPACT, phase: "impact", intensity: 0.95 },
  { id: 5, time: 1.06, phase: "aftermath", intensity: 0.56 },
];

const FROST_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.27, target: "caster", intensity: 0.76, kind: "launch" },
  { id: 2, time: 0.86, target: "caster", intensity: 0.42, kind: "stride" },
  { id: 3, time: 1.10, target: "caster", intensity: 0.38, kind: "stride" },
  { id: 4, time: 0.90, target: "defender", intensity: 0.68, kind: "skid" },
  { id: 5, time: 1.38, target: "defender", intensity: 0.40, kind: "stride" },
];

function frostCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= FROST_CASTER_END) {
    return neutralRangedCasterPose();
  }

  const inhale = pulse(age, 0.0, 0.085, 0.17);
  const crouch = plateau(age, 0.08, 0.17, 0.23, 0.29);
  const snap = pulse(age, 0.235, 0.295, 0.42);
  const hold = plateau(age, 0.29, 0.38, 0.64, 0.76);
  const ret = twoStepReturn(age, 0.68, 0.94, 0.89, 1.15, 0.57);
  const backEnv = plateau(age, 0.68, 0.75, 1.06, 1.15);
  const frontPlant = pulse(age, 0.32, 0.37, 0.46);
  const finalPlant = pulse(age, 1.05, 1.10, 1.155);

  const forwardHold = (0.31 * snap + 0.19 * hold) * (1 - ret);
  const z = -0.10 * inhale - 0.17 * crouch + forwardHold;
  const stepLift = 0.032 * Math.sin(PI * 2 * ret) ** 2 * backEnv;
  const y = Math.max(0, 0.055 * pulse(age, 0.245, 0.295, 0.355) + stepLift);
  const x = 0.024 * Math.sin(PI * 2 * ret) * backEnv;

  const sy =
    1 +
    0.075 * inhale -
    0.165 * crouch +
    0.095 * snap -
    0.04 * frontPlant -
    0.045 * finalPlant;
  const zBias = 1 - 0.04 * inhale + 0.10 * crouch + 0.18 * snap + 0.04 * hold;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    -0.11 * inhale +
    0.27 * crouch +
    0.10 * snap -
    0.07 * hold -
    0.08 * backEnv +
    0.05 * finalPlant;
  const yaw =
    -0.17 * crouch +
    0.21 * snap +
    0.07 * hold +
    0.09 * Math.cos(PI * 2 * ret) * backEnv;
  const roll = -0.07 * crouch + 0.06 * snap + 0.05 * Math.sin(PI * 2 * ret) * backEnv;

  const headPitch =
    -0.14 * inhale + 0.23 * crouch - 0.08 * snap - 0.04 * hold + 0.04 * backEnv;
  const headYaw = 0.15 * crouch - 0.14 * snap - 0.06 * Math.cos(PI * 2 * ret) * backEnv;
  const headRoll = -0.45 * roll;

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
    armL: -0.34 * inhale + 0.42 * crouch - 0.84 * snap - 0.22 * hold,
    armR: -0.38 * inhale + 0.56 * crouch - 1.12 * snap - 0.30 * hold,
    wing: 0.48 * inhale + 0.44 * crouch - 0.94 * snap - 0.18 * hold,
    frontLeg: 0.36 * crouch - 0.48 * snap - 0.20 * hold,
    backLeg: -0.42 * crouch + 0.58 * snap + 0.18 * hold,
    landBounce: clamp(0.58 * frontPlant + 0.42 * finalPlant, 0, 1),
  };
}

function frostDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= FROST_IMPACT || age >= FROST_END) {
    return neutralRangedDefenderPose();
  }

  const q = age - FROST_IMPACT; // 0 .. 0.64s
  const dur = FROST_END - FROST_IMPACT;
  const snapBack = pulse(q, 0.0, 0.065, 0.18);
  const freezeHold = plateau(q, 0.055, 0.12, 0.31, 0.40);
  const shiverEnv = plateau(q, 0.09, 0.14, 0.31, 0.39);
  const thawShake = pulse(q, 0.33, 0.41, 0.51);
  const ret = twoStepReturn(q, 0.37, 0.53, 0.49, dur - 0.01, 0.55);
  const retEnv = plateau(q, 0.37, 0.43, dur - 0.08, dur - 0.008);
  const skidPlant = pulse(q, 0.04, 0.095, 0.19);
  const finalPlant = pulse(q, dur - 0.13, dur - 0.07, dur - 0.01);

  // Crisp pushback that holds stiff during freeze tremor, then steps cleanly back to 0.
  const knockMag = smoothstep(q, 0.0, 0.085) * (1 - ret);
  const z = -0.26 * knockMag;
  const x =
    0.022 * Math.sin(q * 58) * shiverEnv +
    0.028 * Math.sin(q * 24) * thawShake +
    0.022 * Math.sin(PI * 2 * ret) * retEnv;
  const y = Math.max(
    0,
    0.024 * thawShake + 0.03 * Math.sin(PI * 2 * ret) ** 2 * retEnv,
  );

  const sy =
    1 -
    0.10 * snapBack -
    0.08 * freezeHold +
    0.055 * thawShake -
    0.05 * finalPlant;
  const zBias = 1 - 0.12 * snapBack - 0.05 * freezeHold + 0.04 * thawShake;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    -0.34 * snapBack -
    0.11 * freezeHold +
    0.16 * thawShake +
    0.09 * retEnv -
    0.04 * finalPlant;
  const yaw =
    0.18 * snapBack +
    0.06 * Math.sin(q * 50) * shiverEnv -
    0.18 * Math.sin((q - 0.33) * 32) * thawShake +
    0.08 * Math.cos(PI * 2 * ret) * retEnv;
  const roll =
    0.12 * snapBack +
    0.075 * Math.sin(q * 54) * shiverEnv -
    0.11 * Math.sin((q - 0.33) * 32) * thawShake +
    0.05 * Math.sin(PI * 2 * ret) * retEnv;

  const headPitch = -0.38 * pulse(q, 0.015, 0.085, 0.22) - 0.08 * freezeHold + 0.12 * thawShake;
  const headYaw = -0.14 * snapBack + 0.07 * Math.cos(q * 54) * shiverEnv + 0.14 * thawShake;
  const headRoll = -0.09 * snapBack + 0.085 * Math.sin(q * 58 + 0.7) * shiverEnv;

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
    armL: -0.88 * snapBack + 0.28 * freezeHold - 0.42 * thawShake,
    armR: -0.72 * snapBack + 0.28 * freezeHold + 0.36 * thawShake,
    wing: 0.74 * snapBack + 0.22 * shiverEnv + 0.48 * thawShake,
    frontLeg: 0.32 * snapBack - 0.24 * freezeHold + 0.16 * thawShake,
    backLeg: -0.28 * snapBack + 0.26 * freezeHold - 0.18 * thawShake,
    landBounce: clamp(0.62 * skidPlant + 0.44 * finalPlant, 0, 1),
  };
}

function frostBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= FROST_END) return zeroBlur();
  const launch = pulse(age, 0.24, 0.29, 0.39);
  const shatter = pulse(age, 0.80, 0.85, 0.96);
  const strength = 0.38 * launch + 0.46 * shatter;
  const dirX = 0.88 * launch + 0.82 * shatter;
  const dirY = 0.08 * launch - 0.10 * shatter;
  const radial = 0.14 * launch + 0.28 * shatter;
  return makeBlur(strength, dirX, dirY, radial);
}

export const FROST_PROFILE: RangedSpellProfile = {
  kind: "frost",
  releaseAt: FROST_RELEASE,
  impactAt: FROST_IMPACT,
  casterEnd: FROST_CASTER_END,
  end: FROST_END,
  foleyCues: FROST_FOLEY,
  stepCues: FROST_STEPS,
  casterPose: frostCasterPose,
  defenderPose: frostDefenderPose,
  blur: frostBlur,
};

// ---------------------------------------------------------------------------
// 2. ICEBURST: Elevated frost-call rear-up -> heavy glacial slam ->
//    defender compressed & locked in crystalline shudder -> shake loose
// ---------------------------------------------------------------------------

const ICEBURST_RELEASE = 0.38;
const ICEBURST_IMPACT = 0.94;
const ICEBURST_CASTER_END = 1.28;
const ICEBURST_END = 1.58;

const ICEBURST_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.08, phase: "charge", intensity: 0.78 },
  { id: 2, time: ICEBURST_RELEASE, phase: "release", intensity: 0.96 },
  { id: 3, time: 0.62, phase: "sustain", intensity: 0.68 },
  { id: 4, time: ICEBURST_IMPACT, phase: "impact", intensity: 1.0 },
  { id: 5, time: 1.30, phase: "aftermath", intensity: 0.62 },
];

const ICEBURST_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.38, target: "caster", intensity: 0.88, kind: "skid" },
  { id: 2, time: 0.96, target: "caster", intensity: 0.48, kind: "stride" },
  { id: 3, time: 1.22, target: "caster", intensity: 0.42, kind: "stride" },
  { id: 4, time: 0.95, target: "defender", intensity: 0.74, kind: "skid" },
  { id: 5, time: 1.34, target: "defender", intensity: 0.52, kind: "launch" },
  { id: 6, time: 1.50, target: "defender", intensity: 0.44, kind: "stride" },
];

function iceburstCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= ICEBURST_CASTER_END) {
    return neutralRangedCasterPose();
  }

  const rearUp = plateau(age, 0.0, 0.14, 0.22, 0.33);
  const slamDrop = smoothstep(age, 0.31, 0.38) * (1 - smoothstep(age, 0.45, 0.64));
  const hold = plateau(age, 0.38, 0.48, 0.72, 0.84);
  const ret = twoStepReturn(age, 0.76, 1.04, 0.98, 1.265, 0.54);
  const backEnv = plateau(age, 0.76, 0.84, 1.18, 1.265);
  const slamBounce = pulse(age, 0.34, 0.385, 0.49);
  const finalPlant = pulse(age, 1.16, 1.22, 1.275);

  const forwardHold = (0.28 * slamDrop + 0.22 * hold) * (1 - ret);
  const z = -0.14 * rearUp + forwardHold;
  const rearLift = 0.16 * pulse(age, 0.03, 0.18, 0.35);
  const stepLift = 0.038 * Math.sin(PI * 2 * ret) ** 2 * backEnv;
  const y = Math.max(0, rearLift + stepLift);
  const x = 0.028 * Math.sin(PI * 2 * ret) * backEnv;

  const sy =
    1 +
    0.165 * rearUp -
    0.26 * slamDrop -
    0.07 * hold -
    0.055 * finalPlant;
  const zBias = 1 - 0.05 * rearUp - 0.04 * slamDrop + 0.03 * hold;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    -0.34 * rearUp +
    0.43 * slamDrop +
    0.13 * hold -
    0.10 * backEnv +
    0.06 * finalPlant;
  const yaw = -0.09 * rearUp + 0.07 * slamDrop + 0.10 * Math.cos(PI * 2 * ret) * backEnv;
  const roll = 0.06 * Math.sin(PI * 2 * ret) * backEnv;

  const headPitch =
    -0.32 * rearUp + 0.34 * slamDrop + 0.08 * hold + 0.06 * backEnv;
  const headYaw = -0.55 * yaw;
  const headRoll = -0.4 * roll;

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
    armL: -1.18 * rearUp + 0.92 * slamDrop + 0.30 * hold,
    armR: -1.18 * rearUp + 0.92 * slamDrop + 0.30 * hold,
    wing: 1.06 * rearUp - 0.98 * slamDrop - 0.24 * hold,
    frontLeg: -0.46 * rearUp + 0.54 * slamDrop + 0.20 * hold,
    backLeg: 0.42 * rearUp - 0.36 * slamDrop - 0.12 * hold,
    landBounce: clamp(0.92 * slamBounce + 0.48 * finalPlant, 0, 1),
  };
}

function iceburstDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= ICEBURST_IMPACT || age >= ICEBURST_END) {
    return neutralRangedDefenderPose();
  }

  const q = age - ICEBURST_IMPACT; // 0 .. 0.64s
  const dur = ICEBURST_END - ICEBURST_IMPACT;
  const crush = smoothstep(q, 0.0, 0.05) * (1 - smoothstep(q, 0.10, 0.20));
  const lockHold = plateau(q, 0.05, 0.12, 0.33, 0.41);
  const shudder = plateau(q, 0.08, 0.14, 0.33, 0.40);
  const breakFree = pulse(q, 0.34, 0.42, 0.52);
  const ret = twoStepReturn(q, 0.42, 0.55, 0.51, dur - 0.01, 0.56);
  const retEnv = plateau(q, 0.42, 0.47, dur - 0.07, dur - 0.008);
  const lockPlant = pulse(q, 0.0, 0.055, 0.16);
  const finalPlant = pulse(q, dur - 0.12, dur - 0.065, dur - 0.01);

  const knockMag = smoothstep(q, 0.0, 0.075) * (1 - ret);
  const z = -0.22 * knockMag;
  const x =
    0.024 * Math.sin(q * 56) * shudder +
    0.032 * Math.sin((q - 0.34) * 28) * breakFree +
    0.024 * Math.sin(PI * 2 * ret) * retEnv;
  const y = Math.max(
    0,
    0.055 * pulse(q, 0.35, 0.42, 0.50) +
      0.032 * Math.sin(PI * 2 * ret) ** 2 * retEnv,
  );

  const sy =
    1 -
    0.22 * crush -
    0.15 * lockHold +
    0.095 * breakFree -
    0.06 * finalPlant;
  const zBias = 1 - 0.08 * crush - 0.05 * lockHold + 0.05 * breakFree;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    0.26 * crush +
    0.16 * lockHold -
    0.20 * breakFree +
    0.09 * retEnv -
    0.05 * finalPlant;
  const yaw =
    0.065 * Math.cos(q * 48) * shudder +
    0.24 * Math.sin((q - 0.34) * 30) * breakFree +
    0.09 * Math.cos(PI * 2 * ret) * retEnv;
  const roll =
    0.08 * Math.sin(q * 52) * shudder -
    0.14 * Math.sin((q - 0.34) * 30) * breakFree +
    0.055 * Math.sin(PI * 2 * ret) * retEnv;

  const headPitch = 0.20 * crush + 0.14 * lockHold - 0.24 * breakFree + 0.06 * retEnv;
  const headYaw = -0.07 * Math.cos(q * 50) * shudder - 0.16 * breakFree;
  const headRoll = 0.09 * Math.sin(q * 56 + 0.5) * shudder;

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
    armL: 0.54 * crush + 0.36 * lockHold - 0.84 * breakFree,
    armR: 0.54 * crush + 0.36 * lockHold - 0.72 * breakFree,
    wing: -0.26 * lockHold + 0.82 * breakFree,
    frontLeg: 0.34 * crush + 0.22 * lockHold - 0.30 * breakFree,
    backLeg: -0.26 * crush - 0.18 * lockHold + 0.26 * breakFree,
    landBounce: clamp(0.80 * lockPlant + 0.48 * finalPlant, 0, 1),
  };
}

function iceburstBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= ICEBURST_END) return zeroBlur();
  const slam = pulse(age, 0.32, 0.385, 0.48);
  const erupt = pulse(age, 0.90, 0.955, 1.08);
  const strength = 0.44 * slam + 0.52 * erupt;
  const dirX = 0.25 * slam + 0.42 * erupt;
  const dirY = -0.88 * slam + 0.36 * erupt;
  const radial = 0.32 * slam + 0.58 * erupt;
  return makeBlur(strength, dirX, dirY, radial);
}

export const ICEBURST_PROFILE: RangedSpellProfile = {
  kind: "iceburst",
  releaseAt: ICEBURST_RELEASE,
  impactAt: ICEBURST_IMPACT,
  casterEnd: ICEBURST_CASTER_END,
  end: ICEBURST_END,
  foleyCues: ICEBURST_FOLEY,
  stepCues: ICEBURST_STEPS,
  casterPose: iceburstCasterPose,
  defenderPose: iceburstDefenderPose,
  blur: iceburstBlur,
};

// ---------------------------------------------------------------------------
// 3. STARLIGHT_HORN: Noble antler/head dip charging radiant energy -> surging
//    forward lunge-beam thrust -> defender pierced straight back + rear-foot plant
// ---------------------------------------------------------------------------

const STARLIGHT_HORN_RELEASE = 0.34;
const STARLIGHT_HORN_IMPACT = 0.90;
const STARLIGHT_HORN_CASTER_END = 1.24;
const STARLIGHT_HORN_END = 1.54;

const STARLIGHT_HORN_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.09, phase: "charge", intensity: 0.76 },
  { id: 2, time: STARLIGHT_HORN_RELEASE, phase: "release", intensity: 0.96 },
  { id: 3, time: 0.58, phase: "sustain", intensity: 0.66 },
  { id: 4, time: STARLIGHT_HORN_IMPACT, phase: "impact", intensity: 0.98 },
  { id: 5, time: 1.14, phase: "aftermath", intensity: 0.50 },
];

const STARLIGHT_HORN_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.31, target: "caster", intensity: 0.82, kind: "launch" },
  { id: 2, time: 0.41, target: "caster", intensity: 0.72, kind: "skid" },
  { id: 3, time: 0.98, target: "caster", intensity: 0.44, kind: "stride" },
  { id: 4, time: 1.19, target: "caster", intensity: 0.38, kind: "stride" },
  { id: 5, time: 0.94, target: "defender", intensity: 0.78, kind: "skid" },
  { id: 6, time: 1.12, target: "defender", intensity: 0.68, kind: "skid" },
  { id: 7, time: 1.46, target: "defender", intensity: 0.42, kind: "stride" },
];

function starlightHornCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= STARLIGHT_HORN_CASTER_END) {
    return neutralRangedCasterPose();
  }

  const dip = plateau(age, 0.0, 0.14, 0.24, 0.32);
  const thrust = pulse(age, 0.28, 0.36, 0.50);
  const brace = plateau(age, 0.36, 0.44, 0.76, 0.88);
  const ret = twoStepReturn(age, 0.80, 1.04, 0.99, 1.23, 0.56);
  const backEnv = plateau(age, 0.80, 0.87, 1.15, 1.23);
  const bracePlant = pulse(age, 0.36, 0.415, 0.51);
  const finalPlant = pulse(age, 1.14, 1.19, 1.235);

  const lungeZ = (0.48 * thrust + 0.38 * brace) * (1 - ret);
  const z = -0.22 * dip + lungeZ;
  const lungeHop = 0.082 * pulse(age, 0.28, 0.34, 0.41);
  const stepLift = 0.044 * Math.sin(PI * 2 * ret) ** 2 * backEnv;
  const y = Math.max(0, lungeHop + stepLift);
  const x = 0.025 * Math.sin(PI * 2 * ret) * backEnv;

  const sy =
    1 -
    0.14 * dip +
    0.13 * thrust -
    0.05 * bracePlant -
    0.045 * finalPlant;
  const zBias = 1 + 0.09 * dip + 0.22 * thrust + 0.07 * brace;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    0.25 * dip -
    0.22 * thrust -
    0.15 * brace -
    0.09 * backEnv +
    0.05 * finalPlant;
  const yaw =
    -0.15 * dip +
    0.16 * thrust +
    0.06 * brace +
    0.10 * Math.cos(PI * 2 * ret) * backEnv;
  const roll = -0.07 * dip + 0.07 * thrust + 0.055 * Math.sin(PI * 2 * ret) * backEnv;

  // Noble deep antler dip charging radiant energy, snapping proudly up through the lunge beam!
  const headPitch =
    0.52 * dip - 0.32 * thrust - 0.16 * brace + 0.05 * backEnv;
  const headYaw = 0.12 * dip - 0.12 * thrust - 0.06 * Math.cos(PI * 2 * ret) * backEnv;
  const headRoll = -0.45 * roll;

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
    armL: 0.44 * dip - 0.96 * thrust - 0.28 * brace,
    armR: 0.44 * dip - 1.04 * thrust - 0.28 * brace,
    wing: 0.42 * dip + 0.86 * thrust + 0.24 * brace,
    frontLeg: 0.34 * dip - 0.56 * thrust - 0.26 * brace,
    backLeg: -0.46 * dip + 0.68 * thrust + 0.24 * brace,
    landBounce: clamp(0.72 * bracePlant + 0.46 * finalPlant, 0, 1),
  };
}

function starlightHornDefenderPose(age: number): RangedDefenderPose {
  if (
    !Number.isFinite(age) ||
    age <= STARLIGHT_HORN_IMPACT ||
    age >= STARLIGHT_HORN_END
  ) {
    return neutralRangedDefenderPose();
  }

  const q = age - STARLIGHT_HORN_IMPACT; // 0 .. 0.64s
  const dur = STARLIGHT_HORN_END - STARLIGHT_HORN_IMPACT;
  const pierce = pulse(q, 0.0, 0.08, 0.22);
  const rearPlant = pulse(q, 0.14, 0.23, 0.39);
  const ret = twoStepReturn(q, 0.34, 0.51, 0.47, dur - 0.01, 0.54);
  const retEnv = plateau(q, 0.34, 0.40, dur - 0.07, dur - 0.008);
  const skidCue = pulse(q, 0.02, 0.07, 0.16);
  const finalPlant = pulse(q, dur - 0.12, dur - 0.065, dur - 0.01);

  // Pierced straight back by beam momentum, then caught cleanly on a crisp staggered rear-foot plant.
  const shove =
    (0.38 * smoothstep(q, 0.0, 0.14) + 0.06 * smoothstep(q, 0.12, 0.24)) *
    (1 - ret);
  const z = -shove;
  const x = 0.045 * rearPlant + 0.026 * Math.sin(PI * 2 * ret) * retEnv;
  const y = Math.max(
    0,
    0.032 * pulse(q, 0.02, 0.07, 0.14) +
      0.036 * Math.sin(PI * 2 * ret) ** 2 * retEnv,
  );

  const sy =
    1 +
    0.085 * pierce -
    0.155 * rearPlant -
    0.05 * finalPlant;
  const zBias = 1 - 0.21 * pierce + 0.05 * rearPlant;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    -0.44 * pierce +
    0.25 * rearPlant +
    0.08 * retEnv -
    0.04 * finalPlant;
  const yaw =
    0.14 * pierce +
    0.22 * rearPlant +
    0.09 * Math.cos(PI * 2 * ret) * retEnv;
  const roll =
    0.10 * pierce -
    0.15 * rearPlant +
    0.055 * Math.sin(PI * 2 * ret) * retEnv;

  const headPitch =
    -0.48 * pulse(q, 0.018, 0.095, 0.25) + 0.18 * rearPlant + 0.04 * retEnv;
  const headYaw = -0.18 * rearPlant - 0.06 * Math.cos(PI * 2 * ret) * retEnv;
  const headRoll = -0.10 * pierce + 0.11 * rearPlant;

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
    armL: -1.08 * pierce + 0.44 * rearPlant,
    armR: -1.02 * pierce - 0.48 * rearPlant,
    wing: 0.88 * pierce + 0.34 * rearPlant,
    frontLeg: 0.42 * pierce - 0.38 * rearPlant,
    backLeg: -0.34 * pierce + 0.58 * rearPlant,
    landBounce: clamp(0.46 * skidCue + 0.82 * rearPlant + 0.42 * finalPlant, 0, 1),
  };
}

function starlightHornBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= STARLIGHT_HORN_END) {
    return zeroBlur();
  }
  const lunge = pulse(age, 0.29, 0.355, 0.46);
  const pierce = pulse(age, 0.86, 0.915, 1.03);
  const strength = 0.48 * lunge + 0.50 * pierce;
  const dirX = 0.94 * lunge + 0.90 * pierce;
  const dirY = 0.14 * lunge + 0.06 * pierce;
  const radial = 0.22 * lunge + 0.36 * pierce;
  return makeBlur(strength, dirX, dirY, radial);
}

export const STARLIGHT_HORN_PROFILE: RangedSpellProfile = {
  kind: "starlight_horn",
  releaseAt: STARLIGHT_HORN_RELEASE,
  impactAt: STARLIGHT_HORN_IMPACT,
  casterEnd: STARLIGHT_HORN_CASTER_END,
  end: STARLIGHT_HORN_END,
  foleyCues: STARLIGHT_HORN_FOLEY,
  stepCues: STARLIGHT_HORN_STEPS,
  casterPose: starlightHornCasterPose,
  defenderPose: starlightHornDefenderPose,
  blur: starlightHornBlur,
};

// ---------------------------------------------------------------------------
// 4. STARLIGHT: Graceful skyward celestial summon (stretched tall, luminous poise)
//    -> serene beat pause -> cascading starfall descent -> rhythmic radiant ripples
// ---------------------------------------------------------------------------

const STARLIGHT_RELEASE = 0.40;
const STARLIGHT_SUB_1 = 0.82;
const STARLIGHT_SUB_2 = 0.89;
const STARLIGHT_IMPACT = 0.96;
const STARLIGHT_CASTER_END = 1.28;
const STARLIGHT_END = 1.60;

const STARLIGHT_SUB_BEATS: readonly number[] = [
  STARLIGHT_SUB_1,
  STARLIGHT_SUB_2,
];

const STARLIGHT_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.08, phase: "charge", intensity: 0.74 },
  { id: 2, time: STARLIGHT_RELEASE, phase: "release", intensity: 0.86 },
  { id: 3, time: STARLIGHT_SUB_1, phase: "volley", beat: 1, intensity: 0.64 },
  { id: 4, time: STARLIGHT_SUB_2, phase: "volley", beat: 2, intensity: 0.76 },
  { id: 5, time: STARLIGHT_IMPACT, phase: "impact", beat: 3, intensity: 0.96 },
  { id: 6, time: 1.22, phase: "aftermath", intensity: 0.52 },
];

const STARLIGHT_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.12, target: "caster", intensity: 0.48, kind: "launch" },
  { id: 2, time: 0.49, target: "caster", intensity: 0.44, kind: "stride" },
  { id: 3, time: 1.21, target: "caster", intensity: 0.34, kind: "stride" },
  { id: 4, time: 0.98, target: "defender", intensity: 0.64, kind: "skid" },
  { id: 5, time: 1.50, target: "defender", intensity: 0.38, kind: "stride" },
];

function starlightCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= STARLIGHT_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Graceful skyward summon rises by 0.22s and holds a serene beat pause through 0.34s.
  const summonPoise = plateau(age, 0.0, 0.20, 0.33, 0.44);
  const beckon = pulse(age, 0.35, 0.44, 0.60);
  const watch = plateau(age, 0.46, 0.56, 0.92, 1.04);
  const ret = twoStepReturn(age, 0.95, 1.14, 1.09, 1.27, 0.55);
  const backEnv = plateau(age, 0.95, 1.01, 1.20, 1.27);
  const softTouch = pulse(age, 0.45, 0.50, 0.58);
  const finalPlant = pulse(age, 1.16, 1.21, 1.27);

  const forward = (0.16 * beckon + 0.13 * watch) * (1 - ret);
  const z = -0.07 * summonPoise + forward;
  const hoverLift =
    (0.145 + 0.012 * Math.sin((age - 0.18) * 14)) *
    plateau(age, 0.03, 0.20, 0.34, 0.48);
  const stepLift = 0.028 * Math.sin(PI * 2 * ret) ** 2 * backEnv;
  const y = Math.max(0, hoverLift + stepLift);
  const x =
    0.022 * Math.sin(age * 9) * watch +
    0.02 * Math.sin(PI * 2 * ret) * backEnv;

  const sy =
    1 +
    0.18 * summonPoise -
    0.09 * softTouch +
    0.03 * watch -
    0.035 * finalPlant;
  const zBias = 1 - 0.06 * summonPoise + 0.07 * beckon;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    -0.25 * summonPoise +
    0.22 * beckon -
    0.05 * watch -
    0.06 * backEnv +
    0.04 * finalPlant;
  const yaw =
    0.09 * Math.sin(age * 7.5) * summonPoise +
    0.12 * beckon +
    0.07 * Math.cos(PI * 2 * ret) * backEnv;
  const roll =
    0.07 * Math.sin(age * 7.5) * summonPoise -
    0.08 * beckon +
    0.045 * Math.sin(PI * 2 * ret) * backEnv;

  const headPitch = -0.38 * summonPoise + 0.16 * beckon - 0.09 * watch;
  const headYaw = -0.5 * yaw;
  const headRoll = -0.45 * roll;

  // Alternating sweeping beckon arms to sell cascading starfall choreography.
  const beckonL = pulse(age, 0.34, 0.42, 0.56);
  const beckonR = pulse(age, 0.38, 0.47, 0.62);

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
    armL: -1.16 * summonPoise + 0.72 * beckonL - 0.16 * watch,
    armR: -1.16 * summonPoise + 0.78 * beckonR - 0.16 * watch,
    wing: 1.08 * summonPoise - 0.62 * beckon + 0.22 * watch,
    frontLeg: -0.34 * summonPoise + 0.28 * softTouch,
    backLeg: 0.30 * summonPoise - 0.22 * softTouch,
    landBounce: clamp(0.48 * softTouch + 0.36 * finalPlant, 0, 1),
  };
}

function starlightDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= STARLIGHT_SUB_1 || age >= STARLIGHT_END) {
    return neutralRangedDefenderPose();
  }

  // Rhythmic overhead radiant ripples: gentle sub-beat 1 (0.82s), sub-beat 2 (0.89s), primary slam (0.96s).
  const rip1 = pulse(age, STARLIGHT_SUB_1, STARLIGHT_SUB_1 + 0.04, STARLIGHT_SUB_1 + 0.12);
  const rip2 = pulse(age, STARLIGHT_SUB_2, STARLIGHT_SUB_2 + 0.04, STARLIGHT_SUB_2 + 0.13);
  const slam = pulse(age, STARLIGHT_IMPACT, STARLIGHT_IMPACT + 0.055, STARLIGHT_IMPACT + 0.22);
  const rebound = pulse(age, STARLIGHT_IMPACT + 0.12, STARLIGHT_IMPACT + 0.23, STARLIGHT_IMPACT + 0.40);

  const ret = twoStepReturn(age, 1.24, 1.44, 1.39, STARLIGHT_END - 0.01, 0.55);
  const retEnv = plateau(age, 1.24, 1.30, STARLIGHT_END - 0.07, STARLIGHT_END - 0.008);
  const bracePlant = pulse(age, STARLIGHT_IMPACT, STARLIGHT_IMPACT + 0.06, STARLIGHT_IMPACT + 0.19);
  const finalPlant = pulse(age, STARLIGHT_END - 0.12, STARLIGHT_END - 0.065, STARLIGHT_END - 0.01);

  const stepBack =
    (0.08 * smoothstep(age, STARLIGHT_SUB_1, STARLIGHT_SUB_1 + 0.05) +
      0.08 * smoothstep(age, STARLIGHT_SUB_2, STARLIGHT_SUB_2 + 0.05) +
      0.13 * smoothstep(age, STARLIGHT_IMPACT, STARLIGHT_IMPACT + 0.08)) *
    (1 - ret);
  const z = -stepBack;
  const x =
    -0.032 * rip1 +
    0.042 * rip2 -
    0.035 * rebound +
    0.025 * Math.sin(PI * 2 * ret) * retEnv;
  const y = Math.max(
    0,
    0.042 * pulse(age, STARLIGHT_IMPACT + 0.11, STARLIGHT_IMPACT + 0.20, STARLIGHT_IMPACT + 0.30) +
      0.032 * Math.sin(PI * 2 * ret) ** 2 * retEnv,
  );

  const sy =
    1 -
    0.08 * rip1 -
    0.11 * rip2 -
    0.20 * slam +
    0.07 * rebound -
    0.05 * finalPlant;
  const zBias = 1 - 0.04 * rip1 - 0.05 * rip2 - 0.06 * slam + 0.04 * rebound;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    0.12 * rip1 +
    0.16 * rip2 +
    0.26 * slam -
    0.20 * rebound +
    0.08 * retEnv -
    0.04 * finalPlant;
  const yaw =
    -0.15 * rip1 +
    0.19 * rip2 -
    0.12 * slam +
    0.14 * rebound +
    0.08 * Math.cos(PI * 2 * ret) * retEnv;
  const roll =
    0.11 * rip1 -
    0.14 * rip2 +
    0.10 * slam -
    0.10 * rebound +
    0.05 * Math.sin(PI * 2 * ret) * retEnv;

  const headPitch =
    0.14 * rip1 + 0.18 * rip2 + 0.24 * slam - 0.24 * rebound + 0.05 * retEnv;
  const headYaw = 0.12 * rip1 - 0.15 * rip2 + 0.10 * rebound;
  const headRoll = -0.5 * roll;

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
    armL: -0.42 * rip1 + 0.24 * rip2 - 0.92 * slam + 0.36 * rebound,
    armR: 0.24 * rip1 - 0.50 * rip2 - 0.84 * slam - 0.32 * rebound,
    wing: 0.36 * rip1 + 0.46 * rip2 + 0.84 * slam + 0.26 * rebound,
    frontLeg: 0.18 * rip1 + 0.22 * rip2 + 0.34 * slam - 0.28 * rebound,
    backLeg: -0.14 * rip1 - 0.18 * rip2 - 0.26 * slam + 0.26 * rebound,
    landBounce: clamp(0.76 * bracePlant + 0.40 * finalPlant, 0, 1),
  };
}

function starlightBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= STARLIGHT_END) {
    return zeroBlur();
  }
  const summon = pulse(age, 0.14, 0.22, 0.32);
  const cascade =
    0.26 * pulse(age, 0.78, 0.83, 0.90) +
    0.34 * pulse(age, 0.85, 0.90, 0.97) +
    0.46 * pulse(age, 0.91, 0.965, 1.08);
  const strength = 0.22 * summon + cascade;
  const dirX = 0.14 * cascade;
  const dirY = 0.82 * summon - 0.88 * Math.min(1, cascade * 2.1);
  const radial = 0.24 * summon + 0.44 * Math.min(1, cascade * 2.0);
  return makeBlur(strength, dirX, dirY, radial);
}

export const STARLIGHT_PROFILE: RangedSpellProfile = {
  kind: "starlight",
  releaseAt: STARLIGHT_RELEASE,
  impactAt: STARLIGHT_IMPACT,
  subBeats: STARLIGHT_SUB_BEATS,
  casterEnd: STARLIGHT_CASTER_END,
  end: STARLIGHT_END,
  foleyCues: STARLIGHT_FOLEY,
  stepCues: STARLIGHT_STEPS,
  casterPose: starlightCasterPose,
  defenderPose: starlightDefenderPose,
  blur: starlightBlur,
};

// ---------------------------------------------------------------------------
// 5. DRAGONBREATH: Deep draconic chest-swell inhale -> braced wide stance
//    unleashing heavy sustained breath beam with continuous pushback recoil
//    tremor -> defender braced & driven backward then catches balance cleanly
// ---------------------------------------------------------------------------

const DRAGONBREATH_RELEASE = 0.36;
const DRAGONBREATH_IMPACT = 0.92;
const DRAGONBREATH_SUSTAIN_END = 1.12;
const DRAGONBREATH_CASTER_END = 1.38;
const DRAGONBREATH_END = 1.66;

const DRAGONBREATH_SUB_BEATS: readonly number[] = [1.02, DRAGONBREATH_SUSTAIN_END];

const DRAGONBREATH_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.06, phase: "charge", intensity: 0.86 },
  { id: 2, time: DRAGONBREATH_RELEASE, phase: "release", intensity: 0.98 },
  { id: 3, time: 0.66, phase: "sustain", beat: 1, intensity: 0.84 },
  { id: 4, time: DRAGONBREATH_IMPACT, phase: "impact", beat: 2, intensity: 1.0 },
  { id: 5, time: 1.08, phase: "sustain", beat: 3, intensity: 0.88 },
  { id: 6, time: 1.24, phase: "aftermath", intensity: 0.58 },
];

const DRAGONBREATH_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.38, target: "caster", intensity: 0.84, kind: "skid" },
  { id: 2, time: 0.86, target: "caster", intensity: 0.56, kind: "skid" },
  { id: 3, time: 1.32, target: "caster", intensity: 0.42, kind: "stride" },
  { id: 4, time: 0.96, target: "defender", intensity: 0.82, kind: "skid" },
  { id: 5, time: 1.14, target: "defender", intensity: 0.72, kind: "skid" },
  { id: 6, time: 1.44, target: "defender", intensity: 0.46, kind: "stride" },
  { id: 7, time: 1.60, target: "defender", intensity: 0.42, kind: "stride" },
];

function dragonbreathCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= DRAGONBREATH_CASTER_END) {
    return neutralRangedCasterPose();
  }

  const inhale = plateau(age, 0.0, 0.16, 0.27, 0.35);
  const burst = pulse(age, 0.31, 0.38, 0.50);
  const sustain = plateau(age, 0.35, 0.44, DRAGONBREATH_SUSTAIN_END, 1.22);
  const exhale = pulse(age, 1.10, 1.18, 1.28);
  const ret = twoStepReturn(age, 1.14, 1.28, 1.23, 1.37, 0.55);
  const backEnv = plateau(age, 1.14, 1.20, 1.31, 1.37);
  const stancePlant = pulse(age, 0.34, 0.39, 0.49);
  const finalPlant = pulse(age, 1.27, 1.32, 1.37);

  // Continuous recoil drift backward across sustained beam pressure.
  const recoilDrift = smoothstep(age, 0.42, DRAGONBREATH_SUSTAIN_END);
  const beamZ = (0.21 * burst + (0.16 - 0.30 * recoilDrift) * sustain) * (1 - ret);
  const z = -0.24 * inhale + beamZ;
  const inhaleLift = 0.062 * pulse(age, 0.04, 0.20, 0.34);
  const stepLift = 0.036 * Math.sin(PI * 2 * ret) ** 2 * backEnv;
  const y = Math.max(0, inhaleLift + stepLift);
  const x =
    0.018 * Math.sin(age * 42) * sustain +
    0.024 * Math.sin(PI * 2 * ret) * backEnv;

  const tremorSy = 0.024 * Math.sin(age * 36) * sustain;
  const sy =
    1 +
    0.19 * inhale -
    0.14 * burst -
    0.13 * sustain +
    tremorSy +
    0.05 * exhale -
    0.05 * finalPlant;
  const zBias = 1 - 0.10 * inhale - 0.12 * sustain + 0.06 * burst;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    -0.34 * inhale +
    0.27 * burst +
    0.21 * sustain +
    0.045 * Math.sin(age * 46) * sustain -
    0.10 * exhale +
    0.05 * finalPlant;
  const yaw =
    0.065 * Math.sin((age - 0.36) * 14) * sustain +
    0.09 * Math.cos(PI * 2 * ret) * backEnv;
  const roll =
    0.048 * Math.sin(age * 38) * sustain +
    0.05 * Math.sin(PI * 2 * ret) * backEnv;

  const headPitch =
    -0.44 * inhale +
    0.18 * burst +
    0.15 * sustain +
    0.05 * Math.sin(age * 46 + 0.6) * sustain -
    0.12 * exhale;
  const headYaw = 0.09 * Math.sin((age - 0.36) * 14) * sustain - 0.06 * backEnv;
  const headRoll = -0.4 * roll;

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
    armL: -0.96 * inhale + 0.42 * burst + 0.32 * sustain,
    armR: -0.96 * inhale + 0.42 * burst + 0.32 * sustain,
    wing: 1.18 * inhale - 0.88 * sustain + 0.28 * exhale,
    frontLeg: -0.32 * inhale - 0.62 * sustain,
    backLeg: -0.52 * inhale + 0.62 * sustain,
    landBounce: clamp(0.78 * stancePlant + 0.32 * sustain + 0.44 * finalPlant, 0, 1),
  };
}

function dragonbreathDefenderPose(age: number): RangedDefenderPose {
  if (
    !Number.isFinite(age) ||
    age <= DRAGONBREATH_IMPACT ||
    age >= DRAGONBREATH_END
  ) {
    return neutralRangedDefenderPose();
  }

  const q = age - DRAGONBREATH_IMPACT; // 0 .. 0.74s
  const dur = DRAGONBREATH_END - DRAGONBREATH_IMPACT;
  // Sustained beam pressure through 1.12s (q = 0..0.20s), easing cleanly into balance catch.
  const beamPush = plateau(q, 0.0, 0.055, 0.21, 0.29);
  const catchBal = pulse(q, 0.23, 0.32, 0.46);
  const ret = threeStepReturn(q, 0.39, 0.53, 0.50, 0.64, 0.60, dur - 0.01, 0.33, 0.39);
  const retEnv = plateau(q, 0.39, 0.45, dur - 0.07, dur - 0.008);
  const braceSkid = plateau(q, 0.02, 0.07, 0.19, 0.28);
  const finalPlant = pulse(q, dur - 0.12, dur - 0.065, dur - 0.01);

  // Continuously driven backward during sustained beam thrust, then cleanly walks home.
  const pushDepth =
    (0.24 * smoothstep(q, 0.0, 0.09) + 0.22 * smoothstep(q, 0.07, 0.23)) *
    (1 - ret);
  const z = -pushDepth;
  const x =
    0.026 * Math.sin(q * 48) * beamPush +
    0.030 * Math.sin(PI * 3 * ret) * retEnv;
  const y = Math.max(0, 0.038 * Math.sin(PI * 3 * ret) ** 2 * retEnv);

  const sy =
    1 -
    0.16 * beamPush -
    0.11 * catchBal -
    0.05 * finalPlant;
  const zBias = 1 - 0.12 * beamPush + 0.06 * catchBal;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    -0.33 * beamPush +
    0.23 * catchBal +
    0.09 * retEnv -
    0.04 * finalPlant;
  const yaw =
    0.14 * Math.sin(q * 16) * beamPush -
    0.15 * catchBal +
    0.10 * Math.cos(PI * 3 * ret) * retEnv;
  const roll =
    0.08 * Math.sin(q * 44) * beamPush +
    0.10 * catchBal +
    0.06 * Math.sin(PI * 3 * ret) * retEnv;

  const headPitch = -0.32 * beamPush + 0.18 * catchBal + 0.05 * retEnv;
  const headYaw = -0.10 * Math.sin(q * 16) * beamPush + 0.12 * catchBal;
  const headRoll = -0.07 * Math.sin(q * 44 + 0.4) * beamPush;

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
    armL: -0.95 * beamPush + 0.40 * catchBal,
    armR: -0.95 * beamPush - 0.34 * catchBal,
    wing: 0.88 * beamPush + 0.30 * catchBal,
    frontLeg: -0.52 * beamPush + 0.36 * catchBal,
    backLeg: 0.58 * beamPush - 0.28 * catchBal,
    landBounce: clamp(0.66 * braceSkid + 0.68 * catchBal + 0.42 * finalPlant, 0, 1),
  };
}

function dragonbreathBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= DRAGONBREATH_END) {
    return zeroBlur();
  }
  const unleash = pulse(age, 0.32, 0.38, 0.50);
  const beamPressure = plateau(age, 0.87, 0.93, DRAGONBREATH_SUSTAIN_END, 1.22);
  const strength = 0.42 * unleash + 0.54 * beamPressure;
  const dirX = 0.88 * unleash + 0.92 * beamPressure;
  const dirY = 0.06 * unleash + 0.05 * beamPressure;
  const radial = 0.26 * unleash + 0.34 * beamPressure;
  return makeBlur(strength, dirX, dirY, radial);
}

export const DRAGONBREATH_PROFILE: RangedSpellProfile = {
  kind: "dragonbreath",
  releaseAt: DRAGONBREATH_RELEASE,
  impactAt: DRAGONBREATH_IMPACT,
  subBeats: DRAGONBREATH_SUB_BEATS,
  casterEnd: DRAGONBREATH_CASTER_END,
  end: DRAGONBREATH_END,
  foleyCues: DRAGONBREATH_FOLEY,
  stepCues: DRAGONBREATH_STEPS,
  casterPose: dragonbreathCasterPose,
  defenderPose: dragonbreathDefenderPose,
  blur: dragonbreathBlur,
};

// ---------------------------------------------------------------------------
// 6. COMETBURST: Heroic sky-summon leap (y > 0) -> watching/guiding plummeting
//    meteor -> grounded brace at cosmic impact (strong downward vertical blur)
//    -> defender crushed downward (sy ~ 0.68) + rebound bounce (y > 0) + stagger
// ---------------------------------------------------------------------------

const COMETBURST_RELEASE = 0.42;
const COMETBURST_IMPACT = 0.98;
const COMETBURST_CASTER_END = 1.36;
const COMETBURST_END = 1.70;

const COMETBURST_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.10, phase: "charge", intensity: 0.82 },
  { id: 2, time: COMETBURST_RELEASE, phase: "release", intensity: 0.94 },
  { id: 3, time: 0.74, phase: "sustain", intensity: 0.80 },
  { id: 4, time: COMETBURST_IMPACT, phase: "impact", intensity: 1.0 },
  { id: 5, time: 1.28, phase: "aftermath", intensity: 0.64 },
];

const COMETBURST_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.14, target: "caster", intensity: 0.84, kind: "launch" },
  { id: 2, time: 0.54, target: "caster", intensity: 0.78, kind: "skid" },
  { id: 3, time: 0.98, target: "caster", intensity: 0.64, kind: "skid" },
  { id: 4, time: 1.30, target: "caster", intensity: 0.40, kind: "stride" },
  { id: 5, time: 1.00, target: "defender", intensity: 0.92, kind: "skid" },
  { id: 6, time: 1.32, target: "defender", intensity: 0.76, kind: "skid" },
  { id: 7, time: 1.62, target: "defender", intensity: 0.48, kind: "stride" },
];

function cometburstCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= COMETBURST_CASTER_END) {
    return neutralRangedCasterPose();
  }

  const crouch = pulse(age, 0.0, 0.10, 0.18);
  const leapArc = pulse(age, 0.13, 0.34, 0.545);
  const summonApex = plateau(age, 0.22, 0.31, 0.41, 0.50);
  const callDown = pulse(age, 0.38, 0.45, 0.57);
  const touchSquash = pulse(age, 0.50, 0.555, 0.65);
  const watch = plateau(age, 0.56, 0.65, 0.89, 0.98);
  const shockBrace = pulse(age, 0.92, 1.00, 1.14);
  const ret = twoStepReturn(age, 1.10, 1.25, 1.20, 1.35, 0.54);
  const backEnv = plateau(age, 1.10, 1.16, 1.29, 1.35);
  const finalPlant = pulse(age, 1.25, 1.30, 1.355);

  const forward = (0.14 * smoothstep(age, 0.26, 0.54) - 0.10 * shockBrace) * (1 - ret);
  const z = -0.14 * crouch + forward;
  // Heroic sky-summon leap arc peaking cleanly above y > 0.5m, grounded by 0.545s.
  const stepLift = 0.032 * Math.sin(PI * 2 * ret) ** 2 * backEnv;
  const y = Math.max(0, 0.54 * leapArc + stepLift);
  const x =
    0.016 * Math.sin(age * 48) * shockBrace +
    0.022 * Math.sin(PI * 2 * ret) * backEnv;

  const sy =
    1 -
    0.22 * crouch +
    0.21 * summonApex -
    0.20 * touchSquash -
    0.16 * shockBrace -
    0.045 * finalPlant;
  const zBias = 1 - 0.06 * crouch - 0.05 * summonApex - 0.10 * shockBrace;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    0.26 * crouch -
    0.32 * summonApex +
    0.24 * callDown +
    0.14 * touchSquash -
    0.10 * watch +
    0.20 * shockBrace -
    0.06 * backEnv +
    0.05 * finalPlant;
  const yaw =
    -0.10 * crouch +
    0.14 * callDown -
    0.08 * shockBrace +
    0.08 * Math.cos(PI * 2 * ret) * backEnv;
  const roll =
    0.06 * callDown +
    0.05 * Math.sin(age * 42) * shockBrace +
    0.045 * Math.sin(PI * 2 * ret) * backEnv;

  // Tracks skyward summon -> watches the falling meteor track down toward target -> braces!
  const watchTrack = -0.34 * pulse(age, 0.56, 0.68, 0.88) + 0.12 * pulse(age, 0.82, 0.92, 1.00);
  const headPitch =
    0.12 * crouch - 0.46 * summonApex + 0.22 * callDown + watchTrack + 0.14 * shockBrace;
  const headYaw = -0.5 * yaw;
  const headRoll = -0.45 * roll;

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
    armL: 0.46 * crouch - 1.32 * summonApex + 0.82 * callDown - 0.34 * watch + 0.44 * shockBrace,
    armR: 0.46 * crouch - 1.32 * summonApex + 0.96 * callDown - 0.68 * watch + 0.44 * shockBrace,
    wing: -0.34 * crouch + 1.22 * summonApex - 0.94 * callDown + 0.24 * watch - 0.48 * shockBrace,
    frontLeg: 0.38 * crouch - 0.42 * summonApex + 0.48 * touchSquash - 0.44 * shockBrace,
    backLeg: -0.38 * crouch + 0.36 * summonApex - 0.32 * touchSquash + 0.46 * shockBrace,
    landBounce: clamp(
      0.46 * crouch + 0.84 * touchSquash + 0.64 * shockBrace + 0.38 * finalPlant,
      0,
      1,
    ),
  };
}

function cometburstDefenderPose(age: number): RangedDefenderPose {
  if (
    !Number.isFinite(age) ||
    age <= COMETBURST_IMPACT ||
    age >= COMETBURST_END
  ) {
    return neutralRangedDefenderPose();
  }

  const q = age - COMETBURST_IMPACT; // 0 .. 0.72s
  const dur = COMETBURST_END - COMETBURST_IMPACT;
  // Immediate massive downward cosmic crush peaking around sy ~ 0.68 at q ~ 0.045s.
  const crush = smoothstep(q, 0.0, 0.04) * (1 - smoothstep(q, 0.065, 0.16));
  // Slight rebound shockwave bounce off the crater (y > 0) peaking at q ~ 0.20s.
  const rebound = pulse(q, 0.10, 0.21, 0.34);
  const catchPlant = pulse(q, 0.29, 0.36, 0.50);
  const ret = threeStepReturn(q, 0.43, 0.55, 0.52, 0.64, 0.61, dur - 0.01, 0.34, 0.38);
  const retEnv = plateau(q, 0.43, 0.48, dur - 0.07, dur - 0.008);
  const craterBounce = pulse(q, 0.0, 0.05, 0.15);
  const finalPlant = pulse(q, dur - 0.11, dur - 0.06, dur - 0.01);

  const shove =
    (0.18 * smoothstep(q, 0.0, 0.08) + 0.20 * smoothstep(q, 0.10, 0.28)) *
    (1 - ret);
  const z = -shove;
  const x =
    0.025 * Math.sin(q * 50) * crush +
    0.036 * Math.sin(PI * 3 * ret) * retEnv;
  const y = Math.max(
    0,
    0.19 * rebound + 0.038 * Math.sin(PI * 3 * ret) ** 2 * retEnv,
  );

  const sy =
    1 -
    0.32 * crush +
    0.095 * rebound -
    0.155 * catchPlant -
    0.055 * finalPlant;
  const zBias = 1 - 0.03 * crush + 0.04 * rebound - 0.05 * catchPlant;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const pitch =
    0.34 * crush -
    0.38 * rebound +
    0.26 * catchPlant +
    0.10 * retEnv -
    0.05 * finalPlant;
  const yaw =
    0.18 * rebound -
    0.20 * catchPlant +
    0.12 * Math.cos(PI * 3 * ret) * retEnv;
  const roll =
    0.15 * rebound -
    0.16 * catchPlant +
    0.08 * Math.sin(PI * 3 * ret) * retEnv;

  const headPitch =
    0.28 * crush -
    0.40 * pulse(q, 0.10, 0.22, 0.38) +
    0.20 * catchPlant +
    0.05 * retEnv;
  const headYaw = -0.16 * catchPlant - 0.08 * Math.cos(PI * 3 * ret) * retEnv;
  const headRoll = -0.10 * rebound + 0.11 * catchPlant;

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
    armL: 0.58 * crush - 1.08 * rebound + 0.44 * catchPlant,
    armR: 0.58 * crush - 0.92 * rebound - 0.48 * catchPlant,
    wing: 0.26 * crush + 0.94 * rebound + 0.30 * catchPlant,
    frontLeg: 0.32 * crush + 0.46 * rebound - 0.40 * catchPlant,
    backLeg: -0.26 * crush - 0.36 * rebound + 0.36 * catchPlant,
    landBounce: clamp(0.96 * craterBounce + 0.82 * catchPlant + 0.46 * finalPlant, 0, 1),
  };
}

function cometburstBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= COMETBURST_END) {
    return zeroBlur();
  }
  const leapUp = pulse(age, 0.15, 0.24, 0.35);
  // Strong downward vertical blur as the blazing meteor plunges straight onto target!
  const meteorDive =
    smoothstep(age, 0.84, 0.955) * (1 - smoothstep(age, COMETBURST_IMPACT, 1.09));
  const craterBurst = pulse(age, 0.95, COMETBURST_IMPACT + 0.015, 1.12);
  const strength = 0.26 * leapUp + 0.62 * meteorDive + 0.22 * craterBurst;
  const dirX = 0.16 * leapUp + 0.12 * meteorDive;
  const dirY = 0.86 * leapUp - 0.96 * meteorDive;
  const radial = 0.14 * leapUp + 0.22 * meteorDive + 0.54 * craterBurst;
  return makeBlur(strength, dirX, dirY, radial);
}

export const COMETBURST_PROFILE: RangedSpellProfile = {
  kind: "cometburst",
  releaseAt: COMETBURST_RELEASE,
  impactAt: COMETBURST_IMPACT,
  casterEnd: COMETBURST_CASTER_END,
  end: COMETBURST_END,
  foleyCues: COMETBURST_FOLEY,
  stepCues: COMETBURST_STEPS,
  casterPose: cometburstCasterPose,
  defenderPose: cometburstDefenderPose,
  blur: cometburstBlur,
};

export const RANGED_FROST_ASTRAL_PROFILES: Record<
  RangedFrostAstralKind,
  RangedSpellProfile
> = {
  frost: FROST_PROFILE,
  iceburst: ICEBURST_PROFILE,
  starlight_horn: STARLIGHT_HORN_PROFILE,
  starlight: STARLIGHT_PROFILE,
  dragonbreath: DRAGONBREATH_PROFILE,
  cometburst: COMETBURST_PROFILE,
};
