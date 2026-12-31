import * as THREE from "three";
import { MONSTER_SPECIES, type MonsterElement, type MonsterMove, type MonsterSpeciesId } from "@institute/shared";
import { createStylizedEnvMap } from "./PainterlyTextures";
import { createPostProcess } from "./PostProcess";
import { createValleyWorld, terrainHeight, type WorldMood } from "./ValleyWorld";
import {
  castStyleForVfx,
  createCreatureActor,
  hitStyleForVfx,
  massForSpecies,
  type CreatureActor,
} from "./CreatureActor";
import { createElementalVfx, rangedSpellLightSpec, type ElementalVfxSystem } from "./ElementalVfx";
import { paletteForElement, type MeleeKind } from "./MoveChoreography";
import { isRangedSpellKind } from "./RangedStrike";
import { createRangedStrike } from "./RangedRegistry";
import { TACKLE_HIT, TackleRecovery } from "./Tackle";
import { BODY_SLAM_CUES, BODY_SLAM_END, BODY_SLAM_HIT, BodySlamRecovery } from "./BodySlam";
import { HORN_RAM_CUES, HORN_RAM_END, HORN_RAM_HIT, HornRamRecovery } from "./HornRam";
import { POUNCE_CUES, POUNCE_END, POUNCE_HIT } from "./Pounce";
import { QUICK_DASH_END, QUICK_DASH_FOLEY, QUICK_DASH_HIT } from "./QuickDash";
import { PECK_END, PECK_FOLEY, PECK_HIT, PECK_JAB1, PECK_JAB2 } from "./Peck";
import { TAIL_WHIP_END, TAIL_WHIP_FOLEY, TAIL_WHIP_HIT } from "./TailWhip";
import { UPPERCUT_CUES, UPPERCUT_END, UPPERCUT_HIT } from "./Uppercut";
import { closeStrikeFor } from "./CloseStrike";
import { TAMER_THROW_END, TAMER_THROW_RELEASE } from "./CaptureChoreography";
import { KoFaintSequence } from "./KoFaint";
import {
  renderShowcaseAudioWav,
  type MeleeAudioPhase,
  type MeleeCueOptions,
  type ReverbZone,
  type ShowcaseAudioEvent,
} from "./SoundEngine";

export type ShowcaseMeleeKind =
  | "quick_dash"
  | "peck"
  | "tail_whip"
  | "body_slam"
  | "horn_ram"
  | "pounce"
  | "uppercut"
  | "tackle";

export interface ShowcaseMeleeSpec {
  kind: ShowcaseMeleeKind;
  label: string;
  caster: MonsterSpeciesId;
  target: MonsterSpeciesId;
  element: MonsterElement;
  hitStyle: "push" | "crush" | "snap" | "channel";
}

export const SHOWCASE_MELEE_SPECS: Record<ShowcaseMeleeKind, ShowcaseMeleeSpec> = {
  quick_dash: {
    kind: "quick_dash",
    label: "Quick Dash",
    caster: "voltkit",
    target: "dewshell",
    element: "electric",
    hitStyle: "snap",
  },
  peck: {
    kind: "peck",
    label: "Peck",
    caster: "puffowl",
    target: "twigkin",
    element: "flying",
    hitStyle: "snap",
  },
  tail_whip: {
    kind: "tail_whip",
    label: "Tail Whip",
    caster: "emberfox",
    target: "twigkin",
    element: "fire",
    hitStyle: "snap",
  },
  body_slam: {
    kind: "body_slam",
    label: "Body Slam",
    caster: "pebblit",
    target: "twigkin",
    element: "rock",
    hitStyle: "crush",
  },
  horn_ram: {
    kind: "horn_ram",
    label: "Horn Ram",
    caster: "briarstag",
    target: "voltkit",
    element: "grass",
    hitStyle: "push",
  },
  pounce: {
    kind: "pounce",
    label: "Pounce",
    caster: "emberfox",
    target: "twigkin",
    element: "fire",
    hitStyle: "crush",
  },
  uppercut: {
    kind: "uppercut",
    label: "Uppercut",
    caster: "gritclaw",
    target: "pebblit",
    element: "fighting",
    hitStyle: "snap",
  },
  tackle: {
    kind: "tackle",
    label: "Tackle",
    caster: "dewshell",
    target: "twigkin",
    element: "normal",
    hitStyle: "push",
  },
};

const SHOWCASE_MELEE_ORDER: ShowcaseMeleeKind[] = [
  "quick_dash",
  "peck",
  "tail_whip",
  "body_slam",
  "horn_ram",
  "pounce",
  "uppercut",
  "tackle",
];

const VFX_CASTERS: Record<MonsterMove["vfx"], { caster: MonsterSpeciesId; target: MonsterSpeciesId }> = {
  tackle: { caster: "twigkin", target: "voltkit" },
  scratch: { caster: "emberfox", target: "twigkin" },
  quick_dash: { caster: "voltkit", target: "dewshell" },
  fireball: { caster: "emberfox", target: "twigkin" },
  fireburst: { caster: "emberfox", target: "pebblit" },
  vines: { caster: "twigkin", target: "voltkit" },
  leafstorm: { caster: "twigkin", target: "dewshell" },
  bubble: { caster: "dewshell", target: "emberfox" },
  wave: { caster: "dewshell", target: "pebblit" },
  lightning: { caster: "voltkit", target: "dewshell" },
  sparkburst: { caster: "voltkit", target: "puffowl" },
  shards: { caster: "pebblit", target: "voltkit" },
  crystalburst: { caster: "pebblit", target: "emberfox" },
  frost: { caster: "snowdle", target: "emberfox" },
  iceburst: { caster: "borealux", target: "twigkin" },
  gust: { caster: "puffowl", target: "twigkin" },
  windburst: { caster: "puffowl", target: "voltkit" },
  starlight_horn: { caster: "briarstag", target: "voltkit" },
  starlight: { caster: "briarstag", target: "pebblit" },
  dragonbreath: { caster: "aetherion", target: "celestallion" },
  cometburst: { caster: "solarex", target: "astravern" },
};

export interface ShowcaseAudioRequestOptions {
  preOffsetSec?: number;
  durationSec?: number;
  legacyDry?: boolean;
  reverbZone?: ReverbZone;
}

export type CeremonyKind =
  | "capture_catch"
  | "capture_breakout"
  | "ko_wild"
  | "victory";

export interface VfxLabHandle {
  prepareSpell: (vfx: MonsterMove["vfx"]) => Promise<void>;
  triggerAndStepTo: (vfx: MonsterMove["vfx"], targetSec: number) => void;
  stepTo: (targetSec: number) => void;
  stepBy: (dtSec: number) => void;
  prepareMeleeShowcase: (kind: ShowcaseMeleeKind) => Promise<ShowcaseMeleeSpec>;
  triggerMeleeShowcase: (kind: ShowcaseMeleeKind, targetSec?: number) => void;
  renderMeleeShowcaseAudioWav: (
    kind: ShowcaseMeleeKind,
    preOffsetOrOpts?: number | ShowcaseAudioRequestOptions,
    durationSec?: number,
    opts?: ShowcaseAudioRequestOptions,
  ) => Promise<string>;
  getRecordedShowcaseAudioEvents: () => ShowcaseAudioEvent[];
  isMeleeShowcaseActive: () => boolean;
  listShowcaseMelees: () => ShowcaseMeleeSpec[];
  prepareCeremony: (kind: CeremonyKind) => Promise<void>;
  triggerCeremonyAndStepTo: (kind: CeremonyKind, targetSec: number) => void;
  prepareTamerRun: () => Promise<void>;
  stepTamerRun: (dtSec: number, speed?: number, airborne?: boolean, jumpVel?: number) => void;
  listVfx: () => MonsterMove["vfx"][];
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function defaultShowcaseAudioTimeline(kind: ShowcaseMeleeKind): {
  durationSec: number;
  events: ShowcaseAudioEvent[];
} {
  switch (kind) {
    case "quick_dash":
      return {
        durationSec: QUICK_DASH_END + 0.5,
        events: [
          { time: 0.02, kind, phase: "anticipation", opts: { intensity: 0.85 } },
          { time: QUICK_DASH_FOLEY.launch, kind, phase: "whoosh", opts: { intensity: 1.0 } },
          { time: QUICK_DASH_HIT, kind, phase: "impact", opts: { heavy: true } },
          { time: QUICK_DASH_FOLEY.driftSkid1, kind, phase: "skid", opts: { intensity: 0.92 } },
          { time: QUICK_DASH_FOLEY.returnPush, kind, phase: "whoosh", opts: { intensity: 0.72 } },
          { time: QUICK_DASH_FOLEY.plant, kind, phase: "step", opts: { intensity: 0.65 } },
        ],
      };
    case "peck":
      return {
        durationSec: PECK_END + 0.5,
        events: [
          { time: 0.02, kind, phase: "anticipation", opts: { intensity: 0.8 } },
          { time: PECK_FOLEY.launch, kind, phase: "whoosh", opts: { intensity: 0.88 } },
          { time: PECK_FOLEY.checkSkid, kind, phase: "skid", opts: { intensity: 0.78 } },
          { time: PECK_JAB1, kind, phase: "subhit", opts: { beat: 1 } },
          { time: PECK_JAB2, kind, phase: "subhit", opts: { beat: 2 } },
          { time: PECK_FOLEY.windupHold, kind, phase: "anticipation", opts: { intensity: 0.75 } },
          { time: PECK_FOLEY.finisherStep, kind, phase: "whoosh", opts: { intensity: 0.95 } },
          { time: PECK_HIT, kind, phase: "impact", opts: { beat: 3, heavy: true } },
          { time: PECK_FOLEY.plant, kind, phase: "step", opts: { intensity: 0.55 } },
        ],
      };
    case "tail_whip":
      return {
        durationSec: TAIL_WHIP_END + 0.5,
        events: [
          { time: 0.02, kind, phase: "anticipation", opts: { intensity: 0.82 } },
          { time: TAIL_WHIP_FOLEY.pivotSkid, kind, phase: "skid", opts: { intensity: 0.82 } },
          { time: TAIL_WHIP_FOLEY.spinStart, kind, phase: "whoosh", opts: { intensity: 1.0 } },
          { time: TAIL_WHIP_HIT, kind, phase: "impact", opts: { heavy: true } },
          { time: TAIL_WHIP_FOLEY.brakeSkid, kind, phase: "skid", opts: { intensity: 0.88 } },
          { time: TAIL_WHIP_FOLEY.plant, kind, phase: "step", opts: { intensity: 0.55 } },
        ],
      };
    case "body_slam":
      return {
        durationSec: BODY_SLAM_END + 0.5,
        events: [
          { time: 0.02, kind, phase: "anticipation", opts: { intensity: 0.9 } },
          { time: BODY_SLAM_CUES.vaultLaunch, kind, phase: "whoosh", opts: { intensity: 0.95 } },
          { time: BODY_SLAM_HIT, kind, phase: "impact", opts: { heavy: true } },
          { time: BODY_SLAM_CUES.reboundPlant, kind, phase: "land", opts: { intensity: 0.82 } },
          { time: BODY_SLAM_CUES.step1, kind, phase: "step", opts: { intensity: 0.65 } },
          { time: BODY_SLAM_CUES.finalPlant, kind, phase: "skid", opts: { intensity: 0.64 } },
        ],
      };
    case "horn_ram":
      return {
        durationSec: HORN_RAM_END + 0.5,
        events: [
          { time: HORN_RAM_CUES.scrape1, kind, phase: "scrape", opts: { beat: 1, intensity: 0.85 } },
          { time: HORN_RAM_CUES.scrape2, kind, phase: "scrape", opts: { beat: 2, intensity: 0.95 } },
          { time: HORN_RAM_CUES.chargeLaunch, kind, phase: "whoosh", opts: { intensity: 1.0 } },
          { time: HORN_RAM_HIT, kind, phase: "impact", opts: { heavy: true } },
          { time: HORN_RAM_CUES.brakeSkid, kind, phase: "skid", opts: { intensity: 0.88 } },
          { time: HORN_RAM_CUES.finalPlant, kind, phase: "step", opts: { intensity: 0.6 } },
        ],
      };
    case "pounce":
      return {
        durationSec: POUNCE_END + 0.5,
        events: [
          { time: 0.02, kind, phase: "anticipation", opts: { intensity: 0.82 } },
          { time: POUNCE_CUES.leapLaunch, kind, phase: "whoosh", opts: { intensity: 0.96 } },
          { time: POUNCE_HIT, kind, phase: "impact", opts: { heavy: true } },
          { time: POUNCE_CUES.springKick, kind, phase: "whoosh", opts: { intensity: 0.72 } },
          { time: POUNCE_CUES.landingSkid, kind, phase: "land", opts: { intensity: 0.86 } },
          { time: POUNCE_CUES.finalPlant, kind, phase: "step", opts: { intensity: 0.52 } },
        ],
      };
    case "uppercut":
      return {
        durationSec: UPPERCUT_END + 0.5,
        events: [
          { time: 0.02, kind, phase: "anticipation", opts: { intensity: 0.8 } },
          { time: UPPERCUT_CUES.dipPlant, kind, phase: "skid", opts: { intensity: 0.84 } },
          { time: 0.475, kind, phase: "whoosh", opts: { intensity: 1.0 } },
          { time: UPPERCUT_HIT, kind, phase: "impact", opts: { heavy: true } },
          { time: UPPERCUT_CUES.touchdown, kind, phase: "land", opts: { intensity: 0.82 } },
          { time: UPPERCUT_CUES.finalPlant, kind, phase: "step", opts: { intensity: 0.54 } },
        ],
      };
    case "tackle":
      return {
        durationSec: 2.1,
        events: [
          { time: 0.02, kind, phase: "anticipation", opts: { intensity: 0.85 } },
          { time: 0.16, kind, phase: "whoosh", opts: { intensity: 0.92 } },
          { time: TACKLE_HIT, kind, phase: "impact", opts: { heavy: true } },
          { time: 0.635, kind, phase: "skid", opts: { intensity: 0.72 } },
          { time: 1.51, kind, phase: "step", opts: { intensity: 0.52 } },
        ],
      };
  }
}

export async function startVfxLab(canvas: HTMLCanvasElement): Promise<VfxLabHandle> {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(800, 450, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 800 / 450, 0.15, 160);
  const center = new THREE.Vector3(0, 0, -1.5);
  const camPos = new THREE.Vector3(0.4, 2.75, 5.9);
  const lookAt = new THREE.Vector3(0, 1.05, -1.5);
  camera.position.copy(camPos);
  camera.lookAt(lookAt);

  const world = createValleyWorld(scene);
  const post = createPostProcess(renderer, scene, camera);
  function applyMood(mood: WorldMood) {
    world.setMood(mood);
    world.setEnvironmentMap(createStylizedEnvMap(renderer, mood));
    post.setMood(mood);
  }
  await world.loadProps();
  applyMood("inkwellDusk");

  let shakeAmt = 0;
  let impactPulse = 0;
  let impactTintHex: number | undefined;
  let motionBlurStrength = 0;
  let motionBlurDirX = 0;
  let motionBlurDirY = 0;
  let motionBlurRadial = 0;
  let motionBlurDriven = false;
  let recordedAudioEvents: ShowcaseAudioEvent[] = [];
  let lastShowcaseKind: ShowcaseMeleeKind | null = null;
  const blurBaseTmp = new THREE.Vector3();
  const blurFwdTmp = new THREE.Vector3();
  const blurUpTmp = new THREE.Vector3();
  const vfx: ElementalVfxSystem = createElementalVfx(scene, {
    triggerGrassBlast: (p, s, opts) => world.triggerGrassBlast(p, s, opts),
    stampScorch: (x, z, r) => world.stampScorch(x, z, r),
    stampFrost: (x, z, r) => world.stampFrost(x, z, r),
    stampNature: (x, z, r) => world.stampNature(x, z, r),
    onShake: (a) => {
      shakeAmt = Math.max(shakeAmt, a);
    },
  });
  await vfx.preloadOrb();

  const leftPos = new THREE.Vector3(-2.55, terrainHeight(-2.55, -1.5), -1.5);
  const rightPos = new THREE.Vector3(2.55, terrainHeight(2.55, -1.5), -1.5);
  world.setActorPositions(leftPos, rightPos);

  const actorCache = new Map<MonsterSpeciesId, CreatureActor>();
  async function getActor(id: MonsterSpeciesId): Promise<CreatureActor> {
    let a = actorCache.get(id);
    if (!a) {
      const sp = MONSTER_SPECIES[id];
      a = await createCreatureActor(sp.modelPath, {
        rigKind: sp.rigKind,
        targetHeight: (id === "briarstag" ? 2.05 : 1.45) * sp.scale,
        eyeLightHex: sp.accentHex,
        mass: massForSpecies(id),
      });
      a.anchor.visible = false;
      scene.add(a.anchor);
      actorCache.set(id, a);
    }
    return a;
  }

  let activeCaster: CreatureActor | null = null;
  let activeTarget: CreatureActor | null = null;
  let tamerActor: CreatureActor | null = null;
  let simTime = 0;
  let elapsed = 0;

  function stepFixed(dtTotal: number) {
    const step = 1 / 60;
    let rem = dtTotal;
    while (rem > 0.0001) {
      const d = Math.min(step, rem);
      rem -= d;
      simTime += d;
      elapsed += d;
      motionBlurDriven = false;
      world.update(d, elapsed);
      vfx.update(d);
      activeCaster?.update(d, elapsed, d);
      activeTarget?.update(d, elapsed, d);
      if (tamerActor && tamerActor !== activeCaster && tamerActor !== activeTarget) {
        tamerActor.update(d, elapsed, d);
      }
      if (activeCaster && activeTarget) {
        world.setActorPositions(activeCaster.anchor.position, activeTarget.anchor.position);
      }
      shakeAmt = Math.max(0, shakeAmt - d * 1.4);
      impactPulse = Math.max(0, impactPulse - d * 2.8);
      if (impactPulse <= 0.001) impactTintHex = undefined;
      if (!motionBlurDriven && motionBlurStrength > 0.0005) {
        motionBlurStrength = Math.max(0, motionBlurStrength - d * 12);
        if (motionBlurStrength < 0.001) {
          motionBlurStrength = 0;
          motionBlurRadial = 0;
        }
      }
    }
    post.setImpactPulse(impactPulse, impactTintHex);
    post.setMotionBlur(motionBlurStrength, motionBlurDirX, motionBlurDirY, motionBlurRadial);
    camera.position.set(
      camPos.x + (shakeAmt > 0 ? Math.sin(elapsed * 55) * shakeAmt * 0.25 : 0),
      camPos.y + (shakeAmt > 0 ? Math.cos(elapsed * 48) * shakeAmt * 0.2 : 0),
      camPos.z,
    );
    camera.lookAt(lookAt);
    post.render();
  }

  function applyShowcaseMotionBlur(
    strength: number,
    dirX: number,
    dirY: number,
    radial: number,
  ) {
    if (!Number.isFinite(strength) || strength <= 0.001) {
      motionBlurStrength = 0;
      motionBlurRadial = 0;
      motionBlurDriven = false;
      return;
    }
    blurBaseTmp.copy(leftPos);
    blurBaseTmp.y += 0.6;
    blurFwdTmp.copy(rightPos).sub(leftPos).setY(0).normalize().add(blurBaseTmp);
    blurUpTmp.copy(blurBaseTmp);
    blurUpTmp.y += 1.0;

    blurBaseTmp.project(camera);
    blurFwdTmp.project(camera);
    blurUpTmp.project(camera);

    const fx = blurFwdTmp.x - blurBaseTmp.x;
    const fy = blurFwdTmp.y - blurBaseTmp.y;
    const fLen = Math.hypot(fx, fy) || 1;
    const ux = blurUpTmp.x - blurBaseTmp.x;
    const uy = blurUpTmp.y - blurBaseTmp.y;
    const uLen = Math.hypot(ux, uy) || 1;

    motionBlurStrength = strength;
    motionBlurDirX = (fx / fLen) * dirX + (ux / uLen) * dirY;
    motionBlurDirY = (fy / fLen) * dirX + (uy / uLen) * dirY;
    motionBlurRadial = radial;
    motionBlurDriven = true;
  }

  function spawnShowcaseImpactSmear(
    kind: ShowcaseMeleeKind,
    contactPoint: THREE.Vector3,
    attackerPos: THREE.Vector3,
    colorHex: number,
    flankSign: 1 | -1 = 1,
  ) {
    if (!vfx.spawnMotionSmear) return;
    const fwd = contactPoint.clone().sub(attackerPos).setY(0);
    if (fwd.lengthSq() > 1e-4) fwd.normalize();
    else fwd.set(1, 0, 0);
    const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
    if (kind === "body_slam") {
      vfx.spawnMotionSmear(
        contactPoint.clone().add(new THREE.Vector3(0, 1.35, 0)),
        contactPoint.clone().add(new THREE.Vector3(0, -0.08, 0)),
        colorHex,
        0.34,
      );
    } else if (kind === "uppercut") {
      vfx.spawnMotionSmear(
        contactPoint.clone().add(new THREE.Vector3(0, -0.28, 0)),
        contactPoint.clone().add(new THREE.Vector3(0, 1.05, 0)),
        colorHex,
        0.28,
      );
    } else if (kind === "horn_ram") {
      vfx.spawnMotionSmear(
        contactPoint.clone().addScaledVector(fwd, -0.85).add(new THREE.Vector3(0, -0.1, 0)),
        contactPoint.clone().addScaledVector(fwd, 0.35).add(new THREE.Vector3(0, 0.55, 0)),
        colorHex,
        0.3,
      );
    } else if (kind === "tail_whip") {
      vfx.spawnMotionSmear(
        contactPoint.clone().addScaledVector(right, -flankSign * 0.72),
        contactPoint.clone().addScaledVector(right, flankSign * 0.78),
        colorHex,
        0.24,
      );
    } else if (kind === "quick_dash") {
      vfx.spawnMotionSmear(
        contactPoint.clone().addScaledVector(fwd, -0.95),
        contactPoint.clone().addScaledVector(fwd, 0.85),
        colorHex,
        0.22,
      );
    } else if (kind === "pounce") {
      vfx.spawnMotionSmear(
        contactPoint.clone().addScaledVector(fwd, -0.75).add(new THREE.Vector3(0, 0.78, 0)),
        contactPoint.clone().add(new THREE.Vector3(0, -0.04, 0)),
        colorHex,
        0.26,
      );
    }
  }

  async function prepareSpell(vfxName: MonsterMove["vfx"]) {
    activeCaster?.cancelMelee();
    activeTarget?.cancelMelee();
    // Flush previous VFX cleanly
    stepFixed(3.0);
    world.clearDecals();
    for (const a of actorCache.values()) a.anchor.visible = false;
    if (tamerActor) tamerActor.anchor.visible = false;
    camPos.set(0.4, 2.75, 5.9);
    lookAt.set(0, 1.05, -1.5);
    applyMood("inkwellDusk");
    impactPulse = 0;
    impactTintHex = undefined;
    motionBlurStrength = 0;
    motionBlurRadial = 0;
    motionBlurDriven = false;
    post.setMotionBlur(0, 0, 0, 0);

    const pair = VFX_CASTERS[vfxName];
    activeCaster = await getActor(pair.caster);
    activeTarget = await getActor(pair.target);

    activeCaster.anchor.position.copy(leftPos);
    activeCaster.anchor.rotation.y = Math.PI / 2;
    activeCaster.anchor.visible = true;
    activeCaster.setLocomotion({ speed: 0 });

    activeTarget.anchor.position.copy(rightPos);
    activeTarget.anchor.rotation.y = -Math.PI / 2;
    activeTarget.anchor.visible = true;
    activeTarget.setLocomotion({ speed: 0 });

    // Actor eye lights change the shader cache keys; compile against composer's HDR target.
    post.withRenderTarget(() => vfx.warmup(renderer, camera));
    simTime = 0;
    stepFixed(0.05);
    // Prime the shadow pass & post-processing chain with the new light count before the first cast.
    post.render();
  }

  function triggerAndStepTo(vfxName: MonsterMove["vfx"], targetSec: number) {
    simTime = 0;
    const caster = activeCaster!;
    const target = activeTarget!;
    const to = target.getWorldCenter();
    if (vfxName === "tackle" || vfxName === "scratch" || vfxName === "quick_dash") {
      // Matches CreatureActor right = (fwdZ, 0, -fwdX); for left->right with camera at +Z, -1 sweeps camera-near.
      const flankSign: 1 | -1 | undefined = vfxName === "quick_dash" ? -1 : undefined;
      const lastStepPos = leftPos.clone();
      caster.playMeleeStrike({
        homePos: leftPos,
        targetPos: rightPos,
        kind: vfxName,
        targetRadius: target.contactRadius,
        flankSign,
        onStep: (pos, intensity, stepKind) => {
          const moveDir = pos.clone().sub(lastStepPos);
          const moved = moveDir.lengthSq() > 0.0004;
          vfx.spawnStepDust(pos, moved ? moveDir : undefined, intensity, stepKind);
          if (vfxName === "quick_dash" && moveDir.lengthSq() > 0.09) {
            vfx.spawnDashTrail(lastStepPos, pos);
          }
          lastStepPos.copy(pos);
        },
        onSubHit: (beat) => {
          vfx.spawnMeleeImpact("scratch", target.getWorldCenter(), caster.anchor.position, { beat });
          target.playAction("hit", {
            heavy: false,
            dur: 0.34,
            hitStyle: "snap",
            flashHex: 0xffe4a0,
          });
        },
        onImpact: () => {
          const defCenter = target.getWorldCenter();
          const atkCenter = caster.getWorldCenter();
          const contactPoint =
            vfxName === "tackle" ? defCenter.clone().lerp(atkCenter, 0.3) : defCenter;
          vfx.spawnMeleeImpact(vfxName, contactPoint, caster.anchor.position, {
            beat: vfxName === "scratch" ? 2 : undefined,
            flankSign,
          });
          impactPulse = 0.72;
          target.playAction("hit", {
            heavy: true,
            hitStyle: hitStyleForVfx(vfxName),
          });
          vfx.spawnDustPuff(target.anchor.position);
          const dir = rightPos.clone().sub(leftPos);
          world.triggerGrassBlast(target.anchor.position, 1.75, {
            dirX: dir.x,
            dirZ: dir.z,
            radial: vfxName === "tackle",
          });
        },
        onComplete: () => {
          vfx.spawnStepDust(leftPos, undefined, 0.65, "skid");
        },
      });
      stepFixed(targetSec);
      return;
    }
    const rangedStrike = isRangedSpellKind(vfxName)
      ? createRangedStrike(vfxName)
      : undefined;
    const tintHex = isRangedSpellKind(vfxName)
      ? rangedSpellLightSpec(vfxName).tintHex
      : undefined;
    motionBlurStrength = 0;
    motionBlurRadial = 0;
    motionBlurDriven = false;
    impactTintHex = undefined;
    vfx.spawnChargeAura(vfxName, caster.anchor.position, to);
    caster.playAction("cast", {
      rangedStrike,
      dur: 1.05,
      triggerAt: 0.26 / 1.05, // CreatureActor uses a fraction of the cast duration.
      castStyle: castStyleForVfx(vfxName),
      onMotionBlur: rangedStrike
        ? (strength, dirX, dirY, radial) => {
            applyShowcaseMotionBlur(strength, dirX, dirY, radial);
          }
        : undefined,
      onRangedStep: rangedStrike
        ? (stepTarget, intensity, stepKind) => {
            const pos = stepTarget === "caster" ? leftPos : rightPos;
            const stepDir =
              stepTarget === "caster"
                ? rightPos.clone().sub(leftPos)
                : leftPos.clone().sub(rightPos);
            vfx.spawnStepDust(pos, stepDir, intensity, stepKind);
          }
        : undefined,
      onRangedSubBeat: rangedStrike
        ? () => {
            target.playAction("hit", {
              rangedStrike,
              heavy: false,
              hitStyle: hitStyleForVfx(vfxName),
              flashHex: tintHex,
            });
            shakeAmt = Math.max(shakeAmt, 0.06);
          }
        : undefined,
      onTrigger: () => {
        const castFrom = caster.getCastOrigin();
        const castTo = target.getWorldCenter();
        const dir = castTo.clone().sub(castFrom);
        vfx.spawnMoveVfx(vfxName, castFrom, castTo, () => {
          impactPulse = 0.72;
          impactTintHex = tintHex;
          target.playAction("hit", {
            rangedStrike,
            heavy: true,
            hitStyle: hitStyleForVfx(vfxName),
            flashHex: tintHex,
          });
          vfx.spawnDustPuff(target.anchor.position);
          world.triggerGrassBlast(target.anchor.position, 1.75, {
            dirX: dir.x,
            dirZ: dir.z,
            radial:
              vfxName === "fireball" ||
              vfxName === "fireburst" ||
              vfxName === "cometburst" ||
              vfxName === "iceburst",
          });
        });
      },
    });
    stepFixed(targetSec);
  }

  function stepTo(targetSec: number) {
    const delta = Math.max(0, targetSec - simTime);
    if (delta > 0) stepFixed(delta);
  }

  function stepBy(dtSec: number) {
    if (dtSec > 0) stepFixed(dtSec);
  }

  function computeShowcaseContactPoint(
    kind: MeleeKind,
    defCenter: THREE.Vector3,
    atkCenter: THREE.Vector3,
  ): THREE.Vector3 {
    if (kind === "bite") {
      const muzzle = defCenter.clone().lerp(atkCenter, 0.16);
      muzzle.y += 0.14;
      return muzzle;
    }
    if (kind === "tackle" || kind === "horn_ram" || kind === "uppercut") {
      return defCenter.clone().lerp(atkCenter, 0.3);
    }
    if (kind === "pounce") {
      return defCenter.clone().add(new THREE.Vector3(0, 0.14, 0));
    }
    if (kind === "body_slam") {
      return defCenter.clone().add(new THREE.Vector3(0, -0.1, 0));
    }
    return defCenter.clone();
  }

  async function prepareMeleeShowcase(kind: ShowcaseMeleeKind): Promise<ShowcaseMeleeSpec> {
    activeCaster?.cancelMelee();
    activeTarget?.cancelMelee();
    // Flush previous VFX and shake cleanly
    stepFixed(3.0);
    world.clearDecals();
    for (const a of actorCache.values()) a.anchor.visible = false;
    if (tamerActor) tamerActor.anchor.visible = false;

    // Consistent wide framing across BEFORE and AFTER with clean headroom for aerial vaults & tall guardians
    camPos.set(0.35, 2.85, 6.25);
    lookAt.set(0, 1.12, -1.5);
    applyMood("inkwellDusk");
    shakeAmt = 0;
    impactPulse = 0;
    impactTintHex = undefined;
    motionBlurStrength = 0;
    motionBlurRadial = 0;
    motionBlurDriven = false;
    recordedAudioEvents = [];
    lastShowcaseKind = kind;
    post.setMotionBlur(0, 0, 0, 0);

    const spec = SHOWCASE_MELEE_SPECS[kind];
    activeCaster = await getActor(spec.caster);
    activeTarget = await getActor(spec.target);

    activeCaster.cancelMelee();
    activeCaster.anchor.position.copy(leftPos);
    activeCaster.anchor.rotation.y = Math.PI / 2;
    activeCaster.anchor.visible = true;
    activeCaster.setLocomotion({ speed: 0 });

    activeTarget.cancelMelee();
    activeTarget.anchor.position.copy(rightPos);
    activeTarget.anchor.rotation.y = -Math.PI / 2;
    activeTarget.anchor.visible = true;
    activeTarget.setLocomotion({ speed: 0 });

    post.withRenderTarget(() => vfx.warmup(renderer, camera));
    simTime = 0;
    stepFixed(0.05);
    simTime = 0;
    post.render();
    return spec;
  }

  function triggerMeleeShowcase(kind: ShowcaseMeleeKind, targetSec = 0) {
    simTime = 0;
    recordedAudioEvents = [];
    lastShowcaseKind = kind;
    motionBlurStrength = 0;
    motionBlurRadial = 0;
    motionBlurDriven = false;
    impactTintHex = undefined;

    const caster = activeCaster!;
    const target = activeTarget!;
    const spec = SHOWCASE_MELEE_SPECS[kind];
    const palette = paletteForElement(spec.element);

    const recordAudio = (phase: MeleeAudioPhase, opts?: MeleeCueOptions) => {
      recordedAudioEvents.push({
        time: Number(simTime.toFixed(4)),
        kind,
        phase,
        opts,
      });
    };

    // Matches MonsterGame.computeCameraNearFlankSign for left->right with camera at +Z
    const flankSign: 1 | -1 | undefined =
      kind === "quick_dash" || kind === "tail_whip" ? -1 : undefined;
    const trailColor =
      kind === "quick_dash" && spec.element === "normal" ? 0x7ef2ff : palette.primary;
    const tackle =
      kind === "tackle"
        ? new TackleRecovery(
            leftPos,
            rightPos,
            target.anchor.position,
            terrainHeight,
            () => false,
            (pos, dir, intensity, stepKind) => vfx.spawnStepDust(pos, dir, intensity, stepKind),
          )
        : undefined;
    const bodySlam =
      kind === "body_slam"
        ? new BodySlamRecovery(
            leftPos,
            rightPos,
            target.anchor.position,
            terrainHeight,
            () => false,
            (pos, dir, intensity, stepKind) => vfx.spawnStepDust(pos, dir, intensity, stepKind),
          )
        : undefined;
    const hornRam =
      kind === "horn_ram"
        ? new HornRamRecovery(
            leftPos,
            rightPos,
            target.anchor.position,
            terrainHeight,
            () => false,
            (pos, dir, intensity, stepKind) => vfx.spawnStepDust(pos, dir, intensity, stepKind),
          )
        : undefined;
    const closeStrike = closeStrikeFor(kind, flankSign);
    const recovery = tackle ?? bodySlam ?? hornRam ?? closeStrike;

    const lastStepPos = leftPos.clone();
    caster.playMeleeStrike({
      tackle,
      bodySlam,
      hornRam,
      closeStrike,
      homePos: leftPos,
      targetPos: rightPos,
      kind,
      targetRadius: target.contactRadius,
      flankSign,
      onFoley: (phase, intensity) => {
        recordAudio(phase, { intensity });
      },
      onMotionBlur: (strength, dirX, dirY, radial) => {
        applyShowcaseMotionBlur(strength, dirX, dirY, radial);
      },
      onStep: (pos, intensity, stepKind) => {
        const moveDir = pos.clone().sub(lastStepPos);
        const moved = moveDir.lengthSq() > 0.0004;
        vfx.spawnStepDust(pos, moved ? moveDir : undefined, intensity, stepKind);
        if (
          (kind === "quick_dash" && moveDir.lengthSq() > 0.09) ||
          ((kind === "pounce" || kind === "horn_ram" || kind === "tail_whip") &&
            stepKind === "stride" &&
            moveDir.lengthSq() > 0.25)
        ) {
          vfx.spawnDashTrail(lastStepPos, pos, trailColor);
        }
        const stepDistSq = moveDir.lengthSq();
        if (
          (kind === "quick_dash" ||
            kind === "horn_ram" ||
            kind === "tail_whip") &&
          stepKind !== "skid" &&
          stepDistSq > 0.16 &&
          stepDistSq <= 0.9025
        ) {
          const liftVec = new THREE.Vector3(0, 0.42, 0);
          vfx.spawnMotionSmear?.(
            lastStepPos.clone().add(liftVec),
            pos.clone().add(liftVec),
            trailColor,
            kind === "horn_ram" ? 0.28 : 0.2,
          );
        }
        lastStepPos.copy(pos);
      },
      onSubHit: (beat) => {
        const defCenter = target.getWorldCenter();
        vfx.spawnMeleeImpact(kind, defCenter, caster.anchor.position, {
          beat,
          flankSign,
          palette,
        });
        recordAudio("subhit", { beat });
        const isPeck = kind === "peck";
        target.playAction("hit", {
          closeStrike,
          heavy: false,
          dur: isPeck ? 0.26 : 0.34,
          hitStyle: "snap",
          flashHex: palette.core,
        });
        shakeAmt = Math.max(shakeAmt, isPeck ? 0.055 : 0.07);
      },
      onImpact: () => {
        const defCenter = target.getWorldCenter();
        const atkCenter = caster.getWorldCenter();
        const contactPoint = computeShowcaseContactPoint(kind, defCenter, atkCenter);
        spawnShowcaseImpactSmear(kind, contactPoint, caster.anchor.position, trailColor, flankSign ?? 1);
        vfx.spawnMeleeImpact(kind, contactPoint, caster.anchor.position, {
          beat: kind === "peck" ? 3 : undefined,
          flankSign,
          palette,
        });
        recordAudio("impact", {
          heavy: true,
          beat: kind === "peck" ? 3 : undefined,
        });
        impactPulse = 0.72;
        impactTintHex = palette.primary;
        shakeAmt = Math.max(shakeAmt, 0.16);
        target.playAction("hit", {
          tackle,
          bodySlam,
          hornRam,
          closeStrike,
          heavy: true,
          hitStyle: spec.hitStyle,
          flashHex: palette.core,
        });
        if (!recovery) {
          vfx.spawnDustPuff(target.anchor.position);
        }
        const dir = rightPos.clone().sub(leftPos);
        world.triggerGrassBlast(target.anchor.position, 1.75, {
          dirX: dir.x,
          dirZ: dir.z,
          radial: kind === "tackle" || kind === "body_slam",
        });
      },
      onComplete: () => {
        if (!recovery) {
          vfx.spawnStepDust(leftPos, undefined, 0.65, "skid");
        }
      },
    });
    if (targetSec > 0) {
      stepFixed(targetSec);
    }
  }

  async function renderMeleeShowcaseAudioWav(
    kind: ShowcaseMeleeKind,
    preOffsetOrOpts?: number | ShowcaseAudioRequestOptions,
    durationSecArg?: number,
    optsArg?: ShowcaseAudioRequestOptions,
  ): Promise<string> {
    const opts: ShowcaseAudioRequestOptions =
      typeof preOffsetOrOpts === "object" && preOffsetOrOpts !== null
        ? preOffsetOrOpts
        : optsArg ?? {};
    const preOffsetSec =
      typeof preOffsetOrOpts === "number"
        ? Math.max(0, preOffsetOrOpts)
        : Math.max(0, opts.preOffsetSec ?? 0);

    const hasRecorded = lastShowcaseKind === kind && recordedAudioEvents.length > 0;
    const fallback = defaultShowcaseAudioTimeline(kind);
    const sourceEvents = hasRecorded ? recordedAudioEvents : fallback.events;
    const shiftedEvents: ShowcaseAudioEvent[] = sourceEvents.map((ev) => ({
      ...ev,
      time: Math.max(0, ev.time + preOffsetSec),
    }));
    const lastEventTime = shiftedEvents.reduce((acc, ev) => Math.max(acc, ev.time), 0);
    const durationSec = Math.max(
      0.5,
      typeof durationSecArg === "number"
        ? durationSecArg
        : opts.durationSec ?? Math.max(fallback.durationSec + preOffsetSec, lastEventTime + 0.65),
    );

    const wavBuf = await renderShowcaseAudioWav(shiftedEvents, durationSec, {
      reverbZone: opts.reverbZone ?? "meadow",
      legacyDry: opts.legacyDry ?? false,
      sampleRate: 48000,
    });
    return arrayBufferToBase64(wavBuf);
  }

  function getRecordedShowcaseAudioEvents(): ShowcaseAudioEvent[] {
    return recordedAudioEvents.map((e) => ({ ...e }));
  }

  function isMeleeShowcaseActive(): boolean {
    return Boolean(activeCaster?.isMeleeActive());
  }

  function listShowcaseMelees(): ShowcaseMeleeSpec[] {
    return SHOWCASE_MELEE_ORDER.map((k) => SHOWCASE_MELEE_SPECS[k]);
  }

  async function ensureTamerActor(): Promise<CreatureActor> {
    if (!tamerActor) {
      tamerActor = await createCreatureActor("/assets/monsters/tamer.glb", {
        rigKind: "tamer",
        targetHeight: 1.68,
        eyeLightHex: "#ffe09a",
      });
      scene.add(tamerActor.anchor);
    }
    return tamerActor;
  }

  async function prepareCeremony(kind: CeremonyKind) {
    activeCaster?.cancelMelee();
    activeTarget?.cancelMelee();
    tamerActor?.cancelMelee();
    // Flush previous VFX and shake cleanly
    stepFixed(3.0);
    world.clearDecals();
    for (const a of actorCache.values()) {
      a.resetFaint();
      a.anchor.visible = false;
    }
    if (tamerActor) {
      tamerActor.resetFaint();
      tamerActor.anchor.visible = false;
    }

    camPos.set(0.35, 2.85, 6.25);
    lookAt.set(0, 1.12, -1.5);
    applyMood("inkwellDusk");
    shakeAmt = 0;
    impactPulse = 0;
    impactTintHex = undefined;
    motionBlurStrength = 0;
    motionBlurRadial = 0;
    motionBlurDriven = false;
    post.setMotionBlur(0, 0, 0, 0);

    if (kind === "capture_catch" || kind === "capture_breakout") {
      const tamer = await ensureTamerActor();
      const wild = await getActor("twigkin");
      activeCaster = tamer;
      activeTarget = wild;
      activeCaster.anchor.position.copy(leftPos);
      activeCaster.anchor.rotation.y = Math.PI / 2;
      activeTarget.anchor.position.copy(rightPos);
      activeTarget.anchor.rotation.y = -Math.PI / 2;
    } else if (kind === "ko_wild") {
      const partner = await getActor("dewshell");
      const wild = await getActor("twigkin");
      activeCaster = partner;
      activeTarget = wild;
      activeCaster.anchor.position.copy(leftPos);
      activeCaster.anchor.rotation.y = Math.PI / 2;
      activeTarget.anchor.position.copy(rightPos);
      activeTarget.anchor.rotation.y = -Math.PI / 2;
    } else {
      // "victory": Tamer on the left, Wildling partner on the right
      const tamer = await ensureTamerActor();
      const partner = await getActor("emberfox");
      activeCaster = tamer;
      activeTarget = partner;
      activeCaster.anchor.position.copy(leftPos);
      activeCaster.anchor.rotation.y = Math.PI * 0.28;
      activeTarget.anchor.position.copy(rightPos);
      activeTarget.anchor.rotation.y = -Math.PI * 0.28;
    }

    activeCaster.resetFaint();
    activeCaster.anchor.visible = true;
    activeCaster.setLocomotion({ speed: 0 });
    activeTarget.resetFaint();
    activeTarget.anchor.visible = true;
    activeTarget.setLocomotion({ speed: 0 });

    post.withRenderTarget(() => vfx.warmup(renderer, camera));
    simTime = 0;
    stepFixed(0.05);
    simTime = 0;
    post.render();
  }

  function triggerCeremonyAndStepTo(kind: CeremonyKind, targetSec: number) {
    simTime = 0;
    motionBlurStrength = 0;
    motionBlurRadial = 0;
    motionBlurDriven = false;
    impactPulse = 0;
    impactTintHex = undefined;

    const left = activeCaster!;
    const right = activeTarget!;

    const setDirectBlur = (s: number, dx: number, dy: number, r: number) => {
      if (!Number.isFinite(s) || s <= 0.001) {
        motionBlurStrength = 0;
        motionBlurRadial = 0;
        motionBlurDriven = false;
        return;
      }
      motionBlurStrength = s;
      motionBlurDirX = dx;
      motionBlurDirY = dy;
      motionBlurRadial = r;
      motionBlurDriven = true;
    };

    if (kind === "capture_catch" || kind === "capture_breakout") {
      const willCatch = kind === "capture_catch";
      left.playAction("throw", {
        dur: TAMER_THROW_END,
        triggerAt: TAMER_THROW_RELEASE / TAMER_THROW_END,
        onTrigger: () => {
          vfx.spawnCaptureOrb({
            fromPos: left.getCastOrigin(),
            targetPos: right.getWorldCenter(),
            willCatch,
            wiggleCountOverride: willCatch ? 3 : 1,
            onAbsorb: () => {
              right.setCaptured(true);
            },
            onMotionBlur: setDirectBlur,
            onImpactPulse: (amt, hex) => {
              impactPulse = Math.max(impactPulse, amt);
              impactTintHex = hex;
            },
            onResult: (caught) => {
              if (caught) {
                vfx.spawnVictoryBurst(leftPos);
                left.playAction("cheer", {
                  onVictoryStep: (intensity, stepKind) =>
                    vfx.spawnStepDust(leftPos, undefined, intensity, stepKind),
                  onVictoryBloom: (amt) => {
                    if (amt > 0.001) {
                      impactPulse = Math.max(impactPulse, amt);
                      impactTintHex = 0xffe484;
                    }
                  },
                });
              } else {
                right.setCaptured(false);
              }
            },
          });
        },
      });
    } else if (kind === "ko_wild") {
      const seq = new KoFaintSequence(false);
      vfx.spawnKoEffect(rightPos, { isRecall: true });
      right.playAction("ko", {
        koSequence: seq,
        dur: seq.dur,
        onKoStep: (intensity, stepKind) =>
          vfx.spawnStepDust(rightPos, undefined, intensity, stepKind),
        onMotionBlur: setDirectBlur,
      });
    } else {
      vfx.spawnVictoryBurst(leftPos);
      vfx.spawnVictoryBurst(rightPos);
      left.playAction("cheer", {
        onVictoryStep: (intensity, stepKind) =>
          vfx.spawnStepDust(leftPos, undefined, intensity, stepKind),
        onVictoryBloom: (amt) => {
          if (amt > 0.001) {
            impactPulse = Math.max(impactPulse, amt);
            impactTintHex = 0xffe484;
          }
        },
      });
      right.playAction("cheer", {
        onVictoryStep: (intensity, stepKind) =>
          vfx.spawnStepDust(rightPos, undefined, intensity, stepKind),
        onVictoryBloom: (amt) => {
          if (amt > 0.001) {
            impactPulse = Math.max(impactPulse, amt);
            impactTintHex = 0xffe484;
          }
        },
      });
    }

    if (targetSec > 0) {
      stepFixed(targetSec);
    }
  }

  async function prepareTamerRun() {
    stepFixed(1.5);
    world.clearDecals();
    for (const a of actorCache.values()) a.anchor.visible = false;
    activeCaster = null;
    activeTarget = null;
    await ensureTamerActor();
    const px = 0;
    const pz = -1.2;
    const py = terrainHeight(px, pz);
    tamerActor!.anchor.position.set(px, py, pz);
    tamerActor!.anchor.rotation.y = Math.PI * 0.42;
    tamerActor!.anchor.visible = true;
    world.setActorPositions(tamerActor!.anchor.position);
    applyMood("sunlitMeadow");
    impactPulse = 0;
    camPos.set(0.2, py + 1.55, 2.45);
    lookAt.set(0, py + 0.92, pz);
    tamerActor!.setLocomotion({ speed: 7.4, maxSpeed: 7.6, airborne: false });
    stepFixed(0.4);
  }

  function stepTamerRun(dtSec: number, speed = 7.4, airborne = false, jumpVel = 0) {
    if (!tamerActor) return;
    tamerActor.setLocomotion({ speed, maxSpeed: 7.6, airborne, jumpVel });
    stepFixed(dtSec);
  }

  const handle: VfxLabHandle = {
    prepareSpell,
    triggerAndStepTo,
    stepTo,
    stepBy,
    prepareMeleeShowcase,
    triggerMeleeShowcase,
    renderMeleeShowcaseAudioWav,
    getRecordedShowcaseAudioEvents,
    isMeleeShowcaseActive,
    listShowcaseMelees,
    prepareCeremony,
    triggerCeremonyAndStepTo,
    prepareTamerRun,
    stepTamerRun,
    listVfx: () => Object.keys(VFX_CASTERS) as MonsterMove["vfx"][],
  };
  (window as unknown as { __VFX_LAB__?: VfxLabHandle }).__VFX_LAB__ = handle;
  // Render initial frame
  void center;
  stepFixed(0.05);
  return handle;
}
