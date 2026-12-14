import {
  MAX_PARTY_SIZE,
  MONSTER_SPECIES,
  applyMonsterXp,
  createOwnedMonster,
  getPartyMonsters,
  type CloakColorId,
  type GradeBand,
  type MonsterMove,
  type MonsterProfile,
  type MonsterSaveState,
  type MonsterSpeciesId,
  type Problem,
} from "@institute/shared";

const LOCAL_PROFILES_KEY = "institute_wilds_profiles_v1";
const LOCAL_SAVE_PREFIX = "institute_wilds_save_v1_";

function apiBase(): string {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  if (env?.VITE_API_URL) return env.VITE_API_URL.replace(/\/$/, "");
  if (typeof window !== "undefined") {
    const host = window.location.hostname || "127.0.0.1";
    if (window.location.port === "8787") return "";
    return `http://${host}:8787`;
  }
  return "http://127.0.0.1:8787";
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
    return raw ? (JSON.parse(raw) as MonsterSaveState) : null;
  } catch {
    return null;
  }
}

function writeLocalSave(state: MonsterSaveState) {
  try {
    localStorage.setItem(`${LOCAL_SAVE_PREFIX}${state.profileId}`, JSON.stringify(state));
    const list = readLocalProfiles();
    const party = getPartyMonsters(state);
    const entry: MonsterProfile = {
      profileId: state.profileId,
      name: state.name,
      cloakColor: state.cloakColor,
      gradeBand: state.gradeBand,
      createdAt: list.find((p) => p.profileId === state.profileId)?.createdAt ?? Date.now(),
      starterChosen: state.starterChosen,
      monsterCount: state.monsters.length,
      leadSpeciesId: party[0]?.speciesId ?? state.monsters[0]?.speciesId ?? null,
    };
    const next = list.some((p) => p.profileId === state.profileId)
      ? list.map((p) => (p.profileId === state.profileId ? entry : p))
      : [...list, entry];
    writeLocalProfiles(next);
  } catch {
    /* ignore */
  }
}

export class MathGateClient {
  online = true;
  private profileId = "default";
  private gradeBand: GradeBand = "k1";
  private nextRight: Problem | null = null;
  private nextWrong: Problem | null = null;
  private currentAudio: HTMLAudioElement | null = null;

  setProfile(profileId: string, gradeBand: GradeBand) {
    this.profileId = profileId;
    this.gradeBand = gradeBand;
    this.nextRight = null;
    this.nextWrong = null;
  }

  getParentDashboardUrl(): string {
    return `${apiBase()}/journal?profileId=${encodeURIComponent(this.profileId)}`;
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
  }): Promise<{ profile: MonsterProfile; state: MonsterSaveState }> {
    try {
      const res = await fetchJson<{ profile: MonsterProfile; state: MonsterSaveState }>(
        "/monsters/profiles",
        { method: "POST", body: JSON.stringify(input) },
      );
      this.online = true;
      writeLocalSave(res.state);
      return res;
    } catch {
      this.online = false;
      const slug =
        input.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "tamer";
      const profileId = `${slug}-${Math.random().toString(36).slice(2, 5)}`;
      const state: MonsterSaveState = {
        profileId,
        name: input.name.trim() || "Tamer",
        cloakColor: input.cloakColor,
        gradeBand: input.gradeBand,
        starterChosen: false,
        orbs: 10,
        xpBerries: 2,
        battlesWon: 0,
        chestsOpened: [],
        discoveredSpecies: [],
        monsters: [],
        updatedAt: Date.now(),
      };
      writeLocalSave(state);
      const profile: MonsterProfile = {
        profileId,
        name: state.name,
        cloakColor: state.cloakColor,
        gradeBand: state.gradeBand,
        createdAt: Date.now(),
        starterChosen: false,
        monsterCount: 0,
        leadSpeciesId: null,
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
      writeLocalSave(res.state);
      return res.state;
    } catch {
      this.online = false;
      const cached = readLocalSave(profileId);
      if (cached) return cached;
      const fallback: MonsterSaveState = {
        profileId,
        name: profileId === "default" ? "Explorer" : profileId,
        cloakColor: "sage",
        gradeBand: "k1",
        starterChosen: false,
        orbs: 10,
        xpBerries: 2,
        battlesWon: 0,
        chestsOpened: [],
        discoveredSpecies: [],
        monsters: [],
        updatedAt: Date.now(),
      };
      writeLocalSave(fallback);
      return fallback;
    }
  }

  async sendAction(
    current: MonsterSaveState,
    action: Record<string, unknown>,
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
      const freeSlot =
        Array.from({ length: MAX_PARTY_SIZE }, (_, i) => i).find(
          (s) => !used.has(s),
        ) ?? null;
      const mon = createOwnedMonster(sp, Number(action.level ?? 2), idGen(sp), {
        nickname: action.nickname as string | undefined,
        inParty: freeSlot !== null,
        partySlot: freeSlot,
      });
      return {
        state: {
          ...state,
          orbs: action.usedOrb === false ? state.orbs : Math.max(0, state.orbs - 1),
          discoveredSpecies: state.discoveredSpecies.includes(sp)
            ? state.discoveredSpecies
            : [...state.discoveredSpecies, sp],
          monsters: [...state.monsters, mon],
          updatedAt: Date.now(),
        },
        meta: { monster: mon },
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
          orbs: Math.max(state.orbs, 6),
          monsters: state.monsters.map((m) => ({ ...m, hp: m.maxHp })),
          updatedAt: Date.now(),
        },
      };
    }

    if (type === "battle_victory") {
      const partyHp = (action.partyHp ?? {}) as Record<string, number>;
      let leveledUp = false;
      let oldLevel = 1;
      let newLevel = 1;
      let statGains = { maxHp: 0, attack: 0, defense: 0, speed: 0 };
      let learnedMoves: MonsterMove[] = [];
      const monsters = state.monsters.map((m) => {
        const base =
          partyHp[m.id] !== undefined ? { ...m, hp: Math.max(0, partyHp[m.id]) } : m;
        if (m.id === action.leadMonsterId) {
          const r = applyMonsterXp(base, Number(action.xpGain ?? 16));
          leveledUp = r.leveledUp;
          oldLevel = r.oldLevel;
          newLevel = r.newLevel;
          statGains = r.statGains;
          learnedMoves = r.learnedMoves;
          return r.monster;
        }
        return base;
      });
      return {
        state: {
          ...state,
          battlesWon: state.battlesWon + 1,
          orbs: state.orbs + Number(action.orbReward ?? 1),
          monsters,
          updatedAt: Date.now(),
        },
        meta: { leveledUp, oldLevel, newLevel, statGains, learnedMoves },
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
          chestsOpened: [...state.chestsOpened, cid],
          updatedAt: Date.now(),
        },
      };
    }

    if (type === "use_berry" && state.xpBerries > 0) {
      let leveledUp = false;
      let newLevel = 1;
      const monsters = state.monsters.map((m) => {
        if (m.id !== action.monsterId) return m;
        const r = applyMonsterXp(m, 22);
        leveledUp = r.leveledUp;
        newLevel = r.newLevel;
        return r.monster;
      });
      return {
        state: { ...state, xpBerries: state.xpBerries - 1, monsters, updatedAt: Date.now() },
        meta: { leveledUp, newLevel },
      };
    }

    return { state };
  }

  /** Fetch the next adaptive math problem for the active kid profile. */
  async nextProblem(lastOutcome?: "right" | "wrong"): Promise<Problem> {
    if (lastOutcome === "right" && this.nextRight) {
      const p = this.nextRight;
      this.nextRight = null;
      this.nextWrong = null;
      void this.prefetchBranches(p);
      return p;
    }
    if (lastOutcome === "wrong" && this.nextWrong) {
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

  async recordAttempt(problem: Problem, correct: boolean, solveMs: number): Promise<void> {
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
        }),
      });
    } catch {
      /* non-fatal */
    }
  }

  async speakText(text: string): Promise<void> {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }
    try {
      const res = await fetch(`${apiBase()}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error("tts unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      this.currentAudio = audio;
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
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
