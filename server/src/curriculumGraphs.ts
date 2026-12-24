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
  repairTopicDag,
  topicById,
  type CurriculumGraphDetail,
  type CurriculumGraphSummary,
  type CurriculumItemSeed,
  type CurriculumPackFile,
  type CurriculumSource,
  type CurriculumSubgraph,
  type MasteryRules,
  type Problem,
  type Topic,
} from "@institute/shared";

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
    return parsed.success ? parsed.data : DEFAULT_ADULT_MASTERY_RULES;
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

// ---- Concept item store ----------------------------------------------------

function sanitizeItemSeed(item: CurriculumItemSeed): CurriculumItemSeed {
  return {
    ...item,
    prompt: sanitizeNoDashes(item.prompt),
    spoken: sanitizeNoDashes(item.spoken),
    hint: sanitizeNoDashes(item.hint),
    answerText: item.answerText ? sanitizeNoDashes(item.answerText) : item.input.expectedAnswer,
    visual: item.visual
      ? {
          ...item.visual,
          badge: item.visual.badge ? sanitizeNoDashes(item.visual.badge) : undefined,
          title: sanitizeNoDashes(item.visual.title),
          steps: item.visual.steps?.map(sanitizeNoDashes),
          facts: item.visual.facts?.map((f) => ({
            label: sanitizeNoDashes(f.label),
            value: sanitizeNoDashes(f.value),
          })),
          note: item.visual.note ? sanitizeNoDashes(item.visual.note) : undefined,
        }
      : undefined,
    helpVisual: item.helpVisual
      ? {
          ...item.helpVisual,
          badge: item.helpVisual.badge ? sanitizeNoDashes(item.helpVisual.badge) : undefined,
          title: sanitizeNoDashes(item.helpVisual.title),
          steps: item.helpVisual.steps?.map(sanitizeNoDashes),
          facts: item.helpVisual.facts?.map((f) => ({
            label: sanitizeNoDashes(f.label),
            value: sanitizeNoDashes(f.value),
          })),
          note: item.helpVisual.note ? sanitizeNoDashes(item.helpVisual.note) : undefined,
        }
      : undefined,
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
    `INSERT OR IGNORE INTO curriculum_items (item_id, graph_id, topic_id, difficulty, item_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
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

export function pickConceptItem(
  db: Database,
  graphId: string,
  topicId: string,
  difficulty: number,
  excludePrompts?: Iterable<string>,
): CurriculumItemSeed | null {
  const all = listConceptItemsForTopic(db, graphId, topicId);
  if (all.length === 0) return null;
  const excluded = new Set(excludePrompts ?? []);
  const fresh = all.filter((item) => !excluded.has(item.prompt));
  const pool = fresh.length > 0 ? fresh : all;
  const ranked = [...pool].sort(
    (a, b) => Math.abs(a.difficulty - difficulty) - Math.abs(b.difficulty - difficulty),
  );
  // Pick among the closest 2 candidates for gentle variety without jumping difficulty.
  const top = ranked.slice(0, Math.min(2, ranked.length));
  return top[Math.floor(Math.random() * top.length)] ?? ranked[0]!;
}

/** Convert a stored `CurriculumItemSeed` + `Topic` into an unstamped `Problem` draft. */
export function conceptItemToProblemDraft(
  item: CurriculumItemSeed,
  topic: Topic,
): Omit<Problem, "id"> {
  return {
    skill: (topic.legacySkill as Problem["skill"]) || "add_within_20",
    topicId: topic.id,
    topicLabel: topic.kidLabel,
    prompt: item.prompt,
    spoken: item.spoken,
    answer: 0,
    answerText: item.answerText ?? item.input.expectedAnswer,
    input: item.input,
    difficulty: item.difficulty,
    hint: item.hint,
    visual: item.visual,
    helpVisual: item.helpVisual,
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
