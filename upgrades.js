(function () {
  // baseCost/growth: costo = baseCost * growth^livello. Valori da regolare giocando.
  const UPGRADES = [
    { id: 'botUnlock', baseCost: 150, growth: 1, max: 1 },
    { id: 'botSpeed', baseCost: 30, growth: 1.35, max: 40, needsBot: true },
    { id: 'botIntel', baseCost: 40, growth: 1.5, max: 20, needsBot: true },
    { id: 'lookahead', baseCost: 500, growth: 1, max: 1, needsBot: true },
    { id: 'boardW', baseCost: 150, growth: 2, max: 10 },
    { id: 'boardH', baseCost: 150, growth: 2, max: 10 },
    { id: 'blockValue', baseCost: 20, growth: 1.4, max: 100 },
    { id: 'lineMult', baseCost: 100, growth: 1.6, max: 50 },
    { id: 'extraPieces', baseCost: 800, growth: 1, max: 1 },
    { id: 'skillBomb', baseCost: 300, growth: 1, max: 1 },
    { id: 'skillGold', baseCost: 600, growth: 1, max: 1 },
    { id: 'skillTurbo', baseCost: 1000, growth: 1, max: 1 },
  ];
  const find = (id) => UPGRADES.find((u) => u.id === id);
  const lvl = (s, id) => (s.lv && s.lv[id]) || 0;

  const cost = (id, level) => { const u = find(id); return Math.round(u.baseCost * Math.pow(u.growth, level)); };

  function buy(s, id) {
    const u = find(id), l = lvl(s, id);
    if (!u || l >= u.max) return null;
    const c = cost(id, l);
    if (!(s.points >= c)) return null;
    return { ...s, points: s.points - c, lv: { ...s.lv, [id]: l + 1 } };
  }

  // 1 linea = 10; 4 linee = 160 (cresce col quadrato).
  const scoreForClear = (s, lines) =>
    Math.round(lines * lines * 10 * (1 + 0.5 * lvl(s, 'blockValue')) * (1 + 0.25 * lvl(s, 'lineMult')));

  const botLevel = (s) => ({
    noise: 0.3 * Math.pow(0.85, lvl(s, 'botIntel')),
    lookahead: lvl(s, 'lookahead') ? 1 : 0,
    piecesPerSec: 0.5 * Math.pow(1.15, lvl(s, 'botSpeed')),
  });

  const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function fmt(n) {
    if (!Number.isFinite(n)) return '∞';
    if (n < 10000) return String(Math.floor(n));
    const i = Math.floor(Math.log10(n) / 3);
    if (i >= SUF.length) return n.toExponential(2);
    return (Math.floor((n / Math.pow(1000, i)) * 10) / 10) + SUF[i];
  }

  const api = { UPGRADES, cost, buy, scoreForClear, botLevel, fmt, lvl };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
