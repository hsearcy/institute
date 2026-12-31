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
import type { RangedAudioPhase, RangedSpellKind } from "./RangedStrike";
import { ZoneMusicSynth, type MusicZone } from "./ZoneMusicSynth";

export type { MusicZone, RangedAudioPhase, RangedSpellKind, ReverbZone, ReverbZoneProfile };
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

export interface RangedCueOptions {
  beat?: 1 | 2 | 3;
  heavy?: boolean;
  effectiveness?: "super" | "normal" | "resist";
  isCrit?: boolean;
  intensity?: number;
}

export interface RangedPhaseSampleSpec {
  sample: string;
  vol: number;
  rate: number;
  filterFreq?: number;
  secondarySample?: string;
  secondaryVol?: number;
  secondaryRate?: number;
  secondaryDelaySec?: number;
}

export interface RangedChargeSynthSpec {
  toneWaveform: OscillatorType;
  toneStartHz: number;
  toneEndHz: number;
  toneDurSec: number;
  toneGain: number;
  harmonicRatio?: number;
  harmonicGain?: number;
  noiseStartHz: number;
  noiseEndHz: number;
  noiseQ: number;
  noiseDurSec: number;
  noiseGain: number;
  noiseFilterType?: BiquadFilterType;
}

export interface RangedReleaseSynthSpec {
  whooshStartHz: number;
  whooshPeakHz: number;
  whooshEndHz: number;
  whooshQ: number;
  whooshDurSec: number;
  whooshGain: number;
  launchTone?: {
    waveform: OscillatorType;
    startHz: number;
    midHz?: number;
    endHz: number;
    durSec: number;
    gain: number;
  };
  subThump?: {
    startHz: number;
    endHz: number;
    durSec: number;
    gain: number;
  };
}

export interface RangedVolleySynthSpec {
  beatPitchStep: number;
  toneWaveform: OscillatorType;
  startHz: number;
  endHz: number;
  durSec: number;
  gain: number;
  harmonicRatio?: number;
  harmonicGain?: number;
  burstFreqHz: number;
  burstQ: number;
  burstDurSec: number;
  burstGain: number;
}

export interface RangedSustainSynthSpec {
  noiseStartHz: number;
  noisePeakHz: number;
  noiseEndHz: number;
  noiseQ: number;
  noiseDurSec: number;
  noiseGain: number;
  droneWaveform: OscillatorType;
  droneStartHz: number;
  droneEndHz: number;
  droneDurSec: number;
  droneGain: number;
  overtoneRatio?: number;
  overtoneGain?: number;
}

export interface RangedImpactSynthSpec {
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
  bellHarmonicsHz?: readonly number[];
  bellGain?: number;
  bellDurSec?: number;
  scatterDelaysSec?: readonly number[];
  scatterFreqHz?: number;
  scatterGain?: number;
  beatPitchStep: number;
}

export interface RangedAftermathSynthSpec {
  tailNoiseStartHz: number;
  tailNoiseEndHz: number;
  tailNoiseQ: number;
  tailNoiseDurSec: number;
  tailNoiseGain: number;
  tailTone?: {
    waveform: OscillatorType;
    startHz: number;
    endHz: number;
    durSec: number;
    gain: number;
  };
}

export type RangedElementFamily =
  | "fire"
  | "nature"
  | "water"
  | "electric"
  | "crystal"
  | "ice"
  | "wind"
  | "starlight"
  | "dragon"
  | "cosmic";

export interface RangedAudioProfile {
  kind: RangedSpellKind;
  element: RangedElementFamily;
  charge: RangedPhaseSampleSpec;
  chargeSynth: RangedChargeSynthSpec;
  release: RangedPhaseSampleSpec;
  releaseSynth: RangedReleaseSynthSpec;
  volley: RangedPhaseSampleSpec;
  volleySynth: RangedVolleySynthSpec;
  sustain: RangedPhaseSampleSpec;
  sustainSynth: RangedSustainSynthSpec;
  impact: RangedPhaseSampleSpec;
  impactSynth: RangedImpactSynthSpec;
  aftermath: RangedPhaseSampleSpec;
  aftermathSynth: RangedAftermathSynthSpec;
}

export interface RangedShowcaseAudioEvent {
  time: number;
  kind: RangedSpellKind;
  phase: RangedAudioPhase;
  opts?: RangedCueOptions;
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

/**
 * Bespoke multi-phase acoustic signatures for all 18 ranged/elemental spells.
 * Combines manifest sample playback with procedural charge, whoosh/Doppler, volley,
 * sustain, sub-bass/crack/bell impact, and biome-reverb aftermath synthesis.
 */
export const RANGED_AUDIO_PROFILES: Record<RangedSpellKind, RangedAudioProfile> = {
  fireball: {
    kind: "fireball",
    element: "fire",
    charge: { sample: "status-burn", vol: 0.44, rate: 1.12, filterFreq: 3800 },
    chargeSynth: {
      toneWaveform: "triangle",
      toneStartHz: 140,
      toneEndHz: 265,
      toneDurSec: 0.16,
      toneGain: 0.14,
      noiseStartHz: 1400,
      noiseEndHz: 3400,
      noiseQ: 2.0,
      noiseDurSec: 0.16,
      noiseGain: 0.16,
    },
    release: { sample: "fire-cast", vol: 0.80, rate: 1.04, filterFreq: 6200 },
    releaseSynth: {
      whooshStartHz: 360,
      whooshPeakHz: 1650,
      whooshEndHz: 540,
      whooshQ: 1.4,
      whooshDurSec: 0.22,
      whooshGain: 0.24,
      launchTone: {
        waveform: "sawtooth",
        startHz: 340,
        endHz: 185,
        durSec: 0.13,
        gain: 0.12,
      },
    },
    volley: { sample: "fire-cast", vol: 0.62, rate: 1.16, filterFreq: 6600 },
    volleySynth: {
      beatPitchStep: 0.08,
      toneWaveform: "triangle",
      startHz: 360,
      endHz: 210,
      durSec: 0.09,
      gain: 0.18,
      burstFreqHz: 2200,
      burstQ: 1.8,
      burstDurSec: 0.055,
      burstGain: 0.20,
    },
    sustain: { sample: "fire-cast", vol: 0.56, rate: 0.94, filterFreq: 5200 },
    sustainSynth: {
      noiseStartHz: 480,
      noisePeakHz: 1420,
      noiseEndHz: 620,
      noiseQ: 1.3,
      noiseDurSec: 0.26,
      noiseGain: 0.20,
      droneWaveform: "sawtooth",
      droneStartHz: 168,
      droneEndHz: 132,
      droneDurSec: 0.24,
      droneGain: 0.12,
    },
    impact: { sample: "fireball-impact", vol: 0.94, rate: 1.0 },
    impactSynth: {
      subStartHz: 112,
      subEndHz: 38,
      subDurSec: 0.22,
      subGain: 0.54,
      crackFreqHz: 2100,
      crackQ: 1.4,
      crackDurSec: 0.045,
      crackGain: 0.36,
      signatureTone: {
        waveform: "triangle",
        startHz: 360,
        endHz: 112,
        durSec: 0.085,
        gain: 0.20,
      },
      scatterDelaysSec: [0.018, 0.048, 0.092],
      scatterFreqHz: 2800,
      scatterGain: 0.18,
      beatPitchStep: 0.06,
    },
    aftermath: { sample: "status-burn", vol: 0.42, rate: 0.88, filterFreq: 2800 },
    aftermathSynth: {
      tailNoiseStartHz: 1900,
      tailNoiseEndHz: 520,
      tailNoiseQ: 1.4,
      tailNoiseDurSec: 0.32,
      tailNoiseGain: 0.16,
    },
  },

  fireburst: {
    kind: "fireburst",
    element: "fire",
    charge: {
      sample: "fire-cast",
      vol: 0.56,
      rate: 0.72,
      filterFreq: 2200,
      secondarySample: "status-burn",
      secondaryVol: 0.38,
      secondaryRate: 0.82,
      secondaryDelaySec: 0.03,
    },
    chargeSynth: {
      toneWaveform: "sawtooth",
      toneStartHz: 96,
      toneEndHz: 195,
      toneDurSec: 0.24,
      toneGain: 0.20,
      noiseStartHz: 280,
      noiseEndHz: 1250,
      noiseQ: 1.1,
      noiseDurSec: 0.24,
      noiseGain: 0.22,
    },
    release: {
      sample: "fire-cast",
      vol: 0.88,
      rate: 0.82,
      filterFreq: 5200,
      secondarySample: "tackle-cast",
      secondaryVol: 0.42,
      secondaryRate: 0.74,
      secondaryDelaySec: 0.012,
    },
    releaseSynth: {
      whooshStartHz: 300,
      whooshPeakHz: 1950,
      whooshEndHz: 780,
      whooshQ: 1.2,
      whooshDurSec: 0.26,
      whooshGain: 0.28,
      launchTone: {
        waveform: "sawtooth",
        startHz: 240,
        midHz: 360,
        endHz: 130,
        durSec: 0.18,
        gain: 0.16,
      },
      subThump: {
        startHz: 104,
        endHz: 44,
        durSec: 0.16,
        gain: 0.36,
      },
    },
    volley: { sample: "fire-cast", vol: 0.68, rate: 0.92, filterFreq: 5400 },
    volleySynth: {
      beatPitchStep: 0.07,
      toneWaveform: "sawtooth",
      startHz: 260,
      endHz: 148,
      durSec: 0.11,
      gain: 0.18,
      burstFreqHz: 1850,
      burstQ: 1.4,
      burstDurSec: 0.068,
      burstGain: 0.24,
    },
    sustain: {
      sample: "fire-cast",
      vol: 0.78,
      rate: 0.76,
      filterFreq: 4600,
      secondarySample: "status-burn",
      secondaryVol: 0.46,
      secondaryRate: 0.90,
      secondaryDelaySec: 0.02,
    },
    sustainSynth: {
      noiseStartHz: 380,
      noisePeakHz: 1750,
      noiseEndHz: 920,
      noiseQ: 1.1,
      noiseDurSec: 0.38,
      noiseGain: 0.28,
      droneWaveform: "sawtooth",
      droneStartHz: 118,
      droneEndHz: 94,
      droneDurSec: 0.36,
      droneGain: 0.18,
      overtoneRatio: 2.0,
      overtoneGain: 0.09,
    },
    impact: {
      sample: "fireburst-impact",
      vol: 0.98,
      rate: 0.94,
      secondarySample: "fireball-impact",
      secondaryVol: 0.54,
      secondaryRate: 0.84,
      secondaryDelaySec: 0.015,
    },
    impactSynth: {
      subStartHz: 92,
      subEndHz: 32,
      subDurSec: 0.30,
      subGain: 0.66,
      crackFreqHz: 1750,
      crackQ: 1.2,
      crackDurSec: 0.060,
      crackGain: 0.44,
      signatureTone: {
        waveform: "sawtooth",
        startHz: 420,
        endHz: 120,
        durSec: 0.11,
        gain: 0.22,
      },
      scatterDelaysSec: [0.016, 0.044, 0.088, 0.14],
      scatterFreqHz: 2400,
      scatterGain: 0.22,
      beatPitchStep: 0.05,
    },
    aftermath: { sample: "status-burn", vol: 0.48, rate: 0.78, filterFreq: 2400 },
    aftermathSynth: {
      tailNoiseStartHz: 1450,
      tailNoiseEndHz: 380,
      tailNoiseQ: 1.1,
      tailNoiseDurSec: 0.42,
      tailNoiseGain: 0.20,
      tailTone: {
        waveform: "sine",
        startHz: 86,
        endHz: 38,
        durSec: 0.40,
        gain: 0.24,
      },
    },
  },

  vines: {
    kind: "vines",
    element: "nature",
    charge: {
      sample: "grass-rustle",
      vol: 0.50,
      rate: 0.86,
      filterFreq: 2800,
      secondarySample: "footstep-dirt-1",
      secondaryVol: 0.36,
      secondaryRate: 0.78,
      secondaryDelaySec: 0.015,
    },
    chargeSynth: {
      toneWaveform: "triangle",
      toneStartHz: 130,
      toneEndHz: 210,
      toneDurSec: 0.15,
      toneGain: 0.15,
      noiseStartHz: 620,
      noiseEndHz: 1750,
      noiseQ: 1.6,
      noiseDurSec: 0.16,
      noiseGain: 0.18,
    },
    release: { sample: "vines-cast", vol: 0.84, rate: 1.06, filterFreq: 6600 },
    releaseSynth: {
      whooshStartHz: 520,
      whooshPeakHz: 3100,
      whooshEndHz: 1150,
      whooshQ: 2.3,
      whooshDurSec: 0.16,
      whooshGain: 0.26,
      launchTone: {
        waveform: "triangle",
        startHz: 1950,
        endHz: 640,
        durSec: 0.065,
        gain: 0.22,
      },
    },
    volley: { sample: "vines-cast", vol: 0.66, rate: 1.18, filterFreq: 7000 },
    volleySynth: {
      beatPitchStep: 0.095,
      toneWaveform: "triangle",
      startHz: 1650,
      endHz: 720,
      durSec: 0.055,
      gain: 0.22,
      burstFreqHz: 3200,
      burstQ: 2.3,
      burstDurSec: 0.032,
      burstGain: 0.26,
    },
    sustain: { sample: "grass-rustle", vol: 0.54, rate: 1.08, filterFreq: 4200 },
    sustainSynth: {
      noiseStartHz: 880,
      noisePeakHz: 1950,
      noiseEndHz: 960,
      noiseQ: 1.8,
      noiseDurSec: 0.24,
      noiseGain: 0.18,
      droneWaveform: "triangle",
      droneStartHz: 220,
      droneEndHz: 290,
      droneDurSec: 0.22,
      droneGain: 0.11,
    },
    impact: {
      sample: "vines-impact",
      vol: 0.92,
      rate: 1.04,
      secondarySample: "scratch-impact",
      secondaryVol: 0.40,
      secondaryRate: 1.18,
      secondaryDelaySec: 0.02,
    },
    impactSynth: {
      subStartHz: 148,
      subEndHz: 54,
      subDurSec: 0.12,
      subGain: 0.38,
      crackFreqHz: 3650,
      crackQ: 2.4,
      crackDurSec: 0.026,
      crackGain: 0.52,
      signatureTone: {
        waveform: "triangle",
        startHz: 2750,
        endHz: 740,
        durSec: 0.032,
        gain: 0.28,
      },
      scatterDelaysSec: [0.022, 0.058],
      scatterFreqHz: 2200,
      scatterGain: 0.16,
      beatPitchStep: 0.08,
    },
    aftermath: { sample: "grass-rustle", vol: 0.36, rate: 0.92, filterFreq: 2600 },
    aftermathSynth: {
      tailNoiseStartHz: 1600,
      tailNoiseEndHz: 620,
      tailNoiseQ: 1.6,
      tailNoiseDurSec: 0.24,
      tailNoiseGain: 0.14,
    },
  },

  leafstorm: {
    kind: "leafstorm",
    element: "nature",
    charge: {
      sample: "grass-rustle",
      vol: 0.48,
      rate: 1.24,
      filterFreq: 4800,
      secondarySample: "wind-cast",
      secondaryVol: 0.38,
      secondaryRate: 1.12,
      secondaryDelaySec: 0.02,
    },
    chargeSynth: {
      toneWaveform: "triangle",
      toneStartHz: 290,
      toneEndHz: 580,
      toneDurSec: 0.20,
      toneGain: 0.13,
      harmonicRatio: 1.5,
      harmonicGain: 0.08,
      noiseStartHz: 1200,
      noiseEndHz: 3600,
      noiseQ: 2.2,
      noiseDurSec: 0.20,
      noiseGain: 0.19,
    },
    release: { sample: "leafstorm-cast", vol: 0.84, rate: 1.06, filterFreq: 7600 },
    releaseSynth: {
      whooshStartHz: 950,
      whooshPeakHz: 3800,
      whooshEndHz: 1450,
      whooshQ: 2.1,
      whooshDurSec: 0.20,
      whooshGain: 0.25,
      launchTone: {
        waveform: "sawtooth",
        startHz: 2400,
        endHz: 1100,
        durSec: 0.085,
        gain: 0.14,
      },
    },
    volley: { sample: "leafstorm-cast", vol: 0.68, rate: 1.22, filterFreq: 8000 },
    volleySynth: {
      beatPitchStep: 0.11,
      toneWaveform: "sawtooth",
      startHz: 2100,
      endHz: 1150,
      durSec: 0.055,
      gain: 0.16,
      burstFreqHz: 4100,
      burstQ: 2.5,
      burstDurSec: 0.036,
      burstGain: 0.24,
    },
    sustain: {
      sample: "leafstorm-cast",
      vol: 0.72,
      rate: 1.0,
      filterFreq: 7400,
      secondarySample: "wind-cast",
      secondaryVol: 0.48,
      secondaryRate: 1.18,
      secondaryDelaySec: 0.02,
    },
    sustainSynth: {
      noiseStartHz: 1100,
      noisePeakHz: 4200,
      noiseEndHz: 1650,
      noiseQ: 2.5,
      noiseDurSec: 0.36,
      noiseGain: 0.28,
      droneWaveform: "triangle",
      droneStartHz: 460,
      droneEndHz: 640,
      droneDurSec: 0.34,
      droneGain: 0.14,
      overtoneRatio: 2.0,
      overtoneGain: 0.08,
    },
    impact: {
      sample: "leafstorm-impact",
      vol: 0.92,
      rate: 1.04,
      secondarySample: "scratch-impact",
      secondaryVol: 0.48,
      secondaryRate: 1.26,
      secondaryDelaySec: 0.012,
    },
    impactSynth: {
      subStartHz: 162,
      subEndHz: 60,
      subDurSec: 0.11,
      subGain: 0.34,
      crackFreqHz: 4350,
      crackQ: 2.3,
      crackDurSec: 0.036,
      crackGain: 0.46,
      signatureTone: {
        waveform: "sawtooth",
        startHz: 3200,
        endHz: 1320,
        durSec: 0.044,
        gain: 0.16,
      },
      scatterDelaysSec: [0.015, 0.038, 0.070],
      scatterFreqHz: 3900,
      scatterGain: 0.20,
      beatPitchStep: 0.085,
    },
    aftermath: { sample: "grass-rustle", vol: 0.38, rate: 1.16, filterFreq: 4200 },
    aftermathSynth: {
      tailNoiseStartHz: 2600,
      tailNoiseEndHz: 980,
      tailNoiseQ: 2.0,
      tailNoiseDurSec: 0.28,
      tailNoiseGain: 0.15,
    },
  },

  bubble: {
    kind: "bubble",
    element: "water",
    charge: { sample: "bubble-cast", vol: 0.48, rate: 0.84, filterFreq: 3400 },
    chargeSynth: {
      toneWaveform: "sine",
      toneStartHz: 210,
      toneEndHz: 490,
      toneDurSec: 0.16,
      toneGain: 0.18,
      harmonicRatio: 1.5,
      harmonicGain: 0.08,
      noiseStartHz: 680,
      noiseEndHz: 2100,
      noiseQ: 2.4,
      noiseDurSec: 0.15,
      noiseGain: 0.13,
    },
    release: { sample: "bubble-cast", vol: 0.78, rate: 1.04, filterFreq: 6200 },
    releaseSynth: {
      whooshStartHz: 640,
      whooshPeakHz: 2200,
      whooshEndHz: 1050,
      whooshQ: 2.2,
      whooshDurSec: 0.14,
      whooshGain: 0.18,
      launchTone: {
        waveform: "sine",
        startHz: 420,
        endHz: 920,
        durSec: 0.08,
        gain: 0.24,
      },
    },
    volley: { sample: "bubble-cast", vol: 0.72, rate: 1.06, filterFreq: 6800 },
    volleySynth: {
      beatPitchStep: 0.16,
      toneWaveform: "sine",
      startHz: 340,
      endHz: 880,
      durSec: 0.065,
      gain: 0.34,
      harmonicRatio: 1.5,
      harmonicGain: 0.12,
      burstFreqHz: 2800,
      burstQ: 3.0,
      burstDurSec: 0.028,
      burstGain: 0.26,
    },
    sustain: { sample: "bubble-cast", vol: 0.56, rate: 1.14, filterFreq: 6400 },
    sustainSynth: {
      noiseStartHz: 900,
      noisePeakHz: 2400,
      noiseEndHz: 1200,
      noiseQ: 2.6,
      noiseDurSec: 0.24,
      noiseGain: 0.18,
      droneWaveform: "sine",
      droneStartHz: 480,
      droneEndHz: 720,
      droneDurSec: 0.22,
      droneGain: 0.14,
    },
    impact: {
      sample: "bubble-impact",
      vol: 0.90,
      rate: 1.04,
      secondarySample: "water-splash",
      secondaryVol: 0.58,
      secondaryRate: 1.16,
      secondaryDelaySec: 0.01,
    },
    impactSynth: {
      subStartHz: 155,
      subEndHz: 58,
      subDurSec: 0.115,
      subGain: 0.36,
      crackFreqHz: 3100,
      crackQ: 1.8,
      crackDurSec: 0.045,
      crackGain: 0.40,
      signatureTone: {
        waveform: "sine",
        startHz: 560,
        midHz: 1240,
        endHz: 480,
        durSec: 0.072,
        gain: 0.26,
      },
      scatterDelaysSec: [0.018, 0.046, 0.082],
      scatterFreqHz: 3400,
      scatterGain: 0.18,
      beatPitchStep: 0.12,
    },
    aftermath: { sample: "water-splash", vol: 0.36, rate: 1.24, filterFreq: 4600 },
    aftermathSynth: {
      tailNoiseStartHz: 2800,
      tailNoiseEndHz: 1150,
      tailNoiseQ: 1.9,
      tailNoiseDurSec: 0.24,
      tailNoiseGain: 0.14,
    },
  },

  wave: {
    kind: "wave",
    element: "water",
    charge: { sample: "wave-cast", vol: 0.54, rate: 0.78, filterFreq: 2600 },
    chargeSynth: {
      toneWaveform: "sine",
      toneStartHz: 98,
      toneEndHz: 185,
      toneDurSec: 0.24,
      toneGain: 0.22,
      noiseStartHz: 260,
      noiseEndHz: 1150,
      noiseQ: 0.9,
      noiseDurSec: 0.24,
      noiseGain: 0.22,
    },
    release: {
      sample: "wave-cast",
      vol: 0.88,
      rate: 0.96,
      filterFreq: 5600,
      secondarySample: "water-splash",
      secondaryVol: 0.52,
      secondaryRate: 0.82,
      secondaryDelaySec: 0.02,
    },
    releaseSynth: {
      whooshStartHz: 340,
      whooshPeakHz: 2100,
      whooshEndHz: 680,
      whooshQ: 1.1,
      whooshDurSec: 0.26,
      whooshGain: 0.28,
      launchTone: {
        waveform: "triangle",
        startHz: 210,
        endHz: 92,
        durSec: 0.16,
        gain: 0.18,
      },
      subThump: {
        startHz: 108,
        endHz: 44,
        durSec: 0.18,
        gain: 0.36,
      },
    },
    volley: { sample: "water-splash", vol: 0.68, rate: 0.94, filterFreq: 4800 },
    volleySynth: {
      beatPitchStep: 0.08,
      toneWaveform: "sine",
      startHz: 240,
      endHz: 120,
      durSec: 0.10,
      gain: 0.18,
      burstFreqHz: 1950,
      burstQ: 1.1,
      burstDurSec: 0.075,
      burstGain: 0.24,
    },
    sustain: { sample: "wave-cast", vol: 0.74, rate: 0.88, filterFreq: 4400 },
    sustainSynth: {
      noiseStartHz: 320,
      noisePeakHz: 1450,
      noiseEndHz: 580,
      noiseQ: 1.0,
      noiseDurSec: 0.36,
      noiseGain: 0.28,
      droneWaveform: "sine",
      droneStartHz: 105,
      droneEndHz: 78,
      droneDurSec: 0.34,
      droneGain: 0.18,
      overtoneRatio: 1.5,
      overtoneGain: 0.09,
    },
    impact: {
      sample: "wave-impact",
      vol: 0.96,
      rate: 0.96,
      secondarySample: "water-splash",
      secondaryVol: 0.66,
      secondaryRate: 0.86,
      secondaryDelaySec: 0.015,
    },
    impactSynth: {
      subStartHz: 102,
      subEndHz: 36,
      subDurSec: 0.25,
      subGain: 0.60,
      crackFreqHz: 2450,
      crackQ: 0.9,
      crackDurSec: 0.085,
      crackGain: 0.44,
      signatureTone: {
        waveform: "triangle",
        startHz: 260,
        endHz: 78,
        durSec: 0.12,
        gain: 0.22,
      },
      scatterDelaysSec: [0.024, 0.064, 0.115],
      scatterFreqHz: 2650,
      scatterGain: 0.22,
      beatPitchStep: 0.055,
    },
    aftermath: { sample: "water-splash", vol: 0.46, rate: 0.82, filterFreq: 3200 },
    aftermathSynth: {
      tailNoiseStartHz: 1850,
      tailNoiseEndHz: 440,
      tailNoiseQ: 0.9,
      tailNoiseDurSec: 0.42,
      tailNoiseGain: 0.22,
    },
  },

  sparkburst: {
    kind: "sparkburst",
    element: "electric",
    charge: { sample: "status-para", vol: 0.46, rate: 1.24, filterFreq: 6400 },
    chargeSynth: {
      toneWaveform: "sawtooth",
      toneStartHz: 680,
      toneEndHz: 1480,
      toneDurSec: 0.14,
      toneGain: 0.14,
      harmonicRatio: 1.5,
      harmonicGain: 0.08,
      noiseStartHz: 3400,
      noiseEndHz: 6800,
      noiseQ: 3.0,
      noiseDurSec: 0.14,
      noiseGain: 0.20,
    },
    release: { sample: "electric-cast", vol: 0.82, rate: 1.16, filterFreq: 8600 },
    releaseSynth: {
      whooshStartHz: 2200,
      whooshPeakHz: 5800,
      whooshEndHz: 2600,
      whooshQ: 3.2,
      whooshDurSec: 0.12,
      whooshGain: 0.22,
      launchTone: {
        waveform: "sawtooth",
        startHz: 2850,
        endHz: 960,
        durSec: 0.055,
        gain: 0.22,
      },
    },
    volley: { sample: "electric-cast", vol: 0.68, rate: 1.28, filterFreq: 9000 },
    volleySynth: {
      beatPitchStep: 0.12,
      toneWaveform: "square",
      startHz: 2200,
      endHz: 1100,
      durSec: 0.045,
      gain: 0.18,
      burstFreqHz: 5200,
      burstQ: 3.2,
      burstDurSec: 0.028,
      burstGain: 0.28,
    },
    sustain: { sample: "status-para", vol: 0.60, rate: 1.18, filterFreq: 7600 },
    sustainSynth: {
      noiseStartHz: 2800,
      noisePeakHz: 5400,
      noiseEndHz: 3200,
      noiseQ: 3.4,
      noiseDurSec: 0.24,
      noiseGain: 0.20,
      droneWaveform: "sawtooth",
      droneStartHz: 320,
      droneEndHz: 390,
      droneDurSec: 0.22,
      droneGain: 0.12,
      overtoneRatio: 2.0,
      overtoneGain: 0.08,
    },
    impact: {
      sample: "sparkburst-impact",
      vol: 0.92,
      rate: 1.08,
      secondarySample: "status-para",
      secondaryVol: 0.42,
      secondaryRate: 1.32,
      secondaryDelaySec: 0.01,
    },
    impactSynth: {
      subStartHz: 172,
      subEndHz: 64,
      subDurSec: 0.105,
      subGain: 0.36,
      crackFreqHz: 5200,
      crackQ: 2.8,
      crackDurSec: 0.030,
      crackGain: 0.50,
      signatureTone: {
        waveform: "square",
        startHz: 3400,
        midHz: 1650,
        endHz: 620,
        durSec: 0.042,
        gain: 0.24,
      },
      scatterDelaysSec: [0.014, 0.036],
      scatterFreqHz: 5600,
      scatterGain: 0.20,
      beatPitchStep: 0.09,
    },
    aftermath: { sample: "status-para", vol: 0.36, rate: 1.08, filterFreq: 5800 },
    aftermathSynth: {
      tailNoiseStartHz: 4800,
      tailNoiseEndHz: 1800,
      tailNoiseQ: 2.8,
      tailNoiseDurSec: 0.22,
      tailNoiseGain: 0.14,
    },
  },

  lightning: {
    kind: "lightning",
    element: "electric",
    charge: {
      sample: "electric-cast",
      vol: 0.56,
      rate: 0.86,
      filterFreq: 5400,
      secondarySample: "status-para",
      secondaryVol: 0.42,
      secondaryRate: 1.12,
      secondaryDelaySec: 0.03,
    },
    chargeSynth: {
      toneWaveform: "sawtooth",
      toneStartHz: 540,
      toneEndHz: 2480,
      toneDurSec: 0.24,
      toneGain: 0.16,
      harmonicRatio: 1.5,
      harmonicGain: 0.12,
      noiseStartHz: 2400,
      noiseEndHz: 7200,
      noiseQ: 2.8,
      noiseDurSec: 0.24,
      noiseGain: 0.22,
    },
    release: { sample: "electric-cast", vol: 0.90, rate: 0.94, filterFreq: 9600 },
    releaseSynth: {
      whooshStartHz: 3200,
      whooshPeakHz: 8200,
      whooshEndHz: 1800,
      whooshQ: 2.4,
      whooshDurSec: 0.16,
      whooshGain: 0.34,
      launchTone: {
        waveform: "sawtooth",
        startHz: 4200,
        midHz: 1400,
        endHz: 320,
        durSec: 0.11,
        gain: 0.28,
      },
      subThump: {
        startHz: 118,
        endHz: 40,
        durSec: 0.18,
        gain: 0.44,
      },
    },
    volley: { sample: "electric-cast", vol: 0.74, rate: 1.08, filterFreq: 9200 },
    volleySynth: {
      beatPitchStep: 0.11,
      toneWaveform: "sawtooth",
      startHz: 3200,
      endHz: 880,
      durSec: 0.06,
      gain: 0.22,
      burstFreqHz: 6000,
      burstQ: 2.6,
      burstDurSec: 0.036,
      burstGain: 0.32,
    },
    sustain: { sample: "electric-cast", vol: 0.68, rate: 0.84, filterFreq: 6400 },
    sustainSynth: {
      noiseStartHz: 1800,
      noisePeakHz: 4800,
      noiseEndHz: 1200,
      noiseQ: 2.2,
      noiseDurSec: 0.32,
      noiseGain: 0.26,
      droneWaveform: "sawtooth",
      droneStartHz: 180,
      droneEndHz: 130,
      droneDurSec: 0.30,
      droneGain: 0.16,
      overtoneRatio: 3.0,
      overtoneGain: 0.08,
    },
    impact: {
      sample: "lightning-impact",
      vol: 1.0,
      rate: 0.98,
      secondarySample: "crit-layer",
      secondaryVol: 0.58,
      secondaryRate: 0.92,
      secondaryDelaySec: 0.006,
    },
    impactSynth: {
      subStartHz: 98,
      subEndHz: 30,
      subDurSec: 0.34,
      subGain: 0.68,
      crackFreqHz: 5600,
      crackQ: 2.2,
      crackDurSec: 0.055,
      crackGain: 0.58,
      signatureTone: {
        waveform: "sawtooth",
        startHz: 3800,
        midHz: 1250,
        endHz: 260,
        durSec: 0.085,
        gain: 0.28,
      },
      scatterDelaysSec: [0.018, 0.052, 0.108, 0.175],
      scatterFreqHz: 3400,
      scatterGain: 0.26,
      beatPitchStep: 0.07,
    },
    aftermath: { sample: "lightning-impact", vol: 0.48, rate: 0.68, filterFreq: 1800 },
    aftermathSynth: {
      tailNoiseStartHz: 950,
      tailNoiseEndHz: 240,
      tailNoiseQ: 0.8,
      tailNoiseDurSec: 0.58,
      tailNoiseGain: 0.24,
      tailTone: {
        waveform: "sine",
        startHz: 74,
        endHz: 32,
        durSec: 0.55,
        gain: 0.34,
      },
    },
  },

  shards: {
    kind: "shards",
    element: "crystal",
    charge: { sample: "crystal-cast", vol: 0.48, rate: 1.14, filterFreq: 6800 },
    chargeSynth: {
      toneWaveform: "sine",
      toneStartHz: 740,
      toneEndHz: 1180,
      toneDurSec: 0.16,
      toneGain: 0.16,
      harmonicRatio: 1.5,
      harmonicGain: 0.12,
      noiseStartHz: 3200,
      noiseEndHz: 6200,
      noiseQ: 3.2,
      noiseDurSec: 0.16,
      noiseGain: 0.14,
    },
    release: { sample: "crystal-cast", vol: 0.80, rate: 1.18, filterFreq: 8800 },
    releaseSynth: {
      whooshStartHz: 2400,
      whooshPeakHz: 6200,
      whooshEndHz: 3100,
      whooshQ: 2.8,
      whooshDurSec: 0.12,
      whooshGain: 0.18,
      launchTone: {
        waveform: "triangle",
        startHz: 1760,
        midHz: 2340,
        endHz: 1480,
        durSec: 0.08,
        gain: 0.24,
      },
    },
    volley: { sample: "crystal-cast", vol: 0.72, rate: 1.12, filterFreq: 9200 },
    volleySynth: {
      beatPitchStep: 0.15,
      toneWaveform: "triangle",
      startHz: 1180,
      endHz: 1580,
      durSec: 0.09,
      gain: 0.30,
      harmonicRatio: 2.0,
      harmonicGain: 0.16,
      burstFreqHz: 5400,
      burstQ: 3.6,
      burstDurSec: 0.026,
      burstGain: 0.34,
    },
    sustain: { sample: "crystal-cast", vol: 0.56, rate: 1.06, filterFreq: 8200 },
    sustainSynth: {
      noiseStartHz: 2800,
      noisePeakHz: 5800,
      noiseEndHz: 3600,
      noiseQ: 3.2,
      noiseDurSec: 0.24,
      noiseGain: 0.16,
      droneWaveform: "sine",
      droneStartHz: 1046,
      droneEndHz: 1318,
      droneDurSec: 0.24,
      droneGain: 0.14,
      overtoneRatio: 1.5,
      overtoneGain: 0.09,
    },
    impact: { sample: "shards-impact", vol: 0.94, rate: 1.06 },
    impactSynth: {
      subStartHz: 168,
      subEndHz: 66,
      subDurSec: 0.10,
      subGain: 0.32,
      crackFreqHz: 6100,
      crackQ: 2.6,
      crackDurSec: 0.044,
      crackGain: 0.50,
      signatureTone: {
        waveform: "triangle",
        startHz: 2480,
        midHz: 1760,
        endHz: 1180,
        durSec: 0.068,
        gain: 0.24,
      },
      bellHarmonicsHz: [1568, 2349, 3136],
      bellGain: 0.14,
      bellDurSec: 0.22,
      scatterDelaysSec: [0.014, 0.036, 0.068],
      scatterFreqHz: 6200,
      scatterGain: 0.22,
      beatPitchStep: 0.11,
    },
    aftermath: { sample: "shards-impact", vol: 0.34, rate: 1.32, filterFreq: 7600 },
    aftermathSynth: {
      tailNoiseStartHz: 5600,
      tailNoiseEndHz: 2400,
      tailNoiseQ: 2.6,
      tailNoiseDurSec: 0.28,
      tailNoiseGain: 0.14,
      tailTone: {
        waveform: "sine",
        startHz: 1975,
        endHz: 1760,
        durSec: 0.30,
        gain: 0.12,
      },
    },
  },

  crystalburst: {
    kind: "crystalburst",
    element: "crystal",
    charge: {
      sample: "footstep-dirt-2",
      vol: 0.56,
      rate: 0.68,
      filterFreq: 1600,
      secondarySample: "crystal-cast",
      secondaryVol: 0.40,
      secondaryRate: 0.78,
      secondaryDelaySec: 0.03,
    },
    chargeSynth: {
      toneWaveform: "triangle",
      toneStartHz: 88,
      toneEndHz: 132,
      toneDurSec: 0.22,
      toneGain: 0.24,
      noiseStartHz: 260,
      noiseEndHz: 940,
      noiseQ: 1.2,
      noiseDurSec: 0.22,
      noiseGain: 0.20,
    },
    release: {
      sample: "land",
      vol: 0.86,
      rate: 0.72,
      filterFreq: 2800,
      secondarySample: "crystal-cast",
      secondaryVol: 0.66,
      secondaryRate: 0.86,
      secondaryDelaySec: 0.018,
    },
    releaseSynth: {
      whooshStartHz: 380,
      whooshPeakHz: 1650,
      whooshEndHz: 560,
      whooshQ: 1.4,
      whooshDurSec: 0.20,
      whooshGain: 0.24,
      launchTone: {
        waveform: "triangle",
        startHz: 320,
        endHz: 780,
        durSec: 0.14,
        gain: 0.20,
      },
      subThump: {
        startHz: 102,
        endHz: 38,
        durSec: 0.20,
        gain: 0.50,
      },
    },
    volley: { sample: "crystal-cast", vol: 0.70, rate: 0.90, filterFreq: 6800 },
    volleySynth: {
      beatPitchStep: 0.11,
      toneWaveform: "triangle",
      startHz: 520,
      endHz: 880,
      durSec: 0.10,
      gain: 0.24,
      harmonicRatio: 1.5,
      harmonicGain: 0.12,
      burstFreqHz: 3400,
      burstQ: 2.2,
      burstDurSec: 0.045,
      burstGain: 0.26,
    },
    sustain: { sample: "crystal-cast", vol: 0.64, rate: 0.80, filterFreq: 5400 },
    sustainSynth: {
      noiseStartHz: 900,
      noisePeakHz: 2800,
      noiseEndHz: 1400,
      noiseQ: 2.2,
      noiseDurSec: 0.30,
      noiseGain: 0.18,
      droneWaveform: "triangle",
      droneStartHz: 220,
      droneEndHz: 330,
      droneDurSec: 0.32,
      droneGain: 0.18,
      overtoneRatio: 2.0,
      overtoneGain: 0.12,
    },
    impact: {
      sample: "crystalburst-impact",
      vol: 0.98,
      rate: 0.96,
      secondarySample: "tackle-impact",
      secondaryVol: 0.56,
      secondaryRate: 0.76,
      secondaryDelaySec: 0.01,
    },
    impactSynth: {
      subStartHz: 94,
      subEndHz: 34,
      subDurSec: 0.28,
      subGain: 0.62,
      crackFreqHz: 3600,
      crackQ: 2.0,
      crackDurSec: 0.052,
      crackGain: 0.46,
      signatureTone: {
        waveform: "triangle",
        startHz: 880,
        midHz: 1320,
        endHz: 587,
        durSec: 0.12,
        gain: 0.24,
      },
      bellHarmonicsHz: [587.3, 880, 1318.5, 1760],
      bellGain: 0.16,
      bellDurSec: 0.34,
      scatterDelaysSec: [0.018, 0.048, 0.090, 0.14],
      scatterFreqHz: 3800,
      scatterGain: 0.22,
      beatPitchStep: 0.07,
    },
    aftermath: { sample: "crystalburst-impact", vol: 0.40, rate: 0.82, filterFreq: 4200 },
    aftermathSynth: {
      tailNoiseStartHz: 1800,
      tailNoiseEndHz: 640,
      tailNoiseQ: 1.8,
      tailNoiseDurSec: 0.40,
      tailNoiseGain: 0.16,
      tailTone: {
        waveform: "sine",
        startHz: 587.3,
        endHz: 554.4,
        durSec: 0.44,
        gain: 0.16,
      },
    },
  },

  frost: {
    kind: "frost",
    element: "ice",
    charge: { sample: "crystal-cast", vol: 0.44, rate: 1.38, filterFreq: 8200 },
    chargeSynth: {
      toneWaveform: "sine",
      toneStartHz: 980,
      toneEndHz: 1680,
      toneDurSec: 0.16,
      toneGain: 0.15,
      harmonicRatio: 1.5,
      harmonicGain: 0.12,
      noiseStartHz: 3800,
      noiseEndHz: 7600,
      noiseQ: 2.8,
      noiseDurSec: 0.16,
      noiseGain: 0.16,
    },
    release: {
      sample: "wind-cast",
      vol: 0.74,
      rate: 1.36,
      filterFreq: 9200,
      secondarySample: "crystal-cast",
      secondaryVol: 0.56,
      secondaryRate: 1.42,
      secondaryDelaySec: 0.01,
    },
    releaseSynth: {
      whooshStartHz: 2600,
      whooshPeakHz: 6800,
      whooshEndHz: 3400,
      whooshQ: 3.0,
      whooshDurSec: 0.13,
      whooshGain: 0.22,
      launchTone: {
        waveform: "triangle",
        startHz: 2640,
        endHz: 1420,
        durSec: 0.075,
        gain: 0.22,
      },
    },
    volley: { sample: "crystal-cast", vol: 0.66, rate: 1.44, filterFreq: 9600 },
    volleySynth: {
      beatPitchStep: 0.13,
      toneWaveform: "sine",
      startHz: 1880,
      endHz: 2480,
      durSec: 0.07,
      gain: 0.22,
      harmonicRatio: 1.5,
      harmonicGain: 0.12,
      burstFreqHz: 6400,
      burstQ: 3.4,
      burstDurSec: 0.024,
      burstGain: 0.28,
    },
    sustain: { sample: "wind-cast", vol: 0.56, rate: 1.28, filterFreq: 8400 },
    sustainSynth: {
      noiseStartHz: 3200,
      noisePeakHz: 6400,
      noiseEndHz: 3800,
      noiseQ: 2.6,
      noiseDurSec: 0.26,
      noiseGain: 0.18,
      droneWaveform: "sine",
      droneStartHz: 1318,
      droneEndHz: 1568,
      droneDurSec: 0.24,
      droneGain: 0.12,
      overtoneRatio: 1.5,
      overtoneGain: 0.08,
    },
    impact: {
      sample: "shards-impact",
      vol: 0.90,
      rate: 1.30,
      secondarySample: "scratch-impact",
      secondaryVol: 0.44,
      secondaryRate: 1.34,
      secondaryDelaySec: 0.012,
    },
    impactSynth: {
      subStartHz: 176,
      subEndHz: 68,
      subDurSec: 0.095,
      subGain: 0.30,
      crackFreqHz: 6600,
      crackQ: 3.0,
      crackDurSec: 0.042,
      crackGain: 0.52,
      signatureTone: {
        waveform: "triangle",
        startHz: 3520,
        midHz: 2093,
        endHz: 1175,
        durSec: 0.065,
        gain: 0.22,
      },
      bellHarmonicsHz: [2093, 3136],
      bellGain: 0.14,
      bellDurSec: 0.20,
      scatterDelaysSec: [0.014, 0.038, 0.072],
      scatterFreqHz: 6800,
      scatterGain: 0.20,
      beatPitchStep: 0.10,
    },
    aftermath: { sample: "shards-impact", vol: 0.32, rate: 1.48, filterFreq: 8800 },
    aftermathSynth: {
      tailNoiseStartHz: 6200,
      tailNoiseEndHz: 2900,
      tailNoiseQ: 2.8,
      tailNoiseDurSec: 0.28,
      tailNoiseGain: 0.14,
      tailTone: {
        waveform: "sine",
        startHz: 2093,
        endHz: 1975,
        durSec: 0.28,
        gain: 0.11,
      },
    },
  },

  iceburst: {
    kind: "iceburst",
    element: "ice",
    charge: {
      sample: "wind-cast",
      vol: 0.56,
      rate: 0.80,
      filterFreq: 4600,
      secondarySample: "crystal-cast",
      secondaryVol: 0.44,
      secondaryRate: 0.96,
      secondaryDelaySec: 0.03,
    },
    chargeSynth: {
      toneWaveform: "triangle",
      toneStartHz: 180,
      toneEndHz: 520,
      toneDurSec: 0.24,
      toneGain: 0.18,
      harmonicRatio: 2.0,
      harmonicGain: 0.10,
      noiseStartHz: 620,
      noiseEndHz: 3800,
      noiseQ: 1.8,
      noiseDurSec: 0.24,
      noiseGain: 0.24,
    },
    release: {
      sample: "crystal-cast",
      vol: 0.84,
      rate: 0.88,
      filterFreq: 7200,
      secondarySample: "land",
      secondaryVol: 0.62,
      secondaryRate: 0.78,
      secondaryDelaySec: 0.015,
    },
    releaseSynth: {
      whooshStartHz: 1800,
      whooshPeakHz: 4600,
      whooshEndHz: 960,
      whooshQ: 1.9,
      whooshDurSec: 0.22,
      whooshGain: 0.28,
      launchTone: {
        waveform: "triangle",
        startHz: 1240,
        endHz: 340,
        durSec: 0.14,
        gain: 0.22,
      },
      subThump: {
        startHz: 106,
        endHz: 38,
        durSec: 0.20,
        gain: 0.48,
      },
    },
    volley: { sample: "crystal-cast", vol: 0.72, rate: 1.02, filterFreq: 7800 },
    volleySynth: {
      beatPitchStep: 0.11,
      toneWaveform: "triangle",
      startHz: 1280,
      endHz: 760,
      durSec: 0.08,
      gain: 0.22,
      harmonicRatio: 2.0,
      harmonicGain: 0.11,
      burstFreqHz: 5200,
      burstQ: 2.6,
      burstDurSec: 0.042,
      burstGain: 0.28,
    },
    sustain: {
      sample: "wind-cast",
      vol: 0.70,
      rate: 0.90,
      filterFreq: 6200,
      secondarySample: "crystal-cast",
      secondaryVol: 0.44,
      secondaryRate: 1.12,
      secondaryDelaySec: 0.02,
    },
    sustainSynth: {
      noiseStartHz: 1200,
      noisePeakHz: 4800,
      noiseEndHz: 2100,
      noiseQ: 2.0,
      noiseDurSec: 0.34,
      noiseGain: 0.24,
      droneWaveform: "triangle",
      droneStartHz: 262,
      droneEndHz: 392,
      droneDurSec: 0.32,
      droneGain: 0.15,
      overtoneRatio: 2.0,
      overtoneGain: 0.10,
    },
    impact: {
      sample: "crystalburst-impact",
      vol: 0.96,
      rate: 1.14,
      secondarySample: "shards-impact",
      secondaryVol: 0.66,
      secondaryRate: 1.24,
      secondaryDelaySec: 0.014,
    },
    impactSynth: {
      subStartHz: 98,
      subEndHz: 34,
      subDurSec: 0.26,
      subGain: 0.60,
      crackFreqHz: 5800,
      crackQ: 2.4,
      crackDurSec: 0.058,
      crackGain: 0.54,
      signatureTone: {
        waveform: "triangle",
        startHz: 2637,
        midHz: 1568,
        endHz: 523,
        durSec: 0.10,
        gain: 0.26,
      },
      bellHarmonicsHz: [1046.5, 1568, 2349, 3520],
      bellGain: 0.15,
      bellDurSec: 0.32,
      scatterDelaysSec: [0.015, 0.042, 0.082, 0.132],
      scatterFreqHz: 5900,
      scatterGain: 0.24,
      beatPitchStep: 0.08,
    },
    aftermath: { sample: "shards-impact", vol: 0.42, rate: 1.18, filterFreq: 7200 },
    aftermathSynth: {
      tailNoiseStartHz: 4800,
      tailNoiseEndHz: 1850,
      tailNoiseQ: 2.2,
      tailNoiseDurSec: 0.38,
      tailNoiseGain: 0.18,
      tailTone: {
        waveform: "sine",
        startHz: 1568,
        endHz: 1318,
        durSec: 0.40,
        gain: 0.14,
      },
    },
  },

  gust: {
    kind: "gust",
    element: "wind",
    charge: { sample: "wind-cast", vol: 0.44, rate: 0.96, filterFreq: 3800 },
    chargeSynth: {
      toneWaveform: "sine",
      toneStartHz: 220,
      toneEndHz: 420,
      toneDurSec: 0.14,
      toneGain: 0.13,
      noiseStartHz: 420,
      noiseEndHz: 1950,
      noiseQ: 1.6,
      noiseDurSec: 0.14,
      noiseGain: 0.18,
    },
    release: {
      sample: "wind-cast",
      vol: 0.86,
      rate: 1.12,
      filterFreq: 7400,
      secondarySample: "quick-dash-cast",
      secondaryVol: 0.42,
      secondaryRate: 1.06,
      secondaryDelaySec: 0.01,
    },
    releaseSynth: {
      whooshStartHz: 520,
      whooshPeakHz: 3400,
      whooshEndHz: 820,
      whooshQ: 1.9,
      whooshDurSec: 0.20,
      whooshGain: 0.30,
      launchTone: {
        waveform: "triangle",
        startHz: 1450,
        endHz: 620,
        durSec: 0.09,
        gain: 0.16,
      },
    },
    volley: { sample: "wind-cast", vol: 0.66, rate: 1.24, filterFreq: 7800 },
    volleySynth: {
      beatPitchStep: 0.10,
      toneWaveform: "triangle",
      startHz: 1280,
      endHz: 720,
      durSec: 0.06,
      gain: 0.16,
      burstFreqHz: 3100,
      burstQ: 2.0,
      burstDurSec: 0.045,
      burstGain: 0.24,
    },
    sustain: { sample: "wind-cast", vol: 0.62, rate: 1.08, filterFreq: 6200 },
    sustainSynth: {
      noiseStartHz: 720,
      noisePeakHz: 2600,
      noiseEndHz: 1050,
      noiseQ: 1.8,
      noiseDurSec: 0.26,
      noiseGain: 0.22,
      droneWaveform: "sine",
      droneStartHz: 580,
      droneEndHz: 740,
      droneDurSec: 0.24,
      droneGain: 0.11,
    },
    impact: { sample: "gust-impact", vol: 0.92, rate: 1.04 },
    impactSynth: {
      subStartHz: 144,
      subEndHz: 56,
      subDurSec: 0.12,
      subGain: 0.38,
      crackFreqHz: 3350,
      crackQ: 2.0,
      crackDurSec: 0.036,
      crackGain: 0.42,
      signatureTone: {
        waveform: "triangle",
        startHz: 2200,
        endHz: 780,
        durSec: 0.045,
        gain: 0.20,
      },
      scatterDelaysSec: [0.018, 0.048],
      scatterFreqHz: 2800,
      scatterGain: 0.18,
      beatPitchStep: 0.075,
    },
    aftermath: { sample: "wind-cast", vol: 0.34, rate: 0.88, filterFreq: 3000 },
    aftermathSynth: {
      tailNoiseStartHz: 1850,
      tailNoiseEndHz: 520,
      tailNoiseQ: 1.5,
      tailNoiseDurSec: 0.26,
      tailNoiseGain: 0.15,
    },
  },

  windburst: {
    kind: "windburst",
    element: "wind",
    charge: { sample: "wind-cast", vol: 0.56, rate: 0.78, filterFreq: 4400 },
    chargeSynth: {
      toneWaveform: "sine",
      toneStartHz: 210,
      toneEndHz: 740,
      toneDurSec: 0.24,
      toneGain: 0.16,
      harmonicRatio: 1.5,
      harmonicGain: 0.12,
      noiseStartHz: 380,
      noiseEndHz: 2800,
      noiseQ: 2.2,
      noiseDurSec: 0.24,
      noiseGain: 0.24,
    },
    release: {
      sample: "wind-cast",
      vol: 0.88,
      rate: 0.92,
      filterFreq: 7200,
      secondarySample: "quick-dash-cast",
      secondaryVol: 0.52,
      secondaryRate: 0.86,
      secondaryDelaySec: 0.015,
    },
    releaseSynth: {
      whooshStartHz: 480,
      whooshPeakHz: 3900,
      whooshEndHz: 960,
      whooshQ: 2.1,
      whooshDurSec: 0.24,
      whooshGain: 0.32,
      launchTone: {
        waveform: "triangle",
        startHz: 920,
        midHz: 1650,
        endHz: 520,
        durSec: 0.16,
        gain: 0.18,
      },
      subThump: {
        startHz: 112,
        endHz: 46,
        durSec: 0.15,
        gain: 0.34,
      },
    },
    volley: { sample: "wind-cast", vol: 0.72, rate: 1.12, filterFreq: 7400 },
    volleySynth: {
      beatPitchStep: 0.10,
      toneWaveform: "sine",
      startHz: 960,
      endHz: 1480,
      durSec: 0.085,
      gain: 0.18,
      burstFreqHz: 3500,
      burstQ: 2.2,
      burstDurSec: 0.055,
      burstGain: 0.26,
    },
    sustain: {
      sample: "windburst-impact",
      vol: 0.64,
      rate: 0.88,
      filterFreq: 5200,
      secondarySample: "wind-cast",
      secondaryVol: 0.62,
      secondaryRate: 1.02,
      secondaryDelaySec: 0.02,
    },
    sustainSynth: {
      noiseStartHz: 540,
      noisePeakHz: 3600,
      noiseEndHz: 1250,
      noiseQ: 2.4,
      noiseDurSec: 0.40,
      noiseGain: 0.32,
      droneWaveform: "triangle",
      droneStartHz: 340,
      droneEndHz: 590,
      droneDurSec: 0.38,
      droneGain: 0.16,
      overtoneRatio: 1.5,
      overtoneGain: 0.10,
    },
    impact: {
      sample: "windburst-impact",
      vol: 0.96,
      rate: 0.98,
      secondarySample: "gust-impact",
      secondaryVol: 0.56,
      secondaryRate: 0.90,
      secondaryDelaySec: 0.018,
    },
    impactSynth: {
      subStartHz: 106,
      subEndHz: 38,
      subDurSec: 0.22,
      subGain: 0.54,
      crackFreqHz: 2900,
      crackQ: 1.5,
      crackDurSec: 0.062,
      crackGain: 0.46,
      signatureTone: {
        waveform: "triangle",
        startHz: 1480,
        endHz: 420,
        durSec: 0.085,
        gain: 0.24,
      },
      scatterDelaysSec: [0.020, 0.056, 0.104],
      scatterFreqHz: 2500,
      scatterGain: 0.22,
      beatPitchStep: 0.065,
    },
    aftermath: { sample: "wind-cast", vol: 0.44, rate: 0.74, filterFreq: 3400 },
    aftermathSynth: {
      tailNoiseStartHz: 2100,
      tailNoiseEndHz: 420,
      tailNoiseQ: 1.8,
      tailNoiseDurSec: 0.40,
      tailNoiseGain: 0.22,
      tailTone: {
        waveform: "sine",
        startHz: 620,
        endHz: 280,
        durSec: 0.38,
        gain: 0.14,
      },
    },
  },

  starlight_horn: {
    kind: "starlight_horn",
    element: "starlight",
    charge: {
      sample: "starlight-cast",
      vol: 0.52,
      rate: 1.08,
      filterFreq: 7600,
      secondarySample: "buff-atk",
      secondaryVol: 0.32,
      secondaryRate: 1.12,
      secondaryDelaySec: 0.02,
    },
    chargeSynth: {
      toneWaveform: "sine",
      toneStartHz: 523.25,
      toneEndHz: 1046.5,
      toneDurSec: 0.20,
      toneGain: 0.20,
      harmonicRatio: 1.5,
      harmonicGain: 0.14,
      noiseStartHz: 2800,
      noiseEndHz: 6400,
      noiseQ: 2.6,
      noiseDurSec: 0.20,
      noiseGain: 0.14,
    },
    release: { sample: "starlight-cast", vol: 0.86, rate: 1.14, filterFreq: 9400 },
    releaseSynth: {
      whooshStartHz: 1400,
      whooshPeakHz: 5200,
      whooshEndHz: 2200,
      whooshQ: 2.4,
      whooshDurSec: 0.22,
      whooshGain: 0.22,
      launchTone: {
        waveform: "triangle",
        startHz: 784,
        midHz: 1568,
        endHz: 1175,
        durSec: 0.18,
        gain: 0.26,
      },
    },
    volley: { sample: "starlight-cast", vol: 0.68, rate: 1.24, filterFreq: 9600 },
    volleySynth: {
      beatPitchStep: 0.14,
      toneWaveform: "sine",
      startHz: 1046.5,
      endHz: 1568,
      durSec: 0.11,
      gain: 0.26,
      harmonicRatio: 1.5,
      harmonicGain: 0.14,
      burstFreqHz: 5200,
      burstQ: 3.0,
      burstDurSec: 0.030,
      burstGain: 0.22,
    },
    sustain: { sample: "starlight-cast", vol: 0.72, rate: 1.02, filterFreq: 8800 },
    sustainSynth: {
      noiseStartHz: 1800,
      noisePeakHz: 5400,
      noiseEndHz: 2600,
      noiseQ: 2.5,
      noiseDurSec: 0.34,
      noiseGain: 0.18,
      droneWaveform: "sine",
      droneStartHz: 659.25,
      droneEndHz: 987.77,
      droneDurSec: 0.34,
      droneGain: 0.20,
      overtoneRatio: 1.5,
      overtoneGain: 0.16,
    },
    impact: { sample: "starlight-horn-impact", vol: 0.96, rate: 1.02 },
    impactSynth: {
      subStartHz: 136,
      subEndHz: 48,
      subDurSec: 0.18,
      subGain: 0.44,
      crackFreqHz: 4800,
      crackQ: 2.6,
      crackDurSec: 0.042,
      crackGain: 0.42,
      signatureTone: {
        waveform: "sine",
        startHz: 1318.5,
        midHz: 1975.5,
        endHz: 987.77,
        durSec: 0.14,
        gain: 0.26,
      },
      bellHarmonicsHz: [987.77, 1480, 1975.5, 2960],
      bellGain: 0.18,
      bellDurSec: 0.36,
      scatterDelaysSec: [0.022, 0.062],
      scatterFreqHz: 5200,
      scatterGain: 0.18,
      beatPitchStep: 0.09,
    },
    aftermath: { sample: "starlight-horn-impact", vol: 0.34, rate: 1.16, filterFreq: 7200 },
    aftermathSynth: {
      tailNoiseStartHz: 4200,
      tailNoiseEndHz: 1800,
      tailNoiseQ: 2.2,
      tailNoiseDurSec: 0.38,
      tailNoiseGain: 0.14,
      tailTone: {
        waveform: "sine",
        startHz: 1318.5,
        endHz: 1046.5,
        durSec: 0.45,
        gain: 0.18,
      },
    },
  },

  starlight: {
    kind: "starlight",
    element: "starlight",
    charge: {
      sample: "starlight-cast",
      vol: 0.56,
      rate: 0.94,
      filterFreq: 7800,
      secondarySample: "orb-absorb",
      secondaryVol: 0.36,
      secondaryRate: 1.18,
      secondaryDelaySec: 0.03,
    },
    chargeSynth: {
      toneWaveform: "sine",
      toneStartHz: 440,
      toneEndHz: 880,
      toneDurSec: 0.22,
      toneGain: 0.20,
      harmonicRatio: 2.0,
      harmonicGain: 0.16,
      noiseStartHz: 2400,
      noiseEndHz: 6800,
      noiseQ: 2.8,
      noiseDurSec: 0.22,
      noiseGain: 0.16,
    },
    release: { sample: "starlight-cast", vol: 0.84, rate: 1.04, filterFreq: 9200 },
    releaseSynth: {
      whooshStartHz: 1600,
      whooshPeakHz: 6000,
      whooshEndHz: 2400,
      whooshQ: 2.5,
      whooshDurSec: 0.22,
      whooshGain: 0.22,
      launchTone: {
        waveform: "sine",
        startHz: 880,
        midHz: 1760,
        endHz: 1318.5,
        durSec: 0.16,
        gain: 0.24,
      },
    },
    volley: { sample: "starlight-cast", vol: 0.72, rate: 1.18, filterFreq: 9600 },
    volleySynth: {
      beatPitchStep: 0.18,
      toneWaveform: "sine",
      startHz: 880,
      endHz: 1318.5,
      durSec: 0.14,
      gain: 0.30,
      harmonicRatio: 2.0,
      harmonicGain: 0.18,
      burstFreqHz: 5800,
      burstQ: 3.4,
      burstDurSec: 0.030,
      burstGain: 0.26,
    },
    sustain: { sample: "starlight-cast", vol: 0.68, rate: 0.96, filterFreq: 8600 },
    sustainSynth: {
      noiseStartHz: 2200,
      noisePeakHz: 6200,
      noiseEndHz: 2900,
      noiseQ: 2.8,
      noiseDurSec: 0.34,
      noiseGain: 0.18,
      droneWaveform: "sine",
      droneStartHz: 523.25,
      droneEndHz: 783.99,
      droneDurSec: 0.34,
      droneGain: 0.18,
      overtoneRatio: 1.5,
      overtoneGain: 0.16,
    },
    impact: {
      sample: "starlight-impact",
      vol: 0.96,
      rate: 1.02,
      secondarySample: "starlight-horn-impact",
      secondaryVol: 0.48,
      secondaryRate: 1.14,
      secondaryDelaySec: 0.02,
    },
    impactSynth: {
      subStartHz: 124,
      subEndHz: 42,
      subDurSec: 0.22,
      subGain: 0.50,
      crackFreqHz: 5400,
      crackQ: 2.4,
      crackDurSec: 0.048,
      crackGain: 0.44,
      signatureTone: {
        waveform: "sine",
        startHz: 1046.5,
        midHz: 1568,
        endHz: 784,
        durSec: 0.15,
        gain: 0.26,
      },
      bellHarmonicsHz: [1046.5, 1318.5, 1568, 2093, 2637],
      bellGain: 0.17,
      bellDurSec: 0.40,
      scatterDelaysSec: [0.018, 0.050, 0.095],
      scatterFreqHz: 5800,
      scatterGain: 0.20,
      beatPitchStep: 0.10,
    },
    aftermath: { sample: "starlight-impact", vol: 0.36, rate: 1.12, filterFreq: 7600 },
    aftermathSynth: {
      tailNoiseStartHz: 5200,
      tailNoiseEndHz: 2200,
      tailNoiseQ: 2.4,
      tailNoiseDurSec: 0.42,
      tailNoiseGain: 0.16,
      tailTone: {
        waveform: "sine",
        startHz: 1568,
        endHz: 1318.5,
        durSec: 0.48,
        gain: 0.18,
      },
    },
  },

  dragonbreath: {
    kind: "dragonbreath",
    element: "dragon",
    charge: {
      sample: "tackle-cast",
      vol: 0.56,
      rate: 0.62,
      filterFreq: 1800,
      secondarySample: "starlight-cast",
      secondaryVol: 0.46,
      secondaryRate: 0.66,
      secondaryDelaySec: 0.03,
    },
    chargeSynth: {
      toneWaveform: "sawtooth",
      toneStartHz: 78,
      toneEndHz: 142,
      toneDurSec: 0.26,
      toneGain: 0.22,
      harmonicRatio: 1.5,
      harmonicGain: 0.14,
      noiseStartHz: 220,
      noiseEndHz: 1180,
      noiseQ: 1.3,
      noiseDurSec: 0.26,
      noiseGain: 0.24,
    },
    release: {
      sample: "fire-cast",
      vol: 0.88,
      rate: 0.72,
      filterFreq: 4600,
      secondarySample: "starlight-cast",
      secondaryVol: 0.68,
      secondaryRate: 0.70,
      secondaryDelaySec: 0.015,
    },
    releaseSynth: {
      whooshStartHz: 280,
      whooshPeakHz: 2100,
      whooshEndHz: 680,
      whooshQ: 1.4,
      whooshDurSec: 0.28,
      whooshGain: 0.30,
      launchTone: {
        waveform: "sawtooth",
        startHz: 220,
        midHz: 440,
        endHz: 165,
        durSec: 0.22,
        gain: 0.24,
      },
      subThump: {
        startHz: 92,
        endHz: 34,
        durSec: 0.24,
        gain: 0.54,
      },
    },
    volley: { sample: "fire-cast", vol: 0.74, rate: 0.82, filterFreq: 4800 },
    volleySynth: {
      beatPitchStep: 0.08,
      toneWaveform: "sawtooth",
      startHz: 280,
      endHz: 160,
      durSec: 0.12,
      gain: 0.22,
      harmonicRatio: 1.5,
      harmonicGain: 0.12,
      burstFreqHz: 2100,
      burstQ: 1.6,
      burstDurSec: 0.065,
      burstGain: 0.26,
    },
    sustain: {
      sample: "fire-cast",
      vol: 0.78,
      rate: 0.68,
      filterFreq: 4200,
      secondarySample: "starlight-cast",
      secondaryVol: 0.60,
      secondaryRate: 0.72,
      secondaryDelaySec: 0.02,
    },
    sustainSynth: {
      noiseStartHz: 320,
      noisePeakHz: 1950,
      noiseEndHz: 840,
      noiseQ: 1.5,
      noiseDurSec: 0.44,
      noiseGain: 0.32,
      droneWaveform: "sawtooth",
      droneStartHz: 96,
      droneEndHz: 74,
      droneDurSec: 0.42,
      droneGain: 0.24,
      overtoneRatio: 1.5,
      overtoneGain: 0.18,
    },
    impact: {
      sample: "fireburst-impact",
      vol: 0.94,
      rate: 0.84,
      secondarySample: "starlight-impact",
      secondaryVol: 0.66,
      secondaryRate: 0.76,
      secondaryDelaySec: 0.012,
    },
    impactSynth: {
      subStartHz: 88,
      subEndHz: 30,
      subDurSec: 0.32,
      subGain: 0.66,
      crackFreqHz: 2650,
      crackQ: 1.6,
      crackDurSec: 0.058,
      crackGain: 0.48,
      signatureTone: {
        waveform: "sawtooth",
        startHz: 540,
        midHz: 290,
        endHz: 110,
        durSec: 0.14,
        gain: 0.24,
      },
      bellHarmonicsHz: [440, 659.25, 987.77],
      bellGain: 0.14,
      bellDurSec: 0.32,
      scatterDelaysSec: [0.020, 0.055, 0.105, 0.16],
      scatterFreqHz: 2600,
      scatterGain: 0.22,
      beatPitchStep: 0.06,
    },
    aftermath: { sample: "starlight-impact", vol: 0.44, rate: 0.68, filterFreq: 2800 },
    aftermathSynth: {
      tailNoiseStartHz: 1350,
      tailNoiseEndHz: 320,
      tailNoiseQ: 1.2,
      tailNoiseDurSec: 0.46,
      tailNoiseGain: 0.24,
      tailTone: {
        waveform: "sawtooth",
        startHz: 82,
        endHz: 36,
        durSec: 0.48,
        gain: 0.22,
      },
    },
  },

  cometburst: {
    kind: "cometburst",
    element: "cosmic",
    charge: {
      sample: "starlight-cast",
      vol: 0.56,
      rate: 0.88,
      filterFreq: 7200,
      secondarySample: "fire-cast",
      secondaryVol: 0.40,
      secondaryRate: 0.78,
      secondaryDelaySec: 0.04,
    },
    chargeSynth: {
      toneWaveform: "sine",
      toneStartHz: 330,
      toneEndHz: 1320,
      toneDurSec: 0.24,
      toneGain: 0.20,
      harmonicRatio: 1.5,
      harmonicGain: 0.16,
      noiseStartHz: 1800,
      noiseEndHz: 5800,
      noiseQ: 2.4,
      noiseDurSec: 0.24,
      noiseGain: 0.20,
    },
    release: {
      sample: "wind-cast",
      vol: 0.86,
      rate: 0.84,
      filterFreq: 7400,
      secondarySample: "fire-cast",
      secondaryVol: 0.62,
      secondaryRate: 0.82,
      secondaryDelaySec: 0.02,
    },
    releaseSynth: {
      whooshStartHz: 4600,
      whooshPeakHz: 2200,
      whooshEndHz: 320,
      whooshQ: 2.6,
      whooshDurSec: 0.34,
      whooshGain: 0.32,
      launchTone: {
        waveform: "sine",
        startHz: 2850,
        midHz: 1180,
        endHz: 210,
        durSec: 0.34,
        gain: 0.30,
      },
      subThump: {
        startHz: 110,
        endHz: 42,
        durSec: 0.18,
        gain: 0.38,
      },
    },
    volley: { sample: "fire-cast", vol: 0.72, rate: 1.04, filterFreq: 6800 },
    volleySynth: {
      beatPitchStep: 0.10,
      toneWaveform: "sine",
      startHz: 1950,
      endHz: 380,
      durSec: 0.14,
      gain: 0.24,
      harmonicRatio: 1.5,
      harmonicGain: 0.12,
      burstFreqHz: 3400,
      burstQ: 2.2,
      burstDurSec: 0.055,
      burstGain: 0.26,
    },
    sustain: {
      sample: "wind-cast",
      vol: 0.72,
      rate: 0.76,
      filterFreq: 5200,
      secondarySample: "fire-cast",
      secondaryVol: 0.58,
      secondaryRate: 0.84,
      secondaryDelaySec: 0.02,
    },
    sustainSynth: {
      noiseStartHz: 2400,
      noisePeakHz: 1250,
      noiseEndHz: 360,
      noiseQ: 1.7,
      noiseDurSec: 0.36,
      noiseGain: 0.30,
      droneWaveform: "triangle",
      droneStartHz: 740,
      droneEndHz: 190,
      droneDurSec: 0.36,
      droneGain: 0.20,
      overtoneRatio: 2.0,
      overtoneGain: 0.12,
    },
    impact: {
      sample: "fireburst-impact",
      vol: 1.0,
      rate: 0.76,
      secondarySample: "crystalburst-impact",
      secondaryVol: 0.70,
      secondaryRate: 0.78,
      secondaryDelaySec: 0.01,
    },
    impactSynth: {
      subStartHz: 86,
      subEndHz: 26,
      subDurSec: 0.38,
      subGain: 0.72,
      crackFreqHz: 2350,
      crackQ: 1.4,
      crackDurSec: 0.068,
      crackGain: 0.54,
      signatureTone: {
        waveform: "sawtooth",
        startHz: 640,
        midHz: 210,
        endHz: 68,
        durSec: 0.16,
        gain: 0.28,
      },
      bellHarmonicsHz: [523.25, 783.99, 1568],
      bellGain: 0.16,
      bellDurSec: 0.38,
      scatterDelaysSec: [0.018, 0.048, 0.092, 0.15, 0.22],
      scatterFreqHz: 2700,
      scatterGain: 0.26,
      beatPitchStep: 0.06,
    },
    aftermath: {
      sample: "land",
      vol: 0.54,
      rate: 0.60,
      filterFreq: 1600,
      secondarySample: "status-burn",
      secondaryVol: 0.40,
      secondaryRate: 0.74,
      secondaryDelaySec: 0.04,
    },
    aftermathSynth: {
      tailNoiseStartHz: 980,
      tailNoiseEndHz: 220,
      tailNoiseQ: 0.9,
      tailNoiseDurSec: 0.56,
      tailNoiseGain: 0.26,
      tailTone: {
        waveform: "sine",
        startHz: 68,
        endHz: 28,
        durSec: 0.56,
        gain: 0.36,
      },
    },
  },
};

export type CaptureOrbCeremonyKey =
  | "throw"
  | "absorb"
  | "bounce"
  | "wiggle"
  | "click"
  | "catch_fanfare"
  | "breakout";

export type KoCeremonyPhase = "stagger" | "thud" | "recall";

export type VictoryCeremonyKey = "cheer_hop" | "sparkle" | "victory_fanfare";

export interface KoFaintOptions {
  heavy?: boolean;
}

export interface CeremonyDuckSpec {
  holdSec: number;
  duckLevel: number;
  releaseSec: number;
}

export interface CeremonyChimeNoteSpec {
  freqHz: number;
  endFreqHz?: number;
  delaySec: number;
  durSec: number;
  gain: number;
  waveform: OscillatorType;
}

export interface CeremonyGlideNoteSpec {
  waveform: OscillatorType;
  startHz: number;
  midHz?: number;
  endHz: number;
  delaySec: number;
  durSec: number;
  gain: number;
  attackSec: number;
}

export interface CeremonyBounceStepSpec {
  bounceIndex: 1 | 2 | 3;
  knockStartHz: number;
  knockEndHz: number;
  knockDurSec: number;
  knockGain: number;
  ringHz: number;
  ringEndHz: number;
  ringDurSec: number;
  ringGain: number;
  subStartHz: number;
  subEndHz: number;
  subDurSec: number;
  subGain: number;
  clickFreqHz: number;
  clickEndHz: number;
  clickQ: number;
  clickDurSec: number;
  clickGain: number;
}

export interface CeremonyWiggleStepSpec {
  step: 1 | 2 | 3;
  sampleRate: number;
  baseFreqHz: number;
  wubStartRatio: number;
  wubEndRatio: number;
  wubDurSec: number;
  wubGain: number;
  tockDelaySec: number;
  tockStartRatio: number;
  tockEndRatio: number;
  tockDurSec: number;
  tockGain: number;
  tockTransientHz: number;
  tockTransientQ: number;
  tockTransientDurSec: number;
  tockTransientGain: number;
  shimmerNotes?: readonly CeremonyChimeNoteSpec[];
}

export interface CeremonyKoThudLayerSpec {
  subStartHz: number;
  subEndHz: number;
  subDurSec: number;
  subGain: number;
  bodyStartHz: number;
  bodyEndHz: number;
  bodyDurSec: number;
  bodyGain: number;
  brushStartHz: number;
  brushEndHz: number;
  brushQ: number;
  brushDurSec: number;
  brushGain: number;
}

export interface CeremonyAudioProfiles {
  captureOrb: {
    throw: {
      sample: string;
      sampleVol: number;
      sampleRateJitter: number;
      reverbRouted: boolean;
      whooshSynth: {
        startHz: number;
        peakHz: number;
        endHz: number;
        q: number;
        durSec: number;
        gain: number;
        attackSec: number;
      };
      releaseZip: CeremonyGlideNoteSpec;
    };
    absorb: {
      sample: string;
      sampleVol: number;
      duck: CeremonyDuckSpec;
      reverbRouted: boolean;
      vortexSwell: {
        waveform: OscillatorType;
        startHz: number;
        midHz: number;
        endHz: number;
        durSec: number;
        gain: number;
        attackSec: number;
        harmonicRatio: number;
        harmonicGain: number;
        harmonicDelaySec: number;
        airStartHz: number;
        airPeakHz: number;
        airEndHz: number;
        airQ: number;
        airDurSec: number;
        airGain: number;
        airAttackSec: number;
      };
    };
    bounce: {
      reverbRouted: boolean;
      steps: readonly [CeremonyBounceStepSpec, CeremonyBounceStepSpec, CeremonyBounceStepSpec];
    };
    wiggle: {
      sample: string;
      sampleVol: number;
      duck: CeremonyDuckSpec;
      reverbRouted: boolean;
      steps: readonly [CeremonyWiggleStepSpec, CeremonyWiggleStepSpec, CeremonyWiggleStepSpec];
    };
    click: {
      duck: CeremonyDuckSpec;
      reverbRouted: boolean;
      latch1: {
        waveform: OscillatorType;
        startHz: number;
        endHz: number;
        durSec: number;
        gain: number;
        attackSec: number;
      };
      latch2: {
        delaySec: number;
        waveform: OscillatorType;
        startHz: number;
        endHz: number;
        filterHz: number;
        filterQ: number;
        durSec: number;
        gain: number;
        attackSec: number;
      };
      latchSnapNoise: {
        delaySec: number;
        startHz: number;
        endHz: number;
        q: number;
        durSec: number;
        gain: number;
      };
      latchThump: {
        delaySec: number;
        startHz: number;
        endHz: number;
        durSec: number;
        gain: number;
      };
      lockTriadNotes: readonly CeremonyChimeNoteSpec[];
    };
    catch_fanfare: {
      sample: string;
      sampleVol: number;
      duck: CeremonyDuckSpec;
      reverbRouted: boolean;
      overtoneNotes: readonly CeremonyChimeNoteSpec[];
    };
    breakout: {
      sample: string;
      sampleVol: number;
      duck: CeremonyDuckSpec;
      reverbRouted: boolean;
      shellCrackNoise: {
        startHz: number;
        endHz: number;
        q: number;
        durSec: number;
        gain: number;
        attackSec: number;
      };
      shellPopTone: {
        waveform: OscillatorType;
        startHz: number;
        endHz: number;
        durSec: number;
        gain: number;
        attackSec: number;
      };
      bassPush: {
        startHz: number;
        endHz: number;
        durSec: number;
        gain: number;
        attackSec: number;
      };
    };
  };
  ko: {
    stagger: {
      duck: CeremonyDuckSpec;
      reverbRouted: boolean;
      heavyPitchScale: number;
      sighNotes: readonly [CeremonyGlideNoteSpec, CeremonyGlideNoteSpec];
      warmUnderlay: CeremonyGlideNoteSpec;
    };
    thud: {
      duck: CeremonyDuckSpec;
      reverbRouted: boolean;
      normal: CeremonyKoThudLayerSpec;
      heavy: CeremonyKoThudLayerSpec;
    };
    recall: {
      duck: CeremonyDuckSpec;
      reverbRouted: boolean;
      arpeggioNotes: readonly CeremonyChimeNoteSpec[];
      shimmerTailNoise: {
        startHz: number;
        endHz: number;
        q: number;
        durSec: number;
        gain: number;
        attackSec: number;
      };
    };
  };
  victory: {
    cheer_hop: {
      reverbRouted: boolean;
      hopChirp: CeremonyGlideNoteSpec;
      hopHarmonic: CeremonyGlideNoteSpec;
    };
    sparkle: {
      reverbRouted: boolean;
      glintNotes: readonly CeremonyChimeNoteSpec[];
      twinkleAir: {
        startHz: number;
        endHz: number;
        q: number;
        durSec: number;
        gain: number;
        attackSec: number;
      };
    };
    victory_fanfare: {
      sample: string;
      sampleVol: number;
      duck: CeremonyDuckSpec;
      reverbRouted: boolean;
      overtoneNotes: readonly CeremonyChimeNoteSpec[];
    };
  };
}

/**
 * Structured acoustic profiles for Capture Orb, KO Faint, and Victory Celebration ceremonies.
 * All layers route through the SFX punch stage + parallel high-passed biome ReverbZone send bus
 * so low-end sub weight stays tight while chimes, metallic rings, and air trails bloom naturally.
 */
export const CEREMONY_AUDIO_PROFILES: CeremonyAudioProfiles = {
  captureOrb: {
    throw: {
      sample: "orb-throw",
      sampleVol: 0.68,
      sampleRateJitter: 0.05,
      reverbRouted: true,
      whooshSynth: {
        startHz: 720,
        peakHz: 3400,
        endHz: 1150,
        q: 2.1,
        durSec: 0.145,
        gain: 0.18,
        attackSec: 0.022,
      },
      releaseZip: {
        waveform: "triangle",
        startHz: 540,
        midHz: 980,
        endHz: 420,
        delaySec: 0,
        durSec: 0.09,
        gain: 0.085,
        attackSec: 0.008,
      },
    },
    absorb: {
      sample: "orb-absorb",
      sampleVol: 0.78,
      duck: { holdSec: 1.1, duckLevel: 0.28, releaseSec: 0.7 },
      reverbRouted: true,
      vortexSwell: {
        waveform: "triangle",
        startHz: 260,
        midHz: 620,
        endHz: 1046.5,
        durSec: 0.34,
        gain: 0.14,
        attackSec: 0.045,
        harmonicRatio: 1.5,
        harmonicGain: 0.095,
        harmonicDelaySec: 0.02,
        airStartHz: 640,
        airPeakHz: 2850,
        airEndHz: 4200,
        airQ: 2.4,
        airDurSec: 0.28,
        airGain: 0.11,
        airAttackSec: 0.05,
      },
    },
    bounce: {
      reverbRouted: true,
      steps: [
        {
          bounceIndex: 1,
          knockStartHz: 440,
          knockEndHz: 185,
          knockDurSec: 0.082,
          knockGain: 0.24,
          ringHz: 1320,
          ringEndHz: 1140,
          ringDurSec: 0.115,
          ringGain: 0.11,
          subStartHz: 124,
          subEndHz: 54,
          subDurSec: 0.095,
          subGain: 0.26,
          clickFreqHz: 2800,
          clickEndHz: 1200,
          clickQ: 2.2,
          clickDurSec: 0.024,
          clickGain: 0.18,
        },
        {
          bounceIndex: 2,
          knockStartHz: 375,
          knockEndHz: 162,
          knockDurSec: 0.070,
          knockGain: 0.18,
          ringHz: 1140,
          ringEndHz: 990,
          ringDurSec: 0.095,
          ringGain: 0.08,
          subStartHz: 108,
          subEndHz: 49,
          subDurSec: 0.080,
          subGain: 0.19,
          clickFreqHz: 2450,
          clickEndHz: 1050,
          clickQ: 2.3,
          clickDurSec: 0.020,
          clickGain: 0.13,
        },
        {
          bounceIndex: 3,
          knockStartHz: 318,
          knockEndHz: 142,
          knockDurSec: 0.058,
          knockGain: 0.12,
          ringHz: 980,
          ringEndHz: 860,
          ringDurSec: 0.078,
          ringGain: 0.055,
          subStartHz: 94,
          subEndHz: 45,
          subDurSec: 0.064,
          subGain: 0.12,
          clickFreqHz: 2100,
          clickEndHz: 920,
          clickQ: 2.4,
          clickDurSec: 0.018,
          clickGain: 0.085,
        },
      ],
    },
    wiggle: {
      sample: "orb-wiggle",
      sampleVol: 0.62,
      duck: { holdSec: 0.5, duckLevel: 0.38, releaseSec: 0.45 },
      reverbRouted: true,
      steps: [
        {
          step: 1,
          sampleRate: 1.01,
          baseFreqHz: 220,
          wubStartRatio: 0.84,
          wubEndRatio: 1.24,
          wubDurSec: 0.16,
          wubGain: 0.17,
          tockDelaySec: 0.165,
          tockStartRatio: 2.08,
          tockEndRatio: 1.12,
          tockDurSec: 0.085,
          tockGain: 0.21,
          tockTransientHz: 2400,
          tockTransientQ: 3.0,
          tockTransientDurSec: 0.018,
          tockTransientGain: 0.11,
        },
        {
          step: 2,
          sampleRate: 1.1,
          baseFreqHz: 256,
          wubStartRatio: 0.84,
          wubEndRatio: 1.25,
          wubDurSec: 0.16,
          wubGain: 0.185,
          tockDelaySec: 0.165,
          tockStartRatio: 2.1,
          tockEndRatio: 1.14,
          tockDurSec: 0.085,
          tockGain: 0.225,
          tockTransientHz: 2800,
          tockTransientQ: 3.0,
          tockTransientDurSec: 0.018,
          tockTransientGain: 0.125,
        },
        {
          step: 3,
          sampleRate: 1.19,
          baseFreqHz: 298,
          wubStartRatio: 0.84,
          wubEndRatio: 1.28,
          wubDurSec: 0.165,
          wubGain: 0.2,
          tockDelaySec: 0.165,
          tockStartRatio: 2.12,
          tockEndRatio: 1.16,
          tockDurSec: 0.09,
          tockGain: 0.24,
          tockTransientHz: 3250,
          tockTransientQ: 3.1,
          tockTransientDurSec: 0.02,
          tockTransientGain: 0.14,
          shimmerNotes: [
            {
              freqHz: 987.77,
              endFreqHz: 1005,
              delaySec: 0.19,
              durSec: 0.22,
              gain: 0.095,
              waveform: "sine",
            },
            {
              freqHz: 1318.51,
              endFreqHz: 1342,
              delaySec: 0.265,
              durSec: 0.26,
              gain: 0.085,
              waveform: "sine",
            },
          ],
        },
      ],
    },
    click: {
      duck: { holdSec: 0.65, duckLevel: 0.25, releaseSec: 0.5 },
      reverbRouted: true,
      latch1: {
        waveform: "triangle",
        startHz: 1820,
        endHz: 1180,
        durSec: 0.034,
        gain: 0.26,
        attackSec: 0.002,
      },
      latch2: {
        delaySec: 0.036,
        waveform: "square",
        startHz: 2620,
        endHz: 1860,
        filterHz: 2750,
        filterQ: 2.5,
        durSec: 0.048,
        gain: 0.28,
        attackSec: 0.002,
      },
      latchSnapNoise: {
        delaySec: 0.036,
        startHz: 4200,
        endHz: 1900,
        q: 2.6,
        durSec: 0.02,
        gain: 0.2,
      },
      latchThump: {
        delaySec: 0.036,
        startHz: 148,
        endHz: 62,
        durSec: 0.068,
        gain: 0.24,
      },
      lockTriadNotes: [
        { freqHz: 1046.5, delaySec: 0.072, durSec: 0.28, gain: 0.13, waveform: "sine" },
        { freqHz: 1318.51, delaySec: 0.118, durSec: 0.30, gain: 0.135, waveform: "sine" },
        { freqHz: 1567.98, delaySec: 0.168, durSec: 0.34, gain: 0.125, waveform: "triangle" },
      ],
    },
    catch_fanfare: {
      sample: "orb-catch",
      sampleVol: 0.88,
      duck: { holdSec: 1.15, duckLevel: 0.26, releaseSec: 0.78 },
      reverbRouted: true,
      overtoneNotes: [
        { freqHz: 1046.5, delaySec: 0.05, durSec: 0.34, gain: 0.072, waveform: "sine" },
        { freqHz: 1318.51, delaySec: 0.17, durSec: 0.36, gain: 0.076, waveform: "sine" },
        { freqHz: 1567.98, delaySec: 0.29, durSec: 0.42, gain: 0.078, waveform: "sine" },
        { freqHz: 2093.0, delaySec: 0.42, durSec: 0.50, gain: 0.065, waveform: "sine" },
      ],
    },
    breakout: {
      sample: "orb-breakout",
      sampleVol: 0.82,
      duck: { holdSec: 0.65, duckLevel: 0.34, releaseSec: 0.55 },
      reverbRouted: true,
      shellCrackNoise: {
        startHz: 3900,
        endHz: 1450,
        q: 2.1,
        durSec: 0.042,
        gain: 0.36,
        attackSec: 0.0015,
      },
      shellPopTone: {
        waveform: "triangle",
        startHz: 1480,
        endHz: 520,
        durSec: 0.055,
        gain: 0.22,
        attackSec: 0.002,
      },
      bassPush: {
        startHz: 142,
        endHz: 46,
        durSec: 0.165,
        gain: 0.44,
        attackSec: 0.002,
      },
    },
  },
  ko: {
    stagger: {
      duck: { holdSec: 0.45, duckLevel: 0.44, releaseSec: 0.45 },
      reverbRouted: true,
      heavyPitchScale: 0.88,
      sighNotes: [
        {
          waveform: "triangle",
          startHz: 392.0,
          endHz: 329.63,
          delaySec: 0,
          durSec: 0.19,
          gain: 0.145,
          attackSec: 0.018,
        },
        {
          waveform: "sine",
          startHz: 293.66,
          endHz: 261.63,
          delaySec: 0.175,
          durSec: 0.28,
          gain: 0.155,
          attackSec: 0.02,
        },
      ],
      warmUnderlay: {
        waveform: "sine",
        startHz: 196.0,
        endHz: 164.81,
        delaySec: 0.01,
        durSec: 0.24,
        gain: 0.075,
        attackSec: 0.022,
      },
    },
    thud: {
      duck: { holdSec: 0.65, duckLevel: 0.36, releaseSec: 0.6 },
      reverbRouted: true,
      normal: {
        subStartHz: 104,
        subEndHz: 42,
        subDurSec: 0.185,
        subGain: 0.38,
        bodyStartHz: 168,
        bodyEndHz: 74,
        bodyDurSec: 0.11,
        bodyGain: 0.15,
        brushStartHz: 1150,
        brushEndHz: 340,
        brushQ: 0.85,
        brushDurSec: 0.175,
        brushGain: 0.2,
      },
      heavy: {
        subStartHz: 88,
        subEndHz: 34,
        subDurSec: 0.24,
        subGain: 0.5,
        bodyStartHz: 142,
        bodyEndHz: 60,
        bodyDurSec: 0.145,
        bodyGain: 0.2,
        brushStartHz: 980,
        brushEndHz: 290,
        brushQ: 0.8,
        brushDurSec: 0.22,
        brushGain: 0.26,
      },
    },
    recall: {
      duck: { holdSec: 0.6, duckLevel: 0.4, releaseSec: 0.55 },
      reverbRouted: true,
      arpeggioNotes: [
        { freqHz: 523.25, delaySec: 0, durSec: 0.24, gain: 0.115, waveform: "sine" },
        { freqHz: 659.25, delaySec: 0.065, durSec: 0.25, gain: 0.12, waveform: "sine" },
        { freqHz: 783.99, delaySec: 0.13, durSec: 0.28, gain: 0.125, waveform: "sine" },
        { freqHz: 1046.5, delaySec: 0.2, durSec: 0.38, gain: 0.135, waveform: "triangle" },
      ],
      shimmerTailNoise: {
        startHz: 3600,
        endHz: 6200,
        q: 2.2,
        durSec: 0.24,
        gain: 0.055,
        attackSec: 0.045,
      },
    },
  },
  victory: {
    cheer_hop: {
      reverbRouted: true,
      hopChirp: {
        waveform: "triangle",
        startHz: 440,
        endHz: 659.25,
        delaySec: 0,
        durSec: 0.095,
        gain: 0.088,
        attackSec: 0.008,
      },
      hopHarmonic: {
        waveform: "sine",
        startHz: 880,
        endHz: 1318.51,
        delaySec: 0.012,
        durSec: 0.09,
        gain: 0.048,
        attackSec: 0.01,
      },
    },
    sparkle: {
      reverbRouted: true,
      glintNotes: [
        { freqHz: 1046.5, delaySec: 0.015, durSec: 0.24, gain: 0.095, waveform: "sine" },
        { freqHz: 1318.51, delaySec: 0.068, durSec: 0.26, gain: 0.09, waveform: "sine" },
        { freqHz: 1567.98, delaySec: 0.122, durSec: 0.29, gain: 0.085, waveform: "sine" },
        { freqHz: 2093.0, delaySec: 0.175, durSec: 0.34, gain: 0.072, waveform: "triangle" },
      ],
      twinkleAir: {
        startHz: 4800,
        endHz: 7600,
        q: 2.6,
        durSec: 0.14,
        gain: 0.04,
        attackSec: 0.02,
      },
    },
    victory_fanfare: {
      sample: "victory",
      sampleVol: 0.85,
      duck: { holdSec: 1.15, duckLevel: 0.26, releaseSec: 0.78 },
      reverbRouted: true,
      overtoneNotes: [
        { freqHz: 783.99, delaySec: 0.04, durSec: 0.36, gain: 0.068, waveform: "sine" },
        { freqHz: 1046.5, delaySec: 0.16, durSec: 0.38, gain: 0.075, waveform: "sine" },
        { freqHz: 1318.51, delaySec: 0.29, durSec: 0.44, gain: 0.078, waveform: "sine" },
        { freqHz: 1567.98, delaySec: 0.42, durSec: 0.52, gain: 0.07, waveform: "sine" },
      ],
    },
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

function scheduleCeremonyChimeNotes(
  ctx: BaseAudioContext,
  dest: AudioNode,
  startTime: number,
  notes: readonly CeremonyChimeNoteSpec[],
  gainScale = 1.0,
) {
  const baseTime = Number.isFinite(startTime) ? Math.max(0, startTime) : 0;
  const scale = Number.isFinite(gainScale) ? Math.max(0.15, Math.min(2.0, gainScale)) : 1.0;
  const maxFreq = Math.min(18000, (ctx.sampleRate || 44100) * 0.45);
  for (const n of notes) {
    const gPeak = Math.max(0.001, n.gain * scale);
    if (!Number.isFinite(gPeak) || gPeak <= 0.001) continue;
    const t0 = baseTime + (Number.isFinite(n.delaySec) ? Math.max(0, n.delaySec) : 0);
    const dur = Math.max(0.02, Number.isFinite(n.durSec) ? n.durSec : 0.22);
    const fStart = Math.max(40, Math.min(maxFreq, Number.isFinite(n.freqHz) ? n.freqHz : 880));
    const fEnd =
      n.endFreqHz !== undefined && Number.isFinite(n.endFreqHz)
        ? Math.max(40, Math.min(maxFreq, n.endFreqHz))
        : fStart * 0.996;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = n.waveform;
    osc.frequency.setValueAtTime(fStart, t0);
    if (Math.abs(fEnd - fStart) > 0.01) {
      osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
    }
    const attack = Math.min(dur * 0.22, 0.012);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gPeak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(dest);
    safeDisconnectOnEnd(osc, [g]);
    osc.start(t0);
    osc.stop(t0 + dur + 0.016);
  }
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
    punchShaper.curve = createSoftClipCurve(1.08);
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
 * Shared ranged/elemental cue scheduler used identically by both live SoundEngine playback
 * and deterministic OfflineAudioContext ranged showcase rendering.
 */
function scheduleRangedCueOnGraph(
  ctx: BaseAudioContext,
  dest: AudioNode,
  buffers: Map<string, AudioBuffer>,
  kind: RangedSpellKind,
  phase: RangedAudioPhase,
  startTime: number,
  opts?: RangedCueOptions,
  deterministic = false,
) {
  const profile = RANGED_AUDIO_PROFILES[kind] ?? RANGED_AUDIO_PROFILES.fireball;
  const t0 = Number.isFinite(startTime) ? Math.max(0, startTime) : 0;
  const beat: 1 | 2 | 3 = opts?.beat === 2 ? 2 : opts?.beat === 3 ? 3 : 1;
  const rawIntensity = opts?.intensity ?? 1.0;
  const intensity = Number.isFinite(rawIntensity) ? Math.max(0.35, Math.min(1.6, rawIntensity)) : 1.0;
  const superHit = Boolean(opts?.isCrit || opts?.effectiveness === "super");
  const heavy = Boolean(opts?.heavy || superHit);
  const resist = opts?.effectiveness === "resist";
  const effRate = resist ? 0.91 : superHit ? 1.03 : 1.0;
  const jitter = deterministic ? 0 : (Math.random() * 2 - 1) * 0.022;

  const playSpec = (spec: RangedPhaseSampleSpec, volMult = 1.0, rateMult = 1.0) => {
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
        t0 + Math.max(0, spec.secondaryDelaySec ?? 0),
        {
          vol: (spec.secondaryVol ?? 0.5) * volMult * intensity,
          rate: (spec.secondaryRate ?? 1.0) * rateMult + jitter * 0.5,
          filterFreq: spec.filterFreq,
        },
      );
    }
  };

  switch (phase) {
    case "charge": {
      playSpec(profile.charge, 1.0, 1.0);
      const c = profile.chargeSynth;
      schedulePitchDropOsc(ctx, dest, t0, {
        waveform: c.toneWaveform,
        startHz: c.toneStartHz,
        endHz: c.toneEndHz,
        durSec: c.toneDurSec,
        gain: c.toneGain * intensity,
        attackSec: Math.min(0.03, c.toneDurSec * 0.2),
      });
      if (c.harmonicRatio && c.harmonicGain) {
        schedulePitchDropOsc(ctx, dest, t0 + 0.008, {
          waveform: "sine",
          startHz: c.toneStartHz * c.harmonicRatio,
          endHz: c.toneEndHz * c.harmonicRatio,
          durSec: c.toneDurSec * 0.95,
          gain: c.harmonicGain * intensity,
          attackSec: Math.min(0.03, c.toneDurSec * 0.22),
        });
      }
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: c.noiseStartHz,
        endHz: c.noiseEndHz,
        q: c.noiseQ,
        durSec: c.noiseDurSec,
        gain: c.noiseGain * intensity,
        attackSec: Math.min(0.035, c.noiseDurSec * 0.25),
        filterType: c.noiseFilterType ?? "bandpass",
        offsetSec: 0.09,
      });
      break;
    }

    case "release": {
      const releaseBeatScale = 1 + (beat - 1) * 0.06;
      playSpec(profile.release, heavy ? 1.06 : 1.0, releaseBeatScale);
      const r = profile.releaseSynth;
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: r.whooshStartHz * releaseBeatScale,
        peakHz: r.whooshPeakHz * releaseBeatScale,
        endHz: r.whooshEndHz * releaseBeatScale,
        q: r.whooshQ,
        durSec: r.whooshDurSec,
        gain: r.whooshGain * intensity,
        attackSec: Math.min(0.035, r.whooshDurSec * 0.18),
        offsetSec: 0.23,
      });
      if (r.launchTone) {
        const lt = r.launchTone;
        schedulePitchDropOsc(ctx, dest, t0, {
          waveform: lt.waveform,
          startHz: lt.startHz * releaseBeatScale,
          midHz: lt.midHz ? lt.midHz * releaseBeatScale : undefined,
          endHz: lt.endHz * releaseBeatScale,
          durSec: lt.durSec,
          gain: lt.gain * intensity,
          attackSec: 0.004,
        });
      }
      if (r.subThump) {
        const st = r.subThump;
        schedulePitchDropOsc(ctx, dest, t0, {
          waveform: "sine",
          startHz: st.startHz,
          endHz: st.endHz,
          durSec: st.durSec,
          gain: st.gain * (heavy ? 1.12 : 1.0) * intensity,
          attackSec: 0.002,
        });
      }
      break;
    }

    case "volley": {
      const v = profile.volleySynth;
      const volleyPitch = 1 + (beat - 1) * v.beatPitchStep;
      const volScale = resist ? 0.84 : 0.94 + (beat - 1) * 0.08;
      playSpec(profile.volley, volScale, volleyPitch * effRate);
      schedulePitchDropOsc(ctx, dest, t0, {
        waveform: v.toneWaveform,
        startHz: v.startHz * volleyPitch * effRate,
        endHz: v.endHz * volleyPitch * effRate,
        durSec: v.durSec,
        gain: v.gain * volScale * intensity,
        attackSec: 0.003,
      });
      if (v.harmonicRatio && v.harmonicGain) {
        schedulePitchDropOsc(ctx, dest, t0 + 0.004, {
          waveform: "sine",
          startHz: v.startHz * v.harmonicRatio * volleyPitch * effRate,
          endHz: v.endHz * v.harmonicRatio * volleyPitch * effRate,
          durSec: v.durSec * 1.05,
          gain: v.harmonicGain * volScale * intensity,
          attackSec: 0.004,
        });
      }
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: v.burstFreqHz * volleyPitch,
        endHz: v.burstFreqHz * 0.52 * volleyPitch,
        q: v.burstQ,
        durSec: v.burstDurSec,
        gain: v.burstGain * volScale * intensity,
        attackSec: 0.002,
        offsetSec: 0.17 * beat,
      });
      break;
    }

    case "sustain": {
      const s = profile.sustainSynth;
      const beatShift = 1 + (beat - 1) * 0.04;
      playSpec(profile.sustain, heavy ? 1.06 : 1.0, beatShift);
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: s.noiseStartHz * beatShift,
        peakHz: s.noisePeakHz * beatShift,
        endHz: s.noiseEndHz * beatShift,
        q: s.noiseQ,
        durSec: s.noiseDurSec,
        gain: s.noiseGain * intensity,
        attackSec: Math.min(0.05, s.noiseDurSec * 0.2),
        offsetSec: 0.37,
      });
      schedulePitchDropOsc(ctx, dest, t0, {
        waveform: s.droneWaveform,
        startHz: s.droneStartHz * beatShift,
        endHz: s.droneEndHz * beatShift,
        durSec: s.droneDurSec,
        gain: s.droneGain * intensity,
        attackSec: Math.min(0.04, s.droneDurSec * 0.18),
      });
      if (s.overtoneRatio && s.overtoneGain) {
        schedulePitchDropOsc(ctx, dest, t0 + 0.01, {
          waveform: "sine",
          startHz: s.droneStartHz * s.overtoneRatio * beatShift,
          endHz: s.droneEndHz * s.overtoneRatio * beatShift,
          durSec: s.droneDurSec * 0.95,
          gain: s.overtoneGain * intensity,
          attackSec: Math.min(0.045, s.droneDurSec * 0.2),
        });
      }
      break;
    }

    case "impact": {
      const imp = profile.impactSynth;
      const impactVol = heavy ? 1.08 : resist ? 0.82 : 1.0;
      const beatScale = 1 + (beat - 1) * imp.beatPitchStep;
      const pitchMult = beatScale * effRate;
      playSpec(profile.impact, impactVol, pitchMult);

      // Tight sub-bass punch below the reverb send HPF
      schedulePitchDropOsc(ctx, dest, t0, {
        waveform: "sine",
        startHz: imp.subStartHz * (resist ? 0.92 : 1.0),
        endHz: imp.subEndHz * (heavy ? 0.92 : 1.0),
        durSec: imp.subDurSec * (heavy ? 1.14 : 1.0),
        gain: imp.subGain * (heavy ? 1.16 : resist ? 0.72 : 1.0) * intensity,
        attackSec: 0.002,
      });

      // Crisp high-definition elemental crack/shatter/splash transient
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: imp.crackFreqHz * pitchMult,
        endHz: imp.crackFreqHz * 0.46 * pitchMult,
        q: imp.crackQ,
        durSec: imp.crackDurSec,
        gain: imp.crackGain * (superHit ? 1.18 : resist ? 0.72 : 1.0) * intensity,
        attackSec: 0.0015,
        offsetSec: 0.43,
      });

      // Signature resonant elemental voice
      if (imp.signatureTone) {
        const sig = imp.signatureTone;
        schedulePitchDropOsc(ctx, dest, t0, {
          waveform: sig.waveform,
          startHz: sig.startHz * pitchMult,
          midHz: sig.midHz ? sig.midHz * pitchMult : undefined,
          endHz: sig.endHz * pitchMult,
          durSec: sig.durSec,
          gain: sig.gain * (superHit ? 1.16 : 1.0) * intensity,
          attackSec: 0.002,
        });
      }

      // Optional crystalline / celestial bell harmonic chord that blooms through biome reverb
      if (imp.bellHarmonicsHz && imp.bellHarmonicsHz.length > 0) {
        const bellGain = (imp.bellGain ?? 0.14) * (resist ? 0.75 : 1.0) * intensity;
        const bellDur = imp.bellDurSec ?? 0.28;
        for (let i = 0; i < imp.bellHarmonicsHz.length; i++) {
          const freq = imp.bellHarmonicsHz[i] * pitchMult;
          schedulePitchDropOsc(ctx, dest, t0 + i * 0.007, {
            waveform: "sine",
            startHz: freq,
            endHz: freq * 0.992,
            durSec: bellDur * (1 - i * 0.08),
            gain: bellGain * Math.pow(0.84, i),
            attackSec: 0.003,
          });
        }
      }

      // Optional staggered elemental scatter bursts (embers, shards, thunder claps, debris, foam)
      if (imp.scatterDelaysSec && imp.scatterDelaysSec.length > 0) {
        const baseFreq = imp.scatterFreqHz ?? imp.crackFreqHz * 0.85;
        const baseGain = (imp.scatterGain ?? 0.20) * intensity;
        for (let i = 0; i < imp.scatterDelaysSec.length; i++) {
          const delay = imp.scatterDelaysSec[i];
          scheduleNoiseBurst(ctx, dest, t0 + delay, {
            startHz: Math.max(240, baseFreq * (1 - i * 0.12)),
            endHz: Math.max(160, baseFreq * 0.35),
            q: 1.5,
            durSec: 0.055 + i * 0.016,
            gain: baseGain * Math.pow(0.78, i),
            attackSec: 0.002,
            offsetSec: 0.59 + i * 0.11,
          });
        }
      }

      if (heavy) {
        scheduleBufferOneShot(ctx, dest, buffers.get("crit-layer"), t0, {
          vol: (superHit ? 0.72 : 0.44) * intensity,
          rate: opts?.isCrit ? 1.05 : 0.96,
        });
      }
      break;
    }

    case "aftermath": {
      const af = profile.aftermathSynth;
      const tailVol = heavy ? 1.12 : resist ? 0.80 : 1.0;
      playSpec(profile.aftermath, tailVol, 1.0);
      scheduleNoiseBurst(ctx, dest, t0, {
        startHz: af.tailNoiseStartHz,
        endHz: af.tailNoiseEndHz,
        q: af.tailNoiseQ,
        durSec: af.tailNoiseDurSec,
        gain: af.tailNoiseGain * tailVol * intensity,
        attackSec: Math.min(0.04, af.tailNoiseDurSec * 0.14),
        offsetSec: 0.71,
      });
      if (af.tailTone) {
        const tt = af.tailTone;
        schedulePitchDropOsc(ctx, dest, t0, {
          waveform: tt.waveform,
          startHz: tt.startHz,
          endHz: tt.endHz,
          durSec: tt.durSec,
          gain: tt.gain * tailVol * intensity,
          attackSec: Math.min(0.03, tt.durSec * 0.12),
        });
      }
      break;
    }
  }
}

/**
 * Deterministic offline ranged showcase audio renderer using OfflineAudioContext.
 * Renders sample-accurate BEFORE (`legacyDry: true`) and AFTER (biome reverb-zone + punchy layered)
 * stereo 16-bit WAV buffers for all 18 ranged/elemental spells.
 */
export async function renderRangedShowcaseAudioWav(
  events: RangedShowcaseAudioEvent[],
  durationSec: number,
  opts?: ShowcaseAudioRenderOptions,
): Promise<ArrayBuffer> {
  const OfflineCtx =
    typeof window !== "undefined"
      ? window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext
      : undefined;
  const rawSampleRate = opts?.sampleRate ?? 44100;
  const sampleRate = Math.max(
    8000,
    Math.min(96000, Math.round(Number.isFinite(rawSampleRate) ? rawSampleRate : 44100)),
  );
  const safeDuration = Number.isFinite(durationSec) ? Math.max(0.1, durationSec) : 1.0;
  const totalFrames = Math.max(1, Math.ceil(safeDuration * sampleRate));

  if (!OfflineCtx) {
    return encodePcmToWav(new Float32Array(totalFrames), new Float32Array(totalFrames), sampleRate);
  }

  const offlineCtx = new OfflineCtx(2, totalFrames, sampleRate);
  const legacyDry = Boolean(opts?.legacyDry);
  const reverbZone: ReverbZone =
    opts?.reverbZone && opts.reverbZone in REVERB_ZONE_PROFILES ? opts.reverbZone : "meadow";

  const neededKeys = new Set<string>();
  for (const ev of events) {
    const profile = RANGED_AUDIO_PROFILES[ev.kind] ?? RANGED_AUDIO_PROFILES.fireball;
    if (legacyDry) {
      neededKeys.add(SPELL_CAST_KEY[profile.kind]);
      neededKeys.add(SPELL_IMPACT_KEY[profile.kind]);
      neededKeys.add("crit-layer");
    } else {
      const phaseSpec = profile[ev.phase];
      if (phaseSpec) {
        neededKeys.add(phaseSpec.sample);
        if (phaseSpec.secondarySample) neededKeys.add(phaseSpec.secondarySample);
      }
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
    compressor.threshold.value = -12;
    compressor.knee.value = 16;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;
    sfxBus.connect(compressor).connect(master).connect(offlineCtx.destination);
  } else {
    compressor.threshold.value = -10;
    compressor.knee.value = 12;
    compressor.ratio.value = 5.0;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.11;

    const punchShaper = offlineCtx.createWaveShaper();
    punchShaper.curve = createSoftClipCurve(1.08);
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
      const profile = RANGED_AUDIO_PROFILES[ev.kind] ?? RANGED_AUDIO_PROFILES.fireball;
      if (ev.phase === "release") {
        scheduleBufferOneShot(offlineCtx, sfxBus, decoded.get(SPELL_CAST_KEY[profile.kind]), ev.time, {
          vol: 0.76,
          rate: 1.0,
          filterFreq: 7200,
        });
      } else if (ev.phase === "impact") {
        const superHit = Boolean(ev.opts?.isCrit || ev.opts?.effectiveness === "super");
        const heavy = Boolean(ev.opts?.heavy || superHit);
        scheduleBufferOneShot(offlineCtx, sfxBus, decoded.get(SPELL_IMPACT_KEY[profile.kind]), ev.time, {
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
      scheduleRangedCueOnGraph(offlineCtx, sfxBus, decoded, ev.kind, ev.phase, ev.time, ev.opts, true);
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

      // Subtle transparent peak-rounding stage on the dry SFX path (linear at normal levels, rounds >0.85 peaks)
      this.sfxPunchShaper = this.ctx.createWaveShaper();
      this.sfxPunchShaper.curve = createSoftClipCurve(1.08);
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
      "orb-breakout",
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

  // ---- Multi-Phase Ranged / Elemental Combat Audio & Biome Reverb Layering ----

  playRangedCue(kind: RangedSpellKind, phase: RangedAudioPhase, opts?: RangedCueOptions) {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.groups.sfx ?? this.master;
    if (!ctx || !out) return;

    if (ctx.state !== "running" && typeof document !== "undefined" && !document.hidden) {
      void ctx.resume();
    }

    const profile = RANGED_AUDIO_PROFILES[kind] ?? RANGED_AUDIO_PROFILES.fireball;
    const superHit = Boolean(opts?.isCrit || opts?.effectiveness === "super");
    const heavy = Boolean(opts?.heavy || superHit);

    if (phase === "impact") {
      this.duckAmbience(0.85, heavy ? 0.22 : 0.36, 0.80);
    } else if (phase === "release" || phase === "sustain") {
      this.duckAmbience(0.50, 0.48, 0.58);
    } else if (phase === "volley") {
      this.duckAmbience(0.35, 0.48, 0.42);
    } else if (phase === "charge") {
      this.duckAmbience(0.30, 0.56, 0.40);
    }

    // Opportunistically warm any uncached sample keys for subsequent beats
    const spec = profile[phase];
    if (spec) {
      if (!this.buffers.has(spec.sample)) {
        void this.loadBuffer(spec.sample);
      }
      if (spec.secondarySample && !this.buffers.has(spec.secondarySample)) {
        void this.loadBuffer(spec.secondarySample);
      }
    }
    if (phase === "impact" && heavy && !this.buffers.has("crit-layer")) {
      void this.loadBuffer("crit-layer");
    }

    scheduleRangedCueOnGraph(ctx, out, this.buffers, kind, phase, ctx.currentTime, opts, false);
  }

  /**
   * Renders a deterministic, sample-accurate WAV track for offline ranged showcase capture.
   */
  renderRangedShowcaseAudioWav(
    events: RangedShowcaseAudioEvent[],
    durationSec: number,
    opts?: ShowcaseAudioRenderOptions,
  ): Promise<ArrayBuffer> {
    return renderRangedShowcaseAudioWav(events, durationSec, {
      reverbZone: opts?.reverbZone ?? this.reverbZone,
      legacyDry: opts?.legacyDry,
      sampleRate: opts?.sampleRate,
    });
  }

  static renderRangedShowcaseAudioWav(
    events: RangedShowcaseAudioEvent[],
    durationSec: number,
    opts?: ShowcaseAudioRenderOptions,
  ): Promise<ArrayBuffer> {
    return renderRangedShowcaseAudioWav(events, durationSec, opts);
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

  // ---- Capture Orb, KO Faint & Victory Ceremonies ----

  private prepareCeremonyGraph(): { ctx: AudioContext; out: AudioNode; now: number } | null {
    if (this.muted || this.disposed) return null;
    const ctx = this.ensureContext();
    const out = this.groups.sfx ?? this.master;
    if (!ctx || !out) return null;
    if (ctx.state !== "running" && typeof document !== "undefined" && !document.hidden) {
      void ctx.resume();
    }
    const now = Number.isFinite(ctx.currentTime) ? Math.max(0, ctx.currentTime) : 0;
    return { ctx, out, now };
  }

  playOrbThrow() {
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const p = CEREMONY_AUDIO_PROFILES.captureOrb.throw;
    this.playSample(p.sample, {
      group: "sfx",
      vol: p.sampleVol,
      rateJitter: p.sampleRateJitter,
    });

    // Crisp wrist-whip air whoosh + release zip layered cleanly through SFX punch + biome reverb
    const { ctx, out, now } = graph;
    const w = p.whooshSynth;
    scheduleNoiseBurst(ctx, out, now, {
      startHz: w.startHz,
      peakHz: w.peakHz,
      endHz: w.endHz,
      q: w.q,
      durSec: w.durSec,
      gain: w.gain,
      attackSec: w.attackSec,
      filterType: "bandpass",
      offsetSec: 0.13,
    });
    const z = p.releaseZip;
    schedulePitchDropOsc(ctx, out, now + z.delaySec, {
      waveform: z.waveform,
      startHz: z.startHz,
      midHz: z.midHz,
      endHz: z.endHz,
      durSec: z.durSec,
      gain: z.gain,
      attackSec: z.attackSec,
    });
  }

  playOrbAbsorb() {
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const p = CEREMONY_AUDIO_PROFILES.captureOrb.absorb;
    this.duckAmbience(p.duck.holdSec, p.duck.duckLevel, p.duck.releaseSec);
    this.playSample(p.sample, { group: "sfx", vol: p.sampleVol });

    // Brief rising harmonic vortex swell + swirling suction air through biome reverb
    const { ctx, out, now } = graph;
    const v = p.vortexSwell;
    schedulePitchDropOsc(ctx, out, now, {
      waveform: v.waveform,
      startHz: v.startHz,
      midHz: v.midHz,
      endHz: v.endHz,
      durSec: v.durSec,
      gain: v.gain,
      attackSec: v.attackSec,
    });
    schedulePitchDropOsc(ctx, out, now + v.harmonicDelaySec, {
      waveform: "sine",
      startHz: v.startHz * v.harmonicRatio,
      midHz: v.midHz * v.harmonicRatio,
      endHz: v.endHz * v.harmonicRatio,
      durSec: v.durSec * 0.94,
      gain: v.harmonicGain,
      attackSec: v.attackSec,
    });
    scheduleNoiseBurst(ctx, out, now, {
      startHz: v.airStartHz,
      peakHz: v.airPeakHz,
      endHz: v.airEndHz,
      q: v.airQ,
      durSec: v.airDurSec,
      gain: v.airGain,
      attackSec: v.airAttackSec,
      filterType: "bandpass",
      offsetSec: 0.29,
    });
  }

  /**
   * Crisp metallic-rubber Capture Orb ground bounce knock + subtle soft sub-thud
   * with descending pitch and volume across bounces 1 -> 2 -> 3, routed through SFX + biome reverb.
   */
  playOrbBounce(bounceIndex: 1 | 2 | 3) {
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const clamped = (
      Number.isFinite(bounceIndex) ? Math.max(1, Math.min(3, Math.round(bounceIndex))) : 1
    ) as 1 | 2 | 3;
    const step = CEREMONY_AUDIO_PROFILES.captureOrb.bounce.steps[clamped - 1];
    const { ctx, out, now } = graph;

    // 1. Tight soft sub-thud (below reverb HPF -> punch-shaped dry ground weight)
    schedulePitchDropOsc(ctx, out, now, {
      waveform: "sine",
      startHz: step.subStartHz,
      endHz: step.subEndHz,
      durSec: step.subDurSec,
      gain: step.subGain,
      attackSec: 0.002,
    });

    // 2. Crisp metallic-rubber knock body
    schedulePitchDropOsc(ctx, out, now, {
      waveform: "triangle",
      startHz: step.knockStartHz,
      endHz: step.knockEndHz,
      durSec: step.knockDurSec,
      gain: step.knockGain,
      attackSec: 0.002,
    });

    // 3. Subtle metallic shell ring overtone (catches active biome reverb)
    schedulePitchDropOsc(ctx, out, now + 0.003, {
      waveform: "sine",
      startHz: step.ringHz,
      endHz: step.ringEndHz,
      durSec: step.ringDurSec,
      gain: step.ringGain,
      attackSec: 0.002,
    });

    // 4. Micro ground-contact click transient
    scheduleNoiseBurst(ctx, out, now, {
      startHz: step.clickFreqHz,
      endHz: step.clickEndHz,
      q: step.clickQ,
      durSec: step.clickDurSec,
      gain: step.clickGain,
      attackSec: 0.0015,
      filterType: "bandpass",
      offsetSec: 0.17 * clamped,
    });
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
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const step = (Number.isFinite(index) ? Math.max(1, Math.min(3, Math.round(index))) : 1) as
      | 1
      | 2
      | 3;
    const p = CEREMONY_AUDIO_PROFILES.captureOrb.wiggle;
    const s = p.steps[step - 1];

    this.duckAmbience(p.duck.holdSec, p.duck.duckLevel, p.duck.releaseSec);
    this.playSample(p.sample, {
      group: "sfx",
      vol: p.sampleVol,
      rate: s.sampleRate,
    });

    // Crisp resonant "wub-tock" synth layer + transient snap + rising suspense shimmer on wiggle 3
    const { ctx, out, now } = graph;
    const baseFreq = s.baseFreqHz;

    // Syllable 1: resonant hollow "wub" swell
    schedulePitchDropOsc(ctx, out, now, {
      waveform: "triangle",
      startHz: baseFreq * s.wubStartRatio,
      endHz: baseFreq * s.wubEndRatio,
      durSec: s.wubDurSec,
      gain: s.wubGain,
      attackSec: 0.032,
    });

    // Syllable 2: clean metallic "tock" settle knock + sharp micro-click transient
    const tockStart = now + s.tockDelaySec;
    schedulePitchDropOsc(ctx, out, tockStart, {
      waveform: "sine",
      startHz: baseFreq * s.tockStartRatio,
      endHz: baseFreq * s.tockEndRatio,
      durSec: s.tockDurSec,
      gain: s.tockGain,
      attackSec: 0.004,
    });
    scheduleNoiseBurst(ctx, out, tockStart, {
      startHz: s.tockTransientHz,
      endHz: s.tockTransientHz * 0.52,
      q: s.tockTransientQ,
      durSec: s.tockTransientDurSec,
      gain: s.tockTransientGain,
      attackSec: 0.0015,
      filterType: "bandpass",
      offsetSec: 0.21 * step,
    });

    // Wiggle 3 rising suspense harmonic shimmer that blooms into the active biome reverb
    if (s.shimmerNotes && s.shimmerNotes.length > 0) {
      scheduleCeremonyChimeNotes(ctx, out, now, s.shimmerNotes, 1.0);
    }
  }

  playOrbClick() {
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const p = CEREMONY_AUDIO_PROFILES.captureOrb.click;
    this.duckAmbience(p.duck.holdSec, p.duck.duckLevel, p.duck.releaseSec);

    const { ctx, out, now } = graph;

    // 1. Crisp metallic latch transient #1 ("ka-")
    schedulePitchDropOsc(ctx, out, now, {
      waveform: p.latch1.waveform,
      startHz: p.latch1.startHz,
      endHz: p.latch1.endHz,
      durSec: p.latch1.durSec,
      gain: p.latch1.gain,
      attackSec: p.latch1.attackSec,
    });

    // 2. Punchy mechanical lock snap #2 ("-CLICK!") + tactile sub-weight thump + micro crack
    const snapTime = now + p.latch2.delaySec;
    const latch2 = ctx.createOscillator();
    const latch2Filter = ctx.createBiquadFilter();
    const latch2Gain = ctx.createGain();
    latch2.type = p.latch2.waveform;
    latch2Filter.type = "bandpass";
    latch2Filter.frequency.setValueAtTime(p.latch2.filterHz, snapTime);
    latch2Filter.Q.value = p.latch2.filterQ;
    latch2.frequency.setValueAtTime(p.latch2.startHz, snapTime);
    latch2.frequency.exponentialRampToValueAtTime(p.latch2.endHz, snapTime + p.latch2.durSec);
    latch2Gain.gain.setValueAtTime(0.0001, snapTime);
    latch2Gain.gain.exponentialRampToValueAtTime(p.latch2.gain, snapTime + p.latch2.attackSec);
    latch2Gain.gain.exponentialRampToValueAtTime(0.0001, snapTime + p.latch2.durSec + 0.008);
    latch2.connect(latch2Filter).connect(latch2Gain).connect(out);
    this.disconnectOnEnd(latch2, [latch2Filter, latch2Gain]);
    latch2.start(snapTime);
    latch2.stop(snapTime + p.latch2.durSec + 0.014);

    scheduleNoiseBurst(ctx, out, now + p.latchSnapNoise.delaySec, {
      startHz: p.latchSnapNoise.startHz,
      endHz: p.latchSnapNoise.endHz,
      q: p.latchSnapNoise.q,
      durSec: p.latchSnapNoise.durSec,
      gain: p.latchSnapNoise.gain,
      attackSec: 0.0015,
      filterType: "bandpass",
      offsetSec: 0.37,
    });

    schedulePitchDropOsc(ctx, out, now + p.latchThump.delaySec, {
      waveform: "sine",
      startHz: p.latchThump.startHz,
      endHz: p.latchThump.endHz,
      durSec: p.latchThump.durSec,
      gain: p.latchThump.gain,
      attackSec: 0.002,
    });

    // 3. Warm reverb-kissed crystalline lock triad as the capture stars burst
    scheduleCeremonyChimeNotes(ctx, out, now, p.lockTriadNotes, 1.0);
  }

  playCatchFanfare() {
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const p = CEREMONY_AUDIO_PROFILES.captureOrb.catch_fanfare;
    this.duckAmbience(p.duck.holdSec, p.duck.duckLevel, p.duck.releaseSec);
    this.playSample(p.sample, { group: "sfx", vol: p.sampleVol });

    // Subtle triumphant golden chime overtones blooming through biome reverb
    scheduleCeremonyChimeNotes(graph.ctx, graph.out, graph.now, p.overtoneNotes, 1.0);
  }

  playOrbBreakout() {
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const p = CEREMONY_AUDIO_PROFILES.captureOrb.breakout;
    this.duckAmbience(p.duck.holdSec, p.duck.duckLevel, p.duck.releaseSec);
    this.playSample(p.sample, { group: "sfx", vol: p.sampleVol });

    const { ctx, out, now } = graph;
    // 1. Crisp shell-pop transient crack
    scheduleNoiseBurst(ctx, out, now, {
      startHz: p.shellCrackNoise.startHz,
      endHz: p.shellCrackNoise.endHz,
      q: p.shellCrackNoise.q,
      durSec: p.shellCrackNoise.durSec,
      gain: p.shellCrackNoise.gain,
      attackSec: p.shellCrackNoise.attackSec,
      filterType: "bandpass",
      offsetSec: 0.41,
    });
    schedulePitchDropOsc(ctx, out, now, {
      waveform: p.shellPopTone.waveform,
      startHz: p.shellPopTone.startHz,
      endHz: p.shellPopTone.endHz,
      durSec: p.shellPopTone.durSec,
      gain: p.shellPopTone.gain,
      attackSec: p.shellPopTone.attackSec,
    });

    // 2. Warm bass push through the SFX soft-clip punch stage
    schedulePitchDropOsc(ctx, out, now, {
      waveform: "sine",
      startHz: p.bassPush.startHz,
      endHz: p.bassPush.endHz,
      durSec: p.bassPush.durSec,
      gain: p.bassPush.gain,
      attackSec: p.bassPush.attackSec,
    });
  }

  /**
   * Kid-friendly 3-phase KO faint ceremony audio routed through SFX punch + biome reverb:
   * - `"stagger"`: gentle descending 2-note sigh/wobble glide (warm triangle/sine)
   * - `"thud"`: soft ground collapse thud + muted grass/dirt brush scaled subtly by `opts.heavy`
   * - `"recall"`: graceful shimmering upward arpeggio chime as the fainted Wildling returns cleanly
   */
  playKoFaint(phase: KoCeremonyPhase, opts?: KoFaintOptions) {
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const { ctx, out, now } = graph;
    const heavy = Boolean(opts?.heavy);

    switch (phase) {
      case "stagger": {
        const p = CEREMONY_AUDIO_PROFILES.ko.stagger;
        this.duckAmbience(p.duck.holdSec, p.duck.duckLevel, p.duck.releaseSec);
        const pitchScale = heavy ? p.heavyPitchScale : 1.0;
        for (const n of p.sighNotes) {
          schedulePitchDropOsc(ctx, out, now + n.delaySec, {
            waveform: n.waveform,
            startHz: n.startHz * pitchScale,
            endHz: n.endHz * pitchScale,
            durSec: n.durSec,
            gain: n.gain,
            attackSec: n.attackSec,
          });
        }
        const u = p.warmUnderlay;
        schedulePitchDropOsc(ctx, out, now + u.delaySec, {
          waveform: u.waveform,
          startHz: u.startHz * pitchScale,
          endHz: u.endHz * pitchScale,
          durSec: u.durSec,
          gain: u.gain,
          attackSec: u.attackSec,
        });
        break;
      }

      case "thud": {
        const p = CEREMONY_AUDIO_PROFILES.ko.thud;
        this.duckAmbience(p.duck.holdSec, heavy ? 0.28 : p.duck.duckLevel, p.duck.releaseSec);
        const spec = heavy ? p.heavy : p.normal;

        // Tuned low-end sine drop (tight dry sub punch below reverb HPF)
        schedulePitchDropOsc(ctx, out, now, {
          waveform: "sine",
          startHz: spec.subStartHz,
          endHz: spec.subEndHz,
          durSec: spec.subDurSec,
          gain: spec.subGain,
          attackSec: 0.004,
        });

        // Soft warm collapse body cushion
        schedulePitchDropOsc(ctx, out, now + 0.004, {
          waveform: "triangle",
          startHz: spec.bodyStartHz,
          endHz: spec.bodyEndHz,
          durSec: spec.bodyDurSec,
          gain: spec.bodyGain,
          attackSec: 0.006,
        });

        // Muted grass/dirt brush noise tail routed cleanly into biome reverb
        scheduleNoiseBurst(ctx, out, now + 0.006, {
          startHz: spec.brushStartHz,
          endHz: spec.brushEndHz,
          q: spec.brushQ,
          durSec: spec.brushDurSec,
          gain: spec.brushGain,
          attackSec: 0.012,
          filterType: "lowpass",
          offsetSec: heavy ? 0.53 : 0.31,
        });
        break;
      }

      case "recall": {
        const p = CEREMONY_AUDIO_PROFILES.ko.recall;
        this.duckAmbience(p.duck.holdSec, p.duck.duckLevel, p.duck.releaseSec);
        scheduleCeremonyChimeNotes(ctx, out, now, p.arpeggioNotes, 1.0);
        const tail = p.shimmerTailNoise;
        scheduleNoiseBurst(ctx, out, now + 0.08, {
          startHz: tail.startHz,
          endHz: tail.endHz,
          q: tail.q,
          durSec: tail.durSec,
          gain: tail.gain,
          attackSec: tail.attackSec,
          filterType: "bandpass",
          offsetSec: 0.67,
        });
        break;
      }
    }
  }

  /**
   * Celebratory victory hop sparkle & triumphant warm harmonic glints (reverb-kissed!).
   */
  playVictorySparkle(intensity = 1.0) {
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const scale = Number.isFinite(intensity) ? Math.max(0.25, Math.min(1.5, intensity)) : 1.0;
    const { ctx, out, now } = graph;
    const hop = CEREMONY_AUDIO_PROFILES.victory.cheer_hop;
    const sp = CEREMONY_AUDIO_PROFILES.victory.sparkle;

    // 1. Light joyous celebratory hop lift chirp
    schedulePitchDropOsc(ctx, out, now + hop.hopChirp.delaySec, {
      waveform: hop.hopChirp.waveform,
      startHz: hop.hopChirp.startHz,
      endHz: hop.hopChirp.endHz,
      durSec: hop.hopChirp.durSec,
      gain: hop.hopChirp.gain * scale,
      attackSec: hop.hopChirp.attackSec,
    });
    schedulePitchDropOsc(ctx, out, now + hop.hopHarmonic.delaySec, {
      waveform: hop.hopHarmonic.waveform,
      startHz: hop.hopHarmonic.startHz,
      endHz: hop.hopHarmonic.endHz,
      durSec: hop.hopHarmonic.durSec,
      gain: hop.hopHarmonic.gain * scale,
      attackSec: hop.hopHarmonic.attackSec,
    });

    // 2. Reverb-kissed warm harmonic sparkle glints + airy twinkle
    scheduleCeremonyChimeNotes(ctx, out, now, sp.glintNotes, scale);
    scheduleNoiseBurst(ctx, out, now + 0.04, {
      startHz: sp.twinkleAir.startHz,
      endHz: sp.twinkleAir.endHz,
      q: sp.twinkleAir.q,
      durSec: sp.twinkleAir.durSec,
      gain: sp.twinkleAir.gain * scale,
      attackSec: sp.twinkleAir.attackSec,
      filterType: "bandpass",
      offsetSec: 0.79,
    });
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
    const graph = this.prepareCeremonyGraph();
    if (!graph) return;
    const p = CEREMONY_AUDIO_PROFILES.victory.victory_fanfare;
    this.duckAmbience(p.duck.holdSec, p.duck.duckLevel, p.duck.releaseSec);
    this.playSample(p.sample, { group: "sfx", vol: p.sampleVol });

    // Subtle triumphant golden chime overtones blooming cleanly through biome reverb
    scheduleCeremonyChimeNotes(graph.ctx, graph.out, graph.now, p.overtoneNotes, 1.0);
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
