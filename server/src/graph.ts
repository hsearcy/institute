// server/src/graph.ts — pure unlock/frontier computation over the curated graph.
import type { Topic } from "@institute/shared";

/** Transitive downward mastery: if a learner has already mastered a topic, every
 *  hard prerequisite beneath it counts as mastered too. This guarantees that
 *  adding new early-years foundations beneath existing skills never pulls an
 *  advanced learner backward or re-locks topics they already cleared. */
export function effectiveMastered(topics: Topic[], mastered: Set<string>): Set<string> {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const result = new Set(mastered);
  const stack = [...mastered];
  while (stack.length > 0) {
    const id = stack.pop()!;
    const topic = byId.get(id);
    if (!topic) continue;
    for (const prereq of topic.prereqs) {
      if (!result.has(prereq)) {
        result.add(prereq);
        stack.push(prereq);
      }
    }
  }
  return result;
}

/** Topics whose hard prereqs are ALL mastered (roots are always unlocked). */
export function unlockedTopics(topics: Topic[], mastered: Set<string>): Topic[] {
  const eff = effectiveMastered(topics, mastered);
  return topics.filter((t) => t.prereqs.every((p) => eff.has(p)));
}

/** Unlocked topics still being learned — where new problems come from. */
export function frontierTopics(topics: Topic[], mastered: Set<string>): Topic[] {
  const eff = effectiveMastered(topics, mastered);
  return unlockedTopics(topics, eff).filter((t) => !eff.has(t.id));
}

/** All topics that transitively depend on `topicId` via hard prerequisites.
 *  Used when a mastered prerequisite demotes so unverified placement-seeded
 *  descendants above it do not keep masking the demotion in effectiveMastered(). */
export function hardDescendants(topics: Topic[], topicId: string): string[] {
  const childrenByPrereq = new Map<string, string[]>();
  for (const t of topics) {
    for (const p of t.prereqs) {
      const list = childrenByPrereq.get(p);
      if (list) list.push(t.id);
      else childrenByPrereq.set(p, [t.id]);
    }
  }
  const seen = new Set<string>();
  const stack = [...(childrenByPrereq.get(topicId) ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (seen.has(id) || id === topicId) continue;
    seen.add(id);
    for (const child of childrenByPrereq.get(id) ?? []) {
      if (!seen.has(child)) stack.push(child);
    }
  }
  return [...seen];
}

export interface EncompassingPrereq {
  topicId: string;
  depth: number;
  weight: number;
}

/** Hard prerequisites encompassed beneath `topicId`, with exponential FIRe
 *  weights (`0.5^depth`, capped at `maxDepth = 3`). On diamond DAGs, each
 *  ancestor keeps its strongest (shallowest) weight and is never double-counted. */
export function encompassingPrereqs(
  topics: readonly Topic[],
  topicId: string,
  maxDepth = 3,
): EncompassingPrereq[] {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const root = byId.get(topicId);
  if (!root || maxDepth <= 0) return [];

  const bestDepth = new Map<string, number>();
  const queue: Array<{ id: string; depth: number }> = [];
  for (const p of root.prereqs) {
    if (p !== topicId && byId.has(p) && !bestDepth.has(p)) {
      bestDepth.set(p, 1);
      queue.push({ id: p, depth: 1 });
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++]!;
    if (cur.depth >= maxDepth) continue;
    const node = byId.get(cur.id);
    if (!node) continue;
    for (const p of node.prereqs) {
      if (p === topicId || !byId.has(p)) continue;
      const nextDepth = cur.depth + 1;
      const prev = bestDepth.get(p);
      if (prev === undefined || nextDepth < prev) {
        bestDepth.set(p, nextDepth);
        queue.push({ id: p, depth: nextDepth });
      }
    }
  }

  return [...bestDepth.entries()]
    .map(([id, depth]) => ({
      topicId: id,
      depth,
      weight: Math.pow(0.5, depth),
    }))
    .sort((a, b) => a.depth - b.depth || a.topicId.localeCompare(b.topicId));
}
