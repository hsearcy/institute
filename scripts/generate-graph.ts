#!/usr/bin/env bun
// scripts/generate-graph.ts
// Standalone Bun CLI for validating, generating, and expanding Institute
// Custom Knowledge Graph curriculum packs (data/graphs/<graphId>.json) or
// posting generation requests to a running Institute server.
import { readdir, stat } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";
import {
  CompareMirrorColumnSchema,
  CurriculumItemSeedSchema,
  CurriculumPackFileSchema,
  DEFAULT_ADULT_MASTERY_RULES,
  repairTopicDag,
  validateTopicDag,
  type CurriculumItemSeed,
  type CurriculumPackFile,
  type CurriculumSource,
} from "../shared/src/curriculum.ts";
import { TopicSchema, type Topic } from "../shared/src/topics.ts";

const EM_EN_DASH_RE = /[\u2014\u2013]/;
const DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com";
const DEFAULT_GEMINI_MODEL = "gemini-helium";
const DEFAULT_SERVER_URL = "http://localhost:8787";
const MAX_SOURCE_CHARS = 36_000;
const MAX_TOTAL_SOURCE_CHARS = 90_000;

export interface CliOptions {
  help: boolean;
  validatePath?: string;
  topic?: string;
  title?: string;
  graphId?: string;
  subgraphId?: string;
  goal: string;
  depth: "intro" | "undergrad" | "advanced";
  nodes: number;
  itemsPerTopic: number;
  research: boolean;
  sources: string[];
  urls: string[];
  outPath?: string;
  postUrl?: string;
  model?: string;
  dryRun: boolean;
  minItemsPerTopic: number;
}

export interface PackValidationReport {
  valid: boolean;
  graphId?: string;
  topicCount: number;
  itemCount: number;
  readySubgraphs: number;
  totalSubgraphs: number;
  visualCardRatio: number;
  compareMirrorCount: number;
  tieredTopicCount: number;
  visualPlanCount: number;
  rootIds: string[];
  errors: string[];
  warnings: string[];
}

export function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "custom_graph";
}

export function sanitizeNoDashes(text: string): string {
  return text
    .replace(/\s*[\u2014\u2013]\s*/g, ", ")
    .replace(/,\s*,/g, ",");
}

export function sanitizeDeep<T>(value: T): T {
  if (typeof value === "string") return sanitizeNoDashes(value) as T;
  if (Array.isArray(value)) return value.map((v) => sanitizeDeep(v)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = sanitizeDeep(v);
    }
    return out as T;
  }
  return value;
}

export function stripMarkdownFrontmatter(md: string): string {
  const trimmed = md.replace(/^\uFEFF/, "");
  if (!trimmed.startsWith("---\n") && !trimmed.startsWith("---\r\n")) return trimmed;
  const endIdx = trimmed.indexOf("\n---", 4);
  if (endIdx === -1) return trimmed;
  const after = trimmed.indexOf("\n", endIdx + 4);
  return after === -1 ? "" : trimmed.slice(after + 1).trim();
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function parseCliArgs(argv: readonly string[]): CliOptions {
  const opts: CliOptions = {
    help: false,
    goal: "",
    depth: "undergrad",
    nodes: 24,
    itemsPerTopic: 3,
    research: false,
    sources: [],
    urls: [],
    dryRun: false,
    minItemsPerTopic: 3,
  };

  let explicitNodes = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${arg}`);
      return argv[++i]!;
    };

    switch (arg) {
      case "-h":
      case "--help":
        opts.help = true;
        break;
      case "--validate":
        opts.validatePath = next();
        break;
      case "--topic":
      case "--subject":
        opts.topic = next();
        break;
      case "--title":
        opts.title = next();
        break;
      case "--graph":
        opts.graphId = next();
        break;
      case "--subgraph":
        opts.subgraphId = next();
        break;
      case "--goal":
        opts.goal = next();
        break;
      case "--depth": {
        const d = next();
        if (d !== "intro" && d !== "undergrad" && d !== "advanced") {
          throw new Error(`Invalid --depth "${d}". Expected intro, undergrad, or advanced.`);
        }
        opts.depth = d;
        break;
      }
      case "--nodes": {
        const n = Number(next());
        if (!Number.isInteger(n) || n < 4 || n > 80) {
          throw new Error(`Invalid --nodes value. Expected integer between 4 and 80.`);
        }
        opts.nodes = n;
        explicitNodes = true;
        break;
      }
      case "--items-per-topic": {
        const n = Number(next());
        if (!Number.isInteger(n) || n < 1 || n > 8) {
          throw new Error(`Invalid --items-per-topic value. Expected integer between 1 and 8.`);
        }
        opts.itemsPerTopic = n;
        break;
      }
      case "--min-items": {
        const n = Number(next());
        if (!Number.isInteger(n) || n < 1 || n > 10) {
          throw new Error(`Invalid --min-items value. Expected integer between 1 and 10.`);
        }
        opts.minItemsPerTopic = n;
        break;
      }
      case "--research":
        opts.research = true;
        break;
      case "--no-research":
        opts.research = false;
        break;
      case "--source":
        opts.sources.push(next());
        break;
      case "--url":
        opts.urls.push(next());
        break;
      case "--out":
        opts.outPath = next();
        break;
      case "--post": {
        const peek = argv[i + 1];
        if (peek && !peek.startsWith("-")) {
          opts.postUrl = next();
        } else {
          opts.postUrl = DEFAULT_SERVER_URL;
        }
        break;
      }
      case "--model":
        opts.model = next();
        break;
      case "--dry-run":
        opts.dryRun = true;
        break;
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (!explicitNodes && !opts.subgraphId) {
    opts.nodes = 36;
  }
  return opts;
}

export async function ingestLocalSource(inputPath: string): Promise<CurriculumSource[]> {
  const abs = resolve(inputPath);
  const info = await stat(abs);
  const allowedExts = new Set([".md", ".txt", ".markdown", ".json"]);
  const found: CurriculumSource[] = [];

  const readOne = async (filePath: string) => {
    const ext = extname(filePath).toLowerCase();
    if (!allowedExts.has(ext)) return;
    const raw = await Bun.file(filePath).text();
    const cleaned = ext === ".md" || ext === ".markdown" ? stripMarkdownFrontmatter(raw) : raw.trim();
    if (!cleaned) return;
    found.push({
      type: "file",
      label: basename(filePath).slice(0, 160),
      uri: filePath.slice(0, 600),
      content: sanitizeNoDashes(cleaned).slice(0, MAX_SOURCE_CHARS),
      addedAt: Date.now(),
    });
  };

  if (info.isFile()) {
    await readOne(abs);
  } else if (info.isDirectory()) {
    const walk = async (dir: string, depth: number) => {
      if (depth > 4 || found.length >= 25) return;
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith(".")) continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          await walk(full, depth + 1);
        } else if (entry.isFile()) {
          await readOne(full);
        }
        if (found.length >= 25) break;
      }
    };
    await walk(abs, 0);
  }
  return found;
}

export async function ingestUrlSource(url: string): Promise<CurriculumSource> {
  const resp = await fetch(url, {
    headers: { "User-Agent": "Institute-GraphGenerator/1.0" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${resp.status}`);
  }
  const contentType = resp.headers.get("content-type") ?? "";
  const raw = await resp.text();
  const text = contentType.includes("html") ? stripHtmlToText(raw) : raw.trim();
  const host = new URL(url).hostname;
  return {
    type: "url",
    label: `${host} source`.slice(0, 160),
    uri: url.slice(0, 600),
    content: sanitizeNoDashes(text).slice(0, MAX_SOURCE_CHARS),
    addedAt: Date.now(),
  };
}

export function lintAndFixTopicTiers(topics: readonly Topic[]): Topic[] {
  const byId = new Map(topics.map((t) => [t.id, { ...t }]));
  const memo = new Map<string, 0 | 1 | 2 | 3>();
  const visiting = new Set<string>();

  const computeTier = (id: string): 0 | 1 | 2 | 3 => {
    if (memo.has(id)) return memo.get(id)!;
    const topic = byId.get(id);
    if (!topic) return 0;
    if (visiting.has(id)) return topic.tier ?? 0;
    visiting.add(id);

    let maxPrereqTier = 0;
    for (const p of topic.prereqs) {
      if (byId.has(p)) {
        maxPrereqTier = Math.max(maxPrereqTier, computeTier(p));
      }
    }
    visiting.delete(id);

    const rawTier = topic.tier ?? (topic.prereqs.length === 0 ? 0 : Math.min(3, maxPrereqTier));
    const fixed = Math.min(3, Math.max(rawTier, maxPrereqTier)) as 0 | 1 | 2 | 3;
    memo.set(id, fixed);
    return fixed;
  };

  return topics.map((t) => ({
    ...t,
    tier: computeTier(t.id),
  }));
}

export function validatePackObject(
  raw: unknown,
  rawText?: string,
  opts: { minItemsPerTopic?: number; maxPromptLen?: number } = {},
): PackValidationReport {
  const minItemsPerTopic = opts.minItemsPerTopic ?? 3;
  const maxPromptLen = opts.maxPromptLen ?? 240;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (rawText && EM_EN_DASH_RE.test(rawText)) {
    const matches = rawText.match(/[\u2014\u2013]/g) ?? [];
    errors.push(`Found ${matches.length} forbidden em/en dash character(s) in pack text.`);
  }

  const parsed = CurriculumPackFileSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues.slice(0, 25)) {
      errors.push(`Schema error at ${issue.path.join(".") || "<root>"}: ${issue.message}`);
    }
    return {
      valid: false,
      topicCount: 0,
      itemCount: 0,
      readySubgraphs: 0,
      totalSubgraphs: 0,
      visualCardRatio: 0,
      compareMirrorCount: 0,
      tieredTopicCount: 0,
      visualPlanCount: 0,
      rootIds: [],
      errors,
      warnings,
    };
  }

  const pack = parsed.data;
  const topicIds = new Set<string>();
  const topicById = new Map<string, Topic>();
  const keyStructuresByTopic = new Map<string, Map<string, { occludable: boolean }>>();
  let tieredTopicCount = 0;
  let visualPlanCount = 0;

  for (const t of pack.topics) {
    if (topicIds.has(t.id)) {
      errors.push(`Duplicate topic id: ${t.id}`);
    }
    topicIds.add(t.id);
    topicById.set(t.id, t);
    if (t.tier !== undefined) tieredTopicCount++;
    if (t.visualPlan) {
      visualPlanCount++;
      const ksMap = new Map<string, { occludable: boolean }>();
      for (const ks of t.visualPlan.keyStructures) {
        if (ksMap.has(ks.id)) {
          errors.push(`Topic "${t.id}" visualPlan has duplicate keyStructure id "${ks.id}".`);
        }
        ksMap.set(ks.id, { occludable: ks.occludable !== false });
      }
      keyStructuresByTopic.set(t.id, ksMap);
    }
    if (!t.keyConcepts || t.keyConcepts.length === 0) {
      warnings.push(`Topic ${t.id} has no keyConcepts.`);
    }
    if (!t.misconceptions || t.misconceptions.length === 0) {
      warnings.push(`Topic ${t.id} has no misconceptions.`);
    }
    for (const hp of t.helpPrereqs) {
      if (!pack.topics.some((candidate) => candidate.id === hp)) {
        errors.push(`Topic ${t.id} references unknown helpPrereq: ${hp}`);
      }
    }
  }

  // Tier 0..3 monotonic ramp linting
  if (tieredTopicCount > 0) {
    if (tieredTopicCount < pack.topics.length) {
      warnings.push(
        `Only ${tieredTopicCount}/${pack.topics.length} topics define an explicit tier (0 to 3).`,
      );
    }
    const hasTierZero = pack.topics.some((t) => t.tier === 0);
    if (!hasTierZero) {
      errors.push("Tiered pack has no Tier 0 foundation topics.");
    }
    for (const t of pack.topics) {
      if (t.tier === undefined) continue;
      for (const p of t.prereqs) {
        const prereq = topicById.get(p);
        if (prereq && prereq.tier !== undefined && t.tier < prereq.tier) {
          errors.push(
            `Tier monotonicity violation: topic "${t.id}" (tier ${t.tier}) depends on "${p}" (tier ${prereq.tier}).`,
          );
        }
      }
    }
  }

  // Spatial zoomParentId integrity and cycle detection
  for (const t of pack.topics) {
    if (!t.zoomParentId) continue;
    if (t.zoomParentId === t.id) {
      errors.push(`Topic "${t.id}" has self-referencing zoomParentId.`);
      continue;
    }
    if (!topicIds.has(t.zoomParentId)) {
      errors.push(`Topic "${t.id}" references unknown zoomParentId "${t.zoomParentId}".`);
      continue;
    }
    const visited = new Set<string>([t.id]);
    let curr: string | undefined = t.zoomParentId;
    while (curr) {
      if (visited.has(curr)) {
        errors.push(`Spatial zoom cycle detected involving topic "${t.id}".`);
        break;
      }
      visited.add(curr);
      curr = topicById.get(curr)?.zoomParentId;
    }
  }

  const dag = validateTopicDag(pack.topics);
  if (!dag.valid) {
    if (dag.cycles.length > 0) {
      errors.push(`DAG contains ${dag.cycles.length} cycle(s): ${dag.cycles.map((c) => c.join(" -> ")).join("; ")}`);
    }
    if (dag.danglingPrereqs.length > 0) {
      errors.push(
        `DAG contains ${dag.danglingPrereqs.length} dangling prereq(s): ` +
          dag.danglingPrereqs.slice(0, 8).map((d) => `${d.topicId} -> ${d.missingId}`).join(", "),
      );
    }
    if (dag.rootIds.length === 0 && pack.topics.length > 0) {
      errors.push("DAG has no root nodes (every topic has prerequisites).");
    }
  }

  // Check subgraph topic counts
  const topicsBySubgraph = new Map<string, number>();
  for (const t of pack.topics) {
    const sg = t.subgraphId ?? "";
    topicsBySubgraph.set(sg, (topicsBySubgraph.get(sg) ?? 0) + 1);
  }
  const subgraphIds = new Set(pack.subgraphs.map((s) => s.id));
  for (const sg of pack.subgraphs) {
    const actual = topicsBySubgraph.get(sg.id) ?? 0;
    if (sg.topicCount !== actual) {
      errors.push(`Subgraph "${sg.id}" declares topicCount=${sg.topicCount} but has ${actual} topic(s).`);
    }
    if (sg.status === "ready" && actual === 0) {
      errors.push(`Subgraph "${sg.id}" has status="ready" but 0 topics.`);
    }
  }
  for (const t of pack.topics) {
    if (t.subgraphId && subgraphIds.size > 0 && !subgraphIds.has(t.subgraphId)) {
      errors.push(`Topic ${t.id} references undeclared subgraphId "${t.subgraphId}".`);
    }
  }

  // Check item coverage and integrity
  const itemsByTopic = new Map<string, CurriculumItemSeed[]>();
  let visualCount = 0;
  let compareMirrorCount = 0;
  for (let i = 0; i < pack.items.length; i++) {
    const item = pack.items[i]!;
    if (!topicIds.has(item.topicId)) {
      errors.push(`Item #${i} references unknown topicId "${item.topicId}".`);
    }
    const list = itemsByTopic.get(item.topicId) ?? [];
    list.push(item);
    itemsByTopic.set(item.topicId, list);

    if (item.prompt.length > maxPromptLen) {
      errors.push(`Item #${i} (${item.topicId}) prompt exceeds ${maxPromptLen} chars (${item.prompt.length}).`);
    }
    if (item.visual?.kind === "concept_card") {
      visualCount++;
    } else if (item.visual?.kind === "interactive_sim" && item.visual.archetype === "compare_mirror") {
      const cols = item.visual.params.columns;
      if (!Array.isArray(cols) || cols.length < 2 || cols.length > 4) {
        errors.push(
          `Item #${i} (${item.topicId}) compare_mirror visual must have 2 to 4 columns in params.columns.`,
        );
      } else {
        let allValid = true;
        for (let c = 0; c < cols.length; c++) {
          const colCheck = CompareMirrorColumnSchema.safeParse(cols[c]);
          if (!colCheck.success) {
            errors.push(
              `Item #${i} (${item.topicId}) compare_mirror visual has invalid params.columns[${c}]: ${colCheck.error.issues[0]?.message ?? "invalid"}`,
            );
            allValid = false;
          }
        }
        if (allValid) compareMirrorCount++;
      }
    }

    // Occlusion & knockout target integrity against topic visualPlan.keyStructures
    if (item.occlusionTargetIds && item.occlusionTargetIds.length > 0) {
      const ksMap = keyStructuresByTopic.get(item.topicId);
      if (!ksMap) {
        errors.push(`Item #${i} (${item.topicId}) specifies occlusionTargetIds but topic has no visualPlan.`);
      } else {
        for (const targetId of item.occlusionTargetIds) {
          const ks = ksMap.get(targetId);
          if (!ks) {
            errors.push(
              `Item #${i} (${item.topicId}) occlusionTargetId "${targetId}" not found in topic visualPlan.keyStructures.`,
            );
          } else if (!ks.occludable) {
            errors.push(
              `Item #${i} (${item.topicId}) occlusionTargetId "${targetId}" is marked occludable=false.`,
            );
          }
        }
      }
    }
    if (item.knockoutTargetIds && item.knockoutTargetIds.length > 0) {
      const ksMap = keyStructuresByTopic.get(item.topicId);
      if (!ksMap) {
        errors.push(`Item #${i} (${item.topicId}) specifies knockoutTargetIds but topic has no visualPlan.`);
      } else {
        for (const targetId of item.knockoutTargetIds) {
          if (!ksMap.has(targetId)) {
            errors.push(
              `Item #${i} (${item.topicId}) knockoutTargetId "${targetId}" not found in topic visualPlan.keyStructures.`,
            );
          }
        }
      }
    }

    const optionValues = new Set(item.input.fallbackOptions.map((o) => o.value));
    if (!optionValues.has(item.input.fallbackCorrectValue)) {
      errors.push(
        `Item #${i} (${item.topicId}) fallbackCorrectValue "${item.input.fallbackCorrectValue}" not found in fallbackOptions.`,
      );
    }
    if (optionValues.size !== item.input.fallbackOptions.length) {
      errors.push(`Item #${i} (${item.topicId}) contains duplicate fallbackOption values.`);
    }
    if (item.input.fallbackOptions.length !== 4) {
      warnings.push(`Item #${i} (${item.topicId}) has ${item.input.fallbackOptions.length} fallbackOptions (4 recommended).`);
    }
  }

  for (const t of pack.topics) {
    const count = itemsByTopic.get(t.id)?.length ?? 0;
    if (count < minItemsPerTopic) {
      errors.push(`Topic "${t.id}" has only ${count} item(s); minimum required is ${minItemsPerTopic}.`);
    }
  }

  const readySubgraphs = pack.subgraphs.filter((s) => s.status === "ready").length;
  const visualCardRatio = pack.items.length > 0 ? visualCount / pack.items.length : 0;

  return {
    valid: errors.length === 0,
    graphId: pack.graphId,
    topicCount: pack.topics.length,
    itemCount: pack.items.length,
    readySubgraphs,
    totalSubgraphs: pack.subgraphs.length,
    visualCardRatio,
    compareMirrorCount,
    tieredTopicCount,
    visualPlanCount,
    rootIds: dag.rootIds,
    errors,
    warnings,
  };
}

export async function validatePackFile(
  packPath: string,
  opts: { minItemsPerTopic?: number; maxPromptLen?: number } = {},
): Promise<PackValidationReport> {
  const text = await Bun.file(packPath).text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return {
      valid: false,
      topicCount: 0,
      itemCount: 0,
      readySubgraphs: 0,
      totalSubgraphs: 0,
      visualCardRatio: 0,
      compareMirrorCount: 0,
      tieredTopicCount: 0,
      visualPlanCount: 0,
      rootIds: [],
      errors: [`Invalid JSON in ${packPath}: ${(err as Error).message}`],
      warnings: [],
    };
  }
  return validatePackObject(parsed, text, opts);
}

export function mergeSubgraphIntoPack(
  existing: CurriculumPackFile,
  subgraphId: string,
  newTopics: Topic[],
  newItems: CurriculumItemSeed[],
  addedSources: CurriculumSource[],
): CurriculumPackFile {
  const keptTopics = existing.topics.filter((t) => t.subgraphId !== subgraphId);
  const removedTopicIds = new Set(
    existing.topics.filter((t) => t.subgraphId === subgraphId).map((t) => t.id),
  );
  const keptItems = existing.items.filter((it) => !removedTopicIds.has(it.topicId));

  const mergedTopics = repairTopicDag([...keptTopics, ...newTopics]);
  const mergedTopicIds = new Set(mergedTopics.map((t) => t.id));
  const mergedItems = [...keptItems, ...newItems].filter((it) => mergedTopicIds.has(it.topicId));

  const now = Date.now();
  const hasSubgraph = existing.subgraphs.some((s) => s.id === subgraphId);
  const subgraphs = hasSubgraph
    ? existing.subgraphs.map((s) =>
        s.id === subgraphId
          ? {
              ...s,
              status: "ready" as const,
              topicCount: newTopics.length,
              generatedAt: now,
              sources: [...s.sources, ...addedSources],
            }
          : s,
      )
    : [
        ...existing.subgraphs,
        {
          id: subgraphId,
          title: subgraphId.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          description: "",
          prereqSubgraphIds: [],
          status: "ready" as const,
          topicCount: newTopics.length,
          sources: addedSources,
          generatedAt: now,
        },
      ];

  const sourceLabels = new Set(existing.sources.map((s) => `${s.type}:${s.label}:${s.uri ?? ""}`));
  const mergedSources = [...existing.sources];
  for (const src of addedSources) {
    const key = `${src.type}:${src.label}:${src.uri ?? ""}`;
    if (!sourceLabels.has(key)) {
      sourceLabels.add(key);
      mergedSources.push(src);
    }
  }

  return CurriculumPackFileSchema.parse(
    sanitizeDeep({
      ...existing,
      sources: mergedSources,
      subgraphs,
      topics: mergedTopics,
      items: mergedItems,
    }),
  );
}

interface GeminiCallOptions {
  apiKey: string;
  baseUrl: string;
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  googleSearch?: boolean;
  jsonMode?: boolean;
}

async function callGemini(opts: GeminiCallOptions): Promise<string> {
  const url = `${opts.baseUrl.replace(/\/+$/, "")}/v1beta/models/${encodeURIComponent(opts.model)}:generateContent`;
  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: opts.maxTokens,
  };
  if (opts.jsonMode && !opts.googleSearch) {
    generationConfig.responseMimeType = "application/json";
  }

  const payload: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: [{ role: "user", parts: [{ text: opts.user }] }],
    generationConfig,
  };
  if (opts.googleSearch) {
    payload.tools = [{ google_search: {} }];
  }

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": opts.apiKey,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(90_000),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`Gemini HTTP ${resp.status}: ${errText.slice(0, 300)}`);
  }
  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }
  return text;
}

function extractJsonBlock(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  return JSON.parse(candidate);
}

async function postToServer(opts: CliOptions, sources: CurriculumSource[]): Promise<void> {
  const baseUrl = (opts.postUrl ?? DEFAULT_SERVER_URL).replace(/\/+$/, "");
  const topicName = opts.topic ?? opts.title;
  if (!topicName && !opts.subgraphId) {
    throw new Error("Provide --topic (for a new graph) or --graph and --subgraph (for subgraph expansion).");
  }

  if (opts.graphId && opts.subgraphId) {
    const endpoint = `${baseUrl}/graphs/${encodeURIComponent(opts.graphId)}/subgraphs/${encodeURIComponent(opts.subgraphId)}/generate`;
    const body = {
      sources,
      webResearch: opts.research,
      depth: opts.depth,
      targetNodeCount: opts.nodes,
      goal: opts.goal || undefined,
    };
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const text = await resp.text();
    if (!resp.ok) throw new Error(`Server POST ${endpoint} failed (${resp.status}): ${text.slice(0, 300)}`);
    console.log(`Server generated subgraph "${opts.subgraphId}" in graph "${opts.graphId}":`);
    console.log(text.slice(0, 600));
    return;
  }

  const endpoint = `${baseUrl}/graphs/generate`;
  const body = {
    title: opts.title ?? topicName!,
    subject: topicName!,
    goal: opts.goal,
    depth: opts.depth,
    webResearch: opts.research,
    targetNodeCount: opts.nodes,
    sources,
  };
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await resp.text();
  if (!resp.ok) throw new Error(`Server POST ${endpoint} failed (${resp.status}): ${text.slice(0, 300)}`);
  console.log(`Server generated graph "${body.title}":`);
  console.log(text.slice(0, 600));
}

async function generateWithGemini(opts: CliOptions, sources: CurriculumSource[]): Promise<CurriculumPackFile> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in environment. Set GEMINI_API_KEY or use --post to call a running server.");
  }
  const baseUrl = process.env.GEMINI_BASE_URL?.trim() || DEFAULT_GEMINI_BASE_URL;
  const model = opts.model || process.env.TUTOR_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  const subject = opts.topic ?? opts.title;
  if (!subject) throw new Error("Missing required --topic <name>.");

  const graphId = opts.graphId ? slugifyId(opts.graphId) : slugifyId(subject);
  const subgraphId = opts.subgraphId ? slugifyId(opts.subgraphId) : slugifyId(subject);
  const title = opts.title ?? subject;

  const sourceBundle = sources
    .map((s) => `### Source: ${s.label} (${s.type})\n${s.content ?? ""}`)
    .join("\n\n")
    .slice(0, MAX_TOTAL_SOURCE_CHARS);

  let researchBrief = "";
  if (opts.research) {
    console.log(`[1/3] Researching "${subject}" with Gemini Google Search grounding (${model})...`);
    researchBrief = sanitizeNoDashes(
      await callGemini({
        apiKey,
        baseUrl,
        model,
        googleSearch: true,
        maxTokens: 4096,
        system:
          "You are a senior curriculum designer and domain expert. Produce a rigorous, authoritative curriculum outline with core domains, atomic skill topics, prerequisite dependencies, molecular or formal mechanisms, and common learner misconceptions. Never use em-dashes or en-dashes.",
        user: [
          `Subject: ${subject}`,
          opts.goal ? `Learner goal: ${opts.goal}` : "",
          `Depth: ${opts.depth}`,
          `Target atomic topics: ${opts.nodes}`,
          sourceBundle ? `Reference notes:\n${sourceBundle.slice(0, 20_000)}` : "",
          "Synthesize a clear domain breakdown (4 to 6 domains), exact prerequisite ordering, key mechanisms, and classic misconceptions.",
        ]
          .filter(Boolean)
          .join("\n\n"),
      }),
    );
    sources.push({
      type: "web_research",
      label: `Gemini web research: ${subject}`.slice(0, 160),
      content: researchBrief.slice(0, MAX_SOURCE_CHARS),
      addedAt: Date.now(),
    });
  }

  console.log(`[2/3] Synthesizing ${opts.nodes}-topic prerequisite DAG for "${subject}"...`);
  const idPrefix = `${graphId.slice(0, 6)}_${subgraphId.slice(0, 6)}_`;
  const topicRaw = await callGemini({
    apiKey,
    baseUrl,
    model,
    jsonMode: true,
    maxTokens: 16_000,
    system:
      "Return ONLY valid JSON matching { topics: Topic[] }. Never use em-dashes or en-dashes in any string. Every topic must include tier (0=intuitive foundation, 1=core structures, 2=mechanistic pathway, 3=integration/pathology, strictly monotonic so tier(node) >= max(tier(prereqs))), scaleLevel, zoomParentId, zoomLabel, visualPlan (archetype, plateMode: 'art_plate', 3 to 5 keyStructures with { id, label, role, occludable: true }, mentalModelHook), keyConcepts, misconceptions, and an acyclic prerequisite DAG with 3 to 5 root nodes at tier 0.",
    user: [
      `Create ${opts.nodes} atomic topics for subject "${subject}" (subgraphId: "${subgraphId}", depth: ${opts.depth}).`,
      opts.goal ? `Goal: ${opts.goal}` : "",
      `Use snake_case topic ids starting with "${idPrefix}".`,
      `Organize topics across 4 to 6 clear domains with a smooth Tier 0 to Tier 3 difficulty ramp.`,
      `Required fields per topic: id, name, kidLabel (short display title), domain, ageRange: [18, 99], description, evidence (2 to 3 strings), assessmentPrompt, legacySkill: "add_within_20", gen: { kind: "concept", subgraphId: "${subgraphId}" }, fluentMs: null, prereqs (array of topic ids), helpPrereqs (array of topic ids), subgraphId: "${subgraphId}", keyConcepts (3 to 5 strings), misconceptions (2 to 3 strings), tier (0|1|2|3), scaleLevel ("atomic"|"molecular"|"macromolecular"|"organelle"|"cellular"|"tissue"|"organ"|"system"|"organism"), zoomParentId (optional parent topic id one scale level up), zoomLabel (short spatial crumb label), visualPlan: { archetype ("anatomical_plate"|"pathway_flow"|"contrast_pair"|"cycle_loop"|"gradient_transport"|"dose_kinetics_curve"), plateMode: "art_plate", keyStructures: [{ id, label, role, occludable: true }], mentalModelHook }.`,
      researchBrief ? `Research brief:\n${researchBrief}` : "",
      sourceBundle ? `Ingested sources:\n${sourceBundle.slice(0, 24_000)}` : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
  });

  const topicObj = extractJsonBlock(topicRaw) as { topics?: unknown[] };
  if (!Array.isArray(topicObj?.topics) || topicObj.topics.length === 0) {
    throw new Error("Model failed to return a non-empty topics array.");
  }
  const parsedTopics: Topic[] = lintAndFixTopicTiers(
    repairTopicDag(
      topicObj.topics.map((t) =>
        TopicSchema.parse(
          sanitizeDeep({
            ...(t as Record<string, unknown>),
            subgraphId,
            legacySkill: "add_within_20",
            fluentMs: null,
            ageRange: [18, 99],
            gen: { kind: "concept", subgraphId },
          }),
        ),
      ),
    ),
  );

  console.log(`[3/3] Generating ${opts.itemsPerTopic} active-recall items per topic (${parsedTopics.length} topics)...`);
  const allItems: CurriculumItemSeed[] = [];
  const batchSize = 6;
  for (let start = 0; start < parsedTopics.length; start += batchSize) {
    const batch = parsedTopics.slice(start, start + batchSize);
    const itemsRaw = await callGemini({
      apiKey,
      baseUrl,
      model,
      jsonMode: true,
      maxTokens: 14_000,
      system:
        "Return ONLY valid JSON matching { items: CurriculumItemSeed[] }. Never use em-dashes or en-dashes. Every prompt must be under 240 chars, test mechanism or causality, carry an accurate itemKind ('occlusion' | 'contrast' | 'perturbation' | 'synthesis' | 'recall'), reference valid keyStructure ids via occlusionTargetIds (on occlusion items) or knockoutTargetIds (on perturbation items), have a crisp 1 to 6 word expectedAnswer, rich acceptedAnswers, a clear rubric, and 4 realistic misconception-based fallbackOptions with matching fallbackCorrectValue. Include a concept_card visual on at least half of items and interactive_sim (archetype: 'compare_mirror') on key contrast items.",
      user: [
        `Generate exactly ${opts.itemsPerTopic} items for each of these topics (spread difficulties around 0.3, 0.55, 0.8 and spread itemKind across occlusion, contrast/recall, and perturbation/synthesis):`,
        JSON.stringify(
          batch.map((t) => ({
            id: t.id,
            name: t.name,
            domain: t.domain,
            tier: t.tier,
            description: t.description,
            keyConcepts: t.keyConcepts,
            misconceptions: t.misconceptions,
            keyStructureIds: (t.visualPlan?.keyStructures ?? []).map((k) => ({ id: k.id, label: k.label })),
          })),
          null,
          2,
        ),
        `Schema per item: { topicId, difficulty, itemKind, occlusionTargetIds?: string[], knockoutTargetIds?: string[], prompt (<=240 chars), spoken, hint, answerText, visual?: { kind: "concept_card", badge?, title, steps?: string[], facts?: [{ label, value }], note? } | { kind: "interactive_sim", archetype: "compare_mirror", mode: "explore", badge?, title, subtitle?, params: { columns: [{ title, badge?, accent?, rows: [{ label, value, highlight? }] }] } }, input: { kind: "free_text", expectedAnswer, acceptedAnswers: string[], rubric, placeholder, fallbackOptions: [{ value, label, sublabel }], fallbackCorrectValue } }.`,
      ].join("\n\n"),
    });

    const parsedBatch = extractJsonBlock(itemsRaw) as { items?: unknown[] };
    if (Array.isArray(parsedBatch?.items)) {
      for (const rawItem of parsedBatch.items) {
        const checked = CurriculumItemSeedSchema.safeParse(sanitizeDeep(rawItem));
        if (checked.success) {
          allItems.push(checked.data);
        }
      }
    }
  }

  const outPath = resolve(opts.outPath ?? `data/graphs/${graphId}.json`);
  const existingFile = Bun.file(outPath);
  if (await existingFile.exists()) {
    const existingPack = CurriculumPackFileSchema.parse(JSON.parse(await existingFile.text()));
    return mergeSubgraphIntoPack(existingPack, subgraphId, parsedTopics, allItems, sources);
  }

  const now = Date.now();
  return CurriculumPackFileSchema.parse(
    sanitizeDeep({
      graphId,
      title,
      subject,
      description: opts.goal || `Custom knowledge graph for ${title}.`,
      audience: "adult",
      masteryRules: DEFAULT_ADULT_MASTERY_RULES,
      sources,
      subgraphs: [
        {
          id: subgraphId,
          title,
          description: opts.goal || `Core concepts and mechanisms in ${title}.`,
          prereqSubgraphIds: [],
          status: "ready",
          topicCount: parsedTopics.length,
          tier: 0,
          sources,
          generatedAt: now,
        },
      ],
      topics: parsedTopics,
      items: allItems,
    }),
  );
}

function printUsage(): void {
  console.log(`Usage:
  Validate an existing curriculum pack:
    bun run scripts/generate-graph.ts --validate data/graphs/biomedical_science.json [--min-items 3]

  Generate or expand a curriculum pack locally with Gemini:
    bun run scripts/generate-graph.ts --topic "Biochemistry" --graph biomedical_science --subgraph biochemistry --research --source ./notes.md --url https://example.com
    bun run scripts/generate-graph.ts --topic "Distributed Systems" --goal "Design fault-tolerant services" --depth undergrad --research

  Post generation directly to a running Institute server:
    bun run scripts/generate-graph.ts --topic "Biochemistry" --graph biomedical_science --subgraph biochemistry --research --post http://localhost:8787

Options:
  --validate <path>         Validate pack schema, DAG, dash rules, and item coverage
  --topic <name>            Subject or topic name to generate
  --title <name>            Optional display title (defaults to --topic)
  --graph <id>              Target graphId (merges if data/graphs/<id>.json exists)
  --subgraph <id>           Target subgraphId inside the graph
  --goal <text>             Learner goal to steer depth and emphasis
  --depth <level>           intro | undergrad | advanced (default: undergrad)
  --nodes <n>               Target topic count (default: 36 new graph, 24 subgraph)
  --items-per-topic <n>     Recall items to generate per topic (default: 3)
  --min-items <n>           Minimum items per topic for --validate (default: 3)
  --research                Enable Gemini Google Search grounding before synthesis
  --source <path>           Local markdown/text file or directory to ingest (repeatable)
  --url <url>               Web URL to fetch and ingest (repeatable)
  --out <path>              Output JSON path (default: data/graphs/<graphId>.json)
  --post [url]              POST request to Institute server (default: http://localhost:8787)
  --model <name>            Override Gemini model (default: TUTOR_MODEL or gemini-helium)
  --dry-run                 Ingest sources and print plan without calling Gemini or writing
  -h, --help                Show this help`);
}

async function main(): Promise<void> {
  const opts = parseCliArgs(Bun.argv.slice(2));
  if (opts.help || Bun.argv.length <= 2) {
    printUsage();
    return;
  }

  if (opts.validatePath) {
    const report = await validatePackFile(resolve(opts.validatePath), {
      minItemsPerTopic: opts.minItemsPerTopic,
    });
    console.log(
      `Pack "${report.graphId ?? opts.validatePath}": ` +
        `${report.topicCount} topics (${report.tieredTopicCount} tiered, ${report.visualPlanCount} visualPlans), ` +
        `${report.itemCount} items, ` +
        `${report.readySubgraphs}/${report.totalSubgraphs} ready subgraphs, ` +
        `${Math.round(report.visualCardRatio * 100)}% concept_card visuals, ` +
        `${report.compareMirrorCount} compare_mirror sims, ` +
        `${report.rootIds.length} root nodes.`,
    );
    for (const w of report.warnings) {
      console.warn(`  [warn] ${w}`);
    }
    for (const e of report.errors) {
      console.error(`  [error] ${e}`);
    }
    if (!report.valid) {
      process.exit(1);
    }
    console.log("Validation passed.");
    return;
  }

  const ingestedSources: CurriculumSource[] = [];
  for (const srcPath of opts.sources) {
    const loaded = await ingestLocalSource(srcPath);
    ingestedSources.push(...loaded);
  }
  for (const url of opts.urls) {
    ingestedSources.push(await ingestUrlSource(url));
  }

  if (opts.dryRun) {
    console.log(
      JSON.stringify(
        {
          mode: opts.postUrl ? "post" : "local_gemini",
          topic: opts.topic,
          graphId: opts.graphId ?? (opts.topic ? slugifyId(opts.topic) : undefined),
          subgraphId: opts.subgraphId ?? (opts.topic ? slugifyId(opts.topic) : undefined),
          depth: opts.depth,
          nodes: opts.nodes,
          itemsPerTopic: opts.itemsPerTopic,
          research: opts.research,
          ingestedSourceCount: ingestedSources.length,
          ingestedSourceLabels: ingestedSources.map((s) => s.label),
        },
        null,
        2,
      ),
    );
    return;
  }

  if (opts.postUrl) {
    await postToServer(opts, ingestedSources);
    return;
  }

  const pack = await generateWithGemini(opts, ingestedSources);
  const outPath = resolve(opts.outPath ?? `data/graphs/${pack.graphId}.json`);
  const jsonText = JSON.stringify(pack, null, 2) + "\n";
  await Bun.write(outPath, jsonText);
  const report = validatePackObject(pack, jsonText, { minItemsPerTopic: opts.minItemsPerTopic });
  console.log(
    `Wrote ${outPath}: ${report.topicCount} topics, ${report.itemCount} items, ` +
      `${report.readySubgraphs}/${report.totalSubgraphs} ready subgraphs.`,
  );
  if (!report.valid) {
    for (const e of report.errors) console.error(`  [error] ${e}`);
    process.exit(1);
  }
}

if (import.meta.main) {
  main().catch((err) => {
    console.error(`generate-graph error: ${(err as Error).message}`);
    process.exit(1);
  });
}
