// shared/src/visualTypes.ts — Shared visual-first schemas used across TopicSchema,
// ProblemVisualSchema, ConceptCardVisualSchema, and InteractiveSimVisualSchema.
import { z } from "zod";

export const ScaleLevelSchema = z.enum([
  "atomic",
  "molecular",
  "macromolecular",
  "organelle",
  "cellular",
  "tissue",
  "organ",
  "system",
  "organism",
]);
export type ScaleLevel = z.infer<typeof ScaleLevelSchema>;

export const VisualArchetypeSchema = z.enum([
  "anatomical_plate",
  "pathway_flow",
  "contrast_pair",
  "cycle_loop",
  "gradient_transport",
  "dose_kinetics_curve",
]);
export type VisualArchetype = z.infer<typeof VisualArchetypeSchema>;

export const PlateModeSchema = z.enum([
  "art_plate",
  "triptych_plate",
  "audited_plate",
]);
export type PlateMode = z.infer<typeof PlateModeSchema>;

export const VisualKeyStructureSchema = z.object({
  id: z.string().min(1).max(60),
  label: z.string().min(1).max(80),
  role: z.string().min(1).max(200),
  occludable: z.boolean().default(true),
  visualCue: z.string().max(160).optional(),
  regionHint: z.string().max(80).optional(),
});
export type VisualKeyStructure = z.infer<typeof VisualKeyStructureSchema>;

export const VisualHotspotSchema = z.object({
  id: z.string().min(1).max(60),
  label: z.string().min(1).max(80),
  shortDef: z.string().min(1).max(220),
  /** Normalized 0..1000 Gemini Vision box: [ymin, xmin, ymax, xmax]. */
  box2d: z.tuple([
    z.number().min(0).max(1000),
    z.number().min(0).max(1000),
    z.number().min(0).max(1000),
    z.number().min(0).max(1000),
  ]),
  /** Normalized 0..1000 point clamped inside box2d: [x, y]. */
  anchor: z.tuple([
    z.number().min(0).max(1000),
    z.number().min(0).max(1000),
  ]),
  side: z.enum(["left", "right"]).optional(),
  confidence: z.number().min(0).max(1).default(0.8),
  occludable: z.boolean().default(true),
});
export type VisualHotspot = z.infer<typeof VisualHotspotSchema>;

export const DiagramOcclusionSchema = z.object({
  targetHotspotIds: z.array(z.string()).optional(),
  knockoutHotspotIds: z.array(z.string()).optional(),
  revealOnHint: z.boolean().optional(),
  compactBattleLabels: z.number().int().min(0).max(6).optional(),
});
export type DiagramOcclusion = z.infer<typeof DiagramOcclusionSchema>;

export const ZoomCrumbSchema = z.object({
  topicId: z.string().min(1),
  label: z.string().min(1).max(60),
  scaleLevel: ScaleLevelSchema.optional(),
  hasPlate: z.boolean().optional(),
});
export type ZoomCrumb = z.infer<typeof ZoomCrumbSchema>;

export const CompareMirrorColumnSchema = z.object({
  title: z.string().min(1).max(60),
  badge: z.string().max(40).optional(),
  accent: z.enum(["teal", "amber", "coral", "indigo", "emerald"]).optional(),
  rows: z.array(z.object({
    label: z.string().min(1).max(50),
    value: z.string().min(1).max(140),
    highlight: z.boolean().optional(),
  })).min(1).max(6),
});
export type CompareMirrorColumn = z.infer<typeof CompareMirrorColumnSchema>;

export const InteractiveSimArchetypeSchema = z.enum([
  "compare_mirror",
  "pathway_cascade",
  "membrane_transport",
  "sequence_stepper",
  "curve_response",
  "cycle_wheel",
]);
export type InteractiveSimArchetype = z.infer<typeof InteractiveSimArchetypeSchema>;

export const InteractiveSimVisualSchema = z.object({
  kind: z.literal("interactive_sim"),
  archetype: InteractiveSimArchetypeSchema,
  mode: z.enum(["explore", "perturb_predict", "target_tune"]).default("explore"),
  badge: z.string().max(60).optional(),
  title: z.string().min(1).max(120),
  subtitle: z.string().max(220).optional(),
  /** Archetype-specific JSON parameters (e.g. `{ columns: CompareMirrorColumn[] }` for compare_mirror). */
  params: z.record(z.string(), z.unknown()),
});
export type InteractiveSimVisual = z.infer<typeof InteractiveSimVisualSchema>;

export const TopicVisualPlanSchema = z.object({
  archetype: VisualArchetypeSchema,
  plateMode: PlateModeSchema.default("art_plate"),
  keyStructures: z.array(VisualKeyStructureSchema).min(2).max(6),
  mentalModelHook: z.string().max(240).optional(),
  sceneBrief: z.string().max(600).optional(),
  simSpec: InteractiveSimVisualSchema.optional(),
});
export type TopicVisualPlan = z.infer<typeof TopicVisualPlanSchema>;

export const BridgePrereqSchema = z.object({
  subgraphId: z.string().min(1).max(80),
  topicId: z.string().max(80).optional(),
  conceptTag: z.string().min(1).max(100),
  primerSummary: z.string().min(1).max(260),
});
export type BridgePrereq = z.infer<typeof BridgePrereqSchema>;

export const TopicProvenanceSchema = z.object({
  sourceId: z.string().min(1).max(100),
  location: z.string().max(120).optional(),
  figureRef: z.string().max(120).optional(),
});
export type TopicProvenance = z.infer<typeof TopicProvenanceSchema>;

export const ItemKindSchema = z.enum([
  "occlusion",
  "contrast",
  "perturbation",
  "synthesis",
  "recall",
]);
export type ItemKind = z.infer<typeof ItemKindSchema>;
