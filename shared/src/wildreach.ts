import type { MonsterSpeciesId } from "./monsters";

export type PlayerGender = "boy" | "girl";

export type RegionId =
  | "beacon_town"
  | "r1_sunmeadow"
  | "r2_driftglass"
  | "r3_canopy"
  | "r4_cindersteppe"
  | "r5_frostspire"
  | "c1_starfall_citadel";

export type PlayableZoneId = "r1_sunmeadow" | "r2_driftglass";

export type BadgeId =
  | "badge_sunleaf"
  | "badge_tidecrest"
  | "badge_lantern"
  | "badge_emberstone"
  | "badge_starfrost";

export type TrainerRole =
  | "gatekeeper"
  | "optional"
  | "rival"
  | "villain_grunt"
  | "villain_boss"
  | "sanctum_apprentice"
  | "warden";

export type NpcVisualKind =
  | "prof_ares"
  | "rival_flint"
  | "rival_briar"
  | "stray_grunt"
  | "stray_bram"
  | "stray_trix"
  | "warden_rowan"
  | "warden_mara"
  | "merchant_pippa"
  | "scout_rookie"
  | "hiker"
  | "sailor"
  | "villager";

export type NpcPortraitId =
  | "prof_ares"
  | "rival_flint"
  | "rival_briar"
  | "warden_rowan"
  | "warden_mara"
  | "stray_duo"
  | "merchant_pippa";

export interface BadgeDef {
  id: BadgeId;
  name: string;
  regionId: RegionId;
  wardenName: string;
  sanctumName: string;
  accentHex: string;
  wayKeyName: string;
  unlocksRegionId: RegionId;
}

export const BADGES: Record<BadgeId, BadgeDef> = {
  badge_sunleaf: {
    id: "badge_sunleaf",
    name: "Sunleaf Badge",
    regionId: "r1_sunmeadow",
    wardenName: "Warden Rowan",
    sanctumName: "The Moss Courtyard",
    accentHex: "#44b85e",
    wayKeyName: "Tideglass Way Key",
    unlocksRegionId: "r2_driftglass",
  },
  badge_tidecrest: {
    id: "badge_tidecrest",
    name: "Tidecrest Badge",
    regionId: "r2_driftglass",
    wardenName: "Captain Mara",
    sanctumName: "The Leaning Lighthouse",
    accentHex: "#2ab4cc",
    wayKeyName: "Canopy Way Key",
    unlocksRegionId: "r3_canopy",
  },
  badge_lantern: {
    id: "badge_lantern",
    name: "Lantern Badge",
    regionId: "r3_canopy",
    wardenName: "Warden Kael",
    sanctumName: "The Treetop Ring",
    accentHex: "#f0b429",
    wayKeyName: "Cinder Way Key",
    unlocksRegionId: "r4_cindersteppe",
  },
  badge_emberstone: {
    id: "badge_emberstone",
    name: "Emberstone Badge",
    regionId: "r4_cindersteppe",
    wardenName: "Forgemaster Torin",
    sanctumName: "The Obsidian Forge",
    accentHex: "#ef5d34",
    wayKeyName: "Frost Way Key",
    unlocksRegionId: "r5_frostspire",
  },
  badge_starfrost: {
    id: "badge_starfrost",
    name: "Starfrost Badge",
    regionId: "r5_frostspire",
    wardenName: "Warden Astrid",
    sanctumName: "The Aurora Observatory",
    accentHex: "#6b9ef5",
    wayKeyName: "Grand Compass Shard",
    unlocksRegionId: "c1_starfall_citadel",
  },
};

export const BADGE_ORDER: BadgeId[] = [
  "badge_sunleaf",
  "badge_tidecrest",
  "badge_lantern",
  "badge_emberstone",
  "badge_starfrost",
];

export interface SubAreaDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface WayArchDef {
  id: string;
  label: string;
  zoneId: PlayableZoneId;
  x: number;
  z: number;
  yaw: number;
  targetZoneId: PlayableZoneId | null;
  targetSpawnX?: number;
  targetSpawnZ?: number;
  targetRegionName: string;
  unlockRequiresBadgeId: BadgeId | null;
}

export interface RegionPod {
  id: RegionId;
  playableZoneId: PlayableZoneId | null;
  name: string;
  subtitle: string;
  chapter: number;
  unlockRequiresBadgeId: BadgeId | null;
  requiresAllFiveBadges?: boolean;
  badgeId: BadgeId | null;
  wardenName: string | null;
  sanctumName: string | null;
  mapX: number; // 0..100 percent on Wildreach World Map
  mapY: number; // 0..100 percent on Wildreach World Map
  accentHex: string;
  spawnX: number;
  spawnZ: number;
  subAreas: SubAreaDef[];
  connectedTo: RegionId[];
}

export const REGION_PODS: Record<RegionId, RegionPod> = {
  beacon_town: {
    id: "beacon_town",
    playableZoneId: "r1_sunmeadow",
    name: "Beacon Town",
    subtitle: "Institute Frontier Base & Grand Compass Plaza",
    chapter: 1,
    unlockRequiresBadgeId: null,
    badgeId: null,
    wardenName: null,
    sanctumName: null,
    mapX: 46,
    mapY: 84,
    accentHex: "#f2b84b",
    spawnX: 0,
    spawnZ: -40,
    subAreas: [
      { id: "beacon_town", name: "Beacon Town", x: 0, z: -45, radius: 26 },
    ],
    connectedTo: ["r1_sunmeadow", "c1_starfall_citadel"],
  },
  r1_sunmeadow: {
    id: "r1_sunmeadow",
    playableZoneId: "r1_sunmeadow",
    name: "Sunmeadow Valley",
    subtitle: "Birchlight Meadow, Pebblebrook & Moss Courtyard",
    chapter: 1,
    unlockRequiresBadgeId: null,
    badgeId: "badge_sunleaf",
    wardenName: "Warden Rowan",
    sanctumName: "The Moss Courtyard",
    mapX: 46,
    mapY: 66,
    accentHex: "#55b85c",
    spawnX: 0,
    spawnZ: -12,
    subAreas: [
      { id: "r1_meadow", name: "Birchlight Meadow", x: -24, z: 36, radius: 68 },
      { id: "r1_brook", name: "Pebblebrook Crossing", x: 58, z: 146, radius: 62 },
      { id: "r1_windmill", name: "Old Windmill Hill", x: 168, z: 96, radius: 46 },
      { id: "r1_ridge", name: "Sunstone Ridge", x: 148, z: 12, radius: 50 },
      { id: "r1_sanctum", name: "The Moss Courtyard", x: 172, z: -62, radius: 34 },
    ],
    connectedTo: ["beacon_town", "r2_driftglass", "r3_canopy"],
  },
  r2_driftglass: {
    id: "r2_driftglass",
    playableZoneId: "r2_driftglass",
    name: "Driftglass Coast",
    subtitle: "Shellwind Cove, Sea Stack Causeway & Leaning Lighthouse",
    chapter: 1,
    unlockRequiresBadgeId: "badge_sunleaf",
    badgeId: "badge_tidecrest",
    wardenName: "Captain Mara",
    sanctumName: "The Leaning Lighthouse",
    mapX: 74,
    mapY: 54,
    accentHex: "#2eb8cc",
    spawnX: -42,
    spawnZ: 10,
    subAreas: [
      { id: "r2_cove", name: "Shellwind Cove & Saltpray Post", x: -32, z: 4, radius: 26 },
      { id: "r2_causeway", name: "Sea Stack Causeway", x: 14, z: 4, radius: 24 },
      { id: "r2_tidecave", name: "Smuggler's Tidecave", x: 48, z: 28, radius: 18 },
      { id: "r2_sanctum", name: "The Leaning Lighthouse", x: 54, z: -40, radius: 18 },
    ],
    connectedTo: ["r1_sunmeadow", "r3_canopy"],
  },
  r3_canopy: {
    id: "r3_canopy",
    playableZoneId: null,
    name: "Whispering Canopy",
    subtitle: "Giant Redwoods, Rope Bridges & The Treetop Ring",
    chapter: 1,
    unlockRequiresBadgeId: "badge_tidecrest",
    badgeId: "badge_lantern",
    wardenName: "Warden Kael",
    sanctumName: "The Treetop Ring",
    mapX: 22,
    mapY: 48,
    accentHex: "#3aa66d",
    spawnX: 0,
    spawnZ: 0,
    subAreas: [],
    connectedTo: ["r1_sunmeadow", "r2_driftglass", "r4_cindersteppe"],
  },
  r4_cindersteppe: {
    id: "r4_cindersteppe",
    playableZoneId: null,
    name: "Cindersteppe Basin",
    subtitle: "Terracotta Mesas, Amber Gorge & Obsidian Forge",
    chapter: 1,
    unlockRequiresBadgeId: "badge_lantern",
    badgeId: "badge_emberstone",
    wardenName: "Forgemaster Torin",
    sanctumName: "The Obsidian Forge",
    mapX: 48,
    mapY: 36,
    accentHex: "#ea6636",
    spawnX: 0,
    spawnZ: 0,
    subAreas: [],
    connectedTo: ["r3_canopy", "r5_frostspire"],
  },
  r5_frostspire: {
    id: "r5_frostspire",
    playableZoneId: null,
    name: "Frostspire Peaks",
    subtitle: "Mirrorlake Pass & The Aurora Observatory",
    chapter: 1,
    unlockRequiresBadgeId: "badge_emberstone",
    badgeId: "badge_starfrost",
    wardenName: "Warden Astrid",
    sanctumName: "The Aurora Observatory",
    mapX: 48,
    mapY: 18,
    accentHex: "#6ba4f5",
    spawnX: 0,
    spawnZ: 0,
    subAreas: [],
    connectedTo: ["r4_cindersteppe"],
  },
  c1_starfall_citadel: {
    id: "c1_starfall_citadel",
    playableZoneId: null,
    name: "Starfall Citadel",
    subtitle: "Floating Cloud Temple & Championship Dais",
    chapter: 1,
    unlockRequiresBadgeId: "badge_starfrost",
    requiresAllFiveBadges: true,
    badgeId: null,
    wardenName: "Captain Rook",
    sanctumName: "Starfall Dais",
    mapX: 76,
    mapY: 82,
    accentHex: "#f5c242",
    spawnX: 0,
    spawnZ: 0,
    subAreas: [],
    connectedTo: ["beacon_town"],
  },
};

export const CHAPTER_2_SEAMS = [
  { id: "r6_skybound_isles", name: "Skybound Isles", mapX: 48, mapY: 5, from: "r5_frostspire" as RegionId },
  { id: "r7_sunken_atoll", name: "The Sunken Atoll", mapX: 91, mapY: 54, from: "r2_driftglass" as RegionId },
  { id: "r8_echo_marshes", name: "Echo Marshes", mapX: 16, mapY: 18, from: "r5_frostspire" as RegionId },
  { id: "r9_starfall_crater", name: "Starfall Crater", mapX: 82, mapY: 18, from: "r5_frostspire" as RegionId },
] as const;

export const WAY_ARCHES: WayArchDef[] = [
  {
    id: "arch_grand_citadel",
    label: "Grand Arch to Starfall Citadel",
    zoneId: "r1_sunmeadow",
    x: 0,
    z: -64,
    yaw: 0,
    targetZoneId: null,
    targetRegionName: "Starfall Citadel",
    unlockRequiresBadgeId: "badge_starfrost",
  },
  {
    id: "arch_r1_to_r2",
    label: "Coastline Way Arch",
    zoneId: "r1_sunmeadow",
    x: 206,
    z: -68,
    yaw: -Math.PI * 0.5,
    targetZoneId: "r2_driftglass",
    targetSpawnX: -42,
    targetSpawnZ: 10,
    targetRegionName: "Driftglass Coast",
    unlockRequiresBadgeId: "badge_sunleaf",
  },
  {
    id: "arch_r2_to_r1",
    label: "Sunmeadow Way Arch",
    zoneId: "r2_driftglass",
    x: -50,
    z: 12,
    yaw: Math.PI * 0.5,
    targetZoneId: "r1_sunmeadow",
    targetSpawnX: 0,
    targetSpawnZ: -40,
    targetRegionName: "Beacon Town",
    unlockRequiresBadgeId: null,
  },
  {
    id: "arch_r2_to_r3",
    label: "Canopy Way Arch",
    zoneId: "r2_driftglass",
    x: 68,
    z: -46,
    yaw: -Math.PI * 0.5,
    targetZoneId: null,
    targetRegionName: "Whispering Canopy",
    unlockRequiresBadgeId: "badge_tidecrest",
  },
];

export interface TrainerTeamMember {
  speciesId: MonsterSpeciesId;
  level: number;
}

export interface TrainerDef {
  id: string;
  zoneId: PlayableZoneId;
  regionId: RegionId;
  subAreaId: string;
  role: TrainerRole;
  displayName: string | { boy: string; girl: string };
  title: string;
  visualKind: NpcVisualKind | { boy: NpcVisualKind; girl: NpcVisualKind };
  portraitId?: NpcPortraitId | { boy: NpcPortraitId; girl: NpcPortraitId };
  x: number;
  z: number;
  yaw: number;
  blocksGateId?: string;
  requiresFlag?: string;
  requiresPuzzleFlags?: string[];
  grantsFlag?: string;
  lineOfSightRadius?: number;
  introLine: string;
  victoryLine: string;
  defeatLine: string;
  postDefeatLine: string;
  team: TrainerTeamMember[];
  rewardCoins: number;
  rewardBadgeId?: BadgeId;
}

export function resolveRivalName(gender: PlayerGender): "Flint" | "Briar" {
  return gender === "girl" ? "Briar" : "Flint";
}

export function resolveTrainerName(
  trainer: TrainerDef,
  gender: PlayerGender,
): string {
  return typeof trainer.displayName === "string"
    ? trainer.displayName
    : trainer.displayName[gender];
}

export function resolveTrainerVisual(
  trainer: TrainerDef,
  gender: PlayerGender,
): NpcVisualKind {
  return typeof trainer.visualKind === "string"
    ? trainer.visualKind
    : trainer.visualKind[gender];
}

export function resolveTrainerPortrait(
  trainer: TrainerDef,
  gender: PlayerGender,
): NpcPortraitId | undefined {
  if (!trainer.portraitId) return undefined;
  return typeof trainer.portraitId === "string"
    ? trainer.portraitId
    : trainer.portraitId[gender];
}

export const TRAINERS: TrainerDef[] = [
  // ============ REGION 1: SUNMEADOW VALLEY ============
  {
    id: "tr_r1_milo",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_meadow",
    role: "gatekeeper",
    displayName: "Scout Milo",
    title: "Institute Rookie",
    visualKind: "scout_rookie",
    x: 6,
    z: 76,
    yaw: Math.PI,
    blocksGateId: "gate_r1_milo",
    lineOfSightRadius: 5.5,
    introLine: "Hold up, fellow rookie! Professor Ares told me to test anyone heading down to Pebblebrook Creek.",
    victoryLine: "Whoa, your Wildling is super sharp! Go right ahead down the valley road.",
    defeatLine: "Good effort! Warm up at the Beacon Town campfire and come right back.",
    postDefeatLine: "Watch out for Bridgekeeper Owen down at Pebblebrook Bridge. He loves a good duel!",
    team: [{ speciesId: "puffowl", level: 4 }],
    rewardCoins: 40,
  },
  {
    id: "tr_r1_nia",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_meadow",
    role: "optional",
    displayName: "Forager Nia",
    title: "Meadow Forager",
    visualKind: "hiker",
    x: -82,
    z: 62,
    yaw: 0.7,
    introLine: "I found a quiet overlook by the birch trees! Want to trade a friendly Wildling match?",
    victoryLine: "Nicely done! Help yourself to the treasure chest tucked over by the ferns.",
    defeatLine: "That was fun! Heal up anytime and we can spar again.",
    postDefeatLine: "Have you spotted Pippa's red satchel by the fallen mossy log? She looked everywhere!",
    team: [{ speciesId: "twigkin", level: 5 }],
    rewardCoins: 45,
  },
  {
    id: "tr_r1_owen",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_brook",
    role: "gatekeeper",
    displayName: "Bridgekeeper Owen",
    title: "Pebblebrook Guardian",
    visualKind: "hiker",
    x: 44,
    z: 142,
    yaw: -Math.PI * 0.5,
    blocksGateId: "gate_r1_owen",
    lineOfSightRadius: 5.5,
    introLine: "Nobody crosses Pebblebrook Bridge without proving their team can hold the line!",
    victoryLine: "Now that is a frontier explorer! The stone bridge is wide open for you.",
    defeatLine: "You almost had me! Train up a bit in Birchlight Meadow and give it another go.",
    postDefeatLine: "Your rival just sprinted across the bridge a minute ago, talking about the Old Windmill.",
    team: [
      { speciesId: "dewshell", level: 6 },
      { speciesId: "twigkin", level: 7 },
    ],
    rewardCoins: 65,
  },
  {
    id: "tr_r1_rival1",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_brook",
    role: "rival",
    displayName: { boy: "Flint", girl: "Briar" },
    title: "Rival Explorer",
    visualKind: { boy: "rival_flint", girl: "rival_briar" },
    portraitId: { boy: "rival_flint", girl: "rival_briar" },
    x: 84,
    z: 144,
    yaw: -Math.PI * 0.5,
    lineOfSightRadius: 6.2,
    grantsFlag: "rival_r1_done",
    introLine: "Still catching up, slowpoke? I crossed ten minutes ago and spotted the Stray Crown over by the Old Windmill. Let us see if your squad can keep pace!",
    victoryLine: "Hey, my team was not even warmed up yet! Do not get comfortable. By the next Way Arch, I will be miles ahead of you.",
    defeatLine: "Haha, told you I am faster! Heal up and try keeping up next time.",
    postDefeatLine: "Go check out the Old Windmill to the east. Those Stray Crown clowns jammed something loud up there.",
    team: [
      { speciesId: "voltkit", level: 7 },
      { speciesId: "puffowl", level: 8 },
    ],
    rewardCoins: 85,
  },
  {
    id: "tr_r1_grunt1",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_windmill",
    role: "villain_grunt",
    displayName: "Stray Crown Scout",
    title: "Stray Crown",
    visualKind: "stray_grunt",
    portraitId: "stray_duo",
    x: 132,
    z: 110,
    yaw: -Math.PI * 0.65,
    blocksGateId: "gate_r1_mill",
    lineOfSightRadius: 5.5,
    introLine: "Halt, Institute rookie! The Stray Crown is borrowing the Old Windmill for totally official treasure business!",
    victoryLine: "Gah! Boss Bram and Trix are going to hear about this!",
    defeatLine: "Heheh, nobody messes with the Stray Crown!",
    postDefeatLine: "Okay, okay, I am staying out of your way! Bram and Trix are right up by the windmill door.",
    team: [{ speciesId: "pebblit", level: 8 }],
    rewardCoins: 55,
  },
  {
    id: "tr_r1_bram_trix",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_windmill",
    role: "villain_boss",
    displayName: "Bram & Trix",
    title: "Stray Crown Lieutenants",
    visualKind: "stray_bram",
    portraitId: "stray_duo",
    x: 162,
    z: 108,
    yaw: -Math.PI * 0.5,
    grantsFlag: "r1_mill_cleared",
    introLine: "Bram here! And Trix! We were totally supposed to pry this glowing Sunstone Key out of the mill wall. Ready to see our grand plan in action?",
    victoryLine: "Whoa, whoa, tactical retreat! Dropping the Sunstone Key was totally part of the plan! Next stop, Driftglass Coast!",
    defeatLine: "Aha! Victory for the Stray Crown! Come back once your Wildlings catch their breath.",
    postDefeatLine: "We are packing up! Good luck with Warden Rowan up on Sunstone Ridge.",
    team: [
      { speciesId: "voltkit", level: 9 },
      { speciesId: "pebblit", level: 9 },
    ],
    rewardCoins: 110,
  },
  {
    id: "tr_r1_tessa",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_ridge",
    role: "optional",
    displayName: "Hiker Tessa",
    title: "Ridge Trail Hiker",
    visualKind: "hiker",
    x: 124,
    z: 30,
    yaw: 0.4,
    introLine: "What a view from Sunstone Ridge! Care for a quick trail duel before heading to the Sanctum?",
    victoryLine: "Awesome battle! Watch for the three glowing Sunberries growing around this plateau.",
    defeatLine: "Great match! The fresh mountain breeze will get your team right back in shape.",
    postDefeatLine: "Ranger Cole guards the stairs to the Moss Courtyard just north of here.",
    team: [{ speciesId: "puffowl", level: 9 }],
    rewardCoins: 60,
  },
  {
    id: "tr_r1_cole",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_ridge",
    role: "gatekeeper",
    displayName: "Ranger Cole",
    title: "Sanctum Trail Ranger",
    visualKind: "scout_rookie",
    x: 152,
    z: -26,
    yaw: 0.2,
    blocksGateId: "gate_r1_cole",
    lineOfSightRadius: 5.5,
    introLine: "The Moss Courtyard lies right ahead. Show me your bond with your Wildlings before stepping inside!",
    victoryLine: "Impressive teamwork! Step onto the two glowing mossy rune plates inside to raise the Sanctum bridges.",
    defeatLine: "Close battle! Level up your team on the ridge and challenge me again.",
    postDefeatLine: "Remember, step on both mossy rune plates inside the courtyard to reach Warden Rowan!",
    team: [
      { speciesId: "twigkin", level: 10 },
      { speciesId: "emberfox", level: 11 },
    ],
    rewardCoins: 80,
  },
  {
    id: "tr_r1_fern",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_sanctum",
    role: "sanctum_apprentice",
    displayName: "Apprentice Fern",
    title: "Sanctum Apprentice",
    visualKind: "scout_rookie",
    x: 164,
    z: -56,
    yaw: 0.3,
    introLine: "Welcome to the Moss Courtyard! Warden Rowan asked us to warm up every challenger.",
    victoryLine: "Your Wildlings shine bright! Activate both mossy rune plates to open the dais.",
    defeatLine: "The courtyard welcomes you back anytime you are ready!",
    postDefeatLine: "Fire and Flying moves really shine against Grass Wildlings here!",
    team: [{ speciesId: "twigkin", level: 11 }],
    rewardCoins: 70,
  },
  {
    id: "tr_r1_jasper",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_sanctum",
    role: "sanctum_apprentice",
    displayName: "Apprentice Jasper",
    title: "Sanctum Apprentice",
    visualKind: "scout_rookie",
    x: 180,
    z: -56,
    yaw: -0.3,
    introLine: "Can your squad handle the calm rhythm of Sunmeadow's wildflowers?",
    victoryLine: "Well played! Warden Rowan is waiting on the sunlit dais right ahead.",
    defeatLine: "Keep practicing, explorer! You are getting stronger every turn.",
    postDefeatLine: "Warden Rowan's Grass team is steady and resilient. Good luck!",
    team: [
      { speciesId: "twigkin", level: 11 },
      { speciesId: "puffowl", level: 12 },
    ],
    rewardCoins: 75,
  },
  {
    id: "tr_r1_rowan",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_sanctum",
    role: "warden",
    displayName: "Warden Rowan",
    title: "Sunmeadow Sanctum Warden",
    visualKind: "warden_rowan",
    portraitId: "warden_rowan",
    x: 172,
    z: -70,
    yaw: 0,
    requiresPuzzleFlags: ["plate_r1_1", "plate_r1_2"],
    grantsFlag: "town_upgrade_craft_bench",
    introLine: "Welcome to the Moss Courtyard, young explorer. Every meadow blooms when tamer and Wildling trust one another. Let us test your roots!",
    victoryLine: "Splendid! You have earned the Sunleaf Badge and the Tideglass Way Key. Carry them east to the Coastline Way Arch and part the Veil to Driftglass Coast!",
    defeatLine: "A noble try! Rest by the campfire, grow your Wildlings, and return to the courtyard.",
    postDefeatLine: "Your Sunleaf Badge gleams brightly! The Coastline Way Arch just east of here will take you straight to Driftglass Coast.",
    team: [
      { speciesId: "twigkin", level: 13 },
      { speciesId: "briarstag", level: 14 },
    ],
    rewardCoins: 200,
    rewardBadgeId: "badge_sunleaf",
  },

  // ============ REGION 2: DRIFTGLASS COAST ============
  {
    id: "tr_r2_sammy",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_cove",
    role: "gatekeeper",
    displayName: "Fisher Kid Sammy",
    title: "Boardwalk Angler",
    visualKind: "sailor",
    x: -14,
    z: 6,
    yaw: -Math.PI * 0.5,
    blocksGateId: "gate_r2_sammy",
    lineOfSightRadius: 5.5,
    introLine: "Hey! My squad rules these tidepools. Beat me and the Sea Stack Causeway is all yours!",
    victoryLine: "Splash out! You really earned the Sunleaf Badge. Head right onto the causeway!",
    defeatLine: "Whoa, caught you like a big fish! Heal at Saltpray Post and try again.",
    postDefeatLine: "Watch the sea stacks out ahead. Sailor Scout Juno guards the middle bridge!",
    team: [
      { speciesId: "dewshell", level: 14 },
      { speciesId: "puffowl", level: 15 },
    ],
    rewardCoins: 95,
  },
  {
    id: "tr_r2_leo",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_cove",
    role: "optional",
    displayName: "Beachcomber Leo",
    title: "Sea Glass Collector",
    visualKind: "villager",
    x: -26,
    z: -24,
    yaw: 0.4,
    introLine: "Captain Mara is my hero! Let us battle under the sea glass arch!",
    victoryLine: "Awesome! Check the tidepools around Shellwind Cove for gleaming driftglass shards.",
    defeatLine: "Good waves! Stop by Saltpray Post campfire anytime.",
    postDefeatLine: "Electric and Grass moves make a huge splash against Water Wildlings!",
    team: [{ speciesId: "dewshell", level: 15 }],
    rewardCoins: 85,
  },
  {
    id: "tr_r2_juno",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_causeway",
    role: "gatekeeper",
    displayName: "Sailor Scout Juno",
    title: "Causeway Navigator",
    visualKind: "sailor",
    x: 12,
    z: 4,
    yaw: -Math.PI * 0.5,
    blocksGateId: "gate_r2_juno",
    lineOfSightRadius: 5.5,
    introLine: "Steady sea legs, explorer! Show me your squad can handle the windswept causeway!",
    victoryLine: "Smooth sailing! Your rival is waiting just ahead at the overlook.",
    defeatLine: "The sea breeze won that round! Rest up at Saltpray Post and sail back.",
    postDefeatLine: "Smuggler's Tidecave is just south of the overlook. Weird purple scarves were spotted down there!",
    team: [
      { speciesId: "dewshell", level: 16 },
      { speciesId: "voltkit", level: 17 },
    ],
    rewardCoins: 105,
  },
  {
    id: "tr_r2_eli",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_causeway",
    role: "optional",
    displayName: "Tide Watcher Eli",
    title: "Cliffside Lookout",
    visualKind: "hiker",
    x: 22,
    z: -16,
    yaw: 0.5,
    introLine: "From up here you can see the Leaning Lighthouse shining across the cove! Ready to spar?",
    victoryLine: "Great match! Grab the treasure chest over by the sea rock.",
    defeatLine: "Nice hustle! Come back anytime for a rematch.",
    postDefeatLine: "The lighthouse beacon went dark earlier today. I bet the Stray Crown is behind it!",
    team: [{ speciesId: "pebblit", level: 17 }],
    rewardCoins: 95,
  },
  {
    id: "tr_r2_rival2",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_causeway",
    role: "rival",
    displayName: { boy: "Flint", girl: "Briar" },
    title: "Rival Explorer",
    visualKind: { boy: "rival_flint", girl: "rival_briar" },
    portraitId: { boy: "rival_flint", girl: "rival_briar" },
    x: 32,
    z: 6,
    yaw: -Math.PI * 0.5,
    lineOfSightRadius: 6.2,
    grantsFlag: "rival_r2_done",
    introLine: "Wait, you already crossed the Way Arch? I did NOT need help with those Stray Crown scouts in the tidecave, by the way! Battle me right now!",
    victoryLine: "Tch! Fine, you got stronger. Let us go kick those Stray Crown clowns out of Smuggler's Tidecave and get the Lighthouse Prism back!",
    defeatLine: "Aha! Still ahead of you! Heal up and meet me back on the causeway.",
    postDefeatLine: "Smuggler's Tidecave is right down the southern path. Go show Lieutenant Trix who runs this coast!",
    team: [
      { speciesId: "voltkit", level: 18 },
      { speciesId: "emberfox", level: 18 },
    ],
    rewardCoins: 135,
  },
  {
    id: "tr_r2_grunt2",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_tidecave",
    role: "villain_grunt",
    displayName: "Stray Crown Sailor",
    title: "Stray Crown",
    visualKind: "stray_grunt",
    portraitId: "stray_duo",
    x: 41,
    z: 22,
    yaw: -0.7,
    blocksGateId: "gate_r2_cave",
    lineOfSightRadius: 5.5,
    introLine: "Private sea cave! Lieutenant Trix said no Institute explorers allowed near our skiff!",
    victoryLine: "Ack! Lieutenant Trix, we have company!",
    defeatLine: "Back to the boardwalk with you, landlubber!",
    postDefeatLine: "Trix is right inside the cave with the Lighthouse Prism.",
    team: [
      { speciesId: "pebblit", level: 18 },
      { speciesId: "puffowl", level: 19 },
    ],
    rewardCoins: 95,
  },
  {
    id: "tr_r2_trix",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_tidecave",
    role: "villain_boss",
    displayName: "Lieutenant Trix",
    title: "Stray Crown Lieutenant",
    visualKind: "stray_trix",
    portraitId: "stray_duo",
    x: 52,
    z: 30,
    yaw: -0.9,
    grantsFlag: "r2_prism_recovered",
    introLine: "Aha, our favorite little shadow! We borrowed Captain Mara's Lighthouse Prism so we could inspect the reef in peace. En garde!",
    victoryLine: "Fine, keep the shiny Prism! Our next move in Whispering Canopy is ten times grander anyway. Trix, out!",
    defeatLine: "Everything is totally going according to plan! Catch your breath and try again.",
    postDefeatLine: "Take the Lighthouse Prism north to Captain Mara's Leaning Lighthouse!",
    team: [
      { speciesId: "voltkit", level: 19 },
      { speciesId: "dewshell", level: 20 },
    ],
    rewardCoins: 165,
  },
  {
    id: "tr_r2_nadia",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_sanctum",
    role: "gatekeeper",
    displayName: "Lookout Nadia",
    title: "Lighthouse Keeper",
    visualKind: "sailor",
    x: 44,
    z: -12,
    yaw: 0.2,
    blocksGateId: "gate_r2_nadia",
    requiresFlag: "r2_prism_recovered",
    lineOfSightRadius: 5.5,
    introLine: "You brought back the Lighthouse Prism! One quick check before you climb up to Captain Mara's deck!",
    victoryLine: "Fantastic! Light both crystal mirror pedestals inside to rotate the beacon and face Captain Mara.",
    defeatLine: "Keep at it! Your team is almost ready for Captain Mara.",
    postDefeatLine: "Activate both crystal mirrors around the Leaning Lighthouse plaza to awaken the beacon!",
    team: [
      { speciesId: "dewshell", level: 20 },
      { speciesId: "puffowl", level: 20 },
    ],
    rewardCoins: 115,
  },
  {
    id: "tr_r2_penn",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_sanctum",
    role: "sanctum_apprentice",
    displayName: "Deckhand Penn",
    title: "Lighthouse Apprentice",
    visualKind: "sailor",
    x: 49,
    z: -38,
    yaw: 0.3,
    introLine: "All hands on deck! Let us see if your squad stays afloat in the Leaning Lighthouse!",
    victoryLine: "Aye, sharp battling! Align both crystal mirrors to light Captain Mara's beacon.",
    defeatLine: "Rough seas! Patch up at Saltpray Post and climb back up.",
    postDefeatLine: "Captain Mara hits fast with Tide Surge. Stay nimble!",
    team: [{ speciesId: "dewshell", level: 21 }],
    rewardCoins: 105,
  },
  {
    id: "tr_r2_cora",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_sanctum",
    role: "sanctum_apprentice",
    displayName: "Navigator Cora",
    title: "Lighthouse Apprentice",
    visualKind: "sailor",
    x: 59,
    z: -38,
    yaw: -0.3,
    introLine: "Every navigator reads the wind and waves. Let us test your bearings!",
    victoryLine: "Brilliant course! Captain Mara is ready for you on the lantern deck.",
    defeatLine: "Chart a new course and come right back!",
    postDefeatLine: "Captain Mara is going to love battling your team!",
    team: [
      { speciesId: "dewshell", level: 21 },
      { speciesId: "voltkit", level: 21 },
    ],
    rewardCoins: 115,
  },
  {
    id: "tr_r2_mara",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_sanctum",
    role: "warden",
    displayName: "Captain Mara",
    title: "Driftglass Sanctum Warden",
    visualKind: "warden_mara",
    portraitId: "warden_mara",
    x: 54,
    z: -47,
    yaw: 0,
    requiresPuzzleFlags: ["mirror_r2_1", "mirror_r2_2"],
    grantsFlag: "town_upgrade_ferry_pier",
    introLine: "Hahaha! Thanks for rescuing my Lighthouse Prism, explorer! Now let us see if your Wildlings can ride the high tide!",
    victoryLine: "Thunder and tidepools, what a battle! Take the Tidecrest Badge and the Canopy Way Key. Beacon Town is building a brand new Ferry Pier in your honor!",
    defeatLine: "Hahaha, great spirit! Dry off at Saltpray Post and challenge my deck again!",
    postDefeatLine: "With two Badges shining, the Canopy Way Arch is lit and waiting for the next chapter of your journey!",
    team: [
      { speciesId: "dewshell", level: 22 },
      { speciesId: "puffowl", level: 23 },
      { speciesId: "voltkit", level: 24 },
    ],
    rewardCoins: 300,
    rewardBadgeId: "badge_tidecrest",
  },
];

export interface FriendlyNpcDef {
  id: string;
  zoneId: PlayableZoneId;
  name: string;
  title: string;
  visualKind: NpcVisualKind;
  portraitId?: NpcPortraitId;
  x: number;
  z: number;
  yaw: number;
  role: "mentor" | "merchant" | "quest_giver";
  questId?: string;
}

export const FRIENDLY_NPCS: FriendlyNpcDef[] = [
  {
    id: "prof_ares",
    zoneId: "r1_sunmeadow",
    name: "Professor Ares",
    title: "Lead Field Researcher",
    visualKind: "prof_ares",
    portraitId: "prof_ares",
    x: -12,
    z: -43,
    yaw: 0.45,
    role: "mentor",
    questId: "q_atlas_1",
  },
  {
    id: "merchant_pippa_town",
    zoneId: "r1_sunmeadow",
    name: "Merchant Pippa",
    title: "Beacon Town Supply Post",
    visualKind: "merchant_pippa",
    portraitId: "merchant_pippa",
    x: 13,
    z: -42,
    yaw: -0.5,
    role: "merchant",
    questId: "q_pippa_satchel",
  },
  {
    id: "camp_cook",
    zoneId: "r1_sunmeadow",
    name: "Camp Cook Bramwell",
    title: "Beacon Town Campfire",
    visualKind: "villager",
    x: 8,
    z: -35,
    yaw: -0.35,
    role: "quest_giver",
    questId: "q_sunberries",
  },
  {
    id: "miller_hale",
    zoneId: "r1_sunmeadow",
    name: "Old Miller Hale",
    title: "Windmill Keeper",
    visualKind: "villager",
    x: 154,
    z: 84,
    yaw: -0.8,
    role: "quest_giver",
    questId: "q_silent_windmill",
  },
  {
    id: "old_sal",
    zoneId: "r2_driftglass",
    name: "Ferryman Old Sal",
    title: "Saltpray Post",
    visualKind: "sailor",
    x: -36,
    z: -1,
    yaw: 0.5,
    role: "quest_giver",
    questId: "q_ferryman_hat",
  },
  {
    id: "merchant_pippa_coast",
    zoneId: "r2_driftglass",
    name: "Merchant Pippa",
    title: "Saltpray Supply Stand",
    visualKind: "merchant_pippa",
    portraitId: "merchant_pippa",
    x: -28,
    z: 13,
    yaw: -0.6,
    role: "merchant",
    questId: "q_seaglass_lanterns",
  },
];

export interface WorldCollectibleDef {
  id: string;
  itemId: string;
  label: string;
  zoneId: PlayableZoneId;
  x: number;
  z: number;
  colorHex: string;
  kind: "satchel" | "berry" | "hat" | "shard" | "bottle";
}

export const WORLD_COLLECTIBLES: WorldCollectibleDef[] = [
  {
    id: "col_pippa_satchel",
    itemId: "pippa_satchel",
    label: "Pippa's Red Satchel",
    zoneId: "r1_sunmeadow",
    x: -72,
    z: -1,
    colorHex: "#d94b3b",
    kind: "satchel",
  },
  {
    id: "col_sunberry_1",
    itemId: "sunberry",
    label: "Glowing Sunberry",
    zoneId: "r1_sunmeadow",
    x: 138,
    z: 12,
    colorHex: "#ffae34",
    kind: "berry",
  },
  {
    id: "col_sunberry_2",
    itemId: "sunberry",
    label: "Glowing Sunberry",
    zoneId: "r1_sunmeadow",
    x: 168,
    z: -4,
    colorHex: "#ffae34",
    kind: "berry",
  },
  {
    id: "col_sunberry_3",
    itemId: "sunberry",
    label: "Glowing Sunberry",
    zoneId: "r1_sunmeadow",
    x: 122,
    z: -16,
    colorHex: "#ffae34",
    kind: "berry",
  },
  {
    id: "col_sal_hat",
    itemId: "ferryman_hat",
    label: "Old Sal's Lucky Cap",
    zoneId: "r2_driftglass",
    x: 12,
    z: 26,
    colorHex: "#2d6ea3",
    kind: "hat",
  },
  {
    id: "col_shard_1",
    itemId: "driftglass_shard",
    label: "Driftglass Shard",
    zoneId: "r2_driftglass",
    x: -44,
    z: -14,
    colorHex: "#4ce6e0",
    kind: "shard",
  },
  {
    id: "col_shard_2",
    itemId: "driftglass_shard",
    label: "Driftglass Shard",
    zoneId: "r2_driftglass",
    x: -34,
    z: -24,
    colorHex: "#4ce6e0",
    kind: "shard",
  },
  {
    id: "col_shard_3",
    itemId: "driftglass_shard",
    label: "Driftglass Shard",
    zoneId: "r2_driftglass",
    x: -22,
    z: 22,
    colorHex: "#4ce6e0",
    kind: "shard",
  },
  {
    id: "col_shard_4",
    itemId: "driftglass_shard",
    label: "Driftglass Shard",
    zoneId: "r2_driftglass",
    x: -46,
    z: 24,
    colorHex: "#4ce6e0",
    kind: "shard",
  },
];

export interface SanctumSwitchDef {
  id: string;
  flagId: string;
  label: string;
  zoneId: PlayableZoneId;
  x: number;
  z: number;
  kind: "rune_plate" | "crystal_mirror";
}

export const SANCTUM_SWITCHES: SanctumSwitchDef[] = [
  {
    id: "sw_r1_1",
    flagId: "plate_r1_1",
    label: "West Mossy Rune Plate",
    zoneId: "r1_sunmeadow",
    x: 161,
    z: -54,
    kind: "rune_plate",
  },
  {
    id: "sw_r1_2",
    flagId: "plate_r1_2",
    label: "East Mossy Rune Plate",
    zoneId: "r1_sunmeadow",
    x: 183,
    z: -54,
    kind: "rune_plate",
  },
  {
    id: "sw_r2_1",
    flagId: "mirror_r2_1",
    label: "West Crystal Mirror",
    zoneId: "r2_driftglass",
    x: 45,
    z: -34,
    kind: "crystal_mirror",
  },
  {
    id: "sw_r2_2",
    flagId: "mirror_r2_2",
    label: "East Crystal Mirror",
    zoneId: "r2_driftglass",
    x: 63,
    z: -34,
    kind: "crystal_mirror",
  },
];

export interface GateBarrierDef {
  id: string;
  zoneId: PlayableZoneId;
  trainerId: string;
  x: number;
  z: number;
  width: number;
  yaw: number;
  label: string;
}

export const GATE_BARRIERS: GateBarrierDef[] = [
  {
    id: "gate_r1_milo",
    zoneId: "r1_sunmeadow",
    trainerId: "tr_r1_milo",
    x: 6,
    z: 84,
    width: 7,
    yaw: 0,
    label: "Birchlight Trail Gate",
  },
  {
    id: "gate_r1_owen",
    zoneId: "r1_sunmeadow",
    trainerId: "tr_r1_owen",
    x: 52,
    z: 142,
    width: 6.5,
    yaw: Math.PI * 0.5,
    label: "Pebblebrook Bridge Gate",
  },
  {
    id: "gate_r1_mill",
    zoneId: "r1_sunmeadow",
    trainerId: "tr_r1_grunt1",
    x: 138,
    z: 108,
    width: 6,
    yaw: Math.PI * 0.5,
    label: "Windmill Yard Barricade",
  },
  {
    id: "gate_r1_cole",
    zoneId: "r1_sunmeadow",
    trainerId: "tr_r1_cole",
    x: 158,
    z: -32,
    width: 6.5,
    yaw: 0.25,
    label: "Moss Courtyard Steps",
  },
  {
    id: "gate_r2_sammy",
    zoneId: "r2_driftglass",
    trainerId: "tr_r2_sammy",
    x: -10,
    z: 6,
    width: 6,
    yaw: Math.PI * 0.5,
    label: "Causeway Jetty Gate",
  },
  {
    id: "gate_r2_juno",
    zoneId: "r2_driftglass",
    trainerId: "tr_r2_juno",
    x: 16,
    z: 4,
    width: 6,
    yaw: Math.PI * 0.5,
    label: "Sea Stack Bridge Gate",
  },
  {
    id: "gate_r2_cave",
    zoneId: "r2_driftglass",
    trainerId: "tr_r2_grunt2",
    x: 45,
    z: 25,
    width: 6,
    yaw: 0.7,
    label: "Tidecave Rope Barricade",
  },
  {
    id: "gate_r2_nadia",
    zoneId: "r2_driftglass",
    trainerId: "tr_r2_nadia",
    x: 47,
    z: -16,
    width: 6,
    yaw: 0.2,
    label: "Lighthouse Stairs Gate",
  },
];

export type QuestType =
  | "main_story"
  | "sanctum_trial"
  | "town_request"
  | "field_atlas";

export interface QuestDef {
  id: string;
  type: QuestType;
  regionId: RegionId;
  title: string;
  description: string;
  giverNpcId: string;
  objective:
    | { kind: "defeat_trainer"; trainerId: string }
    | { kind: "earn_badge"; badgeId: BadgeId }
    | { kind: "collect_item"; itemId: string; count: number }
    | { kind: "flag"; flagId: string }
    | { kind: "atlas_count"; count: number };
  rewardCoins: number;
  rewardOrbs?: number;
  rewardBerries?: number;
  rewardTonics?: number;
}

export const WILDREACH_QUESTS: QuestDef[] = [
  {
    id: "q_main_sunleaf",
    type: "sanctum_trial",
    regionId: "r1_sunmeadow",
    title: "The Sunleaf Badge",
    description: "Cross Pebblebrook Bridge, step on both mossy rune plates in the Moss Courtyard, and defeat Warden Rowan.",
    giverNpcId: "prof_ares",
    objective: { kind: "earn_badge", badgeId: "badge_sunleaf" },
    rewardCoins: 120,
    rewardOrbs: 3,
  },
  {
    id: "q_main_old_mill",
    type: "main_story",
    regionId: "r1_sunmeadow",
    title: "Trouble at the Old Mill",
    description: "Head east of Pebblebrook Bridge and chase Bram and Trix out of the Old Windmill.",
    giverNpcId: "prof_ares",
    objective: { kind: "flag", flagId: "r1_mill_cleared" },
    rewardCoins: 80,
    rewardBerries: 2,
  },
  {
    id: "q_pippa_satchel",
    type: "town_request",
    regionId: "r1_sunmeadow",
    title: "Pippa's Lost Satchel",
    description: "Find Pippa's red satchel by the fallen mossy log in Birchlight Meadow and return it to Merchant Pippa.",
    giverNpcId: "merchant_pippa_town",
    objective: { kind: "collect_item", itemId: "pippa_satchel", count: 1 },
    rewardCoins: 60,
    rewardOrbs: 4,
  },
  {
    id: "q_sunberries",
    type: "town_request",
    regionId: "r1_sunmeadow",
    title: "Three Sunberries for the Camp",
    description: "Gather three glowing Sunberries growing on Sunstone Ridge for Camp Cook Bramwell.",
    giverNpcId: "camp_cook",
    objective: { kind: "collect_item", itemId: "sunberry", count: 3 },
    rewardCoins: 75,
    rewardBerries: 3,
  },
  {
    id: "q_silent_windmill",
    type: "town_request",
    regionId: "r1_sunmeadow",
    title: "The Silent Windmill",
    description: "Clear the Stray Crown from the Old Windmill and speak with Old Miller Hale to restart the sails.",
    giverNpcId: "miller_hale",
    objective: { kind: "flag", flagId: "r1_mill_cleared" },
    rewardCoins: 90,
    rewardTonics: 2,
  },
  {
    id: "q_atlas_1",
    type: "field_atlas",
    regionId: "beacon_town",
    title: "Atlas Check In",
    description: "Befriend five unique Wildlings in your Field Atlas and check in with Professor Ares.",
    giverNpcId: "prof_ares",
    objective: { kind: "atlas_count", count: 5 },
    rewardCoins: 150,
    rewardOrbs: 5,
    rewardBerries: 2,
  },
  {
    id: "q_main_prism",
    type: "main_story",
    regionId: "r2_driftglass",
    title: "The Tidecave Blockade",
    description: "Venture into Smuggler's Tidecave on Driftglass Coast and recover the Lighthouse Prism from Lieutenant Trix.",
    giverNpcId: "old_sal",
    objective: { kind: "flag", flagId: "r2_prism_recovered" },
    rewardCoins: 120,
    rewardOrbs: 3,
  },
  {
    id: "q_main_tidecrest",
    type: "sanctum_trial",
    regionId: "r2_driftglass",
    title: "The Tidecrest Badge",
    description: "Light both crystal mirror pedestals at the Leaning Lighthouse and defeat Captain Mara.",
    giverNpcId: "prof_ares",
    objective: { kind: "earn_badge", badgeId: "badge_tidecrest" },
    rewardCoins: 200,
    rewardOrbs: 4,
  },
  {
    id: "q_ferryman_hat",
    type: "town_request",
    regionId: "r2_driftglass",
    title: "The Ferryman's Hat",
    description: "Recover Old Sal's lucky cap blown onto the southern sea stack along the Causeway.",
    giverNpcId: "old_sal",
    objective: { kind: "collect_item", itemId: "ferryman_hat", count: 1 },
    rewardCoins: 90,
    rewardTonics: 2,
  },
  {
    id: "q_seaglass_lanterns",
    type: "town_request",
    regionId: "r2_driftglass",
    title: "Sea Glass Lanterns",
    description: "Collect four gleaming driftglass shards around Shellwind Cove to brighten Saltpray Post.",
    giverNpcId: "merchant_pippa_coast",
    objective: { kind: "collect_item", itemId: "driftglass_shard", count: 4 },
    rewardCoins: 110,
    rewardOrbs: 4,
  },
];

export interface DailyVillagerQuestDef {
  /** Matches server `/state` daily quest key */
  questKey: "solve_10" | "streak_5" | "speed_8" | "topic_explorer";
  title: string;
  giverNpcIds: string[];
  giverName: string;
  pitchLine: string;
  completeLine: string;
  rewardCoins: number;
  rewardOrbs?: number;
  rewardBerries?: number;
  rewardTonics?: number;
}

export const DAILY_VILLAGER_QUESTS: DailyVillagerQuestDef[] = [
  {
    questKey: "solve_10",
    title: "Campfire Warmup",
    giverNpcIds: ["camp_cook"],
    giverName: "Camp Cook Bramwell",
    pitchLine:
      "Nothing warms up Beacon Town like sharp math! Solve 20 math challenges today and I will pack your satchel with Coins and XP Berries.",
    completeLine:
      "Twenty crisp solves in one day! You earned a hearty campfire bonus for your Wildlings!",
    rewardCoins: 45,
    rewardBerries: 2,
  },
  {
    questKey: "streak_5",
    title: "Surveyor's Streak",
    giverNpcIds: ["prof_ares"],
    giverName: "Professor Ares",
    pitchLine:
      "Steady focus makes every partner stronger! Reach a 10-answer streak today and report back to Survey Hall for a Field Bonus.",
    completeLine:
      "A 10-answer streak! Remarkable focus, Explorer. Take these Coins and Capture Orbs for the trail!",
    rewardCoins: 50,
    rewardOrbs: 3,
  },
  {
    questKey: "speed_8",
    title: "Quick-Cart Delivery",
    giverNpcIds: ["merchant_pippa_town", "merchant_pippa_coast"],
    giverName: "Merchant Pippa",
    pitchLine:
      "Quick thinking keeps my supply cart rolling! Answer 5 math challenges in under 20 seconds today and I will treat you to a fresh Meadow Tonic!",
    completeLine:
      "Lightning fast! Here is your Quick-Cart reward from my finest shelf!",
    rewardCoins: 40,
    rewardTonics: 1,
    rewardOrbs: 1,
  },
  {
    questKey: "topic_explorer",
    title: "Four-Trail Sampler",
    giverNpcIds: ["miller_hale", "old_sal", "camp_cook"],
    giverName: "Old Miller Hale",
    pitchLine:
      "Curious explorers try every wind that blows! Practice 4 different math topics today and stop by for a special frontier reward.",
    completeLine:
      "Four whole topics in a single day! You have the spirit of a true Frontier Explorer!",
    rewardCoins: 55,
    rewardOrbs: 2,
    rewardBerries: 1,
  },
];

export function dailyQuestClaimId(day: string, questKey: string): string {
  return `daily:${day}:${questKey}`;
}

export interface ShopItemDef {
  id: "orb_pack" | "tonic" | "xp_berry";
  name: string;
  description: string;
  priceCoins: number;
  orbs?: number;
  tonics?: number;
  berries?: number;
}

export const PIPPA_SHOP_ITEMS: ShopItemDef[] = [
  {
    id: "orb_pack",
    name: "Capture Orb",
    description: "A shimmering frontier orb for befriending wild Wildlings.",
    priceCoins: 35,
    orbs: 1,
  },
  {
    id: "tonic",
    name: "Meadow Tonic",
    description: "Restores full HP to any Wildling in your party.",
    priceCoins: 30,
    tonics: 1,
  },
  {
    id: "xp_berry",
    name: "XP Berry",
    description: "A sweet golden berry that gives 22 XP to any Wildling.",
    priceCoins: 45,
    berries: 1,
  },
];

export function isRegionUnlocked(
  regionId: RegionId,
  badges: string[],
): boolean {
  const pod = REGION_PODS[regionId];
  if (!pod) return false;
  if (pod.requiresAllFiveBadges) {
    return BADGE_ORDER.every((b) => badges.includes(b));
  }
  if (!pod.unlockRequiresBadgeId) return true;
  return badges.includes(pod.unlockRequiresBadgeId);
}

export function getActiveObjectiveSummary(state: {
  starterChosen?: boolean;
  badges: string[];
  defeatedTrainers: string[];
  storyFlags: string[];
  currentZoneId: PlayableZoneId;
}): { title: string; detail: string } {
  if (state.starterChosen === false) {
    return {
      title: "Meet Professor Ares",
      detail: "Walk to Survey Hall in Beacon Town to receive your first Wildling",
    };
  }
  const has = (id: string) => state.defeatedTrainers.includes(id);
  const flag = (id: string) => state.storyFlags.includes(id);
  const badge = (id: BadgeId) => state.badges.includes(id);

  if (!badge("badge_sunleaf")) {
    if (!has("tr_r1_milo")) {
      return { title: "Explore Sunmeadow Valley", detail: "Head south from Beacon Town and meet Scout Milo" };
    }
    if (!has("tr_r1_owen")) {
      return { title: "Cross Pebblebrook Creek", detail: "Challenge Bridgekeeper Owen at Pebblebrook Bridge" };
    }
    if (!flag("r1_mill_cleared")) {
      return { title: "Trouble at the Old Mill", detail: "Chase Bram and Trix out of the Old Windmill to the east" };
    }
    if (!has("tr_r1_cole")) {
      return { title: "Climb Sunstone Ridge", detail: "Head north to the Moss Courtyard steps and face Ranger Cole" };
    }
    if (!flag("plate_r1_1") || !flag("plate_r1_2")) {
      return { title: "The Moss Courtyard", detail: "Step on both glowing mossy rune plates to reach Warden Rowan" };
    }
    return { title: "Challenge Warden Rowan", detail: "Defeat Warden Rowan on the Moss Courtyard dais for the Sunleaf Badge" };
  }

  if (state.currentZoneId === "r1_sunmeadow" && !badge("badge_tidecrest")) {
    return { title: "Journey to Driftglass Coast", detail: "Activate the Coastline Way Arch east of the Moss Courtyard" };
  }

  if (!badge("badge_tidecrest")) {
    if (!has("tr_r2_sammy")) {
      return { title: "Saltpray Post", detail: "Challenge Fisher Kid Sammy on the boardwalk jetty" };
    }
    if (!has("tr_r2_juno")) {
      return { title: "Sea Stack Causeway", detail: "Battle Sailor Scout Juno across the causeway bridges" };
    }
    if (!flag("r2_prism_recovered")) {
      return { title: "The Tidecave Blockade", detail: "Defeat Lieutenant Trix in Smuggler's Tidecave for the Lighthouse Prism" };
    }
    if (!has("tr_r2_nadia")) {
      return { title: "The Leaning Lighthouse", detail: "Bring the Prism north to Lookout Nadia at Lighthouse Point" };
    }
    if (!flag("mirror_r2_1") || !flag("mirror_r2_2")) {
      return { title: "Align the Lighthouse", detail: "Activate both crystal mirror pedestals to face Captain Mara" };
    }
    return { title: "Challenge Captain Mara", detail: "Defeat Captain Mara on the Lighthouse deck for the Tidecrest Badge" };
  }

  return { title: "Two Frontier Badges Earned!", detail: "Explore both regions, complete side quests, and grow your Wildling team" };
}
