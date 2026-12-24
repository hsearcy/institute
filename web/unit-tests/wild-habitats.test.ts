import { expect, test } from "bun:test";
import { MONSTER_SPECIES, remainingApprentices, type MonsterSpeciesId, type PlayableZoneId } from "@institute/shared";
import { HABITATS, isInSafeSettlement, rollWild, SCRIPTED } from "../src/monsters/WildHabitats";
import { terrainHeight, valleyCreekX } from "../src/monsters/WildreachWorld";

test("tutorial and guardian stay fixed; every habitat has dry ground, valid species, safe-zone clearance, and varied residents", () => {
  expect(SCRIPTED.r1_sunmeadow.map(s => s.id)).toEqual(["r1-puffowl-1", "r1-briarstag"]);
  expect(SCRIPTED.r1_sunmeadow[1].guardianOnly).toBe(true);
  for (const zone of Object.keys(HABITATS) as PlayableZoneId[]) {
    for (const site of HABITATS[zone]) {
      expect(terrainHeight(site.x, site.z, zone)).toBeGreaterThanOrEqual(0.05);
      expect(isInSafeSettlement(zone, site.x, site.z, 2.0)).toBe(false);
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
  // Safe settlement checks for both Beacon Town and expanded Saltpray Post (x: -162..-84, z: -34..42)
  expect(isInSafeSettlement("r1_sunmeadow", 0, -40)).toBe(true);
  expect(isInSafeSettlement("r1_sunmeadow", 0, 10)).toBe(false);
  expect(isInSafeSettlement("r2_driftglass", -148, 12)).toBe(true);
  expect(isInSafeSettlement("r2_driftglass", -122, 8)).toBe(true);
  expect(isInSafeSettlement("r2_driftglass", -112, 16)).toBe(true);
  expect(isInSafeSettlement("r2_driftglass", -88, 6)).toBe(true);
  expect(isInSafeSettlement("r2_driftglass", -76, 6)).toBe(false);
  expect(isInSafeSettlement("r2_driftglass", -48, -66)).toBe(false);

  const valleySites = HABITATS.r1_sunmeadow;
  for (const site of valleySites) {
    expect(isInSafeSettlement("r1_sunmeadow", site.x, site.z)).toBe(false);
    expect(terrainHeight(site.x, site.z, "r1_sunmeadow")).toBeGreaterThanOrEqual(0.15);
    expect(Math.abs(site.x - valleyCreekX(site.z))).toBeGreaterThanOrEqual(8.5);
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

  // Expanded Driftglass Coast: 42-50 habitats, ZERO inside or adjacent to Saltpray Post (x >= -80), dense coverage across Beach, Stacks & Headland!
  const coastSites = HABITATS.r2_driftglass;
  expect(coastSites.length).toBeGreaterThanOrEqual(42);
  expect(coastSites.length).toBeLessThanOrEqual(52);
  for (const site of coastSites) {
    expect(isInSafeSettlement("r2_driftglass", site.x, site.z)).toBe(false);
    expect(site.x).toBeGreaterThanOrEqual(-80);
    expect(terrainHeight(site.x, site.z, "r2_driftglass")).toBeGreaterThanOrEqual(0.15);
  }

  // Dense grid across Shellwind Beach, Sea Stacks & Eastern Headland (excluding Saltpray Post harbor peninsula)
  let worstCoastDist = 0;
  for (let x = -80; x <= 160; x += 5) {
    for (let z = -104; z <= 104; z += 5) {
      if (isInSafeSettlement("r2_driftglass", x, z)) continue;
      if (terrainHeight(x, z, "r2_driftglass") < 0.15) continue;
      const d = nearestDist(coastSites, x, z);
      if (d > worstCoastDist) worstCoastDist = d;
    }
  }
  expect(worstCoastDist).toBeLessThanOrEqual(38);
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

test("Whispering Canopy has dense wilderness coverage, safe Fernhollow Outpost clearance, native species, and Firefly Hollow alphas", () => {
  expect(SCRIPTED.r3_canopy).toEqual([]);
  expect(isInSafeSettlement("r3_canopy", -86, 74)).toBe(true);
  expect(isInSafeSettlement("r3_canopy", -88, 76)).toBe(true);
  expect(isInSafeSettlement("r3_canopy", -82, 70)).toBe(true);
  expect(isInSafeSettlement("r3_canopy", -78, 66)).toBe(true);
  expect(isInSafeSettlement("r3_canopy", -46, 62)).toBe(false);
  expect(isInSafeSettlement("r3_canopy", 18, 22)).toBe(false);

  const canopySites = HABITATS.r3_canopy;
  expect(canopySites.length).toBeGreaterThanOrEqual(40);
  expect(canopySites.length).toBeLessThanOrEqual(52);

  for (const site of canopySites) {
    expect(isInSafeSettlement("r3_canopy", site.x, site.z)).toBe(false);
    expect(terrainHeight(site.x, site.z, "r3_canopy")).toBeGreaterThanOrEqual(0.15);
    expect(site.x).toBeGreaterThanOrEqual(-126);
    expect(site.x).toBeLessThanOrEqual(126);
    expect(site.z).toBeGreaterThanOrEqual(-116);
    expect(site.z).toBeLessThanOrEqual(116);
  }

  const nearestDist = (x: number, z: number) =>
    canopySites.reduce((best, s) => Math.min(best, Math.hypot(x - s.x, z - s.z)), Infinity);

  let worstCanopyDist = 0;
  for (let x = -126; x <= 126; x += 4) {
    for (let z = -116; z <= 116; z += 4) {
      if (isInSafeSettlement("r3_canopy", x, z)) continue;
      const d = nearestDist(x, z);
      if (d > worstCanopyDist) worstCanopyDist = d;
    }
  }
  expect(worstCanopyDist).toBeLessThanOrEqual(32);

  const canopySpecies = new Set(canopySites.flatMap(s => Object.keys(s.weights)));
  for (const native of [
    "barkit",
    "wispoot",
    "saplet",
    "snapbud",
    "loomcap",
    "mothwick",
    "gliderin",
    "fernwhisk",
  ]) {
    expect(canopySpecies.has(native)).toBe(true);
  }
  for (const shifted of [
    "galeblade",
    "twigkin",
    "nappaw",
    "grumbear",
    "brimhorn",
    "gritclaw",
    "prismite",
    "brambloon",
    "screechwing",
  ]) {
    expect(canopySpecies.has(shifted)).toBe(true);
  }

  const fireflySites = canopySites.filter(s => s.id.startsWith("firefly-"));
  expect(fireflySites.length).toBeGreaterThan(0);
  const fireflySpecies = new Set(fireflySites.flatMap(s => Object.keys(s.weights)));
  for (const alpha of ["barklynx", "hollowoot", "sporemaw", "glaivewing"]) {
    expect(fireflySpecies.has(alpha)).toBe(true);
  }

  const coastMax = Math.max(...HABITATS.r2_driftglass.map(s => s.max));
  for (const site of canopySites) {
    expect(site.min).toBeGreaterThan(coastMax);
    if (site.id.startsWith("mossroot-")) {
      expect([site.min, site.max]).toEqual([27, 30]);
    } else if (site.id.startsWith("hollows-")) {
      expect([site.min, site.max]).toEqual([29, 32]);
    } else if (site.id.startsWith("boughs-")) {
      expect([site.min, site.max]).toEqual([30, 34]);
    } else if (site.id.startsWith("highcanopy-")) {
      expect([site.min, site.max]).toEqual([32, 36]);
    } else if (site.id.startsWith("firefly-")) {
      expect([site.min, site.max]).toEqual([34, 38]);
    }
  }

  // Fierce Canopy natives can roll territorial temperament and non-water natives rotate on repeat visits
  const mossroot = canopySites.find(s => s.id === "mossroot-0")!;
  const fierce = rollWild(mossroot, undefined, () => 0.05);
  expect(fierce.speciesId).toBe("barkit");
  expect(fierce.temperament).toBe("territorial");
  const rolls = Array.from({ length: 100 }, (_, i) => (i + 0.5) / 100);
  expect(rolls.every(r => rollWild(mossroot, "barkit", () => r).speciesId !== "barkit")).toBe(true);
  expect(rolls.every(r => rollWild(mossroot, "snapbud", () => r).speciesId !== "snapbud")).toBe(true);
});

test("Cindersteppe Basin has dense wilderness coverage, safe Redrock Outpost clearance, native Stage 1-2/rare species, and excludes Stage 3 finals", () => {
  expect(SCRIPTED.r4_cindersteppe).toEqual([]);
  expect(isInSafeSettlement("r4_cindersteppe", -90, 74)).toBe(true);
  expect(isInSafeSettlement("r4_cindersteppe", -88, 76)).toBe(true);
  expect(isInSafeSettlement("r4_cindersteppe", -84, 70)).toBe(true);
  expect(isInSafeSettlement("r4_cindersteppe", -80, 66)).toBe(true);
  expect(isInSafeSettlement("r4_cindersteppe", -56, 78)).toBe(false);
  expect(isInSafeSettlement("r4_cindersteppe", 24, 24)).toBe(false);

  const cinderSites = HABITATS.r4_cindersteppe;
  expect(cinderSites.length).toBeGreaterThanOrEqual(44);
  expect(cinderSites.length).toBeLessThanOrEqual(56);

  for (const site of cinderSites) {
    expect(isInSafeSettlement("r4_cindersteppe", site.x, site.z)).toBe(false);
    expect(terrainHeight(site.x, site.z, "r4_cindersteppe")).toBeGreaterThanOrEqual(0.15);
    expect(site.x).toBeGreaterThanOrEqual(-130);
    expect(site.x).toBeLessThanOrEqual(130);
    expect(site.z).toBeGreaterThanOrEqual(-120);
    expect(site.z).toBeLessThanOrEqual(120);
  }

  const nearestDist = (x: number, z: number) =>
    cinderSites.reduce((best, s) => Math.min(best, Math.hypot(x - s.x, z - s.z)), Infinity);

  let worstCinderDist = 0;
  for (let x = -130; x <= 130; x += 5) {
    for (let z = -120; z <= 120; z += 5) {
      if (isInSafeSettlement("r4_cindersteppe", x, z)) continue;
      const d = nearestDist(x, z);
      if (d > worstCinderDist) worstCinderDist = d;
    }
  }
  expect(worstCinderDist).toBeLessThanOrEqual(34);

  const cinderSpecies = new Set(cinderSites.flatMap(s => Object.keys(s.weights)));
  for (const native of [
    "cindermole",
    "coalback",
    "cindernewt",
    "ashwing",
    "clinket",
    "clangor",
    "miragynx",
    "scorpire",
  ]) {
    expect(cinderSpecies.has(native)).toBe(true);
  }
  for (const fitting of ["pebblit", "dunecko", "wicklet", "brimhorn", "gritclaw", "voltkit", "flarefang"]) {
    expect(cinderSpecies.has(fitting)).toBe(true);
  }
  // Keep Stage 3 finals out of regular wild spawns (trainers & Obsidian Forge only!)
  for (const stage3 of ["magmadillo", "volcadrake", "anvilon"]) {
    expect(cinderSpecies.has(stage3)).toBe(false);
  }

  for (const site of cinderSites) {
    expect(site.min).toBeGreaterThanOrEqual(38);
    expect(site.max).toBeLessThanOrEqual(49);
  }

  const redrock = cinderSites.find(s => s.id === "redrock-0")!;
  const fierce = rollWild(redrock, undefined, () => 0.05);
  expect(fierce.speciesId).toBe("cindermole");
  expect(fierce.temperament).toBe("territorial");
  const rolls = Array.from({ length: 100 }, (_, i) => (i + 0.5) / 100);
  expect(rolls.every(r => rollWild(redrock, "cindermole", () => r).speciesId !== "cindermole")).toBe(true);
});

test("Frostspire Peaks has dense wilderness coverage, safe Glacier Watch Outpost clearance, native Stage 1-2/rare Ice species, and excludes Stage 3 finals", () => {
  expect(SCRIPTED.r5_frostspire).toEqual([]);
  expect(isInSafeSettlement("r5_frostspire", -90, 74)).toBe(true);
  expect(isInSafeSettlement("r5_frostspire", -88, 76)).toBe(true);
  expect(isInSafeSettlement("r5_frostspire", -84, 70)).toBe(true);
  expect(isInSafeSettlement("r5_frostspire", -80, 66)).toBe(true);
  expect(isInSafeSettlement("r5_frostspire", -56, 78)).toBe(false);
  expect(isInSafeSettlement("r5_frostspire", 24, 24)).toBe(false);

  const frostSites = HABITATS.r5_frostspire;
  expect(frostSites.length).toBeGreaterThanOrEqual(48);
  expect(frostSites.length).toBeLessThanOrEqual(56);

  for (const site of frostSites) {
    expect(isInSafeSettlement("r5_frostspire", site.x, site.z, 2.0)).toBe(false);
    expect(terrainHeight(site.x, site.z, "r5_frostspire")).toBeGreaterThanOrEqual(0.15);
    expect(site.x).toBeGreaterThanOrEqual(-130);
    expect(site.x).toBeLessThanOrEqual(130);
    expect(site.z).toBeGreaterThanOrEqual(-120);
    expect(site.z).toBeLessThanOrEqual(120);
  }

  const nearestDist = (x: number, z: number) =>
    frostSites.reduce((best, s) => Math.min(best, Math.hypot(x - s.x, z - s.z)), Infinity);

  let worstFrostDist = 0;
  for (let x = -130; x <= 130; x += 5) {
    for (let z = -120; z <= 120; z += 5) {
      if (isInSafeSettlement("r5_frostspire", x, z)) continue;
      const d = nearestDist(x, z);
      if (d > worstFrostDist) worstFrostDist = d;
    }
  }
  expect(worstFrostDist).toBeLessThanOrEqual(34);

  const frostSpecies = new Set(frostSites.flatMap(s => Object.keys(s.weights)));
  for (const native of [
    "snowdle",
    "frostcrest",
    "snowtusk",
    "frosthide",
    "snowyn",
    "aurorane",
    "mirrormink",
    "rimeshade",
  ]) {
    expect(frostSpecies.has(native)).toBe(true);
  }
  // Keep Stage 3 finals out of regular wild spawns (trainers & Aurora Observatory only!)
  for (const stage3 of ["emperime", "glaciadon", "borealux"]) {
    expect(frostSpecies.has(stage3)).toBe(false);
  }

  for (const site of frostSites) {
    expect(site.min).toBeGreaterThanOrEqual(45);
    expect(site.max).toBeLessThanOrEqual(53);
  }

  const glacier = frostSites.find(s => s.id === "glacierwatch-0")!;
  const rolls = Array.from({ length: 100 }, (_, i) => (i + 0.5) / 100);
  expect(rolls.every(r => rollWild(glacier, "snowdle", () => r).speciesId !== "snowdle")).toBe(true);
});

test("Starfall Citadel has 48-54 diverse habitats, safe Cloudgate Landing clearance, native Stage 1-2/rare Dragon-Astral species, and excludes Stage 3 finals", () => {
  expect(SCRIPTED.c1_starfall_citadel).toEqual([]);
  expect(isInSafeSettlement("c1_starfall_citadel", 0, 88)).toBe(true);
  expect(isInSafeSettlement("c1_starfall_citadel", -10, 84)).toBe(true);
  expect(isInSafeSettlement("c1_starfall_citadel", 14, 88)).toBe(true);
  expect(isInSafeSettlement("c1_starfall_citadel", 0, 76)).toBe(true);
  expect(isInSafeSettlement("c1_starfall_citadel", 0, 56)).toBe(false);
  expect(isInSafeSettlement("c1_starfall_citadel", -68, 22)).toBe(false);

  const citadelSites = HABITATS.c1_starfall_citadel;
  expect(citadelSites.length).toBeGreaterThanOrEqual(48);
  expect(citadelSites.length).toBeLessThanOrEqual(54);

  for (const site of citadelSites) {
    expect(isInSafeSettlement("c1_starfall_citadel", site.x, site.z, 2.0)).toBe(false);
    expect(terrainHeight(site.x, site.z, "c1_starfall_citadel")).toBeGreaterThanOrEqual(0.15);
    expect(site.x).toBeGreaterThanOrEqual(-130);
    expect(site.x).toBeLessThanOrEqual(130);
    expect(site.z).toBeGreaterThanOrEqual(-120);
    expect(site.z).toBeLessThanOrEqual(120);
    expect(site.min).toBeGreaterThanOrEqual(52);
    expect(site.max).toBeLessThanOrEqual(60);
  }

  const citadelSpecies = new Set(citadelSites.flatMap(s => Object.keys(s.weights)));
  for (const native of [
    "nebuleap",
    "astragale",
    "solcub",
    "heliogrif",
    "cosmip",
    "astravern",
    "chronobell",
    "lunaplume",
  ]) {
    expect(citadelSpecies.has(native)).toBe(true);
  }
  for (const crossZone of [
    "miragynx",
    "rimeshade",
    "mirrormink",
    "fernwhisk",
    "briarstag",
    "galeblade",
    "voltkit",
    "prismite",
  ]) {
    expect(citadelSpecies.has(crossZone)).toBe(true);
  }
  // Keep Stage 3 finals strictly out of wild spawns (Trainers & Captain Rook only!)
  for (const stage3 of ["celestallion", "solarex", "aetherion"]) {
    expect(citadelSpecies.has(stage3)).toBe(false);
  }

  const outer = citadelSites.find(s => s.id === "cloudgateouter-0")!;
  const rolls = Array.from({ length: 100 }, (_, i) => (i + 0.5) / 100);
  expect(rolls.every(r => rollWild(outer, "nebuleap", () => r).speciesId !== "nebuleap")).toBe(true);
});

test("each Warden checks only their own apprentices and honors existing victories", () => {
  for (const [leader, a, b] of [["tr_r1_rowan", "tr_r1_fern", "tr_r1_jasper"], ["tr_r2_mara", "tr_r2_penn", "tr_r2_cora"]]) {
    expect(remainingApprentices(leader, []).map(t => t.id)).toEqual([a, b]);
    expect(remainingApprentices(leader, [b]).map(t => t.id)).toEqual([a]);
    expect(remainingApprentices(leader, [a, b])).toEqual([]);
    expect(remainingApprentices(leader, [leader])).toEqual([]);
    expect(remainingApprentices(a, [])).toEqual([]);
  }
  expect(remainingApprentices("tr_r4_torin", []).map(t => t.id)).toEqual([
    "tr_r4_ember",
    "tr_r4_flintsmith",
    "tr_r4_kora",
  ]);
  expect(remainingApprentices("tr_r4_torin", ["tr_r4_ember", "tr_r4_kora"]).map(t => t.id)).toEqual([
    "tr_r4_flintsmith",
  ]);
  expect(remainingApprentices("tr_r4_torin", ["tr_r4_ember", "tr_r4_flintsmith", "tr_r4_kora"])).toEqual([]);
  expect(remainingApprentices("tr_r5_astrid", []).map(t => t.id)).toEqual([
    "tr_r5_lyra",
    "tr_r5_orion",
    "tr_r5_nova",
  ]);
  expect(remainingApprentices("tr_r5_astrid", ["tr_r5_lyra", "tr_r5_nova"]).map(t => t.id)).toEqual([
    "tr_r5_orion",
  ]);
  expect(remainingApprentices("tr_r5_astrid", ["tr_r5_lyra", "tr_r5_orion", "tr_r5_nova"])).toEqual([]);
});
