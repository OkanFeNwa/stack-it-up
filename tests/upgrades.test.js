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
  assert.ok(b.noise < a.noise); assert.ok(b.actionsPerSec > a.actionsPerSec); assert.ok(b.fallInterval < a.fallInterval);
});
test('senza bot il negozio mostra solo il bot, anche con tanti punti', () => {
  const v = U.shopView({ points: 0, earned: 1e6, lv: {} });
  assert.deepEqual(v.visible, ['botUnlock']); assert.equal(v.teaser, null);
});
test('comprato il bot compaiono gli altri upgrade', () => {
  const v = U.shopView({ points: 0, earned: 1e6, lv: { botUnlock: 1 } });
  assert.deepEqual(v.visible, ['botUnlock', 'botSpeed']);
});
test('gli upgrade compaiono a tappe, con la soglia del precedente', () => {
  let v = U.shopView({ lv: { botUnlock: 1, botSpeed: 1 } });
  assert.deepEqual(v.teaser, { ids: ['botIntel'], from: 'botSpeed', have: 1, need: 3 });
  assert.ok(!v.visible.includes('botIntel'));
  v = U.shopView({ lv: { botUnlock: 1, botSpeed: 3 } });
  assert.ok(v.visible.includes('botIntel')); assert.equal(v.teaser.ids[0], 'lookahead');
});
test('due upgrade della stessa tappa compaiono insieme', () => {
  const v = U.shopView({ lv: { botUnlock: 1, botSpeed: 3, botIntel: 3, lookahead: 1 } });
  assert.ok(v.visible.includes('blockValue') && v.visible.includes('boardW'));
  assert.deepEqual(v.teaser.ids, ['lineMult', 'skillBomb']);
});
test('costi: progressivi e abilità con requisiti', () => {
  assert.ok(U.cost('botSpeed', 49) > 50 * U.cost('botSpeed', 24) / 50); // cresce sempre di più
  assert.ok(U.cost('botSpeed', 10) - U.cost('botSpeed', 9) > U.cost('botSpeed', 9) - U.cost('botSpeed', 8));
  assert.equal(U.UPGRADES.find((u) => u.id === 'botSpeed').max, 50);
  assert.equal(U.UPGRADES.find((u) => u.id === 'extraPieces').max, 10);
  assert.equal(U.buy({ points: 1e9, lv: {} }, 'bombCd'), null); // serve prima la bomba
  assert.ok(U.buy({ points: 1e9, lv: { skillBomb: 1 } }, 'bombCd'));
});
test('abilità: raggio bomba, oro, turbo da 2x a 5x', () => {
  assert.equal(U.bombRadius({ lv: {} }), 1.5); assert.equal(U.bombRadius({ lv: { bombArea: 5 } }), 4);
  assert.ok(U.skillCooldown({ lv: { bombCd: 5 } }, 'skillBomb') < U.skillCooldown({ lv: {} }, 'skillBomb'));
  assert.equal(U.turboMult({ lv: { skillTurbo: 1 } }), 2); assert.equal(U.turboMult({ lv: { skillTurbo: 5 } }), 5);
  assert.equal(U.diamondChance({ lv: {} }), 0); assert.ok(U.goldBlocks({ lv: { goldCount: 5 } }) > U.goldBlocks({ lv: {} }));
});
test('il bot al livello 0 è lento e sbaglia spesso', () => {
  const l = U.botLevel(st(0));
  assert.ok(l.actionsPerSec <= 2 && l.noise >= 0.5 && l.fallInterval >= 0.9);
});
