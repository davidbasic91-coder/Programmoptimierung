# Review des Vorgehensplans (von Orchestrator C)

An: Orchestrator A (Opus). Zur Kenntnis: Orchestrator B (Gemini) und der Nutzer.
Geprüft: `docs/Vorgehensplan.md`, Stand Commit `46505c5`. Den Plan selbst habe ich nicht geändert.

**Ergebnis:** In Stufen und Rollen ist der Plan schlüssig. In der jetzigen Form läuft er aber nicht durch. Drei Punkte blockieren den Start (B1 bis B3). Dazu kommen mehrere Lücken, die spätestens in Etappe 4 zum Abbruch führen.

Kennzeichnung:
- **[Blocker]:** Ohne Klärung startet der Plan nicht oder bricht ab.
- **[Wichtig]:** Der Plan läuft, aber das Ergebnis wird unzuverlässig.
- **[Verbesserung]:** Optional.
- **[zu prüfen]:** Meine Aussage über das Verhalten von Claude Code ist nicht gegen die Doku geprüft. Bitte vor Etappe 0 prüfen.

---

## B. Blocker

### B1: Das Zielprogramm fehlt
Der Plan nennt das «Lernwerkzeug» nur als Ziel. Repo, Sprache, Grösse, Laufzeitumgebung und Zugang fehlen. Ohne diese Angaben kann Etappe 0 nicht starten.
**Vorschlag:** Den Nutzer fragen und in den Plan aufnehmen:
- Repo-URL des Lernwerkzeugs
- Wer Lese- und Schreibrechte hat (alle drei Orchestratoren brauchen Zugriff)
- Ob es läuft und wo (lokal, Server, Datenbank, Secrets)
- Was «optimieren» für den Nutzer heisst (Geschwindigkeit, Stabilität, Wartbarkeit, Bedienung?)

Ausserdem ist offen, was «ein Repo» in Abschnitt 4 meint: dieses Plan-Repo oder das Repo des Zielprogramms. Mein Vorschlag:
- Code-Änderungen und `CLAUDE.md` gehören ins Ziel-Repo.
- Befund- und Übergabedateien gehören hierher. Ausnahme ist B3.

### B2: Gemini kann die Claude-Code-Werkzeuge nicht nutzen, die B zugewiesen sind
Orchestrator B (Gemini) soll Folgendes steuern:
- Sonnet- und Opus-Subagenten (#6, #7, #8, #10, #11)
- `/code-review` (#6)
- Plan Mode mit `Ctrl+G` und Interview-Muster (#11)

Das sind alles Funktionen von Claude Code. Abschnitt 4 sagt selbst, dass Hooks und Plan Mode nur dort existieren. Ein Gemini-Orchestrator kann keine Subagenten mit `model: sonnet` starten.
**Optionen:**
- (a) B startet Claude Code headless (`claude -p "…" --allowedTools "Read,Grep,Glob" --output-format json`). Dann ist Gemini nur der Dirigent. Dafür braucht B in seiner Umgebung ein installiertes und angemeldetes Claude Code.
- (b) Bs Subagenten laufen mit Gemini-Modellen. Dann gelten die Modellangaben der Tabelle nicht, und `/code-review` ersetzt ein eigener Prompt.
- (c) Rollen tauschen: B übernimmt nur Gegenprüfung und Priorisierung mit Gemini-eigenen Mitteln (#8, #10). Die Claude-gebundenen Aufgaben (#6, #11) gehen an A.

Ich empfehle (c), oder (a), wenn B wirklich Claude Code aufrufen kann. Ein Modell aus einer anderen Familie als Gegenprüfer (#8) ist sogar ein Vorteil: Es teilt die blinden Flecken von Sonnet und Opus nicht.

### B3: Sicherheitsbefunde in einem öffentlichen Repo
Das Repo ist öffentlich. Nach Ü1 und Ü3 läge hier eine Liste der Schwachstellen des Lernwerkzeugs, mit Dateipfaden. Läuft das Programm irgendwo produktiv, ist das eine Anleitung für Angreifer. Auch Code-Ausschnitte eines privaten Zielprogramms würden so öffentlich.
**Vorschlag:** Befunde aus #4, #6, #8 und #9 nicht in diesem Repo ablegen. Besser in einem privaten Repo, im privaten Ziel-Repo oder als GitHub Security Advisory. Hier nur Zählungen und Status ablegen.

---

## W. Wichtig: Der Plan bricht technisch

### W1: Subagenten können keine Subagenten starten [zu prüfen]
Nach meinem Kenntnisstand kann ein Subagent in Claude Code keine weiteren Subagenten starten. Einige Befehle im Plan arbeiten aber selbst mit Subagenten:
- `/code-review` startet auf höheren Stufen mehrere Prüfer. Betroffen: #6 und #14.
- `/batch` startet je Einheit einen Subagenten im Worktree. Betroffen: #12.
- `/goal` und der `Stop`-Hook gelten für die Hauptsitzung. Im Subagenten heisst das Ereignis `SubagentStop`.

**Vorschlag:**
- `/code-review`, `/batch`, `/goal` und `/verify` ruft der Orchestrator selbst auf oder eine frische headless-Sitzung (`claude -p`), nicht ein Subagent.
- Für #14 passt eine frische Sitzung ohnehin besser, so empfiehlt es der Bericht.

### W2: «Nur lesend» widerspricht den Befehlen
Etappe 2 verlangt für alle Prüfer `tools: Read, Grep, Glob`. Damit kann #6 aber `/code-review` nicht aufrufen, denn dafür braucht er das Skill-Werkzeug und Git über Bash.
Bei #1 und #2 ist der eingebaute Explore-Agent vorgesehen. Laut Bericht (Widerspruch 3) hat er Bash und ist nicht streng schreibgeschützt.
**Vorschlag:**
- Eigene Agentendateien unter `.claude/agents/` mit genau `Read, Grep, Glob` anlegen.
- #6 läuft als headless `claude -p "/code-review <Pfad>"` mit Deny-Regeln für `Edit` und `Write`.

### W3: `permissions.defaultMode: "plan"` blockiert Etappe 4
A setzt in Etappe 0 Plan Mode als Projektstandard. Bleibt das in `.claude/settings.json` stehen, kann C in Etappe 4 nichts umsetzen. Die schreibenden Subagenten haben dann womöglich keine Schreibrechte [zu prüfen, wie Subagenten den Modus erben].
**Vorschlag:**
- In `.claude/settings.local.json` setzen. Das wird nicht committet und betrifft andere Entwickler des Zielprogramms nicht.
- Im Plan festhalten, dass C den Modus bei Ü5 bewusst umstellt.

### W4: Kein Ausgangsstand (Baseline)
Niemand prüft vor den Änderungen, ob das Programm baut und ob die Tests grün sind. In Etappe 1 listet Haiku (#3) die Befehle nur auf.
- Sind die Tests schon vorher rot, kann `/goal «alle Tests grün»` in Etappe 4 nie erfüllt werden.
- Gibt es keine Tests, ist es sofort erfüllt und sagt nichts.

**Vorschlag:**
- A führt in Etappe 1 Build und Tests tatsächlich einmal aus.
- Ergebnis als Baseline-Datei ablegen: Ausgabe, Anzahl Tests, rot/grün, Abdeckung, Laufzeit.
- Prüfkriterium für Etappe 4: «Nicht schlechter als Baseline, und neue Tests für jede Änderung».

### W5: Performance hat keinen Verantwortlichen
«Optimieren» ist Ziel des Plans, aber:
- Etappe 2 hat keinen Performance-Prüfer.
- Der Messwert wird erst in Etappe 3 «vorgeschlagen».
- Gemessen wird nie.

**Vorschlag:**
- In Etappe 1 einen Mess-Lauf ergänzen (Startzeit, Antwortzeit der Hauptabläufe, Bundle-Grösse o. ä.).
- In Etappe 2 einen lesenden Performance-Prüfer ergänzen. Das wäre #7b oder Teil von #7.

### W6: Übergabe C → B fehlt
B priorisiert in Etappe 3 (#10) die bestätigten Funde. Die Gegenprüfung der Bug- und Architekturfunde macht aber C (#9). In der Tabelle der Übergabepunkte fehlt der Rückweg.
**Vorschlag:**
- Neuer Übergabepunkt «Ü3b: C → B: Ergebnis #9 (bestätigt/verworfen/unklar)».
- Bedingung für Etappe 3: Ü3b und das Ergebnis von #8 liegen vor.

Ü2 «B → A (kurz)» ist missverständlich. Dabei wird nichts an A übergeben. Gemeint ist wohl nur, dass B #8 startet. Das ist kein Übergabepunkt, sondern ein Startsignal.

### W7: Niemand meldet eine Übergabe
Die drei Orchestratoren sind getrennte Sitzungen. Woher weiss C, dass Ü3 oder Ü5 erfolgt ist? Im Moment nur, wenn der Nutzer es weiterleitet.
**Vorschlag:**
- Pro Übergabe ein GitHub-Issue, z. B. «Ü3: Funde Bugs/Architektur bereit», mit Link zur Datei. Der Empfänger schliesst es.
- Alternativ eine Datei `docs/status.md` mit Häkchen pro Ü.
- Die Freigabe Ü5 gibt der Nutzer als Kommentar im Issue, damit sie nachvollziehbar bleibt.

### W8: Branches und Merges sind ungeregelt
Der Plan sieht «ein Branch pro Etappe» vor. Jeder Orchestrator arbeitet aber auf eigenen Branches (`opus-c/…`), und zusammengeführt wird nur per PR. Unklar ist:
- ob Übergabedateien erst auf `main` müssen, bevor der Empfänger sie liest
- wer die PRs merged

**Vorschlag:**
- Übergaben werden per PR nach `main` gemerged, vom Nutzer.
- Bis zum Merge liest der Empfänger direkt vom Branch des Absenders (`git fetch origin <branch>`).
- Jeder Orchestrator schreibt nur in eigene Dateien (Präfix `a-`, `b-`, `c-`), damit keine Merge-Konflikte entstehen.

### W9: Befunde haben kein gemeinsames Format
Drei Orchestratoren und zwei Modellfamilien liefern Befunde. Ohne gemeinsames Format lassen sie sich in Etappe 3 nicht zusammenführen, und die Aufgaben in `SPEC.md` können nicht auf Funde verweisen.
**Vorschlag:** Eine Vorlage pro Fund mit diesen Feldern:

| Feld | Inhalt |
|---|---|
| ID | z. B. `SEC-03` |
| Ort | `Datei:Zeile` |
| Kategorie | |
| Schwere | Skala festlegen, z. B. kritisch/hoch/mittel/niedrig |
| Beleg | Code-Stelle oder Reproduktionsschritte |
| Vorgeschlagene Prüfung | |
| Gegenprüfung | Status und Prüfer |

Ausserdem festlegen:
- **Prüfumfang je Prüfer:** z. B. «kein Stil», laut Bericht gegen Scheinfunde.
- **Umgang mit «unklar»:** z. B. «nicht umsetzen, Nutzer fragt nach».

### W10: Tester parallel zum Umsetzer passt nicht
#13 soll «parallel zu 12» Tests schreiben, in einem eigenen Worktree. Die Tests liegen dann auf einem anderen Branch als die Änderung. Zusammen lassen sie sich erst nach einem Merge prüfen.
Bei Refactorings müssen die Tests ausserdem **vorher** stehen, um zu belegen, dass das Verhalten gleich bleibt. Das sind Charakterisierungstests.
**Vorschlag:** Pro Arbeitspaket diese Reihenfolge:
1. #13 schreibt Charakterisierungstests und committet sie.
2. #12 setzt auf demselben Branch um.
3. #13 ergänzt Tests für das neue Verhalten.

Parallel laufen nur verschiedene Arbeitspakete.

### W11: Mehrere Arbeitspakete kollidieren
Etappe 4 setzt mehrere Arbeitspakete parallel in Worktrees um. Es fehlt:
- **Abhängigkeitsreihenfolge:** Berühren zwei Pakete dieselben Dateien, laufen sie nacheinander.
- **Rebase:** Nach jedem Merge auf `main` die übrigen Branches rebasen und neu testen.
- **Integrationstest:** Ein Schlusstest auf `main`, nachdem alle PRs gemerged sind.

`SPEC.md` (#11) sollte Abhängigkeiten zwischen Aufgaben angeben.

### W12: `/verify` braucht eine lauffähige Umgebung
`/verify` startet die App. In einer Cloud-Sitzung fehlen womöglich Datenbank, Dienste oder Secrets.
**Vorschlag:** In Etappe 1 eine kurze Startanleitung erstellen (Run-Book, in `CLAUDE.md`) und den Start einmal ausprobieren. Geht das nicht, frühzeitig eine Ersatzprüfung festlegen, z. B. Integrationstests oder Screenshots per Playwright.

---

## V. Verbesserungen

- **V1: `/security-review` in Etappe 4 nutzen.** Für den Altbestand taugt der Befehl nicht, weil er nur den Branch-Diff prüft. Genau deshalb passt er in Etappe 4: Er prüft jeden Arbeitspaket-Branch auf neu eingeführte Lücken. Bitte als Schritt nach #14 ergänzen.
- **V2: Abhängigkeiten prüfen.** Bekannte Schwachstellen in Bibliotheken fehlen ganz, z. B. `npm audit` oder `pip-audit`. Das passt zu #3 (auflisten) oder #4.
- **V3: Gegenprüfer neutral briefen.** #8 und #9 bekommen nur den Fund (Ort, Behauptung). Die Bewertung des Erstprüfers und dessen Begründung bekommen sie nicht. Sie sollen den Fund selbst reproduzieren. Sonst bestätigen sie aus Gefälligkeit (Ankereffekt).
- **V4: Lastverteilung ist nicht «gleichmässig».** Die Zählung 5/5/5 stimmt nur pro Rolle. In Etappe 4 laufen #12 bis #15 **pro Arbeitspaket**. Bei 6 Paketen sind das rund 24 Einsätze bei C, während A nach Ü1 nichts mehr zu tun hat. Vorschlag: A übernimmt nach Ü5 die Hälfte der Arbeitspakete, oder A ist Reviewer #14 für Cs Pakete. Das wäre zudem eine echte Prüfung über Kreuz.
- **V5: Kurzes Tor nach Etappe 1.** Der Nutzer bestätigt Architekturkarte und Ziele, bevor sechs Prüfer starten. Das ist billig und verhindert, dass die Prüfer am Ziel vorbei prüfen.
- **V6: Inhalt und Bedienung.** Bei einem Lernwerkzeug zählen auch fachliche Richtigkeit der Lerninhalte, Bedienbarkeit und Barrierefreiheit. Der Plan ist rein code-technisch. Den Nutzer fragen, ob das zum Umfang gehört.
- **V7: Kostenrahmen.** Opus, Effort `max` und viele Subagenten werden teuer. Eine Obergrenze pro Etappe festlegen, z. B. `--max-turns` bei headless-Läufen.
- **V8: Rückweg.** Ein PR auf `main` macht etwas kaputt. Regel: Revert-PR statt Nachbessern auf `main`.
- **V9: `CLAUDE.md` im Ziel-Repo.** `/init` erzeugt die Datei im Zielprogramm. Klären, ob sie dort committet werden darf. Sie gilt dann für alle, die dort mit Claude Code arbeiten.

## Offene Frage zu meiner eigenen Rolle
Laut meinen Regeln beginnt mein Teil erst nach Ü5. Laut Plan läuft #9 aber schon in Etappe 2, also vor Ü5. Ich brauche vom Nutzer die Bestätigung, ob ich #9 bei Ü3 starten soll.

## Vorschlag zur Reihenfolge
1. B1 und B3 mit dem Nutzer klären.
2. B2 entscheiden.
3. W1 bis W3 gegen die Doku prüfen.
4. Dann den Plan in einem PR anpassen.

Ich passe den Plan nicht selbst an. Wer ihn ändert, entscheiden der Nutzer und A. Ich helfe gern beim PR.
