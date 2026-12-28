import type { Database } from "bun:sqlite";
import { Hono } from "hono";
import { z } from "zod";
import {
  CLOAK_COLOR_IDS,
  DAILY_VILLAGER_QUESTS,
  GRADE_BANDS,
  GRADE_BAND_META,
  MAX_PARTY_SIZE,
  MONSTER_SPECIES_IDS,
  PROFILE_SOFT_DELETE_RETENTION_MS,
  TONIC_IDS,
  UseTonicActionSchema,
  FieldPositionSchema,
  resetFieldPosition,
  buyShopItem,
  useTonic,
  RECIPE_IDS,
  craftItem,
  STARTER_SPECIES_IDS,
  TOPICS,
  WILDREACH_QUESTS,
  remainingApprentices,
  TRAINERS,
  undefeatedChestGuard,
  applyMonsterXp,
  createOwnedMonster,
  evolveMonster,
  getPartyMonsters,
  getPendingEvolution,
  normalizeMonsterSave,
  replaceMonsterMove,
  topicById,
  type CloakColorId,
  type DeletedMonsterProfile,
  type GradeBand,
  type MonsterMove,
  type MonsterProfile,
  type MonsterSaveState,
  type MonsterSpeciesId,
  applyBattleXpSplit,
  xpBerryAmount,
  type PendingEvolution,
  type PlayerGender,
} from "@institute/shared";

/** Additive tables only: never modifies existing math/mastery rows. */
export function ensureMonsterSchema(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS monster_profiles (
      profile_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      cloak_color TEXT NOT NULL DEFAULT 'sage',
      grade_band TEXT NOT NULL DEFAULT 'k1',
      gender TEXT NOT NULL DEFAULT 'boy',
      curriculum_id TEXT NOT NULL DEFAULT 'math',
      created_at INTEGER NOT NULL,
      deleted_at INTEGER DEFAULT NULL
    );
    CREATE TABLE IF NOT EXISTS monster_saves (
      profile_id TEXT PRIMARY KEY,
      state_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  try {
    db.exec(`ALTER TABLE monster_profiles ADD COLUMN gender TEXT NOT NULL DEFAULT 'boy'`);
  } catch {
    /* column already exists on upgraded databases */
  }
  try {
    db.exec(`ALTER TABLE monster_profiles ADD COLUMN curriculum_id TEXT NOT NULL DEFAULT 'math'`);
  } catch {
    /* column already exists on upgraded databases */
  }
  try {
    db.exec(`ALTER TABLE monster_profiles ADD COLUMN deleted_at INTEGER DEFAULT NULL`);
  } catch {
    /* column already exists on upgraded databases */
  }
  purgeExpiredDeletedProfiles(db);
}

function makeDefaultSave(
  profileId: string,
  name: string,
  cloakColor: CloakColorId,
  gradeBand: GradeBand,
  gender: PlayerGender = "boy",
  curriculumId = "math",
): MonsterSaveState {
  return normalizeMonsterSave({
    profileId,
    name,
    cloakColor,
    gradeBand,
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
}

function saveMonsterState(db: Database, state: MonsterSaveState): MonsterSaveState {
  const next: MonsterSaveState = { ...state, updatedAt: Date.now() };
  db.query(
    `INSERT INTO monster_saves (profile_id, state_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(profile_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
  ).run(next.profileId, JSON.stringify(next), next.updatedAt);
  return next;
}

function hasTable(db: Database, name: string): boolean {
  return Boolean(
    db
      .query(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`)
      .get(name),
  );
}

function inferLegacyGradeBand(db: Database, profileId: string): GradeBand {
  if (!hasTable(db, "topic_mastery")) return "k1";
  const masteredRows = db
    .query(`SELECT topic_id FROM topic_mastery WHERE profile_id = ? AND state = 'mastered'`)
    .all(profileId) as { topic_id: string }[];
  let maxStart = 0;
  let maxEnd = 0;
  for (const row of masteredRows) {
    const topic = topicById(row.topic_id);
    if (topic) {
      if (topic.ageRange[0] > maxStart) maxStart = topic.ageRange[0];
      if (topic.ageRange[1] > maxEnd) maxEnd = topic.ageRange[1];
    }
  }
  if (maxStart >= 9 || maxEnd >= 11) return "g45";
  if (maxEnd >= 8) return "g23";
  return "k1";
}

/** Seed starting topic mastery for brand-new higher-grade profiles ONLY when
 *  the profile has zero prior attempts or topic_mastery rows. */
export function seedGradeBandTopics(
  db: Database,
  profileId: string,
  gradeBand: GradeBand,
): number {
  const meta = GRADE_BAND_META[gradeBand];
  if (meta.maxSeedAge <= 0) return 0;

  // Never alter a profile that already has learning history.
  const hasAttempts = hasTable(db, "attempts")
    ? db.query(`SELECT 1 FROM attempts WHERE profile_id = ? LIMIT 1`).get(profileId)
    : null;
  const hasTopics = hasTable(db, "topic_mastery")
    ? db.query(`SELECT 1 FROM topic_mastery WHERE profile_id = ? LIMIT 1`).get(profileId)
    : null;
  if (hasAttempts || hasTopics) return 0;
  if (!hasTable(db, "topic_mastery")) return 0;

  const now = Date.now();
  const stmt = db.query(
    `INSERT OR IGNORE INTO topic_mastery
     (profile_id, topic_id, attempts, correct, last_difficulty, state, updated_at, mastery_difficulty)
     VALUES (?, ?, 3, 3, 0.7, 'mastered', ?, 0.7)`,
  );
  const demoStmt = hasTable(db, "topic_demos")
    ? db.query(
        `INSERT OR IGNORE INTO topic_demos (profile_id, topic_id, seen_at) VALUES (?, ?, ?)`,
      )
    : null;

  let seeded = 0;
  for (const t of TOPICS) {
    if (t.ageRange[1] <= meta.maxSeedAge) {
      stmt.run(profileId, t.id, now);
      demoStmt?.run(profileId, t.id, now);
      seeded += 1;
    }
  }
  return seeded;
}

/** Ensure any existing Institute math profile_id (e.g. "default") shows up in the picker.
 *  Strictly read-only against legacy math tables; never seeds or alters mastery rows. */
function syncLegacyProfiles(db: Database): void {
  const sourceTables = ["attempts", "profile_state", "topic_mastery", "topic_demos"].filter(
    (t) => hasTable(db, t),
  );
  if (sourceTables.length === 0) return;

  const unionSql = sourceTables
    .map((t) => `SELECT profile_id FROM ${t}`)
    .join(" UNION ");
  const rows = db
    .query(
      `SELECT DISTINCT profile_id FROM (${unionSql})
       WHERE profile_id IS NOT NULL AND profile_id != ''`,
    )
    .all() as { profile_id: string }[];

  for (const r of rows) {
    const exists = db
      .query(`SELECT 1 FROM monster_profiles WHERE profile_id = ?`)
      .get(r.profile_id);
    if (!exists) {
      const displayName =
        r.profile_id === "default"
          ? "Explorer"
          : r.profile_id.charAt(0).toUpperCase() + r.profile_id.slice(1, 20);
      const gradeBand = inferLegacyGradeBand(db, r.profile_id);
      db.query(
        `INSERT OR IGNORE INTO monster_profiles (profile_id, name, cloak_color, grade_band, gender, created_at)
         VALUES (?, ?, 'sage', ?, 'boy', ?)`,
      ).run(r.profile_id, displayName, gradeBand, Date.now());
    }
  }
}

interface ProfileRow {
  profile_id: string;
  name: string;
  cloak_color: string;
  grade_band: string;
  gender: string | null;
  curriculum_id: string | null;
  created_at: number;
  deleted_at: number | null;
  state_json: string | null;
}

function hydrateProfileRows(db: Database, rows: ProfileRow[]): MonsterProfile[] {
  const masteredStmt = hasTable(db, "topic_mastery")
    ? db.query(
        `SELECT COUNT(*) AS c FROM topic_mastery WHERE profile_id = ? AND state = 'mastered'`,
      )
    : null;
  const attemptStmt = hasTable(db, "attempts")
    ? db.query(`SELECT COUNT(*) AS c FROM attempts WHERE profile_id = ?`)
    : null;

  return rows.map((row) => {
    const save = row.state_json
      ? normalizeMonsterSave(JSON.parse(row.state_json) as MonsterSaveState)
      : null;
    const party = save ? getPartyMonsters(save) : [];
    const cloakColor = CLOAK_COLOR_IDS.includes(row.cloak_color as CloakColorId)
      ? (row.cloak_color as CloakColorId)
      : "sage";
    const gradeBand = GRADE_BANDS.includes(row.grade_band as GradeBand)
      ? (row.grade_band as GradeBand)
      : "k1";
    const gender: PlayerGender =
      row.gender === "girl" || row.gender === "boy"
        ? row.gender
        : save?.gender === "girl"
          ? "girl"
          : "boy";
    const curriculumId =
      row.curriculum_id && row.curriculum_id.trim().length > 0
        ? row.curriculum_id.trim()
        : save?.curriculumId || "math";
    const legacyMasteredCount =
      (masteredStmt?.get(row.profile_id) as { c: number } | null)?.c ?? 0;
    const legacyAttemptCount =
      (attemptStmt?.get(row.profile_id) as { c: number } | null)?.c ?? 0;
    return {
      profileId: row.profile_id,
      name: row.name,
      cloakColor,
      gradeBand,
      gender,
      curriculumId,
      createdAt: row.created_at,
      starterChosen: save?.starterChosen ?? false,
      monsterCount: save?.monsters.length ?? 0,
      leadSpeciesId: party[0]?.speciesId ?? save?.monsters[0]?.speciesId ?? null,
      badgesCount: save?.badges.length ?? 0,
      legacyMasteredCount,
      legacyAttemptCount,
    };
  });
}

export function listMonsterProfiles(
  db: Database,
  now = Date.now(),
): MonsterProfile[] {
  purgeExpiredDeletedProfiles(db, now);
  syncLegacyProfiles(db);
  const rows = db
    .query(
      `SELECT p.profile_id, p.name, p.cloak_color, p.grade_band, p.gender, p.curriculum_id, p.created_at, p.deleted_at, s.state_json
       FROM monster_profiles p
       LEFT JOIN monster_saves s ON s.profile_id = p.profile_id
       WHERE p.deleted_at IS NULL
       ORDER BY p.created_at ASC`,
    )
    .all() as ProfileRow[];

  return hydrateProfileRows(db, rows);
}

export function listDeletedMonsterProfiles(
  db: Database,
  now = Date.now(),
): DeletedMonsterProfile[] {
  purgeExpiredDeletedProfiles(db, now);
  const rows = db
    .query(
      `SELECT p.profile_id, p.name, p.cloak_color, p.grade_band, p.gender, p.curriculum_id, p.created_at, p.deleted_at, s.state_json
       FROM monster_profiles p
       LEFT JOIN monster_saves s ON s.profile_id = p.profile_id
       WHERE p.deleted_at IS NOT NULL
       ORDER BY p.deleted_at DESC`,
    )
    .all() as ProfileRow[];

  const dayMs = 24 * 60 * 60 * 1000;
  const base = hydrateProfileRows(db, rows);
  return base.map((profile, idx) => {
    const deletedAt = rows[idx]!.deleted_at ?? now;
    const purgeAt = deletedAt + PROFILE_SOFT_DELETE_RETENTION_MS;
    const daysRemaining = Math.max(1, Math.ceil((purgeAt - now) / dayMs));
    return {
      ...profile,
      deletedAt,
      purgeAt,
      daysRemaining,
    };
  });
}

export function createMonsterProfile(
  db: Database,
  input: {
    name: string;
    cloakColor: CloakColorId;
    gradeBand: GradeBand;
    gender?: PlayerGender;
    curriculumId?: string;
    profileId?: string;
  },
): { profile: MonsterProfile; state: MonsterSaveState } {
  const cleanName = input.name.trim().slice(0, 24) || "Tamer";
  const gender: PlayerGender = input.gender === "girl" ? "girl" : "boy";
  const curriculumId =
    typeof input.curriculumId === "string" && input.curriculumId.trim().length > 0
      ? input.curriculumId.trim()
      : "math";
  const slug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "tamer";

  let profileId = input.profileId?.trim() || slug;
  if (!input.profileId) {
    const existing = db
      .query(`SELECT 1 FROM monster_profiles WHERE profile_id = ?`)
      .get(profileId);
    if (existing) {
      profileId = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
    }
  }

  const now = Date.now();
  db.query(
    `INSERT OR REPLACE INTO monster_profiles (profile_id, name, cloak_color, grade_band, gender, curriculum_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(profileId, cleanName, input.cloakColor, input.gradeBand, gender, curriculumId, now);

  if (curriculumId === "math") {
    seedGradeBandTopics(db, profileId, input.gradeBand);
  }

  const state = saveMonsterState(
    db,
    makeDefaultSave(profileId, cleanName, input.cloakColor, input.gradeBand, gender, curriculumId),
  );

  return {
    profile: {
      profileId,
      name: cleanName,
      cloakColor: input.cloakColor,
      gradeBand: input.gradeBand,
      gender,
      curriculumId,
      createdAt: now,
      starterChosen: false,
      monsterCount: 0,
      leadSpeciesId: null,
      badgesCount: 0,
    },
    state,
  };
}

export function getMonsterState(
  db: Database,
  profileId: string,
): MonsterSaveState {
  const prof = db
    .query(
      `SELECT profile_id, name, cloak_color, grade_band, gender, curriculum_id FROM monster_profiles WHERE profile_id = ?`,
    )
    .get(profileId) as {
    profile_id: string;
    name: string;
    cloak_color: string;
    grade_band: string;
    gender: string | null;
    curriculum_id: string | null;
  } | null;

  const name = prof?.name ?? (profileId === "default" ? "Explorer" : profileId);
  const cloakColor = CLOAK_COLOR_IDS.includes(prof?.cloak_color as CloakColorId)
    ? (prof!.cloak_color as CloakColorId)
    : "sage";
  const gradeBand = GRADE_BANDS.includes(prof?.grade_band as GradeBand)
    ? (prof!.grade_band as GradeBand)
    : inferLegacyGradeBand(db, profileId);
  const gender: PlayerGender = prof?.gender === "girl" ? "girl" : "boy";
  const curriculumId =
    prof?.curriculum_id && prof.curriculum_id.trim().length > 0
      ? prof.curriculum_id.trim()
      : "math";

  const row = db
    .query(`SELECT state_json FROM monster_saves WHERE profile_id = ?`)
    .get(profileId) as { state_json: string } | null;

  if (!row) {
    if (!prof) {
      db.query(
        `INSERT OR IGNORE INTO monster_profiles (profile_id, name, cloak_color, grade_band, gender, curriculum_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(profileId, name, cloakColor, gradeBand, gender, curriculumId, Date.now());
    }
    return saveMonsterState(
      db,
      makeDefaultSave(profileId, name, cloakColor, gradeBand, gender, curriculumId),
    );
  }

  const parsed = JSON.parse(row.state_json) as Partial<MonsterSaveState>;
  const resolvedGender: PlayerGender =
    prof?.gender === "girl" || prof?.gender === "boy"
      ? prof.gender
      : parsed.gender === "girl"
        ? "girl"
        : "boy";
  const resolvedCurriculumId =
    prof?.curriculum_id && prof.curriculum_id.trim().length > 0
      ? prof.curriculum_id.trim()
      : parsed.curriculumId && parsed.curriculumId.trim().length > 0
        ? parsed.curriculumId.trim()
        : "math";
  return normalizeMonsterSave({
    ...parsed,
    profileId,
    name,
    cloakColor,
    gradeBand,
    gender: resolvedGender,
    curriculumId: resolvedCurriculumId,
  });
}

function nextMonsterId(speciesId: MonsterSpeciesId): string {
  return `${speciesId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function ensureDiscovered(
  state: MonsterSaveState,
  speciesId: MonsterSpeciesId,
): MonsterSpeciesId[] {
  return state.discoveredSpecies.includes(speciesId)
    ? state.discoveredSpecies
    : [...state.discoveredSpecies, speciesId];
}

export type { BattleXpAwardEntry, BattleXpSplitMeta } from "@institute/shared";

const OpponentSchema = z.object({
  speciesId: z.enum(MONSTER_SPECIES_IDS),
  level: z.number().int().min(1).max(99),
});

const KEEP_ON_PROFILE_DELETE = new Set([
  "institute_suggestions",
  "institute_suggestion_audit",
  "institute_suggestion_outbox",
  "institute_suggestion_delivery_receipts",
]);

function hardDeleteProfileRows(db: Database, profileIds: string[]): void {
  if (profileIds.length === 0) return;
  const tables = db
    .query(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`,
    )
    .all() as { name: string }[];

  const profileTables: string[] = [];
  for (const { name } of tables) {
    if (KEEP_ON_PROFILE_DELETE.has(name)) continue;
    const escaped = name.replace(/"/g, '""');
    const cols = db.query(`PRAGMA table_info("${escaped}")`).all() as {
      name: string;
    }[];
    if (cols.some((col) => col.name === "profile_id")) {
      profileTables.push(escaped);
    }
  }

  const runDelete = db.transaction((ids: string[]) => {
    for (const targetId of ids) {
      for (const escaped of profileTables) {
        db.query(`DELETE FROM "${escaped}" WHERE profile_id = ?`).run(targetId);
      }
    }
  });
  runDelete(profileIds);
}

/** Permanently purge any soft-deleted profiles past the 30-day recovery window. */
export function purgeExpiredDeletedProfiles(
  db: Database,
  now = Date.now(),
): string[] {
  if (!hasTable(db, "monster_profiles")) return [];
  const cutoff = now - PROFILE_SOFT_DELETE_RETENTION_MS;
  const expired = db
    .query(
      `SELECT profile_id FROM monster_profiles
       WHERE deleted_at IS NOT NULL AND deleted_at <= ?`,
    )
    .all(cutoff) as { profile_id: string }[];
  if (expired.length === 0) return [];
  const ids = expired.map((r) => r.profile_id);
  hardDeleteProfileRows(db, ids);
  return ids;
}

export type DeleteMonsterProfileResult =
  | {
      ok: true;
      deletedProfileId: string;
      deletedName: string;
      deletedAt: number;
      purgeAt: number;
      profiles: MonsterProfile[];
    }
  | { ok: false; status: 400 | 404; error: string };

export function deleteMonsterProfile(
  db: Database,
  profileIdRaw: string,
  confirmName: string,
  now = Date.now(),
): DeleteMonsterProfileResult {
  const profileId = profileIdRaw.trim();
  if (!profileId) {
    return { ok: false, status: 400, error: "Invalid profile ID." };
  }

  purgeExpiredDeletedProfiles(db, now);
  syncLegacyProfiles(db);
  const existing = db
    .query(
      `SELECT profile_id, name FROM monster_profiles WHERE profile_id = ? AND deleted_at IS NULL`,
    )
    .get(profileId) as { profile_id: string; name: string } | null;
  if (!existing) {
    return { ok: false, status: 404, error: "Profile not found." };
  }

  const expected = existing.name.trim().toLowerCase();
  const provided = confirmName.trim().toLowerCase();
  if (!provided || provided !== expected) {
    return {
      ok: false,
      status: 400,
      error: "Typed name does not match this profile.",
    };
  }

  db.query(
    `UPDATE monster_profiles SET deleted_at = ? WHERE profile_id = ?`,
  ).run(now, profileId);

  return {
    ok: true,
    deletedProfileId: profileId,
    deletedName: existing.name,
    deletedAt: now,
    purgeAt: now + PROFILE_SOFT_DELETE_RETENTION_MS,
    profiles: listMonsterProfiles(db, now),
  };
}

export type RestoreMonsterProfileResult =
  | {
      ok: true;
      restoredProfileId: string;
      restoredName: string;
      profiles: MonsterProfile[];
      deletedProfiles: DeletedMonsterProfile[];
    }
  | { ok: false; status: 400 | 404; error: string };

export function restoreMonsterProfile(
  db: Database,
  profileIdRaw: string,
  now = Date.now(),
): RestoreMonsterProfileResult {
  const profileId = profileIdRaw.trim();
  if (!profileId) {
    return { ok: false, status: 400, error: "Invalid profile ID." };
  }

  purgeExpiredDeletedProfiles(db, now);
  const existing = db
    .query(
      `SELECT profile_id, name, deleted_at FROM monster_profiles WHERE profile_id = ?`,
    )
    .get(profileId) as {
    profile_id: string;
    name: string;
    deleted_at: number | null;
  } | null;

  if (!existing || existing.deleted_at === null) {
    return { ok: false, status: 404, error: "Deleted profile not found." };
  }

  db.query(
    `UPDATE monster_profiles SET deleted_at = NULL WHERE profile_id = ?`,
  ).run(profileId);

  return {
    ok: true,
    restoredProfileId: profileId,
    restoredName: existing.name,
    profiles: listMonsterProfiles(db, now),
    deletedProfiles: listDeletedMonsterProfiles(db, now),
  };
}

const CreateProfileSchema = z.object({
  name: z.string().min(1).max(24),
  cloakColor: z.enum(CLOAK_COLOR_IDS).default("sage"),
  gradeBand: z.enum(GRADE_BANDS).default("k1"),
  gender: z.enum(["boy", "girl"]).default("boy"),
  curriculumId: z.string().min(1).max(80).default("math"),
});

const UpdateCurriculumSchema = z.object({
  curriculumId: z.string().min(1).max(80),
});

const DeleteProfileSchema = z.object({
  confirmName: z.string().trim().min(1).max(64),
});

export const ActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("pick_starter"),
    profileId: z.string().min(1),
    speciesId: z.enum(STARTER_SPECIES_IDS),
    nickname: z.string().max(24).optional(),
  }),
  z.object({
    type: z.literal("catch"),
    profileId: z.string().min(1),
    speciesId: z.enum(MONSTER_SPECIES_IDS),
    level: z.number().int().min(1).max(99).default(2),
    nickname: z.string().max(24).optional(),
    usedOrb: z.boolean().optional(),
    sendToCamp: z.boolean().optional(),
    leadMonsterId: z.string().min(1).optional(),
    participantIds: z.array(z.string().min(1)).optional(),
    partyHp: z.record(z.string(), z.number().int().min(0)).optional(),
  }),
  z.object({
    type: z.literal("nickname"),
    profileId: z.string().min(1),
    monsterId: z.string().min(1),
    nickname: z.string().max(24),
  }),
  z.object({
    type: z.literal("set_lead"),
    profileId: z.string().min(1),
    monsterId: z.string().min(1),
  }),
  z.object({
    type: z.literal("swap_party"),
    profileId: z.string().min(1),
    monsterId: z.string().min(1),
    slot: z.number().int().min(0).max(MAX_PARTY_SIZE - 1).nullable(),
  }),
  z.object({
    type: z.literal("heal_campfire"),
    blackout: z.boolean().optional(),
    profileId: z.string().min(1),
  }),
  z.object({
    type: z.literal("award_battle_xp"),
    opponent: OpponentSchema.optional(),
    profileId: z.string().min(1),
    leadMonsterId: z.string().min(1),
    participantIds: z.array(z.string().min(1)).optional(),
    xpGain: z.number().int().min(1).max(1500).optional(),
    partyHp: z.record(z.string(), z.number().int().min(0)).optional(),
  }),
  z.object({
    type: z.literal("battle_victory"),
    opponent: OpponentSchema.optional(),
    profileId: z.string().min(1),
    leadMonsterId: z.string().min(1),
    participantIds: z.array(z.string().min(1)).optional(),
    xpGain: z.number().int().min(1).max(1500).optional(),
    orbReward: z.number().int().min(0).max(10).default(0),
    partyHp: z.record(z.string(), z.number().int().min(0)).optional(),
  }),
  z.object({
    type: z.literal("sync_hp"),
    profileId: z.string().min(1),
    partyHp: z.record(z.string(), z.number().int().min(0)).optional(),
    orbsDelta: z.number().int().min(-5).max(20).optional(),
  }),
  z.object({
    type: z.literal("open_chest"),
    profileId: z.string().min(1),
    chestId: z.string().min(1),
    orbReward: z.number().int().min(0).max(10).default(3),
    berryReward: z.number().int().min(0).max(5).default(1),
    coinReward: z.number().int().min(0).max(200).default(25),
  }),
  z.object({
    type: z.literal("use_berry"),
    profileId: z.string().min(1),
    monsterId: z.string().min(1),
  }),
  UseTonicActionSchema.extend({ profileId: z.string().min(1) }),
  z.object({
    type: z.literal("defeat_trainer"),
    opponent: OpponentSchema.optional(),
    profileId: z.string().min(1),
    trainerId: z.string().min(1),
    leadMonsterId: z.string().min(1),
    participantIds: z.array(z.string().min(1)).optional(),
    xpGain: z.number().int().min(0).max(2500).default(0),
    coinReward: z.number().int().min(0).max(500).default(40),
    badgeId: z.string().optional(),
    setsFlag: z.string().optional(),
    partyHp: z.record(z.string(), z.number().int().min(0)).optional(),
  }),
  z.object({
    type: z.literal("set_flag"),
    profileId: z.string().min(1),
    flagId: z.string().min(1),
  }),
  z.object({
    type: z.literal("collect_item"),
    profileId: z.string().min(1),
    itemId: z.string().min(1),
  }),
  z.object({
    type: z.literal("claim_quest"),
    profileId: z.string().min(1),
    questId: z.string().min(1),
  }),
  z.object({
    type: z.literal("craft"),
    profileId: z.string().min(1),
    recipe: z.enum(RECIPE_IDS),
    revision: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("buy_item"),
    profileId: z.string().min(1),
    itemId: z.enum(["orb_pack", ...TONIC_IDS, "xp_berry"]),
  }),
  z.object({
    type: z.literal("set_zone"),
    profileId: z.string().min(1),
    zoneId: z.enum(["r1_sunmeadow", "r2_driftglass", "r3_canopy", "r4_cindersteppe", "r5_frostspire", "c1_starfall_citadel"]),
  }),
  z.object({
    type: z.literal("learn_move"),
    profileId: z.string().min(1),
    monsterId: z.string().min(1),
    newMoveId: z.string().min(1),
    replaceMoveId: z.string().min(1).optional(),
  }),
  z.object({
    type: z.literal("evolve_monster"),
    profileId: z.string().min(1),
    monsterId: z.string().min(1),
  }),
  z.object({
    type: z.literal("update_profile"),
    profileId: z.string().min(1),
    name: z.string().min(1).max(24).optional(),
    cloakColor: z.enum(CLOAK_COLOR_IDS).optional(),
    gradeBand: z.enum(GRADE_BANDS).optional(),
    gender: z.enum(["boy", "girl"]).optional(),
    curriculumId: z.string().min(1).max(80).optional(),
  }),
]).refine(action =>
  (action.type !== "battle_victory" && action.type !== "award_battle_xp") ||
  action.opponent !== undefined || action.xpGain !== undefined,
  { message: "Missing battle opponent" },
);

export type MonsterAction = z.infer<typeof ActionSchema>;

export function applyMonsterAction(
  db: Database,
  action: MonsterAction,
): { state: MonsterSaveState; meta?: Record<string, unknown> } {
  if (action.type === "craft" || action.type === "use_tonic" || action.type === "buy_item") {
    return db.transaction(() => {
      const state = getMonsterState(db, action.profileId);
      const result = action.type === "craft" ? craftItem(state, action.recipe, action.revision)
        : action.type === "use_tonic" ? useTonic(state, action)
        : buyShopItem(state, action.itemId);
      if (result.state !== state) result.state = saveMonsterState(db, result.state);
      return result;
    }).immediate();
  }
  const state = getMonsterState(db, action.profileId);

  switch (action.type) {
    case "pick_starter": {
      if (state.starterChosen && state.monsters.length > 0) {
        return { state, meta: { alreadyChosen: true } };
      }
      const starter = createOwnedMonster(
        action.speciesId,
        3,
        nextMonsterId(action.speciesId),
        { nickname: action.nickname, inParty: true, partySlot: 0 },
      );
      const next = saveMonsterState(db, {
        ...state,
        starterChosen: true,
        discoveredSpecies: ensureDiscovered(state, action.speciesId),
        monsters: [starter],
      });
      return { state: next, meta: { monster: starter } };
    }

    case "catch": {
      const party = getPartyMonsters(state);
      const usedSlots = new Set(party.map((m) => m.partySlot));
      let freeSlot: number | null = null;
      for (let s = 0; !action.sendToCamp && s < MAX_PARTY_SIZE; s++) {
        if (!usedSlots.has(s)) {
          freeSlot = s;
          break;
        }
      }
      const caught = createOwnedMonster(
        action.speciesId,
        action.level,
        nextMonsterId(action.speciesId),
        {
          nickname: action.nickname,
          inParty: freeSlot !== null,
          partySlot: freeSlot,
        },
      );

      // Catching a Wildling awards the same full wild-defeat XP split as knocking it out!
      const slot0Lead = party.find((m) => m.partySlot === 0) ?? party[0];
      const xpLeadId = action.leadMonsterId ?? slot0Lead?.id ?? "";
      const { monsters: updatedMonsters, meta: xpMeta } = xpLeadId
        ? applyBattleXpSplit(state, {
            leadMonsterId: xpLeadId,
            participantIds: action.participantIds,
            opponent: { speciesId: action.speciesId, level: action.level },
            trainer: false,
            partyHp: action.partyHp,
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

      const orbs =
        action.usedOrb === false ? state.orbs : Math.max(0, state.orbs - 1);
      const next = saveMonsterState(db, {
        ...state,
        orbs,
        discoveredSpecies: ensureDiscovered(state, action.speciesId),
        monsters: [...updatedMonsters, caught],
      });
      return {
        state: next,
        meta: {
          ...xpMeta,
          monster: caught,
          leadLeveledUp: xpMeta.leveledUp,
          pendingEvolution: xpMeta.pendingEvolution,
        },
      };
    }

    case "nickname": {
      const clean = action.nickname.trim().slice(0, 24);
      const monsters = state.monsters.map((m) =>
        m.id === action.monsterId
          ? { ...m, nickname: clean.length > 0 ? clean : undefined }
          : m,
      );
      return { state: saveMonsterState(db, { ...state, monsters }) };
    }

    case "set_lead": {
      const target = state.monsters.find((m) => m.id === action.monsterId);
      if (!target) return { state };
      const prevLead = state.monsters.find((m) => m.inParty && m.partySlot === 0);
      const oldSlot = target.partySlot;
      const monsters = state.monsters.map((m) => {
        if (m.id === target.id) return { ...m, inParty: true, partySlot: 0 };
        if (prevLead && m.id === prevLead.id && prevLead.id !== target.id) {
          if (target.inParty && oldSlot !== null) {
            return { ...m, inParty: true, partySlot: oldSlot };
          }
          // Find an open slot or move previous lead to camp if full
          const open = Array.from({ length: MAX_PARTY_SIZE - 1 }, (_, i) => i + 1).find(
            (s) => !state.monsters.some((x) => x.inParty && x.partySlot === s),
          );
          if (open !== undefined) return { ...m, inParty: true, partySlot: open };
          return { ...m, inParty: false, partySlot: null };
        }
        return m;
      });
      return { state: saveMonsterState(db, { ...state, monsters }) };
    }

    case "swap_party": {
      const target = state.monsters.find((m) => m.id === action.monsterId);
      if (!target) return { state };
      const party = getPartyMonsters(state);
      if (action.slot === null) {
        if (party.length <= 1 && target.inParty) return { state };
        const monsters = state.monsters.map((m) =>
          m.id === target.id ? { ...m, inParty: false, partySlot: null } : m,
        );
        // Re-pack slots cleanly so slot 0 always has a lead
        const remaining = monsters
          .filter((m) => m.inParty)
          .sort((a, b) => (a.partySlot ?? 99) - (b.partySlot ?? 99));
        const slotMap = new Map(remaining.map((m, idx) => [m.id, idx]));
        const packed = monsters.map((m) =>
          slotMap.has(m.id) ? { ...m, partySlot: slotMap.get(m.id)! } : m,
        );
        return { state: saveMonsterState(db, { ...state, monsters: packed }) };
      }

      const occupant = state.monsters.find(
        (m) => m.inParty && m.partySlot === action.slot && m.id !== target.id,
      );
      const prevSlot = target.inParty ? target.partySlot : null;
      const monsters = state.monsters.map((m) => {
        if (m.id === target.id) {
          return { ...m, inParty: true, partySlot: action.slot };
        }
        if (occupant && m.id === occupant.id) {
          return prevSlot !== null
            ? { ...m, inParty: true, partySlot: prevSlot }
            : { ...m, inParty: false, partySlot: null };
        }
        return m;
      });
      return { state: saveMonsterState(db, { ...state, monsters }) };
    }

    case "heal_campfire": {
      const monsters = state.monsters.map((m) => ({ ...m, hp: m.maxHp }));
      return {
        state: saveMonsterState(db, {
          ...state, monsters,
          ...(action.blackout ? resetFieldPosition(state) : {}),
        }),
        meta: { healed: true },
      };
    }

    case "award_battle_xp": {
      const { monsters, meta } = applyBattleXpSplit(state, {
        leadMonsterId: action.leadMonsterId,
        participantIds: action.participantIds,
        opponent: action.opponent,
        trainer: true,
        xpGain: action.xpGain,
        partyHp: action.partyHp,
      });
      const next = saveMonsterState(db, {
        ...state,
        monsters,
      });
      return {
        state: next,
        meta: { ...meta },
      };
    }

    case "battle_victory": {
      const { monsters, meta } = applyBattleXpSplit(state, {
        leadMonsterId: action.leadMonsterId,
        participantIds: action.participantIds,
        opponent: action.opponent,
        trainer: false,
        xpGain: action.xpGain,
        partyHp: action.partyHp,
      });
      const next = saveMonsterState(db, {
        ...state,
        battlesWon: state.battlesWon + 1,
        orbs: state.orbs + action.orbReward,
        monsters,
      });
      return {
        state: next,
        meta: { ...meta },
      };
    }

    case "sync_hp": {
      const monsters = state.monsters.map((m) => {
        const syncedHp =
          action.partyHp && action.partyHp[m.id] !== undefined
            ? Math.max(0, Math.min(m.maxHp, action.partyHp[m.id]))
            : m.hp;
        return { ...m, hp: syncedHp };
      });
      const orbs = Math.max(0, state.orbs + (action.orbsDelta ?? 0));
      return { state: saveMonsterState(db, { ...state, monsters, orbs }) };
    }

    case "open_chest": {
      if (state.chestsOpened.includes(action.chestId)) {
        return { state, meta: { alreadyOpened: true } };
      }
      if (undefeatedChestGuard(action.chestId, state.defeatedTrainers)) {
        return { state, meta: { locked: true } };
      }
      const next = saveMonsterState(db, {
        ...state,
        orbs: state.orbs + action.orbReward,
        xpBerries: state.xpBerries + action.berryReward,
        coins: state.coins + action.coinReward,
        chestsOpened: [...state.chestsOpened, action.chestId],
      });
      return {
        state: next,
        meta: {
          orbReward: action.orbReward,
          berryReward: action.berryReward,
          coinReward: action.coinReward,
        },
      };
    }

    case "use_berry": {
      if (state.xpBerries <= 0) return { state, meta: { empty: true } };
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
      const next = saveMonsterState(db, {
        ...state,
        xpBerries: state.xpBerries - 1,
        monsters,
      });
      return {
        state: next,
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

    case "defeat_trainer": {
      const trainer = TRAINERS.find(t => t.id === action.trainerId);
      if ((action.badgeId && action.badgeId !== trainer?.rewardBadgeId) ||
          remainingApprentices(action.trainerId, state.defeatedTrainers).length) {
        return { state, meta: { locked: true } };
      }
      const alreadyDefeated = state.defeatedTrainers.includes(action.trainerId);
      const { monsters, meta: xpMeta } = applyBattleXpSplit(state, {
        leadMonsterId: action.leadMonsterId,
        participantIds: action.participantIds,
        opponent: action.opponent,
        trainer: true,
        xpGain: action.xpGain,
        partyHp: action.partyHp,
      });
      const defeatedTrainers = alreadyDefeated
        ? state.defeatedTrainers
        : [...state.defeatedTrainers, action.trainerId];
      const badges =
        action.badgeId && !state.badges.includes(action.badgeId)
          ? [...state.badges, action.badgeId]
          : state.badges;
      const storyFlags =
        action.setsFlag && !state.storyFlags.includes(action.setsFlag)
          ? [...state.storyFlags, action.setsFlag]
          : state.storyFlags;
      const coinsEarned = alreadyDefeated ? 0 : action.coinReward;
      const earnedBadge =
        action.badgeId && !state.badges.includes(action.badgeId)
          ? action.badgeId
          : null;
      const next = saveMonsterState(db, {
        ...state,
        battlesWon: state.battlesWon + 1,
        coins: state.coins + coinsEarned,
        defeatedTrainers,
        badges,
        storyFlags,
        monsters,
      });
      return {
        state: next,
        meta: {
          ...xpMeta,
          coinReward: coinsEarned,
          earnedBadge,
          alreadyDefeated,
        },
      };
    }

    case "set_flag": {
      if (state.storyFlags.includes(action.flagId)) {
        return { state, meta: { alreadySet: true } };
      }
      return {
        state: saveMonsterState(db, {
          ...state,
          storyFlags: [...state.storyFlags, action.flagId],
        }),
        meta: { flagId: action.flagId },
      };
    }

    case "collect_item": {
      if (state.collectedItems.includes(action.itemId)) {
        return { state, meta: { alreadyCollected: true } };
      }
      return {
        state: saveMonsterState(db, {
          ...state,
          collectedItems: [...state.collectedItems, action.itemId],
        }),
        meta: { itemId: action.itemId },
      };
    }

    case "claim_quest": {
      if (state.claimedQuests.includes(action.questId)) {
        return { state, meta: { alreadyClaimed: true } };
      }
      // Support both story quests (WILDREACH_QUESTS) and date-scoped daily villager quests (`daily:<YYYY-MM-DD>:<questKey>`)
      let rewardCoins = 0;
      let rewardOrbs = 0;
      let rewardBerries = 0;
      let rewardTonics = 0;
      let matchedId: string | null = null;

      if (action.questId.startsWith("daily:")) {
        const parts = action.questId.split(":");
        const questKey = parts[2];
        const dq = DAILY_VILLAGER_QUESTS.find((d) => d.questKey === questKey);
        if (dq && /^\d{4}-\d{2}-\d{2}$/.test(parts[1] ?? "")) {
          matchedId = action.questId;
          rewardCoins = dq.rewardCoins;
          rewardOrbs = dq.rewardOrbs ?? 0;
          rewardBerries = dq.rewardBerries ?? 0;
          rewardTonics = dq.rewardTonics ?? 0;
        }
      } else {
        const quest = WILDREACH_QUESTS.find((q) => q.id === action.questId);
        if (quest) {
          matchedId = quest.id;
          rewardCoins = quest.rewardCoins;
          rewardOrbs = quest.rewardOrbs ?? 0;
          rewardBerries = quest.rewardBerries ?? 0;
          rewardTonics = quest.rewardTonics ?? 0;
        }
      }
      if (!matchedId) return { state, meta: { notFound: true } };

      const next = saveMonsterState(db, {
        ...state,
        coins: state.coins + rewardCoins,
        orbs: state.orbs + rewardOrbs,
        xpBerries: state.xpBerries + rewardBerries,
        tonics: state.tonics + rewardTonics,
        claimedQuests: [...state.claimedQuests, matchedId],
      });
      return {
        state: next,
        meta: {
          questId: matchedId,
          rewardCoins,
          rewardOrbs,
          rewardBerries,
          rewardTonics,
        },
      };
    }

    case "set_zone": {
      return {
        state: saveMonsterState(db, {
          ...state,
          currentZoneId: action.zoneId,
          ...resetFieldPosition(state),
        }),
      };
    }

    case "learn_move": {
      const monsters = state.monsters.map((m) =>
        m.id === action.monsterId
          ? replaceMonsterMove(m, action.newMoveId, action.replaceMoveId)
          : m,
      );
      return {
        state: saveMonsterState(db, { ...state, monsters }),
        meta: { learnedMoveId: action.newMoveId },
      };
    }

    case "evolve_monster": {
      const target = state.monsters.find((m) => m.id === action.monsterId);
      if (!target) return { state, meta: { evolved: false } };
      const r = evolveMonster(target);
      if (!r.evolved) return { state, meta: { evolved: false } };
      const monsters = state.monsters.map((m) =>
        m.id === target.id ? r.monster : m,
      );
      const next = saveMonsterState(db, {
        ...state,
        discoveredSpecies: ensureDiscovered(state, r.toSpeciesId),
        monsters,
      });
      return {
        state: next,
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

    case "update_profile": {
      const name = action.name?.trim().slice(0, 24) || state.name;
      const cloakColor = action.cloakColor ?? state.cloakColor;
      const gradeBand = action.gradeBand ?? state.gradeBand;
      const gender = action.gender ?? state.gender;
      const curriculumId = action.curriculumId?.trim() || state.curriculumId || "math";
      db.query(
        `INSERT INTO monster_profiles (profile_id, name, cloak_color, grade_band, gender, curriculum_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(profile_id) DO UPDATE SET
           name = excluded.name,
           cloak_color = excluded.cloak_color,
           grade_band = excluded.grade_band,
           gender = excluded.gender,
           curriculum_id = excluded.curriculum_id`,
      ).run(action.profileId, name, cloakColor, gradeBand, gender, curriculumId, Date.now());
      return {
        state: saveMonsterState(db, { ...state, name, cloakColor, gradeBand, gender, curriculumId }),
      };
    }
  }
}

export function createMonsterRoutes(db: Database): Hono {
  const routes = new Hono();

  routes.get("/profiles", (c) => {
    return c.json({ profiles: listMonsterProfiles(db) });
  });

  routes.get("/profiles/deleted", (c) => {
    return c.json({ profiles: listDeletedMonsterProfiles(db) });
  });

  routes.post("/profiles", async (c) => {
    const body = CreateProfileSchema.parse(await c.req.json());
    const created = createMonsterProfile(db, body);
    return c.json(created, 201);
  });

  routes.patch("/profiles/:profileId/curriculum", async (c) => {
    let profileId = c.req.param("profileId");
    try {
      profileId = decodeURIComponent(profileId);
    } catch {
      return c.json({ error: "Invalid profile ID." }, 400);
    }
    const parsed = UpdateCurriculumSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "Invalid curriculumId." }, 400);
    }
    const curriculumId = parsed.data.curriculumId.trim();
    if (curriculumId !== "math" && hasTable(db, "curriculum_graphs")) {
      const graphExists = db
        .query(`SELECT 1 FROM curriculum_graphs WHERE graph_id = ?`)
        .get(curriculumId);
      if (!graphExists) {
        return c.json({ error: "Unknown curriculum graph." }, 404);
      }
    }
    const state = getMonsterState(db, profileId);
    db.query(
      `UPDATE monster_profiles SET curriculum_id = ? WHERE profile_id = ?`,
    ).run(curriculumId, profileId);
    const updated = saveMonsterState(db, { ...state, curriculumId });
    return c.json({ ok: true, profileId, curriculumId, state: updated });
  });

  routes.post("/profiles/:profileId/restore", (c) => {
    let profileId = c.req.param("profileId");
    try {
      profileId = decodeURIComponent(profileId);
    } catch {
      return c.json({ error: "Invalid profile ID." }, 400);
    }
    const result = restoreMonsterProfile(db, profileId);
    if (!result.ok) {
      return c.json({ error: result.error }, result.status);
    }
    return c.json({
      restoredProfileId: result.restoredProfileId,
      restoredName: result.restoredName,
      profiles: result.profiles,
      deletedProfiles: result.deletedProfiles,
    });
  });

  routes.delete("/profiles/:profileId", async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: "Please type the profile name to confirm." }, 400);
    }
    const parsed = DeleteProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ error: "Please type the profile name to confirm." }, 400);
    }
    let profileId = c.req.param("profileId");
    try {
      profileId = decodeURIComponent(profileId);
    } catch {
      return c.json({ error: "Invalid profile ID." }, 400);
    }
    const result = deleteMonsterProfile(db, profileId, parsed.data.confirmName);
    if (!result.ok) {
      return c.json({ error: result.error }, result.status);
    }
    return c.json({
      deletedProfileId: result.deletedProfileId,
      deletedName: result.deletedName,
      deletedAt: result.deletedAt,
      purgeAt: result.purgeAt,
      profiles: result.profiles,
    });
  });

  routes.get("/state", (c) => {
    const profileId = c.req.query("profileId") || "default";
    return c.json({ state: getMonsterState(db, profileId) });
  });

  // A delayed pagehide must never undo travel, restore a deleted profile or
  // replace party and quest changes made while the explorer was walking.
  const checkpoint = z.object({
    profileId: z.string().min(1),
    visit: z.number().int().nonnegative().safe(),
    position: FieldPositionSchema,
    exploredFog: z.string().max(1024).optional(),
  });
  routes.post("/position", async (c) => {
    const parsed = checkpoint.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ saved: false }, 400);
    const { profileId, visit, position, exploredFog } = parsed.data;
    const result = exploredFog
      ? db.query(`
          UPDATE monster_saves
          SET state_json = json_set(
            state_json,
            '$.position', json(?),
            '$.exploredFog', json_set(COALESCE(json_extract(state_json, '$.exploredFog'), json('{}')), '$.' || ?, ?)
          )
          WHERE profile_id = ? AND profile_id IN (SELECT profile_id FROM monster_profiles WHERE deleted_at IS NULL)
            AND json_extract(state_json, '$.starterChosen') = 1
            AND COALESCE(json_extract(state_json, '$.currentZoneId'), 'r1_sunmeadow') = ?
            AND COALESCE(json_extract(state_json, '$.positionVisit'), 0) = ?
            AND COALESCE(json_extract(state_json, '$.position.seq'), 0) < ?
        `).run(
          JSON.stringify(position),
          position.zoneId,
          exploredFog,
          profileId,
          position.zoneId,
          visit,
          position.seq,
        )
      : db.query(`
          UPDATE monster_saves SET state_json = json_set(state_json, '$.position', json(?))
          WHERE profile_id = ? AND profile_id IN (SELECT profile_id FROM monster_profiles WHERE deleted_at IS NULL)
            AND json_extract(state_json, '$.starterChosen') = 1
            AND COALESCE(json_extract(state_json, '$.currentZoneId'), 'r1_sunmeadow') = ?
            AND COALESCE(json_extract(state_json, '$.positionVisit'), 0) = ?
            AND COALESCE(json_extract(state_json, '$.position.seq'), 0) < ?
        `).run(JSON.stringify(position), profileId, position.zoneId, visit, position.seq);
    return c.json({ saved: result.changes === 1 }, result.changes ? 200 : 409);
  });

  routes.post("/action", async (c) => {
    const action = ActionSchema.parse(await c.req.json());
    const result = applyMonsterAction(db, action);
    return c.json(result);
  });

  return routes;
}
