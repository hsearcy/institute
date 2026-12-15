// Run with a local Vite dev server: node scripts/check-town-gate.mjs http://127.0.0.1:5188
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
    const game = Object.create(MonsterGame.prototype);
    game.world = createWildreachWorld(new Scene());
    game.activeZoneId = 'r1_sunmeadow';
    let nearest = Infinity, runs = 0;
    for (const fps of [15, 60]) {
      for (const dx of [-0.4, 0, 0.4]) {
        for (let x = -5; x <= 5; x += 0.25) {
          const pos = new Vector3(x, 0, -59), vel = new Vector3();
          for (let i = 0; i < fps * 2; i++) {
            game.stepExploreLocomotion(pos, vel, dx, -1, 10, 1 / fps, 0.55);
            nearest = Math.min(nearest, pos.z);
          }
          runs++;
        }
      }
    }
    const south = new Vector3(0, 0, -25), vel = new Vector3();
    for (let i = 0; i < 60; i++) game.stepExploreLocomotion(south, vel, 0, 1, 10, 1 / 60, 0.55);
    return { runs, nearest, south: south.z };
  });
  console.log(result);
  assert(result.nearest > -66, 'Escaped through the north wall');
  assert(result.nearest < -60, 'Cannot reach the Way Arch interaction');
  assert(result.south > -22, 'The normal south exit must remain physically passable');
} finally {
  await browser.close();
}
