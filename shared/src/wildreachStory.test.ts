import { describe, expect, test } from "bun:test";
import { normalizeMonsterSave, type MonsterSaveState } from "./monsters";
import { FRIENDLY_NPCS, TRAINERS } from "./wildreach";
import {
  STORY_DISCOVERY_BEATS,
  findNextStoryDiscoveryBeat,
  getArrivalIntroDialogue,
  getFriendlyNpcDialogue,
  getMilestoneDialogue,
  getStarterCeremonyDialogue,
  getTrainerStoryScript,
  type StoryDialoguePayload,
  type StoryMilestoneId,
} from "./wildreachStory";

const ANY_DASH = /[-–—]/;

function makeState(overrides: Partial<MonsterSaveState> = {}): MonsterSaveState {
  return normalizeMonsterSave({
    profileId: "pax",
    name: "Pax",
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
    const boyState = makeState({ name: "Pax", gender: "boy", starterChosen: false });
    const girlState = makeState({ name: "Virginia", gender: "girl", starterChosen: false });

    const arrival = getArrivalIntroDialogue(boyState);
    assertCleanPayload(arrival, "arrival");
    expect(arrival.lines.join(" ")).toContain("Pax");
    expect(arrival.lines.join(" ")).toContain("Veil");

    const invite = getStarterCeremonyDialogue(girlState, "invite");
    assertCleanPayload(invite, "starter_invite");
    expect(invite.portraitId).toBe("prof_ares");
    expect(invite.lines.join(" ")).toContain("Virginia");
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
          name: "Virginia",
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

  test("covers every single trainer in wildreach.ts with multi-line dash-free scripts", () => {
    const boyState = makeState({ name: "Pax", gender: "boy" });
    const girlState = makeState({ name: "Virginia", gender: "girl" });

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
    expect(STORY_DISCOVERY_BEATS.length).toBeGreaterThanOrEqual(10);
    expect(STORY_DISCOVERY_BEATS.length).toBeLessThanOrEqual(14);

    const ids = new Set<string>();
    const flags = new Set<string>();
    const sampleStates = [
      makeState({ gender: "boy" }),
      makeState({
        gender: "girl",
        name: "Virginia",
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

    // Milestone trigger (Briarstag awakens at 3+ discovered Wildlings)
    const briarstag = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        discoveredSpecies: ["emberfox", "twigkin", "dewshell"],
      }),
      zoneId: "r1_sunmeadow",
      x: 0,
      z: -40,
      areaLabel: "Beacon Town",
    });
    expect(briarstag?.beat.id).toBe("beat_r1_briarstag_awakens");

    // Driftglass Coast area trigger
    const causeway = findNextStoryDiscoveryBeat({
      state: makeState({
        starterChosen: true,
        storyFlags: ["story_beat_coast_arrival"],
      }),
      zoneId: "r2_driftglass",
      x: 14,
      z: 4,
      areaLabel: "Sea Stack Causeway",
    });
    expect(causeway?.beat.id).toBe("beat_r2_causeway");
  });

  test("all milestone dialogues are vibrant and dash-free", () => {
    const milestones: StoryMilestoneId[] = [
      "first_catch",
      "mill_cleared",
      "sunleaf_badge",
      "way_arch_unlocked",
      "prism_recovered",
      "tidecrest_badge",
    ];

    for (const id of milestones) {
      const boyPayload = getMilestoneDialogue(id, makeState({ gender: "boy", name: "Pax" }));
      const girlPayload = getMilestoneDialogue(id, makeState({ gender: "girl", name: "Virginia" }));
      assertCleanPayload(boyPayload, `milestone:${id}:boy`);
      assertCleanPayload(girlPayload, `milestone:${id}:girl`);
    }
  });
});
