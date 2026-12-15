// Run against a local Vite dev server with node scripts/check-hint-focus.mjs
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:5188');
assert(['localhost', '127.0.0.1'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ hasTouch: true });
  await page.route('**/*', route => {
    const req = route.request();
    if (req.isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: '<body></body>' });
    if (!req.url().startsWith(origin.origin + '/') || req.method() !== 'GET') return route.abort();
    return route.continue();
  });
  await page.goto(origin.href);
  await page.evaluate(async () => {
    const { OverlayManager } = await import('/src/monsters/ui/OverlayManager.ts');
    const ui = new OverlayManager(document.body, {});
    window.showProblem = asyncHint => ui.showMathGate({
      actionLabel: 'Test', streak: 0, onSpeak() {},
      problem: { skill: 'Addition', prompt: '9 + 3', answer: 12, hint: 'Make ten first.' },
      onFetchExplain: asyncHint ? () => new Promise(resolve => { window.finishHint = resolve; }) : undefined,
    });
  });
  const input = page.locator('[data-math-input]');
  const hint = page.locator('[data-math-hint]');
  for (const delayed of [false, true]) {
    await page.evaluate(value => window.showProblem(value), delayed);
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-math-input'));
    await page.keyboard.type('1');
    await hint.click();
    assert(await input.evaluate(el => el === document.activeElement), 'Hint must immediately return focus');
    await page.keyboard.type('2');
    assert.equal(await input.inputValue(), '12');
    if (delayed) {
      await page.evaluate(() => { document.body.appendChild(document.createElement('button')).focus(); window.finishHint('Try ten.'); });
      await hint.waitFor();
      assert.equal(await input.evaluate(el => el === document.activeElement), false, 'Late hint must not steal focus');
    }
    await hint.tap();
    assert(await input.evaluate(el => el === document.activeElement), 'Cached hint must restore focus');
    assert.equal(await input.inputValue(), '12');
  }
  console.log('Hint focus passed: immediate, delayed, cached, touch, partial answer, no late focus steal');
} finally { await browser.close(); }
