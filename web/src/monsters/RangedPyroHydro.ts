import { MathUtils } from "three";
import {
  type RangedBlurSample,
  type RangedCasterPose,
  type RangedDefenderPose,
  type RangedSpellProfile,
  neutralRangedCasterPose,
  neutralRangedDefenderPose,
} from "./RangedStrike";

const { clamp, smoothstep } = MathUtils;

export type PyroHydroSpellKind =
  | "fireball"
  | "fireburst"
  | "bubble"
  | "wave"
  | "vines"
  | "leafstorm";

/** Smooth bell pulse in [0, 1] that vanishes identically outside (start, end). */
function pulse(t: number, start: number, peak: number, end: number): number {
  if (t <= start || t >= end) return 0;
  return smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));
}

/** Smooth plateau window in [0, 1] rising on [inStart, inEnd] and falling on [outStart, outEnd]. */
function windowSmooth(
  t: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  if (t <= inStart || t >= outEnd) return 0;
  return smoothstep(t, inStart, inEnd) * (1 - smoothstep(t, outStart, outEnd));
}

/** Exact volume-preserving squash & stretch (sx * sy * sz === 1 within float64 precision). */
function volumeScale(
  sy: number,
  zBias = 1,
): { sx: number; sy: number; sz: number } {
  const safeSy = clamp(sy, 0.62, 1.36);
  const safeZ = clamp(zBias, 0.8, 1.25);
  if (safeSy === 1 && safeZ === 1) {
    return { sx: 1, sy: 1, sz: 1 };
  }
  const invRoot = 1 / Math.sqrt(safeSy);
  const rootZ = Math.sqrt(safeZ);
  return {
    sx: invRoot / rootZ,
    sy: safeSy,
    sz: invRoot * rootZ,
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
  const clamped = clamp(strength, 0, 0.65);
  if (clamped <= 1e-5) return zeroBlur();
  return {
    strength: clamped,
    dirX: clamp(dirX, -1, 1),
    dirY: clamp(dirY, -1, 1),
    radial: clamp(radial, 0, 1),
  };
}

// ---------------------------------------------------------------------------
// 1. FIREBALL — Low-chest inhale coil -> explosive lob heave + recoil hop-back
//               -> radial thermal blast crunch + staggered back-step recovery
// ---------------------------------------------------------------------------

const FIREBALL_RELEASE = 0.30;
const FIREBALL_IMPACT = 0.86;
const FIREBALL_CASTER_END = 1.08;
const FIREBALL_END = 1.48;

function fireballCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= FIREBALL_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Deep low-chest inhale coil -> explosive forward lob heave -> snapping recoil hop-back -> 2 uneven return steps
  const inhale = pulse(age, 0, 0.21, 0.295);
  const heave = pulse(age, 0.22, FIREBALL_RELEASE, 0.39);
  const recoilHop = pulse(age, 0.33, 0.43, 0.55);
  const recoilCatch = pulse(age, 0.48, 0.56, 0.72);
  const backHold = windowSmooth(age, 0.36, 0.48, 0.66, 1.04);
  const returnExit =
    0.58 * smoothstep(age, 0.66, 0.88) + 0.42 * smoothstep(age, 0.84, FIREBALL_CASTER_END);
  const rem = 1 - returnExit;
  const step1 = pulse(age, 0.67, 0.77, 0.88);
  const step2 = pulse(age, 0.85, 0.96, FIREBALL_CASTER_END);

  const z = -0.19 * inhale + 0.29 * heave - 0.24 * backHold * rem;
  const y = Math.max(
    0,
    0.095 * heave + 0.135 * recoilHop + 0.032 * step1 + 0.022 * step2,
  );
  const x = 0.032 * step1 - 0.024 * step2;

  const pitch =
    0.31 * inhale - 0.26 * heave - 0.15 * recoilHop + 0.19 * recoilCatch + 0.06 * step1;
  const yaw = -0.18 * inhale + 0.22 * heave - 0.11 * recoilCatch + 0.06 * step1 - 0.04 * step2;
  const roll = -0.08 * inhale + 0.09 * heave + 0.06 * step1 - 0.05 * step2;

  const sy =
    1 - 0.22 * inhale + 0.15 * heave + 0.07 * recoilHop - 0.15 * recoilCatch - 0.04 * step2;
  const zBias = 1 - 0.06 * inhale + 0.14 * heave - 0.07 * recoilCatch;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const headPitch = 0.18 * inhale - 0.28 * heave + 0.12 * recoilCatch;
  const headYaw = -0.52 * yaw;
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
    armL: -0.72 * inhale - 1.08 * heave + 0.44 * recoilCatch,
    armR: -0.88 * inhale - 1.18 * heave + 0.44 * recoilCatch,
    wing: 0.85 * inhale - 0.96 * heave + 0.42 * recoilHop,
    frontLeg: 0.34 * inhale - 0.46 * heave + 0.42 * recoilCatch - 0.22 * step1,
    backLeg: -0.32 * inhale + 0.56 * heave - 0.28 * recoilCatch + 0.2 * step2,
    landBounce: clamp(0.78 * recoilCatch + 0.26 * step2, 0, 1),
  };
}

function fireballDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= FIREBALL_IMPACT || age >= FIREBALL_END) {
    return neutralRangedDefenderPose();
  }

  const q = age - FIREBALL_IMPACT;
  const dur = FIREBALL_END - FIREBALL_IMPACT; // 0.62s
  const blast = pulse(q, 0, 0.065, 0.22);
  const knockSlide = smoothstep(q, 0, 0.105);
  const catchPlant = pulse(q, 0.12, 0.23, 0.42);
  const returnStep =
    0.55 * smoothstep(q, 0.28, 0.48) + 0.45 * smoothstep(q, 0.44, dur);
  const rem = 1 - returnStep;
  const headLag = pulse(q, 0.022, 0.11, 0.34);
  const stepHop = pulse(q, 0.3, 0.41, 0.54);

  const z = (-0.30 * knockSlide - 0.09 * catchPlant) * rem;
  const x = (0.095 * catchPlant + 0.04 * blast) * rem;
  const y = Math.max(0, 0.085 * pulse(q, 0.015, 0.085, 0.19) + 0.028 * stepHop);

  const pitch = (-0.35 * blast - 0.14 * catchPlant) * rem + 0.12 * pulse(q, 0.22, 0.34, 0.54);
  const yaw = (-0.24 * blast - 0.18 * catchPlant) * rem;
  const roll = (0.19 * blast + 0.14 * catchPlant) * rem;

  const sy = 1 - 0.24 * blast - 0.12 * catchPlant - 0.04 * pulse(q, 0.44, 0.53, dur);
  const zBias = 1 - 0.09 * blast + 0.05 * catchPlant;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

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
    headPitch: -0.34 * headLag + 0.14 * catchPlant,
    headYaw: 0.22 * headLag,
    headRoll: -0.18 * headLag,
    armL: -0.96 * blast - 0.44 * catchPlant,
    armR: -0.82 * blast - 0.54 * catchPlant,
    wing: 0.92 * blast + 0.36 * catchPlant,
    frontLeg: 0.38 * blast - 0.48 * catchPlant,
    backLeg: -0.32 * blast + 0.44 * catchPlant,
    landBounce: clamp(0.74 * catchPlant + 0.24 * pulse(q, 0.46, 0.54, dur), 0, 1),
  };
}

function fireballBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= FIREBALL_END) return zeroBlur();
  const launch = pulse(age, 0.23, FIREBALL_RELEASE, 0.40);
  const impact = pulse(age, 0.81, FIREBALL_IMPACT + 0.015, 0.97);
  const strength = Math.max(0.38 * launch, 0.61 * impact);
  if (strength <= 1e-5) return zeroBlur();
  const impactWeight = impact / (launch + impact + 1e-6);
  const dirX = 0.86 * (1 - impactWeight) + 0.34 * impactWeight;
  const dirY = 0.28 * (1 - impactWeight) + 0.12 * impactWeight;
  const radial = 0.18 * (1 - impactWeight) + 0.82 * impactWeight;
  return makeBlur(strength, dirX, dirY, radial);
}

export const FIREBALL_PROFILE: RangedSpellProfile = {
  kind: "fireball",
  releaseAt: FIREBALL_RELEASE,
  impactAt: FIREBALL_IMPACT,
  casterEnd: FIREBALL_CASTER_END,
  end: FIREBALL_END,
  foleyCues: [
    { id: 1, time: 0.05, phase: "charge", intensity: 0.72 },
    { id: 2, time: FIREBALL_RELEASE, phase: "release", intensity: 0.95 },
    { id: 3, time: FIREBALL_IMPACT, phase: "impact", intensity: 1.0 },
    { id: 4, time: 1.06, phase: "aftermath", intensity: 0.56 },
  ],
  stepCues: [
    { id: 1, time: 0.28, target: "caster", intensity: 0.78, kind: "launch" },
    { id: 2, time: 0.54, target: "caster", intensity: 0.74, kind: "skid" },
    { id: 3, time: 0.82, target: "caster", intensity: 0.46, kind: "stride" },
    { id: 4, time: 0.94, target: "defender", intensity: 0.84, kind: "skid" },
    { id: 5, time: 1.26, target: "defender", intensity: 0.52, kind: "stride" },
  ],
  casterPose: fireballCasterPose,
  defenderPose: fireballDefenderPose,
  blur: fireballBlur,
};

// ---------------------------------------------------------------------------
// 2. FIREBURST — Gathering crouch -> rearing chest expansion -> sustained
//                flame-belch surge with rear feet bracing through 0.95s
//                -> defender blasted backward & braced recovery
// ---------------------------------------------------------------------------

const FIREBURST_RELEASE = 0.34;
const FIREBURST_IMPACT = 0.90;
const FIREBURST_SEAR = 0.79;
const FIREBURST_CASTER_END = 1.26;
const FIREBURST_END = 1.56;

function fireburstCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= FIREBURST_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Gather crouch -> rearing chest inflation -> sustained flame-belch jet brace through 0.95s -> step back to neutral
  const gather = pulse(age, 0, 0.14, 0.24);
  const rearUp = pulse(age, 0.14, 0.26, 0.36);
  const belchSnap = pulse(age, 0.29, 0.37, 0.50);
  const sustain = windowSmooth(age, 0.32, 0.40, 0.93, 1.06);
  const thrustPush = smoothstep(age, 0.36, 0.92) * (1 - smoothstep(age, 0.95, FIREBURST_CASTER_END));
  const stepRec = pulse(age, 0.98, 1.10, FIREBURST_CASTER_END);
  const jetHum = sustain * Math.sin((age - FIREBURST_RELEASE) * 34);

  const z = -0.17 * gather - 0.08 * rearUp + 0.17 * belchSnap - 0.23 * thrustPush;
  const y = Math.max(0, 0.085 * rearUp + 0.025 * stepRec);
  const x = 0.018 * jetHum + 0.026 * stepRec;

  const pitch =
    0.25 * gather - 0.35 * rearUp + 0.24 * belchSnap + 0.19 * sustain + 0.026 * jetHum;
  const yaw = -0.12 * gather + 0.032 * jetHum - 0.06 * stepRec;
  const roll = 0.024 * sustain * Math.cos((age - FIREBURST_RELEASE) * 28) + 0.05 * stepRec;

  const sy =
    1 - 0.2 * gather + 0.19 * rearUp - 0.1 * sustain - 0.05 * belchSnap - 0.05 * stepRec;
  const zBias = 1 - 0.05 * gather - 0.04 * rearUp + 0.12 * sustain + 0.06 * belchSnap;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const headPitch = 0.14 * gather - 0.32 * rearUp + 0.16 * sustain + 0.03 * jetHum;
  const headYaw = -0.5 * yaw;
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
    armL: -0.52 * gather - 1.24 * rearUp - 0.72 * sustain,
    armR: -0.52 * gather - 1.24 * rearUp - 0.72 * sustain,
    wing: 0.48 * gather + 1.08 * rearUp - 0.88 * sustain,
    frontLeg: 0.28 * gather - 0.35 * rearUp - 0.58 * sustain - 0.2 * stepRec,
    backLeg: -0.26 * gather + 0.32 * rearUp + 0.64 * sustain + 0.24 * stepRec,
    landBounce: clamp(0.45 * belchSnap + 0.34 * stepRec, 0, 1),
  };
}

function fireburstDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= FIREBURST_SEAR || age >= FIREBURST_END) {
    return neutralRangedDefenderPose();
  }

  const sear = windowSmooth(age, FIREBURST_SEAR, 0.86, 0.92, 1.06);
  const blast = pulse(age, FIREBURST_IMPACT - 0.02, FIREBURST_IMPACT + 0.06, 1.16);
  const pushDrive =
    0.32 * smoothstep(age, FIREBURST_SEAR, 0.89) + 0.68 * smoothstep(age, 0.88, 1.04);
  const recover =
    0.52 * smoothstep(age, 1.15, 1.38) + 0.48 * smoothstep(age, 1.34, FIREBURST_END);
  const rem = 1 - recover;
  const braceHold = windowSmooth(age, 0.94, 1.06, 1.20, 1.44);
  const flameTremor = windowSmooth(age, 0.84, 0.91, 1.02, 1.16) * Math.sin((age - 0.84) * 38);
  const headLag = pulse(age, FIREBURST_IMPACT + 0.02, 1.0, 1.26);
  const recoverStep = pulse(age, 1.24, 1.38, 1.52);

  const z = -0.44 * pushDrive * rem;
  const x = (0.024 * flameTremor - 0.06 * braceHold) * rem;
  const y = Math.max(0, 0.055 * pulse(age, 0.90, 0.97, 1.08) + 0.026 * recoverStep);

  const pitch = (-0.16 * sear - 0.36 * blast - 0.14 * braceHold) * rem + 0.1 * recoverStep;
  const yaw = (0.16 * blast - 0.12 * braceHold) * rem + 0.04 * flameTremor;
  const roll = (-0.18 * blast - 0.1 * braceHold) * rem + 0.03 * flameTremor;

  const sy = 1 - 0.1 * sear - 0.21 * blast - 0.1 * braceHold - 0.04 * recoverStep;
  const zBias = 1 - 0.06 * blast + 0.06 * braceHold;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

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
    headPitch: -0.14 * sear - 0.34 * headLag + 0.12 * braceHold,
    headYaw: -0.18 * headLag,
    headRoll: 0.15 * headLag,
    armL: -0.68 * sear - 0.92 * blast - 0.46 * braceHold,
    armR: -0.68 * sear - 0.84 * blast - 0.56 * braceHold,
    wing: 0.42 * sear + 0.88 * blast + 0.34 * braceHold,
    frontLeg: -0.34 * sear - 0.52 * braceHold,
    backLeg: 0.36 * sear + 0.56 * braceHold,
    landBounce: clamp(0.76 * pulse(age, 0.98, 1.09, 1.24) + 0.28 * recoverStep, 0, 1),
  };
}

function fireburstBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= FIREBURST_END) return zeroBlur();
  const ignition = pulse(age, 0.29, 0.37, 0.48);
  const detonation = pulse(age, 0.82, FIREBURST_IMPACT + 0.02, 1.04);
  const strength = Math.max(0.36 * ignition, 0.62 * detonation);
  if (strength <= 1e-5) return zeroBlur();
  const detWeight = detonation / (ignition + detonation + 1e-6);
  return makeBlur(
    strength,
    0.92 * (1 - detWeight) + 0.74 * detWeight,
    0.08 * (1 - detWeight) + 0.06 * detWeight,
    0.16 * (1 - detWeight) + 0.58 * detWeight,
  );
}

export const FIREBURST_PROFILE: RangedSpellProfile = {
  kind: "fireburst",
  releaseAt: FIREBURST_RELEASE,
  impactAt: FIREBURST_IMPACT,
  subBeats: [FIREBURST_SEAR],
  casterEnd: FIREBURST_CASTER_END,
  end: FIREBURST_END,
  foleyCues: [
    { id: 1, time: 0.06, phase: "charge", intensity: 0.76 },
    { id: 2, time: FIREBURST_RELEASE, phase: "release", intensity: 0.92 },
    { id: 3, time: 0.58, phase: "sustain", intensity: 0.86 },
    { id: 4, time: FIREBURST_IMPACT, phase: "impact", intensity: 1.0 },
    { id: 5, time: 1.12, phase: "aftermath", intensity: 0.62 },
  ],
  stepCues: [
    { id: 1, time: 0.33, target: "caster", intensity: 0.72, kind: "launch" },
    { id: 2, time: 0.64, target: "caster", intensity: 0.78, kind: "skid" },
    { id: 3, time: 1.08, target: "caster", intensity: 0.48, kind: "stride" },
    { id: 4, time: 0.96, target: "defender", intensity: 0.88, kind: "skid" },
    { id: 5, time: 1.34, target: "defender", intensity: 0.54, kind: "stride" },
  ],
  casterPose: fireburstCasterPose,
  defenderPose: fireburstDefenderPose,
  blur: fireburstBlur,
};

// ---------------------------------------------------------------------------
// 3. BUBBLE — Playful cheek-puff anticipation -> bouncy 3-pulse uneven volley
//             (pop-pop-POP!) -> 3 escalating splash flinches + shake-off settle
// ---------------------------------------------------------------------------

const BUBBLE_RELEASE = 0.28;
const BUBBLE_VOLLEY_2 = 0.385; // tighter 0.105s spacing
const BUBBLE_VOLLEY_3 = 0.515; // wider 0.130s spacing for playful POP!
const BUBBLE_BEAT_1 = 0.62;
const BUBBLE_BEAT_2 = 0.725;
const BUBBLE_IMPACT = 0.84;
const BUBBLE_CASTER_END = 1.06;
const BUBBLE_END = 1.46;

function bubbleCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= BUBBLE_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Playful cheek-puff / chest-inflate -> 3 uneven bouncy volley pulses (pop-pop-POP!) -> cute settle
  const puff = pulse(age, 0, 0.19, 0.275);
  const pop1 = pulse(age, 0.23, BUBBLE_RELEASE, 0.355);
  const pop2 = pulse(age, 0.335, BUBBLE_VOLLEY_2, 0.465);
  const wind3 = pulse(age, 0.435, 0.475, 0.52);
  const pop3 = pulse(age, 0.465, BUBBLE_VOLLEY_3, 0.63);
  const hopRecoil = pulse(age, 0.52, 0.61, 0.73);
  const landCatch = pulse(age, 0.65, 0.73, 0.89);
  const settleStep = pulse(age, 0.82, 0.94, BUBBLE_CASTER_END);
  const backRem = windowSmooth(age, 0.53, 0.62, 0.78, BUBBLE_CASTER_END);

  const z =
    -0.11 * puff +
    0.11 * pop1 +
    0.14 * pop2 -
    0.05 * wind3 +
    0.21 * pop3 -
    0.17 * backRem;
  const y = Math.max(
    0,
    0.08 * pop1 + 0.11 * pop2 + 0.16 * pop3 + 0.08 * hopRecoil + 0.025 * settleStep,
  );
  const x = -0.04 * pop1 + 0.05 * pop2 - 0.03 * pop3 + 0.02 * settleStep;

  const pitch =
    -0.16 * puff +
    0.16 * pop1 +
    0.2 * pop2 -
    0.14 * wind3 +
    0.26 * pop3 -
    0.14 * hopRecoil +
    0.12 * landCatch;
  const yaw = -0.14 * pop1 + 0.18 * pop2 - 0.12 * pop3;
  const roll = 0.1 * pop1 - 0.12 * pop2 + 0.08 * pop3;

  const sy =
    1 -
    0.15 * puff +
    0.1 * pop1 +
    0.12 * pop2 -
    0.09 * wind3 +
    0.17 * pop3 -
    0.15 * landCatch -
    0.04 * settleStep;
  const zBias = 1 - 0.06 * puff + 0.07 * pop1 + 0.08 * pop2 + 0.11 * pop3 - 0.05 * landCatch;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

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
    headPitch: -0.22 * puff + 0.18 * pop1 + 0.22 * pop2 + 0.28 * pop3 - 0.12 * landCatch,
    headYaw: -0.55 * yaw,
    headRoll: -0.45 * roll,
    armL: -0.55 * puff - 0.45 * pop1 - 0.72 * pop2 - 1.02 * pop3 + 0.34 * landCatch,
    armR: -0.55 * puff - 0.72 * pop1 - 0.45 * pop2 - 1.02 * pop3 + 0.34 * landCatch,
    wing: 0.62 * puff + 0.45 * pop1 + 0.56 * pop2 + 0.85 * pop3 - 0.35 * landCatch,
    frontLeg: 0.24 * puff - 0.32 * pop1 - 0.38 * pop2 - 0.48 * pop3 + 0.38 * landCatch,
    backLeg: -0.22 * puff + 0.3 * pop1 + 0.36 * pop2 + 0.52 * pop3 - 0.24 * landCatch,
    landBounce: clamp(0.72 * landCatch + 0.24 * settleStep, 0, 1),
  };
}

function bubbleDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= BUBBLE_BEAT_1 || age >= BUBBLE_END) {
    return neutralRangedDefenderPose();
  }

  // 3 crisp escalating splash flinches (beat 1 -> beat 2 -> beat 3 POP!) + cute wet shake-off settle
  const b1 = pulse(age, BUBBLE_BEAT_1, BUBBLE_BEAT_1 + 0.045, BUBBLE_BEAT_1 + 0.115);
  const b2 = pulse(age, BUBBLE_BEAT_2, BUBBLE_BEAT_2 + 0.045, BUBBLE_BEAT_2 + 0.13);
  const b3 = pulse(age, BUBBLE_IMPACT - 0.01, BUBBLE_IMPACT + 0.06, BUBBLE_IMPACT + 0.24);
  const pushAccum =
    0.26 * smoothstep(age, BUBBLE_BEAT_1, BUBBLE_BEAT_1 + 0.06) +
    0.3 * smoothstep(age, BUBBLE_BEAT_2, BUBBLE_BEAT_2 + 0.06) +
    0.44 * smoothstep(age, BUBBLE_IMPACT, BUBBLE_IMPACT + 0.08);
  const recover =
    0.55 * smoothstep(age, 1.04, 1.28) + 0.45 * smoothstep(age, 1.24, BUBBLE_END);
  const rem = 1 - recover;
  const shakeEnv = pulse(age, 1.03, 1.18, 1.38);
  const shakeOsc = shakeEnv * Math.sin((age - 1.03) * 32);
  const settleCatch = pulse(age, 0.96, 1.06, 1.24);

  const z = -0.28 * pushAccum * rem;
  const x = (0.065 * b1 - 0.085 * b2 + 0.07 * b3) * rem + 0.025 * shakeOsc;
  const y = Math.max(
    0,
    0.022 * b1 + 0.036 * b2 + 0.078 * b3 + 0.022 * pulse(age, 1.22, 1.33, 1.44),
  );

  const pitch = (-0.12 * b1 - 0.18 * b2 - 0.3 * b3) * rem + 0.11 * settleCatch;
  const yaw = (-0.18 * b1 + 0.25 * b2 - 0.22 * b3) * rem + 0.16 * shakeOsc;
  const roll = (0.12 * b1 - 0.17 * b2 + 0.19 * b3) * rem + 0.18 * shakeOsc;

  const sy = 1 - 0.08 * b1 - 0.13 * b2 - 0.21 * b3 - 0.08 * settleCatch;
  const zBias = 1 - 0.04 * b1 - 0.05 * b2 - 0.07 * b3 + 0.04 * settleCatch;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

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
    headPitch: -0.14 * b1 - 0.2 * b2 - 0.32 * b3 + 0.1 * settleCatch,
    headYaw: -0.22 * b1 + 0.28 * b2 - 0.24 * b3 + 0.34 * shakeOsc,
    headRoll: 0.14 * b1 - 0.2 * b2 + 0.18 * b3 + 0.32 * shakeOsc,
    armL: -0.45 * b1 - 0.35 * b2 - 0.92 * b3 + 0.28 * shakeOsc,
    armR: -0.32 * b1 - 0.65 * b2 - 0.92 * b3 - 0.28 * shakeOsc,
    wing: 0.35 * b1 + 0.52 * b2 + 0.84 * b3 + 0.22 * shakeEnv,
    frontLeg: 0.18 * b1 + 0.24 * b2 + 0.36 * b3 - 0.38 * settleCatch,
    backLeg: -0.16 * b1 - 0.22 * b2 - 0.32 * b3 + 0.34 * settleCatch,
    landBounce: clamp(0.64 * settleCatch + 0.22 * pulse(age, 1.28, 1.37, BUBBLE_END), 0, 1),
  };
}

function bubbleBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= BUBBLE_END) return zeroBlur();
  const r1 = 0.20 * pulse(age, 0.24, BUBBLE_RELEASE, 0.34);
  const r2 = 0.25 * pulse(age, 0.345, BUBBLE_VOLLEY_2, 0.44);
  const r3 = 0.34 * pulse(age, 0.47, BUBBLE_VOLLEY_3, 0.58);
  const i1 = 0.22 * pulse(age, BUBBLE_BEAT_1 - 0.015, BUBBLE_BEAT_1 + 0.02, BUBBLE_BEAT_1 + 0.08);
  const i2 = 0.31 * pulse(age, BUBBLE_BEAT_2 - 0.015, BUBBLE_BEAT_2 + 0.02, BUBBLE_BEAT_2 + 0.085);
  const i3 = 0.49 * pulse(age, BUBBLE_IMPACT - 0.02, BUBBLE_IMPACT + 0.025, BUBBLE_IMPACT + 0.12);
  const releaseStr = Math.max(r1, r2, r3);
  const impactStr = Math.max(i1, i2, i3);
  const strength = Math.max(releaseStr, impactStr);
  if (strength <= 1e-5) return zeroBlur();
  const iw = impactStr / (releaseStr + impactStr + 1e-6);
  return makeBlur(
    strength,
    0.82 * (1 - iw) + 0.38 * iw,
    0.24 * (1 - iw) + 0.22 * iw,
    0.18 * (1 - iw) + 0.68 * iw,
  );
}

export const BUBBLE_PROFILE: RangedSpellProfile = {
  kind: "bubble",
  releaseAt: BUBBLE_RELEASE,
  impactAt: BUBBLE_IMPACT,
  subBeats: [BUBBLE_BEAT_1, BUBBLE_BEAT_2],
  casterEnd: BUBBLE_CASTER_END,
  end: BUBBLE_END,
  foleyCues: [
    { id: 1, time: 0.05, phase: "charge", intensity: 0.66 },
    { id: 2, time: BUBBLE_RELEASE, phase: "release", beat: 1, intensity: 0.72 },
    { id: 3, time: BUBBLE_VOLLEY_2, phase: "volley", beat: 2, intensity: 0.82 },
    { id: 4, time: BUBBLE_VOLLEY_3, phase: "volley", beat: 3, intensity: 0.96 },
    { id: 5, time: BUBBLE_BEAT_1, phase: "impact", beat: 1, intensity: 0.64 },
    { id: 6, time: BUBBLE_BEAT_2, phase: "impact", beat: 2, intensity: 0.78 },
    { id: 7, time: BUBBLE_IMPACT, phase: "impact", beat: 3, intensity: 0.98 },
    { id: 8, time: 1.08, phase: "aftermath", intensity: 0.54 },
  ],
  stepCues: [
    { id: 1, time: 0.29, target: "caster", intensity: 0.52, kind: "launch" },
    { id: 2, time: 0.40, target: "caster", intensity: 0.58, kind: "stride" },
    { id: 3, time: 0.52, target: "caster", intensity: 0.72, kind: "launch" },
    { id: 4, time: 0.72, target: "caster", intensity: 0.62, kind: "skid" },
    { id: 5, time: 0.96, target: "defender", intensity: 0.64, kind: "skid" },
    { id: 6, time: 1.26, target: "defender", intensity: 0.46, kind: "stride" },
  ],
  casterPose: bubbleCasterPose,
  defenderPose: bubbleDefenderPose,
  blur: bubbleBlur,
};

// ---------------------------------------------------------------------------
// 4. WAVE — Sweeping tidal rise-up (stretch tall) -> forceful ground slam
//           driving a wall of water -> defender shoved strongly back (z < 0)
//           with sliding catch-steps & recovery
// ---------------------------------------------------------------------------

const WAVE_RELEASE = 0.38;
const WAVE_IMPACT = 0.94;
const WAVE_CASTER_END = 1.22;
const WAVE_END = 1.60;

function waveCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= WAVE_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Sweeping tidal rise-up stretching tall -> forceful front-paw/body ground slam at 0.38s -> weighted return steps
  const rise = pulse(age, 0, 0.24, 0.355);
  const slam = pulse(age, 0.31, WAVE_RELEASE, 0.56);
  const surgeHold = windowSmooth(age, 0.36, 0.44, 0.62, 0.80);
  const pushDrive = smoothstep(age, 0.32, 0.42);
  const retreat =
    0.34 * smoothstep(age, 0.72, 0.90) +
    0.38 * smoothstep(age, 0.87, 1.07) +
    0.28 * smoothstep(age, 1.03, WAVE_CASTER_END);
  const rem = 1 - retreat;
  const step1 = pulse(age, 0.73, 0.83, 0.94);
  const step2 = pulse(age, 0.93, 1.05, 1.18);

  const z = -0.15 * rise + (0.27 * pushDrive - 0.04 * surgeHold) * rem;
  const y = Math.max(0, 0.24 * rise + 0.032 * step1 + 0.024 * step2);
  const x = -0.034 * step1 + 0.028 * step2;

  const pitch = -0.35 * rise + 0.42 * slam + 0.16 * surgeHold - 0.08 * step1;
  const yaw = -0.12 * rise + 0.1 * slam - 0.07 * step1 + 0.05 * step2;
  const roll = -0.06 * step1 + 0.05 * step2;

  const sy = 1 + 0.24 * rise - 0.27 * slam - 0.08 * surgeHold - 0.05 * step2;
  const zBias = 1 - 0.05 * rise + 0.13 * slam + 0.06 * surgeHold;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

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
    headPitch: -0.28 * rise + 0.34 * slam + 0.12 * surgeHold,
    headYaw: -0.5 * yaw,
    headRoll: -0.45 * roll,
    armL: -1.32 * rise + 0.98 * slam + 0.36 * surgeHold,
    armR: -1.32 * rise + 0.98 * slam + 0.36 * surgeHold,
    wing: 1.08 * rise - 1.06 * slam - 0.32 * surgeHold,
    frontLeg: -0.46 * rise + 0.6 * slam + 0.26 * surgeHold - 0.22 * step1,
    backLeg: 0.44 * rise - 0.36 * slam - 0.24 * surgeHold + 0.22 * step2,
    landBounce: clamp(0.94 * slam + 0.28 * step2, 0, 1),
  };
}

function waveDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= WAVE_IMPACT || age >= WAVE_END) {
    return neutralRangedDefenderPose();
  }

  const q = age - WAVE_IMPACT;
  const dur = WAVE_END - WAVE_IMPACT; // 0.66s
  // Strong horizontal surge shove (z < 0, deepest knockback!) + sliding catch-steps + steady walk back
  const wallHit = pulse(q, 0, 0.075, 0.24);
  const shoveSlide =
    0.72 * smoothstep(q, 0, 0.13) + 0.28 * smoothstep(q, 0.11, 0.28);
  const recover =
    0.35 * smoothstep(q, 0.30, 0.46) +
    0.37 * smoothstep(q, 0.43, 0.57) +
    0.28 * smoothstep(q, 0.53, dur);
  const rem = 1 - recover;
  const slideCatch1 = pulse(q, 0.14, 0.24, 0.38);
  const slideCatch2 = pulse(q, 0.28, 0.39, 0.54);
  const headLag = pulse(q, 0.025, 0.12, 0.35);

  const z = -0.54 * shoveSlide * rem;
  const x = (0.09 * slideCatch1 - 0.075 * slideCatch2) * rem;
  const y = Math.max(
    0,
    0.092 * pulse(q, 0.015, 0.08, 0.18) + 0.028 * pulse(q, 0.36, 0.47, 0.60),
  );

  const pitch = (-0.42 * wallHit - 0.18 * slideCatch1) * rem + 0.14 * slideCatch2;
  const yaw = (0.22 * wallHit - 0.16 * slideCatch1 + 0.12 * slideCatch2) * rem;
  const roll = (0.2 * wallHit + 0.14 * slideCatch1 - 0.11 * slideCatch2) * rem;

  const sy = 1 - 0.21 * wallHit - 0.11 * slideCatch1 - 0.08 * slideCatch2;
  const zBias = 1 - 0.08 * wallHit + 0.07 * slideCatch1;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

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
    headPitch: -0.36 * headLag + 0.14 * slideCatch2,
    headYaw: -0.2 * headLag,
    headRoll: -0.16 * headLag,
    armL: -1.06 * wallHit - 0.52 * slideCatch1 + 0.28 * slideCatch2,
    armR: -0.88 * wallHit - 0.62 * slideCatch1 - 0.32 * slideCatch2,
    wing: 0.96 * wallHit + 0.44 * slideCatch1,
    frontLeg: 0.44 * wallHit - 0.54 * slideCatch1 - 0.32 * slideCatch2,
    backLeg: -0.38 * wallHit + 0.5 * slideCatch1 + 0.3 * slideCatch2,
    landBounce: clamp(0.76 * slideCatch1 + 0.44 * slideCatch2, 0, 1),
  };
}

function waveBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= WAVE_END) return zeroBlur();
  const slam = pulse(age, 0.31, WAVE_RELEASE, 0.46);
  const surge = pulse(age, 0.88, WAVE_IMPACT + 0.02, 1.08);
  const strength = Math.max(0.44 * slam, 0.63 * surge);
  if (strength <= 1e-5) return zeroBlur();
  const sw = surge / (slam + surge + 1e-6);
  return makeBlur(
    strength,
    0.32 * (1 - sw) + 0.95 * sw,
    -0.88 * (1 - sw) - 0.08 * sw,
    0.22 * (1 - sw) + 0.36 * sw,
  );
}

export const WAVE_PROFILE: RangedSpellProfile = {
  kind: "wave",
  releaseAt: WAVE_RELEASE,
  impactAt: WAVE_IMPACT,
  casterEnd: WAVE_CASTER_END,
  end: WAVE_END,
  foleyCues: [
    { id: 1, time: 0.06, phase: "charge", intensity: 0.78 },
    { id: 2, time: WAVE_RELEASE, phase: "release", intensity: 0.96 },
    { id: 3, time: 0.64, phase: "sustain", intensity: 0.76 },
    { id: 4, time: WAVE_IMPACT, phase: "impact", intensity: 1.0 },
    { id: 5, time: 1.18, phase: "aftermath", intensity: 0.64 },
  ],
  stepCues: [
    { id: 1, time: 0.16, target: "caster", intensity: 0.62, kind: "launch" },
    { id: 2, time: WAVE_RELEASE, target: "caster", intensity: 0.96, kind: "skid" },
    { id: 3, time: 0.88, target: "caster", intensity: 0.48, kind: "stride" },
    { id: 4, time: 1.02, target: "defender", intensity: 0.92, kind: "skid" },
    { id: 5, time: 1.22, target: "defender", intensity: 0.72, kind: "skid" },
    { id: 6, time: 1.44, target: "defender", intensity: 0.52, kind: "stride" },
  ],
  casterPose: waveCasterPose,
  defenderPose: waveDefenderPose,
  blur: waveBlur,
};

// ---------------------------------------------------------------------------
// 5. VINES — Rooted crouch planting forelimbs into soil -> rhythmic ground-pulse
//            -> upward whip-yank -> defender snagged/twisted forward-sideways
//            (z > 0 tug + yaw twist!) then wrenches free & squares up
// ---------------------------------------------------------------------------

const VINES_RELEASE = 0.34;
const VINES_BREACH = 0.78;
const VINES_IMPACT = 0.90;
const VINES_CASTER_END = 1.18;
const VINES_END = 1.54;

function vinesCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= VINES_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Rooted soil-plant crouch -> double ground-pulse -> explosive upward whip-yank -> taut brace -> settle
  const plant = windowSmooth(age, 0, 0.11, 0.25, 0.32);
  const pulse1 = pulse(age, 0.10, 0.155, 0.215);
  const pulse2 = pulse(age, 0.195, 0.245, 0.295);
  const yank = pulse(age, 0.275, VINES_RELEASE, 0.49);
  const tugHold = windowSmooth(age, 0.36, 0.46, 0.78, 1.04);
  const settle = pulse(age, 0.92, 1.04, VINES_CASTER_END);

  const z = 0.11 * plant - 0.19 * yank - 0.12 * tugHold;
  const y = Math.max(0, 0.085 * yank + 0.02 * settle);
  const x = -0.045 * yank - 0.025 * tugHold + 0.02 * settle;

  const pitch =
    0.35 * plant + 0.08 * pulse1 + 0.09 * pulse2 - 0.32 * yank - 0.15 * tugHold + 0.07 * settle;
  const yaw = -0.1 * plant + 0.28 * yank + 0.16 * tugHold - 0.06 * settle;
  const roll = -0.14 * yank - 0.08 * tugHold;

  const sy =
    1 -
    0.22 * plant -
    0.06 * pulse1 -
    0.07 * pulse2 +
    0.21 * yank -
    0.07 * tugHold -
    0.06 * settle;
  const zBias = 1 + 0.08 * plant - 0.05 * yank + 0.06 * tugHold;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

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
    headPitch: 0.26 * plant - 0.28 * yank - 0.12 * tugHold,
    headYaw: -0.58 * yaw,
    headRoll: -0.42 * roll,
    armL: 0.78 * plant + 0.18 * pulse1 + 0.22 * pulse2 - 1.18 * yank - 0.56 * tugHold,
    armR: 0.78 * plant + 0.18 * pulse1 + 0.22 * pulse2 - 0.84 * yank - 0.44 * tugHold,
    wing: -0.42 * plant + 0.96 * yank + 0.34 * tugHold,
    frontLeg: 0.5 * plant - 0.48 * yank - 0.34 * tugHold + 0.18 * settle,
    backLeg: -0.34 * plant + 0.52 * yank + 0.42 * tugHold - 0.16 * settle,
    landBounce: clamp(0.58 * pulse(age, 0.05, 0.12, 0.22) + 0.46 * settle, 0, 1),
  };
}

function vinesDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= VINES_BREACH || age >= VINES_END) {
    return neutralRangedDefenderPose();
  }

  // Foot-snare breach -> forward-sideways snag tug (z > 0 + strong yaw twist!) -> wrench free -> square up
  const breach = pulse(age, VINES_BREACH, 0.84, 0.92);
  const snagTug = windowSmooth(age, VINES_IMPACT - 0.03, VINES_IMPACT + 0.055, 1.09, 1.24);
  const snagPeak = pulse(age, VINES_IMPACT - 0.02, VINES_IMPACT + 0.06, 1.12);
  const wrench = pulse(age, 1.10, 1.21, 1.38);
  const squareUp = pulse(age, 1.30, 1.41, VINES_END);

  // Unmistakable forward tug (+z toward caster!) paired with sideways yaw snag, then brief wrench-back step
  const z = 0.04 * breach + 0.26 * snagTug - 0.085 * wrench;
  const x = 0.045 * breach + 0.19 * snagTug - 0.065 * wrench;
  const y = Math.max(0, 0.038 * breach + 0.042 * snagPeak + 0.065 * wrench);

  const pitch = 0.14 * breach + 0.27 * snagTug - 0.18 * wrench + 0.08 * squareUp;
  const yaw = 0.16 * breach + 0.52 * snagTug - 0.22 * wrench + 0.05 * squareUp;
  const roll = -0.11 * breach - 0.25 * snagTug + 0.17 * wrench;

  const sy = 1 - 0.08 * breach - 0.15 * snagPeak + 0.08 * wrench - 0.08 * squareUp;
  const zBias = 1 + 0.09 * snagTug - 0.06 * wrench;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const headLag = pulse(age, VINES_IMPACT + 0.018, 0.99, 1.22);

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
    headPitch: 0.2 * breach + 0.24 * headLag - 0.2 * wrench,
    headYaw: -0.34 * headLag + 0.22 * wrench,
    headRoll: 0.2 * headLag - 0.14 * wrench,
    armL: 0.36 * breach + 0.72 * snagTug - 0.84 * wrench,
    armR: -0.28 * breach - 0.68 * snagTug + 0.52 * wrench,
    wing: 0.34 * breach + 0.78 * snagPeak + 0.52 * wrench,
    frontLeg: 0.32 * breach + 0.48 * snagTug - 0.52 * wrench,
    backLeg: -0.24 * breach - 0.44 * snagTug + 0.44 * wrench,
    landBounce: clamp(0.62 * pulse(age, 1.20, 1.29, 1.42) + 0.28 * squareUp, 0, 1),
  };
}

function vinesBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= VINES_END) return zeroBlur();
  const yank = pulse(age, 0.28, VINES_RELEASE, 0.44);
  const snag = pulse(age, 0.85, VINES_IMPACT + 0.02, 1.03);
  const strength = Math.max(0.42 * yank, 0.55 * snag);
  if (strength <= 1e-5) return zeroBlur();
  const sw = snag / (yank + snag + 1e-6);
  return makeBlur(
    strength,
    -0.36 * (1 - sw) - 0.78 * sw,
    0.86 * (1 - sw) + 0.32 * sw,
    0.16 * (1 - sw) + 0.30 * sw,
  );
}

export const VINES_PROFILE: RangedSpellProfile = {
  kind: "vines",
  releaseAt: VINES_RELEASE,
  impactAt: VINES_IMPACT,
  subBeats: [VINES_BREACH],
  casterEnd: VINES_CASTER_END,
  end: VINES_END,
  foleyCues: [
    { id: 1, time: 0.05, phase: "charge", intensity: 0.72 },
    { id: 2, time: 0.20, phase: "sustain", intensity: 0.68 },
    { id: 3, time: VINES_RELEASE, phase: "release", intensity: 0.94 },
    { id: 4, time: VINES_IMPACT, phase: "impact", intensity: 0.98 },
    { id: 5, time: 1.18, phase: "aftermath", intensity: 0.64 },
  ],
  stepCues: [
    { id: 1, time: 0.12, target: "caster", intensity: 0.72, kind: "skid" },
    { id: 2, time: VINES_RELEASE, target: "caster", intensity: 0.82, kind: "launch" },
    { id: 3, time: 0.98, target: "caster", intensity: 0.46, kind: "stride" },
    { id: 4, time: 0.92, target: "defender", intensity: 0.78, kind: "skid" },
    { id: 5, time: 1.18, target: "defender", intensity: 0.74, kind: "launch" },
    { id: 6, time: 1.38, target: "defender", intensity: 0.52, kind: "stride" },
  ],
  casterPose: vinesCasterPose,
  defenderPose: vinesDefenderPose,
  blur: vinesBlur,
};

// ---------------------------------------------------------------------------
// 6. LEAFSTORM — Gathering low swirl wind-up -> rising spinning vortex channel
//                with torso twist & arm/wing flare -> defender buffeted
//                side-to-side across swirling cross-cuts before clean plant
// ---------------------------------------------------------------------------

const LEAFSTORM_RELEASE = 0.36;
const LEAFSTORM_CUT_1 = 0.80;
const LEAFSTORM_IMPACT = 0.92;
const LEAFSTORM_CASTER_END = 1.24;
const LEAFSTORM_END = 1.56;

function leafstormCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= LEAFSTORM_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Gathering low swirl wind-up -> rising spinning vortex channel with torso twist & arm/wing flare -> crisp settle
  const windUp = pulse(age, 0, 0.21, 0.31);
  const riseChannel = windowSmooth(age, 0.24, 0.36, 0.68, 0.88);
  const vortexPeak = pulse(age, 0.28, LEAFSTORM_RELEASE + 0.03, 0.62);
  const touchDown = pulse(age, 0.80, 0.90, 1.06);
  const settle = pulse(age, 1.00, 1.12, LEAFSTORM_CASTER_END);
  const spinPhase = (age - 0.24) * 14.5;

  const z = -0.15 * windUp + 0.14 * vortexPeak - 0.06 * touchDown;
  const y = Math.max(0, 0.19 * riseChannel + 0.035 * vortexPeak + 0.024 * settle);
  const x = -0.06 * windUp + 0.08 * riseChannel * Math.sin(spinPhase);

  const pitch = 0.27 * windUp - 0.22 * riseChannel + 0.14 * touchDown + 0.05 * settle;
  const yaw = -0.46 * windUp + 0.64 * vortexPeak + 0.34 * riseChannel * Math.sin(spinPhase);
  const roll = -0.19 * windUp + 0.24 * vortexPeak + 0.14 * riseChannel * Math.cos(spinPhase);

  const sy = 1 - 0.21 * windUp + 0.18 * riseChannel - 0.12 * touchDown - 0.04 * settle;
  const zBias = 1 - 0.05 * windUp + 0.08 * vortexPeak - 0.05 * touchDown;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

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
    headPitch: 0.18 * windUp - 0.2 * riseChannel + 0.1 * touchDown,
    headYaw: -0.48 * yaw,
    headRoll: -0.42 * roll,
    armL: 0.64 * windUp - 1.18 * riseChannel - 0.32 * vortexPeak,
    armR: -0.58 * windUp + 1.06 * riseChannel + 0.34 * vortexPeak,
    wing: -0.45 * windUp + 1.18 * riseChannel + 0.25 * vortexPeak,
    frontLeg: 0.34 * windUp - 0.42 * riseChannel + 0.4 * touchDown,
    backLeg: -0.3 * windUp + 0.38 * riseChannel - 0.28 * touchDown,
    landBounce: clamp(0.62 * touchDown + 0.24 * settle, 0, 1),
  };
}

function leafstormDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= LEAFSTORM_CUT_1 || age >= LEAFSTORM_END) {
    return neutralRangedDefenderPose();
  }

  // Swirling cross-cut buffet: cut 1 (+x) -> main impact cut 2 (-x) -> trailing eddy cut 3 (+x) -> clean plant
  const cut1 = pulse(age, LEAFSTORM_CUT_1, 0.855, 0.94);
  const cut2 = pulse(age, LEAFSTORM_IMPACT - 0.02, LEAFSTORM_IMPACT + 0.05, 1.08);
  const cut3 = pulse(age, 1.01, 1.09, 1.24);
  const pushAccum =
    0.34 * smoothstep(age, LEAFSTORM_CUT_1, 0.87) +
    0.66 * smoothstep(age, LEAFSTORM_IMPACT, 1.00);
  const recover =
    0.54 * smoothstep(age, 1.18, 1.38) + 0.46 * smoothstep(age, 1.35, LEAFSTORM_END);
  const rem = 1 - recover;
  const plant = pulse(age, 1.20, 1.31, 1.48);

  const x = (0.18 * cut1 - 0.25 * cut2 + 0.14 * cut3) * rem;
  const z = -0.26 * pushAccum * rem;
  const y = Math.max(
    0,
    0.032 * cut1 + 0.068 * cut2 + 0.03 * cut3 + 0.024 * pulse(age, 1.34, 1.44, 1.54),
  );

  const yaw = (-0.36 * cut1 + 0.46 * cut2 - 0.26 * cut3) * rem;
  const roll = (-0.23 * cut1 + 0.29 * cut2 - 0.16 * cut3) * rem;
  const pitch = (-0.14 * cut1 - 0.24 * cut2 - 0.12 * cut3) * rem + 0.14 * plant;

  const sy = 1 - 0.1 * cut1 - 0.19 * cut2 - 0.1 * cut3 - 0.1 * plant;
  const zBias = 1 - 0.04 * cut1 - 0.07 * cut2 + 0.05 * plant;
  const { sx, sy: safeSy, sz } = volumeScale(sy, zBias);

  const headLag1 = pulse(age, LEAFSTORM_CUT_1 + 0.018, 0.875, 0.98);
  const headLag2 = pulse(age, LEAFSTORM_IMPACT + 0.018, 0.99, 1.16);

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
    headPitch: -0.16 * headLag1 - 0.26 * headLag2 + 0.12 * plant,
    headYaw: 0.34 * headLag1 - 0.44 * headLag2 + 0.16 * cut3,
    headRoll: 0.2 * headLag1 - 0.26 * headLag2,
    armL: -0.78 * cut1 + 0.56 * cut2 - 0.58 * cut3 - 0.34 * plant,
    armR: 0.52 * cut1 - 0.92 * cut2 + 0.46 * cut3 - 0.34 * plant,
    wing: 0.62 * cut1 + 0.94 * cut2 + 0.48 * cut3,
    frontLeg: 0.28 * cut1 - 0.42 * cut2 + 0.26 * cut3 - 0.44 * plant,
    backLeg: -0.24 * cut1 + 0.38 * cut2 - 0.22 * cut3 + 0.4 * plant,
    landBounce: clamp(0.68 * plant + 0.22 * pulse(age, 1.38, 1.46, LEAFSTORM_END), 0, 1),
  };
}

function leafstormBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= LEAFSTORM_END) return zeroBlur();
  const channel = pulse(age, 0.28, LEAFSTORM_RELEASE + 0.02, 0.52);
  const cutHit = Math.max(
    0.34 * pulse(age, LEAFSTORM_CUT_1 - 0.02, LEAFSTORM_CUT_1 + 0.03, 0.90),
    0.60 * pulse(age, LEAFSTORM_IMPACT - 0.02, LEAFSTORM_IMPACT + 0.03, 1.08),
  );
  const strength = Math.max(0.45 * channel, cutHit);
  if (strength <= 1e-5) return zeroBlur();
  const cw = cutHit / (0.45 * channel + cutHit + 1e-6);
  const swirlCos = Math.cos((age - 0.3) * 18);
  return makeBlur(
    strength,
    0.68 * swirlCos * (1 - cw) + 0.72 * cw,
    0.54 * (1 - cw) - 0.34 * cw,
    0.52 * (1 - cw) + 0.66 * cw,
  );
}

export const LEAFSTORM_PROFILE: RangedSpellProfile = {
  kind: "leafstorm",
  releaseAt: LEAFSTORM_RELEASE,
  impactAt: LEAFSTORM_IMPACT,
  subBeats: [LEAFSTORM_CUT_1],
  casterEnd: LEAFSTORM_CASTER_END,
  end: LEAFSTORM_END,
  foleyCues: [
    { id: 1, time: 0.05, phase: "charge", intensity: 0.74 },
    { id: 2, time: LEAFSTORM_RELEASE, phase: "release", intensity: 0.92 },
    { id: 3, time: 0.60, phase: "sustain", intensity: 0.82 },
    { id: 4, time: LEAFSTORM_CUT_1, phase: "impact", beat: 1, intensity: 0.72 },
    { id: 5, time: LEAFSTORM_IMPACT, phase: "impact", beat: 2, intensity: 1.0 },
    { id: 6, time: 1.14, phase: "aftermath", intensity: 0.58 },
  ],
  stepCues: [
    { id: 1, time: 0.26, target: "caster", intensity: 0.70, kind: "launch" },
    { id: 2, time: 0.86, target: "caster", intensity: 0.64, kind: "skid" },
    { id: 3, time: 1.08, target: "caster", intensity: 0.44, kind: "stride" },
    { id: 4, time: 0.84, target: "defender", intensity: 0.68, kind: "skid" },
    { id: 5, time: 0.98, target: "defender", intensity: 0.84, kind: "skid" },
    { id: 6, time: 1.30, target: "defender", intensity: 0.56, kind: "stride" },
  ],
  casterPose: leafstormCasterPose,
  defenderPose: leafstormDefenderPose,
  blur: leafstormBlur,
};

// ---------------------------------------------------------------------------
// Combined Registry
// ---------------------------------------------------------------------------

export const RANGED_PYRO_HYDRO_PROFILES: Record<
  PyroHydroSpellKind,
  RangedSpellProfile
> = {
  fireball: FIREBALL_PROFILE,
  fireburst: FIREBURST_PROFILE,
  bubble: BUBBLE_PROFILE,
  wave: WAVE_PROFILE,
  vines: VINES_PROFILE,
  leafstorm: LEAFSTORM_PROFILE,
};
