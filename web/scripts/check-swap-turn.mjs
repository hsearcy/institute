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
  const results = await page.evaluate(async shared => {
    await import('/src/monsters/ui/styles.css');
    const { OverlayManager } = await import('/src/monsters/ui/OverlayManager.ts');
    const { MonsterGame } = await import('/src/monsters/MonsterGame.ts');
    const { createOwnedMonster } = await import(shared + 'monsters.ts');
    const { TRAINERS } = await import(shared + 'wildreach.ts');
    const game = Object.create(MonsterGame.prototype);
    game.ui = new OverlayManager(document.body, {});
    game.mode = 'battle';
    game.sound = { playUiPop() {} };
    game.vfx = { spawnHealBurst() {} };
    game.ensureLeadPartnerActor = async () => {};
    game.waitMs = async () => {};
    const results = [];
    for (const mode of ['wild', 'trainer', 'faint', 'cancel', 'ended']) {
      const lead = createOwnedMonster('emberfox', 5, 'one', { inParty: true, partySlot: 0 });
      const next = createOwnedMonster('burrpup', 3, 'two', { inParty: true, partySlot: 1 });
      const forced = mode === 'faint';
      if (forced) lead.hp = 0;
      game.state = { gender: 'boy', orbs: 4, monsters: [lead, next], discoveredSpecies: [] };
      game.battle = { playerMonsterId: lead.id, wild: { spec: { speciesId: 'burrpup', level: 3 } },
        wildHp: 20, wildMaxHp: 21, streak: 0, busy: forced, statusText: '',
        trainer: mode === 'trainer' ? { def: TRAINERS[0], team: [next], teamIndex: 0 } : undefined };
      const replies = [];
      game.executeWildCounterattack = () => replies.push([game.getBattlePlayer().id, game.battle.busy]);
      if (forced) await game.handlePlayerFaint();
      else game.openBattlePartyPicker(false);
      const warned = document.body.textContent.includes('Switching uses your turn');
      if (mode === 'cancel') document.querySelector('[data-close-party]').click();
      else {
        document.querySelector('.iw-party-card-actions button:not(:disabled)').click();
        if (mode === 'ended') game.battle = { ...game.battle, busy: false };
        if (mode === 'trainer') void game.triggerBattleSwap(lead.id);
      }
      await new Promise(resolve => setTimeout(resolve, 0));
      results.push([mode, game.getBattlePlayer().id, replies, game.battle.busy, warned]);
    }
    return results;
  }, '/@fs' + fileURLToPath(new URL('../../shared/src/', import.meta.url)));
  assert.deepEqual(results, [
    ['wild', 'two', [['two', true]], true, true],
    ['trainer', 'two', [['two', true]], true, true],
    ['faint', 'two', [], false, false],
    ['cancel', 'one', [], false, true],
    ['ended', 'two', [], false, true],
  ]);
  console.log('Battle switch checks passed');
} finally {
  await browser.close();
}
