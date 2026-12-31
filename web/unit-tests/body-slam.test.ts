import { expect, test } from "bun:test";
import { Vector3 } from "three";
import {
  BODY_SLAM_END,
  BODY_SLAM_HIT,
  BODY_SLAM_SHOVE,
  BodySlamRecovery,
  bodySlamAdvance,
  bodySlamBlur,
  bodySlamDefenderPose,
  bodySlamExit,
  bodySlamLift,
  bodySlamPose,
} from "../src/monsters/BodySlam";

const ground = (x: number, z: number) => x * 0.04 - z * 0.1;

function duel(dir = 1, wall = Infinity) {
  const home = new Vector3(3, ground(3, 4), 4);
  const from = home.clone().add(new Vector3(-dir * 3, 0, -dir * 4));
  const foot = home.clone();
  const steps: string[] = [];
  const track = new BodySlamRecovery(
    from,
    home,
    foot,
    ground,
    (p) => p.distanceTo(home) > wall,
    (_p, _dir, _strength, kind) => steps.push(kind),
  );
  return { home, foot, steps, track };
}

test("crouch coil, vault with apex hang-time, gravity drop, pancake squash and 4-step return", () => {
  expect(BODY_SLAM_HIT).toBe(0.68);
  expect(BODY_SLAM_END).toBe(1.72);

  const adv = (t: number) => bodySlamAdvance(t, 3.0, 0.85);
  expect(adv(0)).toBe(0);
  expect(adv(0.17)).toBeCloseTo(-0.13);
  // Accelerating approach before vault
  expect(adv(0.37) - adv(0.27)).toBeGreaterThan(adv(0.27) - adv(0.17));

  // High athletic vault with authentic apex hang-time plateau (0.50s..0.58s)
  expect(bodySlamLift(0.5)).toBeGreaterThan(1.15);
  expect(bodySlamLift(0.54)).toBeGreaterThan(1.18);
  expect(bodySlamLift(0.58)).toBeCloseTo(1.18, 2);

  // Gravity-accelerated meteoric drop (u^2.35): second half drops much faster than first half
  const dropFirstHalf = bodySlamLift(0.58) - bodySlamLift(0.63);
  const dropSecondHalf = bodySlamLift(0.63) - bodySlamLift(BODY_SLAM_HIT);
  expect(dropSecondHalf).toBeGreaterThan(dropFirstHalf * 2.5);
  expect(bodySlamLift(BODY_SLAM_HIT)).toBeCloseTo(0, 6);

  // Massive volume-preserving pancake squash at impact (sy ~ 0.62, sx/sz ~ 1.27)
  const hitPose = bodySlamPose(BODY_SLAM_HIT);
  expect(hitPose.sy).toBeCloseTo(0.62, 2);
  expect(hitPose.sx).toBeCloseTo(1.27, 2);
  expect(hitPose.sz).toBeCloseTo(1.27, 2);
  expect(hitPose.sx * hitPose.sy * hitPose.sz).toBeCloseTo(1, 2);

  // Launch stretch precedes tucked apex hang
  expect(bodySlamPose(0.43).sy).toBeGreaterThan(1.12);
  expect(bodySlamPose(0.525).slamTuck).toBeGreaterThan(0.8);

  // Weighty push-up rebound hop after crater hold
  expect(bodySlamLift(0.82)).toBeGreaterThan(0.08);

  // Attacker returns on an earlier beat than defender finishes
  const { track, home, foot } = duel();
  expect(bodySlamExit(0.94)).toBe(0);
  expect(bodySlamExit(1.59)).toBe(1);
  expect(adv(1.59)).toBe(0);
  track.sample(1.15);
  expect(foot.clone().setY(home.y).distanceTo(home)).toBeCloseTo(BODY_SLAM_SHOVE, 2);
  track.sample(1.59);
  expect(foot.distanceTo(home)).toBeGreaterThan(0.01);
  track.sample(BODY_SLAM_END);
  expect(foot.equals(home)).toBe(true);
});

test("volume-preserving squash/stretch, smooth 1ms continuity, defender crush/bounce/sway and downward drop blur", () => {
  let prevAdv = bodySlamAdvance(0, 3.0, 0.85);
  let prevLift = bodySlamLift(0, false);
  let prevOwlLift = bodySlamLift(0, true);
  for (let i = 0; i <= 1720; i++) {
    const t = i / 1000;
    const adv = bodySlamAdvance(t, 3.0, 0.85);
    const lift = bodySlamLift(t, false);
    const owlLift = bodySlamLift(t, true);
    expect(Math.abs(adv - prevAdv)).toBeLessThan(0.05);
    expect(Math.abs(lift - prevLift)).toBeLessThan(0.05);
    expect(Math.abs(owlLift - prevOwlLift)).toBeLessThan(0.05);
    prevAdv = adv;
    prevLift = lift;
    prevOwlLift = owlLift;
    if (i % 4 === 0) {
      const p = bodySlamPose(t);
      expect(p.sx * p.sy * p.sz).toBeCloseTo(1, 2);
      const d = bodySlamDefenderPose(t, 1);
      expect(d.sx * d.sy * d.sz).toBeCloseTo(1, 2);
      expect(d.y).toBeGreaterThanOrEqual(0);
      const b = bodySlamBlur(t);
      expect(b.strength).toBeGreaterThanOrEqual(0);
      expect(b.strength).toBeLessThanOrEqual(1);
    }
  }

  // Defender stays neutral before impact and returns to exact neutral at BODY_SLAM_END
  const pre = bodySlamDefenderPose(BODY_SLAM_HIT - 0.001, 1);
  expect([pre.x, pre.y, pre.z, pre.pitch, pre.sy]).toEqual([0, 0, 0, 0, 1]);
  const crush = bodySlamDefenderPose(BODY_SLAM_HIT + 0.04, 1);
  expect(crush.sy).toBeLessThan(0.72);
  expect(crush.sx).toBeGreaterThan(1.18);
  const bounce = bodySlamDefenderPose(BODY_SLAM_HIT + 0.18, 1);
  expect(bounce.y).toBeGreaterThan(0.1);
  expect(bounce.pitch).toBeLessThan(-0.3);
  const end = bodySlamDefenderPose(BODY_SLAM_END, 1);
  expect([end.x, end.y, end.z, end.pitch, end.roll, end.sy]).toEqual([0, 0, 0, 0, 0, 1]);

  // Downward motion blur peaks during meteoric drop and clears by end
  const dropBlur = bodySlamBlur(0.65);
  expect(dropBlur.strength).toBeGreaterThan(0.65);
  expect(dropBlur.dirY).toBeLessThan(-0.7);
  expect(bodySlamBlur(0).strength).toBe(0);
  expect(bodySlamBlur(BODY_SLAM_END).strength).toBe(0);
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`sloped terrain, hitstop stability and footfall cues at ${fps} fps`, () => {
    for (const dir of [-1, 1]) {
      const { track, home, foot, steps } = duel(dir);
      const mark = home.clone();
      let transitions = 0;
      track.afterReturn(() => {
        expect(foot.equals(mark)).toBe(true);
        transitions++;
      });
      for (let i = 0; i / fps < BODY_SLAM_END; i++) {
        const t = i / fps;
        foot.copy(home);
        track.sample(t);
        expect(foot.y).toBeCloseTo(ground(foot.x, foot.z));
        expect((foot.x - home.x) * dir).toBeGreaterThanOrEqual(0);
        if (t <= BODY_SLAM_HIT) expect(foot.equals(mark)).toBe(true);
        expect(transitions).toBe(0);
        // Simulate hitstop freeze right after impact: repeating same t must not drift or double-fire dust.
        if (Math.abs(t - (BODY_SLAM_HIT + 0.08)) < 1 / fps) {
          const snap = foot.clone();
          const count = steps.length;
          track.sample(t);
          expect(foot.equals(snap)).toBe(true);
          expect(track.speed).toBe(0);
          expect(steps.length).toBe(count);
        }
      }
      track.sample(BODY_SLAM_END + 0.08);
      track.finish();
      track.finish();
      expect(transitions).toBe(1);
      expect(steps).toEqual(["skid", "stride", "stride", "stride"]);
      expect(home.equals(mark) && foot.equals(mark)).toBe(true);
    }
  });
}

test("obstacle clearance shortens shove & drive; cancellation drops pending transitions", () => {
  const { track, foot, home } = duel(1, 0.44);
  expect(track.room).toBeGreaterThan(0);
  expect(track.room).toBeLessThan(1);
  track.sample(1.1);
  expect(foot.distanceTo(home)).toBeGreaterThan(0.1);
  expect(foot.distanceTo(home)).toBeLessThanOrEqual(0.44);
  expect(bodySlamAdvance(0.84, 3, 0.85, track.room)).toBeLessThan(
    bodySlamAdvance(0.84, 3, 0.85, 1),
  );

  let called = false;
  track.afterReturn(() => (called = true));
  track.cancel();
  track.finish();
  track.afterReturn(() => (called = true));
  expect(foot.equals(home)).toBe(true);
  expect(track.speed).toBe(0);
  expect(called).toBe(false);
});

test("late UI handoff fires after finish and coincident actors never produce NaN", () => {
  const { track } = duel();
  track.finish();
  let ready = false;
  track.afterReturn(() => (ready = true));
  expect(ready).toBe(true);

  const same = new Vector3(2, ground(2, 2), 2);
  const foot = same.clone();
  const safe = new BodySlamRecovery(same, same, foot, ground, () => false, () => {});
  safe.sample(1.1);
  expect(Number.isFinite(foot.x) && Number.isFinite(foot.y) && Number.isFinite(foot.z)).toBe(true);
});
