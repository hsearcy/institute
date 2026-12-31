import type { MonsterMove } from "@institute/shared";
import {
  REVERB_ZONES,
  REVERB_ZONE_PROFILES,
  createReverbImpulseBuffer,
  resolveReverbZone,
  type ReverbZone,
  type ReverbZoneProfile,
} from "./AudioReverb";
import type { MeleeKind } from "./MoveChoreography";
import { ZoneMusicSynth, type MusicZone } from "./ZoneMusicSynth";

export type { MusicZone, ReverbZone, ReverbZoneProfile };
export { REVERB_ZONES, REVERB_ZONE_PROFILES, createReverbImpulseBuffer, resolveReverbZone };

export type MeleeAudioPhase =
  | "anticipation"
  | "scrape"
  | "whoosh"
  | "subhit"
  | "impact"
  | "land"
  | "skid"
  | "step";

export interface MeleeCueOptions {
  beat?: 1 | 2 | 3;
  heavy?: boolean;
  effectiveness?: "super" | "normal" | "resist";
  isCrit?: boolean;
  intensity?: number;
}

export interface MeleePhaseSampleSpec {
  sample: string;
  vol: number;
  rate: number;
  filterFreq?: number;
  secondarySample?: string;
  secondaryVol?: number;
  secondaryRate?: number;
  secondaryDelaySec?: number;
}

export interface MeleeAnticipationSynthSpec {
  bodyStartHz: number;
  bodyEndHz: number;
  bodyDurSec: number;
  bodyGain: number;
  noiseStartHz: number;
  noiseEndHz: number;
  noiseQ: number;
  noiseDurSec: number;
  noiseGain: number;
}

export interface MeleeWhooshSynthSpec {
  startHz: number;
  peakHz: number;
  endHz: number;
  q: number;
  durSec: number;
  gain: number;
  chargeThumps?: readonly number[];
}

export interface MeleeImpactSynthSpec {
  subStartHz: number;
  subEndHz: number;
  subDurSec: number;
  subGain: number;
  crackFreqHz: number;
  crackQ: number;
  crackDurSec: number;
  crackGain: number;
  signatureTone?: {
    waveform: OscillatorType;
    startHz: number;
    midHz?: number;
    endHz: number;
    durSec: number;
    gain: number;
  };
  rubbleDelaysSec?: readonly number[];
  beatPitchStep: number;
}

export interface MeleeAudioProfile {
  kind: MeleeKind;
  legacyVfx: "tackle" | "scratch" | "quick_dash";
  anticipation: MeleePhaseSampleSpec;
  anticipationSynth: MeleeAnticipationSynthSpec;
  scrape: MeleePhaseSampleSpec;
  whoosh: MeleePhaseSampleSpec;
  whooshSynth: MeleeWhooshSynthSpec;
  subhit: MeleePhaseSampleSpec;
  impact: MeleePhaseSampleSpec;
  impactSynth: MeleeImpactSynthSpec;
  land: MeleePhaseSampleSpec;
  skid: MeleePhaseSampleSpec;
  step: MeleePhaseSampleSpec;
}

export interface ShowcaseAudioEvent {
  time: number;
  kind: MeleeKind;
  phase: MeleeAudioPhase;
  opts?: MeleeCueOptions;
}

export interface ShowcaseAudioRenderOptions {
  reverbZone?: ReverbZone;
  legacyDry?: boolean;
  sampleRate?: number;
}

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
  "level-up": "/assets/audio/sfx/level-up-vault.wav",
  "ui-click": "/assets/audio/sfx/ui-click.mp3",
};

export const AUDIO_MANIFEST_KEYS: readonly string[] = Object.keys(AUDIO_MANIFEST);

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
  frost: "crystal-cast",
  iceburst: "crystal-cast",
  gust: "wind-cast",
  windburst: "wind-cast",
  starlight_horn: "starlight-cast",
  starlight: "starlight-cast",
  dragonbreath: "starlight-cast",
  cometburst: "fire-cast",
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
  frost: "shards-impact",
  iceburst: "crystalburst-impact",
  gust: "gust-impact",
  windburst: "windburst-impact",
  starlight_horn: "starlight-horn-impact",
  starlight: "starlight-impact",
  dragonbreath: "starlight-impact",
  cometburst: "fireburst-impact",
};

/**
 * Distinct, attack-consistent sonic signatures for every physical MeleeKind.
 * Combines tailored ElevenLabs sample playback with lightweight Web Audio punch,
 * sub-bass thump, transient crack, and aerodynamic whoosh synthesis.
 */
export const MELEE_AUDIO_PROFILES: Record<MeleeKind, MeleeAudioProfile> = {
  tackle: {
    kind: "tackle",
    legacyVfx: "tackle",
    anticipation: { sample: "footstep-dirt-1", vol: 0.46, rate: 0.85, filterFreq: 1900 },
    anticipationSynth: {
      bodyStartHz: 118,
      bodyEndHz: 68,
      bodyDurSec: 0.085,
      bodyGain: 0.22,
      noiseStartHz: 420,
      noiseEndHz: 680,
      noiseQ: 1.1,
      noiseDurSec: 0.07,
      noiseGain: 0.08,
    },
    scrape: { sample: "footstep-dirt-1", vol: 0.36, rate: 0.82, filterFreq: 2100 },
    whoosh: { sample: "tackle-cast", vol: 0.78, rate: 1.0, filterFreq: 5400 },
    whooshSynth: {
      startHz: 520,
      peakHz: 1180,
      endHz: 640,
      q: 1.0,
      durSec: 0.14,
      gain: 0.14,
    },
    subhit: { sample: "tackle-impact", vol: 0.60, rate: 1.06, filterFreq: 4800 },
    impact: { sample: "tackle-impact", vol: 0.92, rate: 1.0 },
    impactSynth: {
      subStartHz: 118,
      subEndHz: 46,
      subDurSec: 0.145,
      subGain: 0.46,
      crackFreqHz: 2150,
      crackQ: 1.3,
      crackDurSec: 0.032,
      crackGain: 0.28,
      beatPitchStep: 0.05,
    },
    land: { sample: "land", vol: 0.54, rate: 0.96, filterFreq: 4200 },
    skid: { sample: "footstep-dirt-2", vol: 0.44, rate: 0.88, filterFreq: 2000 },
    step: { sample: "footstep-dirt-1", vol: 0.30, rate: 0.95, filterFreq: 2200 },
  },

  scratch: {
    kind: "scratch",
    legacyVfx: "scratch",
    anticipation: { sample: "grass-rustle", vol: 0.38, rate: 1.32, filterFreq: 4600 },
    anticipationSynth: {
      bodyStartHz: 320,
      bodyEndHz: 460,
      bodyDurSec: 0.045,
      bodyGain: 0.09,
      noiseStartHz: 2400,
      noiseEndHz: 4200,
      noiseQ: 2.2,
      noiseDurSec: 0.055,
      noiseGain: 0.14,
    },
    scrape: { sample: "scratch-cast", vol: 0.36, rate: 1.38, filterFreq: 5600 },
    whoosh: { sample: "scratch-cast", vol: 0.78, rate: 1.05, filterFreq: 7800 },
    whooshSynth: {
      startHz: 1800,
      peakHz: 4400,
      endHz: 2200,
      q: 1.8,
      durSec: 0.095,
      gain: 0.16,
    },
    subhit: { sample: "scratch-impact", vol: 0.72, rate: 1.12 },
    impact: { sample: "scratch-impact", vol: 0.92, rate: 1.02 },
    impactSynth: {
      subStartHz: 158,
      subEndHz: 62,
      subDurSec: 0.095,
      subGain: 0.30,
      crackFreqHz: 3850,
      crackQ: 1.9,
      crackDurSec: 0.052,
      crackGain: 0.38,
      signatureTone: {
        waveform: "sawtooth",
        startHz: 2650,
        endHz: 1220,
        durSec: 0.036,
        gain: 0.12,
      },
      beatPitchStep: 0.075,
    },
    land: { sample: "land", vol: 0.44, rate: 1.10, filterFreq: 4800 },
    skid: { sample: "footstep-1", vol: 0.34, rate: 1.16, filterFreq: 3200 },
    step: { sample: "footstep-1", vol: 0.24, rate: 1.08, filterFreq: 2800 },
  },

  quick_dash: {
    kind: "quick_dash",
    legacyVfx: "quick_dash",
    anticipation: { sample: "jump", vol: 0.42, rate: 1.36, filterFreq: 4400 },
    anticipationSynth: {
      bodyStartHz: 245,
      bodyEndHz: 430,
      bodyDurSec: 0.055,
      bodyGain: 0.14,
      noiseStartHz: 1200,
      noiseEndHz: 2900,
      noiseQ: 2.0,
      noiseDurSec: 0.06,
      noiseGain: 0.13,
    },
    scrape: { sample: "footstep-dirt-2", vol: 0.34, rate: 1.28, filterFreq: 3400 },
    whoosh: { sample: "quick-dash-cast", vol: 0.86, rate: 1.08, filterFreq: 8600 },
    whooshSynth: {
      startHz: 880,
      peakHz: 3900,
      endHz: 620,
      q: 2.4,
      durSec: 0.16,
      gain: 0.24,
    },
    subhit: { sample: "quick-dash-impact", vol: 0.66, rate: 1.18 },
    impact: { sample: "quick-dash-impact", vol: 0.90, rate: 1.08 },
    impactSynth: {
      subStartHz: 192,
      subEndHz: 72,
      subDurSec: 0.078,
      subGain: 0.32,
      crackFreqHz: 4450,
      crackQ: 2.3,
      crackDurSec: 0.042,
      crackGain: 0.42,
      signatureTone: {
        waveform: "triangle",
        startHz: 3150,
        endHz: 1480,
        durSec: 0.032,
        gain: 0.16,
      },
      beatPitchStep: 0.08,
    },
    land: { sample: "land", vol: 0.42, rate: 1.18, filterFreq: 5000 },
    skid: { sample: "footstep-dirt-2", vol: 0.48, rate: 1.24, filterFreq: 3600 },
    step: { sample: "footstep-2", vol: 0.24, rate: 1.18, filterFreq: 3000 },
  },

  peck: {
    kind: "peck",
    legacyVfx: "scratch",
    anticipation: { sample: "jump", vol: 0.36, rate: 1.48, filterFreq: 5400 },
    anticipationSynth: {
      bodyStartHz: 520,
      bodyEndHz: 860,
      bodyDurSec: 0.04,
      bodyGain: 0.11,
      noiseStartHz: 2600,
      noiseEndHz: 4800,
      noiseQ: 2.6,
      noiseDurSec: 0.045,
      noiseGain: 0.12,
    },
    scrape: { sample: "grass-rustle", vol: 0.28, rate: 1.42, filterFreq: 4800 },
    whoosh: { sample: "wind-cast", vol: 0.58, rate: 1.46, filterFreq: 8000 },
    whooshSynth: {
      startHz: 2400,
      peakHz: 5400,
      endHz: 3100,
      q: 2.8,
      durSec: 0.062,
      gain: 0.16,
    },
    subhit: { sample: "scratch-impact", vol: 0.70, rate: 1.36, filterFreq: 7600 },
    impact: { sample: "quick-dash-impact", vol: 0.90, rate: 1.34 },
    impactSynth: {
      subStartHz: 180,
      subEndHz: 68,
      subDurSec: 0.075,
      subGain: 0.28,
      crackFreqHz: 5100,
      crackQ: 2.8,
      crackDurSec: 0.026,
      crackGain: 0.44,
      signatureTone: {
        waveform: "triangle",
        startHz: 1620,
        midHz: 1180,
        endHz: 640,
        durSec: 0.034,
        gain: 0.28,
      },
      beatPitchStep: 0.135,
    },
    land: { sample: "land", vol: 0.38, rate: 1.28, filterFreq: 5200 },
    skid: { sample: "footstep-1", vol: 0.30, rate: 1.32, filterFreq: 3800 },
    step: { sample: "footstep-1", vol: 0.22, rate: 1.26, filterFreq: 3400 },
  },

  bite: {
    kind: "bite",
    legacyVfx: "scratch",
    anticipation: { sample: "tackle-cast", vol: 0.44, rate: 0.88, filterFreq: 2200 },
    anticipationSynth: {
      bodyStartHz: 132,
      bodyEndHz: 94,
      bodyDurSec: 0.105,
      bodyGain: 0.22,
      noiseStartHz: 640,
      noiseEndHz: 1220,
      noiseQ: 1.6,
      noiseDurSec: 0.08,
      noiseGain: 0.11,
    },
    scrape: { sample: "footstep-dirt-1", vol: 0.34, rate: 0.90, filterFreq: 2400 },
    whoosh: { sample: "scratch-cast", vol: 0.72, rate: 0.86, filterFreq: 4200 },
    whooshSynth: {
      startHz: 780,
      peakHz: 1680,
      endHz: 840,
      q: 1.5,
      durSec: 0.095,
      gain: 0.16,
    },
    subhit: { sample: "scratch-impact", vol: 0.64, rate: 1.22, filterFreq: 5200 },
    impact: {
      sample: "tackle-impact",
      vol: 0.86,
      rate: 1.14,
      secondarySample: "scratch-impact",
      secondaryVol: 0.56,
      secondaryRate: 0.82,
      secondaryDelaySec: 0.018,
    },
    impactSynth: {
      subStartHz: 138,
      subEndHz: 50,
      subDurSec: 0.125,
      subGain: 0.42,
      crackFreqHz: 2950,
      crackQ: 2.2,
      crackDurSec: 0.028,
      crackGain: 0.42,
      signatureTone: {
        waveform: "square",
        startHz: 980,
        endHz: 310,
        durSec: 0.026,
        gain: 0.20,
      },
      beatPitchStep: 0.06,
    },
    land: { sample: "land", vol: 0.50, rate: 0.98, filterFreq: 3800 },
    skid: { sample: "footstep-dirt-1", vol: 0.40, rate: 0.96, filterFreq: 2200 },
    step: { sample: "footstep-dirt-2", vol: 0.28, rate: 1.0, filterFreq: 2400 },
  },

  tail_whip: {
    kind: "tail_whip",
    legacyVfx: "scratch",
    anticipation: { sample: "grass-rustle", vol: 0.44, rate: 0.92, filterFreq: 3200 },
    anticipationSynth: {
      bodyStartHz: 175,
      bodyEndHz: 260,
      bodyDurSec: 0.08,
      bodyGain: 0.13,
      noiseStartHz: 520,
      noiseEndHz: 1120,
      noiseQ: 1.8,
      noiseDurSec: 0.095,
      noiseGain: 0.15,
    },
    scrape: { sample: "grass-rustle", vol: 0.38, rate: 1.15, filterFreq: 3600 },
    whoosh: { sample: "wind-cast", vol: 0.86, rate: 1.18, filterFreq: 6800 },
    whooshSynth: {
      startHz: 440,
      peakHz: 2750,
      endHz: 980,
      q: 2.2,
      durSec: 0.18,
      gain: 0.26,
    },
    subhit: { sample: "scratch-impact", vol: 0.62, rate: 1.24 },
    impact: { sample: "gust-impact", vol: 0.86, rate: 1.18 },
    impactSynth: {
      subStartHz: 162,
      subEndHz: 58,
      subDurSec: 0.092,
      subGain: 0.34,
      crackFreqHz: 3600,
      crackQ: 2.5,
      crackDurSec: 0.024,
      crackGain: 0.54,
      signatureTone: {
        waveform: "triangle",
        startHz: 2850,
        endHz: 760,
        durSec: 0.028,
        gain: 0.30,
      },
      beatPitchStep: 0.07,
    },
    land: { sample: "land", vol: 0.46, rate: 1.04, filterFreq: 4400 },
    skid: { sample: "footstep-dirt-2", vol: 0.46, rate: 1.06, filterFreq: 2800 },
    step: { sample: "footstep-2", vol: 0.26, rate: 1.05, filterFreq: 2600 },
  },

  body_slam: {
    kind: "body_slam",
    legacyVfx: "tackle",
    anticipation: { sample: "jump", vol: 0.64, rate: 0.68, filterFreq: 2400 },
    anticipationSynth: {
      bodyStartHz: 92,
      bodyEndHz: 56,
      bodyDurSec: 0.135,
      bodyGain: 0.30,
      noiseStartHz: 340,
      noiseEndHz: 720,
      noiseQ: 0.9,
      noiseDurSec: 0.12,
      noiseGain: 0.12,
    },
    scrape: { sample: "footstep-dirt-2", vol: 0.44, rate: 0.70, filterFreq: 1600 },
    whoosh: { sample: "tackle-cast", vol: 0.84, rate: 0.72, filterFreq: 3400 },
    whooshSynth: {
      startHz: 1450,
      peakHz: 780,
      endHz: 310,
      q: 1.2,
      durSec: 0.22,
      gain: 0.24,
    },
    subhit: { sample: "land", vol: 0.72, rate: 0.72, filterFreq: 2600 },
    impact: {
      sample: "tackle-impact",
      vol: 0.98,
      rate: 0.74,
      secondarySample: "land",
      secondaryVol: 0.68,
      secondaryRate: 0.68,
      secondaryDelaySec: 0.012,
    },
    impactSynth: {
      subStartHz: 96,
      subEndHz: 38,
      subDurSec: 0.28,
      subGain: 0.64,
      crackFreqHz: 1650,
      crackQ: 1.1,
      crackDurSec: 0.048,
      crackGain: 0.36,
      rubbleDelaysSec: [0.014, 0.036, 0.068],
      beatPitchStep: 0.04,
    },
    land: { sample: "land", vol: 0.76, rate: 0.70, filterFreq: 2400 },
    skid: { sample: "footstep-dirt-1", vol: 0.56, rate: 0.72, filterFreq: 1500 },
    step: { sample: "footstep-dirt-1", vol: 0.40, rate: 0.74, filterFreq: 1650 },
  },

  horn_ram: {
    kind: "horn_ram",
    legacyVfx: "tackle",
    anticipation: { sample: "footstep-dirt-1", vol: 0.58, rate: 0.82, filterFreq: 2400 },
    anticipationSynth: {
      bodyStartHz: 110,
      bodyEndHz: 74,
      bodyDurSec: 0.11,
      bodyGain: 0.24,
      noiseStartHz: 680,
      noiseEndHz: 380,
      noiseQ: 1.5,
      noiseDurSec: 0.11,
      noiseGain: 0.16,
    },
    scrape: { sample: "footstep-dirt-2", vol: 0.64, rate: 0.84, filterFreq: 3200 },
    whoosh: { sample: "tackle-cast", vol: 0.84, rate: 0.86, filterFreq: 4400 },
    whooshSynth: {
      startHz: 540,
      peakHz: 1380,
      endHz: 760,
      q: 1.3,
      durSec: 0.18,
      gain: 0.20,
      chargeThumps: [0.0, 0.065, 0.125],
    },
    subhit: { sample: "tackle-impact", vol: 0.66, rate: 0.94, filterFreq: 4200 },
    impact: {
      sample: "starlight-horn-impact",
      vol: 0.82,
      rate: 0.90,
      filterFreq: 5200,
      secondarySample: "tackle-impact",
      secondaryVol: 0.74,
      secondaryRate: 0.86,
      secondaryDelaySec: 0.004,
    },
    impactSynth: {
      subStartHz: 114,
      subEndHz: 44,
      subDurSec: 0.19,
      subGain: 0.52,
      crackFreqHz: 2900,
      crackQ: 2.0,
      crackDurSec: 0.036,
      crackGain: 0.40,
      signatureTone: {
        waveform: "triangle",
        startHz: 860,
        midHz: 520,
        endHz: 300,
        durSec: 0.055,
        gain: 0.26,
      },
      beatPitchStep: 0.06,
    },
    land: { sample: "land", vol: 0.62, rate: 0.84, filterFreq: 3200 },
    skid: { sample: "footstep-dirt-1", vol: 0.56, rate: 0.80, filterFreq: 2200 },
    step: { sample: "footstep-dirt-2", vol: 0.38, rate: 0.84, filterFreq: 2100 },
  },

  pounce: {
    kind: "pounce",
    legacyVfx: "quick_dash",
    anticipation: { sample: "grass-rustle", vol: 0.48, rate: 0.96, filterFreq: 3400 },
    anticipationSynth: {
      bodyStartHz: 142,
      bodyEndHz: 96,
      bodyDurSec: 0.085,
      bodyGain: 0.18,
      noiseStartHz: 950,
      noiseEndHz: 1650,
      noiseQ: 1.7,
      noiseDurSec: 0.075,
      noiseGain: 0.11,
    },
    scrape: { sample: "grass-rustle", vol: 0.34, rate: 1.05, filterFreq: 3600 },
    whoosh: { sample: "jump", vol: 0.78, rate: 1.12, filterFreq: 5600 },
    whooshSynth: {
      startHz: 720,
      peakHz: 2150,
      endHz: 880,
      q: 1.7,
      durSec: 0.17,
      gain: 0.20,
    },
    subhit: { sample: "scratch-impact", vol: 0.66, rate: 1.06, filterFreq: 5200 },
    impact: { sample: "tackle-impact", vol: 0.90, rate: 0.94 },
    impactSynth: {
      subStartHz: 106,
      subEndHz: 44,
      subDurSec: 0.175,
      subGain: 0.54,
      crackFreqHz: 2520,
      crackQ: 1.6,
      crackDurSec: 0.036,
      crackGain: 0.34,
      signatureTone: {
        waveform: "sine",
        startHz: 280,
        endHz: 92,
        durSec: 0.065,
        gain: 0.22,
      },
      beatPitchStep: 0.06,
    },
    land: {
      sample: "land",
      vol: 0.62,
      rate: 1.14,
      filterFreq: 4200,
      secondarySample: "footstep-1",
      secondaryVol: 0.34,
      secondaryRate: 1.22,
      secondaryDelaySec: 0.055,
    },
    skid: { sample: "footstep-2", vol: 0.38, rate: 1.12, filterFreq: 3000 },
    step: { sample: "footstep-1", vol: 0.28, rate: 1.10, filterFreq: 2800 },
  },

  uppercut: {
    kind: "uppercut",
    legacyVfx: "tackle",
    anticipation: { sample: "tackle-cast", vol: 0.50, rate: 0.76, filterFreq: 1900 },
    anticipationSynth: {
      bodyStartHz: 138,
      bodyEndHz: 70,
      bodyDurSec: 0.115,
      bodyGain: 0.24,
      noiseStartHz: 480,
      noiseEndHz: 980,
      noiseQ: 1.9,
      noiseDurSec: 0.11,
      noiseGain: 0.14,
    },
    scrape: { sample: "footstep-dirt-2", vol: 0.34, rate: 0.94, filterFreq: 2600 },
    whoosh: { sample: "wind-cast", vol: 0.84, rate: 1.06, filterFreq: 6600 },
    whooshSynth: {
      startHz: 420,
      peakHz: 3450,
      endHz: 2600,
      q: 2.1,
      durSec: 0.15,
      gain: 0.25,
    },
    subhit: { sample: "quick-dash-impact", vol: 0.64, rate: 1.04, filterFreq: 5400 },
    impact: { sample: "tackle-impact", vol: 0.88, rate: 1.08 },
    impactSynth: {
      subStartHz: 130,
      subEndHz: 48,
      subDurSec: 0.16,
      subGain: 0.52,
      crackFreqHz: 3420,
      crackQ: 2.1,
      crackDurSec: 0.030,
      crackGain: 0.46,
      signatureTone: {
        waveform: "triangle",
        startHz: 520,
        midHz: 910,
        endHz: 270,
        durSec: 0.048,
        gain: 0.30,
      },
      beatPitchStep: 0.07,
    },
    land: { sample: "land", vol: 0.58, rate: 1.02, filterFreq: 3800 },
    skid: { sample: "footstep-dirt-2", vol: 0.42, rate: 1.02, filterFreq: 2600 },
    step: { sample: "footstep-dirt-1", vol: 0.32, rate: 1.04, filterFreq: 2500 },
  },
};

/** Warm soft-clip waveshaper curve adding analog-style punch without digital clipping. */
function createSoftClipCurve(drive = 1.38, samples = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(samples);
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

const noiseBufferCache = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Deterministic 1-second white-noise AudioBuffer cached per BaseAudioContext for transient layers. */
function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const cached = noiseBufferCache.get(ctx);
  if (cached) return cached;

  const sr = ctx.sampleRate || 44100;
  const len = Math.max(2048, Math.floor(sr));
  const buf = ctx.createBuffer(1, len, sr);
  const data = buf.getChannelData(0);
  let state = 0x9e3779b9;
  for (let i = 0; i < len; i++) {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    data[i] = (((t ^ (t >>> 14)) >>> 0) / 2147483648) - 1;
  }
  noiseBufferCache.set(ctx, buf);
  return buf;
}

function safeDisconnectOnEnd(src: AudioScheduledSourceNode, nodes: AudioNode[]) {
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

function scheduleNoiseBurst(
  ctx: BaseAudioContext,
  dest: AudioNode,
  startTime: number,
  params: {
    startHz: number;
    peakHz?: number;
    endHz: number;
    q: number;
    durSec: number;
    gain: number;
    attackSec?: number;
    filterType?: BiquadFilterType;
    offsetSec?: number;
  },
) {
  if (params.gain <= 0.001) return;
  const t0 = Math.max(0, startTime);
  const dur = Math.max(0.014, params.durSec);
  const attack = Math.min(dur * 0.45, Math.max(0.0015, params.attackSec ?? 0.003));
  const noiseBuf = getNoiseBuffer(ctx);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = params.filterType ?? "bandpass";
  filter.Q.value = Math.max(0.35, params.q);
  const maxFreq = Math.min(18000, (ctx.sampleRate || 44100) * 0.45);
  const fStart = Math.max(60, Math.min(maxFreq, params.startHz));
  const fEnd = Math.max(60, Math.min(maxFreq, params.endHz));
  filter.frequency.setValueAtTime(fStart, t0);
  if (params.peakHz !== undefined) {
    const fPeak = Math.max(60, Math.min(maxFreq, params.peakHz));
    filter.frequency.exponentialRampToValueAtTime(fPeak, t0 + dur * 0.48);
    filter.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
  } else {
    filter.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
  }

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, params.gain), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(filter).connect(g).connect(dest);
  safeDisconnectOnEnd(src, [filter, g]);
  const offset = (params.offsetSec ?? 0) % Math.max(0.1, noiseBuf.duration);
  src.start(t0, offset);
  src.stop(t0 + dur + 0.012);
}

function schedulePitchDropOsc(
  ctx: BaseAudioContext,
  dest: AudioNode,
  startTime: number,
  params: {
    waveform: OscillatorType;
    startHz: number;
    midHz?: number;
    endHz: number;
    durSec: number;
    gain: number;
    attackSec?: number;
  },
) {
  if (params.gain <= 0.001) return;
  const t0 = Math.max(0, startTime);
  const dur = Math.max(0.014, params.durSec);
  const attack = Math.min(dur * 0.35, Math.max(0.0015, params.attackSec ?? 0.003));
  const osc = ctx.createOscillator();
  osc.type = params.waveform;

  const maxFreq = Math.min(18000, (ctx.sampleRate || 44100) * 0.45);
  const fStart = Math.max(24, Math.min(maxFreq, params.startHz));
  const fEnd = Math.max(24, Math.min(maxFreq, params.endHz));
  osc.frequency.setValueAtTime(fStart, t0);
  if (params.midHz !== undefined) {
    const fMid = Math.max(24, Math.min(maxFreq, params.midHz));
    osc.frequency.exponentialRampToValueAtTime(fMid, t0 + dur * 0.38);
    osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
  } else {
    osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
  }

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, params.gain), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(g).connect(dest);
  safeDisconnectOnEnd(osc, [g]);
  osc.start(t0);
  osc.stop(t0 + dur + 0.012);
}

function scheduleBufferOneShot(
  ctx: BaseAudioContext,
  dest: AudioNode,
  buf: AudioBuffer | undefined,
  startTime: number,
  opts: { vol: number; rate: number; filterFreq?: number },
) {
  if (!buf || opts.vol <= 0.001) return;
  const t0 = Math.max(0, startTime);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = Math.max(0.45, Math.min(2.2, opts.rate));

  const g = ctx.createGain();
  g.gain.value = Math.max(0.005, opts.vol);

  if (opts.filterFreq && opts.filterFreq > 0) {
    const lpf = ctx.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.value = Math.max(500, Math.min(18000, opts.filterFreq));
    lpf.Q.value = 0.65;
    src.connect(lpf).connect(g).connect(dest);
    safeDisconnectOnEnd(src, [lpf, g]);
  } else {
    src.connect(g).connect(dest);
    safeDisconnectOnEnd(src, [g]);
  }
  src.start(t0);
}

/**
 * Shared melee cue scheduler used identically by both live SoundEngine playback and
 * deterministic OfflineAudioContext showcase rendering.
 */
function scheduleMeleeCueOnGraph(
  ctx: BaseAudioContext,
  dest: AudioNode,
  buffers: Map<string, AudioBuffer>,
  kind: MeleeKind,
  phase: MeleeAudioPhase,
  startTime: number,
  opts?: MeleeCueOptions,
  deterministic = false,
) {
  const profile = MELEE_AUDIO_PROFILES[kind] ?? MELEE_AUDIO_PROFILES.tackle;
  const t0 = Math.max(0, startTime);
  const beat = opts?.beat ?? 1;
  const intensity = Math.max(0.35, Math.min(1.6, opts?.intensity ?? 1.0));
  const superHit = Boolean(opts?.isCrit || opts?.effectiveness === "super");
  const heavy = Boolean(opts?.heavy || superHit);
  const resist = opts?.effectiveness === "resist";
  const beatScale = 1 + (beat - 1) * profile.impactSynth.beatPitchStep;
  const effRate = resist ? 0.91 : superHit ? 1.03 : 1.0;
  const jitter = deterministic ? 0 : (Math.random() * 2 - 1) * 0.025;

  const playSpec = (spec: MeleePhaseSampleSpec, volMult = 1.0, rateMult = 1.0) => {
    scheduleBufferOneShot(ctx, dest, buffers.get(spec.sample), t0, {
      vol: spec.vol * volMult * intensity,
      rate: spec.rate * rateMult + jitter,
      filterFreq: spec.filterFreq,
    });
    if (spec.secondarySample) {
      scheduleBufferOneShot(
        ctx,
        dest,
        buffers.get(spec.secondarySample),
        t0 + (spec.secondaryDelaySec ?? 0),
        {
          vol: (spec.secondaryVol ?? 0.5) * volMult * intensity,
          rate: (spec.secondaryRate ?? 1.0) * rateMult + jitter * 0.5,
          filterFreq: spec.filterFreq,
        },
      );
    }
  };

  switch (phase) {
    case "anticipation": {
      playSpec(profile.anticipation, 1.0, 1.0);
      const a = profile.anticipationSynth;
      schedulePitchDropOsc(ctx, dest, t0, {
        waveform: "sine",
        startHz: a.bodyStartHz,
        endHz: a.bodyEndHz,
        durSec: a.bodyDurSec,
        gain: a.bodyGain * intensity,
        attackSec: 0.008,
      });
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: a.noiseStartHz,
        endHz: a.noiseEndHz,
        q: a.noiseQ,
        durSec: a.noiseDurSec,
        gain: a.noiseGain * intensity,
        attackSec: 0.012,
        offsetSec: 0.07,
      });
      break;
    }

    case "scrape": {
      const scrapePitch = 1 + (beat - 1) * 0.09;
      playSpec(profile.scrape, 1.0, scrapePitch);
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: 1850 * scrapePitch,
        endHz: 880 * scrapePitch,
        q: 1.8,
        durSec: 0.11,
        gain: (kind === "horn_ram" ? 0.24 : 0.13) * intensity,
        attackSec: 0.01,
        offsetSec: 0.19 * beat,
      });
      break;
    }

    case "whoosh": {
      playSpec(profile.whoosh, 1.0, beatScale);
      const w = profile.whooshSynth;
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: w.startHz * beatScale,
        peakHz: w.peakHz * beatScale,
        endHz: w.endHz * beatScale,
        q: w.q,
        durSec: w.durSec,
        gain: w.gain * intensity,
        attackSec: Math.min(0.035, w.durSec * 0.22),
        offsetSec: 0.31,
      });
      if (w.chargeThumps) {
        for (let i = 0; i < w.chargeThumps.length; i++) {
          schedulePitchDropOsc(ctx, dest, t0 + w.chargeThumps[i], {
            waveform: "sine",
            startHz: 108 + i * 10,
            endHz: 46,
            durSec: 0.065,
            gain: 0.24 * intensity,
            attackSec: 0.003,
          });
        }
      }
      break;
    }

    case "subhit": {
      const subVol = resist ? 0.78 : 1.0;
      playSpec(profile.subhit, subVol, beatScale * effRate);
      const imp = profile.impactSynth;
      schedulePitchDropOsc(ctx, dest, t0, {
        waveform: "sine",
        startHz: imp.subStartHz * 1.12 * beatScale,
        endHz: imp.subEndHz * 1.15,
        durSec: imp.subDurSec * 0.62,
        gain: imp.subGain * 0.52 * subVol * intensity,
        attackSec: 0.002,
      });
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: imp.crackFreqHz * beatScale,
        endHz: imp.crackFreqHz * 0.55 * beatScale,
        q: imp.crackQ,
        durSec: imp.crackDurSec * 0.8,
        gain: imp.crackGain * 0.74 * subVol * intensity,
        attackSec: 0.0015,
        offsetSec: 0.11 * beat,
      });
      if (imp.signatureTone) {
        const s = imp.signatureTone;
        schedulePitchDropOsc(ctx, dest, t0, {
          waveform: s.waveform,
          startHz: s.startHz * beatScale,
          midHz: s.midHz ? s.midHz * beatScale : undefined,
          endHz: s.endHz * beatScale,
          durSec: s.durSec * 0.85,
          gain: s.gain * 0.78 * subVol * intensity,
          attackSec: 0.0015,
        });
      }
      break;
    }

    case "impact": {
      const impactVol = heavy ? 1.08 : resist ? 0.82 : 1.0;
      const imp = profile.impactSynth;
      const pitchMult = (kind === "peck" ? 1 + (Math.max(beat, 3) - 1) * imp.beatPitchStep : beatScale) * effRate;
      playSpec(profile.impact, impactVol, pitchMult);

      // Sub-bass punch thump (stays clean & tight below reverb send HPF)
      schedulePitchDropOsc(ctx, dest, t0, {
        waveform: "sine",
        startHz: imp.subStartHz * (resist ? 0.92 : 1.0),
        endHz: imp.subEndHz * (heavy ? 0.92 : 1.0),
        durSec: imp.subDurSec * (heavy ? 1.15 : 1.0),
        gain: imp.subGain * (heavy ? 1.18 : resist ? 0.72 : 1.0) * intensity,
        attackSec: 0.002,
      });

      // Crisp transient crack layer so hits snap cleanly through the mix
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: imp.crackFreqHz * pitchMult,
        endHz: imp.crackFreqHz * 0.48 * pitchMult,
        q: imp.crackQ,
        durSec: imp.crackDurSec,
        gain: imp.crackGain * (superHit ? 1.2 : resist ? 0.7 : 1.0) * intensity,
        attackSec: 0.0015,
        offsetSec: 0.47,
      });

      // Signature resonant transient (beak snap, whip-crack pop, horn crack, jaw clack, chin pop)
      if (imp.signatureTone) {
        const s = imp.signatureTone;
        schedulePitchDropOsc(ctx, dest, t0, {
          waveform: s.waveform,
          startHz: s.startHz * pitchMult,
          midHz: s.midHz ? s.midHz * pitchMult : undefined,
          endHz: s.endHz * pitchMult,
          durSec: s.durSec,
          gain: s.gain * (superHit ? 1.18 : 1.0) * intensity,
          attackSec: 0.0015,
        });
      }

      // Optional micro-staggered rubble/turf crackle (body_slam seismic drop)
      if (imp.rubbleDelaysSec) {
        for (let i = 0; i < imp.rubbleDelaysSec.length; i++) {
          const delay = imp.rubbleDelaysSec[i];
          scheduleNoiseBurst(ctx, dest, t0 + delay, {
            startHz: 2400 - i * 420,
            endHz: 680,
            q: 1.4,
            durSec: 0.055 + i * 0.015,
            gain: (0.20 - i * 0.04) * intensity,
            attackSec: 0.002,
            offsetSec: 0.61 + i * 0.13,
          });
        }
      }

      // Extra weight layer on Heavy / Super-Effective / Critical hits
      if (heavy) {
        scheduleBufferOneShot(ctx, dest, buffers.get("crit-layer"), t0, {
          vol: (superHit ? 0.72 : 0.44) * intensity,
          rate: opts?.isCrit ? 1.05 : 0.96,
        });
      }
      break;
    }

    case "land": {
      playSpec(profile.land, 1.0, 1.0);
      if (kind === "body_slam" || kind === "pounce" || kind === "uppercut") {
        schedulePitchDropOsc(ctx, dest, t0, {
          waveform: "sine",
          startHz: kind === "body_slam" ? 82 : 102,
          endHz: kind === "body_slam" ? 40 : 52,
          durSec: kind === "body_slam" ? 0.14 : 0.075,
          gain: (kind === "body_slam" ? 0.34 : 0.18) * intensity,
          attackSec: 0.002,
        });
      }
      break;
    }

    case "skid": {
      playSpec(profile.skid, 1.0, 1.0);
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: kind === "quick_dash" ? 2700 : 1700,
        endHz: kind === "quick_dash" ? 1050 : 720,
        q: 1.6,
        durSec: 0.125,
        gain: (kind === "quick_dash" || kind === "horn_ram" ? 0.18 : 0.12) * intensity,
        attackSec: 0.008,
        offsetSec: 0.73,
      });
      break;
    }

    case "step": {
      const stepPitch = 1 + (beat - 1) * 0.035;
      playSpec(profile.step, 1.0, stepPitch);
      break;
    }
  }
}

/**
 * Encodes stereo Float32 PCM channels ([-1, 1]) into a standard 16-bit PCM stereo RIFF/WAVE ArrayBuffer.
 */
export function encodePcmToWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): ArrayBuffer {
  const numFrames = Math.min(left.length, right.length);
  const numChannels = 2;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format = 1
  view.setUint16(22, numChannels, true);
  view.setUint32(24, Math.round(sampleRate), true);
  view.setUint32(28, Math.round(byteRate), true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const lRaw = left[i];
    const rRaw = right[i];
    const l = Number.isFinite(lRaw) ? Math.max(-1, Math.min(1, lRaw)) : 0;
    const r = Number.isFinite(rRaw) ? Math.max(-1, Math.min(1, rRaw)) : 0;
    view.setInt16(offset, l < 0 ? Math.round(l * 32768) : Math.round(l * 32767), true);
    view.setInt16(offset + 2, r < 0 ? Math.round(r * 32768) : Math.round(r * 32767), true);
    offset += 4;
  }

  return buf;
}

export function encodeAudioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  return encodePcmToWav(left, right, buffer.sampleRate);
}

/**
 * Deterministic offline showcase audio renderer using OfflineAudioContext.
 * Renders sample-accurate BEFORE (`legacyDry: true`) and AFTER (reverb-zone + punchy layered)
 * stereo 16-bit WAV buffers directly in Chromium so showcase scripts can mux synced audio into MP4s.
 */
export async function renderShowcaseAudioWav(
  events: ShowcaseAudioEvent[],
  durationSec: number,
  opts?: ShowcaseAudioRenderOptions,
): Promise<ArrayBuffer> {
  const OfflineCtx =
    typeof window !== "undefined"
      ? window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext
      : undefined;
  const sampleRate = Math.max(8000, Math.min(96000, Math.round(opts?.sampleRate ?? 44100)));
  const safeDuration = Math.max(0.1, durationSec);
  const totalFrames = Math.max(1, Math.ceil(safeDuration * sampleRate));

  if (!OfflineCtx) {
    // Graceful silent WAV fallback if invoked outside a browser with Web Audio
    return encodePcmToWav(new Float32Array(totalFrames), new Float32Array(totalFrames), sampleRate);
  }

  const offlineCtx = new OfflineCtx(2, totalFrames, sampleRate);
  const legacyDry = Boolean(opts?.legacyDry);
  const reverbZone: ReverbZone = opts?.reverbZone ?? "meadow";

  // Collect only the SFX sample keys referenced by this showcase timeline
  const neededKeys = new Set<string>();
  for (const ev of events) {
    const profile = MELEE_AUDIO_PROFILES[ev.kind] ?? MELEE_AUDIO_PROFILES.tackle;
    if (legacyDry) {
      neededKeys.add(SPELL_CAST_KEY[profile.legacyVfx]);
      neededKeys.add(SPELL_IMPACT_KEY[profile.legacyVfx]);
      neededKeys.add("crit-layer");
    } else {
      const phaseSpec = profile[ev.phase];
      neededKeys.add(phaseSpec.sample);
      if (phaseSpec.secondarySample) neededKeys.add(phaseSpec.secondarySample);
      if (ev.phase === "impact") neededKeys.add("crit-layer");
    }
  }

  const decoded = new Map<string, AudioBuffer>();
  if (typeof fetch === "function") {
    await Promise.all(
      [...neededKeys].map(async (key) => {
        const url = AUDIO_MANIFEST[key];
        if (!url) return;
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await offlineCtx.decodeAudioData(arr);
          decoded.set(key, buf);
        } catch {
          // Graceful fallback: procedural synthesis layers still render cleanly
        }
      }),
    );
  }

  const sfxBus = offlineCtx.createGain();
  sfxBus.gain.value = 0.88;

  const compressor = offlineCtx.createDynamicsCompressor();
  const master = offlineCtx.createGain();
  master.gain.value = 0.88;

  if (legacyDry) {
    // Legacy BEFORE graph: dry samples straight into original compressor, zero reverb, zero punch stage
    compressor.threshold.value = -12;
    compressor.knee.value = 16;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;
    sfxBus.connect(compressor).connect(master).connect(offlineCtx.destination);
  } else {
    // Upgraded AFTER graph: warm punchiness soft-clipper + parallel high-passed acoustic reverb zone bus
    compressor.threshold.value = -10;
    compressor.knee.value = 12;
    compressor.ratio.value = 5.0;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.11;

    const punchShaper = offlineCtx.createWaveShaper();
    punchShaper.curve = createSoftClipCurve(1.38);
    punchShaper.oversample = "2x";
    sfxBus.connect(punchShaper).connect(compressor);

    const revProfile = REVERB_ZONE_PROFILES[reverbZone] ?? REVERB_ZONE_PROFILES.meadow;
    const revHp = offlineCtx.createBiquadFilter();
    revHp.type = "highpass";
    revHp.frequency.value = revProfile.sendHighPassHz;
    revHp.Q.value = 0.707;

    const convolver = offlineCtx.createConvolver();
    convolver.normalize = false;
    convolver.buffer = createReverbImpulseBuffer(offlineCtx, reverbZone);

    const revWet = offlineCtx.createGain();
    revWet.gain.value = revProfile.wetGain;

    sfxBus.connect(revHp).connect(convolver).connect(revWet).connect(compressor);
    compressor.connect(master).connect(offlineCtx.destination);
  }

  for (const ev of events) {
    if (!Number.isFinite(ev.time) || ev.time < 0 || ev.time >= safeDuration) continue;
    if (legacyDry) {
      const profile = MELEE_AUDIO_PROFILES[ev.kind] ?? MELEE_AUDIO_PROFILES.tackle;
      if (ev.phase === "whoosh") {
        scheduleBufferOneShot(offlineCtx, sfxBus, decoded.get(SPELL_CAST_KEY[profile.legacyVfx]), ev.time, {
          vol: 0.76,
          rate: 1.0,
          filterFreq: 7200,
        });
      } else if (ev.phase === "impact") {
        const superHit = Boolean(ev.opts?.isCrit || ev.opts?.effectiveness === "super");
        const heavy = Boolean(ev.opts?.heavy || superHit);
        scheduleBufferOneShot(offlineCtx, sfxBus, decoded.get(SPELL_IMPACT_KEY[profile.legacyVfx]), ev.time, {
          vol: heavy ? 1.0 : 0.86,
          rate: ev.opts?.effectiveness === "resist" ? 0.92 : 1.0,
        });
        if (heavy) {
          scheduleBufferOneShot(offlineCtx, sfxBus, decoded.get("crit-layer"), ev.time, {
            vol: superHit ? 0.76 : 0.46,
            rate: ev.opts?.isCrit ? 1.05 : 0.96,
          });
        }
      }
    } else {
      scheduleMeleeCueOnGraph(offlineCtx, sfxBus, decoded, ev.kind, ev.phase, ev.time, ev.opts, true);
    }
  }

  const rendered = await offlineCtx.startRendering();
  return encodeAudioBufferToWav(rendered);
}

/**
 * Sample-backed studio Web Audio manager powered by bespoke ElevenLabs SFX & looping ambience.
 * Features dedicated volume groups (sfx, ui, ambience), master DynamicsCompressor, natural pitch
 * randomization, per-event cooldowns, page-visibility pause/resume, and seamless meadow looping.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxPunchShaper: WaveShaperNode | null = null;
  private reverbHighPass: BiquadFilterNode | null = null;
  private reverbConvolvers: [ConvolverNode, ConvolverNode] | null = null;
  private reverbSlotGains: [GainNode, GainNode] | null = null;
  private activeReverbSlot: 0 | 1 = 0;
  private reverbZone: ReverbZone = "meadow";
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
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 5.0;
      this.compressor.attack.value = 0.006;
      this.compressor.release.value = 0.11;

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

      // Subtle warm soft-clip punchiness stage on the dry SFX path so heavy impacts snap without clipping
      this.sfxPunchShaper = this.ctx.createWaveShaper();
      this.sfxPunchShaper.curve = createSoftClipCurve(1.38);
      this.sfxPunchShaper.oversample = "2x";

      // Dedicated parallel acoustic reverb send bus off SFX with high-pass filter to keep sub-bass tight
      const revProfile = REVERB_ZONE_PROFILES[this.reverbZone];
      this.reverbHighPass = this.ctx.createBiquadFilter();
      this.reverbHighPass.type = "highpass";
      this.reverbHighPass.frequency.value = revProfile.sendHighPassHz;
      this.reverbHighPass.Q.value = 0.707;

      const convA = this.ctx.createConvolver();
      const convB = this.ctx.createConvolver();
      convA.normalize = false;
      convB.normalize = false;
      convA.buffer = createReverbImpulseBuffer(this.ctx, this.reverbZone);

      const wetA = this.ctx.createGain();
      const wetB = this.ctx.createGain();
      wetA.gain.value = revProfile.wetGain;
      wetB.gain.value = 0;

      this.reverbConvolvers = [convA, convB];
      this.reverbSlotGains = [wetA, wetB];
      this.activeReverbSlot = 0;

      sfx.connect(this.sfxPunchShaper).connect(this.compressor);
      sfx.connect(this.reverbHighPass);
      this.reverbHighPass.connect(convA).connect(wetA).connect(this.compressor);
      this.reverbHighPass.connect(convB).connect(wetB).connect(this.compressor);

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

  /**
   * Smoothly crossfades the parallel SFX acoustic reverb bus to the requested Wildreach zone.
   * Uses dual ConvolverNode slots so zone transitions never click or truncate ringing tails.
   */
  setReverbZone(zone: ReverbZone) {
    if (this.disposed) return;
    const nextZone: ReverbZone = zone in REVERB_ZONE_PROFILES ? zone : "meadow";
    if (nextZone === this.reverbZone) return;
    this.reverbZone = nextZone;

    if (!this.ctx || !this.reverbConvolvers || !this.reverbSlotGains || !this.reverbHighPass) {
      return;
    }

    const profile = REVERB_ZONE_PROFILES[nextZone];
    const now = this.ctx.currentTime;
    const prevSlot = this.activeReverbSlot;
    const nextSlot: 0 | 1 = prevSlot === 0 ? 1 : 0;

    this.reverbConvolvers[nextSlot].buffer = createReverbImpulseBuffer(this.ctx, nextZone);

    const fadeParam = (param: AudioParam, target: number, tau: number) => {
      if (typeof param.cancelAndHoldAtTime === "function") {
        param.cancelAndHoldAtTime(now);
      } else {
        param.cancelScheduledValues(now);
        param.setValueAtTime(param.value, now);
      }
      param.setTargetAtTime(target, now, tau);
    };

    fadeParam(this.reverbSlotGains[prevSlot].gain, 0, 0.06);
    fadeParam(this.reverbSlotGains[nextSlot].gain, profile.wetGain, 0.06);
    fadeParam(this.reverbHighPass.frequency, profile.sendHighPassHz, 0.05);
    this.activeReverbSlot = nextSlot;
  }

  getReverbZone(): ReverbZone {
    return this.reverbZone;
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
      "quick-dash-cast",
      "quick-dash-impact",
      "wind-cast",
      "gust-impact",
      "starlight-horn-impact",
      "crit-layer",
      "orb-throw",
      "orb-absorb",
      "orb-wiggle",
      "orb-catch",
      "level-up",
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
    reverbZone: ReverbZone;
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
      reverbZone: this.reverbZone,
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

  // ---- Attack-Aligned Melee Foley, Punch & Impact Layering ----

  playMeleeCue(kind: MeleeKind, phase: MeleeAudioPhase, opts?: MeleeCueOptions) {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.groups.sfx ?? this.master;
    if (!ctx || !out) return;

    if (ctx.state !== "running" && typeof document !== "undefined" && !document.hidden) {
      void ctx.resume();
    }

    const profile = MELEE_AUDIO_PROFILES[kind] ?? MELEE_AUDIO_PROFILES.tackle;
    const superHit = Boolean(opts?.isCrit || opts?.effectiveness === "super");
    const heavy = Boolean(opts?.heavy || superHit);

    if (phase === "impact") {
      this.duckAmbience(0.8, heavy ? 0.24 : 0.38, 0.76);
    } else if (phase === "subhit") {
      this.duckAmbience(0.35, 0.48, 0.42);
    } else if (phase === "whoosh") {
      this.duckAmbience(0.45, 0.52, 0.55);
    }

    // Opportunistically warm any uncached sample keys for subsequent beats
    const spec = profile[phase];
    if (!this.buffers.has(spec.sample)) {
      void this.loadBuffer(spec.sample);
    }
    if (spec.secondarySample && !this.buffers.has(spec.secondarySample)) {
      void this.loadBuffer(spec.secondarySample);
    }
    if (phase === "impact" && heavy && !this.buffers.has("crit-layer")) {
      void this.loadBuffer("crit-layer");
    }

    scheduleMeleeCueOnGraph(ctx, out, this.buffers, kind, phase, ctx.currentTime, opts, false);
  }

  /**
   * Renders a deterministic, sample-accurate WAV track for offline attack showcase capture.
   */
  renderShowcaseAudioWav(
    events: ShowcaseAudioEvent[],
    durationSec: number,
    opts?: ShowcaseAudioRenderOptions,
  ): Promise<ArrayBuffer> {
    return renderShowcaseAudioWav(events, durationSec, {
      reverbZone: opts?.reverbZone ?? this.reverbZone,
      legacyDry: opts?.legacyDry,
      sampleRate: opts?.sampleRate,
    });
  }

  static renderShowcaseAudioWav(
    events: ShowcaseAudioEvent[],
    durationSec: number,
    opts?: ShowcaseAudioRenderOptions,
  ): Promise<ArrayBuffer> {
    return renderShowcaseAudioWav(events, durationSec, opts);
  }

  // ---- Bespoke ElevenLabs Elemental Spells (All 14 Moves!) ----

  playSpellCharge(vfx: MonsterMove["vfx"], meleeKind?: MeleeKind) {
    if (meleeKind) {
      this.playMeleeCue(meleeKind, "whoosh");
      return;
    }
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
    opts?: {
      heavy?: boolean;
      effectiveness?: "super" | "normal" | "resist";
      isCrit?: boolean;
      meleeKind?: MeleeKind;
    },
  ) {
    if (opts?.meleeKind) {
      this.playMeleeCue(opts.meleeKind, "impact", {
        heavy: opts.heavy,
        effectiveness: opts.effectiveness,
        isCrit: opts.isCrit,
      });
      return;
    }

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

    // Heavy sub-bass & transient punch layer on Power moves, Crits, and Super-Effective strikes!
    if (heavy) {
      this.playSample("crit-layer", {
        group: "sfx",
        vol: superHit ? 0.76 : 0.46,
        rate: opts?.isCrit ? 1.05 : 0.96,
      });
      const ctx = this.ctx;
      const out = this.groups.sfx ?? this.master;
      if (ctx && out && !this.muted && !this.disposed) {
        schedulePitchDropOsc(ctx, out, ctx.currentTime, {
          waveform: "sine",
          startHz: 112,
          endHz: 42,
          durSec: 0.15,
          gain: superHit ? 0.36 : 0.24,
          attackSec: 0.002,
        });
      }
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
    if (this.muted || this.disposed || !this.ensureContext()) return;
    // The music shares the ambience bus. Let the pickup cut through, then
    // bring the score back under the final chord without changing mute state.
    this.duckAmbience(1.07, 0.05, 0.3);
    this.playSample("level-up", { group: "sfx", vol: 0.88, delay: 0.055, cooldownMs: 180 });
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
    this.sfxPunchShaper = null;
    this.reverbHighPass = null;
    this.reverbConvolvers = null;
    this.reverbSlotGains = null;
    this.music.dispose();
    this.musicGain = null;
    this.activeOneShots = 0;
    if (this.ctx) void this.ctx.close();
  }
}
