import { describe, expect, test } from "bun:test";
import { MONSTER_ELEMENTS, MONSTER_SPECIES } from "@institute/shared";
import {
  ELEMENT_PALETTES,
  resolveMoveChoreography,
  type MeleeKind,
} from "../src/monsters/MoveChoreography";

describe("MoveChoreography", () => {
  test("defines distinct palettes for every monster element", () => {
    for (const el of MONSTER_ELEMENTS) {
      const p = ELEMENT_PALETTES[el];
      expect(p).toBeDefined();
      expect(p.primary).toBeGreaterThan(0);
      expect(p.secondary).toBeGreaterThan(0);
      expect(p.core).toBeGreaterThan(0);
    }
  });

  test("routes iconic physical moves to their own dedicated animations instead of generic scratch/tackle", () => {
    const cases: Array<[string, string, string, MeleeKind]> = [
      ["Peck", "scratch", "flying", "peck"],
      ["Beak Tap", "quick_dash", "flying", "peck"],
      ["Pincer Jab", "scratch", "normal", "peck"],
      ["Bite", "scratch", "dark", "bite"],
      ["Dusk Bite", "scratch", "dark", "bite"],
      ["Flame Fang", "scratch", "fire", "bite"],
      ["Nightshade Fang", "bubble", "poison", "bite"],
      ["Riptide Bite", "wave", "water", "bite"],
      ["Tail Slap", "scratch", "normal", "tail_whip"],
      ["Tail Slam", "tackle", "normal", "tail_whip"],
      ["Tentacle Flick", "scratch", "normal", "tail_whip"],
      ["Body Slam", "tackle", "normal", "body_slam"],
      ["Stomp", "tackle", "normal", "body_slam"],
      ["Fluffy Bounce", "tackle", "normal", "body_slam"],
      ["Headbutt", "tackle", "normal", "horn_ram"],
      ["Horn Charge", "tackle", "normal", "horn_ram"],
      ["Iron Horn", "tackle", "steel", "horn_ram"],
      ["Playful Pounce", "quick_dash", "normal", "pounce"],
      ["Night Dive", "windburst", "dark", "pounce"],
      ["Mantis Upper", "quick_dash", "fighting", "uppercut"],
      ["Shell Haymaker", "crystalburst", "fighting", "uppercut"],
      ["Scratch", "scratch", "normal", "scratch"],
      ["X Scissor", "leafstorm", "bug", "scratch"],
      ["Tackle", "tackle", "normal", "tackle"],
      ["Quick Dash", "quick_dash", "normal", "quick_dash"],
      ["Comet Dash", "starlight", "fairy", "quick_dash"],
    ];

    for (const [name, vfx, element, expectedKind] of cases) {
      const res = resolveMoveChoreography({
        name,
        vfx: vfx as any,
        element: element as any,
        power: 35,
        category: "damage",
      });
      expect(res.mode).toBe("melee");
      expect(res.meleeKind).toBe(expectedKind);
    }
  });

  test("covers all 10 melee styles across the full species move catalog and keeps non-damaging moves ranged", () => {
    const seenMelee = new Set<MeleeKind>();
    for (const sp of Object.values(MONSTER_SPECIES)) {
      for (const move of sp.moves) {
        const res = resolveMoveChoreography(move);
        if ((move.category ?? "damage") !== "damage" || move.power <= 0) {
          expect(res.mode).toBe("ranged");
        } else if (res.mode === "melee") {
          expect(res.meleeKind).toBeDefined();
          seenMelee.add(res.meleeKind!);
        }
      }
    }
    expect(seenMelee.size).toBe(10);
  });
});
