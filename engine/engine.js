/*
 * Cat Puzzle engine.
 * Pure logic, no DOM. Works in the browser (window.Engine) and in Node (module.exports).
 *
 * A puzzle is an N x N grid split into N colored regions.
 * Goal: one cat in every row, every column and every region,
 * and (unless allowDiag is true) no two cats touching, even diagonally.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- seeded random numbers (same seed gives same puzzle on every device) ---------- */

  function hashString(s) {
    var h = 1779033703 ^ s.length;
    for (var i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rand) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function range(n) {
    var a = [];
    for (var i = 0; i < n; i++) a.push(i);
    return a;
  }

  /* ---------- building a puzzle ---------- */

  // Random cat layout: sol[row] = column. One per row and column, optional no-touch.
  function randomSolution(n, allowDiag, rand) {
    var cols = new Array(n);
    var used = new Array(n).fill(false);
    function rec(r) {
      if (r === n) return true;
      var order = shuffle(range(n), rand);
      for (var k = 0; k < order.length; k++) {
        var c = order[k];
        if (used[c]) continue;
        if (!allowDiag && r > 0 && Math.abs(c - cols[r - 1]) <= 1) continue;
        cols[r] = c;
        used[c] = true;
        if (rec(r + 1)) return true;
        used[c] = false;
      }
      return false;
    }
    return rec(0) ? cols : null;
  }

  // Grow N colored regions outward from the N cat cells until the board is full.
  function growRegions(n, sol, rand) {
    var reg = [];
    for (var r = 0; r < n; r++) reg.push(new Array(n).fill(-1));
    for (r = 0; r < n; r++) reg[r][sol[r]] = r;
    var remaining = n * n - n;
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (remaining > 0) {
      var cand = [];
      for (var y = 0; y < n; y++) {
        for (var x = 0; x < n; x++) {
          if (reg[y][x] !== -1) continue;
          for (var d = 0; d < 4; d++) {
            var yy = y + dirs[d][0], xx = x + dirs[d][1];
            if (yy >= 0 && yy < n && xx >= 0 && xx < n && reg[yy][xx] !== -1) {
              cand.push([y, x, reg[yy][xx]]);
            }
          }
        }
      }
      var pick = cand[Math.floor(rand() * cand.length)];
      reg[pick[0]][pick[1]] = pick[2];
      remaining--;
    }
    // Shuffle region ids so colors are not tied to row order.
    var perm = shuffle(range(n), rand);
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) reg[y][x] = perm[reg[y][x]];
    return reg;
  }

  /*
   * The searches below run thousands of times per puzzle, so columns and regions are bit masks (bit c = column c).
   * They try columns left to right, exactly like the first version did: the order decides which puzzle a seed
   * gives, so never change it (tests/run.js checks this against tests/puzzles.lock.json).
   */

  // regsBelow(n, reg)[r]: every region that has a square in row r or lower
  function regsBelow(n, reg) {
    var below = new Array(n + 1);
    below[n] = 0;
    for (var r = n - 1; r >= 0; r--) {
      var m = below[r + 1];
      for (var c = 0; c < n; c++) m |= 1 << reg[r][c];
      below[r] = m;
    }
    return below;
  }

  // Count solutions (stops at limit). Returns { count, first }.
  function solveCount(n, reg, allowDiag, limit) {
    var count = 0, first = null, cols = new Array(n), full = (1 << n) - 1, below = regsBelow(n, reg);
    function rec(r, usedCol, usedReg, prev) {
      if (r === n) {
        count++;
        if (!first) first = cols.slice();
        return;
      }
      if ((below[r] | usedReg) !== full) return;   // some region has no square left in the rows still to fill
      var free = full & ~usedCol, row = reg[r];
      if (!allowDiag) free &= ~(prev | prev << 1 | prev >> 1);
      while (free) {
        var bit = free & -free, c = 31 - Math.clz32(bit), g = 1 << row[c];
        free ^= bit;
        if (usedReg & g) continue;
        cols[r] = c;
        rec(r + 1, usedCol | bit, usedReg | g, bit);
        if (count >= limit) return;
      }
    }
    rec(0, 0, 0, 0);
    return { count: count, first: first };
  }

  /* ---------- a human-style solver, used to rate difficulty ---------- */
  /*
   * tier 1: a row, column or region has only one place left
   * tier 2: a region sits inside one row or column (or the reverse), so clear the rest of that line
   * tier 3: the same idea with groups of 2 or 3 lines and regions
   * tier 4: try a cell, and if that immediately breaks something, rule it out
   */
  function logicSolve(n, reg, allowDiag, maxTier, pre) {
    var N = n * n;
    var fam = [new Int8Array(N), new Int8Array(N), new Int8Array(N)];
    var r, c, i, j, f, g;
    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        i = r * n + c;
        fam[0][i] = r; fam[1][i] = c; fam[2][i] = reg[r][c];
      }
    }
    var cellsOf = [0, 1, 2].map(function (ff) {
      var a = [];
      for (var k = 0; k < n; k++) a.push([]);
      for (var q = 0; q < N; q++) a[fam[ff][q]].push(q);
      return a;
    });
    var kill = [];
    for (i = 0; i < N; i++) {
      var set = {};
      var rr = fam[0][i], cc = fam[1][i], gg = fam[2][i];
      cellsOf[0][rr].forEach(function (x) { set[x] = 1; });
      cellsOf[1][cc].forEach(function (x) { set[x] = 1; });
      cellsOf[2][gg].forEach(function (x) { set[x] = 1; });
      if (!allowDiag) {
        for (var dr = -1; dr <= 1; dr++) {
          for (var dc = -1; dc <= 1; dc++) {
            var yy = rr + dr, xx = cc + dc;
            if (yy >= 0 && yy < n && xx >= 0 && xx < n) set[yy * n + xx] = 1;
          }
        }
      }
      kill.push(Object.keys(set).map(Number));
    }
    var live = new Uint8Array(N).fill(1);
    var sat = [new Uint8Array(n), new Uint8Array(n), new Uint8Array(n)];
    var placed = 0, tier = 0;

    function place(cell, lv, st) {
      st[0][fam[0][cell]] = 1; st[1][fam[1][cell]] = 1; st[2][fam[2][cell]] = 1;
      var kl = kill[cell];
      for (var k = 0; k < kl.length; k++) lv[kl[k]] = 0;
    }
    function contradiction(lv, st) {
      for (var ff = 0; ff < 3; ff++) {
        for (var gg2 = 0; gg2 < n; gg2++) {
          if (st[ff][gg2]) continue;
          var any = false, list = cellsOf[ff][gg2];
          for (var k = 0; k < list.length; k++) if (lv[list[k]]) { any = true; break; }
          if (!any) return true;
        }
      }
      return false;
    }
    // returns 1 if placed a cat, -1 if contradiction, 0 otherwise
    function singles() {
      for (var ff = 0; ff < 3; ff++) {
        for (var gg2 = 0; gg2 < n; gg2++) {
          if (sat[ff][gg2]) continue;
          var cnt = 0, last = -1, list = cellsOf[ff][gg2];
          for (var k = 0; k < list.length; k++) if (live[list[k]]) { cnt++; last = list[k]; }
          if (cnt === 0) return -1;
          if (cnt === 1) { place(last, live, sat); return 1; }
        }
      }
      return 0;
    }
    function popcount(x) { var p = 0; while (x) { p += x & 1; x >>= 1; } return p; }

    function subsetRule(k) {
      var changed = false;
      for (var a = 0; a < 3 && !changed; a++) {
        for (var b = 0; b < 3 && !changed; b++) {
          if (a === b) continue;
          var groups = [];
          for (var gi = 0; gi < n; gi++) if (!sat[a][gi]) groups.push(gi);
          if (groups.length < k) continue;
          var combo = [];
          var rec = function (start) {
            if (changed) return;
            if (combo.length === k) {
              var mask = 0;
              var inS = new Uint8Array(n);
              for (var x = 0; x < combo.length; x++) {
                inS[combo[x]] = 1;
                var lst = cellsOf[a][combo[x]];
                for (var y = 0; y < lst.length; y++) if (live[lst[y]]) mask |= 1 << fam[b][lst[y]];
              }
              if (popcount(mask) !== k) return;
              for (var h = 0; h < n; h++) {
                if (!(mask & (1 << h))) continue;
                var lst2 = cellsOf[b][h];
                for (var z = 0; z < lst2.length; z++) {
                  var cell = lst2[z];
                  if (live[cell] && !inS[fam[a][cell]]) { live[cell] = 0; changed = true; }
                }
              }
              return;
            }
            for (var s = start; s < groups.length; s++) {
              combo.push(groups[s]);
              rec(s + 1);
              combo.pop();
              if (changed) return;
            }
          };
          rec(0);
        }
      }
      return changed;
    }
    function lookahead() {
      var changed = false;
      for (var cell = 0; cell < N; cell++) {
        if (!live[cell]) continue;
        var l2 = live.slice();
        var s2 = [sat[0].slice(), sat[1].slice(), sat[2].slice()];
        place(cell, l2, s2);
        if (contradiction(l2, s2)) { live[cell] = 0; changed = true; }
      }
      return changed;
    }

    if (pre) {
      for (var pi = 0; pi < pre.length; pi++) { place(pre[pi], live, sat); placed++; }
    }
    while (placed < n) {
      var s = singles();
      if (s < 0) return { solved: false, tier: tier };
      if (s > 0) { tier = Math.max(tier, 1); placed++; continue; }
      if (maxTier >= 2 && subsetRule(1)) { tier = Math.max(tier, 2); continue; }
      if (maxTier >= 3 && (subsetRule(2) || subsetRule(3))) { tier = Math.max(tier, 3); continue; }
      if (maxTier >= 4 && lookahead()) { tier = Math.max(tier, 4); continue; }
      return { solved: false, tier: tier };
    }
    return { solved: true, tier: tier };
  }

  /* ---------- the public generator ---------- */

  // Is region g still one connected piece if cell (r, c) is removed from it?
  function connectedWithout(n, reg, g, r, c) {
    var seen = {}, start = -1, total = 0, y, x;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      if (reg[y][x] === g && !(y === r && x === c)) { total++; if (start < 0) start = y * n + x; }
    }
    if (total === 0) return false;
    var stack = [start]; seen[start] = 1; var got = 1;
    while (stack.length) {
      var cur = stack.pop(), cy = Math.floor(cur / n), cx = cur % n;
      var nb = [[cy + 1, cx], [cy - 1, cx], [cy, cx + 1], [cy, cx - 1]];
      for (var k = 0; k < 4; k++) {
        var ny = nb[k][0], nx = nb[k][1];
        if (ny < 0 || ny >= n || nx < 0 || nx >= n) continue;
        var id = ny * n + nx;
        if (seen[id] || reg[ny][nx] !== g || (ny === r && nx === c)) continue;
        seen[id] = 1; got++; stack.push(id);
      }
    }
    return got === total;
  }

  // Find any solution that differs from sol, or null if sol is the only one.
  function findAlt(n, reg, allowDiag, sol) {
    var cols = new Array(n), found = null, full = (1 << n) - 1, below = regsBelow(n, reg);
    function rec(r, usedCol, usedReg, prev, same) {
      if (r === n) { if (!same) found = cols.slice(); return; }
      if ((below[r] | usedReg) !== full) return;
      var free = full & ~usedCol, row = reg[r];
      if (!allowDiag) free &= ~(prev | prev << 1 | prev >> 1);
      while (free) {
        var bit = free & -free, c = 31 - Math.clz32(bit), g = 1 << row[c];
        free ^= bit;
        if (usedReg & g) continue;
        cols[r] = c;
        rec(r + 1, usedCol | bit, usedReg | g, bit, same && c === sol[r]);
        if (found) return;
      }
    }
    rec(0, 0, 0, 0, true);
    return found;
  }

  // Nudge region borders until exactly one solution is left. Cat cells never change region.
  // Moves are aimed at breaking a competing solution, which is far faster than random nudging.
  function repair(n, reg, sol, allowDiag, rand, cap) {
    var isSol = {};
    for (var r = 0; r < n; r++) isSol[r * n + sol[r]] = 1;
    var cur = solveCount(n, reg, allowDiag, 10).count;
    var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var it = 0; it < cap && cur > 1; it++) {
      var y, x, newG;
      var alt = rand() < 0.8 ? findAlt(n, reg, allowDiag, sol) : null;
      if (alt) {
        var rows = [];
        for (r = 0; r < n; r++) if (alt[r] !== sol[r]) rows.push(r);
        var rr = rows[Math.floor(rand() * rows.length)];
        y = rr; x = alt[rr];
        var altRegs = {};
        for (r = 0; r < n; r++) altRegs[reg[r][alt[r]]] = 1;
        var options = [];
        for (var d = 0; d < 4; d++) {
          var ny = y + DIRS[d][0], nx = x + DIRS[d][1];
          if (ny < 0 || ny >= n || nx < 0 || nx >= n) continue;
          var gg = reg[ny][nx];
          if (gg !== reg[y][x]) options.push(gg);
        }
        if (!options.length) continue;
        var pref = options.filter(function (g2) { return altRegs[g2]; });
        var pool = pref.length && rand() < 0.7 ? pref : options;
        newG = pool[Math.floor(rand() * pool.length)];
      } else {
        y = Math.floor(rand() * n); x = Math.floor(rand() * n);
        var pk = DIRS[Math.floor(rand() * 4)];
        var py = y + pk[0], px = x + pk[1];
        if (py < 0 || py >= n || px < 0 || px >= n) continue;
        newG = reg[py][px];
      }
      if (isSol[y * n + x]) continue;
      var oldG = reg[y][x];
      if (newG === oldG) continue;
      if (!connectedWithout(n, reg, oldG, y, x)) continue;
      reg[y][x] = newG;
      var cnt = solveCount(n, reg, allowDiag, 10).count;
      if (cnt <= cur) cur = cnt; else reg[y][x] = oldG;
    }
    return cur;
  }

  /*
   * generate(n, { seed, allowDiag, minTier, maxTier, starter, maxAttempts })
   * Returns { n, reg, sol, tier, starter, sizes } where
   *   reg[r][c]  = region id (0..n-1)
   *   sol[r]     = column of the cat in row r
   *   tier       = hardest technique needed (1 to 4), 0 if only unique but needs guessing
   *   starter    = { r, c } cell of the smallest region, usable as a free starter cat
   * If opts.starter is true, difficulty is rated with that starter cat already placed.
   */
  function generate(n, opts) {
    opts = opts || {};
    var allowDiag = !!opts.allowDiag;
    if (!allowDiag && n < 4) n = 4;
    if (n < 2) n = 2;
    var rand = rng(opts.seed === undefined ? 1 : opts.seed);
    var minTier = opts.minTier || 1;
    var maxTier = opts.maxTier || 4;
    var maxAttempts = opts.maxAttempts || 150;
    var fallbackSolved = null, fallbackUnique = null;

    for (var attempt = 0; attempt < maxAttempts * 6; attempt++) {
      var sol = randomSolution(n, allowDiag, rand);
      if (!sol) throw new Error('No layout for size ' + n);
      var reg = growRegions(n, sol, rand);
      if (repair(n, reg, sol, allowDiag, rand, 80) !== 1) continue;
      var cand = finish({ n: n, reg: reg, sol: sol });
      var pre = opts.starter ? [cand.starter.r * n + cand.starter.c] : null;
      var ls = logicSolve(n, reg, allowDiag, 4, pre);
      cand.tier = ls.solved ? ls.tier : 0;
      if (ls.solved && ls.tier <= maxTier && ls.tier >= minTier) return cand;
      if (ls.solved && !fallbackSolved) fallbackSolved = cand;
      if (!ls.solved && !fallbackUnique) fallbackUnique = cand;
      if (attempt >= maxAttempts && (fallbackSolved || fallbackUnique)) {
        return fallbackSolved || fallbackUnique;
      }
    }
    return fallbackSolved || fallbackUnique;
  }

  function finish(p) {
    var n = p.n, counts = new Array(n).fill(0), r, c;
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) counts[p.reg[r][c]]++;
    var best = 0;
    for (var g = 1; g < n; g++) if (counts[g] < counts[best]) best = g;
    for (r = 0; r < n; r++) {
      if (p.reg[r][p.sol[r]] === best) { p.starter = { r: r, c: p.sol[r] }; break; }
    }
    p.sizes = counts;
    return p;
  }

  // Cells that become impossible once a cat sits at (r, c). Excludes (r, c) itself.
  function blockedBy(n, reg, r, c, allowDiag) {
    var out = [], g = reg[r][c];
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (y === r && x === c) continue;
        var hit = y === r || x === c || reg[y][x] === g ||
          (!allowDiag && Math.abs(y - r) <= 1 && Math.abs(x - c) <= 1);
        if (hit) out.push(y * n + x);
      }
    }
    return out;
  }

  return {
    hashString: hashString,
    rng: rng,
    generate: generate,
    solveCount: solveCount,
    logicSolve: logicSolve,
    blockedBy: blockedBy
  };
});
