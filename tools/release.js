#!/usr/bin/env node
// Nuova versione del gioco: node tools/release.js [patch|minor|major|X.Y.Z]   (senza argomenti: patch)
// Aggiorna version.json, version.js e il ?v= di ogni script in index.html. Chi ha il gioco aperto vede l'avviso di aggiornamento
// e, ricaricando, scarica gli script nuovi (il ?v= diverso evita le copie vecchie nella cache del browser).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), write = (f, s) => fs.writeFileSync(path.join(root, f), s);
const cur = JSON.parse(read('version.json')).version;
const arg = process.argv[2] || 'patch';
let next;
if (/^\d+\.\d+\.\d+$/.test(arg)) next = arg;
else {
  const [M, m, p] = cur.split('.').map(Number);
  next = { major: [M + 1, 0, 0], minor: [M, m + 1, 0], patch: [M, m, p + 1] }[arg];
  if (!next) { console.error('Uso: node tools/release.js [patch|minor|major|X.Y.Z]'); process.exit(1); }
  next = next.join('.');
}
write('version.json', JSON.stringify({ version: next }, null, 2).replace(/\{\n  /, '{ ').replace(/\n\}/, ' }') + '\n');
write('version.js', read('version.js').replace(/const VERSION = '[^']*'/, `const VERSION = '${next}'`));
write('index.html', read('index.html').replace(/<script src="([\w.-]+\.js)(\?v=[^"]*)?"><\/script>/g, `<script src="$1?v=${next}"></script>`));
console.log(`${cur} → ${next}`);
