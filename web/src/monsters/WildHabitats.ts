import type { MonsterSpeciesId, PlayableZoneId } from "@institute/shared";

export interface WildSpawnSpec {
  id: string;
  speciesId: MonsterSpeciesId;
  level: number;
  homeX: number;
  homeZ: number;
  roamRadius: number;
  guardianOnly?: boolean;
  site?: HabitatSite;
  temperament?: "territorial" | "curious" | "skittish";
}

const TERRITORIAL_WILD_SPECIES = new Set<MonsterSpeciesId>([
  "voltkit",
  "pebblit",
  "briarstag",
  "gritclaw",
  "brimhorn",
  "galeblade",
]);

type Weights = Partial<Record<MonsterSpeciesId, number>>;
export interface HabitatSite {
  id: string;
  x: number;
  z: number;
  roamRadius: number;
  min: number;
  max: number;
  weights: Weights;
}

function sites(name: string, min: number, max: number, weights: Weights, points: [number, number, number][]): HabitatSite[] {
  return points.map(([x, z, roamRadius], i) => ({ id: `${name}-${i}`, x, z, roamRadius, min, max, weights }));
}

export const SCRIPTED: Record<PlayableZoneId, WildSpawnSpec[]> = {
  r1_sunmeadow: [
    { id: "r1-puffowl-1", speciesId: "puffowl", level: 2, homeX: -22, homeZ: 6, roamRadius: 8.5 },
    {
      id: "r1-briarstag",
      speciesId: "briarstag",
      level: 15,
      homeX: 116,
      homeZ: -66,
      roamRadius: 5.5,
      guardianOnly: true,
      temperament: "territorial",
    },
  ],
  r2_driftglass: [],
};

const bank = { dewshell: 7, puffowl: 2, twigkin: 1 };
export const HABITATS: Record<PlayableZoneId, HabitatSite[]> = {
  r1_sunmeadow: [
    ...sites("meadow", 2, 5, { cheeknut: 5, pipwool: 5, puffowl: 4, burrpup: 3, twigkin: 3, nappaw: 2, mallowbun: 1 }, [
      [-14, 18, 8], [24, 14, 8.5], [-16, 44, 8], [36, 34, 8.5], [18, 54, 9], [-8, 60, 8.5],
      [-46, 16, 7.5], [-62, 68, 9], [10, 82, 8.5], [-28, 86, 6.5], [-94, 18, 9.5],
      // Wide off-path glades across west, northwest, east, and southwest Birchlight Meadow
      [-68, -4, 9.5], [-114, -10, 10], [-132, 34, 10], [-118, 86, 10], [-82, 118, 9.5],
      [-44, 126, 9], [-18, 114, 9], [58, 12, 9.5], [84, -14, 9], [74, 48, 9.5],
    ]),
    // Ring all four shores of Pebble Pond so Dewshell is reliably spotted from any approach!
    ...sites("pond", 3, 5, bank, [
      [-34, 38, 5.5], [-56, 17, 5.5], [-80, 36, 5.5], [-52, 54, 5.5],
    ]),
    // Follow Pebblebrook Creek from upper woods down to the southern valley banks
    ...sites("creek", 5, 7, bank, [
      [49, 118, 6.5], [53, 176, 6.5], [48, 72, 6.5], [76, 102, 6.5], [74, 206, 7],
    ]),
    ...sites("crossing", 5, 7, { twigkin: 4, nappaw: 3, burrpup: 4, puffowl: 2 }, [
      [14, 152, 9], [36, 152, 6.5], [94, 134, 8], [98, 168, 9],
      // Broad southern and southeastern valley clearings off the main bridge road
      [-64, 168, 9.5], [-18, 192, 10], [26, 204, 9.5], [108, 202, 10], [154, 184, 9.5], [196, 152, 9],
    ]),
    ...sites("windmill", 7, 10, { voltkit: 6, puffowl: 4, galeblade: 3, brimhorn: 3, mallowbun: 1 }, [
      [124, 126, 8.5], [118, 92, 7.5], [104, 58, 7.5], [156, 134, 7.5], [186, 114, 8.5], [142, 72, 8.5],
      // Outer Windmill hillsides & eastern slopes
      [210, 96, 8.5], [168, 150, 8.5], [110, 26, 8.5],
    ]),
    ...sites("ridge", 9, 12, { pebblit: 6, brimhorn: 5, galeblade: 4, gritclaw: 3, twigkin: 2, emberfox: 1 }, [
      [136, 20, 8], [154, 42, 7.5], [122, 12, 7], [166, 6, 8], [174, 24, 7], [176, -12, 7.5], [158, -18, 7], [134, -24, 7.5],
      // Eastern Sunstone bluffs & western Sanctum glade
      [206, 36, 8], [202, -16, 8], [112, -32, 7.5],
    ]),
  ],
  r2_driftglass: [
    ...sites("shore", 13, 15, bank, [[-24,16,4.2]]),
    ...sites("cove", 13, 15, { mallowbun: 2, puffowl: 3, voltkit: 3, pebblit: 2, dewshell: 5 }, [
      [-28,6,3.8], [-20,-14,4.5], [-16,-16,4], [-36,-18,3.8],
    ]),
    ...sites("causeway", 16, 18, { dewshell: 5, puffowl: 3, voltkit: 2 }, [[12,26,3.5], [22,-4,3.8], [0,5,3.6]]),
    ...sites("cliffs", 19, 22, { pebblit: 4, brimhorn: 4, gritclaw: 3, emberfox: 2, galeblade: 4, briarstag: 1 }, [
      [34,28,3.6], [42,24,3.4], [46,-6,3.6], [40,-20,3.8], [50,-24,3.4], [60,-22,3.2],
    ]),
  ],
};

export function rollWild(site: HabitatSite, previous?: MonsterSpeciesId, rng = Math.random): WildSpawnSpec {
  // Keep water specialists common even on return visits. Other sites rotate species.
  const pool = (Object.keys(site.weights) as MonsterSpeciesId[])
    .filter(id => id !== previous || id === "dewshell");
  const weight = (id: MonsterSpeciesId) => site.weights[id]! * (id === previous ? 0.5 : 1);
  let pick = rng() * pool.reduce((sum, id) => sum + weight(id), 0);
  const speciesId = pool.find(id => (pick -= weight(id)) < 0) ?? pool[0]!;
  const mood = rng();
  const temperament = TERRITORIAL_WILD_SPECIES.has(speciesId) && mood < 0.4
    ? "territorial" : mood > 0.75 ? "skittish" : "curious";
  const level = site.min + Math.floor(rng() * (site.max - site.min + 1));
  return { site, id: site.id, homeX: site.x, homeZ: site.z, roamRadius: site.roamRadius, speciesId, level, temperament };
}
