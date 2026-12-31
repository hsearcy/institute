import { expect, test } from "bun:test";
import {
  KO_END,
  KO_FOLEY_CUES,
  KO_PLAYER_END,
  KO_RECALL_AT,
  KO_STAGGER_END,
  KO_STEP_CUES,
  KO_THUD_AT,
  KoFaintSequence,
  type KoRigKind,
  koBlur,
  koFaintPose,
} from "../src/monsters/KoFaint";

const ALL_RIGS: readonly KoRigKind[] = [
  "quadruped",
  "biped",
  "ent",
  "owl",
  "stag",
  "tamer",
];

function expectAllFinite(obj: Record<string, number>) {
  for (const [key, val] of Object.entries(obj)) {
    expect(Number.isFinite(val), `${key} must be finite, got ${val}`).toBe(true);
  }
}

test("exported constants, cues, and 3-phase KO faint choreography curves", () => {
  expect(KO_STAGGER_END).toBe(0.28);
  expect(KO_THUD_AT).toBe(0.48);
  expect(KO_RECALL_AT).toBe(0.72);
  expect(KO_END).toBe(1.06);
  expect(KO_PLAYER_END).toBe(0.96);

  // Neutral at age <= 0
  const start = koFaintPose(0);
  expect([start.x, start.y, start.z, start.pitch, start.yaw, start.roll]).toEqual([
    0, 0, 0, 0, 0, 0,
  ]);
  expect([start.sx, start.sy, start.sz]).toEqual([1, 1, 1]);
  expect(start.blinkClosed).toBe(0);
  expect(start.recallProgress).toBe(0);
  expect(start.visScale).toBe(1);

  // Phase 1 (0.00..0.28s): Staggered balance-loss sway, forward head droop, eyes close, knee give
  const staggerMid = koFaintPose(0.14);
  expect(
    Math.abs(staggerMid.x) + Math.abs(staggerMid.yaw) + Math.abs(staggerMid.roll),
  ).toBeGreaterThan(0.12);
  expect(staggerMid.headPitch).toBeGreaterThan(0.05);
  expect(staggerMid.blinkClosed).toBeGreaterThan(0.3);

  const staggerEnd = koFaintPose(KO_STAGGER_END);
  expect(staggerEnd.blinkClosed).toBeCloseTo(1, 5);
  expect(staggerEnd.headPitch).toBeGreaterThan(0.2);
  expect(staggerEnd.sy).toBeLessThan(0.95);
  expect(staggerEnd.recallProgress).toBe(0);
  expect(staggerEnd.visScale).toBe(1);

  // Phase 2 (0.28..0.58s): Gravity-accelerated collapse (u^2.25) -> second half tips faster than first half
  const collapseStartPitch = koFaintPose(KO_STAGGER_END).pitch;
  const collapseMidPitch = koFaintPose(0.38).pitch;
  const collapseEndPitch = koFaintPose(KO_THUD_AT).pitch;
  expect(collapseEndPitch - collapseMidPitch).toBeGreaterThan(
    (collapseMidPitch - collapseStartPitch) * 1.8,
  );

  // Weighty cushion thud right at KO_THUD_AT = 0.48s (sy ~ 0.68, sx/sz ~ 1.21, landBounce peak, y >= 0)
  const thud = koFaintPose(KO_THUD_AT);
  expect(thud.sy).toBeCloseTo(0.68, 2);
  expect(thud.sx).toBeCloseTo(1.21, 1);
  expect(thud.sz).toBeCloseTo(1.21, 1);
  expect(Math.abs(thud.sx * thud.sy * thud.sz - 1)).toBeLessThan(1e-5);
  expect(thud.landBounce).toBeGreaterThan(0.85);
  expect(thud.landBounce).toBeGreaterThan(koFaintPose(0.42).landBounce);
  expect(thud.landBounce).toBeGreaterThan(koFaintPose(0.56).landBounce);
  expect(thud.y).toBeGreaterThanOrEqual(0);

  // Phase 3 (0.58..1.06s): Calm settle -> smooth luminous recall shimmer lift & visScale 1 -> 0
  const calm = koFaintPose(0.65);
  expect(calm.recallProgress).toBe(0);
  expect(calm.visScale).toBe(1);
  expect(calm.blinkClosed).toBe(1);

  const recallMid = koFaintPose(0.90);
  expect(recallMid.recallProgress).toBeGreaterThan(0.3);
  expect(recallMid.recallProgress).toBeLessThan(0.85);
  expect(recallMid.sy).toBeGreaterThan(1.0);
  expect(recallMid.y).toBeGreaterThan(0.03);
  expect(recallMid.visScale).toBeGreaterThan(0.1);
  expect(recallMid.visScale).toBeLessThan(0.9);

  const foeEnd = koFaintPose(KO_END);
  expect(foeEnd.recallProgress).toBeCloseTo(1, 5);
  expect(foeEnd.visScale).toBe(0);
  expect(foeEnd.blinkClosed).toBe(1);
  expect(foeEnd.y).toBeGreaterThanOrEqual(0);
  expect(Math.abs(foeEnd.sx * foeEnd.sy * foeEnd.sz - 1)).toBeLessThan(1e-5);

  // Player KO recalls cleanly from 0.68..0.96s with visScale -> 0 at KO_PLAYER_END
  const playerPreRecall = koFaintPose(0.67, { isPlayer: true });
  expect(playerPreRecall.recallProgress).toBe(0);
  expect(playerPreRecall.visScale).toBe(1);
  const playerMidRecall = koFaintPose(0.82, { isPlayer: true });
  expect(playerMidRecall.recallProgress).toBeGreaterThan(0.3);
  expect(playerMidRecall.visScale).toBeLessThan(0.8);
  expect(playerMidRecall.visScale).toBeGreaterThan(0.1);
  const playerEnd = koFaintPose(KO_PLAYER_END, { isPlayer: true });
  expect(playerEnd.recallProgress).toBeCloseTo(1, 5);
  expect(playerEnd.visScale).toBe(0);
});

test("heavy species collapse deeper & slower, and owls tuck wings gently", () => {
  const lightMid = koFaintPose(0.41, { rigKind: "biped", mass: 1.0 });
  const heavyMid = koFaintPose(0.41, { rigKind: "biped", mass: 2.2 });
  // Slower fall acceleration at mid-collapse for heavy mass
  expect(heavyMid.pitch).toBeLessThan(lightMid.pitch);

  // Deeper squash and deeper peak collapse for heavy mass at its thud peak
  let minLightSy = Infinity;
  let minHeavySy = Infinity;
  for (let ms = 440; ms <= 540; ms += 2) {
    minLightSy = Math.min(minLightSy, koFaintPose(ms / 1000, { mass: 1.0 }).sy);
    minHeavySy = Math.min(minHeavySy, koFaintPose(ms / 1000, { mass: 2.2 }).sy);
  }
  expect(minHeavySy).toBeLessThan(minLightSy - 0.02);

  // Owls tuck wings gently inward (negative wing channel) during collapse
  const owlCollapse = koFaintPose(KO_THUD_AT, { rigKind: "owl" });
  expect(owlCollapse.wing).toBeLessThan(-0.45);
});

test("exact volume conservation, 1ms continuity, grounding y >= 0 across all rigs", () => {
  for (const rigKind of ALL_RIGS) {
    for (const isPlayer of [false, true]) {
      const endAt = isPlayer ? KO_PLAYER_END : KO_END;
      const steps = Math.ceil(endAt * 1000) + 20;
      let prev = koFaintPose(0, { rigKind, isPlayer });
      for (let i = 0; i <= steps; i++) {
        const t = i / 1000;
        const p = koFaintPose(t, { rigKind, isPlayer });
        expectAllFinite(p as unknown as Record<string, number>);
        expect(Math.abs(p.sx * p.sy * p.sz - 1)).toBeLessThan(1e-5);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.blinkClosed).toBeGreaterThanOrEqual(0);
        expect(p.blinkClosed).toBeLessThanOrEqual(1);
        expect(p.landBounce).toBeGreaterThanOrEqual(0);
        expect(p.landBounce).toBeLessThanOrEqual(1);
        expect(p.recallProgress).toBeGreaterThanOrEqual(0);
        expect(p.recallProgress).toBeLessThanOrEqual(1);
        expect(p.visScale).toBeGreaterThanOrEqual(0);
        expect(p.visScale).toBeLessThanOrEqual(1);
        // Monotonic recall & non-increasing visScale
        expect(p.recallProgress).toBeGreaterThanOrEqual(prev.recallProgress - 1e-9);
        expect(p.visScale).toBeLessThanOrEqual(prev.visScale + 1e-9);

        // 1ms continuity checks (zero sudden teleports or scale pops)
        expect(Math.abs(p.x - prev.x)).toBeLessThan(0.025);
        expect(Math.abs(p.y - prev.y)).toBeLessThan(0.025);
        expect(Math.abs(p.z - prev.z)).toBeLessThan(0.025);
        expect(Math.abs(p.pitch - prev.pitch)).toBeLessThan(0.04);
        expect(Math.abs(p.yaw - prev.yaw)).toBeLessThan(0.04);
        expect(Math.abs(p.roll - prev.roll)).toBeLessThan(0.04);
        expect(Math.abs(p.sy - prev.sy)).toBeLessThan(0.04);
        expect(Math.abs(p.visScale - prev.visScale)).toBeLessThan(0.025);
        prev = p;
      }
    }
  }
});

test("KO cues and downward collapse motion blur bounds", () => {
  expect(KO_FOLEY_CUES.map((c) => [c.phase, c.time])).toEqual([
    ["stagger", 0.04],
    ["thud", KO_THUD_AT],
    ["recall", KO_RECALL_AT],
  ]);
  expect(KO_STEP_CUES.length).toBeGreaterThanOrEqual(2);
  for (let i = 1; i < KO_STEP_CUES.length; i++) {
    expect(KO_STEP_CUES[i].time).toBeGreaterThan(KO_STEP_CUES[i - 1].time);
  }

  expect(koBlur(0).strength).toBe(0);
  expect(koBlur(KO_END).strength).toBe(0);
  let maxStrength = 0;
  let prevStrength = 0;
  for (let ms = 0; ms <= 1100; ms++) {
    const b = koBlur(ms / 1000);
    expectAllFinite(b as unknown as Record<string, number>);
    expect(b.strength).toBeGreaterThanOrEqual(0);
    expect(b.strength).toBeLessThanOrEqual(0.35);
    expect(b.dirY).toBeLessThanOrEqual(0);
    expect(Math.abs(b.strength - prevStrength)).toBeLessThan(0.03);
    if (b.strength > maxStrength) maxStrength = b.strength;
    prevStrength = b.strength;
  }
  expect(maxStrength).toBeGreaterThan(0.18);
  expect(maxStrength).toBeLessThanOrEqual(0.35);
  expect(koBlur(0.46).dirY).toBeLessThan(-0.5);
});

test("KoFaintSequence lifecycle, late handoff, cancellation, and NaN safety", () => {
  // Wild / foe sequence
  const foe = new KoFaintSequence(false);
  expect(foe.isPlayer).toBe(false);
  expect(foe.dur).toBe(KO_END);
  expect(foe.isActive).toBe(true);
  expect(foe.isFinished).toBe(false);
  expect(foe.isCancelled).toBe(false);

  let transitions = 0;
  foe.afterReturn(() => transitions++);
  foe.sample(0.25);
  expect(foe.age).toBe(0.25);
  // Ignores backwards time & NaN
  foe.sample(0.1);
  foe.sample(Number.NaN);
  expect(foe.age).toBe(0.25);
  expect(transitions).toBe(0);

  foe.finish();
  foe.finish(); // idempotent
  expect(foe.isActive).toBe(false);
  expect(foe.isFinished).toBe(true);
  expect(foe.isCancelled).toBe(false);
  expect(foe.age).toBe(KO_END);
  expect(transitions).toBe(1);

  // Late handoff after finish fires immediately
  let lateFired = false;
  foe.afterReturn(() => (lateFired = true));
  expect(lateFired).toBe(true);

  // Player sequence cancellation drops pending handoff
  const player = new KoFaintSequence(true);
  expect(player.isPlayer).toBe(true);
  expect(player.dur).toBe(KO_PLAYER_END);
  let cancelledFired = false;
  player.afterReturn(() => (cancelledFired = true));
  player.sample(0.4);
  player.cancel();
  player.finish();
  player.afterReturn(() => (cancelledFired = true));
  expect(player.isActive).toBe(false);
  expect(player.isFinished).toBe(false);
  expect(player.isCancelled).toBe(true);
  expect(cancelledFired).toBe(false);

  // NaN / negative / Infinity safety on pose & blur
  for (const bad of [Number.NaN, -5, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]) {
    expectAllFinite(koFaintPose(bad) as unknown as Record<string, number>);
    expectAllFinite(koBlur(bad) as unknown as Record<string, number>);
  }
  expectAllFinite(koFaintPose(0.48, { mass: Number.NaN }) as unknown as Record<string, number>);
});

for (const fps of [8, 15, 30, 60, 144]) {
  test(`drift-free deterministic KO sampling at ${fps} fps`, () => {
    for (const isPlayer of [false, true]) {
      const seq = new KoFaintSequence(isPlayer);
      let doneCount = 0;
      seq.afterReturn(() => doneCount++);
      for (let i = 0; i / fps < seq.dur; i++) {
        const t = i / fps;
        seq.sample(t);
        const p = koFaintPose(seq.age, { rigKind: "biped", isPlayer });
        // Identical direct sample (no drift from frame step size)
        const direct = koFaintPose(t, { rigKind: "biped", isPlayer });
        expect(p).toEqual(direct);
        expect(Math.abs(p.sx * p.sy * p.sz - 1)).toBeLessThan(1e-5);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(doneCount).toBe(0);
      }
      seq.sample(seq.dur + 0.05);
      seq.finish();
      expect(doneCount).toBe(1);
      const finalPose = koFaintPose(seq.age, { rigKind: "biped", isPlayer });
      expect(finalPose.visScale).toBe(0);
      expect(finalPose.recallProgress).toBe(1);
    }
  });
}
