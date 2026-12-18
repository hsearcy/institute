import {
  DAILY_VILLAGER_QUESTS,
  MAX_PARTY_SIZE,
  MONSTER_SPECIES,
  PIPPA_SHOP_ITEMS,
  WILDREACH_QUESTS,
  applyMonsterXp,
  createOwnedMonster,
  evolveMonster,
  getPartyMonsters,
  getPendingEvolution,
  normalizeMonsterSave,
  replaceMonsterMove,
  type CloakColorId,
  type GradeBand,
  type MonsterMove,
  type MonsterProfile,
  type MonsterSaveState,
  type MonsterSpeciesId,
  type OwnedMonster,
  type PendingEvolution,
  type PlayerGender,
  type PlayableZoneId,
  type Problem,
  type State,
  type TopicTimeline,
} from "@institute/shared";
import type { Mastery } from "../rpg/tutor";

const LOCAL_PROFILES_KEY = "institute_wilds_profiles_v1";
const LOCAL_SAVE_PREFIX = "institute_wilds_save_v1_";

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
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// Local offline math problem fallback if the Institute server isn't running
function makeOfflineProblem(gradeBand: GradeBand): Problem {
  const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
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

function writeLocalSave(state: MonsterSaveState) {
  try {
    const normalized = normalizeMonsterSave(state);
    localStorage.setItem(`${LOCAL_SAVE_PREFIX}${normalized.profileId}`, JSON.stringify(normalized));
    const list = readLocalProfiles();
    const party = getPartyMonsters(normalized);
    const entry: MonsterProfile = {
      profileId: normalized.profileId,
      name: normalized.name,
      cloakColor: normalized.cloakColor,
      gradeBand: normalized.gradeBand,
      gender: normalized.gender,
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
  example: { prompt: string; spoken: string; answer: number; hint?: string };
  script: string;
}

export interface BattleXpAwardEntry {
  monsterId: string;
  xpGain: number;
  leveledUp: boolean;
  oldLevel: number;
  newLevel: number;
  statGains: { maxHp: number; attack: number; defense: number; speed: number };
  learnedMoves: MonsterMove[];
  pendingMovesToLearn: MonsterMove[];
  pendingEvolution: PendingEvolution | null;
}

export interface BattleXpSplitMeta {
  leveledUp: boolean;
  oldLevel: number;
  newLevel: number;
  statGains: { maxHp: number; attack: number; defense: number; speed: number };
  learnedMoves: MonsterMove[];
  pendingMovesToLearn: MonsterMove[];
  pendingEvolution: PendingEvolution | null;
  xpAwards: BattleXpAwardEntry[];
  perMonsterXp: number;
}

export type MonsterAction =
  | { type: "pick_starter"; speciesId: MonsterSpeciesId; nickname?: string }
  | {
      type: "catch";
      speciesId: MonsterSpeciesId;
      level?: number;
      nickname?: string;
      usedOrb?: boolean;
      sendToCamp?: boolean;
    }
  | { type: "nickname"; monsterId: string; nickname: string }
  | { type: "set_lead"; monsterId: string }
  | { type: "swap_party"; monsterId: string; slot: number | null }
  | { type: "heal_campfire" }
  | {
      type: "award_battle_xp";
      leadMonsterId: string;
      participantIds?: string[];
      xpGain: number;
      partyHp?: Record<string, number>;
    }
  | {
      type: "battle_victory";
      leadMonsterId: string;
      participantIds?: string[];
      xpGain: number;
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
  | { type: "use_tonic"; monsterId: string }
  | {
      type: "defeat_trainer";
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
  | { type: "claim_quest"; questId: string }
  | { type: "buy_item"; itemId: "orb_pack" | "tonic" | "xp_berry" }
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

function applyBattleXpSplit(
  state: MonsterSaveState,
  opts: {
    leadMonsterId: string;
    participantIds?: string[];
    xpGain: number;
    partyHp?: Record<string, number>;
  },
): { monsters: OwnedMonster[]; meta: BattleXpSplitMeta } {
  const syncedMonsters = state.monsters.map((m) => {
    const syncedHp =
      opts.partyHp && opts.partyHp[m.id] !== undefined
        ? Math.max(0, Math.min(m.maxHp, opts.partyHp[m.id]))
        : m.hp;
    return { ...m, hp: syncedHp };
  });

  const monsterById = new Map(syncedMonsters.map((m) => [m.id, m]));
  const requestedIds =
    opts.participantIds && opts.participantIds.length > 0
      ? opts.participantIds
      : [opts.leadMonsterId];
  const uniqueIds = Array.from(new Set(requestedIds));
  let eligibleIds = uniqueIds.filter((id) => {
    const mon = monsterById.get(id);
    return mon !== undefined && mon.hp > 0;
  });
  if (eligibleIds.length === 0 && monsterById.has(opts.leadMonsterId)) {
    eligibleIds = [opts.leadMonsterId];
  }

  const splitXp =
    opts.xpGain > 0 && eligibleIds.length > 0
      ? Math.max(1, Math.ceil(opts.xpGain / eligibleIds.length))
      : 0;

  const updatedById = new Map<string, OwnedMonster>();
  const xpAwards: BattleXpAwardEntry[] = [];

  for (const id of eligibleIds) {
    const base = monsterById.get(id);
    if (!base) continue;
    const r = applyMonsterXp(base, splitXp);
    const pendingEvolution = r.leveledUp ? getPendingEvolution(r.monster) : null;
    updatedById.set(id, r.monster);
    xpAwards.push({
      monsterId: id,
      xpGain: splitXp,
      leveledUp: r.leveledUp,
      oldLevel: r.oldLevel,
      newLevel: r.newLevel,
      statGains: r.statGains,
      learnedMoves: r.learnedMoves,
      pendingMovesToLearn: r.pendingMovesToLearn,
      pendingEvolution,
    });
  }

  const monsters = syncedMonsters.map((m) => updatedById.get(m.id) ?? m);
  const primary =
    xpAwards.find((a) => a.monsterId === opts.leadMonsterId) ?? xpAwards[0];

  return {
    monsters,
    meta: {
      leveledUp: primary?.leveledUp ?? false,
      oldLevel: primary?.oldLevel ?? 1,
      newLevel: primary?.newLevel ?? 1,
      statGains: primary?.statGains ?? { maxHp: 0, attack: 0, defense: 0, speed: 0 },
      learnedMoves: primary?.learnedMoves ?? [],
      pendingMovesToLearn: primary?.pendingMovesToLearn ?? [],
      pendingEvolution: primary?.pendingEvolution ?? null,
      xpAwards,
      perMonsterXp: splitXp,
    },
  };
}

export class MathGateClient {
  online = true;
  private profileId = "default";
  private gradeBand: GradeBand = "k1";
  private nextRight: Problem | null = null;
  private nextWrong: Problem | null = null;
  private lastOutcome: "right" | "wrong" | undefined = undefined;
  private currentAudio: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private speechSeq = 0;
  private speechAbort: AbortController | null = null;

  setProfile(profileId: string, gradeBand: GradeBand) {
    this.profileId = profileId;
    this.gradeBand = gradeBand;
    this.nextRight = null;
    this.nextWrong = null;
    this.lastOutcome = undefined;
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
    const fallbackDay = new Date().toISOString().slice(0, 10);
    try {
      const st = await fetchJson<State>(
        `/state?profileId=${encodeURIComponent(profileId)}`,
      );
      this.online = true;
      const day = st.daily?.day ?? fallbackDay;
      const quests: DailyQuestItem[] = (st.quests ?? []).map((q) => ({
        key: q.key,
        label: q.label,
        progress: q.progress,
        target: q.target,
        done: Boolean(q.done),
      }));
      return { day, quests };
    } catch {
      return { day: fallbackDay, quests: [] };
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
  }): Promise<{ profile: MonsterProfile; state: MonsterSaveState }> {
    const gender: PlayerGender = input.gender === "girl" ? "girl" : "boy";
    try {
      const res = await fetchJson<{ profile: MonsterProfile; state: MonsterSaveState }>(
        "/monsters/profiles",
        { method: "POST", body: JSON.stringify({ ...input, gender }) },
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
        createdAt: Date.now(),
        starterChosen: false,
        monsterCount: 0,
        leadSpeciesId: null,
        badgesCount: 0,
      };
      return { profile, state };
    }
  }

  async loadState(profileId: string): Promise<MonsterSaveState> {
    try {
      const res = await fetchJson<{ state: MonsterSaveState }>(
        `/monsters/state?profileId=${encodeURIComponent(profileId)}`,
      );
      this.online = true;
      const normalized = normalizeMonsterSave(res.state);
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
    const payload = { ...action, profileId: current.profileId };
    try {
      const res = await fetchJson<{ state: MonsterSaveState; meta?: Record<string, unknown> }>(
        "/monsters/action",
        { method: "POST", body: JSON.stringify(payload) },
      );
      this.online = true;
      writeLocalSave(res.state);
      return res;
    } catch {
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
      const used = new Set(getPartyMonsters(state).map((m) => m.partySlot));
      const freeSlot = action.sendToCamp ? null :
        Array.from({ length: MAX_PARTY_SIZE }, (_, i) => i).find(
          (s) => !used.has(s),
        ) ?? null;
      const mon = createOwnedMonster(sp, Number(action.level ?? 2), idGen(sp), {
        nickname: action.nickname as string | undefined,
        inParty: freeSlot !== null,
        partySlot: freeSlot,
      });
      let leadLeveledUp = false;
      let leadPendingEvolution: PendingEvolution | null = null;
      const updatedMonsters = state.monsters.map((m) => {
        if (m.inParty && m.partySlot === 0) {
          const r = applyMonsterXp(m, 10);
          if (r.leveledUp) {
            leadLeveledUp = true;
            leadPendingEvolution = getPendingEvolution(r.monster);
          }
          return r.monster;
        }
        return m;
      });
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
          monster: mon,
          leadLeveledUp,
          pendingEvolution: leadPendingEvolution,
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
      let learnedMoves: MonsterMove[] = [];
      let pendingMovesToLearn: MonsterMove[] = [];
      let pendingEvolution: PendingEvolution | null = null;
      const monsters = state.monsters.map((m) => {
        if (m.id !== action.monsterId) return m;
        const r = applyMonsterXp(m, 35);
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
          leveledUp,
          newLevel,
          learnedMoves,
          pendingMovesToLearn,
          pendingEvolution,
        },
      };
    }

    if (type === "use_tonic" && state.tonics > 0) {
      let healed = false;
      const monsters = state.monsters.map((m) => {
        if (m.id !== action.monsterId || m.hp >= m.maxHp) return m;
        healed = true;
        return { ...m, hp: m.maxHp };
      });
      if (!healed) return { state, meta: { alreadyFull: true } };
      return {
        state: { ...state, tonics: state.tonics - 1, monsters, updatedAt: Date.now() },
        meta: { healed: true },
      };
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
      const item = PIPPA_SHOP_ITEMS.find((i) => i.id === action.itemId);
      if (!item || state.coins < item.priceCoins) {
        return { state, meta: { insufficientCoins: true } };
      }
      return {
        state: {
          ...state,
          coins: state.coins - item.priceCoins,
          orbs: state.orbs + (item.orbs ?? 0),
          tonics: state.tonics + (item.tonics ?? 0),
          xpBerries: state.xpBerries + (item.berries ?? 0),
          updatedAt: Date.now(),
        },
        meta: { purchased: item.id },
      };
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
        action.zoneId === "r3_canopy"
          ? "r3_canopy"
          : action.zoneId === "r2_driftglass"
            ? "r2_driftglass"
            : "r1_sunmeadow";
      return {
        state: { ...state, currentZoneId: zoneId, updatedAt: Date.now() },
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
  ): Promise<void> {
    this.lastOutcome = correct ? "right" : "wrong";
    if (!this.online) return;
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
        }),
      });
    } catch {
      /* non-fatal */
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

  async speakText(text: string): Promise<void> {
    this.stopSpeech();
    const seq = this.speechSeq;
    const controller = new AbortController();
    this.speechAbort = controller;
    try {
      const res = await fetch(`${apiBase()}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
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
      audio.onended = () => {
        URL.revokeObjectURL(url);
        if (this.currentAudio === audio) {
          this.currentAudio = null;
        }
        if (this.currentAudioUrl === url) {
          this.currentAudioUrl = null;
        }
      };
      await audio.play();
      if (seq !== this.speechSeq) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          /* ignore */
        }
      }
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
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 0.92;
        window.speechSynthesis.speak(u);
      }
    }
  }
}

export { MONSTER_SPECIES };
