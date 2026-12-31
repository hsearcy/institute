import { describe, expect, test } from "bun:test";
import { REVERB_ZONES, type ReverbZone } from "../src/monsters/AudioReverb";
import {
  ALL_RANGED_SPELLS,
  type RangedAudioPhase,
  type RangedSpellKind,
} from "../src/monsters/RangedStrike";
import {
  AUDIO_MANIFEST_KEYS,
  RANGED_AUDIO_PROFILES,
  SoundEngine,
  renderRangedShowcaseAudioWav,
  type RangedPhaseSampleSpec,
} from "../src/monsters/SoundEngine";

const ALL_RANGED_PHASES: readonly RangedAudioPhase[] = [
  "charge",
  "release",
  "volley",
  "sustain",
  "impact",
  "aftermath",
] as const;

function expectFiniteInRange(val: number, min: number, max: number) {
  expect(Number.isFinite(val)).toBe(true);
  expect(val).toBeGreaterThanOrEqual(min);
  expect(val).toBeLessThanOrEqual(max);
}

function assertValidWavHeader(wav: ArrayBuffer, expectedFrames: number, sampleRate: number) {
  expect(wav.byteLength).toBe(44 + expectedFrames * 4);
  const bytes = new Uint8Array(wav);
  const ascii = (start: number, len: number) =>
    String.fromCharCode(...bytes.slice(start, start + len));
  expect(ascii(0, 4)).toBe("RIFF");
  expect(ascii(8, 4)).toBe("WAVE");
  expect(ascii(12, 4)).toBe("fmt ");
  expect(ascii(36, 4)).toBe("data");

  const view = new DataView(wav);
  expect(view.getUint32(4, true)).toBe(36 + expectedFrames * 4);
  expect(view.getUint16(20, true)).toBe(1); // PCM
  expect(view.getUint16(22, true)).toBe(2); // Stereo
  expect(view.getUint32(24, true)).toBe(sampleRate);
  expect(view.getUint16(34, true)).toBe(16); // 16-bit
  expect(view.getUint32(40, true)).toBe(expectedFrames * 4);
}

describe("SoundEngine — RANGED_AUDIO_PROFILES (All 18 Ranged Spells)", () => {
  test("covers all 18 ALL_RANGED_SPELLS with valid manifest samples, bounded finite synths, and distinct signatures", () => {
    const manifestSet = new Set(AUDIO_MANIFEST_KEYS);
    const chargeFingerprints = new Set<string>();
    const releaseFingerprints = new Set<string>();
    const impactFingerprints = new Set<string>();

    expect(ALL_RANGED_SPELLS.length).toBe(18);
    expect(Object.keys(RANGED_AUDIO_PROFILES).length).toBe(18);

    for (const kind of ALL_RANGED_SPELLS) {
      const p = RANGED_AUDIO_PROFILES[kind];
      expect(p).toBeDefined();
      expect(p.kind).toBe(kind);

      // 1. Validate all 6 sample specs against AUDIO_MANIFEST_KEYS
      const phaseSpecs: readonly RangedPhaseSampleSpec[] = [
        p.charge,
        p.release,
        p.volley,
        p.sustain,
        p.impact,
        p.aftermath,
      ];
      for (const spec of phaseSpecs) {
        expect(manifestSet.has(spec.sample)).toBe(true);
        expectFiniteInRange(spec.vol, 0.1, 1.15);
        expectFiniteInRange(spec.rate, 0.55, 1.75);
        if (spec.filterFreq !== undefined) {
          expectFiniteInRange(spec.filterFreq, 800, 14000);
        }
        if (spec.secondarySample !== undefined) {
          expect(manifestSet.has(spec.secondarySample)).toBe(true);
          if (spec.secondaryVol !== undefined) expectFiniteInRange(spec.secondaryVol, 0.1, 1.0);
          if (spec.secondaryRate !== undefined) expectFiniteInRange(spec.secondaryRate, 0.55, 1.75);
          if (spec.secondaryDelaySec !== undefined) expectFiniteInRange(spec.secondaryDelaySec, 0, 0.25);
        }
      }

      // 2. Validate chargeSynth
      const c = p.chargeSynth;
      expectFiniteInRange(c.toneStartHz, 40, 4000);
      expectFiniteInRange(c.toneEndHz, 40, 6000);
      expectFiniteInRange(c.toneDurSec, 0.04, 0.6);
      expectFiniteInRange(c.toneGain, 0.05, 0.5);
      expectFiniteInRange(c.noiseStartHz, 100, 10000);
      expectFiniteInRange(c.noiseEndHz, 100, 12000);
      expectFiniteInRange(c.noiseQ, 0.5, 6.0);
      expectFiniteInRange(c.noiseDurSec, 0.04, 0.6);
      expectFiniteInRange(c.noiseGain, 0.05, 0.5);
      if (c.harmonicRatio !== undefined) expectFiniteInRange(c.harmonicRatio, 1.1, 4.0);
      if (c.harmonicGain !== undefined) expectFiniteInRange(c.harmonicGain, 0.02, 0.4);

      // 3. Validate releaseSynth
      const r = p.releaseSynth;
      expectFiniteInRange(r.whooshStartHz, 150, 10000);
      expectFiniteInRange(r.whooshPeakHz, 200, 12000);
      expectFiniteInRange(r.whooshEndHz, 150, 10000);
      expectFiniteInRange(r.whooshQ, 0.6, 6.0);
      expectFiniteInRange(r.whooshDurSec, 0.05, 0.6);
      expectFiniteInRange(r.whooshGain, 0.08, 0.55);
      if (r.launchTone) {
        expectFiniteInRange(r.launchTone.startHz, 60, 8000);
        expectFiniteInRange(r.launchTone.endHz, 60, 8000);
        if (r.launchTone.midHz !== undefined) expectFiniteInRange(r.launchTone.midHz, 60, 8000);
        expectFiniteInRange(r.launchTone.durSec, 0.03, 0.5);
        expectFiniteInRange(r.launchTone.gain, 0.05, 0.45);
      }
      if (r.subThump) {
        expect(r.subThump.startHz).toBeGreaterThan(r.subThump.endHz);
        expectFiniteInRange(r.subThump.endHz, 24, 90);
        expectFiniteInRange(r.subThump.durSec, 0.06, 0.4);
        expectFiniteInRange(r.subThump.gain, 0.1, 0.7);
      }

      // 4. Validate volleySynth
      const v = p.volleySynth;
      expectFiniteInRange(v.beatPitchStep, 0.04, 0.25);
      expectFiniteInRange(v.startHz, 100, 6000);
      expectFiniteInRange(v.endHz, 100, 6000);
      expectFiniteInRange(v.durSec, 0.03, 0.35);
      expectFiniteInRange(v.gain, 0.08, 0.5);
      expectFiniteInRange(v.burstFreqHz, 600, 10000);
      expectFiniteInRange(v.burstQ, 0.7, 6.0);
      expectFiniteInRange(v.burstDurSec, 0.015, 0.2);
      expectFiniteInRange(v.burstGain, 0.08, 0.5);

      // 5. Validate sustainSynth
      const s = p.sustainSynth;
      expectFiniteInRange(s.noiseStartHz, 150, 10000);
      expectFiniteInRange(s.noisePeakHz, 300, 12000);
      expectFiniteInRange(s.noiseEndHz, 150, 10000);
      expectFiniteInRange(s.noiseQ, 0.6, 6.0);
      expectFiniteInRange(s.noiseDurSec, 0.1, 0.7);
      expectFiniteInRange(s.noiseGain, 0.08, 0.5);
      expectFiniteInRange(s.droneStartHz, 50, 4000);
      expectFiniteInRange(s.droneEndHz, 50, 4000);
      expectFiniteInRange(s.droneDurSec, 0.1, 0.7);
      expectFiniteInRange(s.droneGain, 0.05, 0.4);

      // 6. Validate impactSynth
      const imp = p.impactSynth;
      expect(imp.subStartHz).toBeGreaterThan(imp.subEndHz);
      expectFiniteInRange(imp.subStartHz, 60, 260);
      expectFiniteInRange(imp.subEndHz, 24, 90);
      expectFiniteInRange(imp.subDurSec, 0.06, 0.55);
      expectFiniteInRange(imp.subGain, 0.2, 0.85);
      expectFiniteInRange(imp.crackFreqHz, 1200, 9000);
      expectFiniteInRange(imp.crackQ, 0.7, 5.0);
      expectFiniteInRange(imp.crackDurSec, 0.018, 0.15);
      expectFiniteInRange(imp.crackGain, 0.2, 0.75);
      expectFiniteInRange(imp.beatPitchStep, 0.03, 0.2);
      if (imp.bellHarmonicsHz) {
        expect(imp.bellHarmonicsHz.length).toBeGreaterThanOrEqual(2);
        for (const hz of imp.bellHarmonicsHz) {
          expectFiniteInRange(hz, 220, 8000);
        }
      }
      if (imp.scatterDelaysSec) {
        let prevDelay = 0;
        for (const d of imp.scatterDelaysSec) {
          expect(d).toBeGreaterThan(prevDelay);
          expect(d).toBeLessThan(0.35);
          prevDelay = d;
        }
      }

      // 7. Validate aftermathSynth
      const af = p.aftermathSynth;
      expectFiniteInRange(af.tailNoiseStartHz, 200, 10000);
      expectFiniteInRange(af.tailNoiseEndHz, 100, 6000);
      expectFiniteInRange(af.tailNoiseQ, 0.5, 5.0);
      expectFiniteInRange(af.tailNoiseDurSec, 0.12, 0.85);
      expectFiniteInRange(af.tailNoiseGain, 0.05, 0.4);
      if (af.tailTone) {
        expectFiniteInRange(af.tailTone.startHz, 35, 4000);
        expectFiniteInRange(af.tailTone.endHz, 24, 4000);
        expectFiniteInRange(af.tailTone.durSec, 0.12, 0.85);
        expectFiniteInRange(af.tailTone.gain, 0.05, 0.5);
      }

      // 8. Ensure every spell has a distinct charge, release, and impact acoustic fingerprint
      const chargeFp = `${p.charge.sample}|${c.toneStartHz}|${c.toneEndHz}|${c.noiseStartHz}|${c.noiseEndHz}`;
      const releaseFp = `${p.release.sample}|${r.whooshStartHz}|${r.whooshPeakHz}|${r.whooshEndHz}|${r.launchTone?.startHz ?? 0}`;
      const impactFp = `${p.impact.sample}|${imp.subStartHz}|${imp.subEndHz}|${imp.crackFreqHz}|${imp.signatureTone?.startHz ?? 0}`;

      expect(chargeFingerprints.has(chargeFp)).toBe(false);
      expect(releaseFingerprints.has(releaseFp)).toBe(false);
      expect(impactFingerprints.has(impactFp)).toBe(false);
      chargeFingerprints.add(chargeFp);
      releaseFingerprints.add(releaseFp);
      impactFingerprints.add(impactFp);
    }
  });

  test("preserves bespoke acoustic hallmarks across elemental families and power tiers", () => {
    // Fire tiering: fireburst deeper & heavier than fireball
    expect(RANGED_AUDIO_PROFILES.fireburst.impactSynth.subGain).toBeGreaterThan(
      RANGED_AUDIO_PROFILES.fireball.impactSynth.subGain,
    );
    expect(RANGED_AUDIO_PROFILES.fireburst.sustainSynth.noiseDurSec).toBeGreaterThanOrEqual(0.35);

    // Nature: vines crisp whip-snap vs leafstorm swirling razor vortex
    expect(RANGED_AUDIO_PROFILES.vines.impactSynth.crackGain).toBeGreaterThanOrEqual(0.48);
    expect(RANGED_AUDIO_PROFILES.leafstorm.sustainSynth.noisePeakHz).toBeGreaterThanOrEqual(3800);

    // Water: bubble ascending pop-pop-POP volley vs wave heavy tidal surf
    expect(RANGED_AUDIO_PROFILES.bubble.volleySynth.beatPitchStep).toBeGreaterThanOrEqual(0.14);
    expect(RANGED_AUDIO_PROFILES.bubble.volleySynth.endHz).toBeGreaterThan(
      RANGED_AUDIO_PROFILES.bubble.volleySynth.startHz,
    );
    expect(RANGED_AUDIO_PROFILES.wave.impactSynth.subGain).toBeGreaterThan(
      RANGED_AUDIO_PROFILES.bubble.impactSynth.subGain,
    );

    // Electric: sparkburst high static crackle vs lightning electrostatic whine + thunder boom
    expect(RANGED_AUDIO_PROFILES.sparkburst.chargeSynth.noiseEndHz).toBeGreaterThanOrEqual(6000);
    expect(RANGED_AUDIO_PROFILES.lightning.chargeSynth.toneEndHz).toBeGreaterThan(
      RANGED_AUDIO_PROFILES.lightning.chargeSynth.toneStartHz * 3,
    );
    expect(RANGED_AUDIO_PROFILES.lightning.impactSynth.subEndHz).toBeLessThanOrEqual(34);
    expect(RANGED_AUDIO_PROFILES.lightning.aftermathSynth.tailTone?.endHz).toBeLessThanOrEqual(36);

    // Crystal: shards ascending chime-chime-CLINK volley vs crystalburst seismic spire eruption
    expect(RANGED_AUDIO_PROFILES.shards.volleySynth.beatPitchStep).toBeGreaterThanOrEqual(0.14);
    expect(RANGED_AUDIO_PROFILES.shards.impactSynth.bellHarmonicsHz?.length).toBeGreaterThanOrEqual(3);
    expect(RANGED_AUDIO_PROFILES.crystalburst.releaseSynth.subThump).toBeDefined();
    expect(RANGED_AUDIO_PROFILES.crystalburst.impactSynth.subGain).toBeGreaterThan(
      RANGED_AUDIO_PROFILES.shards.impactSynth.subGain,
    );

    // Ice: frost brittle high crackle vs iceburst glacial slam & shattering freeze
    expect(RANGED_AUDIO_PROFILES.frost.impactSynth.crackFreqHz).toBeGreaterThanOrEqual(6000);
    expect(RANGED_AUDIO_PROFILES.iceburst.impactSynth.subGain).toBeGreaterThan(
      RANGED_AUDIO_PROFILES.frost.impactSynth.subGain,
    );

    // Wind: gust wide wing-slash vs windburst howling cyclone sustain
    expect(RANGED_AUDIO_PROFILES.gust.releaseSynth.whooshPeakHz).toBeGreaterThanOrEqual(3000);
    expect(RANGED_AUDIO_PROFILES.windburst.sustainSynth.noiseDurSec).toBeGreaterThanOrEqual(0.36);
    expect(RANGED_AUDIO_PROFILES.windburst.impactSynth.subGain).toBeGreaterThan(
      RANGED_AUDIO_PROFILES.gust.impactSynth.subGain,
    );

    // Starlight: starlight_horn singing bell beam vs starlight cascading harp/starfall chime volley
    expect(RANGED_AUDIO_PROFILES.starlight_horn.impactSynth.bellHarmonicsHz?.length).toBeGreaterThanOrEqual(3);
    expect(RANGED_AUDIO_PROFILES.starlight.volleySynth.beatPitchStep).toBeGreaterThanOrEqual(0.16);
    expect(RANGED_AUDIO_PROFILES.starlight.impactSynth.bellHarmonicsHz?.length).toBeGreaterThanOrEqual(4);

    // Dragon & Cosmic: dragonbreath heavy sub-harmonic roar vs cometburst Doppler whistle + seismic crater boom
    expect(RANGED_AUDIO_PROFILES.dragonbreath.chargeSynth.toneStartHz).toBeLessThanOrEqual(90);
    expect(RANGED_AUDIO_PROFILES.dragonbreath.sustainSynth.droneStartHz).toBeLessThanOrEqual(110);
    expect(RANGED_AUDIO_PROFILES.cometburst.releaseSynth.whooshStartHz).toBeGreaterThan(
      RANGED_AUDIO_PROFILES.cometburst.releaseSynth.whooshEndHz * 8,
    );
    expect(RANGED_AUDIO_PROFILES.cometburst.releaseSynth.launchTone!.startHz).toBeGreaterThan(
      RANGED_AUDIO_PROFILES.cometburst.releaseSynth.launchTone!.endHz * 8,
    );
    expect(RANGED_AUDIO_PROFILES.cometburst.impactSynth.subEndHz).toBeLessThanOrEqual(30);
    expect(RANGED_AUDIO_PROFILES.cometburst.impactSynth.subGain).toBeGreaterThanOrEqual(0.68);
  });
});

describe("SoundEngine — playRangedCue & renderRangedShowcaseAudioWav", () => {
  test("executes safely in headless environments with clean WAV headers and NaN guards", async () => {
    const engine = new SoundEngine();
    engine.setReverbZone("frost_cavern");
    expect(engine.getReverbZone()).toBe("frost_cavern");

    // All 18 spells x all 6 phases must never throw even without window/AudioContext
    for (const kind of ALL_RANGED_SPELLS) {
      for (const phase of ALL_RANGED_PHASES) {
        engine.playRangedCue(kind, phase, {
          beat: 2,
          heavy: true,
          effectiveness: "super",
          isCrit: true,
          intensity: 1.15,
        });
      }
    }

    // Edge-case NaN intensity & invalid timing should sanitize cleanly
    engine.playRangedCue("cometburst", "impact", { intensity: Number.NaN, heavy: true });

    const wav = await engine.renderRangedShowcaseAudioWav(
      [
        { time: 0.05, kind: "lightning", phase: "charge" },
        { time: 0.25, kind: "lightning", phase: "release" },
        { time: 0.56, kind: "lightning", phase: "impact", opts: { heavy: true, isCrit: true } },
        { time: 0.72, kind: "lightning", phase: "aftermath" },
        { time: Number.NaN, kind: "fireball", phase: "impact" },
      ],
      1.2,
      { sampleRate: 16000 },
    );
    assertValidWavHeader(wav, Math.ceil(1.2 * 16000), 16000);

    const staticWav = await SoundEngine.renderRangedShowcaseAudioWav(
      [{ time: 0.1, kind: "bubble", phase: "volley", opts: { beat: 3 } }],
      0.5,
      { reverbZone: "coast", sampleRate: 16000 },
    );
    assertValidWavHeader(staticWav, Math.ceil(0.5 * 16000), 16000);

    engine.dispose();
  });

  test("wires punch WaveShaper + biome Convolver reverb graph on OfflineAudioContext and live AudioContext", async () => {
    const createdNodes: string[] = [];
    const scheduledParams: number[] = [];

    const makeParam = (initial = 0) => ({
      value: initial,
      setValueAtTime: (v: number, t: number) => {
        scheduledParams.push(v, t);
      },
      exponentialRampToValueAtTime: (v: number, t: number) => {
        scheduledParams.push(v, t);
      },
      linearRampToValueAtTime: (v: number, t: number) => {
        scheduledParams.push(v, t);
      },
      setTargetAtTime: (v: number, t: number, tau: number) => {
        scheduledParams.push(v, t, tau);
      },
      cancelScheduledValues: () => {},
      cancelAndHoldAtTime: () => {},
    });

    const makeNode = (kind: string) => {
      createdNodes.push(kind);
      return {
        connect(dest: unknown) {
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
        curve: null as Float32Array | null,
        oversample: "none",
        normalize: true,
        buffer: null as AudioBuffer | null,
        loop: false,
        onended: null as (() => void) | null,
        setPeriodicWave: () => {},
        start: () => {},
        stop: () => {},
      };
    };

    class MockOfflineAudioContext {
      sampleRate: number;
      length: number;
      destination = makeNode("destination");
      constructor(_ch: number, length: number, sampleRate: number) {
        this.length = length;
        this.sampleRate = sampleRate;
      }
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
      async startRendering() {
        const buf = this.createBuffer(2, this.length, this.sampleRate);
        // Write a tiny deterministic finite stereo test pulse so PCM decoding is exercised too
        buf.getChannelData(0)[0] = 0.25;
        buf.getChannelData(1)[0] = -0.25;
        return buf;
      }
    }

    class MockAudioContext extends MockOfflineAudioContext {
      state = "running";
      currentTime = 2.0;
      constructor() {
        super(2, 16000, 44100);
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
      ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(16) }) as Response) as unknown as typeof fetch;
    (globalThis as { window?: unknown }).window = {
      OfflineAudioContext: MockOfflineAudioContext,
      AudioContext: MockAudioContext,
      localStorage: { getItem: () => null, setItem: () => {} },
    };

    try {
      // 1. Upgraded AFTER path across every ReverbZone: WaveShaper + Convolver + HighPass + Synths
      for (const zone of REVERB_ZONES) {
        createdNodes.length = 0;
        scheduledParams.length = 0;
        const wav = await renderRangedShowcaseAudioWav(
          [
            { time: 0.04, kind: "cometburst", phase: "charge" },
            { time: 0.22, kind: "cometburst", phase: "release" },
            { time: 0.34, kind: "cometburst", phase: "sustain" },
            { time: 0.56, kind: "cometburst", phase: "impact", opts: { heavy: true, isCrit: true } },
            { time: 0.72, kind: "cometburst", phase: "aftermath" },
          ],
          1.0,
          { reverbZone: zone as ReverbZone, legacyDry: false, sampleRate: 16000 },
        );
        assertValidWavHeader(wav, 16000, 16000);
        expect(createdNodes).toContain("waveshaper");
        expect(createdNodes).toContain("convolver");
        expect(createdNodes).toContain("biquad");
        expect(createdNodes).toContain("oscillator");
        expect(createdNodes).toContain("bufferSource");
        expect(scheduledParams.every((n) => Number.isFinite(n))).toBe(true);
      }

      // 2. Legacy BEFORE path: dry only, no WaveShaper and no Convolver
      createdNodes.length = 0;
      const dryWav = await renderRangedShowcaseAudioWav(
        [
          { time: 0.22, kind: "lightning", phase: "release" },
          { time: 0.56, kind: "lightning", phase: "impact", opts: { heavy: true } },
        ],
        1.0,
        { reverbZone: "canyon", legacyDry: true, sampleRate: 16000 },
      );
      assertValidWavHeader(dryWav, 16000, 16000);
      expect(createdNodes).not.toContain("waveshaper");
      expect(createdNodes).not.toContain("convolver");

      // 3. Live SoundEngine: exercises punch + dual-convolver biome reverb across ALL 18 x 6 ranged cues
      createdNodes.length = 0;
      scheduledParams.length = 0;
      const live = new SoundEngine();
      live.setMusicMuted(true);
      live.setReverbZone("canyon");

      // First cue spins up live AudioContext with punch shaper + dual reverb convolvers
      live.playRangedCue("lightning", "charge");
      expect(createdNodes.filter((n) => n === "convolver").length).toBe(2);
      expect(createdNodes).toContain("waveshaper");

      // Crossfade biome reverb while firing every spell and phase across all beats/effectiveness modes
      const effects = ["super", "normal", "resist"] as const;
      for (let i = 0; i < ALL_RANGED_SPELLS.length; i++) {
        const kind: RangedSpellKind = ALL_RANGED_SPELLS[i];
        if (i % 3 === 0) {
          live.setReverbZone(REVERB_ZONES[i % REVERB_ZONES.length]);
        }
        for (const phase of ALL_RANGED_PHASES) {
          const beat = ((i % 3) + 1) as 1 | 2 | 3;
          live.playRangedCue(kind, phase, {
            beat,
            heavy: phase === "impact" && i % 2 === 0,
            effectiveness: effects[i % 3],
            isCrit: phase === "impact" && i % 5 === 0,
            intensity: 0.9 + (i % 3) * 0.15,
          });
        }
      }

      // Verify zero NaN/Infinity values ever reached any Web Audio AudioParam
      expect(scheduledParams.length).toBeGreaterThan(200);
      expect(scheduledParams.every((n) => Number.isFinite(n))).toBe(true);

      live.dispose();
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
