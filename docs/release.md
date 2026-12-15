# Pubblicare una nuova versione

Chi ha il gioco aperto controlla `version.json` (all'apertura, ogni 10 minuti e quando torna sulla scheda). Se la versione sul sito è
più nuova di quella caricata, compare l'avviso con il pulsante **Aggiorna**, che salva i progressi e ricarica la pagina.

## Numero di versione: GIOCO.PATCH.BILANCIAMENTO (per esempio 1.2.3)

- **1ª cifra, gioco**: grandi cambiamenti o aggiunte.
- **2ª cifra, patch**: bug fix, aggiunte o modifiche minori.
- **3ª cifra, bilanciamento**: bilanciamento del gioco senza toccarne le meccaniche.

Ogni aumento azzera le cifre a destra (da 1.2.3: `game` → 2.0.0, `patch` → 1.3.0, `balance` → 1.2.4).

## Per ogni modifica che i giocatori devono ricevere

1. `node tools/release.js game|patch|balance` (oppure `X.Y.Z`).
2. Aggiungi la voce in cima a `changelog.js`, in tutte e cinque le lingue. Il tipo (gioco / patch / bilanciamento) si ricava da solo dalla cifra che cambia.
3. Fai il commit di `version.json`, `version.js`, `index.html` e `changelog.js` insieme alla modifica, poi il push su `main`.

Lo script tiene allineati `version.json`, `version.js` e il `?v=` di ogni script in `index.html`: il `?v=` diverso fa scaricare i file nuovi
invece delle copie vecchie nella cache del browser. `tests/version.test.js` fallisce se i tre non coincidono o se manca la voce del changelog.
La versione si vede in Impostazioni → Info e nella schermata iniziale; le novità si aprono dal pulsante accanto.

## App installabile (PWA)

`manifest.webmanifest` + `sw.js` + `icons/`. Il service worker usa la strategia «prima la rete»: online si ha sempre l'ultima versione (l'avviso di aggiornamento funziona come prima), offline l'ultima copia salvata. All'installazione mette in cache tutti gli script elencati in `index.html`, quindi un nuovo script aggiunto alla pagina viene incluso da solo. `version.json` e `sw.js` non passano mai dalla cache. Le icone PNG si rigenerano dall'icona SVG (la versione «maskable» ha il disegno ridotto nella zona sicura).

## Controllo dopo il rilascio

`node tools/check-live.js [url] [--wait=secondi]` verifica il sito pubblicato: versione online uguale a `version.json`, `index.html` e ogni script con il suo `?v=`, manifest, service worker e icone. Con `--wait=600` riprova finché GitHub Pages non si aggiorna. Lo lancia anche `.github/workflows/check.yml` a ogni push su `main` (prima i test, poi il controllo del sito): se fallisce, GitHub manda un'email.

## Classifica online

Collezione Firestore `leaderboard/{uid}` (soprannome, punti totali, rinascite): le regole sono in `firestore.rules` e vanno ripubblicate nella console Firebase a ogni modifica. Il soprannome non viene filtrato: se serve moderazione, si cancella la riga dalla console.
