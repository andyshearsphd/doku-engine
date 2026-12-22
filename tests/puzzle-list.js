// Shared by make-lock.js and run.js: which puzzles are checked, and how one is fingerprinted.
const path = require('path'), fs = require('fs'), vm = require('vm');
exports.loadConfig = function (dir) {
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(dir, 'config.js'), 'utf8'), box);
  return box.window.CONFIG;
};
// [key, size, starter, maxTier]: the first 400 levels and a year of daily puzzles
exports.puzzleList = function (C) {
  const list = [];
  for (let i = 0; i < 400; i++) {
    const l = Object.assign({ size: i % 2 === 0 ? 10 : 9, starter: false, maxTier: 4 }, (C.levels || [])[i] || {});
    list.push(['L' + i, l.size, l.starter ? 1 : 0, l.maxTier]);
  }
  const d0 = Date.UTC(2026, 11, 19), size = (C.daily && C.daily.size) || 7;
  for (let k = 0; k < 365; k++) list.push(['D' + new Date(d0 + k * 864e5).toISOString().slice(0, 10), size, 0, 4]);
  return list;
};
exports.make = function (Engine, seed, x) {
  const sig = [seed, x[0], x[1], x[2], x[3], 0, 'v1'].join('|');
  return Engine.generate(x[1], { seed: Engine.hashString(sig), allowDiag: false, starter: !!x[2], maxTier: x[3] });
};
exports.print = function (Engine, seed, x) {
  const p = exports.make(Engine, seed, x);
  return Engine.hashString(JSON.stringify([p.reg, p.sol, p.starter])).toString(36);
};
