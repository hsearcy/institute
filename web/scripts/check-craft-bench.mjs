// Run with a local Vite dev server: node scripts/check-craft-bench.mjs http://127.0.0.1:5188
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:5188');
assert(['localhost', '127.0.0.1'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  // Mount the actual world without starting the game or opening a save.
  await page.route('**/*', route => {
    const req = route.request();
    if (req.isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: '<body></body>' });
    if (!req.url().startsWith(origin.origin + '/') || req.method() !== 'GET') return route.abort();
    return route.continue();
  });
  await page.goto(origin.href);
  const result = await page.evaluate(async () => {
    const { createWildreachWorld } = await import('/src/monsters/WildreachWorld.ts');
    const { MonsterGame } = await import('/src/monsters/MonsterGame.ts');
    const { Scene, Vector3 } = await import('/node_modules/three/build/three.module.js');
    const { OverlayManager } = await import('/src/monsters/ui/OverlayManager.ts');
    const { MathGateClient } = await import('/src/monsters/MathGateClient.ts');
    await import('/src/monsters/ui/styles.css');
    const scene = new Scene();
    const shopLayer = document.createElement('div');
    shopLayer.className = 'iw-modal-backdrop iw-interactive iw-hidden';
    document.body.append(shopLayer);
    const game = window.game = Object.assign(Object.create(MonsterGame.prototype), {
      mode: 'explore', activeZoneId: 'r1_sunmeadow', world: createWildreachWorld(scene),
      tamerPos: new Vector3(-10, 0, -31), keys: new Set(),
      ui: Object.assign(Object.create(OverlayManager.prototype), { shopLayer, toast() {} }),
      client: Object.create(MathGateClient.prototype), sound: { playUiPop() {} }, syncExploreHud() {},
      state: { profileId: 'fixture', currentZoneId: 'r1_sunmeadow', badges: [], storyFlags: [],
        defeatedTrainers: [], collectedItems: [], battlesWon: 20, orbs: 0, xpBerries: 0, tonics: 0 },
    });
    // All POSTs are blocked above. An online timeout must not grant a local item.
    game.client.online = true;
    const unlocked = { ...game.state, badges: ['badge_sunleaf'], storyFlags: ['compass_sunleaf_lit'] };
    const failed = await game.client.sendAction(unlocked, { type: 'craft', recipe: 'berry', revision: 0 })
      .then(() => false, () => true);
    if (!failed || unlocked.xpBerries !== 0) throw Error('Unconfirmed craft');
    game.client.online = false;
    game.world.setStoryVisuals(game.state);
    const bench = scene.getObjectByName('Craft Bench');
    const locked = !bench.visible;
    game.state.badges.push('badge_sunleaf');
    game.state.storyFlags.push('compass_sunleaf_lit');
    game.world.setStoryVisuals(game.state);
    const far = !game.nearCraftBench();
    const vel = new Vector3();
    for (let i = 0; i < 50; i++) game.stepExploreLocomotion(game.tamerPos, vel, 0, -1, 10, 1 / 60, 0.55);
    game.openCraftBench();
    return { locked, far, visible: bench.visible, near: game.nearCraftBench(), stopped: game.tamerPos.z > -35 };
  });
  assert.deepEqual(result, { locked: true, far: true, visible: true, near: true, stopped: true });
  for (const [width, height] of [[1280, 720], [720, 420]]) {
    await page.setViewportSize({ width, height });
    for (const b of await page.locator('[data-recipe]').all()) {
      const box = await b.boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= height && box.x + box.width <= width);
    }
  }
  for (const id of ['orbs', 'tonic', 'berry']) await page.locator(`[data-recipe=${id}]`).click({timeout: 3000});
  assert.equal(await page.locator('[data-recipe]:disabled').count(), 5);
  const state = await page.evaluate(() => window.game.state);
  assert.deepEqual([state.orbs, state.tonics, state.xpBerries, state.crafting.revision], [3, 1, 1, 3]);
  await page.evaluate(() => {
    window.game.state.battlesWon = 100;
    window.game.openCraftBench();
  });
  for (const id of ['sunleaf', 'driftglass']) await page.locator(`[data-recipe=${id}]`).click({timeout: 3000});
  assert.deepEqual(await page.evaluate(() => [window.game.state.sunleafTonics, window.game.state.driftglassTonics]), [1, 1]);
  await page.getByText('Close', {exact:true}).click();
  assert.equal(await page.locator('[data-craft-bench]').count(), 0);
  console.log('Bench unlock, approach, both layouts, five offline recipes and close passed');
} finally {
  await browser.close();
}
