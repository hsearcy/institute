import { expect, test } from "bun:test";
import {
  VICTORY_END,
  VICTORY_FOLEY_CUES,
  VICTORY_STEP_CUES,
  VICTORY_TAMER_END,
  type VictoryCheerPose,
  type VictoryRigKind,
  victoryBloomPulse,
  victoryCheerPose,
} from "../src/monsters/VictoryChoreography";

const ALL_RIGS: readonly VictoryRigKind[] = [
  "tamer",
  "quadruped",
  "biped",
  "ent",
  "owl",
  "stag",
];

const WILDLING_RIGS: readonly Exclude<VictoryRigKind, "tamer">[] = [
  "quadruped",
  "biped",
  "ent",
  "owl",
  "stag",
];

function expectAllFinite(obj: Record<string, number>) {
  for (const [key, val] of Object.entries(obj)) {
    expect(Number.isFinite(val), `${key} must be finite, got ${val}`).toBe(true);
  }
}

function expectExactNeutral(p: VictoryCheerPose) {
  expect([p.x, p.y, p.z, p.pitch, p.yaw, p.roll]).toEqual([0, 0, 0, 0, 0, 0]);
  expect([p.sx, p.sy, p.sz]).toEqual([1, 1, 1]);
  expect([p.headPitch, p.headYaw, p.headRoll]).toEqual([0, 0, 0]);
  expect([p.armL, p.armR, p.wing, p.frontLeg, p.backLeg]).toEqual([0, 0, 0, 0, 0]);
  expect([p.landBounce, p.sparklePulse]).toEqual([0, 0]);
}

test("tamer victory choreography: anticipation coil, skyward fist-pump hop, cushioned land, proud lift & exact 0 mark", () => {
  expect(VICTORY_END).toBe(1.24);
  expect(VICTORY_TAMER_END).toBe(1.18);

  expectExactNeutral(victoryCheerPose(0, "tamer"));
  expectExactNeutral(victoryCheerPose(VICTORY_TAMER_END, "tamer"));
  expectExactNeutral(victoryCheerPose(1.0, "tamer", 1.0));

  // Low coiled anticipation weight-shift (0..0.16s)
  const coil = victoryCheerPose(0.115, "tamer");
  expect(coil.sy).toBeLessThan(0.92);
  expect(coil.y).toBe(0);
  expect(Math.abs(coil.yaw)).toBeGreaterThan(0.08);

  // Triumphant skyward fist-pump + joyful hop (~0.24m), armR raised high, armL tucked proud
  const apex = victoryCheerPose(0.335, "tamer");
  expect(apex.y).toBeCloseTo(0.24, 2);
  expect(apex.armR).toBeLessThan(-1.4); // negative arm pitch raises arm skyward in CreatureActor
  expect(apex.armL).toBeGreaterThan(0.15); // asymmetric proud tuck
  expect(Math.abs(apex.yaw)).toBeGreaterThan(0.15);
  expect(apex.headPitch).toBeLessThan(-0.1);
  expect(apex.sparklePulse).toBeGreaterThan(0.7);

  // Cushioned landing squash at 0.54s with landBounce > 0
  const land = victoryCheerPose(0.54, "tamer");
  expect(land.y).toBe(0);
  expect(land.sy).toBeLessThan(0.9);
  expect(land.landBounce).toBeGreaterThan(0.6);

  // Proud second chest-lift before settling to exact neutral
  const proud = victoryCheerPose(0.82, "tamer");
  expect(proud.y).toBe(0);
  expect(proud.sy).toBeGreaterThan(1.02);
  expect(proud.pitch).toBeLessThan(-0.04);
  expect(proud.armR).toBeLessThan(-0.4);
});

test("wildling rig-aware exuberant double-hop choreography & distinct rig character", () => {
  for (const rig of WILDLING_RIGS) {
    expectExactNeutral(victoryCheerPose(0, rig));
    expectExactNeutral(victoryCheerPose(VICTORY_END, rig));

    // Coiled anticipation crouch (0..0.14s)
    const crouch = victoryCheerPose(0.10, rig);
    expect(crouch.y).toBe(0);
    expect(crouch.sy).toBeLessThan(0.9);

    // Big joyful leap 1 peaking around 0.305s
    const leap1 = victoryCheerPose(0.305, rig);
    if (rig === "owl") {
      expect(leap1.y).toBeCloseTo(0.50, 2);
      expect(leap1.wing).toBeGreaterThan(0.5);
    } else if (rig === "ent") {
      expect(leap1.y).toBeGreaterThan(0.36);
      expect(leap1.y).toBeLessThan(0.45);
    } else {
      expect(leap1.y).toBeCloseTo(0.42, 2);
    }
    expect(Math.abs(leap1.yaw)).toBeGreaterThan(0.15);
    expect(leap1.sparklePulse).toBeGreaterThan(0.75);

    // Cushioned volume-preserving landing squash at 0.48s
    const land1 = victoryCheerPose(0.48, rig);
    expect(land1.y).toBe(0);
    expect(land1.sy).toBeLessThan(0.84);
    expect(land1.sx).toBeGreaterThan(1.06);
    expect(land1.landBounce).toBeGreaterThan(0.65);

    // Snappy proud hop 2 peaking around 0.74s
    const hop2 = victoryCheerPose(0.74, rig);
    expect(hop2.y).toBeGreaterThan(0.22);
    expect(hop2.y).toBeLessThan(leap1.y);
    expect(hop2.pitch).toBeLessThan(-0.1);

    // Crisp landing bounce at 0.92s
    const land2 = victoryCheerPose(0.92, rig);
    expect(land2.y).toBe(0);
    expect(land2.sy).toBeLessThan(0.92);
    expect(land2.landBounce).toBeGreaterThan(0.45);
  }

  // Rig differentiation checks
  const owlApex = victoryCheerPose(0.305, "owl");
  const bipedApex = victoryCheerPose(0.305, "biped");
  const quadApex = victoryCheerPose(0.305, "quadruped");
  const stagFlourish = victoryCheerPose(0.74, "stag");
  const quadFlourish = victoryCheerPose(0.74, "quadruped");

  expect(owlApex.y).toBeGreaterThan(bipedApex.y + 0.05);
  expect(bipedApex.armR).toBeLessThan(-1.2);
  expect(quadApex.armR).toBe(0);
  expect(quadApex.frontLeg).toBeLessThan(-0.5);
  expect(stagFlourish.headPitch).toBeLessThan(quadFlourish.headPitch);
});

test("exact volume conservation, 1ms continuity, y >= 0, and custom duration scaling across all rigs", () => {
  for (const rig of ALL_RIGS) {
    const dur = rig === "tamer" ? VICTORY_TAMER_END : VICTORY_END;
    const steps = Math.ceil(dur * 1000) + 10;
    let prev = victoryCheerPose(0, rig);
    for (let i = 0; i <= steps; i++) {
      const t = i / 1000;
      const p = victoryCheerPose(t, rig);
      expectAllFinite(p as unknown as Record<string, number>);
      expect(Math.abs(p.sx * p.sy * p.sz - 1)).toBeLessThan(1e-5);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.landBounce).toBeGreaterThanOrEqual(0);
      expect(p.landBounce).toBeLessThanOrEqual(1);
      expect(p.sparklePulse).toBeGreaterThanOrEqual(0);
      expect(p.sparklePulse).toBeLessThanOrEqual(1);

      // Smooth 1ms continuity
      expect(Math.abs(p.x - prev.x)).toBeLessThan(0.02);
      expect(Math.abs(p.y - prev.y)).toBeLessThan(0.02);
      expect(Math.abs(p.z - prev.z)).toBeLessThan(0.02);
      expect(Math.abs(p.pitch - prev.pitch)).toBeLessThan(0.04);
      expect(Math.abs(p.yaw - prev.yaw)).toBeLessThan(0.04);
      expect(Math.abs(p.roll - prev.roll)).toBeLessThan(0.04);
      expect(Math.abs(p.sy - prev.sy)).toBeLessThan(0.03);
      prev = p;
    }

    // Custom duration scaling maps proportionally and ends cleanly at exact neutral
    const customDur = 1.0;
    const u = 0.28;
    expect(victoryCheerPose(u * customDur, rig, customDur)).toEqual(
      victoryCheerPose(u * dur, rig),
    );
    expectExactNeutral(victoryCheerPose(customDur, rig, customDur));
  }
});

test("victory foley/step cues, warm bloom pulse [0, 0.42], and NaN safety", () => {
  const phases = new Set(VICTORY_FOLEY_CUES.map((c) => c.phase));
  expect(phases).toEqual(new Set(["hop1", "land1", "hop2", "land2", "sparkle"]));
  for (let i = 1; i < VICTORY_FOLEY_CUES.length; i++) {
    expect(VICTORY_FOLEY_CUES[i].time).toBeGreaterThan(VICTORY_FOLEY_CUES[i - 1].time);
  }
  expect(VICTORY_STEP_CUES.length).toBeGreaterThanOrEqual(4);
  for (let i = 1; i < VICTORY_STEP_CUES.length; i++) {
    expect(VICTORY_STEP_CUES[i].time).toBeGreaterThan(VICTORY_STEP_CUES[i - 1].time);
  }

  expect(victoryBloomPulse(0)).toBe(0);
  expect(victoryBloomPulse(VICTORY_END)).toBe(0);
  let maxBloom = 0;
  let prevBloom = 0;
  for (let ms = 0; ms <= 1260; ms++) {
    const b = victoryBloomPulse(ms / 1000);
    expect(Number.isFinite(b)).toBe(true);
    expect(b).toBeGreaterThanOrEqual(0);
    expect(b).toBeLessThanOrEqual(0.42);
    expect(Math.abs(b - prevBloom)).toBeLessThan(0.02);
    if (b > maxBloom) maxBloom = b;
    prevBloom = b;
  }
  expect(maxBloom).toBeCloseTo(0.42, 2);

  for (const bad of [Number.NaN, -1, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]) {
    expectExactNeutral(victoryCheerPose(bad, "biped"));
    const fallbackPose = victoryCheerPose(0.5, "tamer", bad);
    expectAllFinite(fallbackPose as unknown as Record<string, number>);
    expect(Math.abs(fallbackPose.sx * fallbackPose.sy * fallbackPose.sz - 1)).toBeLessThan(1e-5);
    expect(victoryBloomPulse(bad)).toBe(0);
  }
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`drift-free deterministic victory sampling across all rigs at ${fps} fps`, () => {
    for (const rig of ALL_RIGS) {
      const dur = rig === "tamer" ? VICTORY_TAMER_END : VICTORY_END;
      for (let i = 0; i / fps < dur; i++) {
        const t = i / fps;
        const p = victoryCheerPose(t, rig);
        expectAllFinite(p as unknown as Record<string, number>);
        expect(Math.abs(p.sx * p.sy * p.sz - 1)).toBeLessThan(1e-5);
        expect(p.y).toBeGreaterThanOrEqual(0);
      }
      expectExactNeutral(victoryCheerPose(dur, rig));
      expectExactNeutral(victoryCheerPose(dur + 1 / fps, rig));
    }
  });
}
