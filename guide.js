(function () {
  // Logica pura di tutorial e mascotte: nessun DOM, tutto testabile in Node.
  const TUT = ['move', 'rotate', 'soft', 'drop', 'line', 'done']; // 'done' = schermata finale con riga completata
  const PIECES_FOR_MASCOT = 25; // la mascotte arriva alla prima sconfitta o dopo questi pezzi
  // Messaggi "una tantum" che la mascotte dice quando qualcosa compare nel negozio.
  const FLAGS = [
    { id: 'skills', test: (ids) => ids.some((i) => i.startsWith('skill')) },
    { id: 'field', test: (ids) => ids.includes('boardW') },
    { id: 'extra', test: (ids) => ids.includes('extraPieces') },
  ];

  const tutStep = (S) => (S.tut < TUT.length ? TUT[S.tut] : null);
  const tutEvent = (S, evt) => (TUT[S.tut] === evt ? { ...S, tut: S.tut + 1 } : S);
  const tutSkip = (S) => ({ ...S, tut: TUT.length });

  const mascotAppears = (S, evt) => S.mascot === 0 && (evt === 'overflow' || S.pieces >= PIECES_FOR_MASCOT);
  const mascotStart = (S) => ({ ...S, mascot: 1 });

  // Fasi: 1 saluto (OK) → 2 "compra il bot" (si sblocca da solo) → 3 "il bot gioca" (OK) → 4 libera.
  function message(S, visibleIds) {
    if (S.mascot === 1) return { id: 'hi', ok: true, pages: 3 };
    if (S.mascot === 2) return { id: 'shop', ok: false };
    if (S.mascot === 3) return { id: 'bot', ok: true };
    if (S.mascot >= 4) {
      const f = FLAGS.find((f) => !S.flags[f.id] && f.test(visibleIds));
      if (f) return { id: f.id, ok: true, flag: f.id };
    }
    return null;
  }
  function ack(S, msg) {
    if (!msg) return S;
    if (msg.flag) return { ...S, flags: { ...S.flags, [msg.flag]: true } };
    if (S.mascot === 1) return { ...S, mascot: 2 };
    if (S.mascot === 3) return { ...S, mascot: 4 };
    return S;
  }
  const sync = (S) => (S.mascot === 2 && (S.lv.botUnlock || 0) > 0 ? { ...S, mascot: 3 } : S);
  // Un salvataggio che ha già il bot non deve rivedere tutorial e mascotte.
  const normalize = (S) => ((S.lv.botUnlock || 0) > 0 ? { ...S, mascot: Math.max(S.mascot, 4), tut: TUT.length } : S);

  const api = { TUT, PIECES_FOR_MASCOT, tutStep, tutEvent, tutSkip, mascotAppears, mascotStart, message, ack, sync, normalize };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, { Guide: api });
})();
