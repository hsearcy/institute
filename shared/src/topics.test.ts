// shared/src/topics.test.ts
import { describe, expect, test } from "bun:test";
import { TOPICS, topicById, TopicSchema } from "./topics.ts";

describe("curated topics", () => {
  test("loads and validates all topics", () => {
    expect(TOPICS.length).toBe(122);
    for (const t of TOPICS) expect(() => TopicSchema.parse(t)).not.toThrow();
  });
  test("every prereq id resolves", () => {
    for (const t of TOPICS) for (const p of t.prereqs) expect(topicById(p)).toBeDefined();
  });
  test("helpPrereqs resolve, exclude self, and are disjoint from hard prereqs", () => {
    for (const t of TOPICS) {
      for (const p of t.helpPrereqs) {
        expect(topicById(p)).toBeDefined();
        expect(p).not.toBe(t.id);
        expect(t.prereqs).not.toContain(p);
      }
    }
  });
  test("graph is acyclic", () => {
    const state = new Map<string, number>(); // 0 visiting, 1 done
    const visit = (id: string): void => {
      if (state.get(id) === 1) return;
      if (state.get(id) === 0) throw new Error(`cycle at ${id}`);
      state.set(id, 0);
      for (const p of topicById(id)!.prereqs) visit(p);
      state.set(id, 1);
    };
    for (const t of TOPICS) expect(() => visit(t.id)).not.toThrow();
  });
  test("has at least one root", () => {
    expect(TOPICS.some((t) => t.prereqs.length === 0)).toBe(true);
  });
});
