#!/usr/bin/env node
// Look through a game's own files for typos the engine would hide (a wrong art name just draws a plain face).
// Usage: node tools/check-game.js path/to/game-repo      tools/sync.sh runs it too.
// ERROR means something will look or play wrong. NOTE is worth a look. Exit code 1 if there is an error.
const fs = require('fs'), path = require('path'), vm = require('vm');
const HERE = path.join(__dirname, '..');

// the engine's own list of settings, read from doku.js so it can never fall behind
function engineDefaults() {
  const src = fs.readFileSync(path.join(HERE, 'engine/doku.js'), 'utf8'), a = src.indexOf('var DEFAULTS = {'), b = src.indexOf('\n};', a);
  return vm.runInNewContext('var DEFAULT_LEVELS = [];' + src.slice(a, b + 3) + 'DEFAULTS');
}
// settings that are real but have no default. A key ending in * means "anything goes below here".
const EXTRA = { theme: ['dark', 'mode', 'floaters', 'bubbleOpacity'], host: ['rueChance', 'poke'], rare: ['winLines', 'loseLines'], casting: ['everyoneSpeaks'], '': ['milestones', 'levels'] };
const OPEN = ['sceneLabels', 'icons.lives', 'icons.livesWeight', 'text.loseTitles', 'host.poke', 'album.done', 'album.parade', 'chase.gift', 'host.lines', 'casting.mix', 'casting.ultra.places', 'audio.voices', 'theme.dark'];
const CAT = ['name', 'art', 'color', 'image', 'sound', 'line', 'tier', 'places', 'lines', 'winLines', 'talkArt', 'party', 'linesKey', 'group', 'kind', 'visit'];
const CAMEO = ['name', 'art', 'image', 'chance', 'hash', 'line', 'places'];
const GUEST = ['name', 'art', 'images', 'lines', 'weight'];
const MILE = ['every', 'offset', 'hash', 'art', 'name', 'buttonLabel', 'title', 'sub', 'quote', 'more', 'playOn', 'wide', 'show'];
const NOTE = ['id', 'hash', 'art', 'name', 'title', 'text', 'button', 'from', 'until', 'on', 'gift', 'pieces', 'then'], PARTY = ['id', 'every', 'size', 'place', 'title', 'hash', 'say'], POKE = ['taps', 'name', 'art', 'line', 'out'];
const LEVEL = ['size', 'starter', 'maxTier', 'title', 'message', 'image'];
const MOMENTS = ['welcome', 'start', 'daily', 'back', 'place', 'found', 'mark', 'wrong', 'hint', 'undo', 'idle', 'win', 'lose'];
const TIERS = ['always', 'fave', 'good', 'rare', 'ultra', 'party', 'album'], STYLES = ['meow', 'bark', 'squawk', 'chirp', 'squeak'];

exports.checkGame = function (dir, tweak) {
  const errors = [], notes = [], bad = (m) => errors.push(m), note = (m) => notes.push(m);
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const page = read('index.html'), box = { window: {}, console };
  // the game's own scripts, in the order the page loads them
  const own = [...page.matchAll(/<script src="([^"?]+)(?:\?v=([^"]*))?"/g)].filter((m) => m[1].indexOf('engine/') !== 0);
  vm.createContext(box);
  for (const m of own) { try { vm.runInContext(read(m[1]), box, { filename: m[1] }); } catch (e) { bad(m[1] + ' does not run: ' + e.message); return { errors, notes }; } }
  const C = box.window.CONFIG || {}, CR = box.window.CRITTERS || {}, D = engineDefaults(); if (tweak) tweak(C, CR);
  const is = (x) => x && typeof x === 'object' && !Array.isArray(x), list = (x) => (Array.isArray(x) ? x : []);
  const near = (k, all) => { const d = (a, b) => { const t = [...Array(a.length + 1).keys()].map((i) => [i]); for (let j = 0; j <= b.length; j++) t[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) t[i][j] = Math.min(t[i - 1][j] + 1, t[i][j - 1] + 1, t[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return t[a.length][b.length]; }; const s = all.map((x) => [d(String(k).toLowerCase(), String(x).toLowerCase()), x]).sort((x, y) => x[0] - y[0])[0]; return s && s[0] <= 2 ? ' (did you mean "' + s[1] + '"?)' : ''; };
  const keys = (o, known, where) => { if (is(o)) for (const k in o) if (known.indexOf(k) < 0) note(where + ' has a setting the engine does not know: ' + k + near(k, known)); };

  // setting names
  (function walk(o, d, where) {
    if (!is(o) || !is(d) || OPEN.indexOf(where) >= 0) return;
    keys(o, Object.keys(d).concat(EXTRA[where] || []), where || 'config.js');
    for (const k in o) walk(o[k], d[k], where ? where + '.' + k : k);
  })(C, D, '');
  if (!C.title) bad('no title'); if (!C.seed) bad('no seed');
  if (!C.build) bad('no build number, so phones cannot tell when there is an update');

  // drawings and pictures
  const arts = Object.keys(CR.art || {}), used = {};
  const art = (id, who) => { if (!id) return; used[id] = 1; if (arts.indexOf(id) < 0) bad(who + ': no drawing called "' + id + '"' + near(id, arts)); };
  const file = (f, who) => { if (f && !/^(https?:|data:)/.test(f) && !fs.existsSync(path.join(dir, f.split('?')[0]))) bad(who + ': no file ' + f); };
  for (const id of arts) for (const anim of [false, true]) { try { const h = CR.art[id](anim); if (!/^<svg[\s\S]*<\/svg>\s*$/.test(h)) bad('drawing "' + id + '" is not a complete <svg>'); if (/undefined|NaN/.test(h)) bad('drawing "' + id + '" has a broken number in it'); } catch (e) { bad('drawing "' + id + '" stops with an error: ' + e.message); break; } }
  const cats = list(C.cats); if (!cats.length) bad('no critters in cats');
  const names = {};
  cats.forEach((c, i) => {
    const who = c.name || 'critter ' + (i + 1); if (!c.name) bad(who + ' has no name');
    keys(c, CAT, who); art(c.art, who); art(c.talkArt, who); file(c.image, who); file(c.sound, who);
    if (!c.art && !c.image && !c.color) note(who + ' has no drawing, picture or color');
    if (c.tier && TIERS.indexOf(c.tier) < 0) bad(who + ': tier "' + c.tier + '" is not one of ' + TIERS.join(', '));
    if (c.art && names[c.art]) note(who + ' uses the same drawing as ' + names[c.art]); names[c.art] = who;
  });
  list(CR.background).forEach((id) => art(id, 'background'));

  // places and scenes
  const places = list(C.places), ids = places.map((p) => p.id), scenes = Object.keys(CR.scenes || {});
  const at = (x, who) => { if (x && x.places !== undefined) list(x.places).forEach((p) => { if (ids.indexOf(p) < 0) bad(who + ': no place called "' + p + '"' + near(p, ids)); }); };
  places.forEach((p) => { if (p.levels && (!Array.isArray(p.levels) || !p.levels.length || p.levels.some((n) => !(n > 0) || n % 1))) bad('place ' + p.id + ': levels must be a list of level numbers'); if (p.rareEvery != null && !(p.rareEvery >= 1 && p.rareEvery % 1 === 0)) bad('place ' + p.id + ': rareEvery must be a whole number'); if (p.crew && p.crew !== 'found') bad('place ' + p.id + ': crew can only be "found"'); });
  places.forEach((p) => list(p.scenes).forEach((s) => { if (scenes.indexOf(s) < 0) bad('place ' + p.id + ': no scene called "' + s + '"' + near(s, scenes)); }));
  scenes.forEach((s) => { try { for (const dark of [false, true]) { const h = CR.scenes[s](dark); if (!/<svg/.test(h)) bad('scene "' + s + '" is not an <svg>'); if (/undefined|NaN/.test(h)) bad('scene "' + s + '" has a broken number'); [...h.matchAll(/href="([^"]+)"/g)].forEach((m) => file(m[1], 'scene ' + s)); } } catch (e) { bad('scene "' + s + '" stops with an error: ' + e.message); } });
  cats.forEach((c) => at(c, c.name)); at(C.gag, 'gag');

  // who talks
  const H = C.host || {}, guests = list(H.guests), lines = (o, who) => { if (is(o)) for (const k in o) { if (MOMENTS.indexOf(k.replace(/Reply$/, '')) < 0) bad(who + ': "' + k + '" is not a moment, so those lines are never heard' + near(k, MOMENTS)); if (!Array.isArray(o[k])) bad(who + ': the ' + k + ' lines are not a list'); } };
  if (H.enabled) { art(H.art, 'host'); if (!H.art) bad('the host is on but has no art'); }
  lines(H.lines, 'host'); list(H.images).forEach((f) => file(f, 'host'));
  guests.forEach((g) => { keys(g, GUEST, 'guest ' + g.name); art(g.art, 'guest ' + g.name); lines(g.lines, 'guest ' + g.name); list(g.images).forEach((f) => file(f, 'guest ' + g.name)); });
  if (is(H.duo) && H.duo.enabled && !guests.some((g) => g.name === H.duo.partner)) bad('host.duo: no guest called "' + H.duo.partner + '"' + near(H.duo.partner, guests.map((g) => g.name)));
  const G = C.gag || {}; if (G.enabled) { art(G.art, 'gag'); if (!list(G.lines).length) bad('the gag is on but has no lines'); } else if (G.art) art(G.art, 'gag');
  list(C.cameos).forEach((c) => { const who = 'cameo ' + c.name; keys(c, CAMEO, who); art(c.art, who); file(c.image, who); at(c, who); if (!c.line && !cats.some((x) => x.art === c.art && list(x.lines).length)) bad(who + ' has nothing to say (no line, and no critter with that art has lines)'); });
  const R = C.rare || {}; if (R.enabled) { if (!R.art && !R.image) bad('rare is on but has no art'); art(R.art, 'rare'); file(R.image, 'rare'); }
  list(C.milestones).forEach((m) => { const who = 'milestone ' + (m.hash || m.every); keys(m, MILE, who); art(m.art, who); if (!(m.every > 0)) bad(who + ': every must be a number above 0'); if (m.offset >= m.every) bad(who + ': offset must be smaller than every, or it never happens'); });
  if (C.finale) art(C.finale.art, 'finale');
  list(C.milestones).filter((m) => m.show).forEach((m) => { const W = m.show, who = 'show ' + (m.hash || m.every);
    if (W.roast) { const desk = list(W.roast.desk); if (desk.length !== 2) bad(who + ': the roast needs two hosts at the desk'); desk.forEach((d) => art(d.art, who)); list(W.roast.script).forEach((l) => { if (!l.name || !l.line) bad(who + ': a roast line without a name or words'); if (l.art) art(l.art, who); else if (!desk.some((d) => d.name === l.name)) bad(who + ': ' + l.name + ' is not at the desk and has no art'); }); }
    if (W.note) { file(W.note.photo, who); if (!W.note.text) bad(who + ': the letter has no text'); }
    if (W.credits) { const K = W.credits, seen = {}; file((K.last || {}).photo, who); list(K.roll).forEach((r) => { const w = cats.filter((c) => c.art === r.who || (c.party && c.party === r.who)); if (!r.role) bad(who + ': a credit without a role'); if (!w.length) bad(who + ': nobody called "' + r.who + '" for the credits'); w.forEach((c) => { seen[c.art] = (seen[c.art] || 0) + 1; }); }); cats.forEach((c) => { if (seen[c.art] !== 1) note(c.name + ' (' + c.art + ') is in the credits ' + (seen[c.art] || 0) + ' times'); }); }
  });
  // special events
  list(C.notes).forEach((n) => { const who = 'note ' + n.id; keys(n, NOTE, who); art(n.art, who); if (!n.id) bad('a note has no id, so it would show every time'); if (!n.title || !n.text) bad(who + ' needs a title and a text'); if (n.on && n.on !== 'mothersday' && !/^\d\d-\d\d$/.test(n.on)) bad(who + ': on must look like "07-09", or be "mothersday"'); ['from', 'until'].forEach((k) => { if (n[k] && !/^\d{4}-\d\d-\d\d$/.test(n[k])) bad(who + ': ' + k + ' must look like "2026-12-25"'); }); });
  if (is(H.poke)) { list(H.poke.steps).forEach((p) => { keys(p, POKE, 'host.poke'); art(p.art, 'host.poke'); if (!(p.taps > 0) || !p.line) bad('host.poke: every step needs taps and a line'); }); if (H.poke.after) art(H.poke.after.art, 'host.poke.after'); }
  list(C.parties).forEach((p) => { const who = 'party ' + p.id, n = cats.filter((c) => c.tier === 'party' && c.party === p.id).length; keys(p, PARTY, who); if (!(p.every > 0)) bad(who + ': every must be a number above 0'); if (n !== p.size) bad(who + ' has ' + n + ' critters for a ' + p.size + ' by ' + p.size + ' board'); if (p.place && ids.indexOf(p.place) < 0) bad(who + ': no place called "' + p.place + '"' + near(p.place, ids)); if (p.say) art(p.say.art, who); });
  cats.forEach((c) => { if (c.tier === 'party' && !list(C.parties).some((p) => p.id === c.party)) bad(c.name + ': no party called "' + c.party + '"'); });
  if (C.rescue) list(C.rescue.from).concat(list(C.rescue.used)).forEach((p) => { art(p.art, 'rescue'); if (!p.line) bad('rescue: ' + p.name + ' has no line'); });
  list(C.notes).forEach((n) => { if (n.then) { keys(n.then, NOTE.concat(['photo']), 'note ' + n.id + ', then'); file(n.then.photo, 'note ' + n.id); art(n.then.art, 'note ' + n.id); if (!n.then.title || !n.then.text) bad('note ' + n.id + ': the one after it needs a title and a text'); } });
  if (C.parade) { art(C.parade.lead, 'parade'); art(C.parade.last, 'parade'); list(C.parade.extra).forEach((a) => art(a, 'parade')); }
  if (C.chase && C.chase.enabled) { art(C.chase.art, 'chase'); at(C.chase, 'chase'); ['title', 'text', 'caught', 'escaped'].forEach((k) => { if (!C.chase[k]) bad('chase has no ' + k); }); }
  if (C.album && list(C.album.groups).length) { const gs = list(C.album.groups), gi = gs.map((g) => g.id).filter(Boolean); gs.forEach((g) => { if (!g.title) bad('album.groups: a section without a title'); }); if (gs.filter((g) => !g.id).length !== 1) bad('album.groups: exactly one section must have no id, for everyone else'); cats.forEach((c) => { if (c.group && gi.indexOf(c.group) < 0) bad(c.name + ': no album section called "' + c.group + '"' + near(c.group, gi)); }); }
  if (C.album && C.album.done) art(C.album.done.art, 'album.done');
  const GP = C.album && C.album.parade; if (GP) { const cued = list(GP.script).filter((l) => l.at), known = cats.map((c) => c.art).concat(list(C.parties).map((p) => p.id)); if (list(GP.desk).length !== 2) bad('album.parade: the desk needs two hosts'); list(GP.desk).forEach((d) => art(d.art, 'album.parade')); if (cued.length < 2) bad('album.parade: at least two lines need an at'); cued.forEach((l) => { if (known.indexOf(l.at) < 0) bad('album.parade: nobody to match at "' + l.at + '"' + near(l.at, known)); }); list(GP.script).forEach((l) => { if (!l.name || !l.line) bad('album.parade: a line without a name or words'); }); }
  if (C.minis && C.minis.every > 0) { const M = box.window.MINIS || {}; list(C.minis.list).forEach((m) => { const w = 'mini game ' + m.id; keys(m, ['id', 'hash', 'title', 'name', 'art', 'ask', 'button', 'replay', 'gift', 'from'], w); art(m.art, w); if (typeof M[m.id] !== 'function') bad(w + ': nothing with that name in minis.js' + near(String(m.id), Object.keys(M))); }); }
  if (C.fetch && C.fetch.every > 0) { art(C.fetch.art, 'fetch'); if (C.fetch.asker) art(C.fetch.asker, 'fetch'); }
  if (C.streak) [].concat(C.streak.art || []).forEach((a) => art(a, 'streak')); if (C.turn) art(C.turn.art, 'turn');
  if (C.takeover && C.takeover.enabled) { art(C.takeover.art, 'takeover'); list(C.takeover.who).forEach((w) => { art(w.art, 'takeover'); if (!list(w.lines).length) bad('takeover: ' + w.name + ' has no lines'); }); if (!list(C.takeover.who).length && !list(C.takeover.lines).length) bad('the takeover is on but has no lines'); }
  for (const s in C.sceneLabels || {}) if (scenes.indexOf(s) < 0) bad('sceneLabels: no scene called "' + s + '"' + near(s, scenes));
  const V = (C.audio && C.audio.voices) || {}; for (const k in V) { if (V[k].style && STYLES.indexOf(V[k].style) < 0) bad('voice ' + k + ': style "' + V[k].style + '" is not one of ' + STYLES.join(', ')); ['f', 'd', 'g'].forEach((x) => { if (!(V[k][x] > 0)) bad('voice ' + k + ': ' + x + ' must be a number above 0'); }); }

  // boards
  const levels = list(C.levels); let big = 10;
  levels.forEach((l, i) => { const who = 'level ' + (i + 1); keys(l, LEVEL, who); if (!(l.size >= 4 && l.size <= 10)) bad(who + ': size must be 4 to 10'); if (l.maxTier !== undefined && !(l.maxTier >= 1 && l.maxTier <= 4)) bad(who + ': maxTier must be 1 to 4'); file(l.image, who); });
  if (C.casting && C.casting.enabled) for (const n in C.casting.mix || {}) { const m = C.casting.mix[n], sure = cats.filter((c) => c.tier === 'always').length, sum = list(m).reduce((a, b) => a + b, 0) + sure; if (list(m).length !== 3) bad('casting.mix ' + n + ' needs three numbers'); else if (sum > +n) note('casting.mix ' + n + ': ' + sum + ' critters for ' + n + ' squares, so some never fit'); }
  const T = C.theme || {}, color = (c, who) => { if (!/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c)) bad(who + ': "' + c + '" is not a color like #ff9ab5'); };
  [[T, 'theme'], [T.dark, 'theme.dark']].forEach(([t, who]) => { if (!is(t)) return; ['background', 'ink', 'accent', 'accent2', 'card'].forEach((k) => { if (t[k] !== undefined) color(t[k], who + '.' + k); }); ['gradient', 'candy', 'palette'].forEach((k) => list(t[k]).forEach((c) => color(c, who + '.' + k))); if (t.palette) { if (t.palette.length < big) bad(who + '.palette has ' + t.palette.length + ' colors, but boards have up to ' + big + ' regions'); if (new Set(t.palette.map((c) => c.toLowerCase())).size < t.palette.length) bad(who + '.palette has the same color twice'); } });
  if (T.mode && ['light', 'dark'].indexOf(T.mode) < 0) bad('theme.mode must be "light" or "dark"'); if (T.mode === 'dark' && !T.dark) bad('theme.mode is dark but there is no theme.dark');
  file(T.icon, 'theme.icon'); file(T.fontFile, 'theme.fontFile'); if (C.about) file(C.about.photo, 'about.photo');
  [...page.matchAll(/(?:href|src)="(assets\/[^"]+)"/g)].forEach((m) => file(m[1], 'index.html'));

  // test hashes must not collide
  const seen = {}; list(C.cameos).map((c) => [c.hash || c.name, 'cameo ' + c.name]).concat(R.enabled ? [[R.hash, 'rare']] : [], C.finale ? [[C.finale.hash, 'finale']] : [], list(C.milestones).map((m) => [m.hash, 'milestone ' + m.every]), list(C.notes).map((n) => [n.hash, 'note ' + n.id])).forEach(([h, who]) => { if (!h) return; h = String(h).toLowerCase(); if (seen[h]) bad('the test hash #' + h + ' is used by both ' + seen[h] + ' and ' + who); seen[h] = who; });

  // stamps in index.html, and dashes
  own.forEach((m) => { if (m[2] !== String(C.build)) bad('index.html loads ' + m[1] + ' as ' + (m[2] || 'no version') + ', but build is ' + C.build + '. Run tools/stamp.sh'); });
  const ver = fs.existsSync(path.join(dir, 'engine/VERSION')) ? read('engine/VERSION').trim() : read('VERSION').trim();
  [...page.matchAll(/(engine\/[\w.]+)\?v=([\d.]+)/g)].forEach((m) => { if (m[2] !== ver) bad('index.html loads ' + m[1] + ' as ' + m[2] + ', but the engine is ' + ver + '. Run tools/sync.sh'); });
  own.map((m) => m[1]).concat('index.html', 'README.md').forEach((f) => { if (fs.existsSync(path.join(dir, f))) read(f).split('\n').forEach((l, i) => { if (/[\u2013\u2014]/.test(l)) bad(f + ' line ' + (i + 1) + ' has a long dash'); }); });
  arts.filter((id) => !used[id]).forEach((id) => note('drawing "' + id + '" is not used'));
  return { errors, notes };
};

if (require.main === module) {
  const dir = path.resolve(process.argv[2] || HERE), r = exports.checkGame(dir);
  r.errors.forEach((m) => console.log('ERROR  ' + m)); r.notes.forEach((m) => console.log('NOTE   ' + m));
  console.log(path.basename(dir) + ': ' + (r.errors.length ? r.errors.length + ' to fix' : 'no mistakes found') + (r.notes.length ? ', ' + r.notes.length + ' to look at' : ''));
  process.exit(r.errors.length ? 1 : 0);
}
