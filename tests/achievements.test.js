const test = require('node:test'), assert = require('node:assert');
const T = Object.assign({}, require('../achievements.js'), require('../upgrades.js'), require('../save.js'), require('../i18n.js'));

test('ogni obiettivo ha id unico, nome nelle 5 lingue e descrizione', () => {
  const ids = new Set();
  for (const a of T.ACHIEVEMENTS) {
    assert.ok(!ids.has(a.id), a.id); ids.add(a.id);
    assert.equal(a.name.length, 5, a.id);
    for (const l of ['en', 'it', 'es', 'fr', 'de']) {
      assert.ok(T.achName(a, l), a.id + l);
      assert.ok(T.STRINGS[l]['achD_' + (['bot', 'skills5', 'extra', 'tree', 'cloud'].includes(a.kind) ? a.id : a.kind)], a.id + l);
    }
  }
});

test('stato nuovo: nessun obiettivo; le statistiche a vita sommano le partite passate', () => {
  const s = T.newState();
  assert.deepEqual(T.achFresh(s, T.PRESTIGE), []);
  const p = T.prestige({ ...s, earned: 1e7, lines: 300, time: 7200, lv: { botUnlock: 1 } });
  assert.equal(p.earned, 0); assert.equal(T.achLife(p, 'lines'), 300); assert.equal(T.achLife({ ...p, lines: 5 }, 'lines'), 305);
  const q = T.prestige({ ...p, earned: 4e7, lines: 10, time: 100 });
  assert.equal(T.achLife(q, 'earned'), 5e7); assert.equal(T.achLife(q, 'time'), 7300);
});

test('soglie e obiettivi speciali', () => {
  const s = { ...T.newState(), lines: 10, earned: 1000, st: { best: 4, bombs: 10 }, prestiges: 1, lv: { botUnlock: 1 } };
  const f = T.achFresh(s, T.PRESTIGE);
  for (const id of ['lines1', 'earn1', 'clear1', 'bomb1', 'reb1', 'bot']) assert.ok(f.includes(id), id);
  for (const id of ['lines2', 'earn2', 'clear2', 'tree', 'cloud']) assert.ok(!f.includes(id), id);
  assert.ok(!T.achFresh({ ...s, ach: { lines1: 1 } }, T.PRESTIGE).includes('lines1'));
  const full = { ...T.newState(), plv: Object.fromEntries(T.PRESTIGE.map((u) => [u.id, u.max])) };
  assert.ok(T.achFresh(full, T.PRESTIGE).includes('tree'));
});

test('abilità e pezzi extra si ricordano anche dopo la rinascita', () => {
  let s = { ...T.newState(), lv: { skillBomb: 1, skillGold: 1, skillTurbo: 1, skillLaser: 1, skillRain: 1, extraPieces: 10 } };
  s = { ...s, st: T.achRemember(s) };
  assert.ok(T.achFresh(s, T.PRESTIGE).includes('skills5'));
  const after = T.prestige({ ...s, earned: 1e7 });
  assert.deepEqual(after.lv.skillLaser, undefined);
  const f = T.achFresh(after, T.PRESTIGE);
  assert.ok(f.includes('skills5') && f.includes('extra'));
});

test('i salvataggi vecchi si completano con ach e st', () => {
  const h = T.hydrate({ points: 5, lv: {} });
  assert.deepEqual(h.ach, {}); assert.deepEqual(h.st, {});
});
