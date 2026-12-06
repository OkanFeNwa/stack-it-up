# Tetris Incrementale — design

## Intento
Gioco incrementale da browser a tema Tetris. Si parte giocando a mano, dopo pochi minuti si sblocca un bot che gioca da solo e il resto del gioco è farlo diventare più veloce e più intelligente, ingrandire il campo e sbloccare forme, abilità e valore dei blocchi. Deve durare a lungo (ore) ed essere semplice da capire.

## Obiettivi
- Fase manuale con controlli veri del Tetris (sposta, ruota, scendi), breve.
- Il bot gioca sul campo visibile e *si vede* migliorare.
- Progressione lunga tramite upgrade: velocità del bot, intelligenza, dimensione campo, forme, abilità, punti per blocco/linea.
- Salvataggio automatico, con pulsanti Esporta e Importa.

## Non-obiettivi (v1)
Multiplayer, backend, più campi contemporanei, prestigio, progresso offline, controlli touch.

## Anti-obiettivi
- Diventare solo numeri che salgono con il campo come scenografia.
- Bot stupido per sempre, o perfetto troppo presto.

## Approcci considerati
1. **Un campo vero + bot che migliora** — SCELTO dall'utente. Leggibile, si vede il bot imparare. Meno crescita esplosiva.
2. Tanti campi da subito — numeri più esplosivi, perde la leggibilità.
3. Campo come scenografia — più facile, meno interessante.
Possibile evoluzione futura: 1 → 2 (campi extra calcolati come "resa al secondo").

## Decisioni dell'utente
- Fase manuale con controlli veri (A).
- Automazione sbloccata presto, poi migliorabile all'infinito.
- Si potenziano: velocità e intelligenza del bot, grandezza campo, forme, abilità, punti dei blocchi.

## Mie scelte (da correggere)
- Singolo `index.html` con JavaScript puro e canvas, nessuna libreria; salvataggio in `localStorage`.
- Selettore di lingua (richiesto dall'utente). Tutti i testi stanno in un dizionario per lingua nello stesso file; lingua iniziale dal browser, scelta salvata. Lingue iniziali (mia scelta): italiano, inglese, spagnolo, francese, tedesco; aggiungerne è aggiungere un blocco di testi.
- Nome: titolo provvisorio "Tetris Incrementale" (nome definitivo da scegliere, è una stringa nel dizionario). Il nome "Tetris" è un marchio registrato: per un regalo privato va bene, ma un titolo diverso evita problemi se il link circola.
- Campo iniziale piccolo (circa 6x12), da ingrandire con gli upgrade.
- Forme: si parte dai 7 tetramini standard del Tetris (I, O, T, S, Z, J, L). Gli upgrade sbloccano poi pezzi extra (es. pentamini, pezzi speciali).
- Hosting (da decidere): file statico, vedi sezione sotto.
- Valuta = punti da linee completate (con valore per blocco/linea potenziabile).
- Se il campo si riempie: si svuota con una piccola penalità, niente game over.
- Bot: valuta ogni posizione possibile con un'euristica (altezza, buchi, irregolarità, linee) e sceglie la migliore. "Intelligenza" = meno errori casuali, più anteprime dei pezzi, hold. "Velocità" = pezzi al secondo; oltre un limite si accelera l'animazione.
- Abilità di esempio: bomba, rallentare il tempo, pezzo dorato, hold, bonus combo.
- Tempo target per sbloccare il bot: 2-3 minuti.

## Hosting
Scelto dall'utente: **GitHub Pages** (sito statico, nessun server). Indirizzo del tipo `utente.github.io/nome-repo`. Il repository dev'essere pubblico sul piano gratuito: il codice sarà visibile, ma non contiene segreti. Il salvataggio vive nel `localStorage` legato all'indirizzo, quindi il nome del repo va scelto prima della consegna. Per proteggere il progresso: **pulsanti Esporta/Importa salvataggio** (file di testo/JSON scaricabile e ricaricabile).

## Lasciato al costruttore
Costi e curva di bilanciamento, grafica e feedback, formato dei grandi numeri, lista esatta degli upgrade e delle abilità.
