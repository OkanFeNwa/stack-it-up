# Tetris Incrementale Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Un gioco incrementale a tema Tetris da browser: fase manuale, poi bot che migliora, upgrade, 5 lingue, esporta/importa salvataggio.

**Architecture:** File JS classici (no moduli, così `index.html` funziona anche con doppio clic) che attaccano le loro funzioni a `window.TI`; ogni file di logica esporta anche con `module.exports` per i test in Node. Logica pura (`core`, `bot`, `upgrades`, `save`, `i18n`) separata dal rendering/DOM (`main.js`).

**Tech Stack:** HTML + JavaScript puro + canvas, test con `node --test` (nessuna dipendenza). Host: GitHub Pages.

**Spec:** `design.md`

## Global Constraints
- Nessuna libreria, nessun build step, nessun server.
- Campo iniziale 6x12; 7 tetramini standard (I, O, T, S, Z, J, L) dall'inizio.
- Campo pieno: si svuota con piccola penalità, niente game over.
- Bot sbloccabile dopo circa 2-3 minuti di gioco manuale.
- Lingue: it, en, es, fr, de; lingua iniziale dal browser, scelta salvata.
- Titolo provvisorio "Tetris Incrementale" (stringa `title` nel dizionario).
- Salvataggio automatico in `localStorage` + pulsanti Esporta/Importa (file JSON).

## Review Focus
- Pezzo che ruota contro il muro o la pila: deve spostarsi (wall kick semplice) o non ruotare, mai uscire dal campo.
- Più linee completate insieme: punteggio crescente e righe sopra che scendono correttamente.
- Import di un file non valido o di versione vecchia: errore chiaro, il salvataggio attuale resta intatto.
- Numeri molto grandi: devono restare leggibili (abbreviazioni) e non diventare `NaN`/`Infinity`.
- Ingrandire il campo con un pezzo in caduta o con blocchi già sul campo: la pila resta valida.

---

### Task 1: Motore del campo (`core.js`)

**Files:** Create `core.js`, `tests/core.test.js`

**Interfaces:**
- Produces:
  - `PIECES: {I,O,T,S,Z,J,L}` → ciascuno array di rotazioni, ogni rotazione array di `[x,y]`.
  - `newBoard(w, h) -> {w, h, cells: number[][]}` (0 = vuoto).
  - `collides(board, piece) -> boolean` con `piece = {type, rot, x, y}`.
  - `rotate(board, piece, dir) -> piece` (prova spostamenti x di 0, ±1, ±2; se nessuno va, restituisce il pezzo invariato).
  - `lock(board, piece) -> {board, cleared}` (fissa il pezzo e rimuove le righe piene; `cleared` = numero righe).
  - `resize(board, w, h) -> board` (conserva i blocchi esistenti ancorati in basso a sinistra).

- [ ] **Step 1: test** in `tests/core.test.js`: `lock completa una riga e la rimuove` (cleared === 1, riga superiore scesa); `lock 2 righe insieme dà cleared 2`; `rotate vicino al muro non esce dal campo` (dopo rotate, `collides` è false); `resize non perde blocchi` (conta celle piene uguale prima e dopo ingrandimento).
- [ ] **Step 2:** `node --test tests/core.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** implementare `core.js` come da interfacce; esportare con `module.exports` e `window.TI`.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** commit `feat: core board engine`.

### Task 2: Bot (`bot.js`)

**Files:** Create `bot.js`, `tests/bot.test.js`

**Interfaces:**
- Consumes: `collides`, `lock`, `rotate`, `PIECES` da Task 1.
- Produces: `chooseMove(board, type, level, rng) -> {rot, x}` dove `level = {noise: 0..1, lookahead: 0|1}` e `rng() -> 0..1`.
  - Valuta ogni (rot, x) valido con punteggio = −altezza aggregata·a − buchi·b − irregolarità·c + righe·d (pesi costanti in cima al file).
  - Con probabilità `noise` sceglie una mossa a caso tra le valide invece della migliore.

- [ ] **Step 1: test:** `noise 0 sceglie sempre la mossa che completa una riga quando esiste` (campo costruito a mano, tipo I su riga con 1 buco largo); `noise 1 restituisce sempre una mossa valida` (con rng fisso); `nessun hole creato se esiste mossa senza buchi`.
- [ ] **Step 2:** `node --test tests/bot.test.js` → FAIL.
- [ ] **Step 3:** implementare `chooseMove`. `lookahead` 1 = somma del miglior punteggio del pezzo successivo (parametro opzionale `nextType`).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** commit `feat: heuristic bot`.

### Task 3: Economia e upgrade (`upgrades.js`)

**Files:** Create `upgrades.js`, `tests/upgrades.test.js`

**Interfaces:**
- Produces:
  - `UPGRADES`: lista di `{id, baseCost, growth, max, effect}`; id iniziali: `botUnlock`, `botSpeed`, `botIntel`, `lookahead`, `boardW`, `boardH`, `blockValue`, `lineMult`, `extraPieces`, `skillBomb`, `skillSlow`, `skillHold`.
  - `cost(id, level) -> number` (= `baseCost·growth^level`, arrotondato).
  - `buy(state, id) -> state|null` (null se punti insufficienti o al massimo).
  - `scoreForClear(state, lines) -> number` (cresce più che linearmente con `lines`, applica `blockValue` e `lineMult`).
  - `botLevel(state) -> {noise, lookahead, piecesPerSec}`.
  - `fmt(n) -> string` (1.2K, 3.4M, …, notazione `e` oltre 1e33; mai NaN).

- [ ] **Step 1: test:** `buy deduce i punti e alza il livello`; `buy senza punti → null`; `scoreForClear(4 linee) > 4·scoreForClear(1 linea)`; `fmt(1500) === '1.5K'`; `fmt(1e40)` non contiene `NaN`/`Infinity`; `botLevel noise cala al salire di botIntel`.
- [ ] **Step 2:** `node --test tests/upgrades.test.js` → FAIL.
- [ ] **Step 3:** implementare; costo di `botUnlock` tarato per ~2-3 min di gioco manuale (valore di partenza 50 punti, da regolare giocando).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** commit `feat: upgrades and economy`.

### Task 4: Salvataggio e lingue (`save.js`, `i18n.js`)

**Files:** Create `save.js`, `i18n.js`, `tests/save.test.js`, `tests/i18n.test.js`

**Interfaces:**
- Produces:
  - `serialize(state) -> string` (JSON con `version: 1`); `deserialize(text) -> {ok: true, state} | {ok: false, error}`.
  - `STRINGS: {it,en,es,fr,de}`, ognuna con le stesse chiavi; `t(lang, key) -> string` (fallback a `en`, poi alla chiave); `detectLang(navigatorLanguage) -> 'it'|'en'|...` (default `en`).

- [ ] **Step 1: test:** `deserialize(serialize(s))` ridà lo stesso stato; `deserialize('non json')` → `{ok:false}`; `deserialize` con `version` sconosciuta → `{ok:false}`; `tutte le lingue hanno le stesse chiavi di en`; `detectLang('fr-CA') === 'fr'`; `detectLang('ja') === 'en'`.
- [ ] **Step 2:** `node --test tests/` → FAIL.
- [ ] **Step 3:** implementare; testi per tutte le chiavi dell'interfaccia (titolo, punti, shop, nomi upgrade, pulsanti esporta/importa/lingua, messaggio errore import).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** commit `feat: save format and i18n`.

### Task 5: Gioco nel browser (`index.html`, `main.js`)

**Files:** Create `index.html`, `main.js`

**Interfaces:**
- Consumes: tutto da `window.TI` (Task 1-4).
- Produces: pagina giocabile con canvas del campo, pannello punti/upgrade, selettore lingua, pulsanti Esporta/Importa.

- [ ] **Step 1:** `index.html` carica in ordine `core.js, bot.js, upgrades.js, save.js, i18n.js, main.js`; canvas + pannello shop + `<select>` lingua + due pulsanti.
- [ ] **Step 2:** `main.js`: loop con `requestAnimationFrame`; fase manuale (frecce = sposta/scendi, su o `X` = ruota, spazio = caduta rapida); caduta lenta; quando il campo si riempie → svuota e sottrae piccola penalità (mai sotto 0).
- [ ] **Step 3:** dopo `botUnlock` il bot gioca sul campo visibile chiamando `chooseMove` a `piecesPerSec` pezzi/s (oltre ~10/s non anima ogni passo, assegna le linee subito).
- [ ] **Step 4:** shop con i bottoni `buy`; effetti di `boardW/boardH` tramite `resize` mantenendo i blocchi; abilità attivabili con tasti/pulsanti.
- [ ] **Step 5:** salvataggio automatico ogni 5 s e a ogni acquisto; Esporta scarica `tetris-incrementale-save.json`; Importa legge un file e, solo se `deserialize` è ok, sostituisce lo stato (altrimenti mostra `t(lang,'importError')` e non tocca nulla).
- [ ] **Step 6: verifica manuale:** aprire `index.html`; giocare fino a sbloccare il bot; comprare 3 upgrade; cambiare lingua; esportare, ricaricare la pagina, importare il file → stato identico; importare un file di testo qualsiasi → messaggio di errore.
- [ ] **Step 7:** commit `feat: playable game`.

### Task 6: Pubblicazione su GitHub Pages

**Files:** nessuno nuovo (o `README.md` breve)

- [ ] **Step 1:** l'utente crea un repository pubblico con il nome scelto (definitivo, vedi spec) e carica i file.
- [ ] **Step 2:** Settings → Pages → branch `main`, cartella root.
- [ ] **Step 3:** aprire `https://<utente>.github.io/<repo>/`, ripetere la verifica di Task 5 Step 6 sull'indirizzo reale.

## Self-review
- Spec coperta: fase manuale, bot, upgrade (velocità, intelligenza, campo, forme, abilità, valore blocchi), lingue, esporta/importa, hosting.
- Non coperto di proposito: prestigio, più campi, offline, touch (non-obiettivi).
- Nomi coerenti tra task (`chooseMove`, `botLevel`, `resize`, `deserialize`).
