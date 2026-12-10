/** Isolated local fixtures. Run with bun --no-env-file scripts/seed-rpg-demo.ts. */
import { Database } from 'bun:sqlite';
import { resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { TOPICS, RPG_ITEMS, RPG_SKILLS, rpgLevel } from '../shared/src/index';
import { getRpgState } from '../server/src/rpg';
import { addDemoLoot } from './rpg-demo-loot';

export async function seedRpgDemo() {
  const path = resolve(process.env.RPG_TEST_DB ?? '/tmp/institute-rpg-playtest.db');
  // This helper must never be pointed at the family deployment's DB, even if a
  // production DB_PATH was inherited by the terminal running it.
  if (!path.startsWith(resolve(tmpdir()) + sep)) throw new Error('RPG_TEST_DB must be a scratch path inside the system temporary directory.');
  process.env.DB_PATH = path;
  process.env.PORT = process.env.RPG_TEST_PORT ?? '8799';
  process.env.ANTHROPIC_API_KEY = 'local-playtest-no-network';
  process.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:9';
  process.env.TUTOR_MAX_RETRIES = '0';
  process.env.TUTOR_TIMEOUT_MS = '300';
  delete process.env.ELEVENLABS_API_KEY;
  const { default: server } = await import('../server/src/index');
  const db = new Database(path);
  try {
    db.transaction(() => {
      const roots = TOPICS.filter((topic) => topic.prereqs.length === 0);
      for (const profileId of ['rpg-playtest', 'rpg-veteran', 'rpg-archmage']) {
        // Restarting the local server preserves everything played so far.
        if (db.query('SELECT 1 FROM profile_state WHERE profile_id = ?').get(profileId)) continue;
        const now = Date.now();
        db.query(`INSERT INTO profile_state (profile_id,gems,lifetime_gems,streak,best_streak,shields,crazy_coins,updated_at)
          VALUES (?, 482, 1800, 4, 21, 2, 3, ?)`).run(profileId, now);
        for (let i = 0; i < 4; i++) {
          const topic = roots[i]!;
          const mastered = i < 2;
          const startOffsetDays = [18, 12, 10, 4][i]!;
          const endOffsetDays = [13, 6, 3, 1][i]!;
          const masteredAt = mastered ? now - endOffsetDays * 86_400_000 : null;
          const total = mastered ? 20 : 4;
          db.query(`INSERT INTO topic_mastery (profile_id,topic_id,attempts,correct,last_difficulty,state,review_interval_days,review_due_at,mastered_at,updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(profileId, topic.id, total, mastered ? 19 : 2, mastered ? 0.7 : 0.35,
            mastered ? 'mastered' : 'practicing', mastered ? 2 : null, mastered ? now - 3_600_000 : null, masteredAt, now - endOffsetDays * 86_400_000);
          db.query('INSERT INTO topic_demos (profile_id,topic_id,seen_at) VALUES (?, ?, ?)').run(profileId, topic.id, now - startOffsetDays * 86_400_000);
          for (let j = 0; j < total; j++) {
            const correct = mastered ? j !== 0 : j > 1;
            const problemId = `seed-${profileId}-${i}-${j}`;
            const frac = total > 1 ? j / (total - 1) : 1;
            const dayOffset = Math.round(startOffsetDays - frac * (startOffsetDays - endOffsetDays));
            const created = now - dayOffset * 86_400_000 + j * 15_000;
            db.query(`INSERT INTO attempts (profile_id,problem_id,skill,topic_id,correct,solve_ms,difficulty,created_at)
              VALUES (?, ?, ?, ?, ?, ?, 0.5, ?)`).run(profileId, problemId, topic.legacySkill, topic.id, correct ? 1 : 0, 5000 + (j % 4) * 2500, created);
            if (correct) db.query(`INSERT INTO daily_solves (profile_id,problem_id,day,solved_at) VALUES (?, ?, ?, ?)`).run(profileId, problemId, new Date(created).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), created);
          }
        }
        if (profileId !== 'rpg-playtest') {
          const state = getRpgState(db, profileId);
          const targetLevel = profileId === 'rpg-archmage' ? 60 : 24;
          state.xp = (targetLevel - 1) * 90 + 45 * (targetLevel - 2) * (targetLevel - 1) / 2;
          Object.assign(state, rpgLevel(state.xp));
          state.skills = Object.fromEntries(RPG_SKILLS
            .filter(skill => profileId === 'rpg-archmage' || skill.kind === 'unlock' || ['ember_power', 'ember_echo', 'cleave', 'frost_shards', 'storm_chain'].includes(skill.id))
            .map(skill => [skill.id, profileId === 'rpg-archmage' ? skill.maxRank : 1]));
          state.skillPoints = state.level - 1 - Object.values(state.skills).reduce((sum, value) => sum + value, 0);
          state.inventory = RPG_ITEMS.map((item) => item.id);
          state.equippedItemId = profileId === 'rpg-archmage' ? 'moonstaff' : 'phoenix';
          state.totalKills = 740;
          state.expeditionsCompleted = 5;
          addDemoLoot(state);
          db.query('INSERT INTO rpg_profiles (profile_id,state_json,updated_at) VALUES (?, ?, ?)').run(profileId, JSON.stringify(state), now);
        }
      }
    })();
  } finally { db.close(); }
  return { server, path };
}

if (import.meta.main) {
  const { path } = await seedRpgDemo();
  console.log(`Local fixtures ready in ${path}: rpg-playtest (existing learning, new hero), rpg-veteran (all regions and abilities), rpg-archmage (every skill and relic). Existing fixtures were preserved.`);
}
