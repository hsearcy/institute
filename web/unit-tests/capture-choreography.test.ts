import { expect, test } from "bun:test";
import {
  CAPTURE_ABSORB_END,
  CAPTURE_BOUNCE_1_AT,
  CAPTURE_BOUNCE_2_AT,
  CAPTURE_BOUNCE_3_AT,
  CAPTURE_CATCH_HOLD,
  CAPTURE_DROP_END,
  CAPTURE_HOVER_HEIGHT,
  CAPTURE_THROW_APEX,
  CAPTURE_THROW_END,
  TAMER_THROW_END,
  TAMER_THROW_RELEASE,
  captureTargetPose,
  computeCaptureTimeline,
  neutralCaptureTargetPose,
  neutralTamerThrowPose,
  sampleCaptureOrb,
  tamerThrowPose,
  type Vec3Like,
} from "../src/monsters/CaptureChoreography";

const FROM_POS: Vec3Like = { x: -3.2, y: 1.12, z: -2.4 };
const LAND_POS: Vec3Like = { x: 1.8, y: 0.35, z: 2.1 };
const FPS_RATES = [8, 15, 30, 60, 144] as const;

function angleDelta(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function assertAllFinite(obj: Record<string, unknown>, label: string) {
  for (const [key, val] of Object.entries(obj)) {
    if (typeof val === "number") {
      expect(Number.isFinite(val), `${label}.${key} must be finite`).toBe(true);
    } else if (val && typeof val === "object") {
      assertAllFinite(val as Record<string, unknown>, `${label}.${key}`);
    }
  }
}

// ---------------------------------------------------------------------------
// 1. Athletic Tamer Throw
// ---------------------------------------------------------------------------

test("tamerThrowPose hits pitcher wind-up, 0.34s whip snap, brake plant, and exact neutral marks", () => {
  expect(TAMER_THROW_RELEASE).toBe(0.34);
  expect(TAMER_THROW_END).toBe(0.96);

  // Exact neutral at start and end
  expect(tamerThrowPose(0)).toEqual(neutralTamerThrowPose());
  expect(tamerThrowPose(-0.25)).toEqual(neutralTamerThrowPose());
  expect(tamerThrowPose(TAMER_THROW_END)).toEqual(neutralTamerThrowPose());
  expect(tamerThrowPose(TAMER_THROW_END + 0.5)).toEqual(neutralTamerThrowPose());

  // Phase 1 (0..0.24s): Coiled pitcher anticipation step-back & hip wind-up
  const wind = tamerThrowPose(0.18);
  expect(wind.z).toBeLessThan(-0.12);
  expect(wind.yaw).toBeLessThan(-0.45);
  expect(wind.sy).toBeLessThan(0.92);
  expect(wind.armR).toBeGreaterThan(1.1);
  expect(wind.throwBend).toBeGreaterThan(1.1);
  expect(wind.backLeg).toBeGreaterThan(0.35);
  expect(wind.headYaw).toBeGreaterThan(0.3); // eyes track target against torso coil

  // Phase 2 (0.34s): Explosive torso uncoil, stride-in, arm whip snap & volume stretch
  const release = tamerThrowPose(TAMER_THROW_RELEASE);
  expect(release.z).toBeGreaterThan(0.15);
  expect(release.y).toBeGreaterThan(0.04);
  expect(release.sy).toBeGreaterThan(1.08);
  expect(release.yaw).toBeGreaterThan(0.35);
  expect(release.armR).toBeLessThan(-1.3);
  expect(release.armL).toBeGreaterThan(0.5);
  expect(release.frontLeg).toBeGreaterThan(0.4);
  expect(Math.abs(release.sx * release.sy * release.sz - 1)).toBeLessThan(1e-5);

  // Phase 3 (0.50..0.72s): Athletic follow-through twist & front-foot brake plant
  const brake = tamerThrowPose(0.575);
  expect(brake.sy).toBeLessThan(0.94);
  expect(brake.landBounce).toBeGreaterThan(0.6);
  expect(brake.pitch).toBeGreaterThan(0.14);
  expect(brake.yaw).toBeGreaterThan(0.2);

  // Custom duration maps proportionally and returns exact neutral at custom end
  const customDur = 1.2;
  const scaledRelease = tamerThrowPose((TAMER_THROW_RELEASE / TAMER_THROW_END) * customDur, customDur);
  expect(scaledRelease.armR).toBeCloseTo(release.armR, 6);
  expect(scaledRelease.sy).toBeCloseTo(release.sy, 6);
  expect(tamerThrowPose(customDur, customDur)).toEqual(neutralTamerThrowPose());
});

test("tamerThrowPose preserves exact volume, y >= 0, and 1ms continuity", () => {
  let prev = tamerThrowPose(0);
  for (let i = 1; i <= 960; i++) {
    const t = i / 1000;
    const cur = tamerThrowPose(t);
    assertAllFinite(cur as unknown as Record<string, unknown>, `tamerThrowPose(${t})`);
    expect(Math.abs(cur.sx * cur.sy * cur.sz - 1)).toBeLessThan(1e-5);
    expect(cur.y).toBeGreaterThanOrEqual(0);
    expect(Math.abs(cur.x - prev.x)).toBeLessThan(0.02);
    expect(Math.abs(cur.y - prev.y)).toBeLessThan(0.02);
    expect(Math.abs(cur.z - prev.z)).toBeLessThan(0.03);
    expect(Math.abs(cur.pitch - prev.pitch)).toBeLessThan(0.04);
    expect(Math.abs(cur.yaw - prev.yaw)).toBeLessThan(0.06);
    expect(Math.abs(cur.sy - prev.sy)).toBeLessThan(0.025);
    expect(Math.abs(cur.armR - prev.armR)).toBeLessThan(0.08);
    prev = cur;
  }
});

// ---------------------------------------------------------------------------
// 2. Capture Orb Physics & Suspense Timeline
// ---------------------------------------------------------------------------

test("computeCaptureTimeline produces exact phase timestamps for catch and breakout", () => {
  const catch3 = computeCaptureTimeline(true, 3);
  expect(catch3.willCatch).toBe(true);
  expect(catch3.wiggleCount).toBe(3);
  expect(catch3.throwEnd).toBe(CAPTURE_THROW_END);
  expect(catch3.absorbEnd).toBe(CAPTURE_ABSORB_END);
  expect(catch3.bounce1At).toBe(CAPTURE_BOUNCE_1_AT);
  expect(catch3.bounce2At).toBe(CAPTURE_BOUNCE_2_AT);
  expect(catch3.bounce3At).toBe(CAPTURE_BOUNCE_3_AT);
  expect(catch3.dropEnd).toBe(CAPTURE_DROP_END);
  expect(catch3.wiggleStarts).toEqual([1.9, 2.9, 3.9]);
  expect(catch3.wiggleEnd).toBeCloseTo(4.9, 6);
  expect(catch3.clickAt).toBeCloseTo(4.9 + CAPTURE_CATCH_HOLD, 6);
  expect(catch3.resultAt).toBeGreaterThan(catch3.clickAt!);
  expect(catch3.duration).toBeGreaterThan(catch3.resultAt);

  for (const wiggles of [1, 2, 3] as const) {
    const brk = computeCaptureTimeline(false, wiggles);
    expect(brk.willCatch).toBe(false);
    expect(brk.wiggleCount).toBe(wiggles);
    expect(brk.wiggleStarts.length).toBe(wiggles);
    expect(brk.wiggleEnd).toBeCloseTo(CAPTURE_DROP_END + wiggles * 1.0, 6);
    expect(brk.clickAt).toBeNull();
    expect(brk.resultAt).toBeGreaterThan(brk.wiggleEnd);
    expect(brk.duration).toBeGreaterThan(brk.resultAt);
  }
});

test("Phase 1 throw arc, Phase 2 recoil/vortex hover, and Phase 3 quadratic drop + 3 bounces", () => {
  const tl = computeCaptureTimeline(true, 3);
  const flatFrom: Vec3Like = { x: -4, y: 1.1, z: 0 };
  const flatLand: Vec3Like = { x: 0, y: 0, z: 0 };

  // Phase 1: fast launch, hang-time apex (2.18m above baseline), forward spin, shadow softening
  const start = sampleCaptureOrb(0, tl, flatFrom, flatLand);
  expect(start.phase).toBe("throw");
  expect(start.x).toBeCloseTo(flatFrom.x, 5);
  expect(start.y).toBeCloseTo(flatFrom.y, 5);

  const earlyHoriz =
    sampleCaptureOrb(0.15, tl, flatFrom, flatLand).x - flatFrom.x;
  const lateHoriz =
    flatLand.x - sampleCaptureOrb(0.47, tl, flatFrom, flatLand).x;
  expect(earlyHoriz).toBeGreaterThan(lateHoriz * 1.4); // uneven fast launch

  const apexT = CAPTURE_THROW_END * 0.5;
  const apex = sampleCaptureOrb(apexT, tl, flatFrom, flatLand);
  const horizUAtApex = 1 - 0.5 ** 1.38;
  const expectedBaseY = flatFrom.y + (CAPTURE_HOVER_HEIGHT - flatFrom.y) * horizUAtApex;
  expect(apex.y).toBeCloseTo(expectedBaseY + CAPTURE_THROW_APEX, 2);
  expect(apex.rotX).toBeGreaterThan(Math.PI * 2); // genuine forward spin

  // Shadow contracts and softens at apex compared to grounded neutral
  const grounded = sampleCaptureOrb(tl.dropEnd - 0.02, tl, flatFrom, flatLand);
  expect(apex.shadowScale).toBeLessThan(grounded.shadowScale * 0.65);
  expect(apex.shadowOpacity).toBeLessThan(grounded.shadowOpacity * 0.55);

  // Phase 2: crisp upward recoil pop + hover bob + radiant spin
  const recoilPeak = sampleCaptureOrb(CAPTURE_THROW_END + 0.62 * 0.14, tl, flatFrom, flatLand);
  expect(recoilPeak.phase).toBe("absorb");
  expect(recoilPeak.y).toBeGreaterThan(CAPTURE_HOVER_HEIGHT + 0.22);
  expect(recoilPeak.lightPower).toBeGreaterThan(5.5);

  const midAbsorb = sampleCaptureOrb(CAPTURE_THROW_END + 0.31, tl, flatFrom, flatLand);
  expect(midAbsorb.rotY).toBeGreaterThan(Math.PI);

  // Phase 3: true quadratic gravity drop (u^2.25) -> 3 uneven bounces with exact apexes & squashes
  const dropMid = sampleCaptureOrb(CAPTURE_ABSORB_END + 0.1, tl, flatFrom, flatLand);
  const dropFirstHalf = CAPTURE_HOVER_HEIGHT - dropMid.y;
  const dropSecondHalf = dropMid.y - flatLand.y;
  expect(dropSecondHalf).toBeGreaterThan(dropFirstHalf * 3.2);

  // Bounce 1 impact squash (sy = 0.72) & apex (0.56m)
  const b1Impact = sampleCaptureOrb(tl.bounce1At, tl, flatFrom, flatLand);
  expect(b1Impact.y).toBeCloseTo(flatLand.y, 5);
  expect(b1Impact.sy).toBeCloseTo(0.72, 2);
  expect(Math.abs(b1Impact.sx * b1Impact.sy * b1Impact.sz - 1)).toBeLessThan(1e-5);
  expect(b1Impact.shadowScale).toBeGreaterThan(grounded.shadowScale * 1.1);
  expect(b1Impact.shadowOpacity).toBeGreaterThan(grounded.shadowOpacity + 0.08);

  let b1MaxY = 0;
  for (let ms = Math.round(tl.bounce1At * 1000); ms <= Math.round(tl.bounce2At * 1000); ms++) {
    b1MaxY = Math.max(b1MaxY, sampleCaptureOrb(ms / 1000, tl, flatFrom, flatLand).y);
  }
  expect(b1MaxY).toBeCloseTo(0.56, 2);

  // Bounce 2 impact squash (sy = 0.84) & apex (0.19m)
  const b2Impact = sampleCaptureOrb(tl.bounce2At, tl, flatFrom, flatLand);
  expect(b2Impact.y).toBeCloseTo(flatLand.y, 5);
  expect(b2Impact.sy).toBeCloseTo(0.84, 2);
  let b2MaxY = 0;
  for (let ms = Math.round(tl.bounce2At * 1000); ms <= Math.round(tl.bounce3At * 1000); ms++) {
    b2MaxY = Math.max(b2MaxY, sampleCaptureOrb(ms / 1000, tl, flatFrom, flatLand).y);
  }
  expect(b2MaxY).toBeCloseTo(0.19, 2);

  // Bounce 3 micro-settle apex (0.045m) & dead-still breath-hold before Wiggle 1
  let b3MaxY = 0;
  for (let ms = Math.round(tl.bounce3At * 1000); ms <= Math.round(tl.dropEnd * 1000); ms++) {
    b3MaxY = Math.max(b3MaxY, sampleCaptureOrb(ms / 1000, tl, flatFrom, flatLand).y);
  }
  expect(b3MaxY).toBeCloseTo(0.045, 3);

  const settleStill = sampleCaptureOrb(tl.dropEnd - 0.02, tl, flatFrom, flatLand);
  expect(settleStill.phase).toBe("settle");
  expect(settleStill.y).toBe(flatLand.y);
  expect(settleStill.sy).toBe(1);
  expect(settleStill.rotZ).toBe(0);
});

test("Phase 4 escalating 1-3 wiggles with micro-hop, double-tug rock, and dead-still silence", () => {
  const tl = computeCaptureTimeline(true, 3);
  const peaks: { maxTilt: number; maxHop: number; tugPeaks: number }[] = [];

  for (let w = 0; w < 3; w++) {
    const start = tl.wiggleStarts[w];
    let maxTilt = 0;
    let maxHop = 0;
    let tugPeaks = 0;
    let prevPosTilt = 0;
    let rising = false;

    for (let ms = 0; ms < 1000; ms += 2) {
      const s = sampleCaptureOrb(start + ms / 1000, tl, FROM_POS, LAND_POS);
      expect(s.phase).toBe("wiggle");
      expect(s.wiggleIndex).toBe((w + 1) as 1 | 2 | 3);

      maxTilt = Math.max(maxTilt, Math.abs(s.rotZ));
      maxHop = Math.max(maxHop, s.y - LAND_POS.y);

      const posTilt = Math.max(0, s.rotZ);
      if (posTilt > prevPosTilt + 1e-4) {
        rising = true;
      } else if (rising && posTilt < prevPosTilt - 1e-4 && prevPosTilt > 0.35) {
        tugPeaks++;
        rising = false;
      }
      prevPosTilt = posTilt;

      // Tense dead-still silence between rocks (0.60..0.98s of each cycle)
      if (ms >= 600 && ms <= 980) {
        expect(s.x).toBe(LAND_POS.x);
        expect(s.y).toBe(LAND_POS.y);
        expect(s.z).toBe(LAND_POS.z);
        expect(s.rotX).toBe(0);
        expect(s.rotZ).toBe(0);
        expect(s.sy).toBe(1);
      }
    }
    peaks.push({ maxTilt, maxHop, tugPeaks });
  }

  // Strictly escalating intensity across wiggle 1 -> wiggle 2 -> wiggle 3
  expect(peaks[1].maxTilt).toBeGreaterThan(peaks[0].maxTilt + 0.1);
  expect(peaks[2].maxTilt).toBeGreaterThan(peaks[1].maxTilt + 0.1);

  // Wiggle 2 adds genuine micro-hop; Wiggle 3 escalates even higher with double-tug rock
  expect(peaks[1].maxHop).toBeGreaterThan(0.11);
  expect(peaks[2].maxHop).toBeGreaterThan(peaks[1].maxHop);
  expect(peaks[2].tugPeaks).toBeGreaterThanOrEqual(2);
});

test("Phase 5A catch lock compression (0.80) -> golden pop (1.18) -> settled gleam vs Phase 5B breakout", () => {
  const catchTl = computeCaptureTimeline(true, 3);
  const clickAt = catchTl.clickAt!;

  // 0.35s breath-hold silence before lock click
  const holdMid = sampleCaptureOrb(catchTl.wiggleEnd + 0.17, catchTl, FROM_POS, LAND_POS);
  expect(holdMid.phase).toBe("catch_hold");
  expect(holdMid.x).toBe(LAND_POS.x);
  expect(holdMid.y).toBe(LAND_POS.y);
  expect(holdMid.sy).toBe(1);
  expect(holdMid.rotZ).toBe(0);

  // Mechanical lock compression hits sy = 0.80
  const lockCompress = sampleCaptureOrb(clickAt + 0.06, catchTl, FROM_POS, LAND_POS);
  expect(lockCompress.phase).toBe("catch_lock");
  expect(lockCompress.sy).toBeCloseTo(0.8, 2);

  // Joyful golden pop hits sy = 1.18 with golden impactPulse
  const lockPop = sampleCaptureOrb(clickAt + 0.19, catchTl, FROM_POS, LAND_POS);
  expect(lockPop.sy).toBeCloseTo(1.18, 2);
  expect(lockPop.y).toBeGreaterThan(LAND_POS.y + 0.1);
  expect(lockPop.impactPulse.amount).toBeGreaterThan(0.4);
  expect(lockPop.impactPulse.tintHex).toBe(0xffe46a);

  // Settled locked gleam at resultAt
  const settled = sampleCaptureOrb(catchTl.resultAt, catchTl, FROM_POS, LAND_POS);
  expect(settled.x).toBe(LAND_POS.x);
  expect(settled.y).toBe(LAND_POS.y);
  expect(settled.z).toBe(LAND_POS.z);
  expect(settled.sx).toBe(1);
  expect(settled.sy).toBe(1);
  expect(settled.sz).toBe(1);
  expect(settled.rotZ).toBe(0);
  expect(settled.lightColor).toBe(0xffe46a);

  // Phase 5B Breakout: violent tremor -> explosive pop open
  const brkTl = computeCaptureTimeline(false, 2);
  let tremorMotion = 0;
  for (let ms = 20; ms <= 160; ms += 10) {
    const s = sampleCaptureOrb(brkTl.wiggleEnd + ms / 1000, brkTl, FROM_POS, LAND_POS);
    expect(s.phase).toBe("breakout");
    tremorMotion += Math.abs(s.x - LAND_POS.x) + Math.abs(s.rotZ);
  }
  expect(tremorMotion).toBeGreaterThan(1.0);

  const burst = sampleCaptureOrb(brkTl.resultAt, brkTl, FROM_POS, LAND_POS);
  expect(burst.phase).toBe("breakout");
  expect(burst.sy).toBeGreaterThan(1.22);
  expect(burst.y).toBeGreaterThan(LAND_POS.y + 0.22);
  expect(burst.impactPulse.amount).toBeGreaterThan(0.5);
  expect(burst.blur.strength).toBeGreaterThan(0.35);
});

test("sampleCaptureOrb maintains 1ms continuity, exact volume conservation, and y >= 0 for catch & breakout", () => {
  const timelines = [
    computeCaptureTimeline(true, 3),
    computeCaptureTimeline(false, 1),
    computeCaptureTimeline(false, 2),
    computeCaptureTimeline(false, 3),
  ];

  for (const tl of timelines) {
    const totalMs = Math.ceil(tl.duration * 1000);
    let prev = sampleCaptureOrb(0, tl, FROM_POS, LAND_POS);
    for (let ms = 1; ms <= totalMs; ms++) {
      const sec = Math.min(tl.duration, ms / 1000);
      const cur = sampleCaptureOrb(sec, tl, FROM_POS, LAND_POS);
      assertAllFinite(cur as unknown as Record<string, unknown>, `sampleCaptureOrb(${sec})`);
      expect(Math.abs(cur.sx * cur.sy * cur.sz - 1)).toBeLessThan(1e-5);
      expect(cur.y).toBeGreaterThanOrEqual(0);
      expect(cur.shadowScale).toBeGreaterThan(0);
      expect(cur.shadowOpacity).toBeGreaterThanOrEqual(0);
      expect(cur.shadowOpacity).toBeLessThanOrEqual(1);
      expect(cur.blur.strength).toBeGreaterThanOrEqual(0);
      expect(cur.blur.strength).toBeLessThanOrEqual(1);
      expect(cur.impactPulse.amount).toBeGreaterThanOrEqual(0);
      expect(cur.impactPulse.amount).toBeLessThanOrEqual(1);

      expect(Math.abs(cur.x - prev.x)).toBeLessThan(0.05);
      expect(Math.abs(cur.y - prev.y)).toBeLessThan(0.05);
      expect(Math.abs(cur.z - prev.z)).toBeLessThan(0.05);
      expect(Math.abs(cur.sy - prev.sy)).toBeLessThan(0.04);
      expect(angleDelta(cur.rotX, prev.rotX)).toBeLessThan(0.08);
      expect(angleDelta(cur.rotY, prev.rotY)).toBeLessThan(0.08);
      expect(angleDelta(cur.rotZ, prev.rotZ)).toBeLessThan(0.08);
      prev = cur;
    }
  }
});

// ---------------------------------------------------------------------------
// 3. Wildling Capture Absorption & Breakout Pose
// ---------------------------------------------------------------------------

test("captureTargetPose absorb: startled brace -> vortex pull-stretch -> scale collapse to 0", () => {
  expect(captureTargetPose(0, "absorb")).toEqual(neutralCaptureTargetPose(1));

  const brace = captureTargetPose(0.11, "absorb");
  expect(brace.sy).toBeLessThan(0.9);
  expect(brace.sx).toBeGreaterThan(1.04);
  expect(brace.headPitch).toBeLessThan(-0.35);
  expect(brace.y).toBe(0);

  const vortexPull = captureTargetPose(0.65, "absorb");
  expect(vortexPull.sy).toBeGreaterThan(1.32);
  expect(vortexPull.sx).toBeLessThan(0.9);
  expect(vortexPull.sz).toBeLessThan(0.9);
  expect(vortexPull.y).toBeGreaterThan(0.8);
  expect(vortexPull.yaw).toBeGreaterThan(Math.PI);
  expect(vortexPull.visScale).toBeGreaterThan(0.2);
  expect(vortexPull.visScale).toBeLessThan(0.9);

  const done = captureTargetPose(1, "absorb");
  expect(done.visScale).toBe(0);
  expect(done.y).toBeGreaterThan(1.4);
  expect(Math.abs(done.sx * done.sy * done.sz - 1)).toBeLessThan(1e-5);
});

test("captureTargetPose breakout: explosive spring-out -> landing squash (0.74) -> shake-off -> exact neutral", () => {
  const start = captureTargetPose(0, "breakout");
  expect(start.visScale).toBe(0);
  expect(start.y).toBe(0);

  // Brief airborne pop & spring-out stretch
  const airPop = captureTargetPose(0.2, "breakout");
  expect(airPop.visScale).toBeGreaterThan(0.95);
  expect(airPop.y).toBeGreaterThan(0.5);
  expect(airPop.sy).toBeGreaterThan(1.18);
  expect(airPop.armSpread).toBeGreaterThan(0.8);

  // Cushioned volume-preserving landing squash (sy ~ 0.74)
  const land = captureTargetPose(0.49, "breakout");
  expect(land.y).toBe(0);
  expect(land.sy).toBeCloseTo(0.74, 2);
  expect(land.sx).toBeGreaterThan(1.12);
  expect(land.landBounce).toBeGreaterThan(0.75);
  expect(Math.abs(land.sx * land.sy * land.sz - 1)).toBeLessThan(1e-5);

  // Defiant shake-off oscillates yaw across positive & negative before squaring up
  let minYaw = Infinity;
  let maxYaw = -Infinity;
  for (let i = 600; i <= 920; i += 5) {
    const yaw = captureTargetPose(i / 1000, "breakout").yaw;
    minYaw = Math.min(minYaw, yaw);
    maxYaw = Math.max(maxYaw, yaw);
  }
  expect(minYaw).toBeLessThan(-0.18);
  expect(maxYaw).toBeGreaterThan(0.18);

  // Exact neutral 0 mark at progress = 1
  expect(captureTargetPose(1, "breakout")).toEqual(neutralCaptureTargetPose(1));
  expect(captureTargetPose(1.5, "breakout")).toEqual(neutralCaptureTargetPose(1));
});

test("captureTargetPose 1ms continuity and exact volume conservation across both modes", () => {
  for (const mode of ["absorb", "breakout"] as const) {
    let prev = captureTargetPose(0, mode);
    for (let i = 1; i <= 1000; i++) {
      const p = i / 1000;
      const cur = captureTargetPose(p, mode);
      assertAllFinite(cur as unknown as Record<string, unknown>, `captureTargetPose(${p}, ${mode})`);
      expect(Math.abs(cur.sx * cur.sy * cur.sz - 1)).toBeLessThan(1e-5);
      expect(cur.y).toBeGreaterThanOrEqual(0);
      expect(cur.visScale).toBeGreaterThanOrEqual(0);
      expect(cur.visScale).toBeLessThanOrEqual(1);
      expect(Math.abs(cur.y - prev.y)).toBeLessThan(0.02);
      expect(Math.abs(cur.sy - prev.sy)).toBeLessThan(0.02);
      expect(Math.abs(cur.visScale - prev.visScale)).toBeLessThan(0.02);
      expect(Math.abs(cur.pitch - prev.pitch)).toBeLessThan(0.02);
      prev = cur;
    }
  }
});

// ---------------------------------------------------------------------------
// 4. Multi-FPS Determinism & Zero Drift (8 / 15 / 30 / 60 / 144 FPS)
// ---------------------------------------------------------------------------

for (const fps of FPS_RATES) {
  test(`drift-free deterministic sampling and volume conservation at ${fps} fps`, () => {
    const dt = 1 / fps;

    // Tamer throw sweep
    for (let i = 0; i * dt <= TAMER_THROW_END + dt; i++) {
      const t = i * dt;
      const a = tamerThrowPose(t);
      const b = tamerThrowPose(t);
      expect(a).toEqual(b);
      expect(Math.abs(a.sx * a.sy * a.sz - 1)).toBeLessThan(1e-5);
      expect(a.y).toBeGreaterThanOrEqual(0);
    }
    expect(tamerThrowPose(TAMER_THROW_END)).toEqual(neutralTamerThrowPose());

    // Capture Orb catch & breakout sweeps
    for (const tl of [computeCaptureTimeline(true, 3), computeCaptureTimeline(false, 2)]) {
      for (let i = 0; i * dt <= tl.duration + dt; i++) {
        const sec = i * dt;
        const a = sampleCaptureOrb(sec, tl, FROM_POS, LAND_POS);
        const b = sampleCaptureOrb(sec, tl, FROM_POS, LAND_POS);
        expect(a).toEqual(b);
        expect(Math.abs(a.sx * a.sy * a.sz - 1)).toBeLessThan(1e-5);
        expect(a.y).toBeGreaterThanOrEqual(0);
      }
    }

    // Target absorb & breakout sweeps
    for (const mode of ["absorb", "breakout"] as const) {
      for (let i = 0; i <= fps; i++) {
        const p = Math.min(1, i / fps);
        const a = captureTargetPose(p, mode);
        const b = captureTargetPose(p, mode);
        expect(a).toEqual(b);
        expect(Math.abs(a.sx * a.sy * a.sz - 1)).toBeLessThan(1e-5);
        expect(a.y).toBeGreaterThanOrEqual(0);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// 5. NaN & Non-Finite Input Safety
// ---------------------------------------------------------------------------

test("all functions sanitize NaN, Infinity, and out-of-range inputs with zero NaNs", () => {
  const badNums = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -100, 999];
  for (const n of badNums) {
    const tPose = tamerThrowPose(n, n);
    assertAllFinite(tPose as unknown as Record<string, unknown>, `tamerThrowPose(${n})`);
    expect(Math.abs(tPose.sx * tPose.sy * tPose.sz - 1)).toBeLessThan(1e-5);
    expect(tPose.y).toBeGreaterThanOrEqual(0);

    const tl = computeCaptureTimeline(true, n);
    expect(tl.wiggleCount).toBeGreaterThanOrEqual(1);
    expect(tl.wiggleCount).toBeLessThanOrEqual(3);

    const orb = sampleCaptureOrb(
      n,
      tl,
      { x: n, y: n, z: n },
      { x: n, y: n, z: n },
    );
    assertAllFinite(orb as unknown as Record<string, unknown>, `sampleCaptureOrb(${n})`);
    expect(Math.abs(orb.sx * orb.sy * orb.sz - 1)).toBeLessThan(1e-5);
    expect(orb.y).toBeGreaterThanOrEqual(Number.isFinite(n) ? n : 0);

    const orbOnGround = sampleCaptureOrb(n, tl, FROM_POS, LAND_POS);
    assertAllFinite(orbOnGround as unknown as Record<string, unknown>, `sampleCaptureOrb(${n}, grounded)`);
    expect(orbOnGround.y).toBeGreaterThanOrEqual(0);

    for (const mode of ["absorb", "breakout"] as const) {
      const target = captureTargetPose(n, mode);
      assertAllFinite(target as unknown as Record<string, unknown>, `captureTargetPose(${n}, ${mode})`);
      expect(Math.abs(target.sx * target.sy * target.sz - 1)).toBeLessThan(1e-5);
      expect(target.y).toBeGreaterThanOrEqual(0);
    }
  }
});
