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
  "tideback",
  "screechwing",
  "grumbear",
  "flarefang",
  "craghorn",
  "timbermaw",
  "wildhowl",
  "rendmane",
  "glaivewing",
  "abysshell",
  "nighttalon",
  "elderhorn",
  "infernyx",
  "scuttlet",
  "tuskip",
  "inklet",
  "knuckrill",
  "barkit",
  "barklynx",
  "hollowoot",
  "saplet",
  "sapfang",
  "snapbud",
  "sporemaw",
]);

const WATER_SPECIALISTS = new Set<MonsterSpeciesId>([
  "dewshell",
  "tideback",
  "abysshell",
  "scuttlet",
  "glimstar",
  "kelpup",
  "gullpip",
  "tuskip",
  "inklet",
  "knuckrill",
  "barkit",
  "barklynx",
  "hollowoot",
  "saplet",
  "sapfang",
  "snapbud",
  "sporemaw",
]);

export function isInSafeSettlement(zoneId: PlayableZoneId, x: number, z: number): boolean {
  if (zoneId === "r1_sunmeadow") {
    return x >= -39 && x <= 31 && z >= -68 && z <= -20;
  }
  if (zoneId === "r2_driftglass") {
    return Math.hypot(x + 32, z - 8) <= 8;
  }
  if (zoneId === "r3_canopy") {
    return Math.hypot(x + 86, z - 74) <= 18;
  }
  return false;
}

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
  r3_canopy: [],
};

const bank = { puffowl: 5, burrpup: 5, nappaw: 4, pipwool: 4, cheeknut: 3, mallowbun: 1 };
export const HABITATS: Record<PlayableZoneId, HabitatSite[]> = {
  r1_sunmeadow: [
    ...sites("meadow", 2, 5, { cheeknut: 6, pipwool: 6, puffowl: 5, burrpup: 4, nappaw: 2, mallowbun: 1 }, [
      [-14, 18, 8], [24, 14, 8.5], [-16, 44, 8], [36, 34, 8.5], [18, 54, 9], [-8, 60, 8.5],
      [-46, 16, 7.5], [-62, 68, 9], [10, 82, 8.5], [-28, 86, 6.5], [-94, 18, 9.5],
      // Wide off-path glades across west, northwest, east, and southwest Birchlight Meadow
      [-68, -4, 9.5], [-114, -10, 10], [-132, 34, 10], [-118, 86, 10], [-82, 118, 9.5],
      [-44, 126, 9], [-18, 114, 9], [58, 12, 9.5], [84, -14, 9], [74, 48, 9.5],
      [-34, -8, 8.5], [36, -6, 8.5],
    ]),
    // Northwoods behind Beacon Town's north wall and flanking the west wall & northwestern timberline
    ...sites("northwoods", 2, 6, { cheeknut: 6, pipwool: 5, puffowl: 5, burrpup: 4, nappaw: 2, mallowbun: 1 }, [
      [0, -82, 9], [-36, -82, 9], [38, -80, 9],
      [-54, -46, 9], [-76, -80, 9.5], [-104, -50, 9.5], [-126, -80, 9.5],
      [-162, -74, 9.5], [-156, -34, 9.5],
    ]),
    // Northern highland glades between Beacon Town's east wall and the Moss Courtyard approach
    ...sites("northhighland", 5, 9, { pipwool: 5, puffowl: 5, burrpup: 4, cheeknut: 4, nappaw: 3, mallowbun: 1 }, [
      [48, -44, 9], [76, -78, 9.5], [84, -44, 9], [112, -82, 8.5],
    ]),
    // Far west woods, Birch Hollow perimeter & western knoll glades
    ...sites("westwoods", 3, 7, { cheeknut: 5, burrpup: 5, pipwool: 4, nappaw: 4, puffowl: 3, mallowbun: 1 }, [
      [-160, 10, 9.5], [-158, 58, 9.5], [-156, 106, 10],
      [-122, 136, 9.5], [-160, 156, 9.5], [-114, 182, 9.5], [-158, 206, 9.5],
    ]),
    // Ring all four shores of Pebble Pond with thirsty meadow foraging squads
    ...sites("pond", 3, 5, bank, [
      [-34, 38, 5.5], [-56, 17, 5.5], [-82, 30, 5.5], [-52, 54, 5.5],
    ]),
    // Follow Pebblebrook Creek from upper woods down to the far southern valley banks
    ...sites("creek", 5, 7, bank, [
      [49, 118, 6.5], [53, 176, 6.5], [48, 72, 6.5], [76, 102, 6.5], [74, 206, 7], [50, 248, 7],
    ]),
    ...sites("crossing", 5, 7, { burrpup: 5, nappaw: 4, pipwool: 4, cheeknut: 3, puffowl: 3 }, [
      [14, 152, 9], [36, 152, 6.5], [94, 134, 8], [98, 168, 9],
      // Broad southern and southeastern valley clearings off the main bridge road
      [-64, 168, 9.5], [-18, 192, 10], [26, 204, 9.5], [108, 202, 10], [154, 184, 9.5], [196, 152, 9],
      [-16, 160, 9],
    ]),
    // Far south valley meadows & southern bluffs overlooking Pebblebrook's lower basin
    ...sites("southbluffs", 6, 10, { burrpup: 5, nappaw: 5, pipwool: 4, puffowl: 4, cheeknut: 3, mallowbun: 1 }, [
      [-156, 256, 9.5], [-110, 232, 9.5], [-108, 272, 9.5],
      [-64, 224, 9.5], [-60, 270, 9.5], [-10, 248, 9.5], [12, 274, 9.5],
      [94, 252, 9.5], [138, 236, 9.5], [142, 274, 9.5],
      [186, 212, 9.5], [190, 262, 9.5], [226, 236, 9.5], [226, 272, 9.5],
    ]),
    ...sites("windmill", 7, 10, { puffowl: 6, pipwool: 5, burrpup: 4, cheeknut: 3, nappaw: 3, mallowbun: 1 }, [
      [124, 126, 8.5], [118, 92, 7.5], [104, 58, 7.5], [156, 134, 7.5], [186, 114, 8.5], [142, 72, 8.5],
      // Outer Windmill hillsides & far eastern foothills
      [210, 96, 8.5], [168, 156, 8.5], [110, 26, 8.5],
      [226, 182, 8.5], [228, 132, 8.5], [228, 66, 8.5],
    ]),
    // Sunstone Ridge: rocky Pebblit country with ultra-rare (~4% each) Brimhorn, Gritclaw & Galeblade
    ...sites("ridge", 9, 12, { pebblit: 7, pipwool: 4, puffowl: 4, nappaw: 4, burrpup: 3, brimhorn: 1, gritclaw: 1, galeblade: 1 }, [
      [136, 20, 8], [154, 42, 7.5], [122, 12, 7], [166, 6, 8], [174, 24, 7], [176, -12, 7.5], [158, -18, 7], [134, -24, 7.5],
      // Eastern Sunstone bluffs & western Sanctum glade
      [206, 36, 8], [202, -16, 8], [112, -32, 7.5], [140, -52, 8],
    ]),
    // Far northeastern cliffs & outer Moss Courtyard rim (ultra-rare Brimhorn, Gritclaw & Galeblade)
    ...sites("eastcliffs", 9, 13, { pebblit: 7, nappaw: 5, puffowl: 4, burrpup: 4, mallowbun: 2, brimhorn: 1, gritclaw: 1, galeblade: 1 }, [
      [228, 16, 8], [228, -38, 8], [222, -80, 8], [188, -82, 8], [144, -80, 8], [194, -46, 8],
    ]),
  ],
  r2_driftglass: [
    // Water-heavy coastal banks ringing Shellwind Cove's sandy shores
    ...sites("shore", 15, 18, { scuttlet: 5, glimstar: 4, kelpup: 4, dewshell: 2, gullpip: 2 }, [
      [-24, 16, 4.2], [-48, 22, 4.0], [-34, 24, 3.8],
    ]),
    // Shellwind Cove clearings outside the Saltpray Post campfire plaza
    ...sites("cove", 16, 19, { kelpup: 5, dunecko: 5, scuttlet: 3, glimstar: 3, gullpip: 3 }, [
      [-21, 2, 3.8], [-20, -14, 4.5], [-36, -18, 4.0],
      [-54, -6, 4.0], [-52, 8, 4.0], [-46, -24, 3.8],
    ]),
    // Sea Stack Causeway decks and windswept sea stacks
    ...sites("causeway", 19, 22, { gullpip: 5, tuskip: 5, kelpup: 3, knuckrill: 3, scuttlet: 2 }, [
      [0, 5, 3.6], [12, 26, 3.5], [22, -4, 3.8], [22, 5, 3.5],
    ]),
    // Southern Tidecave approaches and sea rocks
    ...sites("tidecave", 21, 24, { inklet: 5, knuckrill: 5, scuttlet: 3, tuskip: 3, dunecko: 2 }, [
      [36, 26, 3.6], [42, 16, 3.6], [58, 24, 3.6], [54, 36, 3.6],
    ]),
    // Northern Headland and Leaning Lighthouse bluffs
    ...sites("cliffs", 22, 26, { tuskip: 4, prismite: 5, wicklet: 5, dunecko: 4, knuckrill: 3, inklet: 2, voltkit: 3 }, [
      [46, -4, 3.6], [40, -20, 3.8], [50, -24, 3.4], [60, -22, 3.4],
      [42, -42, 3.8], [62, -42, 3.8], [44, -54, 3.6], [64, -54, 3.6],
    ]),
  ],
  r3_canopy: [
    // Mossroot Floor (SW & South forest clearings outside Fernhollow Outpost)
    ...sites("mossroot", 27, 30, { barkit: 6, wispoot: 5, saplet: 5, snapbud: 5, twigkin: 4, brambloon: 3, nappaw: 3, fernwhisk: 1 }, [
      [-114, 102, 7.5], [-114, 52, 7.5], [-76, 104, 7.5], [-62, 62, 7.5],
      [-46, 88, 8.0], [-32, 50, 7.5], [-12, 102, 8.0], [-12, 68, 8.0], [-6, 36, 7.5],
    ]),
    // Deep Hollows (West & Northwest shadowed ancient redwood hollows)
    ...sites("hollows", 29, 32, { wispoot: 6, loomcap: 6, mothwick: 5, saplet: 4, snapbud: 4, gritclaw: 3, grumbear: 3, fernwhisk: 1 }, [
      [-114, 16, 8.0], [-114, -22, 8.0], [-114, -60, 8.0], [-112, -98, 8.0],
      [-76, 22, 8.0], [-74, -14, 7.5], [-76, -52, 8.0], [-74, -96, 8.0],
      [-38, 12, 8.0], [-38, -24, 8.0], [-38, -62, 8.0], [-36, -100, 8.0],
      [-2, -2, 8.0], [-2, -40, 8.0], [-2, -78, 8.0],
    ]),
    // Lantern Boughs (Central & Southeast elevated canopy glades and bough spurs)
    ...sites("boughs", 30, 34, { gliderin: 6, barkit: 5, mothwick: 5, snapbud: 4, galeblade: 4, screechwing: 4, brimhorn: 3, fernwhisk: 1 }, [
      [26, 98, 8.0], [26, 62, 8.0], [22, 32, 7.0],
      [64, 102, 8.0], [64, 68, 8.0], [54, 42, 7.5],
      [106, 102, 8.0], [108, 66, 8.0], [106, 32, 8.0],
    ]),
    // High Canopy (North-Central & East towering redwood shelves)
    ...sites("highcanopy", 32, 36, { gliderin: 6, loomcap: 5, saplet: 5, barkit: 4, prismite: 4, galeblade: 4, gritclaw: 3, brimhorn: 3, grumbear: 2, fernwhisk: 1 }, [
      [32, 6, 7.0], [34, -26, 7.5], [34, -64, 8.0],
      [2, -104, 8.0], [36, -102, 8.0],
      [72, 10, 8.0], [72, -22, 8.0],
      [110, -4, 8.0], [110, -38, 8.0],
    ]),
    // Firefly Hollow (NE twilight glade & Treetop Ring perimeter with rare Stage 2 alphas!)
    ...sites("firefly", 34, 38, { mothwick: 6, loomcap: 6, gliderin: 5, wispoot: 4, prismite: 4, screechwing: 3, fernwhisk: 2, barklynx: 1, hollowoot: 1, sporemaw: 1, glaivewing: 1 }, [
      [62, -52, 6.5], [96, -54, 7.0], [58, -86, 7.5],
      [74, -106, 7.5], [112, -74, 7.5], [114, -106, 7.0],
    ]),
  ],
};

export function rollWild(site: HabitatSite, previous?: MonsterSpeciesId, rng = Math.random): WildSpawnSpec {
  // Keep water specialists common even on return visits. Other sites rotate species.
  const pool = (Object.keys(site.weights) as MonsterSpeciesId[])
    .filter(id => id !== previous || WATER_SPECIALISTS.has(id));
  const weight = (id: MonsterSpeciesId) => site.weights[id]! * (id === previous ? 0.5 : 1);
  let pick = rng() * pool.reduce((sum, id) => sum + weight(id), 0);
  const speciesId = pool.find(id => (pick -= weight(id)) < 0) ?? pool[0]!;
  const mood = rng();
  const temperament = TERRITORIAL_WILD_SPECIES.has(speciesId) && mood < 0.4
    ? "territorial" : mood > 0.75 ? "skittish" : "curious";
  const level = site.min + Math.floor(rng() * (site.max - site.min + 1));
  return { site, id: site.id, homeX: site.x, homeZ: site.z, roamRadius: site.roamRadius, speciesId, level, temperament };
}
