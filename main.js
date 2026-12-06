(function () {
  const T = window.TI;
  const $ = (id) => document.getElementById(id);
  const KEY = 'incremental-blocks-save';
  const COLORS = ['#000', '#4dd0e1', '#ffd23f', '#b06cff', '#5bd96b', '#ff5c5c', '#4d7cff', '#ff9f43', '#e91e8c', '#8bc34a', '#00bfa5', '#f48fb1'];
  const SKILLS = { skillBomb: { key: 'b', cd: 30 }, skillGold: { key: 'g', cd: 60 }, skillTurbo: { key: 't', cd: 45 } };

  let S = T.newState();
  try { const r = T.deserialize(localStorage.getItem(KEY) || ''); if (r.ok) S = Object.assign(T.newState(), r.state); } catch (e) {}
  if (!S.lang) S.lang = T.detectLang(navigator.language);

  const lv = (id) => T.lvl(S, id);
  const dims = () => ({ w: 6 + lv('boardW'), h: 12 + lv('boardH') });
  let board, piece, queue = [], fall = 0, msgTimer = 0;
  let botAcc = 0, cd = { skillBomb: 0, skillGold: 0, skillTurbo: 0 }, turbo = 0, gold = 0;

  const rnd = () => { const pool = lv('extraPieces') ? T.TYPES : T.STANDARD; return pool[Math.floor(Math.random() * pool.length)]; };
  const say = (k) => { $('msg').textContent = T.t(S.lang, k); msgTimer = 3; };
  const save = () => { try { localStorage.setItem(KEY, T.serialize(S)); } catch (e) {} };
  const botOn = () => lv('botUnlock') > 0;

  // ---------- suoni (sintetizzati con WebAudio, nessun file) ----------
  let ac = null; const lastSnd = {};
  function tone(f, dur, type, vol, slide, delay) {
    const t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur);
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
    if (S.muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const now = performance.now(), [fn, gap] = SFX[name];
      if (now - (lastSnd[name] || 0) < gap) return; // il bot veloce non deve diventare rumore
      lastSnd[name] = now; fn(arg);
    } catch (e) {}
  }
  const unlockAudio = () => { if (ac && ac.state === 'suspended') ac.resume(); };
  addEventListener('pointerdown', unlockAudio); addEventListener('keydown', unlockAudio);

  // ---------- effetti visivi (unità = celle) ----------
  const fx = { flashes: [], parts: [], floats: [] };
  function burst(rows, pts) {
    for (const y of rows) {
      fx.flashes.push({ y, t: 0.35 });
      for (let i = 0; i < 6 && fx.parts.length < 150; i++)
        fx.parts.push({ x: Math.random() * board.w, y: y + 0.5, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 4 - 1, t: 0.6, c: Math.random() < 0.5 ? '#ffd23f' : '#fff' });
    }
    if (rows.length && fx.floats.length < 12) fx.floats.push({ x: board.w / 2, y: rows[0], t: 0.9, s: '+' + T.fmt(pts) });
  }
  function shake() { cv.classList.remove('shake'); void cv.offsetWidth; cv.classList.add('shake'); }
  function bump() { const p = $('points'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }

  function spawn() {
    while (queue.length < 2) queue.push(rnd());
    const type = queue.shift();
    const wid = Math.max(...T.PIECES[type][0].map((c) => c[0])) + 1;
    piece = { type, rot: 0, x: Math.floor((board.w - wid) / 2), y: 0 };
    if (T.collides(board, piece)) overflow();
  }
  function overflow() {
    board = T.newBoard(board.w, board.h);
    S.points = Math.max(0, S.points - 2 * T.scoreForClear(S, 1));
    say('overflow'); sfx('over'); shake();
    piece = { type: queue.shift() || rnd(), rot: 0, x: Math.floor(board.w / 2) - 1, y: 0 };
  }
  function reward(lines, rows) {
    if (!lines) return;
    let pts = T.scoreForClear(S, lines);
    if (gold > 0) pts *= 3;
    S.points += pts;
    burst(rows, pts); sfx('clear', lines); bump();
  }
  function placeAndNext() {
    piece.y = T.dropY(board, piece);
    const r = T.lock(board, piece);
    board = r.board; sfx('lock'); reward(r.cleared, r.rows);
    if (gold > 0) gold--;
    spawn();
  }
  function botStep() {
    const lvl = T.botLevel(S);
    while (queue.length < 2) queue.push(rnd());
    const m = T.chooseMove(board, piece.type, lvl, Math.random, queue[0]);
    piece.rot = m.rot; piece.x = m.x;
    if (T.collides(board, piece)) return overflow();
    placeAndNext();
  }

  function applySize() {
    const { w, h } = dims();
    board = T.resize(board || T.newBoard(w, h), w, h);
    if (!piece || T.collides(board, piece)) spawn();
  }

  function useSkill(id) {
    if (!lv(id) || cd[id] > 0) return;
    cd[id] = SKILLS[id].cd; sfx('skill');
    if (id === 'skillBomb') {
      let top = board.cells.findIndex((r) => r.some(Boolean));
      if (top < 0) return;
      const rows = [];
      for (let y = top; y < Math.min(board.h, top + 3); y++) { board.cells[y] = Array(board.w).fill(0); rows.push(y); }
      shake(); reward(Math.min(2, rows.length), rows);
    }
    if (id === 'skillGold') gold = 10;
    if (id === 'skillTurbo') turbo = 8;
  }

  // ---------- rendering ----------
  const cv = $('cv'), ctx = cv.getContext('2d');
  function draw() {
    const cell = Math.max(10, Math.floor(Math.min(360 / board.w, 520 / board.h)));
    if (cv.width !== board.w * cell || cv.height !== board.h * cell) { cv.width = board.w * cell; cv.height = board.h * cell; }
    ctx.clearRect(0, 0, cv.width, cv.height);
    const block = (x, y, id, a) => {
      ctx.globalAlpha = a; ctx.fillStyle = COLORS[id]; ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2); ctx.globalAlpha = 1;
    };
    for (let y = 0; y < board.h; y++) for (let x = 0; x < board.w; x++) if (board.cells[y][x]) block(x, y, board.cells[y][x], 1);
    if (!botOn()) {
      const id = T.TYPES.indexOf(piece.type) + 1, gy = T.dropY(board, piece);
      for (const [dx, dy] of T.cellsOf(piece)) { block(piece.x + dx, gy + dy, id, 0.22); }
      for (const [dx, dy] of T.cellsOf(piece)) block(piece.x + dx, piece.y + dy, id, 1);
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
    nctx.fillStyle = COLORS[T.TYPES.indexOf(type) + 1];
    for (const [x, y] of cs) nctx.fillRect(Math.round((nx.width - w * c) / 2) + x * c + 1, Math.round((nx.height - h * c) / 2) + y * c + 1, c - 2, c - 2);
  }

  // ---------- UI ----------
  const tr = (k) => T.t(S.lang, k);
  function buildShop() {
    const box = $('ups'); box.innerHTML = '';
    for (const u of T.UPGRADES) {
      if (u.needsBot && !botOn()) continue;
      const l = lv(u.id), maxed = l >= u.max, c = T.cost(u.id, l);
      const row = document.createElement('div'); row.className = 'up';
      const name = document.createElement('div');
      const sm = document.createElement('small'); sm.textContent = u.max > 1 ? tr('level') + ' ' + l : '';
      name.append(tr('up_' + u.id), sm);
      const b = document.createElement('button');
      b.textContent = maxed ? tr('max') : T.fmt(c);
      b.disabled = maxed || S.points < c;
      b.dataset.cost = c; b.dataset.max = maxed ? 1 : 0;
      b.onclick = () => {
        const n = T.buy(S, u.id); if (!n) return;
        S = n; sfx('buy'); applySize(); save(); buildAll();
      };
      row.append(name, b); box.append(row);
    }
  }
  function buildSkills() {
    const box = $('skills'); box.innerHTML = '';
    for (const id of Object.keys(SKILLS)) {
      if (!lv(id)) continue;
      const b = document.createElement('button'); b.id = 'sk_' + id;
      b.onclick = () => useSkill(id); box.append(b);
    }
  }
  function buildStatic() {
    document.title = tr('title'); document.documentElement.lang = S.lang;
    $('title').textContent = tr('title'); $('langLabel').textContent = tr('language');
    $('export').textContent = tr('export'); $('import').textContent = tr('import');
    $('shopTitle').textContent = tr('shop'); $('controls').textContent = tr('controls');
    $('nextLabel').textContent = tr('next'); $('mute').title = tr('sound'); $('mute').textContent = S.muted ? '🔇' : '🔊';
    $('mode').textContent = botOn() ? tr('botOn') : tr('manual');
  }
  function buildAll() { buildStatic(); buildShop(); buildSkills(); }

  function refreshLive() {
    $('points').textContent = tr('points') + ': ' + T.fmt(S.points);
    for (const b of $('ups').querySelectorAll('button')) b.disabled = b.dataset.max === '1' || S.points < +b.dataset.cost;
    for (const id of Object.keys(SKILLS)) {
      const b = $('sk_' + id); if (!b) continue;
      b.disabled = cd[id] > 0;
      b.textContent = tr('up_' + id).replace(/^[^:]*:\s*/, '') + ' [' + SKILLS[id].key.toUpperCase() + ']' + (cd[id] > 0 ? ' ' + Math.ceil(cd[id]) + 's' : '');
    }
  }

  const sel = $('lang');
  for (const l of Object.keys(T.STRINGS)) { const o = document.createElement('option'); o.value = l; o.textContent = l.toUpperCase(); sel.append(o); }
  sel.value = S.lang;
  sel.onchange = () => { S.lang = sel.value; save(); buildAll(); };

  $('mute').onclick = () => { S.muted = !S.muted; save(); buildStatic(); };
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
      S = Object.assign(T.newState(), r.state); if (!T.STRINGS[S.lang]) S.lang = T.detectLang(navigator.language);
      board = null; piece = null; queue = []; applySize(); sel.value = S.lang; save(); buildAll(); say('importOk');
    };
    rd.readAsText(f);
  };

  // ---------- input (fase manuale) ----------
  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    for (const [id, s] of Object.entries(SKILLS)) if (k === s.key) useSkill(id);
    if (botOn()) return;
    const mv = (dx) => { const q = { ...piece, x: piece.x + dx }; if (!T.collides(board, q)) { piece = q; sfx('move'); } };
    if (k === 'arrowleft') mv(-1);
    else if (k === 'arrowright') mv(1);
    else if (k === 'arrowup' || k === 'x') { piece = T.rotate(board, piece, 1); sfx('rotate'); }
    else if (k === 'arrowdown') { const q = { ...piece, y: piece.y + 1 }; if (!T.collides(board, q)) piece = q; }
    else if (k === ' ') placeAndNext();
    else return;
    e.preventDefault();
  });

  // ---------- loop ----------
  let last = performance.now(), saveT = 0, uiT = 0;
  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    for (const id in cd) cd[id] = Math.max(0, cd[id] - dt);
    turbo = Math.max(0, turbo - dt); stepFx(dt);
    if (msgTimer > 0 && (msgTimer -= dt) <= 0) $('msg').textContent = '';
    if (botOn()) {
      botAcc += dt * T.botLevel(S).piecesPerSec * (turbo > 0 ? 3 : 1);
      const t0 = performance.now();
      while (botAcc >= 1 && performance.now() - t0 < 8) { botStep(); botAcc--; }
      botAcc = Math.min(botAcc, 5); // niente accumulo infinito se il computer non regge
    } else {
      fall += dt;
      if (fall >= 0.9) {
        fall = 0; const q = { ...piece, y: piece.y + 1 };
        if (T.collides(board, q)) placeAndNext(); else piece = q;
      }
    }
    draw();
    uiT += dt; saveT += dt;
    if (uiT > 0.1) { uiT = 0; refreshLive(); }
    if (saveT > 5) { saveT = 0; save(); }
    requestAnimationFrame(frame);
  }

  applySize(); buildAll(); refreshLive();
  addEventListener('beforeunload', save);
  requestAnimationFrame(frame);
})();
