// Run against a loopback Vite server. Disposable explorer, no backend or saved profiles.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:5198');
assert(['127.0.0.1', 'localhost'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  await page.route('**/*', route => {
    const req = route.request();
    if (req.isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body:
      '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><div id="app"><canvas id="game-canvas"></canvas></div>' });
    const url = new URL(req.url());
    if (url.origin !== origin.origin || req.method() !== 'GET' || url.searchParams.has('profileId') ||
        /^\/(api|monsters|tutor)\//.test(url.pathname)) return route.abort();
    return route.continue();
  });
  await page.goto(origin.href);
  await page.evaluate(async () => {
    await import('/src/monsters/ui/styles.css');
    const { MonsterGame } = await import('/src/monsters/MonsterGame.ts');
    const g = window.g = new MonsterGame(document.querySelector('canvas'));
    const { state } = await g.client.createProfile({ name: 'Scout', gradeBand: 'g23', cloakColor: 'sage' });
    g.state = g.client.applyOfflineAction(state, { type: 'pick_starter', speciesId: 'emberfox' }).state;
    g.state.storyFlags.push('town_rival_intro_done', 'first_capture_tutorial_done', 'story_beat_birchlight_arrival');
    g.client.nextProblem = async () => ({ id: 'local_test', prompt: '2 + 3', spoken: 'Two plus three', answer: 5,
      skill: 'add_within_20', difficulty: 0.1, hint: 'Count on.' });
    g.world.setZone('r1_sunmeadow');
    await g.loadTamer();
    await g.enterExploreMode();
    g.tamerPos.set(0, 0, -12);
    g.camYaw = Math.PI;
    await g.spawnWild({ id: 'r1-puffowl-1', speciesId: 'puffowl', level: 2, homeX: -1.6, homeZ: -4.2, roamRadius: 8.5 }, g.zoneLoadSeq);
    window.step = (frames = 1) => {
      for (let i = 0; i < frames; i++) {
        g.elapsed += 1 / 60;
        g.vfx.update(1 / 60);
        if (g.mode === 'explore') g.updateExplore(1 / 60);
        if (g.mode === 'battle') g.updateBattle(1 / 60);
      }
    };
    window.step(45);
  });
  page.setDefaultTimeout(20000);
  const center = async selector => page.locator(selector).first().evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight || !el.contains(document.elementFromPoint(x,y)))
      throw Error(`Cannot tap ${el.className} ${JSON.stringify(r)}`);
    return { x, y };
  });
  const tap = async selector => {
    const { x, y } = await center(selector);
    await page.touchscreen.tap(x, y);
  };
  const stick = '.iw-stick', jump = '.iw-touch-jump', orb = '.iw-touch-orb', action = '.iw-prompt-chip';
  assert(await page.locator(stick).isVisible(), 'Touch explorer needs a movement stick');
  for (const [width, height] of [[1280,720],[720,420],[390,844],[640,360]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => { step(); done(); })));
    for (const sel of [stick, jump, orb, action, '.iw-minimap-wrap']) await center(sel);
    assert.match(await page.locator(action).innerText(), /Attack Puffowl/);
    if (process.env.SHOTS && !process.env.HUD_ONLY) {
      await page.evaluate(() => g.post.render());
      await page.screenshot({ path: `${process.env.SHOTS}/touch${width}.png` });
    }
  }
  // Use real simultaneous contacts, not synthesized mouse clicks.
  const cdp = await page.context().newCDPSession(page);
  const send = async (type, ...touchPoints) => {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  const left = { ...await center(stick), id: 1 };
  const up = { ...left, y: left.y - 50 };
  const yaw = await page.evaluate(() => g.camYaw);
  await send('touchStart', left);
  await send('touchMove', up);
  assert(await page.evaluate(() => { step(10); return g.ui.touch.sprint && g.tamerPos.z > -12; }), 'Run');
  await send('touchStart', up, { ...await center(jump), id: 2 });
  assert(await page.evaluate(() => g.tamerAirborne), 'Jump during run');
  assert.equal(await page.evaluate(() => g.camYaw), yaw);
  await send('touchEnd');
  assert.equal(await page.evaluate(() => g.ui.touch.z), 0);
  const look = { x: 350, y: 150, id: 2 };
  await send('touchStart', left);
  await send('touchStart', left, look);
  await send('touchMove', up, { ...look, x: 410 });
  assert(await page.evaluate(() => g.dragging && g.ui.touch.sprint && g.camYaw < Math.PI), 'Move and look');
  await send('touchCancel');
  assert(await page.evaluate(() => !g.dragging && !g.ui.touch.z), 'Interrupted gesture');
  await page.evaluate(() => { g.camYaw = Math.PI; step(55); });
  const aim = { ...await center(orb), id: 1 };
  await send('touchStart', aim);
  assert(await page.evaluate(() => { step(); return g.sneakAiming && !!g.sneakTarget; }), 'Aim at Puffowl');
  await send('touchCancel');
  assert(await page.evaluate(() => !g.sneakAiming && !g.sneakBusy), 'Cancellation must not throw');
  await send('touchStart', aim);
  await page.evaluate(() => { step(); g.openExplorerMenu(); step(); });
  await send('touchEnd');
  assert(!await page.locator(stick).isVisible());
  assert(await page.evaluate(() => !g.sneakAiming && !g.sneakBusy), 'Menu interrupts throw');
  await page.evaluate(() => { g.ui.closeExplorerMenu(); step(); });
  await send('touchStart', aim);
  await page.evaluate(() => step());
  await send('touchEnd');
  await page.waitForSelector('[data-math-input]', { timeout: 3500 });
  await tap('.iw-math-mini-btn:has-text("Back")');
  await page.evaluate(() => step());
  assert(await page.locator(stick).isVisible());
  console.log('Touch layout, running, jumping, camera, interruptions and Capture Orb passed');

  // Trigger the tutorial at the gate, then advance with fingers only.
  await page.evaluate(() => {
    g.tamerPos.set(0, 0, -19);
    g.tamerVel.set(0, 0, 0);
    g.camYaw = Math.PI;
    g.state.storyFlags = g.state.storyFlags.filter(s => s !== 'first_capture_tutorial_done');
    step(2);
  });
  assert(await page.evaluate(() => g.ui.isDialogueOpen()));
  for (let i = 0; i < 7 && await page.evaluate(() => g.ui.isDialogueOpen()); i++) await tap('.iw-atlas-advance');
  await page.evaluate(() => step());
  assert(!await page.locator(stick).isVisible());
  assert(!await page.locator('[data-explore-tutorial]').isVisible());
  await page.evaluate(() => step(240));
  assert.equal(await page.evaluate(() => g.firstHuntTutorial?.stage), 'lead_out');
  assert.match(await page.locator('[data-explore-tutorial]').innerText(), /Tap to Attack/);
  await tap('[data-explore-tutorial]');
  const advanceUntil = fn => page.waitForFunction(fn, null, { polling: 40, timeout: 9000 });
  await advanceUntil(() => { step(8); return g.mode === 'battle'; });
  assert.equal(await page.evaluate(() => g.battle.tutorialLock), 'orb_only');
  assert(!await page.locator(stick).isVisible());
  const shot = async name => {
    if (!process.env.SHOTS) return;
    await page.waitForTimeout(280);
    await page.evaluate(() => g.post.render());
    await page.screenshot({ path: `${process.env.SHOTS}/touch${name}.png` });
  };
  await page.evaluate(() => step(55));
  await shot('battle');
  await tap('[data-battle-orb]');
  await page.waitForSelector('[data-math-input]', { timeout: 3500 });
  assert.equal(await page.locator('[data-math-input]').getAttribute('inputmode'), 'none');
  await shot('math');
  await tap('.iw-num-key:text-is("5")');
  await tap('[data-math-submit]');
  await advanceUntil(() => { step(8); return !!document.querySelector('[data-nickname-save]'); });
  await shot('catch');
  await tap('[data-nickname-save]');
  await page.waitForFunction(() => g.state.monsters.length === 2 && g.state.storyFlags.includes('first_capture_tutorial_done'), null, { timeout: 5000 });
  console.log('Tutorial, attack, battle, keypad and first catch passed');

  await page.waitForFunction(() => g.ui.isDialogueOpen(), null, { timeout: 5000 });
  for (let i = 0; i < 9 && await page.evaluate(() => g.ui.isDialogueOpen()); i++) await tap('.iw-atlas-advance');
  await page.setViewportSize({width: 390, height: 844});
  await page.evaluate(async () => {
    await g.spawnWild({ id: 'scout-test', speciesId: 'puffowl', level: 6, homeX: g.tamerPos.x, homeZ: g.tamerPos.z + 8, roamRadius: 3 }, g.zoneLoadSeq);
    step(60);
  });
  await advanceUntil(() => { step(); return g.canControlExplorer() && !!g.contextAction; });
  // Attack without lifting the thumb steering the explorer.
  const move = { ...await center(stick), id: 1 };
  const forward = { ...move, y: move.y - 25 };
  await send('touchStart', move);
  await send('touchMove', forward);
  await page.evaluate(() => step(2));
  await send('touchStart', forward, { ...await center(action), id: 2 });
  await send('touchEnd');
  await advanceUntil(() => { step(8); return g.mode === 'battle'; });
  await page.evaluate(() => step(60));
  await shot('portrait');
  for (const sel of ['[data-battle-orb]', '[data-battle-party]', '[data-battle-tonic]', '.iw-run-btn:has-text("Run")']) await center(sel);
  await tap('[data-move-id]');
  await page.waitForSelector('[data-math-input]', { timeout: 3500 });
  await shot('portraitMath');
  await tap('.iw-num-key:text-is("5")');
  await tap('[data-math-submit]');
  await advanceUntil(() => { step(8); return g.battle?.streak === 1; });
  console.log('Portrait wild encounter and move passed');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
