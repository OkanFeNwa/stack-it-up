(function () {
  const C = typeof module !== 'undefined' ? require('./core.js') : window.TI;
  // Pesi classici per l'euristica del Tetris.
  const W = { height: -0.51, lines: 0.76, holes: -0.36, bump: -0.18 };

  function colHeights(b) {
    return Array.from({ length: b.w }, (_, x) => {
      for (let y = 0; y < b.h; y++) if (b.cells[y][x]) return b.h - y;
      return 0;
    });
  }
  function holes(b) {
    let n = 0;
    for (let x = 0; x < b.w; x++) {
      let seen = false;
      for (let y = 0; y < b.h; y++) { if (b.cells[y][x]) seen = true; else if (seen) n++; }
    }
    return n;
  }
  function evaluate(b, cleared) {
    const h = colHeights(b);
    let bump = 0;
    for (let i = 1; i < h.length; i++) bump += Math.abs(h[i] - h[i - 1]);
    return W.height * h.reduce((a, c) => a + c, 0) + W.lines * cleared + W.holes * holes(b) + W.bump * bump;
  }

  function moves(b, type) {
    const out = [];
    for (let rot = 0; rot < 4; rot++) {
      const wid = Math.max(...C.PIECES[type][rot].map((c) => c[0])) + 1;
      for (let x = 0; x + wid <= b.w; x++) {
        const p = { type, rot, x, y: 0 };
        if (C.collides(b, p)) continue;
        p.y = C.dropY(b, p);
        const r = C.lock(b, p);
        out.push({ rot, x, board: r.board, cleared: r.cleared });
      }
    }
    return out;
  }

  function chooseMove(b, type, level, rng, nextType) {
    if (type === 'B') { // la bomba va sopra la colonna più alta: distrugge più blocchi
      const h = colHeights(b); return { rot: 0, x: h.indexOf(Math.max(...h)) };
    }
    const all = moves(b, type);
    if (!all.length) return { rot: 0, x: 0 };
    if (rng() < level.noise && Math.max(...colHeights(b)) <= b.h - 5) { // vicino al bordo il bot "si concentra"
      const m = all[Math.floor(rng() * all.length)]; return { rot: m.rot, x: m.x }; }
    let best = null, bs = -Infinity;
    for (const m of all) {
      let s = evaluate(m.board, m.cleared);
      if (level.lookahead && nextType) {
        const nx = moves(m.board, nextType);
        if (nx.length) s += Math.max(...nx.map((n) => evaluate(n.board, n.cleared)));
      }
      if (s > bs) { bs = s; best = m; }
    }
    return { rot: best.rot, x: best.x };
  }

  const api = { chooseMove, holes };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
