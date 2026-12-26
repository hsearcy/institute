// shared/src/curriculum.ts — Hierarchical knowledge graph (macro-curriculum +
// composable subgraphs), free-text recall grading, and Biomedical Science blueprint.
import { z } from "zod";
import { TopicSchema, type Topic } from "./topics.ts";
import {
  DiagramOcclusionSchema,
  InteractiveSimVisualSchema,
  ItemKindSchema,
  PlateModeSchema,
  VisualHotspotSchema,
  ZoomCrumbSchema,
} from "./visualTypes.ts";
export * from "./visualTypes.ts";

export const MATH_CURRICULUM_ID = "math";
export const BIOMEDICAL_CURRICULUM_ID = "biomedical_science";

export const SubgraphStatusSchema = z.enum(["planned", "generating", "ready"]);
export type SubgraphStatus = z.infer<typeof SubgraphStatusSchema>;

export const CurriculumSourceSchema = z.object({
  id: z.string().max(100).optional(),
  type: z.enum(["text", "url", "file", "web_research", "pdf", "obsidian_vault", "transcript"]),
  label: z.string().min(1).max(160),
  uri: z.string().max(600).optional(),
  content: z.string().max(40_000).optional(),
  addedAt: z.number().int().optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type CurriculumSource = z.infer<typeof CurriculumSourceSchema>;

export const MasteryRulesSchema = z.object({
  minAttempts: z.number().int().min(2).max(20).default(5),
  minAccuracy: z.number().min(0.5).max(1).default(0.85),
  reviewLadderDays: z.array(z.number().int().positive()).min(1).default([1, 3, 7, 14, 30, 60]),
  /** Minimum unaided (assistLevel === 0) correct solves required to master an adult topic. */
  minUnaidedSolves: z.number().int().min(0).max(12).optional(),
  /** Require at least 1 unaided transfer/perturbation/contrast/synthesis solve when available. */
  requireTransferSolve: z.boolean().optional(),
});
export type MasteryRules = z.infer<typeof MasteryRulesSchema>;

export const DEFAULT_MATH_MASTERY_RULES: MasteryRules = {
  minAttempts: 8,
  minAccuracy: 0.85,
  reviewLadderDays: [1, 2, 3, 5, 8, 13],
};

export const DEFAULT_ADULT_MASTERY_RULES: MasteryRules = {
  minAttempts: 5,
  minAccuracy: 0.85,
  reviewLadderDays: [1, 3, 7, 14, 30, 60],
  minUnaidedSolves: 3,
  requireTransferSolve: true,
};

export const CurriculumSubgraphSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  description: z.string().max(600).default(""),
  prereqSubgraphIds: z.array(z.string()).default([]),
  status: SubgraphStatusSchema.default("planned"),
  topicCount: z.number().int().min(0).default(0),
  tier: z.number().int().min(0).optional(),
  sources: z.array(CurriculumSourceSchema).default([]),
  generatedAt: z.number().int().nullable().default(null),
});
export type CurriculumSubgraph = z.infer<typeof CurriculumSubgraphSchema>;

export const CurriculumGraphSummarySchema = z.object({
  graphId: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  subject: z.string().min(1).max(120),
  description: z.string().max(800).default(""),
  audience: z.enum(["kid", "adult"]).default("adult"),
  builtIn: z.boolean().default(false),
  topicCount: z.number().int().min(0),
  readySubgraphs: z.number().int().min(0),
  totalSubgraphs: z.number().int().min(0),
  masteryRules: MasteryRulesSchema,
  createdAt: z.number().int(),
});
export type CurriculumGraphSummary = z.infer<typeof CurriculumGraphSummarySchema>;

export const CurriculumGraphDetailSchema = CurriculumGraphSummarySchema.extend({
  subgraphs: z.array(CurriculumSubgraphSchema),
  topics: z.array(TopicSchema),
  sources: z.array(CurriculumSourceSchema).default([]),
});
export type CurriculumGraphDetail = z.infer<typeof CurriculumGraphDetailSchema>;

export const ConceptCardVisualSchema = z.object({
  kind: z.literal("concept_card"),
  badge: z.string().max(60).optional(),
  title: z.string().min(1).max(120),
  /** Cached Field Atlas scientific diagram URL (full <=1280px WebP/JPEG with ?v= hash). */
  imageUrl: z.string().max(400).optional(),
  /** Compact battle thumbnail URL (<=560px _sm.webp). */
  thumbUrl: z.string().max(400).optional(),
  /** Topic diagram cache key used for polling /diagrams/:key/status and Regenerate Plate. */
  diagramKey: z.string().max(120).optional(),
  topicId: z.string().max(100).optional(),
  plateMode: PlateModeSchema.optional(),
  diagramStatus: z.enum(["ready", "generating", "fallback"]).optional(),
  imageAlt: z.string().max(200).optional(),
  imageCaption: z.string().max(240).optional(),
  /** Vision-grounded anatomical hotspots for interactive perimeter rails & battle pins. */
  hotspots: z.array(VisualHotspotSchema).max(8).optional(),
  /** Battle occlusion (?) and perturbation knockout (X) targets on the plate. */
  occlusion: DiagramOcclusionSchema.optional(),
  /** Clickable spatial zoom trail (Macro -> Cell -> Organelle -> Molecule). */
  zoomTrail: z.array(ZoomCrumbSchema).max(6).optional(),
  provenanceLabel: z.string().max(180).optional(),
  steps: z.array(z.string().min(1).max(140)).min(2).max(7).optional(),
  facts: z.array(z.object({
    label: z.string().min(1).max(50),
    value: z.string().min(1).max(160),
  })).min(1).max(5).optional(),
  note: z.string().max(240).optional(),
});
export type ConceptCardVisual = z.infer<typeof ConceptCardVisualSchema>;

export const CurriculumChoiceOptionSchema = z.object({
  value: z.string(),
  label: z.string(),
  sublabel: z.string().optional(),
  icon: z.string().optional(),
  iconOnly: z.boolean().optional(),
});

export const FreeTextInputSchema = z.object({
  kind: z.literal("free_text"),
  /** Canonical model answer shown on reveal or walkthrough. */
  expectedAnswer: z.string().min(1).max(240),
  /** Fast local-match aliases (case/punctuation-normalized). */
  acceptedAnswers: z.array(z.string().min(1).max(160)).default([]),
  /** Concise rubric used by /tutor/grade for semantic evaluation. */
  rubric: z.string().min(1).max(500),
  /** Input placeholder text. */
  placeholder: z.string().max(100).optional(),
  /** 4-option fallback scaffold unlocked automatically after 2 misses. */
  fallbackOptions: z.array(CurriculumChoiceOptionSchema).min(2).max(6),
  fallbackCorrectValue: z.string().min(1),
});
export type FreeTextInput = z.infer<typeof FreeTextInputSchema>;

export const CurriculumItemSeedSchema = z.object({
  topicId: z.string().min(1),
  difficulty: z.number().min(0).max(1).default(0.5),
  itemKind: ItemKindSchema.default("recall"),
  occlusionTargetIds: z.array(z.string()).optional(),
  knockoutTargetIds: z.array(z.string()).optional(),
  prompt: z.string().min(1).max(400),
  spoken: z.string().min(1).max(480),
  hint: z.string().min(1).max(360),
  answerText: z.string().max(160).optional(),
  visual: z.union([ConceptCardVisualSchema, InteractiveSimVisualSchema]).optional(),
  helpVisual: z.union([ConceptCardVisualSchema, InteractiveSimVisualSchema]).optional(),
  input: FreeTextInputSchema,
});
export type CurriculumItemSeed = z.infer<typeof CurriculumItemSeedSchema>;

export const DiagramStatusResponseSchema = z.object({
  diagramKey: z.string(),
  status: z.enum(["ready", "generating", "missing", "failed"]),
  imageUrl: z.string().nullable().default(null),
  thumbUrl: z.string().nullable().default(null),
  plateMode: PlateModeSchema.optional(),
  hotspots: z.array(VisualHotspotSchema).default([]),
  version: z.string().optional(),
  accuracyScore: z.number().min(0).max(5).optional(),
});
export type DiagramStatusResponse = z.infer<typeof DiagramStatusResponseSchema>;

export const CurriculumPackFileSchema = z.object({
  graphId: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  subject: z.string().min(1).max(120),
  description: z.string().max(800).default(""),
  audience: z.enum(["kid", "adult"]).default("adult"),
  masteryRules: MasteryRulesSchema.default(DEFAULT_ADULT_MASTERY_RULES),
  sources: z.array(CurriculumSourceSchema).default([]),
  subgraphs: z.array(CurriculumSubgraphSchema).default([]),
  topics: z.array(TopicSchema).default([]),
  items: z.array(CurriculumItemSeedSchema).default([]),
});
export type CurriculumPackFile = z.infer<typeof CurriculumPackFileSchema>;

// ---- API request/response contracts ----------------------------------------

export const GradeConceptRequestSchema = z.object({
  profileId: z.string().min(1),
  problemId: z.string().min(1),
  topicId: z.string().optional(),
  prompt: z.string().min(1).max(400),
  userAnswer: z.string().min(1).max(600),
  expectedAnswer: z.string().min(1).max(240),
  acceptedAnswers: z.array(z.string()).default([]),
  rubric: z.string().min(1).max(500),
  attemptNumber: z.number().int().min(1).max(5).default(1),
});
export type GradeConceptRequest = z.infer<typeof GradeConceptRequestSchema>;

export const GradeConceptResponseSchema = z.object({
  correct: z.boolean(),
  partial: z.boolean().default(false),
  feedback: z.string().min(1).max(360),
  matchedLocal: z.boolean().default(false),
});
export type GradeConceptResponse = z.infer<typeof GradeConceptResponseSchema>;

export const GenerateGraphRequestSchema = z.object({
  title: z.string().min(2).max(120),
  subject: z.string().min(2).max(120),
  goal: z.string().max(600).default(""),
  depth: z.enum(["intro", "undergrad", "advanced"]).default("undergrad"),
  webResearch: z.boolean().default(true),
  targetNodeCount: z.number().int().min(10).max(80).default(36),
  sources: z.array(CurriculumSourceSchema).default([]),
  subgraphs: z.array(z.object({
    id: z.string().min(1).max(80),
    title: z.string().min(1).max(120),
    description: z.string().max(400).optional(),
    prereqSubgraphIds: z.array(z.string()).default([]),
  })).optional(),
  initialSubgraphId: z.string().optional(),
});
export type GenerateGraphRequest = z.infer<typeof GenerateGraphRequestSchema>;

export const GenerateSubgraphRequestSchema = z.object({
  sources: z.array(CurriculumSourceSchema).default([]),
  webResearch: z.boolean().default(true),
  depth: z.enum(["intro", "undergrad", "advanced"]).default("undergrad"),
  targetNodeCount: z.number().int().min(8).max(60).default(24),
  goal: z.string().max(600).optional(),
});
export type GenerateSubgraphRequest = z.infer<typeof GenerateSubgraphRequestSchema>;

export const ExpandNodeRequestSchema = z.object({
  focus: z.string().max(300).optional(),
  webResearch: z.boolean().default(false),
  sources: z.array(CurriculumSourceSchema).default([]),
  count: z.number().int().min(2).max(6).default(3),
});
export type ExpandNodeRequest = z.infer<typeof ExpandNodeRequestSchema>;

// ---- Fast local free-text normalizer & matcher -----------------------------

export function normalizeRecallText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['"`]/g, "")
    .replace(/[^a-z0-9+/\s-]/g, " ")
    .replace(/[-]+/g, " ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Fast deterministic local check for exact or alias recall answers before
 *  spending an LLM grading call. Returns true only on clear high-confidence hits. */
export function checkFreeTextLocal(
  input: Pick<FreeTextInput, "expectedAnswer" | "acceptedAnswers" | "fallbackCorrectValue">,
  rawAnswer: string,
  viaFallbackChoice = false,
): boolean {
  if (viaFallbackChoice) {
    return rawAnswer.trim().toLowerCase() === input.fallbackCorrectValue.trim().toLowerCase();
  }
  const norm = normalizeRecallText(rawAnswer);
  if (!norm) return false;
  const targets = [input.expectedAnswer, ...(input.acceptedAnswers ?? [])]
    .map(normalizeRecallText)
    .filter(Boolean);
  for (const t of targets) {
    if (norm === t) return true;
  }
  return false;
}

// ---- DAG validation & repair -----------------------------------------------

export interface DagValidationResult {
  valid: boolean;
  cycles: string[][];
  danglingPrereqs: { topicId: string; missingId: string }[];
  rootIds: string[];
}

export function validateTopicDag(topics: readonly Topic[]): DagValidationResult {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const danglingPrereqs: { topicId: string; missingId: string }[] = [];
  for (const t of topics) {
    for (const p of t.prereqs) {
      if (!byId.has(p)) danglingPrereqs.push({ topicId: t.id, missingId: p });
    }
  }
  const color = new Map<string, number>(); // 0 unvisited, 1 visiting, 2 done
  const stack: string[] = [];
  const cycles: string[][] = [];
  const visit = (id: string): void => {
    color.set(id, 1);
    stack.push(id);
    const t = byId.get(id);
    if (t) {
      for (const p of t.prereqs) {
        if (!byId.has(p)) continue;
        const c = color.get(p) ?? 0;
        if (c === 1) {
          const idx = stack.indexOf(p);
          cycles.push([...stack.slice(idx), p]);
        } else if (c === 0) {
          visit(p);
        }
      }
    }
    stack.pop();
    color.set(id, 2);
  };
  for (const t of topics) {
    if ((color.get(t.id) ?? 0) === 0) visit(t.id);
  }
  const rootIds = topics.filter((t) => t.prereqs.filter((p) => byId.has(p)).length === 0).map((t) => t.id);
  return {
    valid: cycles.length === 0 && danglingPrereqs.length === 0 && rootIds.length > 0,
    cycles,
    danglingPrereqs,
    rootIds,
  };
}

/** Strips dangling prereqs, self-edges, duplicate edges, and breaks any back-edges
 *  so an LLM-authored graph is guaranteed acyclic and startable. */
export function repairTopicDag(topics: readonly Topic[]): Topic[] {
  const validIds = new Set(topics.map((t) => t.id));
  const cleaned: Topic[] = topics.map((t) => {
    const prereqs = [...new Set(t.prereqs.filter((p) => p !== t.id && validIds.has(p)))];
    const prereqSet = new Set(prereqs);
    const helpPrereqs = [...new Set((t.helpPrereqs ?? []).filter((p) => p !== t.id && validIds.has(p) && !prereqSet.has(p)))];
    return { ...t, prereqs, helpPrereqs };
  });

  // Break cycles via DFS back-edge removal.
  const byId = new Map(cleaned.map((t) => [t.id, t]));
  const state = new Map<string, number>(); // 0 unvisited, 1 active, 2 done
  const dfs = (id: string): void => {
    state.set(id, 1);
    const t = byId.get(id)!;
    const kept: string[] = [];
    for (const p of t.prereqs) {
      const st = state.get(p) ?? 0;
      if (st === 1) continue; // back-edge creates cycle; drop it
      kept.push(p);
      if (st === 0) dfs(p);
    }
    t.prereqs = kept;
    state.set(id, 2);
  };
  for (const t of cleaned) {
    if ((state.get(t.id) ?? 0) === 0) dfs(t.id);
  }

  // Guarantee at least one root node.
  if (cleaned.length > 0 && !cleaned.some((t) => t.prereqs.length === 0)) {
    cleaned[0] = { ...cleaned[0]!, prereqs: [] };
  }
  return cleaned;
}

// ---- Biomedical Science Macro-Curriculum Blueprint -------------------------
// Mirrors the user's 14-subgraph Biomedical Science progression tree:
//   Chemistry -> Biochemistry --------\
//                                      +-> Molecular Biology -> Human Physiology
//   Biology   -> Cell Biology --------/                               |
//                                                  +------------------+------------------+
//                                                  |                  |                  |
//                                              Immunology      Endocrinology     Gastroenterology
//                                                  |                  |                  |
//                                                  +------------------+------------------+
//                                                                     |
//                                                             Pathophysiology
//                                                                     |
//                                                              Pharmacology
//                                                                     |
//                                                  +------------------+------------------+
//                                                  |                  |                  |
//                                              Biologics      Peptide Therapies  Small Molecule Drugs

export const BIOMEDICAL_SCIENCE_SUBGRAPHS: readonly Omit<CurriculumSubgraph, "status" | "topicCount" | "sources" | "generatedAt">[] = [
  {
    id: "chemistry",
    title: "Chemistry",
    description: "Atomic structure, bonding, acid-base equilibria, thermodynamics, and organic functional groups powering living systems.",
    prereqSubgraphIds: [],
    tier: 0,
  },
  {
    id: "biology",
    title: "Biology",
    description: "Foundational life principles: evolution, macromolecules, cellular unity, genetics, and homeostasis.",
    prereqSubgraphIds: [],
    tier: 0,
  },
  {
    id: "biochemistry",
    title: "Biochemistry",
    description: "Protein folding, enzyme kinetics, metabolic pathways, lipid chemistry, and nucleic acid biochemistry.",
    prereqSubgraphIds: ["chemistry"],
    tier: 1,
  },
  {
    id: "cell_biology",
    title: "Cell Biology",
    description: "Membranes and transport, organelles and vesicular trafficking, bioenergetics, cytoskeleton, signaling, and cell cycle.",
    prereqSubgraphIds: ["biology"],
    tier: 1,
  },
  {
    id: "molecular_biology",
    title: "Molecular Biology",
    description: "DNA replication and repair, chromatin regulation, transcription, RNA processing, translation, and gene circuits.",
    prereqSubgraphIds: ["biochemistry", "cell_biology"],
    tier: 2,
  },
  {
    id: "human_physiology",
    title: "Human Physiology",
    description: "Integrated organ system mechanics: excitable membranes, cardiovascular, respiratory, renal, and homeostatic control.",
    prereqSubgraphIds: ["molecular_biology"],
    tier: 3,
  },
  {
    id: "immunology",
    title: "Immunology",
    description: "Innate sensors, complement, antigen presentation, T and B cell maturation, cytokines, and mucosal immunity.",
    prereqSubgraphIds: ["human_physiology"],
    tier: 4,
  },
  {
    id: "endocrinology",
    title: "Endocrinology",
    description: "Hypothalamic-pituitary axes, nuclear and GPCR hormone signaling, metabolic hormones, and feedback loops.",
    prereqSubgraphIds: ["human_physiology"],
    tier: 4,
  },
  {
    id: "gastroenterology",
    title: "Gastroenterology",
    description: "GI motility, mucosal barrier, digestive secretion, enterohepatic circulation, microbiome, and nutrient absorption.",
    prereqSubgraphIds: ["human_physiology"],
    tier: 4,
  },
  {
    id: "pathophysiology",
    title: "Pathophysiology",
    description: "Mechanisms of disease: inflammation, autoimmunity, metabolic dysregulation, neoplasia, and organ failure.",
    prereqSubgraphIds: ["immunology", "endocrinology", "gastroenterology"],
    tier: 5,
  },
  {
    id: "pharmacology",
    title: "Pharmacology",
    description: "Pharmacokinetics (ADME), pharmacodynamics, receptor occupancy, dose-response curves, and therapeutic index.",
    prereqSubgraphIds: ["pathophysiology"],
    tier: 6,
  },
  {
    id: "biologics",
    title: "Biologics",
    description: "Monoclonal antibodies, Fc engineering, ADCs, bispecifics, cell/gene therapies, and immunogenicity.",
    prereqSubgraphIds: ["pharmacology"],
    tier: 7,
  },
  {
    id: "peptide_therapies",
    title: "Peptide Therapies",
    description: "Incretin mimetics, cyclic peptides, half-life extension, proteolytic stability, and receptor bias.",
    prereqSubgraphIds: ["pharmacology"],
    tier: 7,
  },
  {
    id: "small_molecule_drugs",
    title: "Small Molecule Drugs",
    description: "Medicinal chemistry, Lipinski properties, covalent and allosteric inhibitors, CYP metabolism, and PROTACs.",
    prereqSubgraphIds: ["pharmacology"],
    tier: 7,
  },
] as const;
