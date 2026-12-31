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
const { max, sin, sqrt } = Math;

export type RangedStormGeoSpell =
  | "sparkburst"
  | "lightning"
  | "shards"
  | "crystalburst"
  | "gust"
  | "windburst";

export const RANGED_STORM_GEO_SPELLS: readonly RangedStormGeoSpell[] = [
  "sparkburst",
  "lightning",
  "shards",
  "crystalburst",
  "gust",
  "windburst",
] as const;

const ZERO_BLUR: RangedBlurSample = {
  strength: 0,
  dirX: 0,
  dirY: 0,
  radial: 0,
};

function pulse(t: number, start: number, peak: number, end: number): number {
  if (t <= start || t >= end) return 0;
  return smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));
}

function plateau(
  t: number,
  fadeInStart: number,
  holdStart: number,
  holdEnd: number,
  fadeOutEnd: number,
): number {
  if (t <= fadeInStart || t >= fadeOutEnd) return 0;
  return smoothstep(t, fadeInStart, holdStart) * (1 - smoothstep(t, holdEnd, fadeOutEnd));
}

/**
 * Exact volume-preserving squash & stretch: sx * sy * sz === 1 to IEEE-754 precision.
 * Always apply fade envelopes to sy/zBias BEFORE calling volumeScale so volume stays exact.
 */
function volumeScale(sy: number, zBias = 1): [number, number, number] {
  const safeSy = clamp(sy, 0.64, 1.38);
  const safeZ = clamp(zBias, 0.76, 1.3);
  const spread = 1 / sqrt(safeSy);
  const rootZ = sqrt(safeZ);
  return [spread / rootZ, safeSy, spread * rootZ];
}

function makeBlur(
  strength: number,
  dirX: number,
  dirY: number,
  radial: number,
): RangedBlurSample {
  const s = clamp(strength, 0, 0.65);
  if (!Number.isFinite(s) || s < 1e-4) return { ...ZERO_BLUR };
  return {
    strength: s,
    dirX: clamp(dirX, -1, 1),
    dirY: clamp(dirY, -1, 1),
    radial: clamp(radial, 0, 1),
  };
}

// ---------------------------------------------------------------------------
// 1. SPARKBURST: Bristling static crouch -> whip-snap arc -> electric snap-jolt
// ---------------------------------------------------------------------------

const SPARKBURST_RELEASE = 0.28;
const SPARKBURST_IMPACT = 0.84;
const SPARKBURST_CASTER_END = 1.12;
const SPARKBURST_END = 1.44;

const SPARKBURST_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.05, phase: "charge", intensity: 0.66 },
  { id: 2, time: SPARKBURST_RELEASE, phase: "release", intensity: 0.92 },
  { id: 3, time: SPARKBURST_IMPACT, phase: "impact", intensity: 0.96 },
  { id: 4, time: 0.93, phase: "aftermath", intensity: 0.58 },
];

const SPARKBURST_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.08, target: "caster", intensity: 0.55, kind: "skid" },
  { id: 2, time: 0.27, target: "caster", intensity: 0.82, kind: "launch" },
  { id: 3, time: 0.93, target: "caster", intensity: 0.48, kind: "stride" },
  { id: 4, time: 1.07, target: "defender", intensity: 0.72, kind: "skid" },
  { id: 5, time: 1.29, target: "defender", intensity: 0.42, kind: "stride" },
];

function sparkburstCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= SPARKBURST_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Low bristling static crouch with tense high-frequency charge buzz.
  const crouch = plateau(age, 0.0, 0.11, 0.21, 0.275);
  const staticBuzz = plateau(age, 0.05, 0.11, 0.22, 0.28);
  const buzzA = sin(age * 74);
  const buzzB = sin(age * 61 + 1.3);

  // Sharp whip-snap arc discharge peaking at releaseAt (0.28s).
  const whipSnap = pulse(age, 0.225, SPARKBURST_RELEASE, 0.45);
  const snapLift = pulse(age, 0.25, 0.305, 0.40);
  // Crisp kickback recoil & residual static tingle, then staggered settle.
  const recoil = pulse(age, 0.39, 0.52, 0.78);
  const afterBuzz = pulse(age, 0.42, 0.54, 0.74);
  const settle1 = pulse(age, 0.74, 0.88, 1.03);
  const settle2 = pulse(age, 0.90, 1.00, SPARKBURST_CASTER_END);

  const sy =
    1 -
    0.20 * crouch +
    0.15 * whipSnap -
    0.10 * recoil -
    0.07 * settle1 -
    0.04 * settle2;
  const zBias = 1 + 0.06 * crouch + 0.16 * whipSnap - 0.08 * recoil;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: 0.024 * staticBuzz * buzzA + 0.045 * whipSnap - 0.03 * settle1,
    y: max(0, 0.065 * snapLift),
    z: -0.18 * crouch + 0.34 * whipSnap - 0.14 * recoil - 0.04 * settle1,
    pitch: 0.26 * crouch - 0.14 * whipSnap - 0.12 * recoil + 0.09 * settle1 + 0.04 * settle2,
    yaw:
      -0.28 * crouch +
      0.38 * whipSnap -
      0.10 * recoil +
      0.045 * staticBuzz * buzzB +
      0.04 * settle1,
    roll:
      -0.10 * crouch +
      0.16 * whipSnap +
      0.065 * staticBuzz * buzzA +
      0.032 * afterBuzz * buzzB,
    sx,
    sy: safeSy,
    sz,
    headPitch: -0.18 * crouch + 0.24 * whipSnap - 0.12 * recoil + 0.06 * settle1,
    headYaw: 0.14 * crouch - 0.24 * whipSnap + 0.055 * staticBuzz * buzzA,
    headRoll: 0.08 * staticBuzz * buzzB - 0.10 * whipSnap + 0.04 * afterBuzz * buzzA,
    armL: 0.42 * crouch - 1.18 * whipSnap + 0.26 * recoil - 0.14 * settle1,
    armR: -0.35 * crouch - 1.32 * whipSnap + 0.32 * recoil - 0.12 * settle1,
    wing: 0.72 * crouch + 0.18 * staticBuzz * buzzA - 1.05 * whipSnap + 0.24 * recoil,
    frontLeg: 0.32 * crouch - 0.46 * whipSnap + 0.24 * recoil - 0.18 * settle1,
    backLeg: -0.36 * crouch + 0.56 * whipSnap - 0.18 * recoil + 0.14 * settle1,
    landBounce: clamp(0.42 * pulse(age, 0.37, 0.43, 0.54) + 0.38 * settle2, 0, 1),
  };
}

function sparkburstDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= SPARKBURST_IMPACT || age >= SPARKBURST_END) {
    return neutralRangedDefenderPose();
  }

  const q = age - SPARKBURST_IMPACT; // 0 .. 0.60s
  const jolt1 = pulse(q, 0.0, 0.055, 0.26);
  // Secondary arc crackle aligning with ElementalVfx double electric flash (~+0.083s).
  const jolt2 = pulse(q, 0.065, 0.115, 0.29);
  const jitterEnv = plateau(q, 0.0, 0.04, 0.17, 0.30);
  const buzzA = sin(q * 82);
  const buzzB = sin(q * 67 + 1.1);

  const shove = smoothstep(q, 0.0, 0.09) * (1 - smoothstep(q, 0.32, 0.57));
  const brace = pulse(q, 0.16, 0.27, 0.48);
  const squareUp = pulse(q, 0.38, 0.49, SPARKBURST_END - SPARKBURST_IMPACT);

  const sy =
    1 -
    0.14 * jolt1 -
    0.07 * jolt2 -
    0.11 * brace -
    0.05 * squareUp +
    0.03 * jitterEnv * buzzA;
  const zBias = 1 - 0.08 * jolt1 + 0.06 * brace;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: 0.042 * jitterEnv * buzzA + 0.075 * brace - 0.025 * squareUp,
    y: 0,
    z: -0.26 * shove - 0.05 * brace,
    pitch: -0.26 * jolt1 - 0.10 * jolt2 + 0.19 * brace - 0.06 * squareUp,
    yaw: 0.16 * jolt1 + 0.085 * jitterEnv * buzzB - 0.12 * brace + 0.05 * squareUp,
    roll: 0.13 * jitterEnv * buzzA + 0.09 * jolt2 - 0.08 * brace,
    sx,
    sy: safeSy,
    sz,
    headPitch: -0.44 * pulse(q, 0.01, 0.075, 0.32) + 0.14 * brace,
    headYaw: 0.16 * jitterEnv * buzzB + 0.14 * jolt1 - 0.10 * brace,
    headRoll: 0.18 * jitterEnv * buzzA - 0.09 * brace,
    armL: -0.78 * jolt1 - 0.36 * jolt2 - 0.38 * brace + 0.15 * jitterEnv * buzzA,
    armR: -0.84 * jolt1 - 0.32 * jolt2 - 0.34 * brace - 0.15 * jitterEnv * buzzB,
    wing: 0.78 * jolt1 + 0.42 * jolt2 + 0.24 * brace,
    frontLeg: -0.48 * brace + 0.12 * squareUp,
    backLeg: 0.44 * brace + 0.18 * jolt1,
    landBounce: clamp(0.56 * pulse(q, 0.19, 0.26, 0.38) + 0.32 * squareUp, 0, 1),
  };
}

function sparkburstBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= SPARKBURST_END) {
    return { ...ZERO_BLUR };
  }
  const rel = pulse(age, 0.23, SPARKBURST_RELEASE, 0.39);
  const imp = pulse(age, SPARKBURST_IMPACT - 0.03, SPARKBURST_IMPACT + 0.015, SPARKBURST_IMPACT + 0.14);
  const echo = pulse(age, SPARKBURST_IMPACT + 0.06, SPARKBURST_IMPACT + 0.095, SPARKBURST_IMPACT + 0.18);
  const strength = max(0.42 * rel, 0.56 * imp, 0.30 * echo);
  if (strength < 1e-4) return { ...ZERO_BLUR };

  const isImpact = imp >= rel || echo >= rel;
  return makeBlur(
    strength,
    isImpact ? 0.52 : 0.86,
    isImpact ? -0.14 : 0.12,
    isImpact ? 0.48 : 0.18,
  );
}

export const SPARKBURST_PROFILE: RangedSpellProfile = {
  kind: "sparkburst",
  releaseAt: SPARKBURST_RELEASE,
  impactAt: SPARKBURST_IMPACT,
  casterEnd: SPARKBURST_CASTER_END,
  end: SPARKBURST_END,
  foleyCues: SPARKBURST_FOLEY,
  stepCues: SPARKBURST_STEPS,
  casterPose: sparkburstCasterPose,
  defenderPose: sparkburstDefenderPose,
  blur: sparkburstBlur,
};

// ---------------------------------------------------------------------------
// 2. LIGHTNING: Skyward summon rear-up -> pause -> violent strike-call -> overhead crush
// ---------------------------------------------------------------------------

const LIGHTNING_RELEASE = 0.42;
const LIGHTNING_IMPACT = 0.98;
const LIGHTNING_CASTER_END = 1.24;
const LIGHTNING_END = 1.62;

const LIGHTNING_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.08, phase: "charge", intensity: 0.78 },
  { id: 2, time: LIGHTNING_RELEASE, phase: "release", intensity: 0.96 },
  { id: 3, time: 0.70, phase: "sustain", intensity: 0.62 },
  { id: 4, time: LIGHTNING_IMPACT, phase: "impact", intensity: 1.0 },
  { id: 5, time: 1.07, phase: "aftermath", intensity: 0.72 },
];

const LIGHTNING_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.14, target: "caster", intensity: 0.64, kind: "launch" },
  { id: 2, time: 0.43, target: "caster", intensity: 0.88, kind: "skid" },
  { id: 3, time: 1.00, target: "defender", intensity: 0.92, kind: "skid" },
  { id: 4, time: 1.08, target: "caster", intensity: 0.48, kind: "stride" },
  { id: 5, time: 1.28, target: "defender", intensity: 0.68, kind: "skid" },
  { id: 6, time: 1.48, target: "defender", intensity: 0.44, kind: "stride" },
];

function lightningCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= LIGHTNING_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Grounded gather dip -> dramatic skyward summon rear-up with atmospheric pause (0.25-0.36s).
  const gather = pulse(age, 0.0, 0.08, 0.17);
  const summonRear = plateau(age, 0.11, 0.24, 0.36, 0.415);
  const tenseHum = plateau(age, 0.21, 0.26, 0.355, 0.405);
  const hum = sin(age * 68);

  // Violent downward strike-call snap at releaseAt (0.42s).
  const strikeCall = pulse(age, 0.36, LIGHTNING_RELEASE, 0.68);
  const commandHold = plateau(age, 0.44, 0.56, 0.78, 0.98);
  const settle1 = pulse(age, 0.86, 1.02, 1.16);
  const settle2 = pulse(age, 1.04, 1.14, LIGHTNING_CASTER_END);

  const sy =
    1 -
    0.12 * gather +
    0.25 * summonRear -
    0.23 * strikeCall -
    0.08 * commandHold -
    0.05 * settle1 -
    0.03 * settle2;
  const zBias = 1 + 0.05 * gather - 0.10 * summonRear + 0.12 * strikeCall;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: 0.018 * tenseHum * hum - 0.03 * settle1,
    y: max(0, 0.145 * summonRear),
    z: -0.11 * gather - 0.16 * summonRear + 0.28 * strikeCall + 0.10 * commandHold,
    pitch:
      0.16 * gather -
      0.44 * summonRear +
      0.41 * strikeCall +
      0.14 * commandHold -
      0.06 * settle1 +
      0.04 * settle2,
    yaw: -0.14 * summonRear + 0.22 * strikeCall + 0.032 * tenseHum * hum,
    roll: 0.04 * tenseHum * sin(age * 79 + 0.9) + 0.10 * strikeCall - 0.04 * settle1,
    sx,
    sy: safeSy,
    sz,
    headPitch:
      -0.12 * gather -
      0.48 * summonRear +
      0.34 * strikeCall +
      0.10 * commandHold -
      0.04 * settle1,
    headYaw: 0.08 * summonRear - 0.12 * strikeCall + 0.04 * tenseHum * hum,
    headRoll: 0.05 * tenseHum * sin(age * 73),
    armL: 0.28 * gather - 1.32 * summonRear + 0.94 * strikeCall + 0.24 * commandHold,
    armR: 0.28 * gather - 1.32 * summonRear + 0.94 * strikeCall + 0.24 * commandHold,
    wing: 0.35 * gather + 1.08 * summonRear - 0.96 * strikeCall - 0.22 * commandHold,
    frontLeg: 0.24 * gather - 0.36 * summonRear + 0.48 * strikeCall - 0.18 * settle1,
    backLeg: -0.26 * gather + 0.40 * summonRear - 0.36 * strikeCall + 0.16 * settle1,
    landBounce: clamp(0.76 * pulse(age, 0.39, 0.45, 0.57) + 0.32 * settle2, 0, 1),
  };
}

function lightningDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= LIGHTNING_IMPACT || age >= LIGHTNING_END) {
    return neutralRangedDefenderPose();
  }

  const q = age - LIGHTNING_IMPACT; // 0 .. 0.64s
  const dur = LIGHTNING_END - LIGHTNING_IMPACT;
  // Heavy downward overhead compression + secondary thunderbolt re-strike (+0.083s).
  const crush1 = pulse(q, 0.0, 0.06, 0.32);
  const crush2 = pulse(q, 0.065, 0.115, 0.30);
  const spasmEnv = plateau(q, 0.0, 0.045, 0.22, 0.36);
  const spasmA = sin(q * 78);
  const spasmB = sin(q * 63 + 1.4);

  // Staggered knee-catch recovery settling cleanly after casterEnd (1.24s).
  const driveBack = smoothstep(q, 0.0, 0.10) * (1 - smoothstep(q, 0.36, 0.61));
  const kneeCatch = pulse(q, 0.20, 0.33, 0.54);
  const riseStep = pulse(q, 0.42, 0.52, dur);

  const sy =
    1 -
    0.29 * crush1 -
    0.09 * crush2 -
    0.13 * kneeCatch -
    0.05 * riseStep +
    0.025 * spasmEnv * spasmA;
  const zBias = 1 + 0.08 * crush1 - 0.05 * kneeCatch;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: 0.036 * spasmEnv * spasmA - 0.095 * kneeCatch + 0.03 * riseStep,
    y: 0,
    z: -0.19 * driveBack - 0.07 * kneeCatch,
    pitch: 0.33 * crush1 + 0.12 * crush2 + 0.22 * kneeCatch - 0.08 * riseStep,
    yaw: 0.095 * spasmEnv * spasmB - 0.18 * kneeCatch + 0.06 * riseStep,
    roll: 0.14 * spasmEnv * spasmA - 0.15 * kneeCatch + 0.04 * riseStep,
    sx,
    sy: safeSy,
    sz,
    headPitch: 0.42 * crush1 + 0.16 * crush2 - 0.18 * kneeCatch - 0.05 * riseStep,
    headYaw: 0.15 * spasmEnv * spasmB + 0.12 * kneeCatch,
    headRoll: 0.18 * spasmEnv * spasmA - 0.10 * kneeCatch,
    armL: 0.86 * crush1 + 0.30 * crush2 - 0.46 * kneeCatch + 0.14 * spasmEnv * spasmA,
    armR: 0.86 * crush1 + 0.30 * crush2 - 0.38 * kneeCatch - 0.14 * spasmEnv * spasmB,
    wing: -0.82 * crush1 + 0.48 * kneeCatch + 0.20 * spasmEnv * spasmA,
    frontLeg: 0.46 * crush1 - 0.54 * kneeCatch + 0.14 * riseStep,
    backLeg: -0.34 * crush1 + 0.48 * kneeCatch - 0.10 * riseStep,
    landBounce: clamp(0.86 * pulse(q, 0.0, 0.07, 0.22) + 0.48 * pulse(q, 0.24, 0.32, 0.44), 0, 1),
  };
}

function lightningBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= LIGHTNING_END) {
    return { ...ZERO_BLUR };
  }
  const strikeSnap = pulse(age, 0.37, LIGHTNING_RELEASE, 0.52);
  const boltHit = pulse(age, LIGHTNING_IMPACT - 0.03, LIGHTNING_IMPACT + 0.015, LIGHTNING_IMPACT + 0.14);
  const boltEcho = pulse(age, LIGHTNING_IMPACT + 0.06, LIGHTNING_IMPACT + 0.09, LIGHTNING_IMPACT + 0.18);
  const strength = max(0.46 * strikeSnap, 0.64 * boltHit, 0.36 * boltEcho);
  if (strength < 1e-4) return { ...ZERO_BLUR };

  const isImpact = boltHit >= strikeSnap || boltEcho >= strikeSnap;
  return makeBlur(
    strength,
    isImpact ? 0.05 : 0.12,
    isImpact ? -1.0 : -0.94,
    isImpact ? 0.36 : 0.18,
  );
}

export const LIGHTNING_PROFILE: RangedSpellProfile = {
  kind: "lightning",
  releaseAt: LIGHTNING_RELEASE,
  impactAt: LIGHTNING_IMPACT,
  casterEnd: LIGHTNING_CASTER_END,
  end: LIGHTNING_END,
  foleyCues: LIGHTNING_FOLEY,
  stepCues: LIGHTNING_STEPS,
  casterPose: lightningCasterPose,
  defenderPose: lightningDefenderPose,
  blur: lightningBlur,
};

// ---------------------------------------------------------------------------
// 3. SHARDS: Grounded agile stance -> syncopated 1-2-3 crystal volley kicks -> 3 piercing flinches
// ---------------------------------------------------------------------------

const SHARDS_RELEASE = 0.30;
const SHARDS_KICK2 = 0.40;
const SHARDS_KICK3 = 0.57; // Uneven 1-2-pause-3 spacing (0.10s then 0.17s)
const SHARDS_SUB1 = 0.62;
const SHARDS_SUB2 = 0.71;
const SHARDS_IMPACT = 0.86; // Uneven 1-2-pause-3 impacts (0.09s then 0.15s)
const SHARDS_CASTER_END = 1.16;
const SHARDS_END = 1.48;

const SHARDS_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.06, phase: "charge", intensity: 0.58 },
  { id: 2, time: SHARDS_RELEASE, phase: "release", beat: 1, intensity: 0.72 },
  { id: 3, time: SHARDS_KICK2, phase: "volley", beat: 2, intensity: 0.80 },
  { id: 4, time: SHARDS_KICK3, phase: "volley", beat: 3, intensity: 0.94 },
  { id: 5, time: SHARDS_SUB1, phase: "impact", beat: 1, intensity: 0.58 },
  { id: 6, time: SHARDS_SUB2, phase: "impact", beat: 2, intensity: 0.70 },
  { id: 7, time: SHARDS_IMPACT, phase: "impact", beat: 3, intensity: 0.98 },
  { id: 8, time: 1.02, phase: "aftermath", intensity: 0.45 },
];

const SHARDS_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.29, target: "caster", intensity: 0.62, kind: "launch" },
  { id: 2, time: 0.39, target: "caster", intensity: 0.68, kind: "launch" },
  { id: 3, time: 0.56, target: "caster", intensity: 0.86, kind: "launch" },
  { id: 4, time: 0.74, target: "caster", intensity: 0.58, kind: "skid" },
  { id: 5, time: 1.00, target: "caster", intensity: 0.44, kind: "stride" },
  { id: 6, time: 1.04, target: "defender", intensity: 0.78, kind: "skid" },
  { id: 7, time: 1.32, target: "defender", intensity: 0.44, kind: "stride" },
];

function shardsCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= SHARDS_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Agile grounded stance coil -> syncopated 1-2-pause-3 volley kicks with crisp recoil pulses.
  const stance = pulse(age, 0.0, 0.14, 0.265);
  const kick1 = pulse(age, 0.245, SHARDS_RELEASE, 0.365);
  const recoil1 = pulse(age, 0.32, 0.355, 0.39);
  const kick2 = pulse(age, 0.355, SHARDS_KICK2, 0.475);
  const recoil2 = pulse(age, 0.435, 0.485, 0.545);
  // Deliberate micro-pause chamber before the heavier Beat 3 finisher kick.
  const chamber3 = plateau(age, 0.455, 0.495, 0.525, 0.56);
  const kick3 = pulse(age, 0.515, SHARDS_KICK3, 0.74);
  const kick3Hop = pulse(age, 0.535, 0.59, 0.695);
  const recoil3 = pulse(age, 0.66, 0.77, 0.96);
  const settle1 = pulse(age, 0.86, 0.99, 1.11);
  const settle2 = pulse(age, 0.98, 1.07, SHARDS_CASTER_END);

  const sy =
    1 -
    0.15 * stance +
    0.08 * kick1 -
    0.07 * recoil1 +
    0.10 * kick2 -
    0.08 * recoil2 -
    0.14 * chamber3 +
    0.15 * kick3 -
    0.11 * recoil3 -
    0.05 * settle1 -
    0.03 * settle2;
  const zBias =
    1 +
    0.04 * stance +
    0.10 * kick1 +
    0.12 * kick2 -
    0.10 * chamber3 +
    0.18 * kick3 -
    0.08 * recoil3;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: 0.05 * kick1 - 0.065 * kick2 + 0.08 * kick3 - 0.03 * settle1,
    y: max(0, 0.085 * kick3Hop),
    z:
      -0.14 * stance +
      0.18 * kick1 -
      0.08 * recoil1 +
      0.22 * kick2 -
      0.10 * recoil2 -
      0.15 * chamber3 +
      0.34 * kick3 -
      0.16 * recoil3 -
      0.04 * settle1,
    pitch:
      0.18 * stance +
      0.16 * kick1 -
      0.10 * recoil1 +
      0.20 * kick2 -
      0.14 * chamber3 +
      0.28 * kick3 -
      0.14 * recoil3 +
      0.07 * settle1,
    yaw:
      -0.22 * stance +
      0.28 * kick1 -
      0.34 * kick2 -
      0.28 * chamber3 +
      0.44 * kick3 -
      0.14 * recoil3 +
      0.06 * settle1,
    roll:
      -0.08 * stance +
      0.11 * kick1 -
      0.14 * kick2 -
      0.10 * chamber3 +
      0.18 * kick3 -
      0.06 * recoil3,
    sx,
    sy: safeSy,
    sz,
    headPitch:
      -0.12 * stance +
      0.18 * kick1 +
      0.22 * kick2 -
      0.22 * chamber3 +
      0.30 * kick3 -
      0.10 * recoil3,
    headYaw: -0.18 * kick1 + 0.22 * kick2 + 0.16 * chamber3 - 0.28 * kick3,
    headRoll: -0.07 * kick1 + 0.09 * kick2 - 0.11 * kick3,
    armL: 0.22 * stance + 0.34 * kick1 - 0.86 * kick2 + 0.42 * chamber3 - 1.15 * kick3 + 0.25 * recoil3,
    armR: 0.22 * stance - 0.78 * kick1 + 0.38 * kick2 + 0.48 * chamber3 - 1.24 * kick3 + 0.25 * recoil3,
    wing: 0.45 * stance - 0.55 * kick1 - 0.62 * kick2 + 0.68 * chamber3 - 1.02 * kick3 + 0.30 * recoil3,
    frontLeg: 0.22 * stance + 0.62 * kick1 - 0.34 * kick2 - 0.36 * chamber3 + 0.86 * kick3 - 0.32 * recoil3,
    backLeg: -0.24 * stance - 0.34 * kick1 + 0.66 * kick2 + 0.38 * chamber3 - 0.52 * kick3 + 0.28 * recoil3,
    landBounce: clamp(0.48 * pulse(age, 0.68, 0.75, 0.88) + 0.32 * settle2, 0, 1),
  };
}

function shardsDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= SHARDS_SUB1 || age >= SHARDS_END) {
    return neutralRangedDefenderPose();
  }

  // 3 escalating uneven piercing flinches (beat 1 right, beat 2 sharper left, beat 3 deep finisher).
  const flinch1 = pulse(age, SHARDS_SUB1, 0.665, 0.745);
  const flinch2 = pulse(age, SHARDS_SUB2, 0.76, 0.875);
  const hit3 = pulse(age, SHARDS_IMPACT, 0.93, 1.18);
  const hit3Onset = smoothstep(age, SHARDS_IMPACT, 0.935);
  const recover =
    0.55 * smoothstep(age, 1.12, 1.32) + 0.45 * smoothstep(age, 1.28, SHARDS_END);
  const rem = 1 - recover;

  const rearPlant = pulse(age, 0.96, 1.09, 1.34);
  const squareUp = pulse(age, 1.24, 1.35, SHARDS_END);

  const sy =
    1 -
    0.07 * flinch1 -
    0.11 * flinch2 -
    0.18 * hit3 -
    0.10 * rearPlant -
    0.04 * squareUp;
  const zBias = 1 - 0.04 * flinch1 - 0.06 * flinch2 - 0.10 * hit3 + 0.06 * rearPlant;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  const head1 = pulse(age, SHARDS_SUB1 + 0.01, 0.675, 0.755);
  const head2 = pulse(age, SHARDS_SUB2 + 0.01, 0.77, 0.885);
  const head3 = pulse(age, SHARDS_IMPACT + 0.018, 0.95, 1.22);

  return {
    x: (0.065 * flinch1 - 0.085 * flinch2 + 0.055 * rearPlant - 0.02 * squareUp) * rem,
    y: 0,
    z: (-0.095 * flinch1 - 0.155 * flinch2 - 0.34 * hit3Onset) * rem,
    pitch: -0.12 * flinch1 - 0.18 * flinch2 - 0.34 * hit3 + 0.21 * rearPlant - 0.06 * squareUp,
    yaw: (0.22 * flinch1 - 0.29 * flinch2 + 0.20 * hit3 - 0.12 * rearPlant) * rem,
    roll: (0.12 * flinch1 - 0.16 * flinch2 + 0.11 * rearPlant) * rem,
    sx,
    sy: safeSy,
    sz,
    headPitch: -0.24 * head1 - 0.30 * head2 - 0.48 * head3 + 0.14 * rearPlant,
    headYaw: 0.34 * head1 - 0.42 * head2 + 0.22 * head3 - 0.10 * rearPlant,
    headRoll: 0.16 * head1 - 0.21 * head2 + 0.10 * head3,
    armL: -0.34 * flinch1 - 0.24 * flinch2 - 0.72 * hit3 - 0.36 * rearPlant,
    armR: -0.24 * flinch1 - 0.44 * flinch2 - 0.74 * hit3 - 0.32 * rearPlant,
    wing: 0.36 * flinch1 + 0.48 * flinch2 + 0.84 * hit3 + 0.26 * rearPlant,
    frontLeg: -0.52 * rearPlant + 0.12 * squareUp,
    backLeg: 0.50 * rearPlant + 0.22 * hit3,
    landBounce: clamp(0.64 * pulse(age, 1.00, 1.08, 1.22) + 0.30 * squareUp, 0, 1),
  };
}

function shardsBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= SHARDS_END) {
    return { ...ZERO_BLUR };
  }
  const k1 = 0.24 * pulse(age, 0.26, SHARDS_RELEASE, 0.355);
  const k2 = 0.30 * pulse(age, 0.365, SHARDS_KICK2, 0.46);
  const k3 = 0.44 * pulse(age, 0.525, SHARDS_KICK3, 0.67);
  const i1 = 0.22 * pulse(age, SHARDS_SUB1 - 0.02, SHARDS_SUB1 + 0.015, SHARDS_SUB1 + 0.09);
  const i2 = 0.28 * pulse(age, SHARDS_SUB2 - 0.02, SHARDS_SUB2 + 0.015, SHARDS_SUB2 + 0.095);
  const i3 = 0.56 * pulse(age, SHARDS_IMPACT - 0.03, SHARDS_IMPACT + 0.015, SHARDS_IMPACT + 0.14);
  const strength = max(k1, k2, k3, i1, i2, i3);
  if (strength < 1e-4) return { ...ZERO_BLUR };

  const isHit3 = i3 >= max(k1, k2, k3, i1, i2);
  return makeBlur(strength, 0.88, isHit3 ? 0.10 : 0.16, isHit3 ? 0.28 : 0.14);
}

export const SHARDS_PROFILE: RangedSpellProfile = {
  kind: "shards",
  releaseAt: SHARDS_RELEASE,
  impactAt: SHARDS_IMPACT,
  subBeats: [SHARDS_SUB1, SHARDS_SUB2],
  casterEnd: SHARDS_CASTER_END,
  end: SHARDS_END,
  foleyCues: SHARDS_FOLEY,
  stepCues: SHARDS_STEPS,
  casterPose: shardsCasterPose,
  defenderPose: shardsDefenderPose,
  blur: shardsBlur,
};

// ---------------------------------------------------------------------------
// 4. CRYSTALBURST: Heavy compression coil -> athletic leap-stomp -> floor spike pop + catch-step
// ---------------------------------------------------------------------------

const CRYSTALBURST_RELEASE = 0.38;
const CRYSTALBURST_IMPACT = 0.94;
const CRYSTALBURST_CASTER_END = 1.24;
const CRYSTALBURST_END = 1.58;

const CRYSTALBURST_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.06, phase: "charge", intensity: 0.74 },
  { id: 2, time: CRYSTALBURST_RELEASE, phase: "release", intensity: 0.96 },
  { id: 3, time: 0.64, phase: "sustain", intensity: 0.68 },
  { id: 4, time: CRYSTALBURST_IMPACT, phase: "impact", intensity: 1.0 },
  { id: 5, time: 1.22, phase: "aftermath", intensity: 0.54 },
];

const CRYSTALBURST_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.14, target: "caster", intensity: 0.85, kind: "launch" },
  { id: 2, time: CRYSTALBURST_RELEASE, target: "caster", intensity: 0.96, kind: "skid" },
  { id: 3, time: 0.98, target: "caster", intensity: 0.56, kind: "stride" },
  { id: 4, time: 1.14, target: "caster", intensity: 0.44, kind: "stride" },
  { id: 5, time: 1.22, target: "defender", intensity: 0.82, kind: "skid" },
  { id: 6, time: 1.44, target: "defender", intensity: 0.46, kind: "stride" },
];

function crystalburstCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= CRYSTALBURST_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Heavy compression coil -> athletic leap -> thunderous stomp at releaseAt (0.38s).
  const heavyCoil = pulse(age, 0.0, 0.11, 0.19);
  const leap = pulse(age, 0.125, 0.255, 0.375);
  const stomp = pulse(age, 0.34, CRYSTALBURST_RELEASE + 0.025, 0.64);
  const braceHold = plateau(age, 0.44, 0.56, 0.78, 0.96);
  const step1 = pulse(age, 0.88, 1.00, 1.14);
  const step2 = pulse(age, 1.04, 1.14, CRYSTALBURST_CASTER_END);

  const sy =
    1 -
    0.26 * heavyCoil +
    0.21 * leap -
    0.30 * stomp -
    0.10 * braceHold -
    0.06 * step1 -
    0.03 * step2;
  const zBias = 1 + 0.07 * heavyCoil - 0.06 * leap + 0.10 * stomp;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: -0.03 * step1 + 0.02 * step2,
    y: max(0, 0.52 * leap),
    z: -0.19 * heavyCoil - 0.08 * leap + 0.34 * stomp + 0.14 * braceHold + 0.04 * step1,
    pitch:
      0.32 * heavyCoil -
      0.28 * leap +
      0.43 * stomp +
      0.16 * braceHold -
      0.08 * step1 +
      0.04 * step2,
    yaw: -0.10 * heavyCoil + 0.14 * stomp - 0.06 * step1,
    roll: -0.06 * leap + 0.08 * stomp - 0.05 * step1,
    sx,
    sy: safeSy,
    sz,
    headPitch: -0.18 * heavyCoil - 0.24 * leap + 0.32 * stomp + 0.12 * braceHold,
    headYaw: -0.08 * stomp + 0.05 * step1,
    headRoll: -0.05 * stomp,
    armL: 0.44 * heavyCoil - 1.30 * leap + 0.98 * stomp + 0.28 * braceHold,
    armR: 0.44 * heavyCoil - 1.30 * leap + 0.98 * stomp + 0.28 * braceHold,
    wing: 0.52 * heavyCoil + 1.08 * leap - 1.02 * stomp - 0.24 * braceHold,
    frontLeg: 0.38 * heavyCoil - 0.44 * leap + 0.58 * stomp - 0.22 * step1,
    backLeg: -0.40 * heavyCoil + 0.46 * leap - 0.38 * stomp + 0.18 * step1,
    landBounce: clamp(0.92 * pulse(age, 0.365, 0.42, 0.56) + 0.34 * step2, 0, 1),
  };
}

function crystalburstDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= CRYSTALBURST_IMPACT || age >= CRYSTALBURST_END) {
    return neutralRangedDefenderPose();
  }

  const q = age - CRYSTALBURST_IMPACT; // 0 .. 0.64s
  const dur = CRYSTALBURST_END - CRYSTALBURST_IMPACT;

  // Popped briefly off heels (y > 0) by erupting floor spikes, then touchdown squash & catch-step.
  const spikePop = pulse(q, 0.0, 0.10, 0.28);
  const knockBack = smoothstep(q, 0.0, 0.11) * (1 - smoothstep(q, 0.36, 0.61));
  const landSquash = pulse(q, 0.24, 0.31, 0.48);
  const catchStep = pulse(q, 0.26, 0.37, 0.56);
  const squareUp = pulse(q, 0.44, 0.53, dur);

  const sy =
    1 +
    0.16 * spikePop -
    0.20 * landSquash -
    0.06 * catchStep -
    0.04 * squareUp;
  const zBias = 1 - 0.06 * spikePop + 0.08 * landSquash;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: 0.115 * catchStep - 0.035 * squareUp,
    y: max(0, 0.29 * spikePop),
    z: -0.27 * knockBack - 0.07 * catchStep,
    pitch: -0.44 * spikePop + 0.25 * landSquash + 0.10 * catchStep - 0.07 * squareUp,
    yaw: 0.24 * spikePop - 0.18 * catchStep + 0.06 * squareUp,
    roll: 0.19 * spikePop - 0.13 * catchStep + 0.04 * squareUp,
    sx,
    sy: safeSy,
    sz,
    headPitch: -0.54 * pulse(q, 0.01, 0.11, 0.32) + 0.22 * landSquash,
    headYaw: 0.18 * spikePop - 0.14 * catchStep,
    headRoll: 0.14 * spikePop - 0.09 * catchStep,
    armL: -1.14 * spikePop + 0.42 * landSquash - 0.24 * catchStep,
    armR: -0.96 * spikePop - 0.52 * catchStep,
    wing: 0.90 * spikePop + 0.32 * landSquash,
    frontLeg: 0.56 * spikePop - 0.52 * catchStep + 0.12 * squareUp,
    backLeg: -0.38 * spikePop + 0.44 * catchStep,
    landBounce: clamp(0.80 * pulse(q, 0.25, 0.305, 0.43) + 0.30 * squareUp, 0, 1),
  };
}

function crystalburstBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= CRYSTALBURST_END) {
    return { ...ZERO_BLUR };
  }
  const stompBlur = pulse(age, 0.32, CRYSTALBURST_RELEASE, 0.48);
  const spireBlur = pulse(
    age,
    CRYSTALBURST_IMPACT - 0.03,
    CRYSTALBURST_IMPACT + 0.025,
    CRYSTALBURST_IMPACT + 0.17,
  );
  const strength = max(0.44 * stompBlur, 0.62 * spireBlur);
  if (strength < 1e-4) return { ...ZERO_BLUR };

  const isEruption = spireBlur >= stompBlur;
  return makeBlur(
    strength,
    isEruption ? 0.10 : 0.22,
    isEruption ? 0.98 : -0.92,
    isEruption ? 0.32 : 0.20,
  );
}

export const CRYSTALBURST_PROFILE: RangedSpellProfile = {
  kind: "crystalburst",
  releaseAt: CRYSTALBURST_RELEASE,
  impactAt: CRYSTALBURST_IMPACT,
  casterEnd: CRYSTALBURST_CASTER_END,
  end: CRYSTALBURST_END,
  foleyCues: CRYSTALBURST_FOLEY,
  stepCues: CRYSTALBURST_STEPS,
  casterPose: crystalburstCasterPose,
  defenderPose: crystalburstDefenderPose,
  blur: crystalburstBlur,
};

// ---------------------------------------------------------------------------
// 5. GUST: Sweeping wing/arm draw-back -> wide asymmetric cross-body gale slash -> diagonal shear
// ---------------------------------------------------------------------------

const GUST_RELEASE = 0.30;
const GUST_IMPACT = 0.86;
const GUST_CASTER_END = 1.14;
const GUST_END = 1.48;

const GUST_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.06, phase: "charge", intensity: 0.60 },
  { id: 2, time: GUST_RELEASE, phase: "release", intensity: 0.90 },
  { id: 3, time: GUST_IMPACT, phase: "impact", intensity: 0.92 },
  { id: 4, time: 1.06, phase: "aftermath", intensity: 0.44 },
];

const GUST_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.10, target: "caster", intensity: 0.48, kind: "skid" },
  { id: 2, time: 0.29, target: "caster", intensity: 0.76, kind: "launch" },
  { id: 3, time: 0.58, target: "caster", intensity: 0.52, kind: "skid" },
  { id: 4, time: 0.96, target: "caster", intensity: 0.42, kind: "stride" },
  { id: 5, time: 1.11, target: "defender", intensity: 0.74, kind: "skid" },
  { id: 6, time: 1.28, target: "defender", intensity: 0.52, kind: "stride" },
];

function gustCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= GUST_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Sweeping asymmetric draw-back -> wide cross-body gale slash -> pivot check & nimble return.
  const drawBack = pulse(age, 0.0, 0.16, 0.285);
  const slash = pulse(age, 0.22, GUST_RELEASE + 0.015, 0.52);
  const slashLift = pulse(age, 0.25, 0.32, 0.43);
  const follow = pulse(age, 0.44, 0.60, 0.86);
  const step1 = pulse(age, 0.76, 0.91, 1.06);
  const step2 = pulse(age, 0.92, 1.03, GUST_CASTER_END);

  const sy =
    1 +
    0.08 * drawBack -
    0.09 * slash -
    0.08 * follow -
    0.04 * step1 -
    0.02 * step2;
  const zBias = 1 - 0.06 * drawBack + 0.17 * slash - 0.05 * follow;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: -0.15 * drawBack + 0.17 * slash + 0.10 * follow - 0.04 * step1,
    y: max(0, 0.085 * slashLift),
    z: -0.20 * drawBack + 0.31 * slash + 0.08 * follow - 0.04 * step1,
    pitch: -0.11 * drawBack + 0.24 * slash + 0.10 * follow - 0.05 * step1,
    yaw: -0.58 * drawBack + 0.66 * slash + 0.26 * follow - 0.08 * step1,
    roll: -0.21 * drawBack + 0.27 * slash + 0.10 * follow - 0.04 * step1,
    sx,
    sy: safeSy,
    sz,
    headPitch: -0.10 * drawBack + 0.18 * slash + 0.06 * follow,
    headYaw: 0.32 * drawBack - 0.38 * slash - 0.14 * follow,
    headRoll: 0.12 * drawBack - 0.15 * slash,
    armL: -0.36 * drawBack + 0.64 * slash + 0.22 * follow,
    armR: 1.08 * drawBack - 1.36 * slash - 0.35 * follow + 0.14 * step1,
    wing: 1.12 * drawBack - 1.16 * slash - 0.26 * follow + 0.14 * step1,
    frontLeg: 0.24 * drawBack - 0.44 * slash + 0.28 * follow - 0.16 * step1,
    backLeg: -0.32 * drawBack + 0.54 * slash - 0.20 * follow + 0.14 * step1,
    landBounce: clamp(0.45 * pulse(age, 0.50, 0.58, 0.72) + 0.28 * step2, 0, 1),
  };
}

function gustDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= GUST_IMPACT || age >= GUST_END) {
    return neutralRangedDefenderPose();
  }

  const q = age - GUST_IMPACT; // 0 .. 0.62s
  const dur = GUST_END - GUST_IMPACT;

  // Leaned & pushed diagonally sideways (+x) and back (-z) with two bracing catch-steps.
  const shear = smoothstep(q, 0.0, 0.10) * (1 - smoothstep(q, 0.34, 0.59));
  const galeSnap = pulse(q, 0.0, 0.095, 0.34);
  const catch1 = pulse(q, 0.16, 0.26, 0.46);
  const catch2 = pulse(q, 0.33, 0.43, dur);

  const sy =
    1 -
    0.13 * galeSnap -
    0.10 * catch1 -
    0.05 * catch2;
  const zBias = 1 - 0.09 * galeSnap + 0.06 * catch1;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: 0.34 * shear + 0.06 * catch1 - 0.03 * catch2,
    y: 0,
    z: -0.30 * shear - 0.05 * catch1,
    pitch: -0.22 * galeSnap + 0.19 * catch1 - 0.06 * catch2,
    yaw: -0.34 * galeSnap - 0.12 * catch1 + 0.08 * catch2,
    roll: -0.35 * galeSnap + 0.14 * catch1 - 0.05 * catch2,
    sx,
    sy: safeSy,
    sz,
    headPitch: -0.25 * pulse(q, 0.012, 0.11, 0.36) + 0.12 * catch1,
    headYaw: -0.45 * pulse(q, 0.012, 0.11, 0.38) + 0.16 * catch1,
    headRoll: -0.28 * galeSnap + 0.10 * catch1,
    armL: -0.84 * galeSnap - 0.32 * catch1 + 0.14 * catch2,
    armR: 0.56 * galeSnap - 0.44 * catch1 + 0.10 * catch2,
    wing: 0.80 * galeSnap + 0.34 * catch1,
    frontLeg: -0.54 * catch1 + 0.16 * catch2,
    backLeg: 0.48 * catch1 + 0.22 * galeSnap - 0.12 * catch2,
    landBounce: clamp(
      0.58 * pulse(q, 0.19, 0.255, 0.37) + 0.38 * pulse(q, 0.36, 0.43, 0.54),
      0,
      1,
    ),
  };
}

function gustBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= GUST_END) {
    return { ...ZERO_BLUR };
  }
  const slashBlur = pulse(age, 0.24, GUST_RELEASE + 0.01, 0.44);
  const impactBlur = pulse(age, GUST_IMPACT - 0.03, GUST_IMPACT + 0.02, GUST_IMPACT + 0.16);
  const strength = max(0.48 * slashBlur, 0.56 * impactBlur);
  if (strength < 1e-4) return { ...ZERO_BLUR };

  const isImpact = impactBlur >= slashBlur;
  return makeBlur(
    strength,
    isImpact ? 0.90 : 0.94,
    isImpact ? 0.28 : 0.24,
    isImpact ? 0.22 : 0.16,
  );
}

export const GUST_PROFILE: RangedSpellProfile = {
  kind: "gust",
  releaseAt: GUST_RELEASE,
  impactAt: GUST_IMPACT,
  casterEnd: GUST_CASTER_END,
  end: GUST_END,
  foleyCues: GUST_FOLEY,
  stepCues: GUST_STEPS,
  casterPose: gustCasterPose,
  defenderPose: gustDefenderPose,
  blur: gustBlur,
};

// ---------------------------------------------------------------------------
// 6. WINDBURST: Deep gathering crouch -> rising rotational cyclone -> turbulent lift & swirl -> stomp
// ---------------------------------------------------------------------------

const WINDBURST_RELEASE = 0.36;
const WINDBURST_IMPACT = 0.92;
const WINDBURST_CASTER_END = 1.22;
const WINDBURST_END = 1.56;

const WINDBURST_FOLEY: readonly RangedFoleyCue[] = [
  { id: 1, time: 0.06, phase: "charge", intensity: 0.70 },
  { id: 2, time: WINDBURST_RELEASE, phase: "release", intensity: 0.92 },
  { id: 3, time: 0.62, phase: "sustain", intensity: 0.76 },
  { id: 4, time: WINDBURST_IMPACT, phase: "impact", intensity: 0.96 },
  { id: 5, time: 1.26, phase: "aftermath", intensity: 0.56 },
];

const WINDBURST_STEPS: readonly RangedStepCue[] = [
  { id: 1, time: 0.12, target: "caster", intensity: 0.56, kind: "skid" },
  { id: 2, time: 0.30, target: "caster", intensity: 0.80, kind: "launch" },
  { id: 3, time: 0.84, target: "caster", intensity: 0.64, kind: "skid" },
  { id: 4, time: 1.06, target: "caster", intensity: 0.42, kind: "stride" },
  { id: 5, time: 1.28, target: "defender", intensity: 0.84, kind: "skid" },
  { id: 6, time: 1.44, target: "defender", intensity: 0.46, kind: "stride" },
];

function windburstCasterPose(age: number): RangedCasterPose {
  if (!Number.isFinite(age) || age <= 0 || age >= WINDBURST_CASTER_END) {
    return neutralRangedCasterPose();
  }

  // Deep gathering crouch -> rising rotational cyclone channel -> buoyant touchdown & settle.
  const gather = pulse(age, 0.0, 0.14, 0.27);
  const channel = plateau(age, 0.21, 0.34, 0.64, 0.86);
  const surgePeak = pulse(age, 0.26, WINDBURST_RELEASE + 0.02, 0.62);
  const spinTorque = sin((age - 0.22) * 16.5);
  const spinCos = sin((age - 0.22) * 16.5 + 1.57);
  const touchdown = pulse(age, 0.78, 0.86, 1.02);
  const settle = pulse(age, 0.96, 1.08, WINDBURST_CASTER_END);

  const sy =
    1 -
    0.22 * gather +
    0.18 * channel +
    0.05 * surgePeak -
    0.14 * touchdown -
    0.05 * settle;
  const zBias = 1 + 0.06 * gather - 0.07 * channel + 0.06 * touchdown;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: 0.08 * channel * spinCos - 0.03 * settle,
    y: max(0, 0.28 * channel + 0.04 * surgePeak),
    z: -0.18 * gather + 0.16 * surgePeak + 0.06 * channel * spinTorque - 0.04 * touchdown,
    pitch: 0.30 * gather - 0.22 * channel + 0.16 * touchdown - 0.05 * settle,
    yaw: -0.46 * gather + 0.68 * surgePeak + 0.42 * channel * spinTorque - 0.08 * settle,
    roll: -0.14 * gather + 0.22 * channel * spinCos + 0.06 * touchdown,
    sx,
    sy: safeSy,
    sz,
    headPitch: -0.14 * gather - 0.24 * channel + 0.12 * touchdown,
    headYaw: 0.22 * gather - 0.34 * surgePeak - 0.24 * channel * spinTorque,
    headRoll: -0.14 * channel * spinCos,
    armL: 0.44 * gather - 1.12 * channel - 0.24 * surgePeak + 0.30 * touchdown,
    armR: 0.38 * gather - 0.88 * channel + 0.36 * channel * spinTorque + 0.30 * touchdown,
    wing: 0.56 * gather + 1.16 * channel - 0.38 * touchdown,
    frontLeg: 0.34 * gather - 0.32 * channel + 0.40 * touchdown - 0.16 * settle,
    backLeg: -0.36 * gather + 0.36 * channel - 0.28 * touchdown + 0.14 * settle,
    landBounce: clamp(0.66 * pulse(age, 0.80, 0.86, 0.98) + 0.30 * settle, 0, 1),
  };
}

function windburstDefenderPose(age: number): RangedDefenderPose {
  if (!Number.isFinite(age) || age <= WINDBURST_IMPACT || age >= WINDBURST_END) {
    return neutralRangedDefenderPose();
  }

  const q = age - WINDBURST_IMPACT; // 0 .. 0.64s
  const dur = WINDBURST_END - WINDBURST_IMPACT;

  // Buffeted & lifted slightly (y > 0) with rotational yaw swirl, then decisive stomp back to mark.
  const liftEnv = plateau(q, 0.0, 0.09, 0.23, 0.35);
  const swirlEnv = plateau(q, 0.0, 0.065, 0.24, 0.40);
  const swirlA = sin(q * 21.0);
  const swirlB = sin(q * 18.0 + 0.9);
  const shove = smoothstep(q, 0.0, 0.11) * (1 - smoothstep(q, 0.38, 0.61));
  const stompLand = pulse(q, 0.30, 0.37, 0.52);
  const returnStep = pulse(q, 0.45, 0.54, dur);

  const sy =
    1 +
    0.13 * liftEnv -
    0.19 * stompLand -
    0.05 * returnStep;
  const zBias = 1 - 0.06 * liftEnv + 0.08 * stompLand;
  const [sx, safeSy, sz] = volumeScale(sy, zBias);

  return {
    x: 0.16 * swirlEnv * swirlB + 0.05 * stompLand - 0.025 * returnStep,
    y: max(0, 0.245 * liftEnv),
    z: -0.28 * shove - 0.05 * stompLand,
    pitch: -0.30 * liftEnv + 0.23 * stompLand - 0.06 * returnStep,
    yaw: 0.56 * swirlEnv * swirlA - 0.14 * stompLand + 0.05 * returnStep,
    roll: 0.26 * swirlEnv * swirlB - 0.10 * stompLand,
    sx,
    sy: safeSy,
    sz,
    headPitch: -0.38 * liftEnv + 0.18 * stompLand,
    headYaw: 0.42 * swirlEnv * sin(q * 20.0 - 0.35) - 0.10 * stompLand,
    headRoll: 0.22 * swirlEnv * swirlA,
    armL: -1.04 * liftEnv + 0.32 * swirlEnv * swirlB + 0.36 * stompLand,
    armR: -0.96 * liftEnv - 0.32 * swirlEnv * swirlB - 0.40 * stompLand,
    wing: 0.94 * liftEnv + 0.32 * stompLand,
    frontLeg: 0.46 * liftEnv - 0.50 * stompLand + 0.12 * returnStep,
    backLeg: -0.36 * liftEnv + 0.46 * stompLand,
    landBounce: clamp(0.78 * pulse(q, 0.31, 0.37, 0.49) + 0.32 * returnStep, 0, 1),
  };
}

function windburstBlur(age: number): RangedBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= WINDBURST_END) {
    return { ...ZERO_BLUR };
  }
  const channelBlur = pulse(age, 0.25, WINDBURST_RELEASE + 0.02, 0.56);
  const impactBlur = pulse(
    age,
    WINDBURST_IMPACT - 0.03,
    WINDBURST_IMPACT + 0.03,
    WINDBURST_IMPACT + 0.22,
  );
  const strength = max(0.48 * channelBlur, 0.60 * impactBlur);
  if (strength < 1e-4) return { ...ZERO_BLUR };

  const isImpact = impactBlur >= channelBlur;
  return makeBlur(
    strength,
    isImpact ? 0.44 : 0.38,
    isImpact ? 0.64 : 0.72,
    isImpact ? 0.74 : 0.62,
  );
}

export const WINDBURST_PROFILE: RangedSpellProfile = {
  kind: "windburst",
  releaseAt: WINDBURST_RELEASE,
  impactAt: WINDBURST_IMPACT,
  casterEnd: WINDBURST_CASTER_END,
  end: WINDBURST_END,
  foleyCues: WINDBURST_FOLEY,
  stepCues: WINDBURST_STEPS,
  casterPose: windburstCasterPose,
  defenderPose: windburstDefenderPose,
  blur: windburstBlur,
};

export const RANGED_STORM_GEO_PROFILES: Record<RangedStormGeoSpell, RangedSpellProfile> = {
  sparkburst: SPARKBURST_PROFILE,
  lightning: LIGHTNING_PROFILE,
  shards: SHARDS_PROFILE,
  crystalburst: CRYSTALBURST_PROFILE,
  gust: GUST_PROFILE,
  windburst: WINDBURST_PROFILE,
};
