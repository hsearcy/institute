import { expect, test } from "bun:test";
import { MONSTER_SPECIES, remainingApprentices, type MonsterSpeciesId, type PlayableZoneId } from "@institute/shared";
import { HABITATS, isInSafeSettlement, rollWild, SCRIPTED } from "../src/monsters/WildHabitats";
import { terrainHeight } from "../src/monsters/WildreachWorld";

test("tutorial and guardian stay fixed; every habitat has dry ground, valid species, safe-zone clearance, and varied residents", () => {
  expect(SCRIPTED.r1_sunmeadow.map(s => s.id)).toEqual(["r1-puffowl-1", "r1-briarstag"]);
  expect(SCRIPTED.r1_sunmeadow[1].guardianOnly).toBe(true);
  for (const zone of Object.keys(HABITATS) as PlayableZoneId[]) {
    for (const site of HABITATS[zone]) {
      expect(terrainHeight(site.x, site.z, zone)).toBeGreaterThanOrEqual(0.05);
      expect(isInSafeSettlement(zone, site.x, site.z)).toBe(false);
      for (const speciesId of Object.keys(site.weights) as MonsterSpeciesId[]) {
        expect(MONSTER_SPECIES[speciesId]).toBeDefined();
      }
      const low = rollWild(site, undefined, () => 0);
      const high = rollWild(site, undefined, () => 0.999);
      expect(low.level).toBe(site.min);
      expect(high.level).toBe(site.max);
      expect(low.speciesId).not.toBe(high.speciesId);
      expect(high.temperament).toBe("skittish");
    }
  }
});

test("Sunmeadow Valley and Driftglass Coast have dense wilderness coverage and clear safe settlements", () => {
  // Safe settlement checks for both Beacon Town and Saltpray Post
  expect(isInSafeSettlement("r1_sunmeadow", 0, -40)).toBe(true);
  expect(isInSafeSettlement("r1_sunmeadow", 0, 10)).toBe(false);
  expect(isInSafeSettlement("r2_driftglass", -32, 8)).toBe(true);
  expect(isInSafeSettlement("r2_driftglass", -28, 6)).toBe(true);
  expect(isInSafeSettlement("r2_driftglass", -20, -14)).toBe(false);

  const valleySites = HABITATS.r1_sunmeadow;
  for (const site of valleySites) {
    expect(isInSafeSettlement("r1_sunmeadow", site.x, site.z)).toBe(false);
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
      if (isInSafeSettlement("r1_sunmeadow", x, z)) continue;
      if (terrainHeight(x, z, "r1_sunmeadow") < 0.15) continue;
      const d = nearestDist(valleySites, x, z);
      if (d > worstValleyDist) worstValleyDist = d;
    }
  }
  expect(worstValleyDist).toBeLessThanOrEqual(42);

  // Dense grid across playable dry ground on Driftglass Coast
  const coastSites = HABITATS.r2_driftglass;
  for (const site of coastSites) {
    expect(isInSafeSettlement("r2_driftglass", site.x, site.z)).toBe(false);
  }
  let worstCoastDist = 0;
  for (let x = -66; x <= 72; x += 4) {
    for (let z = -62; z <= 60; z += 4) {
      if (isInSafeSettlement("r2_driftglass", x, z)) continue;
      if (terrainHeight(x, z, "r2_driftglass") < 0.15) continue;
      const d = nearestDist(coastSites, x, z);
      if (d > worstCoastDist) worstCoastDist = d;
    }
  }
  expect(worstCoastDist).toBeLessThanOrEqual(28);
});

test("Driftglass Coast features the 10 unevolved coastal species, water-specialist banks, and scales above Sunmeadow Valley", () => {
  const valleyMeadowMax = Math.max(
    ...HABITATS.r1_sunmeadow.filter(s => s.id.startsWith("meadow-")).map(s => s.max),
  );
  const coastSites = HABITATS.r2_driftglass;
  const coastSpecies = new Set(coastSites.flatMap(s => Object.keys(s.weights)));

  for (const coastal of [
    "scuttlet",
    "glimstar",
    "kelpup",
    "dunecko",
    "gullpip",
    "tuskip",
    "inklet",
    "knuckrill",
    "prismite",
    "wicklet",
  ]) {
    expect(coastSpecies.has(coastal)).toBe(true);
  }

  // Keep Zone 1 wild habitats free of Voltkit and all three starters
  const valleySpecies = new Set(HABITATS.r1_sunmeadow.flatMap(s => Object.keys(s.weights)));
  expect(valleySpecies.has("voltkit")).toBe(false);
  expect(valleySpecies.has("emberfox")).toBe(false);
  expect(valleySpecies.has("twigkin")).toBe(false);
  expect(valleySpecies.has("dewshell")).toBe(false);
  expect(coastSpecies.has("voltkit")).toBe(true);
  expect(coastSpecies.has("dewshell")).toBe(true);

  // Galeblade, Brimhorn, and Gritclaw are strictly ultra-rare (<= 5%) on eastern ridge/cliffs only in Zone 1
  for (const rare of ["galeblade", "brimhorn", "gritclaw"] as const) {
    const sitesWithRare = HABITATS.r1_sunmeadow.filter(s => (s.weights[rare] ?? 0) > 0);
    expect(sitesWithRare.length).toBeGreaterThan(0);
    for (const s of sitesWithRare) {
      expect(s.id.startsWith("ridge-") || s.id.startsWith("eastcliffs-")).toBe(true);
      const total = Object.values(s.weights).reduce((sum, w) => sum + (w ?? 0), 0);
      expect((s.weights[rare] ?? 0) / total).toBeLessThanOrEqual(0.05);
    }
  }

  // Keep Zone 2 wild habitats free of premature evolved Zone 1 forms
  for (const evolved of ["tideback", "screechwing", "velvetail", "grumbear", "trailbound", "flarefang", "craghorn"]) {
    expect(coastSpecies.has(evolved)).toBe(false);
  }

  // Every Driftglass Coast site scales cleanly above Zone 1's meadow levels
  for (const site of coastSites) {
    expect(site.min).toBeGreaterThan(valleyMeadowMax);
  }

  // Coastal shore sites retain water specialists (scuttlet + dewshell) on repeat visits; non-water rotates on cliffs
  const shore = coastSites.find(s => s.id === "shore-0")!;
  const rolls = Array.from({ length: 100 }, (_, i) => (i + 0.5) / 100);
  expect(rolls.some(r => rollWild(shore, "scuttlet", () => r).speciesId === "scuttlet")).toBe(true);
  expect(rolls.some(r => rollWild(shore, "dewshell", () => r).speciesId === "dewshell")).toBe(true);

  const cliffs = coastSites.find(s => s.id === "cliffs-0")!;
  expect(rolls.every(r => rollWild(cliffs, "wicklet", () => r).speciesId !== "wicklet")).toBe(true);

  // Territorial coastal species can roll territorial temperament
  const fierce = rollWild(cliffs, undefined, () => 0.05);
  expect(fierce.speciesId).toBe("tuskip");
  expect(fierce.temperament).toBe("territorial");
});

test("ridge Gritclaws are ultra-rare, vary in temperament, and never repeat at one site", () => {
  const ridge = HABITATS.r1_sunmeadow.find(s => s.id === "ridge-0")!;
  const rolls = Array.from({ length: 100 }, (_, i) => (i + 0.5) / 100);
  expect(rolls.filter(r => rollWild(ridge, undefined, () => r).speciesId === "gritclaw")).toHaveLength(4);
  for (const r of rolls) expect(rollWild(ridge, "gritclaw", () => r).speciesId).not.toBe("gritclaw");
  for (const mood of [0.2, 0.6, 0.9]) {
    // gritclaw sits at index [23..24) of total weight 25 -> roll 0.94 picks gritclaw
    const draws = [0.94, mood, 0.5];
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
