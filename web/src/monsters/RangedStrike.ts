import type { MonsterMove } from "@institute/shared";
import { StrikeRecovery } from "./StrikeRecovery";

export type RangedSpellKind = Exclude<
  MonsterMove["vfx"],
  "tackle" | "scratch" | "quick_dash"
>;

export const ALL_RANGED_SPELLS: readonly RangedSpellKind[] = [
  "fireball",
  "fireburst",
  "vines",
  "leafstorm",
  "bubble",
  "wave",
  "sparkburst",
  "lightning",
  "shards",
  "crystalburst",
  "frost",
  "iceburst",
  "gust",
  "windburst",
  "starlight_horn",
  "starlight",
  "dragonbreath",
  "cometburst",
] as const;

export type RangedAudioPhase =
  | "charge"
  | "release"
  | "volley"
  | "sustain"
  | "impact"
  | "aftermath";

export interface RangedCasterPose {
  /** Local root offsets (meters; +z is toward target, +y is up, +x is actor left). */
  x: number;
  y: number;
  z: number;
  /** Torso rotations (radians). */
  pitch: number;
  yaw: number;
  roll: number;
  /** Volume-preserving squash & stretch (sx * sy * sz ≈ 1). */
  sx: number;
  sy: number;
  sz: number;
  /** Head tracking & recoil (radians). */
  headPitch: number;
  headYaw: number;
  headRoll: number;
  /** Limb expression channels consumed by CreatureActor. */
  armL: number;
  armR: number;
  wing: number;
  frontLeg: number;
  backLeg: number;
  /** Extra touchdown squash/shadow emphasis in [0, 1]. */
  landBounce: number;
}

export interface RangedDefenderPose {
  /** Local root offsets (meters; -z is pushed away from caster, +y is airborne lift). */
  x: number;
  y: number;
  z: number;
  /** Torso recoil rotations (radians). */
  pitch: number;
  yaw: number;
  roll: number;
  /** Volume-preserving squash & stretch (sx * sy * sz ≈ 1). */
  sx: number;
  sy: number;
  sz: number;
  /** Head whiplash lag (radians). */
  headPitch: number;
  headYaw: number;
  headRoll: number;
  /** Defensive limb recoil channels. */
  armL: number;
  armR: number;
  wing: number;
  frontLeg: number;
  backLeg: number;
  /** Stagger foot-plant bounce in [0, 1] for shadow/dust emphasis. */
  landBounce: number;
}

export interface RangedBlurSample {
  strength: number;
  dirX: number;
  dirY: number;
  radial: number;
}

export interface RangedFoleyCue {
  id: number;
  time: number;
  phase: RangedAudioPhase;
  beat?: 1 | 2 | 3;
  intensity?: number;
}

export interface RangedStepCue {
  id: number;
  time: number;
  target: "caster" | "defender";
  intensity: number;
  kind: "launch" | "stride" | "skid";
}

export interface RangedSpellProfile {
  kind: RangedSpellKind;
  /** Time (s) when projectile/beam/strike launches from caster. */
  releaseAt: number;
  /** Time (s) when primary hit lands on defender (matches VFX impact). */
  impactAt: number;
  /** Optional earlier reaction beat times (s) for multi-hit volleys / sustained beams. */
  subBeats?: readonly number[];
  /** Time (s) when caster finishes recovery back to neutral stance. */
  casterEnd: number;
  /** Total strike duration (s) when defender settles back onto exact 0 mark. */
  end: number;
  /** Foley audio cue timestamps on the shared strike clock. */
  foleyCues: readonly RangedFoleyCue[];
  /** Footfall / dust cues on the shared strike clock. */
  stepCues: readonly RangedStepCue[];
  /** Sample caster pose at shared strike age `t` (s). */
  casterPose: (age: number) => RangedCasterPose;
  /** Sample defender pose at shared strike age `t` (s). */
  defenderPose: (age: number) => RangedDefenderPose;
  /** Sample screen-space motion blur hint at shared strike age `t` (s). */
  blur: (age: number) => RangedBlurSample;
}

export function neutralRangedCasterPose(): RangedCasterPose {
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
  };
}

export function neutralRangedDefenderPose(): RangedDefenderPose {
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
  };
}

/**
 * Shared clock for ranged/elemental strikes so caster wind-up, release recoil,
 * projectile travel, defender impact reaction, and staggered recovery stay locked
 * together across hitstop, variable FPS, and battle UI handoffs.
 */
export class RangedStrike extends StrikeRecovery {
  age = 0;
  impactFired = false;
  releaseFired = false;

  constructor(
    readonly kind: RangedSpellKind,
    readonly releaseAt: number,
    readonly impactAt: number,
    readonly end: number,
  ) {
    super();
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
    this.age = Math.max(this.age, nextAge);
  }

  override finish() {
    if (this.state !== "active") return;
    this.age = this.end;
    super.finish();
  }

  override cancel() {
    if (this.state !== "active") return;
    this.age = this.end;
    super.cancel();
  }
}

export function isRangedSpellKind(vfx: string): vfx is RangedSpellKind {
  return (ALL_RANGED_SPELLS as readonly string[]).includes(vfx);
}
