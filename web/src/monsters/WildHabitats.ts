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
  "cindermole",
  "coalback",
  "cindernewt",
  "ashwing",
  "clinket",
  "clangor",
  "miragynx",
  "scorpire",
  "snowtusk",
  "frosthide",
  "frostcrest",
  "glaciadon",
  "emperime",
  "rimeshade",
  "mirrormink",
  "solcub",
  "heliogrif",
  "cosmip",
  "astravern",
  "chronobell",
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
]);

export function isInSafeSettlement(
  zoneId: PlayableZoneId,
  x: number,
  z: number,
  margin = 0,
): boolean {
  if (zoneId === "r1_sunmeadow") {
    return (
      x >= -39 - margin &&
      x <= 31 + margin &&
      z >= -68 - margin &&
      z <= -20 + margin
    );
  }
  if (zoneId === "r2_driftglass") {
    return (
      x >= -162 - margin &&
      x <= -84 + margin &&
      z >= -34 - margin &&
      z <= 42 + margin
    );
  }
  if (zoneId === "r3_canopy") {
    return (
      x >= -106 - margin &&
      x <= -69 + margin &&
      z >= 57 - margin &&
      z <= 89 + margin
    );
  }
  if (zoneId === "r4_cindersteppe") {
    return (
      x >= -110 - margin &&
      x <= -70 + margin &&
      z >= 57 - margin &&
      z <= 89 + margin
    );
  }
  if (zoneId === "r5_frostspire") {
    return (
      x >= -110 - margin &&
      x <= -70 + margin &&
      z >= 57 - margin &&
      z <= 89 + margin
    );
  }
  if (zoneId === "c1_starfall_citadel") {
    return (
      x >= -24 - margin &&
      x <= 24 + margin &&
      z >= 68 - margin &&
      z <= 106 + margin
    );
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
  r4_cindersteppe: [],
  r5_frostspire: [],
  c1_starfall_citadel: [],
};

const bank = { puffowl: 5, burrpup: 5, nappaw: 4, pipwool: 4, cheeknut: 3, mallowbun: 1 };
export const HABITATS: Record<PlayableZoneId, HabitatSite[]> = {
  r1_sunmeadow: [
    ...sites("meadow", 2, 5, { cheeknut: 6, pipwool: 6, puffowl: 5, burrpup: 4, nappaw: 2, mallowbun: 1 }, [
      [-14, 18, 8], [24, 14, 8.5], [-16, 44, 8], [36, 34, 8.5], [18, 54, 9], [-8, 60, 8.5],
      [-46, 16, 7.5], [-62, 68, 9], [10, 82, 8.5], [-28, 86, 6.5], [-94, 18, 9.5],
      // Wide off-path glades across west, northwest, east, and southwest Birchlight Meadow
      [-68, -4, 9.5], [-114, -10, 10], [-132, 34, 10], [-118, 86, 10], [-82, 118, 9.5],
      [-44, 126, 9], [-18, 114, 9], [44, 12, 9.0], [84, -14, 9], [74, 48, 9.5], [82, 16, 9.0],
      [-34, -8, 8.5], [36, -6, 8.5],
    ]),
    // Northwoods behind Beacon Town's north wall and flanking the west wall & northwestern timberline
    ...sites("northwoods", 2, 6, { cheeknut: 6, pipwool: 5, puffowl: 5, burrpup: 4, nappaw: 2, mallowbun: 1 }, [
      [0, -82, 9], [-36, -82, 9], [38, -80, 9],
      [-54, -46, 9], [-76, -80, 9.5], [-104, -50, 9.5], [-122, -76, 9.5],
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
      [-34, 38, 5.5], [-56, 17, 5.5], [-85, 30, 5.5], [-52, 54, 5.5],
    ]),
    // Follow Pebblebrook Creek from upper woods down to the far southern valley banks
    ...sites("creek", 5, 7, bank, [
      [49, 118, 6.5], [53, 176, 6.5], [48, 72, 6.5], [76, 102, 6.5], [74, 206, 7], [50, 248, 7],
    ]),
    ...sites("crossing", 5, 7, { burrpup: 5, nappaw: 4, pipwool: 4, cheeknut: 3, puffowl: 3 }, [
      [14, 152, 9], [36, 152, 6.5], [94, 134, 8], [98, 168, 9],
      // Broad southern and southeastern valley clearings off the main bridge road
      [-64, 168, 9.5], [-18, 192, 10], [26, 204, 9.5], [108, 202, 10], [154, 184, 9.5], [196, 152, 9],
      [-18, 166, 9],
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
    // District 2A: Shellwind Beach central shoreline (strictly x >= -80, completely clear of Saltpray Post!)
    ...sites("shore", 15, 18, { scuttlet: 5, glimstar: 4, kelpup: 4, dewshell: 2, gullpip: 2 }, [
      [-22, 22, 6.5], [-26, -12, 6.5], [-48, 28, 7.0], [-54, -22, 7.0],
      [-72, 16, 6.5], [-72, -16, 6.5], [-40, 2, 6.5],
    ]),
    // District 2B: North Sea-Glass Dunes (z: -96..-35, x >= -80)
    ...sites("northdunes", 16, 19, { kelpup: 5, dunecko: 5, scuttlet: 3, glimstar: 3, gullpip: 3 }, [
      [-76, -46, 7.5], [-50, -42, 7.5], [-26, -38, 6.5],
      [-74, -70, 7.5], [-48, -74, 7.5], [-26, -66, 7.0],
      [-72, -90, 7.5], [-46, -90, 7.5], [-26, -86, 6.5],
    ]),
    // District 2C: South Coral Strand & Tidepools (z: 45..104, x >= -80)
    ...sites("southstrand", 16, 19, { scuttlet: 5, kelpup: 4, glimstar: 4, dunecko: 4, dewshell: 2, gullpip: 2 }, [
      [-76, 52, 7.5], [-52, 54, 7.5], [-26, 52, 6.5],
      [-74, 76, 7.5], [-50, 76, 7.5], [-28, 76, 6.5],
      [-70, 94, 7.0], [-46, 94, 7.0], [-26, 92, 6.5],
    ]),
    // District 3A: Pier & Sea Stack Causeway islets
    ...sites("causeway", 19, 22, { gullpip: 5, tuskip: 5, kelpup: 3, knuckrill: 3, scuttlet: 2 }, [
      [16, 6, 4.5], [44, 6, 4.8], [72, 6, 4.5], [44, 58, 5.5], [72, -48, 5.5],
    ]),
    // District 3B: Central Eastern Headland bluffs
    ...sites("eastbluffs", 20, 23, { tuskip: 5, dunecko: 4, gullpip: 4, knuckrill: 4, voltkit: 3, prismite: 3 }, [
      [102, -4, 7.0], [126, 4, 7.5], [150, -6, 7.0], [106, 24, 7.0], [142, 24, 7.5],
    ]),
    // District 3C: Smuggler's Tidecave approaches & cove bluffs
    ...sites("tidecave", 21, 24, { inklet: 5, knuckrill: 5, scuttlet: 3, tuskip: 3, dunecko: 2 }, [
      [102, 56, 6.5], [102, 84, 5.5], [126, 52, 6.5], [148, 56, 7.0], [150, 86, 5.5],
    ]),
    // District 3D: Lighthouse Point & Leaning Lighthouse northern bluffs
    ...sites("cliffs", 22, 26, { tuskip: 4, prismite: 5, wicklet: 5, dunecko: 4, knuckrill: 3, inklet: 2, voltkit: 3 }, [
      [104, -32, 6.5], [138, -32, 7.0], [154, -46, 6.5],
      [106, -68, 7.0], [154, -68, 6.5], [108, -96, 6.5], [148, -96, 6.5],
    ]),
  ],
  r3_canopy: [
    // Mossroot Floor (SW & South forest clearings cleanly outside Fernhollow Outpost's fenced perimeter)
    ...sites("mossroot", 27, 30, { barkit: 6, wispoot: 5, saplet: 5, snapbud: 5, twigkin: 4, brambloon: 3, nappaw: 3, fernwhisk: 1 }, [
      [-116, 104, 7.5], [-116, 46, 7.5], [-76, 106, 7.5], [-54, 62, 7.5],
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
  r4_cindersteppe: [
    // Redrock Outskirts (SW & South terracotta canyons cleanly outside Redrock Outpost's walled perimeter)
    ...sites("redrock", 38, 41, { cindermole: 6, cindernewt: 6, clinket: 5, pebblit: 4, dunecko: 4, wicklet: 3, brimhorn: 2, gritclaw: 2, miragynx: 1 }, [
      [-124, 108, 7.5], [-124, 46, 7.5], [-82, 110, 8.0], [-54, 78, 7.5], [-60, 44, 7.5],
      [-46, 108, 8.0], [-28, 60, 7.5], [-10, 108, 8.0], [-10, 72, 7.5], [-14, 40, 7.0],
    ]),
    // Terracotta Mesas (West & NW layered sandstone mesas leading to Sun Mesa Shrine)
    ...sites("mesas", 40, 43, { cindermole: 5, cindernewt: 5, clinket: 5, coalback: 3, ashwing: 3, dunecko: 4, voltkit: 3, gritclaw: 3, miragynx: 2, scorpire: 1 }, [
      [-122, 14, 8.0], [-122, -24, 8.0], [-122, -64, 8.0], [-120, -104, 8.0],
      [-86, 22, 8.0], [-84, -18, 7.5], [-86, -54, 7.5], [-84, -104, 8.0],
      [-46, 16, 8.0], [-46, -24, 8.0], [-46, -64, 8.0], [-44, -104, 8.0],
      [-12, -2, 7.5], [-12, -44, 8.0], [-12, -88, 8.0],
    ]),
    // SE Basalt Ridge & South Amber Gorge Canyons
    ...sites("basalt", 41, 45, { coalback: 5, clinket: 5, clangor: 4, cindernewt: 4, cindermole: 4, brimhorn: 4, flarefang: 3, wicklet: 3, scorpire: 2, miragynx: 1 }, [
      [22, 106, 8.0], [22, 66, 8.0], [22, 34, 7.0],
      [56, 106, 8.0], [56, 70, 8.0], [54, 34, 7.5],
      [90, 104, 8.0], [96, 68, 7.5], [122, 98, 8.0], [122, 56, 8.0],
    ]),
    // Amber Gorge Canyon Rim & East Rim Spire
    ...sites("gorge", 43, 47, { coalback: 5, ashwing: 5, clangor: 5, flarefang: 4, voltkit: 4, gritclaw: 3, brimhorn: 3, miragynx: 2, scorpire: 2 }, [
      [22, -10, 7.0], [22, -48, 8.0], [20, -90, 8.0], [22, -114, 7.5],
      [58, -110, 8.0], [56, 12, 7.0], [84, 24, 7.5], [116, 22, 7.5],
      [84, -18, 7.5], [118, -14, 8.0], [118, -50, 8.0], [42, -74, 7.5],
    ]),
    // Obsidian Forge Approach & Volcanic Rim (Stage 2 + rare encounters; Stage 3 finals reserved for Trainers & Forge!)
    ...sites("forge", 45, 49, { coalback: 6, ashwing: 6, clangor: 6, flarefang: 5, brimhorn: 4, miragynx: 3, scorpire: 3, cindermole: 2, clinket: 2 }, [
      [52, -38, 6.5], [92, -46, 7.0], [58, -86, 7.0],
      [74, -112, 7.5], [116, -78, 7.5], [120, -112, 7.0],
    ]),
  ],
  r5_frostspire: [
    // Glacier Watch Outskirts (SW & South alpine snowfields cleanly outside Glacier Watch Outpost's walled perimeter)
    ...sites("glacierwatch", 45, 48, { snowdle: 6, snowtusk: 6, snowyn: 6, pebblit: 3, galeblade: 3, prismite: 3, mirrormink: 1 }, [
      [-124, 108, 7.5], [-124, 46, 7.5], [-82, 110, 8.0], [-54, 78, 7.5], [-60, 44, 7.5],
      [-46, 108, 8.0], [-28, 60, 7.5], [-10, 108, 8.0], [-10, 72, 7.5], [-14, 40, 7.0],
    ]),
    // Mirrorlake Pass & Starlight Ridge (West & NW frozen slopes leading to NW Starlight Shrine)
    ...sites("mirrorlake", 46, 49, { snowdle: 5, snowtusk: 5, snowyn: 5, frostcrest: 3, frosthide: 3, aurorane: 3, mirrormink: 2, rimeshade: 1, prismite: 3, galeblade: 2 }, [
      [-122, 14, 8.0], [-122, -24, 8.0], [-122, -64, 8.0], [-120, -104, 8.0],
      [-86, 22, 8.0], [-84, -18, 7.5], [-86, -54, 7.5], [-84, -104, 8.0],
      [-46, 16, 8.0], [-46, -24, 8.0], [-46, -64, 8.0], [-44, -104, 8.0],
      [-12, -2, 7.5], [-12, -44, 8.0], [-12, -88, 8.0],
    ]),
    // SE Icicle Overlook & South Crystal Gorge snow basins
    ...sites("icicleoverlook", 48, 51, { frostcrest: 5, frosthide: 5, snowdle: 4, snowtusk: 4, aurorane: 4, rimeshade: 3, mirrormink: 2, clangor: 3, gritclaw: 2 }, [
      [22, 106, 8.0], [22, 66, 8.0], [22, 34, 7.0],
      [56, 106, 8.0], [56, 70, 8.0], [54, 34, 7.5],
      [90, 104, 8.0], [96, 68, 7.5], [122, 98, 8.0], [122, 56, 8.0],
    ]),
    // Crystal Gorge Rim & East Glacier Spires
    ...sites("crystalgorge", 49, 52, { frostcrest: 5, frosthide: 5, aurorane: 5, mirrormink: 3, rimeshade: 3, hollowoot: 3, clangor: 3, mothwick: 2, voltkit: 2 }, [
      [22, -10, 7.0], [22, -48, 8.0], [20, -90, 8.0], [22, -114, 7.5],
      [58, -110, 8.0], [56, 12, 7.0], [84, 24, 7.5], [116, 22, 7.5],
      [84, -12, 7.5], [118, -10, 8.0], [118, -48, 8.0],
    ]),
    // Aurora Observatory Approach & Alpine Summit Rim (Stage 2 + rares; Stage 3 finals reserved for Trainers & Observatory!)
    ...sites("observatoryrim", 50, 53, { frostcrest: 6, frosthide: 6, aurorane: 6, mirrormink: 4, rimeshade: 4, hollowoot: 3, clangor: 3, snowyn: 2, snowdle: 2 }, [
      [42, -74, 7.5], [52, -38, 6.5], [92, -46, 7.0], [58, -86, 7.0],
      [74, -112, 7.5], [116, -78, 7.5], [120, -112, 7.0],
    ]),
  ],
  c1_starfall_citadel: [
    // Cloudgate Outer Terraces (outside Cloudgate Landing walls x in [-24..24], z in [68..106] with >= 2m clearance)
    ...sites("cloudgateouter", 52, 55, { nebuleap: 6, solcub: 6, cosmip: 5, galeblade: 3, voltkit: 3, prismite: 3, chronobell: 1 }, [
      [-42, 82, 7.0], [42, 82, 7.0], [-42, 108, 7.0], [42, 108, 7.0],
      [-48, 56, 7.0], [48, 56, 7.0], [-20, 52, 6.5], [20, 52, 6.5],
    ]),
    // SW & SE Secret Cloud Overlooks (ultra-rare Lunaplume + high-level frontier favorites!)
    ...sites("cloudoverlooks", 54, 58, { nebuleap: 5, astragale: 4, solcub: 4, cosmip: 4, lunaplume: 3, fernwhisk: 3, briarstag: 2, miragynx: 2, rimeshade: 2 }, [
      [-80, 74, 7.0], [-108, 74, 7.0], [-82, 98, 7.0], [-112, 98, 7.0], [-112, 48, 7.0],
      [80, 74, 7.0], [108, 74, 7.0], [82, 98, 7.0], [112, 98, 7.0], [112, 48, 7.0],
    ]),
    // West Sunburst Cloister Terraces (Stage 1 & 2 Sun/Fairy/Dragon natives + cross-zone favorites)
    ...sites("sunburstcloister", 53, 57, { solcub: 6, heliogrif: 5, nebuleap: 5, astragale: 5, cosmip: 4, miragynx: 3, galeblade: 3, voltkit: 2, chronobell: 2 }, [
      [-58, 12, 7.0], [-82, 30, 7.0], [-108, 28, 7.0], [-112, -4, 7.0],
      [-70, -18, 7.0], [-110, -28, 7.0], [-62, -32, 7.0], [-42, -26, 6.5],
      [-90, 44, 6.5], [-44, 38, 6.5],
    ]),
    // East Prism Observatory Terraces (rare Chronobell in prism niches + Astravern + Mirror/Ice rares!)
    ...sites("prismobservatory", 53, 57, { cosmip: 6, astravern: 5, nebuleap: 5, astragale: 4, heliogrif: 4, chronobell: 4, mirrormink: 3, rimeshade: 3, prismite: 3 }, [
      [58, 12, 7.0], [82, 30, 7.0], [108, 28, 7.0], [112, -4, 7.0],
      [70, -18, 7.0], [110, -28, 7.0], [62, -32, 7.0], [42, -26, 6.5],
      [90, 44, 6.5], [44, 38, 6.5],
    ]),
    // Central Skycourt & Starwalk Ledges (Stage 2 astral alphas + Chronobell + rare Lunaplume)
    ...sites("skycourt", 55, 59, { astragale: 6, heliogrif: 6, astravern: 6, cosmip: 4, chronobell: 3, lunaplume: 2, briarstag: 2, fernwhisk: 2, miragynx: 2 }, [
      [-20, 26, 6.5], [20, 26, 6.5], [-24, 6, 6.5], [24, 6, 6.5],
      [-22, -28, 6.5], [22, -28, 6.5],
    ]),
    // North Starfall Dais Rim & Outer Cloud Bastions (Lv 56-60 Stage 2 + rares; Stage 3 finals reserved for Trainers & Rook!)
    ...sites("starfallrim", 56, 60, { astragale: 6, heliogrif: 6, astravern: 6, chronobell: 3, lunaplume: 3, rimeshade: 3, mirrormink: 3, miragynx: 2 }, [
      [-32, -62, 6.5], [32, -62, 6.5], [-34, -92, 6.5], [34, -92, 6.5],
      [-20, -100, 6.0], [20, -100, 6.0],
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
