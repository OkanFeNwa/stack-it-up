const test = require('node:test'), assert = require('node:assert');
const C = require('../challenges.js');
const base = () => ({ points: 100, lines: 0, earned: 0, time: 0, rate: 10, lv: { botUnlock: 1 }, mascot: 4, st: {} });
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const D1 = new Date(2026, 11, 15, 10).getTime(); // martedì

test('una sfida al giorno e una a settimana, solo tipi disponibili', () => {
  const ch = C.chEnsure(base(), D1, seq(0));
  assert.ok(ch.day && ch.week); assert.equal(ch.day.got, false); assert.equal(ch.day.rr, false);
  assert.ok(C.chKinds(base()).includes('events') && !C.chKinds(base()).includes('bombs'));
  assert.deepEqual(C.chKinds({ ...base(), lv: {}, mascot: 0 }), ['lines', 'earned', 'time']);
});
test('le sfide restano per tutto il giorno e cambiano a mezzanotte; la settimana dal lunedì', () => {
  const s = { ...base(), ch: C.chEnsure(base(), D1, seq(0)) };
  assert.equal(C.chEnsure(s, D1 + 3600e3 * 5), null);
  const next = C.chEnsure(s, D1 + 24 * 3600e3, seq(0.5)); // mercoledì: nuovo giorno, stessa settimana
  assert.notEqual(next.d, s.ch.d); assert.equal(next.w, s.ch.w); assert.equal(next.week, s.ch.week);
  const mon = C.chEnsure(s, new Date(2026, 11, 21, 9).getTime(), seq(0.5)); // lunedì dopo
  assert.notEqual(mon.w, s.ch.w); assert.notEqual(mon.week, s.ch.week);
});
test('progresso a partire dal momento della sfida, premio una sola volta, proporzionato al ritmo', () => {
  let s = { ...base(), ch: { d: 'x', w: 'y', day: { k: 'lines', goal: 10, base: 5, rr: false, got: false }, week: { k: 'lines', goal: 60, base: 5, rr: false, got: false } } };
  assert.equal(C.chProgress(s, s.ch.day), 0); assert.equal(C.chClaim(s, 'day'), null);
  s = { ...s, lines: 8, st: { lines: 4 } }; // vita 12: 7 su 10
  assert.equal(C.chProgress(s, s.ch.day), 7); assert.equal(C.chClaim(s, 'day'), null);
  s = { ...s, lines: 12 }; const r = C.chClaim(s, 'day');
  assert.equal(r.points, C.chReward(s, 'day')); assert.equal(r.state.points, 100 + r.points); assert.equal(C.chClaim(r.state, 'day'), null);
  assert.ok(C.chReward({ ...s, rate: 0 }, 'day') === 100 && C.chReward({ ...s, rate: 0 }, 'week') === 600); // minimo
  assert.ok(C.chReward({ ...s, rate: 1000 }, 'week') > C.chReward({ ...s, rate: 1000 }, 'day'));
});
test('cambio sfida: una volta sola, non se già completata, tipo diverso', () => {
  let s = { ...base(), ch: { d: 'x', w: 'y', day: { k: 'lines', goal: 10, base: 0, rr: false, got: false }, week: { k: 'time', goal: 3600, base: 0, rr: false, got: false } } };
  const r = C.chReroll(s, 'day', seq(0)); assert.notEqual(r.ch.day.k, 'lines'); assert.equal(r.ch.day.rr, true); assert.equal(r.ch.week, s.ch.week);
  assert.equal(C.chReroll(r, 'day'), null); // già cambiata
  assert.equal(C.chReroll({ ...s, lines: 10 }, 'day'), null); // completata: si riscuote
});
