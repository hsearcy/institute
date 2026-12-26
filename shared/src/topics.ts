// The curated skill graph (from the Marble Skill Taxonomy — see data/taxonomy/NOTICE).
// Topics are the units of mastery; prereqs gate unlocking; GenSpec tells the server
// how to synthesize problems for a topic.
import { z } from "zod";
import raw from "./topics.json";
import {
  BridgePrereqSchema,
  ScaleLevelSchema,
  TopicProvenanceSchema,
  TopicVisualPlanSchema,
} from "./visualTypes.ts";

export const GenSpecSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("add_sub"), max: z.number().int(), carry: z.boolean().optional() }),
  z.object({ kind: z.literal("missing_addend"), totalMax: z.number().int() }),
  z.object({ kind: z.literal("add3"), sumMax: z.number().int() }),
  z.object({ kind: z.literal("next_number"), max: z.number().int() }),
  z.object({
    kind: z.literal("skip"), steps: z.array(z.number().int()).min(1),
    /** Start from an arbitrary (non-multiple) number, e.g. 34, 44, 54. */
    offset: z.boolean().optional(),
    /** Sometimes count backwards. */
    back: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal("ten_more_less"), max: z.number().int(),
    /** Jump sizes (default [10]) — [10, 100] for the to-1000 topic. */
    steps: z.array(z.number().int()).min(1).optional(),
  }),
  z.object({ kind: z.literal("compose_tens"), tensMax: z.number().int() }),
  z.object({ kind: z.literal("add_sub_tens") }),
  z.object({ kind: z.literal("mul"), tables: z.array(z.number().int()).min(1), maxFactor: z.number().int().optional() }),
  z.object({ kind: z.literal("mul_div"), tables: z.array(z.number().int()).min(1), maxFactor: z.number().int().optional() }),
  z.object({ kind: z.literal("div"), divisors: z.array(z.number().int()).min(1), quotientMax: z.number().int() }),
  // ---- expansion batch (2026-07-10) ----
  z.object({ kind: z.literal("two_digit_ones") }),          // 34 + 5 / 62 − 4
  z.object({ kind: z.literal("add_within_100") }),          // 2-digit + 1-digit or + tens
  z.object({ kind: z.literal("add_2d2d") }),                // 34 + 25 / 71 − 24
  z.object({ kind: z.literal("missing_any"), max: z.number().int() }), // ? in any slot of a±b=c
  z.object({ kind: z.literal("compare_pick"), max: z.number().int() }), // type the bigger/smaller
  z.object({ kind: z.literal("compose_hundreds") }),        // 3 hundreds 4 tens 2 ones
  z.object({ kind: z.literal("coins") }),                   // coin values → total cents
  z.object({ kind: z.literal("money_sum") }),               // make an amount / how many more ¢
  z.object({ kind: z.literal("round_to"), bases: z.array(z.number().int()).min(1) }),
  z.object({ kind: z.literal("odd_pick") }),                // type the odd/even one
  // ---- expansion batch (2026-09-08): 11 kinds for the post-30-mastered frontier ----
  z.object({ kind: z.literal("estimate_sum") }),            // About 48 + 31? (round to tens, add)
  z.object({ kind: z.literal("add_sub_3d"), op: z.enum(["add", "sub"]) }), // 234 + 45 / 671 − 38
  z.object({ kind: z.literal("missing_factor"), maxFactor: z.number().int() }), // 3 × ? = 24
  z.object({ kind: z.literal("mul_2d1d") }),                // 23 × 4
  z.object({ kind: z.literal("div_rem"), maxDivisor: z.number().int() }), // 23 ÷ 4, leftover?
  z.object({ kind: z.literal("frac_of"), dens: z.array(z.number().int()).min(1), nonUnit: z.boolean().optional() }), // 1/4 of 20 or 3/4 of 20
  z.object({ kind: z.literal("double_half"), max: z.number().int() }), // Double 34 / Half of 60
  z.object({ kind: z.literal("change_from") }),             // Pay 100¢ for 65¢, change?
  z.object({ kind: z.literal("time_minutes") }),            // Minutes in 2 hours? / 3:15 to 3:50
  z.object({ kind: z.literal("perimeter_rect") }),          // Rectangle 6 by 4, perimeter?
  z.object({ kind: z.literal("area_tiles") }),              // 6 rows of 4 tiles, total?
  // ---- per-table topics (2026-10-07): one times table each, with a fact ladder ----
  z.object({ kind: z.literal("table"), table: z.number().int() }), // 8 × 7, factor 2..12
  // ---- Wave 1: Early-years visual foundations (ages 3–6) ----
  z.object({ kind: z.literal("subitise"), max: z.number().int().min(3).max(10) }),
  z.object({ kind: z.literal("count_objects"), min: z.number().int().min(1), max: z.number().int().max(25) }),
  z.object({ kind: z.literal("compare_groups"), max: z.number().int().max(15) }),
  z.object({ kind: z.literal("one_more"), max: z.number().int().max(20) }),
  z.object({ kind: z.literal("parts_of_ten"), max: z.number().int().max(10) }),
  z.object({ kind: z.literal("visual_add_sub"), op: z.enum(["add", "sub"]), max: z.number().int().max(12) }),
  z.object({ kind: z.literal("order_pick"), max: z.number().int().max(1000) }),
  z.object({ kind: z.literal("teen_compose") }),
  z.object({ kind: z.literal("make_ten_blocks"), mode: z.enum(["tens", "hundreds"]) }),
  z.object({ kind: z.literal("half_visual") }),
  // ---- Wave 2: Upper-elementary expansion (ages 7–11, beyond 0..999) ----
  z.object({ kind: z.literal("group_count"), steps: z.array(z.number().int()).min(1) }),
  z.object({ kind: z.literal("rename_tens") }),
  z.object({ kind: z.literal("mental_3d") }),
  z.object({ kind: z.literal("add4_2d") }),
  z.object({ kind: z.literal("add_sub_4d") }),
  z.object({ kind: z.literal("thousand_more_less") }),
  z.object({ kind: z.literal("round_large") }),
  z.object({ kind: z.literal("negative_step") }),
  z.object({ kind: z.literal("array_mul") }),
  z.object({ kind: z.literal("mental_mul_div") }),
  z.object({ kind: z.literal("mul_3d1d") }),
  z.object({ kind: z.literal("mul_2d2d") }),
  z.object({ kind: z.literal("short_div") }),
  z.object({ kind: z.literal("factor_pair") }),
  z.object({ kind: z.literal("square_cube") }),
  z.object({ kind: z.literal("halves_quarters_eighths") }),
  z.object({ kind: z.literal("compare_fractions") }),
  z.object({ kind: z.literal("frac_add_sub") }),
  z.object({ kind: z.literal("equiv_fraction") }),
  z.object({ kind: z.literal("decimal_equiv"), mode: z.enum(["tenths_hundredths", "quarters"]) }),
  z.object({ kind: z.literal("round_decimal") }),
  z.object({ kind: z.literal("div_by_10_100") }),
  z.object({ kind: z.literal("word_problem"), tier: z.enum(["add_20", "two_step_100", "mul_div"]) }),
  z.object({ kind: z.literal("unit_convert") }),
  z.object({ kind: z.literal("polygon_perimeter") }),
  z.object({ kind: z.literal("compound_area") }),
  z.object({ kind: z.literal("number_pattern") }),
  // ---- Wave 3: Visual-first domains (Clocks, Geometry, Data, Probability) ----
  z.object({ kind: z.literal("clock_read"), precision: z.enum(["half", "five", "minute", "roman"]) }),
  z.object({ kind: z.literal("elapsed_clock") }),
  z.object({ kind: z.literal("shape_pattern") }),
  z.object({ kind: z.literal("shape_name") }),
  z.object({ kind: z.literal("shape_sides") }),
  z.object({ kind: z.literal("solid_props") }),
  z.object({ kind: z.literal("angle_type") }),
  z.object({ kind: z.literal("coord_read") }),
  z.object({ kind: z.literal("chart_read"), chartType: z.enum(["pictogram", "bar", "scaled_bar"]) }),
  z.object({ kind: z.literal("stat_measure"), stat: z.enum(["mode", "median"]) }),
  z.object({ kind: z.literal("chance_word") }),
  // ---- Custom Knowledge Graph conceptual topics ----
  z.object({ kind: z.literal("concept"), subgraphId: z.string().optional() }),
]);
export type GenSpec = z.infer<typeof GenSpecSchema>;

export const TopicSchema = z.object({
  id: z.string(),
  name: z.string(),
  kidLabel: z.string(),
  domain: z.string(),
  ageRange: z.tuple([z.number(), z.number()]),
  description: z.string(),
  evidence: z.array(z.string()),
  assessmentPrompt: z.string(),
  legacySkill: z.string(),
  gen: GenSpecSchema,
  fluentMs: z.number().int().nullable(),
  prereqs: z.array(z.string()),
  /** Soft-edge remediation targets: NOT unlock gates — where the tutor steps
   *  down to when the child keeps missing this topic. */
  helpPrereqs: z.array(z.string()),
  /** Optional subgraph id for hierarchical macro-curricula (e.g. "cell_biology"). */
  subgraphId: z.string().optional(),
  /** Optional concept anchors / mechanisms used for question generation & grading. */
  keyConcepts: z.array(z.string()).optional(),
  /** Optional common misconceptions used to craft sharp distractors and feedback. */
  misconceptions: z.array(z.string()).optional(),
  /** Curriculum ramp tier: 0=foundation intuition, 1=core structures, 2=mechanistic, 3=integration/clinical. */
  tier: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).optional(),
  /** Spatial scale level for persistent mental map breadcrumbs. */
  scaleLevel: ScaleLevelSchema.optional(),
  /** Parent topic id one scale level up (for clickable Spatial Zoom Breadcrumbs). */
  zoomParentId: z.string().optional(),
  zoomRegion: z.string().max(80).optional(),
  zoomLabel: z.string().max(60).optional(),
  /** Visual-first plan guiding Field Atlas plate generation, grounding, occlusion, and sims. */
  visualPlan: TopicVisualPlanSchema.optional(),
  /** Cross-subgraph prerequisite bridges kept separate from intra-subgraph prereqs. */
  bridgePrereqs: z.array(BridgePrereqSchema).optional(),
  /** Source citations linking this node back to textbooks, notes, or URLs. */
  provenance: z.array(TopicProvenanceSchema).optional(),
});
export type Topic = z.infer<typeof TopicSchema>;

export const TOPICS: Topic[] = z.object({ topics: z.array(TopicSchema) }).parse(raw).topics;
const BY_ID = new Map(TOPICS.map((t) => [t.id, t]));
export const topicById = (id: string): Topic | undefined => BY_ID.get(id);
