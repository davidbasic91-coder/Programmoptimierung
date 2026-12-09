# Vorgehensplan (Version 2): Programm durchleuchten, analysieren, verbessern, optimieren

Grundlage: `Claude-Code-Programm-optimieren.md` in diesem Ordner.
Diese Version arbeitet die Reviews von Orchestrator C (`docs/review-vorgehensplan-opus-c.md`, PR #1) und Orchestrator B (`docs/review-vorgehensplan-b.md`, Branch `gemini/review-vorgehensplan`) ein.
Kennzeichnung: **[Bericht]** steht im Bericht. **[Doku]** habe ich am 9.12.2026 auf code.claude.com/docs geprüft. **[Annahme]** ist ergänzt, weil es nirgends belegt ist.

## 0. Zielprogramm (ausgefüllt am 9.12.2026 mit dem Nutzer)

Blocker B1 beider Reviews ist damit beantwortet. Offen bleibt nur die Baseline (siehe unten).

| Angabe | Wert |
|---|---|
| Zielprogramm | **Lernwerkzeug (Überarbeitung)**: eine HTML-Seite, die als App installiert ist. Quelle ist das Claude-Artefakt «Lernwerkzeug (Überarbeitung) (Copy)» mit 351 Dateien |
| Repo | **Dieses Repo, Ordner `ziel/`.** Es enthält einen Auszug aus dem privaten Repo `lernwerkzeug` (580 Commits, 30 GB Ordner). Das alte Repo bleibt unberührt. Entscheidung des Nutzers |
| Was in `ziel/` liegt | Quelltext `src/` (ca. 100 000 Zeilen JS, 4 200 Zeilen CSS), `bauen.py`, `pruefen.sh`, Soll-Zustand in `soll/`, bisheriger Stand in `referenz/`, Arbeitsregeln in `CLAUDE.md`. Details in `ziel/README.md` |
| Was bewusst fehlt | Material, Bilder, Schriften, Sicherungen, Bauergebnis, Git-Historie, `original/` (Bibliotheken) |
| Zugang | A, B, C lesen und schreiben in diesem Repo. Auf das alte Repo hat nur A lesenden Zugriff, auf dem Mac des Nutzers (Ordner `~/Desktop/Basic Skills Studio Umzug/Lernwerkzeug-Ueberarbeitung`) |
| Sprache, Grösse | JavaScript, CSS, Python zum Zusammenbauen. Fertige Seite ca. 11 MB |
| Läuft wo | Lokal beim Nutzer als installierte App. Nicht produktiv im Internet für andere |
| Was «optimieren» heisst | Schneller, weniger Fehler, übersichtlicher, vereinheitlichen, Bedienstruktur, UX und UI, Aufbau, einfacher zu bedienen, Gesamtcheck, Konsistenz, fehlende, problematische oder fehlerhafte Funktionen. Dazu **weitere Punkte, die der Nutzer nicht abschliessend aufzählen kann**: Die Orchestratoren denken selbst mit und leiten sie aus dem Soll-Zustand in `ziel/soll/` ab |
| Öffentlichkeit | Nach Angabe des Nutzers darf alles öffentlich sein |

**Gesamtcheck, nicht nur das Nötige:** Der Nutzer befürchtet, dass die Prüfer den Überblick verlieren und nur Teile prüfen. Deshalb deckt jeder Prüfer in Etappe 2 seine Dimension über den **ganzen** Code ab (Fehler, Sicherheit, Aufbau, Konsistenz, Bedienung, Geschwindigkeit, fehlende Funktionen). Die Gegenprüfung sortiert Scheinfunde aus. Das steht auch in `ziel/CLAUDE.md`.

**Wo was liegt:** Code-Änderungen kommen nach `ziel/`. Befund- und Übergabedateien liegen unter `docs/`.
**Entscheidung des Nutzers:** Befunde bleiben in diesem öffentlichen Repo (Review C, Punkt B3, wurde bewusst nicht übernommen). Das ist vertretbar, weil das Lernwerkzeug nicht produktiv im Internet läuft. Ändert sich das, vorher neu entscheiden.

**Offen für Etappe 1 (Baseline):** `bauen.py` und `pruefen.sh` laufen in `ziel/` nicht ohne Weiteres, weil `original/lib`, `original/schriften` und `werkzeuge/q01/` fehlen. A klärt in Etappe 1, ob die Baseline mit dem installierten Programm oder mit dem alten Ordner auf dem Mac des Nutzers erhoben wird.

## 1. Grundlagen

- **Kernablauf [Bericht]:** Plan Mode (nur lesen) → Prüfung mit Ja/Nein-Ergebnis → umsetzen → unabhängig mit `/code-review` prüfen → mit Git sichern.
- **Modelle für Claude-Subagenten [Doku]:** Das Feld `model` akzeptiert `sonnet`, `opus`, `haiku`, `fable` oder `inherit`.
- **Parallelität [Doku]:** Mindestens 20 Subagenten laufen gleichzeitig (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`).
- **Verschachtelung [Doku]:** Ein Subagent kann standardmässig selbst Subagenten starten, bis zu 3 Ebenen unter dem Hauptgespräch (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`). Review C ging von «nein» aus, das ist laut Doku falsch.
- **Befehle laufen auf Sitzungsebene [Annahme]:** `/code-review`, `/batch`, `/goal`, `/verify` ruft der Orchestrator oder eine frische `claude -p`-Sitzung auf, nicht ein Subagent. Ob Skill-Befehle in Subagenten laufen, ist nicht geprüft. Für den Reviewer #14 ist die frische Sitzung ohnehin die bessere Wahl [Bericht].
- **Modus-Vererbung [Doku]:** Ohne eigene Angabe erbt ein Subagent den Modus des Hauptgesprächs. Ist das Hauptgespräch im Plan Mode, bleibt der Subagent im Plan Mode, egal was `permissionMode` sagt. Review C hatte damit bei W3 recht.
- **Haiku [Annahme]:** Nur für einfaches Auflisten, jedes Ergebnis wird gegengeprüft.
- **Lücken [Bericht]:** Kein Befehl für Performance- oder Architektur-Audits, keine Roadmap-Funktion.

### Werkzeuge pro Orchestrator

| Orchestrator | Modell | Mittel |
|---|---|---|
| A | **Fable 5.2** (Leitung) | Claude Code: Subagenten (`haiku`, `sonnet`, `opus`), Plan Mode, Hooks, Worktrees, `/code-review`, `/security-review`. A leitet alle Subagenten und wählt für jeden das Modell nach der Modellregel (Abschnitt 1a) |
| B | Gemini (Antigravity) | **Gemini-eigene Mittel**: lesende Research-Subagenten mit festen Prompts, strukturierter Bug-Review-Prompt statt `/code-review`, Spezifikation per PR statt `Ctrl+G`. Keine Claude-Modelle und keine Claude-Befehle [Annahme] |
| C | Opus | Claude Code wie A |

Alle Modellangaben `Sonnet`/`Opus`/`Haiku` in den Tabellen unten gelten nur für A und C (bei A als Obergrenze, siehe Abschnitt 1a). Für B steht dort «Gemini», und die Rolle bleibt gleich. Dass B als andere Modellfamilie prüft, ist ein gewollter Vorteil (weniger gemeinsame blinde Flecken).

### 1a. Modellregel für Orchestrator A (Fable 5.2)

Fable 5.2 leitet und führt die Subagenten. Es setzt für jede Aufgabe das **günstigste Modell ein, das sie sicher schafft**. Kein Modell wird eingesetzt, nur weil es das stärkste ist.

| Modell | Wofür | Beispiele aus dem Plan |
|---|---|---|
| **Haiku** | Auflisten, Abschreiben, einfache Befehle ausführen. Jedes Ergebnis wird gegengeprüft | #3 (Build-/Testbefehle, Abhängigkeitsliste) |
| **Sonnet** | Standard für Kartieren, Prüfen, Code lesen und schreiben, Tests | #1, #2, #4, #5, #16, in Etappe 4 auch #12, #13 und #14 |
| **Opus** | Nur, wenn Sonnet nicht reicht: Gegenprüfung von Funden mit Schwere «hoch» oder «kritisch», schwierige Architekturentscheide, ein Ergebnis, das Sonnet bei der Gegenprüfung nicht bestanden hat | Einzelfälle, nicht als Standard |
| **Fable 5.2** | Nur A selbst: leiten, Aufträge schneiden, einsammeln, abgleichen, Tore halten. **Nie** für Subagenten-Arbeit | Orchestrator |

**Regeln:**
1. **Von unten nach oben:** Erst Haiku, wenn die Aufgabe reines Auflisten ist. Sonst Sonnet. Aufstufen auf Opus nur mit Beleg (Sonnet-Ergebnis fiel bei der Gegenprüfung durch, oder die Aufgabe ist ein Entscheid mit grossem Schaden bei Fehler).
2. **Begründung festhalten:** Für jeden Subagenten schreibt A eine Zeile in `docs/modellwahl-a.md`: Aufgabe, gewähltes Modell, warum dieses und kein günstigeres. So kann der Nutzer die Wahl prüfen.
3. **Modell immer festlegen:** Jede Agenten-Datei unter `.claude/agents/` hat ein festes `model:` (`haiku` oder `sonnet`). Nie `inherit`, sonst läuft der Subagent auf dem Modell des Orchestrators.
4. **Eingebaute Agenten meiden [Doku]:** Läuft das Hauptgespräch auf Fable, startet der eingebaute Explore-Agent auf Opus oder bleibt auf Fable. Deshalb nutzt der Plan eigene Agenten-Dateien mit festem Modell.
5. **Nicht teurer als nötig prüfen:** Gegenprüfer sind eine frische Sitzung (andere Instanz), nicht automatisch ein stärkeres Modell.
6. **Kosten melden:** A meldet nach jeder Etappe, welche Modelle wie oft eingesetzt wurden.

## 2. Aufgaben des Orchestrators (gelten für alle drei)

Setup, Zusammenführung und Pull Requests übernimmt der Orchestrator selbst. Code-Analyse und Code-Änderungen laufen über Subagenten.

| Aufgabe | Inhalt |
|---|---|
| Auftrag schneiden | Jedem Subagenten ein enges Thema und einen klaren Prüfumfang geben (z. B. «kein Stil») |
| Starten | Unabhängige Subagenten gleichzeitig, abhängige nacheinander |
| Rechte setzen | Analyse-Subagenten nur mit `Read, Grep, Glob`. Eigene Agenten-Dateien unter `.claude/agents/`, nicht der eingebaute Explore-Agent (hat laut Bericht Bash). Schreibende Subagenten nur mit `isolation: worktree` |
| Einsammeln | Nur Zusammenfassungen zurückholen |
| Abgleichen | Widersprüche kennzeichnen. Befunde nur im gemeinsamen Format (Abschnitt 5) |
| Gegenprüfer neutral briefen | Gegenprüfer bekommen nur Ort und Behauptung des Fundes, nicht die Bewertung oder Begründung des Erstprüfers. Sie reproduzieren selbst (gegen Gefälligkeit) |
| Tore halten | Vor Etappe 4 wartet der Plan auf die Freigabe des Nutzers |
| Absichern | Vor jedem Umbau Git-Commit. Fehlerhafte Änderungen auf `main` per Revert-PR zurücknehmen, nicht nachbessern |
| Übergeben | Pro Übergabe ein GitHub-Issue als Signal (Abschnitt 6) |
| Kosten begrenzen | Pro Etappe eine Obergrenze festlegen, bei headless-Läufen `--max-turns` setzen |
| Nur eigene Dateien | Jeder Orchestrator schreibt nur Dateien mit eigenem Präfix und eigenen Branches |
| Modell wählen (A) | A wählt pro Subagent das günstigste ausreichende Modell nach Abschnitt 1a und hält die Begründung fest |

## 3. Die Etappen

### Etappe 0: Absichern und Vorbereiten (A)
- **Voraussetzung:** Abschnitt 0 ausgefüllt.
- **Ziele:** Ausgangsstand sichern, Secrets-Check, erste `CLAUDE.md`.
- **Subagenten:** 0. A macht es selbst:
  - Git-Commit oder Branch im Ziel-Repo.
  - **Secrets- und Datenschutz-Check [Review B]:** keine `.env`, API-Schlüssel, Tokens oder personenbezogenen Daten im Repo und in den Befunden.
  - `/init`, `/context`.
  - **Plan Mode nur lokal:** `permissions.defaultMode: "plan"` in `.claude/settings.local.json`, nicht in `settings.json`. Es wird nicht committet. C stellt den Modus bei Ü5 bewusst um [Doku: Subagenten erben den Plan Mode].
  - Klären, ob `CLAUDE.md` im Ziel-Repo committet werden darf.
- **Ergebnis:** Gesicherter Stand, `CLAUDE.md` (Entwurf, unter 200 Zeilen).

### Etappe 1: Durchleuchten (A)
- **Ziele:** Aufbau, Datenmodell, Abläufe, Build- und Testbefehle kartieren. **Baseline erheben.**
- **Subagenten: 3**

| # | Modell | Rolle | Einsatzzeitpunkt | Ergebnis |
|---|---|---|---|---|
| 1 | Sonnet (eigene Agenten-Datei) | Struktur und Architektur | Sofort, parallel | Architekturkarte |
| 2 | Sonnet (eigene Agenten-Datei) | Datenmodell und Abläufe | Sofort, parallel | Ablaufbeschreibung, Glossar |
| 3 | Haiku | Build-/Testbefehle, Abhängigkeiten, bekannte Schwachstellen in Bibliotheken (z. B. `npm audit`, `pip-audit`) | Sofort, parallel | Befehlsliste, Liste der Abhängigkeits-Funde |

- **A selbst, nach #1 bis #3 (Baseline) [Review B und C]:**
  - Build und Tests tatsächlich einmal ausführen. Ergebnis in `docs/etappe-1-baseline.md`: Ausgabe, Anzahl Tests, rot/grün, Abdeckung, Laufzeit.
  - Mess-Lauf für Performance: Startzeit, Antwortzeit der Hauptabläufe, Grösse des ausgelieferten Pakets o. Ä.
  - Kurze Startanleitung (Run-Book) in `CLAUDE.md`. Den Start einmal ausprobieren. Geht das nicht, jetzt eine Ersatzprüfung für `/verify` festlegen (Integrationstests oder Screenshots).
  - Grössen-Check: Dateianzahl, Zeilen, Stack. Bei sehr kleinem Projekt (unter ca. 1 500 Zeilen) können Prüfer gebündelt werden.
- **Ergebnis:** `CLAUDE.md`, `docs/etappe-1-karte.md`, `docs/etappe-1-baseline.md`.
- **Tor 1 (Nutzer):** Der Nutzer bestätigt Karte und Ziele, bevor die Prüfer in Etappe 2 starten. Das ist kurz und verhindert Prüfung am Ziel vorbei.

### Etappe 2: Analysieren (A und B parallel, dann Gegenprüfung)
- **Ziele:** Bugs, Sicherheit, Architektur, Testlücken, Performance finden. Funde gegenprüfen.
- **Subagenten: 7**, alle nur lesend, in zwei Wellen.

| # | Von | Modell | Rolle | Einsatzzeitpunkt | Ergebnis |
|---|---|---|---|---|---|
| 4 | A | Sonnet (Effort `max`) | Sicherheit mit fester Checkliste: Eingabeprüfung, Anmeldung/Sitzung, Datenabfluss, Abhängigkeiten, XSS/Injection. Pfadgezielt, weil `/security-review` nur den Branch-Diff prüft | Welle 1, nach Ü1a | `docs/etappe-2-funde-a.md` |
| 5 | A | Sonnet | Testlücken | Welle 1, nach Ü1a | `docs/etappe-2-funde-a.md` |
| 16 | A | Sonnet | Performance (lesend, gegen die Messwerte der Baseline) | Welle 1, nach Ü1a | `docs/etappe-2-funde-a.md` |
| 6 | B | Gemini | Bug-Prüfer: strukturierter Review-Prompt auf die Module der Karte (kein `/code-review`) | Welle 1, nach Ü1a, parallel zu A | `docs/etappe-2-funde-b.md` |
| 7 | B | Gemini | Architektur und Wartbarkeit (nur Prompt, ändert nichts) | Welle 1, parallel | `docs/etappe-2-funde-b.md` |
| 8 | B | Gemini | Frischer Gegenprüfer für Funde von A (#4, #5, #16) | Welle 2, nach Ü1b | `docs/etappe-2-gegenpruefung-a.md` |
| 9 | C | Opus | Frischer Gegenprüfer für Funde von B (#6, #7) | Welle 2, nach Ü3a | `docs/etappe-2-gegenpruefung-b.md` |

- **Ü2 ist kein Übergabepunkt**, sondern ein Startsignal für #8 (Review C, W6).
- **Fehlalarme begrenzen [Bericht]:** Jeder Prüfer bekommt einen eingegrenzten Prüfumfang, z. B. «kein Stil».
- **Orchestrator danach:** Bestätigte Funde zusammenführen. Funde mit «unklar» siehe Abschnitt 5.

### Etappe 3: Verbesserungsvorschläge definieren (B)
- **Ziele:** Funde priorisieren, Spezifikation (`SPEC.md`), Prüfkriterien, Messwert für Performance, fachliche Ziele klären.
- **Voraussetzung:** Ü2 **und Ü3b** liegen vor (Review B, Blocker 1.1). B priorisiert nur geprüfte Funde.
- **Subagenten: 2**

| # | Modell | Rolle | Einsatzzeitpunkt | Ergebnis |
|---|---|---|---|---|
| 10 | Gemini | Priorisierer: Funde nach Schwere und Aufwand ordnen | Nach Ü2 und Ü3b | `docs/etappe-3-priorisierung.md` |
| 11 | Gemini | Spec-Schreiber. **Ablauf:** #11 erzeugt eine Fragenliste, B stellt sie dem Nutzer, die Antworten fliessen in `SPEC.md`. Ein Subagent chattet nicht selbst mit dem Nutzer | Nach 10 | `docs/SPEC.md` |

- **Fragen an den Nutzer (Interview):** Zielgruppe, wichtigste Schmerzpunkte, Tabuzonen (was nicht geändert werden darf), fachliche Richtigkeit der Lerninhalte, Bedienbarkeit und Barrierefreiheit [Review C, V6; Review B, Punkt 3.7].
- **`SPEC.md` enthält:** je Arbeitspaket Ziel, Ja/Nein-Prüfung, **betroffene Dateien und Abhängigkeiten** (Konflikt-Matrix), Messwert bei Performance, Funde mit «unklar» als offene Rückfrage.
- **Tor 2:** B legt `SPEC.md` per PR zur Prüfung und Anpassung durch den Nutzer vor (ersetzt `Ctrl+G`).

### Etappe 4: Optimieren (C, mit Prüfung durch A und B)
- **Ziele:** Freigegebene Arbeitspakete umsetzen, absichern, unabhängig prüfen.
- **Pro Arbeitspaket (Reihenfolge, Review B und C):**
  1. Nutzer-Freigabe Ü5 liegt vor. C stellt den Plan Mode um.
  2. #13 schreibt **Charakterisierungstests** (vor der Änderung) und committet sie.
  3. #12 setzt auf **demselben Branch** um.
  4. #13 ergänzt Tests für das neue Verhalten.
  5. C ruft in einer frischen Sitzung `/goal` («nicht schlechter als Baseline, alle neuen Tests grün») auf.
  6. #14 (A) prüft unabhängig, danach `/security-review` auf dem Branch (neu eingeführte Lücken).
  7. #15 (B) verifiziert, dass die Änderung wirkt.
  8. Bei negativem Befund: **Korrekturschleife**, höchstens 2 Runden zurück an #12, danach Eskalation an den Nutzer.
- **Parallel laufen nur Arbeitspakete**, die laut `SPEC.md` keine gemeinsamen Dateien haben. Berührt ein Paket dieselben Dateien, läuft es danach.
- **Nach jedem Merge:** Übrige Branches rebasen und neu testen.
- **Am Ende:** Schlusstest auf `main` (Integration) und Vergleich mit der Baseline.
- **Subagenten (je Arbeitspaket)**

| # | Von | Modell | Rolle | Ergebnis |
|---|---|---|---|---|
| 12 | C | Sonnet, `isolation: worktree` | Umsetzer. Mechanische Grossumbauten optional per `/batch`, vom Orchestrator aufgerufen | Änderung auf eigenem Branch |
| 13 | C | Sonnet | Tester (Reihenfolge oben) | Testergebnis mit Ausgabe als Beleg |
| 14 | A | Sonnet, frische Sitzung (Opus nur bei Funden «hoch» oder «kritisch», siehe 1a) | Reviewer: `/code-review`, dann `/security-review`. A prüft Cs Pakete, das ist die Prüfung über Kreuz | Reviewbericht je Paket |
| 15 | B | Gemini | Verifizierer: App nach Run-Book starten und beobachten (kein `/verify`), oder die Ersatzprüfung aus Etappe 1 | Bestätigung je Paket |

- **Absicherung:** `Stop`-Hook als Qualitätstor. Nach 8 Blockaden in Folge endet der Zug trotzdem [Bericht].
- **Ergebnis:** PRs je Arbeitspaket, `docs/etappe-4-abschluss.md`.

## 4. Aufteilung auf drei Orchestratoren

**Grundlast pro Rolle (je ein Einsatz):** A 7 (#1 bis #5, #16, #14), B 6 (#6, #7, #8, #10, #11, #15), C 3 (#9, #12, #13). #12 bis #15 laufen in Etappe 4 **pro Arbeitspaket**: C setzt um (#12, #13), A prüft (#14), B verifiziert (#15). Mit n Arbeitspaketen kommen 2n Einsätze bei C, n bei A und n bei B zu den Grundeinsätzen dazu. Bei etwa 3 oder mehr Paketen gleicht sich die Last an. Genauer lässt sie sich erst nach Etappe 1 festlegen (Grössen-Check).

| Orchestrator | Modell | Anteil |
|---|---|---|
| **A** | Fable 5.2 (Leitung) | Etappe 0 und 1. Etappe 2: Sicherheit, Testlücken, Performance. Etappe 4: Review der Pakete von C |
| **B** | Gemini | Etappe 2: Bugs, Architektur, Gegenprüfung von A. Etappe 3 komplett. Etappe 4: Verifizieren |
| **C** | Opus | Etappe 2: Gegenprüfung von B. Etappe 4: Umsetzen und Testen |

**Gegenprüfung über Kreuz:** Funde von A prüft B (andere Modellfamilie), Funde von B prüft C, Pakete von C prüft A.

**Auf GitHub [Annahme]:** Ein Branch pro Orchestrator und Teilaufgabe, z. B. `opus-a/etappe-1-karte`, `gemini/etappe-2-bugs-arch`, `opus-c/etappe-2-review-b`. Zusammenführung nur per Pull Request auf `main`, durch den Nutzer. Bis zum Merge liest der Empfänger direkt vom Branch des Absenders (`git fetch origin <branch>`). Jeder Orchestrator schreibt nur in eigene Dateien.

## 5. Gemeinsames Befundformat

Alle Prüfer und Gegenprüfer schreiben ein Fund-Eintrag so:

| Feld | Inhalt |
|---|---|
| ID | Präfix je Kategorie: `SEC-01`, `BUG-01`, `ARCH-01`, `TEST-01`, `PERF-01` |
| Ort | `Datei:Zeile` |
| Schwere | `kritisch`, `hoch`, `mittel`, `niedrig` |
| Symptom und Beleg | Code-Stelle oder Schritte zum Nachstellen |
| Vorschlag | Vorgeschlagene Änderung und Prüfung |
| Gegenprüfung | `bestätigt`, `verworfen` oder `unklar`, jeweils mit kurzer Begründung und Prüfer |

**Regel für «unklar»:** Nicht stillschweigend verwerfen und nicht umsetzen. B nimmt den Fund als offene Rückfrage in `SPEC.md` auf, der Nutzer entscheidet.

## 6. Übergabepunkte (mit Signal)

Jede Übergabe wird als **GitHub-Issue** angelegt («Ü3a: Funde Bugs/Architektur bereit», mit Link zur Datei). Der Empfänger schliesst es. Die Freigabe Ü5 gibt der Nutzer als Kommentar im Issue.

| Nr. | Von → An | Datei / Inhalt | Bedingung |
|---|---|---|---|
| Ü1a | A → B | `CLAUDE.md`, `docs/etappe-1-karte.md`, `docs/etappe-1-baseline.md` | Etappen 0 und 1 fertig, Tor 1 bestanden |
| Ü1b | A → B | `docs/etappe-2-funde-a.md` (#4, #5, #16) | A Welle 1 fertig, parallel zu B #6/#7 |
| Ü2 | B startet #8 | `docs/etappe-2-gegenpruefung-a.md` | Ü1b vorhanden (Startsignal, keine Übergabe) |
| Ü3a | B → C | `docs/etappe-2-funde-b.md` (#6, #7). **C startet #9 hier**, noch vor Ü5 | B Welle 1 fertig |
| **Ü3b** | **C → B (neu)** | `docs/etappe-2-gegenpruefung-b.md` (#9) | Ü3a vorhanden |
| Ü4 | B → Nutzer | `docs/etappe-3-priorisierung.md`, `docs/SPEC.md` | Ü2 und Ü3b vorhanden, Interview abgeschlossen |
| Ü5 | Nutzer → C | Freigabe von `SPEC.md` als Kommentar im Issue | Harte Schranke vor Etappe 4 |
| Ü6 | C → Nutzer | PRs je Arbeitspaket, `docs/etappe-4-abschluss.md` | Tests, Review (A) und Verifikation (B) bestanden, Schlusstest auf `main` |

## 7. Was in dieser Version geändert wurde

| Punkt | Quelle | Status |
|---|---|---|
| Zielprogramm fehlt (Abschnitt 0) | C: B1 | Als offene Tabelle aufgenommen, Angaben fehlen noch |
| Gemini kann Claude-Werkzeuge nicht nutzen | B: 1.2, C: B2 | **B bleibt bei seinen Aufgaben mit Gemini-eigenen Mitteln.** Entscheidung des Nutzers. Cs Vorschlag (#6 und #11 an A) wurde nicht übernommen, weil die Last sonst ungleich wird |
| Befunde im öffentlichen Repo | C: B3 | **Nicht übernommen.** Entscheidung des Nutzers: bleiben hier. Hinweis in Abschnitt 0 |
| Subagenten in Subagenten | C: W1 | Laut Doku erlaubt (3 Ebenen). Befehle laufen trotzdem auf Sitzungsebene |
| Plan Mode blockiert Etappe 4 | C: W3 | Bestätigt. `settings.local.json`, Umstellung bei Ü5 |
| «Nur lesend» vs. Befehle, Explore-Agent | C: W2, B: 2.2 | Eigene Agenten-Dateien mit `Read, Grep, Glob` |
| Baseline, Run-Book, Performance-Messung | C: W4, W5, W12, B: 3.1 | In Etappe 1 aufgenommen, neuer Prüfer #16 |
| Rückgabe Ü3b, Ü1a/Ü1b, Ü2 als Startsignal | C: W6, B: 1.1, 2.1 | Übernommen |
| Issues als Signal | C: W7 | Übernommen |
| Branches, Dateipräfixe, Merge durch Nutzer | C: W8, B: 2.3 | Übernommen |
| Befundformat, Regel für «unklar» | C: W9, B: 3.2, 3.3 | Abschnitt 5 |
| Tester vor Umsetzer, Korrekturschleife | C: W10, B: 2.4 | Etappe 4 |
| Abhängigkeiten, Rebase, Schlusstest | C: W11, B: 3.5 | Etappe 3 und 4 |
| `/security-review` in Etappe 4 | C: V1 | Bei #14 |
| Abhängigkeiten prüfen | C: V2 | Bei #3 |
| Gegenprüfer neutral briefen | C: V3 | Abschnitt 2 |
| Last nicht gleichmässig, A prüft Cs Pakete | C: V4 | Abschnitt 4 |
| Tor nach Etappe 1 | C: V5 | Tor 1 |
| Fachliche Ziele, Bedienung | C: V6, B: 3.7 | Interview in Etappe 3 |
| Kostenrahmen | C: V7 | Abschnitt 2 |
| Revert statt Nachbessern | C: V8 | Abschnitt 2 |
| `CLAUDE.md` im Ziel-Repo | C: V9 | Etappe 0, Frage an den Nutzer |
| Feste Dateinamen | B: 3.4 | Etappen und Übergabetabelle |
| Orchestrator A läuft auf Fable 5.2 und wählt die Modelle der Subagenten nach Einsatzzweck | Nutzer, 9.12.2026 | Abschnitt 1a (Modellregel), Abschnitt 1, 2, 3 und 4. Gilt nur für A. C und B bleiben wie im Plan |
| Secrets-Check | B: 3.6 | Etappe 0 |
| Grössen-Check | B: 4 | Etappe 1 |
| Interview-Ablauf mit Fragenliste | B: 4 | Etappe 3 |
| Sicherheits-Checkliste für #4 | B: 4 | Etappe 2 |
| Widerspruch «analysiert und baut nicht selbst» | B: 2.5 | Abschnitt 2 präzisiert |

## 8. Noch offen

- **Abschnitt 0:** ausgefüllt. Offen bleibt nur, wie die Baseline erhoben wird (Etappe 1).
- **Skill-Befehle in Subagenten:** Ob `/code-review` o. Ä. in einem Subagenten läuft, ist nicht geprüft. Der Plan umgeht die Frage, indem der Orchestrator die Befehle aufruft.
- **Gemini-Mittel:** Was Antigravity genau an lesenden Subagenten und Rechten bietet, hat B selbst anzugeben und im PR zu bestätigen.
- **Produktivbetrieb:** Läuft das Lernwerkzeug produktiv, ist die Entscheidung zu den öffentlichen Befunden neu zu treffen.
