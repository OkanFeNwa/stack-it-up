(function () {
  // Logica pura della sincronizzazione online: nessun DOM, nessuna rete, tutto testabile in Node.
  // "meta" è quello che il dispositivo ricorda dell'ultima sincronizzazione: { uid, syncedAt, sig }.
  //   syncedAt = updatedAt del salvataggio online al momento dell'ultima sincronizzazione
  //   sig      = impronta del salvataggio locale in quel momento (per sapere se da allora è cambiato)
  const hashText = (str) => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return h >>> 0; };

  // Un salvataggio senza progressi: un giocatore nuovo, che non ha nulla da perdere.
  const isPristine = (s) => !s.earned && !s.prestiges && !s.ppTotal && !Object.values(s.lv || {}).some((v) => v > 0);

  // Cosa fare confrontando salvataggio locale e online:
  //   none = già allineati · upload = il locale è più nuovo · download = l'online è più nuovo · conflict = vanno scelti
  function decide({ uid, meta, cloudAt, cloudSig, localSig, pristine }) {
    if (cloudAt == null) return pristine ? 'none' : 'upload';
    if (cloudSig === localSig) return 'same'; // identici: basta ricordarselo
    const linked = meta && meta.uid === uid;
    if (!linked) return pristine ? 'download' : 'conflict'; // primo collegamento su questo dispositivo
    const changedHere = localSig !== meta.sig;
    if (cloudAt === meta.syncedAt) return changedHere ? 'upload' : 'none';
    if (cloudAt > meta.syncedAt) return changedHere ? 'conflict' : 'download'; // è cambiato altrove
    return changedHere ? 'upload' : 'none';
  }

  // Riga riassuntiva per la scelta in caso di conflitto.
  const summary = (s) => ({ n: s.prestiges || 0, pp: s.ppTotal || 0, pts: Math.floor(s.earned || 0) });

  const api = { hashText, isPristine, decide, summary };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
