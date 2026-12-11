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
// ---- abilità: col nodo pAuto il bot le usa da solo (NOSKILLS=1 per spegnerle e confrontare)
let turbo = 0, autoT = 0, cd = {};
function useSkill(id) {
  if (!lv(id) || (cd[id] || 0) > 0) return;
  if (id === 'skillBomb') { if (queue[0] === 'B') return; queue[0] = 'B'; }
  if (id === 'skillGold') {
    const cells = []; board.cells.forEach((row, y) => row.forEach((v, x) => { if (v && v < C.GOLD) cells.push([x, y]); }));
    if (!cells.length) return;
    for (let i = 0; i < U.goldBlocks(S) && cells.length; i++) { const [x, y] = cells.splice(Math.floor(rng() * cells.length), 1)[0]; board.cells[y][x] = rng() < U.diamondChance(S) ? C.DIAMOND : C.GOLD; }
  }
  if (id === 'skillLaser') {
    const r = C.clearBottom(board, U.laserRows(S)); if (!r.cleared) return;
    board = r.board; const pts = Math.round(U.scoreForClear(S, r.cleared) * r.mult); S.points += pts; S.earned += pts; linesTotal += r.cleared;
  }
  if (id === 'skillRain') {
    const top = board.cells.findIndex((row) => row.some(Boolean)); if (top < 0) return;
    let any = false;
    for (let y = top; y < Math.min(board.h, top + U.rainRows(S)); y++) for (let x = 0; x < board.w; x++) { const v = board.cells[y][x]; if (v && v < C.GOLD) { board.cells[y][x] = rng() < U.diamondChance(S) ? C.DIAMOND : C.GOLD; any = true; } }
    if (!any) return;
  }
  cd[id] = U.skillCooldown(S, id); skillUses[id] = (skillUses[id] || 0) + 1;
  if (id === 'skillTurbo') turbo = 8;
}
function explode() {
  const r = U.bombRadius(S), cx = piece.x, cy = piece.y; let n = 0;
  const boom = (x0, y0, rad) => { for (let y = 0; y < board.h; y++) for (let x = 0; x < board.w; x++) if (board.cells[y][x] && Math.hypot(x - x0, y - y0) <= rad) { board.cells[y][x] = 0; n++; } };
  boom(cx, cy, r);
  for (let k = 0; k < U.chainCount(S); k++) { const a = rng() * Math.PI * 2; boom(Math.round(cx + Math.cos(a) * (r + 0.5)), Math.round(cy + Math.sin(a) * (r + 0.5)), 1.5); }
  const pts = U.scoreForBlocks(S, n); S.points += pts; S.earned += pts;
}
const skillUses = {};
let treeDone = null, overflows = 0, linesTotal = 0, firstPrestige = null, runStart = 0; const runs = [];
function place() {
  piece.y = C.dropY(board, piece);
  if (piece.type === 'B') { explode(); S.pieces++; spawn(); return; }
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
      .filter((u) => u.id !== 'offline' && lv(u.id) < u.max && !(u.requires && !lv(u.requires))); // il guadagno offline non cambia l'andamento a gioco aperto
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
    turbo = Math.max(0, turbo - dt); for (const k in cd) cd[k] = Math.max(0, cd[k] - dt);
    if (!process.env.NOSKILLS && U.plvl(S, 'pAuto') && (autoT -= dt) <= 0) {
      autoT = 0.5; const top = board.cells.findIndex((row) => row.some(Boolean)); let plain = 0; board.cells.forEach((row) => row.forEach((v) => { if (v && v < C.GOLD) plain++; }));
      for (const id of U.autoSkills(S, cd, top < 0 ? 0 : (board.h - top) / board.h, plain)) useSkill(id);
    }
    const f = turbo > 0 ? U.turboMult(S) : 1;
    botAcc += dt * bl.actionsPerSec * f; let n = 0;
    while (botAcc >= 1 && n++ < 400) { botAct(); botAcc--; }
    botAcc = Math.min(botAcc, 5);
    fall += dt;
    for (let k = 0; fall >= bl.fallInterval / f && k < 4; k++) {
      fall -= bl.fallInterval / f; const q = { ...piece, y: piece.y + 1 };
      if (C.collides(board, q)) { place(); fall = 0; } else piece = q;
    }
  }
  S.time = t - runStart;
  if (!fixed.length) tryBuy();
  if (process.env.PRESTIGE && U.prestigeGain(S) >= +process.env.PRESTIGE) { // rinasce e spende i PP (il più economico per primo)
    runs.push([t - runStart, S.earned, U.prestigeGain(S)]); runStart = t;
    Object.assign(S, U.prestige(S)); cd = {}; turbo = 0; for (const k of Object.keys(stageOpen)) delete stageOpen[k];
    // PP: compra a caso (col seed del simulatore) fra i nodi sbloccati e che può pagare, finché ne ha
    for (let go = true; go;) { go = false; const ok = U.PRESTIGE.filter((p) => U.plvl(S, p.id) < p.max && !U.prestigeMissing(S, p.id).length && U.prestigeCost(p.id, U.plvl(S, p.id)) <= S.pp); const AB = ['pBomb', 'pGold', 'pTurbo', 'pAuto', 'pLaser', 'pRain', 'pChain']; const ab = process.env.ABFIRST ? ok.filter((p) => AB.includes(p.id)) : []; const pool = ab.length ? ab : ok; const o = pool[Math.floor(rng() * pool.length)]; if (o) { Object.assign(S, U.buyPrestige(S, o.id)); go = true; if (treeDone === null && U.PRESTIGE.every((p) => U.plvl(S, p.id) >= p.max)) treeDone = S.prestiges; } }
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
console.log('albero completo dopo', treeDone, 'rinascite');
console.log('righe totali', linesTotal, 'overflow', overflows, 'abilità usate', JSON.stringify(skillUses), 'nodi PP', JSON.stringify(S.plv), 'livelli finali', JSON.stringify(S.lv));
