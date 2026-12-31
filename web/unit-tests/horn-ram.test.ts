import { expect, test } from "bun:test";
import { Vector3 } from "three";
import {
  HORN_RAM_END,
  HORN_RAM_HIT,
  HORN_RAM_SCRAPE_1,
  HORN_RAM_SCRAPE_2,
  HORN_RAM_SHOVE,
  HornRamRecovery,
  hornRamAdvance,
  hornRamBlur,
  hornRamDefenderPose,
  hornRamExit,
  hornRamLift,
  hornRamPose,
} from "../src/monsters/HornRam";

const ground = (x: number, z: number) => x * 0.04 - z * 0.1;

function duel(dir = 1, wall = Infinity) {
  const home = new Vector3(3, ground(3, 4), 4);
  const from = home.clone().add(new Vector3(-dir * 3, 0, -dir * 4));
  const foot = home.clone();
  const steps: string[] = [];
  const track = new HornRamRecovery(
    from,
    home,
    foot,
    ground,
    (p) => p.distanceTo(home) > wall,
    (_p, _dir, _strength, kind) => steps.push(kind),
  );
  return { home, foot, steps, track };
}

test("double paw-scrape telegraph, nonlinear u^1.65 charge, upward gore flick and 3-step return", () => {
  expect(HORN_RAM_HIT).toBe(0.62);
  expect(HORN_RAM_END).toBe(1.6);

  const adv = (t: number) => hornRamAdvance(t, 3.0, 0.85);
  expect(adv(0)).toBe(0);
  // Planted weight shift back onto haunches during double dirt-scrape telegraph
  expect(adv(0.1)).toBeCloseTo(-0.16);
  expect(adv(0.28)).toBeCloseTo(-0.16);

  // Two uneven dirt scrapes with a clear pause between them and head locked low
  const s1 = hornRamPose(HORN_RAM_SCRAPE_1);
  const gap = hornRamPose(0.158);
  const s2 = hornRamPose(HORN_RAM_SCRAPE_2);
  expect(s1.scrapePawR).toBeGreaterThan(0.8);
  expect(gap.scrapePawR).toBeLessThan(0.05);
  expect(s2.scrapePawR).toBeGreaterThan(s1.scrapePawR);
  expect(s1.headPitch).toBeGreaterThan(0.45);

  // Thundering nonlinear charge (u^1.65): final third covers far more ground than first third
  const third1 = adv(0.39) - adv(0.28);
  const third3 = adv(HORN_RAM_HIT) - adv(0.51);
  expect(third3).toBeGreaterThan(third1 * 2.2);

  // Explosive upward horn-gore flick across HORN_RAM_HIT: head snaps from deeply low to deeply high
  expect(hornRamPose(0.55).headPitch).toBeGreaterThan(0.45);
  expect(hornRamPose(0.65).headPitch).toBeLessThan(-0.45);
  expect(hornRamPose(0.65).pitch).toBeLessThan(-0.25);
  expect(hornRamLift(0.655)).toBeGreaterThan(0.05);

  // Drives through contact, then proud 3-step return finishes before defender settles
  expect(adv(0.79)).toBeGreaterThan(adv(HORN_RAM_HIT) + 0.34);
  expect(hornRamExit(0.9)).toBe(0);
  expect(hornRamExit(1.46)).toBe(1);
  expect(adv(1.46)).toBe(0);

  const { track, home, foot } = duel();
  track.sample(1.06);
  expect(foot.clone().setY(home.y).distanceTo(home)).toBeCloseTo(HORN_RAM_SHOVE, 2);
  track.sample(1.46);
  expect(foot.distanceTo(home)).toBeGreaterThan(0.01);
  track.sample(HORN_RAM_END);
  expect(foot.equals(home)).toBe(true);
});

test("volume-preserving poses, smooth 1ms continuity, defender upward chin-lift & heel-lift launch, and motion blur", () => {
  let prevAdv = hornRamAdvance(0, 3.0, 0.85);
  let prevLift = hornRamLift(0, false);
  let prevOwlLift = hornRamLift(0, true);
  for (let i = 0; i <= 1600; i++) {
    const t = i / 1000;
    const adv = hornRamAdvance(t, 3.0, 0.85);
    const lift = hornRamLift(t, false);
    const owlLift = hornRamLift(t, true);
    expect(Math.abs(adv - prevAdv)).toBeLessThan(0.05);
    expect(Math.abs(lift - prevLift)).toBeLessThan(0.05);
    expect(Math.abs(owlLift - prevOwlLift)).toBeLessThan(0.05);
    prevAdv = adv;
    prevLift = lift;
    prevOwlLift = owlLift;
    if (i % 4 === 0) {
      const p = hornRamPose(t);
      expect(p.sx * p.sy * p.sz).toBeCloseTo(1, 2);
      const d = hornRamDefenderPose(t, 1);
      expect(d.sx * d.sy * d.sz).toBeCloseTo(1, 2);
      expect(d.y).toBeGreaterThanOrEqual(0);
      const b = hornRamBlur(t);
      expect(b.strength).toBeGreaterThanOrEqual(0);
      expect(b.strength).toBeLessThanOrEqual(1);
    }
  }

  // Defender stays neutral before impact
  const pre = hornRamDefenderPose(HORN_RAM_HIT - 0.001, 1);
  expect([pre.x, pre.y, pre.z, pre.pitch, pre.headPitch, pre.sy]).toEqual([0, 0, 0, 0, 0, 1]);

  // Upward chin-lift + brief heel-lift launch (y > 0) + backward torso pitch on gore flick
  const launched = hornRamDefenderPose(HORN_RAM_HIT + 0.09, 1);
  expect(launched.y).toBeGreaterThan(0.18);
  expect(launched.headPitch).toBeLessThan(-0.5);
  expect(launched.pitch).toBeLessThan(-0.4);

  // Touchdown catch-step lands back at y=0 with forward counterbalance pitch
  const catchStep = hornRamDefenderPose(HORN_RAM_HIT + 0.3, 1);
  expect(catchStep.y).toBeCloseTo(0, 4);
  expect(catchStep.pitch).toBeGreaterThan(0.18);

  // Exact neutral mark at HORN_RAM_END
  const end = hornRamDefenderPose(HORN_RAM_END, 1);
  expect([end.x, end.y, end.z, end.pitch, end.headPitch, end.sy]).toEqual([0, 0, 0, 0, 0, 1]);

  // Blur surges horizontally on charge and tilts upward on gore flick
  expect(hornRamBlur(0.58).dirX).toBeGreaterThan(0.7);
  expect(hornRamBlur(0.635).dirY).toBeGreaterThan(0.6);
  expect(hornRamBlur(0).strength).toBe(0);
  expect(hornRamBlur(HORN_RAM_END).strength).toBe(0);
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`sloped terrain, hitstop safety and dust footfalls at ${fps} fps`, () => {
    for (const dir of [-1, 1]) {
      const { track, home, foot, steps } = duel(dir);
      const mark = home.clone();
      let transitions = 0;
      track.afterReturn(() => {
        expect(foot.equals(mark)).toBe(true);
        transitions++;
      });
      for (let i = 0; i / fps < HORN_RAM_END; i++) {
        const t = i / fps;
        foot.copy(home);
        track.sample(t);
        expect(foot.y).toBeCloseTo(ground(foot.x, foot.z));
        expect((foot.x - home.x) * dir).toBeGreaterThanOrEqual(0);
        if (t <= HORN_RAM_HIT) expect(foot.equals(mark)).toBe(true);
        expect(transitions).toBe(0);
      }
      track.sample(HORN_RAM_END + 0.08);
      track.finish();
      track.finish();
      expect(transitions).toBe(1);
      expect(steps).toEqual(["skid", "stride", "stride"]);
      expect(home.equals(mark) && foot.equals(mark)).toBe(true);
    }
  });
}

test("obstacle clearance limits shove & drive; cancellation restores mark and drops transitions", () => {
  const { track, foot, home } = duel(1, 0.5);
  expect(track.room).toBeGreaterThan(0);
  expect(track.room).toBeLessThan(1);
  track.sample(1.06);
  expect(foot.distanceTo(home)).toBeGreaterThan(0.1);
  expect(foot.distanceTo(home)).toBeLessThanOrEqual(0.5);
  expect(hornRamAdvance(0.79, 3, 0.85, track.room)).toBeLessThan(
    hornRamAdvance(0.79, 3, 0.85, 1),
  );

  let fired = false;
  track.afterReturn(() => (fired = true));
  track.cancel();
  track.finish();
  track.afterReturn(() => (fired = true));
  expect(foot.equals(home)).toBe(true);
  expect(track.speed).toBe(0);
  expect(fired).toBe(false);
});

test("late UI handoff fires after completed HornRamRecovery", () => {
  const { track } = duel();
  track.finish();
  let ready = false;
  track.afterReturn(() => (ready = true));
  expect(ready).toBe(true);
});
