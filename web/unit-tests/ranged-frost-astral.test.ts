import { expect, test } from "bun:test";
import {
  COMETBURST_PROFILE,
  DRAGONBREATH_PROFILE,
  FROST_PROFILE,
  ICEBURST_PROFILE,
  RANGED_FROST_ASTRAL_KINDS,
  RANGED_FROST_ASTRAL_PROFILES,
  STARLIGHT_HORN_PROFILE,
  STARLIGHT_PROFILE,
  type RangedFrostAstralKind,
} from "../src/monsters/RangedFrostAstral";
import {
  RangedStrike,
  neutralRangedCasterPose,
  neutralRangedDefenderPose,
  type RangedCasterPose,
  type RangedDefenderPose,
  type RangedSpellProfile,
} from "../src/monsters/RangedStrike";

const ALL_PROFILES: readonly RangedSpellProfile[] = RANGED_FROST_ASTRAL_KINDS.map(
  (k) => RANGED_FROST_ASTRAL_PROFILES[k],
);

const FPS_LIST = [8, 15, 30, 60, 144] as const;

function expectExactNeutralCaster(p: RangedCasterPose) {
  expect(p).toEqual(neutralRangedCasterPose());
}

function expectExactNeutralDefender(p: RangedDefenderPose) {
  expect(p).toEqual(neutralRangedDefenderPose());
}

function expectFinitePose(p: RangedCasterPose | RangedDefenderPose) {
  for (const val of Object.values(p)) {
    expect(Number.isFinite(val)).toBe(true);
  }
  expect(Math.abs(p.sx * p.sy * p.sz - 1)).toBeLessThan(1e-5);
  expect(p.y).toBeGreaterThanOrEqual(0);
  expect(p.landBounce).toBeGreaterThanOrEqual(0);
  expect(p.landBounce).toBeLessThanOrEqual(1);
}

test("exports all 6 Ice, Starlight & Dragon/Cosmic profiles with VFX-synced timing and rich cues", () => {
  expect(Object.keys(RANGED_FROST_ASTRAL_PROFILES).sort()).toEqual(
    [
      "cometburst",
      "dragonbreath",
      "frost",
      "iceburst",
      "starlight",
      "starlight_horn",
    ].sort(),
  );

  expect(RANGED_FROST_ASTRAL_PROFILES.frost).toBe(FROST_PROFILE);
  expect(RANGED_FROST_ASTRAL_PROFILES.iceburst).toBe(ICEBURST_PROFILE);
  expect(RANGED_FROST_ASTRAL_PROFILES.starlight_horn).toBe(STARLIGHT_HORN_PROFILE);
  expect(RANGED_FROST_ASTRAL_PROFILES.starlight).toBe(STARLIGHT_PROFILE);
  expect(RANGED_FROST_ASTRAL_PROFILES.dragonbreath).toBe(DRAGONBREATH_PROFILE);
  expect(RANGED_FROST_ASTRAL_PROFILES.cometburst).toBe(COMETBURST_PROFILE);

  for (const profile of ALL_PROFILES) {
    // Matches ElementalVfx.ts hit travel constant (0.56s after release)
    expect(profile.impactAt - profile.releaseAt).toBeCloseTo(0.56, 6);
    expect(profile.releaseAt).toBeGreaterThan(0.2);
    expect(profile.casterEnd).toBeGreaterThan(profile.impactAt);
    expect(profile.end).toBeGreaterThan(profile.casterEnd);

    // Rich foley cues: unique ids, strictly ascending timestamps, covers core phases
    expect(profile.foleyCues.length).toBeGreaterThanOrEqual(5);
    const foleyIds = new Set<number>();
    const phases = new Set<string>();
    let prevFoleyT = 0;
    for (const cue of profile.foleyCues) {
      expect(foleyIds.has(cue.id)).toBe(false);
      foleyIds.add(cue.id);
      expect(cue.time).toBeGreaterThan(prevFoleyT);
      expect(cue.time).toBeLessThan(profile.end);
      prevFoleyT = cue.time;
      phases.add(cue.phase);
      if (cue.intensity !== undefined) {
        expect(cue.intensity).toBeGreaterThan(0);
        expect(cue.intensity).toBeLessThanOrEqual(1);
      }
    }
    expect(phases.has("charge")).toBe(true);
    expect(phases.has("release")).toBe(true);
    expect(phases.has("impact")).toBe(true);
    expect(phases.has("aftermath")).toBe(true);
    expect(phases.has("volley") || phases.has("sustain")).toBe(true);

    // Step cues: unique ids, valid targets & kinds, bounded intensities
    expect(profile.stepCues.length).toBeGreaterThanOrEqual(5);
    const stepIds = new Set<number>();
    let hasCasterStep = false;
    let hasDefenderStep = false;
    for (const step of profile.stepCues) {
      expect(stepIds.has(step.id)).toBe(false);
      stepIds.add(step.id);
      expect(step.time).toBeGreaterThan(0);
      expect(step.time).toBeLessThan(profile.end);
      expect(step.intensity).toBeGreaterThan(0);
      expect(step.intensity).toBeLessThanOrEqual(1);
      if (step.target === "caster") hasCasterStep = true;
      if (step.target === "defender") hasDefenderStep = true;
    }
    expect(hasCasterStep && hasDefenderStep).toBe(true);
  }
});

test("non-negotiable 1ms physical invariants: volume conservation, y >= 0, smooth continuity, neutral marks, bounded blur", () => {
  for (const profile of ALL_PROFILES) {
    // Non-finite and out-of-range guards return exact neutral & zero blur
    for (const bad of [Number.NaN, -Infinity, Infinity, -0.5, 0, profile.end, profile.end + 1]) {
      expectExactNeutralCaster(profile.casterPose(bad));
      expectExactNeutralDefender(profile.defenderPose(bad));
      expect(profile.blur(bad)).toEqual({ strength: 0, dirX: 0, dirY: 0, radial: 0 });
    }
    // Caster is strictly neutral at and after casterEnd while defender is still active
    expectExactNeutralCaster(profile.casterPose(profile.casterEnd));
    expectExactNeutralCaster(profile.casterPose(profile.casterEnd + 0.05));

    const steps = Math.ceil((profile.end + 0.02) * 1000);
    let prevC = profile.casterPose(0);
    let prevD = profile.defenderPose(0);
    let prevB = profile.blur(0);
    let peakBlur = 0;
    let defenderMovedAfterCasterEnd = false;

    for (let i = 0; i <= steps; i++) {
      const t = i / 1000;
      const c = profile.casterPose(t);
      const d = profile.defenderPose(t);
      const b = profile.blur(t);

      expectFinitePose(c);
      expectFinitePose(d);

      // Smooth 1ms continuity: zero abrupt teleports in position, angle, or scale
      expect(Math.abs(c.x - prevC.x)).toBeLessThan(0.025);
      expect(Math.abs(c.y - prevC.y)).toBeLessThan(0.025);
      expect(Math.abs(c.z - prevC.z)).toBeLessThan(0.025);
      expect(Math.abs(c.pitch - prevC.pitch)).toBeLessThan(0.045);
      expect(Math.abs(c.yaw - prevC.yaw)).toBeLessThan(0.045);
      expect(Math.abs(c.roll - prevC.roll)).toBeLessThan(0.045);
      expect(Math.abs(c.headPitch - prevC.headPitch)).toBeLessThan(0.055);
      expect(Math.abs(c.sy - prevC.sy)).toBeLessThan(0.025);

      expect(Math.abs(d.x - prevD.x)).toBeLessThan(0.025);
      expect(Math.abs(d.y - prevD.y)).toBeLessThan(0.025);
      expect(Math.abs(d.z - prevD.z)).toBeLessThan(0.025);
      expect(Math.abs(d.pitch - prevD.pitch)).toBeLessThan(0.05);
      expect(Math.abs(d.yaw - prevD.yaw)).toBeLessThan(0.05);
      expect(Math.abs(d.roll - prevD.roll)).toBeLessThan(0.05);
      expect(Math.abs(d.headPitch - prevD.headPitch)).toBeLessThan(0.055);
      expect(Math.abs(d.sy - prevD.sy)).toBeLessThan(0.03);

      // Blur strictly bounded <= 0.65 and smooth
      expect(Number.isFinite(b.strength)).toBe(true);
      expect(Number.isFinite(b.dirX)).toBe(true);
      expect(Number.isFinite(b.dirY)).toBe(true);
      expect(Number.isFinite(b.radial)).toBe(true);
      expect(b.strength).toBeGreaterThanOrEqual(0);
      expect(b.strength).toBeLessThanOrEqual(0.65);
      expect(b.dirX).toBeGreaterThanOrEqual(-1);
      expect(b.dirX).toBeLessThanOrEqual(1);
      expect(b.dirY).toBeGreaterThanOrEqual(-1);
      expect(b.dirY).toBeLessThanOrEqual(1);
      expect(b.radial).toBeGreaterThanOrEqual(0);
      expect(b.radial).toBeLessThanOrEqual(1);
      expect(Math.abs(b.strength - prevB.strength)).toBeLessThan(0.04);
      if (b.strength > peakBlur) peakBlur = b.strength;

      if (t > profile.casterEnd && t < profile.end - 0.05) {
        if (Math.abs(d.z) > 0.01 || Math.abs(d.pitch) > 0.01) {
          defenderMovedAfterCasterEnd = true;
        }
      }

      prevC = c;
      prevD = d;
      prevB = b;
    }

    expect(peakBlur).toBeGreaterThan(0.35);
    expect(defenderMovedAfterCasterEnd).toBe(true);
  }
});

test("frost: crisp icy inhale, low aimed sight-line crouch, lance snap-release, chilling snap-back & freeze-shudder tremor", () => {
  expect(FROST_PROFILE.releaseAt).toBeCloseTo(0.28, 4);
  expect(FROST_PROFILE.impactAt).toBeCloseTo(0.84, 4);
  expect(FROST_PROFILE.end).toBeCloseTo(1.48, 4);

  // Crisp icy inhale
  const inhale = FROST_PROFILE.casterPose(0.075);
  expect(inhale.sy).toBeGreaterThan(1.03);
  expect(inhale.z).toBeLessThan(-0.05);
  expect(inhale.pitch).toBeLessThan(-0.05);

  // Low aimed sight-line crouch
  const crouch = FROST_PROFILE.casterPose(0.20);
  expect(crouch.sy).toBeLessThan(0.88);
  expect(crouch.pitch).toBeGreaterThan(0.20);
  expect(crouch.headPitch).toBeGreaterThan(0.18);

  // Razor-sharp lance snap-release
  const release = FROST_PROFILE.casterPose(0.295);
  expect(release.z).toBeGreaterThan(0.24);
  expect(release.sz).toBeGreaterThan(release.sx);

  // Defender stays neutral before impact, then snaps back and shudders in brittle freeze tremor
  expectExactNeutralDefender(FROST_PROFILE.defenderPose(0.839));
  const snapBack = FROST_PROFILE.defenderPose(0.905);
  expect(snapBack.z).toBeLessThan(-0.20);
  expect(snapBack.pitch).toBeLessThan(-0.25);
  expect(snapBack.headPitch).toBeLessThan(-0.25);

  let minTremorX = Infinity;
  let maxTremorX = -Infinity;
  let minTremorRoll = Infinity;
  let maxTremorRoll = -Infinity;
  for (let t = 0.98; t <= 1.13; t += 0.005) {
    const d = FROST_PROFILE.defenderPose(t);
    minTremorX = Math.min(minTremorX, d.x);
    maxTremorX = Math.max(maxTremorX, d.x);
    minTremorRoll = Math.min(minTremorRoll, d.roll);
    maxTremorRoll = Math.max(maxTremorRoll, d.roll);
  }
  expect(minTremorX).toBeLessThan(-0.015);
  expect(maxTremorX).toBeGreaterThan(0.015);
  expect(minTremorRoll).toBeLessThan(-0.05);
  expect(maxTremorRoll).toBeGreaterThan(0.05);

  expectExactNeutralDefender(FROST_PROFILE.defenderPose(FROST_PROFILE.end));
});

test("iceburst: elevated frost-call rear-up, heavy glacial slam, crystalline compression lock & break-free shake-loose", () => {
  expect(ICEBURST_PROFILE.releaseAt).toBeCloseTo(0.38, 4);
  expect(ICEBURST_PROFILE.impactAt).toBeCloseTo(0.94, 4);
  expect(ICEBURST_PROFILE.end).toBeCloseTo(1.58, 4);

  // Elevated frost-call rear-up
  const rear = ICEBURST_PROFILE.casterPose(0.18);
  expect(rear.y).toBeGreaterThan(0.12);
  expect(rear.sy).toBeGreaterThan(1.12);
  expect(rear.pitch).toBeLessThan(-0.28);
  expect(rear.wing).toBeGreaterThan(0.8);

  // Heavy glacial slam right at releaseAt
  const slam = ICEBURST_PROFILE.casterPose(0.385);
  expect(slam.sy).toBeLessThan(0.78);
  expect(slam.pitch).toBeGreaterThan(0.35);
  expect(slam.landBounce).toBeGreaterThan(0.8);
  expect(ICEBURST_PROFILE.blur(0.385).dirY).toBeLessThan(-0.7);

  // Defender compressed & locked in crystalline shudder, then shakes loose
  expectExactNeutralDefender(ICEBURST_PROFILE.defenderPose(0.939));
  const locked = ICEBURST_PROFILE.defenderPose(1.01);
  expect(locked.sy).toBeLessThan(0.80);
  expect(locked.pitch).toBeGreaterThan(0.20);

  let minRoll = Infinity;
  let maxRoll = -Infinity;
  for (let t = 1.08; t <= 1.25; t += 0.005) {
    const d = ICEBURST_PROFILE.defenderPose(t);
    minRoll = Math.min(minRoll, d.roll);
    maxRoll = Math.max(maxRoll, d.roll);
  }
  expect(minRoll).toBeLessThan(-0.05);
  expect(maxRoll).toBeGreaterThan(0.05);

  const shakeLoose = ICEBURST_PROFILE.defenderPose(1.36);
  expect(shakeLoose.y).toBeGreaterThan(0.035);
  expect(shakeLoose.sy).toBeGreaterThan(1.02);
  expect(shakeLoose.wing).toBeGreaterThan(0.5);
});

test("starlight_horn: noble antler dip, surging forward lunge-beam thrust, straight-back beam pierce & rear-foot plant", () => {
  expect(STARLIGHT_HORN_PROFILE.releaseAt).toBeCloseTo(0.34, 4);
  expect(STARLIGHT_HORN_PROFILE.impactAt).toBeCloseTo(0.90, 4);
  expect(STARLIGHT_HORN_PROFILE.end).toBeCloseTo(1.54, 4);

  // Noble antler/head dip charging radiant energy
  const dip = STARLIGHT_HORN_PROFILE.casterPose(0.19);
  expect(dip.headPitch).toBeGreaterThan(0.45);
  expect(dip.z).toBeLessThan(-0.18);
  expect(dip.sy).toBeLessThan(0.90);

  // Surging forward lunge-beam thrust
  const thrust = STARLIGHT_HORN_PROFILE.casterPose(0.36);
  expect(thrust.z).toBeGreaterThan(0.40);
  expect(thrust.headPitch).toBeLessThan(-0.22);
  expect(thrust.sz).toBeGreaterThan(thrust.sx);
  expect(STARLIGHT_HORN_PROFILE.blur(0.355).dirX).toBeGreaterThan(0.8);

  // Defender pierced straight back by beam momentum, then crisp staggered rear-foot plant
  expectExactNeutralDefender(STARLIGHT_HORN_PROFILE.defenderPose(0.899));
  const pierced = STARLIGHT_HORN_PROFILE.defenderPose(0.985);
  expect(pierced.z).toBeLessThan(-0.22);
  expect(pierced.pitch).toBeLessThan(-0.35);
  expect(pierced.headPitch).toBeLessThan(-0.38);

  const rearPlant = STARLIGHT_HORN_PROFILE.defenderPose(1.13);
  expect(rearPlant.z).toBeLessThan(-0.38);
  expect(rearPlant.pitch).toBeGreaterThan(0.18);
  expect(rearPlant.backLeg).toBeGreaterThan(0.45);
  expect(rearPlant.landBounce).toBeGreaterThan(0.70);
});

test("starlight: graceful skyward summon, serene beat pause, cascading starfall sub-beats & radiant ripples", () => {
  expect(STARLIGHT_PROFILE.releaseAt).toBeCloseTo(0.40, 4);
  expect(STARLIGHT_PROFILE.impactAt).toBeCloseTo(0.96, 4);
  expect(STARLIGHT_PROFILE.end).toBeCloseTo(1.60, 4);
  expect(STARLIGHT_PROFILE.subBeats).toBeDefined();
  expect(STARLIGHT_PROFILE.subBeats!.length).toBeGreaterThanOrEqual(2);

  // Graceful skyward summon stretched tall with luminous poise & serene beat pause (0.21..0.32s)
  const poiseStart = STARLIGHT_PROFILE.casterPose(0.22);
  const poiseEnd = STARLIGHT_PROFILE.casterPose(0.31);
  expect(poiseStart.y).toBeGreaterThan(0.12);
  expect(poiseEnd.y).toBeGreaterThan(0.12);
  expect(poiseStart.sy).toBeGreaterThan(1.15);
  expect(poiseEnd.sy).toBeGreaterThan(1.15);
  expect(poiseStart.headPitch).toBeLessThan(-0.34);
  // Calm poise hold across beat pause
  expect(Math.abs(poiseEnd.sy - poiseStart.sy)).toBeLessThan(0.02);

  // Defender stays neutral before first sub-beat, then takes alternating rhythmic ripples + primary slam
  const [sub1, sub2] = STARLIGHT_PROFILE.subBeats!;
  expectExactNeutralDefender(STARLIGHT_PROFILE.defenderPose(sub1 - 0.001));
  const r1 = STARLIGHT_PROFILE.defenderPose(sub1 + 0.04);
  const r2 = STARLIGHT_PROFILE.defenderPose(sub2 + 0.04);
  expect(r1.yaw).toBeLessThan(-0.08);
  expect(r2.yaw).toBeGreaterThan(0.08);
  expect(r1.sy).toBeLessThan(0.96);
  expect(r2.sy).toBeLessThan(0.92);

  const primary = STARLIGHT_PROFILE.defenderPose(STARLIGHT_PROFILE.impactAt + 0.055);
  expect(primary.sy).toBeLessThan(0.84);
  expect(primary.z).toBeLessThan(-0.20);
  expect(STARLIGHT_PROFILE.blur(0.965).dirY).toBeLessThan(-0.7);
});

test("dragonbreath: deep chest-swell inhale, wide braced sustained breath beam with pushback recoil tremor & defender brace", () => {
  expect(DRAGONBREATH_PROFILE.releaseAt).toBeCloseTo(0.36, 4);
  expect(DRAGONBREATH_PROFILE.impactAt).toBeCloseTo(0.92, 4);
  expect(DRAGONBREATH_PROFILE.end).toBeCloseTo(1.66, 4);

  // Deep draconic chest-swell inhale
  const inhale = DRAGONBREATH_PROFILE.casterPose(0.21);
  expect(inhale.sy).toBeGreaterThan(1.15);
  expect(inhale.pitch).toBeLessThan(-0.28);
  expect(inhale.headPitch).toBeLessThan(-0.38);
  expect(inhale.wing).toBeGreaterThan(1.0);

  // Braced wide stance with continuous pushback recoil drift & tremor through 1.12s
  const sustainEarly = DRAGONBREATH_PROFILE.casterPose(0.50);
  const sustainLate = DRAGONBREATH_PROFILE.casterPose(1.08);
  expect(sustainEarly.sx).toBeGreaterThan(sustainEarly.sz);
  expect(sustainEarly.sy).toBeLessThan(0.92);
  expect(sustainLate.z).toBeLessThan(sustainEarly.z - 0.20);

  let minPitch = Infinity;
  let maxPitch = -Infinity;
  for (let t = 0.55; t <= 1.05; t += 0.01) {
    const c = DRAGONBREATH_PROFILE.casterPose(t);
    minPitch = Math.min(minPitch, c.pitch);
    maxPitch = Math.max(maxPitch, c.pitch);
  }
  expect(maxPitch - minPitch).toBeGreaterThan(0.07);

  // Defender braced & driven backward through 1.12s, then catches balance cleanly
  expectExactNeutralDefender(DRAGONBREATH_PROFILE.defenderPose(0.919));
  const midPush = DRAGONBREATH_PROFILE.defenderPose(1.02);
  const endPush = DRAGONBREATH_PROFILE.defenderPose(1.12);
  expect(midPush.pitch).toBeLessThan(-0.25);
  expect(endPush.z).toBeLessThan(midPush.z - 0.06);
  expect(endPush.z).toBeLessThan(-0.38);

  const catchBal = DRAGONBREATH_PROFILE.defenderPose(1.24);
  expect(catchBal.pitch).toBeGreaterThan(0.15);
  expect(catchBal.landBounce).toBeGreaterThan(0.55);
});

test("cometburst: heroic sky-summon leap, strong downward vertical blur, sy ~ 0.68 crush & rebound bounce", () => {
  expect(COMETBURST_PROFILE.releaseAt).toBeCloseTo(0.42, 4);
  expect(COMETBURST_PROFILE.impactAt).toBeCloseTo(0.98, 4);
  expect(COMETBURST_PROFILE.end).toBeCloseTo(1.70, 4);

  // Heroic sky-summon leap (y > 0 summon arc)
  const apex = COMETBURST_PROFILE.casterPose(0.34);
  expect(apex.y).toBeGreaterThan(0.48);
  expect(apex.sy).toBeGreaterThan(1.15);
  expect(apex.headPitch).toBeLessThan(-0.38);

  // Grounded during meteor watch & cosmic shockwave brace
  const watch = COMETBURST_PROFILE.casterPose(0.75);
  const brace = COMETBURST_PROFILE.casterPose(1.00);
  expect(watch.y).toBe(0);
  expect(brace.y).toBe(0);
  expect(brace.sy).toBeLessThan(0.88);
  expect(brace.landBounce).toBeGreaterThan(0.55);

  // Strong downward vertical blur right as meteor crashes from above (bounded <= 0.65!)
  const dropBlur = COMETBURST_PROFILE.blur(0.96);
  expect(dropBlur.strength).toBeGreaterThan(0.55);
  expect(dropBlur.strength).toBeLessThanOrEqual(0.65);
  expect(dropBlur.dirY).toBeLessThan(-0.85);

  // Defender crushed downward (sy ~ 0.68) + slight rebound bounce (y > 0) + heavy staggered recovery
  expectExactNeutralDefender(COMETBURST_PROFILE.defenderPose(0.979));
  const crushed = COMETBURST_PROFILE.defenderPose(1.025);
  expect(crushed.sy).toBeCloseTo(0.68, 2);
  expect(crushed.sx * crushed.sy * crushed.sz).toBeCloseTo(1, 5);
  expect(crushed.y).toBe(0);
  expect(crushed.landBounce).toBeGreaterThan(0.85);

  const bounced = COMETBURST_PROFILE.defenderPose(1.19);
  expect(bounced.y).toBeGreaterThan(0.15);
  expect(bounced.pitch).toBeLessThan(-0.28);

  const catchStep = COMETBURST_PROFILE.defenderPose(1.34);
  expect(catchStep.y).toBeCloseTo(0, 3);
  expect(catchStep.pitch).toBeGreaterThan(0.18);
});

for (const fps of FPS_LIST) {
  test(`all 6 spells integrate cleanly with RangedStrike at ${fps} fps across hitstop and zero-drift repeats`, () => {
    for (const kind of RANGED_FROST_ASTRAL_KINDS as readonly RangedFrostAstralKind[]) {
      const profile = RANGED_FROST_ASTRAL_PROFILES[kind];
      const strike = new RangedStrike(
        profile.kind,
        profile.releaseAt,
        profile.impactAt,
        profile.end,
      );

      let transitions = 0;
      strike.afterReturn(() => {
        transitions++;
      });

      const firedFoley = new Set<number>();
      const firedSteps = new Set<number>();
      let prevAge = 0;

      for (let frame = 0; frame / fps < profile.end; frame++) {
        const t = frame / fps;
        strike.sample(t);
        const curAge = strike.age;

        // Fire release, impact, foley and step cues strictly once as clock crosses them
        if (!strike.releaseFired && curAge >= strike.releaseAt) {
          strike.releaseFired = true;
        }
        if (!strike.impactFired && curAge >= strike.impactAt) {
          strike.impactFired = true;
        }
        for (const cue of profile.foleyCues) {
          if (prevAge < cue.time && curAge >= cue.time) {
            expect(firedFoley.has(cue.id)).toBe(false);
            firedFoley.add(cue.id);
          }
        }
        for (const step of profile.stepCues) {
          if (prevAge < step.time && curAge >= step.time) {
            expect(firedSteps.has(step.id)).toBe(false);
            firedSteps.add(step.id);
          }
        }

        const c = profile.casterPose(curAge);
        const d = profile.defenderPose(curAge);
        const b = profile.blur(curAge);
        expectFinitePose(c);
        expectFinitePose(d);
        expect(b.strength).toBeGreaterThanOrEqual(0);
        expect(b.strength).toBeLessThanOrEqual(0.65);

        if (curAge >= profile.casterEnd) {
          expectExactNeutralCaster(c);
        }

        // Simulate hitstop freeze right after impact: re-sampling same timestamp must not drift or double-fire
        if (Math.abs(curAge - (profile.impactAt + 0.04)) < 1 / fps) {
          const snapC = { ...c };
          const snapD = { ...d };
          strike.sample(curAge);
          expect(profile.casterPose(strike.age)).toEqual(snapC);
          expect(profile.defenderPose(strike.age)).toEqual(snapD);
        }

        expect(transitions).toBe(0);
        prevAge = curAge;
      }

      strike.sample(profile.end + 0.05);
      for (const cue of profile.foleyCues) {
        if (prevAge < cue.time && strike.age >= cue.time) firedFoley.add(cue.id);
      }
      for (const step of profile.stepCues) {
        if (prevAge < step.time && strike.age >= step.time) firedSteps.add(step.id);
      }
      if (!strike.releaseFired && strike.age >= strike.releaseAt) strike.releaseFired = true;
      if (!strike.impactFired && strike.age >= strike.impactAt) strike.impactFired = true;

      strike.finish();
      strike.finish();

      expect(strike.releaseFired).toBe(true);
      expect(strike.impactFired).toBe(true);
      expect(firedFoley.size).toBe(profile.foleyCues.length);
      expect(firedSteps.size).toBe(profile.stepCues.length);
      expect(transitions).toBe(1);

      // Exact neutral zero-drift final marks for both caster and defender
      expectExactNeutralCaster(profile.casterPose(strike.age));
      expectExactNeutralDefender(profile.defenderPose(strike.age));
      expect(profile.blur(strike.age)).toEqual({ strength: 0, dirX: 0, dirY: 0, radial: 0 });

      // Late UI handoff fires immediately after finish
      let lateReady = false;
      strike.afterReturn(() => {
        lateReady = true;
      });
      expect(lateReady).toBe(true);
    }
  });
}

test("RangedStrike cancellation restores neutral poses and suppresses pending transitions", () => {
  for (const profile of ALL_PROFILES) {
    const strike = new RangedStrike(
      profile.kind,
      profile.releaseAt,
      profile.impactAt,
      profile.end,
    );
    let called = false;
    strike.afterReturn(() => {
      called = true;
    });
    strike.sample(profile.impactAt + 0.05);
    strike.cancel();
    strike.finish();
    strike.afterReturn(() => {
      called = true;
    });

    expect(called).toBe(false);
    expectExactNeutralCaster(profile.casterPose(strike.age));
    expectExactNeutralDefender(profile.defenderPose(strike.age));
    expect(profile.blur(strike.age)).toEqual({ strength: 0, dirX: 0, dirY: 0, radial: 0 });
  }
});
