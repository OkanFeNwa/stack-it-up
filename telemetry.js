(function () {
  // Dati anonimi di gioco per il bilanciamento (solo con il consenso del giocatore). Niente nome, email o account: solo numeri di gioco
  // e un codice casuale salvato sul dispositivo. Cosa si raccoglie è descritto in docs/telemetria.md.
  const LIFE = (s, k) => (s.st && s.st[k] ? s.st[k] : 0) + (s[k] || 0);
  const ID_OK = /^[A-Za-z0-9]{1,20}$/;
  // copia solo numeri interi non negativi con chiavi semplici (max 40): serve a tenere piccoli e puliti i dati inviati
  const nums = (o) => { const r = {}; let n = 0; for (const [k, v] of Object.entries(o || {})) if (ID_OK.test(k) && Number.isFinite(v) && v >= 0 && n++ < 40) r[k] = Math.floor(v); return r; };
  // Quando (in secondi di gioco totali) ogni upgrade è stato comprato per la prima volta: serve a capire in che ordine si progredisce.
  function trackFirst(s) {
    const first = { ...((s.st && s.st.first) || {}) }; let ch = false, t = Math.floor(LIFE(s, 'time'));
    for (const m of [s.lv, s.plv, s.elv]) for (const [id, l] of Object.entries(m || {})) if (l > 0 && first[id] == null) { first[id] = t; ch = true; }
    return ch ? first : null;
  }
  function snapshot(s, env) {
    const st = s.st || {}, e = env || {};
    return {
      v: String(e.version || '').slice(0, 12), t: Math.floor(LIFE(s, 'time')), earned: Math.floor(LIFE(s, 'earned')), reb: s.prestiges || 0, ppt: s.ppTotal || 0,
      lines: Math.floor(LIFE(s, 'lines')), pieces: s.pieces || 0, ach: Object.keys(s.ach || {}).length,
      run: { e: Math.floor(s.earned || 0), t: Math.floor(s.time || 0) },
      lv: nums(s.lv), plv: nums(s.plv), elv: nums(s.elv), first: nums(st.first),
      st: nums({ best: st.best, bombs: st.bombs, skills: st.skills, away: st.away, events: st.events }),
      set: { bot: !(s.settings && s.settings.bot === false), buyer: String((s.settings && s.settings.buyer) || 'offline').slice(0, 8), gest: !(s.settings && s.settings.gestures === false), lang: String(s.lang || '').slice(0, 2) },
      plat: e.mobile ? 'mobile' : 'desktop', upd: e.now || 0,
    };
  }
  const api = { trackFirst, tmSnapshot: snapshot };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
