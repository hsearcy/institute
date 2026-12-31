import { expect, test } from "bun:test";
import {
  TAIL_WHIP_END,
  TAIL_WHIP_FOLEY,
  TAIL_WHIP_HIT,
  TAIL_WHIP_PLANT,
  TAIL_WHIP_STEP_CUES,
  tailWhipAdvance,
  tailWhipBlur,
  tailWhipDefender,
  tailWhipExit,
  tailWhipPose,
  tailWhipSpinYaw,
} from "../src/monsters/TailWhip";

test("TailWhip approaches cleanly, winds up against spin, whips 360+ deg, brakes, and returns in 3 uneven steps", () => {
  expect([TAIL_WHIP_HIT, TAIL_WHIP_PLANT, TAIL_WHIP_END]).toEqual([0.54, 1.125, 1.24]);
  expect(TAIL_WHIP_PLANT).toBeLessThan(TAIL_WHIP_END);

  for (const d of [0.1, 1.5, 2.88, 4.2]) {
    for (const sumR of [0.45, 0.82, 1.56]) {
      const at = (t: number) => tailWhipAdvance(t, d, sumR);
      expect(at(0)).toBe(0);
      expect(at(0.11)).toBeLessThan(0); // coiled load
      expect(at(TAIL_WHIP_PLANT)).toBe(0);
      expect(at(TAIL_WHIP_END)).toBe(0);

      if (d > 1.3) {
        // Accelerating approach to whip range.
        expect(at(0.345) - at(0.23)).toBeGreaterThan(at(0.23) - at(0.115));
      }

      for (let i = 0; i <= 1240; i++) {
        const t = i / 1000;
        expect(at(t)).toBeLessThanOrEqual(d + 1e-9);
        expect(Math.abs(at(t + 0.001) - at(t))).toBeLessThan(0.04);
        // Monotone braking recoil and 3-step return after TAIL_WHIP_HIT.
        if (t >= TAIL_WHIP_HIT && t < TAIL_WHIP_PLANT) {
          expect(at(t + 0.001)).toBeLessThanOrEqual(at(t) + 1e-9);
        }
      }
    }
  }

  // Uneven 3-step return (42% > 36% > 22%).
  expect(tailWhipExit(0.755)).toBe(0);
  expect(tailWhipExit(TAIL_WHIP_PLANT)).toBe(1);
  const step1 = tailWhipExit(0.87) - tailWhipExit(0.755);
  const step3 = tailWhipExit(TAIL_WHIP_PLANT) - tailWhipExit(1.02);
  expect(step1).toBeGreaterThan(step3);
});

test("TailWhip spinYaw coils back, accelerates explosively into hit, over-rotates, and unwinds to exact 2*PI", () => {
  for (const flankSign of [-1, 1] as const) {
    // Zero during approach.
    expect(tailWhipSpinYaw(0.3, flankSign)).toBe(0);
    // Coiled AGAINST spin direction at wind-up peak (0.445s).
    const wound = tailWhipSpinYaw(0.445, flankSign) * flankSign;
    expect(wound).toBeCloseTo(-0.62, 5);

    // Explosive acceleration: angular speed right near TAIL_WHIP_HIT exceeds early spin speed.
    const earlySpeed =
      Math.abs(tailWhipSpinYaw(0.485, flankSign) - tailWhipSpinYaw(0.465, flankSign)) / 0.02;
    const hitSpeed =
      Math.abs(tailWhipSpinYaw(0.545, flankSign) - tailWhipSpinYaw(0.525, flankSign)) / 0.02;
    expect(hitSpeed).toBeGreaterThan(earlySpeed * 1.4);

    // Tail faces defender (~PI rad) right at TAIL_WHIP_HIT.
    const atHit = tailWhipSpinYaw(TAIL_WHIP_HIT, flankSign) * flankSign;
    expect(atHit).toBeGreaterThan(2.8);
    expect(atHit).toBeLessThan(3.5);

    // Over-rotates past 2*PI at spin end (0.64s), then brakes cleanly back to exact 2*PI.
    const overRot = tailWhipSpinYaw(0.64, flankSign) * flankSign;
    expect(overRot).toBeGreaterThan(Math.PI * 2 + 0.25);
    expect(tailWhipSpinYaw(0.755, flankSign)).toBeCloseTo(flankSign * Math.PI * 2, 6);
    expect(tailWhipSpinYaw(TAIL_WHIP_PLANT, flankSign)).toBeCloseTo(flankSign * Math.PI * 2, 6);

    // Continuous spin angle across 1ms steps.
    let prev = tailWhipSpinYaw(0, flankSign);
    for (let i = 1; i <= 1240; i++) {
      const cur = tailWhipSpinYaw(i / 1000, flankSign);
      expect(Math.abs(cur - prev)).toBeLessThan(0.08);
      prev = cur;
    }
  }
});

test("TailWhip pose, blur, foley cues, and tangential defender reaction preserve volume and mirror cleanly", () => {
  expect(tailWhipBlur(0.05)).toBe(0);
  expect(tailWhipBlur(TAIL_WHIP_HIT)).toBeGreaterThan(0.9);
  expect(tailWhipBlur(TAIL_WHIP_PLANT)).toBe(0);

  expect(TAIL_WHIP_FOLEY.hit).toBe(TAIL_WHIP_HIT);
  for (let i = 1; i < TAIL_WHIP_STEP_CUES.length; i++) {
    expect(TAIL_WHIP_STEP_CUES[i].time).toBeGreaterThan(TAIL_WHIP_STEP_CUES[i - 1].time);
  }

  // Attacker pose continuity & exact volume preservation.
  for (const flankSign of [-1, 1] as const) {
    const woundPose = tailWhipPose(0.44, flankSign);
    const hitPose = tailWhipPose(TAIL_WHIP_HIT, flankSign);
    expect(woundPose.tailWhipYaw * flankSign).toBeLessThan(-0.7);
    expect(hitPose.tailWhipYaw * flankSign).toBeGreaterThan(0.9);
    expect(hitPose.spinFlare).toBeGreaterThan(0.85);

    let prev = tailWhipPose(0, flankSign);
    for (let i = 1; i <= 1240; i++) {
      const cur = tailWhipPose(i / 1000, flankSign);
      expect(cur.sx * cur.sy * cur.sz).toBeCloseTo(1, 5);
      expect(Math.abs(cur.bPitch - prev.bPitch)).toBeLessThan(0.04);
      expect(Math.abs(cur.bRoll - prev.bRoll)).toBeLessThan(0.05);
      prev = cur;
    }
    expect(prev.bPitch).toBe(0);
    expect(prev.bRoll).toBe(0);
    expect(prev.sx).toBe(1);
    expect(prev.sy).toBe(1);
    expect(prev.sz).toBe(1);
  }

  // Defender whipped sideways in the spin's tangential direction (-flankSign in defender local space).
  const posDef = tailWhipDefender(0.64, 1);
  const negDef = tailWhipDefender(0.64, -1);
  expect(posDef.x).toBeLessThan(-0.22);
  expect(negDef.x).toBeCloseTo(-posDef.x, 6);
  expect(posDef.yaw).toBeLessThan(-0.45);
  expect(negDef.yaw).toBeCloseTo(-posDef.yaw, 6);
  expect(posDef.roll).toBeGreaterThan(0.25);
  expect(negDef.roll).toBeCloseTo(-posDef.roll, 6);
  // Tangential lateral displacement dominates straight-back shove!
  expect(Math.abs(posDef.x)).toBeGreaterThan(Math.abs(posDef.z) * 2);

  // Stumbling lateral catch-step peaks further laterally after initial whip.
  const stumble = tailWhipDefender(0.75, 1);
  expect(Math.abs(stumble.x)).toBeGreaterThan(Math.abs(posDef.x));
  expect(stumble.actionFrontLeg).toBeLessThan(-0.25);

  // Defender is STILL squaring up when attacker plants at TAIL_WHIP_PLANT (1.125s).
  const atPlant = tailWhipDefender(TAIL_WHIP_PLANT, 1);
  expect(Math.abs(atPlant.x)).toBeGreaterThan(0.03);
  expect(Math.abs(atPlant.yaw)).toBeGreaterThan(0.04);

  // Exact neutral mark at TAIL_WHIP_END.
  const end = tailWhipDefender(TAIL_WHIP_END, 1);
  expect(end.x).toBe(0);
  expect(end.y).toBe(0);
  expect(end.z).toBe(0);
  expect(end.pitch).toBe(0);
  expect(end.yaw).toBe(0);
  expect(end.roll).toBe(0);
  expect(end.sx).toBe(1);
  expect(end.sy).toBe(1);
  expect(end.sz).toBe(1);

  let prevDef = tailWhipDefender(0, 1);
  for (let i = 1; i <= 1240; i++) {
    const cur = tailWhipDefender(i / 1000, 1);
    expect(cur.sx * cur.sy * cur.sz).toBeCloseTo(1, 5);
    expect(Math.abs(cur.x - prevDef.x)).toBeLessThan(0.025);
    expect(Math.abs(cur.yaw - prevDef.yaw)).toBeLessThan(0.05);
    prevDef = cur;
  }
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`TailWhip shared clock sampling has zero drift and captures all cues at ${fps} fps`, () => {
    let hit = false;
    const cues = new Set<number>();
    for (let i = 0; i / fps <= TAIL_WHIP_END + 1 / fps; i++) {
      const t = Math.min(TAIL_WHIP_END, i / fps);
      if (t >= TAIL_WHIP_HIT) hit = true;
      for (let c = 0; c < TAIL_WHIP_STEP_CUES.length; c++) {
        if (t >= TAIL_WHIP_STEP_CUES[c].time) cues.add(c);
      }
      const p = tailWhipPose(t, 1);
      const d = tailWhipDefender(t, 1);
      expect(p.sx * p.sy * p.sz).toBeCloseTo(1, 5);
      expect(d.sx * d.sy * d.sz).toBeCloseTo(1, 5);
    }
    expect(hit).toBe(true);
    expect(cues.size).toBe(TAIL_WHIP_STEP_CUES.length);
    expect(tailWhipAdvance(TAIL_WHIP_END, 2.88, 0.85)).toBe(0);
    expect(tailWhipDefender(TAIL_WHIP_END, 1).x).toBe(0);
  });
}
