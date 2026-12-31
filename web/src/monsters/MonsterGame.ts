import * as THREE from "three";
import { FieldCheckpoint } from "./FieldCheckpoint";
import { TackleRecovery } from "./Tackle";
import { BodySlamRecovery } from "./BodySlam";
import { HornRamRecovery } from "./HornRam";
import { closeStrikeFor, type CloseStrike } from "./CloseStrike";
import { isRangedSpellKind } from "./RangedStrike";
import { createRangedStrike } from "./RangedRegistry";
import { TAMER_THROW_END, TAMER_THROW_RELEASE } from "./CaptureChoreography";
import { KoFaintSequence } from "./KoFaint";
import type { StrikeRecovery } from "./StrikeRecovery";
import { Graphics, graphicsKey, graphicsLabels, initialGraphics, renderScale, type GraphicsMode } from "./Graphics";
import { HABITATS, SCRIPTED, isInSafeSettlement, rollWild, type HabitatSite, type WildSpawnSpec } from "./WildHabitats";
import { resolveExploreMusicZone } from "./music/routing";
import { ZoneFogTracker } from "./ui/MapFog";
import {
  BADGES,
  BADGE_ORDER,
  CLOAK_COLORS,
  DAILY_VILLAGER_QUESTS,
  MATH_CURRICULUM_ID,
  compassFlagForBadge,
  dailyQuestClaimId,
  FRIENDLY_NPCS,
  MONSTER_SPECIES,
  REGION_PODS,
  SANCTUM_SWITCHES,
  TRAINERS,
  rivalHasLeft,
  missedRouteGuard,
  routeGuardSpots,
  undefeatedChestGuard,
  remainingApprentices,
  WAY_ARCHES,
  WILDREACH_QUESTS,
  WORLD_COLLECTIBLES,
  findBlockingProgressionGate,
  findGatesUsingCollectible,
  findLockedGateForSwitch,
  findLockedGateForTrainer,
  projectOutOfProgressionGate,
  CRAFT_BENCH,
  RECIPES,
  WINS_PER_BUNDLE,
  canUseBench,
  craftMaterial,
  type RecipeId,
  calculateCatchChance,
  calculateMoveDamage,
  findNextStoryDiscoveryBeat,
  getActiveMonsterMoves,
  getActiveObjectiveSummary,
  getCompassActivationDialogue,
  getDailyQuestReminderLine,
  getDailyQuestTurnInDialogue,
  getFirstHuntTutorialDialogue,
  getFriendlyNpcDialogue,
  getGateNoStarterDialogue,
  getMilestoneDialogue,
  getMonsterMoves,
  getNpcTurnInInfo,
  getPartyMonsters,
  getPendingCompassBadges,
  getPendingEvolution,
  getPlacementIntroDialogue,
  getPlacementResultDialogue,
  getQuestTurnInDialogue,
  getStarterCeremonyDialogue,
  getTownRivalIntroDialogue,
  getTrainerStoryScript,
  guardianUnlocked,
  isCompassBadgeActivated,
  isRegionUnlocked,
  monsterDisplayName,
  monsterStatsForLevel,
  monsterXpForNextLevel,
  xpBerryAmount,
  resolveTrainerName,
  resolveTrainerPortrait,
  resolveTrainerVisual,
  type BadgeId,
  type CloakColorId,
  type FriendlyNpcDef,
  type MonsterMove,
  type MonsterProfile,
  type MonsterSaveState,
  type MonsterSpeciesId,
  type MonsterStatusKind,
  type OwnedMonster,
  type PendingEvolution,
  type PlacementAnswerRecord,
  type PlayableZoneId,
  type PlayerGender,
  type Problem,
  type SanctumSwitchDef,
  type TrainerDef,
  type TrainerTeamMember,
  type WayArchDef,
  type WorldCollectibleDef,
  tonicCount,
  type ShopItemDef,
} from "@institute/shared";
import { compassOffset } from "./GrandCompassVfx";
import { createStylizedEnvMap } from "./PainterlyTextures";
import { createPostProcess, type PostProcessHandle } from "./PostProcess";
import {
  createWildreachWorld,
  terrainHeight,
  type WildreachWorldHandle,
  type WorldChest,
  type WorldMood,
} from "./WildreachWorld";
import { enqueueWorldMount } from "./WorldGlbLoader";
import { setCameraOcclusionFrame } from "./CameraOcclusionFade";
import { createNpcActor, type NpcActor } from "./NpcActor";
import {
  castStyleForVfx,
  createCreatureActor,
  hitStyleForVfx,
  massForSpecies,
  type CreatureActor,
} from "./CreatureActor";
import {
  createElementalVfx,
  type ElementalVfxSystem,
} from "./ElementalVfx";
import {
  resolveMoveChoreography,
  type MeleeKind,
  type MovePalette,
} from "./MoveChoreography";
import {
  MathGateClient,
  resolveApiBase,
  type BattleXpAwardEntry,
  type DailyQuestSnapshot,
  type MonsterAction,
  type WorkshopYouDoResult,
} from "./MathGateClient";
import { SoundEngine, resolveReverbZone } from "./SoundEngine";
import { collectPendingNpcTurnIns, runSerialNpcTurnIns } from "./npcTurnInFlow";
import { canManagePartyRoster, inBeaconTown } from "./partyLocation";
import {
  OverlayManager,
  clearLastPlayedProfileId,
  setLastPlayedProfileId,
  type BattleVictoryBanner,
  type DialogueAction,
  type MathGateResult,
  type MathGateProgress,
  type MinimapMarker,
  type ZoneMinimapFrame,
} from "./ui/OverlayManager";
import { ParentDashboardHost } from "./ui/ParentDashboardHost";
import { WorkshopRoom } from "./WorkshopRoom";

type GameMode =
  | "profile"
  | "starter"
  | "explore"
  | "battle"
  | "bestiary"
  | "evolution"
  | "workshop";

function terrainSlope(x: number, z: number): { hx: number; hz: number } {
  const eps = 0.45;
  const hx = (terrainHeight(x + eps, z) - terrainHeight(x - eps, z)) / (2 * eps);
  const hz = (terrainHeight(x, z + eps) - terrainHeight(x, z - eps)) / (2 * eps);
  return { hx, hz };
}

/**
 * Returns an element-matched palette override for ranged spells whose element differs
 * from the VFX's default element (e.g., Ink Spurt dark-on-bubble, Toxic Bloom poison-on-bubble,
 * Eclipse Blaze dark-on-fireball, Shadow Wing dark-on-gust, Willow Wisp ghost-on-starlight,
 * Mind Ripple psychic-on-starlight, Fairy Glimmer fairy-on-starlight).
 */
function rangedPaletteOverride(
  move: Pick<MonsterMove, "vfx" | "element">,
  palette: MovePalette,
): MovePalette | undefined {
  const el = move.element;
  switch (move.vfx) {
    case "fireball":
    case "fireburst":
      return el === "fire" ? undefined : palette;
    case "vines":
    case "leafstorm":
      return el === "grass" ? undefined : palette;
    case "bubble":
    case "wave":
      return el === "water" ? undefined : palette;
    case "lightning":
    case "sparkburst":
      return el === "electric" ? undefined : palette;
    case "shards":
    case "crystalburst":
      return el === "rock" || el === "ground" ? undefined : palette;
    case "frost":
    case "iceburst":
      return el === "ice" ? undefined : palette;
    case "dragonbreath":
    case "cometburst":
      return el === "dragon" ? undefined : palette;
    case "gust":
    case "windburst":
      return el === "flying" || el === "normal" ? undefined : palette;
    case "starlight":
    case "starlight_horn":
      // Keep signature sapphire/gold starlight for grass/normal/water/electric starlight moves;
      // vividly tint dark/ghost/psychic/fairy/poison/fire/bug/steel/fighting/dragon variants!
      return el === "dark" ||
        el === "ghost" ||
        el === "psychic" ||
        el === "fairy" ||
        el === "poison" ||
        el === "fire" ||
        el === "bug" ||
        el === "steel" ||
        el === "fighting" ||
        el === "dragon"
        ? palette
        : undefined;
    default:
      return undefined;
  }
}

type ExtendedWildreachWorld = WildreachWorldHandle & {
  getPondPassStats?: () => {
    reflectionCalls: number;
    reflectionTris: number;
    refractionCalls: number;
    refractionTris: number;
    skipped: boolean;
  };
};

interface WorldNpcInstance {
  id: string;
  kind: "friendly" | "trainer";
  friendly?: FriendlyNpcDef;
  trainer?: TrainerDef;
  actor: NpcActor;
  pos: THREE.Vector3;
  baseYaw: number;
  aggroCooldown: number;
}

interface PastureCreature {
  speciesId: MonsterSpeciesId;
  actor: CreatureActor;
  pos: THREE.Vector3;
  target: THREE.Vector3;
  yaw: number;
  waitTimer: number;
}

interface WildInstance {
  spec: WildSpawnSpec;
  actor: CreatureActor;
  pos: THREE.Vector3;
  yaw: number;
  target: THREE.Vector3;
  waitTimer: number;
  active: boolean;
  respawnTimer: number;
  reactCooldown: number;
  wasNearTamer: boolean;
  aggroState?: "idle" | "alert" | "chasing";
  aggroTimer?: number;
  aggroCooldown?: number;
  aggroDustTimer?: number;
  fled?: boolean;
}

interface TrainerBattleContext {
  def: TrainerDef;
  npc: WorldNpcInstance;
  team: TrainerTeamMember[];
  teamIndex: number;
}

function applyBoosts(
  battle: BattleState, effect: MonsterMove["effect"], notes: string[],
  foeName?: string, onGain?: (stat: "atk" | "def") => void,
) {
  for (const stat of ["atk", "def"] as const) {
    const delta = stat === "atk" ? effect?.atkStageDelta : effect?.defStageDelta;
    if (!delta) continue;
    const key = stat === "atk"
      ? (foeName ? "wildAtkStage" : "playerAtkStage")
      : (foeName ? "wildDefStage" : "playerDefStage");
    const before = battle[key];
    const after = Math.min(4, Math.max(-3, before + delta));
    const label = (foeName ? `${foeName}'s ` : "") + (stat === "atk" ? "Attack" : "Defense");
    if (after === before) {
      notes.push(delta > 0 ? `${label} is already at max!` : `${label} cannot go lower!`);
      continue;
    }
    battle[key] = after;
    const diff = after - before;
    if (diff >= 2) notes.push(`${label} rose sharply!`);
    else if (diff > 0) notes.push(`${label} rose!`);
    else if (diff <= -2) notes.push(`${label} fell sharply!`);
    else notes.push(`${label} fell!`);
    onGain?.(stat);
  }
}

interface BattleState {
  pendingMath?: { problem: Problem; progress?: MathGateProgress };
  wild: WildInstance;
  playerMonsterId: string;
  wildHp: number;
  wildMaxHp: number;
  streak: number;
  busy: boolean;
  statusText: string;
  savedTamerPos: THREE.Vector3;
  savedPartnerPos: THREE.Vector3;
  center: THREE.Vector3;
  axisYaw: number;
  playerAtkStage: number;
  playerDefStage: number;
  wildAtkStage: number;
  wildDefStage: number;
  playerStatus?: MonsterStatusKind;
  wildStatus?: MonsterStatusKind;
  quickGuard?: boolean;
  pendingCounterTimer?: number;
  trainer?: TrainerBattleContext;
  tutorialLock?: "attack_only" | "orb_only" | null;
  participants: Set<string>;
  deferredPendingMoves: Array<{ monsterId: string; moves: MonsterMove[] }>;
  deferredEvolutions: PendingEvolution[];
}

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export interface JumpStepResult {
  jumpY: number;
  jumpVel: number;
  landed: boolean;
  apexY: number;
  airTimeUsed: number;
}

/**
 * Analytical frame-rate-independent vertical jump integrator (0.00% spread across 15–120 FPS).
 * Uses exact trapezoidal kinematics for constant gravity + analytical apex & quadratic landing sub-time.
 */
export function stepJumpVertical(
  jumpY: number,
  jumpVel: number,
  dt: number,
  gravity = 17.5,
): JumpStepResult {
  const safeDt = Math.max(0, dt);
  if (safeDt <= 1e-9) {
    return { jumpY, jumpVel, landed: false, apexY: jumpY, airTimeUsed: 0 };
  }

  const v1 = jumpVel - gravity * safeDt;
  const nextY = jumpY + 0.5 * (jumpVel + v1) * safeDt;

  let apexY = Math.max(jumpY, Math.max(0, nextY));
  if (jumpVel > 0 && v1 <= 0) {
    const tApex = jumpVel / gravity;
    apexY = Math.max(apexY, jumpY + 0.5 * jumpVel * tApex);
  }

  if (nextY <= 0) {
    const disc = Math.max(0, jumpVel * jumpVel + 2 * gravity * Math.max(0, jumpY));
    const tLand = Math.min(safeDt, Math.max(0, (jumpVel + Math.sqrt(disc)) / gravity));
    return {
      jumpY: 0,
      jumpVel: 0,
      landed: true,
      apexY,
      airTimeUsed: tLand,
    };
  }

  return {
    jumpY: nextY,
    jumpVel: v1,
    landed: false,
    apexY,
    airTimeUsed: safeDt,
  };
}

const TOTAL_XP_FILL_MS = 1200;

export interface XpFillSegment {
  level: number;
  fromXp: number;
  toXp: number;
  maxXp: number;
  barFraction: number;
  durationMs: number;
  triggersLevelUp: boolean;
}

/**
 * Splits an XP gain (across 0, 1, or multiple level-ups) into constant-speed fill segments
 * whose combined moving time is always `totalFillMs`. Larger XP gains move proportionally faster,
 * with zero slowdown approaching a level-up and zero speed jump after leveling.
 */
export function buildXpFillSegments(
  startLevel: number,
  startXp: number,
  endLevel: number,
  endXp: number,
  totalFillMs = TOTAL_XP_FILL_MS,
): XpFillSegment[] {
  const raw: Array<Omit<XpFillSegment, "durationMs">> = [];
  let level = startLevel;
  let xp = startXp;
  while (level < endLevel) {
    const cap = Math.max(1, monsterXpForNextLevel(level));
    const delta = Math.max(0, cap - xp);
    raw.push({
      level,
      fromXp: xp,
      toXp: cap,
      maxXp: cap,
      barFraction: delta / cap,
      triggersLevelUp: true,
    });
    level += 1;
    xp = 0;
  }
  const finalCap = Math.max(1, monsterXpForNextLevel(endLevel));
  const finalDelta = Math.max(0, endXp - xp);
  if (finalDelta > 0 || raw.length === 0) {
    raw.push({
      level: endLevel,
      fromXp: xp,
      toXp: endXp,
      maxXp: finalCap,
      barFraction: finalDelta / finalCap,
      triggersLevelUp: false,
    });
  }
  const totalBar = raw.reduce((sum, seg) => sum + seg.barFraction, 0);
  return raw.map((seg) => ({
    ...seg,
    durationMs: totalBar > 0 ? totalFillMs * (seg.barFraction / totalBar) : 0,
  }));
}

export class MonsterGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private readonly occlusionFrame = {
    active: false, camPos: new THREE.Vector3(),
    targetA: new THREE.Vector3(), targetB: new THREE.Vector3(), targetC: new THREE.Vector3(),
    nearInner: 0, nearOuter: 0, corridorRadius: 0, corridorSoftness: 0,
    minVisibility: 0, floorYCutoff: 0, tEndMax: 0,
  };
  private world: WildreachWorldHandle;
  private post: PostProcessHandle;
  private vfx: ElementalVfxSystem;
  private sound = new SoundEngine();
  private client = new MathGateClient();
  private ui: OverlayManager;

  private mode: GameMode = "profile";
  private evolutionStage: {
    oldActor: CreatureActor;
    newActor: CreatureActor;
    oldMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
    newMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
    silhouetteMat: THREE.MeshBasicMaterial;
    vfxGroup: THREE.Group;
    ring1: THREE.Mesh;
    ring2: THREE.Mesh;
    floorGlow: THREE.Mesh;
    glowLight: THREE.PointLight;
    orbs: Array<{
      mesh: THREE.Mesh;
      angle: number;
      radius: number;
      y: number;
      speed: number;
      burstVel: THREE.Vector3;
    }>;
    phase: "intro" | "pulsing" | "revealed" | "canceled";
    phaseTime: number;
    pulseIntensity: number;
    scalePulse: number;
    targetDist: number;
    lookY: number;
  } | null = null;
  private savedExploreMood: WorldMood = "sunlitMeadow";
  private state: MonsterSaveState | null = null;
  private checkpoint?: FieldCheckpoint;
  private dailyQuestSeq = 0;
  private dailyQuests: DailyQuestSnapshot = { day: "", quests: [] };
  private activeZoneId: PlayableZoneId = "r1_sunmeadow";
  private zoneLoadSeq = 0;

  private tamer: CreatureActor | null = null;
  private tamerModelKey: string | null = null;
  private tamerPos = new THREE.Vector3(0, 0, -35);
  private tamerYaw = 0;
  private gateGuardCooldown = 0;
  private startingForcedBattle = false;
  private tamerVel = new THREE.Vector3();
  private tamerJumpY = 0;
  private tamerJumpVel = 0;
  private tamerAirborne = false;
  private qaStepCount = 0;
  private lastActualSpeed = 0;
  private prevTamerSpeed = 0;
  private prevSurface: "water" | "dirt" | "grass" = "grass";
  private turnDustCooldown = 0;

  private partner: CreatureActor | null = null;
  private partnerSpeciesId: MonsterSpeciesId | null = null;
  private partnerLoadSeq = 0;
  private partnerPos = new THREE.Vector3(1.5, 0, -34.2);
  private partnerYaw = 0;

  private wilds: WildInstance[] = [];
  private pendingSites = new Map<HabitatSite, number>();
  private lastSpecies = new Map<string, MonsterSpeciesId>();
  private npcs: WorldNpcInstance[] = [];
  private pastureActors: PastureCreature[] = [];
  private trainerBattleActor: CreatureActor | null = null;
  private starterShowcase: { speciesId: MonsterSpeciesId; actor: CreatureActor }[] = [];
  private placementActive = false;
  private workshopRoom: WorkshopRoom | null = null;
  private workshopSessionSeq = 0;
  private workshopInviteCheckSeq = 0;
  private starterCeremony: {
    phase: "walking" | "picking";
    elapsed: number;
    duration: number;
    aresNpc: WorldNpcInstance | null;
    aresStart: THREE.Vector3;
    aresTarget: THREE.Vector3;
    tamerPath: THREE.CatmullRomCurve3;
    camStartYaw: number;
    camStartPitch: number;
    camStartDist: number;
    camTargetYaw: number;
    camTargetPitch: number;
    camTargetDist: number;
    focusSpeciesId: MonsterSpeciesId;
  } | null = null;
  private firstHuntTutorial: {
    stage: "ares_approaching" | "walking_to_wild" | "lead_out" | "battle_orb";
    targetWildId: string;
    aresNpc: WorldNpcInstance | null;
    aresWaypoints?: THREE.Vector3[];
    aresWpIndex?: number;
    dustTimer?: number;
  } | null = null;
  private activeRivalIntro: {
    phase: "alert" | "run_in" | "talking";
    elapsed: number;
    rivalNpc: WorldNpcInstance;
    waypoints: THREE.Vector3[];
    wpIndex: number;
    dustTimer: number;
    leadName: string;
    leadSpeciesId: MonsterSpeciesId;
  } | null = null;
  private activeRivalAmbush: {
    phase: "alert" | "run_in";
    elapsed: number;
    rivalNpc: WorldNpcInstance;
    waypoints: THREE.Vector3[];
    wpIndex: number;
    dustTimer: number;
  } | null = null;
  private stagedRivalNpc: WorldNpcInstance | null = null;
  private npcWalks: Array<{
    npc: WorldNpcInstance;
    waypoints: THREE.Vector3[];
    wpIndex: number;
    speed: number;
    dustTimer: number;
    onDone?: () => void;
  }> = [];
  private compassActivating: { id: BadgeId; start: number } | null = null;
  private dialogueLookTarget: THREE.Vector3 | null = null;

  private bestiaryActor: CreatureActor | null = null;
  private bestiarySpeciesId: MonsterSpeciesId | null = null;

  private battle: BattleState | null = null;
  private blackoutInProgress = false;
  private rivalExit: ((dt: number) => void) | null = null;
  private battleVictoryContinue: (() => void) | null = null;
  private ambushTarget: WildInstance | null = null;
  private ambushLockTimer = 0;
  private ambushMeleeActive = false;
  private ambushRecovery?: StrikeRecovery;
  private sneakAiming = false;
  private sneakTarget: WildInstance | null = null;
  private sneakBusy = false;
  private storyBeatCheckTimer = 0;

  // Camera orbit state
  private camYaw = 0;
  private camPitch = 0.34;
  private camDist = 9.2;
  private camClearDist = 9.2;
  private camSnapClear = false;
  private battleCamTransition: {
    targetYaw: number;
    targetPitch: number;
    targetDist: number;
    elapsed: number;
  } | null = null;
  private exploreCamTransition: {
    targetYaw: number;
    targetPitch: number;
    targetDist: number;
    elapsed: number;
  } | null = null;
  private savedExploreCam: {
    yaw: number;
    pitch: number;
    dist: number;
  } | null = null;
  private camLookTarget = new THREE.Vector3(0, 1.2, 5.5);
  private lastFrameDt = 0.016;
  private shakeTimer = 0;
  private shakeMag = 0;
  private camKickVec = new THREE.Vector3();
  private camKickVel = new THREE.Vector3();
  private hitstopTimer = 0;
  private battleFovOffset = 0;
  private battleDistOffset = 0;
  private battleCamBiasPos = new THREE.Vector3();
  private battleCamBiasWeight = 0;
  private battleCamBiasHold = 0;
  private exposureBoost = 0;
  private exposureTarget = 1.06;
  private impactPulse = 0;
  private impactTintHex: number | undefined;
  private motionBlurStrength = 0;
  private motionBlurDirX = 0;
  private motionBlurDirY = 0;
  private motionBlurRadial = 0;
  private motionBlurDriven = false;
  private readonly blurBaseTmp = new THREE.Vector3();
  private readonly blurFwdTmp = new THREE.Vector3();
  private readonly blurUpTmp = new THREE.Vector3();

  // Input state
  private keys = new Set<string>();
  private dragPointer: number | null = null;
  private get dragging() { return this.dragPointer !== null; }
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  private worldInteractAction: {
    kind: "craft" | "chest" | "campfire" | "shrine" | "compass" | "npc" | "collectible" | "switch" | "wayarch";
    label: string;
    run: () => void;
  } | null = null;
  private contextAction: { label: string; run: () => void } | null = null;
  private lastPromptLabel: string | null = null;

  private rafId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private hudSyncTimer = 0;
  private minimapSyncTimer = 0;
  private mapFog = new ZoneFogTracker();
  private lastPerfNowMs = 0;
  private graphics = new Graphics(initialGraphics());
  private readonly meter = new URLSearchParams(location.search).has("stats") ? document.createElement("output") : null;
  private meterAt = 0;
  private avgFrameTimeMs = 16.67;
  private frameTimeSamples: number[] = [];
  private frameTimeCursor = 0;
  private lastPondFallbackCalls = 0;
  private lastPondFallbackTriangles = 0;
  private lastPondRan = false;

  // Dedicated studio floor-bounce fill lights (active ONLY in bestiary / starter studio modes)
  private studioBounceSpot: THREE.SpotLight;
  private studioBounceTarget: THREE.Object3D;
  private studioUnderFill: THREE.PointLight;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(renderScale(this.graphics.level, window.innerWidth, window.innerHeight, window.devicePixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.15,
      520,
    );

    this.world = createWildreachWorld(this.scene);

    // Gentle warm-teal studio floor-bounce fill lights (kept in scene at intensity 0 in explore/battle
    // so shader light count never changes; enabled ONLY in Bestiary & Starter showcase!)
    this.studioBounceTarget = new THREE.Object3D();
    this.studioBounceTarget.position.set(0, 0.68, 0.08);
    this.scene.add(this.studioBounceTarget);

    this.studioBounceSpot = new THREE.SpotLight(0xc2eae4, 0, 8.5, Math.PI * 0.42, 0.88, 1.35);
    this.studioBounceSpot.position.set(0.42, 0.14, 1.85);
    this.studioBounceSpot.target = this.studioBounceTarget;
    this.studioBounceSpot.castShadow = false;
    this.scene.add(this.studioBounceSpot);

    this.studioUnderFill = new THREE.PointLight(0xffe7c9, 0, 5.6, 1.55);
    this.studioUnderFill.position.set(-1.1, 0.78, 1.95);
    this.scene.add(this.studioUnderFill);

    this.post = createPostProcess(this.renderer, this.scene, this.camera);
    this.applyGraphics();
    if (this.meter) {
      this.meter.style.cssText = "position:fixed;left:8px;bottom:8px;pointer-events:none;color:white;background:#10252de6;padding:5px 10px;border-radius:6px;font:13px monospace;z-index:1000";
      document.body.appendChild(this.meter);
    }
    this.applyMood(this.savedExploreMood);
    this.vfx = createElementalVfx(this.scene, {
      triggerGrassBlast: (p, s) => this.world.triggerGrassBlast(p, s ?? 1.0),
      stampScorch: (x, z, r) => this.world.stampScorch(x, z, r),
      stampFrost: (x, z, r) => this.world.stampFrost(x, z, r),
      stampNature: (x, z, r) => this.world.stampNature(x, z, r),
      onShake: (amt) => {
        this.shakeTimer = 0.28;
        this.shakeMag = Math.max(this.shakeMag, amt);
      },
    });

    const mount = document.getElementById("app") ?? document.body;
    this.ui = new OverlayManager(mount, {
      onSelectProfile: (pid) => void this.selectProfile(pid),
      onCreateProfile: (inp) => void this.createProfile(inp),
      onListCurriculumGraphs: () => this.client.listCurriculumGraphs(),
      onGenerateCurriculumGraph: (req) => this.client.generateCurriculumGraph(req),
      onIngestLocalSourceFile: (path) => this.client.ingestLocalSourceFile(path),
      onCustomizeProfile: (prof, updates) => void this.customizeProfile(prof, updates),
      onDeleteProfile: (prof, confirmName) => this.deleteProfile(prof, confirmName),
      onInspectStarter: (sp) => this.focusStarter(sp),
      onConfirmStarter: (sp, nick) => void this.confirmStarter(sp, nick),
      onSwapLead: (mid) => void this.swapLead(mid),
      onOpenParty: () => this.openPartyMenu(),
      onSwapPartySlot: (mid, slot) => void this.swapPartySlot(mid, slot),
      onFeedBerryFromParty: (mid) => void this.feedBerryFromParty(mid),
      onUseTonicFromParty: (mid) => void this.useTonicFromParty(mid),
      onEvolveFromParty: (mid) => void this.evolveFromParty(mid),
      onRenameFromParty: (mid, nick) => void this.renameFromParty(mid, nick),
      onOpenBestiary: () => void this.openBestiary(),
      onCloseBestiary: () => this.closeBestiary(),
      onOpenMap: (initialTab) => this.openWorldMap(initialTab),
      onOpenMenu: () => this.openExplorerMenu(),
      onOpenQuestJournal: () => this.openQuestJournal(),
      onOpenParent: () => void this.openParentDashboard(),
      onOpenIdea: () => this.openIdeaModal(),
      onFastTravel: (zoneId) => void this.travelToZone(zoneId),
      onClaimQuest: (questId) => void this.claimQuest(questId),
      onBuyShopItem: (itemId) => void this.buyShopItem(itemId),
      onSelectBestiaryMonster: (mon) => void this.showBestiaryActor(mon),
      onBestiaryAction: (kind, mon, val) => void this.handleBestiaryAction(kind, mon, val),
      onSwitchProfile: () => void this.openProfilePicker(),
      onToggleSound: () => {
        const muted = this.sound.toggleMute();
        if (!muted) this.sound.playUiPop(1.15);
        return muted;
      },
      onToggleMusic: () => {
        const muted = this.sound.toggleMusicMute();
        this.sound.playUiPop(muted ? 0.92 : 1.15);
        return muted;
      },
      onBattleMove: (mv) => void this.triggerBattleMove(mv),
      onBattleOrb: () => void this.triggerBattleOrb(),
      onBattleTonic: () => void this.useBattleTonic(),
      onBattleSwap: (mid) => void this.triggerBattleSwap(mid),
      onBattleOpenParty: () => this.openBattlePartyPicker(false),
      onBattleRun: () => void this.fleeBattle(),
      onContextPromptClick: () => {
        if (this.canControlExplorer() && !this.sneakAiming) this.contextAction?.run();
      },
      onFetchMastery: () =>
        this.state
          ? this.client.fetchMastery(this.state.profileId, this.state.name)
          : Promise.resolve(null),
      onStartWorkshopTopic: (topicId, label) => void this.enterWorkshop(topicId, label),
      onFetchTopicPlate: (graphId, topicId) =>
        this.client.fetchTopicPlate(graphId, topicId),
      touch: {
        canPlay: () => this.canControlExplorer(),
        jump: () => this.jump(),
        aim: () => {
          if (!this.state?.starterChosen || this.isAwaitingFirstHuntTutorial() || this.sneakAiming) return false;
          this.sound.unlock();
          this.sneakAiming = true;
          return true;
        },
        endAim: released => {
          if (released && this.sneakAiming) this.releaseSneakThrow();
          else this.cancelSneakAim();
        },
      },
      getParentDashboardUrl: () => this.client.getParentDashboardUrl(),
    });

    this.bindEvents();
  }

  async start() {
    // Load world props, Tamer, and Capture Orb concurrently
    await Promise.all([
      this.world.loadProps(),
      this.vfx.preloadOrb(),
      this.loadTamer(),
    ]);
    this.post.withRenderTarget(() => this.vfx.warmup(this.renderer, this.camera));

    // Load Beacon Town + Sunmeadow Valley backdrop immediately behind Profile Picker
    await this.loadZone("r1_sunmeadow");

    // Begin animation loop immediately so sky, trees, & grass are alive behind Profile Picker!
    this.clock.start();
    this.loop();

    await this.openProfilePicker();
  }

  private getActiveCampfire(): { id: string; label: string; x: number; z: number } {
    const camps = this.world.campfires;
    if (camps.length === 0) return { id: "camp_town", label: "Beacon Town", x: 10, z: -37 };
    let best = camps[0];
    let bestD = Infinity;
    for (const c of camps) {
      const d = Math.hypot(this.tamerPos.x - c.x, this.tamerPos.z - c.z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  private getActiveCampfirePos(): { x: number; z: number } {
    return this.getActiveCampfire();
  }

  private getWaterCenter(): { x: number; z: number; rx: number; rz: number } {
    return this.activeZoneId === "r1_sunmeadow"
      ? { x: -56, z: 36, rx: 18.0, rz: 14.0 }
      : { x: -24, z: 26, rx: 12.0, rz: 9.0 };
  }

  private async loadTamer(gender: PlayerGender = "boy") {
    const spawn = this.world.getZoneSpawn("r1_sunmeadow");
    if (!this.tamer) {
      this.tamerPos.set(spawn.x, terrainHeight(spawn.x, spawn.z), spawn.z);
      this.tamerYaw = spawn.yaw;
    }
    const preferred =
      gender === "girl"
        ? "/assets/monsters/player_girl.glb"
        : "/assets/monsters/player_boy.glb";
    if (this.tamer && this.tamerModelKey === preferred) return;

    let chosenUrl = "/assets/monsters/tamer.glb";
    try {
      const head = await fetch(preferred, { method: "HEAD" });
      if (head.ok) chosenUrl = preferred;
    } catch {
      // Fallback gracefully to tamer.glb
    }
    if (this.tamer && this.tamerModelKey === chosenUrl) return;

    if (this.tamer) {
      this.scene.remove(this.tamer.anchor);
      this.tamer.dispose();
      this.tamer = null;
    }

    this.tamer = await createCreatureActor(chosenUrl, {
      rigKind: "tamer",
      targetHeight: 1.68,
      position: this.tamerPos,
      yaw: this.tamerYaw,
      eyeLightHex: "#ffe09a",
    });
    this.tamerModelKey = chosenUrl;
    this.tamer.setMood(this.world.getMood());
    this.scene.add(this.tamer.anchor);
  }

  // A trainer win spans both the battle HUD and dialogue back on the map.
  private victoryMusic = false;

  private syncReverbZone(indoor = false) {
    this.sound.setReverbZone(
      resolveReverbZone(
        this.activeZoneId ?? "r1_sunmeadow",
        this.tamerPos.x,
        this.tamerPos.z,
        { indoor: indoor || this.mode === "workshop" },
      ),
    );
  }

  private syncMusicZone() {
    this.syncReverbZone();
    if (this.victoryMusic) {
      this.sound.setMusicZone("victory");
      return;
    }
    if (this.mode === "battle") {
      this.sound.setMusicZone("battle");
      return;
    }
    if (this.mode === "profile") {
      this.sound.setMusicZone("town");
      return;
    }
    this.sound.setMusicZone(
      resolveExploreMusicZone(
        this.activeZoneId ?? "r1_sunmeadow",
        this.tamerPos.x,
        this.tamerPos.z,
      ),
    );
  }

  private wildlingTargetHeight(
    speciesId: MonsterSpeciesId,
    context: "world" | "pasture" | "bestiary" = "world",
  ): number {
    const sp = MONSTER_SPECIES[speciesId];
    if (context === "bestiary") {
      return Math.min(2.15, (speciesId === "briarstag" ? 1.95 : 1.38) * sp.scale);
    }
    if (context === "pasture") {
      return (speciesId === "briarstag" ? 1.52 : 0.86) * sp.scale;
    }
    // Authentic Pokemon-style companion scale relative to the 1.68m kid explorer & 1.92m Prof. Ares
    return (speciesId === "briarstag" ? 1.68 : 0.94) * sp.scale;
  }

  private disposeZoneEntities() {
    this.starterCeremony = null;
    this.clearStarterShowcase();
    for (const w of this.wilds) {
      this.scene.remove(w.actor.anchor);
      w.actor.dispose();
    }
    this.wilds = [];
    this.pendingSites.clear();
    this.activeRivalIntro = null;
    this.activeRivalAmbush = null;
    this.stagedRivalNpc = null;
    this.npcWalks = [];
    for (const n of this.npcs) {
      this.scene.remove(n.actor.anchor);
      n.actor.dispose();
    }
    this.npcs = [];
    for (const p of this.pastureActors) {
      this.scene.remove(p.actor.anchor);
      p.actor.dispose();
    }
    this.pastureActors = [];
    if (this.trainerBattleActor) {
      this.scene.remove(this.trainerBattleActor.anchor);
      this.trainerBattleActor.dispose();
      this.trainerBattleActor = null;
    }
  }

  private syncWorldStory() {
    const st = this.state;
    const badges = st?.badges ?? [];
    const storyFlags = st?.storyFlags ?? [];
    const defeatedTrainers = st?.defeatedTrainers ?? [];
    const collectedItems = st?.collectedItems ?? [];

    this.world.setStoryVisuals({
      badges,
      storyFlags,
      defeatedTrainers,
      collectedItems,
      currentZoneId: st?.currentZoneId,
    });

    for (const ch of this.world.chests) {
      ch.opened = st ? st.chestsOpened.includes(ch.id) : false;
      if (ch.beacon) ch.beacon.visible = !ch.opened;
    }

    // Refresh NPC overhead alert indicators
    for (const n of this.npcs) {
      if (n.kind === "trainer" && n.trainer) {
        const defeated = defeatedTrainers.includes(n.trainer.id);
        n.actor.setAlert(defeated || n.trainer.role === "rival" ? "none" : "battle");
      } else if (n.kind === "friendly" && n.friendly && st) {
        const needsStarter =
          n.friendly.id === "prof_ares" &&
          (!st.starterChosen || st.monsters.length === 0);
        const hasReadyQuest = WILDREACH_QUESTS.some((q) => {
          if (q.giverNpcId !== n.friendly!.id) return false;
          const p = this.ui.getQuestProgress(q, st);
          return p.complete && !p.claimed;
        });
        const hasReadyDaily = DAILY_VILLAGER_QUESTS.some((dq) => {
          if (!dq.giverNpcIds.includes(n.friendly!.id)) return false;
          const live = this.dailyQuests.quests.find((q) => q.key === dq.questKey);
          const claimId = dailyQuestClaimId(this.dailyQuests.day, dq.questKey);
          return Boolean(live?.done) && !st.claimedQuests.includes(claimId);
        });
        n.actor.setAlert(needsStarter || hasReadyQuest || hasReadyDaily ? "quest" : "talk");
      }
    }
  }

  private async loadZone(
    zoneId: PlayableZoneId,
    spawnOverride?: { x: number; z: number; yaw?: number },
  ) {
    const seq = ++this.zoneLoadSeq;
    this.compassActivating = null;
    this.activeZoneId = zoneId;
    this.syncReverbZone();
    this.disposeZoneEntities();
    this.world.setZone(zoneId);
    this.syncWorldStory();

    const defaultSpawn = this.world.getZoneSpawn(zoneId);
    const spawn = spawnOverride ?? defaultSpawn;
    this.tamerPos.set(spawn.x, terrainHeight(spawn.x, spawn.z), spawn.z);
    // Recheck saved ground against today's terrain and story gates before
    // placing either actor. Explicit arch and introduction spawns stay intact.
    if ("zoneId" in spawn) {
      this.world.resolveWorldPosition(this.tamerPos, 0.55);
    }
    const { x: sx, z: sz } = this.tamerPos;
    // Seed local map fog for the safe settlement town + any already-cleared landmarks in this zone
    const priorPoints: Array<{ x: number; z: number }> = [{ x: sx, z: sz }];
    if (this.state) {
      const defeated = new Set(this.state.defeatedTrainers);
      for (const tr of TRAINERS) {
        if (tr.zoneId === zoneId && defeated.has(tr.id)) {
          priorPoints.push({ x: tr.x, z: tr.z });
        }
      }
      const opened = new Set(this.state.chestsOpened);
      for (const ch of this.world.chests) {
        if (opened.has(ch.id)) {
          priorPoints.push({ x: ch.x, z: ch.z });
        }
      }
    }
    this.mapFog?.seedZoneOnEnter(zoneId, priorPoints);
    this.camLookTarget.set(sx, this.tamerPos.y + 1.35, sz);
    const syaw = spawn.yaw ?? defaultSpawn.yaw;
    this.tamerYaw = syaw;
    this.partnerPos.set(sx + 1.5, terrainHeight(sx + 1.5, sz + 0.8), sz + 0.8);
    this.partnerYaw = syaw;
    if (this.tamer) {
      this.tamer.anchor.position.copy(this.tamerPos);
      this.tamer.anchor.rotation.y = this.tamerYaw;
    }
    if (this.partner) {
      this.partner.anchor.position.copy(this.partnerPos);
      this.partner.anchor.rotation.y = this.partnerYaw;
    }

    // Spawn all regional 3D Friendly NPCs & Trainers immediately
    const gender: PlayerGender = this.state?.gender ?? "boy";
    for (const def of FRIENDLY_NPCS) {
      if (def.zoneId !== zoneId) continue;
      const pos = new THREE.Vector3(def.x, terrainHeight(def.x, def.z), def.z);
      const actor = createNpcActor({
        kind: def.visualKind,
        position: pos,
        yaw: def.yaw,
      });
      actor.anchor.visible = this.mode === "explore";
      this.scene.add(actor.anchor);
      this.npcs.push({
        id: def.id,
        kind: "friendly",
        friendly: def,
        actor,
        pos,
        baseYaw: def.yaw,
        aggroCooldown: 0,
      });
    }
    for (const def of TRAINERS) {
      if (def.zoneId !== zoneId) continue;
      if (def.role === "rival" && this.state && rivalHasLeft(def.id, this.state)) continue;
      const pos = new THREE.Vector3(def.x, terrainHeight(def.x, def.z), def.z);
      const actor = createNpcActor({
        kind: resolveTrainerVisual(def, gender),
        position: pos,
        yaw: def.yaw,
      });
      actor.anchor.visible = this.mode === "explore" && def.role !== "rival";
      this.scene.add(actor.anchor);
      this.npcs.push({
        id: def.id,
        kind: "trainer",
        trainer: def,
        actor,
        pos,
        baseYaw: def.yaw,
        aggroCooldown: 0,
      });
    }
    this.syncWorldStory();

    // Spawn regional roaming wild Wildlings & Beacon Town Meadow Pasture asynchronously
    void this.spawnWildEcosystem(zoneId, seq);
    if (zoneId === "r1_sunmeadow") {
      void this.spawnMeadowPasture(seq);
      if (!this.state || !this.state.starterChosen || this.state.monsters.length === 0) {
        void this.ensurePlazaStarters(seq);
      }
    }
  }

  private async ensurePlazaStarters(seq = this.zoneLoadSeq) {
    if (this.activeZoneId !== "r1_sunmeadow") return;
    if (this.starterShowcase.length === 3) {
      for (const s of this.starterShowcase) s.actor.anchor.visible = true;
      return;
    }
    this.clearStarterShowcase();
    const sh = this.world.shrinePos;
    // Stand the 3 starters right on Beacon Town's sunlit Welcome Plaza beside Survey Hall!
    const offsets: [MonsterSpeciesId, number, number, number][] = [
      ["emberfox", sh.x - 1.95, sh.z - 0.1, 0.28],
      ["twigkin", sh.x, sh.z - 1.35, 0.0],
      ["dewshell", sh.x + 1.95, sh.z - 0.1, -0.28],
    ];
    for (const [id, x, z, yaw] of offsets) {
      if (seq !== this.zoneLoadSeq) return;
      const sp = MONSTER_SPECIES[id];
      const pos = new THREE.Vector3(x, terrainHeight(x, z), z);
      try {
        const actor = await createCreatureActor(sp.modelPath, {
          rigKind: sp.rigKind,
          targetHeight: this.wildlingTargetHeight(id, "world"),
          position: pos,
          yaw,
          eyeLightHex: sp.accentHex,
        });
        if (seq !== this.zoneLoadSeq) {
          actor.dispose();
          return;
        }
        actor.setMood(this.world.getMood());
        actor.anchor.visible = this.mode === "explore" || this.mode === "starter";
        this.starterShowcase.push({ speciesId: id, actor });
        enqueueWorldMount(() => {
          if (seq !== this.zoneLoadSeq) return;
          this.scene.add(actor.anchor);
        });
      } catch (err) {
        console.warn(`[MonsterGame] Failed to spawn plaza starter ${id}:`, err);
      }
    }
  }

  private async spawnWildEcosystem(zoneId: PlayableZoneId, seq: number) {
    for (const spec of SCRIPTED[zoneId]) {
      if (seq !== this.zoneLoadSeq) return;
      await this.spawnWild(spec, seq);
    }
    for (const site of HABITATS[zoneId]) {
      if (seq !== this.zoneLoadSeq) return;
      await this.populateSite(site, seq);
    }
  }

  private populateSite(site: HabitatSite, seq: number) {
    const player = this.battle?.savedTamerPos ?? this.tamerPos;
    if (Math.hypot(site.x - player.x, site.z - player.z) < 12) {
      this.pendingSites.set(site, 3);
      return;
    }
    const key = `${this.activeZoneId}:${site.id}`;
    return this.spawnWild(rollWild(site, this.lastSpecies.get(key)), seq);
  }

  private placeWild(site: HabitatSite, pos: THREE.Vector3): boolean {
    const player = this.battle?.savedTamerPos ?? this.tamerPos;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * site.roamRadius * 0.65;
      pos.set(site.x + Math.cos(angle) * radius, 0, site.z + Math.sin(angle) * radius);
      this.world.resolveWorldPosition(pos, 0.55);
      if (pos.y < -0.1 || Math.hypot(pos.x - site.x, pos.z - site.z) > site.roamRadius) continue;
      if (isInSafeSettlement(this.activeZoneId, pos.x, pos.z, 3.0)) continue;
      if (Math.hypot(pos.x - player.x, pos.z - player.z) < 12) continue;
      if (this.wilds.some(w => w.active && w.pos.distanceTo(pos) < 3)) continue;
      if (this.npcs.some(n => n.pos.distanceTo(pos) < 2)) continue;
      return true;
    }
    return false;
  }

  private async spawnWild(spec: WildSpawnSpec, seq: number) {
    const sp = MONSTER_SPECIES[spec.speciesId];
    // A reload after the rival scene skips its staging. Spawn at the same
    // roadside perch before mounting, not across the meadow at the roaming home.
    const firstHunt = spec.id === "r1-puffowl-1" && this.isAwaitingFirstHuntTutorial();
    const x = firstHunt ? -1.6 : spec.homeX;
    const z = firstHunt ? -4.2 : spec.homeZ;
    const pos = new THREE.Vector3(x, terrainHeight(x, z), z);
    try {
      const actor = await createCreatureActor(sp.modelPath, {
        rigKind: sp.rigKind,
        targetHeight: this.wildlingTargetHeight(spec.speciesId, "world"),
        position: pos,
        yaw: Math.random() * Math.PI * 2,
        eyeLightHex: sp.accentHex,
        mass: massForSpecies(spec.speciesId),
      });
      if (seq !== this.zoneLoadSeq) {
        actor.dispose();
        return;
      }
      if (spec.site) {
        // Re-check after loading: the player may have moved during the await.
        if (!this.placeWild(spec.site, pos)) {
          actor.dispose();
          this.pendingSites.set(spec.site, 3);
          return;
        }
        spec.homeX = pos.x;
        spec.homeZ = pos.z;
        actor.anchor.position.copy(pos);
        this.lastSpecies.set(`${this.activeZoneId}:${spec.id}`, spec.speciesId);
      }
      const shouldShow =
        !spec.guardianOnly || (this.state ? guardianUnlocked(this.state) : false);
      actor.setMood(this.world.getMood());
      actor.anchor.visible = shouldShow && this.mode === "explore";
      this.wilds.push({
        spec,
        actor,
        pos,
        yaw: actor.anchor.rotation.y,
        target: pos.clone(),
        waitTimer: 1 + Math.random() * 2.5,
        active: shouldShow,
        respawnTimer: 0,
        reactCooldown: 0,
        wasNearTamer: false,
      });
      enqueueWorldMount(() => {
        if (seq !== this.zoneLoadSeq) return;
        this.scene.add(actor.anchor);
      });
    } catch (err) {
      if (spec.site && seq === this.zoneLoadSeq) this.pendingSites.set(spec.site, 10);
      console.warn(`[MonsterGame] Failed to spawn ${spec.speciesId}:`, err);
    }
  }

  private async spawnMeadowPasture(seq: number) {
    if (!this.state || this.activeZoneId !== "r1_sunmeadow") return;
    // Only show boxed/camp Wildlings (!m.inParty) in Beacon Town's pen — never active party members!
    const pastureList = this.state.monsters
      .filter((m) => !m.inParty)
      .slice(0, 4);
    const spots: Array<[number, number]> = [
      [-24.5, -34],
      [-19.5, -33.5],
      [-23.5, -30],
      [-19.2, -30.2],
    ];
    const loaded = await Promise.all(
      pastureList.map(async (mon, idx) => {
        const sp = MONSTER_SPECIES[mon.speciesId];
        const [px, pz] = spots[idx % spots.length];
        const pos = new THREE.Vector3(px, terrainHeight(px, pz), pz);
        try {
          const actor = await createCreatureActor(sp.modelPath, {
            rigKind: sp.rigKind,
            targetHeight: this.wildlingTargetHeight(mon.speciesId, "pasture"),
            position: pos,
            yaw: Math.random() * Math.PI * 2,
            eyeLightHex: sp.accentHex,
          });
          return { speciesId: mon.speciesId, actor, pos };
        } catch {
          return null;
        }
      }),
    );
    if (seq !== this.zoneLoadSeq) {
      for (const item of loaded) item?.actor.dispose();
      return;
    }
    for (const item of loaded) {
      if (!item) continue;
      item.actor.setMood(this.world.getMood());
      item.actor.anchor.visible = this.mode === "explore";
      this.scene.add(item.actor.anchor);
      this.pastureActors.push({
        speciesId: item.speciesId,
        actor: item.actor,
        pos: item.pos,
        target: item.pos.clone(),
        yaw: item.actor.anchor.rotation.y,
        waitTimer: 1.5 + Math.random() * 2.5,
      });
    }
  }

  private getBaseExposure(): number {
    const mood = this.world.getMood();
    if (mood === "slateStudio") return 1.04;
    const dn = this.world.getDayNightState();
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.9, 0.81, dn.sunsetFactor),
      0.95,
      dn.nightFactor,
    );
  }

  private syncActorMoods(mood: WorldMood) {
    this.tamer?.setMood(mood);
    this.partner?.setMood(mood);
    this.bestiaryActor?.setMood(mood);
    this.trainerBattleActor?.setMood(mood);
    for (const w of this.wilds) w.actor.setMood(mood);
    for (const p of this.pastureActors) p.actor.setMood(mood);
    for (const s of this.starterShowcase) s.actor.setMood(mood);
  }

  private syncStudioBounceLight() {
    if (this.mode === "bestiary") {
      // Soft wide warm-balanced studio fill elevated cleanly off the pedestal floor so lower chest & hind legs read clearly with ZERO floor hotspot!
      this.studioBounceTarget.position.set(0, 0.54, 0.05);
      this.studioBounceSpot.position.set(0.72, 0.92, 2.45);
      this.studioBounceSpot.color.setHex(0xd2efe8);
      this.studioBounceSpot.intensity = 2.55;
      this.studioUnderFill.position.set(-1.1, 0.78, 1.95);
      this.studioUnderFill.color.setHex(0xffe7c9);
      this.studioUnderFill.intensity = 1.38;
    } else if (this.mode === "starter") {
      const sh = this.world.shrinePos;
      const sy = terrainHeight(sh.x, sh.z - 2.0);
      this.studioBounceTarget.position.set(sh.x, sy + 0.68, sh.z - 2.0);
      this.studioBounceSpot.position.set(sh.x, sy + 0.18, sh.z - 0.1);
      this.studioBounceSpot.color.setHex(0xd4eee8);
      this.studioBounceSpot.intensity = 1.15;
      this.studioUnderFill.position.set(sh.x, sy + 0.22, sh.z - 1.2);
      this.studioUnderFill.color.setHex(0xf5e8cf);
      this.studioUnderFill.intensity = 0.55;
    } else {
      this.studioBounceSpot.intensity = 0;
      this.studioUnderFill.intensity = 0;
    }
  }

  private resolveWorldPositionSafe(
    pos: THREE.Vector3,
    radius: number,
    fallbackDirX = 1,
    fallbackDirZ = 0,
    extraColliders?: ReadonlyArray<{ x: number; z: number; r: number }>,
  ): { pushed: boolean; opposing: boolean; nx: number; nz: number } {
    const startX = pos.x;
    const startZ = pos.z;
    const fLen = Math.hypot(fallbackDirX, fallbackDirZ);
    const fnx = fLen > 1e-4 ? fallbackDirX / fLen : 1;
    const fnz = fLen > 1e-4 ? fallbackDirZ / fLen : 0;

    const wc = this.getWaterCenter();
    if (Math.hypot(pos.x - wc.x, pos.z - wc.z) < 1e-4) {
      pos.x = wc.x + fnx * 0.02;
      pos.z = wc.z + fnz * 0.02;
    }

    // Track push normals across individual colliders so narrow opposing pinch-wedges are detected immediately!
    const pushNormals: Array<[number, number]> = [];
    const colliders = this.world.getColliders();
    for (const c of colliders) {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d < 1e-4) {
        const minD = c.r + radius + 0.002;
        pos.x = c.x + fnx * minD;
        pos.z = c.z + fnz * minD;
        pushNormals.push([fnx, fnz]);
      } else if (d < c.r + radius) {
        pushNormals.push([dx / d, dz / d]);
      }
    }

    this.world.resolveWorldPosition(pos, radius);

    if (extraColliders && extraColliders.length > 0) {
      for (const c of extraColliders) {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const d = Math.hypot(dx, dz);
        const minD = c.r + radius;
        if (d < 1e-4) {
          pos.x = c.x + fnx * (minD + 0.002);
          pos.z = c.z + fnz * (minD + 0.002);
          pushNormals.push([fnx, fnz]);
        } else if (d < minD) {
          const nx = dx / d;
          const nz = dz / d;
          pos.x = c.x + nx * minD;
          pos.z = c.z + nz * minD;
          pushNormals.push([nx, nz]);
        }
      }
      pos.y = terrainHeight(pos.x, pos.z);
    }

    let opposing = false;
    for (let i = 0; i < pushNormals.length && !opposing; i++) {
      for (let j = i + 1; j < pushNormals.length; j++) {
        if (
          pushNormals[i][0] * pushNormals[j][0] + pushNormals[i][1] * pushNormals[j][1] <
          -0.05
        ) {
          opposing = true;
          break;
        }
      }
    }

    const pushX = pos.x - startX;
    const pushZ = pos.z - startZ;
    const pushLen = Math.hypot(pushX, pushZ);
    if (pushLen > 0.00015) {
      return {
        pushed: true,
        opposing,
        nx: pushX / pushLen,
        nz: pushZ / pushLen,
      };
    }
    return { pushed: false, opposing, nx: 0, nz: 0 };
  }

  /**
   * Unified production explore locomotion & swept collision integrator.
   * Used identically by BOTH `updateExplore()` and `runPhysicsEdgeChecksForQa()`!
   * - Preserves 100% real elapsed time down to 8 FPS (outer clamp 0.125s)
   * - Fixed micro-substeps <= 1/60s with exact analytical exponential damping displacement
   * - 2-pass multi-collider depenetration + opposing-wedge stall detection across ALL frame rates
   */
  private stepExploreLocomotion(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    moveInputX: number,
    moveInputZ: number,
    maxSpeed: number,
    frameDt: number,
    radius: number,
    extraColliders?: ReadonlyArray<{ x: number; z: number; r: number }>,
  ): { actualSpeed: number; wedged: boolean } {
    const dt = Math.min(0.125, Math.max(0, frameDt));
    if (dt <= 1e-6) {
      return { actualSpeed: 0, wedged: false };
    }

    const inputMag = Math.hypot(moveInputX, moveInputZ);
    const hasInput = inputMag > 1e-4;
    const dirX = hasInput ? moveInputX / inputMag : 0;
    const dirZ = hasInput ? moveInputZ / inputMag : 0;
    const targetVx = hasInput ? dirX * maxSpeed : 0;
    const targetVz = hasInput ? dirZ * maxSpeed : 0;
    const dampRate = hasInput ? 10 : 12;

    const frameStartX = pos.x;
    const frameStartZ = pos.z;

    // Fixed micro-substeps (<= 1/60s) so 15, 30, 60, and 120 FPS execute identical swept physics!
    const MAX_SUB_DT = 1 / 60;
    const steps = Math.max(1, Math.ceil(dt / MAX_SUB_DT - 1e-6));
    const subDt = dt / steps;
    const decay = Math.exp(-dampRate * subDt);
    const exactAvgFactor = (1 - decay) / (dampRate * subDt);

    let contactedAny = false;
    let wedged = false;

    for (let s = 0; s < steps; s++) {
      const subStartX = pos.x;
      const subStartZ = pos.z;

      // Exact analytical integral of exponential velocity damping over subDt (<0.05% FPS spread!)
      const prevVx = vel.x;
      const prevVz = vel.z;
      const nextVx = targetVx + (prevVx - targetVx) * decay;
      const nextVz = targetVz + (prevVz - targetVz) * decay;
      let stepVx = targetVx + (prevVx - targetVx) * exactAvgFactor;
      let stepVz = targetVz + (prevVz - targetVz) * exactAvgFactor;
      vel.x = nextVx;
      vel.z = nextVz;

      const plannedSubSpeed = Math.hypot(stepVx, stepVz);
      const fbX =
        plannedSubSpeed > 0.01 ? -stepVx : hasInput ? -dirX : -Math.sin(this.tamerYaw);
      const fbZ =
        plannedSubSpeed > 0.01 ? -stepVz : hasInput ? -dirZ : -Math.cos(this.tamerYaw);

      pos.x += stepVx * subDt;
      pos.z += stepVz * subDt;

      let prevNx = 0;
      let prevNz = 0;
      let hadPass1 = false;
      let contactedSub = false;
      let opposingSub = false;

      // 2-pass iterative depenetration across world colliders + pond rim + arena boundary + extraColliders
      for (let pass = 0; pass < 2; pass++) {
        const res = this.resolveWorldPositionSafe(pos, radius, fbX, fbZ, extraColliders);
        if (res.opposing) opposingSub = true;
        if (res.pushed) {
          contactedSub = true;
          contactedAny = true;
          if (pass === 1 && hadPass1 && res.nx * prevNx + res.nz * prevNz < -0.35) {
            opposingSub = true;
          }
          if (opposingSub) {
            vel.x = 0;
            vel.z = 0;
            stepVx = 0;
            stepVz = 0;
            wedged = true;
            break;
          }
          // Project velocity onto obstacle tangent for silky diagonal wall-sliding
          const vn = vel.x * res.nx + vel.z * res.nz;
          if (vn < 0) {
            vel.x -= vn * res.nx;
            vel.z -= vn * res.nz;
          }
          const svn = stepVx * res.nx + stepVz * res.nz;
          if (svn < 0) {
            stepVx -= svn * res.nx;
            stepVz -= svn * res.nz;
          }
          if (pass === 0) {
            prevNx = res.nx;
            prevNz = res.nz;
            hadPass1 = true;
          }
        } else {
          break;
        }
      }

      if (contactedSub) {
        const subDisp = Math.hypot(pos.x - subStartX, pos.z - subStartZ);
        const actualSubSpeed = subDisp / subDt;
        // Opposing-wedge & head-on stall detection: zero velocity cleanly so actor never jitters or runs in place
        const stallThresh = opposingSub
          ? 0.18
          : Math.min(0.18, plannedSubSpeed * 0.35);
        if (actualSubSpeed < stallThresh) {
          vel.x = 0;
          vel.z = 0;
          if (opposingSub) wedged = true;
        }
      }
    }

    const actualVx = (pos.x - frameStartX) / dt;
    const actualVz = (pos.z - frameStartZ) / dt;
    let actualSpeed = Math.hypot(actualVx, actualVz);

    if (wedged || (contactedAny && actualSpeed < 0.06)) {
      vel.x = 0;
      vel.z = 0;
      if (actualSpeed < 0.18) {
        actualSpeed = 0;
      }
    } else if (contactedAny) {
      const velSpd = Math.hypot(vel.x, vel.z);
      if (velSpd > actualSpeed + 0.08) {
        vel.x = actualVx;
        vel.z = actualVz;
      }
    }

    return { actualSpeed, wedged };
  }

  private resolveActorMultiPass(
    pos: THREE.Vector3,
    radius: number,
    passes = 2,
    fallbackDirX = 1,
    fallbackDirZ = 0,
  ): THREE.Vector3 {
    for (let i = 0; i < passes; i++) {
      const beforeX = pos.x;
      const beforeZ = pos.z;
      this.resolveWorldPositionSafe(pos, radius, fallbackDirX, fallbackDirZ);
      if (i > 0 && Math.hypot(pos.x - beforeX, pos.z - beforeZ) < 0.0001) {
        break;
      }
    }
    return pos;
  }

  private applyBattleStance(actor: CreatureActor | null, pos: THREE.Vector3, yaw: number) {
    if (!actor) return;
    actor.cancelMelee();
    pos.y = terrainHeight(pos.x, pos.z);
    const slope = terrainSlope(pos.x, pos.z);
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    actor.anchor.position.copy(pos);
    actor.anchor.rotation.y = yaw;
    actor.setLocomotion({
      speed: 0,
      slopePitch: -(slope.hx * fwdX + slope.hz * fwdZ) * 0.42,
      slopeRoll: (slope.hx * rightX + slope.hz * rightZ) * 0.34,
      inBattle: true,
    });
  }

  private applyMood(mood: WorldMood) {
    this.world.setMood(mood);
    this.world.setEnvironmentMap(createStylizedEnvMap(this.renderer, mood));
    this.post.setMood(mood);
    this.syncActorMoods(mood);
    this.exposureTarget = this.getBaseExposure();
  }

  private fieldPose() {
    return { x: this.tamerPos.x, z: this.tamerPos.z, yaw: wrapAngle(this.tamerYaw), camYaw: wrapAngle(this.camYaw) };
  }

  private beginFieldVisit(saveArrival = false) {
    if (!this.state) return;
    this.checkpoint = new FieldCheckpoint(this.state, this.fieldPose(),
      (id, visit, position) =>
        this.client.savePosition(id, visit, position, this.mapFog?.getEncoded(position.zoneId)));
    if (saveArrival) this.checkpoint.flush(performance.now(), true);
  }

  private flushPosition = () => this.checkpoint?.flush();

  private async openProfilePicker() {
    this.flushPosition();
    this.checkpoint = undefined;
    this.victoryMusic = false;
    this.mode = "profile";
    ++this.dailyQuestSeq;
    this.dailyQuests = { day: "", quests: [] };
    this.firstHuntTutorial = null;
    this.activeRivalIntro = null;
    this.activeRivalAmbush = null;
    this.npcWalks = [];
    this.ui.setExploreTutorialOverlay(null);
    this.ui.setWorldAlertBubble(null);
    this.syncStudioBounceLight();
    this.clearStarterShowcase();
    this.clearBestiaryActor();
    this.disposeWorkshopRoom();
    this.applyMood(this.savedExploreMood);
    const profiles = await this.client.listProfiles();
    this.ui.showProfilePicker(profiles);
  }

  private async selectProfile(profileId: string) {
    const st = await this.client.loadState(profileId);
    await this.enterProfile(st);
  }

  private async createProfile(input: {
    name: string;
    cloakColor: MonsterSaveState["cloakColor"];
    gradeBand: MonsterSaveState["gradeBand"];
    gender: PlayerGender;
    curriculumId?: string;
  }) {
    const created = await this.client.createProfile(input);
    await this.enterProfile(created.state);
  }

  private async customizeProfile(
    profile: MonsterProfile,
    updates: {
      name: string;
      cloakColor: CloakColorId;
      gender: PlayerGender;
      curriculumId?: string;
    },
  ) {
    try {
      const current = await this.client.loadState(profile.profileId);
      await this.client.sendAction(current, {
        type: "update_profile",
        name: updates.name,
        cloakColor: updates.cloakColor,
        gender: updates.gender,
      });
      if (
        updates.curriculumId &&
        updates.curriculumId !== (profile.curriculumId ?? MATH_CURRICULUM_ID)
      ) {
        await this.client.setProfileCurriculum(
          profile.profileId,
          updates.curriculumId,
        );
        if (this.state?.profileId === profile.profileId) {
          this.applyActiveCurriculumChange(updates.curriculumId);
        }
      }
      const refreshed = await this.client.listProfiles();
      if (this.mode === "profile") {
        this.ui.showProfilePicker(refreshed);
      }
      this.ui.toast(`Updated ${updates.name}!`, 2000);
    } catch {
      this.ui.toast("Could not save profile changes right now.", 2400);
    }
  }

  private applyActiveCurriculumChange(nextCurriculumId: string) {
    if (!this.state) return;
    const cleanId = nextCurriculumId.trim() || MATH_CURRICULUM_ID;
    this.state.curriculumId = cleanId;
    this.client.setProfile(this.state.profileId, this.state.gradeBand, cleanId);
    this.workshopRoom?.setConceptMode(cleanId !== MATH_CURRICULUM_ID);
    this.syncExploreHud();
  }

  private async deleteProfile(profile: MonsterProfile, confirmName: string) {
    const result = await this.client.deleteProfile(
      profile.profileId,
      confirmName,
    );
    clearLastPlayedProfileId(profile.profileId);
    if (this.state?.profileId === profile.profileId) {
      this.state = null;
    }
    if (this.mode === "profile") {
      this.ui.showProfilePicker(result.profiles);
      this.ui.showProfileDeletedNotice(result.deletedName || profile.name);
    }
  }

  private mathGateTutorHooks(opts?: { inBattle?: boolean }) {
    const graphId = this.state?.curriculumId || MATH_CURRICULUM_ID;
    return {
      curriculumId: this.state?.curriculumId,
      onSpeak: (t: string) => void this.client.speakText(t),
      onStopSpeech: () => this.client.stopSpeech(),
      onFetchDemo: (topicId: string) => this.client.fetchDemo(topicId),
      onAckDemo: (topicId: string) => {
        if (!this.state) return;
        return this.client.ackDemo(this.state.profileId, topicId).then(() => {});
      },
      onFetchExplain: (p: Problem) => this.client.fetchExplain(p),
      onFetchWalkthrough: (p: Problem) => this.client.fetchWalkthrough(p),
      onRecordSkip: (p: Problem) => void this.client.recordSkip(p),
      onGradeFreeText: (req: Parameters<MathGateClient["gradeConceptAnswer"]>[0]) =>
        this.client.gradeConceptAnswer(req),
      onPeekZoomTopic: (topicId: string) =>
        this.client.fetchTopicPlate(graphId, topicId),
      onJumpToWorkshop: (topicId: string) => {
        if (opts?.inBattle || this.mode === "battle") {
          void this.tacticalRetreatToWorkshop(topicId);
        } else {
          this.sneakBusy = false;
          void this.enterWorkshop(topicId);
        }
      },
    };
  }

  private recordMathGateResult(problem: Problem, res: MathGateResult) {
    // If skipped via "I don't know" on try 0, onRecordSkip already recorded it!
    if (res.usedWalkthrough && res.answer === -1) return;
    // For concept/free_text items, pass res.correct (not res.firstTry) so a 4-choice
    // scaffold pass (assistLevel: 2) is classified as SM-2 "aided_pass", not "miss".
    const isConcept =
      problem.input?.kind === "free_text" ||
      (this.state?.curriculumId != null && this.state.curriculumId !== "math");
    const recordedCorrect = isConcept ? res.correct : res.firstTry;
    void this.client.recordAttempt(problem, recordedCorrect, res.solveMs, res.aided, {
      assistLevel: res.assistLevel,
      itemKind: res.itemKind ?? problem.itemKind,
    });
  }

  private async enterProfile(st: MonsterSaveState) {
    this.state = st;
    this.mapFog?.loadProfile(st.profileId, st.exploredFog);
    setLastPlayedProfileId(st.profileId);
    this.client.setProfile(st.profileId, st.gradeBand, st.curriculumId);
    await this.loadTamer(st.gender);
    const cloakHex =
      CLOAK_COLORS.find((c) => c.id === st.cloakColor)?.hex ?? "#4d7c5d";
    this.tamer?.setCloakAccent(cloakHex);

    const hasStarter = st.starterChosen && st.monsters.length > 0;
    const targetZone: PlayableZoneId = hasStarter
      ? st.currentZoneId
      : "r1_sunmeadow";

    if (!hasStarter && this.partner) {
      this.scene.remove(this.partner.anchor);
      this.partner.dispose();
      this.partner = null;
      this.partnerSpeciesId = null;
    }

    // Classic Pokemon opening: new explorers spawn inside walled Beacon Town with 0 Wildlings
    // facing north toward Professor Ares at Survey Hall!
    await this.loadZone(
      targetZone,
      hasStarter ? st.position : { x: 0, z: -33, yaw: Math.PI },
    );

    this.camYaw = hasStarter ? st.position?.camYaw ?? 0 : 0;
    this.beginFieldVisit();
    if (!hasStarter) {
      this.camPitch = 0.28;
      this.camDist = 9.0;
    }
    await this.enterExploreMode();
    const flagId = "beacon_welcome_seen";
    if (!hasStarter && !st.storyFlags.includes(flagId)) {
      this.ui.showDialogue({
        speaker: "Beacon Town",
        role: "Explorer Guide",
        lines: [
          this.ui.touch
            ? "Welcome to Beacon Town! Drag the stick to walk. Push it to the edge to run. Swipe the world to look around."
            : "Welcome to Beacon Town! Use W, A, S and D to walk. Use the arrow keys to look around.",
          this.ui.touch
            ? "See a yellow ? above someone’s head? They have something important to tell you. Walk up and tap Talk."
            : "See a yellow ? above someone’s head? They have something important to tell you. Walk up and press E to talk.",
          "Look to the left of the big round map. Go talk to Professor Ares there to choose your first Wildling!",
        ],
        onClose: () => {
          if (!this.state || this.state.profileId !== st.profileId) return;
          this.state = { ...this.state, storyFlags: [...this.state.storyFlags, flagId] };
          // A late reply must not replace newer progress or a different explorer.
          void this.client.sendAction(this.state, { type: "set_flag", flagId }).catch(() => {});
        },
      });
    } else if (hasStarter) {
      void this.maybeResumeOnboardingPlacement();
    }
  }

  private async maybeResumeOnboardingPlacement() {
    if (!this.state || this.placementActive) return;
    if (!this.state.starterChosen || this.state.monsters.length === 0) return;
    if (this.state.storyFlags.includes("placement_complete")) return;
    if (typeof this.client?.fetchPlacementStatus !== "function") return;
    const profileId = this.state.profileId;
    const status = await this.client.fetchPlacementStatus(profileId);
    if (!this.state || this.state.profileId !== profileId || this.placementActive) return;
    if (!status.needed) return;
    const lead = getPartyMonsters(this.state)[0] ?? this.state.monsters[0];
    const speciesId: MonsterSpeciesId = lead?.speciesId ?? "emberfox";
    const pName = lead?.nickname || MONSTER_SPECIES[speciesId].name;
    const aresNpc = this.npcs.find((n) => n.id === "prof_ares") ?? null;
    this.promptOnboardingPlacement(aresNpc, pName, speciesId, true);
  }

  private promptOnboardingPlacement(
    aresNpc: WorldNpcInstance | null,
    pName: string,
    speciesId: MonsterSpeciesId,
    resuming = false,
  ) {
    if (!this.state) return;
    const isCustomCurriculum = Boolean(
      this.state.curriculumId && this.state.curriculumId !== MATH_CURRICULUM_ID,
    );
    const intro = getPlacementIntroDialogue(this.state, pName, speciesId);
    const lines = resuming
      ? [
          `Welcome back, ${this.state.name || "Explorer"}! Let's finish calibrating your Field Comms before you head out.`,
          ...intro.lines.slice(2),
        ]
      : intro.lines;
    this.faceNpcInDialogue(aresNpc);
    const actions: DialogueAction[] = isCustomCurriculum
      ? [
          {
            label: "Brand new to this topic (Start at Basics)",
            variant: "emerald",
            onClick: () => {
              void this.finishOnboardingPlacement(aresNpc, [], 0, pName, speciesId);
            },
          },
          {
            label: "I know some basics (Quick Field Check)",
            variant: "teal",
            onClick: () => {
              void this.runOnboardingPlacement(
                aresNpc,
                pName,
                speciesId,
                "intermediate",
              );
            },
          },
        ]
      : [
          {
            label: "Start Field Check!",
            variant: "emerald",
            onClick: () => {
              void this.runOnboardingPlacement(aresNpc, pName, speciesId);
            },
          },
          {
            label: "Start From Beginning",
            variant: "secondary",
            onClick: () => {
              void this.finishOnboardingPlacement(aresNpc, [], 0, pName, speciesId);
            },
          },
        ];
    this.ui.showDialogue({
      speaker: intro.speaker,
      role: intro.role ?? "Lead Field Researcher",
      portraitId: intro.portraitId ?? "prof_ares",
      lines,
      actions,
    });
  }

  private async enterStarterShrine() {
    this.keys.clear();
    this.mode = "starter";
    this.syncStudioBounceLight();
    this.applyMood("sunlitMeadow");
    // Keep Beacon Town, your explorer, Professor Ares, and the live plaza starters ALL visible!
    this.setOverworldActorsVisible(true);
    await this.ensurePlazaStarters(this.zoneLoadSeq);
    for (const s of this.starterShowcase) {
      s.actor.anchor.visible = true;
      s.actor.setHighlight(false);
    }

    const sh = this.world.shrinePos;
    const aresNpc = this.npcs.find((n) => n.id === "prof_ares") ?? null;
    const aresStart = aresNpc
      ? aresNpc.actor.anchor.position.clone()
      : new THREE.Vector3(-12, terrainHeight(-12, -43), -43);
    const aresTarget = new THREE.Vector3(
      sh.x - 3.95,
      terrainHeight(sh.x - 3.95, sh.z + 0.2),
      sh.z + 0.2,
    );
    const tamerStart = this.tamerPos.clone();
    const tamerTarget = new THREE.Vector3(
      sh.x,
      terrainHeight(sh.x, sh.z + 3.2),
      sh.z + 3.2,
    );

    // Pass between the west lamp and the Atlas model, then follow the south rim.
    const tamerPath = new THREE.CatmullRomCurve3([
      tamerStart,
      new THREE.Vector3(sh.x - 7.6, sh.y, sh.z + 0.5),
      new THREE.Vector3(sh.x - 4.7, sh.y, sh.z + 2.9),
      new THREE.Vector3(sh.x - 3.2, sh.y, sh.z + 3.5),
      tamerTarget,
    ]);
    const walkDist = Math.max(aresStart.distanceTo(aresTarget), tamerPath.getLength());
    const walkDur = THREE.MathUtils.clamp(walkDist / 4.2, 0.85, 3.8);

    this.starterCeremony = {
      phase: "walking",
      elapsed: 0,
      duration: walkDur,
      aresNpc,
      aresStart,
      aresTarget,
      tamerPath,
      camStartYaw: this.camYaw,
      camStartPitch: this.camPitch,
      camStartDist: this.camDist,
      camTargetYaw: 0.14,
      camTargetPitch: 0.22,
      camTargetDist: 7.5,
      focusSpeciesId: "emberfox",
    };

    // Hide explore HUD cleanly while Professor Ares walks us over to the 3 starters!
    this.ui.closeDialogue();
    this.ui.setModeVisibility("starter");
    if (aresNpc) {
      aresNpc.actor.setAlert("none");
      aresNpc.actor.setWalking(true);
      aresNpc.actor.playEmote("wave");
    }
    this.ui.toast("Professor Ares leads you over to the three starters...", 2200);
  }

  private focusStarter(speciesId: MonsterSpeciesId) {
    this.sound.unlock();
    this.sound.playUiPop(1.18);
    if (this.starterCeremony) {
      this.starterCeremony.focusSpeciesId = speciesId;
    }
    for (const entry of this.starterShowcase) {
      const sel = entry.speciesId === speciesId;
      entry.actor.setHighlight(sel);
      if (sel) entry.actor.playAction("cheer");
    }
  }

  private clearStarterShowcase() {
    for (const entry of this.starterShowcase) {
      this.scene.remove(entry.actor.anchor);
      entry.actor.dispose();
    }
    this.starterShowcase = [];
  }

  private async confirmStarter(speciesId: MonsterSpeciesId, nickname: string) {
    if (!this.state) return;
    const chosenEntry = this.starterShowcase.find((s) => s.speciesId === speciesId);
    const chosenSpot = chosenEntry
      ? chosenEntry.actor.anchor.position.clone()
      : new THREE.Vector3(1.5, terrainHeight(1.5, -35.4), -35.4);
    for (const s of this.starterShowcase) {
      if (s.speciesId === speciesId) {
        this.vfx.spawnHealBurst(s.actor.anchor.position);
      } else {
        this.vfx.spawnDustPuff(s.actor.anchor.position, 0xf2ead5);
      }
    }

    const res = await this.client.sendAction(this.state, {
      type: "pick_starter",
      speciesId,
      nickname: nickname || undefined,
    });
    this.state = res.state;
    this.sound.unlock();
    this.sound.playVictory();
    const aresNpc = this.starterCeremony?.aresNpc ?? this.npcs.find((n) => n.id === "prof_ares") ?? null;
    if (aresNpc) aresNpc.actor.setWalking(false);
    this.starterCeremony = null;
    this.clearStarterShowcase();

    // Keep the explorer right where they stood in Welcome Plaza with their new partner beside them (no teleport!)
    this.partnerPos.set(chosenSpot.x, terrainHeight(chosenSpot.x, chosenSpot.z), chosenSpot.z);
    this.partnerYaw = Math.atan2(this.tamerPos.x - chosenSpot.x, this.tamerPos.z - chosenSpot.z);
    await this.enterExploreMode();
    this.partner?.playAction("cheer");
    this.tamer?.playAction("cheer");
    aresNpc?.actor.playEmote("cheer");

    const pName = nickname || MONSTER_SPECIES[speciesId].name;
    const placementNeeded =
      !this.state.storyFlags.includes("placement_complete") &&
      (await this.client.fetchPlacementStatus(this.state.profileId)).needed;
    if (!this.state) return;

    if (!placementNeeded) {
      this.showStarterAfterPickDialogue(aresNpc, pName, speciesId);
      return;
    }

    this.promptOnboardingPlacement(aresNpc, pName, speciesId, false);
  }

  private walkAresBackToSurveyHall(aresNpc: WorldNpcInstance | null) {
    // Prof. Ares walks smoothly back to Survey Hall (no teleporting!)
    if (aresNpc) {
      this.queueNpcWalk(aresNpc, [aresNpc.pos.clone()], 4.6, () => {
        aresNpc.actor.setFacing(aresNpc.baseYaw);
      });
    }
  }

  private showStarterAfterPickDialogue(
    aresNpc: WorldNpcInstance | null,
    partnerName?: string,
    speciesId?: MonsterSpeciesId,
  ) {
    if (!this.state) return;
    const lead = getPartyMonsters(this.state)[0] ?? this.state.monsters[0];
    const resolvedSpecies: MonsterSpeciesId = speciesId ?? lead?.speciesId ?? "emberfox";
    const resolvedName =
      partnerName || lead?.nickname || MONSTER_SPECIES[resolvedSpecies].name;
    const afterPick = getStarterCeremonyDialogue(
      this.state,
      "after_pick",
      resolvedName,
      resolvedSpecies,
    );
    this.faceNpcInDialogue(aresNpc);
    this.ui.showDialogue({
      speaker: afterPick.speaker,
      role: afterPick.role ?? "Head of the Institute Frontier Survey",
      portraitId: afterPick.portraitId ?? "prof_ares",
      lines: afterPick.lines,
      onClose: () => this.walkAresBackToSurveyHall(aresNpc),
    });
  }

  private async runOnboardingPlacement(
    aresNpc: WorldNpcInstance | null,
    partnerName?: string,
    speciesId?: MonsterSpeciesId,
    familiarity?: "beginner" | "intermediate" | "experienced",
  ) {
    if (!this.state) return;
    const profileId = this.state.profileId;
    const graphId = this.state.curriculumId || MATH_CURRICULUM_ID;
    const history: PlacementAnswerRecord[] = [];
    let correctCount = 0;
    this.placementActive = true;
    this.keys.clear();

    try {
      while (true) {
        if (!this.state || this.state.profileId !== profileId) return;
        const res = await this.client.nextPlacementQuestion(
          profileId,
          history,
          familiarity,
        );
        if (!this.state || this.state.profileId !== profileId) return;
        if (!res) {
          this.placementActive = false;
          this.showStarterAfterPickDialogue(aresNpc, partnerName, speciesId);
          return;
        }
        if (res.done) {
          break;
        }

        const result = await new Promise<MathGateResult>((resolve) => {
          this.ui.showMathGate({
            actionLabel: `${res.strandLabel} · ${res.step} of ~${res.estimatedTotal}`,
            problem: res.problem,
            streak: correctCount,
            placementMode: true,
            curriculumId: this.state?.curriculumId,
            onSpeak: (t) => this.client.speakText(t),
            onStopSpeech: () => this.client.stopSpeech(),
            onGradeFreeText: (req) => this.client.gradeConceptAnswer(req),
            onPeekZoomTopic: (topicId) =>
              this.client.fetchTopicPlate(graphId, topicId),
            onResolve: (r) => resolve(r),
          });
        });

        if (!this.state || this.state.profileId !== profileId) return;
        if (result.correct) {
          correctCount += 1;
          this.sound.playMathCorrect(correctCount);
          this.partner?.playAction("cheer");
        }

        history.push({
          strand: res.strand,
          rung: res.rung,
          topicId: res.problem.topicId ?? "",
          correct: result.correct,
          skipped: result.usedWalkthrough,
          solveMs: result.solveMs,
        });
      }
    } finally {
      this.placementActive = false;
    }

    await this.finishOnboardingPlacement(aresNpc, history, undefined, partnerName, speciesId);
  }

  private async finishOnboardingPlacement(
    aresNpc: WorldNpcInstance | null,
    history: PlacementAnswerRecord[],
    forceRung: number | undefined,
    partnerName?: string,
    speciesId?: MonsterSpeciesId,
  ) {
    if (!this.state) return;
    const profileId = this.state.profileId;
    this.placementActive = true;
    this.keys.clear();

    let completed: Awaited<ReturnType<MathGateClient["completePlacement"]>> = null;
    try {
      completed = await this.client.completePlacement(profileId, history, forceRung);
      if (!this.state || this.state.profileId !== profileId) return;
      if (!completed) {
        this.showStarterAfterPickDialogue(aresNpc, partnerName, speciesId);
        return;
      }
      this.state = await this.client.loadState(profileId);
      if (!this.state || this.state.profileId !== profileId) return;
      this.client.setProfile(this.state.profileId, this.state.gradeBand, this.state.curriculumId);
      this.syncExploreHud();
    } finally {
      this.placementActive = false;
    }

    if (!this.state || !completed) return;
    this.sound.playVictory();
    this.partner?.playAction("cheer");
    this.tamer?.playAction("cheer");
    aresNpc?.actor.playEmote("cheer");

    const { summary } = completed;
    const resultDlg = getPlacementResultDialogue(
      this.state,
      summary.rankTitle,
      summary.placedRung,
      summary.unlockedPreviewLabels,
    );
    this.faceNpcInDialogue(aresNpc);
    this.ui.showDialogue({
      speaker: resultDlg.speaker,
      role: resultDlg.role ?? "Lead Field Researcher",
      portraitId: resultDlg.portraitId ?? "prof_ares",
      lines: resultDlg.lines,
      onClose: () => this.walkAresBackToSurveyHall(aresNpc),
    });
  }

  private queueNpcWalk(
    npc: WorldNpcInstance,
    waypoints: THREE.Vector3[],
    speed: number,
    onDone?: () => void,
  ) {
    this.npcWalks = this.npcWalks.filter((w) => w.npc !== npc);
    if (waypoints.length === 0) {
      npc.actor.setWalking(false);
      onDone?.();
      return;
    }
    npc.actor.setWalking(true);
    this.npcWalks.push({
      npc,
      waypoints,
      wpIndex: 0,
      speed,
      dustTimer: 0,
      onDone,
    });
  }

  private stepNpcPath(
    npc: WorldNpcInstance,
    waypoints: THREE.Vector3[],
    wpIndex: number,
    speed: number,
    dt: number,
    spawnDust: boolean,
  ): { wpIndex: number; done: boolean } {
    const target = waypoints[wpIndex];
    if (!target) {
      npc.actor.setWalking(false);
      return { wpIndex, done: true };
    }
    const cur = npc.actor.anchor.position;
    const dx = target.x - cur.x;
    const dz = target.z - cur.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.14) {
      cur.set(target.x, terrainHeight(target.x, target.z), target.z);
      const nextIdx = wpIndex + 1;
      if (nextIdx >= waypoints.length) {
        npc.actor.setWalking(false);
        return { wpIndex: nextIdx, done: true };
      }
      return { wpIndex: nextIdx, done: false };
    }
    const step = Math.min(dist, speed * dt);
    const nx = cur.x + (dx / dist) * step;
    const nz = cur.z + (dz / dist) * step;
    cur.set(nx, terrainHeight(nx, nz), nz);
    npc.actor.setFacing(Math.atan2(dx, dz));
    npc.actor.setWalking(true);
    if (spawnDust) {
      this.vfx.spawnDustPuff(cur, 0xead8b5);
    }
    return { wpIndex, done: false };
  }

  private triggerSouthGateRivalIntro() {
    if (!this.state || this.activeRivalIntro) return;
    if (this.state.storyFlags.includes("town_rival_intro_done")) return;
    // Optimistically mark flag so it only ever triggers once
    this.state = {
      ...this.state,
      storyFlags: [...this.state.storyFlags, "town_rival_intro_done"],
    };
    void this.client
      .sendAction(this.state, { type: "set_flag", flagId: "town_rival_intro_done" })
      .then((res) => {
        this.state = res.state;
      })
      .catch(() => {});

    // Classic Pokemon freeze + exclamation pop! Player stays right where they walked.
    this.keys.clear();
    this.tamerVel.set(0, 0, 0);
    this.sound.playUiPop(1.48);

    const lead = getPartyMonsters(this.state)[0] ?? this.state.monsters[0];
    const leadSpeciesId: MonsterSpeciesId = lead?.speciesId ?? "emberfox";
    const leadName = MONSTER_SPECIES[leadSpeciesId].name;
    const rivalNpc = this.npcs.find((n) => n.id === "tr_r1_rival1") ?? null;

    // Quietly stage the first meadow Puffowl slightly farther down the road outside the gate
    // (~16+ units from the South Gate exit) so it is perched ahead without entering [F]/click
    // strike range before Prof. Ares triggers the First-Hunt Tutorial!
    const tutorialDone =
      this.state.storyFlags.includes("first_capture_tutorial_done") ||
      this.state.monsters.length > 1;
    if (!tutorialDone) {
      const tutWild = this.wilds.find((w) => w.spec.id === "r1-puffowl-1");
      if (tutWild) {
        const wx = -1.6;
        const wz = -4.2;
        tutWild.active = true;
        tutWild.respawnTimer = 0;
        tutWild.actor.resetFaint();
        tutWild.pos.set(wx, terrainHeight(wx, wz), wz);
        tutWild.target.copy(tutWild.pos);
        tutWild.waitTimer = 60;
        tutWild.actor.anchor.position.copy(tutWild.pos);
        tutWild.actor.anchor.visible = true;
        tutWild.yaw = Math.PI;
        tutWild.actor.anchor.rotation.y = Math.PI;
      }
    }

    if (!rivalNpc) {
      const rivalBeat = getTownRivalIntroDialogue(this.state, leadName, leadSpeciesId);
      this.ui.showDialogue({
        speaker: rivalBeat.speaker,
        role: rivalBeat.role ?? "Rival Explorer",
        portraitId: rivalBeat.portraitId,
        lines: rivalBeat.lines,
      });
      return;
    }

    // Start behind the east pine. Both open doors reach z = -18, so turn
    // north only once the rival is in the clear center of the road.
    const startX = 9.4;
    const startZ = -13.8;
    const cornerX = 0.8;
    const cornerZ = -16.6;
    const stopX = THREE.MathUtils.clamp(this.tamerPos.x + 0.45, -1, 1);
    const stopZ = Math.max(this.tamerPos.z + 3.2, -21.2);
    rivalNpc.actor.anchor.position.set(startX, terrainHeight(startX, startZ), startZ);
    rivalNpc.actor.anchor.visible = true;
    rivalNpc.actor.setFacing(Math.atan2(cornerX - startX, cornerZ - startZ));
    rivalNpc.actor.setWalking(false);

    this.activeRivalIntro = {
      phase: "alert",
      elapsed: 0,
      rivalNpc,
      waypoints: [
        new THREE.Vector3(cornerX, terrainHeight(cornerX, cornerZ), cornerZ),
        new THREE.Vector3(stopX, terrainHeight(stopX, stopZ), stopZ),
      ],
      wpIndex: 0,
      dustTimer: 0,
      leadName,
      leadSpeciesId,
    };
  }

  private isAwaitingFirstHuntTutorial(): boolean {
    if (!this.state) return false;
    const hasStarter = this.state.starterChosen && this.state.monsters.length > 0;
    return (
      this.activeZoneId === "r1_sunmeadow" &&
      hasStarter &&
      this.state.monsters.length === 1 &&
      !this.state.storyFlags.includes("first_capture_tutorial_done") &&
      this.firstHuntTutorial?.stage !== "lead_out"
    );
  }

  private stepFirstHuntWalk(dt: number): number {
    const tut = this.firstHuntTutorial;
    if (tut?.stage !== "walking_to_wild" || this.ui.isDialogueOpen()) return 0;
    const wild = this.wilds.find((w) => w.spec.id === tut.targetWildId && w.active);
    if (!wild) {
      this.firstHuntTutorial = null;
      this.tamerVel.set(0, 0, 0);
      return 0;
    }
    const dx = wild.pos.x - this.tamerPos.x;
    const dz = wild.pos.z - this.tamerPos.z;
    const turn = wrapAngle(Math.atan2(dx, dz) - this.tamerYaw);
    this.tamerYaw = wrapAngle(this.tamerYaw + turn * Math.min(1, dt * 10));
    if (Math.hypot(dx, dz) <= 9.2) {
      this.tamerVel.set(0, 0, 0);
      tut.stage = "lead_out";
      return 0;
    }
    if (Math.abs(turn) > 0.5) return 0;
    return this.stepExploreLocomotion(this.tamerPos, this.tamerVel, dx, dz, 4.9, dt, 0.55).actualSpeed;
  }

  private beginFirstHuntTutorial(aresNpc: WorldNpcInstance | null) {
    if (!this.state) return;
    let tutWild = this.wilds.find((w) => w.spec.id === "r1-puffowl-1") ?? null;
    if (tutWild && !tutWild.active) {
      const wx = -1.6;
      const wz = -4.2;
      tutWild.active = true;
      tutWild.respawnTimer = 0;
      tutWild.actor.resetFaint();
      tutWild.pos.set(wx, terrainHeight(wx, wz), wz);
      tutWild.target.copy(tutWild.pos);
      tutWild.actor.anchor.position.copy(tutWild.pos);
      tutWild.actor.anchor.visible = true;
      tutWild.waitTimer = 60;
    }
    if (!tutWild) {
      tutWild = this.wilds.find((w) => w.active) ?? null;
    }
    if (!tutWild) return;

    // ZERO teleporting of the player! You keep your exact spot outside the gate while
    // Prof. Ares jogs out from around the inner gatehouse archway to stand right beside you!
    this.keys.clear();
    this.tamerVel.set(0, 0, 0);

    // Keep the visible perch fixed. The explorer closes the gap after the briefing.
    tutWild.target.copy(tutWild.pos);
    this.sneakAiming = false;
    this.sneakTarget = null;
    this.dragPointer = null;
    this.ui.touch?.setEnabled(false);
    this.contextAction = null;
    tutWild.actor.anchor.visible = true;
    tutWild.waitTimer = 60;
    tutWild.yaw = Math.atan2(
      this.tamerPos.x - tutWild.pos.x,
      this.tamerPos.z - tutWild.pos.z,
    );
    tutWild.actor.anchor.rotation.y = tutWild.yaw;
    this.tamerYaw = Math.atan2(
      tutWild.pos.x - this.tamerPos.x,
      tutWild.pos.z - this.tamerPos.z,
    );

    if (aresNpc) {
      this.npcWalks = this.npcWalks.filter((w) => w.npc !== aresNpc);
      // Start tucked around the inner west corner of the South Gatehouse wall so she runs
      // smoothly through the open gate archway instead of popping into existence!
      const startX = -7.6;
      const startZ = -24.5;
      const gateX = -1.6;
      const gateZ = -21.8;
      const targetX = THREE.MathUtils.clamp(
        this.tamerPos.x < -1.0 ? this.tamerPos.x + 2.1 : this.tamerPos.x - 2.1,
        -2.8,
        2.8,
      );
      const targetZ = Math.max(this.tamerPos.z - 0.5, -20.8);
      aresNpc.actor.anchor.position.set(startX, terrainHeight(startX, startZ), startZ);
      aresNpc.actor.setFacing(Math.atan2(gateX - startX, gateZ - startZ));
      aresNpc.actor.setWalking(true);
      this.firstHuntTutorial = {
        stage: "ares_approaching",
        targetWildId: tutWild.spec.id,
        aresNpc,
        aresWaypoints: [
          new THREE.Vector3(gateX, terrainHeight(gateX, gateZ), gateZ),
          new THREE.Vector3(targetX, terrainHeight(targetX, targetZ), targetZ),
        ],
        aresWpIndex: 0,
        dustTimer: 0,
      };
      return;
    }

    this.firstHuntTutorial = {
      stage: "walking_to_wild",
      targetWildId: tutWild.spec.id,
      aresNpc: null,
    };
    const leadOut = getFirstHuntTutorialDialogue(this.state, "lead_out", Boolean(this.ui.touch));
    this.ui.showDialogue({
      speaker: leadOut.speaker,
      role: leadOut.role ?? "Head of the Institute Frontier Survey",
      portraitId: leadOut.portraitId ?? "prof_ares",
      lines: leadOut.lines,
    });
  }

  private isRivalAmbushActor(npc: WorldNpcInstance): boolean {
    return npc.kind === "trainer" && npc.trainer?.role === "rival";
  }

  private isRivalCurrentlyStaged(npc: WorldNpcInstance): boolean {
    if (this.activeRivalIntro?.rivalNpc === npc) return true;
    if (this.activeRivalAmbush?.rivalNpc === npc) return true;
    if (this.stagedRivalNpc === npc) return true;
    if (this.battle?.trainer?.npc === npc) return true;
    if (this.npcWalks.some((w) => w.npc === npc)) return true;
    return false;
  }

  private getRivalAmbushSpawn(
    trainerId: string,
    zoneId: PlayableZoneId,
  ): THREE.Vector3 {
    const primaryTarget =
      trainerId === "tr_r1_rival1"
        ? { x: 102, z: 134 }
        : trainerId === "tr_r2_rival2"
          ? { x: 112, z: 8 }
          : trainerId === "tr_c1_rival6"
            ? { x: 68, z: 12 }
            : trainerId === "tr_r4_rival4" || trainerId === "tr_r5_rival5"
              ? { x: 54, z: -46 }
              : { x: 52, z: -46 };
    const fallbackTarget =
      trainerId === "tr_r1_rival1"
        ? { x: 114, z: 112 }
        : trainerId === "tr_r2_rival2"
          ? { x: 108, z: -12 }
          : trainerId === "tr_c1_rival6"
            ? { x: 36, z: 14 }
            : trainerId === "tr_r5_rival5"
              ? { x: 32, z: -28 }
              : trainerId === "tr_r4_rival4"
                ? { x: 42, z: -24 }
                : { x: 34, z: -24 };
    let dx = primaryTarget.x - this.tamerPos.x;
    let dz = primaryTarget.z - this.tamerPos.z;
    let dist = Math.hypot(dx, dz);
    if (dist < 10.5) {
      dx = fallbackTarget.x - this.tamerPos.x;
      dz = fallbackTarget.z - this.tamerPos.z;
      dist = Math.hypot(dx, dz);
    }
    if (dist < 1e-3) {
      dx = Math.sin(this.tamerYaw);
      dz = Math.cos(this.tamerYaw);
      dist = 1;
    }
    const spawnDist =
      trainerId === "tr_r3_rival3" ||
      trainerId === "tr_r4_rival4" ||
      trainerId === "tr_r5_rival5" ||
      trainerId === "tr_c1_rival6"
        ? 13.5
        : 15.0;
    const sx = this.tamerPos.x + (dx / dist) * spawnDist;
    const sz = this.tamerPos.z + (dz / dist) * spawnDist;
    return new THREE.Vector3(sx, terrainHeight(sx, sz, zoneId), sz);
  }

  private setOverworldActorsVisible(visible: boolean) {
    if (this.tamer) this.tamer.anchor.visible = visible;
    if (this.partner) this.partner.anchor.visible = visible;
    for (const w of this.wilds) {
      const guardianReady =
        !w.spec.guardianOnly || (this.state ? guardianUnlocked(this.state) : false);
      w.actor.anchor.visible = visible && w.active && guardianReady;
    }
    for (const n of this.npcs) {
      n.actor.anchor.visible = this.isRivalAmbushActor(n)
        ? visible && this.isRivalCurrentlyStaged(n)
        : visible;
    }
    for (const p of this.pastureActors) {
      p.actor.anchor.visible = visible;
    }
  }

  private async ensureLeadPartnerActor(overrideMonsterId?: string) {
    if (!this.state) return;
    const party = getPartyMonsters(this.state);
    const preferredId = overrideMonsterId ?? this.battle?.playerMonsterId;
    const lead =
      (preferredId ? party.find((m) => m.id === preferredId) : undefined) ??
      party.find((m) => m.hp > 0) ??
      party[0];
    if (!lead) return;
    if (this.partner && this.partnerSpeciesId === lead.speciesId) {
      this.partner.resetFaint();
      return;
    }

    const seq = ++this.partnerLoadSeq;
    const sp = MONSTER_SPECIES[lead.speciesId];
    if (this.mode !== "battle") {
      this.partnerPos.set(
        this.tamerPos.x + 1.5,
        terrainHeight(this.tamerPos.x + 1.5, this.tamerPos.z + 0.6),
        this.tamerPos.z + 0.6,
      );
    }
    const nextActor = await createCreatureActor(sp.modelPath, {
      rigKind: sp.rigKind,
      targetHeight: this.wildlingTargetHeight(lead.speciesId, "world"),
      position: this.partnerPos,
      yaw: this.mode === "battle" ? this.partnerYaw : this.tamerYaw,
      eyeLightHex: sp.accentHex,
      mass: massForSpecies(lead.speciesId),
    });
    if (seq !== this.partnerLoadSeq) {
      nextActor.dispose();
      return;
    }

    if (this.partner) {
      this.scene.remove(this.partner.anchor);
      this.partner.dispose();
      this.partner = null;
    }

    this.partner = nextActor;
    this.partner.setMood(this.world.getMood());
    this.partnerSpeciesId = lead.speciesId;
    this.scene.add(this.partner.anchor);
    if (this.mode === "battle") {
      this.applyBattleStance(this.partner, this.partnerPos, this.partnerYaw);
    }
  }

  private async enterExploreMode() {
    const prevMode = this.mode;
    const wasBattle = prevMode === "battle" || Boolean(this.battle);
    this.mode = "explore";
    this.world.setBattlePropVisibility([]);
    this.syncStudioBounceLight();
    if (this.trainerBattleActor) {
      this.scene.remove(this.trainerBattleActor.anchor);
      this.trainerBattleActor.dispose();
      this.trainerBattleActor = null;
    }
    if (this.battle?.trainer) {
      const n = this.battle.trainer.npc;
      if (this.stagedRivalNpc === n) {
        this.stagedRivalNpc = null;
      }
      if (this.rivalExit) {
        // Remove the encounter from interaction, minimap and visibility passes together.
        this.rivalExit = null;
        this.npcWalks = this.npcWalks.filter(w => w.npc !== n);
        this.npcs = this.npcs.filter(other => other !== n);
        this.scene.remove(n.actor.anchor);
        n.actor.dispose();
      } else {
        n.actor.anchor.position.copy(n.pos);
        n.actor.setFacing(n.baseYaw);
      }
    }
    this.partner?.cancelMelee();
    this.partner?.resetFaint();
    this.battle?.wild.actor.cancelMelee();
    this.ambushRecovery?.cancel();
    this.ambushRecovery = undefined;
    this.ambushTarget = null;
    this.battle = null;
    this.battleVictoryContinue = null;
    this.ambushMeleeActive = false;
    this.ui.closePartyMenu();
    this.battleCamTransition = null;
    this.exploreCamTransition = null;
    this.sneakAiming = false;
    this.sneakTarget = null;
    this.tamerVel.set(0, 0, 0);
    this.tamerJumpY = 0;
    this.tamerJumpVel = 0;
    this.tamerAirborne = false;
    this.lastActualSpeed = 0;
    this.prevTamerSpeed = 0;
    this.vfx.hideAimArc();
    this.ui.setAimIndicator(false);
    this.sound.setBattleDuck(false);
    this.syncMusicZone();
    this.applyMood(this.savedExploreMood);

    await this.ensureLeadPartnerActor();
    this.syncWorldStory();
    void this.refreshDailyQuests();

    // Unlock Briarstag guardian if 3+ caught!
    if (this.state && guardianUnlocked(this.state)) {
      const stag = this.wilds.find((w) => w.spec.guardianOnly);
      if (stag && !stag.active && stag.respawnTimer <= 0) {
        stag.active = true;
        stag.actor.resetFaint();
        this.ui.toast("Briarstag, the Archway Guardian, appeared on the ridge!", 3800);
      }
    }

    this.setOverworldActorsVisible(true);
    if (wasBattle && this.savedExploreCam) {
      // Smoothly pan & dolly back to how the explore camera was before the battle
      this.exploreCamTransition = {
        targetYaw: this.savedExploreCam.yaw,
        targetPitch: this.savedExploreCam.pitch,
        targetDist: this.savedExploreCam.dist,
        elapsed: 0,
      };
      this.savedExploreCam = null;
      this.camSnapClear = false;
    } else if (
      (prevMode === "bestiary" || prevMode === "workshop") &&
      this.savedExploreCam
    ) {
      this.camYaw = this.savedExploreCam.yaw;
      this.camPitch = this.savedExploreCam.pitch;
      this.camDist = this.savedExploreCam.dist;
      this.camClearDist = this.savedExploreCam.dist;
      this.savedExploreCam = null;
      this.camSnapClear = true;
    } else if (prevMode !== "explore") {
      this.camDist = 9.0;
      this.camClearDist = 9.0;
      this.camSnapClear = true;
      this.camPitch = 0.34;
    }
    this.ui.setModeVisibility("explore");
    this.syncExploreHud();

    if (
      wasBattle &&
      !this.placementActive &&
      !this.firstHuntTutorial &&
      this.state &&
      this.state.starterChosen &&
      this.state.storyFlags.includes("placement_complete")
    ) {
      void this.schedulePostBattleWorkshopCheck(this.state.profileId);
    }
  }

  private async swapLead(monsterId: string) {
    if (!this.state) return;
    const target = this.state.monsters.find((m) => m.id === monsterId);
    if (target && !target.inParty && !this.canManageRoster()) {
      this.ui.toast("Visit town or a campfire to change your party.");
      return;
    }
    const res = await this.client.sendAction(this.state, {
      type: "set_lead",
      monsterId,
    });
    this.state = res.state;
    await this.ensureLeadPartnerActor();
    this.partner?.playAction("cheer");
    this.vfx.spawnHealBurst(this.partnerPos);
    this.sound.playUiPop(1.25);
    const lead = getPartyMonsters(this.state)[0];
    if (lead) this.ui.toast(`${monsterDisplayName(lead)} is now leading the way!`);
    this.syncExploreHud();
    if (this.ui.isPartyOpen()) {
      this.showExplorePartyMenu();
    }
  }

  private canManageRoster() {
    return canManagePartyRoster(this.activeZoneId, this.tamerPos, this.world.campfires);
  }

  private showExplorePartyMenu() {
    if (!this.state) return;
    const canRest = () => this.mode === "explore" && inBeaconTown(this.activeZoneId, this.tamerPos);
    this.ui.showPartyMenu(this.state, {
      mode: "explore",
      canManageRoster: this.canManageRoster(),
      onRest: canRest() ? () => {
        if (canRest()) void this.healAtCampfire(this.tamerPos);
      } : undefined,
    });
  }

  private openPartyMenu() {
    if (!this.state || this.mode !== "explore") return;
    this.keys.clear();
    this.sound.playUiPop(1.08);
    this.showExplorePartyMenu();
  }

  private openBattlePartyPicker(mustChoose: boolean) {
    if (!this.state || !this.battle) return;
    if (!mustChoose && this.battle.busy) return;
    this.sound.playUiPop(1.05);
    this.ui.showPartyMenu(this.state, {
      mode: "battle",
      activeBattleId: this.battle.playerMonsterId,
      mustChoose,
      onBattlePick: (monsterId) => {
        void this.triggerBattleSwap(monsterId, mustChoose);
      },
    });
  }

  private async refreshMeadowPasture() {
    for (const p of this.pastureActors) {
      this.scene.remove(p.actor.anchor);
      p.actor.dispose();
    }
    this.pastureActors = [];
    if (this.activeZoneId === "r1_sunmeadow") {
      await this.spawnMeadowPasture(this.zoneLoadSeq);
    }
  }

  private async swapPartySlot(monsterId: string, slot: number | null) {
    if (!this.state) return;
    const target = this.state.monsters.find((m) => m.id === monsterId);
    const isActiveReorder = Boolean(target?.inParty && slot !== null);
    if (this.mode !== "explore" || (!isActiveReorder && !this.canManageRoster())) {
      this.ui.toast("Visit town or a campfire to change your party.");
      return;
    }
    if (isActiveReorder && target?.partySlot === slot) return;

    const prevParty = getPartyMonsters(this.state);
    const prevEffectiveLead = prevParty.find((m) => m.hp > 0) ?? prevParty[0] ?? null;
    const res = await this.client.sendAction(this.state, {
      type: "swap_party",
      monsterId,
      slot,
    });
    this.state = res.state;
    const nextParty = getPartyMonsters(this.state);
    const nextEffectiveLead = nextParty.find((m) => m.hp > 0) ?? nextParty[0] ?? null;
    const leadChanged = Boolean(
      nextEffectiveLead && nextEffectiveLead.id !== prevEffectiveLead?.id,
    );
    const partnerOutOfSync = Boolean(
      nextEffectiveLead &&
        this.partnerSpeciesId &&
        this.partnerSpeciesId !== nextEffectiveLead.speciesId,
    );
    this.sound?.playUiPop(1.2);
    if (leadChanged || partnerOutOfSync || !isActiveReorder) {
      await this.ensureLeadPartnerActor();
    }
    if (!isActiveReorder) {
      await this.refreshMeadowPasture();
    }
    if (isActiveReorder) {
      if (leadChanged && nextEffectiveLead) {
        this.partner?.playAction("cheer");
        this.vfx?.spawnHealBurst(this.partnerPos);
        const leadName =
          nextEffectiveLead.speciesId && MONSTER_SPECIES[nextEffectiveLead.speciesId]
            ? monsterDisplayName(nextEffectiveLead)
            : nextEffectiveLead.nickname?.trim() || "Wildling";
        this.ui.toast(`${leadName} is now leading your party!`);
      } else {
        this.ui.toast("Swapped party order!");
      }
    }
    this.syncExploreHud();
    if (this.ui.isPartyOpen()) {
      this.showExplorePartyMenu();
    }
  }

  private async feedBerryFromParty(monsterId: string) {
    if (!this.state || this.state.xpBerries <= 0) return;
    const preMon = this.state.monsters.find((m) => m.id === monsterId);
    const expectedXp = xpBerryAmount(preMon?.level ?? 1);
    const res = await this.client.sendAction(this.state, {
      type: "use_berry",
      monsterId,
    });
    this.state = res.state;
    const updated = this.state.monsters.find((m) => m.id === monsterId);
    const learned = (res.meta?.learnedMoves as MonsterMove[] | undefined) ?? [];
    const pendingMoves =
      (res.meta?.pendingMovesToLearn as MonsterMove[] | undefined) ?? [];
    const pendingEvo =
      (res.meta?.pendingEvolution as PendingEvolution | null | undefined) ?? null;
    if (res.meta?.leveledUp) {
      this.sound.playLevelUp();
      if (updated && learned.length) {
        await this.ui.showLearnedMoves(updated, learned);
      } else {
        this.ui.toast(`${updated ? monsterDisplayName(updated) : "Wildling"} grew to Lv. ${res.meta.newLevel}!`, 3200);
      }
    } else {
      this.sound.playMathCorrect(2);
      const gainedXp = Number(res.meta?.xpGain ?? expectedXp);
      this.ui.toast(`Yum! +${gainedXp} XP!`);
    }
    this.syncExploreHud();
    if (pendingMoves.length > 0 && updated) {
      await this.promptPendingMovesToLearn(updated.id, pendingMoves);
    }
    const partyWasOpen = this.ui.isPartyOpen();
    if (pendingEvo && this.state) {
      if (partyWasOpen) this.ui.closePartyMenu();
      await this.promptPendingEvolution(pendingEvo);
    }
    if ((partyWasOpen || this.ui.isPartyOpen()) && this.state) {
      this.showExplorePartyMenu();
    }
  }

  private async evolveFromParty(monsterId: string) {
    if (!this.state) return;
    const mon = this.state.monsters.find((m) => m.id === monsterId);
    if (!mon) return;
    const pending = getPendingEvolution(mon);
    if (!pending) return;
    const partyWasOpen = this.ui.isPartyOpen();
    if (partyWasOpen) this.ui.closePartyMenu();
    await this.promptPendingEvolution(pending);
    if (partyWasOpen && this.state) {
      this.showExplorePartyMenu();
    }
  }

  private async renameFromParty(monsterId: string, nickname: string) {
    if (!this.state) return;
    const existing = this.state.monsters.find((m) => m.id === monsterId);
    if (!existing) return;
    const clean = nickname.trim().slice(0, 24);
    const res = await this.client.sendAction(this.state, {
      type: "nickname",
      monsterId,
      nickname: clean,
    });
    this.state = res.state;
    const updated = this.state.monsters.find((m) => m.id === monsterId) ?? existing;
    const spName = MONSTER_SPECIES[updated.speciesId]?.name ?? "Wildling";
    this.sound?.playUiPop(1.2);
    this.ui.toast(
      clean.length > 0
        ? `Renamed to ${monsterDisplayName(updated)}!`
        : `Restored name to ${spName}!`,
    );
    this.syncExploreHud();
    if (this.ui.isPartyOpen()) {
      this.showExplorePartyMenu();
    }
  }

  private async promptPendingEvolution(
    pending: PendingEvolution | null | undefined,
  ): Promise<void> {
    if (!pending || !this.state) return;
    const current = this.state.monsters.find((m) => m.id === pending.monsterId);
    if (!current) return;
    const verified = getPendingEvolution(current);
    if (!verified) return;

    const fromSp = MONSTER_SPECIES[verified.fromSpeciesId];
    const toSp = MONSTER_SPECIES[verified.toSpeciesId];
    const displayName = monsterDisplayName(current);
    const hasCustomNickname =
      Boolean(current.nickname?.trim()) &&
      current.nickname!.trim().toLowerCase() !== fromSp.name.toLowerCase();

    const prevMode = this.mode;
    const wasBestiary = prevMode === "bestiary";
    if (prevMode === "explore") {
      this.savedExploreCam = {
        yaw: this.camYaw,
        pitch: this.camPitch,
        dist: this.camDist,
      };
      this.exploreCamTransition = null;
    }

    this.keys.clear();
    if (this.bestiaryActor) {
      this.bestiaryActor.anchor.visible = false;
    }
    this.mode = "evolution";
    this.syncStudioBounceLight();
    this.setOverworldActorsVisible(false);
    this.applyMood("slateStudio");
    this.camYaw = 0.28;
    this.camPitch = 0.16;
    this.camDist = 4.4;

    const oldHeight = this.wildlingTargetHeight(verified.fromSpeciesId, "bestiary");
    const newHeight = this.wildlingTargetHeight(verified.toSpeciesId, "bestiary");
    const [oldActor, newActor] = await Promise.all([
      createCreatureActor(fromSp.modelPath, {
        rigKind: fromSp.rigKind,
        targetHeight: oldHeight,
        position: new THREE.Vector3(0, 0, 0),
        yaw: 0,
        eyeLightHex: fromSp.accentHex,
        mass: massForSpecies(verified.fromSpeciesId),
      }),
      createCreatureActor(toSp.modelPath, {
        rigKind: toSp.rigKind,
        targetHeight: newHeight,
        position: new THREE.Vector3(0, 0, 0),
        yaw: 0,
        eyeLightHex: toSp.accentHex,
        mass: massForSpecies(verified.toSpeciesId),
      }),
    ]);

    oldActor.setMood("slateStudio");
    newActor.setMood("slateStudio");
    newActor.anchor.visible = false;
    this.scene.add(oldActor.anchor);
    this.scene.add(newActor.anchor);

    const collectMats = (root: THREE.Object3D) => {
      const map = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          map.set(mesh, mesh.material);
        }
      });
      return map;
    };
    const oldMaterials = collectMats(oldActor.anchor);
    const newMaterials = collectMats(newActor.anchor);
    const silhouetteMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.15, 2.08, 1.88),
      toneMapped: false,
    });

    const setSilhouette = (
      mats: Map<THREE.Mesh, THREE.Material | THREE.Material[]>,
      enabled: boolean,
    ) => {
      for (const [mesh, orig] of mats) {
        mesh.material = enabled ? silhouetteMat : orig;
      }
    };

    // Build luminous 3D evolution stage VFX (glowing pedestal, 2 energy rings, 48 spiraling light orbs)
    const vfxGroup = new THREE.Group();
    const floorGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 1.55, 64),
      new THREE.MeshBasicMaterial({
        color: 0xffe99e,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.y = 0.015;
    vfxGroup.add(floorGlow);

    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x9ce3ff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.022, 12, 64), ringMat1);
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = 0.65;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.018, 12, 64), ringMat2);
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 1.15;
    vfxGroup.add(ring1, ring2);

    const glowLight = new THREE.PointLight(0xffe9a3, 1.6, 8.5);
    glowLight.position.set(0, 1.15, 0.35);
    vfxGroup.add(glowLight);

    const orbGeo = new THREE.SphereGeometry(0.042, 8, 8);
    const orbMat = new THREE.MeshBasicMaterial({
      color: 0xfff8d6,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbs: Array<{
      mesh: THREE.Mesh;
      angle: number;
      radius: number;
      y: number;
      speed: number;
      burstVel: THREE.Vector3;
    }> = [];
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(orbGeo, orbMat);
      const angle = (i / 48) * Math.PI * 2 + (i % 3) * 0.4;
      const radius = 0.7 + (i % 7) * 0.16;
      const y = (i / 48) * 2.1;
      m.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      const burstSpeed = 2.6 + (i % 5) * 0.65;
      const elev = 0.15 + ((i % 9) / 9) * 1.1;
      vfxGroup.add(m);
      orbs.push({
        mesh: m,
        angle,
        radius,
        y,
        speed: 1.5 + (i % 4) * 0.45,
        burstVel: new THREE.Vector3(
          Math.cos(angle) * burstSpeed,
          elev * burstSpeed * 0.55,
          Math.sin(angle) * burstSpeed,
        ),
      });
    }
    this.scene.add(vfxGroup);

    this.evolutionStage = {
      oldActor,
      newActor,
      oldMaterials,
      newMaterials,
      silhouetteMat,
      vfxGroup,
      ring1,
      ring2,
      floorGlow,
      glowLight,
      orbs,
      phase: "intro",
      phaseTime: 0,
      pulseIntensity: 0,
      scalePulse: 1,
      targetDist: Math.max(3.8, oldHeight * 2.65),
      lookY: Math.max(0.65, oldHeight * 0.5),
    };

    const outcome = await new Promise<{
      evolved: boolean;
      pendingMovesToLearn: MonsterMove[];
    }>((resolve) => {
      let canceled = false;
      let committed = false;
      const timers: number[] = [];

      const clearTimers = () => {
        for (const id of timers) window.clearTimeout(id);
        timers.length = 0;
      };

      const onKey = (e: KeyboardEvent) => {
        if (canceled || committed) return;
        if (e.key === "Escape" || e.key.toLowerCase() === "b") {
          e.preventDefault();
          triggerCancel();
        }
      };
      window.addEventListener("keydown", onKey);

      const cleanupListeners = () => {
        clearTimers();
        window.removeEventListener("keydown", onKey);
      };

      const triggerCancel = () => {
        if (canceled || committed) return;
        canceled = true;
        cleanupListeners();
        this.sound.playEvolutionCancel();
        setSilhouette(oldMaterials, false);
        setSilhouette(newMaterials, false);
        oldActor.anchor.visible = true;
        oldActor.anchor.scale.setScalar(1);
        newActor.anchor.visible = false;
        if (this.evolutionStage) {
          this.evolutionStage.phase = "canceled";
          this.evolutionStage.phaseTime = 0;
        }
        this.ui.updateEvolutionHud({
          badge: "Evolution Stopped",
          headline: `Huh? ${displayName} stopped evolving!`,
          subtitle: `${displayName} stayed as a ${fromSp.name}. You can evolve it anytime from your Party menu.`,
          canCancel: false,
          continueLabel: "Continue",
          onContinue: () => resolve({ evolved: false, pendingMovesToLearn: [] }),
        });
      };

      this.ui.showEvolutionHud({
        headline: `What!? ${displayName} is evolving!`,
        subtitle: `A brilliant frontier light wraps around ${displayName}...`,
        canCancel: true,
        onCancel: triggerCancel,
      });

      // Phase 1 -> Phase 2: turn the 3D Wildlings into glowing pure-white silhouettes!
      timers.push(
        window.setTimeout(() => {
          if (canceled || !this.evolutionStage) return;
          this.evolutionStage.phase = "pulsing";
          this.evolutionStage.phaseTime = 0;
          setSilhouette(oldMaterials, true);
          setSilhouette(newMaterials, true);
        }, 950),
      );

      // Classic accelerating 3D silhouette morph-flash rhythm (18 crisp swaps!)
      const pulseIntervalsMs = [
        440, 380, 320, 270, 225, 185, 155, 130, 110, 95, 84, 74, 66, 60, 55, 52, 48, 45,
      ];
      let elapsed = 1040;
      pulseIntervalsMs.forEach((interval, idx) => {
        const showNew = idx % 2 === 0;
        const fireAt = elapsed;
        elapsed += interval;
        timers.push(
          window.setTimeout(() => {
            if (canceled || !this.evolutionStage) return;
            oldActor.anchor.visible = !showNew;
            newActor.anchor.visible = showNew;
            const t = idx / Math.max(1, pulseIntervalsMs.length - 1);
            this.evolutionStage.pulseIntensity = 0.35 + t * 0.65;
            this.evolutionStage.scalePulse = showNew ? 1.07 + t * 0.05 : 0.94;
            this.sound.playEvolutionPulse(idx, pulseIntervalsMs.length);
          }, fireAt),
        );
      });

      // Phase 3: Full-screen whiteout flash -> reveal full-color 3D evolved Wildling!
      timers.push(
        window.setTimeout(async () => {
          if (canceled || !this.evolutionStage) return;
          committed = true;
          cleanupListeners();
          this.ui.triggerEvolutionFlash();

          let statGains = { maxHp: 0, attack: 0, defense: 0, speed: 0 };
          let learnedMoves: MonsterMove[] = [];
          let pendingMovesToLearn: MonsterMove[] = [];
          let didEvolve = false;

          if (this.state) {
            const res = await this.client.sendAction(this.state, {
              type: "evolve_monster",
              monsterId: verified.monsterId,
            });
            this.state = res.state;
            if (res.meta?.evolved) {
              didEvolve = true;
              statGains = (res.meta.statGains as typeof statGains) ?? statGains;
              learnedMoves = (res.meta.learnedMoves as MonsterMove[]) ?? [];
              pendingMovesToLearn =
                (res.meta.pendingMovesToLearn as MonsterMove[]) ?? [];
            }
          }

          setSilhouette(oldMaterials, false);
          setSilhouette(newMaterials, false);
          oldActor.anchor.visible = false;
          newActor.anchor.visible = true;
          newActor.anchor.scale.setScalar(1);
          newActor.playAction("cheer");
          this.vfx.spawnHealBurst(new THREE.Vector3(0, 0.4, 0));
          this.sound.playEvolutionReveal();

          if (this.evolutionStage) {
            this.evolutionStage.phase = "revealed";
            this.evolutionStage.phaseTime = 0;
            this.evolutionStage.targetDist = Math.max(4.3, newHeight * 2.55);
            this.evolutionStage.lookY = Math.max(0.75, newHeight * 0.48);
          }
          // Snap camera under cover of the whiteout flash to 2 o'clock (+60 deg) so reveal sweeps: side profile -> face -> other profile -> back
          this.camYaw = 1.05;
          this.camPitch = 0.14;

          const congratsTarget = hasCustomNickname ? displayName : fromSp.name;
          this.ui.updateEvolutionHud({
            badge: "Evolution Complete!",
            headline: `Congratulations! Your ${congratsTarget} evolved into ${toSp.name}!`,
            subtitle: `${toSp.title} · Registered in your Field Bestiary!`,
            canCancel: false,
            revealedSpeciesId: verified.toSpeciesId,
            statGains,
            learnedMoves,
            continueLabel: "Awesome!",
            onContinue: () =>
              resolve({ evolved: didEvolve, pendingMovesToLearn }),
          });
        }, elapsed + 90),
      );
    });

    // Clean up temporary 3D evolution stage
    this.ui.closeEvolutionHud();
    if (this.evolutionStage) {
      const st = this.evolutionStage;
      this.scene.remove(st.oldActor.anchor);
      this.scene.remove(st.newActor.anchor);
      this.scene.remove(st.vfxGroup);
      st.oldActor.dispose();
      st.newActor.dispose();
      st.silhouetteMat.dispose();
      st.vfxGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const mesh = o as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
      this.evolutionStage = null;
    }

    // Restore world or bestiary mode with updated 3D partner
    if (wasBestiary && this.state) {
      this.mode = "bestiary";
      if (this.bestiaryActor) {
        this.bestiaryActor.anchor.visible = true;
      }
      const postEvo = this.state.monsters.find((m) => m.id === verified.monsterId) ?? current;
      await this.showBestiaryActor(postEvo);
      this.ui.showBestiary(this.state, postEvo);
    } else {
      await this.ensureLeadPartnerActor();
      await this.refreshMeadowPasture();
      await this.enterExploreMode();
      if (outcome.evolved) {
        this.partner?.playAction("cheer");
        this.vfx.spawnHealBurst(this.partnerPos);
      }
    }

    if (outcome.evolved && this.state) {
      if (outcome.pendingMovesToLearn.length > 0) {
        await this.promptPendingMovesToLearn(
          verified.monsterId,
          outcome.pendingMovesToLearn,
        );
      }
      const latest = this.state.monsters.find((m) => m.id === verified.monsterId);
      const nextEvo = latest ? getPendingEvolution(latest) : null;
      if (nextEvo) {
        await this.promptPendingEvolution(nextEvo);
      }
    }
  }

  private async promptPendingMovesToLearn(monsterId: string, pendingMoves: MonsterMove[]) {
    for (const newMove of pendingMoves) {
      if (!this.state) return;
      const mon = this.state.monsters.find((m) => m.id === monsterId);
      if (!mon) return;
      const replaceMoveId = await new Promise<string | null>((resolve) => {
        this.ui.showMoveLearnModal({
          monster: mon,
          newMove,
          onChooseReplace: (oldId) => resolve(oldId),
          onKeepOld: () => resolve(null),
        });
      });
      if (replaceMoveId && this.state) {
        const res = await this.client.sendAction(this.state, {
          type: "learn_move",
          monsterId,
          newMoveId: newMove.id,
          replaceMoveId,
        });
        this.state = res.state;
        this.sound.playMathCorrect(4);
        const updated = this.state.monsters.find(m => m.id === monsterId);
        if (updated && getActiveMonsterMoves(updated).some(m => m.id === newMove.id)) {
          await this.ui.showLearnedMoves(updated, [newMove]);
        }
      } else {
        this.ui.toast(`${monsterDisplayName(mon)} kept its current moves.`, 2400);
      }
    }
  }

  private tonicBusy = false;

  private async useBattleTonic() {
    const battle = this.battle;
    const player = this.getBattlePlayer();
    if (this.mode !== "battle" || !battle || battle.busy || battle.tutorialLock ||
        !player || player.hp <= 0 || player.hp >= player.maxHp || !this.state || !tonicCount(this.state)) return;
    battle.busy = true;
    this.renderBattleHud();
    const healed = await this.pickAndUseTonic(player, battle);
    if (this.battle !== battle || this.mode !== "battle") return;
    if (healed) {
      battle.statusText = `${monsterDisplayName(player)} got ${healed} HP back!`;
      battle.pendingCounterTimer = 1.25;
      this.sound.playHeal();
      this.vfx.spawnHealBurst(this.partnerPos);
    } else {
      battle.busy = false;
    }
    this.renderBattleHud();
  }

  private async pickAndUseTonic(mon: OwnedMonster, battle: BattleState | null) {
    const state = this.state;
    if (!state || this.tonicBusy) return 0;
    this.tonicBusy = true;
    try {
      const tonic = await this.ui.chooseTonic(state, mon, !!battle);
      if (!tonic || this.state !== state || (this.battle ?? null) !== battle) return 0;
      const res = await this.client.sendAction(state, {
        type: "use_tonic", monsterId: mon.id, tonic, revision: state.tonicRevision ?? 0,
        // The last saved HP can predate several hits and switches.
        partyHp: battle ? Object.fromEntries(getPartyMonsters(state).map(m => [m.id, m.hp])) : undefined,
      });
      if (this.state !== state || (this.battle ?? null) !== battle) return 0;
      const healed = Number(res.meta?.healed ?? 0);
      if (!healed) {
        this.ui.toast("Check your tonics and try again.");
        return 0;
      }
      this.state = res.state;
      return healed;
    } catch {
      this.ui.toast("Could not check your tonics. Try again soon.");
      return 0;
    } finally {
      this.tonicBusy = false;
    }
  }

  private async useTonicFromParty(monsterId: string) {
    const mon = this.state?.monsters.find(m => m.id === monsterId);
    if (this.mode !== "explore" || !mon || mon.hp >= mon.maxHp) return;
    const healed = await this.pickAndUseTonic(mon, null);
    if (!healed) return;
    await this.ensureLeadPartnerActor();
    this.sound.playHeal();
    this.ui.toast(`${monsterDisplayName(mon)} got ${healed} HP back!`);
    this.syncExploreHud();
    if (this.ui.isPartyOpen()) this.showExplorePartyMenu();
  }

  private buildMinimapFrame(): ZoneMinimapFrame {
    const markers: MinimapMarker[] = [];
    const st = this.state;
    const defeated = st?.defeatedTrainers ?? [];

    for (const camp of this.world.campfires) {
      markers.push({
        x: camp.x,
        z: camp.z,
        kind: "campfire",
        label: camp.label,
      });
    }

    for (const n of this.npcs) {
      if (n.kind === "trainer" && n.trainer) {
        if (defeated.includes(n.trainer.id)) continue;
        // Rivals ambush by surprise instead of waiting visibly on the radar
        if (n.trainer.role === "rival") continue;
        const kind: MinimapMarker["kind"] =
          n.trainer.role === "warden"
            ? "warden"
            : "trainer";
        const label = st
          ? resolveTrainerName(n.trainer, st.gender)
          : typeof n.trainer.displayName === "string"
            ? n.trainer.displayName
            : n.trainer.displayName.boy;
        markers.push({ x: n.pos.x, z: n.pos.z, kind, label });
      } else if (n.kind === "friendly" && n.friendly && st) {
        const needsStarter =
          n.friendly.id === "prof_ares" &&
          (!st.starterChosen || st.monsters.length === 0);
        const hasReadyQuest = WILDREACH_QUESTS.some((q) => {
          if (q.giverNpcId !== n.friendly!.id) return false;
          if (!isRegionUnlocked(q.regionId, st.badges, st.storyFlags, st.currentZoneId)) return false;
          const p = this.ui.getQuestProgress(q, st);
          return p.complete && !p.claimed;
        });
        const hasReadyDaily = DAILY_VILLAGER_QUESTS.some((dq) => {
          if (!dq.giverNpcIds.includes(n.friendly!.id)) return false;
          const live = this.dailyQuests.quests.find((q) => q.key === dq.questKey);
          const claimId = dailyQuestClaimId(this.dailyQuests.day, dq.questKey);
          return Boolean(live?.done) && !st.claimedQuests.includes(claimId);
        });
        if (needsStarter || hasReadyQuest || hasReadyDaily) {
          markers.push({
            x: n.pos.x,
            z: n.pos.z,
            kind: "npc_turnin",
            label: n.friendly.name,
          });
        }
      }
    }

    if (
      this.activeZoneId === "r1_sunmeadow" &&
      st &&
      getPendingCompassBadges(st).length > 0
    ) {
      markers.push({
        x: this.world.compassPos.x,
        z: this.world.compassPos.z,
        kind: "compass_ready",
        label: "Grand Compass",
      });
    }

    for (const arch of WAY_ARCHES) {
      if (arch.zoneId !== this.activeZoneId) continue;
      markers.push({
        x: arch.x,
        z: arch.z,
        kind: "wayarch",
        label: arch.label,
      });
    }

    for (const ch of this.world.chests) {
      if (ch.opened) continue;
      markers.push({
        x: ch.x,
        z: ch.z,
        kind: "chest",
        label: ch.label,
      });
    }

    this.mapFog?.revealAt(this.activeZoneId, this.tamerPos.x, this.tamerPos.z);

    return {
      zoneId: this.activeZoneId,
      playerX: this.tamerPos.x,
      playerZ: this.tamerPos.z,
      playerYaw: this.tamerYaw,
      areaLabel: this.world.getSubAreaLabel(this.tamerPos.x, this.tamerPos.z),
      markers,
      fog: this.mapFog?.getSnapshot(this.activeZoneId),
    };
  }

  private openWorldMap(initialTab?: "local" | "world") {
    if (!this.state || this.mode !== "explore") return;
    this.keys.clear();
    this.sound.playUiPop(1.06);
    const frame = this.buildMinimapFrame();
    this.ui.updateMinimap(frame);
    this.ui.showWorldMap(this.state, this.dailyQuests, {
      initialTab: initialTab ?? (isInSafeSettlement(this.activeZoneId, this.tamerPos.x, this.tamerPos.z)
        ? "world" : "local"),
      minimapFrame: frame,
    });
  }

  private checkQuestRollover(now: number) {
    if (!this.dailyQuests.resetAt || now < this.dailyQuests.resetAt) return;
    // Clear before awaiting the new board, including on wake from a sleeping tab.
    this.dailyQuests = { day: "", quests: [] };
    void this.refreshDailyQuests();
  }

  private async refreshDailyQuests() {
    if (!this.state) return;
    const { profileId } = this.state;
    const seq = ++this.dailyQuestSeq;
    const prevDoneKeys = new Set(
      this.dailyQuests.quests.filter((q) => q.done).map((q) => q.key),
    );
    const snap = await this.client.fetchDailyQuests(profileId);
    if (this.disposed || seq !== this.dailyQuestSeq || this.state?.profileId !== profileId) return;
    const sameBoard = this.dailyQuests.day === snap.day && this.dailyQuests.quests.length > 0;
    // A fast client clock must not cause a new request every frame.
    if (snap.resetAt && snap.resetAt <= Date.now()) snap.resetAt = Date.now() + 60_000;
    this.dailyQuests = snap;
    if (sameBoard) {
      for (const q of snap.quests) {
        const claimId = dailyQuestClaimId(snap.day, q.key);
        if (q.done && !prevDoneKeys.has(q.key) && !this.state.claimedQuests.includes(claimId)) {
          const def = DAILY_VILLAGER_QUESTS.find((d) => d.questKey === q.key);
          if (def) {
            const turnIn = getNpcTurnInInfo(def.giverNpcIds[0]);
            this.ui.toast(
              `Request Ready: "${def.title}"! Head back to ${turnIn.shortLocation} and talk to ${turnIn.npcName} for your reward!`,
              4600,
            );
          }
        }
      }
    }
    this.syncWorldStory();
    this.syncExploreHud();
    if (this.ui.isQuestJournalOpen() && document.querySelector("[data-quest-journal]")) {
      this.ui.showQuestJournal(this.state, this.dailyQuests);
    }
  }

  private openIdeaModal() {
    if (!this.state) return;
    this.keys.clear();
    this.sound.playUiPop(1.08);
    this.ui.showIdeaModal(resolveApiBase(), this.state.profileId);
  }

  private openExplorerMenu() {
    if (!this.state || this.mode !== "explore") return;
    this.keys.clear();
    this.sound.playUiPop(1.08);
    this.ui.showExplorerMenu(
      this.state,
      this.ui.countReadyQuests(this.state, this.dailyQuests),
      this.graphics.mode,
      (mode) => this.chooseGraphics(mode),
    );
  }

  private openQuestJournal() {
    if (!this.state || this.mode !== "explore") return;
    this.keys.clear();
    this.sound.playUiPop(1.1);
    this.ui.showQuestJournal(this.state, this.dailyQuests);
    void this.refreshDailyQuests();
  }

  private async openParentDashboard() {
    if (!this.state || this.mode !== "explore") return;
    this.keys.clear();
    this.sound.playUiPop(1.06);
    const activeState = this.state;
    this.ui.openParentJournalMount((container) => {
      const host = new ParentDashboardHost(
        container,
        this.client,
        activeState,
        () => this.ui.closeQuestJournal(),
        (nextCurriculumId) => this.applyActiveCurriculumChange(nextCurriculumId),
      );
      return () => host.dispose();
    });
  }

  private async claimQuest(questId: string) {
    if (!this.state) return;
    const res = await this.client.sendAction(this.state, {
      type: "claim_quest",
      questId,
    });
    this.state = res.state;
    if (!res.meta?.alreadyClaimed && !res.meta?.notFound) {
      this.sound.playVictory();
      const parts: string[] = [];
      if (Number(res.meta?.rewardCoins ?? 0) > 0) parts.push(`+${res.meta?.rewardCoins} Coins`);
      if (Number(res.meta?.rewardOrbs ?? 0) > 0) parts.push(`+${res.meta?.rewardOrbs} Orbs`);
      if (Number(res.meta?.rewardBerries ?? 0) > 0) parts.push(`+${res.meta?.rewardBerries} XP Berries`);
      if (Number(res.meta?.rewardTonics ?? 0) > 0) parts.push(`+${res.meta?.rewardTonics} Tonics`);
      this.ui.toast(`Quest Reward Claimed! ${parts.join(", ")}!`, 3400);
    }
    this.syncWorldStory();
    this.syncExploreHud();
    if (this.ui.isQuestJournalOpen() && document.querySelector("[data-quest-journal]")) {
      this.ui.showQuestJournal(this.state, this.dailyQuests);
    }
  }

  private purchaseBusy = false;

  private async buyShopItem(itemId: ShopItemDef["id"]) {
    if (!this.state || this.purchaseBusy) return;
    const before = this.state;
    this.purchaseBusy = true;
    const res = await this.client.sendAction(before, { type: "buy_item", itemId })
      .catch(() => null).finally(() => { this.purchaseBusy = false; });
    if (this.state !== before) return;
    if (!res) {
      this.ui.toast("Could not confirm your purchase. Check your bag first.");
      return;
    }
    this.state = res.state;
    if (res.meta?.purchased) {
      this.sound.playUiPop(1.24);
      this.ui.toast("Thank you for shopping at Pippa's Cart!", 2200);
    } else {
      this.sound.playMathWrong();
      this.ui.toast("Not enough Coins yet! Battle trainers or finish quests to earn more.", 2600);
    }
    this.syncExploreHud();
    if (this.ui.isShopOpen()) {
      this.ui.showShopModal(this.state);
    }
  }

  private async travelToZone(
    zoneId: PlayableZoneId,
    spawnOverride?: { x: number; z: number; yaw?: number },
  ) {
    if (!this.state) return;
    if (
      zoneId !== "r1_sunmeadow" &&
      !isRegionUnlocked(zoneId, this.state.badges, this.state.storyFlags, this.state.currentZoneId)
    ) {
      const reqBadgeId = REGION_PODS[zoneId]?.unlockRequiresBadgeId;
      const reqBadge = reqBadgeId ? BADGES[reqBadgeId] : null;
      if (reqBadgeId && this.state.badges.includes(reqBadgeId)) {
        this.ui.toast(
          `Return to Beacon Town and activate the ${reqBadge?.name ?? "Badge"} on the Grand Compass ring first!`,
          3600,
        );
      } else if (reqBadge) {
        this.ui.toast(
          `Earn the ${reqBadge.name} from ${reqBadge.wardenName} first to unlock ${REGION_PODS[zoneId]?.name ?? zoneId}!`,
          3200,
        );
      } else {
        this.ui.toast("This region is not unlocked yet!", 3200);
      }
      return;
    }
    this.keys.clear();
    ++this.npcDialogueSeq;
    this.ui.closeAllPopups();
    const res = await this.client.sendAction(this.state, {
      type: "set_zone",
      zoneId,
    });
    this.state = res.state;
    await this.loadZone(zoneId, spawnOverride);
    this.beginFieldVisit(true);
    if (this.mode !== "explore") {
      await this.enterExploreMode();
    }
    this.sound.playVictory();
    this.vfx.spawnHealBurst(this.tamerPos);
    const destName =
      zoneId === "r1_sunmeadow"
        ? "Beacon Town and Sunmeadow Valley"
        : REGION_PODS[zoneId]?.name ?? zoneId;
    this.ui.toast(`Arrived at ${destName}!`, 3000);
    this.syncExploreHud();
  }

  private syncExploreHud() {
    if (!this.state || this.mode !== "explore") return;
    const obj = getActiveObjectiveSummary({
      starterChosen: this.state.starterChosen && this.state.monsters.length > 0,
      badges: this.state.badges,
      defeatedTrainers: this.state.defeatedTrainers,
      storyFlags: this.state.storyFlags,
      currentZoneId: this.activeZoneId,
      discoveredCount: this.state.discoveredSpecies.length,
    });
    const readyTurnInSummary = this.ui.getReadyTurnInSummary(this.state, this.dailyQuests);
    this.ui.updateExploreHud(
      this.state,
      this.contextAction?.label ?? null,
      this.sound.isMuted(),
      {
        areaLabel: this.world.getSubAreaLabel(this.tamerPos.x, this.tamerPos.z),
        objectiveTitle: obj.title,
        objectiveDetail: obj.detail,
        readyQuestsCount: readyTurnInSummary?.count ?? 0,
        readyTurnInSummary,
        musicMuted: this.sound.isMusicMuted(),
      },
    );
    this.minimapSyncTimer = 0;
    this.ui.updateMinimap(this.buildMinimapFrame());
  }

  // ---- Overworld Interactions (NPCs, Trainers, Puzzles, Collectibles, Way Arches, Campfire, Chests) ----

  private npcDialogueSeq = 0;

  private faceNpcInDialogue(npc: WorldNpcInstance | null) {
    if (!npc) {
      this.dialogueLookTarget = null;
      return;
    }
    const p = npc.actor.anchor.position;
    this.dialogueLookTarget = p;
    npc.actor.setFacing(Math.atan2(this.tamerPos.x - p.x, this.tamerPos.z - p.z));
  }

  private interactWithFriendlyNpc(npc: WorldNpcInstance) {
    if (!this.state || !npc.friendly) return;
    const def = npc.friendly;
    const seq = ++this.npcDialogueSeq;
    this.keys.clear();
    this.sound.playUiPop(1.1);
    npc.actor.playEmote("wave");
    this.faceNpcInDialogue(npc);

    if (def.id === "prof_ares" && (!this.state.starterChosen || this.state.monsters.length === 0)) {
      const invite = getStarterCeremonyDialogue(this.state, "invite");
      this.ui.showDialogue({
        speaker: invite.speaker,
        role: invite.role ?? def.title,
        portraitId: invite.portraitId ?? def.portraitId,
        lines: invite.lines,
        actions: [
          {
            label: "Choose My First Wildling!",
            variant: "emerald",
            onClick: () => void this.enterStarterShrine(),
          },
          {
            label: "Explore Town First",
            variant: "secondary",
            onClick: () => {},
          },
        ],
      });
      return;
    }

    const pendingTurnIns = collectPendingNpcTurnIns(
      def.id,
      this.state,
      this.dailyQuests,
      (q, st) => this.ui.getQuestProgress(q, st).complete,
    );

    void runSerialNpcTurnIns({
      turnIns: pendingTurnIns,
      isCancelled: () => this.disposed || seq !== this.npcDialogueSeq || !this.state,
      claimQuest: async (claimId) => {
        await this.claimQuest(claimId);
      },
      showTurnInDialogue: (turnIn, onContinue) => {
        if (!this.state || seq !== this.npcDialogueSeq) return;
        const payload =
          turnIn.kind === "story"
            ? getQuestTurnInDialogue(turnIn.quest.id, this.state)
            : getDailyQuestTurnInDialogue(turnIn.dailyQuest.questKey, def.id, this.state);
        npc.actor.playEmote("wave");
        this.ui.showDialogue({
          speaker: payload.speaker || def.name,
          role: payload.role ?? def.title,
          portraitId: payload.portraitId ?? def.portraitId,
          lines: payload.lines,
          onClose: onContinue,
        });
      },
      showRegularDialogue: () => {
        this.showRegularFriendlyNpcDialogue(npc, seq);
      },
    });
  }

  private showRegularFriendlyNpcDialogue(npc: WorldNpcInstance, seq: number) {
    if (this.disposed || seq !== this.npcDialogueSeq || !this.state || !npc.friendly) return;
    const def = npc.friendly;

    if (def.id === "prof_ares" && !this.state.storyFlags.includes("placement_complete")) {
      void this.client.fetchPlacementStatus(this.state.profileId).then((status) => {
        if (!status.needed || !this.state || seq !== this.npcDialogueSeq) return;
        const lead = getPartyMonsters(this.state)[0] ?? this.state.monsters[0];
        const speciesId: MonsterSpeciesId = lead?.speciesId ?? "emberfox";
        const pName = lead?.nickname || MONSTER_SPECIES[speciesId].name;
        const aresNpc = this.npcs.find((n) => n.id === "prof_ares") ?? null;
        this.promptOnboardingPlacement(aresNpc, pName, speciesId, true);
      });
    }

    const story = getFriendlyNpcDialogue(def.id, this.state);
    const lines = [...story.lines];

    // Mention open (not yet completed) daily villager requests naturally inside regular chat
    const villagerDailies = DAILY_VILLAGER_QUESTS.filter((dq) =>
      dq.giverNpcIds.includes(def.id),
    );
    for (const dq of villagerDailies) {
      const live = this.dailyQuests.quests.find((q) => q.key === dq.questKey);
      const claimId = dailyQuestClaimId(this.dailyQuests.day, dq.questKey);
      const claimed = this.state.claimedQuests.includes(claimId);
      if (!claimed && !live?.done) {
        const cur = live?.progress ?? 0;
        const target =
          live?.target ??
          (dq.questKey === "solve_10"
            ? 20
            : dq.questKey === "streak_5"
              ? 10
              : dq.questKey === "speed_8"
                ? 5
                : 4);
        lines.push(getDailyQuestReminderLine(dq, def.id, cur, target));
      }
    }

    const actions: DialogueAction[] = [];
    if (def.role === "merchant") {
      actions.push({
        label: "Open Supply Cart",
        variant: "teal",
        onClick: () => {
          if (this.state) this.ui.showShopModal(this.state);
        },
      });
    }
    if (def.id === "prof_ares") {
      actions.push({
        label: "Field Workshop",
        variant: "emerald",
        onClick: () => void this.openWorkshopTopicPicker(),
      });
      actions.push({
        label: "Open World Map",
        variant: "teal",
        onClick: () => this.openWorldMap(),
      });
    }
    actions.push({
      label: "See You Soon!",
      variant: "secondary",
      onClick: () => {},
    });

    this.ui.showDialogue({
      speaker: story.speaker || def.name,
      role: story.role ?? def.title,
      portraitId: story.portraitId ?? def.portraitId,
      lines,
      actions,
    });
  }

  private interactWithTrainer(npc: WorldNpcInstance, fromSight = false) {
    if (!this.state || !npc.trainer) return;
    ++this.npcDialogueSeq;
    const def = npc.trainer;
    const name = resolveTrainerName(def, this.state.gender);
    const portraitId = resolveTrainerPortrait(def, this.state.gender);
    const defeated = this.state.defeatedTrainers.includes(def.id);

    this.keys.clear();
    this.faceNpcInDialogue(npc);

    const trainerScript = getTrainerStoryScript(def.id, this.state);

    if (defeated) {
      this.sound.playUiPop(1.05);
      npc.actor.playEmote("wave");
      this.ui.showDialogue({
        speaker: name,
        role: def.title,
        portraitId,
        lines: trainerScript?.postDefeatLines ?? [def.postDefeatLine],
      });
      return;
    }

    const lockedGate = findLockedGateForTrainer(def.id, this.state);
    if (lockedGate) {
      this.sound.playUiPop(0.95);
      npc.actor.playEmote("taunt");
      this.ui.showDialogue({
        speaker: lockedGate.lockedSpeaker,
        role: lockedGate.lockedRole,
        portraitId: lockedGate.lockedPortraitId,
        lines: lockedGate.lockedLines,
      });
      return;
    }

    const missed = missedRouteGuard(def.id, this.state.defeatedTrainers);
    if (missed?.guardsRoute) {
      const guardName = resolveTrainerName(missed, this.state.gender);
      this.ui.showDialogue({
        speaker: name,
        role: def.title,
        portraitId,
        lines: [`First, beat ${guardName} ${missed.guardsRoute.location}. Then come back here!`],
      });
      return;
    }

    // Sanctum Wardens require apprentices defeated, switches lit, and real Field Atlas exploration!
    const remaining = remainingApprentices(def.id, this.state.defeatedTrainers);
    if (def.id === "tr_r1_rowan") {
      const p1 = this.state.storyFlags.includes("plate_r1_1");
      const p2 = this.state.storyFlags.includes("plate_r1_2");
      const charted = this.state.discoveredSpecies.length;
      const missing: string[] = [];
      if (remaining.length > 0) {
        missing.push(
          `defeat ${remaining.map((t) => resolveTrainerName(t, this.state!.gender)).join(" and ")} here in the courtyard`,
        );
      }
      if (!p1 || !p2) {
        missing.push("step onto both glowing mossy rune plates");
      }
      if (charted < 5) {
        missing.push(`chart at least 5 unique Wildlings in your Field Atlas (you have ${charted}/5)`);
      }
      if (missing.length > 0) {
        this.sound.playUiPop(1.0);
        npc.actor.playEmote("wave");
        this.ui.showDialogue({
          speaker: name,
          role: def.title,
          portraitId,
          lines: [
            "Welcome to the Moss Courtyard, challenger. My four Wildling squad tests only seasoned explorers.",
            `Before our Sunleaf Badge trial, ${missing.join(", and ")}. Come back strong!`,
          ],
        });
        return;
      }
    }
    if (def.id === "tr_r2_mara") {
      const m1 = this.state.storyFlags.includes("mirror_r2_1");
      const m2 = this.state.storyFlags.includes("mirror_r2_2");
      const charted = this.state.discoveredSpecies.length;
      const missing: string[] = [];
      if (remaining.length > 0) {
        missing.push(
          `defeat ${remaining.map((t) => resolveTrainerName(t, this.state!.gender)).join(" and ")} on the lighthouse deck`,
        );
      }
      if (!m1 || !m2) {
        missing.push("align both crystal mirror pedestals to ignite the beacon");
      }
      if (charted < 10) {
        missing.push(`chart at least 10 unique Wildlings in your Field Atlas (you have ${charted}/10)`);
      }
      if (missing.length > 0) {
        this.sound.playUiPop(1.0);
        npc.actor.playEmote("wave");
        this.ui.showDialogue({
          speaker: name,
          role: def.title,
          portraitId,
          lines: [
            "Ahoy, explorer! My five strong Tidecrest crew doesn't take challengers lightly!",
            `Before you step onto my deck, ${missing.join(", and ")}. Then let's clash!`,
          ],
        });
        return;
      }
    }
    if (def.id === "tr_r3_kael") {
      const charted = this.state.discoveredSpecies.length;
      const missing: string[] = [];
      if (remaining.length > 0) {
        missing.push(
          `defeat ${remaining.map((t) => resolveTrainerName(t, this.state!.gender)).join(" and ")} inside the Treetop Ring`,
        );
      }
      if (charted < 15) {
        missing.push(`chart at least 15 unique Wildlings in your Field Atlas (you have ${charted}/15)`);
      }
      if (missing.length > 0) {
        this.sound.playUiPop(1.0);
        npc.actor.playEmote("wave");
        this.ui.showDialogue({
          speaker: name,
          role: def.title,
          portraitId,
          lines: [
            "Welcome to the Treetop Ring, challenger. My Canopy Sanctum squad tests only seasoned explorers.",
            `Before our Lantern Badge trial, ${missing.join(", and ")}. Climb back strong!`,
          ],
        });
        return;
      }
    }
    if (def.id === "tr_r4_torin") {
      const b1 = this.state.storyFlags.includes("bellows_r4_1");
      const b2 = this.state.storyFlags.includes("bellows_r4_2");
      const charted = this.state.discoveredSpecies.length;
      const missing: string[] = [];
      if (remaining.length > 0) {
        missing.push(
          `defeat ${remaining.map((t) => resolveTrainerName(t, this.state!.gender)).join(" and ")} inside The Obsidian Forge`,
        );
      }
      if (!b1 || !b2) {
        missing.push("pump both Cinder Bellows pedestals to stoke the Obsidian Forge Hearth");
      }
      if (charted < 20) {
        missing.push(`chart at least 20 unique Wildlings in your Field Atlas (you have ${charted}/20)`);
      }
      if (missing.length > 0) {
        this.sound.playUiPop(1.0);
        npc.actor.playEmote("wave");
        this.ui.showDialogue({
          speaker: name,
          role: def.title,
          portraitId,
          lines: [
            "Welcome to The Obsidian Forge, explorer! My five Wildling forge team tests steel and spirit alike.",
            `Before our Emberstone Badge trial, ${missing.join(", and ")}. Step back up when the hearth roars!`,
          ],
        });
        return;
      }
    }
    if (def.id === "tr_r5_astrid") {
      const p1 = this.state.storyFlags.includes("prism_r5_1");
      const p2 = this.state.storyFlags.includes("prism_r5_2");
      const charted = this.state.discoveredSpecies.length;
      const missing: string[] = [];
      if (remaining.length > 0) {
        missing.push(
          `defeat ${remaining.map((t) => resolveTrainerName(t, this.state!.gender)).join(" and ")} inside The Aurora Observatory`,
        );
      }
      if (!p1 || !p2) {
        missing.push("align both Aurora Prism pedestals to focus the Observatory Dome");
      }
      if (charted < 25) {
        missing.push(`chart at least 25 unique Wildlings in your Field Atlas (you have ${charted}/25)`);
      }
      if (missing.length > 0) {
        this.sound.playUiPop(1.0);
        npc.actor.playEmote("wave");
        this.ui.showDialogue({
          speaker: name,
          role: def.title,
          portraitId,
          lines: [
            "Welcome beneath the stars of The Aurora Observatory, challenger! My five Wildling summit team awaits the finest explorers.",
            `Before our Starfrost Badge trial, ${missing.join(", and ")}. Return when the aurora shines clear!`,
          ],
        });
        return;
      }
    }

    if (fromSight) {
      this.sound.playBattleStart();
      npc.actor.playEmote("taunt");
    } else {
      this.sound.playUiPop(1.12);
      npc.actor.playEmote("taunt");
    }

    if (
      def.guardsRoute ||
      (def.role === "rival" && fromSight) ||
      (def.guardedChestId && !this.state.chestsOpened.includes(def.guardedChestId))
    ) {
      this.tamerVel.set(0, 0, 0);
      this.ui.showDialogue({
        speaker: name,
        role: def.title,
        portraitId,
        lines: trainerScript?.introLines ?? [def.introLine],
        required: true,
        onClose: async () => {
          if (this.startingForcedBattle) return;
          this.startingForcedBattle = true;
          try {
            await this.startTrainerBattle(def, npc);
          } finally {
            this.startingForcedBattle = false;
            if (this.mode !== "battle" && this.stagedRivalNpc === npc) {
              this.stagedRivalNpc = null;
              npc.actor.anchor.visible = false;
              npc.actor.anchor.position.copy(npc.pos);
              npc.actor.setFacing(npc.baseYaw);
            }
          }
        },
      });
      return;
    }

    const actions: DialogueAction[] = [
      {
        label: `Battle ${name}!`,
        variant: "emerald",
        onClick: () => void this.startTrainerBattle(def, npc),
      },
    ];
    if (!fromSight || def.role === "optional") {
      actions.push({
        label: "Maybe Later",
        variant: "secondary",
        onClick: () => {
          npc.aggroCooldown = 5.0;
        },
      });
    }

    this.ui.showDialogue({
      speaker: name,
      role: def.title,
      portraitId,
      lines: trainerScript?.introLines ?? [def.introLine],
      actions,
    });
  }

  private async startTrainerBattle(def: TrainerDef, npc: WorldNpcInstance) {
    if (!this.state || this.mode !== "explore" || def.team.length === 0) return;
    const firstMember = def.team[0];
    const sp = MONSTER_SPECIES[firstMember.speciesId];

    // Place trainer's first Wildling neatly between the trainer's live position and the player
    const npcPos = npc.actor.anchor.position;
    const toPlayerX = this.tamerPos.x - npcPos.x;
    const toPlayerZ = this.tamerPos.z - npcPos.z;
    const d = Math.hypot(toPlayerX, toPlayerZ) || 1;
    const ox = npcPos.x + (toPlayerX / d) * Math.min(2.2, d * 0.45);
    const oz = npcPos.z + (toPlayerZ / d) * Math.min(2.2, d * 0.45);
    const oppPos = new THREE.Vector3(ox, terrainHeight(ox, oz), oz);

    if (this.trainerBattleActor) {
      this.scene.remove(this.trainerBattleActor.anchor);
      this.trainerBattleActor.dispose();
      this.trainerBattleActor = null;
    }

    const actor = await createCreatureActor(sp.modelPath, {
      rigKind: sp.rigKind,
      targetHeight: this.wildlingTargetHeight(firstMember.speciesId, "world"),
      position: oppPos,
      yaw: Math.atan2(toPlayerX, toPlayerZ),
      eyeLightHex: sp.accentHex,
      mass: massForSpecies(firstMember.speciesId),
    });
    actor.setMood(this.world.getMood());
    this.scene.add(actor.anchor);
    this.trainerBattleActor = actor;

    const syntheticWild: WildInstance = {
      spec: {
        id: `trainer-${def.id}-0`,
        speciesId: firstMember.speciesId,
        level: firstMember.level,
        homeX: ox,
        homeZ: oz,
        roamRadius: 0,
      },
      actor,
      pos: oppPos,
      yaw: actor.anchor.rotation.y,
      target: oppPos.clone(),
      waitTimer: 0,
      active: true,
      respawnTimer: 0,
      reactCooldown: 0,
      wasNearTamer: false,
    };

    this.startBattle(syntheticWild, undefined, {
      def,
      npc,
      team: def.team,
      teamIndex: 0,
    });
  }

  private async activateSanctumSwitch(sw: SanctumSwitchDef) {
    if (!this.state || this.state.storyFlags.includes(sw.flagId)) return;
    const lockedGate = findLockedGateForSwitch(sw.id, this.state);
    if (lockedGate) {
      this.keys.clear();
      this.sound.playUiPop(0.95);
      this.ui.showDialogue({
        speaker: lockedGate.lockedSpeaker,
        role: lockedGate.lockedRole,
        portraitId: lockedGate.lockedPortraitId,
        lines: lockedGate.lockedLines,
      });
      return;
    }
    const res = await this.client.sendAction(this.state, {
      type: "set_flag",
      flagId: sw.flagId,
    });
    this.state = res.state;
    this.sound.playLevelUp();
    const pos = new THREE.Vector3(sw.x, terrainHeight(sw.x, sw.z), sw.z);
    this.vfx.spawnHealBurst(pos);
    this.tamer?.playAction("cheer");
    this.syncWorldStory();

    if (sw.zoneId === "r1_sunmeadow") {
      const both =
        this.state.storyFlags.includes("plate_r1_1") &&
        this.state.storyFlags.includes("plate_r1_2");
      this.ui.toast(
        both
          ? "Both Mossy Rune Plates glow! The stepping stones rose to Warden Rowan's dais!"
          : `${sw.label} activated! Step on the other mossy rune plate across the courtyard!`,
        3600,
      );
    } else if (sw.zoneId === "r4_cindersteppe") {
      const both =
        this.state.storyFlags.includes("bellows_r4_1") &&
        this.state.storyFlags.includes("bellows_r4_2");
      this.ui.toast(
        both
          ? "Both Cinder Bellows roar to life! The Obsidian Forge Hearth blazes bright! Challenge Forgemaster Torin!"
          : `${sw.label} stoked! Pump the second Cinder Bellows pedestal across the Forge!`,
        3600,
      );
    } else if (sw.zoneId === "r5_frostspire") {
      const both =
        this.state.storyFlags.includes("prism_r5_1") &&
        this.state.storyFlags.includes("prism_r5_2");
      this.ui.toast(
        both
          ? "Both Aurora Prisms shine in harmony! The Observatory Dome blazes with starlight! Challenge Warden Astrid!"
          : `${sw.label} aligned! Activate the second Aurora Prism pedestal across the Observatory!`,
        3600,
      );
    } else {
      const both =
        this.state.storyFlags.includes("mirror_r2_1") &&
        this.state.storyFlags.includes("mirror_r2_2");
      this.ui.toast(
        both
          ? "Both Crystal Mirrors aligned! The Leaning Lighthouse beacon blazes bright! Challenge Captain Mara!"
          : `${sw.label} aligned! Activate the second crystal mirror pedestal!`,
        3600,
      );
    }
    this.syncExploreHud();
  }

  private async collectWorldItem(col: WorldCollectibleDef) {
    if (!this.state || this.state.collectedItems.includes(col.id)) return;
    this.keys.clear();
    const res = await this.client.sendAction(this.state, {
      type: "collect_item",
      itemId: col.id,
    });
    this.state = res.state;
    this.sound.playVictory();
    this.vfx.spawnHealBurst(new THREE.Vector3(col.x, terrainHeight(col.x, col.z), col.z));
    this.tamer?.playAction("cheer");
    this.syncWorldStory();
    const material = craftMaterial(col.itemId);
    if (material && !res.meta?.alreadyCollected) this.ui.toast(`Craft Bench: +1 ${material}`);
    const matchingQuest = WILDREACH_QUESTS.find(
      (q) => q.objective.kind === "collect_item" && q.objective.itemId === col.itemId,
    );
    const linkedGates = findGatesUsingCollectible(col.id);
    const gateFeedbackLines: string[] = [];
    for (const gate of linkedGates) {
      const total = gate.requiredCollectibles.length;
      const have = gate.requiredCollectibles.filter((id) =>
        this.state!.collectedItems.includes(id),
      ).length;
      if (have >= total) {
        gateFeedbackLines.push(gate.unlockedBanner);
      } else if (gate.id === "gate_r2_pier") {
        gateFeedbackLines.push(
          `${have} of ${total} Harbor Chain Keys found! Search the other end of Shellwind Beach for the second key!`,
        );
      } else {
        gateFeedbackLines.push(
          `${have} of ${total} keys found for ${gate.label}! Keep exploring to find the rest!`,
        );
      }
    }

    if (matchingQuest) {
      const prog = this.ui.getQuestProgress(matchingQuest, this.state);
      const turnIn = getNpcTurnInInfo(matchingQuest.giverNpcId);
      if (prog.complete && !prog.claimed) {
        this.ui.showDialogue({
          speaker: col.label,
          role: matchingQuest.title,
          portraitId: turnIn.portraitId,
          lines: [
            `You found ${col.label} (${prog.current} of ${prog.target})! That completes "${matchingQuest.title}"!`,
            `Head back to ${turnIn.shortLocation} and talk to ${turnIn.npcName} to turn it in and claim your reward!`,
            ...gateFeedbackLines,
          ],
        });
      } else if (!prog.complete) {
        const remaining = Math.max(1, prog.target - prog.current);
        this.ui.showDialogue({
          speaker: col.label,
          role: matchingQuest.title,
          portraitId: turnIn.portraitId,
          lines: [
            `You found ${col.label}! (${prog.current} of ${prog.target} collected for "${matchingQuest.title}")`,
            `Search the area for ${remaining} more, then bring them back to ${turnIn.npcName} in ${turnIn.shortLocation}!`,
            ...gateFeedbackLines,
          ],
        });
      } else {
        this.ui.showDialogue({
          speaker: col.label,
          role: matchingQuest.title,
          portraitId: turnIn.portraitId,
          lines: [
            `You picked up ${col.label}! Bring it back to ${turnIn.npcName} in ${turnIn.shortLocation}.`,
            ...gateFeedbackLines,
          ],
        });
      }
    } else if (linkedGates.length > 0) {
      const firstGate = linkedGates[0]!;
      this.ui.showDialogue({
        speaker: col.label,
        role: firstGate.label,
        portraitId: firstGate.lockedPortraitId,
        lines: [
          `You picked up ${col.label}!`,
          ...gateFeedbackLines,
        ],
      });
    } else {
      this.ui.showDialogue({
        speaker: col.label,
        role: "Frontier Discovery",
        lines: [
          `You picked up ${col.label}! Bring it back to town to see who is looking for it.`,
        ],
      });
    }
    this.syncExploreHud();
  }

  private async interactWithGrandCompass() {
    if (!this.state || this.compassActivating) return;
    this.keys.clear();
    const [nextBadge] = getPendingCompassBadges(this.state);
    if (nextBadge) {
      this.compassActivating = { id: nextBadge, start: Infinity };
      this.dialogueLookTarget = compassOffset(nextBadge).add(this.world.compassPos);
      this.tamerVel.set(0, 0, 0);
      const seq = this.zoneLoadSeq;
      const res = await this.client.sendAction(this.state, {
        type: "set_flag",
        flagId: compassFlagForBadge(nextBadge),
      }).catch(() => null);
      if (seq !== this.zoneLoadSeq) return;
      if (!res || this.mode !== "explore") {
        this.compassActivating = null;
        if (!res) this.ui.toast("Could not save the badge. Please try again.", 3000);
        return;
      }
      this.state = res.state;
      this.syncWorldStory();
      this.world.triggerCompassActivation(nextBadge);
      this.compassActivating.start = this.elapsed;
      this.syncExploreHud();
      this.sound.playVictory();
      this.tamer?.playAction("cheer");
      this.partner?.playAction("cheer");
      return;
    }

    const litCount = BADGE_ORDER.filter((b) =>
      isCompassBadgeActivated(b, this.state!),
    ).length;
    this.sound.playUiPop(1.05);
    this.ui.showDialogue({
      speaker: "The Grand Compass",
      role: "Beacon Town Ancient Monument",
      lines:
        litCount === 0
          ? [
              "Five carved stone sockets circle the ancient brass compass, each waiting for a Frontier Badge crystal.",
              "Explore Sunmeadow Valley and challenge the hidden Sanctum Warden to earn your first Badge, then bring it back here to light the ring!",
            ]
          : [
              `${litCount} of 5 Frontier Crystals blaze bright above the Grand Compass ring!`,
              litCount === 1
                ? "The Sunleaf crystal hums with emerald light, keeping the Coastline Way Arch open to Driftglass Coast!"
                : litCount === 2
                  ? "Both the Sunleaf and Tidecrest crystals shine in harmony across Beacon Town, and the northern Way Arch hums toward Whispering Canopy!"
                  : litCount === 3
                    ? "Three Frontier Crystals blaze above the ring, keeping the Cindersteppe Way Arch glowing atop The Treetop Ring!"
                    : "Four Frontier Crystals sing in golden harmony! The Emberstone flame now warms the high pass toward Frostspire Peaks!",
            ],
    });
  }

  private useWayArch(arch: WayArchDef) {
    if (!this.state) return;
    this.keys.clear();
    const hasBadge =
      !arch.unlockRequiresBadgeId || this.state.badges.includes(arch.unlockRequiresBadgeId);
    const unlocked =
      !arch.unlockRequiresBadgeId ||
      isCompassBadgeActivated(arch.unlockRequiresBadgeId, this.state);

    if (arch.targetZoneId && unlocked) {
      void this.travelToZone(arch.targetZoneId, {
        x: arch.targetSpawnX ?? 0,
        z: arch.targetSpawnZ ?? 0,
      });
      return;
    }

    this.sound.playUiPop(1.0);
    if (arch.unlockRequiresBadgeId && hasBadge && !unlocked) {
      const badge = BADGES[arch.unlockRequiresBadgeId];
      this.ui.showDialogue({
        speaker: arch.label,
        role: "Sleeping Way Arch",
        lines: [
          `Your ${badge.name} hums near the carved stone, but its crystal has not been awakened yet!`,
          `Return to Beacon Town and activate the Grand Compass in the plaza to set the ${badge.name} into place and open this Way Arch!`,
        ],
      });
    } else if (arch.unlockRequiresBadgeId && !unlocked) {
      const badge = BADGES[arch.unlockRequiresBadgeId];
      this.ui.showDialogue({
        speaker: arch.label,
        role: "Starfall Veil Barrier",
        lines: [
          `A shimmering frontier veil guards the path to ${arch.targetRegionName}.`,
          `Earn the ${badge.name} from ${badge.wardenName} in ${badge.sanctumName}, then activate it on Beacon Town's Grand Compass to open this Way Arch!`,
        ],
      });
    } else {
      this.ui.showDialogue({
        speaker: arch.label,
        role: "Starfall Veil Ahead",
        lines: [
          `Beyond this ancient Way Arch lies ${arch.targetRegionName}, wrapped in the sparkling Starfall Veil.`,
          "The Institute Frontier Survey is charting this next chapter of The Wildreach for future expeditions!",
        ],
      });
    }
  }

  private nearCraftBench() {
    return this.mode === "explore" && this.activeZoneId === "r1_sunmeadow" &&
      !!this.state && canUseBench(this.state) &&
      Math.hypot(this.tamerPos.x - CRAFT_BENCH.x, this.tamerPos.z - CRAFT_BENCH.z) < 3;
  }

  private craftingBusy = false;

  private openCraftBench() {
    if (!this.state || !this.nearCraftBench() || this.craftingBusy) return;
    this.keys.clear();
    this.ui.showCraftBench(this.state, (id, revision) => void this.makeSupplies(id, revision));
  }

  private async makeSupplies(recipe: RecipeId, revision: number) {
    if (!this.state || this.craftingBusy || !this.nearCraftBench()) return;
    const before = this.state;
    this.craftingBusy = true;
    try {
      const result = await this.client.sendAction(before, { type: "craft", recipe, revision });
      if (this.state !== before) return;
      this.state = result.state;
      if (result.meta?.crafted) {
        this.sound.playUiPop(1.3);
        this.ui.toast(`Made ${RECIPES[recipe].label}!`);
      } else {
        this.ui.toast("Check your supplies and try again.");
      }
      this.syncExploreHud();
    } catch {
      this.ui.toast("Could not check the bench. Please try again.");
    } finally {
      this.craftingBusy = false;
      if (this.state?.profileId === before.profileId && this.ui.isCraftBenchOpen()) this.openCraftBench();
    }
  }

  private openCampfireMenu(label: string) {
    if (!this.state || this.mode !== "explore") return;
    this.keys.clear();
    const isCustomCurriculum = Boolean(
      this.state.curriculumId && this.state.curriculumId !== MATH_CURRICULUM_ID,
    );
    const actions: DialogueAction[] = [
      { label: "Rest and Heal", variant: "emerald", onClick: () => void this.healAtCampfire() },
      ...(isCustomCurriculum
        ? [
            {
              label: "Field Study with Ares",
              variant: "teal" as const,
              onClick: () => {
                void this.healAtCampfire().then(() => this.openWorkshopTopicPicker());
              },
            },
          ]
        : []),
      { label: "Manage Party", onClick: () => this.openPartyMenu() },
      { label: "Leave", onClick: () => {} },
    ];
    this.ui.showDialogue({
      speaker: `${label} Campfire`,
      role: "A Place to Rest",
      lines: [
        isCustomCurriculum
          ? "Take a moment to rest, study with Professor Ares, or change your party."
          : "Take a moment to rest or change your party.",
      ],
      actions,
    });
  }

  private async healAtCampfire(origin?: { x: number; z: number }) {
    if (!this.state) return;
    const res = await this.client.sendAction(this.state, { type: "heal_campfire" });
    this.state = res.state;
    await this.ensureLeadPartnerActor();
    const camp = origin ?? this.getActiveCampfirePos();
    this.vfx.spawnHealBurst(
      new THREE.Vector3(camp.x, terrainHeight(camp.x, camp.z), camp.z),
    );
    this.tamer?.playAction("cheer");
    this.partner?.playAction("cheer");
    this.sound.playHeal();
    this.ui.toast("Campfire warmth restored your team's HP!");
    this.syncExploreHud();
  }

  // The chest, not the trainer's facing or line of sight, defines the encounter.
  private nearbyChestGuard(): WorldNpcInstance | null {
    if (!this.state) return null;
    const chest = this.world.chests.find(c => !c.opened &&
      Math.hypot(this.tamerPos.x - c.x, this.tamerPos.z - c.z) <= 6);
    if (!chest) return null;
    const guard = undefeatedChestGuard(chest.id, this.state.defeatedTrainers);
    return guard ? this.npcs.find(n => n.trainer?.id === guard.id) ?? null : null;
  }

  private async tryOpenChest(chest: WorldChest) {
    if (!this.state || chest.opened || this.startingForcedBattle) return;
    const guard = undefeatedChestGuard(chest.id, this.state.defeatedTrainers);
    if (guard) {
      const npc = this.npcs.find(n => n.trainer?.id === guard.id);
      if (npc) this.interactWithTrainer(npc);
      return;
    }
    const problem = await this.client.nextProblem();
    this.ui.showMathGate({
      actionLabel: `Unlock ${chest.label}`,
      problem,
      streak: 0,
      ...this.mathGateTutorHooks(),
      onCancel: () => {},
      onResolve: async (res) => {
        this.recordMathGateResult(problem, res);
        if (!res.correct) {
          this.sound.playMathWrong();
          this.ui.toast("The lock clicked shut, try again anytime!");
          return;
        }
        const coinReward = chest.coinReward ?? 25;
        const opened = await this.client.sendAction(this.state!, {
          type: "open_chest",
          chestId: chest.id,
          orbReward: chest.orbReward,
          berryReward: chest.berryReward,
          coinReward,
        });
        this.state = opened.state;
        if (!opened.state.chestsOpened.includes(chest.id)) {
          this.ui.toast("Beat the trainer guarding this chest first!");
          return;
        }
        this.sound.playVictory();
        this.world.markChestOpened(chest.id);
        this.vfx.spawnHealBurst(
          new THREE.Vector3(chest.x, terrainHeight(chest.x, chest.z), chest.z),
        );
        this.tamer?.playAction("cheer");
        this.ui.toast(
          `Chest opened! +${coinReward} Coins, +${chest.orbReward} Orbs, and +${chest.berryReward} XP Berries!`,
          3200,
        );
        this.syncExploreHud();
      },
    });
  }

  private async executeSneakThrow(target: WildInstance) {
    if (
      !this.state ||
      this.sneakBusy ||
      !target.active ||
      this.isAwaitingFirstHuntTutorial() ||
      this.firstHuntTutorial
    ) {
      return;
    }
    if (this.state.orbs <= 0) {
      this.ui.toast("Out of Capture Orbs! Buy more from Pippa's Supply Cart or earn them from quests and chests.");
      return;
    }
    this.sneakBusy = true;
    const sp = MONSTER_SPECIES[target.spec.speciesId];
    const problem = await this.client.nextProblem();

    this.ui.showMathGate({
      actionLabel: `Sneak Catch ${sp.name}!`,
      problem,
      streak: 1,
      ...this.mathGateTutorHooks(),
      onCancel: () => {
        this.sneakBusy = false;
      },
      onResolve: async (res) => {
        this.recordMathGateResult(problem, res);
        if (!res.correct) {
          this.sound.playMathWrong();
          this.sneakBusy = false;
          this.ui.toast(`Oops! ${sp.name} spotted you! Battle time!`);
          this.startBattle(target);
          return;
        }
        this.sound.playMathCorrect(1);

        // Face target & toss sculpted Capture Orb right across the meadow!
        const dx = target.pos.x - this.tamerPos.x;
        const dz = target.pos.z - this.tamerPos.z;
        this.tamerYaw = Math.atan2(dx, dz);
        const catchChance = calculateCatchChance({
          speciesId: target.spec.speciesId,
          hpRatio: 1.0,
          isSneak: true,
          streak: 1,
        });
        const caught = Math.random() < catchChance;

        this.tamer?.playAction("throw", {
          dur: TAMER_THROW_END,
          triggerAt: TAMER_THROW_RELEASE / TAMER_THROW_END,
          onTrigger: () => {
            this.sound.playOrbThrow();
            const fromPos = this.tamer
              ? this.tamer.getCastOrigin()
              : this.tamerPos.clone().add(new THREE.Vector3(0, 1.1, 0));
            this.vfx.spawnCaptureOrb({
              fromPos,
              targetPos: target.actor.getWorldCenter(),
              willCatch: caught,
              onAbsorb: () => {
                this.sound.playOrbAbsorb();
                target.actor.setCaptured(true);
              },
              onBounce: (idx) => this.sound.playOrbBounce(idx),
              onWiggle: (idx) => this.sound.playOrbWiggle(idx),
              onClick: () => this.sound.playOrbClick(),
              onMotionBlur: (s, dx, dy, r) => this.setDirectMotionBlur(s, dx, dy, r),
              onImpactPulse: (amt, hex) => {
                this.impactPulse = Math.max(this.impactPulse, amt);
                this.impactTintHex = hex;
              },
              onResult: async (success) => {
                this.sneakBusy = false;
                if (success) {
                  this.sound.playCatchFanfare();
                  await this.completeCatch(target, true);
                } else {
                  this.sound.playOrbBreakout();
                  target.actor.setCaptured(false);
                  const synced = await this.client.sendAction(this.state!, {
                    type: "sync_hp",
                    orbsDelta: -1,
                  });
                  this.state = synced.state;
                  this.ui.toast(`${sp.name} broke free! Battle time!`);
                  this.startBattle(target);
                }
              },
            });
          },
        });
      },
    });
  }

  private async completeCatch(
    target: WildInstance,
    usedOrb: boolean,
    opts?: {
      preResolvedMeta?: Record<string, unknown>;
      deferredPendingMoves?: Array<{ monsterId: string; moves: MonsterMove[] }>;
      deferredEvolutions?: PendingEvolution[];
    },
  ) {
    if (!this.state) return;
    target.active = false;
    target.respawnTimer = target.spec.site ? 35 + Math.random() * 30 : 28;
    target.actor.anchor.visible = false;
    target.actor.setCaptured(false);

    // Catch XP goes to the original lead (or battle participants), even if the new catch takes its slot.
    const beforeCatch = getPartyMonsters(this.state).find(m => m.partySlot === 0);
    let meta: Record<string, unknown> | undefined = opts?.preResolvedMeta;
    if (!meta) {
      const res = await this.client.sendAction(this.state, {
        type: "catch",
        speciesId: target.spec.speciesId,
        level: target.spec.level,
        usedOrb,
      });
      this.state = res.state;
      meta = res.meta;
    }
    const newMon =
      (meta?.monster as OwnedMonster | undefined) ??
      this.state.monsters[this.state.monsters.length - 1];
    const xpAwards = Array.isArray(meta?.xpAwards)
      ? (meta.xpAwards as BattleXpAwardEntry[])
      : [];
    const catchPendingEvos: PendingEvolution[] = opts?.deferredEvolutions
      ? [...opts.deferredEvolutions]
      : [];
    if (!opts?.deferredEvolutions) {
      for (const award of xpAwards) {
        if (
          award.pendingEvolution &&
          !catchPendingEvos.some((e) => e.monsterId === award.pendingEvolution!.monsterId)
        ) {
          catchPendingEvos.push(award.pendingEvolution);
        }
      }
      const singlePending =
        (meta?.pendingEvolution as PendingEvolution | null | undefined) ?? null;
      if (
        singlePending &&
        !catchPendingEvos.some((e) => e.monsterId === singlePending.monsterId)
      ) {
        catchPendingEvos.push(singlePending);
      }
    }
    const catchPendingMoves: Array<{ monsterId: string; moves: MonsterMove[] }> =
      opts?.deferredPendingMoves
        ? [...opts.deferredPendingMoves]
        : xpAwards
            .filter((a) => a.pendingMovesToLearn.length > 0)
            .map((a) => ({ monsterId: a.monsterId, moves: [...a.pendingMovesToLearn] }));

    let xpSummary: string | undefined;
    if (!opts?.preResolvedMeta && xpAwards.length > 0) {
      const primary = xpAwards[0]!;
      if (primary.xpGain > 0) {
        const mon = this.state.monsters.find((m) => m.id === primary.monsterId) ?? beforeCatch;
        const name = mon ? monsterDisplayName(mon) : "Your partner";
        xpSummary = primary.leveledUp
          ? `${name} gained +${primary.xpGain} XP and grew to Lv. ${primary.newLevel}!`
          : `${name} gained +${primary.xpGain} XP!`;
      }
    }

    this.triggerVictoryCheer(this.tamer, this.tamerPos, {
      withBurst: !opts?.preResolvedMeta,
      withAudio: !this.partner,
    });
    this.triggerVictoryCheer(this.partner, this.partnerPos, {
      withBurst: !opts?.preResolvedMeta,
    });

    const activeTutorial = this.firstHuntTutorial;
    this.ui.showCatchNicknameModal(
      newMon,
      async (nickname, swapIntoSlot) => {
        if (nickname && this.state) {
          const renamed = await this.client.sendAction(this.state, {
            type: "nickname",
            monsterId: newMon.id,
            nickname,
          });
          this.state = renamed.state;
        }
        const caughtName = nickname || MONSTER_SPECIES[newMon.speciesId].name;
        let replacedName: string | null = null;
        let joinedParty = newMon.inParty;
        if (typeof swapIntoSlot === "number" && this.state) {
          const outgoing = getPartyMonsters(this.state).find(
            (m) => m.partySlot === swapIntoSlot,
          );
          replacedName = outgoing ? monsterDisplayName(outgoing) : null;
          const swapped = await this.client.sendAction(this.state, {
            type: "swap_party",
            monsterId: newMon.id,
            slot: swapIntoSlot,
          });
          this.state = swapped.state;
          joinedParty = true;
          await this.ensureLeadPartnerActor();
        }
        if (this.state && !this.state.storyFlags.includes("first_capture_tutorial_done")) {
          const flagged = await this.client.sendAction(this.state, {
            type: "set_flag",
            flagId: "first_capture_tutorial_done",
          });
          this.state = flagged.state;
        }
        this.firstHuntTutorial = null;
        this.ui.setExploreTutorialOverlay(null);
        await this.enterExploreMode();
        await this.refreshMeadowPasture();
        this.ui.toast(
          replacedName
            ? `${caughtName} joined your party! ${replacedName} headed to camp.`
            : joinedParty
              ? `${caughtName} joined your party!`
              : `${caughtName} is resting at camp!`,
          3000,
        );
        if (!opts?.preResolvedMeta) {
          const lead = this.state?.monsters.find(m => m.id === beforeCatch?.id);
          if (beforeCatch && lead && lead.level > beforeCatch.level) {
            const known = new Set(getActiveMonsterMoves(beforeCatch).map(m => m.id));
            const learned = getActiveMonsterMoves(lead).filter(m => !known.has(m.id));
            if (learned.length) {
              this.sound.playLevelUp();
              await this.ui.showLearnedMoves(lead, learned);
            }
          }
        }
        for (const entry of catchPendingMoves) {
          if (!this.state) break;
          if (entry.moves.length > 0) {
            await this.promptPendingMovesToLearn(entry.monsterId, entry.moves);
          }
        }
        for (const evo of catchPendingEvos) {
          if (!this.state) break;
          await this.promptPendingEvolution(evo);
        }
        if (activeTutorial && this.state) {
          const aresNpc = activeTutorial.aresNpc ?? this.npcs.find((n) => n.id === "prof_ares") ?? null;
          if (aresNpc) {
            const ax = this.tamerPos.x - 2.1;
            const az = this.tamerPos.z - 0.8;
            aresNpc.actor.anchor.position.set(ax, terrainHeight(ax, az), az);
            this.faceNpcInDialogue(aresNpc);
            aresNpc.actor.playEmote("cheer");
            this.vfx.spawnHealBurst(this.tamerPos);
            this.sound.playVictory();
          }
          const celeb = getFirstHuntTutorialDialogue(this.state, "caught");
          this.ui.showDialogue({
            speaker: celeb.speaker,
            role: celeb.role ?? "Head of the Institute Frontier Survey",
            portraitId: celeb.portraitId ?? "prof_ares",
            lines: celeb.lines,
            onClose: () => {
              if (aresNpc) {
                // Prof. Ares walks smoothly back through Beacon Town's gate instead of vanishing!
                this.queueNpcWalk(
                  aresNpc,
                  [
                    new THREE.Vector3(-1.4, terrainHeight(-1.4, -22.0), -22.0),
                    new THREE.Vector3(-7.6, terrainHeight(-7.6, -24.8), -24.8),
                  ],
                  5.2,
                  () => {
                    aresNpc.actor.anchor.position.copy(aresNpc.pos);
                    aresNpc.actor.setFacing(aresNpc.baseYaw);
                  },
                );
              }
            },
          });
        }
      },
      {
        party: !newMon.inParty ? getPartyMonsters(this.state) : undefined,
        ...(xpSummary ? { xpSummary } : {}),
      },
    );
  }

  // ---- Fluid Overworld Moving-Attack Ambush -> Seamless Meadow Battle ----

  /** Shared wild combat selector used by BOTH [F] ambush key AND explore prompt for 100% sync */
  private findBestWildCombatTarget(maxDist = 13.5): WildInstance | null {
    if (
      this.isAwaitingFirstHuntTutorial() ||
      this.firstHuntTutorial?.stage === "ares_approaching"
    ) {
      return null;
    }
    const camFwdX = -Math.sin(this.camYaw);
    const camFwdZ = -Math.cos(this.camYaw);
    let best: WildInstance | null = null;
    let bestScore = Infinity;
    for (const w of this.wilds) {
      if (!w.active || !w.actor.anchor.visible) continue;
      const dx = w.pos.x - this.tamerPos.x;
      const dz = w.pos.z - this.tamerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > maxDist) continue;
      const align = d > 0.01 ? (dx * camFwdX + dz * camFwdZ) / d : 1;
      // Favor wild monsters ahead of camera view while still grabbing close flankers
      const score = d * (1.28 - 0.38 * align);
      if (score < bestScore) {
        bestScore = score;
        best = w;
      }
    }
    return best;
  }

  private prepareTackle(from: THREE.Vector3, mark: THREE.Vector3, target: CreatureActor) {
    return new TackleRecovery(
      from, mark, target.anchor.position, terrainHeight,
      (probe) => this.resolveWorldPositionSafe(probe, 0.5).pushed,
      (pos, dir, intensity, kind) => this.vfx.spawnStepDust(pos, dir, intensity, kind),
    );
  }

  private prepareBodySlam(from: THREE.Vector3, mark: THREE.Vector3, target: CreatureActor) {
    return new BodySlamRecovery(
      from, mark, target.anchor.position, terrainHeight,
      (probe) => this.resolveWorldPositionSafe(probe, 0.5).pushed,
      (pos, dir, intensity, kind) => this.vfx.spawnStepDust(pos, dir, intensity, kind),
    );
  }

  private prepareHornRam(from: THREE.Vector3, mark: THREE.Vector3, target: CreatureActor) {
    return new HornRamRecovery(
      from, mark, target.anchor.position, terrainHeight,
      (probe) => this.resolveWorldPositionSafe(probe, 0.5).pushed,
      (pos, dir, intensity, kind) => this.vfx.spawnStepDust(pos, dir, intensity, kind),
    );
  }

  private applyStrikeMotionBlur(
    fromPos: THREE.Vector3,
    toPos: THREE.Vector3,
    strength: number,
    dirX: number,
    dirY: number,
    radial: number,
  ) {
    if (!Number.isFinite(strength) || strength <= 0.001) {
      this.motionBlurStrength = 0;
      this.motionBlurRadial = 0;
      this.motionBlurDriven = false;
      this.post.setMotionBlur(0, 0, 0, 0);
      return;
    }
    this.blurBaseTmp.copy(fromPos);
    this.blurBaseTmp.y += 0.6;
    this.blurFwdTmp.copy(toPos).sub(fromPos).setY(0);
    if (this.blurFwdTmp.lengthSq() > 1e-5) {
      this.blurFwdTmp.normalize().add(this.blurBaseTmp);
    } else {
      this.blurFwdTmp.copy(this.blurBaseTmp).add(new THREE.Vector3(1, 0, 0));
    }
    this.blurUpTmp.copy(this.blurBaseTmp);
    this.blurUpTmp.y += 1.0;

    this.blurBaseTmp.project(this.camera);
    this.blurFwdTmp.project(this.camera);
    this.blurUpTmp.project(this.camera);

    const fx = this.blurFwdTmp.x - this.blurBaseTmp.x;
    const fy = this.blurFwdTmp.y - this.blurBaseTmp.y;
    const fLen = Math.hypot(fx, fy) || 1;
    const ux = this.blurUpTmp.x - this.blurBaseTmp.x;
    const uy = this.blurUpTmp.y - this.blurBaseTmp.y;
    const uLen = Math.hypot(ux, uy) || 1;

    const sx = (fx / fLen) * dirX + (ux / uLen) * dirY;
    const sy = (fy / fLen) * dirX + (uy / uLen) * dirY;
    this.motionBlurStrength = strength;
    this.motionBlurDirX = sx;
    this.motionBlurDirY = sy;
    this.motionBlurRadial = radial;
    this.motionBlurDriven = true;
    this.post.setMotionBlur(strength, sx, sy, radial);
  }

  private setDirectMotionBlur(
    strength: number,
    dirX: number,
    dirY: number,
    radial: number,
  ) {
    if (!Number.isFinite(strength) || strength <= 0.001) {
      this.motionBlurStrength = 0;
      this.motionBlurRadial = 0;
      this.motionBlurDriven = false;
      this.post.setMotionBlur(0, 0, 0, 0);
      return;
    }
    this.motionBlurStrength = strength;
    this.motionBlurDirX = dirX;
    this.motionBlurDirY = dirY;
    this.motionBlurRadial = radial;
    this.motionBlurDriven = true;
    this.post.setMotionBlur(strength, dirX, dirY, radial);
  }

  private playActorKo(
    actor: CreatureActor | null,
    pos: THREE.Vector3,
    opts: { isPlayer: boolean; heavy?: boolean; colorHex?: number },
  ): Promise<void> {
    if (!actor) return Promise.resolve();
    const seq = new KoFaintSequence(opts.isPlayer);
    this.vfx.spawnKoEffect(pos, {
      colorHex: opts.colorHex,
      isRecall: true,
      heavy: opts.heavy,
    });
    actor.playAction("ko", {
      koSequence: seq,
      dur: seq.dur,
      onKoFoley: (phase) => this.sound.playKoFaint(phase, { heavy: opts.heavy }),
      onKoStep: (intensity, stepKind) =>
        this.vfx.spawnStepDust(pos, undefined, intensity, stepKind),
      onMotionBlur: (s, dx, dy, r) => this.setDirectMotionBlur(s, dx, dy, r),
    });
    return new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallback);
        resolve();
      };
      seq.afterReturn(done);
      const fallback = window.setTimeout(() => {
        seq.finish();
        done();
      }, Math.round(seq.dur * 1000 + 250));
    });
  }

  private triggerVictoryCheer(
    actor: CreatureActor | null,
    pos: THREE.Vector3,
    opts?: { withBurst?: boolean; colorHex?: number; withAudio?: boolean },
  ) {
    if (!actor) return;
    if (opts?.withBurst) {
      this.vfx.spawnVictoryBurst(pos, { colorHex: opts.colorHex });
    }
    const playAudio = opts?.withAudio !== false;
    actor.playAction("cheer", {
      onVictoryStep: (intensity, stepKind) =>
        this.vfx.spawnStepDust(pos, undefined, intensity, stepKind),
      onVictoryFoley: (phase, intensity) => {
        if (playAudio && phase === "sparkle") {
          this.sound.playVictorySparkle(intensity);
        }
      },
      onVictoryBloom: (amount) => {
        if (amount > 0.001) {
          this.impactPulse = Math.max(this.impactPulse, amount);
          this.impactTintHex = 0xffe484;
        }
      },
    });
  }

  private spawnMeleeImpactSmear(
    kind: MeleeKind,
    contactPoint: THREE.Vector3,
    attackerPos: THREE.Vector3,
    colorHex: number,
    flankSign: 1 | -1 = 1,
  ) {
    if (!this.vfx.spawnMotionSmear) return;
    const fwd = contactPoint.clone().sub(attackerPos).setY(0);
    if (fwd.lengthSq() > 1e-4) fwd.normalize();
    else fwd.set(1, 0, 0);
    const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
    if (kind === "body_slam") {
      this.vfx.spawnMotionSmear(
        contactPoint.clone().add(new THREE.Vector3(0, 1.35, 0)),
        contactPoint.clone().add(new THREE.Vector3(0, -0.08, 0)),
        colorHex,
        0.34,
      );
    } else if (kind === "uppercut") {
      this.vfx.spawnMotionSmear(
        contactPoint.clone().add(new THREE.Vector3(0, -0.28, 0)),
        contactPoint.clone().add(new THREE.Vector3(0, 1.05, 0)),
        colorHex,
        0.28,
      );
    } else if (kind === "horn_ram") {
      this.vfx.spawnMotionSmear(
        contactPoint.clone().addScaledVector(fwd, -0.85).add(new THREE.Vector3(0, -0.1, 0)),
        contactPoint.clone().addScaledVector(fwd, 0.35).add(new THREE.Vector3(0, 0.55, 0)),
        colorHex,
        0.3,
      );
    } else if (kind === "tail_whip") {
      this.vfx.spawnMotionSmear(
        contactPoint.clone().addScaledVector(right, -flankSign * 0.72),
        contactPoint.clone().addScaledVector(right, flankSign * 0.78),
        colorHex,
        0.24,
      );
    } else if (kind === "quick_dash") {
      this.vfx.spawnMotionSmear(
        contactPoint.clone().addScaledVector(fwd, -0.95),
        contactPoint.clone().addScaledVector(fwd, 0.85),
        colorHex,
        0.22,
      );
    } else if (kind === "pounce") {
      this.vfx.spawnMotionSmear(
        contactPoint.clone().addScaledVector(fwd, -0.75).add(new THREE.Vector3(0, 0.78, 0)),
        contactPoint.clone().add(new THREE.Vector3(0, -0.04, 0)),
        colorHex,
        0.26,
      );
    }
  }

  // Keep existing UI delays, but never let a wall timer outrun slowed combat.
  private afterImpact(recovery: StrikeRecovery | undefined, delay: number, next: () => void) {
    const ready = () => {
      // Finish the current actor update before changing modes or replacing a rig.
      if (recovery) recovery.afterReturn(() => queueMicrotask(next));
      else next();
    };
    if (delay) window.setTimeout(ready, delay);
    else ready();
  }

  private launchOverworldAmbush(target: WildInstance) {
    if (
      this.mode !== "explore" ||
      !this.state ||
      !target.active ||
      this.ambushTarget ||
      this.sneakBusy ||
      this.isAwaitingFirstHuntTutorial() ||
      this.firstHuntTutorial?.stage === "ares_approaching" ||
      (this.firstHuntTutorial?.stage === "lead_out" &&
        target.spec.id !== this.firstHuntTutorial.targetWildId)
    ) {
      return;
    }
    const party = getPartyMonsters(this.state);
    const lead = party.find((m) => m.hp > 0) ?? party[0];
    if (!lead) return;
    if (lead.hp <= 0) {
      void this.healAtCampfire();
      return;
    }

    this.sound.unlock();
    this.ambushTarget = target;
    this.ambushLockTimer = 1.6;
    this.sneakAiming = false;
    this.vfx.hideAimArc();
    this.ui.setAimIndicator(false);

    const leadMoves = getActiveMonsterMoves(lead);
    const move =
      leadMoves.find((m) => m.power > 0 && m.element !== "normal") ??
      leadMoves.find((m) => m.power > 0) ??
      leadMoves[0];
    const choreo = resolveMoveChoreography(move);
    const rangedPal = rangedPaletteOverride(move, choreo.palette);
    this.ambushMeleeActive = choreo.mode === "melee" && Boolean(choreo.meleeKind);
    const ambushMeleeKind = choreo.mode === "melee" ? choreo.meleeKind : undefined;
    const ambushFlankSign =
      ambushMeleeKind === "quick_dash" || ambushMeleeKind === "tail_whip"
        ? this.computeCameraNearFlankSign(this.partnerPos, target.pos)
        : undefined;
    const tackle = this.partner && ambushMeleeKind === "tackle"
      ? this.prepareTackle(this.partnerPos, target.pos, target.actor) : undefined;
    const bodySlam = this.partner && ambushMeleeKind === "body_slam"
      ? this.prepareBodySlam(this.partnerPos, target.pos, target.actor) : undefined;
    const hornRam = this.partner && ambushMeleeKind === "horn_ram"
      ? this.prepareHornRam(this.partnerPos, target.pos, target.actor) : undefined;
    const closeStrike = this.partner ? closeStrikeFor(ambushMeleeKind, ambushFlankSign) : undefined;
    const rangedStrike =
      !ambushMeleeKind &&
      this.partner &&
      isRangedSpellKind(move.vfx) &&
      (move.category ?? "damage") === "damage" &&
      move.power > 0
        ? createRangedStrike(move.vfx)
        : undefined;
    const recovery = tackle ?? bodySlam ?? hornRam ?? closeStrike ?? rangedStrike;
    this.ambushRecovery = recovery;
    const wildStats = monsterStatsForLevel(target.spec.speciesId, target.spec.level, {
      isWild: true,
    });
    // Detect natural back/flank surprise strike (no extra crouch button needed!):
    // if the wildling is facing away from the player when struck, award a bonus SURPRISE! chip.
    const wildFwdX = Math.sin(target.yaw);
    const wildFwdZ = Math.cos(target.yaw);
    const toPlayerX = this.tamerPos.x - target.pos.x;
    const toPlayerZ = this.tamerPos.z - target.pos.z;
    const toPlayerLen = Math.hypot(toPlayerX, toPlayerZ) || 1;
    const facingDot = (wildFwdX * toPlayerX + wildFwdZ * toPlayerZ) / toPlayerLen;
    const isSurprise = target.aggroState !== "chasing" && facingDot < 0.15;
    const isTutorialTarget = Boolean(
      this.firstHuntTutorial && target.spec.id === this.firstHuntTutorial.targetWildId,
    );

    const calc = calculateMoveDamage({
      attackerSpeciesId: lead.speciesId,
      attackerLevel: lead.level,
      defenderSpeciesId: target.spec.speciesId,
      defenderLevel: target.spec.level,
      move,
      streak: 0,
      defenderIsWild: true,
    });
    // Light opening poke (~18% HP) so math problems carry the battle, with a ~28% SURPRISE! bonus from behind
    const ratio = isTutorialTarget ? 0.36 : isSurprise ? 0.28 : 0.18;
    const maxCap = Math.max(4, Math.round(wildStats.maxHp * (isTutorialTarget ? 0.42 : isSurprise ? 0.3 : 0.22)));
    const scaled = Math.round(wildStats.maxHp * ratio);
    const ambushDamage = Math.min(maxCap, Math.max(3, Math.min(scaled, Math.round(calc.damage * (isSurprise ? 0.85 : 0.65)) + 3)));

    // Aim partner toward the wild creature, and turn the Tamer toward the target when attacking from rest or during the first-hunt tutorial!
    this.dialogueLookTarget = null;
    this.partnerYaw = Math.atan2(
      target.pos.x - this.partnerPos.x,
      target.pos.z - this.partnerPos.z,
    );
    if (this.partner) {
      this.partner.anchor.rotation.y = this.partnerYaw;
    }
    if (isTutorialTarget || this.lastActualSpeed < 0.8) {
      this.tamerYaw = Math.atan2(
        target.pos.x - this.tamerPos.x,
        target.pos.z - this.tamerPos.z,
      );
      if (this.tamer) {
        this.tamer.anchor.rotation.y = this.tamerYaw;
        this.tamer.playAction("cheer", { dur: 0.42 });
      }
    }

    const applyAmbushHit = () => {
      if (this.mode !== "explore" || !target.active) {
        this.ambushTarget = null;
        return;
      }
      if (rangedStrike) {
        this.sound.playRangedCue(rangedStrike.kind, "impact", {
          heavy: isSurprise,
          effectiveness: calc.effectiveness,
          isCrit: isSurprise,
        });
      } else {
        this.sound.playSpellImpact(move.vfx, {
          heavy: isSurprise,
          effectiveness: calc.effectiveness,
          isCrit: isSurprise,
          meleeKind: ambushMeleeKind,
        });
      }
      target.actor.playAction("hit", {
        closeStrike,
        tackle,
        bodySlam,
        hornRam,
        rangedStrike,
        heavy: isSurprise,
        hitStyle: choreo.hitStyleOverride ?? hitStyleForVfx(move.vfx),
        flashHex: isSurprise ? 0xffe066 : choreo.palette.core,
      });
      const impulseDir = target.pos.clone().sub(this.partnerPos);
      impulseDir.y = 0;
      if (impulseDir.lengthSq() > 0.001) impulseDir.normalize();
      else impulseDir.set(1, 0, 0);

      this.hitstopTimer = isSurprise ? 0.095 : 0.068;
      this.battleFovOffset = isSurprise ? -4.8 : -3.4;
      this.camKickVel.set(impulseDir.x * 4.5, -1.2, impulseDir.z * 4.5);
      this.shakeTimer = isSurprise ? 0.16 : 0.12;
      this.shakeMag = Math.max(this.shakeMag, isSurprise ? 0.16 : 0.11);
      this.exposureBoost = isSurprise ? 0.18 : 0.12;
      this.impactPulse = isSurprise ? 0.72 : 0.45;
      this.impactTintHex = isSurprise ? 0xffe066 : choreo.palette.primary;
      if (!recovery) this.vfx.spawnDustPuff(target.pos);
      this.world.triggerGrassBlast(target.pos, isSurprise ? 1.65 : 1.25, {
        radius: isSurprise ? 4.8 : 3.8,
      });

      const popupAnchor = target.actor.getWorldCenter().add(new THREE.Vector3(0, 0.72, 0));
      const screen = this.projectWorldToScreen(popupAnchor);
      this.ui.spawnDamagePopup({
        x: screen.x,
        y: screen.y,
        damage: ambushDamage,
        heavy: isSurprise,
        isCrit: isSurprise,
        effectiveness: calc.effectiveness,
        customTag: isSurprise ? "SURPRISE!" : "STRIKE!",
      });

      this.afterImpact(recovery, 380, () => {
        if (this.ambushTarget !== target) return;
        this.ambushRecovery = undefined;
        this.ambushTarget = null;
        if (this.mode === "explore" && target.active) {
          this.startBattle(target, {
            ambushDamage,
            ambushMoveName: move.name,
            attackerName: monsterDisplayName(lead),
            isSurprise,
          });
        }
      });
    };

    const fireSpell = () => {
      if (this.mode !== "explore" || !target.active) {
        this.ambushTarget = null;
        return;
      }
      const from = this.partner
        ? this.partner.getCastOrigin()
        : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0));
      const to = target.actor.getWorldCenter();
      this.vfx.spawnMoveVfx(move.vfx, from, to, applyAmbushHit, rangedPal);
    };

    if (!rangedStrike) {
      this.sound.playSpellCharge(move.vfx, ambushMeleeKind);
    }
    if (this.partner && ambushMeleeKind) {
      const meleeKind = ambushMeleeKind;
      const flankSign = ambushFlankSign;
      const trailColor =
        meleeKind === "quick_dash" && move.element === "normal"
          ? 0x7ef2ff
          : choreo.palette.primary;
      const lastStepPos = this.partnerPos.clone();
      const ambushHome = this.partnerPos.clone();
      const ambushDest = target.pos.clone();
      this.partner.playMeleeStrike({
        closeStrike,
        tackle,
        bodySlam,
        hornRam,
        homePos: this.partnerPos,
        targetPos: target.pos,
        kind: meleeKind,
        targetRadius: target.actor.contactRadius,
        flankSign,
        onFoley: (phase, intensity) => {
          this.sound.playMeleeCue(meleeKind, phase, { intensity });
        },
        onMotionBlur: (strength, dirX, dirY, radial) => {
          this.applyStrikeMotionBlur(ambushHome, ambushDest, strength, dirX, dirY, radial);
        },
        onStep: (pos, intensity, stepKind) => {
          const moveDir = pos.clone().sub(lastStepPos);
          const moved = moveDir.lengthSq() > 0.0004;
          this.vfx.spawnStepDust(pos, moved ? moveDir : undefined, intensity, stepKind);
          if (
            (meleeKind === "quick_dash" && moveDir.lengthSq() > 0.09) ||
            ((meleeKind === "pounce" || meleeKind === "horn_ram" || meleeKind === "tail_whip") &&
              stepKind === "stride" &&
              moveDir.lengthSq() > 0.25)
          ) {
            this.vfx.spawnDashTrail(lastStepPos, pos, trailColor);
          }
          const stepDistSq = moveDir.lengthSq();
          if (
            (meleeKind === "quick_dash" ||
              meleeKind === "horn_ram" ||
              meleeKind === "tail_whip") &&
            stepKind !== "skid" &&
            stepDistSq > 0.16 &&
            stepDistSq <= 0.9025
          ) {
            const liftVec = new THREE.Vector3(0, 0.42, 0);
            this.vfx.spawnMotionSmear?.(
              lastStepPos.clone().add(liftVec),
              pos.clone().add(liftVec),
              trailColor,
              meleeKind === "horn_ram" ? 0.28 : 0.2,
            );
          }
          lastStepPos.copy(pos);
        },
        onSubHit: (beat) => {
          if (this.mode !== "explore" || !target.active) return;
          const defCenter = target.actor.getWorldCenter();
          const attackerPos = this.partner ? this.partner.anchor.position : this.partnerPos;
          this.vfx.spawnMeleeImpact(meleeKind, defCenter, attackerPos, {
            beat,
            flankSign,
            palette: choreo.palette,
          });
          this.sound.playMeleeCue(meleeKind, "subhit", { beat });
          const isPeck = meleeKind === "peck";
          target.actor.playAction("hit", {
            heavy: false,
            closeStrike,
            dur: isPeck ? 0.26 : 0.34,
            hitStyle: "snap",
            flashHex: choreo.palette.core,
          });
          this.hitstopTimer = Math.max(this.hitstopTimer, isPeck ? 0.018 : 0.022);
          this.shakeTimer = Math.max(this.shakeTimer, isPeck ? 0.05 : 0.06);
          this.shakeMag = Math.max(this.shakeMag, isPeck ? 0.055 : 0.07);
        },
        onImpact: () => {
          if (this.mode !== "explore" || !target.active) {
            this.ambushTarget = null;
            return;
          }
          const attackerPos = this.partner ? this.partner.anchor.position : this.partnerPos;
          const defCenter = target.actor.getWorldCenter();
          const atkCenter = this.partner
            ? this.partner.getWorldCenter()
            : this.partnerPos.clone().add(new THREE.Vector3(0, 0.85, 0));
          const contactPoint = this.computeMeleeContactPoint(meleeKind, defCenter, atkCenter);
          this.spawnMeleeImpactSmear(meleeKind, contactPoint, attackerPos, trailColor, flankSign ?? 1);
          this.vfx.spawnMeleeImpact(meleeKind, contactPoint, attackerPos, {
            beat: meleeKind === "peck" ? 3 : meleeKind === "scratch" ? 2 : undefined,
            flankSign,
            palette: choreo.palette,
          });
          applyAmbushHit();
        },
        onComplete: () => {
          this.ambushMeleeActive = false;
          if (this.ambushTarget !== target) this.ambushRecovery = undefined;
          if (!recovery) this.vfx.spawnStepDust(this.partnerPos, undefined, 0.65, "skid");
        },
      });
    } else if (this.partner) {
      const ambushHome = this.partnerPos.clone();
      const ambushDest = target.pos.clone();
      this.vfx.spawnChargeAura(
        move.vfx,
        this.partner.anchor.position,
        target.actor.getWorldCenter(),
        rangedPal,
      );
      this.partner.playAction("cast", {
        rangedStrike,
        castStyle: castStyleForVfx(move.vfx),
        dur: 0.76,
        triggerAt: 0.28,
        onRangedFoley: rangedStrike
          ? (phase, beat, intensity) => {
              if (phase === "impact") return;
              this.sound.playRangedCue(rangedStrike.kind, phase, {
                beat,
                intensity,
                heavy: isSurprise,
                effectiveness: calc.effectiveness,
                isCrit: isSurprise,
              });
            }
          : undefined,
        onRangedStep: rangedStrike
          ? (stepTarget, intensity, stepKind) => {
              const pos = stepTarget === "caster" ? ambushHome : ambushDest;
              const dir =
                stepTarget === "caster"
                  ? ambushDest.clone().sub(ambushHome)
                  : ambushHome.clone().sub(ambushDest);
              this.vfx.spawnStepDust(pos, dir, intensity, stepKind);
            }
          : undefined,
        onRangedSubBeat: rangedStrike
          ? (beatIndex) => {
              if (this.mode !== "explore" || !target.active) return;
              target.actor.playAction("hit", {
                rangedStrike,
                heavy: false,
                hitStyle: choreo.hitStyleOverride ?? hitStyleForVfx(move.vfx),
                flashHex: choreo.palette.core,
              });
              this.shakeTimer = Math.max(this.shakeTimer, 0.05);
              this.shakeMag = Math.max(this.shakeMag, 0.055 + beatIndex * 0.015);
            }
          : undefined,
        onMotionBlur: rangedStrike
          ? (strength, dirX, dirY, radial) => {
              this.applyStrikeMotionBlur(ambushHome, ambushDest, strength, dirX, dirY, radial);
            }
          : undefined,
        onTrigger: fireSpell,
      });
    } else {
      fireSpell();
    }
  }

  private startBattle(
    wild: WildInstance,
    ambush?: {
      ambushDamage: number;
      ambushMoveName: string;
      attackerName: string;
      isSurprise?: boolean;
    },
    trainer?: TrainerBattleContext,
    territorialCharge = false,
  ) {
    if (!this.state || !wild.active) return;
    const party = getPartyMonsters(this.state);
    const activeLead = party.find((m) => m.hp > 0) ?? party[0];
    if (!activeLead) return;

    // Ensure partner is healthy if somehow all fainted
    if (activeLead.hp <= 0) {
      void this.healAtCampfire();
      return;
    }
    this.ambushMeleeActive = false;
    this.ambushRecovery?.cancel();
    this.ambushRecovery = undefined;
    this.ui.setWorldAlertBubble(null);
    for (const w of this.wilds) {
      w.aggroState = "idle";
      w.aggroTimer = 0;
    }

    this.flushPosition();
    this.mode = "battle";
    this.syncStudioBounceLight();
    this.ambushTarget = null;
    this.tamerVel.set(0, 0, 0);
    this.tamerJumpY = 0;
    this.tamerJumpVel = 0;
    this.tamerAirborne = false;
    this.lastActualSpeed = 0;
    this.prevTamerSpeed = 0;
    this.sound.unlock();
    this.victoryMusic = false;
    this.sound.setBattleDuck(true);
    this.sound.setMusicZone("battle");
    this.syncReverbZone();
    this.sound.playBattleStart();
    this.sneakAiming = false;
    this.vfx.hideAimArc();
    this.ui.setAimIndicator(false);

    // Hide other wild creatures & non-participating NPCs during battle so framing stays super clean
    for (const w of this.wilds) {
      w.actor.anchor.visible = w === wild;
      w.actor.setHighlight(false);
    }
    for (const n of this.npcs) {
      const keepAresForTutorial = Boolean(
        this.firstHuntTutorial && !trainer && n === this.firstHuntTutorial.aresNpc,
      );
      n.actor.anchor.visible = trainer ? n === trainer.npc : keepAresForTutorial;
    }
    for (const p of this.pastureActors) {
      p.actor.anchor.visible = false;
    }

    const dx = wild.pos.x - this.tamerPos.x;
    const dz = wild.pos.z - this.tamerPos.z;
    const axisYaw = Math.atan2(dx, dz);
    const center = this.tamerPos.clone().lerp(wild.pos, 0.5);
    center.y = terrainHeight(center.x, center.z);

    const savedTamerPos = this.tamerPos.clone();
    const savedPartnerPos = this.partnerPos.clone();

    // Position partner and wild monster in a crisp dramatic triangle right in the meadow grass!
    // Partner & wild face off at ±1.95m; Tamer stands dynamically behind-and-beside Partner (~1.55m offset).
    const fwdX = Math.sin(axisYaw);
    const fwdZ = Math.cos(axisYaw);

    this.partnerPos.set(center.x - fwdX * 1.95, 0, center.z - fwdZ * 1.95);
    this.resolveActorMultiPass(this.partnerPos, 0.5, 2);

    wild.pos.set(center.x + fwdX * 1.95, 0, center.z + fwdZ * 1.95);
    this.resolveActorMultiPass(wild.pos, 0.5, 2);

    // Recenter on the exact resolved midpoint and face combatants cleanly toward each other
    center.copy(this.partnerPos).lerp(wild.pos, 0.5);
    center.y = terrainHeight(center.x, center.z);
    const resolvedAxisYaw = Math.atan2(
      wild.pos.x - this.partnerPos.x,
      wild.pos.z - this.partnerPos.z,
    );
    const rFwdX = Math.sin(resolvedAxisYaw);
    const rFwdZ = Math.cos(resolvedAxisYaw);
    const rRightX = Math.cos(resolvedAxisYaw);
    const rRightZ = -Math.sin(resolvedAxisYaw);

    this.partnerYaw = resolvedAxisYaw;
    this.applyBattleStance(this.partner, this.partnerPos, this.partnerYaw);

    wild.yaw = resolvedAxisYaw + Math.PI;
    this.applyBattleStance(wild.actor, wild.pos, wild.yaw);

    // Place the Trainer heroically ~1.7m behind their Wildling so they never clip!
    if (trainer) {
      const tx = wild.pos.x + rFwdX * 1.75 + rRightX * 0.45;
      const tz = wild.pos.z + rFwdZ * 1.75 + rRightZ * 0.45;
      trainer.npc.actor.anchor.position.set(tx, terrainHeight(tx, tz), tz);
      trainer.npc.actor.setFacing(resolvedAxisYaw + Math.PI);
    }

    // Heroic 3/4 framing: slightly zoomed-out panoramic side angle picking whichever side (left or right)
    // is closest to the player's current camera yaw, then smoothly panning over instead of hard-cutting!
    // Save the pre-battle explore camera so we can smoothly pan back to it when the battle ends.
    this.savedExploreCam = this.exploreCamTransition
      ? {
          yaw: this.exploreCamTransition.targetYaw,
          pitch: this.exploreCamTransition.targetPitch,
          dist: this.exploreCamTransition.targetDist,
        }
      : {
          yaw: this.camYaw,
          pitch: this.camPitch,
          dist: this.camDist,
        };
    this.exploreCamTransition = null;
    const prevCamYaw = this.camYaw;
    const baseCamDist = 9.0;
    const baseCamPitch = 0.22;
    const candidateYaws = [
      resolvedAxisYaw - Math.PI * 0.60,
      resolvedAxisYaw + Math.PI * 0.60,
      resolvedAxisYaw - Math.PI * 0.52,
      resolvedAxisYaw + Math.PI * 0.52,
      resolvedAxisYaw - Math.PI * 0.68,
      resolvedAxisYaw + Math.PI * 0.68,
      resolvedAxisYaw - Math.PI * 0.44,
      resolvedAxisYaw + Math.PI * 0.44,
      resolvedAxisYaw - Math.PI * 0.76,
      resolvedAxisYaw + Math.PI * 0.76,
      resolvedAxisYaw - Math.PI * 0.36,
      resolvedAxisYaw + Math.PI * 0.36,
    ];
    const framingVariants = [
      { dist: baseCamDist, pitch: baseCamPitch, bias: 0.0 },
      { dist: 9.6, pitch: 0.25, bias: 0.22 },
    ];

    const worldColliders = this.world.getColliders();
    interface ScreenPropVolume {
      pos: THREE.Vector3;
      r: number;
      weight: number;
      hideable?: boolean;
    }
    const sceneProps: ScreenPropVolume[] = [];
    const addPropIfNear = (
      x: number,
      y: number,
      z: number,
      r: number,
      weight: number,
      hideable = false,
    ) => {
      if (Math.hypot(x - center.x, z - center.z) <= 22) {
        sceneProps.push({ pos: new THREE.Vector3(x, y, z), r, weight, hideable });
      }
    };
    for (const ch of this.world.chests) {
      const cy = terrainHeight(ch.x, ch.z);
      addPropIfNear(ch.x, cy + 0.52, ch.z, 0.88, 3.8, true);
    }
    for (const camp of this.world.campfires) {
      addPropIfNear(
        camp.x,
        terrainHeight(camp.x, camp.z) + 0.68,
        camp.z,
        1.35,
        3.0,
      );
    }
    addPropIfNear(
      this.world.shrinePos.x,
      terrainHeight(this.world.shrinePos.x, this.world.shrinePos.z) + 1.35,
      this.world.shrinePos.z,
      1.75,
      2.6,
    );
    for (const c of worldColliders) {
      const cy = terrainHeight(c.x, c.z);
      const baseR = Math.max(0.68, c.r * 1.12);
      addPropIfNear(c.x, cy + Math.max(0.85, c.r * 1.3), c.z, baseR, 1.8);
      // Tall props (trees, lanterns, crystals) also project an upper crown/canopy disc
      if (c.r >= 0.45) {
        addPropIfNear(c.x, cy + 2.35, c.z, baseR * 1.25, 1.35);
      }
    }

    const testCam = new THREE.PerspectiveCamera(46, this.camera.aspect || 16 / 9, 0.15, 180);
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(testCam.fov * 0.5));
    const lookPt = new THREE.Vector3(center.x, center.y + 0.86, center.z);
    const projTmp = new THREE.Vector3();
    const camFwdTmp = new THREE.Vector3();
    const toPtTmp = new THREE.Vector3();
    const candTamerPos = new THREE.Vector3();

    interface ProjectedDisc {
      x: number;
      y: number;
      rx: number;
      ry: number;
      depth: number;
      inFront: boolean;
    }

    const projectDisc = (worldCenter: THREE.Vector3, worldRadius: number): ProjectedDisc => {
      toPtTmp.subVectors(worldCenter, testCam.position);
      const depth = toPtTmp.dot(camFwdTmp);
      if (depth <= 0.25) {
        return { x: 0, y: 0, rx: 0, ry: 0, depth, inFront: false };
      }
      projTmp.copy(worldCenter).project(testCam);
      const ry = worldRadius / (depth * tanHalfFov);
      const rx = ry / Math.max(0.5, testCam.aspect);
      return { x: projTmp.x, y: projTmp.y, rx, ry, depth, inFront: true };
    };

    // Normalized elliptical screen-space overlap (0 = no overlap, >0 = deeper silhouette collision)
    const ndcOverlap = (a: ProjectedDisc, b: ProjectedDisc, margin = 0.045): number => {
      if (!a.inFront || !b.inFront) return 0;
      const sumX = a.rx + b.rx + margin;
      const sumY = a.ry + b.ry + margin;
      const nx = (a.x - b.x) / Math.max(0.01, sumX);
      const ny = (a.y - b.y) / Math.max(0.01, sumY);
      const dist = Math.hypot(nx, ny);
      return dist < 1.0 ? 1.0 - dist : 0;
    };

    const pH = this.partner?.targetHeight ?? 1.4;
    const wH = wild.actor.targetHeight ?? 1.4;
    const tH = this.tamer?.targetHeight ?? 1.68;

    const partnerBodyCenter = new THREE.Vector3(
      this.partnerPos.x,
      this.partnerPos.y + pH * 0.48,
      this.partnerPos.z,
    );
    const partnerHeadCenter = new THREE.Vector3(
      this.partnerPos.x,
      this.partnerPos.y + pH * 0.84,
      this.partnerPos.z,
    );
    const wildBodyCenter = new THREE.Vector3(wild.pos.x, wild.pos.y + wH * 0.48, wild.pos.z);
    const wildHeadCenter = new THREE.Vector3(wild.pos.x, wild.pos.y + wH * 0.84, wild.pos.z);

    const prevSideSign =
      Math.sin(prevCamYaw) * rRightX + Math.cos(prevCamYaw) * rRightZ >= 0 ? 1 : -1;
    interface BattleCamChoice {
      yaw: number;
      dist: number;
      pitch: number;
      tamerPos: THREE.Vector3;
      score: number;
      hardBlock: number;
    }
    let bestSameSide: BattleCamChoice | null = null;
    let bestOppSide: BattleCamChoice | null = null;

    for (const variant of framingVariants) {
      const horiz = variant.dist * Math.cos(variant.pitch);
      for (const cy of candidateYaws) {
        const camX = center.x + Math.sin(cy) * horiz;
        const camZ = center.z + Math.cos(cy) * horiz;
        const camY = Math.max(
          terrainHeight(camX, camZ) + 0.62,
          lookPt.y + Math.sin(variant.pitch) * variant.dist,
        );

        testCam.position.set(camX, camY, camZ);
        testCam.lookAt(lookPt);
        testCam.updateMatrixWorld(true);
        camFwdTmp.subVectors(lookPt, testCam.position).normalize();

        let penalty = variant.bias;
        let hardBlock = 0;

        const pBody = projectDisc(partnerBodyCenter, pH * 0.42);
        const pHead = projectDisc(partnerHeadCenter, pH * 0.30);
        const wBody = projectDisc(wildBodyCenter, wH * 0.42);
        const wHead = projectDisc(wildHeadCenter, wH * 0.30);

        // Compute heroic Tamer placement 1.65m outward/behind Partner on the far flank away from camera
        const camOnRight = Math.sin(cy) * rRightX + Math.cos(cy) * rRightZ >= 0;
        const tamerFlankSign = camOnRight ? -1 : 1;
        candTamerPos.set(
          this.partnerPos.x - rFwdX * 1.3 + rRightX * (1.65 * tamerFlankSign),
          0,
          this.partnerPos.z - rFwdZ * 1.3 + rRightZ * (1.65 * tamerFlankSign),
        );
        this.resolveActorMultiPass(candTamerPos, 0.5, 2, -rFwdX, -rFwdZ);
        candTamerPos.y = terrainHeight(candTamerPos.x, candTamerPos.z);

        const tBody = projectDisc(
          new THREE.Vector3(candTamerPos.x, candTamerPos.y + tH * 0.48, candTamerPos.z),
          tH * 0.34,
        );
        const tHead = projectDisc(
          new THREE.Vector3(candTamerPos.x, candTamerPos.y + tH * 0.84, candTamerPos.z),
          tH * 0.24,
        );

        // 1. Score EVERY nearby prop in true projected NDC against Partner & Wild body AND head silhouettes!
        const targets: Array<{ disc: ProjectedDisc; headBonus: number }> = [
          { disc: pBody, headBonus: 1.0 },
          { disc: pHead, headBonus: 2.4 },
          { disc: wBody, headBonus: 1.0 },
          { disc: wHead, headBonus: 2.4 },
        ];
        for (const prop of sceneProps) {
          if (testCam.position.distanceTo(prop.pos) < prop.r + 0.85) {
            if (prop.hideable) {
              penalty += 4.0;
            } else {
              const p = 60.0 * prop.weight;
              penalty += p;
              hardBlock += p;
            }
          }
          const pDisc = projectDisc(prop.pos, prop.r);
          if (!pDisc.inFront || Math.abs(pDisc.x) > 1.38 || Math.abs(pDisc.y) > 1.32) continue;
          // Foreground lens-intrusion guard: keep unhideable props (campfire/rocks/trees) from photo-bombing viewport!
          const combatMinDepth = Math.min(pBody.depth, wBody.depth);
          const combatMaxDepth = Math.max(pBody.depth, wBody.depth);
          if (
            pDisc.depth < combatMinDepth + 0.45 &&
            Math.abs(pDisc.x) < 1.32 &&
            Math.abs(pDisc.y) < 1.25
          ) {
            const proximity = THREE.MathUtils.clamp(
              (combatMinDepth + 0.45 - pDisc.depth) / Math.max(1.0, combatMinDepth),
              0.35,
              1.0,
            );
            if (prop.hideable) {
              // Foreground chests are automatically hidden by setBattlePropVisibility()
              penalty += 3.5 * proximity;
            } else {
              const fgPen = (45.0 + pDisc.rx * 36.0) * prop.weight * proximity;
              penalty += fgPen;
              // Only count as a hard camera block if it's genuinely inside the central frame
              if (Math.abs(pDisc.x) < 0.78 && Math.abs(pDisc.y) < 0.88) {
                hardBlock += fgPen * 0.6;
              }
            }
          }
          // Clean battle visual corridor: light secondary penalty for props (e.g. chests) sitting right
          // in the center-midground corridor between Partner and Wild when an unobstructed angle exists
          if (
            Math.abs(pDisc.x) < 0.30 &&
            Math.abs(pDisc.y) < 0.58 &&
            pDisc.depth >= combatMinDepth + 0.45 &&
            pDisc.depth < combatMaxDepth + 5.0
          ) {
            const centerAlign = 1.0 - Math.abs(pDisc.x) / 0.30;
            const depthCloseness = THREE.MathUtils.clamp(
              1.0 - Math.max(0, pDisc.depth - combatMinDepth) / Math.max(1.0, combatMaxDepth - combatMinDepth + 5.0),
              0.25,
              1.0,
            );
            penalty += prop.weight * (0.85 + 1.35 * centerAlign) * depthCloseness;
          }
          for (const tgt of targets) {
            const ov = ndcOverlap(pDisc, tgt.disc, tgt.headBonus > 1.5 ? 0.065 : 0.04);
            if (ov <= 0) continue;
            if (pDisc.depth < tgt.disc.depth + 0.35) {
              // Prop sits BETWEEN camera and combatant (blocking view!)
              if (!prop.hideable) {
                const blk = ov * prop.weight * tgt.headBonus * 14.0;
                penalty += blk;
                hardBlock += blk;
              }
            } else if (pDisc.depth < tgt.disc.depth + 14.0) {
              // Prop sits BEHIND combatant in screen space (silhouette clutter / chest behind head!)
              const closeness = THREE.MathUtils.clamp(
                1.0 - (pDisc.depth - tgt.disc.depth) / 14.0,
                0.22,
                1.0,
              );
              penalty += ov * prop.weight * tgt.headBonus * 6.2 * closeness;
            }
          }
        }

        // 2. Penalize Tamer overlapping Partner's or Wild's face/body in screen space
        for (const tDisc of [tBody, tHead]) {
          penalty += ndcOverlap(tDisc, pHead, 0.05) * 9.5;
          penalty += ndcOverlap(tDisc, pBody, 0.03) * 5.2;
          penalty += ndcOverlap(tDisc, wHead, 0.05) * 9.5;
          penalty += ndcOverlap(tDisc, wBody, 0.03) * 5.2;
        }
        // Keep Tamer framed cleanly inside viewport when possible
        if (!tBody.inFront || Math.abs(tBody.x) > 0.94) {
          penalty += 1.4;
        }

        // 3. Ensure Partner and Wild have crisp horizontal separation & stay comfortably inside frame (including tails/ears)
        penalty += ndcOverlap(pBody, wBody, 0.06) * 8.0;
        if (Math.abs(pBody.x) > 0.72) penalty += (Math.abs(pBody.x) - 0.72) * 8.0;
        if (Math.abs(wBody.x) > 0.72) penalty += (Math.abs(wBody.x) - 0.72) * 8.0;

        // 4. Keep camera out of deep pond water
        const wc = this.getWaterCenter();
        const pondNorm = Math.hypot(
          (camX - wc.x) / (wc.rx * 0.95),
          (camZ - wc.z) / (wc.rz * 0.95),
        );
        if (pondNorm < 1.0) penalty += (1.0 - pondNorm) * 4.5;

        // 5. Prefer angles closer to the player's current camera angle on the chosen side
        const angDelta = Math.abs(
          Math.atan2(Math.sin(cy - prevCamYaw), Math.cos(cy - prevCamYaw)),
        );
        penalty += angDelta * 5.5;

        const candSideSign = camOnRight ? 1 : -1;
        if (candSideSign === prevSideSign) {
          if (!bestSameSide || penalty < bestSameSide.score) {
            bestSameSide = {
              yaw: cy,
              dist: variant.dist,
              pitch: variant.pitch,
              tamerPos: candTamerPos.clone(),
              score: penalty,
              hardBlock,
            };
          }
        } else {
          if (!bestOppSide || penalty < bestOppSide.score) {
            bestOppSide = {
              yaw: cy,
              dist: variant.dist,
              pitch: variant.pitch,
              tamerPos: candTamerPos.clone(),
              score: penalty,
              hardBlock,
            };
          }
        }
      }
    }

    // Always stay on whichever side (left or right) is closer to the player's current camera angle,
    // only flipping across if the closer side is genuinely hard-blocked by an unhideable obstacle!
    let chosen = bestSameSide ?? bestOppSide;
    if (
      bestSameSide &&
      bestOppSide &&
      bestSameSide.hardBlock > 40 &&
      bestOppSide.hardBlock + 28 < bestSameSide.hardBlock
    ) {
      chosen = bestOppSide;
    }
    const bestCamYaw = chosen?.yaw ?? candidateYaws[0];
    const bestCamDist = chosen?.dist ?? baseCamDist;
    const bestCamPitch = chosen?.pitch ?? baseCamPitch;
    const bestTamerPos = chosen?.tamerPos ?? new THREE.Vector3();

    this.tamerPos.copy(bestTamerPos);
    this.tamerYaw = Math.atan2(
      wild.pos.x - this.tamerPos.x,
      wild.pos.z - this.tamerPos.z,
    );
    this.applyBattleStance(this.tamer, this.tamerPos, this.tamerYaw);

    // Evaluate obstructing props against the destination battle camera without hard-cutting the live camera!
    const destHoriz = bestCamDist * Math.cos(bestCamPitch);
    const destCamX = center.x + Math.sin(bestCamYaw) * destHoriz;
    const destCamZ = center.z + Math.cos(bestCamYaw) * destHoriz;
    const destCamY = Math.max(
      terrainHeight(destCamX, destCamZ) + 0.62,
      lookPt.y + Math.sin(bestCamPitch) * bestCamDist,
    );
    testCam.position.set(destCamX, destCamY, destCamZ);
    testCam.lookAt(lookPt);
    testCam.updateMatrixWorld(true);

    // Smoothly pan/dolly from the current overworld camera into the destination battle angle!
    this.camSnapClear = false;
    this.battleCamTransition = {
      targetYaw: bestCamYaw,
      targetPitch: bestCamPitch,
      targetDist: bestCamDist,
      elapsed: 0,
    };

    // Hide any nearby chest/prop sitting strictly between the destination battle camera and combat plane
    const finalCamFwd = camFwdTmp.subVectors(lookPt, testCam.position).normalize();
    const finalPartnerDepth = toPtTmp.subVectors(partnerBodyCenter, testCam.position).dot(finalCamFwd);
    const finalWildDepth = projTmp.subVectors(wildBodyCenter, testCam.position).dot(finalCamFwd);
    const finalCombatMinDepth = Math.min(finalPartnerDepth, finalWildDepth);
    const obstructingMap = new Map<string, { x: number; z: number; r: number }>();
    for (const prop of sceneProps) {
      const depth = toPtTmp.subVectors(prop.pos, testCam.position).dot(finalCamFwd);
      if (depth >= finalCombatMinDepth + 0.35) continue;
      const closeToLens =
        depth > -0.45 && testCam.position.distanceTo(prop.pos) < prop.r + 0.85;
      let blocksViewport = closeToLens;
      if (!blocksViewport && depth > 0.05) {
        projTmp.copy(prop.pos).project(testCam);
        if (Math.abs(projTmp.x) < 1.15 && Math.abs(projTmp.y) < 1.25) {
          blocksViewport = true;
        }
      }
      if (blocksViewport) {
        const key = `${prop.pos.x.toFixed(2)},${prop.pos.z.toFixed(2)}`;
        const prev = obstructingMap.get(key);
        if (!prev || prop.r > prev.r) {
          obstructingMap.set(key, { x: prop.pos.x, z: prop.pos.z, r: prop.r });
        }
      }
    }
    const obstructingProps = Array.from(obstructingMap.values());
    (
      this.world as {
        setBattlePropVisibility?: (hidden: Array<{ x: number; z: number; r: number }>) => void;
      }
    ).setBattlePropVisibility?.(obstructingProps);

    // Scene light count is now strictly constant (zero per-actor PointLights),
    // so VFX shaders compiled in start() stay valid with zero battle-entry recompile stall!
    this.ui.resetBattleHpGhosts();
    this.battleFovOffset = ambush ? -2.2 : 0;
    this.battleDistOffset = 0;
    this.battleCamBiasWeight = 0;
    this.battleCamBiasHold = 0;
    this.exposureBoost = 0;
    this.exposureTarget = this.getBaseExposure();
    const wildStats = monsterStatsForLevel(wild.spec.speciesId, wild.spec.level, {
      isWild: !trainer,
    });
    const startWildHp = ambush
      ? Math.max(1, wildStats.maxHp - ambush.ambushDamage)
      : wildStats.maxHp;
    const trainerLabel = trainer && this.state
      ? resolveTrainerName(trainer.def, this.state.gender)
      : null;
    const isTutorialBattle = Boolean(
      this.firstHuntTutorial && !trainer && wild.spec.id === this.firstHuntTutorial.targetWildId,
    );
    if (isTutorialBattle && this.firstHuntTutorial) {
      this.firstHuntTutorial.stage = "battle_orb";
      this.ui.setExploreTutorialOverlay(null);
    }
    const tutorialLock: "attack_only" | "orb_only" | null = isTutorialBattle
      ? startWildHp < wildStats.maxHp
        ? "orb_only"
        : "attack_only"
      : null;

    this.battle = {
      wild,
      playerMonsterId: activeLead.id,
      wildHp: startWildHp,
      wildMaxHp: wildStats.maxHp,
      streak: 0,
      busy: false,
      statusText: trainerLabel
        ? `${trainerLabel} sent out ${MONSTER_SPECIES[wild.spec.speciesId].name}! Choose your move!`
        : tutorialLock === "orb_only"
          ? `Nice strike! ${MONSTER_SPECIES[wild.spec.speciesId].name} is weakened! Throw your Capture Orb now!`
          : ambush?.isSurprise
            ? `Surprise strike! ${ambush.attackerName} caught ${MONSTER_SPECIES[wild.spec.speciesId].name} off guard for ${ambush.ambushDamage} damage! Your turn!`
            : ambush
              ? `Opening strike! ${ambush.attackerName}'s ${ambush.ambushMoveName} dealt ${ambush.ambushDamage} damage! Your turn!`
              : territorialCharge
                ? `Wild ${MONSTER_SPECIES[wild.spec.speciesId].name} charged straight into battle! Choose your move!`
                : `A wild ${MONSTER_SPECIES[wild.spec.speciesId].name} appeared! Choose your move!`,
      savedTamerPos,
      savedPartnerPos,
      center,
      axisYaw: resolvedAxisYaw,
      playerAtkStage: 0,
      playerDefStage: 0,
      wildAtkStage: 0,
      wildDefStage: 0,
      trainer,
      tutorialLock,
      participants: new Set([activeLead.id]),
      deferredPendingMoves: [],
      deferredEvolutions: [],
    };
    if (ambush) {
      this.ui.pulseBattleCard("wild");
    }

    if (!this.partner || this.partnerSpeciesId !== activeLead.speciesId) {
      void this.ensureLeadPartnerActor(activeLead.id);
    }

    this.syncBattleHudSideAlignment();
    this.renderBattleHud();
  }

  /** Aligns left/right battle HP cards to each Wildling's stationary battle mark (ignoring melee lunges and camera-entry pans) */
  private syncBattleHudSideAlignment() {
    if (!this.battle) return;
    const yaw = this.battleCamTransition
      ? this.battleCamTransition.targetYaw
      : this.camYaw;
    const dx = this.partnerPos.x - this.battle.wild.pos.x;
    const dz = this.partnerPos.z - this.battle.wild.pos.z;
    // Camera screen-right horizontal axis for orbit camera at (+sin(yaw), +cos(yaw)) looking at target
    const screenRight = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    // Deadzone around exact axis cross-over prevents flicker if the player orbits around the battle line
    if (Math.abs(screenRight) > 0.15) {
      this.ui.setBattleHudSwapped(screenRight > 0);
    }
  }

  private getBattlePlayer(): OwnedMonster | null {
    if (!this.state || !this.battle) return null;
    return (
      this.state.monsters.find((m) => m.id === this.battle!.playerMonsterId) ??
      getPartyMonsters(this.state)[0] ??
      null
    );
  }

  private hasCaughtSpecies(speciesId: MonsterSpeciesId) {
    // Discovery records acquired species, including forms since evolved away.
    return this.state?.discoveredSpecies.includes(speciesId) ||
      this.state?.monsters.some((monster) => monster.speciesId === speciesId) || false;
  }

  private renderBattleHud() {
    if (!this.state || !this.battle) return;
    const player = this.getBattlePlayer();
    if (!player) return;
    const isTrainer = Boolean(this.battle.trainer);
    const trainerName = this.battle.trainer
      ? resolveTrainerName(this.battle.trainer.def, this.state.gender)
      : undefined;
    const trainerPortraitId = this.battle.trainer
      ? resolveTrainerPortrait(this.battle.trainer.def, this.state.gender)
      : undefined;
    const wildSpeciesId = this.battle.wild.spec.speciesId;

    const catchOdds = isTrainer
      ? 0
      : calculateCatchChance({
          speciesId: wildSpeciesId,
          hpRatio: this.battle.wildHp / Math.max(1, this.battle.wildMaxHp),
          isSneak: false,
          streak: this.battle.streak,
        });
    const pBadges: string[] = [];
    if (this.battle.playerAtkStage > 0) pBadges.push(`ATK+${this.battle.playerAtkStage}`);
    if (this.battle.playerDefStage > 0) pBadges.push(`DEF+${this.battle.playerDefStage}`);
    if (this.battle.quickGuard) pBadges.push("GUARD");
    if (this.battle.playerStatus === "burn") pBadges.push("BURN");
    if (this.battle.playerStatus === "paralyze") pBadges.push("PARA");
    const wBadges: string[] = [];
    if (this.battle.wildAtkStage > 0) wBadges.push(`ATK+${this.battle.wildAtkStage}`);
    if (this.battle.wildDefStage > 0) wBadges.push(`DEF+${this.battle.wildDefStage}`);
    if (this.battle.wildStatus === "burn") wBadges.push("BURN");
    if (this.battle.wildStatus === "paralyze") wBadges.push("PARA");

    this.ui.renderBattleHud({
      player,
      wildSpeciesId,
      wildCaughtBefore: !isTrainer && this.hasCaughtSpecies(wildSpeciesId),
      wildLevel: this.battle.wild.spec.level,
      wildHp: this.battle.wildHp,
      wildMaxHp: this.battle.wildMaxHp,
      orbs: this.state.orbs,
      tonicStock: tonicCount(this.state),
      streak: this.battle.streak,
      catchPercent: Math.round(catchOdds * 100),
      busy: this.battle.busy,
      party: getPartyMonsters(this.state),
      statusText: this.battle.statusText,
      trainerName,
      trainerPortraitId,
      trainerTeamTotal: this.battle.trainer?.team.length,
      trainerTeamRemaining: this.battle.trainer
        ? this.battle.trainer.team.length - this.battle.trainer.teamIndex
        : undefined,
      canCatch: !isTrainer,
      canRun: !isTrainer && !this.battle.tutorialLock,
      playerStatusBadges: pBadges,
      wildStatusBadges: wBadges,
      tutorialLock: this.battle.tutorialLock ?? null,
    });
  }

  private async showBattleMath(
    battle: BattleState,
    action: { actionLabel: string; onResolve: (res: MathGateResult) => void },
  ) {
    // Back changes the action, not the question or the tries already used.
    const problem = battle.pendingMath?.problem ?? await this.client.nextProblem();
    if (this.battle !== battle) return;
    this.ui.showMathGate({
      actionLabel: action.actionLabel,
      problem,
      progress: battle.pendingMath?.progress,
      streak: battle.streak,
      ...this.mathGateTutorHooks({ inBattle: true }),
      onCancel: battle.tutorialLock === "orb_only" ? undefined : (progress) => {
        if (this.battle !== battle) return;
        battle.pendingMath = { problem, progress: progress ?? battle.pendingMath?.progress };
        battle.busy = false;
        this.renderBattleHud();
      },
      onResolve: (res) => {
        if (this.battle !== battle) return;
        battle.pendingMath = undefined;
        this.recordMathGateResult(problem, res);
        // Asking for help keeps the chosen action. Exhausting all tries still costs a turn.
        if (res.skipped) return this.showBattleMath(battle, action);
        action.onResolve(res);
      },
    });
  }

  private async triggerBattleMove(move: MonsterMove) {
    if (!this.battle || this.battle.busy) return;
    if (this.battle.tutorialLock === "orb_only") return;
    const player = this.getBattlePlayer();
    if (!player) return;

    this.battle.busy = true;
    this.renderBattleHud();

    return this.showBattleMath(this.battle, {
      actionLabel: `Use ${move.name}!`,
      onResolve: (res) => {
        if (!this.battle) return;
        if (res.correct) {
          this.battle.streak += 1;
          this.sound.playMathCorrect(this.battle.streak);
          this.executePlayerAttack(player, move);
        } else {
          // Wrong after all tries: move fizzles & opponent strikes back!
          this.battle.streak = 0;
          this.sound.playMathWrong();
          const foeLabel = this.battle.trainer
            ? `Foe ${MONSTER_SPECIES[this.battle.wild.spec.speciesId].name}`
            : `Wild ${MONSTER_SPECIES[this.battle.wild.spec.speciesId].name}`;
          this.battle.statusText = `${move.name} fizzled! ${foeLabel} strikes back!`;
          this.renderBattleHud();
          window.setTimeout(() => this.executeWildCounterattack(), 650);
        }
      },
    });
  }

  private computeCameraNearFlankSign(
    fromPos: THREE.Vector3,
    toPos: THREE.Vector3,
  ): 1 | -1 {
    const fwdX = toPos.x - fromPos.x;
    const fwdZ = toPos.z - fromPos.z;
    const len = Math.hypot(fwdX, fwdZ);
    if (len < 0.001) return 1;
    // Matches CreatureActor's lateral basis: right = (forward.z, 0, -forward.x).
    // Picking flankSign with the sign of dot(right, toCam) sweeps on the camera-visible side!
    const rightX = fwdZ / len;
    const rightZ = -fwdX / len;
    const midX = (fromPos.x + toPos.x) * 0.5;
    const midZ = (fromPos.z + toPos.z) * 0.5;
    const toCamX = this.camera.position.x - midX;
    const toCamZ = this.camera.position.z - midZ;
    return rightX * toCamX + rightZ * toCamZ >= 0 ? 1 : -1;
  }

  private computeMeleeContactPoint(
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

  private projectWorldToScreen(worldPos: THREE.Vector3): { x: number; y: number } {
    const p = worldPos.clone().project(this.camera);
    return {
      x: (p.x * 0.5 + 0.5) * window.innerWidth,
      y: (-p.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  private triggerBattleImpactFeel(opts: {
    planted?: boolean;
    attackerPos: THREE.Vector3;
    targetPos: THREE.Vector3;
    targetCenter: THREE.Vector3;
    heavy: boolean;
    isCrit: boolean;
    effectiveness: "super" | "normal" | "resist";
    damage: number;
    side: "player" | "wild";
    tintHex?: number;
  }) {
    const superHit = opts.isCrit || opts.effectiveness === "super";
    // 1. Real impact hitstop freeze-frame!
    this.hitstopTimer = superHit ? 0.115 : opts.heavy ? 0.088 : 0.052;
    // 2. Dynamic FOV punch + directional camera impulse along attack vector (keeps full attacker & tail 100% in frame!)
    this.battleFovOffset = superHit ? -2.8 : opts.heavy ? -2.2 : -1.4;
    this.battleDistOffset = superHit ? -0.35 : opts.heavy ? -0.28 : -0.18;
    this.battleCamBiasPos.copy(opts.targetCenter);
    this.battleCamBiasWeight = superHit ? 0.18 : opts.heavy ? 0.15 : 0.12;
    this.battleCamBiasHold = superHit ? 0.56 : opts.heavy ? 0.46 : 0.34;

    const impulseDir = opts.targetPos.clone().sub(opts.attackerPos);
    impulseDir.y = 0;
    if (impulseDir.lengthSq() > 0.001) impulseDir.normalize();
    else impulseDir.set(1, 0, 0);
    const kickPower = superHit ? 6.8 : opts.heavy ? 5.2 : 3.2;
    this.camKickVel.set(
      impulseDir.x * kickPower,
      superHit ? -2.2 : opts.heavy ? -1.6 : -0.95,
      impulseDir.z * kickPower,
    );
    this.shakeTimer = superHit ? 0.2 : opts.heavy ? 0.16 : 0.11;
    this.shakeMag = Math.max(this.shakeMag, superHit ? 0.24 : opts.heavy ? 0.16 : 0.09);

    // 3. Crisp momentary impact flash & return to normal meadow lighting
    this.exposureTarget = this.getBaseExposure();
    this.exposureBoost = superHit ? 0.24 : opts.heavy ? 0.18 : 0.1;
    this.impactPulse = superHit ? 1.0 : opts.heavy ? 0.72 : 0.35;
    this.impactTintHex = opts.tintHex;
    // 4. Physical ground skid dust + directional meadow grass shockwave under target's feet!
    if (!opts.planted) {
      this.vfx.spawnDustPuff(opts.targetPos);
      if (opts.heavy || superHit) {
        this.vfx.spawnDustPuff(opts.targetPos.clone().add(new THREE.Vector3(0.28, 0, -0.22)));
      }
    }
    this.world.triggerGrassBlast(opts.targetPos, superHit ? 1.85 : opts.heavy ? 1.55 : 1.1, {
      radius: superHit ? 5.6 : 4.4,
    });
    // 5. Floating 3D-projected damage number + shaking HP card with trailing ghost bar!
    const popupAnchor = opts.targetCenter.clone().add(new THREE.Vector3(0, 0.72, 0));
    const screen = this.projectWorldToScreen(popupAnchor);
    this.ui.spawnDamagePopup({
      x: screen.x,
      y: screen.y,
      damage: opts.damage,
      heavy: opts.heavy,
      isCrit: opts.isCrit,
      effectiveness: opts.effectiveness,
    });
    this.ui.pulseBattleCard(opts.side);
  }

  private executePlayerAttack(player: OwnedMonster, move: MonsterMove) {
    if (!this.battle || !this.state) return;
    // Paralyzed player Wildlings have a gentle 20% chance to stiffen and skip their turn.
    if (this.battle.playerStatus === "paralyze" && Math.random() < 0.2) {
      this.sound.playStatus("paralyze");
      this.battle.statusText = `${monsterDisplayName(player)} stiffened from paralysis and could not move!`;
      this.renderBattleHud();
      this.battle.pendingCounterTimer = 1.25;
      return;
    }

    const wild = this.battle.wild;
    const heavy = move.slot === "power";
    const category = move.category ?? "damage";
    const eff = move.effect;

    // Non-damaging tactical moves: Buff, Heal, or pure Status!
    if (category !== "damage" || move.power <= 0) {
      this.battle.statusText = `${monsterDisplayName(player)} used ${move.name}!`;
      this.renderBattleHud();
      if (this.partner) {
        this.sound.playSpellCharge(move.vfx);
        this.vfx.spawnChargeAura(move.vfx, this.partner.anchor.position, wild.actor.getWorldCenter());
        this.partner.playAction("cast", {
          castStyle: "channel",
          dur: 0.9,
          onTrigger: () => {
            if (!this.battle || !this.state) return;
            const notes: string[] = [];
            if (eff?.priority && eff.priority > 0) {
              this.battle.quickGuard = true;
              notes.push("Quick Guard ready!");
            }
            applyBoosts(this.battle, eff, notes, undefined, (stat) => {
              this.sound.playBuff(stat);
              this.vfx.spawnHealBurst(this.partnerPos);
            });
            if (eff?.healRatio) {
              const curP = this.getBattlePlayer() ?? player;
              const healAmt = Math.max(6, Math.round(curP.maxHp * eff.healRatio));
              const nextHp = Math.min(curP.maxHp, curP.hp + healAmt);
              this.state = {
                ...this.state,
                monsters: this.state.monsters.map((m) => (m.id === curP.id ? { ...m, hp: nextHp } : m)),
              };
              this.sound.playHeal();
              this.vfx.spawnHealBurst(this.partnerPos);
              notes.push(`Restored ${nextHp - curP.hp} HP!`);
            }
            if (eff?.status && eff.target === "enemy") {
              this.battle.wildStatus = eff.status;
              this.sound.playStatus(eff.status);
              wild.actor.playAction("hit", { heavy: false, hitStyle: "snap", flashHex: 0xffe484 });
              notes.push(
                eff.status === "paralyze"
                  ? `${MONSTER_SPECIES[wild.spec.speciesId].name} is paralyzed!`
                  : `${MONSTER_SPECIES[wild.spec.speciesId].name} was burned!`,
              );
            }
            this.battle.statusText = `${monsterDisplayName(player)} used ${move.name}! ${notes.join(" ")}`;
            this.renderBattleHud();
            this.battle.pendingCounterTimer = 1.25;
          },
        });
      }
      return;
    }

    const calc = calculateMoveDamage({
      attackerSpeciesId: player.speciesId,
      attackerLevel: player.level,
      defenderSpeciesId: wild.spec.speciesId,
      defenderLevel: wild.spec.level,
      move,
      streak: this.battle.streak,
      defenderIsWild: !this.battle.trainer,
      attackerAtkStage: this.battle.playerAtkStage,
      defenderDefStage: this.battle.wildDefStage,
      attackerBurned: this.battle.playerStatus === "burn",
    });

    const bonusNote = [
      calc.isCrit ? "CRITICAL!" : "",
      calc.effectiveness === "super" ? "Super effective!" : "",
    ]
      .filter(Boolean)
      .join(" ");

    this.battle.statusText = `${monsterDisplayName(player)} used ${move.name}! ${bonusNote}`;
    this.renderBattleHud();

    // Anticipation camera focus on caster + subtle dramatic dim on Power moves (keeps full combatant framing!)
    if (this.partner) {
      this.battleCamBiasPos.copy(this.partner.getWorldCenter());
      this.battleCamBiasWeight = heavy ? 0.2 : 0.14;
      this.battleCamBiasHold = 0.42;
      this.battleDistOffset = heavy ? -0.32 : -0.18;
      if (heavy) this.exposureTarget = 0.88;
    }

    const choreo = resolveMoveChoreography(move);
    const rangedPal = rangedPaletteOverride(move, choreo.palette);
    const activeBattle = this.battle;
    const playerMeleeKind = choreo.mode === "melee" ? choreo.meleeKind : undefined;
    const playerFlankSign =
      playerMeleeKind === "quick_dash" || playerMeleeKind === "tail_whip"
        ? this.computeCameraNearFlankSign(this.partnerPos, wild.pos)
        : undefined;
    const tackle = this.partner && playerMeleeKind === "tackle"
      ? this.prepareTackle(this.partnerPos, wild.pos, wild.actor) : undefined;
    const bodySlam = this.partner && playerMeleeKind === "body_slam"
      ? this.prepareBodySlam(this.partnerPos, wild.pos, wild.actor) : undefined;
    const hornRam = this.partner && playerMeleeKind === "horn_ram"
      ? this.prepareHornRam(this.partnerPos, wild.pos, wild.actor) : undefined;
    const closeStrike = this.partner ? closeStrikeFor(playerMeleeKind, playerFlankSign) : undefined;
    const rangedStrike =
      !playerMeleeKind &&
      this.partner &&
      isRangedSpellKind(move.vfx) &&
      (move.category ?? "damage") === "damage" &&
      move.power > 0
        ? createRangedStrike(move.vfx)
        : undefined;
    const recovery = tackle ?? bodySlam ?? hornRam ?? closeStrike ?? rangedStrike;

    const applyHit = () => {
      if (rangedStrike) {
        this.sound.playRangedCue(rangedStrike.kind, "impact", {
          heavy,
          effectiveness: calc.effectiveness,
          isCrit: calc.isCrit,
        });
      } else {
        this.sound.playSpellImpact(move.vfx, {
          heavy,
          effectiveness: calc.effectiveness,
          isCrit: calc.isCrit,
          meleeKind: playerMeleeKind,
        });
      }
      if (this.battle !== activeBattle || !this.state) return;
      const isSuperHit = heavy || calc.isCrit || calc.effectiveness === "super";
      wild.actor.playAction("hit", {
        closeStrike,
        tackle,
        bodySlam,
        hornRam,
        rangedStrike,
        heavy: isSuperHit,
        hitStyle: choreo.hitStyleOverride ?? hitStyleForVfx(move.vfx),
        flashHex: calc.isCrit
          ? 0xffe680
          : calc.effectiveness === "super"
            ? 0xaafcf0
            : choreo.palette.core,
      });
      this.triggerBattleImpactFeel({
        planted: Boolean(recovery),
        attackerPos: this.partnerPos,
        targetPos: wild.pos,
        targetCenter: wild.actor.getWorldCenter(),
        heavy,
        isCrit: calc.isCrit,
        effectiveness: calc.effectiveness,
        damage: calc.damage,
        side: "wild",
        tintHex: calc.isCrit
          ? 0xffe680
          : calc.effectiveness === "super"
            ? 0x9ef8ee
            : choreo.palette.primary,
      });
      const minTutorialHp = this.battle.tutorialLock === "attack_only" ? 1 : 0;
      this.battle.wildHp = Math.max(minTutorialHp, this.battle.wildHp - calc.damage);
      const extraNotes: string[] = [];
      if (eff?.drainRatio && calc.damage > 0) {
        const curP = this.getBattlePlayer() ?? player;
        const drained = Math.max(2, Math.round(calc.damage * eff.drainRatio));
        const nextHp = Math.min(curP.maxHp, curP.hp + drained);
        this.state = {
          ...this.state,
          monsters: this.state.monsters.map((m) => (m.id === curP.id ? { ...m, hp: nextHp } : m)),
        };
        if (nextHp > curP.hp) {
          this.vfx.spawnHealBurst(this.partnerPos);
          extraNotes.push(`Drained +${nextHp - curP.hp} HP!`);
        }
      }
      if (eff?.target === "self") applyBoosts(this.battle, eff, extraNotes);
      if (eff?.priority && eff.priority > 0) {
        this.battle.quickGuard = true;
        extraNotes.push("Quick Guard ready!");
      }
      if (
        eff?.status &&
        this.battle.wildHp > 0 &&
        !this.battle.wildStatus &&
        Math.random() < (eff.statusChance ?? 0.3)
      ) {
        this.battle.wildStatus = eff.status;
        extraNotes.push(eff.status === "burn" ? "Foe was burned!" : "Foe is paralyzed!");
      }
      this.battle.statusText = `Hit for ${calc.damage} damage! ${[bonusNote, ...extraNotes].filter(Boolean).join(" ")}`;
      this.renderBattleHud();

      if (this.battle.wildHp <= 0) {
        this.afterImpact(recovery, 1150, () => {
          if (this.battle === activeBattle) void this.handleBattleVictory();
        });
      } else if (this.battle.tutorialLock === "attack_only") {
        this.afterImpact(recovery, 0, () => {
          if (this.battle !== activeBattle) return;
          this.battle.tutorialLock = "orb_only";
          this.battle.busy = false;
          this.battle.statusText = `Nice hit! ${MONSTER_SPECIES[wild.spec.speciesId].name} is weakened! Throw a Capture Orb now!`;
          this.renderBattleHud();
        });
      } else {
        // Simulation-time (+1.35s) impact-aftermath beat so VFX & hop-back settle cleanly before wild counter-attack!
        this.battle.pendingCounterTimer = 1.35;
      }
    };

    if (this.partner && playerMeleeKind) {
      const meleeKind = playerMeleeKind;
      const flankSign = playerFlankSign;
      const trailColor =
        meleeKind === "quick_dash" && move.element === "normal"
          ? 0x7ef2ff
          : choreo.palette.primary;
      const lastStepPos = this.partnerPos.clone();
      const strikeHome = this.partnerPos.clone();
      const strikeDest = wild.pos.clone();
      this.sound.playSpellCharge(move.vfx, meleeKind);
      this.partner.playMeleeStrike({
        closeStrike,
        tackle,
        bodySlam,
        hornRam,
        homePos: this.partnerPos,
        targetPos: wild.pos,
        kind: meleeKind,
        targetRadius: wild.actor.contactRadius,
        flankSign,
        onFoley: (phase, intensity) => {
          this.sound.playMeleeCue(meleeKind, phase, { intensity });
        },
        onMotionBlur: (strength, dirX, dirY, radial) => {
          this.applyStrikeMotionBlur(strikeHome, strikeDest, strength, dirX, dirY, radial);
        },
        onStep: (pos, intensity, stepKind) => {
          const moveDir = pos.clone().sub(lastStepPos);
          const moved = moveDir.lengthSq() > 0.0004;
          this.vfx.spawnStepDust(pos, moved ? moveDir : undefined, intensity, stepKind);
          if (
            (meleeKind === "quick_dash" && moveDir.lengthSq() > 0.09) ||
            ((meleeKind === "pounce" || meleeKind === "horn_ram" || meleeKind === "tail_whip") &&
              stepKind === "stride" &&
              moveDir.lengthSq() > 0.25)
          ) {
            this.vfx.spawnDashTrail(lastStepPos, pos, trailColor);
          }
          const stepDistSq = moveDir.lengthSq();
          if (
            (meleeKind === "quick_dash" ||
              meleeKind === "horn_ram" ||
              meleeKind === "tail_whip") &&
            stepKind !== "skid" &&
            stepDistSq > 0.16 &&
            stepDistSq <= 0.9025
          ) {
            const liftVec = new THREE.Vector3(0, 0.42, 0);
            this.vfx.spawnMotionSmear?.(
              lastStepPos.clone().add(liftVec),
              pos.clone().add(liftVec),
              trailColor,
              meleeKind === "horn_ram" ? 0.28 : 0.2,
            );
          }
          lastStepPos.copy(pos);
        },
        onSubHit: (beat) => {
          if (!this.battle || !this.state) return;
          const defCenter = wild.actor.getWorldCenter();
          const attackerPos = this.partner ? this.partner.anchor.position : this.partnerPos;
          this.vfx.spawnMeleeImpact(meleeKind, defCenter, attackerPos, {
            beat,
            flankSign,
            palette: choreo.palette,
          });
          this.sound.playMeleeCue(meleeKind, "subhit", { beat });
          const isPeck = meleeKind === "peck";
          wild.actor.playAction("hit", {
            heavy: false,
            closeStrike,
            dur: isPeck ? 0.26 : 0.34,
            hitStyle: "snap",
            flashHex: choreo.palette.core,
          });
          this.hitstopTimer = Math.max(this.hitstopTimer, isPeck ? 0.018 : 0.022);
          this.shakeTimer = Math.max(this.shakeTimer, isPeck ? 0.05 : 0.06);
          this.shakeMag = Math.max(this.shakeMag, isPeck ? 0.055 : 0.07);
          this.battleCamBiasPos.copy(defCenter);
          this.battleCamBiasWeight = Math.max(this.battleCamBiasWeight, 0.12);
          this.battleCamBiasHold = Math.max(this.battleCamBiasHold, 0.22);
        },
        onImpact: () => {
          const attackerPos = this.partner ? this.partner.anchor.position : this.partnerPos;
          const defCenter = wild.actor.getWorldCenter();
          const atkCenter = this.partner
            ? this.partner.getWorldCenter()
            : this.partnerPos.clone().add(new THREE.Vector3(0, 0.85, 0));
          const contactPoint = this.computeMeleeContactPoint(meleeKind, defCenter, atkCenter);
          this.spawnMeleeImpactSmear(meleeKind, contactPoint, attackerPos, trailColor, flankSign ?? 1);
          this.vfx.spawnMeleeImpact(meleeKind, contactPoint, attackerPos, {
            beat: meleeKind === "peck" ? 3 : meleeKind === "scratch" ? 2 : undefined,
            flankSign,
            palette: choreo.palette,
          });
          applyHit();
        },
        onComplete: () => {
          if (!recovery) this.vfx.spawnStepDust(this.partnerPos, undefined, 0.65, "skid");
        },
      });
      return;
    }

    const fireVfx = () => {
      const from = this.partner
        ? this.partner.getCastOrigin()
        : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0));
      const to = wild.actor.getWorldCenter();
      this.vfx.spawnMoveVfx(move.vfx, from, to, applyHit, rangedPal);
    };

    if (this.partner) {
      const strikeHome = this.partnerPos.clone();
      const strikeDest = wild.pos.clone();
      if (!rangedStrike) {
        this.sound.playSpellCharge(move.vfx);
      }
      this.vfx.spawnChargeAura(
        move.vfx,
        this.partner.anchor.position,
        wild.actor.getWorldCenter(),
        rangedPal,
      );
      this.partner.playAction("cast", {
        rangedStrike,
        castStyle: castStyleForVfx(move.vfx),
        dur: heavy ? 1.12 : 0.96,
        onRangedFoley: rangedStrike
          ? (phase, beat, intensity) => {
              if (phase === "impact") return;
              this.sound.playRangedCue(rangedStrike.kind, phase, {
                beat,
                intensity,
                heavy,
                effectiveness: calc.effectiveness,
                isCrit: calc.isCrit,
              });
            }
          : undefined,
        onRangedStep: rangedStrike
          ? (stepTarget, intensity, stepKind) => {
              const pos = stepTarget === "caster" ? strikeHome : strikeDest;
              const dir =
                stepTarget === "caster"
                  ? strikeDest.clone().sub(strikeHome)
                  : strikeHome.clone().sub(strikeDest);
              this.vfx.spawnStepDust(pos, dir, intensity, stepKind);
            }
          : undefined,
        onRangedSubBeat: rangedStrike
          ? (beatIndex) => {
              if (this.battle !== activeBattle || !this.state) return;
              wild.actor.playAction("hit", {
                rangedStrike,
                heavy: false,
                hitStyle: choreo.hitStyleOverride ?? hitStyleForVfx(move.vfx),
                flashHex: choreo.palette.core,
              });
              this.shakeTimer = Math.max(this.shakeTimer, 0.05);
              this.shakeMag = Math.max(this.shakeMag, 0.055 + beatIndex * 0.015);
              this.battleCamBiasPos.copy(wild.actor.getWorldCenter());
              this.battleCamBiasWeight = Math.max(this.battleCamBiasWeight, 0.12);
              this.battleCamBiasHold = Math.max(this.battleCamBiasHold, 0.22);
            }
          : undefined,
        onMotionBlur: rangedStrike
          ? (strength, dirX, dirY, radial) => {
              this.applyStrikeMotionBlur(strikeHome, strikeDest, strength, dirX, dirY, radial);
            }
          : undefined,
        onTrigger: fireVfx,
      });
    } else {
      fireVfx();
    }
  }

  private pickEnemyMove(
    battle: BattleState,
    player: OwnedMonster,
    wildMoves: MonsterMove[],
  ): MonsterMove {
    const hpRatio = battle.wildHp / Math.max(1, battle.wildMaxHp);
    const viable = wildMoves.filter((m) => {
      const cat = m.category ?? "damage";
      const eff = m.effect;
      if (cat === "damage" && m.power > 0) return true;
      if (eff?.healRatio && hpRatio > 0.8) return false;
      if (eff?.status && eff.target === "enemy" && battle.playerStatus) return false;
      if (eff?.target === "self" && (eff.atkStageDelta || eff.defStageDelta)) {
        const atkFull = !eff.atkStageDelta || battle.wildAtkStage >= 3;
        const defFull = !eff.defStageDelta || battle.wildDefStage >= 3;
        if (atkFull && defFull && !eff.healRatio) return false;
      }
      return true;
    });
    const candidates = viable.length > 0 ? viable : wildMoves;
    const dmgMoves = candidates.filter((m) => (m.category ?? "damage") === "damage" && m.power > 0);
    const supportMoves = candidates.filter((m) => (m.category ?? "damage") !== "damage" || m.power <= 0);

    const role = battle.trainer?.def.role;
    const smartChance =
      role === "warden" || role === "rival"
        ? 0.75
        : battle.trainer
          ? 0.6
          : 0.35;

    const urgentHeal = hpRatio < 0.45 && supportMoves.find((m) => Boolean(m.effect?.healRatio));
    if (urgentHeal && Math.random() < smartChance * 0.6) {
      return urgentHeal;
    }

    if (dmgMoves.length > 0 && Math.random() < smartChance) {
      let bestMove = dmgMoves[0];
      let bestScore = -1;
      for (const m of dmgMoves) {
        const est = calculateMoveDamage({
          attackerSpeciesId: battle.wild.spec.speciesId,
          attackerLevel: battle.wild.spec.level,
          defenderSpeciesId: player.speciesId,
          defenderLevel: player.level,
          move: m,
          isWild: true,
          isTrainerOpponent: Boolean(battle.trainer),
          attackerAtkStage: battle.wildAtkStage,
          defenderDefStage: battle.playerDefStage,
          attackerBurned: battle.wildStatus === "burn",
        });
        let score = est.damage;
        if (est.effectiveness === "super") score *= 1.15;
        if (m.effect?.drainRatio && hpRatio < 0.85) score += 2;
        if (m.effect?.status && !battle.playerStatus) score += 1.5;
        if (
          m.effect?.target === "self" &&
          ((m.effect.atkStageDelta && battle.wildAtkStage < 3) ||
            (m.effect.defStageDelta && battle.wildDefStage < 3))
        ) {
          score += 1.5;
        }
        if (score > bestScore) {
          bestScore = score;
          bestMove = m;
        }
      }
      return bestMove;
    }

    const pool = dmgMoves.length > 0 && Math.random() < 0.75 ? dmgMoves : candidates;
    return pool[Math.floor(Math.random() * pool.length)] ?? wildMoves[0];
  }

  private applyEndOfTurnBurn(battle: BattleState): {
    notes: string[];
    wildFainted: boolean;
    playerFainted: boolean;
  } {
    const notes: string[] = [];
    let wildFainted = false;
    let playerFainted = false;

    if (battle.wildStatus === "burn" && battle.wildHp > 0) {
      const minTutorialHp = battle.tutorialLock === "attack_only" ? 1 : 0;
      const burnDmg = Math.max(2, Math.round(battle.wildMaxHp * 0.08));
      const nextWildHp = Math.max(minTutorialHp, battle.wildHp - burnDmg);
      const dealt = battle.wildHp - nextWildHp;
      battle.wildHp = nextWildHp;
      if (dealt > 0) {
        const foeName = MONSTER_SPECIES[battle.wild.spec.speciesId].name;
        notes.push(`${foeName} took ${dealt} burn damage!`);
      }
      if (battle.wildHp <= 0) wildFainted = true;
    }

    if (this.state && battle.playerStatus === "burn") {
      const curPlayer = this.getBattlePlayer();
      if (curPlayer && curPlayer.hp > 0) {
        const burnDmg = Math.max(2, Math.round(curPlayer.maxHp * 0.06));
        const nextPlayerHp = Math.max(0, curPlayer.hp - burnDmg);
        const dealt = curPlayer.hp - nextPlayerHp;
        this.state = {
          ...this.state,
          monsters: this.state.monsters.map((m) =>
            m.id === curPlayer.id ? { ...m, hp: nextPlayerHp } : m,
          ),
        };
        if (dealt > 0) {
          notes.push(`${monsterDisplayName(curPlayer)} took ${dealt} burn damage!`);
        }
        if (nextPlayerHp <= 0) playerFainted = true;
      }
    }

    return { notes, wildFainted, playerFainted };
  }

  private executeWildCounterattack() {
    if (!this.battle || !this.state || this.battle.wildHp <= 0) return;
    const player = this.getBattlePlayer();
    if (!player) return;

    const activeBattle = this.battle;
    const wild = activeBattle.wild;
    const wildSp = MONSTER_SPECIES[wild.spec.speciesId];
    const isTrainerBattle = Boolean(activeBattle.trainer);
    const foeLabel = isTrainerBattle ? `Foe ${wildSp.name}` : `Wild ${wildSp.name}`;
    const yourTurnPrompt = isTrainerBattle
      ? "Your turn! Pick a move!"
      : "Your turn! Pick a move or toss a Capture Orb!";
    const hadQuickGuard = Boolean(activeBattle.quickGuard);
    activeBattle.quickGuard = false;

    const finishEndOfTurn = (
      baseText: string,
      delayMs: number,
      recovery?: StrikeRecovery,
    ) => {
      const burn = this.applyEndOfTurnBurn(activeBattle);
      activeBattle.statusText = [baseText, ...burn.notes].filter(Boolean).join(" ").trim();
      this.renderBattleHud();

      if (burn.wildFainted) {
        this.afterImpact(recovery, 1150, () => {
          if (this.battle === activeBattle) void this.handleBattleVictory();
        });
      } else if (burn.playerFainted) {
        this.afterImpact(recovery, 1550, () => {
          if (this.battle === activeBattle) void this.handlePlayerFaint();
        });
      } else {
        this.afterImpact(recovery, delayMs, () => {
          if (this.battle !== activeBattle) return;
          activeBattle.busy = false;
          activeBattle.statusText = yourTurnPrompt;
          this.renderBattleHud();
        });
      }
    };

    // Paralyzed foes have a 30% chance to skip their turn with a static crackle!
    if (activeBattle.wildStatus === "paralyze" && Math.random() < 0.3) {
      finishEndOfTurn(`${foeLabel} is paralyzed and could not move!`, 1750);
      return;
    }

    const wildMoves = getMonsterMoves(wild.spec.speciesId, wild.spec.level);
    const wildMove = this.pickEnemyMove(activeBattle, player, wildMoves);
    const heavy = wildMove.slot === "power";
    const wildCategory = wildMove.category ?? "damage";
    const wildEff = wildMove.effect;

    if (wildCategory !== "damage" || wildMove.power <= 0) {
      activeBattle.statusText = `${foeLabel} used ${wildMove.name}!`;
      this.renderBattleHud();
      this.sound.playSpellCharge(wildMove.vfx);
      wild.actor.playAction("cast", {
        castStyle: "channel",
        dur: 0.96,
        onTrigger: () => {
          if (this.battle !== activeBattle) return;
          const notes: string[] = [];
          applyBoosts(activeBattle, wildEff, notes, wildSp.name);
          if (wildEff?.healRatio) {
            const healAmt = Math.max(5, Math.round(activeBattle.wildMaxHp * wildEff.healRatio));
            activeBattle.wildHp = Math.min(activeBattle.wildMaxHp, activeBattle.wildHp + healAmt);
            this.vfx.spawnHealBurst(wild.pos);
            notes.push(`${wildSp.name} recovered HP!`);
          }
          if (wildEff?.status && wildEff.target === "enemy" && !activeBattle.playerStatus) {
            activeBattle.playerStatus = wildEff.status;
            notes.push(
              wildEff.status === "paralyze"
                ? `${monsterDisplayName(player)} is paralyzed!`
                : `${monsterDisplayName(player)} was burned!`,
            );
          }
          finishEndOfTurn(`${foeLabel} used ${wildMove.name}! ${notes.join(" ")}`.trim(), 2150);
        },
      });
      return;
    }

    const calc = calculateMoveDamage({
      attackerSpeciesId: wild.spec.speciesId,
      attackerLevel: wild.spec.level,
      defenderSpeciesId: player.speciesId,
      defenderLevel: player.level,
      move: wildMove,
      isWild: true,
      isTrainerOpponent: isTrainerBattle,
      attackerAtkStage: activeBattle.wildAtkStage,
      defenderDefStage: activeBattle.playerDefStage,
      attackerBurned: activeBattle.wildStatus === "burn",
    });

    activeBattle.statusText = `${foeLabel} used ${wildMove.name}!`;
    this.renderBattleHud();

    // Anticipation focus toward wild caster (keeps full partner & wild silhouettes inside frame!)
    this.battleCamBiasPos.copy(wild.actor.getWorldCenter());
    this.battleCamBiasWeight = heavy ? 0.2 : 0.14;
    this.battleCamBiasHold = 0.42;
    this.battleDistOffset = heavy ? -0.32 : -0.18;
    if (heavy) this.exposureTarget = 0.9;

    const wildChoreo = resolveMoveChoreography(wildMove);
    const wildRangedPal = rangedPaletteOverride(wildMove, wildChoreo.palette);
    const wildMeleeKind = wildChoreo.mode === "melee" ? wildChoreo.meleeKind : undefined;
    const rangedStrike =
      !wildMeleeKind &&
      isRangedSpellKind(wildMove.vfx) &&
      (wildMove.category ?? "damage") === "damage" &&
      wildMove.power > 0
        ? createRangedStrike(wildMove.vfx)
        : undefined;
    let tackle: TackleRecovery | undefined;
    let bodySlam: BodySlamRecovery | undefined;
    let hornRam: HornRamRecovery | undefined;
    let closeStrike: CloseStrike | undefined;

    const applyWildHit = () => {
      const recovery = tackle ?? bodySlam ?? hornRam ?? closeStrike ?? rangedStrike;
      if (rangedStrike) {
        this.sound.playRangedCue(rangedStrike.kind, "impact", {
          heavy,
          effectiveness: calc.effectiveness,
          isCrit: calc.isCrit,
        });
      } else {
        this.sound.playSpellImpact(wildMove.vfx, {
          heavy,
          effectiveness: calc.effectiveness,
          isCrit: calc.isCrit,
          meleeKind: wildMeleeKind,
        });
      }
      if (this.battle !== activeBattle || !this.state) return;
      const isSuperHit = heavy || calc.isCrit || calc.effectiveness === "super";
      this.partner?.playAction("hit", {
        closeStrike,
        tackle,
        bodySlam,
        hornRam,
        rangedStrike,
        heavy: isSuperHit,
        hitStyle: wildChoreo.hitStyleOverride ?? hitStyleForVfx(wildMove.vfx),
        flashHex: wildChoreo.palette.core,
      });
      const guardedDamage = hadQuickGuard
        ? Math.max(1, Math.round(calc.damage * 0.8))
        : calc.damage;
      this.triggerBattleImpactFeel({
        planted: Boolean(recovery),
        attackerPos: wild.pos,
        targetPos: this.partnerPos,
        targetCenter: this.partner
          ? this.partner.getWorldCenter()
          : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0)),
        heavy,
        isCrit: calc.isCrit,
        effectiveness: calc.effectiveness,
        damage: guardedDamage,
        side: "player",
        tintHex: calc.isCrit
          ? 0xffe680
          : calc.effectiveness === "super"
            ? 0x9ef8ee
            : wildChoreo.palette.primary,
      });
      const nextHp = Math.max(0, player.hp - guardedDamage);
      this.state = {
        ...this.state,
        monsters: this.state.monsters.map((m) =>
          m.id === player.id ? { ...m, hp: nextHp } : m,
        ),
      };
      const extraNotes: string[] = [];
      if (hadQuickGuard) {
        extraNotes.push("Quick Guard softened the blow!");
      }
      if (wildEff?.drainRatio && guardedDamage > 0) {
        const drained = Math.max(2, Math.round(guardedDamage * wildEff.drainRatio));
        const beforeWildHp = activeBattle.wildHp;
        activeBattle.wildHp = Math.min(activeBattle.wildMaxHp, beforeWildHp + drained);
        const actualDrained = activeBattle.wildHp - beforeWildHp;
        if (actualDrained > 0) {
          this.vfx.spawnHealBurst(wild.pos);
          extraNotes.push(`${wildSp.name} drained ${actualDrained} HP!`);
        }
      }
      if (wildEff?.target === "self") {
        applyBoosts(activeBattle, wildEff, extraNotes, wildSp.name);
      }
      if (
        wildEff?.status &&
        nextHp > 0 &&
        !activeBattle.playerStatus &&
        Math.random() < (wildEff.statusChance ?? 0.3) * 0.65
      ) {
        activeBattle.playerStatus = wildEff.status;
        this.sound.playStatus(wildEff.status);
        extraNotes.push(
          wildEff.status === "burn"
            ? `${monsterDisplayName(player)} was burned!`
            : `${monsterDisplayName(player)} is paralyzed!`,
        );
      }
      const effNote =
        calc.effectiveness === "super"
          ? " Super effective!"
          : calc.effectiveness === "resist"
            ? " Not very effective."
            : "";
      const hitSummary = [
        `${foeLabel} used ${wildMove.name}! ${monsterDisplayName(player)} took ${guardedDamage} damage!${effNote}`,
        ...extraNotes,
      ].join(" ");

      const wildRecovery = tackle ?? bodySlam ?? hornRam ?? closeStrike ?? rangedStrike;
      if (nextHp <= 0) {
        activeBattle.statusText = hitSummary;
        this.renderBattleHud();
        this.afterImpact(wildRecovery, 1550, () => {
          if (this.battle !== activeBattle) return;
          void this.handlePlayerFaint();
        });
      } else {
        finishEndOfTurn(hitSummary, 1950, wildRecovery);
      }
    };

    if (wildMeleeKind) {
      const meleeKind = wildMeleeKind;
      // Brief telegraph pause so the player can read the move announcement before the quick dash!
      window.setTimeout(() => {
        if (this.battle !== activeBattle || activeBattle.wildHp <= 0) return;
        const flankSign =
          meleeKind === "quick_dash" || meleeKind === "tail_whip"
            ? this.computeCameraNearFlankSign(wild.pos, this.partnerPos)
            : undefined;
        const trailColor =
          meleeKind === "quick_dash" && wildMove.element === "normal"
            ? 0x7ef2ff
            : wildChoreo.palette.primary;
        const lastStepPos = wild.pos.clone();
        const wildHome = wild.pos.clone();
        const wildDest = this.partnerPos.clone();
        this.sound.playSpellCharge(wildMove.vfx, meleeKind);
        if (meleeKind === "tackle" && this.partner) {
          tackle = this.prepareTackle(wild.pos, this.partnerPos, this.partner);
        } else if (meleeKind === "body_slam" && this.partner) {
          bodySlam = this.prepareBodySlam(wild.pos, this.partnerPos, this.partner);
        } else if (meleeKind === "horn_ram" && this.partner) {
          hornRam = this.prepareHornRam(wild.pos, this.partnerPos, this.partner);
        }
        closeStrike = closeStrikeFor(meleeKind, flankSign);
        const strikeRecovery = tackle ?? bodySlam ?? hornRam ?? closeStrike;
        wild.actor.playMeleeStrike({
          closeStrike,
          tackle,
          bodySlam,
          hornRam,
          homePos: wild.pos,
          targetPos: this.partnerPos,
          kind: meleeKind,
          targetRadius: this.partner?.contactRadius,
          flankSign,
          onFoley: (phase, intensity) => {
            this.sound.playMeleeCue(meleeKind, phase, { intensity });
          },
          onMotionBlur: (strength, dirX, dirY, radial) => {
            this.applyStrikeMotionBlur(wildHome, wildDest, strength, dirX, dirY, radial);
          },
          onStep: (pos, intensity, stepKind) => {
            const moveDir = pos.clone().sub(lastStepPos);
            const moved = moveDir.lengthSq() > 0.0004;
            this.vfx.spawnStepDust(pos, moved ? moveDir : undefined, intensity, stepKind);
            if (
              (meleeKind === "quick_dash" && moveDir.lengthSq() > 0.09) ||
              ((meleeKind === "pounce" || meleeKind === "horn_ram" || meleeKind === "tail_whip") &&
                stepKind === "stride" &&
                moveDir.lengthSq() > 0.25)
            ) {
              this.vfx.spawnDashTrail(lastStepPos, pos, trailColor);
            }
            const stepDistSq = moveDir.lengthSq();
            if (
              (meleeKind === "quick_dash" ||
                meleeKind === "horn_ram" ||
                meleeKind === "tail_whip") &&
              stepKind !== "skid" &&
              stepDistSq > 0.16 &&
              stepDistSq <= 0.9025
            ) {
              const liftVec = new THREE.Vector3(0, 0.42, 0);
              this.vfx.spawnMotionSmear?.(
                lastStepPos.clone().add(liftVec),
                pos.clone().add(liftVec),
                trailColor,
                meleeKind === "horn_ram" ? 0.28 : 0.2,
              );
            }
            lastStepPos.copy(pos);
          },
          onSubHit: (beat) => {
            if (this.battle !== activeBattle || !this.state) return;
            const defCenter = this.partner
              ? this.partner.getWorldCenter()
              : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0));
            this.vfx.spawnMeleeImpact(meleeKind, defCenter, wild.actor.anchor.position, {
              beat,
              flankSign,
              palette: wildChoreo.palette,
            });
            this.sound.playMeleeCue(meleeKind, "subhit", { beat });
            const isPeck = meleeKind === "peck";
            this.partner?.playAction("hit", {
              heavy: false,
              closeStrike,
              dur: isPeck ? 0.26 : 0.34,
              hitStyle: "snap",
              flashHex: wildChoreo.palette.core,
            });
            this.hitstopTimer = Math.max(this.hitstopTimer, isPeck ? 0.018 : 0.022);
            this.shakeTimer = Math.max(this.shakeTimer, isPeck ? 0.05 : 0.06);
            this.shakeMag = Math.max(this.shakeMag, isPeck ? 0.055 : 0.07);
            this.battleCamBiasPos.copy(defCenter);
            this.battleCamBiasWeight = Math.max(this.battleCamBiasWeight, 0.12);
            this.battleCamBiasHold = Math.max(this.battleCamBiasHold, 0.22);
          },
          onImpact: () => {
            const defCenter = this.partner
              ? this.partner.getWorldCenter()
              : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0));
            const atkCenter = wild.actor.getWorldCenter();
            const contactPoint = this.computeMeleeContactPoint(meleeKind, defCenter, atkCenter);
            this.spawnMeleeImpactSmear(
              meleeKind,
              contactPoint,
              wild.actor.anchor.position,
              trailColor,
              flankSign ?? 1,
            );
            this.vfx.spawnMeleeImpact(meleeKind, contactPoint, wild.actor.anchor.position, {
              beat: meleeKind === "peck" ? 3 : meleeKind === "scratch" ? 2 : undefined,
              flankSign,
              palette: wildChoreo.palette,
            });
            applyWildHit();
          },
          onComplete: () => {
            if (!strikeRecovery) this.vfx.spawnStepDust(wild.pos, undefined, 0.65, "skid");
          },
        });
      }, 450);
      return;
    }

    const wildHome = wild.pos.clone();
    const wildDest = this.partnerPos.clone();
    if (!rangedStrike) {
      this.sound.playSpellCharge(wildMove.vfx);
    }
    this.vfx.spawnChargeAura(
      wildMove.vfx,
      wild.actor.anchor.position,
      this.partner ? this.partner.getWorldCenter() : this.partnerPos,
      wildRangedPal,
    );
    wild.actor.playAction("cast", {
      rangedStrike,
      castStyle: castStyleForVfx(wildMove.vfx),
      dur: heavy ? 1.12 : 0.96,
      onRangedFoley: rangedStrike
        ? (phase, beat, intensity) => {
            if (phase === "impact") return;
            this.sound.playRangedCue(rangedStrike.kind, phase, {
              beat,
              intensity,
              heavy,
              effectiveness: calc.effectiveness,
              isCrit: calc.isCrit,
            });
          }
        : undefined,
      onRangedStep: rangedStrike
        ? (stepTarget, intensity, stepKind) => {
            const pos = stepTarget === "caster" ? wildHome : wildDest;
            const dir =
              stepTarget === "caster"
                ? wildDest.clone().sub(wildHome)
                : wildHome.clone().sub(wildDest);
            this.vfx.spawnStepDust(pos, dir, intensity, stepKind);
          }
        : undefined,
      onRangedSubBeat: rangedStrike
        ? (beatIndex) => {
            if (this.battle !== activeBattle || !this.state) return;
            this.partner?.playAction("hit", {
              rangedStrike,
              heavy: false,
              hitStyle: wildChoreo.hitStyleOverride ?? hitStyleForVfx(wildMove.vfx),
              flashHex: wildChoreo.palette.core,
            });
            this.shakeTimer = Math.max(this.shakeTimer, 0.05);
            this.shakeMag = Math.max(this.shakeMag, 0.055 + beatIndex * 0.015);
            const defCenter = this.partner
              ? this.partner.getWorldCenter()
              : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0));
            this.battleCamBiasPos.copy(defCenter);
            this.battleCamBiasWeight = Math.max(this.battleCamBiasWeight, 0.12);
            this.battleCamBiasHold = Math.max(this.battleCamBiasHold, 0.22);
          }
        : undefined,
      onMotionBlur: rangedStrike
        ? (strength, dirX, dirY, radial) => {
            this.applyStrikeMotionBlur(wildHome, wildDest, strength, dirX, dirY, radial);
          }
        : undefined,
      onTrigger: () => {
        const from = wild.actor.getCastOrigin();
        const to = this.partner
          ? this.partner.getWorldCenter()
          : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0));
        this.vfx.spawnMoveVfx(wildMove.vfx, from, to, applyWildHit, wildRangedPal);
      },
    });
  }

  private async triggerBattleOrb() {
    if (!this.battle || this.battle.busy || !this.state || this.state.orbs <= 0) return;
    if (this.battle.tutorialLock === "attack_only") return;
    if (this.battle.trainer) {
      this.ui.toast("You cannot use a Capture Orb on another trainer's Wildling!");
      return;
    }
    this.battle.busy = true;
    this.renderBattleHud();

    const wild = this.battle.wild;
    const sp = MONSTER_SPECIES[wild.spec.speciesId];
    const isTutorialCatch = this.battle.tutorialLock === "orb_only";
    return this.showBattleMath(this.battle, {
      actionLabel: `Throw Capture Orb at ${sp.name}!`,
      onResolve: (res) => {
        if (!this.battle || !this.state) return;
        if (!res.correct) {
          this.battle.streak = 0;
          this.sound.playMathWrong();
          if (isTutorialCatch) {
            this.battle.busy = false;
            this.battle.statusText = "Almost! Tap Capture Orb and try the next problem to catch it!";
            this.renderBattleHud();
            return;
          }
          this.battle.statusText = `The Capture Orb missed! Wild ${sp.name} strikes back!`;
          this.renderBattleHud();
          window.setTimeout(() => this.executeWildCounterattack(), 650);
          return;
        }

        this.battle.streak += 1;
        this.sound.playMathCorrect(this.battle.streak);
        const odds = calculateCatchChance({
          speciesId: wild.spec.speciesId,
          hpRatio: this.battle.wildHp / Math.max(1, this.battle.wildMaxHp),
          isSneak: false,
          streak: this.battle.streak,
        });
        const caught = isTutorialCatch ? true : Math.random() < odds;
        this.battle.statusText = "Capture Orb away...";
        this.renderBattleHud();

        this.tamer?.playAction("throw", {
          dur: TAMER_THROW_END,
          triggerAt: TAMER_THROW_RELEASE / TAMER_THROW_END,
          onTrigger: () => {
            this.sound.playOrbThrow();
            const from = this.tamer
              ? this.tamer.getCastOrigin()
              : this.tamerPos.clone().add(new THREE.Vector3(0, 1.1, 0));
            this.vfx.spawnCaptureOrb({
              fromPos: from,
              targetPos: wild.actor.getWorldCenter(),
              willCatch: caught,
              onAbsorb: () => {
                this.sound.playOrbAbsorb();
                wild.actor.setCaptured(true);
              },
              onBounce: (idx) => this.sound.playOrbBounce(idx),
              onWiggle: (idx) => {
                this.sound.playOrbWiggle(idx);
                if (this.battle) {
                  this.battle.statusText =
                    idx === 1
                      ? "The Capture Orb wobbles..."
                      : idx === 2
                        ? "It wobbles again..."
                        : "Hold your breath...";
                  this.renderBattleHud();
                }
              },
              onClick: () => {
                this.sound.playOrbClick();
                if (this.battle) {
                  this.battle.statusText = `Click! Gotcha! ${sp.name} was caught!`;
                  this.renderBattleHud();
                }
              },
              onMotionBlur: (s, dx, dy, r) => this.setDirectMotionBlur(s, dx, dy, r),
              onImpactPulse: (amt, hex) => {
                this.impactPulse = Math.max(this.impactPulse, amt);
                this.impactTintHex = hex;
              },
              onResult: async (success) => {
                if (!this.battle || !this.state) return;
                if (success) {
                  this.sound.playCatchFanfare();
                  const partyHp = Object.fromEntries(
                    this.state.monsters.map((m) => [m.id, m.hp]),
                  );
                  const targetWild = this.battle.wild;
                  const leadId = this.battle.playerMonsterId;
                  const prePlayer = this.state.monsters.find((m) => m.id === leadId);
                  const participantIds = Array.from(
                    new Set([...(this.battle.participants ?? []), leadId]),
                  );
                  if (this.battle?.trainer) {
                    const n = this.battle.trainer.npc;
                    n.actor.anchor.position.copy(n.pos);
                    n.actor.setFacing(n.baseYaw);
                  }
                  if (prePlayer) {
                    const catchResult = await this.awardAndAnimateKoXp({
                      action: {
                        type: "catch",
                        speciesId: targetWild.spec.speciesId,
                        level: targetWild.spec.level,
                        usedOrb: true,
                        leadMonsterId: leadId,
                        participantIds,
                        partyHp,
                      },
                      leadId,
                      preSnapshot: { ...prePlayer },
                      openingBanner: {
                        title: `Gotcha! ${sp.name} was caught!`,
                        subtitle: `${monsterDisplayName(prePlayer)} earned full battle XP!`,
                      },
                      openingBeatMs: 750,
                      waitForContinue: false,
                      autoAdvanceHoldMs: 1100,
                      onActionResolved: () => {
                        this.triggerVictoryCheer(this.tamer, this.tamerPos, {
                          withBurst: true,
                          withAudio: !this.partner,
                        });
                        this.triggerVictoryCheer(this.partner, this.partnerPos, {
                          withBurst: true,
                        });
                      },
                    });
                    const queuedPendingMoves = [...(this.battle?.deferredPendingMoves ?? [])];
                    const queuedEvolutions = [...(this.battle?.deferredEvolutions ?? [])];
                    this.battle = null;
                    if (!catchResult.completed) return;
                    await this.completeCatch(targetWild, true, {
                      preResolvedMeta: catchResult.meta,
                      deferredPendingMoves: queuedPendingMoves,
                      deferredEvolutions: queuedEvolutions,
                    });
                  } else {
                    const synced = await this.client.sendAction(this.state, {
                      type: "sync_hp",
                      partyHp,
                    });
                    this.state = synced.state;
                    this.battle = null;
                    await this.completeCatch(targetWild, true);
                  }
                } else {
                  this.sound.playOrbBreakout();
                  wild.actor.setCaptured(false);
                  const synced = await this.client.sendAction(this.state, {
                    type: "sync_hp",
                    orbsDelta: -1,
                  });
                  this.state = synced.state;
                  this.battle.statusText = `So close! ${sp.name} broke free!`;
                  this.renderBattleHud();
                  window.setTimeout(() => this.executeWildCounterattack(), 1100);
                }
              },
            });
          },
        });
      },
    });
  }

  private async triggerBattleSwap(monsterId: string, afterFaint = false) {
    const battle = this.battle;
    if (!battle || !this.state || this.mode !== "battle" || battle.wildHp <= 0) return;
    if (!afterFaint && battle.busy) return;
    if (afterFaint && (this.getBattlePlayer()?.hp ?? 0) > 0) return;
    const incoming = getPartyMonsters(this.state).find((m) => m.id === monsterId);
    if (!incoming || incoming.hp <= 0 || monsterId === battle.playerMonsterId) return;

    // Lock actions before loading the new actor. Keep the saved party order intact.
    battle.busy = true;
    battle.playerMonsterId = monsterId;
    if (!battle.participants) {
      battle.participants = new Set([monsterId]);
    } else {
      battle.participants.add(monsterId);
    }
    battle.playerAtkStage = 0;
    battle.playerDefStage = 0;
    battle.playerStatus = undefined;
    battle.quickGuard = false;
    battle.statusText = `Go, ${monsterDisplayName(incoming)}!`;
    this.renderBattleHud();
    await this.ensureLeadPartnerActor(monsterId);
    if (this.battle !== battle || this.mode !== "battle") return;
    if (this.partner) {
      this.partner.resetFaint();
      this.applyBattleStance(this.partner, this.partnerPos, this.partnerYaw);
      this.partner.playAction("cheer");
    }
    this.vfx.spawnHealBurst(this.partnerPos);
    if (afterFaint) {
      battle.busy = false;
      this.renderBattleHud();
      return;
    }

    await this.waitMs(650);
    if (this.battle === battle && this.mode === "battle") this.executeWildCounterattack();
  }

  private waitMs(ms: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  /** Constant-speed 60 FPS real-time XP bar fill with live ticking counter & rising chimes */
  private animateBattleXpSegment(
    fromXp: number,
    toXp: number,
    maxXp: number,
    durationMs: number,
  ): Promise<void> {
    const delta = Math.max(0, toXp - fromXp);
    if (delta <= 0 || durationMs <= 0) {
      const pct = Math.min(100, (toXp / Math.max(1, maxXp)) * 100);
      this.ui.updateBattleXpBar({
        xpPct: pct,
        xpText: `${Math.round(toXp)}/${maxXp}`,
      });
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const startTime = performance.now();
      let lastTickAt = startTime - 120;
      const step = (now: number) => {
        if (!this.battle || this.mode !== "battle") {
          resolve();
          return;
        }
        // Strictly linear progress so bar speed stays steady right into & out of level-ups
        const t = Math.min(1, (now - startTime) / durationMs);
        const curXp = fromXp + delta * t;
        const pct = Math.min(100, (curXp / Math.max(1, maxXp)) * 100);
        this.ui.updateBattleXpBar({
          xpPct: pct,
          xpText: `${Math.round(curXp)}/${maxXp}`,
        });
        if (now - lastTickAt >= 95) {
          lastTickAt = now;
          this.sound.playXpTick(pct / 100);
        }
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  private formatParticipantNames(names: string[]): string {
    if (names.length === 0) return "Your Wildling";
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} & ${names[1]}`;
    return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
  }

  private queueDeferredBattleRewards(xpAwards: BattleXpAwardEntry[]) {
    if (!this.battle) return;
    if (!this.battle.deferredPendingMoves) this.battle.deferredPendingMoves = [];
    if (!this.battle.deferredEvolutions) this.battle.deferredEvolutions = [];

    for (const award of xpAwards) {
      if (award.pendingMovesToLearn.length > 0) {
        const existing = this.battle.deferredPendingMoves.find(
          (entry) => entry.monsterId === award.monsterId,
        );
        if (existing) {
          for (const mv of award.pendingMovesToLearn) {
            if (!existing.moves.some((m) => m.id === mv.id)) {
              existing.moves.push(mv);
            }
          }
        } else {
          this.battle.deferredPendingMoves.push({
            monsterId: award.monsterId,
            moves: [...award.pendingMovesToLearn],
          });
        }
      }
      if (
        award.pendingEvolution &&
        !this.battle.deferredEvolutions.some(
          (e) => e.monsterId === award.pendingEvolution!.monsterId,
        )
      ) {
        this.battle.deferredEvolutions.push(award.pendingEvolution);
      }
    }
  }

  private async awardAndAnimateKoXp(opts: {
    action: MonsterAction;
    leadId: string;
    preSnapshot: OwnedMonster;
    openingBanner:
      | { title: string; subtitle: string }
      | ((meta: Record<string, unknown> | undefined) => { title: string; subtitle: string });
    openingBeatMs: number;
    waitForContinue: boolean;
    autoAdvanceHoldMs?: number;
    trainerTeamRemaining?: number;
    onActionResolved?: (meta: Record<string, unknown> | undefined) => void;
  }): Promise<{
    completed: boolean;
    meta: Record<string, unknown> | undefined;
    xpAwards: BattleXpAwardEntry[];
  }> {
    if (!this.battle || !this.state) {
      return { completed: false, meta: undefined, xpAwards: [] };
    }

    const res = await this.client.sendAction(this.state, opts.action);
    this.state = res.state;
    if (!this.battle || this.mode !== "battle") {
      return { completed: false, meta: res.meta, xpAwards: [] };
    }

    const postPlayer =
      this.state.monsters.find((m) => m.id === opts.leadId) ?? opts.preSnapshot;
    const partnerName = monsterDisplayName(opts.preSnapshot);
    const rawAwards = Array.isArray(res.meta?.xpAwards)
      ? (res.meta.xpAwards as BattleXpAwardEntry[])
      : [];
    const xpAwards: BattleXpAwardEntry[] =
      rawAwards.length > 0
        ? rawAwards
        : [
            {
              monsterId: opts.leadId,
              xpGain: Number(res.meta?.perMonsterXp ?? 0),
              leveledUp: Boolean(res.meta?.leveledUp),
              oldLevel: Number(res.meta?.oldLevel ?? opts.preSnapshot.level),
              newLevel: Number(res.meta?.newLevel ?? postPlayer.level),
              statGains: (res.meta?.statGains as
                | { maxHp: number; attack: number; defense: number; speed: number }
                | undefined) ?? { maxHp: 0, attack: 0, defense: 0, speed: 0 },
              learnedMoves: (res.meta?.learnedMoves as MonsterMove[] | undefined) ?? [],
              pendingMovesToLearn:
                (res.meta?.pendingMovesToLearn as MonsterMove[] | undefined) ?? [],
              pendingEvolution:
                (res.meta?.pendingEvolution as PendingEvolution | null | undefined) ?? null,
            },
          ];

    this.queueDeferredBattleRewards(xpAwards);

    const activeAward = xpAwards.find((a) => a.monsterId === opts.leadId);
    const leveledUp = Boolean(activeAward?.leveledUp ?? res.meta?.leveledUp);
    const oldLevel = Number(activeAward?.oldLevel ?? opts.preSnapshot.level);
    const newLevel = Number(activeAward?.newLevel ?? postPlayer.level);
    const statGains = activeAward?.statGains ?? {
      maxHp: 0,
      attack: 0,
      defense: 0,
      speed: 0,
    };
    const learnedMoves = xpAwards.flatMap((award) => award.learnedMoves);

    const isSplit = xpAwards.length >= 2;
    const participantNames = xpAwards.map((a) => {
      const mon = this.state?.monsters.find((m) => m.id === a.monsterId);
      return mon ? monsterDisplayName(mon) : partnerName;
    });
    const xpHeadline = `${partnerName} gained ${activeAward?.xpGain ?? 0} XP!`;
    const teammateXp = xpAwards.flatMap((award, i) => award.monsterId === opts.leadId
      ? []
      : [`${participantNames[i]} also got ${award.xpGain} XP!`]).join(" ");

    const moveCheers = xpAwards.flatMap((award, i) => award.learnedMoves.length
      ? [`${participantNames[i]} learned ${this.formatParticipantNames(award.learnedMoves.map(m => m.name))}!`]
      : []);
    const offFieldNotes = xpAwards.flatMap((award, i) =>
      award.monsterId !== opts.leadId && award.leveledUp
        ? [`${participantNames[i]} grew to Lv. ${award.newLevel}!`]
        : []);
    const offFieldSummary = [teammateXp, ...offFieldNotes].filter(Boolean).join(" ");
    const splitSummary = `${xpHeadline} ${offFieldSummary}`.trim();

    opts.onActionResolved?.(res.meta);

    const trainerCtx = this.battle.trainer;
    const trainerName = trainerCtx
      ? resolveTrainerName(trainerCtx.def, this.state.gender)
      : undefined;
    const trainerPortraitId = trainerCtx
      ? resolveTrainerPortrait(trainerCtx.def, this.state.gender)
      : undefined;
    const opening =
      typeof opts.openingBanner === "function"
        ? opts.openingBanner(res.meta)
        : opts.openingBanner;

    // Render Battle HUD with pre-XP state so the XP bar starts at the exact old value!
    this.ui.renderBattleHud({
      player: opts.preSnapshot,
      wildSpeciesId: this.battle.wild.spec.speciesId,
      wildCaughtBefore:
        !trainerCtx && this.hasCaughtSpecies(this.battle.wild.spec.speciesId),
      wildLevel: this.battle.wild.spec.level,
      wildHp: 0,
      wildMaxHp: this.battle.wildMaxHp,
      orbs: this.state.orbs,
      tonicStock: tonicCount(this.state),
      streak: this.battle.streak,
      catchPercent: 0,
      busy: true,
      party: getPartyMonsters(this.state),
      statusText: "",
      trainerName,
      trainerPortraitId,
      trainerTeamTotal: trainerCtx?.team.length,
      trainerTeamRemaining:
        opts.trainerTeamRemaining ??
        (trainerCtx ? trainerCtx.team.length - trainerCtx.teamIndex : undefined),
      canCatch: !trainerCtx,
      canRun: !trainerCtx,
      victoryBanner: opening,
    });

    await this.waitMs(opts.openingBeatMs);
    if (!this.battle || this.mode !== "battle") {
      return { completed: false, meta: res.meta, xpAwards };
    }

    // Classic slow real-time XP bar fill beat!
    this.ui.setBattleVictoryBanner({
      title: xpHeadline,
      subtitle: isSplit ? teammateXp : "Watching EXP grow...",
    });

    let displayLevel = oldLevel;
    let displayHp = opts.preSnapshot.hp;
    let displayMaxHp = opts.preSnapshot.maxHp;

    const fillSegments = buildXpFillSegments(
      oldLevel,
      opts.preSnapshot.xp,
      newLevel,
      postPlayer.xp,
    );

    // Animate at a single constant speed across all segments (fixed total fill time)
    for (const seg of fillSegments) {
      await this.animateBattleXpSegment(seg.fromXp, seg.toXp, seg.maxXp, seg.durationMs);
      if (!this.battle || this.mode !== "battle") {
        return { completed: false, meta: res.meta, xpAwards };
      }
      if (!seg.triggersLevelUp) continue;

      // Brief golden flash at 100% full before popping the level-up!
      this.ui.updateBattleXpBar({
        xpPct: 100,
        xpText: `${seg.maxXp}/${seg.maxXp}`,
        levelFlash: true,
      });
      await this.waitMs(240);
      if (!this.battle || this.mode !== "battle") {
        return { completed: false, meta: res.meta, xpAwards };
      }

      displayLevel += 1;
      const nextStats = monsterStatsForLevel(opts.preSnapshot.speciesId, displayLevel);
      const hpDelta = Math.max(4, nextStats.maxHp - displayMaxHp);
      displayMaxHp = nextStats.maxHp;
      displayHp = Math.min(displayMaxHp, displayHp + hpDelta);

      this.sound.playLevelUp();
      this.partner?.playAction("cheer");
      this.tamer?.playAction("cheer");
      this.vfx.spawnHealBurst(this.partnerPos);

      this.ui.updateBattleXpBar({
        xpPct: 100,
        xpText: "LV UP!",
        level: displayLevel,
        hp: displayHp,
        maxHp: displayMaxHp,
        levelFlash: true,
        pulseCard: true,
      });
      this.ui.setBattleVictoryBanner({
        title: `${partnerName} grew to Lv. ${displayLevel}!`,
        subtitle: isSplit ? splitSummary : `${partnerName} is getting stronger!`,
        statGains,
      });

      await this.waitMs(1100);
      if (!this.battle || this.mode !== "battle") {
        return { completed: false, meta: res.meta, xpAwards };
      }

      // Reset bar to 0% cleanly before continuing overflow XP at the exact same speed
      const nextCap = monsterXpForNextLevel(displayLevel);
      this.ui.updateBattleXpBar({
        xpPct: 0,
        xpText: `0/${nextCap}`,
        levelFlash: false,
      });
      await this.waitMs(140);
    }

    const finalNextXp = monsterXpForNextLevel(postPlayer.level);
    this.ui.updateBattleXpBar({
      xpPct: Math.min(100, (postPlayer.xp / Math.max(1, finalNextXp)) * 100),
      xpText: `${postPlayer.xp}/${finalNextXp}`,
      level: postPlayer.level,
      hp: postPlayer.hp,
      maxHp: postPlayer.maxHp,
    });

    await this.waitMs(320);
    if (!this.battle || this.mode !== "battle") {
      return { completed: false, meta: res.meta, xpAwards };
    }

    const buildSummaryBanner = (onContinue?: () => void): BattleVictoryBanner => {
      const canContinue = Boolean(onContinue);
      if (learnedMoves.length > 0) {
        const sub = isSplit
          ? splitSummary
          : `Lv. ${postPlayer.level} · ${postPlayer.xp}/${finalNextXp} XP`;
        return {
          title: moveCheers.join(" "),
          subtitle: sub,
          statGains: leveledUp ? statGains : undefined,
          learnedMoves,
          canContinue,
          onContinue,
        };
      }
      if (leveledUp) {
        const sub = isSplit
          ? splitSummary
          : `${postPlayer.xp}/${finalNextXp} XP to Lv. ${postPlayer.level + 1}`;
        return {
          title: `${partnerName} grew to Lv. ${postPlayer.level}!`,
          subtitle: sub,
          statGains,
          canContinue,
          onContinue,
        };
      }
      return {
        title: xpHeadline,
        subtitle:
          offFieldSummary ||
          `${postPlayer.xp}/${finalNextXp} XP to Lv. ${postPlayer.level + 1}`,
        canContinue,
        onContinue,
      };
    };

    if (learnedMoves.length > 0) {
      this.partner?.playAction("cheer");
      this.sound.playMathCorrect(4);
    } else if (!leveledUp && offFieldNotes.length) {
      this.sound.playLevelUp();
    }

    const hasMultiParticipant =
      "participantIds" in opts.action &&
      Array.isArray(opts.action.participantIds) &&
      opts.action.participantIds.length >= 2;
    if (opts.waitForContinue || hasMultiParticipant || learnedMoves.length > 0) {
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          this.battleVictoryContinue = null;
          resolve();
        };
        this.battleVictoryContinue = finish;
        this.ui.setBattleVictoryBanner(buildSummaryBanner(finish));
      });
    } else {
      this.ui.setBattleVictoryBanner(buildSummaryBanner());
      await this.waitMs(opts.autoAdvanceHoldMs ?? 1250);
      if (!this.battle || this.mode !== "battle") {
        return { completed: false, meta: res.meta, xpAwards };
      }
    }

    return { completed: true, meta: res.meta, xpAwards };
  }

  private async sendOutNextTrainerMember(
    tr: TrainerBattleContext,
    trainerName: string,
    spawnPos: THREE.Vector3,
    spawnYaw: number,
  ) {
    if (!this.battle || !this.state || this.mode !== "battle") return;
    tr.teamIndex += 1;
    const nextMember = tr.team[tr.teamIndex];
    const nextSp = MONSTER_SPECIES[nextMember.speciesId];

    if (this.trainerBattleActor) {
      this.scene.remove(this.trainerBattleActor.anchor);
      this.trainerBattleActor.dispose();
      this.trainerBattleActor = null;
    }
    const nextActor = await createCreatureActor(nextSp.modelPath, {
      rigKind: nextSp.rigKind,
      targetHeight: this.wildlingTargetHeight(nextMember.speciesId, "world"),
      position: spawnPos,
      yaw: spawnYaw,
      eyeLightHex: nextSp.accentHex,
      mass: massForSpecies(nextMember.speciesId),
    });
    nextActor.setMood(this.world.getMood());
    this.scene.add(nextActor.anchor);
    this.trainerBattleActor = nextActor;
    this.applyBattleStance(nextActor, spawnPos, spawnYaw);
    this.vfx.spawnHealBurst(spawnPos);
    this.sound.playBattleStart();

    const nextStats = monsterStatsForLevel(nextMember.speciesId, nextMember.level);
    this.battle.wild = {
      spec: {
        id: `trainer-${tr.def.id}-${tr.teamIndex}`,
        speciesId: nextMember.speciesId,
        level: nextMember.level,
        homeX: spawnPos.x,
        homeZ: spawnPos.z,
        roamRadius: 0,
      },
      actor: nextActor,
      pos: spawnPos,
      yaw: spawnYaw,
      target: spawnPos.clone(),
      waitTimer: 0,
      active: true,
      respawnTimer: 0,
      reactCooldown: 0,
      wasNearTamer: false,
    };
    this.battle.wildHp = nextStats.maxHp;
    this.battle.wildMaxHp = nextStats.maxHp;
    this.battle.busy = false;
    this.battle.statusText = `${trainerName} sent out ${nextSp.name} (Lv. ${nextMember.level})!`;
    this.ui.resetBattleHpGhosts();
    this.renderBattleHud();
  }

  private async promptPreSendoutSwitch(
    trainerName: string,
    nextMember: TrainerTeamMember,
  ): Promise<void> {
    const activeBattle = this.battle;
    if (!activeBattle || !this.state || this.mode !== "battle") return;

    const party = getPartyMonsters(this.state);
    const aliveAlternates = party.filter(
      (m) => m.id !== activeBattle.playerMonsterId && m.hp > 0,
    );
    if (aliveAlternates.length === 0) return;

    const currentActive =
      party.find((m) => m.id === activeBattle.playerMonsterId) ?? this.getBattlePlayer();
    const currentActiveName = currentActive
      ? monsterDisplayName(currentActive)
      : "Wildling";
    const nextSp = MONSTER_SPECIES[nextMember.speciesId];

    const pickedId = await new Promise<string | null>((resolve) => {
      let resolved = false;
      const finish = (id: string | null) => {
        if (resolved) return;
        resolved = true;
        resolve(id);
      };

      this.ui.setBattleVictoryBanner({
        title: `${trainerName} is about to send out ${nextSp.name} (Lv. ${nextMember.level})!`,
        subtitle: "Do you want to switch Wildlings?",
        actions: [
          {
            label: "Switch Wildling",
            primary: true,
            onClick: () => {
              if (!this.state || this.battle !== activeBattle) {
                finish(null);
                return;
              }
              this.sound.playUiPop(1.05);
              this.ui.showPartyMenu(this.state, {
                mode: "battle",
                activeBattleId: activeBattle.playerMonsterId,
                mustChoose: false,
                freeSwitch: true,
                onBattlePick: (monsterId) => finish(monsterId),
                onClose: () => finish(null),
              });
            },
          },
          {
            label: `Keep ${currentActiveName}`,
            onClick: () => {
              this.sound.playUiPop(0.95);
              finish(null);
            },
          },
        ],
      });
    });

    if (this.battle !== activeBattle || !this.state || this.mode !== "battle") return;
    if (!pickedId || pickedId === activeBattle.playerMonsterId) return;

    const incoming = getPartyMonsters(this.state).find((m) => m.id === pickedId);
    if (!incoming || incoming.hp <= 0) return;

    // Free Shift switch: swap active Wildling & 3D actor without spending a turn or taking a counterattack!
    activeBattle.playerMonsterId = pickedId;
    activeBattle.playerAtkStage = 0;
    activeBattle.playerDefStage = 0;
    activeBattle.playerStatus = undefined;
    activeBattle.quickGuard = false;

    this.ui.setBattleVictoryBanner({
      title: `Go, ${monsterDisplayName(incoming)}!`,
      subtitle: `${trainerName} is sending out ${nextSp.name} next!`,
    });

    await this.ensureLeadPartnerActor(pickedId);
    if (this.battle !== activeBattle || this.mode !== "battle") return;
    if (this.partner) {
      this.partner.resetFaint();
      this.applyBattleStance(this.partner, this.partnerPos, this.partnerYaw);
      this.partner.playAction("cheer");
    }
    this.vfx.spawnHealBurst(this.partnerPos);
    await this.waitMs(650);
  }

  private async handleBattleVictory() {
    if (!this.battle || !this.state) return;
    const activeBattle = this.battle;
    const wild = this.battle.wild;
    const wildSp = MONSTER_SPECIES[wild.spec.speciesId];
    const wildHeavy = massForSpecies(wild.spec.speciesId) >= 1.6;
    const parsedWildHex = Number.parseInt(wildSp.accentHex.replace("#", ""), 16);
    const wildColorHex = Number.isFinite(parsedWildHex) ? parsedWildHex : undefined;
    const leadId = this.battle.playerMonsterId;
    const prePlayer = this.state.monsters.find((m) => m.id === leadId) ?? this.getBattlePlayer();
    if (!prePlayer) return;

    const participantIds = Array.from(
      new Set([...(this.battle.participants ?? []), leadId]),
    );

    // Multi-Wildling Trainer Battle: award KO XP immediately, then send out trainer's next Wildling!
    if (this.battle.trainer) {
      const tr = this.battle.trainer;
      const trainerName = resolveTrainerName(tr.def, this.state.gender);
      if (tr.teamIndex + 1 < tr.team.length) {
        const defeatedMember = tr.team[tr.teamIndex];
        const partyHp = Object.fromEntries(this.state.monsters.map((m) => [m.id, m.hp]));
        const remainingCount = tr.team.length - (tr.teamIndex + 1);

        this.battle.busy = true;
        this.battle.wildHp = 0;
        await this.playActorKo(wild.actor, wild.pos, {
          isPlayer: false,
          heavy: wildHeavy,
          colorHex: wildColorHex,
        });
        if (this.battle !== activeBattle || !this.state || this.mode !== "battle") {
          return;
        }
        wild.actor.anchor.visible = false;

        const midResult = await this.awardAndAnimateKoXp({
          action: {
            type: "award_battle_xp",
            leadMonsterId: leadId,
            participantIds,
            opponent: { speciesId: defeatedMember.speciesId, level: defeatedMember.level },
            partyHp,
          },
          leadId,
          preSnapshot: { ...prePlayer },
          openingBanner: {
            title: `${trainerName}'s ${wildSp.name} was knocked out!`,
            subtitle: `${trainerName} has ${remainingCount} Wildling${remainingCount === 1 ? "" : "s"} left!`,
          },
          openingBeatMs: 750,
          waitForContinue: false,
          autoAdvanceHoldMs: 1250,
          trainerTeamRemaining: remainingCount,
          onActionResolved: () => {
            this.triggerVictoryCheer(this.partner, this.partnerPos, {
              withBurst: true,
            });
          },
        });
        if (!midResult.completed || !this.battle || !this.state || this.mode !== "battle") {
          return;
        }

        // Classic Shift prompt: offer a free switch before the trainer sends out their next Wildling!
        const upcomingMember = tr.team[tr.teamIndex + 1];
        if (upcomingMember) {
          await this.promptPreSendoutSwitch(trainerName, upcomingMember);
          if (!this.battle || !this.state || this.mode !== "battle") return;
        }

        // Reset battle participants to the currently active Wildling (including any free Shift switch)!
        this.battle.participants = new Set([this.battle.playerMonsterId]);
        this.battle.wildAtkStage = 0;
        this.battle.wildDefStage = 0;
        this.battle.wildStatus = undefined;
        this.battle.quickGuard = false;

        await this.sendOutNextTrainerMember(tr, trainerName, wild.pos.clone(), wild.yaw);
        return;
      }
    }

    const preSnapshot: OwnedMonster = { ...prePlayer };
    const partnerName = monsterDisplayName(preSnapshot);
    const trainerCtx = this.battle.trainer;
    const trainerName = trainerCtx
      ? resolveTrainerName(trainerCtx.def, this.state.gender)
      : null;
    const opponent = { speciesId: wild.spec.speciesId, level: wild.spec.level };
    const partyHp = Object.fromEntries(this.state.monsters.map((m) => [m.id, m.hp]));

    this.battle.busy = true;
    this.battle.wildHp = 0;

    // 1. Opponent Wildling faints & recalls cleanly while we stay right in the battle view!
    wild.active = false;
    wild.respawnTimer = wild.spec.site ? 35 + Math.random() * 30 : 26;
    await this.playActorKo(wild.actor, wild.pos, {
      isPlayer: false,
      heavy: wildHeavy,
      colorHex: wildColorHex,
    });
    if (this.battle !== activeBattle || !this.state || this.mode !== "battle") {
      return;
    }
    wild.actor.anchor.visible = false;

    const finalAction: MonsterAction = trainerCtx
      ? {
          type: "defeat_trainer",
          trainerId: trainerCtx.def.id,
          leadMonsterId: leadId,
          participantIds,
          opponent,
          coinReward: trainerCtx.def.rewardCoins,
          badgeId: trainerCtx.def.rewardBadgeId,
          setsFlag: trainerCtx.def.grantsFlag,
          partyHp,
        }
      : {
          type: "battle_victory",
          leadMonsterId: leadId,
          participantIds,
          opponent,
          orbReward: 0,
          partyHp,
        };

    const finalResult = await this.awardAndAnimateKoXp({
      action: finalAction,
      leadId,
      preSnapshot,
      openingBanner: (meta) => {
        const coinsWon = Number(meta?.coinReward ?? 0);
        const earnedBadgeId = (meta?.earnedBadge as string | null | undefined) ?? null;
        const victoryHeadline = trainerName
          ? `${trainerName}'s ${wildSp.name} was knocked out!`
          : `Wild ${wildSp.name} was knocked out!`;
        const rewardNote = trainerName
          ? earnedBadgeId && BADGES[earnedBadgeId as keyof typeof BADGES]
            ? `You defeated ${trainerName}! Earned the ${BADGES[earnedBadgeId as keyof typeof BADGES].name} and +${coinsWon} Coins!`
            : coinsWon > 0
              ? `You defeated ${trainerName}! Won +${coinsWon} Frontier Coins!`
              : `You defeated ${trainerName}!`
          : `${partnerName} won the battle!`;
        const bundle = this.state && this.state.battlesWon % WINS_PER_BUNDLE === 0
          ? " Found a Sun Seed and Spark Dust!" : "";
        return { title: victoryHeadline, subtitle: rewardNote + bundle };
      },
      openingBeatMs: 950,
      waitForContinue: true,
      trainerTeamRemaining: trainerCtx ? 0 : undefined,
      onActionResolved: () => {
        this.triggerVictoryCheer(this.tamer, this.tamerPos, {
          withBurst: true,
          withAudio: !this.partner,
        });
        this.triggerVictoryCheer(this.partner, this.partnerPos, {
          withBurst: true,
        });
        this.sound.setBattleDuck(false);
        this.victoryMusic = true;
        this.syncMusicZone();
        if (this.sound.isMusicMuted()) this.sound.playVictory();
      },
    });
    if (!finalResult.completed) {
      this.victoryMusic = false;
      return;
    }

    const earnedBadgeId =
      (finalResult.meta?.earnedBadge as string | null | undefined) ?? null;
    const queuedPendingMoves = [...(this.battle?.deferredPendingMoves ?? [])];
    const queuedEvolutions = [...(this.battle?.deferredEvolutions ?? [])];
    const defeatedTrainer = trainerCtx;
    if (!defeatedTrainer) this.victoryMusic = false;
    if (defeatedTrainer?.def.role === "rival") await this.playRivalExit("win");

    await this.enterExploreMode();

    // Prompt move replacements for every Wildling that unlocked a 5th+ move during the battle!
    for (const entry of queuedPendingMoves) {
      if (!this.state) break;
      if (entry.moves.length > 0) {
        await this.promptPendingMovesToLearn(entry.monsterId, entry.moves);
      }
    }

    // Trigger evolution ceremonies for every Wildling that crossed its evolution level during the battle!
    for (const evo of queuedEvolutions) {
      if (!this.state) break;
      await this.promptPendingEvolution(evo);
    }

    const finishCelebration = () => {
      this.victoryMusic = false;
      this.syncMusicZone();
    };
    if (!this.state || defeatedTrainer?.def.role === "rival") return finishCelebration();
    // Show post-battle dialogue & celebrate unlocked gates / Badges right after returning to the world!
    if (defeatedTrainer && this.state) {
      const tName = resolveTrainerName(defeatedTrainer.def, this.state.gender);
      const tPortrait = resolveTrainerPortrait(defeatedTrainer.def, this.state.gender);
      const trainerScript = getTrainerStoryScript(defeatedTrainer.def.id, this.state);
      const lines = [...(trainerScript?.victoryLines ?? [defeatedTrainer.def.victoryLine])];
      if (earnedBadgeId && BADGES[earnedBadgeId as keyof typeof BADGES]) {
        const b = BADGES[earnedBadgeId as keyof typeof BADGES];
        if (earnedBadgeId === "badge_starfall") {
          lines.push(
            `You received the ${b.name} and the ${b.wayKeyName}! You are the Chapter One Champion of Starfall Citadel!`,
          );
        } else {
          lines.push(
            `You received the ${b.name} and the ${b.wayKeyName}! Return to Beacon Town and set the ${b.name} into the Grand Compass ring to wake its crystal!`,
          );
        }
      }
      const milestoneId =
        earnedBadgeId === "badge_sunleaf"
          ? "sunleaf_badge"
          : earnedBadgeId === "badge_tidecrest"
            ? "tidecrest_badge"
            : earnedBadgeId === "badge_lantern"
              ? "lantern_badge"
              : earnedBadgeId === "badge_emberstone"
                ? "emberstone_badge"
                : earnedBadgeId === "badge_starfrost"
                  ? "starfrost_badge"
                  : earnedBadgeId === "badge_starfall"
                    ? "starfall_crown"
                    : defeatedTrainer.def.grantsFlag === "r1_mill_cleared"
                      ? "mill_cleared"
                      : defeatedTrainer.def.grantsFlag === "r2_prism_recovered"
                        ? "prism_recovered"
                        : defeatedTrainer.def.grantsFlag === "r4_gorge_cleared"
                          ? "gorge_cleared"
                          : defeatedTrainer.def.grantsFlag === "r5_camp_cleared"
                            ? "ice_camp_cleared"
                            : null;
      const milestone = milestoneId ? getMilestoneDialogue(milestoneId, this.state) : null;
      defeatedTrainer.npc.actor.playEmote("cheer");
      this.ui.showDialogue({
        speaker: tName,
        role: defeatedTrainer.def.title,
        portraitId: tPortrait,
        lines,
        onClose: milestone
          ? () => {
              this.ui.showDialogue({
                speaker: milestone.speaker,
                role: milestone.role ?? "Frontier Field Note",
                portraitId: milestone.portraitId,
                lines: milestone.lines,
                onClose: finishCelebration,
              });
            }
          : finishCelebration,
      });
    }
  }

  private async playRivalExit(outcome: "win" | "loss") {
    const battle = this.battle;
    if (!battle?.trainer || !this.state || battle.trainer.def.role !== "rival") return;
    const { def, npc } = battle.trainer;
    battle.busy = true;
    this.keys.clear();
    // Wins already set this flag with the trainer payout. A loss earns no win or loot.
    if (outcome === "loss" && def.grantsFlag) {
      const result = await this.client.sendAction(this.state, { type: "set_flag", flagId: def.grantsFlag });
      if (this.battle !== battle || this.state?.profileId !== result.state.profileId) return;
      this.state = result.state;
    }
    const script = getTrainerStoryScript(def.id, this.state);
    const speaker = resolveTrainerName(def, this.state.gender);
    const portraitId = resolveTrainerPortrait(def, this.state.gender);
    this.ui.setModeVisibility("rivalExit");
    battle.wild.actor.anchor.visible = false;
    const actor = npc.actor;
    actor.anchor.visible = true;
    actor.setAlert("none");
    actor.setFacing(this.camYaw);
    actor.playEmote("taunt");

    // The battle spot shifts with the approach. Prefer a clear sprint across the shot.
    const start = actor.anchor.position.clone();
    // Battle staging can put a trainer inside a hidden prop. Walk clear first.
    this.world.resolveWorldPosition(start, 0.4);
    const end = start.clone();
    const probe = start.clone();
    let best = 0;
    for (const angle of [0, Math.PI, 0.55, Math.PI - 0.55, -0.55, Math.PI + 0.55]) {
      const dx = Math.cos(this.camYaw + angle), dz = -Math.sin(this.camYaw + angle);
      for (let distance = 0.5; distance <= 10; distance += 0.5) {
        const x = start.x + dx * distance, z = start.z + dz * distance;
        probe.set(x, terrainHeight(x, z), z);
        this.world.resolveWorldPosition(probe, 0.4);
        if (Math.hypot(probe.x - x, probe.z - z) > 0.05) break;
        if (distance > best) {
          best = distance;
          end.copy(probe);
        }
      }
      if (best === 10) break;
    }
    const path = [start, end];
    let waypoint = 0;
    const focus = actor.anchor.position.clone();
    focus.y += 0.55;
    let running = false, dust = 0;
    await new Promise<void>(finish => {
      this.rivalExit = dt => {
        if (!actor.anchor.visible) return; // Hold the shot through the blackout fade.
        this.camLookTarget.lerp(focus, 1 - Math.exp(-8 * dt));
        this.positionOrbitCamera(this.camLookTarget, 5.5, 0.24);
        actor.update(dt, this.elapsed);
        if (!running) return;
        dust -= dt;
        const { done, wpIndex } = this.stepNpcPath(npc, path, waypoint, 8, dt, dust <= 0);
        waypoint = wpIndex;
        if (dust <= 0) dust = 0.12;
        if (done) {
          actor.anchor.visible = false;
          finish();
        }
      };
      this.ui.showDialogue({
        speaker, role: def.title, portraitId, required: true,
        lines: outcome === "win" ? script?.victoryLines ?? [def.victoryLine] : script?.defeatLines ?? [def.defeatLine],
        onClose: () => { running = true; },
      });
    });
  }

  private async handlePlayerFaint() {
    if (!this.battle || !this.state || this.blackoutInProgress) return;
    const activeBattle = this.battle;
    const fainted = this.getBattlePlayer();
    const faintedName = fainted ? monsterDisplayName(fainted) : "Your Wildling";

    activeBattle.busy = true;
    activeBattle.statusText = `${faintedName} was knocked out!`;
    this.renderBattleHud();
    const faintedSp = fainted ? MONSTER_SPECIES[fainted.speciesId] : null;
    const playerHeavy = fainted ? massForSpecies(fainted.speciesId) >= 1.6 : false;
    const parsedPlayerHex = faintedSp
      ? Number.parseInt(faintedSp.accentHex.replace("#", ""), 16)
      : Number.NaN;
    await this.playActorKo(this.partner, this.partnerPos, {
      isPlayer: true,
      heavy: playerHeavy,
      colorHex: Number.isFinite(parsedPlayerHex) ? parsedPlayerHex : undefined,
    });
    if (this.battle !== activeBattle || !this.state || this.mode !== "battle") return;

    const party = getPartyMonsters(this.state);
    const aliveOthers = party.filter(
      (m) => m.id !== activeBattle.playerMonsterId && m.hp > 0,
    );
    if (aliveOthers.length > 0) {
      activeBattle.statusText = "Choose your next Wildling!";
      this.renderBattleHud();
      this.openBattlePartyPicker(true);
      return;
    }

    // Whole party fainted: classic blackout fade back to the nearest Campfire at full HP!
    this.blackoutInProgress = true;
    this.keys.clear();
    this.battle.busy = true;
    const defeatedByTrainerName = this.battle.trainer
      ? resolveTrainerName(this.battle.trainer.def, this.state.gender)
      : null;
    const defeatedByTrainerNpc = this.battle.trainer?.npc ?? null;
    const defeatedByWild = this.battle.wild;
    const defeatedByWildName = MONSTER_SPECIES[defeatedByWild.spec.speciesId].name;
    const camp = this.getActiveCampfire();
    const campName = camp.label;

    const lostToRival = activeBattle.trainer?.def.role === "rival";
    try {
      if (lostToRival) {
        await this.playRivalExit("loss");
        if (this.battle !== activeBattle) return;
      }
      await this.ui.showBlackoutSequence({
        title: "Oh no! All of your Wildlings are out of energy!",
        subtitle: `You hurried back to the ${campName} Campfire to rest and patch everyone up...`,
        onAtBlack: async () => {
          if (!this.state) return;
          const healed = await this.client.sendAction(this.state, { type: "heal_campfire", blackout: true });
          this.state = healed.state;
          if (defeatedByTrainerNpc) {
            defeatedByTrainerNpc.aggroCooldown = defeatedByTrainerNpc.trainer?.guardsRoute ? 0 : 12;
            if (defeatedByTrainerNpc.trainer?.role === "rival") {
              this.stagedRivalNpc = null;
              this.activeRivalAmbush = null;
              defeatedByTrainerNpc.aggroCooldown = 4;
            }
          }
          defeatedByWild.aggroState = "idle";
          defeatedByWild.aggroTimer = 0;
          defeatedByWild.aggroCooldown = 14;
          this.tamerPos.set(camp.x, terrainHeight(camp.x, camp.z - 2.2), camp.z - 2.2);
          this.partnerPos.set(
            camp.x + 1.5,
            terrainHeight(camp.x + 1.5, camp.z - 2.0),
            camp.z - 2.0,
          );
          this.tamerYaw = Math.atan2(camp.x - this.tamerPos.x, camp.z - this.tamerPos.z);
          this.partnerYaw = this.tamerYaw;
          await this.enterExploreMode();
          if (this.tamer) {
            this.tamer.anchor.position.copy(this.tamerPos);
            this.tamer.anchor.rotation.y = this.tamerYaw;
          }
          if (this.partner) {
            this.partner.anchor.position.copy(this.partnerPos);
            this.partner.anchor.rotation.y = this.partnerYaw;
          }
          this.exploreCamTransition = null;
          this.camYaw = this.tamerYaw + Math.PI;
          this.camPitch = 0.34;
          this.camDist = 9.0;
          this.camClearDist = 9.0;
          this.camSnapClear = true;
          this.camLookTarget.set(this.tamerPos.x, this.tamerPos.y + 1.35, this.tamerPos.z);
          this.beginFieldVisit(true);
        },
      });

      this.vfx.spawnHealBurst(this.tamerPos);
      this.sound.playHeal();

      const recoveryTip = lostToRival
        ? `${defeatedByTrainerName} ran ahead. Your team is ready to hit the trail!`
        : defeatedByTrainerName
          ? `${defeatedByTrainerName} was tough! Try catching another Wildling or training in the tall grass to level up before your rematch.`
          : `Wild ${defeatedByWildName} packed a punch! Train up your team or bring a Wildling with a type advantage before heading back out.`;

      this.ui.showDialogue({
        speaker: "Campfire Rest",
        role: "Explorer Recovery",
        lines: [
          `You made it safely back to the ${campName} Campfire! Everyone rested by the warm embers and is back to full HP.`,
          recoveryTip,
        ],
      });
    } finally {
      this.blackoutInProgress = false;
    }
  }

  private async fleeBattle() {
    if (!this.battle || !this.state) return;
    if (this.battle.tutorialLock) return;
    const partyHp = Object.fromEntries(this.state.monsters.map((m) => [m.id, m.hp]));
    const res = await this.client.sendAction(this.state, {
      type: "sync_hp",
      partyHp,
    });
    this.state = res.state;
    // Give fled wildlings a generous cooldown so territorial species do not immediately re-charge!
    this.battle.wild.aggroState = "idle";
    this.battle.wild.aggroTimer = 0;
    this.battle.wild.aggroCooldown = 18;
    this.battle.wild.fled = true;
    this.tamerPos.copy(this.battle.savedTamerPos);
    this.partnerPos.copy(this.battle.savedPartnerPos);
    this.ui.toast("Got away safely!");
    await this.enterExploreMode();
  }

  /** Zero-penalty tactical retreat from battle straight into Professor Ares's Workshop,
   *  returning the explorer to their exact overworld spot once Workshop closes. */
  private async tacticalRetreatToWorkshop(topicId: string) {
    if (!this.state) return;
    if (this.battle) {
      const partyHp = Object.fromEntries(this.state.monsters.map((m) => [m.id, m.hp]));
      try {
        const res = await this.client.sendAction(this.state, {
          type: "sync_hp",
          partyHp,
        });
        this.state = res.state;
      } catch {
        /* non-fatal */
      }
      if (!this.battle) {
        await this.enterWorkshop(topicId);
        return;
      }
      this.battle.wild.aggroState = "idle";
      this.battle.wild.aggroTimer = 0;
      this.battle.wild.aggroCooldown = 20;
      this.battle.wild.fled = true;
      this.tamerPos.copy(this.battle.savedTamerPos);
      this.partnerPos.copy(this.battle.savedPartnerPos);
      await this.enterExploreMode();
    }
    this.ui.toast("Tactical retreat! Stepping into Professor Ares's Field Workshop.", 2800);
    await this.enterWorkshop(topicId);
  }

  // ---- 3D Slate-Studio Bestiary ----

  private async openBestiary() {
    if (!this.state) return;
    if (this.mode === "explore") {
      this.savedExploreCam = this.exploreCamTransition
        ? {
            yaw: this.exploreCamTransition.targetYaw,
            pitch: this.exploreCamTransition.targetPitch,
            dist: this.exploreCamTransition.targetDist,
          }
        : {
            yaw: this.camYaw,
            pitch: this.camPitch,
            dist: this.camDist,
          };
      this.exploreCamTransition = null;
    }
    this.mode = "bestiary";
    this.syncStudioBounceLight();
    this.setOverworldActorsVisible(false);
    this.applyMood("slateStudio");
    this.camYaw = 0.42;
    this.camPitch = 0.2;
    this.camDist = 4.3;

    const first = getPartyMonsters(this.state)[0] ?? this.state.monsters[0];
    if (first) await this.showBestiaryActor(first);
    this.ui.showBestiary(this.state, first);
  }

  private async showBestiaryActor(mon: OwnedMonster) {
    if (this.bestiaryActor && this.bestiarySpeciesId === mon.speciesId) return;
    this.clearBestiaryActor();
    const sp = MONSTER_SPECIES[mon.speciesId];
    this.bestiaryActor = await createCreatureActor(sp.modelPath, {
      rigKind: sp.rigKind,
      targetHeight: this.wildlingTargetHeight(mon.speciesId, "bestiary"),
      position: new THREE.Vector3(0, 0, 0),
      yaw: 0,
      eyeLightHex: sp.accentHex,
    });
    this.bestiaryActor.setMood(this.world.getMood());
    this.bestiarySpeciesId = mon.speciesId;
    this.scene.add(this.bestiaryActor.anchor);
  }

  private clearBestiaryActor() {
    if (this.bestiaryActor) {
      this.scene.remove(this.bestiaryActor.anchor);
      this.bestiaryActor.dispose();
      this.bestiaryActor = null;
      this.bestiarySpeciesId = null;
    }
  }

  private async handleBestiaryAction(
    kind: "cast" | "cheer" | "rename" | "makeLead" | "feedBerry",
    mon: OwnedMonster,
    value?: string,
  ) {
    if (!this.state) return;
    if (kind === "cast") {
      const moves = getMonsterMoves(mon.speciesId, mon.level);
      const signature = moves.find((m) => m.element !== "normal") ?? moves[moves.length - 1];
      this.sound.playSpellCharge(signature.vfx);
      this.bestiaryActor?.playAction("cast");
      return;
    }
    if (kind === "cheer") {
      this.sound.playUiPop(1.25);
      this.bestiaryActor?.playAction("cheer");
      return;
    }
    if (kind === "rename") {
      const res = await this.client.sendAction(this.state, {
        type: "nickname",
        monsterId: mon.id,
        nickname: value ?? "",
      });
      this.state = res.state;
      const updated = this.state.monsters.find((m) => m.id === mon.id) ?? mon;
      this.ui.showBestiary(this.state, updated);
      this.ui.toast(`Renamed to ${monsterDisplayName(updated)}!`);
      return;
    }
    if (kind === "makeLead") {
      if (!mon.inParty && !this.canManageRoster()) {
        this.ui.toast("Visit town or a campfire to change your party.");
        return;
      }
      const res = await this.client.sendAction(this.state, {
        type: "set_lead",
        monsterId: mon.id,
      });
      this.state = res.state;
      await this.ensureLeadPartnerActor();
      const updated = this.state.monsters.find((m) => m.id === mon.id) ?? mon;
      this.ui.showBestiary(this.state, updated);
      this.ui.toast(`${monsterDisplayName(updated)} is now your lead partner!`);
      return;
    }
    if (kind === "feedBerry") {
      const expectedXp = xpBerryAmount(mon.level);
      const res = await this.client.sendAction(this.state, {
        type: "use_berry",
        monsterId: mon.id,
      });
      this.state = res.state;
      this.bestiaryActor?.playAction("cheer");
      this.sound.playHeal();
      const updated = this.state.monsters.find((m) => m.id === mon.id) ?? mon;
      const pendingMoves =
        (res.meta?.pendingMovesToLearn as MonsterMove[] | undefined) ?? [];
      const pendingEvo =
        (res.meta?.pendingEvolution as PendingEvolution | null | undefined) ?? null;
      this.ui.showBestiary(this.state, updated);
      const learned = (res.meta?.learnedMoves as MonsterMove[] | undefined) ?? [];
      if (learned.length) {
        this.sound.playLevelUp();
        await this.ui.showLearnedMoves(updated, learned);
      } else {
        const gainedXp = Number(res.meta?.xpGain ?? expectedXp);
        this.ui.toast(res.meta?.leveledUp
          ? `${monsterDisplayName(updated)} leveled up to Lv ${updated.level}!`
          : `Yum! ${monsterDisplayName(updated)} gained +${gainedXp} XP!`);
      }
      if (pendingMoves.length > 0 && this.state) {
        await this.promptPendingMovesToLearn(updated.id, pendingMoves);
      }
      if (pendingEvo && this.state) {
        await this.promptPendingEvolution(pendingEvo);
        if (this.mode === "bestiary" && this.state) {
          const postEvo = this.state.monsters.find((m) => m.id === mon.id) ?? updated;
          await this.showBestiaryActor(postEvo);
          this.ui.showBestiary(this.state, postEvo);
        }
      }
    }
  }

  private closeBestiary() {
    this.clearBestiaryActor();
    void this.enterExploreMode();
  }

  // ---- Professor Ares's 3D Field Workshop ----

  private disposeWorkshopRoom() {
    this.workshopSessionSeq += 1;
    this.ui.closeWorkshop();
    if (this.workshopRoom) {
      this.scene.remove(this.workshopRoom.group);
      this.workshopRoom.dispose();
      this.workshopRoom = null;
    }
  }

  private async schedulePostBattleWorkshopCheck(profileId: string) {
    const seq = ++this.workshopInviteCheckSeq;
    await new Promise((r) => window.setTimeout(r, 900));
    if (
      this.disposed ||
      seq !== this.workshopInviteCheckSeq ||
      this.mode !== "explore" ||
      this.placementActive ||
      !this.state ||
      this.state.profileId !== profileId ||
      this.ui.isDialogueOpen() ||
      this.ui.isMathGateOpen() ||
      this.ui.isAnyOverlayOpen()
    ) {
      return;
    }

    const check = await this.client.checkWorkshop(profileId);
    if (
      this.disposed ||
      seq !== this.workshopInviteCheckSeq ||
      this.mode !== "explore" ||
      !this.state ||
      this.state.profileId !== profileId ||
      this.ui.isDialogueOpen() ||
      this.ui.isMathGateOpen() ||
      this.ui.isAnyOverlayOpen()
    ) {
      return;
    }
    if (!check.shouldInvite || !check.recommendedTopic) return;

    const topic = check.recommendedTopic;
    const lead = getPartyMonsters(this.state)[0] ?? this.state.monsters[0];
    const partnerName = lead ? monsterDisplayName(lead) : "your partner";
    this.keys.clear();
    this.sound.playUiPop(1.16);
    this.ui.showDialogue({
      speaker: "Professor Ares",
      role: "Field Comms",
      portraitId: "prof_ares",
      lines: [
        `Explorer! Quick stop back at Beacon Town. I found a great Field Guide trick for ${topic.kidLabel} that will make ${partnerName} even stronger! Want to hop into the Field Workshop?`,
      ],
      actions: [
        {
          label: "Head to Survey Hall!",
          variant: "emerald",
          onClick: () => {
            void this.enterWorkshop(topic.topicId, topic.kidLabel);
          },
        },
        {
          label: "Maybe later",
          variant: "secondary",
          onClick: () => {
            void this.client.dismissWorkshop(profileId, topic.topicId);
          },
        },
      ],
    });
  }

  private async openWorkshopTopicPicker() {
    if (!this.state || this.mode !== "explore") return;
    this.keys.clear();
    this.sound.playUiPop(1.06);
    const check = await this.client.checkWorkshop(this.state.profileId);
    if (this.disposed || this.mode !== "explore" || !this.state) return;
    this.ui.showWorkshopTopicPicker({
      topics: check.topics,
      onSelectTopic: (topicId) => {
        const picked = check.topics.find((t) => t.topicId === topicId);
        void this.enterWorkshop(topicId, picked?.kidLabel);
      },
    });
  }

  private async enterWorkshop(topicId: string, topicLabelHint?: string) {
    if (!this.state || this.placementActive || this.mode === "battle" || this.mode === "evolution") {
      return;
    }
    const profileId = this.state.profileId;
    const lead = getPartyMonsters(this.state)[0] ?? this.state.monsters[0];
    const partnerSpeciesId = lead?.speciesId;

    if (this.mode === "explore") {
      this.savedExploreCam = this.exploreCamTransition
        ? {
            yaw: this.exploreCamTransition.targetYaw,
            pitch: this.exploreCamTransition.targetPitch,
            dist: this.exploreCamTransition.targetDist,
          }
        : {
            yaw: this.camYaw,
            pitch: this.camPitch,
            dist: this.camDist,
          };
      this.exploreCamTransition = null;
    }

    this.keys.clear();
    this.ui.closeAllPopups();
    this.disposeWorkshopRoom();

    const seq = ++this.workshopSessionSeq;
    this.mode = "workshop";
    this.syncReverbZone(true);
    this.syncStudioBounceLight();
    this.setOverworldActorsVisible(false);
    this.applyMood("slateStudio");
    this.world.studioStageGroup.visible = false;
    this.scene.background = new THREE.Color(0x261a12);
    if (this.scene.fog && "color" in this.scene.fog) {
      this.scene.fog.color.setHex(0x261a12);
      if ("density" in this.scene.fog) {
        (this.scene.fog as THREE.FogExp2).density = 0.0022;
      }
    }

    const isConceptMode = Boolean(
      this.state.curriculumId && this.state.curriculumId !== MATH_CURRICULUM_ID,
    );
    const room = new WorkshopRoom();
    this.workshopRoom = room;
    this.scene.add(room.group);
    await room.init();
    if (this.disposed || seq !== this.workshopSessionSeq) return;
    room.setConceptMode(isConceptMode);

    let round = 1;
    const allYouDoResults: WorkshopYouDoResult[] = [];
    while (!this.disposed && seq === this.workshopSessionSeq) {
      this.ui.showWorkshopLoading(
        topicLabelHint ?? "Field Workshop",
        () => void this.exitWorkshop(),
        { conceptMode: isConceptMode },
      );
      room.setChalkboard(
        topicLabelHint ?? "Field Workshop",
        isConceptMode ? "Field Atlas Study" : "Getting Ready...",
        "With Professor Ares",
      );

      let lesson;
      try {
        lesson = await this.client.fetchWorkshopLesson({
          profileId,
          topicId,
          round,
          partnerSpeciesId,
        });
      } catch {
        if (this.disposed || seq !== this.workshopSessionSeq) return;
        this.ui.toast(
          "Professor Ares's chalkboard is still warming up. Try the Field Workshop again in a moment!",
          3600,
        );
        await this.exitWorkshop();
        return;
      }

      if (this.disposed || seq !== this.workshopSessionSeq) return;
      topicLabelHint = lesson.topicLabel;
      room.playWave();
      this.sound.playUiPop(1.1);

      let extraWeDoStep = 0;
      const outcome = await this.ui.runWorkshopLesson({
        lesson,
        round,
        curriculumId: this.state?.curriculumId,
        onSceneCue: (cue) => room.applySceneCue(cue, partnerSpeciesId),
        onChalkboard: (title, eq, sub) => room.setChalkboard(title, eq, sub),
        onVisual: (visual) => room.setVisual(visual),
        onStepMiss: (req) => this.client.fetchWorkshopCoach(req),
        onGradeFreeText: (req) => this.client.gradeConceptAnswer(req),
        onYouDoComplete: (results) => {
          allYouDoResults.push(...results);
        },
        onFetchExtraWeDo: async (usedPrompts) => {
          // Advance by +2 so mixed add/sub topics stay on the exact same operation parity!
          extraWeDoStep += 1;
          const extraRound = ((round - 1 + extraWeDoStep * 2) % 18) + 1;
          const fresh = await this.client.fetchWorkshopLesson({
            profileId,
            topicId,
            round: extraRound,
            partnerSpeciesId,
          });
          const used = new Set(usedPrompts);
          return fresh.weDo.find((w) => !used.has(w.problemPrompt)) ?? fresh.weDo[0] ?? null;
        },
        onCheer: () => room.playCheer(),
        onSpeak: (text) => this.client.speakText(text),
        onStopSpeech: () => this.client.stopSpeech(),
        onCorrectSfx: () => this.sound.playMathCorrect(2),
        onWrongSfx: () => this.sound.playMathWrong(),
        onUiPop: () => this.sound.playUiPop(1.08),
      });

      if (this.disposed || seq !== this.workshopSessionSeq) return;
      if (outcome === "exited") {
        await this.exitWorkshop();
        return;
      }

      if (outcome === "needs_reteach") {
        room.setChalkboard(lesson.topicLabel, "Let's Take It Slow!", lesson.strategyName);
        room.playWave();
        const reteachLine =
          "This one can feel a little tricky at first, and that's totally okay! Want me to show you the trick again from the start, or take a break for now?";
        if (this.client.shouldAutoSpeak()) {
          void this.client.speakText(reteachLine);
        }
        const reteachDecision = await new Promise<"restart" | "break">((resolve) => {
          this.ui.showDialogue({
            speaker: "Professor Ares",
            role: "Field Workshop",
            portraitId: "prof_ares",
            lines: [reteachLine],
            actions: [
              {
                label: "Show me the trick again!",
                variant: "emerald",
                onClick: () => resolve("restart"),
              },
              {
                label: "Take a break for now",
                variant: "teal",
                onClick: () => resolve("break"),
              },
            ],
          });
        });

        if (this.disposed || seq !== this.workshopSessionSeq) return;
        if (reteachDecision === "restart") {
          // +2 keeps the exact same operation parity so she re-teaches the trick they struggled with!
          round = ((round - 1 + 2) % 18) + 1;
          this.sound.playUiPop(1.1);
          continue;
        }
        this.ui.toast(
          "Good call taking a breather! Come back to Survey Hall anytime.",
          3600,
        );
        await this.exitWorkshop();
        return;
      }

      // Completed I Do -> We Do -> You Do! Ask if they feel ready or want a fresh round!
      room.setChalkboard(lesson.topicLabel, "Awesome Work!", lesson.strategyName);
      room.playCheer();
      this.sound.playLevelUp();

      const repeatDecision = await new Promise<"done" | "again">((resolve) => {
        this.ui.showDialogue({
          speaker: "Professor Ares",
          role: "Field Workshop",
          portraitId: "prof_ares",
          lines: [
            lesson.closingPrompt ||
              `Nice work, Explorer! Do you think you have ${lesson.topicLabel} down, or do you want to do it again?`,
          ],
          actions: [
            {
              label: "I've got it!",
              variant: "emerald",
              onClick: () => resolve("done"),
            },
            {
              label: "Let's do it again!",
              variant: "teal",
              onClick: () => resolve("again"),
            },
          ],
        });
      });

      if (this.disposed || seq !== this.workshopSessionSeq) return;
      if (repeatDecision === "again") {
        round += 1;
        this.sound.playUiPop(1.14);
        continue;
      }

      await this.finishWorkshopWithReward(profileId, topicId, round, allYouDoResults);
      await this.exitWorkshop();
      return;
    }
  }

  private async finishWorkshopWithReward(
    profileId: string,
    topicId: string,
    roundsCompleted: number,
    youDoResults?: WorkshopYouDoResult[],
  ) {
    if (!this.state || this.state.profileId !== profileId) return;
    const prevBerries = this.state.xpBerries;
    const prevOrbs = this.state.orbs;

    const completed = await this.client.completeWorkshop(
      profileId,
      topicId,
      roundsCompleted,
      youDoResults,
    );
    const refreshed = await this.client.loadState(profileId);
    if (!this.state || this.state.profileId !== profileId) return;

    const serverApplied =
      refreshed.xpBerries > prevBerries || refreshed.orbs > prevOrbs;
    this.state = serverApplied
      ? refreshed
      : this.client.applyLocalWorkshopReward(refreshed, completed.reward);

    const r = completed.reward;
    const rewardParts: string[] = [];
    if (r.xpBerries > 0) {
      rewardParts.push(
        `+${r.xpBerries} ${r.xpBerries === 1 ? "XP Berry" : "XP Berries"}`,
      );
    }
    if (r.captureOrbs > 0) {
      rewardParts.push(
        `+${r.captureOrbs} ${r.captureOrbs === 1 ? "Capture Orb" : "Capture Orbs"}`,
      );
    }
    if (r.partnerXp > 0) {
      rewardParts.push(`+${r.partnerXp} Partner XP`);
    }
    this.sound.playCatchFanfare();
    const rewardSummary =
      rewardParts.length > 0
        ? `Workshop complete! Earned ${rewardParts.join(", ")}!`
        : "Workshop complete! You and your partner grew stronger!";
    this.ui.toast(rewardSummary, 4200);
  }

  private async exitWorkshop() {
    this.client.stopSpeech();
    this.disposeWorkshopRoom();
    if (this.disposed) return;
    await this.enterExploreMode();
    this.syncReverbZone(false);
    this.partner?.playAction("cheer");
  }

  // ---- Input & Event Binding ----

  private bindEvents() {
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.cancelDrag);
    this.canvas.addEventListener("lostpointercapture", this.cancelDrag);
    window.addEventListener("blur", this.resetInputs);
    window.addEventListener("resize", this.resetInputs);
    document.addEventListener("visibilitychange", this.resetInputs);
    window.addEventListener("pagehide", this.flushPosition);
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: true });
  }

  private applyGraphics() {
    this.world.setDetail(this.graphics.level);
    this.post.setDetail(this.graphics.level);
    this.onResize();
  }

  private chooseGraphics(mode: GraphicsMode) {
    this.graphics = new Graphics(mode);
    try { localStorage.setItem(graphicsKey, mode); } catch { /* session only */ }
    this.applyGraphics();
  }

  private onResize = () => {
    this.renderer.setPixelRatio(renderScale(this.graphics.level, window.innerWidth, window.innerHeight, window.devicePixelRatio));
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.post.resize(window.innerWidth, window.innerHeight);
  };

  private isTypingTarget(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    if (!el) return false;
    return el.tagName === "INPUT" || el.tagName === "TEXTAREA";
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.handleKeyDown(e);
  };

  private handleKeyDown(e: KeyboardEvent) {
    if (this.startingForcedBattle) return;
    this.sound.unlock();
    if (this.isTypingTarget(e.target)) return;
    if (this.compassActivating || this.ui.isBlackoutActive()) return;
    if (this.rivalExit) {
      if (this.ui.isDialogueOpen()) this.ui.handleDialogueKeyDown(e);
      return;
    }
    if (this.blackoutInProgress) return;
    const code = e.code;

    if (this.ui.isDialogueOpen()) {
      this.ui.handleDialogueKeyDown(e);
      return;
    }
    if (this.firstHuntTutorial?.stage === "walking_to_wild") return;
    if (this.ui.isExplorerMenuOpen()) {
      if (code === "Escape" || code === "Tab") {
        e.preventDefault();
        this.ui.closeExplorerMenu();
      }
      return;
    }
    if (this.ui.isWorldMapOpen()) {
      if (code === "Escape" || code === "KeyM") this.ui.closeWorldMap();
      return;
    }
    if (this.ui.isQuestJournalOpen()) {
      if (code === "Escape" || code === "KeyJ") this.ui.closeQuestJournal();
      return;
    }
    if (this.ui.isWorkshopPickerOpen()) {
      if (code === "Escape") this.ui.closeWorkshopPicker();
      return;
    }
    if (this.mode === "workshop") {
      return;
    }
    if (this.ui.isIdeaOpen()) {
      if (code === "Escape") this.ui.closeIdeaModal();
      return;
    }
    if (this.ui.isShopOpen()) {
      if (code === "Escape") this.ui.closeShopModal();
      return;
    }
    if (this.ui.isPartyOpen()) {
      if (code === "Escape") {
        if (this.ui.closePartyRenamePopover?.()) return;
        this.ui.closePartyMenu();
      } else if (code === "KeyP" && this.mode === "explore") {
        if (!this.ui.hasPartyRenamePopover?.()) {
          this.ui.closePartyMenu();
        }
      }
      return;
    }

    this.keys.add(code);

    if (this.mode === "battle") {
      if (this.battleVictoryContinue) {
        if (code === "Space" || code === "Enter" || code === "NumpadEnter" || e.key === "Enter") {
          e.preventDefault();
          if (!e.repeat && !e.isComposing) this.battleVictoryContinue();
        }
        return;
      }
      if (
        this.battle &&
        !this.battle.busy &&
        !this.ui.isMathGateOpen() &&
        !this.ui.isAnyOverlayOpen()
      ) {
        const moveKeyIdx =
          code === "Digit1" || code === "Numpad1"
            ? 0
            : code === "Digit2" || code === "Numpad2"
              ? 1
              : code === "Digit3" || code === "Numpad3"
                ? 2
                : code === "Digit4" || code === "Numpad4"
                  ? 3
                  : -1;
        if (moveKeyIdx >= 0) {
          if (this.battle.tutorialLock !== "orb_only") {
            const player = this.getBattlePlayer();
            const moves = player ? getActiveMonsterMoves(player) : [];
            const mv = moves[moveKeyIdx];
            if (mv) {
              e.preventDefault();
              void this.triggerBattleMove(mv);
            }
          }
          return;
        }
        if (code === "KeyT") {
          if (!e.repeat) void this.useBattleTonic();
          return;
        }
        if (code === "KeyQ" || code === "KeyC") {
          if (
            !this.battle.trainer &&
            (this.state?.orbs ?? 0) > 0 &&
            this.battle.tutorialLock !== "attack_only"
          ) {
            e.preventDefault();
            void this.triggerBattleOrb();
          }
          return;
        }
        if (code === "KeyP") {
          if (!this.battle.tutorialLock && this.state) {
            const hasAliveAlt = getPartyMonsters(this.state).some(
              (m) => m.id !== this.battle!.playerMonsterId && m.hp > 0,
            );
            if (hasAliveAlt) {
              e.preventDefault();
              this.openBattlePartyPicker(false);
            }
          }
          return;
        }
        if (code === "KeyR") {
          if (!this.battle.trainer && !this.battle.tutorialLock) {
            e.preventDefault();
            void this.fleeBattle();
          }
          return;
        }
      }
      return;
    }

    if (this.mode === "explore") {
      if (
        this.activeRivalIntro ||
        this.activeRivalAmbush ||
        this.firstHuntTutorial?.stage === "ares_approaching"
      ) {
        return;
      }
      if (this.firstHuntTutorial?.stage === "lead_out") {
        if (code === "KeyF" && !e.repeat) {
          const tutWild =
            this.wilds.find(
              (w) => w.spec.id === this.firstHuntTutorial?.targetWildId && w.active,
            ) ?? this.findBestWildCombatTarget(16);
          if (tutWild) this.launchOverworldAmbush(tutWild);
        }
        return;
      }
      if (code === "Space") {
        this.jump();
      } else if (code === "KeyF") {
        if (this.isAwaitingFirstHuntTutorial()) return;
        const target = this.findBestWildCombatTarget(13.5);
        if (target) {
          this.launchOverworldAmbush(target);
        } else {
          this.ui.toast("Move a little closer to a wild Wildling to strike!", 1800);
        }
      } else if (code === "KeyE") {
        this.worldInteractAction?.run();
      } else if (code === "KeyP") {
        this.openPartyMenu();
      } else if (code === "KeyM") {
        this.openWorldMap();
      } else if (code === "KeyJ") {
        this.openQuestJournal();
      } else if (code === "KeyB") {
        void this.openBestiary();
      } else if (code === "Tab" || code === "Escape") {
        e.preventDefault();
        this.openExplorerMenu();
      } else if (
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight"
      ) {
        e.preventDefault();
      } else if (code === "KeyQ" && !this.sneakBusy) {
        this.sneakAiming = true;
      }
    } else if (this.mode === "bestiary" && code === "Escape") {
      this.closeBestiary();
    }
  };

  private jump() {
    if (this.tamerAirborne) return;
    this.tamerAirborne = true;
    this.tamerJumpVel = 6.2;
    const surf = this.detectSurface(this.tamerPos.x, this.tamerPos.z);
    this.vfx.spawnDustPuff(this.tamerPos, this.surfacePuffColor(surf));
    this.sound.playJump();
  }

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === "KeyQ" && this.sneakAiming) {
      this.releaseSneakThrow();
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onPointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (this.mode === "workshop") return;
    if (this.firstHuntTutorial && this.mode === "explore" &&
        (e.button === 2 || this.firstHuntTutorial.stage !== "lead_out")) return;
    if (e.button === 2 && this.mode === "explore" && !this.sneakBusy) {
      this.sneakAiming = true;
      return;
    }
    if (this.dragging) return;
    this.dragPointer = e.pointerId;
    this.canvas.setPointerCapture(e.pointerId);
    this.dragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.dragPointer !== e.pointerId) return;
    const dx = e.clientX - this.dragStartX;
    const dy = e.clientY - this.dragStartY;
    if (!this.dragMoved) {
      if (Math.hypot(dx, dy) <= (e.pointerType === "touch" ? 7 : 4)) return;
      this.dragMoved = true;
      this.battleCamTransition = null;
      this.exploreCamTransition = null;
    }
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.camYaw -= dx * 0.007;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.005, 0.1, 0.95);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.button === 2 && this.sneakAiming) {
      this.releaseSneakThrow();
      return;
    }
    if (this.dragPointer !== e.pointerId) return;
    this.dragPointer = null;
    if (!this.dragMoved) this.handleCanvasClick(e.clientX, e.clientY);
  };

  private cancelDrag = (e: PointerEvent) => {
    if (this.dragPointer === e.pointerId) this.dragPointer = null;
  };

  private resetInputs = () => {
    if (document.hidden) this.flushPosition();
    this.keys.clear();
    this.dragPointer = null;
    this.ui.touch?.setEnabled(false);
    if (this.sneakAiming) this.cancelSneakAim();
  };

  private onWheel = (e: WheelEvent) => {
    if (this.mode === "workshop") return;
    this.battleCamTransition = null;
    this.exploreCamTransition = null;
    const minD = this.mode === "bestiary" ? 2.6 : this.mode === "battle" ? 5.0 : 5.2;
    const maxD = this.mode === "bestiary" ? 6.5 : this.mode === "battle" ? 14.0 : 14.5;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.004, minD, maxD);
  };

  private handleCanvasClick(clientX: number, clientY: number) {
    if (this.startingForcedBattle) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    if (this.mode === "starter") {
      for (const entry of this.starterShowcase) {
        const hits = this.raycaster.intersectObject(entry.actor.anchor, true);
        if (hits.length > 0) {
          this.focusStarter(entry.speciesId);
          this.ui.showStarterShrine(this.state?.name ?? "Tamer", entry.speciesId);
          return;
        }
      }
      return;
    }

    if (
      this.mode === "explore" &&
      !this.placementActive &&
      !this.ui.isMathGateOpen() &&
      !this.ui.isAnyOverlayOpen()
    ) {
      if (this.firstHuntTutorial?.stage === "walking_to_wild") return;
      if (this.sneakAiming || this.sneakBusy || this.ambushTarget) return;
      // Click nearby NPC or Trainer to talk / challenge
      for (const n of this.npcs) {
        if (!n.actor.anchor.visible) continue;
        const hits = this.raycaster.intersectObject(n.actor.anchor, true);
        if (hits.length > 0 && n.pos.distanceTo(this.tamerPos) < 10.5) {
          if (n.kind === "friendly") this.interactWithFriendlyNpc(n);
          else this.interactWithTrainer(n, false);
          return;
        }
      }
      for (const w of this.wilds) {
        if (!w.active || !w.actor.anchor.visible) continue;
        if (
          this.isAwaitingFirstHuntTutorial() ||
          this.firstHuntTutorial?.stage === "ares_approaching"
        ) {
          continue;
        }
        if (
          this.firstHuntTutorial?.stage === "lead_out" &&
          w.spec.id !== this.firstHuntTutorial.targetWildId
        ) {
          continue;
        }
        const hits = this.raycaster.intersectObject(w.actor.anchor, true);
        if (hits.length > 0 && w.pos.distanceTo(this.tamerPos) < 14.5) {
          this.launchOverworldAmbush(w);
          return;
        }
      }
    }
  }

  private cancelSneakAim() {
    this.sneakAiming = false;
    this.vfx.hideAimArc();
    this.ui.setAimIndicator(false);
    this.sneakTarget = null;
  }

  private releaseSneakThrow() {
    const target = this.sneakTarget;
    this.cancelSneakAim();
    if (target && target.active) {
      void this.executeSneakThrow(target);
    } else {
      this.ui.toast("Move a little closer to the Wildling while aiming!");
    }
  }

  // ---- Per-Frame Update Loop ----

  private updateCameraOcclusion() {
    const frame = this.occlusionFrame;
    const { targetA, targetB, targetC } = frame;
    const battle = this.mode === "battle" && this.battle;
    frame.camPos = this.camera.position;
    frame.active = this.mode === "explore" || !!battle;
    if (battle) {
      if (this.partner) this.partner.getWorldCenter(targetA);
      else targetA.set(this.partnerPos.x, this.partnerPos.y + 0.85, this.partnerPos.z);
      battle.wild.actor.getWorldCenter(targetB);
      targetC.addVectors(targetA, targetB).multiplyScalar(0.5);
      frame.floorYCutoff = Math.min(targetA.y, targetB.y) - 0.85;
    } else if (this.mode === "explore") {
      targetA.set(this.tamerPos.x, this.tamerPos.y + 1.15, this.tamerPos.z);
      if (this.partner) targetB.set(this.partnerPos.x, this.partnerPos.y + 0.75, this.partnerPos.z);
      else targetB.copy(targetA);
      targetC.copy(targetA);
      frame.floorYCutoff = this.tamerPos.y + 0.12;
    }
    frame.nearInner = battle ? 1.45 : 1.2;
    frame.nearOuter = battle ? 2.85 : 2.35;
    frame.corridorRadius = battle ? 1.85 : 1.35;
    frame.corridorSoftness = battle ? 1.35 : 1.1;
    frame.minVisibility = battle ? 0.13 : 0.18;
    frame.tEndMax = battle ? 0.90 : 0.88;
    setCameraOcclusionFrame(frame);
  }

  private loop = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    // Raise tab-resume safety clamp to 0.125s (>= 8 FPS preserves 100% of real elapsed time!)
    const nowPerf = performance.now();
    if (this.lastPerfNowMs > 0) {
      const frameMs = Math.min(250, Math.max(0.5, nowPerf - this.lastPerfNowMs));
      this.avgFrameTimeMs =
        this.frameTimeSamples.length === 0
          ? frameMs
          : this.avgFrameTimeMs * 0.85 + frameMs * 0.15;
      if (this.frameTimeSamples.length < 360) {
        this.frameTimeSamples.push(frameMs);
      } else {
        this.frameTimeSamples[this.frameTimeCursor] = frameMs;
        this.frameTimeCursor = (this.frameTimeCursor + 1) % 360;
      }
    }
    if (this.lastPerfNowMs && !document.hidden && this.mode === "explore" &&
        this.graphics.sample(nowPerf - this.lastPerfNowMs)) this.applyGraphics();
    if (this.meter && nowPerf - this.meterAt > 500) {
      this.meterAt = nowPerf;
      this.meter.textContent = `${graphicsLabels[this.graphics.level]} · ${Math.round(1000 / this.avgFrameTimeMs)} FPS · ${this.canvas.width}×${this.canvas.height}`;
    }
    this.lastPerfNowMs = nowPerf;

    const rawDt = Math.min(0.125, this.clock.getDelta());
    this.lastFrameDt = rawDt;
    const inHitstop = this.hitstopTimer > 0;
    if (inHitstop) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
    }
    const dt = inHitstop ? rawDt * 0.06 : rawDt;
    this.elapsed += dt;

    // Substepped spring-damper directional camera impulse (rock-solid even at 15 FPS!)
    const kSpring = 180;
    const kDamp = 22;
    const springSteps = Math.max(1, Math.ceil(rawDt / (1 / 60) - 1e-6));
    const springSubDt = rawDt / springSteps;
    for (let s = 0; s < springSteps; s++) {
      this.camKickVel.addScaledVector(this.camKickVec, -kSpring * springSubDt);
      this.camKickVel.multiplyScalar(Math.max(0, 1 - kDamp * springSubDt));
      this.camKickVec.addScaledVector(this.camKickVel, springSubDt);
    }

    // Smooth battle FOV kick & dramatic exposure recovery even across hitstop!
    this.battleFovOffset = THREE.MathUtils.damp(this.battleFovOffset, 0, 7.5, rawDt);
    const desiredFov = 46 + this.battleFovOffset;
    if (Math.abs(this.camera.fov - desiredFov) > 0.02) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }
    this.exposureBoost = THREE.MathUtils.damp(this.exposureBoost, 0, 11, rawDt);
    const targetExp =
      (this.mode === "battle" ? this.exposureTarget : this.getBaseExposure()) +
      this.exposureBoost;
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(
      this.renderer.toneMappingExposure,
      targetExp,
      8.5,
      rawDt,
    );
    this.impactPulse = THREE.MathUtils.damp(this.impactPulse, 0, 9.5, rawDt);
    if (this.impactPulse <= 0.001) this.impactTintHex = undefined;
    this.post.setImpactPulse(this.impactPulse, this.impactTintHex);
    if (!this.motionBlurDriven && this.motionBlurStrength > 0.0005) {
      this.motionBlurStrength = THREE.MathUtils.damp(this.motionBlurStrength, 0, 22, rawDt);
      if (this.motionBlurStrength < 0.001) {
        this.motionBlurStrength = 0;
        this.motionBlurRadial = 0;
      }
      this.post.setMotionBlur(
        this.motionBlurStrength,
        this.motionBlurDirX,
        this.motionBlurDirY,
        this.motionBlurRadial,
      );
    }
    this.motionBlurDriven = false;

    this.world.update(dt, this.elapsed);
    if (
      this.mode !== "bestiary" &&
      this.mode !== "evolution" &&
      this.mode !== "workshop" &&
      this.world.getMood() !== "slateStudio"
    ) {
      const dn = this.world.getDayNightState();
      this.post.setDayNight(dn.nightFactor, dn.sunsetFactor);
    }
    this.vfx.update(dt);

    if (this.mode === "explore") {
      this.updateExplore(dt);
      if (this.checkpoint && this.state?.starterChosen && this.state.currentZoneId === this.activeZoneId) {
        if (this.canControlExplorer() && !this.tamerAirborne && !this.exploreCamTransition) {
          this.checkpoint.track(this.state, this.fieldPose(), nowPerf);
        } else {
          this.flushPosition();
        }
      }
    } else if (this.mode === "starter") {
      this.updateStarterCamera(dt);
    } else if (this.mode === "battle") {
      this.updateBattle(dt, rawDt);
    } else if (this.mode === "bestiary") {
      this.updateBestiary(dt);
    } else if (this.mode === "evolution") {
      this.updateEvolution(dt);
    } else if (this.mode === "workshop") {
      this.workshopRoom?.update(dt, this.camera);
    } else {
      // Gentle scenic flyover over Beacon Town Welcome Plaza & Grand Compass behind Profile Picker!
      this.camYaw += dt * 0.14;
      const sh = this.world.shrinePos;
      const target = new THREE.Vector3(sh.x, terrainHeight(sh.x, sh.z - 4) + 2.2, sh.z - 4);
      this.positionOrbitCamera(target, 16.5, 0.36);
    }

    const inWorld = this.mode === "explore" || this.mode === "battle";
    this.updateCameraOcclusion();
    this.world.prepareScenery(this.camera, inWorld && this.graphics.level !== "low");
    if (inWorld && this.graphics.level !== "low") {
      const prevAutoReset = this.renderer.info.autoReset;
      this.renderer.info.autoReset = false;
      this.renderer.info.reset();
      try {
        this.world.renderPondReflection(this.renderer, this.camera);
        this.lastPondFallbackCalls = this.renderer.info.render.calls;
        this.lastPondFallbackTriangles = this.renderer.info.render.triangles;
        this.lastPondRan = true;
      } finally {
        this.renderer.info.autoReset = prevAutoReset;
      }
    } else {
      this.lastPondFallbackCalls = 0;
      this.lastPondFallbackTriangles = 0;
      this.lastPondRan = false;
    }

    this.post.render();
  };

  private detectSurface(x: number, z: number): "water" | "dirt" | "grass" {
    if (this.shouldTriggerWaterLandingSplash(this.getPondNormalizedDist(x, z))) {
      return "water";
    }
    if (
      this.activeZoneId === "r2_driftglass" ||
      this.activeZoneId === "r4_cindersteppe" ||
      this.activeZoneId === "r5_frostspire" ||
      this.activeZoneId === "c1_starfall_citadel"
    ) {
      return "dirt";
    }
    const camp = this.getActiveCampfirePos();
    const sh = this.world.shrinePos;
    if (
      Math.hypot(x - camp.x, z - camp.z) < 3.4 ||
      Math.hypot(x - sh.x, z - sh.z) < 5.5 ||
      (z < -26 && z > -64 && Math.abs(x) < 16)
    ) {
      return "dirt";
    }
    return "grass";
  }

  private computeWaterInputSpeed(speed: number, airborne: boolean): number {
    return airborne ? 0 : speed;
  }

  private getPondNormalizedDist(x: number, z: number): number {
    const wc = this.getWaterCenter();
    return Math.hypot((x - wc.x) / wc.rx, (z - wc.z) / wc.rz);
  }

  private shouldTriggerWaterLandingSplash(pondDist: number): boolean {
    return pondDist <= 1.04;
  }

  private surfacePuffColor(surface: "water" | "dirt" | "grass"): number {
    if (surface === "water") return 0x8beeff;
    if (surface === "dirt") return 0xd2b793;
    return 0xb5c989;
  }

  private canControlExplorer() {
    return this.mode === "explore" && !this.startingForcedBattle && !this.ambushTarget &&
      !this.sneakBusy && !this.exploreInputBlocked();
  }

  private exploreInputBlocked() {
    return Boolean(this.compassActivating) ||
      this.placementActive ||
      this.ui.isMathGateOpen() ||
      this.ui.isAnyOverlayOpen() ||
      Boolean(this.activeRivalIntro) ||
      Boolean(this.activeRivalAmbush) ||
      Boolean(this.firstHuntTutorial);
  }

  private updateExplore(dt: number) {
    this.checkQuestRollover(Date.now());
    if (this.startingForcedBattle) {
      this.ui.touch?.setEnabled(false);
      return;
    }
    const safeDt = Math.max(dt, 0.001);

    // Use the same simulation clock as the world so a slow frame cannot skip the pulse.
    const ceremony = this.compassActivating;
    if (ceremony && this.elapsed - ceremony.start >= 1.85) {
      this.compassActivating = null;
      const { id } = ceremony;
      if (
        this.state &&
        (id === "badge_sunleaf" ||
          id === "badge_tidecrest" ||
          id === "badge_lantern" ||
          id === "badge_emberstone" ||
          id === "badge_starfrost")
      ) {
        const beat = getCompassActivationDialogue(id, this.state);
        this.ui.showDialogue({ ...beat, role: beat.role ?? "Grand Compass Ceremony" });
      } else {
        this.ui.toast(`${BADGES[id].name} crystal awakened on the Grand Compass!`, 3400);
      }
    }

    // 1. Tamer WASD + Sprint + Jump locomotion with post-collision velocity derivation
    let inX = 0;
    let inZ = 0;
    const overlayBlocking = this.exploreInputBlocked();
    const stick = this.ui.touch;
    stick?.setEnabled(!overlayBlocking && !this.ambushTarget && !this.sneakBusy,
      Boolean(this.state?.starterChosen) && !this.isAwaitingFirstHuntTutorial());
    if (!overlayBlocking) {
      inX = stick?.x ?? 0;
      inZ = stick?.z ?? 0;
      if (this.keys.has("KeyW")) inZ -= 1;
      if (this.keys.has("KeyS")) inZ += 1;
      if (this.keys.has("KeyA")) inX -= 1;
      if (this.keys.has("KeyD")) inX += 1;

      const camYawInput =
        (this.keys.has("ArrowLeft") ? 1 : 0) - (this.keys.has("ArrowRight") ? 1 : 0);
      const camPitchInput =
        (this.keys.has("ArrowDown") ? 1 : 0) - (this.keys.has("ArrowUp") ? 1 : 0);
      if (camYawInput !== 0 || camPitchInput !== 0) {
        this.exploreCamTransition = null;
        this.camYaw = wrapAngle(this.camYaw + camYawInput * 2.15 * dt);
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + camPitchInput * 1.15 * dt,
          0.1,
          0.95,
        );
      }
    }

    const moving = inX !== 0 || inZ !== 0;
    const sprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || Boolean(stick?.sprint);
    const maxSpd = sprinting ? 7.6 : 4.9;
    let turnRate = 0;
    let worldInputX = 0;
    let worldInputZ = 0;

    if (moving && !this.sneakBusy) {
      const len = Math.hypot(inX, inZ);
      inX /= len;
      inZ /= len;
      const sy = Math.sin(this.camYaw);
      const cy = Math.cos(this.camYaw);
      worldInputX = inX * cy + inZ * sy;
      worldInputZ = -inX * sy + inZ * cy;

      const targetYaw = Math.atan2(worldInputX, worldInputZ);
      const diff = wrapAngle(targetYaw - this.tamerYaw);
      const turnAlpha = 1 - Math.exp(-11 * dt);
      const step = diff * turnAlpha;
      this.tamerYaw = wrapAngle(this.tamerYaw + step);
      turnRate = step / safeDt;
    }

    // Unified production locomotion & collision step (identical to QA verification suite!)
    const prevTamerX = this.tamerPos.x;
    const prevTamerZ = this.tamerPos.z;
    const actualSpeed = this.firstHuntTutorial?.stage === "walking_to_wild"
      ? this.stepFirstHuntWalk(dt)
      : this.stepExploreLocomotion(
          this.tamerPos, this.tamerVel, worldInputX, worldInputZ, maxSpd, dt, 0.55,
        ).actualSpeed;
    // Classic Pokemon hometown gate guard: cannot step past Beacon Town's South Gatehouse before choosing a starter from Prof. Ares!
    this.gateGuardCooldown = Math.max(0, this.gateGuardCooldown - dt);
    const hasStarter = Boolean(
      this.state && this.state.starterChosen && this.state.monsters.length > 0,
    );
    if (
      !hasStarter &&
      this.activeZoneId === "r1_sunmeadow" &&
      this.tamerPos.z > -24.0
    ) {
      this.tamerPos.z = -24.1;
      this.tamerPos.y = terrainHeight(this.tamerPos.x, this.tamerPos.z);
      this.tamerVel.set(0, 0, 0);
      if (this.gateGuardCooldown <= 0 && !this.ui.isDialogueOpen() && this.state) {
        this.gateGuardCooldown = 2.8;
        this.keys.clear();
        this.sound.playUiPop(0.95);
        const gateBlock = getGateNoStarterDialogue(this.state);
        this.ui.showDialogue({
          speaker: gateBlock.speaker,
          role: gateBlock.role ?? "Head of the Institute Frontier Survey",
          portraitId: gateBlock.portraitId ?? "prof_ares",
          lines: gateBlock.lines,
        });
      }
    }

    // Exploration-driven progression gates across Zone 1, Zone 2, and Zone 3
    if (this.state && hasStarter) {
      const blockingGate = findBlockingProgressionGate(
        this.activeZoneId,
        this.tamerPos.x,
        this.tamerPos.z,
        this.state,
        0.55,
      );
      if (blockingGate) {
        const pushed = projectOutOfProgressionGate(
          blockingGate,
          this.tamerPos.x,
          this.tamerPos.z,
          0.14,
          prevTamerX,
          prevTamerZ,
        );
        this.tamerPos.x = pushed.x;
        this.tamerPos.z = pushed.z;
        this.tamerPos.y = terrainHeight(this.tamerPos.x, this.tamerPos.z, this.activeZoneId);
        this.tamerVel.set(0, 0, 0);
        if (this.gateGuardCooldown <= 0 && !this.ui.isDialogueOpen()) {
          this.gateGuardCooldown = 2.8;
          this.keys.clear();
          this.sound.playUiPop(0.95);
          this.ui.showDialogue({
            speaker: blockingGate.lockedSpeaker,
            role: blockingGate.lockedRole,
            portraitId: blockingGate.lockedPortraitId,
            lines: blockingGate.lockedLines,
          });
        }
      }
    }

    // Step smooth background NPC exit walks (Flint sprinting off south, Prof. Ares walking back to town!)
    for (let i = this.npcWalks.length - 1; i >= 0; i--) {
      const w = this.npcWalks[i];
      w.dustTimer += dt;
      const emitDust = w.dustTimer >= 0.22;
      if (emitDust) w.dustTimer = 0;
      const res = this.stepNpcPath(w.npc, w.waypoints, w.wpIndex, w.speed, dt, emitDust);
      w.wpIndex = res.wpIndex;
      if (res.done) {
        this.npcWalks.splice(i, 1);
        w.onDone?.();
      }
    }

    // Classic Pokemon South Gate Rival cutscene: freeze + '!' pop -> Flint/Briar sprints around the gate corner!
    let alertBubblePos: { x: number; y: number } | null = null;
    if (this.activeRivalIntro) {
      const cut = this.activeRivalIntro;
      cut.elapsed += dt;
      if (cut.phase === "alert") {
        // Project crisp '!' bubble right above the player's head!
        const headWorld = new THREE.Vector3(
          this.tamerPos.x,
          this.tamerPos.y + 2.25,
          this.tamerPos.z,
        );
        alertBubblePos = this.projectWorldToScreen(headWorld);
        if (cut.elapsed >= 0.48) {
          cut.phase = "run_in";
          cut.elapsed = 0;
          alertBubblePos = null;
        }
      } else if (cut.phase === "run_in") {
        cut.dustTimer += dt;
        const emitDust = cut.dustTimer >= 0.16;
        if (emitDust) cut.dustTimer = 0;
        const res = this.stepNpcPath(
          cut.rivalNpc,
          cut.waypoints,
          cut.wpIndex,
          7.6,
          dt,
          emitDust,
        );
        cut.wpIndex = res.wpIndex;
        // Player naturally turns head/body to watch rival sprint around the corner!
        const rPos = cut.rivalNpc.actor.anchor.position;
        const lookYaw = Math.atan2(rPos.x - this.tamerPos.x, rPos.z - this.tamerPos.z);
        this.tamerYaw = wrapAngle(
          this.tamerYaw + wrapAngle(lookYaw - this.tamerYaw) * Math.min(1, dt * 10),
        );
        if (res.done && this.state) {
          cut.phase = "talking";
          this.faceNpcInDialogue(cut.rivalNpc);
          cut.rivalNpc.actor.playEmote("cheer");
          const rivalBeat = getTownRivalIntroDialogue(
            this.state,
            cut.leadName,
            cut.leadSpeciesId,
          );
          this.ui.showDialogue({
            speaker: rivalBeat.speaker,
            role: rivalBeat.role ?? "Rival Explorer",
            portraitId: rivalBeat.portraitId,
            lines: rivalBeat.lines,
            onClose: () => {
              const rivalNpc = cut.rivalNpc;
              this.activeRivalIntro = null;
              // Rival sprints away south down Sunmeadow road instead of vanishing!
              this.queueNpcWalk(
                rivalNpc,
                [
                  new THREE.Vector3(1.2, terrainHeight(1.2, -10.5), -10.5),
                  new THREE.Vector3(4.5, terrainHeight(4.5, 16.0), 16.0),
                ],
                8.4,
                () => {
                  rivalNpc.actor.anchor.visible = false;
                  rivalNpc.actor.anchor.position.copy(rivalNpc.pos);
                  rivalNpc.actor.setFacing(rivalNpc.baseYaw);
                },
              );
            },
          });
        }
      }
    }

    // Unavoidable Pokemon-style Rival '!' sprint-up ambush cutscene!
    if (this.activeRivalAmbush) {
      const cut = this.activeRivalAmbush;
      cut.elapsed += dt;
      const rPos = cut.rivalNpc.actor.anchor.position;
      const lookYaw = Math.atan2(rPos.x - this.tamerPos.x, rPos.z - this.tamerPos.z);
      this.tamerYaw = wrapAngle(
        this.tamerYaw + wrapAngle(lookYaw - this.tamerYaw) * Math.min(1, dt * 11),
      );
      cut.rivalNpc.actor.setFacing(
        Math.atan2(this.tamerPos.x - rPos.x, this.tamerPos.z - rPos.z),
      );
      if (cut.phase === "alert") {
        const rivalHead = new THREE.Vector3(rPos.x, rPos.y + 2.35, rPos.z);
        alertBubblePos =
          this.projectWorldToScreen(rivalHead) ??
          this.projectWorldToScreen(
            new THREE.Vector3(this.tamerPos.x, this.tamerPos.y + 2.25, this.tamerPos.z),
          );
        if (cut.elapsed >= 0.58) {
          cut.phase = "run_in";
          cut.elapsed = 0;
          alertBubblePos = null;
        }
      } else if (cut.phase === "run_in") {
        cut.dustTimer += dt;
        const emitDust = cut.dustTimer >= 0.14;
        if (emitDust) cut.dustTimer = 0;
        const res = this.stepNpcPath(
          cut.rivalNpc,
          cut.waypoints,
          cut.wpIndex,
          9.8,
          dt,
          emitDust,
        );
        cut.wpIndex = res.wpIndex;
        if (res.done || cut.elapsed > 3.2) {
          const rivalNpc = cut.rivalNpc;
          rivalNpc.actor.setWalking(false);
          rivalNpc.actor.setFacing(
            Math.atan2(
              this.tamerPos.x - rivalNpc.actor.anchor.position.x,
              this.tamerPos.z - rivalNpc.actor.anchor.position.z,
            ),
          );
          this.activeRivalAmbush = null;
          this.interactWithTrainer(rivalNpc, true);
        }
      }
    }

    // Rival intercepts you right as you walk out of Beacon Town's South Gate for the first time!
    if (
      hasStarter &&
      this.state &&
      this.activeZoneId === "r1_sunmeadow" &&
      this.tamerPos.z > -25.2 &&
      !this.state.storyFlags.includes("town_rival_intro_done") &&
      !rivalHasLeft("tr_r1_rival1", this.state) &&
      this.state.badges.length === 0 &&
      !this.activeRivalIntro &&
      !this.firstHuntTutorial &&
      !this.ui.isDialogueOpen() &&
      !this.ui.isAnyOverlayOpen()
    ) {
      this.triggerSouthGateRivalIntro();
    }

    // Once you step out past Beacon Town's South Gate archway, Prof. Ares walks up to join you
    // before you can get within strike range of the perched Puffowl!
    if (
      hasStarter &&
      this.state &&
      this.activeZoneId === "r1_sunmeadow" &&
      this.tamerPos.z > -20.5 &&
      this.state.storyFlags.includes("town_rival_intro_done") &&
      !this.state.storyFlags.includes("first_capture_tutorial_done") &&
      this.state.monsters.length === 1 &&
      !this.activeRivalIntro &&
      !this.firstHuntTutorial &&
      !this.ui.isDialogueOpen() &&
      !this.ui.isAnyOverlayOpen()
    ) {
      const aresNpc = this.npcs.find((n) => n.id === "prof_ares") ?? null;
      this.beginFirstHuntTutorial(aresNpc);
    }

    // First-Hunt Tutorial: animate Prof. Ares jogging smoothly around the gatehouse corner up beside you!
    if (this.firstHuntTutorial?.stage === "ares_approaching") {
      const tut = this.firstHuntTutorial;
      const ares = tut.aresNpc;
      if (ares && tut.aresWaypoints) {
        tut.dustTimer = (tut.dustTimer ?? 0) + dt;
        const emitDust = tut.dustTimer >= 0.22;
        if (emitDust) tut.dustTimer = 0;
        const res = this.stepNpcPath(
          ares,
          tut.aresWaypoints,
          tut.aresWpIndex ?? 0,
          6.8,
          dt,
          emitDust,
        );
        tut.aresWpIndex = res.wpIndex;
        if (res.done) {
          tut.stage = "walking_to_wild";
          const tutWild = this.wilds.find((w) => w.spec.id === tut.targetWildId);
          ares.actor.setWalking(false);
          if (tutWild) {
            ares.actor.setFacing(
              Math.atan2(
                tutWild.pos.x - ares.actor.anchor.position.x,
                tutWild.pos.z - ares.actor.anchor.position.z,
              ),
            );
          }
          ares.actor.playEmote("cheer");
          if (this.state) {
            this.faceNpcInDialogue(ares);
            const leadOut = getFirstHuntTutorialDialogue(this.state, "lead_out", Boolean(this.ui.touch));
            this.ui.showDialogue({
              speaker: leadOut.speaker,
              role: leadOut.role ?? "Head of the Institute Frontier Survey",
              portraitId: leadOut.portraitId ?? "prof_ares",
              lines: leadOut.lines,
            });
          }
        }
      }
      this.ui.setExploreTutorialOverlay(null);
    } else if (this.firstHuntTutorial?.stage === "lead_out") {
      const tut = this.firstHuntTutorial;
      const tutWild = this.wilds.find((w) => w.spec.id === tut.targetWildId && w.active);
      if (tutWild && !this.ambushTarget) {
        tutWild.waitTimer = 60;
        if (this.ui.isDialogueOpen()) {
          this.ui.setExploreTutorialOverlay(null);
        } else {
          // Turn naturally from Prof. Ares toward the Puffowl once her instructions close!
          const lookAtWild = Math.atan2(
            tutWild.pos.x - this.tamerPos.x,
            tutWild.pos.z - this.tamerPos.z,
          );
          this.tamerYaw = wrapAngle(
            this.tamerYaw + wrapAngle(lookAtWild - this.tamerYaw) * Math.min(1, dt * 8),
          );
          this.ui.setExploreTutorialOverlay({
            keyLabel: "F",
            title: this.ui.touch ? "Tap to Attack!" : "Press F to Attack!",
            subtitle: `Ambush Wild ${MONSTER_SPECIES[tutWild.spec.speciesId].name} to start your first capture`,
            onClick: () => {
              if (tutWild.active) this.launchOverworldAmbush(tutWild);
            },
          });
        }
      } else {
        this.ui.setExploreTutorialOverlay(null);
      }
    } else {
      this.ui.setExploreTutorialOverlay(null);
    }

    // Keep Pokémon-style zone music synced smoothly as the player crosses between Beacon Town, Sunmeadow Valley, and Driftglass Coast
    this.syncMusicZone();
    this.lastActualSpeed = actualSpeed;

    // Trigger one-time Wildreach curiosity & exploration story beats as the player discovers landmarks!
    this.storyBeatCheckTimer -= dt;
    if (
      this.storyBeatCheckTimer <= 0 &&
      this.state &&
      !this.firstHuntTutorial &&
      !this.ui.isDialogueOpen() &&
      !this.ui.isPartyOpen() &&
      !this.sneakBusy &&
      !this.ambushMeleeActive
    ) {
      this.storyBeatCheckTimer = 0.45;
      const areaLabel = this.world.getSubAreaLabel(this.tamerPos.x, this.tamerPos.z);
      const hit = findNextStoryDiscoveryBeat({
        state: this.state,
        zoneId: this.activeZoneId,
        x: this.tamerPos.x,
        z: this.tamerPos.z,
        areaLabel,
      });
      if (hit) {
        // Optimistically mark flag immediately so it never double-fires on the next tick
        this.state = {
          ...this.state,
          storyFlags: [...this.state.storyFlags, hit.beat.flagId],
        };
        void this.client
          .sendAction(this.state, { type: "set_flag", flagId: hit.beat.flagId })
          .then((res) => {
            this.state = res.state;
          });
        this.keys.clear();
        this.sound.playUiPop(1.06);
        this.ui.showDialogue({
          speaker: hit.payload.speaker,
          role: hit.payload.role ?? "Frontier Field Note",
          portraitId: hit.payload.portraitId,
          lines: hit.payload.lines,
        });
      }
    }

    const surface = this.detectSurface(this.tamerPos.x, this.tamerPos.z);
    const puffColor = this.surfacePuffColor(surface);
    this.turnDustCooldown = Math.max(0, this.turnDustCooldown - dt);

    // Crisp entry splash when wading into Pebble Pond's shallows
    if (
      surface === "water" &&
      this.prevSurface !== "water" &&
      !this.tamerAirborne &&
      this.lastActualSpeed > 0.65
    ) {
      this.sound.playWaterSplash();
      this.vfx.spawnDustPuff(this.tamerPos, 0x8beeff);
    }
    this.prevSurface = surface;

    const wasAirborne = this.tamerAirborne;
    if (this.tamerAirborne) {
      const jumpStep = stepJumpVertical(this.tamerJumpY, this.tamerJumpVel, dt, 17.5);
      this.tamerJumpY = jumpStep.jumpY;
      this.tamerJumpVel = jumpStep.jumpVel;
      if (jumpStep.landed) {
        this.tamerAirborne = false;
      }
    }
    if (wasAirborne && !this.tamerAirborne) {
      const pondDist = this.getPondNormalizedDist(this.tamerPos.x, this.tamerPos.z);
      if (this.shouldTriggerWaterLandingSplash(pondDist)) {
        this.vfx.spawnDustPuff(this.tamerPos, 0x8beeff);
        this.vfx.spawnDustPuff(
          this.tamerPos.clone().add(new THREE.Vector3(0.24, 0, -0.18)),
          0x8beeff,
        );
        this.world.triggerWaterSplashRipple(
          this.tamerPos.x,
          this.tamerPos.z,
          0.85,
        );
        this.sound.playWaterSplash();
      } else {
        this.vfx.spawnDustPuff(this.tamerPos, puffColor);
        this.sound.playLand();
      }
    }

    // Physical surface interaction: sharp pivot cuts & hard sprint-stops kick up terrain dust or water spray
    if (!this.tamerAirborne && this.turnDustCooldown <= 0) {
      if (Math.abs(turnRate) > 3.2 && actualSpeed > 4.2) {
        this.vfx.spawnDustPuff(this.tamerPos, puffColor);
        this.turnDustCooldown = 0.22;
      } else if (!moving && this.prevTamerSpeed > 5.0 && actualSpeed < 4.4) {
        this.vfx.spawnDustPuff(this.tamerPos, puffColor);
        this.turnDustCooldown = 0.34;
      }
    }

    // Politely face whoever is speaking during dialogue (both explorer & partner!)
    if ((this.compassActivating || this.ui.isDialogueOpen()) && this.dialogueLookTarget) {
      const lookYaw = Math.atan2(
        this.dialogueLookTarget.x - this.tamerPos.x,
        this.dialogueLookTarget.z - this.tamerPos.z,
      );
      const diff = wrapAngle(lookYaw - this.tamerYaw);
      this.tamerYaw = wrapAngle(this.tamerYaw + diff * Math.min(1, dt * 12));
    } else if (!this.ui.isDialogueOpen() && !this.activeRivalIntro && !this.activeRivalAmbush) {
      this.dialogueLookTarget = null;
    }

    if (this.tamer) {
      const tSlope = terrainSlope(this.tamerPos.x, this.tamerPos.z);
      const tFwdX = Math.sin(this.tamerYaw);
      const tFwdZ = Math.cos(this.tamerYaw);
      const tRightX = Math.cos(this.tamerYaw);
      const tRightZ = -Math.sin(this.tamerYaw);

      this.tamer.anchor.position.set(
        this.tamerPos.x,
        this.tamerPos.y + this.tamerJumpY,
        this.tamerPos.z,
      );
      this.tamer.anchor.rotation.y = this.tamerYaw;
      this.tamer.setLocomotion({
        speed: this.lastActualSpeed,
        maxSpeed: 7.6,
        turnRate,
        airborne: this.tamerAirborne,
        jumpVel: this.tamerJumpVel,
        jumpHeight: this.tamerJumpY,
        slopePitch: -(tSlope.hx * tFwdX + tSlope.hz * tFwdZ) * 0.36,
        slopeRoll: (tSlope.hx * tRightX + tSlope.hz * tRightZ) * 0.32,
      });
      this.tamer.update(dt, this.elapsed);
      if (this.tamer.consumeStep() && this.lastActualSpeed > 0.85 && !this.tamerAirborne) {
        this.qaStepCount += 1;
        this.sound.playFootstep(sprinting && this.lastActualSpeed > 5.2, surface);
        if (surface === "water") {
          this.vfx.spawnDustPuff(this.tamerPos, 0x8beeff);
        } else if (sprinting && this.lastActualSpeed > 5.2) {
          this.vfx.spawnDustPuff(this.tamerPos, puffColor);
          if (surface === "grass" && this.qaStepCount % 3 === 0) {
            this.sound.playGrassRustle();
          }
        }
      }
      this.sound.updateSpatialAmbience(
        this.tamerPos.x,
        this.tamerPos.z,
        this.getActiveCampfirePos(),
        this.getWaterCenter(),
        Math.cos(this.camYaw),
        -Math.sin(this.camYaw),
      );
    }
    this.prevTamerSpeed = this.lastActualSpeed;

    // 2. Companion Lead Monster Follow AI (actual-speed grounded so it never runs in place!)
    let actualPartnerSpeed = 0;
    if (this.partner) {
      if (this.ambushLockTimer > 0) this.ambushLockTimer = Math.max(0, this.ambushLockTimer - dt);
      const prevPX = this.partnerPos.x;
      const prevPZ = this.partnerPos.z;
      let pTurn = 0;
      if (this.ambushTarget && this.ambushTarget.active) {
        const dx = this.ambushTarget.pos.x - this.partnerPos.x;
        const dz = this.ambushTarget.pos.z - this.partnerPos.z;
        const wantYaw = Math.atan2(dx, dz);
        this.partnerYaw = wrapAngle(
          this.partnerYaw + wrapAngle(wantYaw - this.partnerYaw) * Math.min(1, dt * 16),
        );
        this.partnerPos.y = terrainHeight(this.partnerPos.x, this.partnerPos.z);
      } else if ((this.compassActivating || this.ui.isDialogueOpen()) && this.dialogueLookTarget) {
        const dx = this.dialogueLookTarget.x - this.partnerPos.x;
        const dz = this.dialogueLookTarget.z - this.partnerPos.z;
        const wantYaw = Math.atan2(dx, dz);
        this.partnerYaw = wrapAngle(
          this.partnerYaw + wrapAngle(wantYaw - this.partnerYaw) * Math.min(1, dt * 10),
        );
        this.partnerPos.y = terrainHeight(this.partnerPos.x, this.partnerPos.z);
      } else {
        const sideX = Math.cos(this.tamerYaw) * 1.45 - Math.sin(this.tamerYaw) * 1.25;
        const sideZ = -Math.sin(this.tamerYaw) * 1.45 - Math.cos(this.tamerYaw) * 1.25;
        const desiredX = this.tamerPos.x + sideX;
        const desiredZ = this.tamerPos.z + sideZ;
        const dx = desiredX - this.partnerPos.x;
        const dz = desiredZ - this.partnerPos.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.45) {
          const desiredPSpeed = Math.min(7.8, dist * 3.1);
          const step = Math.min(dist, desiredPSpeed * dt);
          this.partnerPos.x += (dx / dist) * step;
          this.partnerPos.z += (dz / dist) * step;
          this.resolveActorMultiPass(this.partnerPos, 0.48, 2);
          const wantYaw = Math.atan2(dx, dz);
          const diff = wrapAngle(wantYaw - this.partnerYaw);
          const yStep = diff * Math.min(1, dt * 10);
          this.partnerYaw = wrapAngle(this.partnerYaw + yStep);
          pTurn = yStep / safeDt;
        } else {
          this.partnerPos.y = terrainHeight(this.partnerPos.x, this.partnerPos.z);
        }
      }

      const actualPSpeed =
        Math.hypot(this.partnerPos.x - prevPX, this.partnerPos.z - prevPZ) / safeDt;
      actualPartnerSpeed = actualPSpeed;
      const slope = terrainSlope(this.partnerPos.x, this.partnerPos.z);
      const fwdX = Math.sin(this.partnerYaw);
      const fwdZ = Math.cos(this.partnerYaw);
      const rightX = Math.cos(this.partnerYaw);
      const rightZ = -Math.sin(this.partnerYaw);
      if (!this.ambushMeleeActive) {
        this.partner.anchor.position.copy(this.partnerPos);
        this.partner.anchor.rotation.y = this.partnerYaw;
      }
      this.partner.setLocomotion({
        speed: actualPSpeed,
        maxSpeed: 7.4,
        turnRate: pTurn,
        slopePitch: -(slope.hx * fwdX + slope.hz * fwdZ) * 0.4,
        slopeRoll: (slope.hx * rightX + slope.hz * rightZ) * 0.34,
      });
      this.partner.update(dt, this.elapsed);
      if (this.partner.consumeStep() && actualPSpeed > 1.0) {
        const pSurf = this.detectSurface(this.partnerPos.x, this.partnerPos.z);
        if (pSurf === "water") {
          this.vfx.spawnDustPuff(this.partnerPos, 0x8beeff);
        }
      }
    }

    // 3. Wild Creature Roaming AI + Proximity Reactivity + Respawn + Aim Selection
    let aimCandidate: WildInstance | null = null;
    let aimDist = Infinity;
    const nearestTwoPos: THREE.Vector3[] = [];
    const nearestPondWilds: Array<{ x: number; z: number; speed: number; pondDist: number }> = [];
    const awaitingFirstHunt = this.isAwaitingFirstHuntTutorial();
    const canWildAggro =
      hasStarter &&
      !this.ui.isAnyOverlayOpen() &&
      !this.activeRivalIntro &&
      !this.activeRivalAmbush &&
      !this.firstHuntTutorial &&
      !awaitingFirstHunt &&
      !this.ambushTarget &&
      !this.sneakBusy &&
      !isInSafeSettlement(this.activeZoneId, this.tamerPos.x, this.tamerPos.z);
    let chargingBattleTarget: WildInstance | null = null;

    for (const [site, remaining] of this.pendingSites) {
      if (remaining > dt) {
        this.pendingSites.set(site, remaining - dt);
      } else {
        this.pendingSites.delete(site);
        void this.populateSite(site, this.zoneLoadSeq);
      }
    }

    for (const w of this.wilds) {
      const unlocked =
        !w.spec.guardianOnly || (this.state ? guardianUnlocked(this.state) : false);
      if (awaitingFirstHunt && w.spec.id === "r1-puffowl-1") {
        if (!w.active) {
          const wx = -1.6;
          const wz = -4.2;
          w.active = true;
          w.respawnTimer = 0;
          w.actor.resetFaint();
          w.pos.set(wx, terrainHeight(wx, wz), wz);
          w.target.copy(w.pos);
          w.actor.anchor.position.copy(w.pos);
          w.actor.anchor.visible = true;
        }
        w.waitTimer = 60;
        w.target.copy(w.pos);
      }
      if (!w.active) {
        if (unlocked && w.respawnTimer > 0) {
          w.respawnTimer -= dt;
          if (w.respawnTimer <= 0) {
            if (w.spec.site) {
              this.pendingSites.set(w.spec.site, 0);
              this.scene.remove(w.actor.anchor);
              w.actor.dispose();
              this.wilds = this.wilds.filter(other => other !== w);
              continue;
            }
            w.active = true;
            w.actor.resetFaint();
            w.pos.set(w.spec.homeX, terrainHeight(w.spec.homeX, w.spec.homeZ), w.spec.homeZ);
            w.actor.anchor.position.copy(w.pos);
            w.actor.anchor.visible = true;
          }
        }
        continue;
      }

      const distToTamer = w.pos.distanceTo(this.tamerPos);
      // Sleep & cull very distant wild actors so richly populated regions stay silky-smooth!
      if (distToTamer > 92) {
        if (w.actor.anchor.visible) w.actor.anchor.visible = false;
        continue;
      }
      if (!w.actor.anchor.visible) w.actor.anchor.visible = true;
      if (distToTamer < 11.5 && distToTamer < aimDist) {
        aimDist = distToTamer;
        aimCandidate = w;
      }

      // Do not wander out of the charge or overwrite the rendered stagger.
      if (this.ambushRecovery && w === this.ambushTarget) {
        w.actor.setLocomotion({ speed: 0 });
        w.actor.update(dt, this.elapsed);
        continue;
      }

      // Gentle wandering around habitat with actual-speed collision grounding
      w.waitTimer -= dt;
      w.reactCooldown = Math.max(0, w.reactCooldown - dt);
      w.aggroCooldown = Math.max(0, (w.aggroCooldown ?? 0) - dt);
      const prevWX = w.pos.x;
      const prevWY = w.pos.y;
      const prevWZ = w.pos.z;
      const toTargetX = w.target.x - w.pos.x;
      const toTargetZ = w.target.z - w.pos.z;
      const dTarget = Math.hypot(toTargetX, toTargetZ);
      let wTurn = 0;
      let triedWalking = false;

      if (distToTamer > 12) w.fled = false;
      const isTerritorial = !w.fled && w.spec.temperament === "territorial";
      const distFromHome = Math.hypot(w.pos.x - w.spec.homeX, w.pos.z - w.spec.homeZ);

      if (isTerritorial && canWildAggro && (w.aggroCooldown ?? 0) <= 0) {
        const wFwdX = Math.sin(w.yaw);
        const wFwdZ = Math.cos(w.yaw);
        const dxP = this.tamerPos.x - w.pos.x;
        const dzP = this.tamerPos.z - w.pos.z;
        const lenP = Math.hypot(dxP, dzP) || 1;
        const dotP = (wFwdX * dxP + wFwdZ * dzP) / lenP;

        if (!w.aggroState || w.aggroState === "idle") {
          const spotted =
            (distToTamer < 8.6 && dotP >= 0.15) || distToTamer < 4.6;
          if (spotted && distFromHome < 12.5) {
            w.aggroState = "alert";
            w.aggroTimer = 0.55;
            w.actor.playAction("cheer", { dur: 0.52 });
            this.sound.playUiPop(1.38);
          }
        }
      } else if (w.aggroState && w.aggroState !== "idle") {
        w.aggroState = "idle";
      }

      if (isTerritorial && w.aggroState === "alert") {
        // Threat notice beat: turn sharply toward intruder & flash '!' above the wildling's head
        const lookYaw = Math.atan2(this.tamerPos.x - w.pos.x, this.tamerPos.z - w.pos.z);
        const yDiff = wrapAngle(lookYaw - w.yaw);
        const yStep = yDiff * Math.min(1, dt * 12.0);
        w.yaw = wrapAngle(w.yaw + yStep);
        wTurn = yStep / safeDt;
        w.aggroTimer = (w.aggroTimer ?? 0) - dt;
        if (!alertBubblePos) {
          const headPos = w.actor.getWorldCenter().add(new THREE.Vector3(0, 0.95, 0));
          alertBubblePos = this.projectWorldToScreen(headPos);
        }
        if (distToTamer > 11.5) {
          w.aggroState = "idle";
          w.aggroCooldown = 3.0;
        } else if ((w.aggroTimer ?? 0) <= 0) {
          w.aggroState = "chasing";
          w.aggroDustTimer = 0;
        }
      } else if (isTerritorial && w.aggroState === "chasing") {
        // Aggressive pursuit (5.4 u/s — slower than 7.6 u/s sprint so kids can always escape!)
        if (distFromHome > 14.0 || distToTamer > 12.5) {
          w.aggroState = "idle";
          w.aggroCooldown = 4.2;
          w.target.set(w.spec.homeX, 0, w.spec.homeZ);
          w.waitTimer = 0;
        } else if (distToTamer < 2.25) {
          w.aggroState = "idle";
          chargingBattleTarget = w;
        } else {
          triedWalking = true;
          const dxP = this.tamerPos.x - w.pos.x;
          const dzP = this.tamerPos.z - w.pos.z;
          const lenP = Math.hypot(dxP, dzP) || 1;
          const chaseSpeed = 5.4;
          w.pos.x += (dxP / lenP) * chaseSpeed * dt;
          w.pos.z += (dzP / lenP) * chaseSpeed * dt;
          this.resolveActorMultiPass(w.pos, 0.5, 2);
          const wantYaw = Math.atan2(dxP, dzP);
          const yDiff = wrapAngle(wantYaw - w.yaw);
          const yStep = yDiff * Math.min(1, dt * 10);
          w.yaw = wrapAngle(w.yaw + yStep);
          wTurn = yStep / safeDt;
          w.aggroDustTimer = (w.aggroDustTimer ?? 0) + dt;
          if (w.aggroDustTimer >= 0.2) {
            w.aggroDustTimer = 0;
            this.vfx.spawnDustPuff(w.pos, 0xd9c39b);
          }
        }
      } else if (w.spec.temperament === "skittish" && distToTamer < 5 && distFromHome < w.spec.roamRadius) {
        w.yaw = Math.atan2(w.pos.x - this.tamerPos.x, w.pos.z - this.tamerPos.z);
        w.pos.x += Math.sin(w.yaw) * 2.5 * dt;
        w.pos.z += Math.cos(w.yaw) * 2.5 * dt;
        triedWalking = true;
        this.resolveActorMultiPass(w.pos, 0.5, 2);
      } else if (distToTamer < 3.8) {
        // Curious close-range acknowledgment: alert head/body turn + subtle playful hop or alert shift
        const lookYaw = Math.atan2(
          this.tamerPos.x - w.pos.x,
          this.tamerPos.z - w.pos.z,
        );
        const yDiff = wrapAngle(lookYaw - w.yaw);
        const yStep = yDiff * Math.min(1, dt * 6.0);
        w.yaw = wrapAngle(w.yaw + yStep);
        wTurn = yStep / safeDt;

        if (!w.wasNearTamer && w.reactCooldown <= 0) {
          w.actor.playAction("cheer", { dur: 0.7 });
          w.reactCooldown = 6.5;
        } else if (distToTamer < 2.2 && actualSpeed > 4.6) {
          // Gentle alert sidestep away when the Tamer sprints right up beside them
          const awayX = w.pos.x - this.tamerPos.x;
          const awayZ = w.pos.z - this.tamerPos.z;
          const awayLen = Math.hypot(awayX, awayZ) || 1;
          w.pos.x += (awayX / awayLen) * 1.7 * dt;
          w.pos.z += (awayZ / awayLen) * 1.7 * dt;
          this.resolveActorMultiPass(w.pos, 0.5, 2);
        }
        w.wasNearTamer = true;
      } else {
        if (distToTamer > 4.5) w.wasNearTamer = false;
        if (distToTamer < 4.8) {
          // Turn curiously toward the player at medium distance
          const lookYaw = Math.atan2(
            this.tamerPos.x - w.pos.x,
            this.tamerPos.z - w.pos.z,
          );
          const yDiff = wrapAngle(lookYaw - w.yaw);
          const yStep = yDiff * Math.min(1, dt * 4);
          w.yaw = wrapAngle(w.yaw + yStep);
          wTurn = yStep / safeDt;
        } else if (dTarget > 0.35 && w.waitTimer <= 0) {
          triedWalking = true;
          const desiredWSpeed = 1.45;
          w.pos.x += (toTargetX / dTarget) * desiredWSpeed * dt;
          w.pos.z += (toTargetZ / dTarget) * desiredWSpeed * dt;
          this.resolveActorMultiPass(w.pos, 0.5, 2);
          const wantYaw = Math.atan2(toTargetX, toTargetZ);
          const yDiff = wrapAngle(wantYaw - w.yaw);
          const yStep = yDiff * Math.min(1, dt * 6);
          w.yaw = wrapAngle(w.yaw + yStep);
          wTurn = yStep / safeDt;
        } else if (w.waitTimer <= 0) {
          w.waitTimer = 1.8 + Math.random() * 2.8;
          let tx = w.spec.homeX;
          let tz = w.spec.homeZ;
          for (let pickTry = 0; pickTry < 8; pickTry++) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * w.spec.roamRadius;
            const candX = w.spec.homeX + Math.cos(a) * r;
            const candZ = w.spec.homeZ + Math.sin(a) * r;
            if (!isInSafeSettlement(this.activeZoneId, candX, candZ, 3.0)) {
              tx = candX;
              tz = candZ;
              break;
            }
          }
          w.target.set(tx, 0, tz);
        }
      }

      // Hard safe-town boundary: wildlings may never wander, chase, or flee into any town!
      if (isInSafeSettlement(this.activeZoneId, w.pos.x, w.pos.z, 2.0)) {
        w.pos.set(prevWX, prevWY, prevWZ);
        if (w.aggroState && w.aggroState !== "idle") {
          w.aggroState = "idle";
          w.aggroCooldown = 3.5;
        }
        w.target.set(w.spec.homeX, 0, w.spec.homeZ);
        w.waitTimer = 0.6;
      }

      const actualWSpeed = Math.hypot(w.pos.x - prevWX, w.pos.z - prevWZ) / safeDt;
      if (triedWalking && actualWSpeed < 0.25) {
        // Blocked against a rock, town wall, or pond edge — pick a fresh roaming waypoint outside town
        w.waitTimer = 0.9 + Math.random() * 1.4;
        let tx = w.spec.homeX;
        let tz = w.spec.homeZ;
        for (let pickTry = 0; pickTry < 8; pickTry++) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * w.spec.roamRadius;
          const candX = w.spec.homeX + Math.cos(a) * r;
          const candZ = w.spec.homeZ + Math.sin(a) * r;
          if (!isInSafeSettlement(this.activeZoneId, candX, candZ, 3.0)) {
            tx = candX;
            tz = candZ;
            break;
          }
        }
        w.target.set(tx, 0, tz);
      }

      const wSlope = terrainSlope(w.pos.x, w.pos.z);
      const wFwdX = Math.sin(w.yaw);
      const wFwdZ = Math.cos(w.yaw);
      const wRightX = Math.cos(w.yaw);
      const wRightZ = -Math.sin(w.yaw);

      w.actor.anchor.position.copy(w.pos);
      w.actor.anchor.rotation.y = w.yaw;
      w.actor.setLocomotion({
        speed: actualWSpeed,
        maxSpeed: w.aggroState === "chasing" ? 5.6 : 3.4,
        turnRate: wTurn,
        slopePitch: -(wSlope.hx * wFwdX + wSlope.hz * wFwdZ) * 0.38,
        slopeRoll: (wSlope.hx * wRightX + wSlope.hz * wRightZ) * 0.32,
      });
      w.actor.update(dt, this.elapsed);
      w.actor.setHighlight(this.sneakAiming && aimCandidate === w);

      if (nearestTwoPos.length < 2 && distToTamer < 12) {
        nearestTwoPos.push(w.pos);
      }
      const wc = this.getWaterCenter();
      const pondDist = Math.hypot(w.pos.x - wc.x, w.pos.z - wc.z);
      nearestPondWilds.push({ x: w.pos.x, z: w.pos.z, speed: actualWSpeed, pondDist });
    }

    this.ui.setWorldAlertBubble(alertBubblePos, "!");
    if (chargingBattleTarget) {
      this.startBattle(chargingBattleTarget, undefined, undefined, true);
      return;
    }

    // 3b. Update 3D NPCs (breathing, head-tracking player) + live Plaza Starters before choosing!
    for (const entry of this.starterShowcase) {
      if (entry.actor.anchor.visible) {
        entry.actor.update(dt, this.elapsed);
      }
    }
    let sightAggroNpc = !overlayBlocking && hasStarter && !this.ambushTarget && !this.sneakBusy
      ? this.nearbyChestGuard() : null;
    let rivalAmbushNpc: WorldNpcInstance | null = null;
    for (const n of this.npcs) {
      if (n.aggroCooldown > 0) n.aggroCooldown = Math.max(0, n.aggroCooldown - dt);
      if (n.actor.anchor.visible) {
        n.actor.update(dt, this.elapsed, this.tamerPos);
      }

      if (
        !overlayBlocking &&
        !this.activeRivalAmbush &&
        !this.activeRivalIntro &&
        !this.stagedRivalNpc &&
        !sightAggroNpc &&
        !rivalAmbushNpc &&
        n.kind === "trainer" &&
        n.trainer &&
        n.aggroCooldown <= 0 &&
        this.state &&
        !this.state.defeatedTrainers.includes(n.trainer.id) &&
        !findLockedGateForTrainer(n.trainer.id, this.state)
      ) {
        const dx = this.tamerPos.x - n.pos.x;
        const dz = this.tamerPos.z - n.pos.z;
        const dist = Math.hypot(dx, dz);

        // Rivals stay hidden until you hit their route choke point, then burst out for a surprise ambush!
        if (n.trainer.role === "rival" && hasStarter && !rivalHasLeft(n.trainer.id, this.state)) {
          const inR1Choke =
            n.trainer.id === "tr_r1_rival1" &&
            this.activeZoneId === "r1_sunmeadow" &&
            ((this.tamerPos.x >= 72 && this.tamerPos.z >= 75) ||
              (this.tamerPos.x >= 68 && dist < 12));
          const inR2Choke =
            n.trainer.id === "tr_r2_rival2" &&
            this.activeZoneId === "r2_driftglass" &&
            ((this.tamerPos.x >= 84 && Math.abs(this.tamerPos.z - 6) <= 22) ||
              (this.tamerPos.x >= 80 && dist < 12));
          const inR3Choke =
            n.trainer.id === "tr_r3_rival3" &&
            this.activeZoneId === "r3_canopy" &&
            (dist < 13.5 ||
              (this.tamerPos.x >= 28 &&
                this.tamerPos.x <= 56 &&
                this.tamerPos.z <= -24 &&
                this.tamerPos.z >= -44));
          const inR4Choke =
            n.trainer.id === "tr_r4_rival4" &&
            this.activeZoneId === "r4_cindersteppe" &&
            (dist < 13.5 ||
              (this.tamerPos.x >= 30 &&
                this.tamerPos.x <= 56 &&
                this.tamerPos.z <= -26 &&
                this.tamerPos.z >= -48));
          const inR5Choke =
            n.trainer.id === "tr_r5_rival5" &&
            this.activeZoneId === "r5_frostspire" &&
            (dist < 13.5 ||
              (this.tamerPos.x >= 26 &&
                this.tamerPos.x <= 56 &&
                this.tamerPos.z <= -26 &&
                this.tamerPos.z >= -48));
          const inC1Choke =
            n.trainer.id === "tr_c1_rival6" &&
            this.activeZoneId === "c1_starfall_citadel" &&
            (dist < 12.5 ||
              (this.tamerPos.x >= 42 &&
                this.tamerPos.x <= 64 &&
                this.tamerPos.z >= 2 &&
                this.tamerPos.z <= 22));
          if (inR1Choke || inR2Choke || inR3Choke || inR4Choke || inR5Choke || inC1Choke) {
            rivalAmbushNpc = n;
          }
        } else if (n.trainer.guardsRoute) {
          if (hasStarter && !this.ambushTarget && !this.sneakBusy &&
              routeGuardSpots(n.trainer, this.tamerPos.x, this.tamerPos.z)) {
            sightAggroNpc = n;
          }
        } else if (
          n.trainer.role === "gatekeeper" ||
          n.trainer.role === "villain_grunt" ||
          n.trainer.role === "villain_boss"
        ) {
          if (dist < Math.min(5.6, n.trainer.lineOfSightRadius ?? 5.2) && dist > 0.6) {
            const fwdX = Math.sin(n.baseYaw);
            const fwdZ = Math.cos(n.baseYaw);
            const dot = (dx * fwdX + dz * fwdZ) / dist;
            if (dot > 0.55) {
              sightAggroNpc = n;
            }
          }
        }
      }
    }
    if (rivalAmbushNpc) {
      rivalAmbushNpc.aggroCooldown = 8.0;
      this.keys.clear();
      this.tamerVel.set(0, 0, 0);
      this.sound.playUiPop(1.52);
      const spawnPos = this.getRivalAmbushSpawn(
        rivalAmbushNpc.trainer!.id,
        this.activeZoneId,
      );
      const rPos = rivalAmbushNpc.actor.anchor.position;
      rPos.copy(spawnPos);
      rivalAmbushNpc.actor.anchor.visible = true;
      rivalAmbushNpc.actor.setWalking(false);
      this.stagedRivalNpc = rivalAmbushNpc;
      const toPlayerX = this.tamerPos.x - rPos.x;
      const toPlayerZ = this.tamerPos.z - rPos.z;
      const toPlayerDist = Math.max(0.01, Math.hypot(toPlayerX, toPlayerZ));
      rivalAmbushNpc.actor.setFacing(Math.atan2(toPlayerX, toPlayerZ));
      const stopDist = Math.min(2.5, Math.max(1.9, toPlayerDist - 0.4));
      const stopX = this.tamerPos.x - (toPlayerX / toPlayerDist) * stopDist;
      const stopZ = this.tamerPos.z - (toPlayerZ / toPlayerDist) * stopDist;
      this.activeRivalAmbush = {
        phase: "alert",
        elapsed: 0,
        rivalNpc: rivalAmbushNpc,
        waypoints: [
          new THREE.Vector3(stopX, terrainHeight(stopX, stopZ, this.activeZoneId), stopZ),
        ],
        wpIndex: 0,
        dustTimer: 0,
      };
    } else if (sightAggroNpc) {
      sightAggroNpc.aggroCooldown = 6.0;
      this.interactWithTrainer(sightAggroNpc, true);
    }

    // 3c. Update Beacon Town Meadow Pasture Wildlings gently wandering inside the paddock!
    for (const p of this.pastureActors) {
      p.waitTimer -= dt;
      if (p.waitTimer <= 0) {
        p.waitTimer = 2.5 + Math.random() * 3.5;
        p.target.set(
          -26.2 + Math.random() * 8.4,
          0,
          -35.6 + Math.random() * 7.2,
        );
      }
      const dx = p.target.x - p.pos.x;
      const dz = p.target.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      let spd = 0;
      if (d > 0.35) {
        spd = 1.45;
        const step = Math.min(d, spd * dt);
        p.pos.x += (dx / d) * step;
        p.pos.z += (dz / d) * step;
        p.yaw = wrapAngle(p.yaw + wrapAngle(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 6));
      }
      p.pos.y = terrainHeight(p.pos.x, p.pos.z);
      p.actor.anchor.position.copy(p.pos);
      p.actor.anchor.rotation.y = p.yaw;
      p.actor.setLocomotion({ speed: spd, maxSpeed: 4.0 });
      p.actor.update(dt, this.elapsed);
    }

    // 3d. Auto-trigger Region 1 Mossy Rune Plates when stepped on!
    if (!overlayBlocking && this.state) {
      for (const sw of SANCTUM_SWITCHES) {
        if (sw.zoneId !== this.activeZoneId) continue;
        if (sw.kind !== "rune_plate") continue;
        if (this.state.storyFlags.includes(sw.flagId)) continue;
        if (Math.hypot(this.tamerPos.x - sw.x, this.tamerPos.z - sw.z) < 2.15) {
          void this.activateSanctumSwitch(sw);
        }
      }
    }

    // Update parting grass around Tamer, partner, and up to 2 nearby wild creatures!
    const grassActors: Array<{ x: number; z: number; r?: number }> = [
      { x: this.tamerPos.x, z: this.tamerPos.z, r: 0.7 },
      { x: this.partnerPos.x, z: this.partnerPos.z, r: 0.65 },
    ];
    for (const np of nearestTwoPos) {
      grassActors.push({ x: np.x, z: np.z, r: 0.65 });
    }
    this.world.setActorPositions(grassActors);

    // Feed active actor positions & speeds to water-ripple shader hook
    nearestPondWilds.sort((a, b) => a.pondDist - b.pondDist);
    const waterActors: Array<{ x: number; z: number; speed: number; airborne?: boolean }> = [
      {
        x: this.tamerPos.x,
        z: this.tamerPos.z,
        speed: this.computeWaterInputSpeed(this.lastActualSpeed, this.tamerAirborne),
        airborne: this.tamerAirborne,
      },
    ];
    if (this.partner) {
      waterActors.push({
        x: this.partnerPos.x,
        z: this.partnerPos.z,
        speed: actualPartnerSpeed,
        airborne: false,
      });
    }
    for (let i = 0; i < Math.min(2, nearestPondWilds.length); i++) {
      waterActors.push({
        x: nearestPondWilds[i].x,
        z: nearestPondWilds[i].z,
        speed: nearestPondWilds[i].speed,
        airborne: false,
      });
    }
    this.world.setWaterActors(waterActors);

    // 4. Sneak Aim Parabolic Capture Orb Preview
    if (this.sneakAiming) {
      this.sneakTarget = aimCandidate;
      const from = this.tamer
        ? this.tamer.getCastOrigin()
        : this.tamerPos.clone().add(new THREE.Vector3(0, 1.2, 0));
      if (aimCandidate) {
        this.vfx.showAimArc(from, aimCandidate.actor.getWorldCenter(), true);
        this.ui.setAimIndicator(
          true,
          `Sneak Aim Locked: ${MONSTER_SPECIES[aimCandidate.spec.speciesId].name}. Release to Throw!`,
        );
      } else {
        const fwd = new THREE.Vector3(
          this.tamerPos.x + Math.sin(this.tamerYaw) * 6.5,
          terrainHeight(
            this.tamerPos.x + Math.sin(this.tamerYaw) * 6.5,
            this.tamerPos.z + Math.cos(this.tamerYaw) * 6.5,
          ) + 0.3,
          this.tamerPos.z + Math.cos(this.tamerYaw) * 6.5,
        );
        this.vfx.showAimArc(from, fwd, false);
        this.ui.setAimIndicator(true, "Move closer to a Wildling!");
      }
    }

    // 5. Contextual Interaction Prompt: cleanly separate [E] World Interactables vs [F] Wild Combat
    const nearCollectible = this.state
      ? WORLD_COLLECTIBLES.find(
          (c) =>
            c.zoneId === this.activeZoneId &&
            !this.state!.collectedItems.includes(c.id) &&
            Math.hypot(this.tamerPos.x - c.x, this.tamerPos.z - c.z) < 2.8,
        )
      : undefined;
    const nearSwitch = this.state
      ? SANCTUM_SWITCHES.find(
          (sw) =>
            sw.zoneId === this.activeZoneId &&
            !this.state!.storyFlags.includes(sw.flagId) &&
            Math.hypot(this.tamerPos.x - sw.x, this.tamerPos.z - sw.z) < 3.0,
        )
      : undefined;
    let nearNpc: WorldNpcInstance | null = null;
    let nearNpcDist = 3.8;
    for (const n of this.npcs) {
      if (!n.actor.anchor.visible) continue;
      const p = n.actor.anchor.position;
      const d = Math.hypot(this.tamerPos.x - p.x, this.tamerPos.z - p.z);
      if (d < nearNpcDist) {
        nearNpcDist = d;
        nearNpc = n;
      }
    }
    const nearWayArch = WAY_ARCHES.find(
      (a) =>
        a.zoneId === this.activeZoneId &&
        Math.hypot(this.tamerPos.x - a.x, this.tamerPos.z - a.z) < 4.5,
    );
    const nearChest = this.world.chests.find(
      (c) => !c.opened && Math.hypot(this.tamerPos.x - c.x, this.tamerPos.z - c.z) < 2.9,
    );
    const nearCampfire = this.world.campfires.find(
      (c) => Math.hypot(this.tamerPos.x - c.x, this.tamerPos.z - c.z) < 3.3,
    );
    const dShrine =
      this.activeZoneId === "r1_sunmeadow"
        ? Math.hypot(
            this.tamerPos.x - this.world.shrinePos.x,
            this.tamerPos.z - this.world.shrinePos.z,
          )
        : 999;
    const dCompass =
      this.activeZoneId === "r1_sunmeadow"
        ? Math.hypot(
            this.tamerPos.x - this.world.compassPos.x,
            this.tamerPos.z - this.world.compassPos.z,
          )
        : 999;

    let nextWorldInteract: typeof this.worldInteractAction = null;
    if (nearCollectible) {
      nextWorldInteract = {
        kind: "collectible",
        label: `[E] Pick up ${nearCollectible.label}`,
        run: () => void this.collectWorldItem(nearCollectible),
      };
    } else if (nearSwitch) {
      nextWorldInteract = {
        kind: "switch",
        label: `[E] Activate ${nearSwitch.label}`,
        run: () => void this.activateSanctumSwitch(nearSwitch),
      };
    } else if (this.nearCraftBench()) {
      nextWorldInteract = {
        kind: "craft",
        label: "[E] Make supplies at the Craft Bench",
        run: () => this.openCraftBench(),
      };
    } else if (nearNpc && !(nearCampfire?.id === "camp_town" &&
      Math.hypot(this.tamerPos.x - nearCampfire.x, this.tamerPos.z - nearCampfire.z) < nearNpcDist)) {
      const npcRef = nearNpc;
      if (npcRef.kind === "friendly" && npcRef.friendly) {
        nextWorldInteract = {
          kind: "npc",
          label: `[E] Talk to ${npcRef.friendly.name}`,
          run: () => this.interactWithFriendlyNpc(npcRef),
        };
      } else if (npcRef.trainer && this.state) {
        const tName = resolveTrainerName(npcRef.trainer, this.state.gender);
        const beaten = this.state.defeatedTrainers.includes(npcRef.trainer.id);
        nextWorldInteract = {
          kind: "npc",
          label: beaten ? `[E] Chat with ${tName}` : `[E] Challenge ${tName}`,
          run: () => this.interactWithTrainer(npcRef, false),
        };
      }
    } else if (nearWayArch) {
      const archRef = nearWayArch;
      const open =
        archRef.targetZoneId !== null &&
        (!archRef.unlockRequiresBadgeId ||
          Boolean(this.state && isCompassBadgeActivated(archRef.unlockRequiresBadgeId, this.state)));
      nextWorldInteract = {
        kind: "wayarch",
        label: open
          ? `[E] Travel through ${archRef.label} to ${archRef.targetRegionName}`
          : `[E] Inspect ${archRef.label}`,
        run: () => this.useWayArch(archRef),
      };
    } else if (nearChest) {
      const guard = this.state && undefeatedChestGuard(nearChest.id, this.state.defeatedTrainers);
      nextWorldInteract = {
        kind: "chest",
        label: guard && this.state ? `[E] Challenge ${resolveTrainerName(guard, this.state.gender)}` : `[E] Unlock ${nearChest.label}`,
        run: () => void this.tryOpenChest(nearChest),
      };
    } else if (nearCampfire) {
      nextWorldInteract = {
        kind: "campfire",
        label: `[E] Rest at ${nearCampfire.label} Campfire`,
        run: () => this.openCampfireMenu(nearCampfire.label),
      };
    } else if (dCompass < 6.4) {
      const pendingCompass = this.state ? getPendingCompassBadges(this.state) : [];
      nextWorldInteract = {
        kind: "compass",
        label:
          pendingCompass.length > 0
            ? `[E] Activate ${BADGES[pendingCompass[0]].name} on the Grand Compass`
            : "[E] Inspect Grand Compass",
        run: () => void this.interactWithGrandCompass(),
      };
    } else if (dShrine < 3.6) {
      nextWorldInteract = {
        kind: "shrine",
        label: "[E] Inspect 3D Field Atlas",
        run: () => void this.openBestiary(),
      };
    }
    this.worldInteractAction = nextWorldInteract;

    // Use the exact same shared wild target helper as [F] so prompt & strike are 100% synchronized!
    const combatWild = this.findBestWildCombatTarget(13.5);
    let nextCtx: { label: string; run: () => void } | null = null;
    if (nextWorldInteract) {
      nextCtx = {
        label: nextWorldInteract.label,
        run: nextWorldInteract.run,
      };
    } else if (combatWild) {
      const sp = MONSTER_SPECIES[combatWild.spec.speciesId];
      const target = combatWild;
      nextCtx = {
        label: this.ui.touch
          ? `Attack ${sp.name} · Lv ${target.spec.level}`
          : `[F] / Click: Strike Wild ${sp.name} (Lv ${target.spec.level}) into Battle · Hold [Q] Sneak Orb`,
        run: () => this.launchOverworldAmbush(target),
      };
    }

    if (this.compassActivating || this.firstHuntTutorial) {
      nextCtx = null;
    }

    this.contextAction = nextCtx;
    this.hudSyncTimer += dt;
    this.minimapSyncTimer += dt;
    if (
      (nextCtx?.label ?? null) !== this.lastPromptLabel ||
      this.hudSyncTimer > 0.6
    ) {
      this.lastPromptLabel = nextCtx?.label ?? null;
      this.hudSyncTimer = 0;
      this.syncExploreHud();
    } else if (this.minimapSyncTimer >= 0.06) {
      this.minimapSyncTimer = 0;
      this.ui.updateMinimap(this.buildMinimapFrame());
    }

    // 6. Smooth Inkwell 3/4 Follow Camera + Tamer-centered crisp shadows
    if (this.exploreCamTransition) {
      const tr = this.exploreCamTransition;
      tr.elapsed += dt;
      const yawDiff = Math.atan2(
        Math.sin(tr.targetYaw - this.camYaw),
        Math.cos(tr.targetYaw - this.camYaw),
      );
      const panLambda = 5.0;
      const factor = 1 - Math.exp(-panLambda * dt);
      this.camYaw += yawDiff * factor;
      this.camPitch = THREE.MathUtils.damp(this.camPitch, tr.targetPitch, panLambda, dt);
      this.camDist = THREE.MathUtils.damp(this.camDist, tr.targetDist, panLambda, dt);
      if (
        tr.elapsed > 1.8 ||
        (Math.abs(yawDiff) < 0.004 &&
          Math.abs(this.camPitch - tr.targetPitch) < 0.004 &&
          Math.abs(this.camDist - tr.targetDist) < 0.02)
      ) {
        this.camYaw = tr.targetYaw;
        this.camPitch = tr.targetPitch;
        this.camDist = tr.targetDist;
        this.exploreCamTransition = null;
      }
    }
    this.world.updateShadowFocus(this.tamerPos.x, this.tamerPos.z);
    const look = new THREE.Vector3(
      this.tamerPos.x,
      this.tamerPos.y + 1.35,
      this.tamerPos.z,
    );
    let focus = 0;
    if (ceremony && this.dialogueLookTarget) {
      const age = this.elapsed - ceremony.start;
      focus = THREE.MathUtils.smoothstep(age, 0, .34) * (1 - THREE.MathUtils.smoothstep(age, 1.48, 1.85));
      const center = this.world.compassPos;
      const target = center.clone().lerp(this.dialogueLookTarget, .4);
      target.y = center.y + 1.15;
      look.lerp(target, focus);
    }
    this.camLookTarget.lerp(look, Math.min(1, dt * 8));
    this.positionOrbitCamera(this.camLookTarget, THREE.MathUtils.lerp(this.camDist, 10, focus),
      THREE.MathUtils.lerp(this.camPitch, .47, focus));
  }

  private updateStarterCamera(dt: number) {
    const sh = this.world.shrinePos;
    const cer = this.starterCeremony;

    for (const entry of this.starterShowcase) {
      entry.actor.update(dt, this.elapsed);
    }

    if (cer) {
      if (cer.phase === "walking") {
        cer.elapsed += dt;
        const u = THREE.MathUtils.clamp(cer.elapsed / Math.max(0.2, cer.duration), 0, 1);
        const s = u * u * (3 - 2 * u); // smoothstep ease-in-out

        // Smoothly walk Professor Ares right over beside the 3 starters!
        if (cer.aresNpc) {
          const prevA = cer.aresNpc.actor.anchor.position.clone();
          const nextA = cer.aresStart.clone().lerp(cer.aresTarget, s);
          nextA.y = terrainHeight(nextA.x, nextA.z);
          cer.aresNpc.actor.anchor.position.copy(nextA);
          const adx = nextA.x - prevA.x;
          const adz = nextA.z - prevA.z;
          if (Math.hypot(adx, adz) > 0.002) {
            cer.aresNpc.actor.setFacing(Math.atan2(adx, adz));
          }
          cer.aresNpc.actor.setWalking(u < 0.96);
          cer.aresNpc.actor.update(dt, this.elapsed, this.tamerPos);
        }

        // Smoothly walk the player explorer right alongside Professor Ares to Welcome Plaza!
        const prevT = this.tamerPos.clone();
        cer.tamerPath.getPointAt(s, this.tamerPos);
        this.tamerPos.y = terrainHeight(this.tamerPos.x, this.tamerPos.z);
        const tdx = this.tamerPos.x - prevT.x;
        const tdz = this.tamerPos.z - prevT.z;
        const moveSpeed = Math.hypot(tdx, tdz) / Math.max(dt, 0.008);
        if (Math.hypot(tdx, tdz) > 0.002) {
          this.tamerYaw = Math.atan2(tdx, tdz);
        }
        if (this.tamer) {
          this.tamer.anchor.position.copy(this.tamerPos);
          this.tamer.anchor.rotation.y = this.tamerYaw;
          this.tamer.setLocomotion({ speed: u < 0.96 ? Math.min(4.8, moveSpeed) : 0, maxSpeed: 6.5 });
          this.tamer.update(dt, this.elapsed);
        }

        // Smoothly glide camera into the sunny 3/4 ceremony view!
        const yawDiff = Math.atan2(
          Math.sin(cer.camTargetYaw - cer.camStartYaw),
          Math.cos(cer.camTargetYaw - cer.camStartYaw),
        );
        this.camYaw = cer.camStartYaw + yawDiff * s;
        this.camPitch = THREE.MathUtils.lerp(cer.camStartPitch, cer.camTargetPitch, s);
        this.camDist = THREE.MathUtils.lerp(cer.camStartDist, cer.camTargetDist, s);

        if (u >= 1) {
          cer.phase = "picking";
          if (cer.aresNpc) {
            cer.aresNpc.actor.setWalking(false);
            cer.aresNpc.actor.setFacing(Math.atan2(sh.x - cer.aresTarget.x, sh.z - cer.aresTarget.z));
            cer.aresNpc.actor.playEmote("wave");
          }
          this.tamerYaw = Math.atan2(sh.x - this.tamerPos.x, sh.z - this.tamerPos.z);
          if (this.tamer) {
            this.tamer.anchor.rotation.y = this.tamerYaw;
            this.tamer.setLocomotion({ speed: 0, maxSpeed: 6.5 });
          }
          for (const entry of this.starterShowcase) {
            entry.actor.playAction("cheer");
            this.vfx.spawnDustPuff(entry.actor.anchor.position, 0xfff3c8);
          }
          this.focusStarter("emberfox");
          this.ui.showStarterShrine(this.state?.name ?? "Explorer", "emberfox");
        }
      } else {
        // Picking phase: keep Tamer, Professor Ares, and all town NPCs alive & looking at the selected starter!
        const focusEntry = this.starterShowcase.find((e) => e.speciesId === cer.focusSpeciesId);
        const focusPos = focusEntry ? focusEntry.actor.anchor.position : sh;
        if (this.tamer) {
          const desiredYaw = Math.atan2(focusPos.x - this.tamerPos.x, focusPos.z - this.tamerPos.z);
          const diff = Math.atan2(Math.sin(desiredYaw - this.tamerYaw), Math.cos(desiredYaw - this.tamerYaw));
          this.tamerYaw += diff * Math.min(1, dt * 6);
          this.tamer.anchor.rotation.y = this.tamerYaw;
          this.tamer.setLocomotion({ speed: 0, maxSpeed: 6.5 });
          this.tamer.update(dt, this.elapsed);
        }
        if (cer.aresNpc) {
          cer.aresNpc.actor.update(dt, this.elapsed, focusPos);
        }
      }
      for (const n of this.npcs) {
        if (n !== cer.aresNpc && n.actor.anchor.visible) {
          n.actor.update(dt, this.elapsed, this.tamerPos);
        }
      }

      const focusEntry =
        cer.phase === "picking"
          ? this.starterShowcase.find((e) => e.speciesId === cer.focusSpeciesId)
          : null;
      const lookX = focusEntry ? THREE.MathUtils.lerp(sh.x - 0.5, focusEntry.actor.anchor.position.x, 0.28) : sh.x - 0.55;
      const lookZ = focusEntry ? THREE.MathUtils.lerp(sh.z + 0.1, focusEntry.actor.anchor.position.z, 0.28) : sh.z + 0.25;
      this.world.updateShadowFocus(sh.x, sh.z);
      const target = new THREE.Vector3(lookX, terrainHeight(lookX, lookZ) + 0.72, lookZ);
      this.camLookTarget.lerp(target, Math.min(1, dt * 6));
      this.positionOrbitCamera(this.camLookTarget, this.camDist, this.camPitch);
      return;
    }

    this.world.updateShadowFocus(sh.x, sh.z);
    const target = new THREE.Vector3(
      sh.x,
      terrainHeight(sh.x, sh.z) + 0.56,
      sh.z,
    );
    this.camLookTarget.lerp(target, Math.min(1, dt * 6));
    this.positionOrbitCamera(this.camLookTarget, this.camDist, this.camPitch);
  }

  private updateBattle(dt: number, rawDt = dt) {
    if (this.rivalExit) return this.rivalExit(dt);
    // Keep stationary battle actors strictly flush with live Wildreach terrain (zero floating or sinking)
    if (this.battle) {
      if (this.partner && !this.partner.isMeleeActive()) {
        this.partnerPos.y = terrainHeight(this.partnerPos.x, this.partnerPos.z);
        this.partner.anchor.position.copy(this.partnerPos);
      }
      if (!this.battle.wild.actor.isMeleeActive()) {
        this.battle.wild.pos.y = terrainHeight(this.battle.wild.pos.x, this.battle.wild.pos.z);
        this.battle.wild.actor.anchor.position.copy(this.battle.wild.pos);
      }
    }
    this.tamer?.update(dt, this.elapsed);
    this.partner?.update(dt, this.elapsed, rawDt);
    this.battle?.wild.actor.update(dt, this.elapsed, rawDt);
    if (this.battle?.trainer) {
      this.battle.trainer.npc.actor.update(dt, this.elapsed, this.partnerPos);
    }
    if (this.battle) {
      if (this.battle.pendingCounterTimer !== undefined && this.battle.pendingCounterTimer > 0) {
        this.battle.pendingCounterTimer -= dt;
        if (this.battle.pendingCounterTimer <= 0) {
          this.battle.pendingCounterTimer = undefined;
          this.executeWildCounterattack();
        }
      }
      this.world.updateShadowFocus(this.battle.center.x, this.battle.center.z);
      const pPos = this.partner ? this.partner.anchor.position : this.partnerPos;
      const wPos = this.battle.wild.actor.anchor.position;
      this.world.setActorPositions([
        { x: pPos.x, z: pPos.z, r: 0.7 },
        { x: wPos.x, z: wPos.z, r: 0.7 },
        { x: this.tamerPos.x, z: this.tamerPos.z, r: 0.65 },
      ]);
      this.world.setWaterActors([
        { x: this.tamerPos.x, z: this.tamerPos.z, speed: 0, airborne: false },
        { x: this.partnerPos.x, z: this.partnerPos.z, speed: 0, airborne: false },
        { x: this.battle.wild.pos.x, z: this.battle.wild.pos.z, speed: 0, airborne: false },
      ]);
      const meleeActive = Boolean(
        this.partner?.isMeleeActive() || this.battle.wild.actor.isMeleeActive(),
      );
      if (this.battleCamBiasHold > 0) {
        this.battleCamBiasHold = Math.max(0, this.battleCamBiasHold - rawDt);
      } else if (!meleeActive) {
        this.battleCamBiasWeight = THREE.MathUtils.damp(this.battleCamBiasWeight, 0, 5.5, rawDt);
        this.battleDistOffset = THREE.MathUtils.damp(this.battleDistOffset, 0, 4.8, rawDt);
        this.exposureTarget = this.getBaseExposure();
      }
      if (meleeActive) {
        const pCenter = this.partner
          ? this.partner.getWorldCenter()
          : this.partnerPos.clone().add(new THREE.Vector3(0, 0.85, 0));
        const wCenter = this.battle.wild.actor.getWorldCenter();
        const meleeMid = pCenter.clone().add(wCenter).multiplyScalar(0.5);
        this.battleCamBiasPos.lerp(meleeMid, 1 - Math.exp(-7.5 * rawDt));
        if (this.battleCamBiasHold <= 0) {
          this.battleCamBiasWeight = THREE.MathUtils.damp(
            this.battleCamBiasWeight,
            0.14,
            6.5,
            rawDt,
          );
          this.battleDistOffset = THREE.MathUtils.damp(this.battleDistOffset, 0, 4.8, rawDt);
          this.exposureTarget = this.getBaseExposure();
        }
      }
      // Smoothly pan & dolly from the explore angle to the nearest battle side angle (zero jarring cut!)
      if (this.battleCamTransition) {
        const tr = this.battleCamTransition;
        tr.elapsed += rawDt;
        const yawDiff = Math.atan2(
          Math.sin(tr.targetYaw - this.camYaw),
          Math.cos(tr.targetYaw - this.camYaw),
        );
        const panLambda = 4.6;
        const factor = 1 - Math.exp(-panLambda * rawDt);
        this.camYaw += yawDiff * factor;
        this.camPitch = THREE.MathUtils.damp(this.camPitch, tr.targetPitch, panLambda, rawDt);
        this.camDist = THREE.MathUtils.damp(this.camDist, tr.targetDist, panLambda, rawDt);
        if (
          tr.elapsed > 1.8 ||
          (Math.abs(yawDiff) < 0.004 &&
            Math.abs(this.camPitch - tr.targetPitch) < 0.004 &&
            Math.abs(this.camDist - tr.targetDist) < 0.02)
        ) {
          this.camYaw = tr.targetYaw;
          this.camPitch = tr.targetPitch;
          this.camDist = tr.targetDist;
          this.battleCamTransition = null;
        }
      }
      const look = new THREE.Vector3(
        this.battle.center.x,
        this.battle.center.y + 0.86,
        this.battle.center.z,
      );
      const clampedBiasWeight = THREE.MathUtils.clamp(this.battleCamBiasWeight, 0, 0.22);
      if (clampedBiasWeight > 0.01) {
        look.lerp(this.battleCamBiasPos, clampedBiasWeight);
      }
      const lookLambda = this.battleCamTransition ? 5.2 : 8.5;
      this.camLookTarget.lerp(look, 1 - Math.exp(-lookLambda * rawDt));
      const clampedDistOffset = Math.max(-0.35, this.battleDistOffset);
      const dynDist = THREE.MathUtils.clamp(this.camDist + clampedDistOffset, 5.0, 14.5);
      this.positionOrbitCamera(this.camLookTarget, dynDist, this.camPitch);
      this.camera.updateMatrixWorld(true);
      this.syncBattleHudSideAlignment();
      this.sound.updateSpatialAmbience(
        this.battle.center.x,
        this.battle.center.z,
        this.getActiveCampfirePos(),
        this.getWaterCenter(),
        Math.cos(this.camYaw),
        -Math.sin(this.camYaw),
      );
    }
  }

  private updateBestiary(dt: number) {
    this.bestiaryActor?.update(dt, this.elapsed);
    if (!this.dragging) {
      this.camYaw += dt * 0.22;
    }
    const look = new THREE.Vector3(0, 0.85, 0);
    this.positionOrbitCamera(look, this.camDist, this.camPitch);
  }

  private updateEvolution(dt: number) {
    const st = this.evolutionStage;
    if (!st) return;
    st.phaseTime += dt;
    st.oldActor.update(dt, this.elapsed);
    st.newActor.update(dt, this.elapsed);

    if (st.phase === "intro" || st.phase === "pulsing") {
      const speedMult = st.phase === "pulsing" ? 2.4 + st.pulseIntensity * 3.8 : 1.0;
      st.ring1.rotation.z += dt * 1.4 * speedMult;
      st.ring1.position.y = 0.55 + Math.sin(this.elapsed * 3.1) * 0.35;
      st.ring2.rotation.z -= dt * 1.8 * speedMult;
      st.ring2.position.y = 1.15 + Math.cos(this.elapsed * 2.6) * 0.35;
      st.ring1.scale.setScalar(1 + st.pulseIntensity * 0.16);
      st.ring2.scale.setScalar(1 - st.pulseIntensity * 0.12);
      st.glowLight.intensity = 1.8 + st.pulseIntensity * 5.2;

      // Spiraling 3D golden light orbs orbiting up around the silhouette!
      for (const orb of st.orbs) {
        orb.angle += dt * orb.speed * speedMult;
        orb.y = (orb.y + dt * (0.85 + st.pulseIntensity * 1.6)) % 2.4;
        const r = orb.radius * (1 - st.pulseIntensity * 0.32);
        orb.mesh.position.set(
          Math.cos(orb.angle) * r,
          orb.y,
          Math.sin(orb.angle) * r,
        );
      }

      if (st.phase === "pulsing") {
        st.scalePulse = THREE.MathUtils.damp(st.scalePulse, 1.0, 12, dt);
        st.oldActor.anchor.scale.setScalar(st.scalePulse);
        st.newActor.anchor.scale.setScalar(st.scalePulse);
        this.camYaw += dt * (0.45 + st.pulseIntensity * 0.65);
        this.camDist = THREE.MathUtils.damp(this.camDist, st.targetDist * 0.86, 3.2, dt);
      } else {
        this.camYaw += dt * 0.25;
        this.camDist = THREE.MathUtils.damp(this.camDist, st.targetDist, 3.5, dt);
      }
    } else if (st.phase === "revealed") {
      // Celebratory 3D starburst explosion & smooth hero orbit around the evolved Wildling!
      for (const orb of st.orbs) {
        orb.mesh.position.addScaledVector(orb.burstVel, dt);
        orb.mesh.scale.setScalar(Math.max(0.001, 1 - st.phaseTime * 0.85));
      }
      st.ring1.scale.setScalar(1 + st.phaseTime * 2.8);
      st.ring2.scale.setScalar(1 + st.phaseTime * 2.2);
      (st.ring1.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.72 - st.phaseTime * 1.1,
      );
      (st.ring2.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.65 - st.phaseTime * 1.1,
      );
      st.glowLight.intensity = THREE.MathUtils.damp(st.glowLight.intensity, 1.1, 4.5, dt);
      if (!this.dragging) {
        this.camYaw -= dt * 0.34;
      }
      this.camDist = THREE.MathUtils.damp(this.camDist, st.targetDist, 4.0, dt);
    } else {
      // Canceled: gently calm the rings and keep orbiting the original Wildling
      (st.ring1.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.damp(
        (st.ring1.material as THREE.MeshBasicMaterial).opacity,
        0,
        6,
        dt,
      );
      (st.ring2.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.damp(
        (st.ring2.material as THREE.MeshBasicMaterial).opacity,
        0,
        6,
        dt,
      );
      st.glowLight.intensity = THREE.MathUtils.damp(st.glowLight.intensity, 0.5, 5, dt);
      for (const orb of st.orbs) orb.mesh.visible = false;
      if (!this.dragging) {
        this.camYaw += dt * 0.18;
      }
    }

    const look = new THREE.Vector3(0, st.lookY, 0);
    this.positionOrbitCamera(look, this.camDist, this.camPitch);
  }

  private positionOrbitCamera(target: THREE.Vector3, dist: number, pitch: number) {
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const horiz = cosP * dist;
    const desiredX = target.x + sinY * horiz;
    const desiredZ = target.z + cosY * horiz;
    const groundPad = this.mode === "battle" ? 0.62 : 0.75;
    const desiredMinGround =
      this.mode === "bestiary" || this.mode === "evolution"
        ? 0.35
        : terrainHeight(desiredX, desiredZ) + groundPad;
    const desiredY = Math.max(desiredMinGround, target.y + sinP * dist);

    let clearTargetDist = dist;
    if (
      (this.mode === "explore" || this.mode === "battle") &&
      this.world.envPropsGroup.visible
    ) {
      // Fast analytical 2D ray-cylinder occlusion check against solid tall world colliders
      // (replaces 5x CPU brute-force triangle raycasts against merged 100K-tri meshes -> ~5,000x faster!)
      const colliders = this.world.getColliders();
      if (colliders.length > 0) {
        const segX = desiredX - target.x;
        const segZ = desiredZ - target.z;
        const segLen = Math.hypot(segX, segZ);
        if (segLen > 0.6) {
          const dirX = segX / segLen;
          const dirZ = segZ / segLen;
          let minHitDist = Infinity;
          for (const col of colliders) {
            // Skip low ground props (campfire, chests, small logs) that the camera clears overhead
            if (col.r < 0.78) continue;
            const camp = this.getActiveCampfirePos();
            const dFire = Math.hypot(col.x - camp.x, col.z - camp.z);
            if (dFire < 1.2) continue;
            // Analytical ray-circle intersection in XZ with comfortable camera radius pad (0.42m)
            const ox = target.x - col.x;
            const oz = target.z - col.z;
            const effR = col.r + 0.42;
            const b = ox * dirX + oz * dirZ;
            const c = ox * ox + oz * oz - effR * effR;
            const disc = b * b - c;
            if (disc < 0) continue;
            const tHit = -b - Math.sqrt(disc);
            if (tHit > 0.8 && tHit < segLen + 0.2) {
              // Verify the obstacle actually reaches near the ray height at tHit
              const hitFrac = tHit / segLen;
              const rayY = target.y + (desiredY - target.y) * hitFrac;
              const colTopY = terrainHeight(col.x, col.z) + (col.r >= 1.4 ? 5.2 : 3.2);
              if (rayY < colTopY) {
                const hit3D = tHit / Math.max(0.25, cosP);
                if (hit3D < minHitDist) minHitDist = hit3D;
              }
            }
          }
          if (minHitDist < dist + 0.25) {
            const minClear = this.mode === "battle" ? 4.8 : 3.2;
            clearTargetDist = THREE.MathUtils.clamp(minHitDist - 0.55, minClear, dist);
          }
        }
      }

      if (this.camSnapClear) {
        this.camClearDist = clearTargetDist;
        this.camSnapClear = false;
      } else {
        const lambda = clearTargetDist < this.camClearDist ? 16 : 6.5;
        this.camClearDist = THREE.MathUtils.damp(
          this.camClearDist,
          clearTargetDist,
          lambda,
          this.lastFrameDt,
        );
      }
    } else {
      this.camClearDist = dist;
    }

    const useDist = Math.min(dist, this.camClearDist);
    const useHoriz = cosP * useDist;
    const x = target.x + sinY * useHoriz;
    const z = target.z + cosY * useHoriz;
    const minGround =
      this.mode === "bestiary" || this.mode === "evolution"
        ? 0.35
        : terrainHeight(x, z) + groundPad;
    const y = Math.max(minGround, target.y + sinP * useDist);

    let sx = 0;
    let sy = 0;
    let sz = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - this.lastFrameDt);
      const k = Math.min(1, this.shakeTimer / 0.38);
      const s = this.shakeMag * k * k;
      sx = (Math.random() - 0.5) * s * 1.15;
      sy = (Math.random() - 0.5) * s;
      sz = (Math.random() - 0.5) * s * 0.6;
      if (this.shakeTimer === 0) this.shakeMag = 0;
    }

    this.camera.position.set(
      x + sx + this.camKickVec.x,
      y + sy + this.camKickVec.y,
      z + sz + this.camKickVec.z,
    );
    this.camera.lookAt(target);
  }

  /** QA & inspection helper */
  getDebugSnapshot() {
    const mix = this.sound.getAudioDebugState();
    return {
      mode: this.mode,
      profileId: this.state?.profileId ?? null,
      starterChosen: this.state?.starterChosen ?? false,
      monsterCount: this.state?.monsters.length ?? 0,
      wildCount: this.wilds.filter((w) => w.active).length,
      tamerPos: this.tamerPos.toArray(),
      battleActive: Boolean(this.battle),
      ambushActive: Boolean(this.ambushTarget),
      audioLoaded: mix.loaded,
      audioTotal: mix.total,
      audioDuckTarget: mix.duckTarget,
      audioCampfireGain: mix.campfireGain,
      audioPondGain: mix.pondGain,
      audioCampfirePan: mix.campfirePan,
      audioPondPan: mix.pondPan,
      audioActiveOneShots: mix.activeOneShots,
      camClearDist: this.camClearDist,
      online: this.client.online,
    };
  }

  /** Automated QA audio debug state helper */
  getAudioDebugState() {
    return this.sound.getAudioDebugState();
  }

  /** Automated QA audio mix state helper */
  getAudioMixStateForQa() {
    return this.sound.getMixStateForQa();
  }

  /** Automated QA interaction priority & [F]-sync verification helper */
  getInteractionStateForQa() {
    const wildTarget = this.findBestWildCombatTarget(13.5);
    return {
      worldInteractKind: this.worldInteractAction?.kind ?? null,
      worldInteractLabel: this.worldInteractAction?.label ?? null,
      wildCombatTargetId: wildTarget?.spec.id ?? null,
      wildCombatTargetSpecies: wildTarget?.spec.speciesId ?? null,
      promptLabel: this.contextAction?.label ?? null,
    };
  }

  /** Automated QA battle HP card screen-side alignment check */
  getBattleHudAlignmentForQa() {
    if (!this.battle) return null;
    this.camera.updateMatrixWorld(true);
    const pCenter = this.partner
      ? this.partner.getWorldCenter()
      : this.partnerPos.clone().add(new THREE.Vector3(0, 0.7, 0));
    const wCenter = this.battle.wild.actor.getWorldCenter();
    const pNdc = pCenter.project(this.camera);
    const wNdc = wCenter.project(this.camera);
    const rects = this.ui.getBattleCardRects();
    const partnerOnLeft = pNdc.x < wNdc.x;
    const playerCardOnLeft =
      rects.playerLeft !== null && rects.wildLeft !== null
        ? rects.playerLeft < rects.wildLeft
        : !rects.swapped;
    return {
      swapped: rects.swapped,
      partnerNdcX: Number(pNdc.x.toFixed(3)),
      wildNdcX: Number(wNdc.x.toFixed(3)),
      playerCardLeft: rects.playerLeft,
      wildCardLeft: rects.wildLeft,
      aligned: partnerOnLeft === playerCardOnLeft,
    };
  }

  /** QA helper to trigger a real battle move (bypassing math gate) for mid-impact screenshots */
  triggerBattleMoveForQa(moveIndex = 1): boolean {
    if (this.mode !== "battle" || !this.battle || this.battle.busy) return false;
    const player = this.getBattlePlayer();
    if (!player) return false;
    const sp = MONSTER_SPECIES[player.speciesId];
    const move = sp.moves[moveIndex] ?? sp.moves[0];
    if (!move) return false;
    this.sound.unlock();
    this.battle.busy = true;
    this.battle.streak += 1;
    this.executePlayerAttack(player, move);
    return true;
  }

  /** Alias for QA mid-impact battle showcase capture */
  playBattleImpactShowcaseForQa(moveIndex = 1): boolean {
    return this.triggerBattleMoveForQa(moveIndex);
  }

  /** QA helper to inspect or override creature blinking on active actor */
  setBlinkForQa(value: number | null) {
    this.bestiaryActor?.setBlinkForQa(value);
    this.partner?.setBlinkForQa(value);
    this.tamer?.setBlinkForQa(value);
    this.battle?.wild.actor.setBlinkForQa(value);
  }

  getBlinkDebugStateForQa() {
    return {
      bestiary: this.bestiaryActor?.getBlinkDebugState() ?? null,
      partner: this.partner?.getBlinkDebugState() ?? null,
      tamer: this.tamer?.getBlinkDebugState() ?? null,
      battleWild: this.battle?.wild.actor.getBlinkDebugState() ?? null,
    };
  }

  /** Deterministic QA physics edge-case & multi-FPS suite calling the EXACT production stepExploreLocomotion() */
  runPhysicsEdgeChecksForQa() {
    const radius = 0.55;
    const colliders = this.world.getColliders();

    // (a) Exact collider-center singularity check
    const camp = this.getActiveCampfirePos();
    const wc = this.getWaterCenter();
    const targetCol = colliders[0] ?? { x: camp.x, z: camp.z, r: 1.0 };
    const centerPos = new THREE.Vector3(targetCol.x, 0, targetCol.z);
    this.resolveWorldPositionSafe(centerPos, radius, 1, 0);
    const centerDist = Math.hypot(centerPos.x - targetCol.x, centerPos.z - targetCol.z);
    const exactCenterPass =
      Number.isFinite(centerPos.x) &&
      Number.isFinite(centerPos.z) &&
      Number.isFinite(centerPos.y) &&
      centerDist >= targetCol.r + radius - 0.01;

    // Helper: runs the EXACT production stepExploreLocomotion() across a given FPS & duration
    const simulateProductionRun = (
      startX: number,
      startZ: number,
      dirX: number,
      dirZ: number,
      maxSpd: number,
      durationSec: number,
      fps: number,
      extraColliders?: ReadonlyArray<{ x: number; z: number; r: number }>,
    ) => {
      const pos = new THREE.Vector3(startX, terrainHeight(startX, startZ), startZ);
      const vel = new THREE.Vector3();
      const dt = 1 / fps;
      const steps = Math.round(durationSec * fps);
      let ok = true;
      let maxLateJitter = 0;
      let lastSpeed = 0;
      let everWedged = false;
      const settleFrame = Math.floor(steps * 0.55);

      for (let i = 0; i < steps; i++) {
        const bx = pos.x;
        const stepRes = this.stepExploreLocomotion(
          pos,
          vel,
          dirX,
          dirZ,
          maxSpd,
          dt,
          radius,
          extraColliders,
        );
        lastSpeed = stepRes.actualSpeed;
        if (stepRes.wedged) everWedged = true;
        if (i >= settleFrame) {
          maxLateJitter = Math.max(maxLateJitter, Math.abs(pos.x - bx));
        }
        if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) {
          ok = false;
        }
      }
      return {
        pos,
        velSpeed: Math.hypot(vel.x, vel.z),
        lastSpeed,
        maxLateJitter,
        everWedged,
        ok,
      };
    };

    // (b) Narrow archway pillar passage traversal (march cleanly through Grand Arch center)
    const archRun = simulateProductionRun(0, -64 + 3.2, 0, -1, 5.5, 1.4, 60);
    const archwayPass = archRun.ok && archRun.pos.z < -64 - 1.0;

    // (c) Opposing obstacle wedge stability with CONTINUOUS forward input across ALL frame rates (15, 30, 60, 120 FPS)!
    const wedgeColliders = [
      { x: -0.75, z: 0, r: 0.45 },
      { x: 0.75, z: 0, r: 0.45 }, // gap 0.60 < actor diameter 1.10 -> forces opposing pinch normals
    ];
    const fpsList = [15, 30, 60, 120] as const;
    let maxWedgeJitter = 0;
    let maxWedgedSpeed = 0;
    let allWedgedVelocityZeroed = true;
    const perFpsWedgedSpeed: Record<number, number> = {};
    for (const fps of fpsList) {
      const wr = simulateProductionRun(0, -1.2, 0, 1, 4.9, 1.0, fps, wedgeColliders);
      maxWedgeJitter = Math.max(maxWedgeJitter, wr.maxLateJitter);
      const endSpeed = Math.max(wr.velSpeed, wr.lastSpeed);
      perFpsWedgedSpeed[fps] = Number(endSpeed.toFixed(4));
      maxWedgedSpeed = Math.max(maxWedgedSpeed, endSpeed);
      if (!wr.ok || endSpeed > 0.001) {
        allWedgedVelocityZeroed = false;
      }
    }
    const wedgeStablePass =
      maxWedgeJitter < 0.015 && maxWedgedSpeed < 0.001 && allWedgedVelocityZeroed;

    // (d) Steep slope traversal & pond boundary clamp
    const pondTest = new THREE.Vector3(wc.x, 0, wc.z);
    this.resolveWorldPositionSafe(pondTest, radius, 1, 0);
    const pondDist = Math.hypot(
      (pondTest.x - wc.x) / (wc.rx * 0.84),
      (pondTest.z - wc.z) / (wc.rz * 0.84),
    );
    const slopeRun = simulateProductionRun(0, -14.0, 0, -1, 6.0, 1.4, 60);
    const slopeRadius = Math.hypot(slopeRun.pos.x, slopeRun.pos.z);
    const slopeAndPondPass =
      Number.isFinite(pondTest.y) &&
      pondDist >= 0.1 &&
      slopeRun.ok &&
      Math.abs(slopeRun.pos.y - terrainHeight(slopeRun.pos.x, slopeRun.pos.z)) < 0.05;

    // (e) Multi-FPS movement displacement consistency (15, 30, 60, 120 FPS) using exact production engine!
    const displacements: Record<number, number> = {};
    for (const fps of fpsList) {
      const r = simulateProductionRun(0, 2.5, 0, -1, 7.6, 1.0, fps);
      displacements[fps] = Number(Math.hypot(r.pos.x - 0, r.pos.z - 2.5).toFixed(3));
    }
    const vals = Object.values(displacements);
    const minDisp = Math.min(...vals);
    const maxDisp = Math.max(...vals);
    const spreadPct = Number((((maxDisp - minDisp) / Math.max(0.001, maxDisp)) * 100).toFixed(2));
    const multiFpsPass = spreadPct < 1.5;

    // (f) Analytical vertical jump consistency across [15, 30, 60, 120] FPS using exact production stepJumpVertical()!
    const peakHeights: Record<number, number> = {};
    const airTimes: Record<number, number> = {};
    for (const fps of fpsList) {
      let jy = 0;
      let jv = 6.2;
      let peakY = 0;
      let airTime = 0;
      const dt = 1 / fps;
      for (let i = 0; i < fps * 3; i++) {
        const res = stepJumpVertical(jy, jv, dt, 17.5);
        jy = res.jumpY;
        jv = res.jumpVel;
        peakY = Math.max(peakY, res.apexY);
        airTime += res.airTimeUsed;
        if (res.landed) break;
      }
      peakHeights[fps] = Number(peakY.toFixed(4));
      airTimes[fps] = Number(airTime.toFixed(4));
    }
    const peakVals = Object.values(peakHeights);
    const minPeak = Math.min(...peakVals);
    const maxPeak = Math.max(...peakVals);
    const peakHeightSpreadPct = Number(
      (((maxPeak - minPeak) / Math.max(0.001, maxPeak)) * 100).toFixed(2),
    );
    const airVals = Object.values(airTimes);
    const minAir = Math.min(...airVals);
    const maxAir = Math.max(...airVals);
    const airTimeSpreadPct = Number(
      (((maxAir - minAir) / Math.max(0.001, maxAir)) * 100).toFixed(2),
    );
    const jumpConsistencyPass = peakHeightSpreadPct < 0.5 && airTimeSpreadPct < 0.5;

    // (g) Airborne water-ripple suppression + strict dry-ground vs water-edge landing splash check
    const pondJumpPos = new THREE.Vector3(
      wc.x + wc.rx * 0.94,
      0,
      wc.z - 0.8,
    );
    this.resolveWorldPositionSafe(pondJumpPos, radius, 1, 0);
    const pondJumpVel = new THREE.Vector3();
    let pJy = 0;
    let pJv = 6.2;
    let pAir = true;
    let airborneFrames = 0;
    let airborneWaterInputSpeed = 0;
    let maxAirHorizontalSpeed = 0;
    let falseRipples = 0;
    let landingSplashTriggered = false;
    let landPondDist = 99;
    const pondDt = 1 / 60;
    for (let i = 0; i < 120; i++) {
      const loco = this.stepExploreLocomotion(
        pondJumpPos,
        pondJumpVel,
        0,
        1,
        2.6,
        pondDt,
        radius,
      );
      const wasAir = pAir;
      if (pAir) {
        const jRes = stepJumpVertical(pJy, pJv, pondDt, 17.5);
        pJy = jRes.jumpY;
        pJv = jRes.jumpVel;
        if (jRes.landed) {
          pAir = false;
        }
      }
      const waterInSpeed = this.computeWaterInputSpeed(loco.actualSpeed, pAir);
      if (pAir) {
        airborneFrames += 1;
        maxAirHorizontalSpeed = Math.max(maxAirHorizontalSpeed, loco.actualSpeed);
        airborneWaterInputSpeed = Math.max(airborneWaterInputSpeed, waterInSpeed);
        if (waterInSpeed > 0.001) {
          falseRipples += 1;
        }
      } else if (wasAir && !pAir) {
        landPondDist = this.getPondNormalizedDist(pondJumpPos.x, pondJumpPos.z);
        landingSplashTriggered = this.shouldTriggerWaterLandingSplash(landPondDist);
        break;
      }
    }
    const dryLandX = wc.x + wc.rx * 1.25;
    const dryLandZ = wc.z;
    const dryLandPondDist = this.getPondNormalizedDist(dryLandX, dryLandZ);
    const dryGroundSplash =
      this.shouldTriggerWaterLandingSplash(dryLandPondDist) ||
      this.detectSurface(dryLandX, dryLandZ) === "water";

    const waterEdgeX = wc.x + wc.rx * 0.96;
    const waterEdgeZ = wc.z;
    const waterEdgePondDist = this.getPondNormalizedDist(waterEdgeX, waterEdgeZ);
    const waterLandingSplash =
      this.shouldTriggerWaterLandingSplash(waterEdgePondDist) &&
      this.detectSurface(waterEdgeX, waterEdgeZ) === "water";

    const airborneWaterRipplePass =
      airborneFrames > 30 &&
      maxAirHorizontalSpeed > 1.0 &&
      airborneWaterInputSpeed === 0 &&
      falseRipples === 0 &&
      landingSplashTriggered &&
      dryGroundSplash === false &&
      waterLandingSplash === true;

    return {
      allPassed:
        exactCenterPass &&
        archwayPass &&
        wedgeStablePass &&
        slopeAndPondPass &&
        multiFpsPass &&
        jumpConsistencyPass &&
        airborneWaterRipplePass,
      exactCenter: { pass: exactCenterPass, resolvedDist: Number(centerDist.toFixed(3)) },
      archwayPassage: { pass: archwayPass, endZ: Number(archRun.pos.z.toFixed(3)) },
      wedgeStability: {
        pass: wedgeStablePass,
        maxJitter: Number(maxWedgeJitter.toFixed(4)),
        maxWedgedSpeed: Number(maxWedgedSpeed.toFixed(4)),
        perFpsWedgedSpeed,
        velocityZeroed: allWedgedVelocityZeroed,
      },
      slopeAndPond: {
        pass: slopeAndPondPass,
        pondNormDist: Number(pondDist.toFixed(3)),
        rimRadius: Number(slopeRadius.toFixed(3)),
      },
      multiFps: {
        pass: multiFpsPass,
        displacements,
        spreadPct,
      },
      jumpConsistency: {
        pass: jumpConsistencyPass,
        peakHeights,
        airTimes,
        peakHeightSpreadPct,
        airTimeSpreadPct,
      },
      airborneWaterRippleCheck: {
        pass: airborneWaterRipplePass,
        airborneFrames,
        maxAirHorizontalSpeed: Number(maxAirHorizontalSpeed.toFixed(3)),
        airborneWaterInputSpeed: Number(airborneWaterInputSpeed.toFixed(4)),
        falseRipples,
        landingSplashTriggered,
        landPondDist: Number(landPondDist.toFixed(3)),
        dryLandPondDist: Number(dryLandPondDist.toFixed(3)),
        dryGroundSplash,
        waterEdgePondDist: Number(waterEdgePondDist.toFixed(3)),
        waterLandingSplash,
      },
    };
  }

  /** Clears rolling frame-time history so QA measures >= 300 clean consecutive frames without setup/screenshot spikes */
  resetPerformanceStatsForQa() {
    this.frameTimeSamples.length = 0;
    this.frameTimeCursor = 0;
    this.avgFrameTimeMs = 16.67;
    this.lastPerfNowMs = 0;
  }

  /** Automated QA complete multi-pass render & performance telemetry (main pass + pond reflection/refraction + post passes) */
  getPerformanceTelemetryForQa() {
    const sceneRender = this.post.getSceneRenderInfo();
    const extWorld = this.world as ExtendedWildreachWorld;
    const worldStats = extWorld.getRenderStats?.() ?? {
      groveTriangles: 0,
      treeSpecies: 0,
    };
    const rawPondStats = this.lastPondRan ? extWorld.getPondPassStats?.() : undefined;
    const pondReflectCalls = rawPondStats
      ? rawPondStats.reflectionCalls
      : this.lastPondFallbackCalls;
    const pondReflectTriangles = rawPondStats
      ? rawPondStats.reflectionTris
      : this.lastPondFallbackTriangles;
    const pondRefractCalls = rawPondStats ? rawPondStats.refractionCalls : 0;
    const pondRefractTriangles = rawPondStats ? rawPondStats.refractionTris : 0;
    const pondSkipped = !this.lastPondRan
      ? true
      : Boolean(
          rawPondStats?.skipped ?? (pondReflectCalls === 0 && pondRefractCalls === 0),
        );

    const mainPassCalls = sceneRender.drawCalls;
    const mainPassTriangles = sceneRender.triangles;
    const postPasses = sceneRender.postPasses;
    const postPassTriangles = sceneRender.postPassTriangles;
    const totalCalls = mainPassCalls + pondReflectCalls + pondRefractCalls + postPasses;
    const totalTriangles =
      mainPassTriangles + pondReflectTriangles + pondRefractTriangles + postPassTriangles;

    const sampleCount = this.frameTimeSamples.length;
    let minFrameTimeMs = this.avgFrameTimeMs;
    let rollingAvgMs = this.avgFrameTimeMs;
    let p95FrameTimeMs = this.avgFrameTimeMs;
    if (sampleCount > 0) {
      const sorted = [...this.frameTimeSamples].sort((a, b) => a - b);
      let sum = 0;
      for (let i = 0; i < sorted.length; i++) sum += sorted[i];
      minFrameTimeMs = sorted[0];
      rollingAvgMs = sum / sorted.length;
      const p95Idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * 0.95));
      p95FrameTimeMs = sorted[p95Idx];
    }
    const fps = rollingAvgMs > 0 ? 1000 / rollingAvgMs : 0;
    const gpuInfo = this.post.getRendererInfo();

    return {
      mode: this.mode,
      graphics: this.graphics.level,
      drawCalls: mainPassCalls,
      triangles: mainPassTriangles,
      mainPassCalls,
      mainPassTriangles,
      pondReflectCalls,
      pondReflectTriangles,
      pondRefractCalls,
      pondRefractTriangles,
      pondSkipped,
      postPasses,
      postPassTriangles,
      totalCalls,
      totalTriangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      groveTriangles: worldStats.groveTriangles,
      treeSpecies: worldStats.treeSpecies,
      frameTimeMs: Number(this.avgFrameTimeMs.toFixed(2)),
      minFrameTimeMs: Number(minFrameTimeMs.toFixed(2)),
      avgFrameTimeMs: Number(rollingAvgMs.toFixed(2)),
      p95FrameTimeMs: Number(p95FrameTimeMs.toFixed(2)),
      fps: Number(fps.toFixed(2)),
      frameSampleCount: sampleCount,
      rendererName: gpuInfo.rendererName,
      vendor: gpuInfo.vendor,
      maxSamples: gpuInfo.maxSamples,
      msaaSamples: gpuInfo.msaaSamples,
      pixelRatio: gpuInfo.pixelRatio,
      width: gpuInfo.width,
      height: gpuInfo.height,
      resolution: `${gpuInfo.width}x${gpuInfo.height}`,
    };
  }

  /** Automated QA movement telemetry (proves post-collision velocity & footstep grounding) */
  getMovementTelemetryForQa() {
    return {
      pos: this.tamerPos.toArray(),
      velSpeed: Math.hypot(this.tamerVel.x, this.tamerVel.z),
      actualSpeed: this.lastActualSpeed,
      stepCount: this.qaStepCount,
      airborne: this.tamerAirborne,
    };
  }

  /** Helper for automated QA to trigger fluid overworld moving-attack ambush -> battle */
  ambushNearestWildForQa(): boolean {
    const w = this.wilds.find((x) => x.active && x.actor.anchor.visible);
    if (!w) return false;
    this.tamerPos.set(w.pos.x, terrainHeight(w.pos.x, w.pos.z + 5.2), w.pos.z + 5.2);
    this.partnerPos.set(w.pos.x + 1.2, terrainHeight(w.pos.x + 1.2, w.pos.z + 4.4), w.pos.z + 4.4);
    this.launchOverworldAmbush(w);
    return true;
  }

  /** Helper for automated QA to preload all audio buffers */
  async preloadAudioForQa(): Promise<number> {
    this.sound.unlock();
    return this.sound.preloadAll();
  }

  /** Helper for automated QA to smoothly start an encounter with the nearest active wild monster */
  startNearestWildBattleForQa(): boolean {
    const w = this.wilds.find((x) => x.active && x.actor.anchor.visible);
    if (!w) return false;
    this.tamerPos.set(w.pos.x, terrainHeight(w.pos.x, w.pos.z + 2.8), w.pos.z + 2.8);
    this.startBattle(w);
    return true;
  }

  /** Wildreach QA helpers for multi-region camera, NPC, puzzle, and trainer inspection */
  teleportForQa(x: number, z: number, camYaw?: number, camPitch?: number, camDist?: number) {
    this.tamerPos.set(x, terrainHeight(x, z), z);
    this.partnerPos.set(x + 1.5, terrainHeight(x + 1.5, z + 0.8), z + 0.8);
    if (this.tamer) this.tamer.anchor.position.copy(this.tamerPos);
    if (this.partner) this.partner.anchor.position.copy(this.partnerPos);
    if (camYaw !== undefined) this.camYaw = camYaw;
    if (camPitch !== undefined) this.camPitch = camPitch;
    if (camDist !== undefined) {
      this.camDist = camDist;
      this.camClearDist = camDist;
    }
    this.camLookTarget.set(x, this.tamerPos.y + 1.35, z);
    this.exploreCamTransition = null;
    this.syncExploreHud();
  }

  async travelToZoneForQa(zoneId: PlayableZoneId, grantSunleafIfNeeded = false) {
    if (grantSunleafIfNeeded && this.state && !this.state.badges.includes("badge_sunleaf")) {
      this.state = {
        ...this.state,
        badges: [...this.state.badges, "badge_sunleaf"],
        storyFlags: [...this.state.storyFlags, "r1_mill_cleared", "plate_r1_1", "plate_r1_2"],
      };
      this.syncWorldStory();
    }
    await this.travelToZone(zoneId);
  }

  talkToNpcForQa(npcId: string): boolean {
    const npc = this.npcs.find((n) => n.id === npcId);
    if (!npc) return false;
    if (npc.kind === "friendly") this.interactWithFriendlyNpc(npc);
    else this.interactWithTrainer(npc, false);
    return true;
  }

  async startTrainerBattleForQa(trainerId: string): Promise<boolean> {
    const npc = this.npcs.find((n) => n.id === trainerId && n.kind === "trainer" && n.trainer);
    if (!npc || !npc.trainer) return false;
    if (npc.trainer.role === "rival") {
      npc.actor.anchor.position.copy(npc.pos);
      npc.actor.anchor.visible = true;
      this.stagedRivalNpc = npc;
    }
    this.teleportForQa(npc.pos.x, npc.pos.z + 3.2);
    await this.startTrainerBattle(npc.trainer, npc);
    return true;
  }

  openMapForQa() {
    this.openWorldMap();
  }

  openQuestsForQa() {
    this.openQuestJournal();
  }

  openShopForQa() {
    if (this.state) this.ui.showShopModal(this.state);
  }

  closeAllPopupsForQa() {
    ++this.npcDialogueSeq;
    this.ui.closeAllPopups();
  }

  getWildreachStateForQa() {
    return {
      zoneId: this.activeZoneId,
      areaLabel: this.world.getSubAreaLabel(this.tamerPos.x, this.tamerPos.z),
      npcCount: this.npcs.length,
      wildCount: this.wilds.filter((w) => w.active).length,
      pastureCount: this.pastureActors.length,
      badges: this.state?.badges ?? [],
      coins: this.state?.coins ?? 0,
      tonics: this.state?.tonics ?? 0,
      defeatedTrainers: this.state?.defeatedTrainers ?? [],
      storyFlags: this.state?.storyFlags ?? [],
      collectedItems: this.state?.collectedItems ?? [],
      mode: this.mode,
    };
  }

  dispose() {
    this.flushPosition();
    ++this.zoneLoadSeq;
    this.disposed = true;
    this.meter?.remove();
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.cancelDrag);
    this.canvas.removeEventListener("lostpointercapture", this.cancelDrag);
    window.removeEventListener("blur", this.resetInputs);
    window.removeEventListener("resize", this.resetInputs);
    document.removeEventListener("visibilitychange", this.resetInputs);
    window.removeEventListener("pagehide", this.flushPosition);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.tamer?.dispose();
    this.partner?.dispose();
    this.clearStarterShowcase();
    this.clearBestiaryActor();
    this.disposeWorkshopRoom();
    this.disposeZoneEntities();
    this.ui.dispose();
    this.sound.dispose();
    this.post.dispose();
    this.renderer.dispose();
  }
}
