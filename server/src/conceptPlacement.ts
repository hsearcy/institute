// server/src/conceptPlacement.ts — universal topological binary-search placement
// over any custom Knowledge Graph DAG. Groups topics by domain, picks median-depth
// probes, credits prerequisites downward via effectiveMastered, and finishes in ~6-10 probes.
import type {
  PlacementAnswerRecord,
  PlacementStrand,
  PlacementSummary,
  Topic,
} from "@institute/shared";
import { effectiveMastered, frontierTopics, hardDescendants } from "./graph.ts";

const STRAND_SLOTS: readonly PlacementStrand[] = [
  "arithmetic",
  "muldiv",
  "fractions",
  "applied",
];

const MAX_CONCEPT_PROBES = 10;
const MIN_TARGET_PROBES = 6;

export interface ConceptPlacementProbe {
  topic: Topic;
  topicId: string;
  difficulty: number;
  strand: PlacementStrand;
  strandLabel: string;
  rung: number;
  estimatedTotal: number;
}

/** Compute topological depth for each topic in a DAG (roots = 0). */
export function computeTopicDepths(topics: readonly Topic[]): Map<string, number> {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const memo = new Map<string, number>();
  const visiting = new Set<string>();

  const depthOf = (id: string): number => {
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    if (visiting.has(id)) return 0; // cycle guard
    visiting.add(id);
    const topic = byId.get(id);
    let maxParent = -1;
    if (topic) {
      for (const p of topic.prereqs) {
        if (byId.has(p)) {
          maxParent = Math.max(maxParent, depthOf(p));
        }
      }
    }
    visiting.delete(id);
    const d = maxParent + 1;
    memo.set(id, d);
    return d;
  };

  for (const t of topics) depthOf(t.id);
  return memo;
}

/** Group topics by domain in order of first appearance. */
function domainsForTopics(topics: readonly Topic[]): string[] {
  const seen = new Set<string>();
  const order: string[] = [];
  for (const t of topics) {
    if (!seen.has(t.domain)) {
      seen.add(t.domain);
      order.push(t.domain);
    }
  }
  return order;
}

export type PlacementFamiliarity = "beginner" | "intermediate" | "experienced";

/** Pick the next topological binary-search placement probe, or null when done. */
export function nextConceptPlacementProbe(
  topics: readonly Topic[],
  history: readonly PlacementAnswerRecord[],
  familiarity?: PlacementFamiliarity,
): ConceptPlacementProbe | null {
  if (topics.length === 0) return null;
  // Self-identified beginners skip the placement test and start at Tier-0 foundations.
  if (familiarity === "beginner") return null;

  const maxProbes = Math.min(MAX_CONCEPT_PROBES, topics.length);
  if (history.length >= maxProbes) return null;

  const topicList = [...topics];
  const depths = computeTopicDepths(topicList);
  const maxDepth = Math.max(1, ...depths.values());
  const domains = domainsForTopics(topicList);
  const domainIndex = new Map(domains.map((d, i) => [d, i]));

  const askedIds = new Set(history.map((h) => h.topicId));
  const correctCount = history.filter((h) => h.correct).length;
  // Early-exit for true beginners: if the learner misses the first 2 gentle probes,
  // or skips 2 consecutive probes, wrap up placement immediately and start at Tier-0.
  if (history.length >= 2 && correctCount === 0) return null;
  if (
    history.length >= 2 &&
    history[history.length - 1]?.skipped === true &&
    history[history.length - 2]?.skipped === true
  ) {
    return null;
  }

  const rawMastered = new Set(history.filter((h) => h.correct).map((h) => h.topicId));
  const knownMastered = effectiveMastered(topicList, rawMastered);

  // Any missed/skipped topic rules out itself and its hard descendants for placement credit.
  const knownUnmastered = new Set<string>();
  for (const h of history) {
    if (!h.correct) {
      knownUnmastered.add(h.topicId);
      for (const desc of hardDescendants(topicList, h.topicId)) {
        knownUnmastered.add(desc);
      }
    }
  }

  // Unresolved candidate topics not yet asked, not yet inferred mastered, and not ruled out.
  const unresolved = topicList.filter(
    (t) => !askedIds.has(t.id) && !knownMastered.has(t.id) && !knownUnmastered.has(t.id),
  );
  if (unresolved.length === 0) return null;

  // Count how many times each domain has already been probed so we cover breadth first.
  const probesByDomain = new Map<string, number>();
  const byId = new Map(topicList.map((t) => [t.id, t]));
  for (const h of history) {
    const t = byId.get(h.topicId);
    if (t) probesByDomain.set(t.domain, (probesByDomain.get(t.domain) ?? 0) + 1);
  }

  const unresolvedByDomain = new Map<string, Topic[]>();
  for (const t of unresolved) {
    const arr = unresolvedByDomain.get(t.domain);
    if (arr) arr.push(t);
    else unresolvedByDomain.set(t.domain, [t]);
  }

  const startGentle = correctCount === 0 && familiarity !== "experienced";
  const tierRank = (t: Topic) => (t.tier !== undefined ? t.tier : (depths.get(t.id) ?? 0));
  // Pick the domain with fewest probes so far (tie-breaking by Tier-0 / shallowest depth
  // on early probes so onboarding starts with intuitive ground-floor basics).
  const minTierOf = (list: Topic[]) =>
    list.reduce((m, t) => Math.min(m, tierRank(t)), Infinity);
  const minDepthOf = (list: Topic[]) =>
    list.reduce((m, t) => Math.min(m, depths.get(t.id) ?? 0), Infinity);
  const rankedDomains = [...unresolvedByDomain.entries()].sort((a, b) => {
    const pa = probesByDomain.get(a[0]) ?? 0;
    const pb = probesByDomain.get(b[0]) ?? 0;
    if (pa !== pb) return pa - pb;
    if (startGentle) {
      const ta = minTierOf(a[1]);
      const tb = minTierOf(b[1]);
      if (ta !== tb) return ta - tb;
      const ma = minDepthOf(a[1]);
      const mb = minDepthOf(b[1]);
      if (ma !== mb) return ma - mb;
    }
    if (b[1].length !== a[1].length) return b[1].length - a[1].length;
    return (domainIndex.get(a[0]) ?? 0) - (domainIndex.get(b[0]) ?? 0);
  });

  const [chosenDomain, domainCandidates] = rankedDomains[0]!;
  domainCandidates.sort((a, b) => {
    const ta = tierRank(a);
    const tb = tierRank(b);
    const da = depths.get(a.id) ?? 0;
    const db = depths.get(b.id) ?? 0;
    return (startGentle ? ta - tb : 0) || da - db || a.id.localeCompare(b.id);
  });

  // Start gentle at Tier-0 / depth 0 until the learner gets a probe right; once they show
  // prior mastery (or chose "experienced"), switch to median-depth binary search!
  const chosen = startGentle
    ? domainCandidates[0]!
    : domainCandidates[Math.floor(domainCandidates.length / 2)]!;
  const depth = depths.get(chosen.id) ?? 0;
  const rung = Math.max(0, Math.min(6, Math.round((depth / maxDepth) * 6)));
  const dIdx = domainIndex.get(chosenDomain) ?? 0;
  const strand = STRAND_SLOTS[dIdx % STRAND_SLOTS.length]!;

  // Estimate total probes needed (~6-10, bounded by remaining unresolved count).
  const remainingBound = Math.max(1, Math.min(maxProbes - history.length, Math.ceil(Math.log2(unresolved.length + 1)) + 1));
  const estimatedTotal = Math.min(
    maxProbes,
    Math.max(history.length + 1, Math.min(MIN_TARGET_PROBES + 2, history.length + remainingBound)),
  );

  return {
    topic: chosen,
    topicId: chosen.id,
    difficulty: correctCount === 0 ? 0.25 : Math.max(0.3, Math.min(0.85, 0.35 + (depth / maxDepth) * 0.45)),
    strand,
    strandLabel: chosen.domain,
    rung,
    estimatedTotal,
  };
}

/** Build the final placement summary from custom-DAG probe history. */
export function buildConceptPlacementSummary(
  topics: readonly Topic[],
  history: readonly PlacementAnswerRecord[],
  forceRung?: number,
): PlacementSummary {
  const topicList = [...topics];
  const validIds = new Set(topicList.map((t) => t.id));

  let masteredSet: Set<string>;
  if (forceRung === 0) {
    masteredSet = new Set();
  } else {
    const direct = new Set(
      history.filter((h) => h.correct && validIds.has(h.topicId)).map((h) => h.topicId),
    );
    masteredSet = effectiveMastered(topicList, direct);
  }

  const ratio = topicList.length > 0 ? masteredSet.size / topicList.length : 0;
  const placedRung =
    forceRung !== undefined
      ? Math.max(0, Math.min(6, forceRung))
      : Math.max(0, Math.min(6, Math.round(ratio * 6)));

  const rankTitles = [
    "Field Initiate",
    "Bench Apprentice",
    "Pathway Scout",
    "Lab Explorer",
    "Mechanism Specialist",
    "Lead Investigator",
    "Principal Fellow",
  ];
  const rankTitle = rankTitles[placedRung] ?? "Lab Explorer";

  const frontier = frontierTopics(topicList, masteredSet);
  const unlockedPreviewLabels = frontier.slice(0, 4).map((t) => t.kidLabel);

  const domains = domainsForTopics(topicList);
  const strandLevels: Record<string, number> = {};
  for (const domain of domains) {
    const inDomain = topicList.filter((t) => t.domain === domain);
    const masteredInDomain = inDomain.filter((t) => masteredSet.has(t.id)).length;
    strandLevels[domain] = inDomain.length
      ? Math.round((masteredInDomain / inDomain.length) * 6)
      : 0;
  }

  return {
    placedRung,
    gradeBand: "g45",
    rankTitle,
    masteredTopicIds: [...masteredSet],
    unlockedPreviewLabels,
    strandLevels,
  };
}
