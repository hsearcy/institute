import { describe, expect, test } from "bun:test";
import { canManagePartyRoster } from "../src/monsters/partyLocation";

describe("party roster locations", () => {
  const camps = [{ x: 10, z: 20 }];
  test("allows Beacon Town only in its own zone", () => {
    expect(canManagePartyRoster("r1_sunmeadow", { x: 0, z: -40 }, [])).toBe(true);
    expect(canManagePartyRoster("r2_driftglass", { x: 0, z: -40 }, [])).toBe(false);
    expect(canManagePartyRoster("r1_sunmeadow", { x: 0, z: -21.5 }, [])).toBe(false);
    expect(canManagePartyRoster("r1_sunmeadow", { x: 33, z: -40 }, [])).toBe(false);
  });
  test("allows the interaction radius around any current zone campfire", () => {
    expect(canManagePartyRoster("r2_driftglass", { x: 13.29, z: 20 }, camps)).toBe(true);
    expect(canManagePartyRoster("r2_driftglass", { x: 13.3, z: 20 }, camps)).toBe(false);
    expect(canManagePartyRoster("r2_driftglass", { x: 10, z: 20 }, [])).toBe(false);
  });
});
