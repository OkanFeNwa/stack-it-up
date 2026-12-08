(function () {
  // costo = baseCost * growth^livello * (1 + ramp*livello): `ramp` fa crescere il prezzo sempre di più.
  // requires: serve già aver comprato quell'abilità.
  const UPGRADES = [
    { id: 'botUnlock', group: 'bot', baseCost: 150, growth: 1, max: 1 },
    { id: 'botSpeed', group: 'bot', baseCost: 50, growth: 1.28, ramp: 0.03, max: 50 },
    { id: 'botIntel', group: 'bot', baseCost: 80, growth: 1.3, ramp: 0.04, max: 50 },
    { id: 'lookahead', group: 'bot', baseCost: 2000, growth: 1, max: 1 },
    { id: 'blockValue', group: 'score', baseCost: 20, growth: 1.4, max: 100 },
    { id: 'lineMult', group: 'score', baseCost: 100, growth: 1.6, max: 50 },
    { id: 'boardW', group: 'field', baseCost: 3000, growth: 2.2, max: 10 },
    { id: 'boardH', group: 'field', baseCost: 6000, growth: 2.3, max: 10 },
    { id: 'extraPieces', group: 'field', baseCost: 8000, growth: 1.9, max: 10 },
    { id: 'skillBomb', group: 'skills', baseCost: 1500, growth: 1, max: 1 },
    { id: 'bombCd', group: 'skills', baseCost: 2500, growth: 2.2, max: 5, requires: 'skillBomb' },
    { id: 'bombArea', group: 'skills', baseCost: 3500, growth: 2.4, max: 5, requires: 'skillBomb' },
    { id: 'skillGold', group: 'skills', baseCost: 4000, growth: 1, max: 1 },
    { id: 'goldCount', group: 'skills', baseCost: 6000, growth: 2.2, max: 5, requires: 'skillGold' },
    { id: 'goldValue', group: 'skills', baseCost: 9000, growth: 2.4, max: 5, requires: 'skillGold' },
    { id: 'skillTurbo', group: 'skills', baseCost: 15000, growth: 2.6, max: 5 },
  ];
  // Gli upgrade compaiono a "tappe", in quest'ordine: la tappa si apre quando l'upgrade `gate`
  // della tappa precedente raggiunge il livello indicato (soglia mostrata con una progress bar).
  const STAGES = [
    { ids: ['botUnlock'] },
    { ids: ['botSpeed'], gate: ['botUnlock', 1] },
    { ids: ['botIntel'], gate: ['botSpeed', 3] },
    { ids: ['lookahead'], gate: ['botIntel', 3] },
    { ids: ['blockValue', 'boardW'], gate: ['lookahead', 1] },
    { ids: ['lineMult', 'skillBomb'], gate: ['blockValue', 3] },
    { ids: ['boardH', 'bombCd'], gate: ['lineMult', 3] },
    { ids: ['skillGold', 'bombArea'], gate: ['boardH', 2] },
    { ids: ['extraPieces', 'goldCount'], gate: ['skillGold', 1] },
    { ids: ['goldValue'], gate: ['goldCount', 1] },
    { ids: ['skillTurbo'], gate: ['goldValue', 1] },
  ];
  const GROUPS = ['bot', 'score', 'field', 'skills'];
  const find = (id) => UPGRADES.find((u) => u.id === id);
  const lvl = (s, id) => (s.lv && s.lv[id]) || 0;

  const cost = (id, level) => { const u = find(id); return Math.round(u.baseCost * Math.pow(u.growth, level) * (1 + (u.ramp || 0) * level)); };

  function buy(s, id) {
    const u = find(id), l = lvl(s, id);
    if (!u || l >= u.max) return null;
    if (u.requires && !lvl(s, u.requires)) return null;
    const c = cost(id, l);
    if (!(s.points >= c)) return null;
    return { ...s, points: s.points - c, lv: { ...s.lv, [id]: l + 1 } };
  }

  // Cosa mostra il negozio: gli upgrade posseduti o delle tappe aperte, più i "???" della prossima tappa
  // con la soglia da raggiungere: teaser = { ids, from, have, need }.
  function shopView(s) {
    if (!lvl(s, 'botUnlock')) return { visible: ['botUnlock'], teaser: null }; // prima del bot, nient'altro
    const visible = []; let teaser = null, closed = false;
    for (const st of STAGES) {
      const open = !closed && (!st.gate || lvl(s, st.gate[0]) >= st.gate[1]);
      for (const id of st.ids) if (lvl(s, id) > 0 || open) visible.push(id);
      if (!open && !closed) {
        closed = true;
        const locked = st.ids.filter((id) => !lvl(s, id));
        if (locked.length) teaser = { ids: locked, from: st.gate[0], have: lvl(s, st.gate[0]), need: st.gate[1] };
      }
    }
    return { visible, teaser };
  }

  // 1 linea = 10; 4 linee = 160 (cresce col quadrato).
  const scoreMult = (s) => (1 + 0.5 * lvl(s, 'blockValue')) * (1 + 0.25 * lvl(s, 'lineMult'));
  const scoreForClear = (s, lines) => Math.round(lines * lines * 10 * scoreMult(s));
  const scoreForBlocks = (s, n) => Math.max(n ? 1 : 0, Math.round(n * 0.5 * scoreMult(s))); // la bomba paga poco

  // Il bot compie UNA azione alla volta (ruota, sposta di 1, scende di 1); i pezzi cadono da soli.
  const botLevel = (s) => ({
    noise: 0.55 * Math.pow(0.92, lvl(s, 'botIntel')),                         // all'inizio sbaglia spesso
    lookahead: lvl(s, 'lookahead') ? 1 : 0,
    actionsPerSec: 1.5 * Math.pow(1.1, lvl(s, 'botSpeed')),                   // azioni al secondo
    fallInterval: Math.max(0.05, 0.9 * Math.pow(0.94, lvl(s, 'botSpeed'))),   // secondi per riga: la caduta accelera col bot
  });

  // Abilità
  const bombCooldown = (s) => Math.round(60 * Math.pow(0.85, lvl(s, 'bombCd')));
  const bombRadius = (s) => 1.5 + 0.5 * lvl(s, 'bombArea');        // 1.5 = 3x3; cresce di mezzo blocco a livello
  const goldBlocks = (s) => 3 + 2 * lvl(s, 'goldCount');            // blocchi trasformati in oro
  const diamondChance = (s) => 0.12 * lvl(s, 'goldValue');          // quota di quelli che diventano diamante
  const turboMult = (s) => 2 + 0.75 * Math.max(0, lvl(s, 'skillTurbo') - 1); // 2x ... 5x
  const skillCooldown = (s, id) => (id === 'skillBomb' ? bombCooldown(s) : 90);

  const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function fmt(n) {
    if (!Number.isFinite(n)) return '∞';
    if (n < 10000) return String(Math.floor(n));
    const i = Math.floor(Math.log10(n) / 3);
    if (i >= SUF.length) return n.toExponential(2);
    return (Math.floor((n / Math.pow(1000, i)) * 10) / 10) + SUF[i];
  }

  const api = { UPGRADES, STAGES, GROUPS, cost, buy, shopView, scoreForClear, scoreForBlocks, botLevel, bombRadius, goldBlocks, diamondChance, turboMult, skillCooldown, fmt, lvl };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
