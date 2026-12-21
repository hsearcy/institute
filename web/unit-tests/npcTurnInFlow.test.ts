import { describe, expect, test } from "bun:test";
import { normalizeMonsterSave, type MonsterSaveState } from "../../shared/src/monsters";
import {
  DAILY_VILLAGER_QUESTS,
  WILDREACH_QUESTS,
  dailyQuestClaimId,
} from "../../shared/src/wildreach";
import {
  collectPendingNpcTurnIns,
  runSerialNpcTurnIns,
  type DailyQuestSnapshot,
} from "../src/monsters/npcTurnInFlow";

function makeState(overrides: Partial<MonsterSaveState> = {}): MonsterSaveState {
  return normalizeMonsterSave({
    profileId: "scout",
    name: "Scout",
    gender: "boy",
    starterChosen: true,
    ...overrides,
  });
}

describe("npcTurnInFlow", () => {
  test("collects only completed unclaimed story quests and daily requests for the target NPC in deterministic order", () => {
    const day = "2026-12-20";
    const state = makeState({
      badges: ["badge_sunleaf"],
      storyFlags: ["r1_mill_cleared"],
      discoveredSpecies: ["emberfox", "puffowl", "cheeknut", "burrpup", "pipwool"],
      claimedQuests: ["q_main_old_mill"],
    });
    const daily: DailyQuestSnapshot = {
      day,
      quests: [
        { key: "streak_5", progress: 10, target: 10, done: true },
        { key: "solve_10", progress: 20, target: 20, done: true }, // belongs to camp_cook, not prof_ares
      ],
    };

    const completeIds = new Set(["q_main_sunleaf", "q_main_old_mill", "q_atlas_1"]);
    const queue = collectPendingNpcTurnIns("prof_ares", state, daily, (q) => completeIds.has(q.id));

    expect(queue.map((item) => item.claimId)).toEqual([
      "q_main_sunleaf",
      "q_atlas_1",
      dailyQuestClaimId(day, "streak_5"),
    ]);
    expect(queue.map((item) => item.kind)).toEqual(["story", "story", "daily"]);
  });

  test("runs multiple quest turn ins serially, auto claiming each reward before its dialogue, then enters regular dialogue", async () => {
    const day = "2026-12-20";
    let state = makeState({
      badges: ["badge_sunleaf"],
      discoveredSpecies: ["emberfox", "puffowl", "cheeknut", "burrpup", "pipwool"],
    });
    const daily: DailyQuestSnapshot = {
      day,
      quests: [{ key: "streak_5", progress: 10, target: 10, done: true }],
    };

    const completeIds = new Set(["q_main_sunleaf", "q_atlas_1"]);
    const queue = collectPendingNpcTurnIns("prof_ares", state, daily, (q) => completeIds.has(q.id));

    const events: string[] = [];
    let pendingContinue: (() => void) | null = null;

    const runPromise = runSerialNpcTurnIns({
      turnIns: queue,
      claimQuest: async (claimId) => {
        events.push(`claim:${claimId}`);
        state = { ...state, claimedQuests: [...state.claimedQuests, claimId] };
      },
      showTurnInDialogue: (turnIn, onContinue) => {
        events.push(`dialogue:${turnIn.claimId}`);
        pendingContinue = onContinue;
      },
      showRegularDialogue: () => {
        events.push(`regular:claimed=${state.claimedQuests.length}`);
      },
    });

    await runPromise;
    // Quest 1 claimed and shown first; Quest 2 has NOT been claimed yet!
    expect(events).toEqual(["claim:q_main_sunleaf", "dialogue:q_main_sunleaf"]);

    // Advance past Quest 1 -> Quest 2 claims and shows
    pendingContinue!();
    await Promise.resolve();
    await Promise.resolve();
    expect(events).toEqual([
      "claim:q_main_sunleaf",
      "dialogue:q_main_sunleaf",
      "claim:q_atlas_1",
      "dialogue:q_atlas_1",
    ]);

    // Advance past Quest 2 -> Daily request claims and shows
    pendingContinue!();
    await Promise.resolve();
    await Promise.resolve();
    expect(events).toEqual([
      "claim:q_main_sunleaf",
      "dialogue:q_main_sunleaf",
      "claim:q_atlas_1",
      "dialogue:q_atlas_1",
      `claim:${dailyQuestClaimId(day, "streak_5")}`,
      `dialogue:${dailyQuestClaimId(day, "streak_5")}`,
    ]);

    // Advance past Daily -> Regular dialogue opens with all 3 quests already claimed!
    pendingContinue!();
    await Promise.resolve();
    expect(events).toEqual([
      "claim:q_main_sunleaf",
      "dialogue:q_main_sunleaf",
      "claim:q_atlas_1",
      "dialogue:q_atlas_1",
      `claim:${dailyQuestClaimId(day, "streak_5")}`,
      `dialogue:${dailyQuestClaimId(day, "streak_5")}`,
      "regular:claimed=3",
    ]);
  });

  test("goes straight to regular dialogue when no quests are ready", async () => {
    const events: string[] = [];
    await runSerialNpcTurnIns({
      turnIns: [],
      claimQuest: async (id) => {
        events.push(`claim:${id}`);
      },
      showTurnInDialogue: (t) => {
        events.push(`dialogue:${t.claimId}`);
      },
      showRegularDialogue: () => {
        events.push("regular");
      },
    });
    expect(events).toEqual(["regular"]);
  });

  test("stops cleanly if cancelled between serial quest dialogues", async () => {
    const q1 = WILDREACH_QUESTS.find((q) => q.id === "q_sunberries")!;
    const q2 = WILDREACH_QUESTS.find((q) => q.id === "q_r1_northwoods_herbs")!;
    const dq = DAILY_VILLAGER_QUESTS.find((d) => d.questKey === "solve_10")!;
    let cancelled = false;
    const events: string[] = [];
    let pendingContinue: (() => void) | null = null;

    await runSerialNpcTurnIns({
      turnIns: [
        { kind: "story", quest: q1, claimId: q1.id },
        { kind: "story", quest: q2, claimId: q2.id },
        { kind: "daily", dailyQuest: dq, claimId: "daily:2026-12-20:solve_10" },
      ],
      isCancelled: () => cancelled,
      claimQuest: async (id) => {
        events.push(`claim:${id}`);
      },
      showTurnInDialogue: (t, onContinue) => {
        events.push(`dialogue:${t.claimId}`);
        pendingContinue = onContinue;
      },
      showRegularDialogue: () => {
        events.push("regular");
      },
    });

    expect(events).toEqual(["claim:q_sunberries", "dialogue:q_sunberries"]);
    cancelled = true;
    pendingContinue!();
    await Promise.resolve();
    expect(events).toEqual(["claim:q_sunberries", "dialogue:q_sunberries"]);
  });
});
