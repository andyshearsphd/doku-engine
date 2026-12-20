// Orphan check for speech text: counts lines ending on a short word or leaving one word alone, before (A) and after (B, C) smart wrap.
// Usage: node tests/wrap.js http://localhost:PORT   (one word sentences like "Hoping." are flagged on purpose)
const { chromium } = require('playwright');
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const out = {};
  for (const W of [402, 375, 393]) {
    const ctx = await br.newContext({ viewport: { width: W, height: 874 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(process.argv[2] + '/index.html'); await page.waitForTimeout(500);
    out[W] = await page.evaluate(() => {
      const C = CONFIG, strs = [];
      const H = C.host; Object.keys(H.lines).forEach(k => H.lines[k].forEach(t => strs.push(t)));
      H.guests.forEach(g => Object.keys(g.lines).forEach(k => g.lines[k].forEach(t => strs.push(t))));
      C.cameos.forEach(c => strs.push(c.line)); strs.push(C.rare.line.replace(/\*/g, ''));
      const bubble = document.querySelector('#heroSay');
      const res = { n: strs.length };
      function measure(txt, mode) {
        bubble.style.textWrap = mode === 'A' ? 'wrap' : '';
        if (mode === 'A') bubble.textContent = txt; else bubble.innerHTML = DokuText.sw(txt);
        const tw = document.createTreeWalker(bubble, NodeFilter.SHOW_TEXT), words = [];
        let node;
        while ((node = tw.nextNode())) {
          const t = node.nodeValue; const re = /[^ ]+/g; let m;
          while ((m = re.exec(t))) { const rg = document.createRange(); rg.setStart(node, m.index); rg.setEnd(node, m.index + m[0].length); const rc = rg.getClientRects(); words.push({ w: m[0], top: Math.round(rc[0] ? rc[0].top : 0) }); }
        }
        const lines = []; let cur = [], lt = null;
        words.forEach(o => { if (lt === null || Math.abs(o.top - lt) > 6) { if (cur.length) lines.push(cur); cur = []; } cur.push(o.w); lt = o.top; });
        if (cur.length) lines.push(cur);
        return lines.map(l => l.join(' ').replace(/\u00A0/g, ' '));
      }
      const bad = { A: [], B: [], C: [] };
      const isShort = w => { const b = w.replace(/[^A-Za-z']/g, ''); return b.length > 0 && b.length <= 2 && !/[.!?,;:]$/.test(w); };
      for (const s of strs) {
        for (const mode of ['A', 'B', 'C']) {
          const txt = s;
          const lines = measure(txt, mode);
          let flagged = false;
          lines.forEach((l, i) => { const ws = l.split(' '); if (i < lines.length - 1 && isShort(ws[ws.length - 1])) flagged = true; if (i === lines.length - 1 && lines.length > 1 && ws.length === 1) flagged = true; });
          if (flagged) bad[mode].push(lines.join(' | '));
        }
      }
      res.A = bad.A.length; res.B = bad.B.length; res.C = bad.C.length; res.exA = bad.A.slice(0, 3); res.exC = bad.C.slice(0, 5);
      return res;
    });
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1)); await br.close();
})();
