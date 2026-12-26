// server/src/select.ts — the one place that decides what he works on next.
// Priorities: (1) a due review, unless the last problem was already a review;
// (2) keep the current topic while its consecutive run is short (focus);
// (3) rotate to a different-domain frontier topic (interleaving without
// interference). Wrong-branch easing never goes through here — struggling is
// the wrong moment to switch subjects.
import type { Topic } from "@institute/shared";
import { effectiveMastered, frontierTopics } from "./graph.ts";

export type MasteryLite = {
  topicId: string; state: string; lastDifficulty: number; attempts: number;
  /** Hardest level he has proved on this topic (high-water mark, set at mastery).
   *  Null on legacy rows written before the column existed. */
  masteryDifficulty?: number | null;
  reviewDueAt: number | null; reviewIntervalDays: number | null;
};
export type SelectInput = {
  topics: Topic[]; now: number;
  currentTopicId: string | null;
  mastery: MasteryLite[];
  /** topic ids of recent attempts, newest first */
  recentTopicIds: string[];
  lastWasReview: boolean;
  /** Optional stuck attempt threshold (defaults to 12 for math, minAttempts + 2 for adult graphs). */
  stuckAttempts?: number;
  /** Optional consecutive run cap before rotating (defaults to 4 for math, 3 for adult graphs). */
  runCap?: number;
};
export type Selection = { topic: Topic; difficulty: number; mode: "review" | "learn" };

const RUN_CAP = 4;
/** How many started topics he works at once. A slot opens when one masters. */
export const ACTIVE_CAP = 3;

/** The level a due review is served at: the mastery high-water mark, falling back
 *  to the last recorded difficulty for rows predating that column. */
function reviewDifficulty(m: MasteryLite): number {
  return Math.max(0.3, m.masteryDifficulty ?? m.lastDifficulty);
}

export function selectNext(s: SelectInput): Selection {
  const byId = new Map(s.mastery.map((m) => [m.topicId, m]));
  const rawMastered = new Set(s.mastery.filter((m) => m.state === "mastered").map((m) => m.topicId));
  const mastered = effectiveMastered(s.topics, rawMastered);

  // (1) due review (only directly mastered topics carry review due dates)
  if (!s.lastWasReview) {
    const due = s.topics
      .filter((t) => rawMastered.has(t.id))
      .map((t) => ({ t, m: byId.get(t.id)! }))
      .filter(({ m }) => m.reviewDueAt !== null && m.reviewDueAt <= s.now)
      .sort((x, y) => x.m.reviewDueAt! - y.m.reviewDueAt!);
    if (due.length) {
      const { t, m } = due[0];
      // A review runs at the level he MASTERED, never below it. It used to serve
      // lastDifficulty − 0.1, and because the attempt writes its own difficulty
      // back as last_difficulty, every review shaved another 0.1 — after ~7 of
      // them a topic mastered at 0.97 was being "reviewed" at the 0.3 floor with
      // problems like 2 + 2, which proves nothing about retention.
      return { topic: t, difficulty: reviewDifficulty(m), mode: "review" };
    }
  }

  const frontier = frontierTopics(s.topics, mastered);
  const learnDifficulty = (t: Topic): number => {
    const m = byId.get(t.id);
    // A topic he has never met starts gentle — a first impression should be a win.
    return Math.max(0.2, Math.min(0.95, m?.lastDifficulty ?? 0.25));
  };

  const runCap = s.runCap ?? RUN_CAP;

  // (2) stay on the current topic while the run is short
  const current = s.currentTopicId ? frontier.find((t) => t.id === s.currentTopicId) : undefined;
  if (current) {
    let run = 0;
    for (const id of s.recentTopicIds) { if (id === current.id) run++; else break; }
    if (run < runCap) return { topic: current, difficulty: learnDifficulty(current), mode: "learn" };
  }

  // (3) rotate: different domain first, then least-recently-attempted, then youngest
  const candidates = frontier.filter((t) => t.id !== s.currentTopicId);
  const currentDomain = s.currentTopicId
    ? s.topics.find((t) => t.id === s.currentTopicId)?.domain
    : undefined;
  const lastSeen = (id: string): number => {
    const i = s.recentTopicIds.indexOf(id);
    return i === -1 ? 1e9 : i; // large finite sentinel (Infinity-Infinity = NaN breaks sort)
  };
  const pool = candidates.length ? candidates : frontier;
  // Within the frontier, a topic has a mastery row IFF he has attempted it.
  const isStarted = (id: string) => byId.has(id);

  // STUCK: attempted many times, still not mastered — grinding it harder won't
  // help. (Computed over the whole frontier, incl. the current topic, so rotating
  // AWAY from a stuck topic still pulls in its prereqs.) The cure is to interleave
  // the underlying skills it leans on, not to distract him with unrelated novelty.
  const STUCK_ATTEMPTS = s.stuckAttempts ?? 12; // mastery needs ≥8; past that and still practicing ⇒ struggling
  const stuck = frontier.filter((t) => {
    const m = byId.get(t.id);
    return m !== undefined && m.state !== "mastered" && m.attempts >= STUCK_ATTEMPTS;
  });
  // GATED: started, unmastered, but now LOCKED behind a prereq he has not
  // mastered (a curriculum change put a new step in front of it, e.g. Times
  // Tables II now waits on the single 3s, 4s and 8s tables). Those missing
  // steps are the way back to work he already began, so they count as
  // remediation too; otherwise the active cap would hide them indefinitely.
  const frontierIds = new Set(frontier.map((t) => t.id));
  const gated = s.topics.filter((t) => {
    const m = byId.get(t.id);
    return m !== undefined && m.state !== "mastered" && m.attempts > 0 && !frontierIds.has(t.id);
  });
  // The unmastered, unlocked prereqs (hard + soft) those stuck topics rest on.
  const stuckRemedialIds = new Set(
    stuck.flatMap((t) => [...t.prereqs, ...(t.helpPrereqs ?? [])]).filter((id) => !mastered.has(id)),
  );
  // Plus the missing hard prereqs of gated ones. Unlike the stuck ladder these
  // still count toward the active cap once started: a gate step he is already
  // working (e.g. Times Tables itself) must not free a slot for something else.
  const remedialIds = new Set([...stuckRemedialIds, ...gated.flatMap((t) => t.prereqs).filter((id) => !mastered.has(id))]);
  const remedial = pool.filter((t) => remedialIds.has(t.id));

  // ACTIVE SET: he works at most ACTIVE_CAP started topics at a time, the ones he
  // is furthest along in. A slot opens only when one of them masters; everything
  // else he has started waits its turn. This is the "small focused set" rule.
  // Without it the every-other-rotation cadence opened six new topics in two
  // sessions and he was failing three of them at once. Remediation prereqs do
  // not count: they are the cure for a stuck topic, not more load.
  const attemptsOf = (id: string) => byId.get(id)?.attempts ?? 0;
  const startedAll = frontier.filter((t) => isStarted(t.id) && !stuckRemedialIds.has(t.id));
  const active = new Set(
    [...startedAll].sort((a, b) => attemptsOf(b.id) - attemptsOf(a.id)).slice(0, ACTIVE_CAP).map((t) => t.id),
  );
  const slotOpen = startedAll.length < ACTIVE_CAP;
  const newTopics = slotOpen ? pool.filter((t) => !isStarted(t.id) && !remedialIds.has(t.id)) : [];
  const inProgress = pool.filter((t) => active.has(t.id));

  let ranked: Topic[];
  if ((stuck.length || gated.length) && remedial.length) {
    // FOCUSED REMEDIATION: rotate among the underlying skills, the stuck topics,
    // and his other in-progress work. Withhold brand-new UNRELATED topics until
    // he's unstuck or there's nothing left to remediate — a struggling child
    // should get the skill he's missing, not a parade of strangers. The prereqs
    // are still new topics to him (they count toward the explore quest), just the
    // RIGHT ones. The sort below interleaves them; RUN_CAP keeps each run short.
    ranked = [...remedial, ...stuck.filter((t) => t.id !== s.currentTopicId), ...inProgress];
    if (!ranked.length) ranked = pool;
  } else {
    // HEALTHY (or nothing left to remediate): meet a NEW topic on a steady
    // ~every-other-rotation cadence while consolidating what's freshly met. The
    // signal is whether his CURRENT run was on a freshly-met topic: if so, spend
    // this rotation on in-progress work; otherwise introduce a new one. Keying off
    // the current run (not a wide window) keeps discovery flowing even with several
    // long-worked topics AND stops a freshly-mastered topic from wedging it.
    // (History: "≤2 distinct recent" never fired with 3+ started topics; "any
    // freshly-met in the last 20" was too sticky — blocked discovery ~20 problems.)
    const FRESH = runCap * 2; // ≤ ~2 runs in ⇒ still a "new" topic to him
    const freshlyMet = (id: string): boolean => {
      const m = byId.get(id);
      return m !== undefined && m.state !== "mastered" && m.attempts > 0 && m.attempts <= FRESH;
    };
    const currentRunWasNew = s.recentTopicIds.slice(0, runCap).some(freshlyMet);
    ranked =
      !currentRunWasNew && newTopics.length ? newTopics :  // slot open, just did an old topic → discover one
      inProgress.length ? inProgress :                     // work the active set
      newTopics.length ? newTopics :                       // only the current topic is started → discover
      pool;                                                // early game fallback
  }
  if (ranked.length) {
    const tierOf = (t: Topic) => (typeof t.tier === "number" ? t.tier : 99);
    const pick = [...ranked].sort((a, b) =>
      tierOf(a) - tierOf(b) ||                                                    // finish Tier 0 foundations before Tier 1+
      Number(b.domain !== currentDomain) - Number(a.domain !== currentDomain) || // non-interference
      lastSeen(b.id) - lastSeen(a.id) ||                                          // rotate: least-recently first
      a.ageRange[0] - b.ageRange[0],                                              // then easiest (breaks new-topic ties)
    )[0];
    return { topic: pick, difficulty: learnDifficulty(pick), mode: "learn" };
  }

  // (4) nothing to learn, nothing due — free play on the deepest topic
  const deepest = [...s.topics].sort((a, b) => b.ageRange[0] - a.ageRange[0])[0];
  return { topic: deepest, difficulty: 0.8, mode: "learn" };
}
