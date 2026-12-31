import type { PlayableZoneId } from "@institute/shared";

/**
 * Acoustic reverb environments covering every Wildreach outdoor biome and indoor workshop.
 */
export type ReverbZone =
  | "meadow"
  | "coast"
  | "canopy"
  | "canyon"
  | "frost_cavern"
  | "citadel_hall"
  | "indoor_workshop";

export const REVERB_ZONES: readonly ReverbZone[] = [
  "meadow",
  "coast",
  "canopy",
  "canyon",
  "frost_cavern",
  "citadel_hall",
  "indoor_workshop",
] as const;

export interface EarlyReflectionTap {
  /** Delay offset in seconds from the direct signal. */
  delaySec: number;
  /** Left channel reflection tap gain (signed for acoustic phase realism). */
  gainL: number;
  /** Right channel reflection tap gain (signed for stereo width). */
  gainR: number;
}

export interface ReverbZoneProfile {
  id: ReverbZone;
  label: string;
  /** Initial silent gap before diffuse tail onset so attack transients remain crisp. */
  preDelaySec: number;
  /** Exponential diffuse tail duration in seconds. */
  decaySec: number;
  /** Parallel wet-send bus gain level (keeps dry impacts punchy and upfront). */
  wetGain: number;
  /** High-pass cutoff (Hz) on the wet send so sub-bass stays tight and never muddy. */
  sendHighPassHz: number;
  /** Low-pass damping frequency (Hz) shaping air/surface absorption over the tail. */
  dampingHz: number;
  /** Shimmer/high-frequency presence emphasis (0..1) for bright/icy/marble spaces. */
  brightness: number;
  /** Stereo decorrelation width (0..1). */
  stereoWidth: number;
  /** Envelope steepness (>2 decays faster early, <2 blooms fuller). */
  decayCurve: number;
  /** Deterministic PRNG seed for reproducible stereo IR generation. */
  seed: number;
  /** Signature early reflection taps modeling the geometry of the space. */
  earlyReflections: readonly EarlyReflectionTap[];
}

export const REVERB_ZONE_PROFILES: Record<ReverbZone, ReverbZoneProfile> = {
  meadow: {
    id: "meadow",
    label: "Sunmeadow Valley",
    preDelaySec: 0.014,
    decaySec: 0.26,
    wetGain: 0.06,
    sendHighPassHz: 320,
    dampingHz: 3600,
    brightness: 0.14,
    stereoWidth: 0.68,
    decayCurve: 3.4,
    seed: 0x51a7e001,
    earlyReflections: [
      { delaySec: 0.012, gainL: 0.24, gainR: 0.20 },
      { delaySec: 0.026, gainL: -0.13, gainR: 0.16 },
      { delaySec: 0.044, gainL: 0.09, gainR: -0.09 },
    ],
  },
  coast: {
    id: "coast",
    label: "Driftglass Coast",
    preDelaySec: 0.018,
    decaySec: 0.36,
    wetGain: 0.08,
    sendHighPassHz: 300,
    dampingHz: 4800,
    brightness: 0.34,
    stereoWidth: 0.88,
    decayCurve: 2.9,
    seed: 0x51a7e002,
    earlyReflections: [
      { delaySec: 0.015, gainL: 0.26, gainR: 0.19 },
      { delaySec: 0.032, gainL: -0.15, gainR: 0.23 },
      { delaySec: 0.054, gainL: 0.15, gainR: -0.12 },
      { delaySec: 0.079, gainL: -0.09, gainR: 0.11 },
    ],
  },
  canopy: {
    id: "canopy",
    label: "Whispering Canopy",
    preDelaySec: 0.015,
    decaySec: 0.44,
    wetGain: 0.095,
    sendHighPassHz: 280,
    dampingHz: 2900,
    brightness: 0.10,
    stereoWidth: 0.80,
    decayCurve: 2.75,
    seed: 0x51a7e003,
    earlyReflections: [
      { delaySec: 0.010, gainL: 0.24, gainR: 0.22 },
      { delaySec: 0.022, gainL: -0.18, gainR: 0.16 },
      { delaySec: 0.036, gainL: 0.14, gainR: -0.16 },
      { delaySec: 0.052, gainL: -0.11, gainR: 0.12 },
      { delaySec: 0.070, gainL: 0.08, gainR: -0.08 },
    ],
  },
  canyon: {
    id: "canyon",
    label: "Cindersteppe Canyon",
    preDelaySec: 0.036,
    decaySec: 0.70,
    wetGain: 0.14,
    sendHighPassHz: 260,
    dampingHz: 3900,
    brightness: 0.24,
    stereoWidth: 0.88,
    decayCurve: 2.4,
    seed: 0x51a7e004,
    earlyReflections: [
      { delaySec: 0.036, gainL: 0.36, gainR: 0.12 },
      { delaySec: 0.074, gainL: 0.14, gainR: -0.32 },
      { delaySec: 0.118, gainL: -0.22, gainR: 0.14 },
      { delaySec: 0.168, gainL: 0.11, gainR: 0.18 },
      { delaySec: 0.224, gainL: -0.12, gainR: -0.10 },
    ],
  },
  frost_cavern: {
    id: "frost_cavern",
    label: "Frostspire Cavern",
    preDelaySec: 0.024,
    decaySec: 0.82,
    wetGain: 0.16,
    sendHighPassHz: 290,
    dampingHz: 6800,
    brightness: 0.62,
    stereoWidth: 0.94,
    decayCurve: 2.2,
    seed: 0x51a7e005,
    earlyReflections: [
      { delaySec: 0.018, gainL: 0.30, gainR: -0.21 },
      { delaySec: 0.030, gainL: -0.21, gainR: 0.30 },
      { delaySec: 0.045, gainL: 0.20, gainR: 0.15 },
      { delaySec: 0.064, gainL: -0.15, gainR: -0.18 },
      { delaySec: 0.091, gainL: 0.14, gainR: -0.12 },
    ],
  },
  citadel_hall: {
    id: "citadel_hall",
    label: "Starfall Citadel Hall",
    preDelaySec: 0.028,
    decaySec: 0.96,
    wetGain: 0.18,
    sendHighPassHz: 240,
    dampingHz: 5400,
    brightness: 0.44,
    stereoWidth: 0.90,
    decayCurve: 2.1,
    seed: 0x51a7e006,
    earlyReflections: [
      { delaySec: 0.027, gainL: 0.30, gainR: 0.26 },
      { delaySec: 0.051, gainL: -0.22, gainR: 0.24 },
      { delaySec: 0.079, gainL: 0.19, gainR: -0.20 },
      { delaySec: 0.114, gainL: -0.15, gainR: 0.16 },
      { delaySec: 0.156, gainL: 0.12, gainR: -0.13 },
    ],
  },
  indoor_workshop: {
    id: "indoor_workshop",
    label: "Institute Workshop",
    preDelaySec: 0.006,
    decaySec: 0.22,
    wetGain: 0.085,
    sendHighPassHz: 280,
    dampingHz: 3200,
    brightness: 0.12,
    stereoWidth: 0.58,
    decayCurve: 3.5,
    seed: 0x51a7e007,
    earlyReflections: [
      { delaySec: 0.006, gainL: 0.34, gainR: 0.29 },
      { delaySec: 0.012, gainL: -0.24, gainR: 0.26 },
      { delaySec: 0.019, gainL: 0.18, gainR: -0.19 },
      { delaySec: 0.028, gainL: -0.13, gainR: 0.14 },
      { delaySec: 0.039, gainL: 0.09, gainR: -0.10 },
    ],
  },
};

const ZONE_TO_REVERB: Record<PlayableZoneId, ReverbZone> = {
  r1_sunmeadow: "meadow",
  r2_driftglass: "coast",
  r3_canopy: "canopy",
  r4_cindersteppe: "canyon",
  r5_frostspire: "frost_cavern",
  c1_starfall_citadel: "citadel_hall",
};

/**
 * Resolves the active acoustic ReverbZone for any Wildreach playable zone and coordinates.
 * Passing `{ indoor: true }` always selects the tight wooden `"indoor_workshop"` acoustic space.
 */
export function resolveReverbZone(
  zoneId: PlayableZoneId,
  _x = 0,
  _z = 0,
  opts?: { indoor?: boolean },
): ReverbZone {
  if (opts?.indoor) return "indoor_workshop";
  return ZONE_TO_REVERB[zoneId] ?? "meadow";
}

export interface ReverbImpulseSamples {
  zone: ReverbZone;
  sampleRate: number;
  length: number;
  left: Float32Array<ArrayBuffer>;
  right: Float32Array<ArrayBuffer>;
}

/** Fast deterministic 32-bit PRNG (Mulberry32) for zero-asset reproducible IR generation. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sampleCache = new Map<string, ReverbImpulseSamples>();
const bufferCache = new WeakMap<BaseAudioContext, Map<ReverbZone, AudioBuffer>>();

/**
 * Generates deterministic, stereo-decorrelated impulse response samples for a ReverbZone.
 * Combines geometry-matched early reflections with a frequency-damped diffuse exponential tail.
 * Guaranteed finite (no NaNs/Infinities) and peak-bounded within [-0.95, 0.95].
 */
export function generateReverbImpulseSamples(
  zone: ReverbZone,
  sampleRate = 44100,
): ReverbImpulseSamples {
  const sr = Math.max(8000, Math.min(192000, Math.round(sampleRate)));
  const cacheKey = `${zone}@${sr}`;
  const cached = sampleCache.get(cacheKey);
  if (cached) return cached;

  const profile = REVERB_ZONE_PROFILES[zone] ?? REVERB_ZONE_PROFILES.meadow;
  const length = Math.max(64, Math.ceil((profile.preDelaySec + profile.decaySec) * sr));
  const left = new Float32Array(length);
  const right = new Float32Array(length);

  // 1. Seeded geometry-matched early reflection taps (soft 3-tap kernel avoids aliasing clicks)
  const tapKernel = [0.22, 1.0, 0.22];
  for (const tap of profile.earlyReflections) {
    const center = Math.round(tap.delaySec * sr);
    for (let k = -1; k <= 1; k++) {
      const idx = center + k;
      if (idx >= 0 && idx < length) {
        const w = tapKernel[k + 1];
        left[idx] += tap.gainL * w * 0.28;
        right[idx] += tap.gainR * w * 0.28;
      }
    }
  }

  // 2. Late diffuse stereo tail starting after pre-delay
  const rand = mulberry32(profile.seed);
  const preDelaySamples = Math.min(length - 1, Math.max(0, Math.floor(profile.preDelaySec * sr)));
  const tailLength = Math.max(1, length - preDelaySamples);
  const fadeInSamples = Math.max(1, Math.floor(0.015 * sr));
  const fadeOutStart = Math.floor(tailLength * 0.94);

  // 1-pole low-pass damping + gentle 40Hz DC blocker state per channel
  const baseCutoff = Math.max(400, Math.min(sr * 0.44, profile.dampingHz));
  const dcR = Math.exp((-2 * Math.PI * 40) / sr);
  let lpL = 0;
  let lpR = 0;
  let prevInL = 0;
  let prevInR = 0;
  let hpL = 0;
  let hpR = 0;

  for (let i = 0; i < tailLength; i++) {
    const t = i / tailLength;
    const idx = preDelaySamples + i;

    // Smooth Gaussian-like density from 3 summed uniform draws (range [-1.5, 1.5], std ~0.5)
    const rawL = rand() + rand() + rand() - 1.5;
    const rawR = rand() + rand() + rand() - 1.5;

    // Mid/side stereo decorrelation controlled by profile.stereoWidth
    const mid = (rawL + rawR) * 0.5;
    const side = (rawL - rawR) * 0.5 * profile.stereoWidth;
    const inL = mid + side;
    const inR = mid - side;

    // Time-varying air absorption: high frequencies darken smoothly over the decay
    const dynamicCutoff = Math.max(550, baseCutoff * (1 - 0.52 * t));
    const alpha = 1 - Math.exp((-2 * Math.PI * dynamicCutoff) / sr);
    lpL += alpha * (inL - lpL);
    lpR += alpha * (inR - lpR);

    // Optional crystalline/marble shimmer adds controlled air detail above the damped core
    const airGain = profile.brightness * 0.34 * (1 - 0.35 * t);
    const shapedL = lpL + (inL - lpL) * airGain;
    const shapedR = lpR + (inR - lpR) * airGain;

    // DC blocker high-pass keeps IR clean and zero-mean
    hpL = shapedL - prevInL + dcR * hpL;
    hpR = shapedR - prevInR + dcR * hpR;
    prevInL = shapedL;
    prevInR = shapedR;

    // Smooth bloom fade-in + natural exponential decay + click-free tail fade-out
    const fadeIn = i < fadeInSamples ? i / fadeInSamples : 1;
    const fadeOut = i > fadeOutStart ? Math.max(0, 1 - (i - fadeOutStart) / Math.max(1, tailLength - fadeOutStart)) : 1;
    const env = fadeIn * fadeOut * Math.pow(Math.max(0, 1 - t), profile.decayCurve) * Math.exp(-2.8 * t);

    const tailGain = 0.042;
    left[idx] += hpL * env * tailGain;
    right[idx] += hpR * env * tailGain;
  }

  // 3. True total L2 convolution energy normalization!
  // For unnormalized ConvolverNode (normalize = false), broadband output gain equals the
  // per-channel L2 norm sqrt(sum(h[k]^2)) — NOT per-sample RMS! Calibrating channelL2 to 0.85
  // keeps convolution strictly at unity headroom across every sample rate so profile.wetGain
  // accurately controls the dry/wet spatial ratio (-25 dB in open meadow, -15 dB in stone halls)
  // without ever washing SFX in an auditorium echo.
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const l = left[i];
    const r = right[i];
    sumSq += l * l + r * r;
    const absMax = Math.max(Math.abs(l), Math.abs(r));
    if (absMax > peak) peak = absMax;
  }

  const channelL2 = Math.sqrt(sumSq / 2);
  const targetL2 = 0.85;
  let scale = channelL2 > 1e-6 ? targetL2 / channelL2 : 1;
  if (peak * scale > 0.65) {
    scale = 0.65 / peak;
  }

  for (let i = 0; i < length; i++) {
    const l = left[i] * scale;
    const r = right[i] * scale;
    left[i] = Number.isFinite(l) ? Math.max(-0.95, Math.min(0.95, l)) : 0;
    right[i] = Number.isFinite(r) ? Math.max(-0.95, Math.min(0.95, r)) : 0;
  }

  const result: ReverbImpulseSamples = {
    zone: profile.id,
    sampleRate: sr,
    length,
    left,
    right,
  };
  sampleCache.set(cacheKey, result);
  return result;
}

/**
 * Creates (and caches per AudioContext/OfflineAudioContext + zone) a deterministic stereo
 * ConvolverNode impulse-response AudioBuffer for the requested ReverbZone.
 */
export function createReverbImpulseBuffer(
  ctx: BaseAudioContext,
  zone: ReverbZone,
): AudioBuffer {
  let perCtx = bufferCache.get(ctx);
  if (!perCtx) {
    perCtx = new Map<ReverbZone, AudioBuffer>();
    bufferCache.set(ctx, perCtx);
  }
  const cached = perCtx.get(zone);
  if (cached) return cached;

  const samples = generateReverbImpulseSamples(zone, ctx.sampleRate || 44100);
  const buffer = ctx.createBuffer(2, samples.length, samples.sampleRate);
  if (typeof buffer.copyToChannel === "function") {
    buffer.copyToChannel(samples.left, 0);
    buffer.copyToChannel(samples.right, 1);
  } else {
    buffer.getChannelData(0).set(samples.left);
    buffer.getChannelData(1).set(samples.right);
  }
  perCtx.set(zone, buffer);
  return buffer;
}
