import type { MonsterSaveState, MonsterSpeciesId } from "./monsters";
import { TONICS, type TonicId } from "./tonics";

export type PlayerGender = "boy" | "girl";

export type RegionId =
  | "beacon_town"
  | "r1_sunmeadow"
  | "r2_driftglass"
  | "r3_canopy"
  | "r4_cindersteppe"
  | "r5_frostspire"
  | "c1_starfall_citadel";

export type PlayableZoneId =
  | "r1_sunmeadow"
  | "r2_driftglass"
  | "r3_canopy"
  | "r4_cindersteppe"
  | "r5_frostspire"
  | "c1_starfall_citadel";

export type BadgeId =
  | "badge_sunleaf"
  | "badge_tidecrest"
  | "badge_lantern"
  | "badge_emberstone"
  | "badge_starfrost"
  | "badge_starfall";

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
  | "villager"
  // Hero / Warden / Boss / Friendly Town NPCs
  | "warden_kael"
  | "forgemaster_torin"
  | "warden_astrid"
  | "captain_rook"
  | "miller_hale"
  | "camp_cook"
  | "old_sal"
  | "keeper_soren"
  | "sketcher_pip"
  | "prospector_dara"
  | "smith_tavi"
  | "astronomer_soren"
  | "guide_freya"
  // Zone 1 Meadow Trainers
  | "forager_female"
  | "hiker_female"
  | "bridgekeeper_owen"
  | "apprentice_meadow_f"
  | "apprentice_meadow_m"
  // Zone 2 Driftglass Coast Trainers
  | "fisher_kid"
  | "sailor_female"
  | "coastal_officer_f"
  | "watcher_coastal_m"
  // Zone 3 Whispering Canopy Trainers
  | "canopy_climber_f"
  | "botanist_mae"
  | "scout_bramble"
  | "collector_orlo"
  | "canopy_ranger_m"
  // Zone 4 Cindersteppe Basin Trainers
  | "canyon_scout_m"
  | "mesa_climber_f"
  | "forge_guard_m"
  | "forge_apprentice_f"
  // Zone 5 Frostspire Peaks Trainers
  | "alpine_scout_m"
  | "alpine_hiker_f"
  | "keeper_halvor"
  | "guard_valen"
  | "star_apprentice_f"
  // Zone 6 Starfall Citadel NPCs & Trainers
  | "archivist_celeste"
  | "cloudsmith_orin"
  | "sage_aurelia"
  | "sage_vesper"
  | "knight_callum"
  | "acolyte_iris"
  | "acolyte_cyrus";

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
  | "navigator_cora"
  | "warden_kael"
  | "apprentice_wren"
  | "apprentice_alder"
  | "apprentice_moss"
  | "climber_ivy"
  | "scout_bramble"
  | "ranger_vance"
  | "botanist_mae"
  | "collector_orlo"
  | "keeper_soren"
  | "sketcher_pip"
  | "captain_rook"
  | "forgemaster_torin"
  | "prospector_dara"
  | "smith_tavi"
  | "canyon_kellan"
  | "mesa_nora"
  | "bellows_bren"
  | "ridge_sable"
  | "ramp_dante"
  | "forge_ember"
  | "forge_flintsmith"
  | "forge_kora"
  | "astronomer_soren"
  | "guide_freya"
  | "scout_bjorn"
  | "hiker_ingrid"
  | "keeper_halvor"
  | "tracker_nils"
  | "guard_valen"
  | "star_lyra"
  | "star_orion"
  | "star_nova"
  | "warden_astrid"
  | "archivist_celeste"
  | "cloudsmith_orin"
  | "sage_aurelia"
  | "sage_vesper"
  | "knight_callum"
  | "acolyte_iris"
  | "acolyte_cyrus";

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
  badge_starfall: {
    id: "badge_starfall",
    name: "Starfall Crown",
    regionId: "c1_starfall_citadel",
    wardenName: "Captain Rook",
    sanctumName: "The Starfall Dais",
    accentHex: "#f5c242",
    wayKeyName: "Starfall Sovereign Crest",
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
    spawnX: -134,
    spawnZ: 10,
    subAreas: [
      { id: "r2_cove", name: "Saltpray Post & Shellwind Beach", x: -82, z: 6, radius: 74 },
      { id: "r2_causeway", name: "Pier & Sea Stack Causeway", x: 38, z: 6, radius: 46 },
      { id: "r2_tidecave", name: "Smuggler's Tidecave", x: 124, z: 66, radius: 34 },
      { id: "r2_sanctum", name: "The Leaning Lighthouse", x: 134, z: -82, radius: 36 },
    ],
    connectedTo: ["r1_sunmeadow", "r3_canopy"],
  },
  r3_canopy: {
    id: "r3_canopy",
    playableZoneId: "r3_canopy",
    name: "Whispering Canopy",
    subtitle: "Mossroot Floor, Lantern Boughs & The Treetop Ring",
    chapter: 1,
    unlockRequiresBadgeId: "badge_tidecrest",
    badgeId: "badge_lantern",
    wardenName: "Warden Kael",
    sanctumName: "The Treetop Ring",
    mapX: 22,
    mapY: 48,
    accentHex: "#3aa66d",
    spawnX: -88,
    spawnZ: 76,
    subAreas: [
      { id: "r3_floor", name: "Mossroot Floor & Fernhollow", x: -66, z: 54, radius: 52 },
      { id: "r3_boughs", name: "Lantern Boughs", x: 10, z: 18, radius: 54 },
      { id: "r3_hollow", name: "Firefly Hollow", x: 56, z: -36, radius: 44 },
      { id: "r3_sanctum", name: "The Treetop Ring", x: 82, z: -76, radius: 28 },
    ],
    connectedTo: ["r1_sunmeadow", "r2_driftglass", "r4_cindersteppe"],
  },
  r4_cindersteppe: {
    id: "r4_cindersteppe",
    playableZoneId: "r4_cindersteppe",
    name: "Cindersteppe Basin",
    subtitle: "Redrock Outpost, Terracotta Mesas, Amber Gorge & Obsidian Forge",
    chapter: 1,
    unlockRequiresBadgeId: "badge_lantern",
    badgeId: "badge_emberstone",
    wardenName: "Forgemaster Torin",
    sanctumName: "The Obsidian Forge",
    mapX: 48,
    mapY: 36,
    accentHex: "#ea6636",
    spawnX: -88,
    spawnZ: 76,
    subAreas: [
      { id: "r4_outpost", name: "Redrock Outpost", x: -90, z: 74, radius: 24 },
      { id: "r4_mesas", name: "Terracotta Mesas", x: -56, z: 0, radius: 56 },
      { id: "r4_gorge", name: "Amber Gorge", x: 36, z: 12, radius: 54 },
      { id: "r4_sanctum", name: "The Obsidian Forge", x: 84, z: -78, radius: 28 },
    ],
    connectedTo: ["r3_canopy", "r5_frostspire"],
  },
  r5_frostspire: {
    id: "r5_frostspire",
    playableZoneId: "r5_frostspire",
    name: "Frostspire Peaks",
    subtitle: "Glacier Watch Outpost, Mirrorlake Pass, Crystal Gorge & Aurora Observatory",
    chapter: 1,
    unlockRequiresBadgeId: "badge_emberstone",
    badgeId: "badge_starfrost",
    wardenName: "Warden Astrid",
    sanctumName: "The Aurora Observatory",
    mapX: 48,
    mapY: 18,
    accentHex: "#5ec2f2",
    spawnX: -88,
    spawnZ: 76,
    subAreas: [
      { id: "r5_outpost", name: "Glacier Watch Outpost", x: -90, z: 74, radius: 24 },
      { id: "r5_mirrorlake", name: "Mirrorlake Pass", x: -56, z: 0, radius: 56 },
      { id: "r5_glacier", name: "Crystal Gorge", x: 36, z: 12, radius: 54 },
      { id: "r5_sanctum", name: "The Aurora Observatory", x: 84, z: -78, radius: 28 },
    ],
    connectedTo: ["r4_cindersteppe"],
  },
  c1_starfall_citadel: {
    id: "c1_starfall_citadel",
    playableZoneId: "c1_starfall_citadel",
    name: "Starfall Citadel",
    subtitle: "Cloudgate Landing, Sunburst Cloister, Prism Observatory & Starfall Dais",
    chapter: 1,
    unlockRequiresBadgeId: "badge_starfrost",
    requiresAllFiveBadges: true,
    badgeId: "badge_starfall",
    wardenName: "Captain Rook",
    sanctumName: "The Starfall Dais",
    mapX: 76,
    mapY: 82,
    accentHex: "#f5c242",
    spawnX: 0,
    spawnZ: 88,
    subAreas: [
      { id: "c1_cloudgate", name: "Cloudgate Landing", x: 0, z: 88, radius: 24 },
      { id: "c1_sunburst", name: "Sunburst Cloister", x: -72, z: 12, radius: 46 },
      { id: "c1_prism_spire", name: "Prism Observatory", x: 72, z: 12, radius: 46 },
      { id: "c1_overlooks", name: "Central Skycourt", x: 0, z: 18, radius: 34 },
      { id: "c1_dais", name: "The Starfall Dais", x: 0, z: -78, radius: 32 },
    ],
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
    targetZoneId: "c1_starfall_citadel",
    targetSpawnX: 0,
    targetSpawnZ: 82,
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
    targetSpawnX: -134,
    targetSpawnZ: 10,
    targetRegionName: "Driftglass Coast",
    unlockRequiresBadgeId: "badge_sunleaf",
  },
  {
    id: "arch_r2_to_r1",
    label: "Sunmeadow Way Arch",
    zoneId: "r2_driftglass",
    x: -148,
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
    x: 156,
    z: -86,
    yaw: -Math.PI * 0.35,
    targetZoneId: "r3_canopy",
    targetSpawnX: -88,
    targetSpawnZ: 76,
    targetRegionName: "Whispering Canopy",
    unlockRequiresBadgeId: "badge_tidecrest",
  },
  {
    id: "arch_r3_to_r2",
    label: "Driftglass Way Arch",
    zoneId: "r3_canopy",
    x: -98,
    z: 82,
    yaw: 2.25,
    targetZoneId: "r2_driftglass",
    targetSpawnX: 146,
    targetSpawnZ: -84,
    targetRegionName: "Driftglass Coast",
    unlockRequiresBadgeId: null,
  },
  {
    id: "arch_r3_to_r4",
    label: "Cindersteppe Way Arch",
    zoneId: "r3_canopy",
    x: 98,
    z: -92,
    yaw: -0.785,
    targetZoneId: "r4_cindersteppe",
    targetSpawnX: -88,
    targetSpawnZ: 76,
    targetRegionName: "Cindersteppe Basin",
    unlockRequiresBadgeId: "badge_lantern",
  },
  {
    id: "arch_r4_to_r3",
    label: "Canopy Way Arch",
    zoneId: "r4_cindersteppe",
    x: -102,
    z: 82,
    yaw: 2.2,
    targetZoneId: "r3_canopy",
    targetSpawnX: 88,
    targetSpawnZ: -86,
    targetRegionName: "Whispering Canopy",
    unlockRequiresBadgeId: null,
  },
  {
    id: "arch_r4_to_r5",
    label: "Frostspire Way Arch",
    zoneId: "r4_cindersteppe",
    x: 102,
    z: -94,
    yaw: -0.82,
    targetZoneId: "r5_frostspire",
    targetSpawnX: -88,
    targetSpawnZ: 76,
    targetRegionName: "Frostspire Peaks",
    unlockRequiresBadgeId: "badge_emberstone",
  },
  {
    id: "arch_r5_to_r4",
    label: "Cindersteppe Way Arch",
    zoneId: "r5_frostspire",
    x: -102,
    z: 82,
    yaw: 2.2,
    targetZoneId: "r4_cindersteppe",
    targetSpawnX: 88,
    targetSpawnZ: -86,
    targetRegionName: "Cindersteppe Basin",
    unlockRequiresBadgeId: null,
  },
  {
    id: "arch_r5_to_r6",
    label: "Skybound Way Arch",
    zoneId: "r5_frostspire",
    x: 102,
    z: -94,
    yaw: -0.82,
    targetZoneId: null,
    targetRegionName: "Skybound Isles",
    unlockRequiresBadgeId: "badge_starfrost",
  },
  {
    id: "arch_c1_to_r1",
    label: "Cloudgate Return Arch",
    zoneId: "c1_starfall_citadel",
    x: 0,
    z: 102,
    yaw: Math.PI,
    targetZoneId: "r1_sunmeadow",
    targetSpawnX: 0,
    targetSpawnZ: -56,
    targetRegionName: "Beacon Town",
    unlockRequiresBadgeId: null,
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
  guardsRoute?: { destination: string; location: string };
  requiresFlag?: string;
  requiresPuzzleFlags?: string[];
  grantsFlag?: string;
  guardedChestId?: string;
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

export function undefeatedChestGuard(chestId: string, defeated: readonly string[]): TrainerDef | undefined {
  return TRAINERS.find(t => t.guardedChestId === chestId && !defeated.includes(t.id));
}

// A wide detour is fine for exploring. At the destination, give directions
// to any missed trainer rather than blocking terrain or summoning them remotely.
export function missedRouteGuard(destination: string, defeated: readonly string[]) {
  return TRAINERS.find(t => t.guardsRoute?.destination === destination && !defeated.includes(t.id));
}

// Project onto the direction the trainer actually faces. Cover the near edge
// at arm's reach too, so hugging a bridge rail cannot bypass the challenge.
export function routeGuardSpots(t: TrainerDef, x: number, z: number): boolean {
  if (!t.guardsRoute || !t.lineOfSightRadius) return false;
  const dx = x - t.x, dz = z - t.z;
  const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
  const forward = dx * fx + dz * fz;
  const sideways = Math.abs(dx * fz - dz * fx);
  return Math.hypot(dx, dz) <= 1.25 ||
    (forward >= 0 && forward <= t.lineOfSightRadius && sideways <= 1.5 + 0.18 * forward);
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
    x: 0,
    z: 76,
    yaw: Math.PI / 2,
    guardsRoute: { destination: "tr_r1_bram_trix", location: "on the trail south of Beacon Town" },
    lineOfSightRadius: 12,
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
    guardedChestId: "r1_sunmeadow_chest_2",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_meadow",
    role: "optional",
    displayName: "Forager Nia",
    title: "Meadow Forager",
    visualKind: "forager_female",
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
    id: "tr_r1_west_scout",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_meadow",
    role: "optional",
    displayName: "Hollow Tracker Finn",
    title: "Western Woods Scout",
    visualKind: "scout_rookie",
    portraitId: "scout_milo",
    x: -126,
    z: 156,
    yaw: 0.6,
    introLine: "Few explorers trek all the way out to Birch Hollow! Show me if your squad can keep up with a real woods scout!",
    victoryLine: "Sharp commands! Keep scouting past these birches and you will spot an ancient crystal marker glowing in the grass.",
    defeatLine: "The deep birch woods caught you off guard! Rest at camp and come back for a rematch.",
    postDefeatLine: "Check the clearing just south of here for a glowing Ancient Survey Marker. Professor Ares will want that data!",
    team: [
      { speciesId: "nappaw", level: 6 },
      { speciesId: "burrpup", level: 7 },
      { speciesId: "mallowbun", level: 7 },
    ],
    rewardCoins: 65,
  },
  {
    id: "tr_r1_owen",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_brook",
    role: "gatekeeper",
    displayName: "Bridgekeeper Owen",
    title: "Pebblebrook Guardian",
    visualKind: "bridgekeeper_owen",
    portraitId: "bridgekeeper_owen",
    x: 53,
    z: 139.5,
    yaw: 0,
    guardsRoute: { destination: "tr_r1_bram_trix", location: "on Pebblebrook Bridge" },
    lineOfSightRadius: 6.5,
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
    id: "tr_r1_south_ranger",
    zoneId: "r1_sunmeadow",
    regionId: "r1_sunmeadow",
    subAreaId: "r1_brook",
    role: "optional",
    displayName: "Bluff Scout Kira",
    title: "Southern Bluff Ranger",
    visualKind: "forager_female",
    portraitId: "forager_nia",
    x: 146,
    z: 236,
    yaw: -0.9,
    introLine: "You crossed Pebblebrook Bridge and tracked all the way down to the Southern Bluffs! Let us test your team on this cliff overlook!",
    victoryLine: "Fierce battling! You earned the view and whatever survey relic rests further down the bluff.",
    defeatLine: "The southern bluffs belong to tough squads! Patch up at a campfire and march back down for round two.",
    postDefeatLine: "There is an Ancient Survey Marker tucked near the edge of these bluffs. Watch your step around wild rocky Wildlings!",
    team: [
      { speciesId: "pebblit", level: 8 },
      { speciesId: "nappaw", level: 9 },
      { speciesId: "gritclaw", level: 10 },
    ],
    rewardCoins: 95,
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
      { speciesId: "voltkit", level: 10 },
      { speciesId: "gritclaw", level: 11 },
      { speciesId: "puffowl", level: 12 },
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
    x: 156,
    z: 103,
    yaw: 0,
    guardsRoute: { destination: "tr_r1_bram_trix", location: "outside the Old Windmill" },
    lineOfSightRadius: 11,
    introLine: "Back off, Institute rookie! The Stray Crown locked down the Old Windmill, and nobody gets past me!",
    victoryLine: "Gah! Lieutenants Bram and Trix, we have an intruder breaking through!",
    defeatLine: "Heh! Stay out of Stray Crown territory if you know what is good for you!",
    postDefeatLine: "Alright, alright, go ahead! Bram and Trix are right up by the mill door, and they will crush you.",
    team: [
      { speciesId: "nappaw", level: 11 },
      { speciesId: "pebblit", level: 12 },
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
      { speciesId: "voltkit", level: 12 },
      { speciesId: "galeblade", level: 13 },
      { speciesId: "pebblit", level: 13 },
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
    visualKind: "hiker_female",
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
    visualKind: "apprentice_meadow_m",
    portraitId: "ranger_cole",
    x: 163,
    z: -48,
    yaw: Math.PI / 2,
    guardsRoute: { destination: "tr_r1_rowan", location: "at the Moss Courtyard entrance" },
    lineOfSightRadius: 18,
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
    visualKind: "apprentice_meadow_f",
    portraitId: "apprentice_fern",
    x: 164,
    z: -56,
    yaw: 0.3,
    introLine: "Welcome to the Moss Courtyard! Warden Rowan expects every challenger to get past us first.",
    victoryLine: "Sharp command! Activate both mossy rune plates to unlock the central dais.",
    defeatLine: "Not quite Sanctum ready yet! Heal up and step back in when you are stronger.",
    postDefeatLine: "Fire and Flying moves tear straight through Grass Wildlings in here.",
    team: [
      { speciesId: "brambloon", level: 14 },
      { speciesId: "twigkin", level: 15 },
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
    visualKind: "apprentice_meadow_m",
    portraitId: "apprentice_jasper",
    x: 180,
    z: -56,
    yaw: -0.3,
    introLine: "Think your team can break through the Moss Courtyard's defense? Show me!",
    victoryLine: "Well fought! Warden Rowan is waiting on the dais right ahead.",
    defeatLine: "Keep training, explorer! You are getting sharper every battle.",
    postDefeatLine: "Warden Rowan's Grass squad is tough and disciplined. Stay focused.",
    team: [
      { speciesId: "ramblewool", level: 16 },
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
    visualKind: "fisher_kid",
    portraitId: "fisher_sammy",
    x: -4,
    z: 3.9,
    yaw: 0,
    guardsRoute: { destination: "tr_r2_trix", location: "on the first pier east of town" },
    lineOfSightRadius: 5.2,
    introLine: "Hey! My squad owns these tidepools. Beat me if you want passage onto the Sea Stack Causeway!",
    victoryLine: "Wiped out! Guess that Sunleaf Badge is the real deal. The causeway is yours!",
    defeatLine: "Reeled you right in! Heal at Saltpray Post and come back for a rematch.",
    postDefeatLine: "Watch your step out ahead. Sailor Scout Juno locks down the middle bridge.",
    team: [
      { speciesId: "scuttlet", level: 18 },
      { speciesId: "kelpup", level: 18 },
      { speciesId: "gullpip", level: 19 },
    ],
    rewardCoins: 120,
  },
  {
    id: "tr_r2_leo",
    guardedChestId: "r2_driftglass_chest_1",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_cove",
    role: "optional",
    displayName: "Beachcomber Leo",
    title: "Sea Glass Collector",
    visualKind: "fisher_kid",
    portraitId: "beachcomber_leo",
    x: -48,
    z: -66,
    yaw: 0.4,
    introLine: "Captain Mara is the toughest Warden on the coast! Let us clash under the sea glass arch!",
    victoryLine: "Clean win! Check the tidepools around Shellwind Cove for gleaming driftglass shards.",
    defeatLine: "My tidepool squad held the line! Heal up at Saltpray Post anytime.",
    postDefeatLine: "Electric and Grass moves wreck Water Wildlings out here!",
    team: [
      { speciesId: "glimstar", level: 19 },
      { speciesId: "dunecko", level: 20 },
      { speciesId: "scuttlet", level: 20 },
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
    visualKind: "sailor_female",
    portraitId: "sailor_juno",
    x: 32,
    z: 8.1,
    yaw: Math.PI,
    guardsRoute: { destination: "tr_r2_trix", location: "on the Sea Stack Causeway" },
    lineOfSightRadius: 5.2,
    introLine: "Hold steady, challenger! Prove your team can survive the windswept causeway!",
    victoryLine: "Rock solid! Your rival just tore past here toward the eastern headland, fired up for a fight.",
    defeatLine: "The squall took that round! Regroup at Saltpray Post and come back swinging.",
    postDefeatLine: "Smuggler's Tidecave is south of the overlook. Stray Crown raiders were spotted slipping down there.",
    team: [
      { speciesId: "gullpip", level: 20 },
      { speciesId: "prismite", level: 21 },
      { speciesId: "tideback", level: 21 },
    ],
    rewardCoins: 135,
  },
  {
    id: "tr_r2_eli",
    guardedChestId: "r2_driftglass_chest_3",
    zoneId: "r2_driftglass",
    regionId: "r2_driftglass",
    subAreaId: "r2_causeway",
    role: "optional",
    displayName: "Tide Watcher Eli",
    title: "Cliffside Lookout",
    visualKind: "watcher_coastal_m",
    portraitId: "watcher_eli",
    x: 72,
    z: -46,
    yaw: 0.5,
    introLine: "You can see the Leaning Lighthouse straight across the surf from this cliff! Ready for a real battle?",
    victoryLine: "Tough squad! Grab the treasure chest over by the sea rock.",
    defeatLine: "Good grit! Patch up and come back whenever you want a rematch.",
    postDefeatLine: "The lighthouse beacon went dark earlier today. Bet anything the Stray Crown is behind it.",
    team: [
      { speciesId: "dunecko", level: 21 },
      { speciesId: "wicklet", level: 22 },
      { speciesId: "tuskip", level: 22 },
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
    x: 86,
    z: 6,
    yaw: -Math.PI * 0.5,
    lineOfSightRadius: 12,
    grantsFlag: "rival_r2_done",
    introLine: "Wait, you already broke through the Coastline Way Arch? Do not get smug! I do NOT need your help clearing the Stray Crown out of Smuggler's Tidecave. Battle me right now!",
    victoryLine: "Gah! Fine, you actually got stronger. Go grab the Lighthouse Prism then, because I am still beating Captain Mara to the Tidecrest Badge before you!",
    defeatLine: "Hah! Back on top where I belong! Heal up at Saltpray Post if you want to try catching up again.",
    postDefeatLine: "Smuggler's Tidecave is straight down the southern path. Take out Lieutenant Trix and do not slow me down!",
    team: [
      { speciesId: "prismite", level: 22 },
      { speciesId: "flarefang", level: 23 },
      { speciesId: "trailbound", level: 23 },
      { speciesId: "knuckrill", level: 24 },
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
    x: 120,
    z: 66,
    yaw: Math.PI / 2,
    guardsRoute: { destination: "tr_r2_trix", location: "at the Tidecave entrance" },
    lineOfSightRadius: 9,
    introLine: "Stay back, Institute scout! Smuggler's Tidecave belongs to the Stray Crown, and Lieutenant Trix ordered us to crush anyone coming near our skiff!",
    victoryLine: "Ack! Lieutenant Trix, an Institute challenger just tore through the blockade!",
    defeatLine: "Back to the boardwalk with you! Nobody breaks a Stray Crown blockade!",
    postDefeatLine: "Trix is right inside the cave guarding the Lighthouse Prism. Good luck getting past her.",
    team: [
      { speciesId: "inklet", level: 22 },
      { speciesId: "scuttlet", level: 23 },
      { speciesId: "knuckrill", level: 23 },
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
    x: 130,
    z: 74,
    yaw: -0.9,
    grantsFlag: "r2_prism_recovered",
    introLine: "Well, well! The rookie from the windmill followed us all the way to Driftglass Coast! We seized Captain Mara's Lighthouse Prism so Captain Rook reaches the next Way Arch first. Now stay out of our way!",
    victoryLine: "Tch! Keep the Prism! Our operation in Whispering Canopy is already underway, and Captain Rook will not be so forgiving. Trix, out!",
    defeatLine: "Outclassed! Regroup at Saltpray Post if you dare come back for round two.",
    postDefeatLine: "Take the Lighthouse Prism north to Captain Mara's Leaning Lighthouse. You have not seen the last of the Stray Crown.",
    team: [
      { speciesId: "inklet", level: 24 },
      { speciesId: "knuckrill", level: 24 },
      { speciesId: "velvetail", level: 25 },
      { speciesId: "tideback", level: 25 },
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
    visualKind: "coastal_officer_f",
    portraitId: "lookout_nadia",
    x: 124,
    z: -54,
    yaw: Math.PI / 2,
    guardsRoute: { destination: "tr_r2_mara", location: "below the Leaning Lighthouse" },
    requiresFlag: "r2_prism_recovered",
    lineOfSightRadius: 20,
    introLine: "You wrestled the Lighthouse Prism back from the Stray Crown! Pass my test and I will open the climb to Captain Mara's deck!",
    victoryLine: "Sharp battle! Defeat both Lighthouse Apprentices and align both crystal mirror pedestals to face Captain Mara.",
    defeatLine: "Close! Train up a bit more and challenge me again.",
    postDefeatLine: "Defeat Deckhand Penn and Navigator Cora and activate both crystal mirrors to awaken the beacon!",
    team: [
      { speciesId: "wicklet", level: 25 },
      { speciesId: "prismite", level: 26 },
      { speciesId: "screechwing", level: 26 },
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
    x: 124,
    z: -68,
    yaw: 0.3,
    introLine: "All hands on deck! Let us see if your squad stays standing inside the Leaning Lighthouse!",
    victoryLine: "Aye, fierce battling! Align both crystal mirrors to light Captain Mara's beacon.",
    defeatLine: "Rough seas! Regroup at Saltpray Post and climb back up.",
    postDefeatLine: "Captain Mara hits fast and hard with Tide Surge. Stay sharp!",
    team: [
      { speciesId: "kelpup", level: 25 },
      { speciesId: "tuskip", level: 26 },
      { speciesId: "grumbear", level: 27 },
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
    visualKind: "coastal_officer_f",
    portraitId: "navigator_cora",
    x: 144,
    z: -68,
    yaw: -0.3,
    introLine: "Every navigator reads the storm before it strikes. Let us test your team's nerve!",
    victoryLine: "Clean victory! Captain Mara is waiting for you on the lantern deck.",
    defeatLine: "Chart a sharper strategy and come right back!",
    postDefeatLine: "Captain Mara does not hold back. Bring Electric or Grass moves!",
    team: [
      { speciesId: "glimstar", level: 26 },
      { speciesId: "inklet", level: 27 },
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
    x: 134,
    z: -84,
    yaw: 0,
    requiresPuzzleFlags: ["mirror_r2_1", "mirror_r2_2"],
    grantsFlag: "town_upgrade_ferry_pier",
    introLine: "Hahaha! You tore my Lighthouse Prism straight out of Stray Crown hands! Now let us see if your Wildlings can weather a true five-strong high tide!",
    victoryLine: "Thunder and tidepools, what a clash! Take the Tidecrest Badge and the Canopy Way Key. Beacon Town is raising a brand new Ferry Pier in your honor!",
    defeatLine: "Hahaha, fierce grit! Regroup at Saltpray Post and challenge my deck again!",
    postDefeatLine: "With two Badges blazing, the Canopy Way Arch is awake and waiting for your next expedition!",
    team: [
      { speciesId: "gullpip", level: 27 },
      { speciesId: "knuckrill", level: 28 },
      { speciesId: "tuskip", level: 28 },
      { speciesId: "tideback", level: 29 },
      { speciesId: "abysshell", level: 31 },
    ],
    rewardCoins: 380,
    rewardBadgeId: "badge_tidecrest",
  },

  // ============ REGION 3: WHISPERING CANOPY ============
  {
    id: "tr_r3_ivy",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_floor",
    role: "gatekeeper",
    displayName: "Canopy Climber Ivy",
    title: "Mossroot Trail Climber",
    visualKind: "canopy_climber_f",
    portraitId: "climber_ivy",
    x: -36,
    z: 54,
    yaw: Math.PI,
    guardsRoute: { destination: "tr_r3_bram_trix3", location: "on the Mossroot trail" },
    lineOfSightRadius: 12,
    introLine: "Hold it right there, climber! The roots above Mossroot Floor rise steep and wild. Beat my canopy squad before you head up!",
    victoryLine: "Clean footing and sharp calls! You earned the climb up toward Lantern Boughs.",
    defeatLine: "The canopy took that round! Patch up at Fernhollow Camp and climb back stronger.",
    postDefeatLine: "Watch for Mushroom Scout Bramble ahead on the hanging rope trail. His spore squad hits fast.",
    team: [
      { speciesId: "loomcap", level: 30 },
      { speciesId: "gliderin", level: 31 },
      { speciesId: "barkit", level: 32 },
    ],
    rewardCoins: 170,
  },
  {
    id: "tr_r3_mae",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_floor",
    role: "optional",
    displayName: "Botanist Mae",
    title: "Fernhollow Botanist",
    visualKind: "botanist_mae",
    portraitId: "botanist_mae",
    x: -58,
    z: 6,
    yaw: 0.4,
    introLine: "Rare glowcaps and amber beetles thrive in this quiet fern grove! Battle my research squad before you scout the hollow!",
    victoryLine: "Brilliant tactics! Keep exploring these deep ferns for Sketcher Pip's lost notebook.",
    defeatLine: "My woodland specimens held their ground! Rest up at Fernhollow and swing back anytime.",
    postDefeatLine: "Poison moves slice right through Grass and Fairy Wildlings in these woods.",
    team: [
      { speciesId: "thornkin", level: 31 },
      { speciesId: "saplet", level: 32 },
      { speciesId: "loomcap", level: 33 },
    ],
    rewardCoins: 165,
  },
  {
    id: "tr_r3_orin",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_floor",
    role: "optional",
    displayName: "Twilight Tracker Orin",
    title: "Mossveil Hollow Tracker",
    visualKind: "canopy_ranger_m",
    portraitId: "ranger_vance",
    x: -66,
    z: -48,
    yaw: 0.75,
    introLine: "Few explorers ever wander this deep into Mossveil Hollow! Show me if your squad can track a twilight ambush!",
    victoryLine: "Steady nerve under the tall roots! Follow the moss glow northwest and you will uncover the ancient Mossveil Root Shrine.",
    defeatLine: "The twilight ferns hid my squad well! Patch up at Fernhollow Camp and track back north anytime.",
    postDefeatLine: "The ancient Mossveil Root Shrine rests just northwest of here. Keep your eyes open for a heavy wooden pulley left among the roots!",
    team: [
      { speciesId: "barkit", level: 32 },
      { speciesId: "wispoot", level: 33 },
      { speciesId: "gliderin", level: 34 },
    ],
    rewardCoins: 185,
  },
  {
    id: "tr_r3_bramble",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_boughs",
    role: "gatekeeper",
    displayName: "Mushroom Scout Bramble",
    title: "Lantern Bough Scout",
    visualKind: "scout_bramble",
    portraitId: "scout_bramble",
    x: -9.5,
    z: 29,
    yaw: 0.36,
    guardsRoute: { destination: "tr_r3_bram_trix3", location: "at the first rope bridge" },
    lineOfSightRadius: 5.6,
    introLine: "Nobody swings onto the Lantern Boughs without passing my trail check! Show me what two badges can do!",
    victoryLine: "Whoa, straight through my spore screen! The upper boughs are open to you.",
    defeatLine: "Caught in the canopy mist! Heal at Fernhollow Camp and bring a sharper plan.",
    postDefeatLine: "Trouble ahead by the lantern pillars. Stray Crown scouts in purple scarves swarmed the bridges.",
    team: [
      { speciesId: "snapbud", level: 32 },
      { speciesId: "mothwick", level: 33 },
      { speciesId: "timbermaw", level: 34 },
    ],
    rewardCoins: 185,
  },
  {
    id: "tr_r3_orlo",
    guardedChestId: "r3_canopy_chest_4",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_boughs",
    role: "optional",
    displayName: "Lantern Collector Orlo",
    title: "Canopy Lantern Hunter",
    visualKind: "collector_orlo",
    portraitId: "collector_orlo",
    x: 68,
    z: 38,
    yaw: -0.9,
    introLine: "You climbed all the way out to my glowing bough perch! Let our lantern squads light up the whole redwood!",
    victoryLine: "Dazzling fight! Your team shines brighter than a hundred firefly jars.",
    defeatLine: "My lantern team stole the spotlight! Patch up and challenge me again anytime.",
    postDefeatLine: "Dark moves hit Ghost and Psychic Wildlings hard across Firefly Hollow.",
    team: [
      { speciesId: "prismite", level: 34 },
      { speciesId: "mothwick", level: 35 },
      { speciesId: "hollowoot", level: 36 },
    ],
    rewardCoins: 195,
  },
  {
    id: "tr_r3_grunt3a",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_boughs",
    role: "villain_grunt",
    displayName: "Stray Crown Scout",
    title: "Stray Crown",
    visualKind: "stray_grunt",
    portraitId: "stray_grunt",
    x: 22.4,
    z: 7.5,
    yaw: 1.1,
    guardsRoute: { destination: "tr_r3_bram_trix3", location: "on the bridge to the Lantern Pillars" },
    lineOfSightRadius: 5.5,
    introLine: "Stay off the Lantern Pillars, Institute rookie! Bram and Trix ordered this whole walkway locked down for Captain Rook!",
    victoryLine: "Gah! Sound the alarm! That meddling Institute kid just smashed our bridge line!",
    defeatLine: "Heh! Turn around and climb back down to the ferns where you belong!",
    postDefeatLine: "Go on ahead if you dare! Our second scout and both Lieutenants are right up the bridge.",
    team: [
      { speciesId: "barkit", level: 33 },
      { speciesId: "sporemaw", level: 34 },
      { speciesId: "sapfang", level: 35 },
    ],
    rewardCoins: 185,
  },
  {
    id: "tr_r3_grunt3b",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_boughs",
    role: "villain_grunt",
    displayName: "Stray Crown Scout",
    title: "Stray Crown",
    visualKind: "stray_grunt",
    portraitId: "stray_grunt",
    x: 34,
    z: -8,
    yaw: -2.2,
    lineOfSightRadius: 5.5,
    introLine: "You beat the first guard? Big mistake! Nobody interrupts Bram and Trix while they siphon the Canopy Lanterns!",
    victoryLine: "No way! Lieutenants, we cannot hold this bridge!",
    defeatLine: "Not a chance! The Stray Crown owns these treetops now!",
    postDefeatLine: "Bram and Trix are right across the span with their fully evolved squad. Good luck.",
    team: [
      { speciesId: "hollowoot", level: 34 },
      { speciesId: "glaivewing", level: 35 },
      { speciesId: "sporemaw", level: 36 },
    ],
    rewardCoins: 195,
  },
  {
    id: "tr_r3_bram_trix3",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_hollow",
    role: "villain_boss",
    displayName: "Bram & Trix",
    title: "Stray Crown Lieutenants",
    visualKind: "stray_bram",
    portraitId: "stray_duo",
    x: 44,
    z: -12,
    yaw: -2.1,
    grantsFlag: "r3_pillars_cleared",
    introLine: "Bram and Trix are back with a fully evolved squad! Captain Rook needs the Canopy Lantern cores, and we are NOT losing to you a third time!",
    victoryLine: "Tch! Fall back to Cindersteppe Basin, Bram! Keep your glowing pillars, rookie. Captain Rook will handle you himself next!",
    defeatLine: "Hah! Finally crushed you! Our evolved Canopy squad is unstoppable!",
    postDefeatLine: "The Lantern Pillars are yours for now. Just wait until you see what Captain Rook is preparing in Cindersteppe Basin.",
    team: [
      { speciesId: "barklynx", level: 36 },
      { speciesId: "sapfang", level: 36 },
      { speciesId: "sporemaw", level: 37 },
      { speciesId: "glaivewing", level: 38 },
    ],
    rewardCoins: 290,
  },
  {
    id: "tr_r3_rival3",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_hollow",
    role: "rival",
    displayName: { boy: "Flint", girl: "Briar" },
    title: "Rival Explorer",
    visualKind: { boy: "rival_flint", girl: "rival_briar" },
    portraitId: { boy: "rival_flint", girl: "rival_briar" },
    x: 38,
    z: -32,
    yaw: 0.4,
    lineOfSightRadius: 12,
    grantsFlag: "rival_r3_done",
    introLine: "Hold up in Firefly Hollow! I evolved my whole crew up here in the redwoods, and I am NOT letting you take the Lantern Badge before me. Let us clash right now!",
    victoryLine: "Argh, you pulled it off again! Fine, your squad is the real deal. Beat Warden Kael if you can, because I am not done chasing you!",
    defeatLine: "Hah! Took the crown right back in Firefly Hollow! Patch up and come back when you can match my pace!",
    postDefeatLine: "Bridge Ranger Vance guards the high span into the Treetop Ring. Go show Warden Kael what Beacon Town explorers are made of.",
    team: [
      { speciesId: "gliderin", level: 36 },
      { speciesId: "hollowoot", level: 37 },
      { speciesId: "barklynx", level: 38 },
      { speciesId: "infernyx", level: 39 },
    ],
    rewardCoins: 260,
  },
  {
    id: "tr_r3_vance",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_hollow",
    role: "gatekeeper",
    displayName: "Bridge Ranger Vance",
    title: "Treetop Bridge Guard",
    visualKind: "canopy_ranger_m",
    portraitId: "ranger_vance",
    x: 65.5,
    z: -59.5,
    yaw: Math.PI / 4,
    guardsRoute: { destination: "tr_r3_kael", location: "on the climb to the Treetop Ring" },
    requiresFlag: "r3_pillars_cleared",
    lineOfSightRadius: 10,
    introLine: "You saved the Lantern Pillars from the Stray Crown! Now pass my bridge trial to step onto the Treetop Ring!",
    victoryLine: "Fearless command! Defeat all three Treetop Apprentices inside the ring to earn Warden Kael's trial.",
    defeatLine: "Steady your footing and train in Firefly Hollow before crossing again!",
    postDefeatLine: "Acrobat Wren, Scout Alder, and Lantern Keeper Moss all await you inside the Treetop Ring.",
    team: [
      { speciesId: "elderhorn", level: 38 },
      { speciesId: "gliderin", level: 38 },
      { speciesId: "glaivewing", level: 39 },
    ],
    rewardCoins: 215,
  },
  {
    id: "tr_r3_wren",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_sanctum",
    role: "sanctum_apprentice",
    displayName: "Acrobat Wren",
    title: "Treetop Apprentice",
    visualKind: "canopy_climber_f",
    portraitId: "apprentice_wren",
    x: 72,
    z: -68,
    yaw: -2.3,
    introLine: "Welcome high above the clouds! Up in the Treetop Ring, speed decides everything. Keep up if you can!",
    victoryLine: "What reflexes! You tracked every swoop without blinking.",
    defeatLine: "Too fast on the high wire! Patch up and swing back for another round.",
    postDefeatLine: "Beat Scout Alder and Lantern Keeper Moss too before stepping up to Warden Kael.",
    team: [
      { speciesId: "gliderin", level: 37 },
      { speciesId: "mothwick", level: 38 },
      { speciesId: "barklynx", level: 39 },
    ],
    rewardCoins: 225,
  },
  {
    id: "tr_r3_alder",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_sanctum",
    role: "sanctum_apprentice",
    displayName: "Scout Alder",
    title: "Treetop Apprentice",
    visualKind: "canopy_ranger_m",
    portraitId: "apprentice_alder",
    x: 88,
    z: -64,
    yaw: -2.6,
    introLine: "The redwoods remember every battle fought on these boughs. Show me your squad's balance and grit!",
    victoryLine: "Resolute and sharp! You cut clean through my canopy guard.",
    defeatLine: "Strong roots hold the bough! Heal up and come challenge me again.",
    postDefeatLine: "Warden Kael's Fernwhisk reads every move ahead of time. Bring Bug or Dark strikes!",
    team: [
      { speciesId: "loomcap", level: 38 },
      { speciesId: "sapfang", level: 39 },
      { speciesId: "fernwhisk", level: 40 },
    ],
    rewardCoins: 235,
  },
  {
    id: "tr_r3_moss",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_sanctum",
    role: "sanctum_apprentice",
    displayName: "Lantern Keeper Moss",
    title: "Treetop Apprentice",
    visualKind: "canopy_ranger_m",
    portraitId: "apprentice_moss",
    x: 76,
    z: -86,
    yaw: -1.6,
    introLine: "Twilight wisps and deep spores guard the last lantern of the ring. Let us see if your light stays steady!",
    victoryLine: "Brilliant! Every lantern in the ring shines in answer to your squad.",
    defeatLine: "The hollow shadows won this round! Regroup and face the lanterns again.",
    postDefeatLine: "Warden Kael awaits you at the center of the Treetop Ring. Give it everything!",
    team: [
      { speciesId: "loomcap", level: 39 },
      { speciesId: "sporemaw", level: 40 },
      { speciesId: "hollowoot", level: 41 },
    ],
    rewardCoins: 245,
  },
  {
    id: "tr_r3_kael",
    zoneId: "r3_canopy",
    regionId: "r3_canopy",
    subAreaId: "r3_sanctum",
    role: "warden",
    displayName: "Warden Kael",
    title: "Canopy Sanctum Warden",
    visualKind: "warden_kael",
    portraitId: "warden_kael",
    x: 84,
    z: -76,
    yaw: -2.3,
    grantsFlag: "town_upgrade_lantern_tower",
    introLine: "Welcome to the Treetop Ring, challenger. You saved our Lantern Pillars and cleared all three of my apprentices. Now face the full canopy!",
    victoryLine: "Unforgettable! Take the Lantern Badge and the Cinder Way Key. The ancient redwoods salute a true frontier champion!",
    defeatLine: "Fierce spirit under the lantern light! Rest at Fernhollow and climb back up for round two.",
    postDefeatLine: "With the Lantern Badge shining on your coat, the Cindersteppe Way Arch awaits beyond the high boughs!",
    team: [
      { speciesId: "mothwick", level: 40 },
      { speciesId: "gliderin", level: 40 },
      { speciesId: "barklynx", level: 41 },
      { speciesId: "hollowoot", level: 42 },
      { speciesId: "fernwhisk", level: 43 },
    ],
    rewardCoins: 480,
    rewardBadgeId: "badge_lantern",
  },

  // ============ REGION 4: CINDERSTEPPE BASIN ============
  {
    id: "tr_r4_kellan",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_mesas",
    role: "gatekeeper",
    displayName: "Canyon Scout Kellan",
    title: "Redrock Trail Guard",
    visualKind: "canyon_scout_m",
    portraitId: "canyon_kellan",
    x: -42,
    z: 54,
    yaw: Math.PI,
    guardsRoute: { destination: "tr_r4_rook", location: "on the Redrock Mesa trail" },
    lineOfSightRadius: 12,
    introLine: "Hold up, traveler! The sandstone switchbacks past Redrock Outpost scorch unprepared squads. Show me your desert grit first!",
    victoryLine: "Solid heat tolerance and sharp commands! The Terracotta Mesas trail is all yours.",
    defeatLine: "The canyon heat caught your squad off balance! Rest at Redrock Outpost and climb back out stronger.",
    postDefeatLine: "Bellows Guard Bren holds the Amber Gorge bridge ahead. Check the northwest mesas too if that gate is locked tight.",
    team: [
      { speciesId: "cindermole", level: 40 },
      { speciesId: "cindernewt", level: 41 },
      { speciesId: "clinket", level: 42 },
    ],
    rewardCoins: 240,
  },
  {
    id: "tr_r4_nora",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_mesas",
    role: "optional",
    displayName: "Mesa Climber Nora",
    title: "Sun Mesa Explorer",
    visualKind: "mesa_climber_f",
    portraitId: "mesa_nora",
    x: -66,
    z: -24,
    yaw: 0.5,
    introLine: "Not many explorers trek this far up the Sun Mesa ledges! Let us test our squads beneath the red sandstone spires!",
    victoryLine: "What a climb and what a battle! Push northwest from here to reach the ancient Sun Mesa Shrine.",
    defeatLine: "The high mesas belong to my canyon squad! Patch up at Redrock Outpost and come back for another round.",
    postDefeatLine: "Golden Sun Amber glints along the rim just north of here, and the Sun Mesa Shrine holds a heavy gorge winch handle!",
    team: [
      { speciesId: "dunecko", level: 41 },
      { speciesId: "coalback", level: 42 },
      { speciesId: "ashwing", level: 43 },
    ],
    rewardCoins: 245,
  },
  {
    id: "tr_r4_bren",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_mesas",
    role: "gatekeeper",
    displayName: "Bellows Guard Bren",
    title: "Gorge Bridge Keeper",
    visualKind: "canyon_scout_m",
    portraitId: "bellows_bren",
    x: -9.5,
    z: 28,
    yaw: 0.36,
    guardsRoute: { destination: "tr_r4_rook", location: "at the Amber Gorge bridge" },
    lineOfSightRadius: 5.8,
    introLine: "You got the Gorge Span cranked open! Now prove your team can take the heat of Amber Gorge!",
    victoryLine: "Right through my furnace wall! Cross into Amber Gorge, and keep your guard up around the quarry.",
    defeatLine: "Too hot to handle! Rest at Redrock Outpost and bring cooler counters back to the bridge.",
    postDefeatLine: "Stray Crown miners took over the Amber Gorge quarry ahead. Captain Rook himself is running the dig!",
    team: [
      { speciesId: "coalback", level: 42 },
      { speciesId: "clangor", level: 43 },
      { speciesId: "ashwing", level: 44 },
    ],
    rewardCoins: 260,
  },
  {
    id: "tr_r4_sable",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_gorge",
    role: "optional",
    displayName: "Ridge Tracker Sable",
    title: "Basalt Ridge Scout",
    visualKind: "mesa_climber_f",
    portraitId: "ridge_sable",
    x: 68,
    z: 46,
    yaw: -0.9,
    introLine: "You tracked all the way out to Basalt Ridge where rare desert hunters prowl! Ready for a real clash?",
    victoryLine: "Clean reads against my rarest basin partners! Check the ridge crest behind me for the Stray Crown quarry seal.",
    defeatLine: "Basalt Ridge bites back hard! Heal at the Amber Gorge campfire and climb back up anytime.",
    postDefeatLine: "Water and Ground moves punish Fire and Steel Wildlings all across Cindersteppe Basin.",
    team: [
      { speciesId: "scorpire", level: 43 },
      { speciesId: "coalback", level: 44 },
      { speciesId: "miragynx", level: 45 },
    ],
    rewardCoins: 270,
  },
  {
    id: "tr_r4_grunt4a",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_gorge",
    role: "villain_grunt",
    displayName: "Stray Crown Miner",
    title: "Stray Crown",
    visualKind: "stray_grunt",
    portraitId: "stray_grunt",
    x: 26,
    z: 6,
    yaw: 1.1,
    guardsRoute: { destination: "tr_r4_rook", location: "at the Amber Gorge quarry" },
    lineOfSightRadius: 6,
    introLine: "Back off, Institute pest! Captain Rook locked down the Amber Gorge quarry and nobody gets near our dig!",
    victoryLine: "Ack! Sound the quarry horn! That Beacon Town kid broke right through our outer line!",
    defeatLine: "Heh! Turn around and march right back across the bridge!",
    postDefeatLine: "Even if you get past me, the quarry stockade stays locked without our gate seal from Basalt Ridge!",
    team: [
      { speciesId: "cindermole", level: 43 },
      { speciesId: "clangor", level: 44 },
      { speciesId: "scorpire", level: 45 },
    ],
    rewardCoins: 255,
  },
  {
    id: "tr_r4_grunt4b",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_gorge",
    role: "villain_grunt",
    displayName: "Stray Crown Heavy",
    title: "Stray Crown",
    visualKind: "stray_grunt",
    portraitId: "stray_grunt",
    x: 40,
    z: -10,
    yaw: -2.2,
    lineOfSightRadius: 6,
    introLine: "You unlocked the stockade gate?! Big mistake! Captain Rook put me here to flatten anyone who steps into the pit!",
    victoryLine: "No way! Captain Rook, the Institute challenger just smashed straight through the quarry guard!",
    defeatLine: "Haha! Nobody storms Captain Rook's quarry and walks away standing!",
    postDefeatLine: "Captain Rook is waiting right up on the amber ledge. Good luck standing against his real squad.",
    team: [
      { speciesId: "ashwing", level: 44 },
      { speciesId: "coalback", level: 45 },
      { speciesId: "rendmane", level: 46 },
    ],
    rewardCoins: 265,
  },
  {
    id: "tr_r4_rook",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_gorge",
    role: "villain_boss",
    displayName: "Captain Rook",
    title: "Stray Crown Commander",
    visualKind: "captain_rook",
    portraitId: "captain_rook",
    x: 52,
    z: -16,
    yaw: -2.1,
    grantsFlag: "r4_gorge_cleared",
    introLine: "So you are the Beacon Town rookie who kept tripping up Bram and Trix. I am Captain Rook, and the Starfall Citadel belongs to whoever seizes the Way Keys first. Show me if you can survive my real squad!",
    victoryLine: "Hmph. Stronger than my lieutenants claimed. Keep this amber quarry for now, explorer. We already have what we need for Frostspire Peaks!",
    defeatLine: "Outclassed from the very first turn! Heal your squad and bring real strength if you dare face me again.",
    postDefeatLine: "Go earn Forgemaster Torin's Emberstone Badge if you can. The Stray Crown will be waiting beyond the snows of Frostspire Peaks.",
    team: [
      { speciesId: "scorpire", level: 45 },
      { speciesId: "nighttalon", level: 46 },
      { speciesId: "magmadillo", level: 47 },
      { speciesId: "infernyx", level: 48 },
    ],
    rewardCoins: 380,
  },
  {
    id: "tr_r4_rival4",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_gorge",
    role: "rival",
    displayName: { boy: "Flint", girl: "Briar" },
    title: "Rival Explorer",
    visualKind: { boy: "rival_flint", girl: "rival_briar" },
    portraitId: { boy: "rival_flint", girl: "rival_briar" },
    x: 42,
    z: -36,
    yaw: 0.4,
    lineOfSightRadius: 12,
    grantsFlag: "rival_r4_done",
    introLine: "Hold it right there! You actually went toe to toe with Captain Rook and came out on top?! I trained my five Wildling squad across every mesa in this basin, and I am NOT letting you step into The Obsidian Forge ahead of me!",
    victoryLine: "Argh, alright, you really are built different! Go show Forgemaster Torin what Beacon Town explorers can do!",
    defeatLine: "Hah! Finally beat you in the desert heat! Patch up at camp and come back when you can match my pace!",
    postDefeatLine: "Ramp Warden Dante watches the Obsidian Forge Ramp northeast of here. Grab the Forge Igniter from East Rim Spire if his gate is still sealed!",
    team: [
      { speciesId: "ashwing", level: 46 },
      { speciesId: "clangor", level: 47 },
      { speciesId: "miragynx", level: 47 },
      { speciesId: "barklynx", level: 48 },
      { speciesId: "infernyx", level: 49 },
    ],
    rewardCoins: 330,
  },
  {
    id: "tr_r4_dante",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_gorge",
    role: "gatekeeper",
    displayName: "Ramp Warden Dante",
    title: "Obsidian Ramp Guard",
    visualKind: "forge_guard_m",
    portraitId: "ramp_dante",
    x: 67,
    z: -61,
    yaw: Math.PI / 4,
    guardsRoute: { destination: "tr_r4_torin", location: "on the Obsidian Forge ramp" },
    requiresFlag: "r4_gorge_cleared",
    lineOfSightRadius: 10,
    introLine: "You drove Captain Rook out of Amber Gorge and lit the Forge Igniter! Now prove your team will not melt on the Obsidian Ramp!",
    victoryLine: "Steadfast and blazing bright! Inside The Obsidian Forge, best all three Forge Apprentices and pump both bellows pedestals to face Forgemaster Torin.",
    defeatLine: "The furnace draft knocked your squad back! Rest at the Forge Approach campfire and climb back up.",
    postDefeatLine: "Defeat Apprentice Ember, Apprentice Flintsmith, and Apprentice Kora and activate both Forge Bellows inside the hearth.",
    team: [
      { speciesId: "coalback", level: 47 },
      { speciesId: "clangor", level: 48 },
      { speciesId: "volcadrake", level: 49 },
    ],
    rewardCoins: 290,
  },
  {
    id: "tr_r4_ember",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_sanctum",
    role: "sanctum_apprentice",
    displayName: "Apprentice Ember",
    title: "Forge Apprentice",
    visualKind: "forge_apprentice_f",
    portraitId: "forge_ember",
    x: 74,
    z: -70,
    yaw: -2.3,
    introLine: "Welcome to The Obsidian Forge! I keep the smelter coals burning white hot. Let us see how your squad handles real furnace heat!",
    victoryLine: "Sharp rhythm and cool focus! You tempered your way straight past my flames.",
    defeatLine: "Too fierce by the hearth! Rest up and step back onto the basalt floor anytime.",
    postDefeatLine: "Pump both Forge Bellows pedestals and clear all three apprentices before challenging Forgemaster Torin.",
    team: [
      { speciesId: "ashwing", level: 47 },
      { speciesId: "coalback", level: 48 },
      { speciesId: "magmadillo", level: 49 },
    ],
    rewardCoins: 300,
  },
  {
    id: "tr_r4_flintsmith",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_sanctum",
    role: "sanctum_apprentice",
    displayName: "Apprentice Flintsmith",
    title: "Forge Apprentice",
    visualKind: "forge_guard_m",
    portraitId: "forge_flintsmith",
    x: 90,
    z: -66,
    yaw: -2.6,
    introLine: "Every hammer strike inside The Obsidian Forge rings true! Show me if your team can stand against forged steel!",
    victoryLine: "Clean ring of victory! Your squad shattered my anvil guard without a dent.",
    defeatLine: "Iron holds firm against careless hits! Regroup at camp and swing back harder.",
    postDefeatLine: "Forgemaster Torin's Anvilon hits like a falling meteor. Keep Fire, Ground, or Fighting moves ready!",
    team: [
      { speciesId: "clangor", level: 48 },
      { speciesId: "scorpire", level: 49 },
      { speciesId: "anvilon", level: 50 },
    ],
    rewardCoins: 310,
  },
  {
    id: "tr_r4_kora",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_sanctum",
    role: "sanctum_apprentice",
    displayName: "Apprentice Kora",
    title: "Forge Apprentice",
    visualKind: "forge_apprentice_f",
    portraitId: "forge_kora",
    x: 78,
    z: -88,
    yaw: -1.6,
    introLine: "Heat shapes metal, and pressure shapes champions. Step up and face the final apprentice of The Obsidian Forge!",
    victoryLine: "Masterwork battling! Both the flames and the steel bow to your command.",
    defeatLine: "Close to the boiling point! Patch up your team and test my forge guard again.",
    postDefeatLine: "Forgemaster Torin waits right beside the central hearth once both bellows pedestals are stoked!",
    team: [
      { speciesId: "miragynx", level: 48 },
      { speciesId: "magmadillo", level: 49 },
      { speciesId: "volcadrake", level: 50 },
    ],
    rewardCoins: 320,
  },
  {
    id: "tr_r4_torin",
    zoneId: "r4_cindersteppe",
    regionId: "r4_cindersteppe",
    subAreaId: "r4_sanctum",
    role: "warden",
    displayName: "Forgemaster Torin",
    title: "Cindersteppe Sanctum Warden",
    visualKind: "forgemaster_torin",
    portraitId: "forgemaster_torin",
    x: 84,
    z: -78,
    yaw: -2.3,
    requiresPuzzleFlags: ["bellows_r4_1", "bellows_r4_2"],
    grantsFlag: "town_upgrade_forge_anvil",
    introLine: "Welcome to The Obsidian Forge, challenger! You routed Captain Rook, stoked my bellows, and bested all three of my apprentices. Now step to the anvil and test your mettle against my full five Wildling forge team!",
    victoryLine: "Bellows and starfire, what a masterwork clash! Take the Emberstone Badge and the Frost Way Key. You have proven your team can stand against anything the Wildreach holds!",
    defeatLine: "Ha! Sparks flew off every single turn! Rest up at the approach camp and step back to my hearth for round two!",
    postDefeatLine: "With four Frontier Badges blazing on your coat, the Frostspire Way Arch awaits beyond our northern rim!",
    team: [
      { speciesId: "miragynx", level: 48 },
      { speciesId: "craghorn", level: 49 },
      { speciesId: "volcadrake", level: 49 },
      { speciesId: "magmadillo", level: 50 },
      { speciesId: "anvilon", level: 51 },
    ],
    rewardCoins: 600,
    rewardBadgeId: "badge_emberstone",
  },

  // ============ REGION 5: FROSTSPIRE PEAKS ============
  {
    id: "tr_r5_bjorn",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_mirrorlake",
    role: "gatekeeper",
    displayName: "Trail Scout Bjorn",
    title: "Mirrorlake Trail Scout",
    visualKind: "alpine_scout_m",
    portraitId: "scout_bjorn",
    x: -42,
    z: 54,
    yaw: Math.PI,
    guardsRoute: { destination: "tr_r5_bram_trix_5", location: "on the Mirrorlake Pass trail" },
    lineOfSightRadius: 12,
    introLine: "Hold steady past Glacier Watch Outpost! The frozen trails of Mirrorlake Pass bite hard if your squad is not ready for alpine cold!",
    victoryLine: "Crisp footwork and sharp calls! You handle Frostspire snow like a veteran mountaineer.",
    defeatLine: "The mountain chill caught your squad off guard! Warm up by the Glacier Watch Outpost campfire and come back strong.",
    postDefeatLine: "Icebridge Keeper Halvor watches the frozen span east of here. Hike northwest toward the Starlight Shrine if his icebridge winch crank is missing.",
    team: [
      { speciesId: "snowdle", level: 48 },
      { speciesId: "snowtusk", level: 49 },
      { speciesId: "snowyn", level: 50 },
    ],
    rewardCoins: 300,
  },
  {
    id: "tr_r5_ingrid",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_mirrorlake",
    role: "optional",
    displayName: "Glacier Hiker Ingrid",
    title: "Starlight Ridge Hiker",
    visualKind: "alpine_hiker_f",
    portraitId: "hiker_ingrid",
    x: -66,
    z: -24,
    yaw: 0.5,
    introLine: "Few explorers climb all the way up this snowy northwest ridge! Let us trade blows beneath the northern aurora!",
    victoryLine: "Brilliant climbing and sharper tactics! Push northwest from here to find the ancient Starlight Shrine.",
    defeatLine: "My alpine ridge team held the high ground today! Rest up at Glacier Watch Outpost and climb back for round two.",
    postDefeatLine: "A glowing Glacier Aurora Prism rests along the ledge north of here, and the Starlight Shrine holds the missing Icebridge Winch Crank!",
    team: [
      { speciesId: "frostcrest", level: 49 },
      { speciesId: "frosthide", level: 50 },
      { speciesId: "mirrormink", level: 51 },
    ],
    rewardCoins: 310,
  },
  {
    id: "tr_r5_halvor",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_mirrorlake",
    role: "gatekeeper",
    displayName: "Icebridge Keeper Halvor",
    title: "Mirrorlake Bridge Keeper",
    visualKind: "keeper_halvor",
    portraitId: "keeper_halvor",
    x: -9.5,
    z: 28,
    yaw: 0.36,
    guardsRoute: { destination: "tr_r5_bram_trix_5", location: "at the Mirrorlake Icebridge" },
    lineOfSightRadius: 5.8,
    introLine: "You hauled the Icebridge Winch Crank down from the Starlight Shrine and unlocked my span! Now prove your squad can brave Crystal Gorge!",
    victoryLine: "Steady as glacier bedrock! Cross straight into Crystal Gorge, and watch out for purple scarves around the ice camp.",
    defeatLine: "Frozen right in your tracks! Warm up at Glacier Watch Outpost and return with Fire or Fighting counters.",
    postDefeatLine: "Bram and Trix set up a Stray Crown ice camp deep inside Crystal Gorge. They stole the Aurora Observatory Star Lens!",
    team: [
      { speciesId: "frostcrest", level: 50 },
      { speciesId: "frosthide", level: 51 },
      { speciesId: "aurorane", level: 52 },
    ],
    rewardCoins: 320,
  },
  {
    id: "tr_r5_nils",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_glacier",
    role: "optional",
    displayName: "Aurora Tracker Nils",
    title: "Icicle Overlook Tracker",
    visualKind: "alpine_scout_m",
    portraitId: "tracker_nils",
    x: 68,
    z: 46,
    yaw: -0.9,
    introLine: "You tracked all the way out to Icicle Overlook where rare ghost and mirage Ice Wildlings prowl! Ready for an alpine test?",
    victoryLine: "Unbelievable reads against my rarest Frostspire partners! Grab the Crystal Glacier Key gleaming on the overlook crest behind me.",
    defeatLine: "Icicle Overlook freezes careless squads solid! Rest by the Crystal Gorge campfire and hike back up anytime.",
    postDefeatLine: "Fire, Steel, Rock, and Fighting moves hit Ice Wildlings super hard across the peaks.",
    team: [
      { speciesId: "rimeshade", level: 50 },
      { speciesId: "aurorane", level: 51 },
      { speciesId: "mirrormink", level: 52 },
    ],
    rewardCoins: 330,
  },
  {
    id: "tr_r5_grunt5a",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_glacier",
    role: "villain_grunt",
    displayName: "Stray Crown Raider",
    title: "Stray Crown",
    visualKind: "stray_grunt",
    portraitId: "stray_grunt",
    x: 26,
    z: 6,
    yaw: 1.1,
    guardsRoute: { destination: "tr_r5_bram_trix_5", location: "at the Crystal Gorge ice camp" },
    lineOfSightRadius: 6,
    introLine: "Freeze right there, Institute scout! Lieutenants Bram and Trix fortified this Crystal Gorge ice camp and nobody gets near our prize!",
    victoryLine: "Gah! Blow the alpine horn! That Beacon Town explorer just cracked our outer frost watch!",
    defeatLine: "Heh! Turn right around and march back across the icebridge!",
    postDefeatLine: "Even if you beat me, our Ice Scout and Lieutenants Bram and Trix are dug in deep ahead with the stolen Star Lens!",
    team: [
      { speciesId: "frosthide", level: 50 },
      { speciesId: "clangor", level: 51 },
      { speciesId: "rimeshade", level: 52 },
    ],
    rewardCoins: 315,
  },
  {
    id: "tr_r5_grunt5b",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_glacier",
    role: "villain_grunt",
    displayName: "Stray Crown Ice Scout",
    title: "Stray Crown",
    visualKind: "stray_grunt",
    portraitId: "stray_grunt",
    x: 38,
    z: -6,
    yaw: -2.2,
    lineOfSightRadius: 6,
    introLine: "You pushed straight through the snow drifts to our camp perimeter?! No way you are taking the Aurora Star Lens away from Bram and Trix!",
    victoryLine: "No way! Lieutenants Bram and Trix, the Institute challenger just smashed straight into the ice camp!",
    defeatLine: "Haha! Stopped cold in Crystal Gorge!",
    postDefeatLine: "Bram and Trix are waiting right ahead at the camp banner with their strongest evolved Frostspire team yet!",
    team: [
      { speciesId: "frostcrest", level: 51 },
      { speciesId: "scorpire", level: 52 },
      { speciesId: "mirrormink", level: 53 },
    ],
    rewardCoins: 325,
  },
  {
    id: "tr_r5_bram_trix_5",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_glacier",
    role: "villain_boss",
    displayName: "Bram & Trix",
    title: "Stray Crown Lieutenants",
    visualKind: "stray_bram",
    portraitId: "stray_duo",
    x: 52,
    z: -16,
    yaw: -2.1,
    grantsFlag: "r5_camp_cleared",
    introLine: "Bram and Trix reporting for our grand Frostspire showdown! Captain Rook ordered us to hold the Aurora Star Lens at all costs, and we trained our mightiest glacier squad to settle every score right here!",
    victoryLine: "Impossible! Even Glaciadon and Emperime could not hold you back! Take the Aurora Star Lens, explorer. We are packing up this frost camp for good!",
    defeatLine: "Boom! Frostspire belongs to the Stray Crown today! Warm up at camp and march back if you want another clash!",
    postDefeatLine: "Go grab the Aurora Star Lens and climb to The Aurora Observatory. Captain Rook will be waiting for you above the clouds at Starfall Citadel!",
    team: [
      { speciesId: "rimeshade", level: 51 },
      { speciesId: "barklynx", level: 52 },
      { speciesId: "glaciadon", level: 53 },
      { speciesId: "emperime", level: 54 },
    ],
    rewardCoins: 440,
  },
  {
    id: "tr_r5_rival5",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_glacier",
    role: "rival",
    displayName: { boy: "Flint", girl: "Briar" },
    title: "Rival Explorer",
    visualKind: { boy: "rival_flint", girl: "rival_briar" },
    portraitId: { boy: "rival_flint", girl: "rival_briar" },
    x: 42,
    z: -36,
    yaw: 0.4,
    lineOfSightRadius: 12,
    grantsFlag: "rival_r5_done",
    introLine: "Surprise! Thought you could unlock the Crystal Glacier Pass and sneak up to The Aurora Observatory without running into me? I trained my ultimate five Wildling squad across five regions for this exact rematch!",
    victoryLine: "Unbelievable! Five regions from Beacon Town to Frostspire Peaks and you still edge me out! Go claim that fifth badge and light up the Grand Compass!",
    defeatLine: "Hah! Finally beat you in the summit snow! Patch up at camp and catch up when you are ready!",
    postDefeatLine: "Observatory Guard Valen watches the final frost steps northeast of here. Bring the Aurora Star Lens from the Stray Crown ice camp if his gate is still sealed!",
    team: [
      { speciesId: "aurorane", level: 51 },
      { speciesId: "mirrormink", level: 52 },
      { speciesId: "volcadrake", level: 52 },
      { speciesId: "emperime", level: 53 },
      { speciesId: "infernyx", level: 54 },
    ],
    rewardCoins: 390,
  },
  {
    id: "tr_r5_valen",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_glacier",
    role: "gatekeeper",
    displayName: "Observatory Guard Valen",
    title: "Aurora Gate Warden",
    visualKind: "guard_valen",
    portraitId: "guard_valen",
    x: 64,
    z: -58,
    yaw: Math.PI / 4,
    guardsRoute: { destination: "tr_r5_astrid", location: "on the Aurora Observatory approach" },
    requiresFlag: "r5_camp_cleared",
    lineOfSightRadius: 10,
    introLine: "You routed Bram and Trix from Crystal Gorge and brought back our Aurora Star Lens! Now prove your team can endure the summit chill on my watch!",
    victoryLine: "Clear as starlight and sharp as glacier steel! Inside The Aurora Observatory, best all three apprentices and align both Aurora Prisms to face Warden Astrid.",
    defeatLine: "The high mountain gale pushed your squad back! Rest at the Observatory Approach campfire and climb back up.",
    postDefeatLine: "Defeat Apprentice Lyra, Apprentice Orion, and Apprentice Nova and ignite both Aurora Prism pedestals inside the dome.",
    team: [
      { speciesId: "frosthide", level: 51 },
      { speciesId: "mirrormink", level: 52 },
      { speciesId: "glaciadon", level: 53 },
    ],
    rewardCoins: 350,
  },
  {
    id: "tr_r5_lyra",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_sanctum",
    role: "sanctum_apprentice",
    displayName: "Apprentice Lyra",
    title: "Observatory Apprentice",
    visualKind: "star_apprentice_f",
    portraitId: "star_lyra",
    x: 70,
    z: -70,
    yaw: -2.3,
    introLine: "Welcome beneath the dome of The Aurora Observatory! I chart every shimmering ribbon across the winter sky. Show me your squad's brightest spark!",
    victoryLine: "Radiant commands! Your Wildlings danced right through my icy mirror traps.",
    defeatLine: "Dazzled by the aurora light! Rest by the approach campfire and return whenever you are ready.",
    postDefeatLine: "Align both Aurora Prism pedestals and clear all three Observatory Apprentices before challenging Warden Astrid.",
    team: [
      { speciesId: "aurorane", level: 52 },
      { speciesId: "mirrormink", level: 53 },
      { speciesId: "emperime", level: 54 },
    ],
    rewardCoins: 360,
  },
  {
    id: "tr_r5_orion",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_sanctum",
    role: "sanctum_apprentice",
    displayName: "Apprentice Orion",
    title: "Observatory Apprentice",
    visualKind: "alpine_scout_m",
    portraitId: "star_orion",
    x: 88,
    z: -66,
    yaw: -2.6,
    introLine: "Deep winter patience shapes the toughest teams on Frostspire Peaks! Step forward and test your tactics against my glacier guard!",
    victoryLine: "Clean breakthrough! Not even my Glaciadon could hold your momentum back.",
    defeatLine: "Solid permafrost held the observatory floor today! Patch up your team and challenge me again.",
    postDefeatLine: "Warden Astrid's signature ace Borealux blends Ice and Fairy power. Steel and Fire moves hit it super hard!",
    team: [
      { speciesId: "frosthide", level: 52 },
      { speciesId: "rimeshade", level: 53 },
      { speciesId: "glaciadon", level: 54 },
    ],
    rewardCoins: 370,
  },
  {
    id: "tr_r5_nova",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_sanctum",
    role: "sanctum_apprentice",
    displayName: "Apprentice Nova",
    title: "Observatory Apprentice",
    visualKind: "star_apprentice_f",
    portraitId: "star_nova",
    x: 76,
    z: -88,
    yaw: -1.6,
    introLine: "You stand at the roof of the Wildreach beneath the northern lights. Best my final apprentice squad to earn an audience with Warden Astrid!",
    victoryLine: "Starlight brilliance! Every prism in the dome shines brighter after a clash like that.",
    defeatLine: "So close to the summit stars! Regroup at camp and step back beneath the aurora.",
    postDefeatLine: "Warden Astrid awaits at the heart of The Aurora Observatory once both Aurora Prisms are aligned!",
    team: [
      { speciesId: "mirrormink", level: 53 },
      { speciesId: "emperime", level: 54 },
      { speciesId: "borealux", level: 55 },
    ],
    rewardCoins: 380,
  },
  {
    id: "tr_r5_astrid",
    zoneId: "r5_frostspire",
    regionId: "r5_frostspire",
    subAreaId: "r5_sanctum",
    role: "warden",
    displayName: "Warden Astrid",
    title: "Frostspire Sanctum Warden",
    visualKind: "warden_astrid",
    portraitId: "warden_astrid",
    x: 84,
    z: -78,
    yaw: -2.3,
    requiresPuzzleFlags: ["prism_r5_1", "prism_r5_2"],
    grantsFlag: "town_upgrade_aurora_spire",
    introLine: "Welcome to The Aurora Observatory, challenger. You freed Crystal Gorge from the Stray Crown, aligned both Aurora Prisms, and outshone all three of my apprentices. Now face Borealux and my full five Wildling summit team!",
    victoryLine: "Breathtaking under the northern lights! The Starfrost Badge and the final Grand Compass Shard are yours! Carry them home to Beacon Town to light the fifth and final socket on the Grand Compass for Starfall Citadel!",
    defeatLine: "A luminous battle against the winter sky! Rest at the approach camp and step back beneath my dome for round two.",
    postDefeatLine: "Five Frontier Badges shine on your coat! Return to Beacon Town to light the fifth and final socket on the Grand Compass and awaken Starfall Citadel!",
    team: [
      { speciesId: "mirrormink", level: 53 },
      { speciesId: "rimeshade", level: 54 },
      { speciesId: "emperime", level: 54 },
      { speciesId: "glaciadon", level: 55 },
      { speciesId: "borealux", level: 56 },
    ],
    rewardCoins: 720,
    rewardBadgeId: "badge_starfrost",
  },

  // ============ REGION 6: STARFALL CITADEL ============
  {
    id: "tr_c1_iris",
    zoneId: "c1_starfall_citadel",
    regionId: "c1_starfall_citadel",
    subAreaId: "c1_sunburst",
    role: "optional",
    displayName: "Citadel Acolyte Iris",
    title: "Sunburst Cloister Acolyte",
    visualKind: "acolyte_iris",
    portraitId: "acolyte_iris",
    x: -56,
    z: 30,
    yaw: 0.7,
    introLine: "Welcome to the golden walkways of Sunburst Cloister! Let us see if a five badge challenger from Beacon Town can keep pace with my cloud born Wildlings!",
    victoryLine: "Radiant footwork and sharp calls! You read every airy dodge my squad tried.",
    defeatLine: "The high citadel wind swept that round away! Rest by the Sunburst Cloister campfire and climb back in.",
    postDefeatLine: "Sun Sage Aurelia keeps watch near the Sun Constellation Seal deeper in the cloister. Stray Crown stragglers are still camped along the west archways too!",
    team: [
      { speciesId: "nebuleap", level: 56 },
      { speciesId: "astragale", level: 57 },
      { speciesId: "chronobell", level: 58 },
    ],
    rewardCoins: 420,
  },
  {
    id: "tr_c1_grunt6a",
    zoneId: "c1_starfall_citadel",
    regionId: "c1_starfall_citadel",
    subAreaId: "c1_sunburst",
    role: "villain_grunt",
    displayName: "Stray Crown Ace",
    title: "Stray Crown",
    visualKind: "stray_grunt",
    portraitId: "stray_grunt",
    x: -82,
    z: 8,
    yaw: 1.4,
    lineOfSightRadius: 7,
    introLine: "Hold it right there, Beacon Town! Captain Rook is already waiting atop The Starfall Dais, and nobody reaches the Sun Constellation Seal without getting through our elite sky crew!",
    victoryLine: "Whoa, even my Astravern could not hold the parapet! Go on, Bram and Trix are just up the terrace waiting for one last showdown!",
    defeatLine: "Heh! Stray Crown aces do not fold above the clouds! Patch up at camp and try again!",
    postDefeatLine: "Bram and Trix told us not to pick any more cheap fights after Frostspire, just test whether you are truly ready for Captain Rook.",
    team: [
      { speciesId: "scorpire", level: 57 },
      { speciesId: "anvilon", level: 58 },
      { speciesId: "astravern", level: 59 },
    ],
    rewardCoins: 430,
  },
  {
    id: "tr_c1_bram_trix",
    zoneId: "c1_starfall_citadel",
    regionId: "c1_starfall_citadel",
    subAreaId: "c1_sunburst",
    role: "villain_boss",
    displayName: "Bram & Trix",
    title: "Stray Crown Lieutenants",
    visualKind: "stray_bram",
    portraitId: "stray_duo",
    x: -88,
    z: -6,
    yaw: 0.3,
    grantsFlag: "c1_bram_trix_farewell",
    introLine: "Well well well! From the Old Windmill all the way above the clouds, here we are one last time! No stolen gadgets, no sneaky traps, just Bram and Trix giving our favorite rival one final full strength sendoff!",
    victoryLine: "Hahaha! Six zones in a row and you STILL knock us flat! Take our salute, champion. Go claim the Sun Seal and knock Captain Rook's hat clean off!",
    defeatLine: "WAIT A SECOND! DID WE ACTUALLY WIN ONE?! Rest at camp and hurry back before we faint from shock!",
    postDefeatLine: "Once you beat Captain Rook, we are retiring from Stray Crown grumbling and launching our own sky explorer crew out on the Skybound Isles. See you in Chapter Two!",
    team: [
      { speciesId: "magmadillo", level: 58 },
      { speciesId: "glaciadon", level: 59 },
      { speciesId: "heliogrif", level: 59 },
      { speciesId: "emperime", level: 60 },
    ],
    rewardCoins: 500,
  },
  {
    id: "tr_c1_aurelia",
    zoneId: "c1_starfall_citadel",
    regionId: "c1_starfall_citadel",
    subAreaId: "c1_sunburst",
    role: "optional",
    displayName: "Sun Sage Aurelia",
    title: "Keeper of the Sun Seal",
    visualKind: "sage_aurelia",
    portraitId: "sage_aurelia",
    x: -92,
    z: -14,
    yaw: 0.5,
    introLine: "Sunlight warms marble and steel alike atop Sunburst Cloister. I am Sun Sage Aurelia, keeper of the Sun Constellation Seal. Show me your squad shines bright enough to awaken it!",
    victoryLine: "Dazzling resolve! Not even Solarex could outshine your bond. Step behind my shrine and claim the Sun Constellation Seal!",
    defeatLine: "Solar thunder strikes hard at this altitude! Warm up at the Sunburst Cloister campfire and return when ready.",
    postDefeatLine: "With the Sun Constellation Seal glowing in your pack, seek the Moon Seal across Prism Observatory and the Comet Seal in the Central Skycourt.",
    team: [
      { speciesId: "heliogrif", level: 59 },
      { speciesId: "volcadrake", level: 60 },
      { speciesId: "solarex", level: 61 },
    ],
    rewardCoins: 540,
  },
  {
    id: "tr_c1_cyrus",
    zoneId: "c1_starfall_citadel",
    regionId: "c1_starfall_citadel",
    subAreaId: "c1_prism_spire",
    role: "optional",
    displayName: "Citadel Acolyte Cyrus",
    title: "Prism Observatory Acolyte",
    visualKind: "acolyte_cyrus",
    portraitId: "acolyte_cyrus",
    x: 56,
    z: 30,
    yaw: -0.7,
    introLine: "Every lens in Prism Observatory bends starlight into clear geometry! I am Acolyte Cyrus. Step onto the marble terrace and test your strategy against my astral partners!",
    victoryLine: "Clean angles and fearless timing! You solved my whole formation in minutes.",
    defeatLine: "My prism line held firm today! Rest by the Prism Observatory campfire and step right back up.",
    postDefeatLine: "Moon Sage Vesper watches over the Moon Constellation Seal deeper east, and your old rival was spotted darting across the East Starbridge too!",
    team: [
      { speciesId: "solcub", level: 56 },
      { speciesId: "cosmip", level: 57 },
      { speciesId: "chronobell", level: 58 },
    ],
    rewardCoins: 420,
  },
  {
    id: "tr_c1_rival6",
    zoneId: "c1_starfall_citadel",
    regionId: "c1_starfall_citadel",
    subAreaId: "c1_prism_spire",
    role: "rival",
    displayName: { boy: "Flint", girl: "Briar" },
    title: "Rival Explorer",
    visualKind: { boy: "rival_flint", girl: "rival_briar" },
    portraitId: { boy: "rival_flint", girl: "rival_briar" },
    x: 52,
    z: 12,
    yaw: -0.5,
    lineOfSightRadius: 12,
    grantsFlag: "rival_c1_done",
    introLine: "Gotcha! Did you really think you could cross the East Starbridge to Prism Observatory without our grand Chapter One championship rematch?! Every trail from Beacon Town led right here!",
    victoryLine: "Whoa... my heart is pounding! That was the greatest battle we have ever fought! Go awaken all three seals and beat Captain Rook for both of us!",
    defeatLine: "YES! I finally took the lead above the clouds! Heal up at the observatory campfire and come give me round two!",
    postDefeatLine: "Moon Sage Vesper waits right ahead with the Moon Seal. Once all three seals shine, Captain Rook is waiting up on The Starfall Dais!",
    team: [
      { speciesId: "borealux", level: 59 },
      { speciesId: "astravern", level: 60 },
      { speciesId: "solarex", level: 60 },
      { speciesId: "infernyx", level: 61 },
      { speciesId: "celestallion", level: 62 },
    ],
    rewardCoins: 560,
  },
  {
    id: "tr_c1_vesper",
    zoneId: "c1_starfall_citadel",
    regionId: "c1_starfall_citadel",
    subAreaId: "c1_prism_spire",
    role: "optional",
    displayName: "Moon Sage Vesper",
    title: "Keeper of the Moon Seal",
    visualKind: "sage_vesper",
    portraitId: "sage_vesper",
    x: 92,
    z: -14,
    yaw: -0.5,
    introLine: "Still waters and starlit glass reveal every truth in Prism Observatory. I am Moon Sage Vesper. Prove your calm and clarity to earn the Moon Constellation Seal!",
    victoryLine: "Serene and unstoppable! Even Celestallion and Lunaplume bow in respect. The Moon Constellation Seal rests just behind me.",
    defeatLine: "Moonlight rewards patience above haste! Rest by the Prism Observatory campfire and return anytime.",
    postDefeatLine: "Carry the Moon Seal safely. Remember that Dragon Wildlings resist Fire, Water, Grass, and Electric, yet bow before Ice, Fairy, and Dragon moves!",
    team: [
      { speciesId: "lunaplume", level: 59 },
      { speciesId: "mirrormink", level: 60 },
      { speciesId: "celestallion", level: 61 },
    ],
    rewardCoins: 540,
  },
  {
    id: "tr_c1_callum",
    zoneId: "c1_starfall_citadel",
    regionId: "c1_starfall_citadel",
    subAreaId: "c1_overlooks",
    role: "gatekeeper",
    displayName: "Star Knight Callum",
    title: "Keeper of the Comet Seal",
    visualKind: "knight_callum",
    portraitId: "knight_callum",
    x: 0,
    z: -14,
    yaw: 0,
    lineOfSightRadius: 10,
    introLine: "Hold steady upon the Central Starwalk, five badge challenger! I am Star Knight Callum, sworn guardian of the Comet Constellation Seal. Show me your squad can stand before true Dragon majesty!",
    victoryLine: "By the ancient stars! You stood toe to toe with Aetherion itself and never flinched! Take the Comet Constellation Seal behind me with honor!",
    defeatLine: "A dragon knight never yields the starwalk lightly! Rest up at camp and march back when your counters are ready.",
    postDefeatLine: "Once you hold the Sun, Moon, and Comet Constellation Seals together, the northern barrier to The Starfall Dais will open straight to Captain Rook!",
    team: [
      { speciesId: "chronobell", level: 60 },
      { speciesId: "astravern", level: 61 },
      { speciesId: "aetherion", level: 62 },
    ],
    rewardCoins: 580,
  },
  {
    id: "tr_c1_rook",
    zoneId: "c1_starfall_citadel",
    regionId: "c1_starfall_citadel",
    subAreaId: "c1_dais",
    role: "warden",
    displayName: "Captain Rook",
    title: "Stray Crown Commander",
    visualKind: "captain_rook",
    portraitId: "captain_rook",
    x: 0,
    z: -82,
    yaw: 0,
    grantsFlag: "c1_starfall_cleared",
    introLine: "So the Beacon Town rookie really awakened all three Constellation Seals and climbed to The Starfall Dais! For years I swore only force could shatter the Veil and open the outer skies beyond the frontier. Now face my full six Wildling championship squad led by Aetherion!",
    victoryLine: "Haha... unbelievable! You beat my strongest six Wildling squad without a single shortcut! Take the Starfall Crown, champion. You proved the outer skies belong to true explorers!",
    defeatLine: "That is the power of a commander who crossed every storm in the Wildreach! Rest by the approach campfire and climb back up to settle this!",
    postDefeatLine: "The Starfall Crown shines bright on you, champion. Report back to Professor Ares at Cloudgate Landing, because the horizon beyond the Veil is finally calling!",
    team: [
      { speciesId: "craghorn", level: 60 },
      { speciesId: "volcadrake", level: 61 },
      { speciesId: "glaciadon", level: 61 },
      { speciesId: "celestallion", level: 62 },
      { speciesId: "solarex", level: 63 },
      { speciesId: "aetherion", level: 65 },
    ],
    rewardCoins: 1000,
    rewardBadgeId: "badge_starfall",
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
    visualKind: "camp_cook",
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
    visualKind: "miller_hale",
    portraitId: "miller_hale",
    x: 154,
    z: 82,
    yaw: -0.8,
    role: "quest_giver",
    questId: "q_silent_windmill",
  },
  {
    id: "old_sal",
    zoneId: "r2_driftglass",
    name: "Ferryman Old Sal",
    title: "Saltpray Post",
    visualKind: "old_sal",
    portraitId: "old_sal",
    x: -128,
    z: -4,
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
    x: -112,
    z: 16,
    yaw: -0.6,
    role: "merchant",
    questId: "q_seaglass_lanterns",
  },
  {
    id: "npc_keeper_soren",
    zoneId: "r3_canopy",
    name: "Keeper Soren",
    title: "Fernhollow Camp Keeper",
    visualKind: "keeper_soren",
    portraitId: "keeper_soren",
    x: -78,
    z: 66,
    yaw: 0.7,
    role: "quest_giver",
    questId: "q_r3_firefly_jars",
  },
  {
    id: "npc_sketcher_pip",
    zoneId: "r3_canopy",
    name: "Sketcher Pip",
    title: "Canopy Field Artist",
    visualKind: "sketcher_pip",
    portraitId: "sketcher_pip",
    x: -84,
    z: 62,
    yaw: 0.9,
    role: "quest_giver",
    questId: "q_r3_hollow_sketchbook",
  },
  {
    id: "npc_prospector_dara",
    zoneId: "r4_cindersteppe",
    name: "Prospector Dara",
    title: "Redrock Outpost Geologist",
    visualKind: "prospector_dara",
    portraitId: "prospector_dara",
    x: -80,
    z: 66,
    yaw: 0.7,
    role: "quest_giver",
    questId: "q_r4_ember_ore",
  },
  {
    id: "npc_smith_tavi",
    zoneId: "r4_cindersteppe",
    name: "Smith Tavi",
    title: "Outpost Anvil Apprentice",
    visualKind: "smith_tavi",
    portraitId: "smith_tavi",
    x: -86,
    z: 62,
    yaw: 0.9,
    role: "quest_giver",
    questId: "q_r4_sun_amber",
  },
  {
    id: "npc_astronomer_soren",
    zoneId: "r5_frostspire",
    name: "Astronomer Soren",
    title: "Glacier Watch Stargazer",
    visualKind: "astronomer_soren",
    portraitId: "astronomer_soren",
    x: -80,
    z: 66,
    yaw: 0.7,
    role: "quest_giver",
    questId: "q_r5_frost_crystals",
  },
  {
    id: "npc_guide_freya",
    zoneId: "r5_frostspire",
    name: "Mountain Guide Freya",
    title: "Frostspire Trail Guide",
    visualKind: "guide_freya",
    portraitId: "guide_freya",
    x: -86,
    z: 62,
    yaw: 0.9,
    role: "quest_giver",
    questId: "q_r5_aurora_prism",
  },
  {
    id: "npc_c1_ares",
    zoneId: "c1_starfall_citadel",
    name: "Professor Ares",
    title: "Lead Field Researcher",
    visualKind: "prof_ares",
    portraitId: "prof_ares",
    x: -10,
    z: 84,
    yaw: 0.6,
    role: "mentor",
    questId: "q_main_starfall",
  },
  {
    id: "npc_c1_celeste",
    zoneId: "c1_starfall_citadel",
    name: "Archivist Celeste",
    title: "Citadel Lore Archivist",
    visualKind: "archivist_celeste",
    portraitId: "archivist_celeste",
    x: 0,
    z: 76,
    yaw: 0,
    role: "quest_giver",
    questId: "q_c1_lore_tablets",
  },
  {
    id: "npc_c1_orin",
    zoneId: "c1_starfall_citadel",
    name: "Cloudsmith Orin",
    title: "Sky Forge Artisan",
    visualKind: "cloudsmith_orin",
    portraitId: "cloudsmith_orin",
    x: 14,
    z: 88,
    yaw: -0.6,
    role: "quest_giver",
    questId: "q_c1_sky_shards",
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
  kind: "satchel" | "berry" | "hat" | "shard" | "bottle" | "crystal";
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
    id: "col_herb_1",
    itemId: "north_herb",
    label: "Wild Mint Sprig",
    zoneId: "r1_sunmeadow",
    x: -22,
    z: -84,
    colorHex: "#49d684",
    kind: "berry",
  },
  {
    id: "col_herb_2",
    itemId: "north_herb",
    label: "Wild Mint Sprig",
    zoneId: "r1_sunmeadow",
    x: -88,
    z: -72,
    colorHex: "#49d684",
    kind: "berry",
  },
  {
    id: "col_herb_3",
    itemId: "north_herb",
    label: "Wild Mint Sprig",
    zoneId: "r1_sunmeadow",
    x: 34,
    z: -82,
    colorHex: "#49d684",
    kind: "berry",
  },
  {
    id: "col_survey_nw",
    itemId: "survey_marker",
    label: "Ancient Survey Marker",
    zoneId: "r1_sunmeadow",
    x: -134,
    z: -68,
    colorHex: "#5ce0c4",
    kind: "crystal",
  },
  {
    id: "col_survey_sw",
    itemId: "survey_marker",
    label: "Ancient Survey Marker",
    zoneId: "r1_sunmeadow",
    x: -132,
    z: 168,
    colorHex: "#5ce0c4",
    kind: "crystal",
  },
  {
    id: "col_survey_se",
    itemId: "survey_marker",
    label: "Ancient Survey Marker",
    zoneId: "r1_sunmeadow",
    x: 154,
    z: 248,
    colorHex: "#5ce0c4",
    kind: "crystal",
  },
  {
    id: "col_survey_ne",
    itemId: "survey_marker",
    label: "Ancient Survey Marker",
    zoneId: "r1_sunmeadow",
    x: 218,
    z: -42,
    colorHex: "#5ce0c4",
    kind: "crystal",
  },
  {
    id: "col_sal_hat",
    itemId: "ferryman_hat",
    label: "Old Sal's Lucky Cap",
    zoneId: "r2_driftglass",
    x: 44,
    z: 58,
    colorHex: "#2d6ea3",
    kind: "hat",
  },
  {
    id: "col_shard_1",
    itemId: "driftglass_shard",
    label: "Driftglass Shard",
    zoneId: "r2_driftglass",
    x: -64,
    z: -56,
    colorHex: "#4ce6e0",
    kind: "shard",
  },
  {
    id: "col_shard_2",
    itemId: "driftglass_shard",
    label: "Driftglass Shard",
    zoneId: "r2_driftglass",
    x: -34,
    z: -76,
    colorHex: "#4ce6e0",
    kind: "shard",
  },
  {
    id: "col_shard_3",
    itemId: "driftglass_shard",
    label: "Driftglass Shard",
    zoneId: "r2_driftglass",
    x: -38,
    z: 64,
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
    x: -68,
    z: 74,
    colorHex: "#4ce6e0",
    kind: "shard",
  },
  {
    id: "col_bottle_1",
    itemId: "message_bottle",
    label: "Drifting Message Bottle",
    zoneId: "r2_driftglass",
    x: -52,
    z: 42,
    colorHex: "#69e0c8",
    kind: "bottle",
  },
  {
    id: "col_bottle_2",
    itemId: "message_bottle",
    label: "Drifting Message Bottle",
    zoneId: "r2_driftglass",
    x: 72,
    z: -32,
    colorHex: "#69e0c8",
    kind: "bottle",
  },
  {
    id: "col_bottle_3",
    itemId: "message_bottle",
    label: "Drifting Message Bottle",
    zoneId: "r2_driftglass",
    x: 118,
    z: 42,
    colorHex: "#69e0c8",
    kind: "bottle",
  },
  {
    id: "item_firefly_jar_1",
    itemId: "firefly_jar",
    label: "Glowing Firefly Jar",
    zoneId: "r3_canopy",
    x: -46,
    z: 62,
    colorHex: "#f5d742",
    kind: "bottle",
  },
  {
    id: "item_firefly_jar_2",
    itemId: "firefly_jar",
    label: "Glowing Firefly Jar",
    zoneId: "r3_canopy",
    x: -18,
    z: 44,
    colorHex: "#f5d742",
    kind: "bottle",
  },
  {
    id: "item_firefly_jar_3",
    itemId: "firefly_jar",
    label: "Glowing Firefly Jar",
    zoneId: "r3_canopy",
    x: 28,
    z: 30,
    colorHex: "#f5d742",
    kind: "bottle",
  },
  {
    id: "item_firefly_jar_4",
    itemId: "firefly_jar",
    label: "Glowing Firefly Jar",
    zoneId: "r3_canopy",
    x: 46,
    z: -28,
    colorHex: "#f5d742",
    kind: "bottle",
  },
  {
    id: "item_hollow_sketchbook",
    itemId: "hollow_sketchbook",
    label: "Pip's Hollow Sketchbook",
    zoneId: "r3_canopy",
    x: -64,
    z: -2,
    colorHex: "#a86b3a",
    kind: "satchel",
  },
  // Progression Gate Key Collectibles
  {
    id: "col_r1_bridge_crank",
    itemId: "r1_bridge_crank",
    label: "Pebblebrook Bridge Crank",
    zoneId: "r1_sunmeadow",
    x: -136,
    z: 236,
    colorHex: "#f0b429",
    kind: "crystal",
  },
  {
    id: "col_r1_windmill_key",
    itemId: "r1_windmill_key",
    label: "Windmill Padlock Key",
    zoneId: "r1_sunmeadow",
    x: 172,
    z: 248,
    colorHex: "#f59e0b",
    kind: "crystal",
  },
  {
    id: "col_r2_pier_key_north",
    itemId: "r2_pier_key",
    label: "North Dunes Chain Key",
    zoneId: "r2_driftglass",
    x: -56,
    z: -74,
    colorHex: "#38bdf8",
    kind: "crystal",
  },
  {
    id: "col_r2_pier_key_south",
    itemId: "r2_pier_key",
    label: "Coral Strand Chain Key",
    zoneId: "r2_driftglass",
    x: -56,
    z: 86,
    colorHex: "#38bdf8",
    kind: "crystal",
  },
  {
    id: "col_r2_causeway_key",
    itemId: "r2_causeway_key",
    label: "Gull Roost Signal Key",
    zoneId: "r2_driftglass",
    x: 74,
    z: -50,
    colorHex: "#2dd4bf",
    kind: "crystal",
  },
  {
    id: "col_r3_bridge_pulley",
    itemId: "r3_bridge_pulley",
    label: "Redwood Rope Pulley",
    zoneId: "r3_canopy",
    x: -82,
    z: -72,
    colorHex: "#a3e635",
    kind: "crystal",
  },
  {
    id: "col_r3_lantern_core",
    itemId: "r3_lantern_core",
    label: "Eastbough Lantern Core",
    zoneId: "r3_canopy",
    x: 80,
    z: 42,
    colorHex: "#fbbf24",
    kind: "crystal",
  },
  // Zone 4 Scenic Quest Collectibles
  {
    id: "item_ember_ore_1",
    itemId: "ember_ore",
    label: "Glowing Ember Ore",
    zoneId: "r4_cindersteppe",
    x: -58,
    z: 36,
    colorHex: "#ff7a33",
    kind: "shard",
  },
  {
    id: "item_ember_ore_2",
    itemId: "ember_ore",
    label: "Glowing Ember Ore",
    zoneId: "r4_cindersteppe",
    x: -36,
    z: -18,
    colorHex: "#ff7a33",
    kind: "shard",
  },
  {
    id: "item_ember_ore_3",
    itemId: "ember_ore",
    label: "Glowing Ember Ore",
    zoneId: "r4_cindersteppe",
    x: 56,
    z: 34,
    colorHex: "#ff7a33",
    kind: "shard",
  },
  {
    id: "item_sun_amber",
    itemId: "sun_amber",
    label: "Golden Sun Amber",
    zoneId: "r4_cindersteppe",
    x: -74,
    z: -48,
    colorHex: "#fbbf24",
    kind: "crystal",
  },
  // Zone 4 Progression Gate Key Collectibles
  {
    id: "col_r4_gorge_winch",
    itemId: "r4_gorge_winch",
    label: "Gorge Span Winch Handle",
    zoneId: "r4_cindersteppe",
    x: -84,
    z: -74,
    colorHex: "#f97316",
    kind: "crystal",
  },
  {
    id: "col_r4_quarry_seal",
    itemId: "r4_quarry_seal",
    label: "Amber Quarry Gate Seal",
    zoneId: "r4_cindersteppe",
    x: 82,
    z: 58,
    colorHex: "#f59e0b",
    kind: "crystal",
  },
  {
    id: "col_r4_forge_igniter",
    itemId: "r4_forge_igniter",
    label: "Obsidian Forge Igniter",
    zoneId: "r4_cindersteppe",
    x: 96,
    z: 12,
    colorHex: "#ef4444",
    kind: "crystal",
  },
  // Zone 5 Scenic Quest Collectibles
  {
    id: "item_frost_crystal_1",
    itemId: "frost_crystal",
    label: "Starfrost Ice Crystal",
    zoneId: "r5_frostspire",
    x: -58,
    z: 36,
    colorHex: "#7ee8fa",
    kind: "shard",
  },
  {
    id: "item_frost_crystal_2",
    itemId: "frost_crystal",
    label: "Starfrost Ice Crystal",
    zoneId: "r5_frostspire",
    x: -36,
    z: -18,
    colorHex: "#7ee8fa",
    kind: "shard",
  },
  {
    id: "item_frost_crystal_3",
    itemId: "frost_crystal",
    label: "Starfrost Ice Crystal",
    zoneId: "r5_frostspire",
    x: 56,
    z: 34,
    colorHex: "#7ee8fa",
    kind: "shard",
  },
  {
    id: "item_aurora_prism",
    itemId: "aurora_prism_shard",
    label: "Glacier Aurora Prism",
    zoneId: "r5_frostspire",
    x: -74,
    z: -48,
    colorHex: "#c4b5fd",
    kind: "crystal",
  },
  // Zone 5 Progression Gate Key Collectibles
  {
    id: "col_r5_ice_crank",
    itemId: "r5_ice_crank",
    label: "Icebridge Winch Crank",
    zoneId: "r5_frostspire",
    x: -84,
    z: -74,
    colorHex: "#5ec2f2",
    kind: "crystal",
  },
  {
    id: "col_r5_glacier_key",
    itemId: "r5_glacier_key",
    label: "Crystal Glacier Key",
    zoneId: "r5_frostspire",
    x: 82,
    z: 58,
    colorHex: "#38bdf8",
    kind: "crystal",
  },
  {
    id: "col_r5_star_lens",
    itemId: "r5_star_lens",
    label: "Aurora Star Lens",
    zoneId: "r5_frostspire",
    x: 56,
    z: -18,
    colorHex: "#a5f3fc",
    kind: "crystal",
  },
  // Zone 6 Non-Linear Three-Seal Progression Collectibles
  {
    id: "col_c1_sun_seal",
    itemId: "c1_sun_seal",
    label: "Sun Constellation Seal",
    zoneId: "c1_starfall_citadel",
    x: -94,
    z: -18,
    colorHex: "#f5b83d",
    kind: "crystal",
  },
  {
    id: "col_c1_moon_seal",
    itemId: "c1_moon_seal",
    label: "Moon Constellation Seal",
    zoneId: "c1_starfall_citadel",
    x: 94,
    z: -18,
    colorHex: "#b89cf7",
    kind: "crystal",
  },
  {
    id: "col_c1_comet_seal",
    itemId: "c1_comet_seal",
    label: "Comet Constellation Seal",
    zoneId: "c1_starfall_citadel",
    x: 0,
    z: -24,
    colorHex: "#73d7ff",
    kind: "crystal",
  },
  // Zone 6 Starfall Lore Tablets (Archivist Celeste)
  {
    id: "col_c1_tablet_1",
    itemId: "starfall_tablet",
    label: "Starfall Lore Tablet",
    zoneId: "c1_starfall_citadel",
    x: -92,
    z: 66,
    colorHex: "#e6c36b",
    kind: "shard",
  },
  {
    id: "col_c1_tablet_2",
    itemId: "starfall_tablet",
    label: "Starfall Lore Tablet",
    zoneId: "c1_starfall_citadel",
    x: 92,
    z: 66,
    colorHex: "#e6c36b",
    kind: "shard",
  },
  {
    id: "col_c1_tablet_3",
    itemId: "starfall_tablet",
    label: "Starfall Lore Tablet",
    zoneId: "c1_starfall_citadel",
    x: -24,
    z: -12,
    colorHex: "#e6c36b",
    kind: "shard",
  },
  // Zone 6 Sky Starlight Shards (Cloudsmith Orin)
  {
    id: "col_c1_sky_shard_1",
    itemId: "sky_starlight_shard",
    label: "Sky Starlight Shard",
    zoneId: "c1_starfall_citadel",
    x: -66,
    z: 38,
    colorHex: "#8ee8ff",
    kind: "shard",
  },
  {
    id: "col_c1_sky_shard_2",
    itemId: "sky_starlight_shard",
    label: "Sky Starlight Shard",
    zoneId: "c1_starfall_citadel",
    x: 66,
    z: 38,
    colorHex: "#8ee8ff",
    kind: "shard",
  },
  {
    id: "col_c1_sky_shard_3",
    itemId: "sky_starlight_shard",
    label: "Sky Starlight Shard",
    zoneId: "c1_starfall_citadel",
    x: 24,
    z: -12,
    colorHex: "#8ee8ff",
    kind: "shard",
  },
];

export interface ProgressionGateDef {
  id: string;
  zoneId: PlayableZoneId;
  label: string;
  x: number;
  z: number;
  /** Facing orientation in radians. Gate bar spans local X (cos(yaw), -sin(yaw)); blocks along local Z (sin(yaw), cos(yaw)). */
  yaw: number;
  halfWidth: number;
  blockDepth: number;
  /** Which side of local Z (+1 or -1) is the approach side before the gate. */
  approachSign?: 1 | -1;
  requiredCollectibles: string[];
  requiredFlags?: string[];
  autoBypassTrainers?: string[];
  autoBypassFlags?: string[];
  autoBypassBadges?: BadgeId[];
  gatedTrainers?: string[];
  gatedSwitches?: string[];
  lockedSpeaker: string;
  lockedRole: string;
  lockedPortraitId?: NpcPortraitId;
  lockedLines: string[];
  unlockedBanner: string;
}

export type ProgressionGateState = Pick<
  MonsterSaveState,
  "collectedItems" | "storyFlags" | "defeatedTrainers" | "badges"
>;

export const PROGRESSION_GATES: ProgressionGateDef[] = [
  {
    id: "gate_r1_bridge",
    zoneId: "r1_sunmeadow",
    label: "Pebblebrook Bridge Gate",
    x: 47.5,
    z: 142,
    yaw: Math.PI / 2,
    halfWidth: 4.0,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r1_bridge_crank"],
    autoBypassTrainers: ["tr_r1_owen", "tr_r1_rival1", "tr_r1_bram_trix", "tr_r1_rowan"],
    autoBypassBadges: ["badge_sunleaf"],
    gatedTrainers: ["tr_r1_owen", "tr_r1_rival1"],
    lockedSpeaker: "Bridgekeeper Owen",
    lockedRole: "Pebblebrook Guardian",
    lockedPortraitId: "bridgekeeper_owen",
    lockedLines: [
      "Hold up, explorer! The heavy barrier gate across Pebblebrook Bridge is locked tight and nobody can cross east right now.",
      "A cheeky thief swiped the Pebblebrook Bridge Crank and bolted deep into the Southwest Woods past Hollow Tracker Finn. Track it down and bring it back to crank this gate open!",
    ],
    unlockedBanner:
      "You found the Pebblebrook Bridge Crank! The Pebblebrook Bridge Gate is now unlocked so you can cross east across the river!",
  },
  {
    id: "gate_r1_windmill",
    zoneId: "r1_sunmeadow",
    label: "Old Windmill Padlock Gate",
    x: 150,
    z: 105,
    yaw: Math.PI / 2,
    halfWidth: 4.5,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r1_windmill_key"],
    autoBypassTrainers: ["tr_r1_bram_trix", "tr_r1_rowan"],
    autoBypassFlags: ["r1_mill_cleared"],
    autoBypassBadges: ["badge_sunleaf"],
    gatedTrainers: ["tr_r1_grunt1", "tr_r1_bram_trix", "tr_r1_cole"],
    lockedSpeaker: "Bram & Trix",
    lockedRole: "Stray Crown Lieutenants",
    lockedPortraitId: "stray_duo",
    lockedLines: [
      "Hahaha! Nice try, Institute rookie! We chained the Old Windmill gate shut from the inside!",
      "We tossed the Windmill Padlock Key far south onto the Far South Bluffs past Bluff Scout Kira. Good luck hiking all the way down there to fetch it!",
    ],
    unlockedBanner:
      "You found the Windmill Padlock Key! The Old Windmill Padlock Gate is now unlocked, and Bram & Trix have nowhere left to hide!",
  },
  {
    id: "gate_r2_pier",
    zoneId: "r2_driftglass",
    label: "Shellwind Pier Chain Gate",
    x: -10.5,
    z: 6,
    yaw: Math.PI / 2,
    halfWidth: 4.2,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r2_pier_key_north", "col_r2_pier_key_south"],
    autoBypassTrainers: ["tr_r2_juno", "tr_r2_rival2", "tr_r2_trix", "tr_r2_mara"],
    autoBypassBadges: ["badge_tidecrest"],
    gatedTrainers: ["tr_r2_sammy", "tr_r2_juno"],
    lockedSpeaker: "Ferryman Old Sal",
    lockedRole: "Saltpray Post",
    lockedPortraitId: "old_sal",
    lockedLines: [
      "Steady there, sailor! The storm chains across the Main Fishing Pier take two Harbor Chain Keys to unlock.",
      "One key washed north into the Sea Glass Dunes past Beachcomber Leo, and the other landed south on Coral Strand. Search both ends of Shellwind Beach!",
    ],
    unlockedBanner:
      "Both Harbor Chain Keys clicked home! The Shellwind Pier Chain Gate is now open onto the Sea Stack Causeway!",
  },
  {
    id: "gate_r2_tidecave",
    zoneId: "r2_driftglass",
    label: "Smuggler's Tidecave Harbor Gate",
    x: 118,
    z: 54,
    yaw: 0,
    halfWidth: 5.0,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r2_causeway_key"],
    autoBypassTrainers: ["tr_r2_trix", "tr_r2_mara"],
    autoBypassFlags: ["r2_prism_recovered"],
    autoBypassBadges: ["badge_tidecrest"],
    gatedTrainers: ["tr_r2_grunt2", "tr_r2_trix"],
    lockedSpeaker: "Stray Crown Sailor",
    lockedRole: "Stray Crown",
    lockedPortraitId: "stray_grunt",
    lockedLines: [
      "Heh! Nobody slips into Smuggler's Tidecave while our harbor gate is locked tight!",
      "Lieutenant Trix stashed the Gull Roost Signal Key out on the northern Sea Stack past Tide Watcher Eli. Bet you cannot pry it off Gull Roost!",
    ],
    unlockedBanner:
      "You recovered the Gull Roost Signal Key! The Smuggler's Tidecave Harbor Gate is now unlocked!",
  },
  {
    id: "gate_r2_lighthouse",
    zoneId: "r2_driftglass",
    label: "Leaning Lighthouse Beacon Gate",
    x: 120,
    z: -38,
    yaw: 0,
    halfWidth: 5.2,
    blockDepth: 1.8,
    approachSign: 1,
    requiredCollectibles: [],
    requiredFlags: ["r2_prism_recovered"],
    autoBypassTrainers: ["tr_r2_mara"],
    autoBypassBadges: ["badge_tidecrest"],
    gatedTrainers: ["tr_r2_nadia", "tr_r2_penn", "tr_r2_cora", "tr_r2_mara"],
    gatedSwitches: ["sw_r2_1", "sw_r2_2"],
    lockedSpeaker: "Lookout Nadia",
    lockedRole: "Lighthouse Keeper",
    lockedPortraitId: "lookout_nadia",
    lockedLines: [
      "Welcome to Lighthouse Point, explorer! Feel free to rest up at the Lighthouse Point Campfire just west of these steps.",
      "Captain Mara's Leaning Lighthouse Sanctum stays sealed while the beacon is dark. Head south to Smuggler's Tidecave and recover the stolen Lighthouse Prism first!",
    ],
    unlockedBanner:
      "With the Lighthouse Prism recovered, the Leaning Lighthouse Beacon Gate stands open!",
  },
  {
    id: "gate_r3_bridge",
    zoneId: "r3_canopy",
    label: "Mossroot Rope Bridge Gate",
    x: -5.5,
    z: 29.8,
    yaw: Math.atan2(16, -6),
    halfWidth: 3.6,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r3_bridge_pulley"],
    autoBypassTrainers: ["tr_r3_bramble", "tr_r3_bram_trix3", "tr_r3_rival3", "tr_r3_vance", "tr_r3_kael"],
    autoBypassBadges: ["badge_lantern"],
    gatedTrainers: ["tr_r3_bramble"],
    lockedSpeaker: "Mushroom Scout Bramble",
    lockedRole: "Lantern Bough Scout",
    lockedPortraitId: "scout_bramble",
    lockedLines: [
      "Whoa there, climber! The barrier gate locking the first suspended rope bridge will not budge without its missing Redwood Rope Pulley!",
      "Last I heard, it was carried deep into Northwest Mossveil Hollow past Botanist Mae and the Hollow Redwood Log. Find it at the ancient root shrine!",
    ],
    unlockedBanner:
      "You found the Redwood Rope Pulley! The Mossroot Rope Bridge is now unlocked up to Lantern Boughs!",
  },
  {
    id: "gate_r3_ramp",
    zoneId: "r3_canopy",
    label: "Grand Canopy Ramp Gate",
    x: 60.5,
    z: -54.5,
    yaw: Math.atan2(11, -11),
    halfWidth: 4.4,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r3_lantern_core"],
    autoBypassTrainers: ["tr_r3_vance", "tr_r3_kael"],
    autoBypassBadges: ["badge_lantern"],
    gatedTrainers: ["tr_r3_vance", "tr_r3_wren", "tr_r3_alder", "tr_r3_moss", "tr_r3_kael"],
    lockedSpeaker: "Bridge Ranger Vance",
    lockedRole: "Treetop Bridge Guard",
    lockedPortraitId: "ranger_vance",
    lockedLines: [
      "Hold steady at the base of the Grand Canopy Ramp! The guide lanterns up to The Treetop Ring went dim without their power crystal.",
      "Climb out across the eastern skybridge to Eastbough Deck past Lantern Collector Orlo and bring back the Eastbough Lantern Core!",
    ],
    unlockedBanner:
      "You found the Eastbough Lantern Core! The Grand Canopy Ramp up to The Treetop Ring is now unlocked!",
  },
  {
    id: "gate_r4_gorge",
    zoneId: "r4_cindersteppe",
    label: "Amber Gorge Bridge Gate",
    x: -4,
    z: 28,
    yaw: Math.atan2(16, -4),
    halfWidth: 3.8,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r4_gorge_winch"],
    autoBypassTrainers: ["tr_r4_bren", "tr_r4_rook", "tr_r4_rival4", "tr_r4_dante", "tr_r4_torin"],
    autoBypassBadges: ["badge_emberstone"],
    gatedTrainers: ["tr_r4_bren"],
    lockedSpeaker: "Bellows Guard Bren",
    lockedRole: "Gorge Bridge Keeper",
    lockedPortraitId: "bellows_bren",
    lockedLines: [
      "Hold steady, explorer! The heavy iron gate across the Gorge Span bridge is jammed shut without its Gorge Span Winch Handle.",
      "Someone carried the winch handle far northwest up past Mesa Climber Nora to the ancient Sun Mesa Shrine. Track it down and bring it back to crank this bridge open!",
    ],
    unlockedBanner:
      "You found the Gorge Span Winch Handle! The Amber Gorge Bridge Gate is now unlocked so you can cross into Amber Gorge!",
  },
  {
    id: "gate_r4_quarry",
    zoneId: "r4_cindersteppe",
    label: "Amber Quarry Stockade Gate",
    x: 42,
    z: 6,
    yaw: 0,
    halfWidth: 4.6,
    blockDepth: 1.8,
    approachSign: 1,
    requiredCollectibles: ["col_r4_quarry_seal"],
    autoBypassTrainers: ["tr_r4_grunt4b", "tr_r4_rook", "tr_r4_rival4", "tr_r4_dante", "tr_r4_torin"],
    autoBypassFlags: ["r4_gorge_cleared"],
    autoBypassBadges: ["badge_emberstone"],
    gatedTrainers: ["tr_r4_grunt4b", "tr_r4_rook"],
    lockedSpeaker: "Captain Rook",
    lockedRole: "Stray Crown Commander",
    lockedPortraitId: "captain_rook",
    lockedLines: [
      "Hmph! Nobody sets foot inside the Stray Crown Amber Gorge quarry while our stockade gate is sealed shut!",
      "I sent our scout to hide the Amber Quarry Gate Seal out on Southeast Basalt Ridge past Ridge Tracker Sable. Good luck prying it off those cliffs!",
    ],
    unlockedBanner:
      "You recovered the Amber Quarry Gate Seal! The Amber Quarry Stockade Gate is now open straight into Captain Rook's dig!",
  },
  {
    id: "gate_r4_forge",
    zoneId: "r4_cindersteppe",
    label: "Obsidian Forge Ramp Gate",
    x: 62,
    z: -56,
    yaw: Math.atan2(11, -11),
    halfWidth: 4.4,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r4_forge_igniter"],
    requiredFlags: ["r4_gorge_cleared"],
    autoBypassTrainers: ["tr_r4_dante", "tr_r4_torin"],
    autoBypassBadges: ["badge_emberstone"],
    gatedTrainers: ["tr_r4_dante", "tr_r4_ember", "tr_r4_flintsmith", "tr_r4_kora", "tr_r4_torin"],
    gatedSwitches: ["sw_r4_1", "sw_r4_2"],
    lockedSpeaker: "Ramp Warden Dante",
    lockedRole: "Obsidian Ramp Guard",
    lockedPortraitId: "ramp_dante",
    lockedLines: [
      "Hold at the foot of the Obsidian Ramp, challenger! Forgemaster Torin keeps The Obsidian Forge sealed until two trials are met.",
      "Drive Captain Rook out of Amber Gorge quarry and recover the Obsidian Forge Igniter atop East Rim Spire to unbar this gate!",
    ],
    unlockedBanner:
      "With Captain Rook routed and the Obsidian Forge Igniter blazing, the Obsidian Forge Ramp Gate stands wide open!",
  },
  {
    id: "gate_r5_icebridge",
    zoneId: "r5_frostspire",
    label: "Mirrorlake Icebridge Gate",
    x: -4,
    z: 28,
    yaw: Math.atan2(16, -4),
    halfWidth: 3.8,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r5_ice_crank"],
    autoBypassTrainers: ["tr_r5_halvor", "tr_r5_bram_trix_5", "tr_r5_rival5", "tr_r5_valen", "tr_r5_astrid"],
    autoBypassBadges: ["badge_starfrost"],
    gatedTrainers: ["tr_r5_halvor"],
    lockedSpeaker: "Icebridge Keeper Halvor",
    lockedRole: "Mirrorlake Bridge Keeper",
    lockedPortraitId: "keeper_halvor",
    lockedLines: [
      "Hold steady, climber! The frozen gate guarding the Mirrorlake Icebridge will not turn without its missing Icebridge Winch Crank.",
      "Someone carried the crank far northwest past Glacier Hiker Ingrid up to the ancient Starlight Shrine. Track it down and bring it back to open this crossing!",
    ],
    unlockedBanner:
      "You found the Icebridge Winch Crank! The Mirrorlake Icebridge Gate is now unlocked straight into Crystal Gorge!",
  },
  {
    id: "gate_r5_glacier",
    zoneId: "r5_frostspire",
    label: "Crystal Glacier Pass Gate",
    x: 30,
    z: -24,
    yaw: 0,
    halfWidth: 4.6,
    blockDepth: 1.8,
    approachSign: 1,
    requiredCollectibles: ["col_r5_glacier_key"],
    autoBypassTrainers: ["tr_r5_rival5", "tr_r5_valen", "tr_r5_astrid"],
    autoBypassBadges: ["badge_starfrost"],
    gatedTrainers: ["tr_r5_rival5"],
    lockedSpeaker: "Aurora Tracker Nils",
    lockedRole: "Icicle Overlook Tracker",
    lockedPortraitId: "tracker_nils",
    lockedLines: [
      "Steady there, explorer! The ice crystal barrier across the northern Crystal Glacier Pass stays sealed without the Crystal Glacier Key.",
      "Climb southeast up to Icicle Overlook past my watch post to recover the key gleaming on the frosted ridge!",
    ],
    unlockedBanner:
      "You recovered the Crystal Glacier Key! The Crystal Glacier Pass Gate is now unlocked toward the snowy northern approach!",
  },
  {
    id: "gate_r5_observatory",
    zoneId: "r5_frostspire",
    label: "Aurora Observatory Gate",
    x: 62,
    z: -56,
    yaw: Math.atan2(11, -11),
    halfWidth: 4.4,
    blockDepth: 1.8,
    approachSign: -1,
    requiredCollectibles: ["col_r5_star_lens"],
    requiredFlags: ["r5_camp_cleared"],
    autoBypassTrainers: ["tr_r5_valen", "tr_r5_astrid"],
    autoBypassBadges: ["badge_starfrost"],
    gatedTrainers: ["tr_r5_valen", "tr_r5_lyra", "tr_r5_orion", "tr_r5_nova", "tr_r5_astrid"],
    gatedSwitches: ["sw_r5_1", "sw_r5_2"],
    lockedSpeaker: "Observatory Guard Valen",
    lockedRole: "Aurora Gate Warden",
    lockedPortraitId: "guard_valen",
    lockedLines: [
      "Hold at the approach to The Aurora Observatory, challenger! Warden Astrid keeps the dome sealed while our telescope lens is missing.",
      "Drive Bram and Trix out of the Stray Crown Ice Camp in Crystal Gorge and recover the Aurora Star Lens to unbar this gate!",
    ],
    unlockedBanner:
      "With the Stray Crown Ice Camp cleared and the Aurora Star Lens restored, the Aurora Observatory Gate stands wide open!",
  },
  {
    id: "gate_c1_dais",
    zoneId: "c1_starfall_citadel",
    label: "Starfall Dais Constellation Barrier",
    x: 0,
    z: -48,
    yaw: 0,
    halfWidth: 6.0,
    blockDepth: 2.0,
    approachSign: 1,
    requiredCollectibles: [
      "col_c1_sun_seal",
      "col_c1_moon_seal",
      "col_c1_comet_seal",
    ],
    autoBypassTrainers: ["tr_c1_rook"],
    autoBypassBadges: ["badge_starfall"],
    gatedTrainers: ["tr_c1_rook"],
    lockedSpeaker: "Archivist Celeste",
    lockedRole: "Citadel Lore Archivist",
    lockedPortraitId: "archivist_celeste",
    lockedLines: [
      "The Starfall Dais Constellation Barrier shines tight across the northern starbridge! No explorer can cross until all three ancient Constellation Seals sing together.",
      "Explore Sunburst Cloister to the west, Prism Observatory to the east, and Central Skycourt straight ahead in any order to claim the Sun, Moon, and Comet Constellation Seals!",
    ],
    unlockedBanner:
      "All three Constellation Seals chime in harmony! The Starfall Dais Constellation Barrier opens wide toward the summit!",
  },
];

export function isProgressionGateOpen(
  gate: ProgressionGateDef,
  state: ProgressionGateState,
): boolean {
  if (gate.autoBypassBadges?.some((b) => state.badges.includes(b))) {
    return true;
  }
  if (gate.autoBypassFlags?.some((f) => state.storyFlags.includes(f))) {
    return true;
  }
  if (gate.autoBypassTrainers?.some((t) => state.defeatedTrainers.includes(t))) {
    return true;
  }
  const collectiblesOk = gate.requiredCollectibles.every((id) =>
    state.collectedItems.includes(id),
  );
  const flagsOk = (gate.requiredFlags ?? []).every((f) =>
    state.storyFlags.includes(f),
  );
  return collectiblesOk && flagsOk;
}

export function findBlockingProgressionGate(
  zoneId: PlayableZoneId,
  x: number,
  z: number,
  state: ProgressionGateState,
  pad = 0.55,
): ProgressionGateDef | null {
  for (const gate of PROGRESSION_GATES) {
    if (gate.zoneId !== zoneId) continue;
    if (isProgressionGateOpen(gate, state)) continue;
    const dx = x - gate.x;
    const dz = z - gate.z;
    const c = Math.cos(gate.yaw);
    const s = Math.sin(gate.yaw);
    const localX = dx * c - dz * s;
    const localZ = dx * s + dz * c;
    if (Math.abs(localX) <= gate.halfWidth + pad && Math.abs(localZ) <= gate.blockDepth) {
      return gate;
    }
  }
  return null;
}

export function projectOutOfProgressionGate(
  gate: ProgressionGateDef,
  x: number,
  z: number,
  margin = 0.14,
  prevX?: number,
  prevZ?: number,
): { x: number; z: number } {
  const c = Math.cos(gate.yaw);
  const s = Math.sin(gate.yaw);
  const dx = x - gate.x;
  const dz = z - gate.z;
  const localX = dx * c - dz * s;
  const localZ = dx * s + dz * c;

  let side: 1 | -1 = gate.approachSign ?? (localZ >= 0 ? 1 : -1);
  if (typeof prevX === "number" && typeof prevZ === "number") {
    const prevLocalZ = (prevX - gate.x) * s + (prevZ - gate.z) * c;
    if (Math.abs(prevLocalZ) > gate.blockDepth) {
      side = prevLocalZ >= 0 ? 1 : -1;
    }
  }

  const targetLocalZ = side * (gate.blockDepth + margin);
  return {
    x: gate.x + localX * c + targetLocalZ * s,
    z: gate.z - localX * s + targetLocalZ * c,
  };
}

export function findLockedGateForTrainer(
  trainerId: string,
  state: ProgressionGateState,
): ProgressionGateDef | null {
  for (const gate of PROGRESSION_GATES) {
    if (!gate.gatedTrainers?.includes(trainerId)) continue;
    if (!isProgressionGateOpen(gate, state)) return gate;
  }
  return null;
}

export function findLockedGateForSwitch(
  switchId: string,
  state: ProgressionGateState,
): ProgressionGateDef | null {
  for (const gate of PROGRESSION_GATES) {
    if (!gate.gatedSwitches?.includes(switchId)) continue;
    if (!isProgressionGateOpen(gate, state)) return gate;
  }
  return null;
}

export function findGatesUsingCollectible(collectibleId: string): ProgressionGateDef[] {
  return PROGRESSION_GATES.filter((gate) =>
    gate.requiredCollectibles.includes(collectibleId),
  );
}

export interface SanctumSwitchDef {
  id: string;
  flagId: string;
  label: string;
  zoneId: PlayableZoneId;
  x: number;
  z: number;
  kind: "rune_plate" | "crystal_mirror" | "forge_bellows" | "aurora_prism";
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
    x: 124,
    z: -76,
    kind: "crystal_mirror",
  },
  {
    id: "sw_r2_2",
    flagId: "mirror_r2_2",
    label: "East Crystal Mirror",
    zoneId: "r2_driftglass",
    x: 144,
    z: -76,
    kind: "crystal_mirror",
  },
  {
    id: "sw_r4_1",
    flagId: "bellows_r4_1",
    label: "West Forge Bellows",
    zoneId: "r4_cindersteppe",
    x: 74,
    z: -80,
    kind: "forge_bellows",
  },
  {
    id: "sw_r4_2",
    flagId: "bellows_r4_2",
    label: "East Forge Bellows",
    zoneId: "r4_cindersteppe",
    x: 94,
    z: -80,
    kind: "forge_bellows",
  },
  {
    id: "sw_r5_1",
    flagId: "prism_r5_1",
    label: "West Aurora Prism",
    zoneId: "r5_frostspire",
    x: 72,
    z: -88,
    kind: "aurora_prism",
  },
  {
    id: "sw_r5_2",
    flagId: "prism_r5_2",
    label: "East Aurora Prism",
    zoneId: "r5_frostspire",
    x: 94,
    z: -68,
    kind: "aurora_prism",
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
  if (npcId === "npc_keeper_soren") {
    return {
      npcId,
      npcName: "Keeper Soren",
      location: "Fernhollow Camp in Whispering Canopy",
      shortLocation: "Fernhollow Camp",
      portraitId: "keeper_soren",
      zoneId: "r3_canopy",
      regionId: "r3_canopy",
    };
  }
  if (npcId === "npc_sketcher_pip") {
    return {
      npcId,
      npcName: "Sketcher Pip",
      location: "Fernhollow Camp in Whispering Canopy",
      shortLocation: "Fernhollow Camp",
      portraitId: "sketcher_pip",
      zoneId: "r3_canopy",
      regionId: "r3_canopy",
    };
  }
  if (npcId === "npc_prospector_dara") {
    return {
      npcId,
      npcName: "Prospector Dara",
      location: "Redrock Outpost in Cindersteppe Basin",
      shortLocation: "Redrock Outpost",
      portraitId: "prospector_dara",
      zoneId: "r4_cindersteppe",
      regionId: "r4_cindersteppe",
    };
  }
  if (npcId === "npc_smith_tavi") {
    return {
      npcId,
      npcName: "Smith Tavi",
      location: "Redrock Outpost in Cindersteppe Basin",
      shortLocation: "Redrock Outpost",
      portraitId: "smith_tavi",
      zoneId: "r4_cindersteppe",
      regionId: "r4_cindersteppe",
    };
  }
  if (npcId === "npc_astronomer_soren") {
    return {
      npcId,
      npcName: "Astronomer Soren",
      location: "Glacier Watch Outpost in Frostspire Peaks",
      shortLocation: "Glacier Watch Outpost",
      portraitId: "astronomer_soren",
      zoneId: "r5_frostspire",
      regionId: "r5_frostspire",
    };
  }
  if (npcId === "npc_guide_freya") {
    return {
      npcId,
      npcName: "Mountain Guide Freya",
      location: "Glacier Watch Outpost in Frostspire Peaks",
      shortLocation: "Glacier Watch Outpost",
      portraitId: "guide_freya",
      zoneId: "r5_frostspire",
      regionId: "r5_frostspire",
    };
  }
  if (npcId === "npc_c1_ares") {
    return {
      npcId,
      npcName: "Professor Ares",
      location: "Cloudgate Landing in Starfall Citadel",
      shortLocation: "Cloudgate Landing",
      portraitId: "prof_ares",
      zoneId: "c1_starfall_citadel",
      regionId: "c1_starfall_citadel",
    };
  }
  if (npcId === "npc_c1_celeste") {
    return {
      npcId,
      npcName: "Archivist Celeste",
      location: "Cloudgate Landing in Starfall Citadel",
      shortLocation: "Cloudgate Landing",
      portraitId: "archivist_celeste",
      zoneId: "c1_starfall_citadel",
      regionId: "c1_starfall_citadel",
    };
  }
  if (npcId === "npc_c1_orin") {
    return {
      npcId,
      npcName: "Cloudsmith Orin",
      location: "Cloudgate Landing in Starfall Citadel",
      shortLocation: "Cloudgate Landing",
      portraitId: "cloudsmith_orin",
      zoneId: "c1_starfall_citadel",
      regionId: "c1_starfall_citadel",
    };
  }
  return {
    npcId,
    npcName: friendly?.name ?? "Professor Ares",
    location:
      friendly?.zoneId === "c1_starfall_citadel"
        ? "Cloudgate Landing"
        : friendly?.zoneId === "r5_frostspire"
          ? "Glacier Watch Outpost"
          : friendly?.zoneId === "r4_cindersteppe"
            ? "Redrock Outpost"
            : friendly?.zoneId === "r3_canopy"
              ? "Fernhollow Camp"
              : friendly?.zoneId === "r2_driftglass"
                ? "Saltpray Post"
                : "Beacon Town",
    shortLocation:
      friendly?.zoneId === "c1_starfall_citadel"
        ? "Cloudgate Landing"
        : friendly?.zoneId === "r5_frostspire"
          ? "Glacier Watch Outpost"
          : friendly?.zoneId === "r4_cindersteppe"
            ? "Redrock Outpost"
            : friendly?.zoneId === "r3_canopy"
              ? "Fernhollow Camp"
              : friendly?.zoneId === "r2_driftglass"
                ? "Saltpray Post"
                : "Beacon Town",
    portraitId: friendly?.portraitId,
    zoneId: friendly?.zoneId ?? "r1_sunmeadow",
    regionId:
      friendly?.zoneId === "c1_starfall_citadel"
        ? "c1_starfall_citadel"
        : friendly?.zoneId === "r5_frostspire"
          ? "r5_frostspire"
          : friendly?.zoneId === "r4_cindersteppe"
            ? "r4_cindersteppe"
            : friendly?.zoneId === "r3_canopy"
              ? "r3_canopy"
              : friendly?.zoneId === "r2_driftglass"
                ? "r2_driftglass"
                : "beacon_town",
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
    id: "q_r1_northwoods_herbs",
    type: "town_request",
    regionId: "r1_sunmeadow",
    title: "Northwoods Campfire Herbs",
    description: "Loop behind Beacon Town into the Northwoods to gather three Wild Mint Sprigs and return them to Camp Cook Bramwell at the campfire.",
    giverNpcId: "camp_cook",
    objective: { kind: "collect_item", itemId: "north_herb", count: 3 },
    rewardCoins: 95,
    rewardOrbs: 3,
    rewardTonics: 2,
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
    id: "q_r1_frontier_beacons",
    type: "town_request",
    regionId: "r1_sunmeadow",
    title: "Chart the Four Valley Corners",
    description: "Explore all four outer corners of Sunmeadow Valley across the Northwest Timberline, Far West Birch Hollow, Southern Bluffs beyond Pebblebrook Bridge, and the Eastern Sunstone Cliffs where rare Wildlings prowl to recover four Ancient Survey Markers for Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "collect_item", itemId: "survey_marker", count: 4 },
    rewardCoins: 180,
    rewardOrbs: 5,
    rewardBerries: 3,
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
  {
    id: "q_main_canopy_pillars",
    type: "main_story",
    regionId: "r3_canopy",
    title: "The Lantern Pillars Raid",
    description: "Drive Bram and Trix off the Lantern Pillars in Whispering Canopy and report back to Keeper Soren at Fernhollow Camp.",
    giverNpcId: "npc_keeper_soren",
    objective: { kind: "flag", flagId: "r3_pillars_cleared" },
    rewardCoins: 210,
    rewardOrbs: 5,
  },
  {
    id: "q_main_canopy",
    type: "sanctum_trial",
    regionId: "r3_canopy",
    title: "Secrets of Whispering Canopy",
    description: "Ascend past Mossroot Floor, Lantern Boughs, and Firefly Hollow to earn the Lantern Badge at the Treetop Ring, then report back to Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "earn_badge", badgeId: "badge_lantern" },
    rewardCoins: 340,
    rewardOrbs: 6,
  },
  {
    id: "q_r3_firefly_jars",
    type: "town_request",
    regionId: "r3_canopy",
    title: "Firefly Lanterns for Fernhollow",
    description: "Collect four Glowing Firefly Jars across Mossroot Floor, Lantern Boughs, and Firefly Hollow and bring them to Keeper Soren at Fernhollow Camp.",
    giverNpcId: "npc_keeper_soren",
    objective: { kind: "collect_item", itemId: "firefly_jar", count: 4 },
    rewardCoins: 185,
    rewardOrbs: 5,
    rewardTonics: 2,
  },
  {
    id: "q_r3_hollow_sketchbook",
    type: "town_request",
    regionId: "r3_canopy",
    title: "Pip's Hollow Sketchbook",
    description: "Find Sketcher Pip's lost Hollow Sketchbook hidden deep among the western ferns of Mossroot Floor and return it to Fernhollow Camp.",
    giverNpcId: "npc_sketcher_pip",
    objective: { kind: "collect_item", itemId: "hollow_sketchbook", count: 1 },
    rewardCoins: 165,
    rewardBerries: 3,
    rewardTonics: 2,
  },
  {
    id: "q_r3_atlas_15",
    type: "field_atlas",
    regionId: "r3_canopy",
    title: "Canopy Field Survey",
    description: "Chart fifteen unique Wildlings in your Field Atlas and share your canopy findings with Keeper Soren at Fernhollow Camp.",
    giverNpcId: "npc_keeper_soren",
    objective: { kind: "atlas_count", count: 15 },
    rewardCoins: 260,
    rewardOrbs: 5,
    rewardBerries: 3,
  },
  {
    id: "q_r3_canopy_master",
    type: "sanctum_trial",
    regionId: "r3_canopy",
    title: "Whispering Canopy Champion",
    description: "Defeat every trainer across Whispering Canopy and report your sweep to Keeper Soren at Fernhollow Camp.",
    giverNpcId: "npc_keeper_soren",
    objective: { kind: "region_trainers", regionId: "r3_canopy" },
    rewardCoins: 360,
    rewardOrbs: 6,
    rewardBerries: 4,
  },
  {
    id: "q_main_gorge_quarry",
    type: "main_story",
    regionId: "r4_cindersteppe",
    title: "The Amber Gorge Siege",
    description: "Drive Captain Rook and the Stray Crown out of the Amber Gorge quarry and report back to Prospector Dara at Redrock Outpost.",
    giverNpcId: "npc_prospector_dara",
    objective: { kind: "flag", flagId: "r4_gorge_cleared" },
    rewardCoins: 260,
    rewardOrbs: 5,
  },
  {
    id: "q_main_cindersteppe",
    type: "sanctum_trial",
    regionId: "r4_cindersteppe",
    title: "Secrets of Cindersteppe Basin",
    description: "Cross the Terracotta Mesas and Amber Gorge to earn the Emberstone Badge at The Obsidian Forge, then report back to Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "earn_badge", badgeId: "badge_emberstone" },
    rewardCoins: 420,
    rewardOrbs: 6,
  },
  {
    id: "q_r4_ember_ore",
    type: "town_request",
    regionId: "r4_cindersteppe",
    title: "Ember Ore Samples",
    description: "Gather three chunks of Glowing Ember Ore scattered across the Terracotta Mesas and Amber Gorge rim for Prospector Dara at Redrock Outpost.",
    giverNpcId: "npc_prospector_dara",
    objective: { kind: "collect_item", itemId: "ember_ore", count: 3 },
    rewardCoins: 220,
    rewardOrbs: 5,
    rewardTonics: 2,
  },
  {
    id: "q_r4_sun_amber",
    type: "town_request",
    regionId: "r4_cindersteppe",
    title: "Tavi's Golden Sun Amber",
    description: "Find a rare chunk of Golden Sun Amber on the northwest Sun Mesa ledges past Mesa Climber Nora and bring it to Smith Tavi at Redrock Outpost.",
    giverNpcId: "npc_smith_tavi",
    objective: { kind: "collect_item", itemId: "sun_amber", count: 1 },
    rewardCoins: 195,
    rewardBerries: 3,
    rewardTonics: 2,
  },
  {
    id: "q_r4_atlas_20",
    type: "field_atlas",
    regionId: "r4_cindersteppe",
    title: "Basin Field Survey",
    description: "Chart twenty unique Wildlings in your Field Atlas and share your desert findings with Prospector Dara at Redrock Outpost.",
    giverNpcId: "npc_prospector_dara",
    objective: { kind: "atlas_count", count: 20 },
    rewardCoins: 340,
    rewardOrbs: 6,
    rewardBerries: 4,
  },
  {
    id: "q_r4_basin_master",
    type: "sanctum_trial",
    regionId: "r4_cindersteppe",
    title: "Cindersteppe Basin Champion",
    description: "Defeat every trainer across Cindersteppe Basin and report your sweep to Prospector Dara at Redrock Outpost.",
    giverNpcId: "npc_prospector_dara",
    objective: { kind: "region_trainers", regionId: "r4_cindersteppe" },
    rewardCoins: 440,
    rewardOrbs: 6,
    rewardBerries: 4,
  },
  {
    id: "q_main_ice_camp",
    type: "main_story",
    regionId: "r5_frostspire",
    title: "The Crystal Gorge Ice Camp",
    description: "Defeat Bram and Trix at the Stray Crown Ice Camp in Crystal Gorge to reclaim the Aurora Star Lens, then report back to Astronomer Soren at Glacier Watch Outpost.",
    giverNpcId: "npc_astronomer_soren",
    objective: { kind: "flag", flagId: "r5_camp_cleared" },
    rewardCoins: 320,
    rewardOrbs: 6,
  },
  {
    id: "q_main_frostspire",
    type: "sanctum_trial",
    regionId: "r5_frostspire",
    title: "Secrets of Frostspire Peaks",
    description: "Traverse Mirrorlake Pass and Crystal Gorge to earn the Starfrost Badge at The Aurora Observatory, then report back to Professor Ares in Beacon Town.",
    giverNpcId: "prof_ares",
    objective: { kind: "earn_badge", badgeId: "badge_starfrost" },
    rewardCoins: 520,
    rewardOrbs: 8,
  },
  {
    id: "q_r5_frost_crystals",
    type: "town_request",
    regionId: "r5_frostspire",
    title: "Starfrost Crystal Readings",
    description: "Gather three shimmering Starfrost Ice Crystals scattered across Mirrorlake Pass and Crystal Gorge for Astronomer Soren at Glacier Watch Outpost.",
    giverNpcId: "npc_astronomer_soren",
    objective: { kind: "collect_item", itemId: "frost_crystal", count: 3 },
    rewardCoins: 260,
    rewardOrbs: 5,
    rewardTonics: 2,
  },
  {
    id: "q_r5_aurora_prism",
    type: "town_request",
    regionId: "r5_frostspire",
    title: "Freya's Glacier Aurora Prism",
    description: "Recover a rare Glacier Aurora Prism along the northwest Starlight Shrine ridge past Glacier Hiker Ingrid and bring it to Mountain Guide Freya at Glacier Watch Outpost.",
    giverNpcId: "npc_guide_freya",
    objective: { kind: "collect_item", itemId: "aurora_prism_shard", count: 1 },
    rewardCoins: 240,
    rewardBerries: 4,
    rewardTonics: 2,
  },
  {
    id: "q_r5_atlas_25",
    type: "field_atlas",
    regionId: "r5_frostspire",
    title: "Frostspire Field Survey",
    description: "Chart twenty five unique Wildlings in your Field Atlas and share your alpine findings with Astronomer Soren at Glacier Watch Outpost.",
    giverNpcId: "npc_astronomer_soren",
    objective: { kind: "atlas_count", count: 25 },
    rewardCoins: 420,
    rewardOrbs: 6,
    rewardBerries: 4,
  },
  {
    id: "q_r5_peaks_master",
    type: "sanctum_trial",
    regionId: "r5_frostspire",
    title: "Frostspire Peaks Champion",
    description: "Defeat every trainer across Frostspire Peaks and report your sweep to Astronomer Soren at Glacier Watch Outpost.",
    giverNpcId: "npc_astronomer_soren",
    objective: { kind: "region_trainers", regionId: "r5_frostspire" },
    rewardCoins: 540,
    rewardOrbs: 8,
    rewardBerries: 5,
  },
  {
    id: "q_main_starfall",
    type: "sanctum_trial",
    regionId: "c1_starfall_citadel",
    title: "Crown of Starfall Citadel",
    description: "Awaken the Sun, Moon, and Comet Constellation Seals across Starfall Citadel, cross onto The Starfall Dais to defeat Captain Rook for the Starfall Crown, and report back to Professor Ares at Cloudgate Landing.",
    giverNpcId: "npc_c1_ares",
    objective: { kind: "earn_badge", badgeId: "badge_starfall" },
    rewardCoins: 750,
    rewardOrbs: 10,
    rewardBerries: 5,
  },
  {
    id: "q_c1_lore_tablets",
    type: "town_request",
    regionId: "c1_starfall_citadel",
    title: "Echoes of the Starfall",
    description: "Recover three carved Starfall Lore Tablets hidden on the Southwest Secret Ledge, Southeast Secret Ledge, and Central Overlook and bring them to Archivist Celeste at Cloudgate Landing.",
    giverNpcId: "npc_c1_celeste",
    objective: { kind: "collect_item", itemId: "starfall_tablet", count: 3 },
    rewardCoins: 380,
    rewardOrbs: 6,
    rewardTonics: 3,
  },
  {
    id: "q_c1_sky_shards",
    type: "town_request",
    regionId: "c1_starfall_citadel",
    title: "Orin's Sky Starlight Shards",
    description: "Gather three radiant Sky Starlight Shards scattered across the Sunburst, Prism, and Central Skycourt terraces for Cloudsmith Orin at Cloudgate Landing.",
    giverNpcId: "npc_c1_orin",
    objective: { kind: "collect_item", itemId: "sky_starlight_shard", count: 3 },
    rewardCoins: 360,
    rewardBerries: 5,
    rewardTonics: 2,
  },
  {
    id: "q_c1_atlas_30",
    type: "field_atlas",
    regionId: "c1_starfall_citadel",
    title: "Starfall Grand Field Atlas",
    description: "Chart thirty unique Wildlings across the frontier and floating citadel and share your grand survey with Archivist Celeste at Cloudgate Landing.",
    giverNpcId: "npc_c1_celeste",
    objective: { kind: "atlas_count", count: 30 },
    rewardCoins: 550,
    rewardOrbs: 8,
    rewardBerries: 5,
  },
  {
    id: "q_c1_citadel_master",
    type: "sanctum_trial",
    regionId: "c1_starfall_citadel",
    title: "Starfall Citadel Champion",
    description: "Defeat every challenger, Sage, Knight, and Commander across Starfall Citadel and report your sweep to Professor Ares at Cloudgate Landing.",
    giverNpcId: "npc_c1_ares",
    objective: { kind: "region_trainers", regionId: "c1_starfall_citadel" },
    rewardCoins: 800,
    rewardOrbs: 10,
    rewardBerries: 6,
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
    giverNpcIds: ["camp_cook", "npc_smith_tavi", "npc_guide_freya", "npc_c1_orin"],
    giverName: "Camp Cook Bramwell",
    pitchLine:
      "Nothing warms up Beacon Town like sharp math! Knock out 20 math solves today and I'll pack your satchel with Coins and XP Berries.",
    completeLine:
      "Twenty crisp solves in one day! Here's a hearty campfire bonus for your Wildlings!",
    rewardCoins: 45,
    rewardBerries: 2,
  },
  {
    questKey: "streak_5",
    title: "Surveyor's Streak",
    giverNpcIds: ["prof_ares"],
    giverName: "Professor Ares",
    pitchLine:
      "Steady focus makes every partner sharper! Hit a 10 answer streak today and swing by Survey Hall for a Field Bonus.",
    completeLine:
      "Ten in a row! Serious focus out there, Explorer. Take these Coins and Capture Orbs for the trail!",
    rewardCoins: 50,
    rewardOrbs: 3,
  },
  {
    questKey: "speed_8",
    title: "Quick Cart Delivery",
    giverNpcIds: ["merchant_pippa_town", "merchant_pippa_coast"],
    giverName: "Merchant Pippa",
    pitchLine:
      "Quick thinking keeps my supply cart rolling! Nail 5 math challenges in under 20 seconds today and I'll treat you to a fresh Meadow Tonic!",
    completeLine:
      "Lightning fast! Here's your Quick Cart bonus straight off my finest shelf!",
    rewardCoins: 40,
    rewardTonics: 1,
    rewardOrbs: 1,
  },
  {
    questKey: "topic_explorer",
    title: "Four Trail Sampler",
    giverNpcIds: ["miller_hale", "old_sal", "camp_cook", "npc_prospector_dara", "npc_astronomer_soren"],
    giverName: "Old Miller Hale",
    pitchLine:
      "Curious explorers catch every wind that blows! Practice 4 different math topics today and stop by for a special frontier reward.",
    completeLine:
      "Four whole topics in a single day! Now that's the spirit of a real Frontier Explorer!",
    rewardCoins: 55,
    rewardOrbs: 2,
    rewardBerries: 1,
  },
];

export function dailyQuestClaimId(day: string, questKey: string): string {
  return `daily:${day}:${questKey}`;
}

export interface ShopItemDef {
  id: "orb_pack" | TonicId | "xp_berry";
  name: string;
  description: string;
  priceCoins: number;
  orbs?: number;
  tonics?: number;
  sunleafTonics?: number;
  driftglassTonics?: number;
  berries?: number;
}

function shopTonic(id: TonicId, priceCoins: number): ShopItemDef {
  const { name, hp, item } = TONICS[id];
  return { id, name, description: `Restores up to ${hp} HP to one Wildling.`, priceCoins, [item]: 1 };
}

export const PIPPA_SHOP_ITEMS: ShopItemDef[] = [
  {
    id: "orb_pack",
    name: "Capture Orb",
    description: "A precision frontier orb for catching wild Wildlings.",
    priceCoins: 35,
    orbs: 1,
  },
  shopTonic("tonic", 30),
  shopTonic("sunleaf", 60),
  shopTonic("driftglass", 110),
  {
    id: "xp_berry",
    name: "XP Berry",
    description: "A potent golden berry that gives a strong level scaled XP boost to any Wildling.",
    priceCoins: 45,
    berries: 1,
  },
];

export function buyShopItem(state: MonsterSaveState, itemId: ShopItemDef["id"]) {
  const item = PIPPA_SHOP_ITEMS.find(i => i.id === itemId);
  if (!item) return { state, meta: { notFound: true } };
  if (state.coins < item.priceCoins) return { state, meta: { insufficientCoins: true } };
  return {
    state: {
      ...state,
      coins: state.coins - item.priceCoins,
      orbs: state.orbs + (item.orbs ?? 0),
      tonics: state.tonics + (item.tonics ?? 0),
      sunleafTonics: (state.sunleafTonics ?? 0) + (item.sunleafTonics ?? 0),
      driftglassTonics: (state.driftglassTonics ?? 0) + (item.driftglassTonics ?? 0),
      xpBerries: state.xpBerries + (item.berries ?? 0),
      updatedAt: Date.now(),
    },
    meta: { purchased: item.id },
  };
}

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
    state.currentZoneId === "c1_starfall_citadel" ||
    state.badges.includes("badge_starfall")
  ) {
    return true;
  }
  if (
    badgeId === "badge_sunleaf" &&
    (state.currentZoneId === "r2_driftglass" ||
      state.currentZoneId === "r3_canopy" ||
      state.currentZoneId === "r4_cindersteppe" ||
      state.currentZoneId === "r5_frostspire" ||
      state.badges.includes("badge_tidecrest") ||
      state.badges.includes("badge_lantern") ||
      state.badges.includes("badge_emberstone") ||
      state.badges.includes("badge_starfrost"))
  ) {
    return true;
  }
  if (
    badgeId === "badge_tidecrest" &&
    (state.currentZoneId === "r3_canopy" ||
      state.currentZoneId === "r4_cindersteppe" ||
      state.currentZoneId === "r5_frostspire" ||
      state.badges.includes("badge_lantern") ||
      state.badges.includes("badge_emberstone") ||
      state.badges.includes("badge_starfrost"))
  ) {
    return true;
  }
  if (
    badgeId === "badge_lantern" &&
    (state.currentZoneId === "r4_cindersteppe" ||
      state.currentZoneId === "r5_frostspire" ||
      state.badges.includes("badge_emberstone") ||
      state.badges.includes("badge_starfrost"))
  ) {
    return true;
  }
  if (
    badgeId === "badge_emberstone" &&
    (state.currentZoneId === "r5_frostspire" ||
      state.badges.includes("badge_starfrost"))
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

// A completed rival encounter moves the story forward even if the explorer lost.
// Older wins may have only the trainer ID, not the story flag.
export function rivalHasLeft(id: string, state: { defeatedTrainers: string[]; storyFlags: string[] }): boolean {
  const rival = TRAINERS.find(t => t.id === id && t.role === "rival");
  return !!rival && (state.defeatedTrainers.includes(id) ||
    (!!rival.grantsFlag && state.storyFlags.includes(rival.grantsFlag)));
}

export function getActiveObjectiveSummary(state: {
  starterChosen?: boolean;
  badges: string[];
  defeatedTrainers: string[];
  storyFlags: string[];
  currentZoneId: PlayableZoneId;
  discoveredCount?: number;
  collectedItems?: string[];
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
    if (!rivalHasLeft("tr_r1_rival1", state)) {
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
    if (!rivalHasLeft("tr_r2_rival2", state)) {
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

  if (state.currentZoneId !== "r3_canopy" && !badge("badge_lantern")) {
    return {
      title: "Journey to Whispering Canopy",
      detail: "Activate the Canopy Way Arch north of the Leaning Lighthouse",
    };
  }

  if (!badge("badge_lantern")) {
    if (!has("tr_r3_ivy")) {
      return {
        title: "Explore Mossroot Floor",
        detail: "Meet Keeper Soren in Fernhollow and challenge Canopy Climber Ivy",
      };
    }
    if (!has("tr_r3_bramble")) {
      return {
        title: "Climb the Lantern Boughs",
        detail: "Battle Mushroom Scout Bramble along the hanging bough trail",
      };
    }
    if (!flag("r3_pillars_cleared")) {
      return {
        title: "The Lantern Pillars Raid",
        detail: "Drive Bram and Trix off the Lantern Pillars in Whispering Canopy",
      };
    }
    if (!rivalHasLeft("tr_r3_rival3", state)) {
      return {
        title: "Rival in Firefly Hollow!",
        detail: "Push into Firefly Hollow to face your rival",
      };
    }
    if (!has("tr_r3_vance")) {
      return {
        title: "Bridge to the Treetop Ring",
        detail: "Challenge Bridge Ranger Vance to cross into the high canopy ring",
      };
    }
    const r3Remaining = remainingApprentices("tr_r3_kael", state.defeatedTrainers);
    if (r3Remaining.length) {
      return {
        title: "The Treetop Ring",
        detail: `Defeat ${r3Remaining.map((t) => t.displayName).join(" and ")} inside the ring`,
      };
    }
    if (charted < 15) {
      return {
        title: "Chart Fifteen Wildlings",
        detail: `Chart ${15 - charted} more unique Wildling${15 - charted === 1 ? "" : "s"} across the frontier before facing Warden Kael`,
      };
    }
    return {
      title: "Challenge Warden Kael",
      detail: "Defeat Warden Kael's five Wildling team inside the Treetop Ring",
    };
  }

  if (!isCompassBadgeActivated("badge_lantern", state)) {
    return {
      title: "Light the Grand Compass",
      detail: "Return to Beacon Town and set the Lantern Badge into the Grand Compass ring",
    };
  }

  if (state.currentZoneId !== "r4_cindersteppe" && !badge("badge_emberstone")) {
    return {
      title: "Journey to Cindersteppe Basin",
      detail: "Activate the Cindersteppe Way Arch beyond the Treetop Ring",
    };
  }

  if (!badge("badge_emberstone")) {
    if (!has("tr_r4_kellan")) {
      return {
        title: "Explore Redrock Outpost",
        detail: "Meet Prospector Dara at Redrock Outpost and challenge Canyon Scout Kellan",
      };
    }
    if (!has("tr_r4_bren")) {
      return {
        title: "Cross the Terracotta Mesas",
        detail: "Unlock the Amber Gorge Bridge Gate and battle Bellows Guard Bren",
      };
    }
    if (!flag("r4_gorge_cleared")) {
      return {
        title: "The Amber Gorge Siege",
        detail: "Break into the quarry and defeat Captain Rook in Amber Gorge",
      };
    }
    if (!rivalHasLeft("tr_r4_rival4", state)) {
      return {
        title: "Rival in Amber Gorge!",
        detail: "Push north past the quarry to face your rival before the forge",
      };
    }
    if (!has("tr_r4_dante")) {
      return {
        title: "Ascend to the Obsidian Forge",
        detail: "Unlock the Obsidian Forge Ramp Gate and challenge Ramp Warden Dante",
      };
    }
    const r4Remaining = remainingApprentices("tr_r4_torin", state.defeatedTrainers);
    if (r4Remaining.length) {
      return {
        title: "The Obsidian Forge",
        detail: `Defeat ${r4Remaining.map((t) => t.displayName).join(" and ")} inside the forge`,
      };
    }
    if (!flag("bellows_r4_1") || !flag("bellows_r4_2")) {
      return {
        title: "Stoke the Forge Bellows",
        detail: "Activate both forge bellows pedestals inside The Obsidian Forge",
      };
    }
    if (charted < 20) {
      return {
        title: "Chart Twenty Wildlings",
        detail: `Chart ${20 - charted} more unique Wildling${20 - charted === 1 ? "" : "s"} across the frontier before facing Forgemaster Torin`,
      };
    }
    return {
      title: "Challenge Forgemaster Torin",
      detail: "Defeat Forgemaster Torin's five Wildling team inside The Obsidian Forge",
    };
  }

  if (!isCompassBadgeActivated("badge_emberstone", state)) {
    return {
      title: "Light the Grand Compass",
      detail: "Return to Beacon Town and set the Emberstone Badge into the Grand Compass ring",
    };
  }

  if (state.currentZoneId !== "r5_frostspire" && !badge("badge_starfrost")) {
    return {
      title: "Journey to Frostspire Peaks",
      detail: "Activate the Frostspire Way Arch beyond The Obsidian Forge",
    };
  }

  if (!badge("badge_starfrost")) {
    if (!has("tr_r5_bjorn")) {
      return {
        title: "Explore Glacier Watch Outpost",
        detail: "Meet Astronomer Soren at Glacier Watch Outpost and challenge Trail Scout Bjorn",
      };
    }
    if (!has("tr_r5_halvor")) {
      return {
        title: "Cross Mirrorlake Pass",
        detail: "Unlock the Mirrorlake Icebridge Gate and battle Icebridge Keeper Halvor",
      };
    }
    if (!flag("r5_camp_cleared")) {
      return {
        title: "The Crystal Gorge Ice Camp",
        detail: "Defeat Bram and Trix in Crystal Gorge and reclaim the Aurora Star Lens",
      };
    }
    if (!rivalHasLeft("tr_r5_rival5", state)) {
      return {
        title: "Rival in Crystal Gorge!",
        detail: "Unlock the Crystal Glacier Pass Gate and face your rival before the observatory",
      };
    }
    if (!has("tr_r5_valen")) {
      return {
        title: "Ascend to the Aurora Observatory",
        detail: "Unlock the Aurora Observatory Gate and challenge Observatory Guard Valen",
      };
    }
    const r5Remaining = remainingApprentices("tr_r5_astrid", state.defeatedTrainers);
    if (r5Remaining.length) {
      return {
        title: "The Aurora Observatory",
        detail: `Defeat ${r5Remaining.map((t) => t.displayName).join(" and ")} inside the observatory`,
      };
    }
    if (!flag("prism_r5_1") || !flag("prism_r5_2")) {
      return {
        title: "Align the Aurora Prisms",
        detail: "Activate both Aurora Prism pedestals inside The Aurora Observatory",
      };
    }
    if (charted < 25) {
      return {
        title: "Chart Twenty Five Wildlings",
        detail: `Chart ${25 - charted} more unique Wildling${25 - charted === 1 ? "" : "s"} across the frontier before facing Warden Astrid`,
      };
    }
    return {
      title: "Challenge Warden Astrid",
      detail: "Defeat Warden Astrid's five Wildling team inside The Aurora Observatory",
    };
  }

  if (!isCompassBadgeActivated("badge_starfrost", state)) {
    return {
      title: "Light the Final Compass Socket",
      detail: "Return to Beacon Town and set the Starfrost Badge into the fifth socket on the Grand Compass ring",
    };
  }

  if (badge("badge_starfall")) {
    return {
      title: "Starfall Citadel Champion!",
      detail: "You earned the Starfall Crown atop The Starfall Dais and opened the frontier horizon toward Chapter Two",
    };
  }

  if (state.currentZoneId !== "c1_starfall_citadel") {
    return {
      title: "All Five Frontier Badges Lit!",
      detail: "Step through the Grand Arch north of Beacon Town to ascend to Starfall Citadel above the clouds",
    };
  }

  const items = state.collectedItems ?? [];
  const hasSunSeal = items.includes("col_c1_sun_seal");
  const hasMoonSeal = items.includes("col_c1_moon_seal");
  const hasCometSeal = items.includes("col_c1_comet_seal");
  const sealsCollected = [hasSunSeal, hasMoonSeal, hasCometSeal].filter(Boolean).length;

  if (sealsCollected < 3) {
    const missing: string[] = [];
    if (!hasSunSeal) missing.push("Sun Seal in Sunburst Cloister");
    if (!hasMoonSeal) missing.push("Moon Seal in Prism Observatory");
    if (!hasCometSeal) missing.push("Comet Seal in Central Skycourt");
    return {
      title: `Awaken the Three Seals (${sealsCollected} of 3)`,
      detail: `Explore Starfall Citadel in any order to claim the ${missing.join(", ")}`,
    };
  }

  return {
    title: "Challenge Captain Rook",
    detail: "Cross the northern starbridge onto The Starfall Dais and defeat Captain Rook for the Starfall Crown",
  };
}
