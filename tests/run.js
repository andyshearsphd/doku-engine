// The one test command. It plays a game in a phone sized Chrome and says PASS or FAIL for each check.
// Usage: node tests/run.js [GAME_DIR] [--only words]     GAME_DIR defaults to this repo (the demo game).
// Exit code 0 when everything passes, 1 when anything fails. Needs playwright, and Chrome at /usr/bin/google-chrome
// (or set CHROME). If playwright is installed globally: NODE_PATH=$(npm root -g) node tests/run.js ../Game
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const P = require('./puzzle-list.js');
const args = process.argv.slice(2), oi = args.indexOf('--only');
const only = oi >= 0 ? args.splice(oi, 2)[1].toLowerCase() : '';
const dir = path.resolve(args[0] || path.join(__dirname, '..'));
const Engine = require(path.join(dir, 'engine/engine.js'));
const CFG = P.loadConfig(dir), SKEY = 'cat-puzzle-' + Engine.hashString(CFG.seed + '|' + CFG.title).toString(36);
const DBL = (CFG.rules && CFG.rules.doubleTapMs) || 450;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const plain = (b) => b.replace(/a/g, '.');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function ok(cond, msg) { if (!cond) throw new Error(msg); }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(msg + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
const rounds = (n) => { const d = {}; for (let i = 0; i < n; i++) d[i] = { t: 60, stars: 3 }; return d; };
const saveOf = (o) => JSON.stringify(Object.assign({ done: {}, daily: {}, pile: 0, sound: true, auto: false, patterns: false, cur: null }, o));

let br, base;
// open a game. The game's own notes, takeover and chase are off unless o.events is true. o: save (text put in storage before the first load), extra (code added after config.js), after (code added after critters.js), reduce (Reduce Motion)
async function open(o = {}) {
  const ctx = await br.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, reducedMotion: o.reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  const add = (file, code) => ctx.route((u) => u.pathname.endsWith('/' + file), async (r) => { try { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()) + '\n' + code }); } catch (e) { /* the page closed meanwhile */ } });
  // remember every puzzle the page makes, so a check can know the answer of the one on screen
  await add('engine.js', ';(function(){var g=Engine.generate;window.__puz=[];Engine.generate=function(n,o){if(window.__break)throw new Error("made to fail");var p=g(n,o);window.__puz.push(p);return p}})();');
  await add('config.js', (o.events ? '' : ';CONFIG.notes=[];CONFIG.takeover={enabled:false};CONFIG.chase={enabled:false};CONFIG.fetch={every:0};CONFIG.minis={every:0};') + (o.extra || ''));
  if (o.after) await add('critters.js', o.after);
  if (o.save !== undefined) await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem(k, v); } }, [SKEY, o.save]);
  if (o.init) await ctx.addInitScript(o.init);
  await page.goto(base + '/index.html' + (o.hash || ''), { waitUntil: 'load' });
  await wait(250);
  const g = {
    ctx, page, errs,
    tap: (sel) => page.tap(sel, { force: true }),
    save: () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), SKEY),
    view: () => page.evaluate(() => ({ screen: (document.querySelector('.screen.active') || {}).id, popup: [...document.querySelectorAll('.overlay.active')].map((x) => x.id).join(), title: document.querySelector('#gameTitle').textContent, cont: !document.querySelector('#btnContinue').classList.contains('hidden') })),
    text: (sel) => page.evaluate((s) => document.querySelector(s).textContent, sel),
    lives: () => page.evaluate(() => document.querySelectorAll('#lives > :not(.lost)').length),
    board: () => page.evaluate(() => [...document.querySelector('#board').children].map((c) => { const h = c.innerHTML; return h.includes('class="cat"') ? 'C' : h.includes('x bad') ? 'B' : h.includes('x auto') ? 'a' : h.includes('class="x') ? 'x' : '.'; }).join('')),
    // click squares from inside the page, so the gap between taps is exact
    clicks: (list, gap) => page.evaluate(async ([list, gap]) => { for (let k = 0; k < list.length; k++) { if (k && gap) await new Promise((r) => setTimeout(r, gap)); const now = Date.now; if (!gap && k && list[k] === list[k - 1]) Date.now = () => now() + 140;   /* a real double tap is not instant: run the clock ahead for the second tap */ const c = document.querySelector('#board').children[list[k]]; c.click(); Date.now = now; } }, [list, gap || 0]),
    hide: (h) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h),
    openLevels: async () => { await g.tap('#btnPlay'); await wait(120); },
    level: async (i) => { await page.evaluate((i) => document.querySelectorAll('.lv')[i].click(), i); await page.waitForFunction(() => document.querySelector('#game').classList.contains('active') && !document.querySelector('#loading').classList.contains('active'), null, { timeout: 15000 }); await wait(80); const p = await page.evaluate(() => { const q = window.__puz[window.__puz.length - 1]; return { sol: q.sol, n: q.n }; }); g.n = p.n; g.right = p.sol.map((c, r) => r * p.n + c); g.wrong = []; for (let k = 0; k < p.n * p.n; k++) if (g.right.indexOf(k) < 0) g.wrong.push(k); return p; },
    place: async (skip) => { const b = await g.board(); const todo = g.right.filter((i) => b[i] !== 'C'); for (const i of todo.slice(0, todo.length - (skip || 0))) { await g.clicks([i, i]); await wait(30); } }
  };
  return g;
}

const checks = [];
const check = (name, fn) => checks.push([name, fn]);

/* ---------- puzzles (no browser) ---------- */
check('puzzles: no locked puzzle has changed', async () => {
  const lock = JSON.parse(fs.readFileSync(path.join(__dirname, 'puzzles.lock.json'), 'utf8'));
  let slow = 0, n = 0;
  for (const seed in lock) {
    const bad = [];
    for (const q of lock[seed].prints.split(' ')) {
      const [r, key, want] = q.split('.'), t = Date.now();
      if (P.print(Engine, seed, [key].concat(lock[seed].rows[parseInt(r, 36)].split('/').map(Number))) !== want) bad.push(key);
      slow = Math.max(slow, Date.now() - t); n++;
    }
    ok(!bad.length, seed + ': ' + bad.length + ' puzzles changed, first ' + bad.slice(0, 5).join(', '));
  }
  ok(slow < 700, 'the slowest puzzle took ' + slow + ' ms (limit 700)');
  return n + ' puzzles, slowest ' + slow + ' ms';
});
check('puzzles: one answer each, solvable by logic, not harder than asked', async () => {
  const list = P.puzzleList(CFG).filter((x, i) => i < 100 || i % 9 === 0);
  for (const x of list) {
    const p = P.make(Engine, CFG.seed, x);
    eq(Engine.solveCount(p.n, p.reg, false, 2).count, 1, x[0] + ' answers');
    ok(p.tier >= 1 && p.tier <= x[3], x[0] + ' has difficulty ' + p.tier + ', asked for at most ' + x[3]);
  }
  return list.length + ' puzzles';
});

/* ---------- the game's own files (no browser) ---------- */
const { checkGame } = require('../tools/check-game.js');
check('files: no typos in the settings, drawings, colors or places', async () => { const r = checkGame(dir); eq(r.errors, [], 'mistakes'); return r.notes.length ? r.notes.length + ' notes, see tools/check-game.js' : ''; });
check('files: the typo finder finds typos', async () => {
  const tries = {
    'a drawing name': (C) => { C.cats[0].art = 'no-such-drawing'; }, 'a color': (C) => { C.theme.palette = C.theme.palette.slice(); C.theme.palette[2] = '#12345'; }, 'a short palette': (C) => { C.theme.palette = C.theme.palette.slice(0, 8); },
    'a tier': (C) => { C.cats[0].tier = 'favorite'; }, 'a place': (C) => { C.cats[0].places = ['nowhere']; }, 'a missing picture': (C) => { C.cats[0].image = 'assets/none.jpg'; }, 'a moment': (C) => { C.host = Object.assign({}, C.host, { lines: { wrnog: ['x'] } }); },
    'a voice style': (C) => { C.audio = { voices: { a: { f: 1, d: 1, g: 1, style: 'moo' } } }; }, 'a level size': (C) => { C.levels = [{ size: 12 }]; }, 'a broken drawing': (C, R) => { R.art[Object.keys(R.art)[0]] = () => '<svg></g>'; }
  };
  for (const k in tries) ok(checkGame(dir, tries[k]).errors.length > 0, 'missed ' + k);
  ok(checkGame(dir, (C) => { C.rules.lifes = 4; }).notes.some((n) => /lifes.*did you mean "lives"/.test(n)), 'missed a setting name');
});

check('files: no name is used twice at the top of doku.js', async () => {
  const src = fs.readFileSync(path.join(dir, 'engine/doku.js'), 'utf8'), seen = {}, twice = [];
  src.split('\n').forEach((l) => { const f = /^function (\w+)/.exec(l), v = /^var (.*)/.exec(l), names = f ? [f[1]] : v ? [...v[1].replace(/\/\*.*?\*\//g, '').matchAll(/(?:^|, )(\w+)(?= *(?:=[^=>]|,|;))/g)].map((m) => m[1]) : []; names.forEach((n) => { if (seen[n]) twice.push(n); seen[n] = 1; }); });
  ok(Object.keys(seen).length > 150, 'only ' + Object.keys(seen).length + ' names found'); eq(twice, [], 'names used twice');
});

/* ---------- basics ---------- */
check('basics: every screen opens with no script error', async () => {
  const g = await open();
  const v = fs.readFileSync(path.join(dir, fs.existsSync(path.join(dir, 'engine/VERSION')) ? 'engine/VERSION' : 'VERSION'), 'utf8').trim();
  eq(await g.page.evaluate(() => document.documentElement.getAttribute('data-engine')), v, 'engine version on the page');
  for (const [b, id] of [['#btnHelpHome', 'ovHelp'], ['#btnSettingsHome', 'ovSettings']]) {
    await g.tap(b); eq((await g.view()).popup, id, b); await g.tap(id === 'ovHelp' ? '#helpOk' : '#setOk'); await wait(60);
  }
  await g.tap('#btnAboutHome'); eq((await g.view()).screen, 'about', 'About'); await g.tap('#aboutBack');
  await g.openLevels(); eq((await g.view()).screen, 'levels', 'Levels');
  await g.level(0); eq((await g.view()).screen, 'game', 'game');
  eq(g.errs, [], 'script errors');
});
check('taps: one tap marks, a second takes it off, a double tap guesses', async () => {
  const g = await open(); await g.openLevels(); await g.level(0);
  const b0 = await g.board(), [w1, w2, w3, w4] = g.wrong.filter((i) => b0[i] === '.'), L = await g.lives(), at = async (i) => (await g.board())[i];
  await g.clicks([w1]); eq(await at(w1), 'x', 'one tap'); await wait(DBL + 60);
  await g.clicks([w1]); eq(await at(w1), '.', 'tapping an old X'); await wait(DBL + 60);
  await g.clicks([w2, w2], 160); eq(await at(w2), 'B', 'fast double tap on a wrong square'); eq(await g.lives(), L - 1, 'lives');
  await g.clicks([w3]); await wait(DBL + 60); await g.clicks([w3, w3], 160); eq(await at(w3), 'B', 'double tap on an old X');
  const r = g.right.find((i) => b0[i] === '.');
  await g.clicks([r, r], Math.round(DBL * 0.8)); eq(await at(r), 'C', 'slow double tap on a right square');
  eq(await at(w4), '.', 'a square nobody touched');
  await g.clicks([w4, w4], 30); eq(await at(w4), 'x', 'a bounce counts as one tap'); eq(await g.lives(), L - 2, 'no life lost to a bounce');
  eq(g.errs, [], 'script errors');
});
check('stars: 3 clean, 2 with a slip, 1 with a slip and a hint', async () => {
  const out = [];
  for (const mode of [0, 1, 2]) {
    const g = await open(); await g.openLevels(); await g.level(0); const b = await g.board();
    if (mode) { const w = g.wrong.find((i) => b[i] === '.'); await g.clicks([w, w]); await wait(60); }
    if (mode === 2) { await g.tap('#btnHint'); await wait(60); }
    await g.place(); await g.page.waitForSelector('#ovWin.active', { timeout: 5000 });
    out.push(await g.page.evaluate(() => document.querySelectorAll('#winSheet .st:not(.off)').length)); eq(g.errs, [], 'script errors'); await g.ctx.close();
  }
  eq(out, [3, 2, 1], 'stars');
});
check('win: the popup opens and Next goes to the next level', async () => {
  const g = await open(); await g.openLevels(); await g.level(0); await g.place();
  await g.page.waitForSelector('#ovWin.active', { timeout: 5000 }); await g.page.evaluate(() => document.querySelector('#winNext').click()); await wait(700);
  const v = await g.view(); eq([v.screen, v.popup], ['game', ''], 'after Next'); eq((await g.save()).cur.idx, 1, 'level index'); eq(Object.keys((await g.save()).done), ['0'], 'levels done');
});
check('swipe: marks the squares it crosses, one undo takes them all off', async () => {
  const g = await open({ save: saveOf({ done: rounds(8) }) }); await g.openLevels(); await g.level(5); const b0 = await g.board();
  const cdp = await g.ctx.newCDPSession(g.page), q = await g.page.evaluate(() => { const r = document.querySelector('#board').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; });
  const cs = q.w / g.n, row = [...Array(g.n).keys()].find((r) => b0.slice(r * g.n, r * g.n + 3) === '...'), y = q.y + (row + .5) * cs, T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await T('touchStart', [{ x: q.x + cs * .5, y, id: 1 }]); for (let k = 1; k <= 6; k++) await T('touchMove', [{ x: q.x + cs * (.5 + 2 * k / 6), y, id: 1 }]); await T('touchEnd', []); await wait(80);
  eq((await g.board()).slice(row * g.n, row * g.n + 3), 'xxx', 'swiped squares'); eq((await g.save()).cur.cells.filter((x) => x === 1).length, 3, 'saved marks');
  await g.page.evaluate(() => document.querySelector('#btnUndo').click()); await wait(60); eq(await g.board(), b0, 'after undo');   // clicked from inside: Chrome swallows a tap that comes right after a fast swipe
});

/* ---------- saved progress ---------- */
check('save: a game in progress survives opening the app and leaving again', async () => {
  const g = await open(); await g.openLevels(); await g.level(0); await g.place(2); const b = await g.board();
  await g.page.reload(); await wait(250); ok((await g.view()).cont, 'Continue missing after the first reopen');
  await g.page.reload(); await wait(250); ok((await g.view()).cont, 'Continue missing after only looking at the home screen');
  await g.hide(true); await g.hide(false); ok((await g.save()).cur, 'erased by switching apps');
  await g.tap('#btnContinue'); await wait(500); eq((await g.view()).screen, 'game', 'Continue'); eq(await g.board(), b, 'the board');
});
check('save: a daily and a level can both be in progress', async () => {
  const g = await open({ save: saveOf({ done: rounds(8) }) }), press = (sel) => g.page.evaluate((s) => document.querySelector(s).click(), sel), marks = async () => (await g.board()).replace(/[^x]/g, '').length;
  const spots = async (k) => { const b = await g.board(); await g.clicks([...b].map((c, i) => (c === '.' ? i : -1)).filter((i) => i >= 0).slice(0, k)); await wait(40); };
  await press('#btnDaily'); await wait(500); await spots(3); const day = await g.board(); await press('#gameBack'); await wait(60); ok((await g.view()).cont, 'no Continue for a daily in progress');
  await press('#btnPlay'); await wait(60); await g.level(5); eq(await marks(), 0, 'marks on the new level'); await spots(2); const lev = await g.board(); await press('#gameBack'); await press('#levelsBack'); await wait(60);
  await press('#btnDaily'); await wait(500); eq(await g.board(), day, 'the daily after playing a level'); await press('#gameBack'); await wait(60);
  await press('#btnContinue'); await wait(500); eq([await g.text('#gameTitle') !== '', await g.board()], [true, lev], 'the level after playing the daily');
  await g.page.reload(); await wait(250); await press('#btnContinue'); await wait(500); eq(await g.board(), lev, 'Continue after reopening the app'); await press('#gameBack'); await press('#levelsBack'); await wait(60);
  // finishing or restarting one leaves the other alone
  await press('#btnPlay'); await wait(60); await g.level(5); await g.place(); await wait(100); let s = await g.save(); eq([s.cur, !!s.curDay], [null, true], 'saves after winning the level');
  await press('#gameBack'); await press('#levelsBack'); await wait(60); await press('#btnContinue'); await wait(500); eq(await g.board(), day, 'Continue opens the daily when no level is in progress');
  await press('#gameBack'); await wait(60); await press('#btnPlay'); await wait(60); await g.level(6); await spots(1); await press('#gameBack'); await press('#levelsBack'); await wait(60); await press('#btnDaily'); await wait(500); await press('#btnRestart'); await press('#btnRestart'); await wait(500);
  s = await g.save(); eq([await marks(), !!s.cur, s.cur && s.cur.idx], [0, true, 6], 'after restarting the daily'); eq(g.errs, [], 'script errors');
});
check('hints: one pile for every round, one more when it is empty or after three stars, no limit', async () => {
  const base = CFG.rules && CFG.rules.hints != null ? CFG.rules.hints : 1; if (!base) return 'no free hints in this game';
  const extra = ';CONFIG.streak={every:0};CONFIG.parade={every:0};CONFIG.rescue={every:0};CONFIG.chase={enabled:false};CONFIG.milestones=[];CONFIG.finale={every:0};', left = (g) => g.text('#hintBadge');
  const g = await open({ extra, save: saveOf({ done: rounds(8), pile: 7 }) });
  await press(g, '#btnPlay'); await g.level(6); eq(await left(g), '7', 'nothing added to a pile that is not empty'); await press(g, '#gameBack'); await press(g, '#levelsBack');
  await press(g, '#btnDaily'); await wait(500); for (let k = 0; k < 7; k++) { await press(g, '#btnHint'); } eq((await g.save()).pile, 0, 'all spent on the daily'); await press(g, '#gameBack');
  await press(g, '#btnContinue'); await wait(500); eq((await g.save()).pile, 0, 'going back to a round adds nothing'); await press(g, '#btnRestart'); await press(g, '#btnRestart'); await wait(600); eq((await g.save()).pile, base, 'a round started with none'); await g.ctx.close();
  const h = await open({ extra: extra + 'CONFIG.levels=[{size:4,maxTier:2},{size:4,maxTier:2}];', save: saveOf({ pile: 12 }) }); await h.openLevels(); await h.level(0); await winNow(h); eq((await h.save()).pile, 13, 'after three stars'); await h.ctx.close();
  const o = await open({ extra, save: JSON.stringify({ done: rounds(8), daily: {}, bank: 2, gift: 3, sound: true }) }); await press(o, '#btnPlay'); await o.level(6); eq(await left(o), String(5 + base), 'what an older save had'); eq([(await o.save()).bank, (await o.save())['gift']], [undefined, undefined], 'the old counts are gone'); eq(o.errs, [], 'script errors');
});
check('colors: look-alikes do not touch, and a board keeps its colors', async () => {
  const read = (g) => g.page.evaluate(() => [...document.querySelectorAll('#board .cell')].map((e) => [e.style.backgroundColor, e.className.match(/p\d+/)[0]]));
  /* two greens, two blues and two that stand apart: with four regions no pair of look-alikes should ever touch */
  const pal = ['#208040', '#248444', '#2040c0', '#2444c4', '#f0e060', '#ffffff', '#208441', '#2441c1', '#1f7f3f', '#1f3fbf'];
  const g = await open({ extra: ';CONFIG.takeover={enabled:false};CONFIG.theme=Object.assign({},CONFIG.theme,{mode:"light",palette:' + JSON.stringify(pal) + '});if(CONFIG.theme.dark)CONFIG.theme.dark=Object.assign({},CONFIG.theme.dark,{palette:' + JSON.stringify(pal) + '});CONFIG.levels=[1,2,3,4,5,6].map(function(){return{size:4,maxTier:2}});', save: saveOf({ done: rounds(5) }) });
  const kind = (c) => { const v = c.match(/\d+/g).map(Number); return v[0] > 200 ? 'other' + v[2] : v[2] > 150 ? 'blue' : 'green'; };
  for (let k = 0; k < 6; k++) {
    await g.openLevels(); await g.level(k); const a = await read(g), reg = await g.page.evaluate(() => { const p = window.__puz[window.__puz.length - 1]; return [].concat.apply([], p.reg); });
    const by = {}; a.forEach((x, i) => { (by[reg[i]] = by[reg[i]] || new Set()).add(x.join()); }); ok(Object.values(by).every((s) => s.size === 1), 'one color for a region'); eq(new Set(a.map((x) => x[0])).size, 4, 'different colors');
    for (let i = 0; i < 16; i++) for (const j of [i % 4 < 3 ? i + 1 : -1, i < 12 ? i + 4 : -1]) if (j >= 0 && reg[i] !== reg[j]) ok(kind(a[i][0]) !== kind(a[j][0]), 'look-alikes touch on level ' + (k + 1) + ': ' + a[i][0] + ' and ' + a[j][0]);
    if (k === 5) { await g.page.reload(); await wait(300); await press(g, '#btnContinue'); await wait(400); eq(await read(g), a, 'the colors after a reload'); } else { await press(g, '#gameBack'); await press(g, '#levelsBack'); }
  }
  eq(g.errs, [], 'script errors');
});
check('lives: the icon follows who has the most on the board, and a tie mixes', async () => {
  const run = async (kinds, tier, more) => { const g = await open({ extra: ';CONFIG.rules=Object.assign({},CONFIG.rules,{lives:3});CONFIG.icons=Object.assign({},CONFIG.icons,{life:"L",lives:{cat:"C",dog:"D",party:"P"},livesWeight:' + JSON.stringify(more || {}) + '});CONFIG.casting={enabled:false};CONFIG.critterOrder="fixed";CONFIG.places=[];CONFIG.levels=[{size:4,maxTier:2}];CONFIG.cats=' + JSON.stringify(kinds.map((k, i) => ({ name: 'N' + i, art: 'n' + i, color: '#fff', kind: k, tier: tier || (k === 'boss' ? 'always' : 'good') }))) + ';' }); await g.openLevels(); await g.level(0); const t = await g.text('#lives'); eq(g.errs, [], 'script errors'); await g.ctx.close(); return t; };
  eq([await run(['cat', 'cat', 'dog', 'boss']), await run(['dog', 'dog', 'dog', 'cat']), await run(['cat', 'cat', 'dog', 'dog']), await run(['rat', 'rat', 'boss', 'boss']), await run(['cat', 'dog', 'dog', 'rat'], '', { cat: 3 })], ['CCC', 'DDD', 'CDC', 'LLL', 'CCC'], 'the icons');
});
check('save: a daily saved by an older version still opens, but not on another day', async () => {
  const g = await open(); await g.page.evaluate(() => document.querySelector('#btnDaily').click()); await wait(500); await g.clicks([0, 8, 16]); await wait(40); const b = await g.board(), cur = (await g.save()).curDay; ok(cur, 'the daily was not saved'); await g.ctx.close();
  const h = await open({ save: saveOf({ cur }) }); ok((await h.view()).cont, 'no Continue'); await h.page.evaluate(() => document.querySelector('#btnDaily').click()); await wait(500); eq(plain(await h.board()), plain(b), 'the board'); await h.ctx.close();
  const k = await open({ save: saveOf({ curDay: Object.assign({}, cur, { date: '2026-01-02' }) }) }); ok(!(await k.view()).cont, 'Continue offers an old daily'); await k.page.evaluate(() => document.querySelector('#btnDaily').click()); await wait(500); eq((await k.board()).indexOf('x'), -1, 'marks from an old daily');
});
check('save: a board saved by an older version still opens', async () => {
  const g = await open(); await g.openLevels(); await g.level(0); await g.place(2); const b = await g.board(), cur = (await g.save()).cur; delete cur.pz; await g.ctx.close();
  const h = await open({ save: saveOf({ cur }) }); await h.tap('#btnContinue'); await wait(500); eq(plain(await h.board()), plain(b), 'the board');
});
check('save: a damaged save falls back to the backup and is kept', async () => {
  const g = await open({ save: saveOf({ done: rounds(40) }) }); await g.openLevels(); await g.level(2);
  const bad = await g.page.evaluate((k) => { const v = localStorage.getItem(k).slice(0, -30); localStorage.setItem(k, v); Storage.prototype.setItem = function () {}; return v; }, SKEY);
  await g.page.reload(); await wait(250); await g.openLevels(); await g.level(3);
  eq(Object.keys((await g.save()).done).length, 40, 'levels done'); eq(await g.page.evaluate((k) => localStorage.getItem(k + '-bad'), SKEY), bad, 'the damaged copy');
});
check('save: missing or odd pieces are repaired', async () => {
  for (const s of ['{"done":null,"daily":null}', '{"done":{"0":{"t":5,"stars":3},"1":7,"x":{}},"daily":[],"bank":"2","cur":{"kind":"level"}}', '[]', '7']) {
    const g = await open({ save: s }); await g.openLevels(); eq((await g.view()).screen, 'levels', 'Levels with save ' + s); await g.level(0); eq((await g.view()).screen, 'game', 'game with save ' + s); eq(g.errs, [], 'script errors with save ' + s); await g.ctx.close();
  }
});
check('save: a board from another puzzle is not used', async () => {
  const g0 = await open(); await g0.openLevels(); await g0.level(0); const cells = new Array(g0.n * g0.n).fill(0); g0.wrong.slice(0, 2).forEach((i) => { cells[i] = 2; }); const fresh = await g0.board(); await g0.ctx.close();
  const g = await open({ save: saveOf({ cur: { kind: 'level', idx: 0, cells, lives: 3, hints: 1, hintsUsed: 0, mistakes: 0, elapsed: 5, credit: {}, ollie: -1 } }) });
  await g.tap('#btnContinue'); await wait(500); eq(plain(await g.board()), plain(fresh), 'the board');
});
check('save: full storage is cleared of old puzzles, or the player is told', async () => {
  const fill = (g, key) => g.page.evaluate((key) => { for (const size of [200000, 5000, 100, 1]) { try { for (let i = 0; ; i++) localStorage.setItem(key + size + 'n' + i, 'x'.repeat(size)); } catch (e) { } } }, key);
  const g = await open(); await fill(g, 'cat-puzzle-other-p-'); await g.openLevels(); await g.level(0); await g.place(); await wait(200);
  eq(Object.keys(((await g.save()) || { done: {} }).done), ['0'], 'level saved with storage full of old puzzles'); await g.ctx.close();
  const h = await open(); await h.page.evaluate(() => localStorage.clear()); await fill(h, 'something-else-'); await h.openLevels(); await h.level(0); await wait(100);
  ok(await h.page.evaluate(() => { const t = document.querySelector('#toast'); return !!t && t.classList.contains('on') && t.textContent.length > 10; }), 'no message when saving is impossible'); eq(h.errs, [], 'script errors');
});
check('save: puzzles stored by older versions are cleared out', async () => {
  const g = await open({ init: '(function(){for(var i=0;i<5;i++)localStorage.setItem(' + JSON.stringify(SKEY) + '+"-p-"+i,"{}")})()' });
  await g.openLevels(); await g.level(0); eq(await g.page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf('-p-') > 0).length), 0, 'stored puzzles');
});
check('save: Reset progress clears levels, dailies, banked hints and the backup', async () => {
  const g = await open({ save: saveOf({ done: rounds(8), daily: { '2026-12-21': { t: 5, stars: 3 } }, pile: 2, said: { a: 4 }, sound: false }) });
  await g.tap('#btnSettingsHome'); await g.tap('#tgReset'); await g.tap('#tgReset'); await wait(80); const s = await g.save();
  eq([s.done, s.daily, s.pile, s.said, s.cur, s.curDay, s.sound], [{}, {}, 0, undefined, null, null, false], 'the save');
  await g.page.evaluate((k) => localStorage.removeItem(k), SKEY); await g.page.reload(); await wait(200); await g.openLevels();
  eq(await g.page.evaluate(() => document.querySelectorAll('.lv:not(.locked)').length), 1, 'open levels when only the backup is left');
});

check('save: a save code brings progress to an empty copy', async () => {
  const g = await open({ save: saveOf({ done: rounds(12), pile: 1 }) }); await g.tap('#btnSettingsHome'); await g.tap('#tgCode'); const code = await g.page.evaluate(() => document.querySelector('#codeOut').value); await g.ctx.close();
  const h = await open(); await h.tap('#btnSettingsHome'); await h.tap('#tgCode');
  const load = async (t) => { await h.page.evaluate((t) => { document.querySelector('#codeIn').value = t; document.querySelector('#codeLoad').click(); }, t); await wait(60); };
  await load(code.slice(0, -9)); ok(/not from this game|missing/.test(await h.text('#codeMsg')), 'a cut off code was taken');
  await load(code); await h.page.evaluate(() => document.querySelector('#codeLoad').click()); await wait(700); const s = await h.save(); eq([Object.keys(s.done).length, s.pile], [12, 1], 'progress after loading');
});
check('update: an installed copy reloads itself for a newer build, once, and keeps its save', async () => {
  const g = await open({ save: saveOf({ done: rounds(5) }) }); let loads = 0; g.page.on('load', () => loads++);
  await g.ctx.route((u) => u.search.indexOf('fresh=') >= 0, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/(\bbuild\s*:\s*["'])[^"']+/, '$1v99999') }); });
  await g.openLevels(); await g.hide(true); await g.hide(false); await wait(500); eq(loads, 0, 'reloads while not on the home screen');
  await g.tap('#levelsBack'); await wait(1500); eq([loads, new URL(g.page.url()).search], [1, '?u=v99999'], 'reloads and address'); eq(Object.keys((await g.save()).done).length, 5, 'levels done');
});

/* ---------- things that broke the game ---------- */
check('Reduce Motion: the board stays on screen', async () => {
  const g = await open({ reduce: true }); await g.openLevels(); await g.level(0); const b = await g.board(), h = () => g.page.evaluate(() => Math.round(document.querySelector('#board').getBoundingClientRect().height)), h0 = await h();
  const r = g.right.find((i) => b[i] === '.'), w = g.wrong.find((i) => b[i] === '.');
  await g.clicks([r, r]); await wait(200); eq(await h(), h0, 'board height after a critter'); await g.clicks([w, w]); await wait(200); eq(await h(), h0, 'board height after a wrong guess');
});
check('popups: a win or lose popup never lands on another level', async () => {
  const g = await open({ save: saveOf({ done: rounds(8) }) }); await g.openLevels(); await g.level(0); await g.place(); await g.tap('#gameBack'); await wait(60); await g.level(5); await wait(2600);
  eq([(await g.view()).popup, (await g.save()).cur.idx], ['', 5], 'after leaving a won level'); await g.ctx.close();
  const h = await open({ save: saveOf({ done: rounds(8) }) }); await h.openLevels(); await h.level(0); const b = await h.board(), n = await h.lives();
  for (const i of h.wrong.filter((i) => b[i] === '.').slice(0, n)) await h.clicks([i, i]);
  await h.page.evaluate(() => document.querySelector('#gameBack').click()); await h.level(5); await wait(700); eq((await h.view()).popup, '', 'after leaving a lost level'); await h.ctx.close();
  const k = await open(); await k.openLevels(); await k.level(0); const kb = await k.board();
  for (const i of k.wrong.filter((i) => kb[i] === '.').slice(0, n)) await k.clicks([i, i]);
  await wait(600); eq((await k.view()).popup, 'ovLose', 'losing normally'); await k.tap('#loseRetry'); await wait(400); eq([(await k.view()).popup, await k.board()], ['', kb], 'Try again');
});
check('errors: the loading screen never sticks', async () => {
  const g = await open(); await g.openLevels(); await g.page.evaluate(() => { window.__break = true; document.querySelector('.lv').click(); }); await wait(600);
  ok(/open/i.test(await g.text('#loadingText')), 'no message'); await wait(2300);
  let v = await g.view(); eq([v.screen, v.popup], ['levels', ''], 'after a puzzle fails');
  await g.page.evaluate(() => { window.__break = false; }); await g.level(0); v = await g.view(); eq([v.screen, v.popup], ['game', ''], 'trying again'); eq(g.errs, [], 'script errors');
});
check('errors: a broken drawing does not stop the game', async () => {
  const g = await open({ after: ';Object.keys(CRITTERS.art).forEach(function(k,i){if(i%2===0)CRITTERS.art[k]=function(){throw new Error("bad art")}});' });
  await g.openLevels(); await g.level(0); await g.place(); await g.page.waitForSelector('#ovWin.active', { timeout: 5000 }); eq(g.errs, [], 'script errors');
});
check('fingers: a thumb resting on the board does not smear marks', async () => {
  const g = await open({ save: saveOf({ done: rounds(20) }) }); await g.openLevels(); await g.level(10); const n = g.n, cdp = await g.ctx.newCDPSession(g.page);
  const q = await g.page.evaluate(() => { const r = document.querySelector('#board').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; }), cs = q.w / n, at = (r, c) => ({ x: q.x + (c + .5) * cs, y: q.y + (r + .5) * cs });
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), th = at(n - 1, 0), a = at(0, n - 3);
  await T('touchStart', [{ ...th, id: 1 }]); await wait(30); await T('touchStart', [{ ...th, id: 1 }, { ...a, id: 2 }]);
  for (let k = 1; k <= 6; k++) await T('touchMove', [{ x: th.x + (k % 2 ? 2 : -2), y: th.y, id: 1 }, { x: a.x + cs * 2 * k / 6, y: a.y, id: 2 }]);
  await T('touchEnd', []); await wait(100); const b = await g.board(); eq([b.slice(n - 3, n), b.replace(/[^x]/g, '').length], ['xxx', 3], 'marks'); eq((await g.save()).cur.cells.filter((x) => x === 1).length, 3, 'saved marks');
  // the board still takes a normal tap afterwards
  const w = g.wrong.find((i) => b[i] === '.' && i > n); await g.page.tap(`#board > :nth-child(${w + 1})`, { force: true }); await wait(60); eq((await g.board())[w], 'x', 'a tap after the swipe');
});
check('fingers: a swipe whose end is never reported does not block the board', async () => {
  const g = await open({ save: saveOf({ done: rounds(20) }) }); await g.openLevels(); await g.level(10); const n = g.n;
  const swipe = (row, id, end) => g.page.evaluate(([row, id, end, n]) => { const b = document.querySelector('#board'), r = b.getBoundingClientRect(), cs = r.width / n, ev = (t, c) => b.dispatchEvent(new PointerEvent(t, { pointerId: id, isPrimary: true, bubbles: true, cancelable: true, clientX: r.left + (c + .5) * cs, clientY: r.top + (row + .5) * cs })); ev('pointerdown', 0); ev('pointermove', 1); ev('pointermove', 2); if (end) ev('pointerup', 2); }, [row, id, end, n]);
  await swipe(0, 11, false); await swipe(2, 12, true); await wait(50); eq((await g.board()).slice(2 * n, 2 * n + 3), 'xxx', 'the next swipe'); eq((await g.save()).cur.cells.filter((x) => x === 1).length, 6, 'saved marks');
});
check('undo: tap, undo, tap is a mark, not a guess', async () => {
  const g = await open(); await g.openLevels(); await g.level(0); const b = await g.board(), w = g.wrong.find((i) => b[i] === '.'), L = await g.lives();
  await g.page.evaluate((w) => { const c = () => document.querySelector('#board').children[w].click(); c(); document.querySelector('#btnUndo').click(); c(); }, w); await wait(60); eq([(await g.board())[w], await g.lives()], ['x', L], 'square and lives');
});
check('home: a new day shows when the app comes back', async () => {
  const g = await open({ save: saveOf({ daily: { '2026-12-24': { t: 9, stars: 3 } } }), init: '(function(){var D=Date,t=new D("2026-12-24T23:58:00").getTime();window.__at=function(s){t=new D(s).getTime()};window.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(t)}static now(){return t}}})()' });
  ok(/✓/.test(await g.text('#btnDaily')), 'no check mark on the day it was solved'); await g.page.evaluate(() => window.__at('2026-12-25T09:00:00')); await g.hide(true); await g.hide(false); ok(!/✓/.test(await g.text('#btnDaily')), 'still shows yesterday as done');
});
check('levels: the list opens at the current level, and stays at a level just left', async () => {
  const seen = (g, i) => g.page.evaluate((i) => { const r = document.querySelectorAll('.lv')[i].getBoundingClientRect(), b = document.querySelector('#levelGrid').getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }, i);
  const g = await open({ save: saveOf({ done: rounds(249) }) }); await g.openLevels(); ok(await seen(g, 249), 'level 250 is not in view'); eq(await g.page.evaluate(() => [...document.querySelectorAll('.lv')].findIndex((b) => b.classList.contains('current'))), 249, 'the bouncing level');
  await g.level(3); await g.tap('#gameBack'); await wait(60); ok(await seen(g, 3), 'level 4 is not in view after leaving it'); await g.tap('#levelsBack'); await wait(60); await g.openLevels(); ok(await seen(g, 249), 'level 250 is not in view the second time'); await g.ctx.close();
  const h = await open(); await h.openLevels(); ok(await seen(h, 0), 'level 1 is not in view for a new player');
});
check('milestones: Play on goes to the first level not beaten and keeps its board', async () => {
  const every = (CFG.finale && CFG.finale.every) || 100, at = every * 2 + 5;
  const g = await open({ save: saveOf({ done: rounds(at) }) }); await g.openLevels(); await g.level(at); const w = g.wrong[0]; await g.clicks([w]); const b = await g.board();
  await g.tap('#gameBack'); await wait(80); await g.page.evaluate(() => document.querySelector('#btnFinale').click()); await wait(100); eq((await g.view()).screen, 'finale', 'milestone button');
  await g.page.evaluate(() => document.querySelector('#finaleBack').click()); await wait(900); eq([(await g.save()).cur.idx, await g.board()], [at, b], 'level and board');
});
check('milestones: the button goes away once opened, and beating the level again offers the next level', async () => {
  const extra = ';CONFIG.finale=Object.assign({},CONFIG.finale,{every:2});CONFIG.milestones=[];CONFIG.rescue={every:0};CONFIG.parade={every:0};CONFIG.levels=[0,1,2].map(function(){return{size:4,maxTier:2}});';
  const g = await open({ extra, save: saveOf({ done: rounds(1) }) }); const shown = () => g.page.evaluate(() => { const b = document.querySelector('#btnFinale'); return b.classList.contains('hidden') ? 0 : +b.dataset.n; });
  await g.openLevels(); await g.level(1); await winNow(g); await press(g, '#winLevels'); eq(await shown(), 2, 'skipped, so still there'); await press(g, '#btnFinale'); eq((await g.view()).screen, 'finale', 'it opens'); await press(g, '#finaleLevels'); eq(await shown(), 0, 'after opening it');
  await g.level(1); await winNow(g); const next = await g.text('#winNext'); await press(g, '#winNext'); await wait(600); eq((await g.view()).screen, 'game', 'after beating it again (the button said ' + next + ')'); await g.page.reload(); await wait(300); await g.openLevels(); eq(await shown(), 0, 'on the next visit'); eq(g.errs, [], 'script errors');
});
check('settings in config.js: autoMarks, hints and finale.every are followed', async () => {
  for (const on of [true, false]) { const g = await open({ extra: `;CONFIG.rules.autoMarks=${on};` }); await g.tap('#btnSettingsHome'); eq(await g.text('#tgAssist'), on ? 'On' : 'Off', 'Auto mark on a fresh start with autoMarks ' + on); await g.ctx.close(); }
  const p = await open({ extra: ';CONFIG.rules.autoMarks=true;', save: saveOf({ auto: false }) }); await p.tap('#btnSettingsHome'); eq(await p.text('#tgAssist'), 'Off', "the player's own choice"); await p.ctx.close();
  const h = await open({ extra: ';CONFIG.rules.hints=0;' }); await h.openLevels(); await h.level(0); eq(await h.text('#hintBadge'), '0', 'hints with hints: 0'); await h.ctx.close();
  const shown = async (every, done) => { const g = await open({ extra: `;CONFIG.finale=Object.assign({},CONFIG.finale,{every:${every}});CONFIG.milestones=[];`, save: saveOf({ done: rounds(done) }) }); await g.openLevels(); const r = await g.page.evaluate(() => { const b = document.querySelector('#btnFinale'); return b.classList.contains('hidden') ? 0 : +b.dataset.n; }); await g.ctx.close(); return r; };
  eq([await shown(0, 120), await shown(20, 45), await shown(100, 120), await shown(100, 99)], [0, 40, 100, 0], 'milestone button');
});

const SPEAK = (tier) => ';CONFIG.casting=Object.assign({},CONFIG.casting,{enabled:true,everyoneSpeaks:true,placeChance:0,winChance:1,mix:{}});CONFIG.cameos=[];CONFIG.cats=[1,2,3,4,5,6,7,8,9,10,11,12].map(function(i){return{name:"G"+i,art:"g"+i,tier:' + tier + ',lines:["guest "+i]}});CONFIG.rules.lives=0;';
const winText = (g) => g.page.evaluate(() => [...document.querySelectorAll('#winSheet .bubble')].map((x) => x.textContent.replace(/\u00a0/g, ' ')));
check('casting: the extra rare ones only join on every other big board of a place', async () => {
  /* one square of each board stays empty, so she can be missed: many levels. place a has size 5 on every level, place b has 4, but counts 4 as big */
  const run = async (ultra) => {
    const g = await open({ extra: ';CONFIG.takeover={enabled:false};CONFIG.parties=[];CONFIG.milestones=[];CONFIG.finale={every:0};CONFIG.places=[{id:"a",name:"A",scenes:[]},{id:"b",name:"B",scenes:[]}];CONFIG.casting={enabled:true,mix:{4:[3,0,1],5:[4,0,1]},ultra:' + JSON.stringify(ultra) + '};CONFIG.cats=["f1","f2","f3","f4"].map(function(n){return{name:n,art:n,color:"#fff",tier:"fave"}}).concat([{name:"r",art:"r",color:"#fff",tier:"rare"},{name:"u",art:"u",color:"#fff",tier:"ultra"}]);Object.defineProperty(window,"CRITTERS",{value:{art:{}},writable:false});CONFIG.cats.forEach(function(c){CRITTERS.art[c.art]=function(){return "<svg data-a=\\""+c.name+"\\"></svg>"}});CONFIG.album={enabled:true};CONFIG.levels=[];for(var i=0;i<40;i++)CONFIG.levels.push({size:i%2?4:5,maxTier:2});', save: saveOf({ done: rounds(40) }) });
    const at = []; await g.openLevels();
    for (let i = 0; i < 40; i++) { await g.level(i); for (const k of g.right.slice(0, -1)) await g.clicks([k, k]); await wait(30); const on = await g.page.evaluate(() => [...document.querySelectorAll('#board [data-a]')].map((e) => e.dataset.a)); ok(on.filter((x) => x === 'u' || x === 'r').length <= 1, 'more than one rare one'); if (on.includes('u')) at.push(i + 1); else if (on.length && !on.includes('r')) at.push('?' + (i + 1)); await press(g, '#gameBack'); }
    eq(g.errs, [], 'script errors'); await g.ctx.close(); return at.filter((x) => typeof x === 'number');
  };
  const one = await run({ size: 5, every: 2 }), two = await run({ size: 5, every: 2, places: { b: 4 } }), none = await run({ size: 6, every: 2 });
  ok(one.length && one.every((l) => l % 4 === 3), 'place a only: levels ' + one); ok(two.some((l) => l % 2 === 0) && two.every((l) => [0, 3].includes(l % 4)), 'both places: levels ' + two); eq(none, [], 'no board is big enough');
});
check('casting: a place can leave out its rare one on most boards, and a good one steps in', async () => {
  const g = await open({ extra: ';CONFIG.takeover={enabled:false};CONFIG.parties=[];CONFIG.milestones=[];CONFIG.finale={every:0};CONFIG.places=[{id:"a",name:"A",scenes:[]},{id:"b",name:"B",scenes:[],rareEvery:4}];CONFIG.casting={enabled:true,mix:{4:[2,1,1]}};CONFIG.cats=[["f1","fave"],["f2","fave"],["g1","good"],["g2","good"],["r","rare"]].map(function(x){return{name:x[0],art:x[0],color:"#fff",tier:x[1]}});Object.defineProperty(window,"CRITTERS",{value:{art:{}},writable:false});CONFIG.cats.forEach(function(c){CRITTERS.art[c.art]=function(){return "<svg data-a=\\""+c.name+"\\"></svg>"}});CONFIG.levels=[];for(var i=0;i<16;i++)CONFIG.levels.push({size:4,maxTier:2});', save: saveOf({ done: rounds(16) }) });
  await g.openLevels(); const rare = [];
  for (let i = 0; i < 16; i++) { await g.level(i); for (const k of g.right.slice(0, -1)) await g.clicks([k, k]); await wait(30); const on = await g.page.evaluate(() => [...document.querySelectorAll('#board [data-a]')].map((e) => e.dataset.a)); if (i % 2 && ![0, 4].includes((i - 1) / 2)) ok(!on.includes('r'), 'the rare one is on level ' + (i + 1)); if (on.includes('g1') && on.includes('g2')) { rare.push(i + 1); ok(i % 2 === 1, 'two good ones in the other place'); } await press(g, '#gameBack'); }
  ok(rare.length > 0, 'a good one never stepped in'); eq(g.errs, [], 'script errors');
});
check('casting: an album only critter is in the album, and never on a board', async () => {
  const g = await open({ extra: ';CONFIG.takeover={enabled:false};CONFIG.parties=[];CONFIG.milestones=[];CONFIG.finale={every:0};CONFIG.album=Object.assign({},CONFIG.album,{enabled:true,parade:null,done:null});CONFIG.places=[{id:"a",name:"A",scenes:[],crew:"found"},{id:"b",name:"B",scenes:[]}];CONFIG.casting={enabled:true,mix:{4:[4,0,0]}};CONFIG.cats=["f1","f2","f3","f4","f5"].map(function(n){return{name:n,art:n,color:"#fff",tier:"fave"}}).concat([{name:"p",art:"p",color:"#fff",tier:"album"}]);Object.defineProperty(window,"CRITTERS",{value:{art:{}},writable:false});CONFIG.cats.forEach(function(c){CRITTERS.art[c.art]=function(){return "<svg data-a=\\""+c.name+"\\"></svg>"}});CONFIG.levels=[];for(var i=0;i<16;i++)CONFIG.levels.push({size:4,maxTier:2});', save: saveOf({ done: rounds(16), met: { p: 9, f1: 1 } }) });
  await press(g, '#btnAlbumHome'); ok(await g.page.evaluate(() => { const b = document.querySelector('.snap [data-a=p]').closest('.snap'); return !b.classList.contains('unmet') && b.innerText.includes('p'); }), 'missing from the album'); await press(g, '#albumBack');
  await g.openLevels(); for (let i = 0; i < 16; i++) { await g.level(i); for (const k of g.right.slice(0, -1)) await g.clicks([k, k]); await wait(30); eq(await g.page.evaluate(() => document.querySelectorAll('#board [data-a=p]').length), 0, 'on level ' + (i + 1)); await press(g, '#gameBack'); }
  eq(g.errs, [], 'script errors'); await g.ctx.close();
  /* the switch: off at first, then on some boards of the critter's own place only */
  const v = await open({ extra: ';CONFIG.takeover={enabled:false};CONFIG.parties=[];CONFIG.milestones=[];CONFIG.finale={every:0};CONFIG.album=Object.assign({},CONFIG.album,{enabled:true,parade:null,done:null});CONFIG.places=[{id:"a",name:"A",scenes:[]},{id:"b",name:"B",scenes:[]}];CONFIG.casting={enabled:true,mix:{4:[2,2,0]}};CONFIG.cats=["fave","fave","good","good"].map(function(t,i){return{name:"f"+i,art:"f"+i,color:"#fff",tier:t}}).concat([{name:"p",art:"p",color:"#fff",tier:"album",places:["b"],lines:["hello"],visit:{label:"Pat",size:4,chance:.6}}]);Object.defineProperty(window,"CRITTERS",{value:{art:{}},writable:false});CONFIG.cats.forEach(function(c){CRITTERS.art[c.art]=function(){return "<svg data-a=\\""+c.name+"\\"></svg>"}});CONFIG.levels=[];for(var i=0;i<24;i++)CONFIG.levels.push({size:4,maxTier:2});', save: saveOf({ done: rounds(24) }) });
  const seen = async () => { const r = [0, 0]; await v.openLevels(); for (let i = 0; i < 24; i++) { await v.level(i); for (const k of v.right.slice(0, -1)) await v.clicks([k, k]); await wait(30); r[i % 2] += await v.page.evaluate(() => document.querySelectorAll('#board [data-a=p]').length); await press(v, '#gameBack'); } await press(v, '#levelsBack'); return r; };
  eq(await seen(), [0, 0], 'boards with the switch off'); await press(v, '#btnSettingsHome'); eq(await v.page.evaluate(() => { const b = document.querySelector('.tgvisit'); return [b.parentNode.firstChild.textContent, b.textContent]; }), ['Pat', 'Off'], 'the switch'); await press(v, '.tgvisit'); eq(await v.text('.tgvisit'), 'On', 'switched'); await press(v, '#setOk'); await v.page.reload(); await wait(400);
  const on = await seen(); ok(on[0] === 0 && on[1] > 1 && on[1] < 12, 'boards with the switch on: ' + on); eq((await v.save()).visits, { p: 1 }, 'saved'); eq(v.errs, [], 'script errors');
});
check('settings: the third choice for a visitor is saved and opens the page again, both ways', async () => {
  const g = await open({ extra: ';CONFIG.cats=CONFIG.cats.filter(function(c){return !c.visit}).concat([{name:"Pat",art:CONFIG.cats[0].art,color:"#fff",tier:"album",visit:{label:"Pat",some:"Some",full:"All"}}]);', init: 'sessionStorage.opens=+(sessionStorage.opens||0)+1;' });
  const pick = async (n) => { await press(g, '#btnSettingsHome'); await press(g, '.tgvisit[data-v="' + n + '"]'); const on = await g.page.evaluate(() => [...document.querySelectorAll('.tgvisit')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')).join(' ')); await press(g, '#setOk'); await wait(700); return [on, await g.page.evaluate(() => +sessionStorage.opens), Object.values((await g.save()).visits || {})[0] || 0]; };
  eq(await pick(1), ['Off Some* All', 1, 1], 'the second choice'); eq(await pick(2), ['Off Some All*', 2, 2], 'the third'); eq(await pick(2), ['Off Some All*', 2, 2], 'the third again'); eq(await pick(0), ['Off* Some All', 3, 0], 'and off');
  eq(g.errs, [], 'script errors');
});
check('casting: a place can keep one spot for anyone of a group, whatever the tier', async () => {
  const g = await open({ extra: ';CONFIG.takeover={enabled:false};CONFIG.parties=[];CONFIG.milestones=[];CONFIG.finale={every:0};CONFIG.places=[{id:"a",name:"A",scenes:[]},{id:"b",name:"B",scenes:[],wild:"w"}];CONFIG.casting={enabled:true,mix:{4:[4,0,0]}};CONFIG.cats=["fave","fave","fave","fave"].map(function(t,i){return{name:"f"+i,art:"f"+i,color:"#fff",tier:t}}).concat(["good","rare","ultra"].map(function(t){return{name:"w"+t,art:"w"+t,color:"#fff",tier:t,group:"w",places:["b"]}}));Object.defineProperty(window,"CRITTERS",{value:{art:{}},writable:false});CONFIG.cats.forEach(function(c){CRITTERS.art[c.art]=function(){return "<svg data-a=\\""+c.name+"\\"></svg>"}});CONFIG.levels=[];for(var i=0;i<24;i++)CONFIG.levels.push({size:4,maxTier:2});', save: saveOf({ done: rounds(24) }) });
  await g.openLevels(); const seen = new Set();
  for (let i = 0; i < 24; i++) { await g.level(i); for (const k of g.right.slice(0, -1)) await g.clicks([k, k]); await wait(30); const on = await g.page.evaluate(() => [...document.querySelectorAll('#board [data-a]')].map((e) => e.dataset.a)), w = on.filter((x) => x[0] === 'w'); ok(w.length <= (i % 2 ? 1 : 0), 'level ' + (i + 1) + ' has ' + on); w.forEach((x) => seen.add(x)); await press(g, '#gameBack'); }
  eq([...seen].sort(), ['wgood', 'wrare', 'wultra'], 'who had the spot'); eq(g.errs, [], 'script errors');
});
check('casting: a quiet guest takes the next miss', async () => {
  const g = await open({ extra: SPEAK('"good"') }); await g.openLevels(); await g.level(0);
  await g.clicks([g.right[0], g.right[0]]); await wait(60); ok((await g.text('#hostSay')).indexOf('guest ') !== 0, 'a quiet guest spoke anyway');
  await g.clicks([g.wrong[1], g.wrong[1]]); await wait(60); ok((await g.text('#hostSay')).indexOf('guest ') === 0, 'the quiet guest did not take the miss'); eq(g.errs, [], 'script errors');
});
check('win: one line only, from a silent rare critter, then a silent good one, then the hosts', async () => {
  for (const [tier, want] of [['i%4===0?"rare":"good"', /^guest (4|8|12)$/], ['i%4===0?"fave":"good"', /^guest (?!4$|8$|12$)\d+$/], ['"fave"', /^(?!guest)/]]) {
    const g = await open({ extra: SPEAK(tier) + 'CONFIG.levels=[{size:8,starter:false,maxTier:2}];' }); await g.openLevels(); await g.level(0);
    await g.place(0); await wait(1500); const t = await winText(g); ok(t.length === 1 || (!t.length && !(CFG.host && CFG.host.enabled)), 'lines on the win screen: ' + JSON.stringify(t));
    if (t.length) ok(want.test(t[0]), 'with tiers ' + tier + ' the win screen said ' + t[0]);
    eq(await g.page.evaluate(() => { const s = document.querySelector('#winSheet'); return s.scrollHeight - s.clientHeight; }), 0, 'pixels of scrolling on the win screen'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  }
});
check('hosts: a line for a find can name the critter', async () => {
  const g = await open({ extra: SPEAK('"good"') + 'CONFIG.host=Object.assign({},CONFIG.host,{enabled:true,duo:{enabled:false},guests:[],lines:{place:["plain"],found:["oh, {name}"]}});CONFIG.levels=[{size:8,starter:false,maxTier:2}];' }); await g.openLevels(); await g.level(0);
  const heard = []; for (const i of g.right.slice(0, -1)) { await g.clicks([i, i]); await wait(30); heard.push((await g.text('#hostSay')).replace(/\u00a0/g, ' ')); }
  ok(heard.some((x) => /^oh, G\d+$/.test(x)), 'no name in ' + JSON.stringify(heard)); ok(!heard.some((x) => x.includes('{')), 'a bare {name} was shown'); eq(g.errs, [], 'script errors');
});

/* ---------- special events ---------- */
check('sideways: a phone held sideways is covered and the clock waits', async () => {
  const g = await open(); await g.openLevels(); await g.level(0); const on = () => g.page.evaluate(() => getComputedStyle(document.querySelector('#turn')).display !== 'none');
  const time = async () => { await g.hide(true); await g.hide(false); return (await g.save()).cur.elapsed; };
  eq(await on(), false, 'covered while upright');
  for (const [w, h] of [[844, 390], [667, 331], [568, 320]]) { await g.page.setViewportSize({ width: w, height: h }); await wait(150); eq(await on(), true, 'covered at ' + w + ' by ' + h); const over = await g.page.evaluate(() => [...document.querySelectorAll('#turn .logo, #turn .bubble, #turn .turnface')].some((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; })); eq(over, false, 'something is cut off at ' + w + ' by ' + h); }
  const a = await time(); await wait(1200); ok(await time() - a < .2, 'the clock ran while sideways');
  await g.page.setViewportSize({ width: 402, height: 874 }); await wait(150); eq(await on(), false, 'still covered after turning back'); await wait(600); ok(await time() - a > .4, 'the clock did not start again');
  await g.page.setViewportSize({ width: 1180, height: 820 }); await wait(100); eq(await on(), false, 'a tablet is covered'); eq(g.errs, [], 'script errors');
});
const NOTE = (o) => ';CONFIG.takeover={enabled:false};CONFIG.notes=[' + JSON.stringify(Object.assign({ id: 'n1', title: 'Hi', text: 'A note' }, o)) + '];';
const popup = (g) => g.view().then((v) => v.popup);
check('notes: shown until the button is tapped, then never again', async () => {
  const g = await open({ events: true, extra: NOTE({}) }); eq(await popup(g), 'ovNote', 'on the first visit'); await g.page.reload(); await wait(250); eq(await popup(g), 'ovNote', 'after leaving without tapping the button');
  await g.tap('#noteOk'); await wait(100); eq(await popup(g), '', 'after the button'); await g.page.reload(); await wait(250); eq(await popup(g), '', 'on the next visit'); eq(g.errs, [], 'script errors');
});
check('notes: one can bring a letter with it, and the streak takes turns with who speaks', async () => {
  const g = await open({ extra: ';CONFIG.notes=[{id:"a",title:"First",text:"x",gift:{hints:2},then:{title:"Letter",photo:"x.webp",text:"Dear\\nYou"}}];' }); await press(g, '#noteOk'); eq([await popup(g), await g.text('#noteSheet h2'), await g.page.evaluate(() => document.querySelectorAll('.letter p').length), (await g.save()).pile], ['ovNote', 'Letter', 2, 2], 'the letter'); await press(g, '#noteOk'); eq([await popup(g), (await g.save()).pile], ['', 2], 'after it'); await g.page.reload(); await wait(300); eq(await popup(g), '', 'on the next visit'); await g.ctx.close();
  const h = await open({ hash: '#streak', extra: ';CONFIG.notes=[];CONFIG.streak={every:7,hash:"streak",name:["A","B"],text:["one","two"],title:"{n}"};' }); eq([await h.text('#noteSheet .nm'), await h.text('#noteSheet .bubble')], ['A', 'one'], 'the first to speak'); eq(h.errs, [], 'script errors');
});
check('parade: a small crowd walks in one row, the leader first and the last one last', async () => {
  const g = await open({ hash: '#parade', extra: ';CONFIG.notes=[];CONFIG.parade={every:10,lead:"c1",extra:["x"],last:"z",hash:"parade"};CONFIG.cats=[1,2,3].map(function(i){return{name:"C"+i,art:"c"+i,color:"#fff"}});Object.defineProperty(window,"CRITTERS",{value:{art:{}},writable:false});["c1","c2","c3","x","z"].forEach(function(k){CRITTERS.art[k]=function(){return "<svg data-a=\\""+k+"\\"></svg>"}});' });
  const who = await g.page.evaluate(() => [document.querySelectorAll('#ovParade .lane').length, [...document.querySelectorAll('#ovParade .track svg')].map((e) => e.dataset.a)]); eq([who[0], who[1][0], who[1][4], who[1].slice().sort()], [1, 'c1', 'z', ['c1', 'c2', 'c3', 'x', 'z']], 'rows, first, last, everyone'); eq(g.errs, [], 'script errors');
});
check('parade: with an album, only the ones already found march', async () => {
  const g = await open({ extra: ';CONFIG.notes=[];CONFIG.album={enabled:true};CONFIG.parade={every:10,lead:"",hash:"parade"};CONFIG.casting={enabled:false};CONFIG.critterOrder="fixed";CONFIG.cats=["A","B","C","D","E","F","G","H"].map(function(n){return{name:n,art:"k"+n,color:"#fff"}});CONFIG.levels=[{size:4,maxTier:2},{size:4,maxTier:2}];Object.defineProperty(window,"CRITTERS",{value:{art:{}},writable:false});CONFIG.cats.forEach(function(c){CRITTERS.art[c.art]=function(){return "<svg data-a=\\""+c.name+"\\"></svg>"}});', save: saveOf({ hot: 9, met: { kF: 2 } }) });
  await g.openLevels(); await g.level(0); await winNow(g); await press(g, '#winNext'); eq(await popup(g), 'ovParade', 'the parade'); const found = Object.keys((await g.save()).met).map((k) => k.slice(1)).sort();
  eq([await g.page.evaluate(() => [...document.querySelectorAll('#ovParade .track svg[data-a]')].map((e) => e.dataset.a).sort()), found.length < 8], [found, true], 'who marches'); eq(g.errs, [], 'script errors');
});
check('home: the buttons stay put whatever the quote, and nothing is cut off', async () => {
  const lines = ['Hi.', 'A line of a middling length, more or less.', 'This one goes on for quite a while. It has several sentences. All of them are here to make the bubble as tall as it can get.'];
  const extra = ';CONFIG.notes=[];CONFIG.host=Object.assign({},CONFIG.host,{enabled:true,guests:[],poke:{steps:[]},duo:{enabled:false},lines:Object.assign({},CONFIG.host.lines,{welcome:' + JSON.stringify(lines) + ',welcomeReply:[]})});';
  for (const [w, h] of [[375, 667], [390, 844]]) {
    const g = await open({ extra }); await g.page.setViewportSize({ width: w, height: h }); await wait(150);
    const r = await g.page.evaluate(async () => {
      const at = new Set(), seen = new Set(), cut = [], say = document.querySelector('#heroSay'), top = (s) => Math.round(document.querySelector(s).getBoundingClientRect().top);
      for (let i = 0; i < 40; i++) { document.querySelector('#heroAv').click(); await new Promise((r) => setTimeout(r, 5)); at.add(top('#btnPlay') + '/' + top('.homelinks')); seen.add(say.textContent); if (say.scrollHeight > say.clientHeight + 1) cut.push(say.textContent); }
      return { at: [...at], seen: seen.size, cut, over: document.querySelector('.homelinks').getBoundingClientRect().bottom - innerHeight };
    });
    eq([r.at.length, r.seen, r.cut], [1, 3, []], 'places for the buttons, quotes seen, quotes cut off at ' + w + ' by ' + h + ' (' + r.at + ')'); ok(r.over <= 0, 'the last buttons run off the screen'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  }
});
check('help: the point about touching goes where the game wants it', async () => {
  const g = await open({ extra: ';CONFIG.rules=Object.assign({},CONFIG.rules,{allowDiagonalTouch:false});CONFIG.text=Object.assign({},CONFIG.text,{howTo:["a","b","c","d"],noTouch:"t",noTouchAt:4});' }); await press(g, '#btnHelpHome'); eq(await g.page.evaluate(() => [...document.querySelectorAll('#helpSheet li')].map((e) => e.textContent)), ['a', 'b', 'c', 'd', 't'], 'the points'); eq(g.errs, [], 'script errors');
});
check('notes: a day of the year, Mother\'s Day, and the from and until dates', async () => {
  const at = (iso) => `(function(){var D=Date,off=new D('${iso}T10:00:00').getTime()-D.now();window.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+off)}static now(){return D.now()+off}}})();`;
  for (const [o, day, want] of [[{ on: '07-09' }, '2027-07-09', 1], [{ on: '07-09' }, '2027-07-10', 0], [{ on: 'mothersday' }, '2027-05-09', 1], [{ on: 'mothersday' }, '2027-05-02', 0], [{ on: 'mothersday' }, '2028-05-14', 1], [{ until: '2027-01-31' }, '2027-01-31', 1], [{ until: '2027-01-31' }, '2027-02-01', 0], [{ from: '2026-12-25' }, '2026-12-24', 0]]) {
    const g = await open({ events: true, extra: NOTE(o), init: at(day) }); eq(await popup(g), want ? 'ovNote' : '', JSON.stringify(o) + ' on ' + day); await g.ctx.close();
  }
  const g = await open({ events: true, extra: NOTE({ on: '07-09' }), init: at('2027-07-09'), save: saveOf({ seen: { 'n1-2026': 1 } }) }); eq(await popup(g), 'ovNote', 'a year later');
});
check('streak: a note after every seventh daily in a row, and only then', async () => {
  for (const [before, want] of [[6, 'ovNote'], [5, ''], [13, 'ovNote']]) {
    const daily = {}, d = new Date(); for (let k = 0; k < before; k++) { d.setDate(d.getDate() - 1); daily[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = { t: 60, stars: 3 }; }
    const g = await open({ extra: ';CONFIG.streak={every:7,title:"{n} days",text:["one","two"]};', save: saveOf({ daily }) }); await g.tap('#btnDaily'); await g.page.waitForFunction(() => document.querySelector('#game').classList.contains('active')); await wait(200);
    g.right = await g.page.evaluate(() => { const p = window.__puz[window.__puz.length - 1]; return p.sol.map((c, r) => r * p.n + c); }); await g.place(0); await g.page.waitForSelector('#ovWin.active', { timeout: 6000 }); await g.page.evaluate(() => document.querySelector('#winHome').click()); await wait(150);
    eq(await popup(g), want, 'after day ' + (before + 1)); if (want) eq(await g.text('#noteSheet h2'), (before + 1) + ' days', 'the title'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  }
});
const winNow = async (g) => { await g.place(0); await g.page.waitForSelector('#ovWin.active', { timeout: 6000 }); };
const press = async (g, sel) => { await g.page.evaluate((s) => document.querySelector(s).click(), sel); await wait(150); };
check('parade: a screen of its own after every tenth round with three stars, and a slip starts the count over', async () => {
  const extra = ';CONFIG.parade={every:10,title:"{n} in a row"};CONFIG.levels=[{size:4,maxTier:2},{size:4,maxTier:2}];';
  const g = await open({ extra, save: saveOf({ hot: 9 }) }); await g.openLevels(); await g.level(0); await winNow(g); eq((await g.save()).hot, 10, 'the count'); await press(g, '#winNext');
  eq(await popup(g), 'ovParade', 'after the tenth'); eq((await g.text('#ovParade h2')).trim(), '10 in a row', 'the title'); await press(g, '#paradeOk'); await wait(700); eq((await g.view()).title, 'Level 2', 'where the button leads'); eq(await popup(g), '', 'what is still open'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  const h = await open({ extra, save: saveOf({ hot: 9 }) }); await h.openLevels(); await h.level(0); await h.clicks([h.wrong[0], h.wrong[0]]); await wait(50); await winNow(h); eq((await h.save()).hot, 0, 'the count after a slip'); await press(h, '#winNext'); await wait(500); ok((await popup(h)) !== 'ovParade', 'a parade after a slip');
});
check('rescue: earned once per level count, comes after the milestone, and gives one life back on the same board', async () => {
  const extra = ';CONFIG.rescue={every:2,from:[{name:"A",line:"take it"}],used:[]};CONFIG.finale=Object.assign({},CONFIG.finale,{every:2});CONFIG.milestones=[];CONFIG.parade={every:0};CONFIG.rules=Object.assign({},CONFIG.rules,{lives:2});CONFIG.levels=[0,1,2].map(function(){return{size:4,maxTier:2}});';
  const g = await open({ extra, save: saveOf({ done: rounds(1) }) }); await g.openLevels(); await g.level(1); await winNow(g); eq((await g.save()).rescues, 1, 'rescues after level 2'); await press(g, '#winNext'); eq((await g.view()).screen, 'finale', 'first the milestone'); eq(await popup(g), '', 'nothing over it');
  await press(g, '#finaleBack'); eq(await popup(g), 'ovNote', 'then the rescue'); await press(g, '#noteOk'); await wait(700); eq((await g.view()).screen, 'game', 'then the next level'); await press(g, '#gameBack'); await g.level(1); await winNow(g); eq((await g.save()).rescues, 1, 'beating the same level again'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  const h = await open({ extra, save: saveOf({ rescues: 1 }) }); await h.openLevels(); await h.level(0); await h.clicks([h.right[0], h.right[0]]); for (const i of [0, 1]) { await h.clicks([h.wrong[i], h.wrong[i]]); await wait(40); } await h.page.waitForSelector('#ovLose.active'); const before = await h.board(); await press(h, '#loseRescue');
  eq([await popup(h), await h.lives(), await h.board(), (await h.save()).rescues], ['', 1, before, 0], 'popup, lives, board and rescues left'); await h.page.reload(); await wait(300); await press(h, '#btnContinue'); await wait(600); eq([await h.lives(), await h.board()], [1, before], 'after leaving and coming back');
  await h.clicks([h.wrong[2], h.wrong[2]]); await h.page.waitForSelector('#ovLose.active'); eq(await h.page.evaluate(() => !!document.querySelector('#loseRescue')), false, 'a rescue button with none left'); eq(h.errs, [], 'script errors');
});
check('rescue: a look with the test hash gives nothing', async () => {
  const g = await open({ hash: '#rescue', extra: ';CONFIG.rescue={every:50,hash:"rescue",from:[{name:"A",line:"take it"}],used:[]};' }); eq(await popup(g), 'ovNote', 'the popup'); await press(g, '#noteOk'); eq((await g.save() || {}).rescues || 0, 0, 'after the tap'); eq(g.errs, [], 'script errors');
});
check('gifts: hints from the streak and from notes go on the pile and are kept', async () => {
  const g = await open({ events: true, extra: ';CONFIG.takeover={enabled:false};CONFIG.rescue={every:50};CONFIG.notes=[{id:"b",title:"Hi",text:"x",gift:{hints:3,rescues:1}}];CONFIG.rules=Object.assign({},CONFIG.rules,{hints:1});CONFIG.levels=[{size:8,maxTier:2}];' });
  await press(g, '#noteOk'); let s = await g.save(); eq([s.pile, s.rescues], [3, 1], 'hints and rescues from the note'); await g.openLevels(); await g.level(0); eq(await g.text('#hintBadge'), '3', 'the badge');
  await press(g, '#btnHint'); eq((await g.save()).pile, 2, 'after one hint'); await press(g, '#btnHint'); eq((await g.save()).pile, 1, 'after one more'); await press(g, '#btnRestart'); await press(g, '#btnRestart'); await wait(600); eq(await g.text('#hintBadge'), '1', 'the badge in the next round'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  for (const [before, want] of [[6, 3], [13, 6], [20, 10], [27, 3], [7, 0]]) {
    const daily = {}, d = new Date(); for (let k = 0; k < before; k++) { d.setDate(d.getDate() - 1); daily[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = { t: 60, stars: 3 }; }
    const h = await open({ extra: ';CONFIG.parade={every:0};CONFIG.streak={every:7,gifts:[{hints:3},{hints:6},{hints:10}],title:"{n}",text:"x"};', save: saveOf({ daily }) }); await h.tap('#btnDaily'); await h.page.waitForFunction(() => document.querySelector('#game').classList.contains('active')); await wait(200);
    h.right = await h.page.evaluate(() => { const p = window.__puz[window.__puz.length - 1]; return p.sol.map((c, r) => r * p.n + c); }); await winNow(h); eq((await h.save()).pile, want + 2, 'hints on day ' + (before + 1)); await h.ctx.close();
  }
});
check('places: one with levels is only on those, with a crew from the album that stays when the round is picked up again', async () => {
  const extra = ';CONFIG.host=Object.assign({},CONFIG.host,{enabled:true});CONFIG.takeover={enabled:false};CONFIG.parties=[];CONFIG.album={enabled:true};CONFIG.places=[{id:"a",name:"A",scenes:[]},{id:"b",name:"B",scenes:[]},{id:"z",name:"Z",scenes:[],levels:[3],crew:"found",hash:"spot"}];CONFIG.casting={enabled:true,everyoneSpeaks:true,placeChance:1,mix:{4:[4,0,0]}};CONFIG.cats=[0,1,2,3,4,5,6,7,8,9,10,11,12,13].map(function(i){return{name:"N"+i,art:"n"+i,color:"#fff",tier:i%2?"rare":"fave",places:[i<7?"a":"b"],lines:["x"]}});CONFIG.levels=[{size:4,maxTier:2},{size:4,maxTier:2},{size:4,maxTier:2},{size:4,maxTier:2}];';
  const met = { n1: 1, n5: 1, n9: 1, n13: 1 }, crew = async (g) => ((await g.save()).cur || {}).crew;
  const g = await open({ extra, save: saveOf({ done: rounds(3), met }) }); await g.openLevels(); await g.level(2); const one = await crew(g); eq(one.slice().sort(), ['n1', 'n13', 'n5', 'n9'], 'who is there');
  await press(g, '#gameBack'); await press(g, '#levelsBack'); for (let k = 0; k < 3; k++) { await g.page.reload(); await wait(300); await press(g, '#btnContinue'); await wait(400); eq(await crew(g), one, 'the crew when picked up again'); }
  await press(g, '#gameBack'); await press(g, '#levelsBack'); await press(g, '#btnPlay'); for (const i of [0, 1, 3]) { await g.level(i); eq(await crew(g), undefined, 'level ' + (i + 1) + ' has its usual crew'); await press(g, '#gameBack'); } eq(g.errs, [], 'script errors'); await g.ctx.close();
  const h = await open({ extra, hash: '#spot', save: saveOf({ done: rounds(1) }) }); await wait(500); eq([(await h.view()).title, (await h.save()).cur], ['Level 3', null], 'a look'); eq(h.errs, [], 'script errors');
});
check('party: a level with its own cast and nobody else, and a look at it saves nothing', async () => {
  const extra = ';CONFIG.host=Object.assign({},CONFIG.host,{enabled:true});CONFIG.cats=CONFIG.cats.filter(function(c){return c.tier!=="party"}).concat([1,2,3,4,5].map(function(i){return{name:"P"+i,art:"p"+i,color:"#fff",tier:"party",party:"p",linesKey:"p",lines:["yip"]}}));CONFIG.casting=Object.assign({},CONFIG.casting,{enabled:true,everyoneSpeaks:true,placeChance:0});CONFIG.parties=[{id:"p",every:3,size:5,title:"Party",hash:"party"}];CONFIG.levels=[];';
  const g = await open({ extra, hash: '#party', save: saveOf({ done: rounds(1), pile: 2 }) }); await wait(700); eq((await g.view()).title, 'Party', 'the title');
  g.right = await g.page.evaluate(() => { const p = window.__puz[window.__puz.length - 1]; return p.sol.map((c, r) => r * p.n + c); }); eq(g.right.length, 5, 'the size');
  for (const i of g.right.slice(0, 4)) { await g.clicks([i, i]); await wait(40); eq((await g.text('#hostSay')).trim(), 'yip', 'what they say'); ok(/^P\d$/.test(await g.text('#hostAv .nm')), 'who is there: ' + await g.text('#hostAv .nm')); }
  await winNow(g); const s = await g.save(); eq([Object.keys(s.done).length, s.pile, s.cur], [1, 2, null], 'levels done, gifts and level in progress after a look'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  const h = await open({ extra, save: saveOf({ done: rounds(1) }) }); await h.openLevels(); await h.level(1); await h.place(2); const names = await h.page.evaluate(() => document.querySelector('#hostAv .nm').textContent); ok(!/^P\d$/.test(names), 'a party guest on an ordinary level'); eq(h.errs, [], 'script errors');
});
check('album: fills in as critters are found, and says so when everyone has been', async () => {
  const extra = ';CONFIG.album={enabled:true,done:{title:"All",text:"x",gift:{hints:2}}};CONFIG.casting={enabled:false};CONFIG.critterOrder="fixed";CONFIG.cats=[1,2,3,4].map(function(i){return{name:"C"+i,art:"c"+i,color:"#fff",tier:"good",lines:["hi "+i]}});CONFIG.levels=[{size:4,maxTier:2}];';
  const g = await open({ extra }); await press(g, '#btnAlbumHome'); eq([await g.page.evaluate(() => document.querySelectorAll('.snap.unmet').length), (await g.view()).screen], [4, 'album'], 'nobody found yet'); await press(g, '.snap'); eq(await popup(g), '', 'a stranger opens nothing');
  await press(g, '#albumBack'); await g.openLevels(); await g.level(0); await g.place(1); eq(Object.keys((await g.save()).met).length, 3, 'found so far'); await g.place(0); await g.page.waitForSelector('#ovWin.active', { timeout: 6000 }); await press(g, '#winLevels'); eq(await popup(g), 'ovNote', 'the note for finding everyone'); await press(g, '#noteOk'); eq((await g.save()).pile, 4, 'its gift, the starting one and three stars'); await press(g, '#levelsBack');
  await press(g, '#btnAlbumHome'); eq(await g.page.evaluate(() => document.querySelectorAll('.snap.unmet').length), 0, 'strangers left'); await press(g, '.snap'); ok(/Found 1 time/.test(await g.text('#noteSheet')) && /hi 1/.test((await g.text('#noteSheet')).replace(/\u00a0/g, ' ')), 'the picture: ' + await g.text('#noteSheet')); await press(g, '#noteOk'); await press(g, '#albumBack'); eq(await popup(g), '', 'the note comes only once'); eq(g.errs, [], 'script errors');
});
check('album sections: the right ones under each heading, alphabetical, nobody left out', async () => {
  const extra = ';CONFIG.album={enabled:true,foot:"The end",groups:[{title:"Ours"},{id:"f",title:"Theirs"}]};CONFIG.cats=[["Zed"],["Bo","f"],["Amy"],["Al","f"],["Mo"]].map(function(x,i){return{name:x[0],group:x[1],art:"c"+i,color:"#fff",lines:["hi"]}});';
  const met = {}; for (let i = 0; i < 5; i++) met['c' + i] = 1;
  const g = await open({ extra, save: saveOf({ met }) }); await press(g, '#btnAlbumHome');
  eq(await g.page.evaluate(() => [...document.querySelectorAll('#albumGrid > *')].map((e) => (e.tagName === 'H3' ? '#' : '') + (e.querySelector('.cp') || e).textContent)), ['#Ours', 'Amy', 'Mo', 'Zed', '#Theirs', 'Al', 'Bo', 'The end'], 'the page'); eq(g.errs, [], 'script errors');
});
check('parade of everyone: all but the hosts march once, cued ones pass on their line, then the gift, and the album replays it', async () => {
  const script = [['A', 'Welcome'], ['B', 'First', 'c3'], ['A', 'x'], ['B', 'Middle', 'c7'], ['A', 'x'], ['B', 'Little ones', 'p'], ['A', 'x'], ['Last', 'ME', 'c9'], ['A', 'Bye']].map(([name, line, at]) => ({ name, line, at }));
  const extra = ';CONFIG.album={enabled:true,done:{title:"All",text:"x",gift:{hints:2}},parade:{title:"P",hash:"all",replay:"Again",desk:[{name:"A",art:"c1"},{name:"B",art:"c2"}],script:' + JSON.stringify(script) + '}};CONFIG.parties=[{id:"p",every:900,size:4,title:"x"}];CONFIG.casting={enabled:false};CONFIG.cats=[1,2,3,4,5,6,7,8,9,10,11,12].map(function(i){return{name:"C"+i,art:"c"+i,color:"#fff",lines:["hi"]}}).concat([1,2,3,4].map(function(i){return{name:"K"+i,art:"k"+i,color:"#fff",tier:"party",party:"p",lines:["yip"]}}));';
  const met = {}; for (let i = 1; i <= 12; i++) met['c' + i] = 1; for (let i = 1; i <= 4; i++) met['k' + i] = 1;
  const g = await open({ extra, save: saveOf({ met, albumDue: 1 }) }); eq(await popup(g), 'ovParade', 'on the front screen');
  const names = await g.page.evaluate(() => [...document.querySelectorAll('.slot b')].map((b) => b.textContent)); eq([names.length, names[0], names[names.length - 1]], [12 - 2 + 2, 'C3', 'C9'], 'how many places, first and last'); eq([...new Set(names)].length, names.length, 'nobody twice'); eq(names.filter((n) => /K\d & K\d/.test(n)).length, 2, 'the group walks in pairs');
  for (const [say, who] of [['First', 'C3'], ['Middle', 'C7']]) { await g.page.waitForFunction((t) => (document.querySelector('#ovParade .bubble') || {}).textContent === t, say, { timeout: 9000 }); await wait(700); const off = await g.page.evaluate((w) => { const s = [...document.querySelectorAll('.slot')].find((x) => x.querySelector('b').textContent === w), r = s.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - innerWidth / 2); }, who); ok(off < 130, who + ' is ' + Math.round(off) + ' px from the middle on its line'); }
  await press(g, '#grandSkip'); eq([await popup(g), (await g.save()).pile || 0], ['ovNote', 0], 'the note after it'); await press(g, '#noteOk'); eq([(await g.save()).pile, (await g.save()).albumDue || 0], [2, 0], 'the gift, once'); await press(g, '#btnAlbumHome'); await press(g, '#btnGrand'); eq(await popup(g), 'ovParade', 'the replay'); await press(g, '#grandSkip'); eq([await popup(g), (await g.save()).pile], ['', 2], 'after the replay'); eq(g.errs, [], 'script errors');
});
check('show: the roast, the letter and the credits come before the milestone screen, once, and the album replays them', async () => {
  const extra = ';CONFIG.album={enabled:true};CONFIG.cats=[1,2,3,4,5].map(function(i){return{name:"C"+i,art:"c"+i,color:"#fff",lines:["hi"]}});CONFIG.levels=[{size:4,maxTier:2},{size:4,maxTier:2}];CONFIG.finale={every:0};CONFIG.rescue={every:0};CONFIG.milestones=[{every:1,name:"M",art:"c1",quote:"q",hash:"big",show:{replay:"Again",roast:{title:"R",end:"On",desk:[{name:"A",art:"c1"},{name:"B",art:"c2"}],script:[{name:"A",line:"One"},{name:"G",art:"c3",line:"Two"},{name:"B",line:"Three",soft:true}]},note:{title:"N",photo:"x.webp",text:"Dear\\nYou"},credits:{title:"K",roll:[{role:"r1",who:"c1"},{role:"r2",who:"c2",name:"Two!"}],last:{role:"And",name:"Z"}}}}];';
  const g = await open({ extra }); const line = () => g.text('#ovParade .bubble'), guest = () => g.page.evaluate(() => document.querySelector('#ovParade .guest').children.length), tapStage = async () => { await wait(480); await press(g, '#ovParade .stage'); };
  await g.openLevels(); await g.level(0); await winNow(g); await press(g, '#winNext'); eq([await popup(g), await line(), await guest()], ['ovParade', 'One', 0], 'the roast opens'); await tapStage(); eq([await line(), await guest()], ['Two', 1], 'a tap brings the guest'); await tapStage(); eq([await line(), await guest()], ['Three', 0], 'the guest leaves'); eq((await g.save()).opened || {}, {}, 'not over, so not counted'); await tapStage(); eq(await g.text('#showSkip'), 'On', 'the button at the end');
  await press(g, '#showSkip'); eq([await popup(g), await g.page.evaluate(() => [...document.querySelectorAll('.letter p')].map((p) => p.textContent))], ['ovNote', ['Dear', 'You']], 'the letter'); await press(g, '#noteOk'); eq([await popup(g), await g.page.evaluate(() => [...document.querySelectorAll('.credit .named')].map((p) => p.textContent))], ['ovParade', ['C1', 'Two!']], 'the credits');
  await g.page.evaluate(() => document.querySelector('.roll').getAnimations()[0].finish()); await wait(200); const off = await g.page.evaluate(() => { const r = document.querySelector('.lastcard').getBoundingClientRect(), q = document.querySelector('.reel').getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - q.top - q.height / 2); }); ok(off < 3, 'the last card stops ' + off + ' px from the middle');
  await press(g, '#showSkip'); eq([await popup(g), (await g.view()).screen, (await g.save()).opened], ['', 'finale', { 1: 1 }], 'then the milestone screen'); await press(g, '#finaleBack'); await wait(300); eq((await g.view()).title, 'Level 2', 'play on');
  await press(g, '#gameBack'); await press(g, '#levelsBack'); await press(g, '#btnAlbumHome'); eq(await g.text('#btnShow'), 'Again', 'the replay button'); await press(g, '#btnShow'); await press(g, '#showSkip'); await press(g, '#noteOk'); await press(g, '#showSkip'); eq([await popup(g), (await g.view()).screen], ['', 'album'], 'after the replay'); eq(g.errs.filter((e) => !/x\.webp|404/.test(e)), [], 'script errors');
});
check('mini games: they take turns every N levels, wait if the game is closed, and give their prize once', async () => {
  const extra = ';CONFIG.minis={every:2,again:"Again",done:"Done",short:"short",list:[{id:"a",hash:"mga",title:"A",ask:"go",button:"ok",replay:"Replay A",gift:{hints:1}},{id:"b",hash:"mgb",title:"B",ask:"go",button:"ok",replay:"Replay B",gift:{hints:1}}]};CONFIG.album=Object.assign({},CONFIG.album,{enabled:true,parade:null});CONFIG.parade={every:0};CONFIG.rescue={every:0};CONFIG.finale={every:0};CONFIG.milestones=[];CONFIG.levels=[];for(var i=0;i<8;i++)CONFIG.levels.push({size:4,maxTier:2});';
  const init = 'Object.defineProperty(window,"MINIS",{writable:false,value:{a:function(el,kit,done){el.innerHTML=kit.art("x");window.mini="a";window.finish=done;kit.sfx.crash()},b:function(el,kit,done){window.mini="b";window.finish=done}}});';
  const g = await open({ extra, init, reduce: true }); const at = () => popup(g), end = (stars) => g.page.evaluate((s) => window.finish(s ? { head: 'H', stars: s, line: 'l', who: 'x', facts: ['f'] } : null), stars), play = async (i) => { await g.level(i); await winNow(g); };
  await g.openLevels(); await play(0); await press(g, '#winNext'); await wait(200); ok(await at() !== 'ovNote', 'offered after level 1');
  await play(1); await press(g, '#winNext'); await wait(200); eq(await g.text('#noteSheet h2'), 'A', 'after level 2'); await press(g, '#noteOk'); await wait(300); eq([await at(), await g.page.evaluate(() => window.mini)], ['ovMini', 'a'], 'the first mini game');
  let pile = (await g.save()).pile; await end(1); await wait(100); eq((await g.save()).pile, pile, 'hints for one star'); await press(g, '#miniAgain'); await end(3); await wait(100); eq((await g.save()).pile, pile + 1, 'hints for three stars'); await press(g, '#miniAgain'); await end(3); await wait(100); eq((await g.save()).pile, pile + 1, 'hints the second time');
  await press(g, '#miniDone'); await wait(500); eq([(await g.view()).title, await at()], ['Level 3', ''], 'what comes next');
  await play(2); await press(g, '#winNext'); await wait(500); await play(3); await g.page.reload(); await wait(400);   /* closed on the win screen of level 4 */
  await g.openLevels(); await play(4); await press(g, '#winNext'); await wait(200); eq(await g.text('#noteSheet h2'), 'B', 'the turn that waited'); await press(g, '#noteOk'); await wait(300); await end(0); await wait(500); eq((await g.view()).title, 'Level 6', 'after leaving it');
  await press(g, '#gameBack'); await press(g, '#levelsBack'); await press(g, '#btnAlbumHome'); eq(await g.page.evaluate(() => [...document.querySelectorAll('.miniagain')].map((b) => b.textContent)), ['Replay A', 'Replay B'], 'album buttons'); await press(g, '.miniagain'); eq([await at(), await g.page.evaluate(() => window.mini)], ['ovMini', 'a'], 'played from the album'); await end(0); await wait(100); eq((await g.view()).screen, 'album', 'back on the album');
  eq(g.errs, [], 'script errors'); await g.ctx.close();
  const l = await open({ extra, init, hash: '#mgb', reduce: true }); eq(await popup(l), 'ovNote', 'the test link'); await press(l, '#noteOk'); await wait(200); pile = ((await l.save()) || {}).pile || 0; await l.page.evaluate(() => window.finish({ head: 'H', stars: 3, line: 'l', who: 'x' })); await wait(100); const s = (await l.save()) || {}; eq([s.pile || 0, s.minis || null], [pile, null], 'the test link saves nothing'); eq(l.errs, [], 'script errors');
});
check('mini games: quick taps cannot zoom the page', async () => {
  const extra = ';CONFIG.minis={every:2,again:"Again",done:"Done",short:"short",list:[{id:"a",hash:"mga",title:"A",ask:"go",button:"ok"}]};';
  const init = 'Object.defineProperty(window,"MINIS",{writable:false,value:{a:function(el){el.innerHTML="<div><div class=pad>x</div><button class=b>y</button></div>"}}});';
  const g = await open({ extra, init, hash: '#mga', reduce: true }); await press(g, '#noteOk'); await wait(200);
  const r = await g.page.evaluate(() => { const act = (s) => getComputedStyle(document.querySelector(s)).touchAction, end = (s) => { const e = new Event('touchend', { bubbles: true, cancelable: true }); document.querySelector(s).dispatchEvent(e); return e.defaultPrevented; };
    return [act('.ministage .pad'), act('.ministage .b'), act('#ovMini'), end('.ministage .pad'), end('.ministage .pad'), end('.ministage .b')]; });
  eq(r, ['none', 'none', 'manipulation', false, true, false], 'gestures and second taps'); eq(g.errs, [], 'script errors'); await g.ctx.close();
});
check('mini games: from puts some of them on a cycle of their own', async () => {
  const one = (id, from) => '{id:"' + id + '",' + (from ? 'from:' + from + ',' : '') + 'title:"' + id.toUpperCase() + '",ask:"go",button:"ok",replay:"R",gift:{hints:1}}';
  const extra = ';CONFIG.minis={every:4,again:"Again",done:"Done",short:"short",list:[' + [one('a'), one('b'), one('c', 6), one('d', 6)].join() + ']};CONFIG.parade={every:0};CONFIG.rescue={every:0};CONFIG.finale={every:0};CONFIG.milestones=[];CONFIG.levels=[];for(var i=0;i<16;i++)CONFIG.levels.push({size:4,maxTier:2});';
  const g = await open({ extra, init: 'Object.defineProperty(window,"MINIS",{writable:false,value:{a:f,b:f,c:f,d:f}});function f(el,kit,done){window.finish=done}', reduce: true }), got = [];
  await g.openLevels();
  for (let i = 0; i < 14; i++) { await g.level(i); await winNow(g); got.push((await g.save()).miniDue || '-'); await press(g, '#winNext'); await wait(250); if (await popup(g) === 'ovNote') { await press(g, '#noteOk'); await wait(250); await g.page.evaluate(() => window.finish(null)); await wait(450); } }
  eq(got.join(''), '---a-c-b-d-a-c', 'levels 1 to 14'); eq(g.errs, [], 'script errors'); await g.ctx.close();
});
check('mini games: each of the game\'s own opens from its link and fills the screen', async () => {
  const probe = await open({ events: true }), list = await probe.page.evaluate(() => window.MINIS && CONFIG.minis && CONFIG.minis.every ? CONFIG.minis.list.map((m) => m.hash) : []); await probe.ctx.close();
  for (const h of list) {
    const g = await open({ events: true, hash: '#' + h }); eq(await popup(g), 'ovNote', h + ': the ask'); await press(g, '#noteOk'); await wait(700); eq(await popup(g), 'ovMini', h + ': the game');
    const r = await g.page.evaluate(() => { const s = document.querySelector('.ministage'), a = s.getBoundingClientRect(), b = s.firstElementChild.getBoundingClientRect(); return Math.abs(a.width - b.width) < 3 && Math.abs(a.height - b.height) < 3; });
    ok(r, h + ' does not fill the screen'); eq(g.errs, [], h + ': script errors'); await g.ctx.close();
  }
});
check('fetch: after the picked level the fetcher asks, the throws win the prize once, and leaving keeps it waiting', async () => {
  const extra = ';CONFIG.fetch={every:2,art:"z",goal:1,gift:{hints:2,rescues:1},ask:"go",button:"ok",note:"n",prize:"Got",done:"Yay",later:"Later",hash:"fetch",title:"F",lines:{}};CONFIG.chase={enabled:false};CONFIG.parade={every:0};CONFIG.rescue={every:0};CONFIG.levels=[{size:4,maxTier:2},{size:4,maxTier:2},{size:4,maxTier:2},{size:4,maxTier:2}];';
  const g = await open({ events: true, extra: extra + 'CONFIG.notes=[];CONFIG.takeover={enabled:false};' });
  try {
    await g.openLevels(); await g.level(0);
    /* with blocks of 2 the picked level is one of the first block's two, so the second win always asks */
    for (let i = 0; i < 2; i++) { await winNow(g); await press(g, '#winNext'); if (await popup(g) === 'ovNote') break; }
    eq(await popup(g), 'ovNote', 'the ask'); await press(g, '#noteOk'); eq(await popup(g), 'ovFetch', 'the game');
    const before = await g.save();
    const r = await g.page.locator('#fToy').boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    await g.page.mouse.move(x, y); await g.page.mouse.down(); await g.page.mouse.move(x, y - 300, { steps: 5 }); await g.page.mouse.up();
    await g.page.waitForFunction(() => document.querySelector('#fLeave').textContent === 'Yay', null, { timeout: 8000 });
    const after = await g.save(); eq(after.pile - before.pile, 2, 'hints'); eq(after.rescues - before.rescues, 1, 'rescues'); eq(Object.keys(after.fetched), ['0'], 'marked');
    eq(g.errs, [], 'page errors');
  } finally { await g.ctx.close(); }
});

check('chase: enough taps is a catch and a gift, too few is not, and then the next level', async () => {
  const extra = ';CONFIG.chase={enabled:true,name:"Z",art:"z",chance:1,catches:2,tries:3,fake:.5,title:"Out",text:"x",caught:"c",escaped:"e",gift:{hints:1}};CONFIG.parade={every:0};CONFIG.levels=[{size:4,maxTier:2},{size:4,maxTier:2}];';
  for (const good of [true, false]) {
    const g = await open({ extra }); await g.openLevels(); await g.level(0); await winNow(g); await press(g, '#winNext'); eq(await popup(g), 'ovChase', 'after the win'); await press(g, '#chaseGo');
    const seen = await g.page.evaluate(async (good) => { let hits = 0, out = 0, was = false; const t = Date.now(); while (Date.now() - t < 8000 && !document.querySelector('#chaseOk')) { await new Promise(requestAnimationFrame); const r = document.querySelector('#runner.up'); if (r) { const b = r.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; if (b.left < -2 || b.right > innerWidth + 2 || b.top < 0 || b.bottom > innerHeight) out++; const e = document.elementFromPoint(x, y); if (good && !was && e && e.closest('#runner')) { e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); hits++; } } was = !!r && good; if (good && hits >= 2) break; } return { hits, out }; }, good);
    eq(seen.out, 0, 'frames with the runner off the screen'); if (good) eq(seen.hits, 2, 'taps that landed');
    await g.page.waitForSelector('#chaseOk', { timeout: 9000 }); eq((await g.save()).pile, good ? 3 : 2, good ? 'hints for a catch' : 'hints for a miss'); await press(g, '#chaseOk'); await wait(700); eq([(await g.view()).title, await popup(g)], ['Level 2', ''], 'what comes next'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  }
});
check('clock strip: the right color before anything loads, in both modes, and again after a switch', async () => {
  const T = CFG.theme, D = T.dark, light = T.gradient[0], dark = D ? (D.gradient || T.gradient)[0] : light, start = D && T.mode === 'dark' ? dark : light;
  const rgb = (h) => 'rgb(' + [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ') + ')';
  const init = `navigator.__defineGetter__('standalone',()=>true);window.__bar=[];new MutationObserver(()=>{const m=[...document.querySelectorAll('meta[name=theme-color]')].map(x=>x.content).join();if(m&&__bar[__bar.length-1]!==m)__bar.push(m)}).observe(document,{childList:true,subtree:true,attributes:true});sessionStorage.opens=+(sessionStorage.opens||0)+1;`;
  const look = (g) => g.page.evaluate(() => ({ bar: window.__bar, body: getComputedStyle(document.body).backgroundColor, html: getComputedStyle(document.documentElement).backgroundColor, opens: +sessionStorage.opens }));
  for (const [mode, want] of [[undefined, start], ['light', light], ['dark', dark]]) {
    const g = await open({ init, save: mode ? saveOf({ mode }) : undefined }); eq(await look(g), { bar: [want], body: rgb(want), html: rgb(want), opens: 1 }, 'opened with ' + (mode || 'no choice'));
    if (D && mode) {
      const other = mode === 'dark' ? light : dark;
      await press(g, '#btnSettingsHome'); await press(g, '#setOk'); await wait(400); eq((await look(g)).opens, 1, 'opened again for nothing');
      await press(g, '#btnSettingsHome'); await press(g, '#tgDark'); eq((await look(g)).bar, [want, other], 'the strip on a switch'); await press(g, '#setOk'); await wait(900);
      eq(await look(g), { bar: [other], body: rgb(other), html: rgb(other), opens: 2 }, 'after the switch'); eq((await g.view()).screen, 'home', 'the screen');
    }
    eq(g.errs, [], 'script errors'); await g.ctx.close();
  }
});
check('scenes: day in light mode, night in dark mode, and the switch repaints', async () => {
  const g = await open({ extra: ';CONFIG.places=[{id:"p",name:"P",scenes:["s"]}];CONFIG.cats.forEach(function(c){delete c.places});CONFIG.sceneLabels={s:"Here"};CONFIG.theme=Object.assign({},CONFIG.theme,{mode:"dark",dark:CONFIG.theme.dark||{background:"#111111"}});', after: ';Object.defineProperty(window.CRITTERS,"scenes",{writable:false,value:{s:function(dark){return "<svg data-when="+(dark?"night":"day")+"></svg>"}}});' }); await g.openLevels(); await g.level(0);
  const when = () => g.page.evaluate(() => document.querySelector('#scene svg').dataset.when); eq(await when(), 'night', 'in dark mode'); eq(await g.text('.scenelabel'), 'Here', 'the label');
  await press(g, '#gameBack'); await press(g, '#levelsBack'); await press(g, '#btnSettingsHome'); await press(g, '#tgDark'); await press(g, '#setOk'); await g.openLevels(); await g.level(0); eq(await when(), 'day', 'in light mode'); eq(g.errs, [], 'script errors');
});
check('poke and takeover: the host loses patience, and a takeover lets taps through', async () => {
  const a = (CFG.host && CFG.host.art) || '';
  const g = await open({ extra: ';CONFIG.host=Object.assign({},CONFIG.host,{enabled:true,poke:{steps:[{taps:3,line:"one"},{taps:5,line:"two",out:true}],after:{line:"three"}}});' });
  const poke = async (n) => { for (let k = 0; k < n; k++) { await g.page.evaluate(() => document.querySelector('#heroAv').click()); await wait(40); } return g.text('#heroSay'); };
  await poke(2); eq([await poke(1), await poke(1), await poke(1)], ['one', 'one', 'two'], 'what the host said'); await wait(2900); eq(await g.text('#heroSay'), 'three', 'who came next'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  const t = await open({ hash: '#takeover', extra: ';CONFIG.host=Object.assign({},CONFIG.host,{enabled:true});CONFIG.takeover={enabled:true,name:"X",art:"' + a + '",chance:0,hash:"takeover",lines:["boo"]};' }); await t.openLevels(); await t.level(0); await t.page.waitForSelector('#takeover .taker', { timeout: 9000 }); await wait(700);
  const i = t.wrong[t.wrong.length - 1], hit = await t.page.evaluate((i) => { const r = document.querySelector('#board').children[i].getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e.closest('#board'); }, i); eq(hit, true, 'taps reach the board'); await t.page.waitForFunction(() => !document.querySelector('#takeover').firstChild, null, { timeout: 6000 }); eq(t.errs, [], 'script errors');
});

/* ---------- battery, sound and speed ---------- */
// a clock the check can push forward
const CLOCK = '(function(){var D=Date,off=0;window.__ahead=function(ms){off+=ms};window.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+off)}static now(){return D.now()+off}}})();';
const moving = (g) => g.page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getTiming().iterations === Infinity).length);
const hurry = (g) => g.page.evaluate(() => document.getAnimations().forEach((a) => { a.playbackRate = 25; }));
check('rest: after 20 quiet seconds the endless animations stop, and a touch starts them', async () => {
  for (const where of ['home', 'game']) {
    const g = await open({ init: CLOCK }); if (where === 'game') { await g.openLevels(); await g.level(0); } await wait(3200); if (where === 'home') ok(await moving(g) > 5, 'nothing moving on the home screen to begin with');
    await g.page.evaluate(() => window.__ahead(21000)); let n = 1; for (let k = 0; k < 16 && n; k++) { await wait(500); await hurry(g); await wait(100); n = await moving(g); } eq(n, 0, where + ': animations still going');
    const eyes = await g.page.evaluate(() => [...document.querySelectorAll('.screen.active .r-eye')].every((e) => { const t = getComputedStyle(e).transform; return t === 'none' || new DOMMatrix(t).d > .95; })); ok(eyes, where + ': the face stopped in the middle of a blink');
    await g.page.touchscreen.tap(200, 5); await wait(100); const all = await g.page.evaluate(() => document.getAnimations().filter((a) => a.effect.getTiming().iterations === Infinity).length); eq(await moving(g), all, where + ': animations going again after a touch'); eq(g.errs, [], 'script errors'); await g.ctx.close();
  }
});
check('rest: what is behind a popup holds still, and moves again when it closes', async () => {
  const g = await open(); const before = await moving(g); ok(before > 5, 'nothing moving on the home screen'); await g.tap('#btnSettingsHome'); await wait(100); eq(await moving(g), 0, 'still moving behind Settings'); await g.tap('#setOk'); await wait(100); ok(await moving(g) >= before - 2, 'did not start again');
});
check('milestones: the confetti burst eases off, then stops when nobody is there', async () => {
  const n = (g) => g.page.evaluate(() => document.querySelectorAll('.confetti').length);
  const g = await open({ init: CLOCK, save: saveOf({ done: rounds(((CFG.finale && CFG.finale.every) || 100) + 2) }) }); await g.openLevels(); await g.page.evaluate(() => document.querySelector('#btnFinale').click()); await wait(3000); const full = await n(g); ok(full > 100, 'only ' + full + ' pieces in the burst');
  await g.page.evaluate(() => window.__ahead(8000)); await wait(6500); const light = await n(g); ok(light > 5 && light <= 40, light + ' pieces in the light drift (limit 40)');
  await g.page.evaluate(() => window.__ahead(21000)); await wait(9000); eq(await n(g), 0, 'pieces after a rest');
  return full + ' in the burst, ' + light + ' after';
});
const AUDIO = '(function(){window.__a={buf:0,mode:0,osc:0,all:[]};var P=BaseAudioContext.prototype,b=P.createBufferSource,o=P.createOscillator;P.createBufferSource=function(){__a.buf++;return b.call(this)};P.createOscillator=function(){__a.osc++;return o.call(this)};var A=window.AudioContext;window.AudioContext=class extends A{constructor(...x){super(...x);__a.all.push(this)}};var t="auto";Object.defineProperty(navigator,"audioSession",{value:{get type(){return t},set type(v){__a.mode++;t=v}}})})();';
check('sound: set up once, asleep in the background, back with the next touch', async () => {
  const g = await open({ init: AUDIO }), read = () => g.page.evaluate(() => { const r = [__a.buf, __a.mode, __a.osc > 0, __a.all.map((c) => c.state).join()]; __a.buf = __a.mode = __a.osc = 0; return r; });
  await g.tap('#btnPlay'); await wait(200); await g.level(0); const b = await g.board(), [w, x] = g.wrong.filter((i) => b[i] === '.'), press = async (i) => { await g.page.tap(`#board > :nth-child(${i + 1})`, { force: true }); await wait(DBL + 60); };
  await press(w); await read(); await press(w); eq(await read(), [0, 0, true, 'running'], 'one tap once sound is running (silent sounds, mode changes, real sound, state)');
  await g.hide(true); await wait(200); eq((await read())[3], 'suspended', 'in the background'); await g.hide(false); await press(x); const back = await read(); eq([back[2], back[3]], [true, 'running'], 'the first tap after coming back');
  await g.page.evaluate(() => { document.querySelector('#gameBack').click(); document.querySelector('#levelsBack').click(); document.querySelector('#btnSettingsHome').click(); document.querySelector('#tgSound').click(); }); eq(await g.page.evaluate(() => navigator.audioSession.type), 'ambient', 'mode with Sound off');
});
check('speed: a placed critter is one save and few page measurements', async () => {
  const g = await open({ init: '(function(){window.__sets=0;var s=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(!/-bak$/.test(k))__sets++;return s.call(this,k,v)}})()', save: saveOf({ done: rounds(20) }) }); await g.openLevels(); await g.level(12); await wait(300);
  const cdp = await g.ctx.newCDPSession(g.page); await cdp.send('Performance.enable'); const L = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value;
  await g.clicks([g.right[0]]); await wait(160); await g.page.evaluate(() => { __sets = 0; }); const a = await L(); await g.clicks([g.right[0]]); const n = (await L()) - a; eq([(await g.board())[g.right[0]], await g.page.evaluate(() => __sets)], ['C', 1], 'square and saves'); ok(n <= 9, n + ' page measurements (limit 9)'); return n + ' measurements';
});

(async () => {
  const srv = http.createServer((q, r) => {
    const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]));
    if (f.indexOf(dir) !== 0 || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + srv.address().port;
  br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const list = checks.filter((c) => c[0].toLowerCase().indexOf(only) >= 0); let failed = 0;
  console.log((CFG.title || dir) + ' ' + (CFG.build || '') + ', ' + list.length + ' checks');
  for (const [name, fn] of list) {
    let note = '', err = null;
    try { note = await Promise.race([fn(), wait(90000).then(() => { throw new Error('took too long'); })]); } catch (e) { err = String((e && e.message) || e).split('\n')[0]; }
    for (const c of br.contexts()) await c.close().catch(() => {});
    if (err) failed++;
    console.log((err ? 'FAIL  ' : 'PASS  ') + name + (err ? '\n        ' + err : note ? ' (' + note + ')' : ''));
  }
  console.log(failed ? failed + ' of ' + list.length + ' FAILED' : 'All ' + list.length + ' passed');
  await br.close(); srv.close(); process.exit(failed ? 1 : 0);
})();
