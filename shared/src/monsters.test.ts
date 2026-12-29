import { describe, expect, test } from "bun:test";
import {
  ELEMENT_COLORS,
  ELEMENT_LABELS,
  MONSTER_ELEMENTS,
  MONSTER_SPECIES,
  MONSTER_SPECIES_IDS,
  STARTER_SPECIES_IDS,
  applyMonsterXp,
  battleXpReward,
  calculateCatchChance,
  calculateMoveDamage,
  createOwnedMonster,
  elementMultiplier,
  evolveMonster,
  getActiveMonsterMoves,
  getEvolutionChain,
  getMonsterMoves,
  getPendingEvolution,
  getSpeciesElements,
  monsterDisplayName,
  monsterStatsForLevel,
  monsterXpForNextLevel,
  normalizeMonsterSave,
  replaceMonsterMove,
} from "./monsters";

describe("monsters catalog & combat math", () => {
  test("battle XP follows the defeated form, trainer bonus and recipient level", () => {
    for (const [speciesId, wild, trainer] of [
      ["puffowl", 348, 522], ["screechwing", 470, 705], ["nighttalon", 592, 887],
    ] as const) {
      expect(battleXpReward({ speciesId, level: 30 }, false, 30)).toBe(wild);
      expect(battleXpReward({ speciesId, level: 30 }, true, 30)).toBe(trainer);
    }
    expect([1, 5, 7, 8, 9, 10, 11, 12, 99].map(level =>
      battleXpReward({ speciesId: "puffowl", level: 5 }, true, level),
    )).toEqual([240, 200, 200, 180, 160, 140, 120, 100, 100]);
    for (const speciesId of MONSTER_SPECIES_IDS) {
      let previous = 0;
      for (let level = 1; level <= 99; level++) {
        const wild = battleXpReward({ speciesId, level }, false, level);
        expect(wild).toBeGreaterThan(previous);
        expect(battleXpReward({ speciesId, level }, true, level)).toBeGreaterThan(wild);
        previous = wild;
      }
    }
  });

  test("late neutral matchups take about six strong hits with correct answers", () => {
    for (const level of [35, 40, 50, 53, 60, 80, 99]) {
      const forms = MONSTER_SPECIES_IDS.filter((id) =>
        !MONSTER_SPECIES[id].isGuardian &&
        getEvolutionChain(id).filter((stage) => (stage.evolvesAtLevel ?? 1) <= level).at(-1)?.speciesId === id,
      );
      const counts: number[] = [];
      for (const attackerSpeciesId of forms) {
        const moves = getMonsterMoves(attackerSpeciesId, level);
        for (const defenderSpeciesId of forms) {
          const attacks = moves.map((move) => ({
            attackerSpeciesId, attackerLevel: level, defenderSpeciesId, defenderLevel: level, move,
          }));
          const best = attacks.sort((a, b) => calculateMoveDamage(b).damage - calculateMoveDamage(a).damage)[0]!;
          const hit = calculateMoveDamage(best);
          if (hit.effectiveness !== "normal" || !hit.damage) continue;
          let hp = monsterStatsForLevel(defenderSpeciesId, level).maxHp;
          let streak = 0;
          while (hp > 0) hp -= calculateMoveDamage({ ...best, streak: ++streak }).damage;
          counts.push(streak);
        }
      }
      expect(counts.length).toBeGreaterThan(100);
      const mean = counts.reduce((sum, n) => sum + n, 0) / counts.length;
      expect(mean).toBeGreaterThanOrEqual(5.5);
      expect(mean).toBeLessThanOrEqual(6.5);
    }
  });

  test("trainer counters use trained damage without inheriting player streaks", () => {
    const hit = {
      attackerSpeciesId: "puffowl", attackerLevel: 5,
      defenderSpeciesId: "puffowl", defenderLevel: 5,
      move: MONSTER_SPECIES.puffowl.moves[0]!,
    } as const;
    const base = calculateMoveDamage(hit);
    const counter = calculateMoveDamage({ ...hit, isWild: true, isTrainerOpponent: true, streak: 2 });
    expect(counter).toEqual(base);
    expect(calculateMoveDamage({ ...hit, isWild: true }).damage).toBe(18);
    expect(calculateMoveDamage({ ...hit, streak: 2 }).isCrit).toBe(true);
  });

  test("all 106 Wildling species exist with full Lv 1..54 learnsets and exclude Sporecap", () => {
    expect(MONSTER_SPECIES_IDS.length).toBe(106);
    expect(MONSTER_SPECIES.voltkit.evolvesTo).toEqual({ speciesId: "joltstride", level: 18 });
    expect(MONSTER_SPECIES.joltstride.evolvesTo).toEqual({ speciesId: "stormreign", level: 36 });
    expect(MONSTER_SPECIES.stormreign.secondaryElement).toBe("fighting");
    expect(MONSTER_SPECIES.pebblit.evolvesTo).toEqual({ speciesId: "geocrag", level: 18 });
    expect(MONSTER_SPECIES.geocrag.evolvesTo).toEqual({ speciesId: "amethytan", level: 36 });
    expect(MONSTER_SPECIES.kelpup.evolvesTo).toEqual({ speciesId: "kelpstream", level: 18 });
    expect(MONSTER_SPECIES.kelpstream.evolvesTo).toEqual({ speciesId: "tidewarden", level: 36 });
    expect(MONSTER_SPECIES.wicklet.evolvesTo).toEqual({ speciesId: "lanternox", level: 18 });
    expect(MONSTER_SPECIES.lanternox.evolvesTo).toEqual({ speciesId: "pharosoul", level: 36 });
    expect(MONSTER_SPECIES.inklet.evolvesTo).toEqual({ speciesId: "inkvail", level: 18 });
    expect(MONSTER_SPECIES.inkvail.evolvesTo).toEqual({ speciesId: "krakenveil", level: 36 });
    expect(MONSTER_SPECIES.dunecko.evolvesTo).toEqual({ speciesId: "glassback", level: 18 });
    expect(MONSTER_SPECIES.glassback.evolvesTo).toEqual({ speciesId: "miragedon", level: 36 });
    expect(MONSTER_SPECIES.scuttlet.evolvesTo).toEqual({ speciesId: "shellguard", level: 24 });
    expect(MONSTER_SPECIES.glimstar.evolvesTo).toEqual({ speciesId: "corallume", level: 26 });
    expect(MONSTER_SPECIES.gullpip.evolvesTo).toEqual({ speciesId: "albacrest", level: 24 });
    expect(MONSTER_SPECIES.tuskip.evolvesTo).toEqual({ speciesId: "anchortusk", level: 28 });
    expect(MONSTER_SPECIES.loomcap.evolvesTo).toEqual({ speciesId: "mycelume", level: 24 });
    expect(MONSTER_SPECIES.gliderin.evolvesTo).toEqual({ speciesId: "sparksoar", level: 26 });
    expect(MONSTER_ELEMENTS).toContain("ice");
    expect(ELEMENT_LABELS.ice).toBe("Ice");
    expect(ELEMENT_COLORS.ice).toBe("#5ec2f2");
    expect(MONSTER_ELEMENTS).toContain("dragon");
    expect(ELEMENT_LABELS.dragon).toBe("Dragon");
    expect(ELEMENT_COLORS.dragon).toBe("#7357d6");
    expect(MONSTER_SPECIES_IDS).not.toContain("sporecap" as never);
    expect(STARTER_SPECIES_IDS).toEqual(["emberfox", "twigkin", "dewshell"]);
    for (const id of MONSTER_SPECIES_IDS) {
      const sp = MONSTER_SPECIES[id];
      expect(sp.moves.length).toBe(9);
      expect(sp.moves[0].learnLevel).toBe(1);
      expect(sp.moves[sp.moves.length - 1].learnLevel).toBe(54);
      expect(sp.modelPath).toBe(`/assets/monsters/${id}.glb`);

      // Damaging moves strictly increase in power as higher-level moves unlock
      const dmgMoves = sp.moves.filter(
        (m) => (m.category ?? "damage") === "damage" && m.power > 0,
      );
      for (let i = 1; i < dmgMoves.length; i++) {
        expect(dmgMoves[i].power).toBeGreaterThan(dmgMoves[i - 1].power);
      }

      // Every species' L54 ULT move carries a cohesive secondary effect
      const ult = sp.moves.find((m) => m.badgeTag === "ULT");
      expect(ult?.effect).toBeDefined();

      // Every non-Normal species unlocks a STAB damaging attack by Lv 5
      if (sp.element !== "normal") {
        const firstStab = dmgMoves.find(
          (m) => m.element === sp.element || m.element === sp.secondaryElement,
        );
        expect(firstStab).toBeDefined();
        expect(firstStab!.learnLevel ?? 1).toBeLessThanOrEqual(5);
      }

      // Evolution moves match their pre-evolution's level threshold and no legacy tags remain
      if (sp.evolvesTo) {
        const target = MONSTER_SPECIES[sp.evolvesTo.speciesId];
        for (const mv of target.moves.filter((m) => m.learnOnEvolve)) {
          expect(mv.learnLevel ?? 1).toBe(sp.evolvesTo.level);
        }
      }
      for (const mv of sp.moves) {
        expect(mv.badgeTag).not.toBe("FIRST");
        expect(mv.badgeTag).not.toBe("ZAP");
        if (mv.effect?.status) expect(mv.badgeTag).toBeDefined();
        expect(mv.name).not.toMatch(/[-–—]/);
        expect(mv.description).not.toMatch(/[-–—]/);
      }
    }
    // Verify all newer Wildlings (including Area 3 Canopy species) use dash-free kid-facing copy
    const newIds = [
      "cheeknut",
      "pipwool",
      "nappaw",
      "burrpup",
      "mallowbun",
      "gritclaw",
      "brimhorn",
      "galeblade",
      "flarefang",
      "infernyx",
      "thornkin",
      "elderhorn",
      "tideback",
      "abysshell",
      "screechwing",
      "nighttalon",
      "brambloon",
      "ramblewool",
      "grumbear",
      "timbermaw",
      "velvetail",
      "trailbound",
      "wildhowl",
      "rendmane",
      "craghorn",
      "glaivewing",
      "scuttlet",
      "glimstar",
      "kelpup",
      "dunecko",
      "gullpip",
      "tuskip",
      "inklet",
      "knuckrill",
      "prismite",
      "wicklet",
      "barkit",
      "barklynx",
      "wispoot",
      "hollowoot",
      "saplet",
      "sapfang",
      "snapbud",
      "sporemaw",
      "fernwhisk",
      "loomcap",
      "mothwick",
      "gliderin",
      "cindermole",
      "coalback",
      "magmadillo",
      "cindernewt",
      "ashwing",
      "volcadrake",
      "clinket",
      "clangor",
      "anvilon",
      "miragynx",
      "scorpire",
      "snowdle",
      "frostcrest",
      "emperime",
      "snowtusk",
      "frosthide",
      "glaciadon",
      "snowyn",
      "aurorane",
      "borealux",
      "mirrormink",
      "rimeshade",
      "nebuleap",
      "astragale",
      "celestallion",
      "solcub",
      "heliogrif",
      "solarex",
      "cosmip",
      "astravern",
      "aetherion",
      "chronobell",
      "lunaplume",
      "joltstride",
      "stormreign",
      "geocrag",
      "amethytan",
      "kelpstream",
      "tidewarden",
      "lanternox",
      "pharosoul",
      "inkvail",
      "krakenveil",
      "glassback",
      "miragedon",
      "shellguard",
      "corallume",
      "albacrest",
      "anchortusk",
      "mycelume",
      "sparksoar",
    ] as const;
    for (const id of newIds) {
      const sp = MONSTER_SPECIES[id];
      const texts = [
        sp.name,
        sp.title,
        sp.habitat,
        sp.lore,
        ...sp.moves.flatMap((m) => [m.name, m.description]),
      ];
      for (const text of texts) {
        expect(text).not.toMatch(/[-–—]/);
      }
    }
  });

  test("authentic Pokemon single and dual type effectiveness matchups work", () => {
    expect(elementMultiplier("fire", "grass")).toBeGreaterThan(1);
    expect(elementMultiplier("fire", "bug")).toBeGreaterThan(1);
    expect(elementMultiplier("fire", "steel")).toBeGreaterThan(1);
    expect(elementMultiplier("bug", "grass")).toBeGreaterThan(1);
    expect(elementMultiplier("bug", "dark")).toBeGreaterThan(1);
    expect(elementMultiplier("bug", "fire")).toBeLessThan(1);
    expect(elementMultiplier("flying", "bug")).toBeGreaterThan(1);
    expect(elementMultiplier("flying", "fighting")).toBeGreaterThan(1);
    expect(elementMultiplier("rock", "bug")).toBeGreaterThan(1);
    expect(elementMultiplier("grass", "fire")).toBeLessThan(1);
    expect(elementMultiplier("grass", "bug")).toBeLessThan(1);
    expect(elementMultiplier("water", "fire")).toBeGreaterThan(1);
    expect(elementMultiplier("water", "rock")).toBeGreaterThan(1);
    expect(elementMultiplier("water", "ground")).toBeGreaterThan(1);
    expect(elementMultiplier("electric", "water")).toBeGreaterThan(1);
    expect(elementMultiplier("electric", "flying")).toBeGreaterThan(1);
    expect(elementMultiplier("rock", "fire")).toBeGreaterThan(1);
    expect(elementMultiplier("normal", "rock")).toBeLessThan(1);
    expect(elementMultiplier("fire", "fire")).toBeLessThan(1);
    expect(elementMultiplier("fighting", "dark")).toBeGreaterThan(1);
    expect(elementMultiplier("fairy", "dark")).toBeGreaterThan(1);
    expect(elementMultiplier("steel", "fairy")).toBeGreaterThan(1);
    expect(elementMultiplier("ground", "steel")).toBeGreaterThan(1);

    // Ghost, Poison, and Psychic authentic Pokemon type matchups
    expect(elementMultiplier("ghost", "ghost")).toBeGreaterThan(1);
    expect(elementMultiplier("ghost", "psychic")).toBeGreaterThan(1);
    expect(elementMultiplier("ghost", "dark")).toBeLessThan(1);
    expect(elementMultiplier("ghost", "normal")).toBeLessThan(1);
    expect(elementMultiplier("normal", "ghost")).toBeLessThan(1);
    expect(elementMultiplier("fighting", "ghost")).toBeLessThan(1);
    expect(elementMultiplier("dark", "ghost")).toBeGreaterThan(1);
    expect(elementMultiplier("dark", "psychic")).toBeGreaterThan(1);
    expect(elementMultiplier("bug", "psychic")).toBeGreaterThan(1);
    expect(elementMultiplier("poison", "grass")).toBeGreaterThan(1);
    expect(elementMultiplier("poison", "fairy")).toBeGreaterThan(1);
    expect(elementMultiplier("poison", "steel")).toBeLessThan(1);
    expect(elementMultiplier("ground", "poison")).toBeGreaterThan(1);
    expect(elementMultiplier("psychic", "fighting")).toBeGreaterThan(1);
    expect(elementMultiplier("psychic", "poison")).toBeGreaterThan(1);
    expect(elementMultiplier("psychic", "dark")).toBeLessThan(1);
    expect(elementMultiplier("psychic", "steel")).toBeLessThan(1);

    // Ice first-class element matchups (strong vs grass/ground/flying, weak vs fire/steel/rock/fighting, resists ice/water)
    expect(elementMultiplier("ice", "grass")).toBeGreaterThan(1);
    expect(elementMultiplier("ice", "ground")).toBeGreaterThan(1);
    expect(elementMultiplier("ice", "flying")).toBeGreaterThan(1);
    expect(elementMultiplier("fire", "ice")).toBeGreaterThan(1);
    expect(elementMultiplier("steel", "ice")).toBeGreaterThan(1);
    expect(elementMultiplier("rock", "ice")).toBeGreaterThan(1);
    expect(elementMultiplier("fighting", "ice")).toBeGreaterThan(1);
    expect(elementMultiplier("ice", "ice")).toBeLessThan(1);
    expect(elementMultiplier("water", "ice")).toBeLessThan(1);
    expect(elementMultiplier("ice", "fire")).toBeLessThan(1);
    expect(elementMultiplier("ice", "water")).toBeLessThan(1);
    expect(elementMultiplier("ice", "steel")).toBeLessThan(1);
    // Fire vs Emperime (Ice/Steel) = double weakness
    expect(elementMultiplier("fire", "ice", "steel")).toBeGreaterThan(1.5);
    // Steel vs Borealux (Ice/Fairy) = double weakness
    expect(elementMultiplier("steel", "ice", "fairy")).toBeGreaterThan(1.5);
    // Fighting vs Glaciadon (Ice/Rock) = double weakness
    expect(elementMultiplier("fighting", "ice", "rock")).toBeGreaterThan(1.5);

    // Dragon 18th element matchups (2x vs dragon, 0.5x vs steel/fairy; resists fire/water/grass/electric; weak to ice/fairy/dragon)
    expect(elementMultiplier("dragon", "dragon")).toBeGreaterThan(1);
    expect(elementMultiplier("dragon", "steel")).toBeLessThan(1);
    expect(elementMultiplier("dragon", "fairy")).toBeLessThan(1);
    expect(elementMultiplier("fire", "dragon")).toBeLessThan(1);
    expect(elementMultiplier("water", "dragon")).toBeLessThan(1);
    expect(elementMultiplier("grass", "dragon")).toBeLessThan(1);
    expect(elementMultiplier("electric", "dragon")).toBeLessThan(1);
    expect(elementMultiplier("ice", "dragon")).toBeGreaterThan(1);
    expect(elementMultiplier("fairy", "dragon")).toBeGreaterThan(1);
    // Dragon vs Celestallion (Fairy/Dragon) neutralizes (0.65 * 1.5 -> ~1.0)
    expect(elementMultiplier("dragon", "fairy", "dragon")).toBe(1);
    // Fairy vs Aetherion (Dragon/Psychic) is super effective
    expect(elementMultiplier("fairy", "dragon", "psychic")).toBeGreaterThan(1);

    // Dual-type combined multipliers: Grass vs Abysshell (Water/Rock) = double weakness
    expect(elementMultiplier("grass", "water", "rock")).toBeGreaterThan(1.5);
    // Fire vs Glaivewing (Bug/Steel) = double weakness
    expect(elementMultiplier("fire", "bug", "steel")).toBeGreaterThan(1.5);
    // Bug vs Fernwhisk (Grass/Psychic) = double weakness
    expect(elementMultiplier("bug", "grass", "psychic")).toBeGreaterThan(1.5);
    // Poison vs Loomcap (Grass/Fairy) = double weakness
    expect(elementMultiplier("poison", "grass", "fairy")).toBeGreaterThan(1.5);
    // Water vs Elderhorn (Grass/Fighting) = resisted
    expect(elementMultiplier("water", "grass", "fighting")).toBeLessThan(1);
    // Fire vs Abysshell (Water/Rock) = double resist
    expect(elementMultiplier("fire", "water", "rock")).toBeLessThan(0.65);
    expect(getSpeciesElements("infernyx")).toEqual(["fire", "dark"]);
    expect(getSpeciesElements("glaivewing")).toEqual(["bug", "steel"]);
    expect(getSpeciesElements("scuttlet")).toEqual(["water", "rock"]);
    expect(getSpeciesElements("prismite")).toEqual(["electric", "bug"]);
    expect(getSpeciesElements("tuskip")).toEqual(["steel", "water"]);
    expect(getSpeciesElements("barklynx")).toEqual(["grass", "dark"]);
    expect(getSpeciesElements("hollowoot")).toEqual(["ghost", "grass"]);
    expect(getSpeciesElements("sapfang")).toEqual(["bug", "rock"]);
    expect(getSpeciesElements("sporemaw")).toEqual(["dark", "poison"]);
    expect(getSpeciesElements("fernwhisk")).toEqual(["grass", "psychic"]);
    expect(getSpeciesElements("loomcap")).toEqual(["grass", "fairy"]);
    expect(getSpeciesElements("mothwick")).toEqual(["bug", "fairy"]);
    expect(getSpeciesElements("gliderin")).toEqual(["flying", "electric"]);
    expect(getSpeciesElements("cindermole")).toEqual(["fire", "ground"]);
    expect(getSpeciesElements("coalback")).toEqual(["fire", "ground"]);
    expect(getSpeciesElements("magmadillo")).toEqual(["fire", "ground"]);
    expect(getSpeciesElements("cindernewt")).toEqual(["fire", "rock"]);
    expect(getSpeciesElements("ashwing")).toEqual(["fire", "flying"]);
    expect(getSpeciesElements("volcadrake")).toEqual(["fire", "flying"]);
    expect(getSpeciesElements("clinket")).toEqual(["steel", "fighting"]);
    expect(getSpeciesElements("clangor")).toEqual(["steel", "fighting"]);
    expect(getSpeciesElements("anvilon")).toEqual(["steel", "fighting"]);
    expect(getSpeciesElements("miragynx")).toEqual(["psychic", "ground"]);
    expect(getSpeciesElements("scorpire")).toEqual(["poison", "ground"]);
    expect(getSpeciesElements("snowdle")).toEqual(["ice"]);
    expect(getSpeciesElements("frostcrest")).toEqual(["ice", "steel"]);
    expect(getSpeciesElements("emperime")).toEqual(["ice", "steel"]);
    expect(getSpeciesElements("snowtusk")).toEqual(["ice", "rock"]);
    expect(getSpeciesElements("frosthide")).toEqual(["ice", "rock"]);
    expect(getSpeciesElements("glaciadon")).toEqual(["ice", "rock"]);
    expect(getSpeciesElements("snowyn")).toEqual(["ice", "fairy"]);
    expect(getSpeciesElements("aurorane")).toEqual(["ice", "fairy"]);
    expect(getSpeciesElements("borealux")).toEqual(["ice", "fairy"]);
    expect(getSpeciesElements("mirrormink")).toEqual(["ice", "psychic"]);
    expect(getSpeciesElements("rimeshade")).toEqual(["ice", "ghost"]);
    expect(getSpeciesElements("nebuleap")).toEqual(["fairy"]);
    expect(getSpeciesElements("astragale")).toEqual(["fairy", "flying"]);
    expect(getSpeciesElements("celestallion")).toEqual(["fairy", "dragon"]);
    expect(getSpeciesElements("solcub")).toEqual(["electric"]);
    expect(getSpeciesElements("heliogrif")).toEqual(["electric", "flying"]);
    expect(getSpeciesElements("solarex")).toEqual(["electric", "dragon"]);
    expect(getSpeciesElements("cosmip")).toEqual(["dragon"]);
    expect(getSpeciesElements("astravern")).toEqual(["dragon", "psychic"]);
    expect(getSpeciesElements("aetherion")).toEqual(["dragon", "psychic"]);
    expect(getSpeciesElements("chronobell")).toEqual(["steel", "psychic"]);
    expect(getSpeciesElements("lunaplume")).toEqual(["psychic", "fairy"]);
    expect(getSpeciesElements("geocrag")).toEqual(["rock"]);
    expect(getSpeciesElements("amethytan")).toEqual(["rock", "psychic"]);
    expect(getSpeciesElements("kelpstream")).toEqual(["water"]);
    expect(getSpeciesElements("tidewarden")).toEqual(["water", "grass"]);
    expect(getSpeciesElements("lanternox")).toEqual(["fire"]);
    expect(getSpeciesElements("pharosoul")).toEqual(["fire", "ghost"]);
    expect(getSpeciesElements("inkvail")).toEqual(["dark", "water"]);
    expect(getSpeciesElements("krakenveil")).toEqual(["dark", "water"]);
    expect(getSpeciesElements("glassback")).toEqual(["ground", "rock"]);
    expect(getSpeciesElements("miragedon")).toEqual(["ground", "rock"]);
    expect(getSpeciesElements("shellguard")).toEqual(["water", "rock"]);
    expect(getSpeciesElements("corallume")).toEqual(["water", "fairy"]);
    expect(getSpeciesElements("albacrest")).toEqual(["water", "flying"]);
    expect(getSpeciesElements("anchortusk")).toEqual(["steel", "water"]);
    expect(getSpeciesElements("mycelume")).toEqual(["grass", "fairy"]);
    expect(getSpeciesElements("sparksoar")).toEqual(["flying", "electric"]);
  });

  test("evolution chains, level thresholds, stat boosts, and move continuity work", () => {
    expect(getEvolutionChain("emberfox")).toEqual([
      { speciesId: "emberfox", evolvesAtLevel: undefined },
      { speciesId: "flarefang", evolvesAtLevel: 16 },
      { speciesId: "infernyx", evolvesAtLevel: 34 },
    ]);
    expect(getEvolutionChain("timbermaw")).toEqual([
      { speciesId: "nappaw", evolvesAtLevel: undefined },
      { speciesId: "grumbear", evolvesAtLevel: 16 },
      { speciesId: "timbermaw", evolvesAtLevel: 32 },
    ]);
    expect(getEvolutionChain("glaivewing")).toEqual([
      { speciesId: "galeblade", evolvesAtLevel: undefined },
      { speciesId: "glaivewing", evolvesAtLevel: 30 },
    ]);
    expect(getEvolutionChain("barkit")).toEqual([
      { speciesId: "barkit", evolvesAtLevel: undefined },
      { speciesId: "barklynx", evolvesAtLevel: 34 },
    ]);
    expect(getEvolutionChain("wispoot")).toEqual([
      { speciesId: "wispoot", evolvesAtLevel: undefined },
      { speciesId: "hollowoot", evolvesAtLevel: 34 },
    ]);
    expect(getEvolutionChain("saplet")).toEqual([
      { speciesId: "saplet", evolvesAtLevel: undefined },
      { speciesId: "sapfang", evolvesAtLevel: 34 },
    ]);
    expect(getEvolutionChain("snapbud")).toEqual([
      { speciesId: "snapbud", evolvesAtLevel: undefined },
      { speciesId: "sporemaw", evolvesAtLevel: 34 },
    ]);
    expect(getEvolutionChain("cindermole")).toEqual([
      { speciesId: "cindermole", evolvesAtLevel: undefined },
      { speciesId: "coalback", evolvesAtLevel: 28 },
      { speciesId: "magmadillo", evolvesAtLevel: 46 },
    ]);
    expect(getEvolutionChain("cindernewt")).toEqual([
      { speciesId: "cindernewt", evolvesAtLevel: undefined },
      { speciesId: "ashwing", evolvesAtLevel: 28 },
      { speciesId: "volcadrake", evolvesAtLevel: 46 },
    ]);
    expect(getEvolutionChain("clinket")).toEqual([
      { speciesId: "clinket", evolvesAtLevel: undefined },
      { speciesId: "clangor", evolvesAtLevel: 28 },
      { speciesId: "anvilon", evolvesAtLevel: 46 },
    ]);
    expect(getEvolutionChain("snowdle")).toEqual([
      { speciesId: "snowdle", evolvesAtLevel: undefined },
      { speciesId: "frostcrest", evolvesAtLevel: 30 },
      { speciesId: "emperime", evolvesAtLevel: 48 },
    ]);
    expect(getEvolutionChain("snowtusk")).toEqual([
      { speciesId: "snowtusk", evolvesAtLevel: undefined },
      { speciesId: "frosthide", evolvesAtLevel: 30 },
      { speciesId: "glaciadon", evolvesAtLevel: 48 },
    ]);
    expect(getEvolutionChain("snowyn")).toEqual([
      { speciesId: "snowyn", evolvesAtLevel: undefined },
      { speciesId: "aurorane", evolvesAtLevel: 30 },
      { speciesId: "borealux", evolvesAtLevel: 48 },
    ]);
    expect(getEvolutionChain("nebuleap")).toEqual([
      { speciesId: "nebuleap", evolvesAtLevel: undefined },
      { speciesId: "astragale", evolvesAtLevel: 34 },
      { speciesId: "celestallion", evolvesAtLevel: 52 },
    ]);
    expect(getEvolutionChain("solcub")).toEqual([
      { speciesId: "solcub", evolvesAtLevel: undefined },
      { speciesId: "heliogrif", evolvesAtLevel: 34 },
      { speciesId: "solarex", evolvesAtLevel: 52 },
    ]);
    expect(getEvolutionChain("cosmip")).toEqual([
      { speciesId: "cosmip", evolvesAtLevel: undefined },
      { speciesId: "astravern", evolvesAtLevel: 36 },
      { speciesId: "aetherion", evolvesAtLevel: 54 },
    ]);
    expect(getEvolutionChain("pebblit")).toEqual([
      { speciesId: "pebblit", evolvesAtLevel: undefined },
      { speciesId: "geocrag", evolvesAtLevel: 18 },
      { speciesId: "amethytan", evolvesAtLevel: 36 },
    ]);
    expect(getEvolutionChain("kelpup")).toEqual([
      { speciesId: "kelpup", evolvesAtLevel: undefined },
      { speciesId: "kelpstream", evolvesAtLevel: 18 },
      { speciesId: "tidewarden", evolvesAtLevel: 36 },
    ]);
    expect(getEvolutionChain("wicklet")).toEqual([
      { speciesId: "wicklet", evolvesAtLevel: undefined },
      { speciesId: "lanternox", evolvesAtLevel: 18 },
      { speciesId: "pharosoul", evolvesAtLevel: 36 },
    ]);
    expect(getEvolutionChain("inklet")).toEqual([
      { speciesId: "inklet", evolvesAtLevel: undefined },
      { speciesId: "inkvail", evolvesAtLevel: 18 },
      { speciesId: "krakenveil", evolvesAtLevel: 36 },
    ]);
    expect(getEvolutionChain("dunecko")).toEqual([
      { speciesId: "dunecko", evolvesAtLevel: undefined },
      { speciesId: "glassback", evolvesAtLevel: 18 },
      { speciesId: "miragedon", evolvesAtLevel: 36 },
    ]);
    expect(getEvolutionChain("scuttlet")).toEqual([
      { speciesId: "scuttlet", evolvesAtLevel: undefined },
      { speciesId: "shellguard", evolvesAtLevel: 24 },
    ]);
    expect(getEvolutionChain("glimstar")).toEqual([
      { speciesId: "glimstar", evolvesAtLevel: undefined },
      { speciesId: "corallume", evolvesAtLevel: 26 },
    ]);
    expect(getEvolutionChain("gullpip")).toEqual([
      { speciesId: "gullpip", evolvesAtLevel: undefined },
      { speciesId: "albacrest", evolvesAtLevel: 24 },
    ]);
    expect(getEvolutionChain("tuskip")).toEqual([
      { speciesId: "tuskip", evolvesAtLevel: undefined },
      { speciesId: "anchortusk", evolvesAtLevel: 28 },
    ]);
    expect(getEvolutionChain("loomcap")).toEqual([
      { speciesId: "loomcap", evolvesAtLevel: undefined },
      { speciesId: "mycelume", evolvesAtLevel: 24 },
    ]);
    expect(getEvolutionChain("gliderin")).toEqual([
      { speciesId: "gliderin", evolvesAtLevel: undefined },
      { speciesId: "sparksoar", evolvesAtLevel: 26 },
    ]);

    for (const [baseId, evoId, evoLevel, sigMoveId] of [
      ["barkit", "barklynx", 34, "bough_stalker"],
      ["wispoot", "hollowoot", 34, "lantern_requiem"],
      ["saplet", "sapfang", 34, "amber_pincer"],
      ["snapbud", "sporemaw", 34, "venom_maul"],
      ["cindermole", "coalback", 28, "coal_shell_slam"],
      ["coalback", "magmadillo", 46, "molten_wheel"],
      ["cindernewt", "ashwing", 28, "cinder_plume"],
      ["ashwing", "volcadrake", 46, "caldera_dive"],
      ["clinket", "clangor", 28, "gong_breaker"],
      ["clangor", "anvilon", 46, "meteor_hammer"],
      ["snowdle", "frostcrest", 30, "steel_glacier"],
      ["frostcrest", "emperime", 48, "crown_avalanche"],
      ["snowtusk", "frosthide", 30, "glacier_tusk"],
      ["frosthide", "glaciadon", 48, "glacial_stampede"],
      ["snowyn", "aurorane", 30, "aurora_ribbon"],
      ["aurorane", "borealux", 48, "starfrost_crown"],
      ["nebuleap", "astragale", 34, "skywing_surge"],
      ["astragale", "celestallion", 52, "kirin_starfall"],
      ["solcub", "heliogrif", 34, "helios_dive"],
      ["heliogrif", "solarex", 52, "solar_dragon_flare"],
      ["cosmip", "astravern", 36, "nebula_wyrm_rush"],
      ["pebblit", "geocrag", 18, "geode_knuckle"],
      ["geocrag", "amethytan", 36, "prism_mind_crush"],
      ["kelpup", "kelpstream", 18, "stream_surge"],
      ["kelpstream", "tidewarden", 36, "kelp_tide_lash"],
      ["wicklet", "lanternox", 18, "harbor_ember_rush"],
      ["lanternox", "pharosoul", 36, "phantom_beacon"],
      ["inklet", "inkvail", 18, "veil_lash"],
      ["inkvail", "krakenveil", 36, "abyssal_cloak"],
      ["dunecko", "glassback", 18, "prism_ridge_ram"],
      ["glassback", "miragedon", 36, "mirage_tectonic"],
      ["scuttlet", "shellguard", 24, "citadel_pincer"],
      ["glimstar", "corallume", 26, "coral_radiance"],
      ["gullpip", "albacrest", 24, "admiral_swoop"],
      ["tuskip", "anchortusk", 28, "anchor_breaker"],
      ["loomcap", "mycelume", 24, "lotus_spore_bloom"],
      ["gliderin", "sparksoar", 26, "volt_wing_flash"],
    ] as const) {
      const baseMon = createOwnedMonster(baseId, evoLevel, `m_${baseId}`);
      const res = evolveMonster(baseMon);
      expect(res.evolved).toBe(true);
      expect(res.toSpeciesId).toBe(evoId);
      const offered = [...res.learnedMoves, ...res.pendingMovesToLearn].map((m) => m.id);
      expect(offered).toContain(sigMoveId);
    }

    const fox15 = createOwnedMonster("emberfox", 15, "m_evo");
    expect(getPendingEvolution(fox15)).toBeNull();

    const fox16 = { ...fox15, level: 16 };
    const pending = getPendingEvolution(fox16);
    expect(pending).toEqual({
      monsterId: "m_evo",
      fromSpeciesId: "emberfox",
      toSpeciesId: "flarefang",
      requiredLevel: 16,
    });

    const evoRes = evolveMonster(fox16);
    expect(evoRes.evolved).toBe(true);
    expect(evoRes.monster.speciesId).toBe("flarefang");
    expect(evoRes.statGains.maxHp).toBeGreaterThan(0);
    expect(evoRes.statGains.attack).toBeGreaterThan(0);
    expect(evoRes.monster.maxHp).toBeGreaterThan(fox16.maxHp);
    // Preserves previously known Stage 1 moves and offers/learns signature evolution move
    expect(getActiveMonsterMoves(evoRes.monster).length).toBe(4);
    // Retained move IDs resolve to the evolved species' own stronger variant
    const retainedScratch = getActiveMonsterMoves(evoRes.monster).find((m) => m.id === "scratch");
    expect(retainedScratch?.power).toBe(
      MONSTER_SPECIES.flarefang.moves.find((m) => m.id === "scratch")!.power,
    );
    const sigLearnedOrPending = [
      ...evoRes.learnedMoves,
      ...evoRes.pendingMovesToLearn,
    ].map((m) => m.id);
    expect(sigLearnedOrPending).toContain("flame_fang");
  });

  test("XP leveling scales HP, queues 5th+ moves for replacement, and supports move swapping", () => {
    const mon = createOwnedMonster("twigkin", 1, "m1");
    const r = applyMonsterXp(mon, 45);
    expect(r.leveledUp).toBe(true);
    expect(r.newLevel).toBe(2);
    expect(r.monster.maxHp).toBeGreaterThan(mon.maxHp);
    expect(r.monster.hp).toBeGreaterThan(mon.hp);

    const lv17 = createOwnedMonster("emberfox", 17, "m17");
    expect(getActiveMonsterMoves(lv17).length).toBe(4);
    const up18 = applyMonsterXp(lv17, monsterXpForNextLevel(17));
    expect(up18.newLevel).toBe(18);
    expect(up18.pendingMovesToLearn.map((m) => m.id)).toContain("flame_dash");
    const swapped = replaceMonsterMove(up18.monster, "flame_dash", "scratch");
    expect(getActiveMonsterMoves(swapped).map((m) => m.id)).toContain("flame_dash");
    expect(getActiveMonsterMoves(swapped).map((m) => m.id)).not.toContain("scratch");
  });

  test("damage and catch odds respond to streaks, weakness, stat stages, burn, and low HP", () => {
    const quickFire = MONSTER_SPECIES.emberfox.moves.find(
      (m) => m.element === "fire" && m.power > 0,
    )!;
    const normal = calculateMoveDamage({
      attackerSpeciesId: "emberfox",
      attackerLevel: 8,
      defenderSpeciesId: "voltkit",
      defenderLevel: 8,
      move: quickFire,
      streak: 0,
    });
    const boosted = calculateMoveDamage({
      attackerSpeciesId: "emberfox",
      attackerLevel: 8,
      defenderSpeciesId: "voltkit",
      defenderLevel: 8,
      move: quickFire,
      streak: 0,
      attackerAtkStage: 2,
    });
    const burned = calculateMoveDamage({
      attackerSpeciesId: "emberfox",
      attackerLevel: 8,
      defenderSpeciesId: "voltkit",
      defenderLevel: 8,
      move: quickFire,
      streak: 0,
      attackerBurned: true,
    });
    expect(boosted.damage).toBeGreaterThan(normal.damage);
    expect(burned.damage).toBeLessThan(normal.damage);

    const superCrit = calculateMoveDamage({
      attackerSpeciesId: "emberfox",
      attackerLevel: 8,
      defenderSpeciesId: "twigkin",
      defenderLevel: 8,
      move: quickFire,
      streak: 2,
    });
    expect(superCrit.effectiveness).toBe("super");
    expect(superCrit.isCrit).toBe(true);
    expect(superCrit.damage).toBeGreaterThan(normal.damage);

    const fullHpCatch = calculateCatchChance({
      speciesId: "voltkit",
      hpRatio: 1,
      isSneak: false,
    });
    const lowHpSneak = calculateCatchChance({
      speciesId: "voltkit",
      hpRatio: 0.2,
      isSneak: true,
      streak: 3,
    });
    expect(lowHpSneak).toBeGreaterThan(fullHpCatch);
  });

  test("training gives a small edge at parity, not a four level advantage", () => {
    for (const species of ["twigkin", "emberfox", "dewshell", "burrpup"] as const) {
      // Mirror the same basic move to isolate training from type and move choice.
      const duel = (wildLevel: number) => {
        const playerHp = monsterStatsForLevel(species, 7).maxHp;
        const wildHp = monsterStatsForLevel(species, wildLevel, { isWild: true }).maxHp;
        const hit = (isWild: boolean, streak = 0) => calculateMoveDamage({
          attackerSpeciesId: species,
          defenderSpeciesId: species,
          attackerLevel: isWild ? wildLevel : 7,
          defenderLevel: isWild ? 7 : wildLevel,
          move: MONSTER_SPECIES[species].moves[0],
          isWild,
          defenderIsWild: !isWild,
          streak,
        }).damage;
        return { playerHp, wildHp, hit };
      };
      const even = duel(7);
      const advantage = (even.hit(false) * even.playerHp) / (even.hit(true) * even.wildHp);
      expect(advantage).toBeGreaterThan(1);
      expect(advantage).toBeLessThan(1.3);

      const { playerHp, wildHp, hit } = duel(11);
      expect(wildHp).toBeGreaterThan(playerHp);
      expect(hit(true)).toBeGreaterThan(hit(false));
      // Even with a perfect streak and the full normal opening hit, no easy win.
      const playerTurns = Math.ceil(playerHp / hit(true));
      let dealt = Math.round(wildHp * 0.18);
      for (let turn = 1; turn <= playerTurns; turn++) dealt += hit(false, turn);
      expect(dealt).toBeLessThan(wildHp);
    }
  });

  test("monsterDisplayName prefers nickname over species name", () => {
    const m = createOwnedMonster("dewshell", 2, "m2", { nickname: "Splashy" });
    expect(monsterDisplayName(m)).toBe("Splashy");
    expect(monsterDisplayName({ ...m, nickname: "   " })).toBe("Dewshell");
  });

  test("normalizeMonsterSave backfills swapped Lv 5/8 moves for existing saves cleanly", () => {
    const preSwapLv6 = {
      ...createOwnedMonster("emberfox", 6, "fox_lv6"),
      knownMoveIds: ["scratch", "tail_glow"],
    };
    const missedLv8 = {
      ...createOwnedMonster("emberfox", 8, "fox_lv8"),
      knownMoveIds: ["scratch", "tail_glow"],
    };
    const tankLv6 = {
      ...createOwnedMonster("dewshell", 6, "dew_lv6"),
      knownMoveIds: ["bubble_pop", "shell_curl"],
    };
    const fullMovesLv16 = {
      ...createOwnedMonster("emberfox", 16, "fox_lv16"),
      knownMoveIds: ["scratch", "tail_glow", "quick_dash", "flame_dash"],
    };

    const normalized = normalizeMonsterSave({
      profileId: "test_backfill",
      monsters: [preSwapLv6, missedLv8, tankLv6, fullMovesLv16],
    });

    const [nFox6, nFox8, nDew6, nFox16] = normalized.monsters;
    // Lv 5-7 pre-swap Wildling swaps old Lv 5 buff -> new Lv 5 attack, then learns buff at Lv 8
    expect(nFox6.knownMoveIds).toEqual(["scratch", "ember_lob"]);
    const leveled8 = applyMonsterXp(nFox6, 500);
    expect(leveled8.newLevel).toBeGreaterThanOrEqual(8);
    expect(leveled8.learnedMoves.map((m) => m.id)).toContain("tail_glow");
    expect(leveled8.monster.knownMoveIds).toContain("ember_lob");
    expect(leveled8.monster.knownMoveIds).toContain("tail_glow");

    // Lv 8+ with a free slot missing the Lv 5 move gets it inserted before Lv 8 move
    expect(nFox8.knownMoveIds).toEqual(["scratch", "ember_lob", "tail_glow"]);

    // Dewshell's swapped Lv 5/8 moves upgrade pre-swap Lv 6 saves to Bubble Jet; 4-move higher-level Wildlings stay untouched
    expect(nDew6.knownMoveIds).toEqual(["bubble_pop", "bubble_jet"]);
    expect(nFox16.knownMoveIds).toEqual(["scratch", "tail_glow", "quick_dash", "flame_dash"]);

    // Idempotent across repeated normalizations
    const again = normalizeMonsterSave(normalized);
    expect(again.monsters.map((m) => m.knownMoveIds)).toEqual(
      normalized.monsters.map((m) => m.knownMoveIds),
    );

    // Accepts r3_canopy and r4_cindersteppe as first-class playable zones
    const canopySave = normalizeMonsterSave({
      profileId: "canopy_explorer",
      currentZoneId: "r3_canopy",
    });
    expect(canopySave.currentZoneId).toBe("r3_canopy");

    const cinderSave = normalizeMonsterSave({
      profileId: "cinder_explorer",
      currentZoneId: "r4_cindersteppe",
    });
    expect(cinderSave.currentZoneId).toBe("r4_cindersteppe");

    const frostSave = normalizeMonsterSave({
      profileId: "frost_explorer",
      currentZoneId: "r5_frostspire",
    });
    expect(frostSave.currentZoneId).toBe("r5_frostspire");

    const citadelSave = normalizeMonsterSave({
      profileId: "citadel_explorer",
      currentZoneId: "c1_starfall_citadel",
    });
    expect(citadelSave.currentZoneId).toBe("c1_starfall_citadel");
  });

  test("no evolving species learns a pre-evolution move at the exact level its evolution teaches a learnOnEvolve signature move", () => {
    for (const sp of Object.values(MONSTER_SPECIES)) {
      if (!sp.evolvesTo) continue;
      const evo = MONSTER_SPECIES[sp.evolvesTo.speciesId];
      const evoLevel = sp.evolvesTo.level;
      const hasEvolveSignature = evo.moves.some((m) => m.learnOnEvolve);
      if (!hasEvolveSignature) continue;
      const colliding = sp.moves.filter((m) => m.learnLevel === evoLevel);
      expect(colliding.map((m) => `${sp.id}@${evoLevel}:${m.name}`)).toEqual([]);
    }

    // Specifically verify Emberfox hitting Lv 16 prompts evolution to Flarefang (Flame Fang) without double-prompting Flame Burst
    const lv15Fox = createOwnedMonster("emberfox", 15, "fox_evo_check");
    const leveled = applyMonsterXp(lv15Fox, monsterXpForNextLevel(15));
    expect(leveled.newLevel).toBe(16);
    expect(leveled.pendingMovesToLearn).toEqual([]);
    const evolved = evolveMonster(leveled.monster);
    expect(evolved.evolved).toBe(true);
    expect(evolved.toSpeciesId).toBe("flarefang");
    expect(evolved.pendingMovesToLearn.map((m) => m.name)).toEqual(["Flame Fang"]);
  });
});
