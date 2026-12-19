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
