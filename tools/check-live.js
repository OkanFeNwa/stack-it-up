// Controlla il sito pubblicato dopo un rilascio: node tools/check-live.js [url] [--wait=secondi]
// Verifica che version.json online sia quello del repository, che index.html carichi e che ogni script (col suo ?v=) risponda.
// Con --wait riprova ogni 15 secondi finché il sito non si aggiorna (GitHub Pages ci mette uno o due minuti).
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2), base = (args.find((a) => /^https?:/.test(a)) || 'https://stackitup.okanne.it').replace(/\/$/, '');
const wait = +((args.find((a) => a.startsWith('--wait=')) || '--wait=0').split('=')[1]) * 1000;
const want = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8')).version;
const get = async (p, text = true) => { const r = await fetch(base + p + (p.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error(p + ' → HTTP ' + r.status); return text ? r.text() : r; };

async function check() {
  const live = JSON.parse(await get('/version.json')).version;
  if (live !== want) throw new Error('versione online ' + live + ', attesa ' + want);
  const html = await get('/');
  if (!html.includes('Stack It Up')) throw new Error('index.html inatteso');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  if (!scripts.length) throw new Error('nessuno script trovato in index.html');
  for (const s of scripts) {
    if (!s.includes('?v=' + want)) throw new Error('lo script ' + s + ' non ha ?v=' + want);
    const body = await get('/' + s); if (body.length < 50) throw new Error(s + ' è vuoto');
  }
  for (const f of ['/manifest.webmanifest', '/sw.js', '/icons/icon-192.png']) await get(f, false);
  return scripts.length;
}
(async () => {
  const end = Date.now() + wait; let err;
  for (;;) {
    try { const n = await check(); console.log('OK: ' + base + ' è alla versione ' + want + ' (' + n + ' script, manifest, service worker e icone raggiungibili)'); return; }
    catch (e) { err = e; if (Date.now() >= end) break; console.log('in attesa… (' + e.message + ')'); await new Promise((r) => setTimeout(r, 15000)); }
  }
  console.error('ERRORE: ' + err.message); process.exit(1);
})();
