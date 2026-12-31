import { describe, expect, test } from "bun:test";
import { REGION_PODS, type PlayableZoneId } from "@institute/shared";
import {
  REVERB_ZONES,
  REVERB_ZONE_PROFILES,
  createReverbImpulseBuffer,
  generateReverbImpulseSamples,
  resolveReverbZone,
  type ReverbZone,
} from "../src/monsters/AudioReverb";
import type { MeleeKind } from "../src/monsters/MoveChoreography";
import {
  AUDIO_MANIFEST_KEYS,
  MELEE_AUDIO_PROFILES,
  SoundEngine,
  encodePcmToWav,
  renderShowcaseAudioWav,
} from "../src/monsters/SoundEngine";

const ALL_PLAYABLE_ZONES = [
  ...new Set(
    Object.values(REGION_PODS)
      .map((r) => r.playableZoneId)
      .filter((z): z is PlayableZoneId => Boolean(z)),
  ),
];

const ALL_MELEE_KINDS: readonly MeleeKind[] = [
  "tackle",
  "scratch",
  "quick_dash",
  "peck",
  "bite",
  "tail_whip",
  "body_slam",
  "horn_ram",
  "pounce",
  "uppercut",
];

describe("AudioReverb — Wildreach Reverb Zones & Deterministic IR Synthesis", () => {
  test("resolveReverbZone maps all 6 PlayableZoneIds and indoor workshop cleanly", () => {
    expect(ALL_PLAYABLE_ZONES.length).toBe(6);

    const expected: Record<PlayableZoneId, ReverbZone> = {
      r1_sunmeadow: "meadow",
      r2_driftglass: "coast",
      r3_canopy: "canopy",
      r4_cindersteppe: "canyon",
      r5_frostspire: "frost_cavern",
      c1_starfall_citadel: "citadel_hall",
    };

    const seenOutdoor = new Set<ReverbZone>();
    for (const zoneId of ALL_PLAYABLE_ZONES) {
      const resolved = resolveReverbZone(zoneId, 12, -18);
      expect(resolved).toBe(expected[zoneId]);
      seenOutdoor.add(resolved);

      // Indoor flag overrides any outdoor biome to tight workshop reflections
      expect(resolveReverbZone(zoneId, 0, 0, { indoor: true })).toBe("indoor_workshop");
    }

    // All 6 outdoor zones map to 6 distinct outdoor reverb acoustics
    expect(seenOutdoor.size).toBe(6);
  });

  test("REVERB_ZONE_PROFILES enforces acoustic bounds and distinct biome signatures", () => {
    const fingerprints = new Set<string>();

    for (const zone of REVERB_ZONES) {
      const p = REVERB_ZONE_PROFILES[zone];
      expect(p).toBeDefined();
      expect(p.id).toBe(zone);
      expect(p.label.length).toBeGreaterThan(3);

      // Pre-delay, decay, wet gain, and high-pass send bounds (strictly controlled to prevent auditorium wash)
      expect(p.preDelaySec).toBeGreaterThanOrEqual(0.005);
      expect(p.preDelaySec).toBeLessThanOrEqual(0.05);
      expect(p.decaySec).toBeGreaterThanOrEqual(0.2);
      expect(p.decaySec).toBeLessThanOrEqual(1.1);
      expect(p.wetGain).toBeGreaterThanOrEqual(0.04);
      expect(p.wetGain).toBeLessThanOrEqual(0.22);
      expect(p.sendHighPassHz).toBeGreaterThanOrEqual(220);
      expect(p.sendHighPassHz).toBeLessThanOrEqual(360);
      expect(p.dampingHz).toBeGreaterThanOrEqual(2500);
      expect(p.dampingHz).toBeLessThanOrEqual(8000);
      expect(p.stereoWidth).toBeGreaterThanOrEqual(0.5);
      expect(p.stereoWidth).toBeLessThanOrEqual(1.0);
      expect(p.earlyReflections.length).toBeGreaterThanOrEqual(3);

      let prevDelay = 0;
      for (const tap of p.earlyReflections) {
        expect(tap.delaySec).toBeGreaterThan(prevDelay);
        expect(tap.delaySec).toBeLessThan(p.decaySec);
        expect(Math.abs(tap.gainL)).toBeLessThanOrEqual(0.6);
        expect(Math.abs(tap.gainR)).toBeLessThanOrEqual(0.6);
        prevDelay = tap.delaySec;
      }

      const fp = `${p.preDelaySec}|${p.decaySec}|${p.wetGain}|${p.dampingHz}|${p.seed}`;
      expect(fingerprints.has(fp)).toBe(false);
      fingerprints.add(fp);
    }

    // Relative acoustic ordering matches physical spaces
    expect(REVERB_ZONE_PROFILES.indoor_workshop.decaySec).toBeLessThan(
      REVERB_ZONE_PROFILES.meadow.decaySec,
    );
    expect(REVERB_ZONE_PROFILES.meadow.decaySec).toBeLessThan(
      REVERB_ZONE_PROFILES.canopy.decaySec,
    );
    expect(REVERB_ZONE_PROFILES.canopy.dampingHz).toBeLessThan(
      REVERB_ZONE_PROFILES.frost_cavern.dampingHz,
    );
    expect(REVERB_ZONE_PROFILES.canyon.preDelaySec).toBeGreaterThan(
      REVERB_ZONE_PROFILES.indoor_workshop.preDelaySec,
    );
    expect(REVERB_ZONE_PROFILES.citadel_hall.decaySec).toBeGreaterThan(
      REVERB_ZONE_PROFILES.canyon.decaySec,
    );
  });

  test("generateReverbImpulseSamples is deterministic, finite, bounded [-1, 1], stereo, and decaying", () => {
    for (const zone of REVERB_ZONES) {
      const a = generateReverbImpulseSamples(zone, 24000);
      const b = generateReverbImpulseSamples(zone, 24000);
      expect(a.length).toBe(b.length);
      expect(a.length).toBeGreaterThan(1000);

      let maxAbs = 0;
      let totalSumSq = 0;
      let energyEarly = 0;
      let energyLate = 0;
      let stereoDiffSq = 0;
      const earlyEnd = Math.floor(a.length * 0.3);
      const lateStart = Math.floor(a.length * 0.88);

      for (let i = 0; i < a.length; i++) {
        const l = a.left[i];
        const r = a.right[i];
        expect(Number.isFinite(l)).toBe(true);
        expect(Number.isFinite(r)).toBe(true);
        expect(l).toBe(b.left[i]);
        expect(r).toBe(b.right[i]);

        const absVal = Math.max(Math.abs(l), Math.abs(r));
        if (absVal > maxAbs) maxAbs = absVal;

        const e = l * l + r * r;
        totalSumSq += e;
        if (i < earlyEnd) energyEarly += e;
        if (i >= lateStart) energyLate += e;
        const diff = l - r;
        stereoDiffSq += diff * diff;
      }

      // Guard against unnormalized ConvolverNode gain blow-up:
      // per-channel L2 energy MUST stay <= 1.0 and effective wet convolution gain (L2 * wetGain) <= 0.20!
      const channelL2 = Math.sqrt(totalSumSq / 2);
      const effectiveWetGain = channelL2 * REVERB_ZONE_PROFILES[zone].wetGain;
      expect(channelL2).toBeGreaterThan(0.5);
      expect(channelL2).toBeLessThanOrEqual(1.0);
      expect(effectiveWetGain).toBeLessThanOrEqual(0.20);

      expect(maxAbs).toBeGreaterThan(0.05);
      expect(maxAbs).toBeLessThanOrEqual(0.70);
      expect(stereoDiffSq).toBeGreaterThan(1e-3);

      const earlyRms = Math.sqrt(energyEarly / Math.max(1, earlyEnd * 2));
      const lateRms = Math.sqrt(energyLate / Math.max(1, (a.length - lateStart) * 2));
      expect(lateRms).toBeLessThan(earlyRms * 0.25);
    }
  });

  test("createReverbImpulseBuffer builds and caches stereo AudioBuffers per context and zone", () => {
    let createCalls = 0;
    const mockCtx = {
      sampleRate: 22050,
      createBuffer(channels: number, length: number, sampleRate: number) {
        createCalls += 1;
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
      },
    } as unknown as BaseAudioContext;

    const first = createReverbImpulseBuffer(mockCtx, "frost_cavern");
    const second = createReverbImpulseBuffer(mockCtx, "frost_cavern");
    const third = createReverbImpulseBuffer(mockCtx, "canyon");

    expect(first).toBe(second);
    expect(third).not.toBe(first);
    expect(createCalls).toBe(2);
    expect(first.numberOfChannels).toBe(2);
    expect(first.length).toBeGreaterThan(12000);
  });
});

describe("SoundEngine — MELEE_AUDIO_PROFILES, WAV Export & Reverb State", () => {
  test("MELEE_AUDIO_PROFILES covers all 10 MeleeKinds with valid manifest samples and distinct signatures", () => {
    const manifestSet = new Set(AUDIO_MANIFEST_KEYS);
    const impactFingerprints = new Set<string>();
    const anticipationFingerprints = new Set<string>();

    expect(Object.keys(MELEE_AUDIO_PROFILES).length).toBe(10);

    for (const kind of ALL_MELEE_KINDS) {
      const p = MELEE_AUDIO_PROFILES[kind];
      expect(p).toBeDefined();
      expect(p.kind).toBe(kind);

      const phases = [
        p.anticipation,
        p.scrape,
        p.whoosh,
        p.subhit,
        p.impact,
        p.land,
        p.skid,
        p.step,
      ];
      for (const spec of phases) {
        expect(manifestSet.has(spec.sample)).toBe(true);
        expect(spec.vol).toBeGreaterThan(0);
        expect(spec.vol).toBeLessThanOrEqual(1.2);
        expect(spec.rate).toBeGreaterThanOrEqual(0.5);
        expect(spec.rate).toBeLessThanOrEqual(1.8);
        if (spec.secondarySample) {
          expect(manifestSet.has(spec.secondarySample)).toBe(true);
        }
      }

      const imp = p.impactSynth;
      expect(imp.subStartHz).toBeGreaterThan(imp.subEndHz);
      expect(imp.subEndHz).toBeGreaterThanOrEqual(30);
      expect(imp.subGain).toBeGreaterThan(0.1);
      expect(imp.crackFreqHz).toBeGreaterThanOrEqual(1200);
      expect(imp.crackGain).toBeGreaterThan(0.15);

      const impFp = `${p.impact.sample}|${imp.subStartHz}|${imp.subEndHz}|${imp.crackFreqHz}|${imp.signatureTone?.startHz ?? 0}`;
      const antFp = `${p.anticipation.sample}|${p.anticipationSynth.bodyStartHz}|${p.anticipationSynth.noiseStartHz}|${p.whooshSynth.peakHz}`;
      expect(impactFingerprints.has(impFp)).toBe(false);
      expect(anticipationFingerprints.has(antFp)).toBe(false);
      impactFingerprints.add(impFp);
      anticipationFingerprints.add(antFp);
    }

    // Iconic acoustic hallmarks across upgraded melee kinds
    expect(MELEE_AUDIO_PROFILES.peck.impactSynth.beatPitchStep).toBeGreaterThanOrEqual(0.12);
    expect(MELEE_AUDIO_PROFILES.peck.impactSynth.crackFreqHz).toBeGreaterThanOrEqual(4500);
    expect(MELEE_AUDIO_PROFILES.body_slam.impactSynth.subEndHz).toBeLessThanOrEqual(45);
    expect(MELEE_AUDIO_PROFILES.body_slam.impactSynth.subGain).toBeGreaterThan(
      MELEE_AUDIO_PROFILES.peck.impactSynth.subGain,
    );
    expect(MELEE_AUDIO_PROFILES.body_slam.impactSynth.rubbleDelaysSec?.length).toBeGreaterThanOrEqual(2);
    expect(MELEE_AUDIO_PROFILES.horn_ram.whooshSynth.chargeThumps?.length).toBeGreaterThanOrEqual(2);
    expect(MELEE_AUDIO_PROFILES.tail_whip.impactSynth.crackGain).toBeGreaterThanOrEqual(0.5);
    expect(MELEE_AUDIO_PROFILES.quick_dash.whooshSynth.peakHz).toBeGreaterThan(
      MELEE_AUDIO_PROFILES.quick_dash.whooshSynth.endHz * 4,
    );
    expect(MELEE_AUDIO_PROFILES.pounce.land.secondarySample).toBeDefined();
    expect(MELEE_AUDIO_PROFILES.uppercut.whooshSynth.endHz).toBeGreaterThan(
      MELEE_AUDIO_PROFILES.uppercut.whooshSynth.startHz * 4,
    );
  });

  test("encodePcmToWav emits a valid RIFF/WAVE 16-bit stereo buffer and clamps NaN/overflow", () => {
    const sampleRate = 44100;
    const frames = 256;
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    left[0] = 2.5; // should clamp to +1
    right[0] = -3.0; // should clamp to -1
    left[1] = Number.NaN; // should sanitize to 0
    right[1] = 0.5;

    const wav = encodePcmToWav(left, right, sampleRate);
    expect(wav.byteLength).toBe(44 + frames * 4);

    const bytes = new Uint8Array(wav);
    const ascii = (start: number, len: number) =>
      String.fromCharCode(...bytes.slice(start, start + len));
    expect(ascii(0, 4)).toBe("RIFF");
    expect(ascii(8, 4)).toBe("WAVE");
    expect(ascii(12, 4)).toBe("fmt ");
    expect(ascii(36, 4)).toBe("data");

    const view = new DataView(wav);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(2); // Stereo
    expect(view.getUint32(24, true)).toBe(sampleRate);
    expect(view.getUint16(34, true)).toBe(16); // 16-bit
    expect(view.getUint32(40, true)).toBe(frames * 4);
    expect(view.getInt16(44, true)).toBe(32767);
    expect(view.getInt16(46, true)).toBe(-32768);
    expect(view.getInt16(48, true)).toBe(0);
    expect(view.getInt16(50, true)).toBeGreaterThan(16000);
  });

  test("SoundEngine exposes reverbZone state, backward-compatible spell hooks, and safe offline fallback", async () => {
    const engine = new SoundEngine();
    expect(engine.getReverbZone()).toBe("meadow");
    expect(engine.getAudioDebugState().reverbZone).toBe("meadow");

    engine.setReverbZone("citadel_hall");
    expect(engine.getReverbZone()).toBe("citadel_hall");
    expect(engine.getAudioDebugState().reverbZone).toBe("citadel_hall");

    // Headless calls must not throw
    engine.playMeleeCue("peck", "subhit", { beat: 2 });
    engine.playMeleeCue("body_slam", "impact", { heavy: true, isCrit: true });
    engine.playSpellCharge("tackle", "horn_ram");
    engine.playSpellImpact("scratch", { meleeKind: "tail_whip", effectiveness: "super" });

    const wav = await renderShowcaseAudioWav(
      [
        { time: 0.1, kind: "horn_ram", phase: "scrape", opts: { beat: 1 } },
        { time: 0.45, kind: "horn_ram", phase: "impact", opts: { heavy: true } },
      ],
      1.0,
      { reverbZone: "canyon", sampleRate: 16000 },
    );
    expect(wav.byteLength).toBe(44 + 16000 * 4);
    engine.dispose();
  });

  test("renderShowcaseAudioWav wires upgraded reverb+punch graph vs legacyDry graph cleanly", async () => {
    const createdNodes: string[] = [];

    const makeParam = (initial = 0) => ({
      value: initial,
      setValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
      linearRampToValueAtTime: () => {},
      setTargetAtTime: () => {},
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
        return this.createBuffer(2, this.length, this.sampleRate);
      }
    }

    const prevWindow = (globalThis as { window?: unknown }).window;
    const prevFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(16) }) as Response) as unknown as typeof fetch;
    (globalThis as { window?: unknown }).window = {
      OfflineAudioContext: MockOfflineAudioContext,
    };

    try {
      // 1. Upgraded AFTER path: creates WaveShaper + Convolver + Highpass + synth oscillators/noise
      createdNodes.length = 0;
      const afterWav = await renderShowcaseAudioWav(
        [
          { time: 0.05, kind: "body_slam", phase: "anticipation" },
          { time: 0.25, kind: "body_slam", phase: "whoosh" },
          { time: 0.52, kind: "body_slam", phase: "impact", opts: { heavy: true } },
          { time: 0.72, kind: "body_slam", phase: "land" },
        ],
        1.0,
        { reverbZone: "canyon", legacyDry: false, sampleRate: 16000 },
      );
      expect(afterWav.byteLength).toBe(44 + 16000 * 4);
      expect(createdNodes).toContain("waveshaper");
      expect(createdNodes).toContain("convolver");
      expect(createdNodes).toContain("biquad");
      expect(createdNodes).toContain("oscillator");

      // 2. Legacy BEFORE path: dry only, no ConvolverNode and no WaveShaperNode
      createdNodes.length = 0;
      const beforeWav = await renderShowcaseAudioWav(
        [
          { time: 0.25, kind: "body_slam", phase: "whoosh" },
          { time: 0.52, kind: "body_slam", phase: "impact", opts: { heavy: true } },
        ],
        1.0,
        { reverbZone: "canyon", legacyDry: true, sampleRate: 16000 },
      );
      expect(beforeWav.byteLength).toBe(44 + 16000 * 4);
      expect(createdNodes).not.toContain("waveshaper");
      expect(createdNodes).not.toContain("convolver");

      // 3. Live SoundEngine with AudioContext: dual-convolver reverb crossfade + all 10x8 melee cues
      class MockAudioContext extends MockOfflineAudioContext {
        state = "running";
        currentTime = 1.0;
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

      createdNodes.length = 0;
      (globalThis as { window?: unknown }).window = {
        AudioContext: MockAudioContext,
        localStorage: { getItem: () => null, setItem: () => {} },
      };

      const live = new SoundEngine();
      live.setMusicMuted(true);
      live.setReverbZone("meadow");
      // Trigger context creation + reverb graph directly via playMeleeCue
      live.playMeleeCue("tackle", "anticipation");
      expect(createdNodes.filter((n) => n === "convolver").length).toBe(2);
      expect(createdNodes).toContain("waveshaper");

      live.setReverbZone("frost_cavern");
      expect(live.getReverbZone()).toBe("frost_cavern");
      live.setReverbZone("indoor_workshop");
      expect(live.getReverbZone()).toBe("indoor_workshop");

      const allPhases = [
        "anticipation",
        "scrape",
        "whoosh",
        "subhit",
        "impact",
        "land",
        "skid",
        "step",
      ] as const;
      for (const kind of ALL_MELEE_KINDS) {
        for (const phase of allPhases) {
          live.playMeleeCue(kind, phase, { beat: 2, heavy: true, effectiveness: "super", isCrit: true });
        }
      }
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
