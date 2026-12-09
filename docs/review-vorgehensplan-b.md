# Review des Vorgehensplans (von Orchestrator B / Gemini)

Geprüft: `docs/Vorgehensplan.md` gegen `docs/Claude-Code-Programm-optimieren.md` sowie praktische Umsetzbarkeit im 3-Orchestratoren-Setup (Opus A, Gemini B, Opus C).

## Kurzfazit

Das Grundkonzept ist sehr stark: klare Trennung von Durchleuchten, Analyse, Planung und Umsetzung, Kreuzprüfung durch frische Instanzen, hartes Freigabe-Tor vor Etappe 4 und Git-Absicherung statt Checkpoints.

In der aktuellen Fassung gibt es jedoch **2 Blocker**, **mehrere Ablauf- und Werkzeug-Widersprüche** sowie **wichtige Lücken**, die vor Start von Etappe 0 behoben werden sollten.

---

## 1. Blocker (vor Start korrigieren)

### 1.1 Fehlende Rückgabe `C → B` vor Etappe 3 (Logikfehler)
- **Problem:** B übergibt seine Befunde (#6 Bugs, #7 Architektur) über **Ü3** an C zur Gegenprüfung (#9). In der Übergabetabelle (Abschnitt 4) fehlt aber eine Rückgabe `C → B`.
- Wenn B direkt mit Etappe 3 (#10 Priorisierer, #11 `SPEC.md`) startet, priorisiert B eigene, ungeprüfte Funde. Das widerspricht der Kreuzprüfung und Zeile 64 (*„Bestätigte Funde in eine Befunddatei zusammenführen“*).
- **Vorschlag:** Neuen Übergabepunkt **Ü3b (`C → B`)** einführen: Ergebnis von #9 (`docs/etappe-2-gegenpruefung-b.md`) muss committet sein, bevor B mit #10 startet.

### 1.2 Werkzeug- und Modell-Mismatch bei Orchestrator B (Gemini)
- **Problem:** In Abschnitt 3 & 4 stehen bei B's Subagenten Claude-Code-Modelle und -Befehle: `Sonnet` (#6, #7, #10, #11), `Opus` (#8), `/code-review <Pfad>` (#6) sowie `Plan Mode` mit `Ctrl+G` (#11/Tor).
- Orchestrator B läuft auf **Gemini (Antigravity)** und hat keinen Zugriff auf Claude-Modelle (`sonnet`/`opus`), Claude-Code-Slash-Commands (`/code-review`, `/plan`) oder `Ctrl+G`.
- **Vorschlag:** Für B die tatsächlichen Gemini/Antigravity-Mittel festlegen:
  - Lesende `research`-Subagenten (standardmäßig read-only, kein Schreibzugriff) mit klaren Analyse-Prompts.
  - Statt `/code-review <Pfad>` (#6): strukturierter Bug-Review-Prompt auf die relevanten Module.
  - Statt `Ctrl+G` im Claude Plan Mode: `docs/SPEC.md` per Pull Request zur Prüfung/Anpassung durch den Nutzer vorlegen.
  - *Positiver Nebeneffekt:* Echte Modell-Diversität (Gemini prüft Claude-Funde und umgekehrt) reduziert gemeinsame blinde Flecken stärker als ein homogenes Setup.

---

## 2. Widersprüche & Ablauf-Optimierungen

### 2.1 Unnötige Wartezeit bei Ü1 (Parallelität verschenkt)
- **Problem:** Ü1 bündelt Etappe 1 (`CLAUDE.md`, Architekturkarte) und As Funde aus Etappe 2 (#4, #5). Dadurch muss B mit #6/#7 warten, bis A #4/#5 fertiggestellt hat – obwohl #6/#7 nur Etappe 1 benötigen.
- **Vorschlag:** Ü1 aufteilen:
  - **Ü1a (nach Etappe 1):** A liefert `CLAUDE.md` + `docs/etappe-1-karte.md`. Danach starten A (#4, #5) und B (#6, #7) **parallel**.
  - **Ü1b (nach A Welle 1):** A liefert `docs/etappe-2-funde-a.md` → B startet #8.

### 2.2 Explore-Subagent vs. striktes `Read, Grep, Glob`
- **Problem:** Abschnitt 2 fordert für Analyse-Subagenten strikt `tools: Read, Grep, Glob`. Der eigene Bericht (`docs/Claude-Code-Programm-optimieren.md`, Widerspruch #3) warnt aber, dass der eingebaute `Explore`-Subagent (genutzt in #1/#2) evtl. Bash/MCP besitzt und nicht garantiert read-only ist.
- **Vorschlag:** Für #1/#2 eigene `.claude/agents/`-Definition mit explizitem `tools: Read, Grep, Glob` nutzen oder den Kompromiss im Plan dokumentieren.

### 2.3 Branch-Konvention im 3-Orchestratoren-Betrieb
- **Problem:** Abschnitt 4 nennt *„ein Branch pro Etappe“*. Da A, B und C sich Etappe 2 teilen, kollidieren sie auf einem gemeinsamen Etappen-Branch.
- **Vorschlag:** Ein Branch pro Orchestrator und Teilaufgabe, z. B. `opus-a/etappe-1-karte`, `opus-a/etappe-2-sec-tests`, `gemini/etappe-2-bugs-arch`, `opus-c/etappe-2-review-b`. Zusammenführen ausschließlich per Pull Request auf `main`.

### 2.4 Etappe 4: #13 (Tester) parallel zu #12 + fehlende Korrekturschleife
- **Problem 1:** Wenn #13 parallel zu #12 in einem eigenen Worktree arbeitet, testet #13 gegen alten Code oder unabgestimmte Schnittstellen.
  - **Vorschlag:** Entweder echtes TDD *vor* #12 (Regressions-Tests gegen festgelegte Schnittstellen aus `SPEC.md`) oder *nach* #12 auf demselben Branch/Worktree.
- **Problem 2:** Es fehlt eine Regel, was bei negativem Befund von #14 (`/code-review`) oder #15 (`/verify`) passiert.
  - **Vorschlag:** Explizite Korrekturschleife (z. B. max. 2 Runden zurück an #12, danach Eskalation an den Nutzer).

### 2.5 Kleiner Widerspruch in Abschnitt 2 (Zeile 18)
- *„Er analysiert und baut nicht selbst“* steht im Widerspruch zu Etappe 0 (A richtet Git, `settings.json`, `CLAUDE.md` selbst ein). Kurz präzisieren: *Setup, Zusammenführung und PRs übernimmt der Orchestrator; Code-Analyse und Code-Änderungen laufen über Subagenten.*

---

## 3. Fehlende Bausteine (ergänzen)

1. **Baseline-Check in Etappe 0/1:**
   - Vor jeder Analyse prüfen, ob das Lernwerkzeug lokal baut, startet und ob bestehende Tests aktuell grün sind (Ausgangszustand + Laufzeit dokumentieren). Ohne Baseline lässt sich in Etappe 4 nicht unterscheiden, ob ein Fehler neu ist oder schon vorher bestand.
   - Gleichzeitig verifiziert A dadurch Haikus Liste (#3) direkt gegen die Realität.

2. **Verbindliches Befund-Schema mit IDs:**
   - Alle Prüfer (#4–#7) und Gegenprüfer (#8–#9) sollten dasselbe Markdown-Format verwenden, damit #10 sauber zusammenführen kann:
     - `ID` (z. B. `SEC-01`, `TEST-01`, `BUG-01`, `ARCH-01`)
     - `Ort` (`Datei:Zeile`)
     - `Schwere` (`kritisch` / `hoch` / `mittel` / `niedrig`)
     - `Symptom & Beleg` (konkreter Code-Verweis / Reproduktion)
     - `Vorschlag`
     - `Gegenprüfung` (`bestätigt` / `verworfen` / `unklar` + kurze Begründung)

3. **Regel für Urteil `unklar` bei #8 und #9:**
   - Festlegen, was mit `unklar`-Funden passiert (Vorschlag: in `SPEC.md` als offene Rückfrage an den Nutzer aufführen, nicht stillschweigend verwerfen).

4. **Verbindliche Dateinamen unter `docs/`:**
   - `docs/etappe-1-karte.md` (A: Architektur, Datenmodell, Baseline)
   - `docs/etappe-2-funde-a.md` (A: Sicherheit & Testlücken)
   - `docs/etappe-2-funde-b.md` (B: Bugs & Architektur)
   - `docs/etappe-2-gegenpruefung-a.md` (B prüft A)
   - `docs/etappe-2-gegenpruefung-b.md` (C prüft B)
   - `docs/etappe-3-priorisierung.md` & `docs/SPEC.md` (B)
   - `docs/etappe-4-abschluss.md` (C)

5. **Dateikonflikt- und Abhängigkeits-Matrix in `SPEC.md`:**
   - Parallele Worktrees (#12) mit einem PR pro Arbeitspaket erzeugen Merge-Konflikte, wenn zwei Pakete dieselben Dateien anfassen (z. B. Refactoring + Bugfix).
   - `SPEC.md` muss je Arbeitspaket die betroffenen Dateien und Abhängigkeiten nennen, damit C sicher entscheiden kann, was parallel und was sequenziell umgesetzt wird.

6. **Secrets- & Datenschutz-Check in Etappe 0 (öffentliches Repo):**
   - Da `Programmoptimierung` öffentlich ist, muss in Etappe 0 vor dem ersten Commit/Push des Lernwerkzeugs geprüft werden, dass keine `.env`-Dateien, API-Keys, Tokens oder personenbezogene Daten enthalten sind.

7. **Fachliche / didaktische Ziele des Lernwerkzeugs:**
   - Der Plan deckt bisher nur technische Qualität ab. Vor Etappe 3 sollte im Interview (#11) kurz mit dem Nutzer geklärt werden: Zielgruppe, wichtigste Lern-/UX-Schmerzpunkte und Tabuzonen (was nicht geändert werden darf).

---

## 4. Praxis-Optimierungen

- **Größen-Check nach Etappe 1 (Skalierung statt starrer 5/5/5-Aufteilung):** Nach Etappe 1 kurz Dateianzahl, LoC und Stack festhalten. Bei einem sehr kleinen Lernwerkzeug (< 1.500 Zeilen) kann man Prüfer bündeln, um Overhead zu sparen; bei einem großen Projekt muss Etappe 4 Arbeitspakete klar aufteilen.
- **Interview-Muster (#11) mit Subagent:** Ein Subagent kann nicht direkt mit dem Nutzer chatten. Ablauf klarstellen: #11 erzeugt eine kompakte Fragenliste → Orchestrator B stellt sie dem Nutzer → Antworten fließen in `docs/SPEC.md`.
- **#4 Sicherheitsprüfer schärfen:** „Pfadgezielte Prüfung“ konkretisieren (z. B. feste Checkliste: Input-Validierung, Auth/Session, Datenabfluss, Abhängigkeiten, XSS/Injection).

---

## 5. Vorgeschlagene korrigierte Übergabe-Kette

| Nr. | Von → An | Datei / Inhalt | Bedingung |
|---|---|---|---|
| **Ü1a** | A → B | `CLAUDE.md`, `docs/etappe-1-karte.md` (inkl. Baseline) | Etappe 0 & 1 fertig |
| **Ü1b** | A → B | `docs/etappe-2-funde-a.md` (#4, #5) | A Welle 1 fertig (parallel zu B #6/#7) |
| **Ü3a** | B → C | `docs/etappe-2-funde-b.md` (#6, #7) | B Welle 1 fertig |
| **Ü2** | B → Repo | `docs/etappe-2-gegenpruefung-a.md` (#8 prüft A) | Ü1b vorhanden |
| **Ü3b** | **C → B** *(neu)* | `docs/etappe-2-gegenpruefung-b.md` (#9 prüft B) | Ü3a vorhanden |
| **Ü4** | B → Nutzer | `docs/etappe-3-priorisierung.md`, `docs/SPEC.md` (inkl. Abhängigkeiten & `unklar`-Fragen) | **Ü2 und Ü3b** vorhanden + Interview abgeschlossen |
| **Ü5** | Nutzer → C | Freigabe von `docs/SPEC.md` | Harte Schranke vor Etappe 4 |
| **Ü6** | C → Nutzer | PRs je Arbeitspaket + `docs/etappe-4-abschluss.md` | Tests, `/code-review` & `/verify` bestanden |
