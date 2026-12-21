import { expect, test } from "bun:test";
import { TRAINERS, missedRouteGuard, routeGuardSpots } from "../../shared/src/wildreach";

// Map cross sections, independent of the sentries' positions and yaw.
const crossings = [
  ["tr_r1_milo", 1, 76, 10, 76],
  ["tr_r1_owen", 53, 138.5, 53, 145.5],
  ["tr_r1_grunt1", 142, 104, 142, 112],
  ["tr_r1_cole", 164, -48, 180, -48],
  ["tr_r2_sammy", -4, 3.15, -4, 8.85],
  ["tr_r2_juno", 32, 3.15, 32, 8.85],
  ["tr_r2_grunt2", 119.5, 66, 128.5, 66],
  ["tr_r2_nadia", 124, -54, 144, -54],
  ["tr_r3_ivy", -36, 43, -36, 53],
  ["tr_r3_bramble", -6, 27.4, -4, 32.6],
  ["tr_r3_grunt3a", 22, 7.3, 27, 9.7],
  ["tr_r3_vance", 60, -60, 66, -54],
] as const;

for (const [id, x, z, endX, endZ] of crossings) {
  test(`${id} sees the entire route but not behind or beyond it`, () => {
    const guard = TRAINERS.find(t => t.id === id)!;
    const destination = guard.guardsRoute!.destination;
    expect(TRAINERS.find(t => t.id === destination)?.zoneId).toBe(guard.zoneId);
    const others = TRAINERS.filter(t => t.id !== id && t.id !== destination).map(t => t.id);
    expect(missedRouteGuard(destination, others)).toBe(guard);
    expect(missedRouteGuard(destination, [...others, id])).toBeUndefined();
    for (let i = 0; i <= 40; i++) {
      expect(routeGuardSpots(guard, x + (endX - x) * i / 40, z + (endZ - z) * i / 40)).toBe(true);
    }
    for (const d of [-3, guard.lineOfSightRadius! + 1]) {
      expect(routeGuardSpots(guard, guard.x + d * Math.sin(guard.yaw), guard.z + d * Math.cos(guard.yaw))).toBe(false);
    }
  });
}
