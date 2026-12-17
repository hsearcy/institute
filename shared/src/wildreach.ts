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
  | "stray_grunt"
  | "stray_trix"
  | "merchant_pippa"
  | "camp_cook"
  | "miller_hale"
  | "old_sal"
  | "scout_milo"
  | "forager_nia"
  | "bridgekeeper_owen"
  | "hiker_tessa"
  | "ranger_cole"
  | "apprentice_fern"
  | "apprentice_jasper"
  | "fisher_sammy"
  | "beachcomber_leo"
  | "sailor_juno"
  | "watcher_eli"
  | "lookout_nadia"
  | "deckhand_penn"
  | "navigator_cora";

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

export function remainingApprentices(leaderId: string, defeated: readonly string[]): TrainerDef[] {
  const leader = TRAINERS.find(t => t.id === leaderId);
  if (leader?.role !== "warden" || defeated.includes(leaderId)) return [];
  return TRAINERS.filter(t => t.role === "sanctum_apprentice" && t.zoneId === leader.zoneId &&
    t.subAreaId === leader.subAreaId && !defeated.includes(t.id));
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
    portraitId: "scout_milo",
    x: 6,
    z: 76,
    yaw: Math.PI,
    blocksGateId: "gate_r1_milo",
    lineOfSightRadius: 5.5,
    introLine: "Hold it, rookie! Professor Ares posted me here to test anyone heading down to Pebblebrook Creek. Let us see what you have got!",
    victoryLine: "Whoa, your Wildling hits hard! You passed. The valley road is yours.",
    defeatLine: "Not ready yet! Patch up at the Beacon Town campfire and come back stronger.",
    postDefeatLine: "Bridgekeeper Owen holds Pebblebrook Bridge down south. He does not go easy on anybody.",
    team: [
      { speciesId: "pipwool", level: 4 },
      { speciesId: "puffowl", level: 5 },
    ],
    rewardCoins: 50,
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
    portraitId: "forager_nia",
    x: -82,
    z: 62,
    yaw: 0.7,
    introLine: "You found my hidden overlook in the birch trees! Nobody gets past me to that chest without a real Wildling battle.",
    victoryLine: "Sharp tactics! You earned whatever is inside that chest by the ferns.",
    defeatLine: "Too fast for you! Heal up at camp and challenge me again when you are ready.",
    postDefeatLine: "Saw Pippa's red satchel over by the fallen mossy log earlier. A wild Twigkin spooked her right off the trail.",
    team: [
      { speciesId: "cheeknut", level: 6 },
      { speciesId: "twigkin", level: 7 },
    ],
    rewardCoins: 60,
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
    portraitId: "bridgekeeper_owen",
    x: 44,
    z: 142,
    yaw: -Math.PI * 0.5,
    blocksGateId: "gate_r1_owen",
    lineOfSightRadius: 5.5,
    introLine: "Nobody crosses Pebblebrook Bridge without proving their squad can hold the line!",
    victoryLine: "Now that is a real trainer! The stone bridge is wide open.",
    defeatLine: "Almost broke my defense! Level up in Birchlight Meadow and come back for another shot.",
    postDefeatLine: "Your rival blew past this bridge a minute ago, claiming nobody in Beacon Town could keep up.",
    team: [
      { speciesId: "burrpup", level: 7 },
      { speciesId: "dewshell", level: 8 },
      { speciesId: "twigkin", level: 9 },
    ],
    rewardCoins: 85,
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
    x: 74,
    z: 142,
    yaw: -Math.PI * 0.5,
    lineOfSightRadius: 12,
    grantsFlag: "rival_r1_done",
    introLine: "Took you long enough! I crushed Bridgekeeper Owen ten minutes ago. Those Stray Crown raiders are messing with the Old Windmill, so let me warm up on your rookie squad first!",
    victoryLine: "Tch! Lucky hit, nothing more! Enjoy your win while it lasts. I am still reaching the hidden northern ridge ruins before you!",
    defeatLine: "Hah! Not even close! Heal up at camp and train a real team before you chase me again.",
    postDefeatLine: "The Old Windmill is east up the hill. Clear out those Stray Crown raiders if you can handle them. I am already racing straight for the northern cliffs.",
    team: [
      { speciesId: "voltkit", level: 9 },
      { speciesId: "gritclaw", level: 10 },
      { speciesId: "puffowl", level: 10 },
    ],
    rewardCoins: 105,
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
    portraitId: "stray_grunt",
    x: 132,
    z: 110,
    yaw: -Math.PI * 0.65,
    blocksGateId: "gate_r1_mill",
    lineOfSightRadius: 5.5,
    introLine: "Back off, Institute rookie! The Stray Crown locked down the Old Windmill, and nobody crosses this barricade!",
    victoryLine: "Gah! Lieutenants Bram and Trix, we have an intruder breaking through!",
    defeatLine: "Heh! Stay out of Stray Crown territory if you know what is good for you!",
    postDefeatLine: "Alright, alright, go ahead! Bram and Trix are right up by the mill door, and they will crush you.",
    team: [
      { speciesId: "nappaw", level: 10 },
      { speciesId: "pebblit", level: 11 },
    ],
    rewardCoins: 75,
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
    introLine: "Bram and Trix of the Stray Crown! Captain Rook wants this glowing Sunstone Key, and no fresh Institute rookie is stopping us!",
    victoryLine: "Tch! Fall back, Bram! Drop the Sunstone Key for now. Next target is Driftglass Coast, and next time we will not hold back!",
    defeatLine: "Hah! The Stray Crown always takes the prize! Come back once your squad recovers if you want another beating.",
    postDefeatLine: "Do not celebrate yet, rookie. Whatever guards the ancient ruins up on Sunstone Ridge will show you real power.",
    team: [
      { speciesId: "voltkit", level: 11 },
      { speciesId: "galeblade", level: 12 },
      { speciesId: "pebblit", level: 12 },
    ],
    rewardCoins: 140,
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
    portraitId: "hiker_tessa",
    x: 124,
    z: 30,
    yaw: 0.4,
    introLine: "Tough climb up Sunstone Ridge! Let us test our teams on the overlook before you push toward the ancient ruins up north.",
    victoryLine: "Strong match! Keep an eye out for three glowing Sunberries along the ridge ledges.",
    defeatLine: "My ridge squad held firm! Patch up your team and climb back up for a rematch.",
    postDefeatLine: "Ranger Cole guards the stone steps further north. Bring your best team if you want to see what waits up there.",
    team: [
      { speciesId: "brimhorn", level: 12 },
      { speciesId: "mallowbun", level: 13 },
      { speciesId: "screechwing", level: 14 },
    ],
    rewardCoins: 95,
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
    portraitId: "ranger_cole",
    x: 152,
    z: -26,
    yaw: 0.2,
    blocksGateId: "gate_r1_cole",
    lineOfSightRadius: 5.5,
    introLine: "The Moss Courtyard lies right ahead. Prove your squad can stand up to Sanctum level pressure!",
    victoryLine: "Solid battle! Defeat both Sanctum Apprentices and step onto both mossy rune plates inside to face Warden Rowan.",
    defeatLine: "Close fight! Train up on the ridge and challenge me again.",
    postDefeatLine: "Defeat Apprentice Fern and Apprentice Jasper and step on both mossy rune plates to earn Warden Rowan's trial.",
    team: [
      { speciesId: "brambloon", level: 14 },
      { speciesId: "twigkin", level: 14 },
      { speciesId: "emberfox", level: 15 },
    ],
    rewardCoins: 110,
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
    portraitId: "apprentice_fern",
    x: 164,
    z: -56,
    yaw: 0.3,
    introLine: "Welcome to the Moss Courtyard! Warden Rowan expects every challenger to get past us first.",
    victoryLine: "Sharp command! Activate both mossy rune plates to unlock the central dais.",
    defeatLine: "Not quite Sanctum ready yet! Heal up and step back in when you are stronger.",
    postDefeatLine: "Fire and Flying moves tear straight through Grass Wildlings in here.",
    team: [
      { speciesId: "cheeknut", level: 14 },
      { speciesId: "brambloon", level: 15 },
      { speciesId: "thornkin", level: 16 },
    ],
    rewardCoins: 115,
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
    portraitId: "apprentice_jasper",
    x: 180,
    z: -56,
    yaw: -0.3,
    introLine: "Think your team can break through the Moss Courtyard's defense? Show me!",
    victoryLine: "Well fought! Warden Rowan is waiting on the dais right ahead.",
    defeatLine: "Keep training, explorer! You are getting sharper every battle.",
    postDefeatLine: "Warden Rowan's Grass squad is tough and disciplined. Stay focused.",
    team: [
      { speciesId: "ramblewool", level: 15 },
      { speciesId: "screechwing", level: 16 },
      { speciesId: "briarstag", level: 16 },
    ],
    rewardCoins: 120,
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
    introLine: "Welcome to the Moss Courtyard, challenger. Strong roots weather every storm. Show me the full strength of your squad!",
    victoryLine: "Well earned! Take the Sunleaf Badge and the Tideglass Way Key. Carry them east to the Coastline Way Arch and break the Veil to Driftglass Coast!",
    defeatLine: "A fierce try! Rest by the campfire, train your Wildlings harder, and challenge my dais again.",
    postDefeatLine: "Your Sunleaf Badge marks you as a true challenger. The Coastline Way Arch east of here opens straight onto Driftglass Coast.",
    team: [
      { speciesId: "brambloon", level: 16 },
      { speciesId: "thornkin", level: 17 },
      { speciesId: "galeblade", level: 17 },
      { speciesId: "briarstag", level: 19 },
    ],
    rewardCoins: 260,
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
    portraitId: "fisher_sammy",
    x: -14,
    z: 6,
    yaw: -Math.PI * 0.5,
    blocksGateId: "gate_r2_sammy",
    lineOfSightRadius: 5.5,
    introLine: "Hey! My squad owns these tidepools. Beat me if you want passage onto the Sea Stack Causeway!",
    victoryLine: "Wiped out! Guess that Sunleaf Badge is the real deal. The causeway is yours!",
    defeatLine: "Reeled you right in! Heal at Saltpray Post and come back for a rematch.",
    postDefeatLine: "Watch your step out ahead. Sailor Scout Juno locks down the middle bridge.",
    team: [
      { speciesId: "dewshell", level: 18 },
      { speciesId: "pipwool", level: 18 },
      { speciesId: "screechwing", level: 19 },
    ],
    rewardCoins: 120,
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
    portraitId: "beachcomber_leo",
    x: -26,
    z: -24,
    yaw: 0.4,
    introLine: "Captain Mara is the toughest Warden on the coast! Let us clash under the sea glass arch!",
    victoryLine: "Clean win! Check the tidepools around Shellwind Cove for gleaming driftglass shards.",
    defeatLine: "My tidepool squad held the line! Heal up at Saltpray Post anytime.",
    postDefeatLine: "Electric and Grass moves wreck Water Wildlings out here!",
    team: [
      { speciesId: "mallowbun", level: 19 },
      { speciesId: "dewshell", level: 20 },
      { speciesId: "velvetail", level: 20 },
    ],
    rewardCoins: 115,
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
    portraitId: "sailor_juno",
    x: 12,
    z: 4,
    yaw: -Math.PI * 0.5,
    blocksGateId: "gate_r2_juno",
    lineOfSightRadius: 5.5,
    introLine: "Hold steady, challenger! Prove your team can survive the windswept causeway!",
    victoryLine: "Rock solid! Your rival is waiting just ahead at the overlook, fired up for a fight.",
    defeatLine: "The squall took that round! Regroup at Saltpray Post and come back swinging.",
    postDefeatLine: "Smuggler's Tidecave is south of the overlook. Stray Crown raiders were spotted slipping down there.",
    team: [
      { speciesId: "tideback", level: 20 },
      { speciesId: "voltkit", level: 21 },
      { speciesId: "screechwing", level: 21 },
    ],
    rewardCoins: 135,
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
    portraitId: "watcher_eli",
    x: 22,
    z: -16,
    yaw: 0.5,
    introLine: "You can see the Leaning Lighthouse straight across the surf from this cliff! Ready for a real battle?",
    victoryLine: "Tough squad! Grab the treasure chest over by the sea rock.",
    defeatLine: "Good grit! Patch up and come back whenever you want a rematch.",
    postDefeatLine: "The lighthouse beacon went dark earlier today. Bet anything the Stray Crown is behind it.",
    team: [
      { speciesId: "pebblit", level: 21 },
      { speciesId: "grumbear", level: 22 },
      { speciesId: "brimhorn", level: 22 },
    ],
    rewardCoins: 130,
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
    lineOfSightRadius: 12,
    grantsFlag: "rival_r2_done",
    introLine: "Wait, you already broke through the Coastline Way Arch? Do not get smug! I do NOT need your help clearing the Stray Crown out of Smuggler's Tidecave. Battle me right now!",
    victoryLine: "Gah! Fine, you actually got stronger. Go grab the Lighthouse Prism then, because I am still beating Captain Mara to the Tidecrest Badge before you!",
    defeatLine: "Hah! Back on top where I belong! Heal up at Saltpray Post if you want to try catching up again.",
    postDefeatLine: "Smuggler's Tidecave is straight down the southern path. Take out Lieutenant Trix and do not slow me down!",
    team: [
      { speciesId: "voltkit", level: 22 },
      { speciesId: "flarefang", level: 23 },
      { speciesId: "trailbound", level: 23 },
      { speciesId: "gritclaw", level: 24 },
    ],
    rewardCoins: 175,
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
    portraitId: "stray_grunt",
    x: 41,
    z: 22,
    yaw: -0.7,
    blocksGateId: "gate_r2_cave",
    lineOfSightRadius: 5.5,
    introLine: "Stay back, Institute scout! Smuggler's Tidecave belongs to the Stray Crown, and Lieutenant Trix ordered us to crush anyone coming near our skiff!",
    victoryLine: "Ack! Lieutenant Trix, an Institute challenger just tore through the blockade!",
    defeatLine: "Back to the boardwalk with you! Nobody breaks a Stray Crown blockade!",
    postDefeatLine: "Trix is right inside the cave guarding the Lighthouse Prism. Good luck getting past her.",
    team: [
      { speciesId: "pebblit", level: 22 },
      { speciesId: "gritclaw", level: 23 },
      { speciesId: "screechwing", level: 23 },
    ],
    rewardCoins: 125,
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
    portraitId: "stray_trix",
    x: 52,
    z: 30,
    yaw: -0.9,
    grantsFlag: "r2_prism_recovered",
    introLine: "Well, well! The rookie from the windmill followed us all the way to Driftglass Coast! We seized Captain Mara's Lighthouse Prism so Captain Rook reaches the next Way Arch first. Now stay out of our way!",
    victoryLine: "Tch! Keep the Prism! Our operation in Whispering Canopy is already underway, and Captain Rook will not be so forgiving. Trix, out!",
    defeatLine: "Outclassed! Regroup at Saltpray Post if you dare come back for round two.",
    postDefeatLine: "Take the Lighthouse Prism north to Captain Mara's Leaning Lighthouse. You have not seen the last of the Stray Crown.",
    team: [
      { speciesId: "voltkit", level: 24 },
      { speciesId: "galeblade", level: 24 },
      { speciesId: "tideback", level: 25 },
      { speciesId: "velvetail", level: 25 },
    ],
    rewardCoins: 210,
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
    portraitId: "lookout_nadia",
    x: 44,
    z: -12,
    yaw: 0.2,
    blocksGateId: "gate_r2_nadia",
    requiresFlag: "r2_prism_recovered",
    lineOfSightRadius: 5.5,
    introLine: "You wrestled the Lighthouse Prism back from the Stray Crown! Pass my test and I will open the climb to Captain Mara's deck!",
    victoryLine: "Sharp battle! Defeat both Lighthouse Apprentices and align both crystal mirror pedestals to face Captain Mara.",
    defeatLine: "Close! Train up a bit more and challenge me again.",
    postDefeatLine: "Defeat Deckhand Penn and Navigator Cora and activate both crystal mirrors to awaken the beacon!",
    team: [
      { speciesId: "tideback", level: 25 },
      { speciesId: "screechwing", level: 26 },
      { speciesId: "ramblewool", level: 26 },
    ],
    rewardCoins: 145,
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
    portraitId: "deckhand_penn",
    x: 49,
    z: -38,
    yaw: 0.3,
    introLine: "All hands on deck! Let us see if your squad stays standing inside the Leaning Lighthouse!",
    victoryLine: "Aye, fierce battling! Align both crystal mirrors to light Captain Mara's beacon.",
    defeatLine: "Rough seas! Regroup at Saltpray Post and climb back up.",
    postDefeatLine: "Captain Mara hits fast and hard with Tide Surge. Stay sharp!",
    team: [
      { speciesId: "dewshell", level: 25 },
      { speciesId: "grumbear", level: 26 },
      { speciesId: "tideback", level: 27 },
    ],
    rewardCoins: 145,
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
    portraitId: "navigator_cora",
    x: 59,
    z: -38,
    yaw: -0.3,
    introLine: "Every navigator reads the storm before it strikes. Let us test your team's nerve!",
    victoryLine: "Clean victory! Captain Mara is waiting for you on the lantern deck.",
    defeatLine: "Chart a sharper strategy and come right back!",
    postDefeatLine: "Captain Mara does not hold back. Bring Electric or Grass moves!",
    team: [
      { speciesId: "voltkit", level: 26 },
      { speciesId: "velvetail", level: 27 },
      { speciesId: "tideback", level: 28 },
    ],
    rewardCoins: 155,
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
    introLine: "Hahaha! You tore my Lighthouse Prism straight out of Stray Crown hands! Now let us see if your Wildlings can weather a true five-strong high tide!",
    victoryLine: "Thunder and tidepools, what a clash! Take the Tidecrest Badge and the Canopy Way Key. Beacon Town is raising a brand new Ferry Pier in your honor!",
    defeatLine: "Hahaha, fierce grit! Regroup at Saltpray Post and challenge my deck again!",
    postDefeatLine: "With two Badges blazing, the Canopy Way Arch is awake and waiting for your next expedition!",
    team: [
      { speciesId: "tideback", level: 27 },
      { speciesId: "screechwing", level: 28 },
      { speciesId: "voltkit", level: 28 },
      { speciesId: "craghorn", level: 29 },
      { speciesId: "abysshell", level: 31 },
    ],
    rewardCoins: 380,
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
    portraitId: "camp_cook",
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
    portraitId: "miller_hale",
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
    portraitId: "old_sal",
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
    id: "col_sunstone_1",
    itemId: "sunstone_shard",
    label: "Sunstone Relic Shard",
    zoneId: "r1_sunmeadow",
    x: -88,
    z: 28,
    colorHex: "#f5c542",
    kind: "shard",
  },
  {
    id: "col_sunstone_2",
    itemId: "sunstone_shard",
    label: "Sunstone Relic Shard",
    zoneId: "r1_sunmeadow",
    x: 18,
    z: 174,
    colorHex: "#f5c542",
    kind: "shard",
  },
  {
    id: "col_sunstone_3",
    itemId: "sunstone_shard",
    label: "Sunstone Relic Shard",
    zoneId: "r1_sunmeadow",
    x: 178,
    z: 72,
    colorHex: "#f5c542",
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
  {
    id: "col_bottle_1",
    itemId: "message_bottle",
    label: "Drifting Message Bottle",
    zoneId: "r2_driftglass",
    x: -42,
    z: -16,
    colorHex: "#69e0c8",
    kind: "bottle",
  },
  {
    id: "col_bottle_2",
    itemId: "message_bottle",
    label: "Drifting Message Bottle",
    zoneId: "r2_driftglass",
    x: 22,
    z: -10,
    colorHex: "#69e0c8",
    kind: "bottle",
  },
  {
    id: "col_bottle_3",
    itemId: "message_bottle",
    label: "Drifting Message Bottle",
    zoneId: "r2_driftglass",
    x: 50,
    z: 22,
    colorHex: "#69e0c8",
    kind: "bottle",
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
    | { kind: "atlas_count"; count: number }
    | { kind: "region_trainers"; regionId: RegionId };
  rewardCoins: number;
  rewardOrbs?: number;
  rewardBerries?: number;
  rewardTonics?: number;
}

export interface NpcTurnInInfo {
  npcId: string;
  npcName: string;
  location: string;
  shortLocation: string;
  portraitId?: NpcPortraitId;
  zoneId: PlayableZoneId;
  regionId: RegionId;
}

export function getNpcTurnInInfo(npcId: string): NpcTurnInInfo {
  const friendly = FRIENDLY_NPCS.find((n) => n.id === npcId);
  if (npcId === "prof_ares") {
    return {
      npcId,
      npcName: "Professor Ares",
      location: "Survey Hall in Beacon Town",
      shortLocation: "Beacon Town",
      portraitId: "prof_ares",
      zoneId: "r1_sunmeadow",
      regionId: "beacon_town",
    };
  }
  if (npcId === "merchant_pippa_town") {
    return {
      npcId,
      npcName: "Merchant Pippa",
      location: "Beacon Town Supply Post",
      shortLocation: "Beacon Town",
      portraitId: "merchant_pippa",
      zoneId: "r1_sunmeadow",
      regionId: "beacon_town",
    };
  }
  if (npcId === "camp_cook") {
    return {
      npcId,
      npcName: "Camp Cook Bramwell",
      location: "Beacon Town Campfire",
      shortLocation: "Beacon Town",
      portraitId: "camp_cook",
      zoneId: "r1_sunmeadow",
      regionId: "beacon_town",
    };
  }
  if (npcId === "miller_hale") {
    return {
      npcId,
      npcName: "Old Miller Hale",
      location: "Old Windmill Hill",
      shortLocation: "Old Windmill",
      portraitId: "miller_hale",
      zoneId: "r1_sunmeadow",
      regionId: "r1_sunmeadow",
    };
  }
  if (npcId === "old_sal") {
    return {
      npcId,
      npcName: "Ferryman Old Sal",
      location: "Saltpray Post on Driftglass Coast",
      shortLocation: "Saltpray Post",
      portraitId: "old_sal",
      zoneId: "r2_driftglass",
      regionId: "r2_driftglass",
    };
  }
  if (npcId === "merchant_pippa_coast") {
    return {
      npcId,
      npcName: "Merchant Pippa",
      location: "Saltpray Post on Driftglass Coast",
      shortLocation: "Saltpray Post",
      portraitId: "merchant_pippa",
      zoneId: "r2_driftglass",
      regionId: "r2_driftglass",
    };
  }
  return {
    npcId,
    npcName: friendly?.name ?? "Professor Ares",
    location: friendly?.zoneId === "r2_driftglass" ? "Saltpray Post" : "Beacon Town",
    shortLocation: friendly?.zoneId === "r2_driftglass" ? "Saltpray Post" : "Beacon Town",
    portraitId: friendly?.portraitId,
    zoneId: friendly?.zoneId ?? "r1_sunmeadow",
    regionId: friendly?.zoneId === "r2_driftglass" ? "r2_driftglass" : "beacon_town",
  };
}

export const WILDREACH_QUESTS: QuestDef[] = [
  {
    id: "q_main_sunleaf",
    type: "sanctum_trial",
    regionId: "r1_sunmeadow",
    title: "Chart the Heart of Sunmeadow",
    description: "Explore deep into Sunmeadow Valley beyond the Old Windmill, uncover what waits in the hidden northern ruins, and report back to Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "earn_badge", badgeId: "badge_sunleaf" },
    rewardCoins: 150,
    rewardOrbs: 4,
  },
  {
    id: "q_main_old_mill",
    type: "main_story",
    regionId: "r1_sunmeadow",
    title: "Trouble at the Old Mill",
    description: "Head east of Pebblebrook Bridge, clear the Old Windmill, and report back to Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "flag", flagId: "r1_mill_cleared" },
    rewardCoins: 90,
    rewardBerries: 2,
  },
  {
    id: "q_pippa_satchel",
    type: "town_request",
    regionId: "r1_sunmeadow",
    title: "Pippa's Lost Satchel",
    description: "Find Pippa's red satchel by the fallen mossy log in Birchlight Meadow and bring it back to Merchant Pippa in Beacon Town.",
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
    description: "Gather three glowing Sunberries growing on Sunstone Ridge and return them to Camp Cook Bramwell in Beacon Town.",
    giverNpcId: "camp_cook",
    objective: { kind: "collect_item", itemId: "sunberry", count: 3 },
    rewardCoins: 85,
    rewardBerries: 3,
  },
  {
    id: "q_sunstone_rubbings",
    type: "town_request",
    regionId: "r1_sunmeadow",
    title: "Sunstone Relic Survey",
    description: "Explore far corners of Birchlight Meadow, Pebblebrook, and Windmill Hill to collect three Sunstone Shards for Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "collect_item", itemId: "sunstone_shard", count: 3 },
    rewardCoins: 110,
    rewardOrbs: 3,
    rewardBerries: 2,
  },
  {
    id: "q_silent_windmill",
    type: "town_request",
    regionId: "r1_sunmeadow",
    title: "The Silent Windmill",
    description: "Clear the Stray Crown from the Old Windmill and speak with Old Miller Hale by the mill to restart the sails.",
    giverNpcId: "miller_hale",
    objective: { kind: "flag", flagId: "r1_mill_cleared" },
    rewardCoins: 95,
    rewardTonics: 2,
  },
  {
    id: "q_r1_trail_master",
    type: "sanctum_trial",
    regionId: "r1_sunmeadow",
    title: "Sunmeadow Trail Champion",
    description: "Defeat every trainer across Sunmeadow Valley (including hidden optional trainers) and report back to Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "region_trainers", regionId: "r1_sunmeadow" },
    rewardCoins: 220,
    rewardOrbs: 4,
    rewardBerries: 3,
  },
  {
    id: "q_atlas_1",
    type: "field_atlas",
    regionId: "beacon_town",
    title: "Atlas Check In I",
    description: "Chart five unique Wildlings in your Field Atlas and report back to Professor Ares at Survey Hall in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "atlas_count", count: 5 },
    rewardCoins: 150,
    rewardOrbs: 5,
    rewardBerries: 2,
  },
  {
    id: "q_atlas_2",
    type: "field_atlas",
    regionId: "r1_sunmeadow",
    title: "Atlas Check In II",
    description: "Chart ten unique Wildlings (including rare species and evolutions!) and report back to Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "atlas_count", count: 10 },
    rewardCoins: 220,
    rewardOrbs: 6,
    rewardBerries: 3,
  },
  {
    id: "q_main_prism",
    type: "main_story",
    regionId: "r2_driftglass",
    title: "The Tidecave Blockade",
    description: "Recover the Lighthouse Prism from Lieutenant Trix in Smuggler's Tidecave and return to Ferryman Old Sal at Saltpray Post.",
    giverNpcId: "old_sal",
    objective: { kind: "flag", flagId: "r2_prism_recovered" },
    rewardCoins: 140,
    rewardOrbs: 4,
  },
  {
    id: "q_main_tidecrest",
    type: "sanctum_trial",
    regionId: "r2_driftglass",
    title: "Secrets of Driftglass Coast",
    description: "Explore past Saltpray Post and the Sea Stack Causeway, uncover what guardian waits on the northern headland, and report back to Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "earn_badge", badgeId: "badge_tidecrest" },
    rewardCoins: 250,
    rewardOrbs: 5,
  },
  {
    id: "q_ferryman_hat",
    type: "town_request",
    regionId: "r2_driftglass",
    title: "The Ferryman's Hat",
    description: "Recover Old Sal's lucky cap from the southern sea stack and return it to Ferryman Old Sal at Saltpray Post.",
    giverNpcId: "old_sal",
    objective: { kind: "collect_item", itemId: "ferryman_hat", count: 1 },
    rewardCoins: 100,
    rewardTonics: 2,
  },
  {
    id: "q_seaglass_lanterns",
    type: "town_request",
    regionId: "r2_driftglass",
    title: "Sea Glass Lanterns",
    description: "Collect four gleaming driftglass shards around Shellwind Cove and bring them to Merchant Pippa at Saltpray Post.",
    giverNpcId: "merchant_pippa_coast",
    objective: { kind: "collect_item", itemId: "driftglass_shard", count: 4 },
    rewardCoins: 125,
    rewardOrbs: 4,
  },
  {
    id: "q_drift_bottles",
    type: "town_request",
    regionId: "r2_driftglass",
    title: "Bottles on the Tide",
    description: "Search Shellwind Cove, the Causeway deck, and Tidecave for three Drifting Message Bottles and return them to Old Sal at Saltpray Post.",
    giverNpcId: "old_sal",
    objective: { kind: "collect_item", itemId: "message_bottle", count: 3 },
    rewardCoins: 150,
    rewardBerries: 3,
    rewardTonics: 2,
  },
  {
    id: "q_r2_coast_master",
    type: "sanctum_trial",
    regionId: "r2_driftglass",
    title: "Driftglass Coast Champion",
    description: "Defeat every trainer across Driftglass Coast and report your sweep to Ferryman Old Sal at Saltpray Post.",
    giverNpcId: "old_sal",
    objective: { kind: "region_trainers", regionId: "r2_driftglass" },
    rewardCoins: 280,
    rewardOrbs: 5,
    rewardBerries: 3,
  },
  {
    id: "q_atlas_3",
    type: "field_atlas",
    regionId: "r2_driftglass",
    title: "Atlas Check In III",
    description: "Chart fifteen unique Wildlings across the frontier and return to Professor Ares in Beacon Town for a master bonus!",
    giverNpcId: "prof_ares",
    objective: { kind: "atlas_count", count: 15 },
    rewardCoins: 320,
    rewardOrbs: 6,
    rewardBerries: 4,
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
    description: "A precision frontier orb for catching wild Wildlings.",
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
    description: "A potent golden berry that grants 22 XP to any Wildling.",
    priceCoins: 45,
    berries: 1,
  },
];

export function compassFlagForBadge(badgeId: BadgeId): string {
  return `compass_${badgeId.replace("badge_", "")}_lit`;
}

export function isCompassBadgeActivated(
  badgeId: BadgeId,
  state: {
    badges: string[];
    storyFlags?: string[];
    currentZoneId?: PlayableZoneId;
  },
): boolean {
  if (!state.badges.includes(badgeId)) return false;
  if (!state.storyFlags) return true;
  if (state.storyFlags.includes(compassFlagForBadge(badgeId))) return true;
  // Backward compatibility for existing saves that already crossed into Driftglass Coast before
  // manual Grand Compass activation was required.
  if (
    badgeId === "badge_sunleaf" &&
    (state.currentZoneId === "r2_driftglass" ||
      state.badges.includes("badge_tidecrest"))
  ) {
    return true;
  }
  return false;
}

export function getPendingCompassBadges(state: {
  badges: string[];
  storyFlags?: string[];
  currentZoneId?: PlayableZoneId;
}): BadgeId[] {
  return BADGE_ORDER.filter(
    (badgeId) =>
      state.badges.includes(badgeId) &&
      !isCompassBadgeActivated(badgeId, state),
  );
}

export function isRegionUnlocked(
  regionId: RegionId,
  badges: string[],
  storyFlags?: string[],
  currentZoneId?: PlayableZoneId,
): boolean {
  const pod = REGION_PODS[regionId];
  if (!pod) return false;
  if (pod.requiresAllFiveBadges) {
    return BADGE_ORDER.every((b) =>
      isCompassBadgeActivated(b, { badges, storyFlags, currentZoneId }),
    );
  }
  if (!pod.unlockRequiresBadgeId) return true;
  return isCompassBadgeActivated(pod.unlockRequiresBadgeId, {
    badges,
    storyFlags,
    currentZoneId,
  });
}

export function getActiveObjectiveSummary(state: {
  starterChosen?: boolean;
  badges: string[];
  defeatedTrainers: string[];
  storyFlags: string[];
  currentZoneId: PlayableZoneId;
  discoveredCount?: number;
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
  const charted = state.discoveredCount ?? 0;

  if (!badge("badge_sunleaf")) {
    if (!has("tr_r1_milo")) {
      return { title: "Explore Sunmeadow Valley", detail: "Head south from Beacon Town and chart the uncharted valley" };
    }
    if (!has("tr_r1_owen")) {
      return { title: "Cross Pebblebrook Creek", detail: "Push south and challenge Bridgekeeper Owen at Pebblebrook Bridge" };
    }
    if (!has("tr_r1_rival1")) {
      return { title: "Rival Ahead!", detail: "Cross Pebblebrook Bridge to face your rival on the eastern bank" };
    }
    if (!flag("r1_mill_cleared")) {
      return { title: "Trouble at the Old Mill", detail: "Head east of Pebblebrook Bridge and clear the Old Windmill" };
    }
    if (!has("tr_r1_cole")) {
      return { title: "Climb Sunstone Ridge", detail: "Follow the high trail north to uncover the hidden ridge ruins" };
    }
    const r1Remaining = remainingApprentices("tr_r1_rowan", state.defeatedTrainers);
    if (r1Remaining.length) {
      return {
        title: "The Moss Courtyard",
        detail: `Defeat ${r1Remaining.map((t) => t.displayName).join(" and ")} inside the courtyard`,
      };
    }
    if (!flag("plate_r1_1") || !flag("plate_r1_2")) {
      const foundSanctum = flag("story_beat_moss_courtyard") || flag("flag_found_sanctum_r1");
      return foundSanctum
        ? { title: "The Moss Courtyard", detail: "Step on both glowing mossy rune plates to reach Warden Rowan" }
        : { title: "Uncover the Northern Ruins", detail: "Step into the ancient stone courtyard north of Ranger Cole" };
    }
    if (charted < 5) {
      return {
        title: "Chart Five Wildlings",
        detail: `Catch ${5 - charted} more unique Wildling${5 - charted === 1 ? "" : "s"} in Sunmeadow Valley before challenging Warden Rowan`,
      };
    }
    return { title: "Challenge Warden Rowan", detail: "Defeat Warden Rowan's four-Wildling squad on the Moss Courtyard dais" };
  }

  if (!isCompassBadgeActivated("badge_sunleaf", state)) {
    return {
      title: "Light the Grand Compass",
      detail: "Return to Beacon Town and set the Sunleaf Badge into the Grand Compass ring",
    };
  }

  if (state.currentZoneId === "r1_sunmeadow" && !badge("badge_tidecrest")) {
    return { title: "Journey to Driftglass Coast", detail: "Activate the Coastline Way Arch east of the Moss Courtyard" };
  }

  if (!badge("badge_tidecrest")) {
    if (!has("tr_r2_sammy")) {
      return { title: "Explore Saltpray Post", detail: "Talk to the locals and challenge Fisher Kid Sammy on the jetty" };
    }
    if (!has("tr_r2_juno")) {
      return { title: "Sea Stack Causeway", detail: "Battle Sailor Scout Juno across the causeway bridges" };
    }
    if (!has("tr_r2_rival2")) {
      return { title: "Rival on the Causeway!", detail: "Push east across the Sea Stack Causeway to face your rival" };
    }
    if (!flag("r2_prism_recovered")) {
      return { title: "The Tidecave Blockade", detail: "Defeat Lieutenant Trix in Smuggler's Tidecave for the stolen Prism" };
    }
    if (!has("tr_r2_nadia")) {
      return { title: "The Northern Headland", detail: "Bring the Prism north to Lookout Nadia at Lighthouse Point" };
    }
    const r2Remaining = remainingApprentices("tr_r2_mara", state.defeatedTrainers);
    if (r2Remaining.length) {
      return {
        title: "The Leaning Lighthouse",
        detail: `Defeat ${r2Remaining.map((t) => t.displayName).join(" and ")} on the beacon deck`,
      };
    }
    if (!flag("mirror_r2_1") || !flag("mirror_r2_2")) {
      const foundLighthouse = flag("story_beat_leaning_lighthouse") || flag("flag_found_sanctum_r2");
      return foundLighthouse
        ? { title: "Align the Lighthouse", detail: "Activate both crystal mirror pedestals to face Captain Mara" }
        : { title: "The Leaning Lighthouse", detail: "Step onto the lighthouse plaza and activate both crystal mirrors" };
    }
    if (charted < 10) {
      return {
        title: "Chart Ten Wildlings",
        detail: `Chart ${10 - charted} more unique Wildling${10 - charted === 1 ? "" : "s"} across the frontier before facing Captain Mara`,
      };
    }
    return { title: "Challenge Captain Mara", detail: "Defeat Captain Mara's five-Wildling team on the Lighthouse deck" };
  }

  if (!isCompassBadgeActivated("badge_tidecrest", state)) {
    return {
      title: "Light the Grand Compass",
      detail: "Return to Beacon Town and set the Tidecrest Badge into the Grand Compass ring",
    };
  }

  return { title: "Two Frontier Badges Earned!", detail: "Complete town quests, chart rare evolutions, and defeat every trainer" };
}
