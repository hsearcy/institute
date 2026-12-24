import { describe, expect, test } from "bun:test";
import {
  FRIENDLY_NPCS,
  TRAINERS,
  getFriendlyNpcDialogue,
  getNpcTurnInInfo,
  getQuestTurnInDialogue,
  normalizeMonsterSave,
  resolveTrainerPortrait,
  resolveTrainerVisual,
  type NpcVisualKind,
  type PlayerGender,
} from "@institute/shared";
import { NPC_GLB_PATHS } from "../src/monsters/NpcActor";

const NEW_36_VISUAL_KINDS: readonly NpcVisualKind[] = [
  // Hero / Warden / Boss / Friendly Town NPCs (13)
  "warden_kael",
  "forgemaster_torin",
  "warden_astrid",
  "captain_rook",
  "miller_hale",
  "camp_cook",
  "old_sal",
  "keeper_soren",
  "sketcher_pip",
  "prospector_dara",
  "smith_tavi",
  "astronomer_soren",
  "guide_freya",
  // Zone 1 Meadow Trainers (5)
  "forager_female",
  "hiker_female",
  "bridgekeeper_owen",
  "apprentice_meadow_f",
  "apprentice_meadow_m",
  // Zone 2 Driftglass Coast Trainers (4)
  "fisher_kid",
  "sailor_female",
  "coastal_officer_f",
  "watcher_coastal_m",
  // Zone 3 Whispering Canopy Trainers (5)
  "canopy_climber_f",
  "botanist_mae",
  "scout_bramble",
  "collector_orlo",
  "canopy_ranger_m",
  // Zone 4 Cindersteppe Basin Trainers (4)
  "canyon_scout_m",
  "mesa_climber_f",
  "forge_guard_m",
  "forge_apprentice_f",
  // Zone 5 Frostspire Peaks Trainers (5)
  "alpine_scout_m",
  "alpine_hiker_f",
  "keeper_halvor",
  "guard_valen",
  "star_apprentice_f",
];

const ZONE6_VISUAL_KINDS: readonly NpcVisualKind[] = [
  "archivist_celeste",
  "cloudsmith_orin",
  "sage_aurelia",
  "sage_vesper",
  "knight_callum",
  "acolyte_iris",
  "acolyte_cyrus",
];

const GENERIC_VISUAL_KINDS = new Set<NpcVisualKind>([
  "villager",
  "hiker",
  "sailor",
  "scout_rookie",
]);

describe("NPC portrait & 3D model parity", () => {
  test("all 36 new NpcVisualKind entries plus 7 Zone 6 entries map to /assets/npcs/<kind>.glb", () => {
    expect(NEW_36_VISUAL_KINDS).toHaveLength(36);
    for (const kind of NEW_36_VISUAL_KINDS) {
      expect(NPC_GLB_PATHS[kind]).toBe(`/assets/npcs/${kind}.glb`);
    }
    expect(ZONE6_VISUAL_KINDS).toHaveLength(7);
    for (const kind of ZONE6_VISUAL_KINDS) {
      expect(NPC_GLB_PATHS[kind]).toBe(`/assets/npcs/${kind}.glb`);
    }
  });

  test("every FRIENDLY_NPCS entry has a non-empty portraitId, a valid GLB path, and no generic visualKind", () => {
    for (const npc of FRIENDLY_NPCS) {
      expect(npc.portraitId, `${npc.id} missing portraitId`).toBeTruthy();
      expect(
        NPC_GLB_PATHS[npc.visualKind],
        `${npc.id} visualKind "${npc.visualKind}" missing in NPC_GLB_PATHS`,
      ).toMatch(/^\/assets\/npcs\/[a-z0-9_]+\.glb$/);
      expect(
        GENERIC_VISUAL_KINDS.has(npc.visualKind),
        `${npc.id} should not use generic visualKind "${npc.visualKind}"`,
      ).toBe(false);

      const turnIn = getNpcTurnInInfo(npc.id);
      expect(turnIn.portraitId, `getNpcTurnInInfo(${npc.id}) missing portraitId`).toBe(
        npc.portraitId,
      );
    }
  });

  test("every TRAINERS entry has a non-empty portraitId and visualKind in NPC_GLB_PATHS for both genders", () => {
    const genders: PlayerGender[] = ["boy", "girl"];
    for (const trainer of TRAINERS) {
      for (const gender of genders) {
        const portraitId = resolveTrainerPortrait(trainer, gender);
        expect(
          portraitId,
          `${trainer.id} (${gender}) missing portraitId`,
        ).toBeTruthy();

        const visualKind = resolveTrainerVisual(trainer, gender);
        expect(
          NPC_GLB_PATHS[visualKind],
          `${trainer.id} (${gender}) visualKind "${visualKind}" missing in NPC_GLB_PATHS`,
        ).toMatch(/^\/assets\/npcs\/[a-z0-9_]+\.glb$/);
      }
    }
  });

  test("Wardens never reuse warden_rowan and Captain Rook never reuses stray_bram", () => {
    const byId = new Map(TRAINERS.map((t) => [t.id, t]));

    const kael = byId.get("tr_r3_kael");
    const torin = byId.get("tr_r4_torin");
    const astrid = byId.get("tr_r5_astrid");
    const rook = byId.get("tr_r4_rook");

    expect(kael?.visualKind).toBe("warden_kael");
    expect(torin?.visualKind).toBe("forgemaster_torin");
    expect(astrid?.visualKind).toBe("warden_astrid");
    expect(rook?.visualKind).toBe("captain_rook");

    for (const warden of [kael, torin, astrid]) {
      expect(warden?.visualKind).not.toBe("warden_rowan");
    }
    expect(rook?.visualKind).not.toBe("stray_bram");

    const allWardens = TRAINERS.filter((t) => t.role === "warden");
    const wardenKinds = allWardens.map((w) => resolveTrainerVisual(w, "boy"));
    expect(new Set(wardenKinds).size).toBe(allWardens.length);
  });

  test("Sketcher Pip has portraitId 'sketcher_pip' across data, turn-in info, and story dialogues", () => {
    const pip = FRIENDLY_NPCS.find((n) => n.id === "npc_sketcher_pip");
    expect(pip?.visualKind).toBe("sketcher_pip");
    expect(pip?.portraitId).toBe("sketcher_pip");
    expect(getNpcTurnInInfo("npc_sketcher_pip").portraitId).toBe("sketcher_pip");

    const base = normalizeMonsterSave({
      profileId: "hero_boy",
      name: "Alex",
      gender: "boy",
      starterChosen: true,
    });
    expect(getFriendlyNpcDialogue("npc_sketcher_pip", base).portraitId).toBe("sketcher_pip");

    const withBook = { ...base, collectedItems: ["hollow_sketchbook"] };
    expect(getFriendlyNpcDialogue("npc_sketcher_pip", withBook).portraitId).toBe("sketcher_pip");

    const claimed = { ...withBook, claimedQuests: ["q_r3_hollow_sketchbook"] };
    expect(getFriendlyNpcDialogue("npc_sketcher_pip", claimed).portraitId).toBe("sketcher_pip");
    expect(getQuestTurnInDialogue("q_r3_hollow_sketchbook", claimed).portraitId).toBe(
      "sketcher_pip",
    );
  });

  test("exact trainer visualKind wiring matches the 36-model roster", () => {
    const expected: Record<string, NpcVisualKind> = {
      // Hero / Warden / Boss
      tr_r3_kael: "warden_kael",
      tr_r4_torin: "forgemaster_torin",
      tr_r5_astrid: "warden_astrid",
      tr_r4_rook: "captain_rook",
      // Zone 1
      tr_r1_nia: "forager_female",
      tr_r1_south_ranger: "forager_female",
      tr_r1_tessa: "hiker_female",
      tr_r1_owen: "bridgekeeper_owen",
      tr_r1_fern: "apprentice_meadow_f",
      tr_r1_jasper: "apprentice_meadow_m",
      tr_r1_cole: "apprentice_meadow_m",
      tr_r1_milo: "scout_rookie",
      tr_r1_west_scout: "scout_rookie",
      // Zone 2
      tr_r2_sammy: "fisher_kid",
      tr_r2_leo: "fisher_kid",
      tr_r2_juno: "sailor_female",
      tr_r2_nadia: "coastal_officer_f",
      tr_r2_cora: "coastal_officer_f",
      tr_r2_eli: "watcher_coastal_m",
      tr_r2_penn: "sailor",
      // Zone 3
      tr_r3_ivy: "canopy_climber_f",
      tr_r3_wren: "canopy_climber_f",
      tr_r3_mae: "botanist_mae",
      tr_r3_bramble: "scout_bramble",
      tr_r3_orlo: "collector_orlo",
      tr_r3_vance: "canopy_ranger_m",
      tr_r3_orin: "canopy_ranger_m",
      tr_r3_alder: "canopy_ranger_m",
      tr_r3_moss: "canopy_ranger_m",
      // Zone 4
      tr_r4_kellan: "canyon_scout_m",
      tr_r4_bren: "canyon_scout_m",
      tr_r4_nora: "mesa_climber_f",
      tr_r4_sable: "mesa_climber_f",
      tr_r4_dante: "forge_guard_m",
      tr_r4_flintsmith: "forge_guard_m",
      tr_r4_ember: "forge_apprentice_f",
      tr_r4_kora: "forge_apprentice_f",
      // Zone 5
      tr_r5_bjorn: "alpine_scout_m",
      tr_r5_nils: "alpine_scout_m",
      tr_r5_orion: "alpine_scout_m",
      tr_r5_ingrid: "alpine_hiker_f",
      tr_r5_halvor: "keeper_halvor",
      tr_r5_valen: "guard_valen",
      tr_r5_lyra: "star_apprentice_f",
      tr_r5_nova: "star_apprentice_f",
      // Zone 6
      tr_c1_iris: "acolyte_iris",
      tr_c1_cyrus: "acolyte_cyrus",
      tr_c1_aurelia: "sage_aurelia",
      tr_c1_vesper: "sage_vesper",
      tr_c1_callum: "knight_callum",
      tr_c1_rook: "captain_rook",
    };

    const byId = new Map(TRAINERS.map((t) => [t.id, t]));
    for (const [id, kind] of Object.entries(expected)) {
      const trainer = byId.get(id);
      expect(trainer, `missing trainer ${id}`).toBeDefined();
      expect(resolveTrainerVisual(trainer!, "boy"), `${id} visualKind mismatch`).toBe(kind);
    }
  });
});
