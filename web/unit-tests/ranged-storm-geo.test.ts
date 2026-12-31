import { describe, expect, test } from "bun:test";
import {
  CRYSTALBURST_PROFILE,
  GUST_PROFILE,
  LIGHTNING_PROFILE,
  RANGED_STORM_GEO_PROFILES,
  RANGED_STORM_GEO_SPELLS,
  SHARDS_PROFILE,
  SPARKBURST_PROFILE,
  WINDBURST_PROFILE,
} from "../src/monsters/RangedStormGeo";
import {
  RangedStrike,
  type RangedCasterPose,
  type RangedDefenderPose,
  type RangedSpellProfile,
} from "../src/monsters/RangedStrike";

const ALL_PROFILES: readonly RangedSpellProfile[] = RANGED_STORM_GEO_SPELLS.map(
  (spell) => RANGED_STORM_GEO_PROFILES[spell],
);

function assertExactNeutral(pose: RangedCasterPose | RangedDefenderPose) {
  expect(pose.x).toBe(0);
  expect(pose.y).toBe(0);
  expect(pose.z).toBe(0);
  expect(pose.pitch).toBe(0);
  expect(pose.yaw).toBe(0);
  expect(pose.roll).toBe(0);
  expect(pose.sx).toBe(1);
  expect(pose.sy).toBe(1);
  expect(pose.sz).toBe(1);
  expect(pose.headPitch).toBe(0);
  expect(pose.headYaw).toBe(0);
  expect(pose.headRoll).toBe(0);
  expect(pose.armL).toBe(0);
  expect(pose.armR).toBe(0);
  expect(pose.wing).toBe(0);
  expect(pose.frontLeg).toBe(0);
  expect(pose.backLeg).toBe(0);
  expect(pose.landBounce).toBe(0);
}

function assertAllFinite(pose: RangedCasterPose | RangedDefenderPose) {
  for (const val of Object.values(pose)) {
    expect(Number.isFinite(val)).toBe(true);
  }
}

function poseDisplacement(pose: RangedCasterPose | RangedDefenderPose): number {
  return (
    Math.abs(pose.x) +
    Math.abs(pose.y) +
    Math.abs(pose.z) +
    Math.abs(pose.pitch) +
    Math.abs(pose.yaw) +
    Math.abs(pose.roll) +
    Math.abs(pose.sy - 1)
  );
}

describe("RangedStormGeo profile registry & shared contract", () => {
  test("exports all 6 storm & geo profiles matching individual named exports", () => {
    expect(Object.keys(RANGED_STORM_GEO_PROFILES).sort()).toEqual([
      "crystalburst",
      "gust",
      "lightning",
      "shards",
      "sparkburst",
      "windburst",
    ]);
    expect(RANGED_STORM_GEO_PROFILES.sparkburst).toBe(SPARKBURST_PROFILE);
    expect(RANGED_STORM_GEO_PROFILES.lightning).toBe(LIGHTNING_PROFILE);
    expect(RANGED_STORM_GEO_PROFILES.shards).toBe(SHARDS_PROFILE);
    expect(RANGED_STORM_GEO_PROFILES.crystalburst).toBe(CRYSTALBURST_PROFILE);
    expect(RANGED_STORM_GEO_PROFILES.gust).toBe(GUST_PROFILE);
    expect(RANGED_STORM_GEO_PROFILES.windburst).toBe(WINDBURST_PROFILE);
  });

  test("all 6 profiles lock to ElementalVfx 0.56s travel delay and ordered staggered timelines", () => {
    for (const profile of ALL_PROFILES) {
      expect(profile.releaseAt).toBeGreaterThan(0.2);
      expect(profile.impactAt - profile.releaseAt).toBeCloseTo(0.56, 6);
      expect(profile.casterEnd).toBeGreaterThan(profile.impactAt);
      expect(profile.end).toBeGreaterThan(profile.casterEnd + 0.2);

      // Unique, ordered foley cues with charge, release, impact & aftermath coverage.
      const foleyIds = new Set<number>();
      const phases = new Set<string>();
      for (let i = 0; i < profile.foleyCues.length; i++) {
        const cue = profile.foleyCues[i];
        expect(foleyIds.has(cue.id)).toBe(false);
        foleyIds.add(cue.id);
        phases.add(cue.phase);
        expect(cue.time).toBeGreaterThanOrEqual(0);
        expect(cue.time).toBeLessThanOrEqual(profile.end);
        if (cue.intensity !== undefined) {
          expect(cue.intensity).toBeGreaterThan(0);
          expect(cue.intensity).toBeLessThanOrEqual(1);
        }
        if (i > 0) {
          expect(cue.time).toBeGreaterThan(profile.foleyCues[i - 1].time);
        }
      }
      expect(phases.has("charge")).toBe(true);
      expect(phases.has("release")).toBe(true);
      expect(phases.has("impact")).toBe(true);
      expect(phases.has("aftermath")).toBe(true);

      // Unique, ordered step cues covering both caster and defender.
      const stepIds = new Set<number>();
      const targets = new Set<string>();
      for (let i = 0; i < profile.stepCues.length; i++) {
        const cue = profile.stepCues[i];
        expect(stepIds.has(cue.id)).toBe(false);
        stepIds.add(cue.id);
        targets.add(cue.target);
        expect(cue.time).toBeGreaterThanOrEqual(0);
        expect(cue.time).toBeLessThanOrEqual(profile.end);
        expect(cue.intensity).toBeGreaterThan(0);
        expect(cue.intensity).toBeLessThanOrEqual(1);
        if (i > 0) {
          expect(cue.time).toBeGreaterThan(profile.stepCues[i - 1].time);
        }
      }
      expect(targets.has("caster")).toBe(true);
      expect(targets.has("defender")).toBe(true);
    }
  });
});

describe("Bespoke spell choreography verification", () => {
  test("sparkburst: bristling static crouch -> whip-snap arc -> electric snap-jolt & braced recovery", () => {
    const p = SPARKBURST_PROFILE;
    expect([p.releaseAt, p.impactAt, p.end]).toEqual([0.28, 0.84, 1.44]);

    // Bristling low crouch with high-frequency static tension (oscillating roll sign).
    const crouch = p.casterPose(0.16);
    expect(crouch.sy).toBeLessThan(0.86);
    expect(crouch.z).toBeLessThan(-0.12);
    expect(crouch.pitch).toBeGreaterThan(0.18);

    let sawPosBuzz = false;
    let sawNegBuzz = false;
    for (let t = 0.09; t <= 0.22; t += 0.005) {
      const hr = p.casterPose(t).headRoll;
      if (hr > 0.03) sawPosBuzz = true;
      if (hr < -0.03) sawNegBuzz = true;
    }
    expect(sawPosBuzz && sawNegBuzz).toBe(true);

    // Sharp whip-snap arc discharge at releaseAt.
    const snap = p.casterPose(p.releaseAt);
    expect(snap.z).toBeGreaterThan(0.25);
    expect(snap.yaw).toBeGreaterThan(0.25);
    expect(snap.sy).toBeGreaterThan(1.06);

    // Defender crisp electric snap-jolt (high-frequency jitter + roll twitch) & braced recovery.
    expect(poseDisplacement(p.defenderPose(p.impactAt))).toBe(0);
    let defPosRoll = false;
    let defNegRoll = false;
    for (let t = p.impactAt + 0.02; t <= p.impactAt + 0.22; t += 0.005) {
      const r = p.defenderPose(t).roll;
      if (r > 0.06) defPosRoll = true;
      if (r < -0.06) defNegRoll = true;
    }
    expect(defPosRoll && defNegRoll).toBe(true);
    expect(p.defenderPose(p.impactAt + 0.08).z).toBeLessThan(-0.18);
    expect(p.defenderPose(p.impactAt + 0.26).frontLeg).toBeLessThan(-0.3);
    expect(p.defenderPose(p.impactAt + 0.26).backLeg).toBeGreaterThan(0.3);
  });

  test("lightning: skyward summon rear-up -> pause -> downward strike-call -> overhead crush & spasm", () => {
    const p = LIGHTNING_PROFILE;
    expect([p.releaseAt, p.impactAt, p.end]).toEqual([0.42, 0.98, 1.62]);

    // Dramatic skyward summon rear-up with atmospheric pause hold (0.25-0.35s).
    const rearStart = p.casterPose(0.26);
    const rearHold = p.casterPose(0.34);
    expect(rearStart.sy).toBeGreaterThan(1.18);
    expect(rearHold.sy).toBeGreaterThan(1.18);
    expect(rearStart.pitch).toBeLessThan(-0.35);
    expect(rearStart.headPitch).toBeLessThan(-0.4);
    expect(rearStart.y).toBeGreaterThan(0.11);

    // Violent downward strike-call snap at releaseAt with vertical blur.
    const strike = p.casterPose(p.releaseAt);
    expect(strike.pitch).toBeGreaterThan(0.32);
    expect(strike.sy).toBeLessThan(0.84);
    expect(strike.y).toBe(0);
    const relBlur = p.blur(p.releaseAt);
    expect(relBlur.strength).toBeGreaterThan(0.38);
    expect(relBlur.dirY).toBeLessThan(-0.85);

    // Defender struck from directly above: heavy vertical compression + downward blur + spasm + knee catch.
    const impBlur = p.blur(p.impactAt + 0.015);
    expect(impBlur.strength).toBeGreaterThan(0.55);
    expect(impBlur.dirY).toBeLessThan(-0.95);

    const crush = p.defenderPose(p.impactAt + 0.06);
    expect(crush.sy).toBeLessThan(0.75);
    expect(crush.y).toBe(0);
    expect(crush.pitch).toBeGreaterThan(0.26);
    expect(crush.landBounce).toBeGreaterThan(0.7);

    let sawPosSpasm = false;
    let sawNegSpasm = false;
    for (let t = p.impactAt + 0.03; t <= p.impactAt + 0.25; t += 0.005) {
      const hr = p.defenderPose(t).headRoll;
      if (hr > 0.08) sawPosSpasm = true;
      if (hr < -0.08) sawNegSpasm = true;
    }
    expect(sawPosSpasm && sawNegSpasm).toBe(true);

    const kneeCatch = p.defenderPose(p.impactAt + 0.33);
    expect(kneeCatch.frontLeg).toBeLessThan(-0.4);
    expect(kneeCatch.backLeg).toBeGreaterThan(0.35);
  });

  test("shards: syncopated uneven 1-2-3 volley kicks and 3 escalating piercing flinches", () => {
    const p = SHARDS_PROFILE;
    expect([p.releaseAt, p.impactAt, p.end]).toEqual([0.30, 0.86, 1.48]);
    expect(p.subBeats).toBeDefined();
    expect(p.subBeats!.length).toBe(2);

    // Uneven syncopation on defender impacts: tighter 1-2 gap, longer pause into heavier beat 3.
    const [b1, b2] = p.subBeats!;
    const defGap12 = b2 - b1;
    const defGap23 = p.impactAt - b2;
    expect(defGap23).toBeGreaterThan(defGap12 * 1.4);

    // Caster 1-2-3 volley kicks: opposite yaw on kicks 1 & 2, deeper chamber before heaviest kick 3.
    const k1 = p.casterPose(0.30);
    const k2 = p.casterPose(0.40);
    const chamber = p.casterPose(0.51);
    const k3 = p.casterPose(0.57);
    expect(k1.yaw).toBeGreaterThan(0.18);
    expect(k2.yaw).toBeLessThan(-0.22);
    expect(chamber.z).toBeLessThan(-0.1);
    expect(k3.z).toBeGreaterThan(k2.z);
    expect(k3.z).toBeGreaterThan(k1.z);

    // Defender 3 escalating piercing flinches + rear-foot plant.
    expect(poseDisplacement(p.defenderPose(b1))).toBe(0);
    const d1 = p.defenderPose(b1 + 0.045);
    const d2 = p.defenderPose(b2 + 0.05);
    const d3 = p.defenderPose(p.impactAt + 0.075);
    expect(d1.headYaw).toBeGreaterThan(0.2);
    expect(d2.headYaw).toBeLessThan(-0.25);
    expect(Math.abs(d3.z)).toBeGreaterThan(Math.abs(d2.z) * 1.5);
    expect(Math.abs(d2.z)).toBeGreaterThan(Math.abs(d1.z));

    const plant = p.defenderPose(1.09);
    expect(plant.frontLeg).toBeLessThan(-0.4);
    expect(plant.backLeg).toBeGreaterThan(0.4);
  });

  test("crystalburst: heavy coil -> athletic leap-stomp -> erupting floor spikes pop defender off heels", () => {
    const p = CRYSTALBURST_PROFILE;
    expect([p.releaseAt, p.impactAt, p.end]).toEqual([0.38, 0.94, 1.58]);

    // Heavy compression coil -> athletic leap -> seismic stomp at releaseAt.
    const coil = p.casterPose(0.11);
    const leap = p.casterPose(0.255);
    const stomp = p.casterPose(0.405);
    expect(coil.sy).toBeLessThan(0.8);
    expect(leap.y).toBeGreaterThan(0.45);
    expect(leap.sy).toBeGreaterThan(1.14);
    expect(stomp.y).toBe(0);
    expect(stomp.sy).toBeLessThan(0.76);
    expect(stomp.landBounce).toBeGreaterThan(0.75);

    // Upward vertical impact blur at spire eruption!
    const impBlur = p.blur(p.impactAt + 0.025);
    expect(impBlur.strength).toBeGreaterThan(0.55);
    expect(impBlur.dirY).toBeGreaterThan(0.9);

    // Defender popped briefly off heels (y > 0) then lands with squash & catch-step.
    const pop = p.defenderPose(p.impactAt + 0.10);
    expect(pop.y).toBeGreaterThan(0.22);
    expect(pop.pitch).toBeLessThan(-0.34);
    expect(pop.sy).toBeGreaterThan(1.1);

    const land = p.defenderPose(p.impactAt + 0.31);
    expect(land.y).toBe(0);
    expect(land.sy).toBeLessThan(0.84);
    expect(land.landBounce).toBeGreaterThan(0.65);
    expect(p.defenderPose(p.impactAt + 0.37).x).toBeGreaterThan(0.08);
  });

  test("gust: sweeping draw-back -> wide asymmetric cross-body gale slash -> diagonal sideways/back shear", () => {
    const p = GUST_PROFILE;
    expect([p.releaseAt, p.impactAt, p.end]).toEqual([0.30, 0.86, 1.48]);

    // Sweeping wing/arm draw-back -> wide cross-body gale slash.
    const draw = p.casterPose(0.16);
    const slash = p.casterPose(p.releaseAt + 0.015);
    expect(draw.x).toBeLessThan(-0.1);
    expect(draw.yaw).toBeLessThan(-0.45);
    expect(draw.wing).toBeGreaterThan(0.85);
    expect(slash.yaw).toBeGreaterThan(0.5);
    expect(slash.x).toBeGreaterThan(0.12);
    expect(slash.z).toBeGreaterThan(0.24);
    expect(slash.armR).toBeLessThan(-1.0);

    // Defender leaned & pushed diagonally sideways (+x) and back (-z) with bracing catch-steps.
    const shear = p.defenderPose(p.impactAt + 0.10);
    expect(shear.x).toBeGreaterThan(0.28);
    expect(shear.z).toBeLessThan(-0.24);
    expect(shear.roll).toBeLessThan(-0.25);
    expect(shear.yaw).toBeLessThan(-0.25);

    const catch1 = p.defenderPose(p.impactAt + 0.255);
    expect(catch1.frontLeg).toBeLessThan(-0.4);
    expect(catch1.backLeg).toBeGreaterThan(0.35);
    expect(catch1.landBounce).toBeGreaterThan(0.45);
  });

  test("windburst: deep crouch -> rising rotational cyclone channel -> turbulent lift & yaw swirl -> stomp", () => {
    const p = WINDBURST_PROFILE;
    expect([p.releaseAt, p.impactAt, p.end]).toEqual([0.36, 0.92, 1.56]);

    // Deep gathering crouch -> rising rotational cyclone channel with elevated torso lift & spinning yaw torque.
    const crouch = p.casterPose(0.14);
    expect(crouch.sy).toBeLessThan(0.82);
    expect(crouch.pitch).toBeGreaterThan(0.22);

    const channel = p.casterPose(0.42);
    expect(channel.y).toBeGreaterThan(0.24);
    expect(channel.sy).toBeGreaterThan(1.12);

    let minCasterYaw = Infinity;
    let maxCasterYaw = -Infinity;
    for (let t = 0.28; t <= 0.72; t += 0.01) {
      const y = p.casterPose(t).yaw;
      minCasterYaw = Math.min(minCasterYaw, y);
      maxCasterYaw = Math.max(maxCasterYaw, y);
    }
    expect(maxCasterYaw - minCasterYaw).toBeGreaterThan(0.75);

    // Defender lifted slightly (y > 0) with rotational yaw swirl in turbulence, then clean stomp back to mark.
    const loft = p.defenderPose(p.impactAt + 0.14);
    expect(loft.y).toBeGreaterThan(0.2);

    let sawPosYaw = false;
    let sawNegYaw = false;
    for (let t = p.impactAt + 0.04; t <= p.impactAt + 0.34; t += 0.005) {
      const y = p.defenderPose(t).yaw;
      if (y > 0.25) sawPosYaw = true;
      if (y < -0.15) sawNegYaw = true;
    }
    expect(sawPosYaw && sawNegYaw).toBe(true);

    const impBlur = p.blur(p.impactAt + 0.03);
    expect(impBlur.strength).toBeGreaterThan(0.5);
    expect(impBlur.radial).toBeGreaterThan(0.65);

    const stomp = p.defenderPose(p.impactAt + 0.37);
    expect(stomp.y).toBe(0);
    expect(stomp.sy).toBeLessThan(0.85);
    expect(stomp.landBounce).toBeGreaterThan(0.65);
  });
});

describe("Non-negotiable physical invariants across all 6 spells", () => {
  for (const profile of ALL_PROFILES) {
    test(`${profile.kind}: 1ms continuity, exact volume conservation, grounding, staggered recovery & bounded blur`, () => {
      // Edge / invalid age guards
      for (const bad of [-1, 0, Number.NaN, Number.POSITIVE_INFINITY, profile.end, profile.end + 2]) {
        assertExactNeutral(profile.casterPose(bad));
        assertExactNeutral(profile.defenderPose(bad));
        expect(profile.blur(bad)).toEqual({ strength: 0, dirX: 0, dirY: 0, radial: 0 });
      }

      // Defender must stay completely neutral before its first reaction timestamp.
      const firstReaction = profile.subBeats?.[0] ?? profile.impactAt;
      assertExactNeutral(profile.defenderPose(firstReaction));
      assertExactNeutral(profile.defenderPose(firstReaction - 0.01));

      // Staggered recovery: caster returns to exact neutral at casterEnd while defender is still visibly recovering!
      assertExactNeutral(profile.casterPose(profile.casterEnd));
      expect(poseDisplacement(profile.defenderPose(profile.casterEnd))).toBeGreaterThan(0.05);

      // 1ms full-timeline sweep verifying volume conservation, continuity, grounding & blur bounds.
      const totalMs = Math.round(profile.end * 1000);
      let prevC = profile.casterPose(0);
      let prevD = profile.defenderPose(0);
      let peakBlur = 0;

      for (let ms = 1; ms <= totalMs; ms++) {
        const t = ms / 1000;
        const c = profile.casterPose(t);
        const d = profile.defenderPose(t);
        const b = profile.blur(t);

        assertAllFinite(c);
        assertAllFinite(d);

        // Exact volume conservation (within 1e-5 of 1.0) on BOTH actors.
        expect(Math.abs(c.sx * c.sy * c.sz - 1)).toBeLessThan(1e-5);
        expect(Math.abs(d.sx * d.sy * d.sz - 1)).toBeLessThan(1e-5);

        // Grounded: never sink underground; landBounce bounded in [0, 1].
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(d.y).toBeGreaterThanOrEqual(0);
        expect(c.landBounce).toBeGreaterThanOrEqual(0);
        expect(c.landBounce).toBeLessThanOrEqual(1);
        expect(d.landBounce).toBeGreaterThanOrEqual(0);
        expect(d.landBounce).toBeLessThanOrEqual(1);

        // Smooth 1ms continuity: zero teleports on positions, angles, scales, head, or limbs.
        expect(Math.abs(c.x - prevC.x)).toBeLessThan(0.025);
        expect(Math.abs(c.y - prevC.y)).toBeLessThan(0.025);
        expect(Math.abs(c.z - prevC.z)).toBeLessThan(0.03);
        expect(Math.abs(c.pitch - prevC.pitch)).toBeLessThan(0.045);
        expect(Math.abs(c.yaw - prevC.yaw)).toBeLessThan(0.055);
        expect(Math.abs(c.roll - prevC.roll)).toBeLessThan(0.045);
        expect(Math.abs(c.sx - prevC.sx)).toBeLessThan(0.025);
        expect(Math.abs(c.sy - prevC.sy)).toBeLessThan(0.025);
        expect(Math.abs(c.sz - prevC.sz)).toBeLessThan(0.025);
        expect(Math.abs(c.headPitch - prevC.headPitch)).toBeLessThan(0.045);
        expect(Math.abs(c.headYaw - prevC.headYaw)).toBeLessThan(0.045);
        expect(Math.abs(c.headRoll - prevC.headRoll)).toBeLessThan(0.045);
        expect(Math.abs(c.armL - prevC.armL)).toBeLessThan(0.09);
        expect(Math.abs(c.armR - prevC.armR)).toBeLessThan(0.09);
        expect(Math.abs(c.wing - prevC.wing)).toBeLessThan(0.09);
        expect(Math.abs(c.frontLeg - prevC.frontLeg)).toBeLessThan(0.06);
        expect(Math.abs(c.backLeg - prevC.backLeg)).toBeLessThan(0.06);
        expect(Math.abs(c.landBounce - prevC.landBounce)).toBeLessThan(0.045);

        expect(Math.abs(d.x - prevD.x)).toBeLessThan(0.025);
        expect(Math.abs(d.y - prevD.y)).toBeLessThan(0.025);
        expect(Math.abs(d.z - prevD.z)).toBeLessThan(0.03);
        expect(Math.abs(d.pitch - prevD.pitch)).toBeLessThan(0.045);
        expect(Math.abs(d.yaw - prevD.yaw)).toBeLessThan(0.055);
        expect(Math.abs(d.roll - prevD.roll)).toBeLessThan(0.045);
        expect(Math.abs(d.sx - prevD.sx)).toBeLessThan(0.025);
        expect(Math.abs(d.sy - prevD.sy)).toBeLessThan(0.025);
        expect(Math.abs(d.sz - prevD.sz)).toBeLessThan(0.025);
        expect(Math.abs(d.headPitch - prevD.headPitch)).toBeLessThan(0.045);
        expect(Math.abs(d.headYaw - prevD.headYaw)).toBeLessThan(0.045);
        expect(Math.abs(d.headRoll - prevD.headRoll)).toBeLessThan(0.045);
        expect(Math.abs(d.armL - prevD.armL)).toBeLessThan(0.09);
        expect(Math.abs(d.armR - prevD.armR)).toBeLessThan(0.09);
        expect(Math.abs(d.wing - prevD.wing)).toBeLessThan(0.09);
        expect(Math.abs(d.frontLeg - prevD.frontLeg)).toBeLessThan(0.06);
        expect(Math.abs(d.backLeg - prevD.backLeg)).toBeLessThan(0.06);
        expect(Math.abs(d.landBounce - prevD.landBounce)).toBeLessThan(0.045);

        // Motion blur bounded cleanly (<= 0.65).
        expect(Number.isFinite(b.strength)).toBe(true);
        expect(b.strength).toBeGreaterThanOrEqual(0);
        expect(b.strength).toBeLessThanOrEqual(0.65 + 1e-9);
        expect(b.dirX).toBeGreaterThanOrEqual(-1);
        expect(b.dirX).toBeLessThanOrEqual(1);
        expect(b.dirY).toBeGreaterThanOrEqual(-1);
        expect(b.dirY).toBeLessThanOrEqual(1);
        expect(b.radial).toBeGreaterThanOrEqual(0);
        expect(b.radial).toBeLessThanOrEqual(1);
        peakBlur = Math.max(peakBlur, b.strength);

        prevC = c;
        prevD = d;
      }

      expect(peakBlur).toBeGreaterThan(0.45);
      assertExactNeutral(profile.casterPose(profile.end));
      assertExactNeutral(profile.defenderPose(profile.end));
    });
  }
});

describe("Variable FPS sampling (8, 15, 30, 60, 144 FPS) with RangedStrike clock", () => {
  for (const fps of [8, 15, 30, 60, 144]) {
    test(`all 6 spells fire every cue, conserve volume, stay grounded & settle with zero drift at ${fps} fps`, () => {
      for (const profile of ALL_PROFILES) {
        const strike = new RangedStrike(
          profile.kind,
          profile.releaseAt,
          profile.impactAt,
          profile.end,
        );
        let settledCallbackFired = false;
        strike.afterReturn(() => {
          settledCallbackFired = true;
        });

        const firedFoley = new Set<number>();
        const firedSteps = new Set<number>();
        const firedSubBeats = new Set<number>();
        const dt = 1 / fps;

        for (let frame = 0; frame * dt <= profile.end + dt; frame++) {
          const t = Math.min(profile.end, frame * dt);
          strike.sample(t);

          if (!strike.releaseFired && strike.age >= strike.releaseAt) {
            strike.releaseFired = true;
          }
          if (!strike.impactFired && strike.age >= strike.impactAt) {
            strike.impactFired = true;
          }
          for (const cue of profile.foleyCues) {
            if (strike.age >= cue.time) firedFoley.add(cue.id);
          }
          for (const step of profile.stepCues) {
            if (strike.age >= step.time) firedSteps.add(step.id);
          }
          if (profile.subBeats) {
            profile.subBeats.forEach((beatTime, idx) => {
              if (strike.age >= beatTime) firedSubBeats.add(idx);
            });
          }

          const c = profile.casterPose(strike.age);
          const d = profile.defenderPose(strike.age);
          const b = profile.blur(strike.age);

          expect(Math.abs(c.sx * c.sy * c.sz - 1)).toBeLessThan(1e-5);
          expect(Math.abs(d.sx * d.sy * d.sz - 1)).toBeLessThan(1e-5);
          expect(c.y).toBeGreaterThanOrEqual(0);
          expect(d.y).toBeGreaterThanOrEqual(0);
          expect(b.strength).toBeGreaterThanOrEqual(0);
          expect(b.strength).toBeLessThanOrEqual(0.65 + 1e-9);
        }

        strike.finish();
        expect(strike.releaseFired).toBe(true);
        expect(strike.impactFired).toBe(true);
        expect(settledCallbackFired).toBe(true);
        expect(firedFoley.size).toBe(profile.foleyCues.length);
        expect(firedSteps.size).toBe(profile.stepCues.length);
        expect(firedSubBeats.size).toBe(profile.subBeats?.length ?? 0);
        assertExactNeutral(profile.casterPose(strike.age));
        assertExactNeutral(profile.defenderPose(strike.age));
      }
    });
  }

  test("cancelled RangedStrike snaps cleanly to neutral without firing stale handoff", () => {
    for (const profile of ALL_PROFILES) {
      const strike = new RangedStrike(
        profile.kind,
        profile.releaseAt,
        profile.impactAt,
        profile.end,
      );
      let handoffFired = false;
      strike.afterReturn(() => {
        handoffFired = true;
      });
      strike.sample(profile.impactAt + 0.05);
      strike.cancel();
      strike.finish();
      expect(handoffFired).toBe(false);
      assertExactNeutral(profile.casterPose(strike.age));
      assertExactNeutral(profile.defenderPose(strike.age));
    }
  });
});
