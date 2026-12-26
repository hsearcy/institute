#!/usr/bin/env bun
// scripts/prebake-diagrams.ts
// Standalone Bun CLI for pre-baking text-free Field Atlas watercolor art_plate
// WebP diagrams, _sm.webp thumbnails, and single-pass Gemini Vision QA + 0..1000
// box_2d grounded .meta.json files into data/diagrams/.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import {
  CurriculumPackFileSchema,
  VisualHotspotSchema,
  type VisualHotspot,
  type VisualKeyStructure,
} from "../shared/src/curriculum.ts";
import type { Topic } from "../shared/src/topics.ts";

const DEFAULT_PACK_PATH = "data/graphs/biomedical_science.json";
const DEFAULT_DIAGRAM_DIR = resolve(process.env.DIAGRAM_CACHE_DIR ?? "data/diagrams");
const DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com";
const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";
const DEFAULT_QA_MODEL = "gemini-helium";
const MAX_RETRIES = 1;

export interface PrebakeCliOptions {
  help: boolean;
  packPath: string;
  outDir: string;
  maxTier?: 0 | 1 | 2 | 3;
  limit?: number;
  topicIds: string[];
  force: boolean;
  dryRun: boolean;
  imageModel: string;
  qaModel: string;
}

export interface PlateMetaFile {
  diagramKey: string;
  topicId: string;
  plateMode: "art_plate";
  imageFile: string;
  thumbFile: string;
  version: string;
  accuracyScore: number;
  strayTextDetected: boolean;
  hotspots: VisualHotspot[];
  updatedAt: number;
}

export interface VisionQaResult {
  accuracyScore: number;
  strayTextDetected: boolean;
  critique: string;
  hotspots: VisualHotspot[];
}

export interface PrebakeResultRow {
  topicId: string;
  tier: number;
  status: "baked" | "cached" | "dry_run" | "failed";
  qaScore: number | null;
  verifiedHotspots: number;
  webpKb: number | null;
  thumbKb: number | null;
  note?: string;
}

export function sanitizeNoDashes(text: string): string {
  return text
    .replace(/\s*[\u2014\u2013]\s*/g, ", ")
    .replace(/,\s*,/g, ",");
}

export function safeDiagramKey(topicId: string, mode: "plate" | "overview" | "mechanism" = "plate"): string {
  const cleanId = topicId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 72) || "topic";
  return `${cleanId}_${mode}`;
}

export function hasVerifiedOcclusionHotspots(hotspots: readonly VisualHotspot[]): boolean {
  return hotspots.filter((h) => h.occludable !== false && h.confidence >= 0.65).length >= 2;
}

export function parsePrebakeArgs(argv: readonly string[]): PrebakeCliOptions {
  const opts: PrebakeCliOptions = {
    help: false,
    packPath: DEFAULT_PACK_PATH,
    outDir: DEFAULT_DIAGRAM_DIR,
    topicIds: [],
    force: false,
    dryRun: false,
    imageModel: process.env.DIAGRAM_MODEL?.trim() || DEFAULT_IMAGE_MODEL,
    qaModel: process.env.TUTOR_MODEL?.trim() || DEFAULT_QA_MODEL,
  };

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
      case "--pack":
        opts.packPath = next();
        break;
      case "--out-dir":
        opts.outDir = resolve(next());
        break;
      case "--max-tier": {
        const t = Number(next());
        if (!Number.isInteger(t) || t < 0 || t > 3) {
          throw new Error("Invalid --max-tier value. Expected integer 0, 1, 2, or 3.");
        }
        opts.maxTier = t as 0 | 1 | 2 | 3;
        break;
      }
      case "--limit": {
        const n = Number(next());
        if (!Number.isInteger(n) || n < 1 || n > 500) {
          throw new Error("Invalid --limit value. Expected integer between 1 and 500.");
        }
        opts.limit = n;
        break;
      }
      case "--topic":
        opts.topicIds.push(next());
        break;
      case "--force":
        opts.force = true;
        break;
      case "--dry-run":
        opts.dryRun = true;
        break;
      case "--model":
        opts.imageModel = next();
        break;
      case "--qa-model":
        opts.qaModel = next();
        break;
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  return opts;
}

export function selectTargetTopics(
  topics: readonly Topic[],
  opts: Pick<PrebakeCliOptions, "maxTier" | "limit" | "topicIds">,
): Topic[] {
  const topicFilter = opts.topicIds.length > 0 ? new Set(opts.topicIds) : null;
  const filtered = topics.filter((t) => {
    if (t.gen.kind !== "concept") return false;
    if (topicFilter && !topicFilter.has(t.id)) return false;
    if (opts.maxTier !== undefined && (t.tier ?? 0) > opts.maxTier) return false;
    return true;
  });

  // Order Tier 0 -> 1 -> 2 -> 3 preserving pack order within each tier
  const sorted = [...filtered].sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0));
  if (opts.limit !== undefined) {
    return sorted.slice(0, opts.limit);
  }
  return sorted;
}

export function buildArtPlatePrompt(topic: Topic, correctiveNote?: string): string {
  const title = sanitizeNoDashes(topic.name);
  const desc = sanitizeNoDashes(topic.description);
  const plan = topic.visualPlan;
  const archetype = plan?.archetype ?? "anatomical_plate";
  const structures = plan?.keyStructures ?? [];

  const structureLines =
    structures.length > 0
      ? structures.map((s, i) => {
          const cue = s.visualCue ? ` Visual cue: ${sanitizeNoDashes(s.visualCue)}.` : "";
          const region = s.regionHint ? ` Place near: ${sanitizeNoDashes(s.regionHint)}.` : "";
          return `${i + 1}. ${sanitizeNoDashes(s.label)}: ${sanitizeNoDashes(s.role)}.${cue}${region}`;
        })
      : (topic.keyConcepts ?? []).slice(0, 4).map((c, i) => `${i + 1}. ${sanitizeNoDashes(c)}`);

  const lines = [
    `Create a museum-grade, TEXT-FREE scientific Field Atlas watercolor-and-ink illustration for "${title}".`,
    `Diagram archetype: ${archetype}.`,
    plan?.mentalModelHook ? `Core visual story: ${sanitizeNoDashes(plan.mentalModelHook)}` : "",
    plan?.sceneBrief ? `Scene composition brief: ${sanitizeNoDashes(plan.sceneBrief)}` : "",
    `Scientific context: ${desc}`,
    `Distinct visual structures to depict clearly and separably (so an external overlay can point to each one):`,
    ...structureLines,
    `Mandatory composition and style rules:`,
    `- Solid warm cream parchment background (#fbf6ea) edge to edge, 16:9 horizontal composition.`,
    `- Reserve clean 18% empty warm cream parchment gutters on BOTH the far left and far right edges for external callout rails.`,
    `- Place all anatomical and mechanistic art cleanly within the central 64% horizontal band with crisp visual separation between structures.`,
    `- Clean dark sepia ink outlines with luminous jewel-tone watercolor washes (deep teal, warm amber gold, soft coral, muted indigo, sage emerald).`,
    `- STRICTLY ZERO TEXT ANYWHERE: NO words, NO letters, NO numbers, NO chemical formulas, NO legends, NO titles, NO captions, NO leader lines, NO watermarks, and NO decorative outer frame.`,
    correctiveNote ? `CRITICAL CORRECTION FOR THIS RETRY: ${sanitizeNoDashes(correctiveNote)}` : "",
  ].filter(Boolean);

  return lines.join("\n");
}

export function buildVisionQaPrompt(topic: Topic): string {
  const structures = topic.visualPlan?.keyStructures ?? [];
  const requestedList = structures.map((s) => ({
    id: s.id,
    label: sanitizeNoDashes(s.label),
    role: sanitizeNoDashes(s.role),
    visualCue: s.visualCue ? sanitizeNoDashes(s.visualCue) : undefined,
    regionHint: s.regionHint ? sanitizeNoDashes(s.regionHint) : undefined,
  }));

  return [
    `Inspect this scientific Field Atlas illustration for topic "${sanitizeNoDashes(topic.name)}".`,
    `Perform BOTH quality audit AND spatial bounding-box grounding in one JSON response.`,
    `Requested structures to locate:`,
    JSON.stringify(requestedList, null, 2),
    `Return ONLY valid JSON with this exact schema:`,
    `{`,
    `  "accuracyScore": 1 to 5 integer (5 = textbook accurate and visually crisp, 4 = solid and clear, <=3 = anatomically wrong or muddled),`,
    `  "strayTextDetected": boolean (true if ANY baked letters, words, numbers, or labels appear inside the image),`,
    `  "critique": "Concise 1-sentence visual audit note (no em-dashes or en-dashes)",`,
    `  "hotspots": [`,
    `    {`,
    `      "id": "exact matching structure id from requested list",`,
    `      "label": "short structure label (<= 60 chars)",`,
    `      "shortDef": "crisp 1-sentence functional role (<= 180 chars, no em-dashes)",`,
    `      "box2d": [ymin, xmin, ymax, xmax] in normalized 0..1000 integer coordinates,`,
    `      "confidence": 0.0 to 1.0`,
    `    }`,
    `  ]`,
    `}`,
    `Only include structures you can genuinely identify in the image. Use tight, accurate [ymin, xmin, ymax, xmax] boxes in 0..1000 coordinates.`,
  ].join("\n");
}

interface RawVisionHotspot {
  id: string;
  label?: string;
  shortDef?: string;
  box2d: [number, number, number, number];
  anchor?: [number, number];
  confidence?: number;
}

function parseRawVisionHotspot(item: unknown): RawVisionHotspot | null {
  if (!item || typeof item !== "object") return null;
  const obj = item as Record<string, unknown>;
  if (typeof obj.id !== "string" || obj.id.length < 1 || obj.id.length > 60) return null;
  if (
    !Array.isArray(obj.box2d) ||
    obj.box2d.length !== 4 ||
    !obj.box2d.every((n) => typeof n === "number" && Number.isFinite(n))
  ) {
    return null;
  }
  const box2d = obj.box2d as [number, number, number, number];
  let anchor: [number, number] | undefined;
  if (
    Array.isArray(obj.anchor) &&
    obj.anchor.length === 2 &&
    obj.anchor.every((n) => typeof n === "number" && Number.isFinite(n))
  ) {
    anchor = obj.anchor as [number, number];
  }
  const confidence =
    typeof obj.confidence === "number" && Number.isFinite(obj.confidence) ? obj.confidence : undefined;
  return {
    id: obj.id,
    label: typeof obj.label === "string" && obj.label.trim() ? obj.label : undefined,
    shortDef: typeof obj.shortDef === "string" && obj.shortDef.trim() ? obj.shortDef : undefined,
    box2d,
    anchor,
    confidence,
  };
}

function parseRawVisionResponse(raw: unknown): {
  accuracyScore: number;
  strayTextDetected: boolean;
  critique: string;
  hotspots: unknown[];
} {
  if (!raw || typeof raw !== "object") {
    throw new Error("Vision QA response is not a JSON object.");
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.accuracyScore !== "number" || !Number.isFinite(obj.accuracyScore)) {
    throw new Error("Vision QA response missing numeric accuracyScore.");
  }
  if (typeof obj.strayTextDetected !== "boolean") {
    throw new Error("Vision QA response missing boolean strayTextDetected.");
  }
  return {
    accuracyScore: clamp(obj.accuracyScore, 1, 5),
    strayTextDetected: obj.strayTextDetected,
    critique: typeof obj.critique === "string" ? obj.critique.slice(0, 400) : "",
    hotspots: Array.isArray(obj.hotspots) ? obj.hotspots : [],
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function sanitizeVisionHotspots(
  rawHotspots: unknown,
  keyStructures: readonly VisualKeyStructure[],
): VisualHotspot[] {
  if (!Array.isArray(rawHotspots)) return [];
  const ksById = new Map(keyStructures.map((k) => [k.id, k]));
  const seen = new Set<string>();
  const out: VisualHotspot[] = [];

  for (const item of rawHotspots) {
    const h = parseRawVisionHotspot(item);
    if (!h) continue;
    if (seen.has(h.id)) continue;

    const [rawYmin, rawXmin, rawYmax, rawXmax] = h.box2d;
    const ymin = Math.round(clamp(rawYmin, 0, 1000));
    const xmin = Math.round(clamp(rawXmin, 0, 1000));
    const ymax = Math.round(clamp(rawYmax, 0, 1000));
    const xmax = Math.round(clamp(rawXmax, 0, 1000));

    // Reject degenerate or malformed boxes
    if (ymax <= ymin + 4 || xmax <= xmin + 4) continue;
    if (ymax - ymin > 980 && xmax - xmin > 980) continue;

    const defaultAx = Math.round((xmin + xmax) / 2);
    const defaultAy = Math.round((ymin + ymax) / 2);
    const ax = h.anchor ? Math.round(clamp(h.anchor[0], xmin, xmax)) : defaultAx;
    const ay = h.anchor ? Math.round(clamp(h.anchor[1], ymin, ymax)) : defaultAy;
    const side: "left" | "right" = ax < 500 ? "left" : "right";

    const ks = ksById.get(h.id);
    const candidate = VisualHotspotSchema.safeParse({
      id: h.id,
      label: sanitizeNoDashes(h.label ?? ks?.label ?? h.id).slice(0, 80),
      shortDef: sanitizeNoDashes(h.shortDef ?? ks?.role ?? "Key anatomical structure.").slice(0, 220),
      box2d: [ymin, xmin, ymax, xmax],
      anchor: [ax, ay],
      side,
      confidence: clamp(h.confidence ?? 0.8, 0, 1),
      occludable: ks ? ks.occludable !== false : true,
    });
    if (candidate.success) {
      seen.add(h.id);
      out.push(candidate.data);
    }
  }

  return out.slice(0, 8);
}

function extractJsonBlock(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  return JSON.parse(candidate);
}

async function generatePlateImage(
  prompt: string,
  opts: { apiKey: string; baseUrl: string; model: string },
): Promise<{ buffer: Buffer; mimeType: string }> {
  const url = `${opts.baseUrl.replace(/\/+$/, "")}/v1beta/models/${encodeURIComponent(opts.model)}:generateContent`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": opts.apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`Image model HTTP ${resp.status}: ${errText.slice(0, 240)}`);
  }
  const data = (await resp.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
      };
    }>;
  };
  const imgPart = (data.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data);
  if (!imgPart?.inlineData?.data) {
    throw new Error("Image model returned no inline image data.");
  }
  return {
    buffer: Buffer.from(imgPart.inlineData.data, "base64"),
    mimeType: imgPart.inlineData.mimeType || "image/png",
  };
}

async function runVisionQaAndGrounding(
  topic: Topic,
  image: { buffer: Buffer; mimeType: string },
  opts: { apiKey: string; baseUrl: string; model: string },
): Promise<VisionQaResult> {
  const url = `${opts.baseUrl.replace(/\/+$/, "")}/v1beta/models/${encodeURIComponent(opts.model)}:generateContent`;
  const prompt = buildVisionQaPrompt(topic);
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": opts.apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: image.mimeType,
                data: image.buffer.toString("base64"),
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        maxOutputTokens: 4096,
      },
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`Vision QA HTTP ${resp.status}: ${errText.slice(0, 240)}`);
  }
  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) {
    throw new Error("Vision QA returned an empty response.");
  }
  const parsed = parseRawVisionResponse(extractJsonBlock(text));
  const hotspots = sanitizeVisionHotspots(parsed.hotspots, topic.visualPlan?.keyStructures ?? []);
  return {
    accuracyScore: Math.round(parsed.accuracyScore),
    strayTextDetected: parsed.strayTextDetected,
    critique: sanitizeNoDashes(parsed.critique),
    hotspots,
  };
}

function transcodeToWebp(
  rawBuf: Buffer,
  mimeType: string,
  outDir: string,
  key: string,
): { imageFile: string; thumbFile: string; webpKb: number; thumbKb: number } {
  const srcExt = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
  const tmpIn = join(tmpdir(), `${key}_${Date.now()}.${srcExt}`);
  const fullPath = join(outDir, `${key}.webp`);
  const thumbPath = join(outDir, `${key}_sm.webp`);
  const fullTmp = `${fullPath}.tmp.webp`;
  const thumbTmp = `${thumbPath}.tmp.webp`;

  writeFileSync(tmpIn, rawBuf);
  try {
    const rFull = Bun.spawnSync(
      [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        tmpIn,
        "-vf",
        "scale='min(1280,iw)':-2",
        "-c:v",
        "libwebp",
        "-q:v",
        "82",
        fullTmp,
      ],
      { stdout: "ignore", stderr: "pipe" },
    );
    const rThumb = Bun.spawnSync(
      [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        tmpIn,
        "-vf",
        "scale='min(560,iw)':-2",
        "-c:v",
        "libwebp",
        "-q:v",
        "80",
        thumbTmp,
      ],
      { stdout: "ignore", stderr: "pipe" },
    );

    if (rFull.exitCode === 0 && rThumb.exitCode === 0 && existsSync(fullTmp) && existsSync(thumbTmp)) {
      renameSync(fullTmp, fullPath);
      renameSync(thumbTmp, thumbPath);
      return {
        imageFile: `${key}.webp`,
        thumbFile: `${key}_sm.webp`,
        webpKb: Math.round((statSync(fullPath).size / 1024) * 10) / 10,
        thumbKb: Math.round((statSync(thumbPath).size / 1024) * 10) / 10,
      };
    }
  } catch {
    // Graceful fallback below if ffmpeg is unavailable
  } finally {
    try {
      if (existsSync(tmpIn)) unlinkSync(tmpIn);
      if (existsSync(fullTmp)) unlinkSync(fullTmp);
      if (existsSync(thumbTmp)) unlinkSync(thumbTmp);
    } catch {
      // ignore cleanup failures
    }
  }

  // Fallback: write raw image directly
  const fallbackName = `${key}.${srcExt}`;
  const fallbackPath = join(outDir, fallbackName);
  writeFileSync(fallbackPath, rawBuf);
  const sizeKb = Math.round((rawBuf.byteLength / 1024) * 10) / 10;
  return {
    imageFile: fallbackName,
    thumbFile: fallbackName,
    webpKb: sizeKb,
    thumbKb: sizeKb,
  };
}

function writeAtomicMeta(outDir: string, key: string, meta: PlateMetaFile): void {
  const finalPath = join(outDir, `${key}.meta.json`);
  const tmpPath = join(outDir, `${key}.meta.json.tmp`);
  writeFileSync(tmpPath, JSON.stringify(meta, null, 2) + "\n", "utf8");
  renameSync(tmpPath, finalPath);
}

export function formatSummaryTable(rows: readonly PrebakeResultRow[]): string {
  const header = [
    "Topic".padEnd(40),
    "Tier".padEnd(6),
    "Status".padEnd(9),
    "QA".padEnd(5),
    "Hotspots".padEnd(10),
    "WebP KB".padEnd(10),
    "Thumb KB".padEnd(10),
  ].join(" ");
  const divider = "-".repeat(header.length);
  const body = rows.map((r) =>
    [
      r.topicId.slice(0, 39).padEnd(40),
      `T${r.tier}`.padEnd(6),
      r.status.padEnd(9),
      (r.qaScore !== null ? `${r.qaScore}/5` : "n/a").padEnd(5),
      String(r.verifiedHotspots).padEnd(10),
      (r.webpKb !== null ? r.webpKb.toFixed(1) : "n/a").padEnd(10),
      (r.thumbKb !== null ? r.thumbKb.toFixed(1) : "n/a").padEnd(10),
    ].join(" "),
  );
  return [header, divider, ...body].join("\n");
}

async function bakeSingleTopic(
  topic: Topic,
  opts: PrebakeCliOptions,
  apiKey: string,
  baseUrl: string,
): Promise<PrebakeResultRow> {
  const key = safeDiagramKey(topic.id, "plate");
  const metaPath = join(opts.outDir, `${key}.meta.json`);
  const tier = topic.tier ?? 0;

  if (!opts.force && existsSync(metaPath)) {
    try {
      const existing = JSON.parse(await Bun.file(metaPath).text()) as PlateMetaFile;
      const imgPath = join(opts.outDir, existing.imageFile);
      const thumbPath = join(opts.outDir, existing.thumbFile);
      if (existsSync(imgPath)) {
        const verified = existing.hotspots.filter((h) => h.occludable !== false && h.confidence >= 0.65).length;
        return {
          topicId: topic.id,
          tier,
          status: "cached",
          qaScore: existing.accuracyScore ?? null,
          verifiedHotspots: verified,
          webpKb: Math.round((statSync(imgPath).size / 1024) * 10) / 10,
          thumbKb: existsSync(thumbPath) ? Math.round((statSync(thumbPath).size / 1024) * 10) / 10 : null,
        };
      }
    } catch {
      // Corrupt meta file, regenerate
    }
  }

  let correctiveNote: string | undefined;
  let finalImage: { buffer: Buffer; mimeType: string } | null = null;
  let finalQa: VisionQaResult | null = null;
  let finalPrompt = "";

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    finalPrompt = buildArtPlatePrompt(topic, correctiveNote);
    finalImage = await generatePlateImage(finalPrompt, {
      apiKey,
      baseUrl,
      model: opts.imageModel,
    });
    finalQa = await runVisionQaAndGrounding(topic, finalImage, {
      apiKey,
      baseUrl,
      model: opts.qaModel,
    });

    if (finalQa.accuracyScore >= 4 && !finalQa.strayTextDetected) {
      break;
    }

    const reasons: string[] = [];
    if (finalQa.strayTextDetected) {
      reasons.push("Previous image contained stray text or letters. Remove 100% of text, labels, letters, and numbers.");
    }
    if (finalQa.accuracyScore < 4 && finalQa.critique) {
      reasons.push(`Fix accuracy issue: ${finalQa.critique}`);
    }
    correctiveNote = reasons.join(" ");
  }

  if (!finalImage || !finalQa) {
    return {
      topicId: topic.id,
      tier,
      status: "failed",
      qaScore: null,
      verifiedHotspots: 0,
      webpKb: null,
      thumbKb: null,
      note: "No image produced",
    };
  }

  mkdirSync(opts.outDir, { recursive: true });
  const transcoded = transcodeToWebp(finalImage.buffer, finalImage.mimeType, opts.outDir, key);
  const updatedAt = Date.now();
  const version = createHash("sha256")
    .update(finalPrompt + String(updatedAt))
    .digest("hex")
    .slice(0, 8);

  const meta: PlateMetaFile = {
    diagramKey: key,
    topicId: topic.id,
    plateMode: "art_plate",
    imageFile: transcoded.imageFile,
    thumbFile: transcoded.thumbFile,
    version,
    accuracyScore: finalQa.accuracyScore,
    strayTextDetected: finalQa.strayTextDetected,
    hotspots: finalQa.hotspots,
    updatedAt,
  };
  writeAtomicMeta(opts.outDir, key, meta);

  const verified = finalQa.hotspots.filter((h) => h.occludable !== false && h.confidence >= 0.65).length;
  return {
    topicId: topic.id,
    tier,
    status: "baked",
    qaScore: finalQa.accuracyScore,
    verifiedHotspots: verified,
    webpKb: transcoded.webpKb,
    thumbKb: transcoded.thumbKb,
  };
}

function printUsage(): void {
  console.log(`Usage:
  Pre-bake text-free Field Atlas art_plate WebPs + Vision QA .meta.json:
    bun run scripts/prebake-diagrams.ts --pack data/graphs/biomedical_science.json --max-tier 1 --limit 15

  Offline dry-run (inspect target selection and prompts without API calls):
    bun run scripts/prebake-diagrams.ts --pack data/graphs/biomedical_science.json --max-tier 0 --dry-run

Options:
  --pack <path>       Curriculum pack JSON (default: data/graphs/biomedical_science.json)
  --out-dir <path>    Diagram output directory (default: data/diagrams)
  --max-tier <0..3>   Include only topics with tier <= max-tier
  --limit <n>         Maximum number of topics to process
  --topic <id>        Target a specific topic id (repeatable)
  --force             Re-generate even if cached plate and .meta.json exist
  --dry-run           Verify pack, target selection, and prompts offline without API calls
  --model <name>      Override image model (default: DIAGRAM_MODEL or gemini-3.1-flash-image)
  --qa-model <name>   Override Vision QA model (default: TUTOR_MODEL or gemini-helium)
  -h, --help          Show this help`);
}

async function main(): Promise<void> {
  const opts = parsePrebakeArgs(Bun.argv.slice(2));
  if (opts.help) {
    printUsage();
    return;
  }

  const packPath = resolve(opts.packPath);
  const rawPack = JSON.parse(await Bun.file(packPath).text());
  const pack = CurriculumPackFileSchema.parse(rawPack);
  const targets = selectTargetTopics(pack.topics, opts);

  console.log(
    `Prebake plan for "${pack.graphId}": ${targets.length} target topic(s)` +
      (opts.maxTier !== undefined ? ` (maxTier <= ${opts.maxTier})` : "") +
      (opts.dryRun ? " [DRY RUN]" : ""),
  );

  if (targets.length === 0) {
    console.log("No matching topics selected.");
    return;
  }

  if (opts.dryRun) {
    const rows: PrebakeResultRow[] = targets.map((t) => {
      const prompt = buildArtPlatePrompt(t);
      if (!prompt.includes("#fbf6ea") || !prompt.includes("18%")) {
        throw new Error(`Invalid prompt generated for ${t.id}`);
      }
      return {
        topicId: t.id,
        tier: t.tier ?? 0,
        status: "dry_run",
        qaScore: null,
        verifiedHotspots: t.visualPlan?.keyStructures.length ?? 0,
        webpKb: null,
        thumbKb: null,
      };
    });
    console.log(formatSummaryTable(rows));
    const sample = targets[0]!;
    console.log(`\nSample prompt (${sample.id}, key=${safeDiagramKey(sample.id, "plate")}):`);
    console.log(buildArtPlatePrompt(sample));
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set. Set GEMINI_API_KEY or pass --dry-run.");
  }
  const baseUrl = process.env.GEMINI_BASE_URL?.trim() || DEFAULT_GEMINI_BASE_URL;

  const rows: PrebakeResultRow[] = [];
  for (let i = 0; i < targets.length; i++) {
    const topic = targets[i]!;
    console.log(`[${i + 1}/${targets.length}] Processing ${topic.id} (T${topic.tier ?? 0})...`);
    try {
      const row = await bakeSingleTopic(topic, opts, apiKey, baseUrl);
      rows.push(row);
    } catch (err) {
      console.error(`  failed for ${topic.id}: ${(err as Error).message}`);
      rows.push({
        topicId: topic.id,
        tier: topic.tier ?? 0,
        status: "failed",
        qaScore: null,
        verifiedHotspots: 0,
        webpKb: null,
        thumbKb: null,
        note: (err as Error).message,
      });
    }
  }

  console.log("\n" + formatSummaryTable(rows));
  const failures = rows.filter((r) => r.status === "failed");
  if (failures.length > 0) {
    process.exit(1);
  }
}

if (import.meta.main) {
  main().catch((err) => {
    console.error(`prebake-diagrams error: ${(err as Error).message}`);
    process.exit(1);
  });
}
