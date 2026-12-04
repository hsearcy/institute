import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rpgEncounterCombat, rpgRoomForgeDust, rpgEnemyStrike, type RpgState } from '@institute/shared';
import { ensureRpgSchema, getRpgState, saveRpgState, startRpgExpedition, descendRpgExpedition, resolveRpgEncounter, wakeRpgGuardian, createRpgRoutes } from './rpg';

function fixture(path = ':memory:') {
  const db = new Database(path);
  db.exec(`CREATE TABLE IF NOT EXISTS attempts (profile_id TEXT, problem_id TEXT, correct INTEGER, skipped INTEGER DEFAULT 0, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS daily_solves (profile_id TEXT, problem_id TEXT, solved_at INTEGER, PRIMARY KEY (profile_id, problem_id));`);
  ensureRpgSchema(db);
  return db;
}
function cast(db: Database, problemId: string) {
  const e = getRpgState(db, 'test').expedition!;
  db.query('INSERT INTO daily_solves VALUES (?, ?, ?)').run('test', problemId, Date.now());
  return resolveRpgEncounter(db, { profileId: 'test', expeditionId: e.id, encounterIndex: e.encounterIndex, problemId });
}
function profileRows(db: Database) { return db.query('SELECT * FROM rpg_profiles').all(); }
function receipts(db: Database) { return db.query('SELECT * FROM rpg_cast_claims ORDER BY problem_id').all(); }
function earned(s: RpgState) {
  const { expedition, dungeonTier, ...rest } = s;
  return rest;
}

test('old persisted floor keeps wounds, region HP, depth attacks and rewards through guardian; next floor opts in durably', () => {
  const dir = mkdtempSync(join(tmpdir(), 'institute-tier-'));
  const path = join(dir, 'test.db');
  let db = fixture(path);
  try {
    const old = startRpgExpedition(db, 'test');
    old.bestTier = 20; old.dungeonTier = 1; old.expeditionsCompleted = 5;
    Object.assign(old.expedition!, { id: 'legacy-floor', tier: 2, regionId: 'frostvault', depth: 4 });
    delete old.expedition!.difficultyModel; delete old.expedition!.combat;
    old.expedition!.combat = rpgEncounterCombat(old);
    old.expedition!.combat.enemies[0].hp -= 1;
    old.expedition!.combat.casts = 1; old.expedition!.combat.ward = 90;
    saveRpgState(db, old);
    const before = profileRows(db);
    db.close(); db = fixture(path);
    const loaded = getRpgState(db, 'test');
    expect(loaded).toEqual(old);
    expect(profileRows(db)).toEqual(before); // Reading is not a migration.
    expect(startRpgExpedition(db, 'test', 'embercrypt', 1)).toEqual(old);
    expect(profileRows(db)).toEqual(before);
    const hit = cast(db, 'legacy-hit');
    const expectedStrike = Math.round(hit.reward.combat!.enemiesAfter.filter(e => e.hp > 0)
      .reduce((sum, e) => sum + rpgEnemyStrike(e, 0, 2, 4), 0));
    expect(hit.reward.ward!.lost).toBe(expectedStrike);
    expect(hit.reward.xp).toBe(44);
    // Continue real combat to the next pack, retaining the old model for the whole floor.
    for (let n = 0; getRpgState(db, 'test').expedition!.encounterIndex === 0; n++) {
      expect(n).toBeLessThan(30); cast(db, `pack-${n}`);
    }
    const nextPack = getRpgState(db, 'test');
    expect(nextPack.expedition!.difficultyModel).toBeUndefined();
    expect(nextPack.expedition!.combat).toEqual(rpgEncounterCombat({ ...nextPack, expedition: { ...nextPack.expedition!, combat: undefined } }));
    // Synthetic checkpoint at the guardian gate, then the real wake and reward paths.
    nextPack.expedition!.packsCleared = 4; saveRpgState(db, nextPack);
    let boss = wakeRpgGuardian(db, 'test', old.expedition!.id);
    expect(boss.expedition!.difficultyModel).toBeUndefined();
    expect(boss.expedition!.combat!.enemies[0].maxHp).toBe(72); // ceil(ceil((36+8)*5/4)*1.3)
    let last;
    for (let n = 0; !boss.expedition!.cleared; n++) {
      expect(n).toBeLessThan(80); last = cast(db, `boss-${n}`); boss = last.state;
    }
    expect(last!.reward.xp).toBe(120 + (last!.reward.duplicateItem ? 24 : 0));
    expect(last!.reward.forgeDust).toBe(rpgRoomForgeDust(2, true) + 3 + (last!.reward.steadyDust ?? 0));
    const paid = receipts(db), earnedBefore = earned(boss);
    const deeper = descendRpgExpedition(db, 'test', old.expedition!.id);
    expect(deeper.expedition).toMatchObject({ tier: 3, depth: 5, difficultyModel: 'tier-only', previousId: old.expedition!.id });
    expect(deeper.dungeonTier).toBe(3); expect(earned(deeper)).toEqual(earnedBefore);
    expect(receipts(db)).toEqual(paid);
    db.close(); db = fixture(path);
    const saved = getRpgState(db, 'test'), rows = profileRows(db);
    expect(saved).toEqual(deeper);
    expect(descendRpgExpedition(db, 'test', old.expedition!.id)).toEqual(saved);
    expect(profileRows(db)).toEqual(rows); expect(receipts(db)).toEqual(paid);
    expect(saved.expedition!.combat!.enemies[0].maxHp).toBe(18);
    const newHit = cast(db, 'new-hit');
    expect(newHit.reward.xp).toBe(32 + (newHit.reward.duplicateItem ? 24 : 0));
    const raw = newHit.reward.combat!.enemiesAfter.filter(e => e.hp > 0).reduce((sum, e) => sum + rpgEnemyStrike(e, 0, 3), 0);
    expect(newHit.reward.ward!.lost).toBe(Math.round(raw));
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('new-run XP, fought dust and steady dust ignore depth; legacy rewards still include depth', () => {
  for (const tierOnly of [false, true]) for (const depth of [1, 4, 99]) for (const boss of [false, true]) {
    const db = fixture();
    try {
      const s = startRpgExpedition(db, 'test');
      Object.assign(s.expedition!, { depth, encounterIndex: boss ? 5 : 1 });
      if (!tierOnly) delete s.expedition!.difficultyModel;
      // One wounded survivor guarantees a clear with full ward and no duplicate relic bonus.
      s.expedition!.combat = { version: 1, encounterIndex: boss ? 5 : 1, casts: 1, ward: 100,
        enemies: [{ id: 'enemy-0', hp: 1, maxHp: 20 }] };
      saveRpgState(db, s);
      const result = cast(db, 'clear');
      const steps = tierOnly ? 0 : Math.min(3, depth - 1);
      expect(result.reward.xp).toBe((boss ? 90 + 10 * steps : 32 + 4 * steps) + (result.reward.duplicateItem ? 24 : 0));
      expect(result.reward.steadyDust).toBe(2 + steps);
      expect(result.reward.forgeDust).toBe(rpgRoomForgeDust(1, boss) + steps + 2 + steps);
    } finally { db.close(); }
  }
});

test('lower-tier play steps once; tier 100 stays capped; retreat and camp start preserve earnings', async () => {
  const db = fixture();
  try {
    for (const [tier, bestTier, next] of [[2, 20, 3], [99, 99, 100], [100, 100, 100]]) {
      const s = getRpgState(db, 'test');
      s.expedition = null; s.bestTier = bestTier; saveRpgState(db, s);
      const started = startRpgExpedition(db, 'test', 'embercrypt', tier);
      started.expedition!.cleared = true; saveRpgState(db, started);
      const result = descendRpgExpedition(db, 'test', started.expedition!.id);
      expect(result.expedition!.tier).toBe(next); expect(result.dungeonTier).toBe(next);
      expect(earned(result)).toEqual(earned(started));
      expect(descendRpgExpedition(db, 'test', started.expedition!.id)).toEqual(result);
      const response = await createRpgRoutes(db).request('/retreat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profileId: 'test' }) });
      expect(response.status).toBe(200);
      expect(earned(await response.json())).toEqual(earned(result));
      const lower = startRpgExpedition(db, 'test', 'embercrypt', 1);
      expect(lower.expedition).toMatchObject({ tier: 1, difficultyModel: 'tier-only' });
      expect(lower.expedition!.depth).toBeUndefined();
      expect(earned(lower)).toEqual(earned(result));
    }
  } finally { db.close(); }
});
