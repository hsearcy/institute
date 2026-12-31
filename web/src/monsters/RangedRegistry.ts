import {
  ALL_RANGED_SPELLS,
  RangedStrike,
  isRangedSpellKind,
  type RangedSpellKind,
  type RangedSpellProfile,
} from "./RangedStrike";
import { RANGED_PYRO_HYDRO_PROFILES } from "./RangedPyroHydro";
import { RANGED_STORM_GEO_PROFILES } from "./RangedStormGeo";
import { RANGED_FROST_ASTRAL_PROFILES } from "./RangedFrostAstral";

export const RANGED_SPELL_PROFILES: Record<RangedSpellKind, RangedSpellProfile> = {
  ...RANGED_PYRO_HYDRO_PROFILES,
  ...RANGED_STORM_GEO_PROFILES,
  ...RANGED_FROST_ASTRAL_PROFILES,
};

export function rangedSpellProfile(vfx: string): RangedSpellProfile | undefined {
  if (!isRangedSpellKind(vfx)) return undefined;
  return RANGED_SPELL_PROFILES[vfx];
}

export function createRangedStrike(vfx: string): RangedStrike | undefined {
  const profile = rangedSpellProfile(vfx);
  if (!profile) return undefined;
  return new RangedStrike(
    profile.kind,
    profile.releaseAt,
    profile.impactAt,
    profile.end,
  );
}

export { ALL_RANGED_SPELLS, RangedStrike, isRangedSpellKind };
export type { RangedSpellKind, RangedSpellProfile };
