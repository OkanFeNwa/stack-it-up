# Albero del prestigio — design

## Intento
La rinascita deve dare due cose insieme: partite successive più veloci e abilità nuove che prima non esistevano. Il negozio attuale dei PP (4 upgrade numerici) diventa un albero: al centro il Bot permanente, intorno tre rami. Per ottenere le abilità nuove bisogna prima investire negli upgrade vecchi.

## Obiettivi
- Ogni rinascita dà qualcosa di nuovo da provare, non solo numeri.
- Le partite successive scendono da ~140 min (prima) verso 45–60 min dopo 5–6 rinascite, mai sotto i 40.
- Le abilità nuove restano utili con il bot attivo.
- Salvataggi vecchi compatibili.

## Non-obiettivi
Più valute, reset secondari, respec dell'albero (si valuta dopo), schermata a più pagine.

## Anti-obiettivi
- Albero dove si comprano solo i bonus numerici e le abilità restano ignorate.
- Abilità che col bot non servono.

## Approcci considerati
1. Negozio unico più grande — semplice ma le abilità finiscono in fondo alla lista.
2. Abilità sbloccate dal numero di rinascite — novità garantita, ma nessuna scelta.
3. **Albero con prerequisiti (SCELTO dall'utente)**, centro = Bot permanente, tre rami (economia, velocità di partenza, abilità), abilità nuove dietro le vecchie.

## Fatto importante trovato nel codice
Oggi le abilità (bomba, oro, turbo) si attivano a mano con il pulsante: il bot non le usa. Quindi "il bot le sfrutta" non è vero oggi. Soluzione: nodo **Bot attiva abilità** nell'albero, così anche le abilità si automatizzano.

## L'albero
Tutti i nodi richiedono il Bot permanente (root). `plv` salva i livelli come oggi.

| Nodo (id) | Livelli | Effetto | Richiede (oltre al root) |
|---|---|---|---|
| Bot permanente (`pBot`) | 1 | si parte col bot sbloccato | — |
| Eredità (`pIncome`) | 25 | +20% punti/livello | — |
| Sconto (`pCost`) | 10 | −4% costi/livello | — |
| Capitale iniziale (`pStart`) | 5 | punti di partenza | — |
| Sconto II (`pCost2`) | 5 | altri −2% costi/livello (tetto totale −50%) | Sconto ≥ 5 |
| Partenza veloce (`pFast`) | 5 | si parte con +3 livelli/livello di velocità e intelligenza del bot | Capitale ≥ 2 |
| Bomba iniziale (`pBomb`) | 1 | si parte con la Bomba al lv 1 | Capitale ≥ 1 |
| Oro iniziale (`pGold`) | 1 | si parte con Pezzi dorati al lv 1 | Sconto ≥ 3 |
| Turbo iniziale (`pTurbo`) | 1 | si parte con Turbo al lv 1 | Oro iniziale + Capitale ≥ 3 |
| Bot attiva abilità (`pAuto`) | 1 | il bot usa da solo le abilità possedute quando sono pronte (con soglie, vedi sotto) | Bomba iniziale |
| **Laser** (`pLaser`) | 1 | sblocca nel negozio della partita l'abilità Laser | Bomba iniziale + Eredità ≥ 5 |
| **Pioggia d'oro** (`pRain`) | 1 | sblocca l'abilità Pioggia d'oro | Oro iniziale + Eredità ≥ 10 |
| **Catena TNT** (`pChain`) | 1 | sblocca il potenziamento Catena TNT della bomba | Turbo iniziale + Sconto ≥ 6 |

Costi in PP (partenza, da tarare col simulatore): Bot permanente 1, Bomba iniziale 3, Oro iniziale 4, Bot attiva abilità 4, Laser 6, Pioggia d'oro 8, Turbo iniziale 8, Catena TNT 12, Sconto II 4×1.8^lv, Partenza veloce 3×1.8^lv; i quattro nodi esistenti restano come ora (Bot permanente scende da 3 a 1).

## Abilità nuove (in partita)
Appaiono nel gruppo Abilità del negozio solo se il nodo è comprato; si pagano con i punti come le altre.
- **Laser** (`skillLaser`, max 5 lv): cancella le righe più basse (1 riga, +1 ogni 2 livelli) e le paga come completate (con moltiplicatore oro). Cooldown base 75 s, −livello.
- **Pioggia d'oro** (`skillRain`, max 5 lv): trasforma in oro le N righe più alte della pila (N = 2 + livello), con la solita probabilità di diamante. Cooldown 90 s.
- **Catena TNT** (`bombChain`, max 3 lv): dopo l'esplosione partono 2 + livello mini-esplosioni (raggio 1) da celle vicine al bordo del cerchio. Si compra a punti come potenziamento della bomba.

## Bot e abilità
Con `pAuto` il bot, a ogni tick, usa un'abilità posseduta e pronta quando: Bomba se la colonna più alta ≥ 60% dell'altezza; Laser se ≥ 70%; Pioggia d'oro se ≥ 50% e ci sono blocchi non oro; Oro se ci sono blocchi non oro; Turbo sempre quando pronto. Il pulsante manuale resta. Rispetta l'interruttore del bot.

## Interfaccia
La scheda Prestigio mostra l'albero: nodi in cerchio collegati da linee (SVG), centro in evidenza. Nodo bloccato = grigio con "Richiede …"; acquistabile = bordo luminoso; comprato = pieno. Tocco su un nodo apre costo/descrizione e pulsante Compra (stesso schema a due passi già usato dove serve). Sul telefono l'albero scorre/si ingrandisce con trascinamento. Testi in 5 lingue.

## Salvataggio e compatibilità
Gli id esistenti (`pIncome`, `pCost`, `pStart`, `pBot`) restano; nuovi id aggiunti in `plv`, validati come interi non negativi. Chi ha già Bot ereditato mantiene il nodo. Nessuna migrazione.

## Test e bilanciamento
- Test node su: prerequisiti (non si compra senza requisiti), costi, effetti all'avvio dopo `prestige()`, nuove abilità e Catena TNT, validazione salvataggio, auto-uso del bot.
- Il simulatore (`tools/sim.js`) viene esteso con una politica di acquisto PP e rieseguito per 6 rinascite; si regola costo dei nodi e `PRESTIGE_BASE` fino a rispettare gli obiettivi di durata.

## Lasciato al costruttore
Posizioni esatte dei nodi nell'albero, grafica di Laser/Pioggia/Catena (animazione e icone), suoni, numeri fini dei cooldown, testi delle descrizioni.

## Cumulo tra rinascite (aggiunto)
I nodi che sbloccano un'abilità (`pBomb`, `pGold`, `pTurbo`, `pLaser`, `pRain`, `pChain`) fanno partire ogni partita con quell'abilità già al livello 1, e questo resta a ogni rinascita. Comprare un nodo nella finestra dell'albero vale subito, nella partita appena iniziata (livelli e, per Capitale iniziale, i punti). Ritocchi successivi: la Catena TNT richiede anche la Bomba iniziale; soglia di rinascita ×1.5 a ogni rinascita; PP = 3·√(punti/soglia)·bonus tempo (+25%/ora, tetto ×3).
