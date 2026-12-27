// server/src/fire.ts — Bidirectional Fractional Implicit Repetition (FIRe)
// for both math and custom knowledge graphs:
//   - Implicit Credit: unaided solves on an advanced topic flow +0.5^depth
//     repetition credit down hard prerequisites, pushing review_due_at out
//     and advancing the review ladder once accumulated credit reaches 1.0.
//   - Fractional Downward Decay: misses (or heavy-scaffold struggles) flow
//     negative decay down hard prerequisites, pulling review_due_at closer
//     and stepping down the review ladder once accumulated decay reaches -1.0
//     so rusty foundations surface for verification without unfair instant demotion.
import { DAY_MS, nextReview } from "./review.ts";

export interface FireAncestorState {
  intervalDays: number | null;
  dueAt: number | null;
  fireCredit: number;
  foundational: boolean;
}

export interface FireStepResult {
  intervalDays: number;
  dueAt: number | null;
  fireCredit: number;
  retired: boolean;
  /** True when accumulated downward decay triggered an immediate verification review. */
  surfacedForReview: boolean;
}

/** Compute the signed FIRe repetition delta for a descendant attempt at `weight` (0.5^depth).
 *  - Unaided correct solve (assistLevel === 0): +weight (full implicit credit)
 *  - Mildly aided correct solve (assistLevel === 1): +0.25 * weight (gentle credit)
 *  - Heavy-scaffold solve (assistLevel >= 2, e.g. 4-choice fallback): -0.5 * weight (mild decay)
 *  - Miss (!correct): -weight (full fractional downward decay) */
export function fireDeltaForAttempt(
  correct: boolean,
  assistLevel: number,
  weight: number,
): number {
  if (!Number.isFinite(weight) || weight <= 0) return 0;
  if (!correct) return -weight;
  if (assistLevel >= 2) return -0.5 * weight;
  if (assistLevel === 1) return 0.25 * weight;
  return weight;
}

/** Step one rung DOWN a spaced-repetition ladder, flooring at the first rung. */
export function stepDownLadder(
  currentDays: number,
  ladderDays: readonly number[],
): number {
  const first = ladderDays[0] ?? 1;
  let prev = first;
  for (const d of ladderDays) {
    if (d < currentDays) prev = d;
  }
  return prev;
}

/** Apply one fractional implicit repetition (+delta) or downward decay (-delta)
 *  to a mastered prerequisite topic's review schedule. Pure function. */
export function applyFireStep(
  state: FireAncestorState,
  delta: number,
  now: number,
  ladderDays: readonly number[],
): FireStepResult | null {
  if (!Number.isFinite(delta) || Math.abs(delta) < 1e-6) return null;
  const ladder = ladderDays.length > 0 ? ladderDays : [1, 2, 3, 5, 8, 13];
  const first = ladder[0]!;
  const cap = ladder[ladder.length - 1]!;
  const currentInterval = state.intervalDays ?? first;

  // ---- Positive implicit credit --------------------------------------------
  if (delta > 0) {
    // Already graduated/retired foundational topic stays retired on positive credit.
    if (state.dueAt === null && state.intervalDays !== null && state.intervalDays >= cap) {
      return null;
    }
    let credit = state.fireCredit + delta;
    if (credit >= 1.0 - 1e-9) {
      const advanced = nextReview(
        currentInterval,
        true,
        now,
        state.foundational,
        ladder,
        "unaided_pass",
      );
      const nextCredit = Math.max(0, Math.min(0.99, +(credit - 1.0).toFixed(4)));
      // Never shorten an existing later due date when advancing.
      const nextDueAt =
        advanced.dueAt === null
          ? null
          : state.dueAt !== null
            ? Math.max(state.dueAt, advanced.dueAt)
            : advanced.dueAt;
      return {
        intervalDays: advanced.intervalDays,
        dueAt: nextDueAt,
        fireCredit: nextCredit,
        retired: advanced.retired,
        surfacedForReview: false,
      };
    }

    // Sub-threshold credit: proportionally extend review_due_at so foundations
    // exercised implicitly by harder work do not prematurely interrupt sessions.
    const creditShiftMs = Math.round(currentInterval * delta * DAY_MS);
    const baseDue = state.dueAt ?? now + currentInterval * DAY_MS;
    const pushedDue = Math.max(baseDue, now + creditShiftMs);
    const extendedDue =
      baseDue > now
        ? Math.min(now + cap * DAY_MS, baseDue + creditShiftMs)
        : pushedDue;

    return {
      intervalDays: currentInterval,
      dueAt: Math.max(baseDue, extendedDue),
      fireCredit: +Math.max(-0.99, Math.min(0.99, credit)).toFixed(4),
      retired: false,
      surfacedForReview: false,
    };
  }

  // ---- Negative fractional downward decay ----------------------------------
  let credit = state.fireCredit + delta;
  const decayFrac = Math.min(0.9, Math.abs(delta));

  if (credit <= -1.0 + 1e-9) {
    // Accumulated downward decay crossed a full repetition threshold:
    // step the prerequisite's stability down 1 rung and surface it for a quick
    // verification review right away (un-retiring even a graduated foundation!).
    const stepped = stepDownLadder(currentInterval, ladder);
    const nextCredit = Math.min(0, Math.max(-0.99, +(credit + 1.0).toFixed(4)));
    return {
      intervalDays: stepped,
      dueAt: now,
      fireCredit: nextCredit,
      retired: false,
      surfacedForReview: true,
    };
  }

  // Sub-threshold downward decay: pull an existing future due date closer.
  // Retired foundations stay quiet until accumulated decay reaches -1.0.
  if (state.dueAt === null) {
    return {
      intervalDays: currentInterval,
      dueAt: null,
      fireCredit: +Math.max(-0.99, credit).toFixed(4),
      retired: true,
      surfacedForReview: false,
    };
  }

  const remaining = Math.max(0, state.dueAt - now);
  const pulledDue = now + Math.round(remaining * (1 - decayFrac));
  return {
    intervalDays: currentInterval,
    dueAt: Math.min(state.dueAt, pulledDue),
    fireCredit: +Math.max(-0.99, credit).toFixed(4),
    retired: false,
    surfacedForReview: false,
  };
}
