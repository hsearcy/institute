import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  ALL_CEREMONY_LIGHT_KINDS,
  ceremonyLightSpec,
  computeCaptureDropState,
  computeCeremonyLightEnvelope,
  computeOrbShadowParams,
  type CeremonyLightKind,
} from "../src/monsters/ElementalVfx";

function rgbChannels(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

test("ceremonyLightSpec covers all 6 ceremony beats with bounded finite values and zero NaNs", () => {
  const expected: CeremonyLightKind[] = [
    "capture_absorb",
    "capture_click",
    "capture_breakout",
    "ko_thud",
    "ko_recall",
    "victory_burst",
  ];
  expect(ALL_CEREMONY_LIGHT_KINDS).toEqual(expected);

  for (const kind of ALL_CEREMONY_LIGHT_KINDS) {
    for (const heavy of [false, true]) {
      const spec = ceremonyLightSpec(kind, heavy);
      for (const value of [
        spec.peakPower,
        spec.distance,
        spec.duration,
        spec.tintHex,
        spec.yLift,
      ]) {
        expect(Number.isFinite(value)).toBe(true);
      }

      expect(spec.peakPower).toBeGreaterThan(1.5);
      expect(spec.peakPower).toBeLessThanOrEqual(7.5);
      expect(spec.distance).toBeGreaterThanOrEqual(3.2);
      expect(spec.distance).toBeLessThanOrEqual(7.0);
      expect(spec.duration).toBeGreaterThanOrEqual(0.24);
      expect(spec.duration).toBeLessThanOrEqual(1.0);
      expect(spec.yLift).toBeGreaterThan(0.1);
      expect(spec.yLift).toBeLessThanOrEqual(2.0);
      expect(Number.isInteger(spec.tintHex)).toBe(true);
      expect(spec.tintHex).toBeGreaterThanOrEqual(0);
      expect(spec.tintHex).toBeLessThanOrEqual(0xffffff);
    }
  }

  // Heavy variants boost KO & Victory lighting cleanly while staying bounded
  for (const kind of ["ko_thud", "ko_recall", "victory_burst"] as const) {
    const normal = ceremonyLightSpec(kind, false);
    const heavy = ceremonyLightSpec(kind, true);
    expect(heavy.peakPower).toBeGreaterThan(normal.peakPower);
    expect(heavy.distance).toBeGreaterThan(normal.distance);
  }
});

test("ceremonyLightSpec preserves distinct color character for capture, KO, and victory beats", () => {
  // Capture absorb: luminous cyan-teal (G & B clearly above R)
  const [ar, ag, ab] = rgbChannels(ceremonyLightSpec("capture_absorb").tintHex);
  expect(ag).toBeGreaterThan(ar);
  expect(ab).toBeGreaterThan(ar);

  // Capture click: warm golden celebration lock (R & G strongly above B)
  const [cr, cg, cb] = rgbChannels(ceremonyLightSpec("capture_click").tintHex);
  expect(cr).toBeGreaterThan(cb * 2);
  expect(cg).toBeGreaterThan(cb * 1.8);

  // Capture breakout: crimson-amber burst (R clearly dominates G & B)
  const [br, bg, bb] = rgbChannels(ceremonyLightSpec("capture_breakout").tintHex);
  expect(br).toBeGreaterThan(bg * 2);
  expect(bg).toBeGreaterThan(bb);

  // KO recall: luminous teal-starlight (G & B clearly above R)
  const [rr, rg, rb] = rgbChannels(ceremonyLightSpec("ko_recall").tintHex);
  expect(rg).toBeGreaterThan(rr);
  expect(rb).toBeGreaterThan(rr);

  // Victory burst: warm sunlit gold (R & G strongly above B)
  const [vr, vg, vb] = rgbChannels(ceremonyLightSpec("victory_burst").tintHex);
  expect(vr).toBeGreaterThan(vb * 2);
  expect(vg).toBeGreaterThan(vb * 1.7);
});

test("computeCeremonyLightEnvelope is smooth, bounded, and NaN-safe", () => {
  for (const kind of ALL_CEREMONY_LIGHT_KINDS) {
    const spec = ceremonyLightSpec(kind);
    expect(computeCeremonyLightEnvelope(0, spec.duration, spec.peakPower)).toBe(0);
    expect(
      computeCeremonyLightEnvelope(spec.duration, spec.duration, spec.peakPower),
    ).toBe(0);
    const mid = computeCeremonyLightEnvelope(
      spec.duration * 0.5,
      spec.duration,
      spec.peakPower,
    );
    expect(mid).toBeCloseTo(spec.peakPower, 5);
    const quarter = computeCeremonyLightEnvelope(
      spec.duration * 0.25,
      spec.duration,
      spec.peakPower,
    );
    expect(quarter).toBeGreaterThan(0);
    expect(quarter).toBeLessThan(mid);
  }

  expect(computeCeremonyLightEnvelope(Number.NaN, 0.8, 4)).toBe(0);
  expect(computeCeremonyLightEnvelope(0.4, Number.POSITIVE_INFINITY, 4)).toBe(0);
  expect(computeCeremonyLightEnvelope(0.4, 0.8, Number.NaN)).toBe(0);
  expect(computeCeremonyLightEnvelope(-0.2, 0.8, 4)).toBe(0);
  expect(computeCeremonyLightEnvelope(1.2, 0.8, 4)).toBe(0);
  expect(computeCeremonyLightEnvelope(0.2, 0, 4)).toBe(0);
});

test("computeOrbShadowParams shrinks and softens monotonically with altitude and darkens crisply on impacts & wiggles", () => {
  const altitudes = [0, 0.12, 0.35, 0.56, 1.0, 1.55, 2.5, 4.0, 10.0];
  let prevScale = Number.POSITIVE_INFINITY;
  let prevOpacity = Number.POSITIVE_INFINITY;

  for (const alt of altitudes) {
    const p = computeOrbShadowParams(alt);
    expect(Number.isFinite(p.scale)).toBe(true);
    expect(Number.isFinite(p.opacity)).toBe(true);
    expect(Number.isFinite(p.yOffset)).toBe(true);

    expect(p.scale).toBeGreaterThan(0.1);
    expect(p.scale).toBeLessThanOrEqual(1.2);
    expect(p.opacity).toBeGreaterThanOrEqual(0.05);
    expect(p.opacity).toBeLessThanOrEqual(0.86);
    expect(p.yOffset).toBeGreaterThan(0);
    expect(p.yOffset).toBeLessThan(0.05);

    expect(p.scale).toBeLessThan(prevScale);
    expect(p.opacity).toBeLessThan(prevOpacity);
    prevScale = p.scale;
    prevOpacity = p.opacity;
  }

  // Ground impact squash & wiggles darken shadow crisply and spread footprint slightly
  const groundRest = computeOrbShadowParams(0, 0, 0);
  const groundImpact = computeOrbShadowParams(0, 1, 0);
  const groundWiggle = computeOrbShadowParams(0, 0, 1);

  expect(groundImpact.opacity).toBeGreaterThan(groundRest.opacity + 0.12);
  expect(groundImpact.scale).toBeGreaterThan(groundRest.scale);
  expect(groundWiggle.opacity).toBeGreaterThan(groundRest.opacity + 0.08);
  expect(groundWiggle.scale).toBeGreaterThan(groundRest.scale);

  // High altitude suppresses ground-impact boost cleanly
  const highNoBoost = computeOrbShadowParams(2.0, 0, 0);
  const highWithBoost = computeOrbShadowParams(2.0, 1, 1);
  expect(highWithBoost.opacity).toBeCloseTo(highNoBoost.opacity, 5);
});

test("computeOrbShadowParams handles NaN, Infinity, and negative inputs safely", () => {
  const cases = [
    computeOrbShadowParams(Number.NaN, Number.NaN, Number.NaN, Number.NaN),
    computeOrbShadowParams(Number.POSITIVE_INFINITY, 2, -1, 0),
    computeOrbShadowParams(Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY, 5, -3),
    computeOrbShadowParams(-1.5, 0.5, 0.5, 999),
  ];

  for (const p of cases) {
    expect(Number.isFinite(p.scale)).toBe(true);
    expect(Number.isFinite(p.opacity)).toBe(true);
    expect(Number.isFinite(p.yOffset)).toBe(true);
    expect(p.scale).toBeGreaterThan(0);
    expect(p.opacity).toBeGreaterThanOrEqual(0.05);
    expect(p.opacity).toBeLessThanOrEqual(0.86);
  }
});

test("computeCaptureDropState follows quadratic gravity drop and volume-preserving 3-bounce squash", () => {
  // Start of drop at hoverHeight
  const start = computeCaptureDropState(0, 1.55);
  expect(start.height).toBeCloseTo(1.55, 5);
  expect(start.bounceIndex).toBe(0);

  // Mid free-fall (u = 0.5 -> h = 1.55 * 0.75)
  const midDrop = computeCaptureDropState(0.1, 1.55);
  expect(midDrop.height).toBeCloseTo(1.55 * 0.75, 5);
  expect(midDrop.bounceIndex).toBe(0);

  // Bounce 1 impact: sy = 0.72, volume-preserving
  const b1 = computeCaptureDropState(0.2, 1.55);
  expect(b1.bounceIndex).toBe(1);
  expect(b1.height).toBeCloseTo(0, 5);
  expect(b1.sy).toBeCloseTo(0.72, 5);
  expect(b1.sxz * b1.sxz * b1.sy).toBeCloseTo(1, 5);
  expect(b1.impactSquash).toBeCloseTo(1, 5);

  // Bounce 1 apex
  const b1Apex = computeCaptureDropState(0.3, 1.55);
  expect(b1Apex.height).toBeCloseTo(0.56, 5);

  // Bounce 2 impact: sy = 0.84, volume-preserving
  const b2 = computeCaptureDropState(0.4, 1.55);
  expect(b2.bounceIndex).toBe(2);
  expect(b2.height).toBeCloseTo(0, 5);
  expect(b2.sy).toBeCloseTo(0.84, 5);
  expect(b2.sxz * b2.sxz * b2.sy).toBeCloseTo(1, 5);

  // Bounce 2 apex
  const b2Apex = computeCaptureDropState(0.47, 1.55);
  expect(b2Apex.height).toBeCloseTo(0.2, 5);

  // Bounce 3 micro-settle impact
  const b3 = computeCaptureDropState(0.54, 1.55);
  expect(b3.bounceIndex).toBe(3);
  expect(b3.height).toBeCloseTo(0, 5);
  expect(b3.sy).toBeCloseTo(0.93, 5);
  expect(b3.sxz * b3.sxz * b3.sy).toBeCloseTo(1, 5);

  // Settled state at end of drop phase
  const settled = computeCaptureDropState(0.65, 1.55);
  expect(settled.height).toBe(0);
  expect(settled.sy).toBe(1);
  expect(settled.sxz).toBe(1);
  expect(settled.bounceIndex).toBe(3);

  // Dense volume preservation & NaN safety check across full drop
  for (let i = 0; i <= 65; i++) {
    const st = computeCaptureDropState(i * 0.01, 1.55);
    expect(Number.isFinite(st.height)).toBe(true);
    expect(st.height).toBeGreaterThanOrEqual(0);
    expect(st.sxz * st.sxz * st.sy).toBeCloseTo(1, 4);
  }

  const nanSafe = computeCaptureDropState(Number.NaN, Number.NaN);
  expect(nanSafe.height).toBe(0);
  expect(nanSafe.sy).toBe(1);
  expect(nanSafe.sxz).toBe(1);
});

test("ElementalVfx.ts instantiates strictly one resident PointLight and exposes ceremony VFX methods", () => {
  const source = readFileSync(
    resolve(import.meta.dir, "../src/monsters/ElementalVfx.ts"),
    "utf8",
  );
  const pointLightMatches = source.match(/new\s+THREE\.PointLight\s*\(/g) ?? [];
  expect(pointLightMatches.length).toBe(1);

  expect(source).toContain("spawnCaptureOrb");
  expect(source).toContain("spawnKoEffect");
  expect(source).toContain("spawnVictoryBurst");
});
