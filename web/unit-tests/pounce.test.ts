import { expect, test } from "bun:test";
import {
  POUNCE_END,
  POUNCE_HEAVY_MASS,
  POUNCE_HIT,
  POUNCE_SPRING,
  pounceAdvance,
  pounceBlur,
  pounceDefenderPose,
  pounceExit,
  pounceLift,
  pouncePose,
} from "../src/monsters/Pounce";
import { StrikeRecovery } from "../src/monsters/StrikeRecovery";

test("stalk crouch, ballistic leap, pin crunch, backflip vs heavy back-vault, and 2-step exit", () => {
  expect([POUNCE_HIT, POUNCE_SPRING, POUNCE_END]).toEqual([0.5, 0.59, 1.24]);

  for (const d of [0.1, 1.4, 2.88, 4.2]) {
    for (const size of [0.45, 0.85, 1.5]) {
      const adv = (t: number) => pounceAdvance(t, d, size);
      expect(adv(0)).toBe(0);
      expect(adv(0.14)).toBeCloseTo(-0.15);
      for (let i = 0; i <= 1240; i++) {
        const t = i / 1000;
        expect(adv(t)).toBeLessThanOrEqual(d + 1e-9);
        expect(Math.abs(adv(t) - adv(t + 0.001))).toBeLessThan(0.05);
      }
      expect(adv(1.16)).toBe(0);
      expect(pounceExit(POUNCE_END)).toBe(1);
    }
  }

  // Coiled stalk crouch with tail twitch
  const stalk = pouncePose(0.13, 1.0);
  expect(stalk.coil).toBeGreaterThan(0.9);
  expect(stalk.sy).toBeLessThan(0.78);
  expect(Math.abs(stalk.tailTwitch)).toBeGreaterThan(0.1);

  // Stretched ballistic leap peaking in midair and hitting ground cleanly at POUNCE_HIT
  expect(pounceLift(0.34, 1.0)).toBeGreaterThan(0.7);
  expect(pouncePose(0.35, 1.0).sz).toBeGreaterThan(1.15);
  expect(pounceLift(POUNCE_HIT, 1.0)).toBeCloseTo(0, 6);

  // Heavy pinning crunch compresses attacker on contact
  expect(pouncePose(0.52, 1.0).sy).toBeLessThan(0.76);
  expect(pouncePose(0.52, 1.0).ramCrunch).toBeGreaterThan(0.9);

  // Agile species (mass <= 1.8) does acrobatic backflip; heavy species (> 1.8) does weighty back-vault
  const agileMid = pouncePose(0.76, 1.0);
  const heavyMid = pouncePose(0.76, POUNCE_HEAVY_MASS + 0.5);
  expect(agileMid.isBackflip).toBe(true);
  expect(agileMid.pitch).toBeLessThan(-2.5);
  expect(agileMid.slamTuck).toBeGreaterThan(0.9);
  expect(heavyMid.isBackflip).toBe(false);
  expect(heavyMid.pitch).toBeGreaterThan(-0.6);
  expect(heavyMid.recoilPose).toBeGreaterThan(0.9);
  expect(pounceLift(0.76, 1.0)).toBeGreaterThan(pounceLift(0.76, POUNCE_HEAVY_MASS + 0.5));

  // Athletic crouched landing squash before 2 short steps back to exact mark
  expect(pouncePose(0.95, 1.0).sy).toBeLessThan(0.84);
  expect(pounceExit(0.98)).toBe(0);
  expect(pounceExit(1.16)).toBe(1);

  // Smooth 1ms pitch & lift continuity for both agile (mod 2*PI) and heavy species
  for (const mass of [1.0, 2.4]) {
    let prevLift = pounceLift(0, mass);
    let prevPitch = pouncePose(0, mass).pitch;
    for (let i = 1; i <= 1240; i++) {
      const t = i / 1000;
      const lift = pounceLift(t, mass);
      const pitch = pouncePose(t, mass).pitch;
      expect(Math.abs(lift - prevLift)).toBeLessThan(0.05);
      const dPitch = Math.abs(Math.atan2(Math.sin(pitch - prevPitch), Math.cos(pitch - prevPitch)));
      expect(dPitch).toBeLessThan(0.08);
      prevLift = lift;
      prevPitch = pitch;
    }
  }
});

test("defender pins downward, gets pushed back on spring-off, and settles after attacker", () => {
  const pre = pounceDefenderPose(POUNCE_HIT - 0.001);
  expect([pre.x, pre.y, pre.z, pre.pitch, pre.sy]).toEqual([0, 0, 0, 0, 1]);

  // Compressed down and slightly forward under the pinning crunch
  const pinned = pounceDefenderPose(0.54);
  expect(pinned.sy).toBeLessThan(0.72);
  expect(pinned.z).toBeGreaterThan(0.03);
  expect(pinned.pitch).toBeGreaterThan(0.25);

  // Pushed backward as attacker kicks off at POUNCE_SPRING
  const kicked = pounceDefenderPose(0.74);
  expect(kicked.z).toBeLessThan(-0.2);
  expect(kicked.pitch).toBeLessThan(-0.2);

  // Still finishing braced recovery right when attacker finishes its 2 steps at 1.16s
  const trailing = pounceDefenderPose(1.16);
  expect(Math.abs(trailing.pitch) + Math.abs(trailing.z) + Math.abs(trailing.sy - 1)).toBeGreaterThan(
    0.001,
  );

  // Exact neutral 0 mark at POUNCE_END
  const end = pounceDefenderPose(POUNCE_END);
  expect([end.x, end.y, end.z, end.pitch, end.yaw, end.roll, end.sy]).toEqual([0, 0, 0, 0, 0, 0, 1]);
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`volume preservation, blur bounds and zero drift across ${fps} fps`, () => {
    for (const mass of [0.9, 2.4]) {
      for (let i = 0; i / fps <= POUNCE_END; i++) {
        const t = i / fps;
        const p = pouncePose(t, mass);
        expect(p.sx * p.sy * p.sz).toBeCloseTo(1, 2);
        const d = pounceDefenderPose(t);
        expect(d.sx * d.sy * d.sz).toBeCloseTo(1, 2);
        expect(d.y).toBe(0);
        const b = pounceBlur(t);
        expect(b.strength).toBeGreaterThanOrEqual(0);
        expect(b.strength).toBeLessThanOrEqual(1);
      }
      expect(pounceAdvance(POUNCE_END, 3, 0.8)).toBe(0);
      expect(pounceLift(POUNCE_END, mass)).toBe(0);
    }
  });
}

test("motion blur tracks forward leap dive and backward kick-off, and cancellation drops handoff", () => {
  const diveBlur = pounceBlur(0.45);
  expect(diveBlur.strength).toBeGreaterThan(0.5);
  expect(diveBlur.dirX).toBeGreaterThan(0.5);
  expect(diveBlur.dirY).toBeLessThan(-0.3);

  const springBlur = pounceBlur(0.7);
  expect(springBlur.strength).toBeGreaterThan(0.25);
  expect(springBlur.dirX).toBeLessThan(-0.4);
  expect(pounceBlur(0).strength).toBe(0);
  expect(pounceBlur(POUNCE_END).strength).toBe(0);

  const recovery = new StrikeRecovery();
  let fired = false;
  recovery.afterReturn(() => (fired = true));
  recovery.cancel();
  recovery.finish();
  expect(fired).toBe(false);
});
