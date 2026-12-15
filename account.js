(function () {
  // Account e salvataggio online (Firebase). Il gioco funziona anche senza: l'SDK si carica solo quando serve.
  // La configurazione web di Firebase non è un segreto: a proteggere i dati sono le regole di sicurezza di Firestore.
  const CFG = {
    apiKey: 'AIzaSyCZb4XePBtdrC6Q1CVE4s-SwuWBl1RL8rQ',
    authDomain: 'stack-it-up-4d334.firebaseapp.com',
    projectId: 'stack-it-up-4d334',
    storageBucket: 'stack-it-up-4d334.firebasestorage.app',
    messagingSenderId: '314801503339',
    appId: '1:314801503339:web:3f9066b089cd09db90052e',
  };
  const BASE = (window.FIREBASE_CDN || 'https://www.gstatic.com/firebasejs/11.10.0/');
  let ready = null, au, fs, auth, db;

  function load() {
    if (!ready) ready = Promise.all([import(BASE + 'firebase-app.js'), import(BASE + 'firebase-auth.js'), import(BASE + 'firebase-firestore.js')])
      .then(([app, a, f]) => { au = a; fs = f; const inst = app.initializeApp(CFG); auth = au.getAuth(inst); db = fs.getFirestore(inst); })
      .catch((e) => { ready = null; throw Object.assign(new Error('load'), { code: 'load', cause: e }); });
    return ready;
  }
  const uidNow = () => (auth && auth.currentUser ? auth.currentUser.uid : null);

  const cloud = {
    // cb({uid, email}) all'avvio e a ogni accesso/uscita; cb(null) se nessuno è collegato.
    async watch(cb) { await load(); au.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email || '', google: (u.providerData || []).some((p) => p.providerId === 'google.com') } : null)); },
    async google() { await load(); await au.signInWithPopup(auth, new au.GoogleAuthProvider()); },
    async signIn(email, pw) { await load(); await au.signInWithEmailAndPassword(auth, email, pw); },
    async signUp(email, pw) { await load(); await au.createUserWithEmailAndPassword(auth, email, pw); },
    async reset(email) { await load(); await au.sendPasswordResetEmail(auth, email); },
    async signOut() { await load(); await au.signOut(auth); },
    // Elimina il salvataggio online e l'account. Prima si conferma l'identità (popup Google o password), come richiede Firebase.
    async deleteAccount(pw) {
      await load(); const u = auth.currentUser, uid = u.uid;
      if ((u.providerData || []).some((p) => p.providerId === 'google.com')) await au.reauthenticateWithPopup(u, new au.GoogleAuthProvider());
      else await au.reauthenticateWithCredential(u, au.EmailAuthProvider.credential(u.email, pw || ''));
      await fs.deleteDoc(fs.doc(db, 'saves', uid));
      try { await fs.deleteDoc(fs.doc(db, 'leaderboard', uid)); } catch (e) {} // e dalla classifica, se c'era
      await au.deleteUser(u);
    },
    // Salvataggio online: un documento per utente, saves/{uid}.
    async pull() {
      await load(); const snap = await fs.getDoc(fs.doc(db, 'saves', uidNow()));
      if (!snap.exists()) return null;
      const d = snap.data(); return { text: d.state, at: d.updatedAt };
    },
    // base = l'updatedAt che questo dispositivo ha visto per ultimo (0 se il documento non esiste): se nel frattempo
    // un altro dispositivo ha scritto, le regole rifiutano la scrittura (permission-denied) e non si perde nulla.
    async push(text, at, base) { await load(); await fs.setDoc(fs.doc(db, 'saves', uidNow()), { state: text, updatedAt: at, base: base || 0, v: 1 }); },
    // Classifica: un documento per utente, leaderboard/{uid}, leggibile da tutti. Chi partecipa sceglie un soprannome (mai l'email).
    async lbTop(n) {
      await load(); const s = await fs.getDocs(fs.query(fs.collection(db, 'leaderboard'), fs.orderBy('score', 'desc'), fs.limit(n)));
      return s.docs.map((d) => ({ uid: d.id, ...d.data() }));
    },
    async lbPush(name, score, reb) { await load(); await fs.setDoc(fs.doc(db, 'leaderboard', uidNow()), { name, score, reb, updatedAt: Date.now() }); },
    // Dati anonimi di gioco (solo con consenso): telemetry/{codice casuale}. Si possono scrivere e cancellare, non leggere (solo l'amministratore).
    async tmPush(id, data) { await load(); await fs.setDoc(fs.doc(db, 'telemetry', id), data); },
    async tmRemove(id) { await load(); await fs.deleteDoc(fs.doc(db, 'telemetry', id)); },
    async tmAll(n) { await load(); const s = await fs.getDocs(fs.query(fs.collection(db, 'telemetry'), fs.limit(n))); return s.docs.map((d) => ({ id: d.id, ...d.data() })); },
    async lbRemove() { await load(); await fs.deleteDoc(fs.doc(db, 'leaderboard', uidNow())); },
  };
  window.TI = Object.assign(window.TI || {}, { cloud });
})();
