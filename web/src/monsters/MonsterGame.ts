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
  SHRINE_POS,
} from "./PainterlyTextures";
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
  private camLookTarget = new THREE.Vector3(0, 1.2, 5.5);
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

  // Input state
  private keys = new Set<string>();
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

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
    this.vfx.warmup(this.renderer, this.camera);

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
        });
      } catch (err) {
        console.warn(`[MonsterGame] Failed to spawn ${spec.speciesId}:`, err);
      }
    }
  }

  private async openProfilePicker() {
    this.mode = "profile";
    this.clearStarterShowcase();
    this.clearBestiaryActor();
    this.world.setMood(this.savedExploreMood);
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
    this.world.setMood("sunlitMeadow");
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
    this.partnerSpeciesId = lead.speciesId;
    this.scene.add(this.partner.anchor);
  }

  private async enterExploreMode() {
    this.mode = "explore";
    this.battle = null;
    this.sneakAiming = false;
    this.sneakTarget = null;
    this.vfx.hideAimArc();
    this.ui.setAimIndicator(false);
    this.world.setMood(this.savedExploreMood);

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
      this.world.setMood(this.savedExploreMood);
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

  private findAmbushTarget(maxRange = 13.5): WildInstance | null {
    const camFwdX = -Math.sin(this.camYaw);
    const camFwdZ = -Math.cos(this.camYaw);
    let best: WildInstance | null = null;
    let bestScore = Infinity;
    for (const w of this.wilds) {
      if (!w.active || !w.actor.anchor.visible) continue;
      const dx = w.pos.x - this.tamerPos.x;
      const dz = w.pos.z - this.tamerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > maxRange) continue;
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
    this.sound.unlock();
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

    // Position partner and wild monster facing each other right in the meadow grass, Tamer cheering on sideline!
    const fwdX = Math.sin(axisYaw);
    const fwdZ = Math.cos(axisYaw);
    const rightX = Math.cos(axisYaw);
    const rightZ = -Math.sin(axisYaw);

    this.partnerPos.set(center.x - fwdX * 2.5, 0, center.z - fwdZ * 2.5);
    this.world.resolveWorldPosition(this.partnerPos, 0.5);
    this.partnerYaw = axisYaw;
    if (this.partner) {
      this.partner.anchor.position.copy(this.partnerPos);
      this.partner.anchor.rotation.y = this.partnerYaw;
      this.partner.setLocomotion({ speed: 0 });
    }

    wild.pos.set(center.x + fwdX * 2.5, 0, center.z + fwdZ * 2.5);
    this.world.resolveWorldPosition(wild.pos, 0.5);
    wild.yaw = axisYaw + Math.PI;
    wild.actor.anchor.position.copy(wild.pos);
    wild.actor.anchor.rotation.y = wild.yaw;
    wild.actor.setLocomotion({ speed: 0 });

    this.tamerPos.set(
      this.partnerPos.x - fwdX * 1.9 + rightX * 1.65,
      0,
      this.partnerPos.z - fwdZ * 1.9 + rightZ * 1.65,
    );
    this.world.resolveWorldPosition(this.tamerPos, 0.5);
    this.tamerYaw = Math.atan2(
      wild.pos.x - this.tamerPos.x,
      wild.pos.z - this.tamerPos.z,
    );
    if (this.tamer) {
      this.tamer.anchor.position.copy(this.tamerPos);
      this.tamer.anchor.rotation.y = this.tamerYaw;
      this.tamer.setLocomotion({ speed: 0 });
    }

    // Smooth cinematic 3/4 side angle right over the meadow clearing (orbitable!)
    this.camYaw = axisYaw + Math.PI * 0.34;
    this.camPitch = 0.24;
    this.camDist = 8.4;

    // Compile against the visible combatants and their eye lights.
    this.vfx.warmup(this.renderer, this.camera);
    this.ui.resetBattleHpGhosts();
    this.battleFovOffset = ambush ? -2.2 : 0;
    this.battleDistOffset = 0;
    this.battleCamBiasWeight = 0;
    this.battleCamBiasHold = 0;
    this.exposureBoost = 0;
    this.exposureTarget = 1.06;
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
      axisYaw,
    };
    if (ambush) {
      this.ui.pulseBattleCard("wild");
    }

    this.renderBattleHud();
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
    // 2. Dynamic FOV punch + directional camera impulse along attack vector (no muddy random vibration!)
    this.battleFovOffset = superHit ? -6.4 : opts.heavy ? -5.0 : -3.1;
    this.battleDistOffset = superHit ? -1.45 : opts.heavy ? -1.1 : -0.6;
    this.battleCamBiasPos.copy(opts.targetCenter);
    this.battleCamBiasWeight = 0.58;
    this.battleCamBiasHold = superHit ? 0.58 : opts.heavy ? 0.48 : 0.34;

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
    this.exposureTarget = 1.06;
    this.exposureBoost = superHit ? 0.24 : opts.heavy ? 0.18 : 0.1;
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
      this.battleCamBiasWeight = heavy ? 0.46 : 0.3;
      this.battleCamBiasHold = 0.42;
      this.battleDistOffset = heavy ? -0.95 : -0.4;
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
    this.battleCamBiasWeight = heavy ? 0.42 : 0.28;
    this.battleCamBiasHold = 0.42;
    this.battleDistOffset = heavy ? -0.8 : -0.35;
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
      this.partner.anchor.position.copy(this.partnerPos);
      this.partner.anchor.rotation.y = this.partnerYaw;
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
    this.world.setMood("slateStudio");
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
        this.sound.playJump();
      } else if (code === "KeyF") {
        const target = this.findAmbushTarget(13.5);
        if (target) {
          this.launchOverworldAmbush(target);
        } else {
          this.ui.toast("Move a little closer to a wild creature to strike!", 1800);
        }
      } else if (code === "KeyE") {
        this.contextAction?.run();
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
    const minD = this.mode === "bestiary" ? 2.6 : 5.2;
    const maxD = this.mode === "bestiary" ? 6.5 : 14.5;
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
    const targetExp = (this.mode === "battle" ? this.exposureTarget : 1.06) + this.exposureBoost;
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(
      this.renderer.toneMappingExposure,
      targetExp,
      8.5,
      rawDt,
    );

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

    this.renderer.render(this.scene, this.camera);
  };

  private updateExplore(dt: number) {
    // 1. Tamer WASD + Sprint + Jump locomotion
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
      const step = diff * Math.min(1, dt * 11);
      this.tamerYaw = wrapAngle(this.tamerYaw + step);
      turnRate = step / Math.max(dt, 0.001);

      this.tamerVel.x = THREE.MathUtils.lerp(this.tamerVel.x, wx * maxSpd, Math.min(1, dt * 10));
      this.tamerVel.z = THREE.MathUtils.lerp(this.tamerVel.z, wz * maxSpd, Math.min(1, dt * 10));
    } else {
      this.tamerVel.x = THREE.MathUtils.lerp(this.tamerVel.x, 0, Math.min(1, dt * 12));
      this.tamerVel.z = THREE.MathUtils.lerp(this.tamerVel.z, 0, Math.min(1, dt * 12));
    }

    this.tamerPos.x += this.tamerVel.x * dt;
    this.tamerPos.z += this.tamerVel.z * dt;
    this.world.resolveWorldPosition(this.tamerPos, 0.55);

    if (this.tamerAirborne) {
      this.tamerJumpVel -= 17.5 * dt;
      this.tamerJumpY += this.tamerJumpVel * dt;
      if (this.tamerJumpY <= 0) {
        this.tamerJumpY = 0;
        this.tamerJumpVel = 0;
        this.tamerAirborne = false;
        this.vfx.spawnDustPuff(this.tamerPos);
        this.sound.playLand();
      }
    }

    const tSpeed = Math.hypot(this.tamerVel.x, this.tamerVel.z);
    if (this.tamer) {
      this.tamer.anchor.position.set(
        this.tamerPos.x,
        this.tamerPos.y + this.tamerJumpY,
        this.tamerPos.z,
      );
      this.tamer.anchor.rotation.y = this.tamerYaw;
      this.tamer.setLocomotion({
        speed: tSpeed,
        maxSpeed: 7.6,
        turnRate,
        airborne: this.tamerAirborne,
        jumpVel: this.tamerJumpVel,
      });
      this.tamer.update(dt, this.elapsed);
      if (this.tamer.consumeStep()) {
        this.sound.playFootstep(sprinting && tSpeed > 5.2);
        if (sprinting && tSpeed > 5.2) this.vfx.spawnDustPuff(this.tamerPos);
      }
    }

    // 2. Companion Lead Monster Follow AI (trots beside Tamer, or locks onto ambush target while casting!)
    if (this.partner) {
      if (this.ambushLockTimer > 0) this.ambushLockTimer = Math.max(0, this.ambushLockTimer - dt);
      let pSpeed = 0;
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
          pSpeed = Math.min(7.8, dist * 3.1);
          const step = Math.min(dist, pSpeed * dt);
          this.partnerPos.x += (dx / dist) * step;
          this.partnerPos.z += (dz / dist) * step;
          this.world.resolveWorldPosition(this.partnerPos, 0.48);
          const wantYaw = Math.atan2(dx, dz);
          const diff = wrapAngle(wantYaw - this.partnerYaw);
          const yStep = diff * Math.min(1, dt * 10);
          this.partnerYaw = wrapAngle(this.partnerYaw + yStep);
          pTurn = yStep / Math.max(dt, 0.001);
        } else {
          this.partnerPos.y = terrainHeight(this.partnerPos.x, this.partnerPos.z);
        }
      }

      const slope = terrainSlope(this.partnerPos.x, this.partnerPos.z);
      const fwdX = Math.sin(this.partnerYaw);
      const fwdZ = Math.cos(this.partnerYaw);
      this.partner.anchor.position.copy(this.partnerPos);
      this.partner.anchor.rotation.y = this.partnerYaw;
      this.partner.setLocomotion({
        speed: pSpeed,
        maxSpeed: 7.4,
        turnRate: pTurn,
        slopePitch: -(slope.hx * fwdX + slope.hz * fwdZ) * 0.4,
      });
      this.partner.update(dt, this.elapsed);
    }

    // 3. Wild Creature Roaming AI + Respawn + Nearest Context Selection
    let nearestWild: WildInstance | null = null;
    let nearestWildDist = Infinity;
    let aimCandidate: WildInstance | null = null;
    let aimDist = Infinity;
    const nearestTwoPos: THREE.Vector3[] = [];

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
      if (distToTamer < nearestWildDist) {
        nearestWildDist = distToTamer;
        nearestWild = w;
      }
      if (distToTamer < 11.5 && distToTamer < aimDist) {
        aimDist = distToTamer;
        aimCandidate = w;
      }

      // Gentle wandering around habitat
      w.waitTimer -= dt;
      const toTargetX = w.target.x - w.pos.x;
      const toTargetZ = w.target.z - w.pos.z;
      const dTarget = Math.hypot(toTargetX, toTargetZ);
      let wSpeed = 0;

      if (distToTamer < 4.8) {
        // Turn curiously toward the player!
        const lookYaw = Math.atan2(
          this.tamerPos.x - w.pos.x,
          this.tamerPos.z - w.pos.z,
        );
        w.yaw = wrapAngle(w.yaw + wrapAngle(lookYaw - w.yaw) * Math.min(1, dt * 4));
      } else if (dTarget > 0.35 && w.waitTimer <= 0) {
        wSpeed = 1.45;
        w.pos.x += (toTargetX / dTarget) * wSpeed * dt;
        w.pos.z += (toTargetZ / dTarget) * wSpeed * dt;
        this.world.resolveWorldPosition(w.pos, 0.5);
        const wantYaw = Math.atan2(toTargetX, toTargetZ);
        w.yaw = wrapAngle(w.yaw + wrapAngle(wantYaw - w.yaw) * Math.min(1, dt * 6));
      } else if (w.waitTimer <= 0) {
        w.waitTimer = 1.8 + Math.random() * 2.8;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * w.spec.roamRadius;
        w.target.set(w.spec.homeX + Math.cos(a) * r, 0, w.spec.homeZ + Math.sin(a) * r);
      }

      w.actor.anchor.position.copy(w.pos);
      w.actor.anchor.rotation.y = w.yaw;
      w.actor.setLocomotion({ speed: wSpeed, maxSpeed: 3.4 });
      w.actor.update(dt, this.elapsed);
      w.actor.setHighlight(this.sneakAiming && aimCandidate === w);

      if (nearestTwoPos.length < 2 && distToTamer < 12) {
        nearestTwoPos.push(w.pos);
      }
    }

    // Update parting grass around Tamer, partner, and up to 2 nearby wild creatures!
    this.world.setActorPositions(
      this.tamerPos,
      this.partnerPos,
      nearestTwoPos[0],
      nearestTwoPos[1],
    );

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

    // 5. Contextual Interaction Prompt ([E] Campfire / Chest / Shrine / Wild Battle)
    let nextCtx: { label: string; run: () => void } | null = null;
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

    if (nearestWild && nearestWildDist < 8.5) {
      const sp = MONSTER_SPECIES[nearestWild.spec.speciesId];
      const target = nearestWild;
      nextCtx = {
        label: `[F] / Click: Strike Wild ${sp.name} (Lv ${target.spec.level}) into Battle · Hold [Q] Sneak Orb`,
        run: () => this.launchOverworldAmbush(target),
      };
    } else if (nearChest) {
      nextCtx = {
        label: `[E] Unlock ${nearChest.label}`,
        run: () => void this.tryOpenChest(nearChest),
      };
    } else if (dCamp < 3.2) {
      nextCtx = {
        label: "[E] Warm up at Campfire (Full Heal + Refill Orbs)",
        run: () => void this.healAtCampfire(),
      };
    } else if (dShrine < 3.4) {
      nextCtx = {
        label: "[E] Inspect 3D Bestiary Shrine",
        run: () => void this.openBestiary(),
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

    // 6. Smooth Inkwell 3/4 Follow Camera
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
    const target = new THREE.Vector3(0, terrainHeight(0, SHRINE_POS.z - 2.4) + 0.48, SHRINE_POS.z - 2.4);
    this.camLookTarget.lerp(target, Math.min(1, dt * 6));
    this.positionOrbitCamera(this.camLookTarget, this.camDist, this.camPitch);
  }

  private updateBattle(dt: number, rawDt = dt) {
    this.tamer?.update(dt, this.elapsed);
    this.partner?.update(dt, this.elapsed);
    this.battle?.wild.actor.update(dt, this.elapsed);
    if (this.battle) {
      this.world.setActorPositions(
        this.partnerPos,
        this.battle.wild.pos,
        this.tamerPos,
      );
      if (this.battleCamBiasHold > 0) {
        this.battleCamBiasHold = Math.max(0, this.battleCamBiasHold - rawDt);
      } else {
        this.battleCamBiasWeight = THREE.MathUtils.damp(this.battleCamBiasWeight, 0, 5.5, rawDt);
        this.battleDistOffset = THREE.MathUtils.damp(this.battleDistOffset, 0, 4.8, rawDt);
        this.exposureTarget = 1.06;
      }
      const look = new THREE.Vector3(
        this.battle.center.x,
        this.battle.center.y + 1.05,
        this.battle.center.z,
      );
      if (this.battleCamBiasWeight > 0.01) {
        look.lerp(this.battleCamBiasPos, this.battleCamBiasWeight);
      }
      this.camLookTarget.lerp(look, Math.min(1, rawDt * 8.5));
      const dynDist = THREE.MathUtils.clamp(this.camDist + this.battleDistOffset, 5.4, 13.5);
      this.positionOrbitCamera(this.camLookTarget, dynDist, this.camPitch);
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

  private positionOrbitCamera(target: THREE.Vector3, dist: number, pitch: number) {
    const horiz = Math.cos(pitch) * dist;
    const x = target.x + Math.sin(this.camYaw) * horiz;
    const z = target.z + Math.cos(this.camYaw) * horiz;
    const minGround =
      this.mode === "bestiary" ? 0.35 : terrainHeight(x, z) + 0.75;
    const y = Math.max(minGround, target.y + Math.sin(pitch) * dist);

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
    return {
      mode: this.mode,
      profileId: this.state?.profileId ?? null,
      starterChosen: this.state?.starterChosen ?? false,
      monsterCount: this.state?.monsters.length ?? 0,
      wildCount: this.wilds.filter((w) => w.active).length,
      tamerPos: this.tamerPos.toArray(),
      battleActive: Boolean(this.battle),
      ambushActive: Boolean(this.ambushTarget),
      audioLoaded: this.sound.getLoadedCount(),
      audioTotal: this.sound.getManifestCount(),
      online: this.client.online,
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
    this.renderer.dispose();
  }
}
