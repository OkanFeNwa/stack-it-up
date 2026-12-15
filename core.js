(function () {
  const BASE = {
    I: [[0, 0], [1, 0], [2, 0], [3, 0]],
    O: [[0, 0], [1, 0], [0, 1], [1, 1]],
    T: [[0, 0], [1, 0], [2, 0], [1, 1]],
    S: [[1, 0], [2, 0], [0, 1], [1, 1]],
    Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
    J: [[0, 0], [0, 1], [1, 1], [2, 1]],
    L: [[2, 0], [0, 1], [1, 1], [2, 1]],
    // Pezzi extra: ogni livello di "extraPieces" ne sblocca uno, in quest'ordine
    C: [[0, 0], [0, 1], [1, 1]],
    D: [[0, 0], [1, 0]],
    P: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],
    U: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
    V: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
    M: [[0, 0]],
    Y: [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]],
    Q: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
    F: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],
    X: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
    B: [[0, 0]], // la bomba (abilità): un solo blocco, non è nei pezzi normali
  };
  const STANDARD = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'], EXTRA = ['C', 'D', 'P', 'U', 'V', 'M', 'Y', 'Q', 'F', 'X'];
  // Blocchi speciali sul campo: oro vale 3x, diamante 5x quando la riga viene completata.
  // Ghiaccio (ICE): una riga completa con un blocco di ghiaccio non sparisce subito: il ghiaccio si incrina (CRACK) e la riga va via al colpo dopo; vale il doppio.
  const GOLD = 100, DIAMOND = 101, ICE = 102, CRACK = 103, CELL_VALUE = { 100: 3, 101: 5, 102: 2, 103: 2 };
  const norm = (c) => {
    const mx = Math.min(...c.map((p) => p[0])), my = Math.min(...c.map((p) => p[1]));
    return c.map(([x, y]) => [x - mx, y - my]);
  };
  const PIECES = {};
  for (const [t, cells] of Object.entries(BASE)) {
    const rots = []; let c = cells;
    for (let i = 0; i < 4; i++) { rots.push(norm(c)); c = c.map(([x, y]) => [-y, x]); }
    PIECES[t] = rots;
  }
  const TYPES = STANDARD.concat(EXTRA); // l'indice+1 è l'id colore sul campo
  const cellsOf = (p) => PIECES[p.type][((p.rot % 4) + 4) % 4];

  const newBoard = (w, h) => ({ w, h, cells: Array.from({ length: h }, () => Array(w).fill(0)) });

  function collides(b, p) {
    for (const [dx, dy] of cellsOf(p)) {
      const x = p.x + dx, y = p.y + dy;
      if (x < 0 || x >= b.w || y >= b.h) return true;
      if (y >= 0 && b.cells[y][x]) return true;
    }
    return false;
  }

  function rotate(b, p, dir) {
    const r = { ...p, rot: p.rot + dir };
    for (const dx of [0, 1, -1, 2, -2]) {
      const q = { ...r, x: r.x + dx };
      if (!collides(b, q)) return q;
    }
    return p;
  }

  function dropY(b, p) {
    let q = { ...p };
    while (!collides(b, { ...q, y: q.y + 1 })) q.y++;
    return q.y;
  }

  function lock(b, p) {
    const cells = b.cells.map((r) => r.slice());
    const id = TYPES.indexOf(p.type) + 1;
    for (const [dx, dy] of cellsOf(p)) {
      const y = p.y + dy;
      if (y >= 0) cells[y][p.x + dx] = id;
    }
    const rows = [];
    cells.forEach((r, y) => { if (r.every(Boolean)) { if (r.includes(ICE)) { for (let x = 0; x < r.length; x++) if (r[x] === ICE) r[x] = CRACK; } else rows.push(y); } }); // riga col ghiaccio: si incrina e resta
    const kept = cells.filter((_, y) => !rows.includes(y));
    const cleared = rows.length;
    // moltiplicatore medio delle righe completate (oro/diamante pesano di più)
    const mult = rows.length ? rows.reduce((s, y) => s + cells[y].reduce((a, v) => a + (CELL_VALUE[v] || 1), 0) / b.w, 0) / rows.length : 1;
    while (kept.length < b.h) kept.unshift(Array(b.w).fill(0));
    return { board: { w: b.w, h: b.h, cells: kept }, cleared, rows, mult };
  }

  // Laser: toglie le `n` righe non vuote più in basso (come una riga completata, con oro e diamante che pesano di più).
  function clearBottom(b, n) {
    const rows = [];
    for (let y = b.h - 1; y >= 0 && rows.length < n; y--) if (b.cells[y].some(Boolean)) rows.push(y);
    const kept = b.cells.filter((_, y) => !rows.includes(y)).map((r) => r.slice());
    const mult = rows.length ? rows.reduce((s, y) => s + b.cells[y].reduce((a, v) => a + (CELL_VALUE[v] || 1), 0) / b.w, 0) / rows.length : 1;
    while (kept.length < b.h) kept.unshift(Array(b.w).fill(0));
    return { board: { w: b.w, h: b.h, cells: kept }, cleared: rows.length, rows, mult };
  }

  // Ancorato in basso a sinistra; se si rimpicciolisce, i blocchi fuori vengono tagliati.
  function resize(b, w, h) {
    const n = newBoard(w, h);
    for (let k = 0; k < Math.min(b.h, h); k++)
      for (let x = 0; x < Math.min(b.w, w); x++) n.cells[h - 1 - k][x] = b.cells[b.h - 1 - k][x];
    return n;
  }

  const api = { PIECES, TYPES, STANDARD, EXTRA, GOLD, DIAMOND, ICE, CRACK, newBoard, collides, rotate, dropY, lock, clearBottom, resize, cellsOf };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
