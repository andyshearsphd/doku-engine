// Win title by stars. Usage: node tests/stars.js http://localhost:PORT
// Solves level 1 three times: no slips (3 stars), one wrong guess (2), one wrong guess plus a hint (1).
const { chromium } = require('playwright');
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const out = {};
  for (const mode of ['clean', 'mistake', 'both']) {
    const ctx = await br.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(process.argv[2] + '/index.html'); await page.waitForTimeout(500);
    await page.tap('#btnPlay', { force: true }); await page.waitForTimeout(300);
    await page.tap('.lv:not(.locked)', { force: true }); await page.waitForTimeout(900);
    const sol = await page.evaluate(() => Engine.generate(4, { seed: Engine.hashString([CONFIG.seed, 'L0', 4, 1, 2, 0, 'v1'].join('|')), allowDiag: false, starter: true, maxTier: 2 }).sol);
    const n = sol.length, cell = (i) => `#board > :nth-child(${i + 1})`;
    const dbl = async (i) => { await page.tap(cell(i), { force: true }); await page.waitForTimeout(40); await page.tap(cell(i), { force: true }); await page.waitForTimeout(250); };
    if (mode !== 'clean') { // one wrong guess in a row-0 square that is not the answer
      await dbl(sol[0] === 0 ? 1 : 0); await page.waitForTimeout(500);
    }
    if (mode === 'both') { await page.tap('#btnHint', { force: true }); await page.waitForTimeout(500); }
    for (let r = 0; r < n; r++) { const i = r * n + sol[r]; const done = await page.evaluate((i) => document.querySelector('#board').children[i].innerHTML.includes('class="cat"'), i); if (!done) await dbl(i); }
    await page.waitForTimeout(1500);
    out[mode] = await page.evaluate(() => [document.querySelectorAll('#winSheet .st:not(.off)').length, (document.querySelector('#winSheet h2') || {}).textContent].join(' | '));
    out[mode + '_errors'] = errs.length;
    await ctx.close();
  }
  console.log(JSON.stringify(out)); await br.close();
})();
