# Änderung 30: Alle Challenges (D-078, R-270 bis R-275)

Die Fragen beantwortet der Bot-Autor selbst als Product Owner (CLAUDE.md, D-006). Freigabe: eigenes kritisches Review und D-078.

## Auftrag und Absicht
Auftrag des Nutzers vom 2026-12-07 (wörtlich in `docs/AUFTRAG.md`): „Guck dir die Challenge bitte alle an und ergänze alle was dir dazu einfällt.“

- Bisher spielt der Bot vor allem die Arena-Challenge (D-040), und das mit dem Mega-Ziel des Nutzers (D-063 bis D-077).
- Die Aufklärung vom 2026-12-07 (GAME_RECON §9a) zeigt drei Dinge, die bisher fehlten:
  1. **MVP-Siege zählen in jeder gewerteten Challenge.** Tages- und Wochen-Challenge bringen dem Mega-Stein also genauso viel wie die Arena.
  2. **Die Tages- und Wochen-Challenge zahlen einmalige Belohnungen.** Die Tages-Challenge zahlt 2.000 ₽ pro Tag. Jede Teilstufe der Wochen-Challenge zahlt beim ersten Sieg 2.000 bis 10.000 ₽. Botogels Bescherung bringt zusätzlich Eier (Legendär, Schillernd, Aurora).
  3. **Die Wochen-Challenge kann der Bot gar nicht starten.** Er pausiert am Teilstufen-Bildschirm. Diese Woche läuft dort Botogels Bescherung mit eigenen Geschenk-Bildschirmen.

## Ziele, Nicht-Ziele, Anti-Ziele
- **Ziele:**
  - Der Bot spielt jede Challenge-Art, die mit normalen Bildschirmen auskommt. Dazu zählen Arena, Tages-Challenge und Wochen-Challenge samt Botogels Bescherung.
  - Er holt die einmaligen Belohnungen von selbst ab, wenn der Nutzer „Automatisch“ wählt: Tages-Challenge einmal am Tag, offene Pflicht-Teilstufen der Woche. Danach macht er mit der Arena weiter (Leiter, Mega-Farm).
  - Was er nicht kann, erkennt er und sagt es, statt hängen zu bleiben (R-041).
- **Nicht-Ziele:**
  - Den Endlos-Modus automatisieren. Er bringt keinen MVP und keine einmalige Belohnung, nur Pokédollar pro Karte. Ein geparkter Endlos-Run gehört dem Nutzer (R-214).
  - Koop-Wochen (Soul Link, Partner) und Deck-Wochen (Spire-Karten) spielen. Sie haben ganz eigene Bildschirme, die es diese Woche nicht zu sehen gibt.
  - Das Geschenk im „Stiefel“ (`.weekly-gift-btn`) abholen. Das bleibt dem Nutzer, der Bot weist nur darauf hin.
- **Anti-Ziele:**
  - Der Bot verbringt Stunden an einer unmöglichen Teilstufe und farmt keine Steine mehr. Deshalb gibt es eine Grenze an Versuchen je Teilstufe und Woche.
  - Er wirft das Mega-Ziel des Nutzers über den Haufen. Die Arena-Leiter und die Mega-Farm bleiben, wie sie sind.
  - Er klickt etwas, das Pokédollar ausgibt (R-237).

## Ansätze
### Geschenke in Botogels Bescherung
1. **Feste Rangfolge**, etwa „weiteres Botogel > Attacke > Level …“. Billig, aber blind: Ob ein neuer Typ gegen den nächsten Boss mehr bringt als +3 Level, weiß sie nicht.
2. **Simulation je Geschenk (gewählt):** Jedes angebotene Geschenk wird als Team-Variante gebaut und gegen die nächsten Bosse und die Liga simuliert. Das ist dieselbe Wertung wie beim Tausch (`simulateSwap`: aktuelle Kette + 0,6 × nächste + Liga-Anteil).
   - Ein neuer Typ wird mit dem Erwartungswert bewertet: das Beste aus 3 zufälligen erlaubten Typen. Steht die Typwahl schon fest, gilt der beste der 3 angebotenen.
   - Verwandeln (letzte Karte) kennt sein Ergebnis vorher nicht. Es bekommt einen festen Vorrang, weil fast jedes Pokémon stärker ist als Botogel.
   - Gibt es keine Bridge, gilt die feste Rangfolge aus Ansatz 1.
3. **Lernen aus Runs:** Die Woche dauert nur sieben Tage, dafür reichen die Daten nicht.

### Welche Challenge der Bot wann spielt
1. **Nur manuell:** Der Nutzer stellt Arena, Täglich oder Wöchentlich ein. Dann bleiben die einmaligen Belohnungen liegen, wenn er nicht daran denkt.
2. **Plan „Automatisch“ (gewählt):**
   - Erst die Tages-Challenge, solange sie heute noch nicht geschafft ist (höchstens 3 Versuche am Tag). Bietet das Spiel keinen Starter des Tages-Typs an, gilt der Tag als nicht spielbar.
   - Dann offene Pflicht-Teilstufen der Woche, in der Reihenfolge des Spiels (leichteste zuerst), höchstens 4 Versuche je Teilstufe und Woche. Das gilt nur für unterstützte Wochen.
   - Dann wie bisher die Arena: Leiter, dann Mega-Farm auf Stufe 1.
   - Gelesen wird aus dem DOM des Auswahl-Bildschirms (`.chal-weekly-card--done`, `.weekly-sub.done`) und, für die Merkmale der Wochen, über die Bridge (`getCurrentWeeklyChallenge`, nur gelesen).
3. **Wert pro Stunde über alle Arten** (Pokédollar und MVP gemeinsam): Dafür fehlen Messwerte. Kommt vielleicht später.

## Entscheidung im Einzelnen
- **Einstellung „Challenge“:** neue Wahl „Automatisch (alle)“ (`chalKind: 'auto'`). Sie wird zur Voreinstellung. Ein gespeicherter Wert „arena“ aus der alten Voreinstellung wird einmalig auf „auto“ umgestellt (Einstellungs-Version). Wer danach bewusst „Arena“ wählt, behält das.
- **Wochen-Challenge:**
  - Auf `weekly-select` (ohne `--gym`) wählt der Bot die erste offene Pflicht-Teilstufe. Sind alle Pflichtstufen erledigt, wählt er die erste Teilstufe als Wiederholung. Im Plan „Automatisch“ geht er dann zur Arena.
  - Ist die Woche nicht unterstützt, pausiert der Bot bei der manuellen Wahl „Wöchentlich“ mit Begründung. Im Plan „Automatisch“ überspringt er sie.
  - Nicht unterstützt sind diese Merkmale einer Teilstufe: `soulLink`, `slParallel`, `slPartner`, `slSolo`, `deck`, `spEndless`.
- **Botogels Bescherung:** neuer Bildschirm-Typ `gift` (`#gift-screen`). Die Entscheidung über das Geschenk kommt aus der Simulation (`simulateGifts`), danach Typwahl und Botogel-Wahl nach dem Ergebnis der Simulation. Ein unbekanntes Geschenk (neues `data-gift`) führt zur Pause, nicht zum Raten.
- **Endlos-Modus:** Der Bot startet ihn nie und setzt keinen geparkten Run fort. Steht er im Endlos-Untermenü, pausiert er mit „Endlos-Modus wird nicht automatisch gespielt“.
- **Overlay:** Im Plan „Automatisch“ zeigt eine Zeile „Heute“, was ansteht, etwa „Tages-Challenge Pflanze (2.000 ₽) · Woche 0/1 · dann Arena“.
- **Schalter:** `FLAGS.weeklyGiftSim` (Simulation der Geschenke, aus = Rangfolge). Der Plan hängt an der Einstellung, nicht an einem Flag.

## Grenzen und Risiken
- Die Abschlussbildschirme der Wochen-Challenge (Nikolausgeschenke öffnen) sind noch nicht gesehen. Der Bot pausiert dort zuerst und meldet das. Sie werden im ersten Live-Lauf aufgezeichnet und nachgezogen.
- Botogel ist schwach (BST 330). Die Siegquote der Bescherung ist unbekannt. Die Versuchsgrenze schützt die Mega-Farm.
- Die nächste Woche (Einall-Fähigkeiten, ab 11.12.) läuft mit normalen Bildschirmen. Die Fähigkeiten rechnet die Simulation schon mit, weil sie den Kampf des Spiels nutzt.

## Prüfung
- **Unit-Tests:**
  - Teilstufen lesen (DOM-Fixture `weekly-select` der Bescherung).
  - Wahl der Teilstufe, Merkmale unterstützt oder nicht.
  - Geschenk-Bildschirm erkennen: Optionen, Typwahl, Botogel-Wahl.
  - Entscheidung aus dem Sim-Ergebnis, Rangfolge ohne Bridge.
  - Plan „Automatisch“: Reihenfolge, Versuchsgrenzen, Tageswechsel.
  - Umstellung der Einstellungen.
- **E2E:** Die Overlay-Zeile „Heute“ passt auf 4 Viewports.
- **Live:**
  - `wk2` spielt Botogels Bescherung 60 bis 120 Minuten.
  - `auto1` spielt den Plan „Automatisch“ mit dem Spielstand vom 25.11.: Tages-Challenge, Woche, dann Arena.
