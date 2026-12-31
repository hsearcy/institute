import { describe, expect, test } from "bun:test";
import { Vector3 } from "three";
import { BITE_END, BITE_HIT } from "../src/monsters/Bite";
import {
  BODY_SLAM_END,
  BODY_SLAM_HIT,
  BodySlamRecovery,
  bodySlamDefenderPose,
  bodySlamLift,
  bodySlamPose,
} from "../src/monsters/BodySlam";
import { CloseStrike, closeStrikeFor, type CloseStrikeKind } from "../src/monsters/CloseStrike";
import { computeDynamicContactShadow } from "../src/monsters/CreatureActor";
import {
  HORN_RAM_END,
  HORN_RAM_HIT,
  HornRamRecovery,
  hornRamDefenderPose,
  hornRamPose,
} from "../src/monsters/HornRam";
import { PECK_END, PECK_HIT, PECK_JAB1, peckDefender } from "../src/monsters/Peck";
import { POUNCE_END, POUNCE_HIT, pounceDefenderPose } from "../src/monsters/Pounce";
import { QUICK_DASH_END, QUICK_DASH_HIT, quickDashDefender } from "../src/monsters/QuickDash";
import { SCRATCH_END, SCRATCH_LEAD } from "../src/monsters/Scratch";
import { TACKLE_END, TACKLE_HIT, TackleRecovery } from "../src/monsters/Tackle";
import { TAIL_WHIP_END, TAIL_WHIP_HIT, tailWhipDefender } from "../src/monsters/TailWhip";
import { UPPERCUT_END, UPPERCUT_HIT, uppercutDefenderPose, uppercutPose } from "../src/monsters/Uppercut";

const EXPECTED_CLOSE_STRIKES: Record<CloseStrikeKind, { start: number; end: number }> = {
  scratch: { start: SCRATCH_LEAD, end: SCRATCH_END },
  bite: { start: BITE_HIT, end: BITE_END },
  quick_dash: { start: QUICK_DASH_HIT, end: QUICK_DASH_END },
  peck: { start: PECK_JAB1, end: PECK_END },
  tail_whip: { start: TAIL_WHIP_HIT, end: TAIL_WHIP_END },
  pounce: { start: POUNCE_HIT, end: POUNCE_END },
  uppercut: { start: UPPERCUT_HIT, end: UPPERCUT_END },
};

describe("CloseStrike integration across all 7 non-shove strikes", () => {
  test("closeStrikeFor returns exact timing bounds and flankSign for all 7 local-pose strikes", () => {
    const kinds = Object.keys(EXPECTED_CLOSE_STRIKES) as CloseStrikeKind[];
    expect(kinds.length).toBe(7);

    for (const kind of kinds) {
      const expected = EXPECTED_CLOSE_STRIKES[kind];

      const defaultStrike = closeStrikeFor(kind);
      expect(defaultStrike).toBeInstanceOf(CloseStrike);
      expect(defaultStrike!.kind).toBe(kind);
      expect(defaultStrike!.start).toBe(expected.start);
      expect(defaultStrike!.end).toBe(expected.end);
      expect(defaultStrike!.flankSign).toBe(1);
      expect(defaultStrike!.end).toBeGreaterThan(defaultStrike!.start);

      const negFlank = closeStrikeFor(kind, -1);
      expect(negFlank).toBeInstanceOf(CloseStrike);
      expect(negFlank!.flankSign).toBe(-1);
      expect(negFlank!.start).toBe(expected.start);
      expect(negFlank!.end).toBe(expected.end);
    }
  });

  test("closeStrikeFor returns undefined for world-displacing shoves and unknown kinds", () => {
    for (const kind of ["tackle", "body_slam", "horn_ram", "fireball", "", undefined]) {
      expect(closeStrikeFor(kind)).toBeUndefined();
    }
  });

  test("CloseStrike lifecycle gates afterReturn cleanly on finish and drops callbacks on cancel", () => {
    for (const kind of Object.keys(EXPECTED_CLOSE_STRIKES) as CloseStrikeKind[]) {
      const completed = closeStrikeFor(kind, -1)!;
      let finishCalls = 0;
      completed.afterReturn(() => finishCalls++);
      completed.age = (completed.start + completed.end) * 0.5;
      expect(finishCalls).toBe(0);
      completed.finish();
      completed.finish();
      expect(finishCalls).toBe(1);

      const cancelled = closeStrikeFor(kind, 1)!;
      let cancelCalls = 0;
      cancelled.afterReturn(() => cancelCalls++);
      cancelled.age = cancelled.start + 0.1;
      cancelled.cancel();
      cancelled.finish();
      expect(cancelled.age).toBe(cancelled.end);
      expect(cancelCalls).toBe(0);
    }
  });

  test("all 5 new CloseStrike defender poses activate after start and settle to neutral at end", () => {
    // Quick Dash respects flankSign symmetry
    const qdPos = quickDashDefender(QUICK_DASH_HIT + 0.08, 1);
    const qdNeg = quickDashDefender(QUICK_DASH_HIT + 0.08, -1);
    expect(qdPos.x).toBeCloseTo(-qdNeg.x, 6);
    expect(qdPos.yaw).toBeCloseTo(-qdNeg.yaw, 6);
    expect(quickDashDefender(QUICK_DASH_END, 1)).toMatchObject({ x: 0, y: 0, z: 0, sy: 1 });

    // Peck reacts across Jab 1, Jab 2, and Jab 3 finisher then settles cleanly
    expect(Math.abs(peckDefender(PECK_JAB1 + 0.04).headYaw)).toBeGreaterThan(0.15);
    expect(peckDefender(PECK_HIT + 0.08).z).toBeLessThan(-0.15);
    expect(peckDefender(PECK_END)).toMatchObject({ x: 0, y: 0, z: 0, sy: 1 });

    // Tail Whip respects flankSign tangential direction
    const twPos = tailWhipDefender(TAIL_WHIP_HIT + 0.09, 1);
    const twNeg = tailWhipDefender(TAIL_WHIP_HIT + 0.09, -1);
    expect(twPos.x).toBeCloseTo(-twNeg.x, 6);
    expect(twPos.yaw).toBeCloseTo(-twNeg.yaw, 6);
    expect(tailWhipDefender(TAIL_WHIP_END, 1)).toMatchObject({ x: 0, y: 0, z: 0, sy: 1 });

    // Pounce pins downward then kicks back and settles cleanly
    expect(pounceDefenderPose(POUNCE_HIT + 0.04).sy).toBeLessThan(0.8);
    expect(pounceDefenderPose(POUNCE_END)).toMatchObject({ x: 0, y: 0, z: 0, sy: 1 });

    // Uppercut pops defender airborne then settles cleanly
    expect(uppercutDefenderPose(UPPERCUT_HIT + 0.09).y).toBeGreaterThan(0.2);
    expect(uppercutDefenderPose(UPPERCUT_END)).toMatchObject({ x: 0, y: 0, z: 0, sy: 1 });
  });
});

describe("World-displacing strike recovery wiring (Tackle, Body Slam, Horn Ram)", () => {
  const flatGround = (x: number, z: number) => 0.25 + x * 0.02 - z * 0.01;

  test("TackleRecovery, BodySlamRecovery, and HornRamRecovery share consistent lifecycle and home restoration", () => {
    const cases = [
      {
        name: "tackle",
        hit: TACKLE_HIT,
        end: TACKLE_END,
        make: (from: Vector3, mark: Vector3, foot: Vector3, blocked: (p: Vector3) => boolean) =>
          new TackleRecovery(from, mark, foot, flatGround, blocked, () => {}),
      },
      {
        name: "body_slam",
        hit: BODY_SLAM_HIT,
        end: BODY_SLAM_END,
        make: (from: Vector3, mark: Vector3, foot: Vector3, blocked: (p: Vector3) => boolean) =>
          new BodySlamRecovery(from, mark, foot, flatGround, blocked, () => {}),
      },
      {
        name: "horn_ram",
        hit: HORN_RAM_HIT,
        end: HORN_RAM_END,
        make: (from: Vector3, mark: Vector3, foot: Vector3, blocked: (p: Vector3) => boolean) =>
          new HornRamRecovery(from, mark, foot, flatGround, blocked, () => {}),
      },
    ] as const;

    for (const c of cases) {
      const from = new Vector3(-2.5, flatGround(-2.5, 0), 0);
      const mark = new Vector3(2.5, flatGround(2.5, 0), 0);
      const foot = mark.clone();

      const open = c.make(from, mark, foot, () => false);
      expect(open.room).toBe(1);
      let ready = 0;
      open.afterReturn(() => ready++);

      open.sample(c.hit + 0.22);
      expect(foot.x).toBeGreaterThan(mark.x + 0.15);
      expect(foot.y).toBeCloseTo(flatGround(foot.x, foot.z), 5);
      expect(ready).toBe(0);

      // Defender walks home before finish
      open.sample(c.end - 0.18);
      expect(open.speed).toBeGreaterThan(0);

      open.sample(c.end);
      open.finish();
      expect(foot.equals(mark)).toBe(true);
      expect(open.speed).toBe(0);
      expect(ready).toBe(1);

      // Wall directly behind defender clamps room to 0 and cancel restores home without firing callback
      const blockedFoot = mark.clone();
      const blockedRec = c.make(from, mark, blockedFoot, () => true);
      expect(blockedRec.room).toBe(0);
      let cancelledCalls = 0;
      blockedRec.afterReturn(() => cancelledCalls++);
      blockedRec.sample(c.hit + 0.2);
      expect(blockedFoot.equals(mark)).toBe(true);
      blockedRec.cancel();
      blockedRec.finish();
      expect(cancelledCalls).toBe(0);
    }

    // Defender poses for Body Slam and Horn Ram align with their strike windows
    expect(bodySlamDefenderPose(BODY_SLAM_HIT + 0.04, 1).sy).toBeLessThan(0.75);
    expect(bodySlamDefenderPose(BODY_SLAM_END, 1)).toMatchObject({ x: 0, y: 0, z: 0, sy: 1 });
    expect(hornRamDefenderPose(HORN_RAM_HIT + 0.08, 1).y).toBeGreaterThan(0.15);
    expect(hornRamDefenderPose(HORN_RAM_END, 1)).toMatchObject({ x: 0, y: 0, z: 0, sy: 1 });
  });
});

describe("Dynamic contact shadows (footprint, squash/stretch, altitude lift, touchdown, NaN safety)", () => {
  const baseInput = {
    poseX: 0,
    poseY: 0,
    poseZ: 0,
    poseSx: 1,
    poseSy: 1,
    poseSz: 1,
    jumpHeight: 0,
    air: 0,
    landBounce: 0,
    settleLean: 0,
    capturedState: 0,
    moodShadowOpacity: 0.68,
    shadowBaseW: 1.0,
    shadowBaseD: 1.0,
    pawBoost: 0.88,
  };

  test("tracks local recoil & lateral stagger offsets accurately on the ground plane", () => {
    const neutral = computeDynamicContactShadow(baseInput);
    const offset = computeDynamicContactShadow({
      ...baseInput,
      poseX: 0.28,
      poseZ: -0.34,
    });

    expect(neutral.penumbraX).toBe(0);
    expect(neutral.penumbraZ).toBe(0);
    expect(offset.penumbraX).toBeGreaterThan(0.22);
    expect(offset.penumbraZ).toBeLessThan(-0.28);
    expect(offset.umbraX).toBeGreaterThan(0.24);
    expect(offset.umbraZ).toBeLessThan(-0.3);
    expect(offset.pawOffsetX).toBeGreaterThan(0.25);
    expect(offset.pawOffsetZ).toBeLessThan(-0.31);
    expect(offset.penumbraY).toBeCloseTo(0.012, 6);
    expect(offset.umbraY).toBeCloseTo(0.018, 6);
  });

  test("widens on pancake squash (Body Slam) and tightens on vertical stretch (Uppercut)", () => {
    const neutral = computeDynamicContactShadow(baseInput);
    const slamImpact = bodySlamPose(BODY_SLAM_HIT);
    const pancake = computeDynamicContactShadow({
      ...baseInput,
      poseSx: slamImpact.sx,
      poseSy: slamImpact.sy,
      poseSz: slamImpact.sz,
      landBounce: slamImpact.landBounce,
    });

    const upperRise = uppercutPose(UPPERCUT_HIT);
    const stretched = computeDynamicContactShadow({
      ...baseInput,
      poseSx: upperRise.sx,
      poseSy: upperRise.sy,
      poseSz: upperRise.sz,
    });

    // Pancake widens both umbra and penumbra and darkens crisply on heavy touchdown
    expect(pancake.umbraScaleX).toBeGreaterThan(neutral.umbraScaleX * 1.25);
    expect(pancake.penumbraScaleX).toBeGreaterThan(neutral.penumbraScaleX * 1.25);
    expect(pancake.umbraOpacity).toBeGreaterThan(neutral.umbraOpacity);
    expect(pancake.umbraOpacity).toBeLessThanOrEqual(0.94);
    expect(pancake.penumbraOpacity).toBeLessThanOrEqual(0.72);
    expect(pancake.pawOpacity).toBeLessThanOrEqual(0.88);

    // Skyward stretch tightens footprint cleanly
    expect(stretched.umbraScaleX).toBeLessThan(neutral.umbraScaleX * 0.94);
    expect(stretched.penumbraScaleX).toBeLessThan(neutral.penumbraScaleX * 0.94);
  });

  test("softens & contracts umbra while widening penumbra during high vaults without underground clipping", () => {
    const neutral = computeDynamicContactShadow(baseInput);
    const apexLift = bodySlamLift(0.54, false);
    expect(apexLift).toBeGreaterThan(1.15);

    const vaulted = computeDynamicContactShadow({
      ...baseInput,
      jumpHeight: apexLift,
      air: 1,
    });

    // Umbra shrinks and softens strongly; penumbra expands slightly while fading softly
    expect(vaulted.umbraScaleX).toBeLessThan(neutral.umbraScaleX * 0.72);
    expect(vaulted.umbraOpacity).toBeLessThan(neutral.umbraOpacity * 0.55);
    expect(vaulted.penumbraScaleX).toBeGreaterThan(neutral.penumbraScaleX * 1.08);
    expect(vaulted.penumbraOpacity).toBeLessThan(neutral.penumbraOpacity * 0.65);

    // World Y relative to terrain = jumpHeight + shadowY must remain strictly > 0 (never underground!)
    expect(vaulted.penumbraY + apexLift).toBeCloseTo(0.012, 6);
    expect(vaulted.umbraY + apexLift).toBeCloseTo(0.018, 6);

    // Airborne local-pose pop (Uppercut defender) also softens shadow cleanly
    const popped = computeDynamicContactShadow({
      ...baseInput,
      poseY: 0.3,
    });
    expect(popped.totalLift).toBeCloseTo(0.3, 6);
    expect(popped.umbraOpacity).toBeLessThan(neutral.umbraOpacity);
    expect(popped.umbraScaleX).toBeLessThan(neutral.umbraScaleX);
  });

  test("remains completely NaN-safe and bounded across extreme and invalid inputs", () => {
    const extreme = computeDynamicContactShadow({
      poseX: Number.NaN,
      poseY: Number.NEGATIVE_INFINITY,
      poseZ: Number.POSITIVE_INFINITY,
      poseSx: Number.NaN,
      poseSy: 0,
      poseSz: -5,
      jumpHeight: -10,
      air: Number.NaN,
      landBounce: 99,
      settleLean: Number.POSITIVE_INFINITY,
      capturedState: Number.NaN,
      moodShadowOpacity: 5,
      shadowBaseW: -2,
      shadowBaseD: Number.NaN,
      pawBoost: Number.NaN,
    });

    for (const val of Object.values(extreme)) {
      expect(Number.isFinite(val)).toBe(true);
    }
    expect(extreme.penumbraScaleX).toBeGreaterThan(0);
    expect(extreme.umbraScaleX).toBeGreaterThan(0);
    expect(extreme.penumbraOpacity).toBeGreaterThanOrEqual(0);
    expect(extreme.penumbraOpacity).toBeLessThanOrEqual(0.72);
    expect(extreme.umbraOpacity).toBeGreaterThanOrEqual(0);
    expect(extreme.umbraOpacity).toBeLessThanOrEqual(0.94);
    expect(extreme.pawOpacity).toBeGreaterThanOrEqual(0);
    expect(extreme.pawOpacity).toBeLessThanOrEqual(0.88);
    expect(extreme.penumbraY).toBeGreaterThan(0);
    expect(extreme.umbraY).toBeGreaterThan(0);

    // Fully captured creature hides shadow completely
    const captured = computeDynamicContactShadow({
      ...baseInput,
      capturedState: 1,
    });
    expect(captured.penumbraOpacity).toBe(0);
    expect(captured.umbraOpacity).toBe(0);
    expect(captured.pawOpacity).toBe(0);
  });
});
