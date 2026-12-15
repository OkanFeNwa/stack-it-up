(function () {
  // Versione del gioco, mostrata in Impostazioni → Info. Si cambia solo con `node tools/release.js` (tiene allineati
  // questo file, version.json e i parametri ?v= degli script in index.html). version.json è quello che i giochi aperti
  // controllano per capire se è uscito un aggiornamento.
  const VERSION = '1.22.0';
  // true se `remote` è una versione più recente di `local` (confronto numerico: 1.10.0 > 1.9.0).
  function newerVersion(remote, local) {
    const a = String(remote).split('.').map(Number), b = String(local).split('.').map(Number);
    if (a.some(Number.isNaN) || b.some(Number.isNaN)) return false;
    for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d > 0; }
    return false;
  }
  // Prossima versione, nello schema GIOCO.PATCH.BILANCIAMENTO: ogni aumento azzera le cifre a destra.
  //   game: 1.2.3 → 2.0.0 · patch: 1.2.3 → 1.3.0 · balance: 1.2.3 → 1.2.4
  function bump(version, kind) {
    const [g, p, b] = String(version).split('.').map(Number);
    const next = { game: [g + 1, 0, 0], patch: [g, p + 1, 0], balance: [g, p, b + 1] }[kind];
    return next ? next.join('.') : null;
  }
  const api = { VERSION, newerVersion, bump };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
