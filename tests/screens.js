// Screenshot run for regression checks. Usage: node tests/screens.js http://localhost:PORT OUTDIR
// Run it against two builds and compare the PNGs. Needs playwright and a Chrome at /usr/bin/google-chrome.
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.argv[2], out = process.argv[3];
fs.mkdirSync(out, { recursive: true });
const SEED = `(function(){var a=123456789;Math.random=function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();`;
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  async function fresh(hash, seedProgress) {
    const ctx = await br.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    await ctx.addInitScript(SEED);
    if (seedProgress) await ctx.addInitScript((k) => {}, 0);
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/index.html' + (hash || ''), { waitUntil: 'load' });
    await page.waitForTimeout(500);
    return { ctx, page };
  }
  const shot = async (page, name) => { await page.screenshot({ path: `${out}/${name}.png`, animations: 'disabled' }); };
  const tap = async (page, sel) => page.tap(sel, { force: true });
  async function solveLevel0(page, n) {
    const sol = await page.evaluate(() => Engine.generate(4, { seed: Engine.hashString([CONFIG.seed, 'L0', 4, 1, 2, 0, 'v1'].join('|')), allowDiag: false, starter: true, maxTier: 2 }).sol);
    return sol;
  }
  let { ctx, page } = await fresh('');
  await shot(page, '01-home');
  await tap(page, '#btnAboutHome'); await page.waitForTimeout(300); await shot(page, '02-about');
  await tap(page, '#aboutBack'); await page.waitForTimeout(300);
  await tap(page, '#btnHelpHome'); await page.waitForTimeout(300); await shot(page, '03-help');
  await page.evaluate(() => document.querySelector('#ovHelp').classList.remove('active'));
  await tap(page, '#btnSettingsHome'); await page.waitForTimeout(300); await shot(page, '04-settings');
  await ctx.close();
  // game
  ({ ctx, page } = await fresh(''));
  await tap(page, '#btnPlay'); await page.waitForTimeout(400); await shot(page, '05-levels');
  await tap(page, '.lv:not(.locked)'); await page.waitForTimeout(900); await shot(page, '06-game');
  const sol = await solveLevel0(page);
  const n = sol.length;
  // place all but last
  const board = async (i) => page.tap(`#board > :nth-child(${i + 1})`, { force: true });
  for (let r = 0; r < n; r++) {
    const i = r * n + sol[r];
    const st = await page.evaluate((i) => document.querySelector('#board').children[i].innerHTML.includes('class="cat"'), i);
    if (st) continue;
    await board(i); await board(i); await page.waitForTimeout(120);
    if (r === 1) await shot(page, '07-game-placed');
  }
  await page.waitForTimeout(1600);
  await shot(page, '08-win');
  await ctx.close();
  // lose
  ({ ctx, page } = await fresh(''));
  await tap(page, '#btnPlay'); await page.waitForTimeout(300);
  await tap(page, '.lv:not(.locked)'); await page.waitForTimeout(900);
  const sol2 = await solveLevel0(page);
  let bad = 0;
  for (let i = 0; i < n * n && bad < 3; i++) {
    if (sol2[Math.floor(i / n)] === i % n) continue;
    const empty = await page.evaluate((i) => document.querySelector('#board').children[i].innerHTML.trim() === '', i);
    if (!empty) continue;
    await board(i); await board(i); bad++; await page.waitForTimeout(150);
  }
  await page.waitForTimeout(1200);
  await shot(page, '09-lose');
  await ctx.close();
  // cameos after a win
  for (const h of ['cunty', 'tiddies']) {
    ({ ctx, page } = await fresh('#' + h));
    await tap(page, '#btnPlay'); await page.waitForTimeout(300);
    await tap(page, '.lv:not(.locked)'); await page.waitForTimeout(900);
    const s = await solveLevel0(page);
    for (let r = 0; r < n; r++) {
      const i = r * n + s[r];
      const st = await page.evaluate((i) => document.querySelector('#board').children[i].innerHTML.includes('class="cat"'), i);
      if (st) continue; await board(i); await board(i); await page.waitForTimeout(100);
    }
    await page.waitForTimeout(1800); await shot(page, '10-cameo-' + h);
    await ctx.close();
  }
  // ollie
  ({ ctx, page } = await fresh('#ollie'));
  await tap(page, '#btnPlay'); await page.waitForTimeout(300);
  await tap(page, '.lv:not(.locked)'); await page.waitForTimeout(900);
  const s3 = await solveLevel0(page);
  let placed = 0;
  for (let r = 0; r < n && placed < 1; r++) {
    const i = r * n + s3[r];
    const st = await page.evaluate((i) => document.querySelector('#board').children[i].innerHTML.includes('class="cat"'), i);
    if (st) continue; await board(i); await board(i); placed++; await page.waitForTimeout(150);
  }
  await page.waitForTimeout(900); await shot(page, '11-ollie-bubble');
  const cnt = await page.evaluate(() => document.querySelectorAll('#board svg').length);
  console.log('board svgs', cnt);
  await ctx.close();
  // finale & shelly
  for (const h of ['finale', 'shelly']) {
    ({ ctx, page } = await fresh('#' + h));
    await page.waitForTimeout(1500); await shot(page, '12-' + h);
    await ctx.close();
  }
  console.log('errors', JSON.stringify(errs));
  await br.close();
})();
