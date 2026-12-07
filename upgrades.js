(function () {
  // baseCost/growth: costo = baseCost * growth^livello. Valori da regolare giocando.
  // Gli upgrade compaiono UNO alla volta, in quest'ordine: ognuno si sblocca quando il precedente
  // raggiunge `at` livelli (soglia mostrata con una progress bar).
  const UPGRADES = [
    { id: 'botUnlock', group: 'bot', baseCost: 150, growth: 1, max: 1 },
    { id: 'botSpeed', group: 'bot', baseCost: 30, growth: 1.35, max: 40, at: 1 },
    { id: 'blockValue', group: 'score', baseCost: 20, growth: 1.4, max: 100, at: 3 },
    { id: 'botIntel', group: 'bot', baseCost: 40, growth: 1.5, max: 20, at: 3 },
    { id: 'lineMult', group: 'score', baseCost: 100, growth: 1.6, max: 50, at: 3 },
    { id: 'lookahead', group: 'bot', baseCost: 500, growth: 1, max: 1, at: 3 },
    { id: 'boardW', group: 'field', baseCost: 200, growth: 1.9, max: 6, at: 1 },
    { id: 'skillBomb', group: 'skills', baseCost: 300, growth: 1, max: 1, at: 2 },
    { id: 'boardH', group: 'field', baseCost: 200, growth: 1.8, max: 8, at: 1 },
    { id: 'skillGold', group: 'skills', baseCost: 600, growth: 1, max: 1, at: 2 },
    { id: 'extraPieces', group: 'field', baseCost: 800, growth: 1, max: 1, at: 2 },
    { id: 'skillTurbo', group: 'skills', baseCost: 1000, growth: 1, max: 1, at: 1 },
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

  // Cosa mostra il negozio: gli upgrade già sbloccati più UN solo "???" per il prossimo, con la
  // soglia da raggiungere sul precedente: teaser = { id, from, have, need }.
  function shopView(s) {
    if (!lvl(s, 'botUnlock')) return { visible: ['botUnlock'], teaser: null }; // prima del bot, nient'altro
    const visible = [];
    let teaser = null;
    for (let i = 0; i < UPGRADES.length; i++) {
      const u = UPGRADES[i], prev = UPGRADES[i - 1];
      const have = prev ? lvl(s, prev.id) : 0;
      if (!prev || lvl(s, u.id) > 0 || (!teaser && have >= u.at)) visible.push(u.id);
      else if (!teaser) teaser = { id: u.id, from: prev.id, have, need: u.at };
    }
    return { visible, teaser };
  }

  // 1 linea = 10; 4 linee = 160 (cresce col quadrato).
  const scoreForClear = (s, lines) =>
    Math.round(lines * lines * 10 * (1 + 0.5 * lvl(s, 'blockValue')) * (1 + 0.25 * lvl(s, 'lineMult')));

  // Il bot compie UNA azione alla volta (ruota, sposta di 1, scende di 1); i pezzi cadono da soli.
  const botLevel = (s) => ({
    noise: 0.55 * Math.pow(0.88, lvl(s, 'botIntel')),                         // all'inizio sbaglia spesso
    lookahead: lvl(s, 'lookahead') ? 1 : 0,
    actionsPerSec: 1.5 * Math.pow(1.15, lvl(s, 'botSpeed')),                  // azioni al secondo
    fallInterval: Math.max(0.06, 0.9 * Math.pow(0.93, lvl(s, 'botSpeed'))),   // secondi per riga: la caduta accelera col bot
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
