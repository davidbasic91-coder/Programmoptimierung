# Etappe 3 (#10): Priorisierung und Paketschnitt (Orchestrator B)

Stand: 9.12.2026 | Branch: `gemini/etappe-3-spec` | Grundlage: alle gegengeprüften Funde aus Etappe 2 (`docs/etappe-2-funde-a.md` + `docs/etappe-2-gegenpruefung-a.md`, `docs/etappe-2-funde-b.md` + `docs/etappe-2-gegenpruefung-b.md`, `docs/etappe-2-querschnitt-c.md` inkl. B-Gegenprüfung) sowie `docs/antworten-nutzer.md`.

---

## 1. Datenbasis, Aussortiertes und Zusammengelegtes

- **Bestätigte Funde aus 3 Quellen:**
  - **A (#4, #5, #16) nach #8:** 57 bestätigt (inkl. `SONST-01 (#4)`), 1 verworfen (`PERF-04`), 1 unklar (`TEST-14`).
  - **B (#6, #7, #17) nach #9:** `BUG-01` kritisch bestätigt (gemessen), `NEU-01` und `NEU-02`/`BUG-12` neu gemessen, grosse Mehrheit bestätigt (bei `ARCH`/`UX`/`SOLL` teils eine Stufe niedriger). **Verworfen / überholt und nicht in Paketen:** `BUG-02` (Lösungs-Leak widerlegt; Rest ist `NEU-01`), `BUG-09` (`nacheinander` serialisiert bereits), `BUG-11`, `BUG-21`, `BUG-28`, `SONST-05` (`71-referent`), `UX-12` Teil «keine Foliennummern» (existieren bereits), `UX-13` (überholt).
  - **C (#18 Querschnitt) nach B-Gegenprüfung:** Alle 8 hohen Funde (`SONST-Q01` bis `SONST-Q08`) + `NEU-01` bestätigt; dazu `SONST-Q09` bis `SONST-Q44` und 17 `IDEE-Q01..Q17`.
- **Zusammengelegte Doppelungen:**
  - `TEST-17` = `BUG-07` (Bausteine-Sammlung)
  - `BUG-22` = `PERF-19` (`fluss-fertig`-Listener-Leak)
  - `BUG-20` = `PERF-14` (`59-lp-pdf.js` `faceCache` & Parallelität)
  - `ARCH-04` = `PERF-07` (`MutationObserver` auf `#lw-seiten`)
  - `ARCH-03` = `SEC-12` (`/Users/davidbasic/…` im Code)
  - `BUG-33` = `SEC-14` (`pruefen.sh` `/tmp`-Pfad & `src-original`)
  - `ARCH-13` = `TEST-24` (`REIHENFOLGE.json`-Abgleich)
  - `ARCH-12` = `TEST-16` (`LW.befehlAktiv` fail-open)
  - `SONST-01 (#4)` + `SONST-01 (#8)` = `SONST-Q03` (Projektdatei-Medien)
  - `BUG-10` + `SONST-Q04` = Feldregister (`IDEE-Q08`)
  - `UX-08` + `SONST-Q05` (Bild per Drag-and-Drop / `⌘V`)

---

## 2. Priorisierte Arbeitspakete (Entwurf für `SPEC.md`)

**Prioritätsstufen:**
- **P0 (Sofort / Fundament):** Tests als Sicherheitsnetz, Abstürze, Datenverlust.
- **P1 (Hoch):** Kaputte Kernfunktionen, Sicherheit, Hauptursachen für Langsamkeit.
- **P2 (Mittel):** Zentrale Nutzer-Schmerzpunkte (Einfüge-Buttons, Nachbearbeitbarkeit, Vault, Claude-Konnektor, Barrierefreiheit).
- **P3 (Niedrig / Optional):** Architektur-Aufräumen, Feinschliff und frei wählbare Erweiterungsideen (`IDEE-`).

### P0 — Fundament, Abstürze & Datenverlust

| Paket | Priorität | Enthaltene Funde | Ziel & Nutzen | Hauptdateien | Aufwand |
|---|---|---|---|---|---|
| **T1: Testgerüst & Rauchtests** | **P0** | `TEST-01`, `TEST-03`, `TEST-04`, `TEST-05`, `TEST-06`, `TEST-07`, `TEST-10`, `TEST-22`, `TEST-24`, `BUG-33`/`SEC-14`, `IDEE-Q09` | Playwright unter `ziel/tests/` (vorab freigegeben), echte Pass/Fail-Tests für Start, Speichern/Laden, Undo, Export, `pruefen.sh` reparieren (`mktemp`, `REIHENFOLGE.json`-Check, kein kaputtes `diff src-original`). **Voraussetzung für sichere Umbauten in Etappe 4.** | `ziel/tests/*`, `ziel/pruefen.sh`, `ziel/bauen.py` | mittel |
| **K1: Abstürze & Datenverlust Kern** | **P0** | `BUG-01` (krit.), `NEU-01` (hoch), `IDEE-Q07` (`LW.kopieDokument`), `BUG-04` (hoch), `BUG-06` (hoch), `SONST-Q07` (hoch), `TEST-17`/`BUG-07` (hoch) | Zentrale tiefe Dokumentkopie (`LW.kopieDokument`) behebt `BUG-01` (0-Seiten-Crash bei Objektformat+Story) und `NEU-01` (Präsentations-PDF-Crash); Konto→Datei-Übernahme kopiert `bausteine`, `autotext`, `eigene-woerter`, `sonderzeichen`, `vorlesen`; `probeVerbinden` sperrt/prüft vor Undo; `beforeunload` warnt auch bei `speichert`; `57-bausteine.js` überschreibt bei `SyntaxError` nicht still & `sammlungSpeichern` nutzt Generationen. | `06c-kaskade.js`, `06b-story.js`, `10-editor.js`, `59-kasten.js`, `04-ablage.js`, `03-ablage-datei.js`, `16-rahmen.js`, `57-bausteine.js` | mittel |
| **K2: Projektdatei-Medien & Roundtrip** | **P0** | `SONST-Q03` (krit.), `SONST-Q08` (hoch), `TEST-13` (hoch), `BUG-05`, `SONST-Q21`, `IDEE-Q03` | `medienAblegen` schreibt Medien-IDs auch für `doc.muster`, `doc.lernpfad.medien`, `doc.stories` und `master.posterId` um; Typfilter erlaubt SVG/GIF/WebP; Grössenwarnung beim Speichern >40/54 MB; `htmldossier` sauber behandeln (öffnen oder sperren — Rückfrage!); Übernahme-Bericht («X Bilder übernommen, Y fehlen»). | `34-fassungen.js`, `06-modell.js`, `08-medien.js` | mittel |

### P1 — Kernfunktionen, Sicherheit & Geschwindigkeit

| Paket | Priorität | Enthaltene Funde | Ziel & Nutzen | Hauptdateien | Aufwand |
|---|---|---|---|---|---|
| **F1: Bildwerkzeuge & Feldregister** | **P1** | `BUG-10` (hoch), `SONST-Q04` (hoch), `IDEE-Q08` (`LW.felder`) | Zentrales Feldregister statt brüchiger `RAHMEN_BEKANNT`/`BLOCK_BEKANNT`-Whitelist: Bilder bleiben nach Word-Import, Seitenumbruch, Textumfluss, Rahmenstil, Ebene, Spiegelung oder Muster voll bearbeitbar. | `00-kern.js` (oder kleines Modul), `60-bilder.js`, `67b-muster.js`, `13c/e/f/i-*.js` | klein–mittel |
| **F2: Editor, Einfügen, Zählen & Handzettel** | **P1** | `BUG-12`/`NEU-02` (hoch), `SONST-Q05` (hoch), `UX-08` (hoch), `SONST-Q06` (hoch), `SONST-Q16`/`Q17`, `IDEE-Q06`, `BUG-08` (hoch), `BUG-16` (hoch), `BUG-03` (hoch) | Wortzählung zählt geteilte Absätze einfach & schliesst Master aus; Bilder per `⌘V` und Drag-and-Drop einfügen; Google-Docs-/Excel-Paste sauber trennen; Band-Menü «Ausfüllfelder» zeigt alle 4 echten Feldarten; `76-handzettel.js` nutzt `LW.pdf.schrift` (Handzettel funktioniert wieder im Build); `lib/mermaid.min.js`-Status klären (Rückfrage!). | `33-zaehlen.js`, `10-editor.js`, `00-kern.js`, `14c-band-daten.js`, `76-handzettel.js`, `84b-mermaid.js`, `98b-material.js` | mittel |
| **F3: Serienbrief, Exporte & Fassungen** | **P1** | `SONST-Q01` (hoch), `SONST-Q09`/`Q10`, `SONST-Q02` (hoch), `SEC-09`, `SONST-Q29`, `UX-10`, `SONST-03 (#8)`, `SONST-Q12`/`IDEE-Q10`, `BUG-20`/`PERF-14` | Serienbrief «Als PDF» verliert keine Folgeseiten bei Textfluss; einheitliche Fassungslogik («Lernende» vs. «Lehrperson» inkl. Kasten-Lösungen, Notizen, Kommentare — Rückfrage!); `musterSeite` im Exportfilter ausblenden; `59-lp-pdf.js` cacht Schriften einmal pro Exportlauf (`faceCache` + `parallel = 3`); Warnung bei Word-/PPTX-Rundreise (`IDEE-Q15`). | `37-serie.js`, `07-dossier.js`, `56-fassung.js`, `17-panel.js`, `59-lp-pdf.js`, `40-export-pdf.js`, `45-export-word.js`, `42-export-pptx.js` | mittel |
| **S1: Sicherheit & Datenschutz** | **P1** | `SEC-01`, `SEC-03` (hoch), `SEC-04`, `SONST-02 (#8)`, `SEC-05`, `SEC-06`, `SEC-07`/`IDEE-01 (#8)`, `SEC-10`, `SEC-12`/`ARCH-03` | Lernpfad-Rohblöcke härten (Positivliste/Isolierung) + SVG-Attribut-Escaping inkl. Kindelemente; `LW.saeubern` erlaubt nur sichere `data-*` + `try/catch`; `CSS.escape` für IDs; Mermaid-Vorschau als `<img>`; Vorlesen filtert/kennzeichnet Netzstimmen (`localService`); persönliche `/Users/davidbasic/…`-Pfade entfernen. | `59-lp-zeichner.js`, `48-lp-import.js`, `00-kern.js`, `10-editor.js`, `84b-mermaid.js`, `95-vorlesen.js`, `80-pruefregeln-*.js` | mittel |
| **P1: Performance & Reaktionszeit** | **P1** | `PERF-01`/`02`/`03`, `IDEE-07 (#16)` (Messhaken), `PERF-07`/`ARCH-04`, `BUG-15`/`22`/`PERF-19`, `PERF-11`/`SONST-05 (#8)`, `BUG-25`/`PERF-05`, `PERF-08`/`09`/`10`/`12`/`13` | `--lx`/`--ly` mit `inherits: false` (verhindert Teilbaum-Recalc im Dokument), Glas-Option/Messhaken für Mac-Diagnose; `LW.an` gibt Abmeldefunktion zurück (stoppt Listener-Leaks in `81-stilsuche`, `44-import-word`); 4–5 `MutationObserver` auf `#lw-seiten` bündeln; `12c-nummerierung.js:164` nur bei `doc.nummerierungen` (O(Seiten²) weg); kein Pfad-/Statusleisten-DOM-Neubau je Tastendruck; `LW.seite` Map-Lookup. | `00-kern.js`, `00-werte.css`, `03-glas.js`, `05-glas.css`, `12c-nummerierung.js`, `13g-hilfslinien.js`, `16-rahmen.js`, `19b-statusleiste.js`, `72/73/77/97-*.js`, `81-stilsuche.js`, `44-import-word.js` | mittel |

### P2 — Bedienung, Nachbearbeitbarkeit, Vault, Claude & Barrierefreiheit

| Paket | Priorität | Enthaltene Funde | Ziel & Nutzen | Hauptdateien | Aufwand |
|---|---|---|---|---|---|
| **U1: Dokumenten-Import vereinfachen** | **P2** | `UX-01` (hoch), `UX-02`, `UX-11`, `BUG-18`, `IDEE-03` | 5-Knöpfe-Dialog vereinfachen + Standard merken («Für weitere Dossiers merken» + Toast «Anders übernehmen …», 0 Funktionsverlust); einheitlicher «Datei übernehmen»-Eingang + Drag-&-Drop in der Bibliothek (`.docx`, `.pptx`, `.html`, `.pdf`, Projektdatei); PDF-Werkstatt-Brücke («Text als Dokument» / «Seite als Bild»); `htmldossier` in Bibliothek-Gruppierung sichtbar; Duplikat in «Neues Dokument» aufräumen. *(Rückfrage zu Standard-Modus!)* | `48-import-html.js`, `16-rahmen.js`, `41-bibliothek-plus.js`, `43-pdfwerkstatt.js` | mittel |
| **U2: Nachbearbeitbarkeit & UI-Politur** | **P2** | `UX-09` (hoch), `UX-12`, `SOLL-07`, `UX-06`, `UX-07`, `SOLL-04`, `SOLL-05`, `UX-18`, `IDEE-05` | Tabellen mit verbundenen Zellen (Zeilen/Spalten bearbeiten); Inline-Bearbeitung in Kästen & Formen + Formen im Eigenschaften-Panel; Zeichenvorlagen in `17c`; Button-Überlauf «Mit Vorschau wählen …» & CSS-Kollisionen (`.lw-fv-liste`, `.lw-vp-vorschau`) + C11 (Schrift ≥ 12 px, Klickziele ≥ 24 px) + `41-seitengestalt.css` Tokens + `99b-kontrast.css` ans Ende. | `30-tabellen.js`, `59-kasten.js`, `62-formen.js`, `17c-bereich-formatvorlagen.js`, `17-panel.js`, `20-teile.css`, `31b-band-office.css`, `34d/72/31/68b/41/99b-*.css`, `REIHENFOLGE.json` | mittel–gross |
| **U3: Vault-Bausteine & rechte Leiste** | **P2** | `UX-03`, `UX-04`, `SOLL-03` | Vault bekommt «Gross öffnen»-Overlay (~900 px) mit echter gerenderter Markdown-Vorschau + strukturerhaltendem Einfügen (`V.mdZuBloecken`: echte Überschriften, Listen, Tabellen, optional als Kasten); klare Benennung der 4 Baustein-Systeme; rechte Leiste `aria-label` & Lesbarkeit der Reiter verbessern (ohne dass der schmale Schnell-Vault verschwindet). | `31-vault-suche.js`, `31-vaults.css`, `10b-zitat-anbindung.js`, `59-kasten.js`, `57-bausteine.js`, `17b-bereiche.js`, `20-geruest.html` | mittel |
| **U4: Claude-Konnektor ausbauen** | **P2** | `SOLL-01`, `UX-14`, `IDEE-01`, `IDEE-02` | `hilfe.kontext` & `hilfe.vorschlaege` direkt im Claude-Reiter sichtbar; Ausbau über `LW.faehigkeit('sample')` um freies Auftragsfeld + 5 didaktische Ein-Klick-Vorlagen (Vereinfachen, Musterlösung, Operatoren/K-Stufe, Differenzierung, Vault+Auftrag); `hilfe.kontext` um Kästen & Tabellen erweitern; Übersetzen von 3 auf 2 Dialoge verkürzen. *(Rückfrage zu Umfang!)* | `90-hilfe-adapter.js`, `91-hilfe-auftraege.js`, `92-hilfe.js` | mittel |
| **A1: Barrierefreiheit & Konsistenz** | **P2** | `SONST-Q30`/`Q31`/`Q32`, `IDEE-Q11`, `IDEE-Q12`, `BUG-13`, `SOLL-06`, `SOLL-08`, `BUG-14` (toter Code `97-schutz.js`), `UX-16` | Editor-Semantik (`role="heading"`, `aria-hidden` an `.lw-fortsetzung`, Rahmen-/Seitennamen, `lang`), Toasts mit Knöpfen verschwinden nicht automatisch; `38-barrierefrei.js` löst Farbrollen/Basis auf; «noch gespielt» → «noch nicht verfügbar», veralteter Hilfetext `16-rahmen.js:635`, `Menuband`, `LW.fehlerText`; toter Brückenblock `97-schutz.js:434-505` weg. | `10-editor.js`, `10d-fluss.js`, `02-ui.js`, `38-barrierefrei.js`, `50-funktionen.js`, `14-band.js`, `16-rahmen.js`, `97-schutz.js` | klein–mittel |

### P3 — Wartung, Architektur & frei wählbare Erweiterungsideen (`IDEE-`)

| Paket / Idee | Priorität | Inhalt | Aufwand |
|---|---|---|---|
| **W1: Wartung & Doku** | **P3** | `OBERFLAECHE-SPEZIFIKATION.md` an aktuellen Stand anpassen (`SOLL-02`/`09`), toter `#lw-schiene`-Code weg (`ARCH-08`), `bauen-einbetten.py` / Schriften-Klärung (`ARCH-06`, `BUG-36`), verbleibende kleine Bugs (`BUG-18`–`35`, `SONST-Q34`–`Q44`). | mittel |
| **Optionale Ideen (zur Wahl)** | **Wahl** | `IDEE-04` (PDF-Seite als ausfüllbares Arbeitsblatt-Overlay), `IDEE-06` (Live-Zeitbilanz-Chip, Ein-Klick-Doppel-Export «Unterrichtspaket», Rubrik-Kasten, Schreiblinien/Karo, Lernkarten-Spalten), `IDEE-Q01` («Alles sichern / Alles zurückholen»), `IDEE-Q02` (Speicherübersicht mit Aufräumen), `IDEE-Q04` (Fassung «Stand beim Öffnen»), `IDEE-Q13` (Barrierefreier HTML-Export für Lernende), `IDEE-Q14` (Schalter «Hoher Kontrast»), `IDEE-Q16` (Komma-Zahlenfeld), `IDEE-07` (Einklappbare Werkzeugleiste — nur auf ausdrücklichen Wunsch!). | je klein–mittel |

---

## 3. Was mir ausserdem aufgefallen ist (`SONST-`, `IDEE-`)

- `SONST-P01`: Durch die Kombination der Funde von A, B und C zeigen sich **drei strukturelle Kernhebel**, die mit vergleichsweise wenig Code jeweils 4–8 Einzelbugs gleichzeitig beseitigen: (1) `LW.kopieDokument` (`IDEE-Q07`), (2) `LW.felder`-Feldregister (`IDEE-Q08`) und (3) ein gemeinsamer Medien-Durchlauf (`LW.medienIds` + `medienAblegen` für `SONST-Q03`/`BUG-05`).
- `SONST-P02`: Vor `SPEC.md` sind **genau 8 gezielte Entscheidungen des Auftraggebers** nötig (keine Wiederholung der 5 Grundfragen aus `docs/antworten-nutzer.md`). Diese stehen kompakt im Rückfragen-Issue zur schnellen Beantwortung.
- `IDEE-P01`: Die bestehenden 163 Tests aus dem privaten Repo `lernwerkzeug` (131 laufen dort durch, `TEST-02`) könnten — falls der Auftraggeber sie freigibt — Paket **T1** massiv beschleunigen.

## 4. Was ich nicht geprüft habe und warum

- **Endgültige Konflikt-Matrix auf Dateiebene und exakte Pass/Fail-Schwellen:** Diese gehören laut Plan in `docs/SPEC.md` (#11), sobald der Auftraggeber die offenen Rückfragen und seine Auswahl an Paketen/Ideen beantwortet hat.
- **Laufzeitmessung auf dem Mac des Auftraggebers:** Weder A, B noch C hatten Zugriff auf die installierte Mac-App; die Gewichtung von Paket **P1 (Performance)** hängt deshalb auch von einem kurzen Selbsttest des Auftraggebers ab («Ruhiger Modus» / «Deckende Flächen»).

## 5. Was ich für unklar halte

Alle verbleibenden Produkt- und Zielkonflikte sind in den **8 gezielten Rückfragen an den Auftraggeber** gebündelt (separates GitHub-Issue, damit alles nachvollziehbar auf GitHub steht):
1. Langsamkeit auf dem Mac (wo genau + Kurztest «Ruhiger Modus» / «Deckende Flächen»).
2. 4 HTML-Lernpfad-Modi (`UX-01`/`ARCH-02`): Welcher Modus ist dein Standard im Alltag?
3. Einzeldatei vs. Ordner-Auslieferung (`BUG-03` Mermaid, `BUG-17` PDF-Vorschau, `BUG-36` Schriften).
4. Export-Standardfassung (`SEC-09`/`SONST-Q29`): Soll «Lernende» (ohne Lösungen/Notizen/Kommentare) oder «Lehrperson» (mit allem inkl. Kasten-Lösungen) Standard sein?
5. `htmldossier` («Original 1:1») als Projektdatei (`TEST-13`): erlauben oder sperren?
6. Bewusste frühere Entscheide (`UX-05 (b)` 11 Material-Knöpfe links, `UX-15` Zeitformat `15 Min.` vs. `15 Minuten`, `SOLL-06` 568 englische DesignCraft-Befehle): unverändert lassen oder anpassen?
7. Private Original-Tests (`TEST-02`): Dürfen ausgewählte Tests aus dem privaten Repo `lernwerkzeug` nach `ziel/tests/` übernommen werden?
8. Paket- und Ideen-Auswahl: Welche Pakete (`T1`, `K1`, `K2`, `F1`–`F3`, `S1`, `P1`, `U1`–`U4`, `A1`, `W1`) und welche `IDEE-` sollen in `docs/SPEC.md` aufgenommen werden?
