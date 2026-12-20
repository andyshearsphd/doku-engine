// Double tap control checks. Usage: node tests/taps.js http://localhost:PORT
const { chromium } = require('playwright');
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(process.argv[2] + '/index.html'); await page.waitForTimeout(500);
  if (process.argv[3] === 'cycle') { // simulate an old save that says controls: cycle, then reload
    await page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.indexOf('cat-puzzle-') === 0) || ('cat-puzzle-' + Engine.hashString(CONFIG.seed + '|' + CONFIG.title).toString(36)); const o = JSON.parse(localStorage.getItem(k) || '{}'); o.controls = 'cycle'; localStorage.setItem(k, JSON.stringify(o)); });
    await page.reload(); await page.waitForTimeout(500);
  }
  // Settings must have no Controls row
  await page.tap('#btnSettingsHome', { force: true }); await page.waitForTimeout(300);
  const noCtl = await page.evaluate(() => !document.querySelector('#tgCtl') && !/Controls/.test(document.querySelector('#settingsSheet').textContent));
  await page.evaluate(() => document.querySelector('#ovSettings').classList.remove('active'));
  await page.tap('#btnPlay', { force: true }); await page.waitForTimeout(300);
  await page.tap('.lv:not(.locked)', { force: true }); await page.waitForTimeout(900);
  const sol = await page.evaluate(() => Engine.generate(4, { seed: Engine.hashString([CONFIG.seed, 'L0', 4, 1, 2, 0, 'v1'].join('|')), allowDiag: false, starter: true, maxTier: 2 }).sol);
  const n = sol.length;
  const state = (i) => page.evaluate((i) => { const h = document.querySelector('#board').children[i].innerHTML; return h.includes('class="cat"') ? 'cat' : h.includes('x bad') ? 'bad' : h.includes('class="x') ? 'x' : 'empty'; }, i);
  const lives = () => page.evaluate(() => document.querySelectorAll('#lives > :not(.lost)').length);
  const cell = (i) => `#board > :nth-child(${i + 1})`;
  // pick empty wrong cells
  const wrong = []; for (let i = 0; i < n * n; i++) if (sol[Math.floor(i / n)] !== i % n && (await state(i)) === 'empty') wrong.push(i);
  const [w1, w2, w3] = wrong;
  const L0 = await lives(); const res = {};
  await page.tap(cell(w1), { force: true }); await page.waitForTimeout(60); res.A_instantX = await state(w1);
  await page.waitForTimeout(500); await page.tap(cell(w1), { force: true }); await page.waitForTimeout(60); res.A_removeAtOnce = await state(w1);
  await page.waitForTimeout(500);
  // B: fast double tap on empty wrong cell = cat try (wrong) 
  await page.tap(cell(w2), { force: true }); await page.waitForTimeout(40); await page.tap(cell(w2), { force: true }); await page.waitForTimeout(150);
  res.B_fastDouble = await state(w2); res.B_lostLife = L0 - (await lives());
  // C: old X, two quick taps = a critter try (wrong square, so it costs a life)
  await page.tap(cell(w3), { force: true }); await page.waitForTimeout(600);
  await page.tap(cell(w3), { force: true }); await page.waitForTimeout(40); await page.tap(cell(w3), { force: true }); await page.waitForTimeout(150);
  res.C_quickOnOldX = await state(w3); res.C_lives = await lives();
  // C2: old X on a right square, double tap places the cat
  let rc = -1; for (let r = 0; r < n; r++) { const c = r * n + sol[r]; if ((await state(c)) === 'empty' && c !== w1 && c !== w2 && c !== w3) { rc = c; break; } }
  if (rc >= 0) { await page.tap(cell(rc), { force: true }); await page.waitForTimeout(600); await page.tap(cell(rc), { force: true }); await page.waitForTimeout(40); await page.tap(cell(rc), { force: true }); await page.waitForTimeout(250); res.C2_doubleOnOldX = await state(rc); }
  // D: correct cell fast double = cat
  const r = 0, ci = r * n + sol[r]; if ((await state(ci)) === 'empty') { await page.tap(cell(ci), { force: true }); await page.waitForTimeout(40); await page.tap(cell(ci), { force: true }); await page.waitForTimeout(200); }
  res.D_correctDouble = await state(ci); res.noControlsRow = noCtl;
  // E: a relaxed double tap (about 400 ms between taps) must place a critter try
  const w4 = wrong.find(x => x !== w1 && x !== w2 && x !== w3);
  await page.tap(cell(w4), { force: true }); await page.waitForTimeout(380); await page.tap(cell(w4), { force: true }); await page.waitForTimeout(150);
  res.E_slowDouble = await state(w4);
  // F: undo after a mark
  await page.waitForTimeout(400);
  console.log(JSON.stringify(res), 'errors', JSON.stringify(errs));
  await br.close();
})();
