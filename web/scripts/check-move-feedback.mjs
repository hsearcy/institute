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
    const { createOwnedMonster, applyMonsterXp, monsterXpForNextLevel } = await import(shared + 'monsters.ts');
    const game = Object.create(MonsterGame.prototype);
    const { MathGateClient } = await import('/src/monsters/MathGateClient.ts');
    window.game = game;
    game.mode = 'battle';
    game.client = Object.assign(Object.create(MathGateClient.prototype), { online: false });
    game.sound = { playHeal() {}, playUiPop() {} };
    game.vfx = { spawnHealBurst() {} };
    game.syncExploreHud = () => {};
    game.ui = new OverlayManager(document.body, {
      onBattleTonic: () => game.useBattleTonic(),
      onBuyShopItem: id => game.buyShopItem(id),
    });
    const player = createOwnedMonster('galeblade', 12, 'one', { inParty: true, partySlot: 0 });
    const reserve = createOwnedMonster('burrpup', 3, 'two', { inParty: true, partySlot: 1 });
    player.hp = 10;
    const prior = createOwnedMonster('galeblade', 11, 'one', { inParty: true, partySlot: 0 });
    const {monster, learnedMoves} = applyMonsterXp(prior, monsterXpForNextLevel(11));
    window.celebrate = () => { void game.ui.showLearnedMoves(monster, learnedMoves); };
    window.reward = () => {
      game.ui.setBattleVictoryBanner({title: 'XP'});
      game.ui.setBattleVictoryBanner({title: 'Galeblade learned Gale Cut!', learnedMoves,
        canContinue: true, onContinue: () => window.encounter('new')});
    };
    window.encounter = () => {
      game.state = { profileId: 'fixture', gender: 'boy', coins: 500, tonics: 2, orbs: 4, monsters: [player, reserve], discoveredSpecies: ['galeblade'] };
      game.battle = { playerMonsterId: player.id, wild: { spec: { speciesId: 'burrpup', level: 3 } }, wildHp: 20, wildMaxHp: 21,
        streak: 0, busy: false, statusText: 'Galeblade used Focus Edge! Attack is already at max!' };
      game.renderBattleHud();
    };
  }, '/@fs' + fileURLToPath(new URL('../../shared/src/', import.meta.url)));
  for (const [width, height] of [[1280,720],[720,420],[640,360]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => window.encounter('new'));
    const sizes = await page.locator('.iw-move-btn').evaluateAll(buttons => buttons.map(b => {
      const {width, height} = b.getBoundingClientRect();
      const key = b.querySelector('.iw-move-keycap').getBoundingClientRect();
      const title = b.querySelector('.iw-move-title').getBoundingClientRect();
      return [width,height,title.right <= key.left || title.top >= key.bottom, b.scrollWidth <= b.clientWidth];
    }));
    if (process.env.PREVIEW) await page.screenshot({path: `${process.env.PREVIEW}-${width}.png`});
    assert(await page.locator('.iw-battle-actions button').evaluateAll(buttons => buttons.every(b => {
      const box = b.getBoundingClientRect();
      return box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth;
    })));
    const tonic = page.locator('[data-battle-tonic]');
    await tonic.click({timeout: 2000});
    const picker = page.locator('.iw-tonic-picker');
    assert.match(await picker.innerText(), /Healing uses your turn/);
    assert.equal(await picker.locator('[data-tonic]:disabled').count(), 2);
    assert(await picker.locator('button').evaluateAll(bs => bs.every(b => b.getBoundingClientRect().bottom <= innerHeight)));
    if (process.env.PREVIEW) await page.screenshot({path: `${process.env.PREVIEW}-tonic-${width}.png`});
    await picker.getByText('Back').click();
    await page.waitForFunction(() => !window.game.battle.busy);
    assert.equal(await page.evaluate(() => window.game.state.tonics), 2);
    await tonic.click();
    await picker.locator('[data-tonic=tonic]').click();
    await page.waitForFunction(() => window.game.battle.pendingCounterTimer > 0, null, {timeout: 3000});
    assert.deepEqual(await page.evaluate(() => [window.game.state.tonics, window.game.getBattlePlayer().hp]), [1, 70]);
    await page.evaluate(() => window.reward());
    const reward = page.locator('.is-new-move');
    assert.match(await reward.innerText(), /NEW: Gale Cut/i);
    if (width === 1280) await reward.getByText('Continue').click();
    else await page.keyboard.press(width === 720 ? 'Enter' : 'NumpadEnter');
    await reward.waitFor({state: 'detached', timeout: 1500});
    await page.evaluate(() => window.celebrate());
    const dialog = page.getByRole('dialog');
    assert.match(await dialog.innerText(), /Galeblade learned Gale Cut!/);
    if (process.env.PREVIEW) await page.waitForTimeout(430);
    if (process.env.PREVIEW) await page.screenshot({path: `${process.env.PREVIEW}-reward-${width}.png`});
    await dialog.getByText('Continue').click();
    await dialog.waitFor({state: 'detached'});
    await page.evaluate(() => window.game.ui.showShopModal(window.game.state));
    for (const id of ['sunleaf', 'driftglass']) {
      await page.locator(`[data-buy-item=${id}]`).click({timeout: 3000});
      await page.waitForFunction(id => window.game.state[id + 'Tonics'] === 1, id, {timeout: 3000});
    }
    await page.locator('[data-close-shop]').click();
    console.log(width, sizes);
    assert.equal(sizes.length,4);
    for (const size of sizes) assert.deepEqual(size,[...sizes[0].slice(0,2),true,true]);
  }
} finally { await browser.close(); }
