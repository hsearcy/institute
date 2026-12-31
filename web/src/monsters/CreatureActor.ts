import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import type { MonsterRigKind } from "@institute/shared";
import { terrainHeight } from "./WildreachWorld";
import { computeFastBindBox, enqueueGlbDecode } from "./WorldGlbLoader";
import type { MeleeKind } from "./MoveChoreography";
import { TACKLE_END, TACKLE_HIT, stepBack, tackleAdvance, type TackleRecovery } from "./Tackle";
import { SCRATCH_END, SCRATCH_HIT, SCRATCH_LEAD, scratchAdvance, scratchExit, scratchTurn } from "./Scratch";
import { BITE_END, BITE_HIT, biteAdvance, biteExit, biteFollow, bitePull } from "./Bite";
import {
  QUICK_DASH_END,
  QUICK_DASH_FOLEY,
  QUICK_DASH_HIT,
  QUICK_DASH_STEP_CUES,
  quickDashBlur,
  quickDashCoords,
  quickDashDefender,
  quickDashPose,
  quickDashVelocity,
} from "./QuickDash";
import {
  PECK_END,
  PECK_FOLEY,
  PECK_HIT,
  PECK_JAB1,
  PECK_JAB2,
  PECK_STEP_CUES,
  peckAdvance,
  peckBlur,
  peckDefender,
  peckExit,
  peckPose,
} from "./Peck";
import {
  TAIL_WHIP_END,
  TAIL_WHIP_FOLEY,
  TAIL_WHIP_HIT,
  TAIL_WHIP_STEP_CUES,
  tailWhipAdvance,
  tailWhipBlur,
  tailWhipDefender,
  tailWhipExit,
  tailWhipPose,
} from "./TailWhip";
import {
  BODY_SLAM_CUES,
  BODY_SLAM_END,
  BODY_SLAM_HIT,
  bodySlamAdvance,
  bodySlamBlur,
  bodySlamDefenderPose,
  bodySlamLift,
  bodySlamPose,
  type BodySlamRecovery,
} from "./BodySlam";
import {
  HORN_RAM_CUES,
  HORN_RAM_END,
  HORN_RAM_HIT,
  hornRamAdvance,
  hornRamBlur,
  hornRamDefenderPose,
  hornRamLift,
  hornRamPose,
  type HornRamRecovery,
} from "./HornRam";
import {
  POUNCE_CUES,
  POUNCE_END,
  POUNCE_HIT,
  pounceAdvance,
  pounceBlur,
  pounceDefenderPose,
  pounceLift,
  pouncePose,
} from "./Pounce";
import {
  UPPERCUT_CUES,
  UPPERCUT_END,
  UPPERCUT_HIT,
  uppercutAdvance,
  uppercutBlur,
  uppercutDefenderPose,
  uppercutLift,
  uppercutPose,
} from "./Uppercut";
import type { CloseStrike } from "./CloseStrike";
import { rangedSpellProfile } from "./RangedRegistry";
import type {
  RangedAudioPhase,
  RangedSpellProfile,
  RangedStrike,
} from "./RangedStrike";
import type { MeleeAudioPhase } from "./SoundEngine";
import {
  TAMER_THROW_END,
  TAMER_THROW_RELEASE,
  captureTargetPose,
  tamerThrowPose,
} from "./CaptureChoreography";
import {
  KO_END,
  KO_FOLEY_CUES,
  KO_STEP_CUES,
  koBlur,
  koFaintPose,
  type KoFaintSequence,
  type KoFoleyPhase,
  type KoRigKind,
} from "./KoFaint";
import {
  VICTORY_END,
  VICTORY_FOLEY_CUES,
  VICTORY_STEP_CUES,
  VICTORY_TAMER_END,
  victoryBloomPulse,
  victoryCheerPose,
  type VictoryFoleyPhase,
  type VictoryRigKind,
} from "./VictoryChoreography";

export type { MeleeKind };

const loader = new GLTFLoader();
const qTmp = new THREE.Quaternion();
const eTmp = new THREE.Euler();

type ActorRigKind = MonsterRigKind | "tamer";

export interface ActorLocomotion {
  speed?: number;
  maxSpeed?: number;
  turnRate?: number;
  airborne?: boolean;
  jumpVel?: number;
  jumpHeight?: number;
  slopePitch?: number;
  slopeRoll?: number;
  inBattle?: boolean;
}

export type ActorActionType = "cast" | "throw" | "hit" | "cheer" | "ko";
export type CastStyle = "lob" | "slam" | "channel" | "lunge";
export type HitStyle = "push" | "crush" | "snap" | "channel";

export function castStyleForVfx(vfx: string): CastStyle {
  switch (vfx) {
    case "wave":
    case "crystalburst":
    case "iceburst":
    case "vines":
      return "slam";
    case "fireburst":
    case "lightning":
    case "starlight":
    case "leafstorm":
    case "windburst":
    case "dragonbreath":
      return "channel";
    case "cometburst":
      return "slam";
    case "starlight_horn":
    case "gust":
    case "tackle":
    case "scratch":
    case "quick_dash":
      return "lunge";
    default:
      return "lob";
  }
}

export function hitStyleForVfx(vfx: string): HitStyle {
  switch (vfx) {
    case "fireball":
    case "shards":
    case "crystalburst":
    case "iceburst":
    case "cometburst":
      return "crush";
    case "starlight_horn":
    case "sparkburst":
    case "frost":
    case "gust":
    case "scratch":
    case "quick_dash":
      return "snap";
    case "fireburst":
    case "lightning":
    case "leafstorm":
    case "starlight":
    case "dragonbreath":
      return "channel";
    default:
      return "push";
  }
}

export function massForSpecies(speciesId: string): number {
  switch (speciesId) {
    case "anchortusk":
      return 2.68;
    case "amethytan":
      return 2.62;
    case "glaciadon":
      return 2.58;
    case "miragedon":
      return 2.54;
    case "anvilon":
      return 2.52;
    case "aetherion":
      return 2.48;
    case "craghorn":
      return 2.45;
    case "shellguard":
      return 2.42;
    case "abysshell":
      return 2.4;
    case "magmadillo":
      return 2.38;
    case "timbermaw":
      return 2.35;
    case "solarex":
      return 2.34;
    case "emperime":
      return 2.18;
    case "celestallion":
      return 2.16;
    case "krakenveil":
      return 2.14;
    case "volcadrake":
      return 2.12;
    case "elderhorn":
      return 2.1;
    case "tidewarden":
      return 2.08;
    case "borealux":
      return 1.98;
    case "pharosoul":
      return 1.96;
    case "rendmane":
      return 1.95;
    case "stormreign":
      return 1.92;
    case "geocrag":
      return 1.9;
    case "brimhorn":
      return 1.85;
    case "wildhowl":
      return 1.8;
    case "infernyx":
      return 1.78;
    case "clangor":
      return 1.74;
    case "pebblit":
    case "sapfang":
      return 1.72;
    case "frosthide":
      return 1.7;
    case "glassback":
      return 1.68;
    case "sporemaw":
      return 1.66;
    case "grumbear":
      return 1.65;
    case "ramblewool":
    case "coalback":
      return 1.62;
    case "lanternox":
      return 1.58;
    case "tideback":
      return 1.56;
    case "tuskip":
      return 1.54;
    case "frostcrest":
      return 1.52;
    case "kelpstream":
      return 1.5;
    case "briarstag":
    case "scorpire":
      return 1.48;
    case "nighttalon":
    case "hollowoot":
      return 1.46;
    case "aurorane":
    case "inkvail":
      return 1.44;
    case "glaivewing":
      return 1.42;
    case "barklynx":
      return 1.40;
    case "nappaw":
    case "albacrest":
      return 1.38;
    case "brambloon":
    case "fernwhisk":
      return 1.36;
    case "ashwing":
    case "mycelume":
      return 1.34;
    case "flarefang":
    case "joltstride":
      return 1.32;
    case "thornkin":
      return 1.3;
    case "trailbound":
    case "miragynx":
    case "corallume":
      return 1.28;
    case "rimeshade":
      return 1.26;
    case "gritclaw":
      return 1.24;
    case "knuckrill":
    case "saplet":
    case "sparksoar":
      return 1.22;
    case "dewshell":
      return 1.18;
    case "screechwing":
    case "mirrormink":
      return 1.16;
    case "velvetail":
    case "scuttlet":
      return 1.08;
    case "clinket":
      return 1.04;
    case "snowtusk":
      return 1.02;
    case "snapbud":
      return 0.98;
    case "emberfox":
      return 0.96;
    case "kelpup":
    case "barkit":
    case "cindermole":
      return 0.94;
    case "galeblade":
      return 0.92;
    case "pipwool":
    case "loomcap":
    case "snowdle":
      return 0.90;
    case "burrpup":
    case "wicklet":
      return 0.88;
    case "twigkin":
    case "cindernewt":
      return 0.86;
    case "dunecko":
    case "snowyn":
      return 0.84;
    case "gullpip":
    case "gliderin":
      return 0.80;
    case "voltkit":
    case "inklet":
      return 0.78;
    case "prismite":
    case "mothwick":
      return 0.76;
    case "glimstar":
    case "wispoot":
      return 0.74;
    case "puffowl":
    case "mallowbun":
      return 0.72;
    case "cheeknut":
      return 0.68;
    default:
      return 1.0;
  }
}

export interface ActorActionOptions {
  tackle?: TackleRecovery;
  bodySlam?: BodySlamRecovery;
  hornRam?: HornRamRecovery;
  closeStrike?: CloseStrike;
  rangedStrike?: RangedStrike;
  onRangedFoley?: (
    phase: RangedAudioPhase,
    beat?: 1 | 2 | 3,
    intensity?: number,
  ) => void;
  onRangedStep?: (
    target: "caster" | "defender",
    intensity: number,
    stepKind: MeleeStepKind,
  ) => void;
  onRangedSubBeat?: (beatIndex: number) => void;
  onMotionBlur?: (
    strength: number,
    dirX: number,
    dirY: number,
    radial: number,
  ) => void;
  koSequence?: KoFaintSequence;
  onKoFoley?: (phase: KoFoleyPhase, intensity?: number) => void;
  onKoStep?: (intensity: number, stepKind: MeleeStepKind) => void;
  onVictoryFoley?: (phase: VictoryFoleyPhase, intensity?: number) => void;
  onVictoryStep?: (intensity: number, stepKind: MeleeStepKind) => void;
  onVictoryBloom?: (amount: number) => void;
  dur?: number;
  triggerAt?: number;
  castStyle?: CastStyle;
  hitStyle?: HitStyle;
  heavy?: boolean;
  flashHex?: number;
  onTrigger?: () => void;
}

export interface DynamicContactShadowInput {
  poseX: number;
  poseY: number;
  poseZ: number;
  poseSx: number;
  poseSy: number;
  poseSz: number;
  jumpHeight: number;
  air: number;
  landBounce: number;
  settleLean: number;
  capturedState: number;
  moodShadowOpacity: number;
  shadowBaseW: number;
  shadowBaseD: number;
  pawBoost?: number;
}

export interface DynamicContactShadowResult {
  totalLift: number;
  penumbraX: number;
  penumbraY: number;
  penumbraZ: number;
  penumbraScaleX: number;
  penumbraScaleZ: number;
  penumbraOpacity: number;
  umbraX: number;
  umbraY: number;
  umbraZ: number;
  umbraScaleX: number;
  umbraScaleZ: number;
  umbraOpacity: number;
  pawOffsetX: number;
  pawOffsetZ: number;
  pawScaleW: number;
  pawScaleDF: number;
  pawScaleDB: number;
  pawOpacity: number;
}

function finiteOr(v: number, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/**
 * Computes physically grounded, NaN-safe contact shadow footprint, squash-and-stretch
 * spread, altitude lift softening, and heavy touchdown darkening.
 */
export function computeDynamicContactShadow(
  input: DynamicContactShadowInput,
): DynamicContactShadowResult {
  const px = finiteOr(input.poseX, 0);
  const py = finiteOr(input.poseY, 0);
  const pz = finiteOr(input.poseZ, 0);
  const sx = THREE.MathUtils.clamp(finiteOr(input.poseSx, 1), 0.65, 1.55);
  const sy = THREE.MathUtils.clamp(finiteOr(input.poseSy, 1), 0.55, 1.45);
  const sz = THREE.MathUtils.clamp(finiteOr(input.poseSz, 1), 0.65, 1.55);
  const jumpH = Math.max(0, finiteOr(input.jumpHeight, 0));
  const airAmt = THREE.MathUtils.clamp(finiteOr(input.air, 0), 0, 1);
  const landB = THREE.MathUtils.clamp(finiteOr(input.landBounce, 0), 0, 1.25);
  const settle = THREE.MathUtils.clamp(finiteOr(input.settleLean, 0), 0, 1);
  const cap = THREE.MathUtils.clamp(finiteOr(input.capturedState, 0), 0, 1);
  const moodOp = THREE.MathUtils.clamp(finiteOr(input.moodShadowOpacity, 0.55), 0, 1);
  const baseW = Math.max(0.05, finiteOr(input.shadowBaseW, 1));
  const baseD = Math.max(0.05, finiteOr(input.shadowBaseD, 1));
  const pawBoost = THREE.MathUtils.clamp(finiteOr(input.pawBoost ?? 0.84, 0.84), 0.2, 1.1);

  const totalLift = Math.max(0, jumpH + Math.max(0, py));
  const captureVis = 1 - cap;
  const capScale = 1 - cap * 0.65;

  // Volume-linked squash/stretch footprint spread (pancake widens, skyward stretch tightens)
  const sySpread = 1 / Math.sqrt(sy);
  const volScaleX = THREE.MathUtils.clamp(
    THREE.MathUtils.lerp(1, sx * 0.72 + sySpread * 0.28, 0.88),
    0.72,
    1.42,
  );
  const volScaleZ = THREE.MathUtils.clamp(
    THREE.MathUtils.lerp(1, sz * 0.72 + sySpread * 0.28, 0.88),
    0.72,
    1.42,
  );

  // High altitude contracts & softens umbra while faintly expanding feathered penumbra
  const umbraLiftScale = THREE.MathUtils.clamp(1 - totalLift * 0.26 - airAmt * 0.1, 0.34, 1.0);
  const umbraLiftFade = THREE.MathUtils.clamp(1 - totalLift * 0.44 - airAmt * 0.14, 0.12, 1.0);
  const penumbraLiftScale = THREE.MathUtils.clamp(1 + totalLift * 0.16, 1.0, 1.28);
  const penumbraLiftFade = THREE.MathUtils.clamp(1 - totalLift * 0.36 - airAmt * 0.12, 0.14, 1.0);

  // Heavy touchdown spread & crisp darkening pulse (fades out cleanly if airborne)
  const groundedFactor = 1 - THREE.MathUtils.smoothstep(totalLift, 0.04, 0.22);
  const landSpread = 1 + (0.12 * landB + 0.04 * settle) * groundedFactor;
  const landDarken = 1 + 0.22 * landB * groundedFactor;

  return {
    totalLift,
    penumbraX: px * 0.9,
    penumbraY: 0.012 - jumpH,
    penumbraZ: pz * 0.9,
    penumbraScaleX: baseW * 1.34 * penumbraLiftScale * volScaleX * landSpread * capScale,
    penumbraScaleZ: baseD * 1.34 * penumbraLiftScale * volScaleZ * landSpread * capScale,
    penumbraOpacity: THREE.MathUtils.clamp(
      moodOp * 0.62 * penumbraLiftFade * landDarken * captureVis,
      0,
      0.72,
    ),
    umbraX: px * 0.94,
    umbraY: 0.018 - jumpH,
    umbraZ: pz * 0.94,
    umbraScaleX: baseW * 0.74 * umbraLiftScale * volScaleX * landSpread * capScale,
    umbraScaleZ: baseD * 0.74 * umbraLiftScale * volScaleZ * landSpread * capScale,
    umbraOpacity: THREE.MathUtils.clamp(
      moodOp * 1.0 * umbraLiftFade * landDarken * captureVis,
      0,
      0.94,
    ),
    pawOffsetX: px * 0.95,
    pawOffsetZ: pz * 0.95,
    pawScaleW: baseW * 0.27 * umbraLiftScale * volScaleX * landSpread * capScale,
    pawScaleDF: baseD * 0.21 * umbraLiftScale * volScaleZ * landSpread * capScale,
    pawScaleDB: baseD * 0.22 * umbraLiftScale * volScaleZ * landSpread * capScale,
    pawOpacity: THREE.MathUtils.clamp(
      moodOp * pawBoost * umbraLiftFade * landDarken * captureVis,
      0,
      0.88,
    ),
  };
}

interface BoneRef {
  bone: THREE.Bone;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

interface CachedTemplate {
  scene: THREE.Object3D;
  size: THREE.Vector3;
  center: THREE.Vector3;
  minY: number;
}

const templateCache = new Map<string, Promise<CachedTemplate>>();
let contactShadowUmbraCache: THREE.CanvasTexture | null = null;
let contactShadowPenumbraCache: THREE.CanvasTexture | null = null;

/** Tight darker umbra core directly beneath paws & boots (cool deep-forest #101d13) */
function getContactShadowUmbraTexture(): THREE.CanvasTexture {
  if (contactShadowUmbraCache) return contactShadowUmbraCache;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.04, r, r, r * 0.94);
  g.addColorStop(0.0, "rgba(16, 29, 19, 0.94)");
  g.addColorStop(0.38, "rgba(16, 29, 19, 0.72)");
  g.addColorStop(0.7, "rgba(16, 29, 19, 0.22)");
  g.addColorStop(1.0, "rgba(16, 29, 19, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  contactShadowUmbraCache = tex;
  return tex;
}

/** Wider feathered ambient AO penumbra skirt around the actor's ground footprint (#101d13) */
function getContactShadowPenumbraTexture(): THREE.CanvasTexture {
  if (contactShadowPenumbraCache) return contactShadowPenumbraCache;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.1, r, r, r * 0.98);
  g.addColorStop(0.0, "rgba(16, 29, 19, 0.52)");
  g.addColorStop(0.45, "rgba(16, 29, 19, 0.30)");
  g.addColorStop(0.78, "rgba(16, 29, 19, 0.09)");
  g.addColorStop(1.0, "rgba(16, 29, 19, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  contactShadowPenumbraCache = tex;
  return tex;
}

function loadTemplate(url: string): Promise<CachedTemplate> {
  let cached = templateCache.get(url);
  if (!cached) {
    const priority = /player_|tamer/.test(url) ? 0 : 1;
    cached = (async () => {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`Failed to fetch ${url}: ${resp.status}`);
      const buffer = await resp.arrayBuffer();
      return enqueueGlbDecode(async () => {
        const gltf = await loader.parseAsync(buffer, "");
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = computeFastBindBox(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        return { scene: root, size, center, minY: box.min.y };
      }, priority);
    })();
    templateCache.set(url, cached);
  }
  return cached;
}

interface FacialEyeSpec {
  /** Left eye surface center in head-bone local space (+X fwd, +Y up, -Z left) */
  lx: number;
  ly: number;
  lz: number;
  /** Eye width and height radii in unscaled GLB space */
  rx: number;
  ry: number;
  /** Outward surface normal at the left eye in head-bone local space */
  lnx: number;
  lny: number;
  lnz: number;
  /** Species-matched brow fur / skin / bark / stone color */
  lidColor: string;
  /** Subtle lower-cheek fur / skin tint for organic closed-lid blending */
  cheekColor?: string;
  /** Subtle closed-lid lash crease color */
  lashColor: string;
  /** Catchlight specular dot radius multiplier */
  glintScale?: number;
}

/** Exact eye coordinates & brow colors measured from each single-mesh Ink Studio GLB */
const FACIAL_EYE_SPECS: Record<string, FacialEyeSpec> = {
  emberfox: {
    lx: 0.254,
    ly: 0.181,
    lz: -0.126,
    rx: 0.076,
    ry: 0.068,
    lnx: 0.77,
    lny: 0.03,
    lnz: -0.64,
    lidColor: "#8b4220",
    cheekColor: "#a07650",
    lashColor: "#281108",
  },
  dewshell: {
    lx: 0.314,
    ly: 0.319,
    lz: -0.151,
    rx: 0.064,
    ry: 0.069,
    lnx: 0.89,
    lny: 0.09,
    lnz: -0.44,
    lidColor: "#267f71",
    cheekColor: "#329182",
    lashColor: "#11312b",
  },
  voltkit: {
    lx: 0.295,
    ly: 0.235,
    lz: -0.176,
    rx: 0.064,
    ry: 0.074,
    lnx: 0.91,
    lny: 0.11,
    lnz: -0.39,
    lidColor: "#b87d1a",
    cheekColor: "#c89028",
    lashColor: "#2d1a07",
  },
  twigkin: {
    lx: 0.287,
    ly: 0.197,
    lz: -0.192,
    rx: 0.058,
    ry: 0.062,
    lnx: 0.9,
    lny: 0.1,
    lnz: -0.42,
    lidColor: "#4b2618",
    cheekColor: "#583020",
    lashColor: "#1d0e09",
  },
  puffowl: {
    lx: 0.365,
    ly: 0.129,
    lz: -0.138,
    rx: 0.076,
    ry: 0.086,
    lnx: 1.0,
    lny: 0.0,
    lnz: 0.02,
    lidColor: "#3f2722",
    cheekColor: "#543830",
    lashColor: "#190f0d",
  },
  pebblit: {
    lx: 0.323,
    ly: 0.207,
    lz: -0.188,
    rx: 0.084,
    ry: 0.070,
    lnx: 0.82,
    lny: 0.31,
    lnz: -0.49,
    lidColor: "#4a5c6e",
    cheekColor: "#566a7c",
    lashColor: "#1d252e",
  },
  briarstag: {
    lx: 0.304,
    ly: 0.19,
    lz: -0.145,
    rx: 0.056,
    ry: 0.060,
    lnx: 0.53,
    lny: 0.11,
    lnz: -0.84,
    lidColor: "#6c6356",
    cheekColor: "#7a7062",
    lashColor: "#241f1a",
  },
  cheeknut: {
    lx: 0.323,
    ly: 0.274,
    lz: -0.149,
    rx: 0.074,
    ry: 0.086,
    lnx: 0.99,
    lny: 0.02,
    lnz: -0.08,
    lidColor: "#c89566",
    cheekColor: "#efe0c4",
    lashColor: "#331b12",
  },
  pipwool: {
    lx: 0.284,
    ly: 0.120,
    lz: -0.149,
    rx: 0.071,
    ry: 0.079,
    lnx: 0.86,
    lny: 0.12,
    lnz: -0.50,
    lidColor: "#e6b992",
    cheekColor: "#f0c8a4",
    lashColor: "#3d2219",
  },
  // nappaw intentionally omitted: eyes are peacefully closed by design
  burrpup: {
    lx: 0.266,
    ly: 0.230,
    lz: -0.122,
    rx: 0.066,
    ry: 0.078,
    lnx: 0.96,
    lny: 0.02,
    lnz: -0.26,
    lidColor: "#8f4e28",
    cheekColor: "#c99668",
    lashColor: "#2b160d",
  },
  mallowbun: {
    lx: 0.282,
    ly: 0.272,
    lz: -0.115,
    rx: 0.066,
    ry: 0.083,
    lnx: 0.94,
    lny: 0.16,
    lnz: -0.31,
    lidColor: "#f0dec6",
    cheekColor: "#f5c2b2",
    lashColor: "#421e19",
  },
  gritclaw: {
    lx: 0.203,
    ly: 0.107,
    lz: -0.074,
    rx: 0.046,
    ry: 0.026,
    lnx: 0.90,
    lny: 0.03,
    lnz: -0.43,
    lidColor: "#302329",
    cheekColor: "#cabcb0",
    lashColor: "#140b12",
  },
  brimhorn: {
    lx: 0.347,
    ly: -0.071,
    lz: -0.143,
    rx: 0.056,
    ry: 0.034,
    lnx: 0.64,
    lny: 0.24,
    lnz: -0.73,
    lidColor: "#3d261d",
    cheekColor: "#4d3228",
    lashColor: "#1b0c07",
  },
  galeblade: {
    lx: 0.143,
    ly: 0.076,
    lz: -0.085,
    rx: 0.054,
    ry: 0.025,
    lnx: 0.56,
    lny: -0.12,
    lnz: -0.82,
    lidColor: "#2e6b36",
    cheekColor: "#c8bfa6",
    lashColor: "#132821",
  },
  tamer: {
    lx: 0.211,
    ly: 0.17,
    lz: -0.1,
    rx: 0.044,
    ry: 0.028,
    lnx: 0.91,
    lny: 0.08,
    lnz: -0.42,
    lidColor: "#b87654",
    cheekColor: "#c58664",
    lashColor: "#2d1a12",
    glintScale: 0.17,
  },
};

function speciesKeyFromUrl(url: string): string | null {
  const m = /\/([a-z0-9_-]+)\.glb(?:$|\?)/i.exec(url);
  if (!m) return null;
  const k = m[1].toLowerCase();
  if (k === "player_boy" || k === "player_girl") return "tamer";
  return k;
}

export interface BlinkDebugState {
  blinkClosed: number;
  hasEyelids: boolean;
  shaderBlink: boolean;
  hasCatchlights: boolean;
  lidVisible: boolean;
  lidRotX: number;
  lidSweep: number;
  speciesKey: string | null;
}

export type MeleeStepKind = "launch" | "stride" | "skid";

export interface MeleeStrikeOptions {
  tackle?: TackleRecovery;
  bodySlam?: BodySlamRecovery;
  hornRam?: HornRamRecovery;
  closeStrike?: CloseStrike;
  homePos: THREE.Vector3;
  targetPos: THREE.Vector3;
  kind: MeleeKind;
  targetRadius?: number;
  flankSign?: 1 | -1;
  onStep?: (pos: THREE.Vector3, intensity: number, stepKind: MeleeStepKind) => void;
  onFoley?: (phase: MeleeAudioPhase, intensity?: number) => void;
  onMotionBlur?: (strength: number, dirX: number, dirY: number, radial: number) => void;
  onSubHit?: (beat: 1 | 2) => void;
  onImpact?: () => void;
  onComplete?: () => void;
}

// The game and VfxLab pass the actor's position to the charge just before playAction.
const chargedStrikes = new WeakMap<THREE.Vector3, MeleeStrikeOptions>();

export function prepareMeleeStrike(options: MeleeStrikeOptions) {
  chargedStrikes.set(options.homePos, options);
}

export interface CreatureActor {
  anchor: THREE.Group;
  motionRoot: THREE.Group;
  rigKind: ActorRigKind;
  targetHeight: number;
  readonly contactRadius: number;
  setLocomotion: (state: ActorLocomotion) => void;
  setMood: (mood: "inkwellDusk" | "sunlitMeadow" | "slateStudio") => void;
  playAction: (type: ActorActionType, opts?: ActorActionOptions) => void;
  playMeleeStrike: (opts: MeleeStrikeOptions) => void;
  cancelMelee: () => void;
  isMeleeActive: () => boolean;
  setCaptured: (captured: boolean) => void;
  resetFaint: () => void;
  setCloakAccent: (hex: string) => void;
  setHighlight: (active: boolean) => void;
  setBlinkForQa: (value: number | null) => void;
  getBlinkDebugState: () => BlinkDebugState;
  getWorldCenter: (out?: THREE.Vector3) => THREE.Vector3;
  getCastOrigin: (out?: THREE.Vector3) => THREE.Vector3;
  consumeStep: () => boolean;
  update: (dt: number, elapsed: number, rawDt?: number) => void;
  dispose: () => void;
}

export async function createCreatureActor(
  url: string,
  opts: {
    rigKind: ActorRigKind;
    targetHeight?: number;
    position?: THREE.Vector3;
    yaw?: number;
    eyeLightHex?: string;
    cloakHex?: string;
    mass?: number;
  },
): Promise<CreatureActor> {
  const targetHeight = opts.targetHeight ?? 1.5;
  const actorMass = Math.max(0.55, opts.mass ?? 1.0);
  const anchor = new THREE.Group();
  if (opts.position) anchor.position.copy(opts.position);
  anchor.rotation.y = opts.yaw ?? 0;

  const motionRoot = new THREE.Group();
  anchor.add(motionRoot);

  const tpl = await loadTemplate(url);
  const model = SkeletonUtils.clone(tpl.scene);
  motionRoot.add(model);

  const rig = opts.rigKind;
  const isQuad = rig === "quadruped" || rig === "stag";

  const scale = tpl.size.y > 0.01 ? targetHeight / tpl.size.y : 1;
  const halfW = tpl.size.x * scale * 0.5;
  const halfD = tpl.size.z * scale * 0.5;
  const contactRadius = THREE.MathUtils.clamp(
    isQuad
      ? Math.min(Math.max(halfW * 0.95, halfD * 0.56), targetHeight * 0.56)
      : Math.max(halfW * 0.85, halfD * 0.72),
    0.32,
    0.85,
  );
  // Tiny turf-seat offset removes bind-pose bounding-box float so paws & boots sit flush on terrain
  const turfSeat = targetHeight * (isQuad ? 0.022 : rig === "tamer" ? 0.012 : 0.016);
  model.scale.setScalar(scale);
  model.position.set(
    -tpl.center.x * scale,
    -tpl.minY * scale - turfSeat,
    -tpl.center.z * scale,
  );

  const bones = new Map<string, BoneRef>();
  const flashStrength = { value: 0 };
  const flashTint = { value: new THREE.Color() };
  const blinkUniform = { value: 0 };
  const glintAliveUniform = { value: 1 };
  const clonedMaterials: THREE.MeshStandardMaterial[] = [];
  const emissiveMaterials: { mat: THREE.MeshStandardMaterial; baseIntensity: number }[] = [];
  const eyeMeshes: { mesh: THREE.Object3D; baseScaleY: number }[] = [];

  const speciesKey = speciesKeyFromUrl(url);
  const eyeSpec = speciesKey ? FACIAL_EYE_SPECS[speciesKey] ?? null : null;

  // First pass: register all bind-pose bones & ensure exact bind-pose world matrices before computing shader eye maps
  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const b = obj as THREE.Bone;
      bones.set(b.name, {
        bone: b,
        pos: b.position.clone(),
        quat: b.quaternion.clone(),
      });
    }
  });
  model.updateMatrixWorld(true);
  const headBoneRef = bones.get("head");
  const hasShaderBlink = Boolean(eyeSpec && headBoneRef);

  const upVec = new THREE.Vector3(0, 1, 0);
  const buildEyeInvMatrix = (
    mesh: THREE.Mesh,
    spec: FacialEyeSpec,
    headBone: THREE.Bone,
    side: -1 | 1,
  ): THREE.Matrix4 => {
    // Convert head-bone bind-pose eye ellipse directly into mesh bind-pose local space!
    // Vertices in the vertex shader (`position`) stay 100% locked to this space through all head rotations & skinning.
    const headInMesh = mesh.matrixWorld.clone().invert().multiply(headBone.matrixWorld);
    const zAxis = new THREE.Vector3(
      spec.lnx,
      spec.lny,
      side < 0 ? -Math.abs(spec.lnz) : Math.abs(spec.lnz),
    ).normalize();
    const xAxis = new THREE.Vector3().crossVectors(upVec, zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const depth = Math.max(spec.rx, spec.ry) * 1.15;
    const eyeInHead = new THREE.Matrix4().makeBasis(
      xAxis.clone().multiplyScalar(spec.rx * 1.24),
      yAxis.clone().multiplyScalar(spec.ry * 1.24),
      zAxis.clone().multiplyScalar(depth),
    );
    eyeInHead.setPosition(
      spec.lx,
      spec.ly,
      side < 0 ? -Math.abs(spec.lz) : Math.abs(spec.lz),
    );
    return headInMesh.multiply(eyeInHead).invert();
  };

  const lidColorUniform = {
    value: new THREE.Color(eyeSpec?.lidColor ?? "#8b4220"),
  };
  const cheekColorUniform = {
    value: new THREE.Color(eyeSpec?.cheekColor ?? eyeSpec?.lidColor ?? "#a07650"),
  };
  const lashColorUniform = {
    value: new THREE.Color(eyeSpec?.lashColor ?? "#281108"),
  };

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh || (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const isEyeMesh = /eye|lid/i.test(mesh.name);
      const isGlossPart = /eye|crystal|gem|claw|horn|shell|lantern|glass/i.test(mesh.name);
      if (isEyeMesh) {
        eyeMeshes.push({ mesh, baseScaleY: mesh.scale.y });
      }
      if (!mesh.geometry.boundingBox) {
        mesh.geometry.computeBoundingBox();
      }
      const geoBox = mesh.geometry.boundingBox;
      const bindMinYUniform = { value: geoBox ? geoBox.min.y : 0 };
      const bindHeightUniform = {
        value: geoBox ? Math.max(0.01, geoBox.max.y - geoBox.min.y) : 1.0,
      };
      const eyeInvMatL =
        eyeSpec && headBoneRef
          ? buildEyeInvMatrix(mesh, eyeSpec, headBoneRef.bone, -1)
          : new THREE.Matrix4();
      const eyeInvMatR =
        eyeSpec && headBoneRef
          ? buildEyeInvMatrix(mesh, eyeSpec, headBoneRef.bone, 1)
          : new THREE.Matrix4();
      const hasEyeBlinkUniform = { value: eyeSpec && headBoneRef ? 1.0 : 0.0 };
      const eyeInvLUniform = { value: eyeInvMatL };
      const eyeInvRUniform = { value: eyeInvMatR };

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!m) return m;
        const c = m.clone() as THREE.MeshStandardMaterial;
        clonedMaterials.push(c);
        const hadMap = Boolean(c.emissiveMap);
        if (hadMap) {
          c.emissive = new THREE.Color(0xffffff);
          c.emissiveIntensity = 1.45;
          emissiveMaterials.push({ mat: c, baseIntensity: 1.45 });
        }
        // Calibrate PBR response: glossy eyes/claws/crystals/shells catch vivid sky catchlights
        // while painted fur stays velvety with rich daylight contrast and warm silhouette readability.
        let isGlossyMat = isGlossPart;
        if (c.isMeshStandardMaterial) {
          isGlossyMat = isGlossPart || c.roughness < 0.45 || c.metalness > 0.22;
          if (isEyeMesh) {
            c.envMapIntensity = 1.55;
            if (!c.roughnessMap) c.roughness = Math.min(c.roughness, 0.22);
          } else if (isGlossyMat) {
            c.envMapIntensity = 1.28;
          } else {
            c.envMapIntensity = 0.54;
            if (!c.roughnessMap) c.roughness = Math.max(c.roughness, 0.72);
          }
        }
        const furDetailScaleUniform = {
          value: isEyeMesh || isGlossyMat ? 0.0 : rig === "tamer" ? 0.35 : 1.0,
        };
        // Zero-protrusion shader-based feathered eyelid blink + flush cornea catchlights +
        // velvety directional fur micro-detail & backlit rim + hit flash!
        c.customProgramCacheKey = () => "actor-hit-rim-v3";
        c.onBeforeCompile = (shader) => {
          shader.uniforms.hitStrength = flashStrength;
          shader.uniforms.hitTint = flashTint;
          shader.uniforms.uBlink = blinkUniform;
          shader.uniforms.uHasEyeBlink = hasEyeBlinkUniform;
          shader.uniforms.uEyeInvMatL = eyeInvLUniform;
          shader.uniforms.uEyeInvMatR = eyeInvRUniform;
          shader.uniforms.uLidColor = lidColorUniform;
          shader.uniforms.uCheekColor = cheekColorUniform;
          shader.uniforms.uLashColor = lashColorUniform;
          shader.uniforms.uGlintAlive = glintAliveUniform;
          shader.uniforms.uBindMinY = bindMinYUniform;
          shader.uniforms.uBindHeight = bindHeightUniform;
          shader.uniforms.uFurDetailScale = furDetailScaleUniform;

          shader.vertexShader = shader.vertexShader
            .replace(
              "#include <common>",
              `#include <common>
               varying vec3 vBindPos;
               varying vec3 vBindNormal;`,
            )
            .replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
               vBindPos = position;
               vBindNormal = length(normal) > 1e-5 ? normalize(normal) : vec3(0.0, 1.0, 0.0);`,
            );

          shader.fragmentShader =
            `uniform float hitStrength;
             uniform vec3 hitTint;
             uniform float uBlink;
             uniform float uHasEyeBlink;
             uniform mat4 uEyeInvMatL;
             uniform mat4 uEyeInvMatR;
             uniform vec3 uLidColor;
             uniform vec3 uCheekColor;
             uniform vec3 uLashColor;
             uniform float uGlintAlive;
             uniform float uBindMinY;
             uniform float uBindHeight;
             uniform float uFurDetailScale;
             varying vec3 vBindPos;
             varying vec3 vBindNormal;

             struct ShaderEyeEval {
               float lidCover;
               float lashLine;
               float glintWeight;
               float vGrad;
               float radial;
               float lidStroke;
               float creaseAo;
             };

             // Zero-protrusion stylized eyelid closure with feathered outer perimeter (r in [0.74, 1.06])
             // + directional brushstroke fur variation + flush cornea catchlights directly on face mesh!
             ShaderEyeEval evalShaderEye(mat4 invMat, float blink) {
               ShaderEyeEval res;
               res.lidCover = 0.0;
               res.lashLine = 0.0;
               res.glintWeight = 0.0;
               res.vGrad = 0.5;
               res.radial = 2.0;
               res.lidStroke = 0.0;
               res.creaseAo = 0.0;

               vec3 p = (invMat * vec4(vBindPos, 1.0)).xyz;
               float r2 = p.x * p.x + p.y * p.y;
               if (r2 > 1.56 || p.z < -0.72 || p.z > 0.85) {
                 return res;
               }
               float r = sqrt(r2);
               res.radial = r;
               float frontMask = smoothstep(-0.68, -0.32, p.z) * (1.0 - smoothstep(0.55, 0.85, p.z));

               // Organic fur-tuft feathered perimeter across r in [0.74, 1.06] so lid melts into real cheek & brow fur
               float ang = r2 > 1e-6 ? atan(p.y, p.x) : 0.0;
               float furEdgeJitter =
                 0.024 * sin(ang * 9.0 + vBindPos.x * 36.0) +
                 0.014 * cos(ang * 13.0 - vBindPos.y * 42.0);
               float featheredMask = (1.0 - smoothstep(0.74, 1.06, r + furEdgeJitter)) * frontMask;
               float lashSocketMask = (1.0 - smoothstep(0.88, 1.12, r)) * frontMask;

               res.vGrad = clamp(p.y * 0.5 + 0.5, 0.0, 1.0);

               // Soft velvety low-frequency painterly brushstroke warmth across closed lid (zero parallel striping!)
               float archY = p.y - 0.16 * p.x * p.x;
               float softGlowA = sin(archY * 4.2 + p.x * 2.6);
               float softGlowB = cos(p.x * 5.5 - archY * 3.1 + sin(p.x * 2.4) * 0.6);
               res.lidStroke = (softGlowA * 0.62 + softGlowB * 0.38) * 0.30;

               if (blink > 0.005) {
                 float creaseV = -0.38 + 0.20 * p.x * p.x;
                 float upperEdge = mix(1.22, creaseV - 0.025, blink);
                 float lowerBlink = smoothstep(0.18, 1.0, blink);
                 float lowerEdge = mix(-1.22, creaseV + 0.035, lowerBlink);

                 float upperCover = smoothstep(upperEdge - 0.045, upperEdge + 0.045, p.y);
                 float lowerCover = 1.0 - smoothstep(lowerEdge - 0.045, lowerEdge + 0.045, p.y);
                 float rawCover = clamp(upperCover + lowerCover, 0.0, 1.0);
                 float activeBlink = smoothstep(0.005, 0.04, blink);
                 res.lidCover = featheredMask * rawCover * activeBlink;

                 float dLash = abs(p.y - (upperEdge + 0.02));
                 float lashSpan = 1.0 - smoothstep(0.60, 0.94, abs(p.x));
                 res.lashLine = (1.0 - smoothstep(0.030, 0.105, dLash)) * lashSpan * lashSocketMask * smoothstep(0.08, 0.34, blink);
                 float creaseBand = (1.0 - smoothstep(0.04, 0.28, dLash)) * smoothstep(0.02, 0.14, p.y - upperEdge);
                 res.creaseAo = creaseBand * lashSpan * featheredMask * smoothstep(0.15, 0.65, blink);
               }

               if (res.lidCover < 0.92 && p.z > -0.35) {
                 vec2 dMain = (p.xy - vec2(-0.20, 0.23)) / vec2(0.17, 0.19);
                 float mainDot = 1.0 - smoothstep(0.58, 1.0, length(dMain));
                 vec2 dSub = (p.xy - vec2(0.21, -0.20)) / vec2(0.085, 0.085);
                 float subDot = (1.0 - smoothstep(0.55, 1.0, length(dSub))) * 0.58;
                 res.glintWeight = clamp(mainDot + subDot, 0.0, 1.0) * frontMask * (1.0 - res.lidCover) * (1.0 - res.lashLine);
               }

               return res;
             }\n` +
            shader.fragmentShader
              .replace(
                "#include <map_fragment>",
                `diffuseColor.rgb = mix(diffuseColor.rgb, hitTint, .36 * hitStrength);
                 #include <map_fragment>`,
              )
              .replace(
                "#include <color_fragment>",
                `#include <color_fragment>
                 float eyeLidSuppress = 0.0;
                 float eyeGlintWeight = 0.0;
                 if (uHasEyeBlink > 0.5) {
                   ShaderEyeEval eyeL = evalShaderEye(uEyeInvMatL, uBlink);
                   ShaderEyeEval eyeR = evalShaderEye(uEyeInvMatR, uBlink);
                   bool useLeft = eyeL.lidCover >= eyeR.lidCover;
                   float lidCover = max(eyeL.lidCover, eyeR.lidCover);
                   float lashLine = max(eyeL.lashLine, eyeR.lashLine);
                   eyeGlintWeight = max(eyeL.glintWeight, eyeR.glintWeight);
                   float vGrad = useLeft ? eyeL.vGrad : eyeR.vGrad;
                   float eyeRadial = useLeft ? eyeL.radial : eyeR.radial;
                   float lidStroke = useLeft ? eyeL.lidStroke : eyeR.lidStroke;
                   float creaseAo = max(eyeL.creaseAo, eyeR.creaseAo);
                   if (lidCover > 0.001 || lashLine > 0.001) {
                     // Velvety painterly warmth across closed lid + soft cheek harmony (no fine parallel lines!)
                     vec3 lidBase = mix(uCheekColor, uLidColor, smoothstep(0.14, 0.64, vGrad));
                     float browShade = mix(0.89, 1.07, smoothstep(0.24, 0.90, vGrad));
                     vec3 paintedLid = lidBase * browShade;
                     paintedLid *= 1.0 + lidStroke * 0.045;
                     paintedLid += vec3(0.032, 0.019, 0.008) * max(0.0, lidStroke) * (0.45 + 0.55 * vGrad);
                     paintedLid *= mix(1.0, 0.80, creaseAo * 0.55);
                     // Softly blend outer lid rim tones into underlying painted brow & cream-cheek fur
                     float rimHarmony = smoothstep(0.56, 0.96, eyeRadial) * 0.36;
                     vec3 harmonizedLid = mix(paintedLid, diffuseColor.rgb * 0.96 + paintedLid * 0.08, rimHarmony);
                     diffuseColor.rgb = mix(diffuseColor.rgb, harmonizedLid, lidCover);
                     diffuseColor.rgb = mix(diffuseColor.rgb, uLashColor, lashLine * 0.94);
                     eyeLidSuppress = clamp(max(lidCover, lashLine), 0.0, 1.0);
                   }
                 }
                 // Subtle painted fur-tuft micro-albedo variation + cool micro-AO along paw/toe creases & lower folds
                 float furNormY = clamp((vBindPos.y - uBindMinY) / max(0.01, uBindHeight), 0.0, 1.0);
                 float furTuftA = sin(vBindPos.x * 64.0 + sin(vBindPos.y * 44.0 + vBindPos.z * 38.0) * 1.45);
                 float furTuftB = sin(vBindPos.y * 108.0 - vBindPos.x * 52.0 + vBindPos.z * 74.0);
                 float furTuft = furTuftA * 0.58 + furTuftB * 0.42;
                 if (uFurDetailScale > 0.01) {
                   float furLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                   float furMask = uFurDetailScale * (1.0 - eyeLidSuppress * 0.98) * smoothstep(0.04, 0.22, furLuma);
                   vec3 furHighlight = mix(vec3(0.95, 0.93, 0.92), vec3(1.06, 1.03, 0.98), furTuft * 0.5 + 0.5);
                   diffuseColor.rgb *= mix(vec3(1.0), furHighlight, furMask * 0.62);

                   float downFold = smoothstep(0.18, -0.58, vBindNormal.y);
                   float pawZone = 1.0 - smoothstep(0.06, 0.24, furNormY);
                   float toeCrease = pawZone * (0.45 + 0.55 * smoothstep(-0.25, 0.65, -furTuftB));
                   float foldCrease = downFold * (0.50 + 0.50 * smoothstep(-0.20, 0.65, -furTuftA));
                   float microAo = clamp(max(foldCrease * 0.58, toeCrease * 0.68), 0.0, 0.72) * furMask;
                   diffuseColor.rgb *= mix(vec3(1.0), vec3(0.84, 0.87, 0.94), microAo * 0.42);
                 }`,
              )
              .replace(
                "#include <roughnessmap_fragment>",
                `#include <roughnessmap_fragment>
                 if (eyeLidSuppress > 0.001) {
                   roughnessFactor = mix(roughnessFactor, 0.88, eyeLidSuppress);
                 }`,
              )
              .replace(
                "#include <emissivemap_fragment>",
                `#include <emissivemap_fragment>
                 totalEmissiveRadiance *= (1.0 - eyeLidSuppress);
                 if (eyeGlintWeight > 0.001) {
                   totalEmissiveRadiance += vec3(1.12, 1.10, 1.02) * eyeGlintWeight * uGlintAlive * 0.72;
                 }
                 float hitEdge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
                 float detail = dot(diffuseColor.rgb, vec3(.299, .587, .114));
                 float rim = smoothstep(.08, .78, hitEdge);
                 float warmRim = smoothstep(.46, .92, hitEdge) * (0.45 + 0.55 * max(normal.y, 0.0));
                 totalEmissiveRadiance += vec3(0.062, 0.052, 0.036) * warmRim * (0.4 + 0.6 * sqrt(detail));
                 if (uFurDetailScale > 0.01) {
                   // Soft warm golden backlit velvety rim on cheek fluff, chest ruff & tail flame tips
                   float velvetMask = uFurDetailScale * smoothstep(0.45, 0.78, roughnessFactor) * (1.0 - eyeLidSuppress);
                   float tuftSheen = 0.76 + 0.24 * sin(vBindPos.x * 78.0 + vBindPos.y * 56.0 + vBindPos.z * 68.0);
                   float fluffWeight = smoothstep(0.18, 0.68, detail) * smoothstep(0.14, 0.34, furNormY);
                   float velvetEdge = smoothstep(0.34, 0.86, hitEdge) * (0.40 + 0.60 * max(normal.y, 0.0));
                   vec3 velvetGold = mix(vec3(0.072, 0.056, 0.030), diffuseColor.rgb * vec3(0.16, 0.125, 0.072) + vec3(0.028, 0.020, 0.010), 0.60);
                   totalEmissiveRadiance += velvetGold * velvetEdge * velvetMask * tuftSheen * (0.35 + 0.65 * fluffWeight);
                 }
                 vec3 hot = mix(vec3(1., .94, .84), hitTint, .18 + .46 * rim);
                 float relief = .012 + .39 * sqrt(detail) + .19 * rim * smoothstep(.0, .08, detail);
                 totalEmissiveRadiance += hot * (1.55 * hitStrength * relief);`,
              );
        };
        c.needsUpdate = true;
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    }
  });

  // Note: intentionally NO per-actor THREE.PointLight here — adding/removing/hiding
  // dynamic PointLights changes Three.js's global numPointLights and triggers multi-second
  // synchronous full-scene shader recompilation freezes! Eye/accent glow is handled in-shader
  // via actor-hit-rim-v3 + emissive maps at zero scene-light cost.

  // Dual-layered rich soft AO contact shadow — lives in anchor (outside motionRoot) so it stays planted on terrain!
  // Layer 1: wider feathered ambient penumbra; Layer 2: tight darker umbra core directly under paws/boots.
  const contactShadowGeo = new THREE.PlaneGeometry(1, 1);
  contactShadowGeo.rotateX(-Math.PI / 2);

  const penumbraMat = new THREE.MeshBasicMaterial({
    map: getContactShadowPenumbraTexture(),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const penumbraShadow = new THREE.Mesh(contactShadowGeo, penumbraMat);
  penumbraShadow.position.y = 0.012;
  penumbraShadow.renderOrder = 1;

  const umbraMat = new THREE.MeshBasicMaterial({
    map: getContactShadowUmbraTexture(),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const umbraShadow = new THREE.Mesh(contactShadowGeo, umbraMat);
  umbraShadow.position.y = 0.018;
  umbraShadow.renderOrder = 2;

  const shadowBaseW = targetHeight * (isQuad ? 0.92 : rig === "ent" ? 0.8 : 0.7);
  const shadowBaseD = targetHeight * (isQuad ? 1.24 : rig === "ent" ? 0.8 : 0.7);
  penumbraShadow.scale.set(shadowBaseW * 1.34, 1, shadowBaseD * 1.34);
  umbraShadow.scale.set(shadowBaseW * 0.74, 1, shadowBaseD * 0.74);
  anchor.add(penumbraShadow, umbraShadow);

  // Quadruped individual 4-paw contact shadow footprints (FL, FR, BL, BR) for crisp daylight & slope grounding
  let pawShadowMat: THREE.MeshBasicMaterial | null = null;
  let pawShadowFL: THREE.Mesh | null = null;
  let pawShadowFR: THREE.Mesh | null = null;
  let pawShadowBL: THREE.Mesh | null = null;
  let pawShadowBR: THREE.Mesh | null = null;
  if (isQuad) {
    pawShadowMat = new THREE.MeshBasicMaterial({
      map: getContactShadowUmbraTexture(),
      transparent: true,
      opacity: 0.60,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const makePawDisc = (px: number, pz: number, sx: number, sz: number) => {
      const m = new THREE.Mesh(contactShadowGeo, pawShadowMat!);
      m.position.set(px, 0.022, pz);
      m.scale.set(sx, 1, sz);
      m.renderOrder = 2;
      return m;
    };
    const halfW = targetHeight * 0.16;
    const frontZ = targetHeight * 0.30;
    const hindZ = -targetHeight * 0.31;
    pawShadowFL = makePawDisc(halfW, frontZ, shadowBaseW * 0.27, shadowBaseD * 0.21);
    pawShadowFR = makePawDisc(-halfW, frontZ, shadowBaseW * 0.27, shadowBaseD * 0.21);
    pawShadowBL = makePawDisc(halfW, hindZ, shadowBaseW * 0.28, shadowBaseD * 0.22);
    pawShadowBR = makePawDisc(-halfW, hindZ, shadowBaseW * 0.28, shadowBaseD * 0.22);

    anchor.add(pawShadowFL, pawShadowFR, pawShadowBL, pawShadowBR);
  }

  let currentMood: "inkwellDusk" | "sunlitMeadow" | "slateStudio" = "inkwellDusk";
  let moodShadowOpacity = 0.58;
  function setMood(mood: "inkwellDusk" | "sunlitMeadow" | "slateStudio") {
    currentMood = mood;
    moodShadowOpacity =
      mood === "sunlitMeadow" ? 0.74 : mood === "slateStudio" ? 0.64 : 0.58;
  }

  // Selection/target ring under feet (shown during target aim or starter inspect)
  const ringGeo = new THREE.RingGeometry(0.55, 0.72, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(opts.eyeLightHex ?? "#ffe17d"),
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const highlightRing = new THREE.Mesh(ringGeo, ringMat);
  highlightRing.position.y = 0.04;
  highlightRing.renderOrder = 2;
  anchor.add(highlightRing);

  // Subtle colored scarf/cloak tint for Tamer profile identity without muddying skin tones
  function setCloakAccent(hex: string) {
    if (opts.rigKind !== "tamer") return;
    const tint = new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), 0.86);
    for (const m of clonedMaterials) {
      m.color.copy(tint);
    }
  }
  if (opts.cloakHex) setCloakAccent(opts.cloakHex);

  const { sin, cos, PI, exp } = Math;
  const { smoothstep, lerp, clamp, damp } = THREE.MathUtils;

  const bodyRef = bones.get("body");
  const hasBone = (name: string) => bones.has(name);

  function turn(name: string, pitch: number, yaw = 0, roll = 0) {
    const ref = bones.get(name);
    if (!ref) return;
    if (name === "body") {
      qTmp.setFromEuler(eTmp.set(pitch, yaw, roll, "YXZ"));
      ref.bone.quaternion.copy(qTmp).multiply(ref.quat);
    } else {
      ref.bone.quaternion.setFromEuler(eTmp.set(roll, yaw, -pitch, "YZX"));
    }
  }

  let movement: ActorLocomotion = {};
  let speedNorm = 0;
  let strideBlend = 0;
  let accelLean = 0;
  let decelSettle = 0;
  let turnSmooth = 0;
  let bankRoll = 0;
  let gaitPhase = Math.random() * Math.PI * 2;
  let lastStepIndex = Math.floor((gaitPhase + 0.12) / PI);
  let stepPending = false;
  let wasIdle = true;
  let gallop = 0;
  let air = 0;
  let rise = 0;
  let wasAirborne = false;
  let lastAirVel = 0;
  let landImpact = 1.0;
  let landingAge = 1;
  let moving = 0;
  let legReturnBlend = 0;
  let groundPitch = 0;
  let groundRoll = 0;
  let pawOffFL = 0;
  let pawOffFR = 0;
  let pawOffBL = 0;
  let pawOffBR = 0;
  let pawYFL = 0;
  let pawYFR = 0;
  let pawYBL = 0;
  let pawYBR = 0;
  let frontPairRoll = 0;
  let hindPairRoll = 0;
  let pairGroundPitch = 0;
  let battleStance = 0;
  // Smoothed pose channels so idle <-> walk <-> sprint <-> jump <-> land <-> battle never snap
  let poseX = 0,
    poseY = 0,
    poseZ = 0;
  let posePitch = 0,
    poseYaw = 0,
    poseRoll = 0;
  let poseSx = 1,
    poseSy = 1,
    poseSz = 1;
  let poseHeadPitch = 0,
    poseHeadYaw = 0,
    poseHeadRoll = 0;

  // Organic living micro-motion state (randomized per actor so creatures never sync up!)
  const lifeSeed = Math.random() * Math.PI * 2;
  const forearmRRef = bones.get("forearmR");
  const restArmOut = forearmRRef
    ? clamp(
        Math.atan2(
          Math.abs(forearmRRef.pos.z),
          Math.max(0.05, Math.abs(forearmRRef.pos.y)),
        ),
        0.24,
        0.64,
      )
    : 0.42;
  let stanceSide = Math.random() < 0.5 ? 1 : -1;
  let stanceShift = stanceSide * (0.65 + Math.random() * 0.35);
  let stanceTimer = 3.2 + Math.random() * 4.5;
  let fidgetTimer = 2.6 + Math.random() * 4.2;
  let fidgetAge = 10;
  let fidgetKind: "shift" | "hop" | "stretch" | "ruffle" = "shift";
  let blinkTimer = 1.4 + Math.random() * 2.8;
  let blinkAge = 1.0;
  let blinkDoublePending = false;
  let qaBlinkOverride: number | null = null;
  let lastBlinkClosed = 0;
  let earTwitchTimer = 2.0 + Math.random() * 3.5;
  let earTwitchAge = 1.0;
  let earTwitchSide = 1;
  let curiosityTimer = 1.5 + Math.random() * 2.6;
  let curiosityYawTarget = 0;
  let curiosityPitchTarget = 0;
  let curiosityRollTarget = 0;
  let curiosityYaw = 0;
  let curiosityPitch = 0;
  let curiosityRoll = 0;

  let action: {
    type: ActorActionType;
    age: number;
    dur: number;
    triggerAt: number;
    castStyle: CastStyle;
    hitStyle: HitStyle;
    tackle?: TackleRecovery;
    bodySlam?: BodySlamRecovery;
    hornRam?: HornRamRecovery;
    closeStrike?: CloseStrike;
    rangedStrike?: RangedStrike;
    rangedProfile?: RangedSpellProfile;
    rangedStartAge: number;
    rangedFoleyFlags: number;
    rangedStepFlags: number;
    rangedSubBeatFlags: number;
    onRangedFoley?: (
      phase: RangedAudioPhase,
      beat?: 1 | 2 | 3,
      intensity?: number,
    ) => void;
    onRangedStep?: (
      target: "caster" | "defender",
      intensity: number,
      stepKind: MeleeStepKind,
    ) => void;
    onRangedSubBeat?: (beatIndex: number) => void;
    onMotionBlur?: (
      strength: number,
      dirX: number,
      dirY: number,
      radial: number,
    ) => void;
    koSequence?: KoFaintSequence;
    koFoleyFlags: number;
    koStepFlags: number;
    onKoFoley?: (phase: KoFoleyPhase, intensity?: number) => void;
    onKoStep?: (intensity: number, stepKind: MeleeStepKind) => void;
    victoryFoleyFlags: number;
    victoryStepFlags: number;
    onVictoryFoley?: (phase: VictoryFoleyPhase, intensity?: number) => void;
    onVictoryStep?: (intensity: number, stepKind: MeleeStepKind) => void;
    onVictoryBloom?: (amount: number) => void;
    heavy: boolean;
    onTrigger?: () => void;
  } | null = null;

  let captureMode: "idle" | "absorb" | "breakout" = "idle";
  let captureProgress = 0;
  let capturedState = 0;
  let fainted = false;
  let koVisScale = 1;
  const flashHold = 0.045;
  const flashRecovery = 0.095;
  let flashTimer = 0;
  let hitstopTremorAge = 0;

  let highlightTarget = 0;
  let highlightAlpha = 0;

  function pulse(t: number, start: number, peak: number, end: number): number {
    return smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));
  }

  function spring(t: number, start: number, freq: number, decay: number): number {
    const u = Math.max(0, t - start);
    return sin(freq * u) * exp(-decay * u) * (1 - smoothstep(t, 0.88, 1));
  }

  function shortestAngleDelta(from: number, to: number): number {
    const d = to - from;
    return Math.atan2(sin(d), cos(d));
  }

  function setLocomotion(state: ActorLocomotion) {
    movement = state;
  }

  type Strike = MeleeStrikeOptions & {
    age: number;
    totalDur: number;
    impactAt: number;
    subHit1At: number;
    subHit2At: number;
    subHit1Fired: boolean;
    subHit2Fired: boolean;
    impactFired: boolean;
    startYaw: number;
    targetYaw: number;
    turnBy: number;
    forward: THREE.Vector3;
    right: THREE.Vector3;
    distance: number;
    flankDir: 1 | -1;
    prevX: number;
    prevZ: number;
    gaitPhase: number;
    lastStrideIdx: number;
    cueFlags: number;
    foleyFlags: number;
    strideLen: number;
  };
  let melee: Strike | null = null;
  const dashCoordTmp = { fwd: 0, lat: 0 };
  const dashVelTmp = { vfwd: 0, vlat: 0, speed: 0 };
  const meleeResTmp = { lift: 0, legCycle: 0, landBounce: 0 };

  function resetMeleePoseState() {
    poseX = 0;
    poseY = 0;
    poseZ = 0;
    posePitch = 0;
    poseYaw = 0;
    poseRoll = 0;
    poseSx = 1;
    poseSy = 1;
    poseSz = 1;
    poseHeadPitch = 0;
    poseHeadYaw = 0;
    poseHeadRoll = 0;
    motionRoot.position.set(0, 0, 0);
    motionRoot.scale.set(1, 1, 1);
  }

  function meleeTimings(kind: MeleeKind): [number, number, number, number] {
    switch (kind) {
      case "tackle":
        return [TACKLE_END, TACKLE_HIT, -1, -1];
      case "scratch":
        return [SCRATCH_END, SCRATCH_HIT, SCRATCH_LEAD, -1];
      case "quick_dash":
        return [QUICK_DASH_END, QUICK_DASH_HIT, -1, -1];
      case "peck":
        return [PECK_END, PECK_HIT, PECK_JAB1, PECK_JAB2];
      case "bite":
        return [BITE_END, BITE_HIT, -1, -1];
      case "tail_whip":
        return [TAIL_WHIP_END, TAIL_WHIP_HIT, -1, -1];
      case "body_slam":
        return [BODY_SLAM_END, BODY_SLAM_HIT, -1, -1];
      case "horn_ram":
        return [HORN_RAM_END, HORN_RAM_HIT, -1, -1];
      case "pounce":
        return [POUNCE_END, POUNCE_HIT, -1, -1];
      case "uppercut":
        return [UPPERCUT_END, UPPERCUT_HIT, -1, -1];
    }
  }

  function playMeleeStrike(options: MeleeStrikeOptions) {
    chargedStrikes.delete(anchor.position);
    if (
      melee?.tackle ||
      melee?.bodySlam ||
      melee?.hornRam ||
      melee?.closeStrike ||
      action?.tackle ||
      action?.bodySlam ||
      action?.hornRam ||
      action?.closeStrike ||
      action?.rangedStrike
    ) {
      cancelMelee();
    }
    const homePos = options.homePos.clone();
    const forward = options.targetPos.clone().sub(homePos).setY(0);
    const distance = forward.length();
    const startYaw = anchor.rotation.y;
    if (distance > 1e-4) {
      forward.divideScalar(distance);
    } else {
      forward.set(sin(startYaw), 0, cos(startYaw));
    }
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    const targetYaw = distance > 1e-4 ? Math.atan2(forward.x, forward.z) : startYaw;
    const [totalDur, impactAt, subHit1At, subHit2At] = meleeTimings(options.kind);
    const strideLen = isQuad
      ? targetHeight * 1.15
      : rig === "owl"
        ? targetHeight * 1.3
        : targetHeight * 0.85;
    melee = {
      ...options,
      homePos,
      startYaw,
      targetYaw,
      turnBy: shortestAngleDelta(startYaw, targetYaw),
      forward,
      right,
      distance,
      flankDir: options.flankSign ?? 1,
      age: 0,
      totalDur,
      impactAt,
      subHit1At,
      subHit2At,
      subHit1Fired: false,
      subHit2Fired: false,
      impactFired: false,
      prevX: homePos.x,
      prevZ: homePos.z,
      gaitPhase: 0,
      lastStrideIdx: 0,
      cueFlags: 0,
      foleyFlags: 0,
      strideLen,
    };
    action = null;
    stepPending = false;
  }

  function cancelMelee() {
    chargedStrikes.delete(anchor.position);
    if (
      action?.tackle ||
      action?.bodySlam ||
      action?.hornRam ||
      action?.closeStrike ||
      action?.rangedStrike ||
      action?.koSequence ||
      action?.type === "ko"
    ) {
      action.onMotionBlur?.(0, 0, 0, 0);
      action.tackle?.cancel();
      action.bodySlam?.cancel();
      action.hornRam?.cancel();
      action.closeStrike?.cancel();
      action.rangedStrike?.cancel();
      action.koSequence?.cancel();
      action = null;
      resetMeleePoseState();
    }
    if (melee) {
      melee.onMotionBlur?.(0, 0, 0, 0);
      if (melee.tackle || melee.bodySlam || melee.hornRam || melee.closeStrike) {
        melee.tackle?.cancel();
        melee.bodySlam?.cancel();
        melee.hornRam?.cancel();
        melee.closeStrike?.cancel();
        anchor.position.copy(melee.homePos);
      }
      melee = null;
      resetMeleePoseState();
    }
  }

  function resetFaint() {
    if (action?.type === "ko" || action?.koSequence) {
      action.onMotionBlur?.(0, 0, 0, 0);
      action.koSequence?.cancel();
      action = null;
    }
    fainted = false;
    koVisScale = 1;
    captureMode = "idle";
    captureProgress = 0;
    capturedState = 0;
    resetMeleePoseState();
    motionRoot.visible = true;
  }

  function isMeleeActive(): boolean {
    return melee !== null;
  }

  function poseMelee(strike: Strike, age: number) {
    const { kind, distance } = strike;
    const isOwl = rig === "owl";
    const sumR = contactRadius + (strike.targetRadius ?? 0.46);
    const sideSign = strike.flankDir;

    let fwd = 0;
    let lat = 0;
    let gaitMul = 1.0;
    let allowStrideStep = false;
    let strideIntensity = 0.65;
    let legCycle = 0;
    let landBounce = 0;
    let isGallop = false;
    let isBackpedal = false;

    // Rig & limb expression channels
    let coil = 0;
    let sprint = 0;
    let ramCrunch = 0;
    let recoilPose = 0;
    let brakePose = 0;
    let cockL = 0;
    let slashL = 0;
    let cockR = 0;
    let slashR = 0;
    let dashCock = 0;
    let dashSwipe = 0;
    let owlWingLift = 0;
    let owlFlapAmp = 0;
    let peckJabR = 0;
    let peckJabL = 0;
    let tailWhipYaw = 0;
    let tailWhipPitch = 0;
    let spinFlare = 0;
    let slamTuck = 0;
    let slamSplay = 0;
    let scrapePawR = 0;
    let pounceReach = 0;
    let tailTwitch = 0;
    let upperCockR = 0;
    let upperDriveR = 0;

    // Body pose targets
    let px = 0;
    let py = 0;
    let pz = 0;
    let bPitch = 0;
    let bYaw = 0;
    let bRoll = 0;
    let sx = 1;
    let sy = 1;
    let sz = 1;
    let hPitch = 0;
    let hYaw = 0;
    let hRoll = 0;
    let facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.14);

    // 1) Compute horizontal trajectory (fwd, lat) + facing + pose envelopes
    let moduleLift = 0;
    let moduleOwlLift = 0;
    let moduleLiftUsesGait = false;
    let blurStrength = 0;
    let blurDirX = 0;
    let blurDirY = 0;
    let blurRadial = 0;

    if (kind === "tackle") {
      const load = smoothstep(age, 0, 0.155);
      const u = clamp((age - 0.155) / 0.315, 0, 1);
      const plant = pulse(age, 0.535, 0.676, 0.97);
      const release = smoothstep(age, 0.68, 1.08);
      fwd = tackleAdvance(age, distance, sumR, strike.tackle?.room);
      coil = load * (1 - smoothstep(age, 0.155, 0.25));
      sprint = smoothstep(age, 0.155, 0.25) * (1 - smoothstep(age, 0.46, 0.715));
      ramCrunch = pulse(age, 0.432, 0.492, 0.65);
      brakePose = plant;
      legCycle =
        smoothstep(age, 0.15, 0.2) * (1 - smoothstep(age, 0.41, 0.485)) +
        0.48 * pulse(age, 0.5, 0.575, 0.69);
      isGallop = age < TACKLE_HIT;
      allowStrideStep = age < 0.445;
      strideIntensity = 0.38 + 0.24 * u;
      bPitch = 0.23 * load + 0.24 * sprint + 0.15 * ramCrunch + 0.09 * plant - 0.23 * release;
      bYaw = -0.26 * coil + 0.29 * sprint + 0.16 * ramCrunch;
      bRoll = 0.08 * plant - 0.1 * sprint;
      hPitch = 0.17 * coil - 0.13 * sprint + 0.13 * ramCrunch - 0.12 * plant;
      hYaw = -0.8 * bYaw;
      sy = 1 - 0.13 * coil - 0.085 * sprint - 0.155 * pulse(age, 0.34, 0.47, 0.64) - 0.085 * plant;
      sx = 1 + 0.055 * coil + 0.05 * ramCrunch;
      sz = 1 + 0.04 * coil + 0.04 * sprint - 0.095 * ramCrunch;
      if (age > 0.775) {
        const gather = pulse(age, 0.775, 0.866, 0.967);
        const retreat = stepBack(age);
        const stride = smoothstep(age, 0.815, 0.914) * (1 - smoothstep(age, 1.39, 1.54));
        const brace = pulse(age, 1.43, 1.515, TACKLE_END);
        lat = 0.118 * sin(PI * retreat);
        isBackpedal = true;
        legCycle = 0.99 * stride;
        gaitMul = 0;
        bPitch += -0.22 * stride + 0.085 * brace;
        hPitch += 0.16 * stride - 0.05 * brace;
        bYaw += 0.125 * stride * cos(PI * 4 * retreat);
        hYaw = -bYaw * 0.85;
        bRoll += 0.065 * stride * sin(PI * 4 * retreat);
        sy -= 0.056 * gather + 0.063 * brace;
        brakePose += 0.36 * gather + 0.4 * brace;
        strike.gaitPhase = PI * 4 * retreat;
      }
    } else if (kind === "scratch") {
      // Drive to an outside plant. The first sweep winds the opposite shoulder;
      // the second cuts back through the line, then the rear foot takes the weight.
      const plant = pulse(age, 0.33, 0.425, 0.52);
      const first = smoothstep(age, 0.438, 0.52);
      const cross = smoothstep(age, 0.568, 0.661);
      const release = smoothstep(age, 0.703, 0.885);
      const gather = pulse(age, 0.642, 0.742, 0.842);
      const retreat = scratchExit(age);
      const stride = smoothstep(age, 0.74, 0.8) * (1 - smoothstep(age, 1.015, 1.095));
      const settle = pulse(age, 1.016, 1.078, SCRATCH_END);
      const wind = smoothstep(age, 0.245, 0.43);
      const twist = (-0.5 * wind + 1.07 * first - 1.26 * cross) * (1 - release);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.12);
      fwd = scratchAdvance(age, distance, sumR + (isQuad ? 0.085 * targetHeight : 0));
      lat = (0.18 * wind - 0.17 * first - 0.19 * cross) * (1 - retreat)
        - 0.12 * stride * sin(PI * retreat);
      coil = pulse(age, 0, 0.125, 0.225);
      sprint = smoothstep(age, 0.12, 0.205) * (1 - smoothstep(age, 0.29, 0.41));
      brakePose = 0.5 * plant + 0.74 * gather + 0.4 * settle;
      isGallop = age < 0.42;
      allowStrideStep = age > 0.15 && age < 0.345;
      strideIntensity = 0.44;
      legCycle = sprint + stride;
      if (age >= 0.74) {
        isBackpedal = true;
        strike.gaitPhase = -3 * PI * retreat;
        gaitMul = 0;
      }
      cockL = wind * (1 - smoothstep(age, 0.476, 0.536));
      slashL = pulse(age, 0.479, 0.535, 0.606);
      cockR = smoothstep(age, 0.484, 0.56) * (1 - smoothstep(age, 0.61, 0.673));
      slashR = pulse(age, 0.618, 0.679, 0.814);
      const raised = cockL + cockR;
      const rake = 0.68 * slashL + slashR;
      bPitch = 0.2 * coil + 0.24 * sprint - (isQuad ? 0.36 : 0.18) * raised
        + 0.15 * rake + 0.095 * gather - 0.16 * stride + 0.08 * settle;
      bYaw = twist + 0.11 * stride * sin(PI * 3 * retreat);
      bRoll = 0.38 * twist - 0.07 * sprint - 0.08 * gather;
      hYaw = -0.74 * bYaw;
      hRoll = -0.54 * bRoll;
      hPitch = -0.58 * bPitch + 0.08 * rake;
      sy = 1 - 0.16 * coil - 0.08 * sprint - 0.09 * plant - 0.09 * rake - 0.1 * gather - 0.075 * settle;
      sx = 1 + 0.045 * (coil + rake + gather);
      sz = 1 + 0.06 * sprint + 0.035 * rake;
      owlFlapAmp = 0.7 * (sprint + stride) + 0.4 * raised;
    } else if (kind === "quick_dash") {
      quickDashCoords(age, distance, sumR, sideSign, dashCoordTmp);
      fwd = dashCoordTmp.fwd;
      lat = dashCoordTmp.lat;
      const p = quickDashPose(age, sideSign);
      const vel = quickDashVelocity(age, distance, sumR, sideSign, dashVelTmp);
      const vx = strike.forward.x * vel.vfwd + strike.right.x * vel.vlat;
      const vz = strike.forward.z * vel.vfwd + strike.right.z * vel.vlat;
      const tanYaw = Math.hypot(vx, vz) > 1e-4 ? Math.atan2(vx, vz) : strike.targetYaw;
      const baseYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.12);
      facingYaw = baseYaw + shortestAngleDelta(baseYaw, tanYaw) * p.tangentBlend;
      px = p.px;
      py = p.py;
      pz = p.pz;
      bPitch = p.bPitch;
      bYaw = p.bYaw;
      bRoll = p.bRoll;
      sx = p.sx;
      sy = p.sy;
      sz = p.sz;
      hPitch = p.hPitch;
      hYaw = p.hYaw;
      hRoll = p.hRoll;
      coil = p.coil;
      sprint = p.sprint;
      brakePose = p.brakePose;
      dashCock = p.dashCock;
      dashSwipe = p.dashSwipe;
      landBounce = p.landBounce;
      owlWingLift = p.owlWingLift;
      owlFlapAmp = p.owlFlapAmp;
      legCycle = p.legCycle;
      gaitMul = p.gaitMul;
      isGallop = p.isGallop;
      isBackpedal = p.isBackpedal;
      allowStrideStep = p.allowStrideStep;
      strideIntensity = p.strideIntensity;
      moduleLift = p.lift;
      moduleOwlLift = p.owlLift;
      moduleLiftUsesGait = p.sprint > 0.1;
      blurStrength = quickDashBlur(age);
      blurDirX = vel.speed > 1e-4 ? clamp(vel.vfwd / vel.speed, -1, 1) : 1;
      blurDirY = 0;
      blurRadial = blurStrength * 0.28;
    } else if (kind === "peck") {
      fwd = peckAdvance(age, distance, sumR);
      const p = peckPose(age);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.1);
      px = p.px;
      py = p.py;
      pz = p.pz;
      bPitch = p.bPitch;
      bYaw = p.bYaw;
      bRoll = p.bRoll;
      sx = p.sx;
      sy = p.sy;
      sz = p.sz;
      hPitch = p.hPitch;
      hYaw = p.hYaw;
      hRoll = p.hRoll;
      coil = p.coil;
      sprint = p.sprint;
      brakePose = p.brakePose;
      peckJabR = p.peckJabR;
      peckJabL = p.peckJabL;
      landBounce = p.landBounce;
      owlWingLift = p.owlWingLift;
      owlFlapAmp = p.owlFlapAmp;
      legCycle = p.legCycle;
      gaitMul = p.gaitMul;
      isGallop = p.isGallop;
      isBackpedal = p.isBackpedal;
      allowStrideStep = p.allowStrideStep;
      strideIntensity = p.strideIntensity;
      if (p.isBackpedal) {
        strike.gaitPhase = -3 * PI * peckExit(age);
      }
      moduleLift = p.lift;
      moduleOwlLift = p.owlLift;
      moduleLiftUsesGait = p.sprint > 0.1;
      blurStrength = peckBlur(age);
      blurDirX = p.isBackpedal ? -0.78 : 1;
      blurDirY = 0.08;
      blurRadial = blurStrength * 0.22;
    } else if (kind === "bite") {
      // A low check step, a short snap and one pull. Keep the muzzle on the
      // opponent until the forefeet are braced to push back out of range.
      const reach = Math.max(0, distance - clamp(sumR * 0.93 + (isQuad ? 0.119 * targetHeight : 0), 0.53, 1.31));
      const pull = bitePull(reach);
      if (strike.closeStrike) strike.closeStrike.pull = pull;
      const check = pulse(age, 0.28, 0.397, 0.48);
      const grip = smoothstep(age, 0.409, BITE_HIT) * (1 - smoothstep(age, 0.696, 0.785));
      const wrench = pulse(age, 0.522, 0.673, 0.811);
      const brace = pulse(age, 0.595, 0.72, 0.814);
      const exit = biteExit(age);
      const stride = smoothstep(age, 0.735, 0.81) * (1 - smoothstep(age, 0.96, 1.046));
      const settle = pulse(age, 0.985, 1.041, BITE_END);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.13);
      fwd = biteAdvance(age, reach, pull);
      lat = -0.108 * check + 0.13 * stride * sin(PI * exit);
      coil = pulse(age, 0, 0.134, 0.242);
      sprint = pulse(age, 0.132, 0.277, 0.405);
      brakePose = 0.46 * check + 0.56 * brace + 0.38 * settle;
      isGallop = age < 0.39;
      allowStrideStep = age > 0.14 && age < 0.35;
      strideIntensity = 0.42;
      legCycle = sprint + stride;
      if (age >= 0.729) {
        isBackpedal = true;
        strike.gaitPhase = -2 * PI * exit;
        gaitMul = 0;
      }
      bPitch = 0.22 * coil + 0.25 * sprint + 0.245 * grip - 0.135 * wrench - 0.18 * stride + 0.09 * settle;
      bYaw = -0.26 * check + 0.26 * wrench + 0.11 * stride * sin(2 * PI * exit);
      bRoll = -0.12 * check + 0.17 * wrench;
      hPitch = -0.38 * check - 0.12 * sprint + 0.29 * grip + 0.05 * wrench + 0.09 * stride;
      hYaw = -0.82 * bYaw + 0.075 * wrench;
      hRoll = -0.2 * check + 0.24 * wrench;
      sy = 1 - 0.17 * coil - 0.08 * sprint - 0.13 * check - 0.114 * grip - 0.048 * brace - 0.06 * settle;
      sx = 1 + 0.055 * (coil + check + brace);
      sz = 1 + 0.07 * sprint + 0.08 * grip - 0.07 * brace;
    } else if (kind === "tail_whip") {
      fwd = tailWhipAdvance(age, distance, sumR);
      const p = tailWhipPose(age, sideSign);
      lat = p.latOffset;
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.115) + p.spinYaw;
      px = p.px;
      py = p.py;
      pz = p.pz;
      bPitch = p.bPitch;
      bYaw = p.bYaw;
      bRoll = p.bRoll;
      sx = p.sx;
      sy = p.sy;
      sz = p.sz;
      hPitch = p.hPitch;
      hYaw = p.hYaw;
      hRoll = p.hRoll;
      coil = p.coil;
      sprint = p.sprint;
      brakePose = p.brakePose;
      tailWhipYaw = p.tailWhipYaw;
      tailWhipPitch = p.tailWhipPitch;
      spinFlare = p.spinFlare;
      landBounce = p.landBounce;
      owlWingLift = p.owlWingLift;
      owlFlapAmp = p.owlFlapAmp;
      legCycle = p.legCycle;
      gaitMul = p.gaitMul;
      isGallop = p.isGallop;
      isBackpedal = p.isBackpedal;
      allowStrideStep = p.allowStrideStep;
      strideIntensity = p.strideIntensity;
      if (p.isBackpedal) {
        strike.gaitPhase = -3 * PI * tailWhipExit(age);
      }
      moduleLift = p.lift;
      moduleOwlLift = p.owlLift;
      moduleLiftUsesGait = p.sprint > 0.1;
      blurStrength = tailWhipBlur(age);
      blurDirX = p.spinFlare > 0.05 ? sideSign * 0.86 : 0.92;
      blurDirY = 0;
      blurRadial = p.spinFlare > 0.05 ? 0.56 : 0.16;
    } else if (kind === "body_slam") {
      const room = strike.bodySlam?.room ?? 1;
      fwd = bodySlamAdvance(age, distance, sumR, room);
      const p = bodySlamPose(age, room);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.14);
      bPitch = p.pitch;
      bYaw = p.yaw;
      bRoll = p.roll;
      hPitch = p.headPitch;
      hYaw = p.headYaw;
      hRoll = p.headRoll;
      sx = p.sx;
      sy = p.sy;
      sz = p.sz;
      coil = p.coil;
      sprint = p.sprint;
      slamTuck = p.slamTuck;
      slamSplay = p.slamSplay;
      landBounce = p.landBounce;
      recoilPose = p.recoilPose;
      brakePose = p.brakePose;
      legCycle = p.legCycle;
      isGallop = p.isGallop;
      isBackpedal = p.isBackpedal;
      owlWingLift = p.owlWingLift;
      owlFlapAmp = p.owlFlapAmp;
      allowStrideStep = p.isGallop;
      strideIntensity = 0.72;
      if (p.isBackpedal) {
        strike.gaitPhase = -4 * PI * p.retreat;
        gaitMul = 0;
      }
      const b = bodySlamBlur(age);
      blurStrength = b.strength;
      blurDirX = b.dirX;
      blurDirY = b.dirY;
      blurRadial = b.radial;
    } else if (kind === "horn_ram") {
      const room = strike.hornRam?.room ?? 1;
      fwd = hornRamAdvance(age, distance, sumR, room);
      const p = hornRamPose(age, room);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.12);
      bPitch = p.pitch;
      bYaw = p.yaw;
      bRoll = p.roll;
      hPitch = p.headPitch;
      hYaw = p.headYaw;
      hRoll = p.headRoll;
      sx = p.sx;
      sy = p.sy;
      sz = p.sz;
      pz = p.pz;
      coil = p.coil;
      sprint = p.sprint;
      scrapePawR = p.scrapePawR;
      ramCrunch = p.ramCrunch;
      brakePose = p.brakePose;
      landBounce = p.landBounce;
      legCycle = p.legCycle;
      isGallop = p.isGallop;
      isBackpedal = p.isBackpedal;
      owlFlapAmp = p.owlFlapAmp;
      allowStrideStep = p.isGallop;
      strideIntensity = 0.78;
      if (p.isBackpedal) {
        strike.gaitPhase = -3 * PI * p.retreat;
        gaitMul = 0;
      }
      const b = hornRamBlur(age);
      blurStrength = b.strength;
      blurDirX = b.dirX;
      blurDirY = b.dirY;
      blurRadial = b.radial;
    } else if (kind === "pounce") {
      fwd = pounceAdvance(age, distance, sumR);
      const p = pouncePose(age, actorMass);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.14);
      bPitch = p.pitch;
      bYaw = p.yaw;
      bRoll = p.roll;
      hPitch = p.headPitch;
      hYaw = p.headYaw;
      hRoll = p.headRoll;
      sx = p.sx;
      sy = p.sy;
      sz = p.sz;
      coil = p.coil;
      pounceReach = p.pounceReach;
      tailTwitch = p.tailTwitch;
      ramCrunch = p.ramCrunch;
      slamTuck = p.slamTuck;
      recoilPose = p.recoilPose;
      brakePose = p.brakePose;
      landBounce = p.landBounce;
      legCycle = p.legCycle;
      isBackpedal = p.isBackpedal;
      owlWingLift = p.owlWingLift;
      owlFlapAmp = p.owlFlapAmp;
      if (p.isBackpedal) {
        strike.gaitPhase = -2 * PI * p.retreat;
        gaitMul = 0;
      }
      const b = pounceBlur(age);
      blurStrength = b.strength;
      blurDirX = b.dirX;
      blurDirY = b.dirY;
      blurRadial = b.radial;
    } else if (kind === "uppercut") {
      fwd = uppercutAdvance(age, distance, sumR);
      const p = uppercutPose(age);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.11);
      bPitch = p.pitch;
      bYaw = p.yaw;
      bRoll = p.roll;
      hPitch = p.headPitch;
      hYaw = p.headYaw;
      hRoll = p.headRoll;
      sx = p.sx;
      sy = p.sy;
      sz = p.sz;
      coil = p.coil;
      sprint = p.sprint;
      upperCockR = p.upperCockR;
      upperDriveR = p.upperDriveR;
      brakePose = p.brakePose;
      landBounce = p.landBounce;
      legCycle = p.legCycle;
      isGallop = p.isGallop;
      isBackpedal = p.isBackpedal;
      owlFlapAmp = p.owlFlapAmp;
      allowStrideStep = p.isGallop;
      strideIntensity = 0.68;
      if (p.isBackpedal) {
        strike.gaitPhase = -3 * PI * p.retreat;
        gaitMul = 0;
      }
      const b = uppercutBlur(age);
      blurStrength = b.strength;
      blurDirX = b.dirX;
      blurDirY = b.dirY;
      blurRadial = b.radial;
    }

    // 2) Apply horizontal world position & advance distance-synced gaitPhase (zero moonwalking!)
    anchor.rotation.y = facingYaw;
    anchor.position
      .copy(strike.homePos)
      .addScaledVector(strike.forward, fwd)
      .addScaledVector(strike.right, lat);

    const dx = anchor.position.x - strike.prevX;
    const dz = anchor.position.z - strike.prevZ;
    const ds = Math.hypot(dx, dz);
    strike.prevX = anchor.position.x;
    strike.prevZ = anchor.position.z;
    if (ds > 1e-4) {
      strike.gaitPhase += (ds / Math.max(0.45, strike.strideLen)) * PI * 2 * gaitMul;
    }

    // 3) Compute grounded vertical lift using the freshly advanced gaitPhase
    let lift = 0;
    const gaitAbs = Math.abs(sin(strike.gaitPhase));
    if (kind === "tackle") {
      lift = (age < 0.8 ? 0.029 : 0.048) * gaitAbs * legCycle;
    } else if (kind === "scratch") {
      lift = isOwl ? 0.15 * pulse(age, 0.13, 0.46, 1.095) : 0.04 * gaitAbs * legCycle;
    } else if (kind === "bite") {
      lift = isOwl ? 0.13 * pulse(age, 0.14, 0.48, 1.045) : 0.046 * gaitAbs * legCycle;
    } else if (kind === "quick_dash" || kind === "peck" || kind === "tail_whip") {
      lift = isOwl ? moduleOwlLift : moduleLift * (moduleLiftUsesGait ? gaitAbs : 1);
    } else if (kind === "body_slam") {
      lift = bodySlamLift(age, isOwl, strike.gaitPhase);
    } else if (kind === "horn_ram") {
      lift = hornRamLift(age, isOwl, strike.gaitPhase);
    } else if (kind === "pounce") {
      lift = pounceLift(age, actorMass, isOwl, strike.gaitPhase);
    } else if (kind === "uppercut") {
      lift = uppercutLift(age, isOwl, strike.gaitPhase);
    }

    anchor.position.y = terrainHeight(anchor.position.x, anchor.position.z) + lift;

    // 4) Fire explicit launch/skid onStep cues, foley cues (deduped via bitmasks) & motion blur
    const fireCue = (
      bit: number,
      cueTime: number,
      intensity: number,
      stepKind: MeleeStepKind,
    ) => {
      if ((strike.cueFlags & bit) === 0 && age >= cueTime) {
        strike.cueFlags |= bit;
        strike.onStep?.(anchor.position.clone(), intensity, stepKind);
      }
    };
    const fireFoley = (
      bit: number,
      cueTime: number,
      phase: MeleeAudioPhase,
      intensity = 1,
    ) => {
      if ((strike.foleyFlags & bit) === 0 && age >= cueTime) {
        strike.foleyFlags |= bit;
        strike.onFoley?.(phase, intensity);
      }
    };

    if (kind === "tackle") {
      fireCue(1, 0.15, 0.86, "launch");
      fireCue(2, 0.635, 0.62, "skid");
      fireCue(4, 1.032, 0.36, "stride");
      fireCue(8, 1.19, 0.28, "stride");
      fireCue(16, 1.51, 0.39, "skid");
      fireFoley(1, 0.02, "anticipation", 0.85);
      fireFoley(2, 0.16, "whoosh", 0.92);
      fireFoley(4, 0.635, "skid", 0.72);
      fireFoley(8, 1.51, "step", 0.52);
    } else if (kind === "scratch") {
      fireCue(1, 0.135, 0.52, "launch");
      fireCue(2, 0.412, 0.46, "skid");
      fireCue(4, 0.743, 0.37, "stride");
      fireCue(8, 1.07, 0.34, "skid");
      fireFoley(1, 0.02, "anticipation", 0.8);
      fireFoley(2, 0.14, "whoosh", 0.85);
      fireFoley(4, 0.412, "skid", 0.68);
      fireFoley(8, 1.07, "step", 0.5);
    } else if (kind === "quick_dash") {
      for (let i = 0; i < QUICK_DASH_STEP_CUES.length; i++) {
        const c = QUICK_DASH_STEP_CUES[i];
        fireCue(1 << i, c.time, c.intensity, c.kind);
      }
      fireFoley(1, 0.02, "anticipation", 0.85);
      fireFoley(2, QUICK_DASH_FOLEY.launch, "whoosh", 1.0);
      fireFoley(4, QUICK_DASH_FOLEY.driftSkid1, "skid", 0.92);
      fireFoley(8, QUICK_DASH_FOLEY.returnPush, "whoosh", 0.72);
      fireFoley(16, QUICK_DASH_FOLEY.plant, "step", 0.65);
    } else if (kind === "peck") {
      for (let i = 0; i < PECK_STEP_CUES.length; i++) {
        const c = PECK_STEP_CUES[i];
        fireCue(1 << i, c.time, c.intensity, c.kind);
      }
      fireFoley(1, 0.02, "anticipation", 0.8);
      fireFoley(2, PECK_FOLEY.launch, "whoosh", 0.88);
      fireFoley(4, PECK_FOLEY.checkSkid, "skid", 0.78);
      fireFoley(8, PECK_FOLEY.windupHold, "anticipation", 0.75);
      fireFoley(16, PECK_FOLEY.finisherStep, "whoosh", 0.95);
      fireFoley(32, PECK_FOLEY.plant, "step", 0.55);
    } else if (kind === "bite") {
      fireCue(1, 0.145, 0.46, "launch");
      fireCue(2, 0.381, 0.35, "skid");
      fireCue(4, 0.695, 0.44, "skid");
      fireFoley(1, 0.02, "anticipation", 0.8);
      fireFoley(2, 0.15, "whoosh", 0.85);
      fireFoley(4, 0.381, "skid", 0.6);
      fireFoley(8, 0.695, "skid", 0.65);
    } else if (kind === "tail_whip") {
      for (let i = 0; i < TAIL_WHIP_STEP_CUES.length; i++) {
        const c = TAIL_WHIP_STEP_CUES[i];
        fireCue(1 << i, c.time, c.intensity, c.kind);
      }
      fireFoley(1, 0.02, "anticipation", 0.82);
      fireFoley(2, TAIL_WHIP_FOLEY.pivotSkid, "skid", 0.82);
      fireFoley(4, TAIL_WHIP_FOLEY.spinStart, "whoosh", 1.0);
      fireFoley(8, TAIL_WHIP_FOLEY.brakeSkid, "skid", 0.88);
      fireFoley(16, TAIL_WHIP_FOLEY.plant, "step", 0.55);
    } else if (kind === "body_slam") {
      fireCue(1, BODY_SLAM_CUES.crouchLaunch, 0.88, "launch");
      fireCue(2, BODY_SLAM_CUES.vaultLaunch, 0.96, "launch");
      fireCue(4, BODY_SLAM_CUES.impactCrash, 1.0, "skid");
      fireCue(8, BODY_SLAM_CUES.reboundPlant, 0.72, "skid");
      fireCue(16, BODY_SLAM_CUES.step1, 0.48, "stride");
      fireCue(32, BODY_SLAM_CUES.step2, 0.44, "stride");
      fireCue(64, BODY_SLAM_CUES.step3, 0.4, "stride");
      fireCue(128, BODY_SLAM_CUES.finalPlant, 0.54, "skid");
      fireFoley(1, 0.02, "anticipation", 0.9);
      fireFoley(2, BODY_SLAM_CUES.vaultLaunch, "whoosh", 0.95);
      fireFoley(4, BODY_SLAM_CUES.reboundPlant, "land", 0.82);
      fireFoley(8, BODY_SLAM_CUES.step1, "step", 0.65);
      fireFoley(16, BODY_SLAM_CUES.step3, "step", 0.58);
      fireFoley(32, BODY_SLAM_CUES.finalPlant, "skid", 0.64);
    } else if (kind === "horn_ram") {
      fireCue(1, HORN_RAM_CUES.scrape1, 0.76, "skid");
      fireCue(2, HORN_RAM_CUES.scrape2, 0.84, "skid");
      fireCue(4, HORN_RAM_CUES.chargeLaunch, 0.92, "launch");
      fireCue(8, HORN_RAM_CUES.brakeSkid, 0.88, "skid");
      fireCue(16, HORN_RAM_CUES.step1, 0.48, "stride");
      fireCue(32, HORN_RAM_CUES.step2, 0.42, "stride");
      fireCue(64, HORN_RAM_CUES.finalPlant, 0.5, "skid");
      fireFoley(1, HORN_RAM_CUES.scrape1, "scrape", 0.85);
      fireFoley(2, HORN_RAM_CUES.scrape2, "scrape", 0.95);
      fireFoley(4, HORN_RAM_CUES.chargeLaunch, "whoosh", 1.0);
      fireFoley(8, HORN_RAM_CUES.brakeSkid, "skid", 0.88);
      fireFoley(16, HORN_RAM_CUES.finalPlant, "step", 0.6);
    } else if (kind === "pounce") {
      fireCue(1, POUNCE_CUES.leapLaunch, 0.92, "launch");
      fireCue(2, POUNCE_CUES.springKick, 0.88, "launch");
      fireCue(4, POUNCE_CUES.landingSkid, 0.84, "skid");
      fireCue(8, POUNCE_CUES.step1, 0.44, "stride");
      fireCue(16, POUNCE_CUES.finalPlant, 0.48, "skid");
      fireFoley(1, 0.02, "anticipation", 0.82);
      fireFoley(2, POUNCE_CUES.leapLaunch, "whoosh", 0.96);
      fireFoley(4, POUNCE_CUES.springKick, "whoosh", 0.72);
      fireFoley(8, POUNCE_CUES.landingSkid, "land", 0.86);
      fireFoley(16, POUNCE_CUES.finalPlant, "step", 0.52);
    } else if (kind === "uppercut") {
      fireCue(1, UPPERCUT_CUES.closeLaunch, 0.84, "launch");
      fireCue(2, UPPERCUT_CUES.dipPlant, 0.86, "skid");
      fireCue(4, UPPERCUT_CUES.touchdown, 0.82, "skid");
      fireCue(8, UPPERCUT_CUES.step1, 0.44, "stride");
      fireCue(16, UPPERCUT_CUES.step2, 0.4, "stride");
      fireCue(32, UPPERCUT_CUES.finalPlant, 0.46, "skid");
      fireFoley(1, 0.02, "anticipation", 0.8);
      fireFoley(2, UPPERCUT_CUES.dipPlant, "skid", 0.84);
      fireFoley(4, 0.475, "whoosh", 1.0);
      fireFoley(8, UPPERCUT_CUES.touchdown, "land", 0.82);
      fireFoley(16, UPPERCUT_CUES.finalPlant, "step", 0.54);
    }

    strike.onMotionBlur?.(blurStrength, blurDirX, blurDirY, blurRadial);

    const strideIdx = Math.floor(strike.gaitPhase / PI);
    if (strideIdx > strike.lastStrideIdx) {
      strike.lastStrideIdx = strideIdx;
      if (allowStrideStep && lift <= (isOwl ? 0.06 : 0.095)) {
        strike.onStep?.(anchor.position.clone(), strideIntensity, "stride");
      }
    }

    // 5) Write smoothed root & bone transforms (rig-specific articulation!)
    poseX = px;
    poseY = py;
    poseZ = pz;
    posePitch = bPitch;
    poseYaw = bYaw;
    poseRoll = bRoll;
    poseSx = sx;
    poseSy = sy;
    poseSz = sz;
    poseHeadPitch = hPitch;
    poseHeadYaw = hYaw;
    poseHeadRoll = hRoll;

    motionRoot.position.set(poseX, poseY, poseZ);
    motionRoot.scale.set(poseSx, poseSy, poseSz);
    motionRoot.rotation.set(0, 0, 0);
    if (bodyRef) bodyRef.bone.position.copy(bodyRef.pos);
    turn("body", posePitch, poseYaw, poseRoll);
    turn("head", poseHeadPitch, poseHeadYaw, poseHeadRoll);

    const gPhase = strike.gaitPhase;
    const gSin = sin(gPhase);
    const dirSign = isBackpedal ? -0.78 : 1.0;
    const innerSide = sideSign > 0 ? -1 : 1; // sideSign=+1 is +X (left), so inner limb toward target is R (-1)

    if (hasBone("tail")) {
      const tailPitch =
        0.38 * coil -
        0.34 * sprint +
        0.24 * recoilPose -
        0.18 * ramCrunch +
        0.16 * gSin * legCycle +
        tailWhipPitch -
        0.25 * pounceReach;
      const tailWag =
        -0.85 * poseYaw -
        0.65 * poseRoll +
        0.26 * gSin * legCycle +
        tailWhipYaw +
        tailTwitch;
      turn("tail", tailPitch, tailWag, 0);
    }

    if (hasBone("cloak")) {
      const cloakLift = 0.32 * sprint + 0.18 * recoilPose + 0.1 * Math.abs(gSin) * legCycle;
      turn("cloak", cloakLift, -0.5 * poseRoll - 0.35 * poseYaw, 0);
    }

    if (hasBone("earL") && hasBone("earR")) {
      const earPitch = -0.52 * sprint - 0.32 * coil - 0.24 * ramCrunch + 0.26 * brakePose;
      turn("earL", earPitch, 0, -0.14 * sprint + 0.1 * brakePose);
      turn("earR", earPitch, 0, 0.14 * sprint - 0.1 * brakePose);
    }

    if (hasBone("branchL") && hasBone("branchR")) {
      const bSway = 0.22 * gSin * legCycle;
      turn(
        "branchL",
        -0.36 * posePitch + bSway,
        0,
        0.26 * coil - 0.34 * ramCrunch + 0.22 * brakePose + 0.3 * poseRoll,
      );
      turn(
        "branchR",
        -0.36 * posePitch - bSway,
        0,
        -0.26 * coil + 0.34 * ramCrunch - 0.22 * brakePose + 0.3 * poseRoll,
      );
    }

    // Quadruped / Stag legs (legFL, legFR, legBL, legBR)
    if (hasBone("legFL") && hasBone("legFR") && hasBone("legBL") && hasBone("legBR")) {
      const legAmp = (isGallop ? 0.88 : 0.68) * legCycle * dirSign;
      const gallopOffset = isGallop ? 0.55 : PI;
      const backOffset = isGallop ? PI - 0.55 : 0;

      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        const cAmt = side === "L" ? cockL : cockR;
        const sAmt = side === "L" ? slashL : slashR;
        const isInner = sign === innerSide;
        const dCock = isInner ? dashCock : 0;
        const dSwipe = isInner ? dashSwipe : 0;
        const jabAmt = side === "R" ? peckJabR : peckJabL;
        const uCock = side === "R" ? upperCockR : 0;
        const uDrive = side === "R" ? upperDriveR : 0;
        const scrape = side === "R" ? scrapePawR : 0;

        const baseFront =
          (side === "L" ? cos(gPhase) : cos(gPhase + gallopOffset)) * legAmp +
          0.42 * coil -
          0.38 * brakePose -
          0.26 * recoilPose +
          0.28 * ramCrunch +
          0.55 * slamTuck -
          0.45 * slamSplay -
          1.25 * pounceReach -
          0.65 * jabAmt +
          0.72 * scrape;
        const strikeFrontPitch =
          -1.75 * cAmt +
          0.78 * sAmt -
          1.05 * dCock +
          0.48 * dSwipe +
          0.95 * uCock -
          1.95 * uDrive;
        const strikeFrontYaw =
          -sign * 0.34 * cAmt +
          sign * 0.64 * sAmt +
          sign * 0.54 * dSwipe +
          0.25 * uCock -
          0.48 * uDrive;
        const strikeFrontRoll =
          sign * 0.56 * cAmt -
          sign * 0.44 * sAmt +
          sign * 0.46 * dCock -
          sign * 0.38 * dSwipe -
          0.35 * uCock -
          0.28 * uDrive +
          sign * 0.68 * slamSplay -
          0.18 * Math.abs(scrape);

        const strikeBlend = clamp(cAmt + sAmt + dCock + dSwipe + uCock + uDrive, 0, 1);
        const fPitch = lerp(baseFront, strikeFrontPitch, strikeBlend);
        turn("legF" + side, fPitch, strikeFrontYaw, strikeFrontRoll);

        const baseBack =
          (side === "L" ? cos(gPhase + PI) : cos(gPhase + backOffset)) * legAmp -
          0.48 * coil +
          0.32 * brakePose +
          0.32 * ramCrunch +
          0.34 * (cockL + cockR + slashL + slashR) * 0.5 -
          0.55 * slamTuck +
          0.45 * slamSplay +
          0.85 * pounceReach;
        turn("legB" + side, baseBack, 0, sign * (0.14 * brakePose + 0.62 * slamSplay));
      }
    }

    // Biped / Ent / Owl legs (legL, legR)
    if (!articulated && hasBone("legL") && hasBone("legR")) {
      const legAmp = (isOwl ? 0.42 : isGallop ? 0.86 : 0.68) * legCycle * dirSign;
      const slashStance = clamp(cockL + slashL + cockR + slashR + upperCockR + upperDriveR, 0, 1);
      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        if (isOwl) {
          const talonRake =
            (side === "L" ? slashL : slashR) * -0.68 +
            (sign === innerSide ? dashSwipe * -0.58 : 0) +
            ramCrunch * -0.52 -
            0.95 * pounceReach -
            0.45 * slamSplay +
            (side === "R" ? 0.55 * scrapePawR - 0.85 * upperDriveR : 0);
          const talonTuck = 0.42 * sprint - 0.24 * recoilPose + 0.48 * slamTuck;
          turn("leg" + side, talonTuck + talonRake + sign * gSin * legAmp * 0.4, 0, sign * 0.45 * slamSplay);
        } else {
          const baseLeg =
            sign * gSin * legAmp -
            0.3 * coil +
            sign * 0.24 * slashStance +
            sign * 0.22 * brakePose +
            (kind === "tackle" ? sign * 0.52 * pulse(age, 0.39, 0.482, 0.65) : 0) +
            0.18 * recoilPose -
            0.62 * slamTuck +
            0.38 * slamSplay +
            0.65 * pounceReach;
          turn("leg" + side, baseLeg, 0, sign * (0.12 * (brakePose + slashStance) + 0.55 * slamSplay));
        }
      }
    }

    // Biped / Ent / Dual-rig arms (armL, armR)
    if (!articulated && hasBone("armL") && hasBone("armR")) {
      const armPump = (isGallop ? 0.84 : 0.64) * legCycle * dirSign;
      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        const cAmt = side === "L" ? cockL : cockR;
        const sAmt = side === "L" ? slashL : slashR;
        const isInner = sign === innerSide;
        const dCock = isInner ? dashCock : 0;
        const dSwipe = isInner ? dashSwipe : 0;
        const jabAmt = side === "R" ? peckJabR : peckJabL;
        const uCock = side === "R" ? upperCockR : 0;
        const uDrive = side === "R" ? upperDriveR : 0;
        const uCounter = side === "L" ? upperDriveR : 0;
        const scrape = side === "R" ? scrapePawR : 0;

        // Counter-arm sweep during tackle ram & quick dash sprint
        const aeroTuck =
          kind === "tackle" || kind === "horn_ram"
            ? 0.62 * (sprint + ramCrunch)
            : kind === "quick_dash"
              ? 0.56 * sprint
              : 0;
        const basePitch =
          -sign * gSin * armPump +
          0.36 * coil +
          aeroTuck -
          0.32 * brakePose -
          0.25 * spinFlare -
          0.45 * slamTuck -
          0.35 * slamSplay -
          1.35 * pounceReach +
          0.65 * scrape +
          0.48 * uCounter;
        const strikePitch =
          -1.36 * cAmt +
          0.64 * sAmt -
          1.08 * dCock +
          0.52 * dSwipe -
          1.15 * jabAmt +
          0.95 * uCock -
          1.95 * uDrive;
        const strikeYaw =
          -sign * 0.32 * cAmt +
          sign * 0.6 * sAmt +
          sign * 0.58 * dSwipe +
          0.25 * uCock -
          0.48 * uDrive;
        const strikeRoll =
          sign * 0.58 * cAmt -
          sign * 0.48 * sAmt +
          sign * 0.5 * dCock -
          sign * 0.44 * dSwipe -
          sign * 0.15 * jabAmt -
          0.35 * uCock -
          0.28 * uDrive +
          sign * (0.95 * spinFlare + 0.72 * slamSplay + 0.35 * uCounter);

        const strikeBlend = clamp(cAmt + sAmt + dCock + dSwipe + jabAmt + uCock + uDrive, 0, 1);
        const relaxRoll = -sign * 0.18 * (1 - clamp(strikeBlend + spinFlare + slamSplay, 0, 1));
        turn(
          "arm" + side,
          kind === "tackle"
            ? lerp(basePitch, -0.92 + sign * 0.27, pulse(age, 0.31, 0.46, 0.735))
            : lerp(basePitch, strikePitch, strikeBlend),
          strikeYaw,
          relaxRoll + strikeRoll,
        );
      }
    }

    // Owl wings & dual-rig wings (wingL, wingR — e.g. Puffowl, Galeblade, Glaivewing)
    if (hasBone("wingL") && hasBone("wingR")) {
      const hasArmsToo = hasBone("armL") && hasBone("armR");
      const flapBeat = sin(gPhase * 1.15) * owlFlapAmp;
      const peckFlare = clamp(peckJabR + peckJabL, 0, 1);
      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        const cAmt = side === "L" ? cockL : cockR;
        const sAmt = side === "L" ? slashL : slashR;
        const isInner = sign === innerSide;
        const dCock = isInner ? dashCock : 0;
        const dSwipe = isInner ? dashSwipe : 0;
        const uCock = side === "R" ? upperCockR : 0;
        const uDrive = side === "R" ? upperDriveR : 0;
        const strikeBlend = clamp(cAmt + sAmt + dCock + dSwipe + uCock + uDrive, 0, 1);

        if (isOwl || !hasArmsToo) {
          // Primary owl wing choreography: swoop beats, wing-slash, peck thrust flare, spin & uppercut
          const basePitch =
            0.24 * sprint +
            0.34 * ramCrunch -
            0.18 * recoilPose +
            0.48 * peckFlare -
            0.35 * slamTuck;
          const baseFlap =
            -0.18 * (1 - sprint - owlFlapAmp) +
            0.38 * sprint +
            owlWingLift +
            flapBeat +
            0.55 * peckFlare +
            0.85 * spinFlare +
            0.95 * slamSplay -
            0.42 * slamTuck +
            0.65 * pounceReach;
          const slashPitch =
            -1.16 * cAmt +
            0.58 * sAmt -
            0.95 * dCock +
            0.46 * dSwipe +
            0.95 * uCock -
            1.95 * uDrive;
          const slashYaw =
            -sign * 0.26 * cAmt +
            sign * 0.56 * sAmt +
            sign * 0.52 * dSwipe +
            0.25 * uCock -
            0.45 * uDrive;
          const slashRoll =
            sign *
            (0.86 * cAmt -
              0.58 * sAmt +
              0.72 * dCock -
              0.52 * dSwipe -
              0.42 * uCock +
              0.88 * uDrive);
          turn(
            "wing" + side,
            lerp(basePitch, slashPitch, strikeBlend),
            slashYaw,
            lerp(sign * baseFlap, slashRoll, strikeBlend),
          );
        } else {
          // Dual-rig winged biped (Galeblade / Glaivewing): wings flare wide on chamber, spin, slam & uppercut!
          const wingFlare =
            0.34 * coil +
            0.52 * (cockL + cockR) +
            0.38 * (slashL + slashR) +
            0.42 * dashSwipe +
            0.28 * brakePose +
            0.55 * peckFlare +
            0.82 * spinFlare +
            0.85 * slamSplay +
            0.65 * upperDriveR +
            0.5 * pounceReach +
            0.22 * sin(gPhase) * legCycle;
          const wingPitch =
            0.26 * sprint -
            0.24 * (cockL + cockR) +
            0.3 * ramCrunch +
            0.36 * peckFlare;
          turn("wing" + side, wingPitch, -sign * 0.25 * sAmt, sign * (wingFlare - 0.12));
        }
      }
    }

    gallop = isGallop ? 1 : 0;
    meleeResTmp.lift = lift;
    meleeResTmp.legCycle = legCycle;
    meleeResTmp.landBounce = landBounce;
    return meleeResTmp;
  }

  function playAction(type: ActorActionType, actionOpts: ActorActionOptions = {}) {
    const charged = chargedStrikes.get(anchor.position);
    if (charged) {
      chargedStrikes.delete(anchor.position);
      if (type === "cast" && actionOpts.castStyle === "lunge") {
        playMeleeStrike({
          ...charged,
          onImpact: actionOpts.onTrigger ?? charged.onImpact,
        });
        return;
      }
    }
    if (action?.rangedStrike && action.rangedStrike !== actionOpts.rangedStrike) {
      action.onMotionBlur?.(0, 0, 0, 0);
      action.rangedStrike.cancel();
    }
    if (action?.koSequence && action.koSequence !== actionOpts.koSequence) {
      action.onMotionBlur?.(0, 0, 0, 0);
      action.koSequence.cancel();
    }
    if (type === "ko") {
      fainted = false;
      koVisScale = 1;
    }
    const defaultDur: Record<ActorActionType, [number, number]> = {
      cast: [1.05, 0.38],
      throw: [TAMER_THROW_END, TAMER_THROW_RELEASE / TAMER_THROW_END],
      hit: [actionOpts.heavy ? 0.86 : 0.7, 0.25],
      cheer: [rig === "tamer" ? VICTORY_TAMER_END : VICTORY_END, 0.35],
      ko: [actionOpts.koSequence?.dur ?? KO_END, 0.5],
    };
    const [d, trig] = defaultDur[type];
    const rangedStrike = actionOpts.rangedStrike;
    const rangedProfile = rangedStrike ? rangedSpellProfile(rangedStrike.kind) : undefined;
    const rangedStartAge = rangedStrike ? rangedStrike.age : 0;
    action = {
      type,
      age: 0,
      dur: actionOpts.tackle
        ? TACKLE_END - TACKLE_HIT
        : actionOpts.bodySlam
          ? BODY_SLAM_END - BODY_SLAM_HIT
          : actionOpts.hornRam
            ? HORN_RAM_END - HORN_RAM_HIT
            : type === "cast" && rangedProfile
              ? rangedProfile.end
              : type === "hit" && rangedStrike
                ? Math.max(0.05, rangedStrike.end - rangedStartAge)
                : actionOpts.dur ?? d,
      triggerAt:
        type === "cast" && rangedProfile
          ? rangedProfile.releaseAt / rangedProfile.end
          : actionOpts.triggerAt ?? trig,
      castStyle: actionOpts.castStyle ?? "lob",
      hitStyle: actionOpts.hitStyle ?? "push",
      tackle: actionOpts.tackle,
      bodySlam: actionOpts.bodySlam,
      hornRam: actionOpts.hornRam,
      closeStrike: actionOpts.closeStrike,
      rangedStrike,
      rangedProfile,
      rangedStartAge,
      rangedFoleyFlags: 0,
      rangedStepFlags: 0,
      rangedSubBeatFlags: 0,
      onRangedFoley: actionOpts.onRangedFoley,
      onRangedStep: actionOpts.onRangedStep,
      onRangedSubBeat: actionOpts.onRangedSubBeat,
      onMotionBlur: actionOpts.onMotionBlur,
      koSequence: actionOpts.koSequence,
      koFoleyFlags: 0,
      koStepFlags: 0,
      onKoFoley: actionOpts.onKoFoley,
      onKoStep: actionOpts.onKoStep,
      victoryFoleyFlags: 0,
      victoryStepFlags: 0,
      onVictoryFoley: actionOpts.onVictoryFoley,
      onVictoryStep: actionOpts.onVictoryStep,
      onVictoryBloom: actionOpts.onVictoryBloom,
      heavy: Boolean(actionOpts.heavy),
      onTrigger: actionOpts.onTrigger,
    };
    if (type === "hit") {
      flashTimer = flashHold + flashRecovery;
      const element = anchor.parent?.userData.spellHitTint;
      flashTint.value.setHex(actionOpts.flashHex ?? 0xffe1a1);
      if (typeof element === "number") flashTint.value.lerp(new THREE.Color(element), 0.82);

      // Instant frame-0 impact crunch pose (zero lag; ready immediately for hitstop freeze-frame!)
      hitstopTremorAge = 0;
      if (action.closeStrike) {
        // Both actors sample one clock, including through hitstop and multi-beat combos.
        action.dur = action.closeStrike.end - action.closeStrike.start;
        flashStrength.value = 0.36;
        return;
      }
      if (action.rangedStrike && action.rangedProfile) {
        // Both actors share the ranged strike clock across sub-beats, hitstop, and recovery.
        action.rangedStartAge = action.rangedStrike.age;
        action.dur = Math.max(0.05, action.rangedStrike.end - action.rangedStartAge);
        flashStrength.value = 0.85;
        lastBlinkClosed = qaBlinkOverride ?? 0.88;
        blinkUniform.value = lastBlinkClosed;
        return;
      }
      const isWorldShove = Boolean(action.tackle || action.bodySlam || action.hornRam);
      const heavyBody = actorMass >= 1.4;
      const invMass = clamp(actorMass ** -1.2, 0.56, 1.5);
      const h = (action.heavy ? 1.32 : 0.94) * invMass;
      const style = action.hitStyle;
      const comp = heavyBody ? 0.26 : 0.2;
      const squashSy = action.bodySlam
        ? 0.72
        : action.hornRam
          ? 0.92
          : action.tackle
            ? 0.89
            : clamp(1 - comp * (action.heavy ? 1.15 : 1.0), 0.68, 0.82);
      const spread = 1 / Math.sqrt(squashSy);

      poseX = 0;
      poseY = 0;
      poseZ = isWorldShove ? 0 : -Math.max(0.08 * h, style === "crush" ? 0.12 * h : 0.14 * h);
      posePitch = action.bodySlam
        ? 0.26
        : action.hornRam
          ? -0.26
          : style === "crush"
            ? 0.22 * h
            : -0.18 * h;
      poseYaw = heavyBody ? 0.2 : style === "snap" ? 0.14 * h : 0.08 * h;
      poseRoll = 0.08 * h;
      poseSx = spread;
      poseSy = squashSy;
      poseSz = spread;
      poseHeadPitch = action.bodySlam
        ? 0.2
        : action.hornRam
          ? -0.32
          : style === "crush"
            ? 0.16 * h
            : -0.14 * h;
      poseHeadYaw = -0.12 * h;
      poseHeadRoll = -0.06 * h;

      motionRoot.position.set(poseX, poseY, poseZ);
      motionRoot.scale.set(poseSx, poseSy, poseSz);
      if (bodyRef) {
        bodyRef.bone.position.copy(bodyRef.pos);
        turn("body", posePitch, poseYaw, poseRoll);
      }
      turn("head", poseHeadPitch, poseHeadYaw, poseHeadRoll);

      flashStrength.value = isWorldShove ? 0.48 : 1;
      lastBlinkClosed = qaBlinkOverride ?? 0.88;
      blinkUniform.value = lastBlinkClosed;
    }
  }

  function setCaptured(captured: boolean) {
    if (captured) {
      if (captureMode !== "absorb") {
        captureMode = "absorb";
        captureProgress = 0;
      }
    } else if (captureMode === "absorb") {
      captureMode = "breakout";
      captureProgress = 0;
    }
  }

  function setHighlight(active: boolean) {
    highlightTarget = active ? 1 : 0;
  }

  function setBlinkForQa(value: number | null) {
    qaBlinkOverride = value === null ? null : clamp(value, 0, 1);
    if (qaBlinkOverride !== null) {
      lastBlinkClosed = qaBlinkOverride;
      blinkUniform.value = qaBlinkOverride;
    }
  }

  function getBlinkDebugState(): BlinkDebugState {
    return {
      blinkClosed: Number(lastBlinkClosed.toFixed(3)),
      hasEyelids: hasShaderBlink,
      shaderBlink: hasShaderBlink,
      hasCatchlights: hasShaderBlink,
      lidVisible: hasShaderBlink && lastBlinkClosed > 0.02,
      lidRotX: hasShaderBlink ? Number(lerp(-0.92, 0.44, lastBlinkClosed).toFixed(3)) : 0,
      lidSweep: hasShaderBlink ? Number(lastBlinkClosed.toFixed(3)) : 0,
      speciesKey,
    };
  }

  function getWorldCenter(out = new THREE.Vector3()): THREE.Vector3 {
    anchor.updateMatrixWorld(true);
    out.set(0, targetHeight * 0.52, 0);
    anchor.localToWorld(out);
    return out;
  }

  const castFwdTmp = new THREE.Vector3();
  const castUpTmp = new THREE.Vector3();

  function getCastOrigin(out = new THREE.Vector3()): THREE.Vector3 {
    // The snout can cross the target center during contact, reversing the hit normal.
    if (melee) return getWorldCenter(out);
    anchor.updateMatrixWorld(true);
    if (headBoneRef) {
      headBoneRef.bone.getWorldPosition(out);
      // Across all species GLBs, head-bone local +X points straight out the snout/nose and +Y is up
      castFwdTmp.set(1, 0, 0).transformDirection(headBoneRef.bone.matrixWorld);
      castUpTmp.set(0, 1, 0).transformDirection(headBoneRef.bone.matrixWorld);
      castFwdTmp.y = clamp(castFwdTmp.y, -0.2, 0.36);
      if (castFwdTmp.lengthSq() > 1e-5) {
        castFwdTmp.normalize();
      } else {
        castFwdTmp.set(Math.sin(anchor.rotation.y), 0, Math.cos(anchor.rotation.y));
      }

      if (rig === "tamer") {
        out.addScaledVector(castFwdTmp, targetHeight * 0.32);
        out.addScaledVector(castUpTmp, -targetHeight * 0.14);
      } else {
        // Place cast origin cleanly IN FRONT OF snout/mouth so breath & spells never cover the caster's face!
        const eyeClearance = eyeSpec ? (eyeSpec.lx + eyeSpec.rx * 3.4) * scale : 0;
        const snoutOffset = Math.max(
          targetHeight * (isQuad ? 0.43 : 0.38),
          eyeClearance,
        );
        const mouthUp = eyeSpec
          ? (eyeSpec.ly - eyeSpec.ry * 0.9) * scale
          : targetHeight * 0.04;
        out.addScaledVector(castFwdTmp, snoutOffset);
        out.addScaledVector(castUpTmp, mouthUp);
      }
      out.y = Math.max(out.y, anchor.position.y + targetHeight * 0.24);
      return out;
    }
    out.set(0, targetHeight * 0.62, targetHeight * 0.45);
    anchor.localToWorld(out);
    return out;
  }

  const articulated = rig === "tamer" && hasBone("forearmL") && hasBone("forearmR") && hasBone("shinL") && hasBone("shinR");

  function update(dt: number, elapsed: number, rawDt = dt) {
    const strike = melee;
    if (strike) {
      const next = strike.age + dt;
      strike.age = next;

      // Sample exact sub-hit and impact frames in chronological order even if a slow frame overshoots.
      let res = meleeResTmp;
      let lastSampled = -1;
      if (strike.subHit1At > 0 && !strike.subHit1Fired && next >= strike.subHit1At) {
        strike.subHit1Fired = true;
        res = poseMelee(strike, strike.subHit1At);
        lastSampled = strike.subHit1At;
        strike.onSubHit?.(1);
      }
      if (strike.subHit2At > 0 && !strike.subHit2Fired && next >= strike.subHit2At) {
        strike.subHit2Fired = true;
        res = poseMelee(strike, strike.subHit2At);
        lastSampled = strike.subHit2At;
        strike.onSubHit?.(2);
      }
      if (!strike.impactFired && next >= strike.impactAt) {
        strike.impactFired = true;
        res = poseMelee(strike, strike.impactAt);
        lastSampled = strike.impactAt;
        strike.onImpact?.();
      }
      if (lastSampled < 0 || next > lastSampled + 0.015) {
        res = poseMelee(strike, next);
      }

      strike.tackle?.sample(next);
      strike.bodySlam?.sample(next);
      strike.hornRam?.sample(next);
      if (strike.closeStrike) strike.closeStrike.age = next;
      lastBlinkClosed = qaBlinkOverride ?? 0;
      gaitPhase = strike.gaitPhase;
      updateAppearance(
        dt,
        elapsed,
        res.lift,
        res.lift > 0.08,
        res.legCycle,
        res.landBounce,
        0,
      );
      if (strike.age >= strike.totalDur && melee === strike) {
        melee = null;
        anchor.position.set(
          strike.homePos.x,
          terrainHeight(strike.homePos.x, strike.homePos.z),
          strike.homePos.z,
        );
        anchor.rotation.y = strike.targetYaw;
        resetMeleePoseState();
        strike.onMotionBlur?.(0, 0, 0, 0);
        strike.onComplete?.();
        strike.tackle?.finish();
        strike.bodySlam?.finish();
        strike.hornRam?.finish();
        strike.closeStrike?.finish();
      }
      return;
    }
    if (action?.rangedStrike && action.rangedStrike.isCancelled) {
      action.onMotionBlur?.(0, 0, 0, 0);
      action = null;
      resetMeleePoseState();
    }
    if (action?.koSequence && action.koSequence.isCancelled) {
      action.onMotionBlur?.(0, 0, 0, 0);
      action = null;
      resetMeleePoseState();
    }
    const cur = action;
    if (cur) {
      if (cur.closeStrike) {
        cur.age = cur.closeStrike.age - cur.closeStrike.start;
      } else if (cur.rangedStrike && cur.type === "hit") {
        cur.age = Math.max(0, cur.rangedStrike.age - cur.rangedStartAge);
      } else {
        cur.age += dt;
      }
      if (cur.type === "cast" && cur.rangedStrike) {
        cur.rangedStrike.sample(cur.age);
      }
      if (cur.type === "ko" && cur.koSequence) {
        cur.koSequence.sample(cur.age);
      }
    }
    const t = cur
      ? cur.type === "cast" && cur.rangedStrike
        ? Math.min(1, cur.rangedStrike.age / cur.dur)
        : cur.type === "hit" && cur.rangedStrike && !cur.rangedStrike.isActive
          ? 1
          : Math.min(1, cur.age / cur.dur)
      : 0;
    const type = cur?.type;

    const {
      speed = 0,
      maxSpeed = rig === "tamer" ? 6.8 : 6.0,
      turnRate = 0,
      airborne = false,
      jumpVel = 0,
      jumpHeight = 0,
      slopePitch = 0,
      slopeRoll = 0,
      inBattle = false,
    } = movement;

    const recoverySpeed = cur?.tackle?.speed ?? cur?.bodySlam?.speed ?? cur?.hornRam?.speed;
    const targetSpeedNorm = recoverySpeed !== undefined
      ? clamp(recoverySpeed / 4.75, 0, 1)
      : maxSpeed > 0 ? clamp(speed / maxSpeed, 0, 1) : 0;
    const prevSpeedNorm = speedNorm;
    // Responsive start-up, weighty deceleration ease into idle
    speedNorm = damp(speedNorm, targetSpeedNorm, targetSpeedNorm > speedNorm ? 10.5 : 8.5, dt);
    const speedDelta = (targetSpeedNorm - prevSpeedNorm) / Math.max(dt, 0.012);
    // Expressive forward sprint-burst launch lean & braking deceleration weight transfer
    const accelTarget = !airborne ? clamp(speedDelta * 0.095, -0.2, 0.28) : 0;
    accelLean = damp(accelLean, accelTarget, 8.8, dt);
    if (prevSpeedNorm > 0.36 && targetSpeedNorm < 0.16 && !airborne) {
      decelSettle = Math.max(decelSettle, clamp((prevSpeedNorm - targetSpeedNorm) * 0.98, 0, 0.88));
    }
    decelSettle = damp(decelSettle, 0, 6.2, dt);

    turnSmooth = damp(turnSmooth, clamp(turnRate, -5, 5), 11, dt);
    bankRoll = damp(
      bankRoll,
      clamp(-turnSmooth * 0.16 * (0.25 + 0.75 * speedNorm), -0.28, 0.28),
      10,
      dt,
    );
    groundPitch = damp(groundPitch, slopePitch, 11, dt);
    groundRoll = damp(groundRoll, slopeRoll, 11, dt);
    battleStance = damp(battleStance, inBattle && !cur ? 1 : 0, 7.5, dt);

    strideBlend = damp(strideBlend, smoothstep(speedNorm, 0.04, 0.96), 9.5, dt);
    gallop = damp(gallop, smoothstep(speedNorm, 0.5, 0.98), 7.5, dt);
    air = damp(air, airborne ? 1 : 0, 18, dt);
    rise = damp(rise, smoothstep(jumpVel, -2, 2), 16, dt);
    if (airborne) {
      lastAirVel = Math.min(lastAirVel, jumpVel);
    }
    if (wasAirborne && !airborne) {
      landingAge = 0;
      landImpact = clamp(Math.abs(lastAirVel) / 6.2, 0.45, 1.25);
      lastAirVel = 0;
    } else {
      landingAge += dt;
    }
    wasAirborne = airborne;
    const landBounce = spring(landingAge, 0, 26, 10.5) * landImpact;
    moving = damp(moving, smoothstep(speedNorm, 0.03, 0.24), 11, dt);
    const running = moving * (1 - air);

    // Smooth 0.18s leg stride-to-idle return & planted stance unwinding on stops
    const stopTarget = smoothstep(speedNorm, 0.03, 0.22) * (1 - air);
    const legLambda = stopTarget < legReturnBlend ? 16.5 : 13.0; // ~95% settled in 0.18s (3 / 16.5)
    legReturnBlend = damp(legReturnBlend, stopTarget, legLambda, dt);

    // Advance gait phase cleanly while moving; smoothly unwind to nearest planted step (k*PI) when stopping
    const gaitSpeed =
      speedNorm > 0.04
        ? rig === "biped" || rig === "ent"
          ? 5.6 + strideBlend * 8.4
          : 4.6 + strideBlend * 9.0
        : 0;
    if (gaitSpeed > 0) {
      gaitPhase += dt * gaitSpeed;
    } else if (!airborne) {
      const nearestPlant = Math.round(gaitPhase / PI) * PI;
      gaitPhase = damp(gaitPhase, nearestPlant, 16.5, dt);
    }

    // Subtle grounded pivot shuffle when turning in place
    const turnPivot = clamp(Math.abs(turnSmooth) * 0.26, 0, 0.42) * (1 - running) * (1 - air);
    if (turnPivot > 0.04 && gaitSpeed === 0) {
      gaitPhase += dt * turnPivot * 6.5;
    }
    const legCycle = Math.max(legReturnBlend, turnPivot * 0.52);

    // Tie foot-plant trigger directly to peak downward stride (beat*beat minimum at gaitPhase = k*PI)
    const stepPhase = Math.floor((gaitPhase + 0.12) / PI);
    const isIdleNow = speedNorm < 0.12 || airborne;
    if (isIdleNow) {
      stepPending = false;
      lastStepIndex = stepPhase;
    } else if (wasIdle) {
      lastStepIndex = stepPhase;
    } else if (stepPhase !== lastStepIndex) {
      lastStepIndex = stepPhase;
      if (running > 0.28) stepPending = true;
    }
    wasIdle = isIdleNow;
    const loco = running + air;
    const idle =
      fainted || type === "ko"
        ? 0
        : (cur
            ? cur.type === "cast" && cur.rangedStrike && cur.rangedProfile
              ? smoothstep(
                  cur.rangedStrike.age,
                  cur.rangedProfile.casterEnd,
                  Math.min(cur.rangedProfile.end, cur.rangedProfile.casterEnd + 0.25),
                )
              : cur.type === "hit" && cur.rangedStrike
                ? 0
                : smoothstep(t, 0.78, 1)
            : 1) *
          (1 - loco);

    // Organic living micro-motion: lively blink cadence, ear-twitches & curious head glances
    blinkTimer -= dt;
    if (blinkAge < 0.16) blinkAge += dt;
    if (blinkTimer <= 0) {
      blinkAge = 0;
      if (blinkDoublePending) {
        blinkDoublePending = false;
        blinkTimer = 2.6 + Math.random() * 3.4;
      } else if (Math.random() < 0.22) {
        blinkDoublePending = true;
        blinkTimer = 0.21;
      } else {
        blinkTimer = 2.2 + Math.random() * 3.6;
      }
    }
    const naturalBlink =
      blinkAge < 0.14
        ? smoothstep(blinkAge, 0.0, 0.042) * (1 - smoothstep(blinkAge, 0.068, 0.14))
        : 0;
    // Instant instinctive wince blink on frame-0 hit contact!
    const hitWince = type === "hit" ? (1 - smoothstep(t, 0.18, 0.44)) * 0.88 : 0;
    let blinkClosed = qaBlinkOverride !== null ? qaBlinkOverride : Math.max(naturalBlink, hitWince);
    lastBlinkClosed = blinkClosed;

    earTwitchTimer -= dt;
    if (earTwitchAge < 0.36) earTwitchAge += dt;
    if (earTwitchTimer <= 0) {
      earTwitchAge = 0;
      earTwitchSide = Math.random() < 0.5 ? 1 : -1;
      earTwitchTimer = 2.8 + Math.random() * 4.4;
    }
    const earFlick =
      earTwitchAge < 0.32
        ? sin(earTwitchAge * 28) * exp(-earTwitchAge * 9.5) * 0.22 * (1 - air)
        : 0;

    curiosityTimer -= dt;
    if (curiosityTimer <= 0) {
      curiosityTimer = 2.4 + Math.random() * 3.2;
      if (Math.random() < 0.3) {
        curiosityYawTarget = 0;
        curiosityPitchTarget = 0;
        curiosityRollTarget = 0;
      } else {
        curiosityYawTarget = (Math.random() * 2 - 1) * 0.22;
        curiosityPitchTarget = (Math.random() * 2 - 1) * 0.075;
        curiosityRollTarget = (Math.random() * 2 - 1) * 0.085;
      }
    }
    curiosityYaw = damp(curiosityYaw, curiosityYawTarget * idle, 4.2, dt);
    curiosityPitch = damp(curiosityPitch, curiosityPitchTarget * idle, 4.2, dt);
    curiosityRoll = damp(curiosityRoll, curiosityRollTarget * idle, 4.2, dt);

    // Contrapposto weight shift & per-creature idle fidgets so nobody stands identically!
    stanceTimer -= dt;
    if (stanceTimer <= 0) {
      stanceSide = -stanceSide;
      stanceTimer = 4.2 + Math.random() * 4.8;
    }
    const stanceTarget =
      idle * (1 - battleStance * 0.72) * stanceSide * (0.72 + 0.28 * sin(elapsed * 0.55 + lifeSeed));
    stanceShift = damp(stanceShift, stanceTarget, 2.1, dt);

    fidgetTimer -= dt;
    if (fidgetAge < 2.0) fidgetAge += dt;
    if (fidgetTimer <= 0) {
      fidgetTimer = 4.0 + Math.random() * 5.2;
      if (idle > 0.75 && !cur && battleStance < 0.3) {
        fidgetAge = 0;
        const r = Math.random();
        fidgetKind =
          rig === "owl"
            ? r < 0.55
              ? "ruffle"
              : "hop"
            : rig === "tamer"
              ? r < 0.5
                ? "shift"
                : "stretch"
              : r < 0.38
                ? "hop"
                : r < 0.72
                  ? "stretch"
                  : "shift";
      }
    }
    const fidgetEnv =
      fidgetAge < 1.15
        ? smoothstep(fidgetAge, 0.0, 0.22) * (1 - smoothstep(fidgetAge, 0.65, 1.15)) * idle
        : 0;
    const fidgetHop =
      fidgetKind === "hop" && fidgetAge < 0.62
        ? Math.sin((fidgetAge / 0.62) * PI) * 0.14 * idle * (1 - battleStance)
        : 0;
    const fidgetStretch = fidgetKind === "stretch" ? fidgetEnv : 0;
    const fidgetRuffle =
      fidgetKind === "ruffle" && fidgetAge < 0.85
        ? Math.sin(fidgetAge * 26) * fidgetEnv
        : 0;

    const phase = elapsed * 2.35 + lifeSeed * 0.35 + (rig === "tamer" ? 0 : 1.1);
    const breath = sin(phase) * idle;
    const follow = sin(phase - 0.55) * idle;
    const breathShoulder = sin(phase - 0.32) * idle;

    let x = 0,
      y = fidgetHop - 0.014 * fidgetStretch,
      z = 0;
    let pitch =
        0.028 * breath +
        (rig === "tamer" ? 0.028 * idle : 0.02 * idle) -
        0.075 * fidgetStretch,
      yaw =
        (rig === "tamer" ? 0.115 : 0.095) * stanceShift +
        0.024 * sin(elapsed * 0.88 + lifeSeed) * idle,
      roll =
        (rig === "tamer" ? 0.048 : 0.042) * stanceShift +
        0.018 * sin(elapsed * 0.72 + lifeSeed) * idle;
    let sx = 1 + 0.009 * breath - 0.02 * fidgetStretch,
      sy = 1 + 0.015 * breath + 0.032 * fidgetStretch + 0.05 * (fidgetHop > 0.01 ? 1 : 0),
      sz = 1 + 0.009 * breath - 0.02 * fidgetStretch;
    let headPitch =
        0.048 * follow +
        curiosityPitch +
        0.024 * blinkClosed * idle -
        0.06 * fidgetStretch,
      headYaw =
        sin(elapsed * 1.12 + lifeSeed * 0.5) * 0.075 * idle +
        curiosityYaw -
        (rig === "tamer" ? 0.075 : 0.055) * stanceShift,
      headRoll =
        curiosityRoll +
        0.032 * sin(elapsed * 0.82 + lifeSeed) * idle -
        0.038 * stanceShift;
    let actionArmL = 0,
      actionArmR = 0,
      throwBend = 0,
      actionWing = 0,
      actionFrontLeg = 0,
      actionBackLeg = 0,
      actionLandBounce = 0;

    if (type === "cast") {
      if (cur!.rangedStrike && cur!.rangedProfile) {
        const rp = cur!.rangedProfile.casterPose(cur!.rangedStrike.age);
        const settledBreath =
          cur!.rangedStrike.age >= cur!.rangedProfile.casterEnd ? breath : 0;
        x = rp.x;
        y = rp.y;
        z = rp.z;
        pitch += rp.pitch;
        yaw += rp.yaw;
        roll += rp.roll;
        sx = rp.sx * (1 + 0.009 * settledBreath);
        sy = rp.sy * (1 + 0.015 * settledBreath);
        sz = rp.sz * (1 + 0.009 * settledBreath);
        headPitch += rp.headPitch;
        headYaw += rp.headYaw;
        headRoll += rp.headRoll;
        actionArmL = rp.armL;
        actionArmR = rp.armR;
        actionWing = rp.wing;
        actionFrontLeg = rp.frontLeg;
        actionBackLeg = rp.backLeg;
        actionLandBounce = rp.landBounce;
      } else {
        const cue = clamp(cur!.triggerAt, 0.24, 0.5);
        const style = cur!.castStyle;
        const coil = pulse(t, 0, cue * 0.72, cue);
        const surge = pulse(t, cue * 0.72, cue + 0.05, 0.72);
        const settle = spring(t, 0.62, 26, 7);

        if (style === "slam") {
          // High athletic leap + forceful downward stomp compression (zero negative y ground-sink!)
          const leap = pulse(t, 0.02, cue * 0.66, cue);
          const stomp = pulse(t, cue * 0.84, cue + 0.04, 0.68);
          y = Math.max(0, 0.56 * leap);
          z = -0.14 * leap + 0.44 * stomp;
          pitch += -0.28 * leap + 0.44 * stomp + 0.08 * settle;
          sy += 0.18 * leap - 0.3 * stomp - 0.05 * settle;
          sx += -0.09 * leap + 0.24 * stomp;
          sz += -0.09 * leap + 0.24 * stomp;
          headPitch += -0.24 * leap + 0.34 * stomp;
          actionArmL = -1.35 * leap + 0.95 * stomp;
          actionArmR = -1.35 * leap + 0.95 * stomp;
          actionWing = 1.0 * leap - 1.05 * stomp;
          actionFrontLeg = -0.45 * leap + 0.55 * stomp;
          actionBackLeg = 0.42 * leap - 0.35 * stomp;
        } else if (style === "channel") {
          // Front legs brace heroically in place at cue while chest rears & drives sustained elemental force!
          const charge = pulse(t, 0, cue * 0.66, cue);
          const sustain = pulse(t, cue * 0.64, cue + 0.04, 0.82);
          const jitter = sustain * 0.032 * sin(cur!.age * 64);
          z = -0.32 * charge + 0.32 * sustain - 0.06 * sustain * sin(cur!.age * 26);
          y = 0.15 * charge + 0.14 * sustain;
          pitch += -0.34 * charge + 0.22 * sustain + jitter + 0.08 * settle;
          sy += 0.14 * charge - 0.05 * sustain - 0.05 * settle;
          sx += -0.06 * charge + 0.09 * sustain;
          sz += -0.06 * charge + 0.1 * sustain;
          headPitch += -0.32 * charge + 0.16 * sustain;
          actionArmL = -1.35 * charge - 0.75 * sustain;
          actionArmR = -1.35 * charge - 0.75 * sustain;
          actionWing = 1.1 * charge - 1.15 * sustain;
          actionFrontLeg = -0.46 * sustain;
          actionBackLeg = 0.42 * sustain;
        } else if (style === "lunge") {
          // Deep grounded squash coil -> rear legs drive forward explosively, horns/head lower heroically!
          const recoil = pulse(t, 0.56, 0.72, 0.94);
          z = -0.38 * coil + 1.05 * surge - 0.14 * recoil;
          y = Math.max(0, 0.16 * surge);
          pitch += 0.28 * coil + 0.12 * surge + 0.1 * recoil + 0.06 * settle;
          yaw += -0.26 * coil + 0.32 * surge;
          sy += -0.24 * coil + 0.1 * surge - 0.08 * recoil - 0.05 * settle;
          sx += 0.16 * coil - 0.07 * surge + 0.06 * recoil;
          sz += 0.16 * coil + 0.22 * surge;
          headPitch += -0.18 * coil + 0.38 * surge;
          actionArmL = -0.45 * coil - 1.2 * surge;
          actionArmR = 0.72 * coil - 1.35 * surge;
          actionWing = 0.65 * coil - 1.1 * surge;
          actionFrontLeg = 0.35 * coil - 0.6 * surge;
          actionBackLeg = -0.45 * coil + 0.78 * surge;
        } else {
          // Snappy athletic projectile heave + weighty recoil follow-through recovery step (grounded, zero sink!)
          const followBack = pulse(t, 0.52, 0.68, 0.92);
          z = -0.34 * coil + 0.72 * surge - 0.14 * followBack;
          y = Math.max(0, 0.22 * surge);
          pitch += 0.3 * coil - 0.3 * surge + 0.11 * followBack + 0.08 * settle;
          yaw += -0.26 * coil + 0.34 * surge;
          sy += -0.19 * coil + 0.14 * surge - 0.08 * followBack - 0.06 * settle;
          sx += 0.13 * coil - 0.07 * surge + 0.05 * followBack;
          sz += 0.13 * coil + 0.13 * surge;
          headPitch += -0.24 * coil + 0.26 * surge;
          actionArmL = -0.6 * coil - 1.0 * surge;
          actionArmR = -0.85 * coil - 1.2 * surge;
          actionWing = 0.8 * coil - 0.95 * surge;
          actionFrontLeg = -0.42 * surge;
          actionBackLeg = 0.45 * surge;
        }
      }
    } else if (type === "throw") {
      const tp = tamerThrowPose(cur!.age, cur!.dur);
      x = tp.x;
      y = tp.y;
      z = tp.z;
      pitch += tp.pitch;
      yaw += tp.yaw;
      roll += tp.roll;
      sx = tp.sx;
      sy = tp.sy;
      sz = tp.sz;
      headPitch += tp.headPitch;
      headYaw += tp.headYaw;
      headRoll += tp.headRoll;
      actionArmL = tp.armL;
      actionArmR = tp.armR;
      throwBend = tp.throwBend;
      actionFrontLeg = tp.frontLeg;
      actionBackLeg = tp.backLeg;
      actionLandBounce = tp.landBounce;
    } else if (type === "hit") {
      // Instant frame-0 impact crunch (0.00-0.035s peak) + immediate knockback recoil peaking at t=0.18-0.24!
      const heavyBody = actorMass >= 1.4;
      const invMass = clamp(actorMass ** -1.2, 0.56, 1.5);
      const age = cur!.age;
      const crunch = 1 - smoothstep(age, 0.035, 0.15);
      const h = (cur!.heavy ? 1.32 : 0.94) * invMass;
      const style = cur!.hitStyle;
      const contact = 1 - smoothstep(t, 0.04, 0.18);
      const headDelay = pulse(t, 0.04, 0.22, 0.62); // Crisp head whiplash lag behind torso!
      const wob = spring(t, 0.44, 26, 6.2);

      let usesExactChoreoScale = false;
      if (cur!.rangedStrike && cur!.rangedProfile) {
        usesExactChoreoScale = true;
        const d = cur!.rangedProfile.defenderPose(cur!.rangedStrike.age);
        x = d.x;
        y = d.y;
        z = d.z;
        pitch += d.pitch;
        yaw += d.yaw;
        roll += d.roll;
        sx = d.sx;
        sy = d.sy;
        sz = d.sz;
        headPitch += d.headPitch;
        headYaw += d.headYaw;
        headRoll += d.headRoll;
        actionArmL = d.armL;
        actionArmR = d.armR;
        actionFrontLeg = d.frontLeg;
        actionBackLeg = d.backLeg;
        actionWing = d.wing;
        actionLandBounce = d.landBounce;
      } else if (cur!.closeStrike?.kind === "bite") {
        const q = cur!.closeStrike.age;
        const pull = pulse(q, 0.522, 0.675, 0.847);
        const catchStep = pulse(q, 0.656, 0.783, 0.99);
        const square = pulse(q, 0.832, 0.956, BITE_END);
        z = biteFollow(q, cur!.closeStrike.pull);
        x = -0.085 * pull + 0.044 * square;
        pitch += 0.19 * pull + 0.24 * catchStep - 0.14 * square;
        yaw += 0.26 * pull - 0.1 * square;
        roll -= 0.2 * pull + 0.1 * catchStep;
        headPitch -= 0.28 * pull + 0.13 * catchStep;
        headYaw -= 0.32 * pull;
        sy = 1 - 0.13 * catchStep;
        actionArmL = -0.6 * catchStep;
        actionArmR = 0.41 * pull;
        actionFrontLeg = -0.48 * catchStep;
        actionBackLeg = 0.21 * pull;
        actionWing = 0.5 * catchStep;
      } else if (cur!.closeStrike?.kind === "scratch") {
        // Use the attacker's clock across both callbacks. Keep the feet underneath
        // the shoulders instead of applying two independent launch impulses.
        const q = cur!.closeStrike.age;
        const twist = scratchTurn(q);
        const catchStep = pulse(q, 0.68, 0.82, 1.055);
        const press = pulse(q, 0.608, 0.738, 1.055);
        x = -0.12 * twist;
        z = -0.055 * Math.abs(twist) - 0.16 * press;
        yaw += 0.46 * twist;
        roll += 0.27 * twist;
        pitch += -0.25 * press + 0.21 * catchStep;
        headYaw += 0.36 * scratchTurn(q - 0.018);
        headPitch -= 0.16 * Math.abs(twist);
        sy = 1 - 0.1 * catchStep;
        actionArmL = -0.35 * catchStep - 0.4 * twist;
        actionArmR = -0.35 * catchStep + 0.4 * twist;
        actionWing = 0.45 * Math.abs(twist);
      } else if (cur!.closeStrike?.kind === "quick_dash") {
        usesExactChoreoScale = true;
        const d = quickDashDefender(cur!.closeStrike.age, cur!.closeStrike.flankSign);
        x = d.x;
        y = d.y;
        z = d.z;
        pitch += d.pitch;
        yaw += d.yaw;
        roll += d.roll;
        sx = d.sx;
        sy = d.sy;
        sz = d.sz;
        headPitch += d.headPitch;
        headYaw += d.headYaw;
        headRoll += d.headRoll;
        actionArmL = d.actionArmL;
        actionArmR = d.actionArmR;
        actionFrontLeg = d.actionFrontLeg;
        actionBackLeg = d.actionBackLeg;
        actionWing = d.actionWing;
      } else if (cur!.closeStrike?.kind === "peck") {
        usesExactChoreoScale = true;
        const d = peckDefender(cur!.closeStrike.age);
        x = d.x;
        y = d.y;
        z = d.z;
        pitch += d.pitch;
        yaw += d.yaw;
        roll += d.roll;
        sx = d.sx;
        sy = d.sy;
        sz = d.sz;
        headPitch += d.headPitch;
        headYaw += d.headYaw;
        headRoll += d.headRoll;
        actionArmL = d.actionArmL;
        actionArmR = d.actionArmR;
        actionFrontLeg = d.actionFrontLeg;
        actionBackLeg = d.actionBackLeg;
        actionWing = d.actionWing;
      } else if (cur!.closeStrike?.kind === "tail_whip") {
        usesExactChoreoScale = true;
        const d = tailWhipDefender(cur!.closeStrike.age, cur!.closeStrike.flankSign);
        x = d.x;
        y = d.y;
        z = d.z;
        pitch += d.pitch;
        yaw += d.yaw;
        roll += d.roll;
        sx = d.sx;
        sy = d.sy;
        sz = d.sz;
        headPitch += d.headPitch;
        headYaw += d.headYaw;
        headRoll += d.headRoll;
        actionArmL = d.actionArmL;
        actionArmR = d.actionArmR;
        actionFrontLeg = d.actionFrontLeg;
        actionBackLeg = d.actionBackLeg;
        actionWing = d.actionWing;
      } else if (cur!.closeStrike?.kind === "pounce") {
        usesExactChoreoScale = true;
        const d = pounceDefenderPose(cur!.closeStrike.age);
        x = d.x;
        y = d.y;
        z = d.z;
        pitch += d.pitch;
        yaw += d.yaw;
        roll += d.roll;
        sx = d.sx;
        sy = d.sy;
        sz = d.sz;
        headPitch += d.headPitch;
        headYaw += d.headYaw;
        headRoll += d.headRoll;
        actionArmL = d.armL;
        actionArmR = d.armR;
        actionFrontLeg = d.frontLeg;
        actionBackLeg = d.backLeg;
        actionWing = d.wing;
      } else if (cur!.closeStrike?.kind === "uppercut") {
        usesExactChoreoScale = true;
        const d = uppercutDefenderPose(cur!.closeStrike.age);
        x = d.x;
        y = d.y;
        z = d.z;
        pitch += d.pitch;
        yaw += d.yaw;
        roll += d.roll;
        sx = d.sx;
        sy = d.sy;
        sz = d.sz;
        headPitch += d.headPitch;
        headYaw += d.headYaw;
        headRoll += d.headRoll;
        actionArmL = d.armL;
        actionArmR = d.armR;
        actionFrontLeg = d.frontLeg;
        actionBackLeg = d.backLeg;
        actionWing = d.wing;
      } else if (cur!.bodySlam) {
        usesExactChoreoScale = true;
        const d = bodySlamDefenderPose(BODY_SLAM_HIT + age, cur!.bodySlam.room);
        x = d.x;
        y = d.y;
        z = d.z;
        pitch += d.pitch;
        yaw += d.yaw;
        roll += d.roll;
        sx = d.sx;
        sy = d.sy;
        sz = d.sz;
        headPitch += d.headPitch;
        headYaw += d.headYaw;
        headRoll += d.headRoll;
        actionArmL = d.armL;
        actionArmR = d.armR;
        actionFrontLeg = d.frontLeg;
        actionBackLeg = d.backLeg;
        actionWing = d.wing;
      } else if (cur!.hornRam) {
        usesExactChoreoScale = true;
        const d = hornRamDefenderPose(HORN_RAM_HIT + age, cur!.hornRam.room);
        x = d.x;
        y = d.y;
        z = d.z;
        pitch += d.pitch;
        yaw += d.yaw;
        roll += d.roll;
        sx = d.sx;
        sy = d.sy;
        sz = d.sz;
        headPitch += d.headPitch;
        headYaw += d.headYaw;
        headRoll += d.headRoll;
        actionArmL = d.armL;
        actionArmR = d.armR;
        actionFrontLeg = d.frontLeg;
        actionBackLeg = d.backLeg;
        actionWing = d.wing;
      } else if (cur!.tackle) {
        const slip = pulse(age, 0, 0.092, 0.31),
          catchStep = pulse(age, 0.15, 0.31, 0.59);
        x = 0.038 * slip;
        y = 0;
        z = 0;
        pitch += -0.47 * slip + 0.315 * catchStep;
        yaw += 0.29 * slip - 0.16 * catchStep;
        roll += 0.14 * slip - 0.13 * catchStep;
        headPitch += -0.28 * pulse(age, 0.025, 0.125, 0.29) + 0.23 * pulse(age, 0.2, 0.36, 0.61);
        headYaw -= 0.22 * catchStep;
        sx = sz = 1 + 0.06 * crunch + 0.055 * catchStep;
        sy = 1 - 0.1 * crunch - 0.15 * catchStep;
        actionArmL = -1.38 * slip + 0.38 * catchStep;
        actionArmR = -0.55 * slip - 0.9 * catchStep;
        actionWing = 0.7 * slip;
        actionFrontLeg = 0.55 * slip;
        actionBackLeg = -0.38 * slip;
      } else if (style === "crush") {
        // Immediate downward compression crunch + crisp outward rebound skid (feet never sink below ground!)
        const crushEnv = Math.max(crunch, pulse(t, 0.0, 0.12, 0.3));
        const rebound = pulse(t, 0.0, 0.24, 0.76);
        x = 0.07 * h * sin(age * 160) * contact;
        y = Math.max(0, 0.16 * h * pulse(t, 0.06, 0.26, 0.72));
        z = -0.12 * h * crunch - 0.56 * h * rebound;
        pitch += 0.22 * h * crushEnv - 0.32 * h * rebound + 0.14 * wob;
        roll += 0.12 * h * rebound - 0.06 * wob;
        sx = sz = 1 + 0.24 * h * crushEnv - 0.05 * rebound;
        sy = 1 - 0.26 * h * crushEnv + 0.08 * rebound;
        headPitch += 0.16 * h * crushEnv - 0.38 * h * headDelay;
        actionArmL = 0.45 * crushEnv - 0.72 * h * rebound;
        actionArmR = 0.45 * crushEnv - 0.72 * h * rebound;
        actionWing = 0.9 * h * rebound;
      } else if (style === "snap") {
        // Fast high-chest piercing whiplash snap-back + immediate knockback!
        const snap = pulse(t, 0.0, 0.18, 0.6);
        x = 0.08 * h * sin(age * 185) * contact;
        y = 0.22 * h * snap;
        z = -0.14 * h * crunch - 0.58 * h * snap;
        pitch += -0.18 * h * crunch - 0.4 * h * snap + 0.16 * wob;
        yaw += 0.14 * h * crunch + 0.22 * h * snap;
        roll += 0.08 * h * crunch + 0.16 * h * snap - 0.07 * wob;
        sx = sz = 1 + 0.18 * crunch;
        sy = 1 - 0.2 * crunch + 0.1 * snap;
        headPitch += -0.14 * h * crunch - 0.5 * h * headDelay;
        actionArmL = -0.82 * h * snap;
        actionArmR = -0.52 * h * snap;
        actionWing = 0.95 * h * snap;
      } else if (style === "channel") {
        // Immediate impact flinch shivers building into a heavy backward shove!
        const flinch = Math.max(crunch * 0.7, pulse(t, 0.0, 0.2, 0.52));
        const shove = pulse(t, 0.02, 0.24, 0.78);
        const buzz = flinch * sin(age * 68);
        x = 0.075 * h * buzz;
        y = 0.12 * h * shove;
        z = -0.14 * h * crunch - 0.2 * h * flinch - 0.52 * h * shove;
        pitch += (-0.18 * flinch - 0.32 * shove + 0.08 * buzz) * h + 0.14 * wob;
        roll += (0.14 * shove + 0.06 * buzz) * h - 0.06 * wob;
        sx = sz = 1 + 0.18 * crunch;
        sy = 1 - 0.2 * crunch;
        headPitch += -0.14 * h * crunch - 0.42 * h * headDelay;
        actionArmL = -0.65 * h * (flinch * 0.5 + shove);
        actionArmR = -0.65 * h * (flinch * 0.5 + shove);
        actionWing = 0.8 * h * shove;
      } else {
        // "push": immediate grounded impact crunch -> brisk backward slide peaking at t=0.22!
        const slide = pulse(t, 0.0, 0.22, 0.76);
        x = 0.06 * h * sin(age * 150) * contact;
        y = 0.1 * h * pulse(t, 0.04, 0.24, 0.68);
        z = -0.14 * h * crunch - 0.68 * h * slide;
        pitch += -0.18 * h * crunch - 0.32 * h * slide + 0.18 * wob;
        roll += 0.08 * h * crunch + 0.18 * h * slide - 0.09 * wob;
        sx = sz = 1 + 0.2 * crunch;
        sy = 1 - 0.22 * crunch;
        headPitch += -0.14 * h * crunch - 0.36 * h * headDelay;
        actionArmL = -0.7 * h * slide;
        actionArmR = -0.7 * h * slide;
        actionWing = 0.88 * h * slide;
        actionFrontLeg = 0.48 * h * crunch - 0.35 * h * slide;
        actionBackLeg = -0.38 * h * crunch + 0.38 * h * slide;
      }
      if (!usesExactChoreoScale) {
        // Enforce crisp frame-0..35ms compressed impact crunch with volume preservation
        const compression = heavyBody ? 0.26 : 0.2;
        const targetSy = cur!.closeStrike ? 0.955 : cur!.tackle ? 0.89 : clamp(1 - compression * (cur!.heavy ? 1.15 : 1.0), 0.68, 0.82);
        sy = Math.min(sy, lerp(1, targetSy, crunch));
        const targetSpread = 1 / Math.sqrt(Math.max(0.65, sy));
        sx = Math.max(sx, lerp(1, targetSpread, crunch));
        sz = Math.max(sz, lerp(1, targetSpread, crunch));
        if (heavyBody && !cur!.closeStrike) {
          yaw += 0.2 * crunch - 0.1 * pulse(age, 0.08, 0.18, 0.36);
          headYaw -= 0.12 * crunch;
        }
      }
    } else if (type === "cheer") {
      const vp = victoryCheerPose(cur!.age, rig as VictoryRigKind, cur!.dur);
      x = vp.x;
      y = vp.y;
      z = vp.z;
      pitch += vp.pitch;
      yaw += vp.yaw;
      roll += vp.roll;
      sx = vp.sx;
      sy = vp.sy;
      sz = vp.sz;
      headPitch += vp.headPitch;
      headYaw += vp.headYaw;
      headRoll += vp.headRoll;
      actionArmL = vp.armL;
      actionArmR = vp.armR;
      actionWing = vp.wing;
      actionFrontLeg = vp.frontLeg;
      actionBackLeg = vp.backLeg;
      actionLandBounce = vp.landBounce;
    } else if (type === "ko") {
      const koPose = koFaintPose(cur!.age, {
        rigKind: rig as KoRigKind,
        isPlayer: cur!.koSequence?.isPlayer,
        mass: actorMass,
      });
      x = koPose.x;
      y = koPose.y;
      z = koPose.z;
      pitch = koPose.pitch;
      yaw = koPose.yaw;
      roll = koPose.roll;
      sx = koPose.sx;
      sy = koPose.sy;
      sz = koPose.sz;
      headPitch = koPose.headPitch;
      headYaw = koPose.headYaw;
      headRoll = koPose.headRoll;
      actionArmL = koPose.armL;
      actionArmR = koPose.armR;
      actionWing = koPose.wing;
      actionFrontLeg = koPose.frontLeg;
      actionBackLeg = koPose.backLeg;
      actionLandBounce = koPose.landBounce;
      koVisScale = koPose.visScale;
      if (qaBlinkOverride === null) {
        blinkClosed = Math.max(blinkClosed, koPose.blinkClosed);
        lastBlinkClosed = blinkClosed;
      }
    }

    // Capture Orb target vortex absorption & explosive breakout choreography
    let capturePoseY = 0;
    let capturePoseYaw = 0;
    let capturePoseSx = 1;
    let capturePoseSy = 1;
    let capturePoseSz = 1;
    let captureVisScale = 1;
    if (captureMode === "absorb") {
      captureProgress = Math.min(1, captureProgress + dt / 0.52);
      const cp = captureTargetPose(captureProgress, "absorb");
      capturePoseY = cp.y;
      capturePoseYaw = cp.yaw;
      capturePoseSx = cp.sx;
      capturePoseSy = cp.sy;
      capturePoseSz = cp.sz;
      captureVisScale = cp.visScale;
      pitch += cp.pitch;
      roll += cp.roll;
      headPitch += cp.headPitch;
      actionArmL -= cp.armSpread;
      actionArmR -= cp.armSpread;
      actionWing += cp.armSpread * 0.7;
      actionLandBounce = Math.max(actionLandBounce, cp.landBounce);
    } else if (captureMode === "breakout") {
      captureProgress = Math.min(1, captureProgress + dt / 0.58);
      if (captureProgress >= 1) {
        captureMode = "idle";
        captureProgress = 0;
      } else {
        const cp = captureTargetPose(captureProgress, "breakout");
        capturePoseY = cp.y;
        capturePoseYaw = cp.yaw;
        capturePoseSx = cp.sx;
        capturePoseSy = cp.sy;
        capturePoseSz = cp.sz;
        captureVisScale = cp.visScale;
        pitch += cp.pitch;
        roll += cp.roll;
        headPitch += cp.headPitch;
        actionArmL -= cp.armSpread;
        actionArmR -= cp.armSpread;
        actionWing += cp.armSpread * 0.7;
        actionLandBounce = Math.max(actionLandBounce, cp.landBounce);
      }
    }
    capturedState = clamp(1 - captureVisScale, 0, 1);

    // Locomotion bounce, weight transfer, battle poise & terrain-aware foot grounding compensation
    const beat = sin(gaitPhase);
    const bounce = cos(2 * gaitPhase);
    const settleLean = decelSettle * (1 - running * 0.72) * (1 - air);
    const slopeMag = Math.hypot(groundPitch, groundRoll);
    const footHalfSpan = targetHeight * (isQuad ? 0.38 : 0.22);
    // Seat motionRoot subtly on steep hills so downhill/uphill paws & boots stay firmly planted
    const slopeSeatY =
      -clamp(Math.sin(slopeMag) * footHalfSpan * 0.58, 0, 0.14) * (1 - air);
    // Grounded, alert battle stance poise (expressed via sy crouch & leg bend — NEVER negative y sink!)
    const battlePulse = battleStance * sin(elapsed * 3.1 + lifeSeed * 0.5);
    y += slopeSeatY - Math.max(0, accelLean) * 0.11 - settleLean * 0.028;
    pitch +=
      groundPitch * (1 - air) +
      settleLean * 0.21 +
      accelLean * 0.68 +
      battleStance * (isQuad ? 0.055 : 0.035) +
      battlePulse * 0.018;
    roll += groundRoll * (1 - air) + bankRoll + battleStance * 0.014 * sin(elapsed * 1.9 + lifeSeed);
    headPitch -= battleStance * 0.055 + accelLean * 0.22;
    sy -= 0.15 * landBounce + 0.058 * settleLean + battleStance * (isQuad ? 0.048 : 0.036);
    sx += 0.075 * landBounce + 0.028 * settleLean + battleStance * 0.024;
    sz += 0.075 * landBounce + 0.028 * settleLean + battleStance * 0.024;

    if (rig === "tamer") {
      // Grounded stance foot contact with smooth hip bounce, lively stride & subtle counter-twist
      y +=
        legCycle * (articulated ? 0.052 * beat * beat - 0.018 : 0.042 * Math.abs(beat) - 0.014) -
        0.022 * settleLean;
      pitch +=
        running *
          (articulated
            ? 0.09 + 0.16 * strideBlend + 0.08 * gallop
            : 0.1 + 0.14 * strideBlend) +
        air * lerp(0.12, -0.14, rise);
      yaw += (articulated ? 0.165 : 0.09) * beat * legCycle * (0.48 + 0.52 * strideBlend);
      roll += (articulated ? 0.068 : 0.038) * beat * legCycle * (0.48 + 0.52 * strideBlend);
      if (articulated) headPitch -= 0.72 * pitch;
    } else if (isQuad) {
      const rock = running * lerp(0.055 * beat, 0.175 * cos(gaitPhase), gallop);
      y += legCycle * lerp(0.032 * bounce - 0.01, 0.038 + 0.068 * bounce, gallop);
      pitch += rock + air * lerp(0.16, -0.25, rise);
      yaw += 0.09 * beat * legCycle * (1 - gallop * 0.65);
      roll += 0.05 * beat * legCycle * (1 - gallop * 0.5);
    } else if (rig === "owl") {
      y += legCycle * (0.048 + 0.075 * Math.abs(beat)) + air * 0.08;
      pitch += running * (0.1 + 0.08 * strideBlend);
      roll += 0.125 * beat * legCycle;
      yaw += 0.08 * beat * legCycle;
    } else {
      // Biped / Ent (Twigkin, Dewshell, Voltkit, Pebblit) springy, bouncy Pokémon-style stride!
      y += legCycle * (0.028 + 0.054 * Math.abs(beat) - 0.012);
      roll += 0.135 * beat * legCycle;
      yaw += 0.105 * beat * legCycle;
      pitch += running * (0.085 + 0.08 * strideBlend);
    }

    if (inBattle && !airborne) {
      y = Math.max(slopeSeatY, y);
    }

    // Smooth pose cross-fading (fast 58 lambda for ranged, ko & early hit reactions so recoil never lags!)
    const poseLambda =
      cur?.rangedStrike ||
      type === "ko" ||
      (type === "hit" && (cur!.age < 0.14 || cur!.closeStrike || cur!.bodySlam || cur!.hornRam))
        ? 58
        : cur
          ? 28
          : 14;
    poseX = damp(poseX, x, poseLambda, dt);
    poseY = damp(poseY, y, poseLambda, dt);
    poseZ = cur?.closeStrike?.kind === "bite" ? z : damp(poseZ, z, poseLambda, dt);
    posePitch = damp(posePitch, pitch, poseLambda, dt);
    poseYaw = damp(poseYaw, yaw, poseLambda, dt);
    poseRoll = damp(poseRoll, roll, poseLambda, dt);
    poseSx = damp(poseSx, sx, poseLambda, dt);
    poseSy = damp(poseSy, sy, poseLambda, dt);
    poseSz = damp(poseSz, sz, poseLambda, dt);
    poseHeadPitch = damp(poseHeadPitch, headPitch, poseLambda, dt);
    poseHeadYaw = damp(poseHeadYaw, headYaw, poseLambda, dt);
    poseHeadRoll = damp(poseHeadRoll, headRoll, poseLambda, dt);

    if ((cur?.closeStrike || cur?.rangedStrike) && t >= 1) {
      poseX = poseY = poseZ = 0;
      posePitch = poseYaw = poseRoll = 0;
      poseSx = poseSy = poseSz = 1;
      poseHeadPitch = poseHeadYaw = poseHeadRoll = 0;
    }
    motionRoot.position.set(poseX, poseY + capturePoseY, poseZ);
    if (type === "hit" && !cur!.closeStrike && !cur!.rangedStrike && rawDt > dt * 2) {
      hitstopTremorAge += rawDt;
      motionRoot.position.x =
        poseX + sin(hitstopTremorAge * 170) * 0.038 * (cur!.heavy ? 1.3 : 0.9);
    }
    motionRoot.scale.set(
      poseSx * capturePoseSx,
      poseSy * capturePoseSy,
      poseSz * capturePoseSz,
    );
    motionRoot.rotation.set(0, capturePoseYaw, 0);

    if (bodyRef) {
      bodyRef.bone.position.copy(bodyRef.pos);
      bodyRef.bone.position.y += 0.015 * breath;
      turn("body", posePitch, poseYaw, poseRoll);
    }

    // Head & facial tracking (leads smoothly into turns and focuses crisply in battle)
    turn(
      "head",
      poseHeadPitch - 0.03 * idle,
      poseHeadYaw + 0.12 * turnSmooth,
      poseHeadRoll - 0.38 * bankRoll,
    );

    // Tail wag
    if (hasBone("tail")) {
      const tailWag =
        idle * 0.34 * sin(phase * 1.45) +
        running * 0.28 * sin(gaitPhase - 1.1) -
        0.75 * bankRoll;
      const tailPitch =
        idle * 0.12 * sin(phase * 1.2) + running * (0.16 * sin(gaitPhase) - 0.2 * gallop);
      turn("tail", tailPitch, tailWag, 0);
    }

    // Cloak flutter (Tamer) — natural trailing billow without sticking out stiffly
    if (hasBone("cloak")) {
      const cloakLift =
        0.04 * sin(phase * 1.1) +
        running * (0.14 + 0.17 * gallop + 0.08 * sin(gaitPhase * 2 - 0.5)) +
        air * 0.26;
      turn("cloak", cloakLift, -0.35 * bankRoll + 0.08 * beat * running, 0);
    }

    // Ears (Emberfox, Voltkit) — breathing sway + independent lively ear-twitch!
    if (hasBone("earL") && hasBone("earR")) {
      const earBase =
        running * (-0.32 * gallop) +
        air * lerp(0.15, -0.35, rise) +
        0.05 * blinkClosed * idle;
      const twitchL = earTwitchSide > 0 ? earFlick : earFlick * 0.25;
      const twitchR = earTwitchSide < 0 ? earFlick : earFlick * 0.25;
      turn("earL", earBase + 0.065 * follow + twitchL, 0, 0.055 * breathShoulder + twitchL * 0.7);
      turn("earR", earBase + 0.065 * follow + twitchR, 0, -0.055 * breathShoulder - twitchR * 0.7);
    }

    // Twigkin branches sway joyfully!
    if (hasBone("branchL") && hasBone("branchR")) {
      const sway = 0.075 * sin(phase * 1.3) + 0.14 * legCycle * sin(gaitPhase);
      turn("branchL", sway * 0.6, 0, sway + 0.03 * breathShoulder + (type === "cheer" ? 0.18 : 0));
      turn("branchR", -sway * 0.6, 0, -sway - 0.03 * breathShoulder - (type === "cheer" ? 0.18 : 0));
    }

    // Owl wings fold comfortably at rest, ruffle during fidgets, and beat briskly when hopping!
    if (hasBone("wingL") && hasBone("wingR")) {
      const restFold = -0.24 * (1 - air);
      const flap =
        restFold +
        idle * (0.08 * sin(phase * 1.5) + 0.04 * breathShoulder + 0.24 * fidgetRuffle) +
        legCycle * (0.28 + 0.62 * sin(gaitPhase * 1.7)) +
        air * (0.35 + 0.72 * sin(elapsed * 16)) +
        actionWing;
      turn("wingL", 0.14 * running + 0.06 * idle, 0, flap);
      turn("wingR", 0.14 * running + 0.06 * idle, 0, -flap);
    }

    if (articulated) {
      // Natural contrapposto idle stance (NO A-pose!) + fluid articulated walk/sprint cycle!
      // Lower arms dynamically out of the sculpted A-pose using restArmOut measured from the GLB rig.
      const stride = legCycle * (0.32 + 0.62 * strideBlend);
      const pump = legCycle * (0.38 + 0.68 * strideBlend);
      const reach = type === "throw" ? smoothstep(t, 0.42, 0.86) : 1;
      const slopeKnee = clamp(Math.abs(groundPitch) * 0.34 + Math.abs(groundRoll) * 0.22, 0, 0.24) * (1 - air);
      const relaxedWeight = idle * (1 - legCycle);
      for (const side of ["L", "R"]) {
        const sign = side === "L" ? 1 : -1;
        const swing = sign * beat;
        const recovery = Math.max(0, sign * sin(gaitPhase - 0.86));
        const slopeSideKnee = clamp(sign * groundRoll * 0.28, 0, 0.18) * (1 - air);

        // Relaxed contrapposto leg pose at rest: subtle weight shift, both boots firmly planted!
        const isRelaxedLeg = clamp(-sign * stanceShift, 0, 1);
        const idleKnee = relaxedWeight * (0.04 + 0.09 * isRelaxedLeg);
        const idleHipPitch = relaxedWeight * (-0.045 * isRelaxedLeg + 0.02 * (1 - isRelaxedLeg));
        const idleHipRoll = -sign * relaxedWeight * (0.02 + 0.022 * isRelaxedLeg);

        const knee =
          idleKnee +
          legCycle * (0.1 + (0.42 + 0.76 * strideBlend) * recovery) +
          air * (side === "L" ? 0.94 : 0.54) +
          0.32 * Math.max(0, landBounce) +
          0.16 * settleLean +
          slopeKnee +
          slopeSideKnee;
        const actionLegPitch =
          type === "throw" || type === "cheer" || type === "ko"
            ? side === "L"
              ? actionFrontLeg
              : actionBackLeg
            : 0;
        turn(
          "leg" + side,
          idleHipPitch +
            swing * stride -
            0.42 * knee -
            pitch * legCycle -
            groundPitch * 0.28 * (1 - air) -
            air * (0.32 - sign * 0.27) +
            actionLegPitch,
          sign * relaxedWeight * (0.045 + 0.04 * isRelaxedLeg),
          idleHipRoll,
        );
        turn("shin" + side, clamp(knee, 0, 1.24));

        const actionPitch = side === "L" ? actionArmL : actionArmR;
        // Gentle, natural hanging elbow curve at rest (NO stiff A-pose, NO zombie arms!), deepening into walk/sprint pump
        const idleElbow = relaxedWeight * (0.11 + 0.04 * (side === "R" ? 1 : 0.6) + 0.025 * sin(phase + sign));
        const walkBend = legCycle * (0.34 + 0.68 * strideBlend + 0.22 * swing) + air * 0.53;
        const bend = idleElbow + walkBend;
        const elbow = side === "R" ? bend * reach + throwBend : bend;
        // Relaxed shoulder hang: -sign * armDrop lowers both armL and armR cleanly down beside the torso!
        const armDrop = lerp(restArmOut * 0.80, restArmOut * 0.68, legCycle) * (1 - air * 0.65);
        const idleArmPitch =
          relaxedWeight *
          (0.025 - 0.025 * isRelaxedLeg + 0.022 * sin(phase - 0.4 + sign * 0.6));
        const armRoll =
          -sign * armDrop +
          sign * (0.018 * breathShoulder + 0.03 * fidgetStretch + 0.26 * air);
        turn(
          "arm" + side,
          idleArmPitch + (-swing * pump + 0.34 * walkBend) * reach + actionPitch + 0.03 * follow,
          0,
          armRoll,
        );
        turn(
          "forearm" + side,
          -clamp(elbow, 0, 1.42),
          0,
          -sign * relaxedWeight * 0.06,
        );
      }
    } else if (hasBone("armL") && hasBone("armR")) {
      // Biped Wildlings (Twigkin, Dewshell, Voltkit, Pebblit): relax arms cleanly inward from A-pose!
      const armSwing = legCycle * (0.76 + 0.3 * gallop) * beat;
      const relaxIn = 0.22 * (1 - air * 0.7);
      const idleAsymL = idle * (-0.09 + 0.05 * sin(phase + 0.4) - 0.08 * Math.max(0, stanceShift));
      const idleAsymR = idle * (-0.09 + 0.05 * sin(phase - 0.8) - 0.08 * Math.max(0, -stanceShift));
      turn(
        "armL",
        idleAsymL - armSwing + actionArmL + 0.07 * follow,
        0,
        -relaxIn + 0.038 * breathShoulder + 0.09 * legCycle + 0.14 * fidgetStretch,
      );
      turn(
        "armR",
        idleAsymR + armSwing + actionArmR + 0.07 * follow,
        0,
        relaxIn - 0.038 * breathShoulder - 0.09 * legCycle - 0.14 * fidgetStretch,
      );
    }

    // Quadruped individual 4-paw terrain sampling for flush slope leg articulation & paw shadows
    if (isQuad && currentMood !== "slateStudio" && !airborne) {
      const aYaw = anchor.rotation.y;
      const fwdX = Math.sin(aYaw);
      const fwdZ = Math.cos(aYaw);
      const rightX = Math.cos(aYaw);
      const rightZ = -Math.sin(aYaw);
      const ax = anchor.position.x;
      const ay = anchor.position.y;
      const az = anchor.position.z;
      const frontSpan = targetHeight * 0.3;
      const hindSpan = targetHeight * 0.31;
      const halfWidth = targetHeight * 0.16;

      const dFL = clamp(
        terrainHeight(ax + fwdX * frontSpan + rightX * halfWidth, az + fwdZ * frontSpan + rightZ * halfWidth) - ay,
        -0.34,
        0.34,
      );
      const dFR = clamp(
        terrainHeight(ax + fwdX * frontSpan - rightX * halfWidth, az + fwdZ * frontSpan - rightZ * halfWidth) - ay,
        -0.34,
        0.34,
      );
      const dBL = clamp(
        terrainHeight(ax - fwdX * hindSpan + rightX * halfWidth, az - fwdZ * hindSpan + rightZ * halfWidth) - ay,
        -0.34,
        0.34,
      );
      const dBR = clamp(
        terrainHeight(ax - fwdX * hindSpan - rightX * halfWidth, az - fwdZ * hindSpan - rightZ * halfWidth) - ay,
        -0.34,
        0.34,
      );

      pawOffFL = damp(pawOffFL, clamp(dFL * 0.68, -0.26, 0.26), 14, dt);
      pawOffFR = damp(pawOffFR, clamp(dFR * 0.68, -0.26, 0.26), 14, dt);
      pawOffBL = damp(pawOffBL, clamp(-dBL * 0.62, -0.24, 0.24), 14, dt);
      pawOffBR = damp(pawOffBR, clamp(-dBR * 0.62, -0.24, 0.24), 14, dt);

      pawYFL = damp(pawYFL, dFL, 15, dt);
      pawYFR = damp(pawYFR, dFR, 15, dt);
      pawYBL = damp(pawYBL, dBL, 15, dt);
      pawYBR = damp(pawYBR, dBR, 15, dt);

      const fAvg = (dFL + dFR) * 0.5;
      const hAvg = (dBL + dBR) * 0.5;
      frontPairRoll = damp(
        frontPairRoll,
        clamp(Math.atan2(dFR - dFL, Math.max(0.1, halfWidth * 2)), -0.42, 0.42),
        14,
        dt,
      );
      hindPairRoll = damp(
        hindPairRoll,
        clamp(Math.atan2(dBR - dBL, Math.max(0.1, halfWidth * 2)), -0.42, 0.42),
        14,
        dt,
      );
      pairGroundPitch = damp(
        pairGroundPitch,
        clamp(-Math.atan2(fAvg - hAvg, Math.max(0.2, frontSpan + hindSpan)), -0.45, 0.45),
        14,
        dt,
      );
    } else if (isQuad) {
      pawOffFL = damp(pawOffFL, 0, 14, dt);
      pawOffFR = damp(pawOffFR, 0, 14, dt);
      pawOffBL = damp(pawOffBL, 0, 14, dt);
      pawOffBR = damp(pawOffBR, 0, 14, dt);
      pawYFL = damp(pawYFL, 0, 14, dt);
      pawYFR = damp(pawYFR, 0, 14, dt);
      pawYBL = damp(pawYBL, 0, 14, dt);
      pawYBR = damp(pawYBR, 0, 14, dt);
      frontPairRoll = damp(frontPairRoll, 0, 14, dt);
      hindPairRoll = damp(hindPairRoll, 0, 14, dt);
      pairGroundPitch = damp(pairGroundPitch, 0, 14, dt);
    }

    // Quadruped legs (legFL/FR/BL/BR) + natural idle paw stagger + expressive stride!
    if (hasBone("legFL") && hasBone("legFR") && hasBone("legBL") && hasBone("legBR")) {
      const swing = 0.74 * (0.3 + 0.7 * strideBlend);
      const grounded = 1 - air;
      const idleRest = idle * (1 - legCycle) * (1 - battleStance * 0.65);
      // Natural asymmetric idle stance so quadrupeds don't look like frozen toy statues
      const idleFL = idleRest * (-0.11 * Math.max(0, stanceShift) + 0.04 * Math.max(0, -stanceShift) - 0.12 * fidgetStretch);
      const idleFR = idleRest * (-0.11 * Math.max(0, -stanceShift) + 0.04 * Math.max(0, stanceShift) - 0.12 * fidgetStretch);
      const idleBL = idleRest * (0.08 * Math.max(0, stanceShift) + 0.09 * fidgetStretch);
      const idleBR = idleRest * (0.08 * Math.max(0, -stanceShift) + 0.09 * fidgetStretch);
      // Front legs brace downhill & lift slightly uphill; hind legs drive uphill & tuck slightly downhill
      const slopeFront = -groundPitch * 0.42 * grounded;
      const slopeBack = -groundPitch * 0.34 * grounded;
      const slopeRollL = clamp(groundRoll * 0.34, -0.22, 0.22) * grounded;
      const slopeRollR = -slopeRollL;
      const battleFrontBrace = battleStance * 0.11;
      const battleBackBrace = -battleStance * 0.09;
      const fL = idleFL + cos(gaitPhase) * swing * legCycle + air * -0.45 + actionFrontLeg + slopeFront + pawOffFL * grounded + battleFrontBrace;
      const fR = idleFR + cos(gaitPhase + lerp(PI, 0.45, gallop)) * swing * legCycle + air * -0.35 + actionFrontLeg + slopeFront + pawOffFR * grounded + battleFrontBrace;
      const bL = idleBL + cos(gaitPhase + PI) * swing * legCycle + air * 0.42 + actionBackLeg + slopeBack + pawOffBL * grounded + battleBackBrace;
      const bR = idleBR + cos(gaitPhase + lerp(0, PI - 0.45, gallop)) * swing * legCycle + air * 0.38 + actionBackLeg + slopeBack + pawOffBR * grounded + battleBackBrace;
      turn("legFL", fL, 0, slopeRollL);
      turn("legFR", fR, 0, slopeRollR);
      turn("legBL", bL, 0, slopeRollL * 0.85);
      turn("legBR", bR, 0, slopeRollR * 0.85);
    }

    // Biped legs (legL/legR for Twigkin, Dewshell, Voltkit, Pebblit, Puffowl) + natural idle stagger!
    if (!articulated && hasBone("legL") && hasBone("legR")) {
      const swing = (rig === "tamer" ? 0.78 : 0.64) * (0.28 + 0.72 * strideBlend);
      const grounded = 1 - air;
      const idleRest = idle * (1 - legCycle);
      const slopeLeg = -groundPitch * 0.36 * grounded;
      const sideRoll = clamp(groundRoll * 0.26, -0.18, 0.18) * grounded;
      const idleStaggerL = idleRest * (-0.08 * Math.max(0, stanceShift) + 0.03);
      const idleStaggerR = idleRest * (-0.08 * Math.max(0, -stanceShift) + 0.03);
      const battleStaggerL = battleStance * (1 - legCycle) * -0.1;
      const battleStaggerR = battleStance * (1 - legCycle) * 0.1;
      const stagger = cur?.closeStrike?.kind === "bite"
        ? -0.72 * pulse(cur.closeStrike.age, 0.62, 0.757, 0.912) + 0.43 * pulse(cur.closeStrike.age, 0.857, 0.958, 1.076)
        : cur?.closeStrike?.kind === "scratch"
          ? 0.54 * pulse(cur.closeStrike.age, 0.69, 0.81, 1.03)
          : cur?.closeStrike || cur?.bodySlam || cur?.hornRam || cur?.rangedStrike
            ? actionFrontLeg * 0.65
            : cur?.tackle
              ? 0.84 * pulse(cur.age, 0.005, 0.091, 0.21) - 0.66 * pulse(cur.age, 0.13, 0.237, 0.37)
                + 0.27 * pulse(cur.age, 0.3, 0.4, 0.59)
              : 0;
      const bipedActionL =
        type === "cheer" || type === "ko" ? actionFrontLeg : 0;
      const bipedActionR =
        type === "cheer" || type === "ko" ? actionBackLeg : 0;
      turn("legL", idleStaggerL + battleStaggerL + beat * swing * legCycle + air * 0.28 + slopeLeg + stagger + bipedActionL, 0, sideRoll + 0.16 * Math.abs(stagger));
      turn("legR", idleStaggerR + battleStaggerR - beat * swing * legCycle + air * -0.22 + slopeLeg - stagger + bipedActionR, 0, -sideRoll - 0.12 * Math.abs(stagger));
    }

    // Fire action trigger callback, ranged cues, blur, and shared-clock completion
    if (cur) {
      if (cur.type === "cast" && cur.rangedStrike && cur.rangedProfile) {
        const rStrike = cur.rangedStrike;
        const rProf = cur.rangedProfile;
        const rAge = rStrike.age;

        for (let i = 0; i < rProf.foleyCues.length; i++) {
          const bit = 1 << i;
          if ((cur.rangedFoleyFlags & bit) === 0 && rAge >= rProf.foleyCues[i].time) {
            cur.rangedFoleyFlags |= bit;
            const cue = rProf.foleyCues[i];
            cur.onRangedFoley?.(cue.phase, cue.beat, cue.intensity);
          }
        }

        for (let i = 0; i < rProf.stepCues.length; i++) {
          const bit = 1 << i;
          if ((cur.rangedStepFlags & bit) === 0 && rAge >= rProf.stepCues[i].time) {
            cur.rangedStepFlags |= bit;
            const cue = rProf.stepCues[i];
            cur.onRangedStep?.(cue.target, cue.intensity, cue.kind);
          }
        }

        if (!rStrike.releaseFired && rAge >= rProf.releaseAt) {
          rStrike.releaseFired = true;
          if (cur.onTrigger) {
            const cb = cur.onTrigger;
            cur.onTrigger = undefined;
            cb();
          }
        }

        if (rProf.subBeats) {
          for (let i = 0; i < rProf.subBeats.length; i++) {
            const bit = 1 << i;
            if ((cur.rangedSubBeatFlags & bit) === 0 && rAge >= rProf.subBeats[i]) {
              cur.rangedSubBeatFlags |= bit;
              cur.onRangedSubBeat?.(i);
            }
          }
        }

        if (!rStrike.impactFired && rAge >= rProf.impactAt) {
          rStrike.impactFired = true;
        }

        if (action === cur) {
          const blur = rProf.blur(rAge);
          cur.onMotionBlur?.(blur.strength, blur.dirX, blur.dirY, blur.radial);
        }

        if (t >= 1 && action === cur) {
          cur.onMotionBlur?.(0, 0, 0, 0);
          action = null;
          rStrike.finish();
        }
      } else if (cur.type === "ko") {
        for (let i = 0; i < KO_FOLEY_CUES.length; i++) {
          const bit = 1 << i;
          if ((cur.koFoleyFlags & bit) === 0 && cur.age >= KO_FOLEY_CUES[i].time) {
            cur.koFoleyFlags |= bit;
            const cue = KO_FOLEY_CUES[i];
            cur.onKoFoley?.(cue.phase, cue.intensity);
          }
        }
        for (let i = 0; i < KO_STEP_CUES.length; i++) {
          const bit = 1 << i;
          if ((cur.koStepFlags & bit) === 0 && cur.age >= KO_STEP_CUES[i].time) {
            cur.koStepFlags |= bit;
            const cue = KO_STEP_CUES[i];
            const stepKind: MeleeStepKind = cue.kind === "stagger" ? "stride" : "skid";
            cur.onKoStep?.(cue.intensity, stepKind);
          }
        }
        if (action === cur) {
          const blur = koBlur(cur.age);
          cur.onMotionBlur?.(blur.strength, blur.dirX, blur.dirY, blur.radial);
        }
        if (cur.age >= cur.dur && action === cur) {
          cur.onMotionBlur?.(0, 0, 0, 0);
          fainted = true;
          koVisScale = 0;
          action = null;
          cur.koSequence?.finish();
        }
      } else if (cur.type === "cheer") {
        const defaultCheerDur = rig === "tamer" ? VICTORY_TAMER_END : VICTORY_END;
        const canonicalAge =
          cur.dur > 0 ? (cur.age / cur.dur) * defaultCheerDur : cur.age;
        for (let i = 0; i < VICTORY_FOLEY_CUES.length; i++) {
          const bit = 1 << i;
          if (
            (cur.victoryFoleyFlags & bit) === 0 &&
            canonicalAge >= VICTORY_FOLEY_CUES[i].time
          ) {
            cur.victoryFoleyFlags |= bit;
            const cue = VICTORY_FOLEY_CUES[i];
            cur.onVictoryFoley?.(cue.phase, cue.intensity);
          }
        }
        for (let i = 0; i < VICTORY_STEP_CUES.length; i++) {
          const bit = 1 << i;
          if (
            (cur.victoryStepFlags & bit) === 0 &&
            canonicalAge >= VICTORY_STEP_CUES[i].time
          ) {
            cur.victoryStepFlags |= bit;
            const cue = VICTORY_STEP_CUES[i];
            const stepKind: MeleeStepKind =
              cue.kind === "launch"
                ? "launch"
                : cue.kind === "land"
                  ? "skid"
                  : "stride";
            cur.onVictoryStep?.(cue.intensity, stepKind);
          }
        }
        cur.onVictoryBloom?.(victoryBloomPulse(canonicalAge));
        if (cur.onTrigger && t >= cur.triggerAt) {
          const cb = cur.onTrigger;
          cur.onTrigger = undefined;
          cb();
        }
        if (t >= 1 && action === cur) {
          cur.onVictoryBloom?.(0);
          action = null;
        }
      } else {
        if (cur.onTrigger && t >= cur.triggerAt) {
          const cb = cur.onTrigger;
          cur.onTrigger = undefined;
          cb();
        }
        if (t >= 1 && action === cur) {
          action = null;
        }
      }
    }

    updateAppearance(
      dt,
      elapsed,
      jumpHeight,
      airborne,
      legCycle,
      Math.max(landBounce, actionLandBounce),
      settleLean,
      capturePoseY,
      capturePoseSx,
      capturePoseSy,
      capturePoseSz,
    );
  }

  function updateAppearance(
    dt: number, elapsed: number, jumpHeight: number, airborne: boolean,
    legCycle: number, landBounce: number, settleLean: number,
    capturePoseY = 0, capturePoseSx = 1, capturePoseSy = 1, capturePoseSz = 1,
  ) {
    const blinkClosed = lastBlinkClosed;
    flashTimer = Math.max(0, flashTimer - dt);
    const flash = smoothstep(flashTimer, 0, flashRecovery) ** 2;
    flashStrength.value =
      (action?.closeStrike
        ? 0.36
        : action?.tackle || action?.bodySlam || action?.hornRam
          ? 0.48
          : 1) * flash;
    // Lively emissive pulse & brief natural blink dip (zero dynamic scene PointLights!)
    for (const em of emissiveMaterials) {
      em.mat.emissiveIntensity =
        em.baseIntensity * (1 - 0.26 * blinkClosed + 0.06 * sin(elapsed * 4.8 + lifeSeed));
    }
    for (const emesh of eyeMeshes) {
      emesh.mesh.scale.y = emesh.baseScaleY * (1 - 0.9 * blinkClosed);
    }

    // Combined visibility scale from KO recall & Capture Orb absorption/breakout
    const activeKoVis = fainted ? 0 : koVisScale;
    const totalVisScale = clamp(activeKoVis * (1 - capturedState), 0, 1);
    const effectiveHideState = clamp(1 - totalVisScale, 0, 1);

    // Update zero-protrusion shader eyelid closure & flush cornea catchlight shimmer directly on face mesh!
    blinkUniform.value = blinkClosed;
    const glintAlive =
      (0.9 + 0.1 * sin(elapsed * 4.2 + lifeSeed * 1.7)) * (effectiveHideState < 0.9 ? 1 : 0);
    glintAliveUniform.value = glintAlive;

    motionRoot.visible = totalVisScale >= 0.02;
    motionRoot.scale.multiplyScalar(Math.max(0.001, totalVisScale));

    // Dynamic grounded contact shadows: track local recoil offsets, volume squash/stretch,
    // high-altitude softening/contraction, and touchdown pulse without underground clipping.
    const pawBoost = currentMood === "sunlitMeadow" ? 0.90 : 0.84;
    const dynShadow = computeDynamicContactShadow({
      poseX,
      poseY: poseY + capturePoseY,
      poseZ,
      poseSx: poseSx * capturePoseSx,
      poseSy: poseSy * capturePoseSy,
      poseSz: poseSz * capturePoseSz,
      jumpHeight,
      air,
      landBounce,
      settleLean,
      capturedState: effectiveHideState,
      moodShadowOpacity,
      shadowBaseW,
      shadowBaseD,
      pawBoost,
    });

    let offsetTerrainDelta = 0;
    if (currentMood !== "slateStudio" && Math.hypot(poseX, poseZ) > 0.04) {
      const aYaw = anchor.rotation.y;
      const sinY = sin(aYaw);
      const cosY = cos(aYaw);
      const worldShadowX = anchor.position.x + poseX * cosY + poseZ * sinY;
      const worldShadowZ = anchor.position.z - poseX * sinY + poseZ * cosY;
      const baseGroundY = anchor.position.y - Math.max(0, jumpHeight);
      const sampleGroundY = terrainHeight(worldShadowX, worldShadowZ);
      if (Number.isFinite(sampleGroundY) && Number.isFinite(baseGroundY)) {
        offsetTerrainDelta = clamp(sampleGroundY - baseGroundY, -0.35, 0.45);
      }
    }

    penumbraShadow.position.set(
      dynShadow.penumbraX,
      dynShadow.penumbraY + offsetTerrainDelta,
      dynShadow.penumbraZ,
    );
    penumbraShadow.rotation.set(groundPitch * 0.85, 0, groundRoll * 0.85);
    penumbraShadow.scale.set(dynShadow.penumbraScaleX, 1, dynShadow.penumbraScaleZ);
    penumbraMat.opacity = dynShadow.penumbraOpacity;
    penumbraShadow.visible = penumbraMat.opacity > 0.015;

    umbraShadow.position.set(
      dynShadow.umbraX,
      dynShadow.umbraY + offsetTerrainDelta,
      dynShadow.umbraZ,
    );
    umbraShadow.rotation.set(groundPitch * 0.88, 0, groundRoll * 0.88);
    umbraShadow.scale.set(dynShadow.umbraScaleX, 1, dynShadow.umbraScaleZ);
    umbraMat.opacity = dynShadow.umbraOpacity;
    umbraShadow.visible = umbraMat.opacity > 0.015;

    if (pawShadowFL && pawShadowFR && pawShadowBL && pawShadowBR && pawShadowMat) {
      const strideFL = 0.08 * cos(gaitPhase) * legCycle;
      const strideFR = 0.08 * cos(gaitPhase + lerp(PI, 0.45, gallop)) * legCycle;
      const strideBL = 0.08 * cos(gaitPhase + PI) * legCycle;
      const strideBR = 0.08 * cos(gaitPhase + lerp(0, PI - 0.45, gallop)) * legCycle;
      const frontSpan = targetHeight * 0.30;
      const hindSpan = targetHeight * 0.31;
      const halfW = targetHeight * 0.16;
      const useLocalSlope = currentMood !== "slateStudio" && !airborne;
      const fPitch = useLocalSlope ? pairGroundPitch * 0.92 : groundPitch * 0.9;
      const fRoll = useLocalSlope ? frontPairRoll : groundRoll * 0.9;
      const hRoll = useLocalSlope ? hindPairRoll : groundRoll * 0.9;
      const safeJump = Math.max(0, jumpHeight);

      pawShadowFL.position.set(
        dynShadow.pawOffsetX + halfW,
        (useLocalSlope ? pawYFL : 0) + offsetTerrainDelta + 0.022 - safeJump,
        dynShadow.pawOffsetZ + frontSpan + strideFL,
      );
      pawShadowFL.rotation.set(fPitch, 0, fRoll);
      pawShadowFL.scale.set(dynShadow.pawScaleW, 1, dynShadow.pawScaleDF);

      pawShadowFR.position.set(
        dynShadow.pawOffsetX - halfW,
        (useLocalSlope ? pawYFR : 0) + offsetTerrainDelta + 0.022 - safeJump,
        dynShadow.pawOffsetZ + frontSpan + strideFR,
      );
      pawShadowFR.rotation.set(fPitch, 0, fRoll);
      pawShadowFR.scale.set(dynShadow.pawScaleW, 1, dynShadow.pawScaleDF);

      pawShadowBL.position.set(
        dynShadow.pawOffsetX + halfW,
        (useLocalSlope ? pawYBL : 0) + offsetTerrainDelta + 0.022 - safeJump,
        dynShadow.pawOffsetZ - hindSpan + strideBL,
      );
      pawShadowBL.rotation.set(fPitch, 0, hRoll);
      pawShadowBL.scale.set(dynShadow.pawScaleW * 1.04, 1, dynShadow.pawScaleDB);

      pawShadowBR.position.set(
        dynShadow.pawOffsetX - halfW,
        (useLocalSlope ? pawYBR : 0) + offsetTerrainDelta + 0.022 - safeJump,
        dynShadow.pawOffsetZ - hindSpan + strideBR,
      );
      pawShadowBR.rotation.set(fPitch, 0, hRoll);
      pawShadowBR.scale.set(dynShadow.pawScaleW * 1.04, 1, dynShadow.pawScaleDB);

      pawShadowMat.opacity = dynShadow.pawOpacity;
      const showPaws = pawShadowMat.opacity > 0.02;
      pawShadowFL.visible = showPaws;
      pawShadowFR.visible = showPaws;
      pawShadowBL.visible = showPaws;
      pawShadowBR.visible = showPaws;
    }

    // Selection/aim ring pulse
    highlightAlpha = damp(highlightAlpha, highlightTarget, 10, dt);
    highlightRing.visible = highlightAlpha > 0.02;
    highlightRing.position.y = 0.04 - jumpHeight;
    ringMat.opacity = highlightAlpha * (0.55 + 0.25 * sin(elapsed * 5.2));
    const ringScale = 1 + 0.07 * sin(elapsed * 4.0);
    highlightRing.scale.set(ringScale, ringScale, 1);
  }

  function consumeStep(): boolean {
    if (!stepPending) return false;
    stepPending = false;
    return true;
  }

  function dispose() {
    cancelMelee();
    for (const m of clonedMaterials) m.dispose();
    contactShadowGeo.dispose();
    penumbraMat.dispose();
    umbraMat.dispose();
    pawShadowMat?.dispose();
    ringGeo.dispose();
    ringMat.dispose();
  }

  return {
    anchor,
    motionRoot,
    rigKind: rig,
    targetHeight,
    contactRadius,
    setLocomotion,
    setMood,
    playAction,
    playMeleeStrike,
    cancelMelee,
    isMeleeActive,
    setCaptured,
    resetFaint,
    setCloakAccent,
    setHighlight,
    setBlinkForQa,
    getBlinkDebugState,
    getWorldCenter,
    getCastOrigin,
    consumeStep,
    update,
    dispose,
  };
}
