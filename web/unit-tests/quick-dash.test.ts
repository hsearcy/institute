import { expect, test } from "bun:test";
import {
  QUICK_DASH_END,
  QUICK_DASH_FOLEY,
  QUICK_DASH_HIT,
  QUICK_DASH_PLANT,
  QUICK_DASH_STEP_CUES,
  quickDashBlur,
  quickDashCoords,
  quickDashDefender,
  quickDashExit,
  quickDashPose,
  quickDashVelocity,
} from "../src/monsters/QuickDash";

test("QuickDash coils back, accelerates nonlinearly on a curved flank, drifts U-turn, and zips home", () => {
  expect(QUICK_DASH_HIT).toBe(0.39);
  expect(QUICK_DASH_PLANT).toBe(1.0);
  expect(QUICK_DASH_END).toBe(1.12);
  expect(QUICK_DASH_PLANT).toBeLessThan(QUICK_DASH_END);

  for (const flankSign of [-1, 1] as const) {
    for (const d of [0.1, 1.4, 2.88, 4.4]) {
      for (const sumR of [0.45, 0.82, 1.56]) {
        const at = (t: number) => quickDashCoords(t, d, sumR, flankSign);

        // Exact zero at boundaries.
        expect(at(0)).toEqual({ fwd: 0, lat: 0 });
        expect(at(QUICK_DASH_PLANT)).toEqual({ fwd: 0, lat: 0 });
        expect(at(QUICK_DASH_END)).toEqual({ fwd: 0, lat: 0 });

        // Low coiled anticipation steps slightly back on axis.
        const coil = at(0.125);
        expect(coil.fwd).toBeCloseTo(-0.11, 5);
        expect(coil.lat).toBe(0);

        // Nonlinear u^1.55 acceleration: second half of flank run covers more forward ground than first half.
        if (d > 0.5) {
          const mid = at(0.245); // halfway between 0.125 and 0.365
          const endApproach = at(0.365);
          expect(endApproach.fwd - mid.fwd).toBeGreaterThan(mid.fwd - coil.fwd);
        }

        // Glancing pass-through keeps clean lateral clearance around defender mark (d, 0).
        const hitPos = at(QUICK_DASH_HIT);
        expect(hitPos.lat * flankSign).toBeGreaterThan(0.38);

        // U-turn drift overshoots past defender and curves inward before zip-return.
        const driftApex = at(0.54);
        expect(driftApex.fwd).toBeGreaterThan(d);

        // Continuous step-to-step trajectory & never crosses through defender center (d, 0).
        for (let i = 0; i <= 1120; i++) {
          const t = i / 1000;
          const p0 = at(t);
          const p1 = at(t + 0.001);
          expect(Math.hypot(p1.fwd - p0.fwd, p1.lat - p0.lat)).toBeLessThan(0.055);
          if (d >= 0.6) {
            expect(Math.hypot(p0.fwd - d, p0.lat)).toBeGreaterThan(0.22);
          }
          // Return monotonically approaches home mark after 0.635s.
          if (t >= 0.635 && t < QUICK_DASH_PLANT) {
            expect(p1.fwd).toBeLessThanOrEqual(p0.fwd + 1e-9);
            expect(Math.abs(p1.lat)).toBeLessThanOrEqual(Math.abs(p0.lat) + 1e-9);
          }
        }
      }
    }
  }

  // Uneven 3-stride zip-return: middle zip stride moves faster than the opening gather & closing plant.
  expect(quickDashExit(0.635)).toBe(0);
  expect(quickDashExit(QUICK_DASH_PLANT)).toBe(1);
  const seg1 = quickDashExit(0.735) - quickDashExit(0.635);
  const seg2 = quickDashExit(0.865) - quickDashExit(0.765);
  const seg3 = quickDashExit(1.0) - quickDashExit(0.9);
  expect(seg2).toBeGreaterThan(seg1);
  expect(seg2).toBeGreaterThan(seg3);
});

test("QuickDash velocity, motion blur, foley cues, and volume-preserving pose are continuous", () => {
  const vHit = quickDashVelocity(QUICK_DASH_HIT, 2.88, 0.85, 1);
  expect(vHit.vfwd).toBeGreaterThan(4);
  expect(vHit.speed).toBeGreaterThan(4);
  expect(quickDashVelocity(0, 2.88, 0.85, 1).speed).toBe(0);
  expect(quickDashVelocity(QUICK_DASH_PLANT, 2.88, 0.85, 1).speed).toBe(0);

  // Motion blur peaks through flank pass, dips in drift, rises on return, and hits 0 before settle.
  expect(quickDashBlur(0.08)).toBe(0);
  expect(quickDashBlur(QUICK_DASH_HIT)).toBeGreaterThan(0.85);
  expect(quickDashBlur(0.55)).toBeLessThan(quickDashBlur(QUICK_DASH_HIT));
  expect(quickDashBlur(0.82)).toBeGreaterThan(0.6);
  expect(quickDashBlur(QUICK_DASH_PLANT)).toBe(0);

  // Step/foley cues are ordered and inside the strike window.
  expect(QUICK_DASH_STEP_CUES.length).toBeGreaterThanOrEqual(5);
  for (let i = 1; i < QUICK_DASH_STEP_CUES.length; i++) {
    expect(QUICK_DASH_STEP_CUES[i].time).toBeGreaterThan(QUICK_DASH_STEP_CUES[i - 1].time);
  }
  expect(QUICK_DASH_FOLEY.hit).toBe(QUICK_DASH_HIT);

  // Volume preservation & smooth pose across the entire animation.
  for (const flankSign of [-1, 1] as const) {
    let prev = quickDashPose(0, flankSign);
    expect(prev.sx).toBe(1);
    expect(prev.sy).toBe(1);
    expect(prev.sz).toBe(1);
    for (let i = 1; i <= 1120; i++) {
      const p = quickDashPose(i / 1000, flankSign);
      expect(p.sx * p.sy * p.sz).toBeCloseTo(1, 5);
      expect(Math.abs(p.bPitch - prev.bPitch)).toBeLessThan(0.04);
      expect(Math.abs(p.bYaw - prev.bYaw)).toBeLessThan(0.04);
      expect(Math.abs(p.bRoll - prev.bRoll)).toBeLessThan(0.045);
      prev = p;
    }
    expect(prev.bPitch).toBe(0);
    expect(prev.bYaw).toBe(0);
    expect(prev.bRoll).toBe(0);
    expect(prev.sx).toBe(1);
    expect(prev.sy).toBe(1);
    expect(prev.sz).toBe(1);
  }
});

test("QuickDash defender clips sideways, takes a catch-step, and settles AFTER attacker plants", () => {
  for (const flankSign of [-1, 1] as const) {
    // Neutral before contact.
    expect(quickDashDefender(0, flankSign).x).toBe(0);
    expect(quickDashDefender(QUICK_DASH_HIT, flankSign).yaw).toBe(0);

    // Clipped sideways away from passing flank (+flankSign in defender local space) with shoulder dip.
    const clip = quickDashDefender(0.455, flankSign);
    expect(clip.x * flankSign).toBeGreaterThan(0.1);
    expect(clip.yaw * flankSign).toBeLessThan(-0.3);
    expect(clip.roll * flankSign).toBeLessThan(-0.18);

    // Off-balance side catch-step peaks further sideways after initial clip while attacker is drifting/returning.
    const catchPose = quickDashDefender(0.64, flankSign);
    expect(catchPose.x * flankSign).toBeGreaterThan(clip.x * flankSign);
    expect(Math.abs(catchPose.actionFrontLeg)).toBeGreaterThan(0.2);

    // At attacker plant (1.00s), defender is STILL visibly recovering.
    const atPlant = quickDashDefender(QUICK_DASH_PLANT, flankSign);
    expect(Math.abs(atPlant.x)).toBeGreaterThan(0.03);
    expect(Math.abs(atPlant.yaw)).toBeGreaterThan(0.02);

    // Exact 0 mark & unit scale at QUICK_DASH_END.
    const end = quickDashDefender(QUICK_DASH_END, flankSign);
    expect(end.x).toBe(0);
    expect(end.y).toBe(0);
    expect(end.z).toBe(0);
    expect(end.pitch).toBe(0);
    expect(end.yaw).toBe(0);
    expect(end.roll).toBe(0);
    expect(end.sx).toBe(1);
    expect(end.sy).toBe(1);
    expect(end.sz).toBe(1);

    // Smooth volume-preserving defender reaction.
    let prev = quickDashDefender(0, flankSign);
    for (let i = 1; i <= 1120; i++) {
      const cur = quickDashDefender(i / 1000, flankSign);
      expect(cur.sx * cur.sy * cur.sz).toBeCloseTo(1, 5);
      expect(Math.abs(cur.x - prev.x)).toBeLessThan(0.025);
      expect(Math.abs(cur.yaw - prev.yaw)).toBeLessThan(0.045);
      prev = cur;
    }
  }
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`QuickDash shared clock sampling has zero drift and captures all cues at ${fps} fps`, () => {
    const firedCues = new Set<number>();
    let hitFired = false;
    for (let i = 0; i / fps <= QUICK_DASH_END + 1 / fps; i++) {
      const t = Math.min(QUICK_DASH_END, i / fps);
      if (!hitFired && t >= QUICK_DASH_HIT) hitFired = true;
      for (let c = 0; c < QUICK_DASH_STEP_CUES.length; c++) {
        if (t >= QUICK_DASH_STEP_CUES[c].time) firedCues.add(c);
      }
      const pos = quickDashCoords(t, 2.88, 0.85, 1);
      const pose = quickDashPose(t, 1);
      const def = quickDashDefender(t, 1);
      expect(Number.isFinite(pos.fwd) && Number.isFinite(pos.lat)).toBe(true);
      expect(pose.sx * pose.sy * pose.sz).toBeCloseTo(1, 5);
      expect(def.sx * def.sy * def.sz).toBeCloseTo(1, 5);
    }
    expect(hitFired).toBe(true);
    expect(firedCues.size).toBe(QUICK_DASH_STEP_CUES.length);
    expect(quickDashCoords(QUICK_DASH_END, 2.88, 0.85, 1)).toEqual({ fwd: 0, lat: 0 });
    expect(quickDashDefender(QUICK_DASH_END, 1).x).toBe(0);
  });
}
