import { describe, expect, test } from "bun:test";
import {
  ALL_RANGED_SPELLS,
  RANGED_SPELL_PROFILES,
  RangedStrike,
  createRangedStrike,
  isRangedSpellKind,
  rangedSpellProfile,
  type RangedSpellKind,
} from "../src/monsters/RangedRegistry";
import {
  rangedSpellImpactDelay,
  rangedSpellLightSpec,
} from "../src/monsters/ElementalVfx";
import { RANGED_AUDIO_PROFILES } from "../src/monsters/SoundEngine";
import { computeDynamicContactShadow } from "../src/monsters/CreatureActor";

describe("RangedRegistry and 18-spell end-to-end integration", () => {
  test("RANGED_SPELL_PROFILES covers all 18 ALL_RANGED_SPELLS with exact impactAt === releaseAt + rangedSpellImpactDelay(kind)", () => {
    expect(ALL_RANGED_SPELLS.length).toBe(18);
    expect(Object.keys(RANGED_SPELL_PROFILES).sort()).toEqual(
      [...ALL_RANGED_SPELLS].sort(),
    );

    for (const kind of ALL_RANGED_SPELLS) {
      expect(isRangedSpellKind(kind)).toBe(true);
      const profile = rangedSpellProfile(kind);
      expect(profile).toBeDefined();
      expect(profile!.kind).toBe(kind);

      const expectedImpactAt = profile!.releaseAt + rangedSpellImpactDelay(kind);
      expect(Math.abs(profile!.impactAt - expectedImpactAt)).toBeLessThan(1e-6);

      expect(profile!.releaseAt).toBeGreaterThan(0);
      expect(profile!.impactAt).toBeGreaterThan(profile!.releaseAt);
      expect(profile!.casterEnd).toBeGreaterThan(profile!.releaseAt);
      expect(profile!.end).toBeGreaterThan(profile!.impactAt);
      expect(profile!.casterEnd).toBeLessThan(profile!.end);
    }
  });

  test("createRangedStrike returns active RangedStrike for all 18 ranged spells and undefined for melee/unknown kinds", () => {
    for (const kind of ALL_RANGED_SPELLS) {
      const profile = RANGED_SPELL_PROFILES[kind];
      const strike = createRangedStrike(kind);
      expect(strike).toBeInstanceOf(RangedStrike);
      expect(strike!.isActive).toBe(true);
      expect(strike!.isFinished).toBe(false);
      expect(strike!.isCancelled).toBe(false);
      expect(strike!.kind).toBe(kind);
      expect(strike!.releaseAt).toBe(profile.releaseAt);
      expect(strike!.impactAt).toBe(profile.impactAt);
      expect(strike!.end).toBe(profile.end);
      expect(strike!.age).toBe(0);
      expect(strike!.releaseFired).toBe(false);
      expect(strike!.impactFired).toBe(false);
    }

    for (const nonRanged of [
      "tackle",
      "scratch",
      "quick_dash",
      "peck",
      "bite",
      "tail_whip",
      "body_slam",
      "horn_ram",
      "pounce",
      "uppercut",
      "unknown_spell",
      "",
    ]) {
      expect(isRangedSpellKind(nonRanged)).toBe(false);
      expect(rangedSpellProfile(nonRanged)).toBeUndefined();
      expect(createRangedStrike(nonRanged)).toBeUndefined();
    }
  });

  test("RangedStrike lifecycle handles afterReturn, finish, cancel, and hitstop monotonic sampling cleanly", () => {
    for (const kind of ALL_RANGED_SPELLS) {
      const strike = createRangedStrike(kind)!;
      let handoffCalls = 0;
      strike.afterReturn(() => {
        handoffCalls += 1;
      });

      // Normal monotonic progression & hitstop slowdown (small dt / repeated samples never regress clock)
      strike.sample(strike.releaseAt);
      expect(strike.age).toBe(strike.releaseAt);
      strike.sample(strike.releaseAt - 0.05);
      expect(strike.age).toBe(strike.releaseAt);

      // Hitstop freeze frame right after impact
      strike.sample(strike.impactAt + 0.002);
      strike.sample(strike.impactAt + 0.002);
      expect(strike.age).toBeCloseTo(strike.impactAt + 0.002, 6);
      expect(handoffCalls).toBe(0);

      // Finish fires pending handoff exactly once and settles clock to end
      strike.finish();
      strike.finish();
      expect(strike.isFinished).toBe(true);
      expect(strike.isActive).toBe(false);
      expect(strike.age).toBe(strike.end);
      expect(handoffCalls).toBe(1);

      // Late afterReturn callback on already-finished strike invokes immediately
      let lateCalls = 0;
      strike.afterReturn(() => {
        lateCalls += 1;
      });
      expect(lateCalls).toBe(1);

      // Cancellation drops pending handoffs and prevents subsequent finish or sampling from firing
      const cancelled = createRangedStrike(kind)!;
      let cancelledCalls = 0;
      cancelled.afterReturn(() => {
        cancelledCalls += 1;
      });
      cancelled.sample(cancelled.releaseAt * 0.5);
      cancelled.cancel();
      cancelled.sample(cancelled.end + 1);
      cancelled.finish();
      expect(cancelled.isCancelled).toBe(true);
      expect(cancelled.isActive).toBe(false);
      expect(cancelled.age).toBe(cancelled.end);
      expect(cancelledCalls).toBe(0);
    }
  });

  test("every ranged spell settles caster before defender and aligns with VFX lighting and audio profiles", () => {
    const audioKeys = Object.keys(RANGED_AUDIO_PROFILES).sort();
    expect(audioKeys).toEqual([...ALL_RANGED_SPELLS].sort());

    for (const kind of ALL_RANGED_SPELLS as readonly RangedSpellKind[]) {
      const profile = RANGED_SPELL_PROFILES[kind];

      // Defender settles strictly after caster
      expect(profile.casterEnd).toBeLessThan(profile.end);

      // Neutral exact 0 marks at start and end for both caster and defender
      expect(profile.casterPose(0)).toMatchObject({ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1 });
      expect(profile.casterPose(profile.casterEnd)).toMatchObject({ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1 });
      expect(profile.casterPose(profile.end)).toMatchObject({ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1 });
      expect(profile.defenderPose(0)).toMatchObject({ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1 });
      expect(profile.defenderPose(profile.end)).toMatchObject({ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1 });

      // Sub-beats (if any) occur within (releaseAt, end) in strictly ascending order
      if (profile.subBeats) {
        let prev = profile.releaseAt;
        for (const sb of profile.subBeats) {
          expect(sb).toBeGreaterThan(prev);
          expect(sb).toBeLessThan(profile.end);
          prev = sb;
        }
      }

      // Cue bitmask safety (<= 30 cues each)
      expect(profile.foleyCues.length).toBeGreaterThan(0);
      expect(profile.foleyCues.length).toBeLessThanOrEqual(30);
      expect(profile.stepCues.length).toBeLessThanOrEqual(30);

      // VFX 3-phase resident lighting spec exists and is valid
      const lightSpec = rangedSpellLightSpec(kind);
      expect(lightSpec.chargeIntensity).toBeGreaterThan(0);
      expect(lightSpec.impactIntensity).toBeGreaterThan(lightSpec.chargeIntensity);
      expect(lightSpec.impactDuration).toBeGreaterThan(0);
      expect(lightSpec.tintHex).toBeGreaterThan(0);

      // Multi-phase audio profile exists with charge, release, impact, aftermath
      const audioProfile = RANGED_AUDIO_PROFILES[kind];
      expect(audioProfile).toBeDefined();
      expect(audioProfile.charge.sample.length).toBeGreaterThan(0);
      expect(audioProfile.release.sample.length).toBeGreaterThan(0);
      expect(audioProfile.impact.sample.length).toBeGreaterThan(0);
      expect(audioProfile.aftermath.sample.length).toBeGreaterThan(0);

      // Dynamic contact shadow stays NaN-safe across caster & defender peak poses
      const cPose = profile.casterPose(profile.releaseAt);
      const dPose = profile.defenderPose(profile.impactAt + 0.06);
      for (const pose of [cPose, dPose]) {
        const shadow = computeDynamicContactShadow({
          poseX: pose.x,
          poseY: pose.y,
          poseZ: pose.z,
          poseSx: pose.sx,
          poseSy: pose.sy,
          poseSz: pose.sz,
          jumpHeight: 0,
          air: pose.y > 0.08 ? 1 : 0,
          landBounce: pose.landBounce,
          settleLean: 0,
          capturedState: 0,
          moodShadowOpacity: 0.64,
          shadowBaseW: 1.0,
          shadowBaseD: 1.0,
        });
        for (const v of Object.values(shadow)) {
          expect(Number.isFinite(v)).toBe(true);
        }
        expect(shadow.umbraY).toBeGreaterThan(0);
        expect(shadow.penumbraY).toBeGreaterThan(0);
      }
    }
  });
});
