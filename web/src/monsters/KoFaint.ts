import { MathUtils } from "three";
import { StrikeRecovery } from "./StrikeRecovery";

const { clamp, lerp, smoothstep } = MathUtils;
const PI = Math.PI;

export const KO_STAGGER_END = 0.28;
export const KO_THUD_AT = 0.48;
export const KO_RECALL_AT = 0.72;
export const KO_END = 1.06;
export const KO_PLAYER_END = 0.96;

export type KoRigKind = "quadruped" | "biped" | "ent" | "owl" | "stag" | "tamer";

export interface KoFaintOptions {
  rigKind?: KoRigKind;
  isPlayer?: boolean;
  mass?: number;
}

export interface KoFaintPose {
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
  blinkClosed: number;
  landBounce: number;
  recallProgress: number;
  visScale: number;
}

export type KoFoleyPhase = "stagger" | "thud" | "recall";

export interface KoFoleyCue {
  id: number;
  time: number;
  phase: KoFoleyPhase;
  intensity: number;
}

export interface KoStepCue {
  id: number;
  time: number;
  intensity: number;
  kind: "stagger" | "thud" | "settle";
}

export interface KoBlurSample {
  strength: number;
  dirX: number;
  dirY: number;
  radial: number;
}

export const KO_FOLEY_CUES: readonly KoFoleyCue[] = [
  { id: 0, time: 0.04, phase: "stagger", intensity: 0.72 },
  { id: 1, time: KO_THUD_AT, phase: "thud", intensity: 1.0 },
  { id: 2, time: KO_RECALL_AT, phase: "recall", intensity: 0.85 },
] as const;

export const KO_STEP_CUES: readonly KoStepCue[] = [
  { id: 0, time: 0.14, intensity: 0.36, kind: "stagger" },
  { id: 1, time: KO_THUD_AT, intensity: 0.94, kind: "thud" },
  { id: 2, time: 0.57, intensity: 0.28, kind: "settle" },
] as const;

/** Smooth bell pulse in [0, 1] that vanishes identically outside (start, end). */
function pulse(t: number, start: number, peak: number, end: number): number {
  if (t <= start || t >= end) return 0;
  return smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));
}

/** Exact volume-preserving squash & stretch (sx * sy * sz === 1 within float64 precision). */
function volumeScale(
  sy: number,
  zBias = 1,
): { sx: number; sy: number; sz: number } {
  const safeSy = clamp(sy, 0.58, 1.38);
  const safeZ = clamp(zBias, 0.82, 1.22);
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

function neutralKoPose(): KoFaintPose {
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
    blinkClosed: 0,
    landBounce: 0,
    recallProgress: 0,
    visScale: 1,
  };
}

/**
 * Shared clock for KO faint sequences across wild opponents and player partners.
 * Gates battle UI / swap / blackout handoffs until the faint & recall complete,
 * and drops pending handoffs cleanly if cancelled.
 */
export class KoFaintSequence extends StrikeRecovery {
  age = 0;
  readonly isPlayer: boolean;
  readonly dur: number;

  constructor(isPlayer = false) {
    super();
    this.isPlayer = isPlayer;
    this.dur = isPlayer ? KO_PLAYER_END : KO_END;
  }

  get isActive(): boolean {
    return this.state === "active";
  }

  get isFinished(): boolean {
    return this.state === "finished";
  }

  get isCancelled(): boolean {
    return this.state === "cancelled";
  }

  sample(nextAge: number) {
    if (this.state !== "active") return;
    if (!Number.isFinite(nextAge)) return;
    this.age = Math.max(this.age, Math.max(0, nextAge));
  }

  override finish() {
    if (this.state !== "active") return;
    this.age = this.dur;
    super.finish();
  }

  override cancel() {
    if (this.state !== "active") return;
    this.age = this.dur;
    super.cancel();
  }
}

/**
 * Deterministic 3-phase KO faint choreography:
 * - Phase 1 (0.00..0.28s): Staggered balance-loss sway, knees give, head droops, eyes close.
 * - Phase 2 (0.28..0.58s): Gravity-accelerated collapse (u^2.25) into volume-preserving
 *   cushion thud at KO_THUD_AT (0.48s) with ground bounce cue and strictly grounded y >= 0.
 * - Phase 3 (0.58..1.06s, or 0.58..0.96s for player): Brief calm settle followed by luminous
 *   upward recall shimmer stretch and smooth visScale vanish (1 -> 0).
 */
export function koFaintPose(age: number, opts?: KoFaintOptions): KoFaintPose {
  if (!Number.isFinite(age) || age <= 0) {
    return neutralKoPose();
  }

  const rigKind: KoRigKind = opts?.rigKind ?? "biped";
  const isPlayer = opts?.isPlayer ?? false;
  const rawMass = opts?.mass;
  const mass =
    typeof rawMass === "number" && Number.isFinite(rawMass)
      ? clamp(rawMass, 0.5, 4.0)
      : 1.0;

  // Heavy species (mass >= 1.6) collapse slightly deeper & slower while staying inside Phase 2.
  const heavyFactor = clamp((mass - 1.0) / 1.4, 0, 1);
  const heavyBonus = clamp((mass - 1.55) / 0.85, 0, 1);
  const thudAt = KO_THUD_AT + 0.024 * heavyFactor;
  const fallExp = 2.25 + 0.25 * heavyBonus;

  const recallStart = isPlayer ? 0.68 : KO_RECALL_AT;
  const endAt = isPlayer ? KO_PLAYER_END : KO_END;
  const t = Math.min(age, endAt);

  // --- Phase 1: Staggered Sway & Knees Give (0.00..0.28s) ---
  const staggerIn = smoothstep(t, 0, 0.055);
  const staggerEnv = staggerIn * (1 - smoothstep(t, 0.24, 0.34));
  const kneeGive = smoothstep(t, 0.035, KO_STAGGER_END);
  const blinkClosed = smoothstep(t, 0.03, 0.23);

  // Uneven balance-loss sway (asymmetric two-harmonic wobble).
  const swayPrimary = Math.sin(t * 23.0);
  const swaySecondary = Math.sin(t * 11.4 + 0.45);
  const wobble = 0.65 * swayPrimary + 0.35 * swaySecondary;

  // --- Phase 2: Gravity-Accelerated Collapse & Cushion Thud (0.28..0.58s) ---
  const fallU = clamp((t - KO_STAGGER_END) / (thudAt - KO_STAGGER_END), 0, 1);
  const fallProgress = t <= KO_STAGGER_END ? 0 : t >= thudAt ? 1 : fallU ** fallExp;

  // Cushion squash peaking right at thudAt (0.48s for default mass -> sy ~ 0.68, sx/sz ~ 1.21).
  const thudLead = thudAt - 0.048;
  const thudTail = thudAt + 0.115 + 0.015 * heavyFactor;
  const thudPulse = pulse(t, thudLead, thudAt, thudTail);
  const settleRebound = pulse(t, thudAt + 0.025, thudAt + 0.088, thudAt + 0.165);

  // --- Phase 3: Settled Breath & Luminous Recall/Vanish ---
  const settledWindow =
    smoothstep(t, thudAt + 0.05, 0.58) * (1 - smoothstep(t, recallStart, recallStart + 0.09));
  const calmBreath = settledWindow * Math.sin((t - 0.56) * PI * 6.5);

  const recallProgress = smoothstep(t, recallStart, endAt);
  const recallLift = recallProgress ** 1.35;
  const shimmerStretch =
    pulse(t, recallStart, lerp(recallStart, endAt, 0.52), endAt) * 0.14 +
    0.26 * recallProgress;
  // Brief 30ms luminous stretch before silhouette smoothly dissolves to exact 0 at endAt.
  const visScale = t >= endAt ? 0 : 1 - smoothstep(t, recallStart + 0.03, endAt);

  // Collapse posture eases gently upright as the Wildling lifts into the recall shimmer.
  const collapsePose = fallProgress * (1 - 0.55 * recallProgress);

  const isQuad = rigKind === "quadruped" || rigKind === "stag";
  const isOwl = rigKind === "owl";
  const isEnt = rigKind === "ent";

  // Rig-tuned collapse profile (all grounded y >= 0, owls tuck wings gently).
  const collapsePitchAmp = isOwl ? 0.38 : isQuad ? 0.48 : isEnt ? 0.54 : 0.58;
  const collapseRollAmp = isOwl ? 0.24 : isQuad ? 0.34 : 0.44;
  const heavyDepth = 1 + 0.14 * heavyBonus;

  const x =
    0.085 * staggerEnv * wobble +
    (isOwl ? 0.04 : 0.075) * collapsePose * heavyDepth;
  const y = Math.max(
    0,
    (isOwl ? 0.018 : 0.024) * settleRebound * (1 - 0.35 * heavyFactor) +
      0.24 * recallLift,
  );
  const z =
    -0.065 * kneeGive * (1 - 0.6 * recallProgress) +
    (isQuad ? 0.08 : 0.11) * collapsePose * heavyDepth;

  const pitch =
    0.13 * kneeGive * (1 - recallProgress) +
    0.07 * staggerEnv * swaySecondary +
    collapsePitchAmp * collapsePose * heavyDepth +
    0.12 * thudPulse -
    0.04 * settleRebound -
    0.08 * recallProgress;

  const yaw =
    0.16 * staggerEnv * Math.sin(t * 18.2 + 0.25) +
    (isOwl ? 0.12 : 0.21) * collapsePose;

  const roll =
    0.15 * staggerEnv * Math.sin(t * 19.6 - 0.3) +
    collapseRollAmp * collapsePose * heavyDepth +
    0.06 * thudPulse;

  // Volume-preserving squash & stretch:
  // Default mass at thudAt (0.48s): 1 - 0.08 (kneeGive) - 0.24 (thudPulse) = 0.68 -> sx/sz ~ 1.213.
  // Heavy mass (mass >= 1.6) squashes slightly deeper (~0.64) while conserving exact volume.
  const baseSlumpSquash =
    (0.08 * kneeGive + 0.065 * fallProgress * (1 - thudPulse)) * (1 - recallProgress);
  const thudSquash = (0.24 + 0.045 * heavyBonus) * thudPulse;
  const rawSy =
    1 -
    baseSlumpSquash -
    thudSquash +
    0.045 * settleRebound +
    0.016 * calmBreath +
    shimmerStretch;
  const zBias = 1 + 0.04 * fallProgress * (1 - recallProgress) - 0.04 * recallProgress;
  const { sx, sy, sz } = volumeScale(rawSy, zBias);

  // Head droops forward during stagger (headPitch > 0) and rests heavily through collapse.
  const headPitch =
    0.26 * kneeGive * (1 - 0.75 * recallProgress) +
    0.06 * staggerEnv * swayPrimary +
    0.24 * collapsePose +
    0.11 * thudPulse;
  const headYaw = -0.14 * staggerEnv * wobble - 0.12 * collapsePose;
  const headRoll = 0.11 * staggerEnv * swaySecondary + 0.18 * collapsePose;

  // Limbs go slack / fold gently; owls tuck wings inward (negative wing angle).
  const slackLimb = 0.32 * kneeGive * (1 - 0.7 * recallProgress) + 0.56 * collapsePose;
  const armL = isQuad ? 0 : slackLimb + 0.14 * thudPulse + 0.12 * staggerEnv * swayPrimary;
  const armR = isQuad ? 0 : slackLimb * 0.92 + 0.18 * thudPulse - 0.12 * staggerEnv * swayPrimary;
  const wing = isOwl
    ? -0.18 * kneeGive * (1 - 0.65 * recallProgress) -
      0.46 * collapsePose -
      0.16 * thudPulse
    : 0.12 * staggerEnv * Math.abs(wobble) - 0.24 * collapsePose;
  const frontLeg = isQuad
    ? 0.24 * kneeGive * (1 - 0.7 * recallProgress) + 0.52 * collapsePose + 0.14 * thudPulse
    : 0.28 * kneeGive * (1 - 0.7 * recallProgress) + 0.38 * collapsePose;
  const backLeg = isQuad
    ? -0.22 * kneeGive * (1 - 0.7 * recallProgress) - 0.44 * collapsePose - 0.12 * thudPulse
    : -0.22 * kneeGive * (1 - 0.7 * recallProgress) - 0.32 * collapsePose;

  const landBounce = clamp(
    (0.92 + 0.08 * heavyBonus) * thudPulse + 0.22 * settleRebound,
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
    blinkClosed,
    landBounce,
    recallProgress,
    visScale,
  };
}

/**
 * Brief, subtle downward motion blur on the gravity collapse & ground thud.
 * Strictly bounded <= 0.35 and 0 outside the collapse window.
 */
export function koBlur(age: number): KoBlurSample {
  if (!Number.isFinite(age) || age <= 0 || age >= KO_END) {
    return { strength: 0, dirX: 0, dirY: 0, radial: 0 };
  }

  const collapseDrop = pulse(age, 0.35, 0.455, 0.535);
  const thudBurst = pulse(age, 0.445, KO_THUD_AT, 0.56);
  const strength = clamp(0.27 * collapseDrop + 0.16 * thudBurst, 0, 0.35);

  if (strength < 1e-4) {
    return { strength: 0, dirX: 0, dirY: 0, radial: 0 };
  }

  return {
    strength,
    dirX: 0,
    dirY: clamp(-0.92 * collapseDrop - 0.32 * thudBurst, -1, 0),
    radial: clamp(0.38 * thudBurst + 0.1 * collapseDrop, 0, 1),
  };
}
