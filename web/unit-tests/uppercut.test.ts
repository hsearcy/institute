import { expect, test } from "bun:test";
import {
  UPPERCUT_DIP,
  UPPERCUT_END,
  UPPERCUT_HIT,
  uppercutAdvance,
  uppercutBlur,
  uppercutDefenderPose,
  uppercutExit,
  uppercutLift,
  uppercutPose,
} from "../src/monsters/Uppercut";
import { StrikeRecovery } from "../src/monsters/StrikeRecovery";

test("boxer close, deep dip-cock pause, skyward rising uppercut, touchdown squash and 3-step exit", () => {
  expect([UPPERCUT_DIP, UPPERCUT_HIT, UPPERCUT_END]).toEqual([0.42, 0.54, 1.24]);

  for (const d of [0.1, 1.5, 2.88, 4.2]) {
    for (const size of [0.45, 0.85, 1.5]) {
      const adv = (t: number) => uppercutAdvance(t, d, size);
      expect(adv(0)).toBe(0);
      expect(adv(0.11)).toBeCloseTo(-0.09);
      for (let i = 0; i <= 1240; i++) {
        const t = i / 1000;
        expect(adv(t)).toBeLessThanOrEqual(d + 1e-9);
        expect(Math.abs(adv(t) - adv(t + 0.001))).toBeLessThan(0.045);
      }
      expect(adv(1.15)).toBe(0);
      expect(uppercutExit(UPPERCUT_END)).toBe(1);
    }
  }

  // Deep dip & right-shoulder wind-up with uneven anticipation pause (0.415..0.47s)
  const dipStart = uppercutPose(UPPERCUT_DIP);
  const dipHold = uppercutPose(0.465);
  expect(dipStart.upperCockR).toBeGreaterThan(0.95);
  expect(dipHold.upperCockR).toBeGreaterThan(0.95);
  expect(dipStart.sy).toBeLessThan(0.74);
  expect(dipStart.yaw).toBeLessThan(-0.55);

  // Explosive skyward rising blow at UPPERCUT_HIT with vertical stretch + slight airborne follow-through
  const hit = uppercutPose(UPPERCUT_HIT);
  expect(hit.sy).toBeGreaterThan(1.18);
  expect(hit.pitch).toBeLessThan(-0.35);
  expect(hit.yaw).toBeGreaterThan(0.55);
  expect(hit.upperDriveR).toBeGreaterThan(0.9);
  expect(uppercutLift(0.575)).toBeGreaterThan(0.32);

  // Athletic touchdown squash before crisp 3-step boxed-out return
  expect(uppercutLift(0.72)).toBe(0);
  expect(uppercutPose(0.74).sy).toBeLessThan(0.86);
  expect(uppercutPose(0.74).landBounce).toBeGreaterThan(0.6);
  expect(uppercutExit(0.81)).toBe(0);
  expect(uppercutExit(1.15)).toBe(1);

  // Smooth 1ms lift continuity for grounded & owl rigs
  let prevLift = uppercutLift(0, false);
  let prevOwlLift = uppercutLift(0, true);
  for (let i = 1; i <= 1240; i++) {
    const t = i / 1000;
    const lift = uppercutLift(t, false);
    const owlLift = uppercutLift(t, true);
    expect(Math.abs(lift - prevLift)).toBeLessThan(0.05);
    expect(Math.abs(owlLift - prevOwlLift)).toBeLessThan(0.05);
    prevLift = lift;
    prevOwlLift = owlLift;
  }
});

test("defender gets violent upward chin-snap, brief airborne pop, catch-step and settles after attacker", () => {
  const pre = uppercutDefenderPose(UPPERCUT_HIT - 0.001);
  expect([pre.x, pre.y, pre.z, pre.pitch, pre.headPitch, pre.sy]).toEqual([0, 0, 0, 0, 0, 1]);

  // Violent chin-snap upward + airborne pop (y > 0) + backward tilt
  const pop = uppercutDefenderPose(UPPERCUT_HIT + 0.1);
  expect(pop.headPitch).toBeLessThan(-0.6);
  expect(pop.y).toBeGreaterThan(0.24);
  expect(pop.pitch).toBeLessThan(-0.45);
  expect(pop.z).toBeLessThan(-0.25);

  // Stumbling landing catch-step returns feet to ground with side catch-step & touchdown squash
  const catchStep = uppercutDefenderPose(UPPERCUT_HIT + 0.355);
  expect(catchStep.y).toBe(0);
  expect(catchStep.x).toBeGreaterThan(0.08);
  expect(catchStep.sy).toBeLessThan(0.88);
  expect(catchStep.pitch).toBeGreaterThan(0.18);

  // Still squaring up right when attacker plants at 1.15s, then exact neutral at UPPERCUT_END
  const trailing = uppercutDefenderPose(1.15);
  expect(Math.abs(trailing.pitch) + Math.abs(trailing.x) + Math.abs(trailing.yaw)).toBeGreaterThan(
    0.005,
  );
  const end = uppercutDefenderPose(UPPERCUT_END);
  expect([end.x, end.y, end.z, end.pitch, end.yaw, end.roll, end.headPitch, end.sy]).toEqual([
    0, 0, 0, 0, 0, 0, 0, 1,
  ]);
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`volume preservation, upward blur and zero drift across ${fps} fps`, () => {
    for (let i = 0; i / fps <= UPPERCUT_END; i++) {
      const t = i / fps;
      const p = uppercutPose(t);
      expect(p.sx * p.sy * p.sz).toBeCloseTo(1, 2);
      const d = uppercutDefenderPose(t);
      expect(d.sx * d.sy * d.sz).toBeCloseTo(1, 2);
      expect(d.y).toBeGreaterThanOrEqual(0);
      const b = uppercutBlur(t);
      expect(b.strength).toBeGreaterThanOrEqual(0);
      expect(b.strength).toBeLessThanOrEqual(1);
    }
    expect(uppercutAdvance(UPPERCUT_END, 3, 0.8)).toBe(0);
    expect(uppercutLift(UPPERCUT_END)).toBe(0);
  });
}

test("upward motion blur peaks during rising blow and cancellation drops handoff", () => {
  const riseBlur = uppercutBlur(0.535);
  expect(riseBlur.strength).toBeGreaterThan(0.75);
  expect(riseBlur.dirY).toBeGreaterThan(0.85);
  expect(uppercutBlur(0).strength).toBe(0);
  expect(uppercutBlur(UPPERCUT_END).strength).toBe(0);

  const recovery = new StrikeRecovery();
  let fired = false;
  recovery.afterReturn(() => (fired = true));
  recovery.cancel();
  recovery.finish();
  expect(fired).toBe(false);
});
