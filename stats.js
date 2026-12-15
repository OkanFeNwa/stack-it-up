(function () {
  // Analisi dei dati anonimi di gioco (telemetry): pura, usata da stats.html e dai test. rows = documenti di Firestore, U = upgrades.js.
  const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const pct = (n, d) => (d ? Math.round(1000 * n / d) / 10 : 0);
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  function analyze(rows, U) {
    const n = rows.length, count = (f) => rows.filter(f).length;
    const by = (key) => { const o = {}; for (const r of rows) { const k = key(r); o[k] = (o[k] || 0) + 1; } return o; };
    const seasoned = rows.filter((r) => (r.t || 0) >= 1800); // chi ha giocato almeno mezz'ora: su di loro si valuta l'uso degli upgrade
    const kinds = [['shop', U.UPGRADES, 'lv'], ['prestige', U.PRESTIGE, 'plv'], ['endless', U.ENDLESS, 'elv']];
    const upgrades = [];
    for (const [kind, list, key] of kinds) for (const u of list) {
      const everArr = rows.filter((r) => r.first && r.first[u.id] != null), everS = seasoned.filter((r) => r.first && r.first[u.id] != null);
      const cur = rows.map((r) => (r[key] && r[key][u.id]) || 0).filter((l) => l > 0);
      const o = { id: u.id, kind, max: Number.isFinite(u.max) ? u.max : null, owners: everArr.length, ownersPct: pct(everArr.length, n), ownersSeasonedPct: pct(everS.length, seasoned.length),
        avgLevel: Math.round(avg(cur) * 10) / 10, avgPctOfMax: u.max > 1 && Number.isFinite(u.max) && cur.length ? Math.round(100 * avg(cur) / u.max) : null, medFirstMin: med(everArr.map((r) => r.first[u.id])) == null ? null : Math.round(med(everArr.map((r) => r.first[u.id])) / 60) };
      const flags = [];
      if (seasoned.length >= 10 && o.ownersSeasonedPct < 25) flags.push('low');
      if (o.avgPctOfMax != null && cur.length >= 10 && o.avgPctOfMax >= 70) flags.push('maxed');
      o.flags = flags; upgrades.push(o);
    }
    return {
      players: n, seasoned: seasoned.length, versions: by((r) => r.v || '?'), platforms: by((r) => r.plat || '?'),
      medianMinutes: n ? Math.round(med(rows.map((r) => r.t || 0)) / 60) : 0,
      rebirths: { none: count((r) => !r.reb), one: count((r) => r.reb === 1), few: count((r) => r.reb >= 2 && r.reb < 5), many: count((r) => r.reb >= 5 && r.reb < 10), lots: count((r) => r.reb >= 10) },
      optedOutBot: count((r) => r.set && r.set.bot === false), buyerModes: by((r) => (r.set && r.set.buyer) || '?'), gestOff: count((r) => r.set && r.set.gest === false),
      upgrades,
    };
  }
  const api = { analyze };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
