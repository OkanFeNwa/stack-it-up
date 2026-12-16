(function () {
  // Registro delle novità, dalla più recente alla più vecchia. Ogni versione che esce ha la sua voce (un test lo controlla).
  // Il tipo (gioco / patch / bilanciamento) si ricava da cosa cambia rispetto alla voce precedente: vedi tools/release.js.
  const CHANGELOG = [
    { v: '1.24.0', date: '2026-12-16', notes: {
      en: ['Fix: offline earnings now measure time away with the server clock, not the device clock. Moving the device date forward no longer gives offline earnings. Offline earnings are granted once the server time is known (a connection is needed when opening the game).'],
      it: ['Correzione: il guadagno offline ora misura il tempo lontano con l\'ora del server e non con l\'orologio del dispositivo. Spostare la data del dispositivo in avanti non dà più guadagni offline. Il guadagno viene accreditato quando l\'ora del server è nota (serve una connessione all\'apertura del gioco).'],
      es: ['Corrección: las ganancias sin conexión ahora miden el tiempo fuera con el reloj del servidor, no con el del dispositivo. Adelantar la fecha del dispositivo ya no da ganancias sin conexión. Se abonan cuando se conoce la hora del servidor (hace falta conexión al abrir el juego).'],
      fr: ['Correction : les gains hors ligne mesurent maintenant le temps d\'absence avec l\'horloge du serveur et non celle de l\'appareil. Avancer la date de l\'appareil ne donne plus de gains hors ligne. Ils sont crédités quand l\'heure du serveur est connue (une connexion est nécessaire à l\'ouverture du jeu).'],
      de: ['Korrektur: Offline-Gewinne messen die Abwesenheit jetzt mit der Serveruhr statt mit der Geräteuhr. Das Datum am Gerät vorzustellen bringt keine Offline-Gewinne mehr. Sie werden gutgeschrieben, sobald die Serverzeit bekannt ist (beim Öffnen des Spiels ist eine Verbindung nötig).'] } },
    { v: '1.23.1', date: '2026-12-16', notes: {
      en: ['Fix: the "Bot uses skills" node now uses each skill as soon as it is ready (if the board isn\'t empty). Before, Laser, Bomb and Golden rain waited for the stack to be very high and almost never fired.'],
      it: ['Correzione: il nodo «Bot attiva abilità» ora usa ogni abilità appena è pronta (se il campo non è vuoto). Prima Laser, Bomba e Pioggia d\'oro aspettavano che la pila fosse molto alta e quasi non partivano mai.'],
      es: ['Corrección: el nodo «Bot activa habilidades» ahora usa cada habilidad en cuanto está lista (si el campo no está vacío). Antes Láser, Bomba y Lluvia de oro esperaban a que la pila fuera muy alta y casi nunca se usaban.'],
      fr: ['Correction : le nœud « Le bot active les capacités » utilise maintenant chaque capacité dès qu\'elle est prête (si le terrain n\'est pas vide). Avant, Laser, Bombe et Pluie d\'or attendaient une pile très haute et ne partaient presque jamais.'],
      de: ['Korrektur: Der Knoten „Bot setzt Fähigkeiten ein“ nutzt jede Fähigkeit jetzt, sobald sie bereit ist (wenn das Feld nicht leer ist). Vorher warteten Laser, Bombe und Goldregen auf einen sehr hohen Stapel und lösten fast nie aus.'] } },
    { v: '1.23.0', date: '2026-12-15', notes: {
      en: ['Challenges now follow the server date instead of the device clock, so changing the device time no longer gives new challenges. New challenges need an internet connection the first time; offline you keep the ones you have.'],
      it: ['Le sfide ora seguono la data del server e non l\'orologio del dispositivo: cambiare l\'ora del dispositivo non dà più sfide nuove. Per ricevere le nuove sfide serve internet; offline restano quelle già assegnate.'],
      es: ['Los retos ahora siguen la fecha del servidor y no el reloj del dispositivo: cambiar la hora del dispositivo ya no da retos nuevos. Para recibir retos nuevos hace falta internet; sin conexión se mantienen los que ya tienes.'],
      fr: ['Les défis suivent maintenant la date du serveur et non l\'horloge de l\'appareil : changer l\'heure de l\'appareil ne donne plus de nouveaux défis. Il faut internet pour recevoir de nouveaux défis ; hors ligne, tu gardes ceux que tu as.'],
      de: ['Die Aufgaben folgen jetzt dem Serverdatum statt der Geräteuhr: Die Uhrzeit am Gerät zu ändern bringt keine neuen Aufgaben mehr. Neue Aufgaben brauchen Internet; offline bleiben die vorhandenen.'] } },
    { v: '1.22.0', date: '2026-12-15', notes: {
      en: ['Challenges button on the home screen, with a dot when a reward is ready to claim.'],
      it: ['Pulsante «Sfide» nella home, con un pallino quando c\'è un premio da riscuotere.'],
      es: ['Botón «Retos» en la pantalla de inicio, con un punto cuando hay un premio por cobrar.'],
      fr: ['Bouton « Défis » sur l\'écran d\'accueil, avec un point quand une récompense est à récupérer.'],
      de: ['Schaltfläche „Aufgaben“ auf dem Startbildschirm, mit einem Punkt, wenn eine Belohnung bereitliegt.'] } },
    { v: '1.21.0', date: '2026-12-15', notes: {
      en: ['Challenges: a new tab next to Statistics and Achievements. One challenge a day and one a week (clear lines, earn points, play, use the bomb or skills, field events). Complete it to claim a small reward in points, based on your pace. You can change each challenge once per period.'],
      it: ['Sfide: una nuova scheda accanto a Statistiche e Obiettivi. Una sfida al giorno e una alla settimana (completare righe, guadagnare punti, giocare, usare la bomba o le abilità, eventi sul campo). Completandola si riscuote un piccolo premio in punti, in proporzione al tuo ritmo. Ogni sfida si può cambiare una volta per periodo.'],
      es: ['Retos: una nueva pestaña junto a Estadísticas y Logros. Un reto al día y uno a la semana (completar líneas, ganar puntos, jugar, usar la bomba o habilidades, eventos del campo). Al completarlo se cobra un pequeño premio en puntos, según tu ritmo. Cada reto se puede cambiar una vez por periodo.'],
      fr: ['Défis : un nouvel onglet à côté de Statistiques et Succès. Un défi par jour et un par semaine (compléter des lignes, gagner des points, jouer, utiliser la bombe ou les capacités, événements du terrain). Une fois accompli, tu récupères une petite récompense en points, selon ton rythme. Chaque défi peut être changé une fois par période.'],
      de: ['Aufgaben: ein neuer Reiter neben Statistiken und Erfolgen. Eine Aufgabe pro Tag und eine pro Woche (Reihen leeren, Punkte verdienen, spielen, Bombe oder Fähigkeiten nutzen, Feldereignisse). Wer sie schafft, holt eine kleine Belohnung in Punkten ab, passend zum eigenen Tempo. Jede Aufgabe kann pro Zeitraum einmal gewechselt werden.'] } },
    { v: '1.20.0', date: '2026-12-15', notes: {
      en: ['The prestige tree can now be opened any time from the Prestige tab ("Skill tree" button, showing the prestige points left to spend), not only right after a rebirth.'],
      it: ['L\'albero del prestigio ora si può aprire in qualsiasi momento dalla scheda Prestigio (pulsante «Albero abilità», con i punti prestigio da spendere), non solo subito dopo una rinascita.'],
      es: ['El árbol de prestigio ahora se puede abrir en cualquier momento desde la pestaña Prestigio (botón «Árbol de habilidades», con los puntos de prestigio por gastar), no solo justo después de renacer.'],
      fr: ['L\'arbre de prestige peut maintenant s\'ouvrir à tout moment depuis l\'onglet Prestige (bouton « Arbre de compétences », avec les points de prestige à dépenser), et pas seulement juste après une renaissance.'],
      de: ['Der Prestige-Baum lässt sich jetzt jederzeit im Reiter Prestige öffnen (Schaltfläche „Fähigkeitenbaum“, mit den übrigen Prestigepunkten), nicht nur direkt nach einer Wiedergeburt.'] } },
    { v: '1.19.2', date: '2026-12-15', notes: {
      en: ['Auto-buyer: it now always pays the normal shop price, online and offline.'],
      it: ['Bot compratore: ora paga sempre il prezzo normale del negozio, sia online che offline.'],
      es: ['Bot comprador: ahora siempre paga el precio normal de la tienda, con o sin conexión.'],
      fr: ['Bot acheteur : il paie maintenant toujours le prix normal de la boutique, en ligne comme hors ligne.'],
      de: ['Kauf-Bot: Er zahlt jetzt immer den normalen Shop-Preis, online wie offline.'] } },
    { v: '1.19.1', date: '2026-12-15', notes: {
      en: ['Auto-buyer: while you play it now pays the normal shop price; only offline purchases cost 3×. The priority list shows the normal price.'],
      it: ['Bot compratore: mentre giochi paga il prezzo normale del negozio; solo gli acquisti offline costano il triplo. La lista di priorità mostra il prezzo normale.'],
      es: ['Bot comprador: mientras juegas paga el precio normal de la tienda; solo las compras sin conexión cuestan el triple. La lista de prioridad muestra el precio normal.'],
      fr: ['Bot acheteur : pendant que tu joues, il paie le prix normal de la boutique ; seuls les achats hors ligne coûtent le triple. La liste de priorité affiche le prix normal.'],
      de: ['Kauf-Bot: Während du spielst, zahlt er den normalen Shop-Preis; nur Käufe offline kosten das Dreifache. Die Prioritätsliste zeigt den normalen Preis.'] } },
    { v: '1.19.0', date: '2026-12-15', notes: {
      en: ['Auto-buyer priority list now shows, for each upgrade, what is going on: the price the bot pays (3× the shop price) and how much is missing, ready to buy, already at max or not unlocked yet. The bot waits for the first buyable upgrade in the list, so a missing price is what keeps it from buying.'],
      it: ['La lista di priorità del bot compratore ora mostra per ogni upgrade cosa sta succedendo: il prezzo che paga il bot (3× quello del negozio) e quanto manca, se è pronto all\'acquisto, già al massimo o non ancora sbloccato. Il bot aspetta il primo upgrade acquistabile della lista, quindi a bloccarlo è proprio il prezzo che manca.'],
      es: ['La lista de prioridad del bot comprador ahora muestra qué pasa con cada mejora: el precio que paga el bot (3× el de la tienda) y cuánto falta, si está lista para comprar, ya al máximo o aún sin desbloquear. El bot espera a la primera mejora comprable de la lista, así que lo que le impide comprar es el precio que falta.'],
      fr: ['La liste de priorité du bot acheteur indique maintenant pour chaque amélioration ce qui se passe : le prix payé par le bot (3× celui de la boutique) et ce qui manque, si elle est prête à l\'achat, déjà au maximum ou pas encore débloquée. Le bot attend la première amélioration achetable de la liste : c\'est donc le prix manquant qui le bloque.'],
      de: ['Die Prioritätsliste des Kauf-Bots zeigt jetzt für jedes Upgrade, was los ist: den Preis, den der Bot zahlt (3× Shop-Preis) und wie viel fehlt, ob es kaufbereit, schon am Maximum oder noch nicht freigeschaltet ist. Der Bot wartet auf das erste kaufbare Upgrade der Liste, der fehlende Preis hält ihn also auf.'] } },
    { v: '1.18.0', date: '2026-12-15', notes: {
      en: ['The auto-buyer now works all the time, online and offline. You can switch it off with the new "Auto-buyer active" switch in the Bot upgrades, just like the bot itself. The old Settings option is gone (the priority list is still there).'],
      it: ['Il bot compratore ora lavora sempre, sia online che offline. Si spegne con il nuovo interruttore «Bot compratore attivo» tra i potenziamenti del Bot, come il bot stesso. La vecchia opzione nelle Impostazioni non c\'è più (resta la lista di priorità).'],
      es: ['El bot comprador ahora trabaja siempre, con o sin conexión. Se apaga con el nuevo interruptor «Bot comprador activo» en las mejoras del Bot, igual que el bot. La antigua opción de Ajustes ya no existe (la lista de prioridad sigue ahí).'],
      fr: ['Le bot acheteur travaille maintenant en permanence, en ligne comme hors ligne. On l\'éteint avec le nouvel interrupteur « Bot acheteur actif » dans les améliorations du Bot, comme le bot lui-même. L\'ancienne option des Réglages a disparu (la liste de priorité reste).'],
      de: ['Der Kauf-Bot arbeitet jetzt immer, online wie offline. Du schaltest ihn mit dem neuen Schalter „Kauf-Bot aktiv“ bei den Bot-Upgrades aus, genau wie den Bot selbst. Die alte Option in den Einstellungen entfällt (die Prioritätsliste bleibt).'] } },
    { v: '1.17.0', date: '2026-12-15', notes: {
      en: ['Auto-buyer priority: in Settings → General you can pick which upgrades the bot buys first, and in what order. If the next one is too expensive it saves up for it; when the list is done (or empty) it goes back to buying the cheapest.'],
      it: ['Priorità del bot compratore: in Impostazioni → Generale puoi scegliere quali upgrade compra per primi e in che ordine. Se il prossimo costa troppo, mette da parte i punti; finita la lista (o se è vuota) torna a comprare il meno costoso.'],
      es: ['Prioridad del bot comprador: en Ajustes → General puedes elegir qué mejoras compra primero y en qué orden. Si la siguiente es muy cara, ahorra para ella; al terminar la lista (o si está vacía) vuelve a comprar la más barata.'],
      fr: ['Priorité du bot acheteur : dans Réglages → Général tu peux choisir quelles améliorations il achète en premier et dans quel ordre. Si la suivante est trop chère, il économise ; quand la liste est finie (ou vide), il rachète la moins chère.'],
      de: ['Priorität des Kauf-Bots: unter Einstellungen → Allgemein kannst du wählen, welche Upgrades er zuerst und in welcher Reihenfolge kauft. Ist das nächste zu teuer, spart er darauf; ist die Liste fertig (oder leer), kauft er wieder das Günstigste.'] } },
    { v: '1.16.0', date: '2026-12-15', notes: {
      en: ['Statistics and achievements are now two tabs. Statistics are grouped into This run, All time and Actions, with new figures (points per second, prestige points, field events). Achievements show those still to unlock first, closest to completion on top.'],
      it: ['Statistiche e obiettivi ora sono due schede. Le statistiche sono divise in Questa partita, In totale e Azioni, con dati nuovi (punti al secondo, punti prestigio, eventi sul campo). Negli obiettivi compaiono prima quelli da sbloccare, i più vicini in cima.'],
      es: ['Estadísticas y logros ahora son dos pestañas. Las estadísticas se agrupan en Esta partida, En total y Acciones, con datos nuevos (puntos por segundo, puntos de prestigio, eventos del campo). Los logros muestran primero los pendientes, los más cercanos arriba.'],
      fr: ['Statistiques et succès sont maintenant deux onglets. Les statistiques sont regroupées en Cette partie, Au total et Actions, avec de nouvelles données (points par seconde, points de prestige, événements du terrain). Les succès à débloquer passent en premier, les plus proches en haut.'],
      de: ['Statistiken und Erfolge sind jetzt zwei Reiter. Die Statistiken sind in Diese Runde, Gesamt und Aktionen gegliedert, mit neuen Werten (Punkte pro Sekunde, Prestigepunkte, Feldereignisse). Bei den Erfolgen stehen die offenen zuerst, die nächsten oben.'] } },
    { v: '1.15.0', date: '2026-12-15', notes: {
      en: ['Purchase history stays on your device; it is sent only if you turn on anonymous data, and turning it off never deletes it locally.'],
      it: ['La cronologia degli acquisti resta sul tuo dispositivo; viene inviata solo se attivi i dati anonimi, e disattivarli non la cancella in locale.'],
      es: ['El historial de compras se queda en tu dispositivo; solo se envía si activas los datos anónimos, y desactivarlos no lo borra en local.'],
      fr: ['L\'historique des achats reste sur ton appareil ; il n\'est envoyé que si tu actives les données anonymes, et les désactiver ne l\'efface pas en local.'],
      de: ['Der Kaufverlauf bleibt auf deinem Gerät; er wird nur gesendet, wenn du anonyme Daten aktivierst, und Ausschalten löscht ihn lokal nicht.'] } },
    { v: '1.14.0', date: '2026-12-15', notes: {
      en: ['Welcome-back message now tells you when you were away longer than the offline limit, and how to raise it.', 'Without telemetry consent, nothing about your purchases is recorded; turning it off also erases the purchase history kept so far.', 'Leaderboard is for players with an account only.'],
      it: ['Il messaggio di bentornato ora avvisa quando sei stato via più del limite offline e come alzarlo.', 'Senza il consenso ai dati anonimi non si registra nulla sui tuoi acquisti; disattivarlo cancella anche la cronologia degli acquisti conservata finora.', 'La classifica è riservata ai giocatori con un account.'],
      es: ['El mensaje de bienvenida ahora avisa cuando estuviste fuera más del límite offline y cómo subirlo.', 'Sin consentimiento de datos anónimos no se registra nada de tus compras; desactivarlo borra también el historial guardado.', 'La clasificación es solo para jugadores con cuenta.'],
      fr: ['Le message de bienvenue indique maintenant quand tu es resté absent plus longtemps que la limite hors ligne et comment l\'augmenter.', 'Sans consentement aux données anonymes, rien n\'est enregistré sur tes achats ; le désactiver efface aussi l\'historique conservé.', 'Le classement est réservé aux joueurs avec un compte.'],
      de: ['Die Willkommen-zurück-Meldung sagt jetzt, wenn du länger als das Offline-Limit weg warst, und wie man es erhöht.', 'Ohne Zustimmung zu anonymen Daten wird nichts über deine Käufe gespeichert; Ausschalten löscht auch den bisherigen Kaufverlauf.', 'Die Bestenliste ist nur für Spieler mit Konto.'] } },
    { v: '1.13.0', date: '2026-12-15', notes: {
      en: ['Optional anonymous game data (asked once, off until you accept): which upgrades you own, progress and settings, to help balance the game. No name, no email, no account link. You can turn it off any time in Settings → Data, which also deletes what was sent.'],
      it: ['Dati di gioco anonimi facoltativi (chiesti una volta, disattivi finché non accetti): quali potenziamenti hai, progressi e impostazioni, per aiutare a bilanciare il gioco. Nessun nome, nessuna email, nessun legame con l\'account. Puoi disattivarli in qualsiasi momento in Impostazioni → Dati, e quelli già inviati vengono cancellati.'],
      es: ['Datos de juego anónimos opcionales (se preguntan una vez, desactivados hasta que aceptes): qué mejoras tienes, progreso y ajustes, para ayudar a equilibrar el juego. Sin nombre, sin correo, sin vínculo con la cuenta. Puedes desactivarlos cuando quieras en Ajustes → Datos, y se borra lo ya enviado.'],
      fr: ['Données de jeu anonymes facultatives (demandées une fois, désactivées tant que tu n\'acceptes pas) : quelles améliorations tu as, ta progression et tes réglages, pour aider à équilibrer le jeu. Pas de nom, pas d\'e-mail, aucun lien avec le compte. Tu peux les désactiver à tout moment dans Réglages → Données, ce qui supprime aussi ce qui a été envoyé.'],
      de: ['Optionale anonyme Spieldaten (einmal gefragt, aus bis du zustimmst): welche Upgrades du hast, Fortschritt und Einstellungen, um das Spiel auszubalancieren. Kein Name, keine E-Mail, keine Verknüpfung mit dem Konto. Du kannst sie jederzeit unter Einstellungen → Daten ausschalten; bereits gesendete Daten werden gelöscht.'] } },
    { v: '1.12.0', date: '2026-12-15', notes: {
      en: ['The prestige Auto-buyer can now be switched in Settings → General: Off, Only offline (default) or Always, so it also buys while you play.'],
      it: ['Il Bot compratore del prestigio ora si regola in Impostazioni → Generale: Spento, Solo offline (predefinito) o Sempre, così compra anche mentre giochi.'],
      es: ['El Bot comprador del prestigio ahora se ajusta en Ajustes → General: Apagado, Solo sin conexión (por defecto) o Siempre, para que también compre mientras juegas.'],
      fr: ['Le Bot acheteur du prestige se règle maintenant dans Paramètres → Général : Désactivé, Hors ligne seulement (par défaut) ou Toujours, pour qu’il achète aussi pendant que tu joues.'],
      de: ['Der Prestige-Kauf-Bot lässt sich jetzt unter Einstellungen → Allgemein umschalten: Aus, Nur offline (Standard) oder Immer, damit er auch während des Spiels kauft.'] } },
    { v: '1.11.0', date: '2026-12-15', notes: {
      en: ['New online leaderboard: sign in, pick a nickname and see how you rank by total points earned. Scores come from the game itself, so it is just for fun. Find it on the start screen.', 'The prestige tree is now a clear list split into Basics, Economy, Starting skills and Offline, showing what each upgrade does and what it needs.', 'New prestige node “Horizon”: raises the offline earnings limit by 4 hours per level (up to 20 h).', 'Balance: block value now gives +30% per level (was +50%) and the line multiplier +15% per level (was +25%).'],
      it: ['Nuova classifica online: accedi, scegli un soprannome e guarda come ti piazzi per punti totali guadagnati. I punteggi arrivano dal gioco stesso, quindi è solo per divertimento. La trovi nella schermata iniziale.', 'L\'albero del prestigio ora è un elenco chiaro diviso in Base, Economia, Abilità iniziali e Offline, che mostra cosa fa ogni potenziamento e cosa serve per sbloccarlo.', 'Nuovo nodo del prestigio “Orizzonte”: alza il limite del guadagno offline di 4 ore a livello (fino a 20 ore).', 'Bilanciamento: il valore dei blocchi ora dà +30% a livello (prima +50%) e il moltiplicatore righe +15% a livello (prima +25%).'],
      es: ['Nueva clasificación en línea: inicia sesión, elige un apodo y mira tu posición por puntos totales ganados. Las puntuaciones las da el propio juego, así que es solo por diversión. La encuentras en la pantalla de inicio.', 'El árbol de prestigio ahora es una lista clara dividida en Base, Economía, Habilidades iniciales y Sin conexión, que muestra qué hace cada mejora y qué necesita.', 'Nuevo nodo de prestigio “Horizonte”: sube el límite de ganancias sin conexión 4 horas por nivel (hasta 20 h).', 'Equilibrio: el valor de los bloques ahora da +30% por nivel (antes +50%) y el multiplicador de líneas +15% por nivel (antes +25%).'],
      fr: ['Nouveau classement en ligne : connecte-toi, choisis un pseudo et vois ta place selon le total de points gagnés. Les scores viennent du jeu lui-même, c’est donc juste pour le plaisir. Sur l’écran d’accueil.', 'L’arbre de prestige est maintenant une liste claire divisée en Base, Économie, Capacités de départ et Hors ligne, qui montre ce que fait chaque amélioration et ce qu’il faut pour la débloquer.', 'Nouveau nœud de prestige « Horizon » : augmente la limite des gains hors ligne de 4 heures par niveau (jusqu’à 20 h).', 'Équilibrage : la valeur des blocs donne maintenant +30 % par niveau (avant +50 %) et le multiplicateur de lignes +15 % par niveau (avant +25 %).'],
      de: ['Neue Online-Bestenliste: Melde dich an, wähle einen Spitznamen und sieh deinen Rang nach insgesamt verdienten Punkten. Die Werte kommen vom Spiel selbst, es ist also nur zum Spaß. Auf dem Startbildschirm.', 'Der Prestige-Baum ist jetzt eine klare Liste mit Basis, Wirtschaft, Startfähigkeiten und Offline und zeigt, was jedes Upgrade bewirkt und was es braucht.', 'Neuer Prestige-Knoten „Horizont“: erhöht das Offline-Gewinn-Limit um 4 Stunden pro Stufe (bis 20 h).', 'Balance: Blockwert gibt jetzt +30 % pro Stufe (vorher +50 %) und der Reihenmultiplikator +15 % pro Stufe (vorher +25 %).'] } },
    { v: '1.10.0', date: '2026-12-15', notes: {
      en: ['Field events: every minute or two something unexpected happens — Jackpot (points ×3 for 15 s), Gold rain, Frost or a Burst of bot speed.', 'New ice blocks (from the Frost event): a row with ice cracks it first and only clears on the next piece, but ice pays double.'],
      it: ['Eventi sul campo: ogni minuto o due succede qualcosa di inatteso — Jackpot (punti ×3 per 15 s), Pioggia d\'oro, Gelata o una Raffica di velocità del bot.', 'Nuovi blocchi di ghiaccio (dall\'evento Gelata): una riga con il ghiaccio prima lo incrina e sparisce solo al pezzo successivo, ma il ghiaccio paga il doppio.'],
      es: ['Eventos en el campo: cada uno o dos minutos ocurre algo inesperado — Jackpot (puntos ×3 durante 15 s), Lluvia de oro, Helada o una Ráfaga de velocidad del bot.', 'Nuevos bloques de hielo (del evento Helada): una fila con hielo primero lo agrieta y solo desaparece con la siguiente pieza, pero el hielo paga el doble.'],
      fr: ['Événements sur le terrain : toutes les une ou deux minutes, il se passe quelque chose d’inattendu — Jackpot (points ×3 pendant 15 s), Pluie d’or, Gel ou Rafale de vitesse du bot.', 'Nouveaux blocs de glace (événement Gel) : une ligne avec de la glace la fissure d’abord et ne disparaît qu’à la pièce suivante, mais la glace paie le double.'],
      de: ['Feld-Ereignisse: Alle ein bis zwei Minuten passiert etwas Unerwartetes — Jackpot (Punkte ×3 für 15 s), Goldregen, Frost oder eine Böe Bot-Tempo.', 'Neue Eisblöcke (aus dem Ereignis Frost): Eine Reihe mit Eis bekommt zuerst Risse und verschwindet erst mit dem nächsten Teil, dafür zahlt Eis doppelt.'] } },
    { v: '1.9.0', date: '2026-12-15', notes: {
      en: ['Beyond the prestige tree: once it is complete, spend PP on repeatable upgrades — Resonance (+8% points per level), Echo (+5% PP from each rebirth) and Homecoming (+2% offline earnings, up to level 20). Each level costs more than the last.'],
      it: ['Oltre l\'albero del prestigio: una volta completato, i PP si spendono in potenziamenti ripetibili — Risonanza (+8% punti a livello), Eco (+5% PP a ogni rinascita) e Ritorno (+2% al guadagno offline, fino al livello 20). Ogni livello costa più del precedente.'],
      es: ['Más allá del árbol de prestigio: una vez completo, gasta PP en mejoras repetibles — Resonancia (+8% de puntos por nivel), Eco (+5% de PP en cada renacimiento) y Regreso (+2% de ganancias sin conexión, hasta el nivel 20). Cada nivel cuesta más que el anterior.'],
      fr: ['Au-delà de l’arbre de prestige : une fois complet, dépense tes PP en améliorations répétables — Résonance (+8 % de points par niveau), Écho (+5 % de PP à chaque renaissance) et Retour (+2 % de gains hors ligne, jusqu’au niveau 20). Chaque niveau coûte plus cher que le précédent.'],
      de: ['Jenseits des Prestige-Baums: Ist er komplett, gibst du PP für wiederholbare Upgrades aus — Resonanz (+8 % Punkte pro Stufe), Echo (+5 % PP bei jeder Wiedergeburt) und Heimkehr (+2 % Offline-Gewinn, bis Stufe 20). Jede Stufe kostet mehr als die vorige.'] } },
    { v: '1.8.0', date: '2026-12-15', notes: {
      en: ['Touch gestures on the field: drag to move the piece, drag down to lower it, tap to rotate, flick down to drop. You can turn them off in Settings.'],
      it: ['Gesti sul campo: trascina per spostare il pezzo, trascina in basso per farlo scendere, tocca per ruotare, scatta verso il basso per farlo cadere. Si possono disattivare nelle impostazioni.'],
      es: ['Gestos táctiles en el campo: arrastra para mover la pieza, arrastra hacia abajo para bajarla, toca para girar y desliza rápido hacia abajo para soltarla. Se pueden desactivar en Ajustes.'],
      fr: ['Gestes tactiles sur le terrain : glisse pour déplacer la pièce, glisse vers le bas pour la descendre, touche pour la tourner, balaie vite vers le bas pour la faire tomber. Désactivables dans les paramètres.'],
      de: ['Touch-Gesten auf dem Feld: Ziehen verschiebt das Teil, nach unten ziehen senkt es, Tippen dreht, schnelles Wischen nach unten lässt es fallen. In den Einstellungen abschaltbar.'] } },
    { v: '1.7.0', date: '2026-12-15', notes: {
      en: ['New look: a dark neon theme with cyan and violet glows, a glowing frame around the field and a new start screen.'],
      it: ['Nuovo aspetto: tema scuro neon con bagliori ciano e viola, cornice luminosa attorno al campo e nuova schermata iniziale.'],
      es: ['Nuevo aspecto: tema oscuro neón con destellos cian y violeta, marco luminoso alrededor del campo y nueva pantalla de inicio.'],
      fr: ['Nouveau look : thème sombre néon avec des lueurs cyan et violettes, un cadre lumineux autour du terrain et un nouvel écran d’accueil.'],
      de: ['Neuer Look: dunkles Neon-Design mit cyanfarbenem und violettem Leuchten, leuchtendem Rahmen um das Spielfeld und neuem Startbildschirm.'] } },
    { v: '1.6.0', date: '2026-12-15', notes: {
      en: ['Upgrades now show their level out of the maximum, for example 2/50.'],
      it: ['Gli upgrade ora mostrano il livello su quello massimo, per esempio 2/50.'],
      es: ['Las mejoras ahora muestran su nivel sobre el máximo, por ejemplo 2/50.'],
      fr: ['Les améliorations affichent maintenant leur niveau sur le maximum, par exemple 2/50.'],
      de: ['Upgrades zeigen jetzt ihre Stufe im Verhältnis zum Maximum, zum Beispiel 2/50.'] } },
    { v: '1.5.0', date: '2026-12-15', notes: {
      en: ['Stack It Up is now an installable app: use the “Install the app” button on the start screen (on iPhone: Share → Add to Home Screen). It opens full screen and keeps working without a connection.'],
      it: ['Stack It Up ora è un’app installabile: usa il pulsante “Installa l’app” nella schermata iniziale (su iPhone: Condividi → Aggiungi alla schermata Home). Si apre a schermo intero e funziona anche senza connessione.'],
      es: ['Stack It Up ahora es una app instalable: usa el botón “Instalar la app” en la pantalla de inicio (en iPhone: Compartir → Añadir a pantalla de inicio). Se abre a pantalla completa y funciona sin conexión.'],
      fr: ['Stack It Up est maintenant une app installable : utilise le bouton « Installer l’app » sur l’écran d’accueil (sur iPhone : Partager → Sur l’écran d’accueil). Elle s’ouvre en plein écran et fonctionne sans connexion.'],
      de: ['Stack It Up ist jetzt eine installierbare App: Nutze die Schaltfläche „App installieren“ auf dem Startbildschirm (iPhone: Teilen → Zum Home-Bildschirm). Sie öffnet sich im Vollbild und funktioniert auch ohne Verbindung.'] } },
    { v: '1.4.0', date: '2026-12-15', notes: {
      en: ['New prestige node “Auto-buyer”: while you are offline the bot buys shop upgrades for you, paying 3× the price. It needs the Offline earnings upgrade.', 'The mascot’s “reach N points” message now closes instantly when you click outside it.'],
      it: ['Nuovo nodo del prestigio “Bot compratore”: mentre sei offline il bot compra gli upgrade del negozio per te, pagandoli il triplo. Serve l’upgrade Guadagno offline.', 'Il messaggio della mascotte “raggiungi N punti” ora si chiude subito cliccando fuori.'],
      es: ['Nuevo nodo de prestigio “Bot comprador”: mientras estás sin conexión el bot compra mejoras de la tienda por ti, pagando el triple. Requiere la mejora Ganancias sin conexión.', 'El mensaje de la mascota “alcanza N puntos” ahora se cierra al instante al hacer clic fuera.'],
      fr: ['Nouveau nœud de prestige « Bot acheteur » : hors ligne, le bot achète des améliorations de la boutique à ta place, en payant le triple. Nécessite l’amélioration Gains hors ligne.', 'Le message de la mascotte « atteins N points » se ferme maintenant instantanément en cliquant à côté.'],
      de: ['Neuer Prestige-Knoten „Kauf-Bot“: Wenn du offline bist, kauft der Bot Shop-Upgrades für dich und zahlt den dreifachen Preis. Benötigt das Upgrade Offline-Gewinn.', 'Die Maskottchen-Nachricht „erreiche N Punkte“ schließt sich jetzt sofort, wenn du daneben klickst.'] } },
    { v: '1.3.0', date: '2026-12-15', notes: {
      en: ['New achievements: 27 goals to reach, with a pop-up when you unlock one. They give no bonus, just bragging rights.', 'New statistics: total points, lines, time played, rebirths and more. Find both on the start screen and in Settings → Info.', 'Achievements and statistics are saved with your account.'],
      it: ['Nuovi obiettivi: 27 traguardi da raggiungere, con un avviso quando ne sblocchi uno. Non danno bonus, solo soddisfazione.', 'Nuove statistiche: punti totali, righe, tempo di gioco, rinascite e altro. Le trovi nella schermata iniziale e in Impostazioni → Info.', 'Obiettivi e statistiche vengono salvati insieme al tuo account.'],
      es: ['Nuevos logros: 27 metas por alcanzar, con un aviso al desbloquear cada una. No dan bonificaciones, solo satisfacción.', 'Nuevas estadísticas: puntos totales, líneas, tiempo de juego, renacimientos y más. Están en la pantalla de inicio y en Ajustes → Info.', 'Los logros y las estadísticas se guardan con tu cuenta.'],
      fr: ['Nouveaux succès : 27 objectifs à atteindre, avec une notification à chaque déblocage. Ils ne donnent aucun bonus, seulement la fierté.', 'Nouvelles statistiques : points totaux, lignes, temps de jeu, renaissances et plus encore. Sur l’écran d’accueil et dans Paramètres → Infos.', 'Les succès et les statistiques sont enregistrés avec ton compte.'],
      de: ['Neue Erfolge: 27 Ziele mit einer Meldung bei jeder Freischaltung. Sie geben keinen Bonus, nur Genugtuung.', 'Neue Statistiken: Gesamtpunkte, Reihen, Spielzeit, Wiedergeburten und mehr. Auf dem Startbildschirm und in Einstellungen → Info.', 'Erfolge und Statistiken werden mit deinem Konto gespeichert.'] } },
    { v: '1.2.0', date: '2026-12-15', notes: {
      en: ['The language selector is now a drop-down menu, on the start screen and in Settings.'],
      it: ['Il selettore della lingua ora è un menù a tendina, nella schermata iniziale e nelle impostazioni.'],
      es: ['El selector de idioma ahora es un menú desplegable, en la pantalla de inicio y en Ajustes.'],
      fr: ['Le sélecteur de langue est maintenant un menu déroulant, sur l’écran d’accueil et dans les paramètres.'],
      de: ['Die Sprachauswahl ist jetzt ein Dropdown-Menü, auf dem Startbildschirm und in den Einstellungen.'] } },
    { v: '1.1.0', date: '2026-12-12', notes: {
      en: ['New changelog: you can find it in Settings → Info and on the start screen.', 'New version numbering: game.patch.balance.'],
      it: ['Nuovo registro delle novità: lo trovi in Impostazioni → Info e nella schermata iniziale.', 'Nuovo schema delle versioni: gioco.patch.bilanciamento.'],
      es: ['Nuevo registro de novedades: está en Ajustes → Info y en la pantalla de inicio.', 'Nuevo esquema de versiones: juego.parche.equilibrio.'],
      fr: ['Nouveau journal des nouveautés : dans Paramètres → Infos et sur l’écran d’accueil.', 'Nouveau format de version : jeu.correctif.équilibrage.'],
      de: ['Neues Änderungsprotokoll: in Einstellungen → Info und auf dem Startbildschirm.', 'Neues Versionsschema: Spiel.Patch.Balance.'] } },
    { v: '1.0.1', date: '2026-12-12', notes: {
      en: ['Balance: offline earnings now give 0.5 points for every point instead of 0.8.'],
      it: ['Bilanciamento: il guadagno offline ora dà 0,5 punti per ogni punto invece di 0,8.'],
      es: ['Equilibrio: las ganancias sin conexión dan ahora 0,5 puntos por cada punto en lugar de 0,8.'],
      fr: ['Équilibrage : les gains hors ligne rapportent maintenant 0,5 point par point au lieu de 0,8.'],
      de: ['Balance: Der Offline-Gewinn bringt jetzt 0,5 Punkte pro Punkt statt 0,8.'] } },
    { v: '1.0.0', date: '2026-12-11', notes: {
      en: ['First public version of Stack It Up.', 'Prestige skill tree with rebirths and permanent abilities.', 'Account with online save and sync across devices.', 'Offline earnings upgrade.', 'Choose your language from the start screen.'],
      it: ['Prima versione pubblica di Stack It Up.', 'Albero del prestigio con rinascite e abilità permanenti.', 'Account con salvataggio online e sincronizzazione tra dispositivi.', 'Upgrade del guadagno offline.', 'Scelta della lingua dalla schermata iniziale.'],
      es: ['Primera versión pública de Stack It Up.', 'Árbol de prestigio con renacimientos y habilidades permanentes.', 'Cuenta con partida en línea y sincronización entre dispositivos.', 'Mejora de ganancias sin conexión.', 'Elige el idioma desde la pantalla de inicio.'],
      fr: ['Première version publique de Stack It Up.', 'Arbre de prestige avec renaissances et capacités permanentes.', 'Compte avec sauvegarde en ligne et synchronisation entre appareils.', 'Amélioration des gains hors ligne.', 'Choix de la langue depuis l’écran d’accueil.'],
      de: ['Erste öffentliche Version von Stack It Up.', 'Prestige-Fähigkeitenbaum mit Wiedergeburten und dauerhaften Fähigkeiten.', 'Konto mit Online-Spielstand und Synchronisierung zwischen Geräten.', 'Upgrade für Offline-Gewinn.', 'Sprachauswahl auf dem Startbildschirm.'] } },
  ];
  // Tipo di versione rispetto a quella precedente: 'game' | 'patch' | 'balance' (la prima voce è sempre 'game').
  function kindOf(i) {
    const older = CHANGELOG[i + 1]; if (!older) return 'game';
    const a = CHANGELOG[i].v.split('.').map(Number), b = older.v.split('.').map(Number);
    return a[0] !== b[0] ? 'game' : a[1] !== b[1] ? 'patch' : 'balance';
  }
  const api = { CHANGELOG, kindOf };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
