// server/src/conceptDiagrams.ts — On-demand, disk-cached scientific textbook
// illustrations for Custom Knowledge Graph topics using Gemini image generation
// in Wildreach's warm Field Atlas watercolor-and-ink style.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Topic } from "@institute/shared";
import { resolveTutorConfig, type TutorConfig } from "./tutorLlm.ts";
import { sanitizeNoDashes } from "./curriculumGraphs.ts";

export type DiagramMode = "overview" | "mechanism";

const DEFAULT_DIAGRAM_MODEL = process.env.DIAGRAM_MODEL?.trim() || "gemini-3.1-flash-image";
const REPO_DIAGRAM_DIR = resolve(new URL("../../data/diagrams", import.meta.url).pathname);
const DIAGRAM_DIR = resolve(process.env.DIAGRAM_CACHE_DIR ?? REPO_DIAGRAM_DIR);

const inFlight = new Map<string, Promise<string | null>>();

function ensureDiagramDir(): void {
  if (!existsSync(DIAGRAM_DIR)) {
    mkdirSync(DIAGRAM_DIR, { recursive: true });
  }
}

export function safeDiagramKey(topicId: string, mode: DiagramMode): string {
  const cleanId = topicId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 72) || "topic";
  return `${cleanId}_${mode}`;
}

export function findCachedDiagramFile(topicId: string, mode: DiagramMode): string | null {
  const key = safeDiagramKey(topicId, mode);
  for (const ext of ["jpg", "png", "webp"]) {
    const fname = `${key}.${ext}`;
    if (existsSync(join(DIAGRAM_DIR, fname))) {
      return fname;
    }
  }
  return null;
}

/** Synchronous cache lookup returning `/diagrams/<file>` if already generated on disk. */
export function getCachedDiagramUrl(topicId: string, mode: DiagramMode = "overview"): string | null {
  const fname = findCachedDiagramFile(topicId, mode);
  return fname ? `/diagrams/${fname}` : null;
}

/** Resolve a safe filename inside the diagram cache directory for HTTP serving. */
export function resolveDiagramFilePath(filename: string): string | null {
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(filename)) return null;
  const full = join(DIAGRAM_DIR, filename);
  return existsSync(full) ? full : null;
}

function buildDiagramPrompt(topic: Topic, mode: DiagramMode, customBrief?: string): string {
  const concepts = (topic.keyConcepts ?? []).slice(0, 4).join("; ");
  const title = sanitizeNoDashes(topic.name);
  const desc = sanitizeNoDashes(topic.description);

  const focusBlock =
    mode === "mechanism"
      ? `Create a clear, step-by-step causal mechanism diagram showing HOW "${title}" works in action (left-to-right or comparative panels with crisp directional arrows and short bold labels). Focus on the active process: ${customBrief || concepts || desc}.`
      : `Create a clean, intuitive educational scientific textbook diagram explaining "${title}" so a smart newcomer immediately grasps the anatomy and core mental model. Key structures/ideas to depict and label clearly: ${customBrief || concepts || desc}.`;

  return [
    focusBlock,
    `Topic context: ${desc}`,
    `Art direction: Warm Field Atlas watercolor-and-ink scientific textbook illustration on a solid warm cream parchment background (#fbf6ea).`,
    `Visual rules:`,
    `- Clean dark sepia ink outlines with soft jewel-tone watercolor fills (teal, amber gold, warm coral, soft indigo).`,
    `- Crisp, accurately spelled, bold sans-serif labels with neat thin leader lines pointing directly to structures.`,
    `- Generous whitespace, uncluttered composition, 16:9 horizontal layout, no outer decorative border frame, no tiny unreadable paragraphs.`,
    `- Keep all labels short (1 to 4 words each) and scientifically accurate.`,
  ].join("\n");
}

/** Generate (or load from permanent disk cache) a Field Atlas scientific diagram
 *  for a concept topic. Returns `/diagrams/<filename>` or null if unavailable. */
export async function ensureTopicDiagram(
  topic: Topic,
  mode: DiagramMode = "overview",
  opts: { customBrief?: string; force?: boolean; cfg?: TutorConfig } = {},
): Promise<string | null> {
  if (!opts.force) {
    const cached = getCachedDiagramUrl(topic.id, mode);
    if (cached) return cached;
  }

  const cfg = opts.cfg ?? resolveTutorConfig();
  if (!cfg.geminiApiKey) return null;

  const key = safeDiagramKey(topic.id, mode);
  if (!opts.force && inFlight.has(key)) {
    return inFlight.get(key)!;
  }

  const task = (async (): Promise<string | null> => {
    try {
      ensureDiagramDir();
      const model = process.env.DIAGRAM_MODEL?.trim() || DEFAULT_DIAGRAM_MODEL;
      const url = `${cfg.geminiBaseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const prompt = buildDiagramPrompt(topic, mode, opts.customBrief);

      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": cfg.geminiApiKey!,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["IMAGE"] },
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => "");
        console.warn(`[diagrams] HTTP ${resp.status} for ${key}: ${errText.slice(0, 160)}`);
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
        console.warn(`[diagrams] no image returned for ${key}`);
        return null;
      }
      const mime = (imgPart.inlineData.mimeType || "image/jpeg").toLowerCase();
      const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
      const fname = `${key}.${ext}`;
      const buf = Buffer.from(imgPart.inlineData.data, "base64");
      writeFileSync(join(DIAGRAM_DIR, fname), buf);
      return `/diagrams/${fname}`;
    } catch (e) {
      console.warn(`[diagrams] failed for ${key}:`, (e as Error)?.message);
      return null;
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, task);
  return task;
}

/** Fire-and-forget background pre-warming for up to `limit` uncached concept topics. */
export function warmTopicDiagrams(
  topics: readonly Topic[],
  limit = 2,
  cfg: TutorConfig = resolveTutorConfig(),
): void {
  if (!cfg.geminiApiKey) return;
  let started = 0;
  for (const t of topics) {
    if (started >= limit) break;
    if (t.gen.kind !== "concept") continue;
    if (getCachedDiagramUrl(t.id, "overview")) continue;
    started += 1;
    void ensureTopicDiagram(t, "overview", { cfg });
  }
}
