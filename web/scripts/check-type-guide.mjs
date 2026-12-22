// Run against a local Vite server. No game boot or save requests.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:5188');
assert(['localhost', '127.0.0.1'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.route('**/*', route => {
    const req = route.request();
    if (req.isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
    if (!req.url().startsWith(origin.origin + '/') || req.method() !== 'GET') return route.abort();
    return route.continue();
  });
  await page.goto(origin.href);
  await page.evaluate(async shared => {
    await import('/src/monsters/ui/styles.css');
    const { OverlayManager } = await import('/src/monsters/ui/OverlayManager.ts');
    const { createOwnedMonster, ELEMENT_LABELS, elementMultiplier } = await import(shared + 'monsters.ts');
    const player = createOwnedMonster('galeblade', 12, 'one', { inParty: true, partySlot: 0 });
    const ui = new OverlayManager(document.body, {});
    window.ui = ui;
    window.state = { monsters: [player], discoveredSpecies: ['galeblade'], xpBerries: 0, tonics: 0 };
    window.encounter = () => ui.renderBattleHud({ player, party: [player], wildSpeciesId: 'scuttlet',
      wildCaughtBefore: true, wildLevel: 12, wildHp: 10, wildMaxHp: 20, orbs: 2, tonicStock: 0,
      streak: 0, catchPercent: 10, busy: false });
    const types = Object.keys(ELEMENT_LABELS);
    window.expected = Object.fromEntries(types.map(t => [t, types.filter(d => elementMultiplier(t,d) > 1.05).map(d => ELEMENT_LABELS[d])]));
  }, '/@fs' + fileURLToPath(new URL('../../shared/src/', import.meta.url)));
  page.setDefaultTimeout(3000);
  const guide = page.locator('.iw-type-guide[open]');
  for (const [width,height] of [[1280,1000],[1280,720],[720,420],[640,360]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => window.encounter());
    const badge = page.locator('[data-guide-type=flying]');
    assert(await page.locator('.iw-type-link .iw-el-pill').evaluateAll(pills =>
      pills.every(pill => !getComputedStyle(pill, '::after').content.includes('?'))), 'Type badges should not show question marks');
    assert(await page.locator('.iw-status-name').evaluateAll(ns => ns.every(n => n.scrollWidth <= n.clientWidth)));
    await badge.click();
    assert(await page.evaluate(() => window.ui.isAnyOverlayOpen()));
    assert.match(await guide.locator('header').textContent(), /Galeblade.*Rock.*2×/s);
    assert.equal(await guide.locator('tr[data-move]').first().getAttribute('data-move'), 'flying');
    assert.deepEqual(await guide.evaluate(g => Object.fromEntries([...g.querySelectorAll('[data-move]')].map(row =>
      [row.dataset.move, [...row.querySelectorAll('td .iw-el-pill')].map(p => p.textContent)]))), await page.evaluate(() => window.expected));
    assert(await guide.evaluate(g => [g, g.querySelector('section')].every(n => n.scrollWidth <= n.clientWidth)));
    if (process.env.PREVIEW) await guide.screenshot({path:`${process.env.PREVIEW}-${height}.png`});
    await guide.locator('tr[data-move]').last().scrollIntoViewIfNeeded();
    assert(await guide.evaluate(g => g.querySelector('tbody tr:last-child').getBoundingClientRect().bottom <= g.querySelector('footer').getBoundingClientRect().top + 1));
    await page.keyboard.press('Escape');
    await guide.waitFor({state:'hidden'});
    assert(await badge.evaluate(n => n === document.activeElement));
    await page.locator('[data-guide-type=water]').click();
    assert.match(await guide.locator('header').textContent(), /Scuttlet.*Grass.*2×/s);
    await guide.getByText('Close').click();
    assert(!await page.evaluate(() => window.ui.isAnyOverlayOpen()));
    console.log(width, height, 'passed');
  }
  await page.evaluate(() => window.ui.showPartyMenu(window.state));
  await page.locator('.iw-party-card [data-guide-type=bug]').click();
  await guide.getByText('Close').click();
  assert(await page.evaluate(() => window.ui.isPartyOpen()));
  await page.evaluate(() => window.ui.showBestiary(window.state));
  await page.locator('.iw-bestiary-head [data-guide-type=flying]').press('Enter');
  await guide.getByText('Close').click();
  console.log('Party and Bestiary passed');
} finally { await browser.close(); }
