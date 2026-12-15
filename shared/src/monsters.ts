import { z } from "zod";

export const MAX_PARTY_SIZE = 6;
export const MAX_MONSTER_MOVES = 4;

export const MONSTER_ELEMENTS = [
  "normal",
  "fire",
  "grass",
  "water",
  "electric",
  "rock",
  "flying",
  "bug",
] as const;
export type MonsterElement = (typeof MONSTER_ELEMENTS)[number];

export const MONSTER_RIG_KINDS = [
  "quadruped",
  "biped",
  "ent",
  "owl",
  "stag",
] as const;
export type MonsterRigKind = (typeof MONSTER_RIG_KINDS)[number];

export const MONSTER_SPECIES_IDS = [
  "emberfox",
  "twigkin",
  "dewshell",
  "voltkit",
  "pebblit",
  "puffowl",
  "briarstag",
  "cheeknut",
  "pipwool",
  "nappaw",
  "burrpup",
  "mallowbun",
  "gritclaw",
  "brimhorn",
  "galeblade",
] as const;
export type MonsterSpeciesId = (typeof MONSTER_SPECIES_IDS)[number];

export const STARTER_SPECIES_IDS = [
  "emberfox",
  "twigkin",
  "dewshell",
] as const satisfies readonly MonsterSpeciesId[];

export const GRADE_BANDS = ["k1", "g23", "g45"] as const;
export type GradeBand = (typeof GRADE_BANDS)[number];

export const GRADE_BAND_META: Record<
  GradeBand,
  { label: string; subtitle: string; maxSeedAge: number }
> = {
  k1: {
    label: "Sprout (K–1)",
    subtitle: "Counting, addition & subtraction within 20",
    maxSeedAge: 0,
  },
  g23: {
    label: "Ranger (Grades 2–3)",
    subtitle: "Two-digit math, place value & times tables",
    maxSeedAge: 6,
  },
  g45: {
    label: "Champion (Grades 4–5)",
    subtitle: "Multiplication, division, fractions & more",
    maxSeedAge: 7,
  },
};

export const CLOAK_COLORS = [
  { id: "sage", label: "Meadow Sage", hex: "#4d7c5d", accent: "#c7e09a" },
  { id: "crimson", label: "Ember Red", hex: "#b5483a", accent: "#ffb86c" },
  { id: "cobalt", label: "River Blue", hex: "#3d6a99", accent: "#88d8f0" },
  { id: "amber", label: "Sun Gold", hex: "#c7862c", accent: "#ffe494" },
  { id: "plum", label: "Amethyst", hex: "#765194", accent: "#d8b4fe" },
  { id: "teal", label: "Slate Teal", hex: "#2f7578", accent: "#8be0d4" },
] as const;
export type CloakColorId = (typeof CLOAK_COLORS)[number]["id"];
export const CLOAK_COLOR_IDS = CLOAK_COLORS.map((c) => c.id) as [
  CloakColorId,
  ...CloakColorId[],
];

export type MonsterMoveCategory = "damage" | "buff" | "heal" | "status";
export type MonsterStatusKind = "burn" | "paralyze";

export interface MonsterMoveEffect {
  atkStageDelta?: number;
  defStageDelta?: number;
  target?: "self" | "enemy";
  healRatio?: number;
  drainRatio?: number;
  status?: MonsterStatusKind;
  statusChance?: number;
  priority?: number;
}

export interface MonsterMove {
  id: string;
  name: string;
  element: MonsterElement;
  slot: "quick" | "power";
  category?: MonsterMoveCategory;
  power: number;
  learnLevel?: number;
  badgeTag?: string;
  effect?: MonsterMoveEffect;
  vfx:
    | "tackle"
    | "scratch"
    | "quick_dash"
    | "fireball"
    | "fireburst"
    | "vines"
    | "leafstorm"
    | "bubble"
    | "wave"
    | "lightning"
    | "sparkburst"
    | "shards"
    | "crystalburst"
    | "gust"
    | "windburst"
    | "starlight_horn"
    | "starlight";
  description: string;
}

export interface MonsterSpecies {
  id: MonsterSpeciesId;
  name: string;
  title: string;
  element: MonsterElement;
  rigKind: MonsterRigKind;
  isStarter: boolean;
  isGuardian: boolean;
  modelPath: string;
  scale: number;
  accentHex: string;
  habitat: string;
  lore: string;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseSpd: number;
  catchEase: number; // higher = easier to catch
  moves: MonsterMove[];
}

export const MONSTER_SPECIES: Record<MonsterSpeciesId, MonsterSpecies> = {
  emberfox: {
    id: "emberfox",
    name: "Emberfox",
    title: "Cinder-Tail Cub",
    element: "fire",
    rigKind: "quadruped",
    isStarter: true,
    isGuardian: false,
    modelPath: "/assets/monsters/emberfox.glb",
    scale: 1.0,
    accentHex: "#f07b3a",
    habitat: "Campfire Glade",
    lore: "A warm-hearted russet fox whose blazing tail sparks brighter whenever its tamer solves a tricky sum.",
    baseHp: 48,
    baseAtk: 15,
    baseDef: 10,
    baseSpd: 14,
    catchEase: 0.72,
    moves: [
      {
        id: "scratch",
        name: "Scratch",
        element: "normal",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        vfx: "scratch",
        description: "Leaps in and swipes with sharp little claws.",
      },
      {
        id: "tail_glow",
        name: "Tail Glow",
        element: "fire",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "ATK+",
        effect: { atkStageDelta: 1, target: "self" },
        vfx: "fireburst",
        description: "Flares its blazing tail to boost attack power.",
      },
      {
        id: "ember_lob",
        name: "Ember Lob",
        element: "fire",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        badgeTag: "BURN",
        effect: { status: "burn", statusChance: 0.25 },
        vfx: "fireball",
        description: "Hurls an arcing fireball that can scorch the foe.",
      },
      {
        id: "quick_dash",
        name: "Quick Attack",
        element: "normal",
        slot: "quick",
        power: 14,
        learnLevel: 12,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Darts forward in a blazing meadow rush.",
      },
      {
        id: "flame_dash",
        name: "Flame Burst",
        element: "fire",
        slot: "power",
        power: 21,
        learnLevel: 16,
        badgeTag: "BURN",
        effect: { status: "burn", statusChance: 0.3 },
        vfx: "fireburst",
        description: "Erupts a blazing ring of meadow embers.",
      },
      {
        id: "kindle_surge",
        name: "Kindle Surge",
        element: "fire",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 22,
        badgeTag: "ATK++",
        effect: { atkStageDelta: 2, target: "self" },
        vfx: "fireburst",
        description: "Stokes a fierce inner flame that sharply raises attack.",
      },
      {
        id: "cinder_fang",
        name: "Cinder Fang",
        element: "fire",
        slot: "quick",
        power: 25,
        learnLevel: 30,
        badgeTag: "BURN",
        effect: { status: "burn", statusChance: 0.35 },
        vfx: "fireball",
        description: "Pounces with fiery fangs that leave glowing sparks.",
      },
      {
        id: "blaze_vortex",
        name: "Blaze Vortex",
        element: "fire",
        slot: "power",
        power: 31,
        learnLevel: 42,
        badgeTag: "BURN",
        effect: { status: "burn", statusChance: 0.4 },
        vfx: "fireburst",
        description: "Whips a roaring spiral of wildfire across the field.",
      },
      {
        id: "solar_nova",
        name: "Solar Nova",
        element: "fire",
        slot: "power",
        power: 38,
        learnLevel: 54,
        badgeTag: "ULT",
        effect: { status: "burn", statusChance: 0.5 },
        vfx: "fireburst",
        description: "Unleashes a dazzling sunfire nova of supreme heat.",
      },
    ],
  },
  twigkin: {
    id: "twigkin",
    name: "Twigkin",
    title: "Sprout-Branch Ent",
    element: "grass",
    rigKind: "ent",
    isStarter: true,
    isGuardian: false,
    modelPath: "/assets/monsters/twigkin.glb",
    scale: 1.02,
    accentHex: "#6cb85b",
    habitat: "Mossy Brook",
    lore: "A sturdy little tree friend whose sprouting crown branches fork into dozens of tiny thin branches tipped with glowing dew.",
    baseHp: 54,
    baseAtk: 13,
    baseDef: 14,
    baseSpd: 10,
    catchEase: 0.72,
    moves: [
      {
        id: "tackle",
        name: "Tackle",
        element: "normal",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        vfx: "tackle",
        description: "Charges straight in with a sturdy bark bump.",
      },
      {
        id: "bark_guard",
        name: "Bark Guard",
        element: "grass",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "vines",
        description: "Hardens its mossy bark to boost defense.",
      },
      {
        id: "root_snap",
        name: "Root Snap",
        element: "grass",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        vfx: "vines",
        description: "Sends mossy meadow roots surging forward.",
      },
      {
        id: "branch_bonk",
        name: "Branch Bonk",
        element: "normal",
        slot: "quick",
        power: 14,
        learnLevel: 12,
        vfx: "tackle",
        description: "Rushes up and bonks with a springy mossy bough.",
      },
      {
        id: "twig_barrage",
        name: "Twig Flurry",
        element: "grass",
        slot: "power",
        power: 21,
        learnLevel: 16,
        vfx: "leafstorm",
        description: "Shakes a glowing storm of leaves and twigs.",
      },
      {
        id: "leech_roots",
        name: "Leech Roots",
        element: "grass",
        slot: "quick",
        power: 18,
        learnLevel: 22,
        badgeTag: "DRAIN",
        effect: { drainRatio: 0.45 },
        vfx: "vines",
        description: "Tangles the target and drinks back meadow energy.",
      },
      {
        id: "briar_lash",
        name: "Briar Lash",
        element: "grass",
        slot: "quick",
        power: 25,
        learnLevel: 30,
        badgeTag: "DRAIN",
        effect: { drainRatio: 0.35 },
        vfx: "vines",
        description: "Whips vibrant brambles that sap enemy strength.",
      },
      {
        id: "elder_canopy",
        name: "Elder Canopy",
        element: "grass",
        slot: "power",
        power: 30,
        learnLevel: 42,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "leafstorm",
        description: "Summons an ancient leafy tempest while fortifying bark.",
      },
      {
        id: "worldtree_wrath",
        name: "Worldtree Wrath",
        element: "grass",
        slot: "power",
        power: 37,
        learnLevel: 54,
        badgeTag: "ULT",
        effect: { drainRatio: 0.4 },
        vfx: "leafstorm",
        description: "Awakens the deep roots of the forest in a radiant surge.",
      },
    ],
  },
  dewshell: {
    id: "dewshell",
    name: "Dewshell",
    title: "Sea-Glass Turtle",
    element: "water",
    rigKind: "biped",
    isStarter: true,
    isGuardian: false,
    modelPath: "/assets/monsters/dewshell.glb",
    scale: 1.05,
    accentHex: "#49b8c9",
    habitat: "Pebble Pond",
    lore: "A cheerful painted river-stone turtle with swirled sea-glass ripples on its shell and a bubbling foam tail.",
    baseHp: 52,
    baseAtk: 13,
    baseDef: 15,
    baseSpd: 11,
    catchEase: 0.72,
    moves: [
      {
        id: "tackle",
        name: "Tackle",
        element: "normal",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        vfx: "tackle",
        description: "Bumps forward with its smooth river stone shell.",
      },
      {
        id: "shell_curl",
        name: "Shell Guard",
        element: "water",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "bubble",
        description: "Tucks into its sea glass shell to raise defense.",
      },
      {
        id: "bubble_jet",
        name: "Bubble Jet",
        element: "water",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        vfx: "bubble",
        description: "Launches a glistening orb of pond water.",
      },
      {
        id: "tail_slap",
        name: "Tail Slap",
        element: "normal",
        slot: "quick",
        power: 14,
        learnLevel: 12,
        vfx: "scratch",
        description: "Dashes in and whips its bubbly tail in a snappy arc.",
      },
      {
        id: "tide_surge",
        name: "Tide Surge",
        element: "water",
        slot: "power",
        power: 21,
        learnLevel: 16,
        vfx: "wave",
        description: "Splashes a shimmering crescent wave.",
      },
      {
        id: "dew_sip",
        name: "Dew Sip",
        element: "water",
        slot: "quick",
        category: "heal",
        power: 0,
        learnLevel: 22,
        badgeTag: "HEAL",
        effect: { healRatio: 0.42, target: "self" },
        vfx: "bubble",
        description: "Drinks cool spring dew to restore a chunk of HP.",
      },
      {
        id: "riptide_rush",
        name: "Riptide Rush",
        element: "water",
        slot: "quick",
        power: 25,
        learnLevel: 30,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "bubble",
        description: "Rides a rapid current straight into the opponent.",
      },
      {
        id: "ocean_crest",
        name: "Ocean Crest",
        element: "water",
        slot: "power",
        power: 31,
        learnLevel: 42,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "wave",
        description: "Crashes a towering coastal swell while bracing its shell.",
      },
      {
        id: "tidal_maelstrom",
        name: "Tidal Maelstrom",
        element: "water",
        slot: "power",
        power: 38,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "wave",
        description: "Summons the full might of the sea in a gleaming vortex.",
      },
    ],
  },
  voltkit: {
    id: "voltkit",
    name: "Voltkit",
    title: "Storm-Tail Lynx",
    element: "electric",
    rigKind: "biped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/voltkit.glb",
    scale: 0.96,
    accentHex: "#f2c138",
    habitat: "Sunlit Meadow",
    lore: "A zippy golden storm-squirrel with cheek sparks and a jagged lightning tail that crackles when it bounds through tall grass.",
    baseHp: 44,
    baseAtk: 16,
    baseDef: 9,
    baseSpd: 17,
    catchEase: 0.66,
    moves: [
      {
        id: "scratch",
        name: "Scratch",
        element: "normal",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        vfx: "scratch",
        description: "Leaps in and swipes fast with crackling paws.",
      },
      {
        id: "static_cheek",
        name: "Static Pop",
        element: "electric",
        slot: "quick",
        category: "status",
        power: 0,
        learnLevel: 5,
        badgeTag: "PARA",
        effect: { status: "paralyze", statusChance: 1.0, target: "enemy" },
        vfx: "sparkburst",
        description: "Sends a tingly spark wave that can paralyze the foe.",
      },
      {
        id: "spark_bolt",
        name: "Spark Bolt",
        element: "electric",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        badgeTag: "PARA",
        effect: { status: "paralyze", statusChance: 0.25 },
        vfx: "lightning",
        description: "Zaps an arcing bolt of golden static.",
      },
      {
        id: "quick_dash",
        name: "Quick Attack",
        element: "normal",
        slot: "quick",
        power: 14,
        learnLevel: 12,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Zips forward faster than the eye can follow.",
      },
      {
        id: "static_leap",
        name: "Thunder Pop",
        element: "electric",
        slot: "power",
        power: 21,
        learnLevel: 16,
        badgeTag: "PARA",
        effect: { status: "paralyze", statusChance: 0.3 },
        vfx: "sparkburst",
        description: "Unleashes a bright crackle of storm sparks.",
      },
      {
        id: "charge_focus",
        name: "Storm Charge",
        element: "electric",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 22,
        badgeTag: "ATK++",
        effect: { atkStageDelta: 2, target: "self" },
        vfx: "sparkburst",
        description: "Builds crackling voltage to sharply boost attack.",
      },
      {
        id: "arc_tempest",
        name: "Arc Tempest",
        element: "electric",
        slot: "quick",
        power: 25,
        learnLevel: 30,
        badgeTag: "PARA",
        effect: { status: "paralyze", statusChance: 0.35 },
        vfx: "lightning",
        description: "Calls twin golden lightning arcs from clear skies.",
      },
      {
        id: "storm_sovereign",
        name: "Thunder Crown",
        element: "electric",
        slot: "power",
        power: 31,
        learnLevel: 42,
        badgeTag: "PARA",
        effect: { status: "paralyze", statusChance: 0.4 },
        vfx: "sparkburst",
        description: "Ignites a dazzling storm ring of roaring thunder.",
      },
      {
        id: "skybolt_cataclysm",
        name: "Skybolt Nova",
        element: "electric",
        slot: "power",
        power: 38,
        learnLevel: 54,
        badgeTag: "ULT",
        effect: { status: "paralyze", statusChance: 0.5 },
        vfx: "lightning",
        description: "Drops a colossal starlight thunderbolt from the clouds.",
      },
    ],
  },
  pebblit: {
    id: "pebblit",
    name: "Pebblit",
    title: "Amethyst Stone Cub",
    element: "rock",
    rigKind: "biped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/pebblit.glb",
    scale: 1.02,
    accentHex: "#b374e8",
    habitat: "Amethyst Cliffs",
    lore: "A mossy slate-stone cub crowned with glowing amethyst rock plates that chime softly when it rolls.",
    baseHp: 58,
    baseAtk: 12,
    baseDef: 16,
    baseSpd: 9,
    catchEase: 0.62,
    moves: [
      {
        id: "tackle",
        name: "Tackle",
        element: "normal",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        vfx: "tackle",
        description: "Rams ahead with solid slate stone weight.",
      },
      {
        id: "pebble_polish",
        name: "Stone Brace",
        element: "rock",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "crystalburst",
        description: "Locks its amethyst armor plates to raise defense.",
      },
      {
        id: "shard_toss",
        name: "Rock Throw",
        element: "rock",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        vfx: "shards",
        description: "Flings spinning amethyst rock shards.",
      },
      {
        id: "rock_roll",
        name: "Rock Roll",
        element: "rock",
        slot: "quick",
        power: 14,
        learnLevel: 12,
        vfx: "tackle",
        description: "Charges forward like a mossy rolling boulder.",
      },
      {
        id: "crystal_shell",
        name: "Prism Pulse",
        element: "rock",
        slot: "power",
        power: 20,
        learnLevel: 16,
        vfx: "crystalburst",
        description: "Radiates a dazzling ring of gemstone shards.",
      },
      {
        id: "crystal_barrier",
        name: "Crystal Ward",
        element: "rock",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 22,
        badgeTag: "DEF++",
        effect: { defStageDelta: 2, target: "self" },
        vfx: "crystalburst",
        description: "Forms a shimmering quartz shield that sharply raises defense.",
      },
      {
        id: "amethyst_slam",
        name: "Amethyst Slam",
        element: "rock",
        slot: "quick",
        power: 25,
        learnLevel: 30,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "shards",
        description: "Crashes down with crystalline weight while bracing firm.",
      },
      {
        id: "gemstone_quake",
        name: "Gemstone Quake",
        element: "rock",
        slot: "power",
        power: 31,
        learnLevel: 42,
        vfx: "crystalburst",
        description: "Shatters the earth with resonant amethyst spires.",
      },
      {
        id: "starstone_meteor",
        name: "Starstone Meteor",
        element: "rock",
        slot: "power",
        power: 37,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "shards",
        description: "Calls down a radiant shower of frontier starstones.",
      },
    ],
  },
  puffowl: {
    id: "puffowl",
    name: "Puffowl",
    title: "Meadow Hatchling",
    element: "flying",
    rigKind: "owl",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/puffowl.glb",
    scale: 0.98,
    accentHex: "#d6a95c",
    habitat: "Sunlit Meadow",
    lore: "A cozy speckled-ochre barn-owl hatchling with leafy ear plumes that hops and glides on warm afternoon breezes.",
    baseHp: 46,
    baseAtk: 14,
    baseDef: 10,
    baseSpd: 16,
    catchEase: 0.68,
    moves: [
      {
        id: "peck",
        name: "Peck",
        element: "flying",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        vfx: "scratch",
        description: "Swoops in for a snappy beak tap.",
      },
      {
        id: "tailwind_focus",
        name: "Tailwind",
        element: "flying",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "ATK+",
        effect: { atkStageDelta: 1, target: "self" },
        vfx: "gust",
        description: "Rides a crisp updraft to boost strike power.",
      },
      {
        id: "gust_wing",
        name: "Gust Wing",
        element: "flying",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        vfx: "gust",
        description: "Sends a swirling ribbon of meadow wind.",
      },
      {
        id: "quick_dash",
        name: "Quick Attack",
        element: "normal",
        slot: "quick",
        power: 14,
        learnLevel: 12,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Glides fast across the grass in a darting strike.",
      },
      {
        id: "feather_swirl",
        name: "Feather Swirl",
        element: "flying",
        slot: "power",
        power: 21,
        learnLevel: 16,
        vfx: "windburst",
        description: "Whips up a glittering vortex of breeze.",
      },
      {
        id: "roost_breeze",
        name: "Meadow Roost",
        element: "flying",
        slot: "quick",
        category: "heal",
        power: 0,
        learnLevel: 22,
        badgeTag: "HEAL",
        effect: { healRatio: 0.42, target: "self" },
        vfx: "gust",
        description: "Fluffs its warm feathers and recovers HP on the breeze.",
      },
      {
        id: "gale_talon",
        name: "Gale Talon",
        element: "flying",
        slot: "quick",
        power: 25,
        learnLevel: 30,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "gust",
        description: "Dives with swift golden gusts before foes can blink.",
      },
      {
        id: "skyburst_dive",
        name: "Skyburst Dive",
        element: "flying",
        slot: "power",
        power: 31,
        learnLevel: 42,
        vfx: "windburst",
        description: "Spirals down from high above in a whistling cyclone.",
      },
      {
        id: "zephyr_supernova",
        name: "Zephyr Tempest",
        element: "flying",
        slot: "power",
        power: 37,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "windburst",
        description: "Commands the high sky winds in a sweeping gale.",
      },
    ],
  },
  briarstag: {
    id: "briarstag",
    name: "Briarstag",
    title: "Archway Guardian",
    element: "grass",
    rigKind: "stag",
    isStarter: false,
    isGuardian: true,
    modelPath: "/assets/monsters/briarstag.glb",
    scale: 1.15,
    accentHex: "#5ce0c4",
    habitat: "Ruined Stone Arch",
    lore: "The twilight guardian of Inkwell Valley. It appears beneath the Stone Arch only for tamers who have befriended three companions.",
    baseHp: 72,
    baseAtk: 18,
    baseDef: 15,
    baseSpd: 15,
    catchEase: 0.48,
    moves: [
      {
        id: "tackle",
        name: "Tackle",
        element: "normal",
        slot: "quick",
        power: 12,
        learnLevel: 1,
        vfx: "tackle",
        description: "Lunges forward with proud woodland strength.",
      },
      {
        id: "forest_stance",
        name: "Forest Poise",
        element: "grass",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "ATK+DEF+",
        effect: { atkStageDelta: 1, defStageDelta: 1, target: "self" },
        vfx: "starlight",
        description: "Stands tall beneath the canopy to boost attack and defense.",
      },
      {
        id: "starlight_horn",
        name: "Starlight Horn",
        element: "grass",
        slot: "quick",
        power: 17,
        learnLevel: 8,
        vfx: "starlight_horn",
        description: "Launches a twin ribbon starlight lance from its glowing antlers.",
      },
      {
        id: "quick_dash",
        name: "Quick Attack",
        element: "normal",
        slot: "quick",
        power: 15,
        learnLevel: 12,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Bounds gracefully in a swift strike.",
      },
      {
        id: "arcane_bloom",
        name: "Arcane Bloom",
        element: "grass",
        slot: "power",
        power: 23,
        learnLevel: 16,
        vfx: "starlight",
        description: "Showers the meadow with twilight starlight.",
      },
      {
        id: "moonlit_mend",
        name: "Moonlit Mend",
        element: "grass",
        slot: "quick",
        category: "heal",
        power: 0,
        learnLevel: 22,
        badgeTag: "HEAL",
        effect: { healRatio: 0.45, target: "self" },
        vfx: "starlight",
        description: "Calls gentle starlight down to mend its wounds.",
      },
      {
        id: "verdant_lance",
        name: "Verdant Lance",
        element: "grass",
        slot: "quick",
        power: 27,
        learnLevel: 30,
        vfx: "starlight_horn",
        description: "Pierces ahead with a luminous antler beam.",
      },
      {
        id: "twilight_crown",
        name: "Twilight Crown",
        element: "grass",
        slot: "power",
        power: 32,
        learnLevel: 42,
        badgeTag: "ATK+",
        effect: { atkStageDelta: 1, target: "self" },
        vfx: "starlight",
        description: "Crowns the arena in emerald stars while empowering its horn.",
      },
      {
        id: "astral_sanctuary",
        name: "Astral Sanctuary",
        element: "grass",
        slot: "power",
        power: 39,
        learnLevel: 54,
        badgeTag: "ULT",
        effect: { drainRatio: 0.35 },
        vfx: "starlight",
        description: "Summons the ancient guardian constellation of the Wildreach.",
      },
    ],
  },
  cheeknut: {
    id: "cheeknut",
    name: "Cheeknut",
    title: "Acorn Cap Scout",
    element: "normal",
    rigKind: "biped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/cheeknut.glb",
    scale: 0.78,
    accentHex: "#c97b3e",
    habitat: "Birchlight Meadow",
    lore: "Cheeknut wears a sturdy acorn cap as a helmet and stuffs its cheeks full of trail snacks. It dashes through birch roots faster than most explorers can blink.",
    baseHp: 46,
    baseAtk: 13,
    baseDef: 10,
    baseSpd: 16,
    catchEase: 0.82,
    moves: [
      {
        id: "quick_dash",
        name: "Quick Dash",
        element: "normal",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Zips ahead in a nimble woodland dart.",
      },
      {
        id: "cheek_guard",
        name: "Cheek Guard",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "tackle",
        description: "Puffs up its cheeks and braces its acorn cap to raise defense.",
      },
      {
        id: "acorn_bonk",
        name: "Acorn Bonk",
        element: "normal",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        vfx: "tackle",
        description: "Dives helmet first with a solid acorn headbutt.",
      },
      {
        id: "snack_pep",
        name: "Snack Pep",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 12,
        badgeTag: "ATK+",
        effect: { atkStageDelta: 1, target: "self" },
        vfx: "quick_dash",
        description: "Munches a lucky trail nut to boost attack power.",
      },
      {
        id: "nut_barrage",
        name: "Nut Barrage",
        element: "normal",
        slot: "power",
        power: 20,
        learnLevel: 16,
        vfx: "shards",
        description: "Flings a rapid volley of toasted meadow acorns.",
      },
      {
        id: "birch_sprint",
        name: "Birch Sprint",
        element: "normal",
        slot: "quick",
        power: 22,
        learnLevel: 22,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Streaks around the foe at blinding meadow speed.",
      },
      {
        id: "oak_slam",
        name: "Oak Slam",
        element: "normal",
        slot: "quick",
        power: 26,
        learnLevel: 30,
        vfx: "tackle",
        description: "Leaps high and crashes down with its thick acorn dome.",
      },
      {
        id: "tail_cyclone",
        name: "Tail Cyclone",
        element: "flying",
        slot: "power",
        power: 31,
        learnLevel: 42,
        vfx: "windburst",
        description: "Spins its huge striped tail to whip up a leaf storm.",
      },
      {
        id: "golden_harvest",
        name: "Golden Harvest",
        element: "normal",
        slot: "power",
        power: 37,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "starlight",
        description: "Unleashes a dazzling meadow rush of unstoppable forest energy.",
      },
    ],
  },
  pipwool: {
    id: "pipwool",
    name: "Pipwool",
    title: "Cloud Fleece Lamb",
    element: "normal",
    rigKind: "quadruped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/pipwool.glb",
    scale: 0.86,
    accentHex: "#e8c488",
    habitat: "Birchlight Meadow",
    lore: "Pipwool's cloud soft fleece bounces pebbles right off its back. Explorers love spotting the tiny lucky clover tucked behind its ear.",
    baseHp: 56,
    baseAtk: 11,
    baseDef: 15,
    baseSpd: 11,
    catchEase: 0.8,
    moves: [
      {
        id: "tackle",
        name: "Tackle",
        element: "normal",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        vfx: "tackle",
        description: "Bounces straight into the foe with a cozy ram.",
      },
      {
        id: "cotton_guard",
        name: "Cotton Guard",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "bubble",
        description: "Fluffs up its swirling fleece to boost defense.",
      },
      {
        id: "wool_roll",
        name: "Wool Roll",
        element: "normal",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        vfx: "tackle",
        description: "Tucks into a soft ball and bowls forward across the grass.",
      },
      {
        id: "lucky_clover",
        name: "Lucky Clover",
        element: "grass",
        slot: "quick",
        category: "heal",
        power: 0,
        learnLevel: 12,
        badgeTag: "HEAL",
        effect: { healRatio: 0.32, target: "self" },
        vfx: "vines",
        description: "Shakes its lucky clover to restore cheerful meadow vitality.",
      },
      {
        id: "horn_bump",
        name: "Horn Bump",
        element: "normal",
        slot: "power",
        power: 20,
        learnLevel: 16,
        vfx: "tackle",
        description: "Lowers its golden stub horns for a sturdy charge.",
      },
      {
        id: "cloud_cushion",
        name: "Cloud Cushion",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 22,
        badgeTag: "DEF++",
        effect: { defStageDelta: 2, target: "self" },
        vfx: "bubble",
        description: "Puffs into a giant fleece cloud that sharply raises defense.",
      },
      {
        id: "meadow_bounce",
        name: "Meadow Bounce",
        element: "normal",
        slot: "quick",
        power: 25,
        learnLevel: 30,
        vfx: "tackle",
        description: "Springs high into the sky and lands with a mighty boing.",
      },
      {
        id: "thunder_fleece",
        name: "Thunder Fleece",
        element: "electric",
        slot: "power",
        power: 30,
        learnLevel: 42,
        badgeTag: "PARA",
        effect: { status: "paralyze", statusChance: 0.3 },
        vfx: "sparkburst",
        description: "Builds static sparks in its thick wool and zaps the arena.",
      },
      {
        id: "cloudburst_roll",
        name: "Cloudburst Roll",
        element: "normal",
        slot: "power",
        power: 37,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "starlight",
        description: "Tumbles like a rolling thundercloud with unstoppable momentum.",
      },
    ],
  },
  nappaw: {
    id: "nappaw",
    name: "Nappaw",
    title: "Moonlit Snooze Cub",
    element: "normal",
    rigKind: "biped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/nappaw.glb",
    scale: 0.96,
    accentHex: "#d48c46",
    habitat: "Campfire Glade",
    lore: "Nappaw loves warm campfires more than anything in the valley. Even when half asleep, a playful swat from its chunky paws packs a surprising punch.",
    baseHp: 64,
    baseAtk: 14,
    baseDef: 13,
    baseSpd: 8,
    catchEase: 0.7,
    moves: [
      {
        id: "paw_swat",
        name: "Paw Swat",
        element: "normal",
        slot: "quick",
        power: 12,
        learnLevel: 1,
        vfx: "scratch",
        description: "Swings a heavy sleepy paw with surprising strength.",
      },
      {
        id: "cozy_nap",
        name: "Cozy Nap",
        element: "normal",
        slot: "quick",
        category: "heal",
        power: 0,
        learnLevel: 5,
        badgeTag: "HEAL",
        effect: { healRatio: 0.35, target: "self" },
        vfx: "starlight",
        description: "Takes a blissful power snooze to recover energy.",
      },
      {
        id: "belly_bump",
        name: "Belly Bump",
        element: "normal",
        slot: "quick",
        power: 16,
        learnLevel: 8,
        vfx: "tackle",
        description: "Bounces forward with its soft honey brown belly.",
      },
      {
        id: "snore_pulse",
        name: "Snore Pulse",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 12,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "bubble",
        description: "Lets out a soothing rumble that steadies its defense.",
      },
      {
        id: "bear_hug",
        name: "Bear Hug",
        element: "normal",
        slot: "power",
        power: 21,
        learnLevel: 16,
        vfx: "tackle",
        description: "Wraps both chunky arms around the foe for a mighty squeeze.",
      },
      {
        id: "moon_rest",
        name: "Moon Rest",
        element: "normal",
        slot: "quick",
        category: "heal",
        power: 0,
        learnLevel: 22,
        badgeTag: "HEAL+",
        effect: { healRatio: 0.45, target: "self" },
        vfx: "starlight",
        description: "Glows softly from its crescent emblem to heal deep fatigue.",
      },
      {
        id: "timber_slam",
        name: "Timber Slam",
        element: "normal",
        slot: "quick",
        power: 27,
        learnLevel: 30,
        vfx: "crystalburst",
        description: "Drops its full bear weight with a ground shaking thud.",
      },
      {
        id: "crescent_crush",
        name: "Crescent Crush",
        element: "normal",
        slot: "power",
        power: 32,
        learnLevel: 42,
        badgeTag: "ATK+",
        effect: { atkStageDelta: 1, target: "self" },
        vfx: "starlight_horn",
        description: "Channels golden crescent power into a towering paw smash.",
      },
      {
        id: "slumber_meteor",
        name: "Slumber Meteor",
        element: "normal",
        slot: "power",
        power: 38,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "starlight",
        description: "Soars in a dreamy golden arc and crashes down like a falling star.",
      },
    ],
  },
  burrpup: {
    id: "burrpup",
    name: "Burrpup",
    title: "Frontier Trail Pup",
    element: "normal",
    rigKind: "quadruped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/burrpup.glb",
    scale: 0.92,
    accentHex: "#b87442",
    habitat: "Pebblebrook Crossing",
    lore: "Burrpup loves following explorers down new paths and always collects tiny meadow burrs in its fluffy tail. Its nose can sniff out hidden wooden chests from across a field.",
    baseHp: 52,
    baseAtk: 14,
    baseDef: 12,
    baseSpd: 14,
    catchEase: 0.78,
    moves: [
      {
        id: "tackle",
        name: "Tackle",
        element: "normal",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        vfx: "tackle",
        description: "Bounds forward with an eager frontier charge.",
      },
      {
        id: "trail_bark",
        name: "Trail Bark",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "ATK+",
        effect: { atkStageDelta: 1, target: "self" },
        vfx: "gust",
        description: "Lets out a bright heroic bark that raises attack power.",
      },
      {
        id: "playful_pounce",
        name: "Playful Pounce",
        element: "normal",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        vfx: "quick_dash",
        description: "Springs in with wagging tail and tumbling paws.",
      },
      {
        id: "quick_dash",
        name: "Quick Dash",
        element: "normal",
        slot: "quick",
        power: 14,
        learnLevel: 12,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Sprints ahead faster than the foe can react.",
      },
      {
        id: "ruff_guard",
        name: "Ruff Guard",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 16,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "tackle",
        description: "Puffs out its thick cream neck ruff to brace for hits.",
      },
      {
        id: "sprint_strike",
        name: "Sprint Strike",
        element: "normal",
        slot: "power",
        power: 23,
        learnLevel: 22,
        vfx: "quick_dash",
        description: "Races across the meadow and slams in with full momentum.",
      },
      {
        id: "loyal_fang",
        name: "Loyal Fang",
        element: "normal",
        slot: "quick",
        power: 26,
        learnLevel: 30,
        vfx: "scratch",
        description: "Lunges bravely to protect its explorer partner.",
      },
      {
        id: "ridge_charge",
        name: "Ridge Charge",
        element: "rock",
        slot: "power",
        power: 31,
        learnLevel: 42,
        vfx: "shards",
        description: "Barrels downhill kicking up a shower of trail stones.",
      },
      {
        id: "frontier_spirit",
        name: "Frontier Spirit",
        element: "normal",
        slot: "power",
        power: 38,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "starlight",
        description: "Unleashes the fearless heart of Beacon Town scouts in a dazzling rush.",
      },
    ],
  },
  mallowbun: {
    id: "mallowbun",
    name: "Mallowbun",
    title: "Starlight Meadow Bun",
    element: "normal",
    rigKind: "biped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/mallowbun.glb",
    scale: 0.82,
    accentHex: "#f2a898",
    habitat: "Old Windmill Hill",
    lore: "Mallowbun has marshmallow soft ears that flutter like tiny wings when it hops. Spotting one near the meadow trails is considered good luck by Beacon Town explorers.",
    baseHp: 48,
    baseAtk: 12,
    baseDef: 11,
    baseSpd: 17,
    catchEase: 0.66,
    moves: [
      {
        id: "swift_hop",
        name: "Swift Hop",
        element: "normal",
        slot: "quick",
        power: 11,
        learnLevel: 1,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Springs forward with an airy meadow hop.",
      },
      {
        id: "sweet_charm",
        name: "Sweet Charm",
        element: "normal",
        slot: "quick",
        category: "heal",
        power: 0,
        learnLevel: 5,
        badgeTag: "HEAL",
        effect: { healRatio: 0.3, target: "self" },
        vfx: "starlight",
        description: "Flutters its velvety ears in a soothing shimmer to restore health.",
      },
      {
        id: "fluffy_bounce",
        name: "Fluffy Bounce",
        element: "normal",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        vfx: "tackle",
        description: "Ricochets across the field like a springy cloud.",
      },
      {
        id: "velvet_guard",
        name: "Velvet Guard",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 12,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "bubble",
        description: "Wraps its soft lop ears around itself to cushion impacts.",
      },
      {
        id: "starlight_leap",
        name: "Starlight Leap",
        element: "normal",
        slot: "power",
        power: 21,
        learnLevel: 16,
        vfx: "starlight_horn",
        description: "Bounds skyward leaving a sparkling trail from its star tail.",
      },
      {
        id: "meadow_breeze",
        name: "Meadow Breeze",
        element: "flying",
        slot: "quick",
        power: 22,
        learnLevel: 22,
        vfx: "gust",
        description: "Fans its plush ears to send a brisk petal gust.",
      },
      {
        id: "moonbeam_hop",
        name: "Moonbeam Hop",
        element: "normal",
        slot: "quick",
        power: 26,
        learnLevel: 30,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Darts in a silvery streak faster than the eye can follow.",
      },
      {
        id: "ribbon_gale",
        name: "Ribbon Gale",
        element: "flying",
        slot: "power",
        power: 31,
        learnLevel: 42,
        vfx: "windburst",
        description: "Twirls into a graceful cyclone of shimmering meadow wind.",
      },
      {
        id: "comet_dash",
        name: "Comet Dash",
        element: "normal",
        slot: "power",
        power: 37,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "starlight",
        description: "Blazes across the battlefield like a bright wishing star.",
      },
    ],
  },
  gritclaw: {
    id: "gritclaw",
    name: "Gritclaw",
    title: "Cliffside Fang Slasher",
    element: "normal",
    rigKind: "biped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/gritclaw.glb",
    scale: 1.18,
    accentHex: "#c43d3d",
    habitat: "Sunstone Ridge",
    lore: "Gritclaw sharpens its massive claws against cliff stone until sparks fly. It refuses to back down from any challenger, no matter how big.",
    baseHp: 54,
    baseAtk: 18,
    baseDef: 11,
    baseSpd: 16,
    catchEase: 0.56,
    moves: [
      {
        id: "fury_slash",
        name: "Fury Slash",
        element: "normal",
        slot: "quick",
        power: 12,
        learnLevel: 1,
        vfx: "scratch",
        description: "Slices fiercely with huge curved ivory claws.",
      },
      {
        id: "glare",
        name: "Glare",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "ATK+",
        effect: { atkStageDelta: 1, target: "self" },
        vfx: "fireburst",
        description: "Locks on with piercing amber eyes to sharpen its strike.",
      },
      {
        id: "quick_dash",
        name: "Quick Dash",
        element: "normal",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Closes the distance in a flash of crimson lightning.",
      },
      {
        id: "crush_claw",
        name: "Crush Claw",
        element: "normal",
        slot: "quick",
        power: 18,
        learnLevel: 12,
        vfx: "scratch",
        description: "Rends straight through guard with heavy armored gauntlets.",
      },
      {
        id: "razor_rush",
        name: "Razor Rush",
        element: "normal",
        slot: "power",
        power: 22,
        learnLevel: 16,
        vfx: "scratch",
        description: "Unleashes a relentless combo of twin claw slashes.",
      },
      {
        id: "crimson_focus",
        name: "Crimson Focus",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 22,
        badgeTag: "ATK++",
        effect: { atkStageDelta: 2, target: "self" },
        vfx: "fireburst",
        description: "Rouses fierce fighting spirit to sharply boost attack.",
      },
      {
        id: "cliff_rend",
        name: "Cliff Rend",
        element: "rock",
        slot: "quick",
        power: 27,
        learnLevel: 30,
        vfx: "shards",
        description: "Strikes sparks from bedrock and sends jagged shards flying.",
      },
      {
        id: "savage_flurry",
        name: "Savage Flurry",
        element: "normal",
        slot: "power",
        power: 33,
        learnLevel: 42,
        vfx: "scratch",
        description: "Carves through the air in a blinding storm of claw strikes.",
      },
      {
        id: "apex_shred",
        name: "Apex Shred",
        element: "normal",
        slot: "power",
        power: 39,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "fireburst",
        description: "Delivers an unstoppable alpha slash that shakes the ridge.",
      },
    ],
  },
  brimhorn: {
    id: "brimhorn",
    name: "Brimhorn",
    title: "Bone Ridge Juggernaut",
    element: "normal",
    rigKind: "quadruped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/brimhorn.glb",
    scale: 1.26,
    accentHex: "#966640",
    habitat: "Sunstone Ridge",
    lore: "Brimhorn's bone ridge armor shrugs off boulders like pebbles. When it lowers those sweeping horns, the entire meadow shakes.",
    baseHp: 68,
    baseAtk: 17,
    baseDef: 16,
    baseSpd: 9,
    catchEase: 0.52,
    moves: [
      {
        id: "stomp",
        name: "Stomp",
        element: "normal",
        slot: "quick",
        power: 12,
        learnLevel: 1,
        vfx: "tackle",
        description: "Slams its heavy bronze hooves into the ground.",
      },
      {
        id: "iron_guard",
        name: "Iron Guard",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "DEF+",
        effect: { defStageDelta: 1, target: "self" },
        vfx: "crystalburst",
        description: "Braces its layered bone armor to raise defense.",
      },
      {
        id: "horn_charge",
        name: "Horn Charge",
        element: "normal",
        slot: "quick",
        power: 16,
        learnLevel: 8,
        vfx: "tackle",
        description: "Lowers its huge curved horns and charges straight ahead.",
      },
      {
        id: "stone_brace",
        name: "Stone Brace",
        element: "rock",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 12,
        badgeTag: "DEF++",
        effect: { defStageDelta: 2, target: "self" },
        vfx: "crystalburst",
        description: "Locks its stance like mountain granite to sharply boost defense.",
      },
      {
        id: "stampede_slam",
        name: "Stampede Slam",
        element: "normal",
        slot: "power",
        power: 23,
        learnLevel: 16,
        vfx: "crystalburst",
        description: "Thunders across the meadow with earth shaking force.",
      },
      {
        id: "war_bellow",
        name: "War Bellow",
        element: "normal",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 22,
        badgeTag: "ATK++",
        effect: { atkStageDelta: 2, target: "self" },
        vfx: "fireburst",
        description: "Lets out a booming bull roar that sharply raises attack.",
      },
      {
        id: "boulder_gore",
        name: "Boulder Gore",
        element: "rock",
        slot: "quick",
        power: 27,
        learnLevel: 30,
        vfx: "shards",
        description: "Shatters cliff rock with its ivory horns and tusks.",
      },
      {
        id: "earthquake_charge",
        name: "Tremor Charge",
        element: "rock",
        slot: "power",
        power: 33,
        learnLevel: 42,
        vfx: "crystalburst",
        description: "Gallops at full fury, sending shockwaves across the arena.",
      },
      {
        id: "titan_stampede",
        name: "Titan Stampede",
        element: "normal",
        slot: "power",
        power: 39,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "crystalburst",
        description: "Crashes forward like a living avalanche of horn and bone.",
      },
    ],
  },
  galeblade: {
    id: "galeblade",
    name: "Galeblade",
    title: "Emerald Scythe Assassin",
    element: "bug",
    rigKind: "biped",
    isStarter: false,
    isGuardian: false,
    modelPath: "/assets/monsters/galeblade.glb",
    scale: 1.18,
    accentHex: "#4ca85a",
    habitat: "Old Windmill Hill",
    lore: "Galeblade slices through valley gusts faster than the eye can follow. Only bold explorers manage to keep up with its twin curved blades.",
    baseHp: 50,
    baseAtk: 18,
    baseDef: 10,
    baseSpd: 18,
    catchEase: 0.5,
    moves: [
      {
        id: "scythe_slash",
        name: "Scythe Slash",
        element: "bug",
        slot: "quick",
        power: 12,
        learnLevel: 1,
        vfx: "scratch",
        description: "Strikes with lightning fast curved mantis blades.",
      },
      {
        id: "focus_edge",
        name: "Focus Edge",
        element: "bug",
        slot: "quick",
        category: "buff",
        power: 0,
        learnLevel: 5,
        badgeTag: "ATK+",
        effect: { atkStageDelta: 1, target: "self" },
        vfx: "windburst",
        description: "Hones its twin blades in silence to boost attack power.",
      },
      {
        id: "wing_dash",
        name: "Wing Dash",
        element: "flying",
        slot: "quick",
        power: 15,
        learnLevel: 8,
        badgeTag: "FAST",
        effect: { priority: 1 },
        vfx: "quick_dash",
        description: "Darts ahead in an emerald blur on shimmering wings.",
      },
      {
        id: "gale_cut",
        name: "Gale Cut",
        element: "flying",
        slot: "quick",
        power: 18,
        learnLevel: 12,
        vfx: "gust",
        description: "Whips a razor sharp arc of valley wind at the target.",
      },
      {
        id: "emerald_rend",
        name: "Emerald Rend",
        element: "bug",
        slot: "power",
        power: 22,
        learnLevel: 16,
        vfx: "leafstorm",
        description: "Crosses both ivory scythes in a blinding emerald X strike.",
      },
      {
        id: "razor_gust",
        name: "Razor Gust",
        element: "flying",
        slot: "quick",
        power: 24,
        learnLevel: 22,
        vfx: "windburst",
        description: "Slices the air into twin spiraling wind blades.",
      },
      {
        id: "mantis_cross",
        name: "Mantis Cross",
        element: "bug",
        slot: "quick",
        power: 27,
        learnLevel: 30,
        vfx: "scratch",
        description: "Strikes twice from impossible angles in a single blink.",
      },
      {
        id: "cyclone_scythe",
        name: "Cyclone Scythe",
        element: "flying",
        slot: "power",
        power: 33,
        learnLevel: 42,
        vfx: "windburst",
        description: "Whirls upward into a fierce tempest of slashing air.",
      },
      {
        id: "tempest_mantis",
        name: "Tempest Mantis",
        element: "bug",
        slot: "power",
        power: 39,
        learnLevel: 54,
        badgeTag: "ULT",
        vfx: "leafstorm",
        description: "Unleashes the ultimate emerald blade storm of the Wildreach.",
      },
    ],
  },
};

export const ELEMENT_LABELS: Record<MonsterElement, string> = {
  normal: "Normal",
  fire: "Fire",
  grass: "Grass",
  water: "Water",
  electric: "Electric",
  rock: "Rock",
  flying: "Flying",
  bug: "Bug",
};

// Authentic Pokémon type effectiveness chart (transferable directly to Pokémon!)
const SUPER_EFFECTIVE: Record<MonsterElement, MonsterElement[]> = {
  normal: [],
  fire: ["grass", "bug"],
  water: ["fire", "rock"],
  grass: ["water", "rock"],
  electric: ["water", "flying"],
  rock: ["fire", "flying", "bug"],
  flying: ["grass", "bug"],
  bug: ["grass"],
};

const NOT_VERY_EFFECTIVE: Record<MonsterElement, MonsterElement[]> = {
  normal: ["rock"],
  fire: ["fire", "water", "rock"],
  water: ["water", "grass"],
  grass: ["fire", "grass", "flying", "bug"],
  electric: ["grass", "electric"],
  rock: [],
  flying: ["electric", "rock"],
  bug: ["fire", "flying"],
};

export function getNextLockedMove(
  speciesId: MonsterSpeciesId,
  level: number,
): MonsterMove | null {
  const sp = MONSTER_SPECIES[speciesId];
  const lv = Math.max(1, Math.floor(level));
  return sp.moves.find((m) => (m.learnLevel ?? 1) > lv) ?? null;
}

export function getMonsterMoves(
  speciesId: MonsterSpeciesId,
  level: number,
): MonsterMove[] {
  const sp = MONSTER_SPECIES[speciesId];
  const lv = Math.max(1, Math.floor(level));
  const unlocked = sp.moves.filter((m) => (m.learnLevel ?? 1) <= lv);
  if (unlocked.length === 0) return sp.moves.slice(0, 1);
  return unlocked.slice(-MAX_MONSTER_MOVES);
}

export function getActiveMonsterMoves(
  monster: Pick<OwnedMonster, "speciesId" | "level" | "knownMoveIds">,
): MonsterMove[] {
  const sp = MONSTER_SPECIES[monster.speciesId];
  if (Array.isArray(monster.knownMoveIds) && monster.knownMoveIds.length > 0) {
    const resolved: MonsterMove[] = [];
    for (const id of monster.knownMoveIds) {
      const found = sp.moves.find((m) => m.id === id);
      if (found && !resolved.some((r) => r.id === found.id)) {
        resolved.push(found);
      }
      if (resolved.length >= MAX_MONSTER_MOVES) break;
    }
    if (resolved.length > 0) return resolved;
  }
  return getMonsterMoves(monster.speciesId, monster.level);
}

export function replaceMonsterMove(
  monster: OwnedMonster,
  newMoveId: string,
  replaceMoveId?: string,
): OwnedMonster {
  const sp = MONSTER_SPECIES[monster.speciesId];
  const targetMove = sp.moves.find((m) => m.id === newMoveId);
  if (!targetMove) return monster;
  const currentIds = getActiveMonsterMoves(monster).map((m) => m.id);
  if (currentIds.includes(newMoveId)) {
    return { ...monster, knownMoveIds: currentIds };
  }
  if (currentIds.length < MAX_MONSTER_MOVES) {
    return { ...monster, knownMoveIds: [...currentIds, newMoveId] };
  }
  const idx = replaceMoveId ? currentIds.indexOf(replaceMoveId) : -1;
  if (idx < 0) return { ...monster, knownMoveIds: currentIds };
  const nextIds = [...currentIds];
  nextIds[idx] = newMoveId;
  return { ...monster, knownMoveIds: nextIds };
}

export function statStageMultiplier(stage: number): number {
  const clamped = Math.max(-3, Math.min(4, Math.round(stage)));
  return clamped >= 0 ? (2 + clamped) / 2 : 2 / (2 - clamped);
}

export function getNewlyLearnedMoves(
  speciesId: MonsterSpeciesId,
  oldLevel: number,
  newLevel: number,
): MonsterMove[] {
  if (newLevel <= oldLevel) return [];
  const sp = MONSTER_SPECIES[speciesId];
  return sp.moves.filter((m) => {
    const req = m.learnLevel ?? 1;
    return req > oldLevel && req <= newLevel;
  });
}

export function elementMultiplier(
  attackEl: MonsterElement,
  defendEl: MonsterElement,
): number {
  if (SUPER_EFFECTIVE[attackEl].includes(defendEl)) return 1.5;
  if (NOT_VERY_EFFECTIVE[attackEl].includes(defendEl)) return 0.65;
  return 1.0;
}

export const OwnedMonsterSchema = z.object({
  id: z.string(),
  speciesId: z.enum(MONSTER_SPECIES_IDS),
  nickname: z.string().max(24).optional(),
  level: z.number().int().min(1).max(99),
  xp: z.number().int().min(0),
  hp: z.number().int().min(0),
  maxHp: z.number().int().min(1),
  caughtAt: z.number().int(),
  inParty: z.boolean(),
  partySlot: z.number().int().min(0).max(MAX_PARTY_SIZE - 1).nullable(),
  knownMoveIds: z.array(z.string()).max(MAX_MONSTER_MOVES).optional(),
});
export type OwnedMonster = z.infer<typeof OwnedMonsterSchema>;

export const MonsterProfileSchema = z.object({
  profileId: z.string(),
  name: z.string().min(1).max(24),
  cloakColor: z.enum(CLOAK_COLOR_IDS),
  gradeBand: z.enum(GRADE_BANDS),
  gender: z.enum(["boy", "girl"]).default("boy"),
  createdAt: z.number().int(),
  starterChosen: z.boolean(),
  monsterCount: z.number().int().min(0),
  leadSpeciesId: z.enum(MONSTER_SPECIES_IDS).nullable(),
  badgesCount: z.number().int().min(0).default(0),
  legacyMasteredCount: z.number().int().min(0).optional(),
  legacyAttemptCount: z.number().int().min(0).optional(),
});
export type MonsterProfile = z.infer<typeof MonsterProfileSchema>;

export const MonsterSaveStateSchema = z.object({
  profileId: z.string(),
  name: z.string(),
  cloakColor: z.enum(CLOAK_COLOR_IDS),
  gradeBand: z.enum(GRADE_BANDS),
  gender: z.enum(["boy", "girl"]).default("boy"),
  starterChosen: z.boolean(),
  orbs: z.number().int().min(0),
  xpBerries: z.number().int().min(0),
  coins: z.number().int().min(0).default(50),
  tonics: z.number().int().min(0).default(2),
  battlesWon: z.number().int().min(0),
  chestsOpened: z.array(z.string()),
  discoveredSpecies: z.array(z.enum(MONSTER_SPECIES_IDS)),
  monsters: z.array(OwnedMonsterSchema),
  badges: z.array(z.string()).default([]),
  defeatedTrainers: z.array(z.string()).default([]),
  storyFlags: z.array(z.string()).default([]),
  collectedItems: z.array(z.string()).default([]),
  claimedQuests: z.array(z.string()).default([]),
  currentZoneId: z.enum(["r1_sunmeadow", "r2_driftglass"]).default("r1_sunmeadow"),
  updatedAt: z.number().int(),
});
export type MonsterSaveState = z.infer<typeof MonsterSaveStateSchema>;

export function normalizeMonsterSave(
  raw: Partial<MonsterSaveState> & { profileId: string },
): MonsterSaveState {
  return {
    profileId: raw.profileId,
    name: raw.name ?? (raw.profileId === "default" ? "Explorer" : raw.profileId),
    cloakColor:
      raw.cloakColor && CLOAK_COLOR_IDS.includes(raw.cloakColor)
        ? raw.cloakColor
        : "sage",
    gradeBand:
      raw.gradeBand && GRADE_BANDS.includes(raw.gradeBand)
        ? raw.gradeBand
        : "k1",
    gender: raw.gender === "girl" ? "girl" : "boy",
    starterChosen: Boolean(raw.starterChosen),
    orbs: typeof raw.orbs === "number" ? Math.max(0, raw.orbs) : 10,
    xpBerries: typeof raw.xpBerries === "number" ? Math.max(0, raw.xpBerries) : 2,
    coins: typeof raw.coins === "number" ? Math.max(0, raw.coins) : 50,
    tonics: typeof raw.tonics === "number" ? Math.max(0, raw.tonics) : 2,
    battlesWon: typeof raw.battlesWon === "number" ? Math.max(0, raw.battlesWon) : 0,
    chestsOpened: Array.isArray(raw.chestsOpened) ? raw.chestsOpened : [],
    discoveredSpecies: Array.isArray(raw.discoveredSpecies) ? raw.discoveredSpecies : [],
    monsters: Array.isArray(raw.monsters) ? raw.monsters : [],
    badges: Array.isArray(raw.badges) ? raw.badges : [],
    defeatedTrainers: Array.isArray(raw.defeatedTrainers) ? raw.defeatedTrainers : [],
    storyFlags: Array.isArray(raw.storyFlags) ? raw.storyFlags : [],
    collectedItems: Array.isArray(raw.collectedItems) ? raw.collectedItems : [],
    claimedQuests: Array.isArray(raw.claimedQuests) ? raw.claimedQuests : [],
    currentZoneId:
      raw.currentZoneId === "r2_driftglass" ? "r2_driftglass" : "r1_sunmeadow",
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : Date.now(),
  };
}

export function monsterStatsForLevel(
  speciesId: MonsterSpeciesId,
  level: number,
  options?: { isWild?: boolean },
): { maxHp: number; attack: number; defense: number; speed: number } {
  const sp = MONSTER_SPECIES[speciesId];
  const lv = Math.max(1, Math.floor(level));
  const trained = {
    maxHp: Math.round(sp.baseHp + (lv - 1) * 7),
    attack: Math.round(sp.baseAtk + (lv - 1) * 2.4),
    defense: Math.round(sp.baseDef + (lv - 1) * 2.0),
    speed: Math.round(sp.baseSpd + (lv - 1) * 1.8),
  };
  if (options?.isWild) {
    // Untrained wild Wildlings have lower raw stats than a Tamer-bonded partner
    // (mirroring Pokemon's EV/training edge so a trained partner beats wild foes a couple levels higher).
    return {
      maxHp: Math.max(18, Math.round(trained.maxHp * 0.78)),
      attack: Math.max(6, Math.round(trained.attack * 0.8)),
      defense: Math.max(6, Math.round(trained.defense * 0.8)),
      speed: Math.max(6, Math.round(trained.speed * 0.88)),
    };
  }
  return trained;
}

export function monsterXpForNextLevel(level: number): number {
  const step = Math.max(0, Math.floor(level) - 1);
  return 35 + step * 24 + Math.floor(step * step * 2.2);
}

export function createOwnedMonster(
  speciesId: MonsterSpeciesId,
  level: number,
  id: string,
  options?: { nickname?: string; inParty?: boolean; partySlot?: number | null },
): OwnedMonster {
  const lv = Math.max(1, Math.floor(level));
  const stats = monsterStatsForLevel(speciesId, lv);
  const initialMoves = getMonsterMoves(speciesId, lv).map((m) => m.id);
  return {
    id,
    speciesId,
    nickname: options?.nickname?.trim() || undefined,
    level: lv,
    xp: 0,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    caughtAt: Date.now(),
    inParty: options?.inParty ?? false,
    partySlot: options?.partySlot ?? null,
    knownMoveIds: initialMoves,
  };
}

export function applyMonsterXp(
  monster: OwnedMonster,
  xpGain: number,
): {
  monster: OwnedMonster;
  leveledUp: boolean;
  oldLevel: number;
  newLevel: number;
  levelsGained: number;
  statGains: { maxHp: number; attack: number; defense: number; speed: number };
  learnedMoves: MonsterMove[];
  pendingMovesToLearn: MonsterMove[];
} {
  const oldLevel = monster.level;
  const oldStats = monsterStatsForLevel(monster.speciesId, oldLevel);
  let level = monster.level;
  let xp = monster.xp + Math.max(0, Math.round(xpGain));
  let leveledUp = false;
  let maxHp = monster.maxHp;
  let hp = monster.hp;

  while (xp >= monsterXpForNextLevel(level) && level < 99) {
    xp -= monsterXpForNextLevel(level);
    level += 1;
    leveledUp = true;
    const nextStats = monsterStatsForLevel(monster.speciesId, level);
    const hpGain = Math.max(4, nextStats.maxHp - maxHp);
    maxHp = nextStats.maxHp;
    hp = Math.min(maxHp, hp + hpGain);
  }

  const finalStats = monsterStatsForLevel(monster.speciesId, level);
  const unlockedNow = getNewlyLearnedMoves(monster.speciesId, oldLevel, level);
  const knownIds = getActiveMonsterMoves(monster).map((m) => m.id);
  const autoLearned: MonsterMove[] = [];
  const pendingMovesToLearn: MonsterMove[] = [];

  for (const mv of unlockedNow) {
    if (knownIds.includes(mv.id)) continue;
    if (knownIds.length < MAX_MONSTER_MOVES) {
      knownIds.push(mv.id);
      autoLearned.push(mv);
    } else {
      pendingMovesToLearn.push(mv);
    }
  }

  return {
    monster: { ...monster, level, xp, hp, maxHp, knownMoveIds: knownIds },
    leveledUp,
    oldLevel,
    newLevel: level,
    levelsGained: level - oldLevel,
    statGains: {
      maxHp: Math.max(0, finalStats.maxHp - oldStats.maxHp),
      attack: Math.max(0, finalStats.attack - oldStats.attack),
      defense: Math.max(0, finalStats.defense - oldStats.defense),
      speed: Math.max(0, finalStats.speed - oldStats.speed),
    },
    learnedMoves: autoLearned,
    pendingMovesToLearn,
  };
}

export function calculateMoveDamage(input: {
  attackerSpeciesId: MonsterSpeciesId;
  attackerLevel: number;
  defenderSpeciesId: MonsterSpeciesId;
  defenderLevel: number;
  move: MonsterMove;
  streak?: number;
  isWild?: boolean;
  defenderIsWild?: boolean;
  isTrainerOpponent?: boolean;
  attackerAtkStage?: number;
  defenderDefStage?: number;
  attackerBurned?: boolean;
}): { damage: number; effectiveness: "super" | "resist" | "normal"; isCrit: boolean } {
  if (input.move.power <= 0 || (input.move.category && input.move.category !== "damage")) {
    return { damage: 0, effectiveness: "normal", isCrit: false };
  }
  const attackerWild = Boolean(input.isWild && !input.isTrainerOpponent);
  const defenderWild = Boolean(input.defenderIsWild);
  const atk = monsterStatsForLevel(input.attackerSpeciesId, input.attackerLevel, {
    isWild: attackerWild,
  });
  const def = monsterStatsForLevel(input.defenderSpeciesId, input.defenderLevel, {
    isWild: defenderWild,
  });
  const defSp = MONSTER_SPECIES[input.defenderSpeciesId];
  const mult = elementMultiplier(input.move.element, defSp.element);
  const streak = input.streak ?? 0;
  const isCrit = !input.isWild && streak >= 2 && streak % 2 === 0;
  const streakBonus = input.isWild ? 1.0 : 1 + Math.min(streak, 5) * 0.04;
  const critBonus = isCrit ? 1.25 : 1.0;
  const combatTuning = input.isWild
    ? input.isTrainerOpponent
      ? 0.56
      : 0.48
    : defenderWild
      ? 1.12
      : 0.94;
  const atkMult =
    statStageMultiplier(input.attackerAtkStage ?? 0) * (input.attackerBurned ? 0.78 : 1.0);
  const defMult = statStageMultiplier(input.defenderDefStage ?? 0);

  const raw =
    input.move.power *
    ((atk.attack * atkMult) / Math.max(8, def.defense * defMult * 0.85)) *
    mult *
    streakBonus *
    critBonus *
    combatTuning;

  return {
    damage: Math.max(4, Math.round(raw)),
    effectiveness: mult > 1.05 ? "super" : mult < 0.95 ? "resist" : "normal",
    isCrit,
  };
}

export function calculateCatchChance(input: {
  speciesId: MonsterSpeciesId;
  hpRatio: number; // 0..1
  isSneak: boolean;
  streak?: number;
}): number {
  const sp = MONSTER_SPECIES[input.speciesId];
  const hpBonus = (1 - Math.max(0, Math.min(1, input.hpRatio))) * 0.42;
  const sneakBonus = input.isSneak ? 0.24 : 0;
  const streakBonus = Math.min(input.streak ?? 0, 5) * 0.035;
  return Math.max(0.22, Math.min(0.96, sp.catchEase * 0.55 + hpBonus + sneakBonus + streakBonus));
}

export function monsterDisplayName(m: Pick<OwnedMonster, "speciesId" | "nickname">): string {
  const clean = m.nickname?.trim();
  return clean && clean.length > 0 ? clean : MONSTER_SPECIES[m.speciesId].name;
}

export function getPartyMonsters(state: MonsterSaveState): OwnedMonster[] {
  return state.monsters
    .filter((m) => m.inParty)
    .sort((a, b) => (a.partySlot ?? 99) - (b.partySlot ?? 99));
}

export function guardianUnlocked(state: MonsterSaveState): boolean {
  return state.monsters.length >= 3;
}
