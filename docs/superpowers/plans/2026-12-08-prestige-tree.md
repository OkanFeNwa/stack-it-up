# Albero del prestigio — piano di implementazione

> Esecuzione: nativa, in questa sessione (l'utente ha chiesto di procedere subito).

**Goal:** sostituire il negozio PP con l'albero del design, con abilità nuove (Laser, Pioggia d'oro, Catena TNT) e uso automatico delle abilità da parte del bot.
**Spec:** `docs/superpowers/specs/2026-12-08-prestige-tree-design.md`
**Tech:** JS vanilla, test `node:test` (`for f in tests/*.js; do node $f; done`).

## Global Constraints
- Id esistenti (`pIncome`, `pCost`, `pStart`, `pBot`) invariati; `plv` validato come interi ≥ 0.
- Testi in 5 lingue (en, it, es, fr, de). Nessuna menzione del "regalo".
- Nessun `confirm()`; conferma rinascita in pagina come oggi.

## Review Focus
- Nodo comprato senza requisiti (deve fallire). Nodo senza Bot permanente (fallisce).
- Salvataggio vecchio con `pBot` ma senza i nuovi nodi: si apre e funziona.
- Laser con campo vuoto o con meno righe del previsto: nessun errore, nessun punto.
- Auto-uso: mai con bot spento o senza `pAuto`; mai con abilità in cooldown.

## Task 1 — core: `clearBottom(board, n)` (core.js, tests/core.test.js)
Produce `{board, cleared, rows, mult}` come `lock`, togliendo le `n` righe non vuote più in basso (mult = media valore celle). Test: 2 righe piene+1 vuota → cleared 2, board con righe sopra scese; campo vuoto → cleared 0; riga con oro → mult > 1.

## Task 2 — upgrades.js (tests/upgrades.test.js)
- `PRESTIGE` con `req: [[id, livello]]`; `prestigeMissing(s,id)`; `buyPrestige` rifiuta se manca qualcosa o manca `pBot` (per i nodi non-root). Costi del design.
- `discount` = max(0.5, 1 − 0.04·pCost − 0.02·pCost2).
- `prestige()` imposta `lv` di partenza: botUnlock (pBot), botSpeed e botIntel = min(50, 3·pFast), skillBomb/skillGold/skillTurbo = 1 se pBomb/pGold/pTurbo.
- Nuovi upgrade `skillLaser`, `skillRain`, `bombChain` (group skills, campo `needP`); `shopView` li mostra solo se il nodo `needP` è posseduto.
- Helper `laserRows`, `rainRows`, `chainCount`, `skillCooldown` per laser/rain; `autoSkills(s, cd, fill, plain)` → id pronti da usare (richiede `pAuto`).

## Task 3 — main.js, save.js, icons.js
`useSkill` per Laser e Pioggia; catena in `explode`; auto-uso nel `frame` quando il bot è acceso; chiavi tasto `skillLaser: 'l'`, `skillRain: 'r'`; icone.

## Task 4 — UI albero (main.js, index.html)
`buildPrestige` mostra albero SVG scorrevole; nodo selezionato → dettaglio con requisiti, costo, Compra.

## Task 5 — i18n 5 lingue, simulatore (tools/sim.js), taratura costi, commit/push, pubblicazione anteprima.
