(function () {
  // Obiettivi: solo traguardi da raggiungere, nessun bonus al gioco.
  // `kind` dice cosa si misura (vedi `value`); `goal` è la soglia. Il testo della descrizione viene da i18n (achD_<kind> con {n}, oppure achD_<id> per gli speciali).
  // Le statistiche a vita stanno in s.st: i contatori che si azzerano con la rinascita (lines, earned, time) vi vengono sommati da prestige().
  const N = (id, kind, goal, name) => ({ id, kind, goal, name });
  const ACHIEVEMENTS = [
    N('lines1', 'lines', 10, ['First lines', 'Prime righe', 'Primeras líneas', 'Premières lignes', 'Erste Reihen']),
    N('lines2', 'lines', 100, ['Century', 'Un centinaio', 'Centenar', 'Centaine', 'Hundert']),
    N('lines3', 'lines', 1000, ['Tower builder', 'Costruttore di torri', 'Constructor de torres', 'Bâtisseur de tours', 'Turmbauer']),
    N('lines4', 'lines', 10000, ['Skyscraper', 'Grattacielo', 'Rascacielos', 'Gratte-ciel', 'Wolkenkratzer']),
    N('earn1', 'earned', 1e3, ['Pocket change', 'Spiccioli', 'Calderilla', 'Petite monnaie', 'Kleingeld']),
    N('earn2', 'earned', 1e5, ['Piggy bank', 'Salvadanaio', 'Hucha', 'Tirelire', 'Sparschwein']),
    N('earn3', 'earned', 1e7, ['Millionaire', 'Milionario', 'Millonario', 'Millionnaire', 'Millionär']),
    N('earn4', 'earned', 1e9, ['Tycoon', 'Magnate', 'Magnate', 'Magnat', 'Tycoon']),
    N('earn5', 'earned', 1e12, ['Beyond counting', 'Oltre ogni conto', 'Sin cuenta', 'Hors de prix', 'Unzählbar']),
    N('time1', 'time', 3600, ['Warming up', 'Si comincia', 'Calentando', 'Échauffement', 'Aufwärmen']),
    N('time2', 'time', 36000, ['Dedicated', 'Dedizione', 'Dedicación', 'Dévoué', 'Hingabe']),
    N('reb1', 'prestiges', 1, ['Reborn', 'Rinato', 'Renacido', 'Renaissance', 'Wiedergeboren']),
    N('reb2', 'prestiges', 5, ['Again and again', 'Ancora e ancora', 'Una y otra vez', 'Encore et encore', 'Immer wieder']),
    N('reb3', 'prestiges', 10, ['Eternal cycle', 'Ciclo eterno', 'Ciclo eterno', 'Cycle éternel', 'Ewiger Kreislauf']),
    N('clear1', 'best', 4, ['Four at once', 'Quattro in un colpo', 'Cuatro de golpe', 'Quatre d’un coup', 'Vier auf einen Streich']),
    N('clear2', 'best', 8, ['Mega clear', 'Pulizia totale', 'Limpieza total', 'Grand nettoyage', 'Großreinemachen']),
    N('bomb1', 'bombs', 10, ['Demolition', 'Demolizione', 'Demolición', 'Démolition', 'Abriss']),
    N('bomb2', 'bombs', 100, ['Bomb squad', 'Artificiere', 'Artificiero', 'Artificier', 'Sprengmeister']),
    N('skill1', 'skills', 50, ['Skilled', 'Abile', 'Habilidoso', 'Habile', 'Geschickt']),
    N('skill2', 'skills', 500, ['Master of skills', 'Maestro delle abilità', 'Maestro de habilidades', 'Maître des capacités', 'Meister der Fähigkeiten']),
    N('away1', 'away', 1, ['Welcome back', 'Bentornato', 'Bienvenido de vuelta', 'Bon retour', 'Willkommen zurück']),
    N('away2', 'away', 20, ['Never sleeps', 'Non dorme mai', 'Nunca duerme', 'Ne dort jamais', 'Schläft nie']),
    N('bot', 'bot', 1, ['Hands free', 'Senza mani', 'Sin manos', 'Mains libres', 'Freihändig']),
    N('skills5', 'skills5', 1, ['Full toolbox', 'Cassetta completa', 'Caja completa', 'Boîte à outils complète', 'Voller Werkzeugkasten']),
    N('extra', 'extra', 1, ['Piece collector', 'Collezionista di pezzi', 'Coleccionista de piezas', 'Collectionneur de pièces', 'Teilesammler']),
    N('tree', 'tree', 1, ['Fully grown', 'Albero completo', 'Árbol completo', 'Arbre complet', 'Voll ausgebaut']),
    N('cloud', 'cloud', 1, ['In the cloud', 'Tra le nuvole', 'En la nube', 'Dans les nuages', 'In der Cloud']),
  ];
  const LANGS = ['en', 'it', 'es', 'fr', 'de'];
  const nameOf = (a, lang) => a.name[Math.max(0, LANGS.indexOf(lang))];
  const lvl = (s, id) => (s.lv && s.lv[id]) || 0;
  const st = (s, k) => (s.st && s.st[k]) || 0;
  // statistiche a vita: quelle che si azzerano a ogni rinascita sono la somma di quelle già "incassate" e della partita in corso
  const life = (s, k) => st(s, k) + (s[k] || 0);
  const treeDone = (s, P) => P.every((u) => ((s.plv && s.plv[u.id]) || 0) >= u.max);
  const needP = ['skillBomb', 'skillGold', 'skillTurbo', 'skillLaser', 'skillRain'];

  // valore attuale (e soglia) di un obiettivo; P = albero del prestigio, passato da chi chiama (upgrades.js)
  function value(s, a, P) {
    switch (a.kind) {
      case 'lines': return life(s, 'lines');
      case 'earned': return life(s, 'earned');
      case 'time': return life(s, 'time');
      case 'prestiges': return s.prestiges || 0;
      case 'best': return st(s, 'best');
      case 'bombs': return st(s, 'bombs');
      case 'skills': return st(s, 'skills');
      case 'away': return st(s, 'away');
      case 'bot': return lvl(s, 'botUnlock') || (s.plv && s.plv.pBot) ? 1 : 0;
      case 'skills5': return needP.every((id) => lvl(s, id) > 0 || st(s, 'own_' + id)) ? 1 : 0;
      case 'extra': return lvl(s, 'extraPieces') >= 10 || st(s, 'extraMax') ? 1 : 0;
      case 'tree': return treeDone(s, P) ? 1 : 0;
      case 'cloud': return st(s, 'cloud') ? 1 : 0;
    }
    return 0;
  }
  const done = (s, a, P) => value(s, a, P) >= a.goal;
  // quelli raggiunti ora e non ancora registrati in s.ach
  const fresh = (s, P) => ACHIEVEMENTS.filter((a) => !(s.ach && s.ach[a.id]) && done(s, a, P)).map((a) => a.id);
  // Ricordo che si è posseduto qualcosa anche se poi la rinascita azzera i livelli (per i due obiettivi "una volta sola").
  function remember(s) {
    let ch = false; const o = { ...(s.st || {}) };
    for (const id of needP) if (lvl(s, id) > 0 && !o['own_' + id]) { o['own_' + id] = 1; ch = true; }
    if (lvl(s, 'extraPieces') >= 10 && !o.extraMax) { o.extraMax = 1; ch = true; }
    return ch ? o : null;
  }
  const api = { ACHIEVEMENTS, achName: nameOf, achValue: value, achDone: done, achFresh: fresh, achRemember: remember, achLife: life };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
