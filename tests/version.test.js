const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const V = require('../version.js');
const root = path.join(__dirname, '..');

test('newerVersion: confronto numerico, non alfabetico', () => {
  assert.equal(V.newerVersion('1.0.1', '1.0.0'), true);
  assert.equal(V.newerVersion('1.10.0', '1.9.0'), true);
  assert.equal(V.newerVersion('2.0.0', '1.99.99'), true);
  assert.equal(V.newerVersion('1.0.0', '1.0.0'), false);
  assert.equal(V.newerVersion('1.0.0', '1.0.1'), false); // la pagina può essere più nuova del sito (cache): niente avviso
  assert.equal(V.newerVersion('', '1.0.0'), false);
  assert.equal(V.newerVersion('abc', '1.0.0'), false);
});

test('la versione è la stessa in version.json, version.js e nei parametri ?v= di index.html', () => {
  const json = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).version;
  assert.equal(V.VERSION, json, 'version.js e version.json non coincidono: usa node tools/release.js');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const tags = [...html.matchAll(/<script src="([\w.-]+\.js)(\?v=([^"]*))?"><\/script>/g)];
  assert.ok(tags.length >= 10);
  for (const t of tags) assert.equal(t[3], json, t[1] + ' deve avere ?v=' + json + ' (usa node tools/release.js)');
});

test('changelog: la voce in cima è la versione attuale, le versioni scendono e ogni lingua ha le note', () => {
  const C = require('../changelog.js');
  assert.equal(C.CHANGELOG[0].v, V.VERSION, 'manca la voce ' + V.VERSION + ' in cima a changelog.js');
  for (let i = 1; i < C.CHANGELOG.length; i++) assert.ok(V.newerVersion(C.CHANGELOG[i - 1].v, C.CHANGELOG[i].v), 'ordine delle versioni: ' + C.CHANGELOG[i].v);
  for (const e of C.CHANGELOG) {
    assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/);
    for (const l of ['en', 'it', 'es', 'fr', 'de']) assert.ok(Array.isArray(e.notes[l]) && e.notes[l].length && e.notes[l].every((s) => s.trim()), e.v + ' senza note in ' + l);
  }
});

test('changelog: il tipo di versione si ricava dalla cifra che cambia', () => {
  const C = require('../changelog.js');
  assert.deepEqual(C.CHANGELOG.map((_, i) => C.kindOf(i)), ['patch', 'balance', 'patch', 'patch', 'patch', 'patch', 'balance', 'balance', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'patch', 'balance', 'game']); // 1.24.0, 1.23.1, 1.23.0, 1.22.0, 1.21.0, 1.20.0, 1.19.2, 1.19.1, 1.19.0, 1.18.0, 1.17.0, 1.16.0, 1.15.0, 1.14.0, 1.13.0, 1.12.0, 1.11.0, 1.10.0, 1.9.0, 1.8.0, 1.7.0, 1.6.0, 1.5.0, 1.4.0, 1.3.0, 1.2.0, 1.1.0, 1.0.1, 1.0.0
});

test('bump: game azzera patch e bilanciamento, patch azzera il bilanciamento, balance cambia solo l\'ultima cifra', () => {
  assert.equal(V.bump('1.2.3', 'game'), '2.0.0');
  assert.equal(V.bump('1.2.3', 'patch'), '1.3.0');
  assert.equal(V.bump('1.2.3', 'balance'), '1.2.4');
  // l'esempio: 1.0.0 → bilanciamento → patch → cambio di versione
  assert.equal(V.bump('1.0.0', 'balance'), '1.0.1');
  assert.equal(V.bump('1.0.1', 'patch'), '1.1.0');
  assert.equal(V.bump('1.1.0', 'game'), '2.0.0');
  assert.equal(V.bump('1.0.0', 'altro'), null);
});
