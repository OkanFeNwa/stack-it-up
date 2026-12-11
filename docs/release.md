# Pubblicare una nuova versione

Chi ha il gioco aperto controlla `version.json` (all'apertura, ogni 10 minuti e quando torna sulla scheda). Se la versione sul sito è
più nuova di quella caricata, compare l'avviso con il pulsante **Aggiorna**, che salva i progressi e ricarica la pagina.

Per ogni modifica che i giocatori devono ricevere:

1. `node tools/release.js` (aumenta l'ultima cifra), oppure `node tools/release.js minor|major|X.Y.Z`.
2. Fai il commit di `version.json`, `version.js` e `index.html` insieme alla modifica, poi il push su `main`.

Lo script tiene allineati `version.json`, `version.js` e il `?v=` di ogni script in `index.html`: il `?v=` diverso fa scaricare i file nuovi
invece delle copie vecchie nella cache del browser. `tests/version.test.js` fallisce se i tre non coincidono.
La versione si vede in Impostazioni → Info.
