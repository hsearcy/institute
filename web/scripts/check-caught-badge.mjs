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
    const { MonsterGame } = await import('/src/monsters/MonsterGame.ts');
    const { createOwnedMonster } = await import(shared + 'monsters.ts');
    const { TRAINERS } = await import(shared + 'wildreach.ts');
    const game = Object.create(MonsterGame.prototype);
    game.ui = new OverlayManager(document.body, {});
    const player = createOwnedMonster('emberfox', 5, 'one', { inParty: true, partySlot: 0 });
    const reserve = createOwnedMonster('burrpup', 3, 'two', { inParty: false });
    game.getBattlePlayer = () => player;
    window.encounter = mode => {
      game.state = { gender: 'boy', orbs: 4, monsters: mode === 'reserve' ? [player, reserve] : [player],
        discoveredSpecies: ['history', 'trainer'].includes(mode) ? ['burrpup'] : ['emberfox'] };
      game.battle = { wild: { spec: { speciesId: 'burrpup', level: 3 } }, wildHp: 20, wildMaxHp: 21,
        streak: 0, busy: false, statusText: '', trainer: mode === 'trainer' ? { def: TRAINERS[0], team: [reserve], teamIndex: 0 } : undefined };
      game.renderBattleHud();
    };
  }, '/@fs' + fileURLToPath(new URL('../../shared/src/', import.meta.url)));
  const badge = page.getByRole('img', { name: 'Caught before' });
  for (const [width, height] of [[1280, 720], [640, 360]]) {
    await page.setViewportSize({ width, height });
    for (const mode of ['new', 'history', 'trainer', 'reserve', 'new']) {
      await page.evaluate(mode => window.encounter(mode), mode);
      const caught = mode === 'history' || mode === 'reserve';
      assert.equal(await badge.count(), Number(caught), mode);
      if (caught) {
        assert(await page.locator('.iw-status-wild .iw-status-head').getByRole('img', { name: 'Caught before' }).isVisible());
        if (process.env.BADGE_PREVIEW && mode === 'history') await page.locator('.iw-status-wild').screenshot({ path: `${process.env.BADGE_PREVIEW}-${width}.png` });
      }
    }
  }
  console.log('Caught badge passed on desktop and small landscape');
} finally {
  await browser.close();
}
