// server/src/conceptWorkshop.ts — Concept-mode Professor Ares Field Workshop
// (I Do -> We Do -> You Do) with clear analogies, mechanisms, chalkboard cues
// (concept_card), and free-text/choice checks for Custom Knowledge Graph topics.
import {
  WorkshopCoachResponseSchema,
  WorkshopLessonSchema,
  formatCorrectAnswer,
  type CurriculumItemSeed,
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
import { conceptItemToProblemDraft, sanitizeNoDashes } from "./curriculumGraphs.ts";
import { ensureTopicDiagram } from "./conceptDiagrams.ts";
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
      title: `Big Picture: ${topic.kidLabel}`,
      spoken: sanitizeNoDashes(
        `Let's unpack ${topic.name}. At its core, ${topic.description} Think of ${primaryConcept} as the central control lever that keeps this system working.`,
      ),
      equation: topic.kidLabel,
      scene: chalkboardScene(`Core Idea: ${topic.kidLabel}`, opts.partnerSpeciesId),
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
      title: "Step by Step Mechanism",
      spoken: sanitizeNoDashes(
        `Watch how the mechanism flows step by step. First the system establishes ${primaryConcept}, then it drives ${secondaryConcept}, producing the observed cellular outcome.`,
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
      visual: {
        kind: "concept_card",
        badge: "Watch Out",
        title: "Avoid This Misconception",
        facts: [
          { label: "Pitfall", value: trimClean(topMisconception, 150) },
          { label: "Reality", value: trimClean(primaryConcept, 150) },
        ],
      },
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
    const draft = conceptItemToProblemDraft(seed, topic);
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
    strategyName: "Mechanism and Contrast Workshop",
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

const CONCEPT_WORKSHOP_SYSTEM = `You are Professor Ares hosting a crisp, illuminating adult Field Workshop inside Institute: The Wildreach.
Write 3 clear I Do explanation beats for the topic:
1. Analogy and intuition (make the mechanism click immediately)
2. Step by step causal mechanism (with 3 to 5 crisp steps for the concept card)
3. Common misconception vs reality (sharp contrast)

Rules:
- Concise, engaging, scientifically rigorous tone. Use natural contractions.
- ZERO em dashes or en dashes anywhere. Use commas or periods instead.
- Each spoken line should be 2 to 3 crisp sentences (under 300 characters).
Reply with the JSON object only.`;

export async function generateConceptWorkshopLesson(
  topic: Topic,
  opts: ConceptWorkshopOptions = {},
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<WorkshopLesson> {
  const base = buildDeterministicConceptWorkshopLesson(topic, opts);
  const hasKey = cfg.provider === "gemini" ? !!cfg.geminiApiKey : !!cfg.anthropicApiKey;

  // Generate or fetch cached Field Atlas scientific diagrams in parallel with text enrichment!
  const diagramPromise = cfg.geminiApiKey
    ? Promise.all([
        ensureTopicDiagram(topic, "overview", { cfg }),
        ensureTopicDiagram(topic, "mechanism", { cfg }),
      ])
    : Promise.resolve<[string | null, string | null]>([null, null]);

  const attachDiagrams = (
    lesson: WorkshopLesson,
    overviewUrl: string | null,
    mechanismUrl: string | null,
  ): WorkshopLesson => {
    const nextIDo = lesson.iDo.map((beat, idx) => {
      const imgUrl = idx === 0 ? overviewUrl : idx === 1 ? (mechanismUrl ?? overviewUrl) : null;
      if (!imgUrl || !beat.visual || beat.visual.kind !== "concept_card") return beat;
      // When an illustrated diagram is shown on the Workshop easel, keep the card crisp
      // and uncluttered so the visual illustration takes center stage!
      const compactSteps =
        idx === 1 && beat.visual.steps
          ? beat.visual.steps.filter((s) => s.length <= 42).slice(0, 4)
          : undefined;
      return {
        ...beat,
        visual: {
          kind: "concept_card" as const,
          badge: beat.visual.badge,
          title: beat.visual.title,
          imageUrl: imgUrl,
          imageAlt: trimClean(`${topic.name}: ${beat.title}`, 180),
          steps: compactSteps && compactSteps.length >= 2 ? compactSteps : undefined,
        },
      };
    });
    return WorkshopLessonSchema.parse({ ...lesson, iDo: nextIDo });
  };

  if (!hasKey) {
    const [overviewUrl, mechanismUrl] = await diagramPromise;
    return attachDiagrams(base, overviewUrl, mechanismUrl);
  }

  try {
    const [raw, [overviewUrl, mechanismUrl]] = await Promise.all([
      generateTutorText(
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
      ),
      diagramPromise,
    ]);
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
          return {
            ...fallbackBeat,
            title: trimClean(String(b.title ?? fallbackBeat.title), 90),
            spoken: trimClean(String(b.spoken ?? fallbackBeat.spoken), 340),
            visual: {
              kind: "concept_card" as const,
              badge: trimClean(topic.domain, 50),
              title: trimClean(String(b.cardTitle ?? b.title ?? topic.name), 110),
              steps: steps && steps.length >= 2 ? steps : undefined,
              facts: facts && facts.length >= 1 ? facts : undefined,
            },
          };
        })
      : base.iDo;

    const built = WorkshopLessonSchema.parse({
      ...base,
      strategyName: trimClean(String(parsed.strategyName ?? base.strategyName), 80),
      welcomeLine: trimClean(String(parsed.welcomeLine ?? base.welcomeLine), 240),
      iDo: beats,
    });
    return attachDiagrams(built, overviewUrl, mechanismUrl);
  } catch (e) {
    console.warn("[conceptWorkshop] LLM enrichment failed, deterministic fallback:", (e as Error)?.message);
    const [overviewUrl, mechanismUrl] = await diagramPromise;
    return attachDiagrams(base, overviewUrl, mechanismUrl);
  }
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
