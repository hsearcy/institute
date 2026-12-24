import type { MonsterElement, MonsterMove } from "@institute/shared";

export type MeleeKind =
  | "tackle"
  | "scratch"
  | "quick_dash"
  | "peck"
  | "bite"
  | "tail_whip"
  | "body_slam"
  | "horn_ram"
  | "pounce"
  | "uppercut";

export interface MovePalette {
  /** Primary bright accent tint (hex number for Three.js colors). */
  primary: number;
  /** Deeper secondary / outer aura tint. */
  secondary: number;
  /** Hot core highlight tint. */
  core: number;
}

export interface MoveChoreography {
  mode: "melee" | "ranged";
  meleeKind?: MeleeKind;
  palette: MovePalette;
  /** Optional override for hit reaction feel when this specific move lands. */
  hitStyleOverride?: "push" | "crush" | "snap" | "channel";
}

export const ELEMENT_PALETTES: Record<MonsterElement, MovePalette> = {
  normal: { primary: 0xffd27a, secondary: 0xff8f24, core: 0xfffdf0 },
  fire: { primary: 0xff7b29, secondary: 0xd93218, core: 0xfff5c2 },
  water: { primary: 0x45c8ff, secondary: 0x1a6ed8, core: 0xe6fbff },
  grass: { primary: 0x6ce05a, secondary: 0x268f3a, core: 0xe9ffd6 },
  electric: { primary: 0xffe44d, secondary: 0xf59e0b, core: 0xfffff0 },
  rock: { primary: 0xd4a46a, secondary: 0x7c5838, core: 0xfff1d6 },
  ground: { primary: 0xd89c52, secondary: 0x8a5228, core: 0xffebd0 },
  flying: { primary: 0x9fe6ff, secondary: 0x4c9fd4, core: 0xf4fcff },
  bug: { primary: 0x9be83c, secondary: 0x4b9418, core: 0xf2ffcf },
  dark: { primary: 0xa66cff, secondary: 0x4a1d7a, core: 0xf0dcff },
  poison: { primary: 0xb95cff, secondary: 0x57b83c, core: 0xf2dcff },
  steel: { primary: 0xb8d4e8, secondary: 0x5c7c96, core: 0xf5fbff },
  fairy: { primary: 0xff94d8, secondary: 0xd44b9e, core: 0xfff0fa },
  psychic: { primary: 0xff6ec7, secondary: 0x8f34cc, core: 0xffe6f7 },
  ghost: { primary: 0x8b7aff, secondary: 0x3b267d, core: 0xe4e0ff },
  fighting: { primary: 0xff8c42, secondary: 0xc23822, core: 0xfff1d4 },
  ice: { primary: 0x5ec2f2, secondary: 0x1d6ea8, core: 0xf2fdff },
  dragon: { primary: 0x8f74f0, secondary: 0x482ca8, core: 0xfff2c6 },
};

const DEFAULT_PALETTE: MovePalette = ELEMENT_PALETTES.normal;

export function paletteForElement(element?: MonsterElement): MovePalette {
  if (!element) return DEFAULT_PALETTE;
  return ELEMENT_PALETTES[element] ?? DEFAULT_PALETTE;
}

/**
 * Classifies any damaging MonsterMove into its signature physical or ranged choreography.
 * Uses move.name + move.vfx so moves like Peck, Bite, Tail Slap, Body Slam, Horn Charge,
 * Playful Pounce, and Shell Haymaker each get distinct, physical, element-tinted animations
 * instead of sharing generic Scratch/Tackle motions.
 */
export function resolveMoveChoreography(move: Pick<MonsterMove, "name" | "vfx" | "element" | "category" | "power">): MoveChoreography {
  const palette = paletteForElement(move.element);
  const category = move.category ?? "damage";
  if (category !== "damage" || move.power <= 0) {
    return { mode: "ranged", palette };
  }

  const n = move.name.toLowerCase();
  const baseMelee =
    move.vfx === "tackle" || move.vfx === "scratch" || move.vfx === "quick_dash";

  // 1. PECK / BEAK / JAB -> rapid piercing 1-2-3 jab combo
  if (/\b(peck|beak|jab)\b/.test(n)) {
    return { mode: "melee", meleeKind: "peck", palette, hitStyleOverride: "snap" };
  }

  // 2. BITE / FANG / CHOMP / CRUNCH / NIP -> predator lunge-chomp with clamping jaws VFX
  if (/\b(bite|fang|chomp|crunch|nip)\b/.test(n)) {
    return { mode: "melee", meleeKind: "bite", palette, hitStyleOverride: "crush" };
  }

  // 3. TAIL / TENTACLE / FLIPPER -> 360-degree spinning whip strike
  if (/\b(tail|tentacle|flipper)\b/.test(n) && !/\bcyclone\b/.test(n)) {
    return { mode: "melee", meleeKind: "tail_whip", palette, hitStyleOverride: "snap" };
  }

  // 4. UPPERCUT / PUNCH / HAYMAKER / KNUCKLE / BEAR HUG / BASH -> dipping explosive uppercut
  if (/\b(upper|punch|haymaker|knuckle|bear hug|bash)\b/.test(n)) {
    return { mode: "melee", meleeKind: "uppercut", palette, hitStyleOverride: "snap" };
  }

  // 5. POUNCE / DIVE / PLUNGE / LEAP / KICK -> predatory arching pounce + backflip vault
  if (
    (/\b(pounce|plunge|dive)\b/.test(n) && move.vfx !== "wave") ||
    /\b(moon kick|dune kick|starlight leap)\b/.test(n)
  ) {
    return { mode: "melee", meleeKind: "pounce", palette, hitStyleOverride: "crush" };
  }

  // 6. BODY SLAM / STOMP / BOUNCE / CRUSH / ROLL / CRASH -> charge + high vault + seismic drop
  if (
    /\b(body slam|stomp|belly bump|bounce|acorn crash|oak slam|timber slam|canopy slam|dreadnought slam|stampede slam|bear crush|wool roll|rock roll|boulder roll|cloudburst roll)\b/.test(n)
  ) {
    return { mode: "melee", meleeKind: "body_slam", palette, hitStyleOverride: "crush" };
  }

  // 7. HORN / HEADBUTT / RAM / GORE / BONK -> paw-scrape bull wind-up + upward gore toss
  if (
    /\b(headbutt|horn charge|horn bump|iron horn|tusk ram|beetle ram|boulder gore|ridge charge|tremor charge|antler breaker|acorn bonk|branch bonk|cap bonk)\b/.test(n)
  ) {
    return { mode: "melee", meleeKind: "horn_ram", palette, hitStyleOverride: "push" };
  }

  // 8. Explicit claw/slash/rend/scythe/glaive/scissor/swipe moves -> 2-beat X cross-slash
  if (
    move.vfx === "scratch" ||
    /\b(claw|slash|rend|scythe|glaive|scissor|swipe|swat|shred|flurry|cross)\b/.test(n)
  ) {
    // Keep ranged wind/fire finishers if they are true area storms, otherwise physical 2-beat slash!
    if (
      baseMelee ||
      /\b(x scissor|moss claw|wing slash|emerald rend|savage cross|apex shred|warlord rend|canopy rend|cliff rend|cyclone scythe)\b/.test(n)
    ) {
      return { mode: "melee", meleeKind: "scratch", palette, hitStyleOverride: "snap" };
    }
  }

  // 9. Explicit dash / glide / slide / sprint / buzz moves -> curved flank speed-feint
  if (
    move.vfx === "quick_dash" ||
    /\b(comet dash|dazzle dash|volt glider|phantom glide|sirocco slide|wildfire rush)\b/.test(n)
  ) {
    return { mode: "melee", meleeKind: "quick_dash", palette, hitStyleOverride: "snap" };
  }

  // 10. Remaining tackle-family moves (Tackle, Warm Nudge, Star Pat, Amber Bump, Iron Nudge, Fern Nudge)
  if (move.vfx === "tackle" || /\b(nudge|pat|bump)\b/.test(n)) {
    return { mode: "melee", meleeKind: "tackle", palette, hitStyleOverride: "push" };
  }

  // Everything else is a signature ranged elemental spell (still receiving move.element palette!)
  return { mode: "ranged", palette };
}
