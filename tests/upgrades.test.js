const test = require('node:test'), assert = require('node:assert');
const U = require('../upgrades.js');
const st = (points, lv = {}) => ({ points, lv });
test('buy deduce i punti e alza il livello', () => {
  const c = U.cost('botSpeed', 0);
  const s = U.buy(st(c + 5), 'botSpeed');
  assert.equal(s.points, 5); assert.equal(s.lv.botSpeed, 1);
});
test('buy senza punti → null', () => assert.equal(U.buy(st(0), 'botSpeed'), null));
test('buy al massimo → null', () => assert.equal(U.buy(st(1e12, { botUnlock: 1 }), 'botUnlock'), null));
test('4 linee valgono più di 4x una linea', () => {
  const s = st(0);
  assert.ok(U.scoreForClear(s, 4) > 4 * U.scoreForClear(s, 1));
});
test('fmt', () => {
  assert.equal(U.fmt(1500), '1500'); assert.equal(U.fmt(15000), '15K');
  assert.equal(U.fmt(42), '42');
  for (const v of [1e40, 1e300, Infinity, NaN]) assert.doesNotMatch(U.fmt(v), /NaN|Infinity/);
});
test('botLevel: noise cala con botIntel, velocità sale', () => {
  const a = U.botLevel(st(0, { botIntel: 0, botSpeed: 0 })), b = U.botLevel(st(0, { botIntel: 10, botSpeed: 10 }));
  assert.ok(b.noise < a.noise); assert.ok(b.actionsPerSec > a.actionsPerSec); assert.ok(b.fallInterval < a.fallInterval);
});
test('senza bot il negozio mostra solo il bot, anche con tanti punti', () => {
  const v = U.shopView({ points: 0, earned: 1e6, lv: {} });
  assert.deepEqual(v.visible, ['botUnlock']); assert.equal(v.teaser, null);
});
test('comprato il bot compaiono gli altri upgrade', () => {
  const v = U.shopView({ points: 0, earned: 1e6, lv: { botUnlock: 1 } });
  assert.deepEqual(v.visible, ['botUnlock', 'botSpeed']);
});
test('gli upgrade compaiono a tappe, con la soglia del precedente', () => {
  let v = U.shopView({ lv: { botUnlock: 1, botSpeed: 1 } });
  assert.deepEqual(v.teaser, { ids: ['botIntel'], from: 'botSpeed', have: 1, need: 3 });
  assert.ok(!v.visible.includes('botIntel'));
  v = U.shopView({ lv: { botUnlock: 1, botSpeed: 3 } });
  assert.ok(v.visible.includes('botIntel')); assert.equal(v.teaser.ids[0], 'lookahead');
});
test('due upgrade della stessa tappa compaiono insieme', () => {
  const v = U.shopView({ lv: { botUnlock: 1, botSpeed: 3, botIntel: 3, lookahead: 1 } });
  assert.ok(v.visible.includes('blockValue') && v.visible.includes('boardW'));
  assert.deepEqual(v.teaser.ids, ['lineMult', 'skillBomb']);
});
test('costi: progressivi e abilità con requisiti', () => {
  assert.ok(U.cost('botSpeed', 49) > 50 * U.cost('botSpeed', 24) / 50); // cresce sempre di più
  assert.ok(U.cost('botSpeed', 10) - U.cost('botSpeed', 9) > U.cost('botSpeed', 9) - U.cost('botSpeed', 8));
  assert.equal(U.UPGRADES.find((u) => u.id === 'botSpeed').max, 50);
  assert.equal(U.UPGRADES.find((u) => u.id === 'extraPieces').max, 10);
  assert.equal(U.buy({ points: 1e9, lv: {} }, 'bombCd'), null); // serve prima la bomba
  assert.ok(U.buy({ points: 1e9, lv: { skillBomb: 1 } }, 'bombCd'));
});
test('abilità: raggio bomba, oro, turbo da 2x a 5x', () => {
  assert.equal(U.bombRadius({ lv: {} }), 1.5); assert.equal(U.bombRadius({ lv: { bombArea: 5 } }), 4);
  assert.ok(U.skillCooldown({ lv: { bombCd: 5 } }, 'skillBomb') < U.skillCooldown({ lv: {} }, 'skillBomb'));
  assert.equal(U.turboMult({ lv: { skillTurbo: 1 } }), 2); assert.equal(U.turboMult({ lv: { skillTurbo: 5 } }), 5);
  assert.equal(U.diamondChance({ lv: {} }), 0); assert.ok(U.goldBlocks({ lv: { goldCount: 5 } }) > U.goldBlocks({ lv: {} }));
});
test('il bot al livello 0 è lento e sbaglia spesso', () => {
  const l = U.botLevel(st(0));
  assert.ok(l.actionsPerSec <= 3 && l.noise >= 0.2 && l.fallInterval >= 0.5);
});
test('prestigio: guadagno a radice, rinascita azzera la partita e tiene i PP', () => {
  const s = { points: 5, earned: U.PRESTIGE_BASE * 4, lines: 9, time: 99, lv: { botUnlock: 1, botSpeed: 7 }, pp: 0, ppTotal: 0, plv: {} };
  assert.equal(U.prestigeGain({ ...s, earned: U.PRESTIGE_BASE - 1 }), 0);
  assert.equal(U.prestige({ ...s, earned: 10 }), null); // troppo presto
  const n = U.prestige(s);
  assert.equal(n.pp, 6); assert.equal(n.ppTotal, 6); assert.equal(n.prestiges, 1); // 3 * radice(4) * bonus tempo(~1)
  assert.deepEqual(n.lv, {}); assert.equal(n.earned, 0); assert.equal(n.points, 0); assert.equal(n.time, 0);
});
test('prestigio: bonus punti, sconto sui costi, capitale e bot ereditati', () => {
  const base = { lv: { blockValue: 0 }, plv: {}, ppTotal: 0 };
  const rich = { ...base, ppTotal: 4, plv: { pIncome: 4, pCost: 2 } };
  assert.ok(U.scoreForClear(rich, 1) > U.scoreForClear(base, 1) * 3);          // (1+0.6)*(1+1.2) = 3.5x
  assert.ok(U.cost('botSpeed', 0, rich) < U.cost('botSpeed', 0, base));        // -20%
  assert.equal(U.cost('botSpeed', 0, { plv: { pCost: 2 } }), Math.round(30 * 0.88)); // Sconto al massimo: -12%
  assert.equal(U.cost('botSpeed', 0, { plv: { pCost: 99, pCost2: 99 } }), Math.round(30 * 0.5)); // con Sconto II mai oltre -50%
  const n = U.prestige({ earned: U.PRESTIGE_BASE, lv: { x: 1 }, pp: 0, ppTotal: 0, plv: { pBot: 1, pStart: 2 } });
  assert.equal(n.lv.botUnlock, 1); assert.equal(n.points, 2000);               // 400 * 5^(2-1)
});
test('upgrade del prestigio: si pagano in PP', () => {
  assert.equal(U.buyPrestige({ pp: 0, plv: { pBot: 1 } }, 'pIncome'), null);
  const n = U.buyPrestige({ pp: 3, plv: { pBot: 1 } }, 'pIncome');
  assert.equal(n.pp, 2); assert.equal(n.plv.pIncome, 1);
  assert.equal(U.buyPrestige({ pp: 99, plv: { pBot: 1 } }, 'pBot'), null);    // già al massimo
  assert.ok(!U.prestigeVisible({ earned: 0, ppTotal: 0 })); assert.ok(U.prestigeVisible({ earned: 0, ppTotal: 1 }));
});

test('albero: requisiti, radice e costi', () => {
  assert.equal(U.buyPrestige({ pp: 99, plv: {} }, 'pIncome'), null);                       // serve il Bot permanente
  assert.equal(U.buyPrestige({ pp: 1, plv: {} }, 'pBot').plv.pBot, 1);                    // la radice costa 1 PP
  const s = { pp: 99, plv: { pBot: 1 } };
  assert.equal(U.buyPrestige(s, 'pLaser'), null);                                         // serve Bomba iniziale + Eredità 5
  assert.deepEqual(U.prestigeMissing(s, 'pLaser'), [['pBomb', 1], ['pIncome', 2]]);
  assert.deepEqual(U.prestigeMissing({ plv: { pBot: 1, pBomb: 1, pIncome: 2 } }, 'pLaser'), []);
  assert.equal(U.buyPrestige({ pp: 2, plv: { pBot: 1, pBomb: 1, pIncome: 2 } }, 'pLaser').plv.pLaser, 1);
  assert.deepEqual(U.prestigeMissing({ plv: { pBot: 1, pGold: 1, pStart: 1 } }, 'pTurbo'), [['pStart', 2]]);
  assert.deepEqual(U.prestigeMissing({ plv: { pBot: 1, pCost: 2 } }, 'pCost2'), []);
});
test('albero: la rinascita parte con bot, livelli e abilità comprati', () => {
  const n = U.prestige({ earned: U.PRESTIGE_BASE, lv: { botSpeed: 9 }, pp: 0, ppTotal: 0, plv: { pBot: 1, pFast: 2, pBomb: 1, pGold: 1, pTurbo: 1 } });
  assert.deepEqual(n.lv, { botUnlock: 1, botSpeed: 10, botIntel: 10, skillBomb: 1, skillGold: 1, skillTurbo: 1 });
});
test('abilità nuove: compaiono solo col nodo, effetti e cooldown', () => {
  const base = { points: 0, lv: { botUnlock: 1 }, plv: {} };
  assert.ok(!U.shopView(base).visible.includes('skillLaser'));
  assert.ok(U.shopView({ ...base, plv: { pLaser: 1, pRain: 1, pChain: 1 } }).visible.includes('skillLaser'));
  assert.equal(U.buy({ ...base, points: 1e9, plv: { pLaser: 1 } }, 'skillLaser'), null); // prima serve la Bomba
  assert.ok(U.buy({ ...base, points: 1e9, lv: { skillBomb: 1 }, plv: { pLaser: 1 } }, 'skillLaser'));
  assert.deepEqual([1, 2, 3, 4, 5].map((l) => U.laserRows({ lv: { skillLaser: l } })), [1, 1, 2, 2, 3]);
  assert.equal(U.rainRows({ lv: { skillRain: 3 } }), 5);
  assert.equal(U.chainCount({ lv: {} }), 0); assert.equal(U.chainCount({ lv: { bombChain: 2 } }), 4);
  assert.ok(U.skillCooldown({ lv: { skillLaser: 5 } }, 'skillLaser') < U.skillCooldown({ lv: { skillLaser: 1 } }, 'skillLaser'));
});
test('bot attiva abilità: solo con il nodo e quando sono pronte', () => {
  const lv = { skillTurbo: 1, skillBomb: 1, skillGold: 1, skillLaser: 1, skillRain: 1 };
  assert.deepEqual(U.autoSkills({ lv, plv: {} }, {}, 1, 5), []);                           // senza pAuto niente
  const s = { lv, plv: { pAuto: 1 } };
  assert.deepEqual(U.autoSkills(s, {}, 0.1, 5), ['skillTurbo', 'skillLaser', 'skillBomb', 'skillRain', 'skillGold']); // pronte = usate, anche con la pila bassa
  assert.deepEqual(U.autoSkills(s, {}, 0, 0), ['skillTurbo']);                              // campo vuoto: solo il turbo
  assert.deepEqual(U.autoSkills(s, {}, 0.8, 5), ['skillTurbo', 'skillLaser', 'skillBomb', 'skillRain', 'skillGold']);
  assert.deepEqual(U.autoSkills(s, { skillTurbo: 3, skillBomb: 1 }, 0.8, 0), ['skillLaser']); // in cooldown / tutto già oro
});

test('PP: crescono con i punti e con il tempo giocato, con tetto', () => {
  const B = U.PRESTIGE_BASE, g = (earned, hours) => U.prestigeGain({ earned, time: hours * 3600 });
  assert.equal(g(B - 1, 5), 0);                       // sotto la soglia non si può rinascere
  assert.equal(g(B, 0), 3);                           // soglia: 3 PP
  assert.ok(g(B * 4, 0) > g(B, 0));                   // più punti, più PP
  assert.ok(g(B, 2) > g(B, 0));                       // più tempo, più PP
  assert.equal(g(B, 100), g(B, 8));                   // il bonus tempo ha tetto (×3)
  assert.equal(g(B, 8), 9);
});

test('la soglia di rinascita cresce a ogni rinascita', () => {
  const B = U.PRESTIGE_BASE;
  assert.equal(U.prestigeBase({ prestiges: 0 }), B);
  assert.ok(Math.abs(U.prestigeBase({ prestiges: 2 }) - B * U.PRESTIGE_GROWTH * U.PRESTIGE_GROWTH) < 1e-6);
  assert.equal(U.prestigeGain({ earned: B * 1.4, time: 0, prestiges: 1 }), 0);   // alla seconda serve di più
  assert.ok(U.prestigeGain({ earned: B * 1.6, time: 0, prestiges: 1 }) >= 3);
});

test('le abilità del prestigio si cumulano: ripartono a ogni rinascita e valgono subito quando si comprano', () => {
  const plv = { pBot: 1, pBomb: 1, pGold: 1, pTurbo: 1, pLaser: 1, pRain: 1, pChain: 1 };
  const n = U.prestige({ earned: U.PRESTIGE_BASE, time: 0, lv: { skillLaser: 4 }, pp: 0, ppTotal: 0, plv });
  assert.deepEqual(n.lv, { botUnlock: 1, skillBomb: 1, skillGold: 1, skillTurbo: 1, skillLaser: 1, skillRain: 1, bombChain: 1 });
  const m = U.prestige({ ...n, earned: U.prestigeBase(n) * 2, time: 0 });                     // seconda rinascita: ancora tutto
  assert.equal(m.lv.skillLaser, 1); assert.equal(m.lv.bombChain, 1);
  const b = U.buyPrestige({ pp: 9, points: 0, lv: { botUnlock: 1, skillBomb: 1, botSpeed: 2 }, plv: { pBot: 1, pBomb: 1, pIncome: 2 } }, 'pLaser');
  assert.equal(b.lv.skillLaser, 1); assert.equal(b.lv.botSpeed, 2);                          // subito, senza toccare il resto
  const f = U.buyPrestige({ pp: 99, points: 0, lv: { botSpeed: 20 }, plv: { pBot: 1, pStart: 2 } }, 'pFast');
  assert.equal(f.lv.botSpeed, 20);                                                           // non abbassa un livello già superiore
  const c = U.buyPrestige({ pp: 99, points: 50, lv: {}, plv: { pBot: 1 } }, 'pStart');
  assert.equal(c.points, 450);                                                               // capitale iniziale subito (50 + 400)
  assert.ok(U.prestigeMissing({ plv: { pBot: 1, pTurbo: 1, pCost: 6 } }, 'pChain').some(([id]) => id === 'pBomb')); // la Catena richiede la Bomba
});

test('albero: completarlo costa 28 PP', () => {
  const total = U.PRESTIGE.reduce((t, u) => { let c = 0; for (let l = 0; l < u.max; l++) c += U.prestigeCost(u.id, l); return t + c; }, 0);
  assert.equal(total, 28);
});

test('guadagno offline: serve l\'upgrade e il bot acceso; 0,5 punti per ogni punto di ritmo; massimo 8 ore', () => {
  const U = require('../upgrades.js');
  const base = { lv: { botUnlock: 1, offline: 1 }, settings: {}, rate: 10 };
  assert.equal(U.offlineGain(base, 100), 500); // 10 punti/s * 100 s * 0,5
  assert.equal(U.offlineGain({ ...base, lv: { botUnlock: 1 } }, 100), 0, 'senza upgrade niente');
  assert.equal(U.offlineGain({ ...base, lv: { offline: 1 } }, 100), 0, 'senza bot niente');
  assert.equal(U.offlineGain({ ...base, settings: { bot: false } }, 100), 0, 'bot spento: niente');
  assert.equal(U.offlineGain(base, 10), 0, 'assenze brevissime (ricaricamenti) non contano');
  assert.equal(U.offlineGain({ ...base, rate: 0 }, 1000), 0, 'senza ritmo misurato niente');
  assert.equal(U.offlineGain(base, 100 * 3600), 10 * 8 * 3600 * 0.5, 'tetto di 8 ore');
});

test('guadagno offline: l\'upgrade compare nel negozio dopo la tappa giusta e la rinascita azzera il ritmo', () => {
  const U = require('../upgrades.js');
  const V = require('../save.js');
  const st = { ...V.newState(), lv: { botUnlock: 1, botSpeed: 3, botIntel: 3, lookahead: 1, blockValue: 3, boardW: 0, lineMult: 3 } };
  assert.ok(U.shopView(st).visible.includes('offline'));
  assert.ok(!U.shopView({ ...st, lv: { botUnlock: 1 } }).visible.includes('offline'));
  const r = U.prestige({ ...V.newState(), earned: 1e12, rate: 500, lv: { botUnlock: 1 } });
  assert.equal(r.rate, 0);
});

test('bot compratore: serve il nodo, compra il più economico e mai upgrade del prestigio', () => {
  const U = require('../upgrades.js');
  const base = { points: 100000, lv: { botUnlock: 1 }, plv: {} };
  assert.equal(U.autoBuy(base).bought, 0); // senza il nodo non fa nulla
  const s = { ...base, plv: { pBot: 1, pIncome: 1, pBuyer: 1 } };
  const r = U.autoBuy(s);
  assert.ok(r.bought > 0 && r.state.points >= 0 && r.state.points < s.points);
  assert.deepEqual(r.state.plv, s.plv);
  const first = U.autoBuy({ ...s, points: U.cost('botSpeed', 0, s) * U.AUTOBUY_MARKUP }); // solo botSpeed (30) costa abbastanza
  assert.equal(first.bought, 1); assert.equal(first.state.lv.botSpeed, 1); assert.equal(first.state.points, 0);
  assert.equal(U.autoBuy({ ...s, points: U.cost('botSpeed', 0, s) * U.AUTOBUY_MARKUP - 1 }).bought, 0); // un punto in meno: niente
  // spende davvero di più del prezzo normale
  const one = U.autoBuy({ ...s, points: 1000 }); let paid = 1000 - one.state.points, normal = 0;
  for (const [id, l] of Object.entries(one.state.lv)) if (id !== 'botUnlock') for (let i = 0; i < l; i++) normal += U.cost(id, i, s);
  assert.equal(paid, normal * U.AUTOBUY_MARKUP);
});

test('oltre l\'albero: serve l\'albero completo; costo crescente; effetti su punti, PP e guadagno offline', () => {
  const U = require('../upgrades.js');
  const plv = Object.fromEntries(U.PRESTIGE.map((u) => [u.id, u.max]));
  const open = { points: 0, pp: 100, lv: {}, plv };
  assert.equal(U.buyEndless({ ...open, plv: {} }, 'eIncome'), null); // albero incompleto
  assert.ok(U.endlessCost('eIncome', 5) > U.endlessCost('eIncome', 0));
  let s = open; for (let i = 0; i < 3; i++) s = U.buyEndless(s, 'eIncome');
  assert.equal(s.elv.eIncome, 3); assert.ok(s.pp < 100);
  assert.ok(Math.abs(U.globalMult(s) / U.globalMult(open) - 1.24) < 1e-9);
  assert.equal(U.buyEndless({ ...open, pp: 0 }, 'eGain'), null); // senza PP
  const rich = { ...open, elv: { eGain: 4 }, earned: U.PRESTIGE_BASE * 4, time: 0 };
  assert.ok(U.prestigeGain(rich) > U.prestigeGain({ ...rich, elv: {} }));
  let o = { ...open, pp: 1e6 }; for (let i = 0; i < 25; i++) o = U.buyEndless(o, 'eOffline') || o;
  assert.equal(o.elv.eOffline, 20); // limite
  const base = { lv: { offline: 1, botUnlock: 1 }, rate: 100, settings: {} };
  assert.equal(U.offlineGain({ ...base, elv: { eOffline: 20 } }, 1000), Math.floor(100 * 1000 * 0.9));
});

test('limite offline: 8 ore, +4 a livello del nodo Orizzonte; nerf di valore blocchi e moltiplicatore righe', () => {
  const U = require('../upgrades.js');
  const b = { lv: { offline: 1, botUnlock: 1 }, rate: 10, settings: {}, plv: {} };
  assert.equal(U.offlineCap(b), 8 * 3600);
  assert.equal(U.offlineCap({ ...b, plv: { pCap: 3 } }), 20 * 3600);
  assert.equal(U.offlineGain({ ...b, plv: { pCap: 3 } }, 30 * 3600), Math.floor(10 * 20 * 3600 * 0.5));
  assert.equal(U.offlineGain(b, 30 * 3600), Math.floor(10 * 8 * 3600 * 0.5));
  assert.equal(U.scoreForClear({ lv: { blockValue: 10, lineMult: 10 }, plv: {} }, 1), Math.round(10 * (1 + 3) * (1 + 1.5)));
});

test('bot compratore: la priorità viene prima, aspetta se costa troppo, poi torna al meno costoso', () => {
  const s0 = { points: 0, lv: { botUnlock: 1, botSpeed: 3 }, plv: { pBuyer: 1 }, settings: {} }; // botIntel è visibile da botSpeed 3
  const cIntel = U.cost('botIntel', 0, s0) * U.AUTOBUY_MARKUP, cSpeed = U.cost('botSpeed', 3, s0) * U.AUTOBUY_MARKUP;
  assert.ok(cSpeed > cIntel); // botIntel è il meno costoso, botSpeed quello in priorità
  const pr = { ...s0, settings: { buyPrio: ['botSpeed'] } };
  assert.equal(U.autoBuy({ ...pr, points: cIntel }).bought, 0); // botIntel costa meno, ma si aspetta botSpeed
  const b = U.autoBuy({ ...pr, points: cSpeed }); assert.equal(b.state.lv.botSpeed, 4); assert.equal(b.state.points, 0);
  const c = U.autoBuy({ ...pr, lv: { ...pr.lv, botSpeed: 50 }, points: cIntel }); // priorità esaurita: meno costoso
  assert.equal(c.state.lv.botIntel, 1);
  assert.equal(U.autoBuy({ ...pr, settings: { buyPrio: ['nonEsiste'] }, points: cIntel }).state.lv.botIntel, 1); // id sconosciuti ignorati
  assert.equal(U.autoBuy({ ...s0, points: cIntel }).state.lv.botIntel, 1); // senza lista: il meno costoso
});

test('bot compratore: paga sempre il prezzo normale', () => {
  const s = { points: 0, lv: { botUnlock: 1 }, plv: { pBuyer: 1 } };
  const c = U.cost('botSpeed', 0, s);
  assert.equal(U.autoBuy({ ...s, points: c }).state.lv.botSpeed, 1);
  assert.equal(U.autoBuy({ ...s, points: c - 1 }).bought, 0);
});

test('bot compratore: non rinasce e non compra upgrade del prestigio né infiniti', () => {
  const s = { points: 1e30, earned: 1e30, pp: 50, ppTotal: 50, prestiges: 3, lv: { botUnlock: 1 }, plv: { pBot: 1, pBuyer: 1 }, elv: {}, settings: {} };
  const r = U.autoBuy(s);
  assert.ok(r.bought > 0);
  assert.equal(r.state.prestiges, 3); assert.equal(r.state.pp, 50); assert.equal(r.state.earned, 1e30);
  assert.deepEqual(r.state.plv, s.plv); assert.deepEqual(r.state.elv, {});
});
