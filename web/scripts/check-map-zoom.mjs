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
    g.world.setZone('r1_sunmeadow');
    await g.loadTamer();
    await g.enterExploreMode();
    g.tamerPos.set(0, 0, -12);
    g.camYaw = Math.PI;
    for (let i = 0; i < 45; i++) {
      g.elapsed += 1 / 60;
      g.updateExplore(1 / 60);
    }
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
  const cdp = await page.context().newCDPSession(page);
  const send = async (type, ...touchPoints) => {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  const map = '[data-local-map-canvas]';
  const settle = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const shot = async name => {
    if (!process.env.SHOTS) return;
    await page.waitForTimeout(300); // let the browser tap highlight fade
    await page.screenshot({ path: `${process.env.SHOTS}/atlas${name}.png` });
  };
  // Measure actual projected terrain rather than incidental changes to animated marker pixels.
  await page.evaluate(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
      if (this.canvas.matches('[data-local-map-canvas]')) window.terrainRect = args;
      return draw.call(this, image, ...args);
    };
  });
  await tap('.iw-minimap-wrap');
  await settle();
  await shot('landscape');
  const rect = await page.locator(map).boundingBox();
  console.log('Landscape canvas:', rect);
  const x = Math.round(rect.x + rect.width * 0.45), y = Math.round(rect.y + rect.height * 0.38);
  const pinch = async (a, b) => {
    const pair = gap => [{x: x - gap, y, id: 1}, {x: x + gap, y, id: 2}];
    await send('touchStart', ...pair(a));
    await send('touchMove', ...pair(b));
    await send('touchEnd');
  };
  const terrain = () => page.evaluate(() => window.terrainRect);
  const anchor = ([left, top, width, height]) => [(x - rect.x - left) / width, (y - rect.y - top) / height];
  const near = (a, b, tolerance = 0.002) => assert(Math.abs(a - b) < tolerance, `${a} vs ${b}`);
  const sameAnchor = (a, b) => anchor(a).forEach((n, i) => near(n, anchor(b)[i]));
  const before = await terrain();
  await pinch(34, 68);
  const after = await terrain();
  await shot('pinch');
  near(after[2] / before[2], 2);
  sameAnchor(before, after);
  await center(map);
  assert.equal(await page.evaluate(() => visualViewport.scale), 1);
  const drag = async (at, dx, dy) => {
    await send('touchStart', { ...at, id: 1 });
    await send('touchMove', { x: at.x + dx, y: at.y + dy, id: 1 });
    await page.waitForTimeout(120); // end a deliberate drag, not a one frame fling
    await send('touchEnd');
  };
  await drag({ x, y }, 45, -20);
  const moved = await terrain();
  near(moved[0] - after[0], 45, 1);
  near(moved[1] - after[1], -20, 1);
  const tool = async key => { await tap(`[data-map-zoom="${key}"]`); await settle(); };
  await tool('fit');
  await shot('fit');
  const fit = await terrain();
  assert(fit[2] < before[2] && fit[0] >= 0 && fit[1] >= 0 && fit[1] + fit[3] <= rect.height);
  await tool('in');
  near((await terrain())[2] / fit[2], 1.5);
  await tool('out');
  near((await terrain())[2], fit[2]);
  await tool('you');
  assert.deepEqual(await terrain(), before);
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);
  await settle();
  assert((await terrain())[2] > before[2], 'Double tap should zoom the local map');
  await tool('you');
  console.log('Local pinch anchor, drag, buttons, double tap and recenter passed');
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -180);
  await page.waitForFunction(width => window.terrainRect[2] > width, before[2]);
  const wheeled = await terrain();
  sameAnchor(before, wheeled);
  await page.mouse.dblclick(x, y);
  assert((await terrain())[2] > wheeled[2]);
  await tool('you');
  const tab = async name => { await tap(`[data-map-tab="${name}"]`); await settle(); };
  await tab('world');
  await shot('world');
  const region = '[data-map-region="r1_sunmeadow"]';
  const selected = () => page.locator('.iw-map-pin.is-selected').getAttribute('data-map-region');
  assert.equal(await selected(), 'beacon_town');
  await drag(await center(region), 30, 0);
  assert.equal(await selected(), 'beacon_town');
  await tap(region);
  await settle();
  assert.equal(await selected(), 'r1_sunmeadow');
  const world = () => page.locator('.iw-map-content').boundingBox();
  const board = await world();
  await pinch(30, 60);
  near((await world()).width / board.width, 2);
  assert.equal(await selected(), 'r1_sunmeadow');
  await tab('local');
  assert.deepEqual(await terrain(), before);
  await tab('world');
  near((await world()).width / board.width, 2);
  await tool('fit');
  await tab('local');
  console.log('Wheel, double click, atlas pinch, region selection and tab state passed');
  for (const [width, height] of [[390,844],[320,568],[568,320],[844,390],[1280,720]]) {
    await page.setViewportSize({width,height});
    await settle();
    await center(map);
    await center('[data-close-map]');
    await tool('you');
    await shot(String(width));
    await tab('world');
    await center(region);
    await center('.iw-map-board');
    await center('[data-map-travel]');
    const bounds = await page.locator('.iw-map-board').boundingBox();
    const note = await page.locator('.iw-map-seams').boundingBox();
    assert(note.y >= bounds.y + bounds.height - 1, 'The atlas must not cover the travel instructions');
    await shot(`world${width}`);
    await tab('local');
    console.log('Rotation and controls passed:', width, height);
  }
  await tap('[data-close-map]');
  assert.equal(await page.locator(map).count(), 0);
  await tap('.iw-minimap-wrap');
  await settle();
  await center(map);
  assert.equal(await page.evaluate(() => visualViewport.scale), 1);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
