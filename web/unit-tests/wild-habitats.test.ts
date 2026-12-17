import { expect, test } from "bun:test";
import { remainingApprentices, type PlayableZoneId } from "@institute/shared";
import { HABITATS, rollWild, SCRIPTED } from "../src/monsters/WildHabitats";
import { terrainHeight } from "../src/monsters/WildreachWorld";

test("tutorial and guardian stay fixed; every habitat has dry ground and varied residents", () => {
  expect(SCRIPTED.r1_sunmeadow.map(s => s.id)).toEqual(["r1-puffowl-1", "r1-briarstag"]);
  expect(SCRIPTED.r1_sunmeadow[1].guardianOnly).toBe(true);
  for (const zone of Object.keys(HABITATS) as PlayableZoneId[]) {
    for (const site of HABITATS[zone]) {
      expect(terrainHeight(site.x, site.z, zone)).toBeGreaterThanOrEqual(0.05);
      const low = rollWild(site, undefined, () => 0);
      const high = rollWild(site, undefined, () => 0.999);
      expect(low.level).toBe(site.min);
      expect(high.level).toBe(site.max);
      expect(low.speciesId).not.toBe(high.speciesId);
      expect(high.temperament).toBe("skittish");
    }
  }
});

test("Sunmeadow Valley and Driftglass Coast have dense wilderness coverage and no sites inside Beacon Town", () => {
  // Beacon Town walls sit at x in [-37, 29], z in [-66, -22] (area label x in [-39, 31], z in [-68, -22]).
  const inBeaconTown = (x: number, z: number) => x >= -39 && x <= 31 && z >= -68 && z <= -22;
  const valleySites = HABITATS.r1_sunmeadow;

  for (const site of valleySites) {
    expect(inBeaconTown(site.x, site.z)).toBe(false);
    expect(site.x).toBeGreaterThanOrEqual(-185);
    expect(site.x).toBeLessThanOrEqual(255);
    expect(site.z).toBeGreaterThanOrEqual(-100);
    expect(site.z).toBeLessThanOrEqual(305);
  }

  const nearestDist = (sites: typeof valleySites, x: number, z: number) =>
    sites.reduce((best, s) => Math.min(best, Math.hypot(x - s.x, z - s.z)), Infinity);

  // Explicit off-path exploration landmarks (behind/flanking Beacon Town, far west/south/east)
  for (const [x, z] of [[0, -82], [-60, -55], [60, -55], [-150, 40], [0, 250], [220, 40]]) {
    expect(nearestDist(valleySites, x, z)).toBeLessThanOrEqual(42);
  }

  // Dense grid across playable Sunmeadow Valley outside Beacon Town walls
  let worstValleyDist = 0;
  for (let x = -170; x <= 235; x += 5) {
    for (let z = -90; z <= 280; z += 5) {
      if (inBeaconTown(x, z)) continue;
      if (terrainHeight(x, z, "r1_sunmeadow") < 0.15) continue;
      const d = nearestDist(valleySites, x, z);
      if (d > worstValleyDist) worstValleyDist = d;
    }
  }
  expect(worstValleyDist).toBeLessThanOrEqual(42);

  // Dense grid across playable dry ground on Driftglass Coast
  const coastSites = HABITATS.r2_driftglass;
  let worstCoastDist = 0;
  for (let x = -66; x <= 72; x += 4) {
    for (let z = -62; z <= 60; z += 4) {
      if (terrainHeight(x, z, "r2_driftglass") < 0.15) continue;
      const d = nearestDist(coastSites, x, z);
      if (d > worstCoastDist) worstCoastDist = d;
    }
  }
  expect(worstCoastDist).toBeLessThanOrEqual(30);
});

test("banks favor water; ridge Gritclaws vary in temperament and never repeat at one site", () => {
  const pond = HABITATS.r1_sunmeadow.find(s => s.id === "pond-0")!;
  const ridge = HABITATS.r1_sunmeadow.find(s => s.id === "ridge-0")!;
  const rolls = Array.from({ length: 100 }, (_, i) => (i + 0.5) / 100);
  expect(rolls.filter(r => rollWild(pond, undefined, () => r).speciesId === "dewshell")).toHaveLength(70);
  for (const r of rolls) expect(rollWild(ridge, "gritclaw", () => r).speciesId).not.toBe("gritclaw");
  for (const mood of [0.2, 0.6, 0.9]) {
    const draws = [0.8, mood, 0.5];
    const wild = rollWild(ridge, undefined, () => draws.shift()!);
    expect(wild.speciesId).toBe("gritclaw");
    expect(wild.temperament).toBe(mood < 0.4 ? "territorial" : mood > 0.75 ? "skittish" : "curious");
  }
});

test("each Warden checks only their own apprentices and honors existing victories", () => {
  for (const [leader, a, b] of [["tr_r1_rowan", "tr_r1_fern", "tr_r1_jasper"], ["tr_r2_mara", "tr_r2_penn", "tr_r2_cora"]]) {
    expect(remainingApprentices(leader, []).map(t => t.id)).toEqual([a, b]);
    expect(remainingApprentices(leader, [b]).map(t => t.id)).toEqual([a]);
    expect(remainingApprentices(leader, [a, b])).toEqual([]);
    expect(remainingApprentices(leader, [leader])).toEqual([]);
    expect(remainingApprentices(a, [])).toEqual([]);
  }
});
