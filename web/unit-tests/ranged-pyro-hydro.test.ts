import { expect, test } from "bun:test";
import {
  BUBBLE_PROFILE,
  FIREBALL_PROFILE,
  FIREBURST_PROFILE,
  LEAFSTORM_PROFILE,
  RANGED_PYRO_HYDRO_PROFILES,
  VINES_PROFILE,
  WAVE_PROFILE,
  type PyroHydroSpellKind,
} from "../src/monsters/RangedPyroHydro";
import {
  RangedStrike,
  neutralRangedCasterPose,
  neutralRangedDefenderPose,
  type RangedCasterPose,
  type RangedDefenderPose,
  type RangedSpellProfile,
} from "../src/monsters/RangedStrike";

const SPELL_KEYS: readonly PyroHydroSpellKind[] = [
  "fireball",
  "fireburst",
  "bubble",
  "wave",
  "vines",
  "leafstorm",
];

const FPS_RATES = [8, 15, 30, 60, 144] as const;

function expectExactNeutralCaster(pose: RangedCasterPose) {
  expect(pose).toEqual(neutralRangedCasterPose());
}

function expectExactNeutralDefender(pose: RangedDefenderPose) {
  expect(pose).toEqual(neutralRangedDefenderPose());
}

function expectFinitePose(pose: RangedCasterPose | RangedDefenderPose) {
  for (const val of Object.values(pose)) {
    expect(Number.isFinite(val)).toBe(true);
  }
}

function samplePeak<T>(
  profile: RangedSpellProfile,
  start: number,
  end: number,
  selector: (t: number) => number,
  step = 0.005,
): { max: number; min: number; atMax: number; atMin: number } {
  let max = -Infinity;
  let min = Infinity;
  let atMax = start;
  let atMin = start;
  const hi = Math.min(end, profile.end);
  for (let t = start; t <= hi + 1e-9; t += step) {
    const v = selector(Math.min(hi, t));
    if (v > max) {
      max = v;
      atMax = t;
    }
    if (v < min) {
      min = v;
      atMin = t;
    }
  }
  return { max, min, atMax, atMin };
}

test("registry exports all 6 Fire, Water & Nature profiles matching individual exports and 0.56s VFX travel", () => {
  expect(Object.keys(RANGED_PYRO_HYDRO_PROFILES).sort()).toEqual([...SPELL_KEYS].sort());
  expect(RANGED_PYRO_HYDRO_PROFILES.fireball).toBe(FIREBALL_PROFILE);
  expect(RANGED_PYRO_HYDRO_PROFILES.fireburst).toBe(FIREBURST_PROFILE);
  expect(RANGED_PYRO_HYDRO_PROFILES.bubble).toBe(BUBBLE_PROFILE);
  expect(RANGED_PYRO_HYDRO_PROFILES.wave).toBe(WAVE_PROFILE);
  expect(RANGED_PYRO_HYDRO_PROFILES.vines).toBe(VINES_PROFILE);
  expect(RANGED_PYRO_HYDRO_PROFILES.leafstorm).toBe(LEAFSTORM_PROFILE);

  for (const key of SPELL_KEYS) {
    const p = RANGED_PYRO_HYDRO_PROFILES[key];
    expect(p.kind).toBe(key);
    // Impact matches ElementalVfx `const hit = 0.56` after releaseAt
    expect(p.impactAt - p.releaseAt).toBeCloseTo(0.56, 6);
    // Caster finishes recovery strictly BEFORE defender finishes settling
    expect(p.releaseAt).toBeGreaterThan(0.2);
    expect(p.impactAt).toBeGreaterThan(p.releaseAt);
    expect(p.casterEnd).toBeGreaterThan(p.impactAt);
    expect(p.end).toBeGreaterThan(p.casterEnd + 0.15);

    if (p.subBeats) {
      for (let i = 0; i < p.subBeats.length; i++) {
        expect(p.subBeats[i]).toBeGreaterThan(p.releaseAt);
        expect(p.subBeats[i]).toBeLessThan(p.impactAt);
        if (i > 0) expect(p.subBeats[i]).toBeGreaterThan(p.subBeats[i - 1]);
      }
    }
  }
});

test("all 6 spells satisfy exact volume conservation, 1ms continuity, y >= 0, exact neutral marks, bounded blur, and ordered cues", () => {
  for (const key of SPELL_KEYS) {
    const p = RANGED_PYRO_HYDRO_PROFILES[key];
    const firstDefBeat = p.subBeats?.[0] ?? p.impactAt;

    // Boundary & invalid inputs return exact neutral marks
    expectExactNeutralCaster(p.casterPose(0));
    expectExactNeutralCaster(p.casterPose(-0.1));
    expectExactNeutralCaster(p.casterPose(p.casterEnd));
    expectExactNeutralCaster(p.casterPose(p.end));
    expectExactNeutralCaster(p.casterPose(Number.NaN));

    expectExactNeutralDefender(p.defenderPose(0));
    expectExactNeutralDefender(p.defenderPose(firstDefBeat));
    expectExactNeutralDefender(p.defenderPose(p.end));
    expectExactNeutralDefender(p.defenderPose(p.end + 0.25));
    expectExactNeutralDefender(p.defenderPose(Number.NaN));

    expect(p.blur(0).strength).toBe(0);
    expect(p.blur(p.end).strength).toBe(0);
    expect(p.blur(Number.NaN).strength).toBe(0);
    // Blur stays 0 during early anticipation and late recovery settle
    expect(p.blur(0.05).strength).toBe(0);
    expect(p.blur(p.end - 0.05).strength).toBe(0);

    let prevC = p.casterPose(0);
    let prevD = p.defenderPose(0);
    let maxBlur = 0;

    const steps = Math.ceil(p.end * 1000);
    for (let i = 0; i <= steps; i++) {
      const t = i / 1000;
      const c = p.casterPose(t);
      const d = p.defenderPose(t);
      const b = p.blur(t);

      expectFinitePose(c);
      expectFinitePose(d);
      expect(Number.isFinite(b.strength) && Number.isFinite(b.dirX) && Number.isFinite(b.dirY) && Number.isFinite(b.radial)).toBe(true);

      // Exact volume conservation within 1e-5 of 1.0 on BOTH caster and defender
      expect(Math.abs(c.sx * c.sy * c.sz - 1)).toBeLessThan(1e-5);
      expect(Math.abs(d.sx * d.sy * d.sz - 1)).toBeLessThan(1e-5);

      // Grounded: never sink below terrain (y >= 0) and landBounce in [0, 1]
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(d.y).toBeGreaterThanOrEqual(0);
      expect(c.landBounce).toBeGreaterThanOrEqual(0);
      expect(c.landBounce).toBeLessThanOrEqual(1);
      expect(d.landBounce).toBeGreaterThanOrEqual(0);
      expect(d.landBounce).toBeLessThanOrEqual(1);

      // Bounded motion blur (<= 0.65)
      expect(b.strength).toBeGreaterThanOrEqual(0);
      expect(b.strength).toBeLessThanOrEqual(0.65);
      expect(b.dirX).toBeGreaterThanOrEqual(-1);
      expect(b.dirX).toBeLessThanOrEqual(1);
      expect(b.dirY).toBeGreaterThanOrEqual(-1);
      expect(b.dirY).toBeLessThanOrEqual(1);
      expect(b.radial).toBeGreaterThanOrEqual(0);
      expect(b.radial).toBeLessThanOrEqual(1);
      if (b.strength > maxBlur) maxBlur = b.strength;

      // Defender stays neutral prior to first reaction beat
      if (t <= firstDefBeat) {
        expectExactNeutralDefender(d);
      }

      // Smooth 1ms continuity: no teleports in position, rotation, or scale
      if (i > 0) {
        expect(Math.hypot(c.x - prevC.x, c.y - prevC.y, c.z - prevC.z)).toBeLessThan(0.025);
        expect(Math.abs(c.pitch - prevC.pitch)).toBeLessThan(0.04);
        expect(Math.abs(c.yaw - prevC.yaw)).toBeLessThan(0.045);
        expect(Math.abs(c.roll - prevC.roll)).toBeLessThan(0.04);
        expect(Math.abs(c.sy - prevC.sy)).toBeLessThan(0.025);

        expect(Math.hypot(d.x - prevD.x, d.y - prevD.y, d.z - prevD.z)).toBeLessThan(0.025);
        expect(Math.abs(d.pitch - prevD.pitch)).toBeLessThan(0.04);
        expect(Math.abs(d.yaw - prevD.yaw)).toBeLessThan(0.045);
        expect(Math.abs(d.roll - prevD.roll)).toBeLessThan(0.04);
        expect(Math.abs(d.sy - prevD.sy)).toBeLessThan(0.025);
      }

      prevC = c;
      prevD = d;
    }

    // Meaningful blur peak exists during release/impact
    expect(maxBlur).toBeGreaterThan(0.4);
    expect(maxBlur).toBeLessThanOrEqual(0.65);

    // At casterEnd, caster is neutral while defender is STILL visibly recovering
    expectExactNeutralCaster(p.casterPose(p.casterEnd));
    const defAtCasterEnd = p.defenderPose(p.casterEnd);
    const defDisplacement =
      Math.abs(defAtCasterEnd.x) +
      Math.abs(defAtCasterEnd.z) +
      Math.abs(defAtCasterEnd.pitch) +
      Math.abs(defAtCasterEnd.yaw) +
      Math.abs(defAtCasterEnd.sy - 1);
    expect(defDisplacement).toBeGreaterThan(0.04);

    // Foley cues: ordered, unique ids, covers charge/release/impact/aftermath
    expect(p.foleyCues.length).toBeGreaterThanOrEqual(4);
    const foleyIds = new Set<number>();
    const phases = new Set<string>();
    for (let i = 0; i < p.foleyCues.length; i++) {
      const cue = p.foleyCues[i];
      expect(cue.time).toBeGreaterThan(0);
      expect(cue.time).toBeLessThan(p.end);
      expect(foleyIds.has(cue.id)).toBe(false);
      foleyIds.add(cue.id);
      phases.add(cue.phase);
      if (i > 0) expect(cue.time).toBeGreaterThan(p.foleyCues[i - 1].time);
    }
    expect(phases.has("charge")).toBe(true);
    expect(phases.has("release")).toBe(true);
    expect(phases.has("impact")).toBe(true);
    expect(phases.has("aftermath")).toBe(true);

    // Step cues: unique ids, valid targets & intensities, includes both caster & defender
    expect(p.stepCues.length).toBeGreaterThanOrEqual(5);
    const stepIds = new Set<number>();
    const targets = new Set<string>();
    for (const sc of p.stepCues) {
      expect(sc.time).toBeGreaterThan(0);
      expect(sc.time).toBeLessThan(p.end);
      expect(sc.intensity).toBeGreaterThan(0);
      expect(sc.intensity).toBeLessThanOrEqual(1);
      expect(stepIds.has(sc.id)).toBe(false);
      stepIds.add(sc.id);
      targets.add(sc.target);
    }
    expect(targets.has("caster")).toBe(true);
    expect(targets.has("defender")).toBe(true);
  }
});

test("1. fireball: deep inhale coil -> explosive forward heave + recoil hop-back -> radial blast crunch & back-step recovery", () => {
  const p = FIREBALL_PROFILE;
  expect(p.releaseAt).toBeCloseTo(0.30, 2);
  expect(p.impactAt).toBeCloseTo(0.86, 2);
  expect(p.end).toBeCloseTo(1.48, 2);

  // Low-chest inhale coil squashes down & draws weight back
  const inhale = p.casterPose(0.21);
  expect(inhale.sy).toBeLessThan(0.82);
  expect(inhale.z).toBeLessThan(-0.14);
  expect(inhale.pitch).toBeGreaterThan(0.2);

  // Explosive forward heave on release
  const heave = p.casterPose(p.releaseAt);
  expect(heave.z).toBeGreaterThan(0.22);
  expect(heave.sy).toBeGreaterThan(1.08);

  // Snapping recoil hop-back after release
  const recoilHop = samplePeak(p, 0.35, 0.52, (t) => p.casterPose(t).y);
  expect(recoilHop.max).toBeGreaterThan(0.11);
  expect(p.casterPose(0.55).z).toBeLessThan(-0.15);
  expect(p.casterPose(0.56).landBounce).toBeGreaterThan(0.55);

  // Defender takes radial thermal blast crunch + back-step catch
  const defBlast = p.defenderPose(p.impactAt + 0.065);
  expect(defBlast.sy).toBeLessThan(0.8);
  expect(defBlast.z).toBeLessThan(-0.18);
  expect(defBlast.pitch).toBeLessThan(-0.25);
  const defCatch = p.defenderPose(p.impactAt + 0.22);
  expect(defCatch.z).toBeLessThan(-0.34);
  expect(defCatch.landBounce).toBeGreaterThan(0.6);

  // Radial blur dominates at impact
  const impactBlur = p.blur(p.impactAt + 0.015);
  expect(impactBlur.strength).toBeGreaterThan(0.52);
  expect(impactBlur.radial).toBeGreaterThan(0.7);
  // Mid-flight travel has zero blur
  expect(p.blur(0.60).strength).toBe(0);
});

test("2. fireburst: crouch -> rearing expansion -> sustained jet brace through 0.95s -> defender blasted back", () => {
  const p = FIREBURST_PROFILE;
  expect(p.releaseAt).toBeCloseTo(0.34, 2);
  expect(p.impactAt).toBeCloseTo(0.90, 2);
  expect(p.end).toBeCloseTo(1.56, 2);

  // Gathering crouch followed by rearing chest expansion
  const crouch = p.casterPose(0.14);
  expect(crouch.sy).toBeLessThan(0.86);
  expect(crouch.z).toBeLessThan(-0.12);

  const rear = p.casterPose(0.26);
  expect(rear.sy).toBeGreaterThan(1.12);
  expect(rear.pitch).toBeLessThan(-0.25);

  // Sustained flame-belch brace through 0.95s with rear legs braced against jet thrust
  const midBrace = p.casterPose(0.70);
  const lateBrace = p.casterPose(0.94);
  expect(midBrace.backLeg).toBeGreaterThan(0.5);
  expect(midBrace.frontLeg).toBeLessThan(-0.45);
  expect(lateBrace.z).toBeLessThan(-0.18);
  expect(lateBrace.backLeg).toBeGreaterThan(0.45);

  // Sustain foley cue exists
  expect(p.foleyCues.some((c) => c.phase === "sustain")).toBe(true);

  // Defender blasted strongly backward
  const defPeak = samplePeak(p, p.impactAt, 1.2, (t) => p.defenderPose(t).z);
  expect(defPeak.min).toBeLessThan(-0.38);
});

test("3. bubble: cheek-puff anticipation -> uneven 3-pulse volley hops -> 3 escalating splash flinches + shake-off", () => {
  const p = BUBBLE_PROFILE;
  expect(p.releaseAt).toBeCloseTo(0.28, 2);
  expect(p.impactAt).toBeCloseTo(0.84, 2);
  expect(p.end).toBeCloseTo(1.46, 2);
  expect(p.subBeats?.length).toBe(2);

  // Uneven volley cue timing (beat 1 -> beat 2 tighter than beat 2 -> beat 3 POP!)
  const volleyTimes = p.foleyCues
    .filter((c) => c.phase === "release" || c.phase === "volley")
    .map((c) => c.time);
  expect(volleyTimes.length).toBe(3);
  const gap12 = volleyTimes[1] - volleyTimes[0];
  const gap23 = volleyTimes[2] - volleyTimes[1];
  expect(gap23).toBeGreaterThan(gap12);

  // Playful cheek-puff squash anticipation
  const puff = p.casterPose(0.19);
  expect(puff.sy).toBeLessThan(0.88);
  expect(puff.headPitch).toBeLessThan(-0.15);

  // Escalating 3 caster hops across pop-pop-POP
  const hop1 = p.casterPose(volleyTimes[0]).y;
  const hop2 = p.casterPose(volleyTimes[1]).y;
  const hop3 = p.casterPose(volleyTimes[2]).y;
  expect(hop1).toBeGreaterThan(0.06);
  expect(hop2).toBeGreaterThan(hop1);
  expect(hop3).toBeGreaterThan(hop2);

  // Escalating 3 defender splash flinches (beat 3 deepest squash & lift)
  const f1 = p.defenderPose(p.subBeats![0] + 0.045);
  const f2 = p.defenderPose(p.subBeats![1] + 0.045);
  const f3 = p.defenderPose(p.impactAt + 0.06);
  expect(f1.sy).toBeLessThan(0.95);
  expect(f2.sy).toBeLessThan(f1.sy);
  expect(f3.sy).toBeLessThan(f2.sy);
  expect(f3.y).toBeGreaterThan(f1.y);

  // Shake-off settle oscillates headRoll on both signs during recovery
  const shakeRange = samplePeak(p, 1.04, 1.36, (t) => p.defenderPose(t).headRoll);
  expect(shakeRange.max).toBeGreaterThan(0.18);
  expect(shakeRange.min).toBeLessThan(-0.18);
});

test("4. wave: sweeping tidal rise-up -> forceful ground slam -> strongest horizontal surge shove (z < 0)", () => {
  const p = WAVE_PROFILE;
  expect(p.releaseAt).toBeCloseTo(0.38, 2);
  expect(p.impactAt).toBeCloseTo(0.94, 2);
  expect(p.end).toBeCloseTo(1.60, 2);

  // Sweeping rise-up stretches tall & lifts off ground
  const rise = p.casterPose(0.24);
  expect(rise.sy).toBeGreaterThan(1.18);
  expect(rise.y).toBeGreaterThan(0.2);
  expect(rise.pitch).toBeLessThan(-0.28);

  // Forceful front-paw/body ground slam at releaseAt
  const slam = p.casterPose(p.releaseAt);
  expect(slam.sy).toBeLessThan(0.78);
  expect(slam.pitch).toBeGreaterThan(0.34);
  expect(slam.landBounce).toBeGreaterThan(0.85);

  // Downward slam blur at release, horizontal surge blur at impact
  expect(p.blur(p.releaseAt).dirY).toBeLessThan(-0.7);
  expect(p.blur(p.impactAt + 0.02).dirX).toBeGreaterThan(0.85);

  // Strongest backward shove of all 6 spells (z < -0.48)
  const waveShove = samplePeak(p, p.impactAt, p.end, (t) => p.defenderPose(t).z).min;
  expect(waveShove).toBeLessThan(-0.48);
  for (const key of SPELL_KEYS) {
    if (key === "wave") continue;
    const otherMinZ = samplePeak(
      RANGED_PYRO_HYDRO_PROFILES[key],
      RANGED_PYRO_HYDRO_PROFILES[key].impactAt,
      RANGED_PYRO_HYDRO_PROFILES[key].end,
      (t) => RANGED_PYRO_HYDRO_PROFILES[key].defenderPose(t).z,
    ).min;
    expect(waveShove).toBeLessThan(otherMinZ);
  }
});

test("5. vines: rooted soil-plant crouch -> upward whip-yank -> defender snagged FORWARD (z > 0) + yaw twist then wrenches free", () => {
  const p = VINES_PROFILE;
  expect(p.releaseAt).toBeCloseTo(0.34, 2);
  expect(p.impactAt).toBeCloseTo(0.90, 2);
  expect(p.end).toBeCloseTo(1.54, 2);

  // Rooted crouch plants forelimbs into soil while grounded
  const plant = p.casterPose(0.155);
  expect(plant.y).toBe(0);
  expect(plant.sy).toBeLessThan(0.78);
  expect(plant.pitch).toBeGreaterThan(0.32);
  expect(plant.armL).toBeGreaterThan(0.7);

  // Upward whip-yank at release
  const yank = p.casterPose(p.releaseAt);
  expect(yank.sy).toBeGreaterThan(1.14);
  expect(yank.pitch).toBeLessThan(-0.24);
  expect(yank.z).toBeLessThan(-0.14);
  expect(p.blur(p.releaseAt).dirY).toBeGreaterThan(0.75);

  // Defender is uniquely tugged FORWARD (z > 0!) and twisted sideways (yaw) on snag!
  const snag = p.defenderPose(p.impactAt + 0.08);
  expect(snag.z).toBeGreaterThan(0.2);
  expect(Math.abs(snag.x)).toBeGreaterThan(0.14);
  expect(Math.abs(snag.yaw)).toBeGreaterThan(0.42);

  // Wrenches free (pulls back z < 0 & counter-twists yaw) before squaring up
  const wrench = p.defenderPose(1.22);
  expect(wrench.z).toBeLessThan(0);
  expect(wrench.yaw).toBeLessThan(0);
});

test("6. leafstorm: low swirl wind-up -> rising spinning vortex channel -> defender buffeted side-to-side across cross-cuts", () => {
  const p = LEAFSTORM_PROFILE;
  expect(p.releaseAt).toBeCloseTo(0.36, 2);
  expect(p.impactAt).toBeCloseTo(0.92, 2);
  expect(p.end).toBeCloseTo(1.56, 2);

  // Low swirl wind-up twists torso opposite to channel spin
  const windUp = p.casterPose(0.20);
  expect(windUp.sy).toBeLessThan(0.84);
  expect(windUp.yaw).toBeLessThan(-0.34);

  // Rising spinning vortex channel lifts off ground with strong counter-yaw and wide wing flare
  const channel = p.casterPose(0.40);
  expect(channel.y).toBeGreaterThan(0.16);
  expect(channel.sy).toBeGreaterThan(1.12);
  expect(channel.yaw).toBeGreaterThan(0.5);
  expect(channel.wing).toBeGreaterThan(1.0);

  // Defender buffeted side-to-side across alternating cross-cuts (+x -> -x -> +x)
  const cut1 = p.defenderPose(0.855);
  const cut2 = p.defenderPose(0.97);
  const cut3 = p.defenderPose(1.09);
  expect(cut1.x).toBeGreaterThan(0.12);
  expect(cut2.x).toBeLessThan(-0.18);
  expect(cut3.x).toBeGreaterThan(0.08);
  expect(cut1.yaw * cut2.yaw).toBeLessThan(0);
  expect(cut2.yaw * cut3.yaw).toBeLessThan(0);
});

for (const fps of FPS_RATES) {
  test(`shared RangedStrike clock stability, hitstop immunity, zero drift & full cue capture across all 6 spells at ${fps} fps`, () => {
    for (const key of SPELL_KEYS) {
      const p = RANGED_PYRO_HYDRO_PROFILES[key];
      const strike = new RangedStrike(p.kind, p.releaseAt, p.impactAt, p.end);
      const firedFoley = new Set<number>();
      const firedSteps = new Set<number>();
      let handoffs = 0;

      strike.afterReturn(() => {
        expectExactNeutralCaster(p.casterPose(strike.age));
        expectExactNeutralDefender(p.defenderPose(strike.age));
        handoffs++;
      });

      const dt = 1 / fps;
      for (let i = 0; i * dt <= p.end + dt; i++) {
        const t = Math.min(p.end, i * dt);
        strike.sample(t);

        if (!strike.releaseFired && strike.age >= strike.releaseAt) {
          strike.releaseFired = true;
        }
        if (!strike.impactFired && strike.age >= strike.impactAt) {
          strike.impactFired = true;
        }

        for (const cue of p.foleyCues) {
          if (strike.age >= cue.time) firedFoley.add(cue.id);
        }
        for (const cue of p.stepCues) {
          if (strike.age >= cue.time) firedSteps.add(cue.id);
        }

        const c = p.casterPose(strike.age);
        const d = p.defenderPose(strike.age);
        const b = p.blur(strike.age);

        expect(Math.abs(c.sx * c.sy * c.sz - 1)).toBeLessThan(1e-5);
        expect(Math.abs(d.sx * d.sy * d.sz - 1)).toBeLessThan(1e-5);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(d.y).toBeGreaterThanOrEqual(0);
        expect(b.strength).toBeGreaterThanOrEqual(0);
        expect(b.strength).toBeLessThanOrEqual(0.65);

        // Simulate hitstop freeze right on impact: repeated sample at same timestamp must be pure & deterministic
        if (Math.abs(t - p.impactAt) < dt) {
          const prevAge = strike.age;
          strike.sample(t);
          expect(strike.age).toBe(prevAge);
          expect(p.casterPose(strike.age)).toEqual(c);
          expect(p.defenderPose(strike.age)).toEqual(d);
        }
      }

      expect(strike.releaseFired).toBe(true);
      expect(strike.impactFired).toBe(true);
      expect(firedFoley.size).toBe(p.foleyCues.length);
      expect(firedSteps.size).toBe(p.stepCues.length);

      strike.finish();
      strike.finish();
      expect(handoffs).toBe(1);
      expectExactNeutralCaster(p.casterPose(strike.age));
      expectExactNeutralDefender(p.defenderPose(strike.age));
    }
  });
}
