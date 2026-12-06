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
