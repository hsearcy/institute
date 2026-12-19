export type MusicZone = "town" | "valley" | "coast" | "battle" | "victory" | "none";

type Zone = Exclude<MusicZone, "none">;

// Bass, alternate bass, then four notes voiced for the right hand.
const CHORDS = {
  G:      [43, 50, 59, 62, 67, 69],
  "D/F#": [42, 45, 57, 62, 66, 69],
  Em:     [40, 47, 59, 64, 67, 71],
  Bm:     [47, 42, 59, 62, 66, 69],
  C:      [36, 43, 60, 64, 67, 72],
  "G/B":  [47, 50, 59, 62, 67, 71],
  Am:     [45, 40, 60, 64, 69, 72],
  D7:     [38, 45, 60, 62, 66, 69],
  D:      [38, 45, 57, 62, 66, 69],
  F:      [41, 48, 60, 65, 69, 72],
  "C/E":  [40, 43, 60, 64, 67, 72],
  Dm:     [38, 45, 57, 62, 65, 69],
  G7:     [43, 50, 59, 62, 65, 67],
  Bb:     [46, 41, 58, 62, 65, 70],
  Gm:     [43, 50, 58, 62, 67, 70],
  "F/A":  [45, 48, 60, 65, 69, 72],
  C7:     [36, 43, 58, 64, 67, 72],
  A7:     [45, 40, 61, 64, 67, 69],
  A:      [45, 40, 57, 61, 64, 69],
};

type Note = [step: number, midi: number, length: number, velocity?: number];
type Bar = [chord: keyof typeof CHORDS, melody: Note[], answer?: Note[]];

// Beacon Town, G major. Each line is one bar of eight eighth notes.
const TOWN: Bar[] = [
  // A. A falling sigh and a short piano answer.
  ["G",    [[0, 79, 2], [2, 78, 1], [3, 76, 1], [4, 74, 3]]],
  ["D/F#", [[1, 69, 1], [2, 74, 2], [4, 76, 3], [7, 74, 1, 0.7]]],
  ["Em",   [[0, 71, 2], [2, 74, 1], [3, 79, 4]]],
  ["Bm",   [[0, 78, 2], [2, 74, 3]], [[5, 66, 1], [6, 69, 1], [7, 71, 1]]],
  ["C",    [[0, 72, 3], [3, 76, 1], [4, 79, 2], [6, 81, 2]]],
  ["G/B",  [[0, 79, 3], [3, 74, 1], [4, 71, 3]]],
  ["Am",   [[0, 69, 2], [2, 72, 1], [3, 76, 3], [6, 74, 1], [7, 72, 1]]],
  ["D7",   [[0, 74, 5]], [[4, 69, 1], [5, 72, 1], [6, 74, 1], [7, 78, 1]]],

  // A'. The piano finishes the flute's phrases.
  ["G",    [[0, 79, 2], [2, 81, 1], [3, 79, 1], [4, 74, 3]], [[5, 67, 1], [6, 71, 2]]],
  ["D/F#", [[1, 69, 1], [2, 74, 2], [4, 78, 3], [7, 74, 1]]],
  ["Em",   [[0, 71, 2], [2, 76, 1], [3, 79, 2], [5, 83, 3, 0.86]]],
  ["D",    [[0, 81, 3], [3, 78, 2]], [[4, 74, 1], [5, 69, 1], [6, 66, 2]]],
  ["C",    [[0, 76, 2], [2, 79, 1], [3, 81, 1], [4, 83, 3], [7, 81, 1]]],
  ["G/B",  [[0, 79, 4], [4, 74, 2], [6, 71, 2]], [[2, 67, 2], [4, 62, 3]]],
  ["Am",   [[0, 72, 2], [2, 76, 3], [5, 72, 1], [6, 69, 2]]],
  ["D7",   [[0, 74, 3], [3, 72, 1], [4, 69, 2], [7, 74, 1, 0.65]]],

  // B. Piano takes the tune under sustained flute notes.
  ["Em",   [[0, 76, 3], [3, 74, 1], [4, 71, 2], [6, 67, 2]], [[1, 79, 6]]],
  ["Bm",   [[0, 66, 2], [2, 69, 2], [4, 74, 3]], [[0, 78, 4], [5, 74, 3]]],
  ["C",    [[0, 72, 2], [2, 76, 1], [3, 79, 3], [6, 76, 2]], [[0, 67, 5]]],
  ["G",    [[0, 74, 3], [3, 71, 1], [4, 67, 3]], [[4, 71, 2], [6, 74, 2]]],
  ["Am",   [[0, 69, 2], [2, 72, 2], [4, 76, 3], [7, 74, 1]], [[0, 81, 5]]],
  ["Em",   [[0, 71, 2], [2, 74, 1], [3, 76, 4]], [[0, 79, 3], [4, 71, 3]]],
  ["F",    [[0, 77, 3], [3, 76, 1], [4, 74, 2], [6, 72, 2]], [[1, 69, 6]]],
  ["D7",   [[0, 74, 4], [4, 69, 2]], [[4, 74, 2], [6, 78, 2]]],

  // C. Open up to the sixth, then leave room for the pickup.
  ["C",    [[0, 81, 3], [3, 79, 1], [4, 76, 2], [6, 79, 2]]],
  ["D",    [[0, 78, 2], [2, 74, 4]], [[4, 69, 1], [5, 74, 1], [6, 78, 2]]],
  ["Em",   [[0, 76, 2], [2, 79, 1], [3, 83, 4], [7, 81, 1]]],
  ["G/B",  [[0, 79, 3], [3, 76, 1], [4, 74, 3]], [[4, 71, 2], [6, 67, 2]]],
  ["Am",   [[0, 72, 2], [2, 74, 1], [3, 76, 3], [6, 79, 2]]],
  ["D7",   [[0, 78, 2], [2, 76, 1], [3, 74, 3], [6, 72, 2]]],
  ["G",    [[0, 71, 5]], [[2, 67, 1], [3, 71, 1], [4, 74, 3]]],
  ["D",    [[4, 69, 1, 0.65], [5, 74, 2, 0.75], [7, 78, 1, 0.87]]],
];

// Sunmeadow Valley, C major.
const VALLEY: Bar[] = [
  // A. Two quick steps up, then a skip.
  ["C",    [[0, 72, 1], [1, 74, 1], [2, 76, 2], [4, 79, 3]]],
  ["G/B",  [[0, 77, 1], [1, 76, 1], [2, 74, 2], [5, 71, 1], [6, 74, 2]]],
  ["Am",   [[0, 76, 2], [2, 79, 1], [3, 84, 3], [6, 81, 2]]],
  ["G",    [[0, 79, 3], [3, 76, 1], [4, 74, 2]], [[5, 67, 1], [6, 71, 1], [7, 74, 1]]],
  ["F",    [[0, 81, 2], [2, 79, 1], [3, 77, 1], [4, 76, 2], [6, 72, 2]]],
  ["Dm",   [[0, 74, 2], [2, 76, 1], [3, 77, 3], [6, 81, 1]]],
  ["G7",   [[0, 79, 2], [2, 77, 1], [3, 76, 1], [4, 74, 3], [7, 71, 1]]],
  ["C",    [[0, 72, 5]], [[3, 64, 1], [4, 67, 2], [6, 71, 2]]],

  // A'. Strings enter below the whistle.
  ["C",    [[0, 72, 1], [1, 74, 1], [2, 76, 2], [4, 79, 1], [5, 81, 1], [6, 79, 2]], [[0, 67, 6]]],
  ["G/B",  [[0, 77, 1], [1, 79, 1], [2, 77, 2], [4, 74, 3]], [[0, 71, 4], [4, 67, 4]]],
  ["Am",   [[0, 76, 1], [1, 79, 1], [2, 84, 3], [5, 83, 1], [6, 81, 2]], [[0, 72, 7]]],
  ["Em",   [[0, 83, 2], [2, 79, 3]], [[3, 71, 2], [5, 74, 1], [6, 76, 2]]],
  ["F",    [[0, 81, 2], [2, 84, 3], [5, 81, 1], [6, 77, 2]], [[0, 72, 4], [4, 69, 3]]],
  ["C/E",  [[0, 79, 2], [2, 77, 1], [3, 76, 3], [6, 72, 2]], [[0, 67, 6]]],
  ["Dm",   [[0, 74, 2], [2, 77, 2], [5, 81, 1], [6, 84, 2]], [[0, 69, 4], [4, 72, 4]]],
  ["G7",   [[0, 83, 3], [3, 79, 2], [6, 74, 1], [7, 79, 1]], [[0, 74, 4], [4, 71, 3]]],

  // B. Long lines over a quieter beat.
  ["F",    [[0, 81, 4], [4, 77, 2], [6, 81, 2]], [[1, 72, 3], [4, 69, 4]]],
  ["C",    [[0, 79, 3], [3, 76, 1], [4, 72, 3]], [[0, 67, 3], [3, 72, 2], [5, 76, 3]]],
  ["Em",   [[0, 76, 2], [2, 79, 2], [4, 83, 3], [7, 79, 1]], [[0, 71, 4], [4, 67, 4]]],
  ["Am",   [[0, 81, 5]], [[2, 72, 2], [4, 76, 2], [6, 79, 2]]],
  ["Dm",   [[0, 74, 2], [2, 77, 2], [4, 81, 3], [7, 77, 1]], [[0, 69, 4], [4, 72, 4]]],
  ["G",    [[0, 79, 2], [2, 83, 2], [4, 86, 4, 0.84]], [[0, 74, 6]]],
  ["C",    [[0, 84, 3], [3, 81, 1], [4, 79, 2], [6, 76, 2]], [[0, 76, 3], [3, 72, 4]]],
  ["G7",   [[0, 79, 5]], [[2, 71, 2], [4, 74, 2], [6, 77, 2]]],

  // C. A marching answer on marimba.
  ["Am",   [[0, 81, 2], [2, 81, 1], [3, 83, 1], [4, 84, 3]], [[5, 76, 1], [6, 72, 2]]],
  ["F",    [[0, 77, 2], [2, 79, 2], [4, 81, 2]], [[5, 72, 1], [6, 69, 2]]],
  ["Dm",   [[0, 77, 2], [2, 76, 1], [3, 74, 1], [4, 77, 2], [6, 81, 2]]],
  ["G",    [[0, 79, 4]], [[4, 71, 1], [5, 74, 1], [6, 79, 2]]],
  ["C/E",  [[0, 84, 2], [2, 83, 1], [3, 81, 1], [4, 79, 2], [6, 76, 2]]],
  ["F",    [[0, 81, 2], [2, 79, 1], [3, 77, 1], [4, 76, 2], [6, 72, 2]]],
  ["D7",   [[0, 74, 2], [2, 76, 1], [3, 78, 3], [6, 81, 2]]],
  ["G",    [[0, 79, 4]], [[4, 67, 1], [5, 71, 1], [6, 74, 1], [7, 71, 1]]],

  // Return the opening figure to the flute.
  ["C",    [[0, 72, 1], [1, 74, 1], [2, 76, 2], [4, 79, 3]], [[2, 67, 5]]],
  ["G",    [[0, 83, 2], [2, 79, 1], [3, 74, 3], [6, 71, 2]], [[0, 74, 3], [3, 67, 5]]],
  ["Am",   [[0, 72, 1], [1, 76, 1], [2, 81, 2], [4, 84, 2], [6, 81, 2]], [[1, 72, 6]]],
  ["Em",   [[0, 79, 5]], [[3, 71, 2], [5, 74, 1], [6, 76, 2]]],
  ["F",    [[0, 77, 1], [1, 79, 1], [2, 81, 2], [4, 79, 2], [6, 77, 2]]],
  ["C",    [[0, 76, 2], [2, 72, 3], [5, 67, 1], [6, 72, 2]]],
  ["Dm",   [[0, 74, 3], [3, 76, 1], [4, 77, 2], [6, 81, 2]]],
  ["G7",   [[0, 79, 3], [3, 74, 2], [6, 67, 1, 0.7], [7, 71, 1, 0.8]]],
];

// Driftglass Coast, F major.
const COAST: Bar[] = [
  // A. The reed leans across the beat. Kalimba echoes the last few notes.
  ["F",    [[0, 65, 2], [2, 69, 1], [3, 72, 2], [5, 69, 1], [6, 67, 2]]],
  ["Dm",   [[0, 65, 2], [2, 62, 1], [3, 65, 3]], [[5, 77, 1], [6, 74, 2]]],
  ["Bb",   [[0, 70, 2], [2, 72, 1], [3, 74, 2], [5, 72, 1], [6, 70, 2]]],
  ["C7",   [[0, 67, 2], [2, 65, 1], [3, 67, 3]], [[5, 76, 1], [6, 79, 2]]],
  ["Gm",   [[0, 70, 2], [2, 69, 1], [3, 67, 2], [5, 65, 1], [6, 62, 2]]],
  ["F/A",  [[0, 65, 2], [2, 67, 1], [3, 69, 2], [5, 72, 3]]],
  ["C7",   [[0, 70, 2], [2, 67, 2], [4, 65, 2], [6, 64, 2]]],
  ["F",    [[0, 65, 5], [7, 72, 1, 0.75]], [[3, 69, 1], [4, 72, 1], [5, 77, 2]]],

  // A'. Lift the same figure an octave.
  ["F",    [[0, 77, 2], [2, 81, 1], [3, 84, 2], [5, 81, 1], [6, 79, 2]]],
  ["Dm",   [[0, 77, 2], [2, 74, 1], [3, 77, 3]], [[4, 69, 1], [5, 72, 1], [6, 74, 2]]],
  ["Bb",   [[0, 74, 2], [2, 77, 1], [3, 82, 2], [5, 79, 1], [6, 77, 2]]],
  ["C",    [[0, 76, 2], [2, 77, 1], [3, 79, 3]], [[5, 72, 1], [6, 76, 2]]],
  ["Bb",   [[0, 82, 2], [2, 81, 1], [3, 77, 2], [5, 74, 3]]],
  ["F/A",  [[0, 72, 2], [2, 77, 1], [3, 81, 3], [6, 77, 2]]],
  ["Gm",   [[0, 79, 2], [2, 82, 1], [3, 79, 2], [5, 77, 1], [6, 74, 2]]],
  ["C7",   [[0, 76, 3], [3, 72, 2], [7, 69, 1]], [[4, 79, 1], [5, 76, 1], [6, 72, 2]]],

  // B. Let the harp roll under a glassy solo.
  ["Bb",   [[0, 82, 3], [3, 81, 1], [4, 77, 2], [6, 74, 2]], [[0, 70, 6]]],
  ["C",    [[0, 76, 3], [3, 79, 1], [4, 84, 3]], [[0, 67, 3], [3, 72, 4]]],
  ["Am",   [[0, 81, 3], [3, 79, 1], [4, 76, 2], [6, 72, 2]], [[0, 69, 5]]],
  ["Dm",   [[0, 74, 3], [3, 77, 1], [4, 81, 3]], [[3, 65, 2], [5, 69, 3]]],
  ["Gm",   [[0, 79, 2], [2, 82, 2], [4, 86, 3], [7, 84, 1]], [[0, 70, 6]]],
  ["C7",   [[0, 82, 2], [2, 79, 2], [4, 76, 3]], [[0, 72, 4], [4, 67, 4]]],
  ["F",    [[0, 77, 3], [3, 81, 1], [4, 84, 2], [6, 81, 2]], [[0, 69, 3], [3, 72, 5]]],
  ["F",    [[0, 77, 4]], [[3, 65, 2], [5, 69, 1], [6, 72, 2]]],

  // C. A descending bass and short exchanges between the boats.
  ["Bb",   [[0, 74, 2], [2, 72, 1], [3, 70, 3]], [[5, 77, 1], [6, 82, 2]]],
  ["F/A",  [[0, 72, 2], [2, 69, 1], [3, 65, 3]], [[5, 72, 1], [6, 77, 2]]],
  ["Gm",   [[0, 67, 2], [2, 70, 1], [3, 74, 3]], [[5, 79, 1], [6, 77, 2]]],
  ["F",    [[0, 72, 2], [2, 69, 1], [3, 65, 3]], [[5, 77, 1], [6, 81, 2]]],
  ["Dm",   [[0, 69, 2], [2, 72, 1], [3, 74, 2], [5, 77, 1], [6, 81, 2]]],
  ["Am",   [[0, 79, 3], [3, 76, 2], [5, 72, 3]]],
  ["Gm",   [[0, 70, 2], [2, 74, 1], [3, 77, 2], [5, 79, 3]]],
  ["C7",   [[0, 76, 4], [4, 72, 2], [7, 76, 1]]],

  // Reprise. Settle back into the lower register.
  ["F",    [[0, 77, 2], [2, 81, 1], [3, 84, 2], [5, 81, 1], [6, 77, 2]]],
  ["C",    [[0, 79, 3], [3, 76, 3]], [[4, 72, 1], [5, 76, 1], [6, 79, 2]]],
  ["Dm",   [[0, 77, 2], [2, 76, 1], [3, 74, 2], [5, 72, 1], [6, 69, 2]]],
  ["Bb",   [[0, 70, 3], [3, 74, 3]], [[5, 77, 1], [6, 74, 2]]],
  ["Gm",   [[0, 67, 2], [2, 69, 1], [3, 70, 2], [5, 74, 1], [6, 77, 2]]],
  ["C7",   [[0, 76, 2], [2, 72, 1], [3, 70, 2], [5, 67, 3]]],
  ["F",    [[0, 69, 3], [3, 72, 2], [5, 65, 2]]],
  ["C7",   [[0, 67, 4], [5, 60, 1, 0.7], [6, 64, 2, 0.8]], [[1, 76, 1], [2, 72, 2]]],
];

// Battle, D minor.
const BATTLE: Bar[] = [
  // A. Brass fanfare. The strings answer in the gaps.
  ["Dm",   [[0, 74, 2], [2, 77, 1], [3, 76, 1], [4, 74, 2], [6, 69, 2]]],
  ["Dm",   [[0, 74, 2], [2, 79, 1], [3, 81, 3]], [[4, 65, 1], [5, 69, 1], [6, 74, 2]]],
  ["Bb",   [[0, 77, 2], [2, 76, 1], [3, 74, 1], [4, 70, 2], [6, 74, 2]]],
  ["A7",   [[0, 76, 2], [2, 79, 1], [3, 81, 3]], [[4, 73, 1], [5, 76, 1], [6, 79, 2]]],
  ["Bb",   [[0, 82, 2], [2, 81, 1], [3, 79, 1], [4, 77, 2], [6, 74, 2]]],
  ["C",    [[0, 79, 2], [2, 77, 1], [3, 76, 1], [4, 74, 2], [6, 72, 2]]],
  ["Dm",   [[0, 74, 1], [1, 76, 1], [2, 77, 1], [3, 79, 1], [4, 81, 2], [6, 84, 2]]],
  ["A7",   [[0, 81, 2], [2, 79, 2], [4, 76, 2], [6, 73, 2]]],

  // A'. Push the pickup forward and turn the answer upward.
  ["Dm",   [[0, 74, 2], [2, 77, 1], [3, 79, 1], [4, 81, 3]], [[4, 69, 1], [5, 74, 1], [6, 77, 2]]],
  ["F",    [[0, 77, 1], [1, 79, 1], [2, 81, 2], [4, 84, 3], [7, 81, 1]]],
  ["Bb",   [[0, 82, 2], [2, 81, 1], [3, 79, 1], [4, 77, 3]], [[5, 70, 1], [6, 74, 2]]],
  ["A",    [[0, 81, 2], [2, 76, 2], [4, 73, 3]], [[4, 69, 1], [5, 73, 1], [6, 76, 2]]],
  ["Bb",   [[0, 82, 2], [2, 84, 1], [3, 86, 2], [5, 84, 1], [6, 82, 2]]],
  ["C",    [[0, 79, 2], [2, 81, 1], [3, 82, 1], [4, 79, 2], [6, 76, 2]]],
  ["Gm",   [[0, 79, 2], [2, 77, 2], [4, 74, 2], [6, 70, 2]]],
  ["A7",   [[0, 73, 2], [2, 76, 1], [3, 79, 1], [4, 81, 3]]],

  // B. Half time, with the high strings carrying the melody.
  ["Gm",   [[0, 79, 3], [3, 77, 1], [4, 74, 4]], [[5, 67, 1], [6, 70, 2]]],
  ["C7",   [[0, 82, 3], [3, 81, 1], [4, 79, 4]], [[5, 67, 1], [6, 72, 2]]],
  ["F",    [[0, 77, 3], [3, 76, 1], [4, 72, 2], [6, 77, 2]]],
  ["Dm",   [[0, 81, 5]], [[4, 69, 1], [5, 72, 1], [6, 74, 2]]],
  ["Bb",   [[0, 82, 2], [2, 81, 2], [4, 77, 3], [7, 74, 1]]],
  ["F",    [[0, 72, 2], [2, 77, 2], [4, 81, 4]], [[4, 69, 2], [6, 72, 2]]],
  ["Gm",   [[0, 79, 2], [2, 82, 2], [4, 86, 3], [7, 82, 1]]],
  ["A7",   [[0, 81, 4], [4, 79, 2], [6, 76, 2]]],

  // Build back to full time over a rising sequence.
  ["Dm",   [[0, 69, 2], [2, 74, 3]], [[4, 77, 1], [5, 76, 1], [6, 74, 2]]],
  ["C/E",  [[0, 72, 2], [2, 76, 3]], [[4, 79, 1], [5, 77, 1], [6, 76, 2]]],
  ["F",    [[0, 72, 2], [2, 77, 3]], [[4, 81, 1], [5, 79, 1], [6, 77, 2]]],
  ["Gm",   [[0, 74, 2], [2, 79, 3]], [[4, 82, 1], [5, 81, 1], [6, 79, 2]]],
  ["Bb",   [[0, 77, 2], [2, 82, 2], [4, 81, 1], [5, 79, 1], [6, 77, 2]]],
  ["C",    [[0, 76, 2], [2, 79, 2], [4, 84, 2], [6, 79, 2]]],
  ["A7",   [[0, 76, 2], [2, 77, 1], [3, 79, 1], [4, 81, 2], [6, 79, 2]]],
  ["A",    [[0, 81, 3], [3, 85, 3, 0.86]]],

  // C. Broad brass over moving strings.
  ["Dm",   [[0, 86, 3], [3, 84, 1], [4, 81, 3]], [[0, 74, 2], [2, 77, 2], [4, 74, 2], [6, 69, 2]]],
  ["C",    [[0, 79, 2], [2, 84, 4]], [[0, 72, 2], [2, 76, 2], [4, 79, 2], [6, 76, 2]]],
  ["Bb",   [[0, 82, 2], [2, 81, 1], [3, 79, 1], [4, 77, 2], [6, 79, 2]], [[0, 74, 4], [4, 70, 4]]],
  ["F",    [[0, 81, 2], [2, 84, 4]], [[0, 72, 2], [2, 77, 2], [4, 76, 1], [5, 77, 1], [6, 81, 2]]],
  ["Gm",   [[0, 82, 1], [1, 81, 1], [2, 79, 1], [3, 77, 1], [4, 79, 2], [6, 82, 2]]],
  ["Dm",   [[0, 81, 1], [1, 79, 1], [2, 77, 1], [3, 76, 1], [4, 77, 2], [6, 81, 2]]],
  ["Bb",   [[0, 82, 3], [3, 77, 1], [4, 74, 3]], [[4, 70, 1], [5, 74, 1], [6, 77, 2]]],
  ["A7",   [[0, 76, 3], [3, 79, 1], [4, 81, 2], [6, 73, 2]]],

  // Reprise. Shorten the calls, then leave a beat for the toms.
  ["Dm",   [[0, 74, 2], [2, 77, 1], [3, 76, 1], [4, 74, 2]], [[5, 69, 1], [6, 74, 2]]],
  ["F",    [[0, 77, 2], [2, 81, 1], [3, 84, 3]], [[5, 72, 1], [6, 77, 2]]],
  ["Bb",   [[0, 82, 2], [2, 77, 1], [3, 74, 3]], [[5, 70, 1], [6, 74, 2]]],
  ["C",    [[0, 76, 2], [2, 79, 2], [4, 84, 3]], [[5, 76, 1], [6, 79, 2]]],
  ["Gm",   [[0, 82, 2], [2, 81, 1], [3, 79, 1], [4, 74, 2], [6, 79, 2]]],
  ["Dm",   [[0, 81, 3], [3, 77, 1], [4, 74, 2], [6, 69, 2]]],
  ["A7",   [[0, 73, 1], [1, 74, 1], [2, 76, 1], [3, 77, 1], [4, 79, 2], [6, 81, 2]]],
  ["A",    [[0, 76, 2], [2, 81, 2], [4, 73, 2]]],
];

// Harmonics start at the fundamental. Cutoffs are multiples of the played pitch.
interface Voice {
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

const VOICES = {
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
};

type Instrument = keyof typeof VOICES;
type Drum = "kick" | "brush" | "shaker" | "rim" | "snare" | "hat" | "tom";
interface Step {
  seconds: number;
  notes: { voice: Instrument; midi: number; length: number; velocity: number }[];
  hits: { drum: Drum; velocity: number; rate: number }[];
}

// High Five! Two bars of brass on entry only, then a skipping eight bar
// refrain and a lighter flute variation. D7 leads back into the G pickup.
const VICTORY: Bar[] = [
  ["G",    [[0, 67, 1], [1, 71, 1], [2, 74, 1], [3, 79, 3], [6, 76, 1], [7, 79, 1]]],
  ["D7",   [[0, 81, 2], [3, 78, 1], [4, 74, 2]], [[6, 69, 1], [7, 74, 1]]],
  ["G",    [[0, 79, 2], [2, 74, 1], [3, 71, 2], [6, 74, 1], [7, 76, 1]]],
  ["G/B",  [[0, 74, 3], [4, 71, 2]], [[5, 67, 1], [6, 69, 1], [7, 71, 1]]],
  ["C",    [[0, 72, 2], [2, 76, 1], [3, 79, 2], [6, 81, 2]]],
  ["D7",   [[0, 78, 3], [4, 74, 2]], [[5, 66, 1], [6, 69, 1], [7, 74, 1]]],
  ["Em",   [[0, 79, 2], [2, 74, 1], [3, 71, 2], [6, 76, 2]]],
  ["C",    [[0, 79, 1], [1, 76, 1], [2, 72, 3]], [[5, 64, 1], [6, 67, 1], [7, 72, 1]]],
  ["D",    [[0, 74, 2], [3, 69, 1], [4, 78, 2], [6, 74, 1], [7, 78, 1]]],
  ["G",    [[0, 79, 5]], [[4, 71, 1], [5, 74, 1], [6, 79, 2]]],
  ["C",    [[0, 76, 3], [3, 72, 1], [4, 79, 3]]],
  ["G/B",  [[0, 74, 3], [4, 71, 2]], [[3, 67, 1], [6, 71, 1], [7, 74, 1]]],
  ["Am",   [[0, 76, 2], [2, 72, 1], [3, 69, 2], [6, 72, 2]]],
  ["D",    [[0, 74, 4]], [[4, 69, 1], [5, 74, 1], [6, 78, 2]]],
  ["Bm",   [[0, 78, 2], [2, 74, 1], [3, 71, 2], [6, 74, 2]]],
  ["Em",   [[0, 76, 3], [4, 79, 2], [6, 83, 2]]],
  ["Am",   [[0, 81, 2], [2, 79, 1], [3, 76, 2], [6, 72, 2]]],
  ["D7",   [[0, 74, 3], [4, 69, 1], [5, 72, 1], [6, 74, 1], [7, 78, 1]]],
];
const VICTORY_LOOP_START = 2 * 8;

function score(zone: Zone, bpm: number, swing: number, bars: Bar[]): Step[] {
  const eighth = 30 / bpm;
  const steps = Array.from({ length: bars.length * 8 }, (_, i): Step => ({
    // Borrow time from the following offbeat and ease into each eight bar cadence.
    seconds: eighth * (1 + (i % 2 ? -swing : swing) + 0.014 * Math.cos(i * Math.PI / 32)),
    notes: [],
    hits: [],
  }));

  bars.forEach(([chord, melody, answer], bar) => {
    const start = bar * 8;
    const section = Math.floor(bar / 8);
    const end = bar % 8 === 7;
    const [bass, alternate, low, mid, high, top] = CHORDS[chord];

    function play(voice: Instrument, step: number, midi: number, length: number, velocity = 1) {
      const accent = step === 0 ? 1 : step % 2 ? 0.84 : 0.93;
      steps[start + step].notes.push({ voice, midi, length: length * eighth, velocity: velocity * accent });
    }

    function phrase(voice: Instrument, line: Note[] | undefined, level = 1) {
      for (const [step, midi, length, velocity = 1] of line ?? []) {
        play(voice, step, midi, length, level * velocity);
      }
    }

    function hit(drum: Drum, step: number, velocity: number, rate = 1) {
      steps[start + step].hits.push({ drum, velocity, rate });
    }

    if (zone === "town") {
      const solo = section === 2;
      phrase(solo ? "piano" : "flute", melody);
      phrase(solo ? "flute" : "piano", answer, 0.61);
      play("bass", 0, bass, end ? 4 : 5.5, 0.8);
      if (!end) play("bass", 6, alternate, 1.7, 0.52);
      play("piano", 0, low, 4, 0.42);
      play("harp", 1, mid, 2.5, 0.67);
      play("harp", 3, high, 2.5, 0.63);
      if (!end) {
        play("harp", 4, bar % 2 ? mid : top, 2, 0.5);
        play("harp", 6, bar % 2 ? low : high, 2, 0.44);
      }
      if (section || bar >= 4) {
        play("strings", 0, mid, 7, 0.31);
        if (section === 3) play("strings", 0, high, 7, 0.24);
      }
    } else if (zone === "victory") {
      const intro = start < VICTORY_LOOP_START;
      const light = bar >= 10;
      phrase(intro ? "brass" : light ? "flute" : "mallet", melody, intro ? 1 : 0.92);
      phrase(light ? "mallet" : "piano", answer, 0.72);
      play("bass", 0, bass, 1.9, 0.86);
      play("bass", 4, alternate, 1.6, 0.76);
      if (!light) play("bass", 7, bass + 12, 0.8, 0.5);
      for (const beat of [2, 6]) {
        play("piano", beat, low, 1, 0.48);
        play("piano", beat, high, 1, 0.46);
        hit(intro ? "snare" : "brush", beat, 0.65);
      }
      play("strings", 0, mid, 6, 0.34);
      hit("kick", 0, 0.68);
      if (!light) hit("kick", 4, 0.46);
      if (bar === 1 || bar === bars.length - 1) hit("snare", 7, 0.46);
      else for (const beat of [1, 5]) hit("shaker", beat, 0.5);
    } else if (zone === "valley") {
      const open = section === 2;
      phrase("flute", melody);
      phrase(section === 0 || section === 3 ? "mallet" : "strings", answer, 0.62);
      play("bass", 0, bass, open ? 3.6 : 1.6, 0.88);
      play("bass", 4, alternate, open ? 3 : 1.6, 0.8);
      if (!open) {
        play("bass", 3, bass + 12, 0.8, 0.48);
        if (!end) play("bass", 6, bass + 12, 1.35, 0.6);
      }
      for (const beat of [1, 5]) {
        play("harp", beat, low, 1.5, 0.68);
        play("harp", beat, beat === 1 ? high : mid, 1.4, 0.6);
        hit("shaker", beat, 0.47);
      }
      play("mallet", 0, mid, 2, 0.57);
      if (!end) play("mallet", bar % 2 ? 4 : 3, high, 2, 0.54);
      if (!open && !end) play("mallet", 7, top, 1, 0.43);
      hit("kick", 0, 0.58);
      if (!open) hit("kick", 4, 0.43);
      hit("brush", 2, 0.64);
      hit("brush", 6, 0.72);
      if (end) hit("rim", 7, 0.53);
    } else if (zone === "coast") {
      const solo = section === 2;
      phrase(solo ? "mallet" : "reed", melody);
      phrase(solo ? "reed" : "mallet", answer, 0.65);
      play("bass", 0, bass, 2.6, 0.95);
      play("bass", 3, alternate, 1.45, 0.87);
      play("bass", 5, bar % 2 ? bass : bass + 12, 2.4, 0.82);
      const roll = bar % 2 ? [low, mid, high, top, high, mid] : [low, mid, high, mid, top, high];
      [0, 1, 2, 4, 5, 6].forEach((beat, i) => play("harp", beat, roll[i], 1.9, 0.51));
      if (!solo && !end) {
        play("mallet", 3, high, 1.5, 0.52);
        play("mallet", 6, mid, 1.5, 0.46);
      }
      hit("kick", 0, 0.58);
      hit("kick", 5, 0.4);
      hit("rim", 4, 0.72);
      for (const beat of [1, 3, 5, 7]) hit("shaker", beat, beat % 4 === 1 ? 0.53 : 0.8);
      if (end) hit("brush", 7, 0.7);
    } else {
      const quiet = section === 2;
      const build = section === 3;
      const drive = quiet ? 0.78 : build ? 0.74 + (bar % 8) * 0.036 : 1;
      phrase(quiet ? "strings" : "brass", melody, drive);
      phrase(quiet ? "brass" : "strings", answer, 0.72);
      const line = bar % 2 ? [bass, bass, alternate, bass + 12, bass, alternate, bass + 12, alternate]
        : [bass, bass + 12, bass, alternate, bass, bass + 12, alternate, bass + 12];
      const halfTime = quiet || (build && bar % 8 < 4);
      for (let beat = 0; beat < 8; beat += halfTime ? 2 : 1) {
        play("bass", beat, line[beat], halfTime ? 1.75 : 0.88, drive);
      }
      play("strings", 0, low, halfTime ? 7 : 2.6, 0.51);
      play("strings", halfTime ? 0 : 3, mid, halfTime ? 7 : 2, 0.52);
      if (!halfTime) play("strings", 6, high, 1.6, 0.49);
      hit("kick", 0, drive);
      if (!halfTime && !end) hit("kick", 3, 0.73);
      if (halfTime) {
        hit("snare", 4, 0.8);
      } else {
        hit("kick", 4, 0.88);
        hit("snare", 2, drive);
        if (!end) hit("snare", 6, drive);
      }
      for (const beat of [1, 3, 5, 7]) {
        if (end && beat > 3) break;
        hit("hat", beat, drive * (beat % 4 === 1 ? 0.62 : 0.9));
      }
      if (end && (build || section === 5)) {
        hit("snare", 3, 0.56);
        hit("tom", 5, 0.73, 1.42);
        hit("tom", 6, 0.86, 1.15);
        hit("tom", 7, 1, 0.85);
      } else if (end) {
        hit("tom", 6, 0.85, 1.2);
        hit("snare", 7, 0.81);
      }
    }
  });
  return steps;
}

const TRACKS = {
  town: score("town", 96, 0.026, TOWN),
  valley: score("valley", 124, 0.085, VALLEY),
  coast: score("coast", 116, 0.055, COAST),
  victory: score("victory", 138, 0.09, VICTORY),
  battle: score("battle", 148, 0.008, BATTLE),
};

// Bake the drum skins, filtered noise and flute air once per context.
function makeSamples(ctx: AudioContext) {
  const rate = ctx.sampleRate;
  function sample(pitch: number, sweep: number, body: number, noise: number,
                  low: number, high: number, decay: number, attack = 0.002) {
    const buffer = ctx.createBuffer(1, Math.ceil(rate * decay * 8), rate);
    const data = buffer.getChannelData(0);
    const slow = 1 - Math.exp(-2 * Math.PI * low / rate);
    const fast = 1 - Math.exp(-2 * Math.PI * high / rate);
    let bass = 0;
    let treble = 0;
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const white = Math.random() * 2 - 1;
      bass += slow * (white - bass);
      treble += fast * (white - treble);
      phase += 2 * Math.PI * (pitch + sweep * Math.exp(-t / 0.022)) / rate;
      const tone = body * Math.sin(phase) + noise * (treble - bass);
      data[i] = tone * Math.min(1, t / attack) * Math.exp(-t / decay);
    }
    return buffer;
  }

  return {
    kick: sample(50, 112, 0.32, 0.09, 140, 1700, 0.061),
    tom: sample(114, 55, 0.23, 0.12, 250, 2100, 0.065),
    rim: sample(465, 90, 0.1, 0.16, 850, 4200, 0.017),
    snare: sample(178, 70, 0.127, 0.37, 660, 6800, 0.049),
    brush: sample(0, 0, 0, 0.24, 750, 4400, 0.058, 0.014),
    shaker: sample(0, 0, 0, 0.22, 3500, 9600, 0.028, 0.009),
    hat: sample(0, 0, 0, 0.28, 4600, 12500, 0.023),
    air: sample(0, 0, 0, 0.075, 1100, 4400, 0.045, 0.02),
  };
}

// Lightweight zero-FFT damped stereo room (early reflections + warm cross-fed tail + 2 stereo taps).
// Avoids continuous stereo ConvolverNode FFT work that causes audio cutouts on older laptop CPUs.
function makeRoom(ctx: AudioContext, input: AudioNode, mix: AudioNode): AudioNode[] {
  const nodes: AudioNode[] = [];
  const highPass = ctx.createBiquadFilter();
  highPass.type = "highpass";
  highPass.frequency.value = 240;
  const warmth = ctx.createBiquadFilter();
  warmth.type = "lowpass";
  warmth.frequency.value = 3400;
  input.connect(highPass).connect(warmth);
  nodes.push(highPass, warmth);

  const canPan = typeof ctx.createStereoPanner === "function";
  const connectPanned = (src: AudioNode, pan: number, level: number) => {
    const send = ctx.createGain();
    send.gain.value = level;
    nodes.push(send);
    if (canPan) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      src.connect(send).connect(stereo).connect(mix);
      nodes.push(stereo);
    } else {
      src.connect(send).connect(mix);
    }
  };

  // Warm early reflections (prime-ish tap spacing prevents metallic comb ringing)
  const tapA = ctx.createDelay(0.5);
  tapA.delayTime.value = 0.043;
  const tapB = ctx.createDelay(0.5);
  tapB.delayTime.value = 0.071;
  const tailL = ctx.createDelay(0.5);
  tailL.delayTime.value = 0.113;
  const tailR = ctx.createDelay(0.5);
  tailR.delayTime.value = 0.167;
  const dampL = ctx.createBiquadFilter();
  dampL.type = "lowpass";
  dampL.frequency.value = 2200;
  const dampR = ctx.createBiquadFilter();
  dampR.type = "lowpass";
  dampR.frequency.value = 2100;
  const fbLtoR = ctx.createGain();
  fbLtoR.gain.value = 0.26;
  const fbRtoL = ctx.createGain();
  fbRtoL.gain.value = 0.24;

  warmth.connect(tapA);
  warmth.connect(tapB);
  warmth.connect(tailL);
  warmth.connect(tailR);

  // Cross-coupled damped tail (loop gain ~0.062 per round trip -> smooth ~0.75s decay, zero FFT!)
  tailL.connect(dampL).connect(fbLtoR).connect(tailR);
  tailR.connect(dampR).connect(fbRtoL).connect(tailL);

  connectPanned(tapA, -0.45, 0.052);
  connectPanned(tapB, 0.45, 0.044);
  connectPanned(dampL, -0.72, 0.056);
  connectPanned(dampR, 0.72, 0.052);
  nodes.push(tapA, tapB, tailL, tailR, dampL, dampR, fbLtoR, fbRtoL);

  // Two finite musical echo taps let the phrases breathe across a change of tempo.
  for (const [seconds, pan, level] of [[0.228, -0.65, 0.078], [0.456, 0.65, 0.042]]) {
    const delay = ctx.createDelay(0.6);
    delay.delayTime.value = seconds;
    warmth.connect(delay);
    connectPanned(delay, pan, level);
    nodes.push(delay);
  }

  return nodes;
}

class Ensemble {
  readonly input: GainNode;
  private readonly compressor: DynamicsCompressorNode;
  private readonly roomNodes: AudioNode[];
  private readonly waves = new Map<Instrument, PeriodicWave>();
  private readonly samples: ReturnType<typeof makeSamples>;
  private readonly sources = new Set<AudioScheduledSourceNode>();

  constructor(readonly ctx: AudioContext, readonly dest: AudioNode) {
    this.samples = makeSamples(ctx);

    this.input = ctx.createGain();
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -13;
    this.compressor.knee.value = 10;
    this.compressor.ratio.value = 3;
    this.compressor.attack.value = 0.006;
    this.compressor.release.value = 0.19;
    this.input.connect(this.compressor).connect(dest);
    this.roomNodes = makeRoom(ctx, this.input, this.compressor);

    for (const name of Object.keys(VOICES) as Instrument[]) {
      const sine = new Float32Array([0, ...VOICES[name].harmonics]);
      this.waves.set(name, ctx.createPeriodicWave(new Float32Array(sine.length), sine));
    }
  }

  private schedule(source: AudioScheduledSourceNode, time: number, stop: number, cleanupNodes?: AudioNode[]) {
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      try {
        source.disconnect();
      } catch {
        // ignore already disconnected
      }
      if (cleanupNodes) {
        for (const node of cleanupNodes) {
          try {
            node.disconnect();
          } catch {
            // ignore already disconnected
          }
        }
      }
    };
    source.start(time);
    source.stop(Math.max(time + 0.01, stop));
  }

  private sample(name: Drum | "air", time: number, volume: number, rate: number, dest: AudioNode) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.samples[name];
    source.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(dest);
    this.schedule(source, time, time + source.buffer.duration / rate, [gain]);
  }

  private note(note: Step["notes"][number], time: number, channel: GainNode) {
    const { ctx } = this;
    const { voice, midi, length, velocity } = note;
    const preset: Voice = VOICES[voice];
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const volume = Math.max(0.0005, preset.level * (preset.cents ? 0.74 : 1) * velocity * (0.94 + Math.random() * 0.06));
    const peak = time + Math.min(preset.attack, Math.max(0.004, length * 0.32));
    const gate = Math.max(peak + 0.015, time + length * (length < 0.36 ? 0.82 : 0.94));
    const end = gate + preset.release;
    const filter = ctx.createBiquadFilter();
    filter.Q.value = -2;
    filter.frequency.setValueAtTime(Math.min(5200, hz * preset.bright * (0.7 + velocity * 0.4)), time);
    filter.frequency.setTargetAtTime(Math.min(3100, hz * preset.warm), peak, Math.min(0.14, preset.decay * 0.3));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, peak);
    const sustain = Math.max(
      0.0001,
      volume * (preset.sustain + (1 - preset.sustain) * Math.exp((peak - gate) / preset.decay)),
    );
    env.gain.exponentialRampToValueAtTime(sustain, gate);
    env.gain.exponentialRampToValueAtTime(0.00001, end);

    filter.connect(env).connect(channel);
    const cleanupNodes: AudioNode[] = [filter, env];

    let depth: GainNode | undefined;
    if (preset.vibrato && length > 0.46) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 4.7 + Math.random() * 0.65;
      depth = ctx.createGain();
      depth.gain.setValueAtTime(0, time + 0.16);
      depth.gain.linearRampToValueAtTime(preset.vibrato, time + 0.41);
      lfo.connect(depth);
      this.schedule(lfo, time + 0.16, end, [depth]);
    }

    const wave = this.waves.get(voice)!;
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave);
    osc.frequency.value = hz;
    depth?.connect(osc.detune);
    osc.connect(filter);

    if (preset.cents) {
      // Unequal levels keep the fundamental audible when the oscillators drift out of phase.
      const chorus = ctx.createGain();
      chorus.gain.value = 0.43;
      chorus.connect(filter);
      const osc2 = ctx.createOscillator();
      osc2.setPeriodicWave(wave);
      osc2.frequency.value = hz;
      osc2.detune.value = preset.cents;
      depth?.connect(osc2.detune);
      osc2.connect(chorus);
      this.schedule(osc2, time, end, [chorus]);
    }

    this.schedule(osc, time, end, cleanupNodes);
    if (voice === "flute") this.sample("air", time, velocity, 1, channel);
  }

  createZoneChannels(): {
    root: GainNode;
    voices: Map<Instrument, GainNode>;
    drums: Record<"center" | "left" | "right", GainNode>;
    disconnectAll: () => void;
  } {
    const { ctx } = this;
    const root = ctx.createGain();
    root.gain.value = 0;

    // Route through per-voice stereo buses into the single zone fade-in/fade-out root gain.
    const canPan = typeof ctx.createStereoPanner === "function";
    const voices = new Map<Instrument, GainNode>();
    const toDisconnect: AudioNode[] = [root];

    for (const name of Object.keys(VOICES) as Instrument[]) {
      const bus = ctx.createGain();
      bus.gain.value = 1;
      if (canPan && VOICES[name].pan !== 0) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = VOICES[name].pan;
        bus.connect(pan).connect(root);
        toDisconnect.push(bus, pan);
      } else {
        bus.connect(root);
        toDisconnect.push(bus);
      }
      voices.set(name, bus);
    }

    const makeDrumBus = (panVal: number): GainNode => {
      const bus = ctx.createGain();
      bus.gain.value = 1;
      if (canPan && panVal !== 0) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = panVal;
        bus.connect(pan).connect(root);
        toDisconnect.push(bus, pan);
      } else {
        bus.connect(root);
        toDisconnect.push(bus);
      }
      return bus;
    };

    const drums = {
      center: makeDrumBus(0),
      left: makeDrumBus(-0.19),
      right: makeDrumBus(0.32),
    };

    root.connect(this.input);

    return {
      root,
      voices,
      drums,
      disconnectAll: () => {
        for (const node of toDisconnect) {
          try {
            node.disconnect();
          } catch {
            // ignore
          }
        }
      },
    };
  }

  play(
    step: Step,
    time: number,
    zoneChannels: {
      voices: Map<Instrument, GainNode>;
      drums: Record<"center" | "left" | "right", GainNode>;
    },
  ) {
    for (const note of step.notes) {
      const bus = zoneChannels.voices.get(note.voice);
      if (bus) this.note(note, time + Math.random() * 0.009, bus);
    }
    for (const { drum, velocity, rate } of step.hits) {
      const panKey = drum === "kick" ? "center" : drum === "hat" || drum === "shaker" ? "right" : "left";
      this.sample(drum, time, velocity, rate * (0.98 + Math.random() * 0.04), zoneChannels.drums[panKey]);
    }
  }

  dispose() {
    for (const source of this.sources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // ignore
      }
    }
    this.sources.clear();
    for (const node of this.roomNodes) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    try {
      this.input.disconnect();
      this.compressor.disconnect();
    } catch {
      // ignore
    }
  }
}

export class ZoneMusicSynth {
  private ensemble: Ensemble | null = null;
  private zone: MusicZone = "none";
  private paused = false;
  private activeChannels: ReturnType<Ensemble["createZoneChannels"]> | null = null;
  private fadingTimers = new Set<ReturnType<typeof setTimeout>>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;

  attach(ctx: AudioContext, dest: AudioNode): void {
    if (this.disposed || (this.ensemble?.ctx === ctx && this.ensemble.dest === dest)) return;
    this.detach();
    this.ensemble = new Ensemble(ctx, dest);
    this.transition();
  }

  setZone(zone: MusicZone): void {
    if (this.disposed || zone === this.zone) return;
    this.zone = zone;
    this.transition();
  }

  getZone(): MusicZone {
    return this.zone;
  }

  /** Pause scheduling completely when music is muted or the tab is hidden to save laptop CPU. */
  setPaused(paused: boolean): void {
    if (this.disposed || paused === this.paused) return;
    this.paused = paused;
    this.transition();
  }

  private fadeOutActiveChannel(ctx: AudioContext) {
    const prev = this.activeChannels;
    if (!prev) return;
    this.activeChannels = null;
    prev.root.gain.setTargetAtTime(0, ctx.currentTime, 0.095);
    const cleanupTimer = setTimeout(() => {
      this.fadingTimers.delete(cleanupTimer);
      prev.disconnectAll();
    }, 650);
    this.fadingTimers.add(cleanupTimer);
  }

  private transition() {
    const ensemble = this.ensemble;
    if (!ensemble) return;
    const { ctx } = ensemble;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;

    // A separate gain tree per entrance fades notes already in the lookahead, then disconnects cleanly.
    this.fadeOutActiveChannel(ctx);
    if (this.zone === "none" || this.paused) return;

    const track = TRACKS[this.zone];
    const channels = ensemble.createZoneChannels();
    this.activeChannels = channels;
    channels.root.gain.setTargetAtTime(1, ctx.currentTime, 0.075);

    let step = 0;
    let next = ctx.currentTime + 0.04;
    // Generous 0.75s lookahead lets Web Audio's C++ thread play seamlessly across main-thread frame hitches.
    const LOOKAHEAD_SEC = 0.75;
    const tick = () => {
      if (this.disposed || this.paused || ctx.state !== "running") return;
      const now = ctx.currentTime;
      // Resume the phrase after a long stall without bursting overdue notes.
      if (next < now + 0.01) next = now + 0.03;
      while (next < now + LOOKAHEAD_SEC) {
        ensemble.play(track[step], next, channels);
        next += track[step].seconds;
        if (++step === track.length) step = this.zone === "victory" ? VICTORY_LOOP_START : 0;
      }
    };
    tick();
    this.timer = setInterval(tick, 100);
  }

  private detach() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    for (const t of this.fadingTimers) clearTimeout(t);
    this.fadingTimers.clear();
    if (this.activeChannels) {
      this.activeChannels.disconnectAll();
      this.activeChannels = null;
    }
    this.ensemble?.dispose();
    this.ensemble = null;
  }

  dispose(): void {
    this.disposed = true;
    this.detach();
  }
}
