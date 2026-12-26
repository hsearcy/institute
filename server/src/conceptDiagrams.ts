// server/src/conceptDiagrams.ts — 1-Plate-Per-Topic text-free Field Atlas
// illustration generator with single-pass Gemini Vision QA + 0..1000 box_2d
// grounding, ffmpeg WebP transcoding, atomic .meta.json sidecars, and bounded
// concurrency-2 background generation.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import {
  DiagramStatusResponseSchema,
  VisualHotspotSchema,
  type DiagramStatusResponse,
  type PlateMode,
  type Topic,
  type VisualHotspot,
  type VisualKeyStructure,
} from "@institute/shared";
import { resolveTutorConfig, type TutorConfig } from "./tutorLlm.ts";

export type DiagramMode = "plate" | "overview" | "mechanism";

export interface DiagramMeta {
  diagramKey: string;
  topicId: string;
  plateMode: PlateMode;
  imageFile: string;
  thumbFile: string | null;
  version: string;
  accuracyScore?: number;
  strayTextDetected?: boolean;
  hotspots: VisualHotspot[];
  updatedAt: number;
}

const DEFAULT_DIAGRAM_MODEL = "gemini-3.1-flash-image";
const DEFAULT_DIAGRAM_QA_MODEL = "gemini-helium";
const REPO_DIAGRAM_DIR = resolve(new URL("../../data/diagrams", import.meta.url).pathname);
const MAX_CONCURRENCY = 2;
const FAILURE_TTL_MS = 5 * 60 * 1000;

const inFlight = new Map<string, Promise<DiagramStatusResponse>>();
const failedKeys = new Map<string, number>();
let activeCount = 0;
const waitQueue: Array<() => void> = [];

function sanitizeText(text: string): string {
  return text.replace(/[\u2013\u2014]/g, ", ").replace(/\s+,/g, ",");
}

function getDiagramDir(): string {
  return resolve(process.env.DIAGRAM_CACHE_DIR ?? REPO_DIAGRAM_DIR);
}

function ensureDiagramDir(): string {
  const dir = getDiagramDir();
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function runWithConcurrency<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolvePromise, rejectPromise) => {
    const start = () => {
      activeCount += 1;
      fn()
        .then(resolvePromise, rejectPromise)
        .finally(() => {
          activeCount = Math.max(0, activeCount - 1);
          const next = waitQueue.shift();
          if (next) next();
        });
    };
    if (activeCount < MAX_CONCURRENCY) {
      start();
    } else {
      waitQueue.push(start);
    }
  });
}

export function safeDiagramKey(topicId: string, mode: DiagramMode = "plate"): string {
  const cleanId = topicId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 72) || "topic";
  return `${cleanId}_${mode}`;
}

function parseTopicOrKey(topicIdOrKey: string): { key: string; baseId: string } {
  const clean = topicIdOrKey.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 84) || "topic";
  const suffixMatch = clean.match(/^(.+)_(plate|overview|mechanism)$/);
  if (suffixMatch) {
    return { key: clean, baseId: suffixMatch[1]! };
  }
  return { key: safeDiagramKey(clean, "plate"), baseId: clean };
}

function readDiagramMeta(dir: string, key: string): DiagramMeta | null {
  const metaPath = join(dir, `${key}.meta.json`);
  if (!existsSync(metaPath)) return null;
  try {
    const raw = JSON.parse(readFileSync(metaPath, "utf8")) as Record<string, unknown>;
    if (typeof raw.imageFile !== "string" || !raw.imageFile) return null;
    if (!existsSync(join(dir, raw.imageFile))) return null;
    const rawHotspots = Array.isArray(raw.hotspots) ? raw.hotspots : [];
    const hotspots: VisualHotspot[] = [];
    for (const h of rawHotspots) {
      const parsed = VisualHotspotSchema.safeParse(h);
      if (parsed.success) hotspots.push(parsed.data);
    }
    const thumbFile =
      typeof raw.thumbFile === "string" && raw.thumbFile && existsSync(join(dir, raw.thumbFile))
        ? raw.thumbFile
        : null;
    const plateMode: PlateMode =
      raw.plateMode === "triptych_plate" || raw.plateMode === "audited_plate"
        ? raw.plateMode
        : "art_plate";
    return {
      diagramKey: typeof raw.diagramKey === "string" ? raw.diagramKey : key,
      topicId: typeof raw.topicId === "string" ? raw.topicId : parseTopicOrKey(key).baseId,
      plateMode,
      imageFile: raw.imageFile,
      thumbFile,
      version: typeof raw.version === "string" && raw.version ? raw.version : "1",
      accuracyScore: typeof raw.accuracyScore === "number" ? raw.accuracyScore : undefined,
      strayTextDetected: typeof raw.strayTextDetected === "boolean" ? raw.strayTextDetected : undefined,
      hotspots,
      updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function writeDiagramMetaAtomic(dir: string, key: string, meta: DiagramMeta): void {
  const target = join(dir, `${key}.meta.json`);
  const tmp = join(dir, `${key}.meta.json.${process.pid}.${Date.now()}.tmp`);
  writeFileSync(tmp, JSON.stringify(meta, null, 2), "utf8");
  renameSync(tmp, target);
}

function findFileForKey(dir: string, key: string): string | null {
  for (const ext of ["webp", "jpg", "jpeg", "png"]) {
    const fname = `${key}.${ext}`;
    if (existsSync(join(dir, fname))) {
      return fname;
    }
  }
  return null;
}

export function findCachedDiagramFile(topicId: string, mode: DiagramMode = "plate"): string | null {
  const dir = getDiagramDir();
  const key = safeDiagramKey(topicId, mode);
  const meta = readDiagramMeta(dir, key);
  if (meta) return meta.imageFile;
  const direct = findFileForKey(dir, key);
  if (direct) return direct;
  if (mode === "plate") {
    const legacyKey = safeDiagramKey(topicId, "overview");
    const legacyMeta = readDiagramMeta(dir, legacyKey);
    if (legacyMeta) return legacyMeta.imageFile;
    return findFileForKey(dir, legacyKey);
  }
  return null;
}

/** Synchronous cache lookup returning `/diagrams/<file>` (with `?v=` when versioned). */
export function getCachedDiagramUrl(topicId: string, mode: DiagramMode = "plate"): string | null {
  if (mode === "plate") {
    const status = getDiagramStatus(topicId);
    return status.status === "ready" ? status.imageUrl : null;
  }
  const fname = findCachedDiagramFile(topicId, mode);
  return fname ? `/diagrams/${fname}` : null;
}

/** Resolve a safe filename inside the diagram cache directory for HTTP serving. */
export function resolveDiagramFilePath(filename: string): string | null {
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(filename)) return null;
  const full = join(getDiagramDir(), filename);
  return existsSync(full) ? full : null;
}

/** Strict Occlusion Gate: require at least 2 verified, occludable hotspots with confidence >= 0.65. */
export function hasVerifiedOcclusionHotspots(
  hotspots: readonly VisualHotspot[] | undefined,
): boolean {
  if (!hotspots || hotspots.length < 2) return false;
  let count = 0;
  for (const h of hotspots) {
    if (h.occludable !== false && h.confidence >= 0.65) {
      count += 1;
    }
  }
  return count >= 2;
}

/** Synchronous status lookup accepting either a `diagramKey` or raw `topicId`. */
export function getDiagramStatus(topicIdOrKey: string): DiagramStatusResponse {
  const { key, baseId } = parseTopicOrKey(topicIdOrKey);
  const dir = getDiagramDir();

  if (inFlight.has(key)) {
    return DiagramStatusResponseSchema.parse({
      diagramKey: key,
      status: "generating",
      imageUrl: null,
      thumbUrl: null,
      hotspots: [],
    });
  }

  const meta = readDiagramMeta(dir, key);
  if (meta) {
    const vQuery = `?v=${encodeURIComponent(meta.version)}`;
    const imageUrl = `/diagrams/${meta.imageFile}${vQuery}`;
    const thumbUrl = meta.thumbFile ? `/diagrams/${meta.thumbFile}${vQuery}` : imageUrl;
    return DiagramStatusResponseSchema.parse({
      diagramKey: key,
      status: "ready",
      imageUrl,
      thumbUrl,
      plateMode: meta.plateMode,
      hotspots: meta.hotspots,
      version: meta.version,
      accuracyScore: meta.accuracyScore,
    });
  }

  const directFile = findFileForKey(dir, key);
  if (directFile) {
    const smCandidate = `${key}_sm.webp`;
    const thumbFile = existsSync(join(dir, smCandidate)) ? smCandidate : directFile;
    return DiagramStatusResponseSchema.parse({
      diagramKey: key,
      status: "ready",
      imageUrl: `/diagrams/${directFile}`,
      thumbUrl: `/diagrams/${thumbFile}`,
      plateMode: "art_plate",
      hotspots: [],
    });
  }

  // Legacy fallback: serve existing `*_overview.*` on disk when no `*_plate.*` exists yet.
  const legacyKey = `${baseId}_overview`;
  if (legacyKey !== key) {
    const legacyMeta = readDiagramMeta(dir, legacyKey);
    if (legacyMeta) {
      const vQuery = `?v=${encodeURIComponent(legacyMeta.version)}`;
      const imageUrl = `/diagrams/${legacyMeta.imageFile}${vQuery}`;
      const thumbUrl = legacyMeta.thumbFile ? `/diagrams/${legacyMeta.thumbFile}${vQuery}` : imageUrl;
      return DiagramStatusResponseSchema.parse({
        diagramKey: key,
        status: "ready",
        imageUrl,
        thumbUrl,
        plateMode: legacyMeta.plateMode,
        hotspots: legacyMeta.hotspots,
        version: legacyMeta.version,
        accuracyScore: legacyMeta.accuracyScore,
      });
    }
    const legacyFile = findFileForKey(dir, legacyKey);
    if (legacyFile) {
      return DiagramStatusResponseSchema.parse({
        diagramKey: key,
        status: "ready",
        imageUrl: `/diagrams/${legacyFile}`,
        thumbUrl: `/diagrams/${legacyFile}`,
        plateMode: "art_plate",
        hotspots: [],
      });
    }
  }

  const failedAt = failedKeys.get(key);
  if (failedAt !== undefined) {
    if (Date.now() - failedAt < FAILURE_TTL_MS) {
      return DiagramStatusResponseSchema.parse({
        diagramKey: key,
        status: "failed",
        imageUrl: null,
        thumbUrl: null,
        hotspots: [],
      });
    }
    failedKeys.delete(key);
  }

  return DiagramStatusResponseSchema.parse({
    diagramKey: key,
    status: "missing",
    imageUrl: null,
    thumbUrl: null,
    hotspots: [],
  });
}

function keyStructuresForTopic(topic: Topic): VisualKeyStructure[] {
  if (topic.visualPlan?.keyStructures?.length) {
    return topic.visualPlan.keyStructures.slice(0, 6);
  }
  const concepts = (topic.keyConcepts ?? [topic.name]).slice(0, 4);
  return concepts.map((c, idx) => ({
    id: `struct_${idx + 1}`,
    label: sanitizeText(c).slice(0, 60),
    role: sanitizeText(topic.description).slice(0, 160),
    occludable: true,
  }));
}

function buildTextFreePlatePrompt(
  topic: Topic,
  customBrief?: string,
  correctiveCritique?: string,
): string {
  const title = sanitizeText(topic.name);
  const desc = sanitizeText(topic.description);
  const structures = keyStructuresForTopic(topic);
  const structureLines = structures.map((s) => {
    const cue = s.visualCue ? ` (visual cue: ${sanitizeText(s.visualCue)})` : "";
    const region = s.regionHint ? ` [place near: ${sanitizeText(s.regionHint)}]` : "";
    return `* ${sanitizeText(s.label)}: ${sanitizeText(s.role)}${cue}${region}`;
  });
  const archetype = topic.visualPlan?.archetype ?? "anatomical_plate";
  const sceneBrief = customBrief || topic.visualPlan?.sceneBrief || topic.visualPlan?.mentalModelHook || "";

  const lines = [
    `Create a museum quality, TEXT FREE Field Atlas scientific textbook illustration depicting "${title}".`,
    `Visual archetype: ${archetype}.`,
    `Scientific subject: ${desc}`,
    sceneBrief ? `Scene focus: ${sanitizeText(sceneBrief)}` : "",
    `Key structures to depict clearly and distinctly with unmistakable visual morphology:`,
    ...structureLines,
    `Art direction and layout rules (STRICT):`,
    `* Solid warm cream parchment background (#fbf6ea) edge to edge, 16:9 widescreen composition.`,
    `* Leave clean, completely empty 18% cream parchment gutters on BOTH the left and right margins so UI label rails can sit cleanly outside the artwork.`,
    `* Center all anatomical or mechanistic artwork within the middle 64% horizontal band with balanced vertical spacing.`,
    `* Crisp dark sepia ink outlines (#4c2f1b) with soft translucent watercolor fills in jewel tones (teal, amber gold, warm coral, soft indigo, sage).`,
    `* ABSOLUTELY ZERO TEXT ANYWHERE IN THE IMAGE: no words, no letters, no numbers, no chemical symbols, no captions, no arrows with letters, no leader lines, no title, and no watermarks. Pure scientific illustration only.`,
    `* No decorative outer frame or border box.`,
  ];

  if (correctiveCritique) {
    lines.push(
      `CRITICAL CORRECTION FROM PREVIOUS PASS: ${sanitizeText(correctiveCritique)}. Remove every trace of text, letters, numbers, or labels, keep the 18% side gutters empty parchment (#fbf6ea), and depict every key structure accurately.`,
    );
  }

  return lines.filter(Boolean).join("\n");
}

const VISION_QA_SCHEMA = {
  type: "object",
  properties: {
    accuracyScore: { type: "number" },
    strayTextDetected: { type: "boolean" },
    critique: { type: "string" },
    hotspots: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          label: { type: "string" },
          shortDef: { type: "string" },
          box2d: {
            type: "array",
            items: { type: "number" },
          },
          confidence: { type: "number" },
        },
        required: ["id", "label", "shortDef", "box2d", "confidence"],
        additionalProperties: false,
      },
    },
  },
  required: ["accuracyScore", "strayTextDetected", "critique", "hotspots"],
  additionalProperties: false,
} as const;

export interface RawGroundedHotspot {
  id?: unknown;
  label?: unknown;
  shortDef?: unknown;
  box2d?: unknown;
  anchor?: unknown;
  confidence?: unknown;
  occludable?: unknown;
}

/** Validate, clamp, and normalize Vision-grounded hotspots into strict VisualHotspot entries. */
export function normalizeGroundedHotspots(
  rawList: readonly RawGroundedHotspot[],
  structures: readonly VisualKeyStructure[] = [],
): VisualHotspot[] {
  const byId = new Map(structures.map((s) => [s.id.toLowerCase(), s]));
  const byLabel = new Map(structures.map((s) => [s.label.toLowerCase(), s]));
  const seen = new Set<string>();
  const out: VisualHotspot[] = [];

  for (const item of rawList) {
    if (!item || !Array.isArray(item.box2d) || item.box2d.length !== 4) continue;
    const nums = item.box2d.map((n) => Number(n));
    if (nums.some((n) => !Number.isFinite(n))) continue;
    const ymin = Math.max(0, Math.min(1000, Math.round(nums[0]!)));
    const xmin = Math.max(0, Math.min(1000, Math.round(nums[1]!)));
    const ymax = Math.max(0, Math.min(1000, Math.round(nums[2]!)));
    const xmax = Math.max(0, Math.min(1000, Math.round(nums[3]!)));
    if (ymax <= ymin || xmax <= xmin) continue;
    if (ymax - ymin < 4 || xmax - xmin < 4) continue;

    const rawId = sanitizeText(String(item.id ?? "")).trim().slice(0, 60);
    const rawLabel = sanitizeText(String(item.label ?? "")).trim().slice(0, 80);
    const matchedStruct =
      byId.get(rawId.toLowerCase()) ?? byLabel.get(rawLabel.toLowerCase());
    const id = (matchedStruct?.id ?? rawId) || `hs_${out.length + 1}`;
    if (seen.has(id)) continue;

    const label = sanitizeText(rawLabel || matchedStruct?.label || id).slice(0, 80);
    const shortDef = sanitizeText(
      String(item.shortDef ?? matchedStruct?.role ?? label),
    )
      .trim()
      .slice(0, 220);
    if (!label || !shortDef) continue;

    let ax = Math.round((xmin + xmax) / 2);
    let ay = Math.round((ymin + ymax) / 2);
    if (Array.isArray(item.anchor) && item.anchor.length === 2) {
      const rx = Number(item.anchor[0]);
      const ry = Number(item.anchor[1]);
      if (Number.isFinite(rx) && Number.isFinite(ry)) {
        ax = Math.round(rx);
        ay = Math.round(ry);
      }
    }
    // Clamp anchor strictly inside box2d [xmin..xmax] x [ymin..ymax].
    ax = Math.max(xmin, Math.min(xmax, ax));
    ay = Math.max(ymin, Math.min(ymax, ay));

    const side: "left" | "right" = ax < 500 ? "left" : "right";
    const rawConf = Number(item.confidence);
    const confidence = Number.isFinite(rawConf)
      ? Math.max(0, Math.min(1, rawConf))
      : 0.75;
    const occludable =
      typeof item.occludable === "boolean"
        ? item.occludable
        : matchedStruct?.occludable !== false;

    const parsed = VisualHotspotSchema.safeParse({
      id,
      label,
      shortDef,
      box2d: [ymin, xmin, ymax, xmax],
      anchor: [ax, ay],
      side,
      confidence,
      occludable,
    });
    if (parsed.success) {
      seen.add(parsed.data.id);
      out.push(parsed.data);
      if (out.length >= 8) break;
    }
  }
  return out;
}

interface VisionQaResult {
  accuracyScore: number;
  strayTextDetected: boolean;
  critique: string;
  hotspots: VisualHotspot[];
}

async function runVisionQaAndGround(
  imageBase64: string,
  mimeType: string,
  topic: Topic,
  structures: readonly VisualKeyStructure[],
  cfg: TutorConfig,
): Promise<VisionQaResult | null> {
  if (!cfg.geminiApiKey) return null;
  const qaModel = process.env.DIAGRAM_QA_MODEL?.trim() || DEFAULT_DIAGRAM_QA_MODEL;
  const url = `${cfg.geminiBaseUrl}/v1beta/models/${encodeURIComponent(qaModel)}:generateContent`;

  const structJson = JSON.stringify(
    structures.map((s) => ({ id: s.id, label: s.label, role: s.role })),
  );

  const qaPrompt = [
    `Inspect this scientific Field Atlas illustration for topic "${sanitizeText(topic.name)}".`,
    `1. Rate scientific accuracy from 1 to 5 (5 = textbook accurate and visually clear, 1 = wrong or broken).`,
    `2. Set strayTextDetected = true if ANY words, letters, numbers, captions, or baked labels appear anywhere inside the image.`,
    `3. Write a concise critique string (under 180 chars, zero em dashes or en dashes).`,
    `4. Locate each target structure visibly drawn in the image and return normalized 0..1000 bounding boxes box2d = [ymin, xmin, ymax, xmax] with confidence (0..1) and a crisp 1 sentence shortDef (zero em dashes or en dashes).`,
    `Target structures: ${structJson}`,
    `Only include structures you can genuinely locate in the artwork. Reply with strict JSON only.`,
  ].join("\n");

  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": cfg.geminiApiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType, data: imageBase64 } },
              { text: qaPrompt },
            ],
          },
        ],
        generationConfig: {
          maxOutputTokens: 1600,
          thinkingConfig: { thinkingLevel: "MINIMAL" },
          responseMimeType: "application/json",
          responseJsonSchema: VISION_QA_SCHEMA,
        },
      }),
      signal: AbortSignal.timeout(Math.max(cfg.timeoutMs, 25_000)),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      console.warn(`[diagrams] Vision QA HTTP ${resp.status}: ${errText.slice(0, 160)}`);
      return null;
    }
    const data = (await resp.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    };
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text ?? "")
      .join("");
    if (!text.trim()) return null;

    const parsed = JSON.parse(text) as {
      accuracyScore?: unknown;
      strayTextDetected?: unknown;
      critique?: unknown;
      hotspots?: RawGroundedHotspot[];
    };
    const score = Math.max(1, Math.min(5, Math.round(Number(parsed.accuracyScore ?? 4) || 4)));
    const strayTextDetected = parsed.strayTextDetected === true;
    const critique = sanitizeText(String(parsed.critique ?? "")).trim().slice(0, 220);
    const hotspots = normalizeGroundedHotspots(
      Array.isArray(parsed.hotspots) ? parsed.hotspots : [],
      structures,
    );
    return { accuracyScore: score, strayTextDetected, critique, hotspots };
  } catch (e) {
    console.warn("[diagrams] Vision QA failed:", (e as Error)?.message);
    return null;
  }
}

async function generateRawPlateImage(
  prompt: string,
  cfg: TutorConfig,
): Promise<{ buf: Buffer; base64: string; mimeType: string; ext: string } | null> {
  if (!cfg.geminiApiKey) return null;
  const model = process.env.DIAGRAM_MODEL?.trim() || DEFAULT_DIAGRAM_MODEL;
  const url = `${cfg.geminiBaseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": cfg.geminiApiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
    signal: AbortSignal.timeout(Math.max(cfg.timeoutMs, 35_000)),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    console.warn(`[diagrams] image HTTP ${resp.status}: ${errText.slice(0, 160)}`);
    return null;
  }
  const data = (await resp.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
      };
    }>;
  };
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const imgPart = parts.find((p) => p.inlineData?.data);
  if (!imgPart?.inlineData?.data) {
    return null;
  }
  const mimeType = (imgPart.inlineData.mimeType || "image/jpeg").toLowerCase();
  const ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
  const buf = Buffer.from(imgPart.inlineData.data, "base64");
  return { buf, base64: imgPart.inlineData.data, mimeType, ext };
}

function transcodeOrWriteImage(
  dir: string,
  key: string,
  buf: Buffer,
  ext: string,
): { imageFile: string; thumbFile: string | null } {
  const rawTemp = join(dir, `${key}.raw.${process.pid}.${Date.now()}.${ext}`);
  const webpName = `${key}.webp`;
  const thumbName = `${key}_sm.webp`;
  const webpPath = join(dir, webpName);
  const thumbPath = join(dir, thumbName);

  writeFileSync(rawTemp, buf);

  try {
    const fullRes = spawnSync(
      "ffmpeg",
      [
        "-y",
        "-loglevel",
        "error",
        "-i",
        rawTemp,
        "-vf",
        "scale='min(1280,iw)':-2",
        "-c:v",
        "libwebp",
        "-q:v",
        "82",
        webpPath,
      ],
      { timeout: 15_000 },
    );
    const thumbRes = spawnSync(
      "ffmpeg",
      [
        "-y",
        "-loglevel",
        "error",
        "-i",
        rawTemp,
        "-vf",
        "scale='min(560,iw)':-2",
        "-c:v",
        "libwebp",
        "-q:v",
        "80",
        thumbPath,
      ],
      { timeout: 15_000 },
    );

    const fullOk = fullRes.status === 0 && existsSync(webpPath) && statSync(webpPath).size > 0;
    const thumbOk = thumbRes.status === 0 && existsSync(thumbPath) && statSync(thumbPath).size > 0;

    if (fullOk) {
      try { unlinkSync(rawTemp); } catch { /* ignore */ }
      return { imageFile: webpName, thumbFile: thumbOk ? thumbName : null };
    }
  } catch {
    /* ffmpeg missing or failed; fall back to raw image */
  }

  const fallbackName = `${key}.${ext}`;
  const fallbackPath = join(dir, fallbackName);
  renameSync(rawTemp, fallbackPath);
  return { imageFile: fallbackName, thumbFile: null };
}

async function generateAndStorePlate(
  topic: Topic,
  opts: { customBrief?: string; cfg: TutorConfig },
): Promise<DiagramStatusResponse> {
  const key = safeDiagramKey(topic.id, "plate");
  const dir = ensureDiagramDir();
  const structures = keyStructuresForTopic(topic);

  let prompt = buildTextFreePlatePrompt(topic, opts.customBrief);
  let bestImage: { buf: Buffer; base64: string; mimeType: string; ext: string } | null = null;
  let bestQa: VisionQaResult | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const generated = await generateRawPlateImage(prompt, opts.cfg);
    if (!generated) break;
    bestImage = generated;

    const qa = await runVisionQaAndGround(
      generated.base64,
      generated.mimeType,
      topic,
      structures,
      opts.cfg,
    );
    if (!qa) break;
    bestQa = qa;

    const passed = qa.accuracyScore >= 4 && !qa.strayTextDetected;
    if (passed || attempt === 1) break;

    // Auto-retry ONCE with corrective critique if QA score < 4 or stray text detected.
    prompt = buildTextFreePlatePrompt(
      topic,
      opts.customBrief,
      qa.critique || (qa.strayTextDetected ? "Remove all baked text and labels from the image" : "Improve scientific accuracy and visual clarity"),
    );
  }

  if (!bestImage) {
    failedKeys.set(key, Date.now());
    return DiagramStatusResponseSchema.parse({
      diagramKey: key,
      status: "failed",
      imageUrl: null,
      thumbUrl: null,
      hotspots: [],
    });
  }

  failedKeys.delete(key);
  const { imageFile, thumbFile } = transcodeOrWriteImage(dir, key, bestImage.buf, bestImage.ext);
  const now = Date.now();
  const version = createHash("sha256")
    .update(`${prompt}:${now}`)
    .digest("hex")
    .slice(0, 8);

  const meta: DiagramMeta = {
    diagramKey: key,
    topicId: topic.id,
    plateMode: topic.visualPlan?.plateMode ?? "art_plate",
    imageFile,
    thumbFile,
    version,
    accuracyScore: bestQa?.accuracyScore,
    strayTextDetected: bestQa?.strayTextDetected,
    hotspots: bestQa?.hotspots ?? [],
    updatedAt: now,
  };
  writeDiagramMetaAtomic(dir, key, meta);

  const vQuery = `?v=${encodeURIComponent(version)}`;
  const imageUrl = `/diagrams/${imageFile}${vQuery}`;
  const thumbUrl = thumbFile ? `/diagrams/${thumbFile}${vQuery}` : imageUrl;

  return DiagramStatusResponseSchema.parse({
    diagramKey: key,
    status: "ready",
    imageUrl,
    thumbUrl,
    plateMode: meta.plateMode,
    hotspots: meta.hotspots,
    version,
    accuracyScore: meta.accuracyScore,
  });
}

function schedulePlateGeneration(
  topic: Topic,
  opts: { customBrief?: string; force?: boolean; cfg: TutorConfig },
): Promise<DiagramStatusResponse> {
  const key = safeDiagramKey(topic.id, "plate");
  if (!opts.force && inFlight.has(key)) {
    return inFlight.get(key)!;
  }

  const task = runWithConcurrency(async () => {
    try {
      return await generateAndStorePlate(topic, {
        customBrief: opts.customBrief,
        cfg: opts.cfg,
      });
    } catch (e) {
      console.warn(`[diagrams] failed for ${key}:`, (e as Error)?.message);
      failedKeys.set(key, Date.now());
      return DiagramStatusResponseSchema.parse({
        diagramKey: key,
        status: "failed",
        imageUrl: null,
        thumbUrl: null,
        hotspots: [],
      });
    } finally {
      inFlight.delete(key);
    }
  });

  inFlight.set(key, task);
  return task;
}

/** Non-blocking trigger for background plate generation (bounded concurrency-2). */
export function triggerTopicDiagram(
  topic: Topic,
  opts: { force?: boolean; cfg?: TutorConfig } = {},
): DiagramStatusResponse {
  const current = getDiagramStatus(topic.id);
  if (!opts.force && (current.status === "ready" || current.status === "generating")) {
    return current;
  }
  const cfg = opts.cfg ?? resolveTutorConfig();
  if (!cfg.geminiApiKey) {
    return current;
  }
  void schedulePlateGeneration(topic, { force: opts.force, cfg });
  return DiagramStatusResponseSchema.parse({
    diagramKey: safeDiagramKey(topic.id, "plate"),
    status: "generating",
    imageUrl: null,
    thumbUrl: null,
    hotspots: [],
  });
}

/** Awaitable plate generator returning the full DiagramStatusResponse (for CLI / regenerate). */
export async function ensureTopicPlate(
  topic: Topic,
  opts: { customBrief?: string; force?: boolean; cfg?: TutorConfig } = {},
): Promise<DiagramStatusResponse> {
  if (!opts.force) {
    const current = getDiagramStatus(topic.id);
    if (current.status === "ready") return current;
  }
  const cfg = opts.cfg ?? resolveTutorConfig();
  if (!cfg.geminiApiKey) {
    return getDiagramStatus(topic.id);
  }
  return schedulePlateGeneration(topic, {
    customBrief: opts.customBrief,
    force: opts.force,
    cfg,
  });
}

/** Awaitable helper returning `/diagrams/<file>?v=...` or null if unavailable. */
export async function ensureTopicDiagram(
  topic: Topic,
  _mode: DiagramMode = "plate",
  opts: { customBrief?: string; force?: boolean; cfg?: TutorConfig } = {},
): Promise<string | null> {
  const res = await ensureTopicPlate(topic, opts);
  return res.status === "ready" ? res.imageUrl : null;
}

/** Concurrency-2 background pre-warmer for up to `limit` uncached frontier concept topics. */
export function warmFrontierDiagrams(
  topics: readonly Topic[],
  limit = 3,
  cfg: TutorConfig = resolveTutorConfig(),
): void {
  if (!cfg.geminiApiKey) return;
  let started = 0;
  for (const t of topics) {
    if (started >= limit) break;
    if (t.gen.kind !== "concept") continue;
    const status = getDiagramStatus(t.id);
    if (status.status === "ready" || status.status === "generating") continue;
    started += 1;
    triggerTopicDiagram(t, { cfg });
  }
}

/** Backwards-compatible alias for `warmFrontierDiagrams`. */
export const warmTopicDiagrams = warmFrontierDiagrams;
