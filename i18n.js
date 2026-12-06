(function () {
  const STRINGS = {
    en: {
      title: 'Incremental Blocks', next: 'Next', sound: 'Sound', points: 'Points', shop: 'Upgrades', language: 'Language',
      export: 'Export save', import: 'Import save', importError: 'Invalid save file. Nothing was changed.',
      importOk: 'Save imported!', controls: '←/→ move · ↑ or X rotate · ↓ soft drop · Space hard drop · B bomb · G gold · T turbo',
      manual: 'Manual mode — unlock the bot!', botOn: 'Bot is playing', max: 'MAX', level: 'Lv.',
      up_botUnlock: 'Unlock bot', up_botSpeed: 'Bot speed', up_botIntel: 'Bot intelligence', up_lookahead: 'Bot preview',
      up_boardW: 'Board width', up_boardH: 'Board height', up_blockValue: 'Block value', up_lineMult: 'Line multiplier',
      up_extraPieces: 'Extra pieces', up_skillBomb: 'Skill: Bomb', up_skillGold: 'Skill: Gold pieces', up_skillTurbo: 'Skill: Turbo',
      overflow: 'Board full! Cleared (penalty).',
    },
    it: {
      title: 'Blocchi Incrementali', next: 'Prossimo', sound: 'Suoni', points: 'Punti', shop: 'Potenziamenti', language: 'Lingua',
      export: 'Esporta salvataggio', import: 'Importa salvataggio', importError: 'File di salvataggio non valido. Non è cambiato nulla.',
      importOk: 'Salvataggio importato!', controls: '←/→ muovi · ↑ o X ruota · ↓ scendi · Spazio caduta · B bomba · G oro · T turbo',
      manual: 'Modalità manuale — sblocca il bot!', botOn: 'Il bot sta giocando', max: 'MAX', level: 'Liv.',
      up_botUnlock: 'Sblocca il bot', up_botSpeed: 'Velocità bot', up_botIntel: 'Intelligenza bot', up_lookahead: 'Anteprima bot',
      up_boardW: 'Larghezza campo', up_boardH: 'Altezza campo', up_blockValue: 'Valore blocchi', up_lineMult: 'Moltiplicatore linee',
      up_extraPieces: 'Pezzi extra', up_skillBomb: 'Abilità: Bomba', up_skillGold: 'Abilità: Pezzi d\'oro', up_skillTurbo: 'Abilità: Turbo',
      overflow: 'Campo pieno! Svuotato (penalità).',
    },
    es: {
      title: 'Bloques Incrementales', next: 'Siguiente', sound: 'Sonido', points: 'Puntos', shop: 'Mejoras', language: 'Idioma',
      export: 'Exportar partida', import: 'Importar partida', importError: 'Archivo no válido. No se cambió nada.',
      importOk: '¡Partida importada!', controls: '←/→ mover · ↑ o X girar · ↓ bajar · Espacio caída · B bomba · G oro · T turbo',
      manual: 'Modo manual — ¡desbloquea el bot!', botOn: 'El bot está jugando', max: 'MÁX', level: 'Nv.',
      up_botUnlock: 'Desbloquear bot', up_botSpeed: 'Velocidad del bot', up_botIntel: 'Inteligencia del bot', up_lookahead: 'Vista previa del bot',
      up_boardW: 'Ancho del tablero', up_boardH: 'Alto del tablero', up_blockValue: 'Valor de bloques', up_lineMult: 'Multiplicador de líneas',
      up_extraPieces: 'Piezas extra', up_skillBomb: 'Habilidad: Bomba', up_skillGold: 'Habilidad: Piezas de oro', up_skillTurbo: 'Habilidad: Turbo',
      overflow: '¡Tablero lleno! Vaciado (penalización).',
    },
    fr: {
      title: 'Blocs Incrémentaux', next: 'Suivant', sound: 'Son', points: 'Points', shop: 'Améliorations', language: 'Langue',
      export: 'Exporter la sauvegarde', import: 'Importer la sauvegarde', importError: 'Fichier invalide. Rien n\'a été modifié.',
      importOk: 'Sauvegarde importée !', controls: '←/→ déplacer · ↑ ou X pivoter · ↓ descendre · Espace chute · B bombe · G or · T turbo',
      manual: 'Mode manuel — débloquez le bot !', botOn: 'Le bot joue', max: 'MAX', level: 'Niv.',
      up_botUnlock: 'Débloquer le bot', up_botSpeed: 'Vitesse du bot', up_botIntel: 'Intelligence du bot', up_lookahead: 'Aperçu du bot',
      up_boardW: 'Largeur du plateau', up_boardH: 'Hauteur du plateau', up_blockValue: 'Valeur des blocs', up_lineMult: 'Multiplicateur de lignes',
      up_extraPieces: 'Pièces supplémentaires', up_skillBomb: 'Compétence : Bombe', up_skillGold: 'Compétence : Pièces d\'or', up_skillTurbo: 'Compétence : Turbo',
      overflow: 'Plateau plein ! Vidé (pénalité).',
    },
    de: {
      title: 'Inkrementelle Blöcke', next: 'Nächstes', sound: 'Ton', points: 'Punkte', shop: 'Upgrades', language: 'Sprache',
      export: 'Spielstand exportieren', import: 'Spielstand importieren', importError: 'Ungültige Datei. Nichts wurde geändert.',
      importOk: 'Spielstand importiert!', controls: '←/→ bewegen · ↑ oder X drehen · ↓ senken · Leertaste fallen · B Bombe · G Gold · T Turbo',
      manual: 'Manueller Modus — schalte den Bot frei!', botOn: 'Der Bot spielt', max: 'MAX', level: 'St.',
      up_botUnlock: 'Bot freischalten', up_botSpeed: 'Bot-Tempo', up_botIntel: 'Bot-Intelligenz', up_lookahead: 'Bot-Vorschau',
      up_boardW: 'Spielfeldbreite', up_boardH: 'Spielfeldhöhe', up_blockValue: 'Blockwert', up_lineMult: 'Linien-Multiplikator',
      up_extraPieces: 'Extra-Teile', up_skillBomb: 'Fähigkeit: Bombe', up_skillGold: 'Fähigkeit: Goldteile', up_skillTurbo: 'Fähigkeit: Turbo',
      overflow: 'Feld voll! Geleert (Strafe).',
    },
  };
  const t = (lang, key) => (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
  const detectLang = (nav) => { const l = String(nav || '').slice(0, 2).toLowerCase(); return STRINGS[l] ? l : 'en'; };

  const api = { STRINGS, t, detectLang };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
