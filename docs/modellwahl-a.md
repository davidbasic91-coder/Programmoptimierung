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
