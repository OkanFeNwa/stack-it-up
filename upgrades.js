(function () {
  // baseCost/growth: costo = baseCost * growth^livello. Valori da regolare giocando.
  // reveal: punti totali guadagnati (S.earned) a cui l'upgrade compare nel negozio.
  const UPGRADES = [
    { id: 'botUnlock', group: 'bot', baseCost: 150, growth: 1, max: 1, reveal: 0 },
    { id: 'botSpeed', group: 'bot', baseCost: 30, growth: 1.35, max: 40, reveal: 0, needsBot: true },
    { id: 'botIntel', group: 'bot', baseCost: 40, growth: 1.5, max: 20, reveal: 80, needsBot: true },
    { id: 'lookahead', group: 'bot', baseCost: 500, growth: 1, max: 1, reveal: 400, needsBot: true },
    { id: 'blockValue', group: 'score', baseCost: 20, growth: 1.4, max: 100, reveal: 30 },
    { id: 'lineMult', group: 'score', baseCost: 100, growth: 1.6, max: 50, reveal: 150 },
    { id: 'boardW', group: 'field', baseCost: 200, growth: 1.9, max: 6, reveal: 250 },
    { id: 'boardH', group: 'field', baseCost: 200, growth: 1.8, max: 8, reveal: 400 },
    { id: 'extraPieces', group: 'field', baseCost: 800, growth: 1, max: 1, reveal: 800 },
    { id: 'skillBomb', group: 'skills', baseCost: 300, growth: 1, max: 1, reveal: 600 },
    { id: 'skillGold', group: 'skills', baseCost: 600, growth: 1, max: 1, reveal: 1200 },
    { id: 'skillTurbo', group: 'skills', baseCost: 1000, growth: 1, max: 1, reveal: 2000 },
  ];
  const GROUPS = ['bot', 'score', 'field', 'skills'];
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

  // Cosa mostra il negozio: gli upgrade già posseduti o "scoperti" dai punti totali,
  // più UN solo "???" per il prossimo che si scoprirà. Quelli del bot restano nascosti finché non c'è il bot.
  function shopView(s) {
    const earned = s.earned || 0, bot = lvl(s, 'botUnlock') > 0;
    const open = (u) => lvl(s, u.id) > 0 || (earned >= u.reveal && (!u.needsBot || bot));
    const visible = UPGRADES.filter(open).map((u) => u.id);
    const next = UPGRADES.filter((u) => !open(u) && (!u.needsBot || bot)).sort((a, b) => a.reveal - b.reveal)[0];
    return { visible, teaser: next ? next.id : null };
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

  const api = { UPGRADES, GROUPS, cost, buy, shopView, scoreForClear, botLevel, fmt, lvl };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
