const test = require('node:test'), assert = require('node:assert');
const G = require('../guide.js'), S = require('../save.js'), U = require('../upgrades.js');
const fresh = () => S.hydrate({ points: 0, lv: {} });

test('tutorial avanza solo con l\'evento giusto, in ordine', () => {
  let s = fresh();
  assert.equal(G.tutStep(s), 'move');
  assert.equal(G.tutEvent(s, 'rotate').tut, 0); // evento fuori ordine: ignorato
  for (const e of ['move', 'rotate', 'soft', 'drop', 'line']) s = G.tutEvent(s, e);
  assert.equal(G.tutStep(s), 'done'); // dopo la riga c'è la schermata finale
  assert.equal(G.tutStep(G.tutSkip(s)), null);
});
test('tutSkip chiude il tutorial', () => assert.equal(G.tutStep(G.tutSkip(fresh())), null));
test('mascotte: arriva alla prima sconfitta o dopo N pezzi, una volta sola', () => {
  const s = fresh();
  assert.equal(G.mascotAppears(s, 'overflow'), true);
  assert.equal(G.mascotAppears(s, 'piece'), false);
  assert.equal(G.mascotAppears({ ...s, pieces: G.PIECES_FOR_MASCOT }, 'piece'), true);
  assert.equal(G.mascotAppears(G.mascotStart(s), 'overflow'), false);
});
test('copione della mascotte: hi → shop → (compri il bot) → bot → libera', () => {
  let s = G.mascotStart(fresh());
  let m = G.message(s, []); assert.deepEqual([m.id, m.ok, m.pages], ['hi', true, 3]);
  s = G.ack(s, m); m = G.message(s, []); assert.deepEqual([m.id, m.ok], ['shop', false]);
  assert.equal(G.sync(s).mascot, 2); // senza bot resta qui
  s = G.sync({ ...s, lv: { botUnlock: 1 } }); m = G.message(s, []); assert.equal(m.id, 'bot');
  s = G.ack(s, m); assert.equal(G.message(s, []), null);
});
test('messaggi una tantum: compaiono quando l\'upgrade si scopre e non si ripetono', () => {
  let s = { ...fresh(), mascot: 4 };
  const m = G.message(s, ['skillBomb']); assert.equal(m.id, 'skills');
  s = G.ack(s, m); assert.equal(G.message(s, ['skillBomb']), null);
});
test('un salvataggio con il bot salta tutorial e mascotte', () => {
  const s = G.normalize({ ...fresh(), lv: { botUnlock: 1 } });
  assert.equal(G.tutStep(s), null); assert.ok(s.mascot >= 4);
});
test('negozio: prima del bot c\'è solo il bot; poi gli altri si scoprono piano piano', () => {
  let v = U.shopView({ ...fresh(), earned: 5000 });
  assert.deepEqual(v.visible, ['botUnlock']); assert.equal(v.teaser, null); // niente altro, nemmeno un "???"
  v = U.shopView({ ...fresh(), earned: 0, lv: { botUnlock: 1 } });
  assert.ok(v.visible.includes('botSpeed') && !v.visible.includes('blockValue'));
  v = U.shopView({ ...fresh(), earned: 1e6, lv: { botUnlock: 1 } });
  assert.ok(!v.visible.includes('blockValue') && v.teaser.id === 'blockValue'); // i punti non bastano: serve la soglia
  assert.ok(!v.visible.includes('skillBomb'));
});
test('un upgrade posseduto resta visibile anche se i punti totali sono bassi (salvataggio importato)', () => {
  assert.ok(U.shopView({ ...fresh(), earned: 0, lv: { botUnlock: 1, skillTurbo: 1 } }).visible.includes('skillTurbo'));
});
