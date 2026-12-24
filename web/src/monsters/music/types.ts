export type MusicZone =
  | "town"
  | "valley"
  | "town_coast"
  | "coast"
  | "town_canopy"
  | "canopy"
  | "town_cinder"
  | "cinder"
  | "town_frost"
  | "frost"
  | "town_citadel"
  | "citadel"
  | "battle"
  | "victory"
  | "none";

export type PlayableMusicZone = Exclude<MusicZone, "none">;

// Bass, alternate bass, then four notes voiced for the right hand.
// Rich diatonic, modal (Dorian/Mixolydian/Lydian), slash, and 7th voicings across keys
// so every Wildreach town & biome can live in its own harmonic world.
export const CHORDS = {
  // Core G / C / F / D minor palette (Zones 1, 2, Battle, Victory)
  G:      [43, 50, 59, 62, 67, 69],
  "D/F#": [42, 45, 57, 62, 66, 69],
  Em:     [40, 47, 59, 64, 67, 71],
  Em7:    [40, 47, 59, 62, 67, 71],
  Bm:     [47, 42, 59, 62, 66, 69],
  Bm7:    [47, 42, 57, 62, 66, 69],
  C:      [36, 43, 60, 64, 67, 72],
  Cmaj7:  [36, 43, 59, 64, 67, 71],
  "G/B":  [47, 50, 59, 62, 67, 71],
  Am:     [45, 40, 60, 64, 69, 72],
  Am7:    [45, 40, 60, 64, 67, 72],
  D7:     [38, 45, 60, 62, 66, 69],
  D:      [38, 45, 57, 62, 66, 69],
  Dsus4:  [38, 45, 57, 62, 67, 69],
  F:      [41, 48, 60, 65, 69, 72],
  Fmaj7:  [41, 48, 60, 64, 69, 72],
  "C/E":  [40, 43, 60, 64, 67, 72],
  Dm:     [38, 45, 57, 62, 65, 69],
  Dm7:    [38, 45, 60, 62, 65, 69],
  G7:     [43, 50, 59, 62, 65, 67],
  Bb:     [46, 41, 58, 62, 65, 70],
  Bbmaj7: [46, 41, 58, 62, 65, 69],
  Gm:     [43, 50, 58, 62, 67, 70],
  Gm7:    [43, 50, 58, 62, 65, 70],
  "F/A":  [45, 48, 60, 65, 69, 72],
  C7:     [36, 43, 58, 64, 67, 72],
  A7:     [45, 40, 61, 64, 67, 69],
  A:      [45, 40, 57, 61, 64, 69],

  // D / A / E major & E Dorian / F#m / C#m palette (Zones 2 Town, 3 Canopy, 4 Cindersteppe)
  "A/C#": [37, 45, 57, 61, 64, 69],
  E:      [40, 47, 56, 59, 64, 68],
  E7:     [40, 47, 56, 62, 64, 68],
  "E/G#": [44, 47, 59, 64, 68, 71],
  "F#m":  [42, 49, 57, 61, 66, 69],
  "F#m7": [42, 49, 57, 61, 64, 69],
  "C#m":  [37, 44, 56, 61, 64, 68],
  "C#m7": [37, 44, 59, 61, 64, 68],
  "G#m":  [44, 39, 59, 63, 68, 71],
  B:      [47, 42, 59, 63, 66, 71],
  B7:     [47, 42, 57, 63, 66, 71],
  "B/D#": [39, 47, 59, 63, 66, 71],
  Asus2:  [45, 40, 59, 64, 69, 71],
  Dmaj7:  [38, 45, 57, 61, 66, 69],
  "G/D":  [38, 43, 59, 62, 67, 71],

  // Bb / Eb / Ab / Cm / Fm palette (Zones 5 Frostspire & 6 Starfall Citadel)
  Eb:     [39, 46, 58, 63, 67, 70],
  Ebmaj7: [39, 46, 58, 62, 67, 70],
  "Eb/G": [43, 46, 58, 63, 67, 70],
  Ab:     [44, 39, 60, 63, 68, 72],
  Abmaj7: [44, 39, 60, 63, 67, 72],
  "Ab/C": [36, 44, 60, 63, 68, 72],
  Cm:     [36, 43, 60, 63, 67, 72],
  Cm7:    [36, 43, 58, 63, 67, 70],
  Fm:     [41, 48, 60, 65, 68, 72],
  Fm7:    [41, 48, 60, 63, 68, 72],
  "Bb/D": [38, 46, 58, 62, 65, 70],
  Bb7:    [46, 41, 56, 62, 65, 70],
  Db:     [37, 44, 61, 65, 68, 73],
  Dbmaj7: [37, 44, 60, 65, 68, 72],
  Eb7:    [39, 46, 58, 61, 67, 70],
  F7:     [41, 48, 60, 63, 65, 69],
  "G/B_min": [47, 43, 58, 62, 67, 70],
  "Cm/Bb": [46, 43, 60, 63, 67, 72],
  "Fm/Ab": [44, 41, 60, 65, 68, 72],
  "D/A":   [45, 38, 57, 62, 66, 69],
} as const;

export type ChordName = keyof typeof CHORDS;

export type Note = [step: number, midi: number, length: number, velocity?: number];
export type Bar = [chord: ChordName, melody: Note[], answer?: Note[]];

// Harmonics start at the fundamental. Cutoffs are multiples of the played pitch.
export interface Voice {
  harmonics: number[];
  level: number;
  pan: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  bright: number;
  warm: number;
  cents?: number;
  vibrato?: number;
}

export const VOICES: Record<
  | "flute"
  | "reed"
  | "piano"
  | "harp"
  | "strings"
  | "mallet"
  | "brass"
  | "bass"
  | "celesta"
  | "lute",
  Voice
> = {
  flute: {
    harmonics: [1, 0.24, 0.12, 0.04, 0.045, 0.02], level: 0.19, pan: -0.08,
    attack: 0.044, decay: 0.17, sustain: 0.83, release: 0.16, bright: 4, warm: 2, vibrato: 12,
  },
  reed: {
    harmonics: [1, 0.43, 0.38, 0.16, 0.13, 0.08, 0.045], level: 0.21, pan: 0.09,
    attack: 0.027, decay: 0.15, sustain: 0.77, release: 0.13, bright: 6, warm: 2.8, cents: 3, vibrato: 8,
  },
  piano: {
    harmonics: [1, 0.48, 0.18, 0.08, 0.13, 0.04, 0.03, 0.025], level: 0.23, pan: 0.24,
    attack: 0.008, decay: 0.46, sustain: 0.17, release: 0.54, bright: 9, warm: 2.3, cents: 1.6,
  },
  harp: {
    harmonics: [1, 0.56, 0.34, 0.09, 0.19, 0.08, 0.06, 0.03, 0.045], level: 0.16, pan: -0.35,
    attack: 0.005, decay: 0.24, sustain: 0.08, release: 0.37, bright: 11, warm: 1.9,
  },
  strings: {
    harmonics: [1, 0.63, 0.39, 0.25, 0.21, 0.17, 0.09, 0.07], level: 0.2, pan: 0.31,
    attack: 0.18, decay: 0.35, sustain: 0.86, release: 0.41, bright: 6, warm: 3.4, cents: 5,
  },
  mallet: {
    harmonics: [1, 0.1, 0.05, 0.38, 0.03, 0.01, 0.06, 0.02, 0.08], level: 0.23, pan: 0.36,
    attack: 0.004, decay: 0.19, sustain: 0.04, release: 0.24, bright: 10, warm: 1.6,
  },
  brass: {
    harmonics: [1, 0.75, 0.46, 0.29, 0.12, 0.06, 0.04], level: 0.265, pan: -0.12,
    attack: 0.019, decay: 0.1, sustain: 0.73, release: 0.11, bright: 5.5, warm: 2.6, cents: 3.5, vibrato: 7,
  },
  bass: {
    harmonics: [1, 0.53, 0.27, 0.11, 0.08, 0.045, 0.025], level: 0.24, pan: 0,
    attack: 0.01, decay: 0.32, sustain: 0.29, release: 0.13, bright: 8, warm: 2.7,
  },
  // Crystalline bell-piano chime for Frostspire Peaks & Starfall Citadel shimmer
  celesta: {
    harmonics: [1, 0.08, 0.22, 0.04, 0.14, 0.02, 0.09, 0.04], level: 0.18, pan: -0.26,
    attack: 0.003, decay: 0.38, sustain: 0.05, release: 0.52, bright: 12, warm: 2.2, cents: 1.2,
  },
  // Warm acoustic nylon/lute pluck for Harbor, Canopy hearth, and Redrock frontier
  lute: {
    harmonics: [1, 0.62, 0.35, 0.22, 0.11, 0.07, 0.04], level: 0.21, pan: -0.22,
    attack: 0.006, decay: 0.28, sustain: 0.1, release: 0.29, bright: 8.5, warm: 2.1,
  },
};

export type Instrument = keyof typeof VOICES;
export type Drum = "kick" | "brush" | "shaker" | "rim" | "snare" | "hat" | "tom";

export interface StepNote {
  voice: Instrument;
  midi: number;
  length: number;
  velocity: number;
}

export interface StepHit {
  drum: Drum;
  velocity: number;
  rate: number;
}

export interface Step {
  seconds: number;
  notes: StepNote[];
  hits: StepHit[];
}

export interface BarContext {
  bar: number;
  totalBars: number;
  section: number;
  end: boolean;
  chordName: ChordName;
  bass: number;
  alternate: number;
  low: number;
  mid: number;
  high: number;
  top: number;
  melody: Note[];
  answer?: Note[];
  play: (voice: Instrument, step: number, midi: number, length: number, velocity?: number) => void;
  phrase: (voice: Instrument, line: Note[] | undefined, level?: number) => void;
  hit: (drum: Drum, step: number, velocity: number, rate?: number) => void;
}

export interface ZoneTrackDefinition {
  id: PlayableMusicZone;
  title: string;
  key: string;
  bpm: number;
  swing: number;
  loopStartStep?: number;
  bars: Bar[];
  steps: Step[];
}

export function buildSteps(
  bpm: number,
  swing: number,
  bars: Bar[],
  arrangeBar: (ctx: BarContext) => void,
): Step[] {
  const eighth = 30 / bpm;
  const steps = Array.from({ length: bars.length * 8 }, (_, i): Step => ({
    // Borrow time from the following offbeat and ease into each eight bar cadence.
    seconds: eighth * (1 + (i % 2 ? -swing : swing) + 0.014 * Math.cos((i * Math.PI) / 32)),
    notes: [],
    hits: [],
  }));

  bars.forEach(([chordName, melody, answer], bar) => {
    const start = bar * 8;
    const section = Math.floor(bar / 8);
    const end = bar % 8 === 7;
    const [bass, alternate, low, mid, high, top] = CHORDS[chordName];

    const play = (voice: Instrument, step: number, midi: number, length: number, velocity = 1) => {
      if (step < 0 || step > 7) return;
      const accent = step === 0 ? 1 : step % 2 ? 0.84 : 0.93;
      steps[start + step].notes.push({
        voice,
        midi,
        length: length * eighth,
        velocity: velocity * accent,
      });
    };

    const phrase = (voice: Instrument, line: Note[] | undefined, level = 1) => {
      for (const [step, midi, length, velocity = 1] of line ?? []) {
        play(voice, step, midi, length, level * velocity);
      }
    };

    const hit = (drum: Drum, step: number, velocity: number, rate = 1) => {
      if (step < 0 || step > 7) return;
      steps[start + step].hits.push({ drum, velocity, rate });
    };

    arrangeBar({
      bar,
      totalBars: bars.length,
      section,
      end,
      chordName,
      bass,
      alternate,
      low,
      mid,
      high,
      top,
      melody,
      answer,
      play,
      phrase,
      hit,
    });
  });

  return steps;
}
