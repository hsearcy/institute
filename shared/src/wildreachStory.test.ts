import { describe, expect, test } from "bun:test";
import { normalizeMonsterSave, type MonsterSaveState } from "./monsters";
import {
  DAILY_VILLAGER_QUESTS,
  FRIENDLY_NPCS,
  REGION_PODS,
  SANCTUM_SWITCHES,
  TRAINERS,
  WAY_ARCHES,
  WILDREACH_QUESTS,
  WORLD_COLLECTIBLES,
  getActiveObjectiveSummary,
  getNpcTurnInInfo,
  remainingApprentices,
} from "./wildreach";
import {
  STORY_DISCOVERY_BEATS,
  findNextStoryDiscoveryBeat,
  formatQuestRewardSummary,
  getArrivalIntroDialogue,
  getCompassActivationDialogue,
  getDailyQuestReminderLine,
  getDailyQuestTurnInDialogue,
  getFirstHuntTutorialDialogue,
  getFriendlyNpcDialogue,
  getGateNoStarterDialogue,
  getMilestoneDialogue,
  getQuestTurnInDialogue,
  getStarterCeremonyDialogue,
  getTownRivalIntroDialogue,
  getTrainerStoryScript,
  type StoryDialoguePayload,
  type StoryMilestoneId,
} from "./wildreachStory";

const ANY_DASH = /[-–—]/;

function makeState(overrides: Partial<MonsterSaveState> = {}): MonsterSaveState {
  return normalizeMonsterSave({
    profileId: "hero_boy",
    name: "Alex",
    gender: "boy",
    starterChosen: true,
    ...overrides,
  });
}

function assertCleanPayload(payload: StoryDialoguePayload, label: string) {
  expect(payload.speaker.trim().length, `${label}: speaker non-empty`).toBeGreaterThan(0);
  expect(ANY_DASH.test(payload.speaker), `${label}: speaker has dash: ${payload.speaker}`).toBe(
    false,
  );
  if (payload.role) {
    expect(ANY_DASH.test(payload.role), `${label}: role has dash: ${payload.role}`).toBe(false);
  }
  expect(payload.lines.length, `${label}: has dialogue lines`).toBeGreaterThanOrEqual(2);
  for (const line of payload.lines) {
    expect(line.trim().length, `${label}: line non-empty`).toBeGreaterThan(0);
    expect(ANY_DASH.test(line), `${label}: line has dash: ${line}`).toBe(false);
  }
}

describe("wildreachStory", () => {
  test("arrival intro and starter ceremony adapt to player name, gender, and starter species", () => {
    const boyState = makeState({ name: "Alex", gender: "boy", starterChosen: false });
    const girlState = makeState({ name: "Maya", gender: "girl", starterChosen: false });

    const arrival = getArrivalIntroDialogue(boyState);
    assertCleanPayload(arrival, "arrival");
    expect(arrival.lines.join(" ")).toContain("Alex");
    expect(arrival.lines.join(" ")).toContain("Veil");

    const invite = getStarterCeremonyDialogue(girlState, "invite");
    assertCleanPayload(invite, "starter_invite");
    expect(invite.portraitId).toBe("prof_ares");
    expect(invite.lines.join(" ")).toContain("Maya");
    expect(invite.lines.join(" ")).toContain("Field Atlas");

    const afterBoy = getStarterCeremonyDialogue(boyState, "after_pick", "Emberfox", "emberfox");
    assertCleanPayload(afterBoy, "starter_after_boy");
    expect(afterBoy.lines.join(" ")).toContain("Flint");
    expect(afterBoy.lines.join(" ")).toContain("him");
    expect(afterBoy.lines.join(" ")).toContain("Emberfox");

    const afterGirl = getStarterCeremonyDialogue(girlState, "after_pick", "Dewshell", "dewshell");
    assertCleanPayload(afterGirl, "starter_after_girl");
    expect(afterGirl.lines.join(" ")).toContain("Briar");
    expect(afterGirl.lines.join(" ")).toContain("her");
    expect(afterGirl.lines.join(" ")).toContain("Dewshell");

    const afterTwig = getStarterCeremonyDialogue(boyState, "after_pick", "Twigkin", "twigkin");
    assertCleanPayload(afterTwig, "starter_after_twigkin");
    expect(afterTwig.lines.join(" ")).toContain("Twigkin");
  });

  test("covers every friendly NPC in wildreach.ts across progression stages with zero dashes", () => {
    const states: Array<{ label: string; state: MonsterSaveState }> = [
      { label: "new_player", state: makeState({ starterChosen: false }) },
      { label: "early_valley", state: makeState() },
      {
        label: "mid_collectibles",
        state: makeState({
          collectedItems: ["col_pippa_satchel", "col_sunberry_1", "col_shard_1", "col_sal_hat"],
          discoveredSpecies: ["emberfox", "twigkin", "dewshell", "puffowl", "voltkit"],
        }),
      },
      {
        label: "mill_cleared",
        state: makeState({
          storyFlags: ["r1_mill_cleared"],
          collectedItems: ["col_sunberry_1", "col_sunberry_2", "col_sunberry_3"],
        }),
      },
      {
        label: "sunleaf_earned",
        state: makeState({
          gender: "girl",
          name: "Maya",
          badges: ["badge_sunleaf"],
          storyFlags: ["r1_mill_cleared"],
          claimedQuests: ["q_pippa_satchel", "q_sunberries", "q_silent_windmill"],
        }),
      },
      {
        label: "prism_recovered",
        state: makeState({
          badges: ["badge_sunleaf"],
          storyFlags: ["r1_mill_cleared", "r2_prism_recovered"],
          collectedItems: ["col_shard_1", "col_shard_2", "col_shard_3", "col_shard_4"],
        }),
      },
      {
        label: "tidecrest_earned",
        state: makeState({
          badges: ["badge_sunleaf", "badge_tidecrest"],
          storyFlags: ["r1_mill_cleared", "r2_prism_recovered"],
          claimedQuests: ["q_ferryman_hat", "q_seaglass_lanterns"],
          discoveredSpecies: [
            "emberfox",
            "twigkin",
            "dewshell",
            "voltkit",
            "pebblit",
            "puffowl",
            "briarstag",
          ],
        }),
      },
      {
        label: "canopy_mid",
        state: makeState({
          currentZoneId: "r3_canopy",
          badges: ["badge_sunleaf", "badge_tidecrest"],
          storyFlags: ["r1_mill_cleared", "r2_prism_recovered"],
          collectedItems: ["item_firefly_jar_1", "item_hollow_sketchbook"],
        }),
      },
      {
        label: "canopy_pillars_cleared",
        state: makeState({
          currentZoneId: "r3_canopy",
          badges: ["badge_sunleaf", "badge_tidecrest"],
          storyFlags: ["r1_mill_cleared", "r2_prism_recovered", "r3_pillars_cleared"],
          collectedItems: [
            "item_firefly_jar_1",
            "item_firefly_jar_2",
            "item_firefly_jar_3",
            "item_firefly_jar_4",
            "item_hollow_sketchbook",
          ],
        }),
      },
      {
        label: "lantern_earned",
        state: makeState({
          currentZoneId: "r3_canopy",
          badges: ["badge_sunleaf", "badge_tidecrest", "badge_lantern"],
          storyFlags: ["r1_mill_cleared", "r2_prism_recovered", "r3_pillars_cleared"],
          claimedQuests: ["q_r3_firefly_jars", "q_r3_hollow_sketchbook"],
          discoveredSpecies: [
            "emberfox",
            "twigkin",
            "dewshell",
            "voltkit",
            "pebblit",
            "puffowl",
            "briarstag",
            "barkit",
            "barklynx",
            "wispoot",
            "hollowoot",
            "saplet",
            "snapbud",
            "fernwhisk",
            "mothwick",
          ],
        }),
      },
      {
        label: "cinder_mid",
        state: makeState({
          currentZoneId: "r4_cindersteppe",
          badges: ["badge_sunleaf", "badge_tidecrest", "badge_lantern"],
          storyFlags: ["r1_mill_cleared", "r2_prism_recovered", "r3_pillars_cleared"],
          collectedItems: ["item_ember_ore_1", "item_sun_amber"],
        }),
      },
      {
        label: "gorge_cleared",
        state: makeState({
          currentZoneId: "r4_cindersteppe",
          badges: ["badge_sunleaf", "badge_tidecrest", "badge_lantern"],
          storyFlags: ["r1_mill_cleared", "r2_prism_recovered", "r3_pillars_cleared", "r4_gorge_cleared"],
          collectedItems: [
            "item_ember_ore_1",
            "item_ember_ore_2",
            "item_ember_ore_3",
            "item_sun_amber",
          ],
        }),
      },
      {
        label: "emberstone_earned",
        state: makeState({
          currentZoneId: "r4_cindersteppe",
          badges: ["badge_sunleaf", "badge_tidecrest", "badge_lantern", "badge_emberstone"],
          storyFlags: ["r1_mill_cleared", "r2_prism_recovered", "r3_pillars_cleared", "r4_gorge_cleared"],
          claimedQuests: ["q_r4_ember_ore", "q_r4_sun_amber"],
          discoveredSpecies: [
            "emberfox",
            "twigkin",
            "dewshell",
            "voltkit",
            "pebblit",
            "puffowl",
            "briarstag",
            "barkit",
            "barklynx",
            "wispoot",
            "hollowoot",
            "saplet",
            "snapbud",
            "fernwhisk",
            "mothwick",
            "cindermole",
            "coalback",
            "cindernewt",
            "clinket",
            "miragynx",
          ],
        }),
      },
      {
        label: "frost_mid",
        state: makeState({
          currentZoneId: "r5_frostspire",
          badges: ["badge_sunleaf", "badge_tidecrest", "badge_lantern", "badge_emberstone"],
          storyFlags: ["r1_mill_cleared", "r2_prism_recovered", "r3_pillars_cleared", "r4_gorge_cleared"],
          collectedItems: ["item_frost_crystal_1", "item_aurora_prism"],
        }),
      },
      {
        label: "ice_camp_cleared",
        state: makeState({
          currentZoneId: "r5_frostspire",
          badges: ["badge_sunleaf", "badge_tidecrest", "badge_lantern", "badge_emberstone"],
          storyFlags: [
            "r1_mill_cleared",
            "r2_prism_recovered",
            "r3_pillars_cleared",
            "r4_gorge_cleared",
            "r5_camp_cleared",
          ],
          collectedItems: [
            "item_frost_crystal_1",
            "item_frost_crystal_2",
            "item_frost_crystal_3",
            "item_aurora_prism",
          ],
        }),
      },
      {
        label: "starfrost_earned",
        state: makeState({
          currentZoneId: "r5_frostspire",
          badges: [
            "badge_sunleaf",
            "badge_tidecrest",
            "badge_lantern",
            "badge_emberstone",
            "badge_starfrost",
          ],
          storyFlags: [
            "r1_mill_cleared",
            "r2_prism_recovered",
            "r3_pillars_cleared",
            "r4_gorge_cleared",
            "r5_camp_cleared",
          ],
          claimedQuests: ["q_r5_frost_crystals", "q_r5_aurora_prism"],
          discoveredSpecies: [
            "emberfox",
            "twigkin",
            "dewshell",
            "voltkit",
            "pebblit",
            "puffowl",
            "briarstag",
            "barkit",
            "barklynx",
            "wispoot",
            "hollowoot",
            "saplet",
            "snapbud",
            "fernwhisk",
            "mothwick",
            "cindermole",
            "coalback",
            "cindernewt",
            "clinket",
            "miragynx",
            "snowdle",
            "frostcrest",
            "snowtusk",
            "snowyn",
            "mirrormink",
          ],
        }),
      },
      {
        label: "citadel_mid",
        state: makeState({
          currentZoneId: "c1_starfall_citadel",
          badges: [
            "badge_sunleaf",
            "badge_tidecrest",
            "badge_lantern",
            "badge_emberstone",
            "badge_starfrost",
          ],
          storyFlags: [
            "compass_sunleaf_lit",
            "compass_tidecrest_lit",
            "compass_lantern_lit",
            "compass_emberstone_lit",
            "compass_starfrost_lit",
          ],
          collectedItems: ["col_c1_sun_seal", "col_c1_tablet_1", "col_c1_sky_shard_1"],
        }),
      },
      {
        label: "citadel_seals_ready",
        state: makeState({
          currentZoneId: "c1_starfall_citadel",
          badges: [
            "badge_sunleaf",
            "badge_tidecrest",
            "badge_lantern",
            "badge_emberstone",
            "badge_starfrost",
          ],
          storyFlags: [
            "compass_sunleaf_lit",
            "compass_tidecrest_lit",
            "compass_lantern_lit",
            "compass_emberstone_lit",
            "compass_starfrost_lit",
          ],
          collectedItems: [
            "col_c1_sun_seal",
            "col_c1_moon_seal",
            "col_c1_comet_seal",
            "col_c1_tablet_1",
            "col_c1_tablet_2",
            "col_c1_tablet_3",
            "col_c1_sky_shard_1",
            "col_c1_sky_shard_2",
            "col_c1_sky_shard_3",
          ],
        }),
      },
      {
        label: "starfall_crowned",
        state: makeState({
          currentZoneId: "c1_starfall_citadel",
          badges: [
            "badge_sunleaf",
            "badge_tidecrest",
            "badge_lantern",
            "badge_emberstone",
            "badge_starfrost",
            "badge_starfall",
          ],
          storyFlags: [
            "compass_sunleaf_lit",
            "compass_tidecrest_lit",
            "compass_lantern_lit",
            "compass_emberstone_lit",
            "compass_starfrost_lit",
            "c1_starfall_cleared",
          ],
          claimedQuests: ["q_c1_lore_tablets", "q_c1_sky_shards"],
        }),
      },
    ];

    for (const npc of FRIENDLY_NPCS) {
      for (const { label, state } of states) {
        const payload = getFriendlyNpcDialogue(npc.id, state);
        assertCleanPayload(payload, `${npc.id}@${label}`);
        expect(payload.speaker).not.toBe("Frontier Explorer");
      }
    }

    // Verify Ares swaps rival pronouns cleanly after Badge 1
    const aresBoy = getFriendlyNpcDialogue(
      "prof_ares",
      makeState({ gender: "boy", badges: ["badge_sunleaf"] }),
    );
    expect(aresBoy.lines.join(" ")).toContain("Flint");
    expect(aresBoy.lines.join(" ")).toContain("his");

    const aresGirl = getFriendlyNpcDialogue(
      "prof_ares",
      makeState({ gender: "girl", badges: ["badge_sunleaf"] }),
    );
    expect(aresGirl.lines.join(" ")).toContain("Briar");
    expect(aresGirl.lines.join(" ")).toContain("her");
  });

  test("Ares moves on after the Sunleaf turn in, including on repeat visits", () => {
    const state = makeState({ starterChosen: true, badges: ["badge_sunleaf"], claimedQuests: ["q_atlas_1"] });
    const talk = () => getFriendlyNpcDialogue("prof_ares", state).lines.join(" ");
    expect(talk()).toContain("Wait, hold everything");
    state.claimedQuests.push("q_main_sunleaf");
    expect(talk()).toContain("Grand Compass");
    state.storyFlags.push("compass_sunleaf_lit");
    for (let visit = 0; visit < 2; visit++) {
      expect(talk()).not.toMatch(/Wait, hold everything|claim|reward/i);
      expect(talk()).toContain("Driftglass");
    }
    state.storyFlags.push("r2_prism_recovered");
    expect(talk()).toContain("Prism");
  });

  test("covers every single trainer in wildreach.ts with multi-line dash-free scripts", () => {
    const boyState = makeState({ name: "Alex", gender: "boy" });
    const girlState = makeState({ name: "Maya", gender: "girl" });

    for (const trainer of TRAINERS) {
      for (const st of [boyState, girlState]) {
        const script = getTrainerStoryScript(trainer.id, st);
        expect(script, `missing script for ${trainer.id}`).not.toBeNull();
        if (!script) continue;

        for (const [phase, lines] of Object.entries(script)) {
          expect(lines.length, `${trainer.id}.${phase} multi-line`).toBeGreaterThanOrEqual(2);
          for (const line of lines) {
            expect(line.trim().length, `${trainer.id}.${phase} non-empty`).toBeGreaterThan(0);
            expect(
              ANY_DASH.test(line),
              `${trainer.id}.${phase} contains dash: ${line}`,
            ).toBe(false);
          }
        }
      }
    }

    expect(getTrainerStoryScript("unknown_trainer", boyState)).toBeNull();
  });

  test("discovery beats have unique IDs/flags, dash-free text, and match area/near/milestone triggers", () => {
    expect(STORY_DISCOVERY_BEATS.length).toBeGreaterThanOrEqual(31);
    expect(STORY_DISCOVERY_BEATS.length).toBeLessThanOrEqual(36);

    const ids = new Set<string>();
    const flags = new Set<string>();
    const sampleStates = [
      makeState({ gender: "boy" }),
      makeState({
        gender: "girl",
        name: "Maya",
        badges: ["badge_sunleaf"],
        storyFlags: ["r1_mill_cleared", "r2_prism_recovered"],
      }),
    ];

    for (const beat of STORY_DISCOVERY_BEATS) {
      expect(ids.has(beat.id), `duplicate beat id ${beat.id}`).toBe(false);
      expect(flags.has(beat.flagId), `duplicate flagId ${beat.flagId}`).toBe(false);
      ids.add(beat.id);
      flags.add(beat.flagId);

      for (const st of sampleStates) {
        assertCleanPayload(beat.build(st), beat.id);
      }
    }

    // Should NOT trigger area beat before picking starter
    const beforeStarter = findNextStoryDiscoveryBeat({
      state: makeState({ starterChosen: false }),
      zoneId: "r1_sunmeadow",
      x: 0,
      z: 10,
      areaLabel: "Birchlight Meadow",
    });
    expect(beforeStarter).toBeNull();

    // Area beat triggers once starter is chosen
    const birchlight = findNextStoryDiscoveryBeat({
      state: makeState({ starterChosen: true }),
      zoneId: "r1_sunmeadow",
      x: 0,
      z: 10,
      areaLabel: "Birchlight Meadow",
    });
    expect(birchlight?.beat.id).toBe("beat_r1_birchlight_arrival");

    // Once flagged, it does not trigger again; Pebble Pond near trigger works
    const pond = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        storyFlags: ["story_beat_birchlight_arrival"],
      }),
      zoneId: "r1_sunmeadow",
      x: -56,
      z: 36,
      areaLabel: "Birchlight Meadow",
    });
    expect(pond?.beat.id).toBe("beat_r1_pebble_pond");

    // Milestone trigger (Briarstag awakens only with Sunleaf Badge + 8+ discovered Wildlings)
    const tooEarlyBriarstag = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        discoveredSpecies: ["emberfox", "twigkin", "dewshell"],
      }),
      zoneId: "r1_sunmeadow",
      x: 0,
      z: -40,
      areaLabel: "Beacon Town",
    });
    expect(tooEarlyBriarstag).toBeNull();

    const briarstag = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        badges: ["badge_sunleaf"],
        discoveredSpecies: [
          "emberfox",
          "cheeknut",
          "pipwool",
          "puffowl",
          "burrpup",
          "nappaw",
          "mallowbun",
          "pebblit",
        ],
      }),
      zoneId: "r1_sunmeadow",
      x: 0,
      z: -40,
      areaLabel: "Beacon Town",
    });
    expect(briarstag?.beat.id).toBe("beat_r1_briarstag_awakens");

    // Driftglass Coast arrival & area trigger
    const coastArrival = findNextStoryDiscoveryBeat({
      state: makeState({ starterChosen: true, currentZoneId: "r2_driftglass" }),
      zoneId: "r2_driftglass",
      x: -134,
      z: 10,
      areaLabel: "Saltpray Post & Shellwind Beach",
    });
    expect(coastArrival?.beat.id).toBe("beat_r2_coast_arrival");

    const causeway = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        storyFlags: ["story_beat_coast_arrival"],
      }),
      zoneId: "r2_driftglass",
      x: 38,
      z: 6,
      areaLabel: "Pier & Sea Stack Causeway",
    });
    expect(causeway?.beat.id).toBe("beat_r2_causeway");

    // Whispering Canopy arrival & area triggers
    const canopyArrival = findNextStoryDiscoveryBeat({
      state: makeState({ starterChosen: true, currentZoneId: "r3_canopy" }),
      zoneId: "r3_canopy",
      x: -88,
      z: 76,
      areaLabel: "Mossroot Floor & Fernhollow",
    });
    expect(canopyArrival?.beat.id).toBe("beat_r3_canopy_arrival");

    const lanternBoughs = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "r3_canopy",
        storyFlags: ["story_beat_canopy_arrival"],
      }),
      zoneId: "r3_canopy",
      x: 10,
      z: 18,
      areaLabel: "Lantern Boughs",
    });
    expect(lanternBoughs?.beat.id).toBe("beat_r3_lantern_boughs");

    const fireflyHollow = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "r3_canopy",
        storyFlags: ["story_beat_canopy_arrival", "story_beat_lantern_boughs"],
      }),
      zoneId: "r3_canopy",
      x: 56,
      z: -36,
      areaLabel: "Firefly Hollow",
    });
    expect(fireflyHollow?.beat.id).toBe("beat_r3_firefly_hollow");

    // Cindersteppe Basin arrival & area/near triggers
    const cinderArrival = findNextStoryDiscoveryBeat({
      state: makeState({ starterChosen: true, currentZoneId: "r4_cindersteppe" }),
      zoneId: "r4_cindersteppe",
      x: -88,
      z: 76,
      areaLabel: "Redrock Outpost",
    });
    expect(cinderArrival?.beat.id).toBe("beat_r4_cindersteppe_arrival");

    const sunMesaShrine = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "r4_cindersteppe",
        storyFlags: ["story_beat_cindersteppe_arrival"],
      }),
      zoneId: "r4_cindersteppe",
      x: -84,
      z: -74,
      areaLabel: "Terracotta Mesas",
    });
    expect(sunMesaShrine?.beat.id).toBe("beat_r4_sun_mesa_shrine");

    const amberGorge = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "r4_cindersteppe",
        storyFlags: ["story_beat_cindersteppe_arrival", "story_beat_sun_mesa_shrine"],
      }),
      zoneId: "r4_cindersteppe",
      x: 36,
      z: 12,
      areaLabel: "Amber Gorge",
    });
    expect(amberGorge?.beat.id).toBe("beat_r4_amber_gorge");

    const obsidianForge = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "r4_cindersteppe",
        storyFlags: [
          "story_beat_cindersteppe_arrival",
          "story_beat_sun_mesa_shrine",
          "story_beat_amber_gorge",
        ],
      }),
      zoneId: "r4_cindersteppe",
      x: 84,
      z: -78,
      areaLabel: "The Obsidian Forge",
    });
    expect(obsidianForge?.beat.id).toBe("beat_r4_obsidian_forge");

    // Frostspire Peaks arrival & area/near triggers
    const frostArrival = findNextStoryDiscoveryBeat({
      state: makeState({ starterChosen: true, currentZoneId: "r5_frostspire" }),
      zoneId: "r5_frostspire",
      x: -88,
      z: 76,
      areaLabel: "Glacier Watch Outpost",
    });
    expect(frostArrival?.beat.id).toBe("beat_r5_frostspire_arrival");

    const starlightShrine = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "r5_frostspire",
        storyFlags: ["story_beat_frostspire_arrival"],
      }),
      zoneId: "r5_frostspire",
      x: -84,
      z: -74,
      areaLabel: "Mirrorlake Pass",
    });
    expect(starlightShrine?.beat.id).toBe("beat_r5_starlight_shrine");

    const crystalGorge = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "r5_frostspire",
        storyFlags: ["story_beat_frostspire_arrival", "story_beat_starlight_shrine"],
      }),
      zoneId: "r5_frostspire",
      x: 36,
      z: 12,
      areaLabel: "Crystal Gorge",
    });
    expect(crystalGorge?.beat.id).toBe("beat_r5_crystal_gorge");

    const auroraObservatory = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "r5_frostspire",
        storyFlags: [
          "story_beat_frostspire_arrival",
          "story_beat_starlight_shrine",
          "story_beat_crystal_gorge",
        ],
      }),
      zoneId: "r5_frostspire",
      x: 84,
      z: -78,
      areaLabel: "The Aurora Observatory",
    });
    expect(auroraObservatory?.beat.id).toBe("beat_r5_aurora_observatory");

    // Starfall Citadel arrival & area/near triggers
    const citadelArrival = findNextStoryDiscoveryBeat({
      state: makeState({ starterChosen: true, currentZoneId: "c1_starfall_citadel" }),
      zoneId: "c1_starfall_citadel",
      x: 0,
      z: 88,
      areaLabel: "Cloudgate Landing",
    });
    expect(citadelArrival?.beat.id).toBe("beat_c1_citadel_arrival");

    const sunburstBeat = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "c1_starfall_citadel",
        storyFlags: ["story_beat_citadel_arrival"],
      }),
      zoneId: "c1_starfall_citadel",
      x: -72,
      z: 12,
      areaLabel: "Sunburst Cloister",
    });
    expect(sunburstBeat?.beat.id).toBe("beat_c1_sunburst_cloister");

    const prismBeat = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "c1_starfall_citadel",
        storyFlags: ["story_beat_citadel_arrival", "story_beat_sunburst_cloister"],
      }),
      zoneId: "c1_starfall_citadel",
      x: 72,
      z: 12,
      areaLabel: "Prism Observatory",
    });
    expect(prismBeat?.beat.id).toBe("beat_c1_prism_observatory");

    const daisBeat = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        currentZoneId: "c1_starfall_citadel",
        storyFlags: [
          "story_beat_citadel_arrival",
          "story_beat_sunburst_cloister",
          "story_beat_prism_observatory",
        ],
      }),
      zoneId: "c1_starfall_citadel",
      x: 0,
      z: -78,
      areaLabel: "The Starfall Dais",
    });
    expect(daisBeat?.beat.id).toBe("beat_c1_starfall_dais");
  });

  test("all milestone dialogues are vibrant and dash-free", () => {
    const milestones: StoryMilestoneId[] = [
      "first_catch",
      "mill_cleared",
      "sunleaf_badge",
      "way_arch_unlocked",
      "prism_recovered",
      "tidecrest_badge",
      "lantern_badge",
      "gorge_cleared",
      "emberstone_badge",
      "ice_camp_cleared",
      "starfrost_badge",
      "starfall_crown",
    ];

    for (const id of milestones) {
      const boyPayload = getMilestoneDialogue(id, makeState({ gender: "boy", name: "Alex" }));
      const girlPayload = getMilestoneDialogue(id, makeState({ gender: "girl", name: "Maya" }));
      assertCleanPayload(boyPayload, `milestone:${id}:boy`);
      assertCleanPayload(girlPayload, `milestone:${id}:girl`);
    }

    for (const badgeId of [
      "badge_sunleaf",
      "badge_tidecrest",
      "badge_lantern",
      "badge_emberstone",
      "badge_starfrost",
    ] as const) {
      assertCleanPayload(
        getCompassActivationDialogue(badgeId, makeState({ gender: "boy", name: "Alex" })),
        `compass:${badgeId}:boy`,
      );
      assertCleanPayload(
        getCompassActivationDialogue(badgeId, makeState({ gender: "girl", name: "Maya" })),
        `compass:${badgeId}:girl`,
      );
    }
  });

  test("Area 3 Whispering Canopy data, apprentices, way arches, collectibles, and quests are complete and dash-free", () => {
    expect(REGION_PODS.r3_canopy.playableZoneId).toBe("r3_canopy");
    expect(REGION_PODS.r3_canopy.spawnX).toBe(-88);
    expect(REGION_PODS.r3_canopy.spawnZ).toBe(76);
    expect(REGION_PODS.r3_canopy.subAreas.length).toBe(4);

    const archToR3 = WAY_ARCHES.find((a) => a.id === "arch_r2_to_r3");
    expect(archToR3?.targetZoneId).toBe("r3_canopy");
    expect(WAY_ARCHES.find((a) => a.id === "arch_r3_to_r2")?.targetZoneId).toBe("r2_driftglass");
    expect(WAY_ARCHES.find((a) => a.id === "arch_r3_to_r4")?.unlockRequiresBadgeId).toBe(
      "badge_lantern",
    );

    const r3Trainers = TRAINERS.filter((t) => t.zoneId === "r3_canopy");
    expect(r3Trainers.length).toBe(14);
    for (const t of r3Trainers) {
      const nameStr = typeof t.displayName === "string" ? t.displayName : `${t.displayName.boy} ${t.displayName.girl}`;
      for (const s of [nameStr, t.title, t.introLine, t.victoryLine, t.defeatLine, t.postDefeatLine]) {
        expect(ANY_DASH.test(s), `r3 trainer ${t.id} has dash: ${s}`).toBe(false);
      }
    }

    // remainingApprentices for Warden Kael requires Wren, Alder, and Moss
    expect(remainingApprentices("tr_r3_kael", []).map((t) => t.id)).toEqual([
      "tr_r3_wren",
      "tr_r3_alder",
      "tr_r3_moss",
    ]);
    expect(
      remainingApprentices("tr_r3_kael", ["tr_r3_wren", "tr_r3_alder"]).map((t) => t.id),
    ).toEqual(["tr_r3_moss"]);
    expect(
      remainingApprentices("tr_r3_kael", ["tr_r3_wren", "tr_r3_alder", "tr_r3_moss"]),
    ).toEqual([]);

    const r3Collectibles = WORLD_COLLECTIBLES.filter((c) => c.zoneId === "r3_canopy");
    expect(r3Collectibles.length).toBe(7);
    for (const c of r3Collectibles) {
      expect(ANY_DASH.test(c.label), `r3 collectible ${c.id} has dash`).toBe(false);
    }

    const r3Quests = WILDREACH_QUESTS.filter((q) => q.regionId === "r3_canopy");
    expect(r3Quests.map((q) => q.id)).toContain("q_r3_firefly_jars");
    expect(r3Quests.map((q) => q.id)).toContain("q_r3_hollow_sketchbook");
    expect(r3Quests.map((q) => q.id)).toContain("q_r3_atlas_15");
    expect(r3Quests.map((q) => q.id)).toContain("q_main_canopy");
    for (const q of r3Quests) {
      expect(ANY_DASH.test(q.title), `r3 quest ${q.id} title has dash`).toBe(false);
      expect(ANY_DASH.test(q.description), `r3 quest ${q.id} desc has dash`).toBe(false);
    }
  });

  test("Area 4 Cindersteppe Basin data, apprentices, switches, way arches, collectibles, quests, and objectives are complete and dash-free", () => {
    expect(REGION_PODS.r4_cindersteppe.playableZoneId).toBe("r4_cindersteppe");
    expect(REGION_PODS.r4_cindersteppe.spawnX).toBe(-88);
    expect(REGION_PODS.r4_cindersteppe.spawnZ).toBe(76);
    expect(REGION_PODS.r4_cindersteppe.subAreas.length).toBe(4);

    expect(WAY_ARCHES.find((a) => a.id === "arch_r3_to_r4")?.targetZoneId).toBe("r4_cindersteppe");
    expect(WAY_ARCHES.find((a) => a.id === "arch_r4_to_r3")?.targetZoneId).toBe("r3_canopy");
    expect(WAY_ARCHES.find((a) => a.id === "arch_r4_to_r5")).toMatchObject({
      x: 102,
      z: -94,
      targetZoneId: "r5_frostspire",
      targetSpawnX: -88,
      targetSpawnZ: 76,
      unlockRequiresBadgeId: "badge_emberstone",
      targetRegionName: "Frostspire Peaks",
    });

    const r4Trainers = TRAINERS.filter((t) => t.zoneId === "r4_cindersteppe");
    expect(r4Trainers.length).toBe(13);
    for (const t of r4Trainers) {
      const nameStr =
        typeof t.displayName === "string" ? t.displayName : `${t.displayName.boy} ${t.displayName.girl}`;
      for (const s of [nameStr, t.title, t.introLine, t.victoryLine, t.defeatLine, t.postDefeatLine]) {
        expect(ANY_DASH.test(s), `r4 trainer ${t.id} has dash: ${s}`).toBe(false);
      }
    }

    expect(remainingApprentices("tr_r4_torin", []).map((t) => t.id)).toEqual([
      "tr_r4_ember",
      "tr_r4_flintsmith",
      "tr_r4_kora",
    ]);
    expect(
      remainingApprentices("tr_r4_torin", ["tr_r4_ember", "tr_r4_flintsmith", "tr_r4_kora"]),
    ).toEqual([]);

    expect(SANCTUM_SWITCHES.find((s) => s.id === "sw_r4_1")).toMatchObject({
      flagId: "bellows_r4_1",
      x: 74,
      z: -80,
      kind: "forge_bellows",
    });
    expect(SANCTUM_SWITCHES.find((s) => s.id === "sw_r4_2")).toMatchObject({
      flagId: "bellows_r4_2",
      x: 94,
      z: -80,
      kind: "forge_bellows",
    });

    const r4Collectibles = WORLD_COLLECTIBLES.filter((c) => c.zoneId === "r4_cindersteppe");
    expect(r4Collectibles.length).toBe(7);
    for (const c of r4Collectibles) {
      expect(ANY_DASH.test(c.label), `r4 collectible ${c.id} has dash`).toBe(false);
    }

    const r4Quests = WILDREACH_QUESTS.filter((q) => q.regionId === "r4_cindersteppe");
    expect(r4Quests.map((q) => q.id)).toContain("q_main_gorge_quarry");
    expect(r4Quests.map((q) => q.id)).toContain("q_main_cindersteppe");
    expect(r4Quests.map((q) => q.id)).toContain("q_r4_ember_ore");
    expect(r4Quests.map((q) => q.id)).toContain("q_r4_sun_amber");
    expect(r4Quests.map((q) => q.id)).toContain("q_r4_atlas_20");
    expect(r4Quests.map((q) => q.id)).toContain("q_r4_basin_master");
    for (const q of r4Quests) {
      expect(ANY_DASH.test(q.title), `r4 quest ${q.id} title has dash`).toBe(false);
      expect(ANY_DASH.test(q.description), `r4 quest ${q.id} desc has dash`).toBe(false);
    }

    // Active objective summary progression across Zone 4
    const baseBadges = ["badge_sunleaf", "badge_tidecrest", "badge_lantern"];
    const baseFlags = ["compass_sunleaf_lit", "compass_tidecrest_lit", "compass_lantern_lit"];
    const objTravel = getActiveObjectiveSummary({
      starterChosen: true,
      badges: baseBadges,
      defeatedTrainers: [],
      storyFlags: baseFlags,
      currentZoneId: "r3_canopy",
      discoveredCount: 20,
    });
    expect(objTravel.title).toContain("Cindersteppe");
    expect(ANY_DASH.test(`${objTravel.title} ${objTravel.detail}`)).toBe(false);

    const objTorin = getActiveObjectiveSummary({
      starterChosen: true,
      badges: baseBadges,
      defeatedTrainers: [
        "tr_r4_kellan",
        "tr_r4_bren",
        "tr_r4_rook",
        "tr_r4_rival4",
        "tr_r4_dante",
        "tr_r4_ember",
        "tr_r4_flintsmith",
        "tr_r4_kora",
      ],
      storyFlags: [...baseFlags, "r4_gorge_cleared", "bellows_r4_1", "bellows_r4_2"],
      currentZoneId: "r4_cindersteppe",
      discoveredCount: 20,
    });
    expect(objTorin.title).toContain("Forgemaster Torin");
    expect(ANY_DASH.test(`${objTorin.title} ${objTorin.detail}`)).toBe(false);

    const objDone = getActiveObjectiveSummary({
      starterChosen: true,
      badges: [...baseBadges, "badge_emberstone"],
      defeatedTrainers: [],
      storyFlags: [...baseFlags, "compass_emberstone_lit"],
      currentZoneId: "r4_cindersteppe",
      discoveredCount: 25,
    });
    expect(objDone.title).toContain("Frostspire");
    expect(ANY_DASH.test(`${objDone.title} ${objDone.detail}`)).toBe(false);
  });

  test("Area 5 Frostspire Peaks data, apprentices, switches, way arches, collectibles, quests, and objectives are complete and dash-free", () => {
    expect(REGION_PODS.r5_frostspire.playableZoneId).toBe("r5_frostspire");
    expect(REGION_PODS.r5_frostspire.spawnX).toBe(-88);
    expect(REGION_PODS.r5_frostspire.spawnZ).toBe(76);
    expect(REGION_PODS.r5_frostspire.subAreas.length).toBe(4);

    expect(WAY_ARCHES.find((a) => a.id === "arch_r4_to_r5")?.targetZoneId).toBe("r5_frostspire");
    expect(WAY_ARCHES.find((a) => a.id === "arch_r5_to_r4")).toMatchObject({
      x: -102,
      z: 82,
      yaw: 2.2,
      targetZoneId: "r4_cindersteppe",
      targetSpawnX: 88,
      targetSpawnZ: -86,
      unlockRequiresBadgeId: null,
    });
    expect(WAY_ARCHES.find((a) => a.id === "arch_r5_to_r6")).toMatchObject({
      x: 102,
      z: -94,
      yaw: -0.82,
      targetZoneId: null,
      unlockRequiresBadgeId: "badge_starfrost",
      targetRegionName: "Skybound Isles",
    });

    const r5Trainers = TRAINERS.filter((t) => t.zoneId === "r5_frostspire");
    expect(r5Trainers.length).toBe(13);
    for (const t of r5Trainers) {
      const nameStr =
        typeof t.displayName === "string" ? t.displayName : `${t.displayName.boy} ${t.displayName.girl}`;
      for (const s of [nameStr, t.title, t.introLine, t.victoryLine, t.defeatLine, t.postDefeatLine]) {
        expect(ANY_DASH.test(s), `r5 trainer ${t.id} has dash: ${s}`).toBe(false);
      }
    }

    expect(remainingApprentices("tr_r5_astrid", []).map((t) => t.id)).toEqual([
      "tr_r5_lyra",
      "tr_r5_orion",
      "tr_r5_nova",
    ]);
    expect(
      remainingApprentices("tr_r5_astrid", ["tr_r5_lyra", "tr_r5_orion", "tr_r5_nova"]),
    ).toEqual([]);

    expect(SANCTUM_SWITCHES.find((s) => s.id === "sw_r5_1")).toMatchObject({
      flagId: "prism_r5_1",
      x: 72,
      z: -88,
      kind: "aurora_prism",
    });
    expect(SANCTUM_SWITCHES.find((s) => s.id === "sw_r5_2")).toMatchObject({
      flagId: "prism_r5_2",
      x: 94,
      z: -68,
      kind: "aurora_prism",
    });

    const r5Collectibles = WORLD_COLLECTIBLES.filter((c) => c.zoneId === "r5_frostspire");
    expect(r5Collectibles.length).toBe(7);
    for (const c of r5Collectibles) {
      expect(ANY_DASH.test(c.label), `r5 collectible ${c.id} has dash`).toBe(false);
    }

    const r5Quests = WILDREACH_QUESTS.filter((q) => q.regionId === "r5_frostspire");
    expect(r5Quests.map((q) => q.id)).toEqual([
      "q_main_ice_camp",
      "q_main_frostspire",
      "q_r5_frost_crystals",
      "q_r5_aurora_prism",
      "q_r5_atlas_25",
      "q_r5_peaks_master",
    ]);
    for (const q of r5Quests) {
      expect(ANY_DASH.test(q.title), `r5 quest ${q.id} title has dash`).toBe(false);
      expect(ANY_DASH.test(q.description), `r5 quest ${q.id} desc has dash`).toBe(false);
    }

    const baseBadges = ["badge_sunleaf", "badge_tidecrest", "badge_lantern", "badge_emberstone"];
    const baseFlags = [
      "compass_sunleaf_lit",
      "compass_tidecrest_lit",
      "compass_lantern_lit",
      "compass_emberstone_lit",
    ];
    const objAstrid = getActiveObjectiveSummary({
      starterChosen: true,
      badges: baseBadges,
      defeatedTrainers: [
        "tr_r5_bjorn",
        "tr_r5_halvor",
        "tr_r5_bram_trix_5",
        "tr_r5_rival5",
        "tr_r5_valen",
        "tr_r5_lyra",
        "tr_r5_orion",
        "tr_r5_nova",
      ],
      storyFlags: [...baseFlags, "r5_camp_cleared", "prism_r5_1", "prism_r5_2"],
      currentZoneId: "r5_frostspire",
      discoveredCount: 25,
    });
    expect(objAstrid.title).toContain("Warden Astrid");
    expect(ANY_DASH.test(`${objAstrid.title} ${objAstrid.detail}`)).toBe(false);

    const objCompass5 = getActiveObjectiveSummary({
      starterChosen: true,
      badges: [...baseBadges, "badge_starfrost"],
      defeatedTrainers: [],
      storyFlags: baseFlags,
      currentZoneId: "r5_frostspire",
      discoveredCount: 25,
    });
    expect(objCompass5.title).toContain("Final Compass Socket");
    expect(ANY_DASH.test(`${objCompass5.title} ${objCompass5.detail}`)).toBe(false);

    const objAllLit = getActiveObjectiveSummary({
      starterChosen: true,
      badges: [...baseBadges, "badge_starfrost"],
      defeatedTrainers: [],
      storyFlags: [...baseFlags, "compass_starfrost_lit"],
      currentZoneId: "r5_frostspire",
      discoveredCount: 30,
    });
    expect(objAllLit.title).toContain("All Five Frontier Badges");
    expect(ANY_DASH.test(`${objAllLit.title} ${objAllLit.detail}`)).toBe(false);
  });

  test("Area 6 Starfall Citadel data, non-linear 3-seal progression, way arches, collectibles, quests, and objectives are complete and dash-free", () => {
    expect(REGION_PODS.c1_starfall_citadel.playableZoneId).toBe("c1_starfall_citadel");
    expect(REGION_PODS.c1_starfall_citadel.badgeId).toBe("badge_starfall");
    expect(REGION_PODS.c1_starfall_citadel.requiresAllFiveBadges).toBe(true);
    expect(REGION_PODS.c1_starfall_citadel.spawnX).toBe(0);
    expect(REGION_PODS.c1_starfall_citadel.spawnZ).toBe(88);
    expect(REGION_PODS.c1_starfall_citadel.subAreas.length).toBe(5);

    expect(WAY_ARCHES[0]).toMatchObject({
      id: "arch_grand_citadel",
      zoneId: "r1_sunmeadow",
      x: 0,
      z: -64,
      yaw: 0,
      targetZoneId: "c1_starfall_citadel",
      targetSpawnX: 0,
      targetSpawnZ: 82,
      unlockRequiresBadgeId: "badge_starfrost",
    });
    expect(WAY_ARCHES.find((a) => a.id === "arch_c1_to_r1")).toMatchObject({
      zoneId: "c1_starfall_citadel",
      x: 0,
      z: 102,
      yaw: Math.PI,
      targetZoneId: "r1_sunmeadow",
      targetSpawnX: 0,
      targetSpawnZ: -56,
      unlockRequiresBadgeId: null,
    });

    const c1Trainers = TRAINERS.filter((t) => t.zoneId === "c1_starfall_citadel");
    expect(c1Trainers.length).toBe(9);
    for (const t of c1Trainers) {
      const nameStr =
        typeof t.displayName === "string" ? t.displayName : `${t.displayName.boy} ${t.displayName.girl}`;
      for (const s of [nameStr, t.title, t.introLine, t.victoryLine, t.defeatLine, t.postDefeatLine]) {
        expect(ANY_DASH.test(s), `c1 trainer ${t.id} has dash: ${s}`).toBe(false);
      }
    }

    const rook = c1Trainers.find((t) => t.id === "tr_c1_rook")!;
    expect(rook.team.length).toBe(6);
    expect(rook.rewardBadgeId).toBe("badge_starfall");
    expect(rook.grantsFlag).toBe("c1_starfall_cleared");
    expect(remainingApprentices("tr_c1_rook", [])).toEqual([]);

    const c1Collectibles = WORLD_COLLECTIBLES.filter((c) => c.zoneId === "c1_starfall_citadel");
    expect(c1Collectibles.length).toBe(9);
    for (const c of c1Collectibles) {
      expect(ANY_DASH.test(c.label), `c1 collectible ${c.id} has dash`).toBe(false);
    }

    const c1Quests = WILDREACH_QUESTS.filter((q) => q.regionId === "c1_starfall_citadel");
    expect(c1Quests.map((q) => q.id)).toEqual([
      "q_main_starfall",
      "q_c1_lore_tablets",
      "q_c1_sky_shards",
      "q_c1_atlas_30",
      "q_c1_citadel_master",
    ]);
    for (const q of c1Quests) {
      expect(ANY_DASH.test(q.title), `c1 quest ${q.id} title has dash`).toBe(false);
      expect(ANY_DASH.test(q.description), `c1 quest ${q.id} desc has dash`).toBe(false);
    }

    const fiveBadges = [
      "badge_sunleaf",
      "badge_tidecrest",
      "badge_lantern",
      "badge_emberstone",
      "badge_starfrost",
    ];
    const fiveFlags = [
      "compass_sunleaf_lit",
      "compass_tidecrest_lit",
      "compass_lantern_lit",
      "compass_emberstone_lit",
      "compass_starfrost_lit",
    ];
    const objSeals = getActiveObjectiveSummary({
      starterChosen: true,
      badges: fiveBadges,
      defeatedTrainers: [],
      storyFlags: fiveFlags,
      currentZoneId: "c1_starfall_citadel",
      collectedItems: ["col_c1_sun_seal"],
    });
    expect(objSeals.title).toContain("1 of 3");
    expect(ANY_DASH.test(`${objSeals.title} ${objSeals.detail}`)).toBe(false);

    const objRook = getActiveObjectiveSummary({
      starterChosen: true,
      badges: fiveBadges,
      defeatedTrainers: [],
      storyFlags: fiveFlags,
      currentZoneId: "c1_starfall_citadel",
      collectedItems: ["col_c1_sun_seal", "col_c1_moon_seal", "col_c1_comet_seal"],
    });
    expect(objRook.title).toContain("Captain Rook");
    expect(ANY_DASH.test(`${objRook.title} ${objRook.detail}`)).toBe(false);

    const objCrowned = getActiveObjectiveSummary({
      starterChosen: true,
      badges: [...fiveBadges, "badge_starfall"],
      defeatedTrainers: ["tr_c1_rook"],
      storyFlags: [...fiveFlags, "c1_starfall_cleared"],
      currentZoneId: "c1_starfall_citadel",
    });
    expect(objCrowned.title).toContain("Starfall Citadel Champion");
    expect(ANY_DASH.test(`${objCrowned.title} ${objCrowned.detail}`)).toBe(false);
  });

  test("new Beacon Town gate, rival intro, and first hunt tutorial helpers cover boy/girl and starters with zero dashes", () => {
    const boyState = makeState({ name: "Alex", gender: "boy", starterChosen: false });
    const girlState = makeState({ name: "Maya", gender: "girl", starterChosen: false });

    // Gate stop before choosing a starter
    for (const [label, st] of [
      ["boy", boyState],
      ["girl", girlState],
    ] as const) {
      const gate = getGateNoStarterDialogue(st);
      assertCleanPayload(gate, `gate_no_starter:${label}`);
      expect(gate.speaker).toBe("Professor Ares");
      expect(gate.portraitId).toBe("prof_ares");
      const joined = gate.lines.join(" ");
      expect(joined).toContain(st.name);
      expect(joined).toContain("Survey Hall");
      expect(joined).toContain("partner");
    }

    // Town rival intro across boy/girl and all three starters
    const starters = [
      { id: "emberfox", name: "Emberfox" },
      { id: "twigkin", name: "Twigkin" },
      { id: "dewshell", name: "Dewshell" },
    ] as const;

    for (const st of [boyState, girlState]) {
      const expectedSpeaker = st.gender === "girl" ? "Briar" : "Flint";
      const expectedPortrait = st.gender === "girl" ? "rival_briar" : "rival_flint";
      for (const starter of starters) {
        const rivalIntro = getTownRivalIntroDialogue(st, "Sparkles", starter.id);
        assertCleanPayload(rivalIntro, `town_rival:${st.gender}:${starter.id}`);
        expect(rivalIntro.speaker).toBe(expectedSpeaker);
        expect(rivalIntro.role).toBe("Rival Explorer");
        expect(rivalIntro.portraitId).toBe(expectedPortrait);
        const joined = rivalIntro.lines.join(" ");
        expect(joined).toContain(st.name);
        expect(joined).toContain(starter.name);
        expect(joined).not.toContain("Sparkles");
        expect(joined).toContain("Sunmeadow Valley");
        expect(joined).toContain("ruins");
        expect(joined).not.toContain("Sunleaf");
        expect(joined).not.toContain("Warden");
        expect(joined).not.toContain("Rowan");
      }
    }

    // First hunt tutorial: lead_out & caught across boy/girl
    for (const st of [boyState, girlState]) {
      const leadOut = getFirstHuntTutorialDialogue(st, "lead_out");
      assertCleanPayload(leadOut, `first_hunt:lead_out:${st.gender}`);
      expect(leadOut.speaker).toBe("Professor Ares");
      expect(leadOut.portraitId).toBe("prof_ares");
      expect(leadOut.lines.join(" ")).toContain("Puffowl");
      expect(leadOut.lines.join(" ")).toContain("[F]");

      const caught = getFirstHuntTutorialDialogue(st, "caught");
      assertCleanPayload(caught, `first_hunt:caught:${st.gender}`);
      expect(caught.speaker).toBe("Professor Ares");
      expect(caught.portraitId).toBe("prof_ares");
      const caughtText = caught.lines.join(" ");
      expect(caughtText).toContain("Capture Orbs");
      expect(caughtText).toContain("Pippa");
      expect(caughtText).toContain("Campfires");
      expect(caughtText).toContain(st.gender === "girl" ? "Briar" : "Flint");
      expect(caughtText).toContain("help exploring");
      expect(caughtText).not.toContain("Sunleaf");
      expect(caughtText).not.toContain("Warden");
      expect(caughtText).not.toContain("Rowan");
    }
  });

  test("story tone avoids overly soft phrasing across trainers and NPCs", () => {
    const bannedPhrases = [
      "friendly rival",
      "friendly Wildling match",
      "friendly cliffside duel",
      "sweet XP Berries",
    ];
    const st = makeState({ name: "Alex", gender: "boy" });
    const allLines: string[] = [];

    for (const trainer of TRAINERS) {
      allLines.push(
        trainer.introLine,
        trainer.victoryLine,
        trainer.defeatLine,
        trainer.postDefeatLine,
      );
      const script = getTrainerStoryScript(trainer.id, st);
      if (script) {
        allLines.push(
          ...script.introLines,
          ...script.victoryLines,
          ...script.defeatLines,
          ...script.postDefeatLines,
        );
      }
    }
    for (const npc of FRIENDLY_NPCS) {
      allLines.push(...getFriendlyNpcDialogue(npc.id, st).lines);
    }

    const corpus = allLines.join("\n").toLowerCase();
    for (const phrase of bannedPhrases) {
      expect(corpus.includes(phrase.toLowerCase()), `found banned phrase: ${phrase}`).toBe(false);
    }
  });

  test("before discovering the Sanctum, Professor Ares and rival never spoil Wardens or Badges and emphasize exploring", () => {
    const bannedEarly = ["warden", "rowan", "coral", "mara", "sunleaf", "sanctum"];
    const boyPreStarter = makeState({ name: "Alex", gender: "boy", starterChosen: false });
    const girlEarly = makeState({ name: "Maya", gender: "girl", starterChosen: true });
    const midAtlas = makeState({
      name: "Alex",
      gender: "boy",
      starterChosen: true,
      discoveredSpecies: ["emberfox", "twigkin", "dewshell", "puffowl", "voltkit"],
    });
    const millCleared = makeState({
      name: "Maya",
      gender: "girl",
      starterChosen: true,
      storyFlags: ["r1_mill_cleared"],
    });

    const earlyPayloads: Array<{ label: string; payload: StoryDialoguePayload }> = [
      { label: "arrival_boy", payload: getArrivalIntroDialogue(boyPreStarter) },
      { label: "arrival_girl", payload: getArrivalIntroDialogue(girlEarly) },
      { label: "ceremony_invite", payload: getStarterCeremonyDialogue(boyPreStarter, "invite") },
      {
        label: "ceremony_after_pick",
        payload: getStarterCeremonyDialogue(girlEarly, "after_pick", "Emberfox", "emberfox"),
      },
      { label: "first_hunt_lead", payload: getFirstHuntTutorialDialogue(boyPreStarter, "lead_out") },
      { label: "first_hunt_caught", payload: getFirstHuntTutorialDialogue(girlEarly, "caught") },
      { label: "ares_pre_starter", payload: getFriendlyNpcDialogue("prof_ares", boyPreStarter) },
      { label: "ares_early_valley", payload: getFriendlyNpcDialogue("prof_ares", girlEarly) },
      { label: "ares_mid_atlas", payload: getFriendlyNpcDialogue("prof_ares", midAtlas) },
      { label: "ares_mill_cleared", payload: getFriendlyNpcDialogue("prof_ares", millCleared) },
      {
        label: "rival_intro_flint",
        payload: getTownRivalIntroDialogue(boyPreStarter, "Emberfox", "emberfox"),
      },
      {
        label: "rival_intro_briar",
        payload: getTownRivalIntroDialogue(girlEarly, "Dewshell", "dewshell"),
      },
      { label: "milestone_mill", payload: getMilestoneDialogue("mill_cleared", millCleared) },
    ];

    const birchlightBeat = STORY_DISCOVERY_BEATS.find((b) => b.id === "beat_r1_birchlight_arrival");
    expect(birchlightBeat).toBeDefined();
    earlyPayloads.push({ label: "beat_birchlight", payload: birchlightBeat!.build(girlEarly) });

    for (const { label, payload } of earlyPayloads) {
      assertCleanPayload(payload, `no_early_spoiler:${label}`);
      const text = payload.lines.join(" ").toLowerCase();
      for (const word of bannedEarly) {
        expect(text.includes(word), `${label} leaked "${word}": ${text}`).toBe(false);
      }
    }

    // Prof. Ares's early story emphasizes urgent exploration
    expect(getStarterCeremonyDialogue(boyPreStarter, "invite").lines.join(" ").toLowerCase()).toContain(
      "we really need your help exploring",
    );
    expect(getFriendlyNpcDialogue("prof_ares", girlEarly).lines.join(" ").toLowerCase()).toContain(
      "we really need your help exploring",
    );
    expect(getFirstHuntTutorialDialogue(girlEarly, "caught").lines.join(" ").toLowerCase()).toContain(
      "we really need your help exploring",
    );

    // Early main quest & early active objectives also avoid spoiling Warden Rowan / Sunleaf Badge
    const sunleafQuest = WILDREACH_QUESTS.find((q) => q.id === "q_main_sunleaf")!;
    const questText = `${sunleafQuest.title} ${sunleafQuest.description}`.toLowerCase();
    for (const word of bannedEarly) {
      expect(questText.includes(word), `q_main_sunleaf leaked "${word}"`).toBe(false);
    }

    const earlyObj = getActiveObjectiveSummary({
      starterChosen: true,
      badges: [],
      defeatedTrainers: ["tr_r1_milo", "tr_r1_owen"],
      storyFlags: ["r1_mill_cleared"],
      currentZoneId: "r1_sunmeadow",
    });
    const earlyObjText = `${earlyObj.title} ${earlyObj.detail}`.toLowerCase();
    for (const word of bannedEarly) {
      expect(earlyObjText.includes(word), `early objective leaked "${word}"`).toBe(false);
    }

    // Discovering the Moss Courtyard (flag_found_sanctum_r1 or story_beat_moss_courtyard) triggers astonishment
    for (const flagId of ["flag_found_sanctum_r1", "story_beat_moss_courtyard"]) {
      const aresAfterDiscovery = getFriendlyNpcDialogue(
        "prof_ares",
        makeState({ storyFlags: ["r1_mill_cleared", flagId] }),
      );
      assertCleanPayload(aresAfterDiscovery, `ares_after_${flagId}`);
      const discoveredText = aresAfterDiscovery.lines.join(" ").toLowerCase();
      expect(discoveredText).toContain("rowan");
      expect(discoveredText).toContain("sanctum");
      expect(discoveredText).not.toContain("coral");
      expect(discoveredText).not.toContain("mara");
    }

    // After earning badge_sunleaf (before badge_tidecrest), Ares celebrates the discovery
    // and sends the player to explore the coast WITHOUT spoiling the coastal Warden by name
    const sunleafState = makeState({ badges: ["badge_sunleaf"], storyFlags: ["r1_mill_cleared"] });
    const aresAfterSunleaf = getFriendlyNpcDialogue("prof_ares", sunleafState);
    assertCleanPayload(aresAfterSunleaf, "ares_after_sunleaf");
    const sunleafText = aresAfterSunleaf.lines.join(" ").toLowerCase();
    expect(sunleafText).toContain("sunleaf badge");
    expect(sunleafText).toContain("warden");
    expect(sunleafText).not.toContain("coral");
    expect(sunleafText).not.toContain("mara");
    expect(sunleafText).not.toContain("tidecrest");

    const wayArchUnlocked = getMilestoneDialogue("way_arch_unlocked", sunleafState);
    assertCleanPayload(wayArchUnlocked, "way_arch_unlocked_no_spoiler");
    const wayArchText = wayArchUnlocked.lines.join(" ").toLowerCase();
    expect(wayArchText).not.toContain("coral");
    expect(wayArchText).not.toContain("mara");
    expect(wayArchText).not.toContain("lighthouse");

    // Only after earning badge_tidecrest does Prof. Ares celebrate Captain Mara & the Leaning Lighthouse
    const aresAfterTidecrest = getFriendlyNpcDialogue(
      "prof_ares",
      makeState({ badges: ["badge_sunleaf", "badge_tidecrest"] }),
    );
    assertCleanPayload(aresAfterTidecrest, "ares_after_tidecrest");
    expect(aresAfterTidecrest.lines.join(" ")).toContain("Leaning Lighthouse");
    expect(aresAfterTidecrest.lines.join(" ")).toContain("Captain Mara");
  });

  test("Zone 1 outer frontier upgrades and expanded Zone 2 coordinates are wired and dash-free", () => {
    const owen = TRAINERS.find((t) => t.id === "tr_r1_owen");
    expect(owen).toMatchObject({ x: 53, z: 139.5, yaw: 0, guardsRoute: { destination: "tr_r1_bram_trix" } });

    for (const id of ["tr_r1_west_scout", "tr_r1_south_ranger"]) {
      const trainer = TRAINERS.find((t) => t.id === id);
      expect(trainer, `missing ${id}`).toBeDefined();
      const nameStr = typeof trainer!.displayName === "string" ? trainer!.displayName : "";
      for (const s of [
        nameStr,
        trainer!.title,
        trainer!.introLine,
        trainer!.victoryLine,
        trainer!.defeatLine,
        trainer!.postDefeatLine,
      ]) {
        expect(ANY_DASH.test(s), `${id} contains dash: ${s}`).toBe(false);
      }
    }

    const northHerbs = WORLD_COLLECTIBLES.filter((c) => c.itemId === "north_herb");
    expect(northHerbs.map((c) => c.id)).toEqual(["col_herb_1", "col_herb_2", "col_herb_3"]);
    const surveyMarkers = WORLD_COLLECTIBLES.filter((c) => c.itemId === "survey_marker");
    expect(surveyMarkers.map((c) => c.id)).toEqual([
      "col_survey_nw",
      "col_survey_sw",
      "col_survey_se",
      "col_survey_ne",
    ]);
    for (const c of [...northHerbs, ...surveyMarkers]) {
      expect(ANY_DASH.test(c.label), `${c.id} label has dash`).toBe(false);
    }

    for (const qId of ["q_r1_northwoods_herbs", "q_r1_frontier_beacons"]) {
      const quest = WILDREACH_QUESTS.find((q) => q.id === qId);
      expect(quest, `missing ${qId}`).toBeDefined();
      expect(ANY_DASH.test(quest!.title), `${qId} title has dash`).toBe(false);
      expect(ANY_DASH.test(quest!.description), `${qId} description has dash`).toBe(false);
      expect(getNpcTurnInInfo(quest!.giverNpcId).npcId).toBe(quest!.giverNpcId);
    }

    // Expanded Zone 2 coordinates
    expect(REGION_PODS.r2_driftglass.spawnX).toBe(-134);
    expect(REGION_PODS.r2_driftglass.spawnZ).toBe(10);
    expect(WAY_ARCHES.find((a) => a.id === "arch_r1_to_r2")).toMatchObject({
      targetSpawnX: -134,
      targetSpawnZ: 10,
    });
    expect(WAY_ARCHES.find((a) => a.id === "arch_r2_to_r1")).toMatchObject({
      x: -148,
      z: 12,
      yaw: Math.PI * 0.5,
    });
    expect(WAY_ARCHES.find((a) => a.id === "arch_r2_to_r3")).toMatchObject({
      x: 156,
      z: -86,
      yaw: -Math.PI * 0.35,
    });
    expect(WAY_ARCHES.find((a) => a.id === "arch_r3_to_r2")).toMatchObject({
      targetSpawnX: 146,
      targetSpawnZ: -84,
    });
    expect(SANCTUM_SWITCHES.find((s) => s.id === "sw_r2_1")).toMatchObject({ x: 124, z: -76 });
    expect(SANCTUM_SWITCHES.find((s) => s.id === "sw_r2_2")).toMatchObject({ x: 144, z: -76 });
  });

  test("every story quest and daily villager quest has tailored dash-free turn-in dialogue mentioning its reward", () => {
    const boyState = makeState({
      name: "Alex",
      gender: "boy",
      discoveredSpecies: ["emberfox", "puffowl", "cheeknut", "burrpup", "pipwool"],
    });
    const girlState = makeState({
      name: "Maya",
      gender: "girl",
      discoveredSpecies: ["emberfox", "puffowl", "cheeknut", "burrpup", "pipwool"],
    });

    for (const quest of WILDREACH_QUESTS) {
      for (const st of [boyState, girlState]) {
        const payload = getQuestTurnInDialogue(quest.id, st);
        assertCleanPayload(payload, `turn_in:${quest.id}:${st.gender}`);
        const expectedReward = formatQuestRewardSummary(quest);
        expect(payload.lines.join(" "), `${quest.id} mentions reward`).toContain(expectedReward);
        expect(payload.lines.join(" "), `${quest.id} addresses player`).toContain(st.name);
        expect(payload.lines.join(" "), `${quest.id} uses bespoke copy`).not.toContain(
          `Nice work finishing "${quest.title}"`,
        );
      }
    }

    for (const dq of DAILY_VILLAGER_QUESTS) {
      expect(ANY_DASH.test(dq.title), `daily title ${dq.questKey} has dash`).toBe(false);
      expect(ANY_DASH.test(dq.pitchLine), `daily pitch ${dq.questKey} has dash`).toBe(false);
      expect(ANY_DASH.test(dq.completeLine), `daily complete ${dq.questKey} has dash`).toBe(false);
      const expectedReward = formatQuestRewardSummary(dq);
      for (const npcId of dq.giverNpcIds) {
        const turnIn = getDailyQuestTurnInDialogue(dq.questKey, npcId, boyState);
        assertCleanPayload(turnIn, `daily_turn_in:${dq.questKey}:${npcId}`);
        expect(turnIn.lines.join(" ")).toContain(expectedReward);
        expect(turnIn.lines.join(" ")).toContain("Alex");

        for (const prog of [0, 2]) {
          const reminder = getDailyQuestReminderLine(dq, npcId, prog, 5);
          expect(ANY_DASH.test(reminder), `daily reminder ${dq.questKey}:${npcId} has dash`).toBe(
            false,
          );
          expect(reminder).toContain(expectedReward);
        }
      }
    }
  });
});
