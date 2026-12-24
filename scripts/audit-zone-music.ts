#!/usr/bin/env bun
/**
 * Offline acoustic & musical critic harness for Wildreach Zone Music tracks.
 *
 * Synthesizes any track in MUSIC_TRACK_DEFS to a real stereo 16-bit WAV in
 * `/tmp/music-renders/<trackId>.wav`, computes acoustic + music-theory QA
 * metrics (duration, peak/RMS loudness, harmonic consonance against chord
 * voicings, melodic contour, rhythmic diversity, section contrast), and
 * generates a high-res visual piano-roll + waveform + loudness critic sheet
 * (`/tmp/music-renders/<trackId>-critic.png`) so Astra 6.3 composers can
 * iteratively self-critique and refine every track across 2-3 passes.
 *
 * Usage:
 *   bun run scripts/audit-zone-music.ts <trackId|all> [--no-png]
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { MUSIC_TRACK_DEFS, type PlayableMusicZone } from "../web/src/monsters/ZoneMusicSynth";
import { CHORDS, VOICES, type Drum, type Instrument } from "../web/src/monsters/music/types";

const OUT_DIR = "/tmp/music-renders";
const SAMPLE_RATE = 22050; // Fast & crisp offline preview + accurate spectral/RMS check

function makeDrumSamples(rate: number): Record<Drum | "air", Float32Array> {
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };
  function sample(
    pitch: number,
    sweep: number,
    body: number,
    noise: number,
    low: number,
    high: number,
    decay: number,
    attack = 0.002,
  ): Float32Array {
    const len = Math.ceil(rate * decay * 8);
    const data = new Float32Array(len);
    const slow = 1 - Math.exp((-2 * Math.PI * low) / rate);
    const fast = 1 - Math.exp((-2 * Math.PI * high) / rate);
    let bass = 0;
    let treble = 0;
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      const white = rand();
      bass += slow * (white - bass);
      treble += fast * (white - treble);
      phase += (2 * Math.PI * (pitch + sweep * Math.exp(-t / 0.022))) / rate;
      const tone = body * Math.sin(phase) + noise * (treble - bass);
      data[i] = tone * Math.min(1, t / attack) * Math.exp(-t / decay);
    }
    return data;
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

function writeStereoWav(path: string, left: Float32Array, right: Float32Array, rate: number) {
  const n = left.length;
  const dataBytes = n * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataBytes, 40);
  let off = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
    off += 4;
  }
  writeFileSync(path, buf);
}

interface AuditReport {
  id: PlayableMusicZone;
  title: string;
  key: string;
  bpm: number;
  swing: number;
  bars: number;
  durationSec: number;
  peak: number;
  rmsDb: number;
  sectionRmsDb: number[];
  instrumentsUsed: string[];
  melodyRangeSemitones: number;
  melodyMinMidi: number;
  melodyMaxMidi: number;
  melodyNoteCount: number;
  answerNoteCount: number;
  chordTonePct: number;
  harshClashCount: number;
  emptyMelodyBars: number;
  warnings: string[];
  passed: boolean;
}

function auditTrack(id: PlayableMusicZone, writePng: boolean): AuditReport {
  const def = MUSIC_TRACK_DEFS[id];
  const drums = makeDrumSamples(SAMPLE_RATE);

  let totalSec = 0;
  const stepTimes: number[] = [];
  for (const s of def.steps) {
    stepTimes.push(totalSec);
    totalSec += s.seconds;
  }
  const tailSec = 1.2;
  const totalSamples = Math.ceil((totalSec + tailSec) * SAMPLE_RATE);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const instrumentsSet = new Set<Instrument>();
  const pianoRollEvents: { t: number; dur: number; midi: number; voice: string; vel: number }[] = [];

  // Offline additive + single-pole lowpass render matching ZoneMusicSynth.ts VOICES
  for (let sIdx = 0; sIdx < def.steps.length; sIdx++) {
    const step = def.steps[sIdx];
    const t0 = stepTimes[sIdx];

    for (const n of step.notes) {
      instrumentsSet.add(n.voice);
      const preset = VOICES[n.voice];
      const hz = 440 * 2 ** ((n.midi - 69) / 12);
      const vol = Math.max(0.0005, preset.level * (preset.cents ? 0.74 : 1) * n.velocity);
      const peakT = Math.min(preset.attack, Math.max(0.004, n.length * 0.32));
      const gateT = Math.max(peakT + 0.015, n.length * (n.length < 0.36 ? 0.82 : 0.94));
      const endT = gateT + preset.release;
      const panL = Math.cos(((preset.pan + 1) * Math.PI) / 4);
      const panR = Math.sin(((preset.pan + 1) * Math.PI) / 4);

      pianoRollEvents.push({ t: t0, dur: gateT, midi: n.midi, voice: n.voice, vel: n.velocity });

      const startSample = Math.floor(t0 * SAMPLE_RATE);
      const numSamples = Math.min(totalSamples - startSample, Math.ceil(endT * SAMPLE_RATE));
      const harmonics = preset.harmonics;
      // Normalize harmonic sum cleanly (Web Audio PeriodicWave normalizes peak to 1)
      let norm = 0;
      for (const h of harmonics) norm += Math.abs(h);
      const scale = norm > 0 ? 1 / norm : 1;

      const fcBright = Math.min(5200, hz * preset.bright * (0.7 + n.velocity * 0.4));
      const fcWarm = Math.min(3100, hz * preset.warm);
      const tauF = Math.min(0.14, preset.decay * 0.3);
      const sustainLevel =
        preset.sustain + (1 - preset.sustain) * Math.exp((peakT - gateT) / preset.decay);

      let lp = 0;
      const detuneRatio = preset.cents ? 2 ** (preset.cents / 1200) : 1;
      for (let i = 0; i < numSamples; i++) {
        const dt = i / SAMPLE_RATE;
        let env: number;
        if (dt < peakT) {
          env = dt / Math.max(0.001, peakT);
        } else if (dt < gateT) {
          env = preset.sustain + (1 - preset.sustain) * Math.exp((peakT - dt) / preset.decay);
        } else {
          env = sustainLevel * Math.exp((-4.6 * (dt - gateT)) / Math.max(0.01, preset.release));
        }
        const vib =
          preset.vibrato && n.length > 0.46 && dt > 0.16
            ? 2 ** ((preset.vibrato * Math.min(1, (dt - 0.16) / 0.25) * Math.sin(2 * Math.PI * 5 * dt)) / 1200)
            : 1;
        const baseW = 2 * Math.PI * hz * vib * dt;
        let sig = 0;
        for (let k = 0; k < harmonics.length; k++) {
          const amp = harmonics[k];
          if (amp === 0) continue;
          const hIdx = k + 1;
          if (hz * hIdx > SAMPLE_RATE * 0.45) break;
          sig += amp * Math.sin(baseW * hIdx);
          if (preset.cents) {
            sig += 0.43 * amp * Math.sin(baseW * detuneRatio * hIdx);
          }
        }
        sig *= scale;
        const fc = dt < peakT ? fcBright : fcWarm + (fcBright - fcWarm) * Math.exp(-(dt - peakT) / tauF);
        const alpha = 1 - Math.exp((-2 * Math.PI * Math.min(fc, SAMPLE_RATE * 0.42)) / SAMPLE_RATE);
        lp += alpha * (sig - lp);
        const out = lp * env * vol;
        left[startSample + i] += out * panL;
        right[startSample + i] += out * panR;
      }
    }

    for (const h of step.hits) {
      const buf = drums[h.drum];
      const pan = h.drum === "kick" ? 0 : h.drum === "hat" || h.drum === "shaker" ? 0.32 : -0.19;
      const panL = Math.cos(((pan + 1) * Math.PI) / 4);
      const panR = Math.sin(((pan + 1) * Math.PI) / 4);
      const startSample = Math.floor(t0 * SAMPLE_RATE);
      const outLen = Math.floor(buf.length / h.rate);
      for (let i = 0; i < outLen && startSample + i < totalSamples; i++) {
        const srcIdx = Math.min(buf.length - 1, Math.floor(i * h.rate));
        const v = buf[srcIdx] * h.velocity;
        left[startSample + i] += v * panL;
        right[startSample + i] += v * panR;
      }
    }
  }

  // Gentle soft-knee bus compressor matching Ensemble
  let peak = 0;
  let sumSq = 0;
  const activeSamples = Math.floor(totalSec * SAMPLE_RATE);
  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.tanh(left[i] * 1.1) / 1.1;
    right[i] = Math.tanh(right[i] * 1.1) / 1.1;
    if (i < activeSamples) {
      const aL = Math.abs(left[i]);
      const aR = Math.abs(right[i]);
      if (aL > peak) peak = aL;
      if (aR > peak) peak = aR;
      sumSq += 0.5 * (left[i] * left[i] + right[i] * right[i]);
    }
  }
  const rms = Math.sqrt(sumSq / Math.max(1, activeSamples));
  const rmsDb = 20 * Math.log10(Math.max(1e-6, rms));

  // Per-8-bar section RMS contrast
  const numSections = Math.max(1, Math.ceil(def.bars.length / 8));
  const sectionRmsDb: number[] = [];
  for (let s = 0; s < numSections; s++) {
    const startStep = s * 64;
    const endStep = Math.min(def.steps.length - 1, (s + 1) * 64 - 1);
    const s0 = Math.floor((stepTimes[startStep] ?? 0) * SAMPLE_RATE);
    const s1 = Math.min(activeSamples, Math.floor(((stepTimes[endStep] ?? totalSec) + 0.25) * SAMPLE_RATE));
    let sq = 0;
    for (let i = s0; i < s1; i++) sq += 0.5 * (left[i] * left[i] + right[i] * right[i]);
    const r = Math.sqrt(sq / Math.max(1, s1 - s0));
    sectionRmsDb.push(Number((20 * Math.log10(Math.max(1e-6, r))).toFixed(1)));
  }

  // Music-theory harmony & contour analysis
  let minMidi = 127;
  let maxMidi = 0;
  let melodyNoteCount = 0;
  let answerNoteCount = 0;
  let strongBeatNotes = 0;
  let strongBeatChordTones = 0;
  let harshClashCount = 0;
  let emptyMelodyBars = 0;

  for (const [chordName, melody, answer] of def.bars) {
    const pcs = new Set(CHORDS[chordName].map((m) => m % 12));
    if (melody.length === 0) emptyMelodyBars++;
    for (const [st, midi, len] of melody) {
      melodyNoteCount++;
      if (midi < minMidi) minMidi = midi;
      if (midi > maxMidi) maxMidi = midi;
      const pc = midi % 12;
      const isChordTone = pcs.has(pc);
      if (st === 0 || st === 4 || len >= 2) {
        strongBeatNotes++;
        if (isChordTone) strongBeatChordTones++;
      }
      // Flag sustained minor-second clash directly against a chord tone on strong beats
      if (len >= 2 && !isChordTone) {
        const clashesRootOrThird = CHORDS[chordName]
          .slice(0, 4)
          .some((cm) => {
            const d = Math.abs((midi - cm) % 12);
            return d === 1 || d === 11;
          });
        // Major 7th (11 semitones above root) or leading tone over dominant is okay; flag flat-9/minor-2nd over chord tones on beat 0
        if (clashesRootOrThird && st === 0 && (midi - CHORDS[chordName][0] + 120) % 12 === 1) {
          harshClashCount++;
        }
      }
    }
    answerNoteCount += (answer ?? []).length;
  }

  const chordTonePct = strongBeatNotes > 0 ? Math.round((strongBeatChordTones / strongBeatNotes) * 100) : 0;
  const warnings: string[] = [];
  if (id !== "victory" && def.bars.length < 32) warnings.push(`Short form: ${def.bars.length} bars (< 32)`);
  if (id !== "victory" && totalSec < 45) warnings.push(`Short duration: ${totalSec.toFixed(1)}s (< 45s)`);
  if (peak >= 0.88) warnings.push(`Peak near clipping: ${peak.toFixed(3)}`);
  if (rmsDb > -14.0) warnings.push(`Mix too loud: ${rmsDb.toFixed(1)} dBFS`);
  if (rmsDb < -29.0) warnings.push(`Mix too quiet: ${rmsDb.toFixed(1)} dBFS`);
  if (maxMidi - minMidi < 10) warnings.push(`Narrow melody range: ${maxMidi - minMidi} semitones`);
  if (chordTonePct < 75) warnings.push(`Low strong-beat chord-tone alignment: ${chordTonePct}%`);
  if (harshClashCount > 0) warnings.push(`${harshClashCount} harsh flat-9 downbeat clashes`);
  if (emptyMelodyBars > 2) warnings.push(`${emptyMelodyBars} empty melody bars`);

  mkdirSync(OUT_DIR, { recursive: true });
  const wavPath = `${OUT_DIR}/${id}.wav`;
  writeStereoWav(wavPath, left, right, SAMPLE_RATE);

  if (writePng) {
    // Downsample waveform envelope for quick crisp critic PNG via Python PIL
    const bins = 600;
    const binSize = Math.max(1, Math.floor(activeSamples / bins));
    const waveEnv: number[] = [];
    for (let b = 0; b < bins; b++) {
      let mx = 0;
      const start = b * binSize;
      for (let j = 0; j < binSize && start + j < activeSamples; j++) {
        const v = Math.max(Math.abs(left[start + j]), Math.abs(right[start + j]));
        if (v > mx) mx = v;
      }
      waveEnv.push(Number(mx.toFixed(4)));
    }
    const svgPath = `${OUT_DIR}/${id}-critic.svg`;
    const pngPath = `${OUT_DIR}/${id}-critic.png`;
    const W = 1400;
    const H = 620;
    const prX0 = 24;
    const prY0 = 72;
    const prX1 = W - 24;
    const prY1 = 420;
    const dur = Math.max(0.1, totalSec);
    const numBars = def.bars.length;
    const colors: Record<string, string> = {
      flute: "#6ee2ff",
      reed: "#ffa85c",
      piano: "#f5e8b2",
      harp: "#b094ff",
      strings: "#84e6a8",
      mallet: "#ffd666",
      brass: "#ff6e66",
      bass: "#6c8ecd",
      celesta: "#c4f5ff",
      lute: "#ebaf76",
    };

    const lines: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
      `<rect width="${W}" height="${H}" fill="#101422"/>`,
      `<text x="24" y="28" fill="#f5ca69" font-family="sans-serif" font-size="16" font-weight="700">${def.title} (${id}) | ${def.key} | ${def.bpm} BPM | ${numBars} bars (${totalSec.toFixed(1)}s) | RMS ${rmsDb.toFixed(1)} dBFS | Peak ${peak.toFixed(3)} | ChordTone ${chordTonePct}% | Range ${maxMidi - minMidi}st</text>`,
      `<text x="24" y="52" fill="#a8c2e0" font-family="sans-serif" font-size="13">Section RMS (dBFS): ${sectionRmsDb.map((v, i) => `S${i + 1}:${v}`).join("   ")}   |   Voices: ${[...instrumentsSet].sort().join(", ")}</text>`,
      `<rect x="${prX0}" y="${prY0}" width="${prX1 - prX0}" height="${prY1 - prY0}" fill="#161c2e" stroke="#364668" stroke-width="1"/>`,
    ];

    for (let b = 0; b <= numBars; b++) {
      const x = (prX0 + ((prX1 - prX0) * b) / numBars).toFixed(1);
      const major = b % 8 === 0;
      lines.push(
        `<line x1="${x}" y1="${prY0}" x2="${x}" y2="${prY1}" stroke="${major ? "#5f76a6" : "#222c46"}" stroke-width="${major ? 1.8 : 0.8}"/>`,
      );
    }

    const midiLo = 34;
    const midiHi = 92;
    for (const ev of pianoRollEvents) {
      const x0 = prX0 + ((prX1 - prX0) * ev.t) / dur;
      const w = Math.max(2.5, ((prX1 - prX0) * ev.dur) / dur);
      const y = Math.max(
        prY0 + 3,
        Math.min(prY1 - 5, prY1 - ((prY1 - prY0) * (ev.midi - midiLo)) / (midiHi - midiLo)),
      );
      const col = colors[ev.voice] ?? "#dcdcdc";
      lines.push(
        `<rect x="${x0.toFixed(1)}" y="${(y - 2).toFixed(1)}" width="${w.toFixed(1)}" height="4" rx="1.5" fill="${col}" fill-opacity="0.9"/>`,
      );
    }

    let lx = 24;
    for (const [v, c] of Object.entries(colors)) {
      lines.push(`<rect x="${lx}" y="430" width="12" height="12" rx="2" fill="${c}"/>`);
      lines.push(`<text x="${lx + 17}" y="440" fill="#d2dcec" font-family="sans-serif" font-size="12">${v}</text>`);
      lx += 94;
    }

    const wfY0 = 456;
    const wfY1 = 600;
    const midY = (wfY0 + wfY1) / 2;
    const halfH = (wfY1 - wfY0) / 2 - 4;
    lines.push(
      `<rect x="${prX0}" y="${wfY0}" width="${prX1 - prX0}" height="${wfY1 - wfY0}" fill="#141a2a" stroke="#364668" stroke-width="1"/>`,
      `<line x1="${prX0}" y1="${midY}" x2="${prX1}" y2="${midY}" stroke="#303e5c" stroke-width="1"/>`,
    );
    for (let i = 0; i < waveEnv.length; i++) {
      const v = waveEnv[i];
      const x = (prX0 + ((prX1 - prX0) * i) / Math.max(1, waveEnv.length - 1)).toFixed(1);
      const h = Math.min(1, v) * halfH;
      const col = v > 0.88 ? "#ff6961" : "#64dcc8";
      lines.push(
        `<line x1="${x}" y1="${(midY - h).toFixed(1)}" x2="${x}" y2="${(midY + h).toFixed(1)}" stroke="${col}" stroke-width="2"/>`,
      );
    }
    lines.push(`</svg>`);
    writeFileSync(svgPath, lines.join("\n"));
    spawnSync("magick", [svgPath, pngPath], { stdio: "ignore" });
  }

  return {
    id,
    title: def.title,
    key: def.key,
    bpm: def.bpm,
    swing: def.swing,
    bars: def.bars.length,
    durationSec: Number(totalSec.toFixed(1)),
    peak: Number(peak.toFixed(3)),
    rmsDb: Number(rmsDb.toFixed(1)),
    sectionRmsDb,
    instrumentsUsed: [...instrumentsSet].sort(),
    melodyRangeSemitones: maxMidi - minMidi,
    melodyMinMidi: minMidi,
    melodyMaxMidi: maxMidi,
    melodyNoteCount,
    answerNoteCount,
    chordTonePct,
    harshClashCount,
    emptyMelodyBars,
    warnings,
    passed: warnings.length === 0,
  };
}

const args = process.argv.slice(2);
const target = args[0] ?? "all";
const writePng = !args.includes("--no-png");
const ids: PlayableMusicZone[] =
  target === "all"
    ? (Object.keys(MUSIC_TRACK_DEFS) as PlayableMusicZone[])
    : (target.split(",") as PlayableMusicZone[]);

let allOk = true;
for (const id of ids) {
  if (!(id in MUSIC_TRACK_DEFS)) {
    console.error(`Unknown track: ${id}`);
    process.exit(1);
  }
  const rep = auditTrack(id, writePng);
  const status = rep.passed ? "PASS" : "WARN";
  if (!rep.passed) allOk = false;
  console.log(
    `[${status}] ${rep.id.padEnd(13)} | ${rep.title.padEnd(22)} | ${rep.key.padEnd(14)} | ${String(rep.bpm).padStart(3)} BPM | ${rep.bars} bars (${rep.durationSec}s) | peak=${rep.peak} rms=${rep.rmsDb}dB | chordTone=${rep.chordTonePct}% | range=${rep.melodyRangeSemitones}st | voices=[${rep.instrumentsUsed.join(",")}]`,
  );
  if (rep.warnings.length) {
    for (const w of rep.warnings) console.log(`    ! ${w}`);
  }
}
process.exit(allOk ? 0 : 1);
