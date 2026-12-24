import { buildSteps, type Bar, type ZoneTrackDefinition } from "../types";

// Transcribed from the two Sound recordings, quantized to the synth's eighth notes.
const OUTPOST: Bar[] = [
  // A. Bells above the low piano.
  ["Bbmaj7", [[0, 82, 3], [4, 86, 3]]],
  ["F/A",    [[0, 89, 3], [4, 86, 1.5], [6, 89, 1.5]]],
  ["Gm7",    [[0, 82, 3], [4, 84, 3]]],
  ["F",      [[0, 81, 3], [4, 82, 2.5]]],
  ["Ebmaj7", [[0, 79, 3], [4, 86, 3]]],
  ["Dm7",    [[0, 84, 3], [6, 86, 2]]],
  ["Cm7",    [[0, 87, 2], [2, 84, 2], [4, 87, 2], [6, 89, 1], [7, 91, 1]]],
  ["F7",     [[2, 81, 3]]],

  // A'. The piano takes the same line an octave lower.
  ["Bbmaj7", [[0, 70, 3], [4, 74, 3]]],
  ["F/A",    [[0, 77, 3], [4, 74, 3]]],
  ["Gm7",    [[0, 70, 3], [4, 72, 3]], [[1, 79, 2]]],
  ["F",      [[0, 69, 3], [4, 70, 3]], [[1, 77, 2]]],
  ["Ebmaj7", [[0, 67, 3], [4, 74, 3]], [[1, 75, 2]]],
  ["Dm7",    [[0, 72, 4], [6, 74, 1.5]]],
  ["Cm7",    [[0, 75, 2], [2, 72, 2], [4, 75, 2], [6, 77, 1], [7, 79, 1]]],
  ["F7",     [[0, 69, 4]], [[0, 72, 3]]],

  // B. The strings swell into the flute answers.
  ["Ebmaj7", [[0, 70, 3], [4, 74, 1], [5, 79, 1], [6, 82, 2]]],
  ["Bbmaj7", [[0, 69, 2.5]], [[1, 91, 4]]],
  ["Dm7",    [[0, 74, 3], [3, 77, 1], [4, 72, 2], [6, 81, 2]], [[5, 91, 1]]],
  ["Gm7",    [[0, 75, 3], [3, 77, 1], [4, 74, 3]]],
  ["Ebmaj7", [[0, 70, 3], [4, 74, 1], [5, 79, 1], [6, 82, 2]]],
  ["Bbmaj7", [[0, 69, 2.5]], [[1, 91, 4]]],
  ["Cm7",    [[1, 72, 2], [3, 75, 3], [6, 72, 1], [7, 70, 1]], [[4, 87, 2], [7, 82, 1]]],
  ["F",      [[0, 72, 2], [2, 79, 1.5], [4, 77, 3]], [[0, 74, 2]]],

  // C. Soft brushes, high chimes and the descending flute pickup.
  ["Bbmaj7", [[0, 74, 3], [6, 89, 1.5]]],
  ["Bbmaj7", [[0, 74, 2], [2, 82, 2]], [[4, 77, 3]]],
  ["F/A",    [[0, 72, 3], [4, 84, 1], [6, 89, 1.5]]],
  ["Gm7",    [[0, 74, 2], [2, 82, 3]], [[4, 77, 3]]],
  ["Ebmaj7", [[0, 74, 3], [4, 70, 1.5]]],
  ["Bbmaj7", [[0, 74, 3]], [[4, 77, 1], [6, 77, 1]]],
  ["Cm7",    [[0, 72, 3], [6, 91, 1.5]]],
  ["F7",     [[0, 75, 2], [2, 87, 1.5]], [[2, 75, 2], [4, 74, 4]]],
];

export const TRACK_TOWN_FROST: ZoneTrackDefinition = {
  id: "town_frost",
  title: "Glacier Watch Outpost",
  key: "Bb major",
  bpm: 88,
  swing: 0.02,
  bars: OUTPOST,
  steps: buildSteps(88, 0.02, OUTPOST, ({ bar, section, end, bass, low, mid, high, melody, answer, play, phrase, hit }) => {
    phrase(section === 1 ? "piano" : "celesta", melody, section === 3 ? 0.94 : 1.1);
    phrase(section === 1 ? "harp" : "flute", answer, section === 1 ? 0.76 : 0.5);
    play("bass", 0, bass, end ? 4 : 7, 1.08);
    play("piano", 0, low, 5, 0.76);
    play("piano", 0, high, 4, 0.58);
    if (section === 1 || section === 2) {
      // Delay the D until the melody resolves from Eb.
      if (bar === 19) play("strings", 4, mid, 3, 0.62);
      else play("strings", 0, mid, 7, section === 2 ? 0.8 : 0.55);
      play("strings", 0, high, 7, section === 2 ? 0.85 : 0.5);
    }
    if (section === 3) {
      hit("brush", 0, 0.23);
      hit("brush", 4, 0.17);
    }
  }),
};

const PEAKS: Bar[] = [
  // A. The flute is alone for the fourth bar.
  ["Gm7",    [[0, 79, 2], [2, 82, 2], [4, 86, 2], [6, 89, 2]]],
  ["Ebmaj7", [[0, 91, 5.5, 0.82], [6, 86, 2]]],
  ["Bb",     [[0, 86, 2], [2, 82, 2], [4, 81, 2], [6, 77, 2]]],
  ["Gm",     [[0, 79, 5], [6, 74, 2]]],
  ["Bb",     [[0, 74, 2], [2, 77, 2], [4, 82, 2], [6, 84, 1.5]]],
  ["F",      [[0, 86, 2], [2, 89, 2], [4, 86, 2], [6, 82, 1.5]]],
  ["D7",     [[0, 84, 3.5], [4, 86, 4]]],
  ["D",      [[0, 86, 7, 0.82]]],

  // A'. Celesta doubles the flute above the strings.
  ["Gm7",    [[0, 79, 2], [2, 82, 2], [4, 86, 1.5], [6, 89, 2]]],
  ["Gm",     [[0, 91, 5.5, 0.82], [6, 86, 2]]],
  ["Ebmaj7", [[0, 86, 2], [2, 82, 2], [4, 81, 2], [6, 77, 2]]],
  ["Gm",     [[0, 79, 5], [6, 74, 2]]],
  ["Bb",     [[0, 74, 2], [2, 77, 2], [4, 82, 2], [6, 84, 1.5]]],
  ["F",      [[0, 86, 2], [2, 89, 2], [4, 86, 2], [6, 82, 1.5]]],
  ["F/A",    [[0, 84, 1], [1, 86, 1], [2, 81, 2], [4, 86, 4]]],
  ["D",      [[0, 86, 7]]],

  // B. Harp figures under the broad Bb major passage.
  ["Bb",     [[0, 74, 2], [2, 77, 2], [4, 82, 2], [6, 81, 1.5]], [[0, 58, 1], [1, 74, 1], [2, 77, 1], [3, 62, 1], [4, 65, 1], [5, 70, 1], [6, 74, 1]]],
  ["Bb",     [[0, 86, 3], [4, 89, 2], [6, 86, 2]], [[1, 77, 1], [2, 58, 1], [3, 74, 1], [4, 77, 1], [5, 65, 1], [6, 62, 1]]],
  ["F/A",    [[0, 84, 2], [2, 82, 1.5], [4, 84, 2], [6, 81, 2]], [[0, 57, 1], [1, 72, 1], [2, 77, 1], [3, 69, 1], [4, 72, 1], [5, 65, 1], [6, 72, 1]]],
  ["F",      [[0, 81, 5.5], [6, 77, 2]]],
  ["Cm7",    [[0, 82, 2], [2, 79, 3], [5, 75, 2], [7, 82, 1]], [[0, 60, 1], [1, 75, 1], [2, 72, 1], [3, 63, 1], [4, 70, 1], [5, 72, 1], [6, 63, 1]]],
  ["F",      [[0, 81, 3.5], [4, 77, 3.5]], [[0, 57, 1], [1, 69, 1], [2, 65, 1], [3, 72, 1], [4, 65, 1], [5, 69, 1], [6, 72, 1]]],
  ["Bb",     [[0, 82, 5.5], [6, 84, 1.5]], [[1, 70, 1], [2, 74, 1], [3, 77, 1], [4, 65, 1], [5, 69, 1], [6, 74, 1]]],
  ["Bb",     [[0, 82, 5], [6, 82, 1.5]]],

  // C. Short mallet calls, rim strokes and two tom rolls.
  ["Cm7", [[0, 67, 1], [1, 75, 2], [6, 75, 1]], [[1, 70, 2]]],
  ["Gm",  [[0, 74, 1], [1, 82, 1], [2, 79, 1], [4, 81, 1], [6, 74, 1]], [[1, 79, 1], [2, 91, 1], [4, 93, 1]]],
  ["F",   [[0, 69, 1], [1, 77, 2], [3, 69, 1]], [[2, 82, 1]]],
  ["Cm",  [[0, 72, 1], [1, 84, 1], [2, 79, 1]], [[1, 75, 2]]],
  ["Cm",  [[0, 72, 1], [1, 79, 2], [6, 72, 1]], [[2, 91, 1]]],
  ["F",   [[0, 69, 1], [1, 72, 1], [2, 81, 1], [4, 84, 1], [6, 75, 1]]],
  ["Gm7", [[0, 74, 1], [1, 82, 1], [3, 77, 2]], [[1, 79, 1], [6, 84, 1]]],
  ["Gm",  [[0, 74, 1], [1, 79, 2]], [[1, 82, 1]]],

  // Reprise. The final F sharp leads back into G.
  ["Gm",     [[0, 79, 4], [4, 86, 4]]],
  ["Gm7",    [[0, 89, 4], [4, 86, 2], [6, 82, 2]]],
  ["Eb",     [[0, 79, 6], [7, 87, 1]]],
  ["Ebmaj7", [[0, 86, 6], [6, 82, 2]]],
  ["Bb",     [[0, 86, 4], [4, 82, 4]]],
  ["F",      [[0, 84, 4], [4, 81, 2], [6, 77, 2]]],
  ["Cm7",    [[0, 79, 4], [4, 75, 2], [6, 87, 2]]],
  ["D7",     [[0, 86, 4], [4, 78, 4]]],
];

export const TRACK_FROST: ZoneTrackDefinition = {
  id: "frost",
  title: "Frostspire Peaks",
  key: "G minor / Bb major",
  bpm: 114,
  swing: 0.035,
  bars: PEAKS,
  steps: buildSteps(114, 0.035, PEAKS, ({ bar, section, end, bass, low, mid, high, melody, answer, play, phrase, hit }) => {
    const march = section === 3;
    const vista = section === 2;
    phrase(march ? "mallet" : "flute", melody, march ? 1.08 : 0.71);
    phrase(march ? "celesta" : "harp", answer, march ? 0.59 : 0.74);
    if (section === 1) phrase("celesta", melody, 0.56);

    // Leave the exposed flute and first drum roll clear.
    if (![3, 7, 9, 11, 19].includes(bar)) {
      play("bass", 0, bass, march ? 4 : 6, section === 4 ? 1.14 : 1.04);
      play(march ? "mallet" : "strings", 0, low, march ? 1 : 6, section === 4 ? 0.82 : 0.65);
      play("strings", 0, march ? high : mid, march ? 2 : 6, section === 4 ? 0.84 : 0.65);
      if (vista) play("strings", 0, high, 7, 0.86);
    }

    if (march || section === 4) hit("kick", 0, 0.58);
    if (march) {
      hit("rim", 2, 0.46);
      if (!end) {
        hit("rim", 4, 0.4);
        hit("brush", 6, 0.45);
      }
    } else if (!vista) {
      for (const step of [0, 2, 4, 6]) hit("shaker", step, 0.26);
      hit("brush", section === 0 ? 5 : 3, 0.38);
    }
    if (section < 2 && end) {
      hit("tom", 0, 0.54, 1.2);
      hit("tom", 2, 0.51, 1.1);
      hit("tom", 3, 0.45);
      hit("tom", 4, 0.6, 0.87);
      hit("tom", 6, 0.58, 0.76);
    }
    if (march && bar % 4 === 2) {
      hit("tom", 3, 0.55);
      hit("tom", 4, 0.54, 0.93);
      hit("tom", 5, 0.6, 0.86);
    }
  }),
};
