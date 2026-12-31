import { MathUtils } from "three";

const { clamp, smoothstep } = MathUtils;
const PI = Math.PI;

export const VICTORY_END = 1.24;
export const VICTORY_TAMER_END = 1.18;

export type VictoryRigKind =
  | "tamer"
  | "quadruped"
  | "biped"
  | "ent"
  | "owl"
  | "stag";

export interface VictoryCheerPose {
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
  armL: number;
  armR: number;
  wing: number;
  frontLeg: number;
  backLeg: number;
  landBounce: number;
  sparklePulse: number;
}

export type VictoryFoleyPhase = "hop1" | "land1" | "hop2" | "land2" | "sparkle";

export interface VictoryFoleyCue {
  id: number;
  time: number;
  phase: VictoryFoleyPhase;
  intensity: number;
}

export interface VictoryStepCue {
  id: number;
  time: number;
  intensity: number;
  kind: "launch" | "land" | "settle";
}

export const VICTORY_FOLEY_CUES: readonly VictoryFoleyCue[] = [
  { id: 0, time: 0.15, phase: "hop1", intensity: 0.86 },
  { id: 1, time: 0.30, phase: "sparkle", intensity: 0.94 },
  { id: 2, time: 0.48, phase: "land1", intensity: 0.82 },
  { id: 3, time: 0.59, phase: "hop2", intensity: 0.72 },
  { id: 4, time: 0.92, phase: "land2", intensity: 0.58 },
] as const;

export const VICTORY_STEP_CUES: readonly VictoryStepCue[] = [
  { id: 0, time: 0.14, intensity: 0.56, kind: "launch" },
  { id: 1, time: 0.48, intensity: 0.86, kind: "land" },
  { id: 2, time: 0.58, intensity: 0.48, kind: "launch" },
  { id: 3, time: 0.92, intensity: 0.62, kind: "land" },
  { id: 4, time: 1.08, intensity: 0.24, kind: "settle" },
] as const;

/** Smooth bell pulse in [0, 1] that vanishes identically outside (start, end). */
function pulse(t: number, start: number, peak: number, end: number): number {
  if (t <= start || t >= end) return 0;
  return smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));
}

/** C1-smooth airborne hop arc in [0, 1] with zero derivative at takeoff and touchdown. */
function hopArc(t: number, start: number, end: number, power = 1.2): number {
  if (t <= start || t >= end) return 0;
  const u = clamp((t - start) / (end - start), 0, 1);
  return Math.sin(u * PI) ** power;
}

/** Exact volume-preserving squash & stretch (sx * sy * sz === 1 within float64 precision). */
function volumeScale(
  sy: number,
  zBias = 1,
): { sx: number; sy: number; sz: number } {
  const safeSy = clamp(sy, 0.65, 1.35);
  const safeZ = clamp(zBias, 0.84, 1.2);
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

function neutralVictoryPose(): VictoryCheerPose {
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
    armL: 0,
    armR: 0,
    wing: 0,
    frontLeg: 0,
    backLeg: 0,
    landBounce: 0,
    sparklePulse: 0,
  };
}

function tamerVictoryPose(t: number): VictoryCheerPose {
  // Phase 1 (0.00..0.16s): Low coiled anticipation weight-shift.
  const coil = pulse(t, 0, 0.115, 0.205);

  // Phase 2 (0.16..0.52s): Triumphant skyward fist-pump + joyful hop (~0.24m).
  const hop = hopArc(t, 0.155, 0.515, 1.2);
  const launchStretch = pulse(t, 0.145, 0.235, 0.375);
  const fistPump = pulse(t, 0.15, 0.33, 0.58);

  // Phase 3 (0.50..0.68s): Cushioned landing squash peaking at 0.54s.
  const land = pulse(t, 0.485, 0.54, 0.675);

  // Phase 4 (0.65..1.18s): Proud second chest-lift & warm settle to exact 0 mark.
  const chestLift = pulse(t, 0.64, 0.82, 1.08);
  const tailFade = 1 - smoothstep(t, 1.0, VICTORY_TAMER_END);

  const rawSy =
    1 -
    0.14 * coil +
    0.14 * launchStretch +
    0.05 * hop -
    0.16 * land +
    0.065 * chestLift;
  const zBias = 1 - 0.04 * coil + 0.05 * fistPump + 0.03 * chestLift;
  const { sx, sy, sz } = volumeScale(rawSy, zBias);

  const x = (-0.045 * coil + 0.035 * fistPump + 0.018 * chestLift) * tailFade;
  const y = Math.max(0, 0.24 * hop);
  const z = (-0.035 * coil + 0.055 * fistPump + 0.025 * chestLift) * tailFade;

  const pitch =
    (0.16 * coil - 0.15 * fistPump + 0.11 * land - 0.095 * chestLift) * tailFade;
  const yaw =
    (-0.18 * coil + 0.26 * fistPump - 0.06 * land + 0.12 * chestLift) * tailFade;
  const roll =
    (-0.07 * coil + 0.085 * fistPump - 0.04 * land + 0.045 * chestLift) * tailFade;

  const headPitch =
    (0.1 * coil - 0.17 * fistPump + 0.08 * land - 0.11 * chestLift) * tailFade;
  const headYaw = (-0.12 * fistPump - 0.07 * chestLift) * tailFade;
  const headRoll = (0.14 * fistPump + 0.09 * chestLift) * tailFade;

  // Negative arm pitch raises arm skyward in CreatureActor; armR pumps high while armL tucks proud.
  const armR = (0.34 * coil - 1.92 * fistPump - 0.78 * chestLift) * tailFade;
  const armL = (-0.14 * coil + 0.36 * fistPump + 0.18 * chestLift) * tailFade;
  const frontLeg = (0.22 * coil - 0.36 * hop + 0.26 * land) * tailFade;
  const backLeg = (-0.18 * coil + 0.32 * hop - 0.2 * land) * tailFade;

  const landBounce = clamp(0.84 * land, 0, 1);
  const sparklePulse = clamp(
    0.92 * pulse(t, 0.2, 0.34, 0.58) + 0.45 * pulse(t, 0.68, 0.83, 1.05),
    0,
    1,
  );

  return {
    x,
    y,
    z,
    pitch,
    yaw,
    roll,
    sx,
    sy,
    sz,
    headPitch,
    headYaw,
    headRoll,
    armL,
    armR,
    wing: 0,
    frontLeg,
    backLeg,
    landBounce,
    sparklePulse,
  };
}

function wildlingVictoryPose(
  t: number,
  rigKind: Exclude<VictoryRigKind, "tamer">,
): VictoryCheerPose {
  const isQuad = rigKind === "quadruped" || rigKind === "stag";
  const isStag = rigKind === "stag";
  const isOwl = rigKind === "owl";
  const isEnt = rigKind === "ent";

  // Phase 1 (0.00..0.14s): Low coiled anticipation crouch.
  const coil = pulse(t, 0, 0.1, 0.18);

  // Phase 2 (0.14..0.47s): Big joyful leap 1 (0.42m biped/quad, 0.50m owl, 0.39m ent).
  const hop1 = hopArc(t, 0.14, 0.47, 1.2);
  const stretch1 = pulse(t, 0.13, 0.22, 0.35);

  // Phase 3 (0.45..0.58s): Cushioned volume-preserving landing squash peaking at 0.48s.
  const land1 = pulse(t, 0.435, 0.48, 0.585);

  // Phase 4 (0.58..0.90s): Snappy proud hop 2 (~0.26m) with chest-out flourish.
  const hop2 = hopArc(t, 0.58, 0.90, 1.2);
  const stretch2 = pulse(t, 0.57, 0.66, 0.78);
  const flourish = pulse(t, 0.61, 0.75, 0.94);

  // Phase 5 (0.88..1.24s): Crisp landing bounce at 0.92s & composed settle to exact 0 mark.
  const land2 = pulse(t, 0.87, 0.92, 1.05);
  const tailFade = 1 - smoothstep(t, 1.04, VICTORY_END);

  const hop1Height = isOwl ? 0.50 : isEnt ? 0.39 : 0.42;
  const hop2Height = isOwl ? 0.29 : isEnt ? 0.24 : 0.26;

  // Volume-preserving squash & stretch across coil -> leap stretch -> landing squash -> hop 2 -> settle.
  const rawSy =
    1 -
    (isEnt ? 0.17 : 0.15) * coil +
    0.16 * stretch1 +
    0.05 * hop1 -
    (isEnt ? 0.23 : 0.21) * land1 +
    0.11 * stretch2 +
    0.03 * hop2 -
    0.14 * land2;
  const zBias = 1 - 0.04 * coil + 0.05 * hop1 - 0.04 * land1 + 0.04 * flourish;
  const { sx, sy, sz } = volumeScale(rawSy, zBias);

  const x = (0.042 * hop1 - 0.036 * hop2) * tailFade;
  const y = Math.max(0, hop1Height * hop1 + hop2Height * hop2);
  const z = (-0.03 * coil + 0.048 * hop1 + 0.038 * flourish) * tailFade;

  const pitch =
    ((isQuad ? 0.21 : 0.18) * coil -
      (isQuad ? 0.26 : 0.19) * hop1 +
      0.16 * land1 -
      (isStag ? 0.22 : 0.18) * flourish +
      0.11 * land2) *
    tailFade;

  // Joyful asymmetric mid-air twist on hop 1, proud counter-twist on hop 2.
  const yaw =
    (-0.12 * coil +
      (isOwl ? 0.22 : 0.28) * hop1 -
      0.08 * land1 -
      0.24 * hop2) *
    tailFade;
  const roll =
    ((isOwl ? 0.18 : 0.13) * hop1 - (isOwl ? 0.15 : 0.12) * hop2) * tailFade;

  const headPitch =
    (0.14 * coil -
      (isStag ? 0.26 : 0.18) * hop1 +
      0.12 * land1 -
      (isStag ? 0.24 : 0.16) * flourish +
      0.08 * land2) *
    tailFade;
  const headYaw = (-0.16 * hop1 + 0.18 * hop2) * tailFade;
  const headRoll = (0.15 * hop1 - 0.14 * hop2) * tailFade;

  // Rig-specific limb choreography.
  const armL = isQuad || isOwl
    ? 0
    : (0.25 * coil - 1.38 * hop1 + 0.22 * land1 - 1.05 * hop2) * tailFade;
  const armR = isQuad || isOwl
    ? 0
    : (0.25 * coil - 1.52 * hop1 + 0.22 * land1 - 1.22 * hop2) * tailFade;

  // Owls flap exuberantly through leap 1 (flaring high at apex) & flourish proudly on hop 2.
  const owlFlapWave =
    hop1 * (0.78 + 0.56 * Math.cos((t - 0.305) * PI * 9.0)) +
    hop2 * (0.64 + 0.4 * Math.cos((t - 0.74) * PI * 8.0));
  const wing = isOwl
    ? (-0.24 * coil + owlFlapWave + 0.34 * land1 + 0.22 * land2) * tailFade
    : (0.42 * hop1 + 0.32 * hop2) * tailFade;

  const frontLeg = isQuad
    ? (0.26 * coil - 0.68 * hop1 + 0.28 * land1 - 0.48 * hop2 + 0.2 * land2) *
      tailFade
    : (0.22 * coil - 0.38 * hop1 + 0.24 * land1 - 0.26 * hop2 + 0.16 * land2) *
      tailFade;
  const backLeg = isQuad
    ? (-0.24 * coil + 0.54 * hop1 - 0.22 * land1 + 0.38 * hop2 - 0.16 * land2) *
      tailFade
    : (-0.18 * coil + 0.32 * hop1 - 0.18 * land1 + 0.22 * hop2 - 0.12 * land2) *
      tailFade;

  const landBounce = clamp(
    (isOwl ? 0.78 : 0.88) * land1 + 0.58 * land2,
    0,
    1,
  );
  const sparklePulse = clamp(
    0.96 * pulse(t, 0.18, 0.31, 0.52) + 0.68 * pulse(t, 0.6, 0.74, 0.96),
    0,
    1,
  );

  return {
    x,
    y,
    z,
    pitch,
    yaw,
    roll,
    sx,
    sy,
    sz,
    headPitch,
    headYaw,
    headRoll,
    armL,
    armR,
    wing,
    frontLeg,
    backLeg,
    landBounce,
    sparklePulse,
  };
}

/**
 * Rig-aware deterministic victory celebration choreography.
 * Settles cleanly to exact neutral 0 marks (sx=sy=sz=1, y=0) at `dur` (or default
 * `VICTORY_TAMER_END` for tamer / `VICTORY_END` for wildlings).
 */
export function victoryCheerPose(
  age: number,
  rigKind: VictoryRigKind,
  dur?: number,
): VictoryCheerPose {
  const defaultDur = rigKind === "tamer" ? VICTORY_TAMER_END : VICTORY_END;
  const effectiveDur =
    typeof dur === "number" && Number.isFinite(dur) && dur > 0
      ? dur
      : defaultDur;

  if (!Number.isFinite(age) || age <= 0 || age >= effectiveDur) {
    return neutralVictoryPose();
  }

  const canonicalAge = (age / effectiveDur) * defaultDur;
  if (rigKind === "tamer") {
    return tamerVictoryPose(canonicalAge);
  }
  return wildlingVictoryPose(canonicalAge, rigKind);
}

/**
 * Gentle warm golden bloom pulse in [0, 0.42] synced with victory celebration peaks.
 */
export function victoryBloomPulse(age: number): number {
  if (!Number.isFinite(age) || age <= 0 || age >= VICTORY_END) {
    return 0;
  }
  const peak1 = pulse(age, 0.14, 0.31, 0.54);
  const peak2 = pulse(age, 0.58, 0.74, 1.04);
  return clamp(0.42 * peak1 + 0.25 * peak2, 0, 0.42);
}
