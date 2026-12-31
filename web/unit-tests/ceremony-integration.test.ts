import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  TAMER_THROW_END,
  TAMER_THROW_RELEASE,
  captureTargetPose,
  computeCaptureTimeline,
  sampleCaptureOrb,
  tamerThrowPose,
  type Vec3Like,
} from "../src/monsters/CaptureChoreography";
import {
  KO_END,
  KO_FOLEY_CUES,
  KO_PLAYER_END,
  KO_RECALL_AT,
  KO_STEP_CUES,
  KO_THUD_AT,
  KoFaintSequence,
  koBlur,
  koFaintPose,
  type KoRigKind,
} from "../src/monsters/KoFaint";
import {
  VICTORY_END,
  VICTORY_FOLEY_CUES,
  VICTORY_STEP_CUES,
  VICTORY_TAMER_END,
  victoryBloomPulse,
  victoryCheerPose,
  type VictoryRigKind,
} from "../src/monsters/VictoryChoreography";
import {
  ALL_CEREMONY_LIGHT_KINDS,
  ceremonyLightSpec,
} from "../src/monsters/ElementalVfx";
import { CEREMONY_AUDIO_PROFILES } from "../src/monsters/SoundEngine";
import { computeDynamicContactShadow } from "../src/monsters/CreatureActor";

const ALL_RIGS: readonly VictoryRigKind[] = [
  "tamer",
  "quadruped",
  "biped",
  "ent",
  "owl",
  "stag",
];

describe("Capture Orb end-to-end ceremony sync", () => {
  test("unified Capture Orb timeline aligns physics, bounces, wiggles, lighting, shadows, and audio profiles", () => {
    const fromPos: Vec3Like = { x: -2.55, y: 1.15, z: -1.5 };
    const landPos: Vec3Like = { x: 2.55, y: 0.1, z: -1.5 };

    // Tamer throw release aligns cleanly with orb launch and returns to exact neutral
    const releasePose = tamerThrowPose(TAMER_THROW_RELEASE, TAMER_THROW_END);
    expect(releasePose.armR).toBeLessThan(-1.3);
    expect(releasePose.z).toBeGreaterThan(0.15);
    expect(tamerThrowPose(TAMER_THROW_END, TAMER_THROW_END)).toMatchObject({
      x: 0,
      y: 0,
      z: 0,
      sx: 1,
      sy: 1,
      sz: 1,
    });

    // Catch (3 wiggles) & breakout (1-3 wiggles) timelines align with audio & lighting specs
    const catchTl = computeCaptureTimeline(true, 3);
    const breakoutTl = computeCaptureTimeline(false, 1);

    expect(catchTl.bounce1At).toBeLessThan(catchTl.bounce2At);
    expect(catchTl.bounce2At).toBeLessThan(catchTl.bounce3At);
    expect(catchTl.bounce3At).toBeLessThan(catchTl.dropEnd);
    expect(catchTl.wiggleStarts.length).toBe(3);
    expect(catchTl.clickAt).not.toBeNull();
    expect(catchTl.resultAt).toBeGreaterThan(catchTl.clickAt!);

    expect(breakoutTl.wiggleStarts.length).toBe(1);
    expect(breakoutTl.clickAt).toBeNull();
    expect(breakoutTl.resultAt).toBeGreaterThan(breakoutTl.wiggleEnd);

    // Audio profiles match 3 bounce steps + 3 escalating wiggle steps + absorb/click/breakout/fanfare
    expect(CEREMONY_AUDIO_PROFILES.captureOrb.bounce.steps.length).toBe(3);
    expect(CEREMONY_AUDIO_PROFILES.captureOrb.wiggle.steps.length).toBe(3);
    expect(CEREMONY_AUDIO_PROFILES.captureOrb.throw.sample.length).toBeGreaterThan(0);
    expect(CEREMONY_AUDIO_PROFILES.captureOrb.absorb.sample.length).toBeGreaterThan(0);
    expect(CEREMONY_AUDIO_PROFILES.captureOrb.catch_fanfare.sample.length).toBeGreaterThan(0);
    expect(CEREMONY_AUDIO_PROFILES.captureOrb.breakout.sample.length).toBeGreaterThan(0);

    // Lighting specs cover all capture beats
    expect(ceremonyLightSpec("capture_absorb").peakPower).toBeGreaterThan(3);
    expect(ceremonyLightSpec("capture_click").peakPower).toBeGreaterThan(3);
    expect(ceremonyLightSpec("capture_breakout").peakPower).toBeGreaterThan(3);

    // Dense sampling verifies shadow, blur, impactPulse, and volume conservation stay clean
    for (const tl of [catchTl, breakoutTl]) {
      for (let i = 0; i <= 120; i++) {
        const sec = (i / 120) * tl.duration;
        const s = sampleCaptureOrb(sec, tl, fromPos, landPos);
        expect(Number.isFinite(s.x)).toBe(true);
        expect(Number.isFinite(s.y)).toBe(true);
        expect(Number.isFinite(s.z)).toBe(true);
        expect(s.y).toBeGreaterThanOrEqual(landPos.y - 1e-6);
        expect(Math.abs(s.sx * s.sy * s.sz - 1)).toBeLessThan(1e-5);
        expect(s.shadowScale).toBeGreaterThan(0);
        expect(s.shadowOpacity).toBeGreaterThan(0);
        expect(s.shadowOpacity).toBeLessThanOrEqual(1);
        expect(s.blur.strength).toBeGreaterThanOrEqual(0);
        expect(s.blur.strength).toBeLessThanOrEqual(1);
        expect(s.impactPulse.amount).toBeGreaterThanOrEqual(0);
        expect(s.impactPulse.amount).toBeLessThanOrEqual(1);
      }
    }
  });

  test("captureTargetPose absorb & breakout drive dynamic contact shadows cleanly with zero NaNs", () => {
    for (const mode of ["absorb", "breakout"] as const) {
      for (let i = 0; i <= 20; i++) {
        const p = i / 20;
        const pose = captureTargetPose(p, mode);
        const shadow = computeDynamicContactShadow({
          poseX: 0,
          poseY: pose.y,
          poseZ: 0,
          poseSx: pose.sx,
          poseSy: pose.sy,
          poseSz: pose.sz,
          jumpHeight: 0,
          air: pose.y > 0.08 ? 1 : 0,
          landBounce: pose.landBounce,
          settleLean: 0,
          capturedState: 1 - pose.visScale,
          moodShadowOpacity: 0.64,
          shadowBaseW: 1.0,
          shadowBaseD: 1.0,
        });
        for (const val of Object.values(shadow)) {
          expect(Number.isFinite(val)).toBe(true);
        }
        expect(shadow.umbraY).toBeGreaterThan(0);
        expect(shadow.penumbraY).toBeGreaterThan(0);
      }
    }

    // Absorbed completely hides shadow cleanly
    const absorbedEnd = captureTargetPose(1, "absorb");
    expect(absorbedEnd.visScale).toBe(0);
    const hiddenShadow = computeDynamicContactShadow({
      poseX: 0,
      poseY: absorbedEnd.y,
      poseZ: 0,
      poseSx: absorbedEnd.sx,
      poseSy: absorbedEnd.sy,
      poseSz: absorbedEnd.sz,
      jumpHeight: 0,
      air: 1,
      landBounce: 0,
      settleLean: 0,
      capturedState: 1 - absorbedEnd.visScale,
      moodShadowOpacity: 0.64,
      shadowBaseW: 1.0,
      shadowBaseD: 1.0,
    });
    expect(hiddenShadow.umbraOpacity).toBe(0);
    expect(hiddenShadow.penumbraOpacity).toBe(0);

    // Breakout lands with cushioned sy ~ 0.74 and settles back to exact neutral
    const breakoutLand = captureTargetPose(0.49, "breakout");
    expect(breakoutLand.sy).toBeCloseTo(0.74, 2);
    expect(captureTargetPose(1, "breakout")).toMatchObject({
      y: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      visScale: 1,
    });
  });

  test("ElementalVfx.ts unifies spawnCaptureOrb on CaptureChoreography with strictly one resident PointLight", () => {
    const vfxSrc = readFileSync(
      resolve(import.meta.dir, "../src/monsters/ElementalVfx.ts"),
      "utf8",
    );
    const pointLightMatches = vfxSrc.match(/new\s+THREE\.PointLight\s*\(/g) ?? [];
    expect(pointLightMatches.length).toBe(1);
    expect(vfxSrc).toContain("computeCaptureTimeline");
    expect(vfxSrc).toContain("sampleCaptureOrb");
  });
});

describe("KoFaintSequence lifecycle, cancellation, cues, and reset invariants", () => {
  test("wild and player KO sequences fire all foley/step cues before completion and honor cancel/finish gating", () => {
    // Every KO cue sits strictly within both wild (KO_END) and player (KO_PLAYER_END) durations
    for (const cue of KO_FOLEY_CUES) {
      expect(cue.time).toBeGreaterThanOrEqual(0);
      expect(cue.time).toBeLessThan(KO_PLAYER_END);
      expect(cue.time).toBeLessThan(KO_END);
    }
    for (const cue of KO_STEP_CUES) {
      expect(cue.time).toBeGreaterThanOrEqual(0);
      expect(cue.time).toBeLessThan(KO_PLAYER_END);
      expect(cue.time).toBeLessThan(KO_END);
    }
    expect(KO_FOLEY_CUES.length).toBeLessThanOrEqual(30);
    expect(KO_STEP_CUES.length).toBeLessThanOrEqual(30);

    // Matching audio & VFX light profiles exist for every KO phase
    expect(CEREMONY_AUDIO_PROFILES.ko.stagger.sighNotes.length).toBeGreaterThan(0);
    expect(CEREMONY_AUDIO_PROFILES.ko.thud.heavy.subGain).toBeGreaterThan(
      CEREMONY_AUDIO_PROFILES.ko.thud.normal.subGain,
    );
    expect(CEREMONY_AUDIO_PROFILES.ko.recall.arpeggioNotes.length).toBeGreaterThan(0);
    expect(ceremonyLightSpec("ko_thud", true).peakPower).toBeGreaterThan(
      ceremonyLightSpec("ko_thud", false).peakPower,
    );
    expect(ceremonyLightSpec("ko_recall", true).peakPower).toBeGreaterThan(
      ceremonyLightSpec("ko_recall", false).peakPower,
    );

    // Lifecycle & cancel invariance for both wild and player sequences
    for (const isPlayer of [false, true]) {
      const seq = new KoFaintSequence(isPlayer);
      expect(seq.dur).toBe(isPlayer ? KO_PLAYER_END : KO_END);
      let handoffs = 0;
      seq.afterReturn(() => {
        handoffs += 1;
      });
      seq.sample(KO_THUD_AT);
      seq.sample(KO_RECALL_AT);
      expect(handoffs).toBe(0);
      seq.finish();
      seq.finish();
      expect(handoffs).toBe(1);
      expect(seq.isFinished).toBe(true);

      const cancelled = new KoFaintSequence(isPlayer);
      let cancelHandoffs = 0;
      cancelled.afterReturn(() => {
        cancelHandoffs += 1;
      });
      cancelled.sample(0.25);
      cancelled.cancel();
      cancelled.finish();
      cancelled.afterReturn(() => {
        cancelHandoffs += 1;
      });
      expect(cancelled.isCancelled).toBe(true);
      expect(cancelHandoffs).toBe(0);
    }
  });

  test("koFaintPose and koBlur drive NaN-safe dynamic contact shadows that vanish smoothly at recall end", () => {
    for (const rigKind of ALL_RIGS as readonly KoRigKind[]) {
      for (const isPlayer of [false, true]) {
        const endAt = isPlayer ? KO_PLAYER_END : KO_END;
        for (const t of [0, 0.14, KO_THUD_AT, KO_RECALL_AT, endAt]) {
          const pose = koFaintPose(t, { rigKind, isPlayer, mass: 1.8 });
          const blur = koBlur(t);
          expect(blur.strength).toBeGreaterThanOrEqual(0);
          expect(blur.strength).toBeLessThanOrEqual(0.35);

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
            capturedState: 1 - pose.visScale,
            moodShadowOpacity: 0.64,
            shadowBaseW: 1.0,
            shadowBaseD: 1.0,
          });
          for (const val of Object.values(shadow)) {
            expect(Number.isFinite(val)).toBe(true);
          }
          if (t >= endAt) {
            expect(pose.visScale).toBe(0);
            expect(shadow.umbraOpacity).toBe(0);
            expect(shadow.penumbraOpacity).toBe(0);
          }
        }
      }
    }
  });

  test("CreatureActor and MonsterGame wire KO faint, resetFaint, and all ceremony hooks cleanly", () => {
    const actorSrc = readFileSync(
      resolve(import.meta.dir, "../src/monsters/CreatureActor.ts"),
      "utf8",
    );
    expect(actorSrc).toContain('"ko"');
    expect(actorSrc).toContain("resetFaint");
    expect(actorSrc).toContain("koFaintPose");
    expect(actorSrc).toContain("tamerThrowPose");
    expect(actorSrc).toContain("captureTargetPose");
    expect(actorSrc).toContain("victoryCheerPose");

    const gameSrc = readFileSync(
      resolve(import.meta.dir, "../src/monsters/MonsterGame.ts"),
      "utf8",
    );
    expect(gameSrc).toContain("playActorKo");
    expect(gameSrc).toContain("triggerVictoryCheer");
    expect(gameSrc).toContain("playOrbBounce");
    expect(gameSrc).toContain("playKoFaint");
    expect(gameSrc).toContain("playVictorySparkle");
    expect(gameSrc).toContain("resetFaint()");

    const labSrc = readFileSync(
      resolve(import.meta.dir, "../src/monsters/VfxLab.ts"),
      "utf8",
    );
    expect(labSrc).toContain("prepareCeremony");
    expect(labSrc).toContain("triggerCeremonyAndStepTo");
    expect(labSrc).toContain('"capture_catch"');
    expect(labSrc).toContain('"capture_breakout"');
    expect(labSrc).toContain('"ko_wild"');
    expect(labSrc).toContain('"victory"');
  });
});

describe("Victory celebration rig, bloom, shadow, and audio parity", () => {
  test("victoryCheerPose, bloom pulse, cues, lighting, and audio align across all 6 rigs", () => {
    expect(ALL_CEREMONY_LIGHT_KINDS).toContain("victory_burst");
    const vLight = ceremonyLightSpec("victory_burst");
    expect(vLight.peakPower).toBeGreaterThan(3);

    expect(CEREMONY_AUDIO_PROFILES.victory.sparkle.glintNotes.length).toBeGreaterThan(0);
    expect(CEREMONY_AUDIO_PROFILES.victory.victory_fanfare.sample.length).toBeGreaterThan(0);
    expect(VICTORY_FOLEY_CUES.some((c) => c.phase === "sparkle")).toBe(true);
    expect(VICTORY_STEP_CUES.length).toBeGreaterThanOrEqual(4);
    expect(VICTORY_FOLEY_CUES.length).toBeLessThanOrEqual(30);
    expect(VICTORY_STEP_CUES.length).toBeLessThanOrEqual(30);

    for (const rig of ALL_RIGS) {
      const dur = rig === "tamer" ? VICTORY_TAMER_END : VICTORY_END;
      for (let i = 0; i <= 24; i++) {
        const t = (i / 24) * dur;
        const pose = victoryCheerPose(t, rig, dur);
        expect(Math.abs(pose.sx * pose.sy * pose.sz - 1)).toBeLessThan(1e-5);
        expect(pose.y).toBeGreaterThanOrEqual(0);

        const bloom = victoryBloomPulse(t);
        expect(bloom).toBeGreaterThanOrEqual(0);
        expect(bloom).toBeLessThanOrEqual(0.42);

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
        for (const val of Object.values(shadow)) {
          expect(Number.isFinite(val)).toBe(true);
        }
        expect(shadow.umbraY).toBeGreaterThan(0);
        expect(shadow.penumbraY).toBeGreaterThan(0);
      }

      // Exact neutral 0 mark at completion
      expect(victoryCheerPose(dur, rig, dur)).toMatchObject({
        x: 0,
        y: 0,
        z: 0,
        sx: 1,
        sy: 1,
        sz: 1,
      });
    }
  });
});
