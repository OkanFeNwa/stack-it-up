const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../sync.js');
const V = require('../save.js');

const base = { uid: 'u', cloudSig: 9, pristine: false };
const meta = { uid: 'u', syncedAt: 100, sig: 1 };

test('hashText: stessa stringa, stessa impronta; stringhe diverse, impronte diverse', () => {
  assert.equal(S.hashText('abc'), S.hashText('abc'));
  assert.notEqual(S.hashText('abc'), S.hashText('abd'));
});

test('isPristine: vero per un giocatore nuovo, falso appena ha progressi', () => {
  assert.equal(S.isPristine(V.newState()), true);
  assert.equal(S.isPristine({ ...V.newState(), earned: 10 }), false);
  assert.equal(S.isPristine({ ...V.newState(), lv: { botSpeed: 1 } }), false);
  assert.equal(S.isPristine({ ...V.newState(), prestiges: 1 }), false);
});

test('decide: niente salvataggio online → si carica il locale (o niente, se è vuoto)', () => {
  assert.equal(S.decide({ ...base, meta, cloudAt: null, localSig: 1 }), 'upload');
  assert.equal(S.decide({ ...base, meta, cloudAt: null, localSig: 1, pristine: true }), 'none');
});

test('decide: salvataggi identici → same, senza chiedere nulla', () => {
  assert.equal(S.decide({ ...base, meta: {}, cloudAt: 5, cloudSig: 3, localSig: 3 }), 'same');
});

test('decide: primo collegamento: dispositivo vuoto scarica, con progressi si sceglie', () => {
  assert.equal(S.decide({ ...base, meta: {}, cloudAt: 5, localSig: 1, pristine: true }), 'download');
  assert.equal(S.decide({ ...base, meta: {}, cloudAt: 5, localSig: 1 }), 'conflict');
  assert.equal(S.decide({ ...base, meta: { uid: 'altro', syncedAt: 5, sig: 1 }, cloudAt: 5, localSig: 1 }), 'conflict');
});

test('decide: già collegato, online invariato → carica solo se il locale è cambiato', () => {
  assert.equal(S.decide({ ...base, meta, cloudAt: 100, localSig: 1 }), 'none');
  assert.equal(S.decide({ ...base, meta, cloudAt: 100, localSig: 2 }), 'upload');
});

test('decide: già collegato, online cambiato altrove → scarica, o conflitto se il locale è cambiato', () => {
  assert.equal(S.decide({ ...base, meta, cloudAt: 200, localSig: 1 }), 'download');
  assert.equal(S.decide({ ...base, meta, cloudAt: 200, localSig: 2 }), 'conflict');
});

test('summary: rinascite, PP totali e punti guadagnati', () => {
  assert.deepEqual(S.summary({ prestiges: 2, ppTotal: 7, earned: 1234.9 }), { n: 2, pp: 7, pts: 1234 });
  assert.deepEqual(S.summary({}), { n: 0, pp: 0, pts: 0 });
});
