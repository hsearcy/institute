// server/src/graphGenerator.ts — research-backed Custom Knowledge Graph,
// composable subgraph, node expansion, and active-recall item generator.
import type { Database } from "bun:sqlite";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, extname, resolve, sep } from "node:path";
import {
  BridgePrereqSchema,
  CurriculumItemSeedSchema,
  DEFAULT_ADULT_MASTERY_RULES,
  ItemKindSchema,
  MATH_CURRICULUM_ID,
  ScaleLevelSchema,
  TopicVisualPlanSchema,
  repairTopicDag,
  type BridgePrereq,
  type ConceptCardVisual,
  type CurriculumGraphDetail,
  type CurriculumItemSeed,
  type CurriculumSource,
  type CurriculumSubgraph,
  type ExpandNodeRequest,
  type GenerateGraphRequest,
  type GenerateSubgraphRequest,
  type ScaleLevel,
  type Topic,
  type TopicVisualPlan,
} from "@institute/shared";
import { frontierTopics } from "./graph.ts";
import {
  getAllGraphTopicsRaw,
  getGraphDetail,
  sanitizeNoDashes,
  saveConceptItems,
  upsertGraphDetail,
} from "./curriculumGraphs.ts";
import {
  generateTutorText,
  resolveTutorConfig,
  type TutorConfig,
} from "./tutorLlm.ts";

const WORKSPACE_ROOT = resolve(new URL("../..", import.meta.url).pathname);
const VAULT_ROOT = resolve(homedir(), "git", "sons_of_ares");
const ALLOWED_FILE_EXTS = new Set([".md", ".txt", ".markdown"]);
const MAX_SINGLE_SOURCE_CHARS = 12_000;
const MAX_COMBINED_SOURCE_CHARS = 28_000;

function slugify(raw: string, fallback = "topic"): string {
  const s = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return s || fallback;
}

function isWithinRoot(targetRealPath: string, rootDir: string): boolean {
  if (!existsSync(rootDir)) return false;
  try {
    const realRoot = realpathSync(rootDir);
    return targetRealPath === realRoot || targetRealPath.startsWith(realRoot + sep);
  } catch {
    return false;
  }
}

/** Safely read a local `.md` or `.txt` file from the workspace or Obsidian vault. */
export function ingestLocalFile(
  rawPath: string,
  label?: string,
): CurriculumSource {
  const expanded = rawPath.trim().startsWith("~/")
    ? resolve(homedir(), rawPath.trim().slice(2))
    : resolve(WORKSPACE_ROOT, rawPath.trim());
  if (!existsSync(expanded)) {
    throw new Error(`File not found: ${rawPath}`);
  }
  const realTarget = realpathSync(expanded);
  const allowed =
    isWithinRoot(realTarget, WORKSPACE_ROOT) || isWithinRoot(realTarget, VAULT_ROOT);
  if (!allowed) {
    throw new Error("Local file must live inside the workspace or ~/git/sons_of_ares.");
  }
  const ext = extname(realTarget).toLowerCase();
  if (!ALLOWED_FILE_EXTS.has(ext)) {
    throw new Error("Only .md and .txt files are supported for ingestion.");
  }
  const content = readFileSync(realTarget, "utf8").slice(0, MAX_SINGLE_SOURCE_CHARS).trim();
  if (!content) {
    throw new Error("File is empty.");
  }
  return {
    type: "file",
    label: sanitizeNoDashes((label?.trim() || basename(realTarget)).slice(0, 140)),
    uri: realTarget,
    content,
    addedAt: Date.now(),
  };
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchUrlSource(uri: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error(`Invalid URL: ${uri}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs are allowed.");
  }
  const resp = await fetch(parsed.toString(), {
    method: "GET",
    headers: { Accept: "text/html, text/plain, text/markdown;q=0.9" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} fetching ${uri}`);
  }
  const raw = await resp.text();
  const contentType = resp.headers.get("content-type") ?? "";
  const text = contentType.includes("html") ? stripHtmlToText(raw) : raw.trim();
  return text.slice(0, MAX_SINGLE_SOURCE_CHARS);
}

/** Collect and normalize text, URL, local file, and optional Gemini Google Search
 *  web research material into a bounded prompt context + enriched source list. */
export async function collectSourceMaterial(
  sources: readonly CurriculumSource[],
  webResearch: boolean,
  subject: string,
  focus?: string,
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<{ combinedText: string; enrichedSources: CurriculumSource[] }> {
  const enrichedSources: CurriculumSource[] = [];
  const chunks: string[] = [];

  for (const src of sources) {
    try {
      if (src.type === "text" && src.content?.trim()) {
        const clipped = src.content.trim().slice(0, MAX_SINGLE_SOURCE_CHARS);
        enrichedSources.push({ ...src, content: clipped, addedAt: src.addedAt ?? Date.now() });
        chunks.push(`[Source: ${src.label}]\n${clipped}`);
      } else if (src.type === "url" && src.uri) {
        const text = src.content?.trim()
          ? src.content.trim().slice(0, MAX_SINGLE_SOURCE_CHARS)
          : await fetchUrlSource(src.uri);
        if (text) {
          enrichedSources.push({ ...src, content: text, addedAt: src.addedAt ?? Date.now() });
          chunks.push(`[URL Source: ${src.label} (${src.uri})]\n${text}`);
        }
      } else if (src.type === "file") {
        if (src.content?.trim()) {
          const clipped = src.content.trim().slice(0, MAX_SINGLE_SOURCE_CHARS);
          enrichedSources.push({ ...src, content: clipped, addedAt: src.addedAt ?? Date.now() });
          chunks.push(`[File Source: ${src.label}]\n${clipped}`);
        } else if (src.uri) {
          const loaded = ingestLocalFile(src.uri, src.label);
          enrichedSources.push(loaded);
          chunks.push(`[File Source: ${loaded.label}]\n${loaded.content ?? ""}`);
        }
      } else if (src.type === "web_research" && src.content?.trim()) {
        const clipped = src.content.trim().slice(0, MAX_SINGLE_SOURCE_CHARS);
        enrichedSources.push({ ...src, content: clipped });
        chunks.push(`[Research Notes: ${src.label}]\n${clipped}`);
      }
    } catch (e) {
      console.warn(`[graphGenerator] skipping source "${src.label}":`, (e as Error)?.message);
    }
  }

  const hasKey = cfg.provider === "gemini" ? !!cfg.geminiApiKey : !!cfg.anthropicApiKey;
  if (webResearch && hasKey) {
    try {
      const researchPrompt = [
        `Research authoritative curriculum structure for "${subject}".`,
        focus ? `Specific focus / learning goal: ${focus}` : "",
        "Provide:",
        "1. Core domains and prerequisite ordering from foundational mechanisms to integrative concepts.",
        "2. Key mechanisms, pathways, structures, and quantitative or causal relationships.",
        "3. Common learner misconceptions and tricky distinctions to test.",
        "Use plain text with clear headings and zero em dashes or en dashes.",
      ].filter(Boolean).join("\n");

      const brief = await generateTutorText(
        {
          system: "You are a rigorous domain curriculum researcher. Gather accurate, canonical syllabus structure, mechanisms, and learner misconceptions.",
          user: researchPrompt,
          maxTokens: 2400,
          thinking: "low",
          googleSearch: cfg.provider === "gemini",
          timeoutMs: Math.max(cfg.timeoutMs, 30_000),
        },
        cfg,
      );
      const cleanBrief = sanitizeNoDashes(brief).slice(0, MAX_SINGLE_SOURCE_CHARS);
      if (cleanBrief) {
        enrichedSources.push({
          type: "web_research",
          label: `Web research: ${subject}${focus ? ` (${focus.slice(0, 50)})` : ""}`,
          content: cleanBrief,
          addedAt: Date.now(),
        });
        chunks.push(`[Web Research Brief]\n${cleanBrief}`);
      }
    } catch (e) {
      console.warn("[graphGenerator] web research step failed, continuing:", (e as Error)?.message);
    }
  }

  const combinedText = chunks.join("\n\n").slice(0, MAX_COMBINED_SOURCE_CHARS);
  return { combinedText, enrichedSources };
}

// ---- Concept item generation -----------------------------------------------

const ITEM_SEED_JSON_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          difficulty: { type: "number" },
          itemKind: { type: "string" },
          prompt: { type: "string" },
          spoken: { type: "string" },
          hint: { type: "string" },
          expectedAnswer: { type: "string" },
          acceptedAnswers: { type: "array", items: { type: "string" } },
          rubric: { type: "string" },
          placeholder: { type: "string" },
          fallbackOptions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                value: { type: "string" },
                label: { type: "string" },
              },
              required: ["value", "label"],
              additionalProperties: false,
            },
          },
          fallbackCorrectValue: { type: "string" },
          cardTitle: { type: "string" },
          cardSteps: { type: "array", items: { type: "string" } },
          cardFacts: {
            type: "array",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                value: { type: "string" },
              },
              required: ["label", "value"],
              additionalProperties: false,
            },
          },
        },
        required: [
          "difficulty",
          "prompt",
          "spoken",
          "hint",
          "expectedAnswer",
          "acceptedAnswers",
          "rubric",
          "fallbackOptions",
          "fallbackCorrectValue",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
} as const;

const ITEMS_SYSTEM = `You are a master university educator writing active recall questions for an adult learner inside Institute: The Wildreach.
Every question is answered first by FREE TEXT recall, and if the learner misses twice, unlocks 4 sharp misconception based choices.

Rules:
- Ask sharp mechanistic, causal, or clinical/applied questions, never trivial glossary copy paste.
- expectedAnswer must be concise (1 to 12 words) and unambiguous.
- acceptedAnswers must include 2 to 5 valid aliases, abbreviations, or tight phrasings.
- rubric must clearly specify what semantic elements earn full credit.
- fallbackOptions MUST have exactly 4 distinct options where 1 matches fallbackCorrectValue and 3 target real misconceptions.
- hint must nudge the mechanism without stating expectedAnswer.
- ZERO em dashes or en dashes anywhere in any field. Use commas or periods instead.
- Optional cardTitle + cardSteps or cardFacts should provide context without leaking expectedAnswer.
Reply with the JSON object only.`;

/** Deterministic offline fallback items so custom topics never run dry even without API keys. */
export function buildDeterministicConceptItems(
  topic: Topic,
  count: number,
  existingPrompts: readonly string[] = [],
): CurriculumItemSeed[] {
  const taken = new Set(existingPrompts.map((p) => p.trim().toLowerCase()));
  const concepts = topic.keyConcepts?.length ? topic.keyConcepts : [topic.name];
  const misconceptions = topic.misconceptions?.length
    ? topic.misconceptions
    : [
        "Passive equilibration without regulation",
        "Random structural turnover without specificity",
        "Direct energy dissipation without coupling",
      ];

  const templates: Array<{
    diff: number;
    prompt: string;
    spoken: string;
    expected: string;
    aliases: string[];
    rubric: string;
    hint: string;
    visual: ConceptCardVisual;
  }> = [
    {
      diff: 0.35,
      prompt: `Which core mechanism or principle anchors ${topic.name}?`,
      spoken: `Which core mechanism or principle anchors ${topic.name}?`,
      expected: concepts[0] ?? topic.name,
      aliases: [topic.name, topic.kidLabel, ...(concepts.slice(0, 2))],
      rubric: `Accept answers naming ${concepts[0] ?? topic.name} or accurately describing ${topic.description.slice(0, 140)}.`,
      hint: `Think about the primary structural or mechanistic driver behind ${topic.kidLabel}.`,
      visual: {
        kind: "concept_card",
        badge: topic.domain.slice(0, 50),
        title: topic.name.slice(0, 100),
        facts: [{ label: "Domain", value: topic.domain.slice(0, 120) }],
      },
    },
    {
      diff: 0.55,
      prompt: `In ${topic.domain}, what distinguishes ${topic.name} from a common misconception?`,
      spoken: `In ${topic.domain}, what distinguishes ${topic.name} from a common misconception?`,
      expected: concepts[1] ?? concepts[0] ?? topic.name,
      aliases: [...concepts.slice(0, 3), topic.kidLabel],
      rubric: `Accept answers identifying ${concepts[1] ?? concepts[0] ?? topic.name} as the defining feature of ${topic.name}.`,
      hint: `Contrast the true regulated mechanism against passive or unregulated behavior.`,
      visual: {
        kind: "concept_card",
        badge: "Mechanism Check",
        title: topic.kidLabel.slice(0, 100),
        facts: [{ label: "Scope", value: topic.description.slice(0, 120) }],
      },
    },
    {
      diff: 0.75,
      prompt: `If ${topic.kidLabel} is disrupted, which key process breaks down first?`,
      spoken: `If ${topic.kidLabel} is disrupted, which key process breaks down first?`,
      expected: concepts[2] ?? concepts[0] ?? topic.kidLabel,
      aliases: [...concepts.slice(0, 3), topic.name],
      rubric: `Accept answers linking disruption of ${topic.name} directly to loss of ${concepts[2] ?? concepts[0] ?? topic.kidLabel}.`,
      hint: `Trace the immediate downstream effect of losing ${topic.kidLabel}.`,
      visual: {
        kind: "concept_card",
        badge: "Perturbation",
        title: `Disrupting ${topic.kidLabel}`.slice(0, 100),
        steps: ["Normal state", "Perturbation", "Downstream failure"],
      },
    },
  ];

  const out: CurriculumItemSeed[] = [];
  for (let i = 0; i < templates.length && out.length < count; i++) {
    const tpl = templates[i]!;
    if (taken.has(tpl.prompt.toLowerCase())) continue;
    const expected = sanitizeNoDashes(tpl.expected).slice(0, 140);
    const distractorPool = [
      ...misconceptions,
      "Unregulated passive drift",
      "Non specific thermal decay",
      "Irreversible structural collapse",
    ]
      .map((d) => sanitizeNoDashes(d).slice(0, 120))
      .filter((d) => d.toLowerCase() !== expected.toLowerCase());
    const uniqueDistractors = [...new Set(distractorPool)].slice(0, 3);
    const options = [expected, ...uniqueDistractors].map((label) => ({
      value: label,
      label,
    }));
    const candidate: CurriculumItemSeed = {
      topicId: topic.id,
      difficulty: tpl.diff,
      itemKind: "recall",
      prompt: sanitizeNoDashes(tpl.prompt),
      spoken: sanitizeNoDashes(tpl.spoken),
      hint: sanitizeNoDashes(tpl.hint),
      answerText: expected,
      visual: tpl.visual,
      input: {
        kind: "free_text",
        expectedAnswer: expected,
        acceptedAnswers: [...new Set(tpl.aliases.map((a) => sanitizeNoDashes(a).slice(0, 140)).filter(Boolean))],
        rubric: sanitizeNoDashes(tpl.rubric),
        placeholder: "Type your answer...",
        fallbackOptions: options,
        fallbackCorrectValue: expected,
      },
    };
    const parsed = CurriculumItemSeedSchema.safeParse(candidate);
    if (parsed.success) {
      taken.add(parsed.data.prompt.toLowerCase());
      out.push(parsed.data);
    }
  }
  return out;
}

export async function generateConceptItemsForTopic(
  topic: Topic,
  count = 5,
  existingPrompts: readonly string[] = [],
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<CurriculumItemSeed[]> {
  const targetCount = Math.max(1, Math.min(10, count));
  const hasKey = cfg.provider === "gemini" ? !!cfg.geminiApiKey : !!cfg.anthropicApiKey;
  if (!hasKey) {
    return buildDeterministicConceptItems(topic, targetCount, existingPrompts);
  }

  const keyStructures = topic.visualPlan?.keyStructures ?? [];
  const tierHint =
    topic.tier === 0
      ? "Tier 0 FOUNDATION topic: use crystal-clear plain English, vivid everyday analogies, and NEVER drop unexplained technical jargon."
      : topic.tier === 1
        ? "Tier 1 CORE topic: build clear intuition first and define any specialized term plainly in context."
        : "Focus on causal mechanisms, perturbations, and applied scenarios with clear wording.";

  const userContent = [
    `Generate ${targetCount} genuinely DISTINCT active recall items for this topic (every question MUST test a different angle, structure, scenario, or causal link, NEVER reword an existing question):`,
    `Topic: ${topic.name} (short label: ${topic.kidLabel})`,
    `Domain: ${topic.domain}`,
    `Level guidance: ${tierHint}`,
    `Description: ${topic.description}`,
    topic.keyConcepts?.length ? `Key concepts: ${topic.keyConcepts.join("; ")}` : "",
    keyStructures.length
      ? `Visual structures available to test across different questions: ${keyStructures.map((s) => `${s.id} (${s.label}: ${s.role})`).join("; ")}`
      : "",
    topic.misconceptions?.length ? `Common misconceptions: ${topic.misconceptions.join("; ")}` : "",
    topic.evidence.length ? `Mastery evidence: ${topic.evidence.join("; ")}` : "",
    existingPrompts.length ? `Do NOT repeat or closely paraphrase ANY of these existing prompts:\n- ${existingPrompts.join("\n- ")}` : "",
    "Mix question angles across the batch: (1) direct structure/role recall, (2) everyday analogy or real-world example, (3) A vs B contrast, (4) 'what happens if X breaks/changes?' perturbation, (5) mini lab or medical scenario. Spread difficulty smoothly from 0.25 to 0.85.",
  ].filter(Boolean).join("\n");

  try {
    const raw = await generateTutorText(
      {
        system: ITEMS_SYSTEM,
        user: userContent,
        maxTokens: 4800,
        schema: ITEM_SEED_JSON_SCHEMA as unknown as Record<string, unknown>,
        thinking: "minimal",
        timeoutMs: Math.max(cfg.timeoutMs, 30_000),
      },
      cfg,
    );
    const parsed = JSON.parse(raw) as { items?: Array<Record<string, unknown>> };
    const existingSet = new Set(existingPrompts.map((p) => p.trim().toLowerCase()));
    const valid: CurriculumItemSeed[] = [];

    for (const row of parsed.items ?? []) {
      const prompt = sanitizeNoDashes(String(row.prompt ?? "")).trim();
      if (!prompt || existingSet.has(prompt.toLowerCase())) continue;
      const expectedAnswer = sanitizeNoDashes(String(row.expectedAnswer ?? "")).trim();
      const rawOptions = Array.isArray(row.fallbackOptions)
        ? (row.fallbackOptions as Array<{ value?: unknown; label?: unknown }>)
            .map((o) => ({
              value: sanitizeNoDashes(String(o.value ?? "")).trim(),
              label: sanitizeNoDashes(String(o.label ?? "")).trim(),
            }))
            .filter((o) => o.value && o.label)
        : [];
      const fallbackCorrectValue = sanitizeNoDashes(String(row.fallbackCorrectValue ?? expectedAnswer)).trim();
      if (!rawOptions.some((o) => o.value === fallbackCorrectValue)) {
        rawOptions.unshift({ value: fallbackCorrectValue, label: fallbackCorrectValue });
      }
      const dedupedOptions = rawOptions.filter(
        (o, idx, arr) => arr.findIndex((x) => x.value.toLowerCase() === o.value.toLowerCase()) === idx,
      ).slice(0, 4);
      if (dedupedOptions.length < 2) continue;

      let visual: ConceptCardVisual | undefined;
      const cardTitle = typeof row.cardTitle === "string" ? sanitizeNoDashes(row.cardTitle).trim() : "";
      const cardSteps = Array.isArray(row.cardSteps)
        ? row.cardSteps.map((s) => sanitizeNoDashes(String(s)).trim()).filter(Boolean).slice(0, 7)
        : undefined;
      const cardFacts = Array.isArray(row.cardFacts)
        ? (row.cardFacts as Array<{ label?: unknown; value?: unknown }>)
            .map((f) => ({
              label: sanitizeNoDashes(String(f.label ?? "")).trim(),
              value: sanitizeNoDashes(String(f.value ?? "")).trim(),
            }))
            .filter((f) => f.label && f.value)
            .slice(0, 5)
        : undefined;
      if (cardTitle && ((cardSteps && cardSteps.length >= 2) || (cardFacts && cardFacts.length >= 1))) {
        visual = {
          kind: "concept_card",
          badge: topic.domain.slice(0, 50),
          title: cardTitle.slice(0, 110),
          steps: cardSteps && cardSteps.length >= 2 ? cardSteps : undefined,
          facts: cardFacts && cardFacts.length >= 1 ? cardFacts : undefined,
        };
      }

      const parsedItemKind = ItemKindSchema.safeParse(row.itemKind);
      const candidate = CurriculumItemSeedSchema.safeParse({
        topicId: topic.id,
        difficulty: Math.max(0.15, Math.min(0.95, Number(row.difficulty ?? 0.5) || 0.5)),
        itemKind: parsedItemKind.success ? parsedItemKind.data : "recall",
        prompt: prompt.slice(0, 390),
        spoken: sanitizeNoDashes(String(row.spoken ?? prompt)).trim().slice(0, 460),
        hint: sanitizeNoDashes(String(row.hint ?? topic.description)).trim().slice(0, 350),
        answerText: expectedAnswer.slice(0, 155),
        visual,
        input: {
          kind: "free_text",
          expectedAnswer: expectedAnswer.slice(0, 230),
          acceptedAnswers: Array.isArray(row.acceptedAnswers)
            ? row.acceptedAnswers.map((a) => sanitizeNoDashes(String(a)).trim()).filter(Boolean).slice(0, 8)
            : [],
          rubric: sanitizeNoDashes(String(row.rubric ?? `Accept ${expectedAnswer}.`)).trim().slice(0, 480),
          placeholder: typeof row.placeholder === "string"
            ? sanitizeNoDashes(row.placeholder).trim().slice(0, 95)
            : "Type your answer...",
          fallbackOptions: dedupedOptions,
          fallbackCorrectValue,
        },
      });
      if (candidate.success) {
        existingSet.add(candidate.data.prompt.toLowerCase());
        valid.push(candidate.data);
      }
    }

    if (valid.length >= targetCount) return valid.slice(0, targetCount);
    const pad = buildDeterministicConceptItems(
      topic,
      targetCount - valid.length,
      [...existingPrompts, ...valid.map((v) => v.prompt)],
    );
    return [...valid, ...pad];
  } catch (e) {
    console.warn("[graphGenerator] item synthesis failed, deterministic fallback:", (e as Error)?.message);
    return buildDeterministicConceptItems(topic, targetCount, existingPrompts);
  }
}

// ---- Graph & Subgraph topic synthesis --------------------------------------

const TOPIC_NODES_SCHEMA = {
  type: "object",
  properties: {
    topics: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          kidLabel: { type: "string" },
          domain: { type: "string" },
          description: { type: "string" },
          evidence: { type: "array", items: { type: "string" } },
          assessmentPrompt: { type: "string" },
          prereqs: { type: "array", items: { type: "string" } },
          helpPrereqs: { type: "array", items: { type: "string" } },
          keyConcepts: { type: "array", items: { type: "string" } },
          misconceptions: { type: "array", items: { type: "string" } },
          tier: { type: "number" },
          scaleLevel: { type: "string" },
          zoomParentId: { type: "string" },
          zoomLabel: { type: "string" },
          visualPlan: {
            type: "object",
            properties: {
              archetype: { type: "string" },
              plateMode: { type: "string" },
              mentalModelHook: { type: "string" },
              keyStructures: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    label: { type: "string" },
                    role: { type: "string" },
                    occludable: { type: "boolean" },
                  },
                  required: ["id", "label", "role"],
                  additionalProperties: false,
                },
              },
            },
            required: ["archetype", "keyStructures"],
            additionalProperties: false,
          },
          bridgePrereqs: {
            type: "array",
            items: {
              type: "object",
              properties: {
                subgraphId: { type: "string" },
                topicId: { type: "string" },
                conceptTag: { type: "string" },
                primerSummary: { type: "string" },
              },
              required: ["subgraphId", "conceptTag", "primerSummary"],
              additionalProperties: false,
            },
          },
        },
        required: [
          "id",
          "name",
          "kidLabel",
          "domain",
          "description",
          "evidence",
          "assessmentPrompt",
          "prereqs",
          "keyConcepts",
          "misconceptions",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["topics"],
  additionalProperties: false,
} as const;

const GRAPH_SYNTHESIS_SYSTEM = `You are an expert curriculum architect designing an atomic, visual first, prerequisite driven Knowledge Graph (DAG) for active recall mastery.
Rules:
- ALWAYS start the graph with 3 to 5 truly intuitive, ground floor Tier 0 root nodes (tier: 0, prereqs: []) that require zero prior specialized jargon and build clear mental models from first principles, then layer Tier 1 core structures, Tier 2 mechanistic pathways, and Tier 3 integration/clinical nodes on top.
- Enforce monotonic progression: every node's tier (0, 1, 2, or 3) MUST be >= the maximum tier of its prerequisites.
- Assign each node a scaleLevel ("atomic", "molecular", "macromolecular", "organelle", "cellular", "tissue", "organ", "system", or "organism") and when appropriate a zoomParentId pointing to a broader parent topic one spatial scale up (plus concise zoomLabel).
- Include a lean visualPlan on every node: archetype ("anatomical_plate", "pathway_flow", "contrast_pair", "cycle_loop", "gradient_transport", or "dose_kinetics_curve"), plateMode: "art_plate", mentalModelHook, and 2 to 5 crisp keyStructures ({ id, label, role, occludable }).
- Every node must represent one focused, testable conceptual skill (never a broad chapter dump).
- Group nodes into 3 to 6 clean domain labels.
- Wire hard prerequisites (prereqs) strictly as a DAG (acyclic), with 2 to 5 root entry nodes (prereqs: []).
- Keep cross subgraph dependencies in bridgePrereqs ({ subgraphId, topicId, conceptTag, primerSummary }) when referencing external subgraphs.
- Provide 2 to 4 crisp keyConcepts and 2 to 3 common misconceptions per node.
- ZERO em dashes or en dashes anywhere in any field. Use commas or periods instead.
Reply with the JSON object only.`;

function parseTier(raw: unknown): 0 | 1 | 2 | 3 | undefined {
  const n = Number(raw);
  if (!Number.isInteger(n)) return undefined;
  if (n === 0 || n === 1 || n === 2 || n === 3) return n;
  return undefined;
}

function parseVisualPlan(raw: unknown, fallbackName: string, keyConcepts: readonly string[]): TopicVisualPlan {
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const rawStructs = Array.isArray(obj.keyStructures)
      ? (obj.keyStructures as Array<Record<string, unknown>>)
          .map((s, idx) => ({
            id: slugify(String(s.id ?? s.label ?? `s_${idx + 1}`), `s_${idx + 1}`).slice(0, 60),
            label: sanitizeNoDashes(String(s.label ?? "")).trim().slice(0, 80),
            role: sanitizeNoDashes(String(s.role ?? "")).trim().slice(0, 200),
            occludable: s.occludable !== false,
          }))
          .filter((s) => s.label && s.role)
          .slice(0, 5)
      : [];
    const candidate = TopicVisualPlanSchema.safeParse({
      archetype: obj.archetype,
      plateMode: "art_plate",
      mentalModelHook:
        typeof obj.mentalModelHook === "string"
          ? sanitizeNoDashes(obj.mentalModelHook).trim().slice(0, 240)
          : undefined,
      keyStructures: rawStructs,
    });
    if (candidate.success) return candidate.data;
  }

  const concepts = keyConcepts.length >= 2 ? keyConcepts.slice(0, 4) : [fallbackName, `${fallbackName} regulation`];
  return {
    archetype: "anatomical_plate",
    plateMode: "art_plate",
    keyStructures: concepts.map((c, idx) => ({
      id: `struct_${idx + 1}`,
      label: sanitizeNoDashes(c).slice(0, 80),
      role: sanitizeNoDashes(`Key functional element of ${fallbackName}`).slice(0, 200),
      occludable: true,
    })),
  };
}

function parseBridgePrereqs(raw: unknown): BridgePrereq[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: BridgePrereq[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const parsed = BridgePrereqSchema.safeParse({
      subgraphId: sanitizeNoDashes(String(obj.subgraphId ?? "")).trim().slice(0, 80),
      topicId: typeof obj.topicId === "string" && obj.topicId.trim() ? obj.topicId.trim().slice(0, 80) : undefined,
      conceptTag: sanitizeNoDashes(String(obj.conceptTag ?? "")).trim().slice(0, 100),
      primerSummary: sanitizeNoDashes(String(obj.primerSummary ?? "")).trim().slice(0, 260),
    });
    if (parsed.success) out.push(parsed.data);
  }
  return out.length > 0 ? out : undefined;
}

/** Deterministic monotonic tier & zoom-parent linter: guarantees
 *  `tier(node) >= max(tier(prereqs))` clamped to 0..3 and removes dangling or
 *  cyclic `zoomParentId` pointers. */
export function lintAndFixTopicTiers(topics: readonly Topic[]): Topic[] {
  const repaired = repairTopicDag(topics);
  const byId = new Map(repaired.map((t) => [t.id, t]));
  const memoTier = new Map<string, 0 | 1 | 2 | 3>();
  const visiting = new Set<string>();

  const computeTier = (id: string): 0 | 1 | 2 | 3 => {
    const cached = memoTier.get(id);
    if (cached !== undefined) return cached;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const t = byId.get(id);
    let minRequired = 0;
    let hasPrereq = false;
    if (t) {
      for (const p of t.prereqs) {
        if (!byId.has(p)) continue;
        hasPrereq = true;
        minRequired = Math.max(minRequired, computeTier(p));
      }
    }
    visiting.delete(id);
    const declared = t?.tier;
    const rawTier = declared !== undefined ? Math.max(declared, minRequired) : hasPrereq ? Math.min(3, minRequired + 1) : 0;
    const clamped = Math.max(0, Math.min(3, rawTier)) as 0 | 1 | 2 | 3;
    memoTier.set(id, clamped);
    return clamped;
  };

  for (const t of repaired) computeTier(t.id);

  // Strip dangling, self-referencing, or cyclic zoomParentId links.
  const zoomParentOf = new Map<string, string | undefined>();
  for (const t of repaired) {
    const zp = t.zoomParentId && t.zoomParentId !== t.id && byId.has(t.zoomParentId)
      ? t.zoomParentId
      : undefined;
    zoomParentOf.set(t.id, zp);
  }
  for (const t of repaired) {
    const seen = new Set<string>([t.id]);
    let cur = zoomParentOf.get(t.id);
    while (cur) {
      if (seen.has(cur)) {
        zoomParentOf.set(t.id, undefined);
        break;
      }
      seen.add(cur);
      cur = zoomParentOf.get(cur);
    }
  }

  return repaired.map((t) => ({
    ...t,
    tier: memoTier.get(t.id) ?? 0,
    zoomParentId: zoomParentOf.get(t.id),
  }));
}

function rawToTopic(
  raw: Record<string, unknown>,
  prefix: string,
  subgraphId?: string,
): Topic | null {
  const name = sanitizeNoDashes(String(raw.name ?? "")).trim();
  if (!name) return null;
  const rawId = String(raw.id ?? "").trim();
  const id = rawId && /^[a-z0-9_-]{3,70}$/i.test(rawId)
    ? rawId
    : `${prefix}_${slugify(name, "node")}`;
  const kidLabel = sanitizeNoDashes(String(raw.kidLabel ?? name)).trim().slice(0, 60) || name.slice(0, 60);
  const domain = sanitizeNoDashes(String(raw.domain ?? "Core Concepts")).trim().slice(0, 60) || "Core Concepts";
  const description = sanitizeNoDashes(String(raw.description ?? `Core principles of ${name}.`)).trim();
  const evidence = Array.isArray(raw.evidence)
    ? raw.evidence.map((e) => sanitizeNoDashes(String(e)).trim()).filter(Boolean).slice(0, 4)
    : [`Explain and apply ${name} accurately.`];
  const assessmentPrompt = sanitizeNoDashes(
    String(raw.assessmentPrompt ?? `Ask the learner to explain the core mechanism behind ${name}.`),
  ).trim();
  const prereqs = Array.isArray(raw.prereqs)
    ? raw.prereqs.map((p) => String(p).trim()).filter(Boolean)
    : [];
  const helpPrereqs = Array.isArray(raw.helpPrereqs)
    ? raw.helpPrereqs.map((p) => String(p).trim()).filter(Boolean)
    : [];
  const keyConcepts = Array.isArray(raw.keyConcepts)
    ? raw.keyConcepts.map((k) => sanitizeNoDashes(String(k)).trim()).filter(Boolean).slice(0, 6)
    : [name];
  const misconceptions = Array.isArray(raw.misconceptions)
    ? raw.misconceptions.map((m) => sanitizeNoDashes(String(m)).trim()).filter(Boolean).slice(0, 5)
    : ["Confusing correlation with causal mechanism"];
  const tier = parseTier(raw.tier);
  const parsedScale = ScaleLevelSchema.safeParse(raw.scaleLevel);
  const scaleLevel: ScaleLevel | undefined = parsedScale.success ? parsedScale.data : undefined;
  const zoomParentId =
    typeof raw.zoomParentId === "string" && raw.zoomParentId.trim()
      ? raw.zoomParentId.trim().slice(0, 80)
      : undefined;
  const zoomLabel =
    typeof raw.zoomLabel === "string" && raw.zoomLabel.trim()
      ? sanitizeNoDashes(raw.zoomLabel).trim().slice(0, 60)
      : undefined;
  const visualPlan = parseVisualPlan(raw.visualPlan, name, keyConcepts);
  const bridgePrereqs = parseBridgePrereqs(raw.bridgePrereqs);

  return {
    id,
    name,
    kidLabel,
    domain,
    ageRange: [18, 99],
    description,
    evidence: evidence.length ? evidence : [`Explain ${name} accurately.`],
    assessmentPrompt,
    legacySkill: "add_within_20",
    gen: { kind: "concept", subgraphId },
    fluentMs: null,
    prereqs,
    helpPrereqs,
    subgraphId,
    keyConcepts,
    misconceptions,
    tier,
    scaleLevel,
    zoomParentId,
    zoomLabel,
    visualPlan,
    bridgePrereqs,
  };
}

function deterministicFallbackTopics(
  prefix: string,
  subject: string,
  targetCount: number,
  subgraphId?: string,
  upstreamBridgeIds: readonly string[] = [],
): Topic[] {
  const n = Math.max(4, Math.min(12, targetCount));
  const stages: Array<{
    domain: string;
    title: string;
    concept: string;
    tier: 0 | 1 | 2 | 3;
    scaleLevel: ScaleLevel;
  }> = [
    { domain: "Foundations", title: `${subject} Core Architecture`, concept: `Core structure of ${subject}`, tier: 0, scaleLevel: "cellular" },
    { domain: "Foundations", title: `${subject} Key Components`, concept: `Primary functional components of ${subject}`, tier: 0, scaleLevel: "organelle" },
    { domain: "Mechanisms", title: `${subject} Primary Pathways`, concept: `Stepwise mechanism in ${subject}`, tier: 1, scaleLevel: "macromolecular" },
    { domain: "Mechanisms", title: `${subject} Regulation and Control`, concept: `Feedback regulation in ${subject}`, tier: 1, scaleLevel: "molecular" },
    { domain: "Integration", title: `${subject} Energetics and Coupling`, concept: `Coupled driving forces in ${subject}`, tier: 2, scaleLevel: "molecular" },
    { domain: "Integration", title: `${subject} Perturbations and Failure Modes`, concept: `Consequences of pathway disruption in ${subject}`, tier: 2, scaleLevel: "cellular" },
    { domain: "Applications", title: `${subject} Experimental Assays`, concept: `Diagnostic measurement in ${subject}`, tier: 3, scaleLevel: "tissue" },
    { domain: "Applications", title: `${subject} Applied Synthesis`, concept: `Systems integration across ${subject}`, tier: 3, scaleLevel: "system" },
  ];

  const topics: Topic[] = [];
  for (let i = 0; i < n; i++) {
    const st = stages[i % stages.length]!;
    const suffix = i >= stages.length ? ` Part ${Math.floor(i / stages.length) + 1}` : "";
    const id = `${prefix}_${slugify(st.title, "n")}_${i + 1}`;
    const prereqs: string[] = [];
    if (i === 0 && upstreamBridgeIds.length > 0) {
      prereqs.push(upstreamBridgeIds[0]!);
    } else if (i >= 2) {
      prereqs.push(topics[i - 2]!.id);
    }
    const cleanTitle = sanitizeNoDashes(`${st.title}${suffix}`);
    topics.push({
      id,
      name: cleanTitle,
      kidLabel: cleanTitle.slice(0, 48),
      domain: st.domain,
      ageRange: [18, 99],
      description: sanitizeNoDashes(`Master ${st.concept.toLowerCase()} and trace how it connects to downstream behavior.`),
      evidence: [sanitizeNoDashes(`Recall and explain ${st.concept.toLowerCase()} without prompts.`)],
      assessmentPrompt: sanitizeNoDashes(`Ask the learner to walk through ${st.concept.toLowerCase()} in plain language.`),
      legacySkill: "add_within_20",
      gen: { kind: "concept", subgraphId },
      fluentMs: null,
      prereqs,
      helpPrereqs: [],
      subgraphId,
      keyConcepts: [sanitizeNoDashes(st.concept)],
      misconceptions: ["Assuming passive equilibrium replaces active regulation"],
      tier: st.tier,
      scaleLevel: st.scaleLevel,
      zoomParentId: i > 0 ? topics[0]!.id : undefined,
      zoomLabel: cleanTitle.slice(0, 40),
      visualPlan: {
        archetype: i % 2 === 0 ? "anatomical_plate" : "pathway_flow",
        plateMode: "art_plate",
        keyStructures: [
          {
            id: "primary_element",
            label: sanitizeNoDashes(st.concept).slice(0, 60),
            role: sanitizeNoDashes(`Central structural driver of ${cleanTitle}`).slice(0, 180),
            occludable: true,
          },
          {
            id: "control_step",
            label: "Regulatory Control",
            role: sanitizeNoDashes(`Feedback gate controlling ${cleanTitle}`).slice(0, 180),
            occludable: true,
          },
        ],
      },
    });
  }
  return lintAndFixTopicTiers(topics);
}

async function synthesizeTopicNodes(input: {
  prefix: string;
  subject: string;
  goal?: string;
  depth: string;
  targetNodeCount: number;
  sourceText: string;
  subgraphId?: string;
  upstreamContext?: string;
  upstreamBridgeIds?: string[];
  cfg: TutorConfig;
}): Promise<Topic[]> {
  const hasKey = input.cfg.provider === "gemini" ? !!input.cfg.geminiApiKey : !!input.cfg.anthropicApiKey;
  if (!hasKey) {
    return deterministicFallbackTopics(
      input.prefix,
      input.subject,
      input.targetNodeCount,
      input.subgraphId,
      input.upstreamBridgeIds,
    );
  }

  const userContent = [
    `Design a prerequisite DAG of approximately ${input.targetNodeCount} atomic conceptual topics for "${input.subject}".`,
    `Depth level: ${input.depth}.`,
    `Prefix every new topic id with "${input.prefix}_" using lowercase snake_case.`,
    input.goal ? `Learning goal / emphasis: ${input.goal}` : "",
    input.upstreamContext ? `Already ready neighboring subgraphs (you may reference these exact upstream topic IDs in prereqs where mechanistically appropriate):\n${input.upstreamContext}` : "",
    input.sourceText ? `Reference source material:\n${input.sourceText}` : "",
  ].filter(Boolean).join("\n\n");

  try {
    const raw = await generateTutorText(
      {
        system: GRAPH_SYNTHESIS_SYSTEM,
        user: userContent,
        maxTokens: 6000,
        schema: TOPIC_NODES_SCHEMA as unknown as Record<string, unknown>,
        thinking: "low",
        timeoutMs: Math.max(input.cfg.timeoutMs, 45_000),
      },
      input.cfg,
    );
    const parsed = JSON.parse(raw) as { topics?: Array<Record<string, unknown>> };
    const converted = (parsed.topics ?? [])
      .map((r) => rawToTopic(r, input.prefix, input.subgraphId))
      .filter((t): t is Topic => t !== null);

    // Deduplicate IDs cleanly
    const seen = new Set<string>();
    const unique: Topic[] = [];
    for (const t of converted) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      unique.push(t);
    }

    if (unique.length >= 3) return lintAndFixTopicTiers(unique);
    return deterministicFallbackTopics(
      input.prefix,
      input.subject,
      input.targetNodeCount,
      input.subgraphId,
      input.upstreamBridgeIds,
    );
  } catch (e) {
    console.warn("[graphGenerator] topic DAG synthesis failed, fallback:", (e as Error)?.message);
    return deterministicFallbackTopics(
      input.prefix,
      input.subject,
      input.targetNodeCount,
      input.subgraphId,
      input.upstreamBridgeIds,
    );
  }
}

async function seedFrontierItems(
  db: Database,
  graphId: string,
  topics: readonly Topic[],
  cfg: TutorConfig,
  maxTopicsToSeed = 6,
  itemsPerTopic = 3,
): Promise<void> {
  const frontier = frontierTopics([...topics], new Set());
  const toSeed = (frontier.length > 0 ? frontier : topics).slice(0, maxTopicsToSeed);
  for (const topic of toSeed) {
    const items = await generateConceptItemsForTopic(topic, itemsPerTopic, [], cfg);
    saveConceptItems(db, graphId, items);
  }
}

function uniqueGraphId(db: Database, title: string): string {
  const base = slugify(title, "custom_graph").slice(0, 48);
  const candidate = base === MATH_CURRICULUM_ID ? `${base}_custom` : base;
  const exists = db.query(`SELECT 1 FROM curriculum_graphs WHERE graph_id = ?`).get(candidate);
  if (!exists) return candidate;
  return `${candidate}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Create a brand new single-module or multi-subgraph Custom Knowledge Graph. */
export async function generateCustomGraph(
  db: Database,
  req: GenerateGraphRequest,
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<CurriculumGraphDetail> {
  const graphId = uniqueGraphId(db, req.title);
  const now = Date.now();
  const hasSubgraphs = Array.isArray(req.subgraphs) && req.subgraphs.length > 0;

  let subgraphs: CurriculumSubgraph[] = [];
  let targetSubgraphId: string | undefined;
  let focusSubject = req.subject;

  if (hasSubgraphs && req.subgraphs) {
    const requestedInitial = req.initialSubgraphId?.trim();
    const initialSg =
      req.subgraphs.find((s) => s.id === requestedInitial) ??
      req.subgraphs.find((s) => s.prereqSubgraphIds.length === 0) ??
      req.subgraphs[0]!;
    targetSubgraphId = initialSg.id;
    focusSubject = `${req.subject}: ${initialSg.title}`;
    subgraphs = req.subgraphs.map((s, idx) => ({
      id: s.id,
      title: sanitizeNoDashes(s.title),
      description: sanitizeNoDashes(s.description ?? ""),
      prereqSubgraphIds: s.prereqSubgraphIds,
      status: s.id === targetSubgraphId ? "ready" : "planned",
      topicCount: 0,
      tier: idx,
      sources: [],
      generatedAt: s.id === targetSubgraphId ? now : null,
    }));
  }

  const { combinedText, enrichedSources } = await collectSourceMaterial(
    req.sources,
    req.webResearch,
    focusSubject,
    req.goal,
    cfg,
  );

  const prefix = slugify(targetSubgraphId ?? graphId, "cg").slice(0, 16);
  const rawTopics = await synthesizeTopicNodes({
    prefix,
    subject: focusSubject,
    goal: req.goal,
    depth: req.depth,
    targetNodeCount: req.targetNodeCount,
    sourceText: combinedText,
    subgraphId: targetSubgraphId,
    cfg,
  });

  const repaired = lintAndFixTopicTiers(repairTopicDag(rawTopics));
  if (targetSubgraphId) {
    subgraphs = subgraphs.map((s) =>
      s.id === targetSubgraphId
        ? { ...s, status: "ready", topicCount: repaired.length, sources: enrichedSources, generatedAt: now }
        : s,
    );
  }

  upsertGraphDetail(db, {
    graphId,
    title: req.title,
    subject: req.subject,
    description: req.goal || `Custom active recall knowledge graph for ${req.subject}.`,
    audience: "adult",
    builtIn: false,
    masteryRules: DEFAULT_ADULT_MASTERY_RULES,
    sources: enrichedSources,
    subgraphs,
    topics: repaired,
  });

  await seedFrontierItems(db, graphId, repaired, cfg, 6, 3);
  return getGraphDetail(db, graphId)!;
}

/** Generate and attach a planned subgraph inside an existing macro-curriculum,
 *  automatically bridging prerequisites to already-ready upstream subgraphs. */
export async function generateSubgraph(
  db: Database,
  graphId: string,
  subgraphId: string,
  req: GenerateSubgraphRequest,
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<CurriculumGraphDetail> {
  const detail = getGraphDetail(db, graphId);
  if (!detail) throw new Error(`Unknown graph: ${graphId}`);
  const targetSg = detail.subgraphs.find((s) => s.id === subgraphId);
  if (!targetSg) throw new Error(`Unknown subgraph "${subgraphId}" in graph "${graphId}"`);

  const prevStatus = targetSg.status;
  db.query(
    `UPDATE curriculum_subgraphs SET status = 'generating' WHERE graph_id = ? AND subgraph_id = ?`,
  ).run(graphId, subgraphId);

  try {
    const existingAllTopics = getAllGraphTopicsRaw(db, graphId);
    const otherSubgraphTopics = existingAllTopics.filter((t) => t.subgraphId !== subgraphId);

    // Inspect already-ready upstream subgraphs to wire real cross-subgraph bridges.
    const readySubgraphIds = new Set(
      detail.subgraphs.filter((s) => s.status === "ready" && s.id !== subgraphId).map((s) => s.id),
    );
    const readyUpstreamIds = targetSg.prereqSubgraphIds.filter((id) => readySubgraphIds.has(id));
    const upstreamTopics = otherSubgraphTopics.filter(
      (t) => t.subgraphId && readyUpstreamIds.includes(t.subgraphId),
    );
    const upstreamContext = upstreamTopics.length
      ? upstreamTopics
          .slice(-24)
          .map((t) => `- ${t.id} (${t.subgraphId}): ${t.name}`)
          .join("\n")
      : undefined;

    const { combinedText, enrichedSources } = await collectSourceMaterial(
      req.sources,
      req.webResearch,
      `${detail.subject}: ${targetSg.title}`,
      req.goal || targetSg.description,
      cfg,
    );

    const prefix = slugify(subgraphId, "sg").slice(0, 16);
    const generated = await synthesizeTopicNodes({
      prefix,
      subject: `${detail.subject}: ${targetSg.title}`,
      goal: req.goal || targetSg.description,
      depth: req.depth,
      targetNodeCount: req.targetNodeCount,
      sourceText: combinedText,
      subgraphId,
      upstreamContext,
      upstreamBridgeIds: upstreamTopics.slice(-2).map((t) => t.id),
      cfg,
    });

    const combinedTopics = lintAndFixTopicTiers(repairTopicDag([...otherSubgraphTopics, ...generated]));
    const now = Date.now();
    const updatedSubgraphs: CurriculumSubgraph[] = detail.subgraphs.map((s) =>
      s.id === subgraphId
        ? {
            ...s,
            status: "ready",
            topicCount: generated.length,
            sources: enrichedSources,
            generatedAt: now,
          }
        : s,
    );

    upsertGraphDetail(db, {
      graphId,
      title: detail.title,
      subject: detail.subject,
      description: detail.description,
      audience: detail.audience,
      builtIn: detail.builtIn,
      masteryRules: detail.masteryRules,
      sources: detail.sources,
      subgraphs: updatedSubgraphs,
      topics: combinedTopics,
    });

    const newSubgraphTopics = combinedTopics.filter((t) => t.subgraphId === subgraphId);
    await seedFrontierItems(db, graphId, newSubgraphTopics, cfg, 6, 3);
    return getGraphDetail(db, graphId)!;
  } catch (e) {
    db.query(
      `UPDATE curriculum_subgraphs SET status = ? WHERE graph_id = ? AND subgraph_id = ?`,
    ).run(prevStatus, graphId, subgraphId);
    throw e;
  }
}

/** Expand an existing node into 2-6 finer sub-skill nodes wired beneath/after it. */
export async function expandGraphNode(
  db: Database,
  graphId: string,
  topicId: string,
  req: ExpandNodeRequest,
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<CurriculumGraphDetail> {
  const detail = getGraphDetail(db, graphId);
  if (!detail) throw new Error(`Unknown graph: ${graphId}`);
  const allTopics = getAllGraphTopicsRaw(db, graphId);
  const parent = allTopics.find((t) => t.id === topicId);
  if (!parent) throw new Error(`Unknown topic "${topicId}" in graph "${graphId}"`);

  const { combinedText } = await collectSourceMaterial(
    req.sources,
    req.webResearch,
    `${detail.subject}: ${parent.name}`,
    req.focus || parent.description,
    cfg,
  );

  const count = Math.max(2, Math.min(6, req.count));
  const prefix = `${slugify(parent.id, "sub").slice(0, 20)}_ex`;
  const rawChildren = await synthesizeTopicNodes({
    prefix,
    subject: `${parent.name} deep dive`,
    goal: req.focus || `Break "${parent.name}" (${parent.description}) into ${count} finer atomic sub skills.`,
    depth: "advanced",
    targetNodeCount: count,
    sourceText: combinedText,
    subgraphId: parent.subgraphId,
    upstreamContext: `- ${parent.id}: ${parent.name} (${parent.description})`,
    upstreamBridgeIds: [parent.id],
    cfg,
  });

  const existingIds = new Set(allTopics.map((t) => t.id));
  const children: Topic[] = [];
  for (let i = 0; i < Math.min(count, rawChildren.length); i++) {
    const raw = rawChildren[i]!;
    let id = raw.id;
    if (existingIds.has(id)) id = `${prefix}_${i + 1}_${Math.random().toString(36).slice(2, 5)}`;
    existingIds.add(id);
    const prereqs = raw.prereqs.length > 0
      ? raw.prereqs
      : i === 0
        ? [parent.id]
        : [children[i - 1]!.id];
    if (!prereqs.includes(parent.id) && i === 0) prereqs.unshift(parent.id);
    children.push({
      ...raw,
      id,
      domain: parent.domain,
      subgraphId: parent.subgraphId,
      gen: { kind: "concept", subgraphId: parent.subgraphId },
      prereqs,
    });
  }

  const merged = lintAndFixTopicTiers(repairTopicDag([...allTopics, ...children]));
  upsertGraphDetail(db, {
    graphId,
    title: detail.title,
    subject: detail.subject,
    description: detail.description,
    audience: detail.audience,
    builtIn: detail.builtIn,
    masteryRules: detail.masteryRules,
    sources: detail.sources,
    subgraphs: detail.subgraphs,
    topics: merged,
  });

  for (const child of children) {
    const items = await generateConceptItemsForTopic(child, 3, [], cfg);
    saveConceptItems(db, graphId, items);
  }

  return getGraphDetail(db, graphId)!;
}
