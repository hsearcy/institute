export type MusicZone = "town" | "valley" | "coast" | "battle" | "none";

interface NoteEvent {
  /** Step index (in 8th notes: 8 steps per 4/4 bar) */
  step: number;
  /** MIDI note number (60 = C4) */
  midi: number;
  /** Duration in steps */
  len: number;
  /** Relative gain 0..1 */
  vel?: number;
}

interface TrackPattern {
  bpm: number;
  stepsPerBeat: number;
  totalSteps: number;
  leadWave: OscillatorType;
  leadVol: number;
  leadFilterHz: number;
  harmonyWave: OscillatorType;
  harmonyVol: number;
  counterWave: OscillatorType;
  counterVol: number;
  counterFilterHz: number;
  bassWave: OscillatorType;
  bassVol: number;
  percVol: number;
  lead: NoteEvent[];
  harmony: NoteEvent[];
  counter: NoteEvent[];
  bass: NoteEvent[];
  kickSteps: Set<number>;
  snareSteps: Set<number>;
  hatSteps: Set<number>;
}

interface IndexedTrack {
  pat: TrackPattern;
  leadByStep: Map<number, NoteEvent[]>;
  harmonyByStep: Map<number, NoteEvent[]>;
  counterByStep: Map<number, NoteEvent[]>;
  bassByStep: Map<number, NoteEvent[]>;
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Helper to build compact melodic phrases: [step, midi, len, vel?]
function notes(list: Array<[number, number, number, number?]>, offset = 0): NoteEvent[] {
  return list.map(([step, midi, len, vel]) => ({ step: step + offset, midi, len, vel }));
}

function concatNotes(...chunks: NoteEvent[][]): NoteEvent[] {
  return chunks.flat();
}

function repeatSteps(base: number[], barCount: number, barLen = 8, startStep = 0): number[] {
  const out: number[] = [];
  for (let b = 0; b < barCount; b++) {
    const off = startStep + b * barLen;
    for (const s of base) out.push(off + s);
  }
  return out;
}

function indexEvents(list: NoteEvent[]): Map<number, NoteEvent[]> {
  const map = new Map<number, NoteEvent[]>();
  for (const ev of list) {
    const arr = map.get(ev.step);
    if (arr) arr.push(ev);
    else map.set(ev.step, [ev]);
  }
  return map;
}

function indexTrack(pat: TrackPattern): IndexedTrack {
  return {
    pat,
    leadByStep: indexEvents(pat.lead),
    harmonyByStep: indexEvents(pat.harmony),
    counterByStep: indexEvents(pat.counter),
    bassByStep: indexEvents(pat.bass),
  };
}

// =========================================================================
// 1. BEACON TOWN — 32-bar pastoral Pallet/Twinleaf-style hometown suite
//    G major, 100 BPM, 256 eighth-note steps (~76.8s seamless loop!)
//    Form: A (0..63) -> A' (64..127) -> B Warm Lift (128..191) -> C Bridge & Resolve (192..255)
// =========================================================================
const TOWN_PATTERN: TrackPattern = {
  bpm: 100,
  stepsPerBeat: 2,
  totalSteps: 256,
  leadWave: "triangle",
  leadVol: 0.23,
  leadFilterHz: 2450,
  harmonyWave: "sine",
  harmonyVol: 0.105,
  counterWave: "sine",
  counterVol: 0.08,
  counterFilterHz: 3200,
  bassWave: "triangle",
  bassVol: 0.175,
  percVol: 0.0,
  lead: concatNotes(
    // --- Section A (Bars 1-8): Warm nostalgic hometown melody ---
    notes([
      [0, 79, 2], [2, 78, 1], [3, 76, 1], [4, 74, 3], [7, 71, 1],
      [8, 72, 2], [10, 74, 2], [12, 76, 3], [15, 74, 1],
      [16, 71, 2], [18, 74, 2], [20, 79, 3], [23, 76, 1],
      [24, 74, 2], [26, 72, 2], [28, 74, 4],
      [32, 76, 2], [34, 79, 2], [36, 81, 3], [39, 79, 1],
      [40, 78, 2], [42, 74, 2], [44, 76, 3], [47, 74, 1],
      [48, 72, 2], [50, 74, 2], [52, 76, 2], [54, 78, 2],
      [56, 79, 6], [62, 74, 2, 0.72],
    ], 0),
    // --- Section A' (Bars 9-16): Sweeter decorative variation ---
    notes([
      [0, 79, 2], [2, 81, 1], [3, 79, 1], [4, 78, 2], [6, 74, 2],
      [8, 76, 2], [10, 74, 1], [11, 72, 1], [12, 74, 3], [15, 71, 1],
      [16, 71, 2], [18, 76, 2], [20, 79, 2], [22, 83, 2],
      [24, 81, 3], [27, 79, 1], [28, 78, 4],
      [32, 76, 2], [34, 79, 1], [35, 81, 1], [36, 83, 3], [39, 81, 1],
      [40, 79, 2], [42, 76, 2], [44, 74, 2], [46, 71, 2],
      [48, 72, 2], [50, 76, 2], [52, 78, 2], [54, 81, 2],
      [56, 79, 6], [62, 76, 2, 0.72],
    ], 64),
    // --- Section B (Bars 17-24): Lyrical reflective sunlit-clouds lift (Em -> Bm -> C -> G -> Am -> D) ---
    notes([
      [0, 76, 3], [3, 74, 1], [4, 71, 2], [6, 74, 2],
      [8, 78, 3], [11, 76, 1], [12, 74, 4],
      [16, 72, 2], [18, 76, 2], [20, 79, 3], [23, 76, 1],
      [24, 74, 3], [27, 71, 1], [28, 67, 4],
      [32, 69, 2], [34, 72, 2], [36, 76, 3], [39, 74, 1],
      [40, 71, 2], [42, 74, 2], [44, 76, 4],
      [48, 77, 2], [50, 76, 2], [52, 74, 2], [54, 72, 2],
      [56, 74, 6], [62, 78, 2, 0.75],
    ], 128),
    // --- Section C (Bars 25-32): Soaring heartfelt resolution & peaceful return ---
    notes([
      [0, 81, 3], [3, 79, 1], [4, 76, 2], [6, 79, 2],
      [8, 78, 2], [10, 74, 2], [12, 71, 4],
      [16, 76, 2], [18, 79, 2], [20, 83, 3], [23, 81, 1],
      [24, 79, 2], [26, 76, 2], [28, 74, 4],
      [32, 72, 2], [34, 74, 2], [36, 76, 2], [38, 79, 2],
      [40, 78, 2], [42, 76, 2], [44, 74, 2], [46, 72, 2],
      [48, 71, 2], [50, 74, 2], [52, 76, 2], [54, 78, 2],
      [56, 79, 6], [62, 74, 2, 0.65],
    ], 192),
  ),
  harmony: concatNotes(
    // Bars 1-8: Flowing music-box harp
    notes([
      [0, 67, 2], [2, 71, 2], [4, 74, 2], [6, 71, 2],
      [8, 66, 2], [10, 69, 2], [12, 74, 2], [14, 69, 2],
      [16, 64, 2], [18, 67, 2], [20, 71, 2], [22, 67, 2],
      [24, 60, 2], [26, 64, 2], [28, 66, 2], [30, 69, 2],
      [32, 60, 2], [34, 64, 2], [36, 67, 2], [38, 64, 2],
      [40, 62, 2], [42, 67, 2], [44, 71, 2], [46, 67, 2],
      [48, 60, 2], [50, 64, 2], [52, 66, 2], [54, 69, 2],
      [56, 67, 2], [58, 71, 2], [60, 74, 4],
    ], 0),
    // Bars 9-16: Gentle arpeggio with warmer voicings
    notes([
      [0, 67, 2], [2, 71, 2], [4, 74, 2], [6, 71, 2],
      [8, 66, 2], [10, 69, 2], [12, 72, 2], [14, 69, 2],
      [16, 64, 2], [18, 67, 2], [20, 71, 2], [22, 74, 2],
      [24, 60, 2], [26, 64, 2], [28, 66, 2], [30, 72, 2],
      [32, 60, 2], [34, 64, 2], [36, 67, 2], [38, 71, 2],
      [40, 62, 2], [42, 67, 2], [44, 69, 2], [46, 67, 2],
      [48, 60, 2], [50, 64, 2], [52, 69, 2], [54, 72, 2],
      [56, 67, 2], [58, 71, 2], [60, 74, 4],
    ], 64),
    // Bars 17-24: Section B warm chord pulses
    notes([
      [0, 64, 2], [2, 67, 2], [4, 71, 2], [6, 67, 2],
      [8, 62, 2], [10, 66, 2], [12, 71, 2], [14, 66, 2],
      [16, 60, 2], [18, 64, 2], [20, 67, 2], [22, 64, 2],
      [24, 62, 2], [26, 67, 2], [28, 71, 2], [30, 67, 2],
      [32, 60, 2], [34, 64, 2], [36, 69, 2], [38, 64, 2],
      [40, 64, 2], [42, 67, 2], [44, 71, 2], [46, 67, 2],
      [48, 65, 2], [50, 69, 2], [52, 72, 2], [54, 69, 2],
      [56, 66, 2], [58, 69, 2], [60, 72, 4],
    ], 128),
    // Bars 25-32: Section C rolling accompaniment
    notes([
      [0, 60, 2], [2, 64, 2], [4, 67, 2], [6, 72, 2],
      [8, 62, 2], [10, 66, 2], [12, 69, 2], [14, 66, 2],
      [16, 64, 2], [18, 67, 2], [20, 71, 2], [22, 67, 2],
      [24, 59, 2], [26, 64, 2], [28, 67, 2], [30, 64, 2],
      [32, 60, 2], [34, 64, 2], [36, 69, 2], [38, 64, 2],
      [40, 62, 2], [42, 66, 2], [44, 69, 2], [46, 72, 2],
      [48, 64, 2], [50, 67, 2], [52, 69, 2], [54, 72, 2],
      [56, 67, 2], [58, 71, 2], [60, 74, 4],
    ], 192),
  ),
  counter: concatNotes(
    // Delicate bell-chime countermelody entering in A' and C so the track grows gently!
    notes([
      [4, 86, 2, 0.7], [6, 83, 2, 0.6],
      [12, 84, 2, 0.7], [14, 81, 2, 0.6],
      [20, 86, 2, 0.75], [28, 84, 3, 0.65],
      [36, 88, 2, 0.75], [44, 86, 2, 0.65],
      [52, 84, 2, 0.7], [56, 83, 4, 0.8],
    ], 64),
    notes([
      [0, 83, 2, 0.65], [4, 79, 2, 0.6],
      [8, 86, 2, 0.65], [12, 83, 2, 0.6],
      [16, 84, 2, 0.7], [24, 83, 3, 0.65],
      [32, 81, 2, 0.65], [40, 83, 2, 0.65],
      [48, 84, 2, 0.7], [56, 86, 4, 0.75],
    ], 128),
    notes([
      [0, 88, 2, 0.7], [4, 84, 2, 0.6],
      [8, 86, 2, 0.7], [12, 83, 2, 0.6],
      [16, 86, 2, 0.75], [20, 88, 2, 0.75], [24, 86, 2, 0.65],
      [32, 84, 2, 0.7], [40, 86, 2, 0.7],
      [48, 83, 2, 0.65], [52, 86, 2, 0.7], [56, 91, 4, 0.72],
    ], 192),
  ),
  bass: concatNotes(
    notes([
      [0, 55, 6], [6, 55, 2], [8, 54, 6], [14, 54, 2],
      [16, 52, 6], [22, 52, 2], [24, 48, 4], [28, 50, 4],
      [32, 48, 6], [38, 48, 2], [40, 47, 4], [44, 45, 4],
      [48, 48, 4], [52, 50, 4], [56, 55, 8],
    ], 0),
    notes([
      [0, 55, 4], [4, 59, 4], [8, 54, 4], [12, 57, 4],
      [16, 52, 4], [20, 55, 4], [24, 48, 4], [28, 50, 4],
      [32, 48, 4], [36, 52, 4], [40, 47, 4], [44, 45, 4],
      [48, 48, 4], [52, 50, 4], [56, 55, 6], [62, 50, 2],
    ], 64),
    notes([
      [0, 52, 6], [6, 52, 2], [8, 47, 6], [14, 47, 2],
      [16, 48, 6], [22, 48, 2], [24, 55, 4], [28, 54, 4],
      [32, 45, 6], [38, 45, 2], [40, 52, 6], [46, 52, 2],
      [48, 53, 6], [54, 53, 2], [56, 50, 6], [62, 50, 2],
    ], 128),
    notes([
      [0, 48, 6], [6, 48, 2], [8, 50, 6], [14, 50, 2],
      [16, 52, 4], [20, 55, 4], [24, 47, 6], [30, 47, 2],
      [32, 45, 4], [36, 48, 4], [40, 50, 4], [44, 54, 4],
      [48, 48, 4], [52, 50, 4], [56, 55, 8],
    ], 192),
  ),
  kickSteps: new Set(),
  snareSteps: new Set(),
  hatSteps: new Set(),
};

// =========================================================================
// 2. SUNMEADOW VALLEY — 32-bar cheerful Pokémon Route 1 adventure suite
//    C major, 128 BPM, 256 eighth-note steps (~60.0s seamless loop!)
//    Form: A (0..63) -> A' (64..127) -> B Sunlit Horizon (128..191) -> C Heroic March (192..255)
// =========================================================================
const VALLEY_PATTERN: TrackPattern = {
  bpm: 128,
  stepsPerBeat: 2,
  totalSteps: 256,
  leadWave: "square",
  leadVol: 0.13,
  leadFilterHz: 2150,
  harmonyWave: "triangle",
  harmonyVol: 0.135,
  counterWave: "triangle",
  counterVol: 0.095,
  counterFilterHz: 2800,
  bassWave: "triangle",
  bassVol: 0.21,
  percVol: 0.085,
  lead: concatNotes(
    // --- Section A (Bars 1-8): Signature Route 1 hook ---
    notes([
      [0, 72, 1], [1, 74, 1], [2, 76, 2], [4, 79, 2], [6, 76, 2],
      [8, 77, 1], [9, 76, 1], [10, 74, 2], [12, 71, 2], [14, 74, 2],
      [16, 76, 2], [18, 79, 2], [20, 84, 3], [23, 81, 1],
      [24, 79, 2], [26, 76, 2], [28, 74, 4],
      [32, 81, 2], [34, 79, 1], [35, 77, 1], [36, 76, 2], [38, 72, 2],
      [40, 74, 2], [42, 76, 1], [43, 77, 1], [44, 79, 4],
      [48, 77, 2], [50, 76, 1], [51, 74, 1], [52, 72, 2], [54, 74, 2],
      [56, 76, 2], [58, 79, 2], [60, 72, 4],
    ], 0),
    // --- Section A' (Bars 9-16): Energetic octave-lift answer ---
    notes([
      [0, 72, 1], [1, 74, 1], [2, 76, 2], [4, 79, 1], [5, 81, 1], [6, 79, 2],
      [8, 77, 1], [9, 79, 1], [10, 77, 2], [12, 74, 2], [14, 71, 2],
      [16, 76, 1], [17, 79, 1], [18, 84, 2], [20, 86, 3], [23, 84, 1],
      [24, 83, 2], [26, 79, 2], [28, 79, 4],
      [32, 81, 2], [34, 84, 2], [36, 83, 2], [38, 79, 2],
      [40, 77, 2], [42, 76, 1], [43, 74, 1], [44, 76, 4],
      [48, 74, 2], [50, 77, 2], [52, 79, 2], [54, 83, 2],
      [56, 84, 5], [61, 79, 3, 0.78],
    ], 64),
    // --- Section B (Bars 17-24): Wide-open sunlit meadow soaring contrast ---
    notes([
      [0, 81, 3], [3, 79, 1], [4, 77, 2], [6, 81, 2],
      [8, 79, 3], [11, 76, 1], [12, 72, 4],
      [16, 76, 2], [18, 79, 2], [20, 83, 3], [23, 79, 1],
      [24, 81, 3], [27, 79, 1], [28, 76, 4],
      [32, 74, 2], [34, 77, 2], [36, 81, 3], [39, 77, 1],
      [40, 79, 2], [42, 83, 2], [44, 86, 4],
      [48, 84, 3], [51, 81, 1], [52, 79, 2], [54, 76, 2],
      [56, 79, 6], [62, 74, 2, 0.8],
    ], 128),
    // --- Section C (Bars 25-32): Playful adventure march & turnaround ---
    notes([
      [0, 81, 2], [2, 81, 1], [3, 83, 1], [4, 84, 2], [6, 81, 2],
      [8, 77, 2], [10, 79, 2], [12, 81, 4],
      [16, 77, 2], [18, 76, 1], [19, 74, 1], [20, 77, 2], [22, 79, 2],
      [24, 79, 2], [26, 83, 2], [28, 86, 4],
      [32, 84, 2], [34, 83, 1], [35, 81, 1], [36, 79, 2], [38, 76, 2],
      [40, 81, 2], [42, 79, 1], [43, 77, 1], [44, 76, 2], [46, 72, 2],
      [48, 74, 2], [50, 76, 2], [52, 77, 2], [54, 79, 2],
      [56, 83, 2], [58, 79, 2], [60, 74, 2], [62, 71, 2],
    ], 192),
  ),
  harmony: concatNotes(
    notes([
      [0, 64, 2], [4, 67, 2], [8, 65, 2], [12, 62, 2],
      [16, 64, 2], [20, 67, 2], [24, 64, 2], [28, 62, 4],
      [32, 69, 2], [36, 67, 2], [40, 65, 2], [44, 67, 4],
      [48, 65, 2], [52, 64, 2], [56, 62, 2], [60, 64, 4],
    ], 0),
    notes([
      [0, 64, 2], [4, 67, 2], [8, 65, 2], [12, 67, 2],
      [16, 67, 2], [20, 72, 2], [24, 71, 2], [28, 67, 4],
      [32, 69, 2], [36, 71, 2], [40, 65, 2], [44, 67, 4],
      [48, 65, 2], [52, 67, 2], [56, 72, 4], [60, 67, 4],
    ], 64),
    notes([
      [0, 69, 4], [4, 72, 4], [8, 67, 4], [12, 71, 4],
      [16, 67, 4], [20, 71, 4], [24, 69, 4], [28, 72, 4],
      [32, 65, 4], [36, 69, 4], [40, 67, 4], [44, 71, 4],
      [48, 67, 4], [52, 72, 4], [56, 71, 4], [60, 67, 4],
    ], 128),
    notes([
      [0, 69, 2], [4, 72, 2], [8, 65, 2], [12, 69, 2],
      [16, 65, 2], [20, 69, 2], [24, 67, 2], [28, 71, 4],
      [32, 67, 2], [36, 71, 2], [40, 69, 2], [44, 72, 2],
      [48, 65, 2], [52, 69, 2], [56, 67, 4], [60, 62, 4],
    ], 192),
  ),
  counter: concatNotes(
    // Playful arpeggio sparkles in B & C!
    notes([
      [0, 72, 1], [2, 77, 1], [4, 81, 1], [6, 77, 1],
      [8, 74, 1], [10, 79, 1], [12, 83, 1], [14, 79, 1],
      [16, 76, 1], [18, 79, 1], [20, 83, 1], [22, 79, 1],
      [24, 76, 1], [26, 81, 1], [28, 84, 1], [30, 81, 1],
      [32, 74, 1], [34, 77, 1], [36, 81, 1], [38, 77, 1],
      [40, 74, 1], [42, 79, 1], [44, 83, 1], [46, 79, 1],
      [48, 76, 1], [50, 79, 1], [52, 84, 1], [54, 79, 1],
      [56, 74, 2], [58, 79, 2], [60, 83, 2], [62, 79, 2],
    ], 128),
    notes([
      [2, 76, 2], [6, 72, 2], [10, 77, 2], [14, 72, 2],
      [18, 74, 2], [22, 77, 2], [26, 79, 2], [30, 74, 2],
      [34, 79, 2], [38, 76, 2], [42, 76, 2], [46, 72, 2],
      [50, 74, 2], [54, 77, 2], [58, 79, 2], [62, 74, 2],
    ], 192),
  ),
  bass: concatNotes(
    notes([
      [0, 48, 2], [2, 55, 2], [4, 48, 2], [6, 55, 2],
      [8, 53, 2], [10, 57, 2], [12, 55, 2], [14, 50, 2],
      [16, 48, 2], [18, 52, 2], [20, 57, 2], [22, 52, 2],
      [24, 53, 2], [26, 50, 2], [28, 55, 4],
      [32, 53, 2], [34, 57, 2], [36, 48, 2], [38, 52, 2],
      [40, 50, 2], [42, 53, 2], [44, 55, 2], [46, 50, 2],
      [48, 53, 2], [50, 55, 2], [52, 57, 2], [54, 53, 2],
      [56, 55, 2], [58, 43, 2], [60, 48, 4],
    ], 0),
    notes([
      [0, 48, 2], [2, 55, 2], [4, 52, 2], [6, 55, 2],
      [8, 53, 2], [10, 57, 2], [12, 55, 2], [14, 50, 2],
      [16, 48, 2], [18, 55, 2], [20, 57, 2], [22, 52, 2],
      [24, 55, 2], [26, 50, 2], [28, 43, 2], [30, 50, 2],
      [32, 53, 2], [34, 57, 2], [36, 52, 2], [38, 55, 2],
      [40, 50, 2], [42, 53, 2], [44, 48, 2], [46, 52, 2],
      [48, 50, 2], [50, 53, 2], [52, 55, 2], [54, 50, 2],
      [56, 48, 4], [60, 55, 4],
    ], 64),
    notes([
      [0, 53, 2], [2, 57, 2], [4, 53, 2], [6, 57, 2],
      [8, 55, 2], [10, 59, 2], [12, 55, 2], [14, 50, 2],
      [16, 52, 2], [18, 55, 2], [20, 52, 2], [22, 55, 2],
      [24, 45, 2], [26, 52, 2], [28, 45, 2], [30, 52, 2],
      [32, 50, 2], [34, 53, 2], [36, 50, 2], [38, 53, 2],
      [40, 55, 2], [42, 50, 2], [44, 55, 2], [46, 59, 2],
      [48, 48, 2], [50, 52, 2], [52, 55, 2], [54, 52, 2],
      [56, 55, 4], [60, 50, 4],
    ], 128),
    notes([
      [0, 45, 2], [2, 52, 2], [4, 45, 2], [6, 52, 2],
      [8, 53, 2], [10, 57, 2], [12, 53, 2], [14, 57, 2],
      [16, 50, 2], [18, 53, 2], [20, 50, 2], [22, 53, 2],
      [24, 55, 2], [26, 50, 2], [28, 55, 2], [30, 59, 2],
      [32, 52, 2], [34, 55, 2], [36, 48, 2], [38, 52, 2],
      [40, 45, 2], [42, 52, 2], [44, 48, 2], [46, 52, 2],
      [48, 50, 2], [50, 53, 2], [52, 55, 2], [54, 53, 2],
      [56, 55, 2], [58, 50, 2], [60, 43, 2], [62, 50, 2],
    ], 192),
  ),
  kickSteps: new Set([
    ...repeatSteps([0, 4], 16, 8, 0),
    ...repeatSteps([0, 4, 6], 8, 8, 128),
    ...repeatSteps([0, 4], 7, 8, 192),
    248, 250, 252,
  ]),
  snareSteps: new Set([
    ...repeatSteps([2, 6], 31, 8, 0),
    250, 252, 253, 254, 255, // Crisp adventure snare fill into Bar 1!
  ]),
  hatSteps: new Set(repeatSteps([1, 3, 5, 7], 32, 8, 0)),
};

// =========================================================================
// 3. DRIFTGLASS COAST — 32-bar breezy nautical seaside adventure suite
//    F major, 118 BPM, 256 eighth-note steps (~65.1s seamless loop!)
//    Form: A (0..63) -> A' (64..127) -> B Sparkling Horizon (128..191) -> C Harbor Swell (192..255)
// =========================================================================
const COAST_PATTERN: TrackPattern = {
  bpm: 118,
  stepsPerBeat: 2,
  totalSteps: 256,
  leadWave: "triangle",
  leadVol: 0.24,
  leadFilterHz: 2650,
  harmonyWave: "square",
  harmonyVol: 0.08,
  counterWave: "sine",
  counterVol: 0.085,
  counterFilterHz: 3300,
  bassWave: "triangle",
  bassVol: 0.21,
  percVol: 0.075,
  lead: concatNotes(
    // --- Section A (Bars 1-8): Syncopated seaside breeze ---
    notes([
      [0, 77, 2], [2, 81, 1], [3, 84, 2], [5, 81, 1], [6, 79, 2],
      [8, 77, 2], [10, 74, 1], [11, 77, 2], [13, 79, 3],
      [16, 81, 2], [18, 84, 1], [19, 86, 2], [21, 84, 1], [22, 81, 2],
      [24, 79, 2], [26, 77, 2], [28, 79, 4],
      [32, 82, 2], [34, 81, 1], [35, 79, 2], [37, 77, 1], [38, 74, 2],
      [40, 77, 2], [42, 79, 1], [43, 81, 2], [45, 84, 3],
      [48, 82, 2], [50, 79, 2], [52, 77, 2], [54, 76, 2],
      [56, 77, 6], [62, 72, 2, 0.7],
    ], 0),
    // --- Section A' (Bars 9-16): Buoyant sunlit wave-crest answer ---
    notes([
      [0, 77, 2], [2, 81, 1], [3, 84, 2], [5, 86, 1], [6, 84, 2],
      [8, 81, 2], [10, 77, 1], [11, 79, 2], [13, 81, 3],
      [16, 84, 2], [18, 86, 1], [19, 89, 2], [21, 86, 1], [22, 84, 2],
      [24, 82, 2], [26, 81, 2], [28, 79, 4],
      [32, 82, 2], [34, 86, 2], [36, 84, 2], [38, 81, 2],
      [40, 79, 2], [42, 77, 1], [43, 79, 2], [45, 81, 3],
      [48, 79, 2], [50, 82, 2], [52, 84, 2], [54, 81, 2],
      [56, 77, 6], [62, 81, 2, 0.72],
    ], 64),
    // --- Section B (Bars 17-24): Dreamy sailing horizon ---
    notes([
      [0, 82, 3], [3, 81, 1], [4, 79, 2], [6, 82, 2],
      [8, 84, 3], [11, 81, 1], [12, 79, 4],
      [16, 81, 3], [19, 79, 1], [20, 77, 2], [22, 81, 2],
      [24, 74, 3], [27, 77, 1], [28, 79, 4],
      [32, 79, 2], [34, 82, 2], [36, 86, 3], [39, 84, 1],
      [40, 82, 2], [42, 79, 2], [44, 76, 4],
      [48, 77, 3], [51, 81, 1], [52, 84, 2], [54, 86, 2],
      [56, 84, 6], [62, 81, 2, 0.75],
    ], 128),
    // --- Section C (Bars 25-32): Rolling harbor swell & return ---
    notes([
      [0, 86, 2], [2, 84, 1], [3, 82, 2], [5, 79, 1], [6, 82, 2],
      [8, 84, 2], [10, 81, 1], [11, 79, 2], [13, 81, 3],
      [16, 84, 2], [18, 81, 1], [19, 77, 2], [21, 79, 1], [22, 81, 2],
      [24, 77, 2], [26, 74, 2], [28, 77, 4],
      [32, 79, 2], [34, 81, 1], [35, 82, 2], [37, 84, 1], [38, 82, 2],
      [40, 81, 2], [42, 79, 1], [43, 77, 2], [45, 76, 3],
      [48, 77, 2], [50, 81, 2], [52, 84, 2], [54, 82, 2],
      [56, 79, 4], [60, 76, 2], [62, 72, 2, 0.72],
    ], 192),
  ),
  harmony: concatNotes(
    notes([
      [0, 69, 1], [3, 72, 1], [6, 69, 1], [8, 65, 1], [11, 69, 1], [14, 72, 1],
      [16, 69, 1], [19, 72, 1], [22, 69, 1], [24, 67, 1], [27, 70, 1], [30, 72, 1],
      [32, 70, 1], [35, 74, 1], [38, 70, 1], [40, 69, 1], [43, 72, 1], [46, 69, 1],
      [48, 70, 1], [51, 67, 1], [54, 64, 1], [56, 69, 2], [60, 65, 4],
    ], 0),
    notes([
      [0, 69, 1], [3, 72, 1], [6, 69, 1], [8, 65, 1], [11, 69, 1], [14, 72, 1],
      [16, 72, 1], [19, 74, 1], [22, 72, 1], [24, 70, 1], [27, 67, 1], [30, 72, 1],
      [32, 70, 1], [35, 74, 1], [38, 72, 1], [40, 69, 1], [43, 72, 1], [46, 69, 1],
      [48, 67, 1], [51, 70, 1], [54, 72, 1], [56, 69, 2], [60, 65, 4],
    ], 64),
    notes([
      [0, 70, 2], [3, 74, 2], [8, 72, 2], [11, 76, 2],
      [16, 69, 2], [19, 72, 2], [24, 65, 2], [27, 69, 2],
      [32, 67, 2], [35, 70, 2], [40, 67, 2], [43, 72, 2],
      [48, 69, 2], [51, 72, 2], [56, 72, 3], [60, 69, 4],
    ], 128),
    notes([
      [0, 70, 1], [3, 74, 1], [6, 70, 1], [8, 72, 1], [11, 76, 1], [14, 72, 1],
      [16, 69, 1], [19, 72, 1], [22, 69, 1], [24, 65, 1], [27, 69, 1], [30, 65, 1],
      [32, 67, 1], [35, 70, 1], [38, 67, 1], [40, 67, 1], [43, 72, 1], [46, 67, 1],
      [48, 69, 1], [51, 72, 1], [54, 70, 1], [56, 67, 2], [60, 64, 4],
    ], 192),
  ),
  counter: concatNotes(
    // Shimmering sea-glass chimes across B & C
    notes([
      [0, 89, 2, 0.65], [4, 86, 2, 0.55], [8, 88, 2, 0.65], [12, 84, 2, 0.55],
      [16, 89, 2, 0.65], [20, 84, 2, 0.55], [24, 86, 2, 0.6], [28, 81, 2, 0.55],
      [32, 86, 2, 0.65], [36, 91, 2, 0.65], [40, 88, 2, 0.65], [44, 84, 2, 0.55],
      [48, 89, 2, 0.7], [52, 93, 2, 0.7], [56, 91, 4, 0.68],
    ], 128),
    notes([
      [2, 91, 1, 0.6], [5, 86, 1, 0.55], [10, 88, 1, 0.6], [13, 84, 1, 0.55],
      [18, 89, 1, 0.6], [21, 84, 1, 0.55], [26, 86, 1, 0.6], [29, 81, 1, 0.55],
      [34, 86, 1, 0.6], [37, 91, 1, 0.6], [42, 88, 1, 0.6], [45, 84, 1, 0.55],
      [50, 89, 2, 0.65], [56, 88, 3, 0.6], [60, 84, 3, 0.55],
    ], 192),
  ),
  bass: concatNotes(
    notes([
      [0, 53, 3], [3, 57, 2], [5, 60, 3], [8, 50, 3], [11, 53, 2], [13, 55, 3],
      [16, 53, 3], [19, 57, 2], [21, 60, 3], [24, 48, 3], [27, 52, 2], [29, 55, 3],
      [32, 46, 3], [35, 50, 2], [37, 53, 3], [40, 53, 3], [43, 57, 2], [45, 60, 3],
      [48, 46, 2], [50, 50, 2], [52, 48, 2], [54, 52, 2], [56, 53, 6], [62, 48, 2],
    ], 0),
    notes([
      [0, 53, 3], [3, 57, 2], [5, 60, 3], [8, 50, 3], [11, 53, 2], [13, 57, 3],
      [16, 46, 3], [19, 50, 2], [21, 53, 3], [24, 48, 3], [27, 52, 2], [29, 55, 3],
      [32, 46, 3], [35, 50, 2], [37, 53, 3], [40, 53, 3], [43, 57, 2], [45, 60, 3],
      [48, 43, 2], [50, 46, 2], [52, 48, 2], [54, 52, 2], [56, 53, 6], [62, 53, 2],
    ], 64),
    notes([
      [0, 46, 3], [3, 50, 2], [5, 53, 3], [8, 48, 3], [11, 52, 2], [13, 55, 3],
      [16, 45, 3], [19, 48, 2], [21, 52, 3], [24, 50, 3], [27, 53, 2], [29, 57, 3],
      [32, 43, 3], [35, 46, 2], [37, 50, 3], [40, 48, 3], [43, 52, 2], [45, 55, 3],
      [48, 53, 3], [51, 57, 2], [53, 60, 3], [56, 53, 4], [60, 51, 4],
    ], 128),
    notes([
      [0, 46, 3], [3, 50, 2], [5, 53, 3], [8, 48, 3], [11, 52, 2], [13, 55, 3],
      [16, 45, 3], [19, 52, 2], [21, 57, 3], [24, 50, 3], [27, 53, 2], [29, 57, 3],
      [32, 43, 3], [35, 46, 2], [37, 50, 3], [40, 48, 3], [43, 52, 2], [45, 55, 3],
      [48, 53, 2], [50, 50, 2], [52, 46, 2], [54, 48, 2], [56, 48, 4], [60, 48, 4],
    ], 192),
  ),
  kickSteps: new Set([
    ...repeatSteps([0, 3, 6], 30, 8, 0),
    240, 244, 248, 252,
  ]),
  snareSteps: new Set([
    ...repeatSteps([4], 31, 8, 0),
    252, 254,
  ]),
  hatSteps: new Set(repeatSteps([2, 6], 32, 8, 0)),
};

// =========================================================================
// 4. BATTLE THEME — 32-bar energetic GBA/DS Pokémon battle suite
//    D minor, 148 BPM, 256 eighth-note steps (~51.9s seamless loop!)
//    Form: A (0..63) -> A' Twin-Lead (64..127) -> B Dramatic Bridge (128..191) -> C Heroic Climax (192..255)
// =========================================================================
const BATTLE_PATTERN: TrackPattern = {
  bpm: 148,
  stepsPerBeat: 2,
  totalSteps: 256,
  leadWave: "square",
  leadVol: 0.14,
  leadFilterHz: 2650,
  harmonyWave: "sawtooth",
  harmonyVol: 0.068,
  counterWave: "square",
  counterVol: 0.072,
  counterFilterHz: 2400,
  bassWave: "triangle",
  bassVol: 0.24,
  percVol: 0.11,
  lead: concatNotes(
    // --- Section A (Bars 1-8): Urgent heroic battle hook ---
    notes([
      [0, 74, 2], [2, 77, 1], [3, 76, 1], [4, 74, 2], [6, 72, 2],
      [8, 74, 2], [10, 79, 2], [12, 81, 3], [15, 79, 1],
      [16, 77, 2], [18, 76, 1], [19, 74, 1], [20, 72, 2], [22, 74, 2],
      [24, 76, 2], [26, 79, 2], [28, 81, 4],
      [32, 82, 2], [34, 81, 1], [35, 79, 1], [36, 77, 2], [38, 74, 2],
      [40, 79, 2], [42, 77, 1], [43, 76, 1], [44, 74, 2], [46, 72, 2],
      [48, 74, 1], [49, 76, 1], [50, 77, 1], [51, 79, 1], [52, 81, 2], [54, 84, 2],
      [56, 81, 2], [58, 79, 2], [60, 76, 2], [62, 73, 2],
    ], 0),
    // --- Section A' (Bars 9-16): Escalated heroic push ---
    notes([
      [0, 74, 2], [2, 77, 1], [3, 79, 1], [4, 81, 2], [6, 79, 2],
      [8, 77, 1], [9, 79, 1], [10, 81, 2], [12, 86, 3], [15, 84, 1],
      [16, 82, 2], [18, 81, 1], [19, 79, 1], [20, 77, 2], [22, 79, 2],
      [24, 81, 2], [26, 76, 2], [28, 73, 4],
      [32, 82, 2], [34, 84, 1], [35, 86, 1], [36, 84, 2], [38, 81, 2],
      [40, 79, 2], [42, 81, 1], [43, 82, 1], [44, 81, 2], [46, 77, 2],
      [48, 79, 2], [50, 77, 2], [52, 76, 2], [54, 74, 2],
      [56, 76, 2], [58, 79, 2], [60, 81, 4],
    ], 64),
    // --- Section B (Bars 17-24): Dramatic tension & heroic key-color shift (Gm -> C -> F -> Dm -> Bb -> A7) ---
    notes([
      [0, 79, 3], [3, 77, 1], [4, 74, 2], [6, 79, 2],
      [8, 82, 3], [11, 81, 1], [12, 79, 4],
      [16, 77, 3], [19, 76, 1], [20, 72, 2], [22, 77, 2],
      [24, 81, 3], [27, 79, 1], [28, 77, 4],
      [32, 79, 2], [34, 82, 2], [36, 86, 3], [39, 82, 1],
      [40, 81, 2], [42, 77, 2], [44, 74, 4],
      [48, 76, 2], [50, 77, 2], [52, 79, 2], [54, 81, 2],
      [56, 81, 4], [60, 85, 4],
    ], 128),
    // --- Section C (Bars 25-32): High-energy final climax & electric turnaround ---
    notes([
      [0, 86, 2], [2, 84, 1], [3, 82, 1], [4, 81, 2], [6, 79, 2],
      [8, 81, 2], [10, 84, 2], [12, 86, 3], [15, 84, 1],
      [16, 82, 2], [18, 81, 1], [19, 79, 1], [20, 77, 2], [22, 79, 2],
      [24, 81, 2], [26, 84, 2], [28, 86, 4],
      [32, 82, 1], [33, 81, 1], [34, 79, 1], [35, 77, 1], [36, 79, 2], [38, 82, 2],
      [40, 81, 1], [41, 79, 1], [42, 77, 1], [43, 76, 1], [44, 77, 2], [46, 81, 2],
      [48, 79, 2], [50, 82, 2], [52, 81, 2], [54, 84, 2],
      [56, 85, 2], [58, 81, 2], [60, 79, 2], [62, 76, 2],
    ], 192),
  ),
  harmony: concatNotes(
    notes([
      [0, 69, 2], [4, 65, 2], [8, 69, 2], [12, 72, 4],
      [16, 70, 2], [20, 67, 2], [24, 69, 2], [28, 73, 4],
      [32, 74, 2], [36, 70, 2], [40, 72, 2], [44, 69, 4],
      [48, 65, 2], [52, 69, 2], [56, 70, 2], [60, 69, 4],
    ], 0),
    notes([
      [0, 69, 2], [4, 74, 2], [8, 72, 2], [12, 77, 4],
      [16, 74, 2], [20, 70, 2], [24, 73, 2], [28, 69, 4],
      [32, 74, 2], [36, 77, 2], [40, 72, 2], [44, 74, 4],
      [48, 70, 2], [52, 69, 2], [56, 73, 4], [60, 76, 4],
    ], 64),
    notes([
      [0, 70, 4], [4, 74, 4], [8, 72, 4], [12, 76, 4],
      [16, 69, 4], [20, 72, 4], [24, 69, 4], [28, 74, 4],
      [32, 70, 4], [36, 74, 4], [40, 69, 4], [44, 74, 4],
      [48, 70, 4], [52, 74, 4], [56, 73, 4], [60, 76, 4],
    ], 128),
    notes([
      [0, 74, 2], [4, 77, 2], [8, 76, 2], [12, 79, 4],
      [16, 74, 2], [20, 70, 2], [24, 72, 2], [28, 77, 4],
      [32, 74, 2], [36, 70, 2], [40, 73, 2], [44, 74, 4],
      [48, 74, 2], [52, 72, 2], [56, 76, 4], [60, 73, 4],
    ], 192),
  ),
  counter: concatNotes(
    // Driving GBA counter-arpeggios in A' and C!
    notes([
      [0, 62, 1], [1, 65, 1], [2, 69, 1], [3, 65, 1], [4, 62, 1], [5, 65, 1], [6, 69, 1], [7, 65, 1],
      [8, 62, 1], [9, 65, 1], [10, 69, 1], [11, 74, 1], [12, 72, 2], [14, 69, 2],
      [16, 70, 1], [17, 65, 1], [18, 62, 1], [19, 65, 1], [20, 67, 1], [21, 70, 1], [22, 72, 1], [23, 70, 1],
      [24, 69, 2], [26, 67, 2], [28, 69, 4],
      [32, 70, 2], [34, 74, 2], [36, 77, 2], [38, 74, 2],
      [40, 72, 2], [42, 76, 2], [44, 74, 2], [46, 69, 2],
      [48, 70, 2], [50, 72, 2], [52, 74, 2], [54, 76, 2],
      [56, 73, 2], [58, 76, 2], [60, 79, 2], [62, 76, 2],
    ], 64),
    notes([
      [0, 74, 1], [1, 77, 1], [2, 81, 1], [3, 77, 1], [4, 74, 1], [5, 77, 1], [6, 81, 1], [7, 77, 1],
      [8, 72, 1], [9, 76, 1], [10, 79, 1], [11, 76, 1], [12, 74, 2], [14, 77, 2],
      [16, 70, 1], [17, 74, 1], [18, 77, 1], [19, 74, 1], [20, 72, 1], [21, 76, 1], [22, 79, 1], [23, 76, 1],
      [24, 74, 2], [26, 77, 2], [28, 81, 4],
      [32, 74, 2], [34, 77, 2], [36, 79, 2], [38, 74, 2],
      [40, 73, 2], [42, 76, 2], [44, 74, 2], [46, 77, 2],
      [48, 70, 2], [50, 74, 2], [52, 72, 2], [54, 76, 2],
      [56, 73, 2], [58, 76, 2], [60, 73, 2], [62, 69, 2],
    ], 192),
  ),
  bass: concatNotes(
    // Driving octave-pumping 8th bass for A & A'
    notes([
      [0, 50, 1], [1, 62, 1], [2, 50, 1], [3, 62, 1], [4, 50, 1], [5, 62, 1], [6, 53, 1], [7, 55, 1],
      [8, 50, 1], [9, 62, 1], [10, 50, 1], [11, 62, 1], [12, 57, 1], [13, 55, 1], [14, 53, 1], [15, 52, 1],
      [16, 46, 1], [17, 58, 1], [18, 46, 1], [19, 58, 1], [20, 48, 1], [21, 60, 1], [22, 48, 1], [23, 60, 1],
      [24, 45, 1], [25, 57, 1], [26, 45, 1], [27, 57, 1], [28, 45, 2], [30, 49, 2],
      [32, 46, 1], [33, 58, 1], [34, 46, 1], [35, 58, 1], [36, 46, 1], [37, 58, 1], [38, 50, 1], [39, 53, 1],
      [40, 48, 1], [41, 60, 1], [42, 48, 1], [43, 60, 1], [44, 50, 1], [45, 62, 1], [46, 50, 1], [47, 53, 1],
      [48, 46, 2], [50, 48, 2], [52, 50, 2], [54, 53, 2],
      [56, 55, 2], [58, 52, 2], [60, 45, 2], [62, 49, 2],
    ], 0),
    notes([
      [0, 50, 1], [1, 62, 1], [2, 50, 1], [3, 62, 1], [4, 53, 1], [5, 65, 1], [6, 55, 1], [7, 57, 1],
      [8, 50, 1], [9, 62, 1], [10, 50, 1], [11, 62, 1], [12, 53, 1], [13, 57, 1], [14, 55, 1], [15, 53, 1],
      [16, 46, 1], [17, 58, 1], [18, 46, 1], [19, 58, 1], [20, 48, 1], [21, 60, 1], [22, 48, 1], [23, 60, 1],
      [24, 45, 1], [25, 57, 1], [26, 45, 1], [27, 57, 1], [28, 49, 2], [30, 52, 2],
      [32, 46, 1], [33, 58, 1], [34, 46, 1], [35, 58, 1], [36, 48, 1], [37, 60, 1], [38, 48, 1], [39, 60, 1],
      [40, 50, 1], [41, 62, 1], [42, 50, 1], [43, 62, 1], [44, 53, 1], [45, 65, 1], [46, 50, 1], [47, 53, 1],
      [48, 43, 2], [50, 46, 2], [52, 48, 2], [54, 50, 2],
      [56, 45, 2], [58, 49, 2], [60, 45, 2], [62, 49, 2],
    ], 64),
    // Dramatic pulsing bridge bass for B
    notes([
      [0, 43, 2], [2, 55, 2], [4, 43, 2], [6, 55, 2],
      [8, 48, 2], [10, 60, 2], [12, 48, 2], [14, 52, 2],
      [16, 41, 2], [18, 53, 2], [20, 41, 2], [22, 53, 2],
      [24, 50, 2], [26, 57, 2], [28, 50, 2], [30, 53, 2],
      [32, 46, 2], [34, 58, 2], [36, 46, 2], [38, 53, 2],
      [40, 50, 2], [42, 62, 2], [44, 50, 2], [46, 57, 2],
      [48, 43, 2], [50, 46, 2], [52, 48, 2], [54, 50, 2],
      [56, 45, 1], [57, 57, 1], [58, 45, 1], [59, 57, 1], [60, 45, 1], [61, 49, 1], [62, 52, 1], [63, 55, 1],
    ], 128),
    // Full-throttle climax bass for C
    notes([
      [0, 46, 1], [1, 58, 1], [2, 46, 1], [3, 58, 1], [4, 48, 1], [5, 60, 1], [6, 48, 1], [7, 60, 1],
      [8, 50, 1], [9, 62, 1], [10, 50, 1], [11, 62, 1], [12, 53, 1], [13, 65, 1], [14, 53, 1], [15, 57, 1],
      [16, 46, 1], [17, 58, 1], [18, 46, 1], [19, 58, 1], [20, 48, 1], [21, 60, 1], [22, 48, 1], [23, 60, 1],
      [24, 50, 1], [25, 62, 1], [26, 50, 1], [27, 62, 1], [28, 50, 2], [30, 53, 2],
      [32, 43, 1], [33, 55, 1], [34, 43, 1], [35, 55, 1], [36, 46, 1], [37, 58, 1], [38, 46, 1], [39, 58, 1],
      [40, 45, 1], [41, 57, 1], [42, 45, 1], [43, 57, 1], [44, 50, 1], [45, 62, 1], [46, 50, 1], [47, 53, 1],
      [48, 46, 2], [50, 48, 2], [52, 50, 2], [54, 53, 2],
      [56, 45, 1], [57, 57, 1], [58, 45, 1], [59, 57, 1], [60, 45, 2], [62, 49, 2],
    ], 192),
  ),
  kickSteps: new Set([
    ...repeatSteps([0, 3, 4], 16, 8, 0),
    ...repeatSteps([0, 4], 7, 8, 128),
    184, 186, 188, 190,
    ...repeatSteps([0, 3, 4], 7, 8, 192),
    248, 250, 252, 254,
  ]),
  snareSteps: new Set([
    ...repeatSteps([2, 6], 16, 8, 0),
    ...repeatSteps([4], 7, 8, 128),
    186, 188, 189, 190, 191,
    ...repeatSteps([2, 6], 7, 8, 192),
    250, 252, 253, 254, 255,
  ]),
  hatSteps: new Set(repeatSteps([1, 3, 5, 7], 32, 8, 0)),
};

const TRACKS: Record<Exclude<MusicZone, "none">, IndexedTrack> = {
  town: indexTrack(TOWN_PATTERN),
  valley: indexTrack(VALLEY_PATTERN),
  coast: indexTrack(COAST_PATTERN),
  battle: indexTrack(BATTLE_PATTERN),
};

/**
 * Retro-modern GBA/DS Pokémon-style multi-instrument Web Audio synthesizer.
 * 32-bar (~52s to 77s) four-section melodic zone themes that crossfade cleanly.
 */
export class ZoneMusicSynth {
  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private zone: MusicZone = "none";
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextStepTime = 0;
  private disposed = false;

  attach(ctx: AudioContext, destination: AudioNode) {
    if (this.ctx === ctx && this.outGain) return;
    this.ctx = ctx;
    this.outGain = ctx.createGain();
    this.outGain.gain.value = 0.0001;
    this.outGain.connect(destination);

    // Pre-bake short white noise buffer for crisp GBA-style snare/hi-hat percussion
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;

    if (this.zone !== "none") {
      this.startLoop();
    }
  }

  getZone(): MusicZone {
    return this.zone;
  }

  setZone(zone: MusicZone) {
    if (this.disposed) return;
    if (this.zone === zone) {
      if (zone !== "none" && this.ctx && !this.timer) {
        this.startLoop();
      }
      return;
    }
    this.zone = zone;
    if (!this.ctx || !this.outGain) return;

    const now = this.ctx.currentTime;
    if (zone === "none") {
      this.outGain.gain.cancelScheduledValues(now);
      this.outGain.gain.setTargetAtTime(0.0001, now, 0.14);
      this.stopLoop();
      return;
    }

    // Smooth quick crossfade dip on zone transition
    this.outGain.gain.cancelScheduledValues(now);
    this.outGain.gain.setValueAtTime(Math.max(0.0001, this.outGain.gain.value), now);
    this.outGain.gain.linearRampToValueAtTime(0.02, now + 0.12);
    this.outGain.gain.linearRampToValueAtTime(1.0, now + 0.45);

    this.step = 0;
    this.nextStepTime = now + 0.12;
    this.startLoop();
  }

  private startLoop() {
    if (this.timer !== null || !this.ctx || this.zone === "none") return;
    if (this.nextStepTime < this.ctx.currentTime) {
      this.nextStepTime = this.ctx.currentTime + 0.06;
    }
    if (this.outGain) {
      const now = this.ctx.currentTime;
      this.outGain.gain.setTargetAtTime(1.0, now, 0.25);
    }
    this.timer = setInterval(() => this.schedulerTick(), 45);
  }

  private stopLoop() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private schedulerTick() {
    if (this.disposed || !this.ctx || !this.outGain || this.zone === "none") return;
    if (this.ctx.state !== "running") return;

    const track = TRACKS[this.zone];
    const pat = track.pat;
    const stepSec = 60 / pat.bpm / pat.stepsPerBeat;
    const horizon = this.ctx.currentTime + 0.18;

    // Prevent runaway backlog after tab sleep
    if (this.nextStepTime < this.ctx.currentTime - 0.5) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextStepTime < horizon) {
      this.scheduleStep(track, this.step, this.nextStepTime, stepSec);
      this.step = (this.step + 1) % pat.totalSteps;
      this.nextStepTime += stepSec;
    }
  }

  private scheduleStep(track: IndexedTrack, step: number, time: number, stepSec: number) {
    if (!this.ctx || !this.outGain) return;
    const { pat } = track;

    const leadEvs = track.leadByStep.get(step);
    if (leadEvs) {
      for (const ev of leadEvs) {
        this.playVoice(
          pat.leadWave,
          midiToHz(ev.midi),
          time,
          ev.len * stepSec * 0.92,
          pat.leadVol * (ev.vel ?? 1),
          pat.leadFilterHz,
          0.012,
        );
      }
    }

    const harmEvs = track.harmonyByStep.get(step);
    if (harmEvs) {
      for (const ev of harmEvs) {
        this.playVoice(
          pat.harmonyWave,
          midiToHz(ev.midi),
          time,
          ev.len * stepSec * 0.85,
          pat.harmonyVol * (ev.vel ?? 1),
          1650,
          0.018,
        );
      }
    }

    const counterEvs = track.counterByStep.get(step);
    if (counterEvs) {
      for (const ev of counterEvs) {
        this.playVoice(
          pat.counterWave,
          midiToHz(ev.midi),
          time,
          ev.len * stepSec * 0.82,
          pat.counterVol * (ev.vel ?? 1),
          pat.counterFilterHz,
          0.01,
        );
      }
    }

    const bassEvs = track.bassByStep.get(step);
    if (bassEvs) {
      for (const ev of bassEvs) {
        this.playVoice(
          pat.bassWave,
          midiToHz(ev.midi),
          time,
          ev.len * stepSec * 0.88,
          pat.bassVol * (ev.vel ?? 1),
          900,
          0.01,
        );
      }
    }

    if (pat.percVol > 0) {
      if (pat.kickSteps.has(step)) {
        this.playKick(time, pat.percVol * 1.25);
      }
      if (pat.snareSteps.has(step)) {
        this.playSnare(time, pat.percVol * 0.65);
      }
      if (pat.hatSteps.has(step)) {
        this.playHat(time, pat.percVol * 0.34);
      }
    }
  }

  private playVoice(
    type: OscillatorType,
    freq: number,
    time: number,
    dur: number,
    vol: number,
    filterHz: number,
    attackSec: number,
  ) {
    if (!this.ctx || !this.outGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterHz, time);
    filter.Q.value = 0.7;

    const env = this.ctx.createGain();
    const safeDur = Math.max(0.05, dur);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + attackSec);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.58), time + safeDur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, time + safeDur + 0.04);

    osc.connect(filter).connect(env).connect(this.outGain);
    osc.start(time);
    osc.stop(time + safeDur + 0.06);
  }

  private playKick(time: number, vol: number) {
    if (!this.ctx || !this.outGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(135, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.09);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);

    osc.connect(env).connect(this.outGain);
    osc.start(time);
    osc.stop(time + 0.12);
  }

  private playSnare(time: number, vol: number) {
    if (!this.ctx || !this.outGain || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2200, time);
    filter.Q.value = 0.9;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);

    src.connect(filter).connect(env).connect(this.outGain);
    src.start(time);
    src.stop(time + 0.1);
  }

  private playHat(time: number, vol: number) {
    if (!this.ctx || !this.outGain || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(6800, time);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.038);

    src.connect(filter).connect(env).connect(this.outGain);
    src.start(time);
    src.stop(time + 0.045);
  }

  dispose() {
    this.disposed = true;
    this.stopLoop();
    this.outGain?.disconnect();
    this.outGain = null;
    this.ctx = null;
  }
}
