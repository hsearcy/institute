import { graphicsLabels, graphicsMode, type GraphicsMode } from "../Graphics";
import {
  BADGES,
  BADGE_ORDER,
  BIOMEDICAL_CURRICULUM_ID,
  BIOMEDICAL_SCIENCE_SUBGRAPHS,
  CLOAK_COLORS,
  DAILY_VILLAGER_QUESTS,
  DEFAULT_ADULT_MASTERY_RULES,
  DEFAULT_MATH_MASTERY_RULES,
  MATH_CURRICULUM_ID,
  dailyQuestClaimId,
  ELEMENT_LABELS,
  elementMultiplier,
  GRADE_BAND_META,
  MAX_PARTY_SIZE,
  MONSTER_SPECIES,
  MONSTER_SPECIES_IDS,
  PIPPA_SHOP_ITEMS,
  RECIPES,
  RECIPE_IDS,
  WINS_PER_BUNDLE,
  craftStock,
  type RecipeId,
  REGION_PODS,
  STARTER_SPECIES_IDS,
  TRAINERS,
  WILDREACH_QUESTS,
  WORLD_COLLECTIBLES,
  checkFreeTextLocal,
  checkProblemAnswer,
  formatCorrectAnswer,
  getActiveMonsterMoves,
  getEvolutionChain,
  getNextLockedMove,
  getNpcTurnInInfo,
  getPartyMonsters,
  getPendingCompassBadges,
  getPendingEvolution,
  getPreEvolution,
  getSpeciesElements,
  isRegionUnlocked,
  monsterDisplayName,
  monsterStatsForLevel,
  monsterXpForNextLevel,
  xpBerryAmount,
  type CloakColorId,
  type CurriculumGraphDetail,
  type CurriculumGraphSummary,
  type GenerateGraphRequest,
  type GradeBand,
  type GradeConceptRequest,
  type GradeConceptResponse,
  type ItemKind,
  type MonsterElement,
  type MonsterMove,
  type MonsterProfile,
  type MonsterSaveState,
  type MonsterSpeciesId,
  type NpcPortraitId,
  type OwnedMonster,
  type PlayableZoneId,
  type PlayerGender,
  type Problem,
  type ProblemInput,
  type ProblemVisual,
  type QuestDef,
  type RegionId,
  TONIC_IDS,
  TONICS,
  tonicCount,
  topicById,
  type ShopItemDef,
  type TonicId,
  type WorkshopCoachRequest,
  type WorkshopCoachResponse,
  type WorkshopLesson,
  type WorkshopSceneCue,
  type WorkshopTopicOption,
  type WorkshopWeDoProblem,
  type ZoomCrumb,
} from "@institute/shared";
import {
  getVoicePrefs,
  resolveApiBase,
  setVoicePrefs,
  VOICE_SPEED_OPTIONS,
  type TopicPlateResponse,
  type VoiceMode,
  type VoicePrefs,
  type WorkshopYouDoResult,
} from "../MathGateClient";
import type { Mastery, MasteryTopic } from "../../rpg/tutor";
import { openKnowledgeGraphModal } from "./KnowledgeGraphModal";
import {
  ELEMENT_THEMES,
  UI_ICONS,
  elementIconSvg,
  moveBurstIconSvg,
  npcBustUrl,
  npcPortraitUrl,
  portraitUrl,
} from "./icons";
import { SuggestionPanel } from "../../rpg/SuggestionPanel";
import {
  openPlateLightbox,
  renderChoiceIcon,
  renderProblemVisual,
} from "./MathVisuals";
import {
  ZoneMinimap,
  localMapLayout,
  worldToZoneUv,
  renderZoneMapToCanvas,
  type MinimapMarker,
  type ZoneMinimapFrame,
} from "./ZoneMinimap";
import { mapViewport } from "./MapViewport";
import { TouchControls, type TouchActions } from "./TouchControls";

export const LAST_PROFILE_STORAGE_KEY = "institute_wilds_last_profile_v1";

export function getLastPlayedProfileId(): string | null {
  try {
    const id = window.localStorage.getItem(LAST_PROFILE_STORAGE_KEY);
    return id && id.trim() ? id.trim() : null;
  } catch {
    return null;
  }
}

export function setLastPlayedProfileId(profileId: string): void {
  try {
    if (profileId) {
      window.localStorage.setItem(LAST_PROFILE_STORAGE_KEY, profileId);
    }
  } catch {
    // Ignore storage failures in restricted browsing contexts.
  }
}

export function clearLastPlayedProfileId(profileId?: string): void {
  try {
    const current = window.localStorage.getItem(LAST_PROFILE_STORAGE_KEY);
    if (!profileId || current === profileId) {
      window.localStorage.removeItem(LAST_PROFILE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures in restricted browsing contexts.
  }
}

export function doesDeleteConfirmationMatch(
  typed: string,
  profileName: string,
): boolean {
  const expected = profileName.trim().toLowerCase();
  const actual = typed.trim().toLowerCase();
  return expected.length > 0 && actual === expected;
}

function resolveHeroProfile(
  profiles: MonsterProfile[],
  lastPlayedId: string | null,
): MonsterProfile | null {
  if (profiles.length === 0) return null;
  if (lastPlayedId) {
    const match = profiles.find((p) => p.profileId === lastPlayedId);
    if (match) return match;
  }
  let best = profiles[0];
  let bestScore = -1;
  for (const p of profiles) {
    const legacy = p as MonsterProfile & {
      legacyMasteredCount?: number;
      legacyAttemptCount?: number;
    };
    const score =
      p.monsterCount * 1000 +
      (p.badgesCount ?? 0) * 500 +
      (legacy.legacyMasteredCount ?? 0) * 10 +
      (legacy.legacyAttemptCount ?? 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return bestScore > 0 ? best : profiles[0];
}

export type { MinimapMarker, ZoneMinimapFrame };

export interface MathGateDemo {
  kidLabel: string;
  name: string;
  example: {
    prompt: string;
    spoken: string;
    answer: number;
    answerText?: string;
    input?: ProblemInput;
    hint?: string;
    visual?: ProblemVisual;
  };
  script: string;
}

export interface MathGateResult {
  correct: boolean;
  firstTry: boolean;
  aided: boolean;
  usedWalkthrough: boolean;
  skipped?: boolean;
  solveMs: number;
  answer: number;
  assistLevel: 0 | 1 | 2 | 3;
  itemKind?: ItemKind;
}

export interface MathGateProgress {
  wrongCount: number;
  lastWrongNum: number;
  aided: boolean;
  elapsedMs: number;
}

export interface MathGatePromptOpts {
  progress?: MathGateProgress;
  actionLabel: string;
  problem: Problem;
  streak: number;
  placementMode?: boolean;
  curriculumId?: string;
  onSpeak: (text: string) => void;
  onStopSpeech?: () => void;
  onResolve: (result: MathGateResult) => void;
  onCancel?: (progress?: MathGateProgress) => void;
  onFetchDemo?: (topicId: string) => Promise<MathGateDemo | null>;
  onAckDemo?: (topicId: string) => void | Promise<void>;
  onFetchExplain?: (problem: Problem) => Promise<string | null>;
  onFetchWalkthrough?: (problem: Problem) => Promise<string | null>;
  onRecordSkip?: (problem: Problem) => void;
  onGradeFreeText?: (
    req: Omit<GradeConceptRequest, "profileId">,
  ) => Promise<GradeConceptResponse>;
  onJumpToWorkshop?: (topicId: string) => void;
  onPeekZoomTopic?: (
    topicId: string,
    label: string,
  ) => Promise<TopicPlateResponse | null>;
}

export interface ExploreTutorialOverlayOpts {
  keyLabel: string;
  title: string;
  subtitle: string;
  onClick?: () => void;
}

export interface BattleVictoryBanner {
  title: string;
  subtitle?: string;
  partnerSpeciesId?: MonsterSpeciesId;
  xpPct?: number;
  xpText?: string;
  level?: number;
  levelFlash?: boolean;
  statGains?: { maxHp: number; attack: number; defense: number; speed: number };
  learnedMoves?: MonsterMove[];
  canContinue?: boolean;
  onContinue?: () => void;
  actions?: Array<{ label: string; primary?: boolean; onClick: () => void }>;
}

export interface BattleHudState {
  player: OwnedMonster;
  wildSpeciesId: MonsterSpeciesId;
  wildCaughtBefore: boolean;
  wildLevel: number;
  wildHp: number;
  wildMaxHp: number;
  orbs: number;
  tonicStock: number;
  streak: number;
  catchPercent: number;
  busy: boolean;
  party: OwnedMonster[];
  statusText: string;
  victoryBanner?: BattleVictoryBanner | null;
  trainerName?: string;
  trainerPortraitId?: NpcPortraitId;
  trainerTeamTotal?: number;
  trainerTeamRemaining?: number;
  canCatch?: boolean;
  canRun?: boolean;
  playerStatusBadges?: string[];
  wildStatusBadges?: string[];
  tutorialLock?: "attack_only" | "orb_only" | null;
}

export interface DialogueAction {
  label: string;
  variant?: "emerald" | "teal" | "secondary";
  onClick: () => void;
}

export interface DialogueBoxOpts {
  speaker: string;
  role: string;
  portraitId?: NpcPortraitId;
  side?: "left" | "right";
  lines: string[];
  actions?: DialogueAction[];
  required?: boolean;
  onClose?: () => void;
}

export interface WorkshopTopicPickerOpts {
  topics: WorkshopTopicOption[];
  onSelectTopic: (topicId: string) => void;
  onClose?: () => void;
}

export interface WorkshopLessonRunOpts {
  lesson: WorkshopLesson;
  round: number;
  curriculumId?: string;
  onSceneCue: (cue: WorkshopSceneCue) => void | Promise<void>;
  onChalkboard?: (title: string, equation?: string, subline?: string) => void;
  onVisual?: (visual?: ProblemVisual) => void;
  onStepMiss?: (req: WorkshopCoachRequest) => Promise<WorkshopCoachResponse>;
  onGradeFreeText?: (
    req: Omit<GradeConceptRequest, "profileId">,
  ) => Promise<GradeConceptResponse>;
  onYouDoComplete?: (results: WorkshopYouDoResult[]) => void;
  onFetchExtraWeDo?: (usedPrompts: string[]) => Promise<WorkshopWeDoProblem | null>;
  onCheer: () => void;
  onSpeak: (text: string) => void | Promise<void>;
  onStopSpeech: () => void;
  onCorrectSfx: () => void;
  onWrongSfx: () => void;
  onUiPop?: () => void;
}

export interface ExploreWorldHudInfo {
  areaLabel: string;
  objectiveTitle: string;
  objectiveDetail: string;
  readyQuestsCount: number;
  readyTurnInSummary?: {
    count: number;
    npcName: string;
    shortLocation: string;
    portraitId?: NpcPortraitId;
  } | null;
  musicMuted?: boolean;
}

export interface OverlayCallbacks {
  touch?: TouchActions;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (input: {
    name: string;
    cloakColor: CloakColorId;
    gradeBand: GradeBand;
    gender: PlayerGender;
    curriculumId?: string;
  }) => void;
  onListCurriculumGraphs?: () => Promise<CurriculumGraphSummary[]>;
  onGenerateCurriculumGraph?: (
    req: GenerateGraphRequest,
  ) => Promise<{ graph: CurriculumGraphDetail }>;
  onIngestLocalSourceFile?: (
    path: string,
  ) => Promise<{ label: string; content: string }>;
  onCustomizeProfile?: (
    profile: MonsterProfile,
    updates: {
      name: string;
      cloakColor: CloakColorId;
      gender: PlayerGender;
      curriculumId?: string;
    },
  ) => void;
  onDeleteProfile?: (
    profile: MonsterProfile,
    confirmName: string,
  ) => Promise<void> | void;
  onInspectStarter: (speciesId: MonsterSpeciesId) => void;
  onConfirmStarter: (speciesId: MonsterSpeciesId, nickname: string) => void;
  onSwapLead: (monsterId: string) => void;
  onOpenParty: () => void;
  onSwapPartySlot: (monsterId: string, slot: number | null) => void;
  onFeedBerryFromParty: (monsterId: string) => void;
  onUseTonicFromParty: (monsterId: string) => void;
  onEvolveFromParty: (monsterId: string) => void;
  onRenameFromParty?: (monsterId: string, nickname: string) => void;
  onOpenBestiary: () => void;
  onCloseBestiary: () => void;
  onOpenMap: (initialTab?: "local" | "world") => void;
  onOpenMenu: () => void;
  onOpenQuestJournal: () => void;
  onOpenParent: () => void;
  onOpenIdea?: () => void;
  onFastTravel: (zoneId: PlayableZoneId) => void;
  onClaimQuest: (questId: string) => void;
  onBuyShopItem: (itemId: ShopItemDef["id"]) => void;
  onSelectBestiaryMonster: (monster: OwnedMonster) => void;
  onBestiaryAction: (
    kind: "cast" | "cheer" | "rename" | "makeLead" | "feedBerry",
    monster: OwnedMonster,
    value?: string,
  ) => void;
  onSwitchProfile: () => void;
  onToggleSound: () => boolean;
  onToggleMusic: () => boolean;
  onBattleMove: (move: MonsterMove) => void;
  onBattleOrb: () => void;
  onBattleTonic: () => void;
  onBattleSwap: (monsterId: string) => void;
  onBattleOpenParty: () => void;
  onBattleRun: () => void;
  onContextPromptClick: () => void;
  onFetchMastery?: () => Promise<Mastery | null>;
  onStartWorkshopTopic?: (topicId: string, label?: string) => void;
  onFetchTopicPlate?: (
    graphId: string,
    topicId: string,
  ) => Promise<TopicPlateResponse | null>;
  getParentDashboardUrl: () => string;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function hpClass(ratio: number): string {
  if (ratio <= 0.28) return "is-low";
  if (ratio <= 0.56) return "is-mid";
  return "";
}

function elementPillHtml(element: MonsterElement, iconSize = 12): string {
  const th = ELEMENT_THEMES[element];
  return `<span class="iw-el-pill" data-element="${element}" style="--el-bg:${th.pillBg};--el-border:${th.pillBorder};--el-text:${th.pillText};">${elementIconSvg(element, iconSize)}<span>${ELEMENT_LABELS[element]}</span></span>`;
}

function speciesElementsHtml(speciesId: MonsterSpeciesId, iconSize = 11, interactive = true): string {
  const pills = getSpeciesElements(speciesId).map(type => {
    const pill = elementPillHtml(type, iconSize);
    if (!interactive) return pill;
    return `<button type="button" class="iw-type-link" data-guide-species="${speciesId}" data-guide-type="${type}"
      aria-haspopup="dialog" aria-label="${ELEMENT_LABELS[type]} type chart for ${MONSTER_SPECIES[speciesId].name}">${pill}</button>`;
  });
  return `<span class="iw-el-pill-group">${pills.join("")}</span>`;
}

function showTypeGuide(root: HTMLElement, species: MonsterSpeciesId, selected: MonsterElement) {
  const dialog = el("dialog", "iw-type-guide iw-interactive");
  dialog.setAttribute("aria-label", "Wildling type chart");
  const types = Object.keys(ELEMENT_LABELS) as MonsterElement[];
  const [first, second] = getSpeciesElements(species);
  const power = (move: MonsterElement) => elementMultiplier(move, first, second);
  const strong = types.filter(move => power(move) > 1.05).sort((a, b) => power(b) - power(a));
  const answers = strong.map(move => `<span>${elementPillHtml(move, 16)}${power(move) === 2 ? " <b>2×</b>" : ""}</span>`);
  const rows = [selected, ...types.filter(t => t !== selected)].map(move => {
    const targets = types.filter(t => elementMultiplier(move, t) > 1.05);
    return `<tr data-move="${move}"><th scope="row">${elementPillHtml(move, 16)}</th>
      <td>${targets.map(t => elementPillHtml(t, 14)).join(" ") || "No extra damage"}</td></tr>`;
  });
  dialog.innerHTML = `
    <header>
      ${portraitHtml(species, "iw-guide-face")}
      <div><strong>Strong moves against ${escapeHtml(MONSTER_SPECIES[species].name)}</strong>
        <div class="iw-guide-answers">${answers.join("") || "No type hits harder"}</div>
      </div>
    </header>
    <section tabindex="0" aria-label="All move types">
      <table><thead><tr><th>Move type</th><th>Hits harder against</th></tr></thead>
      <tbody>${rows.join("")}</tbody></table>
    </section>
    <footer>Two types? Check the moves at the top!</footer>`;
  const close = el("button", "", "Close");
  close.onclick = () => dialog.close();
  dialog.querySelector("header")!.append(close);
  dialog.onkeydown = event => event.stopPropagation();
  dialog.onclose = () => dialog.remove();
  root.append(dialog);
  dialog.showModal();
  const list = dialog.querySelector("section")!;
  if (list.scrollHeight > list.clientHeight) dialog.querySelector("footer")!.textContent = "Scroll for more types ↓";
}

function portraitHtml(
  speciesId: MonsterSpeciesId,
  extraClass: string,
  accentRing = false,
): string {
  const sp = MONSTER_SPECIES[speciesId];
  const th = ELEMENT_THEMES[sp.element];
  return `<div class="iw-portrait ${extraClass}${accentRing ? " iw-portrait-ring-accent" : ""}" style="--portrait-tint:${th.portraitTint};--portrait-ring:${th.portraitRing};"><img src="${portraitUrl(speciesId)}" alt="${escapeHtml(sp.name)}" loading="eager" decoding="async" /></div>`;
}

function moveChipHtml(mv: MonsterMove): string {
  const th = ELEMENT_THEMES[mv.element];
  return `<span class="iw-move-chip" style="--chip-bg:${th.portraitTint};--chip-border:${th.pillBorder};--chip-text:${th.pillBorder};">${elementIconSvg(mv.element, 11)}<span>${escapeHtml(mv.name)}</span></span>`;
}

function formatContextPromptHtml(prompt: string): string {
  const escaped = escapeHtml(prompt);
  return escaped.replace(
    /\[([A-Z0-9]+)\]/g,
    '<span class="iw-keycap">$1</span>',
  );
}

function renderTeachChoicePreview(
  input: ProblemInput | undefined,
): HTMLDivElement | null {
  if (!input || input.kind !== "choice") return null;
  const count = input.options.length;
  const gridClass =
    count === 2
      ? "iw-choice-grid is-cols-2"
      : count === 3
        ? "iw-choice-grid is-cols-3"
        : "iw-choice-grid";
  const grid = el("div", gridClass);
  for (const opt of input.options) {
    const isCorrect =
      opt.value.trim().toLowerCase() === input.correctValue.trim().toLowerCase();
    const iconSvg = renderChoiceIcon(opt.icon, opt.iconOnly ? 44 : 26);
    const btn = el(
      "div",
      `iw-choice-btn${iconSvg && opt.iconOnly ? " is-icon-only" : ""}${isCorrect ? " is-correct" : ""}`,
    );
    btn.style.cursor = "default";
    btn.setAttribute("aria-label", opt.label);
    if (iconSvg && opt.iconOnly) {
      const iconWrap = el("span", "iw-choice-icon-wrap");
      iconWrap.appendChild(iconSvg);
      btn.appendChild(iconWrap);
    } else {
      if (iconSvg) {
        const iconWrap = el("span", "iw-choice-icon-wrap");
        iconWrap.appendChild(iconSvg);
        btn.appendChild(iconWrap);
      }
      const textWrap = el("span", "iw-choice-text");
      textWrap.appendChild(el("span", "iw-choice-label", opt.label));
      if (opt.sublabel) {
        textWrap.appendChild(el("span", "iw-choice-sub", opt.sublabel));
      }
      btn.appendChild(textWrap);
    }
    grid.appendChild(btn);
  }
  return grid;
}

function submitLabelForAction(actionLabel: string, placementMode?: boolean): string {
  if (placementMode) return "Check!";
  const lower = actionLabel.toLowerCase();
  if (lower.includes("orb") || lower.includes("catch")) return "Throw!";
  if (lower.includes("unlock") || lower.includes("chest")) return "Open!";
  return "Go!";
}

function isRawArithmeticExpression(prompt: string, inputKind?: string): boolean {
  const trimmed = prompt.trim();
  if (!trimmed || trimmed.length > 24) return false;
  if (
    trimmed.includes("=") ||
    trimmed.includes("?") ||
    trimmed.endsWith(".") ||
    trimmed.endsWith("!")
  ) {
    return false;
  }
  if (
    inputKind === "choice" ||
    inputKind === "time" ||
    inputKind === "fraction" ||
    inputKind === "free_text"
  ) {
    return false;
  }
  return true;
}

const DEFAULT_CURRICULUM_GRAPHS: CurriculumGraphSummary[] = [
  {
    graphId: MATH_CURRICULUM_ID,
    title: "Math",
    subject: "Mathematics",
    description: "Adaptive math trail from counting through fractions, decimals, and geometry.",
    audience: "kid",
    builtIn: true,
    topicCount: 122,
    readySubgraphs: 0,
    totalSubgraphs: 0,
    masteryRules: DEFAULT_MATH_MASTERY_RULES,
    createdAt: 0,
  },
  {
    graphId: BIOMEDICAL_CURRICULUM_ID,
    title: "Biomedical Science",
    subject: "Biomedical Science",
    description: "Cell Biology ready, 13 more subgraphs spanning Biochemistry, Physiology, Immunology, and Pharmacology.",
    audience: "adult",
    builtIn: true,
    topicCount: 0,
    readySubgraphs: 1,
    totalSubgraphs: BIOMEDICAL_SCIENCE_SUBGRAPHS.length,
    masteryRules: DEFAULT_ADULT_MASTERY_RULES,
    createdAt: 0,
  },
];

function formatCurriculumLabel(
  curriculumId: string | undefined,
  graphs: readonly CurriculumGraphSummary[],
): string {
  const id = curriculumId?.trim() || MATH_CURRICULUM_ID;
  const hit = graphs.find((g) => g.graphId === id);
  if (hit) return hit.title;
  if (id === BIOMEDICAL_CURRICULUM_ID) return "Biomedical Science";
  if (id === MATH_CURRICULUM_ID) return "Math";
  return id
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function describeCurriculumGraph(g: CurriculumGraphSummary): string {
  if (g.totalSubgraphs > 0) {
    const remaining = Math.max(0, g.totalSubgraphs - g.readySubgraphs);
    const readyPart =
      g.graphId === BIOMEDICAL_CURRICULUM_ID && g.readySubgraphs === 1
        ? "Cell Biology ready"
        : `${g.readySubgraphs} of ${g.totalSubgraphs} subgraphs ready`;
    const morePart = remaining > 0 ? `, ${remaining} more subgraphs` : ", all subgraphs ready";
    return `${g.title} · ${readyPart}${morePart}`;
  }
  if (g.topicCount > 0) {
    return `${g.title} · ${g.topicCount} topics ready`;
  }
  return g.description || `${g.title} · Active recall knowledge graph`;
}

function formatPromptForDock(problem: Problem): string {
  const raw = problem.prompt.trim();
  return isRawArithmeticExpression(raw, problem.input?.kind) ? `${raw} = ?` : raw;
}

function resolvePlateAssetUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("data:")) return trimmed;
  const base = resolveApiBase();
  if (!base) return trimmed;
  return trimmed.startsWith("/") ? `${base}${trimmed}` : `${base}/${trimmed}`;
}

function renderVisualCompat(
  visual: ProblemVisual | undefined,
  compact = false,
): HTMLDivElement | null {
  const fn = renderProblemVisual as unknown as (
    v: ProblemVisual | undefined,
    opts?: { compact?: boolean },
  ) => HTMLDivElement | null;
  const node = fn(visual, compact ? { compact: true } : undefined);
  if (node && compact) {
    node.setAttribute("data-plate-compact", "true");
  }
  return node;
}

function openPlatePeekLightbox(opts: {
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string | null;
  hotspots?: import("@institute/shared").VisualHotspot[];
  diagramKey?: string | null;
  provenanceLabel?: string;
  topicId?: string;
  onStudyInWorkshop?: (topicId: string) => void;
}): void {
  const resolvedSrc = resolvePlateAssetUrl(opts.imageUrl);
  if (resolvedSrc) {
    openPlateLightbox({
      src: resolvedSrc,
      title: opts.subtitle ? `${opts.title} (${opts.subtitle})` : opts.title,
      alt: opts.title,
      hotspots: opts.hotspots,
      provenanceLabel: opts.provenanceLabel,
      topicId: opts.topicId,
      diagramKey: opts.diagramKey ?? undefined,
    });
    return;
  }

  document.querySelector(".iw-plate-peek-lightbox")?.remove();

  const overlay = el("div", "iw-diagram-lightbox iw-plate-peek-lightbox");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", opts.title);

  const frame = el("div", "iw-diagram-lightbox-frame iw-plate-peek-frame");
  const header = el("div", "iw-diagram-lightbox-head");
  const headText = el("div", "iw-plate-peek-head-copy");
  if (opts.subtitle) {
    headText.appendChild(el("div", "iw-plate-peek-sub", opts.subtitle));
  }
  headText.appendChild(el("div", "iw-diagram-lightbox-title", opts.title));

  const headActions = el("div", "iw-plate-peek-head-actions");
  if (opts.onStudyInWorkshop && opts.topicId) {
    const studyBtn = el("button", "iw-btn iw-btn-emerald iw-btn-sm", "Study with Ares");
    studyBtn.type = "button";
    studyBtn.onclick = () => {
      close();
      opts.onStudyInWorkshop?.(opts.topicId!);
    };
    headActions.appendChild(studyBtn);
  }
  const closeBtn = el("button", "iw-diagram-lightbox-close", "Close");
  closeBtn.type = "button";
  headActions.appendChild(closeBtn);
  header.append(headText, headActions);
  frame.appendChild(header);

  frame.appendChild(
    el(
      "div",
      "iw-plate-peek-empty",
      "Field Atlas plate is still being illustrated for this topic.",
    ),
  );

  if (opts.description) {
    frame.appendChild(el("p", "iw-plate-peek-desc", opts.description));
  }
  if (opts.provenanceLabel) {
    frame.appendChild(el("div", "iw-plate-peek-prov", opts.provenanceLabel));
  }

  overlay.appendChild(frame);

  const close = () => {
    window.removeEventListener("keydown", onKey);
    overlay.remove();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  closeBtn.onclick = close;
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
  window.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
}

function renderZoomCrumbBar(
  zoomTrail: readonly ZoomCrumb[] | undefined,
  currentTopicId: string | undefined,
  onPeek?: (topicId: string, label: string) => void,
): HTMLDivElement | null {
  if (!zoomTrail || zoomTrail.length === 0) return null;
  const bar = el("div", "iw-zoom-crumb-bar");
  bar.setAttribute("aria-label", "Spatial scale zoom trail");
  zoomTrail.forEach((crumb, idx) => {
    if (idx > 0) {
      bar.appendChild(el("span", "iw-zoom-crumb-sep", "›"));
    }
    const isCurrent = Boolean(currentTopicId && crumb.topicId === currentTopicId);
    if (isCurrent || !onPeek) {
      bar.appendChild(
        el("span", `iw-zoom-crumb-item${isCurrent ? " is-current" : ""}`, crumb.label),
      );
    } else {
      const btn = el("button", "iw-zoom-crumb-btn", crumb.label);
      btn.type = "button";
      btn.title = `Inspect ${crumb.label} plate`;
      btn.onclick = (e) => {
        e.stopPropagation();
        onPeek(crumb.topicId, crumb.label);
      };
      bar.appendChild(btn);
    }
  });
  return bar;
}

function voiceModeLabel(mode: VoiceMode): string {
  if (mode === "auto") return "Auto";
  if (mode === "muted") return "Muted";
  return "On-Demand";
}

function createVoiceControlPill(
  curriculumId: string | undefined,
  opts: {
    compact?: boolean;
    onSpeakNow?: () => void;
    onChange?: (prefs: VoicePrefs) => void;
  } = {},
): HTMLDivElement {
  const wrap = el("div", opts.compact ? "iw-voice-pill is-compact" : "iw-voice-pill");
  wrap.setAttribute("data-voice-control", "true");

  const modeOrder: readonly VoiceMode[] = ["on_demand", "auto", "muted"];

  const render = () => {
    wrap.innerHTML = "";
    const prefs = getVoicePrefs(curriculumId);

    if (opts.compact) {
      if (opts.onSpeakNow) {
        const readBtn = el("button", "iw-voice-pill-btn is-read");
        readBtn.type = "button";
        readBtn.title = "Read aloud";
        readBtn.innerHTML = `${UI_ICONS.speaker(13)}<span>Read</span>`;
        readBtn.onclick = () => opts.onSpeakNow?.();
        wrap.appendChild(readBtn);
      }
      const modeBtn = el(
        "button",
        `iw-voice-pill-btn is-mode is-${prefs.mode}`,
        voiceModeLabel(prefs.mode),
      );
      modeBtn.type = "button";
      modeBtn.title = "Switch voice mode: On-Demand, Auto, or Muted";
      modeBtn.onclick = () => {
        const nextMode =
          modeOrder[(modeOrder.indexOf(prefs.mode) + 1) % modeOrder.length];
        const next = setVoicePrefs({ mode: nextMode }, curriculumId);
        opts.onChange?.(next);
        render();
      };
      wrap.appendChild(modeBtn);

      if (prefs.mode !== "muted") {
        const speedBtn = el(
          "button",
          "iw-voice-pill-btn is-speed",
          `${prefs.speed}x`,
        );
        speedBtn.type = "button";
        speedBtn.title = "Change narration speed";
        speedBtn.onclick = () => {
          const idx = VOICE_SPEED_OPTIONS.indexOf(prefs.speed);
          const nextSpeed =
            VOICE_SPEED_OPTIONS[(idx + 1) % VOICE_SPEED_OPTIONS.length];
          const next = setVoicePrefs({ speed: nextSpeed }, curriculumId);
          opts.onChange?.(next);
          render();
        };
        wrap.appendChild(speedBtn);
      }
      return;
    }

    const modeGroup = el("div", "iw-voice-mode-group");
    modeGroup.setAttribute("role", "group");
    modeGroup.setAttribute("aria-label", "Voice narration mode");
    for (const m of modeOrder) {
      const btn = el(
        "button",
        `iw-voice-seg-btn${prefs.mode === m ? " is-active" : ""}`,
        voiceModeLabel(m),
      );
      btn.type = "button";
      btn.setAttribute("aria-pressed", prefs.mode === m ? "true" : "false");
      btn.onclick = () => {
        const next = setVoicePrefs({ mode: m }, curriculumId);
        opts.onChange?.(next);
        render();
      };
      modeGroup.appendChild(btn);
    }
    const speedBtn = el(
      "button",
      "iw-voice-speed-btn",
      `${prefs.speed}x`,
    );
    speedBtn.type = "button";
    speedBtn.title = "Change narration speed";
    speedBtn.onclick = () => {
      const idx = VOICE_SPEED_OPTIONS.indexOf(prefs.speed);
      const nextSpeed =
        VOICE_SPEED_OPTIONS[(idx + 1) % VOICE_SPEED_OPTIONS.length];
      const next = setVoicePrefs({ speed: nextSpeed }, curriculumId);
      opts.onChange?.(next);
      render();
    };
    wrap.append(modeGroup, speedBtn);
  };

  render();
  return wrap;
}

export class OverlayManager {
  readonly root: HTMLDivElement;
  private cb: OverlayCallbacks;
  private toastEl: HTMLDivElement;
  private toastTimer: number | null = null;
  private aimBadgeEl: HTMLDivElement;

  readonly touch?: TouchControls;
  private exploreLayer: HTMLDivElement;
  private zoneMinimap: ZoneMinimap;
  private lastMinimapFrame: ZoneMinimapFrame | null = null;
  private topLeftPills: HTMLDivElement;
  private topRightPills: HTMLDivElement;
  private worldStrip: HTMLDivElement;
  private promptChip: HTMLButtonElement;
  private tutorialExploreEl: HTMLDivElement;
  private worldAlertEl: HTMLDivElement;
  private exploreTutorialOnClick: (() => void) | null = null;
  private lastExploreTutorialKey: string | null = null;
  private lastTopLeftKey: string | null = null;
  private curriculumGraphs: CurriculumGraphSummary[] = [...DEFAULT_CURRICULUM_GRAPHS];
  private profilePickerSeq = 0;
  private lastTopRightKey: string | null = null;
  private lastWorldStripKey: string | null = null;

  private modalLayer: HTMLDivElement;
  private partyLayer: HTMLDivElement;
  private partyDragCleanup: (() => void) | null = null;
  private pendingSwapPopIds: string[] = [];
  private onPartyMenuClose: (() => void) | null = null;
  private menuLayer: HTMLDivElement;
  private dialogueLayer: HTMLDivElement;
  private dialogueTypeTimer: ReturnType<typeof setTimeout> | null = null;
  private dialogueKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  private mapLayer: HTMLDivElement;
  private mapResize?: ResizeObserver;
  private journalLayer: HTMLDivElement;
  private journalCleanup: (() => void) | null = null;
  private journalFilter: "all" | "frontier" | "daily" = "all";
  private journalMainTab: "quests" | "atlas" = "quests";
  private shopLayer: HTMLDivElement;
  private ideaLayer: HTMLDivElement;
  private activeSuggestionPanel: SuggestionPanel | null = null;
  private starterLayer: HTMLDivElement;
  private battleLayer: HTMLDivElement;
  private mathLayer: HTMLDivElement;
  private bestiaryLayer: HTMLDivElement;
  private evolutionLayer: HTMLDivElement;
  private workshopLayer: HTMLDivElement;
  private workshopPickerLayer: HTMLDivElement;
  private blackoutLayer: HTMLDivElement;
  private blackoutActive = false;

  private seenDemoTopics = new Set<string>();
  private mathGateSeq = 0;
  private mathKeyCleanup: (() => void) | null = null;
  private workshopRunSeq = 0;
  private workshopKeyCleanup: (() => void) | null = null;
  private workshopAbort: (() => void) | null = null;

  private selectedStarter: MonsterSpeciesId = "emberfox";
  private selectedBestiaryId: string | null = null;
  private lastPlayerHpPct = 100;
  private lastWildHpPct = 100;
  private hitSidePulse: { side: "player" | "wild"; at: number } | null = null;
  private battleHudSwapped = false;
  private victoryXpState: {
    speciesId: MonsterSpeciesId;
    xpPct: number;
    xpText: string;
    level: number;
    levelFlash: boolean;
  } | null = null;

  constructor(mount: HTMLElement, cb: OverlayCallbacks) {
    this.cb = cb;
    this.root = el("div", "iw-ui-root");
    mount.appendChild(this.root);
    this.root.addEventListener("click", event => {
      const link = event.target instanceof Element && event.target.closest<HTMLElement>(".iw-type-link");
      if (!link || this.isMathGateOpen()) return;
      event.stopPropagation();
      showTypeGuide(this.root, link.dataset.guideSpecies as MonsterSpeciesId, link.dataset.guideType as MonsterElement);
    }, true);

    this.toastEl = el("div", "iw-toast iw-hidden");
    this.root.appendChild(this.toastEl);

    this.aimBadgeEl = el(
      "div",
      "iw-aim-badge iw-hidden",
      "Aim Capture Orb: Release [Q] or Right-Click to Throw!",
    );
    this.root.appendChild(this.aimBadgeEl);

    this.worldAlertEl = el("div", "iw-world-alert iw-hidden", "!");
    this.root.appendChild(this.worldAlertEl);

    // Shared SVG sprite defs for Field Atlas dialogue ornaments (compass medallion, brass corner pins, arrows, paper grain)
    const atlasDefs = document.createElement("div");
    atlasDefs.className = "iw-atlas-svg-defs";
    atlasDefs.setAttribute("aria-hidden", "true");
    atlasDefs.innerHTML = `
      <svg width="0" height="0" style="position:absolute" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="iw-atlas-tooth" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency=".52" numOctaves="3" stitchTiles="stitch"/>
            <feColorMatrix type="saturate" values="0"/>
          </filter>
          <linearGradient id="iw-atlas-metal" x2=".3" y2="1">
            <stop stop-color="#fff4b3"/>
            <stop offset=".38" stop-color="#ffc858"/>
            <stop offset=".62" stop-color="#dc8827"/>
            <stop offset="1" stop-color="#ffdb73"/>
          </linearGradient>
          <symbol id="iw-atlas-rose" viewBox="-50 -50 100 100">
            <circle r="39" stroke="currentColor" stroke-width="2" fill="none"/>
            <circle r="34" stroke="currentColor" stroke-width="3" stroke-dasharray="1.5 7.4" fill="none"/>
            <path fill="currentColor" d="M0-49 8-13 27-27 14-7 49 0 14 7 27 27 7 14 0 49-7 14-27 27-14 7-49 0-14-7-27-27-8-13Z"/>
            <path fill="#fff5c9" d="M0-39V0L-6-9ZM39 0H0L9-6ZM0 39V0L6 9ZM-39 0H0L-9 6Z"/>
            <circle r="6" fill="#ffed9e" stroke="#85532b" stroke-width="2"/>
          </symbol>
          <symbol id="iw-atlas-coin" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="30" fill="url(#iw-atlas-metal)" stroke="#392719" stroke-width="3"/>
            <circle cx="32" cy="32" r="24.5" fill="#165359" stroke="#965421" stroke-width="1.5"/>
            <use href="#iw-atlas-rose" x="3" y="3" width="58" height="58" color="#f4be44"/>
          </symbol>
          <symbol id="iw-atlas-mount" viewBox="0 0 64 64">
            <path d="M2 3H43Q61 3 61 21V62L49 50V36L28 15H14Z" fill="url(#iw-atlas-metal)" stroke="#50301c" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M14 7H42Q56 7 57 21V49" fill="none" stroke="#fff2b5" stroke-width="2"/>
            <path d="M43 9 54 20 43 31 32 20Z" stroke="#68431c" stroke-width="2" fill="#197677"/>
            <path d="M43 12 50 20H43Z" fill="#83dacc"/>
          </symbol>
          <symbol id="iw-atlas-arrow" viewBox="0 0 30 24">
            <path d="M3 12H26M17 4 26 12 17 20" stroke="currentColor" fill="none" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
          </symbol>
        </defs>
      </svg>
    `;
    this.root.appendChild(atlasDefs);

    // Overworld HUD layer
    this.exploreLayer = el("div", "iw-ui-root");
    const topbar = el("div", "iw-topbar");
    this.topLeftPills = el("div", "iw-pill-row iw-interactive");
    this.topRightPills = el("div", "iw-pill-row iw-interactive");
    this.worldStrip = el("div", "iw-world-strip iw-interactive");
    topbar.append(this.topLeftPills, this.topRightPills, this.worldStrip);

    const bottomWrap = el("div", "iw-bottom-wrap");
    this.tutorialExploreEl = el("div", "iw-explore-tutorial-wrap iw-hidden");
    this.promptChip = el("button", "iw-prompt-chip iw-interactive iw-hidden");
    this.promptChip.type = "button";
    this.promptChip.onclick = () => this.cb.onContextPromptClick();
    bottomWrap.append(this.tutorialExploreEl, this.promptChip);

    const controls = el("div", "iw-controls-hint");
    controls.innerHTML =
      "<span><b>WASD</b> Move</span><span><b>Arrows</b> Camera</span><span><b>Space</b> Jump</span><span><b>E</b> Talk</span><span><b>F</b> Battle</span><span><b>Q</b> Orb</span><span><b>M</b> Map</span><span><b>Tab</b> Menu</span>";

    this.zoneMinimap = new ZoneMinimap({
      onClick: () => this.cb.onOpenMap("local"),
    });
    this.zoneMinimap.setVisible(false);

    this.exploreLayer.append(topbar, this.zoneMinimap.el, bottomWrap, controls);
    if (this.cb.touch && window.matchMedia("(any-pointer: coarse)").matches) {
      this.touch = new TouchControls(this.exploreLayer, this.cb.touch, UI_ICONS.orb(29));
      // With a thumb on the stick the second touch may never generate a click.
      this.promptChip.onpointerdown = e => {
        if (e.pointerType === "touch" && !e.isPrimary) {
          e.preventDefault();
          this.cb.onContextPromptClick();
        }
      };
    }
    this.root.appendChild(this.exploreLayer);

    this.starterLayer = el("div", "iw-starter-hud iw-hidden");
    this.battleLayer = el("div", "iw-battle-hud iw-hidden");
    this.bestiaryLayer = el("div", "iw-bestiary-hud iw-hidden");
    this.evolutionLayer = el("div", "iw-evo-hud iw-hidden");
    this.workshopLayer = el("div", "iw-workshop-hud iw-hidden");
    this.workshopPickerLayer = el(
      "div",
      "iw-modal-backdrop iw-interactive iw-hidden",
    );
    this.modalLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.partyLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.menuLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.dialogueLayer = el("div", "iw-dialogue-dock iw-interactive iw-hidden");
    this.mapLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.journalLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.shopLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.ideaLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.mathLayer = el("div", "iw-math-dock iw-hidden");
    this.blackoutLayer = el("div", "iw-blackout-curtain iw-hidden");
    this.blackoutLayer.setAttribute("role", "status");
    this.blackoutLayer.setAttribute("aria-live", "assertive");

    this.root.append(
      this.starterLayer,
      this.battleLayer,
      this.bestiaryLayer,
      this.evolutionLayer,
      this.workshopLayer,
      this.dialogueLayer,
      this.modalLayer,
      this.workshopPickerLayer,
      this.partyLayer,
      this.menuLayer,
      this.mapLayer,
      this.journalLayer,
      this.shopLayer,
      this.ideaLayer,
      this.mathLayer,
      this.blackoutLayer,
    );
  }

  toast(message: string, durationMs = 2600) {
    this.toastEl.textContent = message;
    this.toastEl.classList.remove("iw-hidden");
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add("iw-hidden");
    }, durationMs);
  }

  setAimIndicator(visible: boolean, label?: string) {
    if (!visible) {
      this.aimBadgeEl.classList.add("iw-hidden");
      return;
    }
    this.aimBadgeEl.textContent =
      label ?? "Aim Capture Orb: Release [Q] or Right-Click to Throw!";
    this.aimBadgeEl.classList.remove("iw-hidden");
  }

  resetSeenDemoTopics() {
    this.seenDemoTopics.clear();
  }

  setExploreTutorialOverlay(opts: ExploreTutorialOverlayOpts | null) {
    if (!opts) {
      if (this.lastExploreTutorialKey !== null) {
        this.lastExploreTutorialKey = null;
        this.exploreTutorialOnClick = null;
        this.tutorialExploreEl.innerHTML = "";
        this.tutorialExploreEl.classList.add("iw-hidden");
      }
      return;
    }
    this.exploreTutorialOnClick = opts.onClick ?? null;
    const key = `${opts.keyLabel}||${opts.title}||${opts.subtitle}`;
    if (this.lastExploreTutorialKey === key) return;
    this.lastExploreTutorialKey = key;

    this.tutorialExploreEl.innerHTML = "";
    const btn = el(
      "button",
      "iw-explore-tutorial-btn iw-tutorial-pulse iw-interactive",
    );
    btn.type = "button";
    btn.setAttribute("data-explore-tutorial", "true");
    btn.innerHTML = `
      <span class="iw-explore-tutorial-row">
        <span class="iw-explore-tutorial-keycap">${escapeHtml(opts.keyLabel)}</span>
        <span class="iw-explore-tutorial-title">${escapeHtml(opts.title)}</span>
      </span>
      ${opts.subtitle ? `<span class="iw-explore-tutorial-sub">${escapeHtml(opts.subtitle)}</span>` : ""}
    `;
    btn.onclick = () => this.exploreTutorialOnClick?.();
    this.tutorialExploreEl.appendChild(btn);
    this.tutorialExploreEl.classList.remove("iw-hidden");
  }

  setWorldAlertBubble(pos: { x: number; y: number } | null, symbol = "!") {
    if (!pos) {
      this.worldAlertEl.classList.add("iw-hidden");
      return;
    }
    const wasHidden = this.worldAlertEl.classList.contains("iw-hidden");
    this.worldAlertEl.textContent = symbol;
    this.worldAlertEl.style.left = `${Math.round(pos.x)}px`;
    this.worldAlertEl.style.top = `${Math.round(pos.y)}px`;
    if (wasHidden) {
      this.worldAlertEl.classList.remove("iw-hidden", "is-pop");
      void this.worldAlertEl.offsetWidth;
      this.worldAlertEl.classList.add("is-pop");
    }
  }

  setModeVisibility(
    mode:
      | "profile"
      | "starter"
      | "explore"
      | "rivalExit"
      | "battle"
      | "bestiary"
      | "evolution"
      | "workshop",
  ) {
    this.exploreLayer.classList.toggle("iw-hidden", mode !== "explore");
    if (mode !== "explore") this.touch?.setEnabled(false);
    this.zoneMinimap.setVisible(mode === "explore");
    this.starterLayer.classList.toggle("iw-hidden", mode !== "starter");
    this.battleLayer.classList.toggle("iw-hidden", mode !== "battle");
    this.bestiaryLayer.classList.toggle("iw-hidden", mode !== "bestiary");
    this.evolutionLayer.classList.toggle("iw-hidden", mode !== "evolution");
    this.workshopLayer.classList.toggle("iw-hidden", mode !== "workshop");
  }

  updateMinimap(frame: ZoneMinimapFrame) {
    this.lastMinimapFrame = frame;
    this.zoneMinimap.update(frame);
  }

  dispose() {
    this.touch?.setEnabled(false);
    this.zoneMinimap.dispose();
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.closeAllPopups();
  }

  showProfilePicker(profiles: MonsterProfile[]) {
    const pickerSeq = ++this.profilePickerSeq;
    this.setModeVisibility("profile");
    this.modalLayer.innerHTML = "";
    this.modalLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal iw-profile-modal");
    const brand = el("div", "iw-brand-badge");
    brand.innerHTML = `${UI_ICONS.orb(18)}<span>3D Wildling Math Adventure</span>`;
    modal.append(
      brand,
      el("h1", "iw-title", "The Wildreach"),
      el(
        "p",
        "iw-subtitle",
        "Pick your explorer profile or make a new one. Every player keeps their own Wildlings, badges, and math progress!",
      ),
    );

    const selectProfileById = (profileId: string) => {
      setLastPlayedProfileId(profileId);
      this.seenDemoTopics.clear();
      this.modalLayer.classList.add("iw-hidden");
      this.cb.onSelectProfile(profileId);
    };

    const lastPlayedId = getLastPlayedProfileId();
    const heroProfile = resolveHeroProfile(profiles, lastPlayedId);
    let newExplorerCard: HTMLButtonElement | null = null;

    if (profiles.length > 0 && heroProfile) {
      const heroSwatch =
        CLOAK_COLORS.find((c) => c.id === heroProfile.cloakColor)?.hex ??
        "#4d7c5d";
      const heroLeadName = heroProfile.leadSpeciesId
        ? MONSTER_SPECIES[heroProfile.leadSpeciesId].name
        : "Pick a Starter!";
      const heroBadgesStr =
        (heroProfile.badgesCount ?? 0) > 0
          ? ` · ${heroProfile.badgesCount} Badge${heroProfile.badgesCount === 1 ? "" : "s"}`
          : "";
      const heroAvatarHtml = heroProfile.leadSpeciesId
        ? portraitHtml(heroProfile.leadSpeciesId, "iw-continue-avatar")
        : `<div class="iw-continue-orb" style="--hero-swatch:${heroSwatch};">${UI_ICONS.orb(32)}</div>`;
      const heroCurriculumId = heroProfile.curriculumId ?? MATH_CURRICULUM_ID;
      const heroIsCustom = heroCurriculumId !== MATH_CURRICULUM_ID;
      const heroTrackBadgeHtml = heroIsCustom
        ? `<span class="iw-curriculum-badge" data-curriculum-badge="${escapeHtml(heroCurriculumId)}">${escapeHtml(formatCurriculumLabel(heroCurriculumId, this.curriculumGraphs))}</span>`
        : "";
      const heroSubtitleHtml =
        heroProfile.monsterCount > 0
          ? `${heroProfile.monsterCount} Wildling${heroProfile.monsterCount === 1 ? "" : "s"} · ${escapeHtml(heroLeadName)}${heroBadgesStr}`
          : heroProfile.starterChosen
            ? heroIsCustom
              ? `New Adventure · ${escapeHtml(formatCurriculumLabel(heroCurriculumId, this.curriculumGraphs))}`
              : `New Adventure · ${escapeHtml(GRADE_BAND_META[heroProfile.gradeBand].label)}`
            : "New Explorer";

      const heroBtn = el("button", "iw-continue-hero") as HTMLButtonElement;
      heroBtn.type = "button";
      heroBtn.setAttribute("data-continue-profile", heroProfile.profileId);
      heroBtn.innerHTML = `
        ${heroAvatarHtml}
        <span class="iw-continue-info">
          <span class="iw-continue-title-row">
            <span class="iw-swatch iw-continue-swatch" style="background:${heroSwatch}"></span>
            <span class="iw-continue-title">Continue as ${escapeHtml(heroProfile.name)}</span>
            ${heroTrackBadgeHtml}
          </span>
          <span class="iw-continue-sub">${heroSubtitleHtml}</span>
        </span>
        <span class="iw-continue-play-pill">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M4 2.6 13.4 8 4 13.4V2.6Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
          </svg>
          <span>Play</span>
        </span>
      `;
      heroBtn.onclick = () => selectProfileById(heroProfile.profileId);
      modal.appendChild(heroBtn);

      const sectionHead = el("div", "iw-profile-section-head");
      sectionHead.appendChild(
        el(
          "span",
          "iw-profile-section-label",
          profiles.length > 1 ? "Switch Explorer" : "All Explorers",
        ),
      );
      modal.appendChild(sectionHead);

      const orderedProfiles = [
        heroProfile,
        ...profiles.filter((p) => p.profileId !== heroProfile.profileId),
      ];

      const grid = el("div", "iw-profile-grid");
      for (const p of orderedProfiles) {
        const swatch =
          CLOAK_COLORS.find((c) => c.id === p.cloakColor)?.hex ?? "#4d7c5d";
        const isLastPlayed = lastPlayedId === p.profileId;
        const card = el(
          "div",
          `iw-profile-card${isLastPlayed ? " is-last-played" : ""}`,
        );
        card.setAttribute("role", "button");
        card.tabIndex = 0;
        card.setAttribute("data-profile-id", p.profileId);
        const leadName = p.leadSpeciesId
          ? MONSTER_SPECIES[p.leadSpeciesId].name
          : "Pick a Starter!";
        const avatarHtml = p.leadSpeciesId
          ? portraitHtml(p.leadSpeciesId, "iw-profile-avatar")
          : `<div class="iw-bestiary-locked-thumb" style="width:46px;height:46px;background:${swatch}28;border-color:${swatch};color:${swatch};">${UI_ICONS.orb(24)}</div>`;
        const badgesStr =
          (p.badgesCount ?? 0) > 0
            ? ` · ${p.badgesCount} Badge${p.badgesCount === 1 ? "" : "s"}`
            : "";
        const legacy = p as MonsterProfile & {
          legacyMasteredCount?: number;
          legacyAttemptCount?: number;
        };
        const legacyAttempts = legacy.legacyAttemptCount ?? 0;
        const legacyMastered = legacy.legacyMasteredCount ?? 0;
        const legacyBadgeHtml =
          legacyAttempts > 0
            ? `<div class="iw-legacy-badge">${UI_ICONS.sparkle(11)}<span>${escapeHtml(
                legacyMastered > 0
                  ? `Institute Progress · ${legacyMastered} mastered`
                  : `Institute Progress · ${legacyAttempts} solved`,
              )}</span></div>`
            : "";
        const lastPlayedPillHtml = isLastPlayed
          ? `<span class="iw-last-played-pill">Last Played</span>`
          : "";
        const profCurriculumId = p.curriculumId ?? MATH_CURRICULUM_ID;
        const profIsCustom = profCurriculumId !== MATH_CURRICULUM_ID;
        const profMetaPrimaryHtml = profIsCustom
          ? `<span class="iw-curriculum-badge" data-curriculum-badge="${escapeHtml(profCurriculumId)}">${escapeHtml(formatCurriculumLabel(profCurriculumId, this.curriculumGraphs))}</span>`
          : `<span>${escapeHtml(p.starterChosen ? GRADE_BAND_META[p.gradeBand].label : "New Explorer")}</span>`;

        card.innerHTML = `
          ${avatarHtml}
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;font-family:var(--iw-font-display);font-size:16px;font-weight:700;">
              <span class="iw-swatch" style="background:${swatch}"></span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.name)}</span>
            </div>
            <div class="iw-profile-meta-row">
              ${profMetaPrimaryHtml}
              ${lastPlayedPillHtml}
            </div>
            <div style="font-size:11.5px;color:#c95218;margin-top:2px;font-weight:800;">
              ${p.monsterCount > 0 ? `${p.monsterCount} Wildling${p.monsterCount === 1 ? "" : "s"} · ${escapeHtml(leadName)}${badgesStr}` : "New Adventure"}
            </div>
            ${legacyBadgeHtml}
          </div>
        `;

        const editBtn = el("button", "iw-profile-edit-btn", "Edit");
        editBtn.type = "button";
        editBtn.title = `Customize ${p.name}`;
        editBtn.setAttribute("data-edit-profile", p.profileId);
        editBtn.onclick = (e) => {
          e.stopPropagation();
          this.showCustomizeProfilePopover(p, profiles);
        };
        card.appendChild(editBtn);

        const selectThisProfile = () => selectProfileById(p.profileId);
        card.onclick = selectThisProfile;
        card.onkeydown = (e) => {
          if (e.target !== card) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectThisProfile();
          }
        };
        grid.appendChild(card);
      }

      newExplorerCard = el(
        "button",
        "iw-profile-card iw-profile-new-card",
      ) as HTMLButtonElement;
      newExplorerCard.type = "button";
      newExplorerCard.setAttribute("data-open-create-profile", "true");
      newExplorerCard.setAttribute("aria-expanded", "false");
      newExplorerCard.innerHTML = `
        <span class="iw-profile-new-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
          </svg>
        </span>
        <span class="iw-profile-new-text">
          <span class="iw-profile-new-title">New Explorer</span>
          <span class="iw-profile-new-sub">Create a new save</span>
        </span>
      `;
      grid.appendChild(newExplorerCard);
      modal.appendChild(grid);
    }

    // New Tamer creation form (hidden by default when existing profiles are present)
    const hasExistingProfiles = profiles.length > 0;
    const formBox = el(
      "div",
      hasExistingProfiles
        ? "iw-form-divider iw-hidden"
        : "iw-form-divider iw-form-divider--solo",
    );
    formBox.setAttribute("data-create-profile-form", "true");
    formBox.appendChild(el("h3", "iw-section-heading", "Create New Explorer"));

    const nameField = el("div", "iw-field");
    nameField.appendChild(el("label", "", "Explorer Name"));
    const nameInput = el("input", "iw-input") as HTMLInputElement;
    nameInput.placeholder = "e.g. Alex or Maya";
    nameInput.maxLength = 24;
    nameField.appendChild(nameInput);
    formBox.appendChild(nameField);

    let chosenGender: PlayerGender = "boy";
    const genderField = el("div", "iw-field");
    genderField.appendChild(el("label", "", "Explorer Style"));
    const genderRow = el("div", "iw-gender-row");
    const boyBtn = el("button", "iw-gender-btn is-selected");
    boyBtn.type = "button";
    boyBtn.setAttribute("data-gender-choice", "boy");
    boyBtn.innerHTML = `<span class="iw-gender-title">Boy</span>`;
    const girlBtn = el("button", "iw-gender-btn");
    girlBtn.type = "button";
    girlBtn.setAttribute("data-gender-choice", "girl");
    girlBtn.innerHTML = `<span class="iw-gender-title">Girl</span>`;
    boyBtn.onclick = () => {
      chosenGender = "boy";
      boyBtn.classList.add("is-selected");
      girlBtn.classList.remove("is-selected");
    };
    girlBtn.onclick = () => {
      chosenGender = "girl";
      girlBtn.classList.add("is-selected");
      boyBtn.classList.remove("is-selected");
    };
    genderRow.append(boyBtn, girlBtn);
    genderField.appendChild(genderRow);
    formBox.appendChild(genderField);

    let chosenColor: CloakColorId = "sage";
    const colorField = el("div", "iw-field");
    colorField.appendChild(el("label", "", "Cloak Color"));
    const swatchRow = el("div", "iw-swatch-picker");
    for (const c of CLOAK_COLORS) {
      const btn = el(
        "button",
        `iw-swatch-btn ${c.id === chosenColor ? "is-selected" : ""}`,
      );
      btn.type = "button";
      btn.title = c.label;
      btn.style.background = c.hex;
      btn.onclick = () => {
        chosenColor = c.id;
        swatchRow
          .querySelectorAll(".iw-swatch-btn")
          .forEach((b) => b.classList.remove("is-selected"));
        btn.classList.add("is-selected");
      };
      swatchRow.appendChild(btn);
    }
    colorField.appendChild(swatchRow);
    formBox.appendChild(colorField);

    let chosenCurriculumId: string = MATH_CURRICULUM_ID;
    const trackField = el("div", "iw-field iw-track-field");
    trackField.appendChild(el("label", "", "Learning Track"));
    const trackRow = el("div", "iw-track-picker");
    trackRow.setAttribute("data-track-picker", "true");
    trackField.appendChild(trackRow);
    formBox.appendChild(trackField);

    const placementNote = el(
      "div",
      "iw-placement-note",
      "Professor Ares will run a quick Field Check at Survey Hall to match your Wildreach trail.",
    );
    const trackInfoBox = el("div", "iw-track-desc iw-hidden");
    formBox.append(placementNote, trackInfoBox);

    const syncTrackNotes = () => {
      const isMath = chosenCurriculumId === MATH_CURRICULUM_ID;
      placementNote.classList.toggle("iw-hidden", !isMath);
      trackInfoBox.classList.toggle("iw-hidden", isMath);
      if (!isMath) {
        const g = this.curriculumGraphs.find((x) => x.graphId === chosenCurriculumId);
        trackInfoBox.innerHTML = "";
        if (g) {
          trackInfoBox.appendChild(
            el("div", "iw-track-desc-title", describeCurriculumGraph(g)),
          );
          if (g.description) {
            trackInfoBox.appendChild(el("div", "iw-track-desc-body", g.description));
          }
        } else {
          trackInfoBox.appendChild(
            el(
              "div",
              "iw-track-desc-title",
              formatCurriculumLabel(chosenCurriculumId, this.curriculumGraphs),
            ),
          );
        }
      }
    };

    const renderTrackOptions = () => {
      trackRow.innerHTML = "";
      const graphs = this.curriculumGraphs.length
        ? this.curriculumGraphs
        : DEFAULT_CURRICULUM_GRAPHS;
      for (const g of graphs) {
        const btn = el(
          "button",
          `iw-track-btn${g.graphId === chosenCurriculumId ? " is-selected" : ""}`,
        ) as HTMLButtonElement;
        btn.type = "button";
        btn.setAttribute("data-track-choice", g.graphId);
        const titleSpan = el("span", "iw-track-btn-title", g.title);
        const subText =
          g.graphId === MATH_CURRICULUM_ID
            ? "Adaptive Math"
            : g.totalSubgraphs > 0
              ? `${g.readySubgraphs}/${g.totalSubgraphs} subgraphs`
              : `${g.topicCount} topics`;
        const subSpan = el("span", "iw-track-btn-sub", subText);
        btn.append(titleSpan, subSpan);
        btn.onclick = () => {
          chosenCurriculumId = g.graphId;
          renderTrackOptions();
        };
        trackRow.appendChild(btn);
      }

      if (this.cb.onGenerateCurriculumGraph) {
        const addBtn = el("button", "iw-track-btn is-add") as HTMLButtonElement;
        addBtn.type = "button";
        addBtn.setAttribute("data-open-new-graph", "true");
        addBtn.append(
          el("span", "iw-track-btn-title", "+ New Topic Graph"),
          el("span", "iw-track-btn-sub", "AI + your notes"),
        );
        addBtn.onclick = () => {
          openKnowledgeGraphModal(this.modalLayer, {
            mode: "create_graph",
            onGenerateGraph: (req) => this.cb.onGenerateCurriculumGraph!(req),
            onIngestFile: this.cb.onIngestLocalSourceFile,
            onCreated: (detail) => {
              const summary: CurriculumGraphSummary = {
                graphId: detail.graphId,
                title: detail.title,
                subject: detail.subject,
                description: detail.description,
                audience: detail.audience,
                builtIn: detail.builtIn,
                topicCount: detail.topicCount,
                readySubgraphs: detail.readySubgraphs,
                totalSubgraphs: detail.totalSubgraphs,
                masteryRules: detail.masteryRules,
                createdAt: detail.createdAt,
              };
              const exists = this.curriculumGraphs.some((x) => x.graphId === summary.graphId);
              this.curriculumGraphs = exists
                ? this.curriculumGraphs.map((x) =>
                    x.graphId === summary.graphId ? summary : x,
                  )
                : [...this.curriculumGraphs, summary];
              chosenCurriculumId = summary.graphId;
              renderTrackOptions();
            },
          });
        };
        trackRow.appendChild(addBtn);
      }
      syncTrackNotes();
    };
    renderTrackOptions();

    if (this.cb.onListCurriculumGraphs) {
      void this.cb
        .onListCurriculumGraphs()
        .then((fetched) => {
          if (this.profilePickerSeq !== pickerSeq || !fetched || fetched.length === 0) return;
          this.curriculumGraphs = fetched;
          renderTrackOptions();
          modal
            .querySelectorAll<HTMLElement>("[data-curriculum-badge]")
            .forEach((badge) => {
              const cid = badge.getAttribute("data-curriculum-badge") ?? undefined;
              badge.textContent = formatCurriculumLabel(cid, this.curriculumGraphs);
            });
        })
        .catch(() => {
          /* keep defaults */
        });
    }

    const setCreateFormOpen = (open: boolean) => {
      formBox.classList.toggle("iw-hidden", !open);
      if (newExplorerCard) {
        newExplorerCard.classList.toggle("is-active", open);
        newExplorerCard.setAttribute("aria-expanded", open ? "true" : "false");
      }
      if (open) {
        void formBox.offsetHeight;
        formBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        nameInput.focus({ preventScroll: true });
      }
    };

    if (newExplorerCard) {
      newExplorerCard.onclick = () => {
        const isCurrentlyHidden = formBox.classList.contains("iw-hidden");
        setCreateFormOpen(isCurrentlyHidden);
      };
    }

    const actionsRow = el("div", "iw-create-actions");
    if (hasExistingProfiles) {
      const cancelBtn = el("button", "iw-btn iw-btn-secondary", "Cancel");
      cancelBtn.type = "button";
      cancelBtn.setAttribute("data-cancel-create-profile", "true");
      cancelBtn.onclick = () => {
        setCreateFormOpen(false);
        newExplorerCard?.focus();
      };
      actionsRow.appendChild(cancelBtn);
    }

    const createBtn = el("button", "iw-btn iw-btn-emerald", "Start Adventure!");
    createBtn.type = "button";
    createBtn.style.flex = "1";
    createBtn.onclick = () => {
      const name = nameInput.value.trim() || "Explorer";
      const chosenGrade: GradeBand =
        chosenCurriculumId === MATH_CURRICULUM_ID ? "k1" : "g45";
      this.seenDemoTopics.clear();
      this.modalLayer.classList.add("iw-hidden");
      this.cb.onCreateProfile({
        name,
        cloakColor: chosenColor,
        gradeBand: chosenGrade,
        gender: chosenGender,
        curriculumId: chosenCurriculumId,
      });
    };
    nameInput.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        createBtn.click();
      }
    };
    actionsRow.appendChild(createBtn);
    formBox.appendChild(actionsRow);
    modal.appendChild(formBox);

    this.modalLayer.appendChild(modal);
  }

  private showCustomizeProfilePopover(
    profile: MonsterProfile,
    allProfiles: MonsterProfile[],
  ) {
    const existing = this.modalLayer.querySelector(".iw-customize-backdrop");
    if (existing) existing.remove();

    const backdrop = el("div", "iw-customize-backdrop");
    backdrop.setAttribute("data-customize-popover", "true");
    const box = el("div", "iw-customize-card");

    const head = el("div", "iw-customize-head");
    head.appendChild(el("h3", "iw-section-heading", "Customize Explorer"));
    const closeX = el("button", "iw-math-mini-btn", "Close");
    closeX.type = "button";
    closeX.onclick = () => backdrop.remove();
    head.appendChild(closeX);
    box.appendChild(head);

    const nameField = el("div", "iw-field");
    nameField.appendChild(el("label", "", "Explorer Name"));
    const nameInput = el("input", "iw-input") as HTMLInputElement;
    nameInput.value = profile.name;
    nameInput.placeholder = "Explorer name";
    nameInput.maxLength = 24;
    nameInput.setAttribute("data-customize-name", "true");
    nameInput.onkeydown = (e) => e.stopPropagation();
    nameField.appendChild(nameInput);
    box.appendChild(nameField);

    let chosenGender: PlayerGender = profile.gender === "girl" ? "girl" : "boy";
    const genderField = el("div", "iw-field");
    genderField.appendChild(el("label", "", "Explorer Style"));
    const genderRow = el("div", "iw-gender-row");
    const boyBtn = el(
      "button",
      `iw-gender-btn${chosenGender === "boy" ? " is-selected" : ""}`,
    );
    boyBtn.type = "button";
    boyBtn.setAttribute("data-customize-gender", "boy");
    boyBtn.innerHTML = `<span class="iw-gender-title">Boy</span>`;
    const girlBtn = el(
      "button",
      `iw-gender-btn${chosenGender === "girl" ? " is-selected" : ""}`,
    );
    girlBtn.type = "button";
    girlBtn.setAttribute("data-customize-gender", "girl");
    girlBtn.innerHTML = `<span class="iw-gender-title">Girl</span>`;
    boyBtn.onclick = () => {
      chosenGender = "boy";
      boyBtn.classList.add("is-selected");
      girlBtn.classList.remove("is-selected");
    };
    girlBtn.onclick = () => {
      chosenGender = "girl";
      girlBtn.classList.add("is-selected");
      boyBtn.classList.remove("is-selected");
    };
    genderRow.append(boyBtn, girlBtn);
    genderField.appendChild(genderRow);
    box.appendChild(genderField);

    let chosenColor: CloakColorId = profile.cloakColor;
    const colorField = el("div", "iw-field");
    colorField.appendChild(el("label", "", "Cloak Color"));
    const swatchRow = el("div", "iw-swatch-picker");
    for (const c of CLOAK_COLORS) {
      const btn = el(
        "button",
        `iw-swatch-btn${c.id === chosenColor ? " is-selected" : ""}`,
      );
      btn.type = "button";
      btn.title = c.label;
      btn.setAttribute("data-customize-cloak", c.id);
      btn.style.background = c.hex;
      btn.onclick = () => {
        chosenColor = c.id;
        swatchRow
          .querySelectorAll(".iw-swatch-btn")
          .forEach((b) => b.classList.remove("is-selected"));
        btn.classList.add("is-selected");
      };
      swatchRow.appendChild(btn);
    }
    colorField.appendChild(swatchRow);
    box.appendChild(colorField);

    let chosenCurriculumId = profile.curriculumId ?? MATH_CURRICULUM_ID;
    const trackField = el("div", "iw-field");
    trackField.appendChild(el("label", "", "Learning Track"));
    const trackSelect = el("select", "iw-input") as HTMLSelectElement;
    trackSelect.setAttribute("data-customize-curriculum", "true");
    const populateTrackOptions = (graphs: CurriculumGraphSummary[]) => {
      const list =
        graphs.length > 0
          ? graphs
          : [
              {
                graphId: MATH_CURRICULUM_ID,
                title: "Wildreach Math",
                topicCount: 122,
                readySubgraphs: 0,
                totalSubgraphs: 0,
              } as CurriculumGraphSummary,
            ];
      const hasCur = list.some((g) => g.graphId === chosenCurriculumId);
      const merged = hasCur
        ? list
        : [
            ...list,
            {
              graphId: chosenCurriculumId,
              title: formatCurriculumLabel(chosenCurriculumId, list),
              topicCount: 0,
              readySubgraphs: 0,
              totalSubgraphs: 0,
            } as CurriculumGraphSummary,
          ];
      trackSelect.innerHTML = "";
      for (const g of merged) {
        const opt = document.createElement("option");
        opt.value = g.graphId;
        opt.textContent =
          g.totalSubgraphs > 0
            ? `${g.title} (${g.readySubgraphs}/${g.totalSubgraphs} modules)`
            : `${g.title} (${g.topicCount} topics)`;
        if (g.graphId === chosenCurriculumId) opt.selected = true;
        trackSelect.appendChild(opt);
      }
    };
    populateTrackOptions(this.curriculumGraphs);
    if (this.curriculumGraphs.length === 0 && this.cb.onListCurriculumGraphs) {
      void this.cb.onListCurriculumGraphs().then((graphs) => {
        if (graphs.length > 0) {
          this.curriculumGraphs = graphs;
          populateTrackOptions(graphs);
        }
      });
    }
    trackSelect.onchange = () => {
      chosenCurriculumId = trackSelect.value || MATH_CURRICULUM_ID;
    };
    trackField.appendChild(trackSelect);
    trackField.appendChild(
      el(
        "div",
        "iw-track-switch-hint",
        "Progress is saved separately for each track, so switching never erases past mastery.",
      ),
    );
    box.appendChild(trackField);

    const actions = el("div", "iw-customize-actions");
    const cancelBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Cancel");
    cancelBtn.type = "button";
    cancelBtn.onclick = () => backdrop.remove();

    const saveBtn = el("button", "iw-btn iw-btn-emerald iw-btn-sm", "Save Changes");
    saveBtn.type = "button";
    saveBtn.setAttribute("data-customize-save", "true");
    saveBtn.onclick = () => {
      const updates = {
        name: nameInput.value.trim() || profile.name,
        cloakColor: chosenColor,
        gender: chosenGender,
        curriculumId: chosenCurriculumId,
      };
      backdrop.remove();
      const updatedList = allProfiles.map((item) =>
        item.profileId === profile.profileId
          ? { ...item, ...updates }
          : item,
      );
      this.showProfilePicker(updatedList);
      this.cb.onCustomizeProfile?.(profile, updates);
    };
    actions.append(cancelBtn, saveBtn);
    box.appendChild(actions);

    if (this.cb.onDeleteProfile) {
      const dangerZone = el("div", "iw-customize-danger");
      const dangerText = el(
        "span",
        "iw-customize-danger-text",
        "Want to remove this profile?",
      );
      const deleteBtn = el(
        "button",
        "iw-btn iw-btn-danger-outline iw-btn-sm",
        "Delete Profile",
      ) as HTMLButtonElement;
      deleteBtn.type = "button";
      deleteBtn.setAttribute("data-customize-delete", "true");
      deleteBtn.onclick = () => {
        backdrop.remove();
        this.showDeleteProfileConfirmModal(profile);
      };
      dangerZone.append(dangerText, deleteBtn);
      box.appendChild(dangerZone);
    }

    backdrop.onclick = (e) => {
      if (e.target === backdrop) backdrop.remove();
    };
    backdrop.appendChild(box);
    this.modalLayer.appendChild(backdrop);
    window.setTimeout(() => nameInput.focus(), 20);
  }

  private showDeleteProfileConfirmModal(profile: MonsterProfile) {
    const existing = this.modalLayer.querySelector(".iw-customize-backdrop");
    if (existing) existing.remove();

    const backdrop = el("div", "iw-customize-backdrop iw-delete-backdrop");
    backdrop.setAttribute("data-delete-confirm-modal", "true");
    const box = el("div", "iw-customize-card iw-delete-card");
    box.setAttribute("role", "alertdialog");
    box.setAttribute("aria-modal", "true");

    const head = el("div", "iw-customize-head iw-delete-head");
    const titleWrap = el("div", "iw-delete-title-wrap");
    titleWrap.innerHTML = `
      <span class="iw-delete-warn-badge" aria-hidden="true">!</span>
      <h3 class="iw-section-heading iw-delete-heading">ARE YOU REALLY SURE!?</h3>
    `;
    const closeX = el("button", "iw-math-mini-btn", "Close") as HTMLButtonElement;
    closeX.type = "button";
    head.append(titleWrap, closeX);
    box.appendChild(head);

    const warnCopy = el("p", "iw-delete-copy");
    warnCopy.innerHTML = `Deleting <strong>${escapeHtml(profile.name)}</strong> removes it from the explorer list and permanently erases all Wildlings, badges, quests, and math progress after 30 days.`;
    box.appendChild(warnCopy);

    const legacy = profile as MonsterProfile & {
      legacyMasteredCount?: number;
      legacyAttemptCount?: number;
    };
    const statsParts: string[] = [];
    if (profile.monsterCount > 0) {
      statsParts.push(
        `${profile.monsterCount} Wildling${profile.monsterCount === 1 ? "" : "s"}`,
      );
    }
    if ((profile.badgesCount ?? 0) > 0) {
      statsParts.push(
        `${profile.badgesCount} Badge${profile.badgesCount === 1 ? "" : "s"}`,
      );
    }
    if ((legacy.legacyMasteredCount ?? 0) > 0) {
      statsParts.push(`${legacy.legacyMasteredCount} topics mastered`);
    } else if ((legacy.legacyAttemptCount ?? 0) > 0) {
      statsParts.push(`${legacy.legacyAttemptCount} math solved`);
    }
    if (statsParts.length > 0) {
      const summary = el("div", "iw-delete-summary", statsParts.join(" · "));
      box.appendChild(summary);
    }

    const confirmField = el("div", "iw-field iw-delete-field");
    const confirmLabel = el("label", "");
    confirmLabel.innerHTML = `Type <span class="iw-delete-name-chip">${escapeHtml(profile.name)}</span> to confirm`;
    const confirmInput = el("input", "iw-input iw-delete-input") as HTMLInputElement;
    confirmInput.type = "text";
    confirmInput.placeholder = `Type ${profile.name}`;
    confirmInput.autocomplete = "off";
    confirmInput.spellcheck = false;
    confirmInput.maxLength = 64;
    confirmInput.setAttribute("data-delete-confirm-input", "true");
    confirmField.append(confirmLabel, confirmInput);
    box.appendChild(confirmField);

    const errorBanner = el("div", "iw-delete-error iw-hidden");
    errorBanner.setAttribute("data-delete-error", "true");
    box.appendChild(errorBanner);

    const actions = el("div", "iw-customize-actions iw-delete-actions");
    const keepBtn = el(
      "button",
      "iw-btn iw-btn-secondary iw-btn-sm",
      "Keep Profile",
    ) as HTMLButtonElement;
    keepBtn.type = "button";
    keepBtn.setAttribute("data-delete-cancel", "true");

    const confirmBtn = el(
      "button",
      "iw-btn iw-btn-danger iw-btn-sm",
      "Delete Profile",
    ) as HTMLButtonElement;
    confirmBtn.type = "button";
    confirmBtn.disabled = true;
    confirmBtn.setAttribute("data-delete-confirm-btn", "true");

    let deleting = false;
    const closeModal = () => {
      if (deleting) return;
      backdrop.remove();
    };
    closeX.onclick = closeModal;
    keepBtn.onclick = closeModal;

    const syncMatch = () => {
      if (deleting) return;
      const matches = doesDeleteConfirmationMatch(
        confirmInput.value,
        profile.name,
      );
      confirmBtn.disabled = !matches;
      errorBanner.classList.add("iw-hidden");
      errorBanner.textContent = "";
    };

    const submitDelete = async () => {
      if (deleting) return;
      const typed = confirmInput.value.trim();
      if (!doesDeleteConfirmationMatch(typed, profile.name)) {
        confirmBtn.disabled = true;
        return;
      }
      deleting = true;
      confirmBtn.disabled = true;
      keepBtn.disabled = true;
      closeX.disabled = true;
      confirmInput.disabled = true;
      confirmBtn.textContent = "Deleting...";
      errorBanner.classList.add("iw-hidden");
      try {
        await this.cb.onDeleteProfile?.(profile, typed);
        backdrop.remove();
      } catch (err) {
        deleting = false;
        keepBtn.disabled = false;
        closeX.disabled = false;
        confirmInput.disabled = false;
        confirmBtn.textContent = "Delete Profile";
        confirmBtn.disabled = !doesDeleteConfirmationMatch(
          confirmInput.value,
          profile.name,
        );
        errorBanner.textContent =
          err instanceof Error && err.message
            ? err.message
            : "Could not delete this profile right now.";
        errorBanner.classList.remove("iw-hidden");
      }
    };

    confirmInput.addEventListener("input", syncMatch);
    confirmInput.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        closeModal();
      } else if (e.key === "Enter" && !confirmBtn.disabled) {
        e.preventDefault();
        void submitDelete();
      }
    };
    confirmBtn.onclick = () => void submitDelete();

    actions.append(keepBtn, confirmBtn);
    box.appendChild(actions);

    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeModal();
    };
    backdrop.appendChild(box);
    this.modalLayer.appendChild(backdrop);
    window.setTimeout(() => confirmInput.focus(), 20);
  }

  showProfileDeletedNotice(profileName: string) {
    const existing = this.modalLayer.querySelector(".iw-customize-backdrop");
    if (existing) existing.remove();

    const backdrop = el("div", "iw-customize-backdrop iw-deleted-notice-backdrop");
    backdrop.setAttribute("data-profile-deleted-notice", "true");
    const box = el("div", "iw-customize-card iw-deleted-notice-card");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");

    const head = el("div", "iw-customize-head");
    const titleWrap = el("div", "iw-delete-title-wrap");
    titleWrap.innerHTML = `
      <span class="iw-deleted-ok-badge" aria-hidden="true">✓</span>
      <h3 class="iw-section-heading">Profile Deleted</h3>
    `;
    const closeX = el("button", "iw-math-mini-btn", "Close") as HTMLButtonElement;
    closeX.type = "button";
    head.append(titleWrap, closeX);
    box.appendChild(head);

    const msg = el("p", "iw-deleted-notice-copy");
    msg.innerHTML = `Profile <strong>${escapeHtml(profileName)}</strong> has been deleted and hidden from the explorer list.`;
    box.appendChild(msg);

    const note = el(
      "p",
      "iw-deleted-notice-note",
      "Just in case, it stays safely tucked away in the Parent menu for 30 days before it is permanently erased.",
    );
    box.appendChild(note);

    const actions = el("div", "iw-customize-actions");
    const okBtn = el(
      "button",
      "iw-btn iw-btn-teal iw-btn-sm",
      "Got It",
    ) as HTMLButtonElement;
    okBtn.type = "button";
    okBtn.setAttribute("data-profile-deleted-ok", "true");

    const closeNotice = () => backdrop.remove();
    closeX.onclick = closeNotice;
    okBtn.onclick = closeNotice;
    okBtn.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        closeNotice();
      }
    };
    actions.appendChild(okBtn);
    box.appendChild(actions);

    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeNotice();
    };
    backdrop.appendChild(box);
    this.modalLayer.appendChild(backdrop);
    window.setTimeout(() => okBtn.focus(), 20);
  }

  showStarterShrine(
    profileName: string,
    selected: MonsterSpeciesId = "emberfox",
  ) {
    this.selectedStarter = selected;
    this.setModeVisibility("starter");
    this.starterLayer.innerHTML = "";

    const header = el("div", "iw-starter-header iw-interactive");
    header.innerHTML = `
      <div class="iw-starter-title">Welcome, ${escapeHtml(profileName)}! Choose Your First Partner</div>
      <div class="iw-starter-sub">Professor Ares brought you to meet the three starters! Click a Wildling in the plaza or pick a card below.</div>
    `;

    const bottomCol = el("div", "iw-starter-bottom");

    const cards = el("div", "iw-starter-cards iw-interactive");
    for (const id of STARTER_SPECIES_IDS) {
      const sp = MONSTER_SPECIES[id];
      const th = ELEMENT_THEMES[sp.element];
      const card = el(
        "button",
        `iw-starter-card ${id === this.selectedStarter ? "is-selected" : ""}`,
      );
      card.type = "button";
      card.setAttribute("data-starter-id", id);
      card.style.setProperty("--starter-ring", th.portraitRing);
      card.innerHTML = `
        ${portraitHtml(id, "iw-starter-portrait", id === this.selectedStarter)}
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="font-family:var(--iw-font-display);font-size:18px;font-weight:700;color:var(--iw-ink);">${escapeHtml(sp.name)}</span>
            ${speciesElementsHtml(id, 11, false)}
          </div>
          <div style="font-size:12px;color:#b85814;font-weight:800;margin-top:2px;">${escapeHtml(sp.title)}</div>
          <div style="font-size:12px;color:var(--iw-ink-soft);font-weight:700;margin-top:5px;line-height:1.35;">${escapeHtml(sp.lore)}</div>
        </div>
      `;
      card.onclick = () => {
        this.selectedStarter = id;
        this.cb.onInspectStarter(id);
        this.showStarterShrine(profileName, id);
      };
      cards.appendChild(card);
    }

    const spSel = MONSTER_SPECIES[this.selectedStarter];
    const confirmBar = el("div", "iw-starter-confirm iw-interactive");
    const nickInput = el("input", "iw-input") as HTMLInputElement;
    nickInput.style.width = "210px";
    nickInput.style.padding = "8px 12px";
    nickInput.placeholder = `Nickname (${spSel.name})`;
    nickInput.maxLength = 24;
    const goBtn = el("button", "iw-btn iw-btn-emerald", `Choose ${spSel.name}!`);
    goBtn.type = "button";
    goBtn.setAttribute("data-confirm-starter", "true");
    goBtn.onclick = () => {
      this.cb.onConfirmStarter(this.selectedStarter, nickInput.value.trim());
    };
    confirmBar.append(nickInput, goBtn);

    bottomCol.append(cards, confirmBar);
    this.starterLayer.append(header, bottomCol);
  }

  updateExploreHud(
    state: MonsterSaveState,
    contextPrompt: string | null,
    soundMuted = false,
    worldInfo?: ExploreWorldHudInfo,
  ) {
    const swatch =
      CLOAK_COLORS.find((c) => c.id === state.cloakColor)?.hex ?? "#4d7c5d";
    const party = getPartyMonsters(state);
    const lead = party.find((m) => m.hp > 0) ?? party[0];
    const hasReadyDot = Boolean(worldInfo && worldInfo.readyQuestsCount > 0);
    const topLeftKey = `${state.name}|${swatch}|${party.length}|${lead?.speciesId ?? ""}|${hasReadyDot ? 1 : 0}`;
    if (topLeftKey !== this.lastTopLeftKey) {
      this.lastTopLeftKey = topLeftKey;
      this.topLeftPills.innerHTML = "";

      const profBtn = el("button", "iw-ivory-pill iw-ivory-btn");
      profBtn.type = "button";
      profBtn.innerHTML = `<span class="iw-swatch" style="background:${swatch}"></span><span>${escapeHtml(state.name)}</span><span class="iw-pill-subtag">Switch</span>`;
      profBtn.onclick = () => this.cb.onSwitchProfile();

      const partyBtn = el("button", "iw-ivory-pill iw-ivory-btn");
      partyBtn.type = "button";
      partyBtn.setAttribute("data-open-party", "true");
      partyBtn.title = "Open Party Menu [P]";
      partyBtn.innerHTML = `${lead ? `<span class="iw-pill-avatar"><img src="${portraitUrl(lead.speciesId)}" alt="${escapeHtml(MONSTER_SPECIES[lead.speciesId].name)}" /></span>` : UI_ICONS.party(19)}<span class="iw-counter-val">${party.length}/${MAX_PARTY_SIZE}</span><span class="iw-counter-lbl">Party</span>`;
      partyBtn.onclick = () => this.cb.onOpenParty();

      const mapBtn = el("button", "iw-ivory-pill iw-ivory-btn");
      mapBtn.type = "button";
      mapBtn.setAttribute("data-open-map", "true");
      mapBtn.title = "Open Wildreach World Map [M]";
      mapBtn.innerHTML = `${UI_ICONS.map(19)}<span class="iw-counter-lbl">Map</span>`;
      mapBtn.onclick = () => this.cb.onOpenMap();

      const menuBtn = el("button", "iw-ivory-pill iw-ivory-btn iw-menu-pill");
      menuBtn.type = "button";
      menuBtn.setAttribute("data-open-menu", "true");
      menuBtn.title = "Open Explorer Menu [Tab / Esc]";
      const readyDot = hasReadyDot
        ? `<span class="iw-ready-dot" title="Reward Ready!"></span>`
        : "";
      menuBtn.innerHTML = `${UI_ICONS.pack(19)}<span class="iw-counter-lbl">Menu</span>${readyDot}`;
      menuBtn.onclick = () => this.cb.onOpenMenu();

      this.topLeftPills.append(profBtn, partyBtn, mapBtn, menuBtn);
    }

    const musicMuted = Boolean(worldInfo?.musicMuted);
    const topRightKey = `${musicMuted ? 1 : 0}|${soundMuted ? 1 : 0}`;
    if (topRightKey !== this.lastTopRightKey) {
      this.lastTopRightKey = topRightKey;
      this.topRightPills.innerHTML = "";
      const ideaBtn = el("button", "iw-ivory-pill iw-ivory-btn iw-icon-pill iw-idea-pill");
      ideaBtn.type = "button";
      ideaBtn.setAttribute("data-open-idea", "true");
      ideaBtn.title = "Send an Idea to Dad and Ares";
      ideaBtn.innerHTML = `${UI_ICONS.sparkle(17)}<span>Idea</span>`;
      ideaBtn.onclick = () => this.cb.onOpenIdea?.();

      let curMusicMuted = musicMuted;
      let curSoundMuted = soundMuted;
      const musicBtn = el("button", "iw-ivory-pill iw-ivory-btn iw-icon-pill");
      musicBtn.type = "button";
      musicBtn.setAttribute("data-toggle-music", "true");
      const renderMusic = (muted: boolean) => {
        musicBtn.title = muted ? "Unmute Background Music" : "Mute Background Music";
        musicBtn.innerHTML = `${muted ? UI_ICONS.musicOff(18) : UI_ICONS.musicOn(18)}<span>${muted ? "Music Off" : "Music"}</span>`;
      };
      renderMusic(curMusicMuted);
      musicBtn.onclick = () => {
        curMusicMuted = this.cb.onToggleMusic();
        renderMusic(curMusicMuted);
        this.lastTopRightKey = `${curMusicMuted ? 1 : 0}|${curSoundMuted ? 1 : 0}`;
      };

      const soundBtn = el("button", "iw-ivory-pill iw-ivory-btn iw-icon-pill");
      soundBtn.type = "button";
      soundBtn.title = curSoundMuted ? "Unmute Sound" : "Mute Sound";
      const renderSound = (muted: boolean) => {
        soundBtn.innerHTML = `${muted ? UI_ICONS.soundOff(18) : UI_ICONS.soundOn(18)}<span>${muted ? "Muted" : "Sound"}</span>`;
      };
      renderSound(curSoundMuted);
      soundBtn.onclick = () => {
        curSoundMuted = this.cb.onToggleSound();
        renderSound(curSoundMuted);
        this.lastTopRightKey = `${curMusicMuted ? 1 : 0}|${curSoundMuted ? 1 : 0}`;
      };

      this.topRightPills.append(ideaBtn, musicBtn, soundBtn);
    }

    // Compact Sub-Area & Active Objective Strip
    const ti = worldInfo?.readyTurnInSummary;
    const worldStripKey = worldInfo
      ? `${worldInfo.areaLabel}|${worldInfo.objectiveTitle}|${worldInfo.objectiveDetail}|${ti ? `${ti.count}:${ti.npcName}:${ti.shortLocation}:${ti.portraitId ?? ""}` : ""}`
      : "";
    if (worldStripKey !== this.lastWorldStripKey) {
      this.lastWorldStripKey = worldStripKey;
      this.worldStrip.innerHTML = "";
      if (worldInfo) {
        const areaChip = el("div", "iw-area-chip");
        areaChip.setAttribute("data-area-label", worldInfo.areaLabel);
        areaChip.innerHTML = `<span class="iw-area-dot"></span><span>${escapeHtml(worldInfo.areaLabel)}</span>`;
        const objBtn = el("button", "iw-objective-chip");
        objBtn.type = "button";
        objBtn.innerHTML = `${UI_ICONS.quest(15)}<span><strong>${escapeHtml(worldInfo.objectiveTitle)}:</strong> ${escapeHtml(worldInfo.objectiveDetail)}</span>`;
        objBtn.onclick = () => this.cb.onOpenQuestJournal();
        this.worldStrip.append(areaChip, objBtn);

        if (ti && ti.count > 0) {
          const turnInBtn = el("button", "iw-turnin-chip");
          turnInBtn.type = "button";
          turnInBtn.setAttribute("data-turnin-banner", "true");
          const extra = ti.count > 1 ? ` (+${ti.count - 1} more)` : "";
          const avatarHtml = ti.portraitId
            ? `<span class="iw-turnin-avatar"><img src="${npcPortraitUrl(ti.portraitId)}" alt="${escapeHtml(ti.npcName)}" /></span>`
            : `<span class="iw-turnin-bang">!</span>`;
          turnInBtn.innerHTML = `${avatarHtml}<span><strong>Turn In Ready:</strong> Visit ${escapeHtml(ti.npcName)} in ${escapeHtml(ti.shortLocation)}${escapeHtml(extra)}</span>`;
          turnInBtn.onclick = () => this.cb.onOpenQuestJournal();
          this.worldStrip.appendChild(turnInBtn);
        }
      }
    }

    if (contextPrompt) {
      if (this.touch) this.promptChip.textContent = contextPrompt.replace(/^\[E\] /, "");
      else this.promptChip.innerHTML = formatContextPromptHtml(contextPrompt);
      this.promptChip.classList.remove("iw-hidden");
    } else {
      this.promptChip.classList.add("iw-hidden");
    }
  }

  isPartyOpen(): boolean {
    return !this.partyLayer.classList.contains("iw-hidden");
  }

  hasPartyRenamePopover(): boolean {
    return this.partyLayer.querySelector(".iw-rename-backdrop") !== null;
  }

  closePartyRenamePopover(): boolean {
    const existing = this.partyLayer.querySelector(".iw-rename-backdrop");
    if (!existing) return false;
    existing.remove();
    return true;
  }

  private cleanupPartyDrag() {
    if (this.partyDragCleanup) {
      const fn = this.partyDragCleanup;
      this.partyDragCleanup = null;
      fn();
    }
  }

  closePartyMenu() {
    this.cleanupPartyDrag();
    this.pendingSwapPopIds = [];
    this.partyLayer.classList.add("iw-hidden");
    this.partyLayer.innerHTML = "";
    const onClose = this.onPartyMenuClose;
    this.onPartyMenuClose = null;
    onClose?.();
  }

  showPartyMenu(
    state: MonsterSaveState,
    opts?: {
      mode?: "explore" | "battle";
      canManageRoster?: boolean;
      onRest?: () => void;
      activeBattleId?: string;
      mustChoose?: boolean;
      freeSwitch?: boolean;
      onBattlePick?: (monsterId: string) => void;
      onClose?: () => void;
    },
  ) {
    this.cleanupPartyDrag();
    this.onPartyMenuClose = opts?.onClose ?? null;
    const popIds = new Set(this.pendingSwapPopIds);
    this.pendingSwapPopIds = [];

    const mode = opts?.mode ?? "explore";
    const party = getPartyMonsters(state);
    const camp = state.monsters.filter((m) => !m.inParty);
    const canDrag = mode === "explore" && party.length > 1;

    this.partyLayer.innerHTML = "";
    this.partyLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal iw-party-modal");
    const head = el("div", "iw-party-head");
    const headLeft = el("div");
    headLeft.innerHTML = `
      <div class="iw-brand-badge">${UI_ICONS.party(16)}<span>${mode === "battle" ? (opts?.mustChoose ? "Choose Your Next Wildling" : opts?.freeSwitch ? "Free Switch" : "Switching uses your turn") : `Active Party · ${party.length} / ${MAX_PARTY_SIZE}`}</span></div>
      ${mode === "explore" ? `<div class="iw-brand-badge">${UI_ICONS.berry(16)}<span>XP Berries: ${state.xpBerries}</span></div>` : ""}
      <h2 class="iw-title" style="font-size:25px;">${mode === "battle" ? "Switch Wildling" : "Your Wildling Party"}</h2>
      ${canDrag ? `<p class="iw-party-drag-hint">Drag cards to swap positions (Slot 1 leads)</p>` : ""}
    `;
    head.appendChild(headLeft);

    if (mode === "explore" && opts?.onRest) {
      const rest = el("button", "iw-btn iw-btn-emerald iw-btn-sm", "Rest and Heal");
      rest.type = "button";
      rest.onclick = () => {
        this.closePartyMenu();
        opts.onRest?.();
      };
      head.appendChild(rest);
    }
    if (!opts?.mustChoose) {
      const closeBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Close");
      closeBtn.type = "button";
      closeBtn.setAttribute("data-close-party", "true");
      closeBtn.onclick = () => this.closePartyMenu();
      head.appendChild(closeBtn);
    }
    modal.appendChild(head);
    if (mode === "explore" && !opts?.canManageRoster) {
      modal.appendChild(el("p", "iw-pill-subtag", "Visit town or a campfire to change your party."));
    }

    const grid = el("div", "iw-party-grid");
    for (let slot = 0; slot < MAX_PARTY_SIZE; slot++) {
      const mon = party.find((m) => m.partySlot === slot) ?? party[slot];
      if (!mon || (mon.partySlot !== null && mon.partySlot !== slot)) {
        const empty = el("div", "iw-party-card is-empty");
        empty.innerHTML = `${UI_ICONS.orb(22)}<span>Slot ${slot + 1} · Empty</span>`;
        grid.appendChild(empty);
        continue;
      }

      const sp = MONSTER_SPECIES[mon.speciesId];
      const isLead = mon.partySlot === 0;
      const isActiveBattle = mode === "battle" && mon.id === opts?.activeBattleId;
      const fainted = mon.hp <= 0;
      const ratio = mon.hp / Math.max(1, mon.maxHp);
      const nextXp = monsterXpForNextLevel(mon.level);
      const xpPct = Math.min(100, Math.round((mon.xp / Math.max(1, nextXp)) * 100));
      const moves = getActiveMonsterMoves(mon);
      const nextMove = getNextLockedMove(mon.speciesId, mon.level);

      const card = el(
        "div",
        `iw-party-card${isLead || isActiveBattle ? " is-lead" : ""}${fainted ? " is-fainted" : ""}${canDrag ? " is-draggable" : ""}${popIds.has(mon.id) ? " is-just-swapped" : ""}`,
      );
      card.dataset.partySlot = String(slot);
      card.dataset.monsterId = mon.id;
      if (popIds.has(mon.id)) {
        card.addEventListener("animationend", () => card.classList.remove("is-just-swapped"), {
          once: true,
        });
      }
      card.innerHTML = `
        <div class="iw-party-card-top">
          ${canDrag ? `<span class="iw-party-drag-grip" aria-hidden="true" title="Drag to swap"><svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor"><circle cx="2.5" cy="2.5" r="1.4"/><circle cx="7.5" cy="2.5" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13.5" r="1.4"/><circle cx="7.5" cy="13.5" r="1.4"/></svg></span>` : ""}
          ${portraitHtml(mon.speciesId, "iw-party-card-avatar", isLead || isActiveBattle)}
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="display:inline-flex;align-items:center;gap:5px;font-family:var(--iw-font-display);font-size:17px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ${isLead ? UI_ICONS.crown(14) : ""}
                <span>${escapeHtml(monsterDisplayName(mon))}</span>
              </span>
              ${speciesElementsHtml(mon.speciesId, 11)}
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:2px;font-family:var(--iw-font-display);font-size:12px;color:var(--iw-ink-soft);">
              <span>Lv. ${mon.level} · ${escapeHtml(sp.name)}</span>
              <span class="iw-num">${mon.hp}/${mon.maxHp} HP</span>
            </div>
            <div class="iw-hp-track" style="height:9px;margin-top:4px;">
              <div class="iw-hp-fill ${hpClass(ratio)}" style="width:${Math.round(ratio * 100)}%"></div>
            </div>
            <div class="iw-battle-xp-row">
              <span class="iw-xp-tag">EXP</span>
              <div class="iw-battle-xp-track">
                <div class="iw-battle-xp-fill" style="width:${xpPct}%"></div>
              </div>
              <span style="font-size:10.5px;font-weight:800;color:var(--iw-ink-muted);font-variant-numeric:tabular-nums;">${mon.xp}/${nextXp}</span>
            </div>
          </div>
        </div>
        <div class="iw-party-card-moves">
          ${moves.map((mv) => moveChipHtml(mv)).join("")}
          ${nextMove ? `<span class="iw-move-chip is-locked-move">Next: Lv.${nextMove.learnLevel}</span>` : ""}
        </div>
      `;

      const actRow = el("div", "iw-party-card-actions");
      if (mode === "battle") {
        const sendBtn = el(
          "button",
          `iw-btn iw-btn-sm ${isActiveBattle || fainted ? "iw-btn-secondary" : "iw-btn-emerald"}`,
          isActiveBattle ? "In Battle" : fainted ? "Fainted" : "Send Out!",
        );
        sendBtn.type = "button";
        sendBtn.disabled = isActiveBattle || fainted;
        sendBtn.onclick = () => {
          this.onPartyMenuClose = null;
          this.closePartyMenu();
          opts?.onBattlePick?.(mon.id);
        };
        actRow.appendChild(sendBtn);
      } else {
        if (isLead) {
          actRow.appendChild(
            el("span", "iw-pill-subtag", "Lead Wildling"),
          );
        }
        if (tonicCount(state) > 0 && mon.hp < mon.maxHp) {
          const tonicBtn = el("button", "iw-btn iw-btn-emerald iw-btn-sm");
          tonicBtn.type = "button";
          tonicBtn.innerHTML = `${UI_ICONS.tonic(14)}<span>Heal (${tonicCount(state)})</span>`;
          tonicBtn.onclick = () => this.cb.onUseTonicFromParty(mon.id);
          actRow.appendChild(tonicBtn);
        }
        if (state.xpBerries > 0) {
          const berryBtn = el("button", "iw-btn iw-btn-teal iw-btn-sm");
          berryBtn.type = "button";
          berryBtn.innerHTML = `${UI_ICONS.berry(14)}<span>+${xpBerryAmount(mon.level)} XP</span>`;
          berryBtn.onclick = () => this.cb.onFeedBerryFromParty(mon.id);
          actRow.appendChild(berryBtn);
        }
        const pendingEvo = getPendingEvolution(mon);
        if (pendingEvo) {
          const evoBtn = el("button", "iw-btn iw-btn-evolve iw-btn-sm");
          evoBtn.type = "button";
          evoBtn.setAttribute("data-evolve-monster", mon.id);
          evoBtn.innerHTML = `${UI_ICONS.sparkle(14)}<span>Evolve!</span>`;
          evoBtn.onclick = () => this.cb.onEvolveFromParty(mon.id);
          actRow.appendChild(evoBtn);
        }
        if (opts?.canManageRoster && party.length > 1) {
          const campBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Move to Camp");
          campBtn.type = "button";
          campBtn.onclick = () => this.cb.onSwapPartySlot(mon.id, null);
          actRow.appendChild(campBtn);
        }
        const renameBtn = el(
          "button",
          "iw-btn iw-btn-secondary iw-btn-sm iw-party-rename-btn",
          "Rename",
        );
        renameBtn.type = "button";
        renameBtn.setAttribute("data-rename-monster", mon.id);
        renameBtn.onclick = () => this.showPartyRenamePopover(mon);
        actRow.appendChild(renameBtn);
      }
      card.appendChild(actRow);
      grid.appendChild(card);
    }
    modal.appendChild(grid);
    if (canDrag) {
      this.attachPartyCardDrag(modal, grid);
    }

    if (mode === "explore" && camp.length > 0) {
      const campBox = el("div", "iw-camp-section");
      campBox.appendChild(
        el("h3", "iw-section-heading", `Meadow Camp (${camp.length})`),
      );
      const campGrid = el("div", "iw-camp-grid");
      const usedSlots = new Set(party.map((m) => m.partySlot));
      const freeSlot =
        Array.from({ length: MAX_PARTY_SIZE }, (_, i) => i).find(
          (s) => !usedSlots.has(s),
        ) ?? null;

      for (const mon of camp) {
        const sp = MONSTER_SPECIES[mon.speciesId];
        const row = el("div", "iw-party-card");
        row.style.padding = "8px 10px";
        row.innerHTML = `
          <div class="iw-party-card-top">
            ${portraitHtml(mon.speciesId, "iw-bestiary-thumb")}
            <div style="flex:1;min-width:0;">
              <div style="font-family:var(--iw-font-display);font-size:14.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(monsterDisplayName(mon))}</div>
              <div style="font-size:11.5px;font-weight:700;color:var(--iw-ink-soft);">Lv.${mon.level} · ${escapeHtml(sp.name)}</div>
            </div>
          </div>
        `;
        const addBtn = el(
          "button",
          "iw-btn iw-btn-emerald iw-btn-sm",
          freeSlot !== null ? "Add to Party" : "Swap Into Slot 6",
        );
        addBtn.type = "button";
        addBtn.disabled = !opts?.canManageRoster;
        if (addBtn.disabled) addBtn.title = "Visit town or a campfire to change your party.";
        addBtn.onclick = () =>
          this.cb.onSwapPartySlot(mon.id, freeSlot !== null ? freeSlot : MAX_PARTY_SIZE - 1);
        const campActs = el("div", "iw-party-card-actions");
        campActs.appendChild(addBtn);
        if (getPendingEvolution(mon)) {
          const evoBtn = el("button", "iw-btn iw-btn-evolve iw-btn-sm");
          evoBtn.type = "button";
          evoBtn.setAttribute("data-evolve-monster", mon.id);
          evoBtn.innerHTML = `${UI_ICONS.sparkle(14)}<span>Evolve!</span>`;
          evoBtn.onclick = () => this.cb.onEvolveFromParty(mon.id);
          campActs.appendChild(evoBtn);
        }
        const renameBtn = el(
          "button",
          "iw-btn iw-btn-secondary iw-btn-sm iw-party-rename-btn",
          "Rename",
        );
        renameBtn.type = "button";
        renameBtn.setAttribute("data-rename-monster", mon.id);
        renameBtn.onclick = () => this.showPartyRenamePopover(mon);
        campActs.appendChild(renameBtn);
        row.appendChild(campActs);
        campGrid.appendChild(row);
      }
      campBox.appendChild(campGrid);
      modal.appendChild(campBox);
    }

    this.partyLayer.appendChild(modal);
  }

  private attachPartyCardDrag(modal: HTMLElement, grid: HTMLElement) {
    let activeCleanup: (() => void) | null = null;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (this.hasPartyRenamePopover()) return;
      const target = e.target as Element | null;
      if (!target || target.closest("button, input, a")) return;
      const card = target.closest<HTMLElement>(".iw-party-card[data-party-slot]");
      if (!card || !grid.contains(card)) return;

      const draggedSlot = Number(card.dataset.partySlot);
      const draggedMonsterId = card.dataset.monsterId;
      if (!Number.isFinite(draggedSlot) || !draggedMonsterId) return;

      activeCleanup?.();

      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      const rect = card.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;

      let dragging = false;
      let ghost: HTMLElement | null = null;
      let hoveredCard: HTMLElement | null = null;
      let hoveredSlot: number | null = null;
      let hoveredMonsterId: string | null = null;

      const clearHovered = () => {
        if (hoveredCard) {
          hoveredCard.classList.remove("is-swap-target");
          hoveredCard.querySelector(".iw-party-swap-pill")?.remove();
          hoveredCard = null;
        }
        hoveredSlot = null;
        hoveredMonsterId = null;
      };

      const finish = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerCancel);
        window.removeEventListener("keydown", onKeyDown, true);
        clearHovered();
        if (ghost) {
          ghost.remove();
          ghost = null;
        }
        card.classList.remove("is-dragging-source");
        modal.classList.remove("is-dragging-party");
        this.partyLayer.classList.remove("is-dragging-party");
        if (activeCleanup === finish) {
          activeCleanup = null;
        }
      };

      const onPointerMove = (mv: PointerEvent) => {
        if (mv.pointerId !== pointerId) return;
        const dx = mv.clientX - startX;
        const dy = mv.clientY - startY;
        if (!dragging) {
          if (Math.hypot(dx, dy) <= 6) return;
          dragging = true;
          grid
            .querySelectorAll(".iw-party-card.is-just-swapped")
            .forEach((el) => el.classList.remove("is-just-swapped"));
          modal.classList.add("is-dragging-party");
          this.partyLayer.classList.add("is-dragging-party");
          ghost = card.cloneNode(true) as HTMLElement;
          ghost.classList.remove("is-just-swapped", "is-swap-target", "is-dragging-source");
          ghost.classList.add("iw-party-drag-ghost");
          ghost.removeAttribute("data-party-slot");
          ghost.removeAttribute("data-monster-id");
          ghost.style.width = `${rect.width}px`;
          ghost.style.height = `${rect.height}px`;
          ghost.style.left = `${mv.clientX - offsetX}px`;
          ghost.style.top = `${mv.clientY - offsetY}px`;
          this.partyLayer.appendChild(ghost);
          card.classList.add("is-dragging-source");
        }

        if (ghost) {
          ghost.style.left = `${mv.clientX - offsetX}px`;
          ghost.style.top = `${mv.clientY - offsetY}px`;
        }

        let hit: HTMLElement | null = null;
        const candidates = grid.querySelectorAll<HTMLElement>(".iw-party-card[data-party-slot]");
        for (const candidate of candidates) {
          const slotNum = Number(candidate.dataset.partySlot);
          if (!Number.isFinite(slotNum) || slotNum === draggedSlot) continue;
          const r = candidate.getBoundingClientRect();
          if (
            mv.clientX >= r.left &&
            mv.clientX <= r.right &&
            mv.clientY >= r.top &&
            mv.clientY <= r.bottom
          ) {
            hit = candidate;
            break;
          }
        }

        if (hit !== hoveredCard) {
          clearHovered();
          if (hit) {
            hoveredCard = hit;
            hoveredSlot = Number(hit.dataset.partySlot);
            hoveredMonsterId = hit.dataset.monsterId ?? null;
            hoveredCard.classList.add("is-swap-target");
            hoveredCard.appendChild(el("span", "iw-party-swap-pill", "Swap!"));
          }
        }
      };

      const onPointerUp = (up: PointerEvent) => {
        if (up.pointerId !== pointerId) return;
        const didDrag = dragging;
        const targetSlot = hoveredSlot;
        const targetMonId = hoveredMonsterId;
        finish();
        if (didDrag && targetSlot !== null && targetSlot !== draggedSlot) {
          this.pendingSwapPopIds = targetMonId
            ? [draggedMonsterId, targetMonId]
            : [draggedMonsterId];
          this.cb.onSwapPartySlot(draggedMonsterId, targetSlot);
        }
      };

      const onPointerCancel = (cancel: PointerEvent) => {
        if (cancel.pointerId !== pointerId) return;
        finish();
      };

      const onKeyDown = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key === "Escape" && dragging) {
          keyEvent.preventDefault();
          keyEvent.stopImmediatePropagation();
          finish();
        }
      };

      activeCleanup = finish;
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);
      window.addEventListener("keydown", onKeyDown, true);
    };

    grid.addEventListener("pointerdown", onPointerDown);
    this.partyDragCleanup = () => {
      activeCleanup?.();
      grid.removeEventListener("pointerdown", onPointerDown);
    };
  }

  private showPartyRenamePopover(monster: OwnedMonster) {
    this.closePartyRenamePopover();

    const sp = MONSTER_SPECIES[monster.speciesId];
    const backdrop = el("div", "iw-customize-backdrop iw-rename-backdrop");
    backdrop.setAttribute("data-party-rename-popover", "true");
    const box = el("div", "iw-customize-card iw-rename-card");

    const closePopover = () => {
      backdrop.remove();
    };

    const head = el("div", "iw-customize-head");
    const preview = el("div", "iw-rename-preview");
    preview.innerHTML = `
      ${portraitHtml(monster.speciesId, "iw-rename-avatar")}
      <div class="iw-rename-meta">
        <h3 class="iw-section-heading">Rename Wildling</h3>
        <div class="iw-rename-species">Lv. ${monster.level} · ${escapeHtml(sp.name)}</div>
      </div>
    `;
    head.appendChild(preview);
    const closeX = el("button", "iw-math-mini-btn", "Close");
    closeX.type = "button";
    closeX.onclick = closePopover;
    head.appendChild(closeX);
    box.appendChild(head);

    const field = el("div", "iw-field");
    field.appendChild(el("label", "", "Nickname"));
    const input = el("input", "iw-input") as HTMLInputElement;
    input.type = "text";
    input.maxLength = 24;
    input.placeholder = sp.name;
    input.value = monster.nickname ?? "";
    input.setAttribute("data-party-rename-input", "true");
    field.appendChild(input);
    field.appendChild(
      el("div", "iw-rename-hint", `Leave blank to use ${sp.name}.`),
    );
    box.appendChild(field);

    const submit = () => {
      const nextNickname = input.value.trim();
      closePopover();
      this.cb.onRenameFromParty?.(monster.id, nextNickname);
    };

    input.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        submit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        closePopover();
      }
    };

    backdrop.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        closePopover();
      }
    };

    const actions = el("div", "iw-customize-actions");
    const cancelBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Cancel");
    cancelBtn.type = "button";
    cancelBtn.setAttribute("data-party-rename-cancel", "true");
    cancelBtn.onclick = closePopover;

    const saveBtn = el("button", "iw-btn iw-btn-emerald iw-btn-sm", "Save");
    saveBtn.type = "button";
    saveBtn.setAttribute("data-party-rename-save", "true");
    saveBtn.onclick = submit;

    actions.append(cancelBtn, saveBtn);
    box.appendChild(actions);

    backdrop.onclick = (e) => {
      if (e.target === backdrop) closePopover();
    };
    backdrop.appendChild(box);
    this.partyLayer.appendChild(backdrop);
    window.setTimeout(() => {
      input.focus();
      input.select();
    }, 20);
  }

  spawnDamagePopup(opts: {
    x: number;
    y: number;
    damage: number;
    heavy?: boolean;
    isCrit?: boolean;
    effectiveness?: "super" | "normal" | "resist";
    customTag?: string;
  }) {
    const pop = el("div", "iw-dmg-popup");
    if (opts.heavy) pop.classList.add("is-heavy");
    if (opts.isCrit) pop.classList.add("is-crit");
    if (opts.effectiveness === "super") pop.classList.add("is-super");
    pop.style.left = `${Math.round(opts.x)}px`;
    pop.style.top = `${Math.round(opts.y)}px`;

    const num = el("div", "iw-dmg-num", `-${opts.damage}`);
    pop.appendChild(num);

    const tags: string[] = [];
    if (opts.customTag) tags.push(opts.customTag);
    if (opts.isCrit) tags.push("CRITICAL!");
    if (opts.effectiveness === "super") tags.push("SUPER EFFECTIVE!");
    else if (opts.effectiveness === "resist") tags.push("RESISTED");
    if (tags.length > 0) {
      pop.appendChild(el("div", "iw-dmg-tag", tags.join(" · ")));
    }
    this.root.appendChild(pop);
    window.setTimeout(() => pop.remove(), 1120);
  }

  pulseBattleCard(side: "player" | "wild") {
    this.hitSidePulse = { side, at: performance.now() };
  }

  resetBattleHpGhosts() {
    this.lastPlayerHpPct = 100;
    this.lastWildHpPct = 100;
    this.hitSidePulse = null;
  }

  /** Aligns battle HP cards with actual screen sides (left creature = left card, right creature = right card) */
  setBattleHudSwapped(swapped: boolean) {
    this.battleHudSwapped = swapped;
    this.battleLayer.classList.toggle("iw-battle-hud--swapped", swapped);
  }

  isBattleHudSwapped(): boolean {
    return this.battleHudSwapped;
  }

  getBattleCardRects(): {
    playerLeft: number | null;
    wildLeft: number | null;
    swapped: boolean;
  } {
    const pEl = this.battleLayer.querySelector<HTMLElement>(".iw-status-player");
    const wEl = this.battleLayer.querySelector<HTMLElement>(".iw-status-wild");
    return {
      playerLeft: pEl ? Math.round(pEl.getBoundingClientRect().left) : null,
      wildLeft: wEl ? Math.round(wEl.getBoundingClientRect().left) : null,
      swapped: this.battleHudSwapped,
    };
  }

  renderBattleHud(b: BattleHudState) {
    this.setModeVisibility("battle");
    this.battleLayer.innerHTML = "";

    const wildSp = MONSTER_SPECIES[b.wildSpeciesId];
    const wildRatio = b.wildHp / Math.max(1, b.wildMaxHp);
    const wildPct = Math.round(wildRatio * 100);
    const wildGhostStart = Math.max(wildPct, this.lastWildHpPct);
    const pRatio = b.player.hp / Math.max(1, b.player.maxHp);
    const pPct = Math.round(pRatio * 100);
    const pGhostStart = Math.max(pPct, this.lastPlayerHpPct);

    const now = performance.now();
    const shakePlayer =
      this.hitSidePulse?.side === "player" && now - this.hitSidePulse.at < 420;
    const shakeWild =
      this.hitSidePulse?.side === "wild" && now - this.hitSidePulse.at < 420;

    const topRow = el("div", "iw-battle-top");

    // Player status plaque (left by default, mirrored cleanly when swapped)
    const pWrap = el("div", "iw-status-wrap is-left");
    const pCard = el(
      "div",
      `iw-status-card iw-status-player iw-interactive${shakePlayer ? " iw-card-hit" : ""}`,
    );
    const pNextXp = monsterXpForNextLevel(b.player.level);
    const pXpPct = Math.min(100, Math.round((b.player.xp / Math.max(1, pNextXp)) * 100));
    const pStatusHtml = (b.playerStatusBadges ?? [])
      .map((tag) => `<span class="iw-battle-status-chip">${escapeHtml(tag)}</span>`)
      .join("");
    pCard.innerHTML = `
      ${portraitHtml(b.player.speciesId, "iw-battle-portrait")}
      <div class="iw-status-body">
        <div class="iw-status-head">
          <span class="iw-status-name">${escapeHtml(monsterDisplayName(b.player))}</span>
          ${speciesElementsHtml(b.player.speciesId, 11, !b.busy && !b.victoryBanner)}
        </div>
        <div class="iw-status-lv" data-battle-lv="true">Lv. ${b.player.level}${pStatusHtml}</div>
        <div class="iw-battle-hp-row">
          <div class="iw-hp-track iw-battle-hp-track">
            <div class="iw-hp-ghost" data-ghost="player" style="width:${pGhostStart}%"></div>
            <div class="iw-hp-fill ${hpClass(pRatio)}" data-battle-hp-fill="true" style="width:${pPct}%"></div>
          </div>
          <span class="iw-hp-num" data-battle-hp-num="true">${b.player.hp}/${b.player.maxHp}</span>
        </div>
        <div class="iw-battle-xp-row">
          <span class="iw-xp-tag">EXP</span>
          <div class="iw-battle-xp-track">
            <div class="iw-battle-xp-fill" data-battle-xp-fill="true" style="width:${pXpPct}%"></div>
          </div>
          <span class="iw-xp-num" data-battle-xp-text="true">${b.player.xp}/${pNextXp}</span>
        </div>
      </div>
    `;
    pWrap.appendChild(pCard);
    if (b.streak > 0) {
      pWrap.appendChild(
        el("div", "iw-ribbon-tag iw-ribbon-streak", `Streak ×${b.streak}`),
      );
    }

    // Wild or Trainer opponent status plaque
    const wWrap = el("div", "iw-status-wrap is-right");
    const wCard = el(
      "div",
      `iw-status-card iw-status-wild iw-interactive${shakeWild ? " iw-card-hit" : ""}`,
    );
    const oppTitleHtml = b.trainerName
      ? escapeHtml(`${b.trainerName}'s ${wildSp.name}`)
      : `<span class="iw-wild-prefix">Wild </span>${escapeHtml(wildSp.name)}`;
    let teamDotsHtml = "";
    if (b.trainerTeamTotal && b.trainerTeamTotal > 1) {
      const rem = b.trainerTeamRemaining ?? b.trainerTeamTotal;
      const dots = Array.from({ length: b.trainerTeamTotal }, (_, idx) => {
        const alive = idx < rem;
        return `<span class="iw-team-dot${alive ? "" : " is-fainted"}"></span>`;
      }).join("");
      teamDotsHtml = `<span class="iw-trainer-team-dots" title="${rem} of ${b.trainerTeamTotal} Wildlings left">${dots}</span>`;
    }
    const wStatusHtml = (b.wildStatusBadges ?? [])
      .map((tag) => `<span class="iw-battle-status-chip">${escapeHtml(tag)}</span>`)
      .join("");
    wCard.innerHTML = `
      ${portraitHtml(b.wildSpeciesId, "iw-battle-portrait")}
      <div class="iw-status-body">
        <div class="iw-status-head">
          <span class="iw-status-name">${oppTitleHtml}</span>
          ${b.wildCaughtBefore ? `<span class="iw-caught" role="img" aria-label="Caught before" title="Caught before">${UI_ICONS.orb(18)}</span>` : ""}
          ${speciesElementsHtml(b.wildSpeciesId, 11, !b.busy && !b.victoryBanner)}
        </div>
        <div class="iw-status-lv">Lv. ${b.wildLevel}${teamDotsHtml}${wStatusHtml}</div>
        <div class="iw-battle-hp-row">
          <div class="iw-hp-track iw-battle-hp-track">
            <div class="iw-hp-ghost" data-ghost="wild" style="width:${wildGhostStart}%"></div>
            <div class="iw-hp-fill ${hpClass(wildRatio)}" style="width:${wildPct}%"></div>
          </div>
          <span class="iw-hp-num">${b.wildHp}/${b.wildMaxHp}</span>
        </div>
      </div>
    `;
    wWrap.appendChild(wCard);
    if (b.wildHp > 0 && b.canCatch !== false) {
      wWrap.appendChild(
        el("div", "iw-ribbon-tag iw-ribbon-catch iw-num", `Catch ${b.catchPercent}%`),
      );
    } else if (b.trainerName) {
      wWrap.appendChild(
        el("div", "iw-ribbon-tag iw-ribbon-streak", `Trainer Battle`),
      );
    }

    topRow.append(pWrap, wWrap);
    this.lastPlayerHpPct = pPct;
    this.lastWildHpPct = wildPct;
    requestAnimationFrame(() => {
      const pg = pCard.querySelector<HTMLElement>('[data-ghost="player"]');
      if (pg) pg.style.width = `${pPct}%`;
      const wg = wCard.querySelector<HTMLElement>('[data-ghost="wild"]');
      if (wg) wg.style.width = `${wildPct}%`;
    });

    // Bottom combat dock OR Post-Battle Victory/XP Dialogue Box
    const bottomCol = el("div", "iw-battle-bottom");
    bottomCol.setAttribute("data-battle-bottom", "true");

    if (b.victoryBanner) {
      this.victoryXpState = {
        speciesId: b.victoryBanner.partnerSpeciesId ?? b.player.speciesId,
        xpPct: b.victoryBanner.xpPct ?? pXpPct,
        xpText: b.victoryBanner.xpText ?? `${b.player.xp}/${pNextXp}`,
        level: b.victoryBanner.level ?? b.player.level,
        levelFlash: Boolean(b.victoryBanner.levelFlash),
      };
      bottomCol.appendChild(this.buildVictoryBox(b.victoryBanner));
    } else {
      this.victoryXpState = null;
      if (b.statusText) {
        const banner = el("div", "iw-battle-banner", b.statusText);
        bottomCol.appendChild(banner);
      }

      if (b.tutorialLock === "attack_only") {
        const callout = el(
          "div",
          "iw-tutorial-callout",
          "Step 1: Tap your move to weaken the wild Wildling!",
        );
        callout.setAttribute("data-tutorial-callout", "attack_only");
        bottomCol.appendChild(callout);
      } else if (b.tutorialLock === "orb_only") {
        const callout = el(
          "div",
          "iw-tutorial-callout",
          "Step 2: Now throw a Capture Orb to catch it!",
        );
        callout.setAttribute("data-tutorial-callout", "orb_only");
        bottomCol.appendChild(callout);
      }

      const actions = el("div", "iw-battle-actions iw-interactive");
      const knownMoves = getActiveMonsterMoves(b.player);
      const moveGrid = el("div", "iw-move-grid");
      knownMoves.forEach((mv, idx) => {
        const th = ELEMENT_THEMES[mv.element];
        const isPower = mv.slot === "power";
        const moveLockedByTutorial = b.tutorialLock === "orb_only";
        const moveSpotlit =
          b.tutorialLock === "attack_only" && idx === 0 && !b.busy;
        const btn = el(
          "button",
          `iw-move-btn${isPower ? " is-power" : ""}${moveSpotlit ? " iw-tutorial-pulse" : ""}${moveLockedByTutorial ? " iw-tutorial-dimmed" : ""}`,
        );
        btn.type = "button";
        btn.disabled = b.busy || moveLockedByTutorial;
        btn.title = `${mv.description} [${idx + 1}]`;
        btn.setAttribute("data-move-id", mv.id);
        btn.style.setProperty("--btn-top", isPower ? th.powerTop : th.btnTop);
        btn.style.setProperty("--btn-bottom", isPower ? th.powerBottom : th.btnBottom);
        btn.style.setProperty("--btn-shadow", isPower ? th.powerShadow : th.btnShadow);
        const subMeta =
          mv.power > 0
            ? `${ELEMENT_LABELS[mv.element]} · ${mv.power}`
            : `${ELEMENT_LABELS[mv.element]} · ${mv.category === "heal" ? "Heal" : mv.category === "status" ? "Status" : "Boost"}`;
        const tagHtml = mv.badgeTag
          ? `<span class="iw-move-tag">${escapeHtml(mv.badgeTag)}</span>`
          : "";
        btn.innerHTML = `
          <span class="iw-move-icon">${moveBurstIconSvg(mv.element, isPower, 22)}</span>
          <span class="iw-move-copy">
            <span class="iw-move-title">${escapeHtml(mv.name)}${tagHtml}</span>
            <span class="iw-move-sub">${subMeta}</span>
          </span>
          <span class="iw-keycap iw-move-keycap" aria-hidden="true">${idx + 1}</span>
        `;
        btn.onclick = () => this.cb.onBattleMove(mv);
        moveGrid.appendChild(btn);
      });
      actions.appendChild(moveGrid);

      const utilRow = el("div", "iw-battle-utility");

      // Round glossy Capture Orb button (only for wild Wildlings, never trainer battles!)
      if (b.canCatch !== false) {
        const orbLockedByTutorial = b.tutorialLock === "attack_only";
        const orbSpotlit =
          b.tutorialLock === "orb_only" && !b.busy && b.orbs > 0;
        const orbBtn = el(
          "button",
          `iw-orb-btn${orbSpotlit ? " iw-tutorial-pulse iw-tutorial-orb-spotlight" : ""}${orbLockedByTutorial ? " iw-tutorial-dimmed" : ""}`,
        );
        orbBtn.type = "button";
        orbBtn.disabled = b.busy || b.orbs <= 0 || orbLockedByTutorial;
        orbBtn.title = `Throw Capture Orb [Q] (${b.orbs} left)`;
        orbBtn.setAttribute("aria-label", `Capture Orb (${b.orbs})`);
        orbBtn.setAttribute("data-battle-orb", "true");
        orbBtn.innerHTML = `${UI_ICONS.orb(44)}<span class="iw-keycap iw-orb-keycap" aria-hidden="true">Q</span><span class="iw-orb-count">×${b.orbs}</span>`;
        orbBtn.onclick = () => this.cb.onBattleOrb();
        utilRow.appendChild(orbBtn);
      }

      const heal = el("button", "iw-run-btn iw-tonic-btn");
      heal.type = "button";
      heal.dataset.battleTonic = "true";
      heal.disabled = b.busy || !!b.tutorialLock || !b.tonicStock || b.player.hp <= 0 || b.player.hp >= b.player.maxHp;
      heal.title = b.player.hp >= b.player.maxHp ? "HP is full!" : "Use a tonic instead of attacking [T]";
      heal.innerHTML = `${UI_ICONS.tonic(19)}<span>Tonics (${b.tonicStock})</span>`;
      heal.onclick = () => this.cb.onBattleTonic();
      utilRow.appendChild(heal);

      const aliveAlternates = b.party.filter(
        (m) => m.id !== b.player.id && m.hp > 0,
      );
      if (b.party.length > 1) {
        const partyLockedByTutorial =
          b.tutorialLock === "attack_only" || b.tutorialLock === "orb_only";
        const partyBtn = el(
          "button",
          `iw-run-btn iw-swap-btn${partyLockedByTutorial ? " iw-tutorial-dimmed" : ""}`,
        );
        partyBtn.type = "button";
        partyBtn.disabled =
          b.busy || aliveAlternates.length === 0 || partyLockedByTutorial;
        partyBtn.setAttribute("data-battle-party", "true");
        partyBtn.title = "Switch Wildling from your party [P]";
        partyBtn.innerHTML = `${UI_ICONS.party(20)}<span>Party</span><span class="iw-keycap iw-battle-keycap" aria-hidden="true">P</span>`;
        partyBtn.onclick = () => this.cb.onBattleOpenParty();
        utilRow.appendChild(partyBtn);
      }

      if (b.canRun !== false) {
        const runLockedByTutorial =
          b.tutorialLock === "attack_only" || b.tutorialLock === "orb_only";
        const runBtn = el(
          "button",
          `iw-run-btn${runLockedByTutorial ? " iw-tutorial-dimmed" : ""}`,
        );
        runBtn.type = "button";
        runBtn.disabled = b.busy || runLockedByTutorial;
        runBtn.title = "Flee from battle [R]";
        runBtn.innerHTML = `${UI_ICONS.run(18)}<span>Run</span><span class="iw-keycap iw-battle-keycap" aria-hidden="true">R</span>`;
        runBtn.onclick = () => this.cb.onBattleRun();
        utilRow.appendChild(runBtn);
      }

      actions.appendChild(utilRow);
      bottomCol.appendChild(actions);
    }
    this.battleLayer.append(topRow, bottomCol);
  }

  chooseTonic(state: MonsterSaveState, mon: OwnedMonster, battle: boolean): Promise<TonicId | null> {
    return new Promise(resolve => {
      const dialog = el("dialog", "iw-modal iw-tonic-picker iw-interactive");
      const title = `${monsterDisplayName(mon)} · ${mon.hp} / ${mon.maxHp} HP`;
      dialog.setAttribute("aria-label", title);
      dialog.onkeydown = event => event.stopPropagation();
      dialog.onclose = () => {
        dialog.remove();
        resolve(TONIC_IDS.find(id => id === dialog.returnValue) ?? null);
      };
      dialog.append(el("h2", "iw-title", title), el("div", "iw-tonic-tip",
        battle ? "Healing uses your turn." : "Pick a tonic."));
      for (const id of TONIC_IDS) {
        const { name, item, hp } = TONICS[id];
        const count = state[item] ?? 0;
        const gain = Math.min(hp, mon.maxHp - mon.hp);
        const button = el("button", "iw-btn iw-btn-emerald iw-tonic-option");
        button.type = "button";
        button.dataset.tonic = id;
        button.disabled = !count || gain <= 0;
        button.innerHTML = UI_ICONS.tonic(22);
        button.append(el("span", "", `${name} ×${count}`), el("strong", "", `+${gain} HP`));
        button.onclick = () => dialog.close(id);
        dialog.appendChild(button);
      }
      const back = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Back");
      back.type = "button";
      back.onclick = () => dialog.close();
      dialog.appendChild(back);
      this.root.appendChild(dialog);
      dialog.showModal();
    });
  }

  showLearnedMoves(monster: OwnedMonster, moves: MonsterMove[]): Promise<void> {
    return new Promise((resolve) => {
      const dialog = el("dialog", "iw-move-celebration iw-interactive");
      const title = `${monsterDisplayName(monster)} learned ${moves.map(m => m.name).join(" & ")}!`;
      dialog.setAttribute("aria-label", title);
      dialog.onkeydown = (event) => event.stopPropagation();
      dialog.onclose = () => {
        dialog.remove();
        resolve();
      };
      dialog.appendChild(this.buildVictoryBox({
        title,
        subtitle: `Lv. ${monster.level} · ${moves.map(m => m.description).join(" ")}`,
        partnerSpeciesId: monster.speciesId,
        learnedMoves: moves,
        canContinue: true,
        onContinue: () => dialog.close(),
      }, null));
      this.root.appendChild(dialog);
      dialog.showModal();
    });
  }

  private buildVictoryBox(banner: BattleVictoryBanner, xpState = this.victoryXpState): HTMLDivElement {
    const box = el("div", "iw-victory-box iw-interactive");
    box.classList.toggle("is-new-move", Boolean(banner.learnedMoves?.length));
    const row = el("div", "iw-victory-row");

    const lead = el("div", "iw-victory-lead");
    const spId = banner.partnerSpeciesId ?? xpState?.speciesId;
    if (spId) {
      lead.insertAdjacentHTML("beforeend", portraitHtml(spId, "iw-victory-portrait", true));
    }
    const copy = el("div", "iw-victory-copy");
    copy.appendChild(el("div", "iw-victory-text", banner.title));
    copy.appendChild(el("div", "iw-victory-sub", banner.subtitle ?? ""));
    lead.appendChild(copy);
    row.appendChild(lead);

    const actionSlot = el("div", "iw-victory-action-slot");
    this.populateVictoryActionSlot(actionSlot, banner);
    row.appendChild(actionSlot);
    box.appendChild(row);

    // Prominent real-time EXP bar right in the bottom Victory Box (where the player's eyes look!)
    const xpPct = banner.xpPct ?? xpState?.xpPct ?? 0;
    const xpText = banner.xpText ?? xpState?.xpText ?? "";
    const lv = banner.level ?? xpState?.level;
    const flash = banner.levelFlash ?? xpState?.levelFlash ?? false;
    if (lv !== undefined) {
      const xpWrap = el("div", "iw-victory-xp-wrap");
      xpWrap.innerHTML = `
        <span class="iw-victory-lv-badge" data-victory-lv="true">Lv. ${lv}</span>
        <span class="iw-xp-tag">EXP</span>
        <div class="iw-victory-xp-track">
          <div class="iw-victory-xp-fill${flash ? " is-level-flash" : ""}" data-victory-xp-fill="true" style="width:${Math.max(0, Math.min(100, xpPct)).toFixed(2)}%"></div>
        </div>
        <span class="iw-victory-xp-num" data-victory-xp-text="true">${escapeHtml(xpText)}</span>
      `;
      box.appendChild(xpWrap);
    }

    const pills = el("div", "iw-victory-pills");
    if (banner.statGains) {
      const g = banner.statGains;
      if (g.maxHp > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `HP +${g.maxHp}`));
      if (g.attack > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `ATK +${g.attack}`));
      if (g.defense > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `DEF +${g.defense}`));
      if (g.speed > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `SPD +${g.speed}`));
    }
    if (banner.learnedMoves && banner.learnedMoves.length > 0) {
      for (const mv of banner.learnedMoves) {
        const th = ELEMENT_THEMES[mv.element];
        const chip = el("span", "iw-el-pill");
        chip.style.setProperty("--el-bg", th.pillBg);
        chip.style.setProperty("--el-border", th.pillBorder);
        chip.style.setProperty("--el-text", th.pillText);
        chip.innerHTML = `${elementIconSvg(mv.element, 12)}<span>NEW: ${escapeHtml(mv.name)}</span>`;
        pills.appendChild(chip);
      }
    }
    if (pills.childElementCount === 0) pills.classList.add("iw-hidden");
    box.appendChild(pills);
    return box;
  }

  /** Smoothly updates BOTH the top Battle Plaque EXP bar AND the bottom Victory Box EXP bar in lockstep! */
  updateBattleXpBar(opts: {
    xpPct: number;
    xpText?: string;
    level?: number;
    hp?: number;
    maxHp?: number;
    levelFlash?: boolean;
    pulseCard?: boolean;
  }) {
    const pctStr = `${Math.max(0, Math.min(100, opts.xpPct)).toFixed(2)}%`;
    if (this.victoryXpState) {
      this.victoryXpState.xpPct = opts.xpPct;
      if (opts.xpText !== undefined) this.victoryXpState.xpText = opts.xpText;
      if (opts.level !== undefined) this.victoryXpState.level = opts.level;
      if (opts.levelFlash !== undefined) this.victoryXpState.levelFlash = opts.levelFlash;
    }

    const fills = this.battleLayer.querySelectorAll<HTMLElement>(
      '[data-battle-xp-fill="true"], [data-victory-xp-fill="true"]',
    );
    for (const fill of fills) {
      fill.classList.toggle("is-level-flash", Boolean(opts.levelFlash));
      fill.style.width = pctStr;
    }
    if (opts.xpText !== undefined) {
      const txts = this.battleLayer.querySelectorAll<HTMLElement>(
        '[data-battle-xp-text="true"], [data-victory-xp-text="true"]',
      );
      for (const txt of txts) txt.textContent = opts.xpText;
    }
    if (opts.level !== undefined) {
      const lvs = this.battleLayer.querySelectorAll<HTMLElement>(
        '[data-battle-lv="true"], [data-victory-lv="true"]',
      );
      for (const lvEl of lvs) lvEl.textContent = `Lv. ${opts.level}`;
    }
    if (opts.hp !== undefined && opts.maxHp !== undefined) {
      const hpNum = this.battleLayer.querySelector<HTMLElement>('[data-battle-hp-num="true"]');
      if (hpNum) hpNum.textContent = `${opts.hp}/${opts.maxHp}`;
      const hpFill = this.battleLayer.querySelector<HTMLElement>('[data-battle-hp-fill="true"]');
      if (hpFill) {
        const ratio = opts.hp / Math.max(1, opts.maxHp);
        hpFill.style.width = `${Math.round(ratio * 100)}%`;
        hpFill.className = `iw-hp-fill ${hpClass(ratio)}`;
      }
    }
    if (opts.pulseCard) {
      const card = this.battleLayer.querySelector<HTMLElement>(".iw-status-player");
      if (card) {
        card.classList.remove("iw-card-levelup");
        void card.offsetWidth;
        card.classList.add("iw-card-levelup");
      }
      const vbox = this.battleLayer.querySelector<HTMLElement>(".iw-victory-box");
      if (vbox) {
        vbox.classList.remove("iw-card-levelup");
        void vbox.offsetWidth;
        vbox.classList.add("iw-card-levelup");
      }
    }
  }

  private populateVictoryActionSlot(
    actionSlot: HTMLElement,
    banner: BattleVictoryBanner,
  ) {
    actionSlot.innerHTML = "";
    if (banner.actions && banner.actions.length > 0) {
      for (const act of banner.actions) {
        const btn = el(
          "button",
          `iw-btn ${act.primary ? "iw-btn-emerald" : "iw-btn-secondary"}`,
          act.label,
        );
        btn.type = "button";
        btn.setAttribute("data-battle-banner-action", act.label);
        btn.onclick = () => act.onClick();
        actionSlot.appendChild(btn);
      }
    } else if (banner.canContinue && banner.onContinue) {
      const contBtn = el("button", "iw-btn iw-btn-emerald", "Continue");
      contBtn.type = "button";
      contBtn.setAttribute("data-battle-continue", "true");
      contBtn.onclick = () => banner.onContinue?.();
      actionSlot.appendChild(contBtn);
      // The box may still be detached while it is being built.
      queueMicrotask(() => {
        if (contBtn.isConnected) contBtn.focus({ preventScroll: true });
      });
    }
  }

  /** Updates the victory box text/pills/button in-place so the bottom EXP bar never flickers! */
  setBattleVictoryBanner(banner: BattleVictoryBanner) {
    const bottom = this.battleLayer.querySelector<HTMLElement>('[data-battle-bottom="true"]');
    if (!bottom) return;
    const existing = bottom.querySelector<HTMLElement>(".iw-victory-box");
    if (!existing) {
      bottom.innerHTML = "";
      bottom.appendChild(this.buildVictoryBox(banner));
      return;
    }
    existing.classList.toggle("is-new-move", Boolean(banner.learnedMoves?.length));
    const titleEl = existing.querySelector<HTMLElement>(".iw-victory-text");
    if (titleEl) titleEl.textContent = banner.title;
    const subEl = existing.querySelector<HTMLElement>(".iw-victory-sub");
    if (subEl) subEl.textContent = banner.subtitle ?? "";

    const actionSlot = existing.querySelector<HTMLElement>(".iw-victory-action-slot");
    if (actionSlot) {
      this.populateVictoryActionSlot(actionSlot, banner);
    }

    const pills = existing.querySelector<HTMLElement>(".iw-victory-pills");
    if (pills) {
      pills.innerHTML = "";
      if (banner.statGains) {
        const g = banner.statGains;
        if (g.maxHp > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `HP +${g.maxHp}`));
        if (g.attack > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `ATK +${g.attack}`));
        if (g.defense > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `DEF +${g.defense}`));
        if (g.speed > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `SPD +${g.speed}`));
      }
      if (banner.learnedMoves && banner.learnedMoves.length > 0) {
        for (const mv of banner.learnedMoves) {
          const th = ELEMENT_THEMES[mv.element];
          const chip = el("span", "iw-el-pill");
          chip.style.setProperty("--el-bg", th.pillBg);
          chip.style.setProperty("--el-border", th.pillBorder);
          chip.style.setProperty("--el-text", th.pillText);
          chip.innerHTML = `${elementIconSvg(mv.element, 12)}<span>NEW: ${escapeHtml(mv.name)}</span>`;
          pills.appendChild(chip);
        }
      }
      pills.classList.toggle("iw-hidden", pills.childElementCount === 0);
    }
  }

  showMathGate(opts: MathGatePromptOpts) {
    const gateId = ++this.mathGateSeq;
    const isStale = () => this.mathGateSeq !== gateId;

    this.mathLayer.innerHTML = "";
    this.mathLayer.classList.remove("iw-hidden");
    const battleBar = this.battleLayer.querySelector(".iw-battle-actions");
    if (battleBar) battleBar.classList.add("iw-hidden");
    const tutorialCallout = this.battleLayer.querySelector(".iw-tutorial-callout");
    if (tutorialCallout) tutorialCallout.classList.add("iw-hidden");

    let settled = false;

    const clearKeyListener = () => {
      this.mathKeyCleanup?.();
      this.mathKeyCleanup = null;
    };
    clearKeyListener();

    const closeDock = () => {
      clearKeyListener();
      opts.onStopSpeech?.();
      this.mathLayer.classList.remove("is-visual-gate");
      this.mathLayer.classList.add("iw-hidden");
      const bar = this.battleLayer.querySelector(".iw-battle-actions");
      if (bar) bar.classList.remove("iw-hidden");
      const callout = this.battleLayer.querySelector(".iw-tutorial-callout");
      if (callout) callout.classList.remove("iw-hidden");
    };

    const card = el("div", "iw-math-card");
    this.mathLayer.appendChild(card);

    const isPlacement = Boolean(opts.placementMode);
    const isCustomTrack = Boolean(
      opts.curriculumId && opts.curriculumId !== MATH_CURRICULUM_ID,
    );
    const speakIfAuto = (text: string) => {
      if (!isCustomTrack || getVoicePrefs(opts.curriculumId).mode === "auto") {
        opts.onSpeak(text);
      }
    };

    const renderProblemPhase = () => {
      if (isStale() || settled) return;
      clearKeyListener();
      card.innerHTML = "";

      const startedAt = performance.now() - (opts.progress?.elapsedMs ?? 0);
      let wrongCount = opts.progress?.wrongCount ?? 0;
      let aided = opts.progress?.aided ?? false;
      let lastWrongNum = opts.progress?.lastWrongNum ?? -1;
      let hintFetchedText: string | null = null;
      let hintLoading = false;

      const visSpec = opts.problem.visual;
      const isVisualGate =
        visSpec?.kind === "interactive_sim" ||
        (visSpec?.kind === "concept_card" &&
          Boolean(
            visSpec.imageUrl ||
              visSpec.thumbUrl ||
              visSpec.diagramStatus === "generating",
          ));
      this.mathLayer.classList.toggle("is-visual-gate", isVisualGate);
      card.classList.toggle("is-visual-gate", isVisualGate);

      const correctDisplay = formatCorrectAnswer(opts.problem);
      const isShortArith = isRawArithmeticExpression(
        opts.problem.prompt,
        opts.problem.input?.kind,
      );

      let focusPrimaryInput = () => {};
      let disableControls = () => {};

      const topMeta = el("div", "iw-math-top-row");

      const actionPill = el("span", "iw-math-action-pill");
      actionPill.innerHTML = `${UI_ICONS.sparkle(13)}<span>${escapeHtml(opts.actionLabel)}</span>`;

      const rightMeta = el("div", "iw-math-meta-right");
      const topicSpan = el(
        "span",
        "iw-math-topic",
        `${opts.problem.topicLabel ?? opts.problem.skill}${opts.streak > 0 ? ` · Streak ×${opts.streak}` : ""}`,
      );
      rightMeta.appendChild(topicSpan);

      if (isCustomTrack) {
        rightMeta.appendChild(
          createVoiceControlPill(opts.curriculumId, {
            compact: true,
            onSpeakNow: () => opts.onSpeak(opts.problem.spoken),
            onChange: (prefs) => {
              if (prefs.mode !== "auto") opts.onStopSpeech?.();
            },
          }),
        );
      } else {
        const speakBtn = el("button", "iw-math-mini-btn");
        speakBtn.type = "button";
        speakBtn.innerHTML = `${UI_ICONS.speaker(13)}<span>Read</span>`;
        speakBtn.onclick = () => opts.onSpeak(opts.problem.spoken);
        rightMeta.appendChild(speakBtn);
      }

      const visualSlot = el("div", "iw-math-visual-slot");
      if (isVisualGate) {
        visualSlot.setAttribute("data-plate-compact", "true");
      }
      const setVisual = (v: ProblemVisual | undefined) => {
        visualSlot.innerHTML = "";
        const vis = renderVisualCompat(v, isVisualGate);
        if (vis) visualSlot.appendChild(vis);
      };
      setVisual(opts.problem.visual);

      const hintBox = el("div", "iw-math-hint iw-hidden");

      const expandHelpVisual = () => {
        if (!opts.problem.helpVisual) return false;
        setVisual(opts.problem.helpVisual);
        aided = true;
        return true;
      };

      const hintBtn = el("button", "iw-math-mini-btn", "Hint");
      hintBtn.type = "button";
      hintBtn.setAttribute("data-math-hint", "true");
      hintBtn.onclick = () => {
        if (settled || hintLoading || isStale()) return;
        aided = true;
        const expanded = expandHelpVisual();
        // Keep typing during the request without stealing focus when it resolves.
        focusPrimaryInput();

        if (expanded && opts.problem.hint) {
          hintFetchedText = opts.problem.hint;
          hintBox.textContent = opts.problem.hint;
          hintBox.classList.remove("iw-hidden");
          speakIfAuto(opts.problem.hint);
          return;
        }

        if (hintFetchedText) {
          hintBox.textContent = hintFetchedText;
          hintBox.classList.remove("iw-hidden");
          speakIfAuto(hintFetchedText);
          return;
        }

        const fallback =
          opts.problem.hint ??
          "Take a breath and break the numbers into smaller pieces.";
        if (!opts.onFetchExplain) {
          hintFetchedText = fallback;
          hintBox.textContent = fallback;
          hintBox.classList.remove("iw-hidden");
          speakIfAuto(fallback);
          return;
        }

        hintLoading = true;
        hintBtn.disabled = true;
        hintBox.textContent = "Thinking of a helpful clue...";
        hintBox.classList.remove("iw-hidden");
        void opts
          .onFetchExplain(opts.problem)
          .catch(() => null)
          .then((fetched) => {
            if (isStale() || settled) return;
            hintLoading = false;
            hintBtn.disabled = false;
            const text = fetched && fetched.trim() ? fetched.trim() : fallback;
            hintFetchedText = text;
            hintBox.textContent = text;
            hintBox.classList.remove("iw-hidden");
            speakIfAuto(text);
          });
      };
      if (!isPlacement) {
        rightMeta.appendChild(hintBtn);
      }

      const enterWalkthrough = (fromSkipButton: boolean) => {
        if (settled || isStale()) return;
        settled = true;
        clearKeyListener();
        const solveMs = Math.round(performance.now() - startedAt);
        if (fromSkipButton && wrongCount === 0) {
          opts.onRecordSkip?.(opts.problem);
        }

        this.mathLayer.classList.remove("is-visual-gate");
        card.classList.remove("is-visual-gate");
        card.innerHTML = "";
        const wrap = el("div", "iw-math-teach-view");
        wrap.setAttribute("data-math-walkthrough", "true");

        const eyebrow = el("div", "iw-math-eyebrow is-walkthrough", "LET'S WORK IT OUT");
        const title = el(
          "div",
          "iw-math-teach-title",
          opts.problem.topicLabel ?? "Step by step",
        );
        wrap.append(eyebrow, title);

        if (!isShortArith) {
          wrap.appendChild(
            el("div", "iw-math-teach-question", opts.problem.prompt.trim()),
          );
        }
        const rawWalkVisual = opts.problem.helpVisual ?? opts.problem.visual;
        // On Walkthrough ("LET'S WORK IT OUT"), the answer is already revealed below:
        // unmask any "?" occlusion targets so the plate actually teaches the labeled structure!
        const revealedWalkVisual: ProblemVisual | undefined =
          rawWalkVisual?.kind === "concept_card" && rawWalkVisual.occlusion
            ? {
                ...rawWalkVisual,
                occlusion: rawWalkVisual.occlusion.knockoutHotspotIds?.length
                  ? {
                      knockoutHotspotIds: rawWalkVisual.occlusion.knockoutHotspotIds,
                      revealOnHint: false,
                    }
                  : undefined,
              }
            : rawWalkVisual;
        const walkVisual = renderVisualCompat(revealedWalkVisual, false);
        if (walkVisual) wrap.appendChild(walkVisual);

        const walkChoices = renderTeachChoicePreview(opts.problem.input);
        if (walkChoices) wrap.appendChild(walkChoices);

        const eq = el(
          "div",
          "iw-math-teach-equation",
          isShortArith
            ? `${opts.problem.prompt.trim()} = ${correctDisplay}`
            : `Answer: ${correctDisplay}`,
        );
        wrap.appendChild(eq);

        const scriptEl = el(
          "p",
          "iw-math-teach-script",
          "Working out the steps...",
        );
        wrap.appendChild(scriptEl);

        const actRow = el("div", "iw-math-teach-actions");
        const hearBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm");
        hearBtn.type = "button";
        hearBtn.disabled = true;
        hearBtn.innerHTML = `${UI_ICONS.speaker(14)}<span>Hear it again</span>`;

        const contBtn = el("button", "iw-btn iw-btn-emerald iw-btn-sm", "Continue");
        contBtn.type = "button";
        contBtn.setAttribute("data-math-walkthrough-continue", "true");
        contBtn.onclick = () => {
          if (isStale() || contBtn.disabled) return;
          contBtn.disabled = true;
          closeDock();
          opts.onResolve({
            correct: false,
            firstTry: false,
            aided: true,
            usedWalkthrough: true,
            skipped: fromSkipButton,
            solveMs,
            answer: wrongCount > 0 ? lastWrongNum : -1,
            assistLevel: 3,
            itemKind: opts.problem.itemKind,
          });
        };

        actRow.append(hearBtn);
        if (opts.onJumpToWorkshop && opts.problem.topicId) {
          const wsBtn = el(
            "button",
            "iw-btn iw-btn-teal iw-btn-sm",
            "Study in Workshop",
          );
          wsBtn.type = "button";
          wsBtn.setAttribute("data-math-study-workshop", "true");
          wsBtn.onclick = () => {
            if (isStale()) return;
            closeDock();
            opts.onJumpToWorkshop?.(opts.problem.topicId!);
          };
          actRow.appendChild(wsBtn);
        }
        actRow.append(contBtn);
        wrap.appendChild(actRow);
        card.appendChild(wrap);

        const onWalkthroughKey = (e: KeyboardEvent) => {
          if (isStale() || contBtn.disabled) return;
          if (document.querySelector(".iw-diagram-lightbox, .iw-plate-lightbox")) return;
          if (e.key === "Enter" || e.key === " ") {
            const active = document.activeElement;
            if (active?.tagName === "BUTTON" && active !== contBtn) return;
            e.preventDefault();
            e.stopPropagation();
            contBtn.click();
          }
        };
        window.addEventListener("keydown", onWalkthroughKey);
        this.mathKeyCleanup = () =>
          window.removeEventListener("keydown", onWalkthroughKey);

        const fallback =
          opts.problem.input?.kind === "free_text"
            ? `${opts.problem.input.expectedAnswer}. ${opts.problem.hint ?? opts.problem.input.rubric}`
            : `The answer is ${correctDisplay}. ${opts.problem.hint ?? "Let's try the next one!"}`;
        const finishWalkthroughText = (text: string) => {
          if (isStale()) return;
          scriptEl.textContent = text;
          hearBtn.disabled = false;
          hearBtn.onclick = () => opts.onSpeak(text);
          speakIfAuto(text);
        };

        if (opts.onFetchWalkthrough) {
          void opts
            .onFetchWalkthrough(opts.problem)
            .catch(() => null)
            .then((fetched) => {
              const text = fetched && fetched.trim() ? fetched.trim() : fallback;
              finishWalkthroughText(text);
            });
        } else {
          finishWalkthroughText(fallback);
        }
      };

      const skipBtn = el(
        "button",
        "iw-math-mini-btn",
        isPlacement && opts.problem.input?.kind === "free_text"
          ? "Not sure yet"
          : "I don't know",
      );
      skipBtn.type = "button";
      skipBtn.setAttribute("data-math-skip", "true");
      skipBtn.onclick = () => {
        if (isPlacement) {
          if (settled || isStale()) return;
          settled = true;
          clearKeyListener();
          disableControls();
          skipBtn.disabled = true;
          const solveMs = Math.round(performance.now() - startedAt);
          feedback.className = "iw-math-feedback is-placement-note";
          feedback.textContent = "Noted! Moving on...";
          window.setTimeout(() => {
            if (isStale()) return;
            closeDock();
            opts.onResolve({
              correct: false,
              firstTry: false,
              aided: false,
              usedWalkthrough: true,
              solveMs,
              answer: -1,
              assistLevel: 3,
              itemKind: opts.problem.itemKind,
            });
          }, 350);
          return;
        }
        enterWalkthrough(true);
      };
      rightMeta.appendChild(skipBtn);

      if (opts.onCancel) {
        const cancelBtn = el("button", "iw-math-mini-btn", "Back");
        cancelBtn.type = "button";
        cancelBtn.onclick = () => {
          if (settled) return;
          settled = true;
          closeDock();
          opts.onCancel?.({ wrongCount, lastWrongNum, aided, elapsedMs: performance.now() - startedAt });
        };
        rightMeta.appendChild(cancelBtn);
      }

      topMeta.append(actionPill, rightMeta);

      const zoomBar =
        visSpec?.kind === "concept_card"
          ? renderZoomCrumbBar(
              visSpec.zoomTrail,
              opts.problem.topicId,
              opts.onPeekZoomTopic
                ? (zTopicId, zLabel) => {
                    void opts.onPeekZoomTopic!(zTopicId, zLabel).then((plate) => {
                      openPlatePeekLightbox({
                        title: plate?.name || zLabel,
                        subtitle: plate?.domain,
                        description: plate?.description,
                        imageUrl: plate?.imageUrl || plate?.thumbUrl,
                        hotspots: plate?.hotspots,
                        diagramKey: plate?.diagramKey,
                        provenanceLabel: plate?.provenanceLabel,
                        topicId: zTopicId,
                        onStudyInWorkshop: opts.onJumpToWorkshop
                          ? (tid) => {
                              settled = true;
                              closeDock();
                              opts.onJumpToWorkshop?.(tid);
                            }
                          : undefined,
                      });
                    });
                  }
                : undefined,
            )
          : null;

      let contentHost: HTMLElement = card;
      let visualCol: HTMLDivElement | null = null;
      if (isVisualGate) {
        visualCol = el("div", "iw-math-visual-col");
        visualCol.setAttribute("data-plate-compact", "true");
        visualCol.appendChild(visualSlot);

        const rightCol = el("div", "iw-math-right-col");
        rightCol.appendChild(topMeta);
        if (zoomBar) rightCol.appendChild(zoomBar);

        card.append(visualCol, rightCol);
        contentHost = rightCol;
      } else {
        card.appendChild(topMeta);
        if (zoomBar) card.appendChild(zoomBar);
      }

      const bindZoomShortcut = (extraHandler?: (e: KeyboardEvent) => void) => {
        clearKeyListener();
        if (!isVisualGate && !extraHandler) return;
        const onKey = (e: KeyboardEvent) => {
          if (settled || isStale()) return;
          if (isVisualGate && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "z" || e.key === "Z")) {
            const active = document.activeElement;
            if (!active || (active.tagName !== "INPUT" && active.tagName !== "TEXTAREA")) {
              const zoomTarget = visualCol?.querySelector<HTMLElement>(
                "[data-plate-zoom], .iw-plate-zoom-btn, .iw-concept-diagram-btn",
              );
              if (zoomTarget) {
                e.preventDefault();
                e.stopPropagation();
                zoomTarget.click();
                return;
              }
            }
          }
          extraHandler?.(e);
        };
        window.addEventListener("keydown", onKey);
        this.mathKeyCleanup = () => window.removeEventListener("keydown", onKey);
      };
      if (isVisualGate) {
        bindZoomShortcut();
      }

      const formattedPrompt = formatPromptForDock(opts.problem);
      const promptClass =
        formattedPrompt.length > 80 || opts.problem.input?.kind === "free_text"
          ? "iw-math-prompt is-long is-concept"
          : formattedPrompt.length > 26
            ? "iw-math-prompt is-long"
            : "iw-math-prompt";
      const promptEl = el("div", promptClass, formattedPrompt);

      const feedback = el("div", "iw-math-feedback iw-hidden");

      const shakeEl = (target: HTMLElement) => {
        target.classList.remove("iw-math-shake");
        void target.offsetWidth;
        target.classList.add("iw-math-shake");
      };

      const gradeSubmission = (
        rawAnswer: string,
        onWrongVisual: () => void,
      ) => {
        if (settled || isStale()) return;
        const correct = checkProblemAnswer(opts.problem, rawAnswer);
        const solveMs = Math.round(performance.now() - startedAt);
        const cleanedNum = Number(rawAnswer.trim().replace(/[−]/g, "-"));
        const hasFiniteNum =
          rawAnswer.trim() !== "" && Number.isFinite(cleanedNum);

        if (correct) {
          settled = true;
          clearKeyListener();
          disableControls();
          hintBtn.disabled = true;
          skipBtn.disabled = true;

          feedback.className = "iw-math-feedback is-right";
          feedback.textContent = isPlacement
            ? "Nice! Field Comms locked in!"
            : isShortArith
              ? `Spot on! ${opts.problem.prompt.trim()} = ${correctDisplay}!`
              : `Spot on! The answer is ${correctDisplay}!`;

          const resolvedAnswer = hasFiniteNum
            ? cleanedNum
            : opts.problem.answer;

          window.setTimeout(() => {
            if (isStale()) return;
            closeDock();
            opts.onResolve({
              correct: true,
              firstTry: isPlacement ? true : wrongCount === 0,
              aided: isPlacement ? false : aided,
              usedWalkthrough: false,
              solveMs,
              answer: resolvedAnswer,
              assistLevel: !isPlacement && aided ? 1 : 0,
              itemKind: opts.problem.itemKind,
            });
          }, isPlacement ? 450 : 560);
          return;
        }

        if (isPlacement) {
          settled = true;
          clearKeyListener();
          disableControls();
          hintBtn.disabled = true;
          skipBtn.disabled = true;
          onWrongVisual();
          feedback.className = "iw-math-feedback is-retry";
          feedback.textContent = "Good try! Moving on...";
          const resolvedWrong = hasFiniteNum ? cleanedNum : 0;
          window.setTimeout(() => {
            if (isStale()) return;
            closeDock();
            opts.onResolve({
              correct: false,
              firstTry: false,
              aided: false,
              usedWalkthrough: false,
              solveMs,
              answer: resolvedWrong,
              assistLevel: 0,
              itemKind: opts.problem.itemKind,
            });
          }, 450);
          return;
        }

        wrongCount += 1;
        lastWrongNum = hasFiniteNum ? cleanedNum : 0;
        onWrongVisual();

        if (wrongCount === 1) {
          feedback.className = "iw-math-feedback is-retry";
          feedback.textContent = opts.problem.hint
            ? "Not quite! Give it another try (2 tries left). Tap Hint if you want a clue."
            : "Not quite! Give it another try (2 tries left).";
          return;
        }

        if (wrongCount === 2) {
          expandHelpVisual();
          feedback.className = "iw-math-feedback is-retry";
          feedback.textContent =
            "One more try! Check the visual or tap Hint for a clue.";
          return;
        }

        enterWalkthrough(false);
      };

      const mode = opts.problem.input;

      // ---- Input Mode 0: Free-Text Active Recall + 2-Miss 4-Choice Scaffold ----
      if (mode?.kind === "free_text") {
        const mainRow = el("div", "iw-math-main-row is-choice is-concept-row");
        mainRow.appendChild(promptEl);
        contentHost.appendChild(mainRow);
        if (!isVisualGate) contentHost.appendChild(visualSlot);
        contentHost.appendChild(hintBox);

        const recallWrap = el("div", "iw-free-text-wrap");
        const textarea = el("textarea", "iw-free-text-input") as HTMLTextAreaElement;
        textarea.rows = 2;
        textarea.maxLength = 500;
        textarea.placeholder = mode.placeholder ?? "Type your answer from memory...";
        textarea.setAttribute("data-free-text-input", "true");
        textarea.setAttribute("aria-label", "Active recall answer");

        const actionBar = el("div", "iw-free-text-actions");
        const submitBtn = el(
          "button",
          "iw-btn iw-btn-emerald iw-btn-sm",
          submitLabelForAction(opts.actionLabel, opts.placementMode),
        ) as HTMLButtonElement;
        submitBtn.type = "button";
        submitBtn.setAttribute("data-free-text-submit", "true");

        const keyHint = el(
          "span",
          "iw-free-text-keyhint",
          isVisualGate
            ? "Enter to submit · Z to zoom plate"
            : "Enter to submit · Shift+Enter for new line",
        );

        let showChoicesBtn: HTMLButtonElement | null = null;
        if (isPlacement && mode.fallbackOptions.length > 0) {
          showChoicesBtn = el(
            "button",
            "iw-math-mini-btn",
            "Show 4 choices",
          ) as HTMLButtonElement;
          showChoicesBtn.type = "button";
          showChoicesBtn.setAttribute("data-free-text-show-choices", "true");
        }

        const rightActions = el("div", "iw-free-text-right-actions");
        if (showChoicesBtn) rightActions.appendChild(showChoicesBtn);
        rightActions.appendChild(submitBtn);
        actionBar.append(keyHint, rightActions);
        recallWrap.append(textarea, actionBar);
        contentHost.appendChild(recallWrap);

        const fallbackSlot = el("div", "iw-free-text-fallback iw-hidden");
        contentHost.appendChild(fallbackSlot);
        contentHost.appendChild(feedback);

        let grading = false;
        let fallbackRevealed = false;
        const choiceBtns: HTMLButtonElement[] = [];

        focusPrimaryInput = () => {
          if (!fallbackRevealed && !textarea.disabled) {
            textarea.focus({ preventScroll: true });
          }
        };
        disableControls = () => {
          textarea.disabled = true;
          submitBtn.disabled = true;
          if (showChoicesBtn) showChoicesBtn.disabled = true;
          for (const b of choiceBtns) b.disabled = true;
        };

        const settleRecallSuccess = (
          feedbackText: string,
          wasAided: boolean,
          wasFirstTry: boolean,
          assistLevel: 0 | 1 | 2 | 3,
        ) => {
          settled = true;
          clearKeyListener();
          disableControls();
          hintBtn.disabled = true;
          skipBtn.disabled = true;
          const solveMs = Math.round(performance.now() - startedAt);
          feedback.className = "iw-math-feedback is-right";
          feedback.textContent = feedbackText;
          window.setTimeout(() => {
            if (isStale()) return;
            closeDock();
            opts.onResolve({
              correct: true,
              firstTry: isPlacement ? true : wasFirstTry,
              aided: isPlacement ? wasAided : wasAided,
              usedWalkthrough: false,
              solveMs,
              answer: opts.problem.answer,
              assistLevel,
              itemKind: opts.problem.itemKind,
            });
          }, isPlacement ? 480 : 620);
        };

        const revealFallbackChoices = (bannerText: string) => {
          if (fallbackRevealed) return;
          fallbackRevealed = true;
          aided = true;
          recallWrap.classList.add("iw-hidden");
          textarea.disabled = true;
          submitBtn.disabled = true;
          if (showChoicesBtn) showChoicesBtn.disabled = true;

          fallbackSlot.innerHTML = "";
          fallbackSlot.classList.remove("iw-hidden");
          fallbackSlot.appendChild(
            el("div", "iw-free-text-fallback-banner", bannerText),
          );

          const count = mode.fallbackOptions.length;
          const gridClass =
            count === 2
              ? "iw-choice-grid is-cols-2"
              : count === 3
                ? "iw-choice-grid is-cols-3"
                : "iw-choice-grid";
          const grid = el("div", gridClass);
          choiceBtns.length = 0;

          mode.fallbackOptions.forEach((opt, idx) => {
            const btn = el("button", "iw-choice-btn") as HTMLButtonElement;
            btn.type = "button";
            btn.setAttribute("data-choice-value", opt.value);
            btn.setAttribute("data-math-choice", String(idx + 1));
            btn.setAttribute("aria-label", opt.label);

            const idxBadge = el("span", "iw-choice-idx", String(idx + 1));
            const textWrap = el("span", "iw-choice-text");
            textWrap.appendChild(el("span", "iw-choice-label", opt.label));
            if (opt.sublabel) {
              textWrap.appendChild(el("span", "iw-choice-sub", opt.sublabel));
            }
            btn.append(idxBadge, textWrap);

            btn.onclick = () => {
              if (settled || isStale()) return;
              const isCorrect = checkFreeTextLocal(mode, opt.value, true);
              if (isCorrect) {
                btn.classList.add("is-correct");
                settleRecallSuccess(
                  isPlacement
                    ? "Nice! Concept locked in!"
                    : `Locked in! ${correctDisplay}`,
                  true,
                  false,
                  2,
                );
                return;
              }
              if (isPlacement) {
                settled = true;
                clearKeyListener();
                disableControls();
                hintBtn.disabled = true;
                skipBtn.disabled = true;
                btn.classList.add("is-placement-noted");
                const solveMs = Math.round(performance.now() - startedAt);
                feedback.className = "iw-math-feedback is-retry";
                feedback.textContent = "Good try! Moving on...";
                window.setTimeout(() => {
                  if (isStale()) return;
                  closeDock();
                  opts.onResolve({
                    correct: false,
                    firstTry: false,
                    aided: true,
                    usedWalkthrough: false,
                    solveMs,
                    answer: 0,
                    assistLevel: 2,
                    itemKind: opts.problem.itemKind,
                  });
                }, 460);
                return;
              }
              wrongCount += 1;
              lastWrongNum = 0;
              btn.classList.add("is-wrong");
              shakeEl(btn);
              enterWalkthrough(false);
            };

            choiceBtns.push(btn);
            grid.appendChild(btn);
          });

          fallbackSlot.appendChild(grid);

          bindZoomShortcut((e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const active = document.activeElement;
            if (
              active &&
              (active.tagName === "INPUT" || active.tagName === "TEXTAREA")
            ) {
              return;
            }
            const num = Number(e.key);
            if (Number.isInteger(num) && num >= 1 && num <= choiceBtns.length) {
              e.preventDefault();
              e.stopPropagation();
              choiceBtns[num - 1].click();
            }
          });
        };

        if (showChoicesBtn) {
          showChoicesBtn.onclick = () => {
            if (settled || grading || isStale()) return;
            revealFallbackChoices("Pick the best match:");
          };
        }

        const submitFreeText = async () => {
          if (settled || grading || fallbackRevealed || isStale()) return;
          const rawText = textarea.value.trim();
          if (!rawText) {
            shakeEl(textarea);
            textarea.focus();
            return;
          }

          if (checkFreeTextLocal(mode, rawText, false)) {
            settleRecallSuccess(
              isPlacement
                ? "Spot on! Recall locked in!"
                : `Spot on! ${correctDisplay}`,
              aided,
              wrongCount === 0,
              aided ? 1 : 0,
            );
            return;
          }

          grading = true;
          textarea.disabled = true;
          submitBtn.disabled = true;
          if (showChoicesBtn) showChoicesBtn.disabled = true;
          feedback.className = "iw-math-feedback is-checking";
          feedback.textContent = "Checking...";

          let grade: GradeConceptResponse;
          try {
            if (opts.onGradeFreeText) {
              grade = await opts.onGradeFreeText({
                problemId: opts.problem.id,
                topicId: opts.problem.topicId,
                prompt: opts.problem.prompt,
                userAnswer: rawText,
                expectedAnswer: mode.expectedAnswer,
                acceptedAnswers: mode.acceptedAnswers ?? [],
                rubric: mode.rubric,
                attemptNumber: wrongCount + 1,
              });
            } else {
              grade = {
                correct: false,
                partial: false,
                feedback:
                  opts.problem.hint ??
                  "Not quite. Focus on the core mechanism and try again.",
                matchedLocal: false,
              };
            }
          } catch {
            grade = {
              correct: false,
              partial: false,
              feedback:
                opts.problem.hint ??
                "Could not verify online. Refine the key term or try again.",
              matchedLocal: false,
            };
          }

          if (isStale() || settled) return;
          grading = false;

          if (grade.correct) {
            settleRecallSuccess(
              grade.feedback || `Spot on! ${correctDisplay}`,
              aided,
              wrongCount === 0,
              aided ? 1 : 0,
            );
            return;
          }

          if (isPlacement) {
            settled = true;
            clearKeyListener();
            disableControls();
            hintBtn.disabled = true;
            skipBtn.disabled = true;
            const solveMs = Math.round(performance.now() - startedAt);
            feedback.className = "iw-math-feedback is-retry";
            feedback.textContent = grade.feedback || "Good try! Moving on...";
            window.setTimeout(() => {
              if (isStale()) return;
              closeDock();
              opts.onResolve({
                correct: false,
                firstTry: false,
                aided: false,
                usedWalkthrough: false,
                solveMs,
                answer: 0,
                assistLevel: 0,
                itemKind: opts.problem.itemKind,
              });
            }, 650);
            return;
          }

          wrongCount += 1;
          lastWrongNum = 0;

          if (wrongCount === 1) {
            textarea.disabled = false;
            submitBtn.disabled = false;
            shakeEl(textarea);
            feedback.className = "iw-math-feedback is-retry";
            feedback.textContent = `${grade.feedback} (1 recall try left before 4 choices appear)`;
            textarea.focus();
            textarea.select();
            return;
          }

          expandHelpVisual();
          feedback.className = "iw-math-feedback is-retry";
          feedback.textContent = grade.feedback;
          revealFallbackChoices("Here are 4 choices to help lock it in:");
        };

        submitBtn.onclick = () => void submitFreeText();
        textarea.onkeydown = (e) => {
          e.stopPropagation();
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void submitFreeText();
          }
        };

        if (wrongCount >= 2 && !isPlacement) {
          expandHelpVisual();
          revealFallbackChoices("Here are 4 choices to help lock it in:");
        } else {
          window.setTimeout(() => {
            if (!isStale() && !settled && !fallbackRevealed) textarea.focus();
          }, 30);
        }
        return;
      }

      // ---- Input Mode 1: Multiple Choice ----
      if (mode?.kind === "choice") {
        const mainRow = el("div", "iw-math-main-row is-choice");
        mainRow.appendChild(promptEl);
        contentHost.appendChild(mainRow);
        if (!isVisualGate) contentHost.appendChild(visualSlot);
        contentHost.appendChild(hintBox);

        const count = mode.options.length;
        const gridClass =
          count === 2
            ? "iw-choice-grid is-cols-2"
            : count === 3
              ? "iw-choice-grid is-cols-3"
              : "iw-choice-grid";
        const grid = el("div", gridClass);
        const choiceBtns: HTMLButtonElement[] = [];

        mode.options.forEach((opt, idx) => {
          const iconSvg = renderChoiceIcon(opt.icon, opt.iconOnly ? 44 : 26);
          const btn = el(
            "button",
            iconSvg && opt.iconOnly ? "iw-choice-btn is-icon-only" : "iw-choice-btn",
          );
          btn.type = "button";
          btn.setAttribute("data-choice-value", opt.value);
          btn.setAttribute("data-math-choice", String(idx + 1));
          btn.setAttribute("aria-label", opt.label);
          if (iconSvg && opt.iconOnly) btn.title = opt.label;

          const idxBadge = el("span", "iw-choice-idx", String(idx + 1));
          if (iconSvg && opt.iconOnly) {
            const iconWrap = el("span", "iw-choice-icon-wrap");
            iconWrap.appendChild(iconSvg);
            btn.append(idxBadge, iconWrap);
          } else {
            const textWrap = el("span", "iw-choice-text");
            textWrap.appendChild(el("span", "iw-choice-label", opt.label));
            if (opt.sublabel) {
              textWrap.appendChild(el("span", "iw-choice-sub", opt.sublabel));
            }
            if (iconSvg) {
              const iconWrap = el("span", "iw-choice-icon-wrap");
              iconWrap.appendChild(iconSvg);
              btn.append(idxBadge, iconWrap, textWrap);
            } else {
              btn.append(idxBadge, textWrap);
            }
          }

          btn.onclick = () => {
            if (settled || isStale()) return;
            const isCorrect = checkProblemAnswer(opts.problem, opt.value);
            if (isCorrect) {
              btn.classList.add("is-correct");
            }
            gradeSubmission(opt.value, () => {
              if (isPlacement) {
                btn.classList.add("is-placement-noted");
              } else {
                btn.classList.add("is-wrong");
                shakeEl(btn);
              }
            });
          };

          choiceBtns.push(btn);
          grid.appendChild(btn);
        });

        // For visual group comparisons, let kids tap directly on either group tray too!
        const trays = visualSlot.querySelectorAll<HTMLElement>("[data-group-side]");
        trays.forEach((tray) => {
          const side = tray.getAttribute("data-group-side");
          const matchBtn = choiceBtns.find((b) => b.getAttribute("data-choice-value") === side);
          if (!matchBtn) return;
          tray.classList.add("is-clickable");
          tray.setAttribute("role", "button");
          tray.tabIndex = 0;
          tray.onclick = () => matchBtn.click();
          tray.onkeydown = (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              matchBtn.click();
            }
          };
        });

        disableControls = () => {
          for (const b of choiceBtns) b.disabled = true;
        };

        bindZoomShortcut((e: KeyboardEvent) => {
          if (e.metaKey || e.ctrlKey || e.altKey) return;
          const active = document.activeElement;
          if (
            active &&
            (active.tagName === "INPUT" || active.tagName === "TEXTAREA")
          ) {
            return;
          }
          const num = Number(e.key);
          if (Number.isInteger(num) && num >= 1 && num <= choiceBtns.length) {
            e.preventDefault();
            e.stopPropagation();
            choiceBtns[num - 1].click();
          }
        });

        contentHost.appendChild(grid);
        contentHost.appendChild(feedback);
        return;
      }

      // ---- Input Mode 2: Stacked Fraction ----
      if (mode?.kind === "fraction") {
        const mainRow = el("div", "iw-math-main-row");
        const inputRow = el("div", "iw-math-input-row");

        const fracBox = el("div", "iw-fraction-input");
        const numInput = el("input", "iw-fraction-box") as HTMLInputElement;
        numInput.type = "text";
        numInput.inputMode = this.touch ? "none" : "numeric";
        numInput.autocomplete = "off";
        numInput.placeholder = "?";
        numInput.maxLength = 3;
        numInput.setAttribute("aria-label", "Numerator");
        numInput.setAttribute("data-math-num", "true");

        const bar = el("div", "iw-fraction-bar");

        const denInput = el("input", "iw-fraction-box") as HTMLInputElement;
        denInput.type = "text";
        denInput.inputMode = this.touch ? "none" : "numeric";
        denInput.autocomplete = "off";
        denInput.placeholder = "?";
        denInput.maxLength = 3;
        denInput.setAttribute("aria-label", "Denominator");
        denInput.setAttribute("data-math-den", "true");

        fracBox.append(numInput, bar, denInput);

        const goBtn = el("button", "iw-btn iw-btn-emerald", submitLabelForAction(opts.actionLabel, opts.placementMode));
        goBtn.type = "button";
        goBtn.style.height = "46px";
        goBtn.style.padding = "0 20px";
        goBtn.setAttribute("data-math-submit", "true");

        inputRow.append(fracBox, goBtn);
        mainRow.append(promptEl, inputRow);
        contentHost.appendChild(mainRow);
        if (!isVisualGate) contentHost.appendChild(visualSlot);
        contentHost.appendChild(hintBox);

        let activeField: HTMLInputElement = numInput;
        numInput.onfocus = () => {
          activeField = numInput;
        };
        denInput.onfocus = () => {
          activeField = denInput;
        };
        focusPrimaryInput = () => activeField.focus({ preventScroll: true });
        disableControls = () => {
          numInput.disabled = true;
          denInput.disabled = true;
          goBtn.disabled = true;
        };

        const submitFraction = () => {
          if (settled) return;
          const nRaw = numInput.value.trim();
          const dRaw = denInput.value.trim();
          if (!nRaw || !/^-?\d+$/.test(nRaw)) {
            numInput.focus();
            return;
          }
          if (!dRaw || !/^\d+$/.test(dRaw) || Number(dRaw) <= 0) {
            denInput.focus();
            return;
          }
          const assembled = `${nRaw}/${dRaw}`;
          gradeSubmission(assembled, () => {
            if (isPlacement) return;
            shakeEl(fracBox);
            numInput.value = "";
            denInput.value = "";
            activeField = numInput;
            numInput.focus();
          });
        };

        goBtn.onclick = submitFraction;

        const allowNegNum = mode.numerator < 0;
        const handleFracKeyDown = (field: "num" | "den", e: KeyboardEvent) => {
          e.stopPropagation();
          if (e.key === "/" || (field === "num" && e.key === "ArrowDown")) {
            e.preventDefault();
            activeField = denInput;
            denInput.focus();
            return;
          }
          if (field === "den" && e.key === "ArrowUp") {
            e.preventDefault();
            activeField = numInput;
            numInput.focus();
            return;
          }
          if (field === "den" && e.key === "Backspace" && denInput.value === "") {
            e.preventDefault();
            activeField = numInput;
            numInput.focus();
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            if (field === "num" && !denInput.value.trim()) {
              activeField = denInput;
              denInput.focus();
            } else {
              submitFraction();
            }
            return;
          }
          if (
            e.key.length === 1 &&
            !/\d/.test(e.key) &&
            !(field === "num" && allowNegNum && e.key === "-")
          ) {
            e.preventDefault();
          }
        };
        numInput.onkeydown = (e) => handleFracKeyDown("num", e);
        denInput.onkeydown = (e) => handleFracKeyDown("den", e);

        const numpad = el("div", "iw-numpad");
        const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
        for (const k of keys) {
          const kb = el("button", "iw-num-key", k);
          kb.type = "button";
          kb.onclick = () => {
            if (settled) return;
            if (activeField.value.length < 3) activeField.value += k;
            activeField.focus();
          };
          numpad.appendChild(kb);
        }
        const slashKey = el("button", "iw-num-key is-op", "/");
        slashKey.type = "button";
        slashKey.title = "Switch numerator and denominator";
        slashKey.onclick = () => {
          if (settled) return;
          activeField = activeField === numInput ? denInput : numInput;
          activeField.focus();
        };
        numpad.appendChild(slashKey);

        const backKey = el("button", "iw-num-key is-back", "⌫");
        backKey.type = "button";
        backKey.title = "Backspace";
        backKey.onclick = () => {
          if (settled) return;
          if (activeField.value.length > 0) {
            activeField.value = activeField.value.slice(0, -1);
          } else if (activeField === denInput) {
            activeField = numInput;
          }
          activeField.focus();
        };
        numpad.appendChild(backKey);
        numpad.style.setProperty("--iw-num-cols", String(numpad.childElementCount));
        contentHost.appendChild(numpad);
        contentHost.appendChild(feedback);

        window.setTimeout(() => {
          if (!isStale() && !settled) numInput.focus();
        }, 30);
        return;
      }

      // ---- Input Mode 3: Digital Clock Time ----
      if (mode?.kind === "time") {
        const mainRow = el("div", "iw-math-main-row");
        const inputRow = el("div", "iw-math-input-row");

        const timeBox = el("div", "iw-time-input");
        const hourInput = el("input", "iw-time-box") as HTMLInputElement;
        hourInput.type = "text";
        hourInput.inputMode = this.touch ? "none" : "numeric";
        hourInput.autocomplete = "off";
        hourInput.placeholder = "H";
        hourInput.maxLength = 2;
        hourInput.setAttribute("aria-label", "Hour");
        hourInput.setAttribute("data-math-hour", "true");

        const colon = el("span", "iw-time-colon", ":");

        const minInput = el("input", "iw-time-box") as HTMLInputElement;
        minInput.type = "text";
        minInput.inputMode = this.touch ? "none" : "numeric";
        minInput.autocomplete = "off";
        minInput.placeholder = "MM";
        minInput.maxLength = 2;
        minInput.setAttribute("aria-label", "Minute");
        minInput.setAttribute("data-math-min", "true");

        timeBox.append(hourInput, colon, minInput);

        const goBtn = el("button", "iw-btn iw-btn-emerald", submitLabelForAction(opts.actionLabel, opts.placementMode));
        goBtn.type = "button";
        goBtn.style.height = "46px";
        goBtn.style.padding = "0 20px";
        goBtn.setAttribute("data-math-submit", "true");

        inputRow.append(timeBox, goBtn);
        mainRow.append(promptEl, inputRow);
        contentHost.appendChild(mainRow);
        if (!isVisualGate) contentHost.appendChild(visualSlot);
        contentHost.appendChild(hintBox);

        let activeField: HTMLInputElement = hourInput;
        hourInput.onfocus = () => {
          activeField = hourInput;
        };
        minInput.onfocus = () => {
          activeField = minInput;
        };
        focusPrimaryInput = () => activeField.focus({ preventScroll: true });
        disableControls = () => {
          hourInput.disabled = true;
          minInput.disabled = true;
          goBtn.disabled = true;
        };

        const submitTime = () => {
          if (settled) return;
          const hRaw = hourInput.value.trim();
          const mRaw = minInput.value.trim();
          if (!hRaw || !/^\d{1,2}$/.test(hRaw)) {
            hourInput.focus();
            return;
          }
          if (!mRaw || !/^\d{1,2}$/.test(mRaw)) {
            minInput.focus();
            return;
          }
          if (mRaw.length < 2) {
            feedback.className = "iw-math-feedback is-retry";
            feedback.textContent =
              "Enter 2 digits for minutes, like 05 or 30.";
            minInput.focus();
            return;
          }
          const assembled = `${hRaw}:${mRaw.padStart(2, "0")}`;
          gradeSubmission(assembled, () => {
            if (isPlacement) return;
            shakeEl(timeBox);
            hourInput.value = "";
            minInput.value = "";
            activeField = hourInput;
            hourInput.focus();
          });
        };

        goBtn.onclick = submitTime;

        hourInput.oninput = () => {
          hourInput.value = hourInput.value.replace(/\D/g, "").slice(0, 2);
          if (hourInput.value.length === 2) {
            activeField = minInput;
            minInput.focus();
          }
        };
        minInput.oninput = () => {
          minInput.value = minInput.value.replace(/\D/g, "").slice(0, 2);
        };

        hourInput.onkeydown = (e) => {
          e.stopPropagation();
          if (e.key === ":" || e.key === "ArrowRight") {
            e.preventDefault();
            activeField = minInput;
            minInput.focus();
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            if (!minInput.value.trim()) {
              activeField = minInput;
              minInput.focus();
            } else {
              submitTime();
            }
            return;
          }
          if (e.key.length === 1 && !/\d/.test(e.key)) e.preventDefault();
        };
        minInput.onkeydown = (e) => {
          e.stopPropagation();
          if (
            (e.key === "Backspace" && minInput.value === "") ||
            (e.key === "ArrowLeft" && minInput.selectionStart === 0)
          ) {
            e.preventDefault();
            activeField = hourInput;
            hourInput.focus();
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            submitTime();
            return;
          }
          if (e.key.length === 1 && !/\d/.test(e.key)) e.preventDefault();
        };

        const numpad = el("div", "iw-numpad");
        const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
        for (const k of keys) {
          const kb = el("button", "iw-num-key", k);
          kb.type = "button";
          kb.onclick = () => {
            if (settled) return;
            if (activeField.value.length < 2) {
              activeField.value += k;
              if (activeField === hourInput && hourInput.value.length === 2) {
                activeField = minInput;
              }
            }
            activeField.focus();
          };
          numpad.appendChild(kb);
        }
        const colonKey = el("button", "iw-num-key is-op", ":");
        colonKey.type = "button";
        colonKey.title = "Switch hours and minutes";
        colonKey.onclick = () => {
          if (settled) return;
          activeField = activeField === hourInput ? minInput : hourInput;
          activeField.focus();
        };
        numpad.appendChild(colonKey);

        const backKey = el("button", "iw-num-key is-back", "⌫");
        backKey.type = "button";
        backKey.title = "Backspace";
        backKey.onclick = () => {
          if (settled) return;
          if (activeField.value.length > 0) {
            activeField.value = activeField.value.slice(0, -1);
          } else if (activeField === minInput) {
            activeField = hourInput;
          }
          activeField.focus();
        };
        numpad.appendChild(backKey);
        numpad.style.setProperty("--iw-num-cols", String(numpad.childElementCount));
        contentHost.appendChild(numpad);
        contentHost.appendChild(feedback);

        window.setTimeout(() => {
          if (!isStale() && !settled) hourInput.focus();
        }, 30);
        return;
      }

      // ---- Input Mode 4: Numeric (Default, supports negatives & decimals) ----
      const numCfg = mode?.kind === "numeric" ? mode : undefined;
      const maxLen = numCfg?.maxLength ?? 8;
      const allowNegative =
        Boolean(numCfg?.allowNegative) || opts.problem.answer < 0;
      const allowDecimal =
        Boolean(numCfg?.allowDecimal) || !Number.isInteger(opts.problem.answer);

      const mainRow = el("div", "iw-math-main-row");
      const inputRow = el("div", "iw-math-input-row");
      const input = el("input", "iw-math-answer") as HTMLInputElement;
      input.type = "text";
      input.inputMode = this.touch ? "none" : allowDecimal ? "decimal" : "numeric";
      input.autocomplete = "off";
      input.placeholder = "?";
      input.maxLength = maxLen;
      input.setAttribute("data-math-input", "true");

      const goBtn = el("button", "iw-btn iw-btn-emerald", submitLabelForAction(opts.actionLabel, opts.placementMode));
      goBtn.type = "button";
      goBtn.style.height = "46px";
      goBtn.style.padding = "0 20px";
      goBtn.setAttribute("data-math-submit", "true");
      inputRow.append(input, goBtn);

      mainRow.append(promptEl, inputRow);
      contentHost.appendChild(mainRow);
      if (!isVisualGate) contentHost.appendChild(visualSlot);
      contentHost.appendChild(hintBox);

      focusPrimaryInput = () => input.focus({ preventScroll: true });
      disableControls = () => {
        input.disabled = true;
        goBtn.disabled = true;
      };

      const numpad = el("div", "iw-numpad");
      const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
      for (const k of keys) {
        const kb = el("button", "iw-num-key", k);
        kb.type = "button";
        kb.onclick = () => {
          if (settled) return;
          if (input.value.length < maxLen) input.value += k;
          input.focus();
        };
        numpad.appendChild(kb);
      }

      if (allowNegative) {
        const negKey = el("button", "iw-num-key is-op", "−");
        negKey.type = "button";
        negKey.title = "Positive or negative";
        negKey.onclick = () => {
          if (settled) return;
          if (input.value.startsWith("-") || input.value.startsWith("−")) {
            input.value = input.value.slice(1);
          } else if (input.value.length < maxLen) {
            input.value = `-${input.value}`;
          }
          input.focus();
        };
        numpad.appendChild(negKey);
      }

      if (allowDecimal) {
        const decKey = el("button", "iw-num-key is-op", ".");
        decKey.type = "button";
        decKey.title = "Decimal point";
        decKey.onclick = () => {
          if (settled) return;
          if (!input.value.includes(".") && input.value.length < maxLen) {
            input.value += ".";
          }
          input.focus();
        };
        numpad.appendChild(decKey);
      }

      const backKey = el("button", "iw-num-key is-back", "⌫");
      backKey.type = "button";
      backKey.title = "Backspace";
      backKey.onclick = () => {
        if (settled) return;
        input.value = input.value.slice(0, -1);
        input.focus();
      };
      numpad.appendChild(backKey);
      numpad.style.setProperty("--iw-num-cols", String(numpad.childElementCount));
      contentHost.appendChild(numpad);
      contentHost.appendChild(feedback);

      const submitNumeric = () => {
        if (settled) return;
        const raw = input.value.trim().replace(/[−]/g, "-");
        if (!raw || raw === "-" || raw === "." || raw === "-.") {
          input.focus();
          return;
        }
        gradeSubmission(raw, () => {
          if (isPlacement) return;
          shakeEl(input);
          input.value = "";
          input.focus();
        });
      };

      if (wrongCount > 0) {
        feedback.className = "iw-math-feedback is-retry";
        feedback.textContent = wrongCount === 1 ? "2 tries left." : "One more try!";
        if (wrongCount === 2) expandHelpVisual();
      }
      goBtn.onclick = submitNumeric;
      input.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          submitNumeric();
          return;
        }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.key.length === 1) {
          const isDigit = /\d/.test(e.key);
          const isMinus = allowNegative && (e.key === "-" || e.key === "−");
          const isDot = allowDecimal && e.key === "." && !input.value.includes(".");
          if (!isDigit && !isMinus && !isDot) {
            e.preventDefault();
          }
        }
      };

      window.setTimeout(() => {
        if (!isStale() && !settled) input.focus();
      }, 30);
    };

    const topicId = opts.problem.topicId;
    const shouldShowDemo =
      !isPlacement &&
      Boolean(opts.problem.newTopic) &&
      Boolean(topicId) &&
      !this.seenDemoTopics.has(topicId!) &&
      Boolean(opts.onFetchDemo);

    if (shouldShowDemo && topicId && opts.onFetchDemo) {
      this.mathLayer.classList.remove("is-visual-gate");
      card.classList.remove("is-visual-gate");
      const loadingWrap = el("div", "iw-math-teach-view");
      loadingWrap.append(
        el(
          "div",
          "iw-math-eyebrow is-demo",
          isCustomTrack ? "NEW CONCEPT" : "NEW MATH SKILL",
        ),
        el("div", "iw-math-teach-title", opts.problem.topicLabel ?? "New Skill"),
        el("p", "iw-math-teach-script", "Preparing a quick example..."),
      );
      if (opts.onCancel) {
        const backBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Back");
        backBtn.type = "button";
        backBtn.onclick = () => {
          if (settled) return;
          settled = true;
          closeDock();
          opts.onCancel?.();
        };
        const row = el("div", "iw-math-teach-actions");
        row.appendChild(backBtn);
        loadingWrap.appendChild(row);
      }
      card.appendChild(loadingWrap);

      void opts
        .onFetchDemo(topicId)
        .catch(() => null)
        .then((demo) => {
          if (isStale() || settled) return;
          if (!demo) {
            renderProblemPhase();
            return;
          }

          card.innerHTML = "";
          const wrap = el("div", "iw-math-teach-view");
          wrap.setAttribute("data-math-demo", "true");

          const top = el("div", "iw-math-top-row");
          top.appendChild(
            el(
              "div",
              "iw-math-eyebrow is-demo",
              isCustomTrack || opts.problem.input?.kind === "free_text"
                ? "NEW CONCEPT"
                : "NEW MATH SKILL",
            ),
          );
          if (opts.onCancel) {
            const backBtn = el("button", "iw-math-mini-btn", "Back");
            backBtn.type = "button";
            backBtn.onclick = () => {
              if (settled) return;
              settled = true;
              closeDock();
              opts.onCancel?.();
            };
            top.appendChild(backBtn);
          }

          const title = el("div", "iw-math-teach-title", demo.kidLabel);
          const demoAns = demo.example.answerText ?? String(demo.example.answer);
          const demoShortArith = isRawArithmeticExpression(demo.example.prompt);
          wrap.append(top, title);
          if (!demoShortArith) {
            wrap.appendChild(
              el("div", "iw-math-teach-question", demo.example.prompt.trim()),
            );
          }
          const demoVisual = renderVisualCompat(demo.example.visual, false);
          if (demoVisual) wrap.appendChild(demoVisual);

          const demoChoices = renderTeachChoicePreview(demo.example.input);
          if (demoChoices) wrap.appendChild(demoChoices);

          const eq = el(
            "div",
            "iw-math-teach-equation",
            demoShortArith
              ? `${demo.example.prompt.trim()} = ${demoAns}`
              : `Answer: ${demoAns}`,
          );
          wrap.appendChild(eq);

          const scriptEl = el("p", "iw-math-teach-script", demo.script);

          const actions = el("div", "iw-math-teach-actions");
          const hearBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm");
          hearBtn.type = "button";
          hearBtn.innerHTML = `${UI_ICONS.speaker(14)}<span>Hear it again</span>`;
          hearBtn.onclick = () => opts.onSpeak(demo.script);

          const tryBtn = el(
            "button",
            "iw-btn iw-btn-emerald iw-btn-sm",
            isCustomTrack ? "Got it, test me!" : "Got it, let me try!",
          );
          tryBtn.type = "button";
          tryBtn.setAttribute("data-math-demo-go", "true");
          const acceptDemo = () => {
            if (isStale() || settled || tryBtn.disabled) return;
            tryBtn.disabled = true;
            clearKeyListener();
            opts.onStopSpeech?.();
            this.seenDemoTopics.add(topicId);
            void opts.onAckDemo?.(topicId);
            renderProblemPhase();
          };
          tryBtn.onclick = acceptDemo;

          actions.append(hearBtn);
          if (opts.onJumpToWorkshop) {
            const wsBtn = el(
              "button",
              "iw-btn iw-btn-teal iw-btn-sm",
              "Study in Workshop",
            );
            wsBtn.type = "button";
            wsBtn.setAttribute("data-math-study-workshop", "true");
            wsBtn.onclick = () => {
              if (isStale() || settled) return;
              settled = true;
              closeDock();
              opts.onJumpToWorkshop?.(topicId);
            };
            actions.appendChild(wsBtn);
          }
          actions.append(tryBtn);
          wrap.append(scriptEl, actions);
          card.appendChild(wrap);
          speakIfAuto(demo.script);

          clearKeyListener();
          const onDemoKey = (e: KeyboardEvent) => {
            if (isStale() || settled || tryBtn.disabled) return;
            if (document.querySelector(".iw-diagram-lightbox, .iw-plate-lightbox")) return;
            if (e.key === "Enter" || e.key === " ") {
              const active = document.activeElement;
              if (active?.tagName === "BUTTON" && active !== tryBtn) return;
              e.preventDefault();
              e.stopPropagation();
              acceptDemo();
            }
          };
          window.addEventListener("keydown", onDemoKey);
          this.mathKeyCleanup = () =>
            window.removeEventListener("keydown", onDemoKey);
        });
      return;
    }

    renderProblemPhase();
  }

  showCatchNicknameModal(
    monster: OwnedMonster,
    onDone: (nickname: string, swapIntoSlot?: number | null) => void,
    opts?: { party?: OwnedMonster[]; xpSummary?: string },
  ) {
    const sp = MONSTER_SPECIES[monster.speciesId];
    const party = opts?.party ?? [];
    const canSwapIntoParty = !monster.inParty && party.length > 0;
    let enteredNickname = monster.nickname ?? "";

    this.modalLayer.innerHTML = "";
    this.modalLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal");
    this.modalLayer.appendChild(modal);

    const finish = (swapIntoSlot?: number | null) => {
      this.modalLayer.classList.add("iw-hidden");
      onDone(enteredNickname.trim(), swapIntoSlot);
    };

    const renderSwapStep = () => {
      const caughtLabel = enteredNickname.trim() || sp.name;
      modal.innerHTML = "";
      modal.style.maxWidth = "600px";
      modal.style.textAlign = "center";

      modal.innerHTML = `
        <div class="iw-brand-badge">${UI_ICONS.party(16)}<span>Party Full (${party.length}/${MAX_PARTY_SIZE})</span></div>
        <h2 class="iw-title" style="margin-top:6px;">Choose a Wildling to send to camp</h2>
        <p class="iw-subtitle" style="margin-bottom:0;">Pick a teammate to head to camp so ${escapeHtml(caughtLabel)} can join your active party.</p>
      `;

      const grid = el("div", "iw-catch-swap-grid");
      party.forEach((mon, idx) => {
        const slot = mon.partySlot ?? idx;
        const isLead = slot === 0;
        const ratio = mon.hp / Math.max(1, mon.maxHp);
        const card = el(
          "button",
          `iw-catch-swap-card${isLead ? " is-lead" : ""}`,
        );
        card.type = "button";
        card.setAttribute("data-catch-swap-slot", String(slot));
        card.innerHTML = `
          ${portraitHtml(mon.speciesId, "iw-catch-swap-avatar", isLead)}
          <div class="iw-catch-swap-body">
            <div class="iw-catch-swap-top">
              <span class="iw-catch-swap-name">
                ${isLead ? '<span class="iw-catch-swap-lead">Lead</span>' : ""}
                <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(monsterDisplayName(mon))}</span>
              </span>
              ${speciesElementsHtml(mon.speciesId, 10, false)}
            </div>
            <div class="iw-catch-swap-meta">
              <span>Lv. ${mon.level}</span>
              <span class="iw-num">${mon.hp}/${mon.maxHp} HP</span>
            </div>
            <div class="iw-hp-track" style="height:7px;">
              <div class="iw-hp-fill ${hpClass(ratio)}" style="width:${Math.round(ratio * 100)}%"></div>
            </div>
          </div>
        `;
        card.onclick = () => finish(slot);
        grid.appendChild(card);
      });

      const footer = el("div", "iw-catch-swap-footer");
      const backBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Back");
      backBtn.type = "button";
      backBtn.setAttribute("data-catch-swap-back", "true");
      backBtn.onclick = () => renderNicknameStep();

      const sendCampBtn = el(
        "button",
        "iw-btn iw-btn-secondary iw-btn-sm",
        `Send ${caughtLabel} to Camp Instead`,
      );
      sendCampBtn.type = "button";
      sendCampBtn.setAttribute("data-catch-send-camp", "true");
      sendCampBtn.onclick = () => finish(null);

      footer.append(backBtn, sendCampBtn);
      modal.append(grid, footer);
    };

    const renderNicknameStep = () => {
      modal.innerHTML = "";
      modal.style.maxWidth = "460px";
      modal.style.textAlign = "center";

      const statusHtml = monster.inParty
        ? `<div class="iw-catch-status-pill is-joined">${UI_ICONS.party(14)}<span>${
            typeof monster.partySlot === "number"
              ? `Party #${monster.partySlot + 1} · Joined your active party!`
              : "Joined your active party!"
          }</span></div>`
        : canSwapIntoParty
          ? `<div class="iw-catch-status-pill is-full">${UI_ICONS.party(14)}<span>Your party is full (${party.length}/${MAX_PARTY_SIZE})!</span></div>`
          : "";

      const xpHtml = opts?.xpSummary
        ? `<div class="iw-catch-status-pill is-xp"><span>${escapeHtml(opts.xpSummary)}</span></div>`
        : "";

      modal.innerHTML = `
        <div class="iw-catch-portrait-wrap">
          ${portraitHtml(monster.speciesId, "iw-catch-portrait", true)}
        </div>
        <div class="iw-brand-badge">${UI_ICONS.orb(16)}<span>New Friend Caught!</span></div>
        <h2 class="iw-title" style="margin-top:4px;">You caught ${escapeHtml(sp.name)}!</h2>
        ${statusHtml}
        ${xpHtml}
        <p class="iw-subtitle">${escapeHtml(sp.lore)}</p>
      `;

      const input = el("input", "iw-input") as HTMLInputElement;
      input.placeholder = `Give ${sp.name} a nickname (optional)`;
      input.value = enteredNickname;
      input.maxLength = 24;
      input.style.textAlign = "center";
      input.style.marginBottom = "14px";
      input.setAttribute("data-nickname-input", "true");
      input.oninput = () => {
        enteredNickname = input.value;
      };

      if (canSwapIntoParty) {
        const actions = el("div", "iw-catch-actions");

        const swapBtn = el("button", "iw-btn iw-btn-emerald", "Swap Into Party");
        swapBtn.type = "button";
        swapBtn.setAttribute("data-catch-swap-open", "true");
        swapBtn.onclick = () => {
          enteredNickname = input.value;
          renderSwapStep();
        };

        const campBtn = el("button", "iw-btn iw-btn-secondary", "Send to Camp");
        campBtn.type = "button";
        campBtn.setAttribute("data-catch-send-camp", "true");
        campBtn.onclick = () => {
          enteredNickname = input.value;
          finish(null);
        };

        input.onkeydown = (e) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            enteredNickname = input.value;
            renderSwapStep();
          }
        };

        actions.append(swapBtn, campBtn);
        modal.append(input, actions);
      } else {
        const saveBtn = el("button", "iw-btn iw-btn-emerald", "Welcome to the Team!");
        saveBtn.type = "button";
        saveBtn.style.width = "100%";
        saveBtn.setAttribute("data-nickname-save", "true");
        saveBtn.onclick = () => {
          enteredNickname = input.value;
          finish(null);
        };
        input.onkeydown = (e) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            enteredNickname = input.value;
            finish(null);
          }
        };

        modal.append(input, saveBtn);
      }

      if (!this.touch) window.setTimeout(() => input.focus(), 40);
    };

    renderNicknameStep();
  }

  showMoveLearnModal(opts: {
    monster: OwnedMonster;
    newMove: MonsterMove;
    onChooseReplace: (replaceMoveId: string) => void;
    onKeepOld: () => void;
  }) {
    const { monster, newMove, onChooseReplace, onKeepOld } = opts;
    const name = monsterDisplayName(monster);
    const currentMoves = getActiveMonsterMoves(monster);
    const newTh = ELEMENT_THEMES[newMove.element];

    this.modalLayer.innerHTML = "";
    this.modalLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal iw-move-learn-modal");
    modal.style.maxWidth = "560px";

    const newPowerLabel =
      newMove.power > 0
        ? `Power ${newMove.power}`
        : newMove.category === "heal"
          ? "Healing Move"
          : newMove.category === "status"
            ? "Status Move"
            : "Boost Move";

    modal.innerHTML = `
      <div class="iw-brand-badge">${UI_ICONS.party(16)}<span>New Move Unlocked!</span></div>
      <h2 class="iw-title" style="margin-top:6px;">${escapeHtml(name)} wants to learn ${escapeHtml(newMove.name)}!</h2>
      <p class="iw-subtitle" style="margin-bottom:12px;">${escapeHtml(name)} already knows 4 moves. Pick a move below to replace, or keep its current moves.</p>
      <div class="iw-move-learn-new" style="--el-bg:${newTh.pillBg};--el-border:${newTh.pillBorder};">
        <div class="iw-move-learn-head">
          <strong>${escapeHtml(newMove.name)}</strong>
          ${elementPillHtml(newMove.element, 12)}
          ${newMove.badgeTag ? `<span class="iw-move-learn-tag">${escapeHtml(newMove.badgeTag)}</span>` : ""}
          <span class="iw-move-learn-pwr">${newPowerLabel}</span>
        </div>
        <div class="iw-move-learn-desc">${escapeHtml(newMove.description)}</div>
      </div>
    `;

    const grid = el("div", "iw-move-learn-grid");
    for (const oldMv of currentMoves) {
      const th = ELEMENT_THEMES[oldMv.element];
      const card = el("button", "iw-move-learn-option");
      card.type = "button";
      card.setAttribute("data-replace-move", oldMv.id);
      card.style.setProperty("--el-border", th.pillBorder);
      const pwr =
        oldMv.power > 0
          ? `Power ${oldMv.power}`
          : oldMv.category === "heal"
            ? "Heal"
            : oldMv.category === "status"
              ? "Status"
              : "Boost";
      card.innerHTML = `
        <div class="iw-move-learn-head">
          <strong>Forget ${escapeHtml(oldMv.name)}</strong>
          ${elementPillHtml(oldMv.element, 11)}
        </div>
        <div class="iw-move-learn-meta">${pwr}${oldMv.badgeTag ? ` · ${escapeHtml(oldMv.badgeTag)}` : ""}</div>
        <div class="iw-move-learn-desc">${escapeHtml(oldMv.description)}</div>
      `;
      card.onclick = () => {
        this.modalLayer.classList.add("iw-hidden");
        onChooseReplace(oldMv.id);
      };
      grid.appendChild(card);
    }

    const keepBtn = el("button", "iw-btn iw-btn-secondary", `Keep Current Moves (Skip ${newMove.name})`);
    keepBtn.type = "button";
    keepBtn.style.width = "100%";
    keepBtn.style.marginTop = "12px";
    keepBtn.setAttribute("data-keep-old-moves", "true");
    keepBtn.onclick = () => {
      this.modalLayer.classList.add("iw-hidden");
      onKeepOld();
    };

    modal.append(grid, keepBtn);
    this.modalLayer.appendChild(modal);
  }

  /**
   * Transparent full-screen HUD over the live 3D Silhouette Evolution Stage.
   * Keeps the entire center viewport clear so the actual 3D Wildlings flash & transform in 3D!
   */
  showEvolutionHud(opts: {
    headline: string;
    subtitle: string;
    canCancel: boolean;
    onCancel?: () => void;
  }) {
    this.setModeVisibility("evolution");
    this.evolutionLayer.innerHTML = "";
    this.evolutionLayer.classList.remove("iw-hidden");

    this.evolutionLayer.innerHTML = `
      <div class="iw-evo-screen-flash" data-evo-flash="true"></div>
      <div class="iw-evo-hud-top">
        <div class="iw-brand-badge iw-evo-badge">${UI_ICONS.sparkle(15)}<span data-evo-badge-text="true">Evolution</span></div>
        <button type="button" class="iw-evo-cancel-btn iw-interactive${opts.canCancel ? "" : " iw-hidden"}" data-cancel-evolution="true">Stop (B)</button>
      </div>
      <div class="iw-evo-dialogue-bar iw-interactive" data-evolution-modal="true">
        <div class="iw-evo-dialogue-copy">
          <h2 class="iw-evo-headline" data-evo-headline="true">${escapeHtml(opts.headline)}</h2>
          <p class="iw-evo-sub" data-evo-sub="true">${escapeHtml(opts.subtitle)}</p>
          <div class="iw-evo-reveal-details iw-hidden" data-evo-details="true"></div>
        </div>
        <div class="iw-evo-actions" data-evo-actions="true"></div>
      </div>
    `;

    const cancelBtn = this.evolutionLayer.querySelector<HTMLButtonElement>(
      "[data-cancel-evolution]",
    );
    if (cancelBtn && opts.onCancel) {
      cancelBtn.onclick = opts.onCancel;
    }
  }

  updateEvolutionHud(opts: {
    badge?: string;
    headline: string;
    subtitle: string;
    canCancel: boolean;
    revealedSpeciesId?: MonsterSpeciesId;
    statGains?: { maxHp: number; attack: number; defense: number; speed: number };
    learnedMoves?: MonsterMove[];
    continueLabel?: string;
    onContinue?: () => void;
  }) {
    const badgeText = this.evolutionLayer.querySelector<HTMLElement>("[data-evo-badge-text]");
    const cancelBtn = this.evolutionLayer.querySelector<HTMLButtonElement>("[data-cancel-evolution]");
    const headlineEl = this.evolutionLayer.querySelector<HTMLElement>("[data-evo-headline]");
    const subEl = this.evolutionLayer.querySelector<HTMLElement>("[data-evo-sub]");
    const detailsEl = this.evolutionLayer.querySelector<HTMLElement>("[data-evo-details]");
    const actionsEl = this.evolutionLayer.querySelector<HTMLElement>("[data-evo-actions]");
    if (!headlineEl || !subEl || !detailsEl || !actionsEl) return;

    if (badgeText && opts.badge) badgeText.textContent = opts.badge;
    if (cancelBtn) cancelBtn.classList.toggle("iw-hidden", !opts.canCancel);
    headlineEl.textContent = opts.headline;
    subEl.textContent = opts.subtitle;

    if (opts.revealedSpeciesId) {
      const g = opts.statGains;
      const statChips = g
        ? [
            g.maxHp > 0 ? `<span class="iw-evo-stat-chip">HP +${g.maxHp}</span>` : "",
            g.attack > 0 ? `<span class="iw-evo-stat-chip">ATK +${g.attack}</span>` : "",
            g.defense > 0 ? `<span class="iw-evo-stat-chip">DEF +${g.defense}</span>` : "",
            g.speed > 0 ? `<span class="iw-evo-stat-chip">SPD +${g.speed}</span>` : "",
          ]
            .filter(Boolean)
            .join("")
        : "";
      const learned = opts.learnedMoves ?? [];
      detailsEl.innerHTML = `
        <div class="iw-evo-type-row">
          ${speciesElementsHtml(opts.revealedSpeciesId, 12)}
          ${statChips}
          ${
            learned.length > 0
              ? `<span class="iw-evo-move-note">Learned ${escapeHtml(learned.map((m) => m.name).join(" and "))}!</span>`
              : ""
          }
        </div>
      `;
      detailsEl.classList.remove("iw-hidden");
    } else {
      detailsEl.innerHTML = "";
      detailsEl.classList.add("iw-hidden");
    }

    actionsEl.innerHTML = "";
    if (opts.continueLabel && opts.onContinue) {
      const btn = el(
        "button",
        `iw-btn ${opts.revealedSpeciesId ? "iw-btn-emerald" : "iw-btn-secondary"}`,
        opts.continueLabel,
      );
      btn.type = "button";
      btn.setAttribute("data-evolution-continue", "true");
      btn.onclick = opts.onContinue;
      actionsEl.appendChild(btn);
    }
  }

  triggerEvolutionFlash() {
    const flashEl = this.evolutionLayer.querySelector<HTMLElement>("[data-evo-flash]");
    if (!flashEl) return;
    flashEl.classList.remove("is-bursting");
    void flashEl.offsetWidth;
    flashEl.classList.add("is-bursting");
  }

  closeEvolutionHud() {
    this.evolutionLayer.innerHTML = "";
    this.evolutionLayer.classList.add("iw-hidden");
  }

  showBestiary(state: MonsterSaveState, selected?: OwnedMonster) {
    this.setModeVisibility("bestiary");
    const active =
      selected ??
      state.monsters.find((m) => m.id === this.selectedBestiaryId) ??
      state.monsters[0];
    this.selectedBestiaryId = active?.id ?? null;

    this.bestiaryLayer.innerHTML = "";

    // Left panel: caught team + undiscovered species tracker
    const left = el("div", "iw-bestiary-panel iw-interactive");
    const leftTitle = el("div", "iw-bestiary-panel-title");
    leftTitle.innerHTML = `<span style="display:inline-flex;align-items:center;gap:7px;">${UI_ICONS.bestiary(20)}<span>Field Bestiary</span></span><span class="iw-bestiary-count-chip">${state.discoveredSpecies.length} / ${MONSTER_SPECIES_IDS.length}</span>`;
    left.appendChild(leftTitle);

    for (const mon of state.monsters) {
      const sp = MONSTER_SPECIES[mon.speciesId];
      const item = el(
        "button",
        `iw-bestiary-item ${active?.id === mon.id ? "is-selected" : ""}`,
      );
      item.type = "button";
      item.innerHTML = `
        ${portraitHtml(mon.speciesId, "iw-bestiary-thumb")}
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px;font-family:var(--iw-font-display);font-weight:700;font-size:14.5px;">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(monsterDisplayName(mon))}</span>
            <span style="font-size:12px;color:#b85814;">Lv.${mon.level}</span>
          </div>
          <div style="font-size:11.5px;font-weight:700;color:var(--iw-ink-soft);margin-top:2px;">
            ${escapeHtml(sp.name)} · ${mon.inParty ? (mon.partySlot === 0 ? "Lead Partner" : `Party #${(mon.partySlot ?? 0) + 1}`) : "In Camp"}
          </div>
        </div>
      `;
      item.onclick = () => {
        this.selectedBestiaryId = mon.id;
        this.cb.onSelectBestiaryMonster(mon);
        this.showBestiary(state, mon);
      };
      left.appendChild(item);
    }

    // Undiscovered species silhouettes
    const missing = MONSTER_SPECIES_IDS.filter(
      (id) => !state.discoveredSpecies.includes(id),
    );
    if (missing.length > 0) {
      left.appendChild(el("div", "iw-bestiary-sep", "Still Wild in the Valley"));
      for (const id of missing) {
        const sp = MONSTER_SPECIES[id];
        const pre = getPreEvolution(id);
        const typeNames = getSpeciesElements(id)
          .map((e) => ELEMENT_LABELS[e])
          .join(" / ");
        const hintLine = pre
          ? `Evolves from ${MONSTER_SPECIES[pre.speciesId].name} at Lv. ${pre.level}`
          : `Habitat: ${sp.habitat}`;
        const locked = el("div", "iw-bestiary-item is-locked");
        locked.innerHTML = `
          <div class="iw-bestiary-locked-thumb">${UI_ICONS.mystery(20)}</div>
          <div style="flex:1;min-width:0;">
            <div style="font-family:var(--iw-font-display);font-weight:700;font-size:14px;color:var(--iw-ink);">??? (${escapeHtml(typeNames)})</div>
            <div style="font-size:11.5px;font-weight:700;color:var(--iw-ink-soft);margin-top:1px;">${escapeHtml(hintLine)}</div>
          </div>
        `;
        left.appendChild(locked);
      }
    }

    const closeBtn = el("button", "iw-btn iw-btn-secondary", "Back to Valley");
    closeBtn.type = "button";
    closeBtn.style.marginTop = "auto";
    closeBtn.setAttribute("data-close-bestiary", "true");
    closeBtn.onclick = () => this.cb.onCloseBestiary();
    left.appendChild(closeBtn);

    // Right panel: live 3D inspection controls for selected creature
    const right = el("div", "iw-bestiary-panel iw-interactive");
    if (active) {
      const sp = MONSTER_SPECIES[active.speciesId];
      const stats = monsterStatsForLevel(active.speciesId, active.level);
      const nextXp = monsterXpForNextLevel(active.level);
      const xpPct = Math.min(100, Math.round((active.xp / Math.max(1, nextXp)) * 100));
      const knownMoves = getActiveMonsterMoves(active);
      const nextMove = getNextLockedMove(active.speciesId, active.level);
      const evoChain = getEvolutionChain(active.speciesId);
      const evoChainHtml =
        evoChain.length > 1
          ? `<div class="iw-bestiary-evo-chain">${evoChain
              .map((stage, idx) => {
                const discovered =
                  state.discoveredSpecies.includes(stage.speciesId) ||
                  stage.speciesId === active.speciesId;
                const stageSp = MONSTER_SPECIES[stage.speciesId];
                const isCurrent = stage.speciesId === active.speciesId;
                const arrow =
                  idx > 0
                    ? `<div class="iw-bestiary-evo-arrow"><span>Lv.${stage.evolvesAtLevel ?? "?"}</span><span>&rarr;</span></div>`
                    : "";
                const node = discovered
                  ? `<div class="iw-bestiary-evo-node${isCurrent ? " is-current" : ""}">${portraitHtml(stage.speciesId, "iw-bestiary-evo-thumb", isCurrent)}<span>${escapeHtml(stageSp.name)}</span></div>`
                  : `<div class="iw-bestiary-evo-node is-unknown"><div class="iw-bestiary-locked-thumb iw-bestiary-evo-thumb">${UI_ICONS.mystery(16)}</div><span>???</span></div>`;
                return `${arrow}${node}`;
              })
              .join("")}</div>`
          : "";
      right.innerHTML = `
        <div class="iw-bestiary-head">
          ${portraitHtml(active.speciesId, "iw-bestiary-hero-portrait", true)}
          <div class="iw-bestiary-head-copy">
            <div class="iw-bestiary-head-row">
              <div class="iw-bestiary-name">${escapeHtml(monsterDisplayName(active))}</div>
              ${speciesElementsHtml(active.speciesId, 11)}
            </div>
            <div class="iw-bestiary-sub" title="${escapeHtml(`${sp.name} · ${sp.title} · Lv ${active.level}`)}">${escapeHtml(sp.title)} · Lv.${active.level}</div>
          </div>
        </div>
        <div class="iw-bestiary-lore">${escapeHtml(sp.lore)}</div>
        ${evoChainHtml}
        <div class="iw-bestiary-moves">${knownMoves.map((mv) => moveChipHtml(mv)).join("")}${nextMove ? `<span class="iw-move-chip is-locked-move">Next: Lv.${nextMove.learnLevel}</span>` : ""}</div>
        <div class="iw-stat-grid">
          <div class="iw-stat-cell">
            <span class="iw-stat-label">HP</span>
            <span class="iw-stat-val">${active.hp}/${stats.maxHp}</span>
          </div>
          <div class="iw-stat-cell">
            <span class="iw-stat-label">ATK</span>
            <span class="iw-stat-val">${stats.attack}</span>
          </div>
          <div class="iw-stat-cell">
            <span class="iw-stat-label">DEF</span>
            <span class="iw-stat-val">${stats.defense}</span>
          </div>
          <div class="iw-stat-cell">
            <span class="iw-stat-label">SPD</span>
            <span class="iw-stat-val">${stats.speed}</span>
          </div>
        </div>
        <div class="iw-xp-box">
          <div class="iw-xp-meta">
            <span>Experience</span>
            <span>${active.xp} / ${nextXp} XP</span>
          </div>
          <div class="iw-xp-track">
            <div class="iw-xp-fill" style="width:${xpPct}%"></div>
          </div>
          <div class="iw-bestiary-tip">Drag viewport to rotate 3D model · Scroll to zoom</div>
        </div>
      `;

      const animRow = el("div");
      animRow.style.display = "flex";
      animRow.style.gap = "8px";
      const castBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Cast Pose");
      castBtn.type = "button";
      castBtn.style.flex = "1";
      castBtn.onclick = () => this.cb.onBestiaryAction("cast", active);
      const cheerBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Cheer");
      cheerBtn.type = "button";
      cheerBtn.style.flex = "1";
      cheerBtn.onclick = () => this.cb.onBestiaryAction("cheer", active);
      animRow.append(castBtn, cheerBtn);
      right.appendChild(animRow);

      // Rename inline
      const renameRow = el("div");
      renameRow.style.display = "flex";
      renameRow.style.gap = "6px";
      const nickIn = el("input", "iw-input") as HTMLInputElement;
      nickIn.value = active.nickname ?? "";
      nickIn.placeholder = `Nickname (${sp.name})`;
      nickIn.style.padding = "7px 10px";
      nickIn.style.fontSize = "13px";
      nickIn.onkeydown = (e) => e.stopPropagation();
      const saveNick = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Rename");
      saveNick.type = "button";
      saveNick.onclick = () =>
        this.cb.onBestiaryAction("rename", active, nickIn.value.trim());
      renameRow.append(nickIn, saveNick);
      right.appendChild(renameRow);

      if (!(active.inParty && active.partySlot === 0)) {
        const leadBtn = el("button", "iw-btn iw-btn-emerald", "Make Lead Partner");
        leadBtn.type = "button";
        leadBtn.onclick = () => this.cb.onBestiaryAction("makeLead", active);
        right.appendChild(leadBtn);
      }

      if (state.xpBerries > 0) {
        const berryBtn = el("button", "iw-btn iw-btn-teal");
        berryBtn.type = "button";
        berryBtn.innerHTML = `${UI_ICONS.berry(18)}<span>Feed XP Berry (+${xpBerryAmount(active.level)} XP · ${state.xpBerries} left)</span>`;
        berryBtn.onclick = () => this.cb.onBestiaryAction("feedBerry", active);
        right.appendChild(berryBtn);
      }
    } else {
      right.appendChild(
        el("div", "iw-bestiary-lore", "Catch creatures in the valley to inspect them here in 3D!"),
      );
    }

    this.bestiaryLayer.append(left, right);
  }

  // =========================================================================
  // THE WILDREACH OVERLAYS: Dialogue Box, World Map, Quest Journal, Shop
  // =========================================================================

  isDialogueOpen(): boolean {
    return !this.dialogueLayer.classList.contains("iw-hidden");
  }

  handleDialogueKeyDown(e: KeyboardEvent): boolean {
    if (!this.isDialogueOpen()) return false;
    if (this.dialogueKeyHandler) {
      this.dialogueKeyHandler(e);
      return true;
    }
    return false;
  }

  closeDialogue() {
    if (this.dialogueTypeTimer !== null) {
      clearTimeout(this.dialogueTypeTimer);
      this.dialogueTypeTimer = null;
    }
    this.dialogueKeyHandler = null;
    this.root.classList.remove("iw-dialogue-active");
    this.dialogueLayer.classList.add("iw-hidden");
    this.dialogueLayer.innerHTML = "";
  }

  isWorldMapOpen(): boolean {
    return !this.mapLayer.classList.contains("iw-hidden");
  }

  closeWorldMap() {
    this.mapResize?.disconnect();
    this.mapResize = undefined;
    this.mapLayer.classList.add("iw-hidden");
    this.mapLayer.innerHTML = "";
  }

  isQuestJournalOpen(): boolean {
    return !this.journalLayer.classList.contains("iw-hidden");
  }

  closeQuestJournal() {
    this.journalCleanup?.();
    this.journalCleanup = null;
    this.journalFilter = "all";
    this.journalLayer.classList.add("iw-hidden");
    this.journalLayer.innerHTML = "";
  }

  openParentJournalMount(onMount: (container: HTMLDivElement) => (() => void) | void) {
    this.closeDialogue();
    this.closeExplorerMenu();
    this.closeWorldMap();
    this.closeShopModal();
    this.closeQuestJournal();
    this.journalLayer.innerHTML = "";
    this.journalLayer.classList.remove("iw-hidden");
    const cleanup = onMount(this.journalLayer);
    this.journalCleanup = typeof cleanup === "function" ? cleanup : null;
  }

  isShopOpen(): boolean {
    return !this.shopLayer.classList.contains("iw-hidden");
  }

  closeShopModal() {
    this.shopLayer.classList.add("iw-hidden");
    this.shopLayer.innerHTML = "";
  }

  isExplorerMenuOpen(): boolean {
    return !this.menuLayer.classList.contains("iw-hidden");
  }

  closeExplorerMenu() {
    this.menuLayer.classList.add("iw-hidden");
    this.menuLayer.innerHTML = "";
  }

  showExplorerMenu(state: MonsterSaveState, readyQuestsCount: number, mode: GraphicsMode, choose: (m: GraphicsMode) => void) {
    this.closeDialogue();
    this.closeWorldMap();
    this.closeQuestJournal();
    this.closeShopModal();
    this.closePartyMenu();
    this.menuLayer.innerHTML = "";
    this.menuLayer.classList.remove("iw-hidden");

    const party = getPartyMonsters(state);
    const swatch =
      CLOAK_COLORS.find((c) => c.id === state.cloakColor)?.hex ?? "#4d7c5d";

    const modal = el("div", "iw-modal iw-explorer-menu-modal");
    modal.setAttribute("data-explorer-menu", "true");

    const head = el("div", "iw-party-head");
    const headLeft = el("div");
    headLeft.innerHTML = `
      <div class="iw-brand-badge">${UI_ICONS.pack(16)}<span>Explorer Field Pack</span></div>
      <h2 class="iw-title" style="font-size:24px;display:flex;align-items:center;gap:9px;">
        <span class="iw-swatch" style="background:${swatch};width:15px;height:15px;"></span>
        <span>${escapeHtml(state.name)}</span>
      </h2>
    `;
    const closeBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Close");
    closeBtn.type = "button";
    closeBtn.setAttribute("data-close-menu", "true");
    closeBtn.onclick = () => this.closeExplorerMenu();
    head.append(headLeft, closeBtn);
    modal.appendChild(head);

    // Satchel & Supplies Summary (Coins, Capture Orbs, Tonics, Berries)
    const satchel = el("div", "iw-menu-satchel");
    satchel.innerHTML = `
      <div class="iw-satchel-item" data-menu-coins="${state.coins}">
        ${UI_ICONS.coin(22)}
        <div>
          <div class="iw-satchel-val">${state.coins}</div>
          <div class="iw-satchel-lbl">Coins</div>
        </div>
      </div>
      <div class="iw-satchel-item" data-menu-orbs="${state.orbs}">
        ${UI_ICONS.orb(23)}
        <div>
          <div class="iw-satchel-val">×${state.orbs}</div>
          <div class="iw-satchel-lbl">Capture Orbs</div>
        </div>
      </div>
      <div class="iw-satchel-item">
        ${UI_ICONS.tonic(21)}
        <div>
          <div class="iw-satchel-val">×${tonicCount(state)}</div>
          <div class="iw-satchel-lbl">Tonics</div>
        </div>
      </div>
      <div class="iw-satchel-item">
        ${UI_ICONS.berry(21)}
        <div>
          <div class="iw-satchel-val">×${state.xpBerries}</div>
          <div class="iw-satchel-lbl">XP Berries</div>
        </div>
      </div>
    `;
    modal.appendChild(satchel);

    // Main Explorer Menu Tiles
    const grid = el("div", "iw-menu-grid");
    const makeTile = (opts: {
      icon: string;
      title: string;
      sub: string;
      attr: string;
      badge?: string;
      onClick: () => void;
    }) => {
      const btn = el("button", "iw-menu-tile");
      btn.type = "button";
      btn.setAttribute(opts.attr, "true");
      btn.innerHTML = `
        <div class="iw-menu-tile-icon">${opts.icon}</div>
        <div class="iw-menu-tile-body">
          <div class="iw-menu-tile-title">${escapeHtml(opts.title)}${opts.badge ? `<span class="iw-menu-tile-badge">${escapeHtml(opts.badge)}</span>` : ""}</div>
          <div class="iw-menu-tile-sub">${escapeHtml(opts.sub)}</div>
        </div>
      `;
      btn.onclick = () => {
        this.closeExplorerMenu();
        opts.onClick();
      };
      return btn;
    };

    grid.append(
      makeTile({
        icon: UI_ICONS.party(26),
        title: "Party",
        sub: `${party.length}/${MAX_PARTY_SIZE} Active Wildlings · Heal & Reorder`,
        attr: "data-menu-party",
        onClick: () => this.cb.onOpenParty(),
      }),
      makeTile({
        icon: UI_ICONS.bestiary(26),
        title: "Field Atlas",
        sub: `${state.discoveredSpecies.length}/${MONSTER_SPECIES_IDS.length} Species Discovered · 3D Bestiary`,
        attr: "data-open-bestiary",
        onClick: () => this.cb.onOpenBestiary(),
      }),
      makeTile({
        icon: UI_ICONS.badge(26, state.badges.length > 0 ? "#44b85e" : "#c7b99e"),
        title: "Badges and Quests",
        sub: `${state.badges.length} Frontier Badge${state.badges.length === 1 ? "" : "s"} · Active Tasks`,
        attr: "data-open-quests",
        badge: readyQuestsCount > 0 ? `${readyQuestsCount} Ready!` : undefined,
        onClick: () => this.cb.onOpenQuestJournal(),
      }),
      makeTile({
        icon: UI_ICONS.map(26),
        title: "World Map",
        sub: "Charted Frontiers and Fast Travel",
        attr: "data-menu-map",
        onClick: () => this.cb.onOpenMap(),
      }),
      makeTile({
        icon: UI_ICONS.sparkle(25),
        title: "Send an Idea",
        sub: "Tell Dad and Ares a New Wildling or Feature Idea",
        attr: "data-menu-idea",
        onClick: () => this.cb.onOpenIdea?.(),
      }),
      makeTile({
        icon: UI_ICONS.journal(25),
        title: "Parent Journal",
        sub: "Math Mastery Progress and Practice Stats",
        attr: "data-open-parent",
        onClick: () => this.cb.onOpenParent(),
      }),
      makeTile({
        icon: UI_ICONS.quest(25),
        title: "Switch Explorer",
        sub: "Change Profile or Start a New Adventure",
        attr: "data-menu-switch",
        onClick: () => this.cb.onSwitchProfile(),
      }),
    );

    modal.appendChild(grid);
    const settings = el("label", "iw-graphics", "Graphics");
    const select = document.createElement("select");
    select.className = "iw-btn iw-btn-secondary iw-btn-sm";
    for (const [value, label] of Object.entries(graphicsLabels)) select.add(new Option(label, value));
    select.value = mode;
    select.onchange = () => choose(graphicsMode(select.value));
    settings.appendChild(select);
    modal.appendChild(settings);
    this.menuLayer.appendChild(modal);
  }

  showIdeaModal(apiBase: string, profileId: string) {
    this.closeIdeaModal();
    this.closeExplorerMenu();
    this.ideaLayer.innerHTML = "";
    this.ideaLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal iw-idea-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "rpg-dialog-title");
    modal.setAttribute("data-idea-modal", "true");

    const topClose = el("button", "iw-btn iw-btn-secondary iw-btn-sm iw-idea-close", "Close");
    topClose.type = "button";
    topClose.onclick = () => this.closeIdeaModal();
    modal.appendChild(topClose);

    const mount = el("div", "iw-idea-mount");
    modal.appendChild(mount);
    this.ideaLayer.appendChild(modal);

    this.activeSuggestionPanel = new SuggestionPanel(mount, apiBase, profileId);
    mount.addEventListener("click", (e) => {
      const closeBtn = (e.target as Element).closest('[data-action="close"]');
      if (closeBtn) {
        e.stopPropagation();
        this.closeIdeaModal();
      }
    });
    this.ideaLayer.onclick = (e) => {
      if (e.target === this.ideaLayer) this.closeIdeaModal();
    };
  }

  closeIdeaModal() {
    if (this.activeSuggestionPanel) {
      this.activeSuggestionPanel.dispose();
      this.activeSuggestionPanel = null;
    }
    this.ideaLayer.classList.add("iw-hidden");
    this.ideaLayer.innerHTML = "";
  }

  isIdeaOpen(): boolean {
    return !this.ideaLayer.classList.contains("iw-hidden");
  }

  isBlackoutActive(): boolean {
    return this.blackoutActive;
  }

  async showBlackoutSequence(opts: {
    title: string;
    subtitle: string;
    onAtBlack: () => Promise<void> | void;
  }): Promise<void> {
    if (this.blackoutActive) return;
    this.blackoutActive = true;
    const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fadeInMs = reducedMotion ? 120 : 480;
    const minReadyMs = reducedMotion ? 180 : 450;
    const fadeOutMs = reducedMotion ? 120 : 520;

    try {
      this.blackoutLayer.innerHTML = "";
      const content = el("div", "iw-blackout-content");
      const emblem = el("div", "iw-blackout-emblem");
      emblem.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12.2 3.2C14.7 6.1 17 8.4 17 12.1C17 15.1 14.8 17.4 12 17.4C9.2 17.4 7 15.1 7 12.1C7 10.2 7.8 8.6 9.1 7.4C9.1 8.8 9.8 9.6 10.7 10.1C10.5 7.7 11.1 5.2 12.2 3.2Z" fill="#ffb84d" stroke="#fff2c2" stroke-width="1.5" stroke-linejoin="round"/><path d="M5.5 20.2L18.5 17.6M5.5 17.6L18.5 20.2" stroke="#d99748" stroke-width="2" stroke-linecap="round"/></svg>`;
      const titleEl = el("h2", "iw-blackout-title", opts.title);
      const subEl = el("p", "iw-blackout-sub", opts.subtitle);
      const continueBtn = el("button", "iw-btn iw-btn-emerald iw-blackout-continue", "Continue");
      continueBtn.type = "button";
      continueBtn.disabled = true;
      continueBtn.setAttribute("data-blackout-continue", "true");
      content.append(emblem, titleEl, subEl, continueBtn);
      this.blackoutLayer.appendChild(content);

      this.blackoutLayer.classList.remove(
        "iw-hidden",
        "is-visible",
        "is-text-visible",
        "is-ready",
        "is-fading-out",
      );
      void this.blackoutLayer.offsetWidth;
      this.blackoutLayer.classList.add("is-visible");
      await wait(fadeInMs);

      this.blackoutLayer.classList.add("is-text-visible");
      const readyStart = performance.now();
      await opts.onAtBlack();
      const elapsed = performance.now() - readyStart;
      if (elapsed < minReadyMs) {
        await wait(minReadyMs - elapsed);
      }

      continueBtn.disabled = false;
      this.blackoutLayer.classList.add("is-ready");
      continueBtn.focus();

      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          window.removeEventListener("keydown", onKey, true);
          resolve();
        };
        const onKey = (e: KeyboardEvent) => {
          if (e.code === "Space" || e.code === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            finish();
          }
        };
        continueBtn.onclick = () => finish();
        window.addEventListener("keydown", onKey, true);
      });

      this.blackoutLayer.classList.remove("is-text-visible", "is-ready");
      await wait(reducedMotion ? 60 : 180);

      this.blackoutLayer.classList.add("is-fading-out");
      this.blackoutLayer.classList.remove("is-visible");
      await wait(fadeOutMs);
    } finally {
      this.blackoutLayer.classList.add("iw-hidden");
      this.blackoutLayer.classList.remove(
        "is-visible",
        "is-text-visible",
        "is-ready",
        "is-fading-out",
      );
      this.blackoutLayer.innerHTML = "";
      this.blackoutActive = false;
    }
  }

  isMathGateOpen(): boolean {
    return !this.mathLayer.classList.contains("iw-hidden");
  }

  isWorkshopPickerOpen(): boolean {
    return !this.workshopPickerLayer.classList.contains("iw-hidden");
  }

  closeWorkshopPicker(): void {
    this.workshopPickerLayer.classList.add("iw-hidden");
    this.workshopPickerLayer.innerHTML = "";
  }

  isWorkshopOpen(): boolean {
    return !this.workshopLayer.classList.contains("iw-hidden");
  }

  closeWorkshop(): void {
    this.workshopRunSeq += 1;
    if (this.workshopKeyCleanup) {
      this.workshopKeyCleanup();
      this.workshopKeyCleanup = null;
    }
    if (this.workshopAbort) {
      const abort = this.workshopAbort;
      this.workshopAbort = null;
      abort();
    }
    this.workshopLayer.classList.add("iw-hidden");
    this.workshopLayer.innerHTML = "";
  }

  isAnyOverlayOpen(): boolean {
    return (
      this.blackoutActive ||
      Boolean(this.root.querySelector(".iw-move-celebration[open], .iw-type-guide[open]")) ||
      this.isPartyOpen() ||
      this.isExplorerMenuOpen() ||
      this.isDialogueOpen() ||
      this.isWorldMapOpen() ||
      this.isQuestJournalOpen() ||
      this.isShopOpen() ||
      this.isIdeaOpen() ||
      this.isWorkshopPickerOpen() ||
      !this.modalLayer.classList.contains("iw-hidden")
    );
  }

  closeAllPopups() {
    this.closeDialogue();
    this.closeExplorerMenu();
    this.closeWorldMap();
    this.closeQuestJournal();
    this.closeShopModal();
    this.closeIdeaModal();
    this.closePartyMenu();
    this.closeWorkshopPicker();
  }

  private formatDialogueLineHtml(raw: string): string {
    const escaped = escapeHtml(raw);
    if (/\*[^*]+\*/.test(escaped)) {
      return escaped.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    }
    // Gently accent up to two iconic Wildreach terms per line so storybook prose pops without clutter
    let hits = 0;
    const keyTerms =
      /\b(Sunmeadow Valley|Beacon Town|Driftglass Coast|Whispering Canopy|Cindersteppe Basin|Frostspire Peaks|Glacier Watch Outpost|Mirrorlake Pass|Crystal Gorge|Aurora Observatory|Starfall Citadel|Survey Hall|South Gate|North Gate|Grand Compass|Field Atlas|The Veil|Whispering Mill|Leaning Lighthouse|Stray Crown|Sunleaf Badge|Tidecrest Badge|Lantern Badge|Emberstone Badge|Starfrost Badge|Capture Orbs?|Wildlings?|Warden Rowan|Warden Mara|Warden Kael|Forgemaster Torin|Warden Astrid|Professor Ares|Sanctum)\b/g;
    return escaped.replace(keyTerms, (match) => {
      if (hits >= 2) return match;
      hits += 1;
      return `<em>${match}</em>`;
    });
  }

  showDialogue(opts: DialogueBoxOpts) {
    this.closeWorldMap();
    this.closeQuestJournal();
    this.closeShopModal();
    if (this.dialogueTypeTimer !== null) {
      clearTimeout(this.dialogueTypeTimer);
      this.dialogueTypeTimer = null;
    }
    this.dialogueKeyHandler = null;
    this.dialogueLayer.innerHTML = "";
    this.dialogueLayer.classList.remove("iw-hidden");
    this.root.classList.add("iw-dialogue-active");

    const friendlyLeftPortraits = new Set<NpcPortraitId>([
      "prof_ares",
      "merchant_pippa",
      "camp_cook",
      "miller_hale",
      "old_sal",
      "keeper_soren",
      "sketcher_pip",
      "warden_rowan",
      "warden_mara",
      "warden_kael",
      "forgemaster_torin",
      "prospector_dara",
      "smith_tavi",
      "warden_astrid",
      "astronomer_soren",
      "guide_freya",
    ]);
    const warmThemePortraits = new Set<NpcPortraitId>([
      "rival_flint",
      "rival_briar",
      "stray_duo",
      "stray_grunt",
      "stray_trix",
      "captain_rook",
    ]);
    const isRightSide =
      opts.side === "right" ||
      (opts.side !== "left" &&
        Boolean(opts.portraitId && !friendlyLeftPortraits.has(opts.portraitId)));
    const isWarmTheme =
      Boolean(opts.portraitId && warmThemePortraits.has(opts.portraitId)) ||
      /rival|stray|challenger/i.test(opts.role);
    // Face every character bust inward toward the dialogue copy:
    // prof_ares natively faces slightly left (flip on left); all other solo portraits face 3/4 right (flip on right)
    const flipBust =
      (opts.portraitId === "prof_ares" && !isRightSide) ||
      (Boolean(opts.portraitId) &&
        opts.portraitId !== "prof_ares" &&
        opts.portraitId !== "stray_duo" &&
        isRightSide);
    const hasPortrait = Boolean(opts.portraitId);
    const isDuoPortrait = opts.portraitId === "stray_duo";
    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let page = 0;
    let firstRender = true;

    const renderPage = () => {
      if (this.dialogueTypeTimer !== null) {
        clearTimeout(this.dialogueTypeTimer);
        this.dialogueTypeTimer = null;
      }
      this.dialogueLayer.innerHTML = "";

      const isLastPage = page >= opts.lines.length - 1;
      const hasChoices = isLastPage && Boolean(opts.actions && opts.actions.length > 0);

      const stage = el(
        "div",
        [
          "iw-atlas-stage",
          isRightSide ? "is-right" : "is-left",
          isWarmTheme ? "is-warm" : "is-teal",
          hasChoices ? "is-choice" : "",
          hasPortrait ? "has-portrait" : "no-portrait",
          isDuoPortrait ? "is-duo" : "",
          firstRender && !reducedMotion ? "is-entering" : "",
        ]
          .filter(Boolean)
          .join(" "),
      );
      firstRender = false;

      const shade = el("div", "iw-atlas-shade");
      stage.appendChild(shade);

      const frame = el("div", "iw-atlas-frame");

      const banner = el("div", "iw-atlas-banner");
      banner.setAttribute("data-dialogue-box", "true");

      // Double-ruled ivory cardstock + compass watermark + brass/teal corner mounts
      const paper = el("div", "iw-atlas-paper");
      paper.setAttribute("aria-hidden", "true");
      paper.innerHTML = `
        <div class="iw-atlas-surface">
          <svg class="iw-atlas-chart"><use href="#iw-atlas-rose"/></svg>
          <svg class="iw-atlas-grain"><rect width="100%" height="100%" filter="url(#iw-atlas-tooth)"/></svg>
        </div>
        <svg class="iw-atlas-pin is-upper"><use href="#iw-atlas-mount"/></svg>
        <svg class="iw-atlas-pin is-lower"><use href="#iw-atlas-mount"/></svg>
      `;
      banner.appendChild(paper);

      // Floating Field Atlas speaker nameplate pill + compass coin + role badge
      const speakerBadge = el("div", "iw-atlas-speaker");
      speakerBadge.innerHTML = `<svg class="iw-atlas-compass" aria-hidden="true"><use href="#iw-atlas-coin"/></svg>`;
      speakerBadge.appendChild(el("span", "iw-atlas-speaker-name", opts.speaker));
      if (opts.role && opts.role.trim().length > 0) {
        speakerBadge.appendChild(el("span", "iw-atlas-role", opts.role));
      }
      banner.appendChild(speakerBadge);

      // Copy & optional choice rows
      const copy = el("div", "iw-atlas-copy");
      const rawLine = opts.lines[page] ?? "";
      const lineEl = el("p", "iw-atlas-line");
      lineEl.setAttribute("aria-live", "polite");
      lineEl.setAttribute("aria-label", rawLine.replace(/\*/g, ""));
      lineEl.innerHTML = this.formatDialogueLineHtml(rawLine);
      copy.appendChild(lineEl);

      const choiceButtons: HTMLButtonElement[] = [];
      let selectedChoice = 0;
      const setSelectedChoice = (idx: number) => {
        selectedChoice = idx;
        choiceButtons.forEach((btn, i) => btn.classList.toggle("is-active", i === idx));
      };

      let answersWrap: HTMLDivElement | null = null;
      if (hasChoices && opts.actions) {
        answersWrap = el("div", "iw-atlas-answers");
        opts.actions.forEach((act, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "iw-atlas-choice-btn";
          btn.setAttribute("data-dialogue-action", act.label);
          btn.innerHTML = `<svg class="iw-atlas-arrow" aria-hidden="true"><use href="#iw-atlas-arrow"/></svg><span>${escapeHtml(act.label)}</span>`;
          btn.onpointerenter = () => setSelectedChoice(idx);
          btn.onfocus = () => setSelectedChoice(idx);
          btn.onclick = () => {
            this.closeDialogue();
            act.onClick();
          };
          answersWrap!.appendChild(btn);
          choiceButtons.push(btn);
        });
        setSelectedChoice(0);
        copy.appendChild(answersWrap);
      }

      banner.appendChild(copy);

      // Click-anywhere advance hit layer + quiet pulsing chevron (also carries data-dialogue-next / data-dialogue-close)
      const advanceBtn = document.createElement("button");
      advanceBtn.type = "button";
      advanceBtn.className = "iw-atlas-advance";
      if (!isLastPage) {
        advanceBtn.setAttribute("data-dialogue-next", "true");
        advanceBtn.setAttribute("aria-label", "Next dialogue line");
      } else if (!hasChoices) {
        advanceBtn.setAttribute("data-dialogue-close", "true");
        advanceBtn.setAttribute("aria-label", "Continue");
      } else {
        advanceBtn.setAttribute("aria-label", "Skip text");
      }
      const chevronWrap = el("span", "iw-atlas-chevron");
      chevronWrap.setAttribute("aria-hidden", "true");
      chevronWrap.innerHTML = `
        <svg viewBox="0 0 32 24"><path d="M4 6 16 17 28 6" stroke="currentColor" stroke-width="4.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
      `;
      advanceBtn.appendChild(chevronWrap);
      banner.appendChild(advanceBtn);

      // Subtle page progress pips when there are multiple lines
      if (opts.lines.length > 1) {
        const pips = el("div", "iw-atlas-pips");
        pips.setAttribute("aria-hidden", "true");
        for (let i = 0; i < opts.lines.length; i++) {
          pips.appendChild(el("span", i === page ? "is-current" : i < page ? "is-done" : ""));
        }
        banner.appendChild(pips);
      }

      frame.appendChild(banner);

      // Breakout transparent character bust overlapping the banner edge!
      if (opts.portraitId) {
        const portrait = document.createElement("img");
        portrait.className = `iw-atlas-portrait${flipBust ? " is-flipped" : ""}`;
        portrait.src = npcBustUrl(opts.portraitId);
        portrait.alt = opts.speaker;
        // Graceful fallback to standard portrait if bust is ever missing
        portrait.onerror = () => {
          if (portrait.dataset.fallbackTried) return;
          portrait.dataset.fallbackTried = "1";
          portrait.src = npcPortraitUrl(opts.portraitId!);
        };
        frame.appendChild(portrait);
      }

      stage.appendChild(frame);
      this.dialogueLayer.appendChild(stage);

      // Typewriter engine (preserves exact final line wrapping with zero layout shift!)
      let isTyping = false;
      const letterSpans: HTMLSpanElement[] = [];

      const finishTyping = () => {
        if (this.dialogueTypeTimer !== null) {
          clearTimeout(this.dialogueTypeTimer);
          this.dialogueTypeTimer = null;
        }
        isTyping = false;
        for (const sp of letterSpans) sp.style.visibility = "";
        if (answersWrap) answersWrap.style.visibility = "";
        if (hasChoices) {
          advanceBtn.hidden = true;
        } else {
          advanceBtn.hidden = false;
          chevronWrap.style.visibility = "";
        }
      };

      const startTyping = () => {
        if (reducedMotion || rawLine.length === 0) {
          finishTyping();
          return;
        }
        const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
        const textNodes: Text[] = [];
        while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
        for (const tn of textNodes) {
          const chars = Array.from(tn.data);
          const spans = chars.map((ch) => {
            const sp = document.createElement("span");
            sp.textContent = ch;
            sp.style.visibility = "hidden";
            letterSpans.push(sp);
            return sp;
          });
          tn.replaceWith(...spans);
        }
        if (letterSpans.length === 0) {
          finishTyping();
          return;
        }
        isTyping = true;
        advanceBtn.hidden = false;
        chevronWrap.style.visibility = "hidden";
        if (answersWrap) answersWrap.style.visibility = "hidden";
        let idx = 0;
        const step = () => {
          if (!this.isDialogueOpen()) return;
          const sp = letterSpans[idx++];
          sp.style.visibility = "";
          if (idx >= letterSpans.length) {
            finishTyping();
            return;
          }
          const ch = sp.textContent ?? "";
          const delay = /[.?!]/.test(ch) ? 140 : /[,;:]/.test(ch) ? 70 : 20;
          this.dialogueTypeTimer = setTimeout(step, delay);
        };
        step();
      };

      const triggerAdvance = () => {
        if (isTyping) {
          finishTyping();
          return;
        }
        if (!isLastPage) {
          page += 1;
          renderPage();
        } else if (!hasChoices) {
          this.closeDialogue();
          opts.onClose?.();
        }
      };

      advanceBtn.onclick = triggerAdvance;
      shade.onclick = () => {
        if (!hasChoices) triggerAdvance();
        else if (isTyping) finishTyping();
      };

      this.dialogueKeyHandler = (e: KeyboardEvent) => {
        if (e.code === "Escape") {
          if (!opts.required) this.closeDialogue();
          return;
        }
        if (e.repeat) return;
        if (hasChoices && (e.code === "ArrowUp" || e.code === "ArrowDown" || e.code === "KeyW" || e.code === "KeyS")) {
          e.preventDefault();
          if (isTyping) finishTyping();
          const dir = e.code === "ArrowUp" || e.code === "KeyW" ? -1 : 1;
          const nextIdx = (selectedChoice + dir + choiceButtons.length) % choiceButtons.length;
          setSelectedChoice(nextIdx);
          choiceButtons[nextIdx]?.focus();
          return;
        }
        if (e.code === "Enter" || e.code === "Space" || e.code === "KeyE") {
          e.preventDefault();
          if (isTyping) {
            finishTyping();
          } else if (hasChoices) {
            choiceButtons[selectedChoice]?.click();
          } else {
            triggerAdvance();
          }
        }
      };

      startTyping();
    };

    renderPage();
  }

  showWorldMap(
    state: MonsterSaveState,
    daily?: { day: string; quests: Array<{ key: string; progress: number; target: number; done: boolean }> },
    opts?: { initialTab?: "local" | "world"; minimapFrame?: ZoneMinimapFrame | null },
  ) {
    this.closeDialogue();
    this.closeExplorerMenu();
    this.closeQuestJournal();
    this.closeShopModal();
    this.closeWorldMap();
    this.mapLayer.classList.remove("iw-hidden");

    const turnInsByRegion = new Map<RegionId, string[]>();
    const pendingCompass = getPendingCompassBadges(state);
    if (pendingCompass.length > 0) {
      const arr = turnInsByRegion.get("beacon_town") ?? [];
      arr.push("Grand Compass");
      turnInsByRegion.set("beacon_town", arr);
    }
    for (const q of WILDREACH_QUESTS) {
      if (!isRegionUnlocked(q.regionId, state.badges, state.storyFlags, state.currentZoneId)) continue;
      const p = this.getQuestProgress(q, state);
      if (p.complete && !p.claimed) {
        const info = getNpcTurnInInfo(q.giverNpcId);
        const arr = turnInsByRegion.get(info.regionId) ?? [];
        arr.push(info.npcName);
        turnInsByRegion.set(info.regionId, arr);
      }
    }
    if (daily && Array.isArray(daily.quests)) {
      for (const dq of DAILY_VILLAGER_QUESTS) {
        const live = daily.quests.find((q) => q.key === dq.questKey);
        const claimId = dailyQuestClaimId(daily.day, dq.questKey);
        if (live?.done && !state.claimedQuests.includes(claimId)) {
          const info = getNpcTurnInInfo(dq.giverNpcIds[0]);
          const arr = turnInsByRegion.get(info.regionId) ?? [];
          arr.push(info.npcName);
          turnInsByRegion.set(info.regionId, arr);
        }
      }
    }

    const modal = el("div", "iw-modal iw-map-modal");
    modal.setAttribute("data-world-map", "true");
    const head = el("div", "iw-map-head");
    const closeBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Close");
    closeBtn.type = "button";
    closeBtn.setAttribute("data-close-map", "true");
    closeBtn.onclick = () => this.closeWorldMap();
    modal.appendChild(head);

    let activeTab: "local" | "world" = opts?.initialTab ?? "world";
    const tabsBar = el("div", "iw-map-tabs");
    tabsBar.setAttribute("role", "tablist");
    const localTabBtn = el("button", "iw-map-tab", "Local Map") as HTMLButtonElement;
    localTabBtn.type = "button";
    localTabBtn.setAttribute("role", "tab");
    localTabBtn.setAttribute("data-map-tab", "local");
    const worldTabBtn = el("button", "iw-map-tab", "World Atlas") as HTMLButtonElement;
    worldTabBtn.type = "button";
    worldTabBtn.setAttribute("role", "tab");
    worldTabBtn.setAttribute("data-map-tab", "world");
    tabsBar.append(localTabBtn, worldTabBtn);
    const tools = el("div", "iw-map-tools");
    const addTool = (action: string, text: string, label: string, run: () => void) => {
      const button = el("button", "iw-btn iw-btn-secondary iw-btn-sm", text);
      button.type = "button";
      button.dataset.mapZoom = action;
      button.setAttribute("aria-label", label);
      button.title = label;
      button.onclick = run;
      tools.appendChild(button);
      return button;
    };
    head.append(tabsBar, tools, closeBtn);

    // ---- Tab 1: Local Area Map ----
    const localPanel = el("div", "iw-local-map-panel");
    localPanel.setAttribute("data-map-panel", "local");
    const localCanvasWrap = el("div", "iw-local-map-canvas-wrap");
    const localCanvas = document.createElement("canvas");
    localCanvas.className = "iw-local-map-canvas";
    localCanvas.width = 840;
    localCanvas.height = 472;
    localCanvas.setAttribute("data-local-map-canvas", "true");
    localCanvasWrap.appendChild(localCanvas);
    localPanel.append(localCanvasWrap);

    const resolvedFrame: ZoneMinimapFrame = opts?.minimapFrame ??
      this.lastMinimapFrame ?? {
        zoneId: state.currentZoneId,
        playerX: REGION_PODS[state.currentZoneId].spawnX,
        playerZ: REGION_PODS[state.currentZoneId].spawnZ,
        playerYaw: 0,
        areaLabel: REGION_PODS[state.currentZoneId].name,
        markers: [],
      };

    const localView = mapViewport(localCanvas,
      () => localMapLayout(localCanvas.clientWidth, localCanvas.clientHeight, resolvedFrame.zoneId),
      rect => renderZoneMapToCanvas(localCanvas, resolvedFrame, rect),
      worldToZoneUv(resolvedFrame.playerX, resolvedFrame.playerZ, resolvedFrame.zoneId),
    );

    // ---- Tab 2: World Atlas & Fast Travel ----
    const worldPanel = el("div", "iw-world-map-panel");
    worldPanel.setAttribute("data-map-panel", "world");

    const board = el("div", "iw-map-board");
    const worldContent = el("div", "iw-map-content");
    board.appendChild(worldContent);
    const worldView = mapViewport(board, () => {
      const width = board.clientWidth, height = board.clientHeight;
      return { x: 0, y: 0, width, height, fitWidth: width, fitHeight: height };
    }, rect => {
      // Resize the pin coordinate space, not the text and buttons inside it.
      Object.assign(worldContent.style, {
        left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px`,
      });
    });
    const mapImg = document.createElement("img");
    mapImg.className = "iw-map-art";
    mapImg.src = "/assets/ui/wildreach-world-map.webp";
    mapImg.alt = "Illustrated map of The Wildreach framed by the luminous mist of The Veil";
    worldContent.appendChild(mapImg);

    // Coordinates aligned directly to landmarks on wildreach-world-map.webp,
    // plus Veil cloud cover dimensions for undiscovered frontiers!
    const nodePositions: Record<
      string,
      { x: string; y: string; veilW: string; veilH: string }
    > = {
      beacon_town: { x: "48%", y: "33%", veilW: "28%", veilH: "30%" },
      r1_sunmeadow: { x: "51%", y: "58%", veilW: "32%", veilH: "34%" },
      r2_driftglass: { x: "71%", y: "77%", veilW: "56%", veilH: "52%" },
      r3_canopy: { x: "19%", y: "56%", veilW: "46%", veilH: "62%" },
      r4_cindersteppe: { x: "83%", y: "34%", veilW: "46%", veilH: "58%" },
      r5_frostspire: { x: "64%", y: "16%", veilW: "52%", veilH: "40%" },
      c1_starfall_citadel: { x: "26%", y: "17%", veilW: "52%", veilH: "42%" },
    };

    const isRegionRevealed = (podId: RegionId): boolean => {
      const pod = REGION_PODS[podId];
      if (!pod) return false;
      if (pod.id === "beacon_town" || pod.id === "r1_sunmeadow") return true;
      if (pod.playableZoneId && pod.playableZoneId === state.currentZoneId) return true;
      return (
        pod.playableZoneId !== null &&
        isRegionUnlocked(pod.id, state.badges, state.storyFlags, state.currentZoneId)
      );
    };

    let selectedId: RegionId =
      state.currentZoneId === "c1_starfall_citadel"
        ? "c1_starfall_citadel"
        : state.currentZoneId === "r5_frostspire"
          ? "r5_frostspire"
          : state.currentZoneId === "r4_cindersteppe"
            ? "r4_cindersteppe"
            : state.currentZoneId === "r3_canopy"
              ? "r3_canopy"
              : state.currentZoneId === "r2_driftglass"
                ? "r2_driftglass"
                : "beacon_town";

    const detailBar = el("div", "iw-map-detail");
    const pinEls = new Map<string, HTMLButtonElement>();

    const renderDetail = () => {
      const pod = REGION_PODS[selectedId];
      const revealed = isRegionRevealed(pod.id);
      const unlocked = isRegionUnlocked(pod.id, state.badges, state.storyFlags, state.currentZoneId);
      const isPlayablePod = pod.playableZoneId !== null;
      const isPlayable = isPlayablePod && unlocked;
      const isHere =
        (pod.id === "beacon_town" && state.currentZoneId === "r1_sunmeadow") ||
        pod.id === state.currentZoneId;
      const badgeEarned = pod.badgeId ? state.badges.includes(pod.badgeId) : false;

      for (const [id, btn] of pinEls) {
        btn.classList.toggle("is-selected", id === selectedId);
      }

      if (!revealed) {
        const hint =
          pod.unlockRequiresBadgeId && isPlayablePod
            ? `Shrouded in The Veil · Earn the ${BADGES[pod.unlockRequiresBadgeId].name} to part the mist along this frontier!`
            : "Shrouded deep within The Veil · Keep exploring and earning Frontier Badges to chart what lies beyond.";
        detailBar.innerHTML = `
          <div class="iw-map-detail-info">
            <div class="iw-map-detail-title">
              ${UI_ICONS.veil(18)}
              <span>Uncharted Frontier</span>
            </div>
            <div class="iw-map-detail-sub">${escapeHtml(hint)}</div>
          </div>
        `;
        const actionWrap = el("div", "iw-map-detail-actions");
        actionWrap.appendChild(el("span", "iw-map-locked-pill", "Veiled"));
        detailBar.appendChild(actionWrap);
        return;
      }

      let statusLabel = "Open for Fast Travel";
      if (isHere) statusLabel = "Current Frontier";

      const badgeChip = pod.badgeId
        ? `<span class="iw-map-badge-chip${badgeEarned ? " is-earned" : ""}">${UI_ICONS.badge(14, badgeEarned ? pod.accentHex : "#a89d8a")}<span>${escapeHtml(BADGES[pod.badgeId].name)}${badgeEarned ? " Earned" : ""}</span></span>`
        : "";
      const waitingNpcs = [...new Set(turnInsByRegion.get(pod.id) ?? [])];
      const turnInSub =
        waitingNpcs.length > 0
          ? ` · Quest reward waiting with ${waitingNpcs.join(", ")}!`
          : "";

      const targetZone: PlayableZoneId =
        pod.id === "c1_starfall_citadel"
          ? "c1_starfall_citadel"
          : pod.id === "r5_frostspire"
            ? "r5_frostspire"
            : pod.id === "r4_cindersteppe"
              ? "r4_cindersteppe"
              : pod.id === "r3_canopy"
                ? "r3_canopy"
                : pod.id === "r2_driftglass"
                  ? "r2_driftglass"
                  : "r1_sunmeadow";
      const homeHubName =
        targetZone === "c1_starfall_citadel"
          ? "Cloudgate Landing"
          : targetZone === "r5_frostspire"
            ? "Glacier Watch Outpost"
            : targetZone === "r4_cindersteppe"
              ? "Redrock Outpost"
              : targetZone === "r3_canopy"
                ? "Fernhollow Outpost"
                : targetZone === "r2_driftglass"
                  ? "Saltpray Post"
                  : "Beacon Town";
      const fastTravelNote = isPlayable
        ? isHere
          ? `<div class="iw-map-detail-note">Fast Travel returns you to ${escapeHtml(homeHubName)} in this region.</div>`
          : `<div class="iw-map-detail-note">Click Fast Travel when you are ready to warp there.</div>`
        : "";

      detailBar.innerHTML = `
        <div class="iw-map-detail-info">
          <div class="iw-map-detail-title">
            <span class="iw-swatch" style="background:${pod.accentHex};width:13px;height:13px;"></span>
            <span>${escapeHtml(pod.name)}</span>
            ${badgeChip}
          </div>
          <div class="iw-map-detail-sub">${escapeHtml(pod.subtitle)} · ${escapeHtml(statusLabel)}${escapeHtml(turnInSub)}</div>
          ${fastTravelNote}
        </div>
      `;

      const actionWrap = el("div", "iw-map-detail-actions");
      if (isPlayable) {
        const travelLabel = isHere
          ? `Fast Travel to ${homeHubName}`
          : `Fast Travel to ${pod.name}`;
        const travelBtn = el(
          "button",
          "iw-btn iw-btn-emerald iw-btn-sm",
          travelLabel,
        );
        travelBtn.type = "button";
        travelBtn.setAttribute("data-map-travel", pod.id);
        travelBtn.onclick = () => {
          this.closeWorldMap();
          this.cb.onFastTravel(targetZone);
        };
        actionWrap.appendChild(travelBtn);
      }
      detailBar.appendChild(actionWrap);
    };

    // Place luminous Veil mist patches over undiscovered regions first (underneath pins)
    for (const pod of Object.values(REGION_PODS)) {
      const pos = nodePositions[pod.id];
      if (!pos) continue;
      if (isRegionRevealed(pod.id)) continue;
      const cloud = el("div", "iw-map-veil-cloud");
      cloud.style.left = pos.x;
      cloud.style.top = pos.y;
      cloud.style.width = pos.veilW;
      cloud.style.height = pos.veilH;
      cloud.setAttribute("data-veil-cloud", pod.id);
      worldContent.appendChild(cloud);
    }

    for (const pod of Object.values(REGION_PODS)) {
      const pos = nodePositions[pod.id];
      if (!pos) continue;
      const revealed = isRegionRevealed(pod.id);
      const isHere =
        (pod.id === "beacon_town" && state.currentZoneId === "r1_sunmeadow") ||
        pod.id === state.currentZoneId;
      const badgeEarned = pod.badgeId ? state.badges.includes(pod.badgeId) : false;

      const pin = el(
        "button",
        `iw-map-pin${isHere ? " is-here" : ""}${!revealed ? " is-veiled" : ""}`,
      ) as HTMLButtonElement;
      pin.type = "button";
      pin.style.left = pos.x;
      pin.style.top = pos.y;
      pin.setAttribute("data-map-region", pod.id);
      pin.setAttribute("data-map-revealed", revealed ? "true" : "false");
      pin.setAttribute("aria-label", revealed ? pod.name : "Uncharted region");

      if (revealed) {
        const dotHtml =
          pod.badgeId && badgeEarned
            ? UI_ICONS.badge(16, pod.accentHex)
            : `<span class="iw-map-pin-core" style="background:${pod.accentHex};"></span>`;
        const waitingCount = (turnInsByRegion.get(pod.id) ?? []).length;
        const turnInPip =
          waitingCount > 0
            ? `<span class="iw-map-pin-turnin" title="${waitingCount} quest reward${waitingCount === 1 ? "" : "s"} waiting to turn in here!">!</span>`
            : "";
        pin.innerHTML = `
          <span class="iw-map-pin-orb">${dotHtml}</span>
          <span class="iw-map-pin-label">${escapeHtml(pod.name)}</span>
          ${turnInPip}
        `;
      } else {
        pin.innerHTML = `
          <span class="iw-map-pin-orb iw-map-pin-orb-veil">${UI_ICONS.veil(14)}</span>
          <span class="iw-map-pin-label">???</span>
        `;
      }

      // Clicking a region pin ONLY selects that region to inspect its details; never auto-teleports!
      pin.onclick = () => {
        selectedId = pod.id;
        renderDetail();
      };

      pinEls.set(pod.id, pin);
      worldContent.appendChild(pin);
    }

    worldPanel.appendChild(board);
    renderDetail();
    worldPanel.appendChild(detailBar);

    const revealedCount = Object.values(REGION_PODS).filter((p) =>
      isRegionRevealed(p.id),
    ).length;
    const seams = el("div", "iw-map-seams");
    seams.innerHTML = `
      <span><strong>Charted Lands:</strong> ${revealedCount} of ${Object.values(REGION_PODS).length} regions revealed. Select any region pin to inspect details, then use Fast Travel when ready!</span>
    `;
    worldPanel.appendChild(seams);

    const currentView = () => activeTab === "local" ? localView : worldView;
    addTool("out", "−", "Zoom out", () => currentView().zoom(1 / 1.5));
    addTool("in", "+", "Zoom in", () => currentView().zoom(1.5));
    addTool("fit", "Fit", "Show the whole map", () => currentView().fit());
    const locate = addTool("you", "You", "Find your explorer", localView.locate);
    this.mapResize = new ResizeObserver(() => currentView().refresh());
    this.mapResize.observe(localCanvas);
    this.mapResize.observe(board);

    const applyActiveTab = (tab: "local" | "world") => {
      currentView().cancel();
      activeTab = tab;
      localTabBtn.classList.toggle("is-active", tab === "local");
      localTabBtn.setAttribute("aria-selected", tab === "local" ? "true" : "false");
      worldTabBtn.classList.toggle("is-active", tab === "world");
      worldTabBtn.setAttribute("aria-selected", tab === "world" ? "true" : "false");
      localPanel.classList.toggle("iw-hidden", tab !== "local");
      worldPanel.classList.toggle("iw-hidden", tab !== "world");
      locate.classList.toggle("iw-hidden", tab !== "local");
      currentView().refresh();
    };

    localTabBtn.onclick = () => applyActiveTab("local");
    worldTabBtn.onclick = () => applyActiveTab("world");

    modal.append(localPanel, worldPanel);
    this.mapLayer.appendChild(modal);
    applyActiveTab(activeTab);
  }

  getQuestProgress(
    q: QuestDef,
    state: MonsterSaveState,
  ): { current: number; target: number; complete: boolean; claimed: boolean } {
    const claimed = state.claimedQuests.includes(q.id);
    const obj = q.objective;
    let current = 0;
    let target = 1;
    if (obj.kind === "defeat_trainer") {
      current = state.defeatedTrainers.includes(obj.trainerId) ? 1 : 0;
    } else if (obj.kind === "earn_badge") {
      current = state.badges.includes(obj.badgeId) ? 1 : 0;
    } else if (obj.kind === "flag") {
      current = state.storyFlags.includes(obj.flagId) ? 1 : 0;
    } else if (obj.kind === "atlas_count") {
      target = obj.count;
      current = Math.min(target, state.discoveredSpecies.length);
    } else if (obj.kind === "collect_item") {
      target = obj.count;
      const matchingIds = WORLD_COLLECTIBLES.filter(
        (c) => c.itemId === obj.itemId,
      ).map((c) => c.id);
      current = matchingIds.filter((id) => state.collectedItems.includes(id)).length;
    } else if (obj.kind === "region_trainers") {
      const regionTrainers = TRAINERS.filter((t) => t.regionId === obj.regionId);
      target = regionTrainers.length;
      current = regionTrainers.filter((t) => state.defeatedTrainers.includes(t.id)).length;
    }
    return { current, target, complete: current >= target, claimed };
  }

  getReadyTurnInSummary(
    state: MonsterSaveState,
    daily?: { day: string; quests: Array<{ key: string; progress: number; target: number; done: boolean }> },
  ): {
    count: number;
    npcName: string;
    shortLocation: string;
    portraitId?: NpcPortraitId;
  } | null {
    const pendingCompass = getPendingCompassBadges(state);
    const items: Array<{ npcId: string }> = [];
    for (const q of WILDREACH_QUESTS) {
      if (!isRegionUnlocked(q.regionId, state.badges, state.storyFlags, state.currentZoneId)) continue;
      const p = this.getQuestProgress(q, state);
      if (p.complete && !p.claimed) items.push({ npcId: q.giverNpcId });
    }
    if (daily && Array.isArray(daily.quests)) {
      for (const dq of DAILY_VILLAGER_QUESTS) {
        const live = daily.quests.find((q) => q.key === dq.questKey);
        const claimId = dailyQuestClaimId(daily.day, dq.questKey);
        if (live?.done && !state.claimedQuests.includes(claimId)) {
          items.push({ npcId: dq.giverNpcIds[0] });
        }
      }
    }
    const totalCount = items.length + pendingCompass.length;
    if (totalCount === 0) return null;
    if (pendingCompass.length > 0) {
      return {
        count: totalCount,
        npcName: "the Grand Compass",
        shortLocation: "Beacon Town",
      };
    }
    const first = getNpcTurnInInfo(items[0].npcId);
    return {
      count: totalCount,
      npcName: first.npcName,
      shortLocation: first.shortLocation,
      portraitId: first.portraitId,
    };
  }

  countReadyQuests(
    state: MonsterSaveState,
    daily?: { day: string; quests: Array<{ key: string; progress: number; target: number; done: boolean }> },
  ): number {
    const storyReady = WILDREACH_QUESTS.filter((q) => {
      if (!isRegionUnlocked(q.regionId, state.badges, state.storyFlags, state.currentZoneId)) return false;
      const p = this.getQuestProgress(q, state);
      return p.complete && !p.claimed;
    }).length;
    const dailyReady =
      daily && Array.isArray(daily.quests)
        ? DAILY_VILLAGER_QUESTS.filter((dq) => {
            const live = daily.quests.find((q) => q.key === dq.questKey);
            const claimId = dailyQuestClaimId(daily.day, dq.questKey);
            return Boolean(live?.done) && !state.claimedQuests.includes(claimId);
          }).length
        : 0;
    return storyReady + dailyReady;
  }

  showQuestJournal(
    state: MonsterSaveState,
    daily?: { day: string; quests: Array<{ key: string; label: string; progress: number; target: number; done: boolean }> },
  ) {
    this.closeDialogue();
    this.closeExplorerMenu();
    this.closeWorldMap();
    this.closeShopModal();
    this.journalCleanup?.();
    this.journalCleanup = null;

    const prevBody = this.journalLayer.querySelector<HTMLElement>(".iw-journal-body");
    const wasOpen = Boolean(prevBody);
    const prevScrollTop = prevBody ? prevBody.scrollTop : 0;
    const isCustomCurriculum = Boolean(
      state.curriculumId && state.curriculumId !== MATH_CURRICULUM_ID,
    );
    if (!wasOpen) {
      this.journalFilter = "all";
      this.journalMainTab = "quests";
    } else if (!isCustomCurriculum) {
      this.journalMainTab = "quests";
    }

    this.journalLayer.innerHTML = "";
    this.journalLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal iw-journal-modal");
    modal.setAttribute("data-quest-journal", "true");

    const head = el("div", "iw-party-head iw-journal-head");
    const headLeft = el("div", "iw-journal-head-copy");
    headLeft.innerHTML = `
      <div class="iw-brand-badge">${UI_ICONS.quest(15)}<span>Explorer Case · ${state.badges.length} Frontier Badge${state.badges.length === 1 ? "" : "s"} Earned</span></div>
      <h2 class="iw-title iw-journal-title">${isCustomCurriculum ? "Journal and Field Atlas" : "Badge Case and Quests"}</h2>
    `;
    const closeBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Close");
    closeBtn.type = "button";
    closeBtn.setAttribute("data-close-quests", "true");
    closeBtn.onclick = () => this.closeQuestJournal();
    head.append(headLeft, closeBtn);
    modal.appendChild(head);

    let mainTabQuestsBtn: HTMLButtonElement | null = null;
    let mainTabAtlasBtn: HTMLButtonElement | null = null;
    const questsWrap = el("div", "iw-journal-quests-pane");
    const atlasPane = el("div", "iw-journal-body iw-atlas-pane iw-hidden");
    atlasPane.setAttribute("data-field-atlas-pane", "true");

    if (isCustomCurriculum) {
      const mainTabs = el("div", "iw-journal-main-tabs");
      mainTabs.setAttribute("role", "tablist");
      mainTabQuestsBtn = el("button", "iw-journal-main-tab", "Quests & Badges");
      mainTabQuestsBtn.type = "button";
      mainTabQuestsBtn.setAttribute("role", "tab");
      mainTabQuestsBtn.setAttribute("data-journal-main-tab", "quests");

      mainTabAtlasBtn = el("button", "iw-journal-main-tab", "Field Atlas");
      mainTabAtlasBtn.type = "button";
      mainTabAtlasBtn.setAttribute("role", "tab");
      mainTabAtlasBtn.setAttribute("data-journal-main-tab", "atlas");

      mainTabs.append(mainTabQuestsBtn, mainTabAtlasBtn);
      modal.appendChild(mainTabs);
    }

    // Reveal only earned badges and badges belonging to discovered/unlocked regions!
    const caseGrid = el("div", "iw-badge-case");
    let hiddenCount = 0;
    for (const badgeId of BADGE_ORDER) {
      const def = BADGES[badgeId];
      const earned = state.badges.includes(badgeId);
      const revealed =
        earned ||
        isRegionUnlocked(def.regionId, state.badges, state.storyFlags, state.currentZoneId);
      if (!revealed) {
        hiddenCount += 1;
        continue;
      }
      const slot = el("div", `iw-badge-slot${earned ? " is-earned" : ""}`);
      slot.setAttribute("data-badge-slot", badgeId);
      slot.innerHTML = `
        <span class="iw-badge-icon">${UI_ICONS.badge(24, earned ? def.accentHex : "#d4c8b0")}</span>
        <div class="iw-badge-text">
          <div class="iw-badge-name">${escapeHtml(def.name)}</div>
          <div class="iw-badge-sub">${earned ? escapeHtml(def.wardenName) : "Active Frontier"}</div>
        </div>
      `;
      caseGrid.appendChild(slot);
    }
    if (hiddenCount > 0) {
      const mysterySlot = el("div", "iw-badge-slot is-veiled");
      mysterySlot.setAttribute("data-badge-slot", "veiled");
      mysterySlot.innerHTML = `
        <span class="iw-badge-icon">${UI_ICONS.veil(22)}</span>
        <div class="iw-badge-text">
          <div class="iw-badge-name">???</div>
          <div class="iw-badge-sub">More Beyond The Veil</div>
        </div>
      `;
      caseGrid.appendChild(mysterySlot);
    }
    questsWrap.appendChild(caseGrid);

    const dayStr = daily?.day ?? "";
    const dailyEntries = DAILY_VILLAGER_QUESTS.map((dq) => {
      const live = Array.isArray(daily?.quests)
        ? daily.quests.find((q) => q.key === dq.questKey)
        : undefined;
      const claimId = dailyQuestClaimId(dayStr, dq.questKey);
      const claimed = state.claimedQuests.includes(claimId);
      const complete = Boolean(live?.done);
      const cur = live?.progress ?? 0;
      const target =
        live?.target ??
        (dq.questKey === "solve_10"
          ? 20
          : dq.questKey === "streak_5"
            ? 10
            : dq.questKey === "speed_8"
              ? 5
              : 4);
      const taskLabel = live?.label ?? dq.title;
      return { dq, claimId, claimed, complete, cur, target, taskLabel };
    });
    const sortedDaily = [...dailyEntries].sort((a, b) => {
      const score = (item: (typeof dailyEntries)[number]) =>
        item.complete && !item.claimed ? 0 : !item.claimed ? 1 : 2;
      return score(a) - score(b);
    });
    const dailyReadyCount = dailyEntries.filter((d) => d.complete && !d.claimed).length;

    const visibleQuests = WILDREACH_QUESTS.filter(
      (q) =>
        isRegionUnlocked(q.regionId, state.badges, state.storyFlags, state.currentZoneId) ||
        state.claimedQuests.includes(q.id),
    );
    const sortedFrontier = [...visibleQuests].sort((a, b) => {
      const pa = this.getQuestProgress(a, state);
      const pb = this.getQuestProgress(b, state);
      const score = (p: typeof pa) => (p.complete && !p.claimed ? 0 : !p.claimed ? 1 : 2);
      return score(pa) - score(pb);
    });
    const storyReadyCount = visibleQuests.filter((q) => {
      if (!isRegionUnlocked(q.regionId, state.badges, state.storyFlags, state.currentZoneId)) {
        return false;
      }
      const p = this.getQuestProgress(q, state);
      return p.complete && !p.claimed;
    }).length;
    const readyCount = this.countReadyQuests(state, daily);

    // Compact filter pill bar above the single scrollable quest body
    const filterBar = el("div", "iw-journal-tabs");
    filterBar.setAttribute("role", "group");
    filterBar.setAttribute("aria-label", "Filter quests");

    const filterDefs: Array<{
      id: "all" | "frontier" | "daily";
      label: string;
      ready: number;
    }> = [
      { id: "all", label: "All", ready: readyCount },
      { id: "frontier", label: "Frontier Quests", ready: storyReadyCount },
      { id: "daily", label: "Daily Requests", ready: dailyReadyCount },
    ];
    const filterButtons = new Map<"all" | "frontier" | "daily", HTMLButtonElement>();
    for (const def of filterDefs) {
      const btn = el("button", "iw-journal-tab");
      btn.type = "button";
      btn.setAttribute("data-journal-filter", def.id);
      btn.innerHTML = `<span>${escapeHtml(def.label)}</span>${
        def.ready > 0
          ? `<span class="iw-journal-tab-badge" aria-label="${def.ready} ready to turn in">${def.ready}</span>`
          : ""
      }`;
      filterButtons.set(def.id, btn);
      filterBar.appendChild(btn);
    }
    questsWrap.appendChild(filterBar);

    // Single unified scrollable body
    const scrollBody = el("div", "iw-journal-body");

    const pendingCompass = getPendingCompassBadges(state);
    if (pendingCompass.length > 0) {
      const nextBadge = BADGES[pendingCompass[0]];
      const compassBanner = el("div", "iw-journal-turnin-banner");
      compassBanner.setAttribute("data-journal-compass-banner", "true");
      compassBanner.innerHTML = `
        <span class="iw-turnin-bang">!</span>
        <div>
          <strong>Grand Compass Crystal Ready to Activate!</strong>
          <div>Return to Beacon Town and press <b>E</b> at the Grand Compass ring in the plaza to set your ${escapeHtml(nextBadge.name)} and awaken the Way Arch!</div>
        </div>
      `;
      scrollBody.appendChild(compassBanner);
    }

    if (readyCount > 0) {
      const banner = el("div", "iw-journal-turnin-banner");
      banner.setAttribute("data-journal-turnin-banner", "true");
      banner.innerHTML = `
        <span class="iw-turnin-bang">!</span>
        <div>
          <strong>${readyCount} Completed Quest${readyCount === 1 ? "" : "s"} Ready to Turn In!</strong>
          <div>Head back to town and talk to the highlighted villager${readyCount === 1 ? "" : "s"} (look for the golden <b>!</b> above their head) to claim your reward.</div>
        </div>
      `;
      scrollBody.appendChild(banner);
    }

    // Daily Villager Requests (resets every day, turned in directly to town villagers!)
    const dailySection = el("section", "iw-journal-section");
    dailySection.setAttribute("data-journal-section", "daily");
    dailySection.appendChild(
      el("h3", "iw-section-heading iw-journal-section-title", "Today's Villager Requests"),
    );
    const dailyList = el("div", "iw-quest-list");
    dailyList.setAttribute("data-daily-quest-list", "true");
    for (const item of sortedDaily) {
      const { dq, claimId, claimed, complete, cur, target, taskLabel } = item;
      const turnIn = getNpcTurnInInfo(dq.giverNpcIds[0]);

      const card = el(
        "div",
        `iw-quest-card${complete && !claimed ? " is-ready" : ""}${claimed ? " is-claimed" : ""}`,
      );
      card.setAttribute("data-daily-quest", dq.questKey);
      const rewardTags: string[] = [`+${dq.rewardCoins} Coins`];
      if (dq.rewardOrbs) rewardTags.push(`+${dq.rewardOrbs} Orbs`);
      if (dq.rewardBerries) rewardTags.push(`+${dq.rewardBerries} XP Berries`);
      if (dq.rewardTonics) rewardTags.push(`+${dq.rewardTonics} Tonics`);

      const avatar = turnIn.portraitId
        ? `<img class="iw-quest-giver-avatar" src="${npcPortraitUrl(turnIn.portraitId)}" alt="${escapeHtml(turnIn.npcName)}" />`
        : "";
      const leftCopy = el("div", "iw-quest-copy");
      leftCopy.innerHTML = `
        <div class="iw-quest-title">${escapeHtml(dq.title)} <span class="iw-quest-giver-meta">· ${escapeHtml(turnIn.npcName)} (${escapeHtml(turnIn.shortLocation)})</span></div>
        <div class="iw-quest-desc">${escapeHtml(taskLabel)}</div>
        <div class="iw-quest-rewards">
          ${rewardTags.map((t) => `<span class="iw-reward-tag">${escapeHtml(t)}</span>`).join("")}
        </div>
      `;

      const rightCol = el("div", "iw-quest-right");
      if (claimed) {
        rightCol.appendChild(el("span", "iw-pill-subtag", "Turned In"));
      } else if (complete) {
        const badge = el("div", "iw-turnin-tag");
        badge.setAttribute("data-turnin-required", claimId);
        badge.innerHTML = `<strong>Return to ${escapeHtml(turnIn.shortLocation)}</strong><span>Talk to ${escapeHtml(turnIn.npcName)}</span>`;
        rightCol.appendChild(badge);
      } else {
        rightCol.appendChild(el("span", "iw-pill-subtag", `${cur} / ${target}`));
      }
      if (avatar) {
        const avWrap = el("div", "iw-quest-avatar-wrap");
        avWrap.innerHTML = avatar;
        card.append(avWrap, leftCopy, rightCol);
      } else {
        card.append(leftCopy, rightCol);
      }
      dailyList.appendChild(card);
    }
    dailySection.appendChild(dailyList);
    scrollBody.appendChild(dailySection);

    // Frontier Quests
    const frontierSection = el("section", "iw-journal-section");
    frontierSection.setAttribute("data-journal-section", "frontier");
    frontierSection.appendChild(
      el("h3", "iw-section-heading iw-journal-section-title", "Frontier Quests"),
    );
    const list = el("div", "iw-quest-list");

    for (const q of sortedFrontier) {
      const prog = this.getQuestProgress(q, state);
      const turnIn = getNpcTurnInInfo(q.giverNpcId);
      const card = el(
        "div",
        `iw-quest-card${prog.complete && !prog.claimed ? " is-ready" : ""}${prog.claimed ? " is-claimed" : ""}`,
      );
      const rewardTags: string[] = [`+${q.rewardCoins} Coins`];
      if (q.rewardOrbs) rewardTags.push(`+${q.rewardOrbs} Orbs`);
      if (q.rewardBerries) rewardTags.push(`+${q.rewardBerries} XP Berries`);
      if (q.rewardTonics) rewardTags.push(`+${q.rewardTonics} Tonics`);

      const leftCopy = el("div", "iw-quest-copy");
      leftCopy.innerHTML = `
        <div class="iw-quest-title">${escapeHtml(q.title)} <span class="iw-quest-giver-meta">· ${escapeHtml(turnIn.npcName)} (${escapeHtml(turnIn.shortLocation)})</span></div>
        <div class="iw-quest-desc">${escapeHtml(q.description)}</div>
        <div class="iw-quest-rewards">
          ${rewardTags.map((t) => `<span class="iw-reward-tag">${escapeHtml(t)}</span>`).join("")}
        </div>
      `;

      const rightCol = el("div", "iw-quest-right");
      if (prog.claimed) {
        rightCol.appendChild(el("span", "iw-pill-subtag", "Turned In"));
      } else if (prog.complete) {
        const badge = el("div", "iw-turnin-tag");
        badge.setAttribute("data-turnin-required", q.id);
        badge.innerHTML = `<strong>Return to ${escapeHtml(turnIn.shortLocation)}</strong><span>Talk to ${escapeHtml(turnIn.npcName)}</span>`;
        rightCol.appendChild(badge);
      } else {
        rightCol.appendChild(
          el("span", "iw-pill-subtag", `${prog.current} / ${prog.target}`),
        );
      }
      if (turnIn.portraitId) {
        const avWrap = el("div", "iw-quest-avatar-wrap");
        avWrap.innerHTML = `<img class="iw-quest-giver-avatar" src="${npcPortraitUrl(turnIn.portraitId)}" alt="${escapeHtml(turnIn.npcName)}" />`;
        card.append(avWrap, leftCopy, rightCol);
      } else {
        card.append(leftCopy, rightCol);
      }
      list.appendChild(card);
    }

    frontierSection.appendChild(list);
    scrollBody.appendChild(frontierSection);

    const applyFilter = (next: "all" | "frontier" | "daily", resetScroll: boolean) => {
      this.journalFilter = next;
      for (const [id, btn] of filterButtons) {
        const active = id === next;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      }
      dailySection.classList.toggle("iw-hidden", next === "frontier");
      frontierSection.classList.toggle("iw-hidden", next === "daily");
      if (resetScroll) {
        scrollBody.scrollTop = 0;
      }
    };
    for (const [id, btn] of filterButtons) {
      btn.onclick = () => applyFilter(id, true);
    }
    applyFilter(this.journalFilter, false);

    questsWrap.appendChild(scrollBody);
    modal.appendChild(questsWrap);

    if (isCustomCurriculum && mainTabQuestsBtn && mainTabAtlasBtn) {
      modal.appendChild(atlasPane);
      let atlasLoaded = false;

      const renderFieldAtlas = async () => {
        if (atlasLoaded) return;
        atlasLoaded = true;
        atlasPane.innerHTML = "";
        atlasPane.appendChild(
          el("div", "iw-atlas-empty", "Loading your Field Atlas plates..."),
        );
        const mastery = await this.cb.onFetchMastery?.().catch(() => null);
        if (!atlasPane.isConnected) return;
        atlasPane.innerHTML = "";
        if (!mastery || !mastery.topics || mastery.topics.length === 0) {
          atlasPane.appendChild(
            el(
              "div",
              "iw-atlas-empty",
              "No Field Atlas plates are unlocked yet. Battle or visit Professor Ares to begin collecting plates.",
            ),
          );
          return;
        }

        const masteredCount = mastery.topics.filter((t) => t.state === "mastered").length;
        const practicingCount = mastery.topics.filter((t) => t.state === "practicing").length;
        const summary = el("div", "iw-atlas-summary-bar");
        summary.innerHTML = `
          <span class="iw-atlas-summary-chip is-mastered">${masteredCount} Mastered</span>
          <span class="iw-atlas-summary-chip is-practicing">${practicingCount} Practicing</span>
          <span class="iw-atlas-summary-chip">${mastery.topics.length} Total Plates</span>
        `;
        atlasPane.appendChild(summary);

        const subgraphTitles = new Map<string, string>();
        for (const sg of mastery.subgraphs ?? []) {
          subgraphTitles.set(sg.id, sg.title);
        }

        const groups = new Map<string, MasteryTopic[]>();
        for (const topic of mastery.topics) {
          const key =
            (topic.subgraphId && subgraphTitles.get(topic.subgraphId)) ||
            topic.domain ||
            "Field Plates";
          const bucket = groups.get(key) ?? [];
          bucket.push(topic);
          groups.set(key, bucket);
        }

        for (const [groupTitle, topics] of groups) {
          const section = el("section", "iw-atlas-group");
          const groupMastered = topics.filter((t) => t.state === "mastered").length;
          const heading = el("div", "iw-atlas-group-head");
          heading.append(
            el("h3", "iw-section-heading iw-journal-section-title", groupTitle),
            el(
              "span",
              "iw-atlas-group-count",
              `${groupMastered} / ${topics.length} Mastered`,
            ),
          );
          section.appendChild(heading);

          const grid = el("div", "iw-atlas-plate-grid");
          for (const topic of topics) {
            const sealState =
              topic.state === "mastered"
                ? "mastered"
                : topic.state === "practicing"
                  ? "practicing"
                  : "unseen";
            const sealLabel =
              sealState === "mastered"
                ? "Mastered"
                : sealState === "practicing"
                  ? "Practicing"
                  : "Unseen";

            const cardEl = el("div", `iw-atlas-plate-card is-${sealState}`);
            cardEl.setAttribute("data-atlas-topic", topic.id);

            const thumbBtn = el("button", "iw-atlas-plate-thumb-btn") as HTMLButtonElement;
            thumbBtn.type = "button";
            thumbBtn.title = `Inspect ${topic.kidLabel || topic.name}`;
            const thumbSrc = resolvePlateAssetUrl(topic.thumbUrl || topic.imageUrl);
            if (thumbSrc) {
              const img = document.createElement("img");
              img.className = "iw-atlas-plate-thumb";
              img.src = thumbSrc;
              img.alt = topic.kidLabel || topic.name;
              img.loading = "lazy";
              thumbBtn.appendChild(img);
            } else {
              thumbBtn.appendChild(
                el(
                  "div",
                  "iw-atlas-plate-placeholder",
                  topic.diagramStatus === "generating"
                    ? "Illustrating plate..."
                    : "Field Note",
                ),
              );
            }

            const seal = el("span", `iw-atlas-seal is-${sealState}`, sealLabel);
            thumbBtn.appendChild(seal);
            if (topic.scaleLevel) {
              thumbBtn.appendChild(
                el("span", "iw-atlas-scale-pill", topic.scaleLevel),
              );
            }

            const openInspect = () => {
              const graphId = state.curriculumId || MATH_CURRICULUM_ID;
              const fallbackFull = topic.imageUrl || topic.thumbUrl;
              if (fallbackFull || !this.cb.onFetchTopicPlate) {
                openPlatePeekLightbox({
                  title: topic.kidLabel || topic.name,
                  subtitle: `${groupTitle} · ${sealLabel}`,
                  description: topic.assessmentPrompt || topic.name,
                  imageUrl: fallbackFull,
                  hotspots: topic.hotspots,
                  diagramKey: topic.diagramKey,
                  provenanceLabel: topic.provenanceLabel,
                  topicId: topic.id,
                  onStudyInWorkshop: this.cb.onStartWorkshopTopic
                    ? (tid) => {
                        this.closeQuestJournal();
                        this.cb.onStartWorkshopTopic?.(tid, topic.kidLabel);
                      }
                    : undefined,
                });
                return;
              }
              void this.cb.onFetchTopicPlate(graphId, topic.id).then((plate) => {
                openPlatePeekLightbox({
                  title: plate?.name || topic.kidLabel || topic.name,
                  subtitle: plate?.domain || groupTitle,
                  description: plate?.description || topic.assessmentPrompt,
                  imageUrl: plate?.imageUrl || plate?.thumbUrl,
                  hotspots: plate?.hotspots,
                  diagramKey: plate?.diagramKey,
                  provenanceLabel: plate?.provenanceLabel || topic.provenanceLabel,
                  topicId: topic.id,
                  onStudyInWorkshop: this.cb.onStartWorkshopTopic
                    ? (tid) => {
                        this.closeQuestJournal();
                        this.cb.onStartWorkshopTopic?.(tid, topic.kidLabel);
                      }
                    : undefined,
                });
              });
            };
            thumbBtn.onclick = openInspect;

            const body = el("div", "iw-atlas-plate-body");
            body.appendChild(
              el("div", "iw-atlas-plate-title", topic.kidLabel || topic.name),
            );
            if (topic.provenanceLabel) {
              body.appendChild(
                el("div", "iw-atlas-plate-prov", topic.provenanceLabel),
              );
            }

            const footer = el("div", "iw-atlas-plate-actions");
            const studyBtn = el(
              "button",
              "iw-btn iw-btn-teal iw-btn-sm iw-atlas-study-btn",
              "Study with Ares",
            );
            studyBtn.type = "button";
            studyBtn.setAttribute("data-atlas-study", topic.id);
            studyBtn.onclick = () => {
              this.closeQuestJournal();
              this.cb.onStartWorkshopTopic?.(topic.id, topic.kidLabel);
            };
            footer.appendChild(studyBtn);

            cardEl.append(thumbBtn, body, footer);
            grid.appendChild(cardEl);
          }
          section.appendChild(grid);
          atlasPane.appendChild(section);
        }
      };

      const applyMainTab = (tab: "quests" | "atlas") => {
        this.journalMainTab = tab;
        const isAtlas = tab === "atlas";
        mainTabQuestsBtn!.classList.toggle("is-active", !isAtlas);
        mainTabQuestsBtn!.setAttribute("aria-selected", !isAtlas ? "true" : "false");
        mainTabAtlasBtn!.classList.toggle("is-active", isAtlas);
        mainTabAtlasBtn!.setAttribute("aria-selected", isAtlas ? "true" : "false");
        questsWrap.classList.toggle("iw-hidden", isAtlas);
        atlasPane.classList.toggle("iw-hidden", !isAtlas);
        if (isAtlas) void renderFieldAtlas();
      };

      mainTabQuestsBtn.onclick = () => applyMainTab("quests");
      mainTabAtlasBtn.onclick = () => applyMainTab("atlas");
      applyMainTab(this.journalMainTab);
    }

    this.journalLayer.appendChild(modal);
    if (wasOpen && prevScrollTop > 0) {
      scrollBody.scrollTop = prevScrollTop;
    }
  }

  isCraftBenchOpen() {
    return !!this.shopLayer.querySelector("[data-craft-bench]");
  }

  showCraftBench(state: MonsterSaveState, make: (id: RecipeId, revision: number) => void) {
    const stock = craftStock(state);
    const wins = WINS_PER_BUNDLE - state.battlesWon % WINS_PER_BUNDLE;
    const modal = el("div", "iw-modal iw-shop-modal iw-craft");
    modal.setAttribute("data-craft-bench", "true");
    const head = el("div", "iw-party-head");
    const close = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Close");
    close.type = "button";
    close.onclick = () => this.closeShopModal();
    head.append(el("h2", "iw-title", "Craft Bench"), close);
    const bag = el("div", "iw-craft-bag");
    bag.append(el("span", "", `🌱 Sun Seeds: ${stock.seeds}`), el("span", "", `✨ Spark Dust: ${stock.dust}`));
    const grid = el("div", "iw-shop-grid");
    for (const id of RECIPE_IDS) {
      const recipe = RECIPES[id];
      const ready = stock.seeds >= recipe.seeds && stock.dust >= recipe.dust;
      const row = el("div", "iw-shop-item");
      const icon = el("span");
      icon.innerHTML = id === "orbs" ? UI_ICONS.orb(32) : id === "berry" ? UI_ICONS.berry(32) : UI_ICONS.tonic(32);
      const details = el("div", "iw-craft-details");
      details.appendChild(el("strong", "", `${recipe.label} · Have ${state[recipe.item] ?? 0}`));
      const cost = el("div", "iw-craft-cost");
      if (recipe.seeds) cost.appendChild(el("span", stock.seeds < recipe.seeds ? "short" : "", `🌱 ${recipe.seeds} Sun Seeds`));
      if (recipe.dust) cost.appendChild(el("span", stock.dust < recipe.dust ? "short" : "", `✨ ${recipe.dust} Spark Dust`));
      details.appendChild(cost);
      const button = el("button", `iw-btn iw-btn-sm ${ready ? "iw-btn-emerald" : "iw-btn-secondary"}`, ready ? "Make" : "Need more");
      button.type = "button";
      button.disabled = !ready;
      button.dataset.recipe = id;
      button.onclick = () => {
        grid.querySelectorAll("button").forEach(b => b.disabled = true);
        make(id, stock.revision);
      };
      row.append(icon, details, button);
      grid.appendChild(row);
    }
    modal.append(head, bag, grid,
      el("p", "iw-craft-tip", "Pick Sunberries for seeds. Find Sunstone or Driftglass Shards for dust."),
      el("p", "iw-craft-tip", `Win ${wins} more ${wins === 1 ? "battle" : "battles"} for one of each!`));
    this.shopLayer.replaceChildren(modal);
    this.shopLayer.classList.remove("iw-hidden");
  }

  showShopModal(state: MonsterSaveState) {
    this.closeDialogue();
    this.closeWorldMap();
    this.closeQuestJournal();
    this.shopLayer.innerHTML = "";
    this.shopLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal iw-shop-modal");
    modal.setAttribute("data-pippa-shop", "true");
    const head = el("div", "iw-party-head");
    const headLeft = el("div");
    headLeft.innerHTML = `
      <div class="iw-brand-badge">${UI_ICONS.shop(16)}<span>Pippa's Traveling Supplies · ${state.coins} Coins</span></div>
      <h2 class="iw-title" style="font-size:25px;">Merchant Pippa's Cart</h2>
    `;
    const closeBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Close");
    closeBtn.type = "button";
    closeBtn.setAttribute("data-close-shop", "true");
    closeBtn.onclick = () => this.closeShopModal();
    head.append(headLeft, closeBtn);
    modal.appendChild(head);

    const grid = el("div", "iw-shop-grid");
    for (const item of PIPPA_SHOP_ITEMS) {
      const canAfford = state.coins >= item.priceCoins;
      const icon = item.id === "orb_pack" ? UI_ICONS.orb(32)
        : item.id === "xp_berry" ? UI_ICONS.berry(32) : UI_ICONS.tonic(32);
      const stock = item.id === "orb_pack" ? state.orbs
        : item.id === "xp_berry" ? state.xpBerries : state[TONICS[item.id].item] ?? 0;
      const owned = `Owned: ${stock}`;

      const row = el("div", "iw-shop-item");
      row.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;">
          ${icon}
          <div style="min-width:0;">
            <div style="font-family:var(--iw-font-display);font-size:16.5px;font-weight:700;color:var(--iw-ink);">${escapeHtml(item.name)}</div>
            <div style="font-size:12.5px;font-weight:700;color:var(--iw-ink-soft);">${escapeHtml(item.description)}</div>
            <div style="font-size:11.5px;font-weight:800;color:#b85814;margin-top:2px;">${owned}</div>
          </div>
        </div>
      `;
      const buyBtn = el(
        "button",
        `iw-btn iw-btn-sm ${canAfford ? "iw-btn-emerald" : "iw-btn-secondary"}`,
        `${item.priceCoins} Coins`,
      );
      buyBtn.type = "button";
      buyBtn.disabled = !canAfford;
      buyBtn.setAttribute("data-buy-item", item.id);
      buyBtn.onclick = () => this.cb.onBuyShopItem(item.id);
      row.appendChild(buyBtn);
      grid.appendChild(row);
    }
    modal.appendChild(grid);
    this.shopLayer.appendChild(modal);
  }

  showParentDashboard(
    state: MonsterSaveState,
    data: {
      online: boolean;
      loading?: boolean;
      topics: Array<{
        id: string;
        name: string;
        kidLabel: string;
        domain: string;
        unlocked: boolean;
        attempts: number;
        correct: number;
        state: "unstarted" | "practicing" | "mastered";
        fluentMs: number | null;
        assessmentPrompt: string;
      }>;
      dailySolvesToday?: number;
      dailyStreak?: number;
    },
  ) {
    this.closeDialogue();
    this.closeWorldMap();
    this.closeShopModal();
    this.journalLayer.innerHTML = "";
    this.journalLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal iw-parent-modal");
    modal.setAttribute("data-parent-dashboard", "true");

    const head = el("div", "iw-party-head");
    const gradeMeta = GRADE_BAND_META[state.gradeBand];
    const headLeft = el("div");
    headLeft.innerHTML = `
      <div class="iw-brand-badge">${UI_ICONS.journal(16)}<span>Parent Learning Journal · ${escapeHtml(state.name)} · ${escapeHtml(gradeMeta.label)}</span></div>
      <h2 class="iw-title" style="font-size:24px;">Math Mastery and Progress</h2>
    `;
    const closeBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Close");
    closeBtn.type = "button";
    closeBtn.setAttribute("data-close-parent", "true");
    closeBtn.onclick = () => this.closeQuestJournal();
    head.append(headLeft, closeBtn);
    modal.appendChild(head);

    const topics = data.topics ?? [];
    const masteredCount = topics.filter((t) => t.state === "mastered").length;
    const practicingCount = topics.filter((t) => t.unlocked && t.state === "practicing").length;
    const readyCount = topics.filter((t) => t.unlocked && t.state === "unstarted").length;

    const stats = el("div", "iw-parent-stats");
    stats.innerHTML = `
      <div class="iw-parent-stat"><span class="iw-parent-stat-val">${data.loading ? "..." : masteredCount}</span><span class="iw-parent-stat-lbl">Topics Mastered</span></div>
      <div class="iw-parent-stat"><span class="iw-parent-stat-val">${data.loading ? "..." : practicingCount}</span><span class="iw-parent-stat-lbl">Practicing</span></div>
      <div class="iw-parent-stat"><span class="iw-parent-stat-val">${data.loading ? "..." : readyCount}</span><span class="iw-parent-stat-lbl">Ready Next</span></div>
      <div class="iw-parent-stat"><span class="iw-parent-stat-val">${state.battlesWon}</span><span class="iw-parent-stat-lbl">Battles Won</span></div>
      <div class="iw-parent-stat"><span class="iw-parent-stat-val">${state.discoveredSpecies.length}/${MONSTER_SPECIES_IDS.length}</span><span class="iw-parent-stat-lbl">Wildlings Found</span></div>
      <div class="iw-parent-stat"><span class="iw-parent-stat-val">${state.badges.length}/5</span><span class="iw-parent-stat-lbl">Frontier Badges</span></div>
    `;
    modal.appendChild(stats);

    if (data.loading) {
      modal.appendChild(el("div", "iw-parent-empty", "Loading learning progress..."));
      this.journalLayer.appendChild(modal);
      return;
    }

    if (!data.online) {
      modal.appendChild(
        el(
          "div",
          "iw-parent-empty",
          "Could not reach the Institute math server right now. Adventure progress is safe and will sync when back online.",
        ),
      );
      this.journalLayer.appendChild(modal);
      return;
    }

    type ParentFilter = "all" | "practicing" | "ready" | "mastered";
    let filter: ParentFilter = "all";
    const filterRow = el("div", "iw-parent-filters");
    const listWrap = el("div", "iw-parent-domains");

    const renderList = () => {
      listWrap.innerHTML = "";
      const filtered = topics.filter((t) => {
        if (filter === "mastered") return t.state === "mastered";
        if (filter === "practicing") return t.unlocked && t.state === "practicing";
        if (filter === "ready") return t.unlocked && t.state === "unstarted";
        return true;
      });

      if (filtered.length === 0) {
        listWrap.appendChild(el("div", "iw-parent-empty", "No topics in this filter yet. Keep exploring and solving math challenges!"));
        return;
      }

      const byDomain = new Map<string, typeof filtered>();
      for (const t of filtered) {
        const arr = byDomain.get(t.domain) ?? [];
        arr.push(t);
        byDomain.set(t.domain, arr);
      }

      for (const [domain, items] of byDomain) {
        const allInDomain = topics.filter((t) => t.domain === domain);
        const domMastered = allInDomain.filter((t) => t.state === "mastered").length;
        const pct = Math.round((domMastered / Math.max(1, allInDomain.length)) * 100);

        const sec = el("div", "iw-parent-domain");
        sec.innerHTML = `
          <div class="iw-parent-domain-head">
            <span class="iw-parent-domain-title">${escapeHtml(domain)}</span>
            <span class="iw-parent-domain-count">${domMastered} of ${allInDomain.length} mastered</span>
          </div>
          <div class="iw-parent-bar"><div class="iw-parent-bar-fill" style="width:${pct}%"></div></div>
        `;

        const cards = el("div", "iw-parent-topic-grid");
        for (const t of items) {
          const statusKey = !t.unlocked
            ? "locked"
            : t.state === "mastered"
              ? "mastered"
              : t.state === "practicing"
                ? "practicing"
                : "ready";
          const statusLabel =
            statusKey === "mastered"
              ? "Mastered"
              : statusKey === "practicing"
                ? "Practicing"
                : statusKey === "ready"
                  ? "Ready"
                  : "Locked";
          const accuracy =
            t.attempts > 0
              ? `${t.correct} / ${t.attempts} correct`
              : "Not tried yet";

          const card = el("div", `iw-parent-topic is-${statusKey}`);
          card.innerHTML = `
            <div class="iw-parent-topic-top">
              <span class="iw-parent-topic-name">${escapeHtml(t.kidLabel)}</span>
              <span class="iw-parent-status is-${statusKey}">${statusLabel}</span>
            </div>
            <div class="iw-parent-topic-meta">${escapeHtml(t.name)} · ${escapeHtml(accuracy)}</div>
            ${t.assessmentPrompt ? `<div class="iw-parent-topic-prompt"><strong>Quick check:</strong> ${escapeHtml(t.assessmentPrompt)}</div>` : ""}
          `;
          cards.appendChild(card);
        }
        sec.appendChild(cards);
        listWrap.appendChild(sec);
      }
    };

    const tabs: Array<[ParentFilter, string]> = [
      ["all", `All (${topics.length})`],
      ["practicing", `Practicing (${practicingCount})`],
      ["ready", `Ready (${readyCount})`],
      ["mastered", `Mastered (${masteredCount})`],
    ];
    const tabBtns: HTMLButtonElement[] = [];
    for (const [key, label] of tabs) {
      const btn = el("button", `iw-parent-tab${key === filter ? " is-active" : ""}`, label) as HTMLButtonElement;
      btn.type = "button";
      btn.onclick = () => {
        filter = key;
        tabBtns.forEach((b, idx) => b.classList.toggle("is-active", tabs[idx][0] === key));
        renderList();
      };
      tabBtns.push(btn);
      filterRow.appendChild(btn);
    }

    modal.append(filterRow, listWrap);
    renderList();
    this.journalLayer.appendChild(modal);
  }

  // ---- Professor Ares's Field Workshop (Struggle-Ordered Topic Picker + I Do / We Do / You Do) ----

  showWorkshopTopicPicker(opts: WorkshopTopicPickerOpts): void {
    this.closeAllPopups();
    this.workshopPickerLayer.innerHTML = "";
    this.workshopPickerLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal iw-ws-picker-modal");
    modal.setAttribute("data-workshop-picker", "true");

    const header = el("div", "iw-ws-picker-header");
    const aresWrap = el("div", "iw-ws-picker-hero");
    const portrait = el("img", "iw-ws-picker-portrait") as HTMLImageElement;
    portrait.src = npcPortraitUrl("prof_ares");
    portrait.alt = "Professor Ares";
    const titles = el("div", "iw-ws-picker-titles");
    titles.append(
      el("div", "iw-ws-picker-eyebrow", "SURVEY HALL"),
      el("h2", "iw-ws-picker-title", "Professor Ares's Field Workshop"),
      el(
        "p",
        "iw-ws-picker-subtitle",
        "Pick any skill to practice together with live Wildlings. Skills that need extra help are right at the top.",
      ),
    );
    aresWrap.append(portrait, titles);

    const closeBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Close");
    closeBtn.type = "button";
    closeBtn.onclick = () => {
      this.closeWorkshopPicker();
      opts.onClose?.();
    };
    header.append(aresWrap, closeBtn);
    modal.appendChild(header);

    // Search + filter bar
    const controls = el("div", "iw-ws-picker-controls");
    const filterTabs = el("div", "iw-ws-picker-tabs");
    const searchInput = el("input", "iw-ws-picker-search") as HTMLInputElement;
    searchInput.type = "search";
    searchInput.placeholder = "Search skills...";
    searchInput.setAttribute("aria-label", "Search workshop skills");
    searchInput.onkeydown = (e) => e.stopPropagation();

    type PickerFilter = "all" | "struggling" | "practicing" | "frontier" | "mastered";
    let activeFilter: PickerFilter = "all";
    let searchQuery = "";

    const counts = {
      all: opts.topics.length,
      struggling: opts.topics.filter((t) => t.state === "struggling").length,
      practicing: opts.topics.filter((t) => t.state === "practicing").length,
      frontier: opts.topics.filter((t) => t.state === "frontier").length,
      mastered: opts.topics.filter((t) => t.state === "mastered").length,
    };

    const filterDefs: Array<[PickerFilter, string]> = [
      ["all", `All (${counts.all})`],
      ["struggling", `Needs Practice (${counts.struggling})`],
      ["practicing", `Practicing (${counts.practicing})`],
      ["frontier", `Up Next (${counts.frontier})`],
      ["mastered", `Review (${counts.mastered})`],
    ];

    const listEl = el("div", "iw-ws-picker-list");

    const stateLabel = (st: WorkshopTopicOption["state"]): string => {
      switch (st) {
        case "struggling":
          return "Needs a hand";
        case "practicing":
          return "Practicing";
        case "frontier":
          return "Up next";
        case "mastered":
          return "Review";
      }
    };

    const renderList = () => {
      listEl.innerHTML = "";
      const q = searchQuery.trim().toLowerCase();
      const filtered = opts.topics.filter((t) => {
        if (activeFilter !== "all" && t.state !== activeFilter) return false;
        if (!q) return true;
        const desc = topicById(t.topicId)?.description ?? "";
        return (
          t.kidLabel.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.domain.toLowerCase().includes(q) ||
          desc.toLowerCase().includes(q)
        );
      });

      if (filtered.length === 0) {
        const empty = el(
          "div",
          "iw-ws-picker-empty",
          opts.topics.length === 0
            ? "Professor Ares is setting up the Field Workshop topics. Try again in a moment."
            : "No skills match that filter yet. Try switching back to All.",
        );
        listEl.appendChild(empty);
        return;
      }

      for (const topic of filtered) {
        const row = el("button", `iw-ws-topic-card is-${topic.state}`) as HTMLButtonElement;
        row.type = "button";
        row.setAttribute("data-workshop-topic", topic.topicId);

        const left = el("div", "iw-ws-topic-main");
        const topLine = el("div", "iw-ws-topic-top");
        topLine.append(
          el("span", "iw-ws-topic-label", topic.kidLabel),
          el("span", `iw-ws-topic-badge is-${topic.state}`, stateLabel(topic.state)),
          el("span", "iw-ws-topic-domain", topic.domain),
        );

        const def = topicById(topic.topicId);
        const rawDesc = def?.description?.trim() || topic.name;
        // Keep picker copy crisp and clean
        const cleanDesc = rawDesc.replace(/\s*[—–]\s*/g, ", ");
        const descEl = el("div", "iw-ws-topic-desc", cleanDesc);
        left.append(topLine, descEl);

        if (topic.attempts > 0 && topic.accuracyPct !== null) {
          const statsParts = [
            `${topic.accuracyPct}% right`,
            `${topic.attempts} ${topic.attempts === 1 ? "try" : "tries"}`,
          ];
          left.appendChild(el("div", "iw-ws-topic-meta", statsParts.join(" · ")));
        }

        const goTag = el("span", "iw-ws-topic-go", "Practice");
        row.append(left, goTag);

        row.onclick = () => {
          this.closeWorkshopPicker();
          opts.onSelectTopic(topic.topicId);
        };
        listEl.appendChild(row);
      }
    };

    const tabBtns: HTMLButtonElement[] = [];
    for (const [key, label] of filterDefs) {
      const btn = el(
        "button",
        `iw-ws-picker-tab${key === activeFilter ? " is-active" : ""}`,
        label,
      ) as HTMLButtonElement;
      btn.type = "button";
      btn.onclick = () => {
        activeFilter = key;
        tabBtns.forEach((b, idx) =>
          b.classList.toggle("is-active", filterDefs[idx][0] === key),
        );
        renderList();
      };
      tabBtns.push(btn);
      filterTabs.appendChild(btn);
    }

    searchInput.oninput = () => {
      searchQuery = searchInput.value;
      renderList();
    };

    controls.append(filterTabs, searchInput);
    modal.append(controls, listEl);
    renderList();

    this.workshopPickerLayer.onclick = (e) => {
      if (e.target === this.workshopPickerLayer) {
        this.closeWorkshopPicker();
        opts.onClose?.();
      }
    };
    this.workshopPickerLayer.appendChild(modal);
  }

  showWorkshopLoading(
    topicLabel: string,
    onExit: () => void,
    opts?: { conceptMode?: boolean },
  ): void {
    this.setModeVisibility("workshop");
    this.workshopLayer.innerHTML = "";
    this.workshopLayer.classList.remove("iw-hidden");

    const topbar = el("div", "iw-ws-topbar iw-interactive");
    const leftGroup = el("div", "iw-ws-top-left");
    leftGroup.appendChild(
      el("span", "iw-ws-pill is-topic", topicLabel || "Field Workshop"),
    );
    const exitBtn = el("button", "iw-ws-leave-btn", "Leave Workshop");
    exitBtn.type = "button";
    exitBtn.onclick = onExit;
    topbar.append(leftGroup, exitBtn);

    const dock = el("div", "iw-ws-bottom-dock iw-interactive");
    const card = el("div", "iw-ws-card is-loading");
    const speakerRow = el("div", "iw-ws-speaker-row");
    const avatar = el("img", "iw-ws-ares-avatar") as HTMLImageElement;
    avatar.src = npcBustUrl("prof_ares");
    avatar.alt = "Professor Ares";
    speakerRow.append(
      avatar,
      el("span", "iw-ws-speaker-name", "Professor Ares"),
    );
    const msg = el(
      "p",
      "iw-ws-spoken",
      opts?.conceptMode
        ? "Professor Ares is preparing your Field Atlas plate..."
        : "Professor Ares is getting the Wildlings ready on the rug for your lesson...",
    );
    card.append(speakerRow, msg);
    dock.appendChild(card);

    this.workshopLayer.append(topbar, dock);
  }

  private mountWorkshopAnswerControl(opts: {
    container: HTMLElement;
    answerSpec: Pick<Problem, "answer" | "answerText" | "input">;
    onSubmit: (
      rawAnswer: string,
      shakeOnWrong: () => void,
      viaFallbackChoice?: boolean,
    ) => void;
    onWrongShakeTarget?: (target: HTMLElement) => void;
    isStale: () => boolean;
  }): {
    disable: () => void;
    setBusy?: (busy: boolean) => void;
    focus: () => void;
    cleanupKeys: () => void;
  } {
    const { container, answerSpec, onSubmit, isStale } = opts;
    const mode = answerSpec.input;

    const shakeEl = (target: HTMLElement) => {
      target.classList.remove("iw-math-shake");
      void target.offsetWidth;
      target.classList.add("iw-math-shake");
      opts.onWrongShakeTarget?.(target);
    };

    // Mode 1: Multiple Choice
    if (mode?.kind === "choice") {
      const count = mode.options.length;
      const gridClass =
        count === 2
          ? "iw-choice-grid is-cols-2 iw-ws-choice-grid"
          : count === 3
            ? "iw-choice-grid is-cols-3 iw-ws-choice-grid"
            : "iw-choice-grid iw-ws-choice-grid";
      const grid = el("div", gridClass);
      const btns: HTMLButtonElement[] = [];

      mode.options.forEach((opt, idx) => {
        const iconSvg = renderChoiceIcon(opt.icon, opt.iconOnly ? 38 : 24);
        const btn = el(
          "button",
          iconSvg && opt.iconOnly ? "iw-choice-btn is-icon-only" : "iw-choice-btn",
        ) as HTMLButtonElement;
        btn.type = "button";
        btn.setAttribute("data-ws-choice", String(idx + 1));
        btn.setAttribute("aria-label", opt.label);
        const idxBadge = el("span", "iw-choice-idx", String(idx + 1));
        if (iconSvg && opt.iconOnly) {
          const iw = el("span", "iw-choice-icon-wrap");
          iw.appendChild(iconSvg);
          btn.append(idxBadge, iw);
        } else {
          const tw = el("span", "iw-choice-text");
          tw.appendChild(el("span", "iw-choice-label", opt.label));
          if (opt.sublabel) {
            tw.appendChild(el("span", "iw-choice-sub", opt.sublabel));
          }
          if (iconSvg) {
            const iw = el("span", "iw-choice-icon-wrap");
            iw.appendChild(iconSvg);
            btn.append(idxBadge, iw, tw);
          } else {
            btn.append(idxBadge, tw);
          }
        }
        btn.onclick = () => {
          if (isStale() || btn.disabled) return;
          const ok = checkProblemAnswer(answerSpec, opt.value);
          if (ok) btn.classList.add("is-correct");
          onSubmit(opt.value, () => {
            btn.classList.add("is-wrong");
            shakeEl(btn);
            window.setTimeout(() => btn.classList.remove("is-wrong"), 500);
          });
        };
        btns.push(btn);
        grid.appendChild(btn);
      });

      const onKey = (e: KeyboardEvent) => {
        if (isStale() || e.metaKey || e.ctrlKey || e.altKey) return;
        const n = Number(e.key);
        if (Number.isInteger(n) && n >= 1 && n <= btns.length) {
          e.preventDefault();
          e.stopPropagation();
          btns[n - 1].click();
        }
      };
      window.addEventListener("keydown", onKey);
      container.appendChild(grid);

      return {
        disable: () => btns.forEach((b) => (b.disabled = true)),
        focus: () => btns[0]?.focus({ preventScroll: true }),
        cleanupKeys: () => window.removeEventListener("keydown", onKey),
      };
    }

    // Mode 1b: Free-Text Active Recall (unlocks 4-option fallback grid after 2 misses)
    if (mode?.kind === "free_text") {
      const wrap = el("div", "iw-ws-freetext-wrap");
      const row = el("div", "iw-ws-input-row");
      const input = el("input", "iw-math-input iw-freetext-input") as HTMLInputElement;
      input.type = "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.placeholder = mode.placeholder || "Type your answer...";
      input.maxLength = 220;
      input.setAttribute("data-ws-input", "true");

      const goBtn = el("button", "iw-btn iw-btn-emerald iw-ws-check-btn", "Check!");
      goBtn.type = "button";
      goBtn.setAttribute("data-ws-submit", "true");
      row.append(input, goBtn);

      const fallbackWrap = el("div", "iw-ws-fallback-choices iw-hidden");
      const fallbackBtns: HTMLButtonElement[] = [];
      let fallbackShown = false;
      let localMisses = 0;

      const revealFallback = () => {
        if (fallbackShown || !mode.fallbackOptions.length) return;
        fallbackShown = true;
        fallbackWrap.classList.remove("iw-hidden");
        fallbackWrap.innerHTML = "";
        fallbackWrap.appendChild(
          el("div", "iw-freetext-scaffold-label", "Pick from 4 choices:"),
        );
        const grid = el("div", "iw-choice-grid iw-ws-choice-grid");
        mode.fallbackOptions.forEach((opt, idx) => {
          const btn = el("button", "iw-choice-btn") as HTMLButtonElement;
          btn.type = "button";
          btn.setAttribute("data-ws-choice", String(idx + 1));
          const idxBadge = el("span", "iw-choice-idx", String(idx + 1));
          const tw = el("span", "iw-choice-text");
          tw.appendChild(el("span", "iw-choice-label", opt.label));
          if (opt.sublabel) {
            tw.appendChild(el("span", "iw-choice-sub", opt.sublabel));
          }
          btn.append(idxBadge, tw);
          btn.onclick = () => {
            if (isStale() || btn.disabled) return;
            const ok = checkFreeTextLocal(mode, opt.value, true);
            if (ok) btn.classList.add("is-correct");
            onSubmit(
              opt.value,
              () => {
                btn.classList.add("is-wrong");
                shakeEl(btn);
                window.setTimeout(() => btn.classList.remove("is-wrong"), 500);
              },
              true,
            );
          };
          fallbackBtns.push(btn);
          grid.appendChild(btn);
        });
        fallbackWrap.appendChild(grid);
      };

      const submitText = () => {
        if (isStale() || goBtn.disabled) return;
        const raw = input.value.trim();
        if (!raw) {
          input.focus();
          return;
        }
        onSubmit(
          raw,
          () => {
            localMisses += 1;
            shakeEl(input);
            if (localMisses >= 2) {
              revealFallback();
            } else {
              input.select();
              input.focus();
            }
          },
          false,
        );
      };

      goBtn.onclick = submitText;
      input.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          submitText();
        }
      };

      const onChoiceKey = (e: KeyboardEvent) => {
        if (!fallbackShown || isStale() || e.metaKey || e.ctrlKey || e.altKey) return;
        if (document.activeElement === input) return;
        const n = Number(e.key);
        if (Number.isInteger(n) && n >= 1 && n <= fallbackBtns.length) {
          e.preventDefault();
          e.stopPropagation();
          fallbackBtns[n - 1].click();
        }
      };
      window.addEventListener("keydown", onChoiceKey);

      wrap.append(row, fallbackWrap);
      container.appendChild(wrap);
      window.setTimeout(() => {
        if (!isStale()) input.focus({ preventScroll: true });
      }, 30);

      return {
        disable: () => {
          input.disabled = true;
          goBtn.disabled = true;
          fallbackBtns.forEach((b) => (b.disabled = true));
        },
        setBusy: (busy: boolean) => {
          if (isStale()) return;
          input.disabled = busy;
          goBtn.disabled = busy;
          fallbackBtns.forEach((b) => (b.disabled = busy));
        },
        focus: () => input.focus({ preventScroll: true }),
        cleanupKeys: () => window.removeEventListener("keydown", onChoiceKey),
      };
    }

    // Mode 2: Stacked Fraction
    if (mode?.kind === "fraction") {
      const row = el("div", "iw-ws-input-row");
      const fracBox = el("div", "iw-fraction-input");
      const numInput = el("input", "iw-fraction-box") as HTMLInputElement;
      numInput.type = "text";
      numInput.inputMode = "numeric";
      numInput.autocomplete = "off";
      numInput.placeholder = "?";
      numInput.maxLength = 3;
      numInput.setAttribute("aria-label", "Numerator");
      const bar = el("div", "iw-fraction-bar");
      const denInput = el("input", "iw-fraction-box") as HTMLInputElement;
      denInput.type = "text";
      denInput.inputMode = "numeric";
      denInput.autocomplete = "off";
      denInput.placeholder = "?";
      denInput.maxLength = 3;
      denInput.setAttribute("aria-label", "Denominator");
      fracBox.append(numInput, bar, denInput);

      const goBtn = el("button", "iw-btn iw-btn-emerald iw-ws-check-btn", "Check!");
      goBtn.type = "button";
      row.append(fracBox, goBtn);
      container.appendChild(row);

      let activeField: HTMLInputElement = numInput;
      numInput.onfocus = () => (activeField = numInput);
      denInput.onfocus = () => (activeField = denInput);

      const submitFrac = () => {
        if (isStale() || goBtn.disabled) return;
        const nRaw = numInput.value.trim();
        const dRaw = denInput.value.trim();
        if (!nRaw || !/^-?\d+$/.test(nRaw)) {
          numInput.focus();
          return;
        }
        if (!dRaw || !/^\d+$/.test(dRaw) || Number(dRaw) <= 0) {
          denInput.focus();
          return;
        }
        onSubmit(`${nRaw}/${dRaw}`, () => {
          shakeEl(fracBox);
          numInput.value = "";
          denInput.value = "";
          activeField = numInput;
          numInput.focus();
        });
      };
      goBtn.onclick = submitFrac;
      const allowNeg = mode.numerator < 0;
      const onFieldKey = (field: "num" | "den", e: KeyboardEvent) => {
        e.stopPropagation();
        if (e.key === "/" || (field === "num" && e.key === "ArrowDown")) {
          e.preventDefault();
          denInput.focus();
          return;
        }
        if (field === "den" && e.key === "ArrowUp") {
          e.preventDefault();
          numInput.focus();
          return;
        }
        if (e.key === "Enter") {
          e.preventDefault();
          if (field === "num" && !denInput.value.trim()) denInput.focus();
          else submitFrac();
          return;
        }
        if (
          e.key.length === 1 &&
          !/\d/.test(e.key) &&
          !(field === "num" && allowNeg && e.key === "-")
        ) {
          e.preventDefault();
        }
      };
      numInput.onkeydown = (e) => onFieldKey("num", e);
      denInput.onkeydown = (e) => onFieldKey("den", e);

      window.setTimeout(() => {
        if (!isStale()) numInput.focus({ preventScroll: true });
      }, 30);

      return {
        disable: () => {
          numInput.disabled = true;
          denInput.disabled = true;
          goBtn.disabled = true;
        },
        focus: () => activeField.focus({ preventScroll: true }),
        cleanupKeys: () => {},
      };
    }

    // Mode 3: Time
    if (mode?.kind === "time") {
      const row = el("div", "iw-ws-input-row");
      const timeBox = el("div", "iw-time-input");
      const hourInput = el("input", "iw-time-box") as HTMLInputElement;
      hourInput.type = "text";
      hourInput.inputMode = "numeric";
      hourInput.autocomplete = "off";
      hourInput.placeholder = "H";
      hourInput.maxLength = 2;
      hourInput.setAttribute("aria-label", "Hour");
      const colon = el("span", "iw-time-colon", ":");
      const minInput = el("input", "iw-time-box") as HTMLInputElement;
      minInput.type = "text";
      minInput.inputMode = "numeric";
      minInput.autocomplete = "off";
      minInput.placeholder = "MM";
      minInput.maxLength = 2;
      minInput.setAttribute("aria-label", "Minute");
      timeBox.append(hourInput, colon, minInput);

      const goBtn = el("button", "iw-btn iw-btn-emerald iw-ws-check-btn", "Check!");
      goBtn.type = "button";
      row.append(timeBox, goBtn);
      container.appendChild(row);

      let activeField: HTMLInputElement = hourInput;
      hourInput.onfocus = () => (activeField = hourInput);
      minInput.onfocus = () => (activeField = minInput);

      const submitTime = () => {
        if (isStale() || goBtn.disabled) return;
        const hRaw = hourInput.value.trim();
        const mRaw = minInput.value.trim();
        if (!hRaw || !/^\d{1,2}$/.test(hRaw)) {
          hourInput.focus();
          return;
        }
        if (!mRaw || !/^\d{1,2}$/.test(mRaw)) {
          minInput.focus();
          return;
        }
        onSubmit(`${hRaw}:${mRaw.padStart(2, "0")}`, () => {
          shakeEl(timeBox);
          hourInput.value = "";
          minInput.value = "";
          activeField = hourInput;
          hourInput.focus();
        });
      };
      goBtn.onclick = submitTime;
      hourInput.oninput = () => {
        hourInput.value = hourInput.value.replace(/\D/g, "").slice(0, 2);
        if (hourInput.value.length === 2) minInput.focus();
      };
      minInput.oninput = () => {
        minInput.value = minInput.value.replace(/\D/g, "").slice(0, 2);
      };
      hourInput.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === ":" || e.key === "ArrowRight") {
          e.preventDefault();
          minInput.focus();
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (!minInput.value.trim()) minInput.focus();
          else submitTime();
        }
      };
      minInput.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          submitTime();
        }
      };

      window.setTimeout(() => {
        if (!isStale()) hourInput.focus({ preventScroll: true });
      }, 30);

      return {
        disable: () => {
          hourInput.disabled = true;
          minInput.disabled = true;
          goBtn.disabled = true;
        },
        focus: () => activeField.focus({ preventScroll: true }),
        cleanupKeys: () => {},
      };
    }

    // Mode 4: Numeric (Default, compact inline input + Check! + compact 0-9 keypad)
    const numCfg = mode?.kind === "numeric" ? mode : undefined;
    const maxLen = numCfg?.maxLength ?? 8;
    const allowNegative =
      Boolean(numCfg?.allowNegative) || answerSpec.answer < 0;
    const allowDecimal =
      Boolean(numCfg?.allowDecimal) || !Number.isInteger(answerSpec.answer);

    const wrap = el("div", "iw-ws-numeric-wrap");
    const row = el("div", "iw-ws-input-row");
    const input = el("input", "iw-math-answer iw-ws-answer-input") as HTMLInputElement;
    input.type = "text";
    input.inputMode = allowDecimal ? "decimal" : "numeric";
    input.autocomplete = "off";
    input.placeholder = "?";
    input.maxLength = maxLen;
    input.setAttribute("data-ws-input", "true");

    const goBtn = el("button", "iw-btn iw-btn-emerald iw-ws-check-btn", "Check!");
    goBtn.type = "button";
    goBtn.setAttribute("data-ws-submit", "true");
    row.append(input, goBtn);

    const submitNum = () => {
      if (isStale() || goBtn.disabled) return;
      const raw = input.value.trim();
      if (!raw) {
        input.focus();
        return;
      }
      onSubmit(raw, () => {
        shakeEl(input);
        input.select();
        input.focus();
      });
    };

    goBtn.onclick = submitNum;
    input.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        submitNum();
        return;
      }
      if (
        e.key.length === 1 &&
        !/\d/.test(e.key) &&
        !(allowNegative && (e.key === "-" || e.key === "−")) &&
        !(allowDecimal && e.key === ".")
      ) {
        e.preventDefault();
      }
    };

    const keypad = el("div", "iw-ws-numpad");
    const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
    for (const d of digits) {
      const kb = el("button", "iw-ws-num-key", d) as HTMLButtonElement;
      kb.type = "button";
      kb.onclick = () => {
        if (input.disabled) return;
        if (input.value.length < maxLen) input.value += d;
        input.focus();
      };
      keypad.appendChild(kb);
    }
    if (allowDecimal) {
      const dot = el("button", "iw-ws-num-key is-op", ".") as HTMLButtonElement;
      dot.type = "button";
      dot.onclick = () => {
        if (input.disabled) return;
        if (!input.value.includes(".") && input.value.length < maxLen) {
          input.value += ".";
        }
        input.focus();
      };
      keypad.appendChild(dot);
    }
    if (allowNegative) {
      const neg = el("button", "iw-ws-num-key is-op", "−") as HTMLButtonElement;
      neg.type = "button";
      neg.onclick = () => {
        if (input.disabled) return;
        if (input.value.startsWith("−") || input.value.startsWith("-")) {
          input.value = input.value.slice(1);
        } else if (input.value.length < maxLen) {
          input.value = `−${input.value}`;
        }
        input.focus();
      };
      keypad.appendChild(neg);
    }
    const backBtn = el("button", "iw-ws-num-key is-back", "⌫") as HTMLButtonElement;
    backBtn.type = "button";
    backBtn.title = "Backspace";
    backBtn.onclick = () => {
      if (input.disabled) return;
      input.value = input.value.slice(0, -1);
      input.focus();
    };
    keypad.appendChild(backBtn);

    wrap.append(row, keypad);
    container.appendChild(wrap);

    window.setTimeout(() => {
      if (!isStale()) input.focus({ preventScroll: true });
    }, 30);

    return {
      disable: () => {
        input.disabled = true;
        goBtn.disabled = true;
        keypad
          .querySelectorAll<HTMLButtonElement>("button")
          .forEach((b) => (b.disabled = true));
      },
      focus: () => input.focus({ preventScroll: true }),
      cleanupKeys: () => {},
    };
  }

  runWorkshopLesson(
    opts: WorkshopLessonRunOpts,
  ): Promise<"completed" | "exited" | "needs_reteach"> {
    const seq = ++this.workshopRunSeq;
    const isStale = () => seq !== this.workshopRunSeq;

    if (this.workshopKeyCleanup) {
      this.workshopKeyCleanup();
      this.workshopKeyCleanup = null;
    }

    this.setModeVisibility("workshop");
    this.workshopLayer.innerHTML = "";
    this.workshopLayer.classList.remove("iw-hidden");

    return new Promise<"completed" | "exited" | "needs_reteach">((resolve) => {
      let finished = false;
      const finish = (result: "completed" | "exited" | "needs_reteach") => {
        if (finished) return;
        finished = true;
        this.workshopAbort = null;
        if (this.workshopKeyCleanup) {
          this.workshopKeyCleanup();
          this.workshopKeyCleanup = null;
        }
        if (result === "exited") {
          opts.onStopSpeech();
        }
        resolve(result);
      };

      this.workshopAbort = () => finish("exited");

      const isConceptMode = Boolean(
        opts.curriculumId && opts.curriculumId !== MATH_CURRICULUM_ID,
      );
      const shouldAutoSpeak = () =>
        !isConceptMode || getVoicePrefs(opts.curriculumId).mode === "auto";
      const autoSpeak = (text: string): Promise<void> => {
        if (!shouldAutoSpeak()) return Promise.resolve();
        return Promise.resolve(opts.onSpeak(text)).catch(() => {});
      };

      // ---- Top Bar: Topic badge + Strategy pill + 3-stage Stepper + Voice Pill + Leave button ----
      const topbar = el("div", "iw-ws-topbar iw-interactive");
      const topLeft = el("div", "iw-ws-top-left");
      topLeft.append(
        el("span", "iw-ws-pill is-topic", opts.lesson.topicLabel),
        el("span", "iw-ws-pill is-strategy", opts.lesson.strategyName),
      );
      if (opts.round > 1) {
        topLeft.appendChild(
          el("span", "iw-ws-pill is-round", `Round ${opts.round}`),
        );
      }

      const stepper = el("div", "iw-ws-stepper");
      const stepLabels: Array<["ido" | "wedo" | "youdo", string]> = [
        ["ido", "1. See the Trick"],
        ["wedo", "2. Build Together"],
        ["youdo", "3. Your Turn"],
      ];
      const stepNodes = new Map<"ido" | "wedo" | "youdo", HTMLDivElement>();
      stepLabels.forEach(([key, label]) => {
        const node = el("div", "iw-ws-step-pill", label);
        stepNodes.set(key, node);
        stepper.appendChild(node);
      });

      const setPhase = (active: "ido" | "wedo" | "youdo") => {
        const order: Array<"ido" | "wedo" | "youdo"> = ["ido", "wedo", "youdo"];
        const activeIdx = order.indexOf(active);
        order.forEach((k, idx) => {
          const node = stepNodes.get(k);
          if (!node) return;
          node.classList.toggle("is-active", idx === activeIdx);
          node.classList.toggle("is-done", idx < activeIdx);
        });
      };

      const topRight = el("div", "iw-ws-top-right");
      if (isConceptMode) {
        topRight.appendChild(
          createVoiceControlPill(opts.curriculumId, {
            compact: false,
            onChange: (prefs) => {
              if (prefs.mode !== "auto") opts.onStopSpeech();
            },
          }),
        );
      }

      const leaveBtn = el("button", "iw-ws-leave-btn", "Leave Workshop");
      leaveBtn.type = "button";
      leaveBtn.setAttribute("data-ws-leave", "true");
      leaveBtn.onclick = () => {
        opts.onUiPop?.();
        finish("exited");
      };
      topRight.appendChild(leaveBtn);

      topbar.append(topLeft, stepper, topRight);

      // ---- Floating Chalkboard / Scene Callout Pill + Large Stage Visual Easel ----
      const calloutChip = el("div", "iw-ws-scene-callout iw-hidden");
      const setCallout = (text?: string) => {
        if (text && text.trim()) {
          calloutChip.textContent = text.trim();
          calloutChip.classList.remove("iw-hidden");
        } else {
          calloutChip.textContent = "";
          calloutChip.classList.add("iw-hidden");
        }
      };

      const stageVisualWrap = el("div", "iw-ws-stage-visual iw-hidden");
      const setStageVisual = (visual?: ProblemVisual) => {
        opts.onVisual?.(visual);
        stageVisualWrap.innerHTML = "";
        // Clock faces are rendered directly as a giant 3D standing clock on the Workshop rug!
        if (!visual || visual.kind === "clock_face") {
          stageVisualWrap.classList.add("iw-hidden");
          return;
        }
        const rendered = renderProblemVisual(visual);
        if (!rendered) {
          stageVisualWrap.classList.add("iw-hidden");
          return;
        }
        const hasDiagram =
          visual.kind === "concept_card" &&
          (Boolean(visual.imageUrl) || visual.diagramStatus === "generating");
        const easel = el(
          "div",
          hasDiagram ? "iw-ws-stage-easel is-diagram-easel" : "iw-ws-stage-easel",
        );
        easel.appendChild(rendered);
        stageVisualWrap.appendChild(easel);
        stageVisualWrap.classList.remove("iw-hidden");
      };

      // ---- Bottom Docked Field Atlas Dialogue Box (exact Wildreach dialogue frame!) ----
      const atlasStage = el(
        "div",
        "iw-atlas-stage is-left is-teal has-portrait is-workshop-atlas",
      );
      const atlasFrame = el("div", "iw-atlas-frame");
      const banner = el("div", "iw-atlas-banner iw-ws-atlas-banner");
      banner.setAttribute("data-dialogue-box", "true");

      const paper = el("div", "iw-atlas-paper");
      paper.setAttribute("aria-hidden", "true");
      paper.innerHTML = `
        <div class="iw-atlas-surface">
          <svg class="iw-atlas-chart"><use href="#iw-atlas-rose"/></svg>
          <svg class="iw-atlas-grain"><rect width="100%" height="100%" filter="url(#iw-atlas-tooth)"/></svg>
        </div>
        <svg class="iw-atlas-pin is-upper"><use href="#iw-atlas-mount"/></svg>
        <svg class="iw-atlas-pin is-lower"><use href="#iw-atlas-mount"/></svg>
      `;
      banner.appendChild(paper);

      const speakerBadge = el("div", "iw-atlas-speaker");
      speakerBadge.innerHTML = `<svg class="iw-atlas-compass" aria-hidden="true"><use href="#iw-atlas-coin"/></svg>`;
      speakerBadge.appendChild(el("span", "iw-atlas-speaker-name", "Professor Ares"));
      const roleSpan = el("span", "iw-atlas-role", "Field Workshop");
      speakerBadge.appendChild(roleSpan);
      banner.appendChild(speakerBadge);

      const replayBtn = el("button", "iw-ws-audio-btn is-atlas-audio") as HTMLButtonElement;
      replayBtn.type = "button";
      replayBtn.innerHTML = `${UI_ICONS.speaker(14)}<span>Listen</span>`;
      let currentSpokenLine = "";
      replayBtn.onclick = (e) => {
        e.stopPropagation();
        if (currentSpokenLine) opts.onSpeak(currentSpokenLine);
      };
      banner.appendChild(replayBtn);

      const copyHost = el("div", "iw-atlas-copy iw-ws-atlas-copy");
      banner.appendChild(copyHost);

      const portrait = document.createElement("img");
      portrait.className = "iw-atlas-portrait is-flipped";
      portrait.src = npcBustUrl("prof_ares");
      portrait.alt = "Professor Ares";
      portrait.onerror = () => {
        if (portrait.dataset.fallbackTried) return;
        portrait.dataset.fallbackTried = "1";
        portrait.src = npcPortraitUrl("prof_ares");
      };

      atlasFrame.append(banner, portrait);
      atlasStage.appendChild(atlasFrame);

      this.workshopLayer.append(topbar, calloutChip, stageVisualWrap, atlasStage);

      const applyCue = (cue: WorkshopSceneCue) => {
        setCallout(cue.callout);
        void opts.onSceneCue(cue);
      };

      const clearStepKeys = () => {
        if (this.workshopKeyCleanup) {
          this.workshopKeyCleanup();
          this.workshopKeyCleanup = null;
        }
      };

      let activeAdvanceBtn: HTMLButtonElement | null = null;
      let activePrevBtn: HTMLButtonElement | null = null;
      const setBannerMeta = (roleText: string, spokenToReplay: string, interactive: boolean) => {
        roleSpan.textContent = roleText;
        currentSpokenLine = spokenToReplay;
        banner.classList.toggle("is-ws-interactive", interactive);
        if (activeAdvanceBtn) {
          activeAdvanceBtn.remove();
          activeAdvanceBtn = null;
        }
        if (activePrevBtn) {
          activePrevBtn.remove();
          activePrevBtn = null;
        }
        copyHost.innerHTML = "";
      };

      const renderDialogueBeat = (cfg: {
        roleText: string;
        spoken: string;
        introNote?: string;
        equation?: string;
        visual?: Problem["visual"];
        nextLabel?: string;
        canGoPrev?: boolean;
      }) =>
        new Promise<"next" | "prev">((nextBeat) => {
          clearStepKeys();
          setBannerMeta(cfg.roleText, cfg.spoken, false);
          setStageVisual(cfg.visual);
          void autoSpeak(cfg.spoken);

          const body = el("div", "iw-ws-atlas-narrative");
          const textCol = el("div", "iw-ws-text-col");
          if (cfg.introNote && cfg.introNote.trim()) {
            textCol.appendChild(
              el("div", "iw-ws-welcome-note", cfg.introNote.trim()),
            );
          }
          if (cfg.equation && cfg.equation.trim()) {
            const eqRow = el("div", "iw-ws-title-row");
            eqRow.appendChild(el("span", "iw-ws-equation-pill", cfg.equation.trim()));
            textCol.appendChild(eqRow);
          }
          const lineEl = el("p", "iw-atlas-line", cfg.spoken);
          textCol.appendChild(lineEl);
          body.appendChild(textCol);
          copyHost.appendChild(body);

          let advanced = false;
          const finishBeat = (dir: "next" | "prev") => {
            if (advanced || isStale() || finished) return;
            advanced = true;
            clearStepKeys();
            opts.onUiPop?.();
            nextBeat(dir);
          };

          if (cfg.canGoPrev) {
            const prevBtn = el("button", "iw-ws-prev-btn", "Prev");
            prevBtn.type = "button";
            prevBtn.setAttribute("data-ws-prev", "true");
            prevBtn.setAttribute("aria-label", "Previous step");
            prevBtn.onclick = () => finishBeat("prev");
            banner.appendChild(prevBtn);
            activePrevBtn = prevBtn;
          }

          const advanceBtn = document.createElement("button");
          advanceBtn.type = "button";
          advanceBtn.className = "iw-atlas-advance iw-ws-atlas-advance";
          advanceBtn.setAttribute("data-ws-next", "true");
          advanceBtn.setAttribute("aria-label", cfg.nextLabel || "Next");
          const chevronWrap = el("span", "iw-atlas-chevron");
          chevronWrap.setAttribute("aria-hidden", "true");
          chevronWrap.innerHTML = `
            <svg viewBox="0 0 32 24"><path d="M4 6 16 17 28 6" stroke="currentColor" stroke-width="4.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
          `;
          advanceBtn.appendChild(chevronWrap);
          advanceBtn.onclick = () => finishBeat("next");
          banner.appendChild(advanceBtn);
          activeAdvanceBtn = advanceBtn;

          const onKey = (e: KeyboardEvent) => {
            if (isStale() || finished) return;
            if (document.querySelector(".iw-diagram-lightbox, .iw-plate-lightbox")) return;
            if (cfg.canGoPrev && e.key === "ArrowLeft") {
              e.preventDefault();
              finishBeat("prev");
              return;
            }
            if (e.key === "Enter" || e.key === " ") {
              const activeTag = document.activeElement?.tagName;
              if (activeTag === "BUTTON" && document.activeElement !== advanceBtn) {
                return;
              }
              e.preventDefault();
              finishBeat("next");
            }
          };
          window.addEventListener("keydown", onKey);
          this.workshopKeyCleanup = () => {
            window.removeEventListener("keydown", onKey);
          };
        });

      const evaluateWorkshopAnswer = async (args: {
        answerSpec: Pick<Problem, "answer" | "answerText" | "input">;
        problemId: string;
        prompt: string;
        raw: string;
        viaFallbackChoice?: boolean;
        attemptNumber: number;
      }): Promise<{ correct: boolean; feedback?: string }> => {
        const mode = args.answerSpec.input;
        if (mode?.kind === "free_text") {
          if (checkFreeTextLocal(mode, args.raw, Boolean(args.viaFallbackChoice))) {
            return { correct: true };
          }
          if (args.viaFallbackChoice || !opts.onGradeFreeText) {
            return { correct: false };
          }
          try {
            const grade = await opts.onGradeFreeText({
              problemId: args.problemId,
              topicId: opts.lesson.topicId,
              prompt: args.prompt,
              userAnswer: args.raw,
              expectedAnswer: mode.expectedAnswer,
              acceptedAnswers: mode.acceptedAnswers ?? [],
              rubric: mode.rubric,
              attemptNumber: args.attemptNumber,
            });
            return { correct: grade.correct, feedback: grade.feedback };
          } catch {
            return {
              correct: false,
              feedback: "Could not verify online. Refine your key term or try again.",
            };
          }
        }
        return { correct: checkProblemAnswer(args.answerSpec, args.raw) };
      };

      // ---- Async Lesson State Machine: Welcome -> I Do -> We Do -> You Do ----
      const runSequence = async () => {
        setPhase("ido");
        const iDoBeats = opts.lesson.iDo;
        if (iDoBeats[0]) {
          applyCue(iDoBeats[0].scene);
        }
        opts.onChalkboard?.(
          opts.lesson.topicLabel,
          opts.lesson.strategyName,
          "Field Workshop",
        );

        // Fold welcome cleanly into Beat 1 when concept mode (or whenever Beat 1 has a visual)
        // so iDo[0].visual is never duplicated across two consecutive beats!
        const welcomeText = opts.lesson.welcomeLine?.trim() || "";
        const foldWelcomeIntoFirstBeat =
          Boolean(welcomeText) &&
          (isConceptMode || Boolean(iDoBeats[0]?.visual));
        if (welcomeText && !foldWelcomeIntoFirstBeat) {
          await renderDialogueBeat({
            roleText: "Field Workshop",
            spoken: welcomeText,
            visual: undefined,
            nextLabel: "Continue",
          });
          if (isStale() || finished) return;
        }

        // 1. I DO ("See the Trick") with Prev navigation for idx > 0
        let i = 0;
        while (i < iDoBeats.length) {
          if (isStale() || finished) return;
          const beat = iDoBeats[i];
          applyCue(beat.scene);
          opts.onChalkboard?.(
            opts.lesson.topicLabel,
            beat.equation || beat.scene.callout || beat.title,
            isConceptMode ? `See the Trick ${i + 1}/${iDoBeats.length}` : opts.lesson.strategyName,
          );
          const dir = await renderDialogueBeat({
            roleText: `See the Trick ${i + 1}/${iDoBeats.length}`,
            spoken: beat.spoken,
            introNote: i === 0 && foldWelcomeIntoFirstBeat ? welcomeText : undefined,
            equation: beat.equation,
            visual: beat.visual,
            nextLabel: i === iDoBeats.length - 1 ? "Build Together!" : "Next",
            canGoPrev: i > 0,
          });
          if (dir === "prev") {
            i = Math.max(0, i - 1);
          } else {
            i += 1;
          }
        }

        // 2. WE DO ("Build Together")
        // If a problem required revealing an answer (Miss 3+), add 1 extra guided We Do.
        // If a 2nd We Do also needs a reveal, pause cleanly to offer a fresh full reteach
        // from I Do OR an escape hatch back to Beacon Town so nobody gets stuck!
        setPhase("wedo");
        const weDoList: WorkshopWeDoProblem[] = [...opts.lesson.weDo];
        let revealedWeDoCount = 0;
        for (let pIdx = 0; pIdx < weDoList.length; pIdx++) {
          const item = weDoList[pIdx];
          let problemNeededReveal = false;
          for (let sIdx = 0; sIdx < item.steps.length; sIdx++) {
            if (isStale() || finished) return;
            const step = item.steps[sIdx];
            applyCue(step.scene);
            opts.onChalkboard?.(
              opts.lesson.topicLabel,
              isConceptMode ? `Build Together (${sIdx + 1}/${item.steps.length})` : item.problemPrompt,
              step.scene.callout || opts.lesson.strategyName,
            );
            const introSpeak =
              sIdx === 0 && item.intro ? `${item.intro} ${step.spoken}` : step.spoken;
            void autoSpeak(introSpeak);

            await new Promise<void>((nextStep) => {
              clearStepKeys();
              setBannerMeta(
                `Step ${sIdx + 1} of ${item.steps.length}`,
                introSpeak,
                true,
              );
              setStageVisual(step.visual);

              // Micro-step progress dots + target problem badge
              const dotsRow = el("div", "iw-ws-micro-dots");
              dotsRow.appendChild(el("span", "iw-ws-problem-badge", item.problemPrompt));
              for (let d = 0; d < item.steps.length; d++) {
                const dot = el(
                  "span",
                  `iw-ws-micro-dot${d < sIdx ? " is-done" : d === sIdx ? " is-active" : ""}`,
                );
                dotsRow.appendChild(dot);
              }
              if (sIdx === 0 && item.intro) {
                dotsRow.appendChild(
                  el("span", "iw-ws-micro-intro", item.intro),
                );
              }
              copyHost.appendChild(dotsRow);

              const body = el("div", "iw-ws-body is-interactive-body");
              const leftCol = el("div", "iw-ws-text-col");
              leftCol.appendChild(el("p", "iw-atlas-line iw-ws-atlas-prompt", step.prompt));
              if (
                step.spoken &&
                step.spoken.trim().toLowerCase() !==
                  step.prompt.trim().toLowerCase()
              ) {
                leftCol.appendChild(el("p", "iw-ws-spoken is-sub", step.spoken));
              }

              const feedbackEl = el("div", "iw-ws-feedback iw-hidden");
              leftCol.appendChild(feedbackEl);

              const inputCol = el("div", "iw-ws-input-col");
              body.append(leftCol, inputCol);
              copyHost.appendChild(body);

              let solved = false;
              let checking = false;
              let advanced = false;
              let misses = 0;
              let coachSeq = 0;
              let lastHintText = "";
              let autoTimer: number | null = null;
              const proceed = () => {
                if (advanced) return;
                advanced = true;
                if (autoTimer !== null) {
                  window.clearTimeout(autoTimer);
                  autoTimer = null;
                }
                clearStepKeys();
                nextStep();
              };

              const ctrl = this.mountWorkshopAnswerControl({
                container: inputCol,
                answerSpec: step,
                isStale: () => isStale() || finished || solved,
                onSubmit: (raw, shakeOnWrong, viaFallbackChoice) => {
                  if (solved || checking || isStale() || finished) return;
                  void (async () => {
                    const needsAsyncGrade =
                      step.input?.kind === "free_text" &&
                      !viaFallbackChoice &&
                      !checkFreeTextLocal(step.input, raw, false) &&
                      Boolean(opts.onGradeFreeText);
                    if (needsAsyncGrade) {
                      checking = true;
                      ctrl.setBusy?.(true);
                      feedbackEl.className = "iw-ws-feedback is-hint is-checking";
                      feedbackEl.textContent = "Checking...";
                    }

                    const evalRes = await evaluateWorkshopAnswer({
                      answerSpec: step,
                      problemId: `${opts.lesson.lessonId}_wedo_${pIdx}_${sIdx}`,
                      prompt: step.prompt || item.problemPrompt,
                      raw,
                      viaFallbackChoice,
                      attemptNumber: misses + 1,
                    });

                    if (solved || isStale() || finished) return;
                    if (needsAsyncGrade) {
                      checking = false;
                      ctrl.setBusy?.(false);
                    }

                    if (evalRes.correct) {
                      solved = true;
                      coachSeq += 1;
                      ctrl.disable();
                      ctrl.cleanupKeys();
                      opts.onCorrectSfx();
                      opts.onCheer();
                      if (step.afterScene) {
                        applyCue(step.afterScene);
                        opts.onChalkboard?.(
                          opts.lesson.topicLabel,
                          step.afterScene.callout || item.problemPrompt,
                          step.praise || opts.lesson.strategyName,
                        );
                      }
                      const praiseText =
                        evalRes.feedback || step.praise || "Great job!";
                      feedbackEl.className = "iw-ws-feedback is-right";
                      feedbackEl.textContent = praiseText;
                      currentSpokenLine = praiseText;

                      const contBtn = el(
                        "button",
                        "iw-btn iw-btn-emerald iw-ws-next-btn",
                        "Next",
                      );
                      contBtn.type = "button";
                      contBtn.onclick = proceed;
                      inputCol.innerHTML = "";
                      inputCol.appendChild(contBtn);

                      const onNextKey = (e: KeyboardEvent) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          proceed();
                        }
                      };
                      window.addEventListener("keydown", onNextKey);
                      this.workshopKeyCleanup = () => {
                        window.removeEventListener("keydown", onNextKey);
                        if (autoTimer !== null) {
                          window.clearTimeout(autoTimer);
                          autoTimer = null;
                        }
                      };

                      if (shouldAutoSpeak()) {
                        // Wait until Professor Ares finishes speaking her praise (+ calm 450ms beat)
                        const minRead = new Promise<void>((r) => window.setTimeout(r, 1500));
                        void Promise.all([
                          autoSpeak(praiseText),
                          minRead,
                        ]).then(() => {
                          if (advanced || isStale() || finished) return;
                          autoTimer = window.setTimeout(() => {
                            if (!advanced && !isStale() && !finished) proceed();
                          }, 450);
                        });
                      } else {
                        autoTimer = window.setTimeout(() => {
                          if (!advanced && !isStale() && !finished) proceed();
                        }, 1150);
                      }
                      return;
                    }

                    misses += 1;
                    opts.onWrongSfx();
                    shakeOnWrong();

                    if (step.input?.kind === "free_text" && evalRes.feedback) {
                      lastHintText = evalRes.feedback;
                      if (misses >= 3) {
                        problemNeededReveal = true;
                        const revealLine = `${evalRes.feedback} Key answer: ${step.input.expectedAnswer}.`;
                        feedbackEl.className = "iw-ws-feedback is-right";
                        feedbackEl.textContent = revealLine;
                        currentSpokenLine = revealLine;
                        void autoSpeak(revealLine);
                      } else {
                        feedbackEl.className = "iw-ws-feedback is-hint";
                        feedbackEl.textContent = evalRes.feedback;
                        currentSpokenLine = evalRes.feedback;
                        void autoSpeak(evalRes.feedback);
                      }
                      return;
                    }

                    const firstHint =
                      step.hint ||
                      "Almost! Take another look at the Wildlings on the rug and try again.";

                    if (misses === 1 || !opts.onStepMiss) {
                      lastHintText = firstHint;
                      feedbackEl.className = "iw-ws-feedback is-hint";
                      feedbackEl.textContent = firstHint;
                      currentSpokenLine = firstHint;
                      void autoSpeak(firstHint);
                    } else {
                      const myCoachSeq = ++coachSeq;
                      feedbackEl.className = "iw-ws-feedback is-hint";
                      feedbackEl.textContent = "Let's check that one together...";
                      void opts
                        .onStepMiss({
                          topicId: opts.lesson.topicId,
                          problemPrompt: item.problemPrompt,
                          stepPrompt: step.prompt,
                          answer: step.answer,
                          answerText: step.answerText,
                          input: step.input,
                          wrongGuess: raw,
                          missCount: misses,
                          previousHint: lastHintText || firstHint,
                          scene: step.scene,
                          visual: step.visual,
                        })
                        .then((res) => {
                          if (solved || isStale() || finished || myCoachSeq !== coachSeq) return;
                          if (res.revealed) problemNeededReveal = true;
                          lastHintText = res.text;
                          feedbackEl.className = res.revealed
                            ? "iw-ws-feedback is-right"
                            : "iw-ws-feedback is-hint";
                          feedbackEl.textContent = res.text;
                          currentSpokenLine = res.text;
                          void autoSpeak(res.text);
                        });
                    }
                  })();
                },
              });

              this.workshopKeyCleanup = () => {
                ctrl.cleanupKeys();
                if (autoTimer !== null) {
                  window.clearTimeout(autoTimer);
                  autoTimer = null;
                }
              };
            });
          }

          if (isStale() || finished) return;
          if (problemNeededReveal) {
            revealedWeDoCount += 1;
            if (revealedWeDoCount >= 2) {
              // Two We Do problems needed answer reveals -> offer fresh I Do reteach or break!
              atlasStage.classList.add("iw-hidden");
              setStageVisual(undefined);
              setCallout("");
              finish("needs_reteach");
              return;
            }
            if (opts.onFetchExtraWeDo) {
              const extra = await opts
                .onFetchExtraWeDo(weDoList.map((w) => w.problemPrompt))
                .catch(() => null);
              if (isStale() || finished) return;
              if (extra) {
                weDoList.push(extra);
                await renderDialogueBeat({
                  roleText: "Bonus Practice",
                  spoken: "You're getting closer! Let's practice one more together so this trick really clicks.",
                  nextLabel: "Let's go!",
                });
                if (isStale() || finished) return;
              }
            }
          }
        }

        // 3. YOU DO ("Your Turn")
        setPhase("youdo");
        const youDoList = opts.lesson.youDo;
        const youDoResults: WorkshopYouDoResult[] = [];
        for (let yIdx = 0; yIdx < youDoList.length; yIdx++) {
          if (isStale() || finished) return;
          const item = youDoList[yIdx];
          const prob = item.problem;
          applyCue(item.scene);
          opts.onChalkboard?.(
            opts.lesson.topicLabel,
            isConceptMode ? `Your Turn (${yIdx + 1}/${youDoList.length})` : prob.prompt,
            item.scene.callout || opts.lesson.strategyName,
          );
          const speakStr =
            item.intro && yIdx === 0
              ? `${item.intro} ${prob.spoken}`
              : prob.spoken;
          void autoSpeak(speakStr);

          await new Promise<void>((nextProb) => {
            clearStepKeys();
            setBannerMeta(
              `Your Turn ${yIdx + 1} of ${youDoList.length}`,
              speakStr,
              true,
            );
            setStageVisual(prob.visual);

            const body = el("div", "iw-ws-body is-interactive-body");
            const leftCol = el("div", "iw-ws-text-col");
            if (item.intro) {
              leftCol.appendChild(el("div", "iw-ws-welcome-note", item.intro));
            }
            leftCol.appendChild(el("p", "iw-atlas-line iw-ws-atlas-prompt", prob.prompt));

            const feedbackEl = el("div", "iw-ws-feedback iw-hidden");
            leftCol.appendChild(feedbackEl);

            const inputCol = el("div", "iw-ws-input-col");
            body.append(leftCol, inputCol);
            copyHost.appendChild(body);

            const probStartedAt = performance.now();
            let solved = false;
            let checking = false;
            let advanced = false;
            let misses = 0;
            let coachSeq = 0;
            let lastHintText = "";
            let autoTimer: number | null = null;

            const proceed = () => {
              if (advanced) return;
              advanced = true;
              if (autoTimer !== null) {
                window.clearTimeout(autoTimer);
                autoTimer = null;
              }
              clearStepKeys();
              nextProb();
            };

            const ctrl = this.mountWorkshopAnswerControl({
              container: inputCol,
              answerSpec: prob,
              isStale: () => isStale() || finished || solved,
              onSubmit: (raw, shakeOnWrong, viaFallbackChoice) => {
                if (solved || checking || isStale() || finished) return;
                void (async () => {
                  const needsAsyncGrade =
                    prob.input?.kind === "free_text" &&
                    !viaFallbackChoice &&
                    !checkFreeTextLocal(prob.input, raw, false) &&
                    Boolean(opts.onGradeFreeText);
                  if (needsAsyncGrade) {
                    checking = true;
                    ctrl.setBusy?.(true);
                    feedbackEl.className = "iw-ws-feedback is-hint is-checking";
                    feedbackEl.textContent = "Checking...";
                  }

                  const evalRes = await evaluateWorkshopAnswer({
                    answerSpec: prob,
                    problemId: prob.id || `${opts.lesson.lessonId}_youdo_${yIdx}`,
                    prompt: prob.prompt,
                    raw,
                    viaFallbackChoice,
                    attemptNumber: misses + 1,
                  });

                  if (solved || isStale() || finished) return;
                  if (needsAsyncGrade) {
                    checking = false;
                    ctrl.setBusy?.(false);
                  }

                  if (evalRes.correct) {
                    solved = true;
                    coachSeq += 1;
                    ctrl.disable();
                    ctrl.cleanupKeys();
                    opts.onCorrectSfx();
                    opts.onCheer();
                    youDoResults.push({
                      correct: true,
                      unaided: misses === 0 && !viaFallbackChoice,
                      solveMs: Math.max(0, Math.round(performance.now() - probStartedAt)),
                    });
                    const answerDisp = formatCorrectAnswer(prob);
                    const praise =
                      evalRes.feedback ||
                      (yIdx === youDoList.length - 1
                        ? `Brilliant! The answer is ${answerDisp}!`
                        : `Awesome job! The answer is ${answerDisp}!`);
                    feedbackEl.className = "iw-ws-feedback is-right";
                    feedbackEl.textContent = praise;
                    currentSpokenLine = praise;

                    const contBtn = el(
                      "button",
                      "iw-btn iw-btn-emerald iw-ws-next-btn",
                      yIdx === youDoList.length - 1 ? "Finish!" : "Next",
                    );
                    contBtn.type = "button";
                    contBtn.onclick = proceed;
                    inputCol.innerHTML = "";
                    inputCol.appendChild(contBtn);

                    const onNextKey = (e: KeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        proceed();
                      }
                    };
                    window.addEventListener("keydown", onNextKey);
                    this.workshopKeyCleanup = () => {
                      window.removeEventListener("keydown", onNextKey);
                      if (autoTimer !== null) {
                        window.clearTimeout(autoTimer);
                        autoTimer = null;
                      }
                    };

                    if (shouldAutoSpeak()) {
                      const minRead = new Promise<void>((r) => window.setTimeout(r, 1450));
                      void Promise.all([
                        autoSpeak(praise),
                        minRead,
                      ]).then(() => {
                        if (advanced || isStale() || finished) return;
                        autoTimer = window.setTimeout(() => {
                          if (!advanced && !isStale() && !finished) proceed();
                        }, 450);
                      });
                    } else {
                      autoTimer = window.setTimeout(() => {
                        if (!advanced && !isStale() && !finished) proceed();
                      }, 1150);
                    }
                    return;
                  }

                  misses += 1;
                  opts.onWrongSfx();
                  shakeOnWrong();

                  if (prob.input?.kind === "free_text" && evalRes.feedback) {
                    lastHintText = evalRes.feedback;
                    feedbackEl.className = "iw-ws-feedback is-hint";
                    feedbackEl.textContent = evalRes.feedback;
                    currentSpokenLine = evalRes.feedback;
                    void autoSpeak(evalRes.feedback);
                    return;
                  }

                  const firstHint =
                    prob.hint ||
                    "Good try! Use the trick we practiced with the Wildlings and try once more.";

                  if (misses === 1 || !opts.onStepMiss) {
                    lastHintText = firstHint;
                    feedbackEl.className = "iw-ws-feedback is-hint";
                    feedbackEl.textContent = firstHint;
                    currentSpokenLine = firstHint;
                    void autoSpeak(firstHint);
                  } else {
                    const myCoachSeq = ++coachSeq;
                    feedbackEl.className = "iw-ws-feedback is-hint";
                    feedbackEl.textContent = "Let's check that one together...";
                    void opts
                      .onStepMiss({
                        topicId: opts.lesson.topicId,
                        problemPrompt: prob.prompt,
                        stepPrompt: prob.spoken || prob.prompt,
                        answer: prob.answer,
                        answerText: prob.answerText,
                        input: prob.input,
                        wrongGuess: raw,
                        missCount: misses,
                        previousHint: lastHintText || firstHint,
                        scene: item.scene,
                        visual: prob.visual,
                      })
                      .then((res) => {
                        if (solved || isStale() || finished || myCoachSeq !== coachSeq) return;
                        lastHintText = res.text;
                        feedbackEl.className = res.revealed
                          ? "iw-ws-feedback is-right"
                          : "iw-ws-feedback is-hint";
                        feedbackEl.textContent = res.text;
                        currentSpokenLine = res.text;
                        void autoSpeak(res.text);
                      });
                  }
                })();
              },
            });

            this.workshopKeyCleanup = () => {
              ctrl.cleanupKeys();
              if (autoTimer !== null) {
                window.clearTimeout(autoTimer);
                autoTimer = null;
              }
            };
          });
        }

        if (!isStale() && !finished) {
          opts.onYouDoComplete?.(youDoResults);
          // Clear bottom dialogue banner and stage visual so Professor Ares's closing dialogue shines cleanly
          atlasStage.classList.add("iw-hidden");
          setStageVisual(undefined);
          setCallout("");
          finish("completed");
        }
      };

      void runSequence();
    });
  }
}
