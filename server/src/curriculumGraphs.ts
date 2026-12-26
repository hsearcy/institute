// server/src/curriculumGraphs.ts — SQLite persistence, pack hydration, and
// query helpers for hierarchical Custom Knowledge Graphs (macro-curricula +
// composable subgraphs) alongside the built-in Wildreach Math graph.
import type { Database } from "bun:sqlite";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BIOMEDICAL_CURRICULUM_ID,
  BIOMEDICAL_SCIENCE_SUBGRAPHS,
  CurriculumGraphDetailSchema,
  CurriculumItemSeedSchema,
  CurriculumPackFileSchema,
  CurriculumSubgraphSchema,
  DEFAULT_ADULT_MASTERY_RULES,
  DEFAULT_MATH_MASTERY_RULES,
  MATH_CURRICULUM_ID,
  MasteryRulesSchema,
  TOPICS,
  TopicSchema,
  WorkshopLessonSchema,
  normalizeRecallText,
  repairTopicDag,
  topicById,
  type ConceptCardVisual,
  type CurriculumGraphDetail,
  type CurriculumGraphSummary,
  type CurriculumItemSeed,
  type CurriculumPackFile,
  type CurriculumSource,
  type CurriculumSubgraph,
  type DiagramOcclusion,
  type InteractiveSimVisual,
  type MasteryRules,
  type Problem,
  type Topic,
  type VisualHotspot,
  type WorkshopLesson,
  type ZoomCrumb,
} from "@institute/shared";
import {
  getDiagramStatus,
  hasVerifiedOcclusionHotspots,
  triggerTopicDiagram,
} from "./conceptDiagrams.ts";
import type { TutorConfig } from "./tutorLlm.ts";

const DEFAULT_PACKS_DIR = new URL("../../data/graphs", import.meta.url).pathname;

/** Remove em/en dashes from user-facing strings to keep TTS & nodashes clean. */
export function sanitizeNoDashes(text: string): string {
  return text.replace(/[\u2013\u2014]/g, ", ").replace(/\s+,/g, ",");
}

function stableItemId(graphId: string, topicId: string, prompt: string): string {
  const hash = Bun.hash(`${graphId}::${topicId}::${prompt.trim().toLowerCase()}`).toString(36);
  return `ci_${hash}`;
}

function hasTable(db: Database, name: string): boolean {
  return Boolean(
    db.query(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`).get(name),
  );
}

/** Create additive knowledge graph tables, seed Biomedical Science blueprint,
 *  and auto-load/hydrate any valid JSON packs from `data/graphs/*.json`. */
export function ensureCurriculumGraphSchema(
  db: Database,
  opts?: { packsDir?: string },
): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS curriculum_graphs (
      graph_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      audience TEXT NOT NULL DEFAULT 'adult',
      built_in INTEGER NOT NULL DEFAULT 0,
      mastery_rules_json TEXT NOT NULL,
      sources_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS curriculum_subgraphs (
      graph_id TEXT NOT NULL,
      subgraph_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      prereq_subgraph_ids_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'planned',
      tier INTEGER,
      sources_json TEXT NOT NULL DEFAULT '[]',
      generated_at INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (graph_id, subgraph_id)
    );
    CREATE TABLE IF NOT EXISTS curriculum_topics (
      graph_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      subgraph_id TEXT,
      topic_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (graph_id, topic_id)
    );
    CREATE TABLE IF NOT EXISTS curriculum_items (
      item_id TEXT PRIMARY KEY,
      graph_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      difficulty REAL NOT NULL DEFAULT 0.5,
      item_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_curriculum_items_topic
      ON curriculum_items(graph_id, topic_id);
    CREATE TABLE IF NOT EXISTS concept_demo_cache (
      topic_id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS concept_workshop_cache (
      topic_id TEXT NOT NULL,
      round INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (topic_id, round)
    );
  `);

  seedBiomedicalScienceBlueprint(db);

  const packsDir = opts?.packsDir ?? process.env.CURRICULUM_PACKS_DIR ?? DEFAULT_PACKS_DIR;
  loadCurriculumPacksFromDir(db, packsDir);
}

/** Seed the 14-subgraph Biomedical Science macro-curriculum even if no JSON pack
 *  exists yet on disk; never downgrades already-ready subgraphs. */
export function seedBiomedicalScienceBlueprint(db: Database): void {
  const now = Date.now();
  db.query(
    `INSERT OR IGNORE INTO curriculum_graphs
     (graph_id, title, subject, description, audience, built_in, mastery_rules_json, sources_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'adult', 1, ?, '[]', ?, ?)`,
  ).run(
    BIOMEDICAL_CURRICULUM_ID,
    "Biomedical Science",
    "Biomedical Science",
    "A 14 subgraph progression from foundational Chemistry and Biology through Cell Biology, Molecular Biology, Human Physiology, Pathophysiology, Pharmacology, and modern drug modalities.",
    JSON.stringify(DEFAULT_ADULT_MASTERY_RULES),
    now,
    now,
  );

  const insertSub = db.query(
    `INSERT OR IGNORE INTO curriculum_subgraphs
     (graph_id, subgraph_id, title, description, prereq_subgraph_ids_json, status, tier, sources_json, generated_at, sort_order)
     VALUES (?, ?, ?, ?, ?, 'planned', ?, '[]', NULL, ?)`,
  );
  BIOMEDICAL_SCIENCE_SUBGRAPHS.forEach((sg, idx) => {
    insertSub.run(
      BIOMEDICAL_CURRICULUM_ID,
      sg.id,
      sanitizeNoDashes(sg.title),
      sanitizeNoDashes(sg.description),
      JSON.stringify(sg.prereqSubgraphIds),
      sg.tier ?? idx,
      idx,
    );
  });
}

/** Hydrate a validated pack file into SQLite, upgrading planned subgraphs to
 *  ready when the pack supplies them without wiping user-generated subgraphs. */
export function hydrateCurriculumPack(
  db: Database,
  pack: CurriculumPackFile,
  builtIn = true,
): void {
  const now = Date.now();
  const existing = db
    .query(`SELECT created_at, built_in FROM curriculum_graphs WHERE graph_id = ?`)
    .get(pack.graphId) as { created_at: number; built_in: number } | null;

  db.transaction(() => {
    db.query(
      `INSERT INTO curriculum_graphs
       (graph_id, title, subject, description, audience, built_in, mastery_rules_json, sources_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(graph_id) DO UPDATE SET
         title = excluded.title,
         subject = excluded.subject,
         description = excluded.description,
         audience = excluded.audience,
         built_in = MAX(curriculum_graphs.built_in, excluded.built_in),
         mastery_rules_json = excluded.mastery_rules_json,
         sources_json = CASE WHEN excluded.sources_json != '[]' THEN excluded.sources_json ELSE curriculum_graphs.sources_json END,
         updated_at = excluded.updated_at`,
    ).run(
      pack.graphId,
      sanitizeNoDashes(pack.title),
      sanitizeNoDashes(pack.subject),
      sanitizeNoDashes(pack.description),
      pack.audience,
      builtIn ? 1 : (existing?.built_in ?? 0),
      JSON.stringify(pack.masteryRules ?? DEFAULT_ADULT_MASTERY_RULES),
      JSON.stringify(pack.sources ?? []),
      existing?.created_at ?? now,
      now,
    );

    const existingSubs = new Map(
      (
        db
          .query(`SELECT subgraph_id, status FROM curriculum_subgraphs WHERE graph_id = ?`)
          .all(pack.graphId) as { subgraph_id: string; status: string }[]
      ).map((r) => [r.subgraph_id, r.status]),
    );

    const upsertSub = db.query(
      `INSERT INTO curriculum_subgraphs
       (graph_id, subgraph_id, title, description, prereq_subgraph_ids_json, status, tier, sources_json, generated_at, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(graph_id, subgraph_id) DO UPDATE SET
         title = excluded.title,
         description = excluded.description,
         prereq_subgraph_ids_json = excluded.prereq_subgraph_ids_json,
         status = CASE
           WHEN curriculum_subgraphs.status = 'ready' THEN 'ready'
           ELSE excluded.status
         END,
         tier = COALESCE(excluded.tier, curriculum_subgraphs.tier),
         sources_json = CASE WHEN excluded.sources_json != '[]' THEN excluded.sources_json ELSE curriculum_subgraphs.sources_json END,
         generated_at = COALESCE(curriculum_subgraphs.generated_at, excluded.generated_at),
         sort_order = excluded.sort_order`,
    );

    pack.subgraphs.forEach((sg, idx) => {
      const effectiveStatus =
        sg.status === "ready"
          ? "ready"
          : existingSubs.get(sg.id) === "ready"
            ? "ready"
            : sg.status;
      upsertSub.run(
        pack.graphId,
        sg.id,
        sanitizeNoDashes(sg.title),
        sanitizeNoDashes(sg.description),
        JSON.stringify(sg.prereqSubgraphIds),
        effectiveStatus,
        sg.tier ?? idx,
        JSON.stringify(sg.sources ?? []),
        effectiveStatus === "ready" ? (sg.generatedAt ?? now) : null,
        idx,
      );
    });

    const upsertTopic = db.query(
      `INSERT INTO curriculum_topics (graph_id, topic_id, subgraph_id, topic_json, sort_order)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(graph_id, topic_id) DO UPDATE SET
         subgraph_id = excluded.subgraph_id,
         topic_json = excluded.topic_json,
         sort_order = excluded.sort_order`,
    );
    pack.topics.forEach((topic, idx) => {
      const cleanTopic: Topic = {
        ...topic,
        name: sanitizeNoDashes(topic.name),
        kidLabel: sanitizeNoDashes(topic.kidLabel),
        domain: sanitizeNoDashes(topic.domain),
        description: sanitizeNoDashes(topic.description),
        assessmentPrompt: sanitizeNoDashes(topic.assessmentPrompt),
        evidence: topic.evidence.map(sanitizeNoDashes),
      };
      upsertTopic.run(
        pack.graphId,
        cleanTopic.id,
        cleanTopic.subgraphId ?? null,
        JSON.stringify(cleanTopic),
        idx,
      );
    });
  })();

  if (pack.items.length > 0) {
    saveConceptItems(db, pack.graphId, pack.items);
  }
}

/** Auto-load every valid `*.json` pack in `dir`. Safe no-op if `dir` does not exist. */
export function loadCurriculumPacksFromDir(db: Database, dir: string): number {
  if (!dir || !existsSync(dir)) return 0;
  let loaded = 0;
  let files: string[] = [];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  } catch {
    return 0;
  }
  for (const file of files) {
    try {
      const raw = JSON.parse(readFileSync(join(dir, file), "utf8"));
      const parsed = CurriculumPackFileSchema.safeParse(raw);
      if (!parsed.success) {
        console.warn(`[graphs] skipping invalid pack ${file}:`, parsed.error.issues[0]?.message);
        continue;
      }
      hydrateCurriculumPack(db, parsed.data, true);
      loaded += 1;
    } catch (e) {
      console.warn(`[graphs] failed reading pack ${file}:`, (e as Error)?.message);
    }
  }
  return loaded;
}

// ---- Graph queries ---------------------------------------------------------

interface GraphRow {
  graph_id: string;
  title: string;
  subject: string;
  description: string;
  audience: string;
  built_in: number;
  mastery_rules_json: string;
  sources_json: string;
  created_at: number;
  updated_at: number;
}

interface SubgraphRow {
  graph_id: string;
  subgraph_id: string;
  title: string;
  description: string;
  prereq_subgraph_ids_json: string;
  status: string;
  tier: number | null;
  sources_json: string;
  generated_at: number | null;
  sort_order: number;
}

function mathGraphSummary(): CurriculumGraphSummary {
  return {
    graphId: MATH_CURRICULUM_ID,
    title: "Wildreach Math",
    subject: "Mathematics",
    description: "Built in K through 5 mathematics skill graph spanning number sense, arithmetic, times tables, fractions, decimals, time, geometry, and data.",
    audience: "kid",
    builtIn: true,
    topicCount: TOPICS.length,
    readySubgraphs: 0,
    totalSubgraphs: 0,
    masteryRules: DEFAULT_MATH_MASTERY_RULES,
    createdAt: 0,
  };
}

function parseMasteryRules(raw: string | null | undefined): MasteryRules {
  if (!raw) return DEFAULT_ADULT_MASTERY_RULES;
  try {
    const parsed = MasteryRulesSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return DEFAULT_ADULT_MASTERY_RULES;
    return {
      ...parsed.data,
      minUnaidedSolves:
        parsed.data.minUnaidedSolves ?? DEFAULT_ADULT_MASTERY_RULES.minUnaidedSolves,
      requireTransferSolve:
        parsed.data.requireTransferSolve ?? DEFAULT_ADULT_MASTERY_RULES.requireTransferSolve,
    };
  } catch {
    return DEFAULT_ADULT_MASTERY_RULES;
  }
}

function parseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
}

function loadSubgraphsForGraph(db: Database, graphId: string): CurriculumSubgraph[] {
  const rows = db
    .query(
      `SELECT graph_id, subgraph_id, title, description, prereq_subgraph_ids_json,
              status, tier, sources_json, generated_at, sort_order
       FROM curriculum_subgraphs
       WHERE graph_id = ?
       ORDER BY sort_order ASC, subgraph_id ASC`,
    )
    .all(graphId) as SubgraphRow[];

  const counts = new Map(
    (
      db
        .query(
          `SELECT subgraph_id, COUNT(*) AS n
           FROM curriculum_topics
           WHERE graph_id = ? AND subgraph_id IS NOT NULL
           GROUP BY subgraph_id`,
        )
        .all(graphId) as { subgraph_id: string; n: number }[]
    ).map((r) => [r.subgraph_id, r.n]),
  );

  return rows.map((r) =>
    CurriculumSubgraphSchema.parse({
      id: r.subgraph_id,
      title: r.title,
      description: r.description,
      prereqSubgraphIds: parseJsonArray<string>(r.prereq_subgraph_ids_json),
      status: r.status === "ready" || r.status === "generating" ? r.status : "planned",
      topicCount: counts.get(r.subgraph_id) ?? 0,
      tier: r.tier ?? undefined,
      sources: parseJsonArray<CurriculumSource>(r.sources_json),
      generatedAt: r.generated_at ?? null,
    }),
  );
}

/** Return all stored topics for a graph without filtering by subgraph readiness. */
export function getAllGraphTopicsRaw(db: Database, graphId: string): Topic[] {
  if (graphId === MATH_CURRICULUM_ID) return TOPICS;
  const rows = db
    .query(
      `SELECT topic_json FROM curriculum_topics
       WHERE graph_id = ?
       ORDER BY sort_order ASC, topic_id ASC`,
    )
    .all(graphId) as { topic_json: string }[];
  const parsed: Topic[] = [];
  for (const r of rows) {
    try {
      const t = TopicSchema.safeParse(JSON.parse(r.topic_json));
      if (t.success) parsed.push(t.data);
    } catch {
      /* skip malformed */
    }
  }
  return parsed;
}

/** Return the playable topics for a graph:
 *  - For `"math"`, returns `TOPICS`.
 *  - For a macro graph with subgraphs, includes only topics belonging to `"ready"`
 *    subgraphs (or topics without a `subgraphId`) and runs `repairTopicDag` so
 *    entry nodes of a ready downstream subgraph (like `cell_biology` while
 *    `biology` is still `"planned"`) have zero dangling prereqs and unlock immediately. */
export function getGraphTopics(db: Database, graphId: string): Topic[] {
  if (graphId === MATH_CURRICULUM_ID) return TOPICS;
  const all = getAllGraphTopicsRaw(db, graphId);
  if (all.length === 0) return [];
  const subgraphs = loadSubgraphsForGraph(db, graphId);
  if (subgraphs.length === 0) {
    return repairTopicDag(all);
  }
  const readyIds = new Set(subgraphs.filter((s) => s.status === "ready").map((s) => s.id));
  const active = all.filter((t) => !t.subgraphId || readyIds.has(t.subgraphId));
  return active.length > 0 ? repairTopicDag(active) : [];
}

export function listGraphs(db: Database): CurriculumGraphSummary[] {
  const summaries: CurriculumGraphSummary[] = [mathGraphSummary()];
  if (!hasTable(db, "curriculum_graphs")) return summaries;
  const rows = db
    .query(
      `SELECT graph_id, title, subject, description, audience, built_in,
              mastery_rules_json, sources_json, created_at, updated_at
       FROM curriculum_graphs
       ORDER BY built_in DESC, created_at ASC`,
    )
    .all() as GraphRow[];

  for (const r of rows) {
    const subgraphs = loadSubgraphsForGraph(db, r.graph_id);
    const activeTopics = getGraphTopics(db, r.graph_id);
    summaries.push({
      graphId: r.graph_id,
      title: r.title,
      subject: r.subject,
      description: r.description,
      audience: r.audience === "kid" ? "kid" : "adult",
      builtIn: Boolean(r.built_in),
      topicCount: activeTopics.length,
      readySubgraphs: subgraphs.filter((s) => s.status === "ready").length,
      totalSubgraphs: subgraphs.length,
      masteryRules: parseMasteryRules(r.mastery_rules_json),
      createdAt: r.created_at,
    });
  }
  return summaries;
}

export function getGraphDetail(db: Database, graphId: string): CurriculumGraphDetail | null {
  if (graphId === MATH_CURRICULUM_ID) {
    const summary = mathGraphSummary();
    return CurriculumGraphDetailSchema.parse({
      ...summary,
      subgraphs: [],
      topics: TOPICS,
      sources: [],
    });
  }
  if (!hasTable(db, "curriculum_graphs")) return null;
  const row = db
    .query(
      `SELECT graph_id, title, subject, description, audience, built_in,
              mastery_rules_json, sources_json, created_at, updated_at
       FROM curriculum_graphs
       WHERE graph_id = ?`,
    )
    .get(graphId) as GraphRow | null;
  if (!row) return null;

  const subgraphs = loadSubgraphsForGraph(db, graphId);
  const topics = getGraphTopics(db, graphId);
  return CurriculumGraphDetailSchema.parse({
    graphId: row.graph_id,
    title: row.title,
    subject: row.subject,
    description: row.description,
    audience: row.audience === "kid" ? "kid" : "adult",
    builtIn: Boolean(row.built_in),
    topicCount: topics.length,
    readySubgraphs: subgraphs.filter((s) => s.status === "ready").length,
    totalSubgraphs: subgraphs.length,
    masteryRules: parseMasteryRules(row.mastery_rules_json),
    createdAt: row.created_at,
    subgraphs,
    topics,
    sources: parseJsonArray<CurriculumSource>(row.sources_json),
  });
}

// ---- Profile <-> Curriculum bindings ---------------------------------------

export function getProfileCurriculumId(db: Database, profileId: string): string {
  if (!hasTable(db, "monster_profiles")) return MATH_CURRICULUM_ID;
  try {
    const row = db
      .query(`SELECT curriculum_id FROM monster_profiles WHERE profile_id = ?`)
      .get(profileId) as { curriculum_id: string | null } | null;
    if (row?.curriculum_id && row.curriculum_id.trim().length > 0) {
      return row.curriculum_id.trim();
    }
  } catch {
    /* legacy schema without curriculum_id column */
  }
  return MATH_CURRICULUM_ID;
}

export function setProfileCurriculumId(
  db: Database,
  profileId: string,
  graphId: string,
): boolean {
  const cleanId = graphId.trim();
  if (!cleanId) return false;
  if (cleanId !== MATH_CURRICULUM_ID) {
    if (!hasTable(db, "curriculum_graphs")) return false;
    const exists = db
      .query(`SELECT 1 FROM curriculum_graphs WHERE graph_id = ?`)
      .get(cleanId);
    if (!exists) return false;
  }
  if (hasTable(db, "monster_profiles")) {
    const prof = db
      .query(`SELECT 1 FROM monster_profiles WHERE profile_id = ?`)
      .get(profileId);
    if (prof) {
      db.query(`UPDATE monster_profiles SET curriculum_id = ? WHERE profile_id = ?`).run(
        cleanId,
        profileId,
      );
    } else {
      db.query(
        `INSERT OR IGNORE INTO monster_profiles (profile_id, name, cloak_color, grade_band, gender, curriculum_id, created_at)
         VALUES (?, ?, 'sage', 'k1', 'boy', ?, ?)`,
      ).run(profileId, profileId.slice(0, 24) || "Explorer", cleanId, Date.now());
    }
  }
  if (hasTable(db, "monster_saves")) {
    const row = db
      .query(`SELECT state_json FROM monster_saves WHERE profile_id = ?`)
      .get(profileId) as { state_json: string } | null;
    if (row?.state_json) {
      try {
        const parsed = JSON.parse(row.state_json) as Record<string, unknown>;
        parsed.curriculumId = cleanId;
        parsed.updatedAt = Date.now();
        db.query(`UPDATE monster_saves SET state_json = ?, updated_at = ? WHERE profile_id = ?`).run(
          JSON.stringify(parsed),
          Date.now(),
          profileId,
        );
      } catch {
        /* ignore corrupt save json */
      }
    }
  }
  return true;
}

export function getTopicsForProfile(db: Database, profileId: string): Topic[] {
  const graphId = getProfileCurriculumId(db, profileId);
  return getGraphTopics(db, graphId);
}

export function getTopicForProfile(
  db: Database,
  profileId: string,
  topicId: string,
): Topic | undefined {
  const graphId = getProfileCurriculumId(db, profileId);
  if (graphId === MATH_CURRICULUM_ID) {
    return topicById(topicId);
  }
  const active = getGraphTopics(db, graphId).find((t) => t.id === topicId);
  if (active) return active;
  // Fall back to raw stored topics in the same graph (e.g. for timeline/history)
  const raw = getAllGraphTopicsRaw(db, graphId).find((t) => t.id === topicId);
  return raw;
}

/** Find a custom concept topic anywhere across stored graphs (used when an
 *  endpoint like /tutor/workshop/coach receives topicId without profileId). */
export function findTopicAcrossGraphs(db: Database, topicId: string): Topic | undefined {
  const mathTopic = topicById(topicId);
  if (mathTopic) return mathTopic;
  if (!hasTable(db, "curriculum_topics")) return undefined;
  const row = db
    .query(`SELECT topic_json FROM curriculum_topics WHERE topic_id = ? LIMIT 1`)
    .get(topicId) as { topic_json: string } | null;
  if (!row) return undefined;
  try {
    const parsed = TopicSchema.safeParse(JSON.parse(row.topic_json));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function getMasteryRulesForProfile(db: Database, profileId: string): MasteryRules {
  const graphId = getProfileCurriculumId(db, profileId);
  if (graphId === MATH_CURRICULUM_ID) return DEFAULT_MATH_MASTERY_RULES;
  if (!hasTable(db, "curriculum_graphs")) return DEFAULT_ADULT_MASTERY_RULES;
  const row = db
    .query(`SELECT mastery_rules_json FROM curriculum_graphs WHERE graph_id = ?`)
    .get(graphId) as { mastery_rules_json: string } | null;
  return parseMasteryRules(row?.mastery_rules_json);
}

// ---- Persistent SQLite caches for Concept Demos & Workshops ----------------

export interface CachedConceptDemo {
  script: string;
  examplePrompt?: string;
}

export function getCachedConceptDemo(
  db: Database,
  topicId: string,
): CachedConceptDemo | null {
  if (!hasTable(db, "concept_demo_cache")) return null;
  const row = db
    .query(`SELECT payload_json FROM concept_demo_cache WHERE topic_id = ?`)
    .get(topicId) as { payload_json: string } | null;
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.payload_json) as { script?: unknown; examplePrompt?: unknown };
    if (typeof parsed.script !== "string" || !parsed.script.trim()) return null;
    return {
      script: sanitizeNoDashes(parsed.script),
      examplePrompt: typeof parsed.examplePrompt === "string" ? parsed.examplePrompt : undefined,
    };
  } catch {
    return null;
  }
}

export function saveCachedConceptDemo(
  db: Database,
  topicId: string,
  payload: CachedConceptDemo,
): void {
  if (!hasTable(db, "concept_demo_cache")) return;
  db.query(
    `INSERT INTO concept_demo_cache (topic_id, payload_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(topic_id) DO UPDATE SET
       payload_json = excluded.payload_json,
       updated_at = excluded.updated_at`,
  ).run(
    topicId,
    JSON.stringify({
      script: sanitizeNoDashes(payload.script),
      examplePrompt: payload.examplePrompt,
    }),
    Date.now(),
  );
}

export function getCachedConceptWorkshop(
  db: Database,
  topicId: string,
  round: number,
): WorkshopLesson | null {
  if (!hasTable(db, "concept_workshop_cache")) return null;
  const row = db
    .query(`SELECT payload_json FROM concept_workshop_cache WHERE topic_id = ? AND round = ?`)
    .get(topicId, round) as { payload_json: string } | null;
  if (!row) return null;
  try {
    const parsed = WorkshopLessonSchema.safeParse(JSON.parse(row.payload_json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveCachedConceptWorkshop(
  db: Database,
  topicId: string,
  round: number,
  lesson: WorkshopLesson,
): void {
  if (!hasTable(db, "concept_workshop_cache")) return;
  db.query(
    `INSERT INTO concept_workshop_cache (topic_id, round, payload_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(topic_id, round) DO UPDATE SET
       payload_json = excluded.payload_json,
       updated_at = excluded.updated_at`,
  ).run(topicId, round, JSON.stringify(lesson), Date.now());
}

/** Format a clean dash-free provenance label from a topic's source citations. */
const KNOWN_SOURCE_LABELS: Record<string, string> = {
  openstax_bio2e: "OpenStax Biology 2e",
  alberts_mboc7: "Alberts, Molecular Biology of the Cell (7th ed.)",
  lodish_mcb9: "Lodish, Molecular Cell Biology (9th ed.)",
  cooper_cell9: "Cooper, The Cell (9th ed.)",
};

export function formatProvenanceLabel(topic: Topic): string | undefined {
  const first = topic.provenance?.[0];
  if (!first) return undefined;
  const rawSource = sanitizeNoDashes(first.sourceId).trim();
  const prettySource =
    KNOWN_SOURCE_LABELS[rawSource] ??
    rawSource.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  const parts = [prettySource];
  if (first.location) parts.push(sanitizeNoDashes(first.location).trim());
  if (first.figureRef) parts.push(`(${sanitizeNoDashes(first.figureRef).trim()})`);
  const joined = parts.filter(Boolean).join(", ").slice(0, 180);
  return joined || undefined;
}

/** Walk `zoomParentId` upward (max 5 hops, cycle-guarded) and return spatial
 *  zoom breadcrumbs ordered from broadest ancestor to current topic. */
export function buildZoomTrail(
  topics: readonly Topic[],
  topic: Topic,
): ZoomCrumb[] {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const chain: ZoomCrumb[] = [];
  const visited = new Set<string>();
  let cur: Topic | undefined = topic;
  let hops = 0;

  while (cur && hops <= 5 && !visited.has(cur.id)) {
    visited.add(cur.id);
    chain.push({
      topicId: cur.id,
      label: sanitizeNoDashes(cur.zoomLabel || cur.kidLabel || cur.name).slice(0, 60),
      scaleLevel: cur.scaleLevel,
      hasPlate: getDiagramStatus(cur.id).status === "ready",
    });
    if (!cur.zoomParentId) break;
    cur = byId.get(cur.zoomParentId);
    hops += 1;
  }

  return chain.reverse();
}

// ---- Concept item store ----------------------------------------------------

function sanitizeVisual(
  visual: ConceptCardVisual | InteractiveSimVisual | undefined,
): ConceptCardVisual | InteractiveSimVisual | undefined {
  if (!visual) return undefined;
  if (visual.kind === "interactive_sim") {
    return {
      ...visual,
      badge: visual.badge ? sanitizeNoDashes(visual.badge) : undefined,
      title: sanitizeNoDashes(visual.title),
      subtitle: visual.subtitle ? sanitizeNoDashes(visual.subtitle) : undefined,
    };
  }
  return {
    ...visual,
    badge: visual.badge ? sanitizeNoDashes(visual.badge) : undefined,
    title: sanitizeNoDashes(visual.title),
    imageAlt: visual.imageAlt ? sanitizeNoDashes(visual.imageAlt) : undefined,
    imageCaption: visual.imageCaption ? sanitizeNoDashes(visual.imageCaption) : undefined,
    provenanceLabel: visual.provenanceLabel ? sanitizeNoDashes(visual.provenanceLabel) : undefined,
    steps: visual.steps?.map(sanitizeNoDashes),
    facts: visual.facts?.map((f) => ({
      label: sanitizeNoDashes(f.label),
      value: sanitizeNoDashes(f.value),
    })),
    note: visual.note ? sanitizeNoDashes(visual.note) : undefined,
  };
}

function sanitizeItemSeed(item: CurriculumItemSeed): CurriculumItemSeed {
  return {
    ...item,
    prompt: sanitizeNoDashes(item.prompt),
    spoken: sanitizeNoDashes(item.spoken),
    hint: sanitizeNoDashes(item.hint),
    answerText: item.answerText ? sanitizeNoDashes(item.answerText) : item.input.expectedAnswer,
    visual: sanitizeVisual(item.visual),
    helpVisual: sanitizeVisual(item.helpVisual),
    input: {
      ...item.input,
      expectedAnswer: sanitizeNoDashes(item.input.expectedAnswer),
      acceptedAnswers: item.input.acceptedAnswers.map(sanitizeNoDashes),
      rubric: sanitizeNoDashes(item.input.rubric),
      placeholder: item.input.placeholder ? sanitizeNoDashes(item.input.placeholder) : undefined,
      fallbackOptions: item.input.fallbackOptions.map((o) => ({
        ...o,
        label: sanitizeNoDashes(o.label),
        sublabel: o.sublabel ? sanitizeNoDashes(o.sublabel) : undefined,
      })),
    },
  };
}

export function saveConceptItems(
  db: Database,
  graphId: string,
  items: readonly CurriculumItemSeed[],
): number {
  if (items.length === 0) return 0;
  const now = Date.now();
  const stmt = db.query(
    `INSERT INTO curriculum_items (item_id, graph_id, topic_id, difficulty, item_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(item_id) DO UPDATE SET
       difficulty = excluded.difficulty,
       item_json = excluded.item_json`,
  );
  let saved = 0;
  db.transaction(() => {
    for (const raw of items) {
      const parsed = CurriculumItemSeedSchema.safeParse(raw);
      if (!parsed.success) continue;
      const clean = sanitizeItemSeed(parsed.data);
      const id = stableItemId(graphId, clean.topicId, clean.prompt);
      const res = stmt.run(id, graphId, clean.topicId, clean.difficulty, JSON.stringify(clean), now);
      if (res.changes > 0) saved += 1;
    }
  })();
  return saved;
}

export function listConceptItemsForTopic(
  db: Database,
  graphId: string,
  topicId: string,
): CurriculumItemSeed[] {
  if (!hasTable(db, "curriculum_items")) return [];
  const rows = db
    .query(
      `SELECT item_json FROM curriculum_items
       WHERE graph_id = ? AND topic_id = ?
       ORDER BY difficulty ASC, created_at ASC`,
    )
    .all(graphId, topicId) as { item_json: string }[];
  const items: CurriculumItemSeed[] = [];
  for (const r of rows) {
    try {
      const p = CurriculumItemSeedSchema.safeParse(JSON.parse(r.item_json));
      if (p.success) items.push(p.data);
    } catch {
      /* ignore */
    }
  }
  return items;
}

export function countConceptItems(db: Database, graphId: string, topicId: string): number {
  if (!hasTable(db, "curriculum_items")) return 0;
  const row = db
    .query(`SELECT COUNT(*) AS n FROM curriculum_items WHERE graph_id = ? AND topic_id = ?`)
    .get(graphId, topicId) as { n: number } | null;
  return row?.n ?? 0;
}

const TRANSFER_ITEM_KINDS = new Set(["contrast", "perturbation", "synthesis"]);

export function hasTransferItemForTopic(
  db: Database,
  graphId: string,
  topicId: string,
): boolean {
  const items = listConceptItemsForTopic(db, graphId, topicId);
  return items.some((item) => TRANSFER_ITEM_KINDS.has(item.itemKind));
}

export interface PickConceptItemOptions {
  attempts?: number;
  unaidedSolves?: number;
  mode?: "learn" | "review";
  verifiedHotspots?: readonly VisualHotspot[];
  recentTargetIds?: readonly string[];
  /** Map of prompt -> most recent timestamp when this profile saw/answered it. */
  lastSeenAtByPrompt?: ReadonlyMap<string, number>;
}

/** Query SQLite for the most recent timestamp this profile attempted each prompt
 *  on `topicId`, so anti-repeat survives page reloads and server restarts. */
export function getPromptRecencyForTopic(
  db: Database,
  profileId: string,
  topicId: string,
): Map<string, number> {
  const map = new Map<string, number>();
  if (!hasTable(db, "served_problems") || !hasTable(db, "attempts")) return map;
  const rows = db
    .query(
      `SELECT sp.prompt AS prompt, MAX(a.created_at) AS last_at
       FROM attempts a
       JOIN served_problems sp
         ON sp.profile_id = a.profile_id AND sp.problem_id = a.problem_id
       WHERE a.profile_id = ? AND a.topic_id = ?
       GROUP BY sp.prompt`,
    )
    .all(profileId, topicId) as { prompt: string; last_at: number }[];
  for (const r of rows) {
    if (r.prompt) map.set(r.prompt, r.last_at ?? 0);
  }
  return map;
}

export function pickConceptItem(
  db: Database,
  graphId: string,
  topicId: string,
  difficulty: number,
  excludePrompts?: Iterable<string>,
  opts?: PickConceptItemOptions,
): CurriculumItemSeed | null {
  const all = listConceptItemsForTopic(db, graphId, topicId);
  if (all.length === 0) return null;
  const excluded = new Set(excludePrompts ?? []);
  const seenMap = opts?.lastSeenAtByPrompt;

  // Priority 1: never-seen-by-this-profile AND not currently excluded.
  const neverSeen = all.filter(
    (item) => !excluded.has(item.prompt) && !(seenMap && seenMap.has(item.prompt)),
  );
  // Priority 2: not currently excluded (e.g. different from current question & sibling branch).
  const notExcluded = all.filter((item) => !excluded.has(item.prompt));
  const pool = neverSeen.length > 0 ? neverSeen : notExcluded.length > 0 ? notExcluded : all;

  const canOcclude = hasVerifiedOcclusionHotspots(opts?.verifiedHotspots);
  const attempts = opts?.attempts ?? 0;
  const mode = opts?.mode ?? "learn";
  const recentTargets = new Set(opts?.recentTargetIds ?? []);

  let targetDifficulty = difficulty;
  if (opts) {
    if (mode === "learn" && attempts <= 1) {
      targetDifficulty = Math.min(difficulty, 0.5);
    } else if (mode === "learn" && attempts >= 2) {
      targetDifficulty = Math.max(difficulty, 0.55);
    }
  }

  const stageScore = (item: CurriculumItemSeed): number => {
    if (!opts) return 0;
    const kind = item.itemKind ?? "recall";
    if (mode === "review") {
      if (kind === "occlusion" && canOcclude) {
        const hasFreshTarget = (item.occlusionTargetIds ?? []).some((id) => !recentTargets.has(id));
        return hasFreshTarget ? 0 : 1;
      }
      if (kind === "perturbation" || kind === "synthesis" || kind === "contrast") return 1;
      return 2;
    }
    if (attempts <= 1) {
      if (kind === "occlusion") return canOcclude ? 0 : 2;
      if (kind === "contrast" || kind === "recall") return 0;
      return 1;
    }
    // Attempts 2+: push transfer / perturbation / synthesis / contrast
    if (kind === "perturbation" || kind === "synthesis" || kind === "contrast") return 0;
    if (kind === "occlusion") return canOcclude ? 1 : 2;
    return 2;
  };

  // When cycling through previously seen items, strict least-recently-seen order
  // ALWAYS wins over stageScore so the learner rotates through the full bank!
  if (neverSeen.length === 0 && seenMap && seenMap.size > 0) {
    const byRecency = [...pool].sort(
      (a, b) =>
        (seenMap.get(a.prompt) ?? 0) - (seenMap.get(b.prompt) ?? 0) ||
        stageScore(a) - stageScore(b) ||
        Math.abs(a.difficulty - targetDifficulty) - Math.abs(b.difficulty - targetDifficulty),
    );
    return byRecency[0]!;
  }

  const ranked = [...pool].sort(
    (a, b) =>
      stageScore(a) - stageScore(b) ||
      Math.abs(a.difficulty - targetDifficulty) - Math.abs(b.difficulty - targetDifficulty),
  );
  const bestStage = stageScore(ranked[0]!);
  const sameStage = ranked.filter((x) => stageScore(x) === bestStage);
  const top = sameStage.slice(0, Math.min(3, sameStage.length));
  return top[Math.floor(Math.random() * top.length)] ?? ranked[0]!;
}

export interface ConceptProblemEnrichOptions {
  allTopics?: readonly Topic[];
  cfg?: TutorConfig;
  mode?: "learn" | "review";
  reviewRotationIndex?: number;
  /** When true (default), fires non-blocking background plate generation if missing. */
  triggerMissingPlate?: boolean;
}

/** Convert a stored `CurriculumItemSeed` + `Topic` into an unstamped `Problem` draft,
 *  automatically enriching with `itemKind`, `zoomTrail`, non-blocking plate metadata,
 *  Strict Occlusion Gate hotspots, and `provenanceLabel`. */
export function conceptItemToProblemDraft(
  item: CurriculumItemSeed,
  topic: Topic,
  enrichOpts?: ConceptProblemEnrichOptions,
): Omit<Problem, "id"> {
  let diag = getDiagramStatus(topic.id);
  if (diag.status === "missing" && enrichOpts?.triggerMissingPlate !== false) {
    diag = triggerTopicDiagram(topic, { cfg: enrichOpts?.cfg });
  }

  const verifiedHotspots = diag.status === "ready" ? diag.hotspots : [];
  const canOcclude = hasVerifiedOcclusionHotspots(verifiedHotspots);
  const verifiedIds = new Set(verifiedHotspots.map((h) => h.id));
  const occludableHotspots = verifiedHotspots.filter(
    (h) => h.occludable !== false && h.confidence >= 0.65,
  );

  const zoomTrail = enrichOpts?.allTopics
    ? buildZoomTrail(enrichOpts.allTopics, topic)
    : undefined;
  const attachedZoomTrail =
    zoomTrail && (zoomTrail.length >= 2 || topic.scaleLevel) ? zoomTrail : undefined;
  const provenanceLabel = formatProvenanceLabel(topic);

  const cardDiagramStatus: ConceptCardVisual["diagramStatus"] =
    diag.status === "ready"
      ? "ready"
      : diag.status === "generating"
        ? "generating"
        : "fallback";

  // Build answer-safe occlusion / knockout metadata ONLY when Strict Occlusion Gate passes!
  let occlusion: DiagramOcclusion | undefined;
  if (canOcclude) {
    const targetSet = new Set<string>(
      (item.occlusionTargetIds ?? []).filter((id) => verifiedIds.has(id)),
    );

    // Anti-leak guard: if ANY verified hotspot label reveals the item's expectedAnswer
    // or acceptedAnswers, ALWAYS occlude it into "?" during the active question so the
    // diagram can never print the answer right next to the prompt!
    const answerTokens = [item.input.expectedAnswer, ...(item.input.acceptedAnswers ?? [])]
      .map(normalizeRecallText)
      .filter((s) => s.length >= 3);
    for (const h of verifiedHotspots) {
      const hNorm = normalizeRecallText(h.label);
      const hIdNorm = normalizeRecallText(h.id.replace(/_/g, " "));
      if (!hNorm) continue;
      const leaks = answerTokens.some((ans) => {
        if (hNorm === ans || hIdNorm === ans) return true;
        if (ans.length >= 5 && (hNorm.includes(ans) || ans.includes(hNorm))) return true;
        return false;
      });
      if (leaks) targetSet.add(h.id);
    }

    const targetHotspotIds = [...targetSet];
    const knockoutHotspotIds = (item.knockoutTargetIds ?? []).filter((id) =>
      verifiedIds.has(id),
    );
    if (targetHotspotIds.length > 0 || knockoutHotspotIds.length > 0) {
      occlusion = {
        targetHotspotIds: targetHotspotIds.length > 0 ? targetHotspotIds : undefined,
        knockoutHotspotIds: knockoutHotspotIds.length > 0 ? knockoutHotspotIds : undefined,
        revealOnHint: true,
        compactBattleLabels: 3,
      };
    }
  }

  const enrichConceptCard = (card: ConceptCardVisual): ConceptCardVisual => ({
    ...card,
    imageUrl: card.imageUrl ?? (diag.imageUrl ?? undefined),
    thumbUrl: card.thumbUrl ?? (diag.thumbUrl ?? undefined),
    diagramKey: card.diagramKey ?? diag.diagramKey,
    topicId: card.topicId ?? topic.id,
    plateMode: card.plateMode ?? diag.plateMode,
    diagramStatus: card.diagramStatus ?? cardDiagramStatus,
    imageAlt: card.imageAlt ?? sanitizeNoDashes(`${topic.name} Field Atlas plate`).slice(0, 180),
    hotspots: canOcclude ? verifiedHotspots : [],
    occlusion: canOcclude ? occlusion : undefined,
    zoomTrail: card.zoomTrail ?? attachedZoomTrail,
    provenanceLabel: card.provenanceLabel ?? provenanceLabel,
  });

  let visual = item.visual;
  if (visual?.kind === "concept_card") {
    visual = enrichConceptCard(visual);
  } else if (!visual) {
    visual = enrichConceptCard({
      kind: "concept_card",
      badge: sanitizeNoDashes(topic.domain).slice(0, 50),
      title: sanitizeNoDashes(topic.name).slice(0, 110),
      facts: topic.keyConcepts?.[0]
        ? [{ label: "Core Idea", value: sanitizeNoDashes(topic.keyConcepts[0]).slice(0, 150) }]
        : undefined,
    });
  }

  let helpVisual = item.helpVisual;
  if (helpVisual?.kind === "concept_card") {
    helpVisual = enrichConceptCard(helpVisual);
  }

  return {
    skill: (topic.legacySkill as Problem["skill"]) || "add_within_20",
    topicId: topic.id,
    topicLabel: topic.kidLabel,
    itemKind: item.itemKind,
    prompt: item.prompt,
    spoken: item.spoken,
    answer: 0,
    answerText: item.answerText ?? item.input.expectedAnswer,
    input: item.input,
    difficulty: item.difficulty,
    hint: item.hint,
    visual,
    helpVisual,
  };
}

// ---- Graph upsert & subgraph progress helpers ------------------------------

export interface UpsertGraphDetailInput {
  graphId: string;
  title: string;
  subject: string;
  description?: string;
  audience?: "kid" | "adult";
  builtIn?: boolean;
  masteryRules?: MasteryRules;
  sources?: CurriculumSource[];
  subgraphs?: CurriculumSubgraph[];
  topics: Topic[];
  items?: CurriculumItemSeed[];
  /** When true, replaces all topics for this graph (default true). */
  replaceTopics?: boolean;
}

export function upsertGraphDetail(
  db: Database,
  input: UpsertGraphDetailInput,
): CurriculumGraphDetail {
  const now = Date.now();
  const existing = db
    .query(`SELECT created_at, built_in FROM curriculum_graphs WHERE graph_id = ?`)
    .get(input.graphId) as { created_at: number; built_in: number } | null;

  const repairedTopics = repairTopicDag(input.topics).map((t) => ({
    ...t,
    name: sanitizeNoDashes(t.name),
    kidLabel: sanitizeNoDashes(t.kidLabel),
    domain: sanitizeNoDashes(t.domain),
    description: sanitizeNoDashes(t.description),
    assessmentPrompt: sanitizeNoDashes(t.assessmentPrompt),
    evidence: t.evidence.map(sanitizeNoDashes),
  }));

  db.transaction(() => {
    db.query(
      `INSERT INTO curriculum_graphs
       (graph_id, title, subject, description, audience, built_in, mastery_rules_json, sources_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(graph_id) DO UPDATE SET
         title = excluded.title,
         subject = excluded.subject,
         description = excluded.description,
         audience = excluded.audience,
         built_in = excluded.built_in,
         mastery_rules_json = excluded.mastery_rules_json,
         sources_json = excluded.sources_json,
         updated_at = excluded.updated_at`,
    ).run(
      input.graphId,
      sanitizeNoDashes(input.title),
      sanitizeNoDashes(input.subject),
      sanitizeNoDashes(input.description ?? ""),
      input.audience ?? "adult",
      input.builtIn ? 1 : (existing?.built_in ?? 0),
      JSON.stringify(input.masteryRules ?? DEFAULT_ADULT_MASTERY_RULES),
      JSON.stringify(input.sources ?? []),
      existing?.created_at ?? now,
      now,
    );

    if (input.subgraphs) {
      const upsertSub = db.query(
        `INSERT INTO curriculum_subgraphs
         (graph_id, subgraph_id, title, description, prereq_subgraph_ids_json, status, tier, sources_json, generated_at, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(graph_id, subgraph_id) DO UPDATE SET
           title = excluded.title,
           description = excluded.description,
           prereq_subgraph_ids_json = excluded.prereq_subgraph_ids_json,
           status = excluded.status,
           tier = COALESCE(excluded.tier, curriculum_subgraphs.tier),
           sources_json = excluded.sources_json,
           generated_at = excluded.generated_at,
           sort_order = excluded.sort_order`,
      );
      input.subgraphs.forEach((sg, idx) => {
        upsertSub.run(
          input.graphId,
          sg.id,
          sanitizeNoDashes(sg.title),
          sanitizeNoDashes(sg.description),
          JSON.stringify(sg.prereqSubgraphIds),
          sg.status,
          sg.tier ?? idx,
          JSON.stringify(sg.sources ?? []),
          sg.generatedAt ?? null,
          idx,
        );
      });
    }

    if (input.replaceTopics !== false) {
      db.query(`DELETE FROM curriculum_topics WHERE graph_id = ?`).run(input.graphId);
    }

    const upsertTopic = db.query(
      `INSERT INTO curriculum_topics (graph_id, topic_id, subgraph_id, topic_json, sort_order)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(graph_id, topic_id) DO UPDATE SET
         subgraph_id = excluded.subgraph_id,
         topic_json = excluded.topic_json,
         sort_order = excluded.sort_order`,
    );
    repairedTopics.forEach((topic, idx) => {
      upsertTopic.run(
        input.graphId,
        topic.id,
        topic.subgraphId ?? null,
        JSON.stringify(topic),
        idx,
      );
    });
  })();

  if (input.items?.length) {
    saveConceptItems(db, input.graphId, input.items);
  }

  return getGraphDetail(db, input.graphId)!;
}

export interface SubgraphMasterySummary extends CurriculumSubgraph {
  masteredCount: number;
  practicingCount: number;
  readyCount: number;
  mastered: number;
  practicing: number;
  open: number;
}

/** Per-subgraph progress counts for GET /mastery. */
export function getSubgraphMasterySummaries(
  db: Database,
  graphId: string,
  activeTopics: readonly Topic[],
  masteredIds: ReadonlySet<string>,
  practicingIds: ReadonlySet<string>,
  unlockedIds: ReadonlySet<string>,
): SubgraphMasterySummary[] {
  if (graphId === MATH_CURRICULUM_ID || !hasTable(db, "curriculum_subgraphs")) return [];
  const subgraphs = loadSubgraphsForGraph(db, graphId);
  return subgraphs.map((sg) => {
    const sgTopics = activeTopics.filter((t) => t.subgraphId === sg.id);
    let masteredCount = 0;
    let practicingCount = 0;
    let readyCount = 0;
    for (const t of sgTopics) {
      if (masteredIds.has(t.id)) {
        masteredCount += 1;
      } else if (practicingIds.has(t.id)) {
        practicingCount += 1;
      } else if (unlockedIds.has(t.id)) {
        readyCount += 1;
      }
    }
    return {
      ...sg,
      masteredCount,
      practicingCount,
      readyCount,
      mastered: masteredCount,
      practicing: practicingCount,
      open: masteredCount + practicingCount + readyCount,
    };
  });
}
