const test = require('node:test'), assert = require('node:assert');
const U = require('../upgrades.js');
const st = (points, lv = {}) => ({ points, lv });
test('buy deduce i punti e alza il livello', () => {
  const c = U.cost('botSpeed', 0);
  const s = U.buy(st(c + 5), 'botSpeed');
  assert.equal(s.points, 5); assert.equal(s.lv.botSpeed, 1);
});
test('buy senza punti → null', () => assert.equal(U.buy(st(0), 'botSpeed'), null));
test('buy al massimo → null', () => assert.equal(U.buy(st(1e12, { botUnlock: 1 }), 'botUnlock'), null));
test('4 linee valgono più di 4x una linea', () => {
  const s = st(0);
  assert.ok(U.scoreForClear(s, 4) > 4 * U.scoreForClear(s, 1));
});
test('fmt', () => {
  assert.equal(U.fmt(1500), '1500'); assert.equal(U.fmt(15000), '15K');
  assert.equal(U.fmt(42), '42');
  for (const v of [1e40, 1e300, Infinity, NaN]) assert.doesNotMatch(U.fmt(v), /NaN|Infinity/);
});
test('botLevel: noise cala con botIntel, velocità sale', () => {
  const a = U.botLevel(st(0, { botIntel: 0, botSpeed: 0 })), b = U.botLevel(st(0, { botIntel: 10, botSpeed: 10 }));
  assert.ok(b.noise < a.noise); assert.ok(b.piecesPerSec > a.piecesPerSec);
});
