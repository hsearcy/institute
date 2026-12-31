import { describe, expect, test } from "bun:test";
import { REVERB_ZONES } from "../src/monsters/AudioReverb";
import {
  AUDIO_MANIFEST_KEYS,
  CEREMONY_AUDIO_PROFILES,
  SoundEngine,
  type CeremonyChimeNoteSpec,
  type CeremonyGlideNoteSpec,
  type KoCeremonyPhase,
} from "../src/monsters/SoundEngine";

function expectFiniteInRange(val: number, min: number, max: number) {
  expect(Number.isFinite(val)).toBe(true);
  expect(val).toBeGreaterThanOrEqual(min);
  expect(val).toBeLessThanOrEqual(max);
}

function assertChimeNotesValid(notes: readonly CeremonyChimeNoteSpec[], minCount = 1) {
  expect(notes.length).toBeGreaterThanOrEqual(minCount);
  let prevDelay = -1;
  for (const n of notes) {
    expectFiniteInRange(n.freqHz, 120, 8000);
    if (n.endFreqHz !== undefined) {
      expectFiniteInRange(n.endFreqHz, 120, 8000);
    }
    expectFiniteInRange(n.delaySec, 0, 1.5);
    expect(n.delaySec).toBeGreaterThanOrEqual(prevDelay);
    prevDelay = n.delaySec;
    expectFiniteInRange(n.durSec, 0.04, 1.0);
    expectFiniteInRange(n.gain, 0.02, 0.45);
  }
}

function assertGlideNoteValid(note: CeremonyGlideNoteSpec) {
  expectFiniteInRange(note.startHz, 40, 6000);
  if (note.midHz !== undefined) {
    expectFiniteInRange(note.midHz, 40, 6000);
  }
  expectFiniteInRange(note.endHz, 40, 6000);
  expectFiniteInRange(note.delaySec, 0, 1.0);
  expectFiniteInRange(note.durSec, 0.03, 0.8);
  expectFiniteInRange(note.gain, 0.02, 0.5);
  expectFiniteInRange(note.attackSec, 0.001, 0.15);
}

describe("SoundEngine — CEREMONY_AUDIO_PROFILES", () => {
  test("covers all capture orb, KO, and victory keys with valid manifest samples and finite bounds", () => {
    const manifestSet = new Set(AUDIO_MANIFEST_KEYS);

    // Required top-level sections and keys
    expect(Object.keys(CEREMONY_AUDIO_PROFILES.captureOrb).sort()).toEqual([
      "absorb",
      "bounce",
      "breakout",
      "catch_fanfare",
      "click",
      "throw",
      "wiggle",
    ]);
    expect(Object.keys(CEREMONY_AUDIO_PROFILES.ko).sort()).toEqual([
      "recall",
      "stagger",
      "thud",
    ]);
    expect(Object.keys(CEREMONY_AUDIO_PROFILES.victory).sort()).toEqual([
      "cheer_hop",
      "sparkle",
      "victory_fanfare",
    ]);

    const { captureOrb, ko, victory } = CEREMONY_AUDIO_PROFILES;

    // Every ceremony profile routes through biome reverb
    expect(captureOrb.throw.reverbRouted).toBe(true);
    expect(captureOrb.absorb.reverbRouted).toBe(true);
    expect(captureOrb.bounce.reverbRouted).toBe(true);
    expect(captureOrb.wiggle.reverbRouted).toBe(true);
    expect(captureOrb.click.reverbRouted).toBe(true);
    expect(captureOrb.catch_fanfare.reverbRouted).toBe(true);
    expect(captureOrb.breakout.reverbRouted).toBe(true);
    expect(ko.stagger.reverbRouted).toBe(true);
    expect(ko.thud.reverbRouted).toBe(true);
    expect(ko.recall.reverbRouted).toBe(true);
    expect(victory.cheer_hop.reverbRouted).toBe(true);
    expect(victory.sparkle.reverbRouted).toBe(true);
    expect(victory.victory_fanfare.reverbRouted).toBe(true);

    // Valid manifest keys for all sample-backed cues
    const sampleSpecs = [
      { key: captureOrb.throw.sample, vol: captureOrb.throw.sampleVol },
      { key: captureOrb.absorb.sample, vol: captureOrb.absorb.sampleVol },
      { key: captureOrb.wiggle.sample, vol: captureOrb.wiggle.sampleVol },
      { key: captureOrb.catch_fanfare.sample, vol: captureOrb.catch_fanfare.sampleVol },
      { key: captureOrb.breakout.sample, vol: captureOrb.breakout.sampleVol },
      { key: victory.victory_fanfare.sample, vol: victory.victory_fanfare.sampleVol },
    ];
    for (const s of sampleSpecs) {
      expect(manifestSet.has(s.key)).toBe(true);
      expectFiniteInRange(s.vol, 0.2, 1.1);
    }

    // Validate duck specs
    const duckSpecs = [
      captureOrb.absorb.duck,
      captureOrb.wiggle.duck,
      captureOrb.click.duck,
      captureOrb.catch_fanfare.duck,
      captureOrb.breakout.duck,
      ko.stagger.duck,
      ko.thud.duck,
      ko.recall.duck,
      victory.victory_fanfare.duck,
    ];
    for (const d of duckSpecs) {
      expectFiniteInRange(d.holdSec, 0.2, 2.0);
      expectFiniteInRange(d.duckLevel, 0.1, 0.7);
      expectFiniteInRange(d.releaseSec, 0.2, 1.5);
    }

    // Throw whoosh + zip bounds
    const tw = captureOrb.throw.whooshSynth;
    expectFiniteInRange(tw.startHz, 200, 3000);
    expectFiniteInRange(tw.peakHz, 1200, 8000);
    expectFiniteInRange(tw.endHz, 300, 4000);
    expect(tw.peakHz).toBeGreaterThan(tw.startHz);
    expectFiniteInRange(tw.q, 0.5, 5.0);
    expectFiniteInRange(tw.durSec, 0.04, 0.4);
    expectFiniteInRange(tw.gain, 0.04, 0.45);
    assertGlideNoteValid(captureOrb.throw.releaseZip);

    // Absorb rising harmonic vortex swell bounds
    const av = captureOrb.absorb.vortexSwell;
    expect(av.endHz).toBeGreaterThan(av.midHz);
    expect(av.midHz).toBeGreaterThan(av.startHz);
    expectFiniteInRange(av.startHz, 100, 1000);
    expectFiniteInRange(av.endHz, 500, 3000);
    expectFiniteInRange(av.durSec, 0.1, 0.8);
    expectFiniteInRange(av.gain, 0.04, 0.4);
    expectFiniteInRange(av.harmonicRatio, 1.2, 3.0);
    expectFiniteInRange(av.harmonicGain, 0.02, 0.35);
    expect(av.airEndHz).toBeGreaterThan(av.airStartHz);
    expectFiniteInRange(av.airGain, 0.03, 0.35);

    // Bounce 1 -> 2 -> 3 descending pitch and volume invariants
    expect(captureOrb.bounce.steps.length).toBe(3);
    for (let i = 0; i < 3; i++) {
      const step = captureOrb.bounce.steps[i];
      expect(step.bounceIndex).toBe((i + 1) as 1 | 2 | 3);
      expect(step.knockStartHz).toBeGreaterThan(step.knockEndHz);
      expect(step.subStartHz).toBeGreaterThan(step.subEndHz);
      expect(step.ringHz).toBeGreaterThan(step.ringEndHz);
      expect(step.clickFreqHz).toBeGreaterThan(step.clickEndHz);
      expectFiniteInRange(step.subStartHz, 60, 180);
      expectFiniteInRange(step.subEndHz, 30, 80);
      expectFiniteInRange(step.knockGain, 0.05, 0.45);
      expectFiniteInRange(step.subGain, 0.05, 0.45);
      expectFiniteInRange(step.ringGain, 0.02, 0.25);
      expectFiniteInRange(step.clickGain, 0.03, 0.35);

      if (i > 0) {
        const prev = captureOrb.bounce.steps[i - 1];
        expect(step.knockStartHz).toBeLessThan(prev.knockStartHz);
        expect(step.ringHz).toBeLessThan(prev.ringHz);
        expect(step.subStartHz).toBeLessThan(prev.subStartHz);
        expect(step.clickFreqHz).toBeLessThan(prev.clickFreqHz);
        expect(step.knockGain).toBeLessThan(prev.knockGain);
        expect(step.ringGain).toBeLessThan(prev.ringGain);
        expect(step.subGain).toBeLessThan(prev.subGain);
        expect(step.clickGain).toBeLessThan(prev.clickGain);
      }
    }

    // Wiggle 1 -> 2 -> 3 rising suspense + wiggle 3 shimmer
    expect(captureOrb.wiggle.steps.length).toBe(3);
    for (let i = 0; i < 3; i++) {
      const s = captureOrb.wiggle.steps[i];
      expect(s.step).toBe((i + 1) as 1 | 2 | 3);
      expectFiniteInRange(s.sampleRate, 0.8, 1.5);
      expectFiniteInRange(s.baseFreqHz, 150, 500);
      expectFiniteInRange(s.wubGain, 0.05, 0.4);
      expectFiniteInRange(s.tockGain, 0.05, 0.45);
      expectFiniteInRange(s.tockTransientHz, 1000, 6000);
      expectFiniteInRange(s.tockTransientGain, 0.03, 0.35);
      if (i > 0) {
        const prev = captureOrb.wiggle.steps[i - 1];
        expect(s.sampleRate).toBeGreaterThan(prev.sampleRate);
        expect(s.baseFreqHz).toBeGreaterThan(prev.baseFreqHz);
        expect(s.tockTransientHz).toBeGreaterThan(prev.tockTransientHz);
      }
    }
    const wiggle3Shimmer = captureOrb.wiggle.steps[2].shimmerNotes;
    expect(wiggle3Shimmer).toBeDefined();
    assertChimeNotesValid(wiggle3Shimmer!, 2);
    expect(wiggle3Shimmer![1].freqHz).toBeGreaterThan(wiggle3Shimmer![0].freqHz);

    // Click mechanical latch + crystalline lock triad
    expectFiniteInRange(captureOrb.click.latch1.startHz, 800, 4000);
    expectFiniteInRange(captureOrb.click.latch2.startHz, 1200, 5000);
    expect(captureOrb.click.latchThump.startHz).toBeGreaterThan(captureOrb.click.latchThump.endHz);
    assertChimeNotesValid(captureOrb.click.lockTriadNotes, 3);
    expect(captureOrb.click.lockTriadNotes[1].freqHz).toBeGreaterThan(
      captureOrb.click.lockTriadNotes[0].freqHz,
    );
    expect(captureOrb.click.lockTriadNotes[2].freqHz).toBeGreaterThan(
      captureOrb.click.lockTriadNotes[1].freqHz,
    );

    // Catch fanfare & victory fanfare overtone chimes
    assertChimeNotesValid(captureOrb.catch_fanfare.overtoneNotes, 3);
    assertChimeNotesValid(victory.victory_fanfare.overtoneNotes, 3);

    // Breakout shell-pop crack + warm bass push
    expect(captureOrb.breakout.shellCrackNoise.startHz).toBeGreaterThan(
      captureOrb.breakout.shellCrackNoise.endHz,
    );
    expectFiniteInRange(captureOrb.breakout.shellCrackNoise.gain, 0.1, 0.6);
    expect(captureOrb.breakout.shellPopTone.startHz).toBeGreaterThan(
      captureOrb.breakout.shellPopTone.endHz,
    );
    expect(captureOrb.breakout.bassPush.startHz).toBeGreaterThan(captureOrb.breakout.bassPush.endHz);
    expectFiniteInRange(captureOrb.breakout.bassPush.endHz, 30, 70);
    expectFiniteInRange(captureOrb.breakout.bassPush.gain, 0.2, 0.7);

    // KO stagger: warm, gentle descending 2-note sigh (never sawtooth/square)
    expect(ko.stagger.sighNotes.length).toBe(2);
    for (const note of ko.stagger.sighNotes) {
      assertGlideNoteValid(note);
      expect(note.waveform === "sine" || note.waveform === "triangle").toBe(true);
      expect(note.endHz).toBeLessThan(note.startHz);
    }
    expect(ko.stagger.sighNotes[1].startHz).toBeLessThan(ko.stagger.sighNotes[0].startHz);
    assertGlideNoteValid(ko.stagger.warmUnderlay);
    expectFiniteInRange(ko.stagger.heavyPitchScale, 0.75, 0.98);

    // KO thud: heavy is deeper and weightier than normal
    expect(ko.thud.heavy.subStartHz).toBeLessThan(ko.thud.normal.subStartHz);
    expect(ko.thud.heavy.subEndHz).toBeLessThan(ko.thud.normal.subEndHz);
    expect(ko.thud.heavy.subGain).toBeGreaterThan(ko.thud.normal.subGain);
    expect(ko.thud.heavy.brushGain).toBeGreaterThan(ko.thud.normal.brushGain);
    expectFiniteInRange(ko.thud.heavy.subEndHz, 26, 60);
    expectFiniteInRange(ko.thud.normal.brushStartHz, 400, 2500);

    // KO recall: ascending graceful chime arpeggio
    assertChimeNotesValid(ko.recall.arpeggioNotes, 3);
    for (let i = 1; i < ko.recall.arpeggioNotes.length; i++) {
      expect(ko.recall.arpeggioNotes[i].freqHz).toBeGreaterThan(
        ko.recall.arpeggioNotes[i - 1].freqHz,
      );
    }
    expect(ko.recall.shimmerTailNoise.endHz).toBeGreaterThan(ko.recall.shimmerTailNoise.startHz);

    // Victory cheer_hop & sparkle
    assertGlideNoteValid(victory.cheer_hop.hopChirp);
    assertGlideNoteValid(victory.cheer_hop.hopHarmonic);
    expect(victory.cheer_hop.hopChirp.endHz).toBeGreaterThan(victory.cheer_hop.hopChirp.startHz);
    assertChimeNotesValid(victory.sparkle.glintNotes, 3);
    for (let i = 1; i < victory.sparkle.glintNotes.length; i++) {
      expect(victory.sparkle.glintNotes[i].freqHz).toBeGreaterThan(
        victory.sparkle.glintNotes[i - 1].freqHz,
      );
    }
  });
});

describe("SoundEngine — Ceremony Playback (Headless Safety & Biome Reverb Routing)", () => {
  test("executes all capture orb, KO, and victory methods safely in headless environments", () => {
    const engine = new SoundEngine();
    engine.setReverbZone("citadel_hall");
    expect(engine.getReverbZone()).toBe("citadel_hall");

    // Capture Orb cues including boundary & NaN safety
    engine.playOrbThrow();
    engine.playOrbAbsorb();
    engine.playOrbBounce(1);
    engine.playOrbBounce(2);
    engine.playOrbBounce(3);
    engine.playOrbBounce(Number.NaN as 1);
    engine.playOrbWiggle(1);
    engine.playOrbWiggle(2);
    engine.playOrbWiggle(3);
    engine.playOrbWiggle(Number.NaN);
    engine.playOrbClick();
    engine.playCatchFanfare();
    engine.playOrbBreakout();

    // KO Faint phases
    const koPhases: readonly KoCeremonyPhase[] = ["stagger", "thud", "recall"];
    for (const phase of koPhases) {
      engine.playKoFaint(phase);
      engine.playKoFaint(phase, { heavy: true });
    }

    // Victory celebration cues including edge-case intensities
    engine.playVictorySparkle();
    engine.playVictorySparkle(0.5);
    engine.playVictorySparkle(1.4);
    engine.playVictorySparkle(Number.NaN);
    engine.playVictorySparkle(-2);
    engine.playVictory();

    // Muted & disposed safety
    engine.setMuted(true);
    engine.playOrbBounce(1);
    engine.playKoFaint("thud", { heavy: true });
    engine.playVictorySparkle(1.2);
    engine.dispose();
    engine.playOrbClick();
    engine.playVictory();
  });

  test("routes all ceremony layers cleanly through SFX punch + dual-convolver biome reverb with zero NaNs", () => {
    interface MockAudioNode {
      id: number;
      kind: string;
      connectedTo: MockAudioNode[];
      connect(dest: MockAudioNode): MockAudioNode;
      disconnect(): void;
      gain: ReturnType<typeof makeParam>;
      frequency: ReturnType<typeof makeParam>;
      Q: ReturnType<typeof makeParam>;
      threshold: ReturnType<typeof makeParam>;
      knee: ReturnType<typeof makeParam>;
      ratio: ReturnType<typeof makeParam>;
      attack: ReturnType<typeof makeParam>;
      release: ReturnType<typeof makeParam>;
      playbackRate: ReturnType<typeof makeParam>;
      delayTime: ReturnType<typeof makeParam>;
      pan: ReturnType<typeof makeParam>;
      detune: ReturnType<typeof makeParam>;
      type: string;
      curve: Float32Array | null;
      oversample: string;
      normalize: boolean;
      buffer: AudioBuffer | null;
      loop: boolean;
      onended: (() => void) | null;
      start: (when?: number, offset?: number) => void;
      stop: (when?: number) => void;
    }

    let nextNodeId = 1;
    const nodes: MockAudioNode[] = [];
    const scheduledNumbers: number[] = [];

    const makeParam = (initial = 0) => ({
      value: initial,
      setValueAtTime: (v: number, t: number) => {
        scheduledNumbers.push(v, t);
      },
      exponentialRampToValueAtTime: (v: number, t: number) => {
        scheduledNumbers.push(v, t);
      },
      linearRampToValueAtTime: (v: number, t: number) => {
        scheduledNumbers.push(v, t);
      },
      setTargetAtTime: (v: number, t: number, tau: number) => {
        scheduledNumbers.push(v, t, tau);
      },
      cancelScheduledValues: (t: number) => {
        scheduledNumbers.push(t);
      },
      cancelAndHoldAtTime: (t: number) => {
        scheduledNumbers.push(t);
      },
    });

    const makeNode = (kind: string): MockAudioNode => {
      const node: MockAudioNode = {
        id: nextNodeId++,
        kind,
        connectedTo: [],
        connect(dest: MockAudioNode) {
          node.connectedTo.push(dest);
          return dest;
        },
        disconnect() {},
        gain: makeParam(1),
        frequency: makeParam(1000),
        Q: makeParam(1),
        threshold: makeParam(-10),
        knee: makeParam(12),
        ratio: makeParam(4),
        attack: makeParam(0.005),
        release: makeParam(0.1),
        playbackRate: makeParam(1),
        delayTime: makeParam(0),
        pan: makeParam(0),
        detune: makeParam(0),
        type: "sine",
        curve: null,
        oversample: "none",
        normalize: true,
        buffer: null,
        loop: false,
        onended: null,
        start: (when = 0, offset = 0) => {
          scheduledNumbers.push(when, offset);
        },
        stop: (when = 0) => {
          scheduledNumbers.push(when);
        },
      };
      nodes.push(node);
      return node;
    };

    class MockAudioContext {
      sampleRate = 44100;
      state = "running";
      currentTime = 1.5;
      destination = makeNode("destination");
      createGain() {
        return makeNode("gain");
      }
      createDynamicsCompressor() {
        return makeNode("compressor");
      }
      createWaveShaper() {
        return makeNode("waveshaper");
      }
      createBiquadFilter() {
        return makeNode("biquad");
      }
      createConvolver() {
        return makeNode("convolver");
      }
      createOscillator() {
        return makeNode("oscillator");
      }
      createBufferSource() {
        return makeNode("bufferSource");
      }
      createDelay() {
        return makeNode("delay");
      }
      createStereoPanner() {
        return makeNode("panner");
      }
      createPeriodicWave() {
        return {};
      }
      createBuffer(channels: number, length: number, sampleRate: number) {
        const data = Array.from({ length: channels }, () => new Float32Array(length));
        return {
          numberOfChannels: channels,
          length,
          sampleRate,
          duration: length / sampleRate,
          getChannelData: (ch: number) => data[ch],
          copyToChannel: (src: Float32Array, ch: number) => {
            data[ch].set(src);
          },
        } as unknown as AudioBuffer;
      }
      async decodeAudioData() {
        return this.createBuffer(2, 1024, this.sampleRate);
      }
      resume() {
        return Promise.resolve();
      }
      suspend() {
        return Promise.resolve();
      }
      close() {
        return Promise.resolve();
      }
    }

    const prevWindow = (globalThis as { window?: unknown }).window;
    const prevFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({
        ok: true,
        status: 200,
        arrayBuffer: async () => new ArrayBuffer(16),
      }) as Response) as unknown as typeof fetch;
    (globalThis as { window?: unknown }).window = {
      AudioContext: MockAudioContext,
      localStorage: { getItem: () => null, setItem: () => {} },
    };

    try {
      const engine = new SoundEngine();
      engine.setMusicMuted(true);
      engine.setReverbZone("frost_cavern");

      // Spin up audio graph via playOrbBounce(1)
      engine.playOrbBounce(1);

      // Verify SFX bus connects to BOTH punch WaveShaper AND highpass -> 2 reverb Convolvers
      const waveshaper = nodes.find((n) => n.kind === "waveshaper");
      const convolvers = nodes.filter((n) => n.kind === "convolver");
      const reverbHighPass = nodes.find(
        (n) =>
          n.kind === "biquad" &&
          n.type === "highpass" &&
          convolvers.every((c) => n.connectedTo.includes(c)),
      );
      expect(waveshaper).toBeDefined();
      expect(convolvers.length).toBe(2);
      expect(reverbHighPass).toBeDefined();

      // Locate the SFX bus gain node (the node wired to both waveshaper and reverbHighPass)
      const sfxBus = nodes.find(
        (n) =>
          n.kind === "gain" &&
          n.connectedTo.includes(waveshaper!) &&
          n.connectedTo.includes(reverbHighPass!),
      );
      expect(sfxBus).toBeDefined();

      // Helper to verify every oscillator/bufferSource created by a ceremony cue feeds into sfxBus
      const countAndAssertRoutesToSfx = (fn: () => void) => {
        const beforeCount = nodes.length;
        fn();
        const created = nodes.slice(beforeCount);
        const oscs = created.filter((n) => n.kind === "oscillator");
        const noiseSources = created.filter((n) => n.kind === "bufferSource");
        expect(oscs.length + noiseSources.length).toBeGreaterThan(0);

        // Walk each oscillator/noise source downstream and verify it lands on sfxBus
        for (const src of [...oscs, ...noiseSources]) {
          let reachedSfx = false;
          const queue: MockAudioNode[] = [src];
          const visited = new Set<number>();
          while (queue.length > 0) {
            const cur = queue.shift()!;
            if (cur === sfxBus) {
              reachedSfx = true;
              break;
            }
            if (visited.has(cur.id)) continue;
            visited.add(cur.id);
            for (const next of cur.connectedTo) {
              queue.push(next);
            }
          }
          expect(reachedSfx).toBe(true);
        }
        return { oscCount: oscs.length, noiseCount: noiseSources.length };
      };

      // Verify every ceremony cue routes through sfxBus (punch + biome reverb)
      const throwCounts = countAndAssertRoutesToSfx(() => engine.playOrbThrow());
      expect(throwCounts.noiseCount).toBeGreaterThanOrEqual(1);
      expect(throwCounts.oscCount).toBeGreaterThanOrEqual(1);

      const absorbCounts = countAndAssertRoutesToSfx(() => engine.playOrbAbsorb());
      expect(absorbCounts.oscCount).toBeGreaterThanOrEqual(2);
      expect(absorbCounts.noiseCount).toBeGreaterThanOrEqual(1);
      expect(engine.getAudioDebugState().duckTarget).toBeLessThan(0.5);

      for (const b of [1, 2, 3] as const) {
        const bounceCounts = countAndAssertRoutesToSfx(() => engine.playOrbBounce(b));
        expect(bounceCounts.oscCount).toBe(3); // sub + knock + metallic ring
        expect(bounceCounts.noiseCount).toBe(1); // contact tap transient
      }

      const wiggle1Counts = countAndAssertRoutesToSfx(() => engine.playOrbWiggle(1));
      const wiggle2Counts = countAndAssertRoutesToSfx(() => engine.playOrbWiggle(2));
      const wiggle3Counts = countAndAssertRoutesToSfx(() => engine.playOrbWiggle(3));
      expect(wiggle1Counts.oscCount).toBe(2); // wub + tock
      expect(wiggle1Counts.noiseCount).toBe(1); // tock transient
      expect(wiggle2Counts.oscCount).toBe(2);
      expect(wiggle3Counts.oscCount).toBe(4); // wub + tock + 2 suspense shimmer notes

      const clickCounts = countAndAssertRoutesToSfx(() => engine.playOrbClick());
      expect(clickCounts.oscCount).toBe(6); // latch1 + latch2 + latchThump + 3-note crystalline lock triad
      expect(clickCounts.noiseCount).toBe(1); // latch snap noise

      const breakoutCounts = countAndAssertRoutesToSfx(() => engine.playOrbBreakout());
      expect(breakoutCounts.oscCount).toBe(2); // shellPopTone + bassPush
      expect(breakoutCounts.noiseCount).toBe(1); // shellCrackNoise

      const catchCounts = countAndAssertRoutesToSfx(() => engine.playCatchFanfare());
      expect(catchCounts.oscCount).toBe(CEREMONY_AUDIO_PROFILES.captureOrb.catch_fanfare.overtoneNotes.length);
      expect(engine.getAudioDebugState().duckTarget).toBeLessThanOrEqual(0.3);

      const staggerCounts = countAndAssertRoutesToSfx(() => engine.playKoFaint("stagger"));
      expect(staggerCounts.oscCount).toBe(3); // 2 sigh glides + warm underlay

      const thudNormalCounts = countAndAssertRoutesToSfx(() => engine.playKoFaint("thud"));
      const thudHeavyCounts = countAndAssertRoutesToSfx(() => engine.playKoFaint("thud", { heavy: true }));
      expect(thudNormalCounts.oscCount).toBe(2); // sub + body
      expect(thudNormalCounts.noiseCount).toBe(1); // muted grass/dirt brush
      expect(thudHeavyCounts.oscCount).toBe(2);
      expect(thudHeavyCounts.noiseCount).toBe(1);

      const recallCounts = countAndAssertRoutesToSfx(() => engine.playKoFaint("recall"));
      expect(recallCounts.oscCount).toBe(CEREMONY_AUDIO_PROFILES.ko.recall.arpeggioNotes.length);
      expect(recallCounts.noiseCount).toBe(1); // airy shimmer tail

      const sparkleCounts = countAndAssertRoutesToSfx(() => engine.playVictorySparkle(1.15));
      expect(sparkleCounts.oscCount).toBe(
        2 + CEREMONY_AUDIO_PROFILES.victory.sparkle.glintNotes.length,
      );
      expect(sparkleCounts.noiseCount).toBe(1);

      const victoryCounts = countAndAssertRoutesToSfx(() => engine.playVictory());
      expect(victoryCounts.oscCount).toBe(CEREMONY_AUDIO_PROFILES.victory.victory_fanfare.overtoneNotes.length);

      // Exercise biome reverb crossfades across all 7 ReverbZones while triggering ceremony cues
      for (const zone of REVERB_ZONES) {
        engine.setReverbZone(zone);
        expect(engine.getReverbZone()).toBe(zone);
        engine.playOrbBounce(2);
        engine.playKoFaint("recall");
        engine.playVictorySparkle(Number.NaN);
      }

      // Every AudioParam and timing value scheduled across all calls must be strictly finite
      expect(scheduledNumbers.length).toBeGreaterThan(250);
      expect(scheduledNumbers.every((n) => Number.isFinite(n))).toBe(true);

      engine.dispose();
    } finally {
      globalThis.fetch = prevFetch;
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });
});
