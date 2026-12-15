# Dati anonimi di gioco

Servono solo a bilanciare il gioco (quali upgrade boostare o nerfare). Si raccolgono **solo con il consenso** del giocatore: finestra alla prima apertura e interruttore in Impostazioni → Dati. Se lo disattiva, il documento che era stato inviato viene cancellato.

## Cosa si raccoglie
Un documento Firestore `telemetry/{codice casuale}` per dispositivo, aggiornato ogni 5 minuti di gioco (e quando si lascia la pagina):
- versione del gioco, tipo di dispositivo (mobile/desktop), lingua;
- tempo di gioco, punti totali, righe, pezzi, rinascite, PP totali, numero di obiettivi;
- livelli attuali degli upgrade (negozio, prestigio, ripetibili) e, per ognuno, **dopo quanti secondi di gioco è stato comprato la prima volta**;
- contatori: miglior colpo, bombe, abilità usate, guadagni offline, eventi;
- impostazioni che influenzano il bilanciamento: bot acceso, modalità del bot compratore, gesti touch.

## Cosa NON si raccoglie
Nome, email, account, indirizzo IP (Firestore non lo salva nel documento), soprannome della classifica, testo libero. Il codice casuale sta solo nel `localStorage` del dispositivo e non è legato all'account.

## Come leggerli
Apri `stats.html` (non è linkata dal gioco), accedi con Google e leggi tabelle e indizi. Le regole in `firestore.rules` permettono la lettura **solo al tuo uid**: la pagina mostra l'uid dopo l'accesso, mettilo al posto di `SOSTITUISCI_CON_IL_TUO_UID` e ripubblica le regole.
