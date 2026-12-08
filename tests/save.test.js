const test = require('node:test'), assert = require('node:assert');
const S = require('../save.js'), I = require('../i18n.js');
test('round trip', () => {
  const s = S.newState(); s.points = 123; s.lv.botSpeed = 4;
  const r = S.deserialize(S.serialize(s));
  assert.equal(r.ok, true); assert.deepEqual(r.state, s);
});
test('testo non JSON → errore', () => assert.equal(S.deserialize('ciao').ok, false));
test('versione sconosciuta → errore', () => assert.equal(S.deserialize(JSON.stringify({ version: 99, state: {} })).ok, false));
test('punti non numerici → errore', () => assert.equal(S.deserialize(JSON.stringify({ version: 1, state: { points: 'x', lv: {} } })).ok, false));
test('tutte le lingue hanno le chiavi di en', () => {
  for (const l of Object.keys(I.STRINGS)) assert.deepEqual(Object.keys(I.STRINGS[l]).sort(), Object.keys(I.STRINGS.en).sort(), l);
});
test('detectLang', () => {
  assert.equal(I.detectLang('fr-CA'), 'fr'); assert.equal(I.detectLang('ja'), 'en');
  assert.equal(I.t('it', 'nonEsiste'), 'nonEsiste');
});
test('tasti di default: 2 slot per azione e nessun tasto in doppio', () => {
  const seen = new Set();
  for (const [act, slots] of Object.entries(S.DEFAULT_KEYS)) {
    assert.equal(slots.length, 2, act);
    for (const k of slots.filter(Boolean)) { assert.ok(!seen.has(k), 'doppio: ' + k); seen.add(k); }
  }
  assert.ok(!seen.has('p') && !seen.has('escape'));
  assert.deepEqual(S.hydrate({ points: 0, lv: {} }).settings.keys, S.DEFAULT_KEYS);
});
test('migrazione: vecchio default di ruota (Su+X) passa a Su+W, un tasto personalizzato resta', () => {
  const old = S.hydrate({ points: 0, lv: {}, settings: { keys: { ...S.DEFAULT_KEYS, rotate: ['arrowup', 'x'] } } });
  assert.deepEqual(old.settings.keys.rotate, ['arrowup', 'w']);
  const mine = S.hydrate({ points: 0, lv: {}, settings: { keys: { ...S.DEFAULT_KEYS, rotate: ['k', null] } } });
  assert.deepEqual(mine.settings.keys.rotate, ['k', null]);
});
test('salvataggi vecchi ricevono i campi del prestigio', () => {
  const s = S.hydrate({ points: 1, lv: {} });
  assert.equal(s.pp, 0); assert.equal(s.ppTotal, 0); assert.deepEqual(s.plv, {}); assert.equal(s.prestiges, 0);
  assert.equal(S.deserialize(JSON.stringify({ version: 1, state: { points: 1, lv: {}, plv: { pBot: -1 } } })).ok, false);
});
