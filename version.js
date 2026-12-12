(function () {
  // Versione del gioco, mostrata in Impostazioni → Info. Si cambia solo con `node tools/release.js` (tiene allineati
  // questo file, version.json e i parametri ?v= degli script in index.html). version.json è quello che i giochi aperti
  // controllano per capire se è uscito un aggiornamento.
  const VERSION = '1.1.0';
  // true se `remote` è una versione più recente di `local` (confronto numerico: 1.10.0 > 1.9.0).
  function newerVersion(remote, local) {
    const a = String(remote).split('.').map(Number), b = String(local).split('.').map(Number);
    if (a.some(Number.isNaN) || b.some(Number.isNaN)) return false;
    for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d > 0; }
    return false;
  }
  const api = { VERSION, newerVersion };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
