# Modellwahl von Orchestrator A

Nach Abschnitt 1a des Vorgehensplans: Für jeden Subagenten eine Zeile mit Aufgabe, Modell und Begründung. A selbst läuft als Leitung und macht keine Subagenten-Arbeit.

## Etappe 1

| # | Aufgabe | Modell | Warum dieses und kein günstigeres | Agenten-Datei |
|---|---|---|---|---|
| 1 | Struktur und Architektur kartieren (153 JS-Dateien gruppieren, Kernmechanismen, Abhängigkeiten) | Sonnet | Verlangt Code lesen und Zusammenhänge erkennen. Für Haiku zu viel Deutung. Opus nicht nötig: Es ist eine Karte, kein Entscheid, und A prüft Stichproben nach | `.claude/agents/a-karte-struktur.md` |
| 2 | Datenmodell, Abläufe, Glossar | Sonnet | Wie #1: Abläufe über mehrere Dateien verfolgen. Kein Entscheid mit grossem Schaden bei Fehler | `.claude/agents/a-karte-ablaeufe.md` |
| 3 | Befehle, Abhängigkeiten, Versionen auflisten | Haiku | Reines Auflisten und Abschreiben mit Fundstelle. A prüft jedes Ergebnis gegen | `.claude/agents/a-liste-befehle.md` |

## Kosten und Kontrolle Etappe 1

| # | Modell | Einsätze | Tokens des Subagenten | Werkzeugaufrufe | Dauer | Benutzte Werkzeuge laut Protokoll |
|---|---|---|---|---|---|---|
| 1 | Sonnet | 1 | 386 345 | 109 | 7 min 0 s | Read 46, Grep 61, Glob 2 |
| 2 | Sonnet | 1 | 381 515 | 97 | 5 min 34 s | Read 63, Grep 32, Glob 1, **Bash 1** |
| 3 | Haiku | 1 | 157 103 | 34 | 1 min 55 s | Read 18, Grep 9, Glob 7 |

Summe: Sonnet 2 Einsätze (767 860 Tokens), Haiku 1 Einsatz (157 103 Tokens), Opus 0. Aufstufungen: keine. Die Tokenzahlen meldet die Laufumgebung je Subagent. Den Verbrauch der Leitung (A) selbst kann ich nicht ablesen.

**Nachprüfung durch A:** 21 Aussagen der drei Berichte geprüft, 19 stimmen, 2 weichen ab (beide bei #1: eine unvollständige Liste, eine Zählung). Tabelle in `docs/etappe-1-karte.md`, Abschnitt 9. Kein Bericht fiel durch, deshalb keine Aufstufung auf Opus.

**Zum Bash-Aufruf von #2:** Der Subagent meldet selbst einen einzelnen Aufruf `true`, der abgelehnt worden sei. Im Protokoll steht ein Bash-Aufruf (gemessen). Ob er ausgeführt oder abgelehnt wurde, habe ich nicht aus dem Protokoll gelesen. `git status` zeigte nach dem Lauf keine fremde Änderung (gemessen). Das zeigt: Die Beschränkung auf Lesen war eine Anweisung und keine technische Sperre (siehe `docs/etappe-1-baseline.md`, Abschnitt 11).

## Was A selbst gemacht hat (kein Subagent)

Secrets-Check, Bau, `pruefen.sh`, Browser-Rauchtest, Performance-Messung, globale Symbole, `npm audit`, Nachprüfung der Subagenten-Berichte, Schreiben von Karte und Baseline.

## Etappe 2, Welle 1

| # | Aufgabe | Modell | Warum dieses und kein günstigeres | Agenten-Datei |
|---|---|---|---|---|
| 4 | Sicherheit mit fester Checkliste über den ganzen Code | Sonnet, Effort `max` | Vom Plan so festgelegt. Fehlersuche im Code, für Haiku zu viel Deutung. Opus laut Regel 1a erst bei Funden «hoch» oder «kritisch», die es nicht gab | keine, `general-purpose` mit Leseverbot im Auftrag |
| 5 | Testlücken | Sonnet | Code lesen und Risiken einordnen. Kein Entscheid mit grossem Schaden bei Fehler | keine, wie #4 |
| 16 | Performance, lesend gegen die Baseline | Sonnet | Wie #5. Die teuren Aussagen misst A selbst nach | keine, wie #4 |

## Kosten und Kontrolle Etappe 2, Welle 1

| # | Modell | Einsätze | Tokens des Subagenten | Werkzeugaufrufe | Dauer |
|---|---|---|---|---|---|
| 4 | Sonnet (`max`) | 1 | 860 652 | 226 | 24 min 46 s |
| 5 | Sonnet | 1 | 399 150 | 99 | 8 min 51 s |
| 16 | Sonnet | 1 | 493 331 | 125 | 10 min 29 s |

Summe Welle 1: Sonnet 3 Einsätze (1 753 133 Tokens), Haiku 0, Opus 0. Aufstufungen: keine. Summe A bisher (Etappe 1 und 2): Sonnet 5 Einsätze (2 520 993 Tokens), Haiku 1 (157 103), Opus 0. Den Verbrauch der Leitung selbst kann ich nicht ablesen.

**Nachprüfung durch A:** 22 der 58 Funde an mindestens einer Stelle nachgeprüft. Kein Code-Zitat war falsch. Bei PERF-08 stimmt die geschätzte Schwere nicht (gemessen 72 bis 116 ms statt 0,3 bis 2 s). Tabelle in `docs/etappe-2-funde-a.md`, Abschnitt 4.

**Leserechte:** Wieder nicht technisch erzwungen. Die Agenten-Dateien aus Etappe 1 waren in dieser Sitzung geladen, passen aber nur zu den Kartenaufträgen. `git status` zeigte nach jedem Lauf keine fremde Änderung (gemessen). #4 hat entgegen dem Auftrag ein Gedächtnis-Werkzeug lesend aufgerufen. #4 und #5 hängten einen Abschnitt «zum Speichern in die Notizen» an, A hat nichts davon gespeichert.

**Was A selbst gemacht hat:** Nachmessung Ruhemodus gegen volle Bewegung, A/B-Messung zu PERF-01 und PERF-02, Rechtschreib-Ladezeit, Tippen mit 200 ms Abstand, Lesen und Ausführen der Tests im privaten Repo, Nachprüfung der Funde, Schreiben der Fundedatei.

## Kosten und Kontrolle Etappe 2, zweiter Sicherheitsdurchgang (#4b)

| Paket | Modell | Tokens des Subagenten | Werkzeugaufrufe | Dauer |
|---|---|---|---|---|
| 1 | Sonnet (`max`) | 720 406 | 107 | 21 min 2 s |
| 2 | Sonnet (`max`) | 696 739 | 107 | 21 min 22 s |
| 3 | Sonnet (`max`) | 786 228 | 149 | nicht sauber ablesbar (Neustart des Containers, Lauf fortgesetzt) |
| 4 | Sonnet (`max`) | 610 517 | 113 | 19 min 15 s |

Summe: Sonnet 4 Einsätze (2 813 890 Tokens), Haiku 0, Opus 0. Aufstufungen: keine, weil kein Fund «hoch» oder «kritisch» ist. Summe A bisher: Sonnet 9 Einsätze (5 334 883 Tokens), Haiku 1 (157 103), Opus 0.

**Nachprüfung durch A:** bei 15 der 34 Funde mindestens ein Code-Zitat gelesen, alle stimmten. Keine Wirkung wurde ausgeführt. Tabelle in `docs/etappe-2-funde-a.md`, Abschnitt 4a.

**Leserechte:** nur im Auftrag verlangt, nicht technisch erzwungen. `git status` zeigte nach Paket 3 keine fremde Änderung (gemessen).

## Kosten und Kontrolle Etappe 4, Abnahme-Skripte für Welle 1 (Vorbereitung Review #14)

| Paket | Modell | Tokens des Subagenten | Werkzeugaufrufe | Dauer |
|---|---|---|---|---|
| U1a | Sonnet | 160 055 | 23 | 4 min 30 s |
| K2 | Sonnet | 205 941 | 26 | 6 min 42 s |
| K1 | Sonnet | 228 540 | 38 | 8 min 7 s |

Summe: Sonnet 3 Einsätze (594 536 Tokens), Haiku 0, Opus 0. Summe A bisher: Sonnet 12 Einsätze (5 929 419 Tokens), Haiku 1 (157 103), Opus 0.

**Nachprüfung durch A:** alle drei Skripte selbst gegen `main` laufen lassen (K1 fünf von fünf rot, K2 drei von drei rot, U1a drei von vier rot, wie erwartet). `pruef-u1a.js` zusätzlich gegen den Stand von PR #22: vier von vier grün. Die Skripte hat A nicht Zeile für Zeile gelesen. Die Kontrolle des K1-Agenten gegen eine «reparierte» Kopie hat A nicht wiederholt.

**Schreibrechte:** nur im Auftrag begrenzt, nicht technisch erzwungen. `git status` zeigte nach jedem Lauf nur die drei beauftragten Dateien (gemessen).

## Kosten und Kontrolle Etappe 4, Abnahme-Skripte F1 bis S1, Entwurf Runde 2, Ersatz-Verifikation K1

| Auftrag | Modell | Tokens des Subagenten | Werkzeugaufrufe | Dauer |
|---|---|---|---|---|
| Abnahme-Skript F1 | Sonnet | 217 822 | 47 | 18 min 3 s |
| Abnahme-Skript F2 | Sonnet | 224 396 | 27 | 7 min 30 s |
| Abnahme-Skript F3 | Sonnet | 287 182 | 56 | 11 min 53 s |
| Abnahme-Skript S1 | Sonnet | 232 022 | 42 | 9 min 27 s |
| Entwurf `SPEC-runde-2-entwurf.md` | Sonnet | 442 941 | 80 | 15 min 17 s |
| Ersatz-Verifikation K1 (PR #23) | Opus | 198 227 | 51 | 7 min 35 s |

Summe: Sonnet 5 Einsätze (1 404 363 Tokens), Opus 1 (198 227). Summe A bisher: Sonnet 17 Einsätze (7 333 782 Tokens), Haiku 1 (157 103), Opus 1 (198 227).

**Begründung Opus:** K1 ist das Paket mit den kritischen Funden (Absturz, Datenverlust), und die Verifikation ersetzte Orchestrator B.

**Nachprüfung durch A:** alle vier Skripte selbst gegen `main` laufen lassen (gemessen): F1 zwei von drei Punkten rot, F2 sieben von sieben rot, F3 elf von elf rot, S1 sechs von sieben rot. Die grünen Punkte (F1 Punkt 3, S1-1a) sind laut Agenten heute schon erfüllt, das hat A nicht nachgeprüft. Die Skripte hat A nicht Zeile für Zeile gelesen. F3-2d kann erst grün werden, wenn der Handzettel ohne Schriften-Ordner läuft (F2, BUG-16). Den Entwurf für Runde 2 hat A erst im Fragenteil gelesen.

**Korrekturen an eigenen Skripten nach Einsatz:** `pruef-k1.js` K1-2 bekam eine Gegenprobe (Lösung muss in «lehr» stehen, Kastenart mit Lösungsfeld). `pruef-k2.js` K2-3 erkennt jetzt eine Rückfrage als Dialog.
