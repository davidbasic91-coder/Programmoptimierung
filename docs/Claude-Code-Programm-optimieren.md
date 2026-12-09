# Programm oder App mit Claude Code durchleuchten, analysieren, verbessern, optimieren

Stand: 9. Dezember 2026. Neueste Version laut Agenten: v2.1.340 (8. Dez. 2026).
Grundlage: 4 Subagenten (je 2 × Sonnet, 2 × Haiku), die sich pro Phasenpaar gegenseitig prüfen. Ich habe die strittigen Befehle zusätzlich selbst auf der offiziellen Befehlsseite nachgeprüft.

## Das Wichtigste vorab

- **Kernablauf laut offizieller Doku:** Plan Mode (nur lesen, nichts ändern) → eine Prüfung mit Ja/Nein-Ergebnis festlegen (Tests, Linter, Build) → umsetzen → unabhängig mit `/code-review` prüfen → mit Git sichern.
- **Es gibt keinen eigenen Befehl** für Performance- oder Architektur-Audits und keine eigene Roadmap-Funktion. Das läuft über Anweisungen (Prompts), Subagenten und Plan Mode.
- **Die offiziellen Docs-Seiten tragen kein Datum.** Aktualität lässt sich nur über Versionsangaben im Text ablesen. Prüfe deshalb bei dir mit `claude --version` und im Changelog.
- Quellenlage: Fast alles stammt aus der offiziellen Doku (code.claude.com/docs). Community-Quellen wurden bewusst kaum verwendet.

Kürzel für Quellen: **Docs** = https://code.claude.com/docs/en/ + Seitenname.

---

## Phase 1: Durchleuchten (verstehen und kartieren)

| Name | Was es ist | Nutzen | Quelle |
|---|---|---|---|
| Fragen im Gespräch | Einfache Anweisungen wie «give me an overview of this codebase», «trace the login process from front-end to database». Erst breit fragen, dann eingrenzen. | Überblick über Aufbau, Datenmodelle, Abläufe | Docs `common-workflows` |
| Explore-Subagent (eingebaut) | Spezialist für Suche, in eigenem Kontextfenster. Bekommt kein Edit/Write. Liefert nur eine Zusammenfassung zurück. | Grosse Codebase durchsuchen, ohne das Gespräch zu füllen | Docs `sub-agents` |
| Plan Mode | Claude liest und plant, ändert aber nichts. Start: `Shift+Tab`, `/plan` oder `claude --permission-mode plan`. | Gefahrlos erkunden | Docs `permission-modes`, `common-workflows` |
| `@datei`, `@ordner` | `@datei` lädt den Inhalt (Limit 25 000 Token). `@ordner` zeigt nur die Dateiliste. | Gezielt Module in den Fokus nehmen | Docs `common-workflows` |
| `/init` | Erzeugt eine erste `CLAUDE.md` aus dem Projekt. Danach Zeilen streichen, Ziel unter 200 Zeilen. | Kartierung dauerhaft festhalten (Aufbau, Build- und Testbefehle) | Docs `commands`, `best-practices` |
| `CLAUDE.md`, `/memory` | Projektregeln, die in jeder Sitzung geladen werden. | Wissen über die App bleibt erhalten | Docs `memory`, `commands` |
| `/context` | Zeigt, was den Kontext füllt. | Bei grossen Repos Platzverbrauch prüfen | Docs `commands` |
| `/add-dir` | Zusätzlichen Ordner einbinden. | Mehrteilige Systeme, mehrere Repos | Docs `commands` |
| Skills (`.claude/skills/<name>/SKILL.md`) | Wiederverwendbare Anleitungen, die nur bei Bedarf geladen werden. | Eigene Kartier-Checkliste | Docs `best-practices` |
| `claude --worktree <name>` | Eigene Arbeitskopie auf eigenem Branch. | Analyse neben laufender Arbeit, ohne Kollision | Docs `worktrees` |
| `--continue`, `--resume` | Frühere Sitzung fortsetzen. | Lange Analysen über mehrere Tage | Docs `common-workflows` |
| MCP-Server (`claude mcp add`) | Externe Quellen anbinden, z. B. Issue-Tracker. | Kontext aus Tickets oder Datenbanken | Docs `best-practices` |

---

## Phase 2: Analysieren (Fehler, Sicherheit, Qualität, Tests)

| Name | Was es ist | Nutzen | Quelle |
|---|---|---|---|
| `/code-review` (Alias `/review`) | Sucht Korrektheitsfehler in Branch, PR, Pfad oder Commit-Bereich. Stufen `low` bis `max`, Zusätze `--fix`, `--comment`, `--max-findings`. Mit Pfad auch ohne frischen Diff nutzbar, z. B. `/code-review src/auth`. | Bugs finden | Docs `code-review-local`, `commands` |
| `/code-review ultra` (Alias `/ultrareview`) | Tiefes Multi-Agenten-Review in der Cloud. Braucht claude.ai-Konto, kann Zusatzkosten auslösen. | Gründlichste Prüfung | Docs `code-review-local` |
| `/security-review` | Prüft den Diff des aktuellen Branches gegen den Standard-Branch von origin auf Sicherheitslücken (Injection, Auth, Datenabfluss). Braucht ein `origin`-Remote. | Sicherheit. **Achtung:** prüft nur Änderungen, nicht den ganzen Altbestand | Docs `commands` (selbst geprüft) |
| `/simplify` | Vier parallele Prüfer: Wiederverwendung, Vereinfachung, Effizienz, passende Abstraktion. Sucht **keine** Bugs und wendet Korrekturen an. | Wartbarkeit, Effizienz-Hinweise. Ändert Code, im reinen Analyse-Lauf vorsichtig einsetzen | Docs `commands` (selbst geprüft) |
| `/verify` | Baut und startet die App und beobachtet, ob eine Änderung wirklich wirkt. | Fängt, was Tests übersehen | Docs `commands` (selbst geprüft) |
| Eigener Prüf-Subagent | Markdown-Datei in `.claude/agents/` mit `tools: Read, Grep, Glob`. Kann dann nichts ändern. | Getrennte Prüfer für Sicherheit, Performance, Architektur, Tests | Docs `sub-agents` |
| Frische zweite Sitzung als Prüfer | Neue Sitzung prüft Code, den sie nicht selbst geschrieben hat. Prüfumfang eingrenzen («skip style»), sonst kommen immer Scheinfunde. | Weniger Fehlalarme | Docs `best-practices` |
| `/effort` und `ultrathink` | Denktiefe `low` bis `max`. Doku empfiehlt `high`/`xhigh` für fremden Code, `max` für Sicherheitssuche. `ultrathink` gilt nur für eine Nachricht. | Tiefe der Analyse steuern | Docs `best-practices`, `commands` |
| Headless `claude -p` | Läuft ohne Gespräch, auch mit Pipe: `git diff main \| claude -p "…"`. Mit `--output-format json`, `--json-schema`, `--allowedTools "Read,Grep"`. | Wiederholbare Audits und Berichte | Docs `headless` |
| Hooks | Skripte bei Ereignissen (z. B. `PreToolUse`, `Stop`). | Regeln erzwingen, z. B. Tests oder Linter | Docs `hooks`, `hooks-guide` |
| `/sandbox`, Worktrees, Deny-Regeln | Begrenzen Datei- und Netzzugriff. | Fremde oder unsichere Codebasen gefahrlos prüfen | Docs `best-practices` |
| Testlücken-Prompt | Z. B. «find functions in X that are not covered by tests». | Testabdeckung prüfen | Docs `common-workflows` |
| `/doctor` | Prüft das Claude-Code-Setup. Nur von einem Agenten gemeldet: `/doctor prompt-audit` prüft `CLAUDE.md` und Skills auf widersprüchliche Regeln. | Konfiguration sauber halten | Docs `slash-commands` (nicht von mir geprüft) |
| Claude Security Plugin (`/claude-security`) | Multi-Agent-Schwachstellensuche über das ganze Repo. Installation `/plugin install claude-security@claude-plugins-official`. | Sicherheit für den ganzen Bestand | Docs `whats-new/2026-w30` (nur ein Agent, **nicht bestätigt**) |

---

## Phase 3: Verbesserungsvorschläge definieren

| Name | Was es ist | Nutzen | Quelle |
|---|---|---|---|
| Plan Mode mit Freigabe | Claude erstellt einen Plan und ändert nichts, bis du freigibst. Optionen: automatisch, manuell, weiter planen. | Dein OK-Punkt vor dem Bauen | Docs `permission-modes` |
| `Ctrl+G` | Öffnet den Plan im Texteditor. | Plan selbst korrigieren | Docs `permission-modes` |
| `permissions.defaultMode: "plan"` | Plan Mode als Projektstandard in `.claude/settings.json`. | Verhindert versehentliches Bauen | Docs `permission-modes` |
| Interview-Muster | Anweisung wie «Interview me until you could write the spec, then write it to SPEC.md». | Rückfragen, Spezifikation, Aufgabenliste und Befunde in einer Datei | Docs `best-practices` |
| Präzise Befunde formulieren | Fundort, Symptom und gewünschtes Ergebnis nennen statt vager Wünsche. | Befunde sind priorisierbar und umsetzbar | Docs `best-practices` |
| Recherche-Subagenten | «use a subagent to investigate …». Analyse bleibt aus dem Hauptgespräch. | Sauberer Kontext beim Planen | Docs `sub-agents` |
| `CLAUDE.md` und `.claude/rules/` | Priorisierungsregeln, Testbefehl, Stolpersteine dauerhaft festhalten. | Pläne bleiben konsistent | Docs `best-practices` |
| `/resume`, `/branch`, `--continue` | Gespräch fortsetzen oder verzweigen. | Roadmap über mehrere Sitzungen | Docs `commands` |

**Lücke:** Es gibt keine eigene Roadmap-, Priorisierungs- oder Aufgabenlisten-Funktion für Nutzer. Das ist ein Vorgehensmuster (Prompt + `SPEC.md`), kein Befehl.

---

## Phase 4: Optimieren (umsetzen und absichern)

| Name | Was es ist | Nutzen | Quelle |
|---|---|---|---|
| Prüfung vorgeben | Tests, Linter, Build oder Screenshot als Ja/Nein-Kriterium. Claude soll Befehl und Ausgabe als Beleg zeigen. | Kernempfehlung der Doku für verlässliche Umsetzung | Docs `best-practices` |
| Refactoring in kleinen Schritten mit Tests | Beispiel-Prompts für Refactoring und Testerzeugung. | Verhalten bleibt gleich | Docs `common-workflows` |
| `/goal <Bedingung>` | Claude arbeitet weiter, bis die Bedingung erfüllt ist (z. B. «alle Tests grün»). | Lange Läufe ohne Nachfassen | Docs `commands`, `goal` |
| `Stop`-Hook | Blockiert das Beenden, bis z. B. `tsc --noEmit` besteht. Nach 8 Blockaden in Folge endet der Zug trotzdem. | Hartes Qualitätstor | Docs `hooks-guide` |
| `/code-review`, `/simplify`, `/diff` | Unabhängig prüfen, aufräumen, Änderungen ansehen. | Review vor dem Commit | Docs `commands` |
| Checkpoints `/rewind` (`/undo`), `Esc Esc` | Stellt frühere Stände wieder her. Bis 100 pro Sitzung, ca. 30 Tage. **Grenzen:** Bash-Änderungen und Subagent-Änderungen werden nicht immer erfasst. Kein Ersatz für Git. | Schnelles Zurücksetzen | Docs `checkpointing` |
| Git-Commit vor grossen Umbauten | Branch oder Commit als echte Absicherung. | Sicherheitsnetz | Docs `checkpointing`, `best-practices` |
| `claude --worktree <name>` (`-w`) | Eigener Worktree und Branch unter `.claude/worktrees/`. `.worktreeinclude` kopiert z. B. `.env`. | Parallele, isolierte Umsetzung | Docs `worktrees` |
| Subagenten mit `isolation: worktree` | Subagent arbeitet in eigener Kopie. Standard: bis zu 20 parallel. | Parallele Umbauten ohne Konflikt | Docs `sub-agents`, `worktrees` |
| `/batch <Anweisung>` | Zerlegt grosse mechanische Umbauten in 5 bis 30 Einheiten, zeigt den Plan, dann je ein Subagent im eigenen Worktree. | Grossumbau | Docs `commands` (selbst geprüft) |
| Permission-Modi | `default`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions`. Wechsel mit `Shift+Tab`. `auto` ist ab v2.1.283 Standard im Terminal. `bypassPermissions` nur in abgeschotteten Containern. | Kontrolle über Rückfragen | Docs `permission-modes` |
| GitHub Actions | `anthropics/claude-code-action@v1`, Einrichtung mit `/install-github-app`, Auslösung per `@claude`. Kosten: Actions-Minuten und API-Tokens (`--max-turns` begrenzt). | Automatische Reviews in CI | Docs `github-actions` |
| Auto-fix für Pull Requests | Cloud-Sitzung beobachtet den PR und behebt CI-Fehler und Kommentare. Braucht die Claude-GitHub-App. | Nachbessern ohne Handarbeit | Docs `claude-code-on-the-web`, `commands` |
| Performance | Keine eigene Funktion. Sinnvoll: Messwert als Ja/Nein-Prüfung vorgeben, plus `/simplify` (Effizienz-Prüfer). | Optimieren mit Beleg | Docs `best-practices`, `commands` |

---

## Widersprüche zwischen den Recherche-Ergebnissen

| # | Thema | Was gesagt wurde | Bewertung |
|---|---|---|---|
| 1 | `/security-review` | Sonnet (beide) und Haiku Phase 3+4: existiert. Haiku Phase 1+2: «unbelegt». | **Existiert.** Ich habe die offizielle Befehlsseite selbst geprüft. Haiku lag falsch. |
| 2 | `/simplify` | Sonnet und Haiku Phase 3+4: reiner Aufräum-Befehl, ändert Code. Haiku Phase 1+2: «widersprüchlich, evtl. umbenannt». | **Sonnet recht.** Befehlsseite bestätigt das. Vor v2.1.147 fand der Vorläufer auch Bugs, das übernimmt heute `/code-review --fix`. |
| 3 | Explore-Subagent | Sonnet: schreibgeschützt. Haiku: hat Bash und MCP, daher «nicht strikt read-only». | **Offen.** Sicher ist nur: kein Edit/Write. Behandle ihn nicht als streng schreibgeschützt. |
| 4 | Engineering-Blog «Best practices» | Haiku Phase 3+4: Blog von April 2025, ungelesen. Sonnet Phase 3+4: leitet auf die Doku-Seite um. | Blog ist **nicht mehr die Referenz**, gültig ist die Doku-Seite `best-practices`. |
| 5 | Aufgabenlisten | Haiku: unsicher, ob es sie gibt. Sonnet: keine Funktion für Nutzer gefunden. | **Keine eigene Funktion** (nur Hook-Ereignisse `TaskCreated`/`TaskCompleted`). |
| 6 | Claude Security Plugin | Nur ein Agent (Haiku) nennt es. Auf der Befehlsseite kommt es nicht vor. | **Unbestätigt.** Vor Nutzung selbst prüfen. |
| 7 | `/code-review` automatisch | Eine Suchquelle: läuft von selbst. Doku laut Haiku: seit v2.1.215 nur auf Aufruf. | Nur ein Agent. **Wahrscheinlich: nur auf Aufruf.** |
| 8 | Neueste Version | Drittquellen nennen v2.1.215 oder v2.1.330. Changelog: v2.1.340. | Drittquellen **veraltet**. |
| 9 | Standard-Modus | Ältere Texte: `default`. Aktuelle Doku: `auto` seit v2.1.283. | `auto` gilt, ältere Anleitungen sind veraltet. |
| 10 | Veraltet | `/ultraplan` entfernt (Plan Mode statt dessen). `/agents` öffnet seit v2.1.198 keinen Wizard mehr. | Ältere Anleitungen dazu nicht verwenden. |

## Grenzen dieser Recherche

- Die Agenten haben Hooks, MCP, Skills und Agent Teams nur teilweise im Volltext gelesen. Die Einträge dazu sind belegt, aber nicht tief.
- Die Docs-Seiten sind undatiert. Einzelne Versionsangaben stammen von den Agenten und sind nur teilweise von mir nachgeprüft.
- Nicht eingebaut sind eigene Skills wie `/performance-audit`. Sie müssten selbst gebaut werden.

## Zusatzideen (nicht umgesetzt)

1. **Prüf-Subagent für deine App:** eine kleine `.claude/agents/`-Datei mit nur lesenden Rechten, getrennt je Thema (Sicherheit, Performance, Tests).
2. **Eigener Audit-Skill:** eine Checkliste als Skill, damit jede Analyse gleich abläuft.
3. **Stop-Hook als Qualitätstor:** Tests und Linter müssen bestehen, bevor Claude abschliesst.
4. **Wiederholbarer Audit mit `claude -p`:** ein Skript, das Ergebnisse als JSON-Bericht ablegt, zum Vergleichen über Zeit.
5. **Nachprüfung der drei offenen Punkte:** Explore-Subagent, Claude Security Plugin, automatischer Start von `/code-review`.
