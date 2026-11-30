# Änderung 29: MVP-Lenkung in der Liga (D-074, R-267)

Kurzes Design. Eine kleine Änderung, die Fragen beantwortet der Bot-Autor selbst als Product Owner (CLAUDE.md, D-006).

## Absicht
Der Nutzer will Mega-Steine. Ein Stein zählt nur gewonnene Runs, in denen ein Pokémon seiner Linie **MVP** ist. Das Spiel wählt den MVP am Ende des Runs (`pickRunMVP`, v3.9): das Teammitglied mit dem meisten Schaden über den ganzen Run (`state.runStats.contrib[uid].damage`, danach K.o.s, dann wenig Ohnmachten).

`chal32` (2026-11-30): 16 Siege, aber nur 7 MVP-Siege für die Ziel-Linie. Neunmal machte ein Mitglied neben ihr mehr Schaden, etwa Muntier, Letarking, Groudon oder Mewtu. Ein gewonnener Run ohne MVP der Linie bringt dem Stein nichts.

## Ziele, Nicht-Ziele, Anti-Ziele
- **Ziel:** mehr Runs, die gewonnen werden **und** deren MVP aus der Ziel-Linie kommt.
- **Nicht-Ziel:** die Siegquote selbst. Die Leiter-Runs (D-073) und Runs ohne Mega-Ziel bleiben unberührt.
- **Anti-Ziel:** Der Bot verliert viel öfter, nur damit die Linie vorne liegt. Ein Sieg ohne MVP bringt immer noch Pokédollar und zählt als Sieg („Hauptsache er gewinnt ab und zu“).

## Ansätze
1. **Heuristik:** Die Mega-Linie führt, wenn sie nicht viel schwächer ist. Das ist billig, aber blind: Es kennt weder den Schadensstand im Run noch die Siegchance.
2. **Simulation mit Schadensbilanz in der Liga (gewählt):**
   - Die Kampf-Simulation bekommt die Schadensereignisse ohnehin (`runBattle(...).detailedLog`, `attack`, `attackerIdx`, `damage`).
   - Sie startet mit dem Schadensstand des Runs (`state.runStats.contrib`, nur gelesen) und zählt den simulierten Schaden der restlichen Liga dazu.
   - Je Reihenfolge entsteht so die Chance „Liga gewonnen **und** die Linie hat den meisten Schaden“.
   - Das ist genau dort, wo der Run endet. Der Bot kennt dort den vollen Stand, und die Kämpfe auf hohem Level bringen viel Schaden.
3. **Wie 2, dazu Führung auf der Route:** Die Mega-Linie führt auch in normalen Kämpfen. Ob das nötig ist, zeigen erst Daten. Eine schwache Linie, die vorne fällt, bekommt keine Level (applyLevelGain). Zurückgestellt bis zur Messung.
   - **Nachtrag (gleicher Tag, D-075):** Die Daten liegen schon vor. Die Spielstände beim Liga-Eintritt aus `chal29` bis `chal32` zeigen: Larvitar lag nur in 16 von 36 Fällen vorn, oft hatte ein Letarking 94 bis 98 % des Schadens. Die Liga allein schließt solche Lücken nicht. Deshalb gilt Ansatz 3 jetzt auch: Die Linie führt auf der Karte, sobald sie mindestens die Hälfte des stärksten Mitglieds erreicht und 40 % KP hat. Fällt sie im Kampf, bekommt sie die Level als Teilnehmer trotzdem.

## Entscheidung (Ansatz 2)
- **Wann:** Nur auf dem Vorbereitungs-Bildschirm eines Bosses, dessen Kette den Run beendet. In der Arena-Challenge ist das die Liga im dritten Gebiet. Außerdem nur, wenn der Run einen Ziel-Stein hat (`pkbot.megaLearn.pending`) und `FLAGS.mvpSteer` an ist.
- **Bridge:**
  - `simulateBoss` nimmt `mvpLine` an (die Arten der Stein-Linie).
  - Pro Seed startet eine Schadensbilanz aus `state.runStats.contrib` (Kopie, nur gelesen) und zählt jeden simulierten Angriff des eigenen Teams dazu (nach `_uid`).
  - Gewonnen wird nur, wenn die ganze Kette fällt. Dann prüft die Simulation, ob der Eintrag mit dem meisten Schaden zur Linie gehört.
  - Ergebnis je Reihenfolge: `mvpRate`.
- **Wert einer Reihenfolge:** `mvpRate + 0,25 · (Siegquote + 0,25 · Fortschritt)`, sonst wie bisher (D-043). So zählt ein Sieg ohne MVP noch etwas. Hat keine Reihenfolge MVP-Chance, entscheidet wie bisher die Siegquote.
- **Begründung im Log:** etwa „boss sim: 60 % → 55 % with order …, mega MVP 10 % → 45 % (D-074)“.
- **Zusätzlich:** Die Linie kommt aus dem Fortschritt des Spiels (`megaProgress`, nur gelesen), einmal je Run.
- **Schalter:** `FLAGS.mvpSteer`, Standard an. Aus: Wert wie bisher.

## Grenzen und Risiken
- Die Simulation kennt die Zufallszahlen des echten Kampfes nicht (R-239), es bleibt eine Schätzung über eigene Seeds.
- Gleichstand im Schaden ist im Spiel nach K.o.s aufgelöst, hier nicht. Das ist selten und macht kaum einen Unterschied.
- Fehlt `state.runStats` (andere Spielversion), gibt es kein `mvpRate`, und alles bleibt wie bisher.

## Prüfung
- Unit-Tests für die Schadensbilanz (Angriffe nach `attackerIdx`, Startstand aus `contrib`, MVP-Prüfung) und für `simulateBoss` mit `mvpLine` (nur bei einer Kette, die den Run beendet).
- Unit-Test für die Engine: Bei gleicher Siegchance gewinnt die Reihenfolge mit der höheren MVP-Chance. Ohne `mvpRate` bleibt alles wie bisher.
- Live: Messung `chal34` (A/B, Leiter aus): MVP-Siege der Ziel-Linie je gewonnenem Run und je Stunde, mit beiden Schaltern (`mvpSteer`, `megaLead`) gegen ohne.
