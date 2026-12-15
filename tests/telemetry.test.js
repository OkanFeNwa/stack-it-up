const test = require('node:test'), assert = require('node:assert');
const Tm = require('../telemetry.js'), Ac = require('../achievements.js'), U = require('../upgrades.js'), Sv = require('../save.js'), St = require('../stats.js');
global.window = undefined;

test('snapshot: solo numeri di gioco, nessun dato personale, forma attesa dalle regole', () => {
  const s = { ...Sv.newState(), time: 100, earned: 5000, lines: 50, prestiges: 2, ppTotal: 5, lang: 'it', st: { time: 3600, earned: 1e6, lines: 400, best: 4, first: { botUnlock: 30 }, lbName: 'Mario Rossi' }, lv: { botSpeed: 4, bad_key: 1, ok: -3 }, plv: { pBot: 1 }, ach: { a: 1, b: 2 } };
  const sn = Tm.tmSnapshot(s, { version: '1.13.0', mobile: true, now: 5 });
  assert.equal(sn.t, 3700); assert.equal(sn.earned, 1005000); assert.equal(sn.lines, 450); assert.equal(sn.reb, 2); assert.equal(sn.ach, 2);
  assert.deepEqual(sn.lv, { botSpeed: 4 }); // chiavi non valide e numeri negativi scartati
  assert.equal(sn.plat, 'mobile'); assert.deepEqual(sn.first, { botUnlock: 30 });
  assert.ok(!JSON.stringify(sn).includes('Mario')); // il soprannome della classifica non esce
  const keys = Object.keys(sn).sort(); assert.deepEqual(keys, ['ach', 'earned', 'elv', 'first', 'lines', 'lv', 'pieces', 'plat', 'plv', 'ppt', 'reb', 'run', 'set', 'st', 't', 'upd', 'v'].sort());
});

test('trackFirst: registra il primo acquisto una volta sola', () => {
  const s = { ...Sv.newState(), time: 120, lv: { botUnlock: 1 }, st: {} };
  const f = Tm.trackFirst(s); assert.deepEqual(f, { botUnlock: 120 });
  assert.equal(Tm.trackFirst({ ...s, st: { first: f } }), null);
  assert.deepEqual(Tm.trackFirst({ ...s, time: 400, lv: { botUnlock: 1, botSpeed: 1 }, st: { first: f } }), { botUnlock: 120, botSpeed: 400 });
});

test('analisi: adozione, livello medio e indizi', () => {
  const rows = [];
  for (let i = 0; i < 20; i++) rows.push({ v: '1.13.0', plat: i % 2 ? 'mobile' : 'desktop', t: 3600, reb: i < 10 ? 0 : 1, lv: { botSpeed: 45 }, plv: {}, elv: {}, first: { botSpeed: 120 + i * 10, ...(i < 2 ? { skillTurbo: 3000 } : {}) }, set: { bot: true, buyer: 'offline', gest: true } });
  const a = St.analyze(rows, U), up = (id) => a.upgrades.find((u) => u.id === id);
  assert.equal(a.players, 20); assert.equal(a.rebirths.none, 10); assert.equal(a.rebirths.one, 10);
  assert.equal(up('botSpeed').ownersPct, 100); assert.ok(up('botSpeed').flags.includes('maxed')); // 45/50 = 90%
  assert.equal(up('skillTurbo').owners, 2); assert.ok(up('skillTurbo').flags.includes('low')); // 10% dei giocatori
  assert.equal(up('skillTurbo').medFirstMin, 50);
  assert.equal(St.analyze([], U).players, 0);
});
