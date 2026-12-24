import { buildSteps, type Bar, type ZoneTrackDefinition } from "../types";

// Transcribed from the two Sound recordings on the engine's eighth note grid.
const FLUTE_THEME: Bar[] = [
  ["Dm7",   [[0, 81, 2], [2, 77, 2, 0.76], [4, 81, 2], [6, 79, 2]]],
  ["C",     [[0, 76, 6, 0.8]]],
  ["G",     [[0, 86, 2], [2, 83, 2], [4, 79, 4]]],
  ["Am",    [[0, 84, 4], [4, 81, 2], [6, 84, 2]]],
  ["G",     [[0, 86, 2], [2, 83, 2], [4, 79, 2], [6, 86, 2]]],
  ["C",     [[0, 84, 3], [4, 84, 2], [6, 88, 2, 0.81]]],
  ["Dsus4", [[0, 86, 7.8, 0.87]]],
  ["D7",    [[0, 81, 3]]],
];

const OUTPOST: Bar[] = [
  ...FLUTE_THEME,

  // A'. The horn enters under the longer flute notes.
  ...FLUTE_THEME.map<Bar>(([chord, melody], bar) => {
    if (bar === 1 || bar === 5) return [chord, melody, [[2, 67, 6], [2, 74, 2], [4, 72, 4]]];
    if (bar === 3) return [chord, melody, [[2, 69, 6]]];
    return [chord, melody];
  }),

  // B. Exposed horn over a much lighter strum.
  ["Dm7",   [[0, 77, 6], [6, 81, 2]]],
  ["C",     [[0, 76, 7.8, 0.78]]],
  ["G/B",   [[0, 74, 6], [6, 77, 2]]],
  ["Am",    [[0, 76, 4], [6, 69, 2]]],
  ["G",     [[0, 72, 6], [6, 74, 1], [7, 72, 1]]],
  ["Am",    [[0, 69, 7.8]]],
  ["Dsus4", [[0, 72, 6], [6, 74, 1], [7, 72, 1]]],
  ["D7",    [[0, 69, 7]]],

  // C. Short exchanges with mallet accents.
  ["Dm7",   [[0, 81, 2], [2, 77, 2], [4, 74, 2], [6, 69, 2]]],
  ["C",     [[0, 79, 4]], [[4, 69, 2], [6, 72, 2]]],
  ["G",     [[2, 74, 2], [4, 83, 2], [6, 79, 2]], [[0, 67, 2]]],
  ["Am",    [[0, 76, 4]], [[4, 69, 2], [6, 72, 2]]],
  ["G",     [[2, 79, 1], [3, 74, 1], [4, 79, 2], [6, 81, 1], [7, 83, 1]], [[0, 67, 2]]],
  ["Am",    [[0, 76, 4], [4, 72, 2]], [[6, 69, 2]]],
  ["Dsus4", [[2, 81, 2], [4, 86, 2], [6, 83, 1], [7, 84, 1]], [[0, 74, 6]]],
  ["D",     [[0, 81, 6]], [[4, 69, 2], [6, 72, 2, 0.86]]],
];

export const TRACK_TOWN_CINDER: ZoneTrackDefinition = {
  id: "town_cinder",
  title: "Redrock Outpost",
  key: "D Mixolydian",
  bpm: 98,
  swing: 0.05,
  bars: OUTPOST,
  steps: buildSteps(98, 0.05, OUTPOST, ({ section, chordName, bass, low, mid, high, melody, answer = [], play, phrase, hit }) => {
    const solo = section === 2;
    phrase(solo ? "brass" : "flute", melody, solo ? 1.06 : 0.94);
    phrase("brass", answer, section === 1 ? 0.6 : 1.02);
    if (section < 2) play("bass", 0, bass, 7.8, 1.08);
    const strum = section < 2 ? 0.65 : 0.49;
    if (bass + 12 !== low) play("lute", 0, bass + 12, 5, strum);
    // Keep the third below the horn's sustained suspension.
    play("lute", 0, low, 4, solo && chordName === "G" ? 0.18 : strum);
    play("lute", 0, mid, 4, strum);
    play("lute", 0, high, 4, strum);
    if (section === 3) {
      for (const [step, pitch] of [...melody, ...answer]) {
        if (step === 0 || step === 4) play("mallet", step + 1, pitch, 1, 0.55);
      }
    }
    for (const step of [0, 4]) {
      hit("brush", step, 0.32);
      hit("shaker", step + 3, 0.4);
    }
    if (section === 1) hit("rim", 4, 0.55);
  }),
};

const BASIN: Bar[] = [
  // A. Long brass calls over the much faster lute.
  ["Em7", [[0, 64, 6], [6, 67, 2]]],
  ["Em7", [[0, 67, 7]]],
  ["D",   [[0, 66, 6], [6, 62, 2]]],
  ["C",   [[0, 64, 6]]],
  ["Em7", [[0, 67, 6], [6, 64, 1]]],
  ["Bm",  [[0, 62, 7]]],
  ["Am",  [[0, 64, 6], [6, 60, 2]]],
  ["B7",  [[0, 59, 6]]],

  // A'. Higher reed calls and descending replies.
  ["Em7", [[0, 71, 6], [6, 74, 2]]],
  ["Em7", [[0, 71, 7]]],
  ["D",   [[0, 74, 1], [1, 72, 1], [2, 71, 2], [4, 69, 2], [6, 67, 2]]],
  ["C",   [[0, 69, 6]]],
  ["Em7", [[0, 71, 6], [6, 74, 2]]],
  ["Bm",  [[0, 76, 7]]],
  ["Am",  [[0, 74, 2], [2, 76, 4], [6, 74, 2]]],
  ["B7",  [[0, 71, 6]]],

  // B. Sustained strings across the mesa.
  ["Em",  [[0, 76, 7]], [[0, 64, 8], [2, 71, 6]]],
  ["Em7", [[0, 79, 8]], [[0, 71, 7], [3, 74, 5]]],
  ["D",   [[0, 78, 6], [6, 74, 2]], [[1, 66, 6], [3, 69, 4]]],
  ["C",   [[0, 76, 8]], [[0, 60, 6], [3, 72, 5]]],
  ["Em",  [[0, 76, 7]], [[0, 64, 8], [2, 71, 6]]],
  ["Bm7", [[0, 81, 6], [6, 74, 2]], [[1, 71, 7], [4, 57, 4]]],
  ["Am",  [[1, 72, 7]], [[1, 69, 7], [2, 84, 6]]],
  ["B7",  [[0, 75, 7]], [[2, 69, 5]]],

  // C. The lower string line comes forward as the drums build.
  ["Em",  [[0, 64, 5], [5, 71, 2], [7, 64, 1]], [[1, 59, 6]]],
  ["Em7", [[1, 74, 1], [2, 79, 2], [4, 74, 1], [5, 71, 1], [6, 74, 1], [7, 79, 1]], [[0, 71, 7]]],
  ["D",   [[1, 66, 2], [3, 69, 1], [4, 74, 4]], [[0, 62, 7]]],
  ["C",   [[0, 64, 4], [4, 72, 4]], [[0, 55, 7], [6, 76, 2]]],
  ["Em",  [[0, 64, 2], [2, 71, 1], [3, 64, 1], [4, 71, 3], [7, 64, 1]], [[0, 59, 7]]],
  ["Bm7", [[0, 71, 1], [1, 66, 1], [2, 71, 1], [3, 66, 1], [4, 74, 1], [5, 71, 1], [6, 74, 2]], [[0, 59, 6]]],
  ["Am",  [[0, 69, 1], [1, 67, 1], [2, 69, 2], [4, 81, 1], [5, 64, 1], [6, 69, 2]], [[3, 72, 4]]],
  ["B7",  [[0, 63, 2], [2, 75, 3], [5, 69, 1], [6, 67, 1], [7, 69, 1]], [[1, 69, 4]]],

  // Reprise. The plucked figure changes under the reed.
  ["Em7", [[0, 59, 6], [6, 64, 2]]],
  ["Em7", [[0, 67, 6], [6, 66, 1], [7, 64, 1]]],
  ["D",   [[0, 66, 1], [1, 67, 1], [2, 66, 1], [3, 62, 1], [4, 64, 2], [6, 62, 2]]],
  ["C",   [[0, 64, 6], [6, 67, 1], [7, 69, 1]]],
  ["Em7", [[0, 71, 6], [6, 72, 2]]],
  ["G",   [[0, 74, 6], [6, 72, 1], [7, 71, 1]]],
  ["Am",  [[0, 69, 3], [3, 67, 1], [4, 69, 1], [5, 71, 1], [6, 67, 2]]],
  ["B7",  [[0, 66, 6], [6, 67, 1], [7, 69, 1]]],
];

const STRIDE = [64, 62, 59, 62, 64, 62, 59, 62];
const LUTE = [
  STRIDE,
  STRIDE,
  [62, 50, 62, 57, 62, 62, 62, 62],
  [60, 64, 55, 64, 60, 64, 55],
  STRIDE,
  [59, 62, 54, 62, 59, 62, 62, 62],
  [62, 55, 64, 55, 57, 57, 64, 57],
  [59, 57, 54, 54, 59, 57],
];
const REPRISE = [62, 64, 55, 64, 62, 64, 55, 64];
const TURNAROUND = [59, 59, 59, 59, 59, 59, 62, 59];

export const TRACK_CINDER: ZoneTrackDefinition = {
  id: "cinder",
  title: "Cindersteppe Basin",
  key: "E minor",
  bpm: 126,
  swing: 0.03,
  bars: BASIN,
  steps: buildSteps(126, 0.03, BASIN, ({ bar, section, end, bass, melody, answer, play, phrase, hit }) => {
    const vista = section === 2;
    const march = section === 3;
    const reed = section === 4 || (section === 1 && bar % 4 < 2);
    const lead = vista || march ? "strings" : reed ? "reed" : "brass";
    const level = [1.24, 1.27, 1, 1.24, 1.34][section];
    phrase(lead, melody, level);
    phrase("strings", answer, 0.53);
    play("bass", 0, bass, vista ? 7 : 5, vista ? 0.9 : 1.08);
    hit("kick", 0, vista ? 0.28 : 0.59);
    if (vista) {
      play("lute", 0, bass + 12, 3, 0.46);
      if (end) play("lute", 7, 64, 1, 0.66);
      return;
    }
    const fill = bar % 4 === 3 && section !== 4;
    if (march) {
      const build = 0.44 + (bar % 8) * 0.035;
      hit("tom", 2, build);
      hit("kick", 4, build);
      if (!fill) hit("snare", 6, build * 0.86);
    } else {
      const roll = section < 2 ? LUTE[bar % 8] : end ? TURNAROUND : REPRISE;
      roll.forEach((pitch, step) => play("lute", step, pitch, 1.3, 0.58));
      hit("rim", 6, 0.65);
    }
    for (const step of [1, 3, 5, 7]) hit("shaker", step, section === 4 ? 0.65 : 0.4);
    if (fill) {
      hit("snare", 6, 0.45);
      hit("snare", 7, end ? 0.64 : 0.53);
    }
  }),
};
