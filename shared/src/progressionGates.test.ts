import { describe, expect, test } from "bun:test";
import type { MonsterSaveState } from "./monsters";
import {
  PROGRESSION_GATES,
  TRAINERS,
  WORLD_COLLECTIBLES,
  findBlockingProgressionGate,
  findGatesUsingCollectible,
  findLockedGateForSwitch,
  findLockedGateForTrainer,
  isProgressionGateOpen,
  projectOutOfProgressionGate,
  type ProgressionGateState,
} from "./wildreach";
import {
  STORY_DISCOVERY_BEATS,
  findNextStoryDiscoveryBeat,
  getTrainerStoryScript,
} from "./wildreachStory";

const ANY_DASH = /[-–—]/;

function makeGateState(overrides: Partial<ProgressionGateState> = {}): ProgressionGateState {
  return {
    collectedItems: [],
    storyFlags: [],
    defeatedTrainers: [],
    badges: [],
    ...overrides,
  };
}

function makeStoryState(overrides: Partial<MonsterSaveState> = {}): MonsterSaveState {
  return {
    version: 1,
    name: "Alex",
    gender: "boy",
    cloakColor: "crimson",
    starterChosen: true,
    currentZoneId: "r1_sunmeadow",
    monsters: [],
    discoveredSpecies: ["emberfox"],
    orbs: 5,
    tonics: 3,
    xpBerries: 1,
    coins: 100,
    badges: [],
    defeatedTrainers: [],
    storyFlags: [],
    collectedItems: [],
    claimedQuests: [],
    chestsOpened: [],
    battlesWon: 0,
    updatedAt: 0,
    ...overrides,
  };
}

const EXPECTED_GATE_IDS = [
  "gate_r1_bridge",
  "gate_r1_windmill",
  "gate_r2_pier",
  "gate_r2_tidecave",
  "gate_r2_lighthouse",
  "gate_r3_bridge",
  "gate_r3_ramp",
  "gate_r4_gorge",
  "gate_r4_quarry",
  "gate_r4_forge",
  "gate_r5_icebridge",
  "gate_r5_glacier",
  "gate_r5_observatory",
  "gate_c1_dais",
] as const;

const NEW_KEY_COLLECTIBLE_IDS = [
  "col_r1_bridge_crank",
  "col_r1_windmill_key",
  "col_r2_pier_key_north",
  "col_r2_pier_key_south",
  "col_r2_causeway_key",
  "col_r3_bridge_pulley",
  "col_r3_lantern_core",
  "col_r4_gorge_winch",
  "col_r4_quarry_seal",
  "col_r4_forge_igniter",
  "col_r5_ice_crank",
  "col_r5_glacier_key",
  "col_r5_star_lens",
  "col_c1_sun_seal",
  "col_c1_moon_seal",
  "col_c1_comet_seal",
] as const;

describe("Wildreach progression gates", () => {
  test("defines all 14 progression gates and their required key collectibles", () => {
    expect(PROGRESSION_GATES.map((g) => g.id)).toEqual([...EXPECTED_GATE_IDS]);

    for (const colId of NEW_KEY_COLLECTIBLE_IDS) {
      const col = WORLD_COLLECTIBLES.find((c) => c.id === colId);
      expect(col, `missing key collectible ${colId}`).toBeDefined();
      expect(findGatesUsingCollectible(colId).length).toBeGreaterThan(0);
    }

    for (const gate of PROGRESSION_GATES) {
      for (const reqId of gate.requiredCollectibles) {
        expect(
          WORLD_COLLECTIBLES.some((c) => c.id === reqId && c.zoneId === gate.zoneId),
          `${gate.id} collectible ${reqId} must exist in ${gate.zoneId}`,
        ).toBe(true);
      }
    }
  });

  test("all 14 gates start locked on a fresh save and unlock once exact collectibles or flags are obtained", () => {
    const fresh = makeGateState();
    for (const gate of PROGRESSION_GATES) {
      expect(isProgressionGateOpen(gate, fresh), `${gate.id} should start locked`).toBe(false);
    }

    // Partial keys for Shellwind Pier stay locked until BOTH keys are held
    const pierGate = PROGRESSION_GATES.find((g) => g.id === "gate_r2_pier")!;
    expect(
      isProgressionGateOpen(pierGate, makeGateState({ collectedItems: ["col_r2_pier_key_north"] })),
    ).toBe(false);
    expect(
      isProgressionGateOpen(pierGate, makeGateState({ collectedItems: ["col_r2_pier_key_south"] })),
    ).toBe(false);
    expect(
      isProgressionGateOpen(
        pierGate,
        makeGateState({ collectedItems: ["col_r2_pier_key_north", "col_r2_pier_key_south"] }),
      ),
    ).toBe(true);

    // Zone 4 forge gate stays locked if only collectible OR only flag is present
    const forgeGate = PROGRESSION_GATES.find((g) => g.id === "gate_r4_forge")!;
    expect(
      isProgressionGateOpen(forgeGate, makeGateState({ collectedItems: ["col_r4_forge_igniter"] })),
    ).toBe(false);
    expect(
      isProgressionGateOpen(forgeGate, makeGateState({ storyFlags: ["r4_gorge_cleared"] })),
    ).toBe(false);
    expect(
      isProgressionGateOpen(
        forgeGate,
        makeGateState({
          collectedItems: ["col_r4_forge_igniter"],
          storyFlags: ["r4_gorge_cleared"],
        }),
      ),
    ).toBe(true);

    // Zone 5 observatory gate stays locked if only collectible OR only flag is present
    const obsGate = PROGRESSION_GATES.find((g) => g.id === "gate_r5_observatory")!;
    expect(
      isProgressionGateOpen(obsGate, makeGateState({ collectedItems: ["col_r5_star_lens"] })),
    ).toBe(false);
    expect(
      isProgressionGateOpen(obsGate, makeGateState({ storyFlags: ["r5_camp_cleared"] })),
    ).toBe(false);
    expect(
      isProgressionGateOpen(
        obsGate,
        makeGateState({
          collectedItems: ["col_r5_star_lens"],
          storyFlags: ["r5_camp_cleared"],
        }),
      ),
    ).toBe(true);

    // Zone 6 Starfall Dais gate stays locked until ALL THREE Constellation Seals are held
    const daisGate = PROGRESSION_GATES.find((g) => g.id === "gate_c1_dais")!;
    expect(
      isProgressionGateOpen(daisGate, makeGateState({ collectedItems: ["col_c1_sun_seal"] })),
    ).toBe(false);
    expect(
      isProgressionGateOpen(
        daisGate,
        makeGateState({ collectedItems: ["col_c1_sun_seal", "col_c1_moon_seal"] }),
      ),
    ).toBe(false);
    expect(
      isProgressionGateOpen(
        daisGate,
        makeGateState({
          collectedItems: ["col_c1_sun_seal", "col_c1_moon_seal", "col_c1_comet_seal"],
        }),
      ),
    ).toBe(true);

    // Every gate unlocks when its exact required collectibles and required flags are present
    for (const gate of PROGRESSION_GATES) {
      const unlocked = makeGateState({
        collectedItems: [...gate.requiredCollectibles],
        storyFlags: [...(gate.requiredFlags ?? [])],
      });
      expect(isProgressionGateOpen(gate, unlocked), `${gate.id} should unlock with requirements`).toBe(true);
    }
  });

  test("existing saves with later trainers, flags, or badges auto-bypass earlier gates with zero softlocks", () => {
    for (const gate of PROGRESSION_GATES) {
      for (const trainerId of gate.autoBypassTrainers ?? []) {
        expect(
          isProgressionGateOpen(gate, makeGateState({ defeatedTrainers: [trainerId] })),
          `${gate.id} should auto-bypass when ${trainerId} is defeated`,
        ).toBe(true);
      }
      for (const flagId of gate.autoBypassFlags ?? []) {
        expect(
          isProgressionGateOpen(gate, makeGateState({ storyFlags: [flagId] })),
          `${gate.id} should auto-bypass when flag ${flagId} is set`,
        ).toBe(true);
      }
      for (const badgeId of gate.autoBypassBadges ?? []) {
        expect(
          isProgressionGateOpen(gate, makeGateState({ badges: [badgeId] })),
          `${gate.id} should auto-bypass when badge ${badgeId} is earned`,
        ).toBe(true);
      }
    }
  });

  test("findBlockingProgressionGate blocks inside oriented barrier boxes, clears campfires, and allows passage when open", () => {
    const fresh = makeGateState();

    for (const gate of PROGRESSION_GATES) {
      // Gate center is blocked while closed
      const hitCenter = findBlockingProgressionGate(gate.zoneId, gate.x, gate.z, fresh);
      expect(hitCenter?.id, `${gate.id} should block at center`).toBe(gate.id);

      // Point along local X inside halfWidth is blocked
      const c = Math.cos(gate.yaw);
      const s = Math.sin(gate.yaw);
      const alongX = gate.x + (gate.halfWidth * 0.7) * c;
      const alongZ = gate.z - (gate.halfWidth * 0.7) * s;
      expect(
        findBlockingProgressionGate(gate.zoneId, alongX, alongZ, fresh)?.id,
        `${gate.id} should block along bar width`,
      ).toBe(gate.id);

      // Point well outside halfWidth is NOT blocked
      const farX = gate.x + (gate.halfWidth + 3.0) * c;
      const farZ = gate.z - (gate.halfWidth + 3.0) * s;
      expect(
        findBlockingProgressionGate(gate.zoneId, farX, farZ, fresh),
        `${gate.id} should not block outside halfWidth`,
      ).toBeNull();

      // Pushed point lands safely outside the barrier box
      const pushed = projectOutOfProgressionGate(gate, gate.x, gate.z, 0.14);
      expect(
        findBlockingProgressionGate(gate.zoneId, pushed.x, pushed.z, fresh),
        `${gate.id} push-out point must not remain blocked`,
      ).toBeNull();

      // Once open, center is passable
      const openState = makeGateState({
        collectedItems: [...gate.requiredCollectibles],
        storyFlags: [...(gate.requiredFlags ?? [])],
      });
      expect(
        findBlockingProgressionGate(gate.zoneId, gate.x, gate.z, openState),
        `${gate.id} should allow passage when open`,
      ).toBeNull();
    }

    // Lighthouse Point Campfire at (104, -30) and Zone 4/5 campfires must stay completely unblocked
    expect(findBlockingProgressionGate("r2_driftglass", 104, -30, fresh)).toBeNull();
    expect(findBlockingProgressionGate("r4_cindersteppe", -84, 70, fresh)).toBeNull();
    expect(findBlockingProgressionGate("r4_cindersteppe", 24, 24, fresh)).toBeNull();
    expect(findBlockingProgressionGate("r4_cindersteppe", 54, -46, fresh)).toBeNull();
    expect(findBlockingProgressionGate("r5_frostspire", -84, 70, fresh)).toBeNull();
    expect(findBlockingProgressionGate("r5_frostspire", 24, 24, fresh)).toBeNull();
    expect(findBlockingProgressionGate("r5_frostspire", 54, -46, fresh)).toBeNull();
    // Zone 6 Starfall Citadel campfires must stay completely unblocked
    expect(findBlockingProgressionGate("c1_starfall_citadel", 12, 82, fresh)).toBeNull();
    expect(findBlockingProgressionGate("c1_starfall_citadel", -68, 22, fresh)).toBeNull();
    expect(findBlockingProgressionGate("c1_starfall_citadel", 68, 22, fresh)).toBeNull();
    expect(findBlockingProgressionGate("c1_starfall_citadel", -14, -58, fresh)).toBeNull();
  });

  test("gated trainers and sanctum switches stay locked until their gate opens", () => {
    const fresh = makeGateState();
    expect(findLockedGateForTrainer("tr_r1_bram_trix", fresh)?.id).toBe("gate_r1_windmill");
    expect(findLockedGateForTrainer("tr_r1_cole", fresh)?.id).toBe("gate_r1_windmill");
    expect(findLockedGateForTrainer("tr_r2_trix", fresh)?.id).toBe("gate_r2_tidecave");
    expect(findLockedGateForTrainer("tr_r2_nadia", fresh)?.id).toBe("gate_r2_lighthouse");
    expect(findLockedGateForTrainer("tr_r2_mara", fresh)?.id).toBe("gate_r2_lighthouse");
    expect(findLockedGateForSwitch("sw_r2_1", fresh)?.id).toBe("gate_r2_lighthouse");
    expect(findLockedGateForSwitch("sw_r2_2", fresh)?.id).toBe("gate_r2_lighthouse");
    expect(findLockedGateForTrainer("tr_r3_bramble", fresh)?.id).toBe("gate_r3_bridge");
    expect(findLockedGateForTrainer("tr_r3_vance", fresh)?.id).toBe("gate_r3_ramp");
    expect(findLockedGateForTrainer("tr_r4_bren", fresh)?.id).toBe("gate_r4_gorge");
    expect(findLockedGateForTrainer("tr_r4_grunt4b", fresh)?.id).toBe("gate_r4_quarry");
    expect(findLockedGateForTrainer("tr_r4_rook", fresh)?.id).toBe("gate_r4_quarry");
    expect(findLockedGateForTrainer("tr_r4_dante", fresh)?.id).toBe("gate_r4_forge");
    expect(findLockedGateForTrainer("tr_r4_ember", fresh)?.id).toBe("gate_r4_forge");
    expect(findLockedGateForTrainer("tr_r4_flintsmith", fresh)?.id).toBe("gate_r4_forge");
    expect(findLockedGateForTrainer("tr_r4_kora", fresh)?.id).toBe("gate_r4_forge");
    expect(findLockedGateForTrainer("tr_r4_torin", fresh)?.id).toBe("gate_r4_forge");
    expect(findLockedGateForSwitch("sw_r4_1", fresh)?.id).toBe("gate_r4_forge");
    expect(findLockedGateForSwitch("sw_r4_2", fresh)?.id).toBe("gate_r4_forge");
    expect(findLockedGateForTrainer("tr_r5_halvor", fresh)?.id).toBe("gate_r5_icebridge");
    expect(findLockedGateForTrainer("tr_r5_rival5", fresh)?.id).toBe("gate_r5_glacier");
    expect(findLockedGateForTrainer("tr_r5_valen", fresh)?.id).toBe("gate_r5_observatory");
    expect(findLockedGateForTrainer("tr_r5_lyra", fresh)?.id).toBe("gate_r5_observatory");
    expect(findLockedGateForTrainer("tr_r5_orion", fresh)?.id).toBe("gate_r5_observatory");
    expect(findLockedGateForTrainer("tr_r5_nova", fresh)?.id).toBe("gate_r5_observatory");
    expect(findLockedGateForTrainer("tr_r5_astrid", fresh)?.id).toBe("gate_r5_observatory");
    expect(findLockedGateForSwitch("sw_r5_1", fresh)?.id).toBe("gate_r5_observatory");
    expect(findLockedGateForSwitch("sw_r5_2", fresh)?.id).toBe("gate_r5_observatory");
    expect(findLockedGateForTrainer("tr_c1_rook", fresh)?.id).toBe("gate_c1_dais");

    const daisUnlocked = makeGateState({
      collectedItems: ["col_c1_sun_seal", "col_c1_moon_seal", "col_c1_comet_seal"],
    });
    expect(findLockedGateForTrainer("tr_c1_rook", daisUnlocked)).toBeNull();

    const obsUnlocked = makeGateState({
      collectedItems: ["col_r5_star_lens"],
      storyFlags: ["r5_camp_cleared"],
    });
    expect(findLockedGateForTrainer("tr_r5_valen", obsUnlocked)).toBeNull();
    expect(findLockedGateForTrainer("tr_r5_astrid", obsUnlocked)).toBeNull();
    expect(findLockedGateForSwitch("sw_r5_1", obsUnlocked)).toBeNull();
    expect(findLockedGateForSwitch("sw_r5_2", obsUnlocked)).toBeNull();

    const forgeUnlocked = makeGateState({
      collectedItems: ["col_r4_forge_igniter"],
      storyFlags: ["r4_gorge_cleared"],
    });
    expect(findLockedGateForTrainer("tr_r4_dante", forgeUnlocked)).toBeNull();
    expect(findLockedGateForTrainer("tr_r4_torin", forgeUnlocked)).toBeNull();
    expect(findLockedGateForSwitch("sw_r4_1", forgeUnlocked)).toBeNull();
    expect(findLockedGateForSwitch("sw_r4_2", forgeUnlocked)).toBeNull();

    const prismRecovered = makeGateState({ storyFlags: ["r2_prism_recovered"] });
    expect(findLockedGateForTrainer("tr_r2_nadia", prismRecovered)).toBeNull();
    expect(findLockedGateForSwitch("sw_r2_1", prismRecovered)).toBeNull();
    expect(findLockedGateForSwitch("sw_r2_2", prismRecovered)).toBeNull();

    const windmillKeyHeld = makeGateState({ collectedItems: ["col_r1_windmill_key"] });
    expect(findLockedGateForTrainer("tr_r1_bram_trix", windmillKeyHeld)).toBeNull();
    expect(findLockedGateForTrainer("tr_r1_cole", windmillKeyHeld)).toBeNull();
  });

  test("Zone 2 tightened triggers and Zone 3 NW Mossveil Hollow additions work accurately", () => {
    // beat_r2_causeway matches actual areaName "Pier & Sea Stack Causeway"
    const causewayHit = findNextStoryDiscoveryBeat({
      state: makeStoryState({
        currentZoneId: "r2_driftglass",
        storyFlags: ["story_beat_coast_arrival"],
      }),
      zoneId: "r2_driftglass",
      x: 38,
      z: 6,
      areaLabel: "Pier & Sea Stack Causeway",
    });
    expect(causewayHit?.beat.id).toBe("beat_r2_causeway");

    // beat_r2_headland_fork fires on Eastern Headland fork at (116, 6)
    const forkHit = findNextStoryDiscoveryBeat({
      state: makeStoryState({
        currentZoneId: "r2_driftglass",
        storyFlags: ["story_beat_coast_arrival", "story_beat_causeway"],
      }),
      zoneId: "r2_driftglass",
      x: 116,
      z: 6,
      areaLabel: "Pier & Sea Stack Causeway",
    });
    expect(forkHit?.beat.id).toBe("beat_r2_headland_fork");

    // beat_r2_leaning_lighthouse does NOT fire early at Lighthouse Point Campfire (104, -30)
    const earlyLighthouse = findNextStoryDiscoveryBeat({
      state: makeStoryState({
        currentZoneId: "r2_driftglass",
        storyFlags: ["story_beat_coast_arrival", "story_beat_causeway", "story_beat_headland_fork"],
      }),
      zoneId: "r2_driftglass",
      x: 104,
      z: -30,
      areaLabel: "The Leaning Lighthouse",
    });
    expect(earlyLighthouse).toBeNull();

    // beat_r2_leaning_lighthouse DOES fire inside the Leaning Lighthouse Courtyard (132, -74)
    const courtyardLighthouse = findNextStoryDiscoveryBeat({
      state: makeStoryState({
        currentZoneId: "r2_driftglass",
        storyFlags: ["story_beat_coast_arrival", "story_beat_causeway", "story_beat_headland_fork"],
      }),
      zoneId: "r2_driftglass",
      x: 132,
      z: -74,
      areaLabel: "The Leaning Lighthouse",
    });
    expect(courtyardLighthouse?.beat.id).toBe("beat_r2_leaning_lighthouse");

    // Zone 3 NW Mossveil Hollow trainer & shrine/ring beats
    const orin = TRAINERS.find((t) => t.id === "tr_r3_orin");
    expect(orin).toBeDefined();
    expect(orin?.x).toBe(-66);
    expect(orin?.z).toBe(-48);
    expect(orin?.team).toEqual([
      { speciesId: "barkit", level: 32 },
      { speciesId: "wispoot", level: 33 },
      { speciesId: "gliderin", level: 34 },
    ]);

    const shrineBeat = findNextStoryDiscoveryBeat({
      state: makeStoryState({
        currentZoneId: "r3_canopy",
        storyFlags: ["story_beat_canopy_arrival"],
      }),
      zoneId: "r3_canopy",
      x: -82,
      z: -72,
      areaLabel: "Mossroot Floor",
    });
    expect(shrineBeat?.beat.id).toBe("beat_r3_mossveil_shrine");

    const ringBeat = findNextStoryDiscoveryBeat({
      state: makeStoryState({
        currentZoneId: "r3_canopy",
        storyFlags: ["story_beat_canopy_arrival", "story_beat_mossveil_shrine"],
      }),
      zoneId: "r3_canopy",
      x: 82,
      z: -76,
      areaLabel: "The Treetop Ring",
    });
    expect(ringBeat?.beat.id).toBe("beat_r3_treetop_ring");
  });

  test("all gate, key collectible, trainer, and discovery beat copy is 100% dash-free", () => {
    for (const gate of PROGRESSION_GATES) {
      for (const text of [
        gate.label,
        gate.lockedSpeaker,
        gate.lockedRole,
        gate.unlockedBanner,
        ...gate.lockedLines,
      ]) {
        expect(ANY_DASH.test(text), `Gate ${gate.id} contains dash: ${text}`).toBe(false);
      }
    }

    for (const colId of NEW_KEY_COLLECTIBLE_IDS) {
      const col = WORLD_COLLECTIBLES.find((c) => c.id === colId)!;
      expect(ANY_DASH.test(col.label), `Collectible ${colId} contains dash: ${col.label}`).toBe(false);
    }

    const orin = TRAINERS.find((t) => t.id === "tr_r3_orin")!;
    for (const text of [
      typeof orin.displayName === "string" ? orin.displayName : orin.displayName.boy,
      orin.title,
      orin.introLine,
      orin.victoryLine,
      orin.defeatLine,
      orin.postDefeatLine,
    ]) {
      expect(ANY_DASH.test(text), `tr_r3_orin contains dash: ${text}`).toBe(false);
    }

    const orinScript = getTrainerStoryScript("tr_r3_orin", makeStoryState());
    expect(orinScript).not.toBeNull();
    for (const line of [
      ...(orinScript?.introLines ?? []),
      ...(orinScript?.victoryLines ?? []),
      ...(orinScript?.defeatLines ?? []),
      ...(orinScript?.postDefeatLines ?? []),
    ]) {
      expect(ANY_DASH.test(line), `tr_r3_orin script contains dash: ${line}`).toBe(false);
    }

    for (const beatId of [
      "beat_r2_causeway",
      "beat_r2_headland_fork",
      "beat_r2_leaning_lighthouse",
      "beat_r3_mossveil_shrine",
      "beat_r3_treetop_ring",
      "beat_r4_cindersteppe_arrival",
      "beat_r4_sun_mesa_shrine",
      "beat_r4_amber_gorge",
      "beat_r4_obsidian_forge",
      "beat_r5_frostspire_arrival",
      "beat_r5_starlight_shrine",
      "beat_r5_crystal_gorge",
      "beat_r5_aurora_observatory",
      "beat_c1_citadel_arrival",
      "beat_c1_sunburst_cloister",
      "beat_c1_prism_observatory",
      "beat_c1_starfall_dais",
    ]) {
      const beat = STORY_DISCOVERY_BEATS.find((b) => b.id === beatId)!;
      const payload = beat.build(makeStoryState());
      for (const text of [payload.speaker, payload.role ?? "", ...payload.lines]) {
        expect(ANY_DASH.test(text), `Beat ${beatId} contains dash: ${text}`).toBe(false);
      }
    }
  });
});
