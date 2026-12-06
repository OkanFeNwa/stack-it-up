const test = require('node:test'), assert = require('node:assert');
const C = require('../core.js'), B = require('../bot.js');
const apply = (b, type, m) => { const p = { type, rot: m.rot, x: m.x, y: 0 }; p.y = C.dropY(b, p); return C.lock(b, p); };
test('noise 0 completa una riga quando può', () => {
  const b = C.newBoard(4, 6);
  const m = B.chooseMove(b, 'I', { noise: 0, lookahead: 0 }, () => 0.5);
  assert.equal(apply(b, 'I', m).cleared, 1);
});
test('noise 1 dà sempre una mossa valida', () => {
  const b = C.newBoard(6, 12);
  for (const t of C.TYPES) {
    const m = B.chooseMove(b, t, { noise: 1, lookahead: 0 }, () => 0.3);
    assert.equal(C.collides(b, { type: t, rot: m.rot, x: m.x, y: 0 }), false);
  }
});
test('non crea buchi se esiste una mossa senza buchi', () => {
  const b = C.newBoard(4, 6);
  b.cells[5] = [1, 1, 0, 0];
  const m = B.chooseMove(b, 'O', { noise: 0, lookahead: 0 }, () => 0.5);
  const r = apply(b, 'O', m);
  assert.equal(B.holes(r.board), 0);
});
