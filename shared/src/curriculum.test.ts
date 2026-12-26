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

  test("Phase 1 visual schemas parse art_plate hotspots, occlusion, and compare_mirror sims", async () => {
    const { ConceptCardVisualSchema, InteractiveSimVisualSchema, TopicSchema } = await import("./index.ts");
    const card = ConceptCardVisualSchema.parse({
      kind: "concept_card",
      badge: "Membranes",
      title: "Phospholipid Bilayer",
      imageUrl: "/diagrams/bio_cb_membrane_basics_plate.webp?v=12345678",
      thumbUrl: "/diagrams/bio_cb_membrane_basics_plate_sm.webp?v=12345678",
      diagramKey: "bio_cb_membrane_basics_plate",
      plateMode: "art_plate",
      diagramStatus: "ready",
      hotspots: [
        { id: "heads", label: "Hydrophilic Heads", shortDef: "Face watery fluid", box2d: [100, 200, 300, 800], anchor: [500, 200], confidence: 0.92 },
        { id: "tails", label: "Hydrophobic Tails", shortDef: "Oily core", box2d: [300, 200, 700, 800], anchor: [500, 500], confidence: 0.9 },
      ],
      occlusion: { targetHotspotIds: ["tails"], revealOnHint: true },
      zoomTrail: [{ topicId: "bio_cb_cell_basics", label: "Cell", scaleLevel: "cellular", hasPlate: true }],
    });
    expect(card.hotspots?.length).toBe(2);

    const sim = InteractiveSimVisualSchema.parse({
      kind: "interactive_sim",
      archetype: "compare_mirror",
      mode: "explore",
      title: "Prokaryote vs Eukaryote",
      params: { columns: [{ title: "Prokaryote", rows: [{ label: "Nucleus", value: "None" }] }] },
    });
    expect(sim.archetype).toBe("compare_mirror");

    const t = TopicSchema.parse({
      id: "bio_cb_test",
      name: "Test",
      kidLabel: "Test",
      domain: "Test",
      ageRange: [18, 99],
      description: "desc",
      evidence: ["ev"],
      assessmentPrompt: "ap",
      legacySkill: "add_within_20",
      gen: { kind: "concept", subgraphId: "cell_biology" },
      fluentMs: null,
      prereqs: [],
      helpPrereqs: [],
      tier: 0,
      scaleLevel: "molecular",
      zoomParentId: "bio_cb_cell_basics",
      visualPlan: {
        archetype: "anatomical_plate",
        plateMode: "art_plate",
        keyStructures: [
          { id: "s1", label: "Head", role: "Water loving", occludable: true },
          { id: "s2", label: "Tail", role: "Water fearing", occludable: true },
        ],
      },
    });
    expect(t.tier).toBe(0);
  });
});
