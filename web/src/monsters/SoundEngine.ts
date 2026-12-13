import type { MonsterMove } from "@institute/shared";

type AudioGroup = "sfx" | "ui" | "ambience";

const AUDIO_MANIFEST: Record<string, string> = {
  // Ambience
  "meadow-loop": "/assets/audio/ambience/meadow-loop.mp3",
  "campfire-crackle-loop": "/assets/audio/ambience/campfire-crackle-loop.mp3",
  "pond-water-loop": "/assets/audio/ambience/pond-water-loop.mp3",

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
  private duckTarget = 1.0;
  private duckHoldUntilMs = 0;
  private duckReleaseTimer: ReturnType<typeof setTimeout> | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceRequested = false;
  private campfireSource: AudioBufferSourceNode | null = null;
  private campfireGain: GainNode | null = null;
  private campfireTargetGain = 0;
  private pondSource: AudioBufferSourceNode | null = null;
  private pondGain: GainNode | null = null;
  private pondTargetGain = 0;
  private spatialAmbienceRequested = false;
  private disposed = false;
  private preloadStarted = false;
  private muted = false;
  private stepParity = 0;
  private lastPlayedAt = new Map<string, number>();

  constructor() {
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.onVisibilityChange);
    }
  }

  private onVisibilityChange = () => {
    if (!this.ctx) return;
    if (document.hidden && this.ctx.state === "running") {
      void this.ctx.suspend();
    } else if (!document.hidden && !this.muted && this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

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
      ambience.gain.value = 0.44;
      this.ambienceDuckGain = this.ctx.createGain();
      this.ambienceDuckGain.gain.value = this.duckTarget;

      sfx.connect(this.compressor);
      ui.connect(this.compressor);
      ambience.connect(this.ambienceDuckGain).connect(this.compressor);
      this.compressor.connect(this.master).connect(this.ctx.destination);

      this.groups = { sfx, ui, ambience };
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    if (!this.preloadStarted) {
      this.preloadStarted = true;
      void this.preloadAll();
    }
    if (!this.ambienceRequested) {
      this.ambienceRequested = true;
      void this.startAmbience();
    }
  }

  async preloadAll(): Promise<number> {
    const ctx = this.ensureContext();
    if (!ctx) return 0;
    const keys = Object.keys(AUDIO_MANIFEST);
    await Promise.all(keys.map((k) => this.loadBuffer(k)));
    return this.buffers.size;
  }

  getLoadedCount(): number {
    return this.buffers.size;
  }

  getManifestCount(): number {
    return Object.keys(AUDIO_MANIFEST).length;
  }

  /**
   * Event-driven dynamic audio ducking: smoothly dips all ambient loops (meadow, campfire, pond)
   * during important attacks, capture beats, and reward fanfares, then swells them gracefully back.
   */
  duckAmbience(holdSec = 0.55, duckLevel = 0.32, releaseSec = 0.65) {
    if (this.disposed) return;
    const clampedLevel = Math.max(0.05, Math.min(1.0, duckLevel));
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    const stillHolding = nowMs < this.duckHoldUntilMs;
    this.duckTarget = stillHolding ? Math.min(this.duckTarget, clampedLevel) : clampedLevel;
    this.duckHoldUntilMs = Math.max(this.duckHoldUntilMs, nowMs + Math.max(0.05, holdSec) * 1000);

    if (this.ctx && this.ambienceDuckGain) {
      const now = this.ctx.currentTime;
      this.ambienceDuckGain.gain.cancelScheduledValues(now);
      this.ambienceDuckGain.gain.setTargetAtTime(this.duckTarget, now, 0.045);
    }

    if (this.duckReleaseTimer !== null) {
      clearTimeout(this.duckReleaseTimer);
      this.duckReleaseTimer = null;
    }

    const waitMs = Math.max(40, this.duckHoldUntilMs - nowMs);
    const tau = Math.max(0.08, releaseSec / 3);
    this.duckReleaseTimer = setTimeout(() => {
      this.duckReleaseTimer = null;
      if (this.disposed) return;
      this.duckTarget = 1.0;
      this.duckHoldUntilMs = 0;
      if (this.ctx && this.ambienceDuckGain) {
        const t = this.ctx.currentTime;
        this.ambienceDuckGain.gain.cancelScheduledValues(t);
        this.ambienceDuckGain.gain.setTargetAtTime(1.0, t, tau);
      }
    }, waitMs);
  }

  getMixStateForQa(): { loaded: number; total: number; duckTarget: number } {
    return {
      loaded: this.buffers.size,
      total: Object.keys(AUDIO_MANIFEST).length,
      duckTarget: this.duckTarget,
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

  private async startAmbience() {
    const buf = await this.loadBuffer("meadow-loop");
    if (this.disposed || !buf || !this.ctx || !this.groups.ambience || this.ambienceSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const fade = this.ctx.createGain();
    const now = this.ctx.currentTime;
    fade.gain.setValueAtTime(0.001, now);
    fade.gain.linearRampToValueAtTime(1.0, now + 1.4);

    src.connect(fade).connect(this.groups.ambience);
    src.start(now);
    this.ambienceSource = src;
  }

  private async startSpatialAmbienceLoops() {
    if (this.disposed || !this.ctx || !this.groups.ambience) return;

    const [campfireBuf, pondBuf] = await Promise.all([
      this.loadBuffer("campfire-crackle-loop"),
      this.loadBuffer("pond-water-loop"),
    ]);

    if (this.disposed || !this.ctx || !this.groups.ambience) return;
    const now = this.ctx.currentTime;

    if (campfireBuf && !this.campfireSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = campfireBuf;
      src.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.setTargetAtTime(this.campfireTargetGain, now, 0.15);

      src.connect(gain).connect(this.groups.ambience);
      src.start(now);
      this.campfireSource = src;
      this.campfireGain = gain;
    }

    if (pondBuf && !this.pondSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = pondBuf;
      src.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.setTargetAtTime(this.pondTargetGain, now, 0.15);

      src.connect(gain).connect(this.groups.ambience);
      src.start(now);
      this.pondSource = src;
      this.pondGain = gain;
    }
  }

  updateSpatialAmbience(
    x: number,
    z: number,
    campfire: { x: number; z: number },
    pond: { x: number; z: number },
  ) {
    if (this.disposed || !this.ctx || !this.groups.ambience) return;

    const campfireDist = Math.hypot(x - campfire.x, z - campfire.z);
    const cfT = Math.max(0, Math.min(1, (10.0 - campfireDist) / (10.0 - 2.8)));
    this.campfireTargetGain = cfT * cfT * (3 - 2 * cfT) * 0.95;

    const pondDist = Math.hypot(x - pond.x, z - pond.z);
    const pondT = Math.max(0, Math.min(1, (11.0 - pondDist) / (11.0 - 4.5)));
    this.pondTargetGain = pondT * pondT * (3 - 2 * pondT) * 0.85;

    if (!this.spatialAmbienceRequested) {
      this.spatialAmbienceRequested = true;
      void this.startSpatialAmbienceLoops();
    }

    const now = this.ctx.currentTime;
    if (this.campfireGain) {
      this.campfireGain.gain.setTargetAtTime(this.campfireTargetGain, now, 0.12);
    }
    if (this.pondGain) {
      this.pondGain.gain.setTargetAtTime(this.pondTargetGain, now, 0.12);
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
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

  private playSample(
    key: string,
    opts?: {
      group?: AudioGroup;
      vol?: number;
      rate?: number;
      rateJitter?: number;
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
      if (!buf || this.muted || !this.ctx) return;
      const groupNode = this.groups[opts?.group ?? "sfx"] ?? this.master;
      if (!groupNode) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const jitter = opts?.rateJitter ? (Math.random() * 2 - 1) * opts.rateJitter : 0;
      src.playbackRate.value = Math.max(0.5, (opts?.rate ?? 1.0) + jitter);

      const gain = this.ctx.createGain();
      gain.gain.value = opts?.vol ?? 1.0;

      src.connect(gain).connect(groupNode);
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
        vol: sprinting ? 0.62 : 0.44,
        rate: sprinting ? 1.12 : 0.96,
        rateJitter: 0.09,
        cooldownMs: 170,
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
      vol: sprinting ? 0.54 : 0.38,
      rate: sprinting ? 1.08 : 0.98,
      rateJitter: 0.08,
      cooldownMs: 135,
    });
  }

  playWaterSplash() {
    this.playSample("water-splash", {
      group: "sfx",
      vol: 0.68,
      rate: 1.0,
      rateJitter: 0.07,
      cooldownMs: 180,
    });
  }

  playGrassRustle() {
    this.playSample("grass-rustle", {
      group: "sfx",
      vol: 0.5,
      rate: 1.0,
      rateJitter: 0.09,
      cooldownMs: 220,
    });
  }

  playJump() {
    this.playSample("jump", { group: "sfx", vol: 0.52, rateJitter: 0.05 });
  }

  playLand() {
    this.playSample("land", { group: "sfx", vol: 0.56, rateJitter: 0.06 });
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
    this.duckAmbience(0.4, 0.55, 0.45);
    const key = SPELL_CAST_KEY[vfx] ?? "fire-cast";
    this.playSample(key, { group: "sfx", vol: 0.76, rateJitter: 0.04 });
  }

  playSpellImpact(
    vfx: MonsterMove["vfx"],
    opts?: { heavy?: boolean; effectiveness?: "super" | "normal" | "resist"; isCrit?: boolean },
  ) {
    const key = SPELL_IMPACT_KEY[vfx] ?? "fireball-impact";
    const superHit = Boolean(opts?.isCrit || opts?.effectiveness === "super");
    const heavy = Boolean(opts?.heavy || superHit);

    this.duckAmbience(0.75, heavy ? 0.26 : 0.42, 0.65);

    // Primary authentic elemental impact!
    this.playSample(key, {
      group: "sfx",
      vol: heavy ? 1.0 : 0.86,
      rate: opts?.effectiveness === "resist" ? 0.92 : 1.0,
      rateJitter: 0.035,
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

  playOrbWiggle(index: number) {
    this.playSample("orb-wiggle", {
      group: "sfx",
      vol: 0.68,
      rate: 0.96 + index * 0.06,
    });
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

  playVictory() {
    this.duckAmbience(1.1, 0.28, 0.75);
    this.playSample("victory", { group: "sfx", vol: 0.85 });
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
    for (const src of [this.ambienceSource, this.campfireSource, this.pondSource]) {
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
    this.pondSource = null;
    this.pondGain = null;
    if (this.ctx) void this.ctx.close();
  }
}
