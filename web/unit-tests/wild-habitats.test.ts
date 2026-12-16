import { expect, test } from "bun:test";
import { remainingApprentices, type PlayableZoneId } from "@institute/shared";
import { HABITATS, rollWild, SCRIPTED } from "../src/monsters/WildHabitats";
import { terrainHeight } from "../src/monsters/WildreachWorld";

test("tutorial and guardian stay fixed; every habitat has dry ground and varied residents", () => {
  expect(SCRIPTED.r1_sunmeadow.map(s => s.id)).toEqual(["r1-puffowl-1", "r1-briarstag"]);
  expect(SCRIPTED.r1_sunmeadow[1].guardianOnly).toBe(true);
  for (const zone of Object.keys(HABITATS) as PlayableZoneId[]) {
    for (const site of HABITATS[zone]) {
      expect(terrainHeight(site.x, site.z, zone)).toBeGreaterThanOrEqual(-0.1);
      const low = rollWild(site, undefined, () => 0);
      const high = rollWild(site, undefined, () => 0.999);
      expect(low.level).toBe(site.min);
      expect(high.level).toBe(site.max);
      expect(low.speciesId).not.toBe(high.speciesId);
      expect(high.temperament).toBe("skittish");
    }
  }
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
