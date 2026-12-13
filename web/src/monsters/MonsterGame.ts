import * as THREE from "three";
import {
  CLOAK_COLORS,
  MONSTER_SPECIES,
  calculateCatchChance,
  calculateMoveDamage,
  getPartyMonsters,
  guardianUnlocked,
  monsterDisplayName,
  monsterStatsForLevel,
  type MonsterMove,
  type MonsterSaveState,
  type MonsterSpeciesId,
  type OwnedMonster,
} from "@institute/shared";
import {
  ARCH_POS,
  CAMPFIRE_POS,
  POND_CENTER,
  SHRINE_POS,
  createStylizedEnvMap,
} from "./PainterlyTextures";
import { createPostProcess, type PostProcessHandle } from "./PostProcess";
import {
  createValleyWorld,
  terrainHeight,
  terrainSlope,
  type ValleyWorldHandle,
  type WorldChest,
  type WorldMood,
} from "./ValleyWorld";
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
import { MathGateClient } from "./MathGateClient";
import { SoundEngine } from "./SoundEngine";
import { OverlayManager } from "./ui/OverlayManager";

type GameMode = "profile" | "starter" | "explore" | "battle" | "bestiary";

type ExtendedValleyWorld = ValleyWorldHandle & {
  updateShadowFocus?: (x: number, z: number) => void;
  setWaterActors?: (actors: Array<{ x: number; z: number; speed: number }>) => void;
  renderPondReflection?: (
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
  ) => void;
};

interface WildSpawnSpec {
  id: string;
  speciesId: MonsterSpeciesId;
  level: number;
  homeX: number;
  homeZ: number;
  roamRadius: number;
  guardianOnly?: boolean;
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
}

interface BattleState {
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
}

const WILD_SPAWN_SPECS: WildSpawnSpec[] = [
  { id: "wild-voltkit-1", speciesId: "voltkit", level: 2, homeX: 4.8, homeZ: -1.4, roamRadius: 3.4 },
  { id: "wild-puffowl-1", speciesId: "puffowl", level: 2, homeX: -3.2, homeZ: -4.2, roamRadius: 3.4 },
  { id: "wild-dewshell-1", speciesId: "dewshell", level: 3, homeX: -6.2, homeZ: 2.2, roamRadius: 2.6 },
  { id: "wild-twigkin-1", speciesId: "twigkin", level: 3, homeX: -12.6, homeZ: 3.0, roamRadius: 2.8 },
  { id: "wild-pebblit-1", speciesId: "pebblit", level: 4, homeX: 8.0, homeZ: -8.6, roamRadius: 3.0 },
  { id: "wild-voltkit-2", speciesId: "voltkit", level: 3, homeX: 10.6, homeZ: -1.8, roamRadius: 3.0 },
  {
    id: "wild-briarstag",
    speciesId: "briarstag",
    level: 6,
    homeX: ARCH_POS.x,
    homeZ: ARCH_POS.z + 2.2,
    roamRadius: 2.0,
    guardianOnly: true,
  },
];

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export class MonsterGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private world: ValleyWorldHandle;
  private post: PostProcessHandle;
  private vfx: ElementalVfxSystem;
  private sound = new SoundEngine();
  private client = new MathGateClient();
  private ui: OverlayManager;

  private mode: GameMode = "profile";
  private savedExploreMood: WorldMood = "inkwellDusk";
  private state: MonsterSaveState | null = null;

  private tamer: CreatureActor | null = null;
  private tamerPos = new THREE.Vector3(0, 0, 4.6);
  private tamerYaw = Math.PI;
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
  private partnerPos = new THREE.Vector3(1.5, 0, 5.2);
  private partnerYaw = Math.PI;

  private wilds: WildInstance[] = [];
  private starterShowcase: { speciesId: MonsterSpeciesId; actor: CreatureActor }[] = [];

  private bestiaryActor: CreatureActor | null = null;
  private bestiarySpeciesId: MonsterSpeciesId | null = null;

  private battle: BattleState | null = null;
  private ambushTarget: WildInstance | null = null;
  private ambushLockTimer = 0;
  private sneakAiming = false;
  private sneakTarget: WildInstance | null = null;
  private sneakBusy = false;

  // Camera orbit state
  private camYaw = 0;
  private camPitch = 0.34;
  private camDist = 9.2;
  private camClearDist = 9.2;
  private camSnapClear = false;
  private camLookTarget = new THREE.Vector3(0, 1.2, 5.5);
  private camRaycaster = new THREE.Raycaster();
  private camOccluderMeshes: THREE.Mesh[] = [];
  private camOccluderChildCount = -1;
  private camScratchDesired = new THREE.Vector3();
  private camScratchDir = new THREE.Vector3();
  private camScratchRight = new THREE.Vector3();
  private camScratchEnd = new THREE.Vector3();
  private camScratchBox = new THREE.Box3();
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

  // Input state
  private keys = new Set<string>();
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  private worldInteractAction: {
    kind: "chest" | "campfire" | "shrine";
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

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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
      180,
    );

    this.world = createValleyWorld(this.scene);
    this.post = createPostProcess(this.renderer, this.scene, this.camera);
    this.applyMood(this.savedExploreMood);
    this.vfx = createElementalVfx(this.scene, {
      triggerGrassBlast: (p, s, opts) => this.world.triggerGrassBlast(p, s, opts),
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
      onInspectStarter: (sp) => this.focusStarter(sp),
      onConfirmStarter: (sp, nick) => void this.confirmStarter(sp, nick),
      onSwapLead: (mid) => void this.swapLead(mid),
      onOpenBestiary: () => void this.openBestiary(),
      onCloseBestiary: () => this.closeBestiary(),
      onSelectBestiaryMonster: (mon) => void this.showBestiaryActor(mon),
      onBestiaryAction: (kind, mon, val) => void this.handleBestiaryAction(kind, mon, val),
      onSwitchProfile: () => void this.openProfilePicker(),
      onToggleMood: () => this.toggleExploreMood(),
      onToggleSound: () => {
        const muted = this.sound.toggleMute();
        if (!muted) this.sound.playUiPop(1.15);
        return muted;
      },
      onBattleMove: (mv) => void this.triggerBattleMove(mv),
      onBattleOrb: () => void this.triggerBattleOrb(),
      onBattleSwap: (mid) => void this.triggerBattleSwap(mid),
      onBattleRun: () => void this.fleeBattle(),
      onContextPromptClick: () => this.contextAction?.run(),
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

    // Spawn roaming wild ecosystem in background
    void this.spawnWildEcosystem();

    // Begin animation loop immediately so valley sky & grass are alive behind Profile Picker!
    this.clock.start();
    this.loop();

    await this.openProfilePicker();
  }

  private async loadTamer() {
    this.tamerPos.set(0, terrainHeight(0, 4.6), 4.6);
    this.tamer = await createCreatureActor("/assets/monsters/tamer.glb", {
      rigKind: "tamer",
      targetHeight: 1.68,
      position: this.tamerPos,
      yaw: this.tamerYaw,
      eyeLightHex: "#ffe09a",
    });
    this.tamer.setMood(this.world.getMood());
    this.scene.add(this.tamer.anchor);
  }

  private async spawnWildEcosystem() {
    for (const spec of WILD_SPAWN_SPECS) {
      const sp = MONSTER_SPECIES[spec.speciesId];
      const pos = new THREE.Vector3(
        spec.homeX,
        terrainHeight(spec.homeX, spec.homeZ),
        spec.homeZ,
      );
      try {
        const actor = await createCreatureActor(sp.modelPath, {
          rigKind: sp.rigKind,
          targetHeight: (spec.speciesId === "briarstag" ? 2.15 : 1.38) * sp.scale,
          position: pos,
          yaw: Math.random() * Math.PI * 2,
          eyeLightHex: sp.accentHex,
          mass: massForSpecies(spec.speciesId),
        });
        const shouldShow =
          !spec.guardianOnly || (this.state ? guardianUnlocked(this.state) : false);
        actor.setMood(this.world.getMood());
        actor.anchor.visible = shouldShow && this.mode === "explore";
        this.scene.add(actor.anchor);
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
      } catch (err) {
        console.warn(`[MonsterGame] Failed to spawn ${spec.speciesId}:`, err);
      }
    }
  }

  private getBaseExposure(): number {
    const mood = this.world.getMood();
    if (mood === "sunlitMeadow") return 0.98;
    if (mood === "slateStudio") return 1.04;
    return 1.06;
  }

  private syncActorMoods(mood: WorldMood) {
    this.tamer?.setMood(mood);
    this.partner?.setMood(mood);
    this.bestiaryActor?.setMood(mood);
    for (const w of this.wilds) w.actor.setMood(mood);
    for (const s of this.starterShowcase) s.actor.setMood(mood);
  }

  private resolveWorldPositionSafe(
    pos: THREE.Vector3,
    radius: number,
    fallbackDirX = 1,
    fallbackDirZ = 0,
  ): THREE.Vector3 {
    const fLen = Math.hypot(fallbackDirX, fallbackDirZ);
    const nx = fLen > 1e-4 ? fallbackDirX / fLen : 1;
    const nz = fLen > 1e-4 ? fallbackDirZ / fLen : 0;

    // Guard exact pond-center singularity before delegating to ValleyWorld
    if (Math.hypot(pos.x - POND_CENTER.x, pos.z - POND_CENTER.z) < 1e-4) {
      pos.x = POND_CENTER.x + nx * 0.02;
      pos.z = POND_CENTER.z + nz * 0.02;
    }

    // Guard exact collider-center singularity (dist < 1e-4) cleanly along fallback normal
    const colliders = this.world.getColliders();
    for (const c of colliders) {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d < 1e-4) {
        const minD = c.r + radius + 0.002;
        pos.x = c.x + nx * minD;
        pos.z = c.z + nz * minD;
      }
    }

    return this.world.resolveWorldPosition(pos, radius);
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

  private async openProfilePicker() {
    this.mode = "profile";
    this.clearStarterShowcase();
    this.clearBestiaryActor();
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
  }) {
    const created = await this.client.createProfile(input);
    await this.enterProfile(created.state);
  }

  private async enterProfile(st: MonsterSaveState) {
    this.state = st;
    this.client.setProfile(st.profileId, st.gradeBand);
    const cloakHex =
      CLOAK_COLORS.find((c) => c.id === st.cloakColor)?.hex ?? "#4d7c5d";
    this.tamer?.setCloakAccent(cloakHex);

    // Sync opened chests
    for (const ch of this.world.chests) {
      ch.opened = st.chestsOpened.includes(ch.id);
      if (ch.beacon) ch.beacon.visible = !ch.opened;
    }

    if (!st.starterChosen || st.monsters.length === 0) {
      await this.enterStarterShrine();
    } else {
      await this.enterExploreMode();
    }
  }

  private async enterStarterShrine() {
    this.mode = "starter";
    this.applyMood("sunlitMeadow");
    this.clearStarterShowcase();
    this.setOverworldActorsVisible(false);

    // Place all 3 original starters aligned 1:1 with the left-to-right cards (Emberfox left, Twigkin center, Dewshell right)!
    const offsets: [MonsterSpeciesId, number, number, number][] = [
      ["emberfox", 2.35, SHRINE_POS.z - 2.35, Math.PI + 0.25],
      ["twigkin", 0.0, SHRINE_POS.z - 2.75, Math.PI],
      ["dewshell", -2.35, SHRINE_POS.z - 2.35, Math.PI - 0.25],
    ];

    for (const [id, x, z, yaw] of offsets) {
      const sp = MONSTER_SPECIES[id];
      const pos = new THREE.Vector3(x, terrainHeight(x, z), z);
      const actor = await createCreatureActor(sp.modelPath, {
        rigKind: sp.rigKind,
        targetHeight: 1.55 * sp.scale,
        position: pos,
        yaw,
        eyeLightHex: sp.accentHex,
      });
      actor.setMood(this.world.getMood());
      this.scene.add(actor.anchor);
      this.starterShowcase.push({ speciesId: id, actor });
    }

    this.camYaw = Math.PI;
    this.camPitch = 0.14;
    this.camDist = 6.9;
    this.camLookTarget.set(0, terrainHeight(0, SHRINE_POS.z - 2.4) + 0.48, SHRINE_POS.z - 2.4);
    this.focusStarter("emberfox");
    this.ui.showStarterShrine(this.state?.name ?? "Tamer", "emberfox");
  }

  private focusStarter(speciesId: MonsterSpeciesId) {
    this.sound.unlock();
    this.sound.playUiPop(1.18);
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
    const res = await this.client.sendAction(this.state, {
      type: "pick_starter",
      speciesId,
      nickname: nickname || undefined,
    });
    this.state = res.state;
    this.sound.unlock();
    this.sound.playVictory();
    this.clearStarterShowcase();
    this.ui.toast(
      `${nickname || MONSTER_SPECIES[speciesId].name} joined your adventure!`,
      3000,
    );
    await this.enterExploreMode();
  }

  private setOverworldActorsVisible(visible: boolean) {
    if (this.tamer) this.tamer.anchor.visible = visible;
    if (this.partner) this.partner.anchor.visible = visible;
    for (const w of this.wilds) {
      const guardianReady =
        !w.spec.guardianOnly || (this.state ? guardianUnlocked(this.state) : false);
      w.actor.anchor.visible = visible && w.active && guardianReady;
    }
  }

  private async ensureLeadPartnerActor() {
    if (!this.state) return;
    const lead = getPartyMonsters(this.state)[0];
    if (!lead) return;
    if (this.partner && this.partnerSpeciesId === lead.speciesId) return;

    if (this.partner) {
      this.scene.remove(this.partner.anchor);
      this.partner.dispose();
      this.partner = null;
    }

    const sp = MONSTER_SPECIES[lead.speciesId];
    this.partnerPos.set(
      this.tamerPos.x + 1.5,
      terrainHeight(this.tamerPos.x + 1.5, this.tamerPos.z + 0.6),
      this.tamerPos.z + 0.6,
    );
    this.partner = await createCreatureActor(sp.modelPath, {
      rigKind: sp.rigKind,
      targetHeight: (lead.speciesId === "briarstag" ? 2.0 : 1.38) * sp.scale,
      position: this.partnerPos,
      yaw: this.tamerYaw,
      eyeLightHex: sp.accentHex,
      mass: massForSpecies(lead.speciesId),
    });
    this.partner.setMood(this.world.getMood());
    this.partnerSpeciesId = lead.speciesId;
    this.scene.add(this.partner.anchor);
  }

  private async enterExploreMode() {
    this.mode = "explore";
    this.battle = null;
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
    this.applyMood(this.savedExploreMood);

    await this.ensureLeadPartnerActor();

    // Unlock Briarstag guardian if 3+ caught!
    if (this.state && guardianUnlocked(this.state)) {
      const stag = this.wilds.find((w) => w.spec.guardianOnly);
      if (stag && !stag.active && stag.respawnTimer <= 0) {
        stag.active = true;
        this.ui.toast("Briarstag, the Archway Guardian, appeared beneath the Stone Arch!", 3800);
      }
    }

    this.setOverworldActorsVisible(true);
    this.camDist = 9.0;
    this.camClearDist = 9.0;
    this.camSnapClear = true;
    this.camPitch = 0.34;
    this.ui.setModeVisibility("explore");
    this.syncExploreHud();
  }

  private async swapLead(monsterId: string) {
    if (!this.state) return;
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
  }

  private toggleExploreMood() {
    this.sound.unlock();
    this.sound.playUiPop(1.05);
    this.savedExploreMood =
      this.savedExploreMood === "inkwellDusk" ? "sunlitMeadow" : "inkwellDusk";
    if (this.mode === "explore" || this.mode === "battle") {
      this.applyMood(this.savedExploreMood);
    }
    this.syncExploreHud();
  }

  private syncExploreHud() {
    if (!this.state || this.mode !== "explore") return;
    const moodLabel =
      this.savedExploreMood === "inkwellDusk" ? "Golden Dusk" : "Sunlit Meadow";
    this.ui.updateExploreHud(
      this.state,
      moodLabel,
      this.contextAction?.label ?? null,
      this.sound.isMuted(),
    );
  }

  // ---- Overworld Interactions (Campfire, Chests, Shrine, Wild Battle, Sneak Catch) ----

  private async healAtCampfire() {
    if (!this.state) return;
    const res = await this.client.sendAction(this.state, { type: "heal_campfire" });
    this.state = res.state;
    this.vfx.spawnHealBurst(
      new THREE.Vector3(CAMPFIRE_POS.x, terrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z), CAMPFIRE_POS.z),
    );
    this.tamer?.playAction("cheer");
    this.partner?.playAction("cheer");
    this.sound.playHeal();
    this.ui.toast("Campfire warmth restored your team's HP & Capture Orbs!");
    this.syncExploreHud();
  }

  private async tryOpenChest(chest: WorldChest) {
    if (!this.state || chest.opened) return;
    const problem = await this.client.nextProblem();
    this.ui.showMathGate({
      actionLabel: `Unlock ${chest.label}`,
      problem,
      streak: 0,
      onSpeak: (t) => void this.client.speakText(t),
      onCancel: () => {},
      onResolve: async ({ correct, solveMs }) => {
        void this.client.recordAttempt(problem, correct, solveMs);
        if (!correct) {
          this.sound.playMathWrong();
          this.ui.toast("The lock clicked shut — try again anytime!");
          return;
        }
        this.sound.playVictory();
        const res = await this.client.sendAction(this.state!, {
          type: "open_chest",
          chestId: chest.id,
          orbReward: chest.orbReward,
          berryReward: chest.berryReward,
        });
        this.state = res.state;
        this.world.markChestOpened(chest.id);
        this.vfx.spawnHealBurst(
          new THREE.Vector3(chest.x, terrainHeight(chest.x, chest.z), chest.z),
        );
        this.tamer?.playAction("cheer");
        this.ui.toast(
          `Chest opened! +${chest.orbReward} Capture Orbs & +${chest.berryReward} XP Berries!`,
          3200,
        );
        this.syncExploreHud();
      },
    });
  }

  private async executeSneakThrow(target: WildInstance) {
    if (!this.state || this.sneakBusy || !target.active) return;
    if (this.state.orbs <= 0) {
      this.ui.toast("Out of Capture Orbs! Rest at the Meadow Campfire to refill.");
      return;
    }
    this.sneakBusy = true;
    const sp = MONSTER_SPECIES[target.spec.speciesId];
    const problem = await this.client.nextProblem();

    this.ui.showMathGate({
      actionLabel: `Sneak Catch ${sp.name}!`,
      problem,
      streak: 1,
      onSpeak: (t) => void this.client.speakText(t),
      onCancel: () => {
        this.sneakBusy = false;
      },
      onResolve: async ({ correct, solveMs }) => {
        void this.client.recordAttempt(problem, correct, solveMs);
        if (!correct) {
          this.sound.playMathWrong();
          this.sneakBusy = false;
          this.ui.toast(`Oops! ${sp.name} spotted you — battle time!`);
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
              onWiggle: (idx) => this.sound.playOrbWiggle(idx),
              onResult: async (success) => {
                this.sneakBusy = false;
                if (success) {
                  this.sound.playCatchFanfare();
                  await this.completeCatch(target, true);
                } else {
                  this.sound.playOrbBreakout();
                  target.actor.setCaptured(false);
                  const res = await this.client.sendAction(this.state!, {
                    type: "sync_hp",
                    orbsDelta: -1,
                  });
                  this.state = res.state;
                  this.ui.toast(`${sp.name} popped out! Get ready to battle!`);
                  this.startBattle(target);
                }
              },
            });
          },
        });
      },
    });
  }

  private async completeCatch(target: WildInstance, usedOrb: boolean) {
    if (!this.state) return;
    target.active = false;
    target.respawnTimer = 28;
    target.actor.anchor.visible = false;
    target.actor.setCaptured(false);

    const res = await this.client.sendAction(this.state, {
      type: "catch",
      speciesId: target.spec.speciesId,
      level: target.spec.level,
      usedOrb,
    });
    this.state = res.state;
    const newMon =
      (res.meta?.monster as OwnedMonster | undefined) ??
      this.state.monsters[this.state.monsters.length - 1];

    this.tamer?.playAction("cheer");
    this.partner?.playAction("cheer");

    this.ui.showCatchNicknameModal(newMon, async (nickname) => {
      if (nickname && this.state) {
        const renamed = await this.client.sendAction(this.state, {
          type: "nickname",
          monsterId: newMon.id,
          nickname,
        });
        this.state = renamed.state;
      }
      await this.enterExploreMode();
      this.ui.toast(
        `${nickname || MONSTER_SPECIES[newMon.speciesId].name} was added to your Bestiary!`,
        3000,
      );
    });
  }

  // ---- Fluid Overworld Moving-Attack Ambush -> Seamless Meadow Battle ----

  /** Shared wild combat selector used by BOTH [F] ambush key AND explore prompt for 100% sync */
  private findBestWildCombatTarget(maxDist = 13.5): WildInstance | null {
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

  private launchOverworldAmbush(target: WildInstance) {
    if (
      this.mode !== "explore" ||
      !this.state ||
      !target.active ||
      this.ambushTarget ||
      this.sneakBusy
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

    const leadSp = MONSTER_SPECIES[lead.speciesId];
    const move = leadSp.moves[0];
    const wildStats = monsterStatsForLevel(target.spec.speciesId, target.spec.level);
    const calc = calculateMoveDamage({
      attackerSpeciesId: lead.speciesId,
      attackerLevel: lead.level,
      defenderSpeciesId: target.spec.speciesId,
      defenderLevel: target.spec.level,
      move,
      streak: 1,
    });
    // Opening ambush deals real damage while leaving enough HP for a fun battle & catch!
    const maxAmbush = Math.max(4, Math.floor(wildStats.maxHp * 0.65));
    const ambushDamage = Math.min(maxAmbush, Math.max(4, Math.round(calc.damage * 0.85)));

    // Aim partner toward the wild creature while Tamer keeps moving fluidly!
    this.partnerYaw = Math.atan2(
      target.pos.x - this.partnerPos.x,
      target.pos.z - this.partnerPos.z,
    );
    if (this.partner) {
      this.partner.anchor.rotation.y = this.partnerYaw;
    }

    const fireSpell = () => {
      if (this.mode !== "explore" || !target.active) {
        this.ambushTarget = null;
        return;
      }
      const from = this.partner
        ? this.partner.getCastOrigin()
        : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0));
      const to = target.actor.getWorldCenter();
      this.vfx.spawnMoveVfx(move.vfx, from, to, () => {
        if (this.mode !== "explore" || !target.active) {
          this.ambushTarget = null;
          return;
        }
        this.sound.playSpellImpact(move.vfx, {
          heavy: true,
          effectiveness: calc.effectiveness,
          isCrit: calc.isCrit,
        });
        target.actor.playAction("hit", {
          heavy: true,
          hitStyle: hitStyleForVfx(move.vfx),
          flashHex: 0xffe994,
        });
        const impulseDir = target.pos.clone().sub(this.partnerPos);
        impulseDir.y = 0;
        if (impulseDir.lengthSq() > 0.001) impulseDir.normalize();
        else impulseDir.set(1, 0, 0);

        this.hitstopTimer = 0.092;
        this.battleFovOffset = -4.8;
        this.camKickVel.set(impulseDir.x * 5.0, -1.4, impulseDir.z * 5.0);
        this.shakeTimer = 0.16;
        this.shakeMag = Math.max(this.shakeMag, 0.16);
        this.exposureBoost = 0.18;
        this.impactPulse = 0.72;
        this.vfx.spawnDustPuff(target.pos);
        this.world.triggerGrassBlast(target.pos, 1.65, {
          dirX: impulseDir.x,
          dirZ: impulseDir.z,
          radial: false,
        });

        const popupAnchor = target.actor.getWorldCenter().add(new THREE.Vector3(0, 0.72, 0));
        const screen = this.projectWorldToScreen(popupAnchor);
        this.ui.spawnDamagePopup({
          x: screen.x,
          y: screen.y,
          damage: ambushDamage,
          heavy: true,
          isCrit: calc.isCrit,
          effectiveness: calc.effectiveness,
          customTag: "AMBUSH!",
        });

        window.setTimeout(() => {
          this.ambushTarget = null;
          if (this.mode === "explore" && target.active) {
            this.startBattle(target, {
              ambushDamage,
              ambushMoveName: move.name,
              attackerName: monsterDisplayName(lead),
            });
          }
        }, 380);
      });
    };

    this.sound.playSpellCharge(move.vfx);
    if (this.partner) {
      this.vfx.spawnChargeAura(move.vfx, this.partner.anchor.position, target.actor.getWorldCenter());
      this.partner.playAction("cast", {
        castStyle: castStyleForVfx(move.vfx),
        dur: 0.76,
        triggerAt: 0.28,
        onTrigger: fireSpell,
      });
    } else {
      fireSpell();
    }
  }

  private startBattle(
    wild: WildInstance,
    ambush?: { ambushDamage: number; ambushMoveName: string; attackerName: string },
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

    this.mode = "battle";
    this.ambushTarget = null;
    this.tamerVel.set(0, 0, 0);
    this.tamerJumpY = 0;
    this.tamerJumpVel = 0;
    this.tamerAirborne = false;
    this.lastActualSpeed = 0;
    this.prevTamerSpeed = 0;
    this.sound.unlock();
    this.sound.setBattleDuck(true);
    this.sound.playBattleStart();
    this.sneakAiming = false;
    this.vfx.hideAimArc();
    this.ui.setAimIndicator(false);

    // Hide other wild creatures during battle so framing stays super clean
    for (const w of this.wilds) {
      w.actor.anchor.visible = w === wild;
      w.actor.setHighlight(false);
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

    // Heroic 3/4 framing: score candidate camera yaws against BOTH foreground obstructions
    // AND background silhouette clutter (chests, campfire, shrine, trees) directly behind either combatant!
    const battleCamDist = 5.55;
    const battleCamPitch = 0.15;
    const candidateYaws = [
      resolvedAxisYaw - Math.PI * 0.62,
      resolvedAxisYaw + Math.PI * 0.62,
      resolvedAxisYaw - Math.PI * 0.54,
      resolvedAxisYaw + Math.PI * 0.54,
      resolvedAxisYaw - Math.PI * 0.70,
      resolvedAxisYaw + Math.PI * 0.70,
      resolvedAxisYaw - Math.PI * 0.46,
      resolvedAxisYaw + Math.PI * 0.46,
    ];
    const worldColliders = this.world.getColliders();
    // Include landmarks & chests explicitly so no chest/campfire/shrine photobombs a combatant's silhouette!
    const silhouetteProps: Array<{ x: number; z: number; r: number; weight: number }> = [
      ...worldColliders.map((c) => ({ x: c.x, z: c.z, r: c.r, weight: 1.0 })),
      ...this.world.chests.map((ch) => ({ x: ch.x, z: ch.z, r: 1.05, weight: 2.2 })),
      { x: CAMPFIRE_POS.x, z: CAMPFIRE_POS.z, r: 1.45, weight: 1.8 },
      { x: SHRINE_POS.x, z: SHRINE_POS.z, r: 1.85, weight: 1.6 },
    ];

    const scoreRayObstacles = (
      ax: number,
      az: number,
      bx: number,
      bz: number,
      tMin: number,
      tMax: number,
      pad: number,
      scale: number,
    ): number => {
      const segX = bx - ax;
      const segZ = bz - az;
      const segLenSq = Math.max(0.001, segX * segX + segZ * segZ);
      let pen = 0;
      for (const prop of silhouetteProps) {
        const rawT = ((prop.x - ax) * segX + (prop.z - az) * segZ) / segLenSq;
        if (rawT < tMin || rawT > tMax) continue;
        const t = THREE.MathUtils.clamp(rawT, tMin, tMax);
        const px = ax + segX * t;
        const pz = az + segZ * t;
        const d = Math.hypot(prop.x - px, prop.z - pz);
        const clearance = prop.r + pad;
        if (d < clearance) {
          pen += (clearance - d) * prop.weight * scale;
        }
      }
      return pen;
    };

    let bestCamYaw = candidateYaws[0];
    let bestObstruction = Infinity;
    const horiz = battleCamDist * Math.cos(battleCamPitch);
    for (const cy of candidateYaws) {
      const camX = center.x + Math.sin(cy) * horiz;
      const camZ = center.z + Math.cos(cy) * horiz;
      let penalty = 0;

      // 1. Foreground obstructions between camera and center / partner / wild
      penalty += scoreRayObstacles(center.x, center.z, camX, camZ, 0.12, 1.08, 1.05, 3.2);
      penalty += scoreRayObstacles(this.partnerPos.x, this.partnerPos.z, camX, camZ, 0.12, 1.04, 0.9, 2.6);
      penalty += scoreRayObstacles(wild.pos.x, wild.pos.z, camX, camZ, 0.12, 1.04, 0.9, 2.6);

      // 2. Background silhouette clutter directly behind partnerPos & wildPos along camera sightline!
      for (const actorPos of [this.partnerPos, wild.pos]) {
        const rayX = actorPos.x - camX;
        const rayZ = actorPos.z - camZ;
        const rayLen = Math.hypot(rayX, rayZ) || 1;
        const ux = rayX / rayLen;
        const uz = rayZ / rayLen;
        const bgStartX = actorPos.x + ux * 0.5;
        const bgStartZ = actorPos.z + uz * 0.5;
        const bgEndX = actorPos.x + ux * 8.5;
        const bgEndZ = actorPos.z + uz * 8.5;
        // Close-behind props (0.5m..4.5m behind creature) get highest clutter penalty
        penalty += scoreRayObstacles(bgStartX, bgStartZ, bgEndX, bgEndZ, 0.0, 0.55, 1.15, 2.8);
        penalty += scoreRayObstacles(bgStartX, bgStartZ, bgEndX, bgEndZ, 0.55, 1.0, 0.95, 1.1);
      }

      // 3. Keep camera well inside valley bowl and out of deep pond water
      const camR = Math.hypot(camX, camZ);
      if (camR > 18.2) penalty += (camR - 18.2) * 3.0;
      const pondNorm = Math.hypot(
        (camX - POND_CENTER.x) / (POND_CENTER.rx * 0.95),
        (camZ - POND_CENTER.z) / (POND_CENTER.rz * 0.95),
      );
      if (pondNorm < 1.0) penalty += (1.0 - pondNorm) * 4.0;

      // 4. Tiny tie-breaker favoring classic partner-left / wild-right framing when equally unobstructed
      if (Math.sin(resolvedAxisYaw - cy) < 0) {
        penalty += 0.15;
      }

      if (penalty < bestObstruction) {
        bestObstruction = penalty;
        bestCamYaw = cy;
      }
    }

    // Place Tamer gracefully behind partner & on the FAR flank away from camera so Tamer frames the
    // battle heroically without crowding the foreground corner or blocking Partner's silhouette!
    const camOffX = Math.sin(bestCamYaw);
    const camOffZ = Math.cos(bestCamYaw);
    const camOnRight = camOffX * rRightX + camOffZ * rRightZ >= 0;
    const tamerFlankSign = camOnRight ? -1 : 1;
    this.tamerPos.set(
      this.partnerPos.x - rFwdX * 1.15 + rRightX * (1.55 * tamerFlankSign),
      0,
      this.partnerPos.z - rFwdZ * 1.15 + rRightZ * (1.55 * tamerFlankSign),
    );
    this.resolveActorMultiPass(this.tamerPos, 0.5, 2, -rFwdX, -rFwdZ);
    this.tamerYaw = Math.atan2(
      wild.pos.x - this.tamerPos.x,
      wild.pos.z - this.tamerPos.z,
    );
    this.applyBattleStance(this.tamer, this.tamerPos, this.tamerYaw);

    this.camYaw = bestCamYaw;
    this.camPitch = battleCamPitch;
    this.camDist = battleCamDist;
    this.camClearDist = battleCamDist;
    this.camSnapClear = true;
    this.camLookTarget.set(center.x, center.y + 0.86, center.z);
    this.positionOrbitCamera(this.camLookTarget, this.camDist, this.camPitch);
    this.camera.updateMatrixWorld(true);

    // Compile against the visible combatants and their eye lights.
    this.post.withRenderTarget(() => this.vfx.warmup(this.renderer, this.camera));
    this.ui.resetBattleHpGhosts();
    this.battleFovOffset = ambush ? -2.2 : 0;
    this.battleDistOffset = 0;
    this.battleCamBiasWeight = 0;
    this.battleCamBiasHold = 0;
    this.exposureBoost = 0;
    this.exposureTarget = this.getBaseExposure();
    const wildStats = monsterStatsForLevel(wild.spec.speciesId, wild.spec.level);
    const startWildHp = ambush
      ? Math.max(1, wildStats.maxHp - ambush.ambushDamage)
      : wildStats.maxHp;
    this.battle = {
      wild,
      playerMonsterId: activeLead.id,
      wildHp: startWildHp,
      wildMaxHp: wildStats.maxHp,
      streak: ambush ? 1 : 0,
      busy: false,
      statusText: ambush
        ? `Ambush! ${ambush.attackerName}'s ${ambush.ambushMoveName} dealt ${ambush.ambushDamage} damage! Your turn!`
        : `A wild ${MONSTER_SPECIES[wild.spec.speciesId].name} appeared! Choose your move!`,
      savedTamerPos,
      savedPartnerPos,
      center,
      axisYaw: resolvedAxisYaw,
    };
    if (ambush) {
      this.ui.pulseBattleCard("wild");
    }

    this.syncBattleHudSideAlignment();
    this.renderBattleHud();
  }

  /** Projects both combatants into screen NDC X so left creature ALWAYS maps to left HP card */
  private syncBattleHudSideAlignment() {
    if (!this.battle) return;
    const pCenter = this.partner
      ? this.partner.getWorldCenter()
      : this.partnerPos.clone().add(new THREE.Vector3(0, 0.7, 0));
    const wCenter = this.battle.wild.actor.getWorldCenter();
    const pNdc = pCenter.project(this.camera);
    const wNdc = wCenter.project(this.camera);
    // Small deadzone around exact overlap prevents flicker during camera cross-over
    if (Math.abs(pNdc.x - wNdc.x) > 0.03) {
      this.ui.setBattleHudSwapped(pNdc.x > wNdc.x);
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

  private renderBattleHud() {
    if (!this.state || !this.battle) return;
    const player = this.getBattlePlayer();
    if (!player) return;
    const catchOdds = calculateCatchChance({
      speciesId: this.battle.wild.spec.speciesId,
      hpRatio: this.battle.wildHp / Math.max(1, this.battle.wildMaxHp),
      isSneak: false,
      streak: this.battle.streak,
    });
    this.ui.renderBattleHud({
      player,
      wildSpeciesId: this.battle.wild.spec.speciesId,
      wildLevel: this.battle.wild.spec.level,
      wildHp: this.battle.wildHp,
      wildMaxHp: this.battle.wildMaxHp,
      orbs: this.state.orbs,
      streak: this.battle.streak,
      catchPercent: Math.round(catchOdds * 100),
      busy: this.battle.busy,
      party: getPartyMonsters(this.state),
      statusText: this.battle.statusText,
    });
  }

  private async triggerBattleMove(move: MonsterMove) {
    if (!this.battle || this.battle.busy) return;
    const player = this.getBattlePlayer();
    if (!player) return;

    this.battle.busy = true;
    this.renderBattleHud();

    const problem = await this.client.nextProblem();
    this.ui.showMathGate({
      actionLabel: `Cast ${move.name}!`,
      problem,
      streak: this.battle.streak,
      onSpeak: (t) => void this.client.speakText(t),
      onCancel: () => {
        if (this.battle) {
          this.battle.busy = false;
          this.renderBattleHud();
        }
      },
      onResolve: ({ correct, solveMs }) => {
        void this.client.recordAttempt(problem, correct, solveMs);
        if (!this.battle) return;
        if (correct) {
          this.battle.streak += 1;
          this.sound.playMathCorrect(this.battle.streak);
          this.executePlayerAttack(player, move);
        } else {
          // High-stakes Prodigy rule: wrong answer misses turn & wild monster strikes back!
          this.battle.streak = 0;
          this.sound.playMathWrong();
          this.battle.statusText = `${move.name} fizzled! Wild ${MONSTER_SPECIES[this.battle.wild.spec.speciesId].name} strikes back!`;
          this.renderBattleHud();
          window.setTimeout(() => this.executeWildCounterattack(), 520);
        }
      },
    });
  }

  private projectWorldToScreen(worldPos: THREE.Vector3): { x: number; y: number } {
    const p = worldPos.clone().project(this.camera);
    return {
      x: (p.x * 0.5 + 0.5) * window.innerWidth,
      y: (-p.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  private triggerBattleImpactFeel(opts: {
    attackerPos: THREE.Vector3;
    targetPos: THREE.Vector3;
    targetCenter: THREE.Vector3;
    heavy: boolean;
    isCrit: boolean;
    effectiveness: "super" | "normal" | "resist";
    damage: number;
    side: "player" | "wild";
  }) {
    const superHit = opts.isCrit || opts.effectiveness === "super";
    // 1. Real impact hitstop freeze-frame!
    this.hitstopTimer = superHit ? 0.115 : opts.heavy ? 0.088 : 0.052;
    // 2. Dynamic FOV punch + directional camera impulse along attack vector (punchy without clipping!)
    this.battleFovOffset = superHit ? -6.2 : opts.heavy ? -4.8 : -3.0;
    this.battleDistOffset = superHit ? -1.05 : opts.heavy ? -0.78 : -0.42;
    this.battleCamBiasPos.copy(opts.targetCenter);
    this.battleCamBiasWeight = 0.44;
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
    // 4. Physical ground skid dust + directional meadow grass shockwave under target's feet!
    this.vfx.spawnDustPuff(opts.targetPos);
    if (opts.heavy || superHit) {
      this.vfx.spawnDustPuff(opts.targetPos.clone().add(new THREE.Vector3(0.28, 0, -0.22)));
    }
    this.world.triggerGrassBlast(opts.targetPos, superHit ? 1.85 : opts.heavy ? 1.55 : 1.1, {
      dirX: impulseDir.x,
      dirZ: impulseDir.z,
      radial: opts.heavy,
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
    if (!this.battle) return;
    const wild = this.battle.wild;
    const heavy = move.slot === "power";
    const calc = calculateMoveDamage({
      attackerSpeciesId: player.speciesId,
      attackerLevel: player.level,
      defenderSpeciesId: wild.spec.speciesId,
      defenderLevel: wild.spec.level,
      move,
      streak: this.battle.streak,
    });

    const bonusNote = [
      calc.isCrit ? "CRITICAL!" : "",
      calc.effectiveness === "super" ? "Super effective!" : "",
    ]
      .filter(Boolean)
      .join(" ");

    this.battle.statusText = `${monsterDisplayName(player)} used ${move.name}! ${bonusNote}`;
    this.renderBattleHud();

    // Anticipation camera focus on caster + subtle dramatic dim on Power moves!
    if (this.partner) {
      this.battleCamBiasPos.copy(this.partner.getWorldCenter());
      this.battleCamBiasWeight = heavy ? 0.36 : 0.24;
      this.battleCamBiasHold = 0.42;
      this.battleDistOffset = heavy ? -0.68 : -0.32;
      if (heavy) this.exposureTarget = 0.88;
    }

    const fireVfx = () => {
      const from = this.partner
        ? this.partner.getCastOrigin()
        : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0));
      const to = wild.actor.getWorldCenter();
      this.vfx.spawnMoveVfx(move.vfx, from, to, () => {
        this.sound.playSpellImpact(move.vfx, {
          heavy,
          effectiveness: calc.effectiveness,
          isCrit: calc.isCrit,
        });
        if (!this.battle) return;
        const isSuperHit = heavy || calc.isCrit || calc.effectiveness === "super";
        wild.actor.playAction("hit", {
          heavy: isSuperHit,
          hitStyle: hitStyleForVfx(move.vfx),
          flashHex: calc.isCrit ? 0xffe680 : calc.effectiveness === "super" ? 0xaafcf0 : 0xffffff,
        });
        this.triggerBattleImpactFeel({
          attackerPos: this.partnerPos,
          targetPos: wild.pos,
          targetCenter: wild.actor.getWorldCenter(),
          heavy,
          isCrit: calc.isCrit,
          effectiveness: calc.effectiveness,
          damage: calc.damage,
          side: "wild",
        });
        this.battle.wildHp = Math.max(0, this.battle.wildHp - calc.damage);
        this.battle.statusText = `Hit for ${calc.damage} damage! ${bonusNote}`;
        this.renderBattleHud();

        if (this.battle.wildHp <= 0) {
          window.setTimeout(() => void this.handleBattleVictory(), 960);
        } else {
          window.setTimeout(() => this.executeWildCounterattack(), 920);
        }
      });
    };

    if (this.partner) {
      this.sound.playSpellCharge(move.vfx);
      this.vfx.spawnChargeAura(move.vfx, this.partner.anchor.position, wild.actor.getWorldCenter());
      this.partner.playAction("cast", {
        castStyle: castStyleForVfx(move.vfx),
        dur: heavy ? 1.12 : 0.96,
        onTrigger: fireVfx,
      });
    } else {
      fireVfx();
    }
  }

  private executeWildCounterattack() {
    if (!this.battle || !this.state) return;
    const player = this.getBattlePlayer();
    if (!player) return;

    const wild = this.battle.wild;
    const wildSp = MONSTER_SPECIES[wild.spec.speciesId];
    const wildMove = wildSp.moves[Math.random() > 0.65 ? 1 : 0];
    const heavy = wildMove.slot === "power";
    const calc = calculateMoveDamage({
      attackerSpeciesId: wild.spec.speciesId,
      attackerLevel: wild.spec.level,
      defenderSpeciesId: player.speciesId,
      defenderLevel: player.level,
      move: wildMove,
      isWild: true,
    });

    this.battle.statusText = `Wild ${wildSp.name} used ${wildMove.name}!`;
    this.renderBattleHud();

    // Anticipation focus toward wild caster
    this.battleCamBiasPos.copy(wild.actor.getWorldCenter());
    this.battleCamBiasWeight = heavy ? 0.34 : 0.22;
    this.battleCamBiasHold = 0.42;
    this.battleDistOffset = heavy ? -0.58 : -0.28;
    if (heavy) this.exposureTarget = 0.9;

    this.sound.playSpellCharge(wildMove.vfx);
    this.vfx.spawnChargeAura(
      wildMove.vfx,
      wild.actor.anchor.position,
      this.partner ? this.partner.getWorldCenter() : this.partnerPos,
    );
    wild.actor.playAction("cast", {
      castStyle: castStyleForVfx(wildMove.vfx),
      dur: heavy ? 1.12 : 0.96,
      onTrigger: () => {
        const from = wild.actor.getCastOrigin();
        const to = this.partner
          ? this.partner.getWorldCenter()
          : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0));
        this.vfx.spawnMoveVfx(wildMove.vfx, from, to, () => {
          this.sound.playSpellImpact(wildMove.vfx, {
            heavy,
            effectiveness: calc.effectiveness,
            isCrit: calc.isCrit,
          });
          if (!this.battle || !this.state) return;
          const isSuperHit = heavy || calc.isCrit || calc.effectiveness === "super";
          this.partner?.playAction("hit", {
            heavy: isSuperHit,
            hitStyle: hitStyleForVfx(wildMove.vfx),
            flashHex: 0xffdfd0,
          });
          this.triggerBattleImpactFeel({
            attackerPos: wild.pos,
            targetPos: this.partnerPos,
            targetCenter: this.partner
              ? this.partner.getWorldCenter()
              : this.partnerPos.clone().add(new THREE.Vector3(0, 1, 0)),
            heavy,
            isCrit: calc.isCrit,
            effectiveness: calc.effectiveness,
            damage: calc.damage,
            side: "player",
          });
          const nextHp = Math.max(0, player.hp - calc.damage);
          this.state = {
            ...this.state,
            monsters: this.state.monsters.map((m) =>
              m.id === player.id ? { ...m, hp: nextHp } : m,
            ),
          };
          this.battle.statusText = `${monsterDisplayName(player)} took ${calc.damage} damage!`;
          this.renderBattleHud();

          if (nextHp <= 0) {
            window.setTimeout(() => void this.handlePlayerFaint(), 960);
          } else {
            window.setTimeout(() => {
              if (!this.battle) return;
              this.battle.busy = false;
              this.battle.statusText = "Your turn! Pick a move or toss a Capture Orb!";
              this.renderBattleHud();
            }, 720);
          }
        });
      },
    });
  }

  private async triggerBattleOrb() {
    if (!this.battle || this.battle.busy || !this.state || this.state.orbs <= 0) return;
    this.battle.busy = true;
    this.renderBattleHud();

    const wild = this.battle.wild;
    const sp = MONSTER_SPECIES[wild.spec.speciesId];
    const problem = await this.client.nextProblem();

    this.ui.showMathGate({
      actionLabel: `Throw Capture Orb at ${sp.name}!`,
      problem,
      streak: this.battle.streak,
      onSpeak: (t) => void this.client.speakText(t),
      onCancel: () => {
        if (this.battle) {
          this.battle.busy = false;
          this.renderBattleHud();
        }
      },
      onResolve: ({ correct, solveMs }) => {
        void this.client.recordAttempt(problem, correct, solveMs);
        if (!this.battle || !this.state) return;
        if (!correct) {
          this.battle.streak = 0;
          this.sound.playMathWrong();
          this.battle.statusText = `The Capture Orb missed! Wild ${sp.name} counterattacks!`;
          this.renderBattleHud();
          window.setTimeout(() => this.executeWildCounterattack(), 550);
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
        const caught = Math.random() < odds;
        this.battle.statusText = "Capture Orb away...";
        this.renderBattleHud();

        this.tamer?.playAction("throw", {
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
              onWiggle: (idx) => {
                this.sound.playOrbWiggle(idx);
                if (this.battle) {
                  this.battle.statusText = `Wiggle ${".".repeat(idx)}`;
                  this.renderBattleHud();
                }
              },
              onResult: async (success) => {
                if (!this.battle || !this.state) return;
                if (success) {
                  this.sound.playCatchFanfare();
                  const partyHp = Object.fromEntries(
                    this.state.monsters.map((m) => [m.id, m.hp]),
                  );
                  const synced = await this.client.sendAction(this.state, {
                    type: "sync_hp",
                    partyHp,
                  });
                  this.state = synced.state;
                  const targetWild = this.battle.wild;
                  this.battle = null;
                  await this.completeCatch(targetWild, true);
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
                  window.setTimeout(() => this.executeWildCounterattack(), 750);
                }
              },
            });
          },
        });
      },
    });
  }

  private async triggerBattleSwap(monsterId: string) {
    if (!this.battle || this.battle.busy || !this.state) return;
    this.battle.playerMonsterId = monsterId;
    const res = await this.client.sendAction(this.state, {
      type: "set_lead",
      monsterId,
    });
    this.state = res.state;
    await this.ensureLeadPartnerActor();
    if (this.partner) {
      this.applyBattleStance(this.partner, this.partnerPos, this.partnerYaw);
      this.partner.playAction("cheer");
    }
    this.vfx.spawnHealBurst(this.partnerPos);
    const active = this.getBattlePlayer();
    this.battle.statusText = `Go, ${active ? monsterDisplayName(active) : "partner"}!`;
    this.renderBattleHud();
  }

  private async handleBattleVictory() {
    if (!this.battle || !this.state) return;
    const wild = this.battle.wild;
    const leadId = this.battle.playerMonsterId;
    const xpGain = 16 + wild.spec.level * 6;
    const partyHp = Object.fromEntries(this.state.monsters.map((m) => [m.id, m.hp]));

    wild.active = false;
    wild.respawnTimer = 26;
    wild.actor.anchor.visible = false;

    const res = await this.client.sendAction(this.state, {
      type: "battle_victory",
      leadMonsterId: leadId,
      xpGain,
      orbReward: 1,
      partyHp,
    });
    this.state = res.state;

    const leveledUp = Boolean(res.meta?.leveledUp);
    const newLevel = Number(res.meta?.newLevel ?? 1);
    this.tamer?.playAction("cheer");
    this.partner?.playAction("cheer");
    this.sound.playVictory();
    this.ui.toast(
      leveledUp
        ? `Victory! +${xpGain} XP & +1 Orb — LEVEL UP to Lv ${newLevel}!`
        : `Victory! +${xpGain} XP & +1 Capture Orb!`,
      3400,
    );

    await this.enterExploreMode();
  }

  private async handlePlayerFaint() {
    if (!this.battle || !this.state) return;
    const party = getPartyMonsters(this.state);
    const nextAlive = party.find((m) => m.hp > 0);
    if (nextAlive) {
      await this.triggerBattleSwap(nextAlive.id);
      this.battle.busy = false;
      this.renderBattleHud();
      return;
    }

    // Whole party fainted → gentle warp to Campfire Glade at full HP!
    const healed = await this.client.sendAction(this.state, { type: "heal_campfire" });
    this.state = healed.state;
    this.tamerPos.set(CAMPFIRE_POS.x, terrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z - 2.2), CAMPFIRE_POS.z - 2.2);
    this.partnerPos.set(CAMPFIRE_POS.x + 1.5, terrainHeight(CAMPFIRE_POS.x + 1.5, CAMPFIRE_POS.z - 2.0), CAMPFIRE_POS.z - 2.0);
    await this.enterExploreMode();
    this.vfx.spawnHealBurst(this.tamerPos);
    this.sound.playHeal();
    this.ui.toast("You hurried back to the warm Meadow Campfire — everyone is healed!", 3600);
  }

  private async fleeBattle() {
    if (!this.battle || !this.state) return;
    const partyHp = Object.fromEntries(this.state.monsters.map((m) => [m.id, m.hp]));
    const res = await this.client.sendAction(this.state, {
      type: "sync_hp",
      partyHp,
    });
    this.state = res.state;
    this.tamerPos.copy(this.battle.savedTamerPos);
    this.partnerPos.copy(this.battle.savedPartnerPos);
    this.ui.toast("Got away safely!");
    await this.enterExploreMode();
  }

  // ---- 3D Slate-Studio Bestiary ----

  private async openBestiary() {
    if (!this.state) return;
    this.mode = "bestiary";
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
      targetHeight: (mon.speciesId === "briarstag" ? 2.15 : 1.6) * sp.scale,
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
      this.sound.playSpellCharge(MONSTER_SPECIES[mon.speciesId].moves[0].vfx);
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
      const res = await this.client.sendAction(this.state, {
        type: "use_berry",
        monsterId: mon.id,
      });
      this.state = res.state;
      this.bestiaryActor?.playAction("cheer");
      this.sound.playHeal();
      const updated = this.state.monsters.find((m) => m.id === mon.id) ?? mon;
      this.ui.showBestiary(this.state, updated);
      this.ui.toast(
        res.meta?.leveledUp
          ? `${monsterDisplayName(updated)} leveled up to Lv ${updated.level}!`
          : `Yum! ${monsterDisplayName(updated)} gained +22 XP!`,
      );
    }
  }

  private closeBestiary() {
    this.clearBestiaryActor();
    void this.enterExploreMode();
  }

  // ---- Input & Event Binding ----

  private bindEvents() {
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: true });
  }

  private onResize = () => {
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
    this.sound.unlock();
    if (this.isTypingTarget(e.target)) return;
    const code = e.code;
    this.keys.add(code);

    if (this.mode === "explore") {
      if (code === "Space" && !this.tamerAirborne) {
        this.tamerAirborne = true;
        this.tamerJumpVel = 6.2;
        const surf = this.detectSurface(this.tamerPos.x, this.tamerPos.z);
        this.vfx.spawnDustPuff(this.tamerPos, this.surfacePuffColor(surf));
        this.sound.playJump();
      } else if (code === "KeyF") {
        const target = this.findBestWildCombatTarget(13.5);
        if (target) {
          this.launchOverworldAmbush(target);
        } else {
          this.ui.toast("Move a little closer to a wild creature to strike!", 1800);
        }
      } else if (code === "KeyE") {
        // [E] is strictly for world interactables (Campfire, Chest, Shrine) — never hijacked by wilds
        this.worldInteractAction?.run();
      } else if (code === "KeyB") {
        void this.openBestiary();
      } else if (code === "KeyQ" && !this.sneakBusy) {
        this.sneakAiming = true;
      }
    } else if (this.mode === "bestiary" && code === "Escape") {
      this.closeBestiary();
    }
  };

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
    if (e.button === 2 && this.mode === "explore" && !this.sneakBusy) {
      this.sneakAiming = true;
      return;
    }
    this.dragging = true;
    this.dragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.dragStartX;
    const dy = e.clientY - this.dragStartY;
    if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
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
    const wasClick = this.dragging && !this.dragMoved;
    this.dragging = false;
    if (wasClick) this.handleCanvasClick(e.clientX, e.clientY);
  };

  private onWheel = (e: WheelEvent) => {
    const minD = this.mode === "bestiary" ? 2.6 : this.mode === "battle" ? 3.9 : 5.2;
    const maxD = this.mode === "bestiary" ? 6.5 : this.mode === "battle" ? 10.5 : 14.5;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.004, minD, maxD);
  };

  private handleCanvasClick(clientX: number, clientY: number) {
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

    if (this.mode === "explore") {
      for (const w of this.wilds) {
        if (!w.active || !w.actor.anchor.visible) continue;
        const hits = this.raycaster.intersectObject(w.actor.anchor, true);
        if (hits.length > 0 && w.pos.distanceTo(this.tamerPos) < 14.5) {
          this.launchOverworldAmbush(w);
          return;
        }
      }
    }
  }

  private releaseSneakThrow() {
    this.sneakAiming = false;
    this.vfx.hideAimArc();
    this.ui.setAimIndicator(false);
    const target = this.sneakTarget;
    this.sneakTarget = null;
    if (target && target.active) {
      void this.executeSneakThrow(target);
    } else {
      this.ui.toast("Move a little closer to a wild creature while aiming [Q]!");
    }
  }

  // ---- Per-Frame Update Loop ----

  private loop = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, this.clock.getDelta());
    this.lastFrameDt = rawDt;
    const inHitstop = this.hitstopTimer > 0;
    if (inHitstop) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
    }
    const dt = inHitstop ? rawDt * 0.06 : rawDt;
    this.elapsed += dt;

    // Spring-damper directional camera impulse (clean kick + fast settle!)
    const kSpring = 180;
    const kDamp = 22;
    this.camKickVel.addScaledVector(this.camKickVec, -kSpring * rawDt);
    this.camKickVel.multiplyScalar(Math.max(0, 1 - kDamp * rawDt));
    this.camKickVec.addScaledVector(this.camKickVel, rawDt);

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
    this.post.setImpactPulse(this.impactPulse);

    this.world.update(dt, this.elapsed);
    this.vfx.update(dt);

    if (this.mode === "explore") {
      this.updateExplore(dt);
    } else if (this.mode === "starter") {
      this.updateStarterCamera(dt);
    } else if (this.mode === "battle") {
      this.updateBattle(dt, rawDt);
    } else if (this.mode === "bestiary") {
      this.updateBestiary(dt);
    } else {
      // Gentle scenic flyover behind profile picker
      this.camYaw += dt * 0.14;
      const target = new THREE.Vector3(0, 1.4, 3.0);
      this.positionOrbitCamera(target, 11.8, 0.34);
    }

    if (this.mode === "explore" || this.mode === "battle") {
      this.camera.updateMatrixWorld();
      (this.world as ExtendedValleyWorld).renderPondReflection?.(
        this.renderer,
        this.camera,
      );
    }

    this.post.render();
  };

  private detectSurface(x: number, z: number): "water" | "dirt" | "grass" {
    const pondNorm = Math.hypot(
      (x - POND_CENTER.x) / (POND_CENTER.rx * 1.04),
      (z - POND_CENTER.z) / (POND_CENTER.rz * 1.04),
    );
    if (pondNorm < 1.05) return "water";

    // Main north-south trail & pond side trail
    if (z >= -14.5 && z <= 14.0) {
      const t = THREE.MathUtils.clamp((13.0 - z) / 27.5, 0, 1);
      const trailX = Math.sin(t * Math.PI * 1.4) * 2.4 + t * 2.2;
      if (Math.abs(x - trailX) < 1.45) return "dirt";
    }
    if (x >= -8.0 && x <= 1.2) {
      const t = THREE.MathUtils.clamp((0.6 - x) / 8.2, 0, 1);
      const trailZ = 5.5 - t * 5.8 + Math.sin(t * Math.PI) * 1.4;
      if (Math.abs(z - trailZ) < 1.35) return "dirt";
    }
    if (
      Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z) < 3.4 ||
      Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z) < 3.6 ||
      Math.hypot(x - ARCH_POS.x, z - (ARCH_POS.z + 1.8)) < 3.0
    ) {
      return "dirt";
    }
    return "grass";
  }

  private surfacePuffColor(surface: "water" | "dirt" | "grass"): number {
    if (surface === "water") return 0x8beeff;
    if (surface === "dirt") return 0xd2b793;
    return 0xb5c989;
  }

  private updateExplore(dt: number) {
    const safeDt = Math.max(dt, 0.001);

    // 1. Tamer WASD + Sprint + Jump locomotion with post-collision velocity derivation
    let inX = 0;
    let inZ = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) inZ -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) inZ += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) inX -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) inX += 1;

    const moving = inX !== 0 || inZ !== 0;
    const sprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    const maxSpd = sprinting ? 7.6 : 4.9;
    let turnRate = 0;
    const prevVelX = this.tamerVel.x;
    const prevVelZ = this.tamerVel.z;

    if (moving && !this.sneakBusy) {
      const len = Math.hypot(inX, inZ);
      inX /= len;
      inZ /= len;
      const sy = Math.sin(this.camYaw);
      const cy = Math.cos(this.camYaw);
      const wx = inX * cy + inZ * sy;
      const wz = -inX * sy + inZ * cy;

      const targetYaw = Math.atan2(wx, wz);
      const diff = wrapAngle(targetYaw - this.tamerYaw);
      const turnAlpha = 1 - Math.exp(-11 * dt);
      const step = diff * turnAlpha;
      this.tamerYaw = wrapAngle(this.tamerYaw + step);
      turnRate = step / safeDt;

      this.tamerVel.x = THREE.MathUtils.damp(this.tamerVel.x, wx * maxSpd, 10, dt);
      this.tamerVel.z = THREE.MathUtils.damp(this.tamerVel.z, wz * maxSpd, 10, dt);
    } else {
      this.tamerVel.x = THREE.MathUtils.damp(this.tamerVel.x, 0, 12, dt);
      this.tamerVel.z = THREE.MathUtils.damp(this.tamerVel.z, 0, 12, dt);
    }

    // Midpoint step velocity gives <0.5% displacement variance across 15/30/60/120 FPS
    let stepVx = (prevVelX + this.tamerVel.x) * 0.5;
    let stepVz = (prevVelZ + this.tamerVel.z) * 0.5;

    // Hardened adaptive-substep swept collision integration with 2-pass iterative depenetration
    // Handles diagonal wall-gliding, narrow boulder/pillar wedges, exact centers, steep slopes & multi-FPS steps
    const prevX = this.tamerPos.x;
    const prevZ = this.tamerPos.z;
    const fallbackNx = Math.hypot(stepVx, stepVz) > 0.01 ? -stepVx : -Math.sin(this.tamerYaw);
    const fallbackNz = Math.hypot(stepVx, stepVz) > 0.01 ? -stepVz : -Math.cos(this.tamerYaw);
    const plannedStep = Math.hypot(stepVx, stepVz) * dt;
    const substeps = Math.max(
      3,
      Math.min(8, Math.ceil(Math.max(dt / 0.012, plannedStep / 0.16))),
    );
    const subDt = dt / substeps;
    let contacted = false;

    for (let s = 0; s < substeps; s++) {
      const targetX = this.tamerPos.x + stepVx * subDt;
      const targetZ = this.tamerPos.z + stepVz * subDt;
      this.tamerPos.x = targetX;
      this.tamerPos.z = targetZ;

      let prevNx = 0;
      let prevNz = 0;
      let hadPass1 = false;

      // 2-pass iterative depenetration across all static colliders + pond rim + arena boundary
      for (let pass = 0; pass < 2; pass++) {
        const beforeX = this.tamerPos.x;
        const beforeZ = this.tamerPos.z;
        this.resolveWorldPositionSafe(this.tamerPos, 0.55, fallbackNx, fallbackNz);

        const pushX = this.tamerPos.x - beforeX;
        const pushZ = this.tamerPos.z - beforeZ;
        const pushLen = Math.hypot(pushX, pushZ);
        if (pushLen > 0.0002) {
          contacted = true;
          const nx = pushX / pushLen;
          const nz = pushZ / pushLen;

          if (pass === 1 && hadPass1 && nx * prevNx + nz * prevNz < -0.35) {
            // Wedged between opposing colliders (narrow boulder/pillar gap): stop cleanly without jitter
            this.tamerVel.x = 0;
            this.tamerVel.z = 0;
            stepVx = 0;
            stepVz = 0;
            break;
          }

          // Project velocity onto obstacle tangent so sliding along diagonal walls is silky-smooth
          const vn = this.tamerVel.x * nx + this.tamerVel.z * nz;
          if (vn < 0) {
            this.tamerVel.x -= vn * nx;
            this.tamerVel.z -= vn * nz;
          }
          const svn = stepVx * nx + stepVz * nz;
          if (svn < 0) {
            stepVx -= svn * nx;
            stepVz -= svn * nz;
          }

          if (pass === 0) {
            prevNx = nx;
            prevNz = nz;
            hadPass1 = true;
          }
        } else {
          break;
        }
      }
    }

    const actualVx = (this.tamerPos.x - prevX) / safeDt;
    const actualVz = (this.tamerPos.z - prevZ) / safeDt;
    const actualSpeed = Math.hypot(actualVx, actualVz);
    this.lastActualSpeed = actualSpeed;

    // Strictly derive velocity from real post-collision displacement whenever blocked or pinned
    if (contacted) {
      if (actualSpeed < 0.06) {
        this.tamerVel.x = 0;
        this.tamerVel.z = 0;
        this.lastActualSpeed = 0;
      } else {
        const velSpd = Math.hypot(this.tamerVel.x, this.tamerVel.z);
        if (velSpd > actualSpeed + 0.08) {
          this.tamerVel.x = actualVx;
          this.tamerVel.z = actualVz;
        }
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

    if (this.tamerAirborne) {
      this.tamerJumpVel -= 17.5 * dt;
      this.tamerJumpY += this.tamerJumpVel * dt;
      if (this.tamerJumpY <= 0) {
        this.tamerJumpY = 0;
        this.tamerJumpVel = 0;
        this.tamerAirborne = false;
        this.vfx.spawnDustPuff(this.tamerPos, puffColor);
        if (surface === "water") {
          this.vfx.spawnDustPuff(
            this.tamerPos.clone().add(new THREE.Vector3(0.24, 0, -0.18)),
            0x8beeff,
          );
          this.sound.playWaterSplash();
        } else {
          this.sound.playLand();
        }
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
        CAMPFIRE_POS,
        POND_CENTER,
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
      this.partner.anchor.position.copy(this.partnerPos);
      this.partner.anchor.rotation.y = this.partnerYaw;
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

    for (const w of this.wilds) {
      const unlocked =
        !w.spec.guardianOnly || (this.state ? guardianUnlocked(this.state) : false);
      if (!w.active) {
        if (unlocked && w.respawnTimer > 0) {
          w.respawnTimer -= dt;
          if (w.respawnTimer <= 0) {
            w.active = true;
            w.pos.set(w.spec.homeX, terrainHeight(w.spec.homeX, w.spec.homeZ), w.spec.homeZ);
            w.actor.anchor.position.copy(w.pos);
            w.actor.anchor.visible = true;
          }
        }
        continue;
      }

      const distToTamer = w.pos.distanceTo(this.tamerPos);
      if (distToTamer < 11.5 && distToTamer < aimDist) {
        aimDist = distToTamer;
        aimCandidate = w;
      }

      // Gentle wandering around habitat with actual-speed collision grounding
      w.waitTimer -= dt;
      w.reactCooldown = Math.max(0, w.reactCooldown - dt);
      const prevWX = w.pos.x;
      const prevWZ = w.pos.z;
      const toTargetX = w.target.x - w.pos.x;
      const toTargetZ = w.target.z - w.pos.z;
      const dTarget = Math.hypot(toTargetX, toTargetZ);
      let wTurn = 0;
      let triedWalking = false;

      if (distToTamer < 3.8) {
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
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * w.spec.roamRadius;
          w.target.set(w.spec.homeX + Math.cos(a) * r, 0, w.spec.homeZ + Math.sin(a) * r);
        }
      }

      const actualWSpeed = Math.hypot(w.pos.x - prevWX, w.pos.z - prevWZ) / safeDt;
      if (triedWalking && actualWSpeed < 0.25) {
        // Blocked against a rock or pond edge — pick a fresh roaming waypoint instead of pushing in place
        w.waitTimer = 0.9 + Math.random() * 1.4;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * w.spec.roamRadius;
        w.target.set(w.spec.homeX + Math.cos(a) * r, 0, w.spec.homeZ + Math.sin(a) * r);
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
        maxSpeed: 3.4,
        turnRate: wTurn,
        slopePitch: -(wSlope.hx * wFwdX + wSlope.hz * wFwdZ) * 0.38,
        slopeRoll: (wSlope.hx * wRightX + wSlope.hz * wRightZ) * 0.32,
      });
      w.actor.update(dt, this.elapsed);
      w.actor.setHighlight(this.sneakAiming && aimCandidate === w);

      if (nearestTwoPos.length < 2 && distToTamer < 12) {
        nearestTwoPos.push(w.pos);
      }
      const pondDist = Math.hypot(w.pos.x - POND_CENTER.x, w.pos.z - POND_CENTER.z);
      nearestPondWilds.push({ x: w.pos.x, z: w.pos.z, speed: actualWSpeed, pondDist });
    }

    // Update parting grass around Tamer, partner, and up to 2 nearby wild creatures!
    this.world.setActorPositions(
      this.tamerPos,
      this.partnerPos,
      nearestTwoPos[0],
      nearestTwoPos[1],
    );

    // Feed active actor positions & speeds to Pebble Pond's optional interactive water-ripple shader hook
    nearestPondWilds.sort((a, b) => a.pondDist - b.pondDist);
    const waterActors: Array<{ x: number; z: number; speed: number }> = [
      { x: this.tamerPos.x, z: this.tamerPos.z, speed: this.lastActualSpeed },
    ];
    if (this.partner) {
      waterActors.push({ x: this.partnerPos.x, z: this.partnerPos.z, speed: actualPartnerSpeed });
    }
    for (let i = 0; i < Math.min(2, nearestPondWilds.length); i++) {
      waterActors.push({
        x: nearestPondWilds[i].x,
        z: nearestPondWilds[i].z,
        speed: nearestPondWilds[i].speed,
      });
    }
    (
      this.world as {
        setWaterActors?: (actors: Array<{ x: number; z: number; speed: number }>) => void;
      }
    ).setWaterActors?.(waterActors);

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
          `Sneak Aim Locked: ${MONSTER_SPECIES[aimCandidate.spec.speciesId].name} — Release to Throw!`,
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
        this.ui.setAimIndicator(true, "Aiming Capture Orb — Move closer to a wild creature!");
      }
    }

    // 5. Contextual Interaction Prompt: cleanly separate [E] World Interactables vs [F] Wild Combat
    const dCamp = Math.hypot(
      this.tamerPos.x - CAMPFIRE_POS.x,
      this.tamerPos.z - CAMPFIRE_POS.z,
    );
    const dShrine = Math.hypot(
      this.tamerPos.x - SHRINE_POS.x,
      this.tamerPos.z - SHRINE_POS.z,
    );
    const nearChest = this.world.chests.find(
      (c) => !c.opened && Math.hypot(this.tamerPos.x - c.x, this.tamerPos.z - c.z) < 2.8,
    );

    let nextWorldInteract: {
      kind: "chest" | "campfire" | "shrine";
      label: string;
      run: () => void;
    } | null = null;
    if (nearChest) {
      nextWorldInteract = {
        kind: "chest",
        label: `[E] Unlock ${nearChest.label}`,
        run: () => void this.tryOpenChest(nearChest),
      };
    } else if (dCamp < 3.2) {
      nextWorldInteract = {
        kind: "campfire",
        label: "[E] Warm up at Campfire (Full Heal + Refill Orbs)",
        run: () => void this.healAtCampfire(),
      };
    } else if (dShrine < 3.4) {
      nextWorldInteract = {
        kind: "shrine",
        label: "[E] Inspect 3D Bestiary Shrine",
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
        label: `[F] / Click: Strike Wild ${sp.name} (Lv ${target.spec.level}) into Battle · Hold [Q] Sneak Orb`,
        run: () => this.launchOverworldAmbush(target),
      };
    }

    this.contextAction = nextCtx;
    this.hudSyncTimer += dt;
    if (
      (nextCtx?.label ?? null) !== this.lastPromptLabel ||
      this.hudSyncTimer > 0.6
    ) {
      this.lastPromptLabel = nextCtx?.label ?? null;
      this.hudSyncTimer = 0;
      this.syncExploreHud();
    }

    // 6. Smooth Inkwell 3/4 Follow Camera + Tamer-centered crisp shadows
    (this.world as ExtendedValleyWorld).updateShadowFocus?.(
      this.tamerPos.x,
      this.tamerPos.z,
    );
    const look = new THREE.Vector3(
      this.tamerPos.x,
      this.tamerPos.y + 1.35,
      this.tamerPos.z,
    );
    this.camLookTarget.lerp(look, Math.min(1, dt * 8));
    this.positionOrbitCamera(this.camLookTarget, this.camDist, this.camPitch);
  }

  private updateStarterCamera(dt: number) {
    for (const entry of this.starterShowcase) {
      entry.actor.update(dt, this.elapsed);
    }
    (this.world as ExtendedValleyWorld).updateShadowFocus?.(0, SHRINE_POS.z - 2.4);
    const target = new THREE.Vector3(0, terrainHeight(0, SHRINE_POS.z - 2.4) + 0.48, SHRINE_POS.z - 2.4);
    this.camLookTarget.lerp(target, Math.min(1, dt * 6));
    this.positionOrbitCamera(this.camLookTarget, this.camDist, this.camPitch);
  }

  private updateBattle(dt: number, rawDt = dt) {
    this.tamer?.update(dt, this.elapsed);
    this.partner?.update(dt, this.elapsed);
    this.battle?.wild.actor.update(dt, this.elapsed);
    if (this.battle) {
      (this.world as ExtendedValleyWorld).updateShadowFocus?.(
        this.battle.center.x,
        this.battle.center.z,
      );
      this.world.setActorPositions(
        this.partnerPos,
        this.battle.wild.pos,
        this.tamerPos,
      );
      (
        this.world as {
          setWaterActors?: (actors: Array<{ x: number; z: number; speed: number }>) => void;
        }
      ).setWaterActors?.([
        { x: this.tamerPos.x, z: this.tamerPos.z, speed: 0 },
        { x: this.partnerPos.x, z: this.partnerPos.z, speed: 0 },
        { x: this.battle.wild.pos.x, z: this.battle.wild.pos.z, speed: 0 },
      ]);
      if (this.battleCamBiasHold > 0) {
        this.battleCamBiasHold = Math.max(0, this.battleCamBiasHold - rawDt);
      } else {
        this.battleCamBiasWeight = THREE.MathUtils.damp(this.battleCamBiasWeight, 0, 5.5, rawDt);
        this.battleDistOffset = THREE.MathUtils.damp(this.battleDistOffset, 0, 4.8, rawDt);
        this.exposureTarget = this.getBaseExposure();
      }
      const look = new THREE.Vector3(
        this.battle.center.x,
        this.battle.center.y + 0.86,
        this.battle.center.z,
      );
      if (this.battleCamBiasWeight > 0.01) {
        look.lerp(this.battleCamBiasPos, this.battleCamBiasWeight);
      }
      this.camLookTarget.lerp(look, Math.min(1, rawDt * 8.5));
      const dynDist = THREE.MathUtils.clamp(this.camDist + this.battleDistOffset, 3.85, 11.5);
      this.positionOrbitCamera(this.camLookTarget, dynDist, this.camPitch);
      this.camera.updateMatrixWorld(true);
      this.syncBattleHudSideAlignment();
      this.sound.updateSpatialAmbience(
        this.battle.center.x,
        this.battle.center.z,
        CAMPFIRE_POS,
        POND_CENTER,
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

  private refreshCamOccluders() {
    const children = this.world.envPropsGroup.children;
    if (children.length === this.camOccluderChildCount) return;
    this.camOccluderChildCount = children.length;
    this.camOccluderMeshes.length = 0;
    this.world.envPropsGroup.updateMatrixWorld(true);

    for (const child of children) {
      if (!child.visible) continue;
      if ((child as THREE.InstancedMesh).isInstancedMesh) continue;
      if ((child as THREE.Sprite).isSprite) continue;
      if ((child as THREE.Light).isLight) continue;
      if ((child as THREE.Mesh).isMesh && !child.castShadow) continue;

      this.camScratchBox.setFromObject(child);
      if (this.camScratchBox.isEmpty()) continue;
      const h = this.camScratchBox.max.y - this.camScratchBox.min.y;
      // Ignore terrain, pond water, ground contact shadows, stepping stones, and tiny props;
      // keep solid tall scenery (archway, shrine, cliff-rock, trees, crystals, lanterns)
      if (h < 1.35) continue;

      child.traverse((obj) => {
        if ((obj as THREE.Sprite).isSprite) return;
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        if ((mesh as THREE.InstancedMesh).isInstancedMesh) return;
        if (!mesh.castShadow) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const isSolid = mats.some(
          (m) => m && m.depthWrite !== false && m.blending !== THREE.AdditiveBlending,
        );
        if (isSolid) {
          this.camOccluderMeshes.push(mesh);
        }
      });
    }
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
      this.mode === "bestiary" ? 0.35 : terrainHeight(desiredX, desiredZ) + groundPad;
    const desiredY = Math.max(desiredMinGround, target.y + sinP * dist);

    let clearTargetDist = dist;
    if (
      (this.mode === "explore" || this.mode === "battle") &&
      this.world.envPropsGroup.visible
    ) {
      this.refreshCamOccluders();
      if (this.camOccluderMeshes.length > 0) {
        this.camScratchDesired.set(desiredX, desiredY, desiredZ);
        this.camScratchDir.subVectors(this.camScratchDesired, target);
        const desiredLen = this.camScratchDir.length();
        if (desiredLen > 0.5) {
          // Camera-right horizontal basis for frustum-corner whisker rays
          this.camScratchRight.set(cosY, 0, -sinY);
          const offsets: [number, number][] = [
            [0, 0],
            [-0.58, 0],
            [0.58, 0],
            [-0.64, -0.38],
            [0.64, -0.38],
          ];
          let minHitDist = Infinity;
          for (const [ox, oy] of offsets) {
            this.camScratchEnd
              .copy(this.camScratchDesired)
              .addScaledVector(this.camScratchRight, ox);
            this.camScratchEnd.y += oy;
            this.camScratchDir.subVectors(this.camScratchEnd, target);
            const rayLen = this.camScratchDir.length();
            if (rayLen <= 0.65) continue;
            this.camScratchDir.divideScalar(rayLen);
            this.camRaycaster.set(target, this.camScratchDir);
            this.camRaycaster.near = 0.65;
            this.camRaycaster.far = rayLen + 0.35;
            const hits = this.camRaycaster.intersectObjects(this.camOccluderMeshes, false);
            if (hits.length > 0 && hits[0].distance < minHitDist) {
              minHitDist = hits[0].distance;
            }
          }
          if (minHitDist < desiredLen + 0.35) {
            const minClear = this.mode === "battle" ? 3.4 : 3.2;
            clearTargetDist = THREE.MathUtils.clamp(minHitDist - 0.62, minClear, dist);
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
      this.mode === "bestiary" ? 0.35 : terrainHeight(x, z) + groundPad;
    const y = Math.max(minGround, target.y + sinP * useDist);

    let sx = 0;
    let sy = 0;
    let sz = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - 0.016);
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

  /** Deterministic QA physics edge-case & multi-FPS displacement verification suite */
  runPhysicsEdgeChecksForQa() {
    const radius = 0.55;
    const colliders = this.world.getColliders();

    // (a) Exact collider-center singularity check
    const targetCol = colliders[0] ?? { x: CAMPFIRE_POS.x, z: CAMPFIRE_POS.z, r: 1.0 };
    const centerPos = new THREE.Vector3(targetCol.x, 0, targetCol.z);
    this.resolveWorldPositionSafe(centerPos, radius, 1, 0);
    const centerDist = Math.hypot(centerPos.x - targetCol.x, centerPos.z - targetCol.z);
    const exactCenterPass =
      Number.isFinite(centerPos.x) &&
      Number.isFinite(centerPos.z) &&
      Number.isFinite(centerPos.y) &&
      centerDist >= targetCol.r + radius - 0.01;

    // Helper: run pure swept-substep simulation using exact same physics as updateExplore
    const simulateRun = (
      startX: number,
      startZ: number,
      dirX: number,
      dirZ: number,
      maxSpd: number,
      durationSec: number,
      fps: number,
    ) => {
      const pos = new THREE.Vector3(startX, terrainHeight(startX, startZ), startZ);
      let vx = 0;
      let vz = 0;
      const dt = 1 / fps;
      const steps = Math.round(durationSec * fps);
      let minClearanceOk = true;
      for (let i = 0; i < steps; i++) {
        const prevVx = vx;
        const prevVz = vz;
        vx = THREE.MathUtils.damp(vx, dirX * maxSpd, 10, dt);
        vz = THREE.MathUtils.damp(vz, dirZ * maxSpd, 10, dt);
        let svx = (prevVx + vx) * 0.5;
        let svz = (prevVz + vz) * 0.5;
        const planned = Math.hypot(svx, svz) * dt;
        const substeps = Math.max(3, Math.min(8, Math.ceil(Math.max(dt / 0.012, planned / 0.16))));
        const subDt = dt / substeps;
        const fbX = Math.hypot(svx, svz) > 0.01 ? -svx : -dirX;
        const fbZ = Math.hypot(svx, svz) > 0.01 ? -svz : -dirZ;
        for (let s = 0; s < substeps; s++) {
          pos.x += svx * subDt;
          pos.z += svz * subDt;
          let prevNx = 0;
          let prevNz = 0;
          let hadPass1 = false;
          for (let pass = 0; pass < 2; pass++) {
            const bx = pos.x;
            const bz = pos.z;
            this.resolveWorldPositionSafe(pos, radius, fbX, fbZ);
            const px = pos.x - bx;
            const pz = pos.z - bz;
            const pl = Math.hypot(px, pz);
            if (pl > 0.0002) {
              const nx = px / pl;
              const nz = pz / pl;
              if (pass === 1 && hadPass1 && nx * prevNx + nz * prevNz < -0.35) {
                vx = 0;
                vz = 0;
                svx = 0;
                svz = 0;
                break;
              }
              const vn = vx * nx + vz * nz;
              if (vn < 0) {
                vx -= vn * nx;
                vz -= vn * nz;
              }
              const svn = svx * nx + svz * nz;
              if (svn < 0) {
                svx -= svn * nx;
                svz -= svn * nz;
              }
              if (pass === 0) {
                prevNx = nx;
                prevNz = nz;
                hadPass1 = true;
              }
            } else {
              break;
            }
          }
        }
        if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) {
          minClearanceOk = false;
        }
      }
      return { pos, vx, vz, ok: minClearanceOk };
    };

    // (b) Narrow archway pillar passage traversal (march cleanly through ARCH_POS center)
    const archRun = simulateRun(ARCH_POS.x, ARCH_POS.z + 3.2, 0, -1, 5.5, 1.4, 60);
    const archwayPass = archRun.ok && archRun.pos.z < ARCH_POS.z - 1.5;

    // (c) Opposing obstacle wedge stability (synthetic tight pinch between two opposing circles)
    const wedgeA = { x: -0.75, z: 0, r: 0.45 };
    const wedgeB = { x: 0.75, z: 0, r: 0.45 }; // gap 0.60 < diameter 1.10 -> forces opposing normals
    const wPos = new THREE.Vector3(0, 0, -1.2);
    let wvx = 0;
    let wvz = 4.9;
    let maxWedgeJitter = 0;
    let wedgedVelocityStopped = false;
    for (let step = 0; step < 30; step++) {
      const beforeX = wPos.x;
      const beforeZ = wPos.z;
      wPos.x += wvx * (1 / 60);
      wPos.z += wvz * (1 / 60);
      let prevNx = 0;
      let prevNz = 0;
      let hadPass1 = false;
      for (let pass = 0; pass < 2; pass++) {
        const bx = wPos.x;
        const bz = wPos.z;
        for (const c of [wedgeA, wedgeB]) {
          const dx = wPos.x - c.x;
          const dz = wPos.z - c.z;
          const d = Math.hypot(dx, dz);
          const minD = c.r + radius;
          if (d < minD) {
            const nx = d > 1e-4 ? dx / d : 0;
            const nz = d > 1e-4 ? dz / d : -1;
            wPos.x = c.x + nx * minD;
            wPos.z = c.z + nz * minD;
          }
        }
        const px = wPos.x - bx;
        const pz = wPos.z - bz;
        const pl = Math.hypot(px, pz);
        if (pl > 0.0002) {
          const nx = px / pl;
          const nz = pz / pl;
          if (pass === 1 && hadPass1 && nx * prevNx + nz * prevNz < -0.35) {
            wvx = 0;
            wvz = 0;
            wedgedVelocityStopped = true;
            break;
          }
          const vn = wvx * nx + wvz * nz;
          if (vn < 0) {
            wvx -= vn * nx;
            wvz -= vn * nz;
          }
          if (pass === 0) {
            prevNx = nx;
            prevNz = nz;
            hadPass1 = true;
          }
        }
      }
      if (step > 12) {
        maxWedgeJitter = Math.max(maxWedgeJitter, Math.abs(wPos.x - beforeX));
      }
      // Match real updateExplore post-collision velocity grounding: when wedged displacement stalls, zero velocity cleanly!
      const wedgeRealSpeed = Math.hypot(wPos.x - beforeX, wPos.z - beforeZ) / (1 / 60);
      if (step > 12 && wedgeRealSpeed < 0.12) {
        wvx = 0;
        wvz = 0;
        wedgedVelocityStopped = true;
      }
    }
    const wedgeStablePass =
      Number.isFinite(wPos.x) &&
      Number.isFinite(wPos.z) &&
      maxWedgeJitter < 0.02 &&
      (wedgedVelocityStopped || Math.hypot(wvx, wvz) < 0.05);

    // (d) Steep slope traversal & pond boundary clamp
    const pondTest = new THREE.Vector3(POND_CENTER.x, 0, POND_CENTER.z);
    this.resolveWorldPositionSafe(pondTest, radius, 1, 0);
    const pondDist = Math.hypot(
      (pondTest.x - POND_CENTER.x) / (POND_CENTER.rx * 0.84),
      (pondTest.z - POND_CENTER.z) / (POND_CENTER.rz * 0.84),
    );
    const slopeRun = simulateRun(0, -14.0, 0, -1, 6.0, 1.4, 60);
    const slopeRadius = Math.hypot(slopeRun.pos.x, slopeRun.pos.z);
    const slopeAndPondPass =
      Number.isFinite(pondTest.y) &&
      pondDist >= 0.72 &&
      slopeRun.ok &&
      slopeRadius <= 19.65 &&
      Math.abs(slopeRun.pos.y - terrainHeight(slopeRun.pos.x, slopeRun.pos.z)) < 0.02;

    // (e) Multi-FPS movement displacement consistency (15, 30, 60, 120 FPS) across clear central meadow
    const fpsList = [15, 30, 60, 120] as const;
    const displacements: Record<number, number> = {};
    for (const fps of fpsList) {
      const r = simulateRun(0, 2.5, 0, -1, 7.6, 1.0, fps);
      displacements[fps] = Number(Math.hypot(r.pos.x - 0, r.pos.z - 2.5).toFixed(3));
    }
    const vals = Object.values(displacements);
    const minDisp = Math.min(...vals);
    const maxDisp = Math.max(...vals);
    const spreadPct = Number((((maxDisp - minDisp) / Math.max(0.001, maxDisp)) * 100).toFixed(2));
    const multiFpsPass = spreadPct < 3.0;

    return {
      allPassed:
        exactCenterPass && archwayPass && wedgeStablePass && slopeAndPondPass && multiFpsPass,
      exactCenter: { pass: exactCenterPass, resolvedDist: Number(centerDist.toFixed(3)) },
      archwayPassage: { pass: archwayPass, endZ: Number(archRun.pos.z.toFixed(3)) },
      wedgeStability: {
        pass: wedgeStablePass,
        maxJitter: Number(maxWedgeJitter.toFixed(4)),
        velocityZeroed: wedgedVelocityStopped,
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

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.tamer?.dispose();
    this.partner?.dispose();
    this.clearStarterShowcase();
    this.clearBestiaryActor();
    for (const w of this.wilds) w.actor.dispose();
    this.sound.dispose();
    this.post.dispose();
    this.renderer.dispose();
  }
}
