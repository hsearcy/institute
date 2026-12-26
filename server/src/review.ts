// server/src/review.ts — spaced-repetition interval schedule. Success grows the
// gap (consolidation), a miss restarts it: the Ebbinghaus curve, coarsely.
export const DAY_MS = 24 * 60 * 60 * 1000;
// A daily-playing 6-year-old forgets across 16- and 30-day gaps, so the ladder is
// deliberately tighter than doubling and caps low — he revisits at most weekly.
const LADDER = [1, 2, 3, 5, 8, 13];
const CAP = LADDER[LADDER.length - 1];

export type ReviewOutcome = "unaided_pass" | "aided_pass" | "miss";

/** Next review after an attempt on a mastered topic (prev=null ⇒ fresh mastery).
 *  A foundational skill he has carried all the way to the cap and passed AGAIN is
 *  durably learned — retire it (dueAt=null) so it stops taking review slots as he
 *  masters more and more topics. A miss always restarts the ladder at 1 day.
 *  When `outcome` is supplied (3-outcome SM-2 for adult graphs):
 *   - `unaided_pass` advances 1 rung on `ladderDays`
 *   - `aided_pass` holds current interval (or steps back 1 rung if >= 14 days)
 *   - `miss` resets to Day 1 and sets `needsReprimer: true`. */
export function nextReview(
  prevIntervalDays: number | null,
  correct: boolean,
  now: number,
  foundational = false,
  ladderDays: readonly number[] = LADDER,
  outcome?: ReviewOutcome,
): { intervalDays: number; dueAt: number | null; retired: boolean; needsReprimer?: boolean } {
  const ladder = ladderDays.length > 0 ? ladderDays : LADDER;
  const first = ladder[0]!;
  const cap = ladder[ladder.length - 1]!;

  if (outcome !== undefined) {
    if (outcome === "miss" || !correct) {
      return { intervalDays: first, dueAt: now + first * DAY_MS, retired: false, needsReprimer: true };
    }
    if (prevIntervalDays === null) {
      return { intervalDays: first, dueAt: now + first * DAY_MS, retired: false, needsReprimer: false };
    }
    if (outcome === "aided_pass") {
      if (prevIntervalDays >= 14) {
        let steppedBack = first;
        for (const d of ladder) {
          if (d < prevIntervalDays) steppedBack = d;
        }
        return {
          intervalDays: steppedBack,
          dueAt: now + steppedBack * DAY_MS,
          retired: false,
          needsReprimer: false,
        };
      }
      return {
        intervalDays: prevIntervalDays,
        dueAt: now + prevIntervalDays * DAY_MS,
        retired: false,
        needsReprimer: false,
      };
    }
    if (foundational && prevIntervalDays >= cap) {
      return { intervalDays: cap, dueAt: null, retired: true, needsReprimer: false };
    }
    const next = ladder.find((d) => d > prevIntervalDays) ?? cap;
    return { intervalDays: next, dueAt: now + next * DAY_MS, retired: false, needsReprimer: false };
  }

  if (!correct || prevIntervalDays === null) {
    return { intervalDays: first, dueAt: now + first * DAY_MS, retired: false };
  }
  if (foundational && prevIntervalDays >= cap) {
    return { intervalDays: cap, dueAt: null, retired: true }; // graduated out of review
  }
  const next = ladder.find((d) => d > prevIntervalDays) ?? cap;
  return { intervalDays: next, dueAt: now + next * DAY_MS, retired: false };
}
