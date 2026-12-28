import {
  BIOMEDICAL_CURRICULUM_ID,
  BIOMEDICAL_SCIENCE_SUBGRAPHS,
  DAILY_VILLAGER_QUESTS,
  DEFAULT_ADULT_MASTERY_RULES,
  DEFAULT_MATH_MASTERY_RULES,
  MATH_CURRICULUM_ID,
  TOPICS,
  undefeatedChestGuard,
  MAX_PARTY_SIZE,
  MONSTER_SPECIES,
  PROFILE_SOFT_DELETE_RETENTION_MS,
  TONIC_IDS,
  UseTonicActionSchema,
  checkFreeTextLocal,
  resetFieldPosition,
  type CurriculumGraphDetail,
  type CurriculumGraphSummary,
  type CurriculumSubgraph,
  type DiagramStatusResponse,
  type ExpandNodeRequest,
  type FieldPosition,
  type GenerateGraphRequest,
  type GenerateSubgraphRequest,
  type GradeConceptRequest,
  type GradeConceptResponse,
  type ItemKind,
  type Topic,
  type UseTonicAction,
  type VisualHotspot,
  type ShopItemDef,
  buyShopItem,
  useTonic,
  craftItem,
  type RecipeId,
  WILDREACH_QUESTS,
  applyMonsterXp,
  xpBerryAmount,
  createOwnedMonster,
  evolveMonster,
  getPartyMonsters,
  getPendingEvolution,
  normalizeMonsterSave,
  replaceMonsterMove,
  type CloakColorId,
  type DeletedMonsterProfile,
  type GradeBand,
  type MonsterMove,
  type MonsterProfile,
  type MonsterSaveState,
  type MonsterSpeciesId,
  applyBattleXpSplit,
  type BattleOpponent,
  type PendingEvolution,
  type PlacementAnswerRecord,
  type PlacementNextResponse,
  type PlacementSummary,
  type PlayerGender,
  type PlayableZoneId,
  type Problem,
  type ProblemInput,
  type ProblemVisual,
  type State,
  type TopicTimeline,
  type WorkshopCheckResponse,
  type WorkshopCoachRequest,
  type WorkshopCoachResponse,
  type WorkshopCompleteResponse,
  type WorkshopLesson,
  type WorkshopLessonRequest,
  formatCorrectAnswer,
} from "@institute/shared";
import type { Mastery } from "../rpg/tutor";

const LOCAL_PROFILES_KEY = "institute_wilds_profiles_v1";
const LOCAL_DELETED_PROFILES_KEY = "institute_wilds_deleted_profiles_v1";
const LOCAL_SAVE_PREFIX = "institute_wilds_save_v1_";
const LAST_PROFILE_KEY = "institute_wilds_last_profile_v1";
export const VOICE_PREFS_STORAGE_KEY = "institute_voice_prefs_v1";

export type VoiceMode = "on_demand" | "auto" | "muted";
export type VoiceSpeed = 1.0 | 1.15 | 1.25 | 1.5;
export const VOICE_SPEED_OPTIONS: readonly VoiceSpeed[] = [1.0, 1.15, 1.25, 1.5];

export interface VoicePrefs {
  mode: VoiceMode;
  speed: VoiceSpeed;
}

export interface TopicPlateResponse {
  topicId: string;
  name: string;
  domain: string;
  description: string;
  imageUrl: string | null;
  thumbUrl: string | null;
  diagramKey: string | null;
  diagramStatus: string;
  hotspots: VisualHotspot[];
  provenanceLabel?: string;
}

export interface WorkshopYouDoResult {
  correct: boolean;
  unaided: boolean;
  solveMs?: number;
}

function defaultVoicePrefsFor(curriculumId?: string): VoicePrefs {
  const isMath = !curriculumId || curriculumId === MATH_CURRICULUM_ID;
  return isMath
    ? { mode: "auto", speed: 1.0 }
    : { mode: "on_demand", speed: 1.15 };
}

function normalizeVoiceMode(raw: unknown, fallback: VoiceMode): VoiceMode {
  return raw === "on_demand" || raw === "auto" || raw === "muted" ? raw : fallback;
}

function normalizeVoiceSpeed(raw: unknown, fallback: VoiceSpeed): VoiceSpeed {
  const n = Number(raw);
  if (n === 1.0 || n === 1.15 || n === 1.25 || n === 1.5) return n;
  return fallback;
}

export function getVoicePrefs(curriculumId?: string): VoicePrefs {
  const fallback = defaultVoicePrefsFor(curriculumId);
  const bucket = !curriculumId || curriculumId === MATH_CURRICULUM_ID ? "kid" : "adult";
  try {
    const raw = window.localStorage.getItem(VOICE_PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const scoped =
      parsed && typeof parsed[bucket] === "object" && parsed[bucket] !== null
        ? (parsed[bucket] as Record<string, unknown>)
        : parsed;
    if (!scoped || typeof scoped !== "object") return fallback;
    // Ignore flat legacy fields from the other bucket when bucket key is missing
    if (!parsed[bucket] && bucket === "kid" && scoped.mode === "on_demand") {
      return fallback;
    }
    return {
      mode: normalizeVoiceMode(scoped.mode, fallback.mode),
      speed: normalizeVoiceSpeed(scoped.speed, fallback.speed),
    };
  } catch {
    return fallback;
  }
}

export function setVoicePrefs(
  patch: Partial<VoicePrefs>,
  curriculumId?: string,
): VoicePrefs {
  const current = getVoicePrefs(curriculumId);
  const next: VoicePrefs = {
    mode: normalizeVoiceMode(patch.mode, current.mode),
    speed: normalizeVoiceSpeed(patch.speed, current.speed),
  };
  const bucket = !curriculumId || curriculumId === MATH_CURRICULUM_ID ? "kid" : "adult";
  try {
    let store: Record<string, unknown> = {};
    const raw = window.localStorage.getItem(VOICE_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") store = parsed as Record<string, unknown>;
    }
    store[bucket] = next;
    window.localStorage.setItem(VOICE_PREFS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* ignore storage failures */
  }
  return next;
}

class HttpStatusError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function resolveApiBase(): string {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  const explicit = env?.VITE_TUTOR_URL || env?.VITE_API_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  if (typeof window !== "undefined") {
    const port = window.location.port;
    // Local Vite dev/preview runs on 5173/4173/5188/4188 alongside the local tutor server on 8787.
    // Production / HTTPS reverse-proxy deployments (e.g. Ares) serve web + API same-origin!
    if (port === "4173" || port === "5173" || port === "4188" || port === "5188") {
      const host = window.location.hostname || "127.0.0.1";
      return `http://${host}:8787`;
    }
    return "";
  }
  return "http://127.0.0.1:8787";
}

function apiBase(): string {
  return resolveApiBase();
}

async function fetchJson<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 3500,
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${apiBase()}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      signal: ctrl.signal,
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (errBody?.error) msg = errBody.error;
      } catch {
        /* ignore non-JSON error body */
      }
      throw new HttpStatusError(res.status, msg);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// Local offline math problem fallback if the Institute server isn't running
function makeOfflineProblem(gradeBand: GradeBand): Problem {
  const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  if (gradeBand === "prek") {
    const count = 1 + Math.floor(Math.random() * 5);
    const icons = ["berry", "star", "gem", "acorn", "dot"] as const;
    const icon = icons[Math.floor(Math.random() * icons.length)];
    const pluralMap: Record<(typeof icons)[number], string> = {
      berry: "berries",
      star: "stars",
      gem: "gems",
      acorn: "acorns",
      dot: "dots",
    };
    const plural = pluralMap[icon];
    return {
      id,
      skill: "add_within_20",
      topicLabel: "Count to 5",
      prompt: `How many ${plural} do you see?`,
      spoken: `How many ${plural} do you see?`,
      answer: count,
      difficulty: 0.1,
      hint: "Point to each one and count slowly from 1.",
      visual: {
        kind: "dot_count",
        count,
        layout: Math.random() > 0.4 ? "dice" : "line",
        icon,
      },
    };
  }
  if (gradeBand === "k1") {
    const isAdd = Math.random() > 0.35;
    if (isAdd) {
      const a = 2 + Math.floor(Math.random() * 9);
      const b = 1 + Math.floor(Math.random() * 9);
      return {
        id,
        skill: "add_within_20",
        topicLabel: "Addition to 20",
        prompt: `${a} + ${b}`,
        spoken: `What is ${a} plus ${b}?`,
        answer: a + b,
        difficulty: 0.3,
        hint: `Start at ${Math.max(a, b)} and count up ${Math.min(a, b)}.`,
      };
    }
    const a = 6 + Math.floor(Math.random() * 12);
    const b = 1 + Math.floor(Math.random() * Math.min(8, a - 1));
    return {
      id,
      skill: "subtraction",
      topicLabel: "Subtraction",
      prompt: `${a} - ${b}`,
      spoken: `What is ${a} minus ${b}?`,
      answer: a - b,
      difficulty: 0.35,
      hint: `Count back ${b} from ${a}.`,
    };
  }
  if (gradeBand === "g23") {
    const roll = Math.random();
    if (roll < 0.5) {
      const a = 2 + Math.floor(Math.random() * 7);
      const b = 2 + Math.floor(Math.random() * 8);
      return {
        id,
        skill: "multiplication",
        topicLabel: `${a}s Times Table`,
        prompt: `${a} × ${b}`,
        spoken: `What is ${a} times ${b}?`,
        answer: a * b,
        difficulty: 0.5,
        hint: `Skip-count by ${a}, ${b} times!`,
      };
    }
    const a = 18 + Math.floor(Math.random() * 45);
    const b = 7 + Math.floor(Math.random() * 25);
    return {
      id,
      skill: "add_within_20",
      topicLabel: "Two-Digit Addition",
      prompt: `${a} + ${b}`,
      spoken: `What is ${a} plus ${b}?`,
      answer: a + b,
      difficulty: 0.5,
      hint: `Add the tens first, then the ones.`,
    };
  }
  // g45
  const roll = Math.random();
  if (roll < 0.55) {
    const a = 4 + Math.floor(Math.random() * 8);
    const b = 4 + Math.floor(Math.random() * 9);
    return {
      id,
      skill: "multiplication",
      topicLabel: "Times Tables",
      prompt: `${a} × ${b}`,
      spoken: `What is ${a} times ${b}?`,
      answer: a * b,
      difficulty: 0.65,
      hint: `Break ${b} into friendly chunks and multiply by ${a}.`,
    };
  }
  const d = 3 + Math.floor(Math.random() * 7);
  const q = 3 + Math.floor(Math.random() * 9);
  return {
    id,
    skill: "division",
    topicLabel: "Division",
    prompt: `${d * q} ÷ ${d}`,
    spoken: `What is ${d * q} divided by ${d}?`,
    answer: q,
    difficulty: 0.68,
    hint: `Skip-count by ${d} until you reach ${d * q}.`,
  };
}

function readLocalProfiles(): MonsterProfile[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILES_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as MonsterProfile[];
  } catch {
    return [];
  }
}

function writeLocalProfiles(list: MonsterProfile[]) {
  try {
    localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(list));
  } catch {
    /* ignore storage quota */
  }
}

function readLocalSave(profileId: string): MonsterSaveState | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_SAVE_PREFIX}${profileId}`);
    return raw ? normalizeMonsterSave(JSON.parse(raw) as MonsterSaveState) : null;
  } catch {
    return null;
  }
}

function readLocalDeletedProfiles(now = Date.now()): DeletedMonsterProfile[] {
  try {
    const raw = localStorage.getItem(LOCAL_DELETED_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DeletedMonsterProfile[];
    const dayMs = 24 * 60 * 60 * 1000;
    const active: DeletedMonsterProfile[] = [];
    for (const item of parsed) {
      if (item.purgeAt <= now) {
        localStorage.removeItem(`${LOCAL_SAVE_PREFIX}${item.profileId}`);
        continue;
      }
      active.push({
        ...item,
        daysRemaining: Math.max(1, Math.ceil((item.purgeAt - now) / dayMs)),
      });
    }
    if (active.length !== parsed.length) {
      localStorage.setItem(LOCAL_DELETED_PROFILES_KEY, JSON.stringify(active));
    }
    return active;
  } catch {
    return [];
  }
}

function writeLocalDeletedProfiles(list: DeletedMonsterProfile[]) {
  try {
    localStorage.setItem(LOCAL_DELETED_PROFILES_KEY, JSON.stringify(list));
  } catch {
    /* ignore storage quota */
  }
}

function hideLocalProfile(profileId: string): MonsterProfile[] {
  try {
    const next = readLocalProfiles().filter((p) => p.profileId !== profileId);
    writeLocalProfiles(next);
    if (localStorage.getItem(LAST_PROFILE_KEY) === profileId) {
      localStorage.removeItem(LAST_PROFILE_KEY);
    }
    return next;
  } catch {
    return [];
  }
}

function softDeleteLocalProfile(
  profile: MonsterProfile,
  now = Date.now(),
): {
  deletedProfileId: string;
  deletedName: string;
  deletedAt: number;
  purgeAt: number;
  profiles: MonsterProfile[];
} {
  const purgeAt = now + PROFILE_SOFT_DELETE_RETENTION_MS;
  const existingDeleted = readLocalDeletedProfiles(now).filter(
    (p) => p.profileId !== profile.profileId,
  );
  writeLocalDeletedProfiles([
    { ...profile, deletedAt: now, purgeAt, daysRemaining: 30 },
    ...existingDeleted,
  ]);
  const profiles = hideLocalProfile(profile.profileId);
  return {
    deletedProfileId: profile.profileId,
    deletedName: profile.name,
    deletedAt: now,
    purgeAt,
    profiles,
  };
}

function restoreLocalProfile(profileId: string): {
  restoredProfileId: string;
  restoredName: string;
  profiles: MonsterProfile[];
  deletedProfiles: DeletedMonsterProfile[];
} {
  const deleted = readLocalDeletedProfiles();
  const target = deleted.find((p) => p.profileId === profileId);
  if (!target) {
    throw new Error("Deleted profile not found.");
  }
  const remainingDeleted = deleted.filter((p) => p.profileId !== profileId);
  writeLocalDeletedProfiles(remainingDeleted);
  const { deletedAt: _d, purgeAt: _p, daysRemaining: _r, ...restored } = target;
  const active = readLocalProfiles().filter((p) => p.profileId !== profileId);
  const nextActive = [...active, restored];
  writeLocalProfiles(nextActive);
  return {
    restoredProfileId: target.profileId,
    restoredName: target.name,
    profiles: nextActive,
    deletedProfiles: remainingDeleted,
  };
}

// A gameplay response can arrive after a newer stop or pagehide checkpoint.
function newerLocalPosition(state: MonsterSaveState) {
  const cached = readLocalSave(state.profileId);
  if (cached?.position && cached.positionVisit === state.positionVisit &&
      cached.position.zoneId === state.currentZoneId && cached.position.seq > (state.position?.seq ?? 0)) {
    return cached.position;
  }
}

function writeLocalSave(state: MonsterSaveState) {
  try {
    const normalized = normalizeMonsterSave(state);
    normalized.position = newerLocalPosition(normalized) ?? normalized.position;
    localStorage.setItem(`${LOCAL_SAVE_PREFIX}${normalized.profileId}`, JSON.stringify(normalized));
    const list = readLocalProfiles();
    const party = getPartyMonsters(normalized);
    const entry: MonsterProfile = {
      profileId: normalized.profileId,
      name: normalized.name,
      cloakColor: normalized.cloakColor,
      gradeBand: normalized.gradeBand,
      gender: normalized.gender,
      curriculumId: normalized.curriculumId ?? MATH_CURRICULUM_ID,
      createdAt: list.find((p) => p.profileId === normalized.profileId)?.createdAt ?? Date.now(),
      starterChosen: normalized.starterChosen,
      monsterCount: normalized.monsters.length,
      leadSpeciesId: party[0]?.speciesId ?? normalized.monsters[0]?.speciesId ?? null,
      badgesCount: normalized.badges.length,
    };
    const next = list.some((p) => p.profileId === normalized.profileId)
      ? list.map((p) => (p.profileId === normalized.profileId ? entry : p))
      : [...list, entry];
    writeLocalProfiles(next);
  } catch {
    /* ignore */
  }
}

export interface ParentMasteryTopic {
  id: string;
  name: string;
  kidLabel: string;
  domain: string;
  prereqs: string[];
  unlocked: boolean;
  attempts: number;
  correct: number;
  state: "unstarted" | "practicing" | "mastered";
  fluentMs: number | null;
  assessmentPrompt: string;
  skips?: number;
  subgraphId?: string;
  tier?: number;
  scaleLevel?: string;
  zoomParentId?: string;
  imageUrl?: string | null;
  thumbUrl?: string | null;
  diagramKey?: string | null;
  diagramStatus?: string;
  hotspots?: VisualHotspot[];
  provenanceLabel?: string;
}

export interface DailyQuestItem {
  key: string;
  label: string;
  progress: number;
  target: number;
  done: boolean;
}

export interface DailyQuestSnapshot {
  day: string;
  resetAt?: number;
  quests: DailyQuestItem[];
}

export interface ParentJournalData {
  profileId: string;
  online: boolean;
  topics: ParentMasteryTopic[];
  dailySolvesToday?: number;
  dailyStreak?: number;
}

export interface TutorDemo {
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

export type { BattleXpAwardEntry, BattleXpSplitMeta } from "@institute/shared";

export type MonsterAction =
  | { type: "pick_starter"; speciesId: MonsterSpeciesId; nickname?: string }
  | {
      type: "catch";
      speciesId: MonsterSpeciesId;
      level?: number;
      nickname?: string;
      usedOrb?: boolean;
      sendToCamp?: boolean;
      leadMonsterId?: string;
      participantIds?: string[];
      partyHp?: Record<string, number>;
    }
  | { type: "nickname"; monsterId: string; nickname: string }
  | { type: "set_lead"; monsterId: string }
  | { type: "swap_party"; monsterId: string; slot: number | null }
  | { type: "heal_campfire"; blackout?: boolean }
  | {
      type: "award_battle_xp";
      opponent?: BattleOpponent;
      leadMonsterId: string;
      participantIds?: string[];
      xpGain?: number;
      partyHp?: Record<string, number>;
    }
  | {
      type: "battle_victory";
      opponent?: BattleOpponent;
      leadMonsterId: string;
      participantIds?: string[];
      xpGain?: number;
      orbReward?: number;
      partyHp?: Record<string, number>;
    }
  | { type: "sync_hp"; partyHp?: Record<string, number>; orbsDelta?: number }
  | {
      type: "open_chest";
      chestId: string;
      orbReward?: number;
      berryReward?: number;
      coinReward?: number;
    }
  | { type: "use_berry"; monsterId: string }
  | UseTonicAction
  | {
      type: "defeat_trainer";
      opponent?: BattleOpponent;
      trainerId: string;
      leadMonsterId: string;
      participantIds?: string[];
      xpGain?: number;
      coinReward?: number;
      badgeId?: string;
      setsFlag?: string;
      partyHp?: Record<string, number>;
    }
  | { type: "set_flag"; flagId: string }
  | { type: "collect_item"; itemId: string }
  | { type: "craft"; recipe: RecipeId; revision: number }
  | { type: "claim_quest"; questId: string }
  | { type: "buy_item"; itemId: ShopItemDef["id"] }
  | { type: "set_zone"; zoneId: PlayableZoneId }
  | { type: "learn_move"; monsterId: string; newMoveId: string; replaceMoveId?: string }
  | { type: "evolve_monster"; monsterId: string }
  | {
      type: "update_profile";
      name?: string;
      cloakColor?: CloakColorId;
      gradeBand?: GradeBand;
      gender?: PlayerGender;
    };

export class MathGateClient {
  online = true;
  private profileId = "default";
  private gradeBand: GradeBand = "k1";
  private curriculumId: string = MATH_CURRICULUM_ID;
  private nextRight: Problem | null = null;
  private nextWrong: Problem | null = null;
  private lastOutcome: "right" | "wrong" | undefined = undefined;
  private currentAudio: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private speechSeq = 0;
  private speechAbort: AbortController | null = null;

  setProfile(profileId: string, gradeBand: GradeBand, curriculumId?: string) {
    this.profileId = profileId;
    this.gradeBand = gradeBand;
    this.curriculumId = curriculumId?.trim() || MATH_CURRICULUM_ID;
    this.nextRight = null;
    this.nextWrong = null;
    this.lastOutcome = undefined;
  }

  getVoicePrefs(): VoicePrefs {
    return getVoicePrefs(this.curriculumId);
  }

  setVoicePrefs(patch: Partial<VoicePrefs>): VoicePrefs {
    const next = setVoicePrefs(patch, this.curriculumId);
    if (next.mode !== "auto") {
      this.stopSpeech();
    }
    return next;
  }

  shouldAutoSpeak(): boolean {
    return this.getVoicePrefs().mode === "auto";
  }

  async fetchMastery(profileId: string, name?: string): Promise<Mastery | null> {
    try {
      const qs = new URLSearchParams({ profileId });
      if (name) qs.set("name", name);
      const res = await fetchJson<Mastery>(`/mastery?${qs.toString()}`, undefined, 6000);
      this.online = true;
      return res;
    } catch {
      return null;
    }
  }

  getParentDashboardUrl(): string {
    return `${apiBase()}/journal?profileId=${encodeURIComponent(this.profileId)}`;
  }

  async fetchLegacyParentBundle(
    profileId: string,
    name: string,
  ): Promise<{ mastery: Mastery | null; legacy: State | null }> {
    const [mastery, legacy] = await Promise.all([
      fetchJson<Mastery>(
        `/mastery?profileId=${encodeURIComponent(profileId)}&name=${encodeURIComponent(name)}`,
      ).catch(() => null),
      fetchJson<State>(
        `/state?profileId=${encodeURIComponent(profileId)}`,
      ).catch(() => null),
    ]);
    if (mastery || legacy) this.online = true;
    return { mastery, legacy };
  }

  async fetchDailyQuests(profileId: string): Promise<DailyQuestSnapshot> {
    try {
      const st = await fetchJson<State>(
        `/state?profileId=${encodeURIComponent(profileId)}`,
      );
      this.online = true;
      // Never pair one day's progress with a guessed claim date.
      if (!st.daily?.day) return { day: "", quests: [] };
      const day = st.daily.day;
      const quests: DailyQuestItem[] = (st.quests ?? []).map((q) => ({
        key: q.key,
        label: q.label,
        progress: q.progress,
        target: q.target,
        done: Boolean(q.done),
      }));
      return { day, quests, resetAt: st.questResetAt };
    } catch {
      return { day: "", quests: [] };
    }
  }

  async fetchTopicTimeline(profileId: string): Promise<TopicTimeline | null> {
    try {
      const res = await fetchJson<TopicTimeline>(
        `/mastery/timeline?profileId=${encodeURIComponent(profileId)}`,
      );
      this.online = true;
      return res;
    } catch {
      return null;
    }
  }

  async redeemParentReward(
    profileId: string,
    currency: "coin" | "dime",
    requestId: string,
  ): Promise<
    | { ok: boolean; crazyCoins: number; reason?: string }
    | { ok: boolean; dimes: number; reason?: string }
    | null
  > {
    const path =
      currency === "coin" ? "/shop/redeem-crazy-coin" : "/shop/redeem-dime";
    try {
      return await fetchJson(path, {
        method: "POST",
        body: JSON.stringify({ profileId, requestId }),
      });
    } catch {
      return null;
    }
  }

  async fetchParentJournal(profileId: string, name: string): Promise<ParentJournalData> {
    try {
      const [mastery, state] = await Promise.all([
        fetchJson<{ topics?: ParentMasteryTopic[] }>(
          `/mastery?profileId=${encodeURIComponent(profileId)}&name=${encodeURIComponent(name)}`,
        ),
        fetchJson<{ daily?: { today?: { solved?: number }; streak?: number } }>(
          `/state?profileId=${encodeURIComponent(profileId)}`,
        ).catch(() => null),
      ]);
      this.online = true;
      return {
        profileId,
        online: true,
        topics: mastery.topics ?? [],
        dailySolvesToday: state?.daily?.today?.solved ?? 0,
        dailyStreak: state?.daily?.streak ?? 0,
      };
    } catch {
      return {
        profileId,
        online: false,
        topics: [],
      };
    }
  }

  async listProfiles(): Promise<MonsterProfile[]> {
    try {
      const res = await fetchJson<{ profiles: MonsterProfile[] }>("/monsters/profiles");
      this.online = true;
      return res.profiles;
    } catch {
      this.online = false;
      return readLocalProfiles();
    }
  }

  async createProfile(input: {
    name: string;
    cloakColor: CloakColorId;
    gradeBand: GradeBand;
    gender?: PlayerGender;
    curriculumId?: string;
  }): Promise<{ profile: MonsterProfile; state: MonsterSaveState }> {
    const gender: PlayerGender = input.gender === "girl" ? "girl" : "boy";
    const curriculumId = input.curriculumId?.trim() || MATH_CURRICULUM_ID;
    try {
      const res = await fetchJson<{ profile: MonsterProfile; state: MonsterSaveState }>(
        "/monsters/profiles",
        { method: "POST", body: JSON.stringify({ ...input, gender, curriculumId }) },
      );
      this.online = true;
      const normalized = normalizeMonsterSave(res.state);
      writeLocalSave(normalized);
      return { profile: res.profile, state: normalized };
    } catch {
      this.online = false;
      const slug =
        input.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "tamer";
      const profileId = `${slug}-${Math.random().toString(36).slice(2, 5)}`;
      const state = normalizeMonsterSave({
        profileId,
        name: input.name.trim() || "Tamer",
        cloakColor: input.cloakColor,
        gradeBand: input.gradeBand,
        gender,
        curriculumId,
        starterChosen: false,
        orbs: 10,
        xpBerries: 2,
        coins: 50,
        tonics: 2,
        battlesWon: 0,
        chestsOpened: [],
        discoveredSpecies: [],
        monsters: [],
        badges: [],
        defeatedTrainers: [],
        storyFlags: [],
        collectedItems: [],
        claimedQuests: [],
        currentZoneId: "r1_sunmeadow",
        updatedAt: Date.now(),
      });
      writeLocalSave(state);
      const profile: MonsterProfile = {
        profileId,
        name: state.name,
        cloakColor: state.cloakColor,
        gradeBand: state.gradeBand,
        gender,
        curriculumId,
        createdAt: Date.now(),
        starterChosen: false,
        monsterCount: 0,
        leadSpeciesId: null,
        badgesCount: 0,
      };
      return { profile, state };
    }
  }

  async setProfileCurriculum(
    profileId: string,
    curriculumId: string,
  ): Promise<{ ok: true; curriculumId: string }> {
    const cleanId = curriculumId.trim() || MATH_CURRICULUM_ID;
    try {
      const res = await fetchJson<{ ok: true; curriculumId: string }>(
        `/monsters/profiles/${encodeURIComponent(profileId)}/curriculum`,
        {
          method: "PATCH",
          body: JSON.stringify({ curriculumId: cleanId }),
        },
      );
      this.online = true;
      if (profileId === this.profileId) {
        this.curriculumId = res.curriculumId;
        this.nextRight = null;
        this.nextWrong = null;
        this.lastOutcome = undefined;
      }
      const cached = readLocalSave(profileId);
      if (cached) {
        writeLocalSave({ ...cached, curriculumId: res.curriculumId, updatedAt: Date.now() });
      }
      return res;
    } catch (err) {
      if (err instanceof HttpStatusError) {
        this.online = true;
        throw err;
      }
      this.online = false;
      if (profileId === this.profileId) {
        this.curriculumId = cleanId;
        this.nextRight = null;
        this.nextWrong = null;
        this.lastOutcome = undefined;
      }
      const cached = readLocalSave(profileId);
      if (cached) {
        writeLocalSave({ ...cached, curriculumId: cleanId, updatedAt: Date.now() });
      }
      return { ok: true, curriculumId: cleanId };
    }
  }

  async listCurriculumGraphs(): Promise<CurriculumGraphSummary[]> {
    try {
      const res = await fetchJson<{ graphs: CurriculumGraphSummary[] }>(
        "/graphs",
        undefined,
        5000,
      );
      this.online = true;
      return res.graphs ?? [];
    } catch {
      this.online = false;
      return [
        {
          graphId: MATH_CURRICULUM_ID,
          title: "Math",
          subject: "Mathematics",
          description: "Adaptive elementary math trail from counting through fractions, decimals, and geometry.",
          audience: "kid",
          builtIn: true,
          topicCount: TOPICS.length,
          readySubgraphs: 0,
          totalSubgraphs: 0,
          masteryRules: DEFAULT_MATH_MASTERY_RULES,
          createdAt: 0,
        },
        {
          graphId: BIOMEDICAL_CURRICULUM_ID,
          title: "Biomedical Science",
          subject: "Biomedical Science",
          description: "Hierarchical biomedical curriculum from Chemistry and Cell Biology to Pharmacology and Therapeutics.",
          audience: "adult",
          builtIn: true,
          topicCount: 0,
          readySubgraphs: 1,
          totalSubgraphs: BIOMEDICAL_SCIENCE_SUBGRAPHS.length,
          masteryRules: DEFAULT_ADULT_MASTERY_RULES,
          createdAt: 0,
        },
      ];
    }
  }

  async getCurriculumGraph(graphId: string): Promise<CurriculumGraphDetail | null> {
    try {
      const res = await fetchJson<CurriculumGraphDetail>(
        `/graphs/${encodeURIComponent(graphId)}`,
        undefined,
        6000,
      );
      this.online = true;
      return res;
    } catch {
      return null;
    }
  }

  async generateCurriculumGraph(
    req: GenerateGraphRequest,
  ): Promise<{ graph: CurriculumGraphDetail }> {
    const res = await fetchJson<{ graph: CurriculumGraphDetail }>(
      "/graphs/generate",
      {
        method: "POST",
        body: JSON.stringify(req),
      },
      120_000,
    );
    this.online = true;
    return res;
  }

  async generateSubgraph(
    graphId: string,
    subgraphId: string,
    req: GenerateSubgraphRequest,
  ): Promise<{
    graph: CurriculumGraphDetail;
    subgraph: CurriculumSubgraph;
    addedTopics: number;
    addedItems: number;
  }> {
    const res = await fetchJson<{
      graph: CurriculumGraphDetail;
      subgraph: CurriculumSubgraph;
      addedTopics: number;
      addedItems: number;
    }>(
      `/graphs/${encodeURIComponent(graphId)}/subgraphs/${encodeURIComponent(subgraphId)}/generate`,
      {
        method: "POST",
        body: JSON.stringify(req),
      },
      120_000,
    );
    this.online = true;
    return res;
  }

  async expandGraphNode(
    graphId: string,
    topicId: string,
    req: ExpandNodeRequest,
  ): Promise<{ graph: CurriculumGraphDetail; addedTopics: Topic[] }> {
    const res = await fetchJson<{ graph: CurriculumGraphDetail; addedTopics: Topic[] }>(
      `/graphs/${encodeURIComponent(graphId)}/topics/${encodeURIComponent(topicId)}/expand`,
      {
        method: "POST",
        body: JSON.stringify(req),
      },
      90_000,
    );
    this.online = true;
    return res;
  }

  async ingestLocalSourceFile(
    path: string,
  ): Promise<{ label: string; content: string }> {
    const res = await fetchJson<{ label: string; content: string }>(
      "/graphs/ingest-file",
      {
        method: "POST",
        body: JSON.stringify({ path }),
      },
      10_000,
    );
    this.online = true;
    return res;
  }

  async gradeConceptAnswer(
    req: Omit<GradeConceptRequest, "profileId"> & { profileId?: string },
  ): Promise<GradeConceptResponse> {
    const payload: GradeConceptRequest = {
      ...req,
      profileId: req.profileId ?? this.profileId,
    };
    if (
      checkFreeTextLocal(
        {
          expectedAnswer: payload.expectedAnswer,
          acceptedAnswers: payload.acceptedAnswers ?? [],
          fallbackCorrectValue: payload.expectedAnswer,
        },
        payload.userAnswer,
        false,
      )
    ) {
      return {
        correct: true,
        partial: false,
        feedback: `Spot on! ${payload.expectedAnswer}`,
        matchedLocal: true,
      };
    }
    try {
      const res = await fetchJson<GradeConceptResponse>(
        "/tutor/grade",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        15_000,
      );
      this.online = true;
      return res;
    } catch {
      this.online = false;
      return {
        correct: false,
        partial: false,
        feedback:
          "Offline mode could not match that phrasing. Refine your key term or try again.",
        matchedLocal: false,
      };
    }
  }

  async deleteProfile(
    profileId: string,
    confirmName: string,
  ): Promise<{
    deletedProfileId: string;
    deletedName: string;
    deletedAt: number;
    purgeAt: number;
    profiles: MonsterProfile[];
  }> {
    try {
      const res = await fetchJson<{
        deletedProfileId: string;
        deletedName: string;
        deletedAt: number;
        purgeAt: number;
        profiles: MonsterProfile[];
      }>(`/monsters/profiles/${encodeURIComponent(profileId)}`, {
        method: "DELETE",
        body: JSON.stringify({ confirmName }),
      });
      this.online = true;
      hideLocalProfile(profileId);
      return res;
    } catch (err) {
      if (err instanceof HttpStatusError) {
        this.online = true;
        throw err;
      }
      this.online = false;
      const localList = readLocalProfiles();
      const target = localList.find((p) => p.profileId === profileId);
      if (!target) {
        throw new Error("Profile not found.");
      }
      if (
        confirmName.trim().toLowerCase() !== target.name.trim().toLowerCase()
      ) {
        throw new Error("Typed name does not match this profile.");
      }
      return softDeleteLocalProfile(target);
    }
  }

  async listDeletedProfiles(): Promise<DeletedMonsterProfile[]> {
    try {
      const res = await fetchJson<{ profiles: DeletedMonsterProfile[] }>(
        "/monsters/profiles/deleted",
      );
      this.online = true;
      return res.profiles;
    } catch {
      this.online = false;
      return readLocalDeletedProfiles();
    }
  }

  async restoreProfile(profileId: string): Promise<{
    restoredProfileId: string;
    restoredName: string;
    profiles: MonsterProfile[];
    deletedProfiles: DeletedMonsterProfile[];
  }> {
    try {
      const res = await fetchJson<{
        restoredProfileId: string;
        restoredName: string;
        profiles: MonsterProfile[];
        deletedProfiles: DeletedMonsterProfile[];
      }>(`/monsters/profiles/${encodeURIComponent(profileId)}/restore`, {
        method: "POST",
      });
      this.online = true;
      writeLocalDeletedProfiles(res.deletedProfiles);
      return res;
    } catch (err) {
      if (err instanceof HttpStatusError) {
        this.online = true;
        throw err;
      }
      this.online = false;
      return restoreLocalProfile(profileId);
    }
  }

  savePosition(
    profileId: string,
    visit: number,
    position: FieldPosition,
    exploredFog?: string,
  ) {
    // Cache synchronously before mobile browsers freeze the page. Never copy
    // the in-memory party or rewards over a newer save for this explorer.
    const cached = readLocalSave(profileId);
    if (cached && cached.currentZoneId === position.zoneId && (cached.positionVisit ?? 0) === visit &&
        position.seq > (cached.position?.seq ?? 0)) {
      try {
        const nextFog = exploredFog
          ? { ...(cached.exploredFog ?? {}), [position.zoneId]: exploredFog }
          : cached.exploredFog;
        localStorage.setItem(
          `${LOCAL_SAVE_PREFIX}${profileId}`,
          JSON.stringify({ ...cached, position, ...(nextFog ? { exploredFog: nextFog } : {}) }),
        );
      } catch { /* The server can still save when storage is unavailable. */ }
    }
    void fetchJson("/monsters/position", {
      method: "POST",
      keepalive: true,
      body: JSON.stringify({
        profileId,
        visit,
        position,
        ...(exploredFog ? { exploredFog } : {}),
      }),
    }).catch(() => { /* Retry a newer local checkpoint at the next login. */ });
  }

  async loadState(profileId: string): Promise<MonsterSaveState> {
    try {
      const res = await fetchJson<{ state: MonsterSaveState }>(
        `/monsters/state?profileId=${encodeURIComponent(profileId)}`,
      );
      this.online = true;
      const normalized = normalizeMonsterSave(res.state);
      const local = newerLocalPosition(normalized);
      if (local && normalized.starterChosen) {
        normalized.position = local;
        this.savePosition(profileId, normalized.positionVisit ?? 0, local);
      }
      writeLocalSave(normalized);
      return normalized;
    } catch {
      this.online = false;
      const cached = readLocalSave(profileId);
      if (cached) return cached;
      const fallback = normalizeMonsterSave({
        profileId,
        name: profileId === "default" ? "Explorer" : profileId,
        cloakColor: "sage",
        gradeBand: "k1",
        gender: "boy",
        starterChosen: false,
        orbs: 10,
        xpBerries: 2,
        coins: 50,
        tonics: 2,
        battlesWon: 0,
        chestsOpened: [],
        discoveredSpecies: [],
        monsters: [],
        updatedAt: Date.now(),
      });
      writeLocalSave(fallback);
      return fallback;
    }
  }

  async sendAction(
    current: MonsterSaveState,
    action: MonsterAction | Record<string, unknown>,
  ): Promise<{ state: MonsterSaveState; meta?: Record<string, unknown> }> {
    const payload = {
      ...action,
      ...(action.type === "use_tonic" && action.revision === undefined
        ? { revision: current.tonicRevision ?? 0 } : {}),
      profileId: current.profileId,
    };
    // Decide before posting. A network failure cannot tell us whether a dose,
    // coins or materials have already been spent on the server.
    const tonicAction = action.type === "use_tonic" ||
      (action.type === "buy_item" && TONIC_IDS.some(id => id === action.itemId)) ||
      (action.type === "craft" && TONIC_IDS.some(id => id === action.recipe));
    if (tonicAction && this.online === false) {
      const next = this.applyOfflineAction(current, payload);
      writeLocalSave(next.state);
      return next;
    }
    try {
      const res = await fetchJson<{ state: MonsterSaveState; meta?: Record<string, unknown> }>(
        "/monsters/action",
        { method: "POST", body: JSON.stringify(payload) },
      );
      if (action.type === "use_tonic") {
        const healed = res.meta?.healed;
        if (res.state?.profileId !== current.profileId || typeof healed !== "number" ||
            !Number.isSafeInteger(healed) || healed < 0) {
          throw new Error("Could not confirm the tonic");
        }
      }
      this.online = true;
      writeLocalSave(res.state);
      return res;
    } catch (error) {
      if (tonicAction) throw error;
      // A lost reply may already have spent the materials. Retry online with
      // the same revision instead of showing an unconfirmed local purchase.
      if (action.type === "craft" && (this.online || (error instanceof Error && error.message.startsWith("HTTP ")))) throw error;
      this.online = false;
      const next = this.applyOfflineAction(current, payload);
      writeLocalSave(next.state);
      return next;
    }
  }

  private applyOfflineAction(
    state: MonsterSaveState,
    action: Record<string, unknown>,
  ): { state: MonsterSaveState; meta?: Record<string, unknown> } {
    const type = String(action.type);
    const idGen = (sp: string) =>
      `${sp}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

    if (type === "pick_starter") {
      const sp = action.speciesId as MonsterSpeciesId;
      const starter = createOwnedMonster(sp, 3, idGen(sp), {
        nickname: action.nickname as string | undefined,
        inParty: true,
        partySlot: 0,
      });
      return {
        state: {
          ...state,
          starterChosen: true,
          discoveredSpecies: state.discoveredSpecies.includes(sp)
            ? state.discoveredSpecies
            : [...state.discoveredSpecies, sp],
          monsters: [starter],
          updatedAt: Date.now(),
        },
        meta: { monster: starter },
      };
    }

    if (type === "catch") {
      const sp = action.speciesId as MonsterSpeciesId;
      const party = getPartyMonsters(state);
      const used = new Set(party.map((m) => m.partySlot));
      const freeSlot = action.sendToCamp ? null :
        Array.from({ length: MAX_PARTY_SIZE }, (_, i) => i).find(
          (s) => !used.has(s),
        ) ?? null;
      const monLevel = Number(action.level ?? 2);
      const mon = createOwnedMonster(sp, monLevel, idGen(sp), {
        nickname: action.nickname as string | undefined,
        inParty: freeSlot !== null,
        partySlot: freeSlot,
      });
      const partyHp = action.partyHp as Record<string, number> | undefined;
      const participantIds = Array.isArray(action.participantIds)
        ? action.participantIds.filter((id): id is string => typeof id === "string" && id.length > 0)
        : undefined;
      const slot0Lead = party.find((m) => m.partySlot === 0) ?? party[0];
      const xpLeadId =
        typeof action.leadMonsterId === "string" && action.leadMonsterId.length > 0
          ? action.leadMonsterId
          : (slot0Lead?.id ?? "");
      const { monsters: updatedMonsters, meta: xpMeta } = xpLeadId
        ? applyBattleXpSplit(state, {
            leadMonsterId: xpLeadId,
            participantIds,
            opponent: { speciesId: sp, level: monLevel },
            trainer: false,
            partyHp,
          })
        : {
            monsters: state.monsters,
            meta: {
              leveledUp: false,
              oldLevel: 1,
              newLevel: 1,
              statGains: { maxHp: 0, attack: 0, defense: 0, speed: 0 },
              learnedMoves: [],
              pendingMovesToLearn: [],
              pendingEvolution: null,
              xpAwards: [],
              perMonsterXp: 0,
            },
          };
      return {
        state: {
          ...state,
          orbs: action.usedOrb === false ? state.orbs : Math.max(0, state.orbs - 1),
          discoveredSpecies: state.discoveredSpecies.includes(sp)
            ? state.discoveredSpecies
            : [...state.discoveredSpecies, sp],
          monsters: [...updatedMonsters, mon],
          updatedAt: Date.now(),
        },
        meta: {
          ...xpMeta,
          monster: mon,
          leadLeveledUp: xpMeta.leveledUp,
          pendingEvolution: xpMeta.pendingEvolution,
        },
      };
    }

    if (type === "nickname") {
      const clean = String(action.nickname ?? "").trim().slice(0, 24);
      return {
        state: {
          ...state,
          monsters: state.monsters.map((m) =>
            m.id === action.monsterId ? { ...m, nickname: clean || undefined } : m,
          ),
          updatedAt: Date.now(),
        },
      };
    }

    if (type === "set_lead") {
      const target = state.monsters.find((m) => m.id === action.monsterId);
      if (!target) return { state };
      const prevLead = state.monsters.find((m) => m.inParty && m.partySlot === 0);
      const oldSlot = target.partySlot;
      return {
        state: {
          ...state,
          monsters: state.monsters.map((m) => {
            if (m.id === target.id) return { ...m, inParty: true, partySlot: 0 };
            if (prevLead && m.id === prevLead.id && prevLead.id !== target.id) {
              if (target.inParty && oldSlot !== null) {
                return { ...m, inParty: true, partySlot: oldSlot };
              }
              const open = Array.from({ length: MAX_PARTY_SIZE - 1 }, (_, i) => i + 1).find(
                (s) => !state.monsters.some((x) => x.inParty && x.partySlot === s),
              );
              if (open !== undefined) return { ...m, inParty: true, partySlot: open };
              return { ...m, inParty: false, partySlot: null };
            }
            return m;
          }),
          updatedAt: Date.now(),
        },
      };
    }

    if (type === "swap_party") {
      const target = state.monsters.find((m) => m.id === action.monsterId);
      if (!target) return { state };
      const slot = (action.slot ?? null) as number | null;
      const party = getPartyMonsters(state);
      if (slot === null) {
        if (party.length <= 1 && target.inParty) return { state };
        const monsters = state.monsters.map((m) =>
          m.id === target.id ? { ...m, inParty: false, partySlot: null } : m,
        );
        const remaining = monsters
          .filter((m) => m.inParty)
          .sort((a, b) => (a.partySlot ?? 99) - (b.partySlot ?? 99));
        const slotMap = new Map(remaining.map((m, idx) => [m.id, idx]));
        const packed = monsters.map((m) =>
          slotMap.has(m.id) ? { ...m, partySlot: slotMap.get(m.id)! } : m,
        );
        return { state: { ...state, monsters: packed, updatedAt: Date.now() } };
      }
      const occupant = state.monsters.find(
        (m) => m.inParty && m.partySlot === slot && m.id !== target.id,
      );
      const prevSlot = target.inParty ? target.partySlot : null;
      const monsters = state.monsters.map((m) => {
        if (m.id === target.id) return { ...m, inParty: true, partySlot: slot };
        if (occupant && m.id === occupant.id) {
          return prevSlot !== null
            ? { ...m, inParty: true, partySlot: prevSlot }
            : { ...m, inParty: false, partySlot: null };
        }
        return m;
      });
      return { state: { ...state, monsters, updatedAt: Date.now() } };
    }

    if (type === "heal_campfire") {
      return {
        state: {
          ...state,
          ...(action.blackout ? resetFieldPosition(state) : {}),
          monsters: state.monsters.map((m) => ({ ...m, hp: m.maxHp })),
          updatedAt: Date.now(),
        },
      };
    }

    if (type === "award_battle_xp") {
      const partyHp = action.partyHp as Record<string, number> | undefined;
      const participantIds = Array.isArray(action.participantIds)
        ? action.participantIds.filter((id): id is string => typeof id === "string" && id.length > 0)
        : undefined;
      const { monsters, meta } = applyBattleXpSplit(state, {
        leadMonsterId: String(action.leadMonsterId ?? ""),
        participantIds,
        opponent: action.opponent as BattleOpponent | undefined,
        trainer: true,
        xpGain: Math.max(0, Number(action.xpGain ?? 0)),
        partyHp,
      });
      return {
        state: {
          ...state,
          monsters,
          updatedAt: Date.now(),
        },
        meta: { ...meta },
      };
    }

    if (type === "battle_victory") {
      const partyHp = action.partyHp as Record<string, number> | undefined;
      const participantIds = Array.isArray(action.participantIds)
        ? action.participantIds.filter((id): id is string => typeof id === "string" && id.length > 0)
        : undefined;
      const { monsters, meta } = applyBattleXpSplit(state, {
        leadMonsterId: String(action.leadMonsterId ?? ""),
        participantIds,
        opponent: action.opponent as BattleOpponent | undefined,
        trainer: false,
        xpGain: Math.max(0, Number(action.xpGain ?? 16)),
        partyHp,
      });
      return {
        state: {
          ...state,
          battlesWon: state.battlesWon + 1,
          orbs: state.orbs + Number(action.orbReward ?? 0),
          monsters,
          updatedAt: Date.now(),
        },
        meta: { ...meta },
      };
    }

    if (type === "sync_hp") {
      const partyHp = (action.partyHp ?? {}) as Record<string, number>;
      return {
        state: {
          ...state,
          orbs: Math.max(0, state.orbs + Number(action.orbsDelta ?? 0)),
          monsters: state.monsters.map((m) =>
            partyHp[m.id] !== undefined ? { ...m, hp: Math.max(0, partyHp[m.id]) } : m,
          ),
          updatedAt: Date.now(),
        },
      };
    }

    if (type === "open_chest") {
      const cid = String(action.chestId);
      if (state.chestsOpened.includes(cid)) return { state };
      if (undefeatedChestGuard(cid, state.defeatedTrainers)) return { state, meta: { locked: true } };
      return {
        state: {
          ...state,
          orbs: state.orbs + Number(action.orbReward ?? 3),
          xpBerries: state.xpBerries + Number(action.berryReward ?? 1),
          coins: state.coins + Number(action.coinReward ?? 25),
          chestsOpened: [...state.chestsOpened, cid],
          updatedAt: Date.now(),
        },
      };
    }

    if (type === "use_berry" && state.xpBerries > 0) {
      let leveledUp = false;
      let newLevel = 1;
      let xpGain = 0;
      let learnedMoves: MonsterMove[] = [];
      let pendingMovesToLearn: MonsterMove[] = [];
      let pendingEvolution: PendingEvolution | null = null;
      const monsters = state.monsters.map((m) => {
        if (m.id !== action.monsterId) return m;
        xpGain = xpBerryAmount(m.level);
        const r = applyMonsterXp(m, xpGain);
        leveledUp = r.leveledUp;
        newLevel = r.newLevel;
        learnedMoves = r.learnedMoves;
        pendingMovesToLearn = r.pendingMovesToLearn;
        if (r.leveledUp) {
          pendingEvolution = getPendingEvolution(r.monster);
        }
        return r.monster;
      });
      return {
        state: { ...state, xpBerries: state.xpBerries - 1, monsters, updatedAt: Date.now() },
        meta: {
          xpGain,
          leveledUp,
          newLevel,
          learnedMoves,
          pendingMovesToLearn,
          pendingEvolution,
        },
      };
    }

    if (type === "use_tonic") {
      return useTonic(state, UseTonicActionSchema.parse(action));
    }

    if (type === "defeat_trainer") {
      const trainerId = String(action.trainerId);
      const alreadyDefeated = state.defeatedTrainers.includes(trainerId);
      const partyHp = action.partyHp as Record<string, number> | undefined;
      const participantIds = Array.isArray(action.participantIds)
        ? action.participantIds.filter((id): id is string => typeof id === "string" && id.length > 0)
        : undefined;
      const { monsters, meta: xpMeta } = applyBattleXpSplit(state, {
        leadMonsterId: String(action.leadMonsterId ?? ""),
        participantIds,
        opponent: action.opponent as BattleOpponent | undefined,
        trainer: true,
        xpGain: action.xpGain !== undefined ? Math.max(0, Number(action.xpGain)) : 0,
        partyHp,
      });
      const badgeId = action.badgeId ? String(action.badgeId) : undefined;
      const setsFlag = action.setsFlag ? String(action.setsFlag) : undefined;
      const coinsEarned = alreadyDefeated ? 0 : Number(action.coinReward ?? 40);
      const earnedBadge = badgeId && !state.badges.includes(badgeId) ? badgeId : null;
      return {
        state: {
          ...state,
          battlesWon: state.battlesWon + 1,
          coins: state.coins + coinsEarned,
          defeatedTrainers: alreadyDefeated
            ? state.defeatedTrainers
            : [...state.defeatedTrainers, trainerId],
          badges: earnedBadge ? [...state.badges, earnedBadge] : state.badges,
          storyFlags:
            setsFlag && !state.storyFlags.includes(setsFlag)
              ? [...state.storyFlags, setsFlag]
              : state.storyFlags,
          monsters,
          updatedAt: Date.now(),
        },
        meta: {
          ...xpMeta,
          coinReward: coinsEarned,
          earnedBadge,
          alreadyDefeated,
        },
      };
    }

    if (type === "set_flag") {
      const flagId = String(action.flagId);
      if (state.storyFlags.includes(flagId)) return { state, meta: { alreadySet: true } };
      return {
        state: { ...state, storyFlags: [...state.storyFlags, flagId], updatedAt: Date.now() },
        meta: { flagId },
      };
    }

    if (type === "craft") {
      return craftItem(state, action.recipe as RecipeId, Number(action.revision));
    }
    if (type === "collect_item") {
      const itemId = String(action.itemId);
      if (state.collectedItems.includes(itemId)) return { state, meta: { alreadyCollected: true } };
      return {
        state: { ...state, collectedItems: [...state.collectedItems, itemId], updatedAt: Date.now() },
        meta: { itemId },
      };
    }

    if (type === "claim_quest") {
      const questId = String(action.questId);
      if (state.claimedQuests.includes(questId)) return { state, meta: { alreadyClaimed: true } };
      let rewardCoins = 0;
      let rewardOrbs = 0;
      let rewardBerries = 0;
      let rewardTonics = 0;
      let matchedId: string | null = null;
      if (questId.startsWith("daily:")) {
        const parts = questId.split(":");
        const dq = DAILY_VILLAGER_QUESTS.find((d) => d.questKey === parts[2]);
        if (dq && /^\d{4}-\d{2}-\d{2}$/.test(parts[1] ?? "")) {
          matchedId = questId;
          rewardCoins = dq.rewardCoins;
          rewardOrbs = dq.rewardOrbs ?? 0;
          rewardBerries = dq.rewardBerries ?? 0;
          rewardTonics = dq.rewardTonics ?? 0;
        }
      } else {
        const quest = WILDREACH_QUESTS.find((q) => q.id === questId);
        if (quest) {
          matchedId = quest.id;
          rewardCoins = quest.rewardCoins;
          rewardOrbs = quest.rewardOrbs ?? 0;
          rewardBerries = quest.rewardBerries ?? 0;
          rewardTonics = quest.rewardTonics ?? 0;
        }
      }
      if (!matchedId) return { state, meta: { notFound: true } };
      return {
        state: {
          ...state,
          coins: state.coins + rewardCoins,
          orbs: state.orbs + rewardOrbs,
          xpBerries: state.xpBerries + rewardBerries,
          tonics: state.tonics + rewardTonics,
          claimedQuests: [...state.claimedQuests, matchedId],
          updatedAt: Date.now(),
        },
        meta: {
          questId: matchedId,
          rewardCoins,
          rewardOrbs,
          rewardBerries,
          rewardTonics,
        },
      };
    }

    if (type === "buy_item") {
      return buyShopItem(state, action.itemId as ShopItemDef["id"]);
    }

    if (type === "learn_move") {
      const monsterId = String(action.monsterId);
      const newMoveId = String(action.newMoveId);
      const replaceMoveId = action.replaceMoveId ? String(action.replaceMoveId) : undefined;
      const monsters = state.monsters.map((m) =>
        m.id === monsterId ? replaceMonsterMove(m, newMoveId, replaceMoveId) : m,
      );
      return {
        state: { ...state, monsters, updatedAt: Date.now() },
        meta: { learnedMoveId: newMoveId },
      };
    }

    if (type === "evolve_monster") {
      const monsterId = String(action.monsterId);
      const target = state.monsters.find((m) => m.id === monsterId);
      if (!target) return { state, meta: { evolved: false } };
      const r = evolveMonster(target);
      if (!r.evolved) return { state, meta: { evolved: false } };
      const monsters = state.monsters.map((m) =>
        m.id === target.id ? r.monster : m,
      );
      const discoveredSpecies = state.discoveredSpecies.includes(r.toSpeciesId)
        ? state.discoveredSpecies
        : [...state.discoveredSpecies, r.toSpeciesId];
      return {
        state: { ...state, discoveredSpecies, monsters, updatedAt: Date.now() },
        meta: {
          evolved: true,
          monsterId: target.id,
          fromSpeciesId: r.fromSpeciesId,
          toSpeciesId: r.toSpeciesId,
          statGains: r.statGains,
          learnedMoves: r.learnedMoves,
          pendingMovesToLearn: r.pendingMovesToLearn,
        },
      };
    }

    if (type === "set_zone") {
      const zoneId: PlayableZoneId =
        action.zoneId === "c1_starfall_citadel"
          ? "c1_starfall_citadel"
          : action.zoneId === "r5_frostspire"
            ? "r5_frostspire"
            : action.zoneId === "r4_cindersteppe"
              ? "r4_cindersteppe"
              : action.zoneId === "r3_canopy"
                ? "r3_canopy"
                : action.zoneId === "r2_driftglass"
                  ? "r2_driftglass"
                  : "r1_sunmeadow";
      return {
        state: { ...state, ...resetFieldPosition(state), currentZoneId: zoneId, updatedAt: Date.now() },
      };
    }

    return { state };
  }

  /** Fetch the next adaptive math problem for the active kid profile. */
  async nextProblem(lastOutcome?: "right" | "wrong"): Promise<Problem> {
    const outcome = lastOutcome ?? this.lastOutcome;
    if (outcome === "right" && this.nextRight) {
      const p = this.nextRight;
      this.nextRight = null;
      this.nextWrong = null;
      void this.prefetchBranches(p);
      return p;
    }
    if (outcome === "wrong" && this.nextWrong) {
      const p = this.nextWrong;
      this.nextRight = null;
      this.nextWrong = null;
      void this.prefetchBranches(p);
      return p;
    }

    try {
      const p = await fetchJson<Problem>("/tutor/first", {
        method: "POST",
        body: JSON.stringify({ profileId: this.profileId }),
      });
      this.online = true;
      void this.prefetchBranches(p);
      return p;
    } catch {
      this.online = false;
      return makeOfflineProblem(this.gradeBand);
    }
  }

  private async prefetchBranches(current: Problem): Promise<void> {
    if (!this.online) return;
    try {
      const b = await fetchJson<{ right: Problem; wrong: Problem }>(
        "/tutor/branches",
        {
          method: "POST",
          body: JSON.stringify({ profileId: this.profileId, current }),
        },
        7000,
      );
      this.nextRight = b.right;
      this.nextWrong = b.wrong;
    } catch {
      /* nextProblem will fall back cleanly */
    }
  }

  async recordAttempt(
    problem: Problem,
    correct: boolean,
    solveMs: number,
    aided = false,
    extra?: { assistLevel?: 0 | 1 | 2 | 3; itemKind?: ItemKind },
  ): Promise<void> {
    this.lastOutcome = correct ? "right" : "wrong";
    if (!this.online) return;
    const assistLevel = extra?.assistLevel ?? (aided ? 1 : 0);
    const itemKind = extra?.itemKind ?? problem.itemKind;
    try {
      await fetchJson("/tutor/attempt", {
        method: "POST",
        body: JSON.stringify({
          profileId: this.profileId,
          problemId: problem.id,
          skill: problem.skill,
          topicId: problem.topicId,
          correct,
          solveMs: Math.max(0, Math.round(solveMs)),
          difficulty: problem.difficulty,
          aided,
          assistLevel,
          ...(itemKind ? { itemKind } : {}),
        }),
      });
    } catch {
      /* non-fatal */
    }
  }

  async ackDemo(profileId: string, topicId: string): Promise<{ ok: true }> {
    if (!this.online) return { ok: true };
    try {
      const res = await fetchJson<{ ok: true }>(
        "/tutor/demo/ack",
        {
          method: "POST",
          body: JSON.stringify({ profileId, topicId }),
        },
        5000,
      );
      this.online = true;
      return res;
    } catch {
      return { ok: true };
    }
  }

  async getDiagramStatus(diagramKey: string): Promise<DiagramStatusResponse | null> {
    try {
      const res = await fetchJson<DiagramStatusResponse>(
        `/diagrams/${encodeURIComponent(diagramKey)}/status`,
        undefined,
        5000,
      );
      this.online = true;
      return res;
    } catch {
      return null;
    }
  }

  async regenerateTopicDiagram(
    topicId: string,
    graphId?: string,
  ): Promise<DiagramStatusResponse | null> {
    try {
      const res = await fetchJson<DiagramStatusResponse>(
        `/diagrams/${encodeURIComponent(topicId)}/regenerate`,
        {
          method: "POST",
          body: JSON.stringify({
            ...(graphId ? { graphId } : {}),
            profileId: this.profileId,
          }),
        },
        15_000,
      );
      this.online = true;
      return res;
    } catch {
      return null;
    }
  }

  async fetchTopicPlate(
    graphId: string,
    topicId: string,
  ): Promise<TopicPlateResponse | null> {
    try {
      const res = await fetchJson<TopicPlateResponse>(
        `/graphs/${encodeURIComponent(graphId)}/topics/${encodeURIComponent(topicId)}/plate`,
        undefined,
        6000,
      );
      this.online = true;
      return res;
    } catch {
      return null;
    }
  }

  async fetchDemo(topicId: string): Promise<TutorDemo | null> {
    if (!this.online) return null;
    try {
      return await fetchJson<TutorDemo>(
        "/tutor/demo",
        {
          method: "POST",
          body: JSON.stringify({ profileId: this.profileId, topicId }),
        },
        12000,
      );
    } catch {
      return null;
    }
  }

  async fetchExplain(problem: Problem): Promise<string | null> {
    if (!this.online) return null;
    try {
      const res = await fetchJson<{ text: string }>(
        "/tutor/explain",
        {
          method: "POST",
          body: JSON.stringify({ profileId: this.profileId, problem }),
        },
        12000,
      );
      return res.text;
    } catch {
      return null;
    }
  }

  async fetchWalkthrough(problem: Problem): Promise<string | null> {
    if (!this.online) return null;
    try {
      const res = await fetchJson<{ text: string }>(
        "/tutor/walkthrough",
        {
          method: "POST",
          body: JSON.stringify({ profileId: this.profileId, problem }),
        },
        12000,
      );
      return res.text;
    } catch {
      return null;
    }
  }

  async recordSkip(problem: Problem): Promise<void> {
    this.lastOutcome = "wrong";
    if (!this.online) return;
    try {
      await fetchJson("/tutor/skip", {
        method: "POST",
        body: JSON.stringify({
          profileId: this.profileId,
          problemId: problem.id,
          skill: problem.skill,
          topicId: problem.topicId,
          difficulty: problem.difficulty,
        }),
      });
    } catch {
      /* non-fatal */
    }
  }

  async fetchPlacementStatus(profileId: string): Promise<{ needed: boolean }> {
    try {
      const res = await fetchJson<{ needed: boolean }>(
        `/tutor/placement/status?profileId=${encodeURIComponent(profileId)}`,
      );
      this.online = true;
      return { needed: Boolean(res.needed) };
    } catch {
      return { needed: false };
    }
  }

  async nextPlacementQuestion(
    profileId: string,
    history: PlacementAnswerRecord[],
    familiarity?: "beginner" | "intermediate" | "experienced",
  ): Promise<PlacementNextResponse | null> {
    try {
      const res = await fetchJson<PlacementNextResponse>(
        "/tutor/placement/next",
        {
          method: "POST",
          body: JSON.stringify({
            profileId,
            history,
            ...(familiarity ? { familiarity } : {}),
          }),
        },
        8000,
      );
      this.online = true;
      return res;
    } catch {
      return null;
    }
  }

  async completePlacement(
    profileId: string,
    history: PlacementAnswerRecord[],
    forceRung?: number,
  ): Promise<{ applied: boolean; summary: PlacementSummary } | null> {
    try {
      const payload: {
        profileId: string;
        history: PlacementAnswerRecord[];
        forceRung?: number;
      } = { profileId, history };
      if (forceRung !== undefined) payload.forceRung = forceRung;
      const res = await fetchJson<{ applied: boolean; summary: PlacementSummary }>(
        "/tutor/placement/complete",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        8000,
      );
      this.online = true;
      return res;
    } catch {
      return null;
    }
  }

  async checkWorkshop(profileId: string): Promise<WorkshopCheckResponse> {
    try {
      const res = await fetchJson<WorkshopCheckResponse>(
        `/tutor/workshop/check?profileId=${encodeURIComponent(profileId)}`,
        undefined,
        6000,
      );
      this.online = true;
      return res;
    } catch {
      return {
        shouldInvite: false,
        recommendedTopic: null,
        topics: [],
      };
    }
  }

  async fetchWorkshopLesson(
    req: WorkshopLessonRequest,
  ): Promise<WorkshopLesson> {
    const res = await fetchJson<WorkshopLesson>(
      "/tutor/workshop/lesson",
      {
        method: "POST",
        body: JSON.stringify(req),
      },
      15000,
    );
    this.online = true;
    return res;
  }

  async fetchWorkshopCoach(
    req: WorkshopCoachRequest,
  ): Promise<WorkshopCoachResponse> {
    try {
      const res = await fetchJson<WorkshopCoachResponse>(
        "/tutor/workshop/coach",
        {
          method: "POST",
          body: JSON.stringify(req),
        },
        7000,
      );
      this.online = true;
      return res;
    } catch {
      const answerDisp = formatCorrectAnswer({
        answer: req.answer,
        answerText: req.answerText,
        input: req.input,
      });
      if (req.missCount >= 3) {
        return {
          revealed: true,
          text: `No worries, let's do this piece together! The answer here is ${answerDisp}. Go ahead and put in ${answerDisp}!`,
        };
      }
      return {
        revealed: false,
        text: `Good try! Take another look at the Wildlings and the chalkboard, then try one more time.`,
      };
    }
  }

  async dismissWorkshop(profileId: string, topicId: string): Promise<void> {
    try {
      await fetchJson(
        "/tutor/workshop/dismiss",
        {
          method: "POST",
          body: JSON.stringify({ profileId, topicId }),
        },
        5000,
      );
    } catch {
      /* non-fatal */
    }
  }

  async completeWorkshop(
    profileId: string,
    topicId: string,
    roundsCompleted: number,
    youDoResults?: WorkshopYouDoResult[],
  ): Promise<WorkshopCompleteResponse> {
    try {
      const res = await fetchJson<WorkshopCompleteResponse>(
        "/tutor/workshop/complete",
        {
          method: "POST",
          body: JSON.stringify({
            profileId,
            topicId,
            roundsCompleted,
            ...(youDoResults && youDoResults.length > 0 ? { youDoResults } : {}),
          }),
        },
        8000,
      );
      this.online = true;
      return res;
    } catch {
      return {
        ok: true,
        reward: {
          xpBerries: 2,
          captureOrbs: 1,
          partnerXp: 25,
        },
      };
    }
  }

  applyLocalWorkshopReward(
    state: MonsterSaveState,
    reward: WorkshopCompleteResponse["reward"],
  ): MonsterSaveState {
    const lead =
      getPartyMonsters(state)[0] ?? state.monsters[0] ?? null;
    const monsters = state.monsters.map((m) => {
      if (lead && m.id === lead.id && reward.partnerXp > 0) {
        return applyMonsterXp(m, reward.partnerXp).monster;
      }
      return m;
    });
    const next: MonsterSaveState = {
      ...state,
      xpBerries: state.xpBerries + reward.xpBerries,
      orbs: state.orbs + reward.captureOrbs,
      monsters,
      updatedAt: Date.now(),
    };
    writeLocalSave(next);
    return next;
  }

  stopSpeech(): void {
    this.speechSeq += 1;
    this.speechAbort?.abort();
    this.speechAbort = null;
    if (this.currentAudio) {
      const audio = this.currentAudio;
      this.currentAudio = null;
      audio.onended = null;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        /* ignore media reset errors */
      }
    }
    if (this.currentAudioUrl) {
      const url = this.currentAudioUrl;
      this.currentAudioUrl = null;
      URL.revokeObjectURL(url);
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  async speakText(text: string, opts?: { speed?: number }): Promise<void> {
    this.stopSpeech();
    const seq = this.speechSeq;
    const rawSpeed = opts?.speed ?? this.getVoicePrefs().speed;
    const speed = Math.min(1.5, Math.max(0.75, Number.isFinite(rawSpeed) ? rawSpeed : 1.0));
    const controller = new AbortController();
    this.speechAbort = controller;
    try {
      const res = await fetch(`${apiBase()}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, speed }),
        signal: controller.signal,
      });
      if (seq !== this.speechSeq) return;
      if (!res.ok) throw new Error("tts unavailable");
      const blob = await res.blob();
      if (seq !== this.speechSeq) return;
      if (this.speechAbort === controller) {
        this.speechAbort = null;
      }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      this.currentAudio = audio;
      this.currentAudioUrl = url;
      const donePromise = new Promise<void>((resolveDone) => {
        let settled = false;
        const settle = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(guard);
          URL.revokeObjectURL(url);
          if (this.currentAudio === audio) {
            this.currentAudio = null;
          }
          if (this.currentAudioUrl === url) {
            this.currentAudioUrl = null;
          }
          resolveDone();
        };
        const guard = window.setTimeout(settle, 12000);
        audio.onended = settle;
        audio.onerror = settle;
        audio.onpause = () => {
          if (seq !== this.speechSeq) settle();
        };
      });
      await audio.play();
      if (seq !== this.speechSeq) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          /* ignore */
        }
        return;
      }
      await donePromise;
    } catch {
      if (this.speechAbort === controller) {
        this.speechAbort = null;
      }
      if (seq !== this.speechSeq) return;
      if (this.currentAudio) {
        const audio = this.currentAudio;
        this.currentAudio = null;
        audio.onended = null;
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          /* ignore */
        }
      }
      if (this.currentAudioUrl) {
        const url = this.currentAudioUrl;
        this.currentAudioUrl = null;
        URL.revokeObjectURL(url);
      }
      // Fallback to browser SpeechSynthesis if available
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        await new Promise<void>((resolveSynth) => {
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(guard);
            resolveSynth();
          };
          const guard = window.setTimeout(done, 8000);
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          u.rate = Math.min(1.6, Math.max(0.7, 0.92 * speed));
          u.onend = done;
          u.onerror = done;
          window.speechSynthesis.speak(u);
        });
      }
    }
  }
}

export { MONSTER_SPECIES };
