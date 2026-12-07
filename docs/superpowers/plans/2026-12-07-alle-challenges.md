# Alle Challenges (Änderung 30) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In diesem Projekt: inline mit TDD (CLAUDE.md), Review am Ende.

**Goal:** Der Bot spielt die Wochen-Challenge samt Botogels Bescherung und plant im Modus „Automatisch (alle)“ Tages-Challenge, Woche und Arena. Den Endlos-Modus lässt er bewusst aus.

**Architecture:**
- Reine Entscheidungsfunktionen in `src/core/strategy` (`plan.ts`, `weekly.ts`, `gift.ts`) bekommen DOM-Daten und Bridge-Daten als Eingabe.
- Die Bridge liefert nur gelesene Spieldaten (`challengeInfo`) und simuliert Geschenke wie den Tausch (`simulateGifts`, eigene Seeds, Zustand wiederhergestellt).
- `bot.ts` hängt die Daten an den `GameState` und zählt die Versuche am echten Run-Start, wie bei der Leiter.

**Tech Stack:** TypeScript, Vitest (jsdom), Playwright (E2E, Live).

**Spec:** `docs/superpowers/specs/2026-12-07-alle-challenges-design.md` (D-078, R-270 bis R-275)

## Global Constraints
- Nie Pokédollar ausgeben (R-237). Kein Klick auf `.weekly-gift-btn`, `.mega-token-buy` oder Shop-Elemente.
- Kein Schreiben in Spielschlüssel. Kein Aufruf von `loadBuffsIntoPokemon`, `__pkl_chk` (D-057), `applyGift`, `pickGiftOption` oder `giftGetDelibird`. In der Simulation wird nur auf Kopien gearbeitet.
- Erkennung nur über IDs und Attribute (`data-sub`, `data-gift`, `.type-badge.type-<typ>`), nie über Texte (8 Sprachen, D-020).
- Unbekanntes führt zur Pause, nie zum Raten (R-010): ein unbekanntes `data-gift`, unbekannte Wochen-Bildschirme.
- Versuchsgrenzen: Tages-Challenge höchstens **3** pro Tag, Wochen-Teilstufe höchstens **4** pro Teilstufe und Woche.
- Nicht unterstützte Merkmale einer Teilstufe: `soulLink`, `slParallel`, `slPartner`, `slSolo`, `deck`, `spEndless`.
- Geschenk-Wertung wie beim Tausch: `aktuelle Kette + 0,6 × nächste Kette + Liga-Anteil` (`leagueTerm`).
- Rangfolge ohne Bridge: `transform > get > attack > levels3 > item > retype > levels1 > shiny > aurora`.

## Review Focus
1. **Tageswechsel während eines laufenden Runs:** Der Versuchszähler gehört zum Starttag. Der neue Tag beginnt mit 0 Versuchen. Test in Task 4.
2. **Woche wechselt (neue `id`):** Die Zähler der alten Woche verfallen. Test in Task 4.
3. **Ohne Bridge im Modus „Automatisch“:** Die Tages-Challenge geht weiter über das DOM (`#chal-daily` ohne `--done`). Die Woche wird übersprungen, weil ihre Merkmale unbekannt sind. Test in Task 4.
4. **Typwahl zeigt Typen, die die Simulation nicht kennt:** Dann gilt die erste Karte, nicht die Pause, denn alle drei sind gültige Spieloptionen. Test in Task 6.
5. **Botogel-Wahl mit mehr Karten als erwartet:** `targetIndex` liegt außerhalb der Karten. Dann gilt Karte 0. Test in Task 6.

---

### Task 1: Einstellung „Automatisch (alle)“ und Umstellung (R-272)

**Files:**
- Modify: `src/core/settings.ts`, `src/ui/settings-form.ts` (Auswahl Challenge, Orden-Stufe auch bei `auto` aktiv)
- Test: `tests/unit/settings.test.ts`

**Interfaces:**
- Produces: `BotSettings.chalKind: 'auto' | 'arena' | 'daily' | 'weekly'`, `BotSettings.settingsVersion: number` (aktuell `2`), `DEFAULT_SETTINGS.chalKind === 'auto'`.

- [ ] Step 1: Tests schreiben:
  - `normalizeSettings({chalKind:'arena'})` ergibt `chalKind 'auto'` und `settingsVersion 2`, weil ohne Version die alte Voreinstellung gilt.
  - `normalizeSettings({chalKind:'arena', settingsVersion:2})` bleibt `'arena'`.
  - `normalizeSettings({chalKind:'daily'})` bleibt `'daily'`.
  - Ein unbekannter Wert ergibt `'auto'`.
  - Das Formular hat die Option `auto` mit dem Text „Automatisch (alle)“.
- [ ] Step 2: Die Tests laufen rot.
- [ ] Step 3: Umsetzen. `settingsVersion` steht in den Defaults. Die Umstellung läuft nur, wenn `raw.settingsVersion` fehlt oder kleiner als 2 ist.
- [ ] Step 4: Die Tests laufen grün, der volle Unit-Lauf auch. Danach committen.

### Task 2: Bildschirme `gift` und `endless-menu`, Pause im Endlos-Menü (R-271, R-274)

**Files:**
- Modify: `src/core/types.ts` (`ScreenKind` + `'gift' | 'endless-menu'`), `src/core/screens/detector.ts` (`'gift-screen'`, `'endless-mode-select'`), `src/core/strategy/engine.ts` (case `'endless-menu'` → pause, cause `'unsupported'`, why `endless mode is never played automatically (D-078)`)
- Create fixtures (sanitized): `tests/fixtures/gift-options.html`, `gift-types.html`, `gift-birds.html` (from the live recon; bird picker: a team of 2 Delibirds), `weekly-delibird.html`, `endless-menu.html`
- Test: `tests/unit/challenges-all.test.ts`

- [ ] Step 1: Tests schreiben. `detectScreen(loadFixture('gift-options')).kind === 'gift'`, `endless-menu` → `'endless-menu'`, `decide(...)` dort → `{kind:'pause', cause:'unsupported'}`.
- [ ] Step 2: Rot. Step 3: umsetzen. Step 4: grün. Fixtures auf Personendaten prüfen (Name, Token), dann committen.

### Task 3: Bridge `challengeInfo` (R-270, R-272, R-273)

**Files:**
- Modify: `src/core/bridge/protocol.ts` (`'challengeInfo'`), `src/core/bridge/page-bridge.ts`
- Create: `src/core/bridge/challenge-info.ts`
- Test: `tests/unit/challenge-info.test.ts`

**Interfaces:**
- Produces:
  - `interface WeeklySubInfo { id: string; optional: boolean; cleared: boolean; flags: string[]; reward: number | null; repeat: number | null }`
  - `interface ChallengeInfo { daily: { type: string; done: boolean } | null; weekly: { id: string; seq: number; beaten: boolean; giftClaimable: boolean; giftAmount: number; subs: WeeklySubInfo[] } | null }`
  - `readChallengeInfo(g: GameGlobals): ChallengeInfo` mit `GameGlobals` = die gelesenen Spielfunktionen (`getDailyChallengeType`, `isDailyChallengeCleared`, `getCurrentWeeklyChallenge`, `isWeeklySubCleared`, `isWeeklyBeaten`, `weeklyGiftClaimable`). Das ist testbar mit Fakes.
  - `subFlags(sub)` sind die Schlüssel mit wahrem Wert ohne `id, name, tier, portrait, levelMult, reward, repeat, optional, desc, presents, starter`.

- [ ] Steps: Test mit Fake-Globals (Bescherung: 1 Teilstufe, Merkmale `['delibird']`, Geschenk 500 abholbar). Rot, umsetzen, grün, committen. Fehlende Funktionen ergeben `null`, nie eine Ausnahme.

### Task 4: Plan „Automatisch“ (R-272)

**Files:**
- Create: `src/core/strategy/plan.ts`
- Modify: `src/core/types.ts` (`GameState.challengePlan?: PlanDecision | null`), `src/core/strategy/engine.ts` (`challenge-select`), `src/core/bot.ts` (Info lesen, Versuche zählen, `pkbot.challengePlan`)
- Test: `tests/unit/plan.test.ts`

**Interfaces:**
- Produces:
  - `interface PlanTries { day: string; daily: number; week: string | null; subs: Record<string, number> }`
  - `normalizePlanTries(v: unknown, day: string, week: string | null): PlanTries` setzt die Zähler bei neuem Tag oder neuer Woche zurück.
  - `notePlanStart(t: PlanTries, d: PlanDecision): PlanTries`
  - `interface PlanDecision { kind: 'daily' | 'weekly' | 'arena'; sub?: string; why: string }`
  - `nextChallenge(info: ChallengeInfo | null, dom: { dailyOffered: boolean; dailyDone: boolean; weeklyOffered: boolean }, tries: PlanTries): PlanDecision`
  - `weeklySupported(sub: WeeklySubInfo): boolean` (für Task 5)
  - `DAILY_MAX_TRIES = 3`, `WEEKLY_MAX_TRIES = 4`, `UNSUPPORTED_WEEKLY_FLAGS`
- Regeln:
  - Tages-Challenge, wenn angeboten, nicht erledigt und weniger als 3 Versuche heute.
  - Sonst die erste offene Pflicht-Teilstufe, die unterstützt ist und weniger als 4 Versuche hat.
  - Sonst die Arena.
- Engine (`challenge-select`, `chalKind 'auto'`):
  - Klick auf `#chal-daily`, `#chal-weekly` oder `#chal-intro` nach `state.challengePlan`.
  - Ohne Plan die Arena.
  - Die Begründung nennt den Grund, etwa `plan: daily challenge Grass, 2,000 ₽ first clear (D-078)`.
- Bot:
  - Bei `challenge-select` und `chalKind 'auto'`: `challengeInfo` fragen (Timeout 3 s, ein Fehler gilt als `null`) und den Plan berechnen.
  - Nach dem Klick merkt er sich `planStart`. Am nächsten Bildschirm `passive` oder `starter` zählt er den Versuch (wie `ladderPlay`) und speichert ihn unter `pkbot.challengePlan`.
- Die Arena-Logik gilt für `'auto'` wie für `'arena'`. Dafür gibt es den Helfer `arenaKind(k) = k === 'arena' || k === 'auto'` an allen vier Stellen mit `chalKind === 'arena'`. Davon ausgenommen ist `settings-form`, dort zählt nur „Orden-Stufe aktiv“.

- [ ] Step 1: Tests schreiben:
  - Reihenfolge: Tag, dann Woche, dann Arena.
  - Grenzen 3 und 4.
  - Tageswechsel und Wochenwechsel setzen zurück (Review Focus 1, 2).
  - Ohne Info läuft die Tages-Challenge per DOM, die Woche wird übersprungen (Review Focus 3).
  - Eine nicht unterstützte Teilstufe (`deck`) wird übersprungen.
  - Engine-Klicks im Modus `auto`.
  - Bot zählt einen Versuch erst am `passive`-Bildschirm, einen doppelten Klick nur einmal.
- [ ] Step 2: Rot. Step 3: umsetzen. Step 4: grün, volle Unit-Tests, committen.

### Task 5: Wochen-Teilstufe wählen (R-270)

**Files:**
- Create: `src/core/strategy/weekly.ts`
- Modify: `src/core/strategy/engine.ts` (`challenge-level`: wenn `#weekly-select .weekly-sub[data-sub]` existiert, dann gilt die Wochenlogik vor der Orden-Logik), `src/core/types.ts` (`GameState.challengeInfo?: ChallengeInfo | null`), `src/core/bot.ts` (`challengeInfo` auch am `weekly-select` lesen)
- Test: `tests/unit/challenges-all.test.ts`

**Interfaces:**
- Consumes: `weeklySupported` (Task 4), `ChallengeInfo` (Task 3)
- Produces: `chooseWeeklySub(dom: { id: string; done: boolean }[], info: ChallengeInfo['weekly'] | null, planned: string | null, manual: boolean): { sub: string | null; why: string; unsupported?: boolean }`
- Regeln:
  - Eine geplante Teilstufe hat Vorrang.
  - Sonst die erste offene Pflicht-Teilstufe, die unterstützt ist.
  - Sonst die erste unterstützte als Wiederholung.
  - Gibt es keine unterstützte, folgt bei manueller Wahl die Pause mit `unsupported`. Ohne Info gelten alle als unterstützt (manuell).
- Engine: Klick auf `#weekly-select .weekly-sub[data-sub="<id>"]`, nie auf `.weekly-gift-btn`.

- [ ] Steps:
  - Tests mit der Fixture `weekly-delibird`: offen ergibt `delivery`, erledigt (Klasse `done`) ergibt eine Wiederholung, eine `deck`-Woche ergibt bei manueller Wahl die Pause.
  - Prüfen, dass der Engine-Klick nie das Geschenk trifft.
  - Rot, umsetzen, grün, committen.

### Task 6: Geschenke wählen (R-271)

**Files:**
- Create: `src/core/strategy/gift.ts`, `src/core/bridge/gift-sim.ts`
- Modify: `src/core/bridge/simulator.ts` (`simulateGifts`, Wiederverwendung von `bossChain`, `arenaLeague`, `chainRate`, `projectTeam`, `towardLeague`, `leagueStats`, `leagueTerm`, Zustand wie bei `simulateSwap` sichern und prüfen), `protocol.ts`, `page-bridge.ts`, `engine.ts` (case `'gift'`), `bot.ts` (Sim beim Geschenk-Bildschirm, einmal pro `screen.signature`, gewähltes Ziel merken), `src/core/flags.ts` (`weeklyGiftSim: true`)
- Test: `tests/unit/gift.test.ts`

**Interfaces:**
- Produces:
  - `readGiftScreen(doc): { phase: 'options' | 'types' | 'birds'; kinds: string[]; types: string[]; cards: number }`.
    - Mit `data-gift` ist die Phase `options`.
    - Mit `.gift-types` ist sie `types`, der Typ kommt aus der ersten `.type-badge.type-<x>` als Spieltyp mit großem Anfangsbuchstaben.
    - Sonst ist sie `birds`.
  - `GIFT_RANK: readonly string[]` (Rangfolge aus den Global Constraints), `KNOWN_GIFTS = DELIBIRD_GIFTS` (9 Arten).
  - `interface GiftSimResult { options: { kind: string; value: number; targetIndex: number; uid: number | null; type?: string }[]; types?: { type: string; value: number }[]; restored: boolean }`
  - `chooseGift(screen, sim: GiftSimResult | null, memo: { kind: string; targetIndex: number; uid: number | null } | null): { index: number; why: string; memo?: {...} } | { pause: string }`
  - Bridge: `simulateGifts(req: { phase: 'options' | 'types'; kinds?: string[]; uid?: number; types?: string[]; n?: number }): Promise<GiftSimResult>`
- Varianten (nur Kopien):
  - `get`: Kopie des niedrigsten Botogels. Level auf `giftJoinLevel()` über `delibirdGiftLevels`, `heldItem null`, `isShiny false`, `types ['Ice','Flying']`, `_giftType null`, volle KP, neue negative `_uid`.
  - `levels3`: `delibirdGiftLevels(k, 3)`.
  - `levels1`: alle +1.
  - `attack`: `moveTier = min(2, (moveTier ?? 1) + 1)`.
  - `item`: `heldItem = {...delibirdFittingItem(k)}`.
  - `retype`: `types = [T,'Flying']`, `_giftType = T`, bei Phase `options` als Erwartungswert des Besten von 3 aus den erlaubten Typen (`giftTypeOk`), nur für das ranghöchste Ziel und mit `n = 8`.
  - `shiny`/`aurora`: Flag setzen.
  - `transform`: Wert `+Infinity` (fester Vorrang).
  - Ziel je Art ist das Botogel mit dem besten Wert, `targetIndex` in der Reihenfolge von `giftTargets(Art)`.
- Entscheidung:
  - **Optionen:** die Art mit dem höchsten Wert, ohne Sim die Rangfolge. Ein unbekanntes `data-gift` führt zur Pause.
  - **Botogel:** `memo.targetIndex`, außerhalb der Karten Karte 0 (Review Focus 5).
  - **Typen:** Sim mit `phase:'types', uid: memo.uid, types` ergibt den Besten. Unbekannte Typen oder keine Sim ergeben Karte 0 (Review Focus 4).

- [ ] Step 1: Tests schreiben:
  - `readGiftScreen` für die drei Fixtures.
  - `chooseGift` mit einem Sim-Ergebnis: höchster Wert, `transform` vor allem.
  - Rangfolge ohne Sim.
  - Unbekannte Art ergibt Pause.
  - Botogel- und Typwahl samt Review Focus 4 und 5.
  - Für `gift-sim.ts`: reine Helfer `expectedBestOf(values: number[], k: number): number` (exakter Erwartungswert des Maximums von k ohne Zurücklegen) und `giftVariant(team, kind, idx, deps)` mit Fake-`deps`.
- [ ] Step 2: Rot. Step 3: umsetzen. Step 4: grün, volle Unit-Tests, Build, committen.

### Task 7: Overlay-Zeile „Heute“ und Geschenk-Hinweis (R-273)

**Files:**
- Modify: `src/core/bot.ts` (`BotView.plan: { line: string; gift: number | null } | null`), `src/ui/overlay.ts` (Zeile `#pk-plan` im Schlüssel-Wert-Block, zwei feste Zeilen wie D-077), `tests/unit/overlay.test.ts`, `tests/e2e/userscript.spec.ts` (Viewport-Test der Zeile)
- Text:
  - „Tages-Challenge Pflanze (2.000 ₽)“ bzw. „Tages-Challenge erledigt“.
  - „Woche 0/1 · dann Arena“.
  - Bei abholbarem Geschenk eine zweite Zeile: „Wochen-Geschenk 500 ₽ selbst abholen“.
  - Typnamen auf Deutsch aus einer festen Tabelle der 18 Typen (die Oberfläche ist deutsch).

- [ ] Steps: Unit-Test (Text, keine Zeile ohne Plan), E2E auf 4 Viewports (passt, gleiche Farbe), rot, umsetzen, grün, UI-Review, committen.

### Task 8: Live, Abschluss-Bildschirme, Doku (R-270 bis R-275)

- [ ] `wk2`: Botogels Bescherung, 90 min, `LIVE_CHAL=weekly`.
  - Unbekannte Bildschirme (Nikolausgeschenke) aufzeichnen und als Fixture plus Handler nachziehen. Für den Handler gilt TDD wie oben. Das ergibt R-275.
  - Danach erneut laufen lassen.
- [ ] `auto1`: Plan „Automatisch“, 120 min, Spielstand vom 25.11.
  - Erwartet: Tages-Challenge (heute Pflanze), dann die Woche, dann die Arena.
  - `mvp.json` und Run-Exporte auswerten.
- [ ] Doku:
  - R-Zeilen mit Nachweis, D-078 Nachtrag, STRATEGY (Messungen), PROGRESS, CHANGELOG, README (Einstellung „Automatisch (alle)“).
  - Danach requirements-, ui- und strategy-reviewer parallel, Funde beheben, committen und pushen.
