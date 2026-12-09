# Vorgehensplan: Programm durchleuchten, analysieren, verbessern, optimieren

Grundlage: `Claude-Code-Programm-optimieren.md` in diesem Ordner.
Kennzeichnung: **[Bericht]** steht im Bericht. **[Annahme]** wurde ergänzt, weil der Bericht dazu nichts sagt (drei Orchestratoren, Gemini, Zahl der Subagenten, Modellwahl).
Ziel des Plans: ein Lernwerkzeug. Es wurde nicht angesehen, der Plan nennt es nur als Ziel.

## 1. Grundlagen aus dem Bericht

- **Kernablauf [Bericht]:** Plan Mode (nur lesen) → Prüfung mit Ja/Nein-Ergebnis festlegen → umsetzen → unabhängig mit `/code-review` prüfen → mit Git sichern.
- **Modelle für Subagenten [Bericht]:** Das Feld `model` akzeptiert `sonnet`, `opus`, `haiku`, `fable` oder `inherit`. Standardmässig laufen bis zu 20 Subagenten parallel.
- **Lesende Prüfer [Bericht]:** Ein Subagent mit `tools: Read, Grep, Glob` kann nichts ändern.
- **Frische Prüfer [Bericht]:** Eine frische Sitzung prüft Code, den sie nicht selbst geschrieben hat. Der Prüfumfang muss eingegrenzt werden, sonst kommen Scheinfunde.
- **Haiku [Annahme, aus der Recherche]:** Ein Haiku-Agent hat sich bei `/security-review` geirrt. Haiku bekommt deshalb nur einfache Aufgaben wie Auflisten, und jedes Ergebnis wird gegengeprüft.
- **Lücken [Bericht]:** Es gibt keinen Befehl für Performance- oder Architektur-Audits und keine Roadmap-Funktion. Dafür gibt es Anweisungen, Subagenten und Plan Mode.

## 2. Aufgaben des Orchestrators (gelten für alle drei)

Der Orchestrator ist die steuernde Sitzung. Er analysiert und baut nicht selbst.

| Aufgabe | Inhalt |
|---|---|
| Auftrag schneiden | Jedem Subagenten ein enges Thema und einen klaren Prüfumfang geben |
| Starten | Unabhängige Subagenten gleichzeitig starten, abhängige nacheinander |
| Rechte setzen | Analyse-Subagenten nur mit `Read, Grep, Glob`. Schreibende Subagenten nur mit `isolation: worktree` |
| Einsammeln | Nur Zusammenfassungen zurückholen, damit der Kontext klein bleibt |
| Abgleichen | Ergebnisse vergleichen und Widersprüche kennzeichnen |
| Tore halten | Vor Etappe 3 → 4 wartet er auf die Freigabe des Nutzers. Keine Umsetzung ohne OK |
| Absichern | Vor jedem Umbau Git-Commit oder Branch. Checkpoints sind laut Bericht kein Ersatz für Git |
| Übergeben | Ergebnisse als Datei im Repo ablegen und den nächsten Orchestrator benennen |

## 3. Die Etappen

### Etappe 0: Absichern und Vorbereiten
- **Ziele:** Ausgangsstand sichern, Plan Mode als Standard setzen, erste `CLAUDE.md`.
- **Subagenten:** 0. Der Orchestrator macht es selbst: Git-Commit/Branch, `permissions.defaultMode: "plan"`, `/init`, `/context`.
- **Ergebnis:** Gesicherter Stand und erste `CLAUDE.md` (Entwurf, unter 200 Zeilen).

### Etappe 1: Durchleuchten
- **Ziele:** Aufbau, Datenmodell, Abläufe, Build- und Testbefehle kartieren.
- **Subagenten: 3**

| # | Modell | Rolle | Einsatzzeitpunkt | Ergebnis |
|---|---|---|---|---|
| 1 | Sonnet | Explore: Struktur und Architektur | Sofort, parallel | Architekturkarte (Module, Abhängigkeiten) |
| 2 | Sonnet | Explore: Datenmodell und Abläufe | Sofort, parallel | Ablaufbeschreibung, Glossar der Begriffe |
| 3 | Haiku | Auflister: Build-/Testbefehle, Abhängigkeiten | Sofort, parallel | Liste der Befehle, vom Orchestrator geprüft |

- **Orchestrator danach:** Karten zusammenführen, `CLAUDE.md` ergänzen.

### Etappe 2: Analysieren
- **Ziele:** Bugs, Sicherheit, Architektur, Testlücken finden. Funde gegenprüfen.
- **Subagenten: 6**, in zwei Wellen. Alle nur lesend.

| # | Modell | Rolle | Einsatzzeitpunkt | Ergebnis |
|---|---|---|---|---|
| 4 | Sonnet (Effort `max`) | Sicherheitsprüfer: pfadgezielte Prüfung, weil `/security-review` nur den Branch-Diff prüft | Welle 1, nach Etappe 1 | Befundliste Sicherheit |
| 5 | Sonnet | Testlücken-Prüfer | Welle 1 | Liste ungetesteter Funktionen |
| 6 | Sonnet | Bug-Prüfer: `/code-review <Pfad>` | Welle 1 | Befundliste Bugs |
| 7 | Sonnet | Architektur-/Wartbarkeitsprüfer (Prompt, ohne `/simplify`, weil es Code ändert) | Welle 1 | Befundliste Architektur |
| 8 | Opus | Frischer Gegenprüfer für Funde 4 und 5 | Welle 2, wenn 4 und 5 fertig sind | Bestätigt, verworfen oder unklar je Fund |
| 9 | Opus | Frischer Gegenprüfer für Funde 6 und 7 | Welle 2, wenn 6 und 7 fertig sind | wie oben |

- **Lücke:** Performance hat keinen Befehl. Der Bericht schlägt einen Messwert als Ja/Nein-Prüfung vor. Er wird in Etappe 3 festgelegt.
- **Orchestrator danach:** Bestätigte Funde in eine Befunddatei zusammenführen.

### Etappe 3: Verbesserungsvorschläge definieren
- **Ziele:** Funde priorisieren, Plan und Spezifikation (`SPEC.md`), Prüfkriterien festlegen.
- **Subagenten: 2**

| # | Modell | Rolle | Einsatzzeitpunkt | Ergebnis |
|---|---|---|---|---|
| 10 | Sonnet | Priorisierer: Funde nach Schwere und Aufwand ordnen, Messwert für Performance vorschlagen | Nach Etappe 2 | Geordnete Liste |
| 11 | Sonnet | Spec-Schreiber im Plan Mode (Interview-Muster) | Nach 10 | `SPEC.md` mit Aufgabenliste und Ja/Nein-Prüfung je Aufgabe |

- **Tor:** Der Plan geht zur Freigabe an den Nutzer. Er kann ihn mit `Ctrl+G` ändern. Ohne OK startet Etappe 4 nicht.

### Etappe 4: Optimieren
- **Ziele:** Freigegebene Aufgaben umsetzen, absichern und unabhängig prüfen.
- **Subagenten: 4**, schreibende mit `isolation: worktree`.

| # | Modell | Rolle | Einsatzzeitpunkt | Ergebnis |
|---|---|---|---|---|
| 12 | Sonnet | Umsetzer: ein Arbeitspaket pro Worktree. Mechanische Grossumbauten optional per `/batch` | Nach Freigabe | Änderung auf eigenem Branch |
| 13 | Sonnet | Tester: Tests schreiben und laufen lassen | Parallel zu 12 oder danach | Testergebnis mit Ausgabe als Beleg |
| 14 | Opus | Frischer Reviewer: `/code-review` | Nach 12 und 13 | Reviewbericht |
| 15 | Sonnet | Verifizierer: `/verify` (App starten und beobachten) | Nach 14 | Bestätigung, dass die Änderung wirkt |

- **Absicherung:** `/goal` («alle Tests grün») und ein `Stop`-Hook als Qualitätstor. Danach Git-Commit.
- **Orchestrator danach:** Abschlussbericht, ein PR pro Arbeitspaket.

## 4. Aufteilung auf drei Orchestratoren (alles [Annahme])

Gleichmässig heisst hier: je 5 von 15 Subagenten-Einsätzen. Etappe 0 hat keine Subagenten und läuft bei Orchestrator A.

| Orchestrator | Modell | Etappen / Anteil | Seine Subagenten (5) |
|---|---|---|---|
| **A** | Opus | Etappe 0, Etappe 1, Sicherheit und Testlücken aus Etappe 2 | #1, #2, #3, #4, #5 |
| **B** | Gemini | Bugs und Architektur aus Etappe 2, Gegenprüfung der Funde von A, ganze Etappe 3 | #6, #7, #8, #10, #11 |
| **C** | Opus | Gegenprüfung der Funde von B, ganze Etappe 4 | #9, #12, #13, #14, #15 |

**Warum so:**
- **Gegenprüfung über Kreuz:** Funde von A prüft B, Funde von B prüft C. Das entspricht der Empfehlung im Bericht, Code von einer frischen Instanz prüfen zu lassen.
- **Planung bei B:** B braucht die fertige Befundlage und übergibt an die Freigabe.
- **Umsetzung bei C:** Sie braucht die stärkste Absicherung (Worktrees, Hooks). Hooks und Plan Mode, wie der Bericht sie beschreibt, gibt es nur in Claude Code.

**Auf GitHub [Annahme]:** Ein Repo, ein Branch pro Etappe, jede Übergabe als Datei unter `docs/` (z. B. `etappe-1-karte.md`). Pro Arbeitspaket ein Issue und ein PR. Der Bericht belegt GitHub Actions mit `anthropics/claude-code-action@v1` nur für Claude. Wie ein Gemini-Orchestrator dort eingebunden wird, steht nicht im Bericht.

**Übergabepunkte:**

| Nr. | Von → An | Übergabe | Bedingung |
|---|---|---|---|
| Ü1 | A → B | Architekturkarte, `CLAUDE.md`, Funde Sicherheit und Testlücken | Etappe 1 fertig, A hat committet |
| Ü2 | B → A (kurz) | B startet seine Gegenprüfung (#8) auf As Funde | Ü1 vorhanden |
| Ü3 | B → C | Funde Bugs und Architektur zur Gegenprüfung (#9) | Beide Befundlisten committet |
| Ü4 | B → Nutzer | `SPEC.md` mit Aufgabenliste und Prüfkriterien | Etappen 2 und 3 fertig |
| Ü5 | Nutzer → C | Freigabe | Ohne Freigabe startet Etappe 4 nicht |
| Ü6 | C → Nutzer | Abschlussbericht und PRs | Etappe 4 fertig |

## 5. Offene Punkte

- **Gemini:** Der Bericht enthält nichts zu Gemini. Rollen, Rechte und Anbindung sind Annahmen.
- **Zahlen und Modelle:** Die Zahl der Subagenten (15) und die Modellwahl sind Annahmen. Der Bericht gibt nur Obergrenzen und die erlaubten Modellnamen.
- **Lernwerkzeug:** Es wurde nicht angesehen. Welche Dateien und Aufgaben konkret betroffen sind, zeigt erst Etappe 1.
