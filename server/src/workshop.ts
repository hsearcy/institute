// server/src/workshop.ts — Professor Ares's Field Workshop engine:
// struggle-ordered topic picker, deterministic I Do / We Do / You Do lesson
// builder with live 3D Wildling staging, and Gemini Helium coaching enrichment.
import {
  TOPICS,
  WorkshopCheckResponseSchema,
  WorkshopLessonSchema,
  ProblemSchema,
  formatCorrectAnswer,
  type Problem,
  type ProblemInput,
  type ProblemVisual,
  type Topic,
  type WorkshopCheckResponse,
  type WorkshopCoachRequest,
  type WorkshopCoachResponse,
  type WorkshopIDoBeat,
  type WorkshopLesson,
  type WorkshopMicroStep,
  type WorkshopSceneCue,
  type WorkshopTopicOption,
  type WorkshopWeDoProblem,
  type WorkshopWildlingGroup,
  type WorkshopYouDoProblem,
} from "@institute/shared";
import { effectiveMastered, unlockedTopics } from "./graph.ts";
import { numberWords, problemForTopic } from "./topicgen.ts";
import {
  describeInputChoices,
  describeVisual,
  generateTutorText,
  leaksProblemAnswer,
  resolveTutorConfig,
  type TutorConfig,
} from "./tutorLlm.ts";
import { factLadder } from "./visuals.ts";

// ---- Wildling cast (guaranteed-present GLBs) -------------------------------

export type WorkshopSpecies = {
  id: string;
  name: string;
  plural: string;
};

export const WORKSHOP_SPECIES: readonly WorkshopSpecies[] = [
  { id: "emberfox", name: "Emberfox", plural: "Emberfoxes" },
  { id: "briarstag", name: "Briarstag", plural: "Briarstags" },
  { id: "dewshell", name: "Dewshell", plural: "Dewshells" },
  { id: "puffowl", name: "Puffowl", plural: "Puffowls" },
  { id: "twigkin", name: "Twigkin", plural: "Twigkins" },
  { id: "pebblit", name: "Pebblit", plural: "Pebblits" },
  { id: "voltkit", name: "Voltkit", plural: "Voltkits" },
  { id: "cheeknut", name: "Cheeknut", plural: "Cheeknuts" },
  { id: "pipwool", name: "Pipwool", plural: "Pipwools" },
  { id: "mallowbun", name: "Mallowbun", plural: "Mallowbuns" },
] as const;

function countWildlings(n: number, sp: WorkshopSpecies): string {
  return `${n} ${n === 1 ? sp.name : sp.plural}`;
}

// ---- 1. Struggle-ordered topic picker & invite trigger ---------------------

export type WorkshopMasteryInput = {
  topicId: string;
  attempts: number;
  correct: number;
  state: string;
  lastDifficulty?: number;
};

export type WorkshopAttemptInput = {
  topicId: string;
  correct: boolean;
  skipped: boolean;
};

export type WorkshopCooldownInput = {
  topicId: string;
  completedCount: number;
  completedAt: number | null;
  dismissedAt: number | null;
  attemptsAtEvent: number;
};

export type ComputeWorkshopStatusInput = {
  topics?: Topic[];
  mastery: WorkshopMasteryInput[];
  /** Newest-first recent attempts per topic (at least last 8 per topic). */
  recentAttemptsByTopic: Map<string, WorkshopAttemptInput[]>;
  cooldowns: Map<string, WorkshopCooldownInput>;
};

const STATE_PRIORITY: Record<WorkshopTopicOption["state"], number> = {
  struggling: 3,
  practicing: 2,
  frontier: 1,
  mastered: 0,
};

export function computeWorkshopStatus(input: ComputeWorkshopStatusInput): WorkshopCheckResponse {
  const allTopics = input.topics ?? TOPICS;
  const masteryById = new Map(input.mastery.map((m) => [m.topicId, m]));
  const rawMastered = new Set(
    input.mastery.filter((m) => m.state === "mastered").map((m) => m.topicId),
  );
  const effMastered = effectiveMastered(allTopics, rawMastered);
  const unlockedIds = new Set(unlockedTopics(allTopics, effMastered).map((t) => t.id));

  const ageById = new Map(allTopics.map((t) => [t.id, t.ageRange[0]]));
  const options: WorkshopTopicOption[] = [];

  for (const t of allTopics) {
    const isMastered = effMastered.has(t.id);
    if (!unlockedIds.has(t.id) && !isMastered) continue;

    const m = masteryById.get(t.id);
    const recent = (input.recentAttemptsByTopic.get(t.id) ?? []).slice(0, 8);
    const last6 = recent.slice(0, 6);
    const recentMisses = last6.filter((a) => !a.correct).length;
    const recentSkips = last6.filter((a) => a.skipped).length;
    const attempts = Math.max(m?.attempts ?? 0, recent.length);

    let accuracyPct: number | null = null;
    if (last6.length > 0) {
      const right = last6.filter((a) => a.correct).length;
      accuracyPct = Math.round((right / last6.length) * 100);
    } else if (m && m.attempts > 0) {
      accuracyPct = Math.round((m.correct / m.attempts) * 100);
    }

    let state: WorkshopTopicOption["state"];
    let struggleScore: number;
    let reason: string;

    if (isMastered) {
      state = "mastered";
      struggleScore = Number((10 + recentMisses * 5).toFixed(2));
      reason = "Review";
    } else {
      const accVal = accuracyPct ?? 100;
      const isStruggling =
        accuracyPct !== null &&
        (((recentMisses >= 3 || recentSkips >= 2) && accuracyPct < 65) ||
          (attempts >= 10 && accuracyPct < 70));

      if (isStruggling) {
        state = "struggling";
        struggleScore = Number((100 + recentMisses * 15 + recentSkips * 20 + (100 - accVal)).toFixed(2));
        reason = "Needs a hand";
      } else if (attempts > 0) {
        state = "practicing";
        struggleScore = Number((50 + recentMisses * 10 + (100 - accVal) * 0.4).toFixed(2));
        reason = "Practicing";
      } else {
        state = "frontier";
        struggleScore = Number((25 - t.ageRange[0]).toFixed(2));
        reason = "Up next";
      }
    }

    options.push({
      topicId: t.id,
      kidLabel: t.kidLabel,
      name: t.name,
      domain: t.domain,
      state,
      struggleScore,
      recentMisses,
      recentSkips,
      attempts,
      accuracyPct,
      reason,
    });
  }

  options.sort((a, b) => {
    if (b.struggleScore !== a.struggleScore) return b.struggleScore - a.struggleScore;
    if (STATE_PRIORITY[b.state] !== STATE_PRIORITY[a.state]) {
      return STATE_PRIORITY[b.state] - STATE_PRIORITY[a.state];
    }
    const ageDiff = (ageById.get(a.topicId) ?? 99) - (ageById.get(b.topicId) ?? 99);
    if (ageDiff !== 0) return ageDiff;
    return a.topicId.localeCompare(b.topicId);
  });

  const recommendedTopic = options[0] ?? null;
  let shouldInvite = false;
  if (recommendedTopic && recommendedTopic.state === "struggling") {
    const cd = input.cooldowns.get(recommendedTopic.topicId);
    const hasCooldownEvent = !!cd && (cd.completedAt !== null || cd.dismissedAt !== null);
    if (!hasCooldownEvent) {
      shouldInvite = true;
    } else if (recommendedTopic.attempts - cd.attemptsAtEvent >= 6) {
      shouldInvite = true;
    }
  }

  return WorkshopCheckResponseSchema.parse({
    shouldInvite,
    recommendedTopic,
    topics: options,
  });
}

// ---- Deterministic PRNG & helpers ------------------------------------------

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

class SeededRng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number {
    if (max <= min) return min;
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  pick<T>(arr: readonly T[]): T {
    return arr[this.int(0, arr.length - 1)];
  }
  shuffle<T>(arr: readonly T[]): T[] {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}

function pickSpeciesTrio(
  topicId: string,
  round: number,
  partnerSpeciesId?: string,
): [WorkshopSpecies, WorkshopSpecies, WorkshopSpecies] {
  const n = WORKSHOP_SPECIES.length;
  const baseIdx = hashSeed(topicId) % n;
  const shift = (round - 1) * 2;
  const partner = partnerSpeciesId
    ? WORKSHOP_SPECIES.find((s) => s.id === partnerSpeciesId.toLowerCase())
    : undefined;

  if (partner) {
    const others = WORKSHOP_SPECIES.filter((s) => s.id !== partner.id);
    const bIdx = (baseIdx + shift) % others.length;
    const cIdx = (baseIdx + shift + 3) % others.length;
    if (round % 2 === 1) {
      return [partner, others[bIdx], others[cIdx]];
    }
    return [others[bIdx], partner, others[cIdx]];
  }
  const a = WORKSHOP_SPECIES[(baseIdx + shift) % n];
  const b = WORKSHOP_SPECIES[(baseIdx + shift + 1) % n];
  const c = WORKSHOP_SPECIES[(baseIdx + shift + 3) % n];
  return [a, b, c];
}

function chalkboardScene(
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  action: WorkshopSceneCue["action"] = "idle",
  callout?: string,
): WorkshopSceneCue {
  return {
    mode: "chalkboard",
    groups: [
      { speciesId: spA.id, speciesName: spA.name, count: 1, role: "left" },
      { speciesId: spB.id, speciesName: spB.name, count: 1, role: "right" },
    ],
    action,
    ...(callout ? { callout } : {}),
  };
}

function skipListWords(step: number, count: number): string {
  const nums: string[] = [];
  for (let i = 1; i <= count; i++) nums.push(numberWords(i * step));
  return nums.join(", ");
}

type WorkshopOp = "add" | "sub" | "mul" | "div";

export function detectProblemOp(draft: Pick<Problem, "prompt" | "hint">): WorkshopOp | null {
  const prompt = draft.prompt;
  const text = `${prompt} ${draft.hint ?? ""}`;
  if (/[÷]/.test(prompt) || /\b(divided by|sharing equally|shared equally|equal boxes|per box|how many .* each)\b/i.test(text)) {
    return "div";
  }
  if (/[×]/.test(prompt) || /\b(times|equal groups|each carry|in each)\b/i.test(text)) {
    return "mul";
  }
  const hasPlus = /\+/.test(prompt);
  const hasMinus = /[−]/.test(prompt) || /\s-\s/.test(prompt);
  if (hasPlus && !hasMinus) return "add";
  if (hasMinus && !hasPlus) return "sub";
  if (/\b(take away|how many .* left|remain|ate \d+|gave \d+|were used|subtract)\b/i.test(text)) {
    return "sub";
  }
  if (/\b(combine both|plus|in all|altogether|found \d+ more|earned \d+ more)\b/i.test(text)) {
    return "add";
  }
  return null;
}

function stampWorkshopProblem(
  topic: Topic,
  difficulty: number,
  tag: string,
  taken: Set<string>,
  expectedOp?: WorkshopOp,
): Problem {
  let fallbackDraft = problemForTopic(topic, difficulty);
  for (let i = 0; i < 32; i++) {
    const draft = problemForTopic(topic, difficulty);
    const opMatches = !expectedOp || detectProblemOp(draft) === expectedOp;
    if (opMatches) {
      fallbackDraft = draft;
      if (!taken.has(draft.prompt)) {
        taken.add(draft.prompt);
        return ProblemSchema.parse({
          ...draft,
          id: `ws_${topic.id}_${tag}_${i}_${Math.floor(Math.random() * 1e6).toString(36)}`,
        });
      }
    }
  }
  taken.add(fallbackDraft.prompt);
  return ProblemSchema.parse({
    ...fallbackDraft,
    id: `ws_${topic.id}_${tag}_fb`,
  });
}

/** Build a matching WorkshopSceneCue for an independent You Do problem. */
function sceneCueForYouDoProblem(
  topic: Topic,
  problem: Problem,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
): WorkshopSceneCue {
  const g = topic.gen;
  const prompt = problem.prompt;

  // Counting / subitising
  if (g.kind === "subitise" || g.kind === "count_objects") {
    const n = Math.max(1, Math.min(20, Math.round(problem.answer)));
    return {
      mode: "count",
      groups: [{ speciesId: spA.id, speciesName: spA.name, count: n, role: "group" }],
      action: "idle",
      callout: "Count each Wildling!",
    };
  }

  if (g.kind === "one_more" || g.kind === "next_number") {
    const total = Math.round(problem.answer);
    if (total >= 2 && total <= 20) {
      return {
        mode: "add_join",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: total - 1, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: 1, role: "right" },
        ],
        action: "idle",
        callout: "One more joins!",
      };
    }
  }

  if (g.kind === "teen_compose") {
    const ones = Math.max(1, Math.min(9, Math.round(problem.answer) - 10));
    return {
      mode: "add_join",
      groups: [
        { speciesId: spA.id, speciesName: spA.name, count: 10, role: "left", label: "10" },
        { speciesId: spB.id, speciesName: spB.name, count: ones, role: "right", label: String(ones) },
      ],
      action: "idle",
      callout: "10 and some more!",
    };
  }

  if (g.kind === "compare_groups" && problem.visual?.kind === "group_ops") {
    const l = Math.min(10, problem.visual.left);
    const r = Math.min(10, problem.visual.right ?? 1);
    if (l + r <= 20) {
      return {
        mode: "compare",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: l, role: "left", label: "Left" },
          { speciesId: spB.id, speciesName: spB.name, count: r, role: "right", label: "Right" },
        ],
        action: "idle",
        callout: "Compare both groups!",
      };
    }
  }

  if (g.kind === "compare_pick" && g.max <= 10) {
    const m = prompt.match(/(\d+)\s+or\s+(\d+)/);
    if (m) {
      const l = Number(m[1]), r = Number(m[2]);
      if (l >= 1 && r >= 1 && l + r <= 20) {
        return {
          mode: "compare",
          groups: [
            { speciesId: spA.id, speciesName: spA.name, count: l, role: "left", label: String(l) },
            { speciesId: spB.id, speciesName: spB.name, count: r, role: "right", label: String(r) },
          ],
          action: "idle",
        };
      }
    }
  }

  // Binary addition / subtraction
  const binAdd = prompt.match(/^\s*(\d+)\s*\+\s*(\d+)\s*$/);
  if (binAdd) {
    const a = Number(binAdd[1]), b = Number(binAdd[2]);
    if (a >= 1 && b >= 1 && a + b <= 20) {
      if (a >= 6 && b >= 4 && a + b > 10 && a < 10) {
        return {
          mode: "make_ten",
          groups: [
            { speciesId: spA.id, speciesName: spA.name, count: a, role: "left" },
            { speciesId: spB.id, speciesName: spB.name, count: b, role: "right" },
          ],
          action: "idle",
          shiftCount: 10 - a,
          callout: "Make a ten!",
        };
      }
      return {
        mode: "add_join",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: b, role: "right" },
        ],
        action: "idle",
      };
    }
  }

  const binSub = prompt.match(/^\s*(\d+)\s*[−-]\s*(\d+)\s*$/);
  if (binSub) {
    const a = Number(binSub[1]), b = Number(binSub[2]);
    if (a >= 2 && b >= 1 && a <= 20 && b <= a) {
      return {
        mode: "take_away",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: a, role: "stay" }],
        action: "idle",
        shiftCount: b,
      };
    }
  }

  // Multiplication / equal groups
  const binMul = prompt.match(/^\s*(\d+)\s*[×x]\s*(\d+)\s*$/i);
  if (binMul) {
    const a = Number(binMul[1]), b = Number(binMul[2]);
    if (a >= 2 && a <= 6 && b >= 1 && a * b <= 20) {
      return {
        mode: "equal_groups",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: a * b, role: "group" }],
        action: "idle",
        groupCount: a,
      };
    }
  }

  // Division / fair shares
  const binDiv = prompt.match(/^\s*(\d+)\s*÷\s*(\d+)/);
  if (binDiv) {
    const total = Number(binDiv[1]), div = Number(binDiv[2]);
    if (total >= 2 && total <= 20 && div >= 2 && div <= 6) {
      return {
        mode: "fair_share",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: total, role: "group" }],
        action: "idle",
        groupCount: div,
      };
    }
  }

  if (g.kind === "parts_of_ten" || (g.kind === "missing_addend" && g.totalMax <= 20)) {
    const m = prompt.match(/(\d+).+?(\d+)/);
    if (m) {
      const a = Number(m[1]), total = Number(m[2]);
      if (a >= 1 && total <= 20 && total > a) {
        return {
          mode: "add_join",
          groups: [{ speciesId: spA.id, speciesName: spA.name, count: a, role: "left" }],
          action: "idle",
          callout: `Build up to ${total}!`,
        };
      }
    }
  }

  return chalkboardScene(spA, spB, "idle", "You've got this!");
}

// ---- Core lesson builders by strategy family -------------------------------

type LessonDraft = {
  strategyName: string;
  welcomeLine: string;
  iDo: WorkshopIDoBeat[];
  weDo: WorkshopWeDoProblem[];
  usedPrompts: string[];
  expectedOp?: WorkshopOp;
};

function makeCountLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  spC: WorkshopSpecies,
  minN: number,
  maxN: number,
): LessonDraft {
  const lo = Math.max(2, minN);
  const hi = Math.min(20, Math.max(lo + 2, maxN));
  const pickDistinct = (count: number) => {
    const pool: number[] = [];
    for (let x = lo; x <= hi; x++) pool.push(x);
    return rng.shuffle(pool).slice(0, count);
  };
  const [n0, n1, n2] = pickDistinct(3);
  const split = (n: number) => (n > 10 ? 10 : n > 5 ? 5 : Math.max(1, Math.floor(n / 2)));

  const s0 = split(n0);
  const r0 = n0 - s0;
  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Spot the Wildlings",
      spoken: `Look who hopped onto the Workshop rug! Let's count these ${spA.plural} together without skipping any.`,
      scene: {
        mode: "count",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: n0, role: "group" }],
        action: "idle",
        callout: `Count the ${spA.plural}`,
      },
    },
    {
      title: "Group to count fast",
      spoken: `I see ${s0} in the first cluster, and ${r0} more beside them. Counting on from ${s0} makes it super easy!`,
      equation: `${s0} + ${r0} = ${n0}`,
      scene: {
        mode: "count",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: s0, role: "left", label: String(s0) },
          { speciesId: spA.id, speciesName: spA.name, count: r0, role: "right", label: String(r0) },
        ],
        action: "split_groups",
      },
    },
    {
      title: "Counted every single one",
      spoken: `All together, that makes ${countWildlings(n0, spA)}! Grouping makes counting quick and steady.`,
      equation: `Total: ${n0}`,
      scene: {
        mode: "count",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: n0, role: "group" }],
        action: "cheer",
        callout: `${n0} ${spA.plural}!`,
      },
    },
  ];

  const buildWeDo = (n: number, sp: WorkshopSpecies, label: string): WorkshopWeDoProblem => {
    const first = split(n);
    const rest = n - first;
    const baseScene: WorkshopSceneCue = {
      mode: "count",
      groups: [
        { speciesId: sp.id, speciesName: sp.name, count: first, role: "left" },
        { speciesId: sp.id, speciesName: sp.name, count: rest, role: "right" },
      ],
      action: "highlight_left",
    };
    return {
      intro: `${label} Some ${sp.plural} just trotted onto the rug! Let's count them in two neat steps.`,
      problemPrompt: `How many ${sp.plural} are on the rug?`,
      steps: [
        {
          prompt: `Count the left group of ${sp.plural}`,
          spoken: `First, count the ${sp.plural} on the left side of the rug.`,
          answer: first,
          hint: `Point to each ${sp.name} on the left side, one by one.`,
          praise: `Spot on! That's ${first} on the left.`,
          scene: baseScene,
          afterScene: { ...baseScene, action: "highlight_right" },
        },
        {
          prompt: `Keep counting! How many ${sp.plural} in all?`,
          spoken: `Great! Now keep counting on from ${first} to include the right side. How many ${sp.plural} altogether?`,
          answer: n,
          hint: `Start at ${first} and count on ${rest} more.`,
          praise: `Awesome counting! There are ${countWildlings(n, sp)} in all!`,
          scene: { ...baseScene, action: "highlight_right" },
          afterScene: {
            mode: "count",
            groups: [{ speciesId: sp.id, speciesName: sp.name, count: n, role: "group" }],
            action: "cheer",
            callout: `${n}!`,
          },
        },
      ],
    };
  };

  return {
    strategyName: "Cluster and Count",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [
      buildWeDo(n1, spB, "Your turn to help!"),
      buildWeDo(n2, spC, "Let's try one more bunch!"),
    ],
    usedPrompts: [],
  };
}

function makeCompareLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  spC: WorkshopSpecies,
  maxN: number,
  numericChoice: boolean,
): LessonDraft {
  const cap = Math.min(9, Math.max(4, maxN));
  const makePair = (): [number, number] => {
    const a = rng.int(2, cap);
    let b = rng.int(2, cap);
    while (b === a) b = rng.int(2, cap);
    return [a, b];
  };
  const [a0, b0] = makePair();
  const [a1, b1] = makePair();
  const [a2, b2] = makePair();
  const bigger0 = a0 > b0 ? spA : spB;
  const max0 = Math.max(a0, b0);
  const min0 = Math.min(a0, b0);

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Line up both teams",
      spoken: `Look at the two Wildling teams! On the left we have ${countWildlings(a0, spA)}, and on the right we have ${countWildlings(b0, spB)}.`,
      scene: {
        mode: "compare",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left", label: String(a0) },
          { speciesId: spB.id, speciesName: spB.name, count: b0, role: "right", label: String(b0) },
        ],
        action: "highlight_left",
      },
    },
    {
      title: "Match them side by side",
      spoken: `When we line them up, ${max0} goes farther down the rug than ${min0}. The longer line has more!`,
      equation: `${a0} vs ${b0}`,
      scene: {
        mode: "compare",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left", label: String(a0) },
          { speciesId: spB.id, speciesName: spB.name, count: b0, role: "right", label: String(b0) },
        ],
        action: "highlight_right",
      },
    },
    {
      title: "Pick the winner",
      spoken: `So ${countWildlings(max0, bigger0)} is the bigger group! Counting both sides tells us for sure.`,
      equation: `${max0} > ${min0}`,
      scene: {
        mode: "compare",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left", label: String(a0) },
          { speciesId: spB.id, speciesName: spB.name, count: b0, role: "right", label: String(b0) },
        ],
        action: "cheer",
      },
    },
  ];

  const buildWeDo = (
    l: number,
    r: number,
    sL: WorkshopSpecies,
    sR: WorkshopSpecies,
    askMore: boolean,
  ): WorkshopWeDoProblem => {
    const leftWins = askMore ? l > r : l < r;
    const winNum = leftWins ? l : r;
    const choiceInput: ProblemInput = numericChoice
      ? {
          kind: "choice",
          options: [
            { value: String(l), label: String(l) },
            { value: String(r), label: String(r) },
          ],
          correctValue: String(winNum),
        }
      : {
          kind: "choice",
          options: [
            { value: "left", label: "Left" },
            { value: "right", label: "Right" },
          ],
          correctValue: leftWins ? "left" : "right",
        };
    const sceneL: WorkshopSceneCue = {
      mode: "compare",
      groups: [
        { speciesId: sL.id, speciesName: sL.name, count: l, role: "left", label: "Left" },
        { speciesId: sR.id, speciesName: sR.name, count: r, role: "right", label: "Right" },
      ],
      action: "highlight_left",
    };
    return {
      intro: `Let's compare ${sL.plural} on the left and ${sR.plural} on the right!`,
      problemPrompt: `Which side has ${askMore ? "more" : "fewer"}?`,
      steps: [
        {
          prompt: `Count the left group (${sL.plural})`,
          spoken: `First, how many ${sL.plural} are standing on the left?`,
          answer: l,
          hint: `Count every ${sL.name} on the left side of the rug.`,
          praise: `Yes! ${countWildlings(l, sL)} on the left.`,
          scene: sceneL,
          afterScene: { ...sceneL, action: "highlight_right" },
        },
        {
          prompt: `Count the right group (${sR.plural})`,
          spoken: `Now count the ${sR.plural} on the right side.`,
          answer: r,
          hint: `Count every ${sR.name} on the right side of the rug.`,
          praise: `You got it! ${countWildlings(r, sR)} on the right.`,
          scene: { ...sceneL, action: "highlight_right" },
        },
        {
          prompt: numericChoice
            ? `Which number is ${askMore ? "bigger" : "smaller"}?`
            : `Which side has ${askMore ? "more" : "fewer"}?`,
          spoken: numericChoice
            ? `We have ${l} and ${r}. Which number is ${askMore ? "bigger" : "smaller"}?`
            : `Left has ${l} and Right has ${r}. Which side has ${askMore ? "more" : "fewer"}?`,
          answer: winNum,
          answerText: numericChoice ? String(winNum) : leftWins ? "Left" : "Right",
          input: choiceInput,
          hint: `Compare ${l} and ${r}. Pick the ${askMore ? "larger" : "smaller"} group.`,
          praise: `Brilliant! You compared both groups like a true Ranger!`,
          scene: { ...sceneL, action: "idle" },
          afterScene: { ...sceneL, action: "cheer" },
        },
      ],
    };
  };

  return {
    strategyName: "Count and Compare",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(a1, b1, spA, spB, true), buildWeDo(a2, b2, spB, spC, false)],
    usedPrompts: [],
  };
}

function makeAddJoinLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  spC: WorkshopSpecies,
  maxSum: number,
  fixedRight?: number,
): LessonDraft {
  const cap = Math.min(20, Math.max(4, maxSum));
  const genPair = (): [number, number] => {
    if (fixedRight !== undefined) {
      const a = rng.int(2, Math.max(3, cap - fixedRight));
      return [a, fixedRight];
    }
    const a = rng.int(2, Math.max(2, Math.min(9, cap - 2)));
    const b = rng.int(1, Math.max(1, Math.min(9, cap - a)));
    return [a, b];
  };
  const [a0, b0] = genPair();
  const [a1, b1] = genPair();
  const [a2, b2] = genPair();

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Meet both Wildling groups",
      spoken: `Look on the rug! Here are ${countWildlings(a0, spA)} and ${countWildlings(b0, spB)}. Let's find out how many are here in all.`,
      equation: `${a0} + ${b0}`,
      scene: {
        mode: "add_join",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: b0, role: "right" },
        ],
        action: "highlight_left",
      },
    },
    {
      title: "Bring them together and count on",
      spoken: `Start with the ${a0} ${spA.plural} and watch the ${countWildlings(b0, spB)} walk over to join them! Count on ${b0} more from ${a0}.`,
      equation: `${a0} + ${b0} = ?`,
      scene: {
        mode: "add_join",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: b0, role: "right" },
        ],
        action: "join_together",
      },
    },
    {
      title: "Count the whole huddle",
      spoken: `${a0} plus ${b0} makes ${a0 + b0} happy Wildlings altogether!`,
      equation: `${a0} + ${b0} = ${a0 + b0}`,
      scene: {
        mode: "add_join",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: b0, role: "right" },
        ],
        action: "cheer",
        callout: `${a0 + b0} in all!`,
      },
    },
  ];

  const buildWeDo = (a: number, b: number, sL: WorkshopSpecies, sR: WorkshopSpecies): WorkshopWeDoProblem => {
    const startScene: WorkshopSceneCue = {
      mode: "add_join",
      groups: [
        { speciesId: sL.id, speciesName: sL.name, count: a, role: "left" },
        { speciesId: sR.id, speciesName: sR.name, count: b, role: "right" },
      ],
      action: "highlight_left",
    };
    const steps: WorkshopMicroStep[] = [
      {
        prompt: `How many ${sL.plural} do we start with?`,
        spoken: `First, how many ${sL.plural} are on the left side?`,
        answer: a,
        hint: `Count the ${sL.plural} on the left side of the rug.`,
        praise: `Right! We start at ${a}.`,
        scene: startScene,
        afterScene: { ...startScene, action: "highlight_right" },
      },
      {
        prompt: `Now add ${b} more: ${a} + ${b} = ?`,
        spoken: `Now the ${countWildlings(b, sR)} hop over to join them! Start at ${a} and count on ${b} more. How many in all?`,
        answer: a + b,
        hint: `Start at ${a} and count up ${b} more steps.`,
        praise: `Boom! ${a} plus ${b} equals ${a + b}!`,
        scene: { ...startScene, action: "join_together" },
        afterScene: { ...startScene, action: "cheer", callout: `${a + b}!` },
      },
    ];
    return {
      intro: `Here come ${countWildlings(a, sL)} and ${countWildlings(b, sR)}! Let's add them together.`,
      problemPrompt: `${a} + ${b}`,
      steps,
    };
  };

  return {
    strategyName: "Count On Together",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(a1, b1, spA, spB), buildWeDo(a2, b2, spB, spC)],
    usedPrompts: [`${a0} + ${b0}`, `${a1} + ${b1}`, `${a2} + ${b2}`],
  };
}

function makeMakeTenLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  spC: WorkshopSpecies,
): LessonDraft {
  const candidates: Array<[number, number]> = [
    [8, 7], [9, 5], [7, 6], [8, 5], [9, 6], [7, 5], [8, 6], [9, 4], [7, 4], [9, 7], [8, 4], [6, 7],
  ];
  const chosen = rng.shuffle(candidates).slice(0, 3);
  const [[a0, b0], [a1, b1], [a2, b2]] = chosen;
  const shift0 = 10 - a0;
  const rem0 = b0 - shift0;

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Spot a near ten",
      spoken: `Look at ${countWildlings(a0, spA)} and ${countWildlings(b0, spB)}. ${a0} is super close to ten! Watch how we make a ten first.`,
      equation: `${a0} + ${b0}`,
      scene: {
        mode: "make_ten",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: b0, role: "right" },
        ],
        action: "highlight_left",
        shiftCount: shift0,
      },
    },
    {
      title: "Hop across to make 10",
      spoken: `${shift0} ${shift0 === 1 ? spB.name : spB.plural} hop over to join the ${a0} ${spA.plural}! Now we have a neat 10 on the left and ${rem0} left on the right.`,
      equation: `10 + ${rem0}`,
      scene: {
        mode: "make_ten",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: b0, role: "right" },
        ],
        action: "move_to_ten",
        shiftCount: shift0,
        callout: `10 and ${rem0}!`,
      },
    },
    {
      title: "Easy ten plus rest",
      spoken: `Ten plus ${rem0} is ${a0 + b0}! Making a ten turns tricky sums into an easy snap.`,
      equation: `${a0} + ${b0} = ${a0 + b0}`,
      scene: {
        mode: "make_ten",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: b0, role: "right" },
        ],
        action: "cheer",
        shiftCount: shift0,
        callout: `${a0 + b0}!`,
      },
    },
  ];

  const buildWeDo = (a: number, b: number, sL: WorkshopSpecies, sR: WorkshopSpecies): WorkshopWeDoProblem => {
    const shift = 10 - a;
    const rem = b - shift;
    const baseScene: WorkshopSceneCue = {
      mode: "make_ten",
      groups: [
        { speciesId: sL.id, speciesName: sL.name, count: a, role: "left" },
        { speciesId: sR.id, speciesName: sR.name, count: b, role: "right" },
      ],
      action: "highlight_left",
      shiftCount: shift,
    };
    const movedScene: WorkshopSceneCue = {
      ...baseScene,
      action: "move_to_ten",
      callout: `10 and ${rem}`,
    };
    return {
      intro: `Here are ${countWildlings(a, sL)} and ${countWildlings(b, sR)}! Let's make a ten together.`,
      problemPrompt: `${a} + ${b}`,
      steps: [
        {
          prompt: `How many more does ${a} need to make 10?`,
          spoken: `We have ${countWildlings(a, sL)} on the left. How many more do they need to reach 10?`,
          answer: shift,
          hint: `Count up from ${a} until you hit 10.`,
          praise: `Yes! ${shift} ${shift === 1 ? sR.name : sR.plural} hop over to make a cozy 10!`,
          scene: baseScene,
          afterScene: movedScene,
        },
        {
          prompt: `${shift} hopped over from ${b}. How many are left?`,
          spoken: `${shift} hopped across from the group of ${b} ${sR.plural}. How many ${sR.plural} are still on the right?`,
          answer: rem,
          hint: `Start with ${b} and take away the ${shift} that hopped over.`,
          praise: `Spot on! That leaves ${rem} on the right.`,
          scene: movedScene,
        },
        {
          prompt: `Put 10 and ${rem} together: 10 + ${rem} = ?`,
          spoken: `Now put our neat 10 and the remaining ${rem} together! What is 10 plus ${rem}?`,
          answer: a + b,
          hint: `Ten plus ${rem} puts ${rem} right in the ones place.`,
          praise: `Amazing! ${a} plus ${b} equals ${a + b}!`,
          scene: movedScene,
          afterScene: { ...movedScene, action: "cheer", callout: `${a + b}!` },
        },
      ],
    };
  };

  return {
    strategyName: "Make a Ten",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(a1, b1, spA, spB), buildWeDo(a2, b2, spB, spC)],
    usedPrompts: [`${a0} + ${b0}`, `${a1} + ${b1}`, `${a2} + ${b2}`],
  };
}

function makeTakeAwayLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  spC: WorkshopSpecies,
  maxStart: number,
): LessonDraft {
  const cap = Math.min(20, Math.max(5, maxStart));
  const genPair = (): [number, number] => {
    const a = rng.int(Math.min(6, cap), cap);
    const b = rng.int(2, Math.min(6, a - 1));
    return [a, b];
  };
  const [a0, b0] = genPair();
  const [a1, b1] = genPair();
  const [a2, b2] = genPair();

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Start with the full group",
      spoken: `Look! ${countWildlings(a0, spA)} are resting on the Workshop rug. Watch what happens when ${b0} trot off to explore.`,
      equation: `${a0} − ${b0}`,
      scene: {
        mode: "take_away",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: a0, role: "stay" }],
        action: "idle",
        shiftCount: b0,
      },
    },
    {
      title: "Watch them trot away",
      spoken: `There go ${b0} ${spA.plural}! Count back ${b0} steps from ${a0} as they leave.`,
      equation: `${a0} − ${b0} = ?`,
      scene: {
        mode: "take_away",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: a0, role: "stay" }],
        action: "walk_away",
        shiftCount: b0,
      },
    },
    {
      title: "Count who stayed",
      spoken: `${a0} minus ${b0} leaves ${countWildlings(a0 - b0, spA)} right here on the rug!`,
      equation: `${a0} − ${b0} = ${a0 - b0}`,
      scene: {
        mode: "take_away",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: a0 - b0, role: "stay" }],
        action: "cheer",
        callout: `${a0 - b0} left!`,
      },
    },
  ];

  const buildWeDo = (a: number, b: number, sp: WorkshopSpecies): WorkshopWeDoProblem => {
    const startScene: WorkshopSceneCue = {
      mode: "take_away",
      groups: [{ speciesId: sp.id, speciesName: sp.name, count: a, role: "stay" }],
      action: "idle",
      shiftCount: b,
    };
    const walkScene: WorkshopSceneCue = { ...startScene, action: "walk_away" };
    const bridgeTen = a > 10 && a - b < 10;

    if (bridgeTen) {
      const toTen = a - 10;
      const more = b - toTen;
      return {
        intro: `${countWildlings(a, sp)} are on the rug, and ${b} trot away! Let's hop down to 10 first.`,
        problemPrompt: `${a} − ${b}`,
        steps: [
          {
            prompt: `How many do we take from ${a} to land on 10?`,
            spoken: `First, how many ${sp.plural} trot off to bring ${a} right down to 10?`,
            answer: toTen,
            hint: `Look at the ones digit of ${a}. Take that away to reach 10.`,
            praise: `Nice! Taking ${toTen} brings us straight to 10.`,
            scene: startScene,
            afterScene: walkScene,
          },
          {
            prompt: `We need to take ${b} in all. How many more after ${toTen}?`,
            spoken: `We took ${toTen}, and we need to take ${b} altogether. How many more still need to trot away?`,
            answer: more,
            hint: `Count up from ${toTen} to ${b}.`,
            praise: `Great! Just ${more} more to take from 10.`,
            scene: walkScene,
          },
          {
            prompt: `Finish it! What is 10 − ${more}?`,
            spoken: `Now take ${more} away from 10. How many ${sp.plural} are left on the rug?`,
            answer: a - b,
            hint: `Count back ${more} from 10.`,
            praise: `Spot on! ${a} minus ${b} leaves ${a - b}!`,
            scene: walkScene,
            afterScene: {
              mode: "take_away",
              groups: [{ speciesId: sp.id, speciesName: sp.name, count: a - b, role: "stay" }],
              action: "cheer",
              callout: `${a - b} left!`,
            },
          },
        ],
      };
    }

    return {
      intro: `${countWildlings(a, sp)} are on the rug, and ${b} are heading out on patrol!`,
      problemPrompt: `${a} − ${b}`,
      steps: [
        {
          prompt: `Start at ${a} and count back 1`,
          spoken: `Let's start counting back from ${a}. When just 1 ${sp.name} trots off, how many are left?`,
          answer: a - 1,
          hint: `Say the number right before ${a}.`,
          praise: `Yes! One step back lands on ${a - 1}.`,
          scene: startScene,
          afterScene: walkScene,
        },
        {
          prompt: `Take away all ${b}: ${a} − ${b} = ?`,
          spoken: `Now all ${b} ${sp.plural} trot away! Count back ${b} from ${a}. How many stay on the rug?`,
          answer: a - b,
          hint: `Keep counting back ${b - 1} more steps from ${a - 1}.`,
          praise: `Awesome! ${a} minus ${b} equals ${a - b}!`,
          scene: walkScene,
          afterScene: {
            mode: "take_away",
            groups: [{ speciesId: sp.id, speciesName: sp.name, count: a - b, role: "stay" }],
            action: "cheer",
            callout: `${a - b} left!`,
          },
        },
      ],
    };
  };

  return {
    strategyName: "Count Back on the Rug",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(a1, b1, spB), buildWeDo(a2, b2, spC)],
    usedPrompts: [`${a0} − ${b0}`, `${a1} − ${b1}`, `${a2} − ${b2}`],
  };
}

function makeEqualGroupsLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  spC: WorkshopSpecies,
  allowedPerGroup: readonly number[],
): LessonDraft {
  // Build valid (rows, perGroup) pairs with rows in 2..5 and rows*perGroup <= 20
  const validPairs: Array<[number, number]> = [];
  for (const per of allowedPerGroup) {
    if (per < 2 || per > 10) continue;
    const maxRows = Math.min(5, Math.floor(20 / per));
    for (let rows = 2; rows <= maxRows; rows++) {
      validPairs.push([rows, per]);
    }
  }
  const pool = validPairs.length >= 3
    ? validPairs
    : [[3, 2], [4, 3], [3, 5], [4, 4], [2, 6], [3, 4]] as Array<[number, number]>;
  const chosen = rng.shuffle(pool).slice(0, 3);
  const [[r0, p0], [r1, p1], [r2, p2]] = chosen;

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Line up equal teams",
      spoken: `Look at those neat rows! We have ${r0} equal groups with ${countWildlings(p0, spA)} in every group.`,
      equation: `${r0} × ${p0}`,
      scene: {
        mode: "equal_groups",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: r0 * p0, role: "group" }],
        action: "idle",
        groupCount: r0,
      },
    },
    {
      title: "Skip count each group",
      spoken: `Instead of counting one by one, skip count by ${p0}s for each group: ${skipListWords(p0, r0)}!`,
      equation: `${r0} groups of ${p0}`,
      scene: {
        mode: "equal_groups",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: r0 * p0, role: "group" }],
        action: "split_groups",
        groupCount: r0,
      },
    },
    {
      title: "Fast group total",
      spoken: `${r0} groups of ${p0} makes ${r0 * p0} ${spA.plural} in all!`,
      equation: `${r0} × ${p0} = ${r0 * p0}`,
      scene: {
        mode: "equal_groups",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: r0 * p0, role: "group" }],
        action: "cheer",
        groupCount: r0,
        callout: `${r0 * p0}!`,
      },
    },
  ];

  const buildWeDo = (rows: number, per: number, sp: WorkshopSpecies): WorkshopWeDoProblem => {
    const prevRows = rows - 1;
    const prevTotal = prevRows * per;
    const total = rows * per;
    const scene: WorkshopSceneCue = {
      mode: "equal_groups",
      groups: [{ speciesId: sp.id, speciesName: sp.name, count: total, role: "group" }],
      action: "split_groups",
      groupCount: rows,
    };
    return {
      intro: `${rows} teams of ${countWildlings(per, sp)} just lined up! Let's skip count together.`,
      problemPrompt: `${rows} × ${per}`,
      steps: [
        {
          prompt: `Skip count the first ${prevRows} ${prevRows === 1 ? "group" : "groups"} of ${per}`,
          spoken: `Skip count by ${per}s for the first ${prevRows} ${prevRows === 1 ? "group" : "groups"}. What do you land on?`,
          answer: prevTotal,
          hint: `Count by ${per}s, ${prevRows} ${prevRows === 1 ? "time" : "times"}.`,
          praise: `Awesome! ${prevRows} ${prevRows === 1 ? "group" : "groups"} of ${per} makes ${prevTotal}.`,
          scene,
        },
        {
          prompt: `Add the last group of ${per}: ${rows} × ${per} = ?`,
          spoken: `Now add one more group of ${per} to ${prevTotal}! What is ${rows} times ${per}?`,
          answer: total,
          hint: `Add ${per} more to ${prevTotal}.`,
          praise: `Nailed it! ${rows} times ${per} equals ${total}!`,
          scene,
          afterScene: { ...scene, action: "cheer", callout: `${total}!` },
        },
      ],
    };
  };

  return {
    strategyName: "Skip Count Equal Groups",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(r1, p1, spB), buildWeDo(r2, p2, spC)],
    usedPrompts: [`${r0} × ${p0}`, `${r1} × ${p1}`, `${r2} × ${p2}`],
  };
}

function makeFairShareLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  spC: WorkshopSpecies,
  divisors: readonly number[],
): LessonDraft {
  const validPairs: Array<[number, number]> = [];
  for (const d of divisors) {
    if (d < 2 || d > 6) continue;
    const maxQ = Math.min(6, Math.floor(20 / d));
    for (let q = 2; q <= maxQ; q++) {
      validPairs.push([d, q]);
    }
  }
  const pool = validPairs.length >= 3
    ? validPairs
    : [[3, 4], [4, 3], [2, 6], [5, 3], [3, 5], [4, 4]] as Array<[number, number]>;
  const chosen = rng.shuffle(pool).slice(0, 3);
  const [[d0, q0], [d1, q1], [d2, q2]] = chosen;
  const t0 = d0 * q0;

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Count the whole squad",
      spoken: `Look! ${countWildlings(t0, spA)} want to split into fair teams of ${d0}. Let's find how many teams they make!`,
      equation: `${t0} ÷ ${d0}`,
      scene: {
        mode: "fair_share",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: t0, role: "group" }],
        action: "idle",
        groupCount: d0,
      },
    },
    {
      title: "Skip count by the team size",
      spoken: `Skip count by ${d0}s up to ${t0}: ${skipListWords(d0, q0)}. Count every jump you make!`,
      equation: `${skipListWords(d0, q0)}`,
      scene: {
        mode: "fair_share",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: t0, role: "group" }],
        action: "split_groups",
        groupCount: d0,
      },
    },
    {
      title: "Count the jumps",
      spoken: `That took ${q0} jumps of ${d0}! So ${t0} divided by ${d0} equals ${q0}.`,
      equation: `${t0} ÷ ${d0} = ${q0}`,
      scene: {
        mode: "fair_share",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: t0, role: "group" }],
        action: "cheer",
        groupCount: d0,
        callout: `${q0} teams!`,
      },
    },
  ];

  const buildWeDo = (div: number, q: number, sp: WorkshopSpecies): WorkshopWeDoProblem => {
    const total = div * q;
    const almost = (q - 1) * div;
    const scene: WorkshopSceneCue = {
      mode: "fair_share",
      groups: [{ speciesId: sp.id, speciesName: sp.name, count: total, role: "group" }],
      action: "split_groups",
      groupCount: div,
    };
    return {
      intro: `${countWildlings(total, sp)} want to share into groups of ${div}! Let's skip count together.`,
      problemPrompt: `${total} ÷ ${div}`,
      steps: [
        {
          prompt: `Skip count ${q - 1} jumps of ${div}`,
          spoken: `Skip count by ${div}s! After ${q - 1} jumps of ${div}, what number do you land on?`,
          answer: almost,
          hint: `Count by ${div}s, ${q - 1} ${q - 1 === 1 ? "time" : "times"}.`,
          praise: `Great! ${q - 1} jumps lands on ${almost}.`,
          scene,
        },
        {
          prompt: `One more jump reaches ${total}! What is ${total} ÷ ${div}?`,
          spoken: `One more jump of ${div} lands right on ${total}! How many jumps did it take in all?`,
          answer: q,
          hint: `We already made ${q - 1} jumps, plus 1 more jump to hit ${total}.`,
          praise: `Super star! ${total} divided by ${div} is ${q}!`,
          scene,
          afterScene: { ...scene, action: "cheer", callout: `${q}!` },
        },
      ],
    };
  };

  return {
    strategyName: "Skip Count to Divide",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(d1, q1, spB), buildWeDo(d2, q2, spC)],
    usedPrompts: [`${t0} ÷ ${d0}`, `${d1 * q1} ÷ ${d1}`, `${d2 * q2} ÷ ${d2}`],
  };
}

function makeMissingAddendLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  spC: WorkshopSpecies,
  totalMax: number,
): LessonDraft {
  const crossTen = totalMax > 10;
  if (!crossTen) {
    const pairs: Array<[number, number]> = [[3, 10], [4, 10], [6, 10], [7, 10], [2, 8], [3, 9], [5, 10], [4, 9]];
    const [[a0, t0], [a1, t1], [a2, t2]] = rng.shuffle(pairs).slice(0, 3);
    const ans0 = t0 - a0;
    const iDo: WorkshopIDoBeat[] = [
      {
        title: "See who is already here",
        spoken: `We have ${countWildlings(a0, spA)} on the rug, and our goal is ${t0}. Let's find how many more need to join!`,
        equation: `${a0} + ? = ${t0}`,
        scene: {
          mode: "add_join",
          groups: [{ speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" }],
          action: "highlight_left",
        },
        visual: { kind: "ten_frame", frames: 1, a: a0, showEmptyAsQuestion: t0 === 10 },
      },
      {
        title: "Count up to the goal",
        spoken: `Watch ${countWildlings(ans0, spB)} hop in as we count up from ${a0} to ${t0}!`,
        equation: `${a0} + ${ans0} = ${t0}`,
        scene: {
          mode: "add_join",
          groups: [
            { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
            { speciesId: spB.id, speciesName: spB.name, count: ans0, role: "right" },
          ],
          action: "join_together",
        },
        visual: { kind: "ten_frame", frames: 1, a: a0, b: ans0 },
      },
      {
        title: "Goal reached",
        spoken: `${a0} plus ${ans0} makes ${t0}! Counting up finds the missing piece every time.`,
        equation: `${a0} + ${ans0} = ${t0}`,
        scene: {
          mode: "add_join",
          groups: [
            { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
            { speciesId: spB.id, speciesName: spB.name, count: ans0, role: "right" },
          ],
          action: "cheer",
        },
      },
    ];
    const buildWeDo = (a: number, t: number, sL: WorkshopSpecies, sR: WorkshopSpecies): WorkshopWeDoProblem => {
      const ans = t - a;
      const startScene: WorkshopSceneCue = {
        mode: "add_join",
        groups: [{ speciesId: sL.id, speciesName: sL.name, count: a, role: "left" }],
        action: "highlight_left",
      };
      const doneScene: WorkshopSceneCue = {
        mode: "add_join",
        groups: [
          { speciesId: sL.id, speciesName: sL.name, count: a, role: "left" },
          { speciesId: sR.id, speciesName: sR.name, count: ans, role: "right" },
        ],
        action: "cheer",
      };
      return {
        intro: `${countWildlings(a, sL)} are waiting on the rug, and we want ${t} in all!`,
        problemPrompt: `${a} + ? = ${t}`,
        steps: [
          {
            prompt: `How many ${sL.plural} are here already?`,
            spoken: `First, how many ${sL.plural} are already standing on the rug?`,
            answer: a,
            hint: `Count the ${sL.plural} already on the rug.`,
            praise: `Yep, ${a} are already here!`,
            scene: startScene,
            visual: { kind: "ten_frame", frames: 1, a, showEmptyAsQuestion: t === 10 },
          },
          {
            prompt: `${a} + ? = ${t}`,
            spoken: `Now count up from ${a} to ${t}. How many more ${sR.plural} need to join?`,
            answer: ans,
            hint: `Start at ${a} and count each hop until you say ${t}.`,
            praise: `Spot on! ${a} plus ${ans} makes ${t}!`,
            scene: startScene,
            afterScene: doneScene,
            visual: { kind: "ten_frame", frames: 1, a, showEmptyAsQuestion: t === 10 },
          },
        ],
      };
    };
    return {
      strategyName: "Count Up to the Goal",
      welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
      iDo,
      weDo: [buildWeDo(a1, t1, spA, spB), buildWeDo(a2, t2, spB, spC)],
      usedPrompts: [`${a0} + ? = ${t0}`, `${a1} + ? = ${t1}`, `${a2} + ? = ${t2}`],
    };
  }

  // Missing addend crossing ten (<= 20): Add a whole ten first, then adjust!
  const pairs: Array<[number, number]> = [
    [6, 17], [5, 18], [7, 19], [6, 18], [4, 16], [5, 17], [7, 18], [8, 19], [4, 17],
  ];
  const [[a0, t0], [a1, t1], [a2, t2]] = rng.shuffle(pairs).slice(0, 3);
  const adj0 = t0 - (a0 + 10);
  const ans0 = t0 - a0;

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Add a whole ten first",
      spoken: `We start with ${countWildlings(a0, spA)} and want ${t0} in all. Here's the golden trick: jump up by a whole ten first!`,
      equation: `${a0} + ? = ${t0}`,
      scene: {
        mode: "add_join",
        groups: [{ speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" }],
        action: "highlight_left",
      },
    },
    {
      title: "Then adjust the ones",
      spoken: `${a0} plus 10 lands on ${a0 + 10}. From ${a0 + 10} up to ${t0} is just ${adj0} more!`,
      equation: `${a0} + 10 = ${a0 + 10}, then + ${adj0}`,
      scene: {
        mode: "add_join",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: ans0, role: "right" },
        ],
        action: "join_together",
      },
    },
    {
      title: "Put the jump together",
      spoken: `10 and ${adj0} make ${ans0}! So ${a0} plus ${ans0} equals ${t0}.`,
      equation: `${a0} + ${ans0} = ${t0}`,
      scene: {
        mode: "add_join",
        groups: [
          { speciesId: spA.id, speciesName: spA.name, count: a0, role: "left" },
          { speciesId: spB.id, speciesName: spB.name, count: ans0, role: "right" },
        ],
        action: "cheer",
      },
    },
  ];

  const buildWeDo = (a: number, t: number, sL: WorkshopSpecies, sR: WorkshopSpecies): WorkshopWeDoProblem => {
    const plusTen = a + 10;
    const adj = t - plusTen;
    const ans = t - a;
    const startScene: WorkshopSceneCue = {
      mode: "add_join",
      groups: [{ speciesId: sL.id, speciesName: sL.name, count: a, role: "left" }],
      action: "highlight_left",
    };
    const joinScene: WorkshopSceneCue = {
      mode: "add_join",
      groups: [
        { speciesId: sL.id, speciesName: sL.name, count: a, role: "left" },
        { speciesId: sR.id, speciesName: sR.name, count: ans, role: "right" },
      ],
      action: "join_together",
    };
    return {
      intro: `Let's solve ${a} plus what makes ${t} by adding a whole ten first!`,
      problemPrompt: `${a} + ? = ${t}`,
      steps: [
        {
          prompt: `Add a ten first: ${a} + 10 = ?`,
          spoken: `Start at ${a} and add a whole ten! What is ${a} plus 10?`,
          answer: plusTen,
          hint: `Adding 10 puts a 1 in the tens place and keeps ${a} in the ones place.`,
          praise: `Nice! ${a} plus 10 lands right on ${plusTen}.`,
          scene: startScene,
        },
        {
          prompt: `How many more from ${plusTen} to reach ${t}?`,
          spoken: `We're at ${plusTen}. How many more ones do we need to reach ${t}?`,
          answer: adj,
          hint: `Count up from ${plusTen} to ${t}.`,
          praise: `Yes! Just ${adj} more ones.`,
          scene: joinScene,
        },
        {
          prompt: `Combine 10 and ${adj}: ${a} + ? = ${t}`,
          spoken: `We added 10 and then ${adj} more. Put those together! What is the missing number?`,
          answer: ans,
          hint: `Add 10 plus ${adj}.`,
          praise: `Brilliant! ${a} plus ${ans} makes ${t}!`,
          scene: joinScene,
          afterScene: { ...joinScene, action: "cheer", callout: `${ans}!` },
        },
      ],
    };
  };

  return {
    strategyName: "Add a Ten Then Adjust",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(a1, t1, spA, spB), buildWeDo(a2, t2, spB, spC)],
    usedPrompts: [`${a0} + ? = ${t0}`, `${a1} + ? = ${t1}`, `${a2} + ? = ${t2}`],
  };
}

function makeTwoDigitAddSubLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  forceOp?: "add" | "sub",
): LessonDraft {
  const isSub = forceOp === "sub";
  const a0 = isSub ? rng.int(54, 78) : rng.int(24, 48);
  const b0 = isSub ? rng.int(21, 35) : rng.int(23, 39);
  const a1 = isSub ? rng.int(56, 84) : rng.int(25, 49);
  const b1 = isSub ? rng.int(22, 36) : rng.int(22, 38);
  const a2 = isSub ? rng.int(62, 95) : rng.int(31, 56);
  const b2 = isSub ? rng.int(24, 41) : rng.int(24, 37);

  if (!isSub) {
    const t0 = Math.floor(a0 / 10) * 10 + Math.floor(b0 / 10) * 10;
    const o0 = (a0 % 10) + (b0 % 10);
    const iDo: WorkshopIDoBeat[] = [
      {
        title: "Split into tens and ones",
        spoken: `Watch how ${spA.name} and ${spB.name} split ${a0} plus ${b0} into tens and ones on the board.`,
        equation: `${a0} + ${b0}`,
        scene: chalkboardScene(spA, spB, "idle", `${a0} + ${b0}`),
        visual: { kind: "base_ten", hundreds: 0, tens: Math.floor(a0 / 10), ones: a0 % 10, highlight: "tens" },
      },
      {
        title: "Add tens, then add ones",
        spoken: `First add the tens: ${Math.floor(a0 / 10) * 10} plus ${Math.floor(b0 / 10) * 10} is ${t0}. Then add the ones: ${a0 % 10} plus ${b0 % 10} is ${o0}.`,
        equation: `${t0} + ${o0}`,
        scene: chalkboardScene(spA, spB, "join_together"),
        visual: { kind: "base_ten", hundreds: 0, tens: Math.floor(t0 / 10), ones: o0, highlight: "ones" },
      },
      {
        title: "Combine the parts",
        spoken: `Now put ${t0} and ${o0} together! ${a0} plus ${b0} equals ${a0 + b0}.`,
        equation: `${a0} + ${b0} = ${a0 + b0}`,
        scene: chalkboardScene(spA, spB, "cheer", `${a0 + b0}!`),
      },
    ];

    const buildWeDo = (a: number, b: number): WorkshopWeDoProblem => {
      const at = Math.floor(a / 10) * 10, bt = Math.floor(b / 10) * 10;
      const ao = a % 10, bo = b % 10;
      const tSum = at + bt, oSum = ao + bo;
      const visT: ProblemVisual = { kind: "base_ten", hundreds: 0, tens: Math.floor(a / 10), ones: ao, highlight: "tens" };
      const visO: ProblemVisual = { kind: "base_ten", hundreds: 0, tens: Math.floor(b / 10), ones: bo, highlight: "ones" };
      return {
        intro: `Let's split ${a} plus ${b} into tens and ones together!`,
        problemPrompt: `${a} + ${b}`,
        steps: [
          {
            prompt: `Add the tens: ${at} + ${bt} = ?`,
            spoken: `First, add the tens! What is ${at} plus ${bt}?`,
            answer: tSum,
            hint: `Add ${at / 10} tens and ${bt / 10} tens, then put a zero at the end.`,
            praise: `Great! The tens make ${tSum}.`,
            scene: chalkboardScene(spA, spB, "idle"),
            visual: visT,
          },
          {
            prompt: `Add the ones: ${ao} + ${bo} = ?`,
            spoken: `Now add the ones! What is ${ao} plus ${bo}?`,
            answer: oSum,
            hint: `Count on ${bo} from ${ao}.`,
            praise: `Spot on! The ones make ${oSum}.`,
            scene: chalkboardScene(spA, spB, "join_together"),
            visual: visO,
          },
          {
            prompt: `Combine them: ${tSum} + ${oSum} = ?`,
            spoken: `Now put the tens and ones together! What is ${tSum} plus ${oSum}?`,
            answer: a + b,
            hint: `Add ${oSum} onto ${tSum}.`,
            praise: `Awesome! ${a} plus ${b} equals ${a + b}!`,
            scene: chalkboardScene(spA, spB, "join_together"),
            afterScene: chalkboardScene(spA, spB, "cheer", `${a + b}!`),
          },
        ],
      };
    };

    return {
      strategyName: "Split Tens and Ones",
      welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
      iDo,
      weDo: [buildWeDo(a1, b1), buildWeDo(a2, b2)],
      usedPrompts: [`${a0} + ${b0}`, `${a1} + ${b1}`, `${a2} + ${b2}`],
    };
  }

  // Two-digit subtraction: subtract tens first, then ones
  const bt0 = Math.floor(b0 / 10) * 10;
  const bo0 = b0 % 10;
  const mid0 = a0 - bt0;
  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Take away the tens first",
      spoken: `To solve ${a0} minus ${b0}, take away the tens chunk first, then the ones.`,
      equation: `${a0} − ${b0}`,
      scene: chalkboardScene(spA, spB, "idle"),
      visual: { kind: "number_line", min: 0, max: 100, step: 10, hopFrom: a0, hopBy: -bt0 },
    },
    {
      title: "Now take away the ones",
      spoken: `${a0} minus ${bt0} lands on ${mid0}. Next take away ${bo0} ones from ${mid0}.`,
      equation: `${mid0} − ${bo0}`,
      scene: chalkboardScene(spA, spB, "walk_away"),
      visual: { kind: "number_line", min: Math.max(0, a0 - b0 - 10), max: a0 + 5, step: 5, hopFrom: mid0, hopBy: -bo0 },
    },
    {
      title: "Land on the answer",
      spoken: `${mid0} minus ${bo0} is ${a0 - b0}! Breaking into tens and ones keeps big subtraction calm and clean.`,
      equation: `${a0} − ${b0} = ${a0 - b0}`,
      scene: chalkboardScene(spA, spB, "cheer", `${a0 - b0}!`),
    },
  ];

  const buildWeDoSub = (a: number, b: number): WorkshopWeDoProblem => {
    const bt = Math.floor(b / 10) * 10;
    const bo = b % 10;
    const mid = a - bt;
    return {
      intro: `Let's solve ${a} minus ${b} in two smooth hops!`,
      problemPrompt: `${a} − ${b}`,
      steps: [
        {
          prompt: `Take away the tens: ${a} − ${bt} = ?`,
          spoken: `First, take away ${bt} from ${a}. Where do you land?`,
          answer: mid,
          hint: `Only the tens digit drops by ${bt / 10}. Keep the ${a % 10} ones.`,
          praise: `Nice jump! You landed on ${mid}.`,
          scene: chalkboardScene(spA, spB, "idle"),
          visual: { kind: "number_line", min: 0, max: 100, step: 10, hopFrom: a, hopBy: -bt },
        },
        {
          prompt: `Now take away the ones: ${mid} − ${bo} = ?`,
          spoken: `Now count back ${bo} more from ${mid}! What is ${mid} minus ${bo}?`,
          answer: a - b,
          hint: `Start at ${mid} and step back ${bo}.`,
          praise: `Brilliant! ${a} minus ${b} equals ${a - b}!`,
          scene: chalkboardScene(spA, spB, "walk_away"),
          afterScene: chalkboardScene(spA, spB, "cheer", `${a - b}!`),
          visual: { kind: "number_line", min: Math.max(0, a - b - 10), max: mid + 5, step: 5, hopFrom: mid, hopBy: -bo },
        },
      ],
    };
  };

  return {
    strategyName: "Hop Back Tens Then Ones",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDoSub(a1, b1), buildWeDoSub(a2, b2)],
    usedPrompts: [`${a0} − ${b0}`, `${a1} − ${b1}`, `${a2} − ${b2}`],
  };
}

function makePlaceValueLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  withHundreds: boolean,
): LessonDraft {
  const mk = () => ({
    h: withHundreds ? rng.int(1, 6) : 0,
    t: rng.int(2, 8),
    o: rng.int(1, 9),
  });
  const p0 = mk(), p1 = mk(), p2 = mk();
  const val = (p: { h: number; t: number; o: number }) => p.h * 100 + p.t * 10 + p.o;
  const label = (p: { h: number; t: number; o: number }) =>
    p.h > 0 ? `${p.h} hundreds ${p.t} tens ${p.o} ones` : `${p.t} tens ${p.o} ones`;

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Read the blocks",
      spoken: `Look at the base ten blocks on our board: ${label(p0)}. Each tall rod holds 10 ones!`,
      equation: label(p0),
      scene: chalkboardScene(spA, spB, "idle"),
      visual: { kind: "base_ten", hundreds: p0.h, tens: p0.t, ones: p0.o, highlight: p0.h > 0 ? "hundreds" : "tens" },
    },
    {
      title: "Find each place value",
      spoken: p0.h > 0
        ? `${p0.h} hundreds is ${p0.h * 100}, ${p0.t} tens is ${p0.t * 10}, and we have ${p0.o} ones.`
        : `${p0.t} tens is ${p0.t * 10}, and we have ${p0.o} ones beside them.`,
      equation: p0.h > 0 ? `${p0.h * 100} + ${p0.t * 10} + ${p0.o}` : `${p0.t * 10} + ${p0.o}`,
      scene: chalkboardScene(spA, spB, "join_together"),
      visual: { kind: "base_ten", hundreds: p0.h, tens: p0.t, ones: p0.o, highlight: "ones" },
    },
    {
      title: "Snap the number together",
      spoken: `Put them together and you get ${val(p0)}! Every digit sits in its own home.`,
      equation: `= ${val(p0)}`,
      scene: chalkboardScene(spA, spB, "cheer", `${val(p0)}!`),
    },
  ];

  const buildWeDo = (p: { h: number; t: number; o: number }): WorkshopWeDoProblem => {
    const visT: ProblemVisual = { kind: "base_ten", hundreds: p.h, tens: p.t, ones: p.o, highlight: "tens" };
    const visO: ProblemVisual = { kind: "base_ten", hundreds: p.h, tens: p.t, ones: p.o, highlight: "ones" };
    const steps: WorkshopMicroStep[] = [];
    if (p.h > 0) {
      steps.push({
        prompt: `What value do ${p.h} hundreds have?`,
        spoken: `First, how much are ${p.h} hundred flats worth?`,
        answer: p.h * 100,
        hint: `Count by hundreds ${p.h} times.`,
        praise: `Yes! ${p.h} hundreds is ${p.h * 100}.`,
        scene: chalkboardScene(spA, spB, "idle"),
        visual: { kind: "base_ten", hundreds: p.h, tens: p.t, ones: p.o, highlight: "hundreds" },
      });
    }
    steps.push({
      prompt: `What value do ${p.t} tens have?`,
      spoken: `How much are ${p.t} ten rods worth?`,
      answer: p.t * 10,
      hint: `Count by tens ${p.t} times.`,
      praise: `Right! ${p.t} tens is ${p.t * 10}.`,
      scene: chalkboardScene(spA, spB, "idle"),
      visual: visT,
    });
    steps.push({
      prompt: `Put it all together: ${label(p)}`,
      spoken: `Now combine everything with the ${p.o} ones! What number does that build?`,
      answer: val(p),
      hint: p.h > 0
        ? `Add ${p.h * 100} plus ${p.t * 10} plus ${p.o}.`
        : `Add ${p.t * 10} plus ${p.o}.`,
      praise: `Super! You built ${val(p)}!`,
      scene: chalkboardScene(spA, spB, "join_together"),
      afterScene: chalkboardScene(spA, spB, "cheer", `${val(p)}!`),
      visual: visO,
    });
    return {
      intro: `Let's read these base ten blocks together!`,
      problemPrompt: label(p),
      steps,
    };
  };

  return {
    strategyName: "Build by Place Value",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(p1), buildWeDo(p2)],
    usedPrompts: [label(p0), label(p1), label(p2)],
  };
}

function makeAnchorMulLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
  tables: readonly number[],
): LessonDraft {
  const mkPair = (): [number, number] => {
    const t = rng.pick(tables);
    const k = rng.pick([6, 7, 8, 9, 11, 12]);
    return [t, k];
  };
  const [t0, k0] = mkPair();
  const [t1, k1] = mkPair();
  const [t2, k2] = mkPair();

  const anchorFor = (k: number) => (k >= 10 ? 10 : k >= 6 ? 5 : 2);
  const a0 = anchorFor(k0);
  const r0 = k0 - a0;

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Pick a friendly anchor",
      spoken: `Big times table facts like ${t0} times ${k0} get super friendly when we break ${k0} into ${a0} and ${r0}!`,
      equation: `${t0} × ${k0}`,
      scene: chalkboardScene(spA, spB, "idle"),
      visual: factLadder(t0, k0, 0),
    },
    {
      title: "Multiply the anchor first",
      spoken: `${t0} times ${a0} is ${t0 * a0}. Then ${t0} times ${r0} is ${t0 * r0}.`,
      equation: `${t0 * a0} + ${t0 * r0}`,
      scene: chalkboardScene(spA, spB, "split_groups"),
      visual: factLadder(t0, k0, 0),
    },
    {
      title: "Add the two pieces",
      spoken: `${t0 * a0} plus ${t0 * r0} equals ${t0 * k0}! Friendly anchors unlock any times table.`,
      equation: `${t0} × ${k0} = ${t0 * k0}`,
      scene: chalkboardScene(spA, spB, "cheer", `${t0 * k0}!`),
    },
  ];

  const buildWeDo = (t: number, k: number): WorkshopWeDoProblem => {
    const anc = anchorFor(k);
    const rem = k - anc;
    const vis = factLadder(t, k, 0);
    return {
      intro: `Let's crack ${t} times ${k} using the friendly ${anc}s anchor!`,
      problemPrompt: `${t} × ${k}`,
      steps: [
        {
          prompt: `Friendly anchor: ${t} × ${anc} = ?`,
          spoken: `First, multiply by the friendly anchor ${anc}! What is ${t} times ${anc}?`,
          answer: t * anc,
          hint: `Skip count by ${anc}s, ${t} times.`,
          praise: `Yes! ${t} times ${anc} is ${t * anc}.`,
          scene: chalkboardScene(spA, spB, "idle"),
          visual: vis,
        },
        {
          prompt: `Add the remaining ${rem} ${rem === 1 ? "group" : "groups"} of ${t}: ${t} × ${k} = ?`,
          spoken: `Now add ${rem} more ${rem === 1 ? "group" : "groups"} of ${t} (${t * rem}) onto ${t * anc}! What is ${t} times ${k}?`,
          answer: t * k,
          hint: `Add ${t * rem} onto ${t * anc}.`,
          praise: `Awesome! ${t} times ${k} equals ${t * k}!`,
          scene: chalkboardScene(spA, spB, "join_together"),
          afterScene: chalkboardScene(spA, spB, "cheer", `${t * k}!`),
          visual: vis,
        },
      ],
    };
  };

  return {
    strategyName: "Friendly Anchor Facts",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(t1, k1), buildWeDo(t2, k2)],
    usedPrompts: [`${t0} × ${k0}`, `${t1} × ${k1}`, `${t2} × ${k2}`],
  };
}

function makeLargeDivLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
): LessonDraft {
  const mk = (): [number, number] => {
    const d = rng.pick([3, 4, 5, 6, 7, 8]);
    const q = rng.int(7, 11);
    return [d, q];
  };
  const [d0, q0] = mk();
  const [d1, q1] = mk();
  const [d2, q2] = mk();
  const n0 = d0 * q0;
  const check0 = d0 * 5;
  const rem0 = n0 - check0;

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Use a 5 jumps checkpoint",
      spoken: `For ${n0} divided by ${d0}, we skip count by ${d0}s with a smart checkpoint at 5 jumps!`,
      equation: `${n0} ÷ ${d0}`,
      scene: chalkboardScene(spA, spB, "idle"),
      visual: { kind: "number_line", min: 0, max: n0, step: d0, marker: check0 },
    },
    {
      title: "Count the leftover jumps",
      spoken: `5 jumps of ${d0} lands on ${check0}. That leaves ${rem0} more, which is ${q0 - 5} more jumps of ${d0}!`,
      equation: `5 jumps (${check0}) + ${q0 - 5} jumps (${rem0})`,
      scene: chalkboardScene(spA, spB, "split_groups"),
      visual: { kind: "number_line", min: 0, max: n0, step: d0, hopFrom: check0, hopBy: rem0 },
    },
    {
      title: "Total jumps",
      spoken: `5 jumps plus ${q0 - 5} more makes ${q0} jumps in all! So ${n0} divided by ${d0} is ${q0}.`,
      equation: `${n0} ÷ ${d0} = ${q0}`,
      scene: chalkboardScene(spA, spB, "cheer", `${q0}!`),
    },
  ];

  const buildWeDo = (d: number, q: number): WorkshopWeDoProblem => {
    const total = d * q;
    const chk = d * 5;
    const rem = total - chk;
    return {
      intro: `Let's solve ${total} divided by ${d} using our 5 jumps checkpoint!`,
      problemPrompt: `${total} ÷ ${d}`,
      steps: [
        {
          prompt: `Checkpoint: 5 jumps of ${d} = ?`,
          spoken: `First, skip count 5 jumps of ${d}. What is 5 times ${d}?`,
          answer: chk,
          hint: `Count by 5s, ${d} times.`,
          praise: `Great! 5 jumps of ${d} lands on ${chk}.`,
          scene: chalkboardScene(spA, spB, "idle"),
          visual: { kind: "number_line", min: 0, max: total, step: d, marker: chk },
        },
        {
          prompt: `How much more from ${chk} to ${total}?`,
          spoken: `How much is left to go from ${chk} up to ${total}?`,
          answer: rem,
          hint: `Subtract ${chk} from ${total}.`,
          praise: `Spot on! ${rem} left to jump.`,
          scene: chalkboardScene(spA, spB, "split_groups"),
          visual: { kind: "number_line", min: 0, max: total, step: d, hopFrom: chk, hopBy: rem },
        },
        {
          prompt: `Total jumps of ${d}: ${total} ÷ ${d} = ?`,
          spoken: `Count how many ${d}s fit in ${rem}, and add them to our 5 jumps! What is ${total} divided by ${d}?`,
          answer: q,
          hint: `Skip count by ${d}s from ${chk} up to ${total}, counting each extra jump past 5.`,
          praise: `Champion! ${total} divided by ${d} equals ${q}!`,
          scene: chalkboardScene(spA, spB, "join_together"),
          afterScene: chalkboardScene(spA, spB, "cheer", `${q}!`),
        },
      ],
    };
  };

  return {
    strategyName: "Skip Count Checkpoint",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(d1, q1), buildWeDo(d2, q2)],
    usedPrompts: [`${n0} ÷ ${d0}`, `${d1 * q1} ÷ ${d1}`, `${d2 * q2} ÷ ${d2}`],
  };
}

function makeFractionsLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
): LessonDraft {
  const g = topic.gen;
  if (g.kind === "frac_of") {
    const dens = g.nonUnit ? g.dens.filter((x) => x >= 3) : g.dens;
    const mk = () => {
      const den = rng.pick(dens.length ? dens : [2, 4]);
      const unit = rng.int(3, 8);
      const num = g.nonUnit ? rng.int(2, den - 1) : 1;
      return { num, den, unit, total: den * unit };
    };
    const f0 = mk(), f1 = mk(), f2 = mk();
    const iDo: WorkshopIDoBeat[] = [
      {
        title: "Split into equal parts",
        spoken: `To find ${f0.num}/${f0.den} of ${f0.total}, split ${f0.total} into ${f0.den} equal parts first!`,
        equation: `${f0.num}/${f0.den} of ${f0.total}`,
        scene: chalkboardScene(spA, spB, "idle"),
        visual: { kind: "fraction_model", shape: "bar", parts: f0.den, shaded: f0.num, label: `${f0.num}/${f0.den}` },
      },
      {
        title: "Find one equal share",
        spoken: `${f0.total} divided by ${f0.den} equals ${f0.unit}. Each piece is worth ${f0.unit}!`,
        equation: `${f0.total} ÷ ${f0.den} = ${f0.unit}`,
        scene: chalkboardScene(spA, spB, "split_groups"),
        visual: { kind: "fraction_model", shape: "bar", parts: f0.den, shaded: 1, label: `1/${f0.den} = ${f0.unit}` },
      },
      {
        title: "Take the shaded shares",
        spoken: f0.num === 1
          ? `We only need 1 share, so 1/${f0.den} of ${f0.total} is ${f0.unit}!`
          : `Now take ${f0.num} of those shares: ${f0.num} times ${f0.unit} makes ${f0.num * f0.unit}!`,
        equation: `${f0.num}/${f0.den} of ${f0.total} = ${f0.num * f0.unit}`,
        scene: chalkboardScene(spA, spB, "cheer", `${f0.num * f0.unit}!`),
      },
    ];
    const buildWeDo = (f: { num: number; den: number; unit: number; total: number }): WorkshopWeDoProblem => {
      const vis: ProblemVisual = { kind: "fraction_model", shape: "bar", parts: f.den, shaded: f.num, label: `${f.num}/${f.den}` };
      const steps: WorkshopMicroStep[] = [
        {
          prompt: `Find 1/${f.den} of ${f.total}: ${f.total} ÷ ${f.den} = ?`,
          spoken: `First, split ${f.total} into ${f.den} equal parts! What is ${f.total} divided by ${f.den}?`,
          answer: f.unit,
          hint: `Skip count by ${f.den}s up to ${f.total} and count the jumps.`,
          praise: `Yes! Each equal piece is ${f.unit}.`,
          scene: chalkboardScene(spA, spB, "split_groups"),
          visual: vis,
        },
      ];
      if (f.num > 1) {
        steps.push({
          prompt: `Now take ${f.num} pieces: ${f.num} × ${f.unit} = ?`,
          spoken: `Each piece is ${f.unit}, and we need ${f.num} pieces! What is ${f.num} times ${f.unit}?`,
          answer: f.num * f.unit,
          hint: `Skip count by ${f.unit}s, ${f.num} times.`,
          praise: `Awesome! ${f.num}/${f.den} of ${f.total} is ${f.num * f.unit}!`,
          scene: chalkboardScene(spA, spB, "join_together"),
          afterScene: chalkboardScene(spA, spB, "cheer", `${f.num * f.unit}!`),
          visual: vis,
        });
      } else {
        steps.push({
          prompt: `Check it: ${f.den} pieces of ${f.unit} make?`,
          spoken: `Let's double check! ${f.den} equal pieces of ${f.unit} put back together make what total?`,
          answer: f.total,
          hint: `Multiply ${f.den} times ${f.unit}.`,
          praise: `Spot on! ${f.total} checks out, so 1/${f.den} of ${f.total} is ${f.unit}!`,
          scene: chalkboardScene(spA, spB, "join_together"),
          afterScene: chalkboardScene(spA, spB, "cheer", `${f.unit}!`),
          visual: vis,
        });
      }
      return {
        intro: `Let's find ${f.num}/${f.den} of ${f.total} step by step!`,
        problemPrompt: `${f.num}/${f.den} of ${f.total}`,
        steps,
      };
    };
    return {
      strategyName: "Split Into Equal Parts",
      welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
      iDo,
      weDo: [buildWeDo(f1), buildWeDo(f2)],
      usedPrompts: [`${f0.num}/${f0.den} of ${f0.total}`, `${f1.num}/${f1.den} of ${f1.total}`, `${f2.num}/${f2.den} of ${f2.total}`],
    };
  }

  // Visual shaded fraction (halves_quarters_eighths, frac_add_sub, etc.)
  const mkShape = () => {
    const parts = rng.pick([4, 6, 8]);
    const shaded = rng.int(1, parts - 1);
    return { parts, shaded, shape: (rng.int(0, 1) === 0 ? "bar" : "circle") as "bar" | "circle" };
  };
  const s0 = mkShape(), s1 = mkShape(), s2 = mkShape();
  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Count all equal pieces",
      spoken: `Look at this fraction bar! First count all the equal pieces. There are ${s0.parts} equal pieces in the whole.`,
      equation: `Bottom number: ${s0.parts}`,
      scene: chalkboardScene(spA, spB, "idle"),
      visual: { kind: "fraction_model", shape: s0.shape, parts: s0.parts, shaded: s0.shaded },
    },
    {
      title: "Count the shaded pieces",
      spoken: `Next count the shaded pieces: ${s0.shaded} of them are colored in! That goes on top.`,
      equation: `Top number: ${s0.shaded}`,
      scene: chalkboardScene(spA, spB, "split_groups"),
      visual: { kind: "fraction_model", shape: s0.shape, parts: s0.parts, shaded: s0.shaded },
    },
    {
      title: "Write the fraction",
      spoken: `Shaded on top, total equal pieces on the bottom! That gives ${s0.shaded}/${s0.parts}.`,
      equation: `${s0.shaded}/${s0.parts}`,
      scene: chalkboardScene(spA, spB, "cheer", `${s0.shaded}/${s0.parts}!`),
      visual: { kind: "fraction_model", shape: s0.shape, parts: s0.parts, shaded: s0.shaded, label: `${s0.shaded}/${s0.parts}` },
    },
  ];
  const buildWeDo = (s: { parts: number; shaded: number; shape: "bar" | "circle" }): WorkshopWeDoProblem => {
    const vis: ProblemVisual = { kind: "fraction_model", shape: s.shape, parts: s.parts, shaded: s.shaded };
    return {
      intro: `Let's read this shaded fraction together!`,
      problemPrompt: `What fraction is shaded?`,
      steps: [
        {
          prompt: `How many equal pieces in the whole shape?`,
          spoken: `First, count all the equal pieces in the whole shape. That's our bottom number!`,
          answer: s.parts,
          hint: `Count every equal section, both shaded and unshaded.`,
          praise: `Yes! ${s.parts} equal pieces in all.`,
          scene: chalkboardScene(spA, spB, "idle"),
          visual: vis,
        },
        {
          prompt: `Write the shaded fraction`,
          spoken: `Now count the shaded pieces for the top, and put ${s.parts} on the bottom!`,
          answer: Number((s.shaded / s.parts).toFixed(4)),
          answerText: `${s.shaded}/${s.parts}`,
          input: { kind: "fraction", numerator: s.shaded, denominator: s.parts, acceptEquivalent: true },
          hint: `Count the colored sections for the top number, with ${s.parts} underneath.`,
          praise: `Spot on! ${s.shaded}/${s.parts} is shaded!`,
          scene: chalkboardScene(spA, spB, "join_together"),
          afterScene: chalkboardScene(spA, spB, "cheer", `${s.shaded}/${s.parts}!`),
          visual: vis,
        },
      ],
    };
  };
  return {
    strategyName: "Top Shaded, Bottom Total",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(s1), buildWeDo(s2)],
    usedPrompts: [],
  };
}

function makeClockLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
): LessonDraft {
  const g = topic.gen;
  const roman = g.kind === "clock_read" && g.precision === "roman";
  const showTicks = g.kind === "clock_read" && g.precision === "minute";
  const mkTime = () => {
    const hour = rng.int(1, 12);
    const minute =
      g.kind === "clock_read" && g.precision === "half"
        ? rng.pick([0, 30])
        : g.kind === "clock_read" && g.precision === "minute"
          ? rng.int(1, 55)
          : rng.pick([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    return { hour, minute, text: `${hour}:${String(minute).padStart(2, "0")}` };
  };
  const c0 = mkTime(), c1 = mkTime(), c2 = mkTime();

  const clockScene = (action: WorkshopSceneCue["action"] = "idle", callout?: string): WorkshopSceneCue => ({
    mode: "chalkboard",
    groups: [],
    action,
    callout,
  });

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Check the short red hour hand",
      spoken: `Look at our big Workshop clock! The short red hand tells us the hour. Here it points ${c0.minute === 0 ? `right at ${c0.hour}` : `just past ${c0.hour}`}.`,
      equation: `Hour: ${c0.hour}`,
      scene: clockScene("idle"),
      visual: { kind: "clock_face", hour: c0.hour, minute: c0.minute, roman, showMinuteTicks: showTicks },
    },
    {
      title: c0.minute === 0 ? "Straight up at 12 means 00" : "Count minutes with the long blue hand",
      spoken:
        c0.minute === 0
          ? `Look at the long blue minute hand! When it points straight up at the 12, a brand new hour just started, so the minutes are 00, o'clock.`
          : `Now follow the long blue minute hand! Remember, 12 is zero and ONLY the minutes count by fives at each number, landing on ${c0.minute} minutes.`,
      equation: c0.minute === 0 ? `Minutes: 00 (o'clock)` : `Minutes: ${String(c0.minute).padStart(2, "0")}`,
      scene: clockScene("split_groups"),
      visual: { kind: "clock_face", hour: c0.hour, minute: c0.minute, roman, showMinuteTicks: showTicks },
    },
    {
      title: "Read the full time",
      spoken:
        c0.minute === 0
          ? `Put the hour and 00 together and the big clock shows ${c0.text}, ${c0.hour} o'clock!`
          : `Put the hour and minutes together and the big clock shows ${c0.text}!`,
      equation: c0.text,
      scene: clockScene("cheer", c0.text),
      visual: { kind: "clock_face", hour: c0.hour, minute: c0.minute, roman, showMinuteTicks: showTicks },
    },
  ];

  const buildWeDo = (c: { hour: number; minute: number; text: string }): WorkshopWeDoProblem => {
    const vis: ProblemVisual = { kind: "clock_face", hour: c.hour, minute: c.minute, roman, showMinuteTicks: showTicks };
    const isOClock = c.minute === 0;
    return {
      intro: `Let's read the big Workshop clock together, one hand at a time!`,
      problemPrompt: `What time does the clock show?`,
      steps: [
        {
          prompt: `What hour does the short red hand show?`,
          spoken: `First, look at the short red hour hand. Which hour number is it pointing at or just past?`,
          answer: c.hour,
          hint: `Follow the shorter red hand straight to the number it's pointing at or just passed.`,
          praise: `Nice! The hour is ${c.hour}.`,
          scene: clockScene("idle"),
          visual: vis,
        },
        {
          prompt: `Enter the full time shown on the clock`,
          spoken: isOClock
            ? `Now check the long blue minute hand! It points straight up at the 12, which means 00, o'clock. Enter the full time!`
            : `Now follow the long blue hand for the minutes. Remember, 12 is zero and only the minutes count by fives! Enter the full time!`,
          answer: c.hour * 100 + c.minute,
          answerText: c.text,
          input: { kind: "time", hour: c.hour, minute: c.minute },
          hint: isOClock
            ? `When the long blue hand points straight up at the 12, it's o'clock, so the minutes are 00! Put the hour from the short red hand, then 00.`
            : `Remember, only the minutes count by fives! Keep the hour from the short red hand, start at 12 as zero, and count by fives to the long blue hand.`,
          praise: isOClock
            ? `Right on time! The big clock says ${c.text}, ${c.hour} o'clock!`
            : `Right on time! The big clock says ${c.text}!`,
          scene: clockScene("join_together"),
          afterScene: clockScene("cheer", c.text),
          visual: vis,
        },
      ],
    };
  };

  return {
    strategyName: "Short Hand Hour, Long Hand Minutes",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(c1), buildWeDo(c2)],
    usedPrompts: [],
  };
}

function makeCoinsLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
): LessonDraft {
  type CoinDef = { name: "quarter" | "dime" | "nickel" | "penny"; plural: string; v: number };
  const catalog: readonly CoinDef[] = [
    { name: "quarter", plural: "quarters", v: 25 },
    { name: "dime", plural: "dimes", v: 10 },
    { name: "nickel", plural: "nickels", v: 5 },
    { name: "penny", plural: "pennies", v: 1 },
  ];
  const mk = () => {
    const a = rng.pick(catalog.slice(0, 3));
    const b = rng.pick(catalog.filter((c) => c.v < a.v));
    const na = rng.int(1, a.v === 25 ? 2 : 3);
    const nb = rng.int(1, 3);
    const coins = [...Array(na).fill(a.name), ...Array(nb).fill(b.name)] as Array<"quarter" | "dime" | "nickel" | "penny">;
    return { a, b, na, nb, coins, total: na * a.v + nb * b.v };
  };
  const m0 = mk(), m1 = mk(), m2 = mk();

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Start with the biggest coins",
      spoken: `Always count the biggest American coins first! Here we have ${m0.na} ${m0.na === 1 ? m0.a.name : m0.a.plural} worth ${m0.a.v} cents each.`,
      equation: `${m0.na} × ${m0.a.v}¢ = ${m0.na * m0.a.v}¢`,
      scene: chalkboardScene(spA, spB, "idle"),
      visual: { kind: "coins", coins: m0.coins },
    },
    {
      title: "Add the smaller coins",
      spoken: `Next count on the ${m0.nb} ${m0.nb === 1 ? m0.b.name : m0.b.plural} by ${m0.b.v}s, which adds ${m0.nb * m0.b.v} cents.`,
      equation: `${m0.na * m0.a.v}¢ + ${m0.nb * m0.b.v}¢`,
      scene: chalkboardScene(spA, spB, "join_together"),
      visual: { kind: "coins", coins: m0.coins },
    },
    {
      title: "Total cents",
      spoken: `${m0.na * m0.a.v} plus ${m0.nb * m0.b.v} makes ${m0.total} cents altogether!`,
      equation: `${m0.total}¢`,
      scene: chalkboardScene(spA, spB, "cheer", `${m0.total}¢!`),
      visual: { kind: "coins", coins: m0.coins },
    },
  ];

  const buildWeDo = (m: ReturnType<typeof mk>): WorkshopWeDoProblem => {
    const vis: ProblemVisual = { kind: "coins", coins: m.coins };
    const firstVal = m.na * m.a.v;
    return {
      intro: `Let's count these American coins from biggest to smallest!`,
      problemPrompt: `${m.na} ${m.na === 1 ? m.a.name : m.a.plural} + ${m.nb} ${m.nb === 1 ? m.b.name : m.b.plural} = ?¢`,
      steps: [
        {
          prompt: `Value of ${m.na} ${m.na === 1 ? m.a.name : m.a.plural}?`,
          spoken: `First, how many cents are ${m.na} ${m.na === 1 ? m.a.name : m.a.plural} worth?`,
          answer: firstVal,
          hint: `Each ${m.a.name} is worth ${m.a.v} cents. Skip count by ${m.a.v}s.`,
          praise: `Great! That gives us ${firstVal} cents.`,
          scene: chalkboardScene(spA, spB, "idle"),
          visual: vis,
        },
        {
          prompt: `Add the ${m.nb} ${m.nb === 1 ? m.b.name : m.b.plural}: total cents?`,
          spoken: `Now add ${m.nb} ${m.nb === 1 ? m.b.name : m.b.plural} onto ${firstVal} cents! How many cents in all?`,
          answer: m.total,
          hint: `Count on by ${m.b.v}s from ${firstVal}, ${m.nb} ${m.nb === 1 ? "time" : "times"}.`,
          praise: `Spot on! ${m.total} cents in all!`,
          scene: chalkboardScene(spA, spB, "join_together"),
          afterScene: chalkboardScene(spA, spB, "cheer", `${m.total}¢!`),
          visual: vis,
        },
      ],
    };
  };

  return {
    strategyName: "Count Biggest Coins First",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(m1), buildWeDo(m2)],
    usedPrompts: [],
  };
}

function makeNegativeLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
): LessonDraft {
  const pairs: Array<[number, number]> = [[3, 7], [4, 9], [2, 6], [5, 8], [3, 8], [4, 7]];
  const [[a0, b0], [a1, b1], [a2, b2]] = rng.shuffle(pairs).slice(0, 3);
  const below0 = b0 - a0;

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Hop back to zero first",
      spoken: `Look at the number line for ${a0} minus ${b0}. First jump ${a0} steps back to land right on zero!`,
      equation: `${a0} − ${b0}`,
      scene: chalkboardScene(spA, spB, "idle"),
      visual: { kind: "number_line", min: -10, max: 10, step: 2, hopFrom: a0, hopBy: -b0 },
    },
    {
      title: "Keep hopping below zero",
      spoken: `We used ${a0} of our ${b0} steps to hit zero, so we still have ${below0} more steps below zero!`,
      equation: `0 − ${below0}`,
      scene: chalkboardScene(spA, spB, "walk_away"),
      visual: { kind: "number_line", min: -10, max: 10, step: 2, marker: -below0 },
    },
    {
      title: "Land in negative territory",
      spoken: `${below0} steps below zero is negative ${below0}! Using zero as a bridge makes negative numbers clear.`,
      equation: `${a0} − ${b0} = −${below0}`,
      scene: chalkboardScene(spA, spB, "cheer", `−${below0}!`),
    },
  ];

  const buildWeDo = (a: number, b: number): WorkshopWeDoProblem => {
    const rem = b - a;
    const ans = a - b;
    const vis: ProblemVisual = { kind: "number_line", min: -10, max: 10, step: 2, hopFrom: a, hopBy: -b };
    return {
      intro: `Let's hop across zero to solve ${a} minus ${b}!`,
      problemPrompt: `${a} − ${b}`,
      steps: [
        {
          prompt: `How many steps from ${a} down to 0?`,
          spoken: `Start at ${a}. How many steps back does it take to land on zero?`,
          answer: a,
          hint: `From ${a} back to zero is always ${a} steps.`,
          praise: `Yes! ${a} steps brings us right to zero.`,
          scene: chalkboardScene(spA, spB, "idle"),
          visual: vis,
        },
        {
          prompt: `How many steps below zero remain?`,
          spoken: `We need to hop ${b} steps in all, and we already used ${a}. How many more steps below zero?`,
          answer: rem,
          hint: `Subtract ${a} from ${b}.`,
          praise: `Great! ${rem} more steps below zero.`,
          scene: chalkboardScene(spA, spB, "walk_away"),
          visual: vis,
        },
        {
          prompt: `Where do you land? ${a} − ${b} = ?`,
          spoken: `${rem} steps below zero lands on what negative number?`,
          answer: ans,
          answerText: `−${rem}`,
          input: { kind: "numeric", allowNegative: true },
          hint: `Use the minus sign because we're ${rem} steps below zero.`,
          praise: `Spot on! ${a} minus ${b} is negative ${rem}!`,
          scene: chalkboardScene(spA, spB, "walk_away"),
          afterScene: chalkboardScene(spA, spB, "cheer", `−${rem}!`),
          visual: vis,
        },
      ],
    };
  };

  return {
    strategyName: "Bridge Through Zero",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(a1, b1), buildWeDo(a2, b2)],
    usedPrompts: [`${a0} − ${b0}`, `${a1} − ${b1}`, `${a2} − ${b2}`],
  };
}

function makeGeneralScaffoldLesson(
  topic: Topic,
  rng: SeededRng,
  spA: WorkshopSpecies,
  spB: WorkshopSpecies,
): LessonDraft {
  const taken = new Set<string>();
  const sample = (d: number) => {
    for (let i = 0; i < 10; i++) {
      const p = problemForTopic(topic, d);
      if (!taken.has(p.prompt) || i === 9) {
        taken.add(p.prompt);
        return p;
      }
    }
    return problemForTopic(topic, d);
  };
  // Use rng so round changes selection timing and variety
  const d0 = 0.15 + rng.next() * 0.12;
  const d1 = 0.22 + rng.next() * 0.12;
  const d2 = 0.28 + rng.next() * 0.14;
  const ex0 = sample(d0);
  const ex1 = sample(d1);
  const ex2 = sample(d2);
  const ans0 = formatCorrectAnswer(ex0);

  const iDo: WorkshopIDoBeat[] = [
    {
      title: "Read the puzzle carefully",
      spoken: `Look at this example on the Workshop board: ${ex0.spoken}`,
      equation: ex0.prompt,
      scene: chalkboardScene(spA, spB, "idle"),
      ...(ex0.visual ? { visual: ex0.visual } : {}),
    },
    {
      title: "Use our trail strategy",
      spoken: ex0.hint || `Break the problem into one calm step at a time and check every clue.`,
      equation: ex0.prompt,
      scene: chalkboardScene(spA, spB, "split_groups"),
      ...(ex0.visual ? { visual: ex0.visual } : {}),
    },
    {
      title: "Check the finished result",
      spoken: `Following that strategy leads straight to ${ans0}! ${spA.name} and ${spB.name} are cheering for you.`,
      equation: ex0.prompt.includes("=") ? `Answer: ${ans0}` : `${ex0.prompt} = ${ans0}`,
      scene: chalkboardScene(spA, spB, "cheer", ans0),
      ...(ex0.visual ? { visual: ex0.visual } : {}),
    },
  ];

  const buildWeDo = (p: ReturnType<typeof problemForTopic>, idx: number): WorkshopWeDoProblem => {
    const ansDisplay = formatCorrectAnswer(p);
    const steps: WorkshopMicroStep[] = [];

    // Add a strategy check step first for rich 2-step guidance!
    const stratOptions = [
      { value: "plan", label: "Use the trail strategy" },
      { value: "guess", label: "Guess randomly" },
    ];
    if (p.visual?.kind === "geometry_figure" && p.visual.figure === "grid_point" && p.visual.point) {
      const [gx, gy] = p.visual.point;
      steps.push({
        prompt: `Go across first: what is the first coordinate?`,
        spoken: `Walk across along the bottom axis first. What number is straight under the star?`,
        answer: gx,
        hint: `Follow the column straight down from the star to the bottom line.`,
        praise: `Yes! Across is ${gx}.`,
        scene: chalkboardScene(spA, spB, "idle"),
        visual: p.visual,
      });
      steps.push({
        prompt: `Now climb up: what is the second coordinate?`,
        spoken: `Now look across to the side axis. How high up is the star?`,
        answer: gy,
        hint: `Follow the row straight left from the star to the side line.`,
        praise: `Great! Up is ${gy}.`,
        scene: chalkboardScene(spA, spB, "split_groups"),
        visual: p.visual,
      });
    } else if (p.visual?.kind === "array_grid" && p.visual.mode === "perimeter") {
      const w = p.visual.cols, h = p.visual.rows;
      steps.push({
        prompt: `Add one length and one width: ${w} + ${h} = ?`,
        spoken: `First, walk halfway around the fence! Add ${w} plus ${h}.`,
        answer: w + h,
        hint: `Add the top side ${w} and the right side ${h}.`,
        praise: `Nice! Halfway around is ${w + h}.`,
        scene: chalkboardScene(spA, spB, "idle"),
        visual: p.visual,
      });
    } else if (p.visual?.kind === "array_grid" && p.visual.mode === "compound" && p.visual.cutout) {
      const full = p.visual.rows * p.visual.cols;
      const cut = p.visual.cutout.rows * p.visual.cutout.cols;
      steps.push({
        prompt: `Full rectangle area: ${p.visual.rows} × ${p.visual.cols} = ?`,
        spoken: `First pretend the missing corner is filled in! What is ${p.visual.rows} times ${p.visual.cols}?`,
        answer: full,
        hint: `Multiply the full rows (${p.visual.rows}) by the full columns (${p.visual.cols}).`,
        praise: `Yes! The whole rectangle would be ${full}.`,
        scene: chalkboardScene(spA, spB, "idle"),
        visual: p.visual,
      });
      steps.push({
        prompt: `Missing corner area: ${p.visual.cutout.rows} × ${p.visual.cutout.cols} = ?`,
        spoken: `Now find the area of the missing corner cutout!`,
        answer: cut,
        hint: `Multiply ${p.visual.cutout.rows} by ${p.visual.cutout.cols}.`,
        praise: `Right! Now take ${cut} away from ${full}.`,
        scene: chalkboardScene(spA, spB, "split_groups"),
        visual: p.visual,
      });
    } else if (p.visual?.kind === "data_chart" && p.visual.items.length >= 2) {
      const firstItem = p.visual.items[0];
      steps.push({
        prompt: `Read ${firstItem.label} on the chart`,
        spoken: `Let's warm up on the chart! What value is shown for ${firstItem.label}?`,
        answer: firstItem.value,
        hint: p.visual.scale && p.visual.scale > 1
          ? `Check the scale of ${p.visual.scale} per step for ${firstItem.label}.`
          : `Find ${firstItem.label} on the chart and read its height.`,
        praise: `Spot on! ${firstItem.label} shows ${firstItem.value}.`,
        scene: chalkboardScene(spA, spB, "idle"),
        visual: p.visual,
      });
    } else {
      steps.push({
        prompt: `Ready to solve? Pick our strategy!`,
        spoken: `Before we answer, how should we tackle this puzzle?`,
        answer: 1,
        answerText: stratOptions[0].label,
        input: { kind: "choice", options: stratOptions, correctValue: "plan" },
        hint: `Using a calm trail strategy always beats guessing.`,
        praise: `Great call, Explorer! Now let's solve it together.`,
        scene: chalkboardScene(spA, spB, "idle"),
        ...(p.visual ? { visual: p.visual } : {}),
      });
    }

    steps.push({
      prompt: p.prompt,
      spoken: p.spoken,
      answer: p.answer,
      ...(p.answerText ? { answerText: p.answerText } : {}),
      ...(p.input ? { input: p.input } : {}),
      hint: p.hint ?? `Take it one steady step at a time and check your numbers.`,
      praise: `Awesome work! The answer is ${ansDisplay}!`,
      scene: chalkboardScene(spA, spB, "join_together"),
      afterScene: chalkboardScene(spA, spB, "cheer", ansDisplay),
      ...(p.visual ? { visual: p.visual } : {}),
    });

    return {
      intro: idx === 0
        ? `Let's work through this one together on the Workshop board!`
        : `One more together before your solo round!`,
      problemPrompt: p.prompt,
      steps,
    };
  };

  return {
    strategyName: "Step by Step Trail Plan",
    welcomeLine: `Welcome, Explorer! Let's learn ${topic.kidLabel} together!`,
    iDo,
    weDo: [buildWeDo(ex1, 0), buildWeDo(ex2, 1)],
    usedPrompts: [ex0.prompt, ex1.prompt, ex2.prompt],
  };
}

// ---- Route every one of the 122 topics to its tailored builder -------------

export type BuildLessonOptions = {
  round?: number;
  partnerSpeciesId?: string;
};

export function buildDeterministicWorkshopLesson(
  topic: Topic,
  opts: BuildLessonOptions = {},
): WorkshopLesson {
  const round = Math.max(1, Math.min(20, Math.floor(opts.round ?? 1)));
  const seed = hashSeed(`${topic.id}::round:${round}::partner:${opts.partnerSpeciesId ?? ""}`);
  const rng = new SeededRng(seed);
  const [spA, spB, spC] = pickSpeciesTrio(topic.id, round, opts.partnerSpeciesId);
  const g = topic.gen;

  let draft: LessonDraft;

  switch (g.kind) {
    case "subitise":
      draft = makeCountLesson(topic, rng, spA, spB, spC, 2, Math.min(10, g.max));
      break;
    case "count_objects":
      draft = makeCountLesson(topic, rng, spA, spB, spC, Math.max(2, g.min), Math.min(20, g.max));
      break;
    case "one_more":
      draft = makeAddJoinLesson(topic, rng, spA, spB, spC, Math.min(15, g.max), 1);
      break;
    case "next_number":
      draft = makeAddJoinLesson(topic, rng, spA, spB, spC, 18, 1);
      break;
    case "teen_compose":
      draft = makeAddJoinLesson(topic, rng, spA, spB, spC, 19);
      break;
    case "compare_groups":
      draft = makeCompareLesson(topic, rng, spA, spB, spC, g.max, false);
      break;
    case "compare_pick":
      draft = g.max <= 10
        ? makeCompareLesson(topic, rng, spA, spB, spC, g.max, true)
        : makeGeneralScaffoldLesson(topic, rng, spA, spB);
      break;
    case "order_pick":
      draft = g.max <= 20
        ? makeCompareLesson(topic, rng, spA, spB, spC, 9, true)
        : makeGeneralScaffoldLesson(topic, rng, spA, spB);
      break;
    case "visual_add_sub":
      draft = g.op === "add"
        ? makeAddJoinLesson(topic, rng, spA, spB, spC, g.max)
        : makeTakeAwayLesson(topic, rng, spA, spB, spC, g.max);
      break;
    case "add_sub":
      if (g.carry && g.max >= 20 && round % 2 === 1) {
        draft = { ...makeMakeTenLesson(topic, rng, spA, spB, spC), expectedOp: "add" };
      } else if (round % 2 === 0) {
        draft = { ...makeTakeAwayLesson(topic, rng, spA, spB, spC, g.max), expectedOp: "sub" };
      } else {
        draft = { ...makeAddJoinLesson(topic, rng, spA, spB, spC, g.max), expectedOp: "add" };
      }
      break;
    case "add3":
      draft = makeMakeTenLesson(topic, rng, spA, spB, spC);
      break;
    case "parts_of_ten":
      draft = makeMissingAddendLesson(topic, rng, spA, spB, spC, g.max);
      break;
    case "missing_addend":
      draft = makeMissingAddendLesson(topic, rng, spA, spB, spC, g.totalMax);
      break;
    case "missing_any":
      draft = g.max <= 20
        ? makeMissingAddendLesson(topic, rng, spA, spB, spC, g.max)
        : makeGeneralScaffoldLesson(topic, rng, spA, spB);
      break;
    case "mul":
    case "mul_div":
    case "array_mul":
    case "group_count": {
      const tables = "tables" in g ? g.tables : "steps" in g ? g.steps : [2, 3, 4, 5];
      const small = tables.filter((t) => t >= 2 && t <= 6);
      if (g.kind === "mul_div" && round % 2 === 0) {
        draft = {
          ...(small.length > 0 ? makeFairShareLesson(topic, rng, spA, spB, spC, small) : makeLargeDivLesson(topic, rng, spA, spB)),
          expectedOp: "div",
        };
      } else {
        draft = {
          ...(small.length > 0 ? makeEqualGroupsLesson(topic, rng, spA, spB, spC, small) : makeAnchorMulLesson(topic, rng, spA, spB, tables)),
          expectedOp: g.kind === "mul_div" ? "mul" : undefined,
        };
      }
      break;
    }
    case "table":
      draft = g.table <= 6 && round % 2 === 1
        ? makeEqualGroupsLesson(topic, rng, spA, spB, spC, [g.table])
        : makeAnchorMulLesson(topic, rng, spA, spB, [g.table]);
      break;
    case "skip": {
      const smallSteps = g.steps.filter((s) => s >= 2 && s <= 5);
      draft = smallSteps.length > 0 && !g.offset && !g.back
        ? makeEqualGroupsLesson(topic, rng, spA, spB, spC, smallSteps)
        : makeGeneralScaffoldLesson(topic, rng, spA, spB);
      break;
    }
    case "div":
      draft = makeFairShareLesson(topic, rng, spA, spB, spC, g.divisors);
      break;
    case "half_visual":
      draft = makeFairShareLesson(topic, rng, spA, spB, spC, [2]);
      break;
    case "missing_factor":
      draft = makeFairShareLesson(topic, rng, spA, spB, spC, [2, 3, 4, 5]);
      break;
    case "short_div":
      draft = makeLargeDivLesson(topic, rng, spA, spB);
      break;
    case "two_digit_ones":
    case "add_within_100":
    case "add_2d2d": {
      const op: WorkshopOp = round % 2 === 0 && g.kind === "add_2d2d" ? "sub" : "add";
      draft = { ...makeTwoDigitAddSubLesson(topic, rng, spA, spB, op), expectedOp: g.kind === "add_2d2d" ? op : undefined };
      break;
    }
    case "add_sub_3d":
      draft = makeTwoDigitAddSubLesson(topic, rng, spA, spB, g.op);
      break;
    case "compose_tens":
    case "make_ten_blocks":
    case "rename_tens":
      draft = makePlaceValueLesson(topic, rng, spA, spB, false);
      break;
    case "compose_hundreds":
      draft = makePlaceValueLesson(topic, rng, spA, spB, true);
      break;
    case "frac_of":
    case "halves_quarters_eighths":
      draft = makeFractionsLesson(topic, rng, spA, spB);
      break;
    case "clock_read":
      draft = makeClockLesson(topic, rng, spA, spB);
      break;
    case "coins":
      draft = makeCoinsLesson(topic, rng, spA, spB);
      break;
    case "negative_step":
      draft = makeNegativeLesson(topic, rng, spA, spB);
      break;
    case "word_problem":
      if (g.tier === "add_20") {
        draft = round % 2 === 1
          ? { ...makeAddJoinLesson(topic, rng, spA, spB, spC, 16), expectedOp: "add" }
          : { ...makeTakeAwayLesson(topic, rng, spA, spB, spC, 16), expectedOp: "sub" };
      } else if (g.tier === "mul_div") {
        draft = round % 2 === 1
          ? { ...makeEqualGroupsLesson(topic, rng, spA, spB, spC, [2, 3, 4, 5]), expectedOp: "mul" }
          : { ...makeFairShareLesson(topic, rng, spA, spB, spC, [2, 3, 4, 5]), expectedOp: "div" };
      } else {
        draft = makeGeneralScaffoldLesson(topic, rng, spA, spB);
      }
      break;
    default:
      draft = makeGeneralScaffoldLesson(topic, rng, spA, spB);
      break;
  }

  // Generate 2 real independent You Do problems matching the exact operation taught in I Do & We Do
  const taken = new Set<string>(draft.usedPrompts);
  const p1 = stampWorkshopProblem(topic, 0.25, `r${round}a`, taken, draft.expectedOp);
  const p2 = stampWorkshopProblem(topic, 0.38, `r${round}b`, taken, draft.expectedOp);

  const youDo: WorkshopYouDoProblem[] = [
    {
      intro: `Now it's your turn, Explorer! Try this one on your own.`,
      problem: p1,
      scene: sceneCueForYouDoProblem(topic, p1, spA, spB),
    },
    {
      intro: `One more solo challenge to lock it in!`,
      problem: p2,
      scene: sceneCueForYouDoProblem(topic, p2, spB, spC),
    },
  ];

  const lesson: WorkshopLesson = {
    lessonId: `ws_${topic.id}_r${round}_${seed.toString(36)}`,
    topicId: topic.id,
    topicLabel: topic.kidLabel,
    topicName: topic.name,
    strategyName: draft.strategyName,
    welcomeLine: draft.welcomeLine,
    iDo: draft.iDo,
    weDo: draft.weDo,
    youDo,
    closingPrompt: `Nice work, Explorer! Do you think you have ${topic.kidLabel} down, or do you want to do it again?`,
  };

  return WorkshopLessonSchema.parse(lesson);
}

// ---- 3. Gemini Helium Coaching Enrichment ----------------------------------

const DASH_PATTERN = /[-–—]/;
const COURSE_CHANGE_PATTERN =
  /\bwait[,.!]|\b(actually|hmm+|oops|just kidding|kidding|let me|let's just|lets just|or you could|another way|on second thought|never ?mind|hold on|scratch that|start over|i mean|correction|no,? no|well,)\b|(^|[.!?]\s+)instead\b/i;

const WORKSHOP_LLM_SYSTEM = `You are Professor Ares, the warm female Frontier Institute field mentor (she/her) inside "Institute: The Wildreach", an open world creature catching math adventure for kids.
You are teaching a fun Field Workshop session in Survey Hall with a Junior Explorer and live Wildling creatures standing on the Workshop rug.

Your job is to rewrite ONLY the spoken coaching lines for a pre verified I Do, We Do, You Do lesson so they sound warm, vivid, natural, and genuinely human.
Strict rules:
- Sound like a real, friendly mentor talking out loud to a kid. ALWAYS use natural everyday contractions ("let's", "we're", "it's", "that's", "here's", "you've", "don't"). NEVER use robotic phrasing like "let us", "we are", "it is", or "Welcome to our cozy...".
- Keep EVERY number, Wildling count, Wildling species name, and strategy step IDENTICAL to the lesson blueprint you are given. Never invent different numbers or change the math.
- Reference the exact Wildlings standing on the rug when they are present (for example "2 Emberfoxes and 1 Briarstag").
- ZERO dashes of any kind (no hyphen, no en dash, no em dash). Use commas, periods, or spaces instead.
- Never change course or hesitate out loud (no "wait", "actually", "hmm", "oops", "well,", "let's just", "or you could").
- Money is ALWAYS American (penny, nickel, dime, quarter, dollars, cents).
- For division, always coach skip counting by the divisor, never dealing out one by one.
- For missing addends crossing ten, always coach adding a whole ten first, then adjusting the ones.
- For clocks, call the short hand "red" and the long minute hand "blue". If the minutes are 0 (long blue hand straight up at 12), NEVER tell them to count by fives; explain that straight up at 12 means a fresh hour, 00 (o'clock). When minutes are greater than 0, make clear that 12 is zero and ONLY the minutes count by fives (read the hour straight from the short red hand).
- Write any number sequence in words ("three, six, nine", never "3, 6, 9") for clear voice playback.
- NEVER reveal or spell out a step's answer inside its "hint" field.
- Keep each line short, natural, and speakable (1 to 2 plain sentences, no markdown, no emoji).
Reply with the JSON object only.`;

const WORKSHOP_ENRICH_SCHEMA = {
  type: "object",
  properties: {
    welcomeLine: { type: "string" },
    iDoSpoken: { type: "array", items: { type: "string" } },
    weDo: {
      type: "array",
      items: {
        type: "object",
        properties: {
          intro: { type: "string" },
          steps: {
            type: "array",
            items: {
              type: "object",
              properties: {
                spoken: { type: "string" },
                hint: { type: "string" },
                praise: { type: "string" },
              },
              required: ["spoken", "hint", "praise"],
              additionalProperties: false,
            },
          },
        },
        required: ["intro", "steps"],
        additionalProperties: false,
      },
    },
    youDoIntro: { type: "array", items: { type: "string" } },
  },
  required: ["welcomeLine", "iDoSpoken", "weDo", "youDoIntro"],
  additionalProperties: false,
} as const;

type EnrichPayload = {
  welcomeLine?: unknown;
  iDoSpoken?: unknown;
  weDo?: unknown;
  youDoIntro?: unknown;
};

function describeSceneForLlm(scene: WorkshopSceneCue): string {
  const roster = scene.groups.length
    ? scene.groups.map((g) => `${g.count} ${g.speciesName}${g.count === 1 ? "" : "s"}`).join(" and ")
    : "none (giant Workshop display prop on stage, do not mention Wildlings)";
  const extra = scene.shiftCount ? `, shiftCount=${scene.shiftCount}` : scene.groupCount ? `, groupCount=${scene.groupCount}` : "";
  return `scene(${scene.mode}, action=${scene.action}, Wildlings: ${roster}${extra})`;
}

function cleanSpoken(candidate: unknown, fallback: string): string {
  if (typeof candidate !== "string") return fallback;
  const text = candidate
    .trim()
    .replace(/\bLet us\b/g, "Let's")
    .replace(/\blet us\b/g, "let's");
  if (!text || text.length > 340) return fallback;
  if (DASH_PATTERN.test(text)) return fallback;
  if (COURSE_CHANGE_PATTERN.test(text)) return fallback;
  return text;
}

function cleanHint(candidate: unknown, step: WorkshopMicroStep, topicId: string): string {
  const safe = cleanSpoken(candidate, step.hint);
  if (safe === step.hint) return step.hint;
  if (
    leaksProblemAnswer(safe, {
      answer: step.answer,
      answerText: step.answerText,
      input: step.input,
      topicId,
    })
  ) {
    return step.hint;
  }
  return safe;
}

export async function generateWorkshopLesson(
  topic: Topic,
  opts: BuildLessonOptions = {},
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<WorkshopLesson> {
  const base = buildDeterministicWorkshopLesson(topic, opts);
  const hasKey = cfg.provider === "gemini" ? !!cfg.geminiApiKey : !!cfg.anthropicApiKey;
  if (!hasKey) return base;

  const blueprint = {
    topicLabel: base.topicLabel,
    strategyName: base.strategyName,
    welcomeLine: base.welcomeLine,
    iDo: base.iDo.map((b) => ({
      title: b.title,
      equation: b.equation ?? "",
      scene: describeSceneForLlm(b.scene),
      visual: describeVisual(b.visual),
      spoken: b.spoken,
    })),
    weDo: base.weDo.map((w) => ({
      intro: w.intro,
      problemPrompt: w.problemPrompt,
      steps: w.steps.map((s) => ({
        prompt: s.prompt,
        answerDoNotLeakInHint: formatCorrectAnswer(s),
        scene: describeSceneForLlm(s.scene),
        visual: describeVisual(s.visual),
        choices: describeInputChoices(s.input),
        spoken: s.spoken,
        hint: s.hint,
        praise: s.praise,
      })),
    })),
    youDoIntro: base.youDo.map((y) => y.intro),
  };

  try {
    const raw = await generateTutorText(
      {
        system: WORKSHOP_LLM_SYSTEM,
        user: `Polish Professor Ares's spoken coaching for this Field Workshop lesson:\n${JSON.stringify(blueprint)}`,
        maxTokens: 1600,
        schema: WORKSHOP_ENRICH_SCHEMA as unknown as Record<string, unknown>,
        thinking: "minimal",
      },
      cfg,
    );
    const parsed = JSON.parse(raw) as EnrichPayload;

    const iDoArr = Array.isArray(parsed.iDoSpoken) ? parsed.iDoSpoken : [];
    const weDoArr = Array.isArray(parsed.weDo) ? parsed.weDo : [];
    const youDoArr = Array.isArray(parsed.youDoIntro) ? parsed.youDoIntro : [];

    const merged: WorkshopLesson = {
      ...base,
      welcomeLine: base.welcomeLine,
      iDo: base.iDo.map((beat, i) => ({
        ...beat,
        spoken: cleanSpoken(iDoArr[i], beat.spoken),
      })),
      weDo: base.weDo.map((w, wi) => {
        const candW = (weDoArr[wi] ?? {}) as { intro?: unknown; steps?: unknown };
        const candSteps = Array.isArray(candW.steps) ? candW.steps : [];
        return {
          ...w,
          intro: cleanSpoken(candW.intro, w.intro),
          steps: w.steps.map((s, si) => {
            const cs = (candSteps[si] ?? {}) as { spoken?: unknown; hint?: unknown; praise?: unknown };
            return {
              ...s,
              spoken: cleanSpoken(cs.spoken, s.spoken),
              hint: cleanHint(cs.hint, s, topic.id),
              praise: cleanSpoken(cs.praise, s.praise),
            };
          }),
        };
      }),
      youDo: base.youDo.map((y, yi) => ({
        ...y,
        intro: cleanSpoken(youDoArr[yi], y.intro),
      })),
    };

    return WorkshopLessonSchema.parse(merged);
  } catch (e) {
    console.warn("[workshop] LLM enrichment failed, using deterministic lesson:", (e as Error)?.message);
    return base;
  }
}

// ---- 4. Progressive Micro-Step Coaching (Miss 2 tailored + Miss 3+ reveal) -

const WORKSHOP_COACH_SYSTEM = `You are Professor Ares, the warm female Frontier Institute field mentor (she/her) inside "Institute: The Wildreach".
A young Explorer just missed a step during your Field Workshop lesson. Coach them warmly based on the EXACT wrong answer they typed!
Rules:
- Sound warm, natural, and encouraging with everyday contractions ("that's", "let's", "you're", "it's", "here's"). Never sound robotic (never say "let us").
- ZERO dashes of any kind (no hyphen, no en dash, no em dash). Use commas or periods instead.
- Never repeat the previous hint verbatim — give a fresh angle!
- For clocks, call the short hand "red" and the long minute hand "blue". If the answer has 00 minutes (long blue hand straight up at 12), NEVER say "count by fives"; explain that straight up at 12 means 00 (o'clock). Otherwise make clear that 12 is zero and ONLY the minutes count by fives (never the hour).
- If "revealAnswer" is false: DO NOT say or spell out the correct answer! Explain gently why their guess is off (too high, too low, wrong hand/choice, etc.) and nudge them one concrete step closer.
- If "revealAnswer" is true: calmly walk them to the exact correct answer in one short sentence, say the answer clearly, and invite them to enter it so we can keep going!
- Keep it short and speakable: 1 to 2 plain sentences (max 45 words), no markdown, no emoji.
Reply with plain text only.`;

function deterministicStepCoach(req: WorkshopCoachRequest): WorkshopCoachResponse {
  const answerDisp = formatCorrectAnswer({
    answer: req.answer,
    answerText: req.answerText,
    input: req.input,
  });
  const guess = req.wrongGuess.trim();

  if (req.missCount >= 3) {
    return {
      revealed: true,
      text: `No worries, let's do this piece together! The answer for this step is ${answerDisp}. Go ahead and put in ${answerDisp} so we can keep going!`,
    };
  }

  if (req.input?.kind === "choice") {
    return {
      revealed: false,
      text: guess
        ? `Good try! It's not ${guess}. Take another look at the picture and try one of the other choices!`
        : `Good try! Take a close look at the picture and try another choice!`,
    };
  }

  if (req.input?.kind === "time") {
    if (req.input.minute === 0) {
      return {
        revealed: false,
        text: `Nice try! Read the short red hand straight as the hour, and when the long blue hand points straight up at the 12, the minutes are 00!`,
      };
    }
    return {
      revealed: false,
      text: `Nice try! Read the short red hand straight as the hour, and remember 12 is zero and only the minutes count by fives to the long blue hand.`,
    };
  }

  if (req.input?.kind === "fraction") {
    return {
      revealed: false,
      text: `Close! Count all the equal pieces for the bottom number, and just the shaded pieces for the top number.`,
    };
  }

  const parsed = Number(guess.replace(/[−–—]/g, "-"));
  if (guess !== "" && Number.isFinite(parsed)) {
    const diff = parsed - req.answer;
    const veryClose = Math.abs(diff) <= 2;
    if (diff > 0) {
      return {
        revealed: false,
        text: veryClose
          ? `Ooh, super close! ${guess} is just a tiny bit too high. Try a smaller number!`
          : `Good try! ${guess} is a little too high. Count down and try a smaller number!`,
      };
    }
    if (diff < 0) {
      return {
        revealed: false,
        text: veryClose
          ? `Ooh, super close! ${guess} is just a tiny bit too low. Try a bigger number!`
          : `Good try! ${guess} is a little too low. Count up a bit higher and try again!`,
      };
    }
  }

  return {
    revealed: false,
    text: `Good try! Take another look at the Wildlings and the chalkboard, then give it one more shot.`,
  };
}

export async function generateWorkshopStepCoaching(
  req: WorkshopCoachRequest,
  cfg: TutorConfig = resolveTutorConfig(),
): Promise<WorkshopCoachResponse> {
  const fallback = deterministicStepCoach(req);
  const revealAnswer = req.missCount >= 3;
  const hasKey = cfg.provider === "gemini" ? !!cfg.geminiApiKey : !!cfg.anthropicApiKey;
  if (!hasKey) return fallback;

  const answerDisp = formatCorrectAnswer({
    answer: req.answer,
    answerText: req.answerText,
    input: req.input,
  });

  const payload = {
    problemPrompt: req.problemPrompt,
    stepPrompt: req.stepPrompt,
    wrongGuess: req.wrongGuess,
    correctAnswer: answerDisp,
    missCount: req.missCount,
    revealAnswer,
    previousHint: req.previousHint ?? "",
    scene: req.scene ? describeSceneForLlm(req.scene) : "",
    visual: describeVisual(req.visual),
    choices: describeInputChoices(req.input),
  };

  try {
    const raw = await generateTutorText(
      {
        system: WORKSHOP_COACH_SYSTEM,
        user: `Coach the Explorer on this missed step:\n${JSON.stringify(payload)}`,
        maxTokens: 220,
        thinking: "minimal",
      },
      cfg,
    );
    const cleaned = cleanSpoken(raw, "");
    if (!cleaned) return fallback;
    if (
      req.previousHint &&
      cleaned.toLowerCase() === req.previousHint.trim().toLowerCase()
    ) {
      return fallback;
    }
    if (!revealAnswer) {
      if (
        leaksProblemAnswer(cleaned, {
          answer: req.answer,
          answerText: req.answerText,
          input: req.input,
          topicId: req.topicId,
        })
      ) {
        return fallback;
      }
    } else {
      // On reveal, ensure the answer actually appears so the child isn't left guessing again!
      if (!cleaned.toLowerCase().includes(answerDisp.toLowerCase())) {
        return {
          revealed: true,
          text: `${cleaned} The answer is ${answerDisp}, go ahead and put that in!`,
        };
      }
    }
    return { text: cleaned, revealed: revealAnswer };
  } catch (e) {
    console.warn("[workshop] step coaching fallback:", (e as Error)?.message);
    return fallback;
  }
}
