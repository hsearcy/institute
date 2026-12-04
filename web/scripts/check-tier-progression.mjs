/** Production-bundle acceptance on disposable SQLite. Run after `bun run --cwd web build`. */
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = await mkdtemp(join(tmpdir(), 'tier-ui-'));
const db = join(out, 'test.db');
async function port() { const s = createServer(); s.listen(0, '127.0.0.1'); await once(s, 'listening'); const p = s.address().port; await new Promise(r => s.close(r)); return p; }
const apiPort = await port(), webPort = await port(), origin = `http://127.0.0.1:${webPort}`;
const env = { ...process.env, RPG_TEST_DB: db, RPG_TEST_PORT: String(apiPort), INSTITUTE_SPEECH_PROVIDER: 'disabled', INSTITUTE_SUGGESTIONS_PUBLIC_ORIGIN: origin };
const api = spawn('bun', ['--no-env-file', 'scripts/rpg-local-server.ts'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
let logs = ''; api.stdout.on('data', b => logs += b); api.stderr.on('data', b => logs += b);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let web, browser;
const report = { errors: [], cases: [], output: out };
function seed(tier, cleared = false) {
  const result = spawnSync('bun', ['--no-env-file', '--eval', `
    import {Database} from 'bun:sqlite';
    import {saveRpgState} from './server/src/rpg';
    const db = new Database(process.argv[1]);
    const s = JSON.parse(db.query("SELECT state_json FROM rpg_profiles WHERE profile_id='rpg-archmage'").get().state_json);
    s.profileId='sam'; s.bestTier=100; s.dungeonTier=1;
    s.expedition={id:'browser-'+process.argv[2],regionId:'embercrypt',tier:Number(process.argv[2]),depth:4,encounterIndex:5,encountersTotal:6,cleared:process.argv[3]==='true',startedAt:Date.now(),packsCleared:4,
      combat:{version:1,encounterIndex:5,casts:1,ward:100,enemies:[{id:'enemy-0',hp:1,maxHp:72}]}};
    saveRpgState(db,s); db.close();`, db, String(tier), String(cleared)], { cwd: root, env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
}
try {
  for (let n = 0; ; n++) { try { if ((await fetch(`http://127.0.0.1:${apiPort}/health`)).ok) break; } catch {} assert(n < 100, logs); await sleep(100); }
  process.env.TUTOR_PROXY_TARGET = `http://127.0.0.1:${apiPort}`;
  web = await preview({ root: resolve(root, 'web'), preview: { host: '127.0.0.1', port: webPort, strictPort: true } });
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    args: ['--no-sandbox', '--enable-gpu', '--use-gl=angle', '--use-angle=gl'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', e => report.errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('institute:rpg:muted', 'true');
    // Skip approach walks for combat only; the well is entered by a real pointer below.
    setInterval(() => { const g = window.__game; if (g?.seeking && !g.awaitingDescent && g.world.exploring && !g.world.combatReady) g.world.engage(); }, 150);
    const timer = setInterval(() => { const g = window.__game; if (g?.world?.renderer) { g.world.renderer.setPixelRatio(.4); g.world.renderer.shadowMap.enabled = false; clearInterval(timer); } }, 20);
  });
  const state = async () => (await page.request.get(`${origin}/rpg/state?profileId=sam`)).json();
  async function boot() {
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__game?.state && !window.__game.busy, undefined, { timeout: 90000 });
    const skip = page.getByRole('button', { name: 'Skip guide', exact: true });
    if (await skip.isVisible()) await skip.click();
  }
  async function ready() {
    for (let n = 0; ; n++) {
      const demo = page.locator('[data-action="demo-go"]'); if (await demo.isVisible()) await demo.click();
      if (await page.evaluate(() => { const g = window.__game; return !!g.session && !g.busy && !g.panel; })) return;
      assert(n < 150, 'problem did not become ready'); await sleep(200);
    }
  }
  seed(2); await boot();
  await page.locator('[data-action="begin"]').click(); await ready();
  const answer = await page.evaluate(() => window.__game.session.problem.answer);
  await page.getByRole('textbox', { name: 'Your answer' }).fill(String(answer));
  await page.getByRole('button', { name: /Unleash/ }).click();
  await page.waitForFunction(() => window.__game.awaitingDescent, undefined, { timeout: 60000 });
  const cleared = await state(); assert.equal(cleared.expedition.cleared, true); assert.equal(cleared.expedition.difficultyModel, undefined);
  // Position beside the real well, then use the actual canvas pointer path to walk in.
  await page.evaluate(() => {
    const w = window.__game.world, at = w.descent.at;
    w.hero.position.copy(at); w.hero.position.x += 2.5; w.exploreRoute.length = 0;
  });
  await sleep(1000);
  await page.screenshot({ path: join(out, 'well.png') });
  const point = await page.evaluate(() => {
    const w = window.__game.world, p = w.descent.at.clone(); p.y = .4; p.project(w.camera);
    const r = w.renderer.domElement.getBoundingClientRect(); return { x: r.x + (p.x + 1) * r.width / 2, y: r.y + (1 - p.y) * r.height / 2 };
  });
  const descent = page.waitForResponse(r => r.url().endsWith('/rpg/descend'), { timeout: 60000 });
  await page.mouse.click(point.x, point.y);
  const descended = await (await descent).json();
  assert.equal(descended.expedition.tier, 3); assert.equal(descended.dungeonTier, 3);
  assert.equal(descended.expedition.depth, 5); assert.equal(descended.expedition.difficultyModel, 'tier-only');
  assert.notEqual(descended.expedition.regionId, cleared.expedition.regionId);
  assert.equal(descended.xp, cleared.xp); assert.deepEqual(descended.loot, cleared.loot);
  const replay = await page.request.post(`${origin}/rpg/descend`, { data: { profileId: 'sam', expeditionId: cleared.expedition.id } });
  assert.deepEqual(await replay.json(), descended);
  await ready(); await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game?.state && !window.__game.busy);
  assert.deepEqual(await state(), descended);
  assert.equal(await page.evaluate(() => window.__game.selectedTier), 3);
  report.cases.push({ mode: 'real guardian + canvas well + retry + reload', tier: 3, region: descended.expedition.regionId });
  // Force only the unavailable-portal condition; click the real fallback UI and real API.
  seed(100, true); await page.setViewportSize({ width: 390, height: 844 }); await boot();
  await page.evaluate(() => {
    const g = window.__game, open = g.world.openDescent;
    g.world.openDescent = () => undefined;
    g.showVictory({ xp: 90, kills: 1, levelUp: false, levelsGained: 0, item: null, newItems: [], duplicateItem: false, bossDefeated: true, spellId: 'ember' });
    g.world.openDescent = open;
  });
  assert.match(await page.locator('#rpg-dialog-content').innerText(), /Next floor · Tier 100/);
  await page.locator('[data-action="next-floor"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(out, 'fallback-mobile.png') });
  const fallback = page.waitForResponse(r => r.url().endsWith('/rpg/descend'));
  await page.locator('[data-action="next-floor"]').click();
  const capped = await (await fallback).json(); assert.equal(capped.expedition.tier, 100); assert.equal(capped.expedition.depth, 5);
  await ready();
  await page.getByRole('button', { name: 'Expeditions', exact: true }).click();
  await page.locator('#rpg-dialog-content [data-action="retreat"]').click();
  await page.locator('[data-action="confirm-retreat"]').click();
  await page.waitForFunction(() => window.__game.panel === 'map' && !window.__game.busy);
  assert.equal(await page.locator('#rpg-map-tier').inputValue(), '99');
  const retreated = await state(); assert.equal(retreated.xp, capped.xp); assert.deepEqual(retreated.loot, capped.loot);
  await page.locator('#rpg-map-tier').selectOption('1');
  const lower = page.waitForResponse(r => r.url().endsWith('/rpg/start'));
  await page.locator('[data-region="mosswood"]').click();
  const low = await (await lower).json(); assert.equal(low.expedition.tier, 1); assert.equal(low.expedition.difficultyModel, 'tier-only');
  report.cases.push({ mode: 'mobile fallback + cap + retreat + lower camp choice', tier: 100, retreatSuggestion: 99, lowerTier: 1 });
  await ready(); await page.screenshot({ path: join(out, 'lower-tier-mobile.png') });
  assert.deepEqual(report.errors, []);
  await context.close();
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (browser) await browser.close();
  if (web) await new Promise(r => web.httpServer.close(r));
  const exited = once(api, 'exit'); api.kill(); await exited;
  await writeFile(join(out, 'server.log'), logs);
}
