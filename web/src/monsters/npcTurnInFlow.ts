import type { MonsterSaveState } from "../../../shared/src/monsters";
import {
  DAILY_VILLAGER_QUESTS,
  WILDREACH_QUESTS,
  dailyQuestClaimId,
  type DailyVillagerQuestDef,
  type QuestDef,
} from "../../../shared/src/wildreach";

export interface DailyQuestSnapshot {
  day: string;
  quests: Array<{ key: string; progress: number; target: number; done: boolean }>;
}

export type PendingNpcTurnIn =
  | { kind: "story"; quest: QuestDef; claimId: string }
  | { kind: "daily"; dailyQuest: DailyVillagerQuestDef; claimId: string };

/**
 * Collect every completed, unclaimed quest that belongs to `npcId` in deterministic
 * serial order: story/town/atlas quests first, followed by completed daily villager requests.
 */
export function collectPendingNpcTurnIns(
  npcId: string,
  state: MonsterSaveState,
  dailyQuests: DailyQuestSnapshot,
  isStoryQuestComplete: (quest: QuestDef, state: MonsterSaveState) => boolean,
): PendingNpcTurnIn[] {
  const queue: PendingNpcTurnIn[] = [];

  for (const quest of WILDREACH_QUESTS) {
    if (quest.giverNpcId !== npcId) continue;
    if (state.claimedQuests.includes(quest.id)) continue;
    if (isStoryQuestComplete(quest, state)) {
      queue.push({ kind: "story", quest, claimId: quest.id });
    }
  }

  for (const dq of DAILY_VILLAGER_QUESTS) {
    if (!dq.giverNpcIds.includes(npcId)) continue;
    const live = dailyQuests.quests.find((q) => q.key === dq.questKey);
    if (!live?.done) continue;
    const claimId = dailyQuestClaimId(dailyQuests.day, dq.questKey);
    if (state.claimedQuests.includes(claimId)) continue;
    queue.push({ kind: "daily", dailyQuest: dq, claimId });
  }

  return queue;
}

export interface SerialTurnInRunnerDeps {
  turnIns: PendingNpcTurnIn[];
  claimQuest: (claimId: string) => Promise<void>;
  showTurnInDialogue: (turnIn: PendingNpcTurnIn, onContinue: () => void) => void;
  showRegularDialogue: () => void;
  isCancelled?: () => boolean;
}

/**
 * Walks through every ready quest turn-in one at a time, automatically granting each
 * reward right as the NPC addresses that quest, then seamlessly transitions into the
 * NPC's regular dialogue once every ready quest has been handed in.
 */
export async function runSerialNpcTurnIns(deps: SerialTurnInRunnerDeps): Promise<void> {
  const { turnIns, claimQuest, showTurnInDialogue, showRegularDialogue } = deps;
  const isCancelled = deps.isCancelled ?? (() => false);

  const runStep = async (index: number): Promise<void> => {
    if (isCancelled()) return;
    if (index >= turnIns.length) {
      showRegularDialogue();
      return;
    }

    const item = turnIns[index];
    try {
      await claimQuest(item.claimId);
    } catch {
      // Even if a transient network glitch happens, keep dialogue responsive.
    }
    if (isCancelled()) return;

    showTurnInDialogue(item, () => {
      void runStep(index + 1);
    });
  };

  await runStep(0);
}
