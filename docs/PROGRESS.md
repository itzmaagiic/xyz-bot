# Fortschritt

**Stand:** 2026-12-29
**Aktuelle Phase:** P3
_(Phase 0, 1 und 2 sind abgeschlossen, alle Review-Tore bestanden. Jetzt kommt Phase 3: Kern, Zustand, Bildschirme, Aktionen, Logs und Baseline-Run, siehe `docs/PLAN.md`.)_

## In Arbeit
- **Fokus Challenge-Modus (D-040, Vorgabe des Nutzers vom 2026-11-27):** Nur noch Challenges, zuerst die Arena-Challenge. Story, Tower, Pokésort und P3d ruhen.
  - **Spielstärke:** Arena Stufe 3 mit stärkstem Carry 78 von 110 (71 %, `chal23`–`chal25`). Verlauf unter „Erledigt“ und in STRATEGY.md.
  - **Mega-Ziel (Vorgabe des Nutzers, D-063 bis D-077, R-262 bis R-269 ✅):** „Automatisch“ holt erst mit dem stärksten Carry die Orden bis Stufe 7 (2 Mega-Token), dann farmt es Stufe 1 mit der Linie eines fehlenden Steins, lenkt den MVP auf sie und zeigt, wo ein Token am meisten spart. Generalprobe `chal35` mit dem Spielstand des Nutzers: Leiter nach 42 bis 72 min, Knakrackit nach 83 bis 114 min.
  - **Spiel 3.12 (D-094, D-095):** „Raus mit dem Alten“ umgesetzt und per Bühnentest im echten Spiel belegt (14 Tausche, keine Hänger). Für die Spielstärke fehlt ein Spielstand des Nutzers (R-281).
  - **Aufträge vom 2026-12-07:** alle Challenges (D-078) und das neue Overlay (D-079, UI-Review Runde 1 behoben, Runde 2 offen). Spiel jetzt 3.11 (D-080). Version 0.2.1 behebt die Funde aus dem Test des Nutzers (D-081, D-082). Details unter „Erledigt“.
  - **iPhone (D-066):** Die Seiten-Variante `pokelike-bot.page.user.js` läuft beim Nutzer. Vorgabe: selbstständig weiterarbeiten, nur bei wirklichem Bedarf melden (AUFTRAG.md).
  - Spielversion 3.9 ohne Probleme, Ranked spielt der Bot nie (D-054).

## Nächster Schritt
0. **2026-12-29:** 0.2.2 ausgeliefert. Spielstärke in „Raus mit dem Alten“ und R-275 brauchen einen Spielstand des Nutzers. Offene P2 aus Runde 5 siehe D-097.
1. **Phase 3 (Kern und Baseline-Run), weitere Inkremente in dieser Reihenfolge:**
   - ~~Hänger bei langen Bosskämpfen (P3a)~~, ~~Run-Logs, Live-Urteil, MAIN-Welt-Fehler (P3b)~~ und ~~Not-Aus, unerwartete Fehler, Speicherprobleme (P3c)~~ sind erledigt (D-037, D-038, D-039).
   - **Jetzt (D-040): Challenge-Modus.** Baseline in der Arena-Challenge messen, dann Todesursachen aus den Run-Logs auswerten und die Spielstärke gezielt verbessern, mit Messung vorher und nachher.
   - **Mega-Ziel, Stand nach `chal35`:** Leiter, Lernen pro Stunde, MVP-Lenkung, Token-Tipp und Leiter-Zeile sind live belegt. Offene Hebel, nach Nutzen sortiert:
     - Die schwachen Linien (Larvitar etwa 1 MVP-Sieg in 36 Runs) farmen kaum. Die Token des Nutzers decken Despotarit und Garados ab. Weitere Arbeit lohnt erst bei neuen Zielen.
     - Eine ruhende Leiter (12 Niederlagen auf einer Stufe) startet nie neu. Ein Neustart-Knopf oder ein seltener neuer Versuch ist zurückgestellt (D-077).
     - Das aufgeklappte Panel verdeckt auf dem Desktop Teile der Startseite (R-002, P5). Ein Überdeckungstest je Spielbildschirm fehlt.
   - _Ruht (D-040):_ P3d, also Neuladen (R-109), doppelte Ausführung und Tab-Sperre (R-108, R-229), Eingriff des Nutzers (R-213), fremder Run (R-214).
   - Aufklärung der Restbildschirme (D-029, R-224).
   - In der ersten **frisch gebauten** Session R-015 und R-016 bestätigen (D-034).
2. Die Vorbefunde der Reviewer für P3 bis P5 stehen unten und in `docs/superpowers/audits/2026-11-26-p2-gate-ui-strategy.md`.

## Entscheidungen (Nutzer hat delegiert, D-023)
- **Pokédollar:** Die strenge Regel bleibt, Ausgaben nur mit Freigabe, Budget-Standard 0. **Erledigt.**
- **Git-Verlauf bereinigt** (nach ausdrücklicher Freigabe, D-024). In `main` und im Session-Branch gibt es keine private Mailadresse und keinen Spielstand mehr. **Erledigt.**
- **Alten Branch `claude/pokelike-bot-extension-skalzp` löschen: Das muss der Nutzer tun.** Der Git-Proxy der Session lehnt das Löschen mit 403 ab. Der Branch enthält noch den alten Initial-Commit mit der privaten Adresse. Weg: im Browser, nicht in der GitHub-App, `github.com/itzmaagiic/xyz-bot/branches` öffnen und beim Branch das Papierkorb-Symbol wählen (iPhone: „Desktop-Website anfordern“). Laut GitHub-API ist der Branch nicht geschützt und hat keinen offenen PR. Der Nutzer löscht ihn später (Stand 2026-11-25). **Jede Session prüft zu Beginn mit `git ls-remote origin`, ob er noch existiert, und erinnert den Nutzer vor einer Veröffentlichung daran.** Seit P2 Task 7 meldet der SessionStart-Hook das automatisch („ℹ️ Bekannte Remote-Branches, nicht mergen“, Liste in `.claude/hooks/branches-handled.txt`). Ist der Branch gelöscht, verschwindet die Zeile; dann den Eintrag in der Liste entfernen. Ist er weg, R-244 auf ✅ setzen.

## Vorbefunde der Reviewer für spätere Phasen (Review-Tor P0, Runde 3)
**strategy-reviewer** (für P0 nicht anwendbar, weil `runs/` fehlt):
1. **Fair Play, Pflicht in P1/P4:** Simulations-Seeds werden aus dem echten Seed abgeleitet (`simulator.ts:339, 473, 522, 809`: `seedRng((getRngSeed() ^ …) >>> 0)`), `chainRate` (`:519`) nutzt den laufenden RNG-Zustand. Das verletzt R-239 bzw. R-248. Lösung: eigener PRNG plus Test. `STRATEGY.md:12` widerspricht dem Code.
2. **Taste R:** `actor.ts:85 pressKey` hat keine Allowlist. Heute wird es nur mit Shift+Digit1–6 aufgerufen (`bot.ts:442, 522`). Ein Guard und der Test nach R-147 fehlen, ebenso die Einstellung R-165.
3. **Pokédollar:** Es gibt keinen Ausgabepfad, aber auch keine harte Sperre. Ein Guard ist Pflicht, bevor R-136 und R-137 kommen (R-237).
4. **Logs:** `logger.ts` ist ein Ringpuffer mit 500 Einträgen, er loggt nur `why` plus Klickziel. Es fehlen `state`, `options`, `scores`, `confidence` und `outcome`, ebenso der Export nach D-005. Damit ist kein Strategie-Review möglich (R-006, R-116).
5. Es gibt keine Profile Sicher, Ausgewogen und Aggressiv (R-139). „FIGHT!“ wird auch bei 8 % Siegchance geklickt, ohne vorher Beutel, Ash oder Items zu prüfen (`engine.ts:232, 240`).
6. Nuzlocke ist kaum modelliert: ein Fang pro Zone, Permadeath beim Freilassen und vorsichtige Pfade fehlen (R-062, R-127).
7. Haupttodesursache sind Abnutzung und Trainer (STRATEGY.md). Pokécenter und Ash-Heuristik in P4 prüfen. Die bisherigen Messwerte beruhen auf kleinen Stichproben (8 bis 12 Runs) und sind nicht nach D-005 geloggt.

**ui-reviewer** (für P0 nicht anwendbar, weil es keine Screenshots und keinen Screenshot-Befehl gibt):
1. `playwright.config.ts` nutzt nur das iPhone 13 mit 390×664. Es fehlen `desktop` 1440×900, `iphone` 390×844 und `iphone-se`.
2. Es gibt kein Screenshot-Skript für alle Zustände und Spielbildschirme im hellen und dunklen Modus (R-180). Ein Befehl in CLAUDE.md fehlt.
3. **Verdeckung (R-002):** Das Panel liegt `fixed` links unten, ist bis 330 px breit (auf dem iPhone 330 von 390 px) und bis zu `100vh − 24px` hoch. Es verdeckt sehr wahrscheinlich Spielbuttons und das Run-Menü. Ein Test fehlt.
4. Es gibt keine Pille, kein Andocken und keine gespeicherte oder begrenzte Position (R-154 bis R-156).
5. Schrift 13 px bzw. 11 px, Buttons 32 px, Selects 30 px, Abstände außerhalb des Rasters, kein `env(safe-area-inset-*)`, `100vh` auf iOS (R-003, R-004, UI.md §3a).
6. Es fehlen Stopp, Team-Zustand, Fortschritt, nächster Boss, Tabs für Statistik und Log mit Filter sowie ein eigener Fehlerzustand. Der Hinweis auf Tastenkürzel ist auf iOS nutzlos.
7. Die Texte sind fest auf Deutsch, kein i18n (R-174). Hell und dunkel folgen `prefers-color-scheme` statt `darkMode` des Spiels (R-218).
8. Design-System (UI.md §6) und Mockups fehlen (R-177, R-179).

**strategy-reviewer, Review-Tor P1** (für P1 nicht anwendbar, Vorbefunde für P4, Belege in `artifacts/live/console.txt`):
14. **Sacred Ash verschwendet:** Der Bot setzt sie ein, obwohl die Route noch ein Pokécenter vor dem Boss hat (`items.ts:29-33`, gespart wird erst ab Karte 7 laut `engine.ts:557`). Regel: behalten, solange vor dem nächsten riskanten Kampf ein Pokécenter auf dem Pfad liegt (R-223).
15. **Boss ohne Heilung, obwohl der Konter besiegt ist:** Die Routenwahl entscheidet nur nach der Erfolgsquote, ohne Sicherheitsmarge (`sim-route.ts:127-134`, R-124).
16. **Systematisch zu optimistische Prognosen (Winner's Curse):** Der Bot nimmt das Maximum über bis zu 36 Routen mit je 26 bis 30 Simulationen. Danach sinkt der Wert fast immer, etwa 62 → 29 → 17 % oder 27 → 14 → 3 → 0 %. Lösung: beste Kandidaten nachsimulieren, nach Untergrenze ranken, Prognose und Ausgang zur Kalibrierung loggen (R-250).
17. **Keine Notbremse:** Bei ≥ 50 % besiegten Pokémon geht der Bot trotzdem in weitere Kämpfe (R-251).
18. **Kampfreihenfolge bei gesättigter Simulation:** Bei 100 % wird nicht umgestellt (`engine.ts:216-217` verlangt +4 %). Lösung: bei Gleichstand nach Überlebenden bzw. Rest-KP umstellen (R-133, R-135).
19. **Fang gegen den nächsten Boss:** Ponyta (Feuer) vor Misty (Wasser), unsicher, weil die Fangoptionen nicht geloggt sind (R-125).
20. **Log-Anforderungen für P3 (D-005):** vollständige `options`, `scores` je Faktor mit Simulationszahl und Konfidenz, `state` mit KP, Revives und Boss-Vorschau, `outcome` je Kampf neben der Prognose, Pausen mit Signatur und Button-Zustand, `summary.json` mit Todesursache. Keine veralteten Entscheidungstexte.

**ui-reviewer, Review-Tor P1** (für P1 nicht anwendbar, neue Vorbefunde für P5, gemessen an `artifacts/live/live-run.png`):
9. **Verdeckung gemessen:** Das Panel liegt bei x 12–341 und y 12–887, das sind 97 % der Höhe. Es verdeckt ≈29 % jeder Team-Karte, darunter die **KP-Zahlen des Spielers vollständig**. In R-002 auch `#btn-continue-battle` und das Ziehen in „Choose Your Order“ prüfen.
10. Der Fehlerzustand ist nicht unterscheidbar: Er sieht aus wie eine Pause, der Text ist englisch und enthält einen Selektor, es gibt keinen nächsten Schritt, und die „Entscheidung“ ist veraltet.
11. Inhalt läuft waagrecht über, die Pfeile der Select-Felder sind abgeschnitten, die Tastenzeile ist unten abgeschnitten.
12. Die Einstellungen sind standardmäßig aufgeklappt und belegen ≈48 % des Panels.
13. Sprachen gemischt (Deutsch und Englisch), interne Optionsnamen im Hinweis. Der Live-Viewport ist 1280 statt 1440 breit.

## Vorbefunde aus dem Gesamt-Review P3c (2026-11-27, zurückgestellt)
1. **Fehler in einer Schleife:** `reportUnexpected` schreibt jedes Auftreten ins Overlay-Log (500 Zeilen), das verdrängt alles andere. Fix: Wiederholungen zusammenfassen („×n“). Das Run-Log zählt ohnehin jedes Auftreten.
2. **Optionsseite:**
   - Der 1,5-s-Timer kann eine spätere Fehlermeldung löschen.
   - Wirft `chrome.storage.local.set` synchron, bekommt `reportSave` das nicht mit.
   - „Statistik zurückgesetzt“ behält die rote Klasse, und ein gescheitertes Zurücksetzen wird nicht gemeldet.
3. **Chrome-Adapter:** Er könnte selbst „Extension context invalidated“ werfen, wenn `chrome.runtime.id` fehlt (sonst erscheint ein allgemeiner Text). Nicht verifiziert.
4. **Feinschliff:**
   - `reportUnexpected` zeigt bei Gründen, die kein Error sind, „[object Object]“.
   - Bei DOMException steht die volle Meldung statt eines kurzen Grunds.
   - `pointercancel` statt einen begonnenen Druck zu Ende zu führen.

## Vorbefunde aus dem Gesamt-Review P3b (2026-11-26, zurückgestellt)
1. **Neustart der Bridge:** Er wird nur an einem kleineren Zähler erkannt. Eine Seiten-Nonce im Snapshot wäre wasserdicht. In der Praxis laden Bot und Bridge immer gemeinsam neu.
2. **Team-Signatur im Live-Test:** Sie hängt von der Reihenfolge ab, also zählt ein Tausch als Fortschritt. Fix: sortieren.
3. **Verweildauer bei offenen oder abgebrochenen Runs:** `screenTimes` fehlt die laufende Verweildauer des aktuellen Bildschirms, damit auch die des Stillstands selbst.
4. **`item:skip` als Option:** Es wird gewählt, steht aber nicht unter den Item-Optionen.
5. **Neuladen auf dem Game-Over-Bildschirm:** Das erzeugt einen einzeiligen Schein-Run mit Niederlage. Der doppelte `stats.runs`-Zähler bestand schon vorher. Das verzerrt A/B-Zählungen.
6. **`waitForEffect`:** Die Prüfung endet beim ersten Fehler im Observer. Fix: kurzzeitige Fehler ignorieren, nur am Timeout als `false` werten.
7. **Zeitlimit des Live-Tests:** Es berücksichtigt `LIVE_STALL_MIN` nicht (`playwright.config.ts`).
8. **Speicher und Exportgröße:**
   - Das Profil wird für jede Zeile neu angelegt.
   - Im ungünstigsten Fall wird der Export etwa 40 MB groß (10 × 3000 Zeilen). Auf dem iPhone beobachten.
9. **Kleinkram:**
   - `RunError.t` ist in Epoch-ms, sonst wird ISO verwendet.
   - `exportFileName` verwendet UTC.

## Vorbefunde aus dem Gesamt-Review P3a (2026-11-26, zurückgestellt)
Die kleinen Funde mit Fix-Idee kommen in ein späteres P3-Inkrement bzw. nach P5:
1. **Der KP-Hash schwächt die Wirkungsprüfung im Kampf.** Bleibt SKIP nach einem Klick bedienbar, klickt der Bot ihn alle 1 bis 3 s erneut, statt einen Fehlschlag zu melden. Fix: `ScreenInfo` aufteilen in `signature` (Wirkung, `failKey`) und `progress` (KP, nur für den Watchdog). Dazu einen Replay-Test mit `watchdogSec=15` und einem Kampf von 33,4 s.
2. **Diagnose bei nicht bedienbaren Zielen:**
   - `lastDecision` zeigt „click: …“, obwohl nicht geklickt wird.
   - Eine Debug-Zeile je Tick füllt den Ring.
   - Die `stalled`-Meldung nennt das Ziel nicht.
   - Fix: die Log-Zeile nur einmal je Schlüssel schreiben, „wait: target not actionable“ anzeigen, die letzte Entscheidung in die Stall-Meldung aufnehmen.
3. **Je Mutations-Batch ein voller `detectScreen` samt `getComputedStyle` in `waitForEffect`.** Auf dem iPhone ist das teuer. Fix: höchstens einmal pro Frame bzw. alle 100 ms prüfen, vorher eine billige Prüfung am Element.
4. **`pointer-events:none` am Elternelement ist ungetestet.** happy-dom vererbt es nicht, Browser schon. Fix: eine Prüfung mit Playwright auf der Stub-Seite.
5. **Kleinkram:**
   - `engine.ts` meldet „skip pressed“ auch bei `pointer-events:none`.
   - Das Etikett „Watchdog (s)“ ist Jargon (P5, R-174).
   - `|| !el` in `doClick` ist nur ein Typ-Workaround.

## Vorbefunde aus Gesamt-Review und Review-Tor P2 (2026-11-26)
- Gesamt-Review: Die zurückgestellten Minor-Funde (no-silent-catch-Lücken, R-032-Umgehungen, `typeof`-Ausnahme, Hook-Timeout-Test, perl-Kindprozesse, flacher/partieller Klon, Budget-Check ohne Git, Schreiben vor Prüfen, Doppelpräfix) sind **im Review-Tor P2 behoben**.
- ui-reviewer und strategy-reviewer: „nicht anwendbar“ für P2. Ihre Funde stehen vollständig in `docs/superpowers/audits/2026-11-26-p2-gate-ui-strategy.md` (mit Fix- und Test-Vorschlag sowie R-ID):
  - **P3:** SKIP-Hänger (R-087, R-094, R-190), Run-Logs (R-006, R-009), Live-Urteil (neu R-254), Heilung beim Kartenwechsel klären.
  - **P4:** Lead-Tausch auf der Karte, Boss-Reihenfolge bei 100 %, Fangwahl bei Sättigung, R-250, R-251.
  - **P5:** Kontrast von `<select>` und Checkbox auf WebKit hell, Verdeckung, Touch-Ziele, Safe Area, Screenshot-Befehl, `:focus-visible`-Fallback.
- Review-Tor P2, Runde 3 (requirements-reviewer), Vorbefunde für P3:
  - ~~Verhaltenstest mit Typinformation für die Lint-Regeln~~ → erledigt in Runde 4 (`tests/unit/lint-behaviour.test.ts`, D-036).
  - `Promise.allSettled([...])` mit ignorierten Ergebnissen schluckt Rejections. Gehört zum Laufzeit-Handler (R-200, D-036).
  - Globaler `unhandledrejection`-Handler (R-200, D-036).
  - Speicherfehler auch auf der Optionsseite zeigen (R-259).
  - In der echten Hook-Ausgabe (≈ 8,9 KB) kommt von „Erledigt“ nur der erste Unterpunkt an. Beobachten und den Eintrag knapp halten.

## Bekannte Probleme
- **Live-Lauf 1 (P1, 2026-11-25, Story Classic Kanto, frisches Profil):** Nach 2,3 Minuten 3 Orden, 31 Fortschrittsschritte, Team Venusaur 36, Weepinbell 31, Beedrill 31, Butterfree 31, Magnemite 29. Dann **Pause**: „action keeps failing: no effect after clicking #btn-auto-battle[0]“ im Bosskampf auf Karte 3 (Knoten `n8_0`). Der Test zählt das als „bestanden“, weil er nur Fortschritt prüft. Er muss Hänger künftig als Fehler werten (R-190). Möglicherweise hat parallele CPU-Last durch E2E-Läufe eines Reviewers mitgewirkt. Wiederholung ohne Parallelität und mit `PKBOT_OUT=artifacts/live` steht aus. Gespeichert wurde in fast jedem Bildschirm (Karte 17×, Kampf 17×, Item 3×, Fang 2×, Elite-Prep 2×), gut für Resume (R-194).
- **Live-Lauf 2 (P1, 2026-11-25, isoliert, `PKBOT_OUT=artifacts/live`):** 6,5 Minuten, 105 Fortschrittsschritte. Laut Overlay-Zähler 4 Runs, 0 Siege, 4 Niederlagen (Brock, 2× Normalkampf Karte 2, Misty). Dann **derselbe Hänger wie in Lauf 1** im Arenakampf gegen Erika. **Korrigierte Diagnose (Review-Tor P1):** Der Kampf lief noch, SKIP war gesperrt. Der Bot wertet „läuft noch“ als „Klick ohne Wirkung“ und pausiert nach ≈15 s Backoff. Das Kampfende nach Niederlagen funktioniert dagegen (GAME_RECON §12.8). **Erste Aufgabe in P3:** gesperrte Knöpfe nicht klicken, sondern warten, und Kampffortschritt erkennen (R-087, R-094, R-190). Außerdem gesehen: „Runs fortsetzen“ steht standardmäßig an (R-214).
- **Live-Lauf 4 (P3a, 2026-11-26, `LIVE_MINUTES=10`):** **Kein Hänger mehr.** `liveVerdict` leer, 143 Fortschrittsschritte, 6 Runs (0 Siege, 6 Niederlagen), bis zu 7 Orden (Karte 7). 78 Kämpfe: Median 3,0 s, längster 33,4 s. Die Niederlagen sind Strategie (P4).
- **Live-Lauf 3 (P2, 2026-11-25, `LIVE_MINUTES=8`, isoliert, `PKBOT_OUT=artifacts/live`):** Nach 2,5 Minuten 4 Orden, 36 Fortschrittsschritte, Team Venusaur 41 (besiegt), Golduck 42, Beedrill 30, Marowak 30, Omanyte 31. Dann **derselbe Hänger** auf Karte 3, Knoten `n8_0` („action keeps failing: no effect after clicking #btn-auto-battle[0]“). Der Live-Test wertet das jetzt korrekt als **Fehlschlag** (R-082). Behoben wird der Hänger in P3.
- Playwright leert `test-results/` bei jedem Start. Live-Läufe deshalb mit `PKBOT_OUT=artifacts/live` starten und nie parallel zu anderen Playwright-Läufen.
- ~~`playwright.config.ts` nutzt für `userscript-webkit-iphone` das unveränderte iPhone 13 (390×664, entspricht `iphone-safari`). Es fehlt `iphone` mit 390×844 (UI.md §1). Wird in P2/P5 korrigiert.~~ Behoben in P2 Task 5: Projekte `userscript-desktop`, `userscript-iphone` (390×844), `userscript-iphone-safari`, `userscript-iphone-se`.
- `dist/` ist gitignored. Für die GitHub-raw-Links (R-203) muss das in Phase 7 angepasst werden.
- backloggd.com ist aus der Cloud-Umgebung nicht erreichbar (DNS-Fehler). pokelike.xyz und cdn.playwright.dev sind erreichbar.

## Erledigt (neueste oben)
- **2026-12-29, Kehraus-Test, Carry-Regel und UI-Review Runde 5 (D-095, D-096, D-097):**
  - Bühnentest „Großer Kehraus“: 30 Runs, 17 Tausche (auch doppelt), keine Hänger. Fund: Der Carry blieb, obwohl nur sein Tausch den Run rettete (0 gegen 0,75). Jetzt geht er, wenn sein Tausch mindestens 0,3 mehr bringt (`9cf943c`).
  - Runde 5: kein P0, 4 P1 behoben (Haltetext ≤ 40 Zeichen, freier Streifen unten, enge Leiste, 8 px Luft, volles Blatt auf dem iPhone, `df5ff21`). P2 offen, siehe D-097.
  - Prüfung: `vitest` 81 Dateien grün, Überdeckungstest 209 bestanden und 3 gewollt übersprungen.
  - P2 aus Runde 5: Wort in der Pille, „87%“, Siegquote, „+2.000 ₽“ (`e7627c6`). Arena-Bühnentest auf 3.12: 11 Runs ohne Fehlerpause, bester Run bis Giovanni (D-095).
- **2026-12-29, Version 0.2.2, UI-Review Runde 4 und Bühnentest (D-093, D-095, R-281):**
  - Runde 4 behoben: Leiste ohne Etappe, breiterer Reiter, „Zuletzt“ oben, Log neueste zuerst, 16 px Haltegrund, Pille, Popup mit Zustand, „Wartet 25 s“, „Orden-Stufe (nur Arena)“ (`4ed6007`, `3e8c15e`).
  - Bühnentest: Der Live-Test startet ohne Spielstand eine gesperrte Challenge im Wegwerf-Profil, danach spielt der Bot (`LIVE_STAGE_RUN`). „Raus mit dem Alten“: echtes Markup als Vorlage, 17 Runs, 14 Tausche, keine Hänger (`70bf44c`).
  - Start-Hook prüft die Spielversion bei jeder Session (`a01b0f9`).
  - Prüfung: `vitest` 81 Dateien grün, E2E 279 bestanden und 74 gewollt übersprungen in 5 Projekten, Screenshots neu (63).
- **2026-12-29, Spielversion 3.12 und neuer Container (D-093, D-094, R-281):**
  - Die Cloud-Umgebung wurde ersetzt. Nicht committete Arbeit nach `47e3e3d` ging verloren: der Live-Wächter, die Vorlage „Teilstufe geschafft“ und die angefangenen Fixes aus Runde 4. Der Wächter und die Panel-Kürzung sind neu gebaut (`a729323`, `3bee09e`). Ab jetzt wird nach jedem kleinen Schritt committet.
  - Auch der private Spielstand in `tests/fixtures/private/` ist weg. Ein Live-Lauf mit leerem Spielstand (`wk6`) blieb bei „Challenges gesperrt“ stehen, sicher und ohne Fehler. Live-Belege für Challenges brauchen wieder einen Spielstand des Nutzers.
  - Spiel 3.12: Patch Notes und Spielcode gelesen. Der Tausch in „Raus mit dem Alten“ wird simuliert, nur der Carry bleibt immer. Neue Menüs sind erkannt, die Versionswarnung entfällt für 3.12. Unit-Tests grün.
- 2026-12-24 · **UI-Review Runde 3 behoben (D-092, R-002 ✅, R-182 ✅):**
  - Befund des ui-reviewers: 3 P0, 7 P1, 13 P2.
  - **P0:**
    - Tauschzeilen und andere Flächen, die das Spiel nur über `cursor: pointer` antippbar macht, zählen jetzt als Spielknöpfe.
    - Neuer Platz direkt über der untersten Knopfreihe (SKIP, DECLINE).
    - Am PC klappt das Panel zur Leiste ein, wo es verdecken würde.
    - Für Bildschirme ohne freien Platz gilt eine feste Grenze: höchstens 10 % Rand, nie die Mitte. Betroffen sind nur das iPhone SE und Safari, mit 4–5 %.
  - **P1:**
    - Start/Pause sitzt am äußeren Rand und springt weder beim Anhalten noch beim Aufklappen.
    - Ein Halt zeigt in der Leiste eine Kurzform (≤ 48 Zeichen), in der Pille „!“.
    - „Zuletzt“ und das Log behalten ihre Höhe. Der Countdown heißt „Menü schließt in 25 s“.
    - Der echte erste Start ist im Screenshot.
  - **P2:** 10 von 13 behoben, darunter K.O. in Worten, Kontrast der leeren Spur, „Siegchance“ einheitlich, Raster der Pille, Statusfläche 44 px und ein weicher Rand am gekürzten Blatt. Offen und gewollt bleiben die technischen Begriffe im Reiter „Mehr“.
  - **Tests:**
    - `cover.spec.ts`: 176/176 Überdeckung, bereit und angehalten, 22 Bildschirme, 5 Geräte. Dazu 33/33 „no jump“.
    - `dock.test.ts`: 20 Tests.
    - `npm run shots`: 63 Bilder (15 Zustände auf 4 Geräten, dazu quer), dazu Popup und Optionsseite der Erweiterung. Die Optionsseite hatte einen Layoutfehler, er ist behoben.
    - Volle E2E-Suite: 279 bestanden, 74 gewollt übersprungen (Live und Screenshots). `vitest` grün.
  - **Live-Lauf `wk4`** (25 min Wochen-Challenge, Build vor D-090): 7 Runs, 1 Sieg. Weihnachtsexpress „ride“ gewonnen. „midnight“ verliert früh, 3 Niederlagen in Etappe 0 bis 2, offen für die Strategie.
- 2026-12-24 · **Nach Neuladen weiterspielen (D-091, R-109 ✅):**
  - Markierung `pkbot.running` alle 30 s, die Pause löscht sie.
  - Weiter innerhalb von 15 min, Bremse bei 3 Neuladungen in 10 min, Einstellung „Nach Neuladen weiterspielen“.
  - Belegt durch Unit-Tests und E2E (Neuladen mit und ohne Pause).
- 2026-12-24 · **Zustands-Tests mit echtem Run (R-219 ✅) und Bereinigungsskript (R-245 ✅):**
  - `tests/unit/state-reader.test.ts` liest das anonymisierte Run-Beispiel: Wochen-Run, geparkter Endlos-Run und Einstellungen.
  - `scripts/sanitize-save.mjs` (`npm run sanitize:save`) arbeitet mit Allowlist, entfernt Spitznamen, scannt auf Geheimnisse und prüft die Werte der Kontoschlüssel. Dazu 8 Tests.
- 2026-12-24 · **Ein Bot pro Spielstand (D-090, R-108 ✅, R-229 ✅):**
  - Web Locks über Tabs, `data-pkbot` auf der Seite für Erweiterung oder Userscript.
  - Ein zweiter Tab pausiert mit „Der Bot läuft schon woanders“, das zweite Build bleibt still aus.
  - Belegt durch Unit-Tests und E2E (zwei Tabs, Userscript neben Erweiterung).
- 2026-12-24 · UI-Review Runde 2, P1-Funde (D-089 Nachtrag, R-182 🟡):
  - **Kein Springen:** Aufklappen und Reiterwechsel lassen Start/Pause an seinem Platz (höchstens 4 px, `cover.spec.ts` „no jump“).
  - **„Zuletzt“ auf Deutsch** (`src/ui/explain.ts`, 15 Tests), die Begründung des Bots nach einem Tippen. Im Spielmenü zählt die Leiste herunter, bis der Bot es schließt.
  - **Run-Karte vor den Hinweisen.** Die Tempo-Rückfrage scrollt sich ins Bild, die Option heißt kurz „Automatisch“. iPhone quer gilt als Telefon.
  - **Scrollbare Listen:** Ein Knopf zählt nur dann ein Viertel, wenn sich die Liste vom Rand der Leiste weg noch scrollen lässt.
  - **Prüfungen:**
    - vitest 789/789, eslint, prettier, check:docs und Build grün.
    - Playwright 165 bestanden, 10 gewollt übersprungen. Davon cover 97/97.
  - **Danach auch erledigt:**
    - Team-KP als schmale Linie im unteren Rand der Leiste. Die Höhe bleibt gleich, Start/Pause springt nicht.
    - „Wartet 25s“ in der Pille, wenn ein Spielmenü offen ist.
    - Toasts unter der Notch, 14 px.
    - Rundungen 12/8 px wie im Design-System, nur Start/Pause gold gefüllt, Screenreader hört Status und Tätigkeit.
    - „87 %“ bricht nicht mehr um. Texte: „Andere Spielversion: 3.9 (bisher 3.11)“, „Passt, normal spielen“, „Wartezeit zwischen zwei Klicks“.
  - **Finale Screenshots (R-183 🟡):** `npm run shots` mit 25 Bildern unter `docs/screenshots/overlay/`. Geprüft: keine Personendaten, nur Fixtures.
  - **Prüfungen:**
    - vitest 792/792 grün.
    - Playwright grün: cover 97/97, userscript 61/61, Erweiterung 7/7, shots 25/25.
  - **Offen:** ui-reviewer Runde 3 zur Abnahme (R-182, R-002, R-183).
- 2026-12-24 · Auftrag „Werde fertig“, erste Schritte:
  - **Eigene Wahl des Spielers pausiert den Bot (D-083, R-213 ✅):** Ein echter Klick auf Knopf, Kartenknoten oder Wahlkarte hält den laufenden Bot an. Menüs ansehen, die Symbole rechts, Hinweise und ein Tippen auf freie Fläche zählen nicht. Belegt durch Unit-Tests auf echten Fixtures und einen E2E-Test mit echtem Klick.
  - **Benachrichtigung deutsch (D-083, R-101):** „Pokelike-Bot hat angehalten“ mit demselben Satz wie die Leiste, etwa „Unbekannter Bildschirm. Klick einmal selbst weiter, dann ▶.“
  - **Weihnachtsexpress (D-084, R-270):** Im Live-Test `v311c` hielt der Bot in der neuen Wochen-Challenge an der Geschenk-Box an („open, pack“ unbekannt). Jetzt öffnet er sie oder hebt sie auf, nach der simulierten Chance gegen den Boss dahinter. Den echten Gast sagt er nie vorher. Live-Beleg `sleigh1` läuft.
  - Live `v311c` (25 min, 3.11): Der Hinweis zur Ultra-Warp-Fahrt kam in diesem Lauf nicht, R-278 bleibt 🟡.
  - **Fair Play im Sim-Fenster (D-085, R-249 🟡):** Jedes `await` bei gesetztem Sim-Seed läuft nur noch durch Mikrotasks. In dieser Zeit kann kein Spielcode laufen. Ein Quelltext-Scan prüft das. Offen ist der Restfall nach einem Abbruch.
  - **Fremder Run (D-087, R-214 ✅):** Der Bot spielt nur Runs, die er selbst begonnen hat oder die ihm der Spieler mit ▶ übergeben hat. Bei allen anderen fragt er vorher.
  - **UI-Review Runde 2 (D-089):** 7 P0 (verdeckte Spielknöpfe) behoben. Neuer Test `tests/e2e/cover.spec.ts` über dem echten Spiel-CSS: 88/88 frei. Offen sind die restlichen P1 und Runde 3.
  - **Live `sleigh1` (2026-12-24, 20 min Weihnachtsexpress):** 10 Runs, 1 Sieg (Teilstufe „midnight“). 37 Geschenk-Boxen hat der Bot begründet geöffnet oder aufgehoben. Der Abschluss lief ohne Hänger zurück zur Teilstufenwahl. R-270 ✅, R-275 🟡 (Fixture fehlt, der Live-Test hebt Kandidaten jetzt auf).
  - **Schnappschuss bei unbekanntem Bildschirm (D-088, R-215 ✅):** Eine bereinigte Kopie der Seite kommt in den Run-Export. Daraus entsteht schneller ein neues Fixture.
  - **Reset ohne Rückfrage (D-086, R-226 ✅):** Ist die Spieleinstellung an, warnt das Overlay, und der Bot meidet das ganze Run-Menü.
- 2026-12-23 · Version 0.2.1, Funde aus dem Test des Nutzers mit 0.2.0 (Chrome):
  - **Auswahllisten schlossen sich sofort (D-081, R-279):** Das Overlay baute alle 1,5 s das ganze Panel neu, dabei schloss eine offene Liste. Jetzt zeichnet ein gleicher Zustand nichts neu, und der Einstellungsbereich bleibt an seinem Platz. „Erweitert“ bleibt nach einer Änderung offen. Live: dieselbe Auswahl in 20 von 20 Prüfungen bei laufendem Bot.
  - **Starter zeigten nur „BST“ (D-081, R-279):** Seit 3.11 stehen Namen und Werte im Pokédex des Spiels, nicht mehr im alten Cache. Der Bot holt sie einmal über die Bridge. Live: 324 Starter mit Name und BST, etwa „Arceus (BST 720)“.
  - **Unbekannter Bildschirm beim Mega-Armband (D-082, R-280):** Spielmenüs zum Anschauen kennt der Bot jetzt. Benutzt der Spieler das Menü, wartet er. Sonst schließt er es nach 30 s ohne Eingabe, bei einem Menü, das das Spiel selbst geöffnet hat, sofort. Mega-Token bleiben gesperrt. Live: gewartet, nach 31 s geschlossen, weitergespielt, Token unverändert.
  - Nebenbei: Die Leiste zeigt „Entwicklung“ und „Setzt Item ein“ jetzt wirklich (las vorher die falsche Bezeichnung).
  - Prüfung: `vitest` 739/739, Playwright 67 bestanden und 4 gewollt übersprungen, `npm run build`, Lint, Prettier und tsc grün.
- 2026-12-23 · Version 0.2.0 zum Testen (Wunsch des Nutzers: Chrome-Version testen):
  - **Spiel 3.11 (D-080, R-278):** Kurztest `v311` hielt am neuen Hinweis zur Ultra-Warp-Fahrt. Der Bot schließt ihn jetzt (Tickets sind schon gutgeschrieben), den Fang-Dialog der Fahrt lässt er dem Spieler. `v311b` lief danach ohne Halt. `knownGameVersion` ist 3.11.
  - **Overlay, UI-Review Runde 1 (D-079 Nachtrag):** Spielleiste oben nie verdeckt, gewichtete Lage, kein Aufklappen bei einem Halt (Grund und nächster Schritt in der Leiste), Tätigkeit auf Deutsch, Problem-Box mit Knöpfen, Namen in der Sprache des Spiels, „Platz des Overlays“ unter „Erweitert“. `vitest` 729/729, Playwright 67 bestanden, 4 gewollt übersprungen.
  - **Messungen vom 07.12.:** Botogels Bescherung `wk2`/`wk3` 0 von 72 Runs, die Woche ist vorbei, weitere Arbeit daran lohnt nicht. `auto1`: Plan-Reihenfolge stimmt (Tages-Challenge, 4 Versuche Woche, dann Arena-Leiter), Siege auf Stufe 2, 3 und 4, dann 5 Niederlagen auf Stufe 5.
- 2026-12-07 · Alle Challenges und neues Overlay (Aufträge des Nutzers vom selben Tag):
  - **Änderung 30 (D-078):** Aufklärung aller Challenge-Arten (GAME_RECON §9a). „Automatisch (alle)“ als Voreinstellung (Tages-Challenge, Woche, Arena), Wochen-Teilstufe, Botogels Bescherung mit Geschenk-Simulation und Geschenk-Knoten in der Route, Endlos-Modus nie, Overlay-Zeile „Heute“.
  - **Overlay neu (D-079):** Leiste mit Orden-Etui, Boss und Chance, Blatt mit Reitern, Lage nach freien Spielknöpfen, auf dem iPhone beim Start zugeklappt, höchstens ein Neuzeichnen pro Frame.
- 2026-11-30 · Generalprobe `chal35` und Overlay-Zeilen (D-076, D-077, R-268 ✅, R-269 ✅):
  - **Generalprobe:** vier Instanzen mit dem Spielstand vom 25.11. und allen Standards, 39 Siege in 92 Runs. In jeder Instanz war die Leiter nach 42 bis 72 Minuten fertig (Token 1 → 3, direkt gelesen), danach Knakrackit nach 83 bis 114 Minuten.
  - **Orden-Leiter im Overlay (D-077):** „Stufe 5, Ziel 7 (2 Mega-Token) / Versuch 2/12, Mega-Linie wartet“. **Token-Tipp (D-076):** „Tipp: auf Despotar, spart etwa 4 h Farmen“, live gesehen in `chal35a`.
  - UI-Review gemacht, Funde behoben: kürzere Texte, 14 px auf dem iPhone, Farbfehler der Wertzeilen. E2E auf 4 Viewports bestanden.
- 2026-11-30 · MVP-Lenkung, Änderung 29 (D-074, D-075, R-267 ✅), Messung `chal34` (A/B, 4 × 120 min, Leiter aus):
  - Mit Lenkung 7 von 8 Siegen mit MVP der Ziel-Linie (etwa 1,75 pro Instanz-Stunde), ohne 2 von 5 (etwa 0,5). Ohne Lenkung lag der Anteil über `chal32` bis `chal34` bei 14 von 32. Die Siegquote sank nicht (8 von 58 gegen 5 von 60).
  - Beim Liga-Eintritt lag die Linie mit Führung auf der Karte in 19 von 21 Fällen im Schaden vorn, ohne in 9 von 18.
  - Dazu der Token-Tipp (D-076, R-268): E2E auf 4 Viewports bestanden.
- 2026-11-30 · Mega-Token und Steine pro Stunde, Änderungen 27 und 28, Messung `chal33` (4 × 120 min, Testspielstand nach Knakrackit):
  - **Änderung 28 (D-073, R-266 ✅):** Orden-Leiter. `chal33a`: Stufen 3 bis 7 in fünf gewonnenen Runs hintereinander (35 min), `chal33b`: Stufe 7 im fünften Versuch (54 min). Danach spielten beide Stufe 1. Das Spiel markiert die Stufe und zahlt die 2 Token in derselben Funktion. Zusammen 20 MVP-Siege in knapp anderthalb Instanz-Stunden, einmalig. Am Ende zeigt das Overlay beider Läufe „Mega-Token: 2 frei“. Der Actor sperrt jetzt zusätzlich den Knopf, der einen Token ausgibt.
  - **Änderung 27 (D-072, R-265 ✅):** Die Schätzung pro Stunde läuft live („~1.1/h“ in den Begründungen). Ohne Leiter 11 von 46 Siegen und 5 MVP-Siege für Ziel-Linien in vier Instanz-Stunden (`chal32`: knapp 0,9 pro Stunde), kein belegter Unterschied.
  - **Review (requirements-reviewer):** R-266 hält. R-265 hielt nicht ganz: Pausen zählten nur über die 30-Minuten-Grenze. Behoben mit echter Pausenbuchung. Der Versuchszähler der Leiter zählt jetzt erst beim echten Run-Start. Zahlen in STRATEGY, DECISIONS und PROGRESS korrigiert. Der Live-Test lädt die Token-Zahl und schreibt die Speicher des Bots nach `mvp.json`.
  - Nach der Leiter gewannen `chal33a`/`chal33b` auf Stufe 1 keinen Run mehr (0 von 33). Verdiente Orden machen Stufe 1 nicht schwerer (Spielcode), das ist Streuung bei vielen Despotar-Runs.
- 2026-11-30 · Mega-Ziel und Simulation, Änderungen 19–25, Messungen `chal24`–`chal31`:
  - **Änderung 19 (D-061):** Bei Fang-Gleichstand entscheidet die Reichweite in der Liga. `chal24`: mit 13 von 18, ohne 11 von 19, die Regel griff nur 2-mal. Seit D-060 zusammen 49 von 74 (66 %), Kanto 9 von 14, Kalos 9 von 12.
  - **Änderung 20 (D-063, R-262):** Mega-Ziel. `chal26`: Kaumalat für Knakrackit, 22 von 48 Siegen, 11 MVP-Gutschriften in vier Instanz-Stunden, danach automatisch das nächste Ziel. Fortschritt im Overlay.
  - **Änderung 21 (D-064):** „?“-Knoten sind in Challenges zu etwa 75 % Kämpfe, die Simulation rechnete mit 42 %. `chal27`: 22 von 43, frühe Niederlagen mit Kaumalat 8 von 22 statt 14 von 30.
  - **Änderung 22 (D-067, R-263):** Ein MVP zählt auf jeder Orden-Stufe. `chal28`: Stufe 1 15 von 25 mit 7 MVP für die Ziel-Linie, Stufe 3 9 von 29 mit 2. „Automatisch“ spielt Stufe 1, solange ein Stein fehlt. Live belegt in `chal29`.
  - **Änderung 23 (D-068):** Die Mega-Linie spielt auch gegen Steven und Lance. `chal29`: 8 MVP mit, 5 ohne, Kaumalat gewann Hoenn 2 von 3.
  - **Änderung 24 (D-069):** Im Spiel bringt ein wilder Kampf +1 Level, die Simulation rechnete mit +2. `chal30` neutral (9 von 26 gegen 8 von 27), bleibt an, weil richtig.
  - **iPhone (D-065, D-066):** Die Content-Variante startete beim Nutzer nicht, die Seiten-Variante läuft (bestätigt 2026-11-30), README angepasst.
  - **Änderung 26 (D-071):** Untergrenze des Mega-Lernens 5 % statt 10 %. `chal32` (4 × 120 min, Testspielstand nach Knakrackit): kein Sprung mehr zu Steinen mit 50 Siegen, Larvitar blieb bis zu 23 Runs Ziel. 16 von 130 Siegen, 7 MVP-Siege für Ziel-Linien (knapp 1 pro Instanz-Stunde). Engpass sind die schwachen Linien, daher Änderungen 27 und 28.
  - **Änderung 25 (D-070, R-264 ✅):** Das Mega-Ziel zählt pro Stein Runs und MVP-Siege und lässt Linien fallen, die kaum MVP-Siege bringen. `chal31` (4 × 120 min): Lernen läuft live, 25 von 113 Siegen. Knakrackit nach etwa 6 bis 12 Runs fertig, danach nur etwa 1 MVP-Gutschrift pro Instanz-Stunde (Larvitar 2 von 33, Karpador 3 von 29, Latios 1 von 10). Die Untergrenze von 10 % ließ Larvitar zu früh fallen, korrigiert in D-071.
- 2026-11-29 · Spielstärke Challenge, Änderungen 17 und 18 (D-059, D-060), Messungen `chal21`–`chal23`:
  - **Auswertung von 89 Runs** (STRATEGY.md „Was die Liga entscheidet“): Hoenn gewinnt nur 6 von 19. Das Team-Level beim Betreten der Liga trennt am deutlichsten: unter Lv 90 gewinnt der Bot 29 %, ab Lv 95 70 %. Das Level hängt an der Zahl der Kämpfe unterwegs.
  - **Änderung 17 (D-059), abgeschlossen:** A/B-Test, wie viel ein Level in der Routenwahl zählt. `chal21`: Gewicht 5 ließ die Move-Tutoren aus (Carry mit Stärke 85 statt 150). Seitdem zählt ein Tutor für den Carry 40 Punkte statt 5. `chal22`: Mit 2,5 und mit 5 je 11 von 18. Gewicht 5 bringt 5,5 Level mehr, aber keine Siege. Das Gewicht bleibt 2,5. Der Live-Test bricht lange Kämpfe mit sinkenden KP nicht mehr ab.
  - **Änderung 18 (D-060), gemessen:** Hoenn gewann nur 9 von 30, weil Steven sechs Stahl-Pokémon mit 60 % Schadensminderung hat und Regigigas Stahl nur mit ×0,5 trifft. Das Spiel lost die Liga vor der Starterwahl aus, gegen Hoenn wählt der Bot jetzt Reshiram. Dazu ist ein Bridge-Fehler behoben (Attacken wurden auf Stufe 1 gemeldet). `chal23`: **25 von 37 (68 %)**, Hoenn 6 von 11, simulierte Chance beim Betreten der Hoenn-Liga 65 % statt 21 %.
  - Davor: Stand der Spielstärke (STRATEGY.md „Challenge-Modus“): Carry-Bauweise mit automatischer Starterwahl (D-049 bis D-052). Gewählt wird Regigigas. Arena Stufe 3: 10 von 18 (56 %) in `chal14a/b`, **12 von 18 (67 %)** in `chal17a/b`. Zuvor etwa 9 %. **Offene Schwachstelle:** Fast alle Niederlagen fallen beim Champion nach gewonnenen Top 4.
- 2026-11-28/29 · Spielstärke Challenge, Änderungen 12–16 (D-053, D-055 bis D-058), Messungen `chal15`–`chal20`:
  - **Änderung 12 (D-053):** Teilschaden im verlorenen Kampf. Im A/B-Test (`chal15`, `chal16`) nicht besser: an 13 von 30, aus 15 von 27. Standard wieder aus, als Schalter erhalten.
  - **Änderung 13 (D-055):** Mit vollem Team verwarf der Tausch-Bildschirm Fänge, die die Simulation als Gewinn bewertet hatte (14-mal, auch auf der Liga-Karte). Jetzt folgt er ihrem Plan. `chal17a/b`: **12 von 18 (67 %)**.
  - **Änderung 14 (D-056):** Bei gleichem Level gab der Plan dreimal den Carry frei. Jetzt ersetzt ein Fang nie den Carry. `chal18a/b`: **11 von 18 (61 %)**, der Carry wurde nie mehr abgegeben. Mit `chal17` zusammen 23 von 36 (64 %).
  - **Änderung 15 (D-057):** Tausche nach Legendär- und Shiny-Knoten (12-mal in `chal18`) folgten noch der alten Regel „schwächstes Mitglied“. Jetzt simuliert der Tausch-Bildschirm jede Wahl selbst. `chal19a/b`: 10 von 19 (53 %, Zufall im Rahmen). Die Simulation wich nur 3-mal ab, weil alle Optionen ohne Champion-Anteil gleichauf lagen.
  - **Änderung 16 (D-058):** Fang, Tausch und Relikte zählen die Chance auf den vollen Liga-Sieg (Gewicht 0,5), nicht nur den Anteil gewonnener Kämpfe. Bisher ging der Champion mit höchstens 0,05 ein. `chal20a/b`: 8 von 17 (47 %), 4 der 9 Niederlagen gegen Troy (Hoenn). Die Änderung änderte nur 4 Entscheidungen, den Rückgang erklärt sie nicht. `chal17` bis `chal20`: 41 von 71 (58 %).
- 2026-11-27/28 · Spielstärke Challenge, Änderungen 2–11 (D-043 bis D-052), Messungen `chal4`–`chal14`:
  - D-043 Liga-Kette ab dem aktuellen Gegner, erster Sieg. D-044 Liga als Bewertungsziel. D-045 Mega-Steine schützen. D-046/D-047 Teamaufbau auf der Route (korrigiert). D-048 Liga-Projektion gemessen (ohne Nutzen).
  - Recherche der Meta (STRATEGY.md): Carry plus Typ-Stapel, Level als wichtigste Ressource.
  - D-049 Carry-Bauweise: Slakoth 3 von 8, Mega-Mewtu 1 von 8. D-050 Starter automatisch nach Carry-Potenzial der Endform: Arena 4 von 8, Tages-Challenge Geist 5 von 8. D-051 Carry-Items und Typ-Relikte je Team: 7 von 16 (Schwankung).
  - Starter-Vergleich Arena (`chal13`): Regigigas 4 von 8, Giratina 2 von 8, beide ohne frühe Niederlage. Slakoth: 10 von 24, 6 frühe.
  - D-052 Frühphase in der Starterwahl → Regigigas: `chal14a/b` 10 von 18 (56 %), 0 frühe Niederlagen, Spielversion 3.9 ohne Probleme.
- 2026-11-27 · Challenge-Fokus (D-040 bis D-042):
  - Baseline `chal1`: 8 Arenen mit simulierten 100 %, dann Niederlage in der Liga. Änderung 1 (Fänge nach Stärke der Art bei gesättigter Simulation), gemessen in `chal3`: stärkere Teams, Ergebnis unverändert (Liga).
  - Run-Logs enthalten Relikte, Challenge-Art und Ordensstufe sowie den Trace für die Relikt- und Starterwahl.
  - Overlay und Einstellungen auf die Challenge zugeschnitten (D-041): Run-Karte mit Etappen-Leiste, Boss und Chance, nur Challenge-Einstellungen, iPhone unten angedockt. 463 Unit- und 52 E2E-Tests grün.
  - Live-Funde behoben: Attacken-Lehrer ohne lernfähiges Mitglied, Bildschirm „Neues Pokémon!“ (Legendären-Knoten).
  - Altes Strategist-Skript v0.27 geprüft (vom Nutzer, nicht eingecheckt): Fund D-042 (Poké-Mart-Knoten verkauft Items, falscher Typname) behoben. Die Exploit-Teile (Zufall sichern und zurücksetzen, Neuwürfeln, Reset-Tricks) verstoßen gegen R-145, R-147 und R-239 und werden nicht übernommen. Item-Träger nach physisch/speziell und Trait-Zählung deckt der Bot schon ab (`items.ts`, `computeTraitTiers`).
- 2026-11-27 · P3c „Not-Aus, unerwartete Fehler, Speicherprobleme“ (D-039): umgesetzt, Gesamt-Review bestanden.
  - Review „mit Korrekturen“: 0 kritische und 2 wichtige Funde (Schritt plus Start handelte doppelt, eine Nutzerpause wurde zu `failing`), dazu 4 hochgestufte kleine Funde, alle behoben. Die restlichen kleinen Funde stehen unter „Vorbefunde aus dem Gesamt-Review P3c“.
  - Not-Aus (R-011), globale Fehler-Handler (R-200) und Speicherhinweise (R-259) sind mit Unit- und E2E-Tests belegt, die E2E-Tests zusätzlich mit Mutationsproben. 439 Unit-Tests, 52 E2E-Tests bestanden, 3 gewollt übersprungen.
  - Spec `docs/superpowers/specs/2026-11-27-p3c-not-aus-fehler-speicher-design.md`, Plan `docs/superpowers/plans/2026-11-27-p3c-not-aus-fehler-speicher.md`.
- 2026-11-26 · Session 1, P3a und P3b:
  - **P3a „Kämpfe ohne Hänger“: umgesetzt und live belegt.**
    - Ergebnis: Der Bot klickt nur noch bedienbare Ziele, die Kampfsignatur enthält den KP-Fortschritt, dazu kommt ein Watchdog.
    - Live-Lauf vom 2026-11-26: 10 min ohne Hänger, bis zu 7 Orden, 6 Runs.
    - Gesamt-Review (frischer Reviewer): Urteil „mit Korrekturen“, keine kritischen Funde, alle wichtigen Funde behoben:
      - Der Watchdog startet nach Zeitlücken neu und meldet `stalled` nur nach einem Neueinlesen.
      - Zwei Prüfschwerpunkte sind jetzt getestet und mit Mutationsproben belegt.
      - Die Wirkungsprüfung hängt nicht mehr, wenn eine Prüfung wirft.
    - 345 Unit-Tests grün. Die kleineren Funde stehen unten unter „Vorbefunde aus dem Gesamt-Review P3a“.
  - **P3b „Run-Logs, Live-Urteil, MAIN-Welt-Fehler“: umgesetzt, live belegt, Gesamt-Review bestanden (D-038).**
    - Gesamt-Review: Urteil „mit Korrekturen“, 0 kritische und 4 wichtige Funde, alle behoben. Dazu 2 hochgestufte kleine Funde und einer nebenbei:
      - Bossname nur für dieselbe Karte bzw. Top-4-Stufe.
      - Wiederholte Fehler zählen je Run.
      - Pausenzeit ist keine Verweildauer.
      - Zeitstempel vorgemerkter Fehler.
      - Abbruchgrund bei einer Pause am Ende.
      - Ein Recorder-Fehler hält den Bot nie an.
    - Kleinere Funde siehe „Vorbefunde aus dem Gesamt-Review P3b“.
    - Spec `docs/superpowers/specs/2026-11-26-p3b-run-logs-design.md`, Plan `docs/superpowers/plans/2026-11-26-p3b-run-logs.md`, 8 Tasks inline mit TDD.
    - **Run-Logs nach D-005:**
      - Jede Entscheidung mit Zustand, Optionen und Scores (Karte, Fang, Item, Starter), Wahl, Begründung, Konfidenz und Ergebnis.
      - Zusammenfassung je Run mit Ergebnis, Fortschritt, Todesursache, Kampfdauern und Fehlern.
      - Export über das Overlay. Übernahme mit `npm run runs:import` nach dem Geheimnis-Scan.
    - **Pausen mit Art, MAIN-Welt-Fehler im Log, Live-Urteil mit Budgets je Bildschirm und Nachlauf.**
    - **Live 2026-11-26:**
      - Lauf 1: Urteil leer, 197 Fortschrittsereignisse, 6 Runs bis 5 Orden. Dabei gefunden: `boss: null`, behoben.
      - Lauf 2: Urteil leer, 207 Fortschrittsereignisse, 5 Runs bis 6 Orden.
      - Die 5 Runs aus Lauf 2 liegen unter `runs/`.
    - 411 Unit-Tests, 44 E2E-Tests bestanden, 3 gewollt übersprungen.
- 2026-11-26 · Session 1: **Phase 2 abgeschlossen, Review-Tor bestanden.**
  - requirements-reviewer: bestanden in Runde 7, nach 6 Runden mit Funden; ui- und strategy-reviewer: nicht anwendbar, ihre Vorbefunde siehe oben.
  - Ergebnis: verlässliche Build-Pipeline mit automatischen Checks für Userscript-API, Metadaten, ES2020/Safari 15, Artefakte, Import-Grenzen und stille Fehler (inkl. typbewusster Regeln, Bedrohungsmodell D-036), außerdem `check:docs` und Hook mit Branch-Warnung und vollständiger Kurzform.
  - Stand: `vitest` 308/308, E2E 35 bestanden und 3 übersprungen. Aktuelle Phase ist jetzt **P3**.
- 2026-11-26 · Session 1, P2:
  - **Tasks 1–9** nach `docs/superpowers/plans/2026-11-25-phase2-geruest-build.md`, mit Gesamt-Review (frischer Reviewer: 0 Critical, 6 Important behoben).
  - Ergebnis: `noteError` und ESLint-Regel gegen stille Fehler, Import-Grenzen, Userscript nur mit der GM-Schnittmenge und Fallback `pkbot.*`, `@grant` aus der Nutzung, Update-URLs, lesbare ES2020-Bridge, Bundle-Check (Syntax, Safari 15), `check:userscript`, `check:docs`, Branch-Warnung im Hook, E2E auf allen Viewports aus UI.md, Live-Urteil mit Stillstandserkennung, USERSCRIPT_API.md, CHANGELOG.
  - Entscheidungen D-031 bis D-034, neue R-252 und R-253.
- 2026-11-25 · Session 1: **Phase 1 abgeschlossen, Review-Tor bestanden** (requirements-reviewer Runde 3: bestanden; ui- und strategy-reviewer: nicht anwendbar, Vorbefunde siehe oben). Ergebnis: Sim-Seeds aus dem sichtbaren Zustand (R-248), Actor-Guard (R-147), WebKit in der Cloud (R-065), Aufklärung im Spielcode und in den Wikis (GAME_RECON §11 bis §13), Bestandsaufnahme aller 251 R-IDs (Prüfprotokolle in `docs/superpowers/audits/`), Zielwert (D-027). Aktuelle Phase ist jetzt **P2**.
- 2026-11-25 · Session 1: Review-Tor P1, Runde 1. ui-reviewer und strategy-reviewer: „nicht anwendbar“, ihre Vorbefunde stehen oben. requirements-reviewer: nicht bestanden wegen Doku-Nacharbeit, alles eingearbeitet: R-016, R-244 und R-248 mit durchgestrichener alter Fassung, R-036 und R-064 nachgebessert (pokelike-guide.fr gerendert), PLAN.md P1/P3 konsistent, GAME_RECON §7 und §10.5 markiert. **Korrektur der Hänger-Diagnose:** Der Kampf lief noch, SKIP war gesperrt. E2E auf HEAD `4d35525`: 17 bestanden, 1 gewollt übersprungen. Neu sind R-250 (kalibrierte Prognosen) und R-251 (Notbremse).
- 2026-11-25 · Session 1, P1 Tasks 4–7: Bestandsaufnahme vollständig (4 Prüfprotokolle in `docs/superpowers/audits/`, alle 249 R-Zeilen mit Status und Fundstelle). GAME_RECON bereinigt, mit gebündelten offenen Fragen (§13) und Wiki-Unterseiten (§11). Zielwert in D-027, R-020 nach P7 (D-028), Restlücken nach P3 (D-029). Live-Lauf 2 zeigt einen reproduzierbaren Hänger am Kampfende (§12.8), Ursache wahrscheinlich ein ausgegrauter Knopf, der als klickbar gilt.
- 2026-11-25 · Session 1, P1 Task 6 (Teil): Bestandsaufnahme durch 3 requirements-reviewer für E/F/H/N, G/J und I/K/L/M/O/P/Z. 151 R-Zeilen haben jetzt Status, Fundstelle und Lücke, die Prüfprotokolle liegen in `docs/superpowers/audits/`. Neu ist **R-249**: kein `await` unter dem Simulations-Seed. Der Guard sperrt zusätzlich Teilen, Shop/Vitamine und App-Installation (Tests 111/111).
- 2026-11-25 · Session 1, P1 Task 3: WebKit läuft in der Cloud (R-065 ✅). Die volle E2E-Suite ergab 17 bestanden und 1 gewollt übersprungen. Das Setup-Skript der Umgebung installiert künftig Abhängigkeiten und WebKit (D-026, R-016 🟡, in einer frischen Session bestätigen).
- 2026-11-25 · Session 1, P1 Task 2: Actor-Guard gegen Reset Run, Account und Taste R (`guard.ts`, R-147 🟡). Der Bot pausiert, statt es erneut zu versuchen. Tests 109/109, Chromium-E2E 12/12.
- 2026-11-25 · Session 1, P1 Task 1: Die Simulations-Seeds kommen jetzt aus dem sichtbaren Zustand (`sim-seed.ts`), nicht mehr aus dem echten Spielzufall (R-248 ✅, R-239 🟡). Die Kommentare in `simulator.ts` und `page-bridge.ts` sind korrigiert. Tests 102/102 grün, Lint und Build ebenfalls.
- 2026-11-25 · Session 1: **Git-Verlauf bereinigt** (D-024): private Autor-Adresse ersetzt, Spielstand-Datei aus dem Verlauf entfernt, `main` und Session-Branch per `--force-with-lease` neu gesetzt, Tree unverändert. Die Commit-Hashes in den Docs sind angepasst. Das Löschen des alten Branches lehnt der Proxy ab (403), das übernimmt der Nutzer.
- 2026-11-25 · Session 1: Delegierte Entscheidungen (D-023): Pokédollar bleibt streng, Verlauf wird bereinigt, alter Branch wird gelöscht.
- 2026-11-25 · Session 1: **Phase 0 abgeschlossen, Review-Tor bestanden (R-243).** Runde 3 lief erstmals mit echten Agententypen (R-022 ✅). requirements-reviewer: „bestanden“, B1 bis B5 behoben. ui-reviewer und strategy-reviewer: „für P0 nicht anwendbar“, ihre Vorbefunde stehen oben. Aktuelle Phase ist jetzt P1.
- 2026-11-25 · Session 1: Review-Tor P0, Runde 2: 6 Blocker und 14 Hinweise eingearbeitet (`fd3422f`). Dazu gehören die Abspaltung von R-244 (D-022), das Urteil in R-209, die Simulations-Ausnahme in D-018, das wiederhergestellte Run-Menü samt Taste R in GAME_RECON §10.6 und die neuen Punkte R-244 bis R-248.
- 2026-11-25 · Session 1: **Vorgänger-Branch `claude/pokelike-bot-extension-skalzp` übernommen** (Merge, D-016), nachdem der requirements-reviewer ihn gefunden hatte. Vorher geprüft: `npm ci`, `tsc` mit 0 Fehlern, `vitest` 98/98 grün, `npm run build` mit beiden Zielen. Docs zusammengeführt (GAME_RECON §1–9 vom Vorgänger plus §10, UI.md, README, CLAUDE.md). Die alten Anforderungen R1–R6 stehen als R-233 bis R-242 in REQUIREMENTS, die Review-Funde als R-220 bis R-232. Neue Entscheidungen D-016 bis D-021. Den Spielstand habe ich auf ein anonymisiertes Run-Beispiel reduziert, der volle Stand liegt nur privat (D-013).
- 2026-11-25 · Session 1: Repo-Sicherheitsscan über **alle Refs** (237 Blobs), mit `detect-secrets` und Regex: keine Secrets. Personendaten nur in den Commit-Metadaten (`c8c13a8`), dazu der Spielverlauf in `ad723db` (R-209).
- 2026-11-25 · Session 1: Review von Phase 0 durch den requirements-reviewer, als allgemeiner Subagent mit dessen Anweisungen. Er hat 10 Lücken, 2 unberechtigte ✅ und den übersehenen Branch gefunden. Alles ist eingearbeitet.
- 2026-11-25 · Session 1: Hauptauftrag wörtlich in `docs/AUFTRAG.md` gesichert und vollständig zerlegt (R-028 bis R-219, Phasen-Tags, Zuordnungstabelle). PLAN.md in P0 bis P7 (D-014). Hook mit Phasenfilter (D-015).
- 2026-11-25 · Session 1: Spielstand des Nutzers analysiert und bereinigt (D-013).
- 2026-11-25 · Session 1 (Einrichtung): CLAUDE.md, Gedächtnis-Dateien, `.claude/settings.json` mit beiden Plugins und SessionStart-Hook, drei Reviewer-Subagenten. Push nach `main` funktioniert (R-024).

---

## Übernommen aus dem Vorgänger-Branch (wörtlich, Stand 2026-11-25 09:34 UTC)
_Verweise wie (R4.2) beziehen sich auf die alten IDs, die Zuordnung zu den neuen R-IDs steht in der Tabelle am Ende von REQUIREMENTS.md. Diese Liste ist Material für die Bestandsaufnahme in Phase 1._

### Erledigt

- Recon aller Bildschirme, Fixtures, Versionserkennung v3.8 (R3.6, R3.5): `docs/GAME_RECON.md`.
- Gerüst, Core, Overlay, Chrome- und Userscript-Ziel, Unit- und E2E-Tests, README (R2, R3, R6).
- Simulation mit der Kampf-Engine des Spiels für Route, Bossreihenfolge, Fang und Top 4 (`docs/STRATEGY.md`).
- Story: **erster bestätigter Champion-Sieg** (Commit 07f98ec; Varianten-Messungen in `docs/STRATEGY.md`) (R4.1).
- Challenges: Navigation, Orden-Stufe, PC-Starter, Relikte; die Simulation berücksichtigt Traits (ce01aac) (R4.2).
- Relikte werden per Simulation gewählt: Angebot und Austausch nach simulierten Boss-Chancen mit den Hooks aus
  `PASSIVE_ITEM_POOL`, mit Heuristik als Fallback (8f6590d) (R4.4).
- Challenge-Starter vorab wählbar: Dropdown im Overlay mit dem PC aus dem Spielstand (nur gelesen) bzw. Dex-Nr. auf der
  Optionsseite. Gewählt wird das stärkste Exemplar der Art (8f6590d) (R4.3).
- 2026-11-25: **Erster Sieg in einer Arena-Challenge** im Live-Test (Donnerorden, Mega Mewtwo Y, 6 Relikte, 6:52 min).
- 2026-11-25: Der Bildschirm „Stufe geschafft“ (`endless-stage-complete`) ist automatisiert: Sieg zählen, dann zurück
  zu den Challenges (Tower: nächste Stufe).

### Offen / nächste Schritte

- Relikt-Simulation ist gesättigt, wenn die Boss-Chance schon bei 100 % liegt; dann braucht es ein feineres Maß
  (z. B. übrige HP oder spätere Bosse). Im Austausch-Dialog griff im Live-Test noch die Heuristik.
- Ein Carry-Pokémon trägt das Team (Mega Mewtwo); den Rest des Teams stärken und das Finale vorbereiten (R4.2).
- Augments erkennen und automatisieren, sobald sie live auftauchen (R4.2).
- Tages- und Wochen-Challenge live prüfen (R4.2).
- Live prüfen, ob der Knopf nach dem Challenge-Sieg (`#btn-stage-home`) zurück zur Challenge-Auswahl führt.
