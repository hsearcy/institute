import { expect, test } from "bun:test";
import {
  PECK_END,
  PECK_FOLEY,
  PECK_HIT,
  PECK_JAB1,
  PECK_JAB2,
  PECK_PLANT,
  PECK_STEP_CUES,
  peckAdvance,
  peckBlur,
  peckDefender,
  peckExit,
  peckPose,
} from "../src/monsters/Peck";

test("Peck executes an uneven 1-2-3 syncopated jab combo with recoil wind-up and never crosses marks", () => {
  expect([PECK_JAB1, PECK_JAB2, PECK_HIT, PECK_PLANT, PECK_END]).toEqual([
    0.395, 0.495, 0.675, 1.11, 1.22,
  ]);
  // Uneven rhythm: tighter 1-2 double-tap, then longer deliberate micro-pause before finisher Jab 3.
  const gap12 = PECK_JAB2 - PECK_JAB1;
  const gap23 = PECK_HIT - PECK_JAB2;
  expect(gap23).toBeGreaterThan(gap12 * 1.5);

  for (const d of [0.1, 1.5, 2.88, 4.2]) {
    for (const sumR of [0.45, 0.82, 1.56]) {
      const at = (t: number) => peckAdvance(t, d, sumR);
      expect(at(0)).toBe(0);
      expect(at(0.1)).toBeLessThan(0); // coiled anticipation step-back
      expect(at(PECK_PLANT)).toBe(0);
      expect(at(PECK_END)).toBe(0);

      if (d > 1.2) {
        // Accelerating dart-in (second half covers more distance than first half).
        expect(at(0.305) - at(0.205)).toBeGreaterThan(at(0.205) - at(0.105));
        // Deliberate recoil wind-up pulls back before explosive step-in finisher Jab 3!
        expect(at(0.62)).toBeLessThan(at(PECK_JAB2));
        expect(at(PECK_HIT)).toBeGreaterThan(at(PECK_JAB2));
        expect(at(PECK_HIT)).toBeGreaterThan(at(PECK_JAB1));
      }

      for (let i = 0; i <= 1220; i++) {
        const t = i / 1000;
        expect(at(t)).toBeLessThanOrEqual(d + 1e-9);
        expect(Math.abs(at(t + 0.001) - at(t))).toBeLessThan(0.04);
        // Strictly monotone backpedal after the finisher step-in peaks.
        if (t >= 0.68 && t < PECK_PLANT) {
          expect(at(t + 0.001)).toBeLessThanOrEqual(at(t) + 1e-9);
        }
      }
    }
  }

  // Staggered 3-step uneven backpedal: descending step sizes (44% > 35% > 21%).
  expect(peckExit(0.765)).toBe(0);
  expect(peckExit(PECK_PLANT)).toBe(1);
  const s1 = peckExit(0.87) - peckExit(0.765);
  const s3 = peckExit(PECK_PLANT) - peckExit(1.015);
  expect(s1).toBeGreaterThan(s3);
});

test("Peck pose shows reverse-angle 1-2 jabs, deep Jab 3 wind-up/finisher, and preserves volume", () => {
  const j1 = peckPose(PECK_JAB1);
  const j2 = peckPose(PECK_JAB2);
  const windup = peckPose(0.61);
  const j3 = peckPose(PECK_HIT);

  // Opposite yaw/roll angles between Jab 1 and Jab 2.
  expect(j1.bYaw).toBeGreaterThan(0.1);
  expect(j2.bYaw).toBeLessThan(-0.12);
  expect(j1.peckJabR).toBeGreaterThan(0.8);
  expect(j2.peckJabL).toBeGreaterThan(0.8);

  // Deep recoil wind-up pulls head/torso back before Jab 3 drives deepest forward!
  expect(windup.pz).toBeLessThan(-0.12);
  expect(windup.hPitch).toBeLessThan(-0.3);
  expect(j3.pz).toBeGreaterThan(j2.pz);
  expect(j3.hPitch).toBeGreaterThan(j2.hPitch);

  // Blur spikes loudest on Jab 3 finisher and resets to 0 cleanly.
  expect(peckBlur(0.05)).toBe(0);
  expect(peckBlur(PECK_HIT)).toBeGreaterThan(peckBlur(PECK_JAB2));
  expect(peckBlur(PECK_JAB2)).toBeGreaterThan(peckBlur(PECK_JAB1));
  expect(peckBlur(PECK_PLANT)).toBe(0);

  // Ordered step & foley cues.
  expect(PECK_FOLEY.hit).toBe(PECK_HIT);
  for (let i = 1; i < PECK_STEP_CUES.length; i++) {
    expect(PECK_STEP_CUES[i].time).toBeGreaterThan(PECK_STEP_CUES[i - 1].time);
  }

  // Smooth continuity & exact volume conservation across the whole move.
  let prev = peckPose(0);
  for (let i = 1; i <= 1220; i++) {
    const p = peckPose(i / 1000);
    expect(p.sx * p.sy * p.sz).toBeCloseTo(1, 5);
    expect(Math.abs(p.pz - prev.pz)).toBeLessThan(0.035);
    expect(Math.abs(p.bPitch - prev.bPitch)).toBeLessThan(0.045);
    prev = p;
  }
  expect(prev.pz).toBe(0);
  expect(prev.bPitch).toBe(0);
  expect(prev.sx).toBe(1);
  expect(prev.sy).toBe(1);
  expect(prev.sz).toBe(1);
});

test("Peck defender snaps opposite ways on Jab 1 & 2, takes deep Jab 3 pushback, and settles after attacker", () => {
  expect(peckDefender(PECK_JAB1).headYaw).toBe(0);

  // Sharp head-snap recoil on Jab 1, opposite-angle snap on Jab 2.
  const d1 = peckDefender(0.445);
  const d2 = peckDefender(0.545);
  expect(d1.headYaw).toBeGreaterThan(0.25);
  expect(d2.headYaw).toBeLessThan(-0.3);
  expect(d1.headPitch).toBeLessThan(-0.2);

  // Deep torso pushback + rear-foot catch-plant on Jab 3.
  const d3 = peckDefender(0.75);
  const dCatch = peckDefender(0.89);
  expect(d3.z).toBeLessThan(-0.28);
  expect(d3.z).toBeLessThan(d2.z * 2);
  expect(dCatch.actionFrontLeg).toBeLessThan(-0.3);
  expect(dCatch.actionBackLeg).toBeGreaterThan(0.3);

  // Still visibly recovering when attacker plants at PECK_PLANT (1.11s).
  const atPlant = peckDefender(PECK_PLANT);
  expect(Math.abs(atPlant.z)).toBeGreaterThan(0.03);

  // Exact neutral at PECK_END.
  const end = peckDefender(PECK_END);
  expect(end.x).toBe(0);
  expect(end.y).toBe(0);
  expect(end.z).toBe(0);
  expect(end.pitch).toBe(0);
  expect(end.yaw).toBe(0);
  expect(end.headPitch).toBe(0);
  expect(end.sx).toBe(1);
  expect(end.sy).toBe(1);
  expect(end.sz).toBe(1);

  let prev = peckDefender(0);
  for (let i = 1; i <= 1220; i++) {
    const cur = peckDefender(i / 1000);
    expect(cur.sx * cur.sy * cur.sz).toBeCloseTo(1, 5);
    expect(Math.abs(cur.z - prev.z)).toBeLessThan(0.025);
    expect(Math.abs(cur.headYaw - prev.headYaw)).toBeLessThan(0.045);
    prev = cur;
  }
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`Peck shared clock sampling preserves all 3 jab beats and zero drift at ${fps} fps`, () => {
    let j1 = false;
    let j2 = false;
    let j3 = false;
    const cues = new Set<number>();
    for (let i = 0; i / fps <= PECK_END + 1 / fps; i++) {
      const t = Math.min(PECK_END, i / fps);
      if (t >= PECK_JAB1) j1 = true;
      if (t >= PECK_JAB2) j2 = true;
      if (t >= PECK_HIT) j3 = true;
      for (let c = 0; c < PECK_STEP_CUES.length; c++) {
        if (t >= PECK_STEP_CUES[c].time) cues.add(c);
      }
      const p = peckPose(t);
      const d = peckDefender(t);
      expect(p.sx * p.sy * p.sz).toBeCloseTo(1, 5);
      expect(d.sx * d.sy * d.sz).toBeCloseTo(1, 5);
    }
    expect([j1, j2, j3]).toEqual([true, true, true]);
    expect(cues.size).toBe(PECK_STEP_CUES.length);
    expect(peckAdvance(PECK_END, 2.88, 0.82)).toBe(0);
    expect(peckDefender(PECK_END).z).toBe(0);
  });
}
