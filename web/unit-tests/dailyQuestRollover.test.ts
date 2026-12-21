import { expect, test } from "bun:test";
import { MonsterGame } from "../src/monsters/MonsterGame";

function fixture() {
  return Object.assign(Object.create(MonsterGame.prototype), {
    state: { profileId: "scout", claimedQuests: [] },
    dailyQuestSeq: 0,
    dailyQuests: { day: "2026-12-20", resetAt: Date.parse("2026-12-21T05:00Z"),
      quests: [{ key: "solve_10", done: true }] },
    client: {}, ui: { isQuestJournalOpen: () => false },
    syncWorldStory() {}, syncExploreHud() {},
  });
}

test("an open game drops the old board at player midnight, not UTC midnight", async () => {
  const game = fixture();
  let calls = 0;
  game.client.fetchDailyQuests = async () => {
    calls++;
    return { day: "2026-12-21", quests: [{ key: "solve_10", done: false }] };
  };
  const midnight = game.dailyQuests.resetAt;
  game.checkQuestRollover(midnight - 1);
  expect(game.dailyQuests.quests[0].done).toBe(true);
  game.checkQuestRollover(midnight);
  expect(game.dailyQuests.quests).toEqual([]);
  game.checkQuestRollover(midnight + 1);
  await Promise.resolve();
  expect(calls).toBe(1);
  expect(game.dailyQuests.day).toBe("2026-12-21");
  expect(game.dailyQuests.quests[0].done).toBe(false);
});

test("late responses cannot restore yesterday's quests or another explorer's board", async () => {
  const game = fixture();
  const old = game.dailyQuests;
  const delayed = Promise.withResolvers<typeof old>();
  game.client.fetchDailyQuests = () => delayed.promise;
  const first = game.refreshDailyQuests();
  game.client.fetchDailyQuests = async () => ({ day: "2026-12-21", quests: [] });
  await game.refreshDailyQuests();
  delayed.resolve(old);
  await first;
  expect(game.dailyQuests.day).toBe("2026-12-21");
  game.client.fetchDailyQuests = async () => old;
  const last = game.refreshDailyQuests();
  game.state = { profileId: "new", claimedQuests: [] };
  await last;
  expect(game.dailyQuests.quests).toEqual([]);
});
