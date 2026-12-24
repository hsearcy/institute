import {
  MATH_CURRICULUM_ID,
  type MonsterSpeciesId,
  type PlayerGender,
} from "@institute/shared";
import {
  chainOf,
  type Voyage,
  type VoyageIsland,
  type VoyageStatus,
  type VoyageTopic,
} from "../../rpg/masteryMapModel";
import type { MasterySubgraph } from "../../rpg/tutor";
import { escapeHtml as esc } from "../../rpg/icons";
import { portraitUrl } from "./icons";

export interface HabitatTheme {
  habitat: string;
  short: string;
  wildling: string;
  speciesId: MonsterSpeciesId;
  color: string;
  soft: string;
  dark: string;
}

const HABITAT_THEMES: Record<string, HabitatTheme> = {
  "Counting & Cardinality": {
    habitat: "Sunmeadow Glade",
    short: "Counting",
    wildling: "Twigkin",
    speciesId: "twigkin",
    color: "#3aa856",
    soft: "#e4f7e7",
    dark: "#1f6432",
  },
  "Addition & Subtraction": {
    habitat: "Ember Hollow",
    short: "Add & Sub",
    wildling: "Emberfox",
    speciesId: "emberfox",
    color: "#e56826",
    soft: "#ffebd9",
    dark: "#8c350c",
  },
  "Number Representation & Place Value": {
    habitat: "Pebblebrook Crag",
    short: "Place Value",
    wildling: "Pebblit",
    speciesId: "pebblit",
    color: "#cf8b17",
    soft: "#fff2cf",
    dark: "#754b06",
  },
  Measurement: {
    habitat: "Driftglass Brook",
    short: "Measurement",
    wildling: "Dewshell",
    speciesId: "dewshell",
    color: "#1b9aaa",
    soft: "#daf5f8",
    dark: "#0f5c66",
  },
  Geometry: {
    habitat: "Breeze Perch",
    short: "Geometry",
    wildling: "Puffowl",
    speciesId: "puffowl",
    color: "#397cd6",
    soft: "#e0eeff",
    dark: "#1b4784",
  },
  "Data & Statistics": {
    habitat: "Lantern Canopy",
    short: "Data",
    wildling: "Mothwick",
    speciesId: "mothwick",
    color: "#8e54d6",
    soft: "#f0e4ff",
    dark: "#4f2880",
  },
  "Multiplication & Division": {
    habitat: "Sparkstone Ridge",
    short: "Mult & Div",
    wildling: "Voltkit",
    speciesId: "voltkit",
    color: "#d49d06",
    soft: "#fff7d4",
    dark: "#765500",
  },
  Fractions: {
    habitat: "Prism Cove",
    short: "Fractions",
    wildling: "Prismite",
    speciesId: "prismite",
    color: "#cc4b85",
    soft: "#ffe2ef",
    dark: "#7a224a",
  },
  Algebra: {
    habitat: "Starfall Spire",
    short: "Algebra",
    wildling: "Glimstar",
    speciesId: "glimstar",
    color: "#4e5ed1",
    soft: "#e5e8ff",
    dark: "#283280",
  },
  Probability: {
    habitat: "Whisper Woods",
    short: "Probability",
    wildling: "Wispoot",
    speciesId: "wispoot",
    color: "#259b82",
    soft: "#dcf7f0",
    dark: "#125c4c",
  },
};

const DYNAMIC_PALETTES: readonly Omit<HabitatTheme, "short">[] = [
  {
    habitat: "Verdant Basin",
    wildling: "Twigkin",
    speciesId: "twigkin",
    color: "#2f9e5b",
    soft: "#e2f6ea",
    dark: "#195c34",
  },
  {
    habitat: "Cobalt Estuary",
    wildling: "Dewshell",
    speciesId: "dewshell",
    color: "#1b8ea6",
    soft: "#daf3f8",
    dark: "#0f5363",
  },
  {
    habitat: "Cinder Terrace",
    wildling: "Emberfox",
    speciesId: "emberfox",
    color: "#dc6329",
    soft: "#ffeadc",
    dark: "#85330e",
  },
  {
    habitat: "Amethyst Ridge",
    wildling: "Pebblit",
    speciesId: "pebblit",
    color: "#7f52cc",
    soft: "#eee4ff",
    dark: "#47287d",
  },
  {
    habitat: "Suncrest Reach",
    wildling: "Voltkit",
    speciesId: "voltkit",
    color: "#c98b12",
    soft: "#fff2cc",
    dark: "#704903",
  },
  {
    habitat: "Prism Shallows",
    wildling: "Prismite",
    speciesId: "prismite",
    color: "#c4477e",
    soft: "#ffe1ef",
    dark: "#732046",
  },
  {
    habitat: "Skyglass Perch",
    wildling: "Puffowl",
    speciesId: "puffowl",
    color: "#3672c9",
    soft: "#dfecff",
    dark: "#1b4078",
  },
  {
    habitat: "Lantern Glade",
    wildling: "Mothwick",
    speciesId: "mothwick",
    color: "#1e937a",
    soft: "#daf5ef",
    dark: "#105748",
  },
  {
    habitat: "Starfall Cove",
    wildling: "Glimstar",
    speciesId: "glimstar",
    color: "#4a58c4",
    soft: "#e4e7ff",
    dark: "#252e75",
  },
  {
    habitat: "Whisper Hollow",
    wildling: "Wispoot",
    speciesId: "wispoot",
    color: "#b86b24",
    soft: "#fcebd9",
    dark: "#6e3c0e",
  },
];

function hashDomain(domain: string): number {
  let h = 2166136261;
  for (let i = 0; i < domain.length; i++) {
    h ^= domain.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const STATUS_LABEL: Record<VoyageStatus, string> = {
  mastered: "Mastered",
  practicing: "Practicing",
  ready: "Ready",
  locked: "Locked",
};

interface PoolLayout {
  domain: string;
  x: number;
  y: number;
  w: number;
  h: number;
  maxChips: number;
}

const PANORAMIC_POOLS: PoolLayout[] = [
  // Headwaters
  { domain: "Counting & Cardinality", x: 138, y: 196, w: 196, h: 176, maxChips: 3 },
  // Upper Valley
  { domain: "Number Representation & Place Value", x: 472, y: 102, w: 204, h: 118, maxChips: 2 },
  { domain: "Addition & Subtraction", x: 472, y: 280, w: 204, h: 148, maxChips: 3 },
  // Mid Basin
  { domain: "Data & Statistics", x: 862, y: 74, w: 190, h: 82, maxChips: 1 },
  { domain: "Multiplication & Division", x: 862, y: 190, w: 196, h: 114, maxChips: 2 },
  { domain: "Measurement", x: 862, y: 314, w: 194, h: 100, maxChips: 2 },
  // Mastery Delta
  { domain: "Fractions", x: 1224, y: 74, w: 186, h: 86, maxChips: 1 },
  { domain: "Geometry", x: 1224, y: 174, w: 186, h: 80, maxChips: 1 },
  { domain: "Algebra", x: 1224, y: 266, w: 186, h: 72, maxChips: 1 },
  { domain: "Probability", x: 1224, y: 348, w: 186, h: 66, maxChips: 0 },
];

export function habitatThemeFor(domain: string): HabitatTheme {
  const known = HABITAT_THEMES[domain];
  if (known) return known;
  const palette = DYNAMIC_PALETTES[hashDomain(domain) % DYNAMIC_PALETTES.length];
  return {
    ...palette,
    habitat: domain,
    short: domain,
  };
}

function buildDynamicPools(islands: readonly VoyageIsland[]): {
  pools: PoolLayout[];
  colHeaders: Array<{ x: number; label: string }>;
} {
  if (islands.length === 0) return { pools: [], colHeaders: [] };
  const colCount = Math.min(4, Math.max(1, islands.length));
  const sorted = [...islands].sort(
    (a, b) => a.minDepth - b.minDepth || a.maxDepth - b.maxDepth || a.index - b.index,
  );
  const columns: VoyageIsland[][] = Array.from({ length: colCount }, () => []);
  sorted.forEach((isl, idx) => {
    const colIdx = Math.min(
      colCount - 1,
      Math.floor((idx * colCount) / sorted.length),
    );
    columns[colIdx].push(isl);
  });

  const colCentersByCount: Record<number, number[]> = {
    1: [695],
    2: [380, 1010],
    3: [230, 695, 1160],
    4: [152, 502, 872, 1226],
  };
  const colWidthsByCount: Record<number, number> = {
    1: 300,
    2: 260,
    3: 232,
    4: 208,
  };
  const labelsByCount: Record<number, string[]> = {
    1: ["FOUNDATIONS"],
    2: ["FOUNDATIONS", "SYNTHESIS"],
    3: ["FOUNDATIONS", "CORE MECHANISMS", "SYNTHESIS"],
    4: ["FOUNDATIONS", "CORE SYSTEMS", "INTEGRATION", "MASTERY"],
  };
  const centers = colCentersByCount[colCount] ?? colCentersByCount[4];
  const poolW = colWidthsByCount[colCount] ?? 208;
  const labels = labelsByCount[colCount] ?? labelsByCount[4];

  const topY = 38;
  const availH = 342;
  const gap = 14;
  const pools: PoolLayout[] = [];

  columns.forEach((colIslands, cIdx) => {
    const n = colIslands.length;
    if (n === 0) return;
    const rawH = Math.floor((availH - gap * (n - 1)) / n);
    const poolH = Math.max(66, Math.min(168, rawH));
    const totalH = poolH * n + gap * (n - 1);
    const startY = topY + Math.max(0, (availH - totalH) / 2);
    const maxChips =
      poolH >= 140 ? 3 : poolH >= 110 ? 2 : poolH >= 84 ? 1 : 0;

    colIslands.forEach((isl, rIdx) => {
      pools.push({
        domain: isl.domain,
        x: centers[cIdx],
        y: Math.round(startY + rIdx * (poolH + gap) + poolH / 2),
        w: poolW,
        h: poolH,
        maxChips,
      });
    });
  });

  const colHeaders = centers.map((x, idx) => ({
    x,
    label: labels[idx] ?? `STAGE ${idx + 1}`,
  }));
  return { pools, colHeaders };
}

/** Keeps all kid-facing and journal strings free of dashes and raw template tokens. */
function cleanText(text: string | undefined | null, childName: string): string {
  return (text ?? "")
    .replaceAll("{{name}}", childName || "your child")
    .replace(/[–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function bezier(x1: number, y1: number, x2: number, y2: number, curve = 0.48): string {
  const dx = x2 - x1;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx * curve).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx * curve).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function svgPortrait(
  clipId: string,
  src: string,
  cx: number,
  cy: number,
  r: number,
  strokeColor: string,
): string {
  return `
    <defs><clipPath id="iw-ws-clip-${clipId}"><circle cx="${cx}" cy="${cy}" r="${r}" /></clipPath></defs>
    <circle cx="${cx}" cy="${cy}" r="${r + 2}" fill="#fffdf8" stroke="${strokeColor}" stroke-width="1.9" />
    <image href="${esc(src)}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" clip-path="url(#iw-ws-clip-${clipId})" preserveAspectRatio="xMidYMid slice" />
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="1.4" />
  `;
}

/** Picks the most helpful initial focus skill for a learner's live progress. */
export function pickInitialWatershedTopic(voyage: Voyage): VoyageTopic | null {
  if (!voyage.topics.length) return null;
  const practicing = voyage.topics
    .filter((t) => t.status === "practicing")
    .sort((a, b) => b.depth - a.depth);
  if (practicing.length) return practicing[0];

  const readyWithPrereqs = voyage.topics
    .filter((t) => t.status === "ready" && t.prereqs.length > 0)
    .sort((a, b) => b.depth - a.depth);
  if (readyWithPrereqs.length) return readyWithPrereqs[0];

  const masteredWithFlow = voyage.topics
    .filter((t) => t.status === "mastered")
    .sort((a, b) => b.depth - a.depth);
  if (masteredWithFlow.length) return masteredWithFlow[0];

  return voyage.topics[0];
}

export interface WatershedRenderOptions {
  profileName: string;
  gender: PlayerGender;
  voyage: Voyage | null;
  selectedTopicId: string | null;
  trayOpen: boolean;
  curriculumId?: string;
  curriculumTitle?: string;
  subgraphs?: MasterySubgraph[];
  activeSubgraphId?: string | null;
  subgraphRoadmapOpen?: boolean;
  expandingTopicId?: string | null;
  noticeText?: string | null;
  canGenerateGraph?: boolean;
}

function renderSubgraphRoadmap(
  subgraphs: readonly MasterySubgraph[],
  activeSubgraphId: string | null | undefined,
  canGenerateGraph: boolean,
): string {
  const byId = new Map(subgraphs.map((s) => [s.id, s]));
  const tierMap = new Map<number, MasterySubgraph[]>();
  for (const sg of subgraphs) {
    const tier = sg.tier ?? 0;
    const arr = tierMap.get(tier) ?? [];
    arr.push(sg);
    tierMap.set(tier, arr);
  }
  const tiers = [...tierMap.entries()].sort((a, b) => a[0] - b[0]);
  const readyCount = subgraphs.filter((s) => s.status === "ready").length;

  const tiersHtml = tiers
    .map(([tier, items]) => {
      const cardsHtml = items
        .map((sg) => {
          const isReady = sg.status === "ready";
          const isGenerating = sg.status === "generating";
          const isActive = isReady && activeSubgraphId === sg.id;
          const prereqNames = sg.prereqSubgraphIds
            .map((pid) => byId.get(pid)?.title ?? pid)
            .filter(Boolean);
          const statusBadge = isReady
            ? `Ready · ${sg.mastered ?? 0}/${sg.topicCount} mastered`
            : isGenerating
              ? "Generating..."
              : "Planned · Generate";
          const cls = isReady
            ? `iw-ws-sg-card is-ready${isActive ? " is-active" : ""}`
            : isGenerating
              ? "iw-ws-sg-card is-generating"
              : "iw-ws-sg-card is-planned";
          const dataAttr = isReady
            ? `data-ws-subgraph-filter="${esc(sg.id)}"`
            : isGenerating
              ? "disabled"
              : `data-ws-subgraph-generate="${esc(sg.id)}"`;
          return `
            <button type="button" class="${cls}" ${dataAttr}>
              <div class="iw-ws-sg-head">
                <span class="iw-ws-sg-title">${esc(sg.title)}</span>
                <span class="iw-ws-sg-badge ${esc(sg.status)}">${esc(statusBadge)}</span>
              </div>
              ${
                prereqNames.length > 0
                  ? `<div class="iw-ws-sg-prereqs">From: ${esc(prereqNames.join(", "))}</div>`
                  : `<div class="iw-ws-sg-prereqs">Foundation track</div>`
              }
            </button>
          `;
        })
        .join("");

      return `
        <div class="iw-ws-sg-tier">
          <div class="iw-ws-sg-tier-label">Tier ${tier}</div>
          <div class="iw-ws-sg-tier-cards">${cardsHtml}</div>
        </div>
      `;
    })
    .join("");

  return `
    <div class="iw-ws-roadmap" data-ws-roadmap="true">
      <div class="iw-ws-roadmap-head">
        <div class="iw-ws-roadmap-title-group">
          <span class="iw-ws-roadmap-title">Curriculum Subgraph Roadmap</span>
          <span class="iw-ws-roadmap-sub">${readyCount} of ${subgraphs.length} subgraphs ready · Click Ready to filter or Planned to generate</span>
        </div>
        <div class="iw-ws-roadmap-actions">
          <button type="button" class="iw-ws-pill iw-ws-pill-btn${!activeSubgraphId ? " is-active" : ""}" data-ws-subgraph-filter="">All Ready</button>
          ${
            canGenerateGraph
              ? `<button type="button" class="iw-ws-pill iw-ws-pill-btn" data-ws-new-graph="true">+ New Topic Graph</button>`
              : ""
          }
        </div>
      </div>
      <div class="iw-ws-roadmap-tiers">${tiersHtml}</div>
    </div>
  `;
}

/**
 * Renders the full Wildreach Skill Watershed + Focus Lens Live Split Workbench.
 */
export function renderWatershedPanel(opts: WatershedRenderOptions): string {
  const { profileName, voyage, trayOpen } = opts;
  const isCustom =
    Boolean(opts.curriculumId) && opts.curriculumId !== MATH_CURRICULUM_ID;
  const subgraphs = opts.subgraphs ?? [];
  const hasSubgraphs = subgraphs.length > 0;
  const roadmapOpen = opts.subgraphRoadmapOpen ?? hasSubgraphs;
  const activeSubgraph = opts.activeSubgraphId
    ? subgraphs.find((s) => s.id === opts.activeSubgraphId) ?? null
    : null;
  const eyebrowPrefix = isCustom ? "LEARNING JOURNAL" : "PARENT JOURNAL";
  const mainTitle = isCustom
    ? `${opts.curriculumTitle || "Knowledge"} Skill Map`
    : "Wildreach Skill Watershed";

  const closeHtml = `<button type="button" class="iw-btn iw-btn-secondary iw-btn-sm iw-parent-top-close" data-action="close">Close</button>`;
  const footer = `
    <footer class="iw-ws-footer">
      <div class="iw-ws-footer-hint">Click any lake stone above or causal card below · Amber shows prerequisites, Teal shows unlocks</div>
      <div class="iw-ws-footer-actions">
        <button type="button" data-action="parent">Back to the journal</button>
        <button type="button" data-action="topic-timeline">Topic timeline</button>
        <button type="button" class="rpg-primary" data-action="close">Back to adventure</button>
      </div>
    </footer>
  `;

  const headerBase = (subtitle: string) => `
    <header class="iw-ws-header">
      ${closeHtml}
      <div class="iw-ws-header-left">
        <p class="rpg-eyebrow">${eyebrowPrefix} · ${esc(profileName)}</p>
        <div class="iw-ws-title-row">
          <h2 id="rpg-dialog-title">${esc(mainTitle)}</h2>
          <p class="iw-ws-subtitle">${esc(subtitle)}</p>
        </div>
      </div>
      <div class="iw-ws-legend" aria-label="Skill status key">
        <span class="iw-ws-legend-item"><i class="iw-ws-dot mastered"></i>Mastered</span>
        <span class="iw-ws-legend-item"><i class="iw-ws-dot practicing"></i>Practicing</span>
        <span class="iw-ws-legend-item"><i class="iw-ws-dot ready"></i>Ready</span>
        <span class="iw-ws-legend-item"><i class="iw-ws-dot locked"></i>Locked</span>
      </div>
    </header>
  `;

  if (!voyage || !voyage.topics.length) {
    return `
      <div class="iw-ws-panel">
        ${headerBase(
          isCustom
            ? "Explore prerequisite pathways and generate new subgraphs as you go"
            : "How math topics feed into each other across Wildling habitats",
        )}
        ${
          hasSubgraphs
            ? renderSubgraphRoadmap(
                subgraphs,
                opts.activeSubgraphId,
                Boolean(opts.canGenerateGraph),
              )
            : ""
        }
        <p class="rpg-journal-empty" role="status">${
          voyage
            ? isCustom
              ? "No topics are available in this view yet. Generate a subgraph above or pick All Ready to inspect active topics."
              : "No math topics are available yet. The skill watershed will appear when the learning tree is ready."
            : "Could not load the skill map. Your saved progress is unchanged. Go back to the journal and try again."
        }</p>
        ${footer}
      </div>
    `;
  }

  const byId = new Map(voyage.topics.map((t) => [t.id, t]));
  const topic =
    (opts.selectedTopicId ? byId.get(opts.selectedTopicId) : null) ??
    pickInitialWatershedTopic(voyage) ??
    voyage.topics[0];

  const upSet = chainOf(voyage, topic.id, "below");
  const dnSet = chainOf(voyage, topic.id, "above");
  const parents = voyage.links
    .filter((l) => l.to.id === topic.id)
    .map((l) => l.from);
  const children = voyage.links
    .filter((l) => l.from.id === topic.id)
    .map((l) => l.to);

  const masteredTotal = voyage.topics.filter((t) => t.status === "mastered").length;
  const totalSkills = voyage.topics.length;
  const focusTheme = habitatThemeFor(topic.domain);

  // Build pool descriptors mapped to the islands present in voyage.
  // Preserve exact panoramic coordinates for the 10 built-in Math domains;
  // dynamically lay out columns for any custom knowledge graph domains.
  const islandByDomain = new Map(voyage.islands.map((isl) => [isl.domain, isl]));
  const knownDomains = new Set(PANORAMIC_POOLS.map((p) => p.domain));
  const useStaticMathLayout =
    !isCustom && voyage.islands.every((isl) => knownDomains.has(isl.domain));

  let rawPools: PoolLayout[];
  let colHeaders: Array<{ x: number; label: string }>;
  if (useStaticMathLayout) {
    rawPools = PANORAMIC_POOLS.filter((p) => islandByDomain.has(p.domain));
    colHeaders = [
      { x: 138, label: "HEADWATERS" },
      { x: 472, label: "UPPER VALLEY" },
      { x: 862, label: "MID BASIN" },
      { x: 1224, label: "MASTERY DELTA" },
    ];
  } else {
    const dyn = buildDynamicPools(voyage.islands);
    rawPools = dyn.pools;
    colHeaders = dyn.colHeaders;
  }

  const pools = rawPools.map((p) => ({
    ...p,
    island: islandByDomain.get(p.domain)!,
    theme: habitatThemeFor(p.domain),
  }));
  const poolByIsland = new Map(pools.map((p) => [p.island.index, p]));

  // Aggregate cross-domain links
  const crossCounts = new Map<string, { from: number; to: number; count: number }>();
  for (const link of voyage.links) {
    if (!link.crossIsland) continue;
    const key = `${link.from.island}|${link.to.island}`;
    const entry = crossCounts.get(key) ?? {
      from: link.from.island,
      to: link.to.island,
      count: 0,
    };
    entry.count += 1;
    crossCounts.set(key, entry);
  }

  const flows = [...crossCounts.values()]
    .filter((f) => {
      const a = poolByIsland.get(f.from);
      const b = poolByIsland.get(f.to);
      return !!a && !!b && a.x <= b.x;
    })
    .sort((a, b) => poolByIsland.get(a.to)!.y - poolByIsland.get(b.to)!.y);

  const outCursor = new Map<number, number>();
  const inCursor = new Map<number, number>();
  const outTotal = new Map<number, number>();
  const inTotal = new Map<number, number>();
  for (const f of flows) {
    const a = poolByIsland.get(f.from)!;
    const b = poolByIsland.get(f.to)!;
    if (Math.abs(a.x - b.x) < 20) continue;
    outTotal.set(f.from, (outTotal.get(f.from) ?? 0) + f.count);
    inTotal.set(f.to, (inTotal.get(f.to) ?? 0) + f.count);
  }

  const placedPills: Array<{ x: number; y: number }> = [];
  const riversSvg = flows
    .map((f) => {
      const a = poolByIsland.get(f.from)!;
      const b = poolByIsland.get(f.to)!;
      const isSameCol = Math.abs(a.x - b.x) < 20;

      const carriesUp = voyage.links.some(
        (l) =>
          l.from.island === f.from &&
          l.to.island === f.to &&
          (l.to.id === topic.id || upSet.has(l.to.id)) &&
          upSet.has(l.from.id),
      );
      const carriesDn = voyage.links.some(
        (l) =>
          l.from.island === f.from &&
          l.to.island === f.to &&
          (l.from.id === topic.id || dnSet.has(l.from.id)) &&
          dnSet.has(l.to.id),
      );

      const thick = Math.max(5, Math.min(20, (3.8 + f.count * 2.4) * 0.72));
      const fillStroke = carriesUp
        ? "#f0a629"
        : carriesDn
          ? "#24b7c7"
          : "#96cbd2";
      const lineStroke = carriesUp
        ? "#b86c04"
        : carriesDn
          ? "#0f6d7a"
          : "#659ea7";
      const opacity = carriesUp || carriesDn ? 0.9 : 0.36;

      let dPath: string;
      let bx: number;
      let by: number;
      if (isSameCol) {
        const sx = a.x;
        const sy = a.y + a.h / 2 - 3;
        const ex = b.x;
        const ey = b.y - b.h / 2 + 3;
        dPath = `M ${sx} ${sy} L ${ex} ${ey}`;
        bx = sx;
        by = (sy + ey) / 2;
      } else {
        const oUsed = outCursor.get(f.from) ?? 0;
        const iUsed = inCursor.get(f.to) ?? 0;
        const oTot = outTotal.get(f.from) ?? 1;
        const iTot = inTotal.get(f.to) ?? 1;
        const sy =
          a.y - a.h * 0.32 + ((oUsed + f.count / 2) / oTot) * (a.h * 0.64);
        const ey =
          b.y - b.h * 0.32 + ((iUsed + f.count / 2) / iTot) * (b.h * 0.64);
        outCursor.set(f.from, oUsed + f.count);
        inCursor.set(f.to, iUsed + f.count);
        const sx = a.x + a.w / 2 - 4;
        const ex = b.x - b.w / 2 + 4;
        dPath = bezier(sx, sy, ex, ey, 0.48);
        const tPos = b.x - a.x > 500 ? 0.33 : 0.5;
        bx = sx + (ex - sx) * tPos;
        by = sy + (ey - sy) * tPos;
      }

      let showPill = carriesUp || carriesDn || f.count >= 4;
      if (showPill) {
        for (const pp of placedPills) {
          if (Math.abs(bx - pp.x) < 50 && Math.abs(by - pp.y) < 20) {
            if (!carriesUp && !carriesDn) {
              showPill = false;
              break;
            }
            by += by >= pp.y ? 22 : -22;
          }
        }
        if (showPill) placedPills.push({ x: bx, y: by });
      }

      const pill = showPill
        ? `<g transform="translate(${bx.toFixed(1)}, ${by.toFixed(1)})">
             <rect x="-23" y="-9" width="46" height="18" rx="9" fill="${
               carriesUp ? "#fff3cf" : carriesDn ? "#d7f5f8" : "#fffdf8"
             }" stroke="${lineStroke}" stroke-width="1.5" />
             <text x="0" y="3.2" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="10" font-weight="700" fill="${
               carriesUp ? "#7d4a02" : carriesDn ? "#0d5863" : "#4d6f75"
             }">${f.count} ${f.count === 1 ? "link" : "links"}</text>
           </g>`
        : "";

      return `
        <g>
          <path d="${dPath}" fill="none" stroke="${fillStroke}" stroke-width="${thick.toFixed(1)}" stroke-linecap="round" opacity="${opacity}" />
          <path d="${dPath}" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-dasharray="5 8" stroke-linecap="round" opacity="${carriesUp || carriesDn ? 0.78 : 0.4}" />
          ${pill}
        </g>
      `;
    })
    .join("");

  const upIslands = new Set([...upSet].map((id) => byId.get(id)!.island));
  const dnIslands = new Set([...dnSet].map((id) => byId.get(id)!.island));

  const lakesSvg = pools
    .map((p) => {
      const { island, theme } = p;
      const isFocus = island.index === topic.island;
      const isUp = upIslands.has(island.index);
      const isDn = dnIslands.has(island.index);
      const rx = p.x - p.w / 2;
      const ry = p.y - p.h / 2;
      const border = isFocus
        ? "#382b23"
        : isUp
          ? "#d98c12"
          : isDn
            ? "#1697a6"
            : theme.color;
      const bw = isFocus ? 3.2 : isUp || isDn ? 2.4 : 1.9;

      const sortedTopics = [...island.topics].sort((a, b) => {
        const sc = (x: VoyageTopic) =>
          x.id === topic.id
            ? 100
            : upSet.has(x.id)
              ? 80
              : dnSet.has(x.id)
                ? 60
                : x.status === "practicing"
                  ? 40
                  : x.status === "ready"
                    ? 35
                    : x.status === "mastered"
                      ? 30
                      : 10;
        return sc(b) - sc(a) || a.depth - b.depth;
      });
      const leadTopic = sortedTopics[0];
      const shownTopics = sortedTopics.slice(0, p.maxChips);

      const headerR = 14;
      const headerY = ry + 21;
      const dnCount = [...dnSet].filter(
        (id) => byId.get(id)?.island === island.index,
      ).length;
      const subTxt = isFocus
        ? `${island.mastered}/${island.topics.length} · Focused`
        : dnCount && !isUp
          ? `+${dnCount} unlocked`
          : `${island.mastered}/${island.topics.length} mastered`;

      const chipsSvg = shownTopics
        .map((t, idx) => {
          const isSel = t.id === topic.id;
          const isTU = upSet.has(t.id);
          const isTD = dnSet.has(t.id);
          const chipH = 20;
          const cy = ry + 42 + idx * 24;
          const bg = isSel
            ? "#382b23"
            : isTU
              ? "#fff2c4"
              : isTD
                ? "#d6f6fa"
                : "#fffdf8";
          const fg = isSel ? "#fffdf8" : "#382b23";
          const st = isSel
            ? "#f7b731"
            : isTU
              ? "#d98c12"
              : isTD
                ? "#1697a6"
                : "rgba(75,59,49,0.28)";
          const cleanLbl = cleanText(t.kidLabel, profileName);
          const lbl =
            cleanLbl.length > 16 ? `${cleanLbl.slice(0, 15)}…` : cleanLbl;
          return `
            <g class="iw-ws-click" data-ws-topic="${esc(t.id)}">
              <rect x="${rx + 8}" y="${cy}" width="${p.w - 16}" height="${chipH}" rx="${chipH / 2}" fill="${bg}" stroke="${st}" stroke-width="${isSel ? 2.1 : 1.4}" />
              <text x="${p.x}" y="${cy + 13.6}" text-anchor="middle" font-family="Nunito, sans-serif" font-size="10.2" font-weight="800" fill="${fg}">${esc(lbl)}</text>
            </g>
          `;
        })
        .join("");

          const shortTitleRaw = cleanText(theme.short, profileName);
          const maxTitleChars = p.w >= 250 ? 24 : p.w >= 220 ? 20 : 18;
          const shortTitle =
            shortTitleRaw.length > maxTitleChars
              ? `${shortTitleRaw.slice(0, maxTitleChars - 1)}…`
              : shortTitleRaw;
          return `
        <g>
          <rect x="${rx - 3}" y="${ry - 3}" width="${p.w + 6}" height="${p.h + 6}" rx="20" fill="${theme.soft}" opacity="0.65" />
          <rect class="iw-ws-click" data-ws-lake="${island.index}" data-ws-topic="${esc(leadTopic?.id ?? "")}" x="${rx}" y="${ry}" width="${p.w}" height="${p.h}" rx="17" fill="#fffdf8" stroke="${border}" stroke-width="${bw}" />
          <g class="iw-ws-click" data-ws-lake="${island.index}" data-ws-topic="${esc(leadTopic?.id ?? "")}">
            ${svgPortrait(`lake-${island.index}`, portraitUrl(theme.speciesId), rx + headerR + 8, headerY, headerR, theme.color)}
            <text x="${rx + headerR * 2 + 15}" y="${headerY - 2}" font-family="Fredoka, sans-serif" font-size="12" font-weight="700" fill="#382b23">${esc(shortTitle)}</text>
            <text x="${rx + headerR * 2 + 15}" y="${headerY + 11}" font-family="Nunito, sans-serif" font-size="10" font-weight="800" fill="${isDn && !isFocus ? "#0d6875" : theme.dark}">${esc(subTxt)}</text>
          </g>
          ${chipsSvg}
        </g>
      `;
    })
    .join("");

  // Upstream & Downstream lists for the 3-column Focus Lens
  const upstreamList = [...upSet]
    .map((id) => byId.get(id)!)
    .sort((a, b) => b.depth - a.depth || a.kidLabel.localeCompare(b.kidLabel));

  const rippleCounts = new Map<number, number>();
  for (const id of dnSet) {
    const t = byId.get(id);
    if (!t) continue;
    rippleCounts.set(t.island, (rippleCounts.get(t.island) ?? 0) + 1);
  }
  const rippleList = [...rippleCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([islandIdx, count]) => {
      const isl = voyage.islands[islandIdx];
      const sample = [...dnSet]
        .map((id) => byId.get(id)!)
        .find((t) => t.island === islandIdx);
      return {
        island: isl,
        theme: habitatThemeFor(isl.domain),
        count,
        sampleId: sample?.id ?? isl.topics[0]?.id ?? "",
      };
    });

  const leftCardsHtml = upstreamList.length
    ? upstreamList
        .slice(0, 6)
        .map((t) => {
          const th = habitatThemeFor(t.domain);
          const isDirect = parents.some((p) => p.id === t.id);
          return `
            <button type="button" class="iw-ws-node-card gold" data-ws-left data-ws-topic="${esc(t.id)}">
              <img src="${esc(portraitUrl(th.speciesId))}" alt="${esc(th.wildling)}" />
              <div class="iw-ws-node-body">
                <div class="iw-ws-node-title">${esc(cleanText(t.kidLabel, profileName))}</div>
                <div class="iw-ws-node-meta">${esc(th.habitat)} · ${isDirect ? "Direct" : `Step ${t.depth + 1}`}</div>
              </div>
              <span class="iw-ws-status ${esc(t.status)}">${esc(STATUS_LABEL[t.status])}</span>
            </button>
          `;
        })
        .join("")
    : `<div class="iw-ws-empty-card">Starting foundation skill. No earlier skills are needed before this one.</div>`;

  const rightCardsHtml = children.length
    ? children
        .slice(0, 5)
        .map((t) => {
          const th = habitatThemeFor(t.domain);
          return `
            <button type="button" class="iw-ws-node-card teal" data-ws-right data-ws-topic="${esc(t.id)}">
              <img src="${esc(portraitUrl(th.speciesId))}" alt="${esc(th.wildling)}" />
              <div class="iw-ws-node-body">
                <div class="iw-ws-node-title">${esc(cleanText(t.kidLabel, profileName))}</div>
                <div class="iw-ws-node-meta">${esc(th.habitat)} · Direct unlock</div>
              </div>
              <span class="iw-ws-status ${esc(t.status)}">${esc(STATUS_LABEL[t.status])}</span>
            </button>
          `;
        })
        .join("")
    : `<div class="iw-ws-empty-card">Capstone skill at the top of this branch.</div>`;

  const focusIsland = voyage.islands[topic.island];
  const trayChipsHtml = focusIsland.topics
    .map((t) => {
      const cls =
        t.id === topic.id
          ? "selected"
          : upSet.has(t.id)
            ? "up"
            : dnSet.has(t.id)
              ? "dn"
              : "";
      return `<button type="button" class="iw-ws-tray-chip ${cls}" data-ws-topic="${esc(t.id)}">${esc(cleanText(t.kidLabel, profileName))}</button>`;
    })
    .join("");

  const promptClean = cleanText(topic.assessmentPrompt, profileName);
  const accuracyText = topic.attempts
    ? `${topic.correct} of ${topic.attempts} correct`
    : "No answers yet";
  const readySubgraphsCount = subgraphs.filter((s) => s.status === "ready").length;
  const colHeaderSvg = colHeaders
    .map((c) => `<text x="${c.x}" y="20">${esc(c.label)}</text>`)
    .join("");
  const isExpandingThis = opts.expandingTopicId === topic.id;
  const expandBtnHtml = isCustom
    ? `<button type="button" class="iw-ws-expand-btn" data-ws-expand-topic="${esc(topic.id)}" ${opts.expandingTopicId ? "disabled" : ""}>${isExpandingThis ? "Expanding deeper..." : "Expand Deeper"}</button>`
    : "";
  const noticeBannerHtml = opts.noticeText
    ? `<div class="iw-ws-notice-banner" role="status">${esc(opts.noticeText)}</div>`
    : "";

  return `
    <div class="iw-ws-panel">
      ${headerBase(
        activeSubgraph
          ? `Focused on ${activeSubgraph.title} · Click any stone or causal card below`
          : isCustom
            ? "Panoramic topic rivers synced live with the 3 column skill lens below"
            : "Panoramic topic rivers synced live with the 3 column skill lens below",
      )}
      ${noticeBannerHtml}
      ${
        hasSubgraphs && roadmapOpen
          ? renderSubgraphRoadmap(
              subgraphs,
              opts.activeSubgraphId,
              Boolean(opts.canGenerateGraph),
            )
          : ""
      }
      <div class="iw-ws-workbench">
        <div class="iw-ws-top">
          <div class="iw-ws-toolbar">
            <div class="iw-ws-toolbar-group">
              <span class="iw-ws-pill">${masteredTotal} of ${totalSkills} skills mastered</span>
              <span class="iw-ws-pill gold">Amber = Builds on (${upSet.size})</span>
              <span class="iw-ws-pill teal">Teal = Opens next (${dnSet.size})</span>
              ${
                activeSubgraph
                  ? `<button type="button" class="iw-ws-pill iw-ws-pill-btn" data-ws-subgraph-filter="">Showing: ${esc(activeSubgraph.title)} · Show All</button>`
                  : ""
              }
            </div>
            <div class="iw-ws-toolbar-group">
              ${
                hasSubgraphs
                  ? `<button type="button" class="iw-ws-pill iw-ws-pill-btn" data-ws-toggle-subgraphs="true" aria-expanded="${roadmapOpen}">${roadmapOpen ? "Hide Subgraph Map" : `Subgraph Map (${readySubgraphsCount}/${subgraphs.length} Ready)`}</button>`
                  : opts.canGenerateGraph && isCustom
                    ? `<button type="button" class="iw-ws-pill iw-ws-pill-btn" data-ws-new-graph="true">+ New Topic Graph</button>`
                    : ""
              }
              <button type="button" class="iw-ws-pill iw-ws-pill-btn" data-ws-toggle-tray aria-expanded="${trayOpen}">
                ${trayOpen ? `Hide ${esc(focusTheme.short)} skills` : `All ${focusIsland.topics.length} ${esc(focusTheme.short)} skills`}
              </button>
            </div>
          </div>

          <div class="iw-ws-svg-wrap">
            <svg class="iw-ws-svg" viewBox="0 0 1390 390" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Wildreach skill watershed">
              <g font-family="Fredoka, sans-serif" font-size="11.5" font-weight="700" fill="#547375" text-anchor="middle" opacity="0.9">
                ${colHeaderSvg}
              </g>
              ${riversSvg}
              ${lakesSvg}
            </svg>
          </div>
        </div>

        <div class="iw-ws-tray" ${trayOpen ? "" : "hidden"}>
          <div class="iw-ws-tray-head">
            <span class="iw-ws-tray-title">
              <img src="${esc(portraitUrl(focusTheme.speciesId))}" alt="${esc(focusTheme.wildling)}" />
              All ${focusIsland.topics.length} skills in ${esc(focusTheme.habitat)} (${esc(focusTheme.short)})
            </span>
            <span style="font-size:11px;font-weight:800;color:var(--iw-ink-soft)">Click any skill to light its rivers and causal chain</span>
          </div>
          <div class="iw-ws-tray-chips">${trayChipsHtml}</div>
        </div>

        <div class="iw-ws-lens" data-ws-lens-stage>
          <svg class="iw-ws-lens-svg" data-ws-lens-svg aria-hidden="true"></svg>

          <div class="iw-ws-col">
            <div class="iw-ws-col-head gold">
              <span>Builds On</span>
              <span>${upSet.size} ${upSet.size === 1 ? "prerequisite" : "prerequisites"}</span>
            </div>
            <div class="iw-ws-card-list">${leftCardsHtml}</div>
          </div>

          <div class="iw-ws-col iw-ws-col-center">
            <div class="iw-ws-hero" data-ws-lens-center>
              <div class="iw-ws-hero-top">
                <img class="iw-ws-hero-portrait" src="${esc(portraitUrl(focusTheme.speciesId))}" alt="${esc(focusTheme.wildling)}" />
                <div style="flex:1;min-width:0">
                  <div class="iw-ws-hero-domain" style="color:${focusTheme.dark}">${esc(focusTheme.habitat)} · ${esc(focusTheme.short)}</div>
                  <h3 class="iw-ws-hero-title">${esc(cleanText(topic.kidLabel, profileName))}</h3>
                  <div class="iw-ws-hero-full">${esc(cleanText(topic.name, profileName))} · ${esc(accuracyText)}</div>
                </div>
                <span class="iw-ws-status ${esc(topic.status)}">${esc(STATUS_LABEL[topic.status])}</span>
              </div>

              ${
                promptClean
                  ? `<div class="iw-ws-prompt"><strong>${isCustom ? "Check Recall · " : "Try Asking Together · "}</strong>${esc(promptClean)}</div>`
                  : ""
              }

              <div class="iw-ws-stats-row">
                <div class="iw-ws-stat-pill gold">${upSet.size} skills feed in</div>
                <div class="iw-ws-stat-pill teal">${dnSet.size} skills open across ${rippleList.length} ${rippleList.length === 1 ? "habitat" : "habitats"}</div>
              </div>
              ${expandBtnHtml ? `<div class="iw-ws-hero-actions">${expandBtnHtml}</div>` : ""}
            </div>
          </div>

          <div class="iw-ws-col">
            <div class="iw-ws-col-head teal">
              <span>Opens Up Next</span>
              <span>${children.length} direct · ${dnSet.size} total</span>
            </div>
            <div class="iw-ws-card-list">${rightCardsHtml}</div>
            ${
              rippleList.length
                ? `<div class="iw-ws-ripple-row">${rippleList
                    .slice(0, 6)
                    .map(
                      (r) =>
                        `<button type="button" class="iw-ws-ripple-chip" data-ws-topic="${esc(r.sampleId)}"><img src="${esc(portraitUrl(r.theme.speciesId))}" alt="${esc(r.theme.wildling)}" />${esc(r.theme.short)} +${r.count}</button>`,
                    )
                    .join("")}</div>`
                : ""
            }
          </div>
        </div>
      </div>
      ${footer}
    </div>
  `;
}

/**
 * Draws live aligned SVG Bezier ribbons connecting the Builds On cards into the
 * center Focus card and out to the Opens Up Next cards.
 */
export function syncWatershedLensConnectors(root: HTMLElement): void {
  const stage = root.querySelector<HTMLElement>("[data-ws-lens-stage]");
  const svg = root.querySelector<SVGSVGElement>("[data-ws-lens-svg]");
  const center = root.querySelector<HTMLElement>("[data-ws-lens-center]");
  if (!stage || !svg || !center) return;

  const sRect = stage.getBoundingClientRect();
  if (sRect.width < 40 || sRect.height < 40) return;

  const cRect = center.getBoundingClientRect();
  const cLeft = cRect.left - sRect.left;
  const cRight = cRect.right - sRect.left;
  const cMidY = cRect.top - sRect.top + cRect.height / 2;

  const paths: string[] = [];
  const leftCards = [...stage.querySelectorAll<HTMLElement>("[data-ws-left]")];
  leftCards.forEach((el, idx) => {
    const r = el.getBoundingClientRect();
    if (r.bottom < sRect.top || r.top > sRect.bottom) return;
    const x1 = r.right - sRect.left + 2;
    const y1 = r.top - sRect.top + r.height / 2;
    const spreadY = cMidY + (idx - (leftCards.length - 1) / 2) * 16;
    paths.push(
      `<path d="${bezier(x1, y1, cLeft - 4, spreadY, 0.5)}" fill="none" stroke="#e09114" stroke-width="2.7" stroke-linecap="round" opacity="0.84" marker-end="url(#iw-ws-arr-gold)" />`,
    );
  });

  const rightCards = [...stage.querySelectorAll<HTMLElement>("[data-ws-right]")];
  rightCards.forEach((el, idx) => {
    const r = el.getBoundingClientRect();
    if (r.bottom < sRect.top || r.top > sRect.bottom) return;
    const x2 = r.left - sRect.left - 4;
    const y2 = r.top - sRect.top + r.height / 2;
    const spreadY = cMidY + (idx - (rightCards.length - 1) / 2) * 18;
    paths.push(
      `<path d="${bezier(cRight + 2, spreadY, x2, y2, 0.5)}" fill="none" stroke="#189aa8" stroke-width="2.7" stroke-linecap="round" opacity="0.84" marker-end="url(#iw-ws-arr-teal)" />`,
    );
  });

  svg.setAttribute(
    "viewBox",
    `0 0 ${sRect.width.toFixed(1)} ${sRect.height.toFixed(1)}`,
  );
  svg.innerHTML = `
    <defs>
      <marker id="iw-ws-arr-gold" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
        <path d="M 0 1 L 9 5 L 0 9 z" fill="#e09114" />
      </marker>
      <marker id="iw-ws-arr-teal" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
        <path d="M 0 1 L 9 5 L 0 9 z" fill="#189aa8" />
      </marker>
    </defs>
    ${paths.join("")}
  `;
}
