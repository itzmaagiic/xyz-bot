# Strategie (DecisionEngine)

Alle Entscheidungen sind reine Funktionen in `src/core/strategy/` und unit-getestet. Jede trägt eine Begründung, die
im Overlay und im Log steht. Die Spielmechanik, auf der das aufbaut, steht in `docs/GAME_RECON.md` §8.

## Kernidee: mit der Kampf-Engine des Spiels simulieren

Ein Kampf wird im Spiel sofort komplett berechnet (`runBattle`). Die Bridge ruft dieselbe Funktion mit tiefen Kopien auf,
sichert RNG-Seed und Instanz-Zähler vorher und stellt beide danach exakt wieder her. Live geprüft: `state`, Seed und
Zähler sind danach identisch. 280 Bosskämpfe dauern etwa 60 ms, 68 Routen × 8 Durchläufe etwa 0,7 s.

**Fairness:** Simuliert wird nur mit eigenen Seeds, also über die Verteilung möglicher Gegner und Kampfverläufe. Der Bot
sagt nie den echten nächsten Gegner oder Kampfausgang aus dem gesäten Zufall voraus.
Seit 2026-11-25 (D-025, R-248) kommt die Seed-Basis aus einem FNV-1a-Hash des **sichtbaren** Zustands, also Karte, Knoten
und Team mit Art, Level und KP (`src/core/bridge/sim-seed.ts`), und nicht mehr aus `getRngSeed()`. Davor war sie daraus abgeleitet.
`getRngSeed()` dient nur noch zum Sichern und Wiederherstellen. Gleicher sichtbarer Zustand bedeutet gleiche Simulation und damit gleiche Entscheidung (R-030).

| Simulation                    | Wofür                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `simulatePaths`               | **Route.** Jeder Pfad bis zum Boss wird Knoten für Knoten durchgespielt: Gegner werden so erzeugt wie im Spiel (Level-Formel, Artenpool, Trainergröße, Spezialtyp), HP und Ohnmachten übertragen sich, nach jedem Sieg gibt es +2 Level für Lebende, Fänge kommen aus dem echten Pool, das Pokécenter heilt, „?“ mit den echten Wahrscheinlichkeiten. Ergebnis: P(Pfad überleben **und** Boss schlagen) und danach die Chance gegen den **nächsten** Boss (Heilung plus 6 Level angenommen). |
| `simulateBoss` (Reihenfolgen) | **Boss-Vorbereitung.** Kandidaten-Reihenfolgen (jeder als Lead, nach Level, nach HP) × 40 Kämpfe. Die beste wird über Shift+Slot-Tausche hergestellt (jede Permutation ist so erreichbar, erschöpfend getestet).                                                                                                                                                                                                                                                                             |
| `simulateCatch`               | **Fang.** Für jedes Angebot und für „keins“ wird das Team gegen den aktuellen und den nächsten Boss simuliert.                                                                                                                                                                                                                                                                                                                                                                               |
| `simulateNodes`               | Schnelle Vorsortierung, wenn es mehr als 36 Routen gibt.                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Bewertung einer Route: `P·100 + 60·P·P(nächster Boss) + Boni (Item 4, Move-Tutor 5, Shiny 6, „?“ 2) + 0,5·Ø-Level`.

## Items (echte IDs aus `ITEM_POOL` / `USABLE_ITEM_POOL`)

- **Auswahl:** Rare Candy 8, TM 8 (nur solange jemand unter Stufe 2 ist), Expert Belt 7,5, Choice Band 7, Wide Lens 6,5,
  Leftovers 6,5, Choice Specs 6,5 … Sacred Ash 9, wenn jemand besiegt ist, sonst 6. Typ-Booster zählen nach den Attacken im Team.
- **Beutel:** Verbrauchsitems landen im Beutel. Candy, TM und Mondstein setzt der Bot sofort ein, Sacred Ash erst, wenn
  jemand besiegt oder unter 35 % ist. Das Spiel öffnet den Beutel nur per Pointer-Geste mit `setPointerCapture`, die synthetische
  Events nicht erfüllen. Die Bridge ruft deshalb `openUsableItemModal`/`openItemEquipModal` auf (wie ein Tipp aufs Symbol), die
  Auswahl klickt der Bot im Dialog. Ziele sind nur Zeilen, die das Spiel freigibt (`data-shortcut`).
- **Halter:** Choice Band → stärkster physischer, Choice Specs → stärkster spezieller Angreifer, Typ-Booster → passende
  Attacke, Leftovers/Assault Vest/Red Card/Rocky Helmet/Shell Bell → haltbarstes Mitglied, Lucky Egg → niedrigstes Level.
  Bevorzugt werden Mitglieder ohne Item. `data-unequip` wird nie geklickt.

## Weitere Entscheidungen

- **Starter:** bester Schnitt gegen die ersten zwei Arenatypen (Kanto ⇒ Bisasam).
- **Team voll:** das schwächste Mitglied freilassen, außer der Neuzugang ist schwächer.
- **Reihenfolge auf der Karte:** das stärkste lebende Pokémon führt. Besiegte bekommen keine XP und kämpfen nicht.
- **Ohne Bridge (DOM-Fallback):** die Heuristiken (`map.ts`, `choices.ts`) als Rückfallebene.

## Messwerte (Live, Kanto Classic, bereinigter echter Spielstand)

| Stand                                                                                         | Ergebnis                                                                                                                                                                                                         |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| erste Version (Typ-Parser-Bug, falsche Teamgrenze)                                            | fast nur Solo-Starter, ≈ 0–0,3 Orden pro Run                                                                                                                                                                     |
| + Bugfixes und Heuristiken                                                                    | Ø 0,5–1,1 Orden, Brock oft Endstation                                                                                                                                                                            |
| + Knoten- und Boss-Simulation                                                                 | Brock in 8 von 11 Runs, Misty wird die Wand                                                                                                                                                                      |
| + Pfadsimulation mit HP und Ohnmachten                                                        | Läufe mit 4, 4, 5, 7 und 8 Orden                                                                                                                                                                                 |
| **Variante A** (Pfadsimulation, Level-Gewichtung 2,5, Gauntlet, Beutel, Fänge per Simulation) | 12 Runs Ø **3,2 Orden**: [2,3,5,8,3,1,5,1,5,3,1,1]; der 8-Orden-Run schlug Lorelei, Bruno, Agatha und Lance und gewann den fünften Kampf gegen Gary (+2 Level danach, kein Game Over) → **erster Champion-Sieg** |

### Erster bestätigter Champion-Sieg

Variante H (Commit `07f98ec`: Pfadsimulation mit Zwei-Map-Horizont und Ketten-Fortschritt), Run 13 einer Session,
Sieg im dauerhaften Zähler des Overlays („13 · 1 Sieg · 12 Niederlagen“) und Sieg-Bildschirm erkannt.

- Map 9: Legendäres **Lavados** unterwegs gewonnen und ins Team geholt, Pokécenter direkt vor den Top 4.
- Vor **jedem** Top-4-Kampf hat die Reihenfolge-Simulation umgestellt: 8 % → 57 %, 53 % → 75 % → 85 %, 68 % → 95 %,
  vor Gary 100 %.
- Siegerteam: Kingler 76, Lavados 74, Digdri 73, Aerodactyl 72, Amoroso 70, Blitza 65.

## A/B-Tests (je etwa 30 Minuten, parallel)

| Variante                                               | Runs | Ø Orden |
| ------------------------------------------------------ | ---- | ------- |
| A (Standard)                                           | 12   | **3,2** |
| B: Level-Gewichtung 0,5                                | 10   | 2,1     |
| C: + gemeinsame Reihenfolgensuche, Top-3-Level, Tausch | 10   | 1,8     |
| D: C + multiplikative Bewertung                        | 8    | 2,5     |
| E: multiplikativ ohne C-Neuerungen                     | 10   | 2,5     |

Die Varianten C–E stecken hinter Flags (`src/core/flags.ts`, Build mit `PKBOT_FLAGS='{"…":true}'`) und sind aus.
Die Stichproben sind klein; die Rangfolge A > {B…E} war aber über die ganze Laufzeit stabil.

## Was einen Run killt (Auswertung aller Live-Tode)

- **Die meisten Tode passieren unterwegs, fast immer bei Trainern** (2–3 Pokémon auf Trainerlevel bei gleicher XP wie
  ein Wildkampf). Am Boss wird seltener verloren.
- Oft hatte die Simulation dort schon 0 % gezeigt: Das Team war durch Abnutzung (Besiegte bleiben bis zum Pokécenter K.o.)
  oder fehlende Level schon in einer aussichtslosen Lage.
- Die Gesamtchance ist ein Produkt über 9 Maps (0,95⁹ ≈ 63 %). Zuverlässigkeit braucht ≥ 99 % pro Map.
- Vor jedem Top-4-Mitglied erscheint die Boss-Vorbereitung; die Reihenfolge-Simulation hob die Kettenchance dort
  z. B. von 3 % auf 65–78 %.

## Challenge-Modus (Fokus seit D-040)

### Baseline Arena-Challenge (2026-11-27, 30 min live, bereinigter Spielstand, `artifacts/chal1`)
- **Übernommener Run aus dem Spielstand:** Niederlage gegen Pryce (Karte 6, 6 Orden).
- **Neuer Run mit dem stärksten PC-Starter** (Mega-Mewtu Y, shiny, 50 Buff-Punkte): Alle 8 Arenaleiter wurden mit simulierten 100 % geschlagen, danach kam die **Niederlage gegen „Unova League +4“** (Top 4 und Champ am Stück). Team Lv 87–98, die Simulation sagte dort von Anfang an 0 %, und schon auf Karte 8 nur „~31 %“.
- **Dritter Run:** Abbruch durch einen Bot-Fehler. Beim Attacken-Lehrer kennen alle die Attacke schon, der Bot hielt den Dialog für einen Item-Dialog. Behoben.
- **Ursache der Liga-Niederlage:** Solange alle Bosse ~100 % zeigen, gibt die Simulation beim Fangen kein Signal. Gefangen wurden deshalb schwache Arten (Nuzleaf, Swadloon, Shellos, Maractus). Die Liga ist erst im letzten Gebiet vorausberechenbar (`endlessState.currentRegion.trainers` umfasst nur das aktuelle Gebiet), dann ist es zu spät.

### Änderung 1 (2026-11-27)
- Bei Gleichstand der Simulation (gesättigt) entscheidet die Summe der Basiswerte.
- Mit vollem Team wird nur eine deutlich stärkere Art gefangen (≥ 15 % über dem schwächsten Mitglied), die das schwächste ersetzt.
- Messung: `artifacts/chal2` brach am Bildschirm „Neues Pokémon!“ ab (Bot-Fehler, behoben). Gültig ist `artifacts/chal3` (30 min live, 2026-11-27).

### Messung nach Änderung 1 (`artifacts/chal3`)
| | Baseline (`chal1`) | Änderung 1 (`chal3`) |
|---|---|---|
| Neue Runs bis zum Ende | 1 | 5 |
| Siege | 0 | 0 |
| Bis zur Liga (Etappe 9) gekommen | 1 von 1 | 5 von 5 |
| Ende | Niederlage „Unova League +4“ | 5× Niederlage in der Liga (Sinnoh, Hoenn 2×, Kanto, Unova) |
| Team in der Liga | Lv 87–98, schwache Arten (Shiftry, Leavanny, Gastrodon …) | Lv 85–109, viele Legendäre (Latios, Articuno, Celebi, Deoxys, Kyurem, Azelf, Moltres …) |

- Der übernommene Run aus dem Spielstand verlor wie in der Baseline gegen Pryce. Er zählt nicht, weil sein Team nicht vom Bot stammt.
- **Änderung 1 wirkt bei den Fängen:** Die Teams bestehen jetzt aus deutlich stärkeren Arten. Am Ergebnis ändert das nichts, denn die 8 Arenen schafft der Bot ohnehin, und an der Liga scheitert er weiter.
- **Die Liga ist der Engpass.** Auf der letzten Karte sagte die Simulation jedes Mal 0 % (einmal 11 % bzw. 19 %). Auf den Karten davor schätzte die Vorschau „dann Liga ~60–93 %“. Diese Vorschau ist viel zu optimistisch, deshalb bereitet sich der Bot nicht vor.
- „League +4“ ist eine Kette aus 5 Trainern (Top 4 und Champion) ohne Heilung. Vor jedem Kampf gibt es einen Vorbereitungs-Bildschirm. Die Gegner werden der Reihe nach stärker (Stufe des Champions minus 6 pro Platz davor).
- **Die Runs kamen weiter als gedacht:** Jeder neue Run schlug 3 bis 4 der 5 Liga-Gegner.
- **Gefundener Fehler:** Nur das erste Mitglied kämpfte, die anderen standen mit vollen KP daneben. Mewtu ging mit 11 % KP in den Champion-Kampf. Grund: Die Simulation spielte vor jedem Liga-Kampf wieder alle 5 Gegner durch, ergab so immer 0 %, und der Bot stellte nie um. Details in D-043.

### Änderung 2 (2026-11-27, D-043)
- Die Liga-Simulation beginnt beim aktuellen Gegner (`state._erGauntlet.idx`).
- Die Reihenfolge vor jedem Liga-Kampf richtet sich nach Siegchance + 0,25 × Fortschritt. Ist kein Gesamtsieg in Sicht, entscheidet also, wie weit das Team kommt.
- Die Vorschau heißt jetzt „~N % of the fights“, denn sie war nie eine Siegchance.
- Messung `artifacts/chal4` (30 min live):
  - Übernommener Run aus dem Spielstand: wieder Niederlage gegen Pryce (zählt nicht). Diesmal hat der Bot vorher umgestellt, simulierte Chance 0 % → 45 %.
  - **Erster neuer Run: Sieg.** Erster Challenge-Sieg des Bots, Stufe 3. Das Team aus Legendären (Rayquaza, Dialga, Arceus, Shaymin, Victini) kam über viele Legendären-Knoten zusammen, die Liga lag in der Simulation bei 98–100 %.
  - **Danach wählte das Spiel automatisch Stufe 4** (nächste Ordensstufe). Die 5 weiteren Runs sind deshalb nicht mit `chal3` vergleichbar: 2× Niederlage in der Liga, 2× gegen den 7. Arenaleiter, 1× gegen den 4.
  - Folge für Messungen: Der Live-Test kann die Stufe jetzt festlegen (`LIVE_LEVEL`, z. B. `2` = Stufe 3).

### Änderung 3 (2026-11-27, D-044)
- Die Liga steht ab dem Start des Runs fest (`endlessState.wtGauntletPick`) und ist mit Lv 106–140 viel stärker als jede Arena.
- Fang- und Relikt-Simulation bewerten deshalb zusätzlich, welchen Anteil der Liga-Kämpfe das Team gewinnen würde. Das Team wird dafür auf das typische Ankunftslevel projiziert (Arena 8 minus 6).
- Gewicht 0,25: Bei Arena-Risiko zählt die Arena, sind die Arenen sicher, entscheidet die Liga.
- Messung `artifacts/chal5` (30 min, feste Stufe 3, Änderungen 1–3):
  | | `chal3` (Änderung 1) | `chal5` (Änderungen 1–3) |
  |---|---|---|
  | Abgeschlossene neue Runs | 5 | 5 (+1 bei Messende in der Liga) |
  | Siege | 0 | **1** |
  | Niederlagen in der Liga | 5 | 3 (nach 3–5 Liga-Kämpfen) |
  | Frühe Niederlage | 0 | 1 (Viola, Arena 1) |
  - Die frühe Niederlage hat eine andere Ursache als die Änderungen: Der Bot hatte den Mega-Stein des Starters durch ein Item ersetzt (D-045). Mewtu kämpfte allein und ohne Mega-Form, und auf Karte 1 lag kein Fang auf der gewählten Route.
  - Die Begründungen zeigen den Liga-Anteil, etwa „st_psychic_tera … (Johto League: 0 % → 27 % of the fights)“.
  - Die Stichprobe ist klein. Ein Sieg in 5 Runs ist ein Hinweis, noch kein Beleg.

### Änderung 4 (2026-11-27, D-045)
- Mega-Steine werden nie ersetzt und gehen nur an die passende Art. Gehaltene Items tauscht der Bot nur gegen klar bessere.
- Messung `artifacts/chal6` (30 min, Stufe 3, Änderungen 1–4): 0 Siege in 4 abgeschlossenen Runs, 3× Niederlage in der Liga, 1× gegen den 8. Arenaleiter, 1 Run stand bei Messende in der Liga.
  - Der Mega-Stein bleibt jetzt erhalten.
  - **Neuer Engpass:** Weil Mega-Mewtu allein alle Arenen schafft, fing der Bot kaum noch. Teamgröße je Etappe in zwei Runs: `1,1,1,1,2,2,2,2,3` und `1,1,1,1,1,2,2,3,5`. Mit 2 bis 3 Mitgliedern ist die Liga nicht zu schlagen.
  - Ursache: Fang-Knoten hatten in der Routenbewertung keinen Wert, und ein Fang senkt das Durchschnittslevel (D-046).

### Änderung 5 (2026-11-28, D-046)
- Fang-, Legendären- und Shiny-Knoten zählen auf der Route, solange das Team nicht voll ist: je 20 für Mitglied 2–3, je 12 für 4–6, gewichtet mit der Überlebenschance.
- Messung `artifacts/chal7` (30 min, Stufe 3, Änderungen 1–5): 0 Siege in 5 abgeschlossenen Runs. 4× Niederlage in der Liga, 1× gegen den 5. Arenaleiter.
  - Das Team war ab Etappe 2 bis 3 voll, aber schwach. Durchschnittslevel am Ende jeder Etappe:

    | Etappe | 1 | 3 | 5 | 7 | 9 (Liga) |
    |---|---|---|---|---|---|
    | `chal5` | 14 | 37 | 55 | 72 | 95 |
    | `chal6` | 13 | 33 | 52 | 65 | 85 |
    | `chal7` | 11 | 26 | 40 | 54 | 69 |
  - Ursache: weniger Kämpfe (etwa 28 statt 34 pro Run), weil ein Fang so viel zählte wie vier Kämpfe. Dazu fielen schwache Mitglieder durch Flächenschaden um und bekamen keine Level mehr (D-047).

### Änderung 6 (2026-11-28, D-047)
- Der Level-Wert einer Route zählt nur das Start-Team. Ein neues Mitglied ist etwa einen Kampf wert (6 bzw. 3).
- Messung `artifacts/chal8` (30 min, Stufe 3, Änderungen 1–6): **1 Sieg** in 4 abgeschlossenen Runs, 3× Niederlage in der Liga.
  - Durchschnittslevel am Ende der Etappen 1/3/5/7/9: 10 / 32 / 51 / 67 / 87. Das ist besser als `chal7` (69 in der Liga), liegt aber noch unter `chal5` (95). Die Teams sind ab Etappe 3 bis 6 voll.
  - Ein Team kam mit Lv 97–103 in die Liga und verlor trotzdem. Es bestand aus schwächeren Arten (Ursaring, Crustle, Dunsparce, Bouffalant, Gogoat).
  - **Die Liga-Bewertung war zu optimistisch:** „league 80–100 % of the fights“ bei Teams, die dann verloren (D-048).

### Änderung 7 (2026-11-28, D-048)
- Die Liga-Bewertung projiziert das Team mit dem gemessenen Fortschritt von rund 9,5 Level pro verbleibender Karte statt auf ein festes Ankunftslevel.
- Im Endlos-Modus gibt es in der Simulation keine Level-Grenze mehr, wie im Spiel.
- Messung `artifacts/chal9` (**60 min**, Stufe 3, Änderungen 1–7): **0 Siege** in 8 abgeschlossenen neuen Runs, 6× Niederlage in der Liga, 2× gegen den 7. Arenaleiter. Änderung 7 bringt also nichts Messbares.

### Zwischenstand Siege auf Stufe 3 (abgeschlossene neue Runs, je etwa 30 min; ab `chal28` steht die Stufe dabei)
| Messung | Stand | Siege |
|---|---|---|
| `chal3` | Änderung 1 | 0 / 5 |
| `chal5` | + 2, 3 | 1 / 5 |
| `chal6` | + 4 | 0 / 4 |
| `chal7` | + 5 | 0 / 5 |
| `chal8` | + 6 | 1 / 4 |
| `chal9` | + 7 (60 min) | 0 / 8 |
| `chal10a` | Carry Mega-Mewtu (60 min) | 1 / 8 |
| `chal10b` | Carry Slakoth (60 min) | **3 / 8** |
| `chal11a` | Starter automatisch → Slakoth (60 min) | **4 / 8** |
| `chal11b` | Tages-Challenge Geist → Giratina (60 min) | **5 / 8** |
| `chal12a` | + Carry-Items (Arena, Slaking) | 3 / 8 |
| `chal12b` | + Carry-Items (Tages-Challenge, Giratina) | 4 / 8 |
| `chal13a` | Starter Giratina (Arena, 60 min) | 2 / 8 |
| `chal13b` | Starter Regigigas (Arena, 60 min) | 4 / 8 |
| `chal14a` | + Frühphase in der Starterwahl → Regigigas (60 min) | 4 / 9 |
| `chal14b` | + Frühphase in der Starterwahl → Regigigas (60 min) | **6 / 9** |
| `chal15a` | + Teilschaden im verlorenen Kampf (60 min) | 3 / 11 |
| `chal15b` | + Teilschaden im verlorenen Kampf (60 min) | 4 / 9 |
| `chal16a` | A/B: Teilschaden aus | 5 / 9 |
| `chal16b` | A/B: Teilschaden an | 6 / 10 |
| `chal17a` | Teilschaden aus, + Tausch folgt Fang-Simulation (60 min) | 5 / 9 |
| `chal17b` | Teilschaden aus, + Tausch folgt Fang-Simulation (60 min) | **7 / 9** |
| `chal18a` | + Fang ersetzt nie den Carry (60 min) | **7 / 9** |
| `chal18b` | + Fang ersetzt nie den Carry (60 min) | 4 / 9 |
| `chal19a` | + Tausch-Simulation (60 min) | 5 / 9 |
| `chal19b` | + Tausch-Simulation (60 min) | 5 / 10 |
| `chal20a` | + Liga zählt mit vollem Sieg (60 min) | 3 / 8 |
| `chal20b` | + Liga zählt mit vollem Sieg (60 min) | 5 / 9 |
| `chal21a` | A/B: Level-Gewicht 2,5 (60 min) | **7 / 8** |
| `chal21b` | A/B: Level-Gewicht 2,5 (60 min) | 5 / 9 |
| `chal21c` | A/B: Level-Gewicht 5 – abgebrochen nach dem ersten Run (Kampf über 120 s, kein Hänger) | – |
| `chal21d` | A/B: Level-Gewicht 5 (60 min) | 4 / 8 |
| `chal22a` | A/B: Level-Gewicht 2,5, + Tutor für den Carry 40 (60 min) | 5 / 9 |
| `chal22b` | A/B: Level-Gewicht 2,5, + Tutor für den Carry 40 (60 min) | 6 / 9 |
| `chal22c` | A/B: Level-Gewicht 5, + Tutor für den Carry 40 (60 min) | 4 / 9 |
| `chal22d` | A/B: Level-Gewicht 5, + Tutor für den Carry 40 (60 min) | **7 / 9** |
| `chal23a` | + Starter passend zum Champion, Attacken-Fix (60 min) | **8 / 9** |
| `chal23b` | + Starter passend zum Champion, Attacken-Fix (60 min) | 5 / 9 |
| `chal23c` | + Starter passend zum Champion, Attacken-Fix (60 min) | 7 / 9 |
| `chal23d` | + Starter passend zum Champion, Attacken-Fix (60 min) | 5 / 10 |
| `chal24a` | A/B: mit Reichweite bei Fang-Gleichstand (60 min) | 5 / 9 |
| `chal24b` | A/B: mit Reichweite bei Fang-Gleichstand (60 min) | **8 / 9** |
| `chal24c` | A/B: ohne Reichweite (60 min) | 6 / 9 |
| `chal24d` | A/B: ohne Reichweite (60 min) | 5 / 10 |
| `chal25a` | Stand nach D-061, mit Liga-Spielständen fürs Labor (60 min) | 6 / 9 |
| `chal25b` | Stand nach D-061, mit Liga-Spielständen fürs Labor (60 min) | **8 / 9** |
| `chal25c` | Stand nach D-061, mit Liga-Spielständen fürs Labor (60 min) | 7 / 9 |
| `chal25d` | Stand nach D-061, mit Liga-Spielständen fürs Labor (60 min) | **8 / 9** |
| `chal26a` | Mega-Ziel automatisch, Knakrack (60 min) | 5 / 11 |
| `chal26b` | Mega-Ziel automatisch, Knakrack (60 min) | 5 / 11 |
| `chal26c` | Mega-Ziel automatisch, Knakrack (60 min) | 5 / 13 |
| `chal26d` | Mega-Ziel automatisch, Knakrack (60 min) | 7 / 13 |
| `chal27a` | + Fragezeichen-Knoten richtig simuliert (60 min) | 6 / 10 |
| `chal27b` | + Fragezeichen-Knoten richtig simuliert (60 min) | 5 / 10 |
| `chal27c` | + Fragezeichen-Knoten richtig simuliert (60 min) | 6 / 11 |
| `chal27d` | + Fragezeichen-Knoten richtig simuliert (60 min) | 5 / 12 |
| `chal28a` | A/B: **Stufe 1**, Mega-Ziel (60 min) | **8 / 13** |
| `chal28b` | A/B: **Stufe 1**, Mega-Ziel (60 min) | 7 / 12 |
| `chal28c` | A/B: Stufe 3, Mega-Ziel (60 min) | 4 / 13 |
| `chal28d` | A/B: Stufe 3, Mega-Ziel (60 min) | 5 / 16 |
| `chal29a` | A/B: Mega-Linie gegen jeden Champion, Stufe 1 automatisch (60 min) | 4 / 14 |
| `chal29b` | A/B: Mega-Linie gegen jeden Champion, Stufe 1 automatisch (60 min) | 6 / 10 |
| `chal29c` | A/B: ohne, Stufe 1 automatisch (60 min) | **8 / 10** |
| `chal29d` | A/B: ohne, Stufe 1 automatisch (60 min) | 3 / 10 |
| `chal30a` | A/B: Level wie im Spiel (60 min) | 6 / 13 |
| `chal30b` | A/B: Level wie im Spiel (60 min) | 3 / 13 |
| `chal30c` | A/B: Level +2 je Sieg wie bisher (60 min) | 4 / 13 |
| `chal30d` | A/B: Level +2 je Sieg wie bisher (60 min) | 4 / 14 |
| `chal31a` | Mega-Ziel lernt (D-070), Untergrenze 10 % (120 min) | 6 / 26 |
| `chal31b` | Mega-Ziel lernt (D-070), Untergrenze 10 % (120 min) | 8 / 31 |
| `chal31c` | Mega-Ziel lernt (D-070), Untergrenze 10 % (120 min) | 5 / 24 |
| `chal31d` | Mega-Ziel lernt (D-070), Untergrenze 10 % (120 min) | 6 / 32 |
| `chal32a` | Untergrenze 5 % (D-071), Testspielstand nach Knakrackit (120 min) | 7 / 33 |
| `chal32b` | Untergrenze 5 % (D-071), Testspielstand nach Knakrackit (120 min) | 3 / 30 |
| `chal32c` | Untergrenze 5 % (D-071), Testspielstand nach Knakrackit (120 min) | 2 / 32 |
| `chal32d` | Untergrenze 5 % (D-071), Testspielstand nach Knakrackit (120 min) | 4 / 35 |
| `chal33a` | Orden-Leiter (D-073), danach Stufe 1, Testspielstand nach Knakrackit (120 min) | 5 / 26 |
| `chal33b` | Orden-Leiter (D-073), danach Stufe 1, Testspielstand nach Knakrackit (120 min) | 5 / 23 |
| `chal33c` | Steine pro Stunde (D-072), ohne Leiter (120 min) | 3 / 19 |
| `chal33d` | Steine pro Stunde (D-072), ohne Leiter (120 min) | 8 / 27 |
| `chal34a` | MVP-Lenkung an (D-074, D-075), Leiter aus (120 min) | 6 / 26 |
| `chal34b` | MVP-Lenkung an (D-074, D-075), Leiter aus (120 min) | 2 / 32 |
| `chal34c` | MVP-Lenkung aus, Leiter aus (120 min) | 3 / 27 |
| `chal34d` | MVP-Lenkung aus, Leiter aus (120 min) | 2 / 33 |
| `chal35a` | Generalprobe: alle Standards, Spielstand vom 25.11. (120 min) | 9 / 27 |
| `chal35b` | Generalprobe: alle Standards, Spielstand vom 25.11. (120 min) | 10 / 25 |
| `chal35c` | Generalprobe: alle Standards, Spielstand vom 25.11. (120 min) | 9 / 22 |
| `chal35d` | Generalprobe: alle Standards, Spielstand vom 25.11. (120 min) | 11 / 18 |
- Bei 4 bis 5 Runs pro Messung sind die Unterschiede noch Zufall. Belegt sind vor allem die gefundenen Fehler, jeweils aus den Run-Logs. Für eine belastbare Quote braucht es längere Messungen.

## Run-Logs lesen (P3b, D-005, D-038)

- **Woher:**
  - Overlay → „Runs exportieren“ (Datei `pkbot-runs-<Datum>.json`, Format `pkbot-runs/1`).
  - Übernahme ins Repo mit `npm run runs:import -- <datei>` nach `runs/<YYYY-MM-DD>-<HHMMSS>-<rand4>/`.
  - Der Live-Test exportiert selbst nach `PKBOT_OUT/runs-export.json`, mit `LIVE_SAVE_RUNS=1` direkt nach `runs/`.
- **`decisions.jsonl`:** eine Zeile je ausgeführter Entscheidung (Wartezyklen nicht). Die Felder:
  - `state`: Team mit KP und Typen, Items, Beutel, Orden, Karte, Knoten samt Typ, `eliteIndex`, nächster Boss
  - `options`, `scores`: alle bewerteten Optionen mit Score und Faktoren, etwa `boss`, `survive`, `next` bei Routen
  - `chosen`, `reason`, `confidence`: die simulierte Erfolgsquote, falls vorhanden
  - `outcome`: `ok` oder `no-effect` beim Klick, `win` oder `loss` beim Run-Ende
- **`summary.json`:**
  - `result`: `win`, `loss`, `open` oder `aborted`; `progress`
  - `cause`: bei einer Niederlage der letzte Kampf mit Knotentyp, Karte, Boss und Team, beim Abbruch die Pause mit Art
  - `screenTimes`: Verweildauer je Bildschirm, also die Kampfdauern für die Budgets im Live-Test
  - `errors`: aus beiden Welten
  - `optionCoverage`: der Anteil der Entscheidungen mit Optionen. In P3b sind das Karte, Fang, Item und Starter, der Rest folgt mit R-116 in P4.
- **A/B-Vergleiche:** `profile.flags` und `bot_version` je Run zeigen, mit welcher Konfiguration gespielt wurde.

## Offene Hebel

1. Abnutzung früher erkennen: Pokécenter und Sacred Ash gezielter, Trainer meiden, wenn die Mannschaft angeschlagen ist.
2. Fänge auf Kurs halten: späte Fänge kommen auf Map-Level und ersetzen abgehängte Mitglieder.
3. Mehr Stichproben auf der Endmap (die Kettenwahrscheinlichkeit ist dort klein und verrauscht).
4. Challenges/Battle Tower: Traits, Augments und Relics (`buildTraitsConfig` speist die Kampf-Engine, die Simulation lässt
   sich dort weiterverwenden).
5. **Mega-Ziel, Steine der Stufe 1** (Befund 2026-11-30): Im Spielstand vom 25.11. fehlen acht Steine, für die ein einziger MVP-Sieg reicht und deren Linie im PC ist: Ampharos, Stolloss, Lohgock, Rexblisar, Banette, Voltenso, Flunkifer, Meditalis. Ihre Carrys liegen bei 11 bis 33 % von Regigigas und fallen unter `MEGA_MIN_CARRY`. Nach der Formel (Stärke² ÷ fehlende Siege) wären Ampharos (0,11) und Stolloss (0,09) schneller als Despotarit (0,05). Der Nutzer will aber vor allem die Steine, für die man viele Siege braucht. Deshalb bleibt es vorerst so. Offen ist die Siegquote eines so schwachen Carrys auf Stufe 1. Eine Messung mit festem Ziel (etwa „ampharosite“) würde das klären. Bis dahin kann der Nutzer einen solchen Stein unter „Mega-Ziel“ selbst wählen.
6. **Larvitar als Carry:** 1 von 8 Runs gewonnen und dabei nicht MVP (`chal28`, `chal29`). Ob das Zufall ist oder die Frühphase, zeigt erst eine größere Stichprobe. Nachtrag `chal31`: 2 MVP-Siege in 33 Runs, Karpador 3 in 29, Latios 1 in 10. Nach dem ersten Stein tragen die übrigen Linien im Spielstand vom 25.11. alle schwach (etwa 1 MVP-Gutschrift pro Instanz-Stunde). Die Siegquote dieser Linien zu heben ist der nächste große Hebel, etwa durch Schutz des Carrys in der Frühphase (Larvitar lag mehrmals bei Lv 6 bis 7, das übrige Team bei Lv 12).

## Meta aus Guides und Videos (Recherche 2026-11-28)
Quellen: pokelike-guide.fr (`/en/challenge/`, `/en/challenge/strategy/`, `/en/traits/`, `/en/challenge/passive-items/`, `/en/tutos-youtube/`), sie fasst YouTube-Videos von „Les Tutos de Lead“, „DeMoxGaMing“ und „JaggerGrimm“ zusammen. Dazu pokelike.wiki (`/guides/elite-four/`, `/traits/`). Fandom-Wiki, pokelike.site und pokelikeguide.cc waren aus der Umgebung nicht lesbar.
- **Bewährte Wege durch die Challenge** (laut Guide, nicht selbst geprüft):
  - **Ein Carry trägt den Run** („Slaking carry“): offensiver Tank. Zuerst Relikte für Max-KP und Volltreffer, Initiative ist zweitrangig. Wasser-Typbonus schwächt Angreifer. Legendäre als Verstärkung. Die letzte Hürde ist der letzte Top-4-Trainer mit Pokémon um Lv 150.
  - **Eis-Monotype mit Snibunna:** früh per Mondstein entwickeln. Schlüssel-Relikte: Stealth Goggles (Unlicht-Volltreffer nach Level), Eject Pack (Schaden des aktiven Pokémon wird aufs Team verteilt, der Carry bleibt drin), Focus Sash, Black Sludge.
  - **Käfer-Team als Level-Motor:** Silver Powder, Insect Plate, Shed Shell, Tanga Berry. „A Bug team out-levels the whole map by mid-run.“
- **Typboni:** 1 Punkt je Typ und Pokémon, Shiny +1. Je 2 Punkte gibt es 1 Stufe, bis Stufe 12. Doppeltypen zählen für beide Linien.
  - Psycho: Stufe × 10 % des Schadens auf alle Gegner.
  - Stahl: bis −90 % Schaden.
  - Normal: +25 % KP je Stufe.
  - Käfer: Level-Gewinne.
  - Unlicht: +25 % Volltreffer je Stufe.
- **„Levels are the strongest resource in the game.“** Das passt zu unseren Messungen: Die Liga entscheidet sich am Level.
- Folgerungen für den Bot:
  - Statt jede Entscheidung einzeln zu simulieren, eine **feste Bauweise** verfolgen: Carry mit Level-Vorrang plus Relikt-Prioritäten (KP, Volltreffer, Schaden, Focus Sash) und einem Typ, der gestapelt wird.
  - Im PC des Spielstands liegt Slakoth (#287), die „Slaking carry“-Strategie lässt sich also direkt gegen Mega-Mewtu Y testen.

### Änderung 8: Carry-Bauweise (2026-11-28, D-049)
- Ein Pokémon trägt den Run. Level-Items und der Attacken-Lehrer gehen an den Carry, Relikte nach den Prioritäten des Carrys (KP, Volltreffer, Schaden, Überleben). Fänge mit dem Typ des Carrys werden bevorzugt.
- Messung parallel, je 60 min, Stufe 3, 150 ms, mit der Korrektur zur Führung auf der Karte (D-049 Nachtrag):

  | | A: Mega-Mewtu Y (`chal10a`) | B: Slakoth → Slaking (`chal10b`) |
  |---|---|---|
  | Abgeschlossene neue Runs | 8 | 8 |
  | **Siege** | **1** | **3** |
  | Niederlagen in der Liga | 3 | 4 |
  | Frühere Niederlagen | 4 (Etappe 2, 6, 7, 8) | 1 (Etappe 1, Slakoth allein) |
  | Ø Level in der Liga (Ø / bester) | 74 / 93 | 98 / 101 |
  - **B ist klar besser.** 3 von 8 Siegen sind die beste Quote bisher (vorher etwa 9 %). Das Team levelt gleichmäßig und kommt mit Ø Lv 98 in die Liga.
  - Bei A zieht Mega-Mewtu davon (Lv 93), der Rest bleibt zurück (Ø 74). Vier Runs endeten schon vor der Liga.
  - Das deckt sich mit dem Guide („Slaking carries a whole run alone“). Die Stichprobe ist noch klein (8 gegen 8), die Richtung ist aber deutlich.

### Änderung 9: Starter nach Carry-Potenzial der Endform (2026-11-28, D-050)
- „Automatisch“ wählt den besten Carry, bewertet nach der Endform als offensiver Tank (KP × Angriff × √Verteidigung). Bei Tages- und Wochen-Challenges ist das der beste der vom Spiel erlaubten Pokémon.
- Messung parallel, je 60 min, 150 ms:

  | | A: Arena-Challenge Stufe 3 (`chal11a`) | B: Tages-Challenge „nur Geist“ (`chal11b`) |
  |---|---|---|
  | Automatisch gewählt | Slakoth → Slaking (shiny, 50 Buff) | Giratina (shiny, 50 Buff), bester Geist-Carry |
  | Abgeschlossene neue Runs | 8 | 8 |
  | **Siege** | **4** | **5** |
  | Niederlagen in der Liga | 2 | 3 |
  | Frühere Niederlagen | 2 (Etappe 1 und 2, Slakoth noch schwach) | 0 |
  | Ø Level in der Liga | 99 | 102 |
  | Pausen, Fehler, unbekannte Bildschirme | keine | keine |
  - **Bisher beste Quote: 9 Siege in 16 Runs (56 %)**, zum Vergleich etwa 9 % vor der Carry-Bauweise.
  - Die Tages-Challenge lief beim ersten Versuch fehlerfrei durch. Das Spiel filtert den PC auf den Tages-Typ, und der Bot nahm daraus den besten Carry.
  - Schwachstelle in A: Slakoth ist am Anfang zerbrechlich. Zwei Runs endeten früh (Erika mit Slakoth Lv 10 und zwei frischen Fängen).

### Änderung 10: Items für den Carry, Typ-Relikte nach Teamgröße (2026-11-28, D-051)
- Prüfung der Picks in `chal11`: Relikte meist passend (Normal für Slaking, Geist fürs Geist-Team). Bei den Items gab es Fehler: Wahlband an Lapras, Seidenschal an Chaneira, Glücks-Ei am Carry in der Liga.
- Jetzt bekommt der Carry ein klar besseres Item auch über eine freie Hand hinweg. Typ-Relikte zählen umso mehr, je mehr Mitglieder den Typ teilen.
- Messung parallel, je 60 min:

  | | A: Arena (`chal12a`, Slaking) | B: Tages-Challenge Geist (`chal12b`, Giratina) |
  |---|---|---|
  | Siege | 3 / 8 (vorher 4 / 8) | 4 / 8 (vorher 5 / 8) |
  | Niederlagen in der Liga | 2 | 3 |
  | Frühe Niederlagen | **3** (Etappe 1–2, Slakoth Lv 11–16) | 1 (Etappe 7) |
  - Die Items sitzen jetzt richtig: Giratina trägt die Wahlbrille (spezieller Angreifer), Slaking den Experten-Gürtel, kein Glücks-Ei mehr in der Liga. Die Typ-Relikte passen zum Team.
  - Das Ergebnis liegt im Rahmen der Schwankung (7 / 16 gegen 9 / 16). Ein Effekt ist nicht belegt.
  - **Muster über alle Slakoth-Messungen** (`chal10b`, `chal11a`, `chal12a`, zusammen 24 Runs): 10 Siege, aber 6 Runs endeten schon auf Etappe 1–2. Slakoth (BST 280) ist am Anfang zu schwach: einmal stand es allein vor der ersten Arena (Simulation 0 %), zweimal fiel das junge Team in einem normalen Kampf. Wer die Anfangsphase übersteht, gewinnt oft (10 von 18).
  - Giratina (keine Entwicklung, von Anfang an stark) hatte in der Tages-Challenge 1 frühe Niederlage in 16 Runs.

### Starter-Vergleich Arena-Challenge, Stufe 3 (2026-11-28, `chal13a/b`, je 60 min, parallel)
| Starter (Carry) | Abgeschlossene neue Runs | Siege | Frühe Niederlagen (Etappe 1–2) | Ø Level beim Liga-Start |
|---|---|---|---|---|
| Slakoth → Slaking (`chal10b`, `chal11a`, `chal12a`) | 24 | 10 (42 %) | 6 | ~98 |
| Giratina (`chal13a`) | 8 | 2 | 0 | 86 |
| Regigigas (`chal13b`) | 8 | **4 (50 %)** | **0** | 85 |
- Starter ohne Entwicklung sterben nicht früh. Die frühen Niederlagen mit Slakoth lagen also an der schwachen Anfangsform.
- Regigigas gewinnt mindestens so oft wie Slakoth, ohne das Risiko am Anfang. Giratina verliert in der Liga öfter.
- Die Stichproben sind klein (8 Runs). Klar belegt ist nur der Unterschied bei den frühen Niederlagen.

### Änderung 11: Frühphase in der Starterwahl (2026-11-28, D-052)
- Die automatische Wahl bewertet auch, wie stark ein Starter am Anfang ist. Den pauschalen Mega-Aufschlag gibt es nicht mehr. Für den PC des Spielstands wird jetzt Regigigas gewählt.
- Messung: `artifacts/chal14a` und `artifacts/chal14b`, beide Arena Stufe 3 mit automatischer Wahl, parallel je 60 min.

### Messung nach Änderung 11 (2026-11-28, `chal14a/b`, je 60 min, parallel, Spielversion **3.9**)
- Gewählt wurde in allen 20 Runs Regigigas („PC starter #486 (carry 231, …)“).
- **10 Siege in 18 abgeschlossenen Runs (56 %)**, 0 frühe Niederlagen. Alle 8 Niederlagen fielen in der Liga.
- Zusammen mit `chal13b`: Regigigas 14 von 26 (54 %), Slakoth 10 von 24 (42 %) bei 6 frühen Niederlagen.
- Spielversion 3.9 (bisher 3.8): 2405 Entscheidungen, 0 Klicks ohne Wirkung, 0 Pausen, 0 Watchdog-Neulesungen. Der Bot läuft auf 3.9 unverändert.
- **Wo die Liga verloren geht:** In 7 von 8 Niederlagen gewann das Team die Top 4 und verlor gegen den **Champion** (5. Kampf ohne Heilung). Die Simulation zeigte schon vor der Liga 0 % für die ganze Kette, aber 46–80 % „of the chain“. Sie wusste also, dass es eng wird, konnte aber nicht unterscheiden, was näher an einen Champion-Sieg führt: Ein verlorener Kampf zählte 0, egal ob der Champion fast oder gar nicht angeschlagen war.
- Ein Run verlor bei simulierten 90–95 % (Zufall in der Restwahrscheinlichkeit).
- Level beim Liga-Start (Regigigas-, Giratina- und Slakoth-Runs `chal11`–`chal14`): Siege Ø 95, Niederlagen Ø 92. Das Level allein erklärt die Niederlagen nicht. Die Liga selbst zählt stark: Kalos (Diantha) 3 Siege bei 6 Niederlagen, Unova 6 zu 4.
- Nebenbefund: Etwa 18 % der Relikt-Entscheidungen liefen über die Typ-Heuristik ohne Simulation, weil keines der Relikte im Kampf wirkt und keines dem Carry hilft (z. B. `bug_relevel` für Pinsir). Pinsir wuchs dann schneller als der Carry (Lv 129 gegen 107). Ob das schadet, ist offen.

### Änderung 12: Teilschaden im verlorenen Kampf zählt (2026-11-28, D-053)
- Die Simulation zählt im verlorenen Kampf den Anteil der KP, die dem Gegnerteam abgenommen wurden (`dealtShare` aus dem `eTeam` von `runBattle`). „4 Kämpfe gewonnen, Champion auf 10 % gebracht“ ist jetzt 4,9 statt 4,0. Ein voller Sieg bleibt genau die Zahl der Kämpfe, die Siegquote ändert sich also nicht.
- Das wirkt überall, wo die Simulation einen Fortschritt liefert: Reihenfolge vor jedem Liga-Kampf, Route auf der Liga-Karte, Relikte und Fänge gegen die Liga (`leagueProgress`), zweite Karte im Voraus.
- Die Begründung auf der Liga-Karte zeigt jetzt „~N % of the way“ statt „team Ø Lv 0“.
- Messung: `artifacts/chal15a` und `artifacts/chal15b`, Arena Stufe 3, Starter automatisch, parallel je 60 min.

### Messung nach Änderung 12 (2026-11-28, `chal15a/b`)
- **7 Siege in 20 neuen Runs (35 %)**, davor `chal14` 10 von 18 (56 %). Gezählt ohne den fortgesetzten Story-Run aus dem Spielstand. Der Run-Export hält nur die letzten 10 Runs, die Summen stammen daher aus der Statistik des Overlays.
- Die Niederlagen fallen weiter beim Champion (10 von 11 im 5. Liga-Kampf). Eine frühe Niederlage: Regigigas kam aus einem wilden Kampf mit unter ⅓ KP zu Whitney (Simulation 20 %).
- Bei etwa 20 Runs je Seite kann der Unterschied Zufall sein (grob p ≈ 0,2). Eine Verbesserung ist aber nicht zu sehen. Deshalb folgt ein **paralleler A/B-Test** mit Schalter `partialDamage`: `chal16a` aus, `chal16b` an, gleiche Zeit, gleiche Spielversion.

### A/B-Test Teilschaden (2026-11-28, `chal16a` aus, `chal16b` an, parallel je 60 min)
| Variante | Neue Runs | Siege |
|---|---|---|
| aus (`chal16a`) | 9 | 5 |
| an (`chal16b`) | 10 | 6 (2 frühe Niederlagen) |
| an, zusammen mit `chal15` | 30 | 13 (43 %) |
| aus, zusammen mit `chal14` | 27 | 15 (56 %) |
- Kein messbarer Nutzen. Der Standard ist wieder **aus** (D-053), der Schalter `partialDamage` bleibt.

### Warum der Champion gewinnt (Regigigas-Runs `chal13b`–`chal15`)
| Liga | Champion | Siege |
|---|---|---|
| Sinnoh | Cynthia (gemischt) | 5 von 6 |
| Johto | Lance (Drache) | 5 von 8 |
| Kanto | Blau (gemischt) | 3 von 5 |
| Unova | Lauro (gemischt) | 5 von 9 |
| Hoenn | Troy, nur Stahl (Metagross ×3, Stolloss, Heatran, Jirachi) | 3 von 10 |
| Kalos | Diantha (Fee, Gestein, Drache) | 1 von 7 |
- Jedes Pokémon greift **nur mit eigenen Typen** an (`getBestMove`). Typ-Items wirken nur bei passendem Typ, das Metronom nutzt den zweiten eigenen Typ, und TMs heben nur die Attackenstufe. Regigigas (nur Normal) trifft Stahl und Gestein mit ×0,5 und Geist gar nicht.
- Gegen Troy und Diantha muss also der Rest des Teams treffen. Damit zählen die Fänge mit vollem Team, siehe Änderung 13.
- Die Liga wird erst nach der Starterwahl ausgelost (`initWorldTournamentTypes` nutzt den Typ des Starters). Der Starter kann sich also nicht nach der Liga richten.
- Der Level-Rückstand zum Champion beträgt etwa 35 (Team ≈ 95, Champion ≈ 130). Level-Relikte schließen ihn nicht: Sternenstaub gibt 15 % Chance auf +1 je Kampf.

### Änderung 13: Der Tausch folgt dem Plan der Fang-Simulation (2026-11-28, D-055)
- Mit vollem Team hat der Tausch-Bildschirm die Wahl der Fang-Simulation 14-mal verworfen („schwächer als jedes Mitglied“). Darunter waren Mantine (0,40 → 1,25) und Meganium (0,33 → 0,46) auf der Liga-Karte verlorener Runs.
- Jetzt gibt der Tausch genau das Mitglied frei, das die Simulation ersetzt hat.
- Messung `chal17a/b` (parallel je 60 min): **12 von 18 neuen Runs (67 %)**, alle Niederlagen in der Liga. Der Plan griff 5-mal. Dreimal gab er dabei aber den Carry Regigigas frei, siehe Änderung 14.

### Änderung 14: Ein Fang ersetzt nie den Carry (2026-11-28, D-056)
- Bei gleichem Level traf „das erste Mitglied mit dem niedrigsten Level“ den Carry auf Platz 1, in der Simulation wie beim Tausch. Jetzt gilt überall dieselbe Regel `releaseIndex`: nie der Carry, sonst das niedrigste Level, dann die schwächere Art, dann das hinterste Mitglied.
- Messung `chal18a/b` (parallel je 60 min): **11 von 18 neuen Runs (61 %)**, alle 7 Niederlagen in der Liga. Den Carry gab der Bot kein einziges Mal mehr frei (vorher 3-mal). Der Plan griff 5-mal, 12-mal galt noch die alte Regel „schwächstes Mitglied“.
- Mit `chal17` zusammen sind das 23 von 36 (64 %). Der Unterschied zwischen beiden Messungen ist Zufall.
- Die Niederlagen kamen mit niedrigerem Level in die Liga: Team im Schnitt Lv 92,6 gegen 99,9 bei den Siegen. Die Simulation beim Betreten der Liga sagte bei den Niederlagen im Schnitt 6 % voraus, bei den Siegen 17 %. Troy (Hoenn, nur Stahl) gewann 2 von 2.
- Die 12 Tausche nach alter Regel kamen alle von **Legendär- und Shiny-Knoten**, nicht vom Fang-Bildschirm. Dort gibt es noch keinen Plan, siehe Änderung 15.

### Änderung 15: Der Tausch-Bildschirm simuliert jede Wahl selbst (2026-11-29, D-057)
- Bei vollem Team simuliert die Brücke „Team behalten“ und das Ersetzen jedes Mitglieds außer dem Carry. Bewertet wird wie beim Fang (aktueller Boss, nächster Boss, Liga), alle Optionen mit denselben Seeds.
- Die Engine wechselt von der bisherigen Wahl (Fang-Plan oder alte Regel) nur bei mindestens 0,03 Vorsprung.
- Den Neuling nach Legendär- und Shiny-Knoten baut die Simulation wie das Spiel nach, weil er nur in einer Closure steckt.
- Messung `chal19a/b` (parallel je 60 min): **10 von 19 neuen Runs (53 %)**, alle 9 Niederlagen in der Liga, davon 3 gegen Troy (Hoenn). Die simulierte Chance beim Betreten der Liga lag im Mittel bei 55 % (vorher 64 %).
- Die Tausch-Simulation lief bei allen 44 Tauschen mit vollem Team, in etwa 0,1 s und ohne Fehler. Sie wich aber nur 3-mal von der alten Wahl ab, etwa „release Dragonite for Aegislash (0,35 → 0,71)“. Sonst lagen alle Optionen gleichauf, meist bei 1,80: Arena 100 %, nächster Boss 100 %, 80 % der Liga, Champion 0 %.
- Den Rückgang kann sie daher kaum verursacht haben. 10 von 19 gegen 23 von 36 liegt im Rahmen des Zufalls. Dass alle Optionen gleichauf lagen, zeigt die Lücke, die Änderung 16 schließt: Der Champion ging in den Wert nicht ein.

### Änderung 16: Die Liga zählt mit der Chance auf den vollen Sieg (2026-11-29, D-058)
- Beim Betreten der Liga sagt die Simulation das Ergebnis gut voraus (`chal17/18`: 100 % → gewonnen, 0 % → verloren). Fang, Tausch und Relikte sahen die Liga aber nur als Anteil gewonnener Kämpfe. Der Champion bewegte ihren Wert um höchstens 0,05.
- Jetzt gilt für die Liga: 0,25 · Anteil + 0,5 · voller Sieg. Die Liga wird so oft simuliert wie die Arenen, beim Fang mit denselben Seeds für alle Optionen.
- Neben der Siegquote misst der Bot auch die **simulierte Chance beim Betreten der Liga**. Sie ist weniger zufällig als die Siege. In `chal17/18` lag sie im Mittel bei **64 %**, bei späteren Siegen bei 87 %, bei Niederlagen bei 24 %. Tatsächlich gewann der Bot 23 von 36 (64 %), die Simulation ist an dieser Stelle also gut kalibriert. Auswertung: `node scripts/league-entry.mjs artifacts/chal17a …` (erste Boss-Vorbereitung vor der Liga, Wert nach einer Umstellung).
- Messung `chal20a/b` (parallel je 60 min): **8 von 17 neuen Runs (47 %)**, alle 9 Niederlagen in der Liga, davon 4 gegen Troy (Hoenn, 0 von 4). Die simulierte Chance beim Betreten der Liga lag im Mittel bei 48 % (Siege 98 %, Niederlagen 3 %).
- Die Änderung selbst wirkte selten: Der volle Sieg unterschied sich nur in 14 von 114 simulierten Fang-, Tausch- und Relikt-Entscheidungen zwischen den Optionen, und nur 4-mal kam dadurch eine andere Wahl heraus. Vor der Liga-Karte ist er für jede Option 0. Den Rückgang erklärt sie also nicht. `chal17` bis `chal20` zusammen: 41 von 71 (58 %).

### Was die Liga entscheidet (2026-11-29, 89 Runs aus `chal14`, `chal17` bis `chal20`)
Alle Niederlagen dieser Runs fielen in der Liga. Ausgewertet ist die erste Boss-Vorbereitung vor der Liga (Skripte: `scripts/league-entry.mjs`, dazu Auswertungen nach Liga, Level und Route).

| Liga | Siege | simulierte Chance beim Betreten |
|---|---|---|
| Sinnoh | 13 von 15 | 87 % |
| Unova | 9 von 13 | 72 % |
| Kanto | 9 von 15 | 62 % |
| Johto | 6 von 11 | 75 % |
| Kalos | 7 von 16 | 49 % |
| Hoenn | **6 von 19** | 21 % |

| Ø Team-Level beim Betreten | Siege | ohne Hoenn |
|---|---|---|
| unter 90 | 7 von 24 (29 %) | 6 von 20 |
| 90 bis 94 | 13 von 22 (59 %) | 11 von 17 |
| 95 bis 99 | 17 von 25 (68 %) | 15 von 18 |
| ab 100 | 13 von 18 (72 %) | 12 von 15 |

| Kämpfe auf dem Weg (Trainer und wilde Pokémon) | Siege | Ø Level beim Betreten |
|---|---|---|
| bis 40 | 5 von 13 (38 %) | 86 |
| 41 bis 45 | 23 von 44 (52 %) | 93 |
| ab 46 | 22 von 32 (69 %) | 100 |

- **Troy (Hoenn)** setzt dreimal Metagross, Stolloss, Heatran und Jirachi ein, alle mit Typ Stahl, auf Lv 135 bis 140 (`WT_GAUNTLETS`, Spielcode v3.9). Regigigas trifft Stahl nur mit ×0,5. Die 4 verlorenen Hoenn-Ligen in `chal20` hatten Simulationswerte von 0 bis 15 %, auch mit Kampf- und Boden-Pokémon im Team.
- **Das Level** trennt Siege und Niederlagen am deutlichsten: Siege kamen mit Ø Lv 96,6 in die Liga, Niederlagen mit 92,1. Das Level hängt vor allem an der Zahl der Kämpfe unterwegs (je Sieg +2 Level für alle, die stehen oder gekämpft haben).
- Die Routenwahl gewichtet ein Level bisher mit 2,5 Punkten (`FUTURE_LEVEL`, jetzt `FLAGS.futureLevel`). Ein Kampf zählt damit 5, ein Item-Knoten 4, ein Move-Tutor 5 und ein Legendär-Knoten 6. Nach den Tabellen ist ein Level am Ende etwa 3 Prozentpunkte Liga-Sieg wert. Dagegen kostet 1 Prozentpunkt Risiko beim Arenaleiter weniger als 1 Prozentpunkt Run-Sieg, weil ohnehin nur rund 56 % der Runs die Liga gewinnen. Siehe Änderung 17.

### Änderung 17: A/B-Test, wie viel ein Level in der Routenwahl zählt (2026-11-29, D-059)
- Das Gewicht ist jetzt der Schalter `futureLevel` (Standard 2,5). Gebaut wird die Variante mit `PKBOT_FLAGS='{"futureLevel":5}'`.
- Mit 5 zählt ein gewonnener Kampf 10 statt 5 Punkte, mehr als ein Item- und ein Tutor-Knoten zusammen. Weil der Level-Term mit der Siegchance der Route multipliziert wird, wächst die Vorsicht mit: Für 2 Level nimmt der Bot höchstens etwa 3 Prozentpunkte mehr Risiko beim Arenaleiter in Kauf.
- Messung: `chal21a/b` mit 2,5 und `chal21c/d` mit 5, alle vier parallel je 60 min. Verglichen werden die Siege, das Ø Level beim Betreten der Liga, die Kämpfe pro Run und die Niederlagen vor der Liga.
- Ergebnis (`chal21`, alle vier parallel):

| | Level-Gewicht 2,5 (`a`, `b`) | Level-Gewicht 5 (`d`) |
|---|---|---|
| Siege | **12 von 17 (71 %)** | 4 von 8 |
| Niederlagen vor der Liga | 0 | 1 |
| Ø Level beim Betreten der Liga | 96,1 | **99,9** |
| Kämpfe pro Run | 43,4 | 48,4 |
| Item-Knoten pro Run | 4,8 | 3,3 |
| Move-Tutor pro Run | 3,4 | **0,9** |
| Runs ohne Tutor für den Carry | 1 von 17 | **5 von 8** |
| simulierte Chance beim Betreten der Liga | 69 % | 46 % |

- Das höhere Gewicht brachte wie geplant 4 Level mehr. Dafür ließ es die Move-Tutoren aus, und Regigigas kämpfte in 5 von 8 Runs mit Bodyslam (Stärke 85) statt Gigastoß (150). Die Normal-Attacken haben die Stärken 40, 85 und 150, eine Stufe bringt dem Carry also +76 % bis +112 % Schaden. Ein Tutor zählte in der Route aber nur 5 Punkte und wurde gar nicht simuliert.
- `chal21c` brach nach dem ersten Run ab: Ein Liga-Kampf gegen Gegner mit je etwa 15.000 KP lief über 120 s, die KP sanken aber laufend. Der Live-Test wertet seitdem sinkende KP auf dem Kampf-Bildschirm als laufenden Kampf, die Gesamtgrenze von 4 Minuten ohne Fortschritt bleibt (`tests/e2e/live-progress.ts`).
- **Folge:** Ein Move-Tutor, der den Carry eine Stufe hebt, zählt jetzt 40 Punkte (`CARRY_TUTOR`, so viel wie 16 Level beim Gewicht 2,5). Weitere Tutoren zählen wie bisher 5. Danach wird das Level-Gewicht erneut verglichen: `chal22a/b` mit 2,5 und `chal22c/d` mit 5, beide mit dem Tutor-Wert.
- Ergebnis `chal22` (alle vier parallel je 60 min, beide mit dem Tutor-Wert):

| | Level-Gewicht 2,5 (`a`, `b`) | Level-Gewicht 5 (`c`, `d`) |
|---|---|---|
| Siege | 11 von 18 (61 %) | 11 von 18 (61 %) |
| Niederlagen vor der Liga | 0 | 0 |
| Ø Level beim Betreten der Liga | 93,3 | **98,8** |
| Kämpfe pro Run | 42,6 | 47,0 |
| Item-Knoten pro Run | 4,4 | 3,1 |
| Move-Tutor pro Run | 4,4 | 2,9 |
| davon für den Carry | 2,0 | 1,9 |
| Runs ohne Tutor für den Carry | 0 | 0 |
| simulierte Chance beim Betreten der Liga | 63 % | 65 % |

- Der Tutor-Wert wirkt: Mit beiden Gewichten bekam der Carry in jedem Run seine Tutoren (mit 5 vorher in 5 von 8 Runs keinen). Gewicht 5 bringt weiter 5,5 Level mehr, kostet aber 1,3 Item-Knoten pro Run und gewinnt nicht öfter. Auch die simulierte Chance beim Betreten der Liga ist praktisch gleich.
- Folgerung: Das Level beim Betreten der Liga ist vor allem ein **Zeichen** für ein starkes Team (es gewinnt mehr Kämpfe, also mehr Level), nicht der Hebel. Mit allen 149 Runs (`chal14`, `chal17` bis `chal22`) wird der Zusammenhang flacher: Lv 90–94 gewinnt 21 von 38, Lv 95–99 24 von 37, Lv 100–104 19 von 27.
- Alle 14 Niederlagen fielen beim Champion (Liga-Gegner 5), 5 davon gegen Troy (Hoenn). Hoenn steht über alle 149 Runs bei **9 von 30**, Kalos bei 11 von 23, Kanto bei 11 von 22, Sinnoh bei 26 von 29.
- **Entscheidung:** Das Level-Gewicht bleibt 2,5 (weniger Änderung bei gleicher Quote). Der Tutor-Wert für den Carry bleibt. Mit 2,5 zusammen `chal17` bis `chal22`: 64 von 106 (60 %).

### Änderung 18: Der Starter passt zum Champion (2026-11-29, D-060)
- Hoenn gewinnt über 149 Runs nur 9 von 30. **Steven** (deutsch Troy) hat sechs Stahl-Pokémon und feste Typ-Boni: Stahl 4 (60 % weniger Schaden), Psycho 3 (30 % Flächenschaden), Gestein 2 (Verteidigung steigt nach jedem Angriff), Feuer 1, Boden 1. Regigigas trifft Stahl nur mit ×0,5.
- Das Spiel lost die Liga schon **vor** der Starterwahl aus. Eine Probe-Simulation mit der Kampf-Engine des Spiels (gleiche Mitstreiter Cresselia, Rayquaza, Boreos, Bisofank, Relaxo, gleiche Relikte, Carry Lv 110, Champions Lv 135–140, je 16 Kämpfe) zeigt, wie sehr der Carry zählt:

| Carry (Attacke auf Stufe 2) | Kanto | Johto | Hoenn | Sinnoh | Unova | Kalos |
|---|---|---|---|---|---|---|
| Regigigas (Quetschgriff, Normal) | 0 % | 6 % | **0 %** | 13 % | 0 % | 0 % |
| Reshiram (Blauflammen, Feuer) | 0 % | 0 % | **100 %** | 0 % | 0 % | 0 % |
| Lavados (Hitzewelle, Feuer) | 0 % | 0 % | 88 % | 0 % | 0 % | 0 % |
| Giratina (Schattenstoß, Geist) | 6 % | 0 % | 50 % | 0 % | 0 % | 0 % |
| Dialga (Zeitenlärm, Drache) | 63 % | 6 % | 38 % | 0 % | 0 % | 0 % |

- Die absoluten Werte sind zu niedrig, weil der Probe die Boni eines echten Runs fehlen (Relikt-Synergien, Vitamine, mehr Level für den Carry). Live gewinnt Regigigas Sinnoh 26 von 29. Die Richtung für Hoenn ist aber eindeutig.
- Neu: Hat der Champion nur einen Typ und trifft die Attacke des üblichen Carrys diesen Typ nicht voll, zählt bei der Starterwahl das Typ-Duell mit (Carry-Wert × √(eigener Multiplikator ÷ Multiplikator des Champions gegen den Carry)). Das betrifft nur Hoenn, dort wählt der Bot Reshiram. Gegen Lance (Drache) trifft Regigigas neutral, die übrigen Champions haben gemischte Typen.
- Nebenfund: Die Bridge meldete jede Attacke auf Stufe 1 ohne Signatur-Attacke (falsche Parameter für `getBestMove`). Behoben, die Item-Wahl sieht jetzt die echte Attacke.
- Messung: `chal23a` bis `chal23d` (parallel je 60 min, alle mit dem neuen Stand). Weil sich nur Hoenn-Runs ändern, wird Hoenn mit den 9 von 30 bisher verglichen und die Quote der anderen Ligen mit `chal17` bis `chal22`.
- Ergebnis `chal23` (parallel je 60 min, ohne den fortgesetzten Story-Run):

| | vorher (`chal14`, `chal17` bis `chal22`) | `chal23` |
|---|---|---|
| alle Runs | 60 % (`chal17` bis `chal22`) | **25 von 37 (68 %)** |
| Hoenn | 9 von 30 (30 %), Carry Regigigas | **6 von 11 (55 %)**, Carry Reshiram |
| simulierte Chance beim Betreten der Hoenn-Liga | 21 % | **65 %** |
| andere Ligen | 79 von 119 (66 %) | 19 von 26 (73 %) |
| Niederlagen vor der Liga | 0 | 1 (Reshiram, wilder Kampf auf Etappe 2) |

- Jeder Hoenn-Run wählte Reshiram, jeder andere Regigigas. Die Begründung im Log: „vs Champion Steven (Steel): Fire ×2 instead of #486's Normal ×0.5“.
- Von 10 Hoenn-Ligen mit Reshiram betrat der Bot 6 mit 90 bis 100 % simulierter Chance, davon gewann er 5. Die 4 Niederlagen beim Champion kamen mit 0 bis 18 % (3) und einmal mit 100 % (Würfelpech).
- Der Unterschied bei Hoenn (55 % gegen 30 %) ist bei 11 Runs noch nicht sicher (grob p ≈ 0,15), die simulierte Chance beim Betreten der Liga (65 % gegen 21 %) aber deutlich. Die anderen Ligen gewinnen nicht schlechter, eher besser, vermutlich auch durch den Attacken-Fix.
- Kleiner Fund: Vor dem Wahlglas bekam Reshiram einmal das Wahlband („+1.0 over nothing“). Das Wahlband nützt einem Spezial-Angreifer nichts. Später ersetzte der Bot es durch Großlinse und Wahlglas.

### Änderung 19: Bei Fang-Gleichstand zählt die Reichweite in der Liga (2026-11-29, D-061)
- Nach Hoenn sind Kanto (20 von 36) und Kalos (16 von 34) die schwächsten Ligen (`chal14` bis `chal23`).
- Jedes Teammitglied schaltet den Typ-Bonus seines Typs für das ganze Team frei. Auf Stufe 1, also mit einem Mitglied:

| Typ | Bonus für das ganze Team |
|---|---|
| Unlicht | +25 % Volltrefferchance (Volltreffer ×2) |
| Feuer | +1 Angriff und Spezial-Angriff zu Kampfbeginn |
| Fee | Gegner −1 Angriff und Spezial-Angriff zu Kampfbeginn |
| Stahl | 15 % weniger Schaden |
| Normal | +25 % KP |

- Siege nach Teammitglied (ohne Carry) beim Betreten der Liga, `chal14` bis `chal23`:

| Liga | mit Unlicht | ohne Unlicht | mit Feuer | ohne Feuer |
|---|---|---|---|---|
| Kalos | **10 von 10** | 6 von 24 | 5 von 12 | 11 von 22 |
| Kanto | 3 von 8 | 17 von 28 | 11 von 16 | 9 von 20 |

- Diantha (Kalos) hat Fee und Gestein doppelt (unser Angriff sinkt zu Kampfbeginn, ihre Verteidigung steigt nach jedem Angriff), Volltreffer gleichen das aus. In Kanto zeigt sich Unlicht nicht, die Zahlen sind dort klein und gemischt.
- Früh im Run zeigen alle Fang-Optionen „Boss 100 %, Liga 0 %“, dann entschieden der Carry-Typ und die Basiswerte. Neu: Die Liga-Simulation misst auch die **Reichweite** (gewonnene Liga-Kämpfe plus der KP-Anteil im verlorenen Kampf). Bei Gleichstand wählt der Bot die Option, die mindestens 0,1 Kämpfe weiter kommt. Die Simulation nutzt die echte Kampf-Engine, die Typ-Boni stecken also darin.
- Messung: A/B, `chal24a/b` mit, `chal24c/d` ohne, parallel je 60 min.
- Ergebnis `chal24`: mit Reichweite **13 von 18**, ohne 11 von 19. Simulierte Chance beim Betreten der Liga 73 % gegen 57 %.
- Den Unterschied erklärt die Änderung aber **nicht**: Die Reichweite entschied nur 2 von 63 Gleichständen anders als die alte Reihenfolge. In 13 von 79 Fang-Entscheidungen hatten alle Optionen dieselbe Reichweite, der Median-Unterschied in Gleichständen lag bei 0,03 Kämpfen. Früh verliert das hochgerechnete Team schon den ersten Kampf der Top 4, egal welcher Fang dazukommt.
- Entscheidung: `leagueReach` bleibt an (schadet nicht, wirkt selten). Für Kalos braucht es einen anderen Weg, falls der Unlicht-Befund hält.
- Ligen seit dem Starter passend zum Champion (`chal23` und `chal24`, 74 Runs, **49 Siege = 66 %**):

| Liga | Siege | simulierte Chance beim Betreten |
|---|---|---|
| Sinnoh | 11 von 12 | 95 % |
| Kalos | 9 von 12 | 75 % |
| Hoenn | 11 von 16 | 73 % |
| Kanto | 9 von 14 | 61 % |
| Johto | 4 von 8 | 52 % |
| Unova | 3 von 8 | 36 % |

- Kanto und Kalos stehen damit besser da als vorher (20 von 36 und 16 von 34), Johto und Unova schlechter (vorher 13 von 21 und 18 von 24). Bei 8 bis 16 Runs je Liga schwanken diese Zahlen stark. Belastbar ist vor allem die Gesamtquote.
- `chal25` (gleicher Stand, 36 Runs): **29 von 36 (81 %)**, simulierte Chance beim Betreten der Liga 73 %. Hoenn 6 von 7, Johto 6 von 7, Unova 6 von 7, Sinnoh 3 von 3, Kanto 2 von 2, Kalos 6 von 10. Seit D-060 zusammen **78 von 110 (71 %)**.

### Änderung 20: Mega-Ziel (2026-11-29, D-063, R-262)
- Vorgabe des Nutzers: vor allem Mega-Steine bekommen. Ein Stein gehört dem Spieler, wenn seine Linie oft genug **MVP** (meister Schaden) eines **gewonnenen** Challenge-Runs war: 1, 5, 10 oder 50 Siege je nach Stein. Dazu braucht es das Mega-Armband (Turm-Etappe 6), für die ORAS-Steine Etappe 7.
- In der Carry-Bauweise ist der Carry der MVP. Regigigas und Reshiram haben keinen Stein, ihre Siege brachten also nichts für dieses Ziel.
- Neu (`megaGoal`, Standard „Automatisch“): Der Carry kommt aus einer PC-Linie, deren Stein noch fehlt. Gewählt wird nach (Carry-Wert ÷ bester Carry)² ÷ fehlende MVP-Siege, mindestens 40 % des besten Carrys. Gegen Steven zählt das Typ-Duell mit, dort bleibt es meist bei Reshiram. Im Spielstand vom 25.11. wäre das Knakrack (6 von 10 MVP-Siegen, Carry-Wert 140 gegen 231 bei Regigigas).
- Die Siegquote sinkt dadurch voraussichtlich. Gemessen wird beides: Siege und MVP-Gutschriften pro Linie (MVP-Zähler des Spiels im Wegwerf-Profil vor und nach der Messung, `mvp.json`).
- Ergebnis `chal26` (vier Wegwerf-Profile je 60 min, Spielstand vom 25.11.):
  - Der Bot wählte Kaumalat (Shiny, 50 Buff-Punkte) mit der Begründung „mega goal Knakrack 6/10, 4 wins as MVP to go“. Gegen Hoenn blieb es bei Reshiram, gegen Johto bei Regigigas: Gegen Lance (Drache) erreicht Knakrack mit dem Typ-Duell keine 40 % des besten Carrys.
  - **22 von 48 Runs gewonnen (46 %)**, vorher mit Regigigas 81 %. 14 von 30 Knakrack-Runs endeten vor der Liga, meist gegen Trainer und Fragezeichen-Knoten auf Lv 14 bis 33. Kaumalat ist früh schwach.
  - **MVP-Gutschriften: 11 für die Kaumalat-Linie**, 6 für Regigigas, 3 für Reshiram. Wenn Knakrack gewann, war es fast immer MVP (ein Sieg ging an ein anderes Mitglied). In einem Profil war der Stein nach etwa 50 min frei (4 Gutschriften). Danach wählte der Bot selbst das nächste Ziel: Larvitar für Despotarit (Stufe 5).
  - Pro Instanz und Stunde sind das knapp 3 MVP-Siege für die Ziel-Linie. Ein Stein der Stufe 10 braucht so von 0 aus etwa 3,5 Stunden, einer der Stufe 5 knapp 2.
- Nächster Hebel: die frühen Niederlagen mit schwachen Carrys wie Kaumalat. Jede vermiedene frühe Niederlage spart einen ganzen Neustart.

### Änderung 21: Fragezeichen-Knoten sind in Challenges meist Kämpfe (2026-11-29, D-064)
- Die 14 frühen Niederlagen mit Kaumalat in `chal26`: 4 auf „?“-Knoten, 6 bei Trainern oder wilden Pokémon mit angeschlagenem Team (mehrere Mitglieder besiegt, Pokécenter erst danach), 4 bei Arenaleitern (davon 2 trotz 95 bis 98 % Simulation).
- Im Spielcode (`resolveQuestionMark`) ist ein „?“ in Challenges zu etwa 75 % ein Kampf: Shiny 7 % (mit Relikt `shiny_rate` 14 %), vom Rest 22/52 wild, 20/52 Trainer, 10/52 Fang. Die Simulation des Bots rechnete mit der Story-Tabelle, in der fast die Hälfte harmlos ist. Damit hielt sie „?“-Knoten für viel sicherer, als sie sind.
- Behoben in Pfad-Simulation, Routenwahl und Karten-Heuristik (`src/core/data/question.ts`).
- Kalibrierung der Arenaleiter-Simulation zum Vergleich (`chal22` bis `chal26`): Bei 99 bis 100 % simulierter Chance gingen 0 Bosskämpfe verloren, bei 90 bis 98 % 2 von 12.
- Messung `chal27` (Mega-Ziel, sonst wie `chal26`): **22 von 43 (51 %)**, vorher 46 %. Frühe Niederlagen mit Kaumalat: **8 von 22 (36 %)**, vorher 14 von 30 (47 %). Davon 2 auf „?“-Knoten, vorher 4. MVP-Gutschriften für die Kaumalat-Linie: 9 in vier Instanz-Stunden, vorher 11. Die Richtung stimmt, bei dieser Stichprobe ist sie aber noch nicht sicher.

### Änderung 22: Für das Mega-Ziel zählt Stufe 1 (2026-11-30, D-067)
- Im Spielcode zählt ein MVP auf jeder Orden-Stufe gleich (`recordChallengeRunStats` bei jedem Abschluss). Höhere Stufen bringen nur kumulative Zusatzregeln: ab Stufe 2 Typ-Boni für Trainer, ab Stufe 3 wilde Pokémon 3 Level höher, ab Stufe 6 alle Gegner ×1,1 und so weiter.
- A/B `chal28`, je zwei Instanzen 60 min, Mega-Ziel automatisch (Knakrackit, im Spielstand 6 von 10):

  | Stufe | Siege | MVP Kaumalat-Linie | MVP anderer Linien | Kaumalat-Runs im Export gewonnen |
  |---|---|---|---|---|
  | 1 | **15 von 25 (60 %)** | **7** | 7 | 6 von 12 |
  | 3 | 9 von 29 (31 %) | 2 | 7 | 1 von 15 |

- Auf Stufe 1 kamen also etwa dreimal so viele Gutschriften für die Ziel-Linie. In einem Profil war der Stein nach 4 Gutschriften frei, danach wählte der Bot Larvitar (Despotarit 0 von 5). Larvitar verlor beide Runs (Lv 14 und Lv 83).
- Neu: „Automatisch“ spielt Stufe 1, solange ein erreichbarer Stein fehlt. Eine fest eingestellte Stufe gilt immer.
- Nicht mitgenommen: die einmaligen Belohnungen höherer Stufen, vor allem 2 Mega-Token auf Stufe 7 (= 10 MVP-Siege). Dafür müsste der Bot erst die Stufen 3 bis 6 schaffen, die Quote dort ist nicht gemessen.

### Änderung 23: Die Mega-Linie spielt gegen jeden Champion (2026-11-30, D-068)
- In `chal28` bekamen alle Hoenn-Runs Reshiram und alle Johto-Runs Regigigas, auch mit offenem Knakrackit. Grund: Das Typ-Duell mit dem Champion floss in die Mindeststärke von 40 % ein. Knakrack greift mit Drache an, gegen Steven (Stahl) ×0,5.
- Für das Mega-Ziel bringt ein sicherer Reshiram-Sieg nichts, ein verlorener Kaumalat-Run auch nicht. Jede Siegchance der Ziel-Linie ist mehr wert. Ein Run bis zum Champion dauert genauso lange wie ein Sieg.
- Neu: Die Mindeststärke gilt für die reine Carry-Stärke. Das Typ-Duell ordnet nur noch die Mega-Linien untereinander (Schalter `megaAnyLeague`).
- A/B `chal29` auf Stufe 1 (über „Automatisch“, also zugleich der Live-Beleg für Änderung 22): a und b mit dem Schalter, c und d ohne.
- Ergebnis `chal29` (je zwei Instanzen 60 min, Stufe 1 automatisch gewählt):

  | Schalter | Siege | MVP Kaumalat-Linie | Hoenn | Johto |
  |---|---|---|---|---|
  | an | 10 von 24 | **8** | Kaumalat 2 von 3 | Kaumalat 0 von 2 |
  | aus | 11 von 20 | 5 | Reshiram 2 von 3 | Regigigas 1 von 3 |

- In drei Instanzen war Knakrackit vor Ende frei (6 von 10 im Spielstand, also höchstens 4 Gutschriften). Danach wählte der Bot Larvitar für Despotarit. Larvitar gewann über `chal28` und `chal29` nur 1 von 8 Runs und war dabei nicht MVP. Das ist der nächste Hebel: Die Formel (Carry-Wert ÷ bester Carry)² überschätzt Larvitar.
- Stufe 1 über `chal28` und `chal29` zusammen: 36 von 69 Siegen (52 %).

### Änderung 24: Level nach einem Sieg wie im Spiel (2026-11-30, D-069)
- Fund aus `chal28a`: Larvitar ging allein zur ersten Arena. Vorhergesagt waren Lv 21 und 96 % gegen Erika, tatsächlich kam Larvitar mit Lv 14 an und verlor. Den einzigen Fang-Knoten hatte die Route ausgelassen.
- Ursache: Die Simulation gab nach jedem Sieg +2 Level. Im Spiel (`applyLevelGain`) bringt ein wilder Kampf +1, nur Trainer und Bosse +2. Die Run-Logs zeigen dasselbe:

  | Knoten | Schritte | Level im Schnitt |
  |---|---|---|
  | wilder Kampf | 921 | +0,9 bis +1,1 |
  | Trainer | 967 | +1,8 bis +2,0 |
  | „?“ | 330 | +0,9 bis +1,3 (Mischung aus Kampf, Fang und Shiny) |

- Folge: Routen mit vielen wilden Kämpfen sahen zu gut aus, Fang-Knoten zu schlecht. Das trifft vor allem schwache Carrys am Anfang, also genau das Mega-Ziel.
- Neu: `winLevels` bildet `applyLevelGain` samt Boni nach (Glücks-Ei, Relikte `post_combat_lvl`, `exp_share`, `bug_relevel`, Metamorphose, Challenge-eigener Level-Gewinn). Schalter `winLevels`. A/B `chal30` folgt nach `chal29`.
- Ergebnis `chal30` (je zwei Instanzen 60 min, Stufe 1): mit 9 von 26 Siegen, 6 MVP, 6 frühe Niederlagen; ohne 8 von 27, 8 MVP, 6 frühe Niederlagen. Neutral, die Korrektur bleibt an.
- Auffällig in `chal30`: Nach Knakrackit wählte das Mega-Ziel Larvitar (Despotarit) und, gegen Steven, Karpador (Garados). Larvitar steht über `chal28` bis `chal30` bei 2 von 18 Siegen und war dabei nie MVP, Karpador bei 0 von 7, meist tot vor Lv 15. Siehe Änderung 25.

### Änderung 25: Das Mega-Ziel lernt aus den eigenen Runs (2026-11-30, D-070, R-264)
- Die Carry-Formel bewertet die Endform. Larvitar und Karpador sehen dort brauchbar aus, sterben aber auf dem Weg. Das Spiel führt keine Bilanz pro Starter, also zählt der Bot selbst: pro Stein Runs als Carry und MVP-Siege daraus.
- Geschätzte MVP-Quote = (MVP-Siege + 4 · Vorwert) ÷ (Runs + 4), Vorwert = (Stärke ÷ bester Carry)². Unter 10 % fällt eine Linie aus dem automatischen Ziel, bei Larvitar nach 7 Runs ohne MVP-Sieg. Eine Linie, die oft gewinnt, steigt dafür im Rang.
- Im Spielstand des Nutzers lernt der Bot so, welche Linien bei ihm wirklich tragen. Das hängt auch von Vitaminen und Shinys ab, die die Formel nur grob kennt.
- Ergebnis `chal31` (vier Instanzen je 120 min, Spielstand vom 25.11.): 25 von 113 Siegen. Knakrackit war in jeder Instanz nach etwa 6 bis 12 Runs fertig, 16 MVP-Gutschriften in etwa 35 Runs. Danach: Larvitar 2 MVP-Siege in 33 Runs, Karpador 3 in 29, Latios 1 in 10, Latias 0 in 4. Das Lernen läuft live, die Begründungen zählen mit und nennen herausgefallene Linien. Fehler: Die Untergrenze von 10 % sortierte Larvitar nach 7 Runs aus. Zwei Instanzen spielten danach Latios und Latias (50 Siege bis zum Stein). Siehe Änderung 26.

### Änderung 26: Untergrenze des Mega-Lernens 5 % (2026-11-30, D-071, R-264)
- Die schwachen Linien liegen bei 6 bis 10 % MVP-Quote, die Grenze von 10 % schnitt mitten hinein. Der Rangwert (Quote ÷ fehlende Siege) hielt Larvitar noch vorn: 5 Siege bei etwa 6 % sind etwa 80 Runs, 50 Siege bei 8 % etwa 600.
- Neue Grenze 5 %: Larvitar fällt erst nach 18 Runs ohne MVP-Sieg heraus, Karpador nach 10, Latios nach 21. Die Grenze sortiert nur noch hoffnungslose Linien aus, damit der Bot ab und zu gewinnt.
- Messung `chal32`: vier Instanzen je 120 min mit einem privaten Testspielstand, in dem Knakrackit schon fertig ist. So misst sie direkt die Phase nach dem ersten Stein.
- Ergebnis `chal32` (2026-11-30): 16 von 130 Siegen (12 %). Die Korrektur greift: Keine Instanz wechselte zu einem Stein mit 50 Siegen. Larvitar spielte bis zu 23 Runs am Stück und fiel in einer Instanz erst nach 18 Runs ohne MVP-Sieg heraus.
  - MVP-Siege für die Ziel-Linien: 7 in acht Instanz-Stunden, also knapp 1 pro Stunde wie in der Phase nach Knakrackit in `chal31`. Karpador/Garados 5 in 43 Runs (alle in `chal32a`), Larvitar 2 in etwa 57.
  - Folgerung: Die Untergrenze war nicht der Engpass. Die schwachen Linien sind es. Darum zählen jetzt die Rechnung pro Stunde (Änderung 27, kurze Karpador-Runs) und vor allem die 10 MVP-Siege der Mega-Token aus der Orden-Leiter (Änderung 28).

### Änderung 27: Das Mega-Ziel rechnet in Steinen pro Stunde (2026-11-30, D-072, R-265)
- Laufzeit pro Run aus den Exporten `chal26` bis `chal31`: Karpador 1,4 min, Larvitar 2,8, Kaumalat 4,2, Latios 5,9, Latias 7,1. Karpador endet meist an der ersten Arena, Latios meist erst in der Liga.
- Pro Stunde: Karpador etwa 3,6 MVP-Siege (3 in 36 Runs, korrigiert, vorher 2,8), Larvitar etwa 0,8 (2 in 51), Latios etwa 1 (1 in 10). Pro Run sah Larvitar besser aus, weil sein Stein nur 5 statt 8 Siege braucht.
- Der Bot misst jetzt die Minuten pro Run je Stein und teilt den Rangwert dadurch. Die Untergrenze gilt pro Stunde (0,5 MVP-Siege), so fliegt eine Linie mit kurzen Runs nicht nach 10 schnellen Niederlagen heraus. Schalter `FLAGS.megaPerHour`.
- Messung `chal33` (wie `chal32`: vier Instanzen je 120 min, Testspielstand mit fertigem Knakrackit).
- Ergebnis `chal33c` und `chal33d` (ohne Leiter): 11 von 46 Siegen, 5 MVP-Siege für Ziel-Linien in vier Instanz-Stunden (Larvitar 1 in etwa 27 Runs, Karpador/Garados 4 in etwa 17, alle in `chal33d`). Das sind etwa 1,25 pro Stunde gegen knapp 0,9 in `chal32`, bei so kleinen Zahlen kein belegter Unterschied.
  - Die Rechnung läuft live: Die Begründungen zeigen die Schätzung, etwa „MVP in 1 of 15 runs, ~1.1/h“, und die Laufzeit jedes Runs geht in `pkbot.megaLearn` ein. Aussortiert wurde keine Linie, beide lagen über 0,5 pro Stunde.
  - Larvitar erreichte die Liga oft, gewann dort aber selten. Von 34 Liga-Eintritten auf Stufe 1 in `chal33` endeten 11 mit dem Sieg, `chal33d` mit mehr Garados-Runs gewann 8 von 11, `chal33c` mit fast nur Despotar 3 von 11.

### Änderung 28: Orden-Leiter bis Stufe 7 für die Mega-Token (2026-11-30, D-073, R-266)
- Der erste Sieg jeder Orden-Stufe zahlt einmal eine Belohnung. Stufe 7 bringt 2 Mega-Token, je 5 MVP-Siege für einen Stein nach Wahl. Das sind 10 MVP-Siege auf einmal, mit Mega-Linien nach dem ersten Stein 3 bis 10 Stunden Arbeit.
- „Automatisch“ klettert deshalb zuerst mit dem stärksten Carry (auf Stufe 3 71 % Siege, `chal23` bis `chal25`) bis Stufe 7 und farmt dann Stufe 1. Nach 12 Fehlversuchen auf einer Stufe ruht die Leiter.
- Im Spielstand vom 25.11. sind Stufe 1 und 2 verdient, es fehlen 3 bis 7. Außerdem liegt dort 1 Mega-Token ungenutzt. Der reicht allein für Despotarit (Stufe 5, 0 von 5).
- Offen: die Siegquote auf Stufe 4 bis 7. Messung `chal33` (zwei Instanzen).
- Ergebnis `chal33a` und `chal33b`: Beide Instanzen holten Stufe 7 und damit die 2 Mega-Token.
  - `chal33a`: Stufen 3 bis 7 in fünf Runs hintereinander, alle gewonnen, nach 35 Minuten (Regigigas, einmal Reshiram).
  - `chal33b`: Stufen 3 bis 6 jeweils im ersten Versuch, Stufe 7 im fünften, nach 54 Minuten. Zwei der drei Liga-Eintritte auf Stufe 7 gingen verloren.
  - Direkt belegt: Am Ende beider Läufe zeigt das Overlay „Mega-Token: 2 frei“ (`artifacts/chal33a/live-run.png`, `chal33b`), der Live-Test startet mit 0 Token. Dazu passen die Liga-Stände (`challengeBadge` 2 bis 6 mit Siegen) und das Ende der Leiter: Danach spielten beide nur noch Stufe 1 (Run-Export `badge: 0`, der Export enthält nur die letzten 10 Runs). Im Spiel markiert `chalBadgeRecordWin(level)` die Stufe und zahlt gleich danach die Token (`markChallengeComplete("badge:6")`, `addMegaTokens(2)`, v3.9). Ab `chal35` lädt der Live-Test auch die Token-Zahl aus dem Spielstand und liest sie vorher und nachher aus.
  - Wert: zwei Instanzen holten zusammen 4 Token, also 20 MVP-Siege, in knapp anderthalb Instanz-Stunden (89 min), einmalig. Stufe 1 brachte im selben Lauf etwa 0,8 MVP-Siege pro Instanz-Stunde. Die Leiter ist damit der mit Abstand stärkste Hebel für die Steine.
  - Nach der Leiter gewannen `chal33a` und `chal33b` auf Stufe 1 keinen Run mehr (0 von 33, 0 von 12 Liga-Eintritten). Die Orden-Regeln gelten nur für die gewählte Stufe (`chalBadgeLevel` = `state.challengeBadge`), verdiente Orden machen Stufe 1 nicht schwerer. Das ist also Streuung, dazu kamen viele Despotar-Runs.
  - Der Bot gibt die Token nie aus. Der Knopf „+5 MVP“ auf den Mega-Karten (`.mega-token-buy`) steht dafür jetzt auch in der Sperrliste des Actors.

### Änderung 29: MVP-Lenkung in der Liga (2026-11-30, D-074, R-267)
- Befund `chal32`: 16 Siege, aber nur 7 MVP-Siege für die Ziel-Linie. Das Spiel nimmt als MVP das Mitglied mit dem meisten Schaden im ganzen Run. In den übrigen 9 Siegen lag ein Fang oder ein Legendäres vorne (Muntier, Letarking, Groudon, Mewtu …).
- Verlauf der Niederlagen nach dem höchsten Team-Level (`chal32`): Larvitar 6 Siege in 70 Runs, 19 Niederlagen unter Level 20, 24 zwischen 20 und 49, 17 in der Liga. Karpador 8 in 46, 22 Niederlagen unter Level 20. Hat Karpador Level 20 (Garados) erreicht, gewann es 8 von 24 Runs.
- Vor jedem Liga-Kampf rechnet die Simulation jetzt den Schaden mit, ausgehend vom Stand des Runs. Je Reihenfolge entsteht die Chance „gewonnen und MVP der Linie“. Der Bot wählt danach, ein Sieg ohne MVP zählt mit einem Viertel.
- Beim Liga-Eintritt (`league-states`, `chal29` bis `chal32`) lag Larvitar nur in 16 von 36 Fällen im Schaden vorn, im Schnitt mit 36 % des Run-Schadens. Oft hatte ein gefangenes Letarking 94 bis 98 %, Despotar 1 %. Karpador/Garados lag in 21 von 28 vorn, Kaumalat in 68 von 75. Die Lücke entsteht also auf der Route, wo immer das stärkste Mitglied führte.
- Darum führt auf der Karte die Linie, sobald sie mindestens die Hälfte des stärksten Mitglieds erreicht und 40 % KP hat (D-075). Despotar führt so gegen Letarking, Karpador nie.
- Messung `chal34` (A/B, Leiter aus): beide Teile an gegen beide aus. Gemessen werden MVP-Siege der Ziel-Linie je Sieg und je Stunde.
- Ergebnis `chal34` (2026-11-30, vier Instanzen je 120 min, Testspielstand nach Knakrackit, Leiter aus):
  - Mit Lenkung (`chal34a`, `chal34b`): 8 Siege in 58 Runs, davon 7 mit MVP der Ziel-Linie (Karpador/Garados 6, Larvitar 1). Das sind etwa 1,75 MVP-Siege pro Instanz-Stunde.
  - Ohne Lenkung (`chal34c`, `chal34d`): 5 Siege in 60 Runs, davon 2 mit MVP der Ziel-Linie (Larvitar 2). Die übrigen 3 MVPs waren Glumanda, Letarking und Rayquaza. Das sind etwa 0,5 pro Stunde.
  - Zusammen mit den Messungen ohne Lenkung davor (`chal32`, `chal33c`/`d`) liegt der MVP-Anteil je Sieg ohne Lenkung bei 14 von 32 (44 %), mit Lenkung bei 7 von 8. Die Siegquote sank nicht (14 % gegen 8 %), das Anti-Ziel trat also nicht ein.
  - Beim Liga-Eintritt (`league-states`) lag die Ziel-Linie mit Lenkung in 19 von 21 Fällen im Schaden vorn, ohne in 9 von 18. Mittlerer Anteil am Run-Schaden: Karpador/Garados 91 % gegen 52 %, Larvitar 51 % gegen 40 %. Die Führung auf der Karte (D-075) schließt also die Lücke, die vorher ein Letarking oder Legendäres aufriss.
  - Live in den Begründungen: „boss sim: 18 % → 43 % with order …, mega MVP 18 % → 43 % (D-074)“ und „mega lead: Larvitar leads for the MVP (91 % of the strongest, D-075)“.
  - Die Zahlen sind klein, die Richtung ist aber eindeutig, und beide Schalter bleiben an.

### Generalprobe `chal35`: alle Standards mit dem Spielstand des Nutzers (2026-11-30)
- Aufbau: vier Instanzen je 120 min mit dem bereinigten Spielstand vom 25.11. In ihm sind Orden 1 und 2 verdient, 1 Mega-Token ist frei, Knakrackit steht bei 6/10. Alle Schalter stehen auf Standard (Leiter, Steine pro Stunde, MVP-Lenkung, Führung der Linie). So läuft der Bot beim Nutzer.
- Ergebnis: 39 Siege in 92 Runs (42 %). In jeder der vier Instanzen passierte dasselbe:
  - **Leiter:** Stufen 3 bis 7 mit Regigigas (einmal Reshiram, Virizion), fertig nach 42, 58, 63 bzw. 72 Minuten. Stufe 7 fiel im 1., 1., 4. bzw. 2. Versuch (`pkbot.badgeLadder`).
  - **Token direkt gelesen:** vorher 1, nachher 3 (`getMegaTokens`, `mvp.json`), Orden vorher 1–2, nachher 1–7.
  - **Knakrackit fertig:** danach 4 MVP-Siege mit Kaumalat/Knarksel/Knakrack in 26 bis 42 Minuten, fertig nach 83 bis 114 Minuten. Im Lernspeicher stehen 4 MVP-Siege in 5 bis 11 Runs.
  - Danach Despotar und Garados: kein MVP-Sieg für Despotar (0 in 2 bis 8 Runs), einer für Garados (`chal35d`).
- Der Token-Tipp erschien live, sobald Despotar 8 eigene Runs hatte: „Despotar … etwa 7 h für 5 MVP-Siege“ (`chal35a`, alte Formulierung vor dem UI-Review). Mit den 3 Token kann der Nutzer Despotarit (5) und Garados (8 fehlen, 2 Token) selbst fertig machen.
- Was der Nutzer erwarten kann: in etwa zwei Stunden 2 Mega-Token und einen fertigen Knakrackit. Danach kommen die schwachen Linien langsam voran, dafür sind die Token gedacht.
