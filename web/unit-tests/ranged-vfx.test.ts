import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ALL_RANGED_SPELLS, type RangedSpellKind } from "../src/monsters/RangedStrike";
import {
  RANGED_SPELL_IMPACT_DELAY,
  computeContactLightEnvelope,
  computeRangedChargeLightEnvelope,
  rangedSpellImpactDelay,
  rangedSpellLightSpec,
} from "../src/monsters/ElementalVfx";

function rgbChannels(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

test("rangedSpellLightSpec covers all 18 ranged spells with bounded finite values and zero NaNs", () => {
  expect(ALL_RANGED_SPELLS.length).toBe(18);
  const seenTints = new Set<number>();

  for (const vfx of ALL_RANGED_SPELLS) {
    const spec = rangedSpellLightSpec(vfx);

    for (const value of [
      spec.chargeIntensity,
      spec.chargeDistance,
      spec.impactIntensity,
      spec.impactDistance,
      spec.impactDuration,
      spec.tintHex,
    ]) {
      expect(Number.isFinite(value)).toBe(true);
    }

    // Non-zero, bounded charge and impact lighting with impact clearly stronger & wider than charge
    expect(spec.chargeIntensity).toBeGreaterThan(0.5);
    expect(spec.chargeIntensity).toBeLessThanOrEqual(4.0);
    expect(spec.chargeDistance).toBeGreaterThanOrEqual(2.5);
    expect(spec.chargeDistance).toBeLessThanOrEqual(5.0);

    expect(spec.impactIntensity).toBeGreaterThan(spec.chargeIntensity);
    expect(spec.impactIntensity).toBeLessThanOrEqual(8.0);
    expect(spec.impactDistance).toBeGreaterThan(spec.chargeDistance);
    expect(spec.impactDistance).toBeLessThanOrEqual(8.0);

    expect(spec.impactDuration).toBeGreaterThanOrEqual(0.2);
    expect(spec.impactDuration).toBeLessThanOrEqual(0.5);

    expect(Number.isInteger(spec.tintHex)).toBe(true);
    expect(spec.tintHex).toBeGreaterThanOrEqual(0);
    expect(spec.tintHex).toBeLessThanOrEqual(0xffffff);
    seenTints.add(spec.tintHex);
  }

  // Every single ranged spell has its own distinct elemental tint
  expect(seenTints.size).toBe(ALL_RANGED_SPELLS.length);
});

test("rangedSpellLightSpec preserves distinct elemental color character across all 9 families", () => {
  // Fire: warm blazing amber-orange (R > G > B)
  for (const spell of ["fireball", "fireburst"] as const) {
    const [r, g, b] = rgbChannels(rangedSpellLightSpec(spell).tintHex);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  }

  // Nature: emerald canopy glow (G dominates R and B)
  for (const spell of ["vines", "leafstorm"] as const) {
    const [r, g, b] = rgbChannels(rangedSpellLightSpec(spell).tintHex);
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
  }

  // Water: deep aqua bounce (B & G strongly dominate R)
  for (const spell of ["bubble", "wave"] as const) {
    const [r, g, b] = rgbChannels(rangedSpellLightSpec(spell).tintHex);
    expect(b).toBeGreaterThan(r * 4);
    expect(g).toBeGreaterThan(r * 3);
  }

  // Electric: bright electric cyan-gold shimmer (high B & G)
  for (const spell of ["sparkburst", "lightning"] as const) {
    const [, g, b] = rgbChannels(rangedSpellLightSpec(spell).tintHex);
    expect(b).toBeGreaterThanOrEqual(240);
    expect(g).toBeGreaterThanOrEqual(210);
  }

  // Crystal: crystalline violet/quartz (B and R clearly above G)
  for (const spell of ["shards", "crystalburst"] as const) {
    const [r, g, b] = rgbChannels(rangedSpellLightSpec(spell).tintHex);
    expect(b).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(g);
  }

  // Ice: icy glacial blue (B > G > R)
  for (const spell of ["frost", "iceburst"] as const) {
    const [r, g, b] = rgbChannels(rangedSpellLightSpec(spell).tintHex);
    expect(b).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(r);
  }

  // Wind: airy sunlit gold (R > G > B, bright gold luminance)
  for (const spell of ["gust", "windburst"] as const) {
    const [r, g, b] = rgbChannels(rangedSpellLightSpec(spell).tintHex);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    expect(g).toBeGreaterThanOrEqual(190);
  }

  // Starlight: radiant sapphire (B dominates R)
  for (const spell of ["starlight_horn", "starlight"] as const) {
    const [r, g, b] = rgbChannels(rangedSpellLightSpec(spell).tintHex);
    expect(b).toBeGreaterThan(g);
    expect(b).toBeGreaterThan(r * 2);
  }

  // Dragon / Astral: indigo-violet astral flare (B > R > G)
  for (const spell of ["dragonbreath", "cometburst"] as const) {
    const [r, g, b] = rgbChannels(rangedSpellLightSpec(spell).tintHex);
    expect(b).toBeGreaterThan(r);
    expect(r).toBeGreaterThan(g);
  }

  // Heavy burst spells pack stronger impact bounce than their lighter counterparts
  const pairs: Array<[RangedSpellKind, RangedSpellKind]> = [
    ["vines", "leafstorm"],
    ["bubble", "wave"],
    ["sparkburst", "lightning"],
    ["shards", "crystalburst"],
    ["frost", "iceburst"],
    ["gust", "windburst"],
    ["starlight_horn", "starlight"],
    ["dragonbreath", "cometburst"],
  ];
  for (const [lightSpell, heavySpell] of pairs) {
    expect(rangedSpellLightSpec(heavySpell).impactIntensity).toBeGreaterThan(
      rangedSpellLightSpec(lightSpell).impactIntensity,
    );
  }
});

test("rangedSpellImpactDelay covers all 18 spells and stays synced with spawnMoveVfx impact timing", () => {
  expect(RANGED_SPELL_IMPACT_DELAY).toBeCloseTo(0.56, 5);
  for (const vfx of ALL_RANGED_SPELLS) {
    const delay = rangedSpellImpactDelay(vfx);
    expect(Number.isFinite(delay)).toBe(true);
    expect(delay).toBeCloseTo(RANGED_SPELL_IMPACT_DELAY, 5);
    expect(delay).toBeGreaterThan(0.4);
    expect(delay).toBeLessThan(0.8);
  }
});

test("ranged charge and impact light envelopes stay smooth, bounded, and NaN-safe for all 18 spells", () => {
  const chargeDur = 0.43;
  for (const vfx of ALL_RANGED_SPELLS) {
    const spec = rangedSpellLightSpec(vfx);

    const cStart = computeRangedChargeLightEnvelope(0, chargeDur, spec.chargeIntensity);
    const cMid = computeRangedChargeLightEnvelope(chargeDur * 0.5, chargeDur, spec.chargeIntensity);
    const cEnd = computeRangedChargeLightEnvelope(chargeDur, chargeDur, spec.chargeIntensity);
    expect(cStart).toBe(0);
    expect(cMid).toBeGreaterThan(spec.chargeIntensity * 0.75);
    expect(cMid).toBeLessThanOrEqual(spec.chargeIntensity);
    expect(cEnd).toBe(0);

    const i0 = computeContactLightEnvelope(0, spec.impactDuration, spec.impactIntensity);
    const iMid = computeContactLightEnvelope(
      spec.impactDuration * 0.5,
      spec.impactDuration,
      spec.impactIntensity,
    );
    const iEnd = computeContactLightEnvelope(
      spec.impactDuration,
      spec.impactDuration,
      spec.impactIntensity,
    );
    expect(i0).toBeCloseTo(spec.impactIntensity, 5);
    expect(iMid).toBeGreaterThan(0);
    expect(iMid).toBeLessThan(i0 * 0.5);
    expect(iEnd).toBe(0);
  }

  // NaN / Infinity / invalid range safety
  expect(computeRangedChargeLightEnvelope(Number.NaN, 0.43, 2)).toBe(0);
  expect(computeRangedChargeLightEnvelope(0.2, Number.POSITIVE_INFINITY, 2)).toBe(0);
  expect(computeRangedChargeLightEnvelope(0.2, 0.43, Number.NaN)).toBe(0);
  expect(computeRangedChargeLightEnvelope(-0.1, 0.43, 2)).toBe(0);
  expect(computeRangedChargeLightEnvelope(0.5, 0.43, 2)).toBe(0);
  expect(computeRangedChargeLightEnvelope(0.2, 0, 2)).toBe(0);
});

test("ElementalVfx.ts instantiates strictly one resident PointLight (zero shader recompiles)", () => {
  const source = readFileSync(
    resolve(import.meta.dir, "../src/monsters/ElementalVfx.ts"),
    "utf8",
  );
  const matches = source.match(/new\s+THREE\.PointLight\s*\(/g) ?? [];
  expect(matches.length).toBe(1);
});
