// server/src/mastery.ts — the mastery rule. Accuracy is computed over a RECENT
// window (last ≤12 attempts) so a decayed skill demotes itself back into the
// frontier; fluency topics (fluentMs set) additionally require fast correct
// solves — automaticity, not just correctness.
export function median(xs: number[]): number {
  if (xs.length === 0) return Infinity;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export type TopicSignals = {
  lifetimeAttempts: number;
  /** Outcomes of the last ≤12 attempts. Empty ⇒ no attempt rows (legacy grant). */
  recentResults: boolean[];
  /** Lifetime correct/attempts — the fallback accuracy when recentResults is empty. */
  lifetimeRatio: number;
  recentSolveMs: number[];
  fluentMs: number | null;
  /** The speed gate needs at least this many solve times. Table topics pass only
   *  UNAIDED solves (no fact ladder) and set 4, so reading an answer off a visible
   *  neighbor fact can never earn mastery. */
  minFluentSolves?: number;
  /** Optional custom minimum lifetime attempts (default 8 for math). */
  minAttempts?: number;
  /** Optional custom minimum recent accuracy ratio 0..1 (default 0.85 for math). */
  minAccuracy?: number;
  /** Optional minimum unaided (assistLevel === 0) correct solves required. */
  minUnaidedSolves?: number;
  /** Count of unaided correct solves recorded for this topic. */
  unaidedCorrectCount?: number;
  /** Require at least 1 unaided transfer solve when the topic pool has transfer items. */
  requireTransferSolve?: boolean;
  /** Whether the topic's item pool contains any transfer items (contrast/perturbation/synthesis). */
  hasTransferItemInPool?: boolean;
  /** Count of unaided correct transfer solves recorded for this topic. */
  transferUnaidedCorrectCount?: number;
};

export function topicState(s: TopicSignals): "practicing" | "mastered" {
  const minAttempts = s.minAttempts ?? 8;
  const minAccuracy = s.minAccuracy ?? 0.85;
  if (s.lifetimeAttempts < minAttempts) return "practicing";
  const acc = s.recentResults.length
    ? s.recentResults.filter(Boolean).length / s.recentResults.length
    : s.lifetimeRatio;
  if (acc < minAccuracy) return "practicing";
  if (s.fluentMs !== null && median(s.recentSolveMs) > s.fluentMs) return "practicing";
  if (s.fluentMs !== null && s.recentSolveMs.length < (s.minFluentSolves ?? 0)) return "practicing";
  if (
    s.minUnaidedSolves !== undefined &&
    s.minUnaidedSolves > 0 &&
    s.unaidedCorrectCount !== undefined &&
    s.unaidedCorrectCount < s.minUnaidedSolves
  ) {
    return "practicing";
  }
  if (
    s.requireTransferSolve &&
    s.hasTransferItemInPool &&
    (s.transferUnaidedCorrectCount ?? 0) < 1
  ) {
    return "practicing";
  }
  return "mastered";
}
