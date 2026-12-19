import type { MonsterMove } from "@institute/shared";
import { ZoneMusicSynth, type MusicZone } from "./ZoneMusicSynth";

export type { MusicZone };

type AudioGroup = "sfx" | "ui" | "ambience";

const AUDIO_MANIFEST: Record<string, string> = {
  // Ambience
  "campfire-crackle-loop": "/assets/audio/ambience/campfire-crackle-loop.mp3",

  // Physical & Starting Skill SFX
  "tackle-cast": "/assets/audio/sfx/tackle-cast.mp3",
  "tackle-impact": "/assets/audio/sfx/tackle-impact.mp3",
  "scratch-cast": "/assets/audio/sfx/scratch-cast.mp3",
  "scratch-impact": "/assets/audio/sfx/scratch-impact.mp3",
  "quick-dash-cast": "/assets/audio/sfx/quick-dash-cast.mp3",
  "quick-dash-impact": "/assets/audio/sfx/quick-dash-impact.mp3",
  "buff-atk": "/assets/audio/sfx/buff-atk.mp3",
  "buff-def": "/assets/audio/sfx/buff-def.mp3",
  "status-burn": "/assets/audio/sfx/status-burn.mp3",
  "status-para": "/assets/audio/sfx/status-para.mp3",

  // Bespoke Elemental Casts
  "fire-cast": "/assets/audio/sfx/fire-cast.mp3",
  "vines-cast": "/assets/audio/sfx/vines-cast.mp3",
  "leafstorm-cast": "/assets/audio/sfx/leafstorm-cast.mp3",
  "bubble-cast": "/assets/audio/sfx/bubble-cast.mp3",
  "wave-cast": "/assets/audio/sfx/wave-cast.mp3",
  "electric-cast": "/assets/audio/sfx/electric-cast.mp3",
  "crystal-cast": "/assets/audio/sfx/crystal-cast.mp3",
  "wind-cast": "/assets/audio/sfx/wind-cast.mp3",
  "starlight-cast": "/assets/audio/sfx/starlight-cast.mp3",

  // All 14 Bespoke Elemental Impacts
  "fireball-impact": "/assets/audio/sfx/fireball-impact.mp3",
  "fireburst-impact": "/assets/audio/sfx/fireburst-impact.mp3",
  "vines-impact": "/assets/audio/sfx/vines-impact.mp3",
  "leafstorm-impact": "/assets/audio/sfx/leafstorm-impact.mp3",
  "bubble-impact": "/assets/audio/sfx/bubble-impact.mp3",
  "wave-impact": "/assets/audio/sfx/wave-impact.mp3",
  "sparkburst-impact": "/assets/audio/sfx/sparkburst-impact.mp3",
  "lightning-impact": "/assets/audio/sfx/lightning-impact.mp3",
  "shards-impact": "/assets/audio/sfx/shards-impact.mp3",
  "crystalburst-impact": "/assets/audio/sfx/crystalburst-impact.mp3",
  "gust-impact": "/assets/audio/sfx/gust-impact.mp3",
  "windburst-impact": "/assets/audio/sfx/windburst-impact.mp3",
  "starlight-horn-impact": "/assets/audio/sfx/starlight-horn-impact.mp3",
  "starlight-impact": "/assets/audio/sfx/starlight-impact.mp3",

  // Movement, Capture Orb, Combat & UI
  "footstep-1": "/assets/audio/sfx/footstep-1.mp3",
  "footstep-2": "/assets/audio/sfx/footstep-2.mp3",
  "footstep-dirt-1": "/assets/audio/sfx/footstep-dirt-1.mp3",
  "footstep-dirt-2": "/assets/audio/sfx/footstep-dirt-2.mp3",
  "water-splash": "/assets/audio/sfx/water-splash.mp3",
  "grass-rustle": "/assets/audio/sfx/grass-rustle.mp3",
  jump: "/assets/audio/sfx/jump.mp3",
  land: "/assets/audio/sfx/land.mp3",
  "orb-throw": "/assets/audio/sfx/orb-throw.mp3",
  "orb-absorb": "/assets/audio/sfx/orb-absorb.mp3",
  "orb-wiggle": "/assets/audio/sfx/orb-wiggle.mp3",
  "orb-catch": "/assets/audio/sfx/orb-catch.mp3",
  "orb-breakout": "/assets/audio/sfx/orb-breakout.mp3",
  "battle-start": "/assets/audio/sfx/battle-start.mp3",
  "crit-layer": "/assets/audio/sfx/crit-layer.mp3",
  "math-correct": "/assets/audio/sfx/math-correct.mp3",
  "math-wrong": "/assets/audio/sfx/math-wrong.mp3",
  "heal-campfire": "/assets/audio/sfx/heal-campfire.mp3",
  victory: "/assets/audio/sfx/victory.mp3",
  "ui-click": "/assets/audio/sfx/ui-click.mp3",
};

const SPELL_CAST_KEY: Record<MonsterMove["vfx"], string> = {
  tackle: "tackle-cast",
  scratch: "scratch-cast",
  quick_dash: "quick-dash-cast",
  fireball: "fire-cast",
  fireburst: "fire-cast",
  vines: "vines-cast",
  leafstorm: "leafstorm-cast",
  bubble: "bubble-cast",
  wave: "wave-cast",
  sparkburst: "electric-cast",
  lightning: "electric-cast",
  shards: "crystal-cast",
  crystalburst: "crystal-cast",
  gust: "wind-cast",
  windburst: "wind-cast",
  starlight_horn: "starlight-cast",
  starlight: "starlight-cast",
};

const SPELL_IMPACT_KEY: Record<MonsterMove["vfx"], string> = {
  tackle: "tackle-impact",
  scratch: "scratch-impact",
  quick_dash: "quick-dash-impact",
  fireball: "fireball-impact",
  fireburst: "fireburst-impact",
  vines: "vines-impact",
  leafstorm: "leafstorm-impact",
  bubble: "bubble-impact",
  wave: "wave-impact",
  sparkburst: "sparkburst-impact",
  lightning: "lightning-impact",
  shards: "shards-impact",
  crystalburst: "crystalburst-impact",
  gust: "gust-impact",
  windburst: "windburst-impact",
  starlight_horn: "starlight-horn-impact",
  starlight: "starlight-impact",
};

/**
 * Sample-backed studio Web Audio manager powered by bespoke ElevenLabs SFX & looping ambience.
 * Features dedicated volume groups (sfx, ui, ambience), master DynamicsCompressor, natural pitch
 * randomization, per-event cooldowns, page-visibility pause/resume, and seamless meadow looping.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private groups: Record<AudioGroup, GainNode | null> = {
    sfx: null,
    ui: null,
    ambience: null,
  };
  private ambienceDuckGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private music = new ZoneMusicSynth();
  private duckTarget = 1.0;
  private battleDuckActive = false;
  private duckHoldUntilMs = 0;
  private duckReleaseTimer: ReturnType<typeof setTimeout> | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceRequested = false;
  private campfireSource: AudioBufferSourceNode | null = null;
  private campfireGain: GainNode | null = null;
  private campfirePanner: StereoPannerNode | null = null;
  private campfireTargetGain = 0;
  private campfirePan = 0;
  private lastAppliedCampfireGain = -1;
  private lastAppliedCampfirePan = -99;
  private lastSpatialUpdateMs = 0;
  private pondTargetGain = 0;
  private pondPan = 0;
  private activeOneShots = 0;
  private readonly maxConcurrentOneShots = 12;
  private spatialAmbienceRequested = false;
  private disposed = false;
  private preloadStarted = false;
  private muted = false;
  private musicMuted = false;
  private stepParity = 0;
  private lastPlayedAt = new Map<string, number>();
  private lastPitchSign = new Map<string, number>();

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.musicMuted = window.localStorage.getItem("institute_music_muted") === "1";
      } catch {
        // ignore storage errors
      }
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.onVisibilityChange);
    }
  }

  private onVisibilityChange = () => {
    if (!this.ctx) return;
    if (document.hidden && this.ctx.state === "running") {
      this.music.setPaused(true);
      void this.ctx.suspend();
    } else if (!document.hidden && !this.muted) {
      if (this.ctx.state !== "running") {
        void this.ctx.resume();
      }
      this.music.setPaused(this.muted || this.musicMuted);
    }
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      // Use "playback" latencyHint for a larger hardware audio buffer (~30-50ms) so older
      // laptops running 3D WebGL never suffer audio render-thread buffer underruns/cutouts.
      try {
        this.ctx = new AudioCtx({ latencyHint: "playback" });
      } catch {
        this.ctx = new AudioCtx();
      }

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.knee.value = 16;
      this.compressor.ratio.value = 4.5;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;

      const sfx = this.ctx.createGain();
      sfx.gain.value = 0.88;
      const ui = this.ctx.createGain();
      ui.gain.value = 0.72;
      const ambience = this.ctx.createGain();
      ambience.gain.value = 0.22;
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : 0.28;
      this.ambienceDuckGain = this.ctx.createGain();
      this.ambienceDuckGain.gain.value = this.duckTarget;

      sfx.connect(this.compressor);
      ui.connect(this.compressor);
      ambience.connect(this.ambienceDuckGain);
      this.musicGain.connect(this.ambienceDuckGain);
      this.ambienceDuckGain.connect(this.compressor);
      this.compressor.connect(this.master).connect(this.ctx.destination);

      this.music.setPaused(this.muted || this.musicMuted);
      this.music.attach(this.ctx, this.musicGain);

      this.groups = { sfx, ui, ambience };
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state !== "running") {
      void ctx.resume();
    }
    this.music.setPaused(this.muted || this.musicMuted);
    if (!this.preloadStarted) {
      this.preloadStarted = true;
      void this.preloadAll();
    }
    if (!this.ambienceRequested) {
      this.ambienceRequested = true;
      // Replaced continuous wind/water hiss bed with crisp Pokémon-style zone music!
      if (this.music.getZone() === "none") {
        this.music.setZone("town");
      }
    }
  }

  setMusicZone(zone: MusicZone) {
    if (this.disposed) return;
    this.music.setZone(zone);
  }

  getMusicZone(): MusicZone {
    return this.music.getZone();
  }

  async preloadAll(): Promise<number> {
    const ctx = this.ensureContext();
    if (!ctx) return 0;
    // Load high-frequency SFX first and stagger decodes in small batches so older laptop CPUs
    // don't stutter while decoding 50+ MP3s simultaneously on first interaction.
    const priorityKeys = [
      "ui-click",
      "footstep-1",
      "footstep-2",
      "footstep-dirt-1",
      "footstep-dirt-2",
      "jump",
      "land",
      "math-correct",
      "math-wrong",
      "battle-start",
      "tackle-cast",
      "tackle-impact",
      "scratch-cast",
      "scratch-impact",
      "orb-throw",
      "orb-absorb",
      "orb-wiggle",
      "orb-catch",
      "victory",
    ];
    const prioritySet = new Set(priorityKeys);
    const orderedKeys = [
      ...priorityKeys.filter((k) => k in AUDIO_MANIFEST),
      ...Object.keys(AUDIO_MANIFEST).filter((k) => !prioritySet.has(k)),
    ];

    const BATCH_SIZE = 3;
    for (let i = 0; i < orderedKeys.length; i += BATCH_SIZE) {
      if (this.disposed) break;
      const batch = orderedKeys.slice(i, i + BATCH_SIZE);
      await Promise.all(batch.map((k) => this.loadBuffer(k)));
      if (i + BATCH_SIZE < orderedKeys.length) {
        await new Promise((r) => setTimeout(r, 24));
      }
    }
    return this.buffers.size;
  }

  getLoadedCount(): number {
    return this.buffers.size;
  }

  getManifestCount(): number {
    return Object.keys(AUDIO_MANIFEST).length;
  }

  /**
   * Sustained combat ambience ducking: keeps meadow/campfire/pond beds gently tucked beneath
   * battle casts & dialogue while in battle, then releases smoothly when returning to explore.
   */
  setBattleDuck(active: boolean) {
    if (this.disposed) return;
    this.battleDuckActive = active;
    const baseLevel = active ? 0.34 : 1.0;
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    const holdingEventDuck = nowMs < this.duckHoldUntilMs;
    if (active) {
      this.duckTarget = holdingEventDuck ? Math.min(this.duckTarget, baseLevel) : baseLevel;
    } else if (!holdingEventDuck) {
      this.duckTarget = 1.0;
    }
    if (this.ctx && this.ambienceDuckGain) {
      const now = this.ctx.currentTime;
      const g = this.ambienceDuckGain.gain;
      if (typeof g.cancelAndHoldAtTime === "function") {
        g.cancelAndHoldAtTime(now);
      } else {
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
      }
      g.setTargetAtTime(this.duckTarget, now, active ? 0.14 : 0.28);
    }
  }

  /**
   * Event-driven dynamic audio ducking: smoothly dips all ambient loops (meadow, campfire, pond)
   * during important attacks, capture beats, and reward fanfares, then swells them gracefully back.
   */
  duckAmbience(holdSec = 0.55, duckLevel = 0.32, releaseSec = 0.72) {
    if (this.disposed) return;
    const clampedLevel = Math.max(0.05, Math.min(1.0, duckLevel));
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    const stillHolding = nowMs < this.duckHoldUntilMs;
    const baseLevel = this.battleDuckActive ? 0.34 : 1.0;
    this.duckTarget = stillHolding
      ? Math.min(this.duckTarget, clampedLevel)
      : Math.min(baseLevel, clampedLevel);
    this.duckHoldUntilMs = Math.max(this.duckHoldUntilMs, nowMs + Math.max(0.05, holdSec) * 1000);

    if (this.ctx && this.ambienceDuckGain) {
      const now = this.ctx.currentTime;
      const g = this.ambienceDuckGain.gain;
      if (typeof g.cancelAndHoldAtTime === "function") {
        g.cancelAndHoldAtTime(now);
      } else {
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
      }
      g.setTargetAtTime(this.duckTarget, now, 0.055);
    }

    if (this.duckReleaseTimer !== null) {
      clearTimeout(this.duckReleaseTimer);
      this.duckReleaseTimer = null;
    }

    const waitMs = Math.max(40, this.duckHoldUntilMs - nowMs);
    const tau = Math.max(0.14, releaseSec / 2.6);
    this.duckReleaseTimer = setTimeout(() => {
      this.duckReleaseTimer = null;
      if (this.disposed) return;
      const releaseTarget = this.battleDuckActive ? 0.34 : 1.0;
      this.duckTarget = releaseTarget;
      this.duckHoldUntilMs = 0;
      if (this.ctx && this.ambienceDuckGain) {
        const t = this.ctx.currentTime;
        const g = this.ambienceDuckGain.gain;
        if (typeof g.cancelAndHoldAtTime === "function") {
          g.cancelAndHoldAtTime(t);
        } else {
          g.cancelScheduledValues(t);
          g.setValueAtTime(g.value, t);
        }
        g.setTargetAtTime(releaseTarget, t, tau);
      }
    }, waitMs);
  }

  getAudioDebugState(): {
    loaded: number;
    total: number;
    duckTarget: number;
    campfireGain: number;
    pondGain: number;
    campfirePan: number;
    pondPan: number;
    activeOneShots: number;
    meadowActive: boolean;
    musicZone: MusicZone;
    musicMuted: boolean;
    muted: boolean;
  } {
    return {
      loaded: this.buffers.size,
      total: Object.keys(AUDIO_MANIFEST).length,
      duckTarget: this.duckTarget,
      campfireGain: Number(this.campfireTargetGain.toFixed(3)),
      pondGain: Number(this.pondTargetGain.toFixed(3)),
      campfirePan: Number(this.campfirePan.toFixed(3)),
      pondPan: Number(this.pondPan.toFixed(3)),
      activeOneShots: this.activeOneShots,
      meadowActive: Boolean(this.ambienceSource) || this.music.getZone() !== "none",
      musicZone: this.music.getZone(),
      musicMuted: this.musicMuted,
      muted: this.muted,
    };
  }

  getMixStateForQa(): {
    loaded: number;
    total: number;
    duckTarget: number;
    campfireGain: number;
    pondGain: number;
    campfirePan: number;
    pondPan: number;
    activeOneShots: number;
  } {
    return {
      loaded: this.buffers.size,
      total: Object.keys(AUDIO_MANIFEST).length,
      duckTarget: this.duckTarget,
      campfireGain: Number(this.campfireTargetGain.toFixed(3)),
      pondGain: Number(this.pondTargetGain.toFixed(3)),
      campfirePan: Number(this.campfirePan.toFixed(3)),
      pondPan: Number(this.pondPan.toFixed(3)),
      activeOneShots: this.activeOneShots,
    };
  }

  private loadBuffer(key: string): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(key);
    if (existing) return Promise.resolve(existing);
    const inFlight = this.loading.get(key);
    if (inFlight) return inFlight;

    const url = AUDIO_MANIFEST[key];
    if (!url || !this.ctx) return Promise.resolve(null);

    const ctx = this.ctx;
    const p = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        this.buffers.set(key, buf);
        return buf;
      })
      .catch((err) => {
        console.warn(`[SoundEngine] Failed to load ${key}:`, err);
        return null;
      })
      .finally(() => {
        this.loading.delete(key);
      });

    this.loading.set(key, p);
    return p;
  }

  private async startSpatialAmbienceLoops() {
    if (this.disposed || !this.ctx || !this.groups.ambience) return;

    // Only start the subtle campfire crackle loop (pond water loop is silenced and no longer decoded/spun).
    const campfireBuf = await this.loadBuffer("campfire-crackle-loop");

    if (this.disposed || !this.ctx || !this.groups.ambience) return;
    const now = this.ctx.currentTime;

    if (campfireBuf && !this.campfireSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = campfireBuf;
      src.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.setTargetAtTime(this.campfireTargetGain, now, 0.15);

      if (typeof this.ctx.createStereoPanner === "function") {
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(this.campfirePan, now);
        src.connect(gain).connect(panner).connect(this.groups.ambience);
        this.campfirePanner = panner;
      } else {
        src.connect(gain).connect(this.groups.ambience);
      }
      src.start(now);
      this.campfireSource = src;
      this.campfireGain = gain;
      this.lastAppliedCampfireGain = this.campfireTargetGain;
      this.lastAppliedCampfirePan = this.campfirePan;
    }
  }

  private computeSpatialPan(
    listenerX: number,
    listenerZ: number,
    sourceX: number,
    sourceZ: number,
    camRightX?: number,
    camRightZ?: number,
  ): number {
    if (camRightX === undefined || camRightZ === undefined) return 0;
    const rightLen = Math.hypot(camRightX, camRightZ);
    if (rightLen < 1e-4) return 0;
    const dx = sourceX - listenerX;
    const dz = sourceZ - listenerZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) return 0;
    const dot = (dx * (camRightX / rightLen) + dz * (camRightZ / rightLen)) / dist;
    // Soften pan when standing right on top of the landmark so stereo stays grounded
    const distAtten = Math.min(1, dist / 2.2);
    return Math.max(-0.65, Math.min(0.65, dot * 0.65 * distAtten));
  }

  updateSpatialAmbience(
    x: number,
    z: number,
    campfire: { x: number; z: number },
    _pond: { x: number; z: number },
    camRightX?: number,
    camRightZ?: number,
  ) {
    if (this.disposed) return;

    // Keep subtle crackling warmth right beside campfires only; silence continuous pond/wind hiss
    const campfireDist = Math.hypot(x - campfire.x, z - campfire.z);
    const cfT = Math.max(0, Math.min(1, (7.0 - campfireDist) / (7.0 - 2.2)));
    this.campfireTargetGain = cfT * cfT * (3 - 2 * cfT) * 0.24;
    this.campfirePan = this.computeSpatialPan(x, z, campfire.x, campfire.z, camRightX, camRightZ);

    this.pondTargetGain = 0;
    this.pondPan = 0;

    if (!this.ctx || !this.groups.ambience) return;

    if (!this.spatialAmbienceRequested) {
      this.spatialAmbienceRequested = true;
      void this.startSpatialAmbienceLoops();
    }

    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (nowMs - this.lastSpatialUpdateMs < 90) return;
    this.lastSpatialUpdateMs = nowMs;

    const now = this.ctx.currentTime;
    if (this.campfireGain && Math.abs(this.campfireTargetGain - this.lastAppliedCampfireGain) > 0.004) {
      this.lastAppliedCampfireGain = this.campfireTargetGain;
      const g = this.campfireGain.gain;
      if (typeof g.cancelAndHoldAtTime === "function") {
        g.cancelAndHoldAtTime(now);
      } else {
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
      }
      g.setTargetAtTime(this.campfireTargetGain, now, 0.12);
    }
    if (this.campfirePanner && Math.abs(this.campfirePan - this.lastAppliedCampfirePan) > 0.015) {
      this.lastAppliedCampfirePan = this.campfirePan;
      const p = this.campfirePanner.pan;
      if (typeof p.cancelAndHoldAtTime === "function") {
        p.cancelAndHoldAtTime(now);
      } else {
        p.cancelScheduledValues(now);
        p.setValueAtTime(p.value, now);
      }
      p.setTargetAtTime(this.campfirePan, now, 0.09);
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.music.setPaused(this.muted || this.musicMuted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.unlock();
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMusicMuted(m: boolean) {
    this.musicMuted = m;
    this.music.setPaused(this.muted || this.musicMuted);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("institute_music_muted", m ? "1" : "0");
      } catch {
        // ignore storage errors
      }
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(m ? 0 : 0.28, this.ctx.currentTime, 0.06);
    }
  }

  isMusicMuted(): boolean {
    return this.musicMuted;
  }

  toggleMusicMute(): boolean {
    this.unlock();
    this.setMusicMuted(!this.musicMuted);
    return this.musicMuted;
  }

  private playSample(
    key: string,
    opts?: {
      group?: AudioGroup;
      vol?: number;
      volJitter?: number;
      rate?: number;
      rateJitter?: number;
      filterFreq?: number;
      filterJitter?: number;
      cooldownMs?: number;
      delay?: number;
    },
  ) {
    if (this.muted || !this.ctx) return;
    const nowMs = performance.now();
    const cd = opts?.cooldownMs ?? 0;
    if (cd > 0) {
      const prev = this.lastPlayedAt.get(key) ?? 0;
      if (nowMs - prev < cd) return;
      this.lastPlayedAt.set(key, nowMs);
    }

    const playNow = (buf: AudioBuffer | null) => {
      if (!buf || this.muted || !this.ctx || this.disposed) return;
      if (this.activeOneShots >= this.maxConcurrentOneShots) return;
      if (this.ctx.state !== "running" && typeof document !== "undefined" && !document.hidden) {
        void this.ctx.resume();
      }
      const groupNode = this.groups[opts?.group ?? "sfx"] ?? this.master;
      if (!groupNode) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      // Alternate pitch-jitter sign slightly on consecutive plays so repeats never sound mechanical
      let jitter = 0;
      if (opts?.rateJitter) {
        const prevSign = this.lastPitchSign.get(key) ?? (Math.random() < 0.5 ? 1 : -1);
        const sign = Math.random() < 0.72 ? -prevSign : prevSign;
        this.lastPitchSign.set(key, sign);
        jitter = sign * (0.25 + Math.random() * 0.75) * opts.rateJitter;
      }
      src.playbackRate.value = Math.max(0.5, (opts?.rate ?? 1.0) + jitter);

      const gain = this.ctx.createGain();
      const baseVol = opts?.vol ?? 1.0;
      const vJit = opts?.volJitter ? 1 + (Math.random() * 2 - 1) * opts.volJitter : 1;
      gain.gain.value = Math.max(0.01, baseVol * vJit);

      let lpf: BiquadFilterNode | null = null;
      if (opts?.filterFreq && opts.filterFreq > 0) {
        lpf = this.ctx.createBiquadFilter();
        lpf.type = "lowpass";
        const fJit = opts.filterJitter ? 1 + (Math.random() * 2 - 1) * opts.filterJitter : 1;
        lpf.frequency.value = Math.max(600, Math.min(18000, opts.filterFreq * fJit));
        lpf.Q.value = 0.65;
        src.connect(lpf).connect(gain).connect(groupNode);
      } else {
        src.connect(gain).connect(groupNode);
      }
      this.activeOneShots += 1;
      src.onended = () => {
        this.activeOneShots = Math.max(0, this.activeOneShots - 1);
        try {
          src.disconnect();
          lpf?.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      src.start(this.ctx.currentTime + (opts?.delay ?? 0));
    };

    const cached = this.buffers.get(key);
    if (cached) {
      playNow(cached);
    } else {
      void this.loadBuffer(key).then(playNow);
    }
  }

  // ---- Movement & UI ----

  playFootstep(sprinting: boolean, surface: "grass" | "dirt" | "water" = "grass") {
    this.stepParity = 1 - this.stepParity;
    if (surface === "water") {
      this.playSample("water-splash", {
        group: "sfx",
        vol: sprinting ? 0.30 : 0.20,
        volJitter: 0.08,
        rate: sprinting ? 1.06 : 0.95,
        rateJitter: 0.055,
        filterFreq: sprinting ? 4200 : 3400,
        filterJitter: 0.2,
        cooldownMs: 165,
      });
      return;
    }
    const key =
      surface === "dirt"
        ? this.stepParity === 0
          ? "footstep-dirt-1"
          : "footstep-dirt-2"
        : this.stepParity === 0
          ? "footstep-1"
          : "footstep-2";
    this.playSample(key, {
      group: "sfx",
      vol: sprinting ? 0.22 : 0.14,
      volJitter: 0.08,
      rate: sprinting ? 1.04 : 0.96,
      rateJitter: 0.055,
      filterFreq: surface === "dirt" ? 2400 : 2100,
      filterJitter: 0.2,
      cooldownMs: 145,
    });
  }

  playWaterSplash() {
    this.playSample("water-splash", {
      group: "sfx",
      vol: 0.44,
      volJitter: 0.07,
      rate: 1.0,
      rateJitter: 0.055,
      filterFreq: 4600,
      filterJitter: 0.18,
      cooldownMs: 180,
    });
  }

  playGrassRustle() {
    this.playSample("grass-rustle", {
      group: "sfx",
      vol: 0.20,
      volJitter: 0.09,
      rate: 1.0,
      rateJitter: 0.06,
      filterFreq: 2800,
      filterJitter: 0.22,
      cooldownMs: 240,
    });
  }

  playJump() {
    this.playSample("jump", { group: "sfx", vol: 0.52, volJitter: 0.05, rateJitter: 0.05 });
  }

  playLand() {
    this.playSample("land", {
      group: "sfx",
      vol: 0.56,
      volJitter: 0.06,
      rateJitter: 0.05,
      filterFreq: 4800,
      filterJitter: 0.16,
    });
  }

  playUiPop(pitch = 1.0) {
    this.playSample("ui-click", {
      group: "ui",
      vol: 0.55,
      rate: Math.max(0.8, Math.min(1.25, pitch)),
      cooldownMs: 55,
    });
  }

  playBattleStart() {
    this.duckAmbience(1.1, 0.28, 0.65);
    this.playSample("battle-start", { group: "sfx", vol: 0.78 });
  }

  playMathCorrect(streak = 1) {
    const rate = Math.min(1.22, 1.0 + Math.max(0, streak - 1) * 0.045);
    this.playSample("math-correct", { group: "ui", vol: 0.72, rate });
  }

  playMathWrong() {
    this.playSample("math-wrong", { group: "ui", vol: 0.65 });
  }

  // ---- Bespoke ElevenLabs Elemental Spells (All 14 Moves!) ----

  playSpellCharge(vfx: MonsterMove["vfx"]) {
    this.duckAmbience(0.45, 0.52, 0.55);
    const key = SPELL_CAST_KEY[vfx] ?? "fire-cast";
    this.playSample(key, {
      group: "sfx",
      vol: 0.76,
      volJitter: 0.05,
      rateJitter: 0.05,
      filterFreq: 7200,
      filterJitter: 0.14,
    });
  }

  playSpellImpact(
    vfx: MonsterMove["vfx"],
    opts?: { heavy?: boolean; effectiveness?: "super" | "normal" | "resist"; isCrit?: boolean },
  ) {
    const key = SPELL_IMPACT_KEY[vfx] ?? "fireball-impact";
    const superHit = Boolean(opts?.isCrit || opts?.effectiveness === "super");
    const heavy = Boolean(opts?.heavy || superHit);

    this.duckAmbience(0.8, heavy ? 0.25 : 0.4, 0.78);

    // Primary authentic elemental impact!
    this.playSample(key, {
      group: "sfx",
      vol: heavy ? 1.0 : 0.86,
      volJitter: 0.04,
      rate: opts?.effectiveness === "resist" ? 0.92 : 1.0,
      rateJitter: 0.045,
    });

    // Heavy sub-bass impact layer on Power moves, Crits, and Super-Effective strikes!
    if (heavy) {
      this.playSample("crit-layer", {
        group: "sfx",
        vol: superHit ? 0.76 : 0.46,
        rate: opts?.isCrit ? 1.05 : 0.96,
      });
    }
  }

  // ---- Capture Orb & Milestones ----

  playOrbThrow() {
    this.playSample("orb-throw", { group: "sfx", vol: 0.68, rateJitter: 0.05 });
  }

  playOrbAbsorb() {
    this.duckAmbience(1.1, 0.28, 0.7);
    this.playSample("orb-absorb", { group: "sfx", vol: 0.78 });
  }

  private disconnectOnEnd(src: AudioScheduledSourceNode, nodes: AudioNode[]) {
    src.onended = () => {
      try {
        src.disconnect();
      } catch {
        // ignore
      }
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    };
  }

  playOrbWiggle(index: number) {
    if (this.muted || this.disposed) return;
    const step = Math.max(1, Math.min(3, Math.round(index)));
    this.duckAmbience(0.5, 0.38, 0.45);
    this.playSample("orb-wiggle", {
      group: "sfx",
      vol: 0.62,
      rate: 0.92 + step * 0.09,
    });

    // Crisp resonant "wub-tock" synth layer with rising suspense pitch across shakes 1, 2, 3
    const ctx = this.ensureContext();
    const out = this.groups.sfx ?? this.master;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const baseFreq = step === 1 ? 220 : step === 2 ? 256 : 298;

    // Syllable 1: resonant hollow "wub" swell
    const wubOsc = ctx.createOscillator();
    const wubGain = ctx.createGain();
    wubOsc.type = "triangle";
    wubOsc.frequency.setValueAtTime(baseFreq * 0.84, now);
    wubOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.24, now + 0.13);
    wubGain.gain.setValueAtTime(0.0001, now);
    wubGain.gain.exponentialRampToValueAtTime(0.18, now + 0.035);
    wubGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    wubOsc.connect(wubGain).connect(out);
    this.disconnectOnEnd(wubOsc, [wubGain]);
    wubOsc.start(now);
    wubOsc.stop(now + 0.17);

    // Syllable 2: crisp metallic "tock" settle knock
    const tockStart = now + 0.17;
    const tockOsc = ctx.createOscillator();
    const tockGain = ctx.createGain();
    tockOsc.type = "sine";
    tockOsc.frequency.setValueAtTime(baseFreq * 2.05, tockStart);
    tockOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, tockStart + 0.085);
    tockGain.gain.setValueAtTime(0.0001, tockStart);
    tockGain.gain.exponentialRampToValueAtTime(0.22, tockStart + 0.008);
    tockGain.gain.exponentialRampToValueAtTime(0.0001, tockStart + 0.1);
    tockOsc.connect(tockGain).connect(out);
    this.disconnectOnEnd(tockOsc, [tockGain]);
    tockOsc.start(tockStart);
    tockOsc.stop(tockStart + 0.11);
  }

  playOrbClick() {
    if (this.muted || this.disposed) return;
    this.duckAmbience(0.65, 0.25, 0.5);

    const ctx = this.ensureContext();
    const out = this.groups.sfx ?? this.master;
    if (!ctx || !out) return;

    const now = ctx.currentTime;

    // 1. Crisp metallic latch transient #1 ("ka-")
    const latch1 = ctx.createOscillator();
    const latch1Gain = ctx.createGain();
    latch1.type = "triangle";
    latch1.frequency.setValueAtTime(1760, now);
    latch1.frequency.exponentialRampToValueAtTime(1180, now + 0.032);
    latch1Gain.gain.setValueAtTime(0.0001, now);
    latch1Gain.gain.exponentialRampToValueAtTime(0.24, now + 0.003);
    latch1Gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    latch1.connect(latch1Gain).connect(out);
    this.disconnectOnEnd(latch1, [latch1Gain]);
    latch1.start(now);
    latch1.stop(now + 0.042);

    // 2. Sharp mechanical lock snap #2 ("-CLICK!")
    const snapTime = now + 0.036;
    const latch2 = ctx.createOscillator();
    const latch2Gain = ctx.createGain();
    latch2.type = "square";
    const latch2Filter = ctx.createBiquadFilter();
    latch2Filter.type = "bandpass";
    latch2Filter.frequency.setValueAtTime(2650, snapTime);
    latch2Filter.Q.value = 2.4;
    latch2.frequency.setValueAtTime(2520, snapTime);
    latch2.frequency.exponentialRampToValueAtTime(1840, snapTime + 0.042);
    latch2Gain.gain.setValueAtTime(0.0001, snapTime);
    latch2Gain.gain.exponentialRampToValueAtTime(0.26, snapTime + 0.0025);
    latch2Gain.gain.exponentialRampToValueAtTime(0.0001, snapTime + 0.052);
    latch2.connect(latch2Filter).connect(latch2Gain).connect(out);
    this.disconnectOnEnd(latch2, [latch2Filter, latch2Gain]);
    latch2.start(snapTime);
    latch2.stop(snapTime + 0.056);

    // 3. Tiny crystalline sparkle chime right as the stars burst
    const chimes: Array<{ freq: number; delay: number; gain: number }> = [
      { freq: 1318.5, delay: 0.08, gain: 0.14 },
      { freq: 1975.5, delay: 0.135, gain: 0.12 },
    ];
    for (const c of chimes) {
      const t0 = now + c.delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(c.freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(c.gain, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
      osc.connect(g).connect(out);
      this.disconnectOnEnd(osc, [g]);
      osc.start(t0);
      osc.stop(t0 + 0.25);
    }
  }

  playCatchFanfare() {
    this.duckAmbience(1.1, 0.28, 0.75);
    this.playSample("orb-catch", { group: "sfx", vol: 0.88 });
  }

  playOrbBreakout() {
    this.playSample("orb-breakout", { group: "sfx", vol: 0.8 });
  }

  playHeal() {
    this.playSample("heal-campfire", { group: "sfx", vol: 0.78 });
  }

  playBuff(kind: "atk" | "def") {
    this.playSample(kind === "atk" ? "buff-atk" : "buff-def", {
      group: "sfx",
      vol: 0.82,
      rateJitter: 0.03,
    });
  }

  playStatus(status: "burn" | "paralyze") {
    this.playSample(status === "burn" ? "status-burn" : "status-para", {
      group: "sfx",
      vol: 0.84,
      rateJitter: 0.04,
    });
  }

  playVictory() {
    this.duckAmbience(1.1, 0.28, 0.75);
    this.playSample("victory", { group: "sfx", vol: 0.85 });
  }

  playXpTick(progress = 0.5) {
    const rate = 0.94 + Math.max(0, Math.min(1, progress)) * 0.42;
    this.playSample("ui-click", { group: "ui", vol: 0.42, rate, cooldownMs: 42 });
  }

  playLevelUp() {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.groups.sfx ?? this.master;
    if (!ctx || !out) return;
    this.duckAmbience(0.86, 0.24, 0.55);
    const start = ctx.currentTime + 0.01;
    const ring = (midi: number, offset: number, length: number, volume: number, wave: OscillatorType) => {
      const at = start + offset;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = wave;
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(volume, at + 0.009);
      env.gain.exponentialRampToValueAtTime(0.0001, at + length);
      osc.connect(env).connect(out);
      osc.onended = () => { osc.disconnect(); env.disconnect(); };
      osc.start(at);
      osc.stop(at + length);
    };
    // Answer the victory call an octave up, then land on a ringing G6 chord.
    [67, 71, 74, 79, 83, 81].forEach((note, i) => {
      ring(note, i * 0.078, 0.36, 0.145, "triangle");
      ring(note + 12, i * 0.078, 0.21, 0.046, "sine");
    });
    [67, 74, 83, 88, 91].forEach((note, i) => {
      ring(note, 0.52 + i * 0.023, 1.05, 0.092 - i * 0.009, "sine");
    });
  }

  /** Classic rising crystalline pulse for each alternating flash of the evolution sequence */
  playEvolutionPulse(step: number, total: number) {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.groups.sfx ?? this.master;
    if (!ctx || !out) return;
    const now = ctx.currentTime;
    const t = total > 1 ? Math.max(0, Math.min(1, step / (total - 1))) : 0;
    // Rising pentatonic-inspired harmonic climb as flashes speed up
    const baseFreq = 330 * Math.pow(2, t * 1.15);
    const isAlt = step % 2 === 1;
    const freq = isAlt ? baseFreq * 1.25 : baseFreq;

    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    harm.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    harm.frequency.setValueAtTime(freq * 2, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.16, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    harm.connect(g);
    g.connect(out);
    this.disconnectOnEnd(osc, [g]);
    this.disconnectOnEnd(harm, []);
    osc.start(now);
    harm.start(now);
    osc.stop(now + 0.17);
    harm.stop(now + 0.17);
  }

  /** Triumphant evolution fanfare when the new form bursts out of the light */
  playEvolutionReveal() {
    this.duckAmbience(1.8, 0.22, 0.9);
    this.playSample("orb-catch", { group: "sfx", vol: 0.92, rate: 1.08 });
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.groups.sfx ?? this.master;
    if (!ctx || !out) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, delay: 0.0, dur: 0.22, gain: 0.16 }, // C5
      { freq: 659.25, delay: 0.1, dur: 0.22, gain: 0.16 }, // E5
      { freq: 783.99, delay: 0.2, dur: 0.26, gain: 0.17 }, // G5
      { freq: 1046.5, delay: 0.32, dur: 0.58, gain: 0.2 }, // C6
      { freq: 1318.5, delay: 0.36, dur: 0.54, gain: 0.12 }, // E6 shimmer
    ];
    for (const n of notes) {
      const t0 = now + n.delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(n.gain, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
      osc.connect(g).connect(out);
      this.disconnectOnEnd(osc, [g]);
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.02);
    }
  }

  /** Soft descending chime if the explorer cancels an evolution */
  playEvolutionCancel() {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.groups.sfx ?? this.master;
    if (!ctx || !out) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 440, delay: 0, dur: 0.14 },
      { freq: 349.23, delay: 0.11, dur: 0.22 },
    ];
    for (const n of notes) {
      const t0 = now + n.delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
      osc.connect(g).connect(out);
      this.disconnectOnEnd(osc, [g]);
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.02);
    }
  }

  dispose() {
    this.disposed = true;
    if (this.duckReleaseTimer !== null) {
      clearTimeout(this.duckReleaseTimer);
      this.duckReleaseTimer = null;
    }
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.onVisibilityChange);
    }
    for (const src of [this.ambienceSource, this.campfireSource]) {
      if (!src) continue;
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.ambienceSource = null;
    this.campfireSource = null;
    this.campfireGain = null;
    this.campfirePanner = null;
    this.music.dispose();
    this.musicGain = null;
    this.activeOneShots = 0;
    if (this.ctx) void this.ctx.close();
  }
}
