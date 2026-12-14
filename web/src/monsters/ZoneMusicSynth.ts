export type MusicZone = "town" | "valley" | "coast" | "battle" | "none";

interface NoteEvent {
  /** Step index (in 16th or 8th notes depending on track stepsPerBeat) */
  step: number;
  /** MIDI note number (60 = C4), or 0 for percussion */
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
  bassWave: OscillatorType;
  bassVol: number;
  percVol: number;
  lead: NoteEvent[];
  harmony: NoteEvent[];
  bass: NoteEvent[];
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Helper to build compact melodic phrases: [step, midi, len, vel?]
function notes(list: Array<[number, number, number, number?]>): NoteEvent[] {
  return list.map(([step, midi, len, vel]) => ({ step, midi, len, vel }));
}

// =========================================================================
// 1. BEACON TOWN — Warm pastoral Pallet/Twinleaf-style hometown theme (G major, 100 BPM)
// =========================================================================
const TOWN_PATTERN: TrackPattern = {
  bpm: 100,
  stepsPerBeat: 2, // 8th notes, 8 bars = 64 steps
  totalSteps: 64,
  leadWave: "triangle",
  leadVol: 0.24,
  leadFilterHz: 2400,
  harmonyWave: "sine",
  harmonyVol: 0.11,
  bassWave: "triangle",
  bassVol: 0.18,
  percVol: 0.0,
  lead: notes([
    // Bar 1-2 (G -> D/F#)
    [0, 79, 2], [2, 78, 1], [3, 76, 1], [4, 74, 3], [7, 71, 1],
    [8, 72, 2], [10, 74, 2], [12, 76, 3], [15, 74, 1],
    // Bar 3-4 (Em -> C -> D)
    [16, 71, 2], [18, 74, 2], [20, 79, 3], [23, 76, 1],
    [24, 74, 2], [26, 72, 2], [28, 74, 4],
    // Bar 5-6 (C -> G/B -> Am7 -> D)
    [32, 76, 2], [34, 79, 2], [36, 81, 3], [39, 79, 1],
    [40, 78, 2], [42, 74, 2], [44, 76, 3], [47, 74, 1],
    // Bar 7-8 (C -> D -> G resolve)
    [48, 72, 2], [50, 74, 2], [52, 76, 2], [54, 78, 2],
    [56, 79, 6], [62, 74, 2, 0.7],
  ]),
  harmony: notes([
    // Gentle music-box / harp arpeggio accompaniment
    [0, 67, 2], [2, 71, 2], [4, 74, 2], [6, 71, 2],
    [8, 66, 2], [10, 69, 2], [12, 74, 2], [14, 69, 2],
    [16, 64, 2], [18, 67, 2], [20, 71, 2], [22, 67, 2],
    [24, 60, 2], [26, 64, 2], [28, 66, 2], [30, 69, 2],
    [32, 60, 2], [34, 64, 2], [36, 67, 2], [38, 64, 2],
    [40, 62, 2], [42, 67, 2], [44, 71, 2], [46, 67, 2],
    [48, 60, 2], [50, 64, 2], [52, 66, 2], [54, 69, 2],
    [56, 67, 2], [58, 71, 2], [60, 74, 4],
  ]),
  bass: notes([
    [0, 55, 6], [6, 55, 2],
    [8, 54, 6], [14, 54, 2],
    [16, 52, 6], [22, 52, 2],
    [24, 48, 4], [28, 50, 4],
    [32, 48, 6], [38, 48, 2],
    [40, 47, 4], [44, 45, 4],
    [48, 48, 4], [52, 50, 4],
    [56, 55, 8],
  ]),
  kickSteps: [],
  snareSteps: [],
  hatSteps: [],
};

// =========================================================================
// 2. SUNMEADOW VALLEY — Cheerful upbeat Pokémon Route 1 adventure (C major, 128 BPM)
// =========================================================================
const VALLEY_PATTERN: TrackPattern = {
  bpm: 128,
  stepsPerBeat: 2, // 8th notes, 8 bars = 64 steps
  totalSteps: 64,
  leadWave: "square",
  leadVol: 0.135,
  leadFilterHz: 2100,
  harmonyWave: "triangle",
  harmonyVol: 0.14,
  bassWave: "triangle",
  bassVol: 0.21,
  percVol: 0.085,
  lead: notes([
    // Bar 1-2: Bright jaunty route hook
    [0, 72, 1], [1, 74, 1], [2, 76, 2], [4, 79, 2], [6, 76, 2],
    [8, 77, 1], [9, 76, 1], [10, 74, 2], [12, 71, 2], [14, 74, 2],
    // Bar 3-4: Soaring answer
    [16, 76, 2], [18, 79, 2], [20, 84, 3], [23, 81, 1],
    [24, 79, 2], [26, 76, 2], [28, 74, 4],
    // Bar 5-6: Adventure B-section lift
    [32, 81, 2], [34, 79, 1], [35, 77, 1], [36, 76, 2], [38, 72, 2],
    [40, 74, 2], [42, 76, 1], [43, 77, 1], [44, 79, 4],
    // Bar 7-8: Crisp turnaround cadence
    [48, 77, 2], [50, 76, 1], [51, 74, 1], [52, 72, 2], [54, 74, 2],
    [56, 76, 2], [58, 79, 2], [60, 72, 4],
  ]),
  harmony: notes([
    [0, 64, 2], [4, 67, 2], [8, 65, 2], [12, 62, 2],
    [16, 64, 2], [20, 67, 2], [24, 64, 2], [28, 62, 4],
    [32, 69, 2], [36, 67, 2], [40, 65, 2], [44, 67, 4],
    [48, 65, 2], [52, 64, 2], [56, 62, 2], [60, 64, 4],
  ]),
  bass: notes([
    // Bouncy 2-step route bass
    [0, 48, 2], [2, 55, 2], [4, 48, 2], [6, 55, 2],
    [8, 53, 2], [10, 57, 2], [12, 55, 2], [14, 50, 2],
    [16, 48, 2], [18, 52, 2], [20, 57, 2], [22, 52, 2],
    [24, 53, 2], [26, 50, 2], [28, 55, 4],
    [32, 53, 2], [34, 57, 2], [36, 48, 2], [38, 52, 2],
    [40, 50, 2], [42, 53, 2], [44, 55, 2], [46, 50, 2],
    [48, 53, 2], [50, 55, 2], [52, 57, 2], [54, 53, 2],
    [56, 55, 2], [58, 43, 2], [60, 48, 4],
  ]),
  kickSteps: [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60],
  snareSteps: [2, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62],
  hatSteps: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59, 61, 63],
};

// =========================================================================
// 3. DRIFTGLASS COAST — Breezy nautical seaside adventure (F major, 118 BPM)
// =========================================================================
const COAST_PATTERN: TrackPattern = {
  bpm: 118,
  stepsPerBeat: 2, // 8th notes, 8 bars = 64 steps
  totalSteps: 64,
  leadWave: "triangle",
  leadVol: 0.24,
  leadFilterHz: 2600,
  harmonyWave: "square",
  harmonyVol: 0.085,
  bassWave: "triangle",
  bassVol: 0.21,
  percVol: 0.075,
  lead: notes([
    // Syncopated seaside breeze hook
    [0, 77, 2], [2, 81, 1], [3, 84, 2], [5, 81, 1], [6, 79, 2],
    [8, 77, 2], [10, 74, 1], [11, 77, 2], [13, 79, 3],
    [16, 81, 2], [18, 84, 1], [19, 86, 2], [21, 84, 1], [22, 81, 2],
    [24, 79, 2], [26, 77, 2], [28, 79, 4],
    // Rolling tide phrase
    [32, 82, 2], [34, 81, 1], [35, 79, 2], [37, 77, 1], [38, 74, 2],
    [40, 77, 2], [42, 79, 1], [43, 81, 2], [45, 84, 3],
    [48, 82, 2], [50, 79, 2], [52, 77, 2], [54, 76, 2],
    [56, 77, 6], [62, 72, 2, 0.7],
  ]),
  harmony: notes([
    [0, 69, 1], [3, 72, 1], [6, 69, 1],
    [8, 65, 1], [11, 69, 1], [14, 72, 1],
    [16, 69, 1], [19, 72, 1], [22, 69, 1],
    [24, 67, 1], [27, 70, 1], [30, 72, 1],
    [32, 70, 1], [35, 74, 1], [38, 70, 1],
    [40, 69, 1], [43, 72, 1], [46, 69, 1],
    [48, 70, 1], [51, 67, 1], [54, 64, 1],
    [56, 69, 2], [60, 65, 4],
  ]),
  bass: notes([
    [0, 53, 3], [3, 57, 2], [5, 60, 3],
    [8, 50, 3], [11, 53, 2], [13, 55, 3],
    [16, 53, 3], [19, 57, 2], [21, 60, 3],
    [24, 48, 3], [27, 52, 2], [29, 55, 3],
    [32, 46, 3], [35, 50, 2], [37, 53, 3],
    [40, 53, 3], [43, 57, 2], [45, 60, 3],
    [48, 46, 2], [50, 50, 2], [52, 48, 2], [54, 52, 2],
    [56, 53, 6], [62, 48, 2],
  ]),
  kickSteps: [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 30, 32, 35, 38, 40, 43, 46, 48, 52, 56],
  snareSteps: [4, 12, 20, 28, 36, 44, 50, 54],
  hatSteps: [2, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62],
};

// =========================================================================
// 4. BATTLE THEME — Energetic GBA/DS Pokémon battle theme (D minor, 148 BPM)
// =========================================================================
const BATTLE_PATTERN: TrackPattern = {
  bpm: 148,
  stepsPerBeat: 2, // 8th notes, 8 bars = 64 steps
  totalSteps: 64,
  leadWave: "square",
  leadVol: 0.145,
  leadFilterHz: 2600,
  harmonyWave: "sawtooth",
  harmonyVol: 0.07,
  bassWave: "triangle",
  bassVol: 0.24,
  percVol: 0.115,
  lead: notes([
    // Bar 1-2: Urgent heroic riff
    [0, 74, 2], [2, 77, 1], [3, 76, 1], [4, 74, 2], [6, 72, 2],
    [8, 74, 2], [10, 79, 2], [12, 81, 3], [15, 79, 1],
    // Bar 3-4: Rising drive
    [16, 77, 2], [18, 76, 1], [19, 74, 1], [20, 72, 2], [22, 74, 2],
    [24, 76, 2], [26, 79, 2], [28, 81, 4],
    // Bar 5-6: High climax phrase
    [32, 82, 2], [34, 81, 1], [35, 79, 1], [36, 77, 2], [38, 74, 2],
    [40, 79, 2], [42, 77, 1], [43, 76, 1], [44, 74, 2], [46, 72, 2],
    // Bar 7-8: Electric turnaround
    [48, 74, 1], [49, 76, 1], [50, 77, 1], [51, 79, 1], [52, 81, 2], [54, 84, 2],
    [56, 81, 2], [58, 79, 2], [60, 76, 2], [62, 73, 2],
  ]),
  harmony: notes([
    [0, 69, 2], [4, 65, 2], [8, 69, 2], [12, 72, 4],
    [16, 70, 2], [20, 67, 2], [24, 69, 2], [28, 73, 4],
    [32, 74, 2], [36, 70, 2], [40, 72, 2], [44, 69, 4],
    [48, 65, 2], [52, 69, 2], [56, 70, 2], [60, 69, 4],
  ]),
  bass: notes([
    // Driving octave-pumping 8th bass!
    [0, 50, 1], [1, 62, 1], [2, 50, 1], [3, 62, 1], [4, 50, 1], [5, 62, 1], [6, 53, 1], [7, 55, 1],
    [8, 50, 1], [9, 62, 1], [10, 50, 1], [11, 62, 1], [12, 57, 1], [13, 55, 1], [14, 53, 1], [15, 52, 1],
    [16, 46, 1], [17, 58, 1], [18, 46, 1], [19, 58, 1], [20, 48, 1], [21, 60, 1], [22, 48, 1], [23, 60, 1],
    [24, 45, 1], [25, 57, 1], [26, 45, 1], [27, 57, 1], [28, 45, 2], [30, 49, 2],
    [32, 46, 1], [33, 58, 1], [34, 46, 1], [35, 58, 1], [36, 46, 1], [37, 58, 1], [38, 50, 1], [39, 53, 1],
    [40, 48, 1], [41, 60, 1], [42, 48, 1], [43, 60, 1], [44, 50, 1], [45, 62, 1], [46, 50, 1], [47, 53, 1],
    [48, 46, 2], [50, 48, 2], [52, 50, 2], [54, 53, 2],
    [56, 55, 2], [58, 52, 2], [60, 45, 2], [62, 49, 2],
  ]),
  kickSteps: [0, 3, 4, 8, 11, 12, 16, 19, 20, 24, 27, 28, 32, 35, 36, 40, 43, 44, 48, 51, 52, 56, 58, 60],
  snareSteps: [2, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62],
  hatSteps: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59, 61, 63],
};

const PATTERNS: Record<Exclude<MusicZone, "none">, TrackPattern> = {
  town: TOWN_PATTERN,
  valley: VALLEY_PATTERN,
  coast: COAST_PATTERN,
  battle: BATTLE_PATTERN,
};

/**
 * Retro-modern GBA/DS Pokémon-style multi-instrument Web Audio synthesizer.
 * Zero external audio downloads, crisp melodic zone themes that crossfade cleanly.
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

    const pat = PATTERNS[this.zone];
    const stepSec = 60 / pat.bpm / pat.stepsPerBeat;
    const horizon = this.ctx.currentTime + 0.18;

    // Prevent runaway backlog after tab sleep
    if (this.nextStepTime < this.ctx.currentTime - 0.5) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextStepTime < horizon) {
      this.scheduleStep(pat, this.step, this.nextStepTime, stepSec);
      this.step = (this.step + 1) % pat.totalSteps;
      this.nextStepTime += stepSec;
    }
  }

  private scheduleStep(pat: TrackPattern, step: number, time: number, stepSec: number) {
    if (!this.ctx || !this.outGain) return;

    for (const ev of pat.lead) {
      if (ev.step === step) {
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

    for (const ev of pat.harmony) {
      if (ev.step === step) {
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

    for (const ev of pat.bass) {
      if (ev.step === step) {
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
      if (pat.kickSteps.includes(step)) {
        this.playKick(time, pat.percVol * 1.25);
      }
      if (pat.snareSteps.includes(step)) {
        this.playSnare(time, pat.percVol * 0.65);
      }
      if (pat.hatSteps.includes(step)) {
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
