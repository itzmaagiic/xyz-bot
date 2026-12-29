# Entscheidungen

Format: **D-NNN – Titel** (Datum) · Entscheidung · Begründung · ggf. Folgen. Neue Entscheidungen kommen unten dazu. Überholte bleiben stehen und werden mit Verweis auf die neue Entscheidung als „ersetzt durch D-…“ markiert.

---

**D-001 – Plugins nur über `enabledPlugins`, ohne `extraKnownMarketplaces`** (2026-11-25)
- Entscheidung: `.claude/settings.json` enthält `"enabledPlugins": {"superpowers@claude-plugins-official": true, "frontend-design@claude-plugins-official": true}`. Es gibt keinen Eintrag in `extraKnownMarketplaces`.
- Begründung (code.claude.com/docs): `enabledPlugins` ist laut *settings-reference* ein „object mapping `plugin-name@marketplace-name` to a Boolean“. Den offiziellen Marktplatz `claude-plugins-official` (Repo `anthropics/claude-plugins-official`) fügt Claude Code laut *plugins/anthropic-marketplaces* „by default … for you“ hinzu, ihn zu deklarieren ist also unnötig. In Cloud-Sessions werden Marktplätze aus `extraKnownMarketplaces` ohnehin nicht hinzugefügt. Die Plugins kommen dort aus dem claude.ai-Konto (claude.ai/customize/plugins), wo der Nutzer sie bereits eingetragen hat.
- Folgen: Lokal (CLI) aktiviert die Projekt-Einstellung die Plugins, sobald dem Ordner vertraut wird. Installiert werden müssen sie einmal pro Rechner (`claude plugin install <name>@claude-plugins-official --scope project`).

**D-002 – SessionStart-Hook als abhängigkeitsfreies, read-only Bash-Skript** (2026-11-25) · *erweitert durch D-015 (Phasenfilter, Budget)*
- Entscheidung: `.claude/hooks/session-start.sh` ohne `matcher`. Er läuft also bei startup, resume, clear, compact und fork. Er gibt den Git-Stand, PROGRESS.md (von „Erledigt“ nur die 3 neuesten Einträge, ohne den wörtlichen Vorgänger-Anhang), Blocker-Zeilen (`> ⚠️`), die IDs aller ❌/🟡-Punkte je Phase und die Kurzform der aktuellen Phase aus (Stand nach D-015). Die Ausgabe ist auf 9.000 Bytes begrenzt.
- Begründung: Plain-stdout von SessionStart landet laut Doku im Kontext und wird bei 10.000 Zeichen gekappt. Auch nach `compact` soll der Stand wieder im Kontext stehen. Bash und awk gibt es überall, in der Cloud wie lokal. Der Hook ändert nichts, damit er nie Gedächtnisdateien beschädigt.
- Folgen: Kommen Abhängigkeiten dazu, ergänzt **Phase 2** eine idempotente Installation im selben Skript (R-016). *Ersetzt durch D-026: Die Installation läuft im Setup-Skript der Umgebung, der Hook bleibt read-only.*

**D-003 – Kein Safari/Xcode. Playwright + Chromium, iPhone per Geräteemulation** (2026-11-25) · ⚠️ *teilweise ersetzt durch D-011 (WebKit kommt dazu)*
- Entscheidung: Für Tests, Screenshots und echte Runs nutzen wir Playwright mit dem vorinstallierten Chromium. iPhone-Ansichten entstehen über Geräteemulation, Gerätewahl nach D-011 und `docs/UI.md`. Ursprünglich standen hier `iPhone 15 Pro` und `iPhone SE`. Das ist überholt, denn `iPhone SE` hat in Playwright 320×568.
- Begründung: Der Nutzer hat die Safari-Web-Extension und Xcode verworfen. Safari bleibt Ziel, aber nur über die iOS-App „Userscripts“ (R-014, R-034). In der Cloud ist Chromium vorinstalliert, und `playwright install` ist dort unerwünscht. pokelike.xyz lädt headless in Chromium auf Desktop und iPhone-Viewport fehlerfrei (geprüft am 2026-11-25).
- Folgen: Die Emulation bildet Viewport, DPR, Touch und User-Agent ab, aber nicht die Eigenheiten der WebKit-Engine. Echte Safari-Besonderheiten bleiben ein Restrisiko (siehe PROGRESS.md, bekannte Probleme).

**D-004 – Verzeichnis-Konventionen (vorläufig)** (2026-11-25) · ⚠️ *ersetzt durch D-012*
- Entscheidung: `src/` Code · `tests/` Tests · `screenshots/<bereich>/<zustand>--<desktop|iphone|iphone-se>.png` · `runs/<YYYY-MM-DD>-<run-id>/` mit `decisions.jsonl`, `summary.json` und Screenshots bei Auffälligkeiten.
- Begründung: ui-reviewer und strategy-reviewer brauchen feste Fundorte. Kann in Phase 2 angepasst werden, dann ist auch die Agent-Beschreibung zu ändern.

**D-005 – Format der Run-Logs (vorläufig, Ablage nach D-012)** (2026-11-25)
- Entscheidung: `decisions.jsonl` mit einer Zeile pro Entscheidung und den Feldern `ts`, `run_id`, `step`, `game_version`, `screen`, `state` (kompakte Zusammenfassung: Team mit HP, Level, Typen; Items; Gegner; Map-Position), `options` (alle verfügbaren Optionen), `scores` (Bewertung je Option, aufgeschlüsselt nach Faktoren), `chosen`, `reason` (Begründung in Klartext), `confidence`, `profile`, `mode` und `outcome` (falls bekannt). Ergänzt am 2026-11-25 um `scores`, `profile` und `mode`, weil HA §3 „Bewertungen“ verlangt. Bereinigt nach R-148. Im Bot liegen die Logs als Ringpuffer (R-091). Echte Runs aus E2E-Tests werden nach `runs/` exportiert. Dazu `summary.json` je Run (R-009).
- Begründung: Der strategy-reviewer kann eine Entscheidung nur bewerten, wenn die Alternativen und die Begründung zum Zeitpunkt der Entscheidung bekannt sind.

**D-006 – Superpowers-Workflow an die Projektregeln angepasst** (2026-11-25)
- Entscheidung: Brainstorming-Fragen beantwortet Claude selbst als Product Owner. Als Design-Freigabe gelten eigenes Review plus ein DECISIONS-Eintrag. Pläne nennen R-IDs. Die Ausführung erfolgt per subagent-driven-development, ohne Rückfrage. Keine Git-Worktrees. Statt des Menüs aus finishing-a-development-branch gilt die Git-Regel aus CLAUDE.md.
- Begründung: Der Nutzer will nur bei echter Blockade gefragt werden. Die Nutzeranweisungen in CLAUDE.md haben laut Superpowers selbst Vorrang vor den Skills. Der Cloud-Container ist ohnehin isoliert.

**D-007 – Reviewer-Subagenten sind read-only und nutzen das Session-Modell** (2026-11-25)
- Entscheidung: Die drei Reviewer bekommen nur `Read, Grep, Glob, Bash` (kein Edit/Write) und `model: inherit`. Hilfsskripte schreiben sie nur in temporäre Verzeichnisse.
- Begründung: Reviewer sollen Mängel finden, nicht still beheben. Die Hauptsession behebt und dokumentiert. Strenge Prüfung braucht das stärkste verfügbare Modell.

**D-008 – Git: Session-Branch plus Fast-Forward-Push nach `main`** (2026-11-25)
- Entscheidung: Gearbeitet wird auf dem von der Umgebung vorgegebenen Branch. Nach jedem Schritt wird dieser Branch gepusht und zusätzlich `git push origin HEAD:main` ausgeführt (nur Fast-Forward, nie force). Geht das nicht, gibt es am Session-Ende einen PR nach `main`.
- Begründung: So hat jede neue Session den aktuellen Stand auf `main`. Der Nutzer hat den Push nach `main` ausdrücklich erlaubt. Die Cloud-Umgebung gibt pro Session einen eigenen Branch vor.

**D-009 – Hauptauftrag fehlte: Gerüst statt erfundener Anforderungen** (2026-11-25) · ✔️ *erledigt: Der Hauptauftrag wurde in derselben Session nachgereicht und zerlegt (D-014)*
- Entscheidung: REQUIREMENTS.md enthält nur Anforderungen, die sich aus dem Einrichtungsauftrag ableiten lassen, dazu klar markierte `[eigene Idee]`-Punkte und einen Blocker-Hinweis. PLAN.md-Phasen ab Phase 2 sind vorläufig.
- Begründung: Erfundene Produktanforderungen würden spätere Sessions in die falsche Richtung lenken und als „Wahrheit“ gelten. Der Nutzer muss den Hauptauftrag nachreichen.

**D-010 – Format von REQUIREMENTS.md: eine Zeile pro Anforderung mit Status-Emoji vorn** (2026-11-25) · *erweitert durch D-015 (Phasen-Tag)*
- Entscheidung: `- <✅|🟡|❌> **R-NNN** Text — Quelle — Nachweis`. IDs werden nie umnummeriert, nichts wird gelöscht.
- Begründung: Der Hook und die Reviewer können die Zeilen maschinell finden und zählen. Stabile IDs halten Verweise in Plänen, Tests und Commits gültig.

**D-011 – E2E mit Chromium UND WebKit, WebKit über die Playwright-Version des Projekts** (2026-11-25)
- Entscheidung: Chromium nutzt das in der Cloud vorinstallierte Binary. Pinnt das Projekt eine andere `@playwright/test`-Version, läuft Chromium mit `executablePath: '/opt/pw-browsers/chromium'`. WebKit wird für die gepinnte Version installiert (`npx playwright install webkit`), und die fehlenden Systembibliotheken kommen über `npx playwright install-deps webkit` bzw. `apt-get` dazu. Der Schritt steht idempotent im Setup-Skript der Umgebung (R-016, D-026, ursprünglich war der SessionStart-Hook geplant). Für die iPhone-Tests gilt: `iphone` = `{...devices['iPhone 13'], viewport: {width: 390, height: 844}}`, wie im Hauptauftrag verlangt. Unverändert hat `devices['iPhone 13']` einen Viewport von 390×664 (Bildschirm 390×844). Diese realistische Safari-Fläche wird zusätzlich als `iphone-safari` geprüft (R-220). Das kleine Gerät ist `devices['iPhone SE (3rd gen)']` (375×667).
- Begründung: Der Hauptauftrag verlangt ausdrücklich WebKit mit iPhone-Emulation (R-065, R-189). Der Test am 2026-11-25 hat gezeigt: Der WebKit-Download von `cdn.playwright.dev` funktioniert in der Cloud (webkit-2359 für Playwright 1.63.0). Der Start scheiterte nur an fehlenden Bibliotheken (`libgtk-4.so.1`, `libgraphene-1.0.so.0` und weitere).
- Folgen: Phase 1 muss das Nachinstallieren der Bibliotheken belegen. Gelingt das nicht, ist das ein Blocker mit Meldung an den Nutzer. Ein Ersatz wäre nur Chromium-Emulation, die keine WebKit-Eigenheiten abdeckt.

**D-012 – Verzeichnisstruktur nach Hauptauftrag** (2026-11-25)
- Entscheidung: `src/core/{state,screens,strategy,actions,data,log}` · `src/ui/` · `src/platform/{chrome,userscript}` · `tests/unit/` · `tests/e2e/` · `tests/fixtures/{dom,state}/` (dazu `tests/fixtures/private/`, gitignored, D-013-Nachtrag) · `dist/` (eingecheckt, R-203) · `docs/screenshots/` (finale und Nachweis-Screenshots, eingecheckt) · `artifacts/` (Arbeits-Screenshots und Traces, **gitignored**) · `runs/<YYYY-MM-DD>-<run-id>/` (bereinigte Logs echter Runs, eingecheckt).
- Begründung: Die Struktur folgt HA §3 und §9. Screenshots, die als Nachweis für ✅ dienen, müssen über Sessions hinweg im Repo liegen. Arbeits-Screenshots würden nur die Historie aufblähen.

**D-013 – Spielstand des Nutzers nur bereinigt ins Repo** (2026-11-25) · *präzisiert am selben Tag nach dem Merge (D-016): Im Repo liegt nur ein anonymisiertes Run-Beispiel, der volle bereinigte Stand bleibt privat*
- Entscheidung (ursprünglich, siehe Nachtrag unten): Der hochgeladene localStorage-Export liegt als `tests/fixtures/storage/user-save-v3.8-2026-11-25.sanitized.json` im Repo. Entfernt wurden `poke_save_token`, `poke_save_token_exp`, `poke_save_owner`, `poke_username`, `poke_soul_link_live` (Spieler- und Tab-UUID), `poke_run_sync` (Fingerprint) sowie die Consent- und CMP-Schlüssel (`CMPList`, `_acceptanceState`, `_cmpRepromptHash`, `_cmpShown`, `gbc_consent`, `gdpr_encoding_modes`, `noniabvendorconsent`, `visitTimestamp`). Ein Scan danach fand keine UUIDs, E-Mails, langen Hex-Tokens, den Benutzernamen oder den Token-Wert mehr.
- Begründung: Das Repo soll öffentlich werden. Das Original enthält ein Cloud-Save-Token, das Zugriff auf den Spielstand geben könnte, und Personendaten. Die Struktur ist für StateReader-Tests sehr wertvoll (R-219). Die Upload-Datei gibt es nur in Session 1.
- Folgen: Jedes neue Fixture, Log oder Debug-Paket wird genauso bereinigt (R-148, R-210).
- Nachtrag (nach D-016): Der Vorgänger-Branch hatte die Regel R5.4 „Private Spielstände nie committen“ (`tests/fixtures/private/`, gitignored). Deshalb liegt der volle bereinigte Stand jetzt nur noch lokal unter `tests/fixtures/private/`. Eingecheckt ist nur `tests/fixtures/state/run-samples-v3.8.json` mit `poke_current_run`, `poke_parked_run:endless2`, `poke_settings` und `poke_patch_intro_seen`, ohne Konto- und Verlaufsdaten. Der Verlauf (Commit `ad723db`) enthält noch die volle bereinigte Fassung. Ob der Verlauf umgeschrieben wird, entscheidet der Nutzer (R-209, R-240).

**D-014 – Phasen neu geschnitten nach dem Hauptauftrag** (2026-11-25)
- Entscheidung: P0 Einrichtung, Übernahme und Zerlegung (abgeschlossen erst mit dem Review-Tor R-243) · P1 Aufklärung · P2 Gerüst und Build · P3 Kern mit Baseline-Run · P4 Strategie · P5 Oberfläche · P6 Härtung und E2E auf allen Zielen · P7 Lieferung. Details in `docs/PLAN.md`.
- Begründung: Der Hauptauftrag nennt selbst „Phase 1: Aufklärung (bevor Bot-Logik entsteht)“. Die Nummerierung übernimmt das. Die Reihenfolge stellt sicher, dass Infrastruktur und Kern stehen, bevor Strategie und Oberfläche darauf aufbauen. Ein früher echter Run in P3 liefert Logs für die Strategiearbeit.

**D-015 – Phasen-Tag in jeder Anforderung, der Hook filtert nach aktueller Phase** (2026-11-25) · *Reihenfolge der Ausgabe ersetzt durch D-035*
- Entscheidung: Jede R-Zeile trägt `[Pn]`. PROGRESS.md enthält die Zeile `**Aktuelle Phase:** Pn`. Der SessionStart-Hook gibt **zuerst** die Zählung und die ID-Listen aller offenen Punkte je Phase aus, damit keiner verloren geht. **Danach** folgt PROGRESS.md ohne die Details unter „Vorbefunde …“, und zuletzt kommen die offenen Punkte der aktuellen Phase in Kurzform. Am 2026-11-25 nachgeschärft, nachdem der Budget-Test bei längerer PROGRESS.md 129 abgeschnittene IDs gemeldet hatte. Abgeschnitten wird zeilenweise bei 9.000 Bytes, also nie mitten in einem UTF-8-Zeichen. Ein Test belegt das Budget je Phase (R-232).
- Begründung: Bei über 200 Anforderungen würde die vollständige Liste das Limit von 10.000 Zeichen für Hook-Ausgaben sprengen. So sieht jede Session sofort, was jetzt dran ist, und kein offener Punkt fehlt in der Ausgabe.

**D-016 – Vorgänger-Branch `claude/pokelike-bot-extension-skalzp` vollständig übernommen** (2026-11-25)
- Entscheidung: Der Branch (18 Commits vom 24./25.11., 97 Dateien) wird per Merge in `main` übernommen: Code (`src/`, gemeinsamer Kern, Chrome MV3, Userscript, Bridge, Simulator), Tests (98 Unit-Tests, E2E inkl. Live-Test), 29 DOM-Fixtures in Deutsch und Englisch, `docs/GAME_RECON.md` (live geprüft), `docs/STRATEGY.md` (Messwerte, Champion-Sieg) und README (Installation). Bei Konflikten in den Docs gilt die Gedächtnisstruktur dieser Session (R-IDs, PLAN, DECISIONS, Hook). Die Inhalte des Vorgängers bleiben dabei erhalten: GAME_RECON §1 bis §9, die alten Anforderungen als Abschnitt N in REQUIREMENTS (R-233 bis R-242), der alte Fortschritt wörtlich in PROGRESS.md. `.claude/settings.json` bleibt nach D-001, also ohne `extraKnownMarketplaces`.
- Begründung: Der Einrichtungsauftrag verlangt, Vorhandenes zuerst anzusehen und Passendes zu übernehmen. Der Branch setzt genau die Architektur des Hauptauftrags um und war geprüft grün: `tsc` 0 Fehler, `vitest` 98/98, `npm run build` für beide Ziele. Safari- oder Xcode-Teile, die man hätte löschen müssen, gab es nicht. Übersehen hatte ich den Branch zunächst, weil der lokale Klon nur `main` und den Session-Branch enthielt. Gefunden hat ihn der requirements-reviewer.
- Folgen: Phase 1 wird zur Bestandsaufnahme (PLAN.md). Der Branch bleibt auf GitHub bestehen, bis der Nutzer über das Löschen entscheidet.

**D-017 – Pokédollar: Bestätigungspflicht (Vorgänger R5.1) vor Budget-Logik (Hauptauftrag)** (2026-11-25)
- Entscheidung: Dauerhafte Pokédollar gibt der Bot nur mit ausdrücklicher Freigabe aus (R-237). Die Budget-Logik (R-136) und die EV- bzw. Vitamin-Investitionen im Tower (R-137) laufen als Vorschlag mit Bestätigung oder innerhalb eines Budgets, das der Nutzer ausdrücklich in den Einstellungen freigibt (Standard: 0, R-165). Ob Ausgaben im Shop während eines Runs dieselbe Währung nutzen, klärt Phase 1 (GAME_RECON §10.5).
- Begründung: Der Hauptauftrag verlangt Budget-Logik und sinnvolle EV-Investitionen, die frühere Regel des Nutzers verbietet Ausgaben ohne Bestätigung („nicht verhandelbar“). Beides ist so vereinbar: Ausgaben lassen sich nicht rückgängig machen, deshalb gilt die strengere Regel, bis der Nutzer etwas anderes sagt.

**D-018 – Erlaubte Aufrufe von Spielfunktionen (Vorgänger R5.2)** (2026-11-25) · *ergänzt durch D-031 (eigener Fallback-Speicher `pkbot.*`)*
- Entscheidung: Ausnahmen zu „nur über die normale Oberfläche“ (R-013, R-145) sind ausschließlich die UI-Öffner `openUsableItemModal` und `openItemEquipModal`, die nur einen Dialog öffnen, den ein Mensch ebenfalls öffnen kann, sowie `saveSettings({...getSettings(), …})` mit Whitelist nach zweistufiger Bestätigung. Hintergrund: Die Checkboxen im Einstellungsdialog haben keine IDs (GAME_RECON §3). Die zweite erlaubte Ausnahme ist die Simulation nach **D-019**: Sie setzt `seedRng` und `_pokeUidCounter` vorübergehend und stellt sie exakt wieder her (R-239). Jede weitere Ausnahme braucht einen neuen D-Eintrag.
- Begründung: Der Vorgänger hat diese Ausnahmen live gebraucht und dokumentiert. Sie ändern weder Spielstand noch Zufall, und der Hauptauftrag erlaubt das Ändern von Einstellungen nach Bestätigung (R-074).

**D-019 – Simulation mit der Kampf-Engine des Spiels, nur mit eigenen Seeds** (2026-11-25)
- Entscheidung: Die Strategie darf `runBattle` des Spiels mit tiefen Kopien und eigenen Seeds aufrufen. Danach werden `state`, RNG-Seed und `_pokeUidCounter` exakt wiederhergestellt. Den gesäten Zufall des Spiels nutzt der Bot **nie**, um echte Ergebnisse vorherzusagen (R-239).
- Begründung: Das ist der stärkste Hebel für gute Entscheidungen (STRATEGY.md: Champion-Sieg), ohne Fair Play zu verletzen. Kein Mensch kennt den echten Zufall, Verteilungen kann er aber abschätzen.

**D-020 – Selektoren: IDs, `data-*` und Spielzustand vor Text** (2026-11-25)
- Entscheidung: Die Reihenfolge ist (1) Screen-ID und Element-IDs, `data-*`, Sprite-Pfade und `state`, dann (2) Rolle und Struktur, zuletzt (3) Text, und zwar nur über sprachunabhängige Merkmale oder eine Tabelle je Sprache. Fragile, generierte oder rein optische Klassen werden nicht verwendet.
- Begründung: Der Hauptauftrag verlangt „Selektoren über Text und Rolle statt fragiler Klassen“ (R-195). Sein Ziel ist Robustheit bei Updates. Die Aufklärung zeigt aber, dass die UI in 8 Sprachen vorliegt und Texte deshalb unbrauchbar sind, während die Screen- und Element-IDs stabil sind (GAME_RECON §1). Die Entscheidung erfüllt das Ziel des Auftrags und weicht nur beim Mittel ab.

**D-021 – Prüfung von Plugins und Agententypen nach P1 verschoben** (2026-11-25)
- Entscheidung: R-020 und R-022 tragen jetzt `[P1]` statt `[P0]`.
- Begründung: Agententypen werden erst beim Sessionstart geladen, in Session 1 war `subagent_type: requirements-reviewer` noch „not found“. In der Cloud kommen die Plugins schon über den Konto-Sync, daran lässt sich die Projekt-Einstellung nicht unterscheiden. Phase 0 sollte daran nicht hängen.

**D-022 – Bereinigen der Git-Historie abgespalten und nach P7 verschoben** (2026-11-25)
- Entscheidung: R-240 gilt für den aktuellen Stand und ist erfüllt. Das Bereinigen der Historie (`c8c13a8` Autor-Gmail, `ad723db` voller bereinigter Spielstand) wird als R-244 [P7] geführt.
- Begründung: Dafür braucht es einen Rewrite mit Force-Push auf `main`. Das ist irreversibel und betrifft das öffentliche Repo, also entscheidet allein der Nutzer. Der Abschluss von Phase 0 hängt nicht daran, verbindlich ist es aber vor der Veröffentlichung.

**D-023 – Offene Nutzerentscheidungen: Nutzer hat delegiert („Entscheide du alles sinnvoll“)** (2026-11-25)
- **Pokédollar:** Die strenge Regel bleibt endgültig (R-237, D-017). Ausgaben gibt es nur mit ausdrücklicher Freigabe, das Budget steht standardmäßig auf 0 (R-165). Begründung: Ausgaben sind irreversibel, die strenge Regel stammt vom Nutzer, und lockern lässt sie sich jederzeit.
- **Git-Verlauf bereinigen (R-244):** Entschieden: **ja, vor der Veröffentlichung.** Begründung: Das Repo soll öffentlich werden, der Nutzer hat ausdrücklich nach Personendaten gefragt, und mit wenigen Commits ist ein Rewrite jetzt am billigsten. Vorbereitet und als Probelauf geprüft am 2026-11-25:
  - `git filter-repo` lief auf einem Bare-Klon mit allen drei Remote-Branches. Eine Mailmap ersetzt die private Autor-Adresse im Initial-Commit durch die noreply-Adresse von GitHub, und `--invert-paths --path tests/fixtures/storage/user-save-v3.8-2026-11-25.sanitized.json` entfernt den Spielstand.
  - Ergebnis: keine private Adresse mehr in Blobs oder Metadaten, keine Spielstand-Datei im Verlauf, der Tree von `main` ist identisch.
  - **Ausführung blockiert:** Die Sicherheitsprüfung der Cloud-Umgebung hat den Force-Push (`--force-with-lease`) abgelehnt, weil die allgemeine Delegation nicht als ausdrückliche Freigabe für einen destruktiven Push auf `main` gilt. Das wird **nicht** umgangen.
  - Nächster Schritt: Der Nutzer gibt ausdrücklich frei, etwa mit „Ja, Force-Push auf main zum Bereinigen des Verlaufs ist erlaubt, und den alten Branch darfst du löschen“. Dann wird das Vorgehen wiederholt. Gepusht werden `main` und der Session-Branch per `--force-with-lease`, gelöscht wird `claude/pokelike-bot-extension-skalzp`. Danach müssen die Commit-Hashes in den Docs per `filter-repo/commit-map` aktualisiert werden.
  - **Wichtig:** Die private Adresse darf in keiner Datei im Repo stehen, auch nicht in dieser. Die Mailmap entsteht nur temporär außerhalb des Repos.
- **Alten Branch `claude/pokelike-bot-extension-skalzp` löschen:** Entschieden: **ja, zusammen mit dem Rewrite.** Sein Inhalt steckt vollständig in `main`. Ohne Rewrite bringt das Löschen nichts, weil der Initial-Commit auch in `main` liegt. Es ist derselbe Freigabe-Schritt.
- Ergänzende Empfehlung an den Nutzer: In den GitHub-Einstellungen unter „Emails“ die Optionen „Keep my email addresses private“ und „Block command line pushes that expose my email“ aktivieren. Alte Commits bleiben auf GitHub nach einem Rewrite noch eine Weile über ihre SHA abrufbar. Wer sie vollständig entfernen will, wendet sich an den GitHub-Support.

**D-024 – Verlauf bereinigt (ausgeführt nach ausdrücklicher Freigabe des Nutzers)** (2026-11-25)
- Freigabe des Nutzers, wörtlich: „Ja, Force-Push auf main zum Bereinigen des Verlaufs ist erlaubt, und den alten Branch darfst du löschen.“ Das ist eine einmalige Ausnahme von der Regel „nie mit force“ in CLAUDE.md.
- Ausführung: Zuerst ein Backup-Bundle aller Refs (nur in der Session, nicht im Repo). Dann `git filter-repo` auf einem frischen Bare-Klon: Die Mailmap entstand temporär aus den Commit-Metadaten und wurde danach gelöscht, `--invert-paths` entfernte den Spielstand. Gepusht wurden `main` und der Session-Branch mit `--force-with-lease` auf den erwarteten alten Stand.
- Prüfung: In den neuen Branches 0 Gmail-Adressen in Blobs und Metadaten, 0 Pfade `tests/fixtures/storage/`, Tree von `main` vor und nach dem Rewrite identisch.
- Commit-Hashes haben sich geändert. Die Docs sind auf die neuen Hashes umgestellt: `6bb73a4`→`dd16965`, `d17fe64`→`a7b65cf`, `5d3f7b0`→`fd3422f`, `1ac0cec`→`07f98ec`, `007bcf6`→`ce01aac`, `5eabb60`→`8f6590d`, Initial-Commit `c8c13a8`→`3a35d3b`, Spielstand-Commit `ad723db`→`34bad56` (jetzt ohne die Datei). Ältere D-Einträge nennen die alten Hashes absichtlich, weil sie den damaligen Zustand beschreiben.
- **Nicht möglich:** Den alten Branch `claude/pokelike-bot-extension-skalzp` zu löschen, lehnt der Git-Proxy der Session mit 403 ab, eine Richtlinie, die nicht umgangen wird. Der Nutzer löscht ihn auf GitHub (Branches → Papierkorb-Symbol). Erst dann ist auch der alte Initial-Commit nicht mehr über einen Branch erreichbar (R-244).

**D-025 – Phase 1: Design freigegeben; Fairness-Sofortmaßnahmen vorgezogen; Seeds aus sichtbarem Zustand** (2026-11-25)
- Entscheidung: Das Design steht in `docs/superpowers/specs/2026-11-25-phase1-design.md`, die Reihenfolge ist Sicherheit → Messen → Aufklären → Abnehmen. Vor jedem Live-Lauf werden zwei Fixes vorgezogen. (1) Die Simulations-Seeds kommen aus einem Hash des **sichtbaren** Zustands (Karte, Knoten, Team) statt aus `getRngSeed()`, Teil von R-239/R-248. (2) Ein Actor-Guard mit Tasten-Allowlist (nur Shift+Digit1–6) und Klick-Denylist für Reset und Account, Kern von R-147. Live-Läufe gibt es nur mit frischen, nicht eingeloggten Profilen (R-228).
- Begründung: Live-Läufe sind Teil von Phase 1 (Bestandsaufnahme, Aufklärung). Sie dürfen nicht gegen Fair Play verstoßen. Echte Zufallszahlen als Seed-Basis würden zudem R-030 widersprechen, weil Entscheidungen dann nicht mehr reproduzierbar wären. Ein Hash über den sichtbaren Zustand erfüllt beides. Die Ausnahme „Phase 1 vor Bot-Logik“ gilt hier nicht, weil es Sicherheitskorrekturen an bestehendem Code sind und keine neue Logik.
- Freigabe nach D-006: eigenes Review des Designs (keine Widersprüche zu R-030, R-147, R-239, R-248, R-228). Ausführung gemischt: kleine Code-Fixes inline mit TDD, die Bestandsaufnahme über parallele requirements-reviewer.

**D-026 – Abhängigkeiten und WebKit über das Setup-Skript der Umgebung statt über den SessionStart-Hook** (2026-11-25)
- Entscheidung: Die Cloud-Umgebung „xyz-bot“ hat ein Setup-Skript: `npm ci`, `npx playwright install webkit` und `npx playwright install-deps webkit`, mit `PLAYWRIGHT_BROWSERS_PATH` als Standard `/opt/pw-browsers`. Es läuft beim Bau eines frischen Containers. Der SessionStart-Hook bleibt read-only (D-002).
- Begründung: Die apt-Installation dauert beim ersten Mal mehrere Minuten und braucht Root. Im Hook würde sie jeden Start bremsen und den Hook mit Seiteneffekten belasten. Das Setup-Skript ist dafür gedacht, und das Ergebnis wird mit dem Container gecacht. Lokal (macOS/Windows) installiert man einmal per `npx playwright install webkit`.
- Nachtrag zu D-011: WebKit läuft seit 2026-11-25 in der Cloud. E2E: 17 bestanden, 1 gewollt übersprungen (R-065).

**D-027 – Zielwert für „starke Runs“ (R-230)** (2026-11-25)
- **Baseline:** Der Vorgänger, Variante A, erreichte über 12 Runs Story Classic Kanto Ø 3,2 Orden, dazu später 1 Champion-Sieg in einer Sitzung mit 13 Runs (STRATEGY.md). In Phase 1 lief der Live-Lauf 2 (frisches Profil) über 4 Runs: 0 Siege, 3 Orden, dann ein Hänger am Kampfende (PROGRESS).
- **Ziel für P4**, Story Classic Kanto, frisches Profil, Standardprofil „Ausgewogen“, mindestens **20 Runs** am Stück:
  - Ø ≥ 5 Orden pro Run
  - Siegquote gegen den Champ ≥ 15 %, also mindestens 3 Siege
  - **0 Hänger**, d. h. keine Pause außer den gewollten (Stopp-Bedingung, unbekannter Bildschirm mit Meldung)
  - Jeder Run ist nach D-005 unter `runs/` geloggt.
- Für Nuzlocke, Battle Tower und Challenges werden die Zielwerte in P4 nach einer ersten Messung mit eigenem D-Eintrag festgelegt.
- Begründung: Das Ziel ist ehrgeizig, aber messbar. Gegenüber der Baseline bedeutet es grob +50 % bei den Orden und reproduzierbare Siege statt eines Einzelfalls. „Keine Hänger“ ist Voraussetzung für jede Messung.

**D-028 – R-020 (Plugin-Aktivierung über `.claude/settings.json`) nach P7 verschoben** (2026-11-25)
- Entscheidung: R-020 trägt jetzt `[P7]`. Der unterscheidende Nachweis gelingt nur in einer lokalen Claude-Code-Session des Nutzers (`/plugin` zeigt beide Plugins als „project“ aktiv). Das gehört in die Abnahme vor dem Release.
- Begründung: In der Cloud kommen die Plugins zusätzlich über den Konto-Sync. Damit lässt sich hier nicht unterscheiden, ob die Projekt-Einstellung wirkt (D-021). Die Syntax ist nach der offiziellen Doku geprüft (D-001), und die Funktion ist in der Cloud gegeben, das Risiko ist also gering.

**D-029 – Abschluss von Phase 1: Restlücken der Aufklärung nach P3 verschoben** (2026-11-25)
- Entscheidung: R-066, R-070, R-073, R-075, R-077 und R-224 tragen jetzt `[P3]`. Ihre Restlücken sind die Fixtures für `transition`, `win`, `stat-buff`, `endless-stage-complete`, das Kampfende bei Niederlage, Shop/Mart und echte Modals, DE/EN-Paare über catch und starter hinaus, die Wirkung jeder Spieleinstellung sowie die Version in Logs und Fixtures. Alles ist in GAME_RECON §13 festgehalten.
- Begründung: Diese Bildschirme entstehen nur in bestimmten Spielsituationen (Champion-Sieg, Tower-Stufe, Shop). Sinnvoll und nach R-224 vorgeschrieben ist es, sie genau dann aufzunehmen, wenn P3 ihre Behandlung baut: erst das Fixture, dann die Logik. Die Version in Logs hängt am neuen Log-Format (R-006, P3). Die Wirkung der Skip-Einstellungen (R-073) hängt direkt am Kampf-Handling: Der Hänger in §12.8 betrifft gesperrtes SKIP, und genau das baut P3 neu. Geklärt wird die Wirkung deshalb dort, zusammen mit dem Test. Ein Warten in P1 hätte keinen Mehrwert und würde Kern und Strategie aufhalten. Die Aufklärung für die Kernfragen (Technik, CSP, Zustand, Speicher, Items, Traits, Vitamine, Wiki, Abgleich HA §1) ist abgeschlossen und belegt.

**D-030 – Externe Quellen: in P1 bewertet, Datenübernahme in P4** (2026-11-25)
- Entscheidung: R-064 ist erfüllt, wenn jede Quelle nach Inhalt (Gegner-Teams, Items, Traits, Mechanik), Stand bzw. Version und Abgleich mit dem Spiel bewertet ist (GAME_RECON §11). Das Übernehmen konkreter Daten, z. B. Tower-Gegner aller Regionen und Item-Details, mit Quellenangabe gehört zu P4 (R-090, R-221). Dort werden auch die spoiler-gesperrten Tower-Seiten von pokelike-guide.fr gelesen.
- Begründung: Maßgeblich ist das Spiel selbst (§12, R-064). Beide Seiten hinken v3.8 hinterher (Items 165 bzw. 164 gegenüber 297 im Spiel). Daten aus dem Spielcode (`GYM_LEADERS`, `ELITE_4`, `endlessState`, Item-Pools) haben Vorrang. Externe Daten braucht es nur, wo das Spiel sie erst zur Laufzeit erzeugt.

**D-031 – Phase 2: Design freigegeben; Fallback-Speicher localStorage mit Präfix `pkbot.`** (2026-11-25)
- Entscheidung: Das Design steht in `docs/superpowers/specs/2026-11-25-phase2-design.md` (Ansatz 1: Checks als Code plus ESLint-Regeln, eingebunden in `npm test` und `npm run lint`).
  - Das Userscript nutzt nur die GM-Schnittmenge aus R-099. ~~`GM.addValueChangeListener` gibt es nur per Feature-Erkennung~~ → `GM.addValueChangeListener` wird nicht genutzt, das Userscript hat kein `onChange` (siehe Abgleich unten; korrigiert innerhalb von D-031 nach dem Gesamt-Review P2). Die Legacy-APIs `GM_*` entfallen.
  - Fehlt GM oder wirft es, weicht der Speicher auf `localStorage` unter `pkbot.<key>` aus, danach auf einen Speicher im RAM. ~~Jeder Fallback wird als Fehler vermerkt.~~ → Jeder Fallback wird vermerkt (`noteError`): ein Fehler bei jedem gescheiterten Aufruf, das Fehlen von `GM.getValue`/`GM.setValue` einmal beim Start (`gmOrNote`, seit dem Review-Tor P2).
  - `@grant` wird aus der tatsächlichen Nutzung im Bundle erzeugt und geprüft. `@updateURL`/`@downloadURL` zeigen auf GitHub raw (`main/dist/…`). Funktionieren können die Links erst, wenn `dist/` eingecheckt ist, das kommt in P7 (R-203).
  - Die Bridge wird nicht minifiziert, `target` ist `es2020`.
- Begründung für das Präfix: Der Manipulationsschutz des Spiels (`pk.storageDigest`, GAME_RECON §12.9) erfasst nur `poke_*`-Schlüssel. `pkbot.` kollidiert weder mit `poke_*` noch mit `pkrl_*` und verändert den Digest nicht. Damit ist R-102 erfüllbar, ohne gegen R-145 bzw. D-018 zu verstoßen: Das ist kein Schreiben in den Speicher **des Spiels**, sondern eigener Speicher unter eigenem Präfix auf derselben Origin, und nur der Fallback, wenn GM fehlt.
- Freigabe nach D-006: eigenes Review (keine Widersprüche zu R-099 bis R-107, R-145, R-192, R-193, R-199). Ausführung: inline mit TDD (superpowers:executing-plans), kleine Schritte, jeweils Commit und Push, am Ende das Review-Tor. Abweichung vom Standard subagent-driven-development (CLAUDE.md): Die Tasks hängen eng an denselben Dateien (`build.mjs`, `eslint.config.js`). Frische Subagenten pro Task würden den Kontext jedes Mal neu aufbauen, ohne zusätzliche Sicherheit zu bringen. Diese liefern der Gesamt-Review per superpowers:requesting-code-review und das Review-Tor mit den drei Reviewern.
- Abgleich mit der README von quoid/userscripts (abgerufen am 2026-11-25): `GM.info` braucht kein `@grant`. `GM.addValueChangeListener` und synchrone `GM_*`-Funktionen außer `GM_info`/`GM_xmlhttpRequest` bietet quoid nicht an. `onChange` ist im Userscript deshalb ein No-op.
- Nachtrag nach dem Gesamt-Review P2 (2026-11-26):
  - **Lesereihenfolge.** Eine vorhandene `pkbot.`-Kopie hat beim Lesen Vorrang vor GM. Sie existiert nur, wenn GM fehlt oder der letzte GM-Schreibvorgang scheiterte. Ein erfolgreicher GM-Schreibvorgang löscht sie. Sonst würde ein Quota-Fehler die Änderung des Nutzers nach dem Reload stillschweigend zurücksetzen (Test „a failed GM write wins over the older GM value after a reload“).
  - **Manipulationsschutz live geprüft** (`scripts/recon/pk-tamper.mjs`, frisches Profil): `pk.keyClass('pkbot.recon') === "client"` (kein Sync, kein Digest), `pk.keyClass('poke_current_run') === "server"`. `pk.extCount` und `pk.decCount` bleiben vor dem Setzen, danach und nach einem Reload bei 0, ebenso `pk.active === false`. Das Präfix `pkbot.` löst den Manipulationsschutz also nicht aus (GAME_RECON §12.9).
  - **Regeltext.** CLAUDE.md, D-018 und GAME_RECON §1 nennen diese Ausnahme jetzt ausdrücklich.

**D-032 – Bundler: esbuild (R-079)** (2026-11-25)
- Entscheidung: Beide Ziele baut **esbuild** über ein eigenes Skript `scripts/build.mjs`. Vite wird nicht genutzt.
- Begründung:
  - Wir brauchen kein Dev-Server-/HMR-Modell. Zu bauen sind drei bis vier IIFE-Bundles: Content-Skript, Bridge, Hintergrund bzw. Popup und das Userscript.
  - Die Bridge muss als **Text** ins Userscript eingebettet werden (`__BRIDGE_CODE__`). Das geht mit der esbuild-API direkt (`write: false`), in Vite nur über ein Plugin.
  - esbuild hat keine Laufzeitabhängigkeiten, baut in unter einer Sekunde und kennt `target` (es2020) für Safari ab iOS 15.
  - Den Metadaten-Block, `@grant` und die Checks (R-104, R-192, R-193) erzeugen reine Funktionen in `scripts/userscript-meta.mjs`. Ein Build-Werkzeug mit eigenem Plugin-Ökosystem bringt dafür keinen Vorteil.
- Übernommen vom Vorgänger-Branch (D-016), mit dieser Begründung jetzt festgehalten.

**D-033 – `check:docs`: ✅ nur ohne offene Lücke; sechs Zeilen bereinigt** (2026-11-25)
- Entscheidung: `npm run check:docs` (R-246) behandelt eine ✅-Zeile mit „**Lücke:**“ als Fehler. Grundlage ist die Regel in REQUIREMENTS: ✅ heißt umgesetzt **und** nachweislich getestet. Beim ersten Lauf traf das sechs Zeilen aus der Bestandsaufnahme P1. Jede wurde einzeln entschieden, die Regel wurde dafür nicht aufgeweicht:
  - **R-047, R-115, R-131 → 🟡.** Die Lücke betrifft die Anforderung selbst: fragile Erkennung des neuen Relikts, ein E2E-Test, der `state` nicht wirklich prüft, und ungetesteter Integrationspfad `decide` → `decideEquip`. Sie werden in ihrer Phase (P3 bzw. P4) geschlossen.
  - **R-048, R-242 bleiben ✅.** Die genannte Lücke (deutsche bzw. englische Fixtures) ist Gegenstand von **R-212** (P3, 🟡). Die Zeilen verweisen jetzt dorthin.
  - **R-103 bleibt ✅.** Die Lücke „automatischer Check fehlt“ ist mit R-193 in P2 Task 4 geschlossen. Der Nachweis ist ergänzt.
- Begründung: Ein Check, der Lücken nur umbenennt, wäre pro forma grün (Anti-Ziel im Phase-2-Design). Herabstufen ist ehrlich, und die Punkte bleiben in ihrer Phase sichtbar. Statusänderungen sind keine Kürzung der Anforderungen: Der Anforderungstext bleibt unverändert, ergänzt wird nur der Nachweis.

**D-034 – R-015 und R-016 nach P3 verschoben; neue Anforderung R-252 (Abnahme auf echtem iPhone)** (2026-11-25)
- Entscheidung 1: R-015 (Tests, Screenshots und Runs in der Cloud) und R-016 (Abhängigkeiten in jeder neuen Session) tragen jetzt `[P3]`. Bestätigt werden sie in der ersten **frisch gebauten** Session. Erst in einem neu aufgebauten Container zeigt sich, ob das Setup-Skript (D-026) `npm ci` und WebKit wirklich einrichtet. Diese Session wurde nur neu gestartet, nicht neu gebaut (`node_modules` stammt vom ersten Start).
- Entscheidung 2: Neue Anforderung **R-252** [P7, eigene Idee]: Der Nutzer nimmt den Bot auf einem echten iPhone mit der App Userscripts ab. Die Cloud hat kein iOS-Gerät. WebKit-Emulation, GM-Shim und die statischen Checks (ES2020-Syntax, Sperrliste von APIs nach Safari 15.0) belegen viel, aber nicht die echte Installation, das Update über `@updateURL` und die Bedienung per Touch.
- Begründung: Beide Punkte hängen an Bedingungen außerhalb dieser Session. Sie in P2 offen zu lassen, würde die Phase blockieren, ohne dass weitere Arbeit hier etwas ändert. In ihren neuen Phasen sind sie sichtbar (Hook, PLAN).

**D-035 – Review-Tor P2: Reihenfolge der Hook-Ausgabe, gedämpfte Fehleranzeige, typbewusstes Linting, Ersatznachweis iOS 15** (2026-11-26)
- **Hook-Reihenfolge (ersetzt den Teil von D-015, nach dem die Kurzform „zuletzt“ kommt):** Der Hook gibt Wichtiges zuerst aus. Die Reihenfolge:
  1. Pflichthinweis
  2. Git- und Branch-Zeilen
  3. Zählung und IDs aller offenen Punkte
  4. PROGRESS-Kopf (Stand, Phase, In Arbeit, Nächster Schritt)
  5. Kurzform der aktuellen Phase. Die Zeilenlänge passt sich an `HOOK_DETAIL_BYTES` an, durchgestrichener Alttext wird entfernt.
  6. Rest von PROGRESS, mit den Unterpunkten der drei neuesten „Erledigt“-Einträge

  Gekürzt wird nur am Ende. `scripts/check-hook-budget.sh` (auch in `npm test`) prüft für jede Phase: IDs, „Nächster Schritt“ und die Kurzform mit allen angekündigten Zeilen. Begründung: Mit der alten Reihenfolge fiel die Kurzform in jeder Phase der Kürzung zum Opfer (Review-Tor P2, Runde 1).
- **Behandelte Fehler erscheinen gedämpft (`debug`) im Bot-Log statt als Warnung.** Begründung (UI-Review P2): Orange gehört echten Problemen. Ein Fallback, der funktioniert, ist eine Information. Sichtbar bleibt er in Overlay-Log und Export (R-199). Ein Fehler, der die ganze Fallback-Kette betrifft, soll laut R-253 (P3) zur Warnung werden.
- **Typbewusstes Linting für `src/**`:** `@typescript-eslint/no-floating-promises` (`ignoreVoid: false`) und `no-misused-promises`. Jede Fire-and-forget-Promise läuft über `noteRejection(where, p)`. Begründung: Eine abgelehnte Promise ohne Handler ist ein stiller Fehler (R-199, Review-Tor P2, Runde 2). Der Aufwand ist gering, ESLint braucht dafür rund 4 s.
- **Ersatznachweis für „läuft ab Safari iOS 15“ (R-107, R-252):** Ein Lauf auf einem echten Gerät mit iOS 15.x wird angestrebt (R-252). Ist keins verfügbar, gelten als Nachweis zusammen:
  - die statischen Checks (ES2020-Parse, Sperrliste neuerer APIs, nur echte Feature-Erkennung)
  - der WebKit-E2E
  - der Gerätelauf auf der ältesten verfügbaren iOS-Version, mit Versionsangabe im Prüfprotokoll

  Begründung: iOS-15-Geräte sind selten verfügbar. Die statischen Checks decken genau die Ursachen ab, an denen ein Skript auf iOS 15 scheitert (Syntax, fehlende APIs).

**D-036 – Bedrohungsmodell der Lint-Leitplanken (R-032, R-199)** (2026-11-26)
- Zweck: Festlegen, welche Umgehungen die automatischen Checks erkennen **müssen** und welche bewusst nicht. Ohne diese Grenze ließe sich jede Review-Runde um eine weitere Umgehung verlängern (Review-Tor P2, Runden 1 bis 3).
- **Muss erkannt werden** (natürliche Muster, die beim normalen Programmieren oder durch Kopieren entstehen), jeweils mit Test:
  - **Plattform-APIs in `core/`, `ui/` und `app.ts` (R-032):**
    - Import und `import()` (auch berechnet)
    - Globale wie `chrome` und `GM`
    - Property auf jedem Objekt: `globalThis.chrome`, Cast, Alias, `document.defaultView`, `window.window`
    - `declare const GM` und andere Bezeichner mit Plattform-Namen
    - Destructuring
    - String- und Template-Keys
  - **Stille Fehler (R-199):**
    - leere oder kommentarlose catch-Blöcke
    - `.catch(() => x)` und `.catch(bezeichner)`
    - Rejection-Handler in `.then(a, b)`
    - schwebende Promises (typbewusst, auch `void p`)
    - async-Callbacks an Stellen, die `void` erwarten
    - `el.onx = async …`
    - Abschalten per `eslint-disable`: nur pro Regel und nur laut Allowlist
    - Abschalten per Inline-Konfiguration `/* eslint regel: "off" */`
- **Bewusst nicht erkannt** (vorsätzliche Umgehung, kein Versehen; fällt im Code-Review auf):
  - `Reflect.get`
  - `Object.getOwnPropertyDescriptor`
  - Strings, die zur Laufzeit zusammengebaut werden
  - `new Function`/`eval`
  - Umbenennen über Module
  - eine geänderte ESLint-Konfiguration selbst
- **Absicherung zur Laufzeit statt Lint:** Ein globaler Handler für `unhandledrejection`/`error`, der über `noteError` meldet, fängt, was Lint nicht sieht. Er kommt mit R-200 in P3.
- Folge: Eine neue Umgehung aus der ersten Liste ist ein Fehler, der Test und Fix braucht. Eine aus der zweiten Liste ist kein Fund für das Review-Tor.
- **Nachtrag Runde 4 (2026-11-26): Klassen statt Einzelmuster.** Runde 4 fand weitere Varianten derselben Klassen. Seitdem gilt:
  - **R-032, Geltungsbereich:** umgedreht auf ganz `src/` außer `platform/chrome/**`, `platform/userscript/**` und `platform/clipboard.ts`. Damit sind `platform/types.ts` und jeder neue Ordner erfasst.
  - **R-032, Plattform-Namen:** In diesen Dateien dürfen sie weder als Bezeichner noch als String- oder Template-Text vorkommen. Ausgenommen sind TS-Literal-Typen ohne Laufzeitzugriff. Damit ist jede Key-Variante gesperrt: Destructuring, `as`, `satisfies`, berechnete Keys.
  - **R-199:** Die typbewusste Regel `local/no-promise-handler` meldet jede `on*`-Zuweisung, deren Handler einen Promise zurückgibt: `async`, Pfeil oder Referenz. Sie ersetzt den Syntax-Selektor für `async`.
  - **Artefakt-Ebene:** Der Build prüft, dass im Userscript-Bundle kein `chrome.*`/`browser.*` und in den Chrome-Bundles kein `GM.*`/`GM_*` steht (`platformLeaks`). Das fängt auch das „Umbenennen über Module“ ab, das Lint bewusst nicht prüft.
  - **Verhaltenstests mit Typinformation:** `tests/unit/lint-behaviour.test.ts`, `lintText` mit vorhandenem Pfad.
  - **Bekannte Lücke:** `Promise.allSettled` mit ignorierten Ergebnissen. Das deckt der Laufzeit-Handler aus R-200 ab (P3).
- **Nachtrag Runde 5 (2026-11-26):**
  - „Jede `on*`-Zuweisung“ umfasst Handler mit Union-Typ (`… | null | undefined`, Ternär, `??`).
  - Die Import-Grenze arbeitet pfadauflösend (`local/no-adapter-import`), wirkt also aus jedem Verzeichnis gleich, auch aus `src/platform/types.ts`.
  - Unter `src/` liegen nur `.ts` und statische Assets. Das prüft ein Test.
  - `platformLeaks` prüft Tokens und überspringt die Modulpfad-Kommentare von esbuild.
  - **Ausdrücklich „bewusst nicht erkannt“:**
    - Handler-Zuweisung über berechneten Key (`b['onclick'] = …`) oder `Object.assign(b, { onclick })`
    - `const _p = work()` (das `_` schaltet `no-unused-vars` ab)

    Beides deckt der Laufzeit-Handler aus R-200 ab (P3).
  - **Folge des Literal-Verbots:** `core/` und `ui/` vergleichen nie `platform.name === 'chrome'`. Plattform-Unterschiede kommen als Fähigkeiten oder Label aus dem Adapter.
- **Nachtrag Runde 6 (2026-11-26):**
  - **Subtyp-Reduktion:** TypeScript kürzt `cond ? () => void : () => Promise<void>` (ebenso `??`, `||`) zu `() => void`. `local/no-promise-handler` typisiert deshalb jeden Zweig von `?:`, `??`, `||` und `&&` (und den letzten Ausdruck einer Sequenz) einzeln.
  - `local/no-adapter-import` bestimmt das Repo-Root aus dem eigenen Dateiort statt aus `cwd`. Damit wirkt die Regel gleich, egal ob vom Root, aus `src/` oder in einer IDE. Endungen wie `clipboard.js` sind eingeschlossen.
  - **Bekannte Lücke (P3, R-200):** Dieselbe Subtyp-Reduktion trifft `@typescript-eslint/no-misused-promises` bei `addEventListener('click', cond ? sync : async)`. Das ist eine Lücke in typescript-eslint selbst. Abgedeckt wird sie vom Laufzeit-Handler aus R-200.
  - **Vorbefund P3:** Der gemeinsame MAIN-Welt-Einstieg `bridge-main.ts` liegt in `platform/chrome/`, wird aber auch ins Userscript gebündelt. Er gehört an einen neutralen Ort. Dazu kommt eine Lint-Grenze zwischen den Adaptern (`chrome` ↔ `userscript`).
- **Abschluss (Runde 7, 2026-11-26):** Review-Tor P2 bestanden. Als bekannte Lücken bleiben, abgedeckt durch den Laufzeit-Handler aus R-200 (P3):
  - **Subtyp-Reduktion abseits der direkten Zuweisung:** `const h = on ? s : work; b.onclick = h`, `(…)!`, `(…) satisfies`, Array-Index, IIFE.
  - **Nackte globale Zuweisung** `onmessage = async …`, ohne Member links.
  - **Theoretischer Fehlalarm** bei `b.onclick = work && s` bzw. `s || work`. Er schlägt in die sichere Richtung aus.

**D-037 – P3a „Kämpfe ohne Hänger“: bedienbar statt sichtbar, Fortschritt in der Signatur, Watchdog** (2026-11-26)
- Entscheidung: Das Design steht in `docs/superpowers/specs/2026-11-26-p3a-kaempfe-ohne-haenger-design.md`, gewählt ist Ansatz 2:
  - `isActionable` im Detector.
  - Gesperrte Ziele werden nicht geklickt und zählen nicht als Fehlschlag.
  - „Nach dem Klick gesperrt“ gilt als Wirkung.
  - Die Wirkungsprüfung arbeitet per MutationObserver.
  - Die Kampfsignatur enthält den SKIP-Zustand und den KP-Fortschritt.
  - Ein globaler Watchdog (`watchdogSec`, Standard 60 s) liest erst neu ein und pausiert dann mit `stalled`.
- Begründung:
  - Die Live-Aufklärung (GAME_RECON §12.8) zeigt: Das Spiel sperrt SKIP nach dem Klick, Bosskämpfe laufen danach bis zu 16,7 s weiter. Der Bot verwechselt „sichtbar“ mit „bedienbar“.
  - Ansatz 1 (nur SKIP) ließe denselben Fehler bei anderen Knöpfen bestehen.
  - Ansatz 3 (Auto-Skip des Spiels) braucht eine Zustimmung des Nutzers und löst das Grundproblem nicht.
  - Die KP-Texte wechseln spätestens alle 2 s. Damit löst der Watchdog bei fortschreitenden Kämpfen nie aus, wohl aber bei echtem Stillstand.
- Freigabe nach D-006: eigenes Review. Keine Widersprüche zu R-010, R-087, R-094, R-095, R-147 und R-241: Der Watchdog lädt nie neu, er liest nur.
- Ausführung: inline mit TDD (wie D-031). Am Ende ein frischer Gesamt-Review und ein Live-Lauf als Nachweis.

**D-038 – P3b: eigener RunRecorder nach D-005, Export aus dem Overlay, typisierte Pausen, Fortschritt je Bildschirm** (2026-11-26)
- Entscheidung: Das Design steht in `docs/superpowers/specs/2026-11-26-p3b-run-logs-design.md`, gewählt ist Ansatz 2:
  - `RunRecorder` in `core/log`, gefüttert vom BotController, mit Ringpuffer: 10 Runs, je 3000 Zeilen.
  - Entscheidungen tragen ein optionales `trace` mit Optionen, Scores und Konfidenz. In P3b ist es für Karte, Fang, Item und Starter gefüllt, der Rest folgt mit R-116 in P4.
  - Export als Datei aus dem Overlay, mit Kopieren als Fallback.
  - `runs-lib` schreibt nach `runs/` nur nach einem Geheimnis-Scan. Ein Unit-Test prüft alles Eingecheckte.
  - Pausen tragen eine Art: `BotView.pauseKind`, im DOM `#pk-pause[data-kind]`.
  - Fehler aus der MAIN-Welt kommen über `errSeq` im Snapshot und den Bridge-Befehl `errors`.
  - Das Live-Urteil arbeitet mit dem `ProgressTracker`:
    - Bildschirmwechsel zählen nur, wenn die Kombination neu ist.
    - Budgets je Bildschirm: Kampf 120 s, Karte 180 s, sonst 90 s.
    - Nachlauf bis Fortschritt oder Budget.
- Begründung:
  - Ansatz 1 (aus dem Logger ableiten) hat weder Zustand noch Optionen, und der Ring verdrängt Entscheidungen.
  - Ansatz 3 (nur im Live-Test aufzeichnen) gibt es bei echten Nutzer-Runs nicht und übersieht kurze Bildschirme.
  - Die Pausen-Art als Attribut statt als Textpräfix übersteht die Übersetzung der Texte (R-174).
  - Bildschirmwechsel nur als neue Kombination zu zählen, verhindert, dass eine Ping-Pong-Schleife als Fortschritt gilt. Das ist eine Präzisierung von R-254.
- Freigabe nach D-006: eigenes Review. Keine Widersprüche zu R-145 und R-148: Der Recorder liest nie den localStorage, und `runs/` wird gescannt. R-146 bleibt unberührt: `errors` ist ein lokaler Bridge-Befehl ohne Netzwerk. R-237 bleibt unberührt.
- Folgen: Persistenz der Run-Logs über ein Neuladen hinweg fehlt noch und folgt später mit R-109. `runs/` wächst mit jedem übernommenen Run (etwa 50 bis 150 KB je Run). Übernommen werden nur ausgewählte Läufe.
- Ausführung: inline mit TDD (wie D-031 und D-037). Am Ende ein frischer Gesamt-Review und ein Live-Lauf mit `LIVE_SAVE_RUNS=1` als Nachweis.

**D-039 – P3c: Not-Aus über eine Lebendigkeitsmarke, globale Fehler-Handler mit Spiel-Filter, Speicherprobleme als dauerhafter Hinweis; R-109 wird zu P3d** (2026-11-27)
- Entscheidung: Das Design steht in `docs/superpowers/specs/2026-11-27-p3c-not-aus-fehler-speicher-design.md`.
  - **Not-Aus:** `pause()` erhöht eine Epoche. Jede Aktion prüft vorher, ob ihr Tick noch lebt: nach `refresh` und `attachSim`, vor Klick, Taste und Bridge-Befehl, im Actor nach jeder Mikro-Pause. Eine abgebrochene Aktion zählt nicht als Fehlschlag (`outcome: 'aborted'`).
  - **Globale `error`/`unhandledrejection`-Handler nur in der Welt des Bots.** Fehler aus Skripten von `pokelike.xyz` werden ignoriert. Unerwartetes wird vermerkt, steht als `error` im Log, und beim ersten Auftreten erscheint ein Toast. Der Bot pausiert dabei nicht.
  - **Speicher:** `PlatformStorage.set` liefert `'volatile'`, wenn nur der Arbeitsspeicher bleibt. Fehler und `'volatile'` werden zu `view.storageProblem`, einem dauerhaften Hinweis `#pk-storage` mit nächstem Schritt. Die Chrome-Optionsseite zeigt denselben Text.
  - **R-109 (Neuladen) kommt mit R-108, R-229, R-213 und R-214 in ein eigenes Inkrement P3d.**
- Begründung:
  - Ein AbortSignal durch alle Schichten brächte keinen praktischen Unterschied (nach jedem Schlaf folgt ohnehin die Prüfung), wäre aber ein viel größerer Eingriff.
  - Ein Handler in der MAIN-Welt sähe vor allem Fehler des Spiels und könnte im Userscript die Inline-Bridge nicht vom Spiel unterscheiden.
  - Ein Toast allein reicht bei Speicherproblemen nicht, denn der Zustand hält an.
  - Persistente Run-Logs (R-109) brauchen ein Speicherkonzept: Der localStorage-Fallback teilt sich das Kontingent der Spielseite, und große Logs dürfen die Spielstände nie gefährden. R-214 braucht dieselbe Markierung „Run des Bots“.
- Freigabe nach D-006: eigenes Review. Keine Widersprüche zu R-145 (es wird nur gelesen bzw. unter `pkbot.*` geschrieben), R-147 und R-241.
- Ausführung: inline mit TDD (wie D-031, D-037, D-038). Am Ende ein frischer Gesamt-Review.

**D-040 – Fokus Challenge-Modus, alles andere ruht** (2026-11-27)
- Entscheidung: Auf Vorgabe des Nutzers (wörtlich in `docs/AUFTRAG.md`, 2026-11-27) gilt ab jetzt nur noch der Challenge-Modus. Vorrang hat die Arena-Challenge mit Orden-Stufe, danach kommen Tages- und Wochen-Challenge.
  - Spielstärke in Challenges geht vor. Gemessen wird live mit dem bereinigten Spielstand (`tests/fixtures/private/`, nur im Wegwerf-Profil, Tokens entfernt, Cloud blockiert), denn im frischen Profil sind Challenges gesperrt (R-227).
  - Ruhend sind Story (R-038 und alle Story-spezifischen Punkte), Battle Tower, Pokésort und das Inkrement P3d (R-109, R-108, R-229, R-213, R-214). Sie werden nicht gestrichen und kommen später wieder dran.
  - Erstes Ziel: eine Baseline in der Arena-Challenge (Siegquote, Orden, Todesursachen aus den Run-Logs), danach gezielte Verbesserungen mit Messung vorher und nachher.
- Begründung: Die früheren Anforderungen nennen „Challenges (Schwerpunkt)“ (R4.2). Ich habe trotzdem nach dem Story-Ziel des Hauptauftrags getestet und entwickelt. Das war ein Fehler: Die Livetests liefen im frischen Profil, in dem nur Story geht.
- Folgen: Die Phasenfolge bleibt formal bestehen (P3 ist die aktuelle Phase), aber die Arbeit folgt diesem Fokus. Das Review-Tor P3 wird auf den Challenge-Modus bezogen.

**D-041 – Overlay und Einstellungen für den Challenge-Modus** (2026-11-27, Wunsch des Nutzers)
- Entscheidung:
  - **Aufbau:** Status mit Farbe und Wort (Läuft / Pausiert / Bereit) → eine Hauptaktion Start/Pause (Orden-Gold) plus „Schritt“ → Hinweise (Pause mit deutscher Überschrift je Art, Speicher, Version, Tipp) → Run-Karte.
  - **Run-Karte:** Challenge und Stufe, eine Etappen-Leiste mit 9 Feldern (8 Arenen und Liga) als einziges auffälliges Element, nächster Boss, simulierte Chance in Farbe und Prozent, Team mit Level und KP-Balken.
  - **Darunter:** „Zuletzt“, Runs, die eingeklappten „Einstellungen“ (darin „Erweitert“) und „Mehr“ (Log kopieren, Runs exportieren, Technik, Log).
  - **Einstellungen:** vorne nur Challenge-Art, Orden-Stufe (nur Arena), Starter aus dem PC, neu starten, Anhalten nach N Runs. Unter „Erweitert“: Tempo, Hänger-Erkennung, Fortsetzen, Team-Reihenfolge, Shinys, Benachrichtigungen. Modus, Variante, Region und Charakter entfallen (D-040).
  - **Gestaltung:** Nachtblau passend zum Pixel-Himmel des Spiels, `color-scheme: dark` (behebt die unlesbaren nativen Selects aus dem UI-Vorbefund P2), Symbole als Inline-SVG, Touch-Ziele mindestens 44 px, Raster 4/8/12/16/24.
  - **Auf dem iPhone (≤ 520 px):** unten angedockt mit Safe Area, höchstens 60 % Höhe, Schrift 16 px. Eingeklappt bleibt eine Pille mit Status und Start/Pause.
- Begründung:
  - Der Nutzer will Overlay und Einstellungen auf die Challenge zugeschnitten.
  - UI.md §3a verlangt Status vor Details und eine primäre Aktion.
  - Die Etappen-Leiste zeigt den Fortschritt einer Challenge ohne Lesen.
- Folgen:
  - Der Knopftext bleibt exakt „Start“/„Pause“, weil der Live-Test ihn liest (Unit-Test sichert das).
  - Die Tests warten auf `#pk-toggle` statt auf `#pk-bridge`, das jetzt unter „Mehr“ liegt.
  - Die ui-reviewer-Runden nach UI.md folgen am Review-Tor. Die Pille verdeckt am unteren Rand noch Teile der Spielnavigation, sie lässt sich aber verschieben (R-002, P5).

**D-042 – Poké-Mart-Knoten: verlassen, nichts verkaufen** (2026-11-27, Fund beim Abgleich mit dem alten Strategist-Skript)
- Befund im Spielcode v3.8 (entschlüsselt, nur lesend):
  - Der Knotentyp heißt `pokemart`, nicht `poke_mart`. Unsere Tabellen kannten nur den falschen Namen.
  - `doPokeMartNode` nutzt den Relikt-Bildschirm mit. Die Taschen-Items stehen als `#passive-choices .item-card.passive-card` da, „Verlassen“ ist `#btn-skip-passive`. Ein Klick auf eine Karte **verkauft** das Item gegen ein Sonderbonbon, und der Bildschirm baut sich mit dem Rest neu auf. Die Relikt-Logik hätte so ein Item nach dem anderen verkauft.
  - Es fließen keine Pokédollar (R-237 bleibt unberührt). Mart-Knoten gibt es nur in der Endlos-Challenge (`challengeEndless2`) ab Karte 31. Arena-, Tages- und Wochen-Challenge haben keine, und in den Messungen kam keiner vor.
- Entscheidung:
  - Erkannt wird der Mart am Knoten, den das Spiel gerade ausführt (`state.currentNode`, das `onNodeClick` vor dem Knoten setzt), nicht am Bildschirm. Ein „?“-Knoten wird nie zum Mart (`resolveQuestionMark`).
  - Dort klickt der Bot „Verlassen“ und verkauft nichts. Die Relikt-Simulation entfällt.
  - Auf der Karte ist der Knoten 0 wert (ein verschenkter Schritt).
- Begründung: Ob ein Item in der Tasche wirklich nutzlos ist, kann der Bot noch nicht sicher beurteilen. Nichts verkaufen ist der Weg ohne Verlust. Gezieltes Verkaufen kommt erst, wenn die Endlos-Challenge dran ist.
- Ohne Bridge-Daten fehlt das Signal, und der Bot würde den Mart wie eine Relikt-Wahl behandeln. Das ist hingenommen, weil der Knoten nur im nicht gewählten Endlos-Modus vorkommt und Bridge-lose Runs ohnehin eingeschränkt sind.

**D-043 – Liga: nur die verbleibenden Gegner simulieren, Reihenfolge nach Siegchance und Fortschritt** (2026-11-27, Änderung 2)
- Befund aus der Messung `chal3`:
  - 5 von 5 neuen Runs erreichten die Liga, eine Kette aus 5 Trainern ohne Heilung. Sie schlugen jeweils 3 bis 4 davon.
  - In allen Liga-Kämpfen griff nur das erste Mitglied an. Mewtu ging mit 11 % KP in den Champion-Kampf, die anderen fünf hatten volle KP.
  - Ursache: `endlessBossChain` simulierte vor jedem Liga-Kampf **alle** 5 Gegner, auch die schon besiegten. Mit dem angeschlagenen Team ergab das immer 0 %, also brachte keine Reihenfolge einen Gewinn, und der Bot stellte nie um.
  - Das Spiel merkt sich den Stand in `state._erGauntlet = { nodeId: bossPrepKey('gauntlet'), idx }` und setzt ihn vor jedem Kampf.
  - Die Vorschau „dann Liga ~90 %“ war nie eine Siegchance, sondern der Anteil der geschlagenen Liga-Gegner.
- Entscheidung:
  - **Kette ab dem aktuellen Gegner:** `remainingGauntlet` beginnt bei `idx`, aber nur, wenn `nodeId` zum aktuellen Knoten passt. Für die Vorschau (`ahead > 0`) zählt immer die ganze Liga.
  - **Reihenfolge:** `simulateBoss` liefert zusätzlich `progress`, den Anteil der Kette, der im Schnitt geschlagen wird. Bewertet wird mit Siegchance + 0,25 × Fortschritt, umgestellt wird ab einem Gewinn von 0,04.
    - Die Siegchance bleibt vorn.
    - Ist ein Gesamtsieg außer Reichweite, entscheidet, wie weit eine Reihenfolge kommt. Dann führt zum Beispiel ein gesundes Mitglied statt eines angeschlagenen.
  - Texte: Die Vorschau heißt jetzt „~N % of the fights“, der Kampfstart nennt den Fortschritt mit.
- Begründung:
  - Der Spielcode ist eindeutig. Ein besiegter Gegner wird nicht erneut bekämpft (`for (YOg = idx; …)`), also darf ihn die Simulation auch nicht erneut zählen.
  - Der Fortschritt ist das glattere Signal, solange 40 Stichproben für einen Gesamtsieg nichts zeigen.
- Prüfung: `tests/unit/league.test.ts`, danach eine Live-Messung `chal4` gegen `chal3`.

**D-044 – Arena-Challenge: Relikte und Fänge auch gegen die echte Liga bewerten** (2026-11-27, Änderung 3)
- Befund (Spielcode v3.8, GAME_RECON §9 „Liga der Arena-Challenge“):
  - Die Liga steht ab dem Start des Runs fest (`endlessState.wtGauntletPick`). Mit Lv 106–124 für die Top 4 und Lv 135–140 für den Champion ist sie viel stärker als jede Arena (zuletzt Lv 102).
  - Gegen die Arenen zeigt die Simulation fast immer 100 %. Fänge und Relikte wurden deshalb nach Basiswerten bzw. Typ-Heuristik gewählt („relic for Fighting, synergy −1“), ohne Blick auf das Ziel, an dem jeder Run scheitert.
- Entscheidung:
  - **Liga nachbauen:** `arenaLeagueSpecs` rechnet die Level genau wie `rollWorldTournamentRegion` (rein, getestet). `leagueSpecs` liest dafür nur den Spielzustand und ruft `buildWtTrainer` auf, das reine Daten liefert. Im letzten Gebiet nimmt der Bot die echte Liga der Karte.
    - Den zweiten Champion (Ordensregel 7) würfelt der Bot nie selbst. Er zählt erst, wenn das Spiel ihn gewählt hat.
  - **Team projizieren:** Die drei Stärksten werden auf das typische Ankunftslevel gebracht (Arena 8 minus 6), alle mit vollen KP. Entwicklungen werden nicht vorweggenommen.
  - **Bewertung:** Fang- und Relikt-Simulation rechnen zusätzlich den Anteil der Liga-Kämpfe, die im Schnitt gewonnen werden. Er geht mit 0,25 in den Wert ein: Wert = Arena + 0,6 × nächste Arena + 0,25 × Liga.
    - Bei echtem Risiko in einer Arena überwiegt die Arena.
    - Sind die Arenen sicher, entscheidet die Liga. Das schlägt auch den Basiswert-Gleichstand aus Änderung 1, sobald der Unterschied über 0,03 liegt, also etwa einen halben Liga-Kampf.
  - Der Liga-Teil läuft mit der halben Stichprobenzahl, um die Zeitgrenzen der Simulation einzuhalten.
  - Die Begründungen im Log nennen den Liga-Anteil („league N % of the fights“).
- Begründung: Jeder Run der Messungen `chal1` und `chal3` endete in der Liga. Ein Bewertungsziel, das alle Optionen gleich gut findet, liefert kein Signal. Die Liga ist das einzige Ziel, das sie unterscheidet, und sie ist schon beim Start bekannt.
- Grenzen:
  - Ohne Entwicklungen wird ein frischer Fang auf Ankunftslevel unterschätzt, wenn er sich noch stark entwickelt. Das gleicht der Basiswert-Vergleich aus Änderung 1 nur teilweise aus.
  - Die Liga-Level hängen an Konstanten des Spiels. Ändert ein Update sie, rechnet der Bot falsch, bis die Version geprüft ist (R-077).
- Prüfung: `tests/unit/league.test.ts` (Level-Rechnung, Lesen des Spielzustands ohne Änderung, Entscheidung bei Gleichstand), danach Live-Messung gegen `chal4`.

**D-045 – Mega-Steine schützen, gehaltene Items nur gegen deutlich bessere tauschen** (2026-11-27, Live-Fund `chal5`)
- Befund:
  - Beim Ausrüsten eines gefundenen Items nahm der Bot, wenn niemand eine freie Hand hatte, einfach das erste bzw. stärkste Mitglied. So ersetzte er den Mega-Stein des PC-Starters (Mega-Mewtu Y) schon auf Karte 1 durch einen Experten-Gürtel, danach durch ein Wahlband. Den ganzen Run lang kämpfte Mewtu ohne Mega-Form. In `chal3` und `chal4` ist das in fast jedem Run zu sehen („Mega Mewtwo Y“ wird zu „Mewtwo“).
  - Außerdem gab er ein Kangaskhanit an Elevoltek. Ein Mega-Stein wirkt nur bei seiner eigenen Art.
  - Ein Run verlor deshalb schon gegen die erste Arenaleiterin, mit Mewtu ohne Mega-Form als einzigem Mitglied.
- Entscheidung (`chooseEquipHolder`):
  - Einen gehaltenen Mega-Stein ersetzt der Bot nie. Erkannt wird er an `heldItem.isMegaStone` (neu `Mon.heldMega` aus der Bridge), ersatzweise an der Endung „-ite“ (außer `eviolite`).
  - Mega-Steine gehen nur an die passende Art: gemeinsamer Namensanfang von mindestens 5 Buchstaben, etwa `abomasite` und Abomasnow.
  - Ein vorhandenes Item wird nur gegen ein klar besseres getauscht (Wert mindestens 1 höher). Sonst kommt das neue Item in die Tasche (`#btn-equip-to-bag`).
  - Die Tasche öffnet der Bot nur, wenn es wirklich einen Träger gibt. Sonst gäbe es eine Schleife aus Öffnen und Zurücklegen.
- Begründung: Der Mega-Stein ist die größte Einzelstärke des PC-Starters. Ihn gegen ein Allzweck-Item zu tauschen, schwächt den ganzen Run.
- Grenze: Die Zuordnung eines Steins zur Art läuft über den Namen. Spätere Formen derselben Linie (Taubsi zu Tauboss) passen deshalb auch. Das schadet nicht, der Stein wirkt nach der Entwicklung.
- Prüfung: `tests/unit/items.test.ts` („held items never cost a Mega Stone“), `tests/unit/engine.test.ts` („equip dialog … to the bag“), dann Messung `chal6`.

**D-046 – Neue Mitglieder haben auf der Route einen eigenen Wert** (2026-11-28, Änderung 5, Live-Fund `chal6`)
- Befund:
  - Seit Mega-Mewtu Y seinen Mega-Stein behält (D-045), gewinnt es jede simulierte Arena allein mit 100 %. Die Routenwahl mit voller Simulation zählte für Fang-Knoten nichts. Ein frischer Fang liegt unter dem Level des Starters und senkte sogar den Durchschnitt aller Level, der mit 2,5 je Level in den Wert eingeht.
  - In `chal6` blieb das Team deshalb in 2 von 5 Runs bis Etappe 4 bzw. 5 bei einem einzigen Pokémon. Die Liga erreichte es mit 2 bis 3 bzw. 5 Mitgliedern. Ergebnis: 0 Siege in 4 abgeschlossenen Runs.
- Entscheidung:
  - `teamBuildValue` zählt die Knoten `catch`, `legendary` und `shiny` auf dem Pfad, höchstens so viele, wie Plätze frei sind.
  - Mitglied 2 und 3 bringen je 20, Mitglied 4 bis 6 je 12. Das wird mit der Überlebenschance gewichtet, ein riskanter Fang-Pfad schlägt also keinen sicheren.
  - Bei vollem Team hat ein Fang-Knoten keinen Zusatzwert.
- Begründung:
  - Die Liga besteht aus 5 Trainern mit je 6 Pokémon ohne Heilung. Ein Einzelkämpfer kann sie nicht schlagen, egal wie stark er ist.
  - 20 gleicht den typischen Level-Nachteil eines Fangs aus (rund 5 Level Durchschnitt, also 12,5). Gegen Arena-Risiko kommt er nicht an.
- Prüfung: `tests/unit/sim-route.test.ts` („team building“), danach Messung `chal7`.

**D-047 – Korrektur zu D-046: Ein neues Mitglied ist etwa einen Kampf wert, der Level-Wert zählt nur das Start-Team** (2026-11-28, Änderung 6, Messung `chal7`)
- Befund aus `chal7` (Änderungen 1–5, Stufe 3): 0 Siege in 5 abgeschlossenen Runs. Das Team war zwar ab Etappe 2 bis 3 voll, kam aber viel schwächer in der Liga an.
  - Durchschnittslevel in der Liga: `chal5` 95, `chal6` 85, `chal7` 69.
  - Kämpfe (Wild und Trainer) pro Run: `chal5` etwa 34, `chal7` etwa 28. Jeder ausgelassene Kampf kostet jedes lebende Mitglied 2 Level (`applyLevelGain`).
  - D-046 hatte ein neues Mitglied so hoch bewertet wie vier gewonnene Kämpfe (20 bzw. 12 gegen 5 je Kampf).
  - Dazu kommt Flächenschaden auf die wartenden Mitglieder (Spread, Wetter). Er besiegt schwache Mitglieder nach und nach, und besiegte Pokémon bekommen keine Level. In einem Run lag Mega-Mewtu bei Lv 86, der Rest bei Lv 33–48.
- Entscheidung:
  - Die eigentliche Ursache aus D-046 wird an der Wurzel behoben. Das Durchschnittslevel einer Route zählt nur die Mitglieder, mit denen die Route beginnt. Ein frischer Fang drückt es also nicht mehr (`simulatePaths`).
  - Ein neues Mitglied ist damit nur noch etwa einen Kampf wert: 6 für Mitglied 2–3, 3 für 4–6.
- Begründung: Die Liga verlangt beides, ein volles Team und hohe Level. Mit Lv 106–140 bei den Gegnern wiegt jeder Kampf schwer. Ein Fang soll einen Kampf ersetzen dürfen, aber nicht mehrere.
- Prüfung: `tests/unit/sim-route.test.ts` („team building“: Fang gegen einen Kampf ja, gegen zwei nein), danach Messung `chal8`.

**D-048 – Liga-Bewertung mit gemessenem Level-Fortschritt statt fester Annahme, keine Level-Grenze im Endlos-Modus** (2026-11-28, Änderung 7, Messung `chal8`)
- Befund aus `chal8` (Änderungen 1–6, Stufe 3): 1 Sieg in 4 abgeschlossenen Runs, 3× Niederlage in der Liga. Durchschnittslevel in der Liga 87 (`chal7`: 69, `chal5`: 95).
  - Für die drei Teams, die später in der Liga verloren, zeigte die Liga-Bewertung bei den letzten Fängen 80–100 % der Kämpfe.
  - Ursache: D-044 projizierte das Team auf ein festes Ankunftslevel (Arena 8 − 6 = 96). Die Teams kamen aber mit Ø 69–88 an. Bei so viel Optimismus lagen fast alle Optionen bei 80–100 %, und die Liga unterschied sie kaum noch.
  - Außerdem deckelte die Simulation projizierte Level bei 100. Im Endlos- und Challenge-Modus hat das Spiel keine Grenze (`applyLevelGain(..., isEndlessMode ? Infinity : 100)`), Mega-Mewtu erreichte Lv 109.
- Entscheidung:
  - **Projektion aus dem aktuellen Stand:** `leagueBoost(stage)` ergibt rund 9,5 Level pro verbleibender Karte, gerechnet ab Kartenmitte (8,5 − Etappe). Gemessen wurden etwa +9,5 bis +10 Level pro Karte in `chal5` und `chal8`. Liegt ein Run unter der Kurve, sieht die Liga-Bewertung das jetzt.
  - **Level-Grenze wie im Spiel:** keine im Endlos-Modus, 100 in der Story (`levelCap()`).
- Begründung: Eine Bewertung, die schwache Teams für fast sicher hält, trifft keine Unterschiede. Gemessene Werte sind ehrlicher als eine Annahme.
- Prüfung: `tests/unit/league.test.ts` („leagueBoost“), danach Messung `chal9`.

**D-049 – Carry-Bauweise: Ein Pokémon trägt den Run** (2026-11-28, Wunsch des Nutzers nach der Meta-Recherche)
- Befund:
  - Nach 7 Änderungen an Einzelentscheidungen standen 3 Siege in rund 35 Runs. Die 60-Minuten-Messung `chal9` brachte 0 von 8.
  - Die Community-Meta (pokelike-guide.fr, YouTube-Zusammenfassungen, STRATEGY.md „Meta“) empfiehlt eine feste Bauweise: „Slaking carries a whole run alone … max HP and crit passives first“. Dazu „levels are the strongest resource“.
- Entscheidung (`src/core/strategy/carry.ts`, Schalter `FLAGS.carry`, Standard an):
  - **Carry:** der Starter (`_isStarter`), sonst das höchste Level.
  - **Relikte:** Prioritäten 0–5 für den Carry. Ganz oben stehen Focus Sash, Razor Claw, Power Bracer, Oran Berry, Big Root, HP Up und Stardust. Typ-Relikte zählen nur für den Typ des Carrys (4). Gegen einen Carry arbeiten Pure Incense, Lax Incense, Prism Scale und Eject Pack.
    - Gewicht 0,02 je Punkt neben dem simulierten Wert: Bei echtem Risiko entscheidet die Simulation, bei Gleichstand der Carry.
    - Beim Ersetzen zählt die Differenz zwischen neuem und abgelegtem Relikt.
  - **Level und Stärke:** Sonderbonbon, Mondstein (erzwungene Entwicklung), TM, Glücks-Ei und der Attacken-Lehrer gehen an den Carry, wenn das Spiel es erlaubt.
  - **Fänge:** Bei Gleichstand bevorzugt der Bot den Typ des Carrys, weil das den Typbonus stapelt, etwa Normal für Slaking (+25 % KP je Stufe) oder Psycho für Mewtu (Flächenschaden).
  - **Reihenfolge:** Ein gesunder Carry vorne wird auf der Karte nicht nach hinten getauscht. Die Liga-Reihenfolge entscheidet weiter die Simulation (D-043).
    - **Nachtrag (erste Minuten von `chal10b`):** Diese Regel war falsch. Nach jedem Sieg bekommt jedes Mitglied Level, das noch steht, egal wer gekämpft hat. Ein noch schwacher Carry (Slakoth) fiel vorne oft um und bekam dann keine Level. Außerdem holte nichts den Carry zurück, nachdem die Boss-Reihenfolge jemand anderen nach vorne gestellt hatte (Xatu). Die Führungsregel auf der Karte lief bisher nur ohne Simulation, also praktisch nie.
    - Jetzt gilt auch mit Simulation: Auf der Karte führt das stärkste gesunde Mitglied (`leadSwap`, mindestens 15 % stärker). Ein schwacher Carry bleibt so geschützt hinten. Ein Carry, der der Stärkste ist (Mega-Mewtu), kommt nach vorne zurück.
    - Die beiden ersten Messungen wurden nach etwa 10 Minuten abgebrochen und mit diesem Stand neu gestartet.
  - Legendär-Status kommt neu aus der Bridge (`LEGENDARY_ID_SET`, nur gelesen) für Legend Might und Legend Aegis.
- Messung: zwei Messungen parallel mit je 60 Minuten, Stufe 3, Wartezeit 150 ms. A ist Mega-Mewtu Y (automatischer Starter), B ist Slakoth (`LIVE_STARTER=287`), die „Slaking carry“-Strategie aus dem Guide.
- Prüfung: `tests/unit/carry.test.ts` mit Mutationsproben (Gewicht 0 bzw. Lehrer-Regel aus → Test rot).

**D-050 – Starter automatisch: der beste Carry nach der Endform** (2026-11-28, Wunsch des Nutzers: „flexibel sein und auf alle sinnvollen Pokémon achten“)
- Befund:
  - „Automatisch“ nahm bisher das Pokémon mit der höchsten Basiswert-Summe der **gezeigten** Form. Der PC zeigt aber die Grundform einer Linie, also Slakoth mit BST 280 statt Slaking mit 670. Starke Spätentwickler fielen so durch, gewählt wurde Mega-Mewtu Y.
  - In der Messung `chal10` gewann Slakoth als Carry 3 von 8 Runs, Mega-Mewtu 1 von 8.
  - Bei Tages- und Wochen-Challenges filtert das Spiel den PC selbst. Bei Monotype zeigt es nur den Typ („gamePc.typeOnly“), bei der Baby-Challenge nur Babys, ohne Entwicklung (`challengeNoEvo`).
- Entscheidung:
  - **Carry-Potenzial** (`carryPotential`): KP × stärkerer Angriffswert × Wurzel der mittleren Verteidigung, geteilt durch 1000. Das ist der „offensive Tank“ aus dem Guide. Werte: Slaking 218, Arceus 158, Mewtu 155.
  - **Bewertet wird die Endform der Linie** (`resolveEvoForLevel(id, 100)`, Bridge `speciesStats`, nur gelesen). Bei verbotener Entwicklung zählt die gezeigte Form.
  - Dazu wie bisher Buff-Punkte (+0,5 % je Punkt), Shiny/Aurora (×1,08) und Mega-Stein (×1,12). Fehlen die Werte, steht die BST ein.
  - Gewählt wird nur aus dem, was das Spiel zeigt. Bei „nur Typ X“ ist das also automatisch der beste Carry dieses Typs.
  - Ein im Menü gewählter Starter hat weiter Vorrang. Die Option heißt jetzt „Bester Carry (automatisch)“.
- Ergebnis für den PC des Spielstands: 1. Slakoth → Slaking (shiny, 50 Buff), 2. Regigigas, 3. Mampfaxo → Relaxo, 4. Giratina.
- Prüfung: `tests/unit/carry.test.ts` („PC starter: the best carry by its final form“), dann Live-Messung in Arena- und Tages-Challenge.

**D-051 – Der Carry bekommt die besten passenden Items, Typ-Relikte zählen je Teammitglied** (2026-11-28, Frage des Nutzers nach sinnvollen Relikten, Items und Synergien; Auswertung `chal11`)
- Befund aus den Runs von `chal11`:
  - Die Relikte passten meist: Normal-Relikte für Slaking (Poké Doll, Normal Tera Shard, Normalium Z, Life Orb), Geist-Relikte für das Geist-Team.
  - Für Giratina (Geist/Drache) zählten Drachen-Relikte aber gleich viel wie Geist-Relikte. Dabei helfen Drachen-Relikte nur Giratina, Geist-Relikte allen sechs.
  - **Items:** Lapras bekam das Wahlband und Chaneira den Seidenschal, während Slaking Überreste hielt. Ein Run ging mit dem Glücks-Ei am Carry in die Liga. Ursache: Freie Hände gingen immer vor, der Carry bekam nach seinem ersten Item nie ein besseres.
- Entscheidung:
  - **`holdValue(item, Pokémon)`:** Wert eines Items in der Hand eines bestimmten Pokémon.
    - Wahlband nur für physische Angreifer, Wahlbrille nur für spezielle.
    - Typ-Items nur für den passenden Attacken-Typ.
    - Glücks-Ei zählt 4, weil es im entscheidenden Kampf nicht hilft.
    - Der eigene Mega-Stein ist unantastbar.
  - **Carry zuerst:** Ist ein Item für den Carry mindestens 0,5 mehr wert als sein jetziges, bekommt er es auch dann, wenn andere eine freie Hand haben. Das alte Item geht in die Tasche und später an ein anderes Mitglied (D-045).
  - **Typ-Relikte:**
    - Für den Typ des Carrys: Grundwert 4 plus 0,5 je weiteres Mitglied mit dem Typ, höchstens 6.
    - Für einen Typ, den der Carry nicht hat: 0,5 je Mitglied ab zwei Mitgliedern, höchstens 3.
- Prüfung: `tests/unit/carry.test.ts` („held items: the carry gets the best fitting item“, „type relics count for every member“), danach Messung `chal12a/b`.

**D-052 – Starterwahl: Frühphase zählt, kein pauschaler Mega-Aufschlag** (2026-11-28, Messung `chal13`)
- Befund aus dem Starter-Vergleich in der Arena-Challenge, Stufe 3:

  | Starter | Siege | Frühe Niederlagen |
  |---|---|---|
  | Slakoth → Slaking | 10 von 24 | 6 (Etappe 1–2) |
  | Regigigas | 4 von 8 | 0 |
  | Giratina | 2 von 8 | 0 |
  | Mega-Mewtu Y (`chal10a`) | 1 von 8 | – |

  Die Bewertung aus D-050 schaute nur auf die Endform und gab dem Mega-Stein pauschal ×1,12. Das war geschätzt, nicht gemessen.
- Entscheidung (`earlyFactor`, `pcStarterScore`):
  - **Frühphasen-Faktor:** 0,72 + 0,28 × min(1, Potenzial der gezeigten Form ÷ Potenzial der Endform). Die Werte stammen aus der Messung: Slakoth (Verhältnis 0,11) überstand die Etappen 1–2 in etwa 75 % der Runs, Starter ohne Entwicklung in 100 %.
  - **Kein Mega-Aufschlag mehr**, bis eine Messung ihn stützt. Der Stein bleibt trotzdem immer beim Besitzer (D-045).
  - Ergebnis für den PC des Spielstands: 1. Regigigas (231), 2. Giratina (222), 3. Slakoth → Slaking (221), 4. Dialga, 5. Reshiram, 6. Mega-Mewtu (209).
- Grenze: Die Stichproben sind klein (je 8 Runs). Die Reihenfolge der vorderen drei ist knapp und kann sich mit weiteren Messungen ändern.
- Prüfung: `tests/unit/carry.test.ts` („the early phase counts too“), dann zwei parallele Arena-Messungen mit automatischer Wahl (`chal14a/b`).

**D-053 – Teilschaden im verlorenen Kampf zählt als Fortschritt** (2026-11-28, Messung `chal14`)
- Befund: In 7 von 8 Liga-Niederlagen von `chal14a/b` scheiterte das Team am Champion, nachdem es die Top 4 geschlagen hatte. Die Simulation zählte einen verlorenen Kampf als 0. Fänge, Relikte, Routen und Reihenfolgen, die den Champion fast besiegen, sahen damit genauso aus wie solche, die gar nichts ausrichten. Für den letzten und entscheidenden Kampf fehlte jedes Signal.
- Entscheidung:
  - `fightChainCount` liefert gewonnene Kämpfe plus den Anteil der abgenommenen KP im verlorenen Kampf (`dealtShare` über das `eTeam` von `runBattle`, das Spiel gibt dort die Kampfkopien mit `currentHp` und `maxHp` zurück). Der Anteil ist auf unter 1 begrenzt, ein voller Sieg bleibt exakt die Zahl der Kämpfe. Damit bleibt `=== teams.length` die Siegprüfung, und die Siegquoten ändern sich nicht.
  - Alle Fortschrittswerte erben das: Kette vor der Liga (`progress` der Szenarien), Routen-Simulation, Liga-Anteil bei Relikten und Fängen, zweite Karte im Voraus.
  - Begründung auf der Karte: Bei 0 % Erfolg steht „~N % of the way“ statt des Level-Schnitts von 0 erfolgreichen Runs.
- Alternative verworfen: KO-Zahl statt KP-Anteil. Sie ist gröber (ein Champion mit 6 Pokémon gibt nur 6 Stufen) und unterscheidet nicht zwischen „letztes Pokémon fast besiegt“ und „unberührt“.
- Prüfung: `tests/unit/sim-partial.test.ts` (Teilschaden, volle Siege exakt, Champion nach den Top 4, Begründung auf der Karte), dann Messung `chal15a/b`.
- **Ergebnis (2026-11-28): nicht besser, Standard wieder aus.** `chal15a/b` gewann 7 von 20, der parallele A/B-Test `chal16` 5 von 9 (aus) gegen 6 von 10 (an). Zusammen: an 13 von 30 (43 %), aus 15 von 27 (56 %, mit `chal14`). Der Teilschaden bleibt als Schalter `partialDamage` im Code, der Standard ist `false` (Regel: Standard = beste gemessene Konfiguration). Die Begründung „~N % of the way“ auf der Karte bleibt.

**D-054 – Fair Play: Der Bot spielt nie Ranked** (2026-11-28, Patch Notes v3.9 vom 2026-11-27)
- Befund:
  - v3.9 bringt „Ranked“: Gen-1-Kanto-Runs, in denen Arenaleiter und Champion Teams echter Spieler nahe dem eigenen Rang nutzen. Die Wertung steigt oder fällt je Run, und der Server prüft jeden Ranked-Run.
  - Ranked öffnet sich über die Karte „Multiplayer“ (`#btn-multiplayer`, „Play Ranked“) eingebettet (`#rk-embed` mit iframe, URL mit `embed=1`) oder als eigene Seite (`window.PK_RANKED_SITE`). Während eines Matches gibt es `#ranked-match-overlay` und `pk.active`. Gelesen am 2026-11-28 im Spielcode, nur lesend.
- Entscheidung:
  - **Ein Bot in einer Rangliste gegen echte Spieler ist unfair**, auch wenn es niemand verbietet. Der Bot spielt Ranked deshalb nie, unabhängig von den Einstellungen.
  - Der Wächter sperrt `#btn-multiplayer`, `.title-mode-card--multiplayer`, `#rk-embed`/`.rk-embed` und `#ranked-match-overlay` samt Kindern.
  - Erkennt der Bot einen Ranked-Kontext, pausiert er vor jeder anderen Entscheidung mit dem Hinweis „Ranked ist offen – der Bot spielt nie gegen echte Spieler“. Erkennungsquellen sind die Bridge (Seiten-Flag, aktiver Run) und das DOM (eingebettete Ansicht, Overlay, `html.pk-embed`).
  - In der eingebetteten Ranked-Ansicht läuft der Bot gar nicht: Chrome-Inhaltsskripte nur im obersten Frame, Userscript mit `@noframes`. Beides gilt schon, die Bedingung ist jetzt aber begründet und dokumentiert.
- Nebenbefund aus derselben Prüfung: v3.9 wählt mit den Tasten 1 und 2 den linken oder rechten Pfad auf der Karte, aber nur **ohne** Shift (`_shiftLike`). Der Bot tauscht die Spitze mit Shift+1…6, das trifft weiter `swapPartyLeadWith`. Es gibt also keinen Konflikt.
- Prüfung: `tests/unit/ranked.test.ts`, R-042 und R-261.

**D-055 – Volles Team: Der Tausch folgt dem Plan der Fang-Simulation** (2026-11-28, Auswertung `chal14`/`chal15`)
- Befund: Mit vollem Team simuliert `simulateCatch` jeden Kandidaten so, dass er das Mitglied mit dem niedrigsten Level ersetzt, und bewertet das gegen Arena, nächste Arena und Liga. Der Tausch-Bildschirm danach entschied aber neu nach Rohwert (`chooseRelease`, `monScore`):
  - 14-mal „ist schwächer als jedes Mitglied – Team behalten“. Damit war der gefangene Kandidat verloren.
  - 34-mal wurde „das schwächste“ Mitglied nach Rohwert freigegeben, nicht unbedingt das simulierte.
  - Beispiele auf der Liga-Karte von verlorenen Runs: Mantine mit Wert 0,40 → 1,25 und Meganium mit 0,33 → 0,46. Beide Male behielt der Tausch das alte Team.
- Entscheidung:
  - `decideCatch` merkt sich bei vollem Team, wen die Simulation ersetzt hat (`plannedRelease`: Neuling, freizugebendes Mitglied, Begründung). Die Regel ist dieselbe wie in der Simulation: das erste Mitglied mit dem niedrigsten Level.
  - `decideSwap` gibt genau dieses Mitglied frei, wenn der Neuling passt. Fehlt das Mitglied oder ist es ein anderer Neuling (Legendären- oder Geschenkknoten), gilt die alte Regel.
  - Der Plan gilt bis zum nächsten Fang. So entscheidet ein wiederholter Klick auf demselben Bildschirm gleich.
- Grenze: Die Simulation probiert nur das Mitglied mit dem niedrigsten Level als Ersatz aus. Jedes Mitglied durchzuspielen kostet etwa sechsmal so viel Rechenzeit und folgt, falls die Messung es nahelegt.
- Prüfung: `tests/unit/catch-swap.test.ts`, dann Messung.

**D-056 – Ein Fang ersetzt nie den Carry** (2026-11-28, Messung `chal17`)
- Befund: Mit D-055 folgte der Tausch der Regel der Fang-Simulation: „das erste Mitglied mit dem niedrigsten Level“. Alle Mitglieder, die stehen, bekommen +2 Level je Kampf und haben deshalb oft dasselbe Level. Dann traf die Regel Platz 1, und dort steht meist der Carry. In `chal17` gab der Bot dreimal Regigigas frei („release Regigigas for Golem“).
  - Die Simulation selbst bewertete Fänge mit vollem Team schon vorher so, als ersetzten sie den Carry. Die alte Tausch-Regel (Rohwert) hatte das nur zufällig verdeckt.
  - Dieselbe Regel galt in der Routen-Simulation für Legendäre, die dem vollen Team beitreten.
- Entscheidung: Eine gemeinsame reine Funktion `releaseIndex` (`src/core/bridge/release.ts`) für Fang-Simulation, Routen-Simulation und Tausch-Plan:
  - nie der Carry (Starter, `_isStarter` bzw. `isStarter`)
  - sonst das niedrigste Level, bei Gleichstand die schwächere Art (Summe der Basiswerte), bei vollem Gleichstand das hinterste Mitglied
- Prüfung: `tests/unit/release.test.ts`, `tests/unit/catch-swap.test.ts` („never the carry, even when every member has the same level“). Ohne die Änderung schlägt der zweite Test fehl.


**D-057 – Der Tausch-Bildschirm simuliert jede Wahl selbst** (2026-11-29, Messung `chal18`)
- Befund: In `chal18` lief der Tausch bei vollem Team 17-mal ohne jede Simulation, 12-mal mit „release weakest“ und 5-mal mit „keep team“. Alle Fälle kamen von Legendär- und Shiny-Knoten. Dort gibt es keinen Plan aus der Fang-Simulation (D-055), also entschied der Rohwert.
  - Legendäre treten fast auf jeder Karte bei. Ihr Tausch formt das Team für die Liga mit, in der fast alle Niederlagen fallen.
- Entscheidung: Bei vollem Team simuliert die Brücke (`simulateSwap`) „Team behalten“ und das Ersetzen jedes Mitglieds außer dem Carry.
  - Bewertet wird wie beim Fang: aktueller Boss, nächster Boss und Anteil der Liga.
  - Alle Optionen laufen mit denselben Seeds (gemeinsame Zufallszahlen). Unterschiede kommen so vom Team, nicht vom Glück.
  - Den Neuling nimmt sie nach einem Fang aus `state.savedCatch`. Nach Legendär- und Shiny-Knoten steckt er nur in einer Closure von `showSwapScreen`. Dann baut sie ihn wie das Spiel nach: gleiche Art, gleiches Level, Shiny laut Karte, Attackenstufe 2 für Legendäre (`createInstance`).
  - Dauerhafte Vitamin-Boni lässt sie weg, denn `loadBuffsIntoPokemon` ruft die Integritätsprüfung des Spiels auf, und die ruft der Bot nie auf.
- Die Engine (`chooseSwapSim`) behält die bisherige Wahl, also den Fang-Plan oder sonst die alte Regel. Sie wechselt nur, wenn eine andere Option mindestens `SWAP_MARGIN` = 0,03 besser ist. Grund: 20 Kämpfe je Boss rauschen.
  - Der Carry ist nie eine Option. Wählte die alte Regel ihn, nimmt die Engine stattdessen `releaseIndex` (D-056).
  - Die Simulation zählt nur für denselben Neuling und dasselbe Team in derselben Reihenfolge.
- [eigene Idee] Verbietet eine Challenge das Freilassen („ride or die“, `challengeNoReplace`), zeigt das Spiel bei vollem Team keine Karten zum Freilassen. Bisher hätte der Bot dort bis zum Watchdog gewartet. Jetzt klickt er „Team behalten“.
- Prüfung: `tests/unit/swap-sim.test.ts`.

**D-058 – Die Liga zählt mit der Chance auf den vollen Sieg** (2026-11-29, Auswertung `chal17`/`chal18`)
- Befund: Beim Betreten der Liga sagt die Simulation das Ergebnis gut voraus. Lagen die Chancen bei 100 %, gewann der Bot, lagen sie bei 0 %, verlor er fast immer. Gegen Troy (Hoenn) stand 3-mal „0 %, 80 % der Kette“.
  - Das Ergebnis steht also schon vorher fest, durch Fänge, Tausche und Relikte.
  - Diese Entscheidungen sahen die Liga aber nur als Anteil gewonnener Kämpfe (D-044, Gewicht 0,25). Die Top 4 gewinnt das Team fast immer. Der Champion bewegt den Anteil daher um höchstens 0,2, das macht 0,05 im Wert.
  - Hob ein Fang die Champion-Chance von 0 auf 40 %, brachte das +0,02 und lag unter der Gleichstands-Grenze von 0,03.
- Entscheidung:
  - `leagueStats` liefert den Anteil gewonnener Kämpfe und den Anteil voller Siege.
  - Der Liga-Wert ist `leagueTerm` = 0,25 · Anteil + 0,5 · voller Sieg (`LEAGUE_CLEAR_WEIGHT`). Er gilt für Fang, Tausch und Relikte.
  - Früh im Run ist der volle Sieg für jede Option 0 und ändert nichts. Sind die Arenen sicher, entscheidet er.
- Die Liga wird jetzt so oft simuliert wie die Arenen (n statt n/2), weil sie nun den Ausschlag gibt.
  - Die Fang-Simulation nutzt wie Tausch und Relikte für alle Optionen dieselben Seeds (gemeinsame Zufallszahlen). Bisher bekam jede Option eigene Seeds, und Unterschiede kamen teils vom Glück.
- Abwägung: Ein Gewicht von 0,5 lässt ein kleines Arena-Risiko zu, wenn die Liga dadurch deutlich besser wird.
  - Beispiel: Arena 100 % → 95 %, voller Sieg 20 % → 40 %. Das ergibt −0,05 + 0,10, also wählt der Bot den Fang. Auch das Produkt beider Chancen spricht dafür (0,20 gegen 0,38).
  - Mehr als 0,5 wäre riskant, weil die Liga mit einem hochgerechneten Team simuliert wird (`towardLeague`). Spätere Fänge und Level ändern es noch.
- Prüfung: `tests/unit/league-clear.test.ts`.

**D-059 – Das Gewicht eines Levels in der Routenwahl wird per A/B-Test bestimmt** (2026-11-29, Auswertung von 89 Runs aus `chal14`, `chal17` bis `chal20`)
- Anlass:
  - Alle Niederlagen fielen in der Liga. Das Team-Level beim Betreten trennt Siege und Niederlagen am deutlichsten: unter Ø Lv 90 gewann der Bot 29 %, ab Lv 95 70 % (STRATEGY.md „Was die Liga entscheidet“).
  - Das Level hängt an der Zahl der Kämpfe unterwegs: bis 40 Kämpfe Ø Lv 86, ab 46 Kämpfen Ø Lv 100.
  - Die Routenwahl zählt ein Level mit 2,5 Punkten. Ein gewonnener Kampf (+2 Level) wiegt damit so viel wie ein Move-Tutor (5) und kaum mehr als ein Item-Knoten (4).
- Entscheidung:
  - Das Gewicht wird zum Schalter `FLAGS.futureLevel` (Standard 2,5, unverändert).
  - Ein paralleler A/B-Test vergleicht 2,5 mit 5 (`chal21a`/`chal21b` mit 2,5, `chal21c`/`chal21d` mit 5, je 60 min).
  - Gemessen werden die Siege, das Ø Level beim Betreten der Liga, die Zahl der Kämpfe und die Niederlagen vor der Liga. Das Level ist weniger zufällig als die Siege und zeigt früher, ob die Änderung wirkt.
- Abwägung:
  - Das Risiko bleibt gewichtet: Der Level-Term wird mit der Siegchance der Route multipliziert. Mit 5 lohnt ein Kampf mehr nur, wenn er weniger als etwa 3 Prozentpunkte Arena-Risiko kostet (Test: 10 % mehr Risiko für 2 Level lehnt der Bot weiter ab).
  - Verlieren würden Item-, Tutor- und Fragezeichen-Knoten. Siege und Niederlagen unterschieden sich bei diesen kaum (Item 5,0 gegen 4,6, Tutor 3,2 gegen 3,4 je Run).
- Prüfung: `tests/unit/route-level.test.ts`.
- Nachtrag nach `chal21` (2026-11-29):
  - Gewicht 5 brachte 4 Level mehr, ließ aber die Move-Tutoren aus: 0,9 statt 3,4 pro Run, in 5 von 8 Runs bekam der Carry keinen. Siege 4 von 8 gegen 12 von 17 mit 2,5.
  - Ein Tutor hebt die Attackenstufe um 1 (höchstens 2). Für Normal sind das 40, 85 und 150 Stärke, also +76 % bis +112 % Schaden für den Carry. Die Route zählte ihn mit 5 Punkten und simulierte ihn nicht.
  - Entscheidung: Tutoren, die der Carry noch lernen kann, zählen 40 Punkte (`CARRY_TUTOR`, `pathBonus`). Weitere zählen wie bisher 5. Die Route kennt dafür die Attackenstufe des Carrys (`routeContext`).
  - Danach wird das Level-Gewicht erneut verglichen (`chal22`). Der Standard bleibt bis dahin 2,5.
- Nachtrag nach `chal22` (2026-11-29):
  - Mit dem Tutor-Wert gewinnen beide Gewichte 11 von 18. Gewicht 5 bringt 5,5 Level mehr (Ø 98,8 gegen 93,3), 1,3 Item-Knoten weniger pro Run und die gleiche simulierte Chance beim Betreten der Liga (65 % gegen 63 %). Jeder Run gab dem Carry seine Tutoren.
  - Entscheidung: `futureLevel` bleibt 2,5, `CARRY_TUTOR` bleibt 40. Das Level beim Betreten der Liga ist eher Folge eines starken Teams als Ursache des Sieges. Der nächste Hebel ist der Champion selbst, vor allem Troy (Hoenn, 9 von 30).

**D-060 – Der Starter passt zum Champion, wenn dieser nur einen Typ hat und den üblichen Carry abwehrt** (2026-11-29, Änderung 18)
- Anlass:
  - Über 149 Runs (`chal14`, `chal17` bis `chal22`) gewinnt Hoenn nur 9 von 30, alle anderen Ligen 45 bis 90 %. Alle Niederlagen fallen beim Champion.
  - Steven (Troy) setzt sechs Stahl-Pokémon ein (dreimal Metagross, Stolloss, Heatran, Jirachi, Lv 135–140). Er hat feste Typ-Boni (`specificTraits`): Stahl 4 (60 % weniger Schaden), Psycho 3, Gestein 2 (Verteidigung steigt nach jedem Angriff), Feuer 1, Boden 1. Regigigas trifft Stahl dazu nur mit ×0,5.
  - Das Spiel lost die Liga **vor** der Starterwahl aus (`initWorldTournamentTypes`, danach `showStarterSelect`, v3.9). Der Bot kann den Starter also für den Champion wählen.
  - Eine Probe-Simulation mit der Kampf-Engine des Spiels (gleiche Mitstreiter und Relikte, nur der Carry getauscht, Lv 110 gegen Steven auf Lv 135–140) ergab: Regigigas 0 %, Reshiram 100 %, Lavados 88 %, Giratina 50 % gewonnene Kämpfe. Gegen die anderen Champions war Reshiram schlechter als Regigigas. Die absoluten Werte sind ohne die Boni eines echten Runs zu niedrig, die Richtung ist eindeutig.
- Entscheidung (`FLAGS.leagueStarter`, Standard an):
  - Hat der Champion einen einzigen Typ (Steven: Stahl, Lance: Drache) und trifft die Attacke des üblichen Carrys auf Stufe 2 diesen Typ nicht voll (Multiplikator unter 1), zählt bei der Starterwahl das Typ-Duell mit: Carry-Wert × √(Multiplikator der eigenen Attacke ÷ Multiplikator des Champion-Typs gegen den Carry). Eine Immunität zählt wie ×0,25.
  - Praktisch betrifft das nur Hoenn: Gegen Lance trifft Regigigas neutral, die anderen Champions haben gemischte Typen. Aus dem PC des Spielstands wird für Hoenn Reshiram gewählt (Feuer ×2, wehrt Stahl ab), sonst bleibt Regigigas.
  - Ein vom Nutzer gewählter Starter bleibt immer.
  - Die Bridge liefert dafür den Champion der Liga (`leagueChampion`) und den Attacken-Typ jeder Art auf Stufe 2 (`speciesStats.moveType`, mit Signatur-Attacken). Beides nur lesend.
- Nebenfund: `serializeMon` rief `getBestMove` mit falscher Reihenfolge der Parameter auf (Stufe statt Art-Nummer). Jede gemeldete Attacke war deshalb Stufe 1 ohne Signatur-Attacke. Jetzt nimmt die Bridge `resolveMove` des Spiels, sonst `getBestMove` mit Art, Stufe und Item. Das wirkt auf Item-Wahl (Typ-Verstärker, Wahlband oder Wahlglas) und Stärke-Schätzungen.
- Prüfung: `tests/unit/league-starter.test.ts`, `tests/unit/bridge-move.test.ts`. Live: `chal23a` bis `chal23d`, alle vier mit dem neuen Stand. Nur Hoenn-Runs ändern sich, verglichen wird mit den 9 von 30 bisher.
- Nachtrag nach `chal23` (2026-11-29):
  - 25 von 37 neuen Runs gewonnen (68 %), Hoenn 6 von 11 mit Reshiram (vorher 9 von 30), simulierte Chance beim Betreten der Hoenn-Liga im Mittel 65 % (vorher 21 %). Andere Ligen 19 von 26 (vorher 79 von 119). Eine frühe Niederlage mit Reshiram (wilder Kampf, Etappe 2).
  - Entscheidung: `leagueStarter` bleibt an.

**D-061 – Bei Fang-Gleichstand entscheidet, wie weit das Team in der Liga kommt** (2026-11-29, Änderung 19)
- Anlass:
  - Nach Hoenn sind Kanto (20 von 36) und Kalos (16 von 34) die schwächsten Ligen (`chal14` bis `chal23`). Alle Niederlagen fallen beim Champion.
  - Jedes Teammitglied schaltet den Typ-Bonus seines Typs für das **ganze Team** frei (Spielcode v3.9, `computeTraitTiers`): Unlicht +25 % Volltrefferchance (Volltreffer ×2), Feuer +1 Angriffsstufe zu Kampfbeginn, Fee −1 Angriff beim Gegner, Stahl −15 % Schaden. Bei Stufe 1 reicht ein Mitglied.
  - Kalos: Mit Unlicht-Mitglied gewann der Bot **10 von 10**, ohne 6 von 24. Diantha hat Fee und Gestein doppelt im Team (Typ-Bonus: unser Angriff sinkt, ihre Verteidigung steigt), Volltreffer gleichen das aus.
  - Früh im Run lauten alle Fang-Optionen „Boss 100 %, Liga 0 %, voller Sieg 0 %“. Dann entschied bisher der Carry-Typ (D-049) und danach die Basiswert-Summe. Die Typ-Boni zeigen sich aber erst in den langen Liga-Kämpfen.
- Entscheidung (`FLAGS.leagueReach`, Standard an):
  - Die Liga-Simulation liefert zusätzlich die **Reichweite**: gewonnene Liga-Kämpfe plus der Anteil der KP, den das Team im verlorenen Kampf abnimmt (Mittel über die Seeds). Sie ändert sich auch dann, wenn Anteil und voller Sieg stillstehen.
  - Bei einem Gleichstand der Fang-Optionen (Wert innerhalb 0,03) wählt der Bot die Option mit der klar größten Reichweite (mindestens 0,1 Kämpfe mehr, `REACH_MARGIN`). Sonst gilt die alte Reihenfolge.
  - Der Wert selbst bleibt unverändert. Teilschaden im Wert (D-053) war im A/B-Test nicht besser, hier entscheidet die Reichweite nur Gleichstände.
- Abwägung: Die Reichweite früher Fänge wird mit einem hochgerechneten Team simuliert (`towardLeague`). Sie misst damit vor allem die Stärke der Top 4 und den Anfang des Champion-Kampfs. Die Typ-Boni stecken darin, weil die Simulation die echte Kampf-Engine mit den Typ-Boni nutzt.
- Prüfung: `tests/unit/league-reach.test.ts`. Live als A/B-Test: `chal24a/b` mit, `chal24c/d` ohne (`PKBOT_FLAGS='{"leagueReach":false}'`).
- Nachtrag nach `chal24` (2026-11-29):
  - Mit Reichweite 13 von 18, ohne 11 von 19. Die Reichweite entschied aber nur 2 von 63 Gleichständen anders, der Unterschied ist also Zufall. Früh verliert das hochgerechnete Team schon den ersten Kampf der Top 4, die Reichweite ist dann für alle Optionen fast gleich.
  - Entscheidung: `leagueReach` bleibt an, weil es nicht schadet. Seit D-060 zusammen (`chal23`, `chal24`): 49 von 74 (66 %).

**D-062 – Liga-Labor: Was-wäre-wenn auf echten Spielständen beim Liga-Eintritt** (2026-11-29)
- Anlass: Pro Liga kommen in einer Messstunde nur 5 bis 7 Runs zusammen. Wie gut eine Strategie gegen eine bestimmte Liga ist, lässt sich so kaum messen (`chal24`: Johto und Unova je 8 Runs, Quoten schwanken stark).
- Entscheidung:
  - Mit `LIVE_DUMP_LEAGUE=1` kopiert der Live-Test einmal pro Run `state` und `endlessState`, wenn der Liga-Boss-Bildschirm vor dem ersten Liga-Kampf erscheint. Nur lesend, nach `PKBOT_OUT/league-states/`.
  - `scripts/league-lab.mjs` lädt das echte Spiel in einer Wegwerf-Seite ohne Spielstand und Konto, spielt eine Kopie ein und rechnet mit der Simulation des Bots (`simulateBoss`, aus `scripts/lab/entry.ts` gebündelt), was ein anderer Fang (ein Mitglied ersetzt), ein anderes Item für den Carry oder ein weiteres Relikt an der Liga-Chance ändert.
  - Damit lassen sich Hebel pro Liga an echten Teams bewerten, bevor eine Regel in den Bot kommt und live gemessen wird.
- Datenschutz: Die Kopien stammen aus dem privaten Spielstand. Sie bleiben in `artifacts/` (gitignored) und werden nie committet (R-148, R-240). Die Wegwerf-Seite blockiert wie der Live-Test alle Speicher- und Konto-Endpunkte.
- Grenzen: Die Kopie ist der Stand vor der Liga. Wie das Team ohne einen früheren Fang aussähe (andere Kämpfe, andere Level), zeigt das Labor nicht, nur den direkten Tausch.

**D-063 – Mega-Ziel: Der Carry kommt aus einer Linie, deren Mega-Stein noch fehlt** (2026-11-29, Vorgabe des Nutzers, R-262)
- Anlass: Der Nutzer will vor allem Mega-Steine bekommen (AUFTRAG.md, 2026-11-29).
- Spielmechanik (v3.9, Spielcode):
  - Ein Stein gehört dem Spieler, wenn `megaLineMvpCount + megaTokenMvp >= tier` und das Mega-Armband frei ist (`ownsMegaStone`). Das Armband gibt es für Turm-Etappe 6, die ORAS-Steine für Etappe 7.
  - MVP eines **gewonnenen** Challenge-Runs ist das Teammitglied mit dem meisten Schaden (`pickRunMVP`). Gezählt wird pro Art, für den Stein die ganze Linie. Am Mega-Wochenende zählt ein MVP doppelt, ein Mega-Token zählt 5.
  - Stufen: 1, 5, 10 oder 50 MVP-Siege (48 Steine, `src/core/data/mega.ts`).
- Folge für den Bot: In der Carry-Bauweise ist der Carry der MVP. Regigigas und Reshiram haben keinen Mega-Stein, ihre Siege brachten also keinen Stein.
- Entscheidung (Einstellung `megaGoal`, Standard `auto`):
  - Die Bridge liest den Stand nur lesend mit den Spielfunktionen (`megaProgress`).
  - `auto`: Unter den PC-Linien mit fehlendem, erreichbarem Stein wählt der Bot die mit dem höchsten Wert (Carry-Wert ÷ bester Carry)² ÷ fehlende MVP-Siege. Das Quadrat steht dafür, dass ein schwächerer Carry auch seltener gewinnt. Linien unter 40 % des besten Carrys fallen weg (`MEGA_MIN_CARRY`), gegen einen Champion mit einem Typ zählt das Typ-Duell mit (D-060).
  - Ein gewählter Stein gilt, sobald seine Linie im PC ist, auch mit schwachem Carry. Ein schon besessener Stein fällt auf `auto` zurück. `off` wählt wie bisher den stärksten Carry. Ein vom Nutzer gewählter Starter geht immer vor.
- Abwägung: Die Siegquote sinkt voraussichtlich, weil Regigigas der stärkste Carry ist. Für das Ziel des Nutzers zählen aber nur Siege mit der richtigen Linie als MVP.
- Prüfung: `tests/unit/mega-goal.test.ts`. Live: MVP-Zähler des Spiels im Wegwerf-Profil vor und nach der Messung. Testläufe in der Cloud zählen nie für das Konto des Nutzers (Wegwerf-Profil, Sync gesperrt).
- Nachtrag nach `chal26` (2026-11-29): Der Bot wählte Kaumalat für Knakrackit. 22 von 48 Siegen (46 %, vorher 81 %), aber 11 MVP-Gutschriften für die Ziel-Linie in vier Instanz-Stunden. In einem Profil war der Stein nach 4 Siegen frei, danach ging es automatisch mit Larvitar (Despotarit) weiter. Die Regel bleibt.

**D-064 – Fragezeichen-Knoten in Challenges sind meist Kämpfe** (2026-11-29, Änderung 21)
- Anlass: In `chal26` endeten 14 von 30 Runs mit Kaumalat als Carry vor der Liga, 4 davon auf einem „?“-Knoten, meist mit angeschlagenem Team.
- Befund (Spielcode v3.9, `resolveQuestionMark`): Im Endlos-Modus, also in jeder Challenge, ist ein „?“ zuerst mit 7 % ein Shiny (+7 % je Shiny-Charm, Relikt `shiny_rate`, Doppel-Shiny-Challenge). Vom Rest sind 22/52 wilde Kämpfe, 20/52 Trainer und 10/52 Fänge (in Nuzlocke Kämpfe). Ein „?“ ist also zu etwa 75 % ein Kampf. Die Simulation des Bots nutzte die Story-Tabelle: 22 % wild, 20 % Trainer, 10 % Fang, 48 % harmlos.
- Entscheidung:
  - Eine gemeinsame, reine Tabelle `src/core/data/question.ts` (`questionOutcome`, `questionFightChance`) bildet beide Zweige ab.
  - Die Pfad-Simulation der Bridge würfelt den Ausgang damit (Shiny zählt als Fang). Die Routenwahl ohne Pfad-Simulation rechnet in Challenges mit etwa 0,75 statt 0,42 Kampf-Wahrscheinlichkeit. In der Karten-Heuristik ist ein „?“ mit angeschlagenem Team kein Bonus mehr.
  - Der Bonus eines „?“ in der Route (2 Punkte) bleibt. Er steht für die Chance auf ein Shiny oder einen Fang.
- Prüfung: `tests/unit/question.test.ts`. Live: frühe Niederlagen mit schwachem Carry (Mega-Ziel), vorher 14 von 30.

**D-065 – Startanzeige des Userscripts** (2026-11-29)
- Anlass: Auf dem iPhone des Nutzers war „Pokelike Bot“ in der App „Userscripts“ aktiv, auf der Seite erschien aber nichts. Auf dem Handy gibt es keine Konsole, ein Fehler beim Start bleibt dort unsichtbar.
- Entscheidung: Das Userscript zeigt sofort beim Laden oben ein kleines Schild „Pokelike Bot startet …“. Sobald das Overlay steht, verschwindet es. Scheitert der Start, steht dort der Grund. Hängt er länger als 12 s, steht dort „startet noch … (hängt? Seite neu laden)“. Fehlt das Schild ganz, läuft das Skript nicht, und die Ursache liegt in der App oder den Safari-Einstellungen.
- Umsetzung: `src/platform/userscript/boot.ts`, nur im Userscript (die Chrome-Erweiterung hat eine Konsole und das Popup).

**D-066 – Zweite Userscript-Variante, die direkt in der Seite läuft** (2026-11-29)
- Anlass: Auf dem iPhone des Nutzers (App „Userscripts“, Safari, iOS mit schwebender Tab-Leiste) startete `pokelike-bot.user.js` nicht. Es war aktiv und passte zur Seite, aber auch die Startanzeige (D-065) erschien nicht, das Skript lief also gar nicht. Das alte Strategist-Skript des Nutzers läuft dort. Es nutzt `@inject-into page`, `@grant none` und `@run-at document-end`. Unseres nutzte `@inject-into content`, GM-Rechte und `document-idle` (R-103).
- Entscheidung:
  - Der Build erzeugt aus demselben Bundle zwei Dateien. `pokelike-bot.user.js` bleibt wie in R-103 (Content-Welt, GM-Speicher). Neu ist `pokelike-bot.page.user.js` „Pokelike Bot (iPhone)“ mit `@inject-into page`, `@grant none`, `@run-at document-end`.
  - In der Seite gibt es kein GM. Der Code erkennt das und speichert in localStorage unter `pkbot.*` (R-102, D-031). Die Spielschlüssel bleiben unberührt. Die Zwischenablage nutzt den DOM-Weg.
  - `npm run check:userscript` prüft beide Varianten. Die Seiten-Variante darf keine GM-Rechte haben.
- Offen: Bestätigung durch den Nutzer auf dem echten iPhone. Läuft die Seiten-Variante dort, wird sie die empfohlene Datei fürs iPhone. R-103 bleibt dann für Tampermonkey und Violentmonkey stehen, mit Nachtrag.
- Prüfung: `tests/e2e/userscript.spec.ts` „page variant“ (Desktop und drei iPhone-Viewports, ohne GM in der Hauptwelt).
- Nachtrag (2026-11-30): Der Nutzer bestätigt auf dem eigenen iPhone: „Startet alles gut“ mit `pokelike-bot.page.user.js`. Die Seiten-Variante ist damit die empfohlene Datei für die App „Userscripts“ auf iPhone und iPad. Die Content-Variante bleibt für Tampermonkey und Violentmonkey. R-103 gilt weiter für sie, mit Verweis auf D-066.

**D-067 – Orden-Stufe „Automatisch“ spielt für das Mega-Ziel Stufe 1** (2026-11-30, Änderung 22)
- Anlass: Ein MVP zählt nach dem Spielcode auf jeder Orden-Stufe gleich. `recordChallengeRunStats` schreibt ihn bei jedem Abschluss gut, außer in der Wochen-Challenge und mit `challengeNoRecords`. Höhere Stufen bringen nur Zusatzregeln (`chalBadgeRule(D) = chalBadgeLevel() >= D`, kumulativ). Ab Stufe 2 bekommen Trainer Typ-Boni, ab Stufe 3 sind wilde Pokémon 3 Level höher.
- Messung `chal28` (je zwei Instanzen, 60 min, Mega-Ziel automatisch, Ziel Knakrackit):

  | Stufe | Siege | MVP Kaumalat-Linie | Kaumalat-Runs im Export gewonnen |
  |---|---|---|---|
  | 1 | 15 von 25 (60 %) | 7 | 6 von 12 |
  | 3 | 9 von 29 (31 %) | 2 | 1 von 15 |

  Die Siege zählen ohne den Story-Verlust beim Fortsetzen am Anfang jeder Instanz. Auf Stufe 1 kamen also etwa dreimal so viele MVP-Gutschriften pro Stunde.
- Entscheidung: Steht die Orden-Stufe auf „Automatisch“, ist das Mega-Ziel aktiv und fehlt noch ein erreichbarer Stein, wählt der Bot in der Arena-Challenge Stufe 1. Dazu liest die Bridge den Mega-Stand schon auf dem Stufen-Bildschirm. Sonst bleibt es bei der Vorauswahl des Spiels. Eine fest eingestellte Stufe gilt immer.
- Abwägung: Die einmaligen Belohnungen höherer Stufen (Pokédollar, Splitter, 2 Mega-Token auf Stufe 7, Shiny-Legendary-Ei auf Stufe 8) holt der Bot so nicht. Wer sie will, stellt die Stufe fest ein. Die 2 Mega-Token von Stufe 7 entsprechen 10 MVP-Siegen. Dafür müsste der Bot aber vorher die Stufen 3 bis 6 schaffen. Mit welcher Quote, ist nicht gemessen.
- Prüfung: `tests/unit/challenge.test.ts` (Stufe 1 bei offenem Ziel; Vorauswahl bei Ziel aus, ohne Armband, ohne offenen Stein und ohne Daten; feste Stufe geht vor).

**D-068 – Die Mega-Linie spielt auch gegen einen ungünstigen Champion** (2026-11-30, Änderung 23)
- Anlass: In `chal28` bekam jeder Hoenn-Run Reshiram und jeder Johto-Run Regigigas, obwohl Knakrackit noch fehlte. Grund: `megaTarget` rechnete das Typ-Duell mit dem Champion (D-060) schon in die Mindeststärke `MEGA_MIN_CARRY` ein. Gegen Steven (Stahl) trifft Knakracks Drachen-Attacke nur ×0,5, so fiel Kaumalat unter 40 %. Gegen Lance verdrängte ein Mitglied mit Feen-Attacke die Linie.
- Überlegung: Für das Mega-Ziel zählt nur ein Sieg mit der Ziel-Linie als MVP. Ein sicherer Sieg mit Reshiram bringt dafür nichts, ein verlorener Kaumalat-Run auch nicht. Jede Siegchance der Ziel-Linie ist also mehr wert als der sichere Sieg ohne Stein. Die Zeit ist gleich: ein Run bis zum Champion dauert so lange wie ein Sieg.
- Entscheidung: Die Mindeststärke gilt für die reine Carry-Stärke ohne Typ-Duell. Das Typ-Duell ordnet nur noch die Mega-Linien untereinander. Der Grund nennt das Duell, etwa „vs Champion Steven (Steel): Dragon ×0.5“. Schalter `FLAGS.megaAnyLeague`, Standard an.
- Abwägung: Die Siegquote in Hoenn und Johto sinkt, solange ein Stein fehlt. Der Nutzer nimmt das ausdrücklich hin („Hauptsache er gewinnt ab und zu“).
- Prüfung: `tests/unit/mega-goal.test.ts` (Hoenn: Kaumalat statt Reshiram; Schalter aus: wie vorher; zu schwache Linien bleiben draußen). Live: A/B `chal29` auf Stufe 1, Schalter an gegen aus.
- Nachtrag nach `chal29` (2026-11-30, je zwei Instanzen 60 min, Stufe 1): Mit der Regel 10 von 24 Siegen und 8 MVP-Gutschriften für die Kaumalat-Linie, ohne 11 von 20 und 5. In zwei Instanzen war Knakrackit vor Ende frei (je 4 Gutschriften, mehr ging nicht), die Zahl ist also nach oben gedeckelt. Hoenn: Kaumalat gewann 2 von 3, Reshiram ohne die Regel ebenfalls 2 von 3. Johto: Kaumalat 0 von 2, Regigigas 1 von 3. Die Regel bleibt an.

**D-069 – Level nach einem Sieg wie im Spiel** (2026-11-30, Änderung 24)
- Anlass: Larvitar ging in `chal28a` allein zur ersten Arena. Die Simulation sagte vor dem ersten Knoten Lv 21 und 96 % gegen Erika voraus, tatsächlich kam Larvitar mit Lv 14 an und verlor. Den einzigen Fang-Knoten hatte die Route ausgelassen.
- Befund: Im Spiel (`applyLevelGain`, aufgerufen aus `runBattleScreen`, v3.9) gibt ein wilder Kampf +1 Level, ein Trainer oder Boss +2. Dazu kommen Boni: Glücks-Ei 30 % +1, Relikt `post_combat_lvl` 15 % +1, Relikt `exp_share` +1 für das schwächste Mitglied, Metamorphose 20 % +1, Relikt `bug_relevel` Zusatzlevel für Käfer. Challenges mit eigenem Level-Gewinn (`challengeLevelGainFor`) geben ihn dem ganzen Team. Die Simulation des Bots gab nach jedem Sieg +2. Die Run-Logs bestätigen das Spiel: Über 1.800 Knoten aus `chal27` und `chal28` brachten wilde Kämpfe im Schnitt +0,9 bis +1,1, Trainer +1,8 bis +2,0.
- Folge des Fehlers: Routen mit vielen wilden Kämpfen sahen besser aus, als sie sind. Ein Fang-Knoten verlor gegen einen wilden Kampf, auch mit nur einem Mitglied im Team.
- Entscheidung: `winLevels` im Simulator bildet `applyLevelGain` nach, mit dem Zufall der Simulation (eigene Seeds, R-239). Die Routenwahl ohne Pfad-Simulation rechnet mit +1 für wild, +2 für Trainer und dem Mittel für „?“. Schalter `FLAGS.winLevels`, Standard an.
- Prüfung: `tests/unit/sim-levels.test.ts`, `tests/unit/sim-route.test.ts`. Live: A/B `chal30` nach dem Ende von `chal29`.
- Nachtrag nach `chal30` (2026-11-30, je zwei Instanzen 60 min, Stufe 1, Mega-Ziel): mit der Korrektur 9 von 26 Siegen, 6 MVP für die Kaumalat-Linie, 6 frühe Niederlagen unter Lv 30; ohne 8 von 27, 8 MVP, 6 frühe Niederlagen. Kein messbarer Unterschied. Die Korrektur bleibt an, weil sie das Spiel richtig abbildet.

**D-070 – Das Mega-Ziel lernt aus den eigenen Runs** (2026-11-30, Änderung 25)
- Anlass: Nach Knakrackit wählte das automatische Mega-Ziel Larvitar (Despotarit, Stufe 5) und gegen Steven Karpador (Garados, Stufe 10). Über `chal28` bis `chal30` gewann Larvitar 2 von 18 Runs und war dabei nie MVP. Karpador gewann 0 von 7 und starb meist vor Lv 15. Die Carry-Formel bewertet die Endform. Ob eine Linie den Weg dorthin übersteht, sieht sie nur grob (Frühphase, D-052).
- Das Spiel führt keine Bilanz pro Starter, nur MVP-Zähler pro Art (`getChallengeStats().mvpCounts`). Der Bot zählt deshalb selbst.
- Entscheidung:
  - Pro Stein zählt der Bot die Runs, die seine Linie als Carry begann, und wie viele davon einen MVP-Sieg brachten. Gespeichert unter dem eigenen Schlüssel `pkbot.megaLearn` (nie im Spielstand, R-145).
  - Ablauf: Beim Klick auf den Starter merkt sich der Bot Stein und MVP-Stand. Beim nächsten Starter-Bildschirm vergleicht er mit dem dann gelesenen Stand und rechnet den Run ab: MVP-Zahl gestiegen oder Stein jetzt im Besitz heißt Erfolg. Jeder Starter-Bildschirm rechnet höchstens einen Run ab.
  - Auswahl: Die geschätzte MVP-Quote ist (MVP-Siege + 4 · Vorwert) ÷ (Runs + 4). Der Vorwert ist (Carry-Stärke ÷ bester Carry)², also die bisherige Annahme, die wie 4 Runs zählt. Der Rangwert einer Linie wird mit Schätzung ÷ Vorwert gewichtet. Ohne eigene Runs bleibt alles wie bisher.
  - Liegt die Schätzung einer Linie mit eigenen Runs unter 10 % (`MEGA_MIN_RATE`), fällt sie aus dem automatischen Ziel. Bei Larvitar mit Vorwert 0,27 geschieht das nach 7 Runs ohne MVP-Sieg. Der Grund nennt das, etwa „dropped Despotar (MVP in 0 of 18 runs)“. Bleibt keine Linie, spielt der Bot den stärksten Carry, gewinnt also wieder öfter.
  - Ein vom Nutzer gewählter Stein gilt immer, egal wie die Bilanz aussieht.
- Abwägung: Spielt der Nutzer zwischendurch selbst und holt einen MVP-Sieg, zählt das für den zuletzt vom Bot begonnenen Run mit. Das ist selten und verfälscht nur leicht.
- Prüfung: `tests/unit/mega-learn.test.ts` (Speicher, Abrechnung, Quote, Auswahl), `tests/unit/bot-mega-learn.test.ts` (Verdrahtung im Bot). Live: Messung `chal31`.
- Nachtrag nach `chal31` (2026-11-30, vier Instanzen je 120 min, Stufe 1, Spielstand vom 2026-11-25): Das Lernen läuft live. Die Starter-Begründungen zählen mit, etwa „Despotar 2/5, 3 wins as MVP to go (MVP in 2 of 12 runs)“, und Linien fallen mit Grund heraus, etwa „dropped Garados (MVP in 0 of 3 runs), Despotar (MVP in 0 of 7 runs)“. Ergebnis: 25 von 113 Siegen. Knakrackit war in allen vier Instanzen nach etwa 6 bis 12 Runs fertig (16 MVP-Gutschriften in etwa 35 Runs). Danach brachten Larvitar 2 von 33, Karpador 3 von 29, Latios 1 von 10 und Latias 0 von 4 Runs einen MVP-Sieg, zusammen etwa 1 Gutschrift pro Instanz-Stunde.
- Befund: Die Untergrenze von 10 % war zu streng. In `chal31a` und `chal31c` fiel Larvitar nach 7 Runs ohne MVP-Sieg heraus, Karpador nach 3. Der Bot spielte danach Latios und Latias für Steine mit 50 Siegen, obwohl nach dem eigenen Rangwert Larvitar (5 Siege bis zum Stein) noch vorne lag. Korrektur in D-071.

**D-071 – Untergrenze des Mega-Lernens 5 % statt 10 %** (2026-11-30, Änderung 26)
- Anlass: `chal31` (Nachtrag zu D-070). Mit 10 % ließ der Bot die Linie fallen, die ihrem Stein am nächsten war, und wechselte zu einem Stein mit 50 Siegen. Die echte MVP-Quote der schwachen Linien liegt bei etwa 6 bis 10 %, die Grenze schnitt also mitten hinein.
- Überlegung: Der Rangwert (geschätzte Quote ÷ fehlende Siege) ordnet die Linien schon nach erwarteten Steinen pro Run. Die Untergrenze soll nur hoffnungslose Linien aussortieren, damit der Bot noch ab und zu gewinnt (Vorgabe des Nutzers: „Hauptsache er gewinnt ab und zu“). Ein Stein mit 50 Siegen ist bei 8 % MVP-Quote etwa 600 Runs entfernt, Despotarit mit 5 Siegen etwa 60 bis 80.
- Entscheidung: `MEGA_MIN_RATE` = 5 %. Larvitar (Vorwert 0,27) fällt jetzt erst nach 18 Runs ohne MVP-Sieg heraus, Karpador (Vorwert 0,17) nach 10, Latios (0,30) nach 21. Linien mit eigenen MVP-Siegen bleiben fast immer drin.
- Prüfung: `tests/unit/mega-learn.test.ts` („7 failed runs do not drop the line closest to its stone …“, mit der alten Grenze rot: Latios statt Larvitar). Live: Messung `chal32` (vier Instanzen je 120 min, Testspielstand mit fertigem Knakrackit, privat und nicht im Repo).
- Nachtrag nach `chal32` (2026-11-30): Die Korrektur wirkt live. Keine Instanz sprang zu Latios oder Latias, Larvitar blieb bis zu 23 Runs das Ziel und fiel in `chal32d` erst nach 18 Runs ohne MVP-Sieg heraus. Die Ausbeute blieb aber klein: 16 von 130 Siegen, 7 MVP-Siege für Ziel-Linien in acht Instanz-Stunden (Karpador/Garados 5 in 43 Runs, Larvitar 2 in etwa 57). Die Grenze war also nicht der Engpass. Die größeren Hebel sind D-072 (pro Stunde) und D-073 (Mega-Token).

**D-072 – Das Mega-Ziel rechnet in Steinen pro Stunde** (2026-11-30, Änderung 27)
- Anlass: Die Runs der schwachen Linien dauern sehr verschieden lang. Mittel aus `chal26` bis `chal31` (Run-Exporte): Karpador 1,4 min (endet meist an der ersten Arena), Larvitar 2,8 min, Kaumalat 4,2 min, Latios 5,9 min, Latias 7,1 min. Pro Stunde gerechnet lag Karpador mit 3 MVP-Siegen in 36 Runs bei etwa 3,6 MVP-Siegen (korrigiert nach dem Review vom 2026-11-30, vorher stand hier 2,8), Larvitar mit 2 in 51 bei etwa 0,8, Latios mit 1 in 10 bei etwa 1. Der Rangwert aus D-070 zählte pro Run und zog Larvitar vor (5 statt 8 fehlende Siege). Die Stichproben sind klein, die Rechnung pro Stunde ist aber die richtige Größe für das Ziel des Nutzers: Steine.
- Entscheidung:
  - Der Bot merkt sich beim Starter-Klick die Startzeit. Beim Abrechnen am nächsten Starter-Bildschirm zählt er die Minuten des Runs pro Stein mit (`timed`, `min` in `pkbot.megaLearn`). Ein Run über 30 min zählt ohne Zeit, dann war der Bot pausiert oder der Tab schlief.
  - Minuten pro Run = (gemessene Minuten + 4 · 5 min) ÷ (Runs mit Zeit + 4). Ohne eigene Runs gelten 5 min, die Reihenfolge bleibt dann wie bisher.
  - Rangwert = bisheriger Rangwert ÷ Minuten pro Run, also erwartete Steine pro Stunde.
  - Untergrenze pro Stunde statt pro Run: Eine Linie fällt heraus, wenn sie geschätzt weniger als 0,5 MVP-Siege pro Stunde bringt. Larvitar ohne MVP-Sieg fällt damit nach etwa 40 Runs (knapp 2 Stunden) heraus, Karpador mit seinen kurzen Runs nach etwa 44 (gut 1 Stunde).
  - Die Begründung zeigt die Schätzung, etwa „MVP in 2 of 12 runs, ~4.3/h“.
  - Schalter `FLAGS.megaPerHour`, Standard an. Aus: pro Run wie D-070 und D-071.
- Abwägung: Ein Run, der früh endet, bringt weniger Siege. Für den Nutzer zählen aber vor allem die Steine, und ab und zu gewinnt der Bot weiter (Untergrenze).
- Prüfung: `tests/unit/mega-learn.test.ts` („time per run (D-072)“: Zeit beim Abrechnen, Pausen ohne Zeit, alte Speicherstände, Karpador vor Larvitar bei gleicher Zahl eigener Runs, kein frühes Aussortieren), `tests/unit/bot-mega-learn.test.ts` (Zeit im Speicher). Live: Messung `chal33` gegen `chal32`.
- Nachtrag nach `chal33` (2026-11-30): Die Rechnung läuft live. Die Begründungen zeigen die Schätzung pro Stunde („MVP in 1 of 15 runs, ~1.1/h“). Die Angabe „~x/h“ erscheint nur mit gemessenen Laufzeiten, und sie unterscheidet sich bei gleicher Zahl von Runs (`chal33a` „0 of 1 run, ~3.1/h“, `chal33c` „~2.2/h“). Keine Linie fiel unter 0,5 pro Stunde. Ab `chal35` schreibt der Live-Test `pkbot.megaLearn` mit nach `mvp.json`. Die beiden Instanzen ohne Leiter holten 5 MVP-Siege für Ziel-Linien in vier Stunden (Larvitar 1 in etwa 27 Runs, Karpador/Garados 4 in etwa 17, alle in `chal33d`), etwa 1,25 pro Stunde gegen knapp 0,9 in `chal32`. Bei so kleinen Zahlen ist das kein belegter Gewinn. Der Schalter bleibt an, weil Steine pro Stunde die richtige Größe für das Ziel sind.
- Nachtrag nach dem Review vom 2026-11-30: „Pausen zählen nicht als Spielzeit“ galt bisher nur grob über die Grenze von 30 Minuten. Jetzt schiebt der Bot beim Fortsetzen den Start des laufenden Runs um die Pausenzeit weiter (`pauseMegaLearn`). Eine Pause von 10 Minuten in einem Run von 3 Minuten zählt also 3 Minuten. Tests: `tests/unit/mega-learn.test.ts` („a pause of the bot does not count as play time“), `tests/unit/bot-mega-learn.test.ts` (Pause und Start im Bot).

**D-073 – Orden-Leiter bis Stufe 7 für die Mega-Token** (2026-11-30, Änderung 28)
- Anlass: Nach dem ersten Stein bringen die schwachen Mega-Linien nur etwa 1 bis 3 MVP-Siege pro Stunde (`chal31`, D-072). Der erste Sieg jeder Orden-Stufe zahlt dagegen eine einmalige Belohnung (Spielcode v3.9, `CHALLENGE_BADGES`). Stufe 7 (data-level 6, Vulkanorden) bringt 2 Mega-Token. Ein Token zählt 5 MVP-Siege für einen Stein nach Wahl des Spielers (`MEGA_TOKEN_MVP`, `useMegaTokenOn`). Im Spielstand vom 25.11. sind nur die Stufen 1 und 2 verdient (`badge:1`), und es liegt schon 1 Token ungenutzt bereit.
- Regeln und Belohnungen der Stufen (v3.9, gelesen in einem Wegwerf-Browser): Stufe 2 Trainer mit Typ-Boni (2 Splitter), Stufe 3 wilde Pokémon +3 Level (5.000 ₽), Stufe 4 Arenaleiter mit 2 Shinys (4 Splitter), Stufe 5 die Spitze beginnt jeden Kampf mit −2 Initiative (10.000 ₽), Stufe 6 Gegner 10 % höheres Level (10 Splitter), Stufe 7 Trainer +5 Level (2 Mega-Token), Stufe 8 zweiter Champion (Shiny-Legendary-Ei). Die Regeln gelten kumulativ. Jeder Sieg zahlt außerdem 1.000 ₽ + 100 ₽ je Stufe. Eine Stufe ist spielbar, wenn alle darunter verdient sind (`chalBadgeMaxPlayable`).
- Entscheidung:
  - Steht die Orden-Stufe auf „Automatisch“, ist das Mega-Ziel aktiv, das Armband frei und fehlt noch ein Stein, spielt der Bot die niedrigste noch nicht verdiente Stufe bis einschließlich Stufe 7. Ist Stufe 7 verdient, spielt er Stufe 1 wie in D-067. Gelesen wird das aus dem Stufen-Bildschirm (`.is-earned`, `.is-locked`).
  - Auf einer Leiter-Stufe spielt der stärkste Carry, nicht die Mega-Linie. Die Begründung nennt das, etwa „badge ladder level 3: the strongest carry“.
  - Pro Stufe zählt der Bot die Versuche (`pkbot.badgeLadder`). Nach 12 Versuchen auf derselben Stufe ruht die Leiter, und der Bot spielt Stufe 1. Gewinnt der Spieler die Stufe selbst, beginnt die Zählung auf der nächsten neu.
  - Die Token setzt der Bot nie ein. Das entscheidet der Spieler, wie bei Pokédollar (R-237). Liegen ungenutzte Token im Spielstand (`getMegaTokens`, nur gelesen), zeigt das Overlay eine Zeile „Mega-Token: 1 frei, im Spiel einlösen (je 5 MVP-Siege)“.
  - Schalter `FLAGS.badgeLadder`, Standard an. Aus: Stufe 1 sofort (D-067).
- Abwägung: Während der Leiter gibt es keinen MVP für die Mega-Linien. Die Leiter endet aber nach höchstens 6 Stufen. Bei 50 % Siegquote je Stufe sind das etwa 12 Runs, bei 30 % etwa 20, also 1 bis 2 Stunden für 10 MVP-Siege. Hinzu kommen 15.000 ₽ und 14 Splitter. Wie gut der stärkste Carry auf Stufe 4 bis 7 gewinnt, ist nicht gemessen. Darum gibt es die Grenze von 12 Versuchen. Stufe 8 (Ei) gehört nicht zum Mega-Ziel und bleibt außen vor.
- Prüfung: `tests/unit/ladder.test.ts` (Stufen lesen, Leiter-Stufe, Ende bei Stufe 7, nur mit Mega-Ziel, Pause nach 12 Versuchen, stärkster Carry auf der Leiter, Zählung im Bot), `tests/unit/challenge.test.ts` (D-067 nach der Leiter), Token-Zeile: `tests/unit/overlay.test.ts`, `tests/unit/mega-goal.test.ts` (Bridge), `tests/e2e/userscript.spec.ts` „mega goal and token rows fit the screen“ (Desktop und drei iPhone-Größen, Screenshots). Live: Messung `chal33` (zwei Instanzen).
- Nachtrag nach `chal33` (2026-11-30): Die Leiter wirkt. Beide Instanzen holten Stufe 7 und damit 2 Mega-Token: `chal33a` in fünf gewonnenen Runs hintereinander nach 35 Minuten, `chal33b` mit Stufe 7 im fünften Versuch nach 54 Minuten (dort gingen zwei Liga-Eintritte auf Stufe 7 verloren). Direkt belegt durch das Overlay am Ende beider Läufe: „Mega-Token: 2 frei“ (`artifacts/chal33a/live-run.png`, `chal33b`). Der Live-Test startet mit 0 Token. Dazu passen die Liga-Stände (`challengeBadge` 2 bis 6) und dass beide danach Stufe 1 spielten. Im Spiel markiert `chalBadgeRecordWin(level)` die Stufe (`markChallengeComplete`) und zahlt gleich danach die Token (`addMegaTokens`, v3.9). Zusammen sind das 20 MVP-Siege in knapp anderthalb Instanz-Stunden (89 min), einmalig. Stufe 1 brachte im selben Lauf etwa 0,8 pro Stunde. Als zusätzliche Sicherung sperrt der Actor jetzt den Knopf, der einen Token ausgibt (`.mega-token-buy`, im Spiel mit zweitem Klick zur Bestätigung, `tests/unit/guard.test.ts`).
- Nachtrag nach dem Review vom 2026-11-30: Ein Versuch zählte schon beim Entschluss zum Klick auf „Spielen“. Ein wiederholter Klick hätte doppelt gezählt und die Leiter zu früh ruhen lassen. Jetzt zählt er erst am ersten Starter-Bildschirm danach, also wenn der Run wirklich begonnen hat. Gilt dort laut Spielstand eine andere Stufe, zählt er nicht. Test: `tests/unit/ladder.test.ts` („an attempt counts once the run started“).
- Nachtrag nach `chal35` (Generalprobe mit dem Spielstand vom 25.11., alle Standards): Die Token sind jetzt direkt gelesen, in allen vier Instanzen vorher 1, nachher 3. Die Leiter war nach 42 bis 72 Minuten fertig, Stufe 7 im 1. bis 4. Versuch. Danach war Knakrackit in jeder Instanz binnen 26 bis 42 Minuten fertig.

**D-074 – MVP-Lenkung in der Liga** (2026-11-30, Änderung 29)
- Anlass: Ein Stein zählt nur gewonnene Runs, in denen ein Pokémon seiner Linie MVP ist. Das Spiel wählt den MVP am Ende des Runs nach dem meisten Schaden über den ganzen Run (`pickRunMVP`, `state.runStats.contrib`, v3.9). In `chal32` gab es 16 Siege, aber nur 7 MVP-Siege für die Ziel-Linie. Neunmal machte ein anderes Mitglied mehr Schaden, etwa Muntier, Letarking, Groudon oder Mewtu.
- Ansätze (Design: `docs/superpowers/specs/2026-11-30-mvp-lenkung-design.md`):
  - Heuristik „Mega-Linie führt“: blind für den Schadensstand und die Siegchance.
  - Simulation mit Schadensbilanz in der Liga: gewählt.
  - Zusätzlich Führung auf der Route: zurückgestellt. Eine schwache Linie, die vorne fällt, bekommt keine Level.
- Entscheidung:
  - Auf dem Vorbereitungs-Bildschirm einer Boss-Kette, die den Run beendet (Arena: Liga im dritten Gebiet), zählt die Simulation den Schaden mit.
  - Sie startet mit dem Schadensstand des Runs (`state.runStats.contrib`, eine Kopie, nur gelesen) und addiert die Angriffe aus `runBattle(...).detailedLog` nach `_uid`, wie das Spiel.
  - Je Reihenfolge entsteht `mvpRate`: die Chance, dass die Kette fällt und der Eintrag mit dem meisten Schaden zur Linie gehört (jede Form zählt, wie `lineMvpCount`).
  - Wert einer Reihenfolge: `mvpRate + 0,25 · (Siegquote + 0,25 · Fortschritt)`. Ein Sieg ohne MVP zählt also noch etwas. Hat keine Reihenfolge eine MVP-Chance, gilt der Wert wie bisher (D-043).
  - Die Linie kommt aus dem Stein des Runs (`pkbot.megaLearn.pending`) und dem Fortschritt des Spiels (`megaProgress`, nur gelesen), einmal je Stein. Ohne Mega-Ziel, auf Leiter-Runs ohne Stein und außerhalb von Challenges bleibt alles wie bisher.
  - Begründung im Log, etwa „boss sim: 60 % → 55 % with order …, mega MVP 10 % → 45 % (D-074)“.
  - Schalter `FLAGS.mvpSteer`, Standard an.
- Abwägung: Der Bot nimmt in der Liga etwas weniger Siegchance in Kauf, wenn die Chance auf einen MVP-Sieg deutlich steigt. Bei 60 % gegen 55 % Siegchance und 10 % gegen 45 % MVP-Chance wählt er die zweite Reihenfolge. Bei 80 % gegen 30 % und gleicher MVP-Chance bleibt er bei der ersten. Echte Zufallsergebnisse sagt er nie vorher, die Simulation nutzt eigene Seeds (R-239).
- Prüfung: `tests/unit/mvp-steer.test.ts` (Schadensbilanz, MVP-Prüfung, `orderStats` über Seeds, Wert in der Engine, Schalter, Verdrahtung im Bot). Live: Messung `chal34` (A/B).
- Nachtrag Code-Review (2026-11-30, Subagent, vor `chal34`): Kern korrekt (Zuordnung `attackerIdx`, frische Bilanz je Seed, `contrib` nur gelesen, Liga-Erkennung). Behoben:
  - Ein Fehler beim Lesen des Fortschritts schaltet nicht mehr alle Simulationen dieses Ticks ab. Er wird je Stein nur einmal versucht.
  - Der Cache der Liga-Simulation kennt die Linie.
  - Unter Lenkung zählt eine klar bessere Siegchance (mindestens 0,04 im alten Wert) bei gleicher MVP-Chance wieder für sich.
  - Die Tests prüfen jetzt, dass keine Bilanz zwischen Seeds durchsickert (mit Mutationstest geprüft), dass nur die Kette zählt, die den Run beendet, und den Fehlerfall.
  - Geprüft: `pickRunMVP` wertet alle `contrib`-Einträge aus, auch freigelassene Mitglieder, wie die Simulation.
  - Offen, weil selten: Mit `FLAGS.jointOrder` (nur in A/B-Builds) kann die Routen-Reihenfolge die Führung der Linie (D-075) überstimmen.
- Nachtrag nach `chal34` (2026-11-30, A/B mit D-075, je zwei Instanzen à 120 min): Mit Lenkung 7 von 8 Siegen mit MVP der Ziel-Linie (etwa 1,75 pro Instanz-Stunde), ohne 2 von 5 (etwa 0,5 pro Stunde). Ohne Lenkung lag der Anteil über `chal32` bis `chal34` bei 14 von 32 Siegen. Die Siegquote sank nicht (8 von 58 gegen 5 von 60). Die Schalter bleiben an. Details in STRATEGY.md, Änderung 29.

**D-075 – Mega-Linie führt auf der Karte** (2026-11-30, Änderung 29, ergänzt D-074)
- Anlass: Die Spielstände beim Liga-Eintritt (`league-states` aus `chal29` bis `chal32`, `state.runStats.contrib`) zeigen, wo der MVP verloren geht. Larvitar lag in 36 Liga-Eintritten nur 16-mal im Schaden vorn, im Schnitt mit 36 % des Run-Schadens. Lag die Linie hinten, fehlten meist 50 bis 97 Prozentpunkte. Oft hatte ein gefangenes Letarking oder Muntier 94 bis 98 % des Schadens und Despotar 1 %. Karpador/Garados lag in 21 von 28 Eintritten vorn, Kaumalat/Knakrack in 68 von 75. So große Lücken kann die Liga allein (D-074) nicht schließen. Grund: Auf der Karte führt immer das stärkste Mitglied (D-049), und der Führende macht den Schaden.
- Entscheidung:
  - In einem Run für einen Mega-Stein führt auf der Karte das Mitglied der Stein-Linie, sobald es stark genug ist: nicht besiegt, mindestens 40 % KP und mindestens die Hälfte der Bewertung des stärksten Mitglieds (`monScore`).
  - Bei gleichem Level ist das für Despotar gegen Letarking gegeben (etwa 80 %) und für Garados (etwa 75 %). Pupitar gegen Letarking liegt an der Grenze (etwa 50 %). Larvitar gegen Muntier reicht (etwa 75 %), gegen Letarking nicht (etwa 40 %). Karpador führt nie (etwa 20 %).
  - Steht die Linie schon vorn, schiebt die übliche Regel sie nicht mehr zurück. Ist sie zu schwach, gilt die übliche Regel (D-049).
  - Begründung im Log, etwa „mega lead: Tyranitar leads for the MVP (82 % of the strongest, D-075)“.
  - Die Simulationen der Route rechnen mit der Reihenfolge, die tatsächlich gilt. Ein riskanter Weg fällt also weiter auf.
  - Vor Arena-Bossen entscheidet wie bisher die simulierte Siegchance. In der Liga gilt D-074.
  - Schalter `FLAGS.megaLead`, Standard an.
- Abwägung:
  - Die Linie bekommt mehr Treffer ab. Fällt sie, kämpft der Nächste weiter. Sie bleibt dann besiegt bis zum nächsten Pokémon-Center, die Level bekommt sie als Teilnehmer trotzdem.
  - Die Siegquote kann etwas sinken. Für die Steine zählt aber nur „gewonnen und MVP“.
  - Die Messung `chal34` vergleicht D-074 und D-075 zusammen mit dem Stand davor.
- Nachtrag nach `chal34`: Beim Liga-Eintritt lag die Ziel-Linie mit Führung in 19 von 21 Fällen im Schaden vorn, ohne in 9 von 18 (Karpador/Garados im Mittel 91 % gegen 52 % des Run-Schadens). Live-Begründung etwa „mega lead: Larvitar leads for the MVP (91 % of the strongest, D-075)“.
- Prüfung: `tests/unit/mvp-steer.test.ts` („mega lead on the map (D-075)“: echte Basiswerte, Schwellen, KP, Engine mit und ohne Linie, Schalter; Bot reicht die Linie an die Engine).

**D-076 – Token-Tipp im Overlay** (2026-11-30, [eigene Idee], ergänzt D-073)
- Anlass: Die Token setzt der Spieler selbst ein (D-073). Wo ein Token am meisten bringt, hängt davon ab, wie schnell der Bot die Linie farmt. In `chal32` und `chal33` brauchte Larvitar etwa 36 Runs für einen MVP-Sieg (2 in etwa 57, 1 in etwa 52), Karpador/Garados mit kurzen Runs deutlich weniger Zeit. Ein Token auf einer schnell gefarmten Linie verschenkt Zeit.
- Entscheidung:
  - Hat der Spielstand freie Token, zeigt die Zeile „Mega-Token“ eine zweite Zeile, etwa „Tipp: auf Despotar, spart etwa 4 h Farmen“ (nach dem UI-Review gekürzt, vorher eine eigene Zeile „Token-Tipp“ mit einem ganzen Satz).
  - Gewählt wird der offene, erreichbare Stein, für den der Bot die meiste Zeit bräuchte: MVP-Siege, die der Token abdeckt (5 oder der Rest), geteilt durch die geschätzten MVP-Siege pro Stunde aus den eigenen Runs (D-072, milder Vorwert 10 %, gemessen waren auf Stufe 1 5 bis 7 %, am Wochenende doppelt).
  - Nur Steine, deren Linie mindestens 8 eigene Runs hat. Ohne solche Daten gibt es keinen Tipp, nur die Zeile mit der Anzahl.
  - Der Bot setzt die Token weiter nie ein, der Knopf ist gesperrt (D-073).
- Abwägung: Steine von Linien, die der Bot nicht farmt (nicht im PC), kennt der Tipp nicht. Ob ein Token dort mehr nützt, entscheidet der Spieler. Der Tipp nennt nur die eingesparte Farm-Zeit.
- Prüfung: `tests/unit/mega-learn.test.ts` („token tip (D-076)“), `tests/unit/bot-mega-learn.test.ts` (Tipp nach dem Abrechnen, kein Tipp ohne Daten), `tests/unit/overlay.test.ts` („token tip“), E2E „mega goal and token rows fit the screen“ (Zeile passt auf alle Viewports).

**D-077 – Overlay zeigt die Orden-Leiter** (2026-11-30, [eigene Idee], ergänzt D-073, Hinweis aus dem Review)
- Anlass: Während der Leiter spielt der stärkste Carry, nicht die Mega-Linie. Wer auf Steine wartet, sieht nur Regigigas und hält das für einen Fehler. Die Begründung steht nur kurz in „Zuletzt“.
- Entscheidung: Eine Zeile „Orden-Leiter“ im Overlay mit zwei festen Zeilen, etwa „Stufe 5, Ziel 7 (2 Mega-Token)“ und „Versuch 2/12, Mega-Linie wartet“. Ruht die Leiter: „Ruht nach 12 Niederlagen auf Stufe 6“ und „Mega-Linie farmt wieder Stufe 1“. Ohne Leiter (Stufe 7 verdient, kein Mega-Ziel, fest gewählte Stufe) gibt es keine Zeile. Gelesen wird am Stufen-Bildschirm.
- Zurückgestellt: ein Knopf, der eine ruhende Leiter neu startet. Nach `chal33` (Stufen 3 bis 7 mit dem stärksten Carry in 5 bzw. 9 Runs) ist ein Ruhen nach 12 Niederlagen unwahrscheinlich.
- Prüfung: `tests/unit/ladder.test.ts` (Stand der Leiter, Zeile im Bot), `tests/unit/overlay.test.ts` („badge ladder“), E2E „mega goal and token rows fit the screen“ (4 Viewports, auch ruhend).
- Nachtrag UI-Review (2026-11-30, ui-reviewer): Die ersten Texte waren ganze Sätze in 12 px (auf dem iPhone 3 Zeilen), „Stufe 5 von 7“ widersprach den 8 Stufen in den Einstellungen, „von 12“ wirkte wie eine Spielregel, und die Testdaten waren unmöglich (Despotar 2/5 neben „5 MVP-Siege“). Jetzt gibt es kurze Datenzeilen mit festen Umbrüchen. Zahl und Wort bleiben zusammen (geschütztes Leerzeichen, ohne Lookbehind wegen Safari 15). Der Schlüssel-Wert-Block hat auf dem iPhone 14 px. Die Farbe der Wertzeilen ist korrigiert: Die Regel für die Beschriftung traf auch die inneren Zeilen, der E2E-Test prüft das jetzt. Offen und älter: Das aufgeklappte Panel verdeckt auf dem Desktop Teile der Startseite (R-002, P5), die neuen Zeilen machen es etwas höher.

**D-078 – Alle Challenges: Wochen-Challenge, Botogels Bescherung und der Plan „Automatisch“** (2026-12-07, Änderung 30, Auftrag des Nutzers vom selben Tag)
- Anlass: Laut der Aufklärung vom 2026-12-07 (GAME_RECON §9a) gibt es fünf Bereiche. Diese Fakten waren neu:
  - MVP-Siege zählen in jeder gewerteten Challenge, auch in der Tages- und Wochen-Challenge.
  - Die Tages-Challenge zahlt 2.000 ₽ pro Tag. Jede Teilstufe der Woche zahlt beim ersten Sieg 2.000 bis 10.000 ₽.
  - Die Wochen-Challenge konnte der Bot nicht starten.
  - Diese Woche läuft Botogels Bescherung mit eigenen Geschenk-Bildschirmen.
- Ansätze und Abwägung: Design `docs/superpowers/specs/2026-12-07-alle-challenges-design.md`.
  - Geschenke: Simulation je Geschenk statt fester Rangfolge.
  - Ablauf: Plan „Automatisch“ statt rein manueller Wahl.
- Entscheidung:
  - **Neue Wahl „Automatisch (alle)“, auch als Voreinstellung.** Erst die Tages-Challenge, solange sie heute offen ist (höchstens 3 Versuche am Tag). Dann offene Pflicht-Teilstufen der Woche (höchstens 4 Versuche je Teilstufe und Woche, nur unterstützte Wochen). Dann die Arena wie bisher (Leiter, Mega-Farm). Ein gespeichertes „arena“ aus der alten Voreinstellung wird einmalig umgestellt.
  - **Wochen-Challenge:** Der Bot wählt die erste offene Pflicht-Teilstufe. Wochen mit Koop- oder Deck-Merkmalen (`soulLink`, `slParallel`, `slPartner`, `slSolo`, `deck`, `spEndless`) spielt er nicht. Bei manueller Wahl pausiert er dann mit Begründung (R-041).
  - **Botogels Bescherung:** Jedes Geschenk wird als Team-Variante gegen die nächsten Bosse und die Liga simuliert (Wertung wie beim Tausch). Typwahl und Botogel-Wahl folgen dem Ergebnis. Ohne Bridge gilt eine feste Rangfolge. Ein unbekanntes Geschenk führt zur Pause.
  - **Endlos-Modus:** wird nie gestartet oder fortgesetzt. Er bringt keinen MVP, und ein geparkter Run gehört dem Nutzer.
  - **Geschenk im Stiefel** (`.weekly-gift-btn`): holt der Spieler selbst ab, das Overlay weist darauf hin.
- Prüfung: siehe Design, Abschnitt Prüfung. Live: `wk2` (Bescherung), `auto1` (Plan).

**D-079 – Overlay neu: Leiste mit Orden-Etui, Blatt mit Reitern, Lage nach freien Spielknöpfen** (2026-12-07, Auftrag des Nutzers „effizienter und schöner, erst iPhone, dann PC“)
- Befund vorher (echtes Spiel, WebKit iPhone 13 mit Safari-Leisten, 390×664):
  - Das aufgeklappte Overlay belegte rund 60 % der Höhe. Relikt-Karten, Kampf und Karte waren kaum zu sehen.
  - Die eingeklappte Pille zeigte nur „Pausiert/Start“.
  - Der Bot zeichnete bei jedem Ereignis alles neu. Dabei sprang das offene Blatt an den Anfang.
  - Unten liegen auf dem iPhone je nach Bildschirm Spielknöpfe: „Überspringen“ bei der Relikt-Wahl, „Nochmal spielen“ bei Game Over, die Start-Knoten der Karte, die letzte PC-Reihe.
- Entwürfe (HTML über einem echten Spielbildschirm, Screenshots in `artifacts/`, nicht eingecheckt, weil sie den privaten Spielstand zeigen):
  - **A** Leiste unten, Tippen öffnet ein Blatt.
  - **B** Leiste oben.
  - **C** schwebender Ball am Rand.
  - B verdeckt Titel und Spielleiste. C zeigt zu wenig und liegt mitten auf Karten und Karte.
  - **Gewählt A**, ergänzt um eine automatische Lage.
- Entscheidung:
  - **Leiste**, immer sichtbar, etwa 64 px:
    - Status in Wort und Farbe und die 9 Etappen als Orden-Etui (Liga als letztes, breiteres Feld).
    - In der zweiten Zeile Etappe, nächster Boss und Chance in der Pixel-Schrift des Spiels („Pokemon BW“, die Seite lädt sie schon).
    - Rechts die eine Hauptaktion Start/Pause und der Pfeil zum Aufklappen. Auf dem iPhone ist Start/Pause ein großer Symbolknopf, das Wort bleibt für Screenreader und Tests im DOM.
    - Ein Antippen der Leiste klappt auf und zu.
    - Bei einer Pause steht dort die Überschrift des Grundes: orange, wenn der Spieler dran ist, rot bei einem Problem.
  - **Blatt** mit vier Reitern statt einer langen Liste:
    - **Run:** Hinweise, Run-Karte mit Team und KP, die letzte Entscheidung auf 3 Zeilen gekürzt (Antippen zeigt alles), „Schritt“.
    - **Ziele:** Heute, Runs, Mega-Ziel, Orden-Leiter, Mega-Token.
    - **Einstellungen**
    - **Mehr:** Log, Export, Technik.
  - **iPhone:**
    - Start klappt das Blatt zu, damit das Spiel sichtbar bleibt.
    - Hält der Bot wegen eines Problems oder eines unbekannten Bildschirms, klappt es auf und zeigt den Grund.
    - Am PC bleibt es, wie es ist.
  - **Lage (`src/ui/dock.ts`):**
    - Das Panel geht dorthin, wo es die wenigsten sichtbaren Spielknöpfe überdeckt.
    - iPhone: unten (Daumenzone), oben oder direkt unter der Spielleiste.
    - PC: eine der vier Ecken.
    - Neu geprüft wird beim Bildschirmwechsel, höchstens alle 1,5 s. Bei Gleichstand bleibt die Lage.
    - Am PC bleibt ein gezogenes Panel, wo der Nutzer es hingelegt hat. Auf dem iPhone gibt es kein Ziehen, also auch kein versehentliches Verschieben.
  - **Effizienz:**
    - Auf der Seite wird höchstens einmal pro Frame gezeichnet.
    - Reiter und Scrollposition bleiben beim Neuzeichnen erhalten.
    - Das Formular wird nur neu gebaut, wenn sich die Einstellungen ändern.
  - Farben und Akzent bleiben (D-041). Neu sind die Pixel-Schrift für Zahlen des Spiels und eine doppelte Kante wie die Rahmen im Spiel.
- Prüfung:
  - Unit-Tests: `tests/unit/dock.test.ts` (Lage), `tests/unit/overlay.test.ts` („overlay redesign“: Leiste, Pause-Farben, Reiter, Zuklappen).
  - E2E: alle 64 Tests auf 5 Projekten, die Reiter ersetzen die bisherigen Aufklapper.
  - Screenshots über dem echten Spiel (iPhone 390×844, 390×664, Desktop 1440×900) in `artifacts/`.
  - UI-Review folgt.
- Nachtrag UI-Review Runde 1 (2026-12-23, ui-reviewer, Funde behoben):
  - **Verdeckte Spielleiste (P0):** Die Lage zählt jetzt gewichtet. Wahlkarten und Hauptknöpfe zählen 3, Kartenknoten 2, der Rest 1. Die Spielleiste oben (₽, Menü, Laden, Vollbild und alles, was oben bis 60 px endet) wird nie verdeckt. Auf dem iPhone gewinnt bei Gleichstand unten (Daumenzone). Ein neuer Bildschirm, das Auf- und Zuklappen und ein anderer Reiter prüfen die Lage sofort neu.
  - **Kein Aufklappen von selbst (P0):** Das aufklappende Blatt verdeckte bei einem Halt die Knöpfe, die der Spieler drücken soll. Jetzt bleibt es zu. Die Leiste sagt in höchstens zwei Zeilen, warum der Bot hält und was zu tun ist, etwa „Unbekannter Bildschirm. Klick einmal selbst weiter, dann ▶.“ Bei einem Fehler heißt der Status „Problem“ (rot). Auf dem iPhone ist das Blatt nach dem Laden zu, und ein Tippen ins Spiel klappt es zu. Die Klicks des Bots zählen dabei nicht, sie sind keine echten Ereignisse.
  - **Was der Bot gerade tut:** Beim Laufen zeigt die zweite Zeile die Tätigkeit auf Deutsch, etwa „Weg zu Janine“, „Kampf“, „Wählt Geschenk“ oder „Entwicklung“, dazu „Sieg 82%“. Ohne Lauf steht dort wie bisher Etappe und nächster Boss.
  - **Problem-Box mit nächstem Schritt:** Sie nennt die Handlung vor dem technischen Detail und hat die Knöpfe „Nochmal versuchen“ und „Log ansehen“.
  - **Deutsch:** Pokémon-Namen kommen aus `displayName` des Spiels (Sprache und Spitzname), nur für die Anzeige. Strategie und Logs behalten die englischen Namen. Die Log-Zeit ist deutsch formatiert, die Versionswarnung auch.
  - **Kleinkram:** Am PC löst das Loslassen nach dem Ziehen kein Zuklappen mehr aus, und das Panel bleibt beim Ziehen ganz im Bild. Das Etui schrumpft auf schmalen Leisten. Auswahlfelder sehen in WebKit und Chromium gleich aus. Auf dem iPhone haben Schlüssel-Wert-Zeilen und Team 16 px, und das Blatt nimmt mit der Leiste höchstens die halbe Höhe ein.
  - **Neu unter „Erweitert“:** „Platz des Overlays“ mit Automatisch, Immer unten oder Immer oben, als Ausweg, falls die Automatik einmal danebenliegt.
  - Prüfung: `tests/unit/dock.test.ts` (Gewichte, harte Zone, unten bei Gleichstand), `tests/unit/overlay.test.ts` (Tätigkeit, Halt in der Leiste ohne Aufklappen, Problem-Box), E2E `phone: a tap on the game folds the sheet`. Die iPhone-Tests klappen das Blatt jetzt wie ein Spieler mit dem Pfeil auf.

**D-080 – Spielversion 3.11: der Hinweis zur Ultra-Warp-Fahrt wird geschlossen, das Event selbst bleibt beim Spieler** (2026-12-23, Live-Fund beim Kurztest)
- Befund: Seit 3.11 (Bundle `bundle.a616cfe5e0.js`) zeigt das Spiel auf dem Startbildschirm einmalig `#uwr-overlay` mit „Entschuldigung wegen des Ultra-Warp-Ritts!“ und dem Knopf „Danke!“. Der Bot hielt dort als unbekannter Dialog (`v311`, nach dem zweiten Run).
- Aus dem Spielcode (`uwrShowRefund`): Das Spiel schreibt die Tickets gut (`uwrRefundTickets`), **bevor** es den Hinweis zeigt. „Danke!“ (`.uwr-back`) entfernt nur den Hinweis. Klicken gibt also nichts aus und holt nichts ab.
- Entscheidung: Neue Overlay-Art `notice`. Erkannt wird nur `#uwr-overlay` mit `.uwr-back` und **ohne** `.uwr-catch-stage`. Der Bot klickt `#uwr-overlay .uwr-back`. Der Fang-Dialog der Fahrt selbst hat denselben Knopf, öffnet damit aber die Fahrt wieder. Er bleibt unbekannt, der Bot hält dort. Die Ultra-Warp-Fahrt (Tickets, Ultrabestien) spielt der Bot nicht, sie ist Sache des Spielers.
- Prüfung: Fixtures `title-uwr-refund` und `title-uwr-caught` (aus dem Markup des Spiels gebaut, Startbildschirm-Snapshot plus Dialog), Detector- und Engine-Tests, Live-Kurztest `v311b`.

**D-081 – Nutzertest 0.2.0: Auswahllisten bleiben offen, die Starterliste nennt wieder Namen** (2026-12-23, Rückmeldung des Nutzers zur Chrome-Version)
- Befund 1, „das Popout-Menü schließt sich immer direkt“:
  - Das Overlay baute bei jedem Neuzeichnen das ganze Panel neu. Ohne Lauf liest der Bot alle 1,5 s den Zustand neu, beim Lauf öfter. Dabei wurde auch das Einstellungsformular kurz aus dem Panel genommen und wieder eingesetzt.
  - Ein `<select>`, dessen Element verschoben wird, schließt seine offene Liste. Deshalb gingen die Auswahllisten nach höchstens 1,5 s von selbst zu.
  - Zusätzlich klappte „Erweitert“ nach jeder geänderten Einstellung wieder zu, weil das Formular neu gebaut wurde.
- Befund 2, „bei Starter steht überall BST“:
  - Seit 3.11 hat das Spiel Namen und Werte in seinem eigenen Pokédex (`window.__POKEDEX__`, geladen aus `data/pokedex.json`). Den Cache `pkrl_poke_<id>` und `pkrl_species_list`, aus dem das Formular las, füllt es nicht mehr.
  - Die Liste zeigte deshalb Einträge wie „(BST ?)“ ohne Namen.
- Entscheidung:
  - Ein unveränderter Zustand zeichnet nichts neu.
  - Der Einstellungsbereich bleibt beim Neuzeichnen an seinem Platz. Nur Leiste, Reiter und die anderen Bereiche werden neu gebaut. Das Formular wird nur neu gebaut, wenn sich Einstellungen oder Starterliste ändern. Ein offenes „Erweitert“ bleibt dabei offen.
  - Ändert sich nur etwas im Overlay selbst (Reiter, Rückfrage bei „Einschalten …“), zeichnet es den letzten Zustand sofort neu. Das fand der E2E-Test `confirmation flow`: Ohne das blieb die Rückfrage unsichtbar, weil sich am Zustand des Bots nichts geändert hatte.
  - Solange eine Auswahlliste des Overlays den Fokus hat, verschiebt sich das Panel nicht. Die Leiste zeigt trotzdem weiter den aktuellen Stand. Ein Anhalten des Neuzeichnens wurde verworfen, denn nach einer Wahl behält die Liste den Fokus, und die Leiste wäre eingefroren.
  - Die Starterliste liest der Bot einmal pro Seite: die Linien aus `poke_hof_index` (nur lesend, wie bisher), Namen in der Sprache des Spiels (`tSpecies`) und BST aus dem Pokédex des Spiels über die Bridge (`speciesStats`, neues Feld `label`). Fehlt ein Name, steht „#Nummer“ da, fehlt der BST, steht keiner da. Ohne Bridge bleibt der alte Weg über den Cache.
  - Nichts davon schreibt in den Speicher des Spiels (R-145).
- Prüfung:
  - `tests/unit/roster.test.ts`: Namen und BST aus dem Spiel, Formular ohne „(BST ?)“, der Bot fragt einmal und legt die Liste in die Ansicht.
  - `tests/unit/overlay.test.ts`, „overlay keeps still while nothing changes“: Kein Neubau bei gleichem Zustand. Die fokussierte Auswahl bleibt dasselbe Element, während die Leiste neu gezeichnet wird. „Erweitert“ bleibt offen.
  - Live mit der Chrome-Erweiterung gegen 3.11: Die Starterliste nennt Namen und BST, und die Auswahl bleibt über mehrere Sekunden dasselbe Element.
  - Nebenbei: Der E2E-Test `overlay mounts` erwartete keine Versionswarnung. Seine Testseite stammt aber aus 3.9, und seit 0.2.0 kennt der Bot 3.11. Er prüft jetzt, dass die Warnung beide Versionen nennt.
  - Gesamt: `vitest` 739/739, Playwright 67 bestanden, 4 gewollt übersprungen.

**D-082 – Spielmenüs (Mega-Armband, Spielmenü, Pokédex …): der Bot wartet, solange der Spieler sie benutzt, sonst schließt er sie** (2026-12-23, Rückmeldung des Nutzers „Unbekannter Bildschirm beim Mega-Bracelett Menü“)
- Befund:
  - Das Mega-Armband (`#btn-mega-nav` rechts oder „Mega Bracelet“ im Spielmenü) öffnet `#mega-stones-modal`, ein Menü aus `mountGameModal`. Der Bot kannte es nicht und hielt mit „Unbekannter Bildschirm“.
  - Das Spiel öffnet dasselbe Menü auch selbst: einmalig, wenn die ORAS-Megas frei werden (`maybePromptOrasMegas`), und nach der Wahl eines Mega-Starters (`chooseMegaStarter`).
  - Das Spielmenü (`#app-menu-modal`, ☰) ist derselbe Fall.
  - Der Schließen-Knopf (`.game-modal-header .btn-icon-close`) entfernt nur das Menü (`bindGameModalClose`). Er wählt nichts und gibt nichts aus.
- Entscheidung:
  - Neue Overlay-Art `game-menu` für eine feste Liste reiner Ansichts-Menüs des Spiels (`GAME_MENUS` im Detector): Mega-Armband, Spielmenü, Pokédex samt Detail, Erfolge samt Ziel, Ruhmeshalle, Item-Handbuch, Liga, Patch Notes, Challenge-Rekorde, Relikt-Info und Mitwirkende.
  - Konto, Laden, Vitamine, Gutscheine und Ranked stehen bewusst nicht in der Liste. Dort hält der Bot wie bisher.
  - **Der Spieler benutzt das Menü:** Hat der Spieler in den letzten 30 s selbst auf der Seite getippt, geklickt, gescrollt oder eine Taste gedrückt, wartet der Bot. Die Leiste zeigt „Spielmenü offen, wartet“. Gezählt werden nur echte Eingaben (`isTrusted`) außerhalb des Overlays. Die Klicks des Bots sind keine echten Ereignisse und zählen nie.
  - **Sonst** schließt der Bot das Menü mit dem Schließen-Knopf und spielt weiter. Das gilt 30 s nach der letzten Eingabe oder sofort, wenn das Spiel das Menü ohne Eingabe selbst geöffnet hat.
  - Während der Spieler das Menü benutzt, zählt seine Eingabe für den Watchdog als Änderung. Der Bot meldet dann kein „Spiel reagiert nicht“.
  - Mega-Token (`.mega-token-buy`) bleiben gesperrt (Guard, R-237). Der Schließen-Selektor trifft nur den Knopf im Kopf des Menüs.
  - Nebenbei behoben: Die Tätigkeit in der Leiste las die Art des Overlays, der Bot meldet aber die Element-ID (`map + evo-overlay`). „Entwicklung“ und „Setzt Item ein“ erschienen deshalb nie. Jetzt passen die IDs.
- Prüfung:
  - Fixtures `title-mega-menu` und `title-app-menu`: Markup des Spiels über dem Startbildschirm, die Profilzeile durch „Gast“ ersetzt.
  - `tests/unit/detector.test.ts`, `tests/unit/engine.test.ts`: warten, schließen, der Selektor trifft genau den Schließen-Knopf und keinen Token-Knopf.
  - `tests/unit/player-input.test.ts`: Nur echte Eingaben außerhalb des Overlays zählen.
  - Live mit der Chrome-Erweiterung gegen 3.11: Der Spieler öffnet das Mega-Armband, dann startet der Bot. Er wartet mit „Spielmenü offen, wartet“, schließt das Menü nach 31 s und spielt weiter. Die Zahl der Mega-Token blieb 1.

**D-083 – Wählt der Spieler selbst im Spiel, pausiert der Bot (R-213); Anhalte-Meldungen auf Deutsch** (2026-12-24, Auftrag „Werde fertig“, ruhendes Inkrement P3d teilweise aufgenommen)
- Befund:
  - R-213 war offen. Klickte der Spieler selbst, spielten Bot und Spieler gegeneinander. Der Bot klickte dann etwa einen anderen Weg als der Spieler.
  - Seit D-082 kennt der Bot die echten Eingaben des Spielers.
  - Bei der eigenen Durchsicht der Bildschirmfotos für UI-Review Runde 2 fiel auf: Die Benachrichtigung beim Anhalten war englisch und technisch („Pokelike bot paused: unknown screen …“).
- Entscheidung:
  - Ein echter Klick des Spielers auf ein Bedienelement des Spiels pausiert den laufenden Bot. Das gilt für Knöpfe, Kartenknoten und Wahlkarten. Die Leiste sagt dann: „Du hast selbst gewählt. Mit ▶ übernimmt der Bot wieder.“
  - **Keine Wahl** ist (`isPlayerChoice`):
    - ein Tippen auf leere Fläche, das auf dem iPhone das Blatt zuklappt (D-079);
    - die Spielleiste oben und die Navigationssymbole (`#run-menu-toggle`, `.map-menu-icons`, `.nav-more` wie das Mega-Armband, Vollbild);
    - alles in den Ansichts-Menüs aus D-082;
    - Hinweise und das Tutorial.
    Dort wartet der Bot wie in D-082 und spielt danach von selbst weiter.
  - Die Klicks des Bots sind keine echten Ereignisse und lösen nie eine Pause aus. Klicks im Overlay zählen auch nicht.
  - Die Texte für Halt-Grund und nächsten Schritt (`pauseHeadline`, `pauseAction`, `pauseMessage`) liegen jetzt in `core/pause-reason.ts`. Overlay-Leiste und Benachrichtigung nutzen dieselben Sätze. Die Benachrichtigung heißt „Pokelike-Bot hat angehalten“ und sagt zum Beispiel „Unbekannter Bildschirm. Klick einmal selbst weiter, dann ▶.“. Der technische Grund bleibt im Log.
- Weiter ruhend: R-214 (fremden Run übernehmen nur nach Bestätigung), R-108, R-109 und R-229.
- Prüfung: `tests/unit/player-input.test.ts` (Wahl gegen Ansehen auf echten Fixtures, Bot pausiert nur beim Laufen und nur bei einer Wahl), `tests/unit/pause-notify.test.ts`.

**D-084 – Weihnachtsexpress: Box öffnen oder aufheben nach der Chance gegen den nächsten Boss** (2026-12-24, Fund im Live-Test `v311c`)
- Befund:
  - Die Wochen-Challenge ist seit 3.11 der „Weihnachtsexpress“ (`christmas-express`, `state.challengeSleigh`, Endlos-Karten mit Stufe). Vor jedem Boss steht eine Geschenk-Box. Sie nutzt denselben Bildschirm `#gift-screen` wie Botogels Bescherung, hat aber die Karten `data-gift="open"` („Box öffnen“) und `"pack"` („Aufheben“).
  - Nach dem Öffnen erscheint ein Gast mit `"skip"` (überspringt die Animation) und danach `"claim"`.
  - Der Bot kannte diese Karten nicht und hielt mit „Unbekannter Bildschirm“ an. Laut R-010 war das richtig, aber es kostete den Run.
- Spielregel (Spielcode `showSleighStop`, `sleighVisitor`, `sleighReward`, `SLEIGH_GIFTS`):
  - Aufheben erhöht die nächste Box. Möglich ist das bis 3 Geschenke, nicht auf der letzten Karte.
  - Der Gast hängt von der Box ab:
    - Botogel bringt Bonbon-Level (2, 4 oder 8).
    - Arktos bringt Level und zusätzliche KP für den Run (4, 9 oder 18).
    - Celebi kommt nur, wenn jemand verletzt ist, und heilt 40, 70 oder 100 %.
    - Jirachi kommt nur bei schwachen Attacken und hebt sie an.
    - Lugia bringt alles, mit 4, 10 oder 20 % Chance.
    - Der Gast vom letzten Mal kommt nicht wieder.
  - Der Lohn wächst stärker als die Zahl der Boxen: 3 Boxen auf einmal bringen 6 bis 8 Level, 3 Boxen einzeln geöffnet zusammen nur 3 bis 6.
- Entscheidung:
  - Die Bridge rechnet den **erwarteten** Lohn der Box aus, als Mittel über die möglichen Gäste. Den echten Gast liest der Bot nie vorher aus (`sleighVisitor` ist ausgelost, R-239).
  - Sie spielt das Team mit diesem Lohn (auf Kopien, Level über die Spielfunktion `giftLevels`) und ohne ihn gegen den Boss direkt hinter der Box.
  - Der Bot **hebt auf**, wenn das Team den Boss auch ohne Box in mindestens 90 % der Simulationen schlägt oder die Box jetzt weniger als 3 Prozentpunkte bringt. Sonst **öffnet** er.
  - Ohne Simulation oder wenn Aufheben nicht geht, öffnet er immer. Das ist der sichere Weg.
  - Danach überspringt er die Animation und nimmt das Geschenk an.
- Warum so:
  - Ein Run der Wochen-Challenge endet mit der ersten Niederlage. Ein Level zu wenig vor einem knappen Boss kostet mehr als eine größere Box später.
  - Ist der Boss sicher, lohnt das Sparen, weil der Lohn überproportional wächst.
- Prüfung: `tests/unit/gift.test.ts` („Christmas Express box“: Lesen, Aufheben gegen Öffnen, Annehmen, Erwartungswert wie im Spiel, Team-Kopie). Live: `sleigh1`.

**D-085 – Simulationsfenster nur aus Mikrotasks (R-249)** (2026-12-24, Auftrag „Werde fertig“)
- Befund:
  - In `simulateNodes` und `simulatePaths` wartete der Simulator bei gesetztem Sim-Seed auf die asynchronen Gegner-Generatoren des Spiels (`wildEnemy`, `trainerEnemies`, `sampleCatch`, `legendaryEnemy`, `playNextMap`).
  - Hätte ein Generator auf das Netz oder einen Timer gewartet, wäre dazwischen Spielcode gelaufen, etwa ein Klick des Spielers oder ein Timer. Dieser Code hätte den Seed des Bots benutzt, und die Wiederherstellung hätte den echten Zufall danach zurückgespult. Das wäre ein Eingriff in den Zufall des Spiels (R-145, R-239).
- Entscheidung:
  - **Grundsatz:** Ein Sim-Fenster besteht nur aus Mikrotasks. Jedes `await` nach dem Setzen des Sim-Seeds läuft über `inWindow(promise)` (`core/bridge/sim-window.ts`). Das wartet höchstens 10 000 Mikrotask-Runden.
  - **Warum das reicht:** Solange die Mikrotask-Schlange nicht leer ist, führt der Browser keinen Timer, kein Ereignis und keine Netzantwort aus. In dieser Zeit läuft also nur die Simulation selbst.
  - **Abbruch:** Wartet ein Generator länger, wirft `inWindow` `SimYield`, noch innerhalb der Mikrotasks. Das `finally` der Simulation stellt den echten Seed wieder her, bevor irgendetwas anderes laufen kann. Der Fall wird mit `noteError('sim-window:yield')` protokolliert. Danach bleiben die Simulationen mit Generatoren für diese Seite aus (`windowStopped`). Der Bot spielt dann mit den Regeln ohne Simulation weiter.
  - **Wortlaut von R-249:** Die Forderung „kein `await`“ ist so wörtlich nicht erfüllbar, weil die Generatoren des Spiels `async` sind. Ein synchroner Nachbau wäre fehleranfällig und müsste mit jeder Spielversion nachgezogen werden. Den Zweck der Forderung, dass kein Spielcode mit dem Seed des Bots läuft, erfüllt die Mikrotask-Regel.
- Restfall:
  - Nach einem `SimYield` läuft der wartende Generator später mit dem echten Seed weiter und kann echten Zufall verbrauchen.
  - In 3.11 kommt das nicht vor, weil alle Daten der Generatoren lokal in `window.__POKEDEX__` liegen. Kommt es doch einmal vor, steht es im Log. Wegen `windowStopped` passiert es höchstens einmal je Seite.
- Prüfung: `tests/unit/sim-window.test.ts`.
  - Eine tiefe Kette von Awaits bleibt erlaubt.
  - Ein Generator mit Timer wird abgebrochen, und ein schon fälliger „Spiel-Timer“ sieht den echten Seed.
  - Ein Quelltext-Scan prüft, dass im Simulator nach `seedRng` oder einem Seed-Helfer jedes `await` über `inWindow` läuft. Gegenprobe: Ein entferntes `inWindow` lässt den Test scheitern.

**D-086 – „Neustart-Bestätigung überspringen“: Warnung und Abstand zum Run-Menü (R-226)** (2026-12-24)
- Befund:
  - Die Spieleinstellung `skipResetConfirm` lässt „Reset Run“ ohne Rückfrage durchgehen.
  - Der Bot klickt Reset nie. Der Guard sperrt `[data-menu="reset"]`, `confirmResetRun` und die Taste `R` (R-147). Seine Klicks gehen per Ereignis direkt an das gewählte Element, ein Fehlklick nach Koordinaten ist also ausgeschlossen.
  - Für den Spieler ist die Einstellung trotzdem ein Risiko, und ein künftiger Fehler im Bot hätte keine zweite Sicherung mehr.
- Entscheidung:
  - Der Bot liest die Einstellung bei jedem Lesen des Zustands (`gameSettingsView`).
  - Ist sie an:
    - Im Reiter „Run“ steht eine Warnung (`#pk-reset-warn`).
    - Das Log warnt einmal.
    - Der Guard sperrt zusätzlich das ganze Run-Menü: `#run-menu-toggle` und jeden Eintrag `.run-menu-btn`. Der Bot braucht dieses Menü nicht.
  - Ist die Einstellung aus, gilt die Sperre nicht mehr.
- Prüfung:
  - `tests/unit/guard.test.ts`: Sperre nur bei eingeschalteter Option; nur ein ausdrückliches `true` zählt.
  - `tests/unit/overlay.test.ts`: Die Warnung erscheint.

**D-087 – Fremder Run nur nach ▶ (R-214, ruhendes Inkrement P3d aufgenommen)** (2026-12-24)
- Befund:
  - Lief beim Start schon ein Run, etwa ein Nuzlocke des Spielers oder ein halb gespielter Weekly, spielte der Bot ihn ohne Rückfrage weiter (`resumeRuns` steht standardmäßig an).
- Entscheidung:
  - **Kennung:** Ein Run hat eine Kennung, einen FNV-1a-Hash von `state.runSeed`. Den Hash bildet die Bridge in der Seite, der Seed selbst verlässt die Seite nie (R-239).
  - **Eigene Runs:** Der Bot merkt sich die Kennungen seiner Runs unter `pkbot.ownRuns` (die letzten 30).
    - Eigen ist ein Run, den er selbst begonnen hat. Das erkennt er am letzten Klick auf einem Startbildschirm (Starter, Challenge-Auswahl, Challenge-Stufe, Region, Turm, Trainer).
    - Eigen ist auch ein Run, den der Spieler ihm mit ▶ übergeben hat.
  - **Rückfrage:** Ist auf einem Run-Bildschirm (Karte, Kampf, Fang, Item, Relikt, Tausch, Orden, Liga-Vorbereitung, Geschenk) ein Run offen, dessen Kennung der Bot nicht kennt, hält er an. Das passiert noch vor jeder Simulation und jedem Klick.
    - Die Leiste sagt: „Fremder Run. Mit ▶ übernimmt der Bot ihn, sonst spiel selbst weiter.“
    - Das ▶ auf genau diese Frage ist die Bestätigung.
  - **Ausnahmen:**
    - Der Titelbildschirm fragt nicht, weil dort kein Run gespielt wird.
    - Ohne Bridge gibt es keine Kennung, dann fragt der Bot nicht.
  - **Pause dazwischen:** Pausiert der Bot zwischen seinem Startklick und dem ersten Run-Bildschirm, gilt der Startklick nicht mehr. Was in der Pause passiert, ist Sache des Spielers.
- Folge:
  - Runs, die der Bot vor diesem Update begonnen hat, fragt er einmal nach.
  - Der Live-Test bestätigt die Frage wie ein Spieler. Er spielt den Spielstand des Nutzers mit dessen Auftrag.
- Prüfung: `tests/unit/takeover.test.ts`.
  - Kennung als Hash, nie der Seed.
  - Fragen, eigene Runs, neue Starts, Titel, fehlende Kennung.
  - Liste mit 30 Einträgen ohne Doppelte.
  - Der ganze Bot: Er pausiert ohne Klick, übernimmt nach ▶ und erkennt einen eigenen Start ohne Rückfrage.

**D-088 – Bereinigter Schnappschuss bei unbekanntem Bildschirm (R-215)** (2026-12-24)
- Befund:
  - Hielt der Bot an einem unbekannten Bildschirm an, blieb nur der Log-Text. Für ein neues Fixture musste jemand den Bildschirm von Hand nachstellen. So war es beim Weihnachtsexpress (D-084).
- Entscheidung:
  - **Kopie:** Eine Pause der Art „unsupported“ legt eine bereinigte Kopie der Seite an (`core/log/snapshot.ts`). Gereinigt wird nur ein Klon, die echte Seite bleibt unverändert.
  - **Ablage:** Die Kopie landet im Run-Export („Runs exportieren“), die neuesten 3. `npm run runs:import` schreibt sie als `snapshot-N.html` in den Run-Ordner. Vorher läuft derselbe Geheimnis-Scan wie für die Logs; ein Fund stoppt den ganzen Import.
  - **Entfernt (R-148):**
    - Skripte, Styles, das Overlay des Bots.
    - Ranked, Bestenlisten und Freunde, also Namen anderer Spieler.
    - Eingegebene Werte.
  - **Ersetzt:**
    - Kontonamen werden zu „Gast“, die Beschriftungen der Konto-Knöpfe zu „Konto“.
    - E-Mail-Adressen und lange Zeichenketten aus Buchstaben und Ziffern (Token, IDs, Base64) werden zu `[mail]` bzw. `[token]`. SVG-Pfaddaten bleiben unverändert.
  - Die Kopie ist höchstens 400 kB groß.
  - Den Kontonamen liest der Bot dafür nicht aus dem Speicher des Spiels. Er ersetzt die Stellen im DOM, an denen das Spiel ihn zeigt.
- Prüfung:
  - `tests/unit/snapshot.test.ts`: Namen, Token, Mail, fremde Spieler, Overlay, Skript und Eingaben sind weg; die Fixture-Struktur bleibt. Kein vorhandenes Fixture verliert etwas an die Token-Regel. Der Bot hängt die Kopie nur bei „unsupported“ an.
  - `tests/unit/runs-lib.test.ts`: Es bleiben die neuesten 3, sie werden in den Run-Ordner geschrieben, und ein Geheimnis stoppt den Import.

**D-089 – Platz des Overlays über dem echten Spiel-Layout, Pille, gekürztes Blatt (UI-Review Runde 2, R-002, R-155)** (2026-12-24)
- Befund (ui-reviewer, Runde 2):
  - Nachgemessen wurde mit dem öffentlichen CSS des Spiels. Dabei zeigten sich 7 P0-Funde: Die Leiste verdeckte „Play Again“ und „Main Menu“ auf dem Game-Over-Bildschirm, Schalter in den Spiel-Einstellungen, „Daily Pokésort“, Filter und Karten der PC-Box sowie die angebotene Karte beim Tausch. Am PC verdeckte das offene Panel Wahlkarten.
  - Ursachen:
    - Reine Anzeige-Karten (Team auf Game Over) zählten wie Wahlkarten.
    - Gezählt wurde nur, ob etwas verdeckt ist, nicht ob die Mitte eines Knopfs getroffen wird.
    - Knöpfe hinter einem Spielmenü zählten mit.
    - Es gab keinen Platz, der nichts verdeckt, und keine kleinere Form.
    - Die Testseiten hatten kein Spiel-CSS, darum blieben die Funde unentdeckt.
- Entscheidung (`src/ui/dock.ts`, `src/ui/overlay.ts`):
  - **Kosten statt Zählen:**
    - Wer die Mitte eines Knopfs verdeckt, zahlt 100 × Gewicht. Wer nur den Rand verdeckt, zahlt Gewicht × (1 + verdeckter Anteil).
    - Gewichte: Wahlkarten und große Spielknöpfe (`.btn-primary`, `.btn-secondary`, `.btn-lg`) 3, Filter und Sortierknöpfe 2, der Rest 1.
    - Hart (nie verdecken): die Spielleiste oben und der Schließen-Knopf eines Spielmenüs.
  - **Nur was der Spieler gerade antippen kann:**
    - `elementsFromPoint` an Mitte und Ecken, die eigene Ebene ausgenommen. Was hinter einem Spielmenü liegt, zählt nicht.
    - Karten zählen nur, wenn das Spiel sie antippbar macht (`role="button"`, `tabindex`, `data-shortcut`, `cursor: pointer`).
  - **Scrollbare Listen:**
    - Ein Knopf in einer Liste, die scrollt, kostet ein Viertel, denn der Spieler kann ihn unter der Leiste hervorscrollen. Die sichtbare Liste selbst zählt als Fläche.
    - Der Inhalt eines Spielmenüs, der scrollt, zählt mit Gewicht 2.
    - Nach dem Scrollen (200 ms Ruhe) sucht die Leiste ihren Platz neu.
  - **Pille:**
    - Verdeckt die eingeklappte Leiste überall etwas, schrumpft sie zu einer Pille in der Ecke, die am wenigsten verdeckt, bevorzugt unten rechts.
    - Die Pille zeigt Status, Pfeil und Start/Pause. Ein Tippen auf den Status klappt das Blatt auf.
    - Sie ist höchstens 176 px und nie breiter als die halbe Breite des Bildschirms. So bleibt die Mitte eines Knopfs über die ganze Breite frei.
  - **Offenes Blatt:**
    - Es wächst von seinem Rand nur bis vor den nächsten Spielknopf (`--pane-fit`).
    - Mindesthöhe: Leiste, Reiter und 160 px Inhalt.
    - Am PC wählt der Bot die Ecke, in der das volle Panel nichts verdeckt, sonst die mit dem längsten freien Blatt.
  - **Ausnahme mit Absicht:** Öffnet der Spieler das Blatt auf dem iPhone, darf es Knöpfe verdecken. Er hat es selbst geöffnet, und ein Tippen ins Spiel klappt es wieder zu (D-079).
  - **Spiel-CSS für den Test:**
    - `npm run fetch:game-css` lädt die öffentlichen Stylesheets des Spiels nur lesend nach `tests/fixtures/game-css/`.
    - Der Ordner ist gitignoriert, denn es ist die Arbeit des Spiels und nicht unsere zum Veröffentlichen.
- Weitere Funde aus Runde 2, gleich mit behoben:
  - Haltetext kürzer („Einmal selbst weiter, dann ▶.“), bis zu drei Zeilen.
  - Die Statuszeile hat auf dem iPhone 16 px.
  - Nur noch eine Hauptaktion beim Halt: „Nochmal versuchen“ ist entfallen, es gilt ▶ in der Leiste.
  - Kein Toast, solange das Overlay sichtbar ist (die Leiste sagt es schon).
  - Sichere Ränder (`env(safe-area-inset-*)`) jetzt auch links, rechts und oben mit Abstand.
- Prüfung:
  - `tests/unit/dock.test.ts` („dock round 2“, 6 Tests).
  - Neu: `tests/e2e/cover.spec.ts`. 22 Spielbildschirme und Menüs auf 4 Viewports, je beim Start und nach dem Scrollen aller Listen ans Ende. Keine Mitte eines antippbaren Spielknopfs liegt unter dem Overlay. Stand: 88/88 bestanden, Bilder unter `test-results/cover/`.
  - Gegenprobe: Die Messung des Reviewers ergab vorher 7 P0. Mit dem neuen Stand fand sie auf dem Desktop noch 3 Randtreffer von 131 Szenen, alle nach dem Scrollen ans Ende und keiner in der Mitte.
- **Nachtrag 2026-12-24, P1-Funde aus Runde 2:**
  - **Kein Springen:** Öffnet oder schließt der Spieler das Blatt oder wechselt er den Reiter, bleibt die Leiste auf ihrer Seite, nur das Blatt wächst. Das gilt, bis der Bildschirm wechselt oder gescrollt wird. Start/Pause bewegt sich dabei um höchstens 4 px (`cover.spec.ts`, „no jump“).
  - **„Zuletzt“ auf Deutsch:** `src/ui/explain.ts` übersetzt die häufigsten Begründungen in einen Satz, etwa „Kampf gestartet, Siegchance 33 %“ oder „Weg Fang → Trainer → Kampf … · Sieg gegen Pryce 100 %“. Unbekanntes bleibt wörtlich. Die Begründung des Bots erscheint nach einem Tippen.
  - **Spielmenü:** Leiste und „Zuletzt“ sagen, wann der Bot ein unbenutztes Menü schließt („Wartet auf dich · Menü schließt in 25 s“).
  - **Reihenfolge im Run-Reiter:** erst Halt und Speicherproblem, dann die Run-Karte, dann Hinweise (Version, Reset ohne Rückfrage, Tempo).
  - **Weitere Kleinigkeiten:**
    - Die Rückfrage zum Tempo scrollt sich ins Bild.
    - Die Option heißt kurz „Automatisch“.
  - **iPhone quer:** Ein Touch-Gerät mit höchstens 520 px Höhe gilt als Telefon. Das Blatt startet eingeklappt, die Leiste und die Pille gelten wie hochkant.
  - **Scrollbare Listen genauer:** Ein Knopf kostet nur dann ein Viertel, wenn sich die Liste vom Rand der Leiste weg noch scrollen lässt. Eine Leiste unten braucht dafür Platz nach unten, eine Leiste oben Platz nach oben. Am Ende der Liste zählt er voll.

**D-090 – Ein Bot pro Spielstand: Sperre über Tabs und eine Seite für Erweiterung oder Userscript (R-108, R-229)** (2026-12-24)
- Befund:
  - `window.__pkbotApp` verhinderte einen zweiten Start nur in derselben JS-Welt.
  - Sind Erweiterung und Userscript beide installiert, liefen zwei Bots mit zwei Overlays auf einer Seite.
  - Sind zwei Tabs offen, spielten zwei Bots denselben Spielstand, der pro Origin im Speicher des Spiels liegt.
- Entscheidung (`src/core/run-lock.ts`):
  - **Über Tabs:**
    - Der Bot nutzt die Web-Locks-API des Browsers (`navigator.locks`, eine Sperre pro Origin, Name `pkbot-play`).
    - ▶ holt die Sperre mit `ifAvailable`. Jede Pause gibt sie frei, danach darf ein anderer Tab spielen.
    - Ist sie belegt, pausiert der Bot mit der Art `elsewhere`: „Der Bot läuft schon woanders. Halte ihn im anderen Tab an oder schließ den Tab, dann ▶.“
    - Ohne Web Locks (alte Browser) oder bei einer abgelehnten Anfrage spielt der Bot wie bisher. Das wird notiert, blockiert aber nicht.
  - **Auf einer Seite:**
    - Beide Welten teilen das DOM. Der erste Bot setzt `data-pkbot` auf `<html>`, mit „Erweiterung“ oder „Userscript“ als Wert.
    - Der zweite sieht das beim Start, zeigt einen Hinweis („Pokelike-Bot läuft hier schon (Erweiterung). Dieser bleibt aus.“) und startet kein Overlay. Er meldet keinen Startfehler (`PageOwned`).
  - **Regeln:**
    - Es wird kein Speicher des Spiels berührt, weder localStorage noch `poke_*`.
    - Das Attribut ist eine Markierung im DOM, wie das Overlay selbst.
    - Die Sperre lebt nur im Browser und verfällt mit dem Tab.
- Alternativen:
  - Eine Sperre im localStorage ist verboten (R-145) und kann nach einem Absturz hängen bleiben.
  - BroadcastChannel braucht eigene Absprachen und Zeitlimits. Web Locks gibt Sperren beim Schließen des Tabs selbst frei.
- Nachweis:
  - `tests/unit/run-lock.test.ts` (Sperre, Seite, Bot, App).
  - E2E `tests/e2e/extension.spec.ts` „one bot per page and per save“: Die Erweiterung läuft, das eingespielte Userscript bleibt aus. Ein zweiter Tab kann nicht starten, bis der erste pausiert.

**D-091 – Nach dem Neuladen weiterspielen, mit Bremse gegen Schleifen (R-109)** (2026-12-24)
- Befund:
  - Safari auf dem iPhone lädt Tabs neu, die es im Hintergrund schlafen gelegt hat. Auch F5 oder ein Absturz des Tabs laden die Seite neu.
  - Danach stand der Bot bisher still, bis der Spieler ▶ tippte. Bei langen Farm-Sitzungen für das Mega-Ziel kostet das Stunden.
- Entscheidung (`src/core/resume.ts`):
  - **Markierung:**
    - Während der Bot spielt, schreibt er alle 30 s eine Markierung `pkbot.running` in seinen eigenen Speicher. Der Speicher des Spiels bleibt unberührt.
    - Jede Pause löscht sie.
  - **Nach dem Neuladen:**
    - Steht die Markierung noch und ist das letzte Lebenszeichen höchstens 15 min alt, startet der Bot von selbst.
    - Ein Run, den er selbst begonnen hat, läuft weiter (R-214). Die Sperre über Tabs gilt wie bei ▶ (D-090).
  - **Bremse:**
    - Wurde die Seite in 10 min schon 3-mal neu geladen, während der Bot spielte, spielt er nicht weiter.
    - Er hält mit „stalled“ an und meldet sich.
  - **Einstellung:** „Nach Neuladen weiterspielen“ ist an und lässt sich ausschalten.
  - **SPA-Navigation:** Das Spiel wechselt Bildschirme ohne Seitenwechsel (`div.screen.active`). Dafür ist nichts weiter nötig.
- Alternativen:
  - Immer nach dem Neuladen starten: Nach einem bewussten Stopp oder bei einer Absturzschleife spielte der Bot dann ungefragt.
  - Nie neu starten, wie bisher: Auf dem iPhone ginge so Spielzeit verloren.
- Nachweis:
  - `tests/unit/resume-reload.test.ts`: Zeitfenster, Pause, Einstellung, Schleife, Bot.
  - E2E `tests/e2e/extension.spec.ts` „after a reload the bot plays on, after a pause it does not“.

**D-092 – UI-Review Runde 3: Platz über der untersten Knopfreihe, Blatt einklappen statt verdecken, feste Grenze für Ränder (R-002, R-155, R-182)** (2026-12-24)
- Befund des ui-reviewers in Runde 3: 3 P0, 7 P1, 13 P2.
  - P0:
    - Beim Tausch lag die Leiste über der ersten Tauschzeile, auf dem iPhone und am PC. Die Zeilen sind nur über `cursor: pointer` antippbar und zählten deshalb nicht als Spielknöpfe.
    - Pille und Panel berührten nach dem Scrollen ans Listenende Ränder von Knöpfen.
  - P1:
    - „Zuletzt“ und das Log wurden in einem gekürzten Blatt auf 0 px gequetscht.
    - Die Pille verschluckte den Haltegrund.
    - Start/Pause sprang beim Anhalten, weil die Leiste wuchs und später zur Pille wurde.
    - Auf dem iPhone saß die Leiste in 15 von 22 Bildschirmen oben, auch im Kampf.
    - Der Countdown des Spielmenüs war am PC abgeschnitten.
    - Der Screenshot „erster Start“ zeigte einen laufenden Run.
- Entscheidung (`src/ui/dock.ts`, `src/ui/overlay.ts`, `src/core/pause-reason.ts`):
  - **Was antippbar ist:**
    - Zu den bisherigen Spielknöpfen kommt jedes äußerste Element, dem das Spiel selbst `cursor: pointer` gibt, etwa Tauschzeilen, Modus-Karten und Zeilen der Spiel-Einstellungen. Gesucht wird im aktiven Bildschirm und in offenen Spielmenüs.
    - Wahlzeilen wiegen wie Wahlkarten 3.
    - Ein Knopf in einer scrollenden Liste zählt nur mit dem Teil, den die Liste zeigt.
  - **Neuer Platz:**
    - Direkt über der untersten Knopfreihe des Spiels, etwa über SKIP, DECLINE oder Play Again, solange das in der unteren Hälfte liegt.
    - Bei gleichen Kosten gilt die Reihenfolge: ganz unten, dann über der Reihe, dann oben. Die Pille kann dort ebenfalls sitzen.
  - **Blatt einklappen statt verdecken (`fold`):**
    - Würde ein Blatt, das der Spieler nicht auf diesem Bildschirm geöffnet hat, einen Spielknopf verdecken, zeigt das Overlay nur die Leiste. Das betrifft vor allem das am PC standardmäßig offene Panel.
    - Ein Tippen auf die Leiste öffnet das Blatt auf diesem Bildschirm wieder.
    - Liest der Spieler gerade, bleibt es offen. Lesen heißt: Er hat das Panel in den letzten 15 s berührt, darin getippt oder die Maus darüber bewegt.
    - Ein Blatt, das der Spieler öffnet, wird höchstens bis zur Leiste, den Reitern und 240 px Inhalt gekürzt (bisher 160 px).
  - **Kein Springen beim Anhalten:**
    - Start/Pause sitzt jetzt am äußeren Rand, rechts und an der Kante, an der die Leiste andockt. In der Pille sitzt er an derselben Stelle.
    - Ein Halt behält Seite und Höhe der Leiste.
    - Die Leiste zeigt den Halt in einer Kurzform von höchstens 48 Zeichen (`pauseShort`, zwei Zeilen) und wächst um höchstens 8 px, weg von ihrer Kante.
    - Die Pille zeigt bei einem Halt „!“ in der Farbe des Zustands.
    - Öffnet der Spieler das Blatt, behält die Leiste auch ihre Höhe über der Knopfreihe.
  - **Feste Grenze für Ränder (D-092):**
    - Gibt es keinen freien Platz, darf die Leiste höchstens 10 % der Fläche eines Spielknopfs berühren, nie seine Mitte. Der Knopf bleibt sichtbar und antippbar.
    - Das betrifft nur das iPhone SE und das iPhone mit Safari-Leisten: den Tausch (4 %) und das Ende der PC-Liste (5 %). Auf diesen kleinen Bildschirmen ist jeder Platz belegt.
    - Der Test misst den Anteil (`EDGE_MAX` in `tests/e2e/cover.spec.ts`).
  - **Weitere Funde behoben:**
    - Jeder Block im Blatt behält seine Höhe (`.pane > * {flex-shrink:0}`), das Log ist mindestens 120 px hoch und steht im Reiter „Mehr“ oben.
    - Ein gekürztes Blatt zeigt mit einem weichen Rand, dass es weitergeht.
    - Das Spielmenü zeigt „Menü schließt in 25 s“.
    - Besiegte Pokémon stehen als „K.O.“ da. Die leere Spur hat einen hellen Rand (3:1).
    - Die Bezeichnung lautet einheitlich „Siegchance“, in der Leiste kurz „Sieg“.
    - Die Hinweis-Toasts nutzen die Farben des Overlays und auf dem Handy 16 px.
    - Die Optionsseite der Erweiterung: Nach einer Checkbox verrutschte jede Zeile um eine Spalte.
    - Weitere Texte: „noch nichts“ statt „-“, „Mit ▶ öffnet der Bot die Challenge …“ statt „Start drücken“, das Panel heißt „Pokelike-Bot“.
    - Die Statusfläche ist mindestens 44 px hoch.
- Alternativen:
  - Eine noch kleinere Pille (nur Punkt und ▶): Der Status in Worten ginge verloren (UI.md, Status vorn).
  - Die Leiste bei einem Halt nie zur Pille machen: Auf vollen Bildschirmen läge sie dann auf der Mitte von Knöpfen, die der Spieler gerade selbst drücken soll.
- Prüfung:
  - `tests/unit/dock.test.ts` („dock round 3“, 20 Tests).
  - `tests/unit/pause-reason.test.ts` (Kurzform ≤ 48 Zeichen).
  - `tests/unit/overlay.test.ts` (Halt, „!“, Countdown).
  - `tests/unit/explain.test.ts`.
  - E2E `tests/e2e/cover.spec.ts`:
    - 22 Bildschirme × 5 Geräte × „bereit“ und „angehalten“, je am Anfang und nach dem Scrollen ans Ende: keine Mitte, kein Rand über 10 %, 176/176.
    - „no jump“ beim Aufklappen und beim Anhalten: 33/33.
  - `npm run shots`: 15 Zustände auf 4 Geräten, dazu quer (63 Bilder), sowie Popup und Optionsseite der Chrome-Erweiterung. Jeder Zustand prüft seinen Text, Sichtbarkeit und dass nichts abgeschnitten ist.

**D-093 – UI-Review Runde 4: Ein vom Spieler geöffnetes Blatt darf Knöpfe überdecken, am PC wird es lieber gekürzt (R-002, R-182, R-183)** (2026-12-29)
- Befund des ui-reviewers in Runde 4 (Urteil „nicht bestanden“): 1 P0, 6 P1, 10 P2.
  - P0: Auf iPhone, iPhone mit Safari-Leisten und iPhone SE überdeckt das Blatt, das der Spieler selbst geöffnet hat, Knöpfe des Startbildschirms. Am PC berührt das offene Panel die Story-Karte zu 1 %, obwohl darunter Platz wäre.
- Entscheidung:
  - **Ausnahme für das geöffnete Blatt:** Ein vom Spieler geöffnetes Blatt darf Spielknöpfe überdecken. Ein Tipp ins Spiel schließt es (Light Dismiss, D-079). Im Ruhezustand, also als Leiste oder Pille, ist nie ein Knopf verdeckt. Auf einem Telefon gibt es keinen Platz, an dem ein lesbares Blatt (mindestens 160 px Inhalt) und der ganze Startbildschirm nebeneinander passen. Ein Blatt, das sich beim Lesen selbst zusammenfaltet, wäre schlimmer.
  - **Am PC lieber kürzen:** Würde das gewünschte Mindestblatt (240 px Inhalt) einen Knopf berühren, wird es bis auf 160 px gekürzt (`minLow` in `src/ui/dock.ts`). Zum nächsten Knopf bleiben 8 px Luft statt 4 px.
- Alternativen:
  - Das Blatt auf dem Telefon nur über dem untersten Knopf öffnen: Auf dem SE blieben dafür unter 100 px, zu wenig zum Lesen.
  - Das Blatt beim Öffnen in die Mitte des Bildschirms legen: Es verdeckt dann die Knöpfe, die der Spieler gerade sucht.
  - **P1 behoben:**
    - Zeile 2 der Leiste nennt nur „Boss Name · Sieg 82 %“. Die Etappe steht schon im Ordenkasten, vorher war die Zeile auf dem iPhone abgeschnitten („Etappe 6/9 · Pr…“).
    - Der Reiter „Einstellungen“ bekommt die 1,7-fache Breite, damit das Wort nicht überläuft.
    - „Zuletzt“ steht über der Run-Karte, das Log zeigt die neueste Zeile oben (auf Safari und SE war sie unter dem Rand).
    - Der Haltegrund ist auf dem Telefon 16 px groß. Die Pille ist 184 px breit und hat 8 px Abstand vor ▶.
    - Das Chrome-Popup zeigt bei offenem Spiel den Zustand mit Farbpunkt und deutschem Wort, den Haltegrund wie die Leiste und „Zuletzt“ wie das Overlay. Bildschirm-ID und englische Entscheidung stehen nur noch im Overlay unter „Mehr“.
    - Einheitlich „Pokelike-Bot“, die Siegchance mit schmalem Leerzeichen („82 %“).
  - P2 bleibt für die nächste Runde offen: Kontrollkästchen-Abstände, Tempo-Frage `scroll-margin-top`, Erklärung zur gesperrten Orden-Stufe, Querformat je Gerät, englische Detailzeile im Problem-Hinweis, „Mega-Token“ gegen „Mega-Marken“ des Spiels.
- Prüfung:
  - `tests/unit/dock.test.ts` („dock round 4“: Menükarten bei y 352–528, das offene Panel beginnt bei y ≥ 536 und berührt nichts, die alte Regel berührt die Karte).
  - E2E `tests/e2e/userscript.spec.ts` („phone: a tap on the game folds the sheet“): Ein Tipp ins Spiel klappt das Blatt zusammen.
  - `tests/unit/overlay.test.ts` („UI review round 4“: Reihenfolge, Log, Tausch-Text, Leiste „Boss Janine · Sieg 82 %“), `tests/unit/popup-view.test.ts` (Popup läuft, angehalten, Problem, Übernahme, ohne Bridge).

**D-094 – Spielversion 3.12: Tausch nach jedem Boss in „Raus mit dem Alten“, neue Spielmenüs, geprüfte Version (R-077, R-271, R-280, R-281)** (2026-12-29)
- Anlass: Der Nutzer will, dass der Bot auch auf neue Updates achtet. Am 2026-12-29 lief das Spiel in Version 3.12 (Bundle `bundle.e8107b7abd.js`, Patch vom 2026-12-25 „Happy New Year“). Gelesen wurden die Patch Notes und der Spielcode, nur lesend, in einem frischen Profil ohne Konto und mit gesperrten Cloud-Endpunkten.
- Befund:
  - Die neue Wochen-Challenge `out-with-the-old` („Raus mit dem Alten“) hat zwei Pflichtstufen: „Abschied“ (`farewell`, 2.500 ₽, Level ×1,05) und „Großer Kehraus“ (`sweep`, 5.000 ₽, Level ×1,2, `oldNewHard`). Nach jedem Boss muss ein Teammitglied gehen, in „Großer Kehraus“ nach jedem dritten Boss zwei.
  - Der Tausch nutzt den Geschenk-Bildschirm: `#gift-choices.on-rows` mit einer Zeile `.gift-card.on-row[data-gift=<Platz>]` je Mitglied. Der Neuzugang (`state.oldNewNext`, Art passend zum Teamdurchschnitt) übernimmt Platz, Level und Item des Gehenden. Er behält seine eigenen Typen und erbt alle Typen des Gehenden, auch die schon geerbten (`oldNewInstance`, `oldTypesInherit`, `takeOldForNew`).
  - Ohne Anpassung hielt der Bot die Platznummern für unbekannte Geschenkarten und pausierte nach jedem Boss.
  - Neue Spielmenüs: Update-Hinweis (`patch-intro-modal`, einmal je Version), Weihnachtsgeschenk (`xmas-gift-modal`: das Spiel schreibt die 2.000 ₽ vor dem Anzeigen gut), Profil, Freunde (Taste G) und Ranked-Saison. Neu sind außerdem SpireMon Gen 2 (ein Kartenspiel, das der Bot nie startet) und die Alola-Liga mit Kukui als mögliches Ende einer Challenge.
- Entscheidung:
  - **Wer geht, entscheidet die Simulation:** Für jeden Platz baut die Bridge den Neuzugang mit dem eigenen Baustein des Spiels (`oldNewInstance`, sonst ein Nachbau mit derselben Typregel). Das Item geht mit, wie im Spiel. Jede Wahl ist eine Teamvariante aus Kopien gegen den aktuellen und den nächsten Boss, dazu die Liga, falls es eine gibt. Eigene Seeds, Zustand und Zähler werden danach wiederhergestellt (D-019). Vitamin-Boni bleiben außen vor, `loadBuffsIntoPokemon` ruft der Bot nie auf (D-057).
  - **Der Carry bleibt**, solange ein anderes Mitglied gehen kann (wie D-056). Bei Gleichstand, oft 100 % gegen 100 %, entscheidet die Vorschau des Spiels: Wer mehr Talentstufen bringt, geht zuerst, danach das niedrigere Level. Der Neuzugang erbt nämlich das Level, so bleiben die starken Mitglieder. Ohne Simulation gilt dieselbe Regel, und das höchste Level geht nie.
  - **Die neuen Menüs** behandelt der Bot wie die bekannten Spielmenüs (D-082): warten, solange der Spieler sie benutzt, sonst schließen über das X. Anmeldung (`save-auth-modal`) und Cloud-Speicher (`cloud-info-modal`) bleiben unbekannt, dort pausiert der Bot.
  - **Geprüfte Version:** `VERIFIED_GAME_VERSION = '3.12'`. Für die Version, gegen die dieser Build geprüft ist, gibt es keine Warnung „Andere Spielversion“, auch wenn der Spieler früher 3.11 bestätigt hat.
  - **Update-Kontrolle bei jedem Sessionstart:** Der SessionStart-Hook liest die Version auf pokelike.xyz (`.title-version`, höchstens 5 s) und vergleicht sie mit `VERIFIED_GAME_VERSION`. Weicht sie ab, steht ganz oben „⚠️ Spiel-Update … Patch Notes und Bundle lesen, Bot anpassen“. Im Spiel selbst warnt der Bot weiter über R-077 und spielt bei einer fremden Version vorsichtig.
- Alternativen:
  - Immer das niedrigste Level gehen lassen, ohne Simulation: Damit gingen oft gerade die Typen, die gegen den nächsten Boss zählen.
  - Den Carry mitsimulieren und gehen lassen, wenn es sich lohnt: Der Neuzugang erbt nur Level, Item und Typen, nicht Basiswerte und Attacken. Die Simulation des nächsten Bosses unterschätzt diesen Verlust für die spätere Liga.
- Prüfung:
  - `tests/unit/gift.test.ts` („Out With the Old swap“, „… simulation helpers“): Lesen der Zeilen, Wahl mit und ohne Simulation, der Carry bleibt, ein einzelnes Mitglied geht, die Engine klickt die Zeile, Typregel wie im Spiel, Kopien.
  - `tests/unit/detector.test.ts` (`weekly-old-new` → gift), `tests/unit/engine.test.ts` (neue Menüs, Anmeldung pausiert), `tests/unit/settings-auto.test.ts` (Versionswarnung), `tests/unit/explain.test.ts`.
  - Gegen das echte Spiel 3.12, Wegwerf-Seite ohne Konto: `oldNewInstance` baut Oddish auf Level 20 mit den Typen Pflanze, Gift, Feuer, Wasser und `_ownTypes` 2, genau wie der Nachbau.
  - Die Vorlage `tests/fixtures/dom/weekly-old-new.html` ist aus dem echten Schnappschuss `gift-sleigh.html` und dem Markup von `drawOldForNew` gebaut. Ein Live-Mitschnitt fehlt, weil der Wegwerf-Spielstand die Challenges nicht freigeschaltet hat (Lücke in R-281).

**D-095 – Bühnentest: Challenge-Runs ohne Spielstand im echten Spiel (R-281, R-190, R-275)** (2026-12-29)
- Anlass: Der Spielstand des Nutzers ging mit einem Containerwechsel verloren. Ein frisches Profil hält die Challenges gesperrt (Story-Sieg nötig), also gab es für die neue Wochen-Challenge „Raus mit dem Alten“ (D-094) keinen Live-Beleg, nur eine nachgebaute Vorlage.
- Entscheidung:
  - Der Live-Test bekommt den Schalter `LIVE_STAGE_RUN=weekly:<id>:<stufe>`. Dann startet das **Testgerüst** in seinem Wegwerf-Profil den Run über `startEndlessRun(CHALLENGE_STAGE, null, null, id)`. Das ist genau der Aufruf, den die Challenge-Seite des Spiels bei einem Klick macht. Ab der Trainerwahl spielt der Bot allein, nach der Übernahme mit ▶ wie bei jedem fremden Run (D-087).
  - Nach einer Niederlage geht der Bot ins Menü und hält an der Sperre an (Art `config`). Solange Zeit übrig ist, startet das Gerüst dann den nächsten Run.
  - Jeder Tausch wird in der Seite aufgezeichnet, nur lesend: Zeilen, Neuzugang, Team vorher und nachher. Ziel ist `PKBOT_OUT/oldnew-swaps.json`, das Markup des ersten Bildschirms kommt nach `candidates/`.
- Grenzen, unverhandelbar:
  - **Nur das Testgerüst** ruft die Startfunktion auf, nie der Bot. Der Bot startet Challenges weiter nur über die Knöpfe des Spiels und hält an einer Sperre an (R-227).
  - Nur im Wegwerf-Profil ohne `PKBOT_SAVE` (der Test bricht sonst ab), mit gesperrten Cloud-Endpunkten. Kein Konto, keine Spielstände des Nutzers, kein Schreiben durch den Test in den Speicher des Spiels. Was das Spiel beim Start selbst speichert, bleibt im Wegwerf-Profil.
  - Ein Bühnenlauf belegt Erkennung, Bedienung und Entscheidungen auf echten Bildschirmen. Für die Spielstärke zählt er nicht: Das frische Profil hat nur die Standard-Starter auf Level 5, der Nutzer spielt mit starken Startern aus seinem PC.
- Alternativen:
  - Story gewinnen lassen, um die Challenges ehrlich freizuschalten: Mit einem frischen Profil dauert das viele Stunden, und Story ruht (D-040).
  - Zustand in der Seite zusammenbauen und nur `drawOldForNew` aufrufen: Damit bleibt offen, ob der Bot den Weg zum Tausch und danach selbst schafft. Der Bühnenlauf zeigt beides.
- Prüfung (2026-12-29, Spiel 3.12, Stufe „Abschied“):
  - Lauf 1 (`artifacts/live-oldnew/`, 1 min): Der Bot übernahm den Run, gewann den ersten Boss und stand vor dem echten Tausch-Bildschirm. Er ließ Clamperl gehen und behielt den Starter Bisaknosp. Die Simulation dauerte 18 ms, der Klick 0,5 s. Das Markup liegt als `tests/fixtures/dom/weekly-old-new-live.html` vor (Test in `tests/unit/gift.test.ts`, „the live capture“).
  - Lauf 2 (`artifacts/live-oldnew2/`, 25 min, 17 Runs): Der Test bestand ohne Hänger, Fehlerpause oder unbekannten Bildschirm. Die 10 exportierten Runs enthalten 14 Tausche. Jeder ging mit einem Klick durch, der Starter blieb jedes Mal im Team, und Item und Typen wanderten wie im Spiel mit (z. B. Porygon2 mit 7 Typen nach vier Tauschen auf demselben Platz).
  - 0 Siege in 17 Runs, wie mit Level-5-Startern zu erwarten.
  - Ein Fehler im Recorder des Tests ist behoben: Er zählte den versteckten Tausch-Bildschirm nach dem Klick noch einmal. Jetzt zählt nur `#gift-screen.active`, und ein neuer Run verwirft einen offenen Tausch.
  - Lauf 3, Stufe „Großer Kehraus“ (`artifacts/live-sweep/`, 25 min, 30 Runs, Stand vor D-096): bestanden ohne Hänger, Fehlerpause oder unbekannten Bildschirm. 17 Tausche, darunter Doppeltausche nach dem dritten Boss („swap 2“) und Tausche mit nur einem Mitglied („the only member leaves“). 0 Siege, wie mit Level-5-Startern auf Stufe 1,2 zu erwarten.
    - Ein Fund daraus führte zu D-096: Bei zwei Mitgliedern gab die Simulation „Mitglied 1 geht“ 0 und „der Carry geht“ 0,75, die alte Regel schickte trotzdem Mitglied 1.
  - Lauf 4, Arena-Challenge (`LIVE_STAGE_RUN=intro`, `artifacts/live-arena/`, 25 min, 11 Runs, Build mit D-096 und D-097): bestanden ohne Hänger, Fehlerpause oder unbekannten Bildschirm. Mit den Level-5-Startern des frischen Profils kam der beste Run über sieben Orden bis Giovanni, ein anderer bis in die Top Vier (Will). 0 Siege. Damit ist die Arena auf Spiel 3.12 im echten Spiel durchgespielt, die Spielstärke mit den PC-Startern des Nutzers bleibt offen.

**D-096 – „Raus mit dem Alten“: Der Carry geht, wenn er sonst den Run kostet (R-281)** (2026-12-29)
- Anlass: Im Bühnentest „Großer Kehraus“ (D-095) hatte das Team zwei Mitglieder. Die Simulation gab „Mitglied 1 geht“ 0 und „der Carry geht“ 0,75. Die feste Regel aus D-094 schickte trotzdem Mitglied 1, und der Run war praktisch verloren.
- Entscheidung: Der Carry bleibt weiter, außer sein Tausch bringt in der Simulation mindestens **0,3** mehr Wert als die beste andere Wahl (`CARRY_SWAP_EDGE`). Der Wert ist aktueller Boss + 0,6 · nächster Boss + Liga.
  - Begründung der Schwelle: Der Neuzugang erbt Level, Item und Typen, aber nicht die Basiswerte und Attacken des Carry. Diesen Verlust unterschätzt die Simulation für die spätere Liga (D-094). Kleine Vorteile reichen deshalb nicht. 0,3 heißt etwa 30 Prozentpunkte gegen den aktuellen Boss, also den Unterschied zwischen „kommt weiter“ und „scheitert hier“.
  - Für das Mega-Ziel ändert sich wenig: MVP-Siege zählen nur in gewonnenen Runs, und ein Run, der am nächsten Boss scheitert, bringt keinen.
- Das Overlay sagt dann „Der Carry (Platz 2) geht, sonst wäre der Run verloren“.
- Prüfung: `tests/unit/gift.test.ts` („the carry leaves only when that saves the run“: 0 gegen 0,75 → der Carry geht; 0,83 gegen 1 und 0,5 gegen 0,79 → er bleibt), `tests/unit/explain.test.ts`.

**D-097 – UI-Review Runde 5: Haltetext, Daumenplatz, 8 px Luft, Blatt auf dem iPhone (R-002, R-155, R-182)** (2026-12-29)
- Anlass: Runde 5 des `ui-reviewer` fand kein P0 und vier P1 (Urteil „nicht bestanden“).
- Entscheidungen:
  - **Haltetext höchstens 40 Zeichen:** Auf dem iPhone SE hat die Zeile bei 16 px nur 189 px. Texte mit 48 Zeichen brauchten dort drei Zeilen, und „weiter.“ fiel weg. Jetzt passen alle in zwei Zeilen (in Chromium gemessen), etwa „Du spielst selbst. Weiter mit ▶.“ und „Fremder Run. Übernehmen mit ▶.“. Der Unit-Test prüft die Grenze.
  - **Freier Streifen unten (nur Telefon):** Beim Relikt lag ein kleines Info-Symbol direkt über „Überspringen“, deshalb wich die Leiste nach oben aus. Jetzt ist jeder freie Streifen ein Platz, der die ganze Leiste mit 8 px Luft fasst und in den unteren 40 % liegt. Der unterste Streifen geht vor. Ein Streifen in der Mitte zählt nicht, er läge über dem Inhalt des Spiels.
  - **Enge Leiste:** Passt die Leiste nur mit 4 px weniger Innenabstand oben und unten (58 statt 66 px), wird sie eng. Beispiel „Team voll“ auf dem iPhone: 74 px zwischen den Karten und „Team behalten“.
  - **8 px Luft auf dem Telefon:** Ein Platz näher als 8 px an einem Bedienelement kostet die Hälfte von dessen Gewicht. So verliert er gegen einen Platz mit Luft, aber nie gegen echtes Überdecken. Auf dem PC gilt das nicht, die Maus ist genau.
  - **Bei gleichen Kosten** entscheidet für die geschlossene Leiste nur der Platz (unten vor oben), nicht die Höhe.
  - **Blatt auf dem Telefon:** Ein vom Spieler geöffnetes Blatt behält seine volle Höhe (halber Bildschirm) und darf überdecken. Ein Tippen ins Spiel schließt es (D-093). Auf dem großen iPhone über dem Titel waren vorher nur 160 px Inhalt sichtbar.
- Grenzen: Auf Safari und dem SE gibt es bei Titel und „Team voll“ unten keinen freien Platz (21 bzw. 14 px). Dort bleibt die Pille oben. Spielmenü, Challenge-Wahl und Tower füllen den Bildschirm mit Bedienelementen, dort bleibt es wie bisher.
- P2 aus Runde 5, behoben:
  - Die Pille nennt den Halt in einem Wort (höchstens 10 Zeichen, `pauseWord`): „Unbekannt“, „Hänger“, „Fremd-Run“, „Du spielst“. Ein Fehler bleibt „Problem“.
  - Die Siegchance steht in der Leiste als „87%“, denn die Pixelschrift zeichnet das schmale Leerzeichen als ganze Zelle.
  - „Ziele“ zeigt unter den Runs die Siegquote. Die Tages-Challenge zeigt die Belohnung als Gewinn („+2.000 ₽“), nicht wie Kosten.
- Offen (P2): eigener Zustand „Run vorbei“, KP-Streifen im Haltezustand, Spielinfos unter der Pille, halbe Zeilen am Blattrand, Popup-Design, Rekord und Laufzeit in „Ziele“.
- Prüfung: `tests/unit/dock.test.ts` („dock round 5“ mit den echten Maßen von Relikt und „Team voll“), `tests/unit/pause-reason.test.ts`, Überdeckungstest `tests/e2e/cover.spec.ts` (209 bestanden, 3 gewollt übersprungen, 5 Projekte).
