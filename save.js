(function () {
  // Tasti di default: due slot per azione (minuscolo, come e.key.toLowerCase()); null = libero.
  const DEFAULT_KEYS = {
    left: ['arrowleft', 'a'], right: ['arrowright', 'd'], rotate: ['arrowup', 'w'], soft: ['arrowdown', 's'], hard: [' ', 'enter'],
    skillBomb: ['b', null], skillGold: ['g', null], skillTurbo: ['t', null], skillLaser: ['l', null], skillRain: ['r', null],
  };
  const copyKeys = () => JSON.parse(JSON.stringify(DEFAULT_KEYS));
  const newState = () => ({
    points: 0, earned: 0, lines: 0, time: 0, pieces: 0, seen: 0, seenSrv: 0, rate: 0, // seen = ultimo salvataggio (ms), rate = punti/secondo medi: servono al guadagno offline
    lv: {}, lang: null, muted: false,
    tut: 0, mascot: 0, flags: {},
    ach: {}, st: {}, elv: {}, ch: null, // ch = sfida del giorno e della settimana (challenges.js) // elv = livelli dei potenziamenti infiniti del prestigio
     // obiettivi sbloccati (id → data) e statistiche a vita
    pp: 0, ppTotal: 0, prestiges: 0, plv: {}, // prestigio: punti da spendere, totali ottenuti, rinascite, upgrade permanenti
    settings: { volume: 1, music: 0.5, sfx: 1, effects: true, ghost: true, gestures: true, buyer: 'on', // buyer: bot compratore 'on' (sempre, online e offline) | 'off'
       keys: copyKeys() },
  });
  // Riempie i campi mancanti (salvataggi vecchi o importati) con i valori di default.
  const hydrate = (s) => {
    const d = newState();
    // migrazione: vecchio default di "ruota" (Su + X) → nuovo default (Su + W), solo se non personalizzato
    const k = s.settings && s.settings.keys && s.settings.keys.rotate;
    if (k && k[0] === 'arrowup' && k[1] === 'x') s = { ...s, settings: { ...s.settings, keys: { ...s.settings.keys, rotate: ['arrowup', 'w'] } } };
    return { ...d, ...s, lv: { ...s.lv }, plv: { ...s.plv }, ach: { ...s.ach }, st: { ...s.st }, elv: { ...s.elv }, flags: { ...d.flags, ...s.flags }, settings: { ...d.settings, ...s.settings } };
  };
  const serialize = (s) => JSON.stringify({ version: 1, state: s });

  function deserialize(text) {
    let o;
    try { o = JSON.parse(text); } catch { return { ok: false, error: 'json' }; }
    if (!o || o.version !== 1 || !o.state) return { ok: false, error: 'version' };
    const s = o.state;
    if (typeof s.points !== 'number' || !Number.isFinite(s.points) || typeof s.lv !== 'object' || !s.lv)
      return { ok: false, error: 'shape' };
    for (const v of Object.values(s.lv)) if (!Number.isInteger(v) || v < 0) return { ok: false, error: 'shape' };
    if (s.plv) for (const v of Object.values(s.plv)) if (!Number.isInteger(v) || v < 0) return { ok: false, error: 'shape' };
    return { ok: true, state: s };
  }

  const api = { DEFAULT_KEYS, newState, hydrate, serialize, deserialize };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
