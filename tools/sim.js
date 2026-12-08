// Simulatore di bilanciamento: gioca al posto del giocatore (prima a mano, poi col bot) e compra
// sempre l'upgrade visibile più economico appena può. Stampa quando compaiono/si comprano le cose.
// Uso: node tools/sim.js [ore] [seed]
const C = require('../core.js'), B = require('../bot.js'), U = require('../upgrades.js');

const HOURS = +process.argv[2] || 3;
let seed = +process.argv[3] || 1;
const rng = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; // riproducibile

const MANUAL_LINE_EVERY = 12;  // secondi per riga completata a mano, prima del bot (stima di un giocatore medio)
const S = { points: 0, earned: 0, lv: {}, pieces: 0, pp: 0, ppTotal: 0, plv: {} };
const lv = (id) => S.lv[id] || 0;
const dims = () => ({ w: 10 + lv('boardW'), h: 20 + lv('boardH') });

let board = C.newBoard(10, 20), piece = null, queue = [], plan = null, fall = 0, botAcc = 0, t = 0;
const rnd = () => { const pool = C.STANDARD.concat(C.EXTRA.slice(0, lv('extraPieces'))); return pool[Math.floor(rng() * pool.length)]; };
function spawn() {
  while (queue.length < 2) queue.push(rnd());
  const type = queue.shift(), wid = Math.max(...C.PIECES[type][0].map((c) => c[0])) + 1;
  piece = { type, rot: 0, x: Math.floor((board.w - wid) / 2), y: 0 }; plan = null;
  if (C.collides(board, piece)) overflow();
}
function overflow() {
  plan = null; board = C.newBoard(board.w, board.h);
  S.points = Math.max(0, S.points - 2 * U.scoreForClear(S, 1)); overflows++;
  piece = { type: queue.shift() || rnd(), rot: 0, x: Math.floor(board.w / 2) - 1, y: 0 };
}
let overflows = 0, linesTotal = 0, firstPrestige = null, runStart = 0; const runs = [];
function place() {
  piece.y = C.dropY(board, piece);
  const r = C.lock(board, piece); board = r.board;
  if (r.cleared) { const pts = Math.round(U.scoreForClear(S, r.cleared) * r.mult); S.points += pts; S.earned += pts; linesTotal += r.cleared; }
  S.pieces++; spawn();
}
function botAct() {
  if (!plan) {
    while (queue.length < 2) queue.push(rnd());
    const m = B.chooseMove(board, piece.type, U.botLevel(S), rng, queue[0]);
    if (C.collides(board, { ...piece, rot: m.rot, x: m.x })) { overflow(); return; }
    plan = { rot: m.rot, x: m.x, fails: 0 };
  }
  const p = plan, blocked = () => { if (++p.fails > 3) p.giveUp = true; };
  if (!p.giveUp && piece.rot % 4 !== p.rot) { const q = C.rotate(board, piece, 1); if (q === piece) blocked(); else piece = q; }
  else if (!p.giveUp && piece.x !== p.x) { const q = { ...piece, x: piece.x + Math.sign(p.x - piece.x) }; if (C.collides(board, q)) blocked(); else piece = q; }
  else { const q = { ...piece, y: piece.y + 1 }; if (!C.collides(board, q)) piece = q; }
}
function applySize() { const { w, h } = dims(); board = C.resize(board, w, h); if (!piece || C.collides(board, piece)) spawn(); }

// ---- acquisti: il giocatore prende l'upgrade visibile più economico appena può
const log = [], firsts = {};
const stageOpen = {};
function tryBuy() {
  for (;;) {
    const v = U.shopView(S);
    U.STAGES.forEach((st, i) => { if (!stageOpen[i] && st.ids.some((id) => v.visible.includes(id))) stageOpen[i] = t; });
    let opts = v.visible.map((id) => U.UPGRADES.find((u) => u.id === id))
      .filter((u) => lv(u.id) < u.max && !(u.requires && !lv(u.requires)));
    // il giocatore segue la barra: finché manca la soglia per la tappa successiva, risparmia per quell'upgrade
    // (politica) compra la più economica; se può permettersi l'upgrade che riempie la barra, prende quello
    if (!opts.length) return;
    opts.sort((a, b) => U.cost(a.id, lv(a.id), S) - U.cost(b.id, lv(b.id), S));
    if (process.env.GATE && v.teaser && v.teaser.have < v.teaser.need) opts = opts.filter((u) => u.id === v.teaser.from); // GATE=1: risparmia solo per la soglia
    if (!opts.length) return;
    const gate = v.teaser && v.teaser.have < v.teaser.need && opts.find((u) => u.id === v.teaser.from);
    if (gate && S.points >= U.cost(gate.id, lv(gate.id), S)) opts = [gate];
    const u = opts[0], c = U.cost(u.id, lv(u.id), S);
    if (S.points < c) return;
    const n = U.buy(S, u.id); if (!n) return;
    Object.assign(S, n); applySize();
    const key = u.id + ':' + lv(u.id);
    if (lv(u.id) === 1 || [5, 10, 25, 50].includes(lv(u.id)) || lv(u.id) === u.max) log.push([t, key, c]);
  }
}

// Modalità fissa: node tools/sim.js 0.2 1 speed=0 intel=0 -> niente acquisti, bot a livelli fissi (misura il guadagno)
const fixed = process.argv.slice(4).filter((a) => a.includes('='));
if (fixed.length) { S.lv.botUnlock = 1; for (const a of fixed) { const [k, v] = a.split('='); S.lv[{ speed: 'botSpeed', intel: 'botIntel', look: 'lookahead', w: 'boardW', h: 'boardH', bv: 'blockValue', lm: 'lineMult' }[k] || k] = +v; } applySize(); }
spawn();
const dt = 0.05, end = HOURS * 3600; let manualAcc = 0, nextReport = 600;
const rate = [];
let lastPts = 0, lastT = 0;
while (t < end) {
  t += dt;
  if (!lv('botUnlock')) { // gioco a mano: una riga ogni tanto
    manualAcc += dt;
    if (manualAcc >= MANUAL_LINE_EVERY) { manualAcc = 0; const p = U.scoreForClear(S, 1); S.points += p; S.earned += p; linesTotal++; }
  } else {
    const bl = U.botLevel(S);
    botAcc += dt * bl.actionsPerSec; let n = 0;
    while (botAcc >= 1 && n++ < 400) { botAct(); botAcc--; }
    botAcc = Math.min(botAcc, 5);
    fall += dt;
    for (let k = 0; fall >= bl.fallInterval && k < 4; k++) {
      fall -= bl.fallInterval; const q = { ...piece, y: piece.y + 1 };
      if (C.collides(board, q)) { place(); fall = 0; } else piece = q;
    }
  }
  if (!fixed.length) tryBuy();
  if (process.env.PRESTIGE && U.prestigeGain(S) >= +process.env.PRESTIGE) { // rinasce e spende i PP (il più economico per primo)
    runs.push([t - runStart, S.earned, U.prestigeGain(S)]); runStart = t;
    Object.assign(S, U.prestige(S)); for (const k of Object.keys(stageOpen)) delete stageOpen[k];
    // PP: prima l'economia (bot, eredità, sconto, capitale, partenza veloce), poi il resto, sempre il più economico acquistabile
    const ECON = ['pBot', 'pIncome', 'pCost', 'pStart', 'pFast', 'pCost2'];
    for (let go = true; go;) { go = false; const ok = U.PRESTIGE.filter((p) => U.plvl(S, p.id) < p.max && !U.prestigeMissing(S, p.id).length && U.prestigeCost(p.id, U.plvl(S, p.id)) <= S.pp); const pool = ok.some((p) => ECON.includes(p.id)) ? ok.filter((p) => ECON.includes(p.id)) : ok; const o = pool.sort((a, b) => U.prestigeCost(a.id, U.plvl(S, a.id)) - U.prestigeCost(b.id, U.plvl(S, b.id)))[0]; if (o) { Object.assign(S, U.buyPrestige(S, o.id)); go = true; } }
    board = C.newBoard(10, 20); queue = []; plan = null; applySize(); spawn();
  }
  if (firstPrestige === null && U.prestigeGain(S) >= 1) firstPrestige = t;
  if (t >= nextReport) {
    const dts = t - lastT, dp = S.earned - lastPts;
    rate.push([t, dp / dts]); lastPts = S.earned; lastT = t; nextReport += 600;
  }
}
const mm = (s) => String(Math.floor(s / 60)).padStart(3) + ' min';
console.log('--- acquisti (primo livello, 5/10/25/50 e massimo) ---');
for (const [tt, k, c] of log) console.log(mm(tt), k.padEnd(18), 'costo', U.fmt(c));
console.log('--- tappe sbloccate ---');
U.STAGES.forEach((st, i) => console.log(String(i).padStart(2), st.ids.join('+').padEnd(26), stageOpen[i] === undefined ? '—' : mm(stageOpen[i])));
console.log('--- guadagno medio ogni 10 minuti (punti/s) ---');
for (const [tt, r] of rate) console.log(mm(tt), r.toFixed(2), '/s');
console.log('prestigio disponibile (gain>=1) dopo', firstPrestige === null ? '—' : mm(firstPrestige));
console.log('partite concluse (durata, punti, PP):', runs.map((r) => mm(r[0]).trim() + '/' + U.fmt(r[1]) + '/' + r[2]).join('  '));
console.log('righe totali', linesTotal, 'overflow', overflows, 'livelli finali', JSON.stringify(S.lv));
