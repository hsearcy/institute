import { expect, test } from "bun:test";
import {
  DEFAULT_IMPACT_TINT_HEX,
  clampMotionBlurParams,
  computeImpactPostParams,
  hexToSafeTintRgb,
} from "../src/monsters/PostProcess";
import {
  computeContactLightEnvelope,
  meleeContactLightSpec,
} from "../src/monsters/ElementalVfx";
import { ELEMENT_PALETTES, type MeleeKind } from "../src/monsters/MoveChoreography";

const ALL_MELEE_KINDS: MeleeKind[] = [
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

test("clampMotionBlurParams bypasses cleanly at idle or negligible strength", () => {
  for (const s of [0, -0.4, 0.0004, 0.00099]) {
    const p = clampMotionBlurParams(s, 1, 0, 0, "high");
    expect(p.bypassed).toBe(true);
    expect(p.strength).toBe(0);
  }
});

test("clampMotionBlurParams clamps strength, normalizes direction, and supports radial mode", () => {
  const dir = clampMotionBlurParams(1.8, 3, 4, 0.25, "high");
  expect(dir.bypassed).toBe(false);
  expect(dir.strength).toBe(1);
  expect(dir.dirX).toBeCloseTo(0.6, 5);
  expect(dir.dirY).toBeCloseTo(0.8, 5);
  expect(Math.hypot(dir.dirX, dir.dirY)).toBeCloseTo(1, 5);
  expect(dir.radial).toBeCloseTo(0.25, 5);

  const pureRadial = clampMotionBlurParams(0.65, 0, 0, 1.5, "high");
  expect(pureRadial.bypassed).toBe(false);
  expect(pureRadial.strength).toBeCloseTo(0.65, 5);
  expect(pureRadial.dirX).toBe(0);
  expect(pureRadial.dirY).toBe(0);
  expect(pureRadial.radial).toBe(1);

  const vectorless = clampMotionBlurParams(0.8, 0, 0, 0, "high");
  expect(vectorless.bypassed).toBe(true);
  expect(vectorless.strength).toBe(0);
});

test("clampMotionBlurParams gates motion blur off on low detail and scales on balanced", () => {
  const high = clampMotionBlurParams(0.8, 1, 0, 0.2, "high");
  const balanced = clampMotionBlurParams(0.8, 1, 0, 0.2, "balanced");
  const low = clampMotionBlurParams(0.8, 1, 0, 0.2, "low");

  expect(high.bypassed).toBe(false);
  expect(balanced.bypassed).toBe(false);
  expect(balanced.strength).toBeGreaterThan(0);
  expect(balanced.strength).toBeLessThan(high.strength);

  expect(low.bypassed).toBe(true);
  expect(low.strength).toBe(0);
});

test("clampMotionBlurParams is fully NaN and Infinity safe", () => {
  const cases = [
    clampMotionBlurParams(Number.NaN, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, "high"),
    clampMotionBlurParams(Number.POSITIVE_INFINITY, 1, Number.NaN, 0.5, "high"),
    clampMotionBlurParams(0.5, Number.NaN, Number.NaN, Number.NaN, "high"),
  ];
  for (const p of cases) {
    expect(Number.isFinite(p.strength)).toBe(true);
    expect(Number.isFinite(p.dirX)).toBe(true);
    expect(Number.isFinite(p.dirY)).toBe(true);
    expect(Number.isFinite(p.radial)).toBe(true);
    expect(p.strength).toBeGreaterThanOrEqual(0);
    expect(p.strength).toBeLessThanOrEqual(1);
    expect(p.radial).toBeGreaterThanOrEqual(0);
    expect(p.radial).toBeLessThanOrEqual(1);
  }
});

test("hexToSafeTintRgb converts valid hex colors and falls back safely on invalid inputs", () => {
  expect(hexToSafeTintRgb(0xff0000)).toEqual([1, 0, 0]);
  expect(hexToSafeTintRgb(0x00ff00)).toEqual([0, 1, 0]);
  expect(hexToSafeTintRgb(0x0000ff)).toEqual([0, 0, 1]);
  expect(hexToSafeTintRgb(0x000000)).toEqual([0, 0, 0]);

  const fallback = hexToSafeTintRgb(DEFAULT_IMPACT_TINT_HEX);
  for (const bad of [undefined, Number.NaN, Number.POSITIVE_INFINITY, -1, 0x1000000]) {
    expect(hexToSafeTintRgb(bad)).toEqual(fallback);
  }
});

test("computeImpactPostParams preserves exact mood baseline at pulse 0 and stays bounded at peak", () => {
  const idle = computeImpactPostParams(1.12, 0.11, 0, ELEMENT_PALETTES.fire.primary, "high");
  expect(idle.pulse).toBe(0);
  expect(idle.bloomEnabled).toBe(true);
  expect(idle.bloomStrength).toBeCloseTo(0.11, 6);
  expect(idle.bloomThreshold).toBeCloseTo(1.12, 6);
  expect(idle.bloomTint).toEqual([1, 1, 1]);
  expect(idle.contrastBoost).toBe(0);
  expect(idle.vignetteBoost).toBe(0);

  const firePeak = computeImpactPostParams(0.9, 0.27, 1.0, ELEMENT_PALETTES.fire.primary, "high");
  expect(firePeak.pulse).toBe(1);
  expect(firePeak.bloomStrength).toBeGreaterThan(0.27);
  expect(firePeak.bloomStrength).toBeLessThanOrEqual(0.68);
  expect(firePeak.bloomThreshold).toBeLessThan(0.9);
  expect(firePeak.bloomThreshold).toBeGreaterThanOrEqual(0.62);
  // Fire tint favors red over blue in both bloomTint and gradeTint
  expect(firePeak.bloomTint[0]).toBeGreaterThan(firePeak.bloomTint[2]);
  expect(firePeak.gradeTint[0]).toBeGreaterThan(firePeak.gradeTint[2]);

  const waterPeak = computeImpactPostParams(0.9, 0.27, 1.0, ELEMENT_PALETTES.water.primary, "high");
  expect(waterPeak.bloomTint[2]).toBeGreaterThan(waterPeak.bloomTint[0]);
  expect(waterPeak.gradeTint[2]).toBeGreaterThan(waterPeak.gradeTint[0]);

  // Extreme preset values still stay strictly inside safe bloom bounds (no white blowout)
  const extreme = computeImpactPostParams(0.65, 0.62, 5.0, 0xffffff, "high");
  expect(extreme.bloomStrength).toBeLessThanOrEqual(0.68);
  expect(extreme.bloomThreshold).toBeGreaterThanOrEqual(0.62);

  // Pure black tint never collapses gradeTint to zero
  const blackTint = computeImpactPostParams(0.9, 0.2, 0.8, 0x000000, "high");
  expect(Math.max(...blackTint.gradeTint)).toBeGreaterThan(0.7);
});

test("computeImpactPostParams gates bloom off on low detail and handles NaN inputs safely", () => {
  const low = computeImpactPostParams(0.9, 0.27, 0.9, ELEMENT_PALETTES.electric.primary, "low");
  expect(low.bloomEnabled).toBe(false);
  expect(low.bloomStrength).toBeCloseTo(0.27, 6);
  expect(low.bloomThreshold).toBeCloseTo(0.9, 6);
  expect(low.bloomTint).toEqual([1, 1, 1]);
  expect(low.pulse).toBeCloseTo(0.9, 6);

  // Monotonic bloom surge envelope on high detail
  let prevStrength = -1;
  let prevThreshold = 10;
  for (const amt of [0, 0.25, 0.5, 0.75, 1]) {
    const p = computeImpactPostParams(1.0, 0.2, amt, ELEMENT_PALETTES.dragon.primary, "high");
    expect(p.bloomStrength).toBeGreaterThanOrEqual(prevStrength);
    expect(p.bloomThreshold).toBeLessThanOrEqual(prevThreshold);
    prevStrength = p.bloomStrength;
    prevThreshold = p.bloomThreshold;
  }

  const nanSafe = computeImpactPostParams(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN, Number.NaN, "high");
  for (const v of [
    nanSafe.pulse,
    nanSafe.bloomStrength,
    nanSafe.bloomThreshold,
    ...nanSafe.bloomTint,
    ...nanSafe.gradeTint,
    nanSafe.contrastBoost,
    nanSafe.vignetteBoost,
  ]) {
    expect(Number.isFinite(v)).toBe(true);
  }
});

test("meleeContactLightSpec and computeContactLightEnvelope cover all 10 melee styles smoothly", () => {
  for (const kind of ALL_MELEE_KINDS) {
    const spec = meleeContactLightSpec(kind);
    expect(spec.duration).toBeGreaterThanOrEqual(0.14);
    expect(spec.duration).toBeLessThanOrEqual(0.28);
    expect(spec.peakPower).toBeGreaterThan(1.5);
    expect(spec.peakPower).toBeLessThanOrEqual(4.5);

    const p0 = computeContactLightEnvelope(0, spec.duration, spec.peakPower);
    const pMid = computeContactLightEnvelope(spec.duration * 0.5, spec.duration, spec.peakPower);
    const pEnd = computeContactLightEnvelope(spec.duration, spec.duration, spec.peakPower);
    expect(p0).toBeCloseTo(spec.peakPower, 5);
    expect(pMid).toBeGreaterThan(0);
    expect(pMid).toBeLessThan(p0 * 0.5); // smooth ease-out curve decays faster than linear
    expect(pEnd).toBe(0);
  }

  // Peck escalates cleanly from jab 1 -> jab 2 -> jab 3 finisher
  const peck1 = meleeContactLightSpec("peck", 1);
  const peck2 = meleeContactLightSpec("peck", 2);
  const peck3 = meleeContactLightSpec("peck", 3);
  expect(peck1.peakPower).toBeLessThan(peck2.peakPower);
  expect(peck2.peakPower).toBeLessThan(peck3.peakPower);
  expect(peck1.duration).toBeLessThan(peck2.duration);
  expect(peck2.duration).toBeLessThan(peck3.duration);

  // NaN / out-of-range safety
  expect(computeContactLightEnvelope(Number.NaN, 0.2, 3)).toBe(0);
  expect(computeContactLightEnvelope(-0.05, 0.2, 3)).toBe(0);
  expect(computeContactLightEnvelope(0.5, 0.2, 3)).toBe(0);
  expect(computeContactLightEnvelope(0.1, 0, 3)).toBe(0);
});
