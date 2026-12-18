import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { TackleRecovery, TACKLE_HIT, TACKLE_END, tackleAdvance } from "../src/monsters/Tackle";

const ground = (x: number, z: number) => x * 0.04 - z * 0.1;
function duel(dir = 1, wall = Infinity) {
  const home = new Vector3(3, ground(3, 4), 4);
  const from = home.clone().add(new Vector3(-dir * 3, 0, -dir * 4));
  const foot = home.clone();
  const steps: string[] = [];
  const track = new TackleRecovery(
    from,
    home,
    foot,
    ground,
    (p) => p.distanceTo(home) > wall,
    (_p, _dir, _strength, kind) => steps.push(kind),
  );
  return { home, foot, steps, track };
}

test("accelerate through contact, plant and return on different beats", () => {
  const advance = (age: number) => tackleAdvance(age, 2.88, 0.8);
  expect(TACKLE_HIT).toBe(0.47);
  expect(TACKLE_END).toBe(1.62);
  expect(advance(0)).toBe(0);
  expect(advance(0.155)).toBeCloseTo(-0.105);
  expect(advance(0.47) - advance(0.37)).toBeGreaterThan(advance(0.37) - advance(0.27));
  expect(advance(0.47)).toBeCloseTo(2.432);
  expect(advance(0.68)).toBeGreaterThan(advance(0.47) + 0.38);
  expect(advance(0.81)).toBeCloseTo(advance(0.69));
  expect(advance(1.07)).toBeLessThan(advance(0.81));
  const { track, home, foot } = duel();
  track.sample(1.07);
  expect(foot.clone().setY(home.y).distanceTo(home)).toBeCloseTo(1.173);
  track.sample(1.53);
  expect(advance(1.53)).toBe(0);
  expect(foot.distanceTo(home)).toBeGreaterThan(0.01);
  track.sample(TACKLE_END);
  expect(foot.equals(home)).toBe(true);
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`sloped terrain, no drift or skipped footfalls at ${fps} fps`, () => {
    for (const dir of [-1, 1]) {
      const { track, home, foot, steps } = duel(dir);
      const mark = home.clone();
      let transitions = 0;
      track.afterReturn(() => {
        expect(foot.equals(mark)).toBe(true);
        transitions++;
      });
      for (let i = 0; i / fps < TACKLE_END; i++) {
        foot.copy(home); // Battle loop re-seats idle actors.
        track.sample(i / fps);
        expect(foot.y).toBeCloseTo(ground(foot.x, foot.z));
        expect((foot.x - home.x) * dir).toBeGreaterThanOrEqual(0);
        if (i / fps <= TACKLE_HIT) expect(foot.equals(mark)).toBe(true);
        expect(transitions).toBe(0);
      }
      track.sample(TACKLE_END + 0.09);
      track.finish();
      track.finish();
      expect(transitions).toBe(1);
      expect(steps).toEqual(["skid", "stride", "stride"]);
      expect(home.equals(mark) && foot.equals(mark)).toBe(true);
    }
  });
}

test("shorten the shove and drive at an obstacle; cancellation drops pending transitions", () => {
  const { track, foot, home } = duel(1, 0.52);
  track.sample(1);
  expect(foot.distanceTo(home)).toBeGreaterThan(0.1);
  expect(foot.distanceTo(home)).toBeLessThanOrEqual(0.52);
  expect(tackleAdvance(0.8, 3, 0.9, track.room)).toBeLessThan(tackleAdvance(0.8, 3, 0.9));
  let called = false;
  track.afterReturn(() => (called = true));
  track.cancel();
  track.finish();
  track.afterReturn(() => (called = true));
  expect(foot.equals(home)).toBe(true);
  expect(called).toBe(false);
});

test("a later UI delay can still hand off after a completed recovery", () => {
  const { track } = duel();
  track.finish();
  let ready = false;
  track.afterReturn(() => (ready = true));
  expect(ready).toBe(true);
});
