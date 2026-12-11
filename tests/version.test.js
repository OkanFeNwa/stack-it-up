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
