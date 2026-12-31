import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { MonsterMove } from "@institute/shared";
import { prepareMeleeStrike } from "./CreatureActor";
import type { MeleeKind, MovePalette } from "./MoveChoreography";
import { isRangedSpellKind, type RangedSpellKind } from "./RangedStrike";
import {
  createSoftGlowTexture,
  createStarSparkTexture,
} from "./PainterlyTextures";
import { terrainHeight } from "./WildreachWorld";
import type { GrassBlastOptions } from "./ValleyWorld";

const loader = new GLTFLoader();

interface Particle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  life: number;
  startSize: number;
  endSize: number;
  gravity: number;
  rotSpeed: number;
  baseOpacity: number;
}

interface ActiveEffect {
  age: number;
  duration: number;
  update: (t: number, dt: number) => void;
  cleanup: () => void;
}

export interface CaptureSequenceOpts {
  fromPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  willCatch: boolean;
  onAbsorb?: () => void;
  onBounce?: (bounceIndex: 1 | 2 | 3) => void;
  onWiggle?: (index: number) => void;
  onClick?: () => void;
  onResult?: (caught: boolean) => void;
  onMotionBlur?: (strength: number, dirX: number, dirY: number, radial: number) => void;
  onImpactPulse?: (amount: number, tintHex: number) => void;
  wiggleCountOverride?: 1 | 2 | 3;
}

export interface KoEffectOpts {
  colorHex?: number;
  isRecall?: boolean;
  heavy?: boolean;
}

export interface VictoryBurstOpts {
  colorHex?: number;
  heavy?: boolean;
}

export interface MeleeImpactOptions {
  beat?: 1 | 2 | 3;
  flankSign?: 1 | -1;
  palette?: MovePalette;
}

export interface ElementalVfxSystem {
  preloadOrb: () => Promise<void>;
  warmup: (renderer: THREE.WebGLRenderer, camera: THREE.Camera) => void;
  spawnChargeAura: (
    vfx: MonsterMove["vfx"],
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    palette?: MovePalette,
  ) => void;
  spawnMoveVfx: (
    vfx: MonsterMove["vfx"],
    fromPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    onImpact?: () => void,
    palette?: MovePalette,
  ) => void;
  spawnMeleeImpact: (
    kind: MeleeKind,
    contactPos: THREE.Vector3,
    attackerPos: THREE.Vector3,
    opts?: MeleeImpactOptions,
  ) => void;
  spawnDashDust: (pos: THREE.Vector3) => void;
  spawnStepDust: (
    pos: THREE.Vector3,
    moveDir?: THREE.Vector3,
    intensity?: number,
    stepKind?: "launch" | "stride" | "skid",
  ) => void;
  spawnDashTrail: (
    fromPos: THREE.Vector3,
    toPos: THREE.Vector3,
    colorHex?: number,
  ) => void;
  spawnMotionSmear?: (
    from: THREE.Vector3,
    to: THREE.Vector3,
    colorHex?: number,
    width?: number,
  ) => void;
  spawnCaptureOrb: (opts: CaptureSequenceOpts) => void;
  spawnKoEffect: (pos: THREE.Vector3, opts?: KoEffectOpts) => void;
  spawnVictoryBurst: (pos: THREE.Vector3, opts?: VictoryBurstOpts) => void;
  spawnHealBurst: (pos: THREE.Vector3) => void;
  spawnDustPuff: (pos: THREE.Vector3, colorHex?: number) => void;
  showAimArc: (
    from: THREE.Vector3,
    to: THREE.Vector3,
    inRange: boolean,
  ) => void;
  hideAimArc: () => void;
  update: (dt: number) => void;
}

// ---- Hand-Painted Procedural Canvas Sprite Textures (No Generic Circles!) ----

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function createSmokePuffTexture(): THREE.CanvasTexture {
  const c = makeCanvas(96, 96);
  const ctx = c.getContext("2d")!;
  const blobs = [
    [48, 48, 30],
    [34, 42, 22],
    [62, 44, 21],
    [46, 33, 20],
    [48, 60, 22],
  ];
  for (const [x, y, r] of blobs) {
    const g = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.92)");
    g.addColorStop(0.55, "rgba(195,185,180,0.68)");
    g.addColorStop(1, "rgba(80,75,80,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSparkStreakTexture(): THREE.CanvasTexture {
  const c = makeCanvas(96, 96);
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 48, 96, 48);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.35, "rgba(255,248,210,0.85)");
  g.addColorStop(0.65, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,240,180,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(48, 48, 44, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOrbShadowTexture(): THREE.CanvasTexture {
  const c = makeCanvas(96, 96);
  const ctx = c.getContext("2d")!;
  const r = 48;
  const g = ctx.createRadialGradient(r, r, r * 0.06, r, r, r * 0.96);
  g.addColorStop(0.0, "rgba(16, 29, 19, 0.92)");
  g.addColorStop(0.42, "rgba(16, 29, 19, 0.62)");
  g.addColorStop(0.76, "rgba(16, 29, 19, 0.20)");
  g.addColorStop(1.0, "rgba(16, 29, 19, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type Spell = MonsterMove["vfx"];
type Vec = THREE.Vector3;
const V = THREE.Vector3;
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const sat = (t: number) => Math.min(1, Math.max(0, t));

export interface ContactLightSpec {
  /** Bounce light lifetime in seconds (always within 0.14-0.28s). */
  duration: number;
  /** Peak PointLight intensity at contact frame 0. */
  peakPower: number;
  /** Vertical lift above contact point so light bounces across ground, defender & attacker. */
  yLift: number;
}

/**
 * Returns calibrated dynamic contact bounce-light parameters for every melee style.
 * Uses the existing resident PointLight in ElementalVfx (zero extra lights, zero shader recompiles).
 */
export function meleeContactLightSpec(
  kind: MeleeKind,
  beat?: 1 | 2 | 3,
): ContactLightSpec {
  switch (kind) {
    case "peck":
      if (beat === 1) return { duration: 0.14, peakPower: 1.8, yLift: 0.22 };
      if (beat === 2) return { duration: 0.16, peakPower: 2.3, yLift: 0.14 };
      return { duration: 0.21, peakPower: 3.1, yLift: 0.18 };
    case "scratch":
      return beat === 1
        ? { duration: 0.15, peakPower: 1.9, yLift: 0.16 }
        : { duration: 0.19, peakPower: 2.7, yLift: 0.18 };
    case "bite":
      return { duration: 0.15, peakPower: 2.1, yLift: 0.18 };
    case "tackle":
      return { duration: 0.16, peakPower: 2.3, yLift: 0.18 };
    case "quick_dash":
      return { duration: 0.18, peakPower: 2.9, yLift: 0.2 };
    case "tail_whip":
      return { duration: 0.2, peakPower: 3.0, yLift: 0.18 };
    case "pounce":
      return { duration: 0.21, peakPower: 3.2, yLift: 0.14 };
    case "horn_ram":
      return { duration: 0.24, peakPower: 3.6, yLift: 0.28 };
    case "uppercut":
      return { duration: 0.24, peakPower: 3.5, yLift: 0.34 };
    case "body_slam":
      return { duration: 0.27, peakPower: 4.1, yLift: 0.12 };
  }
}

/**
 * Smooth ease-out dynamic contact light envelope (NaN-safe, bounded in [0, peakPower]).
 */
export function computeContactLightEnvelope(
  t: number,
  duration: number,
  peakPower: number,
): number {
  if (!Number.isFinite(t) || !Number.isFinite(duration) || !Number.isFinite(peakPower)) {
    return 0;
  }
  if (duration <= 0 || peakPower <= 0 || t < 0 || t >= duration) return 0;
  const u = sat(t / duration);
  return peakPower * (1 - u) ** 2.15;
}

/** Shared impact callback timestamp (s) for ranged/elemental spells in `spawnMoveVfx`. */
export const RANGED_SPELL_IMPACT_DELAY = 0.56;

export interface RangedSpellLightSpec {
  /** Caster charge anticipation light intensity (uses resident PointLight). */
  chargeIntensity: number;
  /** Caster charge anticipation light reach in meters. */
  chargeDistance: number;
  /** Target + ground contact bounce peak intensity at impact. */
  impactIntensity: number;
  /** Target + ground contact bounce reach in meters. */
  impactDistance: number;
  /** Impact contact bounce light decay duration in seconds. */
  impactDuration: number;
  /** Elemental 24-bit RGB hex tint for dynamic bounce lighting & hit flash sync. */
  tintHex: number;
}

/**
 * Returns calibrated zero-recompile 3-phase dynamic light parameters for all 18
 * ranged/elemental spells. Drives only the single resident PointLight in `vfxGroup`.
 */
export function rangedSpellLightSpec(vfx: RangedSpellKind): RangedSpellLightSpec {
  switch (vfx) {
    // Fire: warm blazing amber-orange
    case "fireball":
      return {
        chargeIntensity: 2.1,
        chargeDistance: 3.4,
        impactIntensity: 6.2,
        impactDistance: 6.4,
        impactDuration: 0.34,
        tintHex: 0xff6e1a,
      };
    case "fireburst":
      return {
        chargeIntensity: 2.4,
        chargeDistance: 3.6,
        impactIntensity: 6.0,
        impactDistance: 6.2,
        impactDuration: 0.32,
        tintHex: 0xff922b,
      };
    // Nature: emerald canopy glow
    case "vines":
      return {
        chargeIntensity: 1.5,
        chargeDistance: 3.0,
        impactIntensity: 3.8,
        impactDistance: 4.8,
        impactDuration: 0.28,
        tintHex: 0x2ec45a,
      };
    case "leafstorm":
      return {
        chargeIntensity: 1.7,
        chargeDistance: 3.2,
        impactIntensity: 4.4,
        impactDistance: 5.2,
        impactDuration: 0.28,
        tintHex: 0x6fdc50,
      };
    // Water: deep aqua bounce
    case "bubble":
      return {
        chargeIntensity: 1.6,
        chargeDistance: 3.0,
        impactIntensity: 4.0,
        impactDistance: 4.9,
        impactDuration: 0.26,
        tintHex: 0x24cbe0,
      };
    case "wave":
      return {
        chargeIntensity: 2.0,
        chargeDistance: 3.5,
        impactIntensity: 5.4,
        impactDistance: 6.0,
        impactDuration: 0.34,
        tintHex: 0x0ea6cc,
      };
    // Electric: crisp electric cyan-gold
    case "sparkburst":
      return {
        chargeIntensity: 2.2,
        chargeDistance: 3.4,
        impactIntensity: 6.4,
        impactDistance: 6.2,
        impactDuration: 0.24,
        tintHex: 0x9cf0ff,
      };
    case "lightning":
      return {
        chargeIntensity: 2.5,
        chargeDistance: 3.8,
        impactIntensity: 7.2,
        impactDistance: 7.0,
        impactDuration: 0.28,
        tintHex: 0x74e4ff,
      };
    // Crystal: crisp crystalline violet/quartz
    case "shards":
      return {
        chargeIntensity: 1.7,
        chargeDistance: 3.1,
        impactIntensity: 4.5,
        impactDistance: 5.1,
        impactDuration: 0.26,
        tintHex: 0xa94ee8,
      };
    case "crystalburst":
      return {
        chargeIntensity: 2.1,
        chargeDistance: 3.5,
        impactIntensity: 5.6,
        impactDistance: 6.0,
        impactDuration: 0.32,
        tintHex: 0xc974ff,
      };
    // Ice: icy glacial blue
    case "frost":
      return {
        chargeIntensity: 1.7,
        chargeDistance: 3.1,
        impactIntensity: 4.6,
        impactDistance: 5.2,
        impactDuration: 0.28,
        tintHex: 0x6ac6fa,
      };
    case "iceburst":
      return {
        chargeIntensity: 2.2,
        chargeDistance: 3.6,
        impactIntensity: 5.8,
        impactDistance: 6.2,
        impactDuration: 0.34,
        tintHex: 0x8cd8ff,
      };
    // Wind: airy sunlit gold
    case "gust":
      return {
        chargeIntensity: 1.4,
        chargeDistance: 3.0,
        impactIntensity: 3.6,
        impactDistance: 4.6,
        impactDuration: 0.24,
        tintHex: 0xffdf7a,
      };
    case "windburst":
      return {
        chargeIntensity: 1.8,
        chargeDistance: 3.4,
        impactIntensity: 4.5,
        impactDistance: 5.4,
        impactDuration: 0.28,
        tintHex: 0xe8c45e,
      };
    // Starlight: radiant sapphire-gold
    case "starlight_horn":
      return {
        chargeIntensity: 2.8,
        chargeDistance: 4.0,
        impactIntensity: 6.0,
        impactDistance: 6.2,
        impactDuration: 0.32,
        tintHex: 0x3b9eff,
      };
    case "starlight":
      return {
        chargeIntensity: 3.0,
        chargeDistance: 4.2,
        impactIntensity: 6.6,
        impactDistance: 6.8,
        impactDuration: 0.36,
        tintHex: 0x58c4ff,
      };
    // Dragon / Astral: indigo-gold astral flare
    case "dragonbreath":
      return {
        chargeIntensity: 2.5,
        chargeDistance: 3.8,
        impactIntensity: 6.2,
        impactDistance: 6.4,
        impactDuration: 0.34,
        tintHex: 0x8664f2,
      };
    case "cometburst":
      return {
        chargeIntensity: 2.9,
        chargeDistance: 4.2,
        impactIntensity: 7.4,
        impactDistance: 7.2,
        impactDuration: 0.4,
        tintHex: 0xb084ff,
      };
  }
}

/**
 * Returns the exact impact callback delay (in seconds) used by `spawnMoveVfx`
 * for each of the 18 ranged spells, keeping choreography and VFX locked in sync.
 */
export function rangedSpellImpactDelay(vfx: RangedSpellKind): number {
  switch (vfx) {
    case "fireball":
    case "fireburst":
    case "vines":
    case "leafstorm":
    case "bubble":
    case "wave":
    case "sparkburst":
    case "lightning":
    case "shards":
    case "crystalburst":
    case "frost":
    case "iceburst":
    case "gust":
    case "windburst":
    case "starlight_horn":
    case "starlight":
    case "dragonbreath":
    case "cometburst":
      return RANGED_SPELL_IMPACT_DELAY;
  }
}

/**
 * Smooth anticipation charge light pulse envelope (NaN-safe, bounded in [0, peakPower]).
 */
export function computeRangedChargeLightEnvelope(
  t: number,
  duration: number,
  peakPower: number,
): number {
  if (!Number.isFinite(t) || !Number.isFinite(duration) || !Number.isFinite(peakPower)) {
    return 0;
  }
  if (duration <= 0 || peakPower <= 0 || t <= 0 || t >= duration) return 0;
  const u = sat(t / duration);
  const arch = Math.pow(sin(PI * u), 0.85);
  const shimmer = 0.92 + 0.08 * sin(t * 28);
  return Math.min(peakPower, peakPower * arch * shimmer);
}

export type CeremonyLightKind =
  | "capture_absorb"
  | "capture_click"
  | "capture_breakout"
  | "ko_thud"
  | "ko_recall"
  | "victory_burst";

export const ALL_CEREMONY_LIGHT_KINDS: readonly CeremonyLightKind[] = [
  "capture_absorb",
  "capture_click",
  "capture_breakout",
  "ko_thud",
  "ko_recall",
  "victory_burst",
] as const;

export interface CeremonyLightSpec {
  /** Peak intensity for the single resident PointLight (bounded, zero whiteout). */
  peakPower: number;
  /** Dynamic light reach distance in meters. */
  distance: number;
  /** Pulse duration in seconds. */
  duration: number;
  /** Default 24-bit RGB tint hex for the ceremony beat. */
  tintHex: number;
  /** Vertical offset above ground/origin for clean bounce illumination. */
  yLift: number;
}

/**
 * Returns calibrated zero-recompile dynamic lighting specs for Capture Orb,
 * KO Faint, and Victory Celebration beats. Drives only the single resident PointLight.
 */
export function ceremonyLightSpec(
  kind: CeremonyLightKind,
  heavy = false,
): CeremonyLightSpec {
  switch (kind) {
    case "capture_absorb":
      return {
        peakPower: 5.8,
        distance: 5.2,
        duration: 0.6,
        tintHex: 0x8ef8f0,
        yLift: 1.45,
      };
    case "capture_click":
      return {
        peakPower: 6.8,
        distance: 6.2,
        duration: 0.42,
        tintHex: 0xffe46a,
        yLift: 0.45,
      };
    case "capture_breakout":
      return {
        peakPower: 6.4,
        distance: 5.8,
        duration: 0.34,
        tintHex: 0xff6b4a,
        yLift: 0.5,
      };
    case "ko_thud":
      return {
        peakPower: heavy ? 2.8 : 2.1,
        distance: heavy ? 4.2 : 3.6,
        duration: 0.28,
        tintHex: 0xe6d2a4,
        yLift: 0.32,
      };
    case "ko_recall":
      return {
        peakPower: heavy ? 4.4 : 3.6,
        distance: heavy ? 5.2 : 4.6,
        duration: 0.72,
        tintHex: 0x7ef2e2,
        yLift: 0.95,
      };
    case "victory_burst":
      return {
        peakPower: heavy ? 5.2 : 4.2,
        distance: heavy ? 5.8 : 5.0,
        duration: 0.85,
        tintHex: 0xffdf72,
        yLift: 1.05,
      };
  }
}

/**
 * Smooth rise-and-fade envelope for ceremony shimmer/victory lighting (NaN-safe, bounded in [0, peakPower]).
 */
export function computeCeremonyLightEnvelope(
  t: number,
  duration: number,
  peakPower: number,
): number {
  if (!Number.isFinite(t) || !Number.isFinite(duration) || !Number.isFinite(peakPower)) {
    return 0;
  }
  if (duration <= 0 || peakPower <= 0 || t <= 0 || t >= duration) return 0;
  const u = sat(t / duration);
  return Math.min(peakPower, peakPower * Math.pow(sin(PI * u), 1.1));
}

export interface OrbShadowParams {
  /** Grounded soft AO shadow disc XZ scale in meters (strictly positive & bounded). */
  scale: number;
  /** Grounded AO shadow opacity in [0.05, 0.86]. */
  opacity: number;
  /** Small terrain clearance offset in meters to prevent z-fighting. */
  yOffset: number;
}

/**
 * Computes grounded soft AO contact shadow parameters beneath the Capture Orb.
 * Shrinks & softens realistically with altitude during throws/bounces, and
 * darkens crisply (with subtle footprint spread) on ground impacts & wiggles.
 * Fully NaN-safe and strictly bounded.
 */
export function computeOrbShadowParams(
  altitude: number,
  impactSquash = 0,
  wiggleBoost = 0,
  baseScale = 0.56,
): OrbShadowParams {
  const h = Number.isFinite(altitude) ? Math.max(0, altitude) : 0;
  const squash = Number.isFinite(impactSquash) ? sat(impactSquash) : 0;
  const wiggle = Number.isFinite(wiggleBoost) ? sat(wiggleBoost) : 0;
  const base =
    Number.isFinite(baseScale) && baseScale > 0
      ? Math.min(2.0, Math.max(0.15, baseScale))
      : 0.56;

  const decay = 1 / (1 + h * 0.58);
  const scaleFactor = THREE.MathUtils.clamp(
    0.32 + 0.68 * Math.pow(decay, 0.85),
    0.32,
    1.0,
  );
  const scale = base * scaleFactor * (1 + squash * 0.22 + wiggle * 0.06);

  const altOpacity = 0.06 + 0.56 * Math.pow(decay, 1.25);
  const groundProximity = sat(1 - h * 2.5);
  const boost = groundProximity * (squash * 0.2 + wiggle * 0.14);
  const opacity = THREE.MathUtils.clamp(altOpacity + boost, 0.05, 0.86);

  return {
    scale,
    opacity,
    yOffset: 0.016,
  };
}

export interface CaptureDropState {
  /** Altitude above terrainHeight (meters, >= 0). */
  height: number;
  /** Vertical squash-and-stretch scale factor (volume-preserving). */
  sy: number;
  /** Horizontal XZ squash-and-stretch scale factor (1 / sqrt(sy)). */
  sxz: number;
  /** Ground impact squash intensity in [0, 1] for AO contact shadow darkening. */
  impactSquash: number;
  /** Highest bounce reached so far (0 during initial drop, then 1, 2, 3). */
  bounceIndex: 0 | 1 | 2 | 3;
}

/**
 * Pure quadratic gravity drop & 3-bounce squash kinematics for Capture Orb Phase 3
 * over d in [0, 0.65]s. Guarantees volume preservation (sxz * sxz * sy === 1).
 */
export function computeCaptureDropState(
  d: number,
  hoverHeight = 1.55,
): CaptureDropState {
  const safeHover =
    Number.isFinite(hoverHeight) && hoverHeight > 0 ? hoverHeight : 1.55;
  if (!Number.isFinite(d) || d >= 0.65) {
    return { height: 0, sy: 1, sxz: 1, impactSquash: 0, bounceIndex: 3 };
  }
  if (d < 0) {
    return { height: safeHover, sy: 1, sxz: 1, impactSquash: 0, bounceIndex: 0 };
  }

  let height = 0;
  let sy = 1;
  let impactSquash = 0;
  let bounceIndex: 0 | 1 | 2 | 3 = 0;

  if (d < 0.2) {
    // True quadratic free-fall
    const u = d / 0.2;
    height = safeHover * (1 - u * u);
    sy = 1 + 0.14 * u * u;
    bounceIndex = 0;
  } else if (d < 0.4) {
    // Bounce 1: peak 0.56m, crisp sy=0.72 squash on impact
    const u = (d - 0.2) / 0.2;
    height = 4 * 0.56 * u * (1 - u);
    if (u < 0.28) {
      const s = u / 0.28;
      sy = 0.72 + (1.06 - 0.72) * (1 - (1 - s) * (1 - s));
    } else {
      const r = (u - 0.28) / 0.72;
      sy = 1.0 + 0.06 * (1 - r) * (1 - r) + 0.04 * r * r;
    }
    impactSquash = sat((1 - sy) / 0.28);
    bounceIndex = 1;
  } else if (d < 0.54) {
    // Bounce 2: peak 0.20m, sy=0.84 squash on impact
    const u = (d - 0.4) / 0.14;
    height = 4 * 0.2 * u * (1 - u);
    if (u < 0.3) {
      const s = u / 0.3;
      sy = 0.84 + (1.03 - 0.84) * (1 - (1 - s) * (1 - s));
    } else {
      const r = (u - 0.3) / 0.7;
      sy = 1.0 + 0.03 * (1 - r) * (1 - r);
    }
    impactSquash = sat((1 - sy) / 0.28) * 0.85;
    bounceIndex = 2;
  } else {
    // Micro-settle Bounce 3: gentle 0.055m hop over 0.07s + 0.04s crisp settle pause
    if (d < 0.61) {
      const u = (d - 0.54) / 0.07;
      height = 4 * 0.055 * u * (1 - u);
      if (u < 0.4) {
        const s = u / 0.4;
        sy = 0.93 + 0.07 * (1 - (1 - s) * (1 - s));
      } else {
        sy = 1.0;
      }
      impactSquash = sat((1 - sy) / 0.28) * 0.6;
    } else {
      height = 0;
      sy = 1.0;
      impactSquash = 0;
    }
    bounceIndex = 3;
  }

  const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
  return {
    height: Math.max(0, height),
    sy,
    sxz,
    impactSquash,
    bounceIndex,
  };
}
const rand = (i: number) =>
  THREE.MathUtils.euclideanModulo(sin(i * 74.71 + 1) * 43758.54, 1);
const ground = (x: number, z: number, h = 0) =>
  new V(x, terrainHeight(x, z) + h, z);
const polar = (a: number, r: number, y = 0) => new V(cos(a) * r, y, sin(a) * r);
const hit = RANGED_SPELL_IMPACT_DELAY;
const palette = {
  fire: [0x280914, 0xf64107, 0xffed83],
  nature: [0x11221c, 0x29934a, 0xd9ff69],
  electric: [0x343579, 0x69dfff, 0xf3ffff],
  water: [0x062f46, 0x079ebd, 0xc6ffff],
  crystal: [0x100934, 0x8835db, 0xffeeff],
  ice: [0x10335c, 0x5ec2f2, 0xf2fdff],
  dragon: [0x241459, 0x7357d6, 0xffe8a6],
  wind: [0x534229, 0x9fb876, 0xffda89],
  starlight: [0x171743, 0x0dbaa8, 0xffe496],
};
type ElementKind = keyof typeof palette;

// The grid can wrap around an axis or follow a curved sheet.
function surface(
  cols: number,
  rows: number,
  point: (u: number, v: number) => Vec,
) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = j / rows,
        k = pos.length / 3;
      pos.push(...point(u, v).toArray());
      uv.push(u, v);
      if (i && j)
        idx.push(k - cols - 2, k - cols - 1, k, k, k - 1, k - cols - 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function createTerrainConformDisc(
  centerX: number,
  centerZ: number,
  radius: number,
  segments = 20,
) {
  const g = surface(segments * 3, segments, (u, v) =>
    ground(
      centerX + radius * v * cos(tau * u),
      centerZ + radius * v * sin(tau * u),
      0.055,
    ),
  );
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    const a = uv.getX(i) * tau,
      r = uv.getY(i) * 0.5;
    uv.setXY(i, 0.5 + cos(a) * r, 0.5 + sin(a) * r);
  }
  return g;
}

const common = `
uniform float time, fade, seed, phase;
uniform vec3 dark, body, tip;
varying vec2 st;
varying vec3 N,E;
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 return .66*noise2(p+seed-vec2(.6,1.8)*time)+.34*noise2(p*3.71+seed+vec2(1.,-4.)*time);
}
vec3 ramp(float x){
 return mix(mix(dark,body,smoothstep(.05,.58,x)),tip,smoothstep(.58,1.,x));
}
`;
const lineFunction = `float line(float d,float w){return 1.-smoothstep(w,w+max(.004,fwidth(d)),abs(d));}
`;

const surfaces = {
  flame: `
 float plume=fbm(vec2(u*13.+n*1.15,v*4.2-time*2.3));
 float wisp=fbm(vec2(u*21.-time*1.4,v*7.5-time*4.8));
 float heat=1.10-v*.98+.42*(n-.5)+.34*(plume-.5)+.14*(wisp-.5)-.46*rim;
 heat+=phase*(.58*v+.38*(fbm(vec2(u*22.,v*16.-time*8.))-.5));
 vec3 crimsonTip=mix(dark*1.25+vec3(.38,.035,.018),body,smoothstep(.04,.44,heat));
 vec3 paintedBody=mix(crimsonTip,tip,smoothstep(.42,.86,heat));
 float coreHot=smoothstep(.64,1.12,heat)*(1.-.55*rim);
 col=mix(paintedBody,vec3(1.,.96,.78),coreHot*.48);
 float rimFeather=1.-smoothstep(.24,.90,rim);
 float tipFade=smoothstep(.0,.26,1.-v+.22*(plume-.45)+.12*(wisp-.5));
 float rootFade=smoothstep(.0,.10,v+.08*(n-.5));
 float heatFade=smoothstep(-.04,.40,heat);
 alpha=heatFade*rimFeather*tipFade*rootFade*(.58+.42*plume);
 `,
  water: `
 float streak=fbm(st*vec2(17.,3.)+vec2(n,v*time*3.));
 float foam=smoothstep(.66,.82,v+.31*(streak-.46)+.13*phase);
 col=ramp(.035+.48*v+.26*(streak-.35)+foam*.73+.11*rim);
 alpha=(.62+.32*foam+.12*n)*smoothstep(0.,.18,sin(3.14159*u));
 `,
  air: `
 float brush=fbm(vec2(u*3.-time*3.,v*7.+n*.6));
 float edge=sin(3.14159*u);
 float coat=v+.22*(brush-.5);
 col=ramp(.06+.98*coat+.16*n);
 alpha=smoothstep(.0,.24,edge)*smoothstep(.0,.28,coat)*smoothstep(0.,.09,1.-v)*(.52+.48*brush);
 `,
  veil: `
 float ray=fbm(vec2(u*3.,v*1.3));
 float edge=sin(3.14159*u);
 col=ramp(.36+.38*ray+.27*(1.-v)+.13*edge);
 alpha=edge*edge*smoothstep(0.,.12,v)*smoothstep(0.,.21,1.-v)*(.58+.46*ray);
 `,
  soap: `
 vec3 norm=normalize(N);
 float sky=smoothstep(-.28,.35,norm.y);
 float glint=pow(max(0.,dot(norm,normalize(vec3(-.42,.65,.66)))),32.);
 float moon=line(rim-.18,.035)*sky;
 col=mix(dark,ramp(.59+.37*rim+.22*sky),sky+.38*rim)+glint+moon*.39;
 alpha=.13+.83*rim+.92*glint+.32*moon+.24*abs(norm.y);
 `,
  gem: `
 vec3 face=normalize(N);
 float cut=dot(face,normalize(vec3(-.6,.75,.32)));
 float edge=1.-smoothstep(.008,.034+min(.065,3.*fwidth(u)),abs(fract(u*6.+.5)-.5));
 float light=.065+.49*smoothstep(-.18,.35,cut)+.23*step(.66,cut);
 col=ramp(light+.16*v+.59*edge+.12*rim-.19*(1.-v));
 alpha=.98;
 `,
  bark: `
 float grain=noise2(vec2(13.*u+n,3.*v+seed));
 float groove=noise2(vec2(39.*u+2.*grain,5.*v+seed));
 grain*=.58+.56*smoothstep(.22,.56,groove);
 float sun=dot(normalize(N),normalize(vec3(-.4,.8,.42)));
 vec3 wood=mix(vec3(.024,.008,.004),vec3(.42,.155,.034),grain);
 col=mix(wood,ramp(.23+.42*grain+.29*sun),smoothstep(.18,.88,v))*(.6+.55*sun+.21*n);
 `,
  bolt: `
 col=mix(body,tip,.64+.36*n);
 alpha=1.-rim*.42;
 `,
  flash: `
 float r=length(st-.5)*2.+.29*(n-.5);
 col=ramp(1.47-1.72*r);
 alpha=1.-smoothstep(.63,.95,r);
 `,
  membrane: `
 float r=length(st-.5)*2.;
 col=ramp(.53+.47*n);
 alpha=(line(r-.89,.022)+.22*line(r-.81,.05))*smoothstep(.16,.45,n);
 `,
  ground: `
 vec2 p=st*2.-1.;
 float r=length(p),a=atan(p.y,p.x),d=0.;
 float grit=noise2(p*11.);
 if(seed==2.){
   d=line(fract(3.*r-phase*1.8+.06*n)-.5,.026);
   col=ramp(.41+.5*d); alpha=.24+.44*d*smoothstep(.29,.57,n);
 }else if(seed==5.){
   d=line(sin(a*2.+r*8.+grit*.46-time*4.),.09);
   col=ramp(.54+.36*n); alpha=d*n;
 }else if(seed==6.){
   float sector=6.283185/7.;
   float b=mod(a+sector*.5,sector)-sector*.5;
   vec2 q=r*vec2(cos(b),abs(sin(b)));
   d=max(line(length(q-vec2(.76,0.)),.034),line(dot(q,vec2(.62349,.78183))-.474,.009));
   d=max(d,.52*line(r-.76,.008));
   col=ramp(.4+.58*d); alpha=.13+d*.72*smoothstep(.16,.45,n-phase*.23);
 }else{
   float kink=seed==4.?abs(fract(4.*r)-.5):seed==1.?sin(9.*r):grit*2.;
   float path=a*(seed==3.?5.:4.)+kink+sin(3.*a)*.6;
   d=line(sin(path)*r,.012);
   d+=.54*line(sin(path+3.*r-1.4)*r,.005)*step(.47,r);
   col=mix(dark,ramp(.55+.38*n),min(1.,d));
   alpha=.58*(1.-r)+.36*d*(1.-smoothstep(.32,.94,phase));
 }
 alpha*=smoothstep(0.,.23,1.-r)*smoothstep(0.,.15,phase-r*.1);
 `,
};
type Finish = keyof typeof surfaces;
function shader(kind: Finish) {
  const displacement = {
    flame: 0.135,
    water: 0.14,
    air: 0.042,
    veil: 0.025,
    soap: 0.055,
  };
  const amount = displacement[kind as keyof typeof displacement] ?? 0;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side:
      kind === "soap" || kind === "flame" || kind === "bark" || kind === "gem"
        ? THREE.FrontSide
        : THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      time: { value: 0 },
      fade: { value: 1 },
      seed: { value: 0 },
      phase: { value: 0 },
      dark: { value: new THREE.Color() },
      body: { value: new THREE.Color() },
      tip: { value: new THREE.Color() },
    },
    vertexShader:
      common +
      `
 void main(){
 st=uv;
 vec3 p=position;
 float f=fbm(p.xy*3.7+p.z*2.3)-.5;
 p+=normal*f*${amount.toFixed(3)};
 ${kind === "flame" ? "p.x+=uv.y*(f*.32+.12*sin(time*9.+seed+uv.y*6.));" : ""}
 ${kind === "water" ? "p.x+=phase*uv.y*.86; p.y*=1.-phase*.92*uv.y;" : ""}
 vec4 eye=modelViewMatrix*vec4(p,1.);
 E=-eye.xyz; N=normalMatrix*normal; gl_Position=projectionMatrix*eye;
 }`,
    fragmentShader:
      common +
      lineFunction +
      `
 void main(){
 float u=st.x,v=st.y,n=fbm(st*vec2(8.,4.)),alpha=1.;
 float rim=pow(1.-min(1.,abs(dot(normalize(N),normalize(E)))),2.);
 vec3 col=body;
 ${surfaces[kind]}
 gl_FragColor=vec4(col,clamp(alpha*fade,0.,1.));
 #include <colorspace_fragment>
 }`,
  });
  mat.forceSinglePass = true;
  return mat;
}

// Folded vanes with cut barbs, contrasting midribs and branching veins.
function foliage(style: number) {
  const feather = style === 4;
  const c = makeCanvas(128, 256),
    ctx = c.getContext("2d")!;
  const colors = [
    ["#184329", "#5cbd38", "#d7ef76"],
    ["#785419", "#e2a326", "#fff098"],
    ["#622526", "#d85422", "#ffba42"],
    ["#334620", "#859734", "#c9c75b"],
    ["#442826", "#b67d48", "#ffe3a0"],
  ][style];
  const g = ctx.createLinearGradient(0, 256, 76, 0);
  colors.forEach((color, i) => g.addColorStop(i * 0.5, color));
  ctx.fillStyle = g;
  const width = (t: number) =>
    Math.pow(Math.max(0, sin(PI * t)), [0.86, 0.6, 1, 0.56, 0.65][style]) *
    (style === 3 ? 44 + 13 * cos(t * 32) : style === 1 ? 32 + 23 * t : 54) *
    (1 - 0.065 * rand(Math.floor(t * 73)));
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(64, 0);
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      ctx.lineTo(
        64 +
          side *
            width(t) *
            ((feather ? i % 17 === 6 : i % 23 === 7) ? 0.55 : 1),
        t * 233,
      );
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(23,12,17,.46)";
    if (side < 0) ctx.fill();
    ctx.fillStyle = g;
    ctx.strokeStyle = colors[2];
    ctx.lineWidth = feather ? 2 : 4;
    for (let i = 1; i <= (feather ? 37 : 7); i++) {
      const t = i / (feather ? 40 : 8);
      ctx.globalAlpha = feather && i % 9 < 4 ? 0.68 : 0.36;
      ctx.beginPath();
      ctx.moveTo(64, t * 233 + 23);
      ctx.quadraticCurveTo(
        64 + side * width(t) * 0.72,
        t * 233 + 14,
        64 + side * width(t) * 0.94,
        t * 233 - 9,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(64, 254);
  ctx.lineTo(64, 29);
  ctx.stroke();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function crystalShape(variant = 0) {
  const heights = [0, 0.16, [0.64, 0.46, 0.79][variant], 1];
  const g = surface(6, 3, (u, v) => {
    const r =
      [0.133, 0.21, 0.149, 0.004][Math.round(v * 3)] *
      (1 + 0.19 * sin(tau * u * 2 + variant));
    const p = polar(-u * tau + variant * v * 0.32, r, heights[Math.round(v * 3)]);
    p.x += (0.12 - variant * 0.11) * v * v;
    p.y += sin(u * tau + variant * 2) * r * 0.87;
    return p;
  }).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

export function createElementalVfx(
  scene: THREE.Scene,
  worldHooks: {
    triggerGrassBlast: (
      pos: THREE.Vector3,
      strength?: number,
      opts?: GrassBlastOptions,
    ) => void;
    stampScorch: (x: number, z: number, r?: number) => void;
    stampFrost: (x: number, z: number, r?: number) => void;
    stampNature: (x: number, z: number, r?: number) => void;
    onShake?: (amount: number) => void;
  },
): ElementalVfxSystem {
  const vfxGroup = new THREE.Group();
  scene.add(vfxGroup);

  const glowTex = createSoftGlowTexture();
  const starTex = createStarSparkTexture();
  const smokeTex = createSmokePuffTexture();
  const sparkTex = createSparkStreakTexture();
  const orbShadowTex = createOrbShadowTexture();

  const active: ActiveEffect[] = [];
  const particles: Particle[] = [];
  let orbTemplate: THREE.Group | null = null;

  const aimDots: THREE.Sprite[] = [];
  const aimGroup = new THREE.Group();
  aimGroup.visible = false;
  vfxGroup.add(aimGroup);
  for (let i = 0; i < 20; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffe47a,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const sc = i === 19 ? 0.52 : 0.22;
    sp.scale.set(sc, sc, 1);
    aimGroup.add(sp);
    aimDots.push(sp);
  }

  async function preloadOrb() {
    if (orbTemplate) return;
    try {
      const gltf = await loader.loadAsync("/assets/world/capture-orb.glb");
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const s = size.y > 0.001 ? 0.44 / size.y : 1;
      const pivot = new THREE.Group();
      root.scale.setScalar(s);
      root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      root.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = true;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            const std = mat as THREE.MeshStandardMaterial;
            if (std?.emissiveMap) {
              std.emissive = new THREE.Color(0xffffff);
              std.emissiveIntensity = 1.8;
            }
          }
        }
      });
      pivot.add(root);
      orbTemplate = pivot;
    } catch (err) {
      console.warn("[ElementalVfx] capture-orb.glb fallback:", err);
    }
  }

  function spawnParticles(
    origin: THREE.Vector3,
    count: number,
    opts: {
      tex?: "glow" | "star" | "smoke" | "spark";
      color: number;
      speed?: number;
      startSize?: number;
      endSize?: number;
      life?: number;
      upBias?: number;
      gravity?: number;
      additive?: boolean;
      opacity?: number;
      spreadRadius?: number;
    },
  ) {
    const map =
      opts.tex === "star"
        ? starTex
        : opts.tex === "smoke"
          ? smokeTex
          : opts.tex === "spark"
            ? sparkTex
            : glowTex;
    const additive = opts.additive ?? opts.tex !== "smoke";
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map,
        color: opts.color,
        transparent: true,
        opacity: opts.opacity ?? 0.94,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
      });
      mat.rotation = Math.random() * Math.PI * 2;
      const sp = new THREE.Sprite(mat);
      const startSize =
        (opts.startSize ?? 0.36) * (0.72 + Math.random() * 0.56);
      const endSize = opts.endSize ?? startSize * 0.25;
      sp.scale.set(startSize, startSize, 1);
      const sr = opts.spreadRadius ?? 0.15;
      sp.position.set(
        origin.x + (Math.random() - 0.5) * sr * 2,
        origin.y + (Math.random() - 0.5) * sr,
        origin.z + (Math.random() - 0.5) * sr * 2,
      );
      vfxGroup.add(sp);
      const ang = Math.random() * Math.PI * 2;
      const spd = (opts.speed ?? 3.6) * (0.4 + Math.random() * 0.85);
      particles.push({
        sprite: sp,
        vel: new THREE.Vector3(
          Math.cos(ang) * spd,
          (opts.upBias ?? 2.4) + Math.random() * 2.5,
          Math.sin(ang) * spd,
        ),
        age: 0,
        life: (opts.life ?? 0.68) * (0.75 + Math.random() * 0.45),
        startSize,
        endSize,
        gravity: opts.gravity ?? 6.2,
        rotSpeed: (Math.random() - 0.5) * 6.0,
        baseOpacity: opts.opacity ?? 0.94,
      });
    }
  }

  function vfxElementKind(vfx: MonsterMove["vfx"]): ElementKind {
    if (vfx === "fireball" || vfx === "fireburst") return "fire";
    if (vfx === "vines" || vfx === "leafstorm") return "nature";
    if (vfx === "bubble" || vfx === "wave") return "water";
    if (vfx === "lightning" || vfx === "sparkburst") return "electric";
    if (vfx === "shards" || vfx === "crystalburst") return "crystal";
    if (vfx === "frost" || vfx === "iceburst") return "ice";
    if (vfx === "dragonbreath" || vfx === "cometburst") return "dragon";
    if (
      vfx === "gust" ||
      vfx === "windburst" ||
      vfx === "tackle" ||
      vfx === "scratch" ||
      vfx === "quick_dash"
    ) {
      return "wind";
    }
    return "starlight";
  }

  const finishes = new Map(
    (Object.keys(surfaces) as Finish[]).map((k) => [k, shader(k)]),
  );
  const leaves = [0, 1, 2, 3, 4].map(foliage);
  const sphere = new THREE.SphereGeometry(1, 32, 24);
  const cuts = [0, 1, 2].map(crystalShape),
    crystal = cuts[0];
  const flame = surface(32, 34, (u, v) =>
    polar(-tau * u, 0.26 * Math.pow(sin(PI * v), 0.56) * (1.24 - v), v),
  );
  const vane = surface(
    6,
    8,
    (u, v) =>
      new V(
        u - 0.5 + 0.21 * v * v,
        v - 0.5,
        0.48 * Math.abs(u - 0.5) + v * v * 0.38,
      ),
  );
  const pebble = new THREE.IcosahedronGeometry(1, 0);
  const sheet = new THREE.PlaneGeometry(1, 1, 18, 18);
  const shockRing = new THREE.RingGeometry(0.78, 1.0, 40);
  const innerShockRing = new THREE.RingGeometry(0.86, 0.96, 36);
  const orbShadowPlane = new THREE.PlaneGeometry(1, 1);
  orbShadowPlane.rotateX(-Math.PI / 2);
  const energyStreak = surface(6, 4, (u, v) =>
    polar(u * tau, 0.036 * sin(v * PI), v - 0.5),
  );
  const shared = new Set([
    sphere,
    ...cuts,
    flame,
    vane,
    pebble,
    sheet,
    shockRing,
    innerShockRing,
    orbShadowPlane,
    energyStreak,
  ]);
  const paint = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  paint.forceSinglePass = true;
  const leafPaint = paint.clone();
  leafPaint.map = leaves[0];
  // Keep light count stable to avoid recompiling the meadow at contact.
  const light = new THREE.PointLight(0xffffff, 0, 3.6, 1.6);
  vfxGroup.add(light);
  const sparkMaterial = new THREE.SpriteMaterial({
    map: starTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  let view: THREE.Camera | undefined;
  const fallbackOrb = (() => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 18, 14),
      new THREE.MeshStandardMaterial({
        color: 0xe2b862,
        roughness: 0.35,
        metalness: 0.35,
        emissive: 0x4ae0d0,
        emissiveIntensity: 0.4,
      }),
    );
    m.position.y = 0.22;
    g.add(m);
    return g;
  })();
  function warmup(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
    view = camera;
    const group = new THREE.Group();
    for (const mat of [...finishes.values(), paint, leafPaint])
      group.add(new THREE.Mesh(sphere, mat));
    group.add((orbTemplate ?? fallbackOrb).clone(true));
    for (const map of [...leaves, glowTex, starTex, smokeTex, sparkTex, orbShadowTex])
      renderer.initTexture(map);
    group.add(
      new THREE.Sprite(sparkMaterial),
      new THREE.Sprite(aimDots[0].material),
    );
    renderer.compile(group, camera, scene);
  }

  // All tracks use seconds since release. Each cast owns its materials and
  // path geometry. Reusable silhouettes, textures and programs stay resident.
  function timeline(
    duration: number,
    element: ElementKind,
    colorOverride?: readonly [number, number, number],
  ) {
    const group = new THREE.Group();
    // A cast can start after the VFX update. Hide unposed meshes until the first tick.
    group.visible = false;
    vfxGroup.add(group);
    const tracks: ((t: number) => void)[] = [];
    const track = (fn: (t: number) => void) => tracks.push(fn);
    const owned = new Set<THREE.BufferGeometry>();
    const materials: THREE.Material[] = [];
    function attach<T extends THREE.Material>(
      geo: THREE.BufferGeometry,
      mat: T,
    ) {
      if (!shared.has(geo)) owned.add(geo);
      materials.push(mat);
      const m = new THREE.Mesh(geo, mat);
      group.add(m);
      return m;
    }
    function mesh(
      kind: Finish,
      geo: THREE.BufferGeometry,
      seed = tracks.length,
      colors: readonly number[] = palette[element],
    ) {
      const mat = finishes.get(kind)!.clone();
      const u = mat.uniforms;
      u.seed.value = seed;
      const effectiveColors = colorOverride ?? colors;
      [u.dark, u.body, u.tip].forEach((slot, i) =>
        slot.value.setHex(effectiveColors[i]),
      );
      const m = attach(geo, mat);
      track((t) => {
        u.time.value = t;
      });
      return m;
    }
    function solid(geo: THREE.BufferGeometry, color: number, style?: number) {
      const mat = (style === undefined ? paint : leafPaint).clone();
      mat.color.setHex(color);
      if (style !== undefined) mat.map = leaves[style];
      return attach(geo, mat);
    }
    function mote(tex: THREE.Texture, color: number, add = false) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      materials.push(mat);
      const sp = new THREE.Sprite(mat);
      group.add(sp);
      return sp;
    }
    function disc(
      pos: Vec,
      radius: number,
      start: number,
      life: number,
      opacity: number,
    ) {
      const m = mesh(
        "ground",
        createTerrainConformDisc(pos.x, pos.z, radius),
        [
          "fire",
          "nature",
          "water",
          "electric",
          "crystal",
          "wind",
          "starlight",
        ].indexOf(
          element === "ice"
            ? "crystal"
            : element === "dragon"
              ? "starlight"
              : element,
        ),
      );
      m.renderOrder = -1;
      track((t) => {
        const u = sat((t - start) / life);
        show(m, opacity * sat((1 - u) * 3), u);
        m.visible &&= u > 0;
      });
    }
    function sample(t: number) {
      group.visible = true;
      for (const fn of tracks) fn(t);
    }
    active.push({
      age: 0,
      duration,
      update: (u) => sample(u * duration),
      cleanup: () => {
        group.removeFromParent();
        for (const mat of materials) mat.dispose();
        for (const geo of owned) geo.dispose();
      },
    });
    return { track, mesh, solid, mote, disc, sample };
  }
  type Cast = ReturnType<typeof timeline>;
  type EffectMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  function show(m: EffectMesh, fade: number, phase = 0) {
    m.visible = fade > 0.002;
    m.material.uniforms.fade.value = sat(fade);
    m.material.uniforms.phase.value = phase;
  }
  function spawnGroundSeal(
    pos: Vec,
    element: ElementKind,
    r: number,
    duration: number,
  ) {
    timeline(duration, element).disc(pos, r, 0, duration, 0.66);
  }
  function illuminate(p: Vec, color: number, power: number, distance = 3.6) {
    if (power <= light.intensity) return;
    light.position.copy(p);
    light.color.setHex(color);
    light.intensity = power;
    light.distance = distance;
  }

  function spawnContactBounceLight(
    contactPos: Vec,
    attackerPos: Vec,
    colorHex: number,
    kind: MeleeKind,
    beat?: 1 | 2 | 3,
    riseY = 0,
  ) {
    const spec = meleeContactLightSpec(kind, beat);
    const origin = contactPos.clone().lerp(attackerPos, 0.22);
    origin.y = Math.max(
      terrainHeight(origin.x, origin.z) + 0.44,
      contactPos.y + spec.yLift,
    );
    // Zero-mesh, zero-material timeline driving only the resident PointLight (0 recompiles).
    const lightFx = timeline(spec.duration, "wind");
    const pos = origin.clone();
    lightFx.track((t) => {
      const power = computeContactLightEnvelope(t, spec.duration, spec.peakPower);
      if (power <= 0.001) return;
      pos.copy(origin);
      if (riseY !== 0) {
        const u = sat(t / spec.duration);
        pos.y += riseY * (1 - (1 - u) ** 2);
      }
      illuminate(pos, colorHex, power);
    });
    lightFx.sample(0);
  }

  // A saved jagged path keeps the discharge coherent between pulses.
  function bolt(
    fx: Cast,
    start: Vec,
    end: Vec,
    width: number,
    bend: number,
    seed: number,
    cyan = false,
  ) {
    const path = new THREE.CurvePath<Vec>();
    const segments = width > 0.06 ? 15 : 9;
    const points = [start];
    for (let j = 1; j <= segments; j++) {
      const p = start.clone().lerp(end, j / segments);
      if (j < segments)
        p.add(
          polar(
            rand(seed + j) * tau,
            bend * (0.44 + rand(seed + j + 13)),
            bend * (rand(seed - j) - 0.5),
          ),
        );
      path.add(new THREE.LineCurve3(points[j - 1], p));
      points.push(p);
    }
    const steps = segments * 4;
    const spine = new THREE.TubeGeometry(path, steps, width, 6, false);
    const centers = path.getSpacedPoints(steps);
    const layers = [1.56, 0.75, 0.34].map((scale, i) => {
      const c = [
        0x6852bc,
        cyan ? 0x16cbe4 : 0x71baff,
        cyan ? 0xcaffff : 0xffffff,
      ][i];
      const tube = i === 2 ? spine : new THREE.BufferGeometry().copy(spine);
      const pos = tube.attributes.position;
      for (let j = 0; j <= steps; j++) {
        const center = centers[j];
        const taper = scale * (0.065 + 1.24 * (1 - j / steps) ** 0.84);
        for (let k = j * 7; k < j * 7 + 7; k++) {
          const point = new V()
            .fromBufferAttribute(pos, k)
            .lerp(center, 1 - taper);
          pos.setXYZ(k, point.x, point.y, point.z);
        }
      }
      const m = fx.mesh("bolt", tube, seed, [0, c, c]);
      m.renderOrder = i + 1;
      return m;
    });
    return {
      points,
      pulse: (amount: number, offset?: Vec) => {
        layers.forEach((m, i) => {
          show(m, amount * [0.16, 0.8, 1][i]);
          if (offset) m.position.copy(offset);
        });
      },
    };
  }
  function storm(fx: Cast, to: Vec, charge: boolean) {
    const high = ground(to.x, to.z, 2.37);
    for (let i = 0; i < 11; i++) {
      const m = fx.mote(smokeTex, i % 3 === 0 ? 0x453955 : 0x18192e);
      const p = high
        .clone()
        .add(polar(i * 2.4, rand(i) * 0.88, rand(i + 10) * 0.33));
      fx.track((t) => {
        const u = charge
          ? sat(t * 5) * sat((0.43 - t) * 7)
          : 1 - sat((t - hit) * 2.3);
        m.position.copy(p);
        m.position.x += sin(t * 3 + i) * 0.09;
        m.scale.set(1.19, 0.57, 1).multiplyScalar(0.6 + 0.47 * u);
        m.material.opacity = 0.72 * u;
      });
    }
    for (let i = 0; i < 3; i++) {
      const arc = bolt(
        fx,
        high.clone().add(polar(i * 2, 0.74)),
        high.clone().add(polar(i * 2 + 0.9, 0.33, -0.28)),
        0.012,
        0.09,
        i,
      );
      fx.track((t) =>
        arc.pulse(
          sat(sin(t * 25 + i * 2)) * (charge ? sat(t * 8) : sat((hit - t) * 9)),
        ),
      );
    }
  }
  function spawnChargeAura(
    vfx: Spell,
    caster: Vec,
    target: Vec,
    overridePal?: MovePalette,
  ) {
    if (vfx === "tackle" || vfx === "scratch" || vfx === "quick_dash") {
      const homeCopy = caster.clone();
      const targetCopy = target.clone();
      const lastStepPos = caster.clone();
      prepareMeleeStrike({
        kind: vfx,
        homePos: caster,
        targetPos: target,
        onStep: (pos, intensity, stepKind) => {
          const moveDir = pos.clone().sub(lastStepPos);
          const moved = moveDir.lengthSq() > 0.0004;
          spawnStepDust(pos, moved ? moveDir : undefined, intensity, stepKind);
          if (vfx === "quick_dash" && moveDir.lengthSq() > 0.09) {
            spawnDashTrail(lastStepPos, pos, overridePal?.primary);
          }
          lastStepPos.copy(pos);
        },
        onSubHit: (beat) => {
          if (vfx === "scratch") {
            spawnMeleeImpact("scratch", targetCopy, caster, { beat, palette: overridePal });
          }
        },
        onComplete: () => spawnStepDust(homeCopy, undefined, 0.65, "skid"),
      });
      timeline(0.14, "wind").track((t) => {
        if (t >= 0.14) spawnStepDust(homeCopy, targetCopy.clone().sub(homeCopy), 0.72, "launch");
      });
      return;
    }
    const el = vfxElementKind(vfx);
    const lightSpec = isRangedSpellKind(vfx) ? rangedSpellLightSpec(vfx) : null;
    const overrideTuple: readonly [number, number, number] | undefined = overridePal
      ? [overridePal.secondary, overridePal.primary, overridePal.core]
      : undefined;
    const chargeColors = overrideTuple ?? palette[el];
    const chargeLightHex = overridePal?.primary ?? lightSpec?.tintHex ?? chargeColors[1];
    const chargeDur = 0.43;
    const fx = timeline(chargeDur, el, overrideTuple);
    const center = caster.clone();
    const aimDir = target.clone().sub(caster).setY(0);
    if (aimDir.lengthSq() > 1e-6) aimDir.normalize();
    else aimDir.set(0, 0, 1);
    const aimYaw = Math.atan2(aimDir.x, aimDir.z);
    const focusPoint = center
      .clone()
      .addScaledVector(aimDir, 0.28)
      .add(new V(0, el === "starlight" ? 1.44 : 0.78, 0));
    worldHooks.triggerGrassBlast(center, 0.42, {
      radial: true,
      element:
        el === "ice"
          ? "crystal"
          : el === "dragon"
            ? "starlight"
            : el,
      tintHex: chargeLightHex,
    });
    fx.disc(center, 1.02, 0, chargeDur, 0.65);
    if (vfx === "lightning") storm(fx, target, true);
    const charge = (t: number) => sin((PI * t) / chargeDur);

    // Directional inward-gathering anticipation ring hugging terrain at caster's feet.
    const gatherRing = fx.solid(shockRing, chargeColors[1]);
    gatherRing.material.blending = THREE.AdditiveBlending;
    gatherRing.material.depthTest = true;
    gatherRing.rotation.x = -PI * 0.5;
    gatherRing.position.copy(ground(center.x, center.z, 0.085));
    gatherRing.renderOrder = 2;

    const aimGlint = fx.solid(energyStreak, chargeColors[2]);
    aimGlint.material.blending = THREE.AdditiveBlending;
    aimGlint.material.depthTest = true;
    aimGlint.renderOrder = 3;
    const aimQuat = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), aimDir);
    fx.track((t) => {
      const u = sat(t / chargeDur);
      const env = sin(PI * u);
      const r = 1.24 - 0.82 * Math.pow(u, 1.35);
      gatherRing.scale.set(r, r, 1);
      gatherRing.rotation.z = u * 2.2;
      gatherRing.material.opacity = 0.54 * env;

      aimGlint.position
        .copy(ground(center.x, center.z, 0.14))
        .addScaledVector(aimDir, Math.max(0.28, r * 0.92));
      aimGlint.quaternion.copy(aimQuat);
      aimGlint.scale.set(1.25 * env, 0.52 + 0.34 * u, 1.25 * env);
      aimGlint.material.opacity = 0.72 * env;
    });

    // Crisp inward-gathering anticipation motes converging smoothly toward the cast focus.
    for (let i = 0; i < 8; i++) {
      const moteTex = i % 2 === 0 ? sparkTex : starTex;
      const moteCol = i % 3 === 0 ? chargeColors[2] : chargeColors[1];
      const sp = fx.mote(moteTex, moteCol, true);
      sp.material.depthTest = true;
      sp.renderOrder = 3;
      const baseAngle = aimYaw + ((i - 3.5) / 4) * PI * 0.92 + (rand(i + 19) - 0.5) * 0.32;
      const startRad = 1.05 + 0.34 * rand(i + 7);
      const startY = (rand(i + 13) - 0.35) * 0.72;
      const delay = rand(i + 29) * 0.1;
      fx.track((t) => {
        const u = sat((t - delay) / (chargeDur - delay));
        const pull = 1 - Math.pow(u, 1.65);
        const swirl = baseAngle + (1 - pull) * (i % 2 === 0 ? 0.55 : -0.55);
        sp.position
          .copy(focusPoint)
          .add(polar(swirl, 0.08 + startRad * pull, startY * pull));
        const sc = (0.14 + 0.11 * rand(i + 3)) * sin(PI * u) * (0.72 + 0.48 * (1 - u));
        sp.scale.setScalar(sc);
        sp.material.rotation = swirl + PI * 0.5;
        sp.material.opacity = 0.86 * sin(PI * u);
      });
    }
    if (el === "wind") {
      for (let i = 0; i < 2; i++) {
        const ribbon = fx.mesh(
          "air",
          surface(32, 6, (u, v) =>
            polar(u * 3.9, 0.73 + 0.12 * u, 0.11 + u * 1.05 + v * 0.31),
          ),
        );
        ribbon.position.copy(center);
        fx.track((t) => {
          ribbon.rotation.y = i * PI + t * 8;
          show(ribbon, 0.68 * charge(t));
        });
      }
    } else if (el === "electric") {
      for (let i = 0; i < 3; i++) {
        const arc = bolt(
          fx,
          polar(i * 2, 0.49, 0.24),
          polar(i * 2 + 1, 0.61, 1.21),
          0.024,
          0.14,
          i + 51,
        );
        fx.track((t) =>
          arc.pulse(charge(t) * (0.72 + 0.28 * sin(t * 46 + i)), center),
        );
      }
    } else if (el === "nature" || el === "starlight") {
      for (let i = 0; i < 6; i++) {
        const bud =
          el === "nature"
            ? fx.solid(vane, 0xffffff, i % 2)
            : fx.mote(starTex, overridePal ? overridePal.core : 0xffeb97, true);
        fx.track((t) => {
          const a = (i * tau) / 6 + t * 4;
          bud.position
            .copy(center)
            .add(polar(a, 0.68, 0.24 + t * 2 + 0.29 * sin(2 * a)));
          bud.scale
            .set(
              el === "nature" ? 0.29 : 0.36,
              el === "nature" ? 0.54 : 0.36,
              0.21,
            )
            .multiplyScalar(charge(t));
          bud.rotation.z = sin(a);
        });
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const m =
          el === "fire"
            ? fx.mesh("flame", flame, i)
            : el === "water"
              ? fx.mesh("soap", sphere, i)
              : fx.mesh("gem", cuts[i % 3], i);
        fx.track((t) => {
          const a = (i * tau) / 5 + t * 3;
          m.position
            .copy(center)
            .add(
              polar(
                a,
                0.72,
                el === "water" ? 0.19 + t * 2.6 + 0.32 * sin(a) : 0.12,
              ),
            );
          m.rotation.set(0.29 * sin(a), t * 4, 0.34 * cos(a));
          if (el === "water") m.scale.setScalar(0.14 + 0.07 * rand(i));
          else m.scale.set(0.56, 0.49 + 0.42 * rand(i), 0.56);
          m.scale.multiplyScalar(charge(t));
          show(m, 0.84 * charge(t));
        });
      }
    }
    for (let i = 0; i < 7; i++) {
      const sp = fx.mote(
        i % 3 ? starTex : sparkTex,
        chargeColors[(i % 2) + 1],
        true,
      );
      fx.track((t) => {
        const a = t * 8 + i * 2.4;
        sp.position
          .copy(center)
          .add(polar(a, 0.82 - 0.33 * t, ((t * 2 + rand(i)) % 1.28) + 0.12));
        sp.scale.setScalar((0.12 + 0.12 * rand(i + 2)) * sin((PI * t) / 0.43));
        sp.material.rotation = a;
      });
    }
    fx.track((t) => {
      const chargePower = computeRangedChargeLightEnvelope(
        t,
        chargeDur,
        lightSpec ? lightSpec.chargeIntensity : el === "starlight" ? 2.8 : 1.55,
      );
      illuminate(
        focusPoint,
        chargeLightHex,
        chargePower,
        lightSpec ? lightSpec.chargeDistance : 3.4,
      );
    });
    if (el === "starlight") {
      // Bright antler/crown charge flare so Starlight Horn telegraphs cleanly from the horns!
      for (let i = 0; i < 2; i++) {
        const crown = fx.mote(
          i === 0 ? starTex : glowTex,
          overridePal ? (i === 0 ? overridePal.core : overridePal.primary) : i === 0 ? 0xfff8cc : 0x76e4ff,
          true,
        );
        fx.track((t) => {
          const s = sin((PI * t) / 0.43);
          crown.position.copy(center).add(new V(0, 1.58, 0));
          crown.scale.setScalar((i === 0 ? 0.68 : 1.05) * s);
          crown.material.rotation = t * (i === 0 ? 6 : -3);
        });
      }
    }
  }

  function spawnDashDust(pos: Vec) {
    const base = ground(pos.x, pos.z, 0.06);
    const fx = timeline(0.32, "wind");
    for (let i = 0; i < 6; i++) {
      const puff = fx.mote(smokeTex, 0xffe2ae);
      const dir = polar(i * tau / 6, 0.55 + rand(i) * 0.42, 0.12 + rand(i + 6) * 0.17);
      fx.track((t) => {
        const u = t / 0.32;
        puff.position.copy(base).addScaledVector(dir, 1 - (1 - u) ** 3);
        puff.scale.setScalar(0.28 + 0.54 * u);
        puff.material.rotation = i + u;
        puff.material.opacity = 0.76 * (1 - u * u);
      });
    }
    fx.sample(0);
  }

  function spawnStepDust(
    pos: Vec,
    moveDir?: Vec,
    intensity = 0.75,
    stepKind: "launch" | "stride" | "skid" = "stride",
  ) {
    const clampedIntensity = THREE.MathUtils.clamp(intensity, 0.25, 1.6);
    const base = ground(pos.x, pos.z, 0.05);
    const dir = moveDir ? moveDir.clone().setY(0) : new V(0, 0, 0);
    const hasDir = dir.lengthSq() > 0.0004;
    if (hasDir) dir.normalize();
    const side = hasDir ? new V(-dir.z, 0, dir.x) : new V(1, 0, 0);

    const isHeavyStep = stepKind === "launch" || stepKind === "skid";
    const dur = isHeavyStep ? 0.3 : 0.24;
    const count = isHeavyStep ? 5 : 3;
    const fx = timeline(dur, "wind");

    // Grass wake: stride & launch kick grass backward behind the paw; skid pushes grass forward along momentum.
    const grassSign = stepKind === "skid" ? 1 : -1;
    worldHooks.triggerGrassBlast(
      base,
      (isHeavyStep ? 0.72 : 0.42) * clampedIntensity,
      hasDir
        ? { dirX: dir.x * grassSign, dirZ: dir.z * grassSign, radial: false }
        : { radial: true },
    );

    const earthTints = isHeavyStep
      ? [0xf3e0b8, 0xe4c896, 0xd8b882, 0xedd6a6, 0xcfae78]
      : [0xedd8af, 0xdec294, 0xf4e4c2];
    const sizeScale = 0.78 + 0.32 * clampedIntensity;

    for (let i = 0; i < count; i++) {
      const puff = fx.mote(smokeTex, earthTints[i % earthTints.length]);
      const fan = count > 1 ? (i / (count - 1) - 0.5) * 2 : 0;
      const travel = new V();
      if (hasDir) {
        const alongMag =
          stepKind === "launch"
            ? -(0.46 + rand(i + 3) * 0.42)
            : stepKind === "skid"
              ? 0.34 + rand(i + 3) * 0.34
              : -(0.28 + rand(i + 3) * 0.28);
        const sideMag = fan * (isHeavyStep ? 0.44 : 0.26) + (rand(i + 9) - 0.5) * 0.14;
        travel
          .addScaledVector(dir, alongMag * sizeScale)
          .addScaledVector(side, sideMag * sizeScale);
        travel.y = (isHeavyStep ? 0.18 : 0.12) + rand(i + 15) * (isHeavyStep ? 0.22 : 0.14);
      } else {
        const ang = (i * tau) / count + rand(i) * 0.4;
        const rad = (isHeavyStep ? 0.42 : 0.28) * sizeScale * (0.75 + rand(i + 5) * 0.5);
        travel.set(cos(ang) * rad, (isHeavyStep ? 0.18 : 0.12) + rand(i + 11) * 0.16, sin(ang) * rad);
      }
      const startSc = (isHeavyStep ? 0.21 : 0.16) * sizeScale * (0.85 + rand(i + 2) * 0.3);
      const endSc = (isHeavyStep ? 0.48 : 0.36) * sizeScale * (0.85 + rand(i + 7) * 0.3);
      const baseOp = (isHeavyStep ? 0.72 : 0.58) * Math.min(1, 0.7 + 0.3 * clampedIntensity);
      const startSpin = i * 1.3 + rand(i) * 2;
      fx.track((t) => {
        const u = sat(t / dur);
        const ease = 1 - (1 - u) ** 2.6;
        puff.position.copy(base).addScaledVector(travel, ease);
        puff.scale.setScalar(startSc + (endSc - startSc) * u);
        puff.material.rotation = startSpin + u * (fan >= 0 ? 1.4 : -1.4);
        puff.material.opacity = baseOp * (1 - u * u);
      });
    }

    if (isHeavyStep) {
      // Crisp meadow turf flecks for tactile launch traction & brake skids.
      for (let i = 0; i < 3; i++) {
        const isBlade = i !== 1;
        const speck = isBlade ? fx.solid(vane, 0x9ccf4c, 0) : fx.solid(pebble, 0x94704f);
        const fan = (i - 1) * 0.55;
        const vel = hasDir
          ? dir
              .clone()
              .multiplyScalar((stepKind === "skid" ? 0.55 : -0.62) * (0.8 + rand(i + 4) * 0.4))
              .addScaledVector(side, fan * 0.42)
          : polar(i * 2.1 + 0.4, 0.48 + rand(i) * 0.25);
        fx.track((t) => {
          const u = sat(t / dur);
          speck.position.copy(base).addScaledVector(vel, u);
          speck.position.y += (isBlade ? 0.95 : 0.72) * u * (1 - u);
          speck.rotation.set(i + u * 6, i * 2.4, u * 7);
          speck.scale.setScalar((isBlade ? 0.13 : 0.036) * sizeScale * sat((1 - u) * 3.5));
          speck.material.opacity = 1 - u * u;
        });
      }
    }
    fx.sample(0);
  }

  function spawnDashTrail(fromPos: Vec, toPos: Vec, colorHex = 0x7ef2ff) {
    const delta = toPos.clone().sub(fromPos);
    const horizLen = Math.hypot(delta.x, delta.z);
    if (horizLen < 0.08) return;
    const dir = delta.clone().normalize();
    const side = new V(-dir.z, 0, dir.x);
    if (side.lengthSq() < 0.0001) side.set(1, 0, 0);
    else side.normalize();
    const up = new V(0, 1, 0);

    // Extend slightly behind fromPos so consecutive step ribbons fuse into a razor speed-smear wake.
    const startPt = fromPos.clone().addScaledVector(dir, -Math.min(0.46, horizLen * 0.48));
    const endPt = toPos.clone().addScaledVector(dir, 0.1);
    const dur = 0.16;
    const fx = timeline(dur, "wind");
    const segs = 12;

    const ribbons: Array<[number, number, number, number, number, number]> = [
      // [heightOffset, lateralOffset, halfWidth, color, opacity, renderOrder]
      [0.34, -0.2, 0.048, colorHex, 0.72, 3],
      [0.54, 0.0, 0.036, 0xf0ffff, 0.92, 4],
      [0.72, 0.2, 0.044, colorHex, 0.68, 3],
    ];

    for (let i = 0; i < ribbons.length; i++) {
      const [hOff, latOff, halfW, col, baseOp, order] = ribbons[i];
      // Build two crossed orthogonal strips (vertical & horizontal) so the smear reads cleanly from any camera angle.
      for (const cross of [0, 1]) {
        const axisVec = cross === 0 ? up : side;
        const geo = surface(1, segs, (v, u) => {
          const p = startPt.clone().lerp(endPt, u);
          p.y = terrainHeight(p.x, p.z) + hOff;
          // Aerodynamic slipstream tuck: ribbons tighten slightly toward the leading edge
          p.addScaledVector(side, latOff * (1.08 - 0.28 * u));
          const taper = Math.pow(sin(PI * Math.pow(u, 0.78)), 0.74);
          p.addScaledVector(axisVec, (v - 0.5) * 2 * halfW * taper);
          return p;
        });
        const strip = fx.solid(geo, col);
        strip.material.blending = THREE.AdditiveBlending;
        strip.material.depthWrite = false;
        strip.renderOrder = order;
        fx.track((t) => {
          const u = sat(t / dur);
          strip.visible = u < 1;
          if (!strip.visible) return;
          // Rapid tail-to-head wipe so velocity reads crisply without lingering behind the actor.
          const startSeg = Math.floor(segs * sat(u * 0.84));
          geo.setDrawRange(startSeg * 6, Math.max(0, segs - startSeg) * 6);
          strip.material.opacity = baseOp * (1 - u) ** 1.65;
        });
      }
    }
    fx.sample(0);
  }

  function spawnMotionSmear(
    from: Vec,
    to: Vec,
    colorHex = 0x8ef4ff,
    width = 0.22,
  ) {
    const delta = to.clone().sub(from);
    const len = delta.length();
    if (!Number.isFinite(len) || len < 0.08) return;
    const dir = delta.multiplyScalar(1 / len);
    const safeWidth = THREE.MathUtils.clamp(
      Number.isFinite(width) ? width : 0.22,
      0.04,
      0.65,
    );
    const refAxis = Math.abs(dir.y) > 0.92 ? new V(1, 0, 0) : new V(0, 1, 0);
    const orthoA = new V().crossVectors(dir, refAxis).normalize();
    const orthoB = new V().crossVectors(dir, orthoA).normalize();

    const startPt = from.clone().addScaledVector(dir, -Math.min(0.24, len * 0.25));
    const endPt = to.clone().addScaledVector(dir, Math.min(0.14, len * 0.15));
    const dur = 0.14;
    const segs = 10;
    const fx = timeline(dur, "wind");

    const layers: Array<[number, number, number, number]> = [
      // [halfWidth, color, opacity, renderOrder]
      [safeWidth * 0.5, colorHex, 0.58, 3],
      [safeWidth * 0.18, 0xf6ffff, 0.88, 4],
    ];

    for (const [halfW, col, baseOp, order] of layers) {
      for (const axisVec of [orthoA, orthoB]) {
        const geo = surface(1, segs, (v, u) => {
          const p = startPt.clone().lerp(endPt, u);
          const taper = Math.pow(sin(PI * Math.pow(u, 0.72)), 0.78);
          p.addScaledVector(axisVec, (v - 0.5) * 2 * halfW * taper);
          return p;
        });
        const strip = fx.solid(geo, col);
        strip.material.blending = THREE.AdditiveBlending;
        strip.material.depthWrite = false;
        strip.renderOrder = order;
        fx.track((t) => {
          const u = sat(t / dur);
          strip.visible = u < 1;
          if (!strip.visible) return;
          const startSeg = Math.floor(segs * sat(u * 0.86));
          geo.setDrawRange(startSeg * 6, Math.max(0, segs - startSeg) * 6);
          strip.material.opacity = baseOp * (1 - u) ** 1.65;
        });
      }
    }
    fx.sample(0);
  }

  function spawnMeleeImpact(
    kind: MeleeKind,
    contactPos: Vec,
    attackerPos: Vec,
    opts?: MeleeImpactOptions,
  ) {
    const center = contactPos.clone();
    const normal = center.clone().sub(attackerPos).setY(0).normalize();
    if (!normal.lengthSq()) normal.z = 1;
    const pal = opts?.palette;
    const isNormalPal = !pal || (pal.primary === 0xffd27a && pal.secondary === 0xff8f24);
    const primary = pal?.primary ?? 0xffd27a;
    const secondary = pal?.secondary ?? 0xff8f24;
    const core = pal?.core ?? 0xfffdf0;
    const flankSign = opts?.flankSign ?? 1;
    const axis = new V(0, 0, 1);
    const side = new V(normal.z, 0, -normal.x);
    const base = ground(center.x, center.z, 0.06);
    const contactLightColor =
      kind === "quick_dash" && isNormalPal ? 0x6eeeff : primary;
    spawnContactBounceLight(
      center,
      attackerPos,
      contactLightColor,
      kind,
      opts?.beat,
      kind === "uppercut" ? 0.55 : kind === "horn_ram" ? 0.3 : 0,
    );

    // ---- 1. PECK: Pinpoint piercing 1-2-3 thrust burst escalating cleanly along thrust vector ----
    if (kind === "peck") {
      const beat = opts?.beat ?? 3;
      const isFinisher = beat >= 3;
      const tier = beat === 1 ? 0 : beat === 2 ? 1 : 2;
      center.y += beat === 1 ? 0.12 : beat === 2 ? -0.08 : 0;
      const dur = [0.17, 0.2, 0.26][tier];
      const fx = timeline(dur, "wind");
      worldHooks.onShake?.([0.045, 0.07, 0.13][tier]);

      const thrustDir = normal
        .clone()
        .add(new V(0, beat === 1 ? 0.14 : beat === 2 ? -0.14 : 0.04, 0))
        .normalize();

      // Tight, sharp pinpoint flash (keeps beak-to-body silhouette crystal clear)
      const flash = fx.mote(starTex, core, true);
      flash.material.depthTest = false;
      flash.renderOrder = 6;
      flash.position.copy(center);
      const pokeGlint = fx.mote(sparkTex, core, true);
      pokeGlint.material.depthTest = false;
      pokeGlint.renderOrder = 6;
      pokeGlint.position.copy(center);
      const flashDur = [0.08, 0.095, 0.12][tier];
      const flashScale = [0.34, 0.44, 0.58][tier];
      const glintLen = [0.9, 1.18, 1.52][tier];
      fx.track((t) => {
        const u = sat(t / flashDur);
        const vis = u < 1;
        flash.visible = vis;
        pokeGlint.visible = vis;
        if (!vis) return;
        flash.scale.setScalar(flashScale * (1 - u * u));
        flash.material.rotation = beat * 0.7 + u * 0.5;
        flash.material.opacity = (1 - u) ** 1.85;
        pokeGlint.scale.set(
          glintLen * (0.7 + 0.36 * u),
          (isFinisher ? 0.14 : 0.1) * (1 - u * 0.55),
          1,
        );
        pokeGlint.material.rotation = beat === 1 ? -0.18 : beat === 2 ? 0.18 : 0;
        pokeGlint.material.opacity = (1 - u * u) * 0.94;
      });

      // High-contrast piercing ripple ring oriented perpendicular to the thrust vector
      const rippleRimGeo = surface(36, 1, (u, v) => {
        const r = 0.8 + 0.2 * v;
        return new V(cos(u * tau) * r, sin(u * tau) * r, 0);
      });
      const rippleRim = fx.solid(rippleRimGeo, secondary);
      rippleRim.position.copy(center);
      rippleRim.quaternion.setFromUnitVectors(axis, thrustDir);
      rippleRim.material.depthTest = false;
      rippleRim.renderOrder = 4;
      const rippleInnerGeo = surface(36, 1, (u, v) => {
        const r = 0.86 + 0.1 * v;
        return new V(cos(u * tau) * r, sin(u * tau) * r, 0);
      });
      const rippleInner = fx.solid(rippleInnerGeo, core);
      rippleInner.position.copy(center);
      rippleInner.quaternion.copy(rippleRim.quaternion);
      rippleInner.material.depthTest = false;
      rippleInner.renderOrder = 5;
      const rippleDur = [0.14, 0.165, 0.21][tier];
      const rStart = [0.1, 0.13, 0.16][tier];
      const rEnd = [0.46, 0.62, 0.86][tier];
      fx.track((t) => {
        const u = sat(t / rippleDur);
        const vis = u < 1;
        rippleRim.visible = vis;
        rippleInner.visible = vis;
        if (!vis) return;
        const sc = rStart + (rEnd - rStart) * (1 - (1 - u) ** 3);
        const drift = 0.04 + (isFinisher ? 0.24 : 0.14) * u;
        rippleRim.position.copy(center).addScaledVector(thrustDir, drift);
        rippleInner.position.copy(rippleRim.position);
        rippleRim.scale.setScalar(sc);
        rippleRim.material.opacity = (isFinisher ? 0.92 : 0.86) * (1 - u) ** 1.6;
        rippleInner.scale.setScalar(sc);
        rippleInner.material.opacity = (isFinisher ? 0.96 : 0.9) * (1 - u) ** 1.8;
      });

      // Razor-sharp elongated piercing needle glint shooting cleanly along thrust vector
      const needleLen = [0.96, 1.28, 1.74][tier];
      const needleRad = [0.046, 0.058, 0.078][tier];
      const needleGeo = surface(8, 12, (u, v) => {
        const a = u * tau;
        const r = sin(Math.pow(v, 0.5) * PI) * (1 - v * 0.52) * needleRad;
        return new V(cos(a) * r, sin(a) * r, (v - 0.3) * needleLen);
      });
      const needleRim = fx.solid(needleGeo, secondary);
      needleRim.material.depthTest = false;
      needleRim.renderOrder = 4;
      needleRim.quaternion.setFromUnitVectors(axis, thrustDir);
      const needleMid = fx.solid(needleGeo, primary);
      needleMid.material.depthTest = false;
      needleMid.renderOrder = 5;
      needleMid.quaternion.copy(needleRim.quaternion);
      const needleCore = fx.solid(needleGeo, core);
      needleCore.material.depthTest = false;
      needleCore.renderOrder = 6;
      needleCore.quaternion.copy(needleRim.quaternion);
      const needleDur = [0.13, 0.155, 0.195][tier];
      fx.track((t) => {
        const u = sat(t / needleDur);
        const vis = u < 1;
        needleRim.visible = vis;
        needleMid.visible = vis;
        needleCore.visible = vis;
        if (!vis) return;
        const thrust = 0.05 + [0.32, 0.45, 0.66][tier] * (1 - (1 - u) ** 2.4);
        needleRim.position.copy(center).addScaledVector(thrustDir, thrust);
        needleMid.position.copy(needleRim.position);
        needleCore.position.copy(needleRim.position);
        const w = 1 - u * 0.56;
        const l = 0.9 + 0.38 * sin(u * PI);
        needleRim.scale.set(w * 1.42, w * 1.42, l * 1.04);
        needleMid.scale.set(w, w, l);
        needleCore.scale.set(w * 0.48, w * 0.48, l * 0.94);
        needleRim.material.opacity = 0.88 * (1 - u * u);
        needleMid.material.opacity = 0.95 * (1 - u * u);
        needleCore.material.opacity = 1.0 * (1 - u * u);
      });

      // Crisp forward-coned needle sparks escalating 5 -> 7 -> 10 across the 1-2-3 combo
      const sparkCount = [5, 7, 10][tier];
      for (let i = 0; i < sparkCount; i++) {
        const ang = ((i + rand(i + beat * 7) * 0.35) * tau) / sparkCount;
        const dir = thrustDir
          .clone()
          .multiplyScalar(0.62)
          .addScaledVector(side, cos(ang) * 0.62)
          .add(new V(0, sin(ang) * 0.52, 0))
          .normalize();
        const sp = fx.mote(sparkTex, i % 2 === 0 ? core : primary, true);
        sp.material.depthTest = false;
        sp.renderOrder = 5;
        const rad = [0.42, 0.58, 0.82][tier] + rand(i + 4) * 0.32;
        fx.track((t) => {
          const u = sat((t + 0.012) / dur);
          sp.visible = u < 1;
          if (!sp.visible) return;
          sp.position.copy(center).addScaledVector(dir, rad * (1 - (1 - u) ** 2.6));
          sp.scale.set(([0.24, 0.3, 0.4][tier]) * (1 - u * 0.42), 0.1 * (1 - u * 0.6), 1);
          sp.material.rotation = ang;
          sp.material.opacity = (1 - u * u) * 0.94;
        });
      }

      if (isFinisher) {
        spawnStepDust(base, thrustDir, 0.62, "skid");
        worldHooks.triggerGrassBlast(base, 0.68, {
          radial: false,
          dirX: normal.x,
          dirZ: normal.z,
        });
      }
      fx.sample(0);
      return;
    }

    if (kind === "bite") {
      // Four short glints pinch inward. Leave the actual tug unobscured.
      const fx = timeline(0.107, "wind");
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
          const glint = fx.solid(pebble, y > 0 ? core : primary);
          const offset = new V(x * 0.38, y, 0);
          if (view) {
            offset.applyQuaternion(view.quaternion);
            glint.quaternion.copy(view.quaternion);
          }
          glint.rotateZ(-x * y * 0.36);
          glint.material.depthTest = false;
          glint.renderOrder = 5;
          fx.track((t) => {
            const u = sat(t / 0.107);
            glint.position.copy(center).addScaledVector(offset, 0.064 + 0.22 * (1 - u) ** 3);
            glint.scale.set(0.032, 0.118, 0.019).multiplyScalar(1 - u * u);
          });
        }
      }
      fx.sample(0);
      return;
    }

    // ---- 3. TAIL WHIP: Crisp High-Contrast Tangential Whip Crescent + Centrifugal Spray ----
    if (kind === "tail_whip") {
      const dur = 0.28;
      const fx = timeline(dur, "wind");
      worldHooks.onShake?.(0.14);

      const sweepCenter = center.clone().addScaledVector(normal, -0.72);
      const yawToTarget = Math.atan2(normal.x, normal.z);
      // Sleek high-contrast secondary rim + bright primary & core sweep (never buries defender silhouette)
      const whipLayers: Array<[number, number, number, number, number]> = [
        // [bandWidth, radialOffset, color, opacity, renderOrder]
        [0.36, 0.0, secondary, 0.86, 3],
        [0.2, 0.04, primary, 0.94, 4],
        [0.085, 0.075, core, 1.0, 5],
      ];
      const segs = 34;
      const whipDur = 0.23;

      for (const [bandW, rOff, col, op, order] of whipLayers) {
        const arcGeo = surface(1, segs, (v, u) => {
          // 150-degree (~2.62 rad) crisp sweeping tangential crescent arc (~1.38m radius)
          const a = (u - 0.5) * 2.62 * flankSign;
          const r = 1.38 + rOff + (v - 0.5) * bandW * Math.pow(sin(PI * u), 0.78);
          const localX = sin(a) * r;
          const localZ = cos(a) * r;
          const tiltY = (v - 0.5) * bandW * 0.3 + sin(PI * u) * 0.16;
          return new V(localX, tiltY, localZ);
        });
        const ribbon = fx.solid(arcGeo, col);
        ribbon.position.copy(sweepCenter);
        ribbon.rotation.set(0.32, yawToTarget, 0, "YXZ");
        ribbon.material.depthTest = false;
        ribbon.renderOrder = order;
        fx.track((t) => {
          // Pre-advanced so leading tangential whip crescent reads clearly on hitstop frame 0.
          const age = t + 0.032;
          ribbon.visible = age >= 0 && age < whipDur;
          if (!ribbon.visible) return;
          const start = Math.floor(segs * sat((age - 0.09) / (whipDur - 0.09)));
          const end = 7 + Math.ceil((segs - 7) * sat(age / 0.058));
          arcGeo.setDrawRange(start * 6, Math.max(0, end - start) * 6);
          const expand = 0.94 + 0.11 * sat(age / whipDur);
          ribbon.scale.set(expand, 1, expand);
          ribbon.material.opacity = op * sat((whipDur - age) / 0.1);
        });
      }

      // Tight tangential contact flash (preserves defender torso & twist silhouette)
      const flash = fx.mote(starTex, core, true);
      flash.material.depthTest = false;
      flash.renderOrder = 6;
      flash.position.copy(center);
      fx.track((t) => {
        const u = sat(t / 0.11);
        flash.visible = u < 1;
        flash.scale.setScalar(0.62 * (1 - u * u));
        flash.material.rotation = flankSign * (0.4 + u * 1.1);
        flash.material.opacity = (1 - u) ** 1.9;
      });

      // 10 crisp sideways centrifugal sparks spraying strongly along tangential whip vector
      const sweepDir = side
        .clone()
        .multiplyScalar(flankSign)
        .addScaledVector(normal, 0.22)
        .normalize();
      for (let i = 0; i < 10; i++) {
        const dir = sweepDir
          .clone()
          .addScaledVector(normal, (rand(i + 3) - 0.45) * 0.42)
          .add(new V(0, (rand(i + 11) - 0.38) * 0.48, 0))
          .normalize();
        const sp = fx.mote(sparkTex, i % 2 === 0 ? core : primary, true);
        sp.material.depthTest = false;
        sp.renderOrder = 5;
        const dist = 0.8 + rand(i + 6) * 0.78;
        fx.track((t) => {
          const u = sat((t + 0.014) / 0.22);
          sp.visible = u < 1;
          if (!sp.visible) return;
          sp.position.copy(center).addScaledVector(dir, dist * (1 - (1 - u) ** 2.6));
          sp.scale.set((0.32 + rand(i) * 0.2) * (1 - u * 0.48), 0.11 * (1 - u * 0.6), 1);
          sp.material.rotation = (rand(i + 2) - 0.5) * 0.65;
          sp.material.opacity = (1 - u * u) * 0.94;
        });
      }

      spawnStepDust(base, sweepDir, 0.88, "skid");
      worldHooks.triggerGrassBlast(base, 0.88, {
        radial: false,
        dirX: sweepDir.x,
        dirZ: sweepDir.z,
      });
      fx.sample(0);
      return;
    }

    // ---- 4. BODY SLAM: Ground-Hugging Dual Seismic Crater Rings (Unobstructed Upper Silhouette!) ----
    if (kind === "body_slam") {
      const dur = 0.36;
      const fx = timeline(dur, "wind");
      worldHooks.onShake?.(0.22);
      worldHooks.triggerGrassBlast(base, 1.45, { radial: true });

      // Two ground-hugging concentric XZ seismic crater shockwave rings (depthTest = true keeps actors crisp in front!)
      const ringGeo1 = surface(52, 1, (u, v) => {
        const r = 0.78 + 0.22 * v;
        return new V(cos(u * tau) * r, 0, sin(u * tau) * r);
      });
      const ringGeo2 = surface(48, 1, (u, v) => {
        const r = 0.82 + 0.18 * v;
        return new V(cos(u * tau) * r, 0.02, sin(u * tau) * r);
      });
      const ring1Rim = fx.solid(ringGeo1, secondary);
      ring1Rim.position.copy(base);
      ring1Rim.renderOrder = 2;
      const ring1 = fx.solid(ringGeo1, core);
      ring1.position.copy(base).add(new V(0, 0.012, 0));
      ring1.renderOrder = 3;

      const ring2Rim = fx.solid(ringGeo2, secondary);
      ring2Rim.position.copy(base);
      ring2Rim.renderOrder = 2;
      const ring2 = fx.solid(ringGeo2, primary);
      ring2.position.copy(base).add(new V(0, 0.016, 0));
      ring2.renderOrder = 4;

      fx.track((t) => {
        const u1 = sat(t / 0.31);
        const vis1 = u1 < 1;
        ring1.visible = vis1;
        ring1Rim.visible = vis1;
        if (vis1) {
          const sc1 = 0.28 + (2.25 - 0.28) * (1 - (1 - u1) ** 3);
          ring1.scale.set(sc1, 1, sc1);
          ring1.material.opacity = 0.92 * (1 - u1 * u1);
          ring1Rim.scale.set(sc1 * 1.06, 1, sc1 * 1.06);
          ring1Rim.material.opacity = 0.76 * (1 - u1) ** 1.7;
        }
        const u2 = sat((t - 0.045) / 0.28);
        const vis2 = t >= 0.045 && u2 < 1;
        ring2.visible = vis2;
        ring2Rim.visible = vis2;
        if (vis2) {
          const sc2 = 0.2 + (1.65 - 0.2) * (1 - (1 - u2) ** 2.8);
          ring2.scale.set(sc2, 1, sc2);
          ring2.material.opacity = 0.88 * (1 - u2 * u2);
          ring2Rim.scale.set(sc2 * 1.05, 1, sc2 * 1.05);
          ring2Rim.material.opacity = 0.68 * (1 - u2) ** 1.9;
        }
      });

      // Compact ground-hugging crater flash (depthTest = true, strictly below knee height so upper body silhouettes stay 100% clear)
      const groundFlash = fx.mote(starTex, core, true);
      groundFlash.renderOrder = 4;
      groundFlash.position.copy(base).add(new V(0, 0.14, 0));
      fx.track((t) => {
        const u = sat(t / 0.13);
        groundFlash.visible = u < 1;
        if (!groundFlash.visible) return;
        groundFlash.scale.setScalar(0.84 * (1 - u * u));
        groundFlash.material.rotation = 0.2 + u * 0.7;
        groundFlash.material.opacity = 0.88 * (1 - u) ** 1.9;
      });

      // Directional low-hugging dust wave radiating from under the slam footprint
      for (let i = 0; i < 6; i++) {
        const ang = (i * tau) / 6 + 0.25;
        const radialDir = polar(ang, 0.95 + rand(i + 2) * 0.35, 0.12 + rand(i + 6) * 0.1);
        radialDir.addScaledVector(normal, 0.35);
        const puff = fx.mote(smokeTex, i % 2 === 0 ? 0xf2dfb8 : 0xdec18f);
        fx.track((t) => {
          const u = sat(t / 0.34);
          puff.visible = u < 1;
          if (!puff.visible) return;
          puff.position.copy(base).addScaledVector(radialDir, 0.28 + 0.95 * (1 - (1 - u) ** 2.6));
          puff.scale.setScalar(0.24 + 0.46 * u);
          puff.material.rotation = i * 1.2 + u * 1.6;
          puff.material.opacity = 0.72 * (1 - u * u);
        });
      }

      // 10 crisp turf blades & pebbles erupting around crater perimeter (framing silhouettes, never burying faces)
      for (let i = 0; i < 10; i++) {
        const isGrass = i % 3 === 0;
        const chunk = isGrass
          ? fx.solid(vane, 0x9ccf4c, 0)
          : fx.solid(pebble, i % 2 === 0 ? 0x8b6b4d : 0x674e3b);
        const ang = (i * tau) / 10 + rand(i + 2) * 0.3;
        const startRad = 0.38 + rand(i + 1) * 0.16;
        const endRad = 1.05 + rand(i + 5) * 0.85;
        const unitDir = polar(ang, 1);
        const apex = 1.35 + rand(i + 9) * 0.75;
        const chunkSc = isGrass ? 0.19 : 0.056 + rand(i + 13) * 0.032;
        fx.track((t) => {
          const u = sat(t / 0.35);
          chunk.visible = u < 1;
          if (!chunk.visible) return;
          chunk.position
            .copy(base)
            .addScaledVector(unitDir, startRad + (endRad - startRad) * u);
          chunk.position.y += 4 * apex * u * (1 - u);
          chunk.rotation.set(i + u * 8, i * 3.1, u * 10);
          chunk.scale.setScalar(chunkSc * sat((1 - u) * 4));
        });
      }

      // 8 ground-rim kinetic sparks flying outward from the crater edge
      for (let i = 0; i < 8; i++) {
        const ang = (i * tau) / 8 + rand(i) * 0.25;
        const sp = fx.mote(sparkTex, i % 2 === 0 ? core : primary, true);
        sp.renderOrder = 5;
        const startPos = polar(ang, 0.32, 0.14);
        const out = polar(ang, 1.05 + rand(i + 4) * 0.55, 0.42 + rand(i + 8) * 0.45);
        fx.track((t) => {
          const u = sat((t + 0.012) / 0.28);
          sp.visible = u < 1;
          if (!sp.visible) return;
          sp.position
            .copy(base)
            .add(startPos)
            .addScaledVector(out, 1 - (1 - u) ** 2.6);
          sp.scale.set((0.3 + rand(i) * 0.18) * (1 - u * 0.45), 0.1 * (1 - u * 0.6), 1);
          sp.material.rotation = ang;
          sp.material.opacity = (1 - u * u) * 0.9;
        });
      }
      fx.sample(0);
      return;
    }

    // ---- 5. HORN RAM: Slim High-Contrast Upward Kinetic Gore Crescent + Upward Sparks + Forward Turf Kick ----
    if (kind === "horn_ram") {
      const dur = 0.32;
      const fx = timeline(dur, "wind");
      worldHooks.onShake?.(0.18);

      let screenDir = 1;
      if (view) {
        const camRight = new V(1, 0, 0).applyQuaternion(view.quaternion);
        screenDir = normal.dot(camRight) >= 0 ? 1 : -1;
      }

      const goreLayers: Array<[number, number, number, number]> = [
        [0.22, secondary, 0.84, 3],
        [0.13, primary, 0.94, 4],
        [0.055, core, 1.0, 5],
      ];
      const goreDur = 0.23;
      const segs = 30;
      for (const [bandW, col, op, order] of goreLayers) {
        const arcGeo = surface(1, segs, (v, u) => {
          // Sweeps from low-front (-1.12 rad) curving steeply upward (+1.28 rad) along horn-gore arc
          const a = -1.12 + u * 2.4;
          const r = 1.0 + (v - 0.5) * bandW * Math.pow(sin(PI * u), 0.76);
          const x = screenDir * (cos(a) * r - 0.38);
          const y = sin(a) * r + 0.22;
          return new V(x, y, 0);
        });
        const crescent = fx.solid(arcGeo, col);
        crescent.position.copy(center);
        crescent.material.depthTest = false;
        crescent.renderOrder = order;
        fx.track((t) => {
          const age = t + 0.024;
          crescent.visible = age >= 0 && age < goreDur;
          if (!crescent.visible) return;
          const start = Math.floor(segs * sat((age - 0.085) / (goreDur - 0.085)));
          const end = 5 + Math.ceil((segs - 5) * sat(age / 0.052));
          arcGeo.setDrawRange(start * 6, Math.max(0, end - start) * 6);
          if (view) crescent.quaternion.copy(view.quaternion);
          else crescent.quaternion.identity();
          crescent.material.opacity = op * sat((goreDur - age) / 0.095);
        });
      }

      // Ground traction shockwave ring + tight horn-contact flash
      const groundRingGeo = surface(44, 1, (u, v) => {
        const r = 0.8 + 0.2 * v;
        return new V(cos(u * tau) * r, 0, sin(u * tau) * r);
      });
      const groundRing = fx.solid(groundRingGeo, primary);
      groundRing.position.copy(base);
      groundRing.renderOrder = 2;
      const flash = fx.mote(starTex, core, true);
      flash.material.depthTest = false;
      flash.renderOrder = 6;
      flash.position.copy(center);
      fx.track((t) => {
        const ur = sat(t / 0.24);
        groundRing.visible = ur < 1;
        if (groundRing.visible) {
          const sc = 0.24 + (1.52 - 0.24) * (1 - (1 - ur) ** 3);
          groundRing.scale.set(sc, 1, sc);
          groundRing.material.opacity = 0.86 * (1 - ur * ur);
        }
        const uf = sat(t / 0.12);
        flash.visible = uf < 1;
        flash.scale.setScalar(0.66 * (1 - uf * uf));
        flash.material.rotation = screenDir * (0.3 + uf * 0.9);
        flash.material.opacity = (1 - uf) ** 1.9;
      });

      // 10 crisp upward-fountaining impact sparks (strong +Y & +normal velocity)
      for (let i = 0; i < 10; i++) {
        const spreadSide = (rand(i + 4) - 0.5) * 0.95;
        const dir = normal
          .clone()
          .multiplyScalar(0.58 + rand(i + 9) * 0.35)
          .addScaledVector(side, spreadSide)
          .add(new V(0, 0.85 + rand(i + 15) * 0.72, 0))
          .normalize();
        const sp = fx.mote(sparkTex, i % 2 === 0 ? core : primary, true);
        sp.material.depthTest = false;
        sp.renderOrder = 5;
        const dist = 0.98 + rand(i + 2) * 0.82;
        fx.track((t) => {
          const u = sat((t + 0.015) / 0.27);
          sp.visible = u < 1;
          if (!sp.visible) return;
          sp.position.copy(center).addScaledVector(dir, dist * (1 - (1 - u) ** 2.4));
          sp.scale.set((0.32 + rand(i) * 0.2) * (1 - u * 0.45), 0.11 * (1 - u * 0.6), 1);
          sp.material.rotation = PI * 0.5 + (rand(i + 7) - 0.5) * 0.5;
          sp.material.opacity = (1 - u * u) * 0.95;
        });
      }

      // Forward turf kick launching along attack normal
      for (let i = 0; i < 7; i++) {
        const isGrass = i % 2 === 0;
        const chip = isGrass ? fx.solid(vane, 0x9fd04e, 0) : fx.solid(pebble, 0x8f6b4b);
        const dir = normal
          .clone()
          .multiplyScalar(0.62 + rand(i) * 0.68)
          .addScaledVector(side, (rand(i + 6) - 0.5) * 0.82);
        fx.track((t) => {
          const u = sat(t / 0.31);
          chip.visible = u < 1;
          if (!chip.visible) return;
          chip.position.copy(base).addScaledVector(dir, u);
          chip.position.y += (isGrass ? 1.85 : 1.45) * u * (1 - u);
          chip.rotation.set(i + u * 7, i * 3, u * 9);
          chip.scale.setScalar((isGrass ? 0.18 : 0.05) * sat((1 - u) * 4));
        });
      }

      spawnStepDust(base, normal, 0.78, "skid");
      worldHooks.triggerGrassBlast(base, 1.0, {
        radial: false,
        dirX: normal.x,
        dirZ: normal.z,
      });
      fx.sample(0);
      return;
    }

    // ---- 6. POUNCE: Downward Pin Compression Burst + Compact Ground Ring + 4 Outward Dust Puffs ----
    if (kind === "pounce") {
      const dur = 0.3;
      const fx = timeline(dur, "wind");
      worldHooks.onShake?.(0.16);
      worldHooks.triggerGrassBlast(base, 0.96, { radial: true });

      // Tight downward pin flash (keeps predator pin & defender squash clearly readable)
      const flash = fx.mote(starTex, core, true);
      flash.material.depthTest = false;
      flash.renderOrder = 6;
      flash.position.copy(center);
      fx.track((t) => {
        const u = sat(t / 0.11);
        flash.visible = u < 1;
        flash.scale.setScalar(0.58 * (1 - u * u));
        flash.material.rotation = 0.4 + u * 0.7;
        flash.material.opacity = (1 - u) ** 1.9;
      });

      // 4 crisp downward-driving compression streaks pinning into the ground
      const pinConeGeo = surface(6, 8, (u, v) => {
        const a = u * tau;
        const r = sin(Math.pow(v, 0.55) * PI) * (1 - v * 0.42) * 0.068;
        return new V(cos(a) * r, sin(a) * r, (v - 0.5) * 0.88);
      });
      for (let i = 0; i < 4; i++) {
        const ang = (i * tau) / 4 + 0.45;
        const outDir = new V(cos(ang) * 0.64, -0.77, sin(ang) * 0.64).normalize();
        const streak = fx.solid(pinConeGeo, i % 2 === 0 ? core : primary);
        streak.material.depthTest = false;
        streak.material.blending = THREE.AdditiveBlending;
        streak.renderOrder = 5;
        streak.quaternion.setFromUnitVectors(axis, outDir);
        fx.track((t) => {
          const u = sat(t / 0.18);
          streak.visible = u < 1;
          if (!streak.visible) return;
          streak.position
            .copy(center)
            .add(new V(0, 0.36, 0))
            .addScaledVector(outDir, 0.12 + 0.54 * (1 - (1 - u) ** 2.4));
          streak.scale.set(0.8 * (1 - u * 0.5), 0.8 * (1 - u * 0.5), 0.56 * (0.72 + 0.4 * sin(u * PI)));
          streak.material.opacity = 0.92 * (1 - u * u);
        });
      }

      // Compact high-contrast ground shockwave ring (depthTest = true keeps actors standing crisply over it)
      const groundRingGeo = surface(44, 1, (u, v) => {
        const r = 0.8 + 0.2 * v;
        return new V(cos(u * tau) * r, 0, sin(u * tau) * r);
      });
      const groundRingRim = fx.solid(groundRingGeo, secondary);
      groundRingRim.position.copy(base);
      groundRingRim.renderOrder = 2;
      const groundRing = fx.solid(groundRingGeo, primary);
      groundRing.position.copy(base).add(new V(0, 0.012, 0));
      groundRing.renderOrder = 3;
      const groundRim = fx.solid(groundRingGeo, core);
      groundRim.position.copy(base).add(new V(0, 0.02, 0));
      groundRim.material.blending = THREE.AdditiveBlending;
      groundRim.renderOrder = 4;
      fx.track((t) => {
        const u = sat(t / 0.22);
        const vis = u < 1;
        groundRingRim.visible = vis;
        groundRing.visible = vis;
        groundRim.visible = vis;
        if (!vis) return;
        const sc = 0.2 + (1.48 - 0.2) * (1 - (1 - u) ** 3);
        groundRingRim.scale.set(sc * 1.05, 1, sc * 1.05);
        groundRingRim.material.opacity = 0.74 * (1 - u * u);
        groundRing.scale.set(sc, 1, sc);
        groundRing.material.opacity = 0.9 * (1 - u * u);
        groundRim.scale.set(sc * 0.94, 1, sc * 0.94);
        groundRim.material.opacity = 0.72 * (1 - u) ** 1.8;
      });

      // 4 outward ground-hugging dust puffs bursting from beneath the pinned defender
      for (let i = 0; i < 4; i++) {
        const ang = (i * tau) / 4 + 0.35;
        const plumeDir = polar(ang, 0.96 + rand(i + 2) * 0.3, 0.16 + rand(i + 6) * 0.1);
        const puff = fx.mote(smokeTex, i % 2 === 0 ? 0xf2dfb8 : 0xe3c794);
        fx.track((t) => {
          const u = sat(t / 0.28);
          puff.visible = u < 1;
          if (!puff.visible) return;
          puff.position.copy(base).addScaledVector(plumeDir, 1 - (1 - u) ** 2.6);
          puff.scale.setScalar(0.24 + 0.48 * u);
          puff.material.rotation = i * 1.4 + u * 1.8;
          puff.material.opacity = 0.74 * (1 - u * u);
        });
      }

      // 6 crisp rebound kinetic sparks
      for (let i = 0; i < 6; i++) {
        const ang = ((i + rand(i) * 0.3) * tau) / 6;
        const dir = polar(ang, 0.75, 0.42 + rand(i + 7) * 0.35).normalize();
        const sp = fx.mote(sparkTex, i % 2 === 0 ? core : primary, true);
        sp.material.depthTest = false;
        sp.renderOrder = 5;
        const rad = 0.62 + rand(i + 5) * 0.42;
        fx.track((t) => {
          const u = sat((t + 0.012) / 0.22);
          sp.visible = u < 1;
          if (!sp.visible) return;
          sp.position.copy(center).addScaledVector(dir, rad * (1 - (1 - u) ** 3));
          sp.scale.set((0.26 + rand(i) * 0.18) * (1 - u * 0.45), 0.1 * (1 - u * 0.6), 1);
          sp.material.rotation = ang;
          sp.material.opacity = (1 - u * u) * 0.92;
        });
      }
      fx.sample(0);
      return;
    }

    // ---- 7. UPPERCUT: Rising Spiral Air-Cone + 2 Climbing Halo Rings + Skyward Chin-Lift Sparks ----
    if (kind === "uppercut") {
      const dur = 0.32;
      const fx = timeline(dur, "wind");
      worldHooks.onShake?.(0.18);
      worldHooks.triggerGrassBlast(base, 0.85, { radial: true });

      const origin = new V(center.x, base.y, center.z).addScaledVector(normal, -0.12);
      const liftDir = new V(0, 1, 0).addScaledVector(normal, 0.24).normalize();
      const liftQuat = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), liftDir);

      // Sleek translucent rising spiral air-cone (depthTest = true keeps actor silhouettes clean!)
      const spiralConeGeo = surface(16, 12, (u, v) => {
        const a = u * tau + v * 2.6;
        const r = (0.08 + 0.32 * v) * sin(Math.pow(v, 0.55) * PI);
        return new V(cos(a) * r, v * 1.12 - 0.32, sin(a) * r);
      });
      const outerCone = fx.solid(spiralConeGeo, primary);
      outerCone.material.blending = THREE.AdditiveBlending;
      outerCone.renderOrder = 4;
      const innerCone = fx.solid(spiralConeGeo, core);
      innerCone.material.blending = THREE.AdditiveBlending;
      innerCone.renderOrder = 5;

      // 2 crisp climbing halo rings ascending along the exact upward chin-lift trajectory
      const haloGeo = surface(40, 1, (u, v) => {
        const r = 0.8 + 0.2 * v;
        return new V(cos(u * tau) * r, 0, sin(u * tau) * r);
      });
      const halo1Rim = fx.solid(haloGeo, secondary);
      halo1Rim.renderOrder = 4;
      const halo1 = fx.solid(haloGeo, core);
      halo1.renderOrder = 5;
      const halo2 = fx.solid(haloGeo, primary);
      halo2.material.blending = THREE.AdditiveBlending;
      halo2.renderOrder = 5;

      // Tight chin-contact launch flash
      const launchFlash = fx.mote(starTex, core, true);
      launchFlash.material.depthTest = false;
      launchFlash.renderOrder = 6;
      launchFlash.position.copy(origin).addScaledVector(liftDir, 0.42);

      const spinQuat = new THREE.Quaternion();
      const yAxis = new V(0, 1, 0);
      fx.track((t) => {
        const u = sat(t / 0.25);
        const vis = u < 1;
        outerCone.visible = vis;
        innerCone.visible = vis;
        halo1.visible = vis;
        halo1Rim.visible = vis;
        if (vis) {
          const rise = 0.12 + (1.48 - 0.12) * (1 - (1 - u) ** 2.3);
          outerCone.position.copy(origin).addScaledVector(liftDir, rise * 0.72);
          spinQuat.setFromAxisAngle(yAxis, t * 14);
          outerCone.quaternion.copy(liftQuat).multiply(spinQuat);
          const cw = 0.78 + 0.36 * u;
          outerCone.scale.set(cw, 0.68 + 0.62 * u, cw);
          outerCone.material.opacity = 0.48 * (1 - u * u);

          innerCone.position.copy(outerCone.position);
          spinQuat.setFromAxisAngle(yAxis, -t * 16);
          innerCone.quaternion.copy(liftQuat).multiply(spinQuat);
          innerCone.scale.set(cw * 0.52, 0.66 + 0.58 * u, cw * 0.52);
          innerCone.material.opacity = 0.68 * (1 - u * u);

          halo1.position.copy(origin).addScaledVector(liftDir, rise);
          halo1.quaternion.copy(liftQuat);
          const hSc1 = 0.24 + 0.58 * (1 - (1 - u) ** 2.6);
          halo1.scale.set(hSc1, 1, hSc1);
          halo1.material.opacity = 0.9 * (1 - u * u);

          halo1Rim.position.copy(halo1.position);
          halo1Rim.quaternion.copy(liftQuat);
          halo1Rim.scale.set(hSc1 * 1.07, 1, hSc1 * 1.07);
          halo1Rim.material.opacity = 0.68 * (1 - u * u);
        }

        const u2 = sat((t - 0.04) / 0.23);
        halo2.visible = t >= 0.04 && u2 < 1;
        if (halo2.visible) {
          const rise2 = 0.12 + (1.28 - 0.12) * (1 - (1 - u2) ** 2.2);
          halo2.position.copy(origin).addScaledVector(liftDir, rise2);
          halo2.quaternion.copy(liftQuat);
          const hSc2 = 0.2 + 0.52 * (1 - (1 - u2) ** 2.6);
          halo2.scale.set(hSc2, 1, hSc2);
          halo2.material.opacity = 0.8 * (1 - u2 * u2);
        }

        const uf = sat(t / 0.11);
        launchFlash.visible = uf < 1;
        launchFlash.scale.setScalar(0.62 * (1 - uf * uf));
        launchFlash.material.rotation = 0.25 + uf * 1.1;
        launchFlash.material.opacity = (1 - uf) ** 1.9;
      });

      // 10 skyward sparks aligned tightly along the upward chin-lift trajectory
      for (let i = 0; i < 10; i++) {
        const ang = (i * tau) / 10 + rand(i + 3) * 0.35;
        const rad = 0.22 + rand(i + 7) * 0.38;
        const sp = fx.mote(sparkTex, i % 2 === 0 ? core : primary, true);
        sp.material.depthTest = false;
        sp.renderOrder = 6;
        const out = liftDir
          .clone()
          .multiplyScalar(1.38 + rand(i + 11) * 0.85)
          .add(polar(ang, rad, 0));
        fx.track((t) => {
          const u = sat((t + 0.014) / 0.29);
          sp.visible = u < 1;
          if (!sp.visible) return;
          sp.position.copy(origin).add(new V(0, 0.22, 0)).addScaledVector(out, 1 - (1 - u) ** 2.2);
          sp.scale.set((0.3 + rand(i) * 0.18) * (1 - u * 0.42), 0.11 * (1 - u * 0.6), 1);
          sp.material.rotation = PI * 0.5 + (rand(i + 5) - 0.5) * 0.28;
          sp.material.opacity = (1 - u * u) * 0.95;
        });
      }
      fx.sample(0);
      return;
    }

    // Tackle: keep the silhouettes visible through contact. Reuse shared geometry.
    if (kind === "tackle") {
      const fx = timeline(0.093, "wind");
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.4;
        const dir = new V(cos(angle), sin(angle), 0);
        const chip = fx.solid(pebble, i % 3 ? (isNormalPal ? 0xffec9e : primary) : core);
        if (view) {
          dir.applyQuaternion(view.quaternion);
          chip.quaternion.copy(view.quaternion);
        }
        chip.rotateZ(angle);
        chip.material.depthTest = false;
        chip.renderOrder = 5;
        fx.track((t) => {
          const u = sat(t / 0.093);
          const d = 0.1 + (0.21 + 0.088 * (i % 3)) * (1 - (1 - u) ** 2);
          chip.position.copy(center).addScaledVector(dir, d);
          chip.scale.set(0.085, 0.017, 0.013).multiplyScalar(1 - u);
        });
      }
      fx.sample(0);
      return;
    }

    // Scratch and Quick Dash
    const scratch = kind === "scratch";
    const dash = kind === "quick_dash";
    const isBeat1 = scratch && opts?.beat === 1;
    const fx = timeline(dash ? 0.24 : isBeat1 ? 0.12 : 0.16, "wind");
    worldHooks.onShake?.(scratch ? (isBeat1 ? 0.035 : 0.065) : 0.13);

    if (scratch) {
      // Short tapered claw trails follow the paws. Leave the face and planted foot visible.
      const slashScale = isBeat1 ? 0.36 : 0.47;
      const slashDur = isBeat1 ? 0.105 : 0.145;
      const slashAngle = isBeat1 ? -0.78 : 0.94;
      const layers: Array<[number, number, number, number]> = [
        [0.135, isNormalPal ? 0xffac39 : primary, 0.65, 3],
        [0.065, isNormalPal ? 0xfffdeb : core, 1, 5],
      ];

      for (let i = 0; i < 3; i++) {
        for (const [span, color, opacity, order] of layers) {
          const s = span * slashScale;
          const arcLen = (i === 1 ? 1.98 : 1.68) * slashScale;
          const arc = surface(1, 32, (v, u) => {
            const width = s * (v - 0.5);
            const offset =
              (i - 1) * 0.21 * slashScale + (0.17 * slashScale + width) * sin(PI * u);
            const sweepX = (isBeat1 ? u - 0.5 : 0.5 - u) * arcLen;
            return new V(sweepX, offset, 0);
          });
          const slash = fx.solid(arc, color);
          slash.position.copy(center);
          slash.material.depthTest = false;
          if (order === 3) slash.material.blending = THREE.AdditiveBlending;
          slash.renderOrder = order;
          fx.track((t) => {
            // Pre-advance lead claw so t = 0 (hitstop frame 0!) is already 40%+ drawn!
            const age = t + 0.019 - i * 0.007;
            slash.visible = age >= 0 && age < slashDur;
            if (!slash.visible) return;
            const start = Math.floor(32 * sat((age - slashDur * 0.44) / (slashDur * 0.56)));
            const end = 4 + Math.ceil(28 * sat(age / 0.052));
            arc.setDrawRange(start * 6, Math.max(0, end - start) * 6);
            if (view) slash.quaternion.copy(view.quaternion);
            else slash.quaternion.identity();
            slash.rotateZ(slashAngle);
            slash.material.opacity = opacity * sat((slashDur - age) / (slashDur * 0.46));
          });
        }
      }

    } else if (dash) {
      // Quick Dash: razor kinetic slice ribbon + directional speed-smear streak along flank pass vector
      const passDir = normal
        .clone()
        .multiplyScalar(0.78)
        .addScaledVector(side, flankSign * 0.62)
        .normalize();
      const sliceAngle = flankSign * 0.34;
      const sliceDur = 0.17;
      const dashRim = isNormalPal ? 0x1e88b8 : secondary;
      const dashOuter = isNormalPal ? 0x4ee8ff : primary;
      const dashCore = isNormalPal ? 0xf4ffff : core;
      const sliceLayers: Array<[number, number, number, number]> = [
        [0.18, dashRim, 0.84, 3],
        [0.12, dashOuter, 0.9, 4],
        [0.052, dashCore, 1.0, 5],
      ];
      for (const [span, color, opacity, order] of sliceLayers) {
        const arc = surface(1, 28, (v, u) => {
          const w = span * (v - 0.5) * sin(PI * u);
          const curve = 0.08 * sin(PI * u);
          return new V((u - 0.5) * 1.85, curve + w, 0);
        });
        const ribbon = fx.solid(arc, color);
        ribbon.position.copy(center);
        ribbon.material.depthTest = false;
        if (order === 4) ribbon.material.blending = THREE.AdditiveBlending;
        ribbon.renderOrder = order;
        fx.track((t) => {
          // Immediately drawn at t = 0 so glancing strike pops cleanly on hitstop frame 0.
          const age = t + 0.024;
          ribbon.visible = age >= 0 && age < sliceDur;
          if (!ribbon.visible) return;
          const start = Math.floor(28 * sat((age - 0.068) / (sliceDur - 0.068)));
          const end = 6 + Math.ceil(22 * sat(age / 0.04));
          arc.setDrawRange(start * 6, Math.max(0, end - start) * 6);
          if (view) ribbon.quaternion.copy(view.quaternion);
          else ribbon.quaternion.identity();
          ribbon.rotateZ(sliceAngle);
          ribbon.material.opacity = opacity * sat((sliceDur - age) / 0.08);
        });
      }

      // 3D directional speed-smear streak cutting past the defender along the flank pass vector
      const smearAnchor = center.clone().addScaledVector(side, flankSign * 0.24);
      spawnMotionSmear(
        smearAnchor.clone().addScaledVector(passDir, -0.78),
        smearAnchor.clone().addScaledVector(passDir, 1.12),
        dashOuter,
        0.18,
      );

      // Tight contact glint (keeps actor silhouettes unobstructed)
      const flash = fx.mote(starTex, dashCore, true);
      flash.material.depthTest = false;
      flash.renderOrder = 6;
      flash.position.copy(center);
      fx.track((t) => {
        const u = sat(t / 0.1);
        flash.visible = u < 1;
        flash.scale.setScalar(0.56 * (1 - u * u));
        flash.material.rotation = sliceAngle + u * 0.6;
        flash.material.opacity = (1 - u) ** 1.9;
      });

      spawnStepDust(base, passDir, 0.8, "skid");
    }

    const count = dash ? 10 : isBeat1 ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const angle = ((i + rand(i) * 0.4) * tau) / count;
      if (dash) {
        const passVec = normal
          .clone()
          .multiplyScalar(0.76)
          .addScaledVector(side, flankSign * 0.62);
        const dir = passVec
          .addScaledVector(side, cos(angle) * 0.34)
          .add(new V(0, sin(angle) * 0.38, 0))
          .normalize();
        const dashColA = isNormalPal ? 0x69edff : primary;
        const dashColB = isNormalPal ? 0xefffff : core;
        const streak = fx.solid(pebble, i % 2 ? dashColA : dashColB);
        streak.material.depthTest = false;
        streak.material.blending = THREE.AdditiveBlending;
        streak.renderOrder = 4;
        streak.quaternion.setFromUnitVectors(axis, dir);
        fx.track((t) => {
          const u = sat(t / 0.18);
          streak.visible = u < 1;
          if (!streak.visible) return;
          streak.position.copy(center).addScaledVector(dir, 0.2 + (0.82 + rand(i) * 0.46) * u);
          const w = 0.024 * (1 - u * 0.7);
          streak.scale.set(w, w, (0.3 + rand(i + 7) * 0.26) * (1 - u * u));
          streak.material.opacity = 1 - u * u;
        });
      } else {
        const sparkColor = isNormalPal
          ? isBeat1 ? (i % 2 ? 0xfffdeb : 0xff9a24) : (i % 2 ? 0xfffef0 : 0xff6a12)
          : i % 2 ? core : primary;
        const spark = fx.mote(sparkTex, sparkColor, true);
        spark.material.depthTest = false;
        spark.renderOrder = 5;
        const dir = new V(cos(angle), sin(angle), 0);
        if (view) dir.applyQuaternion(view.quaternion);
        const radius = (isBeat1 ? 0.23 : 0.3) + rand(i + 5) * 0.13;
        const sparkDur = isBeat1 ? 0.11 : 0.15;
        fx.track((t) => {
          const u = sat((t + 0.016 - (i % 3) * 0.014) / sparkDur);
          spark.visible = u > 0 && u < 1;
          if (!spark.visible) return;
          spark.position.copy(center).addScaledVector(dir, radius * (1 - (1 - u) ** 3));
          spark.scale.setScalar((0.09 + rand(i) * 0.07) * (1 - u * u));
          spark.material.rotation = angle;
          spark.material.opacity = sat(u * 12) * (1 - u * u);
        });
      }
    }
    fx.sample(0);
  }

  function spawnMoveVfx(
    vfx: Spell,
    fromPos: Vec,
    targetPos: Vec,
    onImpact?: () => void,
    overridePal?: MovePalette,
  ) {
    if (vfx === "tackle" || vfx === "scratch" || vfx === "quick_dash") {
      // For a physical cast the actor triggers release at contact.
      onImpact?.();
      spawnMeleeImpact(vfx, targetPos, fromPos, {
        beat: vfx === "scratch" ? 2 : undefined,
        palette: overridePal,
      });
      return;
    }
    const from = fromPos.clone(),
      to = targetPos.clone(),
      base = ground(to.x, to.z);
    const el = vfxElementKind(vfx);
    const impactTime = isRangedSpellKind(vfx) ? rangedSpellImpactDelay(vfx) : hit;
    const lightSpec = isRangedSpellKind(vfx) ? rangedSpellLightSpec(vfx) : null;
    const overrideTuple: readonly [number, number, number] | undefined = overridePal
      ? [overridePal.secondary, overridePal.primary, overridePal.core]
      : undefined;
    const fx = timeline(1.42, el, overrideTuple);
    const { mesh, solid, mote, track } = fx;
    const colors = overrideTuple ?? palette[el];
    const lightTint = overridePal?.primary ?? lightSpec?.tintHex ?? colors[1];
    const castVec = to.clone().sub(from);
    const castDir = castVec.lengthSq() > 1e-6 ? castVec.clone().normalize() : new V(0, 0, 1);
    const yaw = Math.atan2(from.z - to.z, to.x - from.x);
    const path = (u: number, lift = 0.5) =>
      from
        .clone()
        .lerp(to, u)
        .add(new V(0, lift * sin(u * PI), 0));
    const floor = (p: Vec, h = 0) => ground(p.x, p.z, h);
    const ahead = (a: number, r: number) =>
      floor(base.clone().add(polar(a, r)));
    const cameraAngle = view
      ? Math.atan2(view.position.z - to.z, view.position.x - to.x)
      : PI / 2;
    const front = (a: number) => sat(cos(a - cameraAngle));
    const after = (t: number) => Math.max(0, t - impactTime);
    const peak = (t: number) =>
      sat((t - impactTime + 0.085) / 0.08) * sat(1 - after(t) * 4);
    const tail = (t: number) => sat((1.4 - t) * 2.5);
    const direct = vfx !== "lightning" && vfx !== "starlight" && vfx !== "cometburst";
    const cometSkyStart = to
      .clone()
      .add(new V((from.x - to.x) * 0.42, 6.2, (from.z - to.z) * 0.42));
    fx.disc(
      base,
      el === "water" ? 1.67 : 1.38,
      el === "starlight" ? 0.15 : 0.45,
      el === "starlight" ? 1.25 : 0.95,
      0.82,
    );
    const travelDirX = to.x - from.x;
    const travelDirZ = to.z - from.z;
    const radialImpact =
      vfx === "fireball" ||
      vfx === "lightning" ||
      vfx === "crystalburst" ||
      vfx === "iceburst" ||
      vfx === "cometburst" ||
      vfx === "starlight";
    const heavyShowcase =
      vfx === "fireball" ||
      vfx === "fireburst" ||
      vfx === "wave" ||
      vfx === "lightning" ||
      vfx === "crystalburst" ||
      vfx === "iceburst" ||
      vfx === "starlight" ||
      vfx === "dragonbreath" ||
      vfx === "cometburst";
    const trailLength = direct && !radialImpact ? Math.hypot(travelDirX, travelDirZ) : 0;
    const wake = {
      dirX: travelDirX,
      dirZ: travelDirZ,
      element:
        el === "ice"
          ? ("crystal" as const)
          : el === "dragon"
            ? ("starlight" as const)
            : el,
      tintHex:
        el === "water"
          ? 0x98efff
          : el === "ice"
            ? 0x8ce8ff
            : el === "dragon"
              ? 0xa48bff
              : el === "starlight"
                ? 0xc0faff
                : lightTint,
    };
    let struck = false;
    track((t) => {
      const uTravel = sat(t / impactTime);
      const p = path(uTravel);
      if (t < impactTime && direct) {
        worldHooks.triggerGrassBlast(floor(p), el === "wind" || vfx === "wave" ? 1.55 : 1.15, {
          ...wake, radial: false, trailLength: trailLength * uTravel,
        });
      }
      const chargeInt = lightSpec?.chargeIntensity ?? 1.8;
      const chargeDist = lightSpec?.chargeDistance ?? 3.4;
      const impactInt = lightSpec?.impactIntensity ?? 4.6;
      const impactDist = lightSpec?.impactDistance ?? 5.6;
      const impactDur = lightSpec?.impactDuration ?? 0.3;

      const impactBouncePos = to.clone().lerp(from, 0.16);
      impactBouncePos.y = Math.max(base.y + 0.52, to.y + 0.24);

      if (t < impactTime) {
        let travelPos: Vec;
        let travelPower: number;
        if (vfx === "cometburst") {
          const ease = uTravel * uTravel * (0.4 + 0.6 * uTravel);
          travelPos = cometSkyStart.clone().lerp(to, ease);
          travelPower = chargeInt * (0.55 + 0.65 * uTravel);
        } else if (direct) {
          travelPos = p;
          travelPower = chargeInt * (0.68 + 0.36 * uTravel);
        } else {
          // Overhead buildup for lightning & starlight before sky strike lands
          travelPos = base.clone().add(new V(0, 2.2 - 0.8 * uTravel, 0));
          travelPower = chargeInt * 0.6 * uTravel;
        }
        // Subtle lead-in ramp during final 35ms before contact so impact never pops abruptly
        const leadIn = sat((t - (impactTime - 0.035)) / 0.035);
        if (leadIn > 0) {
          const blendedPos = travelPos.clone().lerp(impactBouncePos, leadIn);
          const blendedPower = THREE.MathUtils.lerp(travelPower, impactInt * 0.72, leadIn);
          const blendedDist = THREE.MathUtils.lerp(chargeDist, impactDist, leadIn);
          illuminate(blendedPos, lightTint, blendedPower, blendedDist);
        } else {
          illuminate(travelPos, lightTint, travelPower, chargeDist);
        }
      } else {
        const bouncePower = computeContactLightEnvelope(t - impactTime, impactDur, impactInt);
        if (bouncePower > 0.001) {
          illuminate(impactBouncePos, lightTint, bouncePower, impactDist);
        }
      }
      if (!struck && t + 1e-8 >= impactTime) {
        struck = true;
        const shakeAmt =
          vfx === "wave" || vfx === "fireball"
            ? 0.235
            : vfx === "cometburst"
              ? 0.215
              : vfx === "dragonbreath" ||
                  vfx === "fireburst" ||
                  vfx === "iceburst" ||
                  vfx === "crystalburst"
                ? 0.135
                : el === "electric"
                  ? 0.105
                  : 0.065;
        worldHooks.onShake?.(shakeAmt);
        // The game and the lab start the actor's hit action inside this callback.
        const previousTint = scene.userData.spellHitTint;
        scene.userData.spellHitTint = lightTint;
        try {
          onImpact?.();
        } finally {
          scene.userData.spellHitTint = previousTint;
        }
        // Override the generic ground impulse from the hit callback.
        worldHooks.triggerGrassBlast(base, heavyShowcase ? 2.25 : 1.85, {
          ...wake,
          radial: radialImpact,
          trailLength,
        });
        if (el === "fire" || el === "electric" || vfx === "cometburst")
          worldHooks.stampScorch(base.x, base.z, vfx === "cometburst" ? 1.62 : 1.43);
        if (el === "ice") worldHooks.stampFrost(base.x, base.z, 1.38);
        if (el === "nature") worldHooks.stampNature(base.x, base.z, 0.91);
      }
    });
    // Short ballistic tracks use the local terrain as their landing surface.
    function spray(
      kind: "chip" | "soil" | "drop" | "leaf" | "ember" | "pollen" | "star",
      count: number,
    ) {
      for (let i = 0; i < count; i++) {
        const a = i * 2.4,
          r = rand(i + 3),
          s = rand(i + 14);
        const leaf = kind === "leaf",
          chip = kind === "chip",
          soil = kind === "soil",
          drop = kind === "drop";
        const m = chip
          ? mesh("gem", cuts[i % 3])
          : leaf
            ? solid(vane, 0xffffff, vfx === "leafstorm" && i % 2 ? 1 : i % 4)
            : drop
              ? mesh("soap", sphere, i)
              : soil
                ? solid(pebble, i % 2 ? 0x371d16 : 0x65402a)
                : mote(
                    kind === "star" ? starTex : sparkTex,
                    i % 2 ? colors[2] : colors[1],
                    true,
                  );
        const fountain = kind === "ember" && vfx === "fireball";
        const instant = vfx === "bubble" || vfx === "leafstorm";
        const start = instant ? hit + 0.036 * r : soil ? hit - 0.14 + 0.066 * r
          : chip || fountain ? hit + 0.065 * r : hit + 0.02 + 0.115 * r;
        const size =
          (0.54 + s) *
          (chip ? 0.26 : leaf ? 0.35 : soil ? 0.076 : drop ? 0.065 : 0.29);
        const origin = soil ? ahead(a, 0.85) : to;
        const waveDrop = drop && vfx === "wave";
        track((t) => {
          const dt = Math.max(0, t - start),
            u = sat(
              dt /
                (leaf || kind === "star"
                  ? 0.92
                  : soil
                    ? 0.27 + 0.13 * s
                    : chip
                      ? 0.28 + 0.18 * s
                      : 0.48 + 0.27 * s),
            );
          const p = m.position
            .copy(origin)
            .add(
              polar(a, (soil ? 0 : 0.24) + Math.sqrt(u) * (0.84 + 1.21 * r)),
            );
          if (fountain) p.lerp(origin, 0.43);
          if (drop && instant) p.add(polar(a, 0.42 * (1 - u)));
          if (waveDrop) p.add(polar(-yaw, 0.32 + u * 0.69));
          const y = terrainHeight(p.x, p.z) + (chip ? 0.012 : 0.05);
          p.y =
            THREE.MathUtils.lerp(origin.y, y, u) +
            4 * u * (1 - u) * (0.24 + (fountain ? 2.4 : waveDrop ? 1.58 : 0.88) * s);
          m.visible = t >= start && t < 1.39;
          m.scale.setScalar(
            size * tail(t) * (chip || soil || leaf ? 1 : 1 - u),
          );
          if (m instanceof THREE.Sprite) {
            m.material.rotation = fountain ? 0.42 * cos(a) : a + dt * 4;
          } else {
            if (chip) {
              m.scale.x *= 1.16 + 0.86 * r;
              m.scale.z *= 0.48 + s;
              if (vfx === "shards" && m.visible)
                show(m as EffectMesh, tail(t) * (0.76 + 0.24 * cos(i + u * 24)));
            }
            if (leaf) m.scale.x *= 0.68;
            if (drop) {
              m.scale.y *= 1.35 + 1.32 * Math.abs(1 - 2 * u);
              m.quaternion.setFromUnitVectors(
                new V(0, 1, 0),
                polar(a, 1, 1.4 - 3 * u).normalize(),
              );
              return;
            }
            m.rotation.set(a + u * 6, s + u * 9, a + u * 4);
            if (chip)
              m.rotation.x = THREE.MathUtils.lerp(
                m.rotation.x,
                PI / 2,
                sat((u - 0.72) * 4),
              );
          }
        });
      }
    }
    function puff(
      p: Vec,
      start: number,
      life: number,
      color: number,
      size: number,
    ) {
      const sp = mote(smokeTex, color);
      track((t) => {
        const u = sat((t - start) / life);
        sp.position.copy(p).add(polar(start * 23, u * 0.29, u * 0.74));
        sp.scale.setScalar(size * (0.4 + u));
        sp.material.rotation = u * 2;
        sp.material.opacity = 0.41 * sin(PI * u);
      });
    }
    function ring(p: Vec, start: number, radius: number, life: number) {
      const m = mesh("membrane", sheet);
      m.material.blending = THREE.AdditiveBlending;
      m.material.depthTest = true;
      m.position.copy(p);
      track((t) => {
        const u = sat((t - start) / life);
        if (view) m.quaternion.copy(view.quaternion);
        m.scale.setScalar(radius * (0.16 + u));
        show(m, 0.72 * sin(PI * Math.sqrt(u)));
      });
    }
    /** Terrain-hugging horizontal shockwave ring with depthTest=true so actor silhouettes stay crisp. */
    function groundShockRing(
      pos: Vec,
      start: number,
      maxRadius: number,
      life: number,
      outerHex = colors[1],
      innerHex = colors[2],
    ) {
      const outer = solid(shockRing, outerHex);
      outer.material.blending = THREE.AdditiveBlending;
      outer.material.depthTest = true;
      outer.rotation.x = -PI * 0.5;
      outer.position.copy(ground(pos.x, pos.z, 0.105));
      outer.renderOrder = 2;

      const inner = solid(innerShockRing, innerHex);
      inner.material.blending = THREE.AdditiveBlending;
      inner.material.depthTest = true;
      inner.rotation.x = -PI * 0.5;
      inner.position.copy(ground(pos.x, pos.z, 0.125));
      inner.renderOrder = 3;

      track((t) => {
        const u = sat((t - start) / life);
        const vis = u > 0 && u < 1;
        outer.visible = vis;
        inner.visible = vis;
        if (!vis) return;
        const ease = 1 - (1 - u) ** 2.4;
        const rOuter = 0.28 + maxRadius * ease;
        outer.scale.set(rOuter, rOuter, 1);
        outer.material.opacity = 0.84 * (1 - u) ** 1.5;

        const rInner = 0.22 + maxRadius * 0.78 * Math.pow(u, 0.72);
        inner.scale.set(rInner, rInner, 1);
        inner.material.opacity = 0.68 * (1 - u) ** 1.9;
      });
    }
    /** Tight, short-lived additive bloom core highlight (never drops opaque white squares on actors). */
    function impactCoreGlint(
      pos: Vec,
      start: number,
      maxScale: number,
      life: number,
      coreHex = colors[2],
      tintHex = colors[1],
    ) {
      const clampedScale = Math.min(0.68, Math.max(0.24, maxScale));
      const star = mote(starTex, coreHex, true);
      star.material.depthTest = true;
      star.renderOrder = 4;
      star.position.copy(pos);

      const halo = mote(glowTex, tintHex, true);
      halo.material.depthTest = true;
      halo.renderOrder = 3;
      halo.position.copy(pos);

      track((t) => {
        const u = sat((t - start) / life);
        const vis = u > 0 && u < 1;
        star.visible = vis;
        halo.visible = vis;
        if (!vis) return;
        const env = (1 - u) ** 1.85;
        const pop = 0.45 + 0.55 * sin(PI * Math.sqrt(u));
        star.scale.setScalar(clampedScale * pop);
        star.material.rotation = 0.3 + u * 2.4;
        star.material.opacity = 0.94 * env;

        halo.scale.setScalar(clampedScale * 1.18 * (0.52 + 0.48 * u));
        halo.material.opacity = 0.54 * (1 - u) ** 2.1;
      });
    }
    /** Crisp 3D additive directional energy lines aligned along an attack vector. */
    function directionalEnergyLines(
      origin: Vec,
      dir: Vec,
      count: number,
      length: number,
      start: number,
      life: number,
      primaryHex: number,
      coreHex: number,
      spreadRadius = 0.46,
      travelDist = 1.65,
    ) {
      const unitDir = dir.lengthSq() > 1e-6 ? dir.clone().normalize() : new V(0, 0, 1);
      const refAxis = Math.abs(unitDir.y) > 0.92 ? new V(1, 0, 0) : new V(0, 1, 0);
      const sideA = new V().crossVectors(unitDir, refAxis).normalize();
      const sideB = new V().crossVectors(unitDir, sideA).normalize();
      const lineQuat = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), unitDir);

      for (let i = 0; i < count; i++) {
        const ang = (i * tau) / count + rand(i + 41) * 0.5;
        const rad = spreadRadius * (0.34 + 0.66 * rand(i + 17));
        const stagger = rand(i + 29) * Math.min(0.08, life * 0.28);
        const seg = solid(energyStreak, i % 3 === 0 ? coreHex : primaryHex);
        seg.material.blending = THREE.AdditiveBlending;
        seg.material.depthTest = true;
        seg.quaternion.copy(lineQuat);
        seg.renderOrder = 3;

        const lateral = sideA
          .clone()
          .multiplyScalar(cos(ang) * rad)
          .addScaledVector(sideB, sin(ang) * rad);
        const lenScale = length * (0.72 + 0.54 * rand(i + 53));
        const thick = 0.85 + 0.55 * rand(i + 67);

        track((t) => {
          const u = sat((t - start - stagger) / life);
          seg.visible = u > 0 && u < 1;
          if (!seg.visible) return;
          const slide = -travelDist * 0.42 + travelDist * (1 - (1 - u) ** 2);
          seg.position
            .copy(origin)
            .add(lateral)
            .addScaledVector(unitDir, slide);
          const env = sin(PI * u);
          seg.scale.set(thick * (1 - 0.35 * u), lenScale * (0.55 + 0.65 * env), thick * (1 - 0.35 * u));
          seg.material.opacity = 0.88 * env * (1 - u * 0.35);
        });
      }
    }
    function current(swirl: boolean) {
      const air = swirl
        ? [0x433525, 0xadc381, 0xffe5a4]
        : [0x073e3b, 0x56d59f, 0xfffbd2];
      for (let i = 0; i < 3; i++) {
        const band = mesh(
          "air",
          surface(66, 10, (u, v) => {
            const taper = sin(u * PI) ** 0.63;
            if (swirl) {
              const a = u * (7.8 - i * 0.69) + i * 2.1;
              return polar(
                a,
                0.78 + u ** 1.4 * 0.68 + 0.12 * v,
                0.04 +
                  u * (2.35 - 0.16 * i) +
                  (0.42 - 0.07 * i) * (v - 0.5) * taper,
              );
            }
            return new V(
              -0.94 +
                sin(PI * u) * 1.08 +
                (v - 0.5) * taper * (i ? 0.155 : 0.71) -
                0.24 * i,
              (u - 0.5) * (2.22 - i * 0.34) + i * 0.08,
              (u - 0.5) * 0.83,
            );
          }),
          i,
          air,
        );
        track((t) => {
          const dt = after(t),
            u = sat(t / hit);
          band.position.copy(
            floor(path(u), swirl ? dt * 0.86 : 1.07 + dt * 0.54),
          );
          if (!swirl) band.position.add(polar(-yaw, 0.28 + dt * 6 - i * 0.09));
          band.rotation.set(
            0,
            swirl ? t * (6 + i * 0.88) : yaw,
            swirl ? 0 : -0.28 + dt * 3,
            "YXZ",
          );
          band.scale.setScalar(
            sat(t * 6) * (swirl ? 0.69 + 0.31 * u : 1 + 0.25 * peak(t)),
          );
          show(
            band,
            (swirl ? 0.81 - 0.49 * peak(t) : 1) *
              sat(t * 9) *
              sat(1 - dt * (swirl ? 2.45 : 4.2)),
          );
        });
      }
      if (swirl) {
        const core = mesh(
          "air",
          surface(36, 18, (u, v) =>
            polar(u * tau, 0.12 + 0.82 * v * v, v * 2.36),
          ),
          4,
          [0x271e13, 0x534830, 0xb8ac66],
        );
        track((t) => {
          core.position.copy(floor(path(sat(t / hit))));
          core.scale.setScalar(sat(t * 5) * (0.69 + 0.31 * sat(t / hit)));
          show(core, 0.4 * sat((hit - t) * 8));
        });
      } else {
        const curl = mesh(
          "air",
          surface(40, 8, (u, v) =>
            polar(
              PI - u * 4.4,
              0.89 + 0.34 * u,
              0.16 + u * 0.92 + v * 0.47 * sin(PI * u),
            ),
          ),
          3,
          air,
        );
        track((t) => {
          curl.position.copy(base).add(polar(-yaw, after(t) * 4));
          curl.rotation.y = yaw + after(t) * 6;
          show(curl, 0.9 * peak(t));
        });
        for (let i = 0; i < 7; i++)
          puff(floor(path(i / 7), 0.11), (hit * i) / 7, 0.63, 0x35211a, 0.91);
      }
      for (let i = 0; i < (swirl ? 9 : 10); i++) {
        const f = solid(
          vane,
          swirl ? 0xffffff : i % 2 ? 0x92aa42 : 0xddc56c,
          swirl ? 4 : 3,
        );
        const a = i * 2.4,
          r = rand(i);
        track((t) => {
          const dt = after(t),
            u = sat(t / hit),
            fall = sat((dt - 0.13) / 0.64);
          const angle =
            a + Math.min(t, hit + 0.13) * (5 + r * 4) + fall * (1 + r);
          const p = f.position
            .copy(floor(path(u)))
            .add(
              polar(angle, (swirl ? 1.03 + 0.46 * r : 0.42 + 0.67 * r) * (0.61 + u * 0.45) + dt * 0.95),
            );
          p.y +=
            0.09 +
            (0.31 + rand(i + 8) * (swirl ? 1.87 : 1.12) + dt * 1.5) *
              (1 - fall);
          if (!swirl) p.add(polar(-yaw, dt * (2 + r * 2)));
          f.rotation.set(0.64 * sin(t * 7 + i), 0.78 * cos(angle), a + t * 5);
          f.scale
            .set(swirl ? 0.22 : 0.083, swirl ? 0.51 : 0.37, 0.16)
            .multiplyScalar(tail(t) * sat(t * 6));
        });
        const dust = mote(smokeTex, i % 2 ? 0x64452b : 0xc39b65);
        track((t) => {
          const p = floor(path(sat(t / hit))).add(
            polar(a + t * 5, 0.84 + after(t), 0.11 + r * 0.3),
          );
          dust.position.copy(p);
          if (!swirl) dust.position.add(polar(-yaw, after(t) * 3));
          dust.scale.setScalar(0.46 + r * 0.26);
          dust.material.opacity = 0.3 * tail(t) * sat(t * 5);
        });
      }
      spray("pollen", 9);
      if (!swirl) {
        ring(to, impactTime - 0.04, 1.85, 0.24);
        directionalEnergyLines(
          from.clone().lerp(to, 0.58),
          castDir,
          6,
          1.45,
          0.16,
          0.42,
          overridePal?.primary ?? 0xffda89,
          overridePal?.core ?? 0xfff8d6,
          0.52,
          2.2,
        );
        impactCoreGlint(to, impactTime - 0.01, 0.48, 0.16, overridePal?.core ?? 0xfff8d6, overridePal?.primary ?? 0xffdf7a);
      } else {
        groundShockRing(base, impactTime - 0.02, 2.05, 0.34, overridePal?.primary ?? 0xe8c45e, overridePal?.core ?? 0xfff3b8);
        impactCoreGlint(to, impactTime - 0.01, 0.52, 0.18, overridePal?.core ?? 0xfff3b8, overridePal?.primary ?? 0xe8c45e);
      }
    }
    function electricity(radial: boolean) {
      const high = base.clone().add(new V(0, 2.38, 0));
      const contact = to.clone().add(polar(cameraAngle, 0.38, 0.09));
      const flash = mesh("flash", sheet, 2, [0x251133, 0x61ceff, 0xfff6c8]);
      flash.material.blending = THREE.AdditiveBlending;
      flash.material.depthTest = true;
      flash.position.copy(contact);
      flash.renderOrder = 4;
      const elecImpactInt = lightSpec?.impactIntensity ?? 6.8;
      const elecImpactDist = lightSpec?.impactDistance ?? 6.6;
      track((t) => {
        const first = sat(1 - Math.abs(t - impactTime - 0.01) * 22);
        const second = sat(1 - Math.abs(t - impactTime - 0.085) * 32);
        if (second > 0.01) {
          illuminate(
            contact,
            lightTint,
            second * elecImpactInt * 0.78,
            elecImpactDist,
          );
        }
        if (view) flash.quaternion.copy(view.quaternion);
        flash.scale.setScalar((radial ? 0.58 : 0.46) * (0.7 + Math.min(0.42, after(t) * 4.2)));
        show(flash, first * 0.88);
      });
      if (radial) {
        const orb = mesh("flash", sheet);
        const core = mote(glowTex, 0x80ddff, true);
        const arcs = Array.from({ length: 3 }, (_, i) =>
          bolt(
            fx,
            polar(i, 0.09),
            polar(i, 0.38, sin(i * 4) * 0.29),
            0.017,
            0.083,
            i,
            i % 3 === 1,
          ),
        );
        const trails = [-1, 1].map((side, i) => {
          const end = polar(PI - yaw, 1.04 + 0.33 * i, side * 0.23);
          return bolt(fx, new V(), end, 0.036, 0.16, 81 + i * 17, i === 0);
        });
        track((t) => {
          const p = path(sat(t / hit), 0.55);
          trails.forEach((arc, i) =>
            arc.pulse(sat((t - 0.08) * 10) * sat((hit - t) * 24) *
              (0.76 + 0.24 * sin(73 * t + i * PI)), p),
          );
          orb.position.copy(p);
          core.position.copy(p);
          if (view) orb.quaternion.copy(view.quaternion);
          orb.scale.setScalar(0.92 + 0.072 * sin(t * 42));
          core.scale.setScalar(0.89 * sat((hit - t) * 20));
          show(orb, t < hit ? 0.96 : 0);
          arcs.forEach((arc, i) =>
            arc.pulse(t < hit ? 0.8 + 0.2 * sin(t * 47 + i) : 0, p),
          );
        });
        ring(to, hit - 0.04, 2.45, 0.28);
        for (const [i, a] of [
          cameraAngle - 1.26,
          cameraAngle + 1.64,
          cameraAngle + 0.38,
        ].entries()) {
          const end = ahead(a, [2.03, 1.89, 1.48][i]).add(new V(0, 0.06, 0));
          const arm = bolt(fx, contact, end, 0.047 - i * 0.006, 0.21, 31 + i);
          const branches = [-1, 1].map((side, j) =>
            bolt(
              fx,
              arm.points[3 + j * 2],
              ahead(
                a + side * (0.32 + 0.42 * rand(i + j)),
                0.96 + 1.03 * rand(i + 3 * j),
              ).add(new V(0, 0.08, 0)),
              0.012 + 0.018 * rand(i + 3 * j),
              0.128,
              58 + i + j,
              i === 2 && j === 1,
            ),
          );
          track((t) => {
            const pulse =
              sat((t - hit + 0.024) * 52) * sat(1 - after(t) * (5 + i * 1.9));
            arm.pulse(pulse);
            branches.forEach((b, j) =>
              b.pulse(pulse * sat(1 - after(t) * (3 + j * 6))),
            );
          });
        }
      } else {
        storm(fx, to, false);
        const main = bolt(fx, high, base, 0.081, 0.24, 5);
        const forks = Array.from({ length: 4 }, (_, i) =>
          bolt(
            fx,
            main.points[3 + i * 2],
            ahead(i * 1.69, 0.45 + rand(i) * 1.09),
            0.016 + 0.028 * rand(i + 4),
            0.19,
            22 + i,
          ),
        );
        track((t) => {
          const power =
            sat((t - hit + 0.023) * 48) * sat(1 - after(t) * 18) +
            0.74 * sat(1 - Math.abs(t - hit - 0.083) * 31);
          main.pulse(power);
          forks.forEach((b, i) =>
            b.pulse(power * (0.88 + 0.12 * sin(t * 64 + i))),
          );
        });
      }
      for (let i = 0; i < 3; i++) {
        const a = i * 2.45,
          p = ahead(a, 0.48),
          q = ahead(a + 0.35, 1.26);
        const arc = bolt(
          fx,
          p.clone().add(new V(0, 0.14, 0)),
          q.clone().add(new V(0, 0.09, 0)),
          0.016,
          0.087,
          38 + i,
          i === 2,
        );
        track((t) =>
          arc.pulse(
            t < hit
              ? 0
              : sat(1 - after(t) * (1.4 + i * 0.99)) *
                  (0.67 + 0.32 * sin(i * 4 + t * 36)),
          ),
        );
        puff(q, hit + 0.058, 0.69, 0x917fa9, 0.39);
      }
      groundShockRing(
        base,
        impactTime - 0.02,
        radial ? 2.15 : 2.45,
        0.34,
        overridePal?.primary ?? 0x6ce8ff,
        overridePal?.core ?? 0xfff5b8,
      );
      impactCoreGlint(
        contact,
        impactTime - 0.01,
        radial ? 0.56 : 0.62,
        0.16,
        overridePal?.core ?? 0xfff8c8,
        overridePal?.primary ?? 0x74e4ff,
      );
      if (radial) {
        directionalEnergyLines(
          from.clone().lerp(to, 0.62),
          castDir,
          6,
          1.35,
          0.18,
          0.36,
          overridePal?.primary ?? 0x8ef2ff,
          overridePal?.core ?? 0xfff6b8,
          0.38,
          1.95,
        );
      } else {
        // Sky-to-ground electric energy shafts reinforcing the vertical thunderbolt
        directionalEnergyLines(
          base.clone().add(new V(0, 1.45, 0)),
          new V(0, -1, 0),
          7,
          1.85,
          impactTime - 0.05,
          0.26,
          overridePal?.primary ?? 0x74e4ff,
          overridePal?.core ?? 0xfff6be,
          0.42,
          2.25,
        );
      }
      spray("ember", 14);
    }

    function fire(lob: boolean) {
      const flare = mesh("flash", sheet);
      flare.material.blending = THREE.AdditiveBlending;
      flare.material.depthTest = true;
      flare.position.copy(to).add(polar(cameraAngle, lob ? -0.25 : 0.34, -0.08));
      track((t) => {
        const dt = after(t),
          open = sat((t - impactTime + 0.03) * 14);
        if (view) flare.quaternion.copy(view.quaternion);
        if (lob) flare.scale.set(0.42 + open * 0.2, 0.48 + open * 0.28, 1);
        else flare.scale.set(0.32 + open * 0.34, 0.44 + open * 0.18, 1);
        show(flare, sat((t - impactTime + 0.03) * 34) * sat(1 - dt * 9.5) * (lob ? 0.85 : 0.72));
      });
      if (lob) {
        const ball = mesh("flame", sphere);
        const core = mote(glowTex, 0xffce48, true);
        const burstShell = mesh("flame", sphere, 11);
        burstShell.position.copy(to).add(polar(cameraAngle, -0.55));
        track((t) => {
          const u = sat(t / hit),
            p = path(u, 1.1);
          const nearHit = sat((t - hit + 0.06) / 0.06);
          ball.position.copy(p);
          core.position.copy(p);
          // Squash slightly into target on final 60ms of arrival before detonating!
          ball.scale.set(
            0.38 * (1 - 0.25 * nearHit),
            0.42 * (1 + 0.35 * nearHit),
            0.38 * (1 + 0.22 * nearHit),
          );
          ball.rotation.y = yaw;
          ball.rotation.order = "YXZ";
          ball.rotation.z = PI / 2;
          show(ball, sat((hit - t) * 21));
          core.scale.setScalar(0.68 * sat((hit - t) * 21));

          // Compact explosive radial fireball expansion right at contact (0-90ms brightest!)
          const dt = after(t);
          const boom = sat(dt * 14) * sat(1 - dt * 3.6);
          const expScale = 0.35 + sat(dt * 7.5) * 1.15;
          burstShell.scale.set(expScale * 0.81, expScale * 0.76 * 1.3, expScale);
          burstShell.position.y = to.y + 0.48 * sat(dt * 6);
          burstShell.rotation.y = t * 5.2;
          show(burstShell, boom * 0.84);
        });
        for (let i = 0; i < 3; i++) {
          const tongue = mesh("flame", flame, i);
          track((t) => {
            const u = sat(t / hit);
            const p = path(u, 1.1),
              q = path(Math.max(0, u - 0.16), 1.1).add(
                polar(i * 2, 0.2, (i - 1) * 0.24),
              );
            tongue.position.copy(p).addScaledVector(q.clone().sub(p), 0.09);
            tongue.quaternion.setFromUnitVectors(
              new V(0, 1, 0),
              q.sub(p).normalize(),
            );
            tongue.scale.set(0.79, 0.97 + 0.31 * i, 0.72);
            show(tongue, sat((hit - t) * 16) * sat(t * 13));
          });
        }
        for (let i = 0; i < 19; i++) {
          const u = i / 21,
            p = path(u, 1.1);
          if (i % 2 === 0) puff(p, u * hit + 0.12, 0.47, 0x403239, 0.48);
          const ember = mote(sparkTex, 0xff8826, true);
          track((t) => {
            const age = sat((t - u * hit) / 0.34);
            ember.position.copy(p).add(polar(i * 2, 0.36 * age, -age * 0.37));
            ember.scale.setScalar(0.21 * sin(PI * age));
            ember.material.rotation = i;
          });
        }
        for (let i = 0; i < 5; i++) {
          const a = cameraAngle + PI + (i - 2) * 0.74;
          ignite(to.clone().add(polar(a, 0.64, -0.36)), hit + 0.035 + i * 0.017,
            (1.65 + 0.68 * rand(i)) * (1 - 0.48 * front(a)), i * 3, false);
        }
        ring(to, impactTime - 0.04, 1.95, 0.25);
        groundShockRing(base, impactTime - 0.02, 2.25, 0.36, overridePal?.primary ?? 0xff6e1a, overridePal?.core ?? 0xffed83);
        impactCoreGlint(to, impactTime - 0.01, 0.58, 0.17, overridePal?.core ?? 0xfff3b8, overridePal?.primary ?? 0xff781c);
        directionalEnergyLines(
          from.clone().lerp(to, 0.65),
          castDir,
          5,
          1.25,
          0.24,
          0.36,
          overridePal?.primary ?? 0xff8022,
          overridePal?.core ?? 0xfff09e,
          0.36,
          1.85,
        );
        puff(to, hit + 0.13, 0.56, 0x5c3c2e, 0.5);
      } else {
        // Painterly Studio Ghibli flame jet: sleek warm-gold inner stream + translucent billowing orange mantle
        // + spiraling flame tongues + drifting ember sparks + impact fireball burst rings!
        const streamDir = to.clone().sub(from).normalize();
        const muzzleStart = from.clone().addScaledVector(streamDir, 0.12);
        const jetSpan = Math.max(0.65, muzzleStart.distanceTo(to));
        const jetQuat = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), streamDir);

        // Smooth organic outer fiery-orange flame mantle (zero jagged triangular spikes!)
        const streamGeo = surface(32, 56, (u, v) => {
          const a = -u * tau;
          const taper = Math.pow(v, 0.62);
          const swell = sin(PI * Math.pow(v, 0.78));
          const undulate =
            0.10 * sin(8.5 * v + a * 2) +
            0.055 * cos(13.5 * v - a * 3) +
            0.03 * sin(19.0 * v + a);
          const radius = (0.044 + 0.22 * taper + 0.12 * swell) * (1 + undulate);
          return polar(a, radius, v * jetSpan);
        });
        const stream = mesh("flame", streamGeo, 7, [0x7c1216, 0xf64a0a, 0xffd862]);
        stream.position.copy(muzzleStart);
        stream.quaternion.copy(jetQuat);

        // Sleek tapered warm-gold central flame jet (replaces flat white horizontal bar!)
        const innerJetGeo = surface(28, 48, (u, v) => {
          const a = -u * tau;
          const nozzle = Math.pow(sin(PI * Math.min(1, v * 0.96 + 0.04)), 0.68);
          const wave = 0.075 * sin(10.5 * v - a * 2) + 0.04 * cos(16.0 * v + a);
          const radius = (0.028 + 0.125 * nozzle + 0.055 * v) * (1 + wave);
          return polar(a, radius, v * jetSpan);
        });
        const innerJet = mesh("flame", innerJetGeo, 3, [0xc23808, 0xff8a18, 0xffea88]);
        innerJet.position.copy(muzzleStart);
        innerJet.quaternion.copy(jetQuat);
        innerJet.renderOrder = 1;

        // Soft warm muzzle ignition flare right in front of snout
        const muzzleGlow = mote(glowTex, 0xffc65c, true);
        muzzleGlow.position.copy(muzzleStart);

        // Billowing flame tongues unfurling downstream (u >= 0.18 keeps caster's face 100% clear!)
        for (let i = 0; i < 11; i++) {
          const u = 0.18 + 0.072 * (i + 0.65 * rand(i + 21));
          const lick = mesh("flame", flame, i + 12, [0x8c1614, 0xf8560c, 0xffe87a]);
          const angle = i * 2.38 + rand(i + 32);
          const edge = polar(PI / 2 - yaw, cos(angle), 0.34 + sin(angle));
          const width = 0.26 + 0.44 * rand(i + 41);
          const length = 0.44 + 0.92 * rand(i + 51);
          const life = 0.24 + 0.22 * rand(i + 61);
          const opacity = 0.46 + 0.34 * rand(i + 71);
          const axis = new V(0, 1, 0);
          const dir = new V();
          track((t) => {
            const age = sat((t - u * hit * 0.82) / life);
            const swell = sin(age * PI);
            lick.position
              .copy(muzzleStart)
              .lerp(to, Math.min(1, u + 0.12 * age))
              .addScaledVector(edge, 0.14 + age * width * 0.56);
            dir.copy(edge).addScaledVector(streamDir, 1.85 - age * 0.8 + 0.45 * cos(angle)).normalize();
            lick.quaternion.setFromUnitVectors(axis, dir);
            lick.rotateY(angle + age * 2.6);
            lick.scale.set(width, length * (0.78 + age * 0.85), width * 0.68).multiplyScalar(swell);
            show(lick, opacity * swell);
          });
        }

        // Abundant drifting golden-orange ember sparks along the jet path
        for (let i = 0; i < 14; i++) {
          const u = 0.12 + (i / 14) * 0.84;
          const spark = mote(i % 3 === 0 ? starTex : sparkTex, i % 2 === 0 ? 0xffd86b : 0xff7b24, true);
          const ang = i * 2.15 + rand(i + 9);
          const driftR = 0.28 + 0.42 * rand(i + 19);
          track((t) => {
            const age = sat((t - u * hit * 0.78) / 0.42);
            const env = sin(PI * age);
            spark.position
              .copy(muzzleStart)
              .lerp(to, Math.min(1.06, u + age * 0.26))
              .add(polar(ang + age * 2.4, driftR * (0.35 + age * 0.85), 0.36 * age + 0.12 * sin(i + t * 14)));
            spark.scale.setScalar((0.18 + 0.14 * rand(i + 27)) * env);
            spark.material.rotation = ang + age * 3.5;
          });
        }

        // Smooth curved parabolic impact blossom wrapping gently around the target hit point
        const contactFront = mesh(
          "flame",
          surface(28, 16, (u, v) => {
            const a = u * tau;
            const r = 0.18 + Math.pow(v, 0.82) * 0.96 * (1 + 0.08 * sin(a * 4 + v * 5));
            const depthY = Math.cos(v * PI * 0.5) * 0.42;
            return new V(cos(a) * r, depthY, sin(a) * r);
          }),
          9,
          [0x861414, 0xf8580e, 0xffea84],
        );
        contactFront.position.copy(to);
        const frontRotation = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), streamDir.clone().negate());

        // Twin fiery impact shockwave rings + directional jet streaks & ground blast ring
        ring(to, impactTime - 0.04, 1.85, 0.26);
        ring(to, impactTime + 0.02, 1.28, 0.21);
        groundShockRing(base, impactTime - 0.02, 2.15, 0.35, overridePal?.primary ?? 0xff922b, overridePal?.core ?? 0xfff0a2);
        impactCoreGlint(to, impactTime - 0.01, 0.56, 0.16, overridePal?.core ?? 0xfff5c0, overridePal?.primary ?? 0xff8a24);
        directionalEnergyLines(
          muzzleStart.clone().lerp(to, 0.52),
          streamDir,
          8,
          1.65,
          0.12,
          0.44,
          overridePal?.primary ?? 0xff982e,
          overridePal?.core ?? 0xfff3aa,
          0.34,
          jetSpan * 0.72,
        );

        track((t) => {
          const extend = sat(t / (hit * 0.84));
          const fadeOut = sat(1 - after(t) * 3.1);
          const pulseScale = 0.92 + 0.12 * sin(t * 22);
          stream.scale.set(pulseScale, Math.max(0.05, extend), pulseScale);
          stream.quaternion.copy(jetQuat);
          stream.rotateY(t * 4.2);

          innerJet.scale.set(0.95 + 0.1 * sin(t * 28), Math.max(0.05, extend), 0.95 + 0.1 * sin(t * 28));
          innerJet.quaternion.copy(jetQuat);
          innerJet.rotateY(-t * 5.6);

          const vis = sat(t * 14) * fadeOut;
          show(innerJet, vis * 0.78, 0.45);
          show(stream, vis * 0.68, 0.85);
          muzzleGlow.scale.setScalar((0.36 + 0.08 * sin(t * 32)) * vis);
          muzzleGlow.material.opacity = 0.68 * vis;

          const frontAge = sat((t - hit * 0.76) * 6.2);
          const frontVis = frontAge * sat(1 - after(t) * 3.3);
          contactFront.scale.set(0.52 + frontAge * 0.92, 0.88, 0.52 + frontAge * 0.92);
          contactFront.quaternion.copy(frontRotation);
          contactFront.rotateY(t * 6.0);
          show(contactFront, frontVis * 0.78);
        });

        for (let i = 0; i < 10; i++) {
          const u = 0.16 + (i + 0.8 * rand(i + 36)) * 0.08;
          const p = floor(
            path(u).add(
              polar(PI / 2 - yaw, 0.94 * rand(i + 9) - 0.47),
            ),
          );
          const start = u * hit * 0.85;
          ignite(p, start, 0.26 + 0.88 * rand(i), i, false);
          if (i % 3 === 0) puff(p, start + 0.12, 0.54, 0x453339, 0.52);
        }
      }
      function ignite(
        p: Vec,
        start: number,
        height: number,
        i: number,
        linger: boolean,
      ) {
        for (let j = 0; j < 1 + (i % 3); j++) {
          const m = mesh("flame", flame, i * 3 + j);
          m.position.copy(p).add(polar(i, 0.083 * j));
          const twist = lob ? 0 : rand(i * 3 + j + 28) - 0.5;
          m.rotation.y = twist * PI;
          track((t) => {
            const age = t - start - j * 0.034;
            const fire =
              sat(age * 14) * sat(1 - Math.max(0, age - 0.105) * 3.8);
            const h = Math.max(
              fire,
              linger ? sat(age * 5) * (0.54 + 0.18 * rand(i)) * tail(t) : 0,
            );
            m.scale.set(
              (0.36 + 0.28 * rand(i + 8)) * (0.67 + 0.33 * h),
              h * height * (1 - 0.35 * j) * (0.92 + 0.13 * sin(i + t * 24)),
              0.44 * (0.67 + 0.33 * h),
            );
            m.rotation.z =
              0.21 * sin(t * 14 + i) + (j === 1 ? 0.52 : j === 2 ? -0.64 : 0);
            m.rotation.z += twist * 0.87;
            show(m, sat(h * 4) * (1 - Math.abs(twist) * 0.86));
          });
        }
      }
      for (let i = 0; i < 10; i++) {
        const a = Math.floor(i / 4) * 2.13 + (i % 4) * 0.28,
          p = ahead(a, 0.58 + 0.52 * rand(i));
        ignite(
          p,
          hit - 0.04 + (i % 4) * 0.018,
          (lob ? 1.14 : 1.09) *
            (0.58 + 0.72 * rand(i + 4)) *
            (1 - 0.48 * front(a)),
          i,
          i % 3 === 0,
        );
        if (i % 2 === 0) puff(p, hit + 0.09, 0.74, 0x352d34, 0.62);
      }
      spray("ember", lob ? 21 : 28);
    }
    function stars() {
      const pulse = mesh("flash", sheet, 1, [0x185551, 0xedab51, 0xfff9be]);
      pulse.material.blending = THREE.AdditiveBlending;
      pulse.material.depthTest = true;
      pulse.position.copy(base).add(polar(cameraAngle, 0.32, 0.28));
      track((t) => {
        if (view) pulse.quaternion.copy(view.quaternion);
        pulse.scale.set(0.84, 0.38, 1);
        show(pulse, peak(t) * 0.66);
      });
      for (let i = 0; i < 3; i++) {
        const a = cameraAngle + [PI, 1.35, -1.42][i],
          p = ahead(a, i ? 0.89 : 0.48);
        const h = [2.58, 2.06, 2.27][i];
        const star = mote(starTex, overridePal ? overridePal.core : 0xffdc81, true);
        const glow = mote(glowTex, overridePal ? overridePal.primary : 0x35cbb7);
        const veil = mesh(
          "veil",
          surface(
            14,
            30,
            (u, v) =>
              new V(
                (u - 0.5) * (i ? 1.06 : 1.64) * (1.14 - 0.57 * v) +
                  0.14 * sin(v * 5 + i),
                v * h,
                0.12 * sin(v * 6 + i),
              ),
          ),
          i,
          i === 1
            ? [0x237580, 0x7dd6bb, 0xffe897]
            : [0x192455, 0x0aabba, 0xadfff6],
        );
        track((t) => {
          const u = sat((t - 0.18 - i * 0.027) / 0.24),
            dt = after(t);
          star.position
            .copy(p)
            .add(new V(0, h + 0.11 * sin(t * 6 + i) - dt * 0.55, 0));
          glow.position.copy(star.position);
          const s = sat((t - i * 0.026) * 7) * tail(t);
          star.scale.setScalar(
            (0.52 - 0.16 * peak(t) + 0.074 * sin(t * 16 + i)) * s,
          );
          glow.scale.setScalar(0.78 * s);
          star.material.rotation = t + i;
          glow.material.opacity = 0.44;
          veil.position.copy(star.position);
          veil.position.y -= h * u;
          veil.scale.y = u;
          veil.rotation.y = PI / 2 - cameraAngle;
          show(veil, (0.81 - 0.38 * front(a)) * u * sat(1 - dt * 2.7));
        });
      }
      const slam = mesh("air", surface(84, 5, (u, v) =>
        polar(tau * u, 0.78 + 0.22 * v + 0.16 * cos(7 * tau * u) ** 8, 0.09 * v),
      ), 7, [0x281451, 0x37eddc, 0xffef99]);
      track((t) => {
        const fall = sat((t - hit + 0.105) / 0.105);
        const burst = sat(after(t) / 0.31);
        slam.position.copy(base);
        slam.position.y += 0.1 + 2.3 * (1 - fall * fall);
        slam.scale.setScalar(0.76 + 1.62 * Math.sqrt(burst));
        show(slam, sat(fall * 5) * (1 - burst));
      });
      for (let i = 0; i < 14; i++) {
        const a = i * tau / 14 + 0.08 * sin(i);
        const shard = mesh("gem", cuts[i % 3], i,
          i % 2 ? colors : [0x602755, 0xffac36, 0xffffcd]);
        const reach = 1.45 + rand(i);
        const axis = new V(0, 1, 0);
        track((t) => {
          const u = sat(after(t) / 0.39);
          const outward = 1 - (1 - u) ** 3;
          shard.position.copy(to).add(polar(a, reach * outward,
            u * (1.4 * rand(i + 8) - 0.6) - u * u));
          shard.quaternion.setFromUnitVectors(axis, polar(a, 1, 0.37 - u).normalize());
          shard.scale.set(0.28, i % 2 ? 0.52 : 0.94, 0.19).multiplyScalar(1 - u);
          show(shard, t >= hit ? 1 - u : 0);
        });
      }
      // Vertical celestial starfall shafts + ground sapphire-gold shockwave ring
      directionalEnergyLines(
        base.clone().add(new V(0, 1.65, 0)),
        new V(0, -1, 0),
        7,
        1.95,
        impactTime - 0.14,
        0.38,
        overridePal?.primary ?? 0x4cc8ff,
        overridePal?.core ?? 0xfff4b0,
        0.64,
        2.35,
      );
      groundShockRing(
        base,
        impactTime - 0.02,
        2.35,
        0.4,
        overridePal?.primary ?? 0x58c4ff,
        overridePal?.core ?? 0xfff2a8,
      );
      impactCoreGlint(
        to,
        impactTime - 0.01,
        0.6,
        0.18,
        overridePal?.core ?? 0xfff8c8,
        overridePal?.primary ?? 0x58c4ff,
      );
      spray("star", 11);
    }
    function starlightHorn() {
      // Bold high-contrast celestial antler lance: deeper sapphire/cyan outer sheath (#2494ff)
      // surrounding a blazing star-white core so it pops dramatically over sunlit meadow grass!
      const sheathGeo = surface(
        12,
        18,
        (u, v) => {
          const a = u * tau;
          const r = sin(Math.pow(v, 0.62) * PI) * (1 - v * 0.3) * 0.245;
          return new V(cos(a) * r, v * 1.62 - 0.81, sin(a) * r);
        },
      );
      const coreGeo = surface(
        10,
        18,
        (u, v) => {
          const a = u * tau;
          const r = sin(Math.pow(v, 0.65) * PI) * (1 - v * 0.34) * 0.135;
          return new V(cos(a) * r, v * 1.56 - 0.78, sin(a) * r);
        },
      );
      const lanceSheath = mesh("bolt", sheathGeo, 0, [0x092a73, 0x1565df, 0x2494ff]);
      lanceSheath.renderOrder = 2;
      const lanceCore = mesh("bolt", coreGeo, 1, [0x58d4ff, 0xe8fbff, 0xffffff]);
      lanceCore.renderOrder = 3;
      const tipSapphireHalo = mote(glowTex, overridePal ? overridePal.secondary : 0x2494ff, false);
      const tipGlow = mote(glowTex, overridePal ? overridePal.primary : 0x6ee0ff, true);
      const tipStar = mote(starTex, overridePal ? overridePal.core : 0xfffce6, true);
      tipStar.renderOrder = 4;
      track((t) => {
        const u = sat(t / hit);
        const p = path(u, 0.42);
        const nextP = path(Math.min(1, u + 0.04), 0.42);
        const dir = nextP.clone().sub(p).normalize();
        const vis = sat(t * 14) * sat((hit - t) * 20);
        const sc = 0.55 + 0.45 * vis;
        lanceSheath.position.copy(p);
        lanceSheath.quaternion.setFromUnitVectors(new V(0, 1, 0), dir);
        lanceSheath.rotateY(t * 9);
        lanceSheath.scale.set(1.06, 1.22, 1.06).multiplyScalar(sc);
        show(lanceSheath, vis * 0.96);

        lanceCore.position.copy(p);
        lanceCore.quaternion.copy(lanceSheath.quaternion);
        lanceCore.scale.set(1.0, 1.2, 1.0).multiplyScalar(sc);
        show(lanceCore, vis);

        tipStar.position.copy(p).addScaledVector(dir, 0.62);
        tipGlow.position.copy(tipStar.position);
        tipSapphireHalo.position.copy(tipStar.position);
        tipSapphireHalo.scale.setScalar(0.96 * vis);
        tipSapphireHalo.material.opacity = 0.72 * vis;
        tipStar.scale.setScalar(0.56 * vis);
        tipGlow.scale.setScalar(0.84 * vis);
        tipStar.material.rotation = t * 7;
        illuminate(
          p,
          lightTint,
          vis * (lightSpec?.chargeIntensity ?? 2.8) * 1.15,
          lightSpec?.chargeDistance ?? 4.0,
        );
      });

      // Twin high-contrast helical sapphire-starlight ribbons streaming from Briarstag's antlers
      for (let side = 0; side < 2; side++) {
        const sign = side === 0 ? 1 : -1;
        const ribbon = mesh(
          "air",
          surface(
            36,
            6,
            (u, v) => {
              const env = sin(u * PI);
              const ang = u * 9.0 * sign;
              const rad = (0.34 + 0.16 * (v - 0.5)) * env;
              return new V(
                (u - 0.5) * 2.7,
                sin(ang) * rad,
                cos(ang) * rad,
              );
            },
          ),
          side + 2,
          side === 0
            ? [0x092c78, 0x2494ff, 0xe4fbff]
            : [0x123285, 0x3ec2ff, 0xfff5c0],
        );
        ribbon.renderOrder = 2;
        track((t) => {
          const u = sat(t / hit);
          const p = path(u, 0.42);
          ribbon.position.copy(p);
          ribbon.rotation.set(0, yaw, sign * 0.16, "YXZ");
          const vis = sat(t * 10) * sat(1 - after(t) * 6.5);
          ribbon.scale.set(0.88 + 0.35 * u, 1.02, 1.02);
          show(ribbon, vis * 0.96);
        });
      }

      // Impact: crisp celestial star-fracture blades + luminous flash + narrow light shards (preserves target silhouette!)
      const slash = mesh(
        "air",
        surface(
          28,
          6,
          (u, v) => {
            const a = (u - 0.5) * PI * 1.15;
            const r = 0.72 + v * 0.54 * sin(u * PI);
            return new V(sin(a) * r, 0.24 * sin(u * PI), cos(a) * r);
          },
        ),
        5,
        [0x0a2f80, 0x2494ff, 0xfff8cc],
      );
      slash.position.copy(to).add(new V(0, 0.14, 0));

      // 4 razor-sharp intersecting celestial star-fracture rays radiating cleanly out of contact point!
      const rayGeo = surface(6, 12, (u, v) => {
        const a = u * tau;
        const r = (1 - v) * 0.115 * sin(Math.pow(v, 0.45) * PI);
        return new V(cos(a) * r, v * 1.55 * 1.25, sin(a) * r);
      });
      for (let i = 0; i < 4; i++) {
        const ray = mesh(
          "veil",
          rayGeo,
          i + 7,
          i % 2 === 0 ? [0x062f84, 0x2494ff, 0xc8ffff] : [0x8c3008, 0xff930e, 0xffe87a],
        );
        ray.material.blending = THREE.AdditiveBlending;
        ray.material.depthTest = true;
        const angle = (i * PI) / 2 + 0.67;
        ray.position.copy(to).add(polar(cameraAngle, 0.36, 0.08));
        track((t) => {
          const dt = after(t);
          const burst = sat((t - hit + 0.02) * 28) * sat(1 - dt * 4.5);
          if (view) ray.quaternion.copy(view.quaternion);
          else ray.quaternion.identity();
          ray.rotateZ(angle);
          ray.scale.set(1.0, 0.38 + sat((t - hit + 0.015) * 14) * 1.25, 1.0);
          show(ray, burst * 0.98);
        });
      }

      // Narrow directional light fragments piercing behind target!
      const impactDir = to.clone().sub(from).normalize();
      for (let i = 0; i < 8; i++) {
        const shard = mote(
          sparkTex,
          overridePal
            ? i % 2 === 0
              ? overridePal.primary
              : overridePal.core
            : i % 2 === 0
              ? 0x52ccff
              : 0xfff4b0,
          true,
        );
        const spreadA = (i - 3.5) * 0.24;
        const spreadY = ((i % 3) - 1) * 0.28;
        track((t) => {
          const dt = Math.max(0, t - hit);
          const u = sat(dt / 0.42);
          const dir = impactDir.clone().applyAxisAngle(new V(0, 1, 0), spreadA);
          shard.position
            .copy(to)
            .addScaledVector(dir, 0.25 + u * (1.55 + rand(i) * 0.95))
            .add(new V(0, spreadY * u * 1.2, 0));
          shard.scale.setScalar((0.36 + 0.18 * rand(i)) * sin(PI * u));
          shard.material.rotation = spreadA;
        });
      }

      track((t) => {
        const dt = after(t);
        const vis = peak(t) * sat(1 - dt * 4.2);
        slash.rotation.set(0.35, yaw + dt * 2.4, -0.35, "YXZ");
        slash.scale.setScalar(0.52 + sat((t - impactTime + 0.04) * 5.5) * 0.88);
        show(slash, vis * 0.86);
      });
      ring(to, impactTime - 0.03, 1.85, 0.26);
      groundShockRing(
        base,
        impactTime - 0.02,
        2.1,
        0.34,
        overridePal?.primary ?? 0x3b9eff,
        overridePal?.core ?? 0xfff4b8,
      );
      impactCoreGlint(
        to,
        impactTime - 0.01,
        0.58,
        0.16,
        overridePal?.core ?? 0xfff8cc,
        overridePal?.primary ?? 0x3b9eff,
      );
      spray("star", 16);
    }
    function gems(burst: boolean) {
      if (burst) {
        for (let i = 0; i < 5; i++) {
          const a = cameraAngle + [1.03, 1.65, 2.66, 4.18, 5.04][i];
          const p = ahead(a, 0.72 + 0.38 * rand(i));
          for (let j = 0; j < 2; j++) {
            const m = mesh("gem", cuts[i % 3]);
            m.position.copy(p).add(polar(a + 0.85, j * 0.17));
            m.rotation.set(
              0.29 * sin(a),
              -a,
              -0.19 - 0.36 * rand(i + 9) - j * 0.32,
              "YXZ",
            );
            track((t) => {
              const u = sat((t - 0.32 - (i % 4) * 0.034 - j * 0.05) * 7);
              const height =
                [0.86, 1.94, 1.33, 1.65, 0.71][i] *
                (1 - 0.54 * front(a)) *
                (1 - 0.58 * j);
              const w = (0.72 + rand(i + 18) * 0.73) * (1 - 0.51 * j);
              m.scale
                .set(w, height, w)
                .multiplyScalar(u * (1 - 0.59 * sat((t - 0.71) * 4)));
              show(m, tail(t) * u);
            });
          }
        }
      }
      if (burst) {
        for (let i = 0; i < 8; i++) {
          const p = floor(
            path((i + 1) / 9).add(polar(PI / 2 - yaw, 0.21 * sin(i * 2))),
          );
          const start = i * 0.052;
          fx.disc(p, 0.54, start, 0.46, 0.79);
          const sprout = mesh("gem", cuts[i % 3]);
          sprout.position.copy(p);
          sprout.rotation.z = 0.59 * sin(i * 3.7);
          track((t) => {
            const size = sat((t - start) * 11) * sat((start + 0.44 - t) * 4);
            sprout.scale
              .set(0.67, 0.38 + 0.43 * rand(i), 0.78)
              .multiplyScalar(size);
            show(sprout, size);
          });
        }
      } else
        for (let i = 0; i < 5; i++) {
          const m = mesh("gem", cuts[i % 3]);
          const fly = (u: number) =>
            path(u, [0.78, 0.24, 1.48, 0.51, 1.11][i]).add(
              polar(PI * 0.5 - yaw, sin(u * PI) * 0.69 * sin(i * 4)),
            );
          track((t) => {
            const delay = i * 0.047,
              u = sat((t - delay) / (hit - delay));
            const p = fly(u),
              axis = fly(u + 0.01)
                .sub(p)
                .normalize();
            m.position.copy(p);
            m.quaternion.setFromUnitVectors(new V(0, 1, 0), axis);
            m.rotateY(t * (4 + 9 * rand(i)) + i);
            m.rotateX(0.41 * sin(5 * t + i * 2));
            m.scale
              .set(0.38 + 0.69 * rand(i), 0.36 + 0.84 * rand(i + 2), 0.34 + 0.61 * rand(i + 6))
              .multiplyScalar(sat((hit - t) * 25));
            show(m, u > 0 && u < 1 ? 1 : 0);
          });
        }
      for (let i = 0; i < 8; i++)
        puff(
          ahead(i * 2.4, 0.86),
          hit - 0.1 + rand(i) * 0.08,
          0.51,
          0xcaa1eb,
          burst ? 0.86 : 0.32,
        );
      directionalEnergyLines(
        burst ? base.clone().add(new V(0, 0.42, 0)) : from.clone().lerp(to, 0.58),
        burst ? castDir.clone().add(new V(0, 0.55, 0)).normalize() : castDir,
        burst ? 8 : 6,
        burst ? 1.55 : 1.25,
        burst ? impactTime - 0.1 : 0.16,
        burst ? 0.36 : 0.38,
        overridePal?.primary ?? 0xc974ff,
        overridePal?.core ?? 0xffeeff,
        burst ? 0.58 : 0.44,
        burst ? 1.85 : 2.1,
      );
      if (burst) {
        groundShockRing(
          base,
          impactTime - 0.02,
          2.25,
          0.38,
          overridePal?.primary ?? 0xc974ff,
          overridePal?.core ?? 0xfff0ff,
        );
      }
      impactCoreGlint(
        to,
        impactTime - 0.01,
        burst ? 0.58 : 0.48,
        0.16,
        overridePal?.core ?? 0xfff5ff,
        overridePal?.primary ?? 0xb864f5,
      );
      spray("chip", burst ? 9 : 19);
    }
    function frostAttack(burst: boolean) {
      if (burst) {
        // Crystalline glacial eruption ring around target + frosted step trail
        for (let i = 0; i < 6; i++) {
          const a = cameraAngle + (i * tau) / 6 + 0.32;
          const p = ahead(a, 0.7 + 0.34 * rand(i + 4));
          for (let j = 0; j < 2; j++) {
            const m = mesh("gem", cuts[(i + j) % 3]);
            m.position.copy(p).add(polar(a + 0.72, j * 0.16));
            m.rotation.set(
              0.24 * sin(a),
              -a,
              -0.16 - 0.32 * rand(i + 11) - j * 0.28,
              "YXZ",
            );
            track((t) => {
              const u = sat((t - 0.3 - (i % 4) * 0.032 - j * 0.045) * 7.5);
              const height =
                [1.15, 2.05, 1.48, 1.76, 1.24, 1.62][i] *
                (1 - 0.48 * front(a)) *
                (1 - 0.52 * j);
              const w = (0.64 + rand(i + 19) * 0.58) * (1 - 0.48 * j);
              m.scale
                .set(w, height, w)
                .multiplyScalar(u * (1 - 0.56 * sat((t - 0.74) * 4)));
              show(m, tail(t) * u);
            });
          }
        }
        for (let i = 0; i < 8; i++) {
          const p = floor(
            path((i + 1) / 9).add(polar(PI / 2 - yaw, 0.22 * sin(i * 2.1))),
          );
          const start = i * 0.048;
          fx.disc(p, 0.58, start, 0.48, 0.82);
          const spire = mesh("gem", cuts[i % 3]);
          spire.position.copy(p);
          spire.rotation.z = 0.48 * sin(i * 3.1);
          track((t) => {
            const size = sat((t - start) * 11) * sat((start + 0.46 - t) * 4);
            spire.scale
              .set(0.56, 0.46 + 0.48 * rand(i + 3), 0.58)
              .multiplyScalar(size);
            show(spire, size);
          });
        }
      } else {
        // Swift volley of faceted glacial ice spears streaking toward target
        for (let i = 0; i < 6; i++) {
          const m = mesh("gem", cuts[i % 3]);
          const fly = (u: number) =>
            path(u, [0.58, 0.22, 1.12, 0.42, 0.88, 0.68][i]).add(
              polar(PI * 0.5 - yaw, sin(u * PI) * 0.62 * sin(i * 3.4)),
            );
          track((t) => {
            const delay = i * 0.042,
              u = sat((t - delay) / (hit - delay));
            const p = fly(u),
              axis = fly(u + 0.01)
                .sub(p)
                .normalize();
            m.position.copy(p);
            m.quaternion.setFromUnitVectors(new V(0, 1, 0), axis);
            m.rotateY(t * (5 + 8 * rand(i)) + i);
            m.scale
              .set(0.28 + 0.28 * rand(i), 0.72 + 0.64 * rand(i + 2), 0.28 + 0.26 * rand(i + 6))
              .multiplyScalar(sat((hit - t) * 25));
            show(m, u > 0 && u < 1 ? 1 : 0);
          });
        }
      }
      // Crisp glacial frost mist, directional ice shatter lines, ground frost shockwave & ice-star shatter
      for (let i = 0; i < 9; i++)
        puff(
          ahead(i * 2.2, 0.88),
          hit - 0.08 + rand(i) * 0.08,
          0.56,
          0xbcf0ff,
          burst ? 0.92 : 0.45,
        );
      directionalEnergyLines(
        burst ? base.clone().add(new V(0, 0.45, 0)) : from.clone().lerp(to, 0.58),
        burst ? castDir.clone().add(new V(0, 0.48, 0)).normalize() : castDir,
        burst ? 8 : 6,
        burst ? 1.55 : 1.3,
        burst ? impactTime - 0.08 : 0.15,
        burst ? 0.34 : 0.38,
        overridePal?.primary ?? 0x7cd4ff,
        overridePal?.core ?? 0xf2fdff,
        burst ? 0.62 : 0.4,
        burst ? 1.9 : 2.15,
      );
      if (burst) {
        groundShockRing(
          base,
          impactTime - 0.02,
          2.3,
          0.38,
          overridePal?.primary ?? 0x7cd4ff,
          overridePal?.core ?? 0xf4feff,
        );
      }
      impactCoreGlint(
        to,
        impactTime - 0.01,
        burst ? 0.58 : 0.48,
        0.16,
        overridePal?.core ?? 0xf6ffff,
        overridePal?.primary ?? 0x74d2ff,
      );
      spray("chip", burst ? 12 : 16);
      spray("star", burst ? 14 : 9);
    }
    function dragonAttack(comet: boolean) {
      if (!comet) {
        // Dragonbreath: sweeping royal indigo-violet astral energy beam + spiraling plasma rings + starlight bursts
        const beamVec = to.clone().sub(from);
        const beamLen = Math.max(0.4, beamVec.length());
        const beamDir = beamVec.clone().normalize();
        const beamGeo = surface(24, 18, (u, v) => {
          const r = (0.14 + 0.34 * v) * (0.92 + 0.14 * sin(v * 14.0 + u * tau * 2.0));
          return polar(tau * u, r, v * beamLen);
        });
        const outerBeam = mesh("flame", beamGeo, 0);
        const coreBeam = mesh("bolt", beamGeo, 1, [0x4c2eb8, 0xb89eff, 0xfff3c4]);
        coreBeam.material.blending = THREE.AdditiveBlending;
        coreBeam.material.depthTest = true;
        outerBeam.position.copy(from);
        coreBeam.position.copy(from);
        outerBeam.quaternion.setFromUnitVectors(new V(0, 1, 0), beamDir);
        coreBeam.quaternion.setFromUnitVectors(new V(0, 1, 0), beamDir);
        track((t) => {
          const extend = sat(t / (impactTime * 0.85));
          const fade = sat(t * 9) * sat((1.05 - t) * 3.8);
          outerBeam.scale.set(0.85 + 0.35 * peak(t), Math.max(0.05, extend), 0.85 + 0.35 * peak(t));
          coreBeam.scale.set(0.42 + 0.22 * peak(t), Math.max(0.05, extend), 0.42 + 0.22 * peak(t));
          outerBeam.rotateY(0.08);
          show(outerBeam, fade * 0.84);
          show(coreBeam, fade);
        });
        for (let i = 0; i < 6; i++) {
          const ringGeo = new THREE.TorusGeometry(0.46 + 0.08 * (i % 3), 0.045, 10, 28);
          const ringMesh = mesh("bolt", ringGeo, i, [0x3d2294, 0x997dff, 0xffe8a6]);
          ringMesh.material.blending = THREE.AdditiveBlending;
          ringMesh.material.depthTest = true;
          ringMesh.quaternion.setFromUnitVectors(new V(0, 0, 1), beamDir);
          track((t) => {
            const delay = i * 0.055;
            const u = sat((t - delay) / (impactTime + 0.18 - delay));
            ringMesh.position.copy(from).addScaledVector(beamDir, beamLen * u);
            const sc = (0.45 + 1.05 * u) * sin(PI * u);
            ringMesh.scale.setScalar(Math.max(0.01, sc));
            show(ringMesh, sin(PI * u));
          });
        }
        // Silhouette-safe bloom core glint + directional astral slipstream lines + ground shockwave ring
        impactCoreGlint(
          to,
          impactTime - 0.01,
          0.58,
          0.18,
          overridePal?.core ?? 0xfff3c4,
          overridePal?.primary ?? 0x8f74f0,
        );
        directionalEnergyLines(
          from.clone().lerp(to, 0.56),
          beamDir,
          8,
          1.7,
          0.1,
          0.46,
          overridePal?.primary ?? 0x9675ff,
          overridePal?.core ?? 0xffe8a6,
          0.42,
          beamLen * 0.78,
        );
        groundShockRing(
          base,
          impactTime - 0.02,
          2.25,
          0.38,
          overridePal?.primary ?? 0x8664f2,
          overridePal?.core ?? 0xffe8a6,
        );
        for (let i = 0; i < 8; i++)
          puff(
            ahead(i * 2.1, 0.95),
            hit - 0.06 + rand(i) * 0.08,
            0.54,
            i % 2 ? 0x9c82ff : 0xffe6a3,
            0.78,
          );
        spray("star", 18);
      } else {
        // Cometburst: blazing golden-violet celestial comet plunging from upper sky + astral shockwave ring on impact
        const skyStart = cometSkyStart;
        const cometHead = mesh("flash", sphere, 0, [0x4024a3, 0xb88cff, 0xfff7cc]);
        cometHead.material.blending = THREE.AdditiveBlending;
        cometHead.material.depthTest = true;
        const cometTailGeo = surface(20, 14, (u, v) =>
          polar(tau * u, 0.52 * (1 - v) * (1 - 0.3 * v), v * 3.1),
        );
        const cometTail = mesh("flame", cometTailGeo, 1, [0x2a146b, 0x7e5ce6, 0xffe08a]);
        const diveDir = to.clone().sub(skyStart).normalize();
        cometTail.quaternion.setFromUnitVectors(new V(0, 1, 0), diveDir.clone().negate());
        track((t) => {
          const u = sat(t / impactTime);
          const ease = u * u * (0.4 + 0.6 * u);
          const p = skyStart.clone().lerp(to, ease);
          cometHead.position.copy(p);
          cometTail.position.copy(p);
          const alive = sat((impactTime + 0.045 - t) * 20);
          cometHead.scale.setScalar((0.34 + 0.22 * u) * alive);
          cometTail.scale.set(0.85 * alive, (0.65 + 0.55 * u) * alive, 0.85 * alive);
          show(cometHead, u > 0 ? alive : 0);
          show(cometTail, u > 0 ? alive * 0.9 : 0);
        });
        // Angled sky-to-ground meteor slipstream energy lines framing the dive
        directionalEnergyLines(
          skyStart.clone().lerp(to, 0.68),
          diveDir,
          9,
          2.05,
          0.12,
          0.48,
          overridePal?.primary ?? 0xb084ff,
          overridePal?.core ?? 0xfff2b2,
          0.56,
          3.4,
        );
        for (let i = 0; i < 4; i++) {
          const shard = mesh("gem", cuts[i % 3], i, [0x3d2294, 0x997dff, 0xffe8a6]);
          const sideOffset = polar(i * (PI / 2) + 0.5, 0.9 + 0.4 * rand(i), 0.6 * rand(i + 2));
          const sStart = skyStart.clone().add(sideOffset);
          const sEnd = to.clone().add(polar(i * (PI / 2), 0.72, 0.1));
          const sDir = sEnd.clone().sub(sStart).normalize();
          shard.quaternion.setFromUnitVectors(new V(0, 1, 0), sDir);
          track((t) => {
            const delay = 0.04 + i * 0.04;
            const u = sat((t - delay) / (impactTime - delay));
            shard.position.copy(sStart).lerp(sEnd, u * u);
            const sc = sat((impactTime + 0.05 - t) * 16) * (u > 0 ? 1 : 0);
            shard.scale.set(0.24 * sc, 0.58 * sc, 0.24 * sc);
            show(shard, sc);
          });
        }
        // Expanding golden-violet astral shockwave rings on comet touchdown (depthTest=true, additive)
        for (let r = 0; r < 2; r++) {
          const waveGeo = new THREE.TorusGeometry(0.55, r === 0 ? 0.09 : 0.05, 10, 36);
          const waveMesh = mesh("bolt", waveGeo, r + 4, r === 0 ? [0x3b2294, 0x8f74f0, 0xffe8a6] : [0x6e47c9, 0xffd269, 0xfffbe0]);
          waveMesh.material.blending = THREE.AdditiveBlending;
          waveMesh.material.depthTest = true;
          waveMesh.rotation.x = PI * 0.5;
          waveMesh.position.copy(floor(to)).add(new V(0, 0.2 + r * 0.16, 0));
          track((t) => {
            const u = sat((t - impactTime + 0.02 - r * 0.05) / 0.52);
            const sc = 0.45 + 3.4 * (1 - (1 - u) * (1 - u));
            waveMesh.scale.set(sc, sc, 1);
            show(waveMesh, u > 0 && u < 1 ? (1 - u) * (1 - u) * 0.95 : 0);
          });
        }
        groundShockRing(
          base,
          impactTime - 0.02,
          2.65,
          0.44,
          overridePal?.primary ?? 0xb084ff,
          overridePal?.core ?? 0xfff4bc,
        );
        impactCoreGlint(
          to,
          impactTime - 0.01,
          0.64,
          0.18,
          overridePal?.core ?? 0xfff8cc,
          overridePal?.primary ?? 0xb084ff,
        );
        for (let i = 0; i < 10; i++)
          puff(
            ahead(i * 2.3, 1.15),
            hit - 0.05 + rand(i) * 0.09,
            0.66,
            i % 2 ? 0xffd778 : 0x997dff,
            0.92,
          );
        spray("chip", 10);
        spray("star", 22);
      }
    }
    function foliageAttack(roots: boolean) {
      if (!roots) {
        const band = mesh(
          "air",
          surface(
            40,
            8,
            (u, v) =>
              new V(
                (u - 0.5) * 2.68,
                (0.41 * (v - 0.5) + 0.44) * sin(PI * u),
                0.31 * sin(PI * u),
              ),
          ),
          3,
          [0x032510, 0x397b11, 0xfffc56],
        );
        const blade = solid(surface(40, 1, (u, v) =>
          new V((u - 0.5) * 2.68, (0.56 + 0.075 * v) * sin(PI * u), 0.31 * sin(PI * u)),
        ), 0xffef57);
        band.add(blade);
        track((t) => {
          blade.material.opacity = sat(t * 7) * sat(1 - after(t) * 8);
        });
        track((t) => {
          band.position
            .copy(path(sat(t / hit), 0.64))
            .add(polar(cameraAngle, 0.63 * peak(t)));
          band.position.add(polar(-yaw, after(t) * 5));
          band.rotation.set(0, yaw, 0.28 + 0.22 * peak(t), "YXZ");
          show(band, sat(t * 7) * sat(1 - after(t) * 6));
        });
        for (let i = 0; i < 7; i++) {
          const leaf = solid(vane, 0xffffff, i % 4),
            r = rand(i);
          band.add(leaf);
          track((t) => {
            const u = (i + 0.5) / 7,
              a = t * (8 + r * 6) + u * 6;
            leaf.position.set(
              (u - 0.5) * 2.68,
              0.44 * sin(PI * u) + (i % 2 ? 0.24 : -0.24) + 0.08 * sin(a),
              0.31 * sin(PI * u) + 0.16 * cos(a),
            );
            leaf.rotation.set(
              0.66 * sin(a),
              0.86 * cos(t * 11 + i),
              -1.13 + 0.55 * sin(a + i),
            );
            leaf.scale
              .set(0.24, 0.46, 0.25)
              .multiplyScalar(
                (0.65 + 0.55 * r) * sat(t * 7) * sat(1 - after(t) * 7),
              );
          });
        }
        const slash = mesh("air", surface(72, 6, (u, v) =>
          polar(tau * u, 0.8 + v * (0.2 + 0.09 * sin(6 * tau * u)), 0.06 * v),
        ), 3, [0x09291c, 0xb2e92c, 0xffeb61]);
        slash.position.copy(to);
        slash.rotation.z = -0.32;
        track((t) => {
          const u = sat(after(t) / 0.26);
          slash.scale.setScalar(0.44 + 1.65 * Math.sqrt(u));
          show(slash, t >= hit ? 1 - u * u : 0);
        });
        for (let i = 0; i < 5; i++)
          puff(ahead(i * 2.4, 0.7), hit + i * 0.012, 0.39, 0xdfb578, 0.92);
        directionalEnergyLines(
          from.clone().lerp(to, 0.6),
          castDir,
          6,
          1.35,
          0.16,
          0.38,
          overridePal?.primary ?? 0x6fdc50,
          overridePal?.core ?? 0xeaff7a,
          0.46,
          2.05,
        );
        groundShockRing(
          base,
          impactTime - 0.02,
          1.85,
          0.32,
          overridePal?.primary ?? 0x6fdc50,
          overridePal?.core ?? 0xeaff7a,
        );
        impactCoreGlint(
          to,
          impactTime - 0.01,
          0.46,
          0.16,
          overridePal?.core ?? 0xf0ff8c,
          overridePal?.primary ?? 0x6fdc50,
        );
        spray("leaf", 13);
        return;
      }
      // Grow along the curve in a local frame so the root keeps its volume at the bends.
      for (let i = 0; i < 7; i++) {
        const side = i % 2 ? 1 : -1;
        const travel = i >= 2;
        const at = travel ? floor(path((i - 1) * 0.15)) : base;
        const point = (x: number, y: number, z: number) =>
          polar(cameraAngle, z * (travel ? 1 : 0.82), y + 0.09 * sin(i * 4 + x * 7))
            .add(polar(cameraAngle - PI / 2, x * side * (travel ? 1 : 0.84)));
        const curve = new THREE.CatmullRomCurve3([
          point(1.09, -0.13, 0.31),
          point(0.88, 0.24, 0.41),
          point(0.91, 0.58, 0.2),
          point(0.66, 0.78, 0.16),
          point(0.46, 0.63, 0.47),
          point(0.08, 0.52 + 0.24 * (i % 2), 0.59),
          point(-0.27, 0.68 + 0.22 * (i % 2), 0.45),
          point(-0.34, 0.84 + 0.19 * (i % 2), 0.24),
        ]);
        const rootGeo = new THREE.TubeGeometry(curve, 44, 1, 12, false);
        const pos = rootGeo.attributes.position,
          uv = rootGeo.attributes.uv;
        for (let j = 0; j < pos.count; j++) {
          const v = uv.getX(j),
            u = uv.getY(j),
            c = curve.getPointAt(v);
          const r =
            0.196 *
            (1 - 0.97 * v ** 1.6) *
            (1 + 0.15 * sin(v * 31 + u * tau * 3) + 0.11 * cos(v * 16));
          const q = new V()
            .fromBufferAttribute(pos, j)
            .sub(c)
            .multiplyScalar(r)
            .add(c);
          pos.setXYZ(j, q.x, q.y, q.z);
          uv.setXY(j, u, v);
        }
        rootGeo.computeVertexNormals();
        const root = mesh("bark", rootGeo, i);
        root.position.copy(at);
        for (let j = 0; j < (travel ? 0 : 7); j++) {
          const bud = j % 2 === 0;
          const atBranch = 0.17 + j * 0.12;
          if (bud) {
            const fork = curve.getPointAt(atBranch);
            const reach = side * (0.11 + 0.23 * rand(i * 8 + j));
            const twig = new THREE.CatmullRomCurve3([
              fork, fork.clone().add(new V(reach, 0.14, -0.06)),
              fork.clone().add(new V(reach * 1.23, 0.23 + 0.21 * rand(j), 0.05)),
            ]);
            const branch = mesh("bark", new THREE.TubeGeometry(twig, 8, 0.042, 5), j);
            root.add(branch);
          }
          const m = solid(
            bud ? crystal : vane,
            bud ? 0xe1a45c : 0xffffff,
            bud ? undefined : 0,
          );
          m.position.copy(curve.getPointAt(atBranch));
          m.scale.set(bud ? 0.28 : 0.19, bud ? 0.27 : 0.39, 0.25);
          m.rotation.z = side * (j % 3 === 0 ? -1.09 : 0.54);
          root.add(m);
        }
        track((t) => {
          const age = t - (travel ? (i - 2) * 0.078 : 0.314 + 0.03 * i);
          const rise = sat(age * 6),
            sink = sat((age - (travel ? 0.15 : 0.34)) * 4.65);
          const size = travel ? 0.59 : 1;
          root.scale.set(size, size * rise * (1 - 0.54 * sink), size);
          root.position.y =
            at.y - size * (0.23 * (1 - rise) + 0.86 * sink * sink);
          root.rotation.y = side * (0.53 * (1 - rise) - 0.52 * sink);
          show(root, rise * (1 - sink));
        });
      }
      groundShockRing(
        base,
        impactTime - 0.02,
        1.75,
        0.34,
        overridePal?.primary ?? 0x2ec45a,
        overridePal?.core ?? 0xd9ff69,
      );
      impactCoreGlint(
        to,
        impactTime - 0.01,
        0.44,
        0.16,
        overridePal?.core ?? 0xe8ff8a,
        overridePal?.primary ?? 0x2ec45a,
      );
      spray("soil", 16);
      spray("leaf", 5);
    }

    function water(wave: boolean) {
      if (wave) {
        for (let i = 0; i < 2; i++) {
          const sheet = mesh(
            "water",
            surface(36, 24, (u, v) => {
              const x = u * 2 - 1,
                angle = v * 3.97;
              const lip = 0.13 * sin(23 * u) + 0.065 * cos(57 * u);
              return new V(
                0.52 * (1 - cos(angle)) - 0.46 * sin(angle) - x * x * 0.61,
                (v * 0.65 + 1.51 * sin(v * 2.76) + lip * v) *
                  (1 - 0.46 * x * x),
                x * 1.14,
              );
            }),
            i * 3,
          );
          track((t) => {
            const u = sat((t - i * 0.076) / (hit - i * 0.076)),
              fold = sat((t - 0.46 + i * 0.019) * 6.45);
            sheet.position
              .copy(floor(path(u)))
              .add(polar(-yaw, -0.52 - 0.3 * i));
            sheet.rotation.y = yaw;
            // Hand the crest to the side jets before the two sheets overlap.
            const contactFade = 1 - (0.91 + i * 0.07) * THREE.MathUtils.smoothstep(u, 0.75, 1);
            sheet.scale.set(1 - 0.18 * fold, (1 - i * 0.3) * sat(t * 7), 1 + 0.28 * fold);
            show(
              sheet,
              (0.92 - 0.22 * fold) * contactFade * sat(t * 7) * sat(1 - after(t) * 5.8),
              fold,
            );
          });
        }
        // Twin whitewater split-wings parting AROUND left & right of target + directional spray wake behind!
        for (const side of [-1, 1]) {
          const wing = mesh(
            "water",
            surface(34, 18, (u, v) => {
              // u follows the breaking crest, v rolls the lip back over the foam.
              const taper = sin(PI * u) ** 0.7;
              const curl = v * 2.28;
              const lip = (0.08 * sin(29 * u) + 0.05 * cos(47 * u)) * v;
              return new V(
                0.24 - 1.15 * u + 0.22 * taper * (1 - cos(curl)),
                0.09 + taper * (0.22 + 1.19 * sin(curl) + lip),
                side * (0.65 + 0.98 * sin(u * 2.64) + taper * (0.41 * sin(curl + 0.6) + lip)),
              );
            }),
            side > 0 ? 8 : 9,
            [0x045675, 0x39cde6, 0xf4ffff],
          );
          wing.position.copy(base);
          // Spread across the camera plane, curling back behind the actor.
          wing.rotation.y = -cameraAngle - side * 0.31;
          track((t) => {
            const dt = after(t);
            const open = sat((t - hit + 0.105) * 6.4);
            const vis = open * sat(1 - dt * 3.0);
            wing.scale.set(0.44 + open * 0.45, 0.55 + open * 0.72, 0.73 + open * 0.46);
            show(wing, vis * (side * sin(cameraAngle + yaw) > 0 ? 0.74 : 0.98), sat(dt * 1.8));
          });
        }
        for (let i = 0; i < 29; i++) {
          const foam = mesh("soap", sphere, i);
          const start = rand(i) * 0.38;
          track((t) => {
            const u = sat((t - start) / 0.28);
            show(foam, sin(u * PI));
            foam.position
              .copy(floor(path(sat(t / hit))))
              .add(
                polar(
                  PI / 2 - yaw,
                  rand(i + 7) * 1.8 - 0.9,
                  1.1 + 0.52 * rand(i + 3) + u * 1.1 - 1.8 * u * u,
                ),
              );
            foam.scale.setScalar(0.081 * sin(u * PI));
            foam.scale.y *= 1.64;
          });
        }
        // Directional hydro-surge current lines + ground tidal shockwave ring
        directionalEnergyLines(
          from.clone().lerp(to, 0.56).add(new V(0, 0.38, 0)),
          castDir,
          8,
          1.6,
          0.14,
          0.42,
          overridePal?.primary ?? 0x22c8e8,
          overridePal?.core ?? 0xe6ffff,
          0.62,
          2.25,
        );
        groundShockRing(
          base,
          impactTime - 0.02,
          2.35,
          0.38,
          overridePal?.primary ?? 0x0ea6cc,
          overridePal?.core ?? 0xd8ffff,
        );
        impactCoreGlint(
          to,
          impactTime - 0.01,
          0.54,
          0.16,
          overridePal?.core ?? 0xe8ffff,
          overridePal?.primary ?? 0x24cbe0,
        );
      } else {
        for (let i = 0; i < 12; i++) {
          const b = mesh("soap", sphere, i);
          const delay = rand(i) * 0.21;
          track((t) => {
            const u = sat((t - delay) / (hit - delay));
            b.position
              .copy(path(u, 0.34 + rand(i + 4) * 0.76))
              .add(
                polar(
                  PI / 2 - yaw,
                  0.34 * sin(9 * t + i) * sin(PI * u),
                  0.16 * sin(i + t * 12),
                ),
              );
            b.scale.setScalar(
              (0.068 + 0.256 * rand(i + 9) ** 2) *
                sat(u * 9) *
                sat((hit - t) * 26),
            );
            b.scale.x *= 1 + 0.13 * cos(t * 18 + i);
            b.scale.y *= 1 + 0.124 * sin(t * 21 + i);
            show(b, u > 0 && u < 1 ? 1 : 0);
          });
        }
        const crown = mesh("water", surface(96, 10, (u, v) => {
          const a = tau * u;
          const spike = (0.5 + 0.5 * sin(11 * a + sin(5 * a))) ** 3;
          const height = (0.36 + spike * (0.83 + 0.33 * cos(7 * a))) * (1 - 0.82 * front(a));
          return polar(a, 0.52 + 0.54 * v + v * v * (0.21 + 0.25 * spike), height * v);
        }), 8, [0x003b73, 0x10cafa, 0xffffff]);
        const froth = mesh("water", surface(80, 4, (u, v) =>
          polar(tau * u, 0.8 + 0.2 * v + 0.045 * sin(13 * tau * u), 0.12 * v),
        ), 4, [0x006f95, 0xabfaff, 0xffffff]);
        froth.position.copy(base);
        froth.position.y += 0.09;
        track((t) => {
          const u = sat(after(t) / 0.4);
          const spread = Math.sqrt(u);
          crown.position.copy(base);
          crown.position.y += 0.25 * (1 - u);
          crown.scale.set(0.58 + spread, (0.5 + sin(PI * spread)) * (1 - u), 0.58 + spread);
          froth.scale.setScalar(0.56 + 1.65 * spread);
          show(crown, t >= hit ? 0.94 * (1 - u ** 1.5) : 0);
          show(froth, t >= hit ? 1 - u : 0);
        });
        for (let i = 0; i < 16; i++) {
          const foam = mesh("soap", sphere, i, [0x17799e, 0xb4faff, 0xffffff]);
          const a = i * 2.4;
          track((t) => {
            const u = sat((t - hit + 0.035 - 0.055 * rand(i)) / 0.29);
            foam.position.copy(to).add(polar(cameraAngle, 0.48)).add(polar(a, 0.41 + u * (0.52 + rand(i)),
              1.6 * u * (1 - u) + 0.31 * sin(i)));
            foam.scale.setScalar((0.04 + 0.052 * rand(i + 3)) * sin(u * PI));
            show(foam, sin(PI * u));
          });
        }
        groundShockRing(
          base,
          impactTime - 0.02,
          1.55,
          0.3,
          overridePal?.primary ?? 0x24cbe0,
          overridePal?.core ?? 0xdcffff,
        );
        impactCoreGlint(
          to,
          impactTime - 0.01,
          0.46,
          0.15,
          overridePal?.core ?? 0xe8ffff,
          overridePal?.primary ?? 0x36d6ec,
        );
      }
      spray("drop", wave ? 37 : 36);
    }
    switch (vfx) {
      case "windburst":
      case "gust":
        current(vfx === "windburst");
        break;
      case "sparkburst":
      case "lightning":
        electricity(vfx === "sparkburst");
        break;
      case "fireburst":
      case "fireball":
        fire(vfx === "fireball");
        break;
      case "starlight_horn":
        starlightHorn();
        break;
      case "starlight":
        stars();
        break;
      case "crystalburst":
      case "shards":
        gems(vfx === "crystalburst");
        break;
      case "iceburst":
      case "frost":
        frostAttack(vfx === "iceburst");
        break;
      case "dragonbreath":
      case "cometburst":
        dragonAttack(vfx === "cometburst");
        break;
      case "leafstorm":
      case "vines":
        foliageAttack(vfx === "vines");
        break;
      case "wave":
      case "bubble":
        water(vfx === "wave");
        break;
    }
  }

  function spawnCrispRing(
    pos: THREE.Vector3,
    opts: {
      color: number;
      startScale: number;
      endScale: number;
      duration: number;
      opacity?: number;
      yOffset?: number;
      riseY?: number;
      delay?: number;
      thin?: boolean;
      additive?: boolean;
      tiltX?: number;
      tiltZ?: number;
      spinY?: number;
      bellOpacity?: boolean;
    },
  ) {
    const delay = opts.delay ?? 0;
    const totalDur = delay + opts.duration;
    const mat = new THREE.MeshBasicMaterial({
      color: opts.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: opts.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(opts.thin ? innerShockRing : shockRing, mat);
    const baseY = pos.y + (opts.yOffset ?? 0.05);
    mesh.position.set(pos.x, baseY, pos.z);
    mesh.rotation.set(
      (opts.tiltX ?? -Math.PI * 0.5),
      0,
      opts.tiltZ ?? 0,
    );
    mesh.visible = false;
    vfxGroup.add(mesh);

    const peakOpacity = opts.opacity ?? 0.72;
    const riseY = opts.riseY ?? 0;
    const spinY = opts.spinY ?? 0;

    active.push({
      age: 0,
      duration: totalDur,
      update: (t) => {
        const sec = t * totalDur;
        if (sec < delay) {
          mesh.visible = false;
          return;
        }
        mesh.visible = true;
        const u = sat((sec - delay) / Math.max(0.01, opts.duration));
        const ease = 1 - (1 - u) * (1 - u);
        const sc = THREE.MathUtils.lerp(opts.startScale, opts.endScale, ease);
        mesh.scale.set(sc, sc, 1);
        mesh.position.y = baseY + riseY * ease;
        if (spinY !== 0) {
          mesh.rotation.z = (opts.tiltZ ?? 0) + u * spinY;
        }
        mat.opacity = opts.bellOpacity
          ? Math.sin(u * Math.PI) * peakOpacity
          : (1 - u) * (1 - u) * peakOpacity;
      },
      cleanup: () => {
        vfxGroup.remove(mesh);
        mat.dispose();
      },
    });
  }

  function spawnCaptureLockRing(pos: THREE.Vector3) {
    // Twin expanding golden lock rings + crisp starlight halo
    spawnCrispRing(pos, {
      color: 0xffe46a,
      startScale: 0.24,
      endScale: 1.65,
      duration: 0.44,
      opacity: 0.92,
      yOffset: 0.22,
    });
    spawnCrispRing(pos, {
      color: 0xfff6be,
      startScale: 0.18,
      endScale: 2.15,
      duration: 0.5,
      delay: 0.06,
      opacity: 0.76,
      yOffset: 0.26,
      thin: true,
    });

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfff7cc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const halo = new THREE.Mesh(innerShockRing, haloMat);
    halo.position.set(pos.x, pos.y + 0.3, pos.z);
    vfxGroup.add(halo);

    active.push({
      age: 0,
      duration: 0.42,
      update: (u) => {
        const ease = 1 - (1 - u) * (1 - u);
        const hSc = 0.22 + ease * 0.95;
        halo.scale.set(hSc, hSc, 1);
        if (view) halo.quaternion.copy(view.quaternion);
        haloMat.opacity = (1 - u) * (1 - u) * 0.88;
      },
      cleanup: () => {
        vfxGroup.remove(halo);
        haloMat.dispose();
      },
    });
  }

  function spawnCeremonyLightPulse(
    pos: THREE.Vector3,
    kind: CeremonyLightKind,
    opts?: { colorHex?: number; heavy?: boolean; bell?: boolean; riseY?: number },
  ) {
    const spec = ceremonyLightSpec(kind, opts?.heavy);
    const tint =
      typeof opts?.colorHex === "number" && Number.isFinite(opts.colorHex)
        ? opts.colorHex
        : spec.tintHex;
    const riseY = opts?.riseY ?? 0;
    const lightPos = new THREE.Vector3();
    active.push({
      age: 0,
      duration: spec.duration,
      update: (u) => {
        const sec = u * spec.duration;
        const power = opts?.bell
          ? computeCeremonyLightEnvelope(sec, spec.duration, spec.peakPower)
          : computeContactLightEnvelope(sec, spec.duration, spec.peakPower);
        if (power <= 0.001) return;
        lightPos.set(pos.x, pos.y + spec.yLift + riseY * u, pos.z);
        illuminate(lightPos, tint, power, spec.distance);
      },
      cleanup: () => {},
    });
  }

  function spawnCaptureOrb(opts: CaptureSequenceOpts) {
    const orbGroup = (orbTemplate ?? fallbackOrb).clone(true);
    let orbPower = 3.2;
    let orbLightColor = 0x78f4e8;
    let orbLightDistance = 4.0;
    orbGroup.position.copy(opts.fromPos);
    vfxGroup.add(orbGroup);

    // Grounded soft AO contact shadow disc planted flush on terrainHeight
    const initGroundY = terrainHeight(opts.fromPos.x, opts.fromPos.z);
    const initShadow = computeOrbShadowParams(
      Math.max(0, opts.fromPos.y - initGroundY),
    );
    const shadowMat = new THREE.MeshBasicMaterial({
      map: orbShadowTex,
      transparent: true,
      opacity: initShadow.opacity,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(orbShadowPlane, shadowMat);
    shadowDisc.position.set(
      opts.fromPos.x,
      initGroundY + initShadow.yOffset,
      opts.fromPos.z,
    );
    shadowDisc.scale.set(initShadow.scale, 1, initShadow.scale);
    shadowDisc.renderOrder = -1;
    vfxGroup.add(shadowDisc);

    const landPos = new THREE.Vector3(
      opts.targetPos.x,
      terrainHeight(opts.targetPos.x, opts.targetPos.z),
      opts.targetPos.z,
    );
    const hoverHeight = 1.55;
    const hoverPos = new THREE.Vector3(
      opts.targetPos.x,
      landPos.y + hoverHeight,
      opts.targetPos.z,
    );

    const roll = Math.random();
    const breakoutWiggles: 1 | 2 | 3 = roll < 0.25 ? 1 : roll < 0.7 ? 2 : 3;
    const override = opts.wiggleCountOverride;
    const maxWiggles: 1 | 2 | 3 =
      override === 1 || override === 2 || override === 3
        ? override
        : opts.willCatch
          ? 3
          : breakoutWiggles;

    const throwEnd = 0.65;
    const absorbEnd = 1.25;
    const dropEnd = 1.9;
    const wiggleEnd = dropEnd + maxWiggles * 1.0;
    const clickTime = wiggleEnd + 0.35;
    const resultTime = opts.willCatch ? clickTime + 0.38 : wiggleEnd;
    const duration = opts.willCatch ? resultTime + 0.08 : wiggleEnd + 0.16;

    let throwBlurFired = false;
    let trailAcc = 0;
    let trailToggle = false;
    let absorbed = false;
    let bounce1Fired = false;
    let bounce2Fired = false;
    let bounce3Fired = false;
    let wiggled = 0;
    let wiggle2LandDust = false;
    let clicked = false;
    let finished = false;
    const prevPos = opts.fromPos.clone();
    const tmpLightPos = new THREE.Vector3();

    const triggerBounce = (idx: 1 | 2 | 3) => {
      opts.onBounce?.(idx);
      if (idx === 1) {
        spawnDustPuff(landPos, 0xd8cca8);
        spawnCrispRing(landPos, {
          color: 0xd8f5ec,
          startScale: 0.18,
          endScale: 0.78,
          duration: 0.24,
          opacity: 0.62,
          yOffset: 0.05,
        });
      } else if (idx === 2) {
        spawnDustPuff(landPos, 0xd8cca8);
        spawnCrispRing(landPos, {
          color: 0xe6f2dc,
          startScale: 0.15,
          endScale: 0.54,
          duration: 0.2,
          opacity: 0.48,
          yOffset: 0.045,
          thin: true,
        });
      } else {
        spawnParticles(landPos, 3, {
          tex: "smoke",
          color: 0xd8cca8,
          speed: 0.75,
          startSize: 0.18,
          endSize: 0.36,
          life: 0.28,
          upBias: 0.45,
          gravity: 0.9,
          opacity: 0.38,
          additive: false,
        });
        spawnCrispRing(landPos, {
          color: 0xefe9d2,
          startScale: 0.12,
          endScale: 0.34,
          duration: 0.16,
          opacity: 0.34,
          yOffset: 0.04,
          thin: true,
        });
      }
    };

    const spawnAbsorbVortex = () => {
      // 2 rising contracting starlight vortex rings (silhouette-clean, zero white cube!)
      spawnCrispRing(landPos, {
        color: 0x8ef8f0,
        startScale: 1.08,
        endScale: 0.18,
        duration: 0.46,
        delay: 0.0,
        opacity: 0.82,
        yOffset: 0.14,
        riseY: hoverHeight - 0.18,
        spinY: 3.4,
        bellOpacity: true,
      });
      spawnCrispRing(landPos, {
        color: 0xfff0b0,
        startScale: 0.92,
        endScale: 0.14,
        duration: 0.42,
        delay: 0.15,
        opacity: 0.74,
        yOffset: 0.2,
        riseY: hoverHeight - 0.22,
        thin: true,
        spinY: -4.2,
        bellOpacity: true,
      });

      // Inward-spiraling motes pulling cleanly from target toward hovering orb
      const moteCount = 16;
      const moteGroup = new THREE.Group();
      vfxGroup.add(moteGroup);
      const motes: Array<{
        sprite: THREE.Sprite;
        mat: THREE.SpriteMaterial;
        angle0: number;
        radius0: number;
        y0: number;
        delay: number;
        size0: number;
      }> = [];
      for (let i = 0; i < moteCount; i++) {
        const isGold = i % 3 === 0;
        const mat = new THREE.SpriteMaterial({
          map: i % 2 === 0 ? starTex : sparkTex,
          color: isGold ? 0xffe896 : 0x8cfcf2,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const sprite = new THREE.Sprite(mat);
        moteGroup.add(sprite);
        motes.push({
          sprite,
          mat,
          angle0: (i / moteCount) * tau + rand(i + 3) * 0.4,
          radius0: 0.7 + rand(i + 11) * 0.38,
          y0: landPos.y + 0.18 + rand(i + 19) * 0.68,
          delay: (i % 4) * 0.035,
          size0: 0.2 + rand(i + 27) * 0.12,
        });
      }

      const vortexDur = 0.56;
      active.push({
        age: 0,
        duration: vortexDur,
        update: (t) => {
          const s = t * vortexDur;
          for (const m of motes) {
            const u = sat((s - m.delay) / Math.max(0.1, vortexDur - m.delay));
            if (u <= 0 || u >= 1) {
              m.sprite.visible = false;
              continue;
            }
            m.sprite.visible = true;
            const pull = u * u;
            const radius = m.radius0 * (1 - pull) + 0.04;
            const ang = m.angle0 + u * 5.8;
            const y = THREE.MathUtils.lerp(m.y0, hoverPos.y + 0.08, Math.pow(u, 0.82));
            m.sprite.position.set(
              landPos.x + Math.cos(ang) * radius,
              y,
              landPos.z + Math.sin(ang) * radius,
            );
            const sc = m.size0 * (1 - 0.65 * u) * Math.sin(u * Math.PI);
            m.sprite.scale.set(sc, sc, 1);
            m.mat.rotation = ang;
            m.mat.opacity = Math.sin(u * Math.PI) * 0.9;
          }
        },
        cleanup: () => {
          vfxGroup.remove(moteGroup);
          for (const m of motes) m.mat.dispose();
        },
      });
    };

    const absorbLight = ceremonyLightSpec("capture_absorb");
    const clickLight = ceremonyLightSpec("capture_click");

    active.push({
      age: 0,
      duration,
      update: (t, dt) => {
        const sec = t * duration;
        let impactSquash = 0;
        let wiggleShadowBoost = 0;

        if (sec < throwEnd) {
          // Phase 1 (0.00s - 0.65s): High spinning arc throw with cyan-gold kinetic trail & velocity stretch
          const u = sec / throwEnd;
          orbGroup.position.lerpVectors(opts.fromPos, hoverPos, u);
          orbGroup.position.y += Math.sin(u * Math.PI) * 2.15;

          const speed = dt > 0.0001 ? orbGroup.position.distanceTo(prevPos) / dt : 0;
          const stretch = sat((speed - 3.0) / 14.0) * Math.sin(u * Math.PI) * 0.24;
          const sy = 1 + stretch;
          const sxz = 1 / Math.sqrt(sy);
          orbGroup.scale.set(sxz, sy, sxz);

          orbGroup.rotation.x += dt * 13.5;
          orbGroup.rotation.z += dt * 5.2;

          if (!throwBlurFired && sec >= 0.02) {
            throwBlurFired = true;
            let dx = hoverPos.x - opts.fromPos.x;
            let dy = hoverPos.z - opts.fromPos.z;
            if (view) {
              const p0 = opts.fromPos.clone().project(view);
              const p1 = hoverPos.clone().project(view);
              if (Number.isFinite(p1.x - p0.x) && Number.isFinite(p1.y - p0.y)) {
                dx = p1.x - p0.x;
                dy = p1.y - p0.y;
              }
            }
            const len = Math.hypot(dx, dy);
            const nx = len > 0.001 ? dx / len : 1;
            const ny = len > 0.001 ? dy / len : 0;
            opts.onMotionBlur?.(0.32, nx, ny, 0.12);
          }

          trailAcc += dt;
          if (trailAcc >= 0.042 && u > 0.04 && u < 0.94) {
            trailAcc = 0;
            trailToggle = !trailToggle;
            spawnParticles(orbGroup.position, 2, {
              tex: trailToggle ? "spark" : "star",
              color: trailToggle ? 0x7ef8ea : 0xffe478,
              speed: 0.75,
              upBias: 0.25,
              gravity: 0.8,
              startSize: trailToggle ? 0.22 : 0.18,
              endSize: 0.04,
              life: 0.24,
              spreadRadius: 0.08,
              opacity: 0.88,
            });
          }

          orbPower = 3.2;
          orbLightColor = 0x78f4e8;
          orbLightDistance = 4.0;
        } else if (sec < absorbEnd) {
          // Phase 2 (0.65s - 1.25s): Silhouette-clean upward vortex capture rings + inward-spiraling motes
          if (!absorbed) {
            absorbed = true;
            opts.onAbsorb?.();
            spawnGroundSeal(landPos, "starlight", 1.24, 0.86);
            spawnAbsorbVortex();
            worldHooks.triggerGrassBlast(landPos, 0.9);
          }
          const u = (sec - throwEnd) / (absorbEnd - throwEnd);
          orbGroup.position.copy(hoverPos);
          orbGroup.position.y += Math.sin(u * Math.PI * 3.5) * 0.08;
          orbGroup.rotation.set(0, u * Math.PI * 3.4, 0);
          const pulseScale = 1 + Math.sin(u * Math.PI) * 0.11;
          orbGroup.scale.setScalar(pulseScale);
          orbPower = absorbLight.peakPower * (0.58 + 0.42 * Math.sin(u * Math.PI));
          orbLightColor = absorbLight.tintHex;
          orbLightDistance = absorbLight.distance;
        } else if (sec < dropEnd) {
          // Phase 3 (1.25s - 1.90s): True quadratic gravity drop & 3 volume-preserving bounces
          const d = sec - absorbEnd;
          const dropState = computeCaptureDropState(d, hoverHeight);
          if (dropState.bounceIndex >= 1 && !bounce1Fired) {
            bounce1Fired = true;
            triggerBounce(1);
          }
          if (dropState.bounceIndex >= 2 && !bounce2Fired) {
            bounce2Fired = true;
            triggerBounce(2);
          }
          if (dropState.bounceIndex >= 3 && !bounce3Fired) {
            bounce3Fired = true;
            triggerBounce(3);
          }
          orbGroup.position.set(landPos.x, landPos.y + dropState.height, landPos.z);
          orbGroup.rotation.set(0, 0, 0);
          orbGroup.scale.set(dropState.sxz, dropState.sy, dropState.sxz);
          impactSquash = dropState.impactSquash;
          orbPower = 2.4 + impactSquash * 1.4;
          orbLightColor = 0x78f4e8;
          orbLightDistance = 3.8;
        } else if (sec < wiggleEnd) {
          // Ensure any skipped bounce callbacks on ultra-low FPS still fire cleanly in order
          if (!bounce1Fired) {
            bounce1Fired = true;
            triggerBounce(1);
          }
          if (!bounce2Fired) {
            bounce2Fired = true;
            triggerBounce(2);
          }
          if (!bounce3Fired) {
            bounce3Fired = true;
            triggerBounce(3);
          }

          // Phase 4: Escalating 1-3 asymmetric rock-and-snap wiggles (cyan -> warm gold -> radiant amber)
          const phaseSec = sec - dropEnd;
          const wiggleIdx = Math.min(maxWiggles - 1, Math.floor(phaseSec));
          const wiggleNum = (wiggleIdx + 1) as 1 | 2 | 3;
          const cycleSec = phaseSec - wiggleIdx;
          const wiggleColor =
            wiggleNum === 1 ? 0x7ef8ea : wiggleNum === 2 ? 0xffe074 : 0xffad42;

          if (wiggleNum > wiggled) {
            wiggled = wiggleNum;
            wiggle2LandDust = false;
            opts.onWiggle?.(wiggled);
            spawnParticles(
              new THREE.Vector3(landPos.x, landPos.y + 0.36, landPos.z),
              6 + wiggled * 2,
              {
                tex: "star",
                color: wiggleColor,
                speed: 2.0 + wiggled * 0.45,
                upBias: 1.9 + wiggled * 0.3,
                startSize: 0.24 + wiggled * 0.03,
                life: 0.38,
              },
            );
            spawnParticles(landPos, 3 + wiggled, {
              tex: "smoke",
              color: 0xd8cca8,
              speed: 0.85,
              startSize: 0.16,
              endSize: 0.34,
              life: 0.32,
              upBias: 0.4,
              gravity: 1.0,
              opacity: 0.38,
              additive: false,
            });
          }

          let tilt = 0;
          let hopY = 0;
          let sy = 1;
          let activeWiggle = false;

          if (wiggleNum === 1 && cycleSec < 0.44) {
            // Wiggle 1: Measured asymmetric lean left -> crisp snap back
            activeWiggle = true;
            const u = cycleSec / 0.44;
            if (u < 0.56) {
              const s = u / 0.56;
              tilt = -Math.sin(s * Math.PI * 0.5) * 0.46;
            } else {
              const s = (u - 0.56) / 0.44;
              tilt = -0.46 * (1 - s) * Math.cos(s * Math.PI * 1.45);
            }
            hopY = Math.abs(tilt) * 0.035;
            sy = 1 - Math.abs(tilt) * 0.08;
          } else if (wiggleNum === 2 && cycleSec < 0.48) {
            // Wiggle 2: Deeper asymmetric right-to-left rock with crisp micro-hop
            activeWiggle = true;
            const u = cycleSec / 0.48;
            const env = 1 - u * 0.82;
            tilt = Math.sin(u * Math.PI * 2.15) * env * 0.66;
            const hopU = sat((u - 0.12) / 0.52);
            hopY = hopU > 0 && hopU < 1 ? Math.sin(hopU * Math.PI) * 0.11 : 0;
            if (u >= 0.64 && !wiggle2LandDust) {
              wiggle2LandDust = true;
              spawnParticles(landPos, 3, {
                tex: "smoke",
                color: 0xd8cca8,
                speed: 0.7,
                startSize: 0.15,
                endSize: 0.3,
                life: 0.26,
                upBias: 0.35,
                gravity: 1.0,
                opacity: 0.36,
                additive: false,
              });
            }
            sy = hopY > 0.02 ? 1 + hopY * 0.55 : 1 - Math.abs(tilt) * 0.09;
          } else if (wiggleNum === 3 && cycleSec < 0.54) {
            // Wiggle 3: High-tension double-tug leaning hard before taut snap back
            activeWiggle = true;
            const u = cycleSec / 0.54;
            if (u < 0.44) {
              const s = u / 0.44;
              tilt = -Math.sin(s * Math.PI) * 0.58;
              hopY = Math.sin(s * Math.PI) * 0.055;
            } else {
              const s = (u - 0.44) / 0.56;
              tilt = Math.sin(s * Math.PI * 1.12) * (1 - s * 0.35) * 0.8;
              hopY = Math.sin(sat(s / 0.82) * Math.PI) * 0.13;
            }
            sy = hopY > 0.025 ? 1 + hopY * 0.6 : 1 - Math.abs(tilt) * 0.1;
          }

          if (activeWiggle) {
            const sxz = 1 / Math.sqrt(Math.max(0.7, sy));
            orbGroup.position.set(
              landPos.x + tilt * 0.15,
              landPos.y + hopY,
              landPos.z,
            );
            orbGroup.rotation.set(0, 0, -tilt);
            orbGroup.scale.set(sxz, sy, sxz);
            wiggleShadowBoost = sat(Math.abs(tilt) * 1.25);
            orbPower = 2.6 + wiggleNum * 0.35 + Math.abs(tilt) * 5.2;
            orbLightColor = wiggleColor;
            orbLightDistance = 3.8 + wiggleNum * 0.3;
          } else {
            // Tense dead-still silence on the ground
            orbGroup.position.copy(landPos);
            orbGroup.rotation.set(0, 0, 0);
            orbGroup.scale.set(1, 1, 1);
            orbPower = 1.5;
            orbLightColor = wiggleColor;
            orbLightDistance = 3.6;
          }
        } else if (opts.willCatch) {
          // Phase 5A (Catch success): Stillness -> lock click compression-to-pop + twin golden lock rings + 3 star bursts
          orbGroup.position.copy(landPos);
          orbGroup.rotation.set(0, 0, 0);

          if (sec < clickTime) {
            orbGroup.scale.set(1, 1, 1);
            orbPower = 1.35;
            orbLightColor = 0x78f4e8;
            orbLightDistance = 3.6;
          } else {
            if (!clicked) {
              clicked = true;
              opts.onClick?.();
              opts.onImpactPulse?.(0.55, 0xffe46a);
              spawnCaptureLockRing(landPos);
              spawnGroundSeal(landPos, "starlight", 1.72, 1.05);
              // 3 radiating golden star bursts
              spawnParticles(
                new THREE.Vector3(landPos.x, landPos.y + 0.48, landPos.z),
                20,
                {
                  tex: "star",
                  color: 0xffe46a,
                  speed: 5.2,
                  upBias: 3.8,
                  startSize: 0.48,
                  life: 0.92,
                },
              );
              spawnParticles(
                new THREE.Vector3(landPos.x - 0.24, landPos.y + 0.56, landPos.z + 0.12),
                14,
                {
                  tex: "star",
                  color: 0xfff6be,
                  speed: 4.4,
                  upBias: 4.3,
                  startSize: 0.44,
                  life: 0.88,
                },
              );
              spawnParticles(
                new THREE.Vector3(landPos.x + 0.24, landPos.y + 0.56, landPos.z - 0.12),
                14,
                {
                  tex: "star",
                  color: 0xffc83d,
                  speed: 4.6,
                  upBias: 4.0,
                  startSize: 0.46,
                  life: 0.9,
                },
              );
            }
            const beatU = sat(
              (sec - clickTime) / Math.max(0.01, resultTime - clickTime),
            );
            // Crisp compression-to-pop scale
            if (beatU < 0.22) {
              const s = beatU / 0.22;
              const sy = 1 - Math.sin(s * Math.PI) * 0.22;
              const sxz = 1 / Math.sqrt(sy);
              orbGroup.scale.set(sxz, sy, sxz);
              impactSquash = sat((1 - sy) / 0.22);
            } else if (beatU < 0.6) {
              const s = (beatU - 0.22) / 0.38;
              const pop = 1 + Math.sin(s * Math.PI) * 0.18;
              orbGroup.scale.setScalar(pop);
            } else {
              const s = (beatU - 0.6) / 0.4;
              const settle = 1 + Math.sin(s * Math.PI) * 0.03;
              orbGroup.scale.setScalar(settle);
            }
            orbPower = computeContactLightEnvelope(
              sec - clickTime,
              clickLight.duration,
              clickLight.peakPower,
            );
            orbLightColor = clickLight.tintHex;
            orbLightDistance = clickLight.distance;

            if (sec >= resultTime && !finished) {
              finished = true;
              opts.onResult?.(true);
            }
          }
        } else if (!finished) {
          // Phase 5B (Breakout): Crimson-amber radial shock ring + fast spark burst + impact pulse + brief radial motion blur
          finished = true;
          orbGroup.visible = false;
          shadowDisc.visible = false;
          opts.onImpactPulse?.(0.62, 0xff6b4a);
          opts.onMotionBlur?.(0.42, 0, 0, 0.85);

          spawnCrispRing(landPos, {
            color: 0xff6b4a,
            startScale: 0.22,
            endScale: 2.1,
            duration: 0.32,
            opacity: 0.9,
            yOffset: 0.24,
          });
          spawnCrispRing(landPos, {
            color: 0xffc470,
            startScale: 0.18,
            endScale: 1.65,
            duration: 0.28,
            delay: 0.04,
            opacity: 0.78,
            yOffset: 0.32,
            tiltX: -Math.PI * 0.34,
            tiltZ: 0.38,
            thin: true,
          });
          spawnParticles(
            new THREE.Vector3(landPos.x, landPos.y + 0.42, landPos.z),
            26,
            {
              tex: "spark",
              color: 0xff6b4a,
              speed: 5.8,
              upBias: 3.4,
              startSize: 0.42,
              endSize: 0.08,
              life: 0.56,
            },
          );
          spawnParticles(
            new THREE.Vector3(landPos.x, landPos.y + 0.46, landPos.z),
            14,
            {
              tex: "star",
              color: 0xffc46b,
              speed: 4.4,
              upBias: 2.8,
              startSize: 0.34,
              endSize: 0.08,
              life: 0.48,
            },
          );
          spawnCeremonyLightPulse(landPos, "capture_breakout");
          worldHooks.triggerGrassBlast(landPos, 1.2);
          orbPower = 0;
          opts.onResult?.(false);
        }

        // Update grounded soft AO contact shadow disc flush on terrainHeight
        if (shadowDisc.visible) {
          const groundY = terrainHeight(orbGroup.position.x, orbGroup.position.z);
          const altitude = Math.max(0, orbGroup.position.y - groundY);
          const sp = computeOrbShadowParams(
            altitude,
            impactSquash,
            wiggleShadowBoost,
          );
          shadowDisc.position.set(
            orbGroup.position.x,
            groundY + sp.yOffset,
            orbGroup.position.z,
          );
          shadowDisc.scale.set(sp.scale, 1, sp.scale);
          shadowMat.opacity = sp.opacity;
        }

        prevPos.copy(orbGroup.position);

        if (orbPower > 0.001) {
          tmpLightPos.set(
            orbGroup.position.x,
            orbGroup.position.y + 0.3,
            orbGroup.position.z,
          );
          illuminate(tmpLightPos, orbLightColor, orbPower, orbLightDistance);
        }
      },
      cleanup: () => {
        vfxGroup.remove(orbGroup);
        vfxGroup.remove(shadowDisc);
        shadowMat.dispose();
      },
    });
  }

  function spawnKoEffect(pos: THREE.Vector3, opts?: KoEffectOpts) {
    const heavy = Boolean(opts?.heavy);
    const isRecall = opts?.isRecall !== false;
    const accentHex =
      typeof opts?.colorHex === "number" && Number.isFinite(opts.colorHex)
        ? opts.colorHex
        : undefined;
    const groundPos = new THREE.Vector3(
      pos.x,
      terrainHeight(pos.x, pos.z),
      pos.z,
    );

    // Phase 1: Collapse Thud — crisp low ground dust ring + gentle directional dust puffs + resident light bounce
    spawnCrispRing(groundPos, {
      color: 0xe6d6b0,
      startScale: 0.38,
      endScale: heavy ? 1.85 : 1.42,
      duration: 0.42,
      opacity: 0.62,
      yOffset: 0.05,
      additive: false,
    });
    const puffCount = heavy ? 12 : 8;
    for (let i = 0; i < puffCount; i++) {
      const ang = (i / puffCount) * tau + (Math.random() - 0.5) * 0.25;
      const dist = 0.26 + Math.random() * 0.18;
      const puffMat = new THREE.SpriteMaterial({
        map: smokeTex,
        color: 0xd8c8a2,
        transparent: true,
        opacity: 0.48,
        blending: THREE.NormalBlending,
        depthWrite: false,
      });
      puffMat.rotation = Math.random() * tau;
      const sp = new THREE.Sprite(puffMat);
      const startSize = (heavy ? 0.3 : 0.24) * (0.85 + Math.random() * 0.3);
      sp.scale.set(startSize, startSize, 1);
      sp.position.set(
        groundPos.x + Math.cos(ang) * dist,
        groundPos.y + 0.14,
        groundPos.z + Math.sin(ang) * dist,
      );
      vfxGroup.add(sp);
      const spd = (heavy ? 1.55 : 1.2) * (0.75 + Math.random() * 0.4);
      particles.push({
        sprite: sp,
        vel: new THREE.Vector3(
          Math.cos(ang) * spd,
          0.55 + Math.random() * 0.35,
          Math.sin(ang) * spd,
        ),
        age: 0,
        life: 0.48 + Math.random() * 0.16,
        startSize,
        endSize: startSize * 2.1,
        gravity: 0.85,
        rotSpeed: (Math.random() - 0.5) * 2.4,
        baseOpacity: 0.48,
      });
    }
    worldHooks.triggerGrassBlast(groundPos, heavy ? 0.95 : 0.65);
    spawnCeremonyLightPulse(groundPos, "ko_thud", { heavy });

    // 3 charming orbiting dizzy stars above the collapsed Wildling (brief, kid-friendly, never obscuring)
    const starGroup = new THREE.Group();
    vfxGroup.add(starGroup);
    const dizzyColors = [0xffe67a, 0xfff3b8, 0xffd25a];
    const dizzyStars: Array<{
      sprite: THREE.Sprite;
      mat: THREE.SpriteMaterial;
      phase: number;
    }> = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.SpriteMaterial({
        map: starTex,
        color: dizzyColors[i],
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      starGroup.add(sprite);
      dizzyStars.push({ sprite, mat, phase: (i / 3) * tau });
    }
    const dizzyDur = 0.88;
    const orbitY = groundPos.y + (heavy ? 1.15 : 0.92);
    active.push({
      age: 0,
      duration: dizzyDur,
      update: (u) => {
        const sec = u * dizzyDur;
        const fadeIn = sat(sec / 0.14);
        const fadeOut = sat((dizzyDur - sec) / 0.22);
        const alpha = fadeIn * fadeOut * 0.88;
        for (let i = 0; i < dizzyStars.length; i++) {
          const st = dizzyStars[i];
          const ang = st.phase + sec * 5.2;
          const rx = 0.42;
          const rz = 0.28;
          st.sprite.position.set(
            groundPos.x + Math.cos(ang) * rx,
            orbitY + Math.sin(ang * 2) * 0.06,
            groundPos.z + Math.sin(ang) * rz,
          );
          const sc = (0.22 + 0.05 * Math.sin(sec * 12 + i)) * (0.7 + 0.3 * fadeIn);
          st.sprite.scale.set(sc, sc, 1);
          st.mat.rotation = -sec * 3.0 + i;
          st.mat.opacity = alpha;
        }
      },
      cleanup: () => {
        vfxGroup.remove(starGroup);
        for (const st of dizzyStars) st.mat.dispose();
      },
    });

    // Phase 2: Recall/Vanish Shimmer (if isRecall !== false)
    if (isRecall) {
      const recallStart = 0.36;
      const recallSpec = ceremonyLightSpec("ko_recall", heavy);
      const recallTint = accentHex ?? recallSpec.tintHex;

      // 3 clean upward luminous starlight column rings (silhouette-clean, zero opaque cylinder)
      for (let i = 0; i < 3; i++) {
        spawnCrispRing(groundPos, {
          color: i === 1 ? 0xffe894 : recallTint,
          startScale: 0.78 - i * 0.06,
          endScale: 0.32,
          duration: 0.58,
          delay: recallStart + i * 0.11,
          opacity: 0.76 - i * 0.08,
          yOffset: 0.14 + i * 0.08,
          riseY: 1.85,
          thin: true,
          spinY: i % 2 === 0 ? 2.6 : -2.6,
          bellOpacity: true,
        });
      }

      // Rising golden-teal motes + gentle resident PointLight shimmer
      const moteCount = heavy ? 20 : 16;
      const recallGroup = new THREE.Group();
      vfxGroup.add(recallGroup);
      const recallMotes: Array<{
        sprite: THREE.Sprite;
        mat: THREE.SpriteMaterial;
        angle0: number;
        radius: number;
        delay: number;
        size0: number;
        speedY: number;
      }> = [];
      for (let i = 0; i < moteCount; i++) {
        const isGold = i % 2 === 0;
        const mat = new THREE.SpriteMaterial({
          map: i % 3 === 0 ? glowTex : starTex,
          color: isGold ? 0xffe88c : recallTint,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const sprite = new THREE.Sprite(mat);
        recallGroup.add(sprite);
        recallMotes.push({
          sprite,
          mat,
          angle0: (i / moteCount) * tau + rand(i + 5) * 0.35,
          radius: 0.32 + rand(i + 13) * 0.44,
          delay: recallStart + (i % 5) * 0.055,
          size0: 0.18 + rand(i + 23) * 0.1,
          speedY: 1.65 + rand(i + 31) * 0.65,
        });
      }

      const recallTotalDur = recallStart + recallSpec.duration + 0.12;
      const lightPos = new THREE.Vector3();
      active.push({
        age: 0,
        duration: recallTotalDur,
        update: (t) => {
          const sec = t * recallTotalDur;
          const lightElapsed = sec - recallStart;
          if (lightElapsed > 0 && lightElapsed < recallSpec.duration) {
            const power = computeCeremonyLightEnvelope(
              lightElapsed,
              recallSpec.duration,
              recallSpec.peakPower,
            );
            if (power > 0.001) {
              const lu = sat(lightElapsed / recallSpec.duration);
              lightPos.set(
                groundPos.x,
                groundPos.y + recallSpec.yLift + lu * 0.45,
                groundPos.z,
              );
              illuminate(lightPos, recallTint, power, recallSpec.distance);
            }
          }

          for (const m of recallMotes) {
            const u = sat((sec - m.delay) / 0.56);
            if (u <= 0 || u >= 1) {
              m.sprite.visible = false;
              continue;
            }
            m.sprite.visible = true;
            const ang = m.angle0 + u * 3.1;
            const r = m.radius * (1 - u * 0.35);
            m.sprite.position.set(
              groundPos.x + Math.cos(ang) * r,
              groundPos.y + 0.18 + u * m.speedY,
              groundPos.z + Math.sin(ang) * r,
            );
            const sc = m.size0 * (0.65 + 0.55 * Math.sin(u * Math.PI));
            m.sprite.scale.set(sc, sc, 1);
            m.mat.rotation = ang;
            m.mat.opacity = Math.sin(u * Math.PI) * 0.84;
          }
        },
        cleanup: () => {
          vfxGroup.remove(recallGroup);
          for (const m of recallMotes) m.mat.dispose();
        },
      });
    }
  }

  function spawnVictoryBurst(pos: THREE.Vector3, opts?: VictoryBurstOpts) {
    const heavy = Boolean(opts?.heavy);
    const vSpec = ceremonyLightSpec("victory_burst", heavy);
    const tintHex =
      typeof opts?.colorHex === "number" && Number.isFinite(opts.colorHex)
        ? opts.colorHex
        : vSpec.tintHex;
    const groundPos = new THREE.Vector3(
      pos.x,
      terrainHeight(pos.x, pos.z),
      pos.z,
    );

    // Warm sunlit ground halo rings framing the victor cleanly (zero whiteout)
    spawnCrispRing(groundPos, {
      color: 0xffe37a,
      startScale: 0.55,
      endScale: heavy ? 2.15 : 1.75,
      duration: 0.86,
      opacity: 0.58,
      yOffset: 0.055,
    });
    spawnCrispRing(groundPos, {
      color: tintHex,
      startScale: 0.42,
      endScale: heavy ? 1.85 : 1.5,
      duration: 0.78,
      delay: 0.08,
      opacity: 0.44,
      yOffset: 0.065,
      thin: true,
    });

    // Painter-tinted celebration ribbons spiraling cleanly around outer silhouette
    const ribbonCount = heavy ? 6 : 4;
    const burstGroup = new THREE.Group();
    vfxGroup.add(burstGroup);
    const ribbonGeos: THREE.BufferGeometry[] = [];
    const ribbonMats: THREE.MeshBasicMaterial[] = [];
    const ribbons: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      baseAngle: number;
      speed: number;
      delay: number;
    }> = [];

    const ribbonColors = [0xffe274, tintHex, 0xfff3be];
    for (let i = 0; i < ribbonCount; i++) {
      const baseAngle = (i / ribbonCount) * tau;
      const radius = 0.82 + (i % 2) * 0.16;
      const geo = surface(2, 14, (u, v) => {
        const taper = Math.sin(v * Math.PI);
        const width = 0.075 * taper;
        const twistAng = baseAngle + v * 1.45;
        const r = radius + Math.sin(v * Math.PI * 2) * 0.06;
        const cx = Math.cos(twistAng) * r;
        const cz = Math.sin(twistAng) * r;
        const cy = v * 0.95;
        const offset = (u - 0.5) * width;
        return new V(
          cx - Math.sin(twistAng) * offset * 0.5,
          cy + offset,
          cz + Math.cos(twistAng) * offset * 0.5,
        );
      });
      const mat = paint.clone();
      mat.color.setHex(ribbonColors[i % ribbonColors.length]);
      mat.opacity = 0;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(groundPos.x, groundPos.y + 0.14, groundPos.z);
      burstGroup.add(mesh);
      ribbonGeos.push(geo);
      ribbonMats.push(mat);
      ribbons.push({
        mesh,
        mat,
        baseAngle,
        speed: 2.3 + (i % 2) * 0.45,
        delay: (i % 3) * 0.055,
      });
    }

    // Celebratory sunlit golden star-motes rising around the victor (outer ring keeps silhouette clear)
    const moteCount = heavy ? 24 : 18;
    const motes: Array<{
      sprite: THREE.Sprite;
      mat: THREE.SpriteMaterial;
      angle0: number;
      radius: number;
      riseY: number;
      delay: number;
      size0: number;
      twinkle: number;
    }> = [];
    for (let i = 0; i < moteCount; i++) {
      const col =
        i % 3 === 0 ? 0xffe46a : i % 3 === 1 ? 0xfff5c0 : tintHex;
      const mat = new THREE.SpriteMaterial({
        map: starTex,
        color: col,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      burstGroup.add(sprite);
      motes.push({
        sprite,
        mat,
        angle0: (i / moteCount) * tau + rand(i + 7) * 0.3,
        radius: 0.58 + rand(i + 15) * 0.56,
        riseY: 1.55 + rand(i + 23) * 0.85,
        delay: (i % 6) * 0.045,
        size0: 0.2 + rand(i + 29) * 0.13,
        twinkle: 9 + rand(i + 37) * 7,
      });
    }

    worldHooks.triggerGrassBlast(groundPos, heavy ? 0.75 : 0.5);
    spawnCeremonyLightPulse(groundPos, "victory_burst", {
      heavy,
      bell: true,
      riseY: 0.35,
    });

    const totalDur = 1.15;
    active.push({
      age: 0,
      duration: totalDur,
      update: (t) => {
        const sec = t * totalDur;
        for (const r of ribbons) {
          const u = sat((sec - r.delay) / 0.88);
          if (u <= 0 || u >= 1) {
            r.mesh.visible = false;
            continue;
          }
          r.mesh.visible = true;
          r.mesh.rotation.y = u * r.speed;
          r.mesh.position.y = groundPos.y + 0.14 + u * 1.15;
          const sc = 0.75 + 0.45 * Math.sin(u * Math.PI * 0.75);
          r.mesh.scale.set(sc, 0.85 + u * 0.35, sc);
          r.mat.opacity = Math.pow(Math.sin(u * Math.PI), 0.85) * 0.74;
        }

        for (const m of motes) {
          const u = sat((sec - m.delay) / 0.86);
          if (u <= 0 || u >= 1) {
            m.sprite.visible = false;
            continue;
          }
          m.sprite.visible = true;
          const ang = m.angle0 + u * 2.2;
          const r = m.radius * (0.92 + 0.28 * u);
          m.sprite.position.set(
            groundPos.x + Math.cos(ang) * r,
            groundPos.y + 0.22 + m.riseY * Math.pow(u, 0.84),
            groundPos.z + Math.sin(ang) * r,
          );
          const twinkle = 0.78 + 0.22 * Math.sin(sec * m.twinkle + m.angle0);
          const sc = m.size0 * twinkle * (0.65 + 0.55 * Math.sin(u * Math.PI));
          m.sprite.scale.set(sc, sc, 1);
          m.mat.rotation = ang * 0.8;
          m.mat.opacity = Math.sin(u * Math.PI) * 0.86;
        }
      },
      cleanup: () => {
        vfxGroup.remove(burstGroup);
        for (const g of ribbonGeos) g.dispose();
        for (const m of ribbonMats) m.dispose();
        for (const m of motes) m.mat.dispose();
      },
    });
  }

  function spawnHealBurst(pos: THREE.Vector3) {
    spawnGroundSeal(pos, "nature", 1.4, 0.95);
    spawnParticles(new THREE.Vector3(pos.x, pos.y + 0.6, pos.z), 30, {
      tex: "star",
      color: 0x8cffaa,
      speed: 2.9,
      startSize: 0.42,
      life: 0.92,
      upBias: 3.6,
      gravity: 1.4,
    });
  }

  function spawnDustPuff(pos: THREE.Vector3, colorHex = 0xd6c69e) {
    spawnParticles(pos, 5, {
      tex: "smoke",
      color: colorHex,
      speed: 1.3,
      startSize: 0.28,
      endSize: 0.6,
      life: 0.42,
      upBias: 0.9,
      gravity: 0.8,
      opacity: 0.52,
    });
  }

  function showAimArc(
    from: THREE.Vector3,
    to: THREE.Vector3,
    inRange: boolean,
  ) {
    aimGroup.visible = true;
    const col = inRange ? 0x7effd4 : 0xffe484;
    for (let i = 0; i < aimDots.length; i++) {
      const u = i / (aimDots.length - 1);
      const p = from.clone().lerp(to, u);
      p.y += Math.sin(u * Math.PI) * 1.9;
      aimDots[i].position.copy(p);
      (aimDots[i].material as THREE.SpriteMaterial).color.setHex(col);
    }
  }

  function hideAimArc() {
    aimGroup.visible = false;
  }

  function update(dt: number) {
    light.intensity = 0;
    light.distance = 3.6;

    for (let i = active.length - 1; i >= 0; i--) {
      const fx = active[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.duration);
      fx.update(t, dt);
      if (fx.age >= fx.duration) {
        fx.cleanup();
        active.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        vfxGroup.remove(p.sprite);
        (p.sprite.material as THREE.Material).dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      const u = p.age / p.life;
      const sc = THREE.MathUtils.lerp(p.startSize, p.endSize, u);
      p.sprite.scale.set(sc, sc, 1);
      const mat = p.sprite.material as THREE.SpriteMaterial;
      mat.rotation += p.rotSpeed * dt;
      mat.opacity = (1 - u * u) * p.baseOpacity;
    }
  }

  return {
    preloadOrb,
    warmup,
    spawnChargeAura,
    spawnMoveVfx,
    spawnMeleeImpact,
    spawnDashDust,
    spawnStepDust,
    spawnDashTrail,
    spawnMotionSmear,
    spawnCaptureOrb,
    spawnKoEffect,
    spawnVictoryBurst,
    spawnHealBurst,
    spawnDustPuff,
    showAimArc,
    hideAimArc,
    update,
  };
}
