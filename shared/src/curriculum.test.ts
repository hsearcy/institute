import { describe, expect, test } from "bun:test";
import {
  BIOMEDICAL_SCIENCE_SUBGRAPHS,
  checkFreeTextLocal,
  normalizeRecallText,
  repairTopicDag,
  validateTopicDag,
  type Topic,
} from "./index.ts";

describe("curriculum shared helpers", () => {
  test("Biomedical Science macro blueprint is a valid 14-subgraph DAG", () => {
    expect(BIOMEDICAL_SCIENCE_SUBGRAPHS.length).toBe(14);
    const ids = new Set(BIOMEDICAL_SCIENCE_SUBGRAPHS.map((s) => s.id));
    expect(ids.has("cell_biology")).toBe(true);
    expect(ids.has("small_molecule_drugs")).toBe(true);
    for (const s of BIOMEDICAL_SCIENCE_SUBGRAPHS) {
      for (const p of s.prereqSubgraphIds) {
        expect(ids.has(p)).toBe(true);
        expect(p).not.toBe(s.id);
      }
    }
    // Topological check over subgraphs
    const asTopics: Topic[] = BIOMEDICAL_SCIENCE_SUBGRAPHS.map((s) => ({
      id: s.id,
      name: s.title,
      kidLabel: s.title,
      domain: "Biomedical Science",
      ageRange: [18, 99],
      description: s.description,
      evidence: ["Explain core concepts"],
      assessmentPrompt: "Can you explain this module?",
      legacySkill: "add_within_20",
      gen: { kind: "concept", subgraphId: s.id },
      fluentMs: null,
      prereqs: [...s.prereqSubgraphIds],
      helpPrereqs: [],
    }));
    const v = validateTopicDag(asTopics);
    expect(v.valid).toBe(true);
    expect(v.rootIds).toEqual(["chemistry", "biology"]);
  });

  test("normalizeRecallText and checkFreeTextLocal match aliases and fallback", () => {
    expect(normalizeRecallText("The ATP-Synthase!")).toBe("atp synthase");
    const input = {
      expectedAnswer: "ATP synthase",
      acceptedAnswers: ["F0F1 ATPase", "complex V"],
      fallbackCorrectValue: "atp_synthase",
    };
    expect(checkFreeTextLocal(input, "atp synthase")).toBe(true);
    expect(checkFreeTextLocal(input, "Complex V")).toBe(true);
    expect(checkFreeTextLocal(input, "mitochondria")).toBe(false);
    expect(checkFreeTextLocal(input, "atp_synthase", true)).toBe(true);
  });

  test("repairTopicDag removes cycles and dangling edges", () => {
    const base = (id: string, prereqs: string[]): Topic => ({
      id,
      name: id,
      kidLabel: id,
      domain: "Test",
      ageRange: [18, 99],
      description: "desc",
      evidence: ["ev"],
      assessmentPrompt: "ap",
      legacySkill: "add_within_20",
      gen: { kind: "concept" },
      fluentMs: null,
      prereqs,
      helpPrereqs: ["missing_soft", id],
    });
    const repaired = repairTopicDag([
      base("a", ["b", "ghost"]),
      base("b", ["a"]),
      base("c", ["b"]),
    ]);
    const v = validateTopicDag(repaired);
    expect(v.valid).toBe(true);
    expect(v.cycles).toEqual([]);
    expect(v.danglingPrereqs).toEqual([]);
    expect(v.rootIds.length).toBeGreaterThan(0);
  });
});
