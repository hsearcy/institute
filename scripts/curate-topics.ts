// scripts/curate-topics.ts — emit shared/src/topics.json from vendored taxonomy + curation.
import { readFileSync, writeFileSync } from "node:fs";
import { contractEdges, type Edge } from "./contract-graph.ts";
import { CURATION } from "./curation.ts";

type RawTopic = {
  id: string; name: string; domain: string; description: string;
  ageRangeStart: number; ageRangeEnd: number; evidence: string[]; assessmentPrompt: string;
};

const topics = JSON.parse(readFileSync("data/taxonomy/topics.json", "utf8")).topics as RawTopic[];
const deps = JSON.parse(readFileSync("data/taxonomy/dependencies.json", "utf8")).dependencies as Edge[];
const byId = new Map(topics.map((t) => [t.id, t]));

const curatedIds = new Set(CURATION.map((c) => c.id));
for (const c of CURATION) if (!byId.has(c.id) && !c.custom) throw new Error(`unknown taxonomy id ${c.id}`);
for (const c of CURATION)
  for (const id of [...(c.extraHelpPrereqs ?? []), ...(c.extraPrereqs ?? [])])
    if (!curatedIds.has(id)) throw new Error(`${c.id} extra prereq ${id} not in curation`);
const prereqs = contractEdges(deps, curatedIds);
for (const c of CURATION) {
  if (c.skipTaxonomyPrereqs) {
    prereqs.set(c.id, [...new Set(c.extraPrereqs ?? [])]);
  } else if (c.extraPrereqs?.length) {
    prereqs.set(c.id, [...new Set([...(prereqs.get(c.id) ?? []), ...c.extraPrereqs])]);
  }
}
// Soft edges become the remediation safety net: contract over hard+soft, then
// subtract the hard prereqs — advisory "step down to this if he struggles".
const unionPrereqs = contractEdges(deps, curatedIds, new Set(["hard", "soft"]));
for (const c of CURATION) {
  if (c.skipTaxonomyPrereqs) unionPrereqs.set(c.id, []);
}

const out = CURATION.map((c) => {
  const raw = byId.get(c.id);
  const t = c.custom ?? {
    name: raw!.name, domain: raw!.domain, ageRange: [raw!.ageRangeStart, raw!.ageRangeEnd],
    description: raw!.description, evidence: raw!.evidence, assessmentPrompt: raw!.assessmentPrompt,
  };
  return {
    id: c.id,
    name: t.name,
    kidLabel: c.kidLabel,
    domain: t.domain,
    ageRange: t.ageRange,
    description: c.override?.description ?? t.description,
    evidence: c.override?.evidence ?? t.evidence,
    assessmentPrompt: c.override?.assessmentPrompt ?? t.assessmentPrompt,
    legacySkill: c.legacySkill,
    gen: c.gen,
    fluentMs: c.fluentMs,
    prereqs: prereqs.get(c.id) ?? [],
    helpPrereqs: [
      // Hand-authored ladders first: they are targeted remediation, the taxonomy
      // soft edges are merely advisory.
      ...new Set([...(c.extraHelpPrereqs ?? []), ...(unionPrereqs.get(c.id) ?? [])]),
    ].filter((id) => id !== c.id && !(prereqs.get(c.id) ?? []).includes(id)),
  };
});

// Sanity: at least one root, so the graph is startable.
const roots = out.filter((t) => t.prereqs.length === 0);
if (roots.length === 0) throw new Error("no root topics — graph is unstartable");
writeFileSync(
  "shared/src/topics.json",
  JSON.stringify({ _attribution: "Marble Skill Taxonomy v1 © Generative Spark, Inc. — ODbL 1.0 / CC BY-SA 4.0 — see data/taxonomy/NOTICE", topics: out }, null, 1),
);
console.log(`wrote ${out.length} topics; roots: ${roots.map((r) => r.name).join(" | ")}`);
