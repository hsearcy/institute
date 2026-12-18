import { expect, test } from "bun:test";
import { scratchAdvance, scratchTurn, scratchExit, SCRATCH_END, SCRATCH_HIT, SCRATCH_LEAD } from "../src/monsters/Scratch";
import { StrikeRecovery } from "../src/monsters/StrikeRecovery";

test("Scratch closes in for a second cut, then steps out without crossing either mark", () => {
  expect([SCRATCH_LEAD, SCRATCH_HIT, SCRATCH_END]).toEqual([0.48, 0.62, 1.16]);
  for (const d of [0.1, 1.5, 2.88, 4.2]) {
    for (const size of [0.45, 0.82, 1.56]) {
      const advance = (age: number) => scratchAdvance(age, d, size);
      expect(advance(0)).toBe(0);
      expect(advance(0.12)).toBeLessThan(0);
      if (d > 1) expect(advance(SCRATCH_HIT)).toBeGreaterThan(advance(SCRATCH_LEAD));
      for (let i = 0; i <= 1160; i++) {
        const t = i / 1000;
        expect(advance(t)).toBeLessThanOrEqual(d);
        expect(Math.abs(advance(t) - advance(t + 0.001))).toBeLessThan(0.04);
        if (t > 0.75) expect(advance(t + 0.001)).toBeLessThanOrEqual(advance(t));
      }
      expect(advance(1.1)).toBe(0);
      expect(scratchExit(SCRATCH_END)).toBe(1);
    }
  }
});

test("defender turns across both cuts and finishes after the attacker plants", () => {
  expect(scratchTurn(0.47)).toBe(0);
  expect(scratchTurn(0.55)).toBeGreaterThan(0.4);
  expect(scratchTurn(0.62)).toBeGreaterThan(0);
  expect(scratchTurn(0.7)).toBeLessThan(-0.8);
  expect(scratchTurn(1.1)).toBeLessThan(0);
  expect(scratchTurn(SCRATCH_END)).toBe(0);
});

test("early, late and cancelled battle handoffs respect the end of the strike", () => {
  const a = new StrikeRecovery(), b = new StrikeRecovery(), c = new StrikeRecovery();
  const events: string[] = [];
  a.afterReturn(() => events.push("early"));
  b.afterReturn(() => events.push("cancelled"));
  b.cancel(); b.finish();
  expect(events).toEqual([]);
  a.finish(); a.finish(); c.finish(); c.afterReturn(() => events.push("late"));
  expect(events).toEqual(["early", "late"]);
});
