const test = require('node:test'), assert = require('node:assert');
const C = require('../core.js');
const full = (b) => b.cells.flat().filter(Boolean).length;
test('lock 2 righe insieme: cleared 2 e campo vuoto', () => {
  const b = C.newBoard(4, 6);
  b.cells[5] = [1, 0, 0, 1]; b.cells[4] = [1, 0, 0, 1];
  const r = C.lock(b, { type: 'O', rot: 0, x: 1, y: 4 });
  assert.equal(r.cleared, 2);
  assert.deepEqual(r.rows, [4, 5]);
  assert.equal(full(r.board), 0);
});
test('lock 1 riga: le righe superiori scendono', () => {
  const b = C.newBoard(4, 6);
  b.cells[5] = [1, 1, 1, 0]; b.cells[3] = [1, 0, 0, 0];
  const r = C.lock(b, { type: 'I', rot: 1, x: 3, y: 2 });
  assert.equal(r.cleared, 1);
  assert.equal(r.board.cells[4][0], 1);
});
test('rotate vicino al muro non esce dal campo', () => {
  const b = C.newBoard(6, 12);
  for (const x of [0, 5]) for (let rot = 0; rot < 4; rot++) {
    const p = C.rotate(b, { type: 'I', rot, x, y: 3 }, 1);
    assert.equal(C.collides(b, p), false);
  }
});
test('resize non perde blocchi', () => {
  const b = C.newBoard(6, 12);
  b.cells[11][0] = 1; b.cells[11][5] = 2; b.cells[10][3] = 3;
  assert.equal(full(C.resize(b, 8, 14)), 3);
});
test('dropY porta il pezzo a terra', () => {
  const b = C.newBoard(6, 12);
  assert.equal(C.dropY(b, { type: 'O', rot: 0, x: 0, y: 0 }), 10);
});
test('7 pezzi standard + extra, tutti normalizzati e con 4 rotazioni', () => {
  assert.equal(C.STANDARD.length, 7);
  for (const t of C.TYPES) {
    assert.equal(C.PIECES[t].length, 4);
    for (const r of C.PIECES[t]) assert.ok(Math.min(...r.map((c) => c[0])) === 0 && Math.min(...r.map((c) => c[1])) === 0);
  }
});

test('oro e diamante pesano di più nel moltiplicatore della riga', () => {
  const b = C.newBoard(5, 1); b.cells[0] = [C.GOLD, C.DIAMOND, 1, 0, 0];
  const r = C.lock(b, { type: 'D', rot: 0, x: 3, y: 0 }); // riga completa: (3+5+1+1+1)/5
  assert.equal(r.cleared, 1); assert.ok(Math.abs(r.mult - 2.2) < 1e-9);
});
test('ci sono 10 pezzi extra e la bomba è un solo blocco', () => {
  assert.equal(C.EXTRA.length, 10); assert.equal(C.PIECES.B[0].length, 1);
  assert.ok(!C.TYPES.includes('B'));
});

test('clearBottom toglie le righe non vuote più in basso', () => {
  const b = C.newBoard(4, 5);
  b.cells[4] = [1, 1, 1, 0]; b.cells[3] = [C.GOLD, 1, 0, 0]; b.cells[2] = [2, 0, 0, 0];
  const r = C.clearBottom(b, 2);
  assert.equal(r.cleared, 2); assert.deepEqual(r.rows, [4, 3]);
  assert.deepEqual(r.board.cells[4], [2, 0, 0, 0]); assert.equal(r.board.cells.length, 5);
  assert.ok(r.mult > 1);                                                                   // la riga con l'oro pesa di più
  const e = C.clearBottom(C.newBoard(4, 5), 3);
  assert.equal(e.cleared, 0); assert.equal(e.mult, 1);
});

test('ghiaccio: una riga completa con ghiaccio si incrina e resta; al colpo dopo sparisce e vale il doppio', () => {
  const C = require('../core.js');
  const b = C.newBoard(4, 3); b.cells[2] = [C.ICE, 1, 1, 0];
  const p = { type: 'M', rot: 0, x: 3, y: 2 };
  const r = C.lock(b, p);
  assert.equal(r.cleared, 0); assert.equal(r.board.cells[2][0], C.CRACK); assert.ok(r.board.cells[2].every(Boolean)); // si incrina e la riga resta
  const r2 = C.lock(r.board, { type: 'M', rot: 0, x: 0, y: 1 }); // un altro pezzo qualsiasi
  assert.equal(r2.cleared, 1);
  assert.ok(r2.mult > 1); // il ghiaccio incrinato vale 2
});
