(function () {
  const T = window.TI, G = T.Guide;
  const $ = (id) => document.getElementById(id);
  const KEY = 'incremental-blocks-save';
  const COLORS = ['#000', '#4dd0e1', '#ffd23f', '#b06cff', '#5bd96b', '#ff5c5c', '#4d7cff', '#ff9f43', '#e91e8c', '#8bc34a', '#00bfa5', '#f48fb1', '#c0ca33', '#7e57c2', '#26c6da', '#ef6c00', '#d4e157', '#ec407a'];
  const colorOf = (id) => (id === T.GOLD ? '#ffc21a' : id === T.DIAMOND ? '#7ee8ff' : id === T.ICE ? '#e8f8ff' : id === T.CRACK ? '#9fcbe8' : COLORS[id]);
  const SKILLS = {
    skillBomb: { icon: 'crosshair' },
    skillGold: { icon: 'star' },
    skillTurbo: { icon: 'zap' },
    skillLaser: { icon: 'laser' },
    skillRain: { icon: 'rain' },
  };

  function load() {
    try { const r = T.deserialize(localStorage.getItem(KEY) || ''); if (r.ok) return G.normalize(T.hydrate(r.state)); } catch (e) {}
    return T.hydrate({ points: 0, lv: {} });
  }
  let S = load();
  if (!S.lang || !T.STRINGS[S.lang]) S.lang = T.detectLang(navigator.language);

  const lv = (id) => T.lvl(S, id);
  const tr = (k) => T.t(S.lang, k);
  const stat = (k, n, max) => { S.st = S.st || {}; S.st[k] = max ? Math.max(S.st[k] || 0, n) : (S.st[k] || 0) + n; }; // statistiche a vita (obiettivi)
  const dims = () => ({ w: 10 + lv('boardW'), h: 20 + lv('boardH') }); // si parte dal Tetris classico 10x20
  let board, piece, queue = [], fall = 0, msgTimer = 0;
  let botAcc = 0, cd = { skillBomb: 0, skillGold: 0, skillTurbo: 0, skillLaser: 0, skillRain: 0 }, autoT = 0, turbo = 0;
  let chLabel = '', srvBase = null, srvSync = 0, homeOpen = true, setOpen = false, treeOpen = false, loginOpen = false, clOpen = false, achOpen = false, lbOpen = false;
  const paused = () => homeOpen || setOpen || loginOpen || treeOpen || mascotBlocks() || G.tutStep(S) === 'done'; // a fine tutorial il gioco aspetta il "Si gioca!"
  // la mascotte, quando ha un messaggio con OK, ferma il gioco e prende il centro della scena
  let curMsg = null, curKey = null, mascotLeaving = false;
  // la mascotte che parla ferma il gioco: finché il fumetto è visibile (quello sul bot sparisce da solo dopo qualche secondo)
  const mascotBlocks = () => !!(curMsg && !$('mascot').hidden && (curMsg.ok || !$('mascot').classList.contains('quiet')));

  const rnd = () => { const pool = T.STANDARD.concat(T.EXTRA.slice(0, lv('extraPieces'))); return pool[Math.floor(Math.random() * pool.length)]; };
  const say = (k) => { $('msg').textContent = tr(k); msgTimer = 3; };
  const save = () => { S.seen = Date.now(); const sn = serverNow(); if (sn != null) S.seenSrv = Math.floor(sn); try { localStorage.setItem(KEY, T.serialize(S)); } catch (e) {} };
  const botUnlocked = () => lv('botUnlock') > 0;
  const botOn = () => botUnlocked() && S.settings.bot !== false; // il bot si può spegnere per giocare a mano

  // ---------- suoni (sintetizzati con WebAudio, nessun file) ----------
  let ac = null, sfxBus = null, musicBus = null; const lastSnd = {};
  const clamp01 = (x) => Math.min(1, Math.max(0, +x || 0));
  // Volumi: generale x (musica | effetti). Il silenzio globale azzera entrambi i canali.
  function applyVolumes() {
    if (!ac) return;
    const st = S.settings, master = S.muted ? 0 : clamp01(st.volume);
    sfxBus.gain.value = master * clamp01(st.sfx); musicBus.gain.value = master * clamp01(st.music);
  }
  function ensureAudio() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      sfxBus = ac.createGain(); musicBus = ac.createGain();
      sfxBus.connect(ac.destination); musicBus.connect(ac.destination);
      applyVolumes(); startMusic();
    }
    if (ac.state === 'suspended') ac.resume();
  }
  function tone(f, dur, type, vol, slide, delay, bus, at) {
    const t0 = at !== undefined ? at : ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
    g.gain.setValueAtTime(Math.max(0.0002, vol), t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus || sfxBus); o.start(t0); o.stop(t0 + dur);
  }
  const SFX = {
    move: [() => tone(200, 0.03, 'square', 0.03), 40], rotate: [() => tone(330, 0.05, 'square', 0.03), 40],
    lock: [() => tone(130, 0.07, 'triangle', 0.08), 70],
    clear: [(n) => { for (let i = 0; i < Math.min(n, 4) + 1; i++) tone(392 * Math.pow(1.26, i), 0.12, 'square', 0.05, 0, i * 0.06); }, 90],
    buy: [() => { tone(523, 0.08, 'square', 0.05); tone(784, 0.12, 'square', 0.05, 0, 0.07); }, 50],
    over: [() => tone(220, 0.4, 'sawtooth', 0.07, -170), 200],
    skill: [() => tone(500, 0.25, 'sawtooth', 0.05, 500), 100],
  };
  function sfx(name, arg) {
    if (S.muted || S.settings.volume <= 0 || S.settings.sfx <= 0) return;
    try {
      ensureAudio();
      const now = performance.now(), [fn, gap] = SFX[name];
      if (now - (lastSnd[name] || 0) < gap) return; // il bot veloce non deve diventare rumore
      lastSnd[name] = now; fn(arg);
    } catch (e) {}
  }
  // Musica: breve loop originale (arpeggi in La minore + basso), sintetizzato e programmato in anticipo.
  const CH = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
  const BASS = [110, 87.31, 130.81, 98];
  const MEL = [[[0, 659.25], [3, 587.33], [4, 523.25]], [[0, 523.25], [4, 440]], [[0, 659.25], [2, 783.99], [4, 659.25]], [[0, 587.33], [4, 493.88], [6, 587.33]]];
  const ARP = [0, 1, 2, 1, 2, 1, 2, 1], STEP = 0.3;
  let mStep = 0, mNext = 0, mTimer = null;
  function startMusic() {
    if (mTimer) return;
    mNext = ac.currentTime + 0.1;
    mTimer = setInterval(() => {
      try {
        while (mNext < ac.currentTime + 0.4) {
          const bar = Math.floor(mStep / 8) % 4, st = mStep % 8;
          tone(CH[bar][ARP[st]] * (st === 7 ? 2 : 1), 0.28, 'triangle', 0.05, 0, 0, musicBus, mNext);
          if (st === 0 || st === 4) tone(BASS[bar], 0.55, 'sine', 0.09, 0, 0, musicBus, mNext);
          for (const [s, f] of MEL[bar]) if (s === st) tone(f, 0.5, 'square', 0.025, 0, 0, musicBus, mNext);
          mNext += STEP; mStep++;
        }
      } catch (e) {}
    }, 120);
  }
  const unlockAudio = () => { try { ensureAudio(); } catch (e) {} };
  addEventListener('pointerdown', unlockAudio); addEventListener('keydown', unlockAudio);

  // ---------- effetti visivi (unità = celle) ----------
  const fx = { flashes: [], parts: [], floats: [] };
  function burst(rows, pts) {
    if (!S.settings.effects) return;
    for (const y of rows) {
      fx.flashes.push({ y, t: 0.35 });
      for (let i = 0; i < 6 && fx.parts.length < 150; i++)
        fx.parts.push({ x: Math.random() * board.w, y: y + 0.5, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 4 - 1, t: 0.6, c: Math.random() < 0.5 ? '#ffd23f' : '#fff' });
    }
    if (rows.length && pts && fx.floats.length < 12) fx.floats.push({ x: board.w / 2, y: rows[0], t: 0.9, s: '+' + T.fmt(pts) });
  }
  function shake() { if (!S.settings.effects) return; cv.classList.remove('shake'); void cv.offsetWidth; cv.classList.add('shake'); }
  function bump() { if (!S.settings.effects) return; const p = $('points'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }

  // ---------- tutorial e mascotte ----------
  // Il tutorial è un'istanza a parte: gioca su un campo di prova, senza punti, pezzi o mascotte del gioco vero.
  let lineOn = false; // ultima fase: campo preparato con un solo pezzo da piazzare
  const evt = (name) => { const s = G.tutEvent(S, name); if (s !== S) { S = s; renderHint(); } };
  function setupLine() {
    board = T.newBoard(board.w, board.h);
    const w = board.w, h = board.h, ids = [3, 6, 2, 5, 4, 1, 7];
    for (let x = 0; x < w - 4; x++) board.cells[h - 1][x] = ids[x % ids.length];       // riga quasi piena: manca un buco di 4
    for (let x = 0; x < Math.min(3, w - 4); x++) board.cells[h - 2][x] = ids[(x + 2) % ids.length];
    piece = { type: 'I', rot: 0, x: Math.floor((w - 4) / 2), y: 0 };
    queue = ['O', 'T']; plan = null; lineOn = true;
  }
  // Fine tutorial (completato o saltato): si parte da zero col gioco vero.
  function endTutorial() {
    if (!board) return;
    board = T.newBoard(board.w, board.h); plan = null; lineOn = false; queue = [];
    S.pieces = 0; S.time = 0; save(); spawn(); renderHint();
  }
  function skipTutorial() { S = G.tutSkip(S); endTutorial(); renderHint(); save(); }
  function startMascot() { S = G.mascotStart(S); save(); curKey = null; renderMascot(); }

  // ---------- gioco ----------
  function spawn() {
    if (G.tutStep(S) === 'line' && !lineOn) { setupLine(); return; }
    while (queue.length < 2) queue.push(rnd());
    const type = queue.shift();
    const wid = Math.max(...T.PIECES[type][0].map((c) => c[0])) + 1;
    piece = { type, rot: 0, x: Math.floor((board.w - wid) / 2), y: 0 };
    plan = null;
    if (T.collides(board, piece)) overflow();
  }
  function overflow() {
    plan = null;
    const penalty = S.mascot > 0; // prima della mascotte è un normale game over, senza penalità
    board = T.newBoard(board.w, board.h);
    if (penalty) { S.points = Math.max(0, S.points - 2 * T.scoreForClear(S, 1)); say('overflow'); } else say('gameover');
    sfx('over'); shake();
    piece = { type: queue.shift() || rnd(), rot: 0, x: Math.floor(board.w / 2) - 1, y: 0 };
    while (queue.length < 2) queue.push(rnd());
    if (!G.tutStep(S) && G.mascotAppears(S, 'overflow')) startMascot();
  }
  // ---------- eventi sul campo ----------
  // Ogni 1-2 minuti di gioco attivo capita un evento a sorpresa: Jackpot (punti ×3), Pioggia d'oro, Gelata (blocchi di ghiaccio), Raffica (bot più veloce).
  let jackpot = 0, evT = 60 + Math.random() * 60, buyT = 0;
  const plainCells = () => { const c = []; board.cells.forEach((row, y) => row.forEach((v, x) => { if (v && v < T.GOLD) c.push([x, y]); })); return c; };
  function fireEvent() {
    const plain = plainCells(), pool = ['jackpot', 'jackpot', 'burst', 'burst']; if (plain.length >= 6) pool.push('gold', 'gold', 'gold', 'frost', 'frost');
    const id = pool[Math.floor(Math.random() * pool.length)];
    if (id === 'jackpot') jackpot = 15;
    else if (id === 'burst') turbo = Math.max(turbo, 8);
    else {
      const n = id === 'gold' ? 6 : 4;
      for (let i = 0; i < n && plain.length; i++) {
        const [x, y] = plain.splice(Math.floor(Math.random() * plain.length), 1)[0];
        board.cells[y][x] = id === 'frost' ? T.ICE : Math.random() < 0.15 + T.diamondChance(S) ? T.DIAMOND : T.GOLD;
        if (S.settings.effects && fx.parts.length < 150) fx.parts.push({ x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4, t: 0.6, c: id === 'frost' ? '#bfeaff' : '#fff6a8' });
      }
    }
    $('msg').textContent = tr('ev_' + id); msgTimer = 7; sfx('skill'); stat('events', 1);
  }
  function reward(lines, rows, mult) {
    if (!lines) return;
    if (G.tutStep(S)) { burst(rows, 0); sfx('clear', lines); bump(); evt('line'); return; } // nel tutorial non si guadagna nulla
    let pts = T.scoreForClear(S, lines);
    pts = Math.round(pts * (mult || 1) * (jackpot > 0 ? 3 : 1)); // oro e diamante pesano di più; col Jackpot ×3
    S.points += pts; S.earned += pts; S.lines += lines; stat('best', lines, true);
    burst(rows, pts); sfx('clear', lines); bump(); evt('line');
  }
  function placeAndNext() {
    const tutNow = !!G.tutStep(S);
    piece.y = T.dropY(board, piece);
    if (piece.type === 'B') { explode(); S.pieces++; spawn(); return; } // la bomba non resta sul campo
    const r = T.lock(board, piece);
    board = r.board; sfx('lock'); reward(r.cleared, r.rows, r.mult);
    if (tutNow) {
      if (G.tutStep(S) === 'done') { spawn(); renderHint(); return; } // riga completata: schermata finale, si aspetta il clic
      if (G.tutStep(S) === 'line' && lineOn && !r.cleared) { say('tut_retry'); setupLine(); return; }
      spawn(); return;
    }
    S.pieces++;
    if (G.mascotAppears(S, 'piece')) startMascot();
    spawn();
  }

  // Il bot decide dove andare, poi ruota/sposta/scende un passo alla volta come un giocatore.
  let plan = null;
  function makePlan() {
    while (queue.length < 2) queue.push(rnd());
    const m = T.chooseMove(board, piece.type, T.botLevel(S), Math.random, queue[0]);
    const target = { ...piece, rot: m.rot, x: m.x };
    if (T.collides(board, target)) { overflow(); return null; }
    return { rot: m.rot, x: m.x, fails: 0 };
  }
  // Un'azione = un solo movimento: ruota, sposta di 1 oppure scende di 1. Mai la caduta rapida: ci pensa la gravità.
  function botAct() {
    if (!plan) { plan = makePlan(); if (!plan) return; }
    const p = plan, blocked = () => { if (++p.fails > 3) p.giveUp = true; }; // mossa impossibile: dopo qualche tentativo lascia fare alla gravità
    if (!p.giveUp && piece.rot % 4 !== p.rot) {
      const q = T.rotate(board, piece, 1);
      if (q === piece) blocked(); else { piece = q; sfx('rotate'); }
    } else if (!p.giveUp && piece.x !== p.x) {
      const q = { ...piece, x: piece.x + Math.sign(p.x - piece.x) };
      if (T.collides(board, q)) blocked(); else { piece = q; sfx('move'); }
    } else {
      const q = { ...piece, y: piece.y + 1 };
      if (!T.collides(board, q)) piece = q; // se è già a terra aspetta che la gravità lo blocchi
    }
  }

  function applySize() {
    const { w, h } = dims();
    board = T.resize(board || T.newBoard(w, h), w, h);
    if (!piece || T.collides(board, piece)) spawn();
  }

  // Bomba: il blocco 1x1 distrugge tutto in un cerchio attorno a dove atterra, per pochi punti.
  function explode() {
    const r = T.bombRadius(S), cx = piece.x, cy = piece.y;
    let n = 0;
    for (let y = 0; y < board.h; y++) for (let x = 0; x < board.w; x++) {
      if (board.cells[y][x] && Math.hypot(x - cx, y - cy) <= r) {
        board.cells[y][x] = 0; n++;
        if (S.settings.effects && fx.parts.length < 150) for (let i = 0; i < 3; i++) fx.parts.push({ x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 5, t: 0.6, c: ['#ff9f43', '#ffd23f', '#fff'][i] });
      }
    }
    for (let k = 0; k < T.chainCount(S); k++) { // Catena TNT: mini-esplosioni subito fuori dal cerchio
      const a = Math.random() * Math.PI * 2, ex = Math.round(cx + Math.cos(a) * (r + 0.5)), ey = Math.round(cy + Math.sin(a) * (r + 0.5));
      for (let y = ey - 1; y <= ey + 1; y++) for (let x = ex - 1; x <= ex + 1; x++) {
        if (y < 0 || x < 0 || y >= board.h || x >= board.w || !board.cells[y][x]) continue;
        board.cells[y][x] = 0; n++;
        if (S.settings.effects && fx.parts.length < 150) for (let i = 0; i < 2; i++) fx.parts.push({ x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 5, t: 0.6, c: ['#ff5c5c', '#ffd23f'][i] });
      }
    }
    sfx('skill'); shake(); stat('bombs', 1);
    const pts = T.scoreForBlocks(S, n);
    if (pts) { S.points += pts; S.earned += pts; if (S.settings.effects && fx.floats.length < 12) fx.floats.push({ x: cx + 0.5, y: cy, t: 0.9, s: '+' + T.fmt(pts) }); }
  }
  function useSkill(id) {
    if (!lv(id) || cd[id] > 0 || paused()) return;
    if (id === 'skillBomb') {
      if (queue[0] === 'B') return; // c'è già una bomba in arrivo
      queue[0] = 'B';
    }
    if (id === 'skillGold') { // trasforma blocchi a caso in oro (e a volte in diamante)
      const cells = [];
      board.cells.forEach((row, y) => row.forEach((v, x) => { if (v && v < T.GOLD) cells.push([x, y]); }));
      if (!cells.length) return;
      for (let i = 0; i < T.goldBlocks(S) && cells.length; i++) {
        const [x, y] = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
        board.cells[y][x] = Math.random() < T.diamondChance(S) ? T.DIAMOND : T.GOLD;
        if (S.settings.effects) for (let k = 0; k < 4 && fx.parts.length < 150; k++) fx.parts.push({ x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4, t: 0.6, c: '#fff6a8' });
      }
    }
    if (id === 'skillLaser') { // cancella le righe più basse e le paga come completate
      const r = T.clearBottom(board, T.laserRows(S));
      if (!r.cleared) return;
      board = r.board; reward(r.cleared, r.rows, r.mult);
    }
    if (id === 'skillRain') { // trasforma in oro le righe più alte della pila
      const top = board.cells.findIndex((row) => row.some(Boolean));
      if (top < 0) return;
      let any = false;
      for (let y = top; y < Math.min(board.h, top + T.rainRows(S)); y++) for (let x = 0; x < board.w; x++) {
        const v = board.cells[y][x];
        if (v && v < T.GOLD) {
          board.cells[y][x] = Math.random() < T.diamondChance(S) ? T.DIAMOND : T.GOLD; any = true;
          if (S.settings.effects && fx.parts.length < 150) fx.parts.push({ x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 4, vy: -Math.random() * 3, t: 0.6, c: '#fff6a8' });
        }
      }
      if (!any) return;
    }
    cd[id] = T.skillCooldown(S, id); sfx('skill'); stat('skills', 1);
    if (id === 'skillTurbo') turbo = 8;
  }

  // ---------- rendering ----------
  const cv = $('cv'), ctx = cv.getContext('2d');
  function draw() {
    // la griglia usa tutto lo spazio che resta: altezza della pagina senza il campo (punti, abilità, schede) e, solo se visibili, i pulsanti a schermo
    const touchOn = $('touch').offsetHeight > 0, mobile = matchMedia('(max-width: 899px), (pointer: coarse)').matches;
    const chrome = $('left').getBoundingClientRect().bottom + scrollY - cv.height + parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom) + (touchOn ? 90 : 0);
    const cell = Math.max(14, Math.floor(Math.min(Math.min(420, innerWidth - (mobile ? 40 : 60)) / board.w, (innerHeight - chrome - 2) / board.h)));
    if (cv.width !== board.w * cell || cv.height !== board.h * cell) { cv.width = board.w * cell; cv.height = board.h * cell; }
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(160,170,255,0.06)'; ctx.lineWidth = 1; ctx.beginPath(); // griglia leggera
    for (let x = 1; x < board.w; x++) { ctx.moveTo(x * cell + 0.5, 0); ctx.lineTo(x * cell + 0.5, cv.height); }
    for (let y = 1; y < board.h; y++) { ctx.moveTo(0, y * cell + 0.5); ctx.lineTo(cv.width, y * cell + 0.5); }
    ctx.stroke();
    const block = (x, y, id, a) => {
      ctx.globalAlpha = a;
      if (id < 0) drawBomb(ctx, x * cell, y * cell, cell); else { block3d(ctx, x * cell, y * cell, cell, colorOf(id)); if (id === T.GOLD || id === T.DIAMOND) sparkle(ctx, x * cell, y * cell, cell, id === T.DIAMOND); else if (id === T.ICE || id === T.CRACK) frost(ctx, x * cell, y * cell, cell, id === T.CRACK); }
      ctx.globalAlpha = 1;
    };
    for (let y = 0; y < board.h; y++) for (let x = 0; x < board.w; x++) if (board.cells[y][x]) block(x, y, board.cells[y][x], 1);
    const id = piece.type === 'B' ? -1 : T.TYPES.indexOf(piece.type) + 1;
    if (piece.type === 'B') { // raggio dell'esplosione dove atterrerà la bomba
      const gy = T.dropY(board, piece), r = T.bombRadius(S);
      ctx.strokeStyle = 'rgba(255,159,67,.7)'; ctx.fillStyle = 'rgba(255,159,67,.12)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc((piece.x + 0.5) * cell, (gy + 0.5) * cell, (r + 0.5) * cell, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    }
    if (S.settings.ghost) { // anteprima di atterraggio, anche quando muove il bot
      const gy = T.dropY(board, piece);
      for (const [dx, dy] of T.cellsOf(piece)) block(piece.x + dx, gy + dy, id, 0.22);
    }
    for (const [dx, dy] of T.cellsOf(piece)) block(piece.x + dx, piece.y + dy, id, 1);
    if (lineOn && G.tutStep(S) === 'line') { // tutorial: il buco da riempire pulsa
      const a = 0.55 + 0.35 * Math.sin(performance.now() / 260);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,210,63,' + a + ')'; ctx.fillStyle = 'rgba(255,210,63,' + a * 0.12 + ')';
      ctx.fillRect((board.w - 4) * cell, (board.h - 1) * cell, 4 * cell, cell);
      ctx.strokeRect((board.w - 4) * cell + 2, (board.h - 1) * cell + 2, 4 * cell - 4, cell - 4);
    }
    // effetti
    for (const f of fx.flashes) { ctx.fillStyle = '#fff'; ctx.globalAlpha = Math.max(0, f.t / 0.35) * 0.8; ctx.fillRect(0, f.y * cell, cv.width, cell); }
    for (const p of fx.parts) { ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, p.t / 0.6); ctx.fillRect(p.x * cell, p.y * cell, 4, 4); }
    ctx.font = 'bold ' + Math.round(cell * 0.6) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f';
    for (const f of fx.floats) { ctx.globalAlpha = Math.min(1, f.t / 0.5); ctx.fillText(f.s, f.x * cell, f.y * cell); }
    ctx.globalAlpha = 1;
    drawNext();
  }
  function stepFx(dt) {
    for (const f of fx.flashes) f.t -= dt;
    for (const p of fx.parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 12 * dt; }
    for (const f of fx.floats) { f.t -= dt; f.y -= 1.5 * dt; }
    for (const k of ['flashes', 'parts', 'floats']) fx[k] = fx[k].filter((e) => e.t > 0);
  }
  const nx = $('nx'), nctx = nx.getContext('2d');
  function drawNext() {
    nctx.clearRect(0, 0, nx.width, nx.height);
    const type = queue[0]; if (!type) return;
    const cs = T.PIECES[type][0], c = 16;
    const w = Math.max(...cs.map((p) => p[0])) + 1, h = Math.max(...cs.map((p) => p[1])) + 1;
    for (const [x, y] of cs) {
      const px = Math.round((nx.width - w * c) / 2) + x * c, py = Math.round((nx.height - h * c) / 2) + y * c;
      if (type === 'B') drawBomb(nctx, px, py, c * 1.5); else block3d(nctx, px, py, c, COLORS[T.TYPES.indexOf(type) + 1]);
    }
  }

  // TNT in stile pixel: tre candelotti cremisi con una fascia bianca bordata di nero e la scritta a pixel; lampeggia come se fosse innescata.
  const TNT_FONT = { T: ['111', '010', '010', '010', '010'], N: ['1001', '1101', '1011', '1001', '1001'] };
  function drawBomb(g, x, y, s) {
    const t = performance.now() / 1000, u = s / 16;
    g.fillStyle = '#6e1220'; g.fillRect(x, y, s, s); // fondo scuro (gli spazi tra i candelotti)
    for (let i = 0; i < 3; i++) { // tre candelotti verticali con riflesso
      const cx = x + i * (16 / 3) * u, w = (16 / 3) * u;
      g.fillStyle = '#c4243a'; g.fillRect(cx + u * 0.4, y, w - u * 0.8, s);
      g.fillStyle = '#e2475a'; g.fillRect(cx + u * 1.1, y, u * 1.2, s);
      g.fillStyle = '#9a1a2d'; g.fillRect(cx + w - u * 1.3, y, u * 0.9, s);
    }
    g.fillStyle = '#ececec'; g.fillRect(x, y + 4.5 * u, s, 7 * u); // fascia bianca
    g.fillStyle = '#ffe17a';     g.fillStyle = '#1a1a1a'; g.fillRect(x, y + 4.5 * u, s, 0.8 * u); g.fillRect(x, y + 10.7 * u, s, 0.8 * u); // bordo nero pieno della fascia
    // scritta TNT: T (3 colonne), N (4), T (3) con uno spazio in mezzo: 12 colonne
    const px = 0.85 * u, w0 = 12 * px, ox = x + (s - w0) / 2, oy = y + 8 * u - 2.5 * px;
    g.fillStyle = '#1a1a1a';
    [...'TNT'].forEach((ch, li) => TNT_FONT[ch].forEach((row, ry) => [...row].forEach((bit, rx) => {
      if (bit === '1') g.fillRect(ox + ([0, 4, 9][li] + rx) * px, oy + ry * px, px + 0.3, px + 0.3);
    })));
    g.fillStyle = '#000'; g.globalAlpha = 0.25; g.fillRect(x, y + s - u * 0.8, s, u * 0.8); g.fillRect(x + s - u * 0.8, y, u * 0.8, s); g.globalAlpha = 1; // bordo in ombra
    const f = Math.pow(Math.max(0, Math.sin(t * 6)), 6); // lampeggio bianco
    if (f > 0.02) { g.fillStyle = 'rgba(255,255,255,' + 0.55 * f + ')'; g.fillRect(x, y, s, s); }
  }
  // Oro e diamante: riflesso che attraversa il blocco, luce che pulsa e stelline che brillano.
  function frost(g, x, y, s, cracked) { // ghiaccio: riflesso freddo; incrinato: crepe
    g.save(); g.beginPath(); g.rect(x + 1, y + 1, s - 2, s - 2); g.clip();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y, s, s * 0.45); g.strokeStyle = 'rgba(110,200,255,.9)'; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, s - 4, s - 4);
    if (cracked) { g.strokeStyle = 'rgba(20,60,110,.85)'; g.lineWidth = Math.max(1, s * 0.06); g.beginPath();
      g.moveTo(x + s * 0.55, y); g.lineTo(x + s * 0.4, y + s * 0.35); g.lineTo(x + s * 0.62, y + s * 0.55); g.lineTo(x + s * 0.35, y + s); g.moveTo(x + s * 0.4, y + s * 0.35); g.lineTo(x, y + s * 0.5); g.stroke(); }
    g.restore();
  }
  function sparkle(g, x, y, s, diamond) {
    const t = performance.now() / 1000, ph = x * 0.013 + y * 0.009; // ogni cella è sfasata
    g.save(); g.beginPath(); g.rect(x + 1, y + 1, s - 2, s - 2); g.clip();
    if (diamond) { g.fillStyle = 'hsla(' + (185 + 45 * Math.sin(t * 1.6 + ph * 5)) + ',100%,80%,0.22)'; g.fillRect(x, y, s, s); }
    else { g.fillStyle = 'rgba(255,236,140,' + (0.08 + 0.1 * Math.sin(t * 3 + ph * 6)) + ')'; g.fillRect(x, y, s, s); }
    const p = ((t * (diamond ? 0.9 : 0.6) + ph) % 2.2) - 0.6, bx = x + p * s * 2 - s * 0.5, w = s * (diamond ? 0.3 : 0.22);
    g.fillStyle = 'rgba(255,255,255,' + (diamond ? 0.6 : 0.45) + ')';
    g.beginPath(); g.moveTo(bx, y); g.lineTo(bx + w, y); g.lineTo(bx + w - s * 0.5, y + s); g.lineTo(bx - s * 0.5, y + s); g.closePath(); g.fill();
    g.restore();
    const star = (cx, cy, k, a) => {
      g.fillStyle = 'rgba(255,255,255,' + a + ')'; g.beginPath();
      g.moveTo(cx, cy - k * 1.6); g.lineTo(cx + k * 0.4, cy - k * 0.4); g.lineTo(cx + k * 1.6, cy); g.lineTo(cx + k * 0.4, cy + k * 0.4);
      g.lineTo(cx, cy + k * 1.6); g.lineTo(cx - k * 0.4, cy + k * 0.4); g.lineTo(cx - k * 1.6, cy); g.lineTo(cx - k * 0.4, cy - k * 0.4); g.closePath(); g.fill();
    };
    const a1 = Math.max(0, Math.sin(t * 3.2 + ph * 9)), k = s * (diamond ? 0.15 : 0.11);
    star(x + s * 0.68, y + s * 0.3, k * (0.5 + a1), 0.35 + 0.6 * a1);
    if (diamond) { const a2 = Math.max(0, Math.sin(t * 4.1 + ph * 7 + 2)); star(x + s * 0.3, y + s * 0.68, k * 0.8 * (0.5 + a2), 0.3 + 0.6 * a2); }
  }
  // Blocco "tridimensionale": faccia centrale + 4 bordi smussati chiari/scuri + riflesso.
  function mix(hex, to, t) {
    const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
    return 'rgb(' + c.map((v) => Math.round(v + (to - v) * t)).join(',') + ')';
  }
  function block3d(g, x, y, s, col) {
    const p = 1, b = Math.max(2, Math.round(s * 0.2)), x0 = x + p, y0 = y + p, x1 = x + s - p, y1 = y + s - p;
    const poly = (fill, pts) => { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
    poly(mix(col, 255, 0.55), [x0, y0, x1, y0, x1 - b, y0 + b, x0 + b, y0 + b]); // alto (luce)
    poly(mix(col, 255, 0.25), [x0, y0, x0 + b, y0 + b, x0 + b, y1 - b, x0, y1]); // sinistra
    poly(mix(col, 0, 0.3), [x1, y0, x1, y1, x1 - b, y1 - b, x1 - b, y0 + b]); // destra
    poly(mix(col, 0, 0.55), [x0, y1, x0 + b, y1 - b, x1 - b, y1 - b, x1, y1]); // basso (ombra)
    g.fillStyle = col; g.fillRect(x0 + b, y0 + b, x1 - x0 - 2 * b, y1 - y0 - 2 * b);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x0 + b + 1, y0 + b + 1, Math.max(1, (x1 - x0 - 2 * b) * 0.4), 2);
  }

  // Sfondo della pagina iniziale: tetramini veri che cadono e ruotano piano.
  const hb = $('homebg'), hctx = hb.getContext('2d');
  const newBit = (top) => ({ type: T.TYPES[Math.floor(Math.random() * 7)], rot: Math.floor(Math.random() * 4), x: Math.random(), y: top ? -0.12 : Math.random(), v: 0.04 + Math.random() * 0.08, s: 20 + Math.random() * 18, t: Math.random() * 3 });
  const bits = Array.from({ length: 14 }, () => newBit(false));
  function drawHome(dt) {
    if (hb.width !== innerWidth || hb.height !== innerHeight) { hb.width = innerWidth; hb.height = innerHeight; }
    hctx.clearRect(0, 0, hb.width, hb.height);
    bits.forEach((b, i) => {
      b.y += b.v * dt; b.t -= dt;
      if (b.t <= 0) { b.rot = (b.rot + 1) % 4; b.t = 1.5 + Math.random() * 2.5; }
      if (b.y * hb.height - 4 * b.s > hb.height) { bits[i] = newBit(true); return; }
      const col = COLORS[T.TYPES.indexOf(b.type) + 1], px = Math.round(b.x * (hb.width - 4 * b.s)), py = Math.round(b.y * hb.height);
      for (const [dx, dy] of T.PIECES[b.type][b.rot]) block3d(hctx, px + dx * b.s, py + dy * b.s, b.s, col);
    });
  }

  // La mascotte è un tetramino T con la faccia (disegnato col blocco 3D del gioco).
  const mcv = $('mascotCv'), mctx = mcv.getContext('2d');
  function drawMascot(now) {
    const q = 34; mctx.clearRect(0, 0, mcv.width, mcv.height);
    for (const [x, y] of [[0, 0], [1, 0], [2, 0], [1, 1]]) block3d(mctx, x * q, y * q, q, COLORS[3]);
    const blink = (now / 1000) % 4 > 3.85 ? 0.12 : 1;
    for (const cx of [q * 0.5, q * 2.5]) {
      mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.ellipse(cx, q * 0.5, 6, 7 * blink, 0, 0, 7); mctx.fill();
      mctx.fillStyle = '#15162a'; mctx.beginPath(); mctx.ellipse(cx + 1, q * 0.5 + 1, 3, 3.6 * blink, 0, 0, 7); mctx.fill();
    }
    mctx.strokeStyle = '#15162a'; mctx.lineWidth = 2.6; mctx.lineCap = 'round';
    mctx.beginPath(); mctx.arc(q * 1.5, q * 0.32, 10, 0.18 * Math.PI, 0.82 * Math.PI); mctx.stroke();
    mctx.fillStyle = 'rgba(255,138,160,.75)';
    for (const cx of [q * 1.5 - 13, q * 1.5 + 13]) { mctx.beginPath(); mctx.arc(cx, q * 0.62, 3, 0, 7); mctx.fill(); }
  }

  // ---------- UI ----------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function labelBtn(btn, name, text) { btn.replaceChildren(T.icon(name, 16), ...(text ? [document.createTextNode(' ' + text)] : [])); }
  // act = azione del gioco: il tasto disegnato diventa anche un pulsante cliccabile (e si può evidenziare nel tutorial).
  function keycap(k, act) {
    const e = el('kbd'); if (T.ICON_NAMES.includes(k)) e.append(T.icon(k, 14)); else e.textContent = k;
    if (act) { e.dataset.act = act; e.setAttribute('role', 'button'); e.onclick = () => doAction(act); }
    return e;
  }
  function keyRow(keys, label, acts) { const r = el('div', 'ctl'); keys.forEach((k, i) => r.append(keycap(k, acts && acts[i]))); r.append(el('span', '', label)); return r; }

  // ---- tasti personalizzabili (2 slot per azione) ----
  const ACTS = ['left', 'right', 'rotate', 'soft', 'hard'];
  const allActs = () => [...ACTS, ...Object.keys(SKILLS)];
  const keysOf = (act) => { const k = S.settings.keys && S.settings.keys[act]; return Array.isArray(k) ? [k[0] || null, k[1] || null] : [...T.DEFAULT_KEYS[act]]; };
  const firstKey = (act) => keysOf(act).find(Boolean) || null;
  const actionFor = (k) => allActs().find((a) => keysOf(a).includes(k));
  const ARROWS = { arrowleft: 'arrow-left', arrowright: 'arrow-right', arrowup: 'arrow-up', arrowdown: 'arrow-down' };
  const keyName = (k) => ARROWS[k] || (k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1));
  const IGNORE = ['shift', 'control', 'alt', 'meta', 'capslock', 'tab', 'dead', 'unidentified', 'p', 'escape'];
  let rebind = null;
  function setKey(r, k) {
    const full = {}; for (const a of allActs()) full[a] = keysOf(a);
    if (k) for (const a of allActs()) full[a] = full[a].map((x) => (x === k ? null : x)); // un tasto = una sola azione
    full[r.act][r.slot] = k; S.settings.keys = full; save();
  }
  function buildControls() {
    const box = $('ctlList'); box.replaceChildren();
    const LABEL = { left: 'ctl_left', right: 'ctl_right', rotate: 'ctl_rotate', soft: 'ctl_soft', hard: 'ctl_hard' };
    const acts = [...ACTS.map((a) => [a, tr(LABEL[a])]),
      ...Object.keys(SKILLS).filter((id) => lv(id)).map((id) => [id, tr('up_' + id)])];
    for (const [act, label] of acts) {
      const row = el('div', 'ctl2'), binds = el('div', 'binds');
      keysOf(act).forEach((k, slot) => {
        const listening = rebind && rebind.act === act && rebind.slot === slot;
        const b = el('button', 'kb' + (listening ? ' listen' : k ? '' : ' empty'));
        if (listening) b.textContent = tr('ctl_press');
        else if (!k) b.textContent = '—';
        else if (T.ICON_NAMES.includes(keyName(k))) b.append(T.icon(keyName(k), 14)); else b.textContent = keyName(k);
        b.onclick = () => { rebind = listening ? null : { act, slot }; buildControls(); };
        binds.append(b);
      });
      row.append(el('span', '', label), binds); box.append(row);
    }
    $('ctlHint').textContent = tr('ctl_hint'); $('ctlReset').textContent = tr('ctl_reset');
  }
  $('ctlReset').onclick = () => { rebind = null; S.settings.keys = JSON.parse(JSON.stringify(T.DEFAULT_KEYS)); save(); buildControls(); renderHint(); buildSkills(); };

  // cassetto degli upgrade: pannello a sinistra con una barra di schede in basso (una per gruppo).
  // Toccare la scheda attiva chiude/apre il pannello; toccarne un'altra la mostra. Stato salvato.
  const shopIsOpen = () => (S.settings.shopOpen === undefined ? innerWidth >= 1100 : !!S.settings.shopOpen);
  let shopGrp = null;
  const grpsShown = () => { const v = T.shopView(S); return T.GROUPS.filter((g) => T.UPGRADES.some((u) => u.group === g && v.visible.includes(u.id))).concat(T.prestigeVisible(S) ? ['prestige'] : []); };
  const grpAffordable = (g) => {
    if (g === 'prestige') return T.prestigeGain(S) >= 1 || T.PRESTIGE.some((u) => T.plvl(S, u.id) < u.max && !T.prestigeMissing(S, u.id).length && (S.pp || 0) >= T.prestigeCost(u.id, T.plvl(S, u.id)));
    const v = T.shopView(S); return T.UPGRADES.some((u) => u.group === g && v.visible.includes(u.id) && lv(u.id) < u.max && !(u.requires && !lv(u.requires)) && S.points >= T.cost(u.id, lv(u.id), S)); };
  function paintShopTabs() {
    const gs = grpsShown(); if (!gs.includes(shopGrp)) shopGrp = gs[0] || null;
    const open = !$('side').classList.contains('collapsed');
    $('shopTabs').replaceChildren(...gs.map((g) => {
      const b = el('button', (g === shopGrp ? 'on ' : '') + (grpAffordable(g) ? 'alert' : ''), tr('grp_' + g)); b.dataset.g = g;
      b.setAttribute('aria-selected', g === shopGrp);
      b.onclick = () => { if (g === shopGrp) setShopOpen(!open); else { shopGrp = g; setShopOpen(true, false, true); } };
      return b;
    }));
  }
  function setShopOpen(open, noSave, rebuild) {
    $('side').classList.toggle('collapsed', !open);
    if (!noSave) { S.settings.shopOpen = open; save(); }
    if (rebuild) { buildShop(); refreshLive(true); } else paintShopTabs();
  }
  // Telefono: un tocco fuori dal menu, o nella sua parte vuota, lo chiude.
  addEventListener('pointerdown', (e) => {
    if (!matchMedia('(max-width: 899px), (pointer: coarse)').matches || !shopIsOpen() || $('side').hidden || homeOpen || setOpen || treeOpen || (curMsg && curMsg.ok)) return;
    const t = e.target, inPanel = t.closest && t.closest('#side');
    if (inPanel ? !['side', 'shop', 'ups'].includes(t.id) : (t.closest && t.closest('button, a, input, select, label, kbd, .overlay, #touch, #mascot, #mdim'))) return;
    setShopOpen(false);
  });
  let shopInit = false; // al primo giro (caricamento) non forza l'apertura: vale lo stato salvato
  function buildShop() {
    const sh = $('shop'), wasHidden = sh.hidden;
    sh.hidden = !(S.mascot >= 2); // il negozio non esiste finché non arriva la mascotte
    $('side').hidden = sh.hidden;
    if (wasHidden && !sh.hidden) { sh.classList.remove('enter'); void sh.offsetWidth; sh.classList.add('enter'); if (shopInit) setShopOpen(true, true); }
    shopInit = true; // alla prima comparsa si apre
    const box = $('ups'); box.replaceChildren();
    const view = T.shopView(S);
    paintShopTabs();
    if (shopGrp === 'prestige') { buildPrestige(box); return; }
    for (const g of T.GROUPS) {
      if (g !== shopGrp) continue;
      const rows = T.UPGRADES.filter((u) => u.group === g && view.visible.includes(u.id));
      const teasers = T.UPGRADES.filter((u) => u.group === g && view.teaser && view.teaser.ids.includes(u.id));
      if (!rows.length && !teasers.length) continue;
      if (g === 'bot' && botUnlocked()) {
        const r = el('div', 'up botsw'), lab = el('label', '', tr('botActive')), cb = el('input'); cb.type = 'checkbox'; cb.id = 'botSw'; cb.checked = botOn(); lab.htmlFor = 'botSw';
        cb.onchange = () => { S.settings.bot = cb.checked; botAcc = 0; save(); syncTouch(); };
        r.append(lab, cb); box.append(r);
        if (T.plvl(S, 'pBuyer')) { // bot compratore: lavora sempre (online e offline) finché non lo si spegne
          const r2 = el('div', 'up botsw'), lab2 = el('label', '', tr('buyerActive')), cb2 = el('input'); cb2.type = 'checkbox'; cb2.id = 'buyerSw'; cb2.checked = S.settings.buyer !== 'off'; lab2.htmlFor = 'buyerSw';
          cb2.onchange = () => { S.settings.buyer = cb2.checked ? 'on' : 'off'; save(); };
          r2.append(lab2, cb2); box.append(r2);
        }
      }
      for (const u of rows) box.append(upRow(u));
      for (const _ of teasers) {
        const row = el('div', 'up teaser'); row.append(el('div', '', '???'), T.icon('lock', 16)); row.title = tr('locked'); box.append(row);
      }
    }
  }
  // ---------- prestigio ----------
  let prAsk = false;
  function buildPrestige(box) {
    const gain = T.prestigeGain(S), base = T.prestigeBase(S);
    const info = el('div', 'prinfo');
    info.append(el('div', '', tr('pr_pp') + ': '), el('b', '', T.fmt(S.pp || 0)), el('span', 'dim', ' · ' + tr('pr_mult') + ' ×' + (Math.round(T.globalMult(S) * 100) / 100)));
    box.append(info);
    const card = el('div', 'up gate prcard');
    if (gain >= 1) {
      card.append(el('div', '', tr('pr_btn').replace('{n}', gain)));
      const go = el('button', prAsk ? '' : 'primary', prAsk ? tr('pr_yes') : tr('pr_go'));
      go.onclick = () => { if (!prAsk) { prAsk = true; buildShop(); return; } doPrestige(); };
      card.append(go);
      if (prAsk) { const no = el('button', '', tr('cancel')); no.onclick = () => { prAsk = false; buildShop(); }; card.append(no); card.append(el('small', 'gl', tr('pr_warn'))); }
    } else {
      card.append(el('div', '', tr('pr_need').replace('{n}', T.fmt(base))));
      const bar = el('div', 'bar'), fill = el('i'); fill.style.width = Math.min(100, 100 * S.earned / base) + '%'; bar.append(fill);
      card.append(bar, el('small', 'gl', T.fmt(S.earned) + ' / ' + T.fmt(base)));
    }
    box.append(card);
    const tb = el('button', (S.pp || 0) > 0 ? 'primary' : '', tr('pr_tree') + ((S.pp || 0) > 0 ? ' · ' + T.fmt(S.pp) + ' ' + tr('pr_ppShort') : '')); tb.id = 'openTree'; tb.onclick = openTree; box.append(tb); // l'albero si apre anche senza rinascere, per spendere i punti prestigio rimasti
  }
  // Albero del prestigio: un elenco a sezioni (niente linee che si incrociano). Ogni voce dice cosa fa, quanto costa e cosa serve per sbloccarla.
  const PR_SECTIONS = [
    ['prSecBase', ['pBot']],
    ['prSecEco', ['pIncome', 'pCost', 'pCost2', 'pStart', 'pFast']],
    ['prSecSkills', ['pBomb', 'pGold', 'pTurbo', 'pLaser', 'pRain', 'pChain', 'pAuto']],
    ['prSecOffline', ['pBuyer', 'pCap']],
  ];
  function prNode(u) {
    const l = T.plvl(S, u.id), maxed = l >= u.max, c = T.prestigeCost(u.id, l), miss = T.prestigeMissing(S, u.id);
    const st = maxed ? 'done' : l ? 'part' : miss.length ? 'locked' : 'avail';
    const row = el('div', 'prn ' + st), tx = el('div', 'tx'), nm = el('div', 'nm', tr('up_' + u.id));
    if (u.max > 1) nm.append(el('span', 'pips', ' ' + l + '/' + u.max));
    tx.append(nm, el('div', 'ds', tr('d_' + u.id)));
    if (miss.length && !maxed) tx.append(el('div', 'rq', tr('pr_req') + ' ' + miss.map(([id, n]) => tr('up_' + id) + (T.PRESTIGE.find((x) => x.id === id).max > 1 ? ' ' + n : '')).join(', ')));
    const b = el('button', '', maxed ? tr('max') : miss.length ? '🔒' : c + ' PP');
    b.disabled = maxed || !!miss.length || (S.pp || 0) < c; b.dataset.cost = c; b.dataset.cur = 'pp'; b.dataset.max = maxed || miss.length ? 1 : 0;
    b.onclick = () => { const nx = T.buyPrestige(S, u.id); if (!nx) return; S = nx; sfx('buy'); save(); renderTree(); buildSkills(); };
    row.append(tx, b); return row;
  }
  function prestigeTree() {
    const out = el('div', 'prlist');
    for (const [key, ids] of PR_SECTIONS) {
      out.append(el('h3', 'prsec', tr(key)));
      for (const id of ids) out.append(prNode(T.PRESTIGE.find((u) => u.id === id)));
    }
    const sum = el('div', 'prsum', tr('prDone').replace('{a}', T.PRESTIGE.filter((u) => T.plvl(S, u.id) >= u.max).length).replace('{b}', T.PRESTIGE.length));
    out.append(sum);
    if (T.treeComplete(S)) { // albero completo: potenziamenti ripetibili
      out.append(el('h3', 'prsec', tr('pr_endless')));
      for (const e of T.ENDLESS) {
        const l = T.elvl(S, e.id), maxed = l >= e.max, c = T.endlessCost(e.id, l), r = el('div', 'prn ' + (maxed ? 'done' : 'avail')), tx = el('div', 'tx'), nm = el('div', 'nm', tr('up_' + e.id));
        nm.append(el('span', 'pips', ' ' + l + (e.max < Infinity ? '/' + e.max : '')));
        tx.append(nm, el('div', 'ds', tr('d_' + e.id)));
        const bt = el('button', '', maxed ? tr('max') : c + ' PP'); bt.disabled = maxed || (S.pp || 0) < c; bt.dataset.cost = c; bt.dataset.cur = 'pp'; bt.dataset.max = maxed ? 1 : 0;
        bt.onclick = () => { const nx = T.buyEndless(S, e.id); if (!nx) return; S = nx; sfx('buy'); save(); renderTree(); };
        r.append(tx, bt); out.append(r);
      }
    }
    return out;
  }
  // L'albero vive in una finestra sua, che si apre solo subito dopo la rinascita.
  function renderTree() {
    $('ptreeTitle').textContent = tr('pr_tree'); $('ptreeClose').textContent = tr('pr_close');
    const info = $('ptreePP'); info.replaceChildren(el('span', '', tr('pr_pp') + ': '), el('b', '', T.fmt(S.pp || 0)));
    $('ptreeBody').replaceChildren(prestigeTree());
  }
  function openTree() { treeOpen = true; $('ptree').hidden = false; renderTree(); $('ptreeBody').scrollTop = 0; }
  function closeTree() { treeOpen = false; $('ptree').hidden = true; save(); lastKey = null; refreshLive(true); last = performance.now(); }
  function doPrestige() {
    const n = T.prestige(S); if (!n) return;
    const gain = n.pp - (S.pp || 0);
    S = G.sync(n); prAsk = false; shopGrp = 'bot';
    board = null; piece = null; queue = []; plan = null; botAcc = 0; turbo = 0; jackpot = 0; for (const k in cd) cd[k] = 0;
    applySize(); save(); lastKey = null; refreshLive(true); sfx('skill'); shake(); $('msg').textContent = tr('pr_done').replace('{n}', gain); openTree(); pushSoon(true);
  }
  function upRow(u) {
    const l = lv(u.id), maxed = l >= u.max, c = T.cost(u.id, l, S);
    const row = el('div', 'up'), name = el('div', '', tr('up_' + u.id));
    if (u.max > 1) name.append(el('small', '', tr('level') + ' ' + l + '/' + u.max)); // livello attuale / massimo
    const b = el('button', S.mascot === 2 && u.id === 'botUnlock' ? 'pulse' : '', maxed ? tr('max') : T.fmt(c));
    const need = u.requires && !lv(u.requires); // l'abilità va prima comprata
    b.disabled = maxed || need || S.points < c; b.dataset.cost = c; b.dataset.max = (maxed || need) ? 1 : 0;
    if (need) { b.textContent = '🔒'; b.title = tr('up_' + u.requires); }
    b.onclick = () => {
      const n = T.buy(S, u.id); if (!n) return;
      S = G.sync(n); sfx('buy'); applySize(); save(); lastKey = null; refreshLive(true);
    };
    row.append(name, b);
    if (u.id === 'extraPieces') { row.classList.add('gate'); row.append(shapesPreview(l)); }
    const t = T.shopView(S).teaser; // barra della soglia: sotto l'upgrade da potenziare, non sotto quello che si sblocca
    if (t && t.from === u.id) {
      const bar = el('div', 'bar'), fill = el('i'); fill.style.width = Math.min(100, 100 * t.have / t.need) + '%'; bar.append(fill);
      bar.title = t.have + '/' + t.need; row.classList.add('gate'); row.append(bar, el('small', 'gl', t.have + '/' + t.need + ' → ???'));
    }
    return row;
  }
  // Anteprima delle 10 forme extra: quelle sbloccate colorate, le altre in ombra.
  function shapesPreview(n) {
    const box = el('div', 'shapes');
    T.EXTRA.forEach((type, i) => {
      const c = el('canvas'); c.width = c.height = 40; c.title = type; const g = c.getContext('2d');
      const cs = T.PIECES[type][0], w = Math.max(...cs.map((p) => p[0])) + 1, h = Math.max(...cs.map((p) => p[1])) + 1, s = Math.floor(36 / Math.max(w, h, 3));
      const col = COLORS[T.TYPES.indexOf(type) + 1]; g.globalAlpha = i < n ? 1 : 0.22;
      for (const [x, y] of cs) block3d(g, Math.round((40 - w * s) / 2) + x * s, Math.round((40 - h * s) / 2) + y * s, s, i < n ? col : '#8a90c0');
      if (i === n) c.classList.add('next');
      box.append(c);
    });
    return box;
  }
  function buildSkills() {
    const box = $('skills'); box.replaceChildren();
    for (const id of Object.keys(SKILLS)) {
      if (!lv(id)) continue;
      const b = el('button', 'skill'); b.id = 'sk_' + id; b.title = tr('d_' + id);
      const txt = el('div', '', tr('up_' + id)); txt.append(el('small', '', tr('d_' + id)));
      b.append(T.icon(SKILLS[id].icon, 20), txt, ...(firstKey(id) ? [keycap(keyName(firstKey(id)))] : []), el('div', 'cd'));
      b.onclick = () => useSkill(id); box.append(b);
    }
  }
  // Passi che bloccano il gioco finché il giocatore non fa proprio l'azione richiesta.
  const TUT_KEYS = { move: ['left', 'right'], rotate: ['rotate'], soft: ['soft'], drop: ['hard'] };
  const gated = () => { const st = G.tutStep(S); return st && TUT_KEYS[st] ? st : null; };
  function nudge() { const h = $('hint'); h.classList.remove('nudge'); void h.offsetWidth; h.classList.add('nudge'); }
  function renderHint() {
    const step = G.tutStep(S), h = $('hint'), gate = !paused() && gated();
    h.hidden = !step || homeOpen || setOpen || mascotBlocks();
    $('dim').hidden = !gate; $('stage').classList.toggle('lit', !!gate); $('touch').classList.toggle('lit', !!gate);
    document.querySelectorAll('.focus').forEach((e) => e.classList.remove('focus'));
    if (gate) {
      for (const a of TUT_KEYS[step]) document.querySelectorAll('[data-act="' + a + '"]').forEach((e) => e.classList.add('focus'));
      const f = document.querySelector('.focus'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' });
    }
    if (h.hidden) return;
    $('hintSkip').textContent = step === 'done' ? tr('tut_start') : tr('skip'); $('hintSkip').classList.toggle('primary', step === 'done');
    if (step === 'done') setTimeout(() => { if (!$('hint').hidden) $('hintSkip').focus({ preventScroll: true }); }, 50);
    // nel testo, {left}, {rotate}... diventano i tasti attualmente impostati per quell'azione
    $('hintText').replaceChildren(...('(' + (S.tut + 1) + '/' + G.TUT.length + ') ' + tr('tut_' + step)).split(/(\{\w+\})/).map((p) => {
      const m = /^\{(\w+)\}$/.exec(p); if (!m) return document.createTextNode(p);
      return keycap(firstKey(m[1]) ? keyName(firstKey(m[1])) : '?', m[1]);
    }));
    const acts = step === 'line' ? ['left', 'right', 'hard'] : []; // il passo sulle righe non cita i tasti nel testo: restano accanto
    $('hintKeys').replaceChildren(...acts.map((act) => keycap(firstKey(act) ? keyName(firstKey(act)) : '?', act)));
  }
  for (let i = 0; i < 12; i++) { const s = document.createElement('i'); s.style.setProperty('--a', i * 30 + 'deg'); s.style.setProperty('--d', (90 + (i % 3) * 25) + 'px'); $('sparks').append(s); }
  // testo del fumetto: il saluto ha più pagine; il messaggio sul bot cambia in base ai punti
  let mascotPage = 0, bubbleTimer = null;
  const botCost = () => T.cost('botUnlock', 0, S);
  const canBuyBot = () => S.points >= botCost();
  function mascotText(msg) {
    if (msg.id === 'hi') return tr(mascotPage === 0 ? 'mascot_hi' : 'mascot_hi' + (mascotPage + 1));
    if (msg.id === 'shop') return canBuyBot() ? tr('mascot_shop_buy')
      : tr('mascot_shop_wait').replace('{cost}', T.fmt(botCost())).replace('{n}', T.fmt(Math.max(1, Math.ceil(botCost() - S.points))));
    return tr('mascot_' + msg.id);
  }
  function setBubble() {
    if (!curMsg) return;
    $('bubbleText').textContent = mascotText(curMsg);
    $('bubbleOk').textContent = curMsg.pages && mascotPage < curMsg.pages - 1 ? tr('next') : tr('ok');
  }
  function showBubble(sec) { // il messaggio sul bot resta qualche secondo, poi si nasconde
    const box = $('mascot'); box.classList.remove('quiet'); clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => box.classList.add('quiet'), sec * 1000);
  }
  function renderMascot() {
    const msg = G.message(S, T.shopView(S).visible);
    const key = msg ? (msg.flag || msg.id) + ':' + S.mascot + ':' + S.lang + ':' + homeOpen + ':' + (msg.id === 'shop' ? canBuyBot() : '') : '';
    if (key === curKey) return; curKey = key; curMsg = msg; mascotLeaving = false; mascotPage = 0; clearTimeout(bubbleTimer);
    const box = $('mascot'); box.hidden = !msg || homeOpen; $('mdim').hidden = box.hidden || !msg.ok;
    box.classList.remove('leave', 'pop', 'nudge', 'center', 'quiet');
    if (!msg || homeOpen) return;
    box.classList.toggle('center', !!msg.ok);
    box.style.animation = 'none'; void box.offsetWidth; box.style.animation = '';
    if (msg.ok) { box.classList.add('pop'); sfx('skill'); }
    $('bubbleOk').hidden = !msg.ok; setBubble();
    if (msg.id === 'shop') showBubble(9);
    if (msg.ok) setTimeout(() => { if (!$('mascot').hidden) $('bubbleOk').focus({ preventScroll: true }); }, 700);
  }
  $('mascotBody').onclick = () => { if (curMsg && curMsg.id === 'shop') { setBubble(); showBubble(9); } };
  // il messaggio sul bot ("accumula N punti") si chiude subito cliccando fuori dalla mascotte
  document.addEventListener('pointerdown', (e) => { if (curMsg && curMsg.id === 'shop' && !$('mascot').hidden && !$('mascot').contains(e.target)) { clearTimeout(bubbleTimer); $('mascot').classList.add('quiet'); } });
  $('mdim').onclick = () => { const b = $('mascot'); b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); $('bubbleOk').focus(); };
  $('bubbleOk').onclick = () => {
    if (curMsg && curMsg.pages && mascotPage < curMsg.pages - 1) { mascotPage++; setBubble(); $('bubbleText').style.animation = 'none'; void $('bubbleText').offsetWidth; $('bubbleText').style.animation = 'fadeIn .3s'; return; } // pagina successiva
    if (mascotLeaving) return; mascotLeaving = true; $('mascot').classList.add('leave'); $('mdim').hidden = true;
    setTimeout(() => { S = G.ack(S, curMsg); save(); curKey = null; lastKey = null; mascotLeaving = false; last = performance.now(); refreshLive(true); }, 300);
  };

  // ---------- app installabile ----------
  // Chrome/Edge/Android: l'evento beforeinstallprompt permette di aprire la finestra di installazione. iPhone/iPad: non esiste, si spiega a parole.
  let installEv = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const iosSafari = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone();
  function showInstall() { $('homeInstall').hidden = standalone() || !(installEv || iosSafari()); }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; showInstall(); });
  addEventListener('appinstalled', () => { installEv = null; $('installHint').hidden = true; showInstall(); });
  $('homeInstall').onclick = async () => {
    if (installEv) { const e = installEv; installEv = null; showInstall(); e.prompt(); try { await e.userChoice; } catch (x) {} return; }
    $('installHint').textContent = tr('installIos'); $('installHint').hidden = !$('installHint').hidden;
  };
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});

  function buildStatic() {
    document.title = tr('title'); document.documentElement.lang = S.lang;
    $('title').textContent = $('homeTitle').textContent = tr('title'); $('homeSub').textContent = tr('subtitle');
    $('homeAway').hidden = !(awayN && homeOpen); if (awayN) $('homeAway').textContent = awayText();
    $('ptsLabel').textContent = tr('points'); $('timeLabel').textContent = tr('time'); $('nextLabel').textContent = tr('next');
    $('shopTitle').textContent = tr('shop'); paintShopTabs();
    $('hintSkip').textContent = tr('skip'); labelBtn($('tutReplay'), 'play', tr('tutReplay')); $('tutReplay').hidden = botUnlocked();
    labelBtn($('mute'), S.muted ? 'volume-x' : 'volume-2', ''); $('mute').title = tr('sound');
    labelBtn($('gear'), 'settings', ''); $('gear').title = tr('settings');
    labelBtn($('pHome'), 'home', tr('home'));
    labelBtn($('playBtn'), 'play', S.pieces > 0 || S.points > 0 ? tr('continue') : tr('play'));
    labelBtn($('homeSettings'), 'settings', tr('settings'));
    $('setTitle').textContent = tr('settings'); $('setLangL').textContent = tr('language'); $('setSoundL').textContent = tr('sound');
    $('setVolL').textContent = tr('tabGeneral'); $('setMusicL').textContent = tr('music'); $('setSfxL').textContent = tr('sfxVol');
    for (const b of $('tabs').children) b.textContent = tr('tab' + b.dataset.tab[0].toUpperCase() + b.dataset.tab.slice(1)); $('setFxL').textContent = tr('effects'); $('setGhostL').textContent = tr('ghost'); $('setGestL').textContent = tr('gestures'); $('setTmL').textContent = tr('setTm'); $('setTmD').textContent = tr('setTmD'); $('setTm').checked = tmOn; $('cnTitle').textContent = tr('cnTitle'); $('cnBody').textContent = tr('cnBody'); $('cnYes').textContent = tr('cnYes'); $('cnNo').textContent = tr('cnNo'); $('prioRow').hidden = !T.plvl(S, 'pBuyer'); $('prioL').textContent = tr('prioL'); $('prioTitle').textContent = tr('prioTitle'); $('prioClose').textContent = tr('back'); prioLabel(); if (prioOpen) buildPrio();
    labelBtn($('export'), 'download', tr('export')); labelBtn($('import'), 'upload', tr('import'));
    labelBtn($('reset'), 'trash', tr('reset')); $('setBack').textContent = tr('back');
    $('setSound').checked = !S.muted; for (const [id, k] of VOLS) { $(id).value = S.settings[k]; $(id + 'N').value = Math.round(clamp01(S.settings[k]) * 100); } applyVolumes(); $('setFx').checked = S.settings.effects; $('setGhost').checked = S.settings.ghost; $('setGest').checked = S.settings.gestures !== false;
    $('lang').value = S.lang; buildHomeLang(); renderAcct();
    $('infoName').textContent = tr('title') + ' · ' + tr('infoVersion'); $('infoVer').textContent = 'v' + T.VERSION; $('infoCheck').textContent = tr('infoCheck'); $('infoNews').textContent = $('clTitle').textContent = tr('clTitle'); $('clClose').textContent = tr('back');
    $('homeVer').textContent = 'v' + T.VERSION + ' · ' + tr('clTitle'); labelBtn($('homeAch'), 'trophy', tr('achTitle')); labelBtn($('homeLb'), 'list', tr('lbTitle')); labelHomeCh(); $('infoLb').textContent = $('lbTitle').textContent = tr('lbTitle'); $('lbClose').textContent = tr('back'); if (lbOpen) renderLb(); $('homeInstall').textContent = tr('installApp'); showInstall(); $('infoAch').textContent = $('achTitle').textContent = tr('achTitle'); $('achClose').textContent = tr('back'); if (achOpen) buildAch(); if (clOpen) buildChangelog(); if (updVer) showUpd();
  }
  function buildAll() { buildStatic(); buildControls(); buildShop(); buildSkills(); renderHint(); }

  let lastKey = null;
  function refreshLive(force) {
    const s2 = G.sync(S); if (s2 !== S) { S = s2; lastKey = null; }
    const v = T.shopView(S), key = v.visible.join() + '|' + (v.teaser ? v.teaser.ids.join('') + v.teaser.have : '') + '|' + S.mascot + '|' + S.lang + '|' + S.muted + '|' + (T.prestigeVisible(S) ? Math.floor(100 * S.earned / T.prestigeBase(S)) + ',' + (S.pp || 0) + ',' + T.prestigeGain(S) : '');
    if (key !== lastKey || force) { lastKey = key; buildAll(); }
    syncTouch(); renderMascot(); if (curMsg && curMsg.id === 'shop') $('bubbleText').textContent = mascotText(curMsg);
    $('points').textContent = T.fmt(S.points); $('timer').textContent = fmtTime(S.time);
    for (const b of $('ups').querySelectorAll('button')) { if (b.dataset.cost === undefined) continue; b.disabled = b.dataset.max === '1' || (b.dataset.cur === 'pp' ? (S.pp || 0) : S.points) < +b.dataset.cost; }
    for (const b of $('shopTabs').children) b.classList.toggle('alert', grpAffordable(b.dataset.g)); // pallino: c'è qualcosa da comprare
    for (const id of Object.keys(SKILLS)) {
      const b = $('sk_' + id); if (!b) continue;
      b.disabled = cd[id] > 0; b.querySelector('.cd').style.width = (cd[id] / (T.skillCooldown(S, id) || 1)) * 100 + '%';
    }
  }

  // ---------- menu: pagina iniziale e impostazioni ----------
  const langs = Object.keys(T.STRINGS);
  const LANG_NAMES = { en: 'English', it: 'Italiano', es: 'Español', fr: 'Français', de: 'Deutsch' };
  for (const sel of [$('lang')]) {
    for (const l of langs) { const o = el('option', '', LANG_NAMES[l] || l.toUpperCase()); o.value = l; sel.append(o); }
    sel.onchange = () => { S.lang = sel.value; save(); buildAll(); curKey = null; renderMascot(); };
  }
  // lingua scelta già dalla schermata iniziale, con un menù a tendina (si crea una volta sola: non si chiude se la pagina si ridisegna)
  function buildHomeLang() {
    let sel = $('homeLangSel');
    if (!sel) {
      sel = el('select'); sel.id = 'homeLangSel';
      for (const l of langs) { const o = el('option', '', LANG_NAMES[l] || l.toUpperCase()); o.value = l; sel.append(o); }
      sel.onchange = () => { S.lang = sel.value; save(); buildAll(); curKey = null; renderMascot(); };
      $('homeLang').append(sel);
    }
    sel.value = S.lang;
  }
  function openHome() { homeOpen = true; document.body.classList.add('inhome'); $('home').hidden = false; buildStatic(); renderHint(); curKey = null; renderMascot(); }
  function closeHome() { homeOpen = false; awayN = 0; awayBuy = 0; $('homeAway').hidden = true; document.body.classList.remove('inhome'); $('home').hidden = true; renderHint(); last = performance.now(); curKey = null; renderMascot(); }
  function openSettings() { showTab('general'); $('pHome').hidden = homeOpen; setOpen = true; $('settings').hidden = false; buildStatic(); renderHint(); }
  function closeSettings() { rebind = null; askReset(false); setOpen = false; $('settings').hidden = true; save(); renderHint(); last = performance.now(); }
  $('playBtn').onclick = closeHome;
  $('gear').onclick = $('homeSettings').onclick = openSettings;
  $('homeAcct').onclick = () => openLogin();
  $('pHome').onclick = () => { closeSettings(); openHome(); };
  $('setBack').onclick = closeSettings;
  $('ptreeClose').onclick = closeTree;
  $('hintSkip').onclick = skipTutorial;
  $('tutReplay').onclick = () => { S = { ...S, tut: 0 }; save(); closeSettings(); closeHome(); };
  $('mute').onclick = () => { S.muted = !S.muted; save(); buildStatic(); };
  $('setSound').onchange = (e) => { S.muted = !e.target.checked; buildStatic(); };
  const VOLS = [['setVol', 'volume'], ['setMusic', 'music'], ['setSfx', 'sfx']];
  for (const [id, k] of VOLS) {
    const sl = $(id), num = $(id + 'N');
    sl.oninput = () => { S.settings[k] = +sl.value; num.value = Math.round(S.settings[k] * 100); applyVolumes(); };
    // casella numerica: accetta solo 0-100; vuoto o non valido si ripristina al valore corrente
    num.oninput = () => { if (num.value === '') return; const v = Math.min(100, Math.max(0, Math.round(+num.value))); if (Number.isFinite(v)) { S.settings[k] = v / 100; sl.value = v / 100; applyVolumes(); } };
    num.onchange = num.onblur = () => { num.value = Math.round(clamp01(S.settings[k]) * 100); };
    num.onkeydown = (e) => e.stopPropagation();
  }
  $('setVol').onchange = $('setSfx').onchange = $('setVolN').onchange = $('setSfxN').onchange = () => sfx('buy');
  function showTab(name) {
    if (name === 'data') ensureWatch();
    askReset(false);
    if (rebind) { rebind = null; buildControls(); }
    for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === name);
    for (const p of document.querySelectorAll('.tabpanel')) p.hidden = p.id !== 'tab_' + name;
  }
  for (const b of $('tabs').children) b.onclick = () => showTab(b.dataset.tab);
  $('setFx').onchange = (e) => { S.settings.effects = e.target.checked; };
  $('setGhost').onchange = (e) => { S.settings.ghost = e.target.checked; };
  // priorità del bot compratore: lista ordinata di upgrade da comprare per primi (vedi T.autoBuy)
  let prioOpen = false;
  const prioList = () => (S.settings.buyPrio = (S.settings.buyPrio || []).filter((id) => T.UPGRADES.some((u) => u.id === id)));
  function prioState(id) { // a che punto è un upgrade in lista: il bot lo paga il triplo del prezzo mostrato nel negozio
    const u = T.UPGRADES.find((x) => x.id === id), l = T.lvl(S, id);
    if (l >= u.max) return tr('prioMax');
    if (!T.shopView(S).visible.includes(id) || (u.requires && !T.lvl(S, u.requires))) return tr('prioLocked');
    const c = T.cost(id, l, S);
    return c <= S.points ? tr('prioReady') : tr('prioNeed').replace('{c}', T.fmt(c)).replace('{m}', T.fmt(c - S.points));
  }
  function buildPrio() {
    const body = $('prioBody'), list = prioList(), upN = (id) => tr('up_' + id); body.replaceChildren();
    const setL = (l) => { S.settings.buyPrio = l; save(); buildPrio(); };
    body.append(el('p', 'hint', tr('prioHint')), el('h3', '', tr('prioList') + (list.length ? ' (' + list.length + ')' : '')));
    if (!list.length) body.append(el('p', 'hint', tr('prioEmpty')));
    list.forEach((id, i) => {
      const r = el('div', 'pr'), mv = (d) => { const l = list.slice(); [l[i], l[i + d]] = [l[i + d], l[i]]; setL(l); };
      const up = el('button', '', '↑'), dn = el('button', '', '↓'), rm = el('button', '', '✕');
      up.disabled = i === 0; dn.disabled = i === list.length - 1; up.onclick = () => mv(-1); dn.onclick = () => mv(1); rm.onclick = () => setL(list.filter((x) => x !== id));
      const nm = el('span', 'nm', upN(id)); nm.append(el('small', '', prioState(id))); r.append(el('span', 'n', String(i + 1)), nm, up, dn, rm); body.append(r);
    });
    body.append(el('h3', '', tr('prioAdd')));
    const chips = el('div', 'chips');
    for (const u of T.UPGRADES) if (!list.includes(u.id)) { const b = el('button', '', upN(u.id)); b.onclick = () => setL([...list, u.id]); chips.append(b); }
    body.append(chips);
  }
  const prioLabel = () => { const n = prioList().length; $('prioBtn').textContent = n ? tr('prioBtnN').replace('{n}', n) : tr('prioBtnNone'); };
  function openPrio() { prioOpen = true; buildPrio(); $('prio').hidden = false; $('prioBody').scrollTop = 0; }
  function closePrio() { prioOpen = false; $('prio').hidden = true; prioLabel(); }
  $('prioBtn').onclick = openPrio; $('prioClose').onclick = closePrio;
  $('setGest').onchange = (e) => { S.settings.gestures = e.target.checked; };

  function applyState() {
    board = null; piece = null; queue = []; plan = null; lineOn = false; botAcc = 0; turbo = 0;
    for (const k in cd) cd[k] = 0;
    if (G.tutStep(S) === 'done') S = G.tutSkip(S);
    if (!T.STRINGS[S.lang]) S.lang = T.detectLang(navigator.language);
    $('side').classList.toggle('collapsed', !shopIsOpen()); applySize(); curKey = null; lastKey = null; refreshLive(true);
  }
  // conferma nella pagina: confirm() non funziona in tutti i contesti (es. pagine incorporate)
  const askReset = (on) => { $('resetAsk').hidden = !on; $('resetRow').hidden = on; $('resetAskT').textContent = tr('resetConfirm'); $('resetYes').textContent = tr('reset'); $('resetNo').textContent = tr('cancel'); };
  $('reset').onclick = () => askReset(true);
  $('resetNo').onclick = () => askReset(false);
  $('resetYes').onclick = () => {
    askReset(false);
    S = T.hydrate({ points: 0, lv: {}, lang: S.lang, muted: S.muted, settings: S.settings });
    save(); applyState(); closeSettings(); openHome();
  };
  $('export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([T.serialize(S)], { type: 'application/json' }));
    a.download = 'incremental-blocks-save.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  $('import').onclick = () => $('file').click();
  $('file').onchange = (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const r = T.deserialize(String(rd.result));
      if (!r.ok) return say('importError');
      S = G.normalize(T.hydrate(r.state)); save(); applyState(); say('importOk');
    };
    rd.readAsText(f);
  };

  // ---------- account e sincronizzazione online ----------
  // Il salvataggio locale resta la fonte principale: l'account ne tiene una copia online e la tiene allineata.
  const SYNC_KEY = 'stackitup-sync', HINT_KEY = 'stackitup-acct', PUSH_EVERY = 180000, PULL_EVERY = 120000;
  const TI_ = window.TI, CL = TI_.cloud;
  let meta = {}; try { meta = JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) {}
  const setMeta = (m) => { meta = m; try { localStorage.setItem(SYNC_KEY, JSON.stringify(m)); } catch (e) {} };
  let acct = null, acctSt = 'idle', acctMsg = '', acctErr = false, acctAt = 0, syncBusy = false, conflict = null, lastPush = 0, lastPull = 0;
  let accEmail = '', accPass = '', acctKey = '', acctAsk = false, delPass = '';
  const localText = () => T.serialize(S);
  // l'impronta ignora seen/rate: cambiano a ogni salvataggio e non sono progressi veri
  const sigOf = (t) => { const r = T.deserialize(t); return TI_.hashText(r.ok ? T.serialize({ ...r.state, seen: 0, rate: 0 }) : t); };
  const errKey = (e) => ({ 'auth/invalid-credential': 'errCreds', 'auth/wrong-password': 'errCreds', 'auth/user-not-found': 'errCreds', 'auth/invalid-login-credentials': 'errCreds',
    'auth/email-already-in-use': 'errExists', 'auth/weak-password': 'errWeak', 'auth/invalid-email': 'errEmail', 'auth/missing-email': 'errEmail',
    'auth/popup-closed-by-user': 'errPopup', 'auth/cancelled-popup-request': 'errPopup', 'auth/popup-blocked': 'errPopup',
    'auth/network-request-failed': 'errNet', 'load': 'errNet', 'unavailable': 'errNet', 'auth/too-many-requests': 'errMany' }[e && e.code] || 'errGeneric');
  const acctSay = (k, err) => { acctMsg = k ? tr(k) : ''; acctErr = !!err; renderAcct(true); };
  const clockText = (t) => new Date(t).toLocaleTimeString(S.lang, { hour: '2-digit', minute: '2-digit' });

  async function doPush(base) {
    const text = localText(), at = Date.now();
    await CL.push(text, at, base != null ? base : meta.syncedAt || 0);
    setMeta({ uid: acct.uid, syncedAt: at, sig: sigOf(text) }); lastPush = Date.now(); acctAt = Date.now(); acctSt = 'ok';
  }
  function applyCloud(c) {
    const r = T.deserialize(c.text); if (!r.ok) throw new Error('bad cloud save');
    S = G.normalize(T.hydrate(r.state)); save(); applyState(); buildAll();
    setMeta({ uid: acct.uid, syncedAt: c.at, sig: sigOf(localText()) }); acctAt = Date.now(); acctSt = 'ok'; say('syncDown');
  }
  // Confronta locale e online e fa la cosa giusta; se i due salvataggi sono diversi su entrambi i lati, chiede.
  async function syncNow() {
    if (!acct || syncBusy || conflict) return;
    syncBusy = true; acctSt = 'busy'; acctSay('acctBusy');
    try {
      const c = await CL.pull(); lastPull = Date.now();
      const lt = localText();
      const d = TI_.decide({ uid: acct.uid, meta, cloudAt: c ? c.at : null, cloudSig: c ? sigOf(c.text) : null, localSig: sigOf(lt), pristine: TI_.isPristine(S) });
      if (d === 'upload') await doPush(c ? c.at : 0);
      else if (d === 'download') applyCloud(c);
      else if (d === 'conflict') { conflict = c; askConflict(c); }
      else { if (d === 'same') setMeta({ uid: acct.uid, syncedAt: c.at, sig: sigOf(lt) }); acctSt = 'ok'; acctAt = Date.now(); }
      acctSay('');
    } catch (e) { acctSt = 'err'; acctSay('acctFail', true); }
    syncBusy = false; renderAcct(true); settleOffline();
  }
  // Salvataggio periodico: se un altro dispositivo ha scritto nel frattempo, le regole rifiutano e si ricomincia dal confronto.
  async function pushSoon(force) {
    if (!acct || syncBusy || conflict) return;
    if (!force && Date.now() - lastPush < PUSH_EVERY) return;
    if (sigOf(localText()) === meta.sig) return;
    if (meta.uid !== acct.uid) return syncNow();
    syncBusy = true;
    try { await doPush(); } catch (e) { syncBusy = false; return syncNow(); }
    syncBusy = false; renderAcct(true);
  }
  function askConflict(c) {
    const r = T.deserialize(c.text), line = (s) => tr('syncSum').replace('{n}', s.n).replace('{pp}', T.fmt(s.pp)).replace('{pts}', T.fmt(s.pts));
    $('syncTitle').textContent = tr('syncTitle'); $('syncBody').textContent = tr('syncBody');
    $('syncHereL').textContent = tr('syncHere'); $('syncHereS').textContent = line(TI_.summary(S)); $('syncKeep').textContent = tr('syncKeepHere');
    $('syncCloudL').textContent = tr('syncCloud'); $('syncCloudS').textContent = r.ok ? line(TI_.summary(r.state)) : '?'; $('syncUse').textContent = tr('syncUseCloud');
    $('syncAsk').hidden = false;
  }
  const endConflict = () => { conflict = null; $('syncAsk').hidden = true; };
  $('syncKeep').onclick = async () => { const c = conflict; endConflict(); syncBusy = true; try { await doPush(c.at); acctSay(''); } catch (e) { acctSt = 'err'; acctSay('acctFail', true); } syncBusy = false; renderAcct(true); };
  $('syncUse').onclick = () => { const c = conflict; endConflict(); try { applyCloud(c); } catch (e) { acctSt = 'err'; } renderAcct(true); };

  function onAuth(u) {
    acct = u; acctSt = u ? 'idle' : 'off'; acctMsg = ''; acctErr = false; acctAsk = false; delPass = '';
    try { if (u) localStorage.setItem(HINT_KEY, '1'); else localStorage.removeItem(HINT_KEY); } catch (e) {}
    if (u) stat('cloud', 1, true);
    renderAcct(true); if (u) syncNow(); else settleOffline();
  }
  async function startWatch() { try { await CL.watch(onAuth); } catch (e) { acctSt = 'err'; acctSay('errNet', true); } }
  async function acctDo(fn, okKey) {
    if (syncBusy) return; acctSay(''); acctSt = 'busy'; renderAcct(true);
    try { await fn(); if (okKey) acctSay(okKey); } catch (e) { acctSt = 'off'; acctSay(errKey(e), true); }
    if (!acct) acctSt = 'off'; renderAcct(true);
  }
  let acctStarted = false;
  const ensureWatch = () => { if (!acctStarted) { acctStarted = true; startWatch(); } };

  // Costruisce il riquadro "Account" nella scheda Dati; si ricostruisce solo se cambia qualcosa (così non cancella ciò che si sta scrivendo).
  function renderAcct(force) {
    const box = $('acct'), set = $('acctSet'); if (!box || !set) return;
    $('homeAcct').textContent = acct ? tr('acct') + ': ' + (acct.email || '') : tr('acctHome'); $('loginBack').textContent = tr('back');
    const key = [S.lang, acct && acct.uid, acctSt, acctMsg, acctErr, acctAt, acctAsk].join('|');
    if (key === acctKey && !force) return; acctKey = key;
    const field = (type, ph, val, ac, set) => { const i = el('input'); i.type = type; i.placeholder = ph; i.value = val; i.autocomplete = ac; i.oninput = () => set(i.value); i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); if (!acct) $('acctIn').click(); } }; return i; };
    const btn = (id, text, cls, fn) => { const b = el('button', cls, text); b.id = id; b.onclick = fn; return b; };
    const status = () => el('div', 'st' + (acctErr ? ' err' : ''), acctMsg || (acct && acctSt === 'ok' ? tr('acctOk').replace('{time}', clockText(acctAt)) : acctSt === 'err' ? tr('acctFail') : ''));
    const busy = acctSt === 'busy';

    // finestra di accesso: modulo se si è disconnessi; stato, sincronizzazione e uscita se si è collegati
    box.replaceChildren(el('h2', '', tr('acct')));
    if (!acct) {
      const email = field('email', tr('acctEmail'), accEmail, 'email', (v) => { accEmail = v; }), pass = field('password', tr('acctPass'), accPass, 'current-password', (v) => { accPass = v; });
      const g = btn('acctGoogle', tr('acctGoogle'), 'primary', () => acctDo(() => CL.google()));
      const fld = el('div', 'fld'); fld.append(email, pass);
      const btns = el('div', 'btns'); btns.append(btn('acctIn', tr('acctSignIn'), '', () => acctDo(() => CL.signIn(accEmail.trim(), accPass))), btn('acctUp', tr('acctSignUp'), '', () => acctDo(() => CL.signUp(accEmail.trim(), accPass))));
      const forgot = btn('acctForgot', tr('acctForgot'), 'link', () => { if (!accEmail.trim()) return acctSay('acctNeedEmail', true); acctDo(() => CL.reset(accEmail.trim()), 'acctSent'); });
      for (const b of [g, ...btns.children, forgot]) b.disabled = busy;
      const g2 = el('div', 'btns'); g2.append(g);
      box.append(el('p', '', tr('acctIntro')), g2, el('div', 'or', tr('acctOr')), fld, btns, forgot, el('p', '', tr('acctNoLogin')), status());
    } else {
      const btns = el('div', 'btns'); btns.append(btn('acctSync', tr('acctNow'), '', () => syncNow()), btn('acctOut', tr('acctOut'), '', () => acctDo(async () => { await CL.signOut(); })));
      for (const b of btns.children) b.disabled = busy;
      box.append(el('p', '', tr('acctAs').replace('{email}', acct.email || '')), btns, status());
    }

    // impostazioni (scheda Dati): solo l'eliminazione dell'account, e solo se si è collegati
    set.replaceChildren();
    if (!acct) return;
    set.append(el('h3', '', tr('acct')));
    if (!acctAsk) {
      const del = el('div', 'btns'); del.append(btn('acctDel', tr('acctDelete'), 'danger', () => { acctAsk = true; acctSay(''); })); del.firstChild.disabled = busy;
      set.append(del); if (acctMsg) set.append(status());
    } else {
      const yes = btn('acctDelYes', tr('acctDelYes'), 'danger', () => acctDo(async () => { await CL.deleteAccount(delPass); setMeta({}); try { localStorage.removeItem(HINT_KEY); } catch (e) {} }, 'acctDeleted'));
      const no = btn('acctDelNo', tr('acctDelNo'), '', () => { acctAsk = false; delPass = ''; acctSay(''); });
      for (const b of [yes, no]) b.disabled = busy;
      const btns = el('div', 'btns'); btns.append(yes, no);
      set.append(el('p', '', tr('acctDelAsk')));
      if (!acct.google) { const fld = el('div', 'fld'); fld.append(field('password', tr('acctPass'), delPass, 'current-password', (v) => { delPass = v; })); set.append(fld); }
      set.append(btns); if (acctMsg) set.append(status());
    }
  }
  // finestra di accesso (separata dalle impostazioni): si apre dalla home
  function openLogin() { loginOpen = true; $('login').hidden = false; ensureWatch(); renderAcct(true); }
  function closeLogin() { loginOpen = false; $('login').hidden = true; last = performance.now(); }
  $('loginBack').onclick = closeLogin;
  // all'avvio: se in passato si è fatto l'accesso, si ricollega l'account in automatico
  try { if (localStorage.getItem(HINT_KEY)) ensureWatch(); } catch (e) {}
  document.addEventListener('visibilitychange', () => {
    if (!acct) return;
    if (document.hidden) pushSoon(true); else if (Date.now() - lastPull > PULL_EVERY) syncNow();
  });

  // ---------- versione e aggiornamenti ----------
  // Ora del server: letta dall'intestazione Date (più Age) di una richiesta al sito; poi avanza con il cronometro del browser,
  // quindi cambiare l'orologio del dispositivo non cambia le sfide. Senza rete (mai sincronizzato) le nuove sfide aspettano.
  function serverNow() { return srvBase ? srvBase.ms + (performance.now() - srvBase.perf) : null; }
  async function syncTime() {
    srvSync = Date.now();
    try {
      const t0 = performance.now(), r = await fetch('version.json?t=' + Date.now(), { method: 'HEAD', cache: 'no-store' }), t1 = performance.now();
      const ms = Date.parse(r.headers.get('date') || ''); if (!r.ok || !Number.isFinite(ms)) throw new Error('date');
      srvBase = { ms: ms + 1000 * (Number(r.headers.get('age')) || 0) + (t1 - t0) / 2, perf: t1 }; // il server ha risposto circa a metà del viaggio
    } catch (e) { srvSync = Date.now() - 600000 + 30000; } // riprova tra 30 secondi
  }
  syncTime(); setInterval(() => { if (Date.now() - srvSync > 1800000 || !srvBase) syncTime(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - srvSync > 600000) syncTime(); });
  // version.json (sul sito) dice qual è l'ultima versione: se è più nuova di quella caricata, chi ha il gioco aperto vede un avviso.
  let updVer = null, updDismissed = null, lastCheck = 0;
  function showUpd() { $('updText').textContent = tr('updAvail').replace('{v}', updVer); $('updBtn').textContent = tr('updBtn'); $('updX').title = tr('updLater'); $('upd').hidden = updDismissed === updVer; }
  async function checkUpdate(manual) {
    lastCheck = Date.now(); if (manual) $('infoStatus').textContent = tr('infoChecking');
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('http');
      const v = String((await r.json()).version || '');
      if (T.newerVersion(v, T.VERSION)) { updVer = v; if (manual) updDismissed = null; showUpd(); if (manual) $('infoStatus').textContent = tr('updAvail').replace('{v}', v); }
      else if (manual) $('infoStatus').textContent = tr('infoUpToDate');
    } catch (e) { if (manual) $('infoStatus').textContent = tr('infoFail'); }
  }
  $('infoCheck').onclick = () => checkUpdate(true);
  $('updX').onclick = () => { updDismissed = updVer; $('upd').hidden = true; };
  // "Aggiorna": salva i progressi (anche online, se c'è un account) e ricarica la pagina con la versione nuova
  $('updBtn').onclick = async () => {
    $('updBtn').disabled = true; save();
    try { await Promise.race([Promise.resolve(pushSoon(true)), new Promise((res) => setTimeout(res, 2500))]); } catch (e) {}
    location.reload();
  };
  setTimeout(checkUpdate, 4000); setInterval(checkUpdate, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastCheck > 60000) checkUpdate(); });

  // ---------- changelog ----------
  function buildChangelog() {
    const body = $('clBody'); body.replaceChildren();
    T.CHANGELOG.forEach((e, i) => {
      const h = el('h3', '', 'v' + e.v); h.append(el('span', 'tag', tr('clKind' + { game: 'Game', patch: 'Patch', balance: 'Balance' }[T.kindOf(i)])), el('span', 'dt', new Date(e.date + 'T12:00:00').toLocaleDateString(S.lang, { day: 'numeric', month: 'short', year: 'numeric' })));
      const ul = el('ul'); for (const n of (e.notes[S.lang] || e.notes.en)) ul.append(el('li', '', n));
      body.append(h, ul);
    });
  }
  // ---------- obiettivi e statistiche ----------
  const achName = (id) => T.achName(T.ACHIEVEMENTS.find((a) => a.id === id), S.lang);
  const achDesc = (a) => {
    const k = 'achD_' + a.kind, big = a.kind === 'time' ? String(a.goal / 3600) : T.fmt(a.goal);
    const s = T.STRINGS[S.lang][k] || T.STRINGS.en[k];
    return s ? s.replace('{n}', big) : tr('achD_' + a.id);
  };
  const NUMERIC = ['lines', 'earned', 'time', 'prestiges', 'best', 'bombs', 'skills', 'away'];
  let achTab = 'stats';
  // sfide: una al giorno e una alla settimana, cambiabili una volta per periodo; il premio sono pochi punti
  const chText = (c) => tr('chD_' + c.k).replace('{n}', c.k === 'time' ? Math.round(c.goal / 60) : T.fmt(c.goal));
  function buildCh(body) {
    if (!T.chGet(S, 'day') && !T.chGet(S, 'week')) { body.append(el('p', 'hint', tr('chWait'))); return; }
    for (const w of ['day', 'week']) {
      const c = T.chGet(S, w); if (!c) continue;
      const card = el('div', 'chc' + (c.got ? ' got' : '')), pr = T.chProgress(S, c), dn = pr >= c.goal;
      const pg = el('div', 'pg'), bar = el('i'); bar.style.width = (100 * pr / c.goal) + '%'; pg.append(bar);
      card.append(el('div', 'nm', tr(w === 'day' ? 'chDay' : 'chWeek')), el('div', 'ds', chText(c)), pg,
        el('div', 'rw', (c.k === 'time' ? fmtTime(pr) + ' / ' + fmtTime(c.goal) : T.fmt(pr) + ' / ' + T.fmt(c.goal)) + ' · ' + tr('chReward').replace('{n}', T.fmt(T.chReward(S, w)))));
      const bt = el('div', 'bt');
      if (c.got) bt.append(el('small', '', tr('chGot') + ' · ' + tr(w === 'day' ? 'chNextD' : 'chNextW')));
      else {
        if (dn) { const b = el('button', 'primary', tr('chClaim')); b.onclick = () => { const r = T.chClaim(S, w); if (!r) return; S = G.sync(r.state); sfx('buy'); save(); lastKey = null; refreshLive(true); buildAch(); }; bt.append(b); }
        else { const b = el('button', '', tr('chReroll')); b.disabled = c.rr; b.onclick = () => { const r = T.chReroll(S, w); if (!r) return; S = G.sync(r); chNotified.delete(w); save(); buildAch(); }; bt.append(b); if (c.rr) bt.append(el('small', '', tr('chRerolled'))); }
      }
      card.append(bt); body.append(card);
    }
    body.append(el('p', 'hint', tr('chHint')));
  }
  function buildAch() {
    const body = $('achBody'); body.replaceChildren();
    const L = (k) => T.achLife(S, k), N = (k) => T.fmt((S.st && S.st[k]) || 0);
    let got = 0; for (const a of T.ACHIEVEMENTS) if (S.ach && S.ach[a.id]) got++;
    const tabs = $('achTabs'); tabs.replaceChildren(...[['stats', 'tabStats'], ['ach', 'tabAch'], ['ch', 'tabCh']].map(([id, k]) => {
      const b = el('button', id === achTab ? 'on' : '', tr(k) + (id === 'ach' ? ' ' + got + '/' + T.ACHIEVEMENTS.length : '') + (id === 'ch' && ['day', 'week'].some((w) => { const c = T.chGet(S, w); return c && !c.got && T.chDone(S, c); }) ? ' ●' : '')); b.onclick = () => { achTab = id; buildAch(); $('achBody').scrollTop = 0; }; return b;
    }));
    if (achTab === 'ch') buildCh(body);
    else if (achTab === 'stats') {
      const groups = [
        ['stRunH', [['stRunEarned', T.fmt(S.earned || 0)], ['stRunTime', fmtTime(S.time || 0)], ['stPieces', T.fmt(S.pieces || 0)], ['stRate', T.fmt(Math.round(S.rate || 0)) + '/s']]],
        ['stTotH', [['stEarned', T.fmt(L('earned'))], ['stLines', T.fmt(L('lines'))], ['stTime', fmtTime(L('time'))], ['stReb', S.prestiges || 0], ['stPP', T.fmt(S.ppTotal || 0)], ['stBest', (S.st && S.st.best) || 0]]],
        ['stActH', [['stBombs', N('bombs')], ['stSkills', N('skills')], ['stEvents', N('events')], ['stAway', N('away')]]],
      ];
      for (const [h, rows] of groups) {
        const grid = el('div', 'stg'); for (const [k, v] of rows) { const d = el('div'); d.append(el('span', '', tr(k)), el('b', '', String(v))); grid.append(d); }
        body.append(el('h3', '', tr(h)), grid);
      }
    } else {
      const prog = (a) => NUMERIC.includes(a.kind) ? Math.min(1, T.achValue(S, a, T.PRESTIGE) / a.goal) : -1;
      const todo = T.ACHIEVEMENTS.filter((a) => !(S.ach && S.ach[a.id])).sort((x, y) => prog(y) - prog(x));
      const done = T.ACHIEVEMENTS.filter((a) => S.ach && S.ach[a.id]).sort((x, y) => S.ach[y.id] - S.ach[x.id]);
      const row = (a) => {
        const at = S.ach && S.ach[a.id], r = el('div', 'ar ' + (at ? 'got' : 'lock'));
        const ic = el('div', 'ic'); ic.append(T.icon(at ? 'trophy' : 'lock', 16));
        const tx = el('div', 'tx'); tx.append(el('div', 'nm', T.achName(a, S.lang)), el('div', 'ds', achDesc(a)));
        if (at) tx.append(el('div', 'pt', new Date(at).toLocaleDateString(S.lang, { day: 'numeric', month: 'short', year: 'numeric' })));
        else if (NUMERIC.includes(a.kind)) {
          const v = Math.min(a.goal, T.achValue(S, a, T.PRESTIGE)), pg = el('div', 'pg'), bar = el('i'); bar.style.width = (100 * v / a.goal) + '%'; pg.append(bar);
          tx.append(pg, el('div', 'pt', tr('achProg').replace('{v}', a.kind === 'time' ? fmtTime(v) : T.fmt(v)).replace('{n}', a.kind === 'time' ? fmtTime(a.goal) : T.fmt(a.goal))));
        }
        r.append(ic, tx); return r;
      };
      if (todo.length) body.append(el('h3', '', tr('achTodo') + ' (' + todo.length + ')'), ...todo.map(row));
      if (done.length) body.append(el('h3', '', tr('achDoneH') + ' (' + done.length + ')'), ...done.map(row));
    }
    $('achCount').textContent = tr('achCount').replace('{a}', got).replace('{b}', T.ACHIEVEMENTS.length);
  }
  function openAch() { achOpen = true; buildAch(); $('ach').hidden = false; $('achBody').scrollTop = 0; }
  function closeAch() { achOpen = false; $('ach').hidden = true; last = performance.now(); }
  function chReady() { return ['day', 'week'].some((w) => { const c = T.chGet(S, w); return c && !c.got && T.chDone(S, c); }); }
  function labelHomeCh() { const t = tr('tabCh') + (chReady() ? ' ●' : ''); if (t === chLabel) return; chLabel = t; labelBtn($('homeCh'), 'star', t); }
  $('homeCh').onclick = () => { achTab = 'ch'; openAch(); };
  $('homeAch').onclick = $('infoAch').onclick = openAch; $('achClose').onclick = closeAch;
  // controlla ogni mezzo secondo: registra i nuovi obiettivi e li annuncia (più d'uno insieme = un solo avviso)
  let achTimer = 0, achChk = 0, chRef = 0; const chNotified = new Set();
  function toastMsg(text) { const t = $('achToast'); t.replaceChildren(T.icon('trophy', 18), document.createTextNode(text)); t.hidden = false; clearTimeout(achTimer); achTimer = setTimeout(() => { t.hidden = true; }, 4000); }
  function checkAch(dt) {
    if ((achChk += dt) < 0.5) return; achChk = 0;
    labelHomeCh();
    // le sfide seguono la data del server, non quella del dispositivo
    const tn = serverNow(), nc = tn == null ? null : T.chEnsure(S, tn);
    if (nc) { S.ch = nc; save(); chNotified.clear(); if (achOpen) buildAch(); }
    for (const w of ['day', 'week']) { const c = T.chGet(S, w); if (c && !c.got && T.chDone(S, c) && !chNotified.has(w)) { chNotified.add(w); toastMsg(tr('chDone')); sfx('buy'); if (achOpen) buildAch(); } }
    if (achOpen && achTab === 'ch' && (chRef += 1) >= 4) { chRef = 0; buildAch(); } // aggiorna la barra mentre la finestra è aperta
    const o = T.achRemember(S); if (o) S.st = o;
    const fi = T.trackFirst(S); if (fi) S.st = { ...S.st, first: fi }; // quando è stato comprato per la prima volta ogni upgrade (resta sul dispositivo; parte solo col consenso)
    const f = T.achFresh(S, T.PRESTIGE); if (!f.length) return;
    S.ach = S.ach || {}; const now = Date.now(); for (const id of f) S.ach[id] = now;
    const t = $('achToast'); t.replaceChildren(T.icon('trophy', 18), document.createTextNode(f.length === 1 ? tr('achUnlocked').replace('{n}', achName(f[0])) : tr('achMany').replace('{n}', f.length)));
    t.hidden = false; clearTimeout(achTimer); achTimer = setTimeout(() => { t.hidden = true; }, 4000);
    sfx('buy'); save(); if (achOpen) buildAch();
  }
  // ---------- dati anonimi per il bilanciamento ----------
  // Solo con il consenso (finestra alla prima apertura e interruttore in Impostazioni → Dati). Vedi docs/telemetria.md.
  const TM_KEY = 'stackitup-tm', TID_KEY = 'stackitup-tid';
  let tmOn = false, lastTm = 0; try { tmOn = localStorage.getItem(TM_KEY) === '1'; } catch (e) {}
  const tmAsked = () => { try { return localStorage.getItem(TM_KEY) !== null; } catch (e) { return true; } };
  function tmId() {
    let id = ''; try { id = localStorage.getItem(TID_KEY) || ''; } catch (e) {}
    if (!id) { const a = new Uint8Array(16); crypto.getRandomValues(a); id = Array.from(a, (x) => (x % 36).toString(36)).join('') + Date.now().toString(36); try { localStorage.setItem(TID_KEY, id); } catch (e) {} }
    return id;
  }
  async function pushTm(minMs) {
    if (!tmOn || Date.now() - lastTm < (minMs == null ? 300000 : minMs)) return;
    lastTm = Date.now();
    try { await CL.tmPush(tmId(), T.tmSnapshot(S, { version: T.VERSION, mobile: matchMedia('(pointer: coarse)').matches, now: Date.now() })); } catch (e) {}
  }
  function setTm(on) {
    tmOn = on; try { localStorage.setItem(TM_KEY, on ? '1' : '0'); } catch (e) {}
    if (on) pushTm(0); else CL.tmRemove(tmId()).catch(() => {}); // revocato: si cancella quanto era stato inviato
    $('setTm').checked = on;
  }
  $('setTm').onchange = (e) => setTm(e.target.checked);
  $('cnYes').onclick = () => { setTm(true); $('consent').hidden = true; }; $('cnNo').onclick = () => { setTm(false); $('consent').hidden = true; };
  setTimeout(() => { if (!tmAsked()) $('consent').hidden = false; }, 1200);

  // ---------- classifica online ----------
  // Chi vuole partecipa con un soprannome (salvato nei dati del gioco, quindi uguale su ogni dispositivo). Ordinata per punti totali guadagnati.
  let lbRows = null, lbErr = false, lbBusy = false, lbMsg = '', lastLb = 0, lbSent = -1;
  const lbScore = () => Math.floor(T.achLife(S, 'earned'));
  async function pushLb(force) {
    const name = S.st && S.st.lbName; if (!acct || !name) return;
    const sc = lbScore(); if (!force && (sc === lbSent || Date.now() - lastLb < 300000)) return;
    lastLb = Date.now(); try { await CL.lbPush(name, sc, S.prestiges || 0); lbSent = sc; } catch (e) {}
  }
  async function loadLb() { lbBusy = true; lbErr = false; renderLb(); try { lbRows = await CL.lbTop(50); } catch (e) { lbErr = true; } lbBusy = false; renderLb(); }
  function renderLb() {
    const body = $('lbBody'); body.replaceChildren();
    const name = S.st && S.st.lbName;
    body.append(el('div', 'note', tr('lbNote')));
    if (!acct) { const b = el('button', 'primary', tr('acctHome')); b.style.cssText = 'padding:6px 16px;font-size:14px'; b.onclick = () => { closeLb(); openLogin(); }; body.append(el('div', 'say', tr('lbLogin')), b); }
    else if (!name) {
      const j = el('div', 'join'), inp = el('input'); inp.id = 'lbName'; inp.maxLength = 16; inp.placeholder = tr('lbName'); inp.onkeydown = (e) => e.stopPropagation();
      const b = el('button', 'primary', tr('lbJoin')); b.style.cssText = 'padding:6px 16px;font-size:14px';
      b.onclick = async () => {
        const v = inp.value.trim().replace(/\s+/g, ' '); if (v.length < 3 || v.length > 16) { lbMsg = tr('lbBadName'); return renderLb(); }
        S.st = S.st || {}; S.st.lbName = v; save(); lbMsg = ''; await pushLb(true); loadLb();
      };
      j.append(inp, b); body.append(j); if (lbMsg) body.append(el('div', 'say err', lbMsg));
    } else {
      const b = el('button', '', tr('lbLeave')); b.style.cssText = 'padding:5px 12px;font-size:13px';
      b.onclick = async () => { try { await CL.lbRemove(); } catch (e) {} delete S.st.lbName; lbSent = -1; save(); loadLb(); };
      body.append(el('div', 'say', tr('lbYou').replace('{n}', name)), b);
    }
    if (lbBusy && !lbRows) body.append(el('div', 'say', tr('lbLoading')));
    else if (lbErr) body.append(el('div', 'say err', tr('errNet')));
    else if (lbRows) {
      if (!lbRows.length) body.append(el('div', 'say', tr('lbEmpty')));
      const ol = el('ol'); lbRows.forEach((r, i) => {
        const li = el('li', acct && r.uid === acct.uid ? 'me' : ''); li.append(el('span', 'rk', String(i + 1)), el('span', 'nm', String(r.name || '?')), el('span', 'sc', T.fmt(r.score || 0)), el('span', 'rb', '↻' + (r.reb || 0))); ol.append(li);
      }); body.append(ol);
    }
  }
  function openLb() { lbOpen = true; $('lb').hidden = false; ensureWatch(); lbMsg = ''; loadLb(); }
  function closeLb() { lbOpen = false; $('lb').hidden = true; last = performance.now(); }
  $('homeLb').onclick = $('infoLb').onclick = openLb; $('lbClose').onclick = closeLb;
  function openChangelog() { clOpen = true; buildChangelog(); $('changelog').hidden = false; $('clBody').scrollTop = 0; }
  function closeChangelog() { clOpen = false; $('changelog').hidden = true; last = performance.now(); }
  $('infoNews').onclick = $('homeVer').onclick = openChangelog; $('clClose').onclick = closeChangelog;

  // ---------- input (fase manuale) ----------
  // Un'azione vale sia da tastiera che cliccando il tasto nel pannello comandi.
  // Durante i passi bloccanti del tutorial passa solo l'azione richiesta: le altre fanno "tremare" il suggerimento.
  function doAction(a) {
    if (paused() || botOn()) return false;
    const step = gated();
    if (step && !TUT_KEYS[step].includes(a)) { nudge(); return false; }
    const mv = (dx) => { const q = { ...piece, x: piece.x + dx }; if (!T.collides(board, q)) { piece = q; sfx('move'); evt('move'); } };
    if (a === 'left') mv(-1);
    else if (a === 'right') mv(1);
    else if (a === 'rotate') { piece = T.rotate(board, piece, 1); sfx('rotate'); evt('rotate'); }
    else if (a === 'soft') { const q = { ...piece, y: piece.y + 1 }; if (!T.collides(board, q)) { piece = q; evt('soft'); } }
    else if (a === 'hard') { evt('drop'); placeAndNext(); }
    return true;
  }
  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (rebind) { // in ascolto del nuovo tasto
      e.preventDefault();
      if (k === 'escape') rebind = null;
      else if (k === 'backspace' || k === 'delete') { setKey(rebind, null); rebind = null; }
      else if (IGNORE.includes(k)) return;
      else { setKey(rebind, k); rebind = null; }
      buildControls(); renderHint(); buildSkills(); return;
    }
    if (treeOpen) { if (k === 'escape') { closeTree(); e.preventDefault(); } return; }
    if (k === 'p' || k === 'escape') { // P / Esc: il menu di pausa è il menu delle impostazioni
      if (prioOpen) { closePrio(); e.preventDefault(); return; }
      if (lbOpen) { closeLb(); e.preventDefault(); return; }
      if (achOpen) { closeAch(); e.preventDefault(); return; }
      if (clOpen) { closeChangelog(); e.preventDefault(); return; }
      if (loginOpen) { closeLogin(); e.preventDefault(); return; }
      if (setOpen) { closeSettings(); e.preventDefault(); return; }
      if (!paused() && !(k === 'escape' && G.tutStep(S))) { openSettings(); e.preventDefault(); return; }
    }
    if (paused()) return;
    if (k === 'escape' && G.tutStep(S)) { skipTutorial(); return; }
    const act = actionFor(k), isSkill = act && SKILLS[act];
    if (gated()) { if (act || k.length === 1) e.preventDefault(); } // niente abilità né altro durante il tutorial
    else if (isSkill) useSkill(act);
    if (act && !isSkill) { doAction(act); e.preventDefault(); }
  });
  $('dim').onclick = nudge;

  // ---------- comandi touch (pulsanti a schermo, con ripetizione tenendo premuto) ----------
  const TOUCH_ICONS = { left: 'arrow-left', right: 'arrow-right', rotate: 'rotate-cw', soft: 'arrow-down', hard: 'chevrons-down' };
  for (const b of $('touch').children) {
    const act = b.dataset.act; b.replaceChildren(T.icon(TOUCH_ICONS[act], 24));
    let t1 = null, t2 = null;
    const stop = () => { clearTimeout(t1); clearInterval(t2); };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); unlockAudio(); doAction(act);
      if (act === 'rotate' || act === 'hard') return; // questi due non si ripetono
      t1 = setTimeout(() => { t2 = setInterval(() => doAction(act), 85); }, 260);
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stop);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // Gesti sul campo (solo touch/penna): trascina per spostare, trascina in basso per scendere, tocca per ruotare, scatto verso il basso per la caduta rapida.
  { let g = null;
    const cellPx = () => cv.getBoundingClientRect().width / board.w;
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || S.settings.gestures === false || paused() || botOn()) return;
      e.preventDefault(); unlockAudio(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), mx: 0, my: 0, moved: false };
    });
    cv.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return;
      const c = cellPx(), dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) g.moved = true;
      for (; dx - g.mx * c > c * 0.9; g.mx++) doAction('right');
      for (; g.mx * c - dx > c * 0.9; g.mx--) doAction('left');
      for (; dy - g.my * c > c * 0.9 && dy > Math.abs(dx); g.my++) doAction('soft'); // verso il basso solo se il gesto è soprattutto verticale
    });
    const end = (e) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0, dt = performance.now() - g.t0, c = cellPx(); const was = g; g = null;
      if (e.type === 'pointercancel') return;
      if (!was.moved && dt < 350) doAction('rotate');
      else if (dy > c * 3 && dy > Math.abs(dx) * 1.5 && dt < 260) doAction('hard'); // scatto rapido in basso
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }
  const syncTouch = () => { $('touch').hidden = homeOpen || botOn(); document.body.classList.toggle('tb', !$('touch').hidden); };

  // ---------- loop ----------
  let last = performance.now(), saveT = 0, uiT = 0;
  // ---------- guadagno offline ----------
  // Col bot acceso e l'upgrade comprato, a gioco chiuso o con la scheda in background si guadagna 0,8 volte il ritmo normale.
  let rateT = 0, rateFrom = S.earned, awayN = 0, awayBuy = 0, offlinePending = true;
  function sampleRate() { // ritmo reale (punti/s): media mobile sul gioco attivo
    const inst = Math.max(0, S.earned - rateFrom) / rateT;
    S.rate = S.rate > 0 ? S.rate * 0.8 + inst * 0.2 : inst; rateT = 0; rateFrom = S.earned;
  }
  let awayCap = 0; // ore del limite offline, se il tempo lontano lo ha superato
  const awayText = () => tr('awayGain').replace('{n}', T.fmt(awayN)) + (awayCap ? ' ' + tr('awayCap').replace('{h}', awayCap) : '') + (awayBuy ? ' ' + tr('awayBought').replace('{n}', awayBuy) : '');
  function grantOffline(sec) {
    const gain = T.offlineGain(S, sec); if (!gain) return;
    awayCap = sec > T.offlineCap(S) + 60 ? Math.round(T.offlineCap(S) / 3600) : 0;
    S.points += gain; S.earned += gain; rateFrom += gain; awayN = gain; stat('away', 1);
    const buy = S.settings.buyer === 'off' ? { bought: 0 } : T.autoBuy(S); awayBuy = buy.bought; // Bot compratore: spende i punti guadagnati offline
    if (buy.bought) { S = G.sync(buy.state); applySize(); lastKey = null; refreshLive(true); }
    save();
    if (homeOpen) buildStatic(); else { $('msg').textContent = awayText(); msgTimer = 7; }
  }
  // All'apertura: chi ha un account aspetta la prima sincronizzazione (il salvataggio più recente può essere online).
  // Il tempo lontano si misura con l'ora del server (non con l'orologio del dispositivo, che si può spostare): finché non è nota si aspetta.
  function settleOffline() {
    if (!offlinePending) return;
    const sn = serverNow(); if (sn == null) { setTimeout(settleOffline, 2000); return; }
    offlinePending = false;
    grantOffline(Math.max(0, S.seenSrv ? (sn - S.seenSrv) / 1000 : (Date.now() - (S.seen || Date.now())) / 1000)); // salvataggi vecchi (senza ora del server): una volta sola con l'orologio locale
  }
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); pushTm(60000); } });
  // cronometro: tempo di gioco effettivo (fermo in pausa), salvato col resto
  const fmtTime = (s) => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  function frame(now) {
    const gap = (now - last) / 1000, dt = Math.min(0.25, gap); last = now;
    if (homeOpen) drawHome(dt);
    if (!$('mascot').hidden) drawMascot(now);
    if (paused()) { stepFx(dt); draw(); requestAnimationFrame(frame); return; } // gli effetti finiscono anche in pausa
    if (gap > 5) grantOffline(gap); // scheda in background o computer in sospensione: il tempo perso vale come offline
    S.time = (S.time || 0) + dt; rateT += dt; if (rateT >= 10) sampleRate();
    for (const id in cd) cd[id] = Math.max(0, cd[id] - dt);
    turbo = Math.max(0, turbo - dt); stepFx(dt);
    if ((buyT += dt) >= 5) { // Bot compratore in modalità "sempre": compra anche mentre si gioca
      buyT = 0;
      if (S.settings.buyer !== 'off' && T.plvl(S, 'pBuyer') && !G.tutStep(S)) {
        const r = T.autoBuy(S);
        if (r.bought) { S = G.sync(r.state); applySize(); lastKey = null; refreshLive(true); $('msg').textContent = tr('awayBought').replace('{n}', r.bought); msgTimer = 4; sfx('buy'); save(); }
      }
    }
    jackpot = Math.max(0, jackpot - dt); $('stage').classList.toggle('jackpot', jackpot > 0);
    if (!G.tutStep(S) && S.mascot >= 4 && lv('botUnlock') > 0 && (evT -= dt) <= 0) { evT = 60 + Math.random() * 60; fireEvent(); }
    if (msgTimer > 0 && (msgTimer -= dt) <= 0) $('msg').textContent = '';
    let fallEvery = 0.9; // secondi per riga; col bot cresce la velocità di caduta
    if (botOn()) {
      const bl = T.botLevel(S), f = turbo > 0 ? T.turboMult(S) : 1, t0 = performance.now();
      botAcc += dt * bl.actionsPerSec * f;
      while (botAcc >= 1 && performance.now() - t0 < 8) { botAct(); botAcc--; }
      botAcc = Math.min(botAcc, 5); // niente accumulo infinito se il computer non regge
      fallEvery = bl.fallInterval / f;
      if (T.plvl(S, 'pAuto') && (autoT -= dt) <= 0) { // Bot attiva abilità: ogni mezzo secondo controlla cosa usare
        autoT = 0.5;
        const top = board.cells.findIndex((row) => row.some(Boolean));
        let plain = 0; board.cells.forEach((row) => row.forEach((v) => { if (v && v < T.GOLD) plain++; }));
        for (const id of T.autoSkills(S, cd, top < 0 ? 0 : (board.h - top) / board.h, plain)) useSkill(id);
      }
    }
    if (!gated()) { // nei passi bloccanti del tutorial il pezzo resta fermo
      fall += dt;
      for (let n = 0; fall >= fallEvery && n < 4; n++) {
        fall -= fallEvery; const q = { ...piece, y: piece.y + 1 };
        if (T.collides(board, q)) { placeAndNext(); fall = 0; } else piece = q;
      }
    }
    draw(); checkAch(dt);
    uiT += dt; saveT += dt;
    if (uiT > 0.1) { uiT = 0; refreshLive(); }
    if (saveT > 5) { saveT = 0; save(); pushSoon(); pushLb(); pushTm(); }
    requestAnimationFrame(frame);
  }

  $('side').classList.toggle('collapsed', !shopIsOpen()); applySize(); buildAll(); refreshLive(true);
  { let hint = false; try { hint = !!localStorage.getItem(HINT_KEY); } catch (e) {} if (hint) setTimeout(settleOffline, 6000); else settleOffline(); }
  addEventListener('beforeunload', save);
  requestAnimationFrame(frame);
})();
