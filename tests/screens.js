// Screenshot run, to compare how a game looks before and after a change.
// Usage: node tests/screens.js GAME_DIR OUT_DIR      then: node tests/screens.js --compare OUT_A OUT_B
// Compare lists every picture that differs and by how much. Same needs as tests/run.js.
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const P = require('./puzzle-list.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// the same "random" choices every time
const SEED = `(function(){var a=123456789;Math.random=function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();`;
const launch = () => chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });

async function compare(a, b) {
  const br = await launch(), page = await br.newPage(); let diff = 0;
  const names = [...new Set(fs.readdirSync(a).concat(fs.readdirSync(b)))].filter((f) => f.endsWith('.png')).sort();
  for (const f of names) {
    if (!fs.existsSync(path.join(a, f)) || !fs.existsSync(path.join(b, f))) { console.log('ONLY IN ONE  ' + f); diff++; continue; }
    const url = (d) => 'data:image/png;base64,' + fs.readFileSync(path.join(d, f)).toString('base64');
    const n = await page.evaluate(async ([u, v]) => {
      const px = async (s) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const p = await px(u), q = await px(v); if (p.length !== q.length) return -1; let n = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 24) n++;
      return n;
    }, [url(a), url(b)]);
    if (n) diff++;
    console.log((n ? 'DIFFERENT    ' : 'same         ') + f + (n ? ' (' + n + ' pixels)' : ''));
  }
  await br.close(); process.exit(diff ? 1 : 0);
}

(async () => {
  if (process.argv[2] === '--compare') return compare(process.argv[3], process.argv[4]);
  const dir = path.resolve(process.argv[2]), out = process.argv[3], C = P.loadConfig(dir);
  fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => {
    const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]));
    if (f.indexOf(dir) !== 0 || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port, br = await launch(), errs = [];
  async function fresh(hash, events) {
    const ctx = await br.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(SEED);
    if (!events) await ctx.route((u) => u.pathname.endsWith('/config.js'), async (r) => { try { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()) + ';CONFIG.notes=[];CONFIG.takeover={enabled:false};CONFIG.chase={enabled:false};' }); } catch (e) { /* the page closed meanwhile */ } });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(base + '/index.html' + (hash ? '#' + hash : ''), { waitUntil: 'load' }); await wait(500);
    return { ctx, page, tap: (s) => page.tap(s, { force: true }), shot: (n) => page.screenshot({ path: path.join(out, n.replace(/[^\w.-]/g, '_') + '.png'), animations: 'disabled' }) };
  }
  // open level 1 and say which squares are right
  async function level1(g) {
    await g.tap('#btnPlay'); await wait(300); await g.tap('.lv:not(.locked)'); await wait(900);
    return g.page.evaluate(() => { const L = (CONFIG.levels || [{ size: 4, starter: true, maxTier: 2 }])[0], s = L.starter ? 1 : 0; const p = Engine.generate(L.size, { seed: Engine.hashString([CONFIG.seed, 'L0', L.size, s, L.maxTier, 0, 'v1'].join('|')), allowDiag: false, starter: !!s, maxTier: L.maxTier }); return p.sol.map((c, r) => r * p.n + c); });
  }
  const isCat = (g, i) => g.page.evaluate((i) => document.querySelector('#board').children[i].innerHTML.includes('class="cat"'), i);
  const dbl = async (g, i) => { await g.page.evaluate((i) => { const c = () => document.querySelector('#board').children[i].click(); c(); c(); }, i); await wait(120); };
  const solve = async (g, right) => { let k = 0; for (const i of right) if (!(await isCat(g, i))) { await dbl(g, i); if (++k === 1) { await wait(1300); await g.shot('07-critter-placed'); } } };
  const popup = async (g, id) => { await g.page.waitForSelector('#' + id + '.active', { timeout: 8000 }); await wait(700); };

  let g = await fresh(); await g.shot('01-home');
  await g.tap('#btnAboutHome'); await wait(300); await g.shot('02-about'); await g.tap('#aboutBack'); await wait(300);
  await g.tap('#btnHelpHome'); await wait(300); await g.shot('03-help'); await g.tap('#helpOk'); await wait(100);
  await g.tap('#btnSettingsHome'); await wait(300); await g.shot('04-settings'); await g.ctx.close();
  g = await fresh(); await g.tap('#btnPlay'); await wait(400); await g.shot('05-levels'); await g.tap('#levelsBack'); await wait(100);
  let right = await level1(g); await g.shot('06-game'); await solve(g, right); await popup(g, 'ovWin'); await g.shot('08-win'); await g.ctx.close();
  g = await fresh(); right = await level1(g); let bad = 0;
  for (let i = 0; bad < ((C.rules && C.rules.lives) || 3) && i < 100; i++) if (right.indexOf(i) < 0) { await dbl(g, i); bad++; }
  await popup(g, 'ovLose'); await g.shot('09-lose'); await g.ctx.close();
  for (const c of (C.cameos || []).slice(0, 2)) { const h = c.hash || c.name; g = await fresh(h); await solve(g, await level1(g)); await popup(g, 'ovWin'); await g.shot('10-cameo-' + h); await g.ctx.close(); }
  if (C.rare && C.rare.enabled) { g = await fresh(C.rare.hash); right = await level1(g); for (const i of right) if (!(await isCat(g, i))) { await dbl(g, i); break; } await wait(1500); await g.shot('11-rare'); await g.ctx.close(); }
  for (const m of [C.finale].concat(C.milestones || [])) if (m && m.hash) { g = await fresh(m.hash); await wait(1000); await g.page.evaluate(() => document.querySelectorAll('.confetti,.piece').forEach((x) => { x.style.display = 'none'; })); await g.shot('12-milestone-' + m.hash); await g.ctx.close(); }
  for (const n of (C.notes || []).concat(C.streak && C.streak.every ? [C.streak] : [])) if (n.hash) { g = await fresh(n.hash, true); await wait(3000); await g.shot('13-note-' + n.hash); await g.ctx.close(); }
  g = await fresh(); await g.page.setViewportSize({ width: 844, height: 390 }); await wait(400); await g.shot('14-sideways'); await g.ctx.close();
  console.log(fs.readdirSync(out).length + ' pictures in ' + out + ', script errors: ' + JSON.stringify(errs));
  await br.close(); srv.close(); process.exit(errs.length ? 1 : 0);
})();
