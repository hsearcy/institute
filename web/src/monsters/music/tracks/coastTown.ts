import { buildSteps, type Bar, type Note, type ZoneTrackDefinition } from "../types";

// Saltpray Post. Transcribed from the Sound recording on the eighth note grid.
const HARBOR: Bar[] = [
  // A. The harp starts each call before the reed comes in.
  ["D",    [[3, 69, 0.7, 0.84], [4, 74, 2], [6, 76, 2, 0.91]]],
  ["Bm",   [[0, 74, 4]], [[4, 59, 1.6], [6, 54, 1.6]]],
  ["G",    [[3, 78, 0.7, 0.72], [4, 79, 2], [6, 83, 2, 0.9]]],
  ["D/F#", [[0, 81, 3], [3, 78, 4.5, 0.86]], [[5, 57, 1], [6, 59, 1], [7, 62, 1]]],
  ["Em7",  [[3, 74, 1], [4, 76, 2], [6, 79, 2]]],
  ["D",    [[0, 78, 3.5], [4, 74, 1, 0.78]], [[6, 59, 1], [7, 57, 1]]],
  ["Em7",  [[3, 74, 1], [4, 76, 2], [6, 74, 2]]],
  ["A7",   [[0, 73, 3], [3, 76, 4]], [[5, 57, 1], [6, 59, 1], [7, 62, 1]]],

  // A'. The strings sustain the inner voice under the replies.
  ["Dmaj7", [[3, 73, 1], [4, 74, 2], [6, 73, 2]]],
  ["Bm7",   [[0, 71, 4], [4, 69, 1.8]], [[4, 59, 1], [6, 54, 1], [7, 71, 1, 0.7]]],
  ["G",     [[3, 78, 1], [4, 79, 2], [6, 81, 2]]],
  ["D/F#",  [[0, 78, 3], [3, 74, 4]], [[5, 57, 1], [6, 59, 1], [7, 62, 1]]],
  ["Em7",   [[3, 71, 1], [4, 69, 2], [6, 71, 2]]],
  ["D",     [[0, 74, 2], [2, 76, 1], [3, 69, 3]], [[6, 59, 1], [7, 57, 1]]],
  ["Em7",   [[3, 76, 1], [4, 73, 2, 0.81], [6, 78, 2]]],
  ["A7",    [[0, 76, 3], [3, 73, 4]], [[5, 61, 1], [7, 64, 1]]],

  // B. The flute and reed trade the ends of the phrases.
  ["Bm",   [[3, 78, 1], [4, 74, 2], [6, 73, 2]]],
  ["F#m",  [[0, 81, 3], [3, 78, 3], [6, 69, 2, 0.8]]],
  ["G",    [[3, 71, 3], [6, 74, 2]]],
  ["D",    [[0, 69, 3, 0.7], [4, 69, 2], [6, 74, 2]], [[5, 57, 1], [6, 59, 1], [7, 62, 1]]],
  ["Em7",  [[3, 74, 1], [4, 79, 2], [6, 78, 2]]],
  ["F#m",  [[0, 73, 3], [3, 81, 2], [6, 73, 2]]],
  ["G",    [[3, 71, 1], [4, 74, 2], [6, 79, 1], [7, 76, 1]]],
  ["A7",   [[0, 73, 4], [4, 76, 4]], [[5, 57, 1], [6, 62, 1], [7, 64, 1]]],

  // C. The opening call returns above a moving bass.
  ["D",    [[3, 69, 0.7, 0.84], [4, 74, 2], [6, 76, 2, 0.91]]],
  ["Bm7",  [[0, 74, 4]], [[4, 59, 1], [6, 57, 2]]],
  ["G/B",  [[3, 74, 1], [4, 71, 2], [6, 74, 2]]],
  ["A",    [[0, 69, 4], [4, 73, 2, 0.82]], [[6, 57, 2]]],
  ["Em7",  [[3, 79, 1], [4, 76, 2], [6, 71, 2]]],
  ["D",    [[0, 74, 2], [2, 76, 1], [3, 74, 3]], [[6, 59, 1], [7, 57, 1]]],
  ["Em7",  [[3, 76, 1], [4, 73, 2, 0.81], [6, 78, 2]]],
  ["A7",   [[0, 76, 3], [3, 73, 3.5, 0.88]], [[5, 61, 1], [7, 64, 1]]],
];

// Bass changes within a bar, including the A/C# under the opening call.
const descent: Note[] = [[4, 37, 2], [6, 45, 1.7]];
const turn: Note[] = [[2, 42, 1.8], [4, 43, 1.8], [6, 40, 1.8]];
const WALKS: Partial<Record<number, Note[]>> = {
  0: descent,
  2: [[6, 40, 1.8]],
  3: [[6, 38, 1.8]],
  4: turn,
  8: [[4, 42, 2], [6, 45, 1.7]],
  10: [[6, 40, 1.8]],
  11: [[6, 43, 1.8]],
  12: turn,
  18: turn,
  19: [[6, 42, 1.8]],
  24: descent,
  25: [[6, 42, 1.8]],
  26: [[2, 47, 3.6], [6, 49, 2]],
  29: [[2, 37, 1.8], [4, 35, 3.6]],
  30: [[4, 43, 1.8], [6, 47, 1.8]],
  31: [[2, 47, 1.8], [4, 49, 1.8], [6, 40, 1.8]],
};

export const TRACK_TOWN_COAST: ZoneTrackDefinition = {
  id: "town_coast",
  title: "Saltpray Post",
  key: "D major",
  bpm: 102,
  swing: 0.055,
  bars: HARBOR,
  steps: buildSteps(102, 0.055, HARBOR, ({ bar, section, chordName, bass, low, mid, high, top, melody, answer, play, phrase, hit }) => {
    const bridge = section === 2;
    const strings = section === 1 || section === 3;
    const walk = WALKS[bar];
    const level = [1.6, 1.76, 1.22, 1.85][section];
    for (const [step, midi, length, velocity = 1] of melody) {
      const flute = bridge && (bar % 2 === 0 || step === 0);
      play(flute ? "flute" : "reed", step, midi, length, (flute ? 0.94 : level) * velocity);
    }
    phrase("lute", answer, 1.18);
    play("bass", 0, bar === 26 ? 43 : bass, walk?.[0][0] ?? 6, bridge ? 1 : 1.2);
    phrase("bass", walk);

    if (chordName === "A7") {
      if (!strings) play("harp", 1, high, 1.5, 0.62);
      play("harp", 2, mid, 1.6, 0.77);
      if (!strings) play("harp", 3, low, 2, 0.72);
    } else if (chordName === "A") {
      play("harp", 2, mid, 1.5, 0.77);
    } else {
      play("harp", 1, chordName === "Bm" ? 71 : top, 1.5, 0.71);
      play("harp", 2, high, 1.6, 0.9);
      play("harp", 3, chordName === "Em7" ? 64 : mid, 2.3, 0.76);
    }
    if (strings) {
      const inner = chordName === "A7" || chordName === "A" ? 66 : high;
      const swell = bar % 2 === 0;
      play("strings", swell ? 3 : 0, inner, swell ? 4.5 : 6.5, section === 1 ? 0.66 : 0.78);
      if (chordName === "Em7") play("strings", 3, top, 2.5, 0.48);
    }
    if (bar % 2 === 0) hit("rim", 0, 0.22);
    hit("shaker", 2, 0.29);
    hit("brush", 4, bridge ? 0.26 : 0.38);
    hit("shaker", 6, 0.34);
  }),
};
