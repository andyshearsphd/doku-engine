/* doku-engine: the game. Reads window.CONFIG (config.js) and window.CRITTERS (critters.js). Part of the engine, do not edit per game. */
var BUILD = (window.CONFIG && window.CONFIG.build) || 'dev';
var ENGINE_VERSION = window.DOKU_ENGINE_VERSION || 'dev';
var winWho = null, loseWho = null;
(function () {
'use strict';
var FORCE = String(location.hash || '').replace('#', '').toLowerCase();
/* ================= settings with built in defaults ================= */
var DEFAULT_LEVELS = [];
[4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10].forEach(function (s, i) {
  DEFAULT_LEVELS.push({ size: s, starter: i < 4, maxTier: i < 2 ? 2 : (i < 5 ? 3 : 4), title: 'Level ' + (i + 1), message: 'Level ' + (i + 1) + ' cleared.', image: '' });
});
var DEFAULTS = {
  title: 'My Doku', subtitle: 'Made just for you', seed: 'my-doku-2026', build: 'v1',
  host: { enabled: false, name: 'Host', art: '', images: [], photoChance: 0.3, hostChance: 0.45, lines: {}, guests: [], duo: { enabled: false, partner: '', chance: 0.6, gap: 2600 } },
  theme: {
    background: '#fff1f8', ink: '#3b2f4a', accent: '#ff5fa2', accent2: '#ffd84d', card: '#ffffff',
    bubbleOpacity: 1,   /* the host's speech bubble during a puzzle: 1 is solid, 0.8 is 20% see-through. Text stays solid. */
    gradient: ['#fff1f8', '#f1ecff', '#e3f8ff'],
    candy: ['#ff7eb6', '#ffa94d', '#ffc61a', '#3ddbc0', '#58c9ff', '#a07bff'],
    palette: ['#ff9ab5', '#ffc27a', '#ffe66d', '#8ee4a4', '#6ee7f0', '#5aa0ff', '#a672ee', '#ff9de6', '#f2b88a', '#7edcc1'],
    font: 'ui-rounded, "SF Pro Rounded", -apple-system, system-ui, "Helvetica Neue", sans-serif', fontFile: '', icon: ''
  },
  /* lives (optional): the icon for a round, by who has the most critters on the board: { cat: '..', dog: '..', party: '..' }. A critter
     says what it is with kind, party is for a party level, and a tie mixes the icons. livesWeight: { bird: 2 } makes a kind that is
     rare in the cast count for more, or it would never lead. */
  icons: { life: '\uD83D\uDC1F', lives: {}, livesWeight: {}, hint: '\uD83D\uDCA1', undo: '\u21A9', mark: '\u00D7', confetti: ['\uD83D\uDC3E', '\uD83D\uDC96', '\u2728', '\uD83D\uDC1F', '\u2B50'], floaters: ['\uD83D\uDC3E', '\u2728', '\uD83D\uDC96', '\u2B50'] },
  cats: [
    { name: 'Critter One', color: '#ffb36b', image: '', sound: '', line: '' },
    { name: 'Critter Two', color: '#a9b6c4', image: '', sound: '', line: '' },
    { name: 'Critter Three', color: '#ffe3b3', image: '', sound: '', line: '' },
    { name: 'Critter Four', color: '#5a5a6e', image: '', sound: '', line: '' }
  ],
  photoShape: 'rounded',
  critterOrder: 'fixed', showVersion: false,
  /* ultra: critters with tier "ultra" join the rare ones only on every Nth board of this size or larger, counted in each place. They
     have no slot of their own. places gives a place its own size: { size: 10, every: 2, places: { oh: 9 } } */
  casting: { enabled: false, mix: {}, placeChance: 1, winChance: 0.15, ultra: { size: 10, every: 2, places: {} } },
  places: [],
  sceneLabels: {},   /* scene id: a few words, shown faintly over that background */
  gag: { enabled: false, name: '', art: '', places: [], chance: 0.35, lines: [] },
  audio: {
    voices: { 'default': { f: 600, d: .35, g: 1, bend: 1.25 } },
    sadVoices: []
  },
  cameos: [],
  rare: { enabled: false, name: 'Surprise', art: '', color: '#cf9560', image: '', chance: 0.001, hash: 'rare', line: '' },
  rules: { allowDiagonalTouch: false, lives: 3, hints: 1, autoMarks: false, unlockAll: false, doubleTapMs: 450, doubleTapGuardMs: 100 },
  about: { photo: '', caption: '', paragraphs: [] },
  text: {
    play: 'Play', continueGame: 'Continue', daily: 'Daily puzzle', levels: 'Levels', settings: 'Settings', help: 'How to play', helpShort: 'Help',
    winTitle: 'You did it!', winTitles: [], loseTitle: 'Out of lives!', loseText: '',
    next: 'Next level', retry: 'Try again', backToLevels: 'Levels', loading: 'Setting up the board...',
    allDone: 'You finished every level!', celebrate: '{name} approves.',
    howTo: ['Every row gets exactly one critter.', 'Every column gets one too.', 'So does every colored region.', 'Tap a square to put an X where a critter can\'t go. Double tap to place one there.'],
    loseTitles: {},   /* the lose popup's title by who the lives belong to: { cat, dog, party, mix }. Without one, loseTitle */
    noTouchAt: 3,   /* how many points of howTo come before noTouch */
    noTouch: 'No two critters can sit next to each other, not even diagonally.',
    tipDouble: 'Tap to mark {mark}, double tap for a critter',
    smartWrap: true,
    saveFail: 'Your progress is not being saved. This phone may be out of storage.',
    combo: ['', '', 'Nice!', 'Great!', 'Awesome!', 'Wonderful!', 'Amazing!', 'UNREAL!']
  },
  levels: DEFAULT_LEVELS,
  daily: { enabled: true, size: 7, messages: [] },
  finale: {
    every: 100, hash: 'finale', buttonLabel: 'A little something', title: 'You Won!',
    sub: '(or at least you beat {n} levels)', quote: '', more: '', playOn: 'Play on', art: '', name: ''
  },
  /* a milestone may have a show, which comes before its screen: a roast, then a letter with a photo, then the credits. Any part can be left out.
     show: { replay, roast: { title, skip, end, desk: [{name, art}, {name, art}], script: [{name, art, line, soft}] },
             note: { title, photo, text, button }, credits: { title, skip, end, roll: [{role, who, name}], last: {role, name, photo} } }
     In the script, a line with an art that is not at the desk is a guest who steps up to the microphone. soft: true means no drum
     after it. In the roll, who is a drawing id or a party's id, and name replaces the critter's own name. replay is the button on
     the album page once the show has been seen. */
  milestones: [],
  /* notes: a popup on the home screen. Each one: { id, hash, art, name, title, text, button, from, until, on }.
     With no "on" it shows once, the first time the game is opened (between the dates from and until, if set).
     then: another note that follows as soon as this one is closed, such as a letter with a photo { title, photo, text, button }.
     pieces: what falls while it is open, over and over (["\u2744\uFE0F", "\uD83C\uDF84"]). Without it, one shower of the usual confetti.
     on: "07-09" (month and day) or "mothersday" shows it once every year on that day. */
  notes: [],
  /* streak: a popup after the daily puzzle, every N days in a row. text, name and art may be lists, taken in turn together. {n} is the count. */
  /* gifts: a note or the streak can hand over presents. gift: { hints: 3, rescues: 1 }. For the streak, gifts is a list taken
     in turn. The hints go on the pile and are kept until used. */
  streak: { every: 0, gifts: [], art: '', name: '', title: '{n} days in a row!', text: '', button: 'OK', hash: 'streak' },
  /* parade: the critters march past after every N rounds in a row with three stars. lead goes first. extra: drawings of guests who
     are not on the board. last: a drawing that comes at the very end. A small crowd walks in one row. In a game with an album, only
     critters she has found march (a look with the test hash shows everyone). */
  parade: { every: 0, title: '{n} in a row!', text: 'We threw you a parade!', lead: '', extra: [], last: '', button: 'Take a bow', hash: 'parade' },
  /* rescue: a present after every N levels (0 = off). When the lives run out, a saved rescue gives one back and the round goes on.
     from: who hands it over, taken in turn [{name, art, line}]. used: what they say when it saves the day. */
  /* minis (optional): a game's own mini games. Each is a function in the game's minis.js: MINIS[id](el, kit, done) draws itself into
     el and calls done({ head, stars, line, who, facts }) at the end, or done(null) when the player leaves. They take turns: one is
     offered the first time level N, 2N, 3N... is won. The gift is given once per mini game, for two stars or better. Once offered,
     the album page has a button to play it again. list: [{ id, hash, title, name, art, ask, button, replay, gift }] */
  minis: { every: 0, again: 'Play again', done: 'Done', short: 'Two stars would earn a prize', list: [] },
  /* fetch: a throwing minigame, offered after one won level in every N levels (0 = off). The drawings are in critters.js:
     CRITTERS.fetch = { hall, toy, mouth } (SVG inside a 100x100 box). art is who does the fetching. The prize is given once per N levels. */
  fetch: { every: 0, hash: 'fetch', art: '', asker: '', name: '', title: 'Fetch!', ask: 'Fetch?', button: 'OK', goal: 5, gift: { hints: 2, rescues: 1 },
    note: 'Flick the toy to throw it.', prize: 'You got', done: 'Yay!', later: 'Later', lines: { start: [], throw: [], fetch: [], back: [], done: [], short: [] } },
  rescue: { every: 0, icon: '\uD83D\uDEDF', label: 'Rescue', title: 'You got a rescue!', button: 'Thanks', from: [], used: [], hash: 'rescue' },
  /* parties: every N levels, a level with its own cast and nobody else: critters with tier "party" and this party's id.
     { id, every, size, place, title, hash, say: {name, art, line} } */
  parties: [],
  /* album: a page of everyone, filled in as the player finds them. first and last: note popups (see notes) for the last one found */
  /* groups (optional): sections of the page, in order, [{ id, title }]. A critter with group: 'x' goes under id 'x', the rest under the
     section without an id. Everyone is in alphabetical order inside a section. */
  album: { enabled: false, button: 'Album', title: 'Family album', text: '{n} of {all} found', unknown: '???', groups: [], foot: '' /* a line under the last picture */, done: null,
    /* parade (optional): everyone in the game marches past while two hosts call it from a desk. { title, hash, replay, skip, end,
       desk: [{name, art}, {name, art}], script: [{name, line, at}] }. at is the drawing id of a critter, or a party's id: that line
       is said as they go by. The first at leads the march and the last one closes it, stopping in the middle. */
    parade: null },
  /* chase: rarely, after a win, somebody gets loose. Tap them often enough before they are gone for good.
     catches out of tries. up: how long
     they show, in milliseconds, at first and at the end. fake: how often they sit still, wait for the tap, and bolt. gift: what a catch is worth. taunts are said between hops. */
  chase: { enabled: false, name: '', art: '', places: [], chance: 0.1, catches: 6, tries: 11, up: [740, 400], fake: 0.4, size: 88, hash: 'chase', title: '', text: '', button: 'Go!', skip: 'Not now', taunts: [],
    caughtTitle: 'Got them!', caught: '', escapedTitle: 'Gone!', escaped: '', gift: null },
  /* takeover: very rarely someone barges across the screen in the middle of a round, shouts a line and leaves.
     who: [{ name, art, lines }] for more than one of them, picked at random */
  takeover: { enabled: false, name: '', art: '', chance: 0.04, hash: 'takeover', lines: [], who: [] },
  /* turn: the screen that covers the game while a phone is held sideways. No art means the host. */
  turn: { art: '', title: 'Turn me back!', text: 'This game only plays standing up.' }
};
function merge(base, over) {
  if (over === undefined || over === null) return base;
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return over;
  var out = {}, k;
  for (k in base) out[k] = merge(base[k], over[k]);
  for (k in over) if (!(k in base)) out[k] = over[k];
  return out;
}
var C = merge(DEFAULTS, window.CONFIG || {});
if (!C.cats || !C.cats.length) C.cats = DEFAULTS.cats;
var ALLOW_DIAG = !!C.rules.allowDiagonalTouch;
var SKEY = 'cat-puzzle-' + Engine.hashString(C.seed + '|' + C.title).toString(36);
var HOST_ART = (C.host && C.host.art) || '';
var CR = window.CRITTERS || {};
/* art(id, anim): a drawn critter from critters.js, or the plain fallback face */
function art(id, anim) {
  var f = CR.art && id && CR.art[id];
  try { if (f) return f(!!anim); } catch (e) { console.error(e); }
  return svgCat('#ffb36b');
}
function hasArt(id) { return !!(CR.art && id && CR.art[id]); }
function emph(s) { return esc(s).replace(/\*([^*]+)\*/g, '<b class="emph">$1</b>'); }

/* cameos: a small chance after a round that another critter takes the speech bubble */
function eggRoll() {
  var list = (C.cameos || []).filter(inPlace), k = -1, i;
  if (!list.length) return null;
  if (FORCE) for (i = 0; i < list.length; i++) {
    if (String(list[i].hash || list[i].name).toLowerCase() === FORCE) { k = i; FORCE = ''; break; }
  }
  if (k < 0) {
    var r = Math.random(), acc = 0;
    for (i = 0; i < list.length; i++) { acc += (list[i].chance == null ? .01 : list[i].chance); if (r < acc) { k = i; break; } }
  }
  if (k < 0) return null;
  var e = list[k], own = e.line ? null : C.cats.filter(function (c) { return c.art === e.art; })[0];
  var t = e.line || (own && own.lines && own.lines.length ? nextLine(own) : '');
  if (!t) return null;
  return { name: e.name, t: t, voice: e.art, isRue: false, face: function () { return e.image ? '<img src="' + esc(e.image) + '" alt="" draggable="false">' : art(e.art, false); } };
}

/* the rare critter speaks on the end screens of a level where it showed up on the board (rare.winLines, rare.loseLines) */
function rareSpeaker(kind) {
  var lines = RARE && RARE.enabled && RARE[kind + 'Lines'];
  if (!lines || !lines.length || !G || !(G.ollie >= 0)) return null;
  var t = lines[Math.floor(Math.random() * lines.length)];
  return { name: RARE.name, t: t, isRue: false, face: function () { return RARE.image ? '<img src="' + esc(RARE.image) + '" alt="" draggable="false">' : art(RARE.art, false); } };
}

/* ================= small helpers ================= */
function $(s) { return document.querySelector(s); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
/* smart wrap: keep short words (I, a, to, of, in ...) with the word after them, never leave one word alone on the last
   line, and when a text has several sentences keep each sentence whole so lines break between sentences when they can */
function glueLine(line) {
  var w = line.split(' ');
  if (w.length < 2) return line;
  var out = w[0];
  for (var i = 1; i < w.length; i++) {
    var prev = w[i - 1], bare = prev.replace(/[^A-Za-z\u00C0-\u024F']/g, '');
    var short = bare.length > 0 && bare.length <= 2 && !/[.!?,;:]$/.test(prev) && !/^[B-HJ-Z]$/.test(bare);
    var lastTwo = i === w.length - 1 && w.length > 2;
    out += (short || lastTwo ? '\u00A0' : ' ') + w[i];
  }
  return out;
}
function glue(s) {
  s = String(s == null ? '' : s);
  if (C.text.smartWrap === false) return s;
  return s.split('\n').map(glueLine).join('\n');
}
/* sw(s, f): the wrapped text as HTML. f escapes a piece (esc by default, emph for bold words) */
function swrap(s, f) {
  f = f || esc; s = String(s == null ? '' : s);
  if (C.text.smartWrap === false) return f(s).replace(/\n/g, '<br>');
  return s.split('\n').map(function (line) {
    var sents = line.replace(/([.!?\u2026]["')\u201D]?) +(?=[^a-z\s])/g, '$1\u0001').split('\u0001');
    if (sents.length < 2) return f(glueLine(line));
    return sents.map(function (t) { return '<span class="sn">' + f(glueLine(t)) + '</span>'; }).join(' ');
  }).join('<br>');
}
window.DokuText = { glue: glue, sw: swrap };
function pad2(n) { return ('0' + n).slice(-2); }
function dateKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function dayNumber(key) { var p = key.split('-').map(Number); return Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000); }
function candy(i) { var c = C.theme.candy; return c[i % c.length]; }

/* theme. A game that sets theme.dark (any theme keys, plus floaters) gets a Dark mode switch in Settings.
   theme.mode is the starting choice, 'light' or 'dark'; the player's own choice is saved in S.mode. */
var LIGHT_THEME = C.theme, HAS_DARK = !!C.theme.dark, darkOn = false;
(function themeOnce() {
  var t = C.theme, fam = t.font;
  if (t.fontFile) {
    var st = document.createElement('style');
    st.textContent = '@font-face{font-family:"CatPuzzleCustom";src:url("' + t.fontFile + '");}';
    document.head.appendChild(st);
    fam = '"CatPuzzleCustom", ' + fam;
  }
  document.documentElement.style.setProperty('--font', fam);
  document.title = C.title;
  var ttl = document.querySelector('meta[name=apple-mobile-web-app-title]'); if (ttl) ttl.setAttribute('content', C.title);
  if (t.icon) { var lk = document.createElement('link'); lk.rel = 'apple-touch-icon'; lk.href = t.icon; document.head.appendChild(lk); }
})();
var PALETTE_LIGHT = C.theme.palette, PALETTE_DARK = (C.theme.dark || {}).palette;
function applyTheme(dark) {
  darkOn = HAS_DARK && !!dark;
  C.theme = darkOn ? merge(LIGHT_THEME, LIGHT_THEME.dark) : LIGHT_THEME;
  document.documentElement.classList.toggle('dark', darkOn);
  var t = C.theme, r = document.documentElement.style;
  r.setProperty('--bg', t.background); r.setProperty('--ink', t.ink); r.setProperty('--accent', t.accent);
  r.setProperty('--accent2', t.accent2); r.setProperty('--card', t.card);
  r.setProperty('--bubble-a', Math.round(Math.max(0, Math.min(1, num(t.bubbleOpacity, 1))) * 100) + '%');
  document.documentElement.classList.toggle('seethru', num(t.bubbleOpacity, 1) < 1);   /* a solid bubble keeps its plain tail */
  if (t.gradient && t.gradient.length >= 2) {
    var g = t.gradient, grad = 'linear-gradient(160deg, ' + g[0] + ' 0%, ' + g[Math.floor(g.length / 2)] + ' 50%, ' + g[g.length - 1] + ' 100%) ' + g[0];   /* the plain color matters too: phones tint the strip behind the clock with it */
    document.documentElement.style.background = grad; document.body.style.background = grad;
  }
  /* the strip behind the phone's clock. index.html already picked it (tools/bar.js); a change needs a new tag, not a new value */
  var bar = t.gradient ? t.gradient[0] : t.background, meta = document.querySelector('meta[name=theme-color]');
  r.setProperty('--bar', bar);
  if (!meta || meta.getAttribute('content') !== bar) {
    if (meta) meta.remove();
    meta = document.createElement('meta'); meta.name = 'theme-color'; meta.content = bar; document.head.appendChild(meta);
  }
  makeBg();
}

/* floating background decorations */
function makeBg() {
  var fl = (darkOn && C.theme.floaters) || C.icons.floaters, set = fl && fl.length ? fl : ['✨'], h = '';
  var ids = (CR.background && CR.background.length) ? CR.background : Object.keys(CR.art || {});
  var faces = ids.length ? ids.map(function (id) { return function (a) { return art(id, a); }; }) : [function () { return svgCat('#ffb36b'); }];
  for (var i = 0; i < 32; i++) {
    var x = Math.round((i * 37 + 8) % 96), y = Math.round((i * 53 + 5) % 92), dur = (7 + (i * 3) % 7) + 's', dl = '-' + (i % 6) + 's';
    if (i % 5 === 1 || i % 5 === 3) {
      var sz = 34 + (i * 5) % 20;
      h += '<span class="bgc" style="left:' + x + '%;top:' + y + '%;width:' + sz + 'px;height:' + sz + 'px;animation-duration:' + dur + ';animation-delay:' + dl + '">' + faces[(i * 7) % faces.length](false) + '</span>';
    } else {
      h += '<span style="left:' + x + '%;top:' + y + '%;font-size:' + (18 + (i * 7) % 18) + 'px;animation-duration:' + dur + ';animation-delay:' + dl + '">' + esc(set[i % set.length]) + '</span>';
    }
  }
  $('#bg').innerHTML = h;
}

/* ================= saved progress ================= */
var SBACK = SKEY + '-bak', SBAD = SKEY + '-bad';
function num(x, d) { return typeof x === 'number' && isFinite(x) ? x : d; }
function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
/* the round records: keep every entry that makes sense, fix or drop the rest */
function cleanRounds(o, keyOk) {
  var out = {}, k;
  if (isObj(o)) for (k in o) if (keyOk.test(k) && isObj(o[k])) out[k] = { t: Math.max(0, num(o[k].t, 0)), stars: Math.min(3, Math.max(1, Math.round(num(o[k].stars, 1)))) };
  return out;
}
/* turn whatever was stored into a complete save, so a missing or odd piece can never break a screen */
function cleanSave(o) {
  var c = o.cur, day = /^\d{4}-\d\d-\d\d$/, out = Object.assign({}, o, {
    done: cleanRounds(o.done, /^\d+$/), daily: cleanRounds(o.daily, day),
    sound: typeof o.sound === 'boolean' ? o.sound : true, auto: typeof o.auto === 'boolean' ? o.auto : !!C.rules.autoMarks, patterns: o.patterns === true
  });
  /* two rounds can be in progress at once: cur is the level, curDay is the daily. Up to 1.13.2 one slot (cur) held either. */
  var isDay = function (x) { return isObj(x) && Array.isArray(x.cells) && x.kind === 'daily' && day.test(x.date); };
  out.curDay = isDay(o.curDay) ? o.curDay : isDay(c) ? c : null;
  out.cur = isObj(c) && Array.isArray(c.cells) && c.kind === 'level' && num(c.idx, -1) >= 0 ? c : null;
  if (o.mode !== 'light' && o.mode !== 'dark') delete out.mode;
  if (!isObj(o.said)) delete out.said;
  if (!isObj(o.seen)) delete out.seen; if (!isObj(o.met)) delete out.met; if (!isObj(o.opened)) delete out.opened; if (!isObj(o.minis)) delete out.minis; if (!isObj(o.visits)) delete out.visits; if (typeof o.miniDue !== 'string') delete out.miniDue;
  out.hot = Math.max(0, Math.round(num(o.hot, 0))); 
  /* pile: every hint she has. Before 1.27.0 there were a bank, gifts and one free hint a round: they all go in the pile, once. */
  out.pile = Math.max(0, Math.round(typeof o.pile === 'number' ? num(o.pile, 0) : num(o.bank, 0) + num(o.gift, 0) + (isObj(o.cur) || Object.keys(out.done).length ? baseHints() : 0)));
  delete out.bank; delete out.gift; out.rescues = Math.max(0, Math.round(num(o.rescues, 0)));
  return out;
}
function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function storePut(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function readSave(k) {
  try { var o = JSON.parse(storeGet(k)); return isObj(o) ? cleanSave(o) : null; } catch (e) { return null; }
}
/* puzzles used to be stored too. They are quick to make now, so clear them out: every game on the same site shares one small space. */
function dropPuzzles(anyGame) {
  try {
    var pre = SKEY + '-p-', k = Object.keys(localStorage);
    for (var i = 0; i < k.length; i++) if (k[i].indexOf(pre) === 0 || (anyGame && /^cat-puzzle-[a-z0-9]+-p-/.test(k[i]))) localStorage.removeItem(k[i]);
  } catch (e) { }
}
dropPuzzles(false);
/* the main save, or the backup if the main one is missing or damaged. A damaged save is set aside (never thrown away). */
var S = readSave(SKEY);
if (!S) {
  var rawBad = storeGet(SKEY); if (rawBad) storePut(SBAD, rawBad);
  S = readSave(SBACK) || cleanSave({});
}
applyTheme(S.mode ? S.mode === 'dark' : LIGHT_THEME.mode === 'dark');
var openedDark = darkOn;   /* the look the page opened with */
var openedFull = fullVisits();
var saveWarned = false;   /* the player is told once per round when saving does not work */
/* asOne(f): everything f saves is written once, right after it, so a move is one write to storage and not three */
var saveHeld = 0, saveDue = false;
function asOne(f) {
  return function () {
    saveHeld++;
    try { return f.apply(this, arguments); } finally { if (!--saveHeld && saveDue) persist(); }
  };
}
function persist() {
  if (saveHeld) { saveDue = true; return true; }
  saveDue = false;
  var v = JSON.stringify(S);
  if (storePut(SKEY, v)) return true;
  dropPuzzles(true);
  if (storePut(SKEY, v)) return true;
  try { localStorage.removeItem(SBAD); localStorage.removeItem(SBACK); } catch (e) { }   /* last resort: the live save matters most */
  if (storePut(SKEY, v)) return true;
  if (!saveWarned) { saveWarned = true; toast(C.text.saveFail); }
  return false;
}
/* a second copy, made when the game opens and after every round */
function backup() { storePut(SBACK, JSON.stringify(S)); }
backup();
/* a short message at the top of the screen */
var toastT = 0;
function toast(msg) {
  if (!msg) return;
  var el = $('#toast');
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('on'); }, 6000);
}

/* ================= cat pictures ================= */
function svgCat(color) {
  var ink = '#3b2f4a', st = 'stroke="' + ink + '" stroke-width="3.2" stroke-linejoin="round"';
  return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    '<polygon points="12,48 16,8 44,28" fill="' + color + '" ' + st + '/><polygon points="88,48 84,8 56,28" fill="' + color + '" ' + st + '/>' +
    '<polygon points="20,38 22,19 35,29" fill="#ffb3c8"/><polygon points="80,38 78,19 65,29" fill="#ffb3c8"/>' +
    '<ellipse cx="50" cy="57" rx="40" ry="34" fill="' + color + '" ' + st + '/>' +
    '<ellipse cx="34" cy="55" rx="8" ry="10" fill="#2a2438"/><ellipse cx="66" cy="55" rx="8" ry="10" fill="#2a2438"/>' +
    '<circle cx="31.5" cy="51" r="3.2" fill="#fff"/><circle cx="63.5" cy="51" r="3.2" fill="#fff"/><circle cx="36.5" cy="59.5" r="1.5" fill="#fff"/><circle cx="68.5" cy="59.5" r="1.5" fill="#fff"/>' +
    '<ellipse cx="20" cy="67" rx="6.5" ry="4.2" fill="#ff8fb0" opacity=".6"/><ellipse cx="80" cy="67" rx="6.5" ry="4.2" fill="#ff8fb0" opacity=".6"/>' +
    '<polygon points="46.5,65 53.5,65 50,69" fill="#ff7d9d" stroke="' + ink + '" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M50 69 Q46.5 75 41.5 72 M50 69 Q53.5 75 58.5 72" fill="none" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M22 72 L8 70 M23 77 L9 81 M78 72 L92 70 M77 77 L91 81" stroke="' + ink + '" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>';
}
function catHtml(cat) {
  if (cat.art && hasArt(cat.art)) return art(cat.art, false);
  if (cat.image) return '<img class="' + esc(C.photoShape === 'rounded' ? 'rounded' : 'circle') + '" src="' + esc(cat.image) + '" alt="" draggable="false">';
  return svgCat(cat.color || '#ffb36b');
}
var RARE = C.rare || {};
var OLLIE = { name: RARE.name, art: RARE.art, color: RARE.color || '#cf9560', image: RARE.image || '', sound: '', line: '' };
function catForRegion(g) {
  if (G && G.ollie === g) return OLLIE;
  var k = (G && G.crit) ? G.crit[g % G.crit.length] : g;
  return C.cats[k % C.cats.length];
}
/* critterOrder 'shuffle': each level or daily puzzle deals its critters from the whole list, the same way every time */
function critterDeal(kind, id) {
  var r = Engine.rng(Engine.hashString(C.seed + '|crit|' + kind + '|' + id)), a = [], i, j, t;
  for (i = 0; i < C.cats.length; i++) a.push(i);
  for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
C.cats.forEach(function (c) { if (c.image) { var im = new Image(); im.src = c.image; } });

/* ================= places, casting and critter lines ================= */
/* places (optional): levels take them in turn, each with its own background scenes from CRITTERS.scenes */
/* a place with levels: [123, 234] is only seen on those levels and is not part of the rotation. With crew: 'found', anyone
   already in the album can be on its boards, wherever they are from. hash opens the first of its levels for a look. */
var SPOTS = (C.places || []).filter(function (p) { return p.levels; }), PLACES = (C.places || []).filter(function (p) { return !p.levels; });
function spotFor(kind, id) { return kind === 'level' ? SPOTS.filter(function (p) { return p.levels.indexOf(id + 1) >= 0; })[0] : null; }
function roundNo(kind, id) { return kind === 'level' ? id : dayNumber(id); }
/* the party on this level, if any */
function partyFor(kind, id) { return kind === 'level' ? C.parties.filter(function (p) { return p.every > 0 && (id + 1) % p.every === 0; })[0] : null; }
function placeFor(kind, id) { var y = partyFor(kind, id), at = y && PLACES.filter(function (p) { return p.id === y.place; })[0]; if (at || (at = spotFor(kind, id))) return at; return PLACES.length ? PLACES[roundNo(kind, id) % PLACES.length] : null; }
function inPlace(x) { return !x.places || !G || !G.place || x.places.indexOf(G.place) >= 0; }
function seededShuffle(a, sig) {
  var r = Engine.rng(Engine.hashString(C.seed + '|' + sig)), i, j, t;
  for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
/* casting (optional): who is on an n by n board. Critters with tier 'always' are on every board. Critters with tier 'album' are only
   on the album page: never on a board or in a parade, always counted as found, and silent. With visit: { label, size, chance } the player
   gets a switch for them in Settings, off at first (with visit.full, a name, there is a third choice: the page opens again, and the game's
   own files may look for visits[drawing] === 2 in the save and change CONFIG before the engine reads it): when on, they come along on some boards of their own places (size or larger; chance
   0.2 is one board in five) in the spot of a good one, and are like any other critter there, in the album and in parades. The rest of
   casting.mix[n] = [fave, good, rare] is dealt from the critters of the round's place, taking turns, so the
   same level always has the same cast and everyone comes up. */
var TIERS = ['fave', 'good', 'rare'];
function mixFor(n) { var m = C.casting.mix || {}; while (n > 0 && !m[n]) n--; return m[n] || [0, 0, 0]; }
function castDeal(kind, id, n) {
  var place = placeFor(kind, id), pid = place ? place.id : '', out = [], here = [], i, j, y = partyFor(kind, id);
  if (y) { C.cats.forEach(function (c, k) { if (c.tier === 'party' && c.party === y.id) out.push(k); }); return seededShuffle(out, 'seat|' + kind + '|' + id); }
  if (place && place.crew === 'found') {   /* the regulars, then whoever she has met, then (only if that is too few) anyone */
    var mix = function (a) { for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }, met = S.met || {}, all = C.cats.map(function (c, k) { return k; });
    all.filter(function (k) { return C.cats[k].tier === 'always'; }).concat(mix(all.filter(function (k) { return met[catKey(C.cats[k])] && C.cats[k].tier !== 'album'; })), mix(all.filter(function (k) { return C.cats[k].tier !== 'party' && C.cats[k].tier !== 'album'; })))
      .forEach(function (k) { if (out.length < n && out.indexOf(k) < 0) out.push(k); });
    return mix(out);
  }
  /* is this one of the boards where the extra rare ones may turn up, and how many boards of the same sort came before it */
  var U = C.casting.ultra, big = (U.places || {})[pid] || U.size, turn = 0, open, sort = { true: 0, false: 0 }, step = Math.max(1, PLACES.length), ultras = C.cats.some(function (c) { return c.tier === 'ultra'; });
  /* how many of each tier a board gets. A place with rareEvery: 4 fills its rare slot on one board in four, the first one included,
     and gives it to a good one on the others. A place with wild: 'foster' keeps one spot on every board for anyone of that group who
     lives there, whatever the tier. The spot comes from the favorites (or, with none on that size, the good ones) */
  var every = (place && place.rareEvery) || 1, slots = 0, sum = [0, 0, 0], wild = place && place.wild, dealt = 0;
  function wants(size, nth) { var m = mixFor(size).slice(); if (m[2] && (nth == null ? slots++ : nth) % every) { m[1] += m[2]; m[2] = 0; } if (wild) { if (m[0]) m[0]--; else if (m[1]) m[1]--; } return m; }
  function deal(size) { var yes = size >= big && ++turn % U.every === 0; return ultras && yes; }
  if (kind === 'level') { for (j = id % step; j < id; j += step) { var sz = levelCfg(j).size, m = wants(sz); sort[deal(sz)] += m[2] || 0; for (i = 0; i < 3; i++) sum[i] += m[i] || 0; dealt++; } open = deal(n); var mine = wants(n); }
  else { var nth = Math.floor(dayNumber(id) / step); open = ultras && n >= big && nth % U.every === U.every - 1; sort[open] = open ? Math.floor(nth / U.every) : nth - Math.floor(nth / U.every); mine = wants(n, nth); }
  C.cats.forEach(function (c, k) { if (c.tier !== 'party' && c.tier !== 'album' && (c.tier !== 'ultra' || open)) if (!pid || !c.places || c.places.indexOf(pid) >= 0) here.push(k); });
  here.forEach(function (k) { if (C.cats[k].tier === 'always' && out.length < n) out.push(k); });
  TIERS.forEach(function (tier, t) {
    var deck = seededShuffle(here.filter(function (k) { var x = C.cats[k].tier; return x === tier || (x === 'ultra' && tier === 'rare'); }), 'deck|' + pid + '|' + tier);
    if (!deck.length) return;
    var want = mine[t] || 0, before;
    if (tier === 'rare' && ultras) before = kind === 'level' ? sort[open] : sort[open] * want;
    else before = kind === 'level' ? sum[t] : Math.floor(nth / (tier === 'rare' ? every : 1)) * want;
    for (i = 0; i < want && i < deck.length && out.length < n; i++) out.push(deck[(before + i) % deck.length]);
  });
  if (wild) {   /* they take turns too: everyone once, in a new order each time around */
    var pool = [], turnNo = kind === 'level' ? dealt : nth;
    C.cats.forEach(function (c, k) { if (c.group === wild && c.tier !== 'party' && c.tier !== 'always' && c.tier !== 'album' && (!c.places || c.places.indexOf(pid) >= 0)) pool.push(k); });
    if (pool.length) {
      var round = seededShuffle(pool, 'wild|' + pid + '|' + Math.floor(turnNo / pool.length));
      for (i = 0; i < round.length; i++) { j = round[(turnNo + i) % round.length]; if (out.length < n && out.indexOf(j) < 0) { out.push(j); break; } }
    }
  }
  /* a visitor who is switched on takes the spot of the last good one, or of a favorite. Nobody else's turn changes. */
  C.cats.forEach(function (c, k) {
    if (c.tier !== 'album' || albumOnly(c) || n < (c.visit.size || 6) || (pid && c.places && c.places.indexOf(pid) < 0)) return;
    if (Engine.hashString('visit|' + catKey(c) + '|' + kind + '|' + id) % 1000 >= num(c.visit.chance, .2) * 1000) return;
    for (var t = 0; t < 2; t++) for (var q = out.length - 1; q >= 0; q--) if (C.cats[out[q]].tier === ['good', 'fave'][t]) { out[q] = k; return; }
  });
  seededShuffle(here.slice(), 'fill|' + kind + '|' + id).forEach(function (k) { if (out.length < n && out.indexOf(k) < 0) out.push(k); });
  return seededShuffle(out, 'seat|' + kind + '|' + id);
}
/* a critter's own lines take turns: every line is heard once before any comes back */
function nextLine(c) {
  var key = c.linesKey || c.art || c.name, n = c.lines.length;   /* linesKey: critters who share one list of lines */
  S.said = S.said || {};
  var at = S.said[key] || 0; S.said[key] = at + 1; persist();
  var order = []; for (var i = 0; i < n; i++) order.push(i);
  return c.lines[seededShuffle(order, 'line|' + key + '|' + Math.floor(at / n))[at % n]];
}
function critterSpeaker(c) {
  /* talkArt: a second drawing used while this critter is talking */
  return { name: c.name, t: nextLine(c), voice: c.art, isRue: !!(C.host && c.name === C.host.name), face: function () { return c.talkArt && hasArt(c.talkArt) ? art(c.talkArt, true) : catHtml(c); } };
}
/* the critter just placed says one of its lines in the game (casting.placeChance, 1 = always).
   casting.everyoneSpeaks: "always" critters with lines always say one when placed. A guest that stays quiet (placeChance)
   leaves the words to the hosts and is owed a turn: a miss, maybe a mark, or else the win screen. */
function catKey(c) { return c.art || c.name; }
/* only in the album right now: tier 'album', and the switch in Settings (visit) is off */
/* who is on their third choice (visit.full), which the game's own files read while the page opens */
function fullVisits() { return Object.keys(S.visits || {}).filter(function (k) { return S.visits[k] === 2; }).sort().join(); }
function albumOnly(c) { return c.tier === 'album' && !(c.visit && (S.visits || {})[catKey(c)]); }
function catByKey(k) { return C.cats.filter(function (c) { return catKey(c) === k; })[0]; }
function sayCritter(c, mood) {
  if (G.owed) delete G.owed[catKey(c)];
  clearTimeout(banterT); showSay(critterSpeaker(c), 'place', mood || 'ok');
  G.hold = Date.now() + 4000; /* small talk waits so the line can be read */
  return true;
}
function placeSay(i, starter) {
  if (!hostOn) return false;
  var n = G.puz.n, c = catForRegion(G.puz.reg[Math.floor(i / n)][i % n]), all = C.casting.enabled && C.casting.everyoneSpeaks;
  if (!c.lines || !c.lines.length) return false;
  if (all && (c.tier === 'always' || starter)) return !(starter && c.tier === 'always') && sayCritter(c);
  var quiet = c.tier !== 'party' && Math.random() > (C.casting.placeChance == null ? 1 : C.casting.placeChance);
  if (!all) return !quiet && sayCritter(c);
  var last = Array.prototype.filter.call(G.cells, function (v) { return v === 2; }).length === n;   /* the win popup is about to cover the bubble */
  if (!quiet && !last) return sayCritter(c);
  (G.owed = G.owed || {})[catKey(c)] = 1;
  if (!last) say('place', 'ok', undefined, false, c.name);
  return true;
}
/* a mark may hand an owed guest the bubble, but only once it is clear the tap was not the first half of a double tap */
function owedOnMark(i) {
  var game = G;
  if (!game.owed || Math.random() >= .5) return;
  setTimeout(function () {
    if (G === game && current === 'game' && !G.over && G.cells[i] === 1 && Date.now() >= (G.hold || 0) && owedSay('ok')) saveCur();
  }, (C.rules.doubleTapMs || 450) + 80);
}
/* a guest still owed a turn takes it now */
function owedSay(mood) {
  var c = hostOn && G && G.owed ? Object.keys(G.owed).map(catByKey).filter(Boolean)[0] : null;
  return !!c && sayCritter(c, mood);
}
/* a critter that was on the board from the start says hi once the host has had a word */
function starterSay(i) {
  var game = G;
  meet(catForRegion(G.puz.reg[Math.floor(i / G.puz.n)][i % G.puz.n]));
  /* a guest who was already on the board is owed a turn until it has spoken */
  if (C.casting.enabled && C.casting.everyoneSpeaks) { var c = catForRegion(G.puz.reg[Math.floor(i / G.puz.n)][i % G.puz.n]); if (c.tier !== 'always' && c.lines && c.lines.length) (G.owed = G.owed || {})[catKey(c)] = 1; }
  setTimeout(function () { if (G === game && current === 'game' && !G.over && !G.hold) placeSay(i, true); }, 2600);
}
/* everyoneSpeaks: a critter who never got a word in during the round has the win screen. Rare ones come first, then good ones;
   if there is neither, the hosts have it. */
function silentWin() {
  var left = Object.keys(G.owed || {}).map(catByKey).filter(Boolean), pick = [];
  ['party', 'ultra', 'rare', 'album', 'good'].forEach(function (tier) { if (!pick.length) pick = left.filter(function (c) { return c.tier === tier; }); });
  if (!pick.length) return null;
  var c = pick[Math.floor(Math.random() * pick.length)], w = c.winLines || [], sp = critterSpeaker(c), k = Math.floor(Math.random() * (w.length + 1));
  if (w[k]) sp.t = w[k];
  return sp;
}
/* the end of a round: now and then someone from this board takes the bubble. winLines are only heard here. */
function castWin() {
  if (!C.casting.enabled || Math.random() > (C.casting.winChance == null ? .15 : C.casting.winChance)) return null;
  var on = [], winners = [];
  for (var g = 0; g < G.puz.n; g++) {
    var c = catForRegion(g);
    if (c.winLines && c.winLines.length) winners.push(c); else if (c.lines && c.lines.length) on.push(c);
  }
  var pool = winners.length ? winners : on;
  if (!pool.length) return null;
  var w = pool[Math.floor(Math.random() * pool.length)], sp = winners.length ? null : critterSpeaker(w);
  return sp || { name: w.name, t: w.winLines[Math.floor(Math.random() * w.winLines.length)], voice: w.art, isRue: false, face: function () { return catHtml(w); } };
}
/* gag (optional): a troublemaker pops up after a wrong guess, says a line and bolts */
var gagT = 0;
function gagSay() {
  var Q = C.gag;
  if (!hostOn || !Q || !Q.enabled || !Q.lines || !Q.lines.length || !inPlace(Q)) return false;
  if (FORCE !== String(Q.name).toLowerCase() && Math.random() > (Q.chance == null ? .35 : Q.chance)) return false;
  clearTimeout(banterT); clearTimeout(gagT);
  var game = G, sp = { name: Q.name, t: nextLine(Q), voice: Q.art, isRue: false, face: function () { return art(Q.art, true); } };
  showSay(sp, 'wrong', 'bad'); meow(sp.voice);
  gagT = setTimeout(function () {
    if (G !== game || current !== 'game') return;
    bump($('#hostAv'), 'bolt');
    gagT = setTimeout(function () { if (G === game && current === 'game' && !G.over && $('#hostAv').classList.contains('bolt')) say('wrong', 'bad'); }, 900);
  }, 1600);
  return true;
}
/* the background scene of the round, behind the top of the game screen */
function paintScene(kind, id) {
  var el = $('#scene'), place = placeFor(kind, id), list = place && place.scenes, h = '';
  if (list && list.length && CR.scenes) {
    var sid = list[Math.floor(roundNo(kind, id) / PLACES.length) % list.length], f = CR.scenes[sid], lab = C.sceneLabels[sid];
    try { if (f) h = f(darkOn); } catch (e) { console.error(e); }
    if (h && lab) h += '<div class="scenelabel">' + esc(lab) + '</div>';
  }
  el.innerHTML = h;
  $('#game').classList.toggle('scened', !!h);
}
function fitScene() {
  var f = $('.frame');
  if (f && $('#game').classList.contains('scened')) $('#scene').style.height = Math.max(0, f.getBoundingClientRect().top - $('#game').getBoundingClientRect().top) + 'px';
}
window.addEventListener('resize', fitScene);

/* ================= sound ================= */
var ac = null, fileCache = {};
/* iPhone: the default audio session is silenced by the ringer switch. "playback" lets the sounds play with the
   ringer off (iOS 17 and later). It also pauses other playback such as music, so with Sound off the page goes back to "ambient". */
function audioSessionType() {
  try { var as = navigator.audioSession, want = S.sound ? 'playback' : 'ambient'; if (as && as.type !== want) as.type = want; } catch (e) { }
}
var SND = { made: 0, resumes: 0, played: 0, err: '' };
function actx() {
  audioSessionType();
  try {
    if (ac && ac.state === 'closed') { ac = null; audioReady = false; }
    if (!ac) { var A = window.AudioContext || window.webkitAudioContext; if (A) { ac = new A(); SND.made++; } }
    /* iOS also uses "interrupted" (after app switches and the like), so anything but "running" gets a resume */
    if (ac && ac.state !== 'running') { SND.resumes++; var rp = ac.resume(); if (rp && rp.catch) rp.catch(function (e) { SND.err = String(e); }); }
  } catch (e) { SND.err = String(e); }
  return ac;
}
/* iOS unlock: inside a real touch, start the context and play one silent buffer. Repeats until a touch finds the context
   running, and starts over if it stops (another app, a call, the background). */
var audioReady = false;
function unlockAudio() {
  if (!S.sound || (audioReady && ac && ac.state === 'running')) return;
  var a = actx(); if (!a) return;
  audioReady = a.state === 'running';
  try { var b = a.createBuffer(1, 1, 22050), s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.start(0); } catch (e) { SND.err = String(e); }
}
/* no sound work while the app is in the background. The next touch starts it again, the same way as the first one did. */
function sleepAudio() { audioReady = false; try { if (ac && ac.state === 'running') { var p = ac.suspend(); if (p && p.catch) p.catch(function () { }); } } catch (e) { SND.err = String(e); } }
['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlockAudio, true); });
if (String(location.hash || '').toLowerCase() === '#sounddebug') {
  var dbg = document.createElement('div');
  dbg.style.cssText = 'position:fixed;left:6px;right:6px;bottom:6px;z-index:99999;background:rgba(0,0,0,.8);color:#9f9;font:12px monospace;padding:6px 8px;border-radius:8px;pointer-events:none;white-space:pre-wrap';
  document.body.appendChild(dbg);
  setInterval(function () {
    dbg.textContent = 'sound setting: ' + (S.sound ? 'on' : 'off') + '\nctx: ' + (ac ? ac.state : 'none') + '  time ' + (ac ? ac.currentTime.toFixed(2) : '-') +
      '\nsession: ' + (navigator.audioSession ? navigator.audioSession.type : 'n/a') + '\nmade ' + SND.made + '  resumes ' + SND.resumes + '  sounds ' + SND.played + (SND.err ? '\nerr: ' + SND.err : '');
  }, 300);
}
function blip(f0, f1, dur, type, vol, delay) {
  if (!S.sound) return;
  var a = actx(); if (!a) return; SND.played++;
  var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
}
function playFile(path) {
  if (!path) return false;
  try {
    var a = fileCache[path] || (fileCache[path] = new Audio(path));
    a.currentTime = 0;
    var p = a.play(); if (p && p.catch) p.catch(function () { });
    return true;
  } catch (e) { return false; }
}
var PENTA = [329.63, 369.99, 415.3, 493.88, 554.37, 659.25, 739.99, 880];
function bell(f, d, v) { v = v || .16; blip(f, f, .5, 'sine', v, d || 0); blip(f * 2, f * 2, .28, 'triangle', v * .22, d || 0); }
function coin(d, f) { f = f || 700; blip(f, f, .06, 'triangle', .04, d || 0); blip(f * 1.335, f * 1.335, .26, 'triangle', .035, (d || 0) + .06); }
function buzz(p) { try { if (S.sound && navigator.vibrate) navigator.vibrate(p); } catch (e) { } }
var VOICES = {};
Object.keys((C.audio && C.audio.voices) || {}).forEach(function (k) { VOICES[String(k).toLowerCase()] = C.audio.voices[k]; });
var DEFAULT_VOICE = { f: 600, d: .35, g: 1, bend: 1.25 };
/* meow: clean sine tones with a quick pitch bend, soft attack and fade */
function voiceStyled(V, sad, a) {
  /* other voice styles (bark, squawk, chirp, squeak). The default style stays the meow below. Pitches in Hz are set per critter. */
  var t = a.currentTime, f = V.f, d = V.d * (sad ? 1.6 : 1), st = V.style, pk = .2 * V.g, out = a.createGain(), lp = a.createBiquadFilter(), n;
  lp.type = 'lowpass'; lp.Q.value = .5; lp.connect(out); out.connect(a.destination);
  var tone = function (type, f0, f1, t0, dur, vol, cut) {
    var o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g); g.connect(lp); o.start(t0); o.stop(t0 + dur + .04);
  };
  out.gain.value = 1; lp.frequency.value = cut(st);
  function cut(x) { return x === 'bark' ? 1500 : x === 'squawk' ? 5200 : x === 'squeak' ? 7000 : 4200; }
  if (sad) {
    /* a short whine: slow slide down, softer */
    tone('sine', f * 1.5, f * .8, t, d, pk * .9); tone('triangle', f * 3, f * 1.6, t, d, pk * .25);
  } else if (st === 'bark') {
    n = d * .42;
    tone('sawtooth', f * 1.35, f * .7, t, n, pk * .8); tone('square', f * .7, f * .5, t, n, pk * .3);
    tone('sawtooth', f * 1.25, f * .65, t + n + .07, n, pk * .7); tone('square', f * .65, f * .48, t + n + .07, n, pk * .25);
  } else if (st === 'squawk') {
    n = d * .5;
    tone('sawtooth', f * .8, f * 1.55, t, n * .45, pk * .55); tone('sawtooth', f * 1.55, f * .9, t + n * .45, n * .55, pk * .55);
    tone('sawtooth', f * .85, f * 1.6, t + n + .05, n * .45, pk * .45); tone('sawtooth', f * 1.6, f * .95, t + n + .05 + n * .45, n * .55, pk * .45);
  } else if (st === 'chirp') {
    n = d / 3;
    for (var i = 0; i < 3; i++) { tone('sine', f * (1 + i * .08), f * (1.5 + i * .1), t + i * (n + .03), n, pk * .7); }
  } else if (st === 'squeak') {
    n = d * .3;
    tone('sine', f, f * 1.45, t, n, pk * .5); tone('sine', f * 1.1, f * 1.6, t + n + .05, n, pk * .5);
  }
}
function meow(who, sad) {
  if (!S.sound) return;
  var a = actx(); if (!a) return; SND.played++;
  var V = VOICES[String(who).toLowerCase()] || VOICES[String((C.host && C.host.name) || '').toLowerCase()] || VOICES['default'] || DEFAULT_VOICE, t = a.currentTime, d = V.d * (sad ? 1.5 : 1), f = V.f;
  if (V.style && V.style !== 'meow') { voiceStyled(V, sad, a); return; }
  var o1 = a.createOscillator(), o2 = a.createOscillator(), g2 = a.createGain(), lp = a.createBiquadFilter(), out = a.createGain();
  o1.type = 'sine'; o2.type = 'sine'; g2.gain.value = .16; lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = .4;
  var bendTo = function (p, m) {
    if (sad) { p.setValueAtTime(f * m * 1.05, t); p.exponentialRampToValueAtTime(f * m * .62, t + d); }
    else { p.setValueAtTime(f * m * .82, t); p.exponentialRampToValueAtTime(f * m * V.bend, t + d * .28); p.exponentialRampToValueAtTime(f * m * .78, t + d); }
  };
  bendTo(o1.frequency, 1); bendTo(o2.frequency, 2);
  o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(out); out.connect(a.destination);
  var pk = .2 * V.g;
  out.gain.setValueAtTime(.0001, t); out.gain.linearRampToValueAtTime(pk, t + .035); out.gain.setValueAtTime(pk, t + d * .4); out.gain.exponentialRampToValueAtTime(.0001, t + d);
  var e = t + d + .05; o1.start(t); o2.start(t); o1.stop(e); o2.stop(e);
}
var sfx = {
  tap: function () { blip(520, 760, .05, 'sine', .04); },
  mark: function () { blip(760, 520, .05, 'triangle', .1); blip(1500, 1100, .03, 'square', .02); },
  unmark: function () { blip(420, 300, .05, 'sine', .06); },
  swMark: function (k) { var f = [440, 494, 554, 659, 740, 880, 988, 1109][Math.min(k, 7)]; blip(f, f * 1.03, .07, 'triangle', .075); blip(f * 2, f * 2, .04, 'sine', .015); },
  swErase: function (k) { var f = [700, 620, 555, 495, 440, 392, 350, 330][Math.min(k, 7)]; blip(f, f * .96, .06, 'sine', .05); },
  swEnd: function (up) { blip(up ? 380 : 620, up ? 900 : 300, .16, 'sine', .03); },
  cat: function (cat, combo) {
    if (!S.sound) return;
    combo = Math.max(1, combo || 1);
    var k = Math.min(combo - 1, PENTA.length - 1);
    playFile(cat && cat.sound);
    bell(PENTA[k], 0, .17); coin(.05, 520 + k * 45);
    if (combo >= 3) { for (var q = 1; q <= 2; q++) bell(PENTA[Math.min(k + q, PENTA.length - 1)], .08 * q, .07); }
    if (combo >= 5) { for (var w = 0; w < 5; w++) coin(.25 + w * .05, 700 + w * 70); }
    buzz(combo >= 4 ? [25, 30, 25] : 22);
  },
  ding: function (i) { bell(784 * (1 + i * .2), 0, .17); coin(.05, 900 + i * 150); },
  hint: function () { bell(659.25, 0, .09); bell(784, .07, .09); bell(988, .14, .08); },
  undo: function () { blip(500, 340, .08, 'sine', .07); },
  bad: function (fresh) {
    if (!S.sound) return;
    var sv = (C.audio && C.audio.sadVoices) || [];
    if (fresh && sv.length && Math.random() < .125) { meow(sv[Math.floor(Math.random() * sv.length)], true); buzz([60, 40, 60]); return; }
    blip(240, 165, .22, 'triangle', .17); blip(122, 105, .24, 'sine', .13); blip(244, 170, .2, 'sawtooth', .025);
    buzz([60, 40, 60]);
  },
  win: function () {
    if (!S.sound) return;
    [392, 493.88, 587.33, 783.99, 987.77].forEach(function (f, i) { bell(f, i * .09, .13); });
    [783.99, 987.77, 1174.66].forEach(function (f) { bell(f, .6, .08); });
    for (var c = 0; c < 14; c++) coin(.75 + c * .06, 650 + Math.random() * 450);
    buzz([40, 30, 40, 30, 90]);
  },
  lose: function () { [392, 330, 262].forEach(function (f, i) { blip(f, f * 0.97, 0.25, 'triangle', 0.13, i * 0.16); }); }
};

/* ================= the host (Rue) ================= */
var H = C.host || {}, hostOn = !!H.enabled, lastSay = {}, lastAct = Date.now(), heroTaps = 0;
var photos = H.images || [], guests = H.guests || [];
guests.forEach(function (g) { (g.images || []).forEach(function (src) { var im = new Image(); im.src = src; }); });
photos.forEach(function (src) { var im = new Image(); im.src = src; });
function photoImg(i) { return '<img src="' + esc(photos[i % photos.length]) + '" alt="" draggable="false">'; }
function randPhoto() { return Math.floor(Math.random() * Math.max(1, photos.length)); }
/* the avatar in the game: mostly the cartoon, sometimes a real photo */
function avatarMix() {
  if (photos.length && Math.random() < (H.photoChance == null ? 0.3 : H.photoChance)) return photoImg(randPhoto());
  return art(HOST_ART, true);
}
function polaroid(face, caption) {
  return '<div class="polaroid"><div style="width:100%;aspect-ratio:1;background:var(--photo, #fff1f8);border:2px solid var(--ink)">' + face + '</div><div class="cap">' + esc(caption || '') + '</div><i class="sp s1">✨</i><i class="sp s2">⭐</i></div>';
}
function bump(el, cls) { el.classList.remove('talk', 'wobble', 'bolt'); void el.offsetWidth; el.classList.add(cls); }
function guestFace(g) { if (g.art && hasArt(g.art)) return art(g.art, true); return (g.images && g.images.length) ? '<img src="' + esc(g.images[0]) + '" alt="" draggable="false">' : ''; }
/* One cat speaks at a time. Rue speaks rueChance of the time, the guests split the rest. */
function speak(kind, forceRue, found) {
  var pool = guests.filter(function (g) { return g.lines && g.lines[kind] && g.lines[kind].length; });
  var rueLines = H.lines && H.lines[kind] && H.lines[kind].length;
  var rueP = H.hostChance != null ? H.hostChance : (H.rueChance != null ? H.rueChance : 0.45);
  var g = null;
  if (!(rueLines && (forceRue || !pool.length || Math.random() < rueP))) {
    if (!pool.length) return null;
    g = pickGuest(pool);
  }
  return sayFrom(g, kind, false, found);
}
/* guests may carry a weight (default 1) so one of them can speak more often. With no weights set the pick is exactly as before. */
function pickGuest(pool) {
  var w = 0, i, plain = true;
  for (i = 0; i < pool.length; i++) { var x = pool[i].weight == null ? 1 : pool[i].weight; w += x; if (x !== 1) plain = false; }
  if (plain) return pool[Math.floor(Math.random() * pool.length)];
  var r = Math.random() * w;
  for (i = 0; i < pool.length; i++) { r -= (pool[i].weight == null ? 1 : pool[i].weight); if (r < 0) return pool[i]; }
  return pool[pool.length - 1];
}
/* a line from one speaker (g = a guest, null = the host). reply = true prefers lines named like winReply, if any.
   found = the name of the critter just found: lines in the moment "found" may use it as {name}, mixed in with "place". */
function sayFrom(g, kind, reply, found) {
  var src = g ? g.lines : H.lines, name = g ? g.name : (H.name || 'Host');
  var arr = src && ((reply && src[kind + 'Reply'] && src[kind + 'Reply'].length) ? src[kind + 'Reply'] : src[kind]);
  if (found && kind === 'place' && src && src.found && src.found.length && Math.random() < .75) { arr = src.found; kind = 'found'; }
  if (!arr || !arr.length) return null;
  var key = (g ? 'g:' + name + ':' : '') + kind + (reply ? 'R' : ''), t, tries = 0;
  do { t = arr[Math.floor(Math.random() * arr.length)]; } while (t === lastSay[key] && arr.length > 1 && ++tries < 6);
  lastSay[key] = t;
  return { name: name, t: found ? t.replace(/\{name\}/g, found) : t, isRue: !g, face: function () { return g ? guestFace(g) : avatarMix(); } };
}
/* duo host: after one speaks, the partner (or the host) may answer a moment later. Off unless host.duo.enabled. */
var banterT = 0;
function banterReply(first, kind, show) {
  clearTimeout(banterT);
  var D = H.duo;
  if (!D || !D.enabled || !D.partner) return;
  if (Math.random() > (D.chance == null ? .6 : D.chance)) return;
  var partner = null;
  guests.forEach(function (g) { if (g.name === D.partner) partner = g; });
  if (!partner) return;
  var who = first.isRue ? partner : (first.name === partner.name ? null : (Math.random() < .5 ? null : partner));
  var sp = sayFrom(who, kind, true); if (!sp) return;
  banterT = setTimeout(function () { show(sp); }, D.gap || 2600);
}
function nameTag(sp) { return '<span class="nm' + (sp.isRue ? ' rue' : '') + '">' + esc(sp.name) + '</span>'; }
function whoTag(sp) { return '<span class="who' + (sp.isRue ? ' rue' : '') + '">' + esc(sp.name) + '</span>'; }
function say(kind, mood, chance, forceRue, found) {
  if (!hostOn) return;
  if (chance !== undefined && Math.random() > chance) return;
  if ((kind === 'mark' || kind === 'undo' || kind === 'idle') && G && Date.now() < (G.hold || 0)) return;
  var sp = speak(kind, forceRue, found); if (!sp) return;
  showSay(sp, kind, mood);
  banterReply(sp, kind, function (r) { if (current === 'game') showSay(r, kind, ''); });
}
function showSay(sp, kind, mood) {
  var av = $('#hostAv');
  $('#hostSay').innerHTML = swrap(sp.t);
  if (kind === 'start' || kind === 'daily') meow(sp.voice || sp.name);
  av.innerHTML = '<div class="face">' + sp.face() + '</div>' + nameTag(sp);
  bump(av, mood === 'bad' ? 'wobble' : 'talk');
  lastAct = Date.now();
  fitScene();   /* a longer line moves the board */
}
/* home screen: big animated cartoon Rue. Tapping her gives a new line and, every other tap, a real photo. */
function heroSay(fromTap) {
  if (!hostOn) return;
  var sp = speak('welcome', !fromTap); if (!sp) return;
  showHero(sp, fromTap);
  banterReply(sp, 'welcome', function (r) { if (current === 'home') showHero(r, fromTap); });
}
function showHero(sp, fromTap) {
  var av = $('#heroAv');
  $('#heroSay').innerHTML = heroText(sp.t);
  if (fromTap) meow(sp.name);
  av.innerHTML = sp.isRue ? art(HOST_ART, true) : sp.face();
  bump(av, sp.isRue ? 'talk' : 'wobble');
}
/* The quote on the home screen has the height of the longest one it can ever show, so nothing below it moves when the quote
   changes. If that is too much for a small screen, the face gives up the room. */
function heroText(t) { return '<div>' + swrap(t) + '</div>'; }
function fitHero() {
  if (!hostOn || current !== 'home') return;
  var say = $('#heroSay'), stage = $('.herostage'), home = $('#home'), html = say.innerHTML, most = 0, all = [], K = H.poke || {};
  [H].concat(guests).forEach(function (g) { var L = g.lines || {}; all = all.concat(L.welcome || [], L.welcomeReply || []); });
  (K.steps || []).concat(K.after || []).forEach(function (p) { all.push(p.line); });
  say.style.height = stage.style.width = stage.style.height = '';
  all.forEach(function (t) { say.innerHTML = heroText(t); most = Math.max(most, say.offsetHeight); });
  say.innerHTML = html; if (most) say.style.height = most + 'px';
  var kids = [].filter.call(home.children, function (e) { return e.offsetHeight; }), cs = getComputedStyle(home), last = kids[kids.length - 1];
  var over = Math.ceil(last.getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top - (home.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)));
  if (over > 0) stage.style.width = stage.style.height = Math.max(96, stage.offsetHeight - over) + 'px';
}
window.addEventListener('resize', fitHero);
/* host.poke (optional): keep tapping the face on the home screen and the host loses patience. steps: [{taps, name, art, line, out}].
   Each step answers at that many quick taps; between steps the face just wobbles. A step with out: true leaves the screen, and
   "after" ({name, art, line}) takes the spot. */
var pokeAt = 0;
function pokeSpeaker(p) { return { name: p.name || H.name, t: p.line, isRue: false, face: function () { return art(p.art || HOST_ART, true); } }; }
function poke() {
  var K = H.poke, steps = K && K.steps || [];
  if (!hostOn || !steps.length) return false;
  heroTaps = Date.now() - pokeAt < 2500 ? heroTaps + 1 : 1; pokeAt = Date.now();
  if (heroTaps < steps[0].taps) return false;
  clearTimeout(banterT);
  var now = steps.filter(function (p) { return p.taps === heroTaps; })[0], av = $('#heroAv');
  if (!now) { if (heroTaps <= steps[steps.length - 1].taps) bump(av, 'wobble'); return true; }
  showHero(pokeSpeaker(now), true);
  if (now.out) {
    setTimeout(function () { if (current === 'home') bump(av, 'bolt'); }, 1700);
    setTimeout(function () { heroTaps = 0; if (current === 'home' && av.classList.contains('bolt')) showHero(pokeSpeaker(K.after || now), true); }, 2700);
  }
  return true;
}
/* ================= resting ================= */
/* After 20 seconds without a touch the endless animations (host face, background, title, sparkles) each finish the loop
   they are in and stop, so nobody freezes halfway through a blink and the phone can stop redrawing. Any touch starts them
   again. While a popup covers the screen, what is behind it is paused in doku.css. */
var REST_MS = 20000, lastTouch = Date.now(), resting = false, stilled = [];
function endOfLoop(e) { e.target.style.animationPlayState = 'paused'; stilled.push(e.target); }
function rest() { if (resting) return; resting = true; document.addEventListener('animationiteration', endOfLoop, true); }
function wake() {
  lastTouch = Date.now();
  if (!resting) return;
  resting = false; document.removeEventListener('animationiteration', endOfLoop, true);
  stilled.forEach(function (el) { el.style.animationPlayState = ''; }); stilled = [];
}
['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { document.addEventListener(ev, wake, { capture: true, passive: true }); });
setInterval(function () {
  if (Date.now() - lastTouch > REST_MS) rest();
  if (resting) stilled = stilled.filter(function (el) { return el.isConnected; });   /* faces that have since been replaced */
  if (current === 'home' && homeDay !== dateKey()) paintHome();
  if (hostOn && current === 'game' && G && !G.over && !document.querySelector('.overlay.active') && Date.now() - lastAct > 25000) say('idle');
}, 3000);

/* ================= puzzle cache ================= */
var memPuz = {};
function getPuzzle(key, size, o, fresh) {
  var sig = [C.seed, key, size, o.starter ? 1 : 0, o.maxTier, ALLOW_DIAG ? 1 : 0, 'v1'].join('|');
  if (memPuz[sig] && !fresh) return memPuz[sig];
  var p = Engine.generate(size, { seed: Engine.hashString(sig), allowDiag: ALLOW_DIAG, starter: !!o.starter, maxTier: o.maxTier || 4 });
  if (!p) throw new Error('No puzzle for ' + sig);
  memPuz[sig] = p;
  return p;
}
function levelCfg(i) {
  /* past the written levels the game makes more forever: 9x9 and 10x10 */
  var y = partyFor('level', i);
  return merge(merge({ size: i % 2 === 0 ? 10 : 9, starter: false, maxTier: 4, title: 'Level ' + (i + 1), message: '', image: '' }, C.levels[i] || {}), y ? { size: y.size, starter: false, title: y.title } : {});
}

/* ================= screens ================= */
var current = 'home';
function show(id) {
  ['home', 'levels', 'game', 'finale', 'about', 'album'].forEach(function (s) { $('#' + s).classList.toggle('active', s === id); });
  var from = current; current = id;
  if (id === 'home') renderHome();
  if (id === 'album') renderAlbum();
  if (id === 'levels') { renderLevels(); scrollLevels(from === 'game' && G && G.kind === 'level' ? G.id : firstOpen()); }
  if (id !== 'game') previewing = false;
  if (id === 'home') { applyUpdate(); maybeNote(); }
}

/* ================= self update ================= */
/* A Home Screen app can hold on to an old copy. Ask the server for the game's build number,
   and if it moved on, reload from the home screen. Saved progress is not touched. */
var newBuild = '';
function checkUpdate() {
  if (!/^https?:$/.test(location.protocol) || !window.fetch) return;
  fetch('config.js?fresh=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
    var m = t.match(/\bbuild\s*:\s*["']([^"']+)["']/);
    if (m && m[1] !== String(C.build)) { newBuild = m[1]; applyUpdate(); }
  }).catch(function () { });
}
function applyUpdate() {
  if (!newBuild || current !== 'home' || document.hidden || document.querySelector('.overlay.active')) return;
  var u = encodeURIComponent(newBuild);
  if (location.search === '?u=' + u) return;   /* already tried this one: never loop */
  location.replace(location.pathname + '?u=' + u + location.hash);
}
function openOv(id) { $('#' + id).classList.add('active'); pauseTimer(); }
function closeOv(id) { $('#' + id).classList.remove('active'); resumeTimer(); }

function paintTitle() {
  var title = C.title, h = '';
  for (var i = 0; i < title.length; i++) h += '<span style="--i:' + i + ';--c:' + candy(i) + '">' + (title[i] === ' ' ? '&nbsp;' : esc(title[i])) + '</span>';
  $('#homeTitle').innerHTML = h;
}
function renderHome() {
  paintTitle();
  $('#homeSub').textContent = C.subtitle;
  document.documentElement.style.setProperty('--ts', String(Math.min(1, 7 / Math.max(1, String(C.title).replace(/\s/g, '').length))));
  $('#verTag').textContent = C.showVersion ? (C.title + ' ' + BUILD + ' | engine ' + ENGINE_VERSION) : '';
  $('#hero').classList.toggle('on', hostOn);
  var row = $('#homeCats'); row.classList.toggle('hidden', hostOn);
  if (hostOn) { heroTaps = 0; heroSay(false); }
  else { var ch = ''; C.cats.slice(0, 6).forEach(function (c) { ch += '<div class="pic" style="width:64px;height:64px">' + catHtml(c) + '</div>'; }); row.innerHTML = ch; row.style.cssText = 'display:flex;gap:10px;justify-content:center;margin:8px 0 14px'; }
  document.documentElement.setAttribute('data-build', BUILD); document.documentElement.setAttribute('data-engine', ENGINE_VERSION);
  $('#btnPlay').textContent = C.text.play;
  $('#btnHelpHome').textContent = '? ' + (C.text.helpShort || C.text.help);
  $('#btnSettingsHome').textContent = '⚙ ' + C.text.settings;
  $('#btnAlbumHome').textContent = C.album.button; $('#btnAlbumHome').classList.toggle('hidden', !C.album.enabled); $('.homelinks').classList.toggle('four', !!C.album.enabled);
  paintHome();
}
/* the parts of the home screen that depend on the day and the saved game. Also redrawn when the app comes back to the front. */
var homeDay = '';
function paintHome() {
  var dailyOn = C.daily.enabled, today = homeDay = dateKey();
  $('#btnDaily').classList.toggle('hidden', !dailyOn);
  $('#btnDaily').textContent = C.text.daily + (S.daily[today] ? '  ✓' : '');
  var cont = $('#btnContinue');
  var going = toContinue();
  cont.classList.toggle('hidden', !going);
  $('#mainBtns').classList.toggle('two', !!going);
  cont.textContent = C.text.continueGame;
  var st = streak();
  $('#streak').textContent = (dailyOn && st > 0) ? ('Daily streak: ' + st + (st === 1 ? ' day' : ' days')) : '';
  fitHero();
}
function streak() {
  var d = new Date(), n = 0;
  if (!S.daily[dateKey(d)]) d.setDate(d.getDate() - 1);
  while (S.daily[dateKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function unlocked(i) { return C.rules.unlockAll || i === 0 || !!S.done[i - 1]; }
function lastDone() { var mx = -1; for (var k in S.done) if (+k > mx) mx = +k; return mx; }
function firstOpen() { var i = 0; while (S.done[i]) i++; return i; }
/* the rounds in progress: a level's saved board, a day's saved board, and what Continue opens (the level first; the Daily
   button always opens the daily) */
function savedFor(i) { return S.cur && S.cur.idx === i ? S.cur : null; }
function savedDay(date) { return S.curDay && S.curDay.date === date ? S.curDay : null; }
function toContinue() { return S.cur || savedDay(dateKey()); }
function setSlot(kind, v) { if (!previewing) S[kind === 'daily' ? 'curDay' : 'cur'] = v; }
function levelTotal() {
  var mx = lastDone();
  var t = Math.max(C.levels.length, mx + 1 + 1 + 8);
  return Math.ceil(t / 4) * 4;
}
function renderLevels() {
  $('#levelsTitle').textContent = C.text.levels;
  var g = $('#levelGrid'), h = '', open = firstOpen(), total = levelTotal(), i;
  for (i = 0; i < total; i++) {
    var d = S.done[i], un = unlocked(i);
    var stars = d ? '★★★'.slice(0, d.stars) : '';
    h += '<button class="lv ' + (!un ? 'locked ' : '') + (i === open ? 'current' : '') + '" style="--c:' + candy(i) + '" data-i="' + i + '">' +
      (un ? (i + 1) : '🔒') + '<small>' + stars + '</small></button>';
  }
  g.innerHTML = h;
  /* a milestone that was reached but never opened, the latest first. Once opened it is gone. */
  var fb = $('#btnFinale'), top = 0, fd = null;
  for (var m = lastDone() + 1; m > 0 && !top; m--) if (S.done[m - 1] && !(S.opened || {})[m] && (fd = finaleDef(m))) top = m;
  fb.textContent = (fd && fd.buttonLabel) || C.finale.buttonLabel;
  fb.classList.toggle('hidden', !top);
  fb.dataset.n = top;
}

/* put level i in the middle of the list: the player's current level, or the one just left */
function scrollLevels(i) {
  var g = $('#levelGrid'), b = g.children[i];
  g.scrollTop = b ? b.offsetTop - g.offsetTop - (g.clientHeight - b.offsetHeight) / 2 : 0;
}

/* ================= game state ================= */
var G = null;

function elapsed() { return G ? G.elapsed + (G.running ? (Date.now() - G.t0) / 1000 : 0) : 0; }
function pauseTimer() { if (G && G.running) { G.elapsed += (Date.now() - G.t0) / 1000; G.running = false; } }
function resumeTimer() {
  if (!G || G.over || current !== 'game') return;
  if (document.querySelector('.overlay.active') || sideways.matches) return;
  if (!G.running) { G.t0 = Date.now(); G.running = true; }
}

/* a phone held sideways: a page cannot stop the phone from turning, so a screen covers the game until it is turned back.
   The clock waits. Tablets and computers have the room, so they are left alone. */
var sideways = window.matchMedia('(orientation: landscape) and (min-aspect-ratio: 3/2) and (max-height: 500px) and (pointer: coarse)');
function paintTurn() {
  var on = sideways.matches, T = C.turn, id = T.art || HOST_ART, h = '';
  if (on) {
    h = '<div class="turnface">' + (hasArt(id) ? art(id, true) : catHtml(C.cats[0])) + '</div><div class="turnside"><div class="logo">';
    for (var i = 0; i < T.title.length; i++) h += '<span style="--i:' + i + ';--c:' + candy(i) + '">' + (T.title[i] === ' ' ? '&nbsp;' : esc(T.title[i])) + '</span>';
    h += '</div><div class="turnrow"><svg class="turnphone" viewBox="0 0 60 100" aria-hidden="true"><rect x="4" y="4" width="52" height="92" rx="11" fill="var(--pink)" stroke="var(--ink)" stroke-width="5"/><rect x="11" y="15" width="38" height="66" rx="4" fill="#fffbe8"/><circle cx="30" cy="89" r="3.4" fill="#fffbe8"/><path d="M20 40 h20 M20 50 h20 M20 60 h20 M23 37 v26 M30 37 v26 M37 37 v26" stroke="#a07bff" stroke-width="2.4" stroke-linecap="round"/></svg><div class="bubble">' + swrap(T.text) + '</div></div></div>';
  }
  $('#turn').innerHTML = h; $('#turn').classList.toggle('on', on);
  if (on) pauseTimer(); else resumeTimer();
}
if (sideways.addEventListener) sideways.addEventListener('change', paintTurn); else sideways.addListener(paintTurn);

function showLoading(on) {
  $('#loadingText').innerHTML = (hostOn ? '<div class="hostav" style="width:110px;height:110px;margin:0 auto 12px">' + art(HOST_ART, true) + '</div>' : '') + esc(C.text.loading);
  $('#loading').classList.toggle('active', on);
}

/* open a puzzle. If anything goes wrong, rebuild it once from scratch, and never leave the loading screen up. */
function openPuzzle(open, back) {
  showLoading(true);
  setTimeout(function () {
    try { open(false); } catch (e) {
      console.error(e);
      try { open(true); } catch (e2) {
        console.error(e2);
        show(back);
        $('#loadingText').textContent = 'That puzzle would not open. Try again.';
        setTimeout(function () { showLoading(false); }, 2200);
        return;
      }
    }
    showLoading(false);
  }, 40);
}
function startLevel(idx, restore) {
  openPuzzle(function (fresh) {
    var lv = levelCfg(idx);
    var puz = getPuzzle('L' + idx, lv.size, { starter: lv.starter, maxTier: lv.maxTier }, fresh);
    newGame('level', idx, puz, lv.title, fresh ? null : restore);
  }, 'levels');
}
function startDaily(date, restore) {
  openPuzzle(function (fresh) {
    date = date || dateKey();
    var puz = getPuzzle('D' + date, C.daily.size, { starter: false, maxTier: 4 }, fresh);
    newGame('daily', date, puz, C.text.daily, fresh ? null : restore);
  }, 'home');
}
/* Hints are one pile (S.pile) shared by every round, with no limit. A round started with an empty pile adds rules.hints to it,
   a win with three stars adds one, and presents add theirs. A look with a test hash has its own count and changes nothing. */
function baseHints() { return Math.max(0, num(C.rules.hints, 1)); }
/* which puzzle a saved board belongs to */
function puzId(puz) { return Engine.hashString(JSON.stringify([puz.reg, puz.sol])); }
function fits(save, puz) {
  var n = puz.n;
  if (!save.cells || save.cells.length !== n * n || (save.pz && save.pz !== puzId(puz))) return false;
  return save.cells.every(function (v, i) { return v !== 2 || puz.sol[Math.floor(i / n)] === i % n; });
}
function tipText() { return C.text.tipDouble.replace('{mark}', C.icons.mark); }
var previewing = false;   /* a level opened with a test hash: nothing about it is saved */
function newGame(kind, id, puz, title, restore) {
  if (restore && !fits(restore, puz)) { restore = null; setSlot(kind, null); }
  clearTimeout(banterT); sw = null; saveWarned = false;   /* nothing from the last round carries over */
  var n = puz.n, cells = new Uint8Array(n * n), locked = {};
  var lv = kind === 'level' ? levelCfg(id) : null;
  if (lv && lv.starter && puz.starter) { var si = puz.starter.r * n + puz.starter.c; cells[si] = 2; locked[si] = 1; }
  G = {
    preview: previewing, kind: kind, id: id, puz: puz, title: title, cells: cells, locked: locked, history: [],
    lives: C.rules.lives, look: Math.max(baseHints(), S.pile), hintsUsed: 0, mistakes: 0,
    elapsed: 0, t0: Date.now(), running: false, over: false, pendingTap: {}, combo: 0, ollie: -1, pz: puzId(puz)
  };
  var place = placeFor(kind, id); G.place = place ? place.id : '';
  if (C.casting.enabled) {
    /* a random crew is kept with the round, so the same ones are there when it is picked up again */
    var crew = restore && place && place.crew === 'found' && (restore.crew || []).map(function (a) { return C.cats.map(catKey).indexOf(a); });
    G.crit = crew && crew.length === n && crew.indexOf(-1) < 0 ? crew : castDeal(kind, id, n);
    if (place && place.crew === 'found') G.crew = G.crit.map(function (k) { return catKey(C.cats[k]); });
  }
  else if (C.critterOrder === 'shuffle') G.crit = critterDeal(kind, id);
  paintScene(kind, id);
  var ollieNew = false;
  if (restore && restore.cells && restore.cells.length === cells.length) {
    for (var i = 0; i < cells.length; i++) cells[i] = restore.cells[i];
    G.lives = restore.lives; G.hintsUsed = restore.hintsUsed || 0;
    G.owed = restore.owed || null; G.mistakes = restore.mistakes || 0; G.elapsed = restore.elapsed || 0; G.credit = restore.credit || {}; G.ollie = restore.ollie == null ? -1 : restore.ollie;
    for (var ci = 0; ci < cells.length; ci++) if (cells[ci] === 2) G.credit[ci] = 1;
  }
  if (!restore && !previewing && S.pile <= 0) { S.pile = baseHints(); persist(); }
  if (!restore) {
    var rareHash = String(RARE.hash || RARE.name || '').toLowerCase();
    var forceO = !!RARE.enabled && FORCE === rareHash; if (forceO) FORCE = '';
    if (RARE.enabled && (forceO || Math.random() < (RARE.chance == null ? .001 : RARE.chance))) {
      ollieNew = true; G.ollie = -2;
    }
  }
  buildBoard();
  applyWrong();
  recomputeAuto();
  show('game');
  $('#gameTitle').textContent = title;
  clearTimeout(gagT);
  updateStatus();
  $('#btnUndo').textContent = C.icons.undo + ' Undo';
  $('#btnHint').innerHTML = C.icons.hint + ' Hint<span class="badge" id="hintBadge"></span>';
  updateHintBadge();
  $('#tip').textContent = tipText();
  G.running = false; resumeTimer();
  $('#hostbar').classList.toggle('on', hostOn);
  lastAct = Date.now();
  G.combo = 0;
  fitScene();
  var fest = !restore && hostOn && (partyFor(kind, id) || {}).say;
  if (fest) { showSay({ name: fest.name, t: fest.line, voice: fest.art, isRue: fest.art === HOST_ART, face: function () { return art(fest.art, true); } }, 'start', ''); G.hold = Date.now() + 4000; }
  else say(restore ? 'back' : (kind === 'daily' ? 'daily' : 'start'), undefined, undefined, !restore && kind === 'level' && id === 0);
  if (!restore && lv && lv.starter && puz.starter) starterSay(puz.starter.r * n + puz.starter.c);
  saveCur();
  planTakeover();
}
function ollieSay() {
  if (!hostOn || !RARE.line) return;
  $('#hostSay').innerHTML = swrap(RARE.line || '', emph);
  $('#hostAv').innerHTML = '<div class="face">' + avatarMix() + '</div><span class="nm rue">' + esc(H.name || 'Host') + '</span>';
  bump($('#hostAv'), 'wobble'); meow(H.name); lastAct = Date.now();
}
function saveCur() {
  if (!G || G.preview) return;   /* nothing loaded yet, or only a look: leave the saved game alone */
  if (G.over) { setSlot(G.kind, null); persist(); return; }
  setSlot(G.kind, { pz: G.pz, kind: G.kind, idx: G.kind === 'level' ? G.id : undefined, date: G.kind === 'daily' ? G.id : undefined,
    cells: Array.prototype.slice.call(G.cells), lives: G.lives, hintsUsed: G.hintsUsed, mistakes: G.mistakes, elapsed: elapsed(), credit: G.credit, ollie: G.ollie, owed: G.owed, crew: G.crew });
  persist();
}

function inkRgb(a) {
  var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(C.theme.ink || '#3b2f4a') || [0, '3b', '2f', '4a'];
  return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')';
}
/* ---------- colors for the regions ----------
   Regions that touch get colors that are easy to tell apart, also for eyes that mix up red and green or blue and purple. The
   difference between two colors is the smallest of three: as most people see them, and as seen without the green or the red cones,
   in light and in dark mode, so a board keeps its colors when the mode changes. */
var COLOR_GAP = null;
function colorGaps() {
  if (COLOR_GAP) return COLOR_GAP;
  var SEE = [null, [.367322, .860646, -.227968, .280085, .672501, .047413, -.01182, .04294, .968881], [.152286, 1.052583, -.204868, .114503, .786281, .099216, -.003882, -.048116, 1.051998]];
  function mul(m, v) { return [0, 3, 6].map(function (i) { return Math.max(0, m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]); }); }
  function views(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex) || [0, '80', '80', '80'];
    var v = [1, 2, 3].map(function (i) { var x = parseInt(m[i], 16) / 255; return x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); });
    return SEE.map(function (s) {
      var c = mul([.4122214708, .5363325363, .0514459929, .2119034982, .6806995451, .1073969566, .0883024619, .2817188376, .6299787005], s ? mul(s, v) : v).map(Math.cbrt);
      return [.2104542553 * c[0] + .793617785 * c[1] - .0040720468 * c[2], 1.9779984951 * c[0] - 2.428592205 * c[1] + .4505937099 * c[2], .0259040371 * c[0] + .7827717662 * c[1] - .808675766 * c[2]];
    });
  }
  var sets = [PALETTE_LIGHT, PALETTE_DARK].filter(Boolean).map(function (p) { return p.map(views); }), k = C.theme.palette.length;
  COLOR_GAP = [];
  for (var a = 0; a < k; a++) for (var b = COLOR_GAP[a] = [], j = 0; j < k; j++) {
    b[j] = 9;
    sets.forEach(function (V) { if (V[a] && V[j]) for (var s = 0; s < 3; s++) b[j] = Math.min(b[j], (s ? 1.15 : 1) * Math.hypot(V[a][s][0] - V[j][s][0], V[a][s][1] - V[j][s][1], V[a][s][2] - V[j][s][2])); });
  }
  return COLOR_GAP;
}
/* a color number for each region: the same every time for the same board */
function regionColors(p) {
  var n = p.n, D = colorGaps(), k = D.length, near = {}, E = [], i, j, r, c, best = null;
  if (k < n) { for (best = [], i = 0; i < n; i++) best.push(i % k); return best; }
  for (r = 0; r < n; r++) for (c = 0; c < n; c++) [[0, 1, 1], [1, 0, 1], [1, 1, .4], [1, -1, .4]].forEach(function (d) {
    var g = p.reg[r][c], h = (p.reg[r + d[0]] || [])[c + d[1]]; if (h === undefined || h === g) return;
    var key = Math.min(g, h) + '|' + Math.max(g, h); near[key] = Math.max(near[key] || 0, d[2]);   /* corners count for less */
  });
  for (var key in near) { var q = key.split('|'); E.push([+q[0], +q[1], near[key]]); }
  function cost(a) { var t = 0; for (var e = 0; e < E.length; e++) t += E[e][2] * Math.exp(-D[a[E[e][0]]][a[E[e][1]]] / .025); return t; }
  var rnd = Engine.rng(Engine.hashString('colors|' + p.reg.map(function (x) { return x.join(''); }).join('|')));
  for (var go = 0; go < 12; go++) {
    var a = [], t, now, was, better = true;
    for (i = 0; i < k; i++) a.push(i);
    if (go) for (i = k - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    now = cost(a);
    while (better) { better = false; for (i = 0; i < n; i++) for (j = i + 1; j < k; j++) { t = a[i]; a[i] = a[j]; a[j] = t; was = cost(a); if (was < now - 1e-12) { now = was; better = true; } else { t = a[i]; a[i] = a[j]; a[j] = t; } } }
    if (!best || now < best.cost - 1e-12) best = { cost: now, a: a.slice(0, n) };
  }
  return best.a;
}
function buildBoard() {
  var b = $('#board'), p = G.puz, n = p.n, pal = C.theme.palette, h = '';
  b.style.setProperty('--n', n);
  /* lines between squares: faint between squares of one region, darker between different regions.
     Each square draws its own side, so a region border is two thin lines side by side. */
  var tint = regionColors(p), light = inkRgb(.28), dark = inkRgb(.58);
  for (var r = 0; r < n; r++) {
    for (var c = 0; c < n; c++) {
      var g = p.reg[r][c], sh = [];
      [[-1, 0, 'top'], [1, 0, 'bottom'], [0, -1, 'left'], [0, 1, 'right']].forEach(function (d) {
        var rr = r + d[0], cc = c + d[1];
        if (rr < 0 || cc < 0 || rr >= n || cc >= n) return;   /* the outer frame draws the board edge */
        var diff = p.reg[rr][cc] !== g, w = diff ? .75 : .5, x = d[2] === 'left' ? w : d[2] === 'right' ? -w : 0, y = d[2] === 'top' ? w : d[2] === 'bottom' ? -w : 0;
        sh.push('inset ' + x + 'px ' + y + 'px 0 0 ' + (diff ? dark : light));
      });
      var st = 'background-color:' + pal[tint[g]] + ';box-shadow:' + (sh.join(',') || 'none');
      h += '<div class="cell p' + (tint[g] % 10 + 1) + '" data-i="' + (r * n + c) + '" style="' + st + '"></div>';
    }
  }
  b.innerHTML = h;
  for (var i = 0; i < n * n; i++) paintCell(i);
}
function cellEl(i) { return $('#board').children[i]; }
function paintCell(i) {
  var e = cellEl(i), s = G.cells[i], n = G.puz.n;
  e.classList.toggle('locked', !!G.locked[i]);
  if (s === 0) e.innerHTML = '';
  else if (s === 1) e.innerHTML = '<span class="x"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 4.5L19.5 19.5M19.5 4.5L4.5 19.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg></span>'
  else if (s === 3) e.innerHTML = '<span class="x auto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 4.5L19.5 19.5M19.5 4.5L4.5 19.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg></span>'
  else if (s === 4) e.innerHTML = '<span class="x bad"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 4.5L19.5 19.5M19.5 4.5L4.5 19.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg></span>'
  else e.innerHTML = '<div class="cat">' + catHtml(catForRegion(G.puz.reg[Math.floor(i / n)][i % n])) + '</div>';
}
function repaintAll() { for (var i = 0; i < G.cells.length; i++) paintCell(i); }
function anim(i, cls) { var e = cellEl(i); e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
var COMBO_WORDS = C.text.combo;
function cellCenter(i) { var r = cellEl(i).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
function fxBurst(i, combo) {
  var c = cellCenter(i), set = ['✨', '⭐', '💖', '🪙', '🐾', '✨', '🪙', '⭐'], cnt = 12 + Math.min(12, combo * 2), k, all = document.createElement('div');
  for (k = 0; k < cnt; k++) {
    var a = Math.random() * Math.PI * 2, d = 45 + Math.random() * (70 + combo * 9), sp = document.createElement('span');
    sp.className = 'fx'; sp.textContent = set[k % set.length];
    sp.style.left = c.x + 'px'; sp.style.top = c.y + 'px'; sp.style.fontSize = (16 + Math.random() * 16) + 'px';
    sp.style.setProperty('--dx', Math.cos(a) * d + 'px'); sp.style.setProperty('--dy', Math.sin(a) * d + 'px');
    all.appendChild(sp);
  }
  var ring = document.createElement('span');
  ring.className = 'ring'; ring.style.left = c.x + 'px'; ring.style.top = c.y + 'px'; ring.style.setProperty('--c', candy(combo + 1));
  all.appendChild(ring); document.body.appendChild(all);
  setTimeout(function () { all.remove(); }, 950);
}
/* light up the squares a critter rules out. The page is measured once for the whole board, not once per square. */
var glowNo = 0;
function sweepFx(i) {
  var n = G.puz.n, r = Math.floor(i / n), c = i % n, g = G.puz.reg[r][c], b = $('#board'), lit = [], no = ++glowNo;
  for (var j = 0; j < n * n; j++) {
    var y = Math.floor(j / n), x = j % n;
    if (j === i || !(y === r || x === c || G.puz.reg[y][x] === g)) continue;
    var el = b.children[j];
    el.classList.remove('glow'); el.glowNo = no;
    el.style.setProperty('--d', Math.min(420, (Math.abs(y - r) + Math.abs(x - c)) * 32) + 'ms');
    lit.push(el);
  }
  void b.offsetWidth;
  lit.forEach(function (e) { e.classList.add('glow'); });
  setTimeout(function () { lit.forEach(function (e) { if (e.glowNo === no) e.classList.remove('glow'); }); }, 1100);
}
function frameFx(cls) { var f = $('.frame'); f.classList.remove('pulse', 'shakeb'); void f.offsetWidth; f.classList.add(cls); }
function comboPop(n) {
  if (n < 2) return;
  var d = document.createElement('div');
  d.className = 'combo-pop'; d.style.setProperty('--c', candy(n));
  d.innerHTML = esc(COMBO_WORDS[Math.min(n, COMBO_WORDS.length - 1)]) + '<small>x' + n + ' combo</small>';
  $('.frame').appendChild(d); setTimeout(function () { d.remove(); }, 1050);
}
function screenFlash() { var f = document.createElement('div'); f.className = 'screenflash'; document.body.appendChild(f); setTimeout(function () { f.remove(); }, 750); }
/* cannons(inFinale): paper confetti from both sides. On a milestone screen it goes behind the words and buttons. */
function cannons(inFinale) {
  var cols = C.theme.candy || ['#ff7eb6', '#ffd84d', '#3ddbc0', '#58c9ff', '#a07bff'];
  for (var side = 0; side < 2; side++) for (var k = 0; k < 40; k++) {
    var p = document.createElement('span'); p.className = 'piece' + (inFinale ? ' fin' : '');
    p.style.background = cols[(k + side) % cols.length];
    p.style.left = (side ? 97 : 3) + 'vw'; p.style.top = '78vh';
    p.style.setProperty('--dx', (side ? -1 : 1) * (60 + Math.random() * 190) + 'px');
    p.style.setProperty('--dy', -(260 + Math.random() * 380) + 'px');
    p.style.animationDelay = (Math.random() * .25) + 's';
    (inFinale ? $('#finale') : document.body).appendChild(p);
    setTimeout((function (x) { return function () { x.remove(); }; })(p), 3000);
  }
}
/* the game marks the squares a cat rules out. Recomputed from the cats on the board, so removing a cat removes only its marks. */
function recomputeAuto() {
  var n = G.puz.n, want = {}, i, changed = [];
  if (S.auto) {
    for (i = 0; i < G.cells.length; i++) if (G.cells[i] === 2) {
      Engine.blockedBy(n, G.puz.reg, Math.floor(i / n), i % n, ALLOW_DIAG).forEach(function (j) { want[j] = 1; });
    }
  }
  for (i = 0; i < G.cells.length; i++) {
    var s = G.cells[i];
    if (s === 3 && !want[i]) { G.cells[i] = 0; changed.push(i); }
    else if (s === 0 && want[i]) { G.cells[i] = 3; changed.push(i); }
  }
  changed.forEach(paintCell);
}

/* what the crowd on this board is mostly made of: one kind, or several when it is a tie */
function crowd() {
  if (G.crowd) return G.crowd;
  var L = C.icons.lives || {}, n = {}, top = 0, k;
  for (var g = 0; g < G.puz.n; g++) { var c = catForRegion(g); k = c.tier === 'party' && partyFor(G.kind, G.id) ? 'party' : c.kind; if (c !== OLLIE && L[k]) top = Math.max(top, n[k] = (n[k] || 0) + num((C.icons.livesWeight || {})[k], 1)); }
  G.crowd = []; for (k in L) if (n[k] === top && top) G.crowd.push(k);
  return G.crowd;
}
function lifeIcon(i) { var w = crowd(); return w.length ? C.icons.lives[w[i % w.length]] : C.icons.life; }
function loseTitle() { var w = crowd(), T = C.text.loseTitles || {}; return (w.length > 1 ? T.mix : T[w[0]]) || C.text.loseTitle; }
function updateStatus() {
  var lv = $('#lives');
  if (C.rules.lives > 0) {
    var h = '';
    for (var i = 0; i < C.rules.lives; i++) h += '<span class="' + (i < G.lives ? '' : 'lost') + '">' + esc(lifeIcon(i)) + '</span>';
    lv.innerHTML = h;
  } else lv.innerHTML = '';
}
function hintsLeft() { return G.preview ? G.look : S.pile; }
function updateHintBadge() {
  var b = $('#hintBadge'), n = hintsLeft();
  if (b) { b.textContent = n; b.style.display = n > 0 ? '' : 'none'; }
  $('#btnHint').style.opacity = n > 0 ? 1 : .5;
}

function applyWrong() {
  if (!G.wrong) { G.wrong = []; for (var i = 0; i < G.cells.length; i++) if (G.cells[i] === 4) G.wrong.push(i); }
  G.wrong.forEach(function (i) { if (G.cells[i] !== 2) { G.cells[i] = 4; if (typeof paintCell === 'function' && $('#board').children[i]) paintCell(i); } });
}
function snapshot() { G.history.push(new Uint8Array(G.cells)); if (G.history.length > 300) G.history.shift(); }
function undo() {
  if (!G || G.over || !G.history.length) return;
  G.cells = G.history.pop(); G.pendingTap = {};
  applyWrong(); recomputeAuto(); repaintAll(); saveCur(); sfx.undo();
  say('undo', 'ok', 0.5);
}

/* tapping */
function onCell(i) {
  if (!G || G.over || G.locked[i]) return;
  actx(); lastAct = Date.now();
  if (G.cells[i] === 4) { sfx.bad(); anim(i, 'shake'); return; }
  /* the first tap acts at once: an empty square gets an X, an X comes off. A quick second tap on the same
     square (within doubleTapMs) puts that square back as it was and makes a critter try instead. */
  var now = Date.now(), last = G.pendingTap, win = C.rules.doubleTapMs || 450;
  /* a second tap this soon is a finger bounce, not a double tap: the two count as one */
  if (last.i === i && now - last.t < (C.rules.doubleTapGuardMs || 100)) return;
  if (G.cells[i] === 2) { sfx.tap(); return; }
  if (last.i === i && last.marked && now - last.t < win) {
    G.pendingTap = {};
    G.cells[i] = last.prev; G.history.pop(); paintCell(i); recomputeAuto();
    tryCat(i);
    return;
  }
  if (G.cells[i] === 1) { setState(i, 0); G.pendingTap = { i: i, t: now, marked: true, prev: 1 }; return; }
  var prev = G.cells[i];
  setState(i, 1);
  G.pendingTap = { i: i, t: now, marked: true, prev: prev };
  return;
}
function setState(i, v) {
  snapshot();
  var was = G.cells[i];
  G.cells[i] = v; paintCell(i); recomputeAuto();
  if (v === 1) {
    sfx.mark();
    say('mark', 'ok', 0.12);
    owedOnMark(i);
  }
  else if (was === 1 && v === 0) sfx.unmark();
  saveCur();
}
function isRight(i) { var n = G.puz.n; return G.puz.sol[Math.floor(i / n)] === i % n; }
function tryCat(i, free) {
  snapshot();
  if (isRight(i)) {
    var ollieNow = false;
    G.cells[i] = 2;
    if (G.ollie === -2) {
      var placed = 0; for (var pc = 0; pc < G.cells.length; pc++) if (G.cells[pc] === 2) placed++;
      /* a surprise: never the first cat on the board and never the last one */
      if (placed >= 2 && placed < G.puz.n) { G.ollie = G.puz.reg[Math.floor(i / G.puz.n)][i % G.puz.n]; ollieNow = true; }
    }
    paintCell(i);
    G.credit = G.credit || {};
    var first = !G.credit[i]; G.credit[i] = 1;
    if (first && !free) G.combo++;
    var combo = Math.max(1, G.combo);
    if (first) {
      sfx.cat(catForRegion(G.puz.reg[Math.floor(i / G.puz.n)][i % G.puz.n]), combo);
      fxBurst(i, combo); sweepFx(i); frameFx('pulse'); comboPop(G.combo);
    } else { sfx.tap(); blip(660, 880, .08, 'triangle', .06); }
    recomputeAuto();
    if (free) anim(i, 'flash');
    saveCur();
    if (first && !placeSay(i) && !free) say('place', 'ok', 0.4);
    if (first) meet(catForRegion(G.puz.reg[Math.floor(i / G.puz.n)][i % G.puz.n]));
    if (first && G.owed) saveCur();
    if (ollieNow) ollieSay();
    checkWin();
  } else {
    G.cells[i] = 4; (G.wrong = G.wrong || []).push(i); paintCell(i); anim(i, 'shake'); sfx.bad(true); frameFx('shakeb');
    G.mistakes++; G.combo = 0; recomputeAuto();
    if (!(C.rules.lives === 1 || (C.rules.lives > 0 && G.lives <= 1)) && gagSay()) { /* the gag has the bubble */ } else if (!owedSay('bad')) say('wrong', 'bad');
    if (C.rules.lives > 0) { G.lives--; updateStatus(); if (G.lives <= 0) { lose(); return; } }
    saveCur();
  }
}
function useHint() {
  if (!G || G.over || hintsLeft() <= 0) return;
  actx();
  var n = G.puz.n, has = {}, i;
  for (i = 0; i < G.cells.length; i++) if (G.cells[i] === 2) has[G.puz.reg[Math.floor(i / n)][i % n]] = 1;
  var best = -1, bs = 999;
  for (var g = 0; g < n; g++) if (!has[g] && G.puz.sizes[g] < bs) { bs = G.puz.sizes[g]; best = g; }
  if (best < 0) return;
  for (var r = 0; r < n; r++) if (G.puz.reg[r][G.puz.sol[r]] === best) { i = r * n + G.puz.sol[r]; break; }
  if (G.preview) G.look--; else { S.pile--; persist(); }
  G.hintsUsed++; updateHintBadge(); sfx.hint();
  say('hint');
  tryCat(i, true);
}
function checkWin() {
  var n = G.puz.n, c = 0;
  for (var i = 0; i < G.cells.length; i++) if (G.cells[i] === 2 && isRight(i)) c++;
  if (c === n) win();
}

/* win and lose */
function stars() { return Math.max(1, 3 - (G.mistakes > 0 ? 1 : 0) - (G.hintsUsed > 0 ? 1 : 0)); }
function win() {
  pauseTimer(); G.over = true;
  var t = Math.round(elapsed()), st = stars(), msg = '', img = '', isLast = false, nextLabel = '';
  streakWon = 0; rescueWon = paradeWon = chaseWon = false; fetchWon = -1;
  if (G.preview) { isLast = !!finaleDef(G.id + 1); nextLabel = isLast ? C.finale.buttonLabel : 'OK'; }
  else {
  if (st === 3) S.pile++;
  persist();
  var cat = C.cats[(G.kind === 'level' ? G.id : dayNumber(G.id)) % C.cats.length];
  if (G.kind === 'level') {
    var lv = levelCfg(G.id); msg = lv.message; img = lv.image;
    var prev = S.done[G.id];
    fetchWon = fetchDue(G.id);
    if (!prev || st > prev.stars || (st === prev.stars && t < prev.t)) S.done[G.id] = { t: t, stars: Math.max(st, prev ? prev.stars : 0) };
    if (!prev && miniFor(G.id + 1)) S.miniDue = miniFor(G.id + 1).id;   /* saved, so it still comes if the game is closed first */
    if (!prev && C.rescue.every > 0 && (G.id + 1) % C.rescue.every === 0) { rescueWon = true; S.rescues++; }
    isLast = !!finaleDef(G.id + 1) && !(S.opened || {})[G.id + 1];   /* a present is only a present once */
    nextLabel = isLast ? (finaleDef(G.id + 1).buttonLabel || C.finale.buttonLabel) : C.text.next;
  } else {
    var ms = C.daily.messages && C.daily.messages.length ? C.daily.messages : [''];
    msg = ms[dayNumber(G.id) % ms.length];
    streakWon = S.daily[G.id] ? 0 : 1;
    S.daily[G.id] = { t: t, stars: st };
    var run = streak(); streakWon = streakWon && C.streak.every > 0 && run > 0 && run % C.streak.every === 0 ? run : 0;
    if (streakWon) giveGift(streakGift(run));
  }
  S.hot = st === 3 ? (S.hot || 0) + 1 : 0;
  chaseWon = chaseDue();
  paradeWon = C.parade.every > 0 && S.hot > 0 && S.hot % C.parade.every === 0;
  setSlot(G.kind, null); persist(); backup();
  }
  var starsH = '';
  for (var sk = 0; sk < 3; sk++) starsH += '<span class="st' + (sk < st ? '' : ' off') + '" style="--d:' + (0.45 + sk * 0.35) + 's">★</span>';
  var wt = (C.text.winTitles && C.text.winTitles[st - 1]) || C.text.winTitle;
  var h = '<h2>' + esc(wt) + '</h2><div class="stars">' + starsH + '</div>';
  if (img) h += '<img class="winpic" src="' + esc(img) + '" alt="">';
  if (msg) h += '<p>' + swrap(msg) + '</p>';
  if (hostOn) {
    /* one speaker, one line */
    var all = C.casting.enabled && C.casting.everyoneSpeaks;
    var spk = rareSpeaker('win') || (all && !FORCE ? silentWin() : eggRoll() || castWin()) || speak('win'); winWho = spk && (spk.voice || spk.name);
    if (spk) h += polaroid(spk.face(), spk.name) + '<div class="bubble up">' + swrap(spk.t) + '</div>';
  } else {
    h += '<div class="catpic">' + catHtml(cat) + '</div><p class="meta">' + esc(C.text.celebrate.replace('{name}', cat.name)) + (cat.line ? '<br>' + esc(cat.line) : '') + '</p>';
  }
  if (G.kind === 'level') {
    h += '<button class="btn" id="winNext">' + esc(nextLabel) + '</button><div class="winrow"><button class="btn alt" id="winRedo">Redo level</button><button class="btn alt" id="winLevels">All levels</button></div>';
  } else {
    h += '<button class="btn" id="winHome">OK</button>';
  }
  $('#winSheet').innerHTML = h;
  sfx.win(); cannons(); screenFlash(); frameFx('pulse');
  var game = G;
  setTimeout(function () {
    if (G !== game || current !== 'game') return;   /* the player moved on */
    openOv('ovWin'); confetti('win'); bindWin(isLast); if (winWho) meow(winWho);
    for (var dk = 0; dk < st; dk++) setTimeout((function (q) { return function () { sfx.ding(q); }; })(dk), 560 + dk * 350);
  }, 2200);  /* long enough to read the host's reaction to the last square */
  if (G.kind === 'level') {
    var nextIdx = G.id + 1;
    setTimeout(function () { var nl2 = levelCfg(nextIdx); try { getPuzzle('L' + nextIdx, nl2.size, { starter: nl2.starter, maxTier: nl2.maxTier }); } catch (e) { } }, 900);
  }
}
function bindWin(isLast) {
  var nx = $('#winNext'), lv = $('#winLevels'), hm = $('#winHome'), rd = $('#winRedo');
  /* presents and parades come between the popup and wherever the player goes next */
  if (rd) rd.onclick = function () { var id = G.id; closeOv('ovWin'); celebrate(true, function () { startLevel(id); }); };
  if (nx) nx.onclick = function () {
    var id = G.id, look = G.preview; closeOv('ovWin');
    if (isLast) { celebrate(false, function () { openFinale(id + 1, !look); }); return; }
    celebrate(true, function () { if (look) show('home'); else startLevel(id + 1); });
  };
  if (lv) lv.onclick = function () { closeOv('ovWin'); celebrate(true, function () { show('levels'); }); };
  if (hm) hm.onclick = function () { closeOv('ovWin'); celebrate(true, function () { show('home'); }); };
}
function lose() {
  pauseTimer(); G.over = true; if (!previewing) S.hot = 0; setSlot(G.kind, null); persist(); sfx.lose();
  $('#loseSheet').innerHTML = '<h2>' + esc(loseTitle()) + '</h2>' + (hostOn ? (function () { var sl = rareSpeaker('lose') || eggRoll() || speak('lose'); loseWho = sl && (sl.voice || sl.name); return sl ? '<div class="catpic wobble" style="width:120px;height:120px">' + sl.face() + '</div><div style="margin:2px 0 8px">' + nameTag(sl) + '</div><div class="bubble up">' + swrap(sl.t) + '</div>' : ''; })() : '') + (C.text.loseText ? '<p>' + esc(C.text.loseText) + '</p>' : '') +
    '<div class="loserow"><button class="btn" id="loseRetry">' + esc(C.text.retry) + '</button>' + (S.rescues > 0 && C.rescue.every > 0 ? '<button class="btn sky" id="loseRescue">' + esc(C.rescue.icon + ' ' + C.rescue.label) + '<span class="badge">' + S.rescues + '</span></button>' : '') + '</div><button class="btn alt" id="loseBack">' + esc(C.text.backToLevels) + '</button>';
  var game = G;
  setTimeout(function () {
    if (G !== game || current !== 'game') return;
    openOv('ovLose'); if (loseWho) meow(loseWho, true);
    $('#loseRetry').onclick = function () { closeOv('ovLose'); restartCurrent(); };
    if ($('#loseRescue')) $('#loseRescue').onclick = useRescue;
    $('#loseBack').onclick = function () { closeOv('ovLose'); show(G.kind === 'level' ? 'levels' : 'home'); };
  }, 350);
}
/* one life back, and the round goes on from where it stopped. The slips still count against the stars. */
function useRescue() {
  if (!G || !G.over || !(S.rescues > 0)) return;
  if (!previewing) S.rescues--;
  G.over = false; G.lives = 1; G.history = []; G.pendingTap = {};
  closeOv('ovLose'); updateStatus(); saveCur(); persist(); backup(); sfx.hint(); frameFx('pulse');
  var u = C.rescue.used, p = u[Math.floor(Math.random() * u.length)];
  if (hostOn && p) { showSay({ name: p.name, t: p.line, voice: p.art, isRue: p.art === HOST_ART, face: function () { return art(p.art, true); } }, 'back', 'ok'); G.hold = Date.now() + 4000; meow(p.art); }
}
function restartCurrent() {
  if (G.kind === 'level') startLevel(G.id); else startDaily(G.id);
}
/* confetti(inFinale, count): falling icons. inFinale is true on a milestone screen, 'win' on the win popup, 'note' on a note. */
function confetti(inFinale, count, pieces) {
  var set = pieces && pieces.length ? pieces : C.icons.confetti && C.icons.confetti.length ? C.icons.confetti : ['✨'];
  for (var i = 0; i < (count || 30); i++) {
    var s = document.createElement('span');
    s.className = 'confetti' + (inFinale ? ' fin' : ''); s.textContent = set[i % set.length];
    s.style.left = (Math.random() * 100) + 'vw';
    s.style.animationDuration = (2 + Math.random() * 2.2) + 's';
    s.style.animationDelay = (Math.random() * .6) + 's';
    (inFinale === true ? $('#finale') : inFinale === 'win' ? $('#ovWin') : inFinale === 'note' ? $('#ovNote') : inFinale === 'parade' ? $('#ovParade') : document.body).appendChild(s);
    setTimeout((function (x) { return function () { x.remove(); }; })(s), 5200);
  }
}

/* ================= mini games (optional: config minis, drawn by the game's minis.js) ================= */
function minis() { return C.minis.every > 0 && window.MINIS ? (C.minis.list || []).filter(function (m) { return typeof window.MINIS[m.id] === 'function'; }) : []; }
function miniById(id) { return minis().filter(function (m) { return m.id === id; })[0]; }
/* they take turns every N levels. `from` puts a game on a cycle of its own that starts on that level: games with the same `from` take turns with each other. */
function miniFor(n) {
  var e = C.minis.every, hit = null, seen = {};
  minis().forEach(function (m, i, all) {
    var f = m.from || e; if (hit || seen[f]) return; seen[f] = 1;
    var l = all.filter(function (o) { return (o.from || e) === f; }); if (n >= f && (n - f) % e === 0) hit = l[(n - f) / e % l.length];
  });
  return hit;
}
/* what a mini game may use: faces, names, voices and sounds, all following the Sound setting */
var KIT = {
  art: art, voice: function (who) { meow(who); },
  name: function (id) { return (C.cats.filter(function (c) { return c.art === id; })[0] || {}).name || id; },
  sfx: {
    tap: function () { blip(520, 760, .06, 'sine', .06); }, step: function () { blip(170, 110, .06, 'triangle', .12); },
    good: function (k) { bell(PENTA[Math.min(k || 0, PENTA.length - 1)], 0, .15); }, bad: function () { sfx.bad(); }, win: function () { sfx.win(); },
    ring: function () { bell(1320, 0, .12); bell(1320, .14, .1); },
    crash: function () {
      if (!S.sound) return; var a = actx(); if (!a) return; SND.played++;
      var n = Math.floor(a.sampleRate * .7), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0), s = a.createBufferSource(), g = a.createGain();
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 5);
      s.buffer = b; g.gain.value = .22; s.connect(g); g.connect(a.destination); s.start();
      [1800, 2400, 1500, 2900].forEach(function (f, k) { blip(f, f * .9, .16, 'triangle', .05, .1 + k * .07); });
    }
  }
};
/* look: true is a preview with the test hash, which saves and gives nothing */
function miniAsk(m, after, look) {
  if (!look) { S.minis = S.minis || {}; S.minis[m.id] = S.minis[m.id] || 1; persist(); }
  openNote({ title: m.title, art: m.art, name: m.name, text: m.ask, button: m.button }, 0, null, null, function () { openMini(m, after, look); });
  meow(m.art);
}
function openMini(m, after, look) {
  var ov = $('#ovMini');
  function leave() { closeOv('ovMini'); ov.innerHTML = ''; if (after) after(); else { if (current === 'album') renderAlbum(); applyUpdate(); } }
  function play() { ov.innerHTML = '<div class="ministage"></div>'; window.MINIS[m.id](ov.firstChild, KIT, function (r) { if (r) finish(r); else leave(); }); }
  function finish(r) {
    var won = m.gift && r.stars >= 2 && !look && (S.minis || {})[m.id] !== 2, h = '';
    if (won) { S.minis = S.minis || {}; S.minis[m.id] = 2; giveGift(m.gift); persist(); backup(); if (G && $('#hintBadge')) updateHintBadge(); }
    for (var i = 1; i <= 3; i++) h += '<svg viewBox="0 0 24 24"><path d="M12 1.800l3.100 6.500 7.100.900-5.200 4.900 1.300 7L12 17.700 5.700 21.100l1.300-7L1.800 9.200l7.100-.900z" fill="' + (i <= r.stars ? '#f2bd4e' : '#46325c') + '" stroke="#130b1c" stroke-width="1.500" stroke-linejoin="round"/></svg>';
    ov.innerHTML = '<div class="miniend"><div class="face">' + art(r.who, true) + '</div><h2>' + esc(r.head) + '</h2><div class="ministars" role="img" aria-label="' + r.stars + ' of 3 stars">' + h + '</div><p class="says">' + swrap(r.line) + '</p><ul>' +
      (r.facts || []).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + (m.gift && r.stars < 2 && (look || (S.minis || {})[m.id] !== 2) ? '<li>' + esc(C.minis.short) + '</li>' : '') + '</ul>' + (won ? giftHtml(m.gift) : '') +
      '<div class="row"><button class="btn alt" id="miniAgain">' + esc(C.minis.again) + '</button><button class="btn" id="miniDone">' + esc(C.minis.done) + '</button></div></div>';
    sfx.win(); meow(r.who); if (r.stars > 1) confetti('mini', 0);
    $('#miniAgain').onclick = play; $('#miniDone').onclick = leave;
  }
  openOv('ovMini'); play();
}

/* ================= fetch (optional: config fetch) ================= */
/* one level in each block of N is picked for it, never near the block's end where the milestones are. Once that level is
   passed, a won level brings the fetcher in until the game has been finished. */
function fetchDue(i) {
  var f = C.fetch; if (!(f.every > 0)) return -1;
  var b = Math.floor(i / f.every), at = b * f.every + Math.floor(f.every * (.1 + .8 * Engine.rng(Engine.hashString(C.seed + '|fetch|' + b))()));
  return i >= at && !(S.fetched || {})[b] ? b : -1;
}
/* block -1 is a look with the test hash: it gives nothing */
function fetchAsk(block, after) {
  var f = C.fetch;
  openNote({ title: f.title, art: f.asker || f.art, name: f.name, text: f.ask, button: f.button }, 0, null, null, function () { openFetch(block, after); });
  meow(f.art);
}
function openFetch(block, after) {
  var f = C.fetch, A = CR.fetch || {}, ov = $('#ovFetch'), goal = Math.max(1, f.goal);
  var box = function (inner) { return '<svg viewBox="0 0 100 100" style="overflow:visible" aria-hidden="true">' + (inner || '') + '</svg>'; };
  ov.innerHTML = '<div class="ftop"><span>' + esc(f.title) + '</span><span id="fScore"></span></div><div id="fHall">' +
    '<svg class="bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + (A.hall || '') + '</svg>' +
    '<div id="fSay"></div><div class="fthing" id="fDog"></div><div class="fthing" id="fToy"></div></div>' +
    '<p id="fNote"></p><button class="btn alt" id="fLeave"></button>';
  var hall = $('#fHall'), dog = $('#fDog'), toy = $('#fToy'), alive = true;
  dog.innerHTML = art(f.art, true); toy.innerHTML = box(A.toy);
  if (A.mouth && dog.firstChild) dog.firstChild.insertAdjacentHTML('beforeend', '<g class="fmouth" style="display:none">' + A.mouth + '</g>');
  var mouth = dog.querySelector('.fmouth'), SIT = { z: .28, x: -.55 };
  var o = { z: SIT.z, x: SIT.x }, b = { z: 0, x: 0 }, busy = false, drag = null, score = 0;
  function say(k) { var a = (f.lines || {})[k] || []; if (a.length) $('#fSay').textContent = a[Math.floor(Math.random() * a.length)]; }
  function hold(on) { if (mouth) { mouth.style.display = on ? '' : 'none'; toy.classList.toggle('hidden', on); } }
  /* z: 0 is at your feet, 1 is the far end. x: -1 left, 1 right. lift raises it off the floor. */
  function place(el, z, x, lift, rot) {
    var w = hall.clientWidth, h = hall.clientHeight, n = el.offsetWidth;
    el.style.left = (w / 2 + x * w * .34 * (1 - .55 * z) - n / 2) + 'px'; el.style.top = (h * (.97 - .47 * z) - n - (lift || 0)) + 'px';
    el.style.transform = 'scale(' + (1 - .68 * z) + ') rotate(' + (rot || 0) + 'deg)';
  }
  function tween(ms, step, then) {
    var t0 = null;
    requestAnimationFrame(function tick(t) {
      if (!alive) return;
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / ms); step(k);
      if (k < 1) requestAnimationFrame(tick); else if (then) then();
    });
  }
  function draw() { place(dog, o.z, o.x); place(toy, b.z, b.x); }
  function hud() { $('#fScore').textContent = score + ' / ' + goal; }
  function run(to, ms, then) {
    var from = { z: o.z, x: o.x };
    tween(ms, function (k) {
      o.z = from.z + (to.z - from.z) * k; o.x = from.x + (to.x - from.x) * k;
      place(dog, o.z, o.x, Math.abs(Math.sin(k * Math.PI * 6)) * 18 * (1 - .68 * o.z), Math.sin(k * Math.PI * 12) * 6);
    }, then);
  }
  function leave() {
    alive = false; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    closeOv('ovFetch'); ov.innerHTML = ''; if (after) after(); else applyUpdate();
  }
  function win() {
    var parts = [], g = f.gift || {};
    busy = true; say('done');
    if (g.hints) parts.push('+' + g.hints + ' hint' + (g.hints > 1 ? 's' : '') + ' ' + C.icons.hint);
    if (g.rescues) parts.push('+' + g.rescues + ' rescue' + (g.rescues > 1 ? 's' : '') + ' ' + C.rescue.icon);
    if (block >= 0) { S.fetched = S.fetched || {}; if (!S.fetched[block]) { S.fetched[block] = 1; giveGift(g); persist(); backup(); if (G && $('#hintBadge')) updateHintBadge(); } }
    $('#fNote').textContent = parts.length ? f.prize + ' ' + parts.join(' and ') + '!' : '';
    $('#fLeave').textContent = f.done; $('#fLeave').classList.remove('alt'); sfx.win(); confetti('fetch', 0);
  }
  function toss(power, side) {
    busy = true; say('throw'); $('#fNote').textContent = '';
    var z = .25 + .7 * power, x = Math.max(-1, Math.min(1, side)) * .8, from = { z: b.z, x: b.x, lift: b.lift || 0 };
    tween(750, function (k) {
      b.z = from.z + (z - from.z) * k; b.x = from.x + (x - from.x) * k;
      place(toy, b.z, b.x, from.lift * (1 - k) + Math.sin(k * Math.PI) * hall.clientHeight * .28, k * 720);
    }, function () {
      b = { z: z, x: x }; toy.style.zIndex = 1; /* it flew over the dog; on the floor the dog runs across the top of it */
      run(b, 500 + 700 * z, function () {
        say('fetch'); hold(true);
        run({ z: .06, x: -.2 }, 600 + 800 * z, function () {
          hold(false); toy.style.zIndex = ''; score++; hud(); meow(f.art); b = { z: 0, x: 0 }; draw(); busy = false;
          if (score >= goal) win(); else say('back'); run(SIT, 500);
        });
      });
    });
  }
  toy.addEventListener('pointerdown', function (e) {
    if (busy) return;
    e.preventDefault(); actx(); try { toy.setPointerCapture(e.pointerId); } catch (err) { }
    drag = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
  });
  function move(e) {
    if (!drag) return;
    drag.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (drag.length > 30) drag.splice(1, 1);
    var r = hall.getBoundingClientRect(), n = toy.offsetWidth;
    toy.style.left = (e.clientX - r.left - n / 2) + 'px'; toy.style.top = (e.clientY - r.top - n / 2) + 'px'; toy.style.transform = 'scale(1)';
  }
  function up(e) {
    if (!drag) return;
    var first = drag[0], now = performance.now(), recent = drag.filter(function (p) { return now - p.t < 160; })[0] || drag[drag.length - 1];
    drag = null;
    var r = hall.getBoundingClientRect(), rise = first.y - e.clientY, speed = Math.max(0, (recent.y - e.clientY) / Math.max(40, now - recent.t));
    if (e.type === 'pointercancel' || rise < r.height * .08) { b = { z: 0, x: 0 }; draw(); say('short'); return; }
    var power = Math.max(0, Math.min(1, rise / (r.height * .7) * .5 + speed / 2.2 * .5)), x = (e.clientX - r.left) / r.width * 2 - 1;
    b = { z: 0, x: x / .68, lift: Math.max(0, r.height * .97 - (e.clientY - r.top) - toy.offsetWidth / 2) };
    toss(power, x + (e.clientX - first.x) / r.width);
  }
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  $('#fLeave').textContent = f.later; $('#fLeave').onclick = leave;
  $('#fNote').textContent = f.note;
  openOv('ovFetch'); hud(); draw(); say('start');
}

/* ================= special events: notes, streaks, the parade, the takeover ================= */
var noteOpen = null, streakWon = 0, rescueWon = false, paradeWon = false, chaseWon = false, fetchWon = -1;
function streakGift(n) { var g = C.streak.gifts || []; return g.length ? g[(n / C.streak.every - 1) % g.length] : null; }
function giveGift(g) { if (!g) return; S.pile += g.hints || 0; S.rescues = (S.rescues || 0) + (g.rescues || 0); }
function giftHtml(g) {
  if (!g) return '';
  var a = []; if (g.hints) a.push('+' + g.hints + ' hint' + (g.hints > 1 ? 's' : '') + ' ' + C.icons.hint); if (g.rescues) a.push('+' + g.rescues + ' rescue' + (g.rescues > 1 ? 's' : '') + ' ' + C.rescue.icon);
  return '<div class="gift">' + a.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>';
}
/* what is due after a win, one thing at a time, then next(). all = false leaves the rescue for after the milestone screen. */
function celebrate(all, next) {
  if (paradeWon) { paradeWon = false; openParade(S.hot, function () { celebrate(all, next); }); return; }
  if (chaseWon) { chaseWon = false; openChase(function () { celebrate(all, next); }); return; }
  if (all && S.albumDue) { albumEnd(function () { celebrate(all, next); }); return; }
  if (all && fetchWon >= 0) { var fb = fetchWon; fetchWon = -1; fetchAsk(fb, function () { celebrate(all, next); }); return; }
  if (all && S.miniDue) { var mg = miniById(S.miniDue); delete S.miniDue; persist(); if (mg) { miniAsk(mg, function () { celebrate(all, next); }); return; } }
  if (all && rescueWon) { rescueWon = false; rescueNote(function () { celebrate(all, next); }); return; }
  if (all && streakWon) { var n = streakWon; streakWon = 0; openNote(C.streak, n, null, streakGift(n), function () { celebrate(all, next); }); sfx.win(); return; }
  next();
}
/* only the popup: the win has already counted the rescue, and a look with the test hash gives nothing */
function rescueNote(after) {
  var F = C.rescue.from, k = (S.said = S.said || {}).rescue || 0, p = F[k % F.length] || {}; S.said.rescue = k + 1; persist();
  openNote({ title: C.rescue.title, art: p.art || HOST_ART, name: p.name, text: p.line || '', button: C.rescue.button }, 0, null, { rescues: 1 }, after); sfx.win();
}
/* done runs before the note closes (to save that it was seen), after runs once it has closed */
function openNote(d, n, done, gift, after) {
  var put = function (t) { if (Array.isArray(t)) t = t.length ? t[(n ? n / (C.streak.every || 1) - 1 : 0) % t.length] || t[0] : ''; return String(t || '').replace(/\{n\}/g, n || ''); };
  $('#noteSheet').innerHTML = '<h2>' + esc(put(d.title)) + '</h2>' + (d.art ? '<div class="notepic">' + art(put(d.art), true) + '</div>' : '') + (d.photo ? '<div class="snapshot"><img src="' + esc(d.photo) + '" alt="" draggable="false"></div>' : '') + (d.name ? '<span class="nm">' + esc(put(d.name)) + '</span>' : '') +
    (d.photo ? '<div class="letter">' + String(d.text || '').split('\n').map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' : '<div class="bubble up">' + swrap(put(d.text)) + '</div>') + giftHtml(gift || d.gift) + '<button class="btn" id="noteOk">' + esc(d.button || 'OK') + '</button>';
  noteOpen = d; openOv('ovNote'); confetti('note', 0, d.pieces);
  if (d.pieces) { var fall = setInterval(function () { if (noteOpen !== d) { clearInterval(fall); return; } if (!document.hidden && !resting) confetti('note', 9, d.pieces); }, 800); }
  $('#noteOk').onclick = function () { noteOpen = null; if (done) done(); closeOv('ovNote'); sfx.win(); cannons(); if (d.then) openNote(d.then, 0, null, null, after); else if (after) after(); else applyUpdate(); };
}
function mothersDay(d) { return d.getMonth() === 4 && d.getDay() === 0 && d.getDate() > 7 && d.getDate() < 15; }   /* the second Sunday of May */
function noteSeen(d) { return d.id + (d.on ? '-' + new Date().getFullYear() : ''); }
function noteDue(d) {
  var now = new Date(), day = dateKey(now);
  if ((S.seen || {})[noteSeen(d)] || (d.from && day < d.from) || (d.until && day > d.until)) return false;
  return !d.on || (d.on === 'mothersday' ? mothersDay(now) : day.slice(5) === d.on);
}
/* a note waits for the home screen, and counts as seen once its button is tapped */
function maybeNote() {
  if (current !== 'home' || noteOpen || document.querySelector('.overlay.active')) return;
  if (S.albumDue) { albumEnd(function () { maybeNote(); }); return; }
  var d = (C.notes || []).filter(noteDue)[0]; if (!d) return;
  openNote(d, 0, function () { (S.seen = S.seen || {})[noteSeen(d)] = 1; giveGift(d.gift); persist(); backup(); });
}
/* the parade: a screen of its own. Two rows of critters march past, the leader in front. */
function openParade(n, after) {
  var P = C.parade, met = C.album.enabled && after ? S.met || {} : null, crowd = seededShuffle(C.cats.filter(function (c) { return c.art !== P.lead && c.tier !== 'party' && !albumOnly(c) && (!met || met[catKey(c)]); }).map(catHtml).concat((P.extra || []).map(function (a) { return art(a, true); })), 'parade|' + n).slice(0, 24), one = crowd.length < 11, props = ['\uD83E\uDD41', '\uD83C\uDFBA', '\uD83C\uDF88', '\uD83C\uDF8A'];
  var face = function (h, i, c) { return '<span class="' + (c || '') + '" style="--i:' + i + '">' + h + '</span>'; };
  if (P.last) crowd.push(art(P.last, true));
  var row = function (list, lead) { return '<div class="lane' + (one ? ' solo' : '') + '"><div class="track">' + (lead ? face(art(P.lead || HOST_ART, true), 0, 'lead') + face('\uD83E\uDD41', 1, 'prop') : '') + list.map(function (c, i) { return face(c, i) + (i % 3 === 2 ? face(props[(i / 3 | 0) % 4], i, 'prop') : ''); }).join('') + '</div></div>'; };
  var t = P.title.replace('{n}', n), h = '', flags = '';
  t.split(' ').forEach(function (w) { h += '<b>' + w.split('').map(function (ch) { return '<span style="--c:' + candy(h.length + ch.charCodeAt(0)) + '">' + esc(ch) + '</span>'; }).join('') + '</b> '; });
  for (var i = 0; i < 11; i++) flags += '<path d="M' + (i * 40 - 16) + ' ' + (10 + Math.sin(i / 10 * Math.PI) * 26) + ' h32 l-16 34 z" fill="' + candy(i) + '" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>';
  $('#ovParade').innerHTML = '<svg class="flags" viewBox="0 0 400 76" preserveAspectRatio="none" aria-hidden="true">' + flags + '</svg><h2>' + h + '</h2><div class="cheer">' + swrap(P.text) + '</div>' + (one ? row(crowd, true) : row(crowd.slice(0, 11), true) + row(crowd.slice(11))) + '<button class="btn" id="paradeOk">' + esc(P.button) + '</button>';
  openOv('ovParade'); sfx.win(); cannons(); meow(P.lead || H.name);
  var beat = 0, drum = setInterval(function () { if (!$('#ovParade').classList.contains('active') || ++beat > 24) { clearInterval(drum); return; } blip(beat % 4 ? 180 : 120, 70, .09, 'triangle', .16); if (beat % 4 === 0) confetti('parade', 10); }, 420);
  $('#paradeOk').onclick = function () { closeOv('ovParade'); $('#ovParade').innerHTML = ''; if (after) after(); };
}
/* ---------- the album ---------- */
function meet(c) {
  if (!C.album.enabled || previewing || !c || c === OLLIE) return;
  var k = catKey(c), was = albumCount(); S.met = S.met || {}; S.met[k] = (S.met[k] || 0) + 1; persist();
  if ((C.album.done || C.album.parade) && was < C.cats.length && albumCount() === C.cats.length) S.albumDue = 1;
}
/* everybody has been found: the parade first, then the note with its gift */
function albumEnd(after) {
  var A = C.album, d = A.done, last = function () {
    if (!d) { delete S.albumDue; persist(); if (after) after(); return; }
    openNote(d, C.cats.length, function () { delete S.albumDue; giveGift(d.gift); persist(); backup(); }, null, after);
  };
  if (A.parade) openGrand(last); else last();
}
function albumCount() { var m = S.met || {}; return C.cats.filter(function (c) { return m[catKey(c)] || c.tier === 'album'; }).length; }
function renderAlbum() {
  var m = S.met || {}, groups = C.album.groups || [], n = 0, order = C.cats.map(function (c, k) { return k; }).sort(function (a, b) { return (groups.length ? 0 : (C.cats[a].tier === 'party') - (C.cats[b].tier === 'party')) || C.cats[a].name.localeCompare(C.cats[b].name); });
  $('#albumTitle').textContent = C.album.title;
  $('#albumSub').textContent = C.album.text.replace('{n}', albumCount()).replace('{all}', C.cats.length);
  $('#btnGrand').textContent = (C.album.parade || {}).replay || ''; $('#btnGrand').classList.toggle('hidden', !C.album.parade || albumCount() < C.cats.length);
  $('#btnShow').textContent = seenShow() ? seenShow().show.replay : ''; $('#btnShow').classList.toggle('hidden', !seenShow());
  [].forEach.call(document.querySelectorAll('.miniagain'), function (b) { b.remove(); });
  minis().filter(function (m) { return (S.minis || {})[m.id]; }).forEach(function (m) {
    var b = document.createElement('button'); b.className = 'btn small miniagain'; b.dataset.m = m.id; b.textContent = m.replay || m.title; b.onclick = function () { actx(); openMini(m); };
    $('#btnShow').parentNode.appendChild(b);
  });
  function snap(k) {
    var c = C.cats[k], on = m[catKey(c)] || c.tier === 'album';
    return '<button class="snap' + (on ? '' : ' unmet') + '" data-k="' + k + '" style="--r:' + [-2.5, 1.5, -1, 2.5][n++ % 4] + 'deg"><span class="ph">' + catHtml(c) + '</span><span class="cp">' + esc(on ? c.name : C.album.unknown) + '</span></button>';
  }
  function known(id) { return groups.some(function (g) { return g.id === id; }); }
  $('#albumGrid').innerHTML = groups.length ? groups.map(function (g) {
    return '<h3>' + esc(g.title) + '</h3>' + order.filter(function (k) { var id = C.cats[k].group; return g.id ? id === g.id : !id || !known(id); }).map(snap).join('');
  }).join('') : order.map(snap).join('');
  if (C.album.foot) $('#albumGrid').insertAdjacentHTML('beforeend', '<p class="foot">' + swrap(C.album.foot) + '</p>');
}
function openSnap(c) {
  var n = (S.met || {})[catKey(c)] || 0, homes = (c.places || []).map(function (p) { return (PLACES.filter(function (x) { return x.id === p; })[0] || {}).name; }).filter(Boolean);
  $('#noteSheet').innerHTML = polaroid(art((!albumOnly(c) && c.talkArt) || c.art, true), c.name) + (!albumOnly(c) && c.lines && c.lines.length ? '<div class="bubble up">' + swrap(nextLine(c)) + '</div>' : '') +
    '<p class="meta">Found ' + n + (n === 1 ? ' time' : ' times') + (homes.length ? '<br>' + esc(homes.join(', ')) : '') + '</p><button class="btn" id="noteOk">OK</button>';
  if (!hasArt(c.art)) $('#noteSheet .polaroid > div').innerHTML = catHtml(c);
  openOv('ovNote'); if (!albumOnly(c)) meow(c.art || c.name);
  $('#noteOk').onclick = function () { closeOv('ovNote'); };
}
/* ---------- the parade of everyone ---------- */
var GAP = 126;
function lineMs(t) { return 1900 + t.length * 46; }
/* who marches where. Cued critters get the slot that is in the middle of the screen when their line is said. */
function grandPlan(P) {
  var desk = P.desk.map(function (d) { return d.art; }), t = 0, script = P.script.map(function (l) { var o = { l: l, from: t }; t += lineMs(l.line); return o; });
  var cues = script.filter(function (o) { return o.l.at; }), gone = {}, units = [], used = {};
  var crew = C.cats.filter(function (c) { return desk.indexOf(c.art) < 0 && !albumOnly(c); });
  function unit(at) { return C.parties.some(function (p) { return p.id === at; }) ? crew.filter(function (c) { return c.party === at; }) : crew.filter(function (c) { return c.art === at; }); }
  cues.forEach(function (q) { q.who = unit(q.l.at); q.who.forEach(function (c) { gone[catKey(c)] = 1; }); });
  C.parties.forEach(function (p) { if (!cues.some(function (q) { return q.l.at === p.id; })) units.push(unit(p.id).filter(function (c) { return !gone[catKey(c)]; })); });
  crew.forEach(function (c) { if (!gone[catKey(c)] && !c.party) units.push([c]); });
  units = seededShuffle(units.filter(function (u) { return u.length; }), 'everybody');
  /* a group walks two by two, so it fills half as many slots */
  function wide(u) { return Math.ceil(u.length / 2); }
  var all = units.concat(cues.map(function (q) { return q.who; })), n = all.reduce(function (a, u) { return a + (u.length > 1 ? wide(u) : 1); }, 0);
  var t0 = cues[0].from + 700, t1 = cues[cues.length - 1].from + 700, step = (t1 - t0) / Math.max(1, n - 1), slots = [];
  cues.forEach(function (q, i) {
    var k = i === cues.length - 1 ? n - 1 : Math.round((q.from + 700 - t0) / step), w = q.who.length > 1 ? wide(q.who) : 1;
    if (i < cues.length - 1) k = Math.max(0, Math.min(k, n - 1 - w));
    function clear(at) { for (var j = 0; j < w; j++) if (used[at + j]) return false; return true; }
    while (k > 0 && !clear(k)) k--;
    while (!clear(k)) k++;
    for (var j = 0; j < w; j++) { used[k + j] = 1; slots[k + j] = q.who.length > 1 ? q.who.slice(j * 2, j * 2 + 2) : q.who; }
  });
  units.forEach(function (u) { var w = u.length > 1 ? wide(u) : 1; for (var j = 0; j < w; j++) { var k = 0; while (used[k]) k++; used[k] = 1; slots[k] = u.length > 1 ? u.slice(j * 2, j * 2 + 2) : u; } });
  return { script: script, slots: slots, t0: t0, t1: t1, step: step, end: t };
}
function openGrand(after) {
  var P = C.album.parade, plan = grandPlan(P), el = $('#ovParade'), at = -1, T = 0, walk = null, lock = null, over = false, beat = 0, props = ['\uD83E\uDD41', '\uD83C\uDF88', '\uD83C\uDFBA', '\uD83C\uDF89'];
  var flags = ''; for (var i = 0; i < 11; i++) flags += '<path d="M' + (i * 40 - 16) + ' ' + (10 + Math.sin(i / 10 * Math.PI) * 26) + ' h32 l-16 34 z" fill="' + candy(i) + '" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>';
  el.className = 'overlay grand';
  el.innerHTML = '<svg class="flags" viewBox="0 0 400 76" preserveAspectRatio="none" aria-hidden="true">' + flags + '</svg><h2>' + esc(P.title) + '</h2><div class="street"><div class="line">' +
    plan.slots.map(function (u, k) {
      return '<div class="slot" data-k="' + k + '" style="left:' + k * GAP + 'px">' + u.map(function (c, j) { return '<div class="walker' + (u.length > 1 || c.party ? ' small' : '') + '" style="--i:' + (k + j) + '">' + (c.talkArt ? art(c.talkArt, true) : catHtml(c)) + '</div>'; }).join('') + '<b>' + u.map(function (c) { return esc(c.name); }).join(' &amp; ') + '</b>' + (k % 4 === 2 ? '<i>' + props[(k >> 2) % 4] + '</i>' : '') + '</div>';
    }).join('') + '</div></div><div class="booth"><div class="call"></div><div class="desk">' + P.desk.map(function (d, k) { return '<div class="caster" data-k="' + k + '">' + art(d.art, true) + '<em>\uD83C\uDFA4</em></div>'; }).join('') + '<div class="table">' + P.desk.map(function (d) { return '<span>' + esc(d.name) + '</span>'; }).join('') + '</div></div></div><button class="btn alt small" id="grandSkip">' + esc(P.skip || 'Skip') + '</button>';
  openOv('ovParade'); sfx.win(); cannons();
  var line = $('#ovParade .line'), slots = [].slice.call(line.children), mid = el.clientWidth / 2 - 55;
  function x(ms) { return mid - (ms - plan.t0) / plan.step * GAP; }
  walk = line.animate([{ transform: 'translateX(' + x(0) + 'px)' }, { transform: 'translateX(' + x(plan.t1) + 'px)' }], { duration: plan.t1, easing: 'linear', fill: 'forwards' });
  /* only the few on screen are drawn */
  function near() { var c = (Math.min(plan.t1, walk.currentTime || 0) - plan.t0) / plan.step, r = Math.ceil(el.clientWidth / 2 / GAP) + 2; slots.forEach(function (s, k) { s.style.display = Math.abs(k - c) <= r ? '' : 'none'; }); }
  var tick = setInterval(function () { if (document.hidden) return; near(); beat++; blip(beat % 4 ? 170 : 115, 70, .08, 'triangle', .07); if (beat % 5 === 0) confetti('parade', 5); }, 480);
  near();
  function say(k) {
    clearTimeout(T); at = k; wake();   /* nobody is touching the phone, but this is no time to rest */
    if (k >= plan.script.length) { finish(); return; }
    var o = plan.script[k], who = -1; P.desk.forEach(function (d, j) { if (d.name === o.l.name) who = j; });
    var c = who < 0 ? C.cats.filter(function (q) { return q.name === o.l.name; })[0] : null;
    $('#ovParade .call').innerHTML = '<span class="nm' + (who === 0 ? ' rue' : '') + '">' + esc(o.l.name) + '</span><div class="bubble">' + swrap(o.l.line) + '</div>';
    $('#ovParade .call').className = 'call from' + who;
    [].forEach.call(el.querySelectorAll('.caster'), function (e, j) { e.classList.toggle('on', j === who); });
    meow(who < 0 ? (c && c.art) : P.desk[who].art);
    if (o.from >= plan.t1 - 800) { confetti('parade', 24); if (o.l.at) cannons(); }
    T = setTimeout(function () { say(k + 1); }, lineMs(o.l.line));
  }
  function hidden() { if (over) return; if (document.hidden) { clearTimeout(T); walk.pause(); } else { walk.currentTime = Math.min(plan.t1, plan.script[Math.min(at, plan.script.length - 1)].from); walk.play(); say(at); awake(); } }
  function awake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (over) l.release(); else lock = l; }).catch(function () { }); } catch (e) { } }
  function finish() { clearTimeout(T); var b = $('#grandSkip'); b.className = 'btn'; b.textContent = P.end || 'OK'; cannons(); }
  $('#grandSkip').onclick = function () {
    over = true; clearTimeout(T); clearInterval(tick); document.removeEventListener('visibilitychange', hidden); walk.cancel(); try { if (lock) lock.release(); } catch (e) { }
    closeOv('ovParade'); el.innerHTML = ''; el.className = 'overlay'; if (after) after();
  };
  document.addEventListener('visibilitychange', hidden); awake(); say(0);
}
/* ---------- the show: a roast, a letter, the credits ---------- */
function stayAwake() {
  var lock = null, over = false;
  function ask() { if (over || document.hidden) return; try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (over) l.release(); else lock = l; }).catch(function () { }); } catch (e) { } }
  var t = setInterval(wake, 5000); document.addEventListener('visibilitychange', ask); ask(); wake();
  return function () { over = true; clearInterval(t); document.removeEventListener('visibilitychange', ask); try { if (lock) lock.release(); } catch (e) { } };
}
function openShow(W, after) {
  [(W.note || {}).photo, ((W.credits || {}).last || {}).photo].forEach(function (p) { if (p) new Image().src = p; });
  var end = function () { if (after) after(); };
  var credits = function () { if (W.credits) openCredits(W.credits, end); else end(); };
  var letter = function () { if (W.note) openNote(W.note, 0, null, null, credits); else credits(); };
  if (W.roast) openRoast(W.roast, letter); else letter();
}
function openRoast(P, after) {
  var el = $('#ovParade'), at = -1, T = 0, drum = 0, since = 0, done = stayAwake(), folds = '';
  for (var i = 0; i < 10; i++) folds += '<path d="M' + i * 40 + ' 0 h40 v190 q-20 14 -40 0 z" fill="' + (i % 2 ? '#8e1f3a' : '#a82a48') + '"/>';
  el.className = 'overlay grand roast';
  el.innerHTML = '<h2>' + esc(P.title) + '</h2><div class="stage"><svg class="curtain" viewBox="0 0 400 204" preserveAspectRatio="none" aria-hidden="true">' + folds + '</svg><div class="spot"></div><div class="guest"></div><div class="stand"><em>\uD83C\uDFA4</em></div></div>' +
    '<div class="booth"><div class="call"></div><div class="desk">' + P.desk.map(function (d) { return '<div class="caster">' + art(d.art, true) + '<em>\uD83C\uDFA4</em></div>'; }).join('') + '<div class="table">' + P.desk.map(function (d) { return '<span>' + esc(d.name) + '</span>'; }).join('') + '</div></div></div><button class="btn alt small" id="showSkip">' + esc(P.skip || 'Skip') + '</button>';
  openOv('ovParade'); sfx.win(); cannons();
  function stop() { clearTimeout(T); clearTimeout(drum); }
  function say(k) {
    stop(); if (k >= P.script.length) { finish(); return; }
    at = k; since = Date.now();
    var l = P.script[k], who = -1, ms = lineMs(l.line); P.desk.forEach(function (d, j) { if (d.name === l.name) who = j; });
    $('#ovParade .call').innerHTML = '<span class="nm' + (who === 0 ? ' rue' : '') + '">' + esc(l.name) + '</span><div class="bubble">' + swrap(l.line) + '</div>';
    $('#ovParade .call').className = 'call from' + who;
    [].forEach.call(el.querySelectorAll('.caster'), function (e, j) { e.classList.toggle('on', j === who); });
    $('#ovParade .guest').innerHTML = who < 0 && l.art ? '<div>' + art(l.art, true) + '</div>' : ''; el.classList.toggle('live', who < 0);
    meow(who < 0 ? l.art : P.desk[who].art);
    if (!l.soft) drum = setTimeout(rim, ms * .72);
    T = setTimeout(function () { say(k + 1); }, ms);
  }
  /* ba dum, tss */
  function rim() { blip(210, 120, .09, 'triangle', .16); blip(150, 80, .1, 'triangle', .18, .15); blip(6200, 3800, .22, 'square', .025, .34); }
  function finish() { stop(); at = P.script.length; var b = $('#showSkip'); b.className = 'btn'; b.textContent = P.end || 'OK'; }
  function hidden() { if (at >= P.script.length) return; if (document.hidden) stop(); else say(at); }
  /* a tap anywhere is the next line */
  el.onclick = function (e) { if (e.target.closest('button') || at >= P.script.length || Date.now() - since < 450) return; say(at + 1); };
  $('#showSkip').onclick = function () { stop(); done(); at = P.script.length; el.onclick = null; document.removeEventListener('visibilitychange', hidden); closeOv('ovParade'); el.innerHTML = ''; el.className = 'overlay'; if (after) after(); };
  document.addEventListener('visibilitychange', hidden); say(0);
}
function openCredits(K, after) {
  var el = $('#ovParade'), done = stayAwake(), L = K.last, h = '';
  function find(id) { return C.cats.filter(function (c) { return c.art === id || (c.party && c.party === id); }); }
  K.roll.forEach(function (r) {
    var who = find(r.who), many = who.length > 1;
    h += '<div class="credit' + (many ? ' many' : '') + '"><span class="role">' + esc(r.role) + '</span><span class="faces">' + who.map(function (c) { return '<i>' + (hasArt(c.art) ? art(c.art, false) : catHtml(c)) + (many ? '<b>' + esc(c.name) + '</b>' : '') + '</i>'; }).join('') + '</span>' + (many ? '' : '<span class="named">' + esc(r.name || (who[0] || {}).name || '') + '</span>') + '</div>';
  });
  el.className = 'overlay credits';
  el.innerHTML = '<div class="reel"><div class="roll"><h2>' + esc(K.title) + '</h2>' + h + (L ? '<div class="lastcard"><span class="role">' + esc(L.role) + '</span>' + (L.photo ? '<img src="' + esc(L.photo) + '" alt="" draggable="false">' : '') + '<h2>' + esc(L.name) + '</h2></div>' : '') + '</div></div><button class="btn alt" id="showSkip">' + esc(K.skip || 'Skip') + '</button>';
  openOv('ovParade'); sfx.win();
  var reel = $('#ovParade .reel'), roll = $('#ovParade .roll'), rows = [].slice.call(roll.children).map(function (e) { return { e: e, top: e.offsetTop, h: e.offsetHeight }; }), last = rows[rows.length - 1];
  var from = reel.clientHeight, to = reel.clientHeight / 2 - last.top - last.h / 2;
  var run = roll.animate([{ transform: 'translateY(' + from + 'px)' }, { transform: 'translateY(' + to + 'px)' }], { duration: (from - to) / 72 * 1000, easing: 'linear', fill: 'forwards' });
  /* only the rows on screen are drawn */
  function near() { var y = from + (to - from) * Math.min(1, (run.currentTime || 0) / run.effect.getTiming().duration); rows.forEach(function (r) { r.e.style.visibility = r.top + r.h + y > -160 && r.top + y < reel.clientHeight + 160 ? '' : 'hidden'; }); }
  var tick = setInterval(near, 400); near();
  function hidden() { if (document.hidden) run.pause(); else if (run.playState === 'paused') run.play(); }
  document.addEventListener('visibilitychange', hidden);
  run.onfinish = function () { near(); var b = $('#showSkip'); if (!b) return; b.className = 'btn'; b.textContent = K.end || 'OK'; sfx.win(); cannons(); confetti('parade', 24); };
  $('#showSkip').onclick = function () { done(); clearInterval(tick); document.removeEventListener('visibilitychange', hidden); run.onfinish = null; run.cancel(); closeOv('ovParade'); el.innerHTML = ''; el.className = 'overlay'; if (after) after(); };
}
/* the show whose milestone has been opened, for the album page */
function seenShow() { return (C.milestones || []).filter(function (m) { return m.show && m.show.replay && Object.keys(S.opened || {}).some(function (n) { var d = finaleDef(+n); return d && d.show === m.show; }); })[0]; }
/* ---------- the chase ---------- */
function chaseDue() { var Q = C.chase; return !!(Q.enabled && Q.art && inPlace(Q.places && Q.places.length ? Q : {}) && Math.random() < Q.chance); }
function openChase(after) {
  var Q = C.chase, el = $('#ovChase'), run = null, got = 0, hops = 0, T = 0, up = false, over = false, lastX = -999;
  function leave() { clearTimeout(T); over = true; closeOv('ovChase'); el.innerHTML = ''; if (after) after(); }
  function card(title, line, buttons, gift) {
    el.innerHTML = '<div class="sheet"><h2>' + esc(title) + '</h2>' + polaroid(art(Q.art, true), Q.name) + '<div class="bubble up">' + swrap(line) + '</div>' + giftHtml(gift) + buttons + '</div>';
  }
  card(Q.title, Q.text, '<button class="btn" id="chaseGo">' + esc(Q.button) + '</button><button class="btn alt small" id="chaseSkip">' + esc(Q.skip) + '</button>');
  openOv('ovChase'); meow(Q.art);
  $('#chaseSkip').onclick = leave;
  $('#chaseGo').onclick = function () {
    var dots = ''; for (var i = 0; i < Q.catches; i++) dots += '<i></i>';
    var fence = ''; for (var p = 0; p < 21; p++) fence += '<path d="M' + (p * 20 + 2) + ' 60 V16 l7 -10 l7 10 V60 Z" fill="#f4efe2" stroke="var(--ink)" stroke-width="2.5"/>';
    el.innerHTML = '<div class="yard"><svg class="fence" viewBox="0 0 400 62" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26 H400 M0 46 H400" stroke="#f4efe2" stroke-width="7"/>' + fence + '</svg><div class="dots">' + dots + '</div><div class="bubble" id="chaseSay"></div><div class="runner" id="runner"><div>' + art(Q.art, true) + '</div></div><svg class="hedge" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 90 V34 Q14 8 34 26 Q50 2 74 22 Q92 4 114 24 Q134 2 156 24 Q178 6 200 24 Q220 2 244 22 Q262 6 284 26 Q304 2 326 22 Q346 6 368 26 Q386 8 400 30 V90 Z" fill="#3f8a4c" stroke="var(--ink)" stroke-width="4"/></svg></div>';
    $('#runner').addEventListener('pointerdown', grab); T = setTimeout(hop, 500);
  };
  function hop() {
    if (over) return;
    if (hops >= Q.tries) { finish(false); return; }
    hops++; up = true;
    var r = $('#runner'), w = el.clientWidth, half = Q.size / 2, lo = half + 6, hi = w - half - 6, k = (hops - 1) / Math.max(1, Q.tries - 1), ms = Q.up[0] + (Q.up[1] - Q.up[0]) * k, x, to, tries = 0;
    do { x = lo + Math.random() * (hi - lo); } while (Math.abs(x - lastX) < w * .22 && ++tries < 20);
    /* a run across the yard, or the fake-out: sit, wait for the tap, bolt */
    var fake = hops > 1 && Math.random() < Q.fake, dist = w * (fake ? .42 : .24 + .16 * k), dir = x + dist > hi ? -1 : x - dist < lo ? 1 : Math.random() < .5 ? -1 : 1;
    to = Math.max(lo, Math.min(hi, x + dir * dist)); lastX = to;
    r.style.width = r.style.height = Q.size + 'px'; r.style.margin = -half + 'px 0 0 ' + -half + 'px';
    r.style.left = x + 'px'; r.style.top = (34 + Math.random() * 44) + '%'; r.className = 'runner up';
    if (run) run.cancel();
    var frames = fake ? [{ transform: 'none', offset: 0 }, { transform: 'none', offset: .5 }, { transform: 'translateX(' + (to - x) + 'px)', offset: .68 }, { transform: 'translateX(' + (to - x) + 'px)', offset: 1 }] : [{ transform: 'none' }, { transform: 'translateX(' + (to - x) + 'px)' }];
    if (fake) ms = Math.max(560, ms);
    run = r.animate(frames, { duration: ms, fill: 'forwards', easing: 'linear' });
    if (hops % 3 === 1 && Q.taunts.length) $('#chaseSay').innerHTML = swrap(nextLine({ art: 'chase', lines: Q.taunts }));
    blip(420, 700, .07, 'triangle', .1);
    T = setTimeout(function () { up = false; park(r); r.className = 'runner off'; T = setTimeout(hop, 260 + Math.random() * 380); }, ms);
  }
  /* the run is over: keep the spot it got to, so the next move starts there */
  function park(r) { var b = r.getBoundingClientRect(); if (run) { run.cancel(); run = null; } r.style.left = b.left + b.width / 2 + 'px'; }
  function grab(e) {
    if (e.preventDefault) e.preventDefault();
    if (!up || over) return;
    up = false; clearTimeout(T); park($('#runner')); $('#runner').className = 'runner hit'; sfx.ding(Math.min(2, got)); got++;
    $('#ovChase .dots').children[got - 1].className = 'on';
    T = setTimeout(got >= Q.catches ? function () { finish(true); } : hop, 420);
  }
  function finish(won) {
    over = true;
    if (won && after) { giveGift(Q.gift); C.cats.forEach(function (c) { if (c.art === Q.art) meet(c); }); persist(); }
    card(won ? Q.caughtTitle : Q.escapedTitle, won ? Q.caught : Q.escaped, '<button class="btn" id="chaseOk">OK</button>', won ? Q.gift : null);
    if (won) { sfx.win(); cannons(); } else meow(Q.art);
    $('#chaseOk').onclick = leave;
  }
}
var takeT = 0;
function planTakeover() {
  clearTimeout(takeT); $('#takeover').innerHTML = '';
  var T = C.takeover; if (!hostOn || !T.enabled || !(T.who.length || T.lines.length)) return;
  var forced = FORCE && FORCE === String(T.hash).toLowerCase();
  if (forced) FORCE = ''; else if (Math.random() > T.chance) return;
  var game = G;
  (function wait(ms) {
    takeT = setTimeout(function () {
      if (G !== game || current !== 'game' || G.over) return;
      if (document.hidden || sideways.matches || document.querySelector('.overlay.active') || Date.now() < (G.hold || 0)) { wait(4000); return; }
      takeover();
    }, ms);
  })(forced ? 3000 : 12000 + Math.random() * 30000);
}
function takeover() {
  var W = C.takeover, T = W.who.length ? W.who[Math.floor(Math.random() * W.who.length)] : W, el = $('#takeover');
  el.innerHTML = '<div class="taker"><div class="bubble">' + swrap(nextLine({ art: 'takeover' + (T === W ? '' : '|' + T.art), lines: T.lines })) + '</div><div class="takeface">' + art(T.art, true) + '</div></div>';
  meow(T.art || T.name); frameFx('shakeb'); lastAct = Date.now();
  setTimeout(function () { if (el.firstChild) meow(T.art || T.name); }, 900);
  setTimeout(function () { el.innerHTML = ''; }, 4300);
}

/* finale */
var finaleTimer = null;
var finaleN = 100, finaleNext = 0;
/* the milestone screen for a level count n: the biggest milestone that divides n wins, else the plain finale */
function finaleDef(n) {
  var best = null, i, m;
  var ms = C.milestones || [];
  for (i = 0; i < ms.length; i++) { m = ms[i]; if (m.every > 0 && n > 0 && n % m.every === (m.offset || 0) && (!best || m.every > best.every)) best = m; }
  if (best) return merge(C.finale, best);
  if (C.finale.every > 0 && n > 0 && n % C.finale.every === 0) return C.finale;
  return null;
}
/* won = opened by winning the level before it. Play on then goes to the next level, otherwise to the first one not beaten yet. */
function openFinale(n, won, shown) {
  finaleN = (typeof n === 'number' && n > 0) ? n : (C.finale.every || 100);
  var show1 = !shown && (finaleDef(finaleN) || {}).show;
  if (show1) { openShow(show1, function () { openFinale(n, won, true); }); return; }
  finaleNext = won && !S.done[finaleN] ? finaleN : firstOpen();
  if (S.done[finaleN - 1]) { (S.opened = S.opened || {})[finaleN] = 1; persist(); }   /* not when it is only looked at with a test hash */
  var def = finaleDef(finaleN) || C.finale;
  var t = def.title || 'You Won!', h = '';
  for (var k = 0; k < t.length; k++) h += '<span style="--i:' + k + ';--c:' + candy(k) + '">' + (t[k] === ' ' ? '&nbsp;' : esc(t[k])) + '</span>';
  $('#finaleTitle').innerHTML = h;
  var special = !!def.art && def !== C.finale && (def.name || def.art !== HOST_ART) && def.art !== HOST_ART;
  var who = special ? (def.name || '') : '';
  var quote = def.quote;
  if (Array.isArray(quote)) quote = quote.length ? quote[Math.floor(Math.random() * quote.length)] : '';
  $('#finaleSay').innerHTML = swrap((quote || '').replace(/\{n\}/g, finaleN));
  $('#finaleWho').innerHTML = who ? '<span class="nm">' + esc(who) + '</span>' : '';
  $('#finaleSub').textContent = (def.sub || '').replace('{n}', finaleN);
  $('#finaleMore').innerHTML = swrap(def.more || '');
  $('#finaleBack').textContent = def.playOn || 'Play on';
  $('#finaleLevels').textContent = C.text.backToLevels;
  var showHost = hostOn || special;
  var fh = $('#finaleHost'); fh.innerHTML = showHost ? art(special ? def.art : HOST_ART, true) : ''; fh.style.display = showHost ? '' : 'none';
  fh.classList.toggle('wide', !!def.wide);
  $('#finaleSay').style.display = showHost ? '' : 'none';
  show('finale'); sfx.win(); cannons(true); screenFlash();
  for (var b = 0; b < 6; b++) setTimeout(function () { confetti(true); }, b * 250);
  clearInterval(finaleTimer);
  /* a full burst for 8 seconds, then a light drift (each piece falls for about 5 seconds, so 4 at a time keeps it under
     40), and nothing new once the game is resting */
  var from = Date.now();
  finaleTimer = setInterval(function () {
    if (current !== 'finale') { clearInterval(finaleTimer); return; }
    if (!resting) confetti(true, Date.now() - from < 8000 ? 30 : 4);
  }, 650);
}

/* help and settings */
function openHelp() {
  var rules = C.text.howTo.slice(), at = C.text.noTouchAt;
  if (!ALLOW_DIAG) rules.splice(Math.min(at, rules.length), 0, C.text.noTouch);
  $('#helpSheet').innerHTML = '<h2>' + esc(C.text.help) + '</h2><ul>' + rules.map(function (r) { return '<li>' + swrap(r) + '</li>'; }).join('') +
    '</ul><button class="btn" id="helpOk">OK</button>';
  openOv('ovHelp');
  $('#helpOk').onclick = function () { closeOv('ovHelp'); };
}
var resetArmed = false;
function openSettings() {
  resetArmed = false; renderSettings(); openOv('ovSettings');
}
/* a save code carries progress to another phone, or from the browser to the Home Screen app */
function saveCode() {
  saveCur();
  return 'DOKU1.' + btoa(unescape(encodeURIComponent(JSON.stringify({ k: SKEY, s: S }))));
}
function readCode(text) {
  try {
    var t = String(text).replace(/\s+/g, '');
    if (t.indexOf('DOKU1.') !== 0) return null;
    var o = JSON.parse(decodeURIComponent(escape(atob(t.slice(6)))));
    return o && o.k === SKEY && o.s && typeof o.s.done === 'object' && o.s.done && typeof o.s.daily === 'object' && o.s.daily ? o.s : null;
  } catch (e) { return null; }
}
function renderCode(armed, pasted) {
  $('#settingsSheet').innerHTML = '<h2>Save code</h2><p>Copy this and keep it somewhere safe, like a note.</p>' +
    '<textarea class="code" id="codeOut" readonly rows="3"></textarea><button class="btn" id="codeCopy">Copy code</button>' +
    '<p>Have a code? Paste it here. It replaces the progress on this phone.</p>' +
    '<textarea class="code" id="codeIn" rows="3" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea>' +
    '<button class="btn alt" id="codeLoad">' + (armed ? 'Tap to confirm' : 'Load code') + '</button>' +
    '<p id="codeMsg"></p><button class="btn alt" id="codeBack">Back</button>';
  var out = $('#codeOut'), inp = $('#codeIn');
  out.value = saveCode(); inp.value = pasted;
  $('#codeCopy').onclick = function () {
    var done = function () { $('#codeMsg').textContent = 'Copied.'; };
    var old = function () { out.focus(); out.setSelectionRange(0, out.value.length); if (document.execCommand('copy')) done(); else $('#codeMsg').textContent = 'Press and hold the code to copy it.'; };
    if (navigator.clipboard) navigator.clipboard.writeText(out.value).then(done, old); else old();
  };
  $('#codeLoad').onclick = function () {
    var s = readCode(inp.value);
    if (!s) { $('#codeMsg').textContent = 'That code is not from this game, or part of it is missing.'; return; }
    if (!armed) { renderCode(true, inp.value); return; }
    G = null; S = Object.assign(S, s); persist(); location.reload();
  };
  $('#codeBack').onclick = function () { renderSettings(); };
}
function applyPatterns() { document.body.classList.toggle('pats', !!S.patterns); }
applyPatterns();
function renderSettings() {
  $('#settingsSheet').innerHTML = '<h2>' + esc(C.text.settings) + '</h2>' +
    '<div class="row">Sound<button class="toggle ' + (S.sound ? 'on' : '') + '" id="tgSound">' + (S.sound ? 'On' : 'Off') + '</button></div>' +
    '<div class="row">Auto mark<button class="toggle ' + (S.auto ? 'on' : '') + '" id="tgAssist">' + (S.auto ? 'On' : 'Off') + '</button></div>' +
    '<div class="row">Patterns<button class="toggle ' + (S.patterns ? 'on' : '') + '" id="tgPat">' + (S.patterns ? 'On' : 'Off') + '</button></div>' +
    (HAS_DARK ? '<div class="row">Dark mode<button class="toggle ' + (darkOn ? 'on' : '') + '" id="tgDark">' + (darkOn ? 'On' : 'Off') + '</button></div>' : '') +
    C.cats.map(function (c, k) {
      if (!c.visit || (c.tier !== 'album' && !c.visit.full)) return '';
      var at = (S.visits || {})[catKey(c)] || 0;
      if (c.visit.full) return '<div class="row">' + esc(c.visit.label || c.name) + '<span class="pick3">' + ['Off', c.visit.some || 'On', c.visit.full].map(function (t, v) { return '<button class="toggle tgvisit ' + (at === v ? 'on' : '') + '" aria-pressed="' + (at === v) + '" data-k="' + k + '" data-v="' + v + '">' + esc(t) + '</button>'; }).join('') + '</span></div>';
      return '<div class="row">' + esc(c.visit.label || c.name) + '<button class="toggle tgvisit ' + (albumOnly(c) ? '' : 'on') + '" data-k="' + k + '">' + (albumOnly(c) ? 'Off' : 'On') + '</button></div>';
    }).join('') +
    '<div class="row">Reset progress<button class="toggle" id="tgReset" style="' + (resetArmed ? 'background:#ff6b6b;color:#fff' : '') + '">' + (resetArmed ? 'Tap to confirm' : 'Reset') + '</button></div>' +
    '<div class="row">Move progress<button class="toggle" id="tgCode">Code</button></div>' +
    '<button class="btn" id="setOk" style="margin-top:14px">OK</button>';
  $('#tgCode').onclick = function () { renderCode(false, ''); };
  [].forEach.call(document.querySelectorAll('.tgvisit'), function (b) { b.onclick = function () { var c = C.cats[+b.dataset.k], v = b.dataset.v === undefined ? +albumOnly(c) : +b.dataset.v; S.visits = S.visits || {}; if (v) S.visits[catKey(c)] = v; else delete S.visits[catKey(c)]; persist(); backup(); renderSettings(); }; });
  $('#tgSound').onclick = function () { S.sound = !S.sound; persist(); audioSessionType(); renderSettings(); };
  $('#tgAssist').onclick = function () { S.auto = !S.auto; persist(); renderSettings(); if (G && !G.over) recomputeAuto(); };
  $('#tgPat').onclick = function () { S.patterns = !S.patterns; persist(); applyPatterns(); renderSettings(); };
  if (HAS_DARK) $('#tgDark').onclick = function () {
    S.mode = darkOn ? 'light' : 'dark'; persist(); applyTheme(S.mode === 'dark');
    if (current === 'home') paintTitle();
    if (current === 'game' && G) { buildBoard(); paintScene(G.kind, G.id); }
    renderSettings();
  };
  $('#tgReset').onclick = function () {
    if (!resetArmed) { resetArmed = true; renderSettings(); return; }
    S.done = {}; S.daily = {}; S.cur = S.curDay = null; S.hot = S.pile = S.rescues = 0; delete S.said; delete S.seen; delete S.met; delete S.opened; delete S.fetched; delete S.minis; delete S.miniDue; G = null; persist(); backup();
    closeOv('ovSettings'); show('home');
  };
  $('#setOk').onclick = function () {
    closeOv('ovSettings');
    /* on an iPhone's Home Screen the strip behind the clock keeps the color the game opened with, so open it again */
    if ((darkOn !== openedDark && navigator.standalone === true) || fullVisits() !== openedFull) { persist(); location.replace(location.pathname + location.search); }
  };
}

/* ================= wiring ================= */
$('#btnPlay').onclick = function () { actx(); show('levels'); };
$('#heroAv').onclick = function () { actx(); if (!poke()) heroSay(true); };
$('#btnDaily').onclick = function () { actx(); var d = dateKey(); startDaily(d, savedDay(d)); };
$('#btnContinue').onclick = function () {
  actx();
  var c = toContinue(); if (!c) { paintHome(); return; }
  if (c.kind === 'level') startLevel(c.idx, c); else startDaily(c.date, c);
};
$('#btnHelpHome').onclick = openHelp;
$('#btnSettingsHome').onclick = openSettings;
$('#btnAboutHome').onclick = function () {
  var A = C.about || DEFAULTS.about;
  $('#about .polaroid').style.display = A.photo ? '' : 'none';
  if (A.photo) $('#aboutPic').src = A.photo; $('#aboutPic').alt = A.caption || ''; $('#aboutCap').textContent = A.caption || '';
  $('#aboutText').innerHTML = (A.paragraphs || []).map(function (p) { return '<p>' + swrap(p) + '</p>'; }).join('');
  show('about'); sfx.tap();
};
$('#aboutBack').onclick = function () { show('home'); sfx.tap(); };
$('#btnAlbumHome').onclick = function () { show('album'); sfx.tap(); };
$('#albumBack').onclick = function () { show('home'); };
$('#btnGrand').onclick = function () { actx(); openGrand(); };
$('#btnShow').onclick = function () { actx(); openShow(seenShow().show); };
$('#albumGrid').onclick = function (e) { var b = e.target.closest('.snap'); if (b && !b.classList.contains('unmet')) openSnap(C.cats[+b.dataset.k]); };
$('#btnHelpGame').onclick = openHelp;
$('#levelsBack').onclick = function () { show('home'); };
$('#gameBack').onclick = function () { saveCur(); pauseTimer(); show(G && G.kind === 'level' ? 'levels' : 'home'); };
$('#levelGrid').onclick = function (e) {
  var b = e.target.closest('.lv'); if (!b) return;
  var i = +b.dataset.i; if (!unlocked(i)) return;
  actx(); startLevel(i, savedFor(i));
};
$('#btnFinale').onclick = function () { openFinale(+($('#btnFinale').dataset.n) || 100); };
$('#finaleBack').onclick = function () { celebrate(true, function () { clearInterval(finaleTimer); startLevel(finaleNext, savedFor(finaleNext)); }); };
$('#finaleLevels').onclick = function () { celebrate(true, function () { show('levels'); }); };
$('#board').addEventListener('click', function (e) {
  if (swipedFlag) { swipedFlag = false; return; }
  var c = e.target.closest('.cell'); if (c) tapCell(+c.dataset.i);
});
var tapCell = asOne(onCell);
/* swipe across squares to mark or clear X's */
var sw = null, swipedFlag = false;
(function () {
  var b = $('#board');
  function cellAt(x, y) {
    var r = b.getBoundingClientRect(), n = G.puz.n, cs = r.width / n, cx = Math.floor((x - r.left) / cs), cy = Math.floor((y - r.top) / cs);
    if (cx < 0 || cy < 0 || cx >= n || cy >= n) return -1;
    return cy * n + cx;
  }
  function visit(i) {
    if (i < 0 || sw.seen[i]) return;
    sw.seen[i] = 1;
    var s = G.cells[i];
    if (G.locked[i]) return;
    if (sw.mode === 'mark' && (s === 0 || s === 3)) {
      if (!sw.snapped) { snapshot(); sw.snapped = true; }
      G.cells[i] = 1; paintCell(i); if (S.auto) recomputeAuto();
      var now = Date.now(); if (now - sw.lastSnd > 26) { sfx.swMark(sw.count); sw.lastSnd = now; }
      sw.count++;
    } else if (sw.mode === 'erase' && s === 1) {
      if (!sw.snapped) { snapshot(); sw.snapped = true; }
      G.cells[i] = 0; paintCell(i); if (S.auto) recomputeAuto();
      var now2 = Date.now(); if (now2 - sw.lastSnd > 26) { sfx.swErase(sw.count); sw.lastSnd = now2; }
      sw.count++;
    }
  }
  function finish() {
    if (sw && sw.active) {
      if (sw.count >= 5) sfx.swEnd(sw.mode === 'mark');
      if (sw.count > 0) saveCur();
    }
    sw = null;
  }
  /* a second finger does not take over a swipe. But a primary touch means every earlier finger is up, so a swipe whose
     end was never reported cannot block the board. */
  b.addEventListener('pointerdown', function (e) {
    if (sw && sw.active && e.pointerId !== sw.id && !e.isPrimary && Date.now() - sw.last < 2000) return;
    finish(); swipedFlag = false;
    if (!G || G.over || e.button > 0) return;
    var i = cellAt(e.clientX, e.clientY); if (i < 0) return;
    var s = G.cells[i], mode = (s === 0 || s === 3) ? 'mark' : (s === 1 ? 'erase' : null);
    if (!mode || G.locked[i]) return;
    sw = { start: i, mode: mode, x: e.clientX, y: e.clientY, active: false, seen: {}, count: 0, snapped: false, lastSnd: 0, last: Date.now(), id: e.pointerId };
  });
  b.addEventListener('pointermove', function (e) {
    if (!sw || !G || G.over || e.pointerId !== sw.id) return;
    var i = cellAt(e.clientX, e.clientY);
    if (!sw.active) {
      if (i < 0 || i === sw.start) return;
      sw.active = true; swipedFlag = true; G.pendingTap = {}; actx(); lastAct = Date.now();
      try { b.setPointerCapture(sw.id); } catch (err) { }
      visit(sw.start);
    }
    // walk the straight line from the last point so fast swipes skip nothing
    var r = b.getBoundingClientRect(), cs = r.width / G.puz.n, dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    var steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (cs / 3)));
    for (var k = 1; k <= steps; k++) visit(cellAt(sw.x + dx * k / steps, sw.y + dy * k / steps));
    sw.x = e.clientX; sw.y = e.clientY; sw.last = Date.now();
    e.preventDefault();
  });
  function end(e) { if (sw && e.pointerId === sw.id) finish(); }
  b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
})();

$('#btnUndo').onclick = asOne(undo);
$('#btnHint').onclick = asOne(useHint);
var restartArmed = null;
$('#btnRestart').onclick = function () {
  var b = $('#btnRestart');
  if (!restartArmed) {
    b.textContent = 'Sure?';
    restartArmed = setTimeout(function () { b.textContent = '↻'; restartArmed = null; }, 2200);
    return;
  }
  clearTimeout(restartArmed); restartArmed = null; b.textContent = '↻';
  if (G && !G.over) { setSlot(G.kind, null); restartCurrent(); }
};
document.addEventListener('visibilitychange', function () {
  if (document.hidden) { saveCur(); pauseTimer(); sleepAudio(); } else { wake(); resumeTimer(); if (current === 'home') { paintHome(); maybeNote(); } checkUpdate(); }
});
['gesturestart', 'gesturechange'].forEach(function (ev) { document.addEventListener(ev, function (e) { e.preventDefault(); }); });
/* iPhones can still zoom on two quick taps in a mini game: cancel the second one, except on controls that need its click */
var lastTouchEnd = 0;
document.addEventListener('touchend', function (e) {
  var now = Date.now(), quick = now - lastTouchEnd < 350, t = e.target; lastTouchEnd = now;
  if (quick && e.cancelable && t.closest && t.closest('.ministage') && !t.closest('button, a, input, textarea, select')) e.preventDefault();
}, { passive: false });
document.addEventListener('contextmenu', function (e) { if (e.target.tagName !== 'TEXTAREA') e.preventDefault(); });

document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.btn, .lv, .iconbtn')) sfx.tap(); });
if (FORCE) {
  var fn = (C.notes || []).filter(function (m) { return String(m.hash || '').toLowerCase() === FORCE; })[0];
  if (fn) { FORCE = ''; openNote(fn); }
  else if (C.streak.every > 0 && FORCE === String(C.streak.hash).toLowerCase()) { FORCE = ''; openNote(C.streak, C.streak.every, null, streakGift(C.streak.every)); }
  else if (C.parade.every > 0 && FORCE === String(C.parade.hash).toLowerCase()) { FORCE = ''; openParade(C.parade.every); }
  else if (C.album.parade && FORCE === String(C.album.parade.hash).toLowerCase()) { FORCE = ''; openGrand(); }
  else if (C.chase.enabled && FORCE === String(C.chase.hash).toLowerCase()) { FORCE = ''; openChase(); }
  else if (C.rescue.every > 0 && FORCE === String(C.rescue.hash).toLowerCase()) { FORCE = ''; rescueNote(); }
  else if (C.fetch.every > 0 && FORCE === String(C.fetch.hash).toLowerCase()) { FORCE = ''; fetchAsk(-1); }
  else { var fg = minis().filter(function (m) { return String(m.hash || '').toLowerCase() === FORCE; })[0]; if (fg) { FORCE = ''; miniAsk(fg, null, true); } }
}
show('home'); paintTurn();
/* ask the phone not to clear the save when it is short on space */
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { }); } catch (e) { }
checkUpdate();
if (FORCE) {
  var fm = [C.finale].concat(C.milestones || []).filter(function (m) { return m.hash && m.every > 0 && String(m.hash).toLowerCase() === FORCE; })[0];
  if (fm) { FORCE = ''; openFinale(fm.offset ? fm.offset : fm.every); }
}
/* a party level can be looked at early. Nothing about it is saved. */
var fy = FORCE && C.parties.filter(function (p) { return String(p.hash || '').toLowerCase() === FORCE; })[0];
if (fy) { FORCE = ''; previewing = true; startLevel(fy.every - 1); }
var fs = FORCE && SPOTS.filter(function (p) { return String(p.hash || '').toLowerCase() === FORCE; })[0];
if (fs) { FORCE = ''; previewing = true; startLevel(fs.levels[0] - 1); }
})();
