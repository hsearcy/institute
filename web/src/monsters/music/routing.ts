import type { PlayableZoneId } from "@institute/shared";
import { isInSafeSettlement } from "../WildHabitats";
import type { PlayableMusicZone } from "./types";

export const ZONE_MUSIC_MAP: Record<
  PlayableZoneId,
  { town: PlayableMusicZone; wild: PlayableMusicZone }
> = {
  r1_sunmeadow: { town: "town", wild: "valley" },
  r2_driftglass: { town: "town_coast", wild: "coast" },
  r3_canopy: { town: "town_canopy", wild: "canopy" },
  r4_cindersteppe: { town: "town_cinder", wild: "cinder" },
  r5_frostspire: { town: "town_frost", wild: "frost" },
  c1_starfall_citadel: { town: "town_citadel", wild: "citadel" },
};

/**
 * Resolves the unique Town vs. Wild Region background music track for any playable zone
 * and world coordinate. Every zone's safe settlement town and wild biome play their own
 * bespoke musical identity.
 */
export function resolveExploreMusicZone(
  zoneId: PlayableZoneId,
  x: number,
  z: number,
): PlayableMusicZone {
  const entry = ZONE_MUSIC_MAP[zoneId] ?? ZONE_MUSIC_MAP.r1_sunmeadow;
  return isInSafeSettlement(zoneId, x, z) ? entry.town : entry.wild;
}
