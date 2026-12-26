// server/src/conceptWorkshop.ts — Non-blocking, 1-plate-per-topic Concept-mode
// Professor Ares Field Workshop (I Do -> We Do -> You Do) with SQLite lesson
// caching, interactive Field Atlas plate reuse across Beats 1 and 2, and an
// instant compare_mirror contrast card on Beat 3.
import type { Database } from "bun:sqlite";
import {
  WorkshopCoachResponseSchema,
  WorkshopLessonSchema,
  formatCorrectAnswer,
  type ConceptCardVisual,
  type CurriculumItemSeed,
  type DiagramStatusResponse,
  type InteractiveSimVisual,
  type Problem,
  type Topic,
  type WorkshopCoachRequest,
  type WorkshopCoachResponse,
  type WorkshopIDoBeat,
  type WorkshopLesson,
  type WorkshopSceneCue,
  type WorkshopWeDoProblem,
  type WorkshopYouDoProblem,
} from "@institute/shared";
import {
  buildZoomTrail,
  conceptItemToProblemDraft,
  formatProvenanceLabel,
  getCachedConceptWorkshop,
  sanitizeNoDashes,
  saveCachedConceptWorkshop,
} from "./curriculumGraphs.ts";
import {
  getDiagramStatus,
  hasVerifiedOcclusionHotspots,
  triggerTopicDiagram,
} from "./conceptDiagrams.ts";
import { buildDeterministicConceptItems } from "./graphGenerator.ts";
import {
  generateTutorText,
  leaksProblemAnswer,
  resolveTutorConfig,
  type TutorConfig,
} from "./tutorLlm.ts";

export interface ConceptWorkshopOptions {
  round?: number;
  partnerSpeciesId?: string;
  items?: readonly CurriculumItemSeed[];
  db?: Database;
  allTopics?: readonly Topic[];
}

/** Trim text cleanly at a word boundary without chopping words in half. */
function trimClean(raw: string, maxLen: number): string {
  const clean = sanitizeNoDashes(raw).replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,;:.\s]+$/, "")}...`;
}

function chalkboardScene(callout: string, partnerSpeciesId?: string): WorkshopSceneCue {
  const spId = partnerSpeciesId || "emberfox";
  return {
    mode: "chalkboard",
    groups: [
      {
        speciesId: spId,
        speciesName: spId.charAt(0).toUpperCase() + spId.slice(1),
        count: 1,
        role: "left",
      },
    ],
    action: "idle",
    callout: sanitizeNoDashes(callout).slice(0, 120),
  };
}

function buildPitfallCompareMirror(
  topic: Topic,
  pitfall: string,
  reality: string,
  secondaryConcept: string,
): InteractiveSimVisual {
  return {
    kind: "interactive_sim",
    archetype: "compare_mirror",
    mode: "explore",
    badge: "Trap to Avoid",
    title: trimClean(`Pitfall vs Reality: ${topic.kidLabel}`, 110),
    subtitle: trimClean(`Contrast the common misconception with how ${topic.kidLabel} actually works.`, 200),
    params: {
      columns: [
        {
          title: "Common Pitfall",
          badge: "Watch Out",
          accent: "coral",
          rows: [
            { label: "Mistaken Claim", value: trimClean(pitfall, 130), highlight: true },
            { label: "Why It Fails", value: "Ignores the regulated mechanism and driving force." },
          ],
        },
        {
          title: "True Mechanism",
          badge: "Field Atlas",
          accent: "teal",
          rows: [
            { label: "Core Reality", value: trimClean(reality, 130), highlight: true },
            { label: "Key Driver", value: trimClean(secondaryConcept, 130) },
          ],
        },
      ],
    },
  };
}

function buildDeterministicConceptWorkshopLesson(
  topic: Topic,
  opts: ConceptWorkshopOptions = {},
): WorkshopLesson {
  const round = Math.max(1, Math.min(20, Math.floor(opts.round ?? 1)));
  const concepts = topic.keyConcepts?.length ? topic.keyConcepts : [topic.name];
  const misconceptions = topic.misconceptions?.length
    ? topic.misconceptions
    : ["Treating a regulated biological process as passive random drift"];
  const primaryConcept = sanitizeNoDashes(concepts[0] ?? topic.name);
  const secondaryConcept = sanitizeNoDashes(concepts[1] ?? concepts[0] ?? topic.kidLabel);
  const topMisconception = sanitizeNoDashes(misconceptions[0]!);

  const cachedItems = opts.items?.length ? [...opts.items] : [];
  const fallbackItems = buildDeterministicConceptItems(
    topic,
    Math.max(0, 3 - cachedItems.length),
    cachedItems.map((i) => i.prompt),
  );
  const pool = [...cachedItems, ...fallbackItems];

  const iDo: WorkshopIDoBeat[] = [
    {
      title: `Explore the Plate: ${topic.kidLabel}`,
      spoken: sanitizeNoDashes(
        `Let's unpack ${topic.name}. At its core, ${topic.description} Think of ${primaryConcept} as the central control lever that keeps this system working.`,
      ),
      equation: topic.kidLabel,
      scene: chalkboardScene(`Explore: ${topic.kidLabel}`, opts.partnerSpeciesId),
      visual: {
        kind: "concept_card",
        badge: trimClean(topic.domain, 50),
        title: trimClean(topic.name, 100),
        facts: [
          { label: "Core Concept", value: trimClean(primaryConcept, 150) },
          { label: "Function", value: trimClean(topic.description, 150) },
        ],
      },
    },
    {
      title: "Mechanism and Perturbation",
      spoken: sanitizeNoDashes(
        `Watch how the mechanism flows step by step. First the system establishes ${primaryConcept}, then it drives ${secondaryConcept}, producing the observed outcome. Disrupting this step breaks the chain.`,
      ),
      scene: chalkboardScene("Mechanism Flow", opts.partnerSpeciesId),
      visual: {
        kind: "concept_card",
        badge: "Mechanism",
        title: trimClean(`How ${topic.kidLabel} Works`, 100),
        steps: [
          trimClean(primaryConcept, 120),
          trimClean(secondaryConcept, 120),
          trimClean(`Regulated ${topic.domain.toLowerCase()} response`, 120),
        ],
      },
    },
    {
      title: "Trap to Avoid",
      spoken: sanitizeNoDashes(
        `Here is the classic trap learners hit: ${topMisconception}. Instead, anchor your reasoning on ${primaryConcept} so you can predict what happens when conditions change.`,
      ),
      scene: chalkboardScene("Common Misconception", opts.partnerSpeciesId),
      visual: buildPitfallCompareMirror(topic, topMisconception, primaryConcept, secondaryConcept),
    },
  ];

  const guidedItem = pool[0]!;
  const weDoChoiceOptions = guidedItem.input.fallbackOptions.slice(0, 4);
  const weDo: WorkshopWeDoProblem[] = [
    {
      intro: sanitizeNoDashes(`Let's trace one together on the chalkboard for ${topic.kidLabel}.`),
      problemPrompt: guidedItem.prompt,
      steps: [
        {
          prompt: `Step 1: Which statement best matches the mechanism here?`,
          spoken: sanitizeNoDashes(`First, pick the mechanism that matches this scenario: ${guidedItem.prompt}`),
          answer: 0,
          answerText: guidedItem.input.fallbackCorrectValue,
          input: {
            kind: "choice",
            options: weDoChoiceOptions,
            correctValue: guidedItem.input.fallbackCorrectValue,
          },
          hint: sanitizeNoDashes(guidedItem.hint),
          praise: "Nice reasoning! You spotted the exact mechanism.",
          scene: chalkboardScene("Guided Check", opts.partnerSpeciesId),
          visual: guidedItem.visual ?? {
            kind: "concept_card",
            badge: "Guided Step",
            title: topic.kidLabel.slice(0, 100),
            facts: [{ label: "Clue", value: sanitizeNoDashes(guidedItem.hint).slice(0, 130) }],
          },
        },
        {
          prompt: `Step 2: Recall it in your own words: ${guidedItem.prompt}`,
          spoken: sanitizeNoDashes(`Now state it directly from memory. ${guidedItem.spoken}`),
          answer: 0,
          answerText: guidedItem.input.expectedAnswer,
          input: guidedItem.input,
          hint: sanitizeNoDashes(guidedItem.hint),
          praise: "Locked in! That active recall sticks.",
          scene: chalkboardScene("Active Recall", opts.partnerSpeciesId),
          afterScene: { ...chalkboardScene("Mastered Step", opts.partnerSpeciesId), action: "cheer" },
        },
      ],
    },
  ];

  const youDoSeeds = pool.length >= 2 ? pool.slice(1, 3) : pool.slice(0, 1);
  const youDo: WorkshopYouDoProblem[] = youDoSeeds.map((seed, idx) => {
    const draft = conceptItemToProblemDraft(seed, topic, {
      allTopics: opts.allTopics,
      triggerMissingPlate: false,
    });
    const problem: Problem = {
      ...draft,
      id: `cws_${topic.id}_r${round}_${idx}_${Date.now().toString(36)}`,
    };
    return {
      intro: idx === 0
        ? "Now try one solo from memory!"
        : "One more independent check to solidify the mechanism!",
      problem,
      scene: chalkboardScene(`Solo Recall ${idx + 1}`, opts.partnerSpeciesId),
    };
  });

  return WorkshopLessonSchema.parse({
    lessonId: `cws_${topic.id}_r${round}_${Date.now().toString(36)}`,
    topicId: topic.id,
    topicLabel: topic.kidLabel,
    topicName: topic.name,
    strategyName: "Field Atlas Mechanism Workshop",
    welcomeLine: sanitizeNoDashes(
      `Welcome to Survey Hall! Let's build a rock solid mental model of ${topic.kidLabel}.`,
    ),
    iDo,
    weDo,
    youDo,
    closingPrompt: sanitizeNoDashes(
      `Great session! Ready to take ${topic.kidLabel} back to the field, or want another round?`,
    ),
  });
}

/** Hydrate the single cached/generating `art_plate` across Beat 1 (full hotspots)
 *  and Beat 2 (knockout / focused hotspots), while keeping Beat 3 as an instant
 *  `compare_mirror` card. Strictly non-blocking. */
function attachLivePlateToLesson(
  lesson: WorkshopLesson,
  topic: Topic,
  diag: DiagramStatusResponse,
  allTopics?: readonly Topic[],
): WorkshopLesson {
  const cardStatus: ConceptCardVisual["diagramStatus"] =
    diag.status === "ready"
      ? "ready"
      : diag.status === "generating"
        ? "generating"
        : "fallback";
  const verifiedHotspots = diag.status === "ready" ? diag.hotspots : [];
  const canOcclude = hasVerifiedOcclusionHotspots(verifiedHotspots);
  const provenanceLabel = formatProvenanceLabel(topic);
  const zoomTrail = allTopics ? buildZoomTrail(allTopics, topic) : undefined;
  const attachedZoomTrail =
    zoomTrail && (zoomTrail.length >= 2 || topic.scaleLevel) ? zoomTrail : undefined;

  const primaryKnockoutId =
    verifiedHotspots.find((h) => h.occludable !== false && h.confidence >= 0.65)?.id ??
    verifiedHotspots[0]?.id;

  const nextIDo = lesson.iDo.map((beat, idx) => {
    // Beat 3 stays an instant compare_mirror Pitfall vs Reality card!
    if (idx === 2) return beat;

    const existing = beat.visual?.kind === "concept_card" ? beat.visual : undefined;
    const baseFacts =
      existing?.facts ??
      (topic.keyConcepts?.[0]
        ? [{ label: "Core Concept", value: trimClean(topic.keyConcepts[0], 150) }]
        : undefined);
    const compactSteps =
      idx === 1 && existing?.steps
        ? existing.steps.map((s) => trimClean(s, 110)).slice(0, 4)
        : undefined;

    const nextVisual: ConceptCardVisual = {
      kind: "concept_card",
      badge: existing?.badge ?? trimClean(idx === 0 ? topic.domain : "Mechanism", 50),
      title: existing?.title ?? trimClean(beat.title, 110),
      imageUrl: diag.imageUrl ?? undefined,
      thumbUrl: diag.thumbUrl ?? undefined,
      diagramKey: diag.diagramKey,
      topicId: topic.id,
      plateMode: diag.plateMode ?? "art_plate",
      diagramStatus: cardStatus,
      imageAlt: trimClean(`${topic.name}: ${beat.title}`, 180),
      hotspots: verifiedHotspots,
      occlusion:
        idx === 1 && canOcclude && primaryKnockoutId
          ? { knockoutHotspotIds: [primaryKnockoutId], revealOnHint: true }
          : undefined,
      zoomTrail: attachedZoomTrail,
      provenanceLabel,
      // Keep facts visible when plate is generating/fallback so the beat is immediately useful.
      facts: diag.status === "ready" ? undefined : baseFacts,
      steps: compactSteps && compactSteps.length >= 2 ? compactSteps : undefined,
    };

    return { ...beat, visual: nextVisual };
  });

  return WorkshopLessonSchema.parse({ ...lesson, iDo: nextIDo });
}

const CONCEPT_WORKSHOP_SCHEMA = {
  type: "object",
  properties: {
    strategyName: { type: "string" },
    welcomeLine: { type: "string" },
    iDoBeats: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          spoken: { type: "string" },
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
        required: ["title", "spoken", "cardTitle"],
        additionalProperties: false,
      },
    },
  },
  required: ["strategyName", "welcomeLine", "iDoBeats"],
  additionalProperties: false,
} as const;

const CONCEPT_WORKSHOP_SYSTEM = `You are Professor Ares hosting a crystal-clear, illuminating adult Field Workshop inside Institute: The Wildreach.
Assume an intelligent adult who is hearing every biology or technical term for the VERY FIRST TIME.
Write 3 clear I Do explanation beats for the topic:
1. Explore the Plate: start with an everyday real-world analogy (like butter vs olive oil, a post office, or a rechargeable battery) and define the 1 to 2 core terms in plain English right away
2. Mechanism and Perturbation: step by step causal mechanism in plain English first (translating every technical word immediately in parentheses) and what breaks if a key part stops working
3. Trap to Avoid: common misconception vs plain-English reality (sharp contrast)

Rules:
- NEVER drop unexplained jargon (such as acyl chain, cytosolic leaflet, allosteric, or translocon) without immediately translating it into plain everyday English.
- Concise, warm, engaging, scientifically accurate tone. Use natural contractions.
- ZERO em dashes or en dashes anywhere. Use commas, colons, or periods instead.
- Each spoken line should be 2 to 3 crisp sentences (under 300 characters).
Reply with the JSON object only.`;

export async function generateConceptWorkshopLesson(
  topic: Topic,
  opts: ConceptWorkshopOptions = {},
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<WorkshopLesson> {
  const round = Math.max(1, Math.min(20, Math.floor(opts.round ?? 1)));

  // Non-blocking diagram lookup: read synchronously and fire background generation if missing.
  let diag = getDiagramStatus(topic.id);
  if (diag.status === "missing") {
    diag = triggerTopicDiagram(topic, { cfg });
  }

  // Fast SQLite cache hit (<10ms, $0 LLM cost) re-hydrated with latest plate status!
  if (opts.db) {
    const cached = getCachedConceptWorkshop(opts.db, topic.id, round);
    if (cached) {
      return attachLivePlateToLesson(cached, topic, diag, opts.allTopics);
    }
  }

  const base = buildDeterministicConceptWorkshopLesson(topic, opts);
  const hasKey = cfg.provider === "gemini" ? !!cfg.geminiApiKey : !!cfg.anthropicApiKey;

  let built = base;
  if (hasKey) {
    try {
      const raw = await generateTutorText(
        {
          system: CONCEPT_WORKSHOP_SYSTEM,
          user: [
            `Topic: ${topic.name} (${topic.kidLabel})`,
            `Domain: ${topic.domain}`,
            `Description: ${topic.description}`,
            topic.keyConcepts?.length ? `Key concepts: ${topic.keyConcepts.join("; ")}` : "",
            topic.misconceptions?.length ? `Misconceptions: ${topic.misconceptions.join("; ")}` : "",
            `Keep cardSteps very crisp (3 to 7 words per step chip) so they read cleanly like diagram labels, never long paragraphs.`,
          ].filter(Boolean).join("\n"),
          maxTokens: 1400,
          schema: CONCEPT_WORKSHOP_SCHEMA as unknown as Record<string, unknown>,
          thinking: "minimal",
        },
        cfg,
      );
      const parsed = JSON.parse(raw) as {
        strategyName?: string;
        welcomeLine?: string;
        iDoBeats?: Array<{
          title?: string;
          spoken?: string;
          cardTitle?: string;
          cardSteps?: string[];
          cardFacts?: Array<{ label: string; value: string }>;
        }>;
      };

      const beats = Array.isArray(parsed.iDoBeats) && parsed.iDoBeats.length >= 2
        ? parsed.iDoBeats.slice(0, 3).map((b, idx) => {
            const fallbackBeat = base.iDo[idx] ?? base.iDo[0]!;
            const steps = Array.isArray(b.cardSteps)
              ? b.cardSteps.map((s) => trimClean(String(s), 120)).filter(Boolean).slice(0, 5)
              : undefined;
            const facts = Array.isArray(b.cardFacts)
              ? b.cardFacts
                  .map((f) => ({
                    label: trimClean(String(f.label ?? ""), 48),
                    value: trimClean(String(f.value ?? ""), 150),
                  }))
                  .filter((f) => f.label && f.value)
                  .slice(0, 3)
              : undefined;

            // Beat 3 renders an instant compare_mirror Pitfall vs Reality card!
            if (idx === 2) {
              const pitfallVal = facts?.[0]?.value ?? topic.misconceptions?.[0] ?? "Passive random drift";
              const realityVal = facts?.[1]?.value ?? topic.keyConcepts?.[0] ?? topic.description;
              const secondary = topic.keyConcepts?.[1] ?? topic.kidLabel;
              return {
                ...fallbackBeat,
                title: trimClean(String(b.title ?? fallbackBeat.title), 90),
                spoken: trimClean(String(b.spoken ?? fallbackBeat.spoken), 340),
                visual: buildPitfallCompareMirror(topic, pitfallVal, realityVal, secondary),
              };
            }

            return {
              ...fallbackBeat,
              title: trimClean(String(b.title ?? fallbackBeat.title), 90),
              spoken: trimClean(String(b.spoken ?? fallbackBeat.spoken), 340),
              visual: {
                kind: "concept_card" as const,
                badge: trimClean(idx === 0 ? topic.domain : "Mechanism", 50),
                title: trimClean(String(b.cardTitle ?? b.title ?? topic.name), 110),
                steps: steps && steps.length >= 2 ? steps : undefined,
                facts: facts && facts.length >= 1 ? facts : undefined,
              },
            };
          })
        : base.iDo;

      built = WorkshopLessonSchema.parse({
        ...base,
        strategyName: trimClean(String(parsed.strategyName ?? base.strategyName), 80),
        welcomeLine: trimClean(String(parsed.welcomeLine ?? base.welcomeLine), 240),
        iDo: beats,
      });
    } catch (e) {
      console.warn("[conceptWorkshop] LLM enrichment failed, deterministic fallback:", (e as Error)?.message);
      built = base;
    }
  }

  const finalLesson = attachLivePlateToLesson(built, topic, diag, opts.allTopics);
  if (opts.db) {
    saveCachedConceptWorkshop(opts.db, topic.id, round, finalLesson);
  }
  return finalLesson;
}

const CONCEPT_COACH_SYSTEM = `You are Professor Ares coaching an adult learner who missed a Field Workshop question inside Institute: The Wildreach.
Rules:
- 1 to 2 crisp sentences (under 220 characters).
- ZERO em dashes or en dashes anywhere. Use commas or periods instead.
- If revealAnswer is false: NEVER say or spell out the expected answer. Give a sharp mechanistic nudge contrasting what they answered with the true process.
- If revealAnswer is true: state the exact correct answer clearly and briefly explain why it holds.
Reply with plain text only.`;

export async function generateConceptWorkshopCoach(
  req: WorkshopCoachRequest,
  topic: Topic | undefined,
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<WorkshopCoachResponse> {
  const answerDisp = formatCorrectAnswer({
    answer: req.answer,
    answerText: req.answerText,
    input: req.input,
  });
  const reveal = req.missCount >= 3;
  const fallback: WorkshopCoachResponse = reveal
    ? {
        revealed: true,
        text: sanitizeNoDashes(
          `Let's lock this one in together. The answer is ${answerDisp}. Enter ${answerDisp} to continue.`,
        ),
      }
    : {
        revealed: false,
        text: sanitizeNoDashes(
          `Not quite. Revisit the core mechanism of ${topic?.kidLabel ?? "this concept"} and focus on what drives the step directly.`,
        ),
      };

  const hasKey = cfg.provider === "gemini" ? !!cfg.geminiApiKey : !!cfg.anthropicApiKey;
  if (!hasKey) return WorkshopCoachResponseSchema.parse(fallback);

  try {
    const raw = await generateTutorText(
      {
        system: CONCEPT_COACH_SYSTEM,
        user: JSON.stringify({
          topic: topic?.name ?? req.topicId,
          prompt: req.stepPrompt,
          wrongGuess: req.wrongGuess,
          correctAnswer: answerDisp,
          missCount: req.missCount,
          revealAnswer: reveal,
          previousHint: req.previousHint ?? "",
        }),
        maxTokens: 200,
        thinking: "minimal",
      },
      cfg,
    );
    const cleaned = sanitizeNoDashes(raw).replace(/\s+/g, " ").trim().slice(0, 260);
    if (!cleaned) return fallback;
    if (
      !reveal &&
      leaksProblemAnswer(cleaned, {
        answer: req.answer,
        answerText: req.answerText,
        input: req.input,
        topicId: req.topicId,
      })
    ) {
      return fallback;
    }
    return WorkshopCoachResponseSchema.parse({
      text: cleaned,
      revealed: reveal,
    });
  } catch (e) {
    console.warn("[conceptWorkshop] coach fallback:", (e as Error)?.message);
    return fallback;
  }
}
