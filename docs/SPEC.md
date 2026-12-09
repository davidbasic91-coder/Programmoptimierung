# Spezifikation (`SPEC.md`) — Runde 1 (Etappe 3, #11, Orchestrator B)

Stand: 9.12.2026 | Branch: `gemini/etappe-3-spec` | Tor 2 zur Freigabe durch den Auftraggeber (Ü4 / Ü5)

Grundlage: Alle gegengeprüften Funde aus Etappe 2 (`docs/etappe-2-funde-a.md` inkl. Nachträge `PERF-20`/`PERF-21` & Abschnitt 4a, `docs/etappe-2-gegenpruefung-a.md`, `docs/etappe-2-funde-b.md`, `docs/etappe-2-gegenpruefung-b.md`, `docs/etappe-2-querschnitt-c.md` inkl. B-Gegenprüfung), `docs/antworten-nutzer.md`, `docs/etappe-3-priorisierung.md` sowie die 8 Entscheide des Auftraggebers in Issue #16 und die 3 Spielregeln in Issue #13.

---

## 1. Verbindliche Spielregeln und Umfang (Runde 1)

### Drei Spielregeln des Auftraggebers für Etappe 4 (Issue #13)
1. **Neue Funde während der Umsetzung:** Entdeckt C beim Umsetzen eines Pakets etwas Neues, kommt es auf die Liste für später und wird **nicht** mitbehoben. Ausnahme: Der Fund ist `kritisch` oder blockiert das laufende Paket.
2. **Frühere Wünsche im Code (`«Wunsch David»`):** Stellen, die im Code als ausdrücklicher Wunsch des Auftraggebers markiert sind (z. B. die 11 Material-Knöpfe in `58-werkzeugleiste.js`), bleiben ohne Rückfrage unangetastet.
3. **Architektur-Pakete `IDEE-Q07` (`LW.kopieDokument`) und `IDEE-Q08` (`LW.felder`-Feldregister):** Freigegeben, da der Aufwand unten als **klein bis mittel** ausgewiesen ist.

### Umfang Runde 1 (diese `SPEC.md`)
- **Drin (9 Arbeitspakete):** Alle **P0-** und **P1-Pakete** (`T1`, `K1`, `K2`, `F1`, `F2`, `F3`, `S1`, `P1` inkl. `PERF-20` & `PERF-21`) **plus** der vorgezogene 1-Klick-Start für Lernpfad-HTML (`U1a`, Teil von `UX-01`).
- **Ausdrückliche Produktvorgaben des Auftraggebers (Issue #16):**
  - **Export- und Anzeige-Standard ist überall «Lernende»** (keine Lösungen, keine «Nur Lehrperson»-Stellen, keine Notizen/Kommentare; Lehrpersoneninhalte werden bewusst extra gewählt). Gilt für Export, Vorführung (`SEC-41`), Handzettel (`SEC-87`), Bausteine-Fenster (`SEC-68`) und Seitenvorlage «Lösung · Anhang» (`SONST-62`).
  - **Lernpfad-HTML übernehmen (`U1a`):** Ein Knopf startet ohne 5-Knöpfe-Dialog direkt **«Frei gestalten»**. Die drei anderen Modi («Bearbeitbar übernehmen», «Original 1:1», «In Bausteine umwandeln») bleiben hinter **«Anders übernehmen …»** erreichbar (**0 Funktionsverlust**).
  - **Auslieferung ohne nebenliegende Ordner:** So bauen/reparieren, dass die App auch ohne `lib/`- und `schriften/`-Ordner neben `index.html` läuft (z. B. Handzettel `BUG-16`, Mermaid `BUG-03`, PDF-Vorschau `BUG-17` mit sauberem Rückfall/Hinweis).
  - **Mermaid (`BUG-03`):** Nur reparieren (kein Funktionsausbau).
  - **«Original 1:1» als Projektdatei (`TEST-13`):** Laden reparieren.
  - **Keine Wartezeit auf Kurztest «Ruhiger Modus»:** Hauptursache der Langsamkeit im Lernpfad-Dossier ist gemessen (`PERF-20`, `PERF-21`).
- **Nicht drin (Runde 2 & Liste für später):** Siehe Abschnitt 5 (`U1`-Rest, `U2`, `U3`, `U4`, `A1`, `W1`, `SOLL-06` 568 englische Befehle, `UX-15`, alle optionalen `IDEE-`).

---

## 2. Verbindlicher Massstab «nicht schlechter als Baseline» (Etappe 4, Schritt 5)

Erweitert gemäss `TEST-04` (Entscheid des Auftraggebers). Ein Arbeitspaket besteht Schritt 5 erst, wenn **alle 6 Kriterien** erfüllt sind:

| # | Prüfung | Ja/Nein-Schwelle |
|---|---|---|
| 1 | `sh pruefen.sh` (in `ziel/`) | Exit 0 (inkl. `node --check`, CSS-Klammern, `.bloecke`-Zähler ≤ Grundwert, `REIHENFOLGE.json`-Vollständigkeit) |
| 2 | Übernommene Privat-Tests (`ziel/tests/privat/`) | Alle 42 Tests grün (0 Regressionen) |
| 3 | Neue Playwright-Tests (`ziel/tests/`) | Alle Charakterisierungs- und Paket-Tests grün, 0 `pageerror`, keine neuen Konsolenfehler ausser den 2 bekannten Schrift-404 (bis `BUG-36` gelöst ist) |
| 4 | Pflicht-Abläufe (`TEST-04`) | Start → Dokument anlegen → Tippen & Undo → Speichern & Neuladen → HTML-/Word-Import → PDF-/Word-/PPTX-Export (mit Strukturprüfung, nicht nur Dateigrösse > 0) alle grün |
| 5 | Seitengrösse `neu/index.html` | Höchstens **+2 %** gegenüber Stand vor dem Paket. **Ausnahme Paket `F2`:** Falls `lib/mermaid.min.js` in `90-ende.html` eingebettet werden muss, Grössenzuwachs im PR dokumentieren und vom Auftraggeber beim Merge absegnen lassen |
| 6 | Ladezeit `load` (Median aus 5 Läufen) | Höchstens **+20 %** gegenüber Vorher-Stand **auf derselben Maschine in derselben Sitzung** |

### Performance-Messwert für Paket `P1` (`PERF-20` & `PERF-21`)
- **Messdokument (fest vorgegeben, Korrektur A in Issue #18):** `ziel/tests/abnahme-a/tippen-gross.js` (erzeugt ein 50-Seiten-Textfluss-Dokument **mit HTML-Auszeichnung** wie `<b>` und `&amp;`, Exit 0/1; reiner Text ohne Auszeichnung ist bereits bei ~4,6 ms und als Messdokument ungeeignet). Gemessen auf derselben Maschine vorher und nachher (je 3 Läufe, Median):
  - **Pflichtbedingung vor `P1`:** Der Test muss **vor** der Umsetzung von `P1` nachweislich **rot** sein (Vorher-Median **> 100 ms je Zeichen**; Referenz A: 162,7 ms).
  - **Ziel nach `P1` (Tippen, 200 ms Abstand):** Median **≤ 50 ms je Zeichen** ODER mindestens **−70 %** gegenüber dem Vorher-Median derselben Sitzung (die −70 %-Regel gilt nur bei Vorher-Median > 100 ms).
  - **`PERF-21` (`E.auswahl`-Cache):** Höchstens **1 Berechnung je Auswahländerung** (unabhängig vom Dossier prüfbar); zusätzlich misst A nach `P1` im Review #14 am echten 162-Seiten-Dossier des Auftraggebers nach.

---

## 3. Arbeitspakete (Runde 1)

Reihenfolge: `T1` zuerst als Sicherheitsnetz; danach laut Konflikt-Matrix (Abschnitt 4). Für jedes Paket gilt Etappe-4-Ablauf: Charakterisierungstests (#13) → Umsetzung (#12) → neue Tests (#13) → `/goal` → Review A (#14) → Verifikation B (#15).

---

### Paket `T1` — Testgerüst, `pruefen.sh` und Pflicht-Abläufe (`P0`)
- **Funde:** `TEST-01`, `TEST-03`, `TEST-04`, `TEST-05`, `TEST-06`, `TEST-07`, `TEST-10`, `TEST-22`, `TEST-24`, `BUG-33`/`SEC-14`, `IDEE-Q09`
- **Aufwand:** mittel
- **Abhängigkeiten:** keine (läuft **als Erstes** vor allen Code-Umbauten; nutzt die bereits vorhandenen 42 Tests unter `ziel/tests/privat/` und die 4 Gold-Dokumente unter `ziel/werkzeuge/gold/dokumente/`).
- **Betroffene Dateien:** `ziel/tests/*` (neu), `ziel/pruefen.sh`, `ziel/bauen.py`
- **Ziel:**
  1. Playwright-Testgerüst unter `ziel/tests/` (gemäss Nutzer-Freigabe 9.12.2026; `node_modules/` bleibt in `ziel/.gitignore`).
  2. Echte Pass/Fail-Tests (Exitcode ≠ 0 bei Fehler) für die 4 Pflicht-Abläufe: Speichern/Laden (`04-ablage.js`), Rückgängig/Wiederholen (`00-kern.js`), Import (minimale Testdateien `.docx`, `.pptx`, `.html` unter `ziel/tests/proben/`), Export (PDF/Word/PPTX mit Strukturprüfung statt nur Bytegrösse).
  3. `ziel/pruefen.sh` reparieren: `mktemp` mit `trap rm` statt `/tmp/lw-check.txt`, Abgleich `src/js/*.js` & `src/css/*.css` gegen `REIHENFOLGE.json`, saubere Kopie aus `neu/` bei `$1`, `[ -d src-original ]`-Prüfung.
  4. Kombinations-Rauchtest (`IDEE-Q09`) als Grundgerüst anlegen.
- **Ja/Nein-Prüfkriterien:**
  - [ ] `sh pruefen.sh` liefert Exit 0, legt kein `/tmp/lw-check.txt` an und meldet Fehler, wenn eine Dummy-Datei in `src/js/` nicht in `REIHENFOLGE.json` steht.
  - [ ] Alle 42 Tests in `ziel/tests/privat/` und die neuen Playwright-Pflicht-Abläufe laufen mit Exit 0 durch.
  - [ ] Kein fester `waitForTimeout`-Blindflug in neuen Tests, wo ein DOM-/Zustandskriterium wartbar ist.

---

### Paket `K1` — Abstürze & Datenverlust im Kern (`P0`, inkl. `IDEE-Q07`)
- **Funde:** `BUG-01` (kritisch), `NEU-01` (hoch), `IDEE-Q07` (`LW.kopieDokument`), `BUG-04` (hoch), `BUG-06` (hoch), `SONST-Q07` (Browser-Teil), `TEST-17`/`BUG-07` (hoch)
- **Aufwand:** klein bis mittel *(belegt für Regel 3: `LW.kopieDokument` ca. 20 Zeilen + ~6 Aufrufer + 4 gezielte lokale Fixes)*
- **Abhängigkeiten:** nach `T1`
- **Betroffene Dateien:** `ziel/src/js/00-kern.js`, `ziel/src/js/06b-story.js`, `ziel/src/js/06c-kaskade.js`, `ziel/src/js/10-editor.js`, `ziel/src/js/59-kasten.js`, `ziel/src/js/04-ablage.js`, `ziel/src/js/03-ablage-datei.js`, `ziel/src/js/16-rahmen.js`, `ziel/src/js/57-bausteine.js`
- **Ziel:**
  1. **`IDEE-Q07` (`LW.kopieDokument(doc)`):** Zentrale tiefe Dokumentkopie, die `LW.story.ansichtAnbringen` bzw. `r.bloecke`-Getter sauber wiederherstellt. Alle `JSON.parse(JSON.stringify(doc))`-Stellen (`59-kasten.js:22,155`, `06b-story.js:364`, `37-serie.js:243`, `80-pruefregeln-lp.js:483`) darauf umstellen.
  2. **`BUG-01`:** In `06c-kaskade.js:500` (`LW.rahmenMitFormat`) bei Story-Rahmen `bloecke` erhalten (`if (rahmen.story) c.bloecke = rahmen.bloecke;`) und in `10-editor.js:110` defensiv `LW.rahmenBloecke(rahmen, kontext.doc)` nutzen.
  3. **`NEU-01`:** Durch `LW.kopieDokument` in `59-kasten.js:155` + `ohneLoesung`/`hatLoesung` über `LW.dossier.jederBlockAlle` (Stories inklusive) behoben.
  4. **`BUG-04`:** In `04-ablage.js:52` an `LW.ablageDatei.uebernahme` alle bekannten Sammlungen (`['bausteine']`) und Werte (`['autotext', 'eigene-woerter', 'sonderzeichen', 'vorlesen']`) übergeben.
  5. **`BUG-06`:** `probeVerbinden` (`06b-story.js:315-330`) sperrt Eingaben/Autosave während der Probe (oder misst auf Kopie) und ruft `LW.rueckgaengig()` nur auf, wenn der oberste Verlaufsschritt noch `'Hauptrahmen verbinden (Probe)'` ist.
  6. **`SONST-Q07` (Browser-Teil):** `16-rahmen.js:725` erweitert `offen` um `speichertGerade || LW.zustand.speicher === 'speichert'`. *(App-Hülle laut Nutzer-Test bereits warnend → App-Teil unverändert.)*
  7. **`TEST-17` / `BUG-07`:** `57-bausteine.js:121` behandelt `SyntaxError` nicht mehr still als `fehler: null` (verhindert Überschreiben beschädigter Sammlung); `04-ablage.js:664-678` (`A.sammlungSpeichern`) schreibt mit Generationen-Schlüsseln.
- **Ja/Nein-Prüfkriterien:**
  - [ ] Objektformat auf verketteten Hauptrahmen im Textfluss anwenden → 0 `TypeError`, Seiten bleiben nach Speichern und Neuöffnen erhalten (`BUG-01`).
  - [ ] Präsentation mit Kasten + Lösung in einer Kette als PDF exportieren (alle Fassungen) → kein Absturz (`NEU-01`).
  - [ ] Mock-Test `uebernahme()` kopiert `bausteine`, `autotext`, `eigene-woerter`, `sonderzeichen`, `vorlesen` vollständig (`BUG-04`).
  - [ ] Bei `SyntaxError` in `sm-bausteine` schlägt neues Speichern mit Hinweis fehl, ohne Daten zu überschreiben (`TEST-17`).
  - [ ] `beforeunload` meldet ungesicherten Stand, solange `speichertGerade` aktiv ist (`SONST-Q07`).

---

### Paket `K2` — Projektdatei-Medien, Grössenprüfung & `htmldossier`-Roundtrip (`P0`)
- **Funde:** `SONST-Q03` (kritisch), `SONST-01 (#4)`, `SONST-01 (#8)`, `SONST-Q08` (hoch), `TEST-13` (hoch), `BUG-05`, `SONST-Q21`, `IDEE-Q03`
- **Aufwand:** mittel
- **Abhängigkeiten:** nach `T1` (kann **parallel zu `K1` und `F1`** laufen — keine gemeinsamen Dateien ausser `06-modell.js`!)
- **Betroffene Dateien:** `ziel/src/js/34-fassungen.js`, `ziel/src/js/06-modell.js`, `ziel/src/js/08-medien.js`, `ziel/src/js/35-htmldossier.js`
- **Ziel:**
  1. **`SONST-Q03` & `BUG-05`:** Gemeinsamer Medien-Durchlauf für `LW.medienIds` (`06-modell.js:265-276`, inkl. `doc.stories`) und `medienAblegen` (`34-fassungen.js:284-305`): schreibt neue Medien-IDs auch in `doc.muster`, `doc.lernpfad.medien`, `doc.stories` und `master.posterId` um.
  2. **Typfilter (`34-fassungen.js:278`):** `image/svg+xml`, `image/gif`, `image/webp` beim Projekt-Import zulassen (SVG beim Laden bereinigen).
  3. **`SONST-Q08`:** Beim Speichern einer Projektdatei Grösse prüfen; überschreitet sie die Lesegrenze (40 MB / 54 MB verschlüsselt), klar warnen bzw. Lesegrenze dokumentiert angleichen, damit keine selbst erzeugte Datei unlesbar wird.
  4. **`TEST-13`:** `34-fassungen.js:231-232,249-273` erlaubt `art === 'htmldossier'` (auch mit `seiten: []`) und bereinigt `d.html` über `LW.htmlDossier.bereinige`.
  5. **`SONST-Q21` / `IDEE-Q03`:** Fehlende Medien beim Speichern/Übernehmen ehrlich zählen und melden (statt stillem `catch`).
- **Ja/Nein-Prüfkriterien:**
  - [ ] Projektdatei mit Muster-Bild (PNG), Story-Bild und Lernpfad-SVG speichern, `localStorage` komplett leeren, Projektdatei neu laden → alle 3 Medien sind unter neuen IDs sichtbar (`SONST-Q03`, `BUG-05`).
  - [ ] «Original 1:1» (`htmldossier`) als Projektdatei speichern und erfolgreich wieder öffnen (`TEST-13`).
  - [ ] Projektdatei >40 MB erzeugt beim Speichern eine klare Warnung statt still unlesbarer Datei (`SONST-Q08`).

---

### Paket `F1` — Bildwerkzeuge & zentrales Feldregister (`P1`, inkl. `IDEE-Q08`)
- **Funde:** `BUG-10` (hoch), `SONST-Q04` (hoch), `IDEE-Q08` (`LW.felder`)
- **Aufwand:** klein bis mittel *(belegt für Regel 3: leichtgewichtiges Register + Eintrag der Kern-/Modulfelder + Umstellung in `60-bilder.js`)*
- **Abhängigkeiten:** nach `T1` (keine gemeinsamen Dateien mit `K2` oder `U1a`; kleine Schnittstelle in `00-kern.js` nach `K1`)
- **Betroffene Dateien:** `ziel/src/js/00-kern.js`, `ziel/src/js/60-bilder.js`, `ziel/src/js/13c-rahmenstil.js`, `ziel/src/js/13e-umfluss.js`, `ziel/src/js/13f-ebenen.js`, `ziel/src/js/13i-anker.js`, `ziel/src/js/13i-objektformate.js`, `ziel/src/js/67b-muster.js`
- **Ziel:**
  1. **`LW.felder`** (`registriereRahmen(namen)`, `registriereBlock(namen)`, `bekanntRahmen()`, `bekanntBlock()`) im Kern bereitstellen; Module melden ihre Standardfelder (`stil`, `einpassen`, `bildlage`, `umfluss`, `umflussAbstand`, `ebene`, `verborgen`, `gruppe`, `gesperrt`, `spiegelH`, `spiegelV`, `anker`, `objektformat`, `name`, `vonMuster`, `eigen`, `geloest`; Block: `umbruch`, `davor`).
  2. `60-bilder.js:11-17` liest aus `LW.felder` (bzw. sperrt nur echte fremde Grafiktypen wie `diagramm`, `formel`, `schaubild`, `mermaid`, `symbol`).
- **Ja/Nein-Prüfkriterien:**
  - [ ] Freies Bild mit Textumfluss, Rahmenstil, Spiegelung oder auf Musterseite: Zuschneiden, Drehen, Ersetzen, Rechtsklick und Doppelklick funktionieren (`BUG-10`, `SONST-Q04`).
  - [ ] Bildblock mit `umbruch: true` (z. B. nach Word-Import): alle Bildwerkzeuge funktionieren (`SONST-Q04`).
  - [ ] Diagramm/Formel/Schaubild/Mermaid bleiben korrekt geschützt (keine falsche Freigabe für Bildzuschnitt).

---

### Paket `F2` — Editor-Kernfunktionen: Zählen, Bild-Paste/Drop, Google-Docs-Paste, Ausfüllfelder-Menü, Handzettel & Mermaid (`P1`)
- **Funde:** `BUG-12`/`NEU-02` (hoch), `SONST-Q05` (hoch), `UX-08` (hoch), `SONST-Q06` (hoch), `SONST-Q16`, `SONST-Q17`, `BUG-08` (hoch), `BUG-16` (hoch), `BUG-03` (hoch), `BUG-17` (hoch)
- **Aufwand:** mittel
- **Abhängigkeiten:** nach `K1` (berührt `10-editor.js`, `00-kern.js`)
- **Betroffene Dateien:** `ziel/src/js/33-zaehlen.js`, `ziel/src/js/10-editor.js`, `ziel/src/js/00-kern.js`, `ziel/src/js/14c-band-daten.js`, `ziel/src/js/76-handzettel.js`, `ziel/src/js/84b-mermaid.js`, `ziel/src/js/43-pdfwerkstatt-renderer.js`, `ziel/src/js/98b-material.js` (ggf. `ziel/original/lib/mermaid.min.js` + `ziel/src/rest/90-ende.html`)
- **Ziel:**
  1. **`BUG-12`/`NEU-02`:** Selektor in `33-zaehlen.js:61` schliesst `.lw-master` und `.lw-fortsetzung` aus → geteilte Absätze werden einfach gezählt (2400 statt 4800), Master-Text nicht mitgezählt.
  2. **`SONST-Q05` & `UX-08`:** `10-editor.js:1080-1088` verarbeitet Bilder aus `clipboardData.items`/`getAsFile` via `LW.medien.ausBlob` / `fuegeEin`, und `#lw-seiten` akzeptiert echte Bilddateien bei `drop` (statt stillem `preventDefault()`).
  3. **`SONST-Q06`, `SONST-Q16`, `SONST-Q17`:** `absaetzeAusHtml` erkennt Google-Docs-Hülle (`<b style="font-weight:normal" id="docs-internal-guid-...">`) und Block-Tags in tieferer Ebene; eingefügte Absätze erben nicht pauschal `u1`; Tabellenzellen aus Excel/Web werden getrennt statt verklebt («NameNote»).
  4. **`BUG-08`:** `menuFelder()` in `14c-band-daten.js:145-161` auf die 4 realen Befehle aus `36-felder.js` (`text`, `mehrzeilig`, `ankreuz`, `auswahl`) angleichen.
  5. **`BUG-16`:** `76-handzettel.js` nutzt `LW.pdf.schrift` statt `fetch('schriften/InterVariable.woff2')` (135 Z. duplizierter WOFF2-Code weg) → läuft auch ohne `schriften/`-Ordner.
  6. **`BUG-03` (nur reparieren):** `mermaid.min.js` sauber bereitstellen (ohne Ordner lauffähig, falls Grössenzuwachs akzeptabel, sonst klarer Hinweis + `original/lib/mermaid.min.js` — im PR beziffern).
  7. **`BUG-17`:** `43-pdfwerkstatt-renderer.js` zeigt bei fehlendem `lib/pdfjs-*.min.js` einen verständlichen Hinweis statt stillem Rückfall (und nutzt `LW.holeDatei`, falls eingebettet).
- **Ja/Nein-Prüfkriterien:**
  - [ ] Textfluss mit geteiltem Absatz (2400 Wörter) + Master-Text → Statuszeile meldet exakt 2400 Wörter (`BUG-12`).
  - [ ] PNG per `⌘V` und per Drag-and-Drop auf `#lw-seiten` fügt das Bild sichtbar ein (`SONST-Q05`, `UX-08`).
  - [ ] Google-Docs-HTML-Muster ergibt normale, nicht-fette Absätze (`SONST-Q06`); Excel-Tabelle klebt nicht zusammen (`SONST-Q17`).
  - [ ] Band-Menü «Ausfüllfelder ▾» zeigt alle 4 Feldarten funktional (`BUG-08`).
  - [ ] Handzettel-Export erzeugt im gebauten `neu/index.html` ohne `schriften/`-Ordner ein gültiges PDF (`BUG-16`).
  - [ ] Mermaid-Dialog rendert ein Beispiel-Diagramm ohne 404 (`BUG-03`).

---

### Paket `F3` — Serienbrief-PDF, konsistente Lernenden-Fassung & Lernpfad-PDF (`P1`)
- **Funde:** `SONST-Q01` (hoch), `SONST-Q09`, `SONST-Q10`, `SONST-Q02` (hoch), `SEC-09`, `SEC-41`, `SEC-68`, `SEC-87`, `SONST-62`, `SONST-Q29`, `UX-10`, `SONST-03 (#8)`, `SONST-Q12`/`IDEE-Q10`, `BUG-20`/`PERF-14`
- **Aufwand:** mittel
- **Abhängigkeiten:** nach `K1` (nutzt `LW.kopieDokument`)
- **Betroffene Dateien:** `ziel/src/js/37-serie.js`, `ziel/src/js/07-dossier.js`, `ziel/src/js/56-fassung.js`, `ziel/src/js/57-bausteine.js`, `ziel/src/js/15-schau.js`, `ziel/src/js/17-panel.js`, `ziel/src/js/76-handzettel.js`, `ziel/src/js/59-lp-pdf.js`, `ziel/src/js/40-export-pdf.js`, `ziel/src/js/45-export-word.js`, `ziel/src/js/42-export-pptx.js`
- **Ziel:**
  1. **`SONST-Q01`, `Q09`, `Q10`:** Serienbrief «Als PDF» übernimmt/misst den Textfluss für alle Kopien, sodass Folgeseiten 2..N vollständig im PDF stehen; Anker-IDs (`rahmen.anker.block`) werden umgehängt.
  2. **Einheitlicher Standard «Lernende» (Auftraggeber-Entscheid Issue #16):**
     - `07-dossier.js:411-419` & `17-panel.js:519-527`: Standard-Exportfassung ist überall **`'lern'`** («Lernende»: ohne «Nur Lehrperson»-Stellen, ohne Kasten-Lösungen, ohne Notizen, ohne Kommentare). Lehrpersonenfassung («Lehrperson / Alles») wird bewusst aktiv gewählt und enthält dann konsistent *auch* Kasten-Lösungen (`SONST-Q29`).
     - Fassungswahl im Export-Panel auch anzeigen, wenn Notizen, Kommentare oder Kasten-Lösungen vorhanden sind (`UX-10`, `SONST-03 (#8)`).
     - `15-schau.js:348-349,413-414` (`SEC-41`), `76-handzettel.js:339-397` (`SEC-87`), `57-bausteine.js:343-346` (`SEC-68`) und Seitenvorlage «Lösung · Anhang» (`SONST-62`): respektieren den Standard «Lernende» zuverlässig.
  3. **`SONST-Q02`:** Word-/PPTX-Exportbericht weist bei vorhandenen Kasten-Lösungen/Fassungen klar darauf hin, dass diese beim Re-Import zu normalem Text werden (`IDEE-Q15`).
  4. **`SONST-Q12`/`IDEE-Q10`:** `LW.fassung.fuerExport` filtert temporäre `musterSeite`-Seiten zentral heraus.
  5. **`BUG-20`/`PERF-14`:** `40-export-pdf.js:1682` ruft `LW.lpPdf.einbetten` einmalig vor der Seitenschleife für alle Seiten auf (Schrift-`faceCache` und `parallel = 3` greifen; `X.letzterFehler` wird im Exportbericht gemeldet).
- **Ja/Nein-Prüfkriterien:**
  - [ ] Serienbrief «Als PDF» auf 6-Seiten-Fluss-Dokument mit 2 Zeilen → Text auf allen Seiten beider Kopien (`SONST-Q01`).
  - [ ] Standard-Export (PDF, Word, PPTX, Handzettel) und F5-Vorführung enthalten im Standard **keine** «Nur Lehrperson»-Stellen, Kasten-Lösungen, Notizen oder Kommentare; explizite Wahl «Lehrperson» enthält alles konsistent (`SEC-09/41/68/87`, `SONST-Q29`, `UX-10`).
  - [ ] Export während offener Musteransicht enthält keine `musterSeite` (`SONST-Q12`).
  - [ ] Lernpfad-PDF ruft `einbetten` einmalig auf und meldet Rasterfehler im Bericht (`BUG-20`/`PERF-14`).

---

### Paket `S1` — Sicherheit & Eingabe-Härtung (`P1`)
- **Funde:** `SEC-01` (Dokumentation/CSP-Prüfung), `SEC-03` (hoch), `SEC-04`, `SONST-02 (#8)`, `SEC-05`, `SEC-06`, `SEC-62`, `SEC-07`/`IDEE-01 (#8)`, `SEC-10`, `SEC-12`/`ARCH-03`
- **Aufwand:** mittel
- **Abhängigkeiten:** nach `F2` (gemeinsame Dateien `00-kern.js`, `10-editor.js`, `84b-mermaid.js`)
- **Betroffene Dateien:** `ziel/src/js/59-lp-zeichner.js`, `ziel/src/js/48-lp-import.js`, `ziel/src/js/00-kern.js`, `ziel/src/js/10-editor.js`, `ziel/src/js/34-fassungen.js`, `ziel/src/js/84b-mermaid.js`, `ziel/src/js/95-vorlesen.js`, `ziel/src/js/80-pruefregeln-daten.js`, `ziel/src/js/80-pruefregeln-lp.js`
- **Ziel:**
  1. **`SEC-03`:** `html_legacy`-Rendering in `59-lp-zeichner.js:125-198,655-658` auf Positivliste umstellen (oder in isoliertem Container ohne `<style>`-Durchbruch) und `lp`-Blöcke auch beim Projekt-Import (`34-fassungen.js:269-273`) säubern.
  2. **`SEC-04` & `SONST-02 (#8)`:** `48-lp-import.js:396-412` prüft/escaped Attributwerte des Wurzel-`<svg>` UND filtert Attribute aller SVG-Kindelemente auf Positivliste.
  3. **`SEC-05`:** `LW.saeubern` (`00-kern.js:190-192`) erlaubt nur eine explizite Positivliste interner `data-*`-Attribute (und sichert `setAttribute` per `try/catch`).
  4. **`SEC-06` & `SEC-62`:** Zentrale ID-Validierung beim Laden fremder Projektdateien (`/^[\w-]{1,64}$/`, keine `lw-*`-DOM-Kollisionen, keine Prototyp-Namen) + `CSS.escape` in `10-editor.js:811`.
  5. **`SEC-07` (`IDEE-01 (#8)`):** Mermaid-Vorschau in `84b-mermaid.js:432-436` als `<img src="data:image/svg+xml;…">` statt lebendigem `document.importNode(svg)` rendern.
  6. **`SEC-10`:** `95-vorlesen.js:52-68` bevorzugt/filtert standardmässig `v.localService === true` (oder kennzeichnet Netzstimmen deutlich und wählt sie nie als Standard).
  7. **`SEC-12`/`ARCH-03`:** Die 3 `/Users/davidbasic/…`-Pfade aus `80-pruefregeln-daten.js:11` und `80-pruefregeln-lp.js:21,33` entfernen.
- **Ja/Nein-Prüfkriterien:**
  - [ ] Präparierte Projektdatei mit `<img onerror=…>` in `html_legacy`, `"`-Ausbruch in SVG-Attribut, ungültigem `data-"`-Attribut und manipulierte `id: "lw-dialoge"` löst weder JS-Ausführung noch Absturz noch Dialog-Verdeckung aus (`SEC-03..06`, `SEC-62`).
  - [ ] Mermaid-Vorschau zeigt `<img>` statt Inline-`<svg>` (`SEC-07`).
  - [ ] `git grep "/Users/davidbasic" ziel/src/` liefert **0 Treffer** (`SEC-12`).
  - [ ] Vorlesen wählt bei verfügbaren lokalen Stimmen nie eine `localService === false`-Stimme als Standard (`SEC-10`).

---

### Paket `P1` — Performance: Lernpfad-Dossier (`PERF-20`, `PERF-21`), DOM & Glas (`P1`)
- **Funde:** `PERF-21` (hoch, gemessen), `PERF-20` (hoch, gemessen), `PERF-01`/`02`/`03`, `PERF-07`/`ARCH-04`, `BUG-15`, `BUG-22`/`PERF-19`, `PERF-11`/`SONST-05 (#8)`, `BUG-25`/`PERF-05`, `PERF-12`, `IDEE-07 (#16)` (optionaler Messhaken)
- **Aufwand:** mittel
- **Abhängigkeiten:** nach `F2` / `S1` (gemeinsame Dateien `00-kern.js`, `10-editor.js`, `16-rahmen.js`)
- **Betroffene Dateien:** `ziel/src/js/10-editor.js`, `ziel/src/js/10d-fluss.js`, `ziel/src/js/14d-band-zeichner.js`, `ziel/src/js/00-kern.js`, `ziel/src/js/03-glas.js`, `ziel/src/css/00-werte.css`, `ziel/src/js/12c-nummerierung.js`, `ziel/src/js/13g-hilfslinien.js`, `ziel/src/js/16-rahmen.js`, `ziel/src/js/19b-statusleiste.js`, `ziel/src/js/72-uebergaenge.js`, `ziel/src/js/73-animationen.js`, `ziel/src/js/77-aufnahme.js`, `ziel/src/js/97-schutz.js`, `ziel/src/js/81-stilsuche.js`, `ziel/src/js/44-import-word.js`
- **Ziel:**
  1. **`PERF-21` (grösster Hebel, 70 % der Tippzeit im 162-Seiten-Dossier):**
     - `E.auswahl()` (`10-editor.js:366-378`) je Auswahländerung **einmal** berechnen und cachen (Invalidierung bei `selectionchange`/`doc-geaendert`), statt für jeden einzelnen Bandbefehl neu zu rechnen; darin nur vom Start- bis Endblock gehen statt über alle Kinder mit `intersectsNode`.
     - `14d-band-zeichner.js:664` (`aktualisiere`) beim schnellen Tippen gebündelt/verzögert auffrischen.
  2. **`PERF-20` (zweiter Haupthebel):**
     - `10d-fluss.js:163,338` (`F.verteile`/`messe`): Verteilung beim Tippen bündeln/entprellen, früh abbrechen sobald ein Folgerahmen unverändert endet, Messkopien wiederverwenden statt je Rahmen neu anzulegen.
  3. **`PERF-03`:** `--lx`/`--ly` in `00-werte.css` mit `@property` (`inherits: false`) registrieren, damit Mauslicht keinen Teilbaum-Recalc im gesamten Dokument auslöst.
  4. **`PERF-11` / `SONST-05 (#8)`:** `12c-nummerierung.js:164` nur bei `d && d.nummerierungen` ausführen und nicht O(Seiten²) pro Seite.
  5. **`PERF-07` / `ARCH-04` / `BUG-15` / `BUG-22`:** `LW.an` gibt Abmeldefunktion zurück (fixt Leaks in `81-stilsuche.js:274` und `44-import-word.js:1334`); `13g-hilfslinien.js:175` nicht doppelt zeichnen; `LW.seite` (`00-kern.js:260`) über Index/Cache; die 4–5 `MutationObserver` auf `#lw-seiten` bündeln.
  6. **`BUG-25` / `PERF-05`:** `16-rahmen.js:597` (`zeichnePfad`) nur bei Titeländerung; `19b-statusleiste.js:29-76` baut Ansichtsknöpfe nicht bei jedem Tastendruck neu.
- **Ja/Nein-Prüfkriterien:**
  - [ ] `ziel/tests/abnahme-a/tippen-gross.js` (50-Seiten-Fluss mit HTML-Auszeichnung, 3 Läufe Median): **vor `P1` nachweislich rot (> 100 ms/Zeichen)**, **nach `P1` grün (≤ 50 ms/Zeichen oder ≥ 70 % schneller)** (`PERF-20`, `PERF-21`); Nachmessung durch A am 162-Seiten-Dossier im Review #14.
  - [ ] `E.auswahl`-Zähler bei einem Tastendruck mit aktivem Band = 1 statt >30 (`PERF-21`).
  - [ ] Stilsuche 10× öffnen/schliessen → Listener-Zahl in `LW.an` bleibt konstant (`BUG-15`).
  - [ ] Fokus auf Statusleisten-Knopf bleibt beim Tippen/Auswahlwechsel erhalten (`BUG-25`).

---

### Paket `U1a` — Lernpfad-HTML: 1-Klick-Start «Frei gestalten» (`P1`, vorgezogen aus `UX-01`)
- **Funde:** `UX-01` (vorgezogener Teil gemäss Auftraggeber-Entscheid Issue #16)
- **Aufwand:** klein
- **Abhängigkeiten:** nach `T1` (kann **vollständig parallel** zu `K1`, `K2`, `F1`, `F2`, `F3`, `P1` laufen — berührt exklusiv `48-import-html.js`!)
- **Betroffene Dateien:** `ziel/src/js/48-import-html.js` (ca. Zeilen 719–760)
- **Ziel:**
  1. Beim Übernehmen eines Lernpfad-HTML startet das Werkzeug **ohne 5-Knöpfe-Dialog direkt mit «Frei gestalten»** (falls `LW.lpFrei` verfügbar).
  2. In der Bestätigungs-Meldung (Toast) nach der Übernahme steht ein klarer Knopf **«Anders übernehmen …»**, über den die drei anderen Modi («Bearbeitbar übernehmen», «Original 1:1», «In Bausteine umwandeln») weiterhin ohne Funktionsverlust für dieselbe Datei wählbar sind.
  3. **Kosten:** **Kein Funktionsverlust**; alle 4 Modi bleiben vollständig erhalten.
- **Ja/Nein-Prüfkriterien:**
  - [ ] Lernpfad-HTML über «Datei übernehmen» wählen → öffnet direkt als «Frei gestalten» ohne Zwischendialog.
  - [ ] Klick auf «Anders übernehmen …» im Toast bietet die drei übrigen Modi an und übernimmt die Datei im gewählten Modus.

---

## 4. Datei- und Abhängigkeits-Konflikt-Matrix (für Etappe 4)

Pakete **ohne gemeinsame Dateien** dürfen von C parallel auf getrennten Branches bearbeitet werden; Pakete mit gemeinsamen Dateien laufen nacheinander (nach Merge & Rebase).

### Ausführungsplan in Wellen (konfliktfrei)

| Welle | Pakete | Parallel möglich? | Begründung |
|---|---|---|---|
| **Welle 0** | **`T1`** | allein (Fundament) | Richtet `ziel/tests/` und `pruefen.sh` für alle Folgepakete ein |
| **Welle 1** | **`K1`** · **`K2`** · **`U1a`** | **ja (3 parallel)** | `K1`, `K2` und `U1a` haben **0 gemeinsame Dateien**! *(Einzige Schnittstelle: `06-modell.js` liegt exklusiv bei `K2`.)* |
| **Welle 2** | **`F1`** · **`F3`** | **ja (2 parallel)** | `F1` (`00-kern`, `60-bilder`, `13*`, `67b`) und `F3` (`37-serie`, `07-dossier`, `56-fassung`, `57-bausteine`, `15-schau`, `17-panel`, `59-lp-pdf`, `40/42/45-export`, `76-handzettel`) haben **0 gemeinsame Dateien**! |
| **Welle 3** | **`F2`** | allein | Berührt `00-kern.js`, `10-editor.js`, `76-handzettel.js`, `84b-mermaid.js` (nach `K1`, `F1`, `F3`) |
| **Welle 4** | **`S1`** | allein | Berührt `00-kern.js`, `10-editor.js`, `34-fassungen.js`, `84b-mermaid.js` (nach `K2`, `F2`) |
| **Welle 5** | **`P1`** | allein | Berührt `00-kern.js`, `10-editor.js`, `10d-fluss.js`, `16-rahmen.js` (nach `K1`, `F2`, `S1`, Abschlussmessung auf sauberem Endstand!) |

### Dateikonflikte im Überblick (nur geteilte Dateien)

| Datei | Berührt von Paketen |
|---|---|
| `00-kern.js` | `K1` → `F1` → `F2` → `S1` → `P1` |
| `10-editor.js` | `K1` → `F2` → `S1` → `P1` |
| `34-fassungen.js` | `K2` → `S1` |
| `16-rahmen.js` | `K1` → `P1` |
| `57-bausteine.js` | `K1` → `F3` |
| `76-handzettel.js` | `F3` → `F2` |
| `84b-mermaid.js` | `F2` → `S1` |

*(Alle übrigen Dateien gehören exklusiv zu genau einem Paket.)*

---

## 5. Offene `unklar`-Funde & Parkliste (Runde 2 / Später)

### Offene `unklar`-Funde (gemäss Plan Abschnitt 5)
1. **`TEST-14` (`LW.migriereSchritt`):** `v: 2`-Start ist Design, Backup vor Migration existiert (`04-ablage.js:330-364`), `LW.MIGRATIONEN` ist leer. In Runde 1 kein Umbau; in Runde 2 / `W1` bei Bedarf klären.
2. **`SONST-Q07` (App-Hülle):** Laut Nutzer-Test warnt die Desktop-App bereits beim Schliessen während «Speichert …» (nicht gemessen). Browser-Teil wird in `K1` behoben; App-Teil bleibt unangetastet.
3. **`SEC-01` (Host-CSP):** Ob die Claude-Artifacts-Laufzeit eine eigene CSP setzt, ist statisch nicht prüfbar. In `S1` werden die konkreten Eingabe-/XSS-Einfallstore (`SEC-03..07`) unabhängig davon geschlossen.
4. **Performance von «Frei gestalten» bei 162-Seiten-Dossier (`U1a`):** Noch nicht gemessen (Hinweis von A). Nach `P1` und `U1a` bei Bedarf in Runde 2 nachmessen.

### Geplante Runde 2 (nach Abschluss von Runde 1, nicht Teil dieser Freigabe)
- **`U1` (Rest):** PDF-Werkstatt-Brücke ins Dokument (`UX-02`), einheitlicher Datei-Eingang + Bibliothek-Drag-&-Drop (`IDEE-03`), `htmldossier` in Bibliothek-Gruppierung (`BUG-18`), Duplikat in «Neues Dokument» (`UX-11`).
- **`U2`:** Verbundene Tabellen (`UX-09`), Inline-Kästen/Formen (`UX-12`), Zeichenvorlagen in `17c` (`SOLL-07`), CSS-Überlauf/Kollisionen/C11 (`UX-06`, `UX-07`, `SOLL-04`, `SOLL-05`).
- **`U3`:** Grosses Vault-Overlay mit Markdown-Vorschau & `V.mdZuBloecken` (`UX-03`), klare Baustein-Begriffe (`UX-04`), rechte Leiste (`SOLL-03`).
- **`U4`:** Claude-Konnektor ausbauen (`SOLL-01`, `UX-14`, `IDEE-01`, `IDEE-02`).
- **`A1`:** Barrierefreiheit (`SONST-Q30..32`, `IDEE-Q11/12`, `BUG-13`), Wörterliste (`SOLL-06` Teil «noch gespielt», `SOLL-08`), toter Code `97-schutz.js` (`BUG-14`).

### Liste für später
- **`W1`:** `OBERFLAECHE-SPEZIFIKATION.md` nachführen (`SOLL-02`/`09`), toter `#lw-schiene`-Code (`ARCH-08`), `bauen-einbetten.py` (`ARCH-06`), `SOLL-06` (568 englische DesignCraft-Befehle bleiben), `UX-15` (Zeitformat), übrige niedrige Funde (`SEC-21..89` ohne Fassung/ID, `BUG-18..35`, `SONST-Q34..Q44`).
- **Optionale Ideen (`IDEE-`):** `IDEE-04`, `IDEE-06`, `IDEE-07` (nur auf ausdrücklichen Wunsch), `IDEE-Q01`, `IDEE-Q02`, `IDEE-Q04`, `IDEE-Q13`, `IDEE-Q14`, `IDEE-Q16`.

---

## 6. Pflichtabschnitte (Plan v2, Abschnitt 1b)

### Was mir ausserdem aufgefallen ist
- `SONST-S01`: Die 42 bereits von A übernommenen Tests unter `ziel/tests/privat/` (auf `claude/quirky-cannon-tbkewm`) verkürzen Paket `T1` erheblich und geben C sofort eine echte Regressions-Absicherung für alle 9 Pakete.
- `SONST-S02`: Durch die Wellen-Aufteilung (`Welle 1: K1 + K2 + U1a`, `Welle 2: F1 + F3`) kann C fünf der neun Pakete sauber parallel ohne Dateikonflikte umsetzen.

### Was ich nicht geprüft habe und warum
- **Laufzeit der 42 Privat-Tests auf meinem Mac:** Nicht ausgeführt (rein lesende Spezifikations-Erstellung; A hat 42/42 grün auf `claude/quirky-cannon-tbkewm` gemessen).
- **Dateigrösse von `mermaid.min.js` bei Einbettung (`F2` / `BUG-03`):** Die Datei liegt noch nicht im Repo, daher kann die genaue Byte-Zunahme für `neu/index.html` erst in Paket `F2` gemessen werden.

### Was ich für unklar halte
- **Mermaid-Einbettung vs. Nebendatei (`F2` / `BUG-03`):** `mermaid.min.js` ist typischerweise 1,5–2,5 MB gross. Da der Auftraggeber nicht weiss, ob `lib/` neben `index.html` liegt, sollte C in Paket `F2` prüfen, ob `mermaid.min.js` das 16-MiB-Artefakt-Limit (`MATERIAL-REGELN.md:21`, heute 11,46 MB) einhält — falls ja, einbetten und Grössenzuwachs im PR ausweisen; falls nein, vorab kurz rückfragen.
- **Laufzeit von «Frei gestalten» auf dem 162-Seiten-Dossier (`U1a`):** Noch nicht gemessen (Hinweis von A). Sollte in Etappe 4 bei der Verifikation von `U1a` oder in Runde 2 beobachtet werden.
