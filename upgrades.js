(function () {
  // costo = baseCost * growth^livello * (1 + ramp*livello): `ramp` fa crescere il prezzo sempre di più.
  // requires: serve già aver comprato quell'abilità.
  const UPGRADES = [
    { id: 'botUnlock', group: 'bot', baseCost: 150, growth: 1, max: 1 },
    { id: 'botSpeed', group: 'bot', baseCost: 30, growth: 1.28, ramp: 0.03, max: 50 },
    { id: 'botIntel', group: 'bot', baseCost: 45, growth: 1.3, ramp: 0.04, max: 50 },
    { id: 'lookahead', group: 'bot', baseCost: 200, growth: 1, max: 1 },
    { id: 'offline', group: 'bot', baseCost: 4000, growth: 1, max: 1 }, // guadagni anche a gioco chiuso (OFFLINE_RATE del ritmo normale)
    { id: 'blockValue', group: 'score', baseCost: 20, growth: 1.4, max: 100 },
    { id: 'lineMult', group: 'score', baseCost: 100, growth: 1.6, max: 50 },
    { id: 'boardW', group: 'field', baseCost: 1000, growth: 1.9, max: 10 },
    { id: 'boardH', group: 'field', baseCost: 1500, growth: 2.0, max: 10 },
    { id: 'extraPieces', group: 'field', baseCost: 8000, growth: 1.9, max: 10 },
    { id: 'skillBomb', group: 'skills', baseCost: 1500, growth: 1, max: 1 },
    { id: 'bombCd', group: 'skills', baseCost: 2500, growth: 2.2, max: 5, requires: 'skillBomb' },
    { id: 'bombArea', group: 'skills', baseCost: 3500, growth: 2.4, max: 5, requires: 'skillBomb' },
    { id: 'skillGold', group: 'skills', baseCost: 4000, growth: 1, max: 1 },
    { id: 'goldCount', group: 'skills', baseCost: 6000, growth: 2.2, max: 5, requires: 'skillGold' },
    { id: 'goldValue', group: 'skills', baseCost: 9000, growth: 2.4, max: 5, requires: 'skillGold' },
    { id: 'skillTurbo', group: 'skills', baseCost: 15000, growth: 2.6, max: 5 },
    // Abilità sbloccate dall'albero del prestigio (needP = nodo permanente richiesto)
    { id: 'skillLaser', group: 'skills', baseCost: 20000, growth: 2.2, max: 5, requires: 'skillBomb', needP: 'pLaser' },
    { id: 'skillRain', group: 'skills', baseCost: 30000, growth: 2.2, max: 5, requires: 'skillGold', needP: 'pRain' },
    { id: 'bombChain', group: 'skills', baseCost: 12000, growth: 2.5, max: 3, requires: 'skillBomb', needP: 'pChain' },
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
    { ids: ['boardH', 'bombCd', 'offline'], gate: ['lineMult', 3] },
    { ids: ['skillGold', 'bombArea'], gate: ['boardH', 2] },
    { ids: ['extraPieces', 'goldCount'], gate: ['skillGold', 1] },
    { ids: ['goldValue'], gate: ['goldCount', 1] },
    { ids: ['skillTurbo'], gate: ['goldValue', 1] },
  ];
  const GROUPS = ['bot', 'score', 'field', 'skills'];
  const find = (id) => UPGRADES.find((u) => u.id === id);
  const lvl = (s, id) => (s.lv && s.lv[id]) || 0;

  const elvl = (s, id) => (s && s.elv && s.elv[id]) || 0;
  const plvl = (s, id) => (s && s.plv && s.plv[id]) || 0;
  // Sconto permanente del prestigio: -6% (Sconto) e -4% (Sconto II) a livello, mai sotto il 50%.
  const discount = (s) => Math.max(0.5, 1 - 0.06 * plvl(s, 'pCost') - 0.04 * plvl(s, 'pCost2'));
  const cost = (id, level, s) => { const u = find(id); return Math.max(1, Math.round(u.baseCost * Math.pow(u.growth, level) * (1 + (u.ramp || 0) * level) * discount(s))); };

  function buy(s, id) {
    const u = find(id), l = lvl(s, id);
    if (!u || l >= u.max) return null;
    if (u.requires && !lvl(s, u.requires)) return null;
    const c = cost(id, l, s);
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
    for (const u of UPGRADES) if (u.needP && plvl(s, u.needP) && !visible.includes(u.id)) visible.push(u.id);
    return { visible, teaser };
  }

  // Guadagno offline: col bot acceso e l'upgrade comprato, mentre il gioco è chiuso (o la scheda è in background) si guadagna
  // OFFLINE_RATE punti per ogni punto che si guadagnerebbe a gioco aperto, per al massimo OFFLINE_CAP secondi.
  // `rate` (punti/secondo) è la media mobile del ritmo reale, tenuta aggiornata da main.js durante il gioco.
  const OFFLINE_RATE = 0.5, OFFLINE_CAP = 8 * 3600, OFFLINE_MIN = 30;
  const offlineCap = (s) => OFFLINE_CAP + 4 * 3600 * plvl(s, 'pCap'); // limite del guadagno offline: 8 ore, +4 ore a livello del nodo Orizzonte (fino a 20)
  function offlineGain(s, sec) {
    if (!lvl(s, 'offline') || !lvl(s, 'botUnlock') || (s.settings && s.settings.bot === false)) return 0;
    if (!(sec >= OFFLINE_MIN) || !(s.rate > 0)) return 0;
    return Math.floor(s.rate * Math.min(sec, offlineCap(s)) * (OFFLINE_RATE + 0.02 * elvl(s, 'eOffline')));
  }

  // Bot compratore (nodo pBuyer): mentre si è offline compra gli upgrade del negozio (non quelli del prestigio) pagandoli AUTOBUY_MARKUP volte il prezzo.
  // Compra prima gli upgrade della lista di priorità (settings.buyPrio, in ordine): se il primo acquistabile costa troppo, aspetta di
  // averne i punti. Finita la lista (o senza lista) sceglie sempre il più economico tra quelli acquistabili.
  // Restituisce il nuovo stato e quanti upgrade ha comprato.
  const AUTOBUY_MARKUP = 1; // il bot paga come il giocatore (1 = prezzo normale)
  function autoBuy(s) { // paga sempre il prezzo normale del negozio, online e offline
    const mk = AUTOBUY_MARKUP;
    if (!plvl(s, 'pBuyer')) return { state: s, bought: 0 };
    const prio = ((s.settings && s.settings.buyPrio) || []).filter((id) => find(id));
    let cur = s, bought = 0;
    for (let i = 0; i < 500; i++) {
      const vis = shopView(cur).visible, can = (id) => { const u = find(id), l = lvl(cur, id); return !!u && vis.includes(id) && l < u.max && !(u.requires && !lvl(cur, u.requires)); };
      let best = null, wait = false;
      for (const id of prio) if (can(id)) { const l = lvl(cur, id), c = cost(id, l, cur) * mk; if (c <= cur.points) best = { id, l, c }; else wait = true; break; }
      if (!best && !wait) for (const id of vis) {
        if (!can(id)) continue;
        const l = lvl(cur, id), c = cost(id, l, cur) * mk;
        if (c <= cur.points && (!best || c < best.c)) best = { id, l, c };
      }
      if (!best) break;
      cur = { ...cur, points: cur.points - best.c, lv: { ...cur.lv, [best.id]: best.l + 1 } }; bought++;
    }
    return { state: cur, bought };
  }

  // 1 linea = 10; 4 linee = 160 (cresce col quadrato).
  const scoreMult = (s) => (1 + 0.3 * lvl(s, 'blockValue')) * (1 + 0.15 * lvl(s, 'lineMult')) * globalMult(s); // valore blocchi +30% e moltiplicatore righe +15% a livello
  const scoreForClear = (s, lines) => Math.round(lines * lines * 10 * scoreMult(s));
  const scoreForBlocks = (s, n) => Math.max(n ? 1 : 0, Math.round(n * 0.5 * scoreMult(s))); // la bomba paga poco

  // Il bot compie UNA azione alla volta (ruota, sposta di 1, scende di 1); i pezzi cadono da soli.
  const botLevel = (s) => ({
    noise: 0.25 * Math.pow(0.93, lvl(s, 'botIntel')),                         // all'inizio sbaglia spesso
    lookahead: lvl(s, 'lookahead') ? 1 : 0,
    actionsPerSec: 3 * Math.pow(1.08, lvl(s, 'botSpeed')),                   // azioni al secondo
    fallInterval: Math.max(0.05, 0.6 * Math.pow(0.95, lvl(s, 'botSpeed'))),   // secondi per riga: la caduta accelera col bot
  });

  // Abilità
  const bombCooldown = (s) => Math.round(60 * Math.pow(0.85, lvl(s, 'bombCd')));
  const bombRadius = (s) => 1.5 + 0.5 * lvl(s, 'bombArea');        // 1.5 = 3x3; cresce di mezzo blocco a livello
  const goldBlocks = (s) => 3 + 2 * lvl(s, 'goldCount');            // blocchi trasformati in oro
  const diamondChance = (s) => 0.12 * lvl(s, 'goldValue');          // quota di quelli che diventano diamante
  const turboMult = (s) => 2 + 0.75 * Math.max(0, lvl(s, 'skillTurbo') - 1); // 2x ... 5x
  const laserRows = (s) => 1 + Math.floor((lvl(s, 'skillLaser') - 1) / 2);   // 1,1,2,2,3 righe
  const rainRows = (s) => 2 + lvl(s, 'skillRain');                          // righe più alte che diventano oro
  const chainCount = (s) => (lvl(s, 'bombChain') ? 2 + lvl(s, 'bombChain') : 0); // mini-esplosioni dopo la bomba
  const skillCooldown = (s, id) => (id === 'skillBomb' ? bombCooldown(s) : id === 'skillLaser' ? Math.round(75 * Math.pow(0.92, Math.max(0, lvl(s, 'skillLaser') - 1))) : 90);
  // Bot attiva abilità (nodo pAuto): quali abilità usare ora (tutte appena escono dal cooldown, se il campo non è vuoto). fill = altezza della pila 0..1, plain = blocchi non ancora d'oro.
  function autoSkills(s, cd, fill, plain) {
    if (!plvl(s, 'pAuto')) return [];
    const ready = (id) => lvl(s, id) > 0 && !(cd && cd[id] > 0);
    const out = [];
    if (ready('skillTurbo')) out.push('skillTurbo');
    if (ready('skillLaser') && fill > 0) out.push('skillLaser');   // appena sono pronte le usa, purché ci sia qualcosa su cui agire
    if (ready('skillBomb') && fill > 0) out.push('skillBomb');
    if (ready('skillRain') && plain > 0) out.push('skillRain');
    if (ready('skillGold') && plain > 0) out.push('skillGold');
    return out;
  }

  // ---------- Prestigio ----------
  // Si "rinasce": punti, upgrade e campo si azzerano; restano i punti prestigio (PP) e i loro upgrade.
  const PRESTIGE_BASE = 600000; // punti guadagnati in una partita per ottenere 1 PP (poi cresce con la radice)
  // Albero: `req` = [nodo, livello minimo] oltre al Bot permanente (radice, richiesto da tutti gli altri).
  const PRESTIGE = [
    { id: 'pBot', baseCost: 1, growth: 1, max: 1 },         // radice: si parte già col bot
    { id: 'pIncome', baseCost: 1, growth: 1, max: 3 },      // +30% punti a livello
    { id: 'pCost', baseCost: 1, growth: 1, max: 2 },        // -6% costi a livello
    { id: 'pStart', baseCost: 1, growth: 1, max: 2 },       // capitale iniziale
    { id: 'pCost2', baseCost: 1, growth: 1, max: 2, req: [['pCost', 2]] },   // altri -4% costi a livello
    { id: 'pFast', baseCost: 1, growth: 1, max: 2, req: [['pStart', 2]] },   // si parte con +5 livelli di velocità e intelligenza a livello
    { id: 'pBomb', baseCost: 1, growth: 1, max: 1, req: [['pStart', 1]] },   // si parte con la Bomba
    { id: 'pGold', baseCost: 1, growth: 1, max: 1, req: [['pCost', 1]] },    // si parte coi Pezzi dorati
    { id: 'pTurbo', baseCost: 1, growth: 1, max: 1, req: [['pGold', 1], ['pStart', 2]] }, // si parte col Turbo
    { id: 'pAuto', baseCost: 1, growth: 1, max: 1, req: [['pBomb', 1]] },    // il bot usa le abilità da solo
    { id: 'pLaser', baseCost: 1, growth: 1, max: 1, req: [['pBomb', 1], ['pIncome', 2]] },
    { id: 'pRain', baseCost: 1, growth: 1, max: 1, req: [['pGold', 1], ['pIncome', 3]] },
    { id: 'pChain', baseCost: 2, growth: 1, max: 1, req: [['pBomb', 1], ['pTurbo', 1], ['pCost', 2]] }, // la catena potenzia la Bomba
    { id: 'pBuyer', baseCost: 2, growth: 1, max: 1, req: [['pIncome', 1]] },
    { id: 'pCap', baseCost: 2, growth: 1, max: 3, req: [['pBuyer', 1]] }, // il limite del guadagno offline sale di 4 ore a livello // offline il bot compra gli upgrade da solo, a prezzo maggiorato
  ];  // totale per completare l'albero: 28 PP
  // Oltre l'albero: completato, i PP si spendono in potenziamenti ripetibili, con costo che cresce a ogni livello.
  const ENDLESS = [
    { id: 'eIncome', baseCost: 3, growth: 1.3, max: Infinity },  // +8% punti a livello
    { id: 'eGain', baseCost: 4, growth: 1.35, max: Infinity },   // +5% PP a ogni rinascita, a livello
    { id: 'eOffline', baseCost: 5, growth: 1.3, max: 20 },       // +2% al guadagno offline a livello (0,5 → 0,9)
  ];
  const treeComplete = (s) => PRESTIGE.every((u) => plvl(s, u.id) >= u.max);
  const endlessCost = (id, level) => { const u = ENDLESS.find((x) => x.id === id); return Math.ceil(u.baseCost * Math.pow(u.growth, level)); };
  function buyEndless(s, id) {
    const u = ENDLESS.find((x) => x.id === id), l = elvl(s, id);
    if (!u || !treeComplete(s) || l >= u.max) return null;
    const c = endlessCost(id, l);
    if (!((s.pp || 0) >= c)) return null;
    return { ...s, pp: s.pp - c, elv: { ...s.elv, [id]: l + 1 } };
  }
  const pfind = (id) => PRESTIGE.find((u) => u.id === id);
  // PP = K * radice(punti / soglia) * bonus tempo: cresce con i punti guadagnati e con le ore giocate nella partita (bonus +25% l'ora, fino a ×3).
  const PRESTIGE_K = 3;
  const timeBonus = (s) => Math.min(3, 1 + 0.25 * ((s.time || 0) / 3600));
  // La soglia sale a ogni rinascita (×PRESTIGE_GROWTH): rinascere subito, sempre al minimo, non conviene all'infinito.
  const PRESTIGE_GROWTH = 1.5;
  const prestigeBase = (s) => PRESTIGE_BASE * Math.pow(PRESTIGE_GROWTH, (s && s.prestiges) || 0);
  const prestigeGain = (s) => ((s.earned || 0) < prestigeBase(s) ? 0 : Math.floor(PRESTIGE_K * Math.sqrt(s.earned / prestigeBase(s)) * timeBonus(s) * (1 + 0.05 * elvl(s, 'eGain'))));
  const globalMult = (s) => (1 + 0.15 * ((s && s.ppTotal) || 0)) * (1 + 0.3 * plvl(s, 'pIncome')) * (1 + 0.08 * elvl(s, 'eIncome')); // bonus permanente
  const prestigeCost = (id, level) => Math.ceil(pfind(id).baseCost * Math.pow(pfind(id).growth, level));
  const startPoints = (s) => (plvl(s, 'pStart') ? 400 * Math.pow(5, plvl(s, 'pStart') - 1) : 0);
  const prestigeVisible = (s) => (s.ppTotal || 0) > 0 || (s.earned || 0) >= PRESTIGE_BASE * 0.05;
  // Requisiti non ancora soddisfatti di un nodo: [[nodo, livello], ...] (vuoto = acquistabile).
  function prestigeMissing(s, id) {
    const u = pfind(id);
    const need = u ? (id === 'pBot' ? [] : [['pBot', 1], ...(u.req || [])]) : [];
    return need.filter(([n, l]) => plvl(s, n) < l);
  }
  // Livelli con cui si inizia una partita grazie ai nodi permanenti: si cumulano, restano a ogni rinascita.
  const STARTERS = [['pBomb', 'skillBomb'], ['pGold', 'skillGold'], ['pTurbo', 'skillTurbo'], ['pLaser', 'skillLaser'], ['pRain', 'skillRain'], ['pChain', 'bombChain']];
  function startLevels(s) {
    const lv = {};
    if (plvl(s, 'pBot')) lv.botUnlock = 1;
    if (plvl(s, 'pFast')) lv.botSpeed = lv.botIntel = Math.min(50, 5 * plvl(s, 'pFast'));
    for (const [node, sk] of STARTERS) if (plvl(s, node)) lv[sk] = 1;
    return lv;
  }
  // Si compra dalla finestra che si apre a inizio partita: l'effetto vale subito (livelli e capitale), non solo dalla prossima rinascita.
  function buyPrestige(s, id) {
    const u = pfind(id), l = plvl(s, id);
    if (!u || l >= u.max || prestigeMissing(s, id).length) return null;
    const c = prestigeCost(id, l);
    if (!((s.pp || 0) >= c)) return null;
    const bank = { ...(s.st || {}) }; for (const k of ['lines', 'earned', 'time']) bank[k] = (bank[k] || 0) + (s[k] || 0); // le statistiche a vita non si perdono
    const next = { ...s, st: bank, pp: s.pp - c, plv: { ...s.plv, [id]: l + 1 } };
    const lv = { ...next.lv };
    for (const [k, v] of Object.entries(startLevels(next))) lv[k] = Math.max(lv[k] || 0, v);
    next.lv = lv;
    if (id === 'pStart') next.points = (next.points || 0) + startPoints(next) - startPoints(s);
    return next;
  }
  function prestige(s) {
    const gain = prestigeGain(s);
    if (gain < 1) return null;
    const bank = { ...(s.st || {}) }; for (const k of ['lines', 'earned', 'time']) bank[k] = (bank[k] || 0) + (s[k] || 0); // le statistiche a vita non si perdono
    const next = { ...s, st: bank, pp: (s.pp || 0) + gain, ppTotal: (s.ppTotal || 0) + gain, prestiges: (s.prestiges || 0) + 1, earned: 0, lines: 0, time: 0, rate: 0, lv: {} };
    next.points = startPoints(next);
    next.lv = startLevels(next);
    return next;
  }

  const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function fmt(n) {
    if (!Number.isFinite(n)) return '∞';
    if (n < 10000) return String(Math.floor(n));
    const i = Math.floor(Math.log10(n) / 3);
    if (i >= SUF.length) return n.toExponential(2);
    return (Math.floor((n / Math.pow(1000, i)) * 10) / 10) + SUF[i];
  }

  const api = { offlineCap, ENDLESS, elvl, treeComplete, endlessCost, buyEndless, AUTOBUY_MARKUP, autoBuy, OFFLINE_RATE, OFFLINE_CAP, OFFLINE_MIN, offlineGain, UPGRADES, STAGES, GROUPS, PRESTIGE, PRESTIGE_BASE, PRESTIGE_K, PRESTIGE_GROWTH, prestigeBase, timeBonus, prestigeGain, globalMult, prestigeCost, prestigeVisible, prestigeMissing, buyPrestige, autoSkills, laserRows, rainRows, chainCount, prestige, startPoints, plvl, cost, buy, shopView, scoreForClear, scoreForBlocks, botLevel, bombRadius, goldBlocks, diamondChance, turboMult, skillCooldown, fmt, lvl };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
