(function () {
  // Sfide: UNA sfida al giorno e UNA alla settimana (data del dispositivo). Danno pochi punti, in proporzione al ritmo del giocatore.
  // Ogni sfida si può cambiare una volta sola per periodo (reroll). Stato in s.ch = { d, w, day, week }, ogni sfida = { k, goal, base, rr, got }.
  const SKILL_IDS = ['skillBomb', 'skillGold', 'skillTurbo', 'skillLaser', 'skillRain'];
  const FIXED = { // obiettivi fissi per tipo: [giorno, settimana]
    lines: [[10, 15, 20, 30], [60, 100, 150]], bombs: [[2, 3, 4], [8, 12, 16]], skills: [[3, 5, 8], [15, 25, 40]],
    events: [[1, 2], [5, 8, 10]], time: [[600, 900, 1200], [3600, 5400, 7200]],
  };
  const SECS = [180, 900], FLOOR = [100, 600]; // premio = tanti secondi di guadagno al ritmo attuale (almeno FLOOR)
  const nice = (x) => { if (x < 100) return Math.max(1, Math.round(x)); const p = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function keys(now) { // giorno e settimana (lunedì) locali
    const d = new Date(now), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    return { d: dayKey(d), w: dayKey(m) };
  }
  const st = (s, k) => (s.st && s.st[k]) || 0;
  const value = (s, k) => k === 'lines' || k === 'earned' || k === 'time' ? st(s, k) + (s[k] || 0) : st(s, k); // contatori a vita: non calano con la rinascita
  function kinds(s) { // tipi disponibili al giocatore
    const l = (id) => (s.lv && s.lv[id]) || 0, out = ['lines', 'earned', 'time'];
    if (l('skillBomb')) out.push('bombs');
    if (SKILL_IDS.some(l)) out.push('skills');
    if (l('botUnlock') && (s.mascot || 0) >= 4) out.push('events');
    return out;
  }
  function make(s, per, rng, not) { // per: 0 = giorno, 1 = settimana
    const ks = kinds(s).filter((k) => k !== not), k = (ks.length ? ks : kinds(s))[Math.floor(rng() * (ks.length ? ks.length : kinds(s).length))];
    let goal;
    if (k === 'earned') goal = nice(Math.max(per ? 5000 : 500, (s.rate || 0) * (per ? 3600 : 600)));
    else { const list = FIXED[k][per]; goal = list[Math.floor(rng() * list.length)]; }
    return { k, goal, base: value(s, k), rr: false, got: false };
  }
  // Porta le sfide al periodo corrente. Restituisce il nuovo s.ch, o null se non cambia nulla.
  function ensure(s, now, rng = Math.random) {
    const key = keys(now), old = s.ch || {};
    if (old.d === key.d && old.w === key.w && old.day && old.week) return null;
    return {
      d: key.d, w: key.w,
      day: old.d === key.d && old.day ? old.day : make(s, 0, rng),
      week: old.w === key.w && old.week ? old.week : make(s, 1, rng),
    };
  }
  const get = (s, which) => s.ch && s.ch[which];
  const progress = (s, c) => Math.max(0, Math.min(c.goal, value(s, c.k) - c.base));
  const done = (s, c) => progress(s, c) >= c.goal;
  const reward = (s, which) => { const i = which === 'week' ? 1 : 0; return nice(Math.max(FLOOR[i], (s.rate || 0) * SECS[i])); };
  function claim(s, which) {
    const c = get(s, which); if (!c || c.got || !done(s, c)) return null;
    const p = reward(s, which);
    return { state: { ...s, points: s.points + p, ch: { ...s.ch, [which]: { ...c, got: true } } }, points: p };
  }
  function reroll(s, which, rng = Math.random) {
    const c = get(s, which); if (!c || c.rr || c.got || done(s, c)) return null;
    const n = make(s, which === 'week' ? 1 : 0, rng, c.k); n.rr = true;
    return { ...s, ch: { ...s.ch, [which]: n } };
  }
  const api = { challengeKeys: keys, chKinds: kinds, chEnsure: ensure, chGet: get, chProgress: progress, chDone: done, chReward: reward, chClaim: claim, chReroll: reroll };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
