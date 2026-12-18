import { expect, test } from "bun:test";
import { BITE_HIT, BITE_END, biteAdvance, bitePull, biteFollow } from "../src/monsters/Bite";
import { closeStrikeFor } from "../src/monsters/CloseStrike";

test("Bite holds at contact, pulls the defender with it and releases before stepping out", () => {
  expect([BITE_HIT, BITE_END]).toEqual([0.48, 1.1]);
  for (const reach of [0, 0.12, 0.8, 2, 3.9]) {
    const pull = bitePull(reach);
    const at = (t: number) => biteAdvance(t, reach, pull);
    expect(at(0)).toBe(0);
    expect(at(0.14)).toBeLessThan(0);
    expect(at(BITE_HIT)).toBeCloseTo(reach, 6);
    expect(at(0.52)).toBe(at(BITE_HIT));
    expect(at(0.69)).toBeCloseTo(reach - pull, 6);
    expect(at(1.05)).toBe(0);
    for (let i = 480; i <= 1100; i++) {
      const t = i / 1000;
      expect(at(t)).toBeGreaterThanOrEqual(0);
      expect(at(t + 0.001)).toBeLessThanOrEqual(at(t) + 1e-10);
      expect(Math.abs(at(t) - at(t + 0.001))).toBeLessThan(0.03);
      if (t <= 0.7) expect(at(t) + biteFollow(t, pull)).toBeCloseTo(reach, 6);
    }
  }
  expect(biteFollow(0.73, 0.28)).toBeGreaterThan(biteFollow(0.69, 0.28));
  expect(biteFollow(1.05, 0.28)).toBeGreaterThan(0);
  expect(biteFollow(BITE_END, 0.28)).toBe(0);
});

test("close strikes share one clock and cancellation discards a queued transition", () => {
  expect(closeStrikeFor("tackle")).toBeUndefined();
  for (const kind of ["bite", "scratch"] as const) {
    const clock = closeStrikeFor(kind)!;
    expect(clock.kind).toBe(kind);
    expect(clock.start).toBe(0.48);
    expect(clock.end).toBe(kind === "bite" ? BITE_END : 1.16);
    let calls = 0;
    clock.afterReturn(() => calls++);
    clock.age = 0.66;
    clock.cancel();
    clock.finish();
    expect(clock.age).toBe(clock.end);
    expect(calls).toBe(0);
  }
});
