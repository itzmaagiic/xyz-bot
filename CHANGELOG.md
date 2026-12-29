# Changelog

Alle nennenswerten Änderungen am Bot. Format nach [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionen nach [SemVer](https://semver.org/lang/de/). Die Version steht in `package.json` und wird in Manifest und Userscript übernommen (R-204, R-208).

## [Unreleased]

## [0.2.2] – 2026-12-29

### Neu

- **Spielversion 3.12 und die neue Wochen-Challenge „Raus mit dem Alten“:** Nach jedem Boss muss ein Pokémon gehen. Der Bot rechnet für jedes Teammitglied aus, wie das Team mit dem Neuzugang an dessen Platz gegen die nächsten Bosse dasteht, und lässt das passende gehen. Dein Carry bleibt. Bisher hielt der Bot hier nach jedem Boss an (D-094).
- Der Update-Hinweis des Spiels, das Weihnachtsgeschenk (das Spiel schreibt die 2.000 ₽ selbst gut), Profil, Freunde und Ranked-Saison sind bekannte Spielmenüs. Anmeldung und Cloud-Speicher bleiben bei dir, dort hält der Bot an (D-094).
- Für Spielversion 3.12 gibt es keine Warnung „Andere Spielversion“ mehr. Diese Bot-Version ist gegen 3.12 geprüft.
- Overlay (UI-Review Runde 4, D-093):
  - Die Leiste nennt nur noch den Boss und die Siegchance, die Etappe steht im Ordenkasten. Auf dem iPhone war die Zeile abgeschnitten.
  - „Zuletzt“ steht über der Run-Karte, das Log zeigt die neueste Zeile oben.
  - Der Haltegrund ist auf dem iPhone 16 px groß. Der Reiter „Einstellungen“ passt, die Pille hat mehr Abstand.
  - Am PC wird das geöffnete Panel lieber gekürzt, als eine Karte des Startbildschirms zu berühren. Auf dem iPhone darf ein selbst geöffnetes Blatt Knöpfe überdecken, ein Tipp ins Spiel schließt es.
- Das Popup der Chrome-Erweiterung zeigt den Zustand mit Farbpunkt und deutschem Text, statt englischer Entwickler-Ausgaben.
- Kleinigkeiten im Overlay: „Wartet 25 s“ mit Leerzeichen, „Orden-Stufe (nur Arena)“ erklärt, warum das Feld außerhalb der Arena grau ist, und die Tempo-Rückfrage rutscht nicht mehr unter die Leiste.
- „Raus mit dem Alten“ ist im echten Spiel geprüft: In 17 Test-Runs mit 14 Tauschen hat der Bot jedes Mal selbst gewählt, und dein Starter blieb im Team (D-095).
- Dein Carry geht in „Raus mit dem Alten“ nur noch, wenn der Run sonst verloren wäre: Die Simulation muss den Tausch klar besser bewerten (D-096).
- iPhone: Start/Pause bleibt öfter unten in Daumennähe (etwa beim Relikt), hält 8 px Abstand zu den Karten, und ein geöffnetes Blatt zeigt mehr. Die Haltetexte passen auch auf dem iPhone SE in zwei Zeilen (D-097).
- Die kleine Pille sagt beim Halt in einem Wort, was los ist („Unbekannt“, „Hänger“, „Du spielst“). „Ziele“ zeigt deine Siegquote (D-097).
- Die Arena-Challenge ist mit Spiel 3.12 im echten Spiel durchgespielt: 11 Runs ohne Hänger (D-095).

- Overlay (UI-Review Runde 3, D-092):
  - Die Leiste sitzt auf dem iPhone, wo es geht, direkt über der untersten Spielknopf-Reihe, etwa im Kampf über SKIP, in Daumenreichweite.
  - Tauschzeilen und andere Spielflächen gelten jetzt als Spielknöpfe und bleiben frei.
  - Am PC klappt das Panel auf Bildschirmen, wo es etwas verdecken würde, zur Leiste ein. Ein Tippen öffnet es wieder.
  - Start/Pause springt beim Anhalten nicht mehr, und die Pille zeigt bei einem Halt „!“.
  - „Zuletzt“ und das Log sind auf kleinen iPhones wieder sichtbar.
- Nach dem Neuladen der Seite spielt der Bot von selbst weiter, wenn er vorher lief, etwa wenn Safari den Tab neu lädt. Nach einer Pause nicht. Bei einer Schleife aus Neuladungen hält er an. Abschaltbar unter Einstellungen (D-091).
- `npm run sanitize:save -- <spielstand.json> <fixture.json>` macht aus einem Spielstand ein anonymes Test-Fixture und bricht bei jedem Rest von Token, Benutzername, Owner, UUID oder E-Mail ab (R-245).
- Ein Bot pro Spielstand: Läuft er schon in einem anderen Tab, startet ▶ nicht und sagt das. Sind Erweiterung und Userscript beide installiert, bleibt das zweite aus (D-090).
- Die Leiste zeigt die KP des Teams als schmale Linie. Im Spielmenü steht „Wartet“ mit Countdown, auch in der kleinen Pille. Finale Screenshots aller Zustände unter `docs/screenshots/overlay/`.
- „Zuletzt“ sagt auf Deutsch, was der Bot getan hat. Im Spielmenü steht, wann der Bot es schließt. Start/Pause springt beim Aufklappen nicht mehr. iPhone quer startet eingeklappt.
- Das Overlay verdeckt keine Spielknöpfe mehr, gemessen über dem echten Layout des Spiels auf PC und drei iPhone-Größen. „Play Again“, „Main Menu“, Schalter in den Spiel-Einstellungen und Karten bleiben frei. Ist nirgends Platz, wird die Leiste zu einer kleinen Pille in der Ecke (D-089).
- Hält der Bot an einem unbekannten Bildschirm an, kommt eine bereinigte Kopie der Seite in „Runs exportieren“, ohne Namen, Token oder E-Mail. Schick mir den Export, dann kann ich den Bildschirm schnell einbauen (D-088).
- **Weihnachtsexpress (Wochen-Challenge in 3.11):** Vor jedem Boss steht eine Geschenk-Box. Der Bot rechnet aus, ob er den Boss auch ohne sie sicher schlägt. Dann hebt er sie für ein größeres Geschenk auf, sonst öffnet er sie. Bisher blieb er hier mit „Unbekannter Bildschirm“ stehen (D-084).
- **Wählst du selbst etwas im Spiel, während der Bot läuft, hält er an.** So spielt ihr nicht gegeneinander. Die Leiste sagt „Du hast selbst gewählt. Mit ▶ übernimmt der Bot wieder.“ Menüs ansehen, die Symbole rechts und ein Tippen auf freie Fläche stören ihn nicht (D-083).

### Geändert

- **Ein Run, den der Bot nicht selbst begonnen hat, wird erst nach deinem ▶ übernommen.** Die Leiste sagt dann „Fremder Run. Mit ▶ übernimmt der Bot ihn, sonst spiel selbst weiter.“ Einen Run, den der Bot vor diesem Update begonnen hat, fragt er einmal nach (D-087).
- Ist im Spiel „Neustart-Bestätigung überspringen“ an, warnt der Bot im Reiter „Run“. Er hält sich dann auch ganz vom Run-Menü fern, in dem „Reset Run“ liegt (D-086).
- Die Benachrichtigung beim Anhalten ist deutsch und sagt, was zu tun ist, zum Beispiel „Unbekannter Bildschirm. Klick einmal selbst weiter, dann ▶.“ (D-083).

## [0.2.1] – 2026-12-23

### Behoben (Funde aus deinem Test)

- **Auswahllisten in den Einstellungen gehen nicht mehr von selbst zu.** Das Overlay hat sich bisher alle 1,5 Sekunden komplett neu aufgebaut und dabei offene Listen geschlossen. Jetzt bleibt der Einstellungsbereich stehen, auch während der Bot spielt. „Erweitert“ bleibt nach einer Änderung offen (D-081).
- **Die Starterliste zeigt wieder Namen und BST**, etwa „Arceus (BST 720)“ oder „Dialga ★ (BST 680)“. Seit Spielversion 3.11 liest der Bot sie aus dem Pokédex des Spiels (D-081).
- **Mega-Armband und andere Spielmenüs sind kein „Unbekannter Bildschirm“ mehr.** Öffnest du ein Menü selbst, wartet der Bot, bis du fertig bist. Die Leiste zeigt „Spielmenü offen, wartet“. 30 Sekunden nach deiner letzten Eingabe schließt er es und spielt weiter. Hat das Spiel das Menü selbst geöffnet, schließt er es sofort. Mega-Token gibt er nie aus (D-082).
- Die Leiste zeigt „Entwicklung“ und „Setzt Item ein“ jetzt wirklich an.

## [0.2.0] – 2026-12-23

### Neu in diesem Stand

- **Spielversion 3.11:** Den einmaligen Hinweis „Entschuldigung wegen des Ultra-Warp-Ritts!“ schließt der Bot selbst (die Tickets hat das Spiel da schon gutgeschrieben). Die Ultra-Warp-Fahrt selbst spielst du (D-080).
- **Overlay nach der ersten UI-Prüfung** (D-079): Die Leiste verdeckt die Spielleiste oben (₽, Menü) nie mehr. Beim Laufen steht dort, was der Bot gerade tut („Weg zu Janine“, „Kampf“, „Wählt Geschenk“) und „Sieg 82%“. Hält er an, sagt die Leiste in zwei Zeilen warum und was du tun sollst, statt das Blatt über das Spiel zu klappen. Die Problem-Box hat „Nochmal versuchen“ und „Log ansehen“. Pokémon-Namen stehen in der Sprache des Spiels. Unter „Erweitert“ kannst du den Platz des Overlays fest auf unten oder oben stellen. Auf dem iPhone ist das Blatt nach dem Laden zu, ein Tippen ins Spiel klappt es zu.

### Geändert (Challenge-Fokus, D-040, D-041)

- **Overlay neu, erst iPhone, dann PC** (D-079): Eine schmale Leiste zeigt immer Status, die 9 Etappen als Orden-Etui, Etappe, nächsten Boss und Chance (in der Pixel-Schrift des Spiels) und Start/Pause. Antippen öffnet ein Blatt mit den Reitern Run, Ziele, Einstellungen und Mehr. Auf dem iPhone klappt es beim Start zu, damit du das Spiel siehst. Die Leiste sucht sich auf jedem Bildschirm den Platz, an dem sie die wenigsten Spielknöpfe verdeckt (z. B. oben, wenn unten „Überspringen“ liegt). Das Overlay zeichnet höchstens einmal pro Frame und springt beim Lesen nicht mehr nach oben.
- **Alle Challenges, „Automatisch (alle)“** (D-078, neue Voreinstellung): Der Bot spielt jetzt auch die Wochen-Challenge. Im Plan „Automatisch“ macht er zuerst die offene Tages-Challenge (2.000 ₽, höchstens 3 Versuche am Tag), dann die offenen Pflicht-Teilstufen der Woche (2.000 bis 10.000 ₽, höchstens 4 Versuche) und danach die Arena wie bisher. MVP-Siege zählen dort genauso für die Mega-Steine. Wer vorher nichts umgestellt hatte, bekommt „Automatisch (alle)“ einmalig gesetzt.
- **Botogels Bescherung** (Wochen-Challenge ab 04.12.): Der Bot simuliert jedes Geschenk gegen die nächsten Bosse und die Liga und wählt danach, samt Typ und Botogel. In der Routenplanung zählen Geschenk-Knoten jetzt als weiteres Botogel bzw. +3 Level.
- **Overlay-Zeile „Heute“**: zeigt, was der Plan vorhat, etwa „Tages-Challenge Pflanze (2.000 ₽) / Woche 0/1, dann Arena“, und erinnert an ein Wochen-Geschenk, das du selbst abholst.
- **Endlos-Modus** wird nie automatisch gespielt. Im Endlos-Menü pausiert der Bot mit Begründung.
- **Der Bot spielt nur noch Challenges.** Sind Challenges im Spielstand gesperrt, pausiert er mit einem Hinweis.
- **Neues Overlay:**
  - Status in Wort und Farbe, ein großer Start/Pause-Knopf.
  - Run-Karte mit Etappen-Leiste (9 Felder), nächstem Boss, simulierter Chance und Team.
  - Auf dem iPhone unten angedockt, eingeklappt nur eine kleine Pille.
- **Einstellungen nur noch für Challenges:** Challenge-Art, Orden-Stufe, Starter, Neustart und Anzahl der Runs. Seltenes liegt unter „Erweitert“.
- **Spielstärke:** Bei sicheren Bossen fängt der Bot die stärkere Art statt einer schwachen.
- **Live-Funde behoben:** Ist ein Attacken-Lehrer ohne lernfähiges Mitglied, überspringt der Bot ihn. Den Bildschirm „Neues Pokémon!“ (Legendären-Knoten) nimmt er an.
- **Liga** (D-043): Vor jedem Liga-Kampf simuliert der Bot nur noch die verbleibenden Gegner. Er stellt das Team so um, dass es am weitesten kommt, statt ein angeschlagenes Mitglied vorne zu lassen.
- **Teilschaden als Schalter** (D-053): Die Simulation kann im verlorenen Kampf den Schaden am Gegner mitzählen (`partialDamage`). Im A/B-Test half das nicht, deshalb ist es standardmäßig aus. Auf der Liga-Karte steht in der Begründung jetzt, wie weit das Team kommt, statt „Ø Lv 0“.
- **Der Carry bleibt** (D-056): Ein Fang ersetzt nie den Starter. Bei gleichem Level traf die alte Regel oft den Carry auf Platz 1.
- **Tausch mit Simulation** (D-057): Ist das Team voll, simuliert der Bot auf dem Tausch-Bildschirm „Team behalten“ und das Ersetzen jedes Mitglieds, auch nach Legendär- und Shiny-Knoten. In Challenges ohne Freilassen behält er das Team, statt zu warten.
- **Mega-Ziel auf Stufe 1** (D-067): Ein MVP zählt auf jeder Orden-Stufe gleich, auf Stufe 1 gewinnt der Bot aber etwa doppelt so oft. Steht die Orden-Stufe auf „Automatisch“ und fehlt dir noch ein Mega-Stein, spielt der Bot deshalb Stufe 1. In der Messung kamen so dreimal so viele MVP-Siege für die Ziel-Linie. Eine fest eingestellte Stufe gilt weiter.
- **Mega-Linie gegen jeden Champion** (D-068): Gegen Steven und Lance nahm der Bot bisher Reshiram oder Regigigas, auch wenn ein Mega-Stein fehlte. Diese Siege bringen keinen Stein. Jetzt spielt die Mega-Linie auch dort, das Typ-Duell entscheidet nur noch zwischen mehreren Mega-Linien.
- **Orden-Leiter für Mega-Token** (D-073): Steht die Orden-Stufe auf „Automatisch“, holt der Bot für das Mega-Ziel zuerst mit dem stärksten Starter die fehlenden Orden bis Stufe 7. Deren erster Sieg bringt 2 Mega-Token, je 5 MVP-Siege für einen Stein deiner Wahl. Danach farmt er Stufe 1. Die Token löst du selbst im Spiel ein, den Knopf dafür klickt der Bot nie. Hast du ungenutzte Token, zeigt das Overlay das an. In der Messung holte der Bot Stufe 7 nach 35 bzw. 54 Minuten.
- **Orden-Leiter im Overlay** (D-077): Während der Leiter zeigt das Overlay Stufe und Versuch, etwa „Stufe 5, Ziel 7 (2 Mega-Token)“ und „Versuch 2/12, Mega-Linie wartet“. So ist klar, warum gerade der stärkste Carry statt der Mega-Linie spielt.
- **Token-Tipp** (D-076): Hast du freie Mega-Token, zeigt das Overlay unter der Token-Zahl, bei welchem Stein ein Token dem Bot die meiste Farm-Zeit spart, etwa „Tipp: auf Despotar, spart etwa 4 h Farmen“. Einlösen musst du selbst.
- **MVP-Lenkung in der Liga** (D-074): Ein Stein zählt nur Siege, in denen seine Linie den meisten Schaden gemacht hat. Vor jedem Liga-Kampf rechnet der Bot jetzt auch aus, mit welcher Reihenfolge die Linie am wahrscheinlichsten gewinnt **und** MVP wird, und stellt das Team danach um. In der Messung waren so 7 von 8 Siegen MVP-Siege für die Ziel-Linie, ohne nur 2 von 5.
- **Mega-Linie führt auf der Karte** (D-075): In einem Run für einen Mega-Stein kämpft die Linie des Steins vorne, sobald sie stark genug ist. Bisher führte immer das stärkste Mitglied, und ein gefangenes Letarking machte fast den ganzen Schaden, also auch den MVP.
- **Mega-Ziel in Steinen pro Stunde** (D-072): Der Bot misst, wie lange die Runs jeder Mega-Linie dauern. Eine Linie, deren Runs kurz sind, kommt bei gleicher Erfolgsquote öfter dran, weil sie in derselben Zeit mehr Versuche hat. Die Begründung zeigt die Schätzung, etwa „~4.3/h“.
- **Mega-Ziel bleibt am nächsten Stein** (D-071): Der Bot ließ Larvitar schon nach 7 Runs ohne MVP-Sieg fallen und spielte dann Latios, dessen Stein 50 Siege braucht. Jetzt sortiert er eine Linie erst aus, wenn sie wirklich hoffnungslos ist, bei Larvitar nach etwa 18 Runs ohne MVP-Sieg.
- **Mega-Ziel lernt** (D-070): Der Bot zählt pro Mega-Stein, wie oft seine Linie als Starter MVP-Siege holt. Eine Linie, die trotz vieler Versuche kaum gewinnt, zum Beispiel Larvitar mit 2 von 18 Siegen, wählt er nicht mehr automatisch. Linien, die oft gewinnen, kommen öfter dran. Ein selbst gewählter Stein bleibt.
- **Level wie im Spiel** (D-069): Ein wilder Kampf bringt im Spiel +1 Level, ein Trainer +2. Die Simulation rechnete mit +2 für jeden Sieg und hielt Routen mit vielen wilden Kämpfen für zu stark. Jetzt rechnet sie wie das Spiel, samt Glücks-Ei und Level-Relikten. Fang-Knoten zählen dadurch am Anfang mehr.
- **iPhone-Variante des Userscripts** (D-066): `pokelike-bot.page.user.js` läuft direkt in der Seite, ohne Zusatz-Rechte, wie andere Skripte, die in der App „Userscripts“ auf dem iPhone laufen. Einstellungen liegen dann im Speicher der Seite unter `pkbot.*`.
- **Startanzeige im Userscript** (D-065): Beim Laden erscheint oben sofort „Pokelike Bot startet …“, bis das Overlay steht. Scheitert oder hängt der Start, steht dort der Grund. So sieht man auch auf dem iPhone, ob das Skript überhaupt läuft.
- **Fragezeichen-Knoten** (D-064): In Challenges ist ein „?“ zu etwa drei Vierteln ein Kampf. Der Bot rechnete mit der Story-Verteilung, in der fast die Hälfte harmlos ist, und ging mit angeschlagenem Team hinein. Jetzt bewertet er „?“-Knoten richtig.
- **Mega-Ziel** (D-063): Ein Mega-Stein gehört dir, wenn seine Pokémon-Linie oft genug MVP (meister Schaden) eines gewonnenen Challenge-Runs war. Der Bot wählt deshalb als Carry eine Linie, deren Stein dir noch fehlt. Automatisch nimmt er den, der am schnellsten zu holen ist, oder den Stein, den du unter „Mega-Ziel“ wählst. „Aus“ nimmt wie bisher den stärksten Carry. Das Overlay zeigt den Fortschritt, zum Beispiel „Mega-Ziel: Knakrack 6/10“.
- **Fänge für die Liga** (D-061): Sind mehrere Fänge für den nächsten Boss gleich gut, nimmt der Bot den, mit dem das Team in der Liga am weitesten kommt. So zählen die Typ-Boni, die jedes Mitglied dem ganzen Team gibt, zum Beispiel mehr Volltreffer durch ein Unlicht-Pokémon.
- **Starter passend zum Champion** (D-060): Das Spiel lost die Liga schon vor der Starterwahl aus. Gegen Steven (Hoenn, nur Stahl-Pokémon) wählt der Bot einen Carry, der Stahl sehr effektiv trifft, statt Regigigas mit halbem Schaden, zum Beispiel Reshiram. Ein selbst gewählter Starter bleibt.
- **Echte Attacken im Zustand:** Die Bridge meldete jede Attacke auf Stufe 1 ohne Signatur-Attacke. Item-Wahl und Stärke-Schätzung sehen jetzt die Attacke, die das Spiel wirklich nutzt.
- **Move-Tutoren für den Carry** (D-059): Die Routenwahl nimmt Attacken-Lehrer mit, solange der Carry noch eine Attackenstufe lernen kann (für Normal: Tackle 40 → Bodyslam 85 → Gigastoß 150). Bisher zählte ein Lehrer so wenig wie ein Item-Knoten, und der Carry ging manchmal mit Bodyslam in die Liga.
- **Die Liga zählt mehr** (D-058): Fang, Tausch und Relikte zählen jetzt auch die Chance auf den vollen Liga-Sieg, nicht nur den Anteil gewonnener Kämpfe.
- **Fänge mit vollem Team** (D-055): Hat die Simulation einen Fang als Gewinn bewertet, gibt der Bot beim Tausch genau das Mitglied frei, das die Simulation ersetzt hat. Bisher lehnte der Tausch solche Fänge oft ab, weil der Neuling nach reinem Rohwert schwächer war.
- **Fair Play** (D-054): Der Bot spielt nie Ranked gegen echte Spieler. Er öffnet Ranked nicht und pausiert mit Hinweis, wenn auf der Seite ein Ranked-Run offen ist.
- **Spielversion 3.9 geprüft:** Der Bot läuft darauf unverändert (20 Runs ohne Pause). Die Warnung zur geänderten Version erscheint erst ab der nächsten Version.
- **Starterwahl berücksichtigt die Frühphase** (D-052): Ein Starter, der erst spät stark wird (Slakoth), verliert öfter auf den ersten Karten. Das fließt jetzt in die automatische Wahl ein. Den pauschalen Bonus für Mega-Steine gibt es nicht mehr, weil Messungen ihn nicht bestätigten.
- **Items und Relikte für den Carry** (D-051): Der Carry bekommt das beste passende Item, auch wenn er schon eines hält, zum Beispiel das Wahlband für einen physischen Angreifer oder den Typ-Verstärker für seine Attacke. Typ-Relikte zählen umso mehr, je mehr Teammitglieder den Typ teilen.
- **Starter automatisch nach Carry-Eignung** (D-050): Der Bot bewertet jedes Pokémon im PC nach seiner Endform, also Slakoth als Slaking. Er wählt den besten „offensiven Tank“ (KP, Angriff, Verteidigung) samt Shiny, Buff-Punkten und Mega-Stein. Bei Tages- und Wochen-Challenges wählt er den besten der erlaubten Pokémon.
- **Carry-Bauweise** (D-049): Ein Pokémon, der Starter, trägt den Run. Es bekommt Sonderbonbons, Glücks-Ei, TM und Attacken-Lehrer, dazu die Relikte, die es am Leben halten und stärker zuschlagen lassen. Fänge vom Typ des Carrys werden bevorzugt, weil sie den Typbonus stapeln.
- **Liga-Bewertung realistischer** (D-048): Der Bot rechnet mit dem Level-Fortschritt, den seine Teams wirklich machen, statt mit einer festen Annahme. Im Endlos-Modus gibt es in der Simulation keine Level-Grenze von 100 mehr, wie im Spiel.
- **Liga als Ziel** (D-044): In der Arena-Challenge bewertet der Bot Fänge und Relikte auch danach, wie weit das Team in der Liga käme. Die Liga steht schon beim Start des Runs fest.
- **Teamaufbau** (D-046, korrigiert in D-047): Ein starker Starter allein reicht für die Liga nicht. Der Bot nimmt deshalb Fang- und Legendären-Knoten mit, solange das Team nicht voll ist. Ein Fang zählt dabei etwa so viel wie ein Kampf, damit das Team nicht zu wenige Level sammelt.
- **Mega-Steine** (D-045): Der Bot ersetzt den Mega-Stein des Starters nicht mehr durch andere Items. Mega-Steine bekommt nur die passende Art, und gehaltene Items tauscht er nur gegen klar bessere.
- **Poké-Mart-Knoten** (D-042): Er sieht aus wie eine Relikt-Wahl, verkauft aber Items. Der Bot erkennt ihn am Kartenknoten und verlässt ihn, ohne etwas zu verkaufen. Den Knotentyp kannten wir bisher unter dem falschen Namen `poke_mart`.

### Hinzugefügt (Phase 3, P3c)

- **Not-Aus** (R-011): Pause wirkt sofort, auch während einer Simulation, beim Zielen eines Klicks und zwischen Tauschschritten. Nach der Pause klickt der Bot nicht mehr und drückt keine Taste mehr.
- **Unerwartete Fehler** in der Welt des Bots erscheinen als rote Zeile im Log und beim ersten Auftreten als Hinweis. Fehler des Spiels selbst werden nicht gemeldet (R-200).
- **Einstellungen, die nicht gespeichert werden können**, zeigen einen dauerhaften Hinweis mit dem nächsten Schritt im Overlay und auf der Optionsseite. Beispiele: nach einem Update der Erweiterung „Seite neu laden“, im privaten Surfen auf dem iPhone „gelten nur bis zum Neuladen“ (R-259).

### Hinzugefügt (Phase 3, P3b)

- **Run-Logs nach D-005** (R-006, R-009):
  - Jede ausgeführte Entscheidung wird mit Zustand, Optionen und Bewertungen, Wahl, Begründung, Konfidenz und Ergebnis aufgezeichnet.
  - Zu jedem Run gibt es eine Zusammenfassung mit Ergebnis, Fortschritt, Dauer, Spiel- und Bot-Version, Modus, Profil, Todesursache bzw. Abbruchgrund und Verweildauer je Bildschirm.
- **Knopf „Runs exportieren“ im Overlay:** Er lädt die Run-Logs als `pkbot-runs-<Datum>.json` herunter. Wo kein Download geht, kopiert er sie (R-006).
- **`npm run runs:import -- <datei>`:** Übernimmt einen Export nach `runs/`, nur wenn die Prüfung auf Geheimnisse nichts findet. Ein Test prüft alles unter `runs/` (R-007, R-148, R-210).
- **Fehler aus dem Spielkontext** (Bridge, Simulator) erscheinen gedämpft im Bot-Log und in den Run-Logs (R-253).
- **Pausen tragen eine Art** (`#pk-pause[data-kind]`, R-254):
  - gewollt: Nutzer, Run beendet, Einstellung passt nicht
  - nicht unterstützter Bildschirm
  - Fehler
- **Live-Test** (R-254):
  - Fortschritt auch in der Top-4-Kette und beim Team.
  - Stillstands-Budget je Bildschirm: Kampf 120 s, Karte 180 s, sonst 90 s.
  - Nachlauf am Ende, damit auch ein späterer Hänger auffällt.

### Behoben (Phase 3, Gesamt-Review P3a)

- Der Watchdog pausierte nach einer Bildschirmsperre auf dem iPhone sofort mit „stalled“. Jetzt startet er nach einer Zeitlücke neu und pausiert nur nach vorherigem Neueinlesen (R-095).
- Die Wirkungsprüfung hängt nicht mehr ewig, wenn eine Prüfung wirft (R-094).

### Behoben (Phase 3, P3a)

- **Hänger bei langen Bosskämpfen** (GAME_RECON §12.8):
  - Der Bot klickt nur noch bedienbare Knöpfe. Ein Knopf, der nach dem Klick gesperrt wird, gilt als Wirkung.
  - Laufende Kämpfe werden am KP-Fortschritt erkannt und abgewartet.
  - Live: 10 min ohne Hänger, bis zu 7 Orden (R-087, R-010).
- Die Wirkungsprüfung reagiert per MutationObserver auf Änderungen statt im festen Takt (R-094).

### Hinzugefügt (Phase 3, P3a)

- Watchdog mit Einstellung „Watchdog (s)“ (Standard 60): Er liest nach X s Stillstand neu ein und pausiert danach mit „stalled“ (R-095).

### Hinzugefügt

- `@updateURL`/`@downloadURL` im Userscript zeigen auf GitHub raw (`main/dist/…`). Sie funktionieren, sobald `dist/` zum Release eingecheckt ist (R-105, R-203).
- Fallback-Speicher des Userscripts: localStorage unter dem eigenen Präfix `pkbot.`, falls die GM-API fehlt oder scheitert. Die Einstellungen überleben dann auch ohne GM einen Reload (R-102).
- Automatische Checks:
  - Bundle- und Metadaten-Check beim Build und als `npm run check:userscript` (R-192, R-193)
  - Import-Grenzen `core/`/`ui/` ↔ `platform/` (R-032)
  - ESLint-Regel gegen stille Fehler (R-199)
  - `npm run check:docs` für die Gedächtnis-Dateien (R-246)
- Zentrale Fehlerablage `noteError` mit den letzten 50 verschiedenen Fehlern (R-199).
- E2E auf allen Viewports aus `docs/UI.md`: Desktop 1440×900, iPhone 390×844, iPhone mit Safari-Leisten, iPhone SE (R-005, R-033).
- Der SessionStart-Hook warnt vor nicht gemergten Remote-Branches (R-247).
- `docs/USERSCRIPT_API.md`: Abgleich der genutzten API mit Userscripts, Tampermonkey und Violentmonkey (R-098).

### Geändert

- Das Userscript nutzt nur noch die GM-Schnittmenge (`GM.getValue`, `GM.setValue`, `GM.setClipboard`). Die Legacy-APIs `GM_*` sind entfernt, und `@grant` wird aus der tatsächlichen Nutzung erzeugt (R-099, R-104).
- Die eingebettete Bridge ist lesbar und nicht mehr minifiziert. Userscript und Bridge zielen auf ES2020 (Safari ab iOS 15) (R-107).
- Der Live-Test wertet eine Fehler-Pause, etwa „action keeps failing“, als Fehlschlag (R-082).

### Behoben (Gesamt-Review P2)

- Scheitert im Userscript nur der GM-Schreibvorgang (etwa bei vollem Speicher), gilt nach einem Reload trotzdem die neueste Einstellung (R-100, R-102).
- Behandelte Fehler erscheinen im Overlay-Log und im Log-Export, gedämpft als `debug` statt als Warnung (R-199, D-035).
- Der Bundle-Check erkennt RegExp-Lookbehind, das vor Safari 16.4 das ganze Skript am Laden hindern würde (R-107).
- Der Live-Test wartet nicht mehr auf eine fehlende Pause-Anzeige. Er scheitert auch, wenn der Bot läuft, aber 4 min lang keinen Fortschritt macht (R-082).
- Der Hook warnt wieder, wenn ein als erledigt eingetragener Branch neue Commits bekommt (R-247).

### Behoben (Review-Tor P2)

- Import-Grenzen lassen sich nicht mehr über `globalThis.chrome`, `window.GM` oder `import()` umgehen. `src/app.ts` ist eingeschlossen (R-032).
- Keine stillen Fehler mehr in `.then`-Fehlerhandlern und bei einem fehlgeschlagenen Start: Er wird als Toast gemeldet (R-199).
- Der Kompatibilitäts-Check für Safari 15 deckt mehr APIs ab, erkennt nur echte Feature-Erkennung an und warnt bei CSS, das nur die Darstellung verschlechtert. Der Build schreibt erst nach der Prüfung (R-107).
- Der Fallback-Schlüssel heißt `pkbot.settings` statt `pkbot.pkbot.settings`. Fehlt GM, wird das einmal vermerkt (R-100, R-102).
- Der SessionStart-Hook zeigt die Kurzform der aktuellen Phase wieder vollständig. Das prüft jetzt ein Test (R-232).

### Behoben (Review-Tor P2, Runde 2)

- Keine stillen Fehler aus Promises ohne Fehlerbehandlung: typbewusste ESLint-Regeln, `noteRejection` (R-199, D-035).
- Ein Einzelschritt, der auf eine verbotene Aktion trifft, pausiert mit „blocked: …“ wie die Schleife (R-147, R-199).
- Plattform-APIs sind in `core/` und `ui/` auch über Casts, Aliase und berechnete `import()` gesperrt (R-032).
- Der Metadaten-Check lässt nur die erlaubten Schlüssel zu (R-193).
- Hook: Unterpunkte der neuesten „Erledigt“-Einträge sind sichtbar, durchgestrichener Alttext fehlt in der Kurzform, die Vollständigkeit wird geprüft (R-232, D-035).

### Bekannt

- Bei langen Bosskämpfen mit gesperrtem SKIP bleibt der Bot hängen (GAME_RECON §12.8). Der Live-Test meldet das jetzt als Fehler. Behoben wird es in Phase 3.

## [0.1.0] – 2026-11-25

Stand aus dem Vorgänger-Branch (D-016): Chrome-Erweiterung (MV3) und Userscript aus einer Codebasis, Overlay, Bildschirmerkennung über IDs, Strategie mit Kampfsimulation über das eigene `runBattle` des Spiels (eigene Seeds aus dem sichtbaren Zustand, D-019, R-248), Actor-Guard gegen Reset und Logout (R-147).
