// Writes tests/puzzles.lock.json: a short fingerprint of the puzzles of every shipped game. Run it ONLY when a new
// game is added, never to make a failing check pass: a changed fingerprint means a player's levels changed.
// Usage: node tests/make-lock.js ../GameOne ../GameTwo
const fs = require('fs'), path = require('path');
const Engine = require('../engine/engine.js');
const P = require('./puzzle-list.js');
const out = {};
process.argv.slice(2).forEach((dir) => {
  const C = P.loadConfig(dir);
  const list = P.puzzleList(C);
  out[C.seed] = { rows: list.map((x) => x.slice(1, 4).join('/')).filter((v, i, a) => a.indexOf(v) === i) };
  out[C.seed].prints = list.map((x) => out[C.seed].rows.indexOf(x.slice(1, 4).join('/')).toString(36) + '.' + x[0] + '.' + P.print(Engine, C.seed, x)).join(' ');
});
fs.writeFileSync(path.join(__dirname, 'puzzles.lock.json'), JSON.stringify(out, null, 1) + '\n');
console.log('locked', Object.keys(out).map((s) => s + ': ' + out[s].prints.split(' ').length).join(', '));
