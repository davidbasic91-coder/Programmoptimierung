# Spezifikation Runde 2 (`SPEC-runde-2.md`)

Stand: 9.12.2026 | Code-Stand beim Lesen: Branch `claude/quirky-cannon-tbkewm`, Commit `03fdf66` | **FREIGEGEBEN vom Auftraggeber am 9.12.2026 (im Gespräch mit A, Wortlaut «ja gebe es frei»).** Gebaut wird Runde 2 erst, wenn Runde 1 abgeschlossen ist (`F2`, `S1`, `P1` auf `main`). Das Paket `U2d` (Tabelle aus Excel einfügen) wurde am 9.12.2026 nachträglich spezifiziert und vom Auftraggeber mit «ja» in diese Spezifikation aufgenommen (Abschnitt 3). Die Fragen in Abschnitt 8 sind beantwortet (9.12.2026). B hat den Entwurf gegengeprüft (Issue #19, Kommentar 7552875354: freigabereif mit drei Präzisierungen); die drei Präzisierungen sind eingearbeitet (`U4`, `A1a`, bedingte Formulierungen in `U1c` und `U3b`).

Grundlage: `docs/SPEC.md` (Runde 1, Abschnitt 5 «Geplante Runde 2» und Aufbau von Abschnitt 3 und 4), `docs/etappe-2-funde-a.md`, `docs/etappe-3-priorisierung.md`, die Funde von B (`origin/gemini/etappe-2-funde-b`, Datei `docs/etappe-2-funde-b.md`) mit der Gegenprüfung von C (`origin/opus-c/etappe-2-review-b`, Datei `docs/etappe-2-gegenpruefung-b.md`), die Funde von C (`origin/opus-c/etappe-2-querschnitt`, Datei `docs/etappe-2-querschnitt-c.md`), `docs/antworten-nutzer.md`, `ziel/CLAUDE.md`, `ziel/soll/UMBAU-REGELN.md` und der Code unter `ziel/src/js`, `ziel/src/css`.

**Kennzeichnung (wie `ziel/CLAUDE.md`):** *gelesen* = im Code oder in der Fundedatei nachgesehen. *gemessen* = ausgeführt. *vermutet* = nicht nachgesehen. **In diesem Entwurf wurde nichts ausgeführt** (kein Bau, kein Test, kein Browser). Wo «gemessen» steht, ist es der Befund einer Quelle (C, A) und von mir nicht wiederholt.

**Zeilenangaben:** Sie gelten für den Stand `03fdf66`, also **vor Runde 1**. Mit `†` markierte Dateien verändert Runde 1 (Liste in Abschnitt 4.3). Dort stimmen die Zeilen nach Runde 1 nicht mehr. Wer ein Paket umsetzt, sucht die Stelle zuerst neu (Funktionsname steht dabei).

**Fund-Kennungen:** Alle Kennungen aus `SPEC.md` Abschnitt 5 sind in den Quellen auffindbar. Zwei Hinweise: `IDEE-01` und `IDEE-02` gibt es doppelt, als Funde von B (Claude-Konnektor, hier gemeint) und als Funde von A (#16, dort z. B. «IDEE-01 (#8)» für Mermaid in `S1`). In diesem Entwurf heisst «IDEE-01/02» immer die von B. `IDEE-05`, `UX-16` und `UX-18` stehen in `etappe-3-priorisierung.md` bei `U2` bzw. `A1`, aber nicht in `SPEC.md` Abschnitt 5. Ich habe sie nicht aufgenommen (Abschnitt 5).

---

## 1. Verbindliche Spielregeln und Umfang (Runde 2)

### Regeln, die weiter gelten (unverändert aus `SPEC.md` Abschnitt 1)
1. **Neue Funde während der Umsetzung** kommen auf die Liste für später und werden nicht mitbehoben, ausser sie sind `kritisch` oder blockieren das laufende Paket.
2. **Stellen mit dem Vermerk «Wunsch David»** bleiben unangetastet. Gelesen: Der Vermerk steht an `58-werkzeugleiste.js:150` (11 Material-Knöpfe), `58-werkzeugleiste.css:42`, `98b-material.js:2,1547`, `20-app.js:373`, `96a-warmgrau-flaechen.css:23`, `96b-warmgrau-knoepfe.css:1,36`, `99c-material.css:21`. **Kein Paket in diesem Entwurf berührt eine dieser Dateien.** Ähnliche Vermerke («Entscheid David», «M19/M20») stehen an `92-hilfe.js:510` (Claude-Hilfen als Reiter rechts, Paket `U4`), `03-glas.js:363` und `34-panel.css:77` (rechte Leiste schmal, Paket `U3b`), `48-import-html.js:719` und `35-htmldossier.js:2` (Übernahmearten, `U1c` liest sie nur). Diese Entscheide bleiben bestehen, ausser eine Antwort in Abschnitt 8 ändert das ausdrücklich.
3. **`UMBAU-REGELN.md`** gilt für alle Pakete: Wörterliste (Zeile 33: «Fassung», «Lernsituation», «Baustein», «Kasten» bleiben unverändert), keine Umbenennung von IDs, Klassen, Befehls-IDs, Speicherschlüsseln, Schrift mindestens 12 px, Klickziele mindestens 24 × 24 px, Fehler nie mit `e.message`.
4. **Nichts still weglassen** (`ziel/CLAUDE.md`, Grundregel 2): Was ein Paket aus der Oberfläche nimmt, steht im Paket und in einer Frage in Abschnitt 8. Wo die Antwort fehlt, gilt die vorsichtigere Lesart (heutiges Verhalten bleibt).

### Produktvorgaben, die für alle Pakete gelten
- **Wenige Knöpfe.** Der Auftraggeber will «einfach maximal weiterbearbeiten können» (`antworten-nutzer.md`, Punkte 2 und 5). Bei jedem UX-Paket gilt im Zweifel die einfachere Bedienung. Jedes Paket nennt unter «Ziel» die Zahl der **neuen sichtbaren Bedienelemente**. Gibt es eine einfachere Bedienung ohne Funktionsverlust, gewinnt sie.
- **Kein Funktionsverlust.** Was ein Paket vereinfacht, bleibt über einen anderen Weg erreichbar (Befehlsfeld ⌘K, Kontextmenü, Dialog). Befehls-IDs bleiben.
- **Standard ist überall die Fassung für Lernende** (Entscheid Issue #16). Wo ein Paket Inhalte aus dem Dokument weitergibt (Claude-Kontext in `U4`, Einfügen in `U3a`), gehören «Nur Lehrperson»-Stellen, Notizen, Kommentare und Kasten-Lösungen **nicht** zur Vorgabe.
- **Mermaid:** Runde 2 berührt Mermaid nicht (Runde 1, Paket `F2`, repariert es).
- **Liste für später** bleibt Liste für später (`W1`, optionale `IDEE-`, Abschnitt 5).

### Umfang Runde 2
- **Drin:** die fünf Pakete aus `SPEC.md` Abschnitt 5 (`U1` Rest, `U2`, `U3`, `U4`, `A1`), geschnitten in **elf Teilpakete** (mit `U2d`, nachträglich aufgenommen), damit mehr gleichzeitig laufen kann:

| Paket | Teilpakete | Inhalt in einem Satz |
|---|---|---|
| `U1` (Rest) | `U1b`, `U1c` | PDF-Brücke ins Dokument; ein Eingang für alle Dateien, Ziehen in die Bibliothek, Dossiers im Original sichtbar, Duplikat in «Neues Dokument» |
| `U2` | `U2a`, `U2b`, `U2c`, `U2d` | Verbundene Tabellen; Kästen und Formen direkt auf der Seite schreiben; Zeichenvorlagen rechts, CSS-Überlauf, Kollisionen, Mindestgrössen; Tabelle aus Excel als echte Tabelle einfügen |
| `U3` | `U3a`, `U3b` | Vault: grosses Fenster mit echter Vorschau und echten Blöcken beim Einfügen; Begriffe und rechte Leiste |
| `U4` | `U4` | Claude-Reiter: freier Auftrag, Vorlagen, Kästen im Kontext |
| `A1` | `A1a`, `A1b` | Editor-Semantik für Vorlesehilfen; Meldungen, Kontrastprüfung, Wörter, toter Code |

- **Nicht drin:** Abschnitt 5 (Liste für später, `unklar`-Funde).
- **Voraussetzung:** Runde 1 ist abgeschlossen und auf `main` geprüft (Schlusstest). Einzelne Teilpakete könnten früher starten (Abschnitt 4.2), wenn der Auftraggeber das will.

---

## 2. Massstab «nicht schlechter als Baseline»

Gilt **unverändert** wie in `docs/SPEC.md` Abschnitt 2 (6 Kriterien: `pruefen.sh`, übernommene Privat-Tests, neue Playwright-Tests mit 0 `pageerror`, Pflicht-Abläufe, Seitengrösse höchstens +2 %, Ladezeit höchstens +20 %). Dazu nur zwei Klarstellungen für Runde 2:
- **Kriterium 5 (Seitengrösse):** Die Ausnahme für `F2` (Mermaid) gilt hier nicht. Jedes Paket der Runde 2 muss die +2 % einhalten. Gelesen: Kein Paket braucht eine neue Bibliothek.
- **Neue Tests:** Jedes Teilpaket legt **eine eigene Datei** `ziel/tests/browser/test-<paket>.js` an (z. B. `test-u2a.js`) und ändert `ziel/tests/hilfen.js` nicht (sonst Dateikonflikt zwischen parallelen Paketen). `tests/alle.sh` nimmt `browser/test-*.js` selbst auf (gelesen, `alle.sh` Zeile 14). Aufbau und Regeln: `ziel/tests/LIESMICH.md` (`t.pruefe`, `t.bekannt`, `t.warte`; kein fester `waitForTimeout`). Reine Funktionen ohne Oberfläche (z. B. Tabellenmatrix, Markdown-Umwandlung) dürfen als Node-Test unter `ziel/tests/privat/` stehen, wenn sie ohne Browser laufen.
- **Abnahme A:** A schreibt wie bei Runde 1 je Paket ein Abnahmeskript unter `ziel/tests/abnahme-a/`. Die Prüfkriterien unten sind so formuliert, dass sie dafür taugen.

---

## 3. Arbeitspakete (Runde 2)

Für jedes Teilpaket gilt der Etappe-4-Ablauf: Charakterisierungstests → Umsetzung → neue Tests → `/goal` → Review A → Verifikation B. Die Kriterien «Massstab 1 bis 6» (Abschnitt 2) gehören zu jedem Paket und stehen unten nicht noch einmal.

---

### Paket `U1b`: PDF-Werkstatt, Brücke ins Dokument
- **Funde:** `UX-02` (B #17, `hoch`; Gegenprüfung C: bestätigt, `hoch` → `mittel`; Umweg heute: Seitentext im Reiter «Text» markieren und kopieren, `43-pdfwerkstatt.js:383-389`, gelesen). Der zweite Teil von `UX-02` («einheitlicher Datei-Eingang») gehört zu `U1c`.
- **Aufwand:** klein bis mittel. Ein Knopf, ein kleiner Dialog. Die Schreibwege gibt es (`LW.neuesDokument` `06-modell.js:251`, Medium aus Blob `08-medien.js:35`, Bild einfügen `60-bilder.js:191`†, Dokument über `LW.ablage.speichern` wie in `44-import-word.js:1507`). Grenze: Seitenbilder gibt es nur mit pdf.js (`43-pdfwerkstatt-renderer.js:51`†, Art `pdfjs`; Art `ersatz` liefert kein Bild, Zeile 212).
- **Abhängigkeiten:** Runde 1 abgeschlossen. In Runde 2 keine. **`U1c` wartet auf `U1b`** (Schritt 7).
- **Betroffene Dateien:** `ziel/src/js/43-pdfwerkstatt.js` (Gerüst `baue` 106-123, Reiter «Text» 383-389, `W.oeffne` 392-401, dort Zeile 393 `if (api) { return api; }`), `ziel/src/css/43-pdfwerkstatt.css` (nur falls der Knopf Platz braucht), neu `ziel/tests/browser/test-u1b.js`. Nur gelesen: `43-pdfwerkstatt-renderer.js`† (Runde 1 `F2` ändert sie), `60-bilder.js`†, `06-modell.js`, `08-medien.js`. «Wunsch David»: keiner.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 1 Knopf):**
  1. Ein neuer Knopf **«In ein Dokument übernehmen …»** in der Leiste der Werkstatt. Kein zweiter Knopf (einfachere Bedienung statt der zwei Knöpfe, die `UX-02` vorschlägt).
  2. Der Knopf öffnet einen kleinen Dialog (Wörterliste: «Abbrechen» links, rechts «Übernehmen»). Wahl: **«Text»** (Vorgabe) oder **«Seite als Bild»**. Betroffen sind die in der Werkstatt gewählten Seiten (`Z.auswahl`).
  3. «Text»: neues Dokument (A4), Titel = Dateiname ohne «.pdf», Absätze aus `dok.text(n)` (Leerzeile = neuer Absatz). Kein Seitenumbruch erzwingen.
  4. «Seite als Bild»: neues Dokument, je gewählte Seite ein freies Bild (aus `dok.bild(n, Breite)`, PNG), Alternativtext «Seite n von <Dateiname>».
  5. **Ziel ist immer ein neues Dokument.** Ein offenes Dokument wird nie verändert (Frage 3). Das neue Dokument liegt danach in der Bibliothek; die Meldung hat einen Knopf «Öffnen». Die Werkstatt bleibt offen.
  6. Ohne pdf.js (Art `ersatz`): «Seite als Bild» ist gesperrt, mit Grund in einem Satz. «Text» bleibt, mit dem vorhandenen Hinweis «einfacher Auszug».
  7. `W.oeffne(dateien)` nimmt Dateien **auch bei offenem Fenster** an (heute wirft Zeile 393 sie weg). Voraussetzung für `U1c`.
  8. Eine Seite ohne Text legt kein leeres Dokument an: Hinweis, nichts verändert.
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-u1b.js`; die 2-Seiten-Probe-PDF erzeugt der Test selbst mit `LW.pdf.bytes`, Seite 1 «Alpha», Seite 2 «Beta»):
  - [ ] Mit geöffneter Werkstatt gibt es genau **einen** neuen Knopf mit dem Namen «In ein Dokument übernehmen …»; die Zahl der Knöpfe in `.lw-pw` steigt um 1.
  - [ ] «Text» mit beiden Seiten: Die Bibliothek hat 1 Dokument mehr; sein Text enthält «Alpha» und «Beta»; sein Titel ist der Dateiname ohne «.pdf».
  - [ ] «Seite als Bild» mit Seite 2: neues Dokument mit genau 1 Rahmen vom Typ `bild`, das Medium ist vorhanden (`LW.medien`), die Bildbreite ist höchstens die Seitenbreite.
  - [ ] War vorher ein Dokument offen, ist sein Inhalt (JSON-Vergleich vor/nach) unverändert und die Zahl der Rückgängig-Schritte gleich.
  - [ ] Ohne pdf.js (Test mit `LW_OHNE_ORDNER=1`): «Seite als Bild» hat `aria-disabled="true"` und einen Grund; «Text» erzeugt ein Dokument; 0 `pageerror`.
  - [ ] Eine Seite ohne Text: Meldung «Auf dieser Seite gibt es keinen Text …» (Sinn wie `43-pdfwerkstatt.js:388`); die Zahl der Dokumente bleibt gleich.
  - [ ] Bei offener Werkstatt fügt `LW.pdfwerkstatt.oeffne([datei])` die Datei der Liste hinzu (Listenlänge +1), statt sie zu verwerfen.

---

### Paket `U1c`: Ein Eingang für alle Dateien, Bibliothek und «Neues Dokument»
- **Funde:** `UX-02` (Teil b), `IDEE-03` (B, `mittel`; ohne Gegenprüfung, geht laut Plan an den Auftraggeber; hier freigegeben, weil in `SPEC.md` Abschnitt 5 für `U1` genannt), `BUG-18` (B #6, `mittel`; Gegenprüfung C: bestätigt, `:208-210,299,270`, Zähler `:279`; nicht gemessen), `UX-11` (B #17, `mittel`; C: bestätigt, «~44» nicht geprüft). `UX-01` ist mit `U1a` (Runde 1) erledigt.
- **Aufwand:** mittel. Vier kleine Umbauten an vier Importmodulen (je ein `change`-Handler wird zur Funktion), ein Verteiler, ein Drop-Ziel, zwei Korrekturen. Risiko: Die Importmodule haben je eigene Meldungen und Grenzen (40 MB); sie dürfen sich nicht ändern.
- **Abhängigkeiten:** nach `U1b` (Schritt 7 dort). Nach Runde 1: `16-rahmen.js`†, `34-fassungen.js`†, `48-import-html.js`†, `44-import-word.js`† wurden dort geändert.
- **Betroffene Dateien (Zeilen Stand vor Runde 1):**
  - `ziel/src/js/16-rahmen.js`†: Kopfknöpfe der Bibliothek 198-209 (Menü «Datei übernehmen» 199-208, Knopf «PDF-Werkstatt» 209), `dokument.neu` 342-394 (Art «Lernpfad-Dossier» 347, Hinweis 372-374 und 388, Zweig `import.html` 392), Hilfetext 635.
  - `ziel/src/js/41-bibliothek-plus.js`: `gruppiere` 207-213 (nur «dokument», «praesentation»), Papierkorb-Beschriftung 270, Art-Filter 299, Zähler 279, Kartenmeta 169.
  - `ziel/src/js/44-import-word.js`† (`waehle` 1571-1597), `ziel/src/js/46-import-pptx.js` (`dateiWaehlen` 477-512), `ziel/src/js/48-import-html.js`† (`waehle` 704-781), `ziel/src/js/34-fassungen.js`† (`projektLaden` 308-332).
  - `ziel/src/css/71-bibliothek-plus.css` (Hervorhebung beim Ziehen), neu `ziel/tests/browser/test-u1c.js`.
  - Nur gelesen: `43-pdfwerkstatt.js` (`W.oeffne`). «Wunsch David»: keiner; Vermerk «David 27.11.2026» an `48-import-html.js:719` betrifft die Übernahmearten und bleibt (nach `U1a` gilt dort «Frei gestalten» als Vorgabe).
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 0; ein Menü mit 4 Punkten fällt weg):**
  1. Neue Funktion `LW.importDatei(datei)` (in `16-rahmen.js`): erkennt die Art an der Endung (`.docx`; `.pptx`/`.ppt`; `.html`/`.htm`; `.pdf`; `.json`/`.lernwerk.json`) und startet den passenden Weg. Unbekannte Endung: Hinweis in einem Satz («Das kann das Werkzeug nicht übernehmen. Möglich sind Word, PowerPoint, HTML, PDF und Projektdateien.»), nichts verändert.
  2. Jedes der vier Importmodule bekommt `nimmDatei(f)` (Rumpf des heutigen `change`-Handlers). `waehle()` bleibt als Hülle, ruft sie auf. Verhalten, Meldungen, Grössengrenzen und Befehls-IDs (`import.docx`, `import.pptx`, `import.html`, `projekt.laden`) bleiben gleich.
  3. In der Kopfzeile der Bibliothek wird **«Datei übernehmen» ein einzelner Knopf**, der gleich die Dateiwahl öffnet (alle Endungen in `accept`). Das Menü mit 4 Einträgen entfällt (Frage 1). Die vier Einzelbefehle bleiben über ⌘K erreichbar. Der Knopf «PDF-Werkstatt» bleibt (er öffnet auch ohne Datei).
  4. **Ziehen in die Bibliothek:** Eine oder mehrere Dateien auf das Bibliothek-Fenster ziehen führt zu `LW.importDatei`. Während des Ziehens ist das Ziel hervorgehoben (Klasse `ist-ziel`-Muster wie `32-seitenleiste.css:50`). Nur wenn `dataTransfer.types` «Files» enthält. Der Drop auf `#lw-seiten` gehört `F2` (Runde 1) und bleibt unberührt.
  5. Mehrere Dateien: nur mehrere PDFs zusammen (gehen an `LW.pdfwerkstatt.oeffne`). Gemischt: Hinweis «Zieh die Dateien einzeln».
  6. `.pdf` geht in die PDF-Werkstatt (Frage 1, Empfehlung). `.html`: Lernpfad nach dem Weg von `U1a` (ohne 5-Knöpfe-Dialog), anderes HTML wie bisher.
  7. **`BUG-18`:** `gruppiere` bekommt die Gruppe «Dossiers im Original» (`art === 'htmldossier'`) und einen Rückfall «Weitere»; der Art-Filter und die Papierkorb-Beschriftung kennen `htmldossier`.
  8. **`UX-11`** (Frage 2, entschieden «ja»): Der Eintrag «Lernpfad-Dossier» (Duplikat zu «Datei übernehmen») verschwindet aus «Neues Dokument» (`16-rahmen.js:347`, Hinweis 388, Zweig 392). Die Vorlagenliste bleibt unverändert; gelesen: Sie ist schon nach «Original / Ähnlich / Kontrastierend» gruppiert (`16-rahmen.js:~364-376`, `optgroup`). Der Überlauf von «Mit Vorschau wählen …» (`UX-06`) ist reine CSS-Sache und steht in `U2c`.
  9. Hilfetext `16-rahmen.js:635` («Reiter «Export», «Sichern und Fassungen»»): prüfen, ob der genannte Ort sichtbar existiert. Gelesen: Der Band-Reiter «Export» ist `verborgen: true` (`14-band.js:236`), die Ansicht «Export» gibt es (`16-rahmen.js:95`), «Sichern und Fassungen …» steht im Datei-Menü (`16-rahmen.js:141`). Nur wenn der Satz einen nicht vorhandenen Ort nennt, anpassen (kleines `SOLL-08`-Stück; sonst unverändert).
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-u1c.js`; Probedateien: die vorhandenen unter `ziel/tests/proben/` und die in `test-import.js` erzeugten):
  - [ ] Die Kopfzeile der Bibliothek hat den Knopf «Datei übernehmen» ohne Menü: Klick öffnet direkt einen Dateiwähler, dessen `accept` mindestens `.docx`, `.pptx`, `.html`, `.pdf`, `.json` enthält (kein Eintrag in `#lw-menues`).
  - [ ] Über diesen Wähler: `.docx` ergibt 1 Dokument mehr in der Bibliothek (Art Dokument); `.pptx` 1 Präsentation mehr; Projektdatei lädt; `.pdf` öffnet die PDF-Werkstatt mit der Datei in der Liste.
  - [ ] Lernpfad-HTML über den Wähler: 0 Dialoge mit 5 Knöpfen, Ergebnis wie bei `U1a` («Frei gestalten»); gewöhnliches HTML: Ergebnis wie vor dem Paket.
  - [ ] Dieselbe `.docx` per simuliertem Drop (`DataTransfer` mit Datei) auf die Bibliothek ergibt dasselbe wie die Dateiwahl; während `dragover` hat das Ziel die Hervorhebung, nach `drop` nicht mehr.
  - [ ] Eine `.txt` ergibt einen Hinweis, die Zahl der Dokumente bleibt gleich, 0 `pageerror`.
  - [ ] Zwei PDFs zusammen: beide in der Werkstattliste. Eine `.docx` und eine `.pdf` zusammen: Hinweis, nichts angelegt.
  - [ ] `LW.fuehreAus('import.docx')`, `…('import.pptx')`, `…('import.html')`, `…('projekt.laden')` und `…('pdfwerkstatt.zeigen')` öffnen weiterhin ihre Wähler bzw. das Fenster (0 Funktionsverlust).
  - [ ] **`BUG-18`:** Mit 1 Dokument, 1 Präsentation und 1 `htmldossier` in der Bibliothek und «Gruppieren nach: Art» sind alle 3 Karten sichtbar; der Art-Filter hat eine Wahl für `htmldossier`; im Papierkorb steht «Dossier im Original», nicht «Dokument».
  - [ ] **`UX-11`:** Im Dialog «Neues Dokument» gibt es genau 2 Arten («Dokument (A4)», «Präsentation (16:9)»); Anlegen eines Dokuments und einer Präsentation (mit und ohne Vorlage) geht wie vorher.

---

### Paket `U2a`: Tabellen mit verbundenen Zellen
- **Funde:** `UX-09` (B #17, `hoch`; Gegenprüfung C: bestätigt, `hoch`; `30-tabellen.js:39-46`; es gibt keinen Befehl zum Verbinden oder Trennen, eine aus Word übernommene verbundene Tabelle bleibt gesperrt).
- **Aufwand:** mittel. Die Matrixlogik für Einfügen und Löschen bei `cs`/`rs` ist kleine, aber heikle Arithmetik (Word-Export liest `cs`/`rs`, `45-export-word.js`, vermutet). Sortieren und Teilen bleiben bewusst gesperrt.
- **Abhängigkeiten:** keine (Datei gehört keinem Paket aus Runde 1 oder Runde 2 ausser diesem).
- **Betroffene Dateien (Zeilen gelesen):** `ziel/src/js/30-tabellen.js` (`GRUND_VERB` 6; `hatVerbundene`/`ohneVerbundene` 39-46; `nichtMitVerbundenen` 76; Zeile einfügen `zeileBefehl` 149-166; Zeile löschen 168-183; Spalte löschen 185-199; Sortieren 253-286; Spalte einfügen 289-306; Teilen 308-330, Meldung für Textfluss ~318), neu `ziel/tests/privat/test-tabellen-verbunden.js` (reine Modelltests) und `ziel/tests/browser/test-u2a.js`. «Wunsch David»: keiner.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 0):**
  1. **Zeile darüber/darunter einfügen, Zeile löschen, Spalte links/rechts einfügen, Spalte löschen** arbeiten auch bei Tabellen mit verbundenen Zellen (`cs > 1`, `rs > 1`, verdeckte Zellen mit `weg`). Regeln wie in Word: Liegt die neue Zeile oder Spalte *innerhalb* einer verbundenen Zelle, wird diese um 1 grösser; liegt sie ausserhalb, entsteht eine normale neue Zelle. Beim Löschen schrumpft eine verbundene Zelle um 1; verschwindet ihre letzte Zeile oder Spalte, entfällt sie. Eine verbundene Zelle, die in der gelöschten Zeile *beginnt* und weiter nach unten reicht, wandert in die nächste Zeile.
  2. Die Invariante `b.zeilen[i].length === b.spalten.length` gilt nach jeder Operation, und es gibt keine verwaiste `weg`-Zelle.
  3. **Sortieren und «Kopfzeile wiederholen» bleiben bei verbundenen Zellen gesperrt**, mit der bestehenden, klaren Meldung (`GRUND_VERB`), aber der Satz sagt neu, was geht («Zeilen und Spalten kannst du ändern. Sortieren geht nur ohne verbundene Zellen.»).
  4. **Keine neuen Befehle «Zellen verbinden/trennen»** (Frage 4, Empfehlung).
  5. Ein Rückgängig-Schritt je Operation (wie bisher über `lauf`, `30-tabellen.js:60-75`).
- **Ja/Nein-Prüfkriterien** (Modell-Test und Browser-Test; Probetabelle: 3 Zeilen × 3 Spalten, Zeile 0 eine Zelle mit `cs: 3`, Zelle (1,0) mit `rs: 2`):
  - [ ] «Spalte rechts einfügen» in Spalte 1: Die Kopfzelle hat danach `cs: 4`; jede Zeile hat 4 Spalteneinträge; `b.spalten.length === 4`.
  - [ ] «Spalte löschen» in Spalte 1: Die Kopfzelle hat danach `cs: 2`; keine Zeile hat mehr oder weniger Einträge als `b.spalten`.
  - [ ] «Zeile darunter einfügen» in Zeile 1: Die Zelle (1,0) hat danach `rs: 3`; die neue Zeile hat in Spalte 0 eine `weg`-Zelle und sonst normale Zellen.
  - [ ] «Zeile darunter einfügen» in Zeile 2 (ausserhalb der Verbindung): Die Zelle (1,0) behält `rs: 2`.
  - [ ] «Zeile löschen» in Zeile 1: Die Zelle (1,0) wird zu `rs: 1` und steht in Zeile 1 weiter; die Tabelle hat 2 Zeilen.
  - [ ] Auf der Probetabelle sind `tabelle.sortieren-auf` und `tabelle.teilen` weiter mit Grund gesperrt (`LW.befehlAktiv(...)` liefert einen Text), und der Text enthält «Sortieren geht nur ohne verbundene Zellen».
  - [ ] Nach jeder der fünf Operationen: Word-Export der Tabelle (`LW.docxExport.erzeuge`) erzeugt gültiges XML, in dem die Summe der `gridSpan` je Zeile der Spaltenzahl entspricht; PDF-Export ohne Fehler. 1 × Rückgängig stellt die Ausgangstabelle her (JSON-Vergleich).
  - [ ] Tabellen ohne verbundene Zellen verhalten sich wie vorher (die vorhandenen Tests grün).

---

### Paket `U2b`: Kästen und Formen direkt auf der Seite schreiben
- **Funde:** `UX-12` (B #17, `mittel`; Gegenprüfung C: **teilweise**). Aufgenommen ist nur der Teil «Inline-Kästen/Formen» (Absatz 1 und 2 des Vorschlags in `SPEC.md` Abschnitt 5). Der Teil «keine Foliennummern» ist **falsch** (C: `14c-band-daten.js:707-709`, `13-objekte.js:1168-1182`), die Sperrmeldung `51-kopffuss.js:15` ist veraltet (Abschnitt 5). Kopf/Fuss, zerstörender Bildzuschnitt, «Original 1:1 umwandeln» und Symbolwahl im Lernpfad bleiben ausserhalb (Abschnitt 5).
- **Aufwand:** **gross**, vor allem wegen des Risikos. Kästen sind «feste Blöcke» (`contenteditable="false"`, `10-editor.js:45-54`†), und `syncAusDom` trägt sie unverändert weiter (`10-editor.js:470`†). Der Kommentar `59-kasten.js:10-11` nennt den Dialog eine bewusste «Abweichung von Word/Studio». Eine schreibbare Insel in einem festen Block ist machbar (vermutet), aber Auswahl und Rückgängig im Editor sind ungeprüft. Darum Schritt 1 als Vorstudie mit Abbruchkriterium.
- **Abhängigkeiten:** Runde 1 abgeschlossen (`59-kasten.js`† wird in `K1` geändert). **`U3b` wartet auf `U2b`** (gemeinsame Datei `59-kasten.js`). `10-editor.js`† darf dieses Paket **nicht ändern**; ist das unvermeidlich, meldet C es, und `A1a` läuft danach (Abschnitt 4.2).
- **Betroffene Dateien:** `ziel/src/js/59-kasten.js`† (Stand `main` `6cde001`: Dialog ab 259, `block-doppelklick` 419, Kontextmenü ab 427, `kasten.bearbeiten` ab 411; `rein()` 23-34 nicht neu nachgelesen), `ziel/src/js/62-formen.js` (Form-Text als `div.lw-form-text` 554-557, Dialog 770-860, `objekt-doppelklick` 869-873), `ziel/src/css/59-kasten.css`, `ziel/src/css/91-formen.css`, neu `ziel/tests/browser/test-u2b.js`. Nur gelesen: `10-editor.js`†. «Wunsch David»: keiner.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 0):**
  1. **Vorstudie:** Zeigen, dass ein Doppelklick auf den Text eines Kastens ein schreibbares Feld innerhalb des festen Blocks öffnet, ohne dass `10-editor.js` geändert werden muss und ohne dass Auswahl, Rückgängig oder Autosave stören. Geht das nicht, bricht C ab und meldet es (Frage 5, Rückfall: Dialog bleibt).
  2. **Kasten:** Doppelklick auf Titel oder Text eines Kastens schreibt **direkt auf der Seite**. Beim Verlassen des Felds (Klick daneben, Tab) gilt die Änderung als **ein** Rückgängig-Schritt, über denselben Weg wie der Dialog (`LW.aendern`, `59-kasten.js:309`). `Esc` bricht ab. Es bleiben nur `<b> <i> <u> <br>` (wie `rein()`).
  3. **Dialog bleibt** für alles andere (Art, Farbe, Einträge, Lösung): über Rechtsklick «… bearbeiten …» und `Enter` auf dem gewählten Kasten (0 Funktionsverlust). Die Lösung wird nie auf der Seite geschrieben (Lehrfassung nur im Dialog, Standard Lernende).
  4. **Form:** Doppelklick auf eine Form mit Text-Fläche (nicht Linie/Pfeil) schreibt den Text direkt in der Form (reiner Text, einfarbig, wie `62-formen.js:1-4` beschreibt). `Esc` bricht ab, Verlassen übernimmt (ein Schritt). «Form bearbeiten …» im Kontextmenü öffnet den Dialog weiter. Linien und Linien mit Pfeilspitze (ohne Textfläche) öffnen beim Doppelklick weiter den Dialog. **Entscheid des Auftraggebers (9.12.2026, «Jaaa»):** Massgebend ist die Textfläche; gefüllte Blockpfeile (z. B. `pfeil-rechts`) haben eine und werden direkt beschrieben.
  5. Keine Änderung der Exporte: Der geänderte Text steht in PDF, Word und PowerPoint wie ein über den Dialog geänderter.
  6. `IDEE-05` (Formen im Eigenschaften-Panel) ist **nicht** Teil dieses Pakets (Abschnitt 5).
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-u2b.js`):
  - [ ] Doppelklick auf den Text eines Kastens (Art «Merken») öffnet **keinen** Dialog; das Textfeld des Kastens ist danach `contenteditable="true"` und hat den Fokus.
  - [ ] «XYZ» tippen, daneben klicken: `block.text` im Modell enthält «XYZ»; `LW.verlauf` (oder die Rückgängig-Liste) hat genau 1 neuen Schritt; 1 × ⌘Z entfernt «XYZ».
  - [ ] `Esc` mitten im Schreiben: das Modell ist unverändert, kein neuer Rückgängig-Schritt.
  - [ ] Eingefügter fetter Text mit Farbe bleibt nur `<b>`: kein `style`, kein `<font>` im Feld nach dem Verlassen.
  - [ ] Rechtsklick auf den Kasten → «… bearbeiten …» öffnet den Dialog wie vorher; `Enter` auf dem gewählten Kasten ebenso.
  - [ ] Ein Kasten mit Lösung `GEHEIM`: Die Seitenansicht im Modus «Lernende» zeigt «GEHEIM» weder vor noch nach der Inline-Änderung; PDF-Export der Lernendenfassung enthält «GEHEIM» nicht.
  - [ ] Doppelklick auf eine «Rechteck»-Form: Der Text ist direkt in der Form schreibbar; Eingabe «Hallo» und Verlassen setzt `rahmen.text === 'Hallo'` mit 1 Rückgängig-Schritt.
  - [ ] Doppelklick auf eine Linie mit Pfeilspitze (ohne Textfläche) öffnet den Dialog «Form bearbeiten» wie vorher; Doppelklick auf einen gefüllten Blockpfeil (`pfeil-rechts`) macht dessen Text direkt schreibbar.
  - [ ] PDF-Export mit dem inline geänderten Kasten und der Form enthält beide neuen Texte (Textauszug des PDF, wie `test-export.js`).
  - [ ] Die Zahl der Schaltflächen im Band (`#lw-band button`) ist unverändert. `git diff` an `10-editor.js` ist leer (oder die Änderung ist im PR begründet und `A1a` danach gestellt).

---

### Paket `U2c`: Zeichenvorlagen rechts, CSS-Überlauf, Kollisionen, Mindestgrössen
- **Funde:** `SOLL-07` (B, `mittel`; C: bestätigt, im Soll selbst als offen vermerkt `VORLAGEN-REGELN.md:97`), `UX-06` (B, `hoch`; C **gemessen**: «Mit Vorschau wählen …» `clientWidth` 127, `scrollWidth` 136, Ersatzschrift; `niedrig`), `UX-07` (B, `hoch`; C **gemessen**, `niedrig`: Teil 1 `.lw-fv-liste` bekommt `max-height:240px; overflow:auto`), `SOLL-04` (B, `mittel`; C: 5 von 6, `74-schreibhilfen.css:17` wirkt nicht und entfällt), `SOLL-05` (B, `mittel`; C: 11 von 11, Masse teils vertauscht). Die Teile von `UX-07` (Vault) und `SOLL-04/05` an `34-panel.css`/`31-vaults.css` liegen bei `U3a`/`U3b` (gleiche Dateien).
- **Aufwand:** mittel. Viele kleine CSS-Zeilen (13 Dateien), dazu ein Abschnitt in `17c`. Das Risiko liegt in sichtbaren Verschiebungen (24 px Klickfläche); darum Kriterium zur Layout-Verschiebung.
- **Abhängigkeiten:** keine zu Runde 1 (gelesen: keine Datei in der Liste von Runde 1 ausser `00-werte.css`, die hier nicht geändert wird).
- **Betroffene Dateien (Zeilen gelesen):**
  - JS: `ziel/src/js/17c-bereich-formatvorlagen.js` (Liste 148-190, Abschnitte «Listen»/«Objektformate» 191-192).
  - CSS: `20-teile.css` (`.lw-knopf` 33, `.lw-auswahl` 67), `34d-formatvorlagen.css` (14), `31b-band-office.css` (78, 116, 135), `13g-hilfslinien.css` (27), `96-bewegung.css` (9), `99-aufnahme.css` (19), `11b-schnellzugriff.css` (16), `11c-statusleiste.css` (30), `34b-bereiche.css` (19), `40b-fluss.css` (8), `59-lp-einfuegen.css` (19), `79b-lineal-marken.css` (5-23), `90-bilder.css` (33).
  - Neu `ziel/tests/browser/test-u2c.js`. Nicht berührt: `74-schreibhilfen.css`, `72-suchen.css` (die Fassungen-Seite der Kollision bleibt, siehe Schritt 3), `34-fassungen.js`†.
  - «Wunsch David»: keiner.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 0; im Reiter «Formatvorlagen» kommt ein Abschnitt dazu, kein Knopf):**
  1. **`SOLL-07`:** Im Reiter «Formatvorlagen» (`17c`) erscheint unter der Absatzliste ein Abschnitt **«Zeichenvorlagen»** (analog zu «Listen» und «Objektformate»). Er zeigt `LW.zeichenvorlagen(doc)` (eingebaute «Betont», «Hervorgehoben» plus eigene) in ihrer eigenen Darstellung, dazu den Eintrag «Keine». Ein Klick ruft den vorhandenen Befehl `zeichenvorlage.setzen` (`12-text.js:193`) auf die Markierung. Ohne Markierung: der übliche Hinweis, nichts verändert.
  2. **`UX-06`:** In `.lw-neu-vorlage-reihe` gilt: Auswahlfeld `flex: 1 1 auto; min-width: 0; width: auto`, Knopf `flex: 0 0 auto`. Nur CSS (das Gerüst steht in `16-rahmen.js:385`, dort keine Änderung).
  3. **`UX-07`, Teil 1:** Die Formatvorlagen-Liste im Reiter bekommt einen eigenen Klassennamen (`17c-bereich-formatvorlagen.js:151` und `34d-formatvorlagen.css:14`), damit die Regel `72-suchen.css:30` (`max-height:240px`, gehört zum Dialog «Sichern und Fassungen», `34-fassungen.js:364`) sie nicht mehr trifft. Die Fassungen-Seite bleibt, damit `34-fassungen.js`† nicht angefasst wird. (Regel 2 von `UMBAU-REGELN`: Umbenennung nur der Klasse dieser einen Liste, vorher `grep -rn` über `src/`.)
  4. **`SOLL-04`:** Schrift mindestens 12 px an `.lw-bo-zahl-btn` (31b:135, `8px`), `#lw-lineal-v` (13g:27, `10px`), `.lw-ueb-marke`/`.lw-ani-marke` (96-bewegung:9, `9px`), `.lw-aufnahme-marke` (99-aufnahme:19, `9px`). Die 6. Stelle `34-panel.css:84` liegt bei `U3b`; `74-schreibhilfen.css:17` entfällt (wirkt nicht, C).
  5. **`SOLL-05`:** Klickfläche mindestens 24 × 24 px (sichtbar oder unsichtbare `::before`-Fläche, Muster `13d-ketten.css:7-8`) an `.lw-bo-teil-pfeil` (31b:78), `.lw-bo-groesse-pfeil` (31b:116), `.lw-bo-zahl-btn` (31b:135), `.lw-sz-pfeil` (11b:16), `.lw-st-regler` (11c:30), `.lw-bereiche-teiler` (34b:19), `.lw-fluss-plus` (40b:8), `.lw-lpd-griff` (59-lp-einfuegen:19), `.lw-lineal-einzug` (79b:5), `.lw-zs-griff` (90-bilder:33). `31-vaults.css:8` liegt bei `U3a`.
  6. Die Leisten wachsen nicht sichtbar (Kriterium unten).
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-u2c.js`):
  - [ ] Im Reiter «Formatvorlagen» gibt es einen Abschnitt «Zeichenvorlagen» mit mindestens den Einträgen «Betont» und «Hervorgehoben» und «Keine».
  - [ ] Wort markieren, Klick auf «Betont»: Das Wort steht im DOM als `<span data-zv="z-betont">`; Klick auf «Keine» entfernt das Span; je 1 Rückgängig-Schritt.
  - [ ] Ohne Markierung: Klick auf «Betont» ändert das Modell nicht und zeigt den Hinweis.
  - [ ] Dialog «Neues Dokument» (Breite 520): `scrollWidth <= clientWidth` am Knopf `[data-knopf="vorlage-vorschau"]`.
  - [ ] Die Liste der Formatvorlagen im Reiter hat berechnet `max-height: none` und kein `overflow-y: auto`; die Liste im Dialog «Sichern und Fassungen» hat weiter `max-height: 240px`.
  - [ ] Berechnete `font-size` ist `>= 12px` an `.lw-bo-zahl-btn`, `#lw-lineal-v`, `.lw-ueb-marke`, `.lw-ani-marke`, `.lw-aufnahme-marke` (soweit im Test sichtbar zu machen; die anderen per CSS-Regelprüfung).
  - [ ] Für jedes der 10 Elemente aus Schritt 5, das im Test sichtbar ist: Breite und Höhe der Klickfläche (Element oder `::before`) sind `>= 24`.
  - [ ] Die Höhe von `#lw-kopf`, `#lw-band` und `#lw-status` ändert sich gegenüber vorher um höchstens 2 px (kein Wachsen der Leisten).
  - [ ] `git grep -n "font-size:\\(8\\|9\\|10\\|11\\)px" ziel/src/css` zeigt keine der in Schritt 4 genannten Stellen mehr.

---

### Paket `U2d`: Tabelle aus Excel oder dem Web einfügen (⌘V ergibt eine echte Tabelle)
- **Stand:** Spezifiziert am 9.12.2026 aus einem Entwurf (Subagent von A, gelesen am Stand `main` `6cde001`, nichts ausgeführt). Von A am Code nachgelesen: `absaetzeAusHtml`, `beiEinfuegen`, `MAX_ZEILEN`/`MAX_SPALTEN`, die `.bloecke`-Sperre in `pruefen.sh`, `test-f2.js:125-128`. Alle übrigen Zeilenangaben sind Befund des Entwurfs; wer umsetzt, sucht die Stelle über den Funktionsnamen neu. **Entscheide des Auftraggebers (9.12.2026, Antwort «1. a. 2. a. 3. a.», danach «ja»):** (1) Steht die Schreibmarke in einer Tabellenzelle, kommt die kopierte Tabelle als Text in diese Zelle, wie heute. (2) Verbundene Zellen kommen verbunden an. (3) Es gilt die Grenze 100 Zeilen und 12 Spalten, darüber bleibt die heutige Lösung mit einer Meldung.
- **Funde:** `SONST-Q17` (Stand heute, gelesen `10-editor.js:1026`: «Zeile einer Tabelle (Excel, Web) = ein Absatz; die Zellen bekommen einen Geviert-Abstand (U+2003)»). Die Lösung aus `F2` war bewusst nur eine Zwischenlösung (`SPEC-runde-2.md`, Abschnitt 8, Nachtrag: «In Runde 1 bleibt es bei der Lösung von `F2`»). Wunsch des Auftraggebers (9.12.2026): Beim Einfügen einer aus Excel oder dem Web kopierten Tabelle entsteht eine echte Tabelle im Dokument.
- **Aufwand:** mittel (vermutet). Die Umwandlung HTML-Tabelle zu Tabellenmodell gibt es im Code schon zweimal (gelesen: `48-import-html.js:143-178`, `44-import-word.js:937-968`), nur mit verschiedenen Obergrenzen. Neu ist der Einbau in den Einfügeweg und die Frage, wo die Tabelle landet. Das Risiko liegt im Einfügen selbst (Schreibmarke, ein Rückgängig-Schritt, gemischter Inhalt aus Text und Tabelle), nicht in der Tabellenarithmetik.
- **Abhängigkeiten:** `F2` auf `main` (erfüllt, gelesen `git log`: Merge #29). Läuft **nach `U2a`** (Entscheid 2: verbundene Zellen werden übernommen; sonst sperren eingefügte verbundene Zellen die Zeilen- und Spaltenbefehle, gelesen `30-tabellen.js:39-46`, `:76`), und **vor `A1a`** (gemeinsame Datei `10-editor.js`). Jede Änderung an `30-tabellen.js` (eine Zeile, siehe unten) ist erst nach `U2a` erlaubt.
- **Betroffene Dateien (Zeilen gelesen, Stand `6cde001`):**
  - `ziel/src/js/10-editor.js`: `absaetzeAusHtml` 1018-1051 (die Tabellenzeile `zeile(tr)` 1027-1035 und die Verzweigung für `TR` 1039), `beiEinfuegen` 1129-1159 (Aufruf in 1138, Einfügen in 1146-1156, Rückgängig-Schritt 1158), neue Hilfsfunktion zum Bauen eines Tabellenblocks aus einem HTML-`<table>` (Vorbild: `leseTabelle` 431-460, `zeichneTabelle` 68-88). Die Datei ist ein «Besitzer: Leitung»-Kern (gelesen Zeile 1).
  - `ziel/src/js/30-tabellen.js`: nur Zeile 708 (`LW.tabellen = { … }`), dort `MAX_ZEILEN`/`MAX_SPALTEN` (Zeile 7) zusätzlich anbieten, damit es keine zweite Zahl gibt. **Entfällt**, wenn der Umsetzer die Grenzen lieber als Konstante mit Verweis in `10-editor.js` führt (dann Drift-Gefahr, vermutet).
  - `ziel/tests/browser/test-f2.js`: Zeilen 125-128 (die Prüfungen zur Excel-Tabelle, die die heutige Lösung festschreiben: «je Zeile ein Absatz, Zellen mit Geviert-Abstand»). Sie werden **umgestellt**, nicht gelöscht (Regel aus Abschnitt 2 «Neue Tests in eigener Datei» gilt für neue Tests; diese Zeilen sind die Charakterisierung, die das Paket bewusst ändert). Die übrigen Prüfungen von `test-f2.js` (Zeilen 101-124) bleiben grün (Google Docs, Überschrift-Erbe).
  - neu `ziel/tests/browser/test-u2d.js`. Optional `ziel/tests/privat/test-tabelle-aus-html.js`, wenn die Umwandlung als reine Funktion ohne Browser steht (vermutet: geht nicht ganz ohne DOM, da `LW.saeubern` ein `<template>` braucht, gelesen `00-kern.js:244-247`; dann nur als Browser-Test).
  - Nicht angefasst: `48-import-html.js`†, `44-import-word.js`† (Runde-1-Dateien, siehe Nicht drin), `45-export-word.js`, `40-export-pdf.js`, `42-export-pptx.js` (lesen `b.zeilen` und `cs`/`rs` schon, gelesen `42-export-pptx.js:384-385`, `45-export-word.js:746`).
  - «Wunsch David»: keiner.
  - **Prüfskript:** `pruefen.sh` (gelesen Zeilen 34-62) zählt direkte `.bloecke`-Zugriffe je Datei und wird rot, wenn es mehr werden. `10-editor.js` darf also keine neue Stelle mit `.bloecke` bekommen. Der Weg über das DOM (Ziel 3) braucht keine; der Weg über das Modell (`r.bloecke = nb` wie `30-tabellen.js:94-100`) hätte eine.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 0):**
  1. **Erkennen.** Kommt aus der Zwischenablage `text/html` mit mindestens einem `<table>`, wird (nur die äusserste Tabelle zählt, verschachtelte nicht) die Tabelle als **ein Block vom Typ `tabelle`** eingefügt (Modell wie `einfuegenTun`: `{ id, typ: 'tabelle', kopfzeilen, spalten: [1 …], zeilen: [[{ html, cs, rs } | { weg: true }]] }`, gelesen `30-tabellen.js:88-95` und `10-editor.js:454-459`), **sofern die Bedingungen von Punkt 5 erfüllt sind**. Das gilt für Excel, Web, Google Tabellen, Numbers und auch Word-Tabellen, weil alle denselben Einfügeweg nehmen (gelesen `10-editor.js:1136-1138`; die Wirkung auf Word ist ein Nebeneffekt, Annahme des Entwurfs).
  2. **Zellinhalt.** Jede Zelle wird mit `LW.saeubern(zelle.innerHTML, { stile: … })` gesäubert (gelesen `00-kern.js:244-257`: Whitelist `B I U S SUB SUP BR MARK SPAN A`, Block-Elemente werden zu `<br>`). Mehrere Absätze in einer Zelle bleiben Zeilenumbrüche in der Zelle. Excel-eigene Zellformate (Schrift, Füllung, Rahmen) werden nicht übernommen; das Aussehen kommt aus dem Tabellenstil des Dokuments (gelesen `40-seite.css:62-77`, `30-tabellen.js:416-423`). Das ist die heutige Linie für Text (Annahme des Entwurfs).
  3. **Wo sie landet.** Die Tabelle steht **hinter dem Absatz mit der Schreibmarke**, genau wie «Tabelle einfügen» (`30-tabellen.js:88-95`) und wie ein eingefügtes Bild (`10-editor.js:1097-1098`, Kommentar zu `SONST-Q05`). Der Absatz wird nicht geteilt. Hinter der Tabelle steht ein Absatz zum Weiterschreiben (wie `30-tabellen.js:95`, `LW.neuerBlock(...)`, und `10-editor.js:513-516`). Die Schreibmarke steht danach in diesem Absatz hinter der Tabelle (Annahme des Entwurfs). Vermutet: Der Weg über das DOM geht (`<table class="lw-b lw-tabelle">` mit `zeichneTabelle` bauen, hinter den Absatz setzen, dann `E.syncAusDom('Einfügen')`; `leseRahmen` nimmt Tabellen ohne `data-block` als neue Blöcke an, gelesen `10-editor.js:470-492` und `ordneRahmen` 406-427). Nicht ausprobiert. Der Umsetzer wählt DOM- oder Modellweg und begründet im PR.
  4. **Gemischter Inhalt.** Besteht die Zwischenablage aus Text und Tabelle (Web-Seite, Word), bleibt die Reihenfolge: Absätze davor, Tabelle, Absätze danach. Die Absätze laufen wie heute (`10-editor.js:1146-1156`, inklusive Folgevorlage nach `SONST-Q16`).
  5. **Wann keine Tabelle entsteht (heutiges Verhalten bleibt, vorsichtige Lesart).** Hat die Tabelle weniger als 2 Zeilen **oder** weniger als 2 Spalten (nach Auflösen der Verbindungen: Excel legt auch eine einzelne kopierte Zelle als `<table>` ab, vermutet), gilt die heutige Lösung (Absatz je Zeile, Geviert-Abstand). Steht die Schreibmarke **in einer Tabellenzelle**, gilt ebenfalls die heutige Lösung (Entscheid 1). Übersteigt die Tabelle die Grenze von 100 Zeilen oder 12 Spalten (Entscheid 3), gilt die heutige Lösung, und eine Meldung nennt den Grund.
  6. **Kopfzeile.** `kopfzeilen: 1` nur, wenn die **erste Zeile nur aus `<th>`** besteht (wie die beiden bestehenden Importe, Befund des Entwurfs, Zeilen von A nicht bestätigt); sonst 0. Excel liefert `<td>` (vermutet), also 0; «Kopfzeile ein/aus» (`30-tabellen.js`, `tabelle.kopfzeile`) macht die erste Zeile mit einem Klick zur Kopfzeile.
  7. **Verbundene Zellen** (`colspan`, `rowspan`): Sie werden übernommen (Entscheid 2: `cs`, `rs`, verdeckte Zellen `{ weg: true }`, Obergrenzen so, dass die Verbindung nie aus der Tabelle ragt: `cs` höchstens Restbreite, `rs` höchstens Restzeilen, anders als `48-import-html.js:153-154`, das `cs ≤ 12` und `rs ≤ 60` ohne Bezug zur Tabellengrösse klemmt).
  8. **Ein Rückgängig-Schritt.** Das Einfügen von Text und Tabelle ist **ein** Schritt (Titel «Einfügen», wie `10-editor.js:1158`).
  9. **Invarianten.** `b.zeilen[i].length === b.spalten.length` für jede Zeile; keine verwaiste `weg`-Zelle; jede Zelle hat `html` als gesäuberten Text (`LW.saeubern(c.html) === c.html`); `b.spalten` besteht aus gleich breiten Einträgen (`1`), wie bei den bestehenden Importen.
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-u2d.js`; Einfügen wie in `test-f2.js:30`, `ClipboardEvent('paste')` mit `DataTransfer`; Ausgangslage ein leerer Absatz «standard» mit Schreibmarke):
  - [ ] **Grundfall.** `<table><tbody><tr><td>Name</td><td>Note</td></tr><tr><td>Anna</td><td>5</td></tr></tbody></table>` (der Text aus `test-f2.js:125`): Das Modell enthält genau **einen** Block mit `typ === 'tabelle'`, `zeilen.length === 2`, `spalten.length === 2`, Zelltexte `Name`, `Note`, `Anna`, `5`, `kopfzeilen === 0`.
  - [ ] Im DOM steht genau eine `table.lw-tabelle` mit 4 Zellen; **kein** Absatz im Dokument enthält U+2003.
  - [ ] Hinter der Tabelle steht ein Absatz (letzter Block im Rahmen hat `typ === 'absatz'`), und die Schreibmarke steht dort (`E.auswahl().inTabelle === null`).
  - [ ] **Rückgängig.** 1 × ⌘Z stellt den Ausgangszustand her (JSON-Vergleich der Seite vor und nach); 1 × ⇧⌘Z stellt die Tabelle wieder her. Die Rückgängig-Liste hat durch das Einfügen genau 1 neuen Schritt.
  - [ ] **Kopfzeile.** Dieselbe Tabelle mit `<th>` in der ersten Zeile: `kopfzeilen === 1`, im DOM besteht die erste Zeile aus `th`.
  - [ ] **Mischinhalt.** `<p>Vor</p><table>…2×2…</table><p>Nach</p>`: Die Reihenfolge der Blöcke ist «Vor» (absatz), Tabelle, «Nach» (absatz), jeweils mit dem Text.
  - [ ] **Kleine Tabellen bleiben Text.** `<table><tr><td>Hallo</td></tr></table>` (1 × 1), `<table><tr><td>A</td><td>B</td></tr></table>` (1 × 2) und eine Tabelle mit 3 Zeilen × 1 Spalte: kein Block `tabelle` entsteht; das Ergebnis gleicht dem Stand vor dem Paket (Text im Absatz, bei 1 × 2 mit U+2003).
  - [ ] **In einer Zelle.** Schreibmarke in Zelle (0,0) einer bestehenden 3 × 3-Tabelle, dann 2 × 2 einfügen (Entscheid 1): Es gibt weiter genau eine Tabelle mit 3 × 3; die Zelle (0,0) enthält die vier Texte; die Zahl der Blöcke vom Typ `tabelle` ist unverändert.
  - [ ] **Verbundene Zellen** (Probe: `<tr><td colspan=2>Titel</td></tr><tr><td rowspan=2>A</td><td>B</td></tr><tr><td>C</td></tr>`). Erwartet (Entscheid 2): `zeilen[0][0].cs === 2`, `zeilen[0][1].weg === true`, `zeilen[1][0].rs === 2`, `zeilen[2][0].weg === true`, alle Zeilen so lang wie `spalten`.
  - [ ] **Ausreisser.** `colspan="99"` (und `rowspan="99"`) lässt keine Zeile länger als `spalten` werden und wirft keinen Fehler (0 `pageerror`).
  - [ ] **Grenze** (Entscheid 3): 100 Zeilen × 12 Spalten ergibt eine Tabelle; 101 Zeilen × 2 oder 100 Zeilen × 13 ergibt **keine** Tabelle, alle Texte sind im Dokument (kein Zellinhalt fehlt) und eine Meldung nennt die Grenze.
  - [ ] **Säuberung.** Zellen mit `<b>fett</b>`, `<span style="color:red">rot</span>`, `<script>x</script>`, `<img src=x onerror=…>` und `<a href="javascript:…">`: Für jede Zelle gilt `LW.saeubern(c.html) === c.html`; weder `script`, `onerror` noch `javascript:` stehen im Modell; `<b>fett</b>` bleibt fett.
  - [ ] **Mehrzeilige Zelle.** Eine Zelle mit zwei `<p>` ergibt in `html` einen Zeilenumbruch (`<br>`), keine zwei Zellen und keine zusammengeklebten Wörter.
  - [ ] **Excel-Rahmen.** Die Zwischenablage hat vorne `<meta …><style>…</style>` und `<!--StartFragment-->`/`<!--EndFragment-->` (typisch Excel/Office, vermutet): Es entsteht die Tabelle, und weder CSS-Text noch Kommentar steht in einer Zelle.
  - [ ] **Rolle und Modus.** In einem nur lesbaren Dokument (`doc.nurLesen`), einem geschützten Dokument (`LW.schutz.setzen('alles')`) und im Modus «Lernende» (`LW.zustand.modus === 'lernende'`; das sind die drei Gründe von `LW.gesperrt()` in `00-kern.js`, gelesen vom Subagenten, im Abnahme-Skript gemessen) ändert das Einfügen nichts (kein neuer Block, kein neuer Schritt, kein `pageerror`).
  - [ ] **Folie.** Dasselbe Einfügen in den Text einer Folie (Dokumentart Präsentation) ergibt eine Tabelle, die Export nach PowerPoint ohne Fehler übersteht (Weg wie `test-export.js`).
  - [ ] **Exporte.** Nach dem Einfügen: Word-Export enthält `<w:tbl>` mit 2 `<w:tr>` und je Zeile 2 Zellen; PDF-Export ohne Fehler und der Textauszug enthält «Anna» und «5» (Weg wie `test-export.js`, Methode wie bei `U2a`).
  - [ ] **Beschriftung.** Zugänglichkeit: `38-barrierefrei.js` meldet für die eingefügte Tabelle keine neue Fehlerart: `LW.barrierefrei.pruefe(doc)` (`38-barrierefrei.js:180-187`, von A auf `main` `6cde001` gelesen) meldet `tabelle-ohne-kopf` genau dann, wenn die Quelle kein `<th>` hatte und die Tabelle mehr als eine Zeile hat, und `tabelle-verbunden` genau dann, wenn verbundene Zellen angekommen sind; sonst keine Meldung zu dieser Tabelle. *(Präzisiert nach Gegenprüfung B, Issue #19, Kommentar 7554536157.)*
  - [ ] **Grosse Tabelle, Zeit.** 100 × 12 Zellen einfügen: Der Test wartet mit `t.warte(…)` höchstens 10 s auf die fertige Tabelle (Richtwert; die Ladezeit der Seite +20 % gilt wie in Abschnitt 2, Kriterium 6, unberührt).
  - [ ] **Massstab.** `pruefen.sh` Exit 0, insbesondere «BLOECKE: … 364 (Grundwert 364)» oder tiefer (keine neue Stelle mit `.bloecke`); `sh tests/alle.sh` grün; die umgestellten Prüfungen in `test-f2.js:125-128` sind grün; Seitengrösse höchstens +2 % (Abschnitt 2, Kriterium 5).
- **Nicht drin:**
  - Einfügen von **reinem Text mit Tabulatoren** (`text/plain` ohne HTML, etwa aus einem Terminal): bleibt Text je Zeile (heutiger Zweig `10-editor.js:1138`).
  - **Zellformate aus Excel** (Füllfarbe, Rahmen, Zahlenformat, Spaltenbreiten, Schriftart je Zelle, bedingte Formatierung): nicht übernommen (Ziel 2).
  - **Formeln, Diagramme, Bilder in Zellen:** nicht übernommen. Ein Bild in einer Zelle fällt aus der Zelle (Whitelist von `LW.saeubern` kennt kein `IMG`, gelesen `00-kern.js:124`).
  - **Verschachtelte Tabellen:** Nur die äusserste Tabelle wird zur Tabelle; Inneres wird Text in der Zelle.
  - **Neue Bedienelemente** (Knopf, Dialog «Als Tabelle oder als Text einfügen?»): keine. Wer die Zeilenvariante will, nimmt ⌘Z und fügt als reinen Text ein (Weg heute nicht geprüft).
  - **Kein Umbau** von `48-import-html.js` und `44-import-word.js` auf eine gemeinsame Funktion (zwei fast gleiche Tabellenwandler, `SONST`-Kandidat für `W1`, Abschnitt 5 der Spezifikation). Beide sind Runde-1-Dateien.
  - **Sortieren, Teilen, Zeilen und Spalten** ändern bleibt in `U2a` und `30-tabellen.js`.
  - **Tabellen über Seitenränder hinweg umbrechen:** `10d-fluss.js` kennt keine Tabellen (gelesen: kein Treffer für «tabelle»/«table»). Eine lange eingefügte Tabelle läuft über den Rahmen hinaus oder wird mit «Kopfzeile wiederholen» geteilt (`30-tabellen.js:308-340`); beides wie heute bei «Tabelle einfügen».
- **Annahmen des Entwurfs, nicht vom Auftraggeber entschieden** (bei der Umsetzung im PR begründen, falls abgewichen wird): Mindestgrösse 2 × 2; Schreibmarke danach hinter der Tabelle; der Absatz wird nicht geteilt; Kopfzeile nur bei `<th>`; Excel-Formatierung wird nicht übernommen; dasselbe Einfügen trifft auch Tabellen aus Word und von Web-Seiten.
- **Nicht geprüft (Entwurf):** Es wurde keine echte Excel-Zwischenablage gesehen, die Form des Excel-HTML ist Annahme. Offen ist, ob `wordHtml` bei Excel anschlägt (dann blieben Schriftfarben in Zellen), der Zeitbedarf bei 100 × 12, und das Verhalten in verketteten Rahmen. Die erste Aufgabe der Umsetzung ist deshalb eine Probe mit echtem Excel-HTML als Testdatei.

---

### Paket `U3a`: Vault, grosses Fenster mit Vorschau und echten Blöcken
- **Funde:** `UX-03` (B #17, `hoch`; Gegenprüfung C: **teilweise**, `hoch` → `mittel`: Die Leiste ist ziehbar von 190 bis 420 px, `03-glas.js:363`; rohe Vorschau und flaches Einfügen sind bestätigt und «gewollt», `31-vault-suche.js:597-630`). Dazu die Vault-Teile von `UX-07` (zweite Kollision `.lw-vp-vorschau`, **gemessen** von C: Vault-Vorschau bekommt Hintergrund, Schatten und `padding:12px` aus `68b-vorlagenpakete.css:32`) und von `SOLL-05` (`31-vaults.css:8`, `min-height:22px`).
- **Aufwand:** mittel bis gross. Drei Teile: Markdown in echte Blöcke umwandeln (Überschriften, Listen, Tabellen), ein grosses Fenster, das dieselbe Vorschau zeigt, und das Einfügen mit eigenem Rückgängig-Schritt. Risiko: Der Vault arbeitet nur in der installierten App (`V.grund()` `31-vault-suche.js:38`); im Browser-Test muss ein Index eingespeist werden (vermutet, nicht geprüft).
- **Abhängigkeiten:** keine zu anderen Teilpaketen (Datei gehört nur hier). Runde 1 berührt `31-vault-suche.js` nicht (gelesen).
- **Betroffene Dateien (Zeilen gelesen):** `ziel/src/js/31-vault-suche.js` (`V.mdZuHtml` 599-632, `V.inhalt` 634-653, `V.zitat` 655, `ablegen` ~668-688, `V.zitatEinfuegen` 690, `V.einfuegen` 696-705, Vorschau `zeigeVorschau` 750-799, Aufbau des Reiters 880-895, `V.oeffne` 906), `ziel/src/css/31-vaults.css` (`.lw-vp-vorschau` 28, Pillen 8), neu `ziel/tests/browser/test-u3a.js` und `ziel/tests/privat/test-vault-md.js` (reine Funktion). Nur gelesen: `10b-zitat-anbindung.js`, `00b-zitat-einfuegen.js` (nimmt nur `blockquote, p, em, strong, br` an, Zeile 32), `30-tabellen.js:79-102` (Muster zum Einfügen von Blöcken), `00-kern.js:233`† (`LW.neuerBlock`: `liste: null`). «Wunsch David»: keiner.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 1 Knopf «Gross öffnen»):**
  1. **`V.mdZuBloecken(md)`** (neu): Markdown → Liste von Modellblöcken: `# `/`## `/`### ` → Absätze der Vorlagen `u1`/`u2`/`u3` (gelesen: `06-modell.js:218-220` definiert `u1`, `u2`, `u3` mit `ebene` 1 bis 3), `- `/`1. ` → Absätze mit `liste` (Art wie `12-text.js:135-146`), Tabellen → Block `tabelle` (`kopfzeilen: 1`), Fett/Kursiv → `<b>`/`<i>`, alles andere Text; maskiert über `LW.esc`. Callouts und Einbettungen wie heute weglassen.
  2. **Einfügen** geschieht mit diesen Blöcken an der Schreibmarke (Weg wie `30-tabellen.js:79-102`, `r.bloecke = nb` ist story-sicher), mit eigenem Rückgängig-Schritt **«Vault-Text einfügen»** (heute immer «Zitat einfügen», `10b-zitat-anbindung.js:46`, gelesen). Der Knopf «An der Schreibmarke einfügen» bleibt, ebenso «Als Zitat einfügen» (Zitat-Weg unverändert).
  3. **Vorschau** (im Reiter und im grossen Fenster) zeigt **dieselben Blöcke**, die eingefügt würden (gerenderte Überschriften, Listen, Tabellen statt `##` und `|`). Eine Quelle für Vorschau und Einfügen. Gebaut aus DOM-Elementen (`el`), nie aus `innerHTML` mit Fremdtext.
  4. **«Gross öffnen»:** ein Knopf im Reiter «Vaults» öffnet ein Fenster (Muster `ui.dialog` mit `klasse: 'lw-glas lw-glas--fenster'`, Breite um 900 px, wie `43-pdfwerkstatt.js:396`): links Treffer, rechts Vorschau, Einfügeknöpfe **fest unten sichtbar**. Der Reiter bleibt wie er ist (schmale Schnellsuche). Die Breite der rechten Leiste ändert sich nicht (Frage 6).
  5. **`UX-07`, Teil 2:** Die Vorschau im Vault bekommt einen eigenen Klassennamen (`31-vault-suche.js:887`, `31-vaults.css:26-28`), damit `68b-vorlagenpakete.css:32` sie nicht mehr trifft; die Vorlagen-Galerie (`68b`) bleibt unberührt.
  6. **`SOLL-05`:** `.lw-vp-pillen--klein .lw-vp-pille` mindestens 24 px hoch (`31-vaults.css:8`).
  7. «Vault-Treffer direkt als Kasten einfügen» (`UX-04` von B) ist **nicht** Teil dieses Pakets (Abschnitt 5).
- **Ja/Nein-Prüfkriterien:**
  - [ ] **Modell-Test:** `V.mdZuBloecken("## Titel\n\n- A\n- B\n\n| x | y |\n|---|---|\n| 1 | 2 |")` liefert 4 Blöcke: einen Absatz der Vorlage `u2` mit Text «Titel», zwei Absätze mit `liste` (Texte «A», «B»), einen Block `tabelle` mit 2 Zeilen × 2 Spalten und `kopfzeilen: 1`. Fremde Zeichen (`<script>`, `&`) sind maskiert.
  - [ ] **Einfügen:** Mit gespeistem Treffer und «An der Schreibmarke einfügen» enthält das Dokument danach diese Blöcke (nicht `<strong>`-Absätze mit «• »); der letzte Rückgängig-Schritt heisst «Vault-Text einfügen»; 1 × ⌘Z entfernt alles.
  - [ ] «Als Zitat einfügen» liefert weiter einen `zitat`-Absatz mit Quellenzeile wie vor dem Paket.
  - [ ] Im Reiter «Vaults» gibt es genau 1 neuen Knopf «Gross öffnen». Klick öffnet ein Fenster mit Breite `>= 880 px` (Browserfenster 1280 px); darin sind Trefferliste, Vorschau und beide Einfügeknöpfe; die Einfügeknöpfe liegen mit ihrem `getBoundingClientRect()` ganz im Sichtbereich, ohne zu scrollen.
  - [ ] Die Vorschau im Fenster hat `h2` oder `h3`, `ul/li` und `table` im DOM und ihr Text enthält weder «## » noch « | ».
  - [ ] Die Breite von `#lw-panel` beim Start ist unverändert (190 px).
  - [ ] Berechnet hat die Vault-Vorschau im Reiter `box-shadow: none` und keinen Hintergrund aus `68b`; die Vorlagen-Galerie «Mit Vorschau wählen …» hat ihre Kachel-Vorschau weiter (`box-shadow` nicht `none`).
  - [ ] `.lw-vp-pille` in `.lw-vp-pillen--klein` hat `min-height >= 24px`.
  - [ ] **Standard Lernende:** Der eingefügte Text trägt kein `fassung`-Feld (Vault-Text ist für alle).

---

### Paket `U3b`: Begriffe und rechte Leiste
- **Funde:** `UX-04` (B #17, `hoch`; Gegenprüfung C: bestätigt und **untertrieben**: es gibt ein fünftes System, die Lernpfad-Bausteine; `mittel`), `SOLL-03` (B, `hoch`; C: bestätigt, `mittel`; Pixelbreite nicht gemessen), `SOLL-04` Teil (`34-panel.css:84`, `11.5px`).
- **Aufwand:** klein bis mittel. Es sind Beschriftungen und ein Attribut. Alles Weitergehende (gemeinsames Fenster «Inhalte und Bausteine», breitere Leiste) ist **nicht** Teil dieses Pakets (Frage 6).
- **Abhängigkeiten:** **nach `U2b`** (gemeinsame Datei `59-kasten.js`†). Runde 1: `59-kasten.js`† (`K1`), `57-bausteine.js`† (`K1`, `F3`), `14c-band-daten.js`† (`F2`, `BUG-08`).
- **Betroffene Dateien (Zeilen gelesen):** `ziel/src/js/59-kasten.js`† (sichtbare «Baustein»-Texte 171-172, 186, 211, 257-258, 303-310, 347-368, 406-408, 425-429), `ziel/src/js/57-bausteine.js`† (Texte, `name` 'Baustein' Zeile 103), `ziel/src/js/82-autotext.js`, `ziel/src/js/14c-band-daten.js`† (Band: «Bausteine» 392, «Textbaustein» 396), `ziel/src/rest/20-geruest.html` (123, `aria-label` der rechten Leiste), `ziel/src/css/34-panel.css` (84), neu `ziel/tests/browser/test-u3b.js`. Nicht berührt: `03-glas.js:363`, `34-panel.css:77` (M19-Entscheid, Leiste schmal), `17b-bereiche.js` (7 Reiter bleiben). «Wunsch David»: keiner.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 0):**
  1. **Wortregel (Frage 6, entschieden «ja»):** Gemeint ist der Didaktik-Kasten, steht «Kasten»; gemeint ist die gespeicherte Block-Vorlage (`57-bausteine.js`), steht «Baustein»; gemeint ist das Textkürzel (`82-autotext.js`), steht «Textkürzel» (heute Band-Kürzel «Textbaustein»); gemeint ist die Fachsammlung, steht «Vault». Die Wörter «Baustein» und «Kasten» selbst bleiben (`UMBAU-REGELN.md:33`). Angepasst werden nur die Stellen, an denen derselbe Gegenstand zwei Namen hat (gelesen: Band sagt «Kasten», Kontextmenü, Meldungen und Befehlstitel in `59-kasten.js` sagen «Baustein»). Befehls-IDs, Klassen, Speicherschlüssel bleiben (Regel 2).
  2. *(entfallen: Frage 6 ist entschieden, die Wortregel in Schritt 1 gilt.)*
  3. **`SOLL-03`:** `20-geruest.html:123` (`aria-label="Eigenschaften, Hinweise und Claude-Hilfen"`) wird «Rechte Leiste». Die Reiter behalten ihre zugänglichen Namen (gelesen: `34-panel.css:79` blendet die Namen nur visuell aus). **Breite und Reiterzahl bleiben** (Frage 6, entschieden).
  4. **`SOLL-04` Teil:** `34-panel.css:84` `font-size` 11.5 px → 12 px, ohne dass das Segment in 190 px überläuft.
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-u3b.js`):
  - [ ] `#lw-panel` hat `aria-label` «Rechte Leiste»; jeder der sichtbaren Reiter in `#lw-panel-reiter` hat einen nicht leeren zugänglichen Namen.
  - [ ] Die berechnete Breite von `#lw-panel` beim Start ist 190 px; die Zahl der Reiter ist unverändert (7).
  - [ ] `#lw-panel-inhalt .lw-segment > button` hat berechnet `font-size >= 12px`, und der Container hat `scrollWidth <= clientWidth`.
  - [ ] In den sichtbaren Texten von `59-kasten.js` (Kontextmenü eines Kastens, Meldungen beim Kopieren/Ausschneiden/Löschen) steht kein «Baustein» mehr für einen Kasten: Rechtsklick auf einen Kasten zeigt «Kasten bearbeiten …», «Kasten kopieren», «Kasten ausschneiden», «Kopierten Kasten einfügen», «Kasten löschen».
  - [ ] Das Band-Kürzel «Textbaustein» heisst «Textkürzel»; der Befehl `autotext.einfuegen` und die Taste `TB` bleiben.
  - [ ] Alle Befehls-IDs aus `59-kasten.js` (`kasten.einfuegen`, `kasten.bearbeiten`, `kasten.kopieren`, `kasten.ausschneiden`, `kasten.einfuegen-kopie`) und `57-bausteine.js` sind weiter registriert (`LW.befehle`).
  - [ ] Das Dokument eines Bausteins (Sammlung `bausteine`) lässt sich nach wie vor sichern und einfügen (der vorhandene Test grün).

---

### Paket `U4`: Claude-Reiter, freier Auftrag und Kästen im Kontext
- **Funde:** `SOLL-01` (B, `hoch`; Gegenprüfung C: **teilweise**, `hoch` → `mittel`: 12 000 Zeichen, 3 Aufträge, nur Absatz und Tabelle stimmt; «Kontext kopieren» lässt **Tabellen nicht weg**, nur Kästen, `90-hilfe-adapter.js:215-218`), `UX-14` **nur Teil 2** (C: «Teil 1 unklar», `hilfe.kontext` und `hilfe.vorschlaege` sind nur über das Befehlsfeld erreichbar), `IDEE-01` (B, `mittel`; ohne Gegenprüfung), `IDEE-02` (B, `mittel`; C-Hinweis: Tabellen sind schon enthalten, es fehlen nur Kästen). Ob der Konnektor dem Claude-Add-in in Word/PowerPoint entspricht, ist **nicht prüfbar** (weder Add-in noch `window.claude` liegen vor).
- **Aufwand:** mittel. Die Bausteine gibt es: Anfrage mit Anzeige vor dem Senden (`H.senden`, `90-hilfe-adapter.js:124`), Kontext und Antwort lesen (`K.baue` 204, `K.lies` 243, `K.pruefe`, `K.uebernehmen`), Änderungsdialog (`zeigeVorschlaege`, `92-hilfe.js:408`). Neu sind das Eingabefeld, die Vorlagen und die Kästen im Kontext. Die Prüfung der Antwort muss strenger Teil des Systems bleiben.
- **Abhängigkeiten:** keine zu Runde 1 und zu anderen Teilpaketen (Dateien gehören nur hier). Der private Test `tests/privat/test-kontext-claude.js` (prüft `K.baue`, `K.lies`, `K.pruefe`, `K.uebernehmen`, gelesen) muss grün bleiben.
- **Betroffene Dateien (Zeilen gelesen):** `ziel/src/js/90-hilfe-adapter.js` (`H.MAX_ZEICHEN` 18, `H.senden` 124-160, `K.baue` 204-241, `K.lies` 243-257, `K.pruefe` 259-270, `K.uebernehmen` 272-290), `ziel/src/js/91-hilfe-auftraege.js` (neue Vorlagen als Texte, Muster `A.grammatik`), `ziel/src/js/92-hilfe.js` (Reiter `LW.hilfePanel` ~512-540, `hilfe.kontext` 392-406, `zeigeVorschlaege` 408-465, `hilfe.vorschlaege` 467-490), `ziel/src/css/82-hilfe.css`, neu `ziel/tests/browser/test-u4.js`, erweitert `ziel/tests/privat/test-kontext-claude.js`. «Wunsch David»: keiner; der Vermerk «M20 (David, 28.11.2026)» an `92-hilfe.js:510` heisst: Die Claude-Hilfen bleiben ein **Reiter rechts**.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 3, nämlich 1 Eingabefeld, 1 Knopf «Senden …», 1 Auswahl «Vorlage …»; heute 0 zusätzliche; Frage 7):**
  1. Im Reiter «Claude-Hilfen» steht unter den 3 Kacheln ein Feld **«Auftrag an Claude»**, ein Knopf «Senden …» und eine Auswahl **«Vorlage …»** mit vier Vorlagen: *Sprachlich vereinfachen* (höchstens 20 Wörter je Satz), *Musterlösung entwerfen* (nur für Kästen ohne Lösung), *Operatoren und K-Stufe prüfen*, *Differenzierung erzeugen* (Hilfe-Tipp und «Schneller fertig»-Aufgabe). Eine Vorlage füllt nur das Feld; gesendet wird erst mit «Senden …». (Fünfte Vorlage «Vault-Abschnitt kombinieren» aus `IDEE-01`: nicht aufgenommen, Abschnitt 5.)
  2. Der freie Auftrag läuft über **denselben geprüften Weg** wie der manuelle: `K.baue` mit der Aufgabe → `H.senden` (zeigt den Text vor dem Senden, **erst der Klick sendet**) → `K.lies` → `zeigeVorschlaege`. Jede Änderung ist einzeln übernehmbar, 1 Rückgängig-Schritt je Übernahme. Das Datenschutz-Muster («Sende keine Namen von Lernenden») bleibt wörtlich.
  3. **Kästen im Kontext (`IDEE-02`):** `K.baue` nimmt Kästen auf (Felder `titel`, `text`, Einträge `text`; Kennung `[b_xxx]` plus Feldname). `K.lies`/`K.pruefe`/`K.uebernehmen` verstehen Änderungen an diesen Feldern (reiner Text, mit `LW.esc` maskiert, Länge wie bei Absätzen). **Lösungen gehören nicht zum Kontext** (Standard Lernende). **Dasselbe gilt für alles, was nur die Lehrperson bekommt** (Präzisierung von B; gelesen von B: `90-hilfe-adapter.js` nutzt `LW.fassung.fuerExport` heute nicht): `K.baue` baut den Kontext **immer** aus `LW.fassung.filtere(doc, 'lern')`, unabhängig von der Exportwahl (Entscheid A, 9.12.2026, auf Vorschlag von C; strenger als `fuerExport`, das bei Wahl «Alles» auch Lehrpersonen-Inhalt durchliesse), also ohne Blöcke und Textstellen «Nur Lehrperson» (`data-lw-fassung="lehr"`), ohne Notizen und ohne Kommentare. Die Vorlage «Musterlösung entwerfen» schreibt nur in Kästen, deren `loesung` leer ist.
  4. **Tabellen:** wie heute im Kontext («nicht änderbar»), keine Änderung (C: schon enthalten).
  5. **`UX-14` Teil 2:** Die manuellen Wege «Kontext für Claude kopieren» (`hilfe.kontext`) und «Antwort prüfen» (`hilfe.vorschlaege`) stehen im Reiter in einem **zugeklappten Abschnitt** «Von Hand mit Claude arbeiten» (kein sichtbarer Knopf mehr, solange er zu ist). Sie funktionieren auch, wenn die Verbindung zu Claude fehlt.
  6. **`SOLL-01` Einordnung:** Ein Absatz im Reiter sagt in zwei, drei Sätzen, was Claude hier kann (Text von Absätzen und Kästen prüfen, vereinfachen, übersetzen, Lösungen entwerfen; kein Chat, keine Layoutänderungen, höchstens 12 000 Zeichen je Anfrage) und was nicht. Das ist die ehrliche Antwort auf die Frage des Auftraggebers nach der Gleichwertigkeit zum Add-in, **ohne** sie zu behaupten.
  7. `UX-14` Teil 1 (unanwendbare Band-Befehle bei «Frei gestalten»/«Bearbeitbar übernehmen») ist **unklar** und bleibt draussen (Abschnitt 5).
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-u4.js`; vor dem Start wird ein Ersatz für `window.claude` eingeschleust: `window.claude = { use: async function (n) { return n === 'sample' ? async function (auftrag) { <Zähler erhöhen>; return { text: '<feste JSON-Antwort>' }; } : null; } }`):
  - [ ] Der Reiter hat genau 3 neue Bedienelemente gegenüber vorher: 1 Eingabefeld («Auftrag an Claude»), 1 Knopf («Senden …»), 1 Auswahl («Vorlage …»). Die manuellen Wege sind in einem zugeklappten `details`; seine Knöpfe sind unsichtbar, solange es zu ist.
  - [ ] Auftrag «Kürze jeden Absatz auf einen Satz» + «Senden …»: Vor dem Klick auf «An Claude senden» im Dialog ist der Zähler des Ersatzes **0**; der Dialog zeigt den Text, der hinausgeht.
  - [ ] Nach dem Senden mit der Antwort `[{"block":"<id>","alt":"<Stück>","neu":"<Text>"}]` zeigt der Dialog «Änderungen von Claude: 1 Vorschlag»; «Übernehmen» ändert den Absatz; 1 × ⌘Z stellt ihn her.
  - [ ] Antwort «Hallo» (kein JSON): verständlicher Hinweis, das Dokument ist unverändert.
  - [ ] Dokument mit einem Kasten (Art «Merken», `text: 'ABC'`, `loesung: 'GEHEIM'`): Der Kontext (`hilfe.kontext`) enthält «ABC» mit Kennung und **nicht** «GEHEIM».
  - [ ] Dokument mit einem Absatz, in dem eine Textstelle «Nur Lehrperson» steht (`<span data-lw-fassung="lehr">NURLEHR</span>`), einem Block mit `fassung: 'lehr'` (Text «LEHRBLOCK») und einer Seitennotiz «NOTIZTEXT»: Der Kontext (`hilfe.kontext`) und der Text, den `H.senden` vor dem Senden zeigt, enthalten weder «NURLEHR» noch «LEHRBLOCK» noch «NOTIZTEXT».
  - [ ] Antwort mit Änderung `ABC` → `ABD` am Kasten: übernommen, `block.text === 'ABD'`, 1 Rückgängig-Schritt; Antwort mit `<img onerror=…>` als `neu` landet maskiert, ohne Element.
  - [ ] Vorlage «Musterlösung entwerfen» schreibt in einen Kasten ohne `loesung`, aber nicht in einen mit `loesung`.
  - [ ] Ohne `window.claude` (Ersatz fehlt): Der Auftrag-Knopf ist mit Grund gesperrt; die manuellen Wege im zugeklappten Abschnitt öffnen ihre Dialoge weiter.
  - [ ] Text über 12 000 Zeichen: wie vorher die Meldung «zu lang» (`H.MAX_ZEICHEN`).
  - [ ] Der Test `tests/privat/test-kontext-claude.js` bleibt grün und deckt Kasten-Felder mit ab.

---

### Paket `A1a`: Editor-Semantik für Vorlesehilfen
- **Funde:** `SONST-Q30` (C, **gemessen** laut C, Test `t23`: geteilter Absatz wird doppelt vorgelesen), `SONST-Q31` (C, **gemessen**: Überschrift ist `<p>` ohne `role`/`aria-level`, Seiten ohne Rolle und Namen, Rahmen mit `role=textbox` ohne Namen), `IDEE-Q11` (C: «Editor-Semantik in einem Schritt», etwa 30 Zeilen, nichts Sichtbares). Keiner der drei wurde von B gegengeprüft (nicht `hoch`); von mir nicht wiederholt.
- **Aufwand:** klein bis mittel. Attribute an wenigen Stellen. Risiko: Die geteilten Kopien dürfen nicht aus dem Bedienweg fallen (Schreibmarke darf dort stehen, `10d-fluss.js:262,307-314`).
- **Abhängigkeiten:** Runde 1 abgeschlossen (`10-editor.js`† in `K1`, `F2`, `S1`, `P1`; `10d-fluss.js`† in `P1`). Läuft **nach `U2b` und nach `U2d`** (`10-editor.js`, Abschnitt 4.2).
- **Betroffene Dateien (Stand vor Runde 1):** `ziel/src/js/10-editor.js`† (`zeichneFest` 45-54, `zeichneBlock` 56-66, `E.rendereSeite` 182-198 mit `.lw-seite` in 185, Rahmen mit `role="textbox"` 109), `ziel/src/js/10d-fluss.js`† (`lw-geteilt` 269-275, `lw-fortsetzung` 281), neu `ziel/tests/browser/test-a1a.js`. «Wunsch David»: keiner.
- **Ziel (sichtbare Änderung: keine):**
  1. **Überschriften:** Absätze, deren Vorlage eine Gliederungsebene hat (`ebene >= 1`), bekommen `role="heading"` und `aria-level` = Ebene (höchstens 6). Anderes bleibt `<p>`.
  2. **Geteilte Absätze (`SONST-Q30`):** `.lw-fortsetzung` bekommt `aria-hidden="true"`, damit der Absatz nur einmal vorgelesen wird. Vor dem Setzen prüfen, dass das Schreiben in der Fortsetzung weiter geht (vermutet: ein Element mit `aria-hidden`, in dem die Schreibmarke stehen kann, ist eine Barrierefreiheitsregel-Verletzung; wenn der Test das zeigt, die Alternative wählen und begründen).
  3. **Namen:** Jeder Textrahmen bekommt einen `aria-label` («Text, Seite 2» bzw. «Textrahmen 1, Seite 2», Wörterliste «Seite»/«Folie» über die vorhandenen Helfer); jede `.lw-seite` bekommt `role="group"` und `aria-label` («Seite 2 von 5», Präsentation «Folie 2 von 5»).
  4. **Sprache:** `lang` an der Seite oder am Rahmen aus `doc.sprache`, **nur wenn der Wert `^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$` erfüllt**, sonst `de-CH` (Hintergrund: `SEC-81`, Wert ist ungeprüft).
  5. Das Aussehen und die Positionen bleiben gleich.
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-a1a.js`; Probe: Dokument mit Überschriftsvorlage, einem Textfluss mit geteiltem Absatz):
  - [ ] Ein Absatz der Vorlage «Überschrift 1» hat `role="heading"` und `aria-level="1"`; ein Absatz der Vorlage «Standard» hat keine `role="heading"`.
  - [ ] Im Textfluss mit geteiltem Absatz kommt der Text des Absatzes im Barrierefreiheitsbaum (`locator.ariaSnapshot()`) genau **einmal** vor. Erreicht wird das entweder mit `aria-hidden="true"` an jedem `.lw-fortsetzung`, ohne dass ein fokussierbares Element darin liegt, oder mit einer im PR begründeten Alternative (Präzisierung von B, passend zu Ziel 2).
  - [ ] Tippen und Schreibmarke im geteilten Absatz (auch im Fortsetzungsteil) funktionieren wie vorher (`test-fluss*`-Tests grün, kein `pageerror`).
  - [ ] Jeder Rahmen mit `role="textbox"` hat einen nicht leeren `aria-label`; jede `.lw-seite` hat `role="group"` und einen `aria-label` mit Seiten- oder Folienzahl.
  - [ ] Ein Dokument mit `sprache: '"><x'` (ungültig) setzt kein ungültiges `lang`; ein Dokument mit `sprache: 'fr-CH'` setzt `lang="fr-CH"`.
  - [ ] Layout unverändert: Die Rechtecke (`getBoundingClientRect`) der ersten 3 Seiten und ihrer Absätze weichen vor/nach höchstens 0,5 px ab.

---

### Paket `A1b`: Meldungen, Kontrastprüfung, Wörter, toter Code
- **Funde:** `SONST-Q32` (C, **gemessen** laut C `t23`: eine Meldung mit Knopf und `dauer: 1500` war nach 3 s weg; F6 erreicht Meldungen nicht), `IDEE-Q12` (Meldungsverlauf, nur in der kleinen Form, Frage 8), `BUG-13` (B, `hoch`; Gegenprüfung C: **teilweise**, `hoch` → `mittel`; abgeleitete Vorlagen bestätigt, `@akzent` kaum erreichbar, `12-text.js:320` nur Hex), `SOLL-06` **nur der Teil «noch gespielt»** (B; C: `niedrig`, sichtbar nur im Funktionsverzeichnis), `SOLL-08` (B; C: **teilweise**: `‹…›` in `98b-material.js` ist vorgeschrieben `MATERIAL-REGELN.md:147`, `92-hilfe.js:88` «eher verworfen»; bleiben: «Menuband» und `e.message` in `06d-migrationen.js:164`), `BUG-14` **nur der tote Block** (B; C: **teilweise**, `hoch` → `niedrig`: Teil 1 bestätigt, Teil 2 (14 Module ohne `LW.gesperrt()`) grösstenteils verworfen, zentral gesperrt über `00-kern.js:491,676-681,688`).
- **Aufwand:** klein bis mittel. Viele kleine Stellen, kein grosser Eingriff.
- **Abhängigkeiten:** Runde 1 abgeschlossen (`17-panel.js`† in `F3`, `97-schutz.js`† in `P1`). Keine in Runde 2.
- **Betroffene Dateien (Zeilen gelesen):** `ziel/src/js/02-ui.js` (`ui.toast` 91-135, Dauer 98-103), `ziel/src/js/19c-bereichssprung.js` (`BEREICHE` 15-23), `ziel/src/js/38-barrierefrei.js` (192, 206, 212, 232), `ziel/src/js/14-band.js` (341, Marke `hidden`), `ziel/src/js/50-funktionen.js` (31, 117), `ziel/src/js/17-panel.js`† («Menuband» 91, 98), `ziel/src/js/06d-migrationen.js` (164), `ziel/src/js/97-schutz.js`† (433-505 toter Block), neu `ziel/tests/browser/test-a1b.js`. Nicht berührt: `16-rahmen.js` (Hilfetext 635 liegt bei `U1c`). «Wunsch David»: keiner.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 0):**
  1. **Meldungen mit Knopf** (`SONST-Q32`, nach Antwort auf Frage 8, Empfehlung): `ui.toast` behandelt eine Meldung mit Knöpfen immer als «bleibt, bis man sie schliesst» (auch wenn `dauer` gesetzt ist). Gelesen: Die echten Aufrufer setzen `dauer: 15000` (`40-export-pdf.js:2006`, `42-export-pptx.js:2089`, `45-export-word.js:2337`, `48-import-html.js:746,754`, `49-beamer.js:292`); der Fund stammt aus einem Test mit 1500 ms. Die Obergrenze von 5 Meldungen (`MAX_TOASTS`) bleibt. `#lw-toasts` kommt in den Ring von F6 (`BEREICHE`), so dass Tastaturnutzende die Knöpfe erreichen. **Kein Meldungsverlauf** als neuer Bedienteil (Frage 8).
  2. **`BUG-13`:** `38-barrierefrei.js` liest Vorlagenwerte über `LW.vorlageWerte(doc, b.vorlage)` (`06c-kaskade.js:29`) und Farben über `LW.farbe(doc, v.farbe, …)` (`06-modell.js:168`) statt `vorl[...]` und der unaufgelösten Farbe.
  3. **`SOLL-06` (Teil):** «noch gespielt» heisst in sichtbaren Texten «noch nicht verfügbar» (`50-funktionen.js:31,117`; die versteckte Marke `14-band.js:341` ebenso). Die Klassennamen `lw-marke-stand--gespielt` und die Werte der Daten bleiben (Regel 2). **Die 568 englischen Befehle (`SOLL-06`, Rest) bleiben** (Liste für später).
  4. **`SOLL-08` (Teil):** «Menuband» → «Menüband» (`17-panel.js:91,98`; Schreibweise wie `14h-band-tastenhinweise.js:152`). Der Text dort nennt Reiter («Tabellenlayout», «Objekt»); prüfen, dass es sie gibt, sonst anpassen. `06d-migrationen.js:164` zeigt keinen `e.message` mehr, sondern `LW.fehlerText` (`UMBAU-REGELN.md`, Wörterliste, Zeile «Fehler»).
  5. **`BUG-14` (Teil):** Der tote Block `S.imKern = …; if (!S.imKern) { … }` in `97-schutz.js` (433-505) wird entfernt. Gelesen: `S.imKern` wird sonst nirgends benutzt (`grep -rn imKern src tests`), `LW.gesperrt` steht in `00-kern.js:303` und ist beim Laden von `97-schutz.js` schon da. Der Dokumentschutz verhält sich gleich.
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-a1b.js`, mit vorgestellter Uhr `page.clock`):
  - [ ] `ui.toast('x', 'ok', { dauer: 1500, knoepfe: [{ text: 'A', aktion: f }] })`: Nach 20 s (Uhr vorgestellt) ist die Meldung noch da; Klick auf den Knopf ruft `f` auf und entfernt sie.
  - [ ] Eine Meldung ohne Knopf mit `dauer: 1500` verschwindet weiter nach etwa 1,5 bis 3 s (nicht verlängert).
  - [ ] Mit einer Meldung mit Knopf springt wiederholtes `F6` irgendwann auf den Knopf in `#lw-toasts`; `Esc` schliesst die Meldung und gibt den Fokus zurück.
  - [ ] **`BUG-13`:** Dokument mit Vorlage «x», `farbe: '@akzent'` auf hellem Akzent, meldet `kontrast-text`; Dokument mit abgeleiteter Vorlage (`basis` gesetzt, geerbte Grösse 7 pt) meldet `schrift-klein`. Beides vor dem Paket nicht (Charakterisierungstest zuerst).
  - [ ] In der Ansicht «Funktionsverzeichnis» enthält der sichtbare Text weder «noch gespielt» noch einen Verstoss gegen die Wörterliste; die CSS-Klasse `lw-marke-stand--gespielt` ist weiter vorhanden.
  - [ ] `git grep -n "Menuband" ziel/src` liefert 0 Treffer.
  - [ ] Ein abgelehntes Promise mit `new Error('ROHTEXT')` in `06d-migrationen.js` (Trockenlauf) erzeugt eine Meldung, die «ROHTEXT» nicht enthält.
  - [ ] `git grep -n "imKern" ziel/src` liefert 0 Treffer; `97-schutz.js` ist um etwa 70 Zeilen kürzer; ein geschütztes Dokument verhindert weiter Eingaben und Rückgängig mit demselben Satz wie vorher (`SATZ_RUECK`, `97-schutz.js:430`).

---

### Paket `F3b`: Lösungsseiten eines Lernpfad-Dossiers fehlen in der Fassung «Lernende» bei allen Übernahmearten
- **Stand (9.12.2026):** spezifiziert nach Nachtrag 2 (Abschnitt 8). Grundlage: Entwurf eines Subagenten von A mit Messungen an einem vereinfachten Probe-HTML (kein echtes Dossier); A hat `07-dossier.js:357`, `49-lp-frei.js:1237` und `35-htmldossier.js:117-126` auf `main` `6cde001` nachgelesen, die Messungen nicht wiederholt. **Entscheide des Auftraggebers (9.12.2026, Antwort «1a. 2. a. 3. a.»):** (1) Original 1:1: Schalter «Mit Lösungsseiten» im Kopf, nur sichtbar, wenn das Dossier Lösungsseiten hat; ohne Schalter geben «Als HTML speichern» und «Als PDF drucken» die Fassung für Lernende ab. (2) Erkennung nur an der Band-Marke «LÖSUNG …» bzw. der Seitenbeschriftung «Lösung · Anhang». (3) Schon übernommene Dokumente werden nicht automatisch nachmarkiert. **Freigabe zum Bau: erteilt** (Auftraggeber, 9.12.2026, Antwort «ja zum bau»). Abnahme-Skript von A: `ziel/tests/abnahme-a/pruef-f3b.js`.
- **Offen/unklar:** Verweise im Original (Daumenregister, Inhaltsverzeichnis, Fussleiste) auf entfernte Lösungsseiten sind nicht untersucht; C meldet im PR, was an einer Probe mit Register geschieht. «In Bausteine umwandeln»: leere Folgeseite im Vorversuch, darum Vorstudie (Ziel 6). Dateiname der Lernenden-Datei: nicht entschieden, nicht in den Kriterien.
- **Funde:** Nachtrag 2 in `SPEC-runde-2.md` Abschnitt 8 (Entscheid des Auftraggebers 9.12.2026, Antwort «1, ja»), Folge von `SONST-62` (Paket `F3`, Lösungsseiten des bearbeitbaren Lernpfads). Die Meldung des Umsetzers (Original und «Frei gestalten») ist **gemessen bestätigt**. Neu gefunden: «In Bausteine umwandeln» hat dieselbe Lücke (gemessen). Schwere: `hoch` (vermutet: Lösungen gehen an Lernende; entspricht dem Rang von `SONST-62`).
- **Aufwand:** mittel. Frei gestalten: klein (eine Marke beim Import, die Fassungslogik wirkt schon, gemessen). Original: mittel (Filter beim Ausgeben auf zwei Wegen, ein Schalter). Bausteine: klein bis mittel, mit Unsicherheit (leere Folgeseite, siehe oben).
- **Abhängigkeiten:** `F3` und `U1a` sind auf `main` (gelesen: `F.loesungsSeite` ist da, `49-lp-frei.js` ist da). **Nach `U1c`**, weil beide `48-import-html.js` ändern (nur wenn «In Bausteine» in `F3b` bleibt). Sonst keine.
- **Betroffene Dateien (Zeilen Stand `main`, gelesen):**
  - `ziel/src/js/07-dossier.js`: neue kleine Funktion neben `F.loesungsSeite` (Zeile 357), z. B. `F.istLoesungsKnoten(el)` für einen `section.page`-Knoten (Band-Marke, gleiche Regel wie `48-lp-import.js:930-948`); dazu eine Funktion `F.htmlFiltere(htmlText, welche)`, die aus einem Dossier-HTML die Lösungsseiten nimmt. `F.auswahl` (418) und `F.wahl` (419) bleiben. «Wunsch David»: keiner.
  - `ziel/src/js/49-lp-frei.js`: `F.uebernimm`, die Stelle `doc.seiten.push({ id: seitenIds[i], layout: 'text', notizen: '', rahmen: K.out })` (Zeile 1237); `K.pageEl` ist dort der Seitenknoten (Zeile 1233-1234). Dort `fassung: 'lehr'` setzen, wenn der Knoten eine Lösungsseite ist. Der Bericht (`B`) nennt die Zahl («n Lösungsseiten als «Nur Lehrperson» markiert»).
  - `ziel/src/js/35-htmldossier.js`: `D.drucken` (117-121), `D.herunterladen` (122-126), Kopfleiste in `D.zeige` (Knöpfe 169-172), `frame.srcdoc = doc.html` (193) bleibt **unverändert** (die Ansicht und `D.speichern` behalten die ganze Datei). «Wunsch David»: der Vermerk in Zeile 2 («Entscheid «Beides, zuerst Original»») bleibt, es ändert sich nur, was die zwei Ausgabewege abgeben.
  - `ziel/src/css/35-htmldossier.css`: nur falls der Schalter Platz braucht.
  - `ziel/src/js/48-import-html.js`: `H.lies`, Zeile 479 (`var s = LW.neueSeite(d, 'text'); s.rahmen[0].bloecke = a.bloecke; …`), `abschnitte` kommen aus den `section.page`-Knoten (Zeile 457-462). Dort die Lösungsabschnitte erkennen und markieren; **wie** (Seitenmarke oder Blockmarke) klärt die Vorstudie (Schritt 6).
  - Neu `ziel/tests/browser/test-f3b.js`. Nur gelesen: `56-fassung.js:218-219` (Fassungsübersicht zeigt markierte Seiten schon als «Ganze Seite»), `15-schau.js:351`, `17-panel.js:527` (setzt `LW.zustand.exportFassung`), `48-lp-import.js:930-948`.
- **Ziel (Zahl neuer sichtbarer Bedienelemente: 1, nur im Original und nur wenn das Dossier Lösungsseiten hat):**
  1. **Eine Regel für «Lösungsseite»** für Knoten: Die Seite hat ein direktes Kind `div.band` mit einem Kind `.tag`, dessen Text (Grossschreibung, Leerraum vereinheitlicht) mit «LÖSUNG» beginnt (so `leiteSeitenartAb`, `48-lp-import.js:933-948`); zusätzlich ein erstes Kind `.page-label` mit dem Text «Lösung · Anhang» (`48-lp-import.js:1355`). Nichts anderes.
  2. **«Frei gestalten»:** Beim Übernehmen bekommt jede Seite, deren Knoten die Regel erfüllt, `fassung: 'lehr'`. Es gilt sofort in PDF, Broschüre, Word, PowerPoint, Schau und Editor-Ansicht «Lernende» (gemessen, Vorversuch). Die Seite steht in der Fassungsübersicht als «Ganze Seite» (gelesen `56-fassung.js:218`).
  3. **Original 1:1:** «Als HTML speichern» und «Als PDF drucken» geben in der Fassung «Lernende» (Vorgabe, `F.auswahl() === 'lern'`) das Dossier **ohne** die Seiten nach Schritt 1 ab. Die gespeicherte Datei im Werkzeug (`doc.html`, «Speichern») und die Ansicht bleiben vollständig.
  4. **Original, Lehrperson:** Ein Schalter im Kopf des Originals, **nur sichtbar, wenn das Dossier mindestens eine Lösungsseite hat**: «Mit Lösungsseiten» (aus). Ist er an, geben beide Wege das ganze Dossier ab. Er setzt dieselbe Wahl wie das Export-Panel (`LW.zustand.exportFassung = 'lehr'`, `17-panel.js:527`) und fällt beim Schliessen des Dossiers zurück auf «aus».
  5. **Original, Druck:** Der Druck zeigt in der Fassung «Lernende» die Lösungsseiten nicht (Umsetzung offen: Druck einer gefilterten Kopie oder die Seiten für den Druck ausblenden; gemessen vor dem Paket: der Druckaufruf sieht beide Seiten).
  6. **«In Bausteine umwandeln»:** Vorstudie. Ziel: Lösungsabschnitte tragen `fassung: 'lehr'` (Seiten- oder Blockmarke), und das PDF in der Fassung «Lernende» hat **keine leere Folgeseite** (heute mit Blockmarke von Hand: 2 Seiten, die zweite leer, gemessen). Gelingt das nicht sauber, bleibt dieser Weg heute wie er ist und die Lücke steht offen im Bericht des Pakets (Frage an den Auftraggeber entfällt, die Vorstudie entscheidet; sie wird gemeldet).
  7. **Ohne Lösungsseite ändert sich nichts:** Dossiers ohne Lösungsseite geben dasselbe ab wie vorher (gleiche Seitenzahl, gleiche Datei).
  8. **Nichts still weglassen:** Wo Lösungsseiten entfernt oder markiert werden, sagt die Meldung es in einem Satz (Frei, Bausteine: im Bericht der Übernahme; Original: Meldung nach «Als HTML speichern»: «n Lösungsseiten sind nicht in der Datei. Mit Lösungsseiten: Schalter im Kopf.»).
- **Ja/Nein-Prüfkriterien** (Browser-Test `test-f3b.js`; Probe-HTML: der Test erzeugt es selbst, mindestens eine Auftragsseite mit `AUFTRAGMARKER` und eine Lösungsseite mit Band «LÖSUNG 1» und `LOESUNGMARKER`; Druck-Aufruf wird mit `context.addInitScript` auf `window.print` in allen Rahmen abgefangen, gemessen brauchbar in `e10.js`):
  - [ ] **Frei:** Nach der Übernahme hat genau die Lösungsseite `fassung === 'lehr'`, die Auftragsseite keine Fassung.
  - [ ] **Frei:** PDF, Broschüre-PDF, Word und PowerPoint in der Vorgabe: `AUFTRAGMARKER` steht drin, `LOESUNGMARKER` nicht; das PDF hat 1 Seite, die PowerPoint-Datei 1 Folie.
  - [ ] **Frei:** Dasselbe bei eingeschalteter Ansicht «Lernende»; die Editor-Ansicht hat 1 Seite im DOM ohne `LOESUNGMARKER`; die Schau zeigt `LOESUNGMARKER` nicht.
  - [ ] **Frei, Gegenprobe:** Bei Wahl «Lehrperson» stehen in PDF, Word und PowerPoint beide Marker.
  - [ ] **Original:** «Als HTML speichern» in der Vorgabe: Die Datei enthält `AUFTRAGMARKER`, nicht `LOESUNGMARKER`, und genau 1 `section.page`.
  - [ ] **Original:** Beim Klick auf «Als PDF drucken» sieht der abgefangene `print()`-Aufruf `AUFTRAGMARKER` und nicht `LOESUNGMARKER` (sichtbarer Text, `innerText`); Zahl der sichtbaren `section.page`: 1.
  - [ ] **Original:** Der Schalter «Mit Lösungsseiten» ist bei der Probe mit Lösungsseite da (genau 1), bei einer Probe ohne Lösungsseite nicht da (0). Mit Schalter an: HTML-Datei und Druck enthalten beide Marker.
  - [ ] **Original:** Nach beiden Ausgaben ist `doc.html` in der Ablage unverändert (Textvergleich vor und nach), und «Speichern» schreibt `LOESUNGMARKER` weiterhin mit.
  - [ ] **Original:** Die Ansicht im Rahmen zeigt weiter beide Seiten (Seitenzahl im Rahmen 2).
  - [ ] **Erkennung:** Band-Text «LÖSUNG 1», «Lösung 1» und «LÖSUNG L3» gelten als Lösungsseite. Eine Seite, in der «Lösung» nur im Fliesstext vorkommt (Band «AUFTRAG 1»), bleibt (Frei: keine Marke; Original: Seite bleibt in der Datei).
  - [ ] **Erkennung, Seitenbeschriftung:** Eine Seite mit erstem Kind `.page-label` «Lösung · Anhang» gilt als Lösungsseite (Frei: `fassung === 'lehr'`; Original: nicht in der Datei der Vorgabe).
  - [ ] **Original, Rückfall:** Schalter an, Dossier schliessen, wieder öffnen: Schalter ist aus, `LW.zustand.exportFassung` ist nicht `'lehr'`, «Als HTML speichern» gibt wieder die Datei ohne `LOESUNGMARKER` ab.
  - [ ] **Meldung (Ziel 8):** Nach «Als HTML speichern» in der Vorgabe nennt die Meldung die Zahl der weggelassenen Lösungsseiten und den Schalter; der Bericht der Übernahme bei «Frei gestalten» (und bei «In Bausteine», falls die Vorstudie gelingt) nennt die Zahl der markierten Lösungsseiten. Bei einer Probe ohne Lösungsseite erscheint keiner der beiden Sätze.
  - [ ] **Bausteine** (falls die Vorstudie gelingt): PDF in der Vorgabe ohne `LOESUNGMARKER`, mit 1 Seite (keine leere Seite); bei Wahl «Lehrperson» 2 Seiten mit beiden Markern.
  - [ ] **Wächter:** «Bearbeitbar übernehmen» verhält sich wie vorher (Lösung fehlt in Vorgabe und Ansicht «Lernende», steht bei Wahl «Lehrperson»; `F3-2f` in `pruef-f3.js` bleibt grün).
  - [ ] **Wächter:** Probe ohne Lösungsseite: Seitenzahl und Text in PDF (Frei), Datei (Original) wie vor dem Paket.
  - [ ] Massstab 1 bis 6 (Abschnitt 2): 0 `pageerror`, `pruefen.sh`, `tests/alle.sh` grün, Seitengrösse höchstens +2 %.
- **Nicht drin:**
  - **Ansicht «Lernende» im Original** (Rahmen zeigt gefiltert): Speichern aus einer gefilterten Ansicht würde die Lösungsseiten aus `doc.html` löschen (Datenverlust, vermutet aus `htmlAusRahmen`, `35-htmldossier.js:86`). Nur mit Schreibschutz denkbar; nicht in `F3b`.
  - **Projektdatei** (`projekt.speichern`) bleibt Vollsicherung (so auch `F3`, gelesen `pruef-f3.js` Grenze M6).
  - **Nachträgliches Markieren schon übernommener Dokumente** («Frei», «Bausteine»). Das Original braucht es nicht, es filtert beim Ausgeben.
  - **Register, Inhaltsverzeichnis und Fussleiste im Original:** Verweise auf entfernte Seiten werden nicht umgeschrieben (unklar, siehe unten).
  - **PDF mit Doppelseiten, Formular-PDF, Handzettel** (nicht gemessen), **Referentenansicht**, **Mac-Druckdialog** (nicht zugänglich).
  - Andere Seitenarten als «Lösung» (z. B. «Lerncheck» mit Antworten): kein Auftrag.
- **Welle:** **Welle 3**, zusammen mit `U3b`, `A1a`, `A1b` (4 gleichzeitig). Keine der Dateien `07-dossier.js`, `35-htmldossier.js`, `35-htmldossier.css`, `49-lp-frei.js` steht in einem anderen Paket der Runde 2 (gelesen, 4.1). Nur `48-import-html.js` teilt sich `F3b` mit `U1c` (Welle 2): darum nach `U1c`.

---

## 4. Datei-Konflikt-Matrix und Wellenplan

### 4.1 Dateien nach Teilpaket (nur geteilte Dateien sind in 4.2 aufgeführt)

| Teilpaket | Dateien (JS, CSS, HTML; Tests nicht aufgeführt) |
|---|---|
| `U1b` | `43-pdfwerkstatt.js`, `43-pdfwerkstatt.css` |
| `U1c` | `16-rahmen.js`†, `41-bibliothek-plus.js`, `44-import-word.js`†, `46-import-pptx.js`, `48-import-html.js`†, `34-fassungen.js`†, `71-bibliothek-plus.css` |
| `U2a` | `30-tabellen.js` |
| `U2d` | `10-editor.js`†, `30-tabellen.js` (nur die Zeile `LW.tabellen = { … }`), `tests/browser/test-f2.js` (Prüfungen 125-128) |
| `U2b` | `59-kasten.js`†, `62-formen.js`, `59-kasten.css`, `91-formen.css` (liest `10-editor.js`†) |
| `U2c` | `17c-bereich-formatvorlagen.js`, `20-teile.css`, `34d-formatvorlagen.css`, `31b-band-office.css`, `13g-hilfslinien.css`, `96-bewegung.css`, `99-aufnahme.css`, `11b-schnellzugriff.css`, `11c-statusleiste.css`, `34b-bereiche.css`, `40b-fluss.css`, `59-lp-einfuegen.css`, `79b-lineal-marken.css`, `90-bilder.css` |
| `U3a` | `31-vault-suche.js`, `31-vaults.css` |
| `U3b` | `59-kasten.js`†, `57-bausteine.js`†, `82-autotext.js`, `14c-band-daten.js`†, `20-geruest.html`, `34-panel.css` |
| `U4` | `90-hilfe-adapter.js`, `91-hilfe-auftraege.js`, `92-hilfe.js`, `82-hilfe.css` |
| `A1a` | `10-editor.js`†, `10d-fluss.js`† |
| `A1b` | `02-ui.js`, `19c-bereichssprung.js`, `38-barrierefrei.js`, `14-band.js`, `50-funktionen.js`, `17-panel.js`†, `06d-migrationen.js`, `97-schutz.js`† |
| `F3b` | `07-dossier.js`†, `49-lp-frei.js`†, `35-htmldossier.js`, `35-htmldossier.css`, `48-import-html.js` (nur falls die Vorstudie «In Bausteine» gelingt), neu `tests/browser/test-f3b.js` |

### 4.2 Dateikonflikte innerhalb Runde 2 (gelesen, aus 4.1)

| Datei | Berührt von | Folge |
|---|---|---|
| `59-kasten.js`† | `U2b` → `U3b` | nacheinander |
| `48-import-html.js`† | `U1c` → `F3b` (nur falls `F3b` die Bausteine-Stelle ändert) | nacheinander |
| `10-editor.js`† | `U2d` (ändert); `A1a` (ändert); `U2b` (nur lesen, Änderung nur mit Meldung) | `U2d` vor `A1a`; `A1a` nach `U2b` |
| `30-tabellen.js` | `U2a` (ändert); `U2d` (eine Zeile) | `U2d` nach `U2a` |
| `43-pdfwerkstatt.js` | `U1b` (ändert); `U1c` (nur Aufruf von `W.oeffne`) | kein Dateikonflikt, aber `U1c` nach `U1b` (Schritt 7) |
| `31-vaults.css`, `34-panel.css` | je ein Paket (`U3a`, `U3b`); `U2c` fasst sie bewusst **nicht** an | kein Konflikt |
| `16-rahmen.js`† | nur `U1c` (auch der Hilfetext 635) | kein Konflikt |
| `tests/hilfen.js` | von keinem Paket geändert (Regel in Abschnitt 2) | kein Konflikt |

*Alle übrigen Dateien gehören genau einem Teilpaket.* Die Zuteilung der geteilten Stellen ist mit Absicht so gewählt: `SOLL-05` an `31-vaults.css:8` liegt bei `U3a`, `SOLL-04` an `34-panel.css:84` bei `U3b`, der Hilfetext `16-rahmen.js:635` bei `U1c`, die Vault-Seite von `UX-07` bei `U3a`, die Formatvorlagen-Seite bei `U2c`.

### 4.3 Dateien, die Runde 1 verändert (Quelle: `SPEC.md` Abschnitt 3; Zeilen in Runde 2 mit `†`)
`00-kern.js`, `10-editor.js`, `16-rahmen.js`, `48-import-html.js`, `34-fassungen.js`, `07-dossier.js`, `60-bilder.js` (die sieben vom Auftraggeber genannten) sowie `06b-story.js`, `06c-kaskade.js`, `59-kasten.js`, `04-ablage.js`, `03-ablage-datei.js`, `57-bausteine.js`, `06-modell.js`, `08-medien.js`, `35-htmldossier.js`, `13c`, `13e`, `13f`, `13i-anker`, `13i-objektformate`, `67b-muster.js`, `33-zaehlen.js`, `14c-band-daten.js`, `76-handzettel.js`, `84b-mermaid.js`, `43-pdfwerkstatt-renderer.js`, `98b-material.js`, `37-serie.js`, `56-fassung.js`, `15-schau.js`, `17-panel.js`, `59-lp-pdf.js`, `40-export-pdf.js`, `45-export-word.js`, `42-export-pptx.js`, `59-lp-zeichner.js`, `48-lp-import.js`, `95-vorlesen.js`, `80-pruefregeln-daten.js`, `80-pruefregeln-lp.js`, `10d-fluss.js`, `14d-band-zeichner.js`, `03-glas.js`, `00-werte.css`, `12c-nummerierung.js`, `13g-hilfslinien.js`, `19b-statusleiste.js`, `72-uebergaenge.js`, `73-animationen.js`, `77-aufnahme.js`, `97-schutz.js`, `81-stilsuche.js`, `44-import-word.js`. `00-kern.js` ändert Runde 2 nicht; `07-dossier.js` ändert nur `F3b`. Sonst sind sie nur Quelle für Zeilenangaben (z. B. `00-kern.js:233`, `:303`).

Stand der Runde 1 beim Lesen (gelesen): `T1` ist auf diesem Branch eingemischt (`ziel/tests/browser/*` vorhanden, `ef2fcf3`). Die Zweige `origin/opus-c/k1-kern` und `origin/opus-c/u1a-frei-gestalten` existieren; ihr Inhalt ist nicht geprüft. Am Zweig `u1a` fällt auf (nur aus dem Commit-Titel): Die Meldung nach der freien Übernahme bleibt stehen, bis man sie schliesst. Das passt zu `A1b` Schritt 1.

### 4.4 Wellenplan (nur konfliktfreie Paare zusammen; empfohlen: höchstens 4 gleichzeitig, wegen der Prüfung durch A und B, vermutet)

| Welle | Teilpakete | Parallel? | Begründung |
|---|---|---|---|
| **Welle 0** | Runde 1 vollständig gemerged, Schlusstest auf `main` | allein | Voraussetzung, danach Zeilen neu suchen |
| **Welle 1** | `U1b` · `U2a` · `U3a` · `U4` | ja, 4 | Dateien paarweise verschieden (4.1); `U1b` zuerst, weil `U1c` es braucht |
| **Welle 2** | `U1c` · `U2b` · `U2c` · `U2d` | ja, 4 | `U1c` nach `U1b`; `U2b` ist das grosse Paket, deshalb früh; `U2d` nach `U2a` (`30-tabellen.js`, verbundene Zellen); `U2b` liest `10-editor.js` nur (Vorstudie C, Issue #19, Kommentar 7554588084: machbar ohne Änderung an `10-editor.js`; müsste `U2b` die Datei doch ändern, laufen `U2b` und `U2d` nacheinander) |
| **Welle 3** | `U3b` · `A1a` · `A1b` · `F3b` | ja, 4 | `U3b` nach `U2b` (`59-kasten.js`), `A1a` nach `U2b` und nach `U2d` (`10-editor.js`); `A1b` stand wegen `U2d` hier (höchstens 4 gleichzeitig), wird aber nach Entscheid des Auftraggebers vom 9.12.2026 als fünftes Paket schon während Welle 2 gebaut: es teilt keine Datei mit Welle 2, `U3b` und `A1a`; `F3b` nach `U1c` (`48-import-html.js`) |
| **Welle 4** | Integrations-Branch, Schlusstest auf `main`, Nachmessungen | allein | Abschluss; Nachmessung des offenen Punktes aus Runde 1 («Frei gestalten» am 162-Seiten-Dossier, `SPEC.md` Abschnitt 5, Punkt 4) |

**Früherer Start (nur wenn der Auftraggeber das will):** `U2a`, `U3a`, `U4` und `U2c` teilen mit keinem Paket von Runde 1 eine Datei (gelesen, Vergleich mit 4.3; `U2c` ändert `00-werte.css` nicht). Sie könnten schon während Runde 1 laufen. Ich empfehle es nicht (Qualität vor Tempo, dieselben Prüfer A und B).

---

## 5. Was Runde 2 nicht enthält (Liste für später, `unklar`)

### `unklar`-Funde (nicht umsetzen, offene Rückfrage nach Plan Abschnitt 5)
1. **`UX-14` Teil 1** (unanwendbare Band-Befehle bei «Frei gestalten» und «Bearbeitbar übernehmen»): C: «Teil 1 unklar». Nicht umgesetzt, nicht widerlegt.
2. **`UX-09` zweiter Teil** («Tabelle teilen» im Textfluss): Gelesen: `10d-fluss.js` kennt keine Tabellen (0 Treffer für «tabelle»). Ob Tabellen im Textfluss selbst über Seiten laufen, ist **nicht geprüft**. `U2a` ändert nur die Meldung bei verbundenen Zellen.
3. **Hilfetext `16-rahmen.js:635`:** siehe `U1c` Schritt 9. Der Befund von B («Reiter ist entfernt») stimmt für den Band-Reiter nur halb.
4. **Gleichwertigkeit des Konnektors mit dem Add-in:** nicht prüfbar (`U4`).

### Liste für später (nicht in Runde 2)
- **Aus `UX-12`:** Kopf-/Fusszeile mit Bild und reichhaltigerem Inhalt, zerstörender Bildzuschnitt (`60-bilder.js:6`†), «Original 1:1» in bearbeitbares Dokument umwandeln, Symbol-/Farbwahl im Lernpfad, Formen im Eigenschaften-Panel (`IDEE-05`). Die Sperrmeldung `51-kopffuss.js:15` («keine Foliennummern») ist laut C veraltet; kleine Korrektur, Kandidat für `W1`.
- **Aus `UX-04`:** gemeinsames Fenster «Inhalte und Bausteine» mit vier Reitern; Vault-Treffer direkt als Kasten einfügen; die Vorlagen-Bausteine als Split-Button im Band.
- **Aus `SOLL-03`:** breitere rechte Leiste oder «Mehr»-Menü für Nebenreiter.
- **Aus `IDEE-01` (B):** fünfte Vorlage «Vault-Abschnitt kombinieren».
- **Aus `UX-18`:** «Übersetzen» öffnet 3 Dialoge (`92-hilfe.js:331-361`: Sprachwahl, Senden, Ergebnis); `41-seitengestalt.css:11-12` mit nicht vorhandenen Tokens; `99b-kontrast.css` ans Ende von `REIHENFOLGE.json` (Vorsicht: `99c-material.css:21` trägt einen «Wunsch David»-Vermerk, die Reihenfolge könnte ihn beeinflussen).
- **`UX-16`** (Fassung, Baustein, Dossier mehrdeutig): im Plan unter `A1`, in `SPEC.md` Abschnitt 5 nicht genannt; nur der Teil «Baustein/Kasten» kommt mit `U3b`.
- **`UX-05` (b)** (11 Material-Knöpfe einklappen): «Wunsch David», bleibt. **`UX-13`** (Master): von C als überholt eingestuft. **`SOLL-02`/`09`**, `SOLL-06` (568 englische Befehle), `UX-15`, `SOLL-08` Reste: Liste `W1` aus `SPEC.md`.
- **Optionale Ideen** wie in `SPEC.md` Abschnitt 5: `IDEE-04`, `IDEE-06`, `IDEE-07` (laut C ist die Leiste schon einklappbar, `03-glas.js:287-311`), `IDEE-Q01`, `IDEE-Q02`, `IDEE-Q04`, `IDEE-Q13`, `IDEE-Q14`, `IDEE-Q16` sowie `IDEE-08`, `IDEE-09` (B).

---

## 6. Pflichtabschnitte

### Was mir ausserdem aufgefallen ist
- `SONST-R2-01` (gelesen): `UMBAU-REGELN.md:33` erklärt «Baustein» und «Kasten» zu «Davids Fachwörtern, bleiben unverändert». `UX-04` (B) will Begriffe «klar trennen». Das widerspricht sich, wenn man es als Umbenennung liest. Darum Frage 6 und die bedingte Fassung von `U3b`.
- `SONST-R2-02` (gelesen): Die rechte Leiste ist mit Absicht schmal (`03-glas.js:363`: «M19: schmaler (vorher mindestens 230)», `34-panel.css:77`). `SOLL-03` (B) schlägt 240 px vor und dreht damit einen früheren Entscheid um. Ebenso dreht `UX-05` (b) einen «Wunsch David» um (C hat das schon vermerkt).
- `SONST-R2-03` (gelesen): `ui.toast` hat die Regel «Meldung mit Knopf bleibt» bereits (`02-ui.js:98-99`). `SONST-Q32` entstand aus einem Test mit `dauer: 1500`; die echten Aufrufer setzen 15 000 ms. Der Nutzen von `A1b` Schritt 1 ist darum kleiner, als der Fund klingt, und der Verlauf (`IDEE-Q12`) ist es noch mehr.
- `SONST-R2-04` (gelesen): `W.oeffne(dateien)` in `43-pdfwerkstatt.js:393` wirft Dateien weg, wenn das Fenster schon offen ist. Das wäre auch ohne `U1c` ein kleiner Fehler (in `U1b` Schritt 7 behoben).
- `SONST-R2-05` (gelesen): `16-rahmen.js` enthält noch eine eigene, ältere Bibliothekskarte und eigene `kopiere`/`loesche` (ab Zeile ~397), während `41-bibliothek-plus.js` die aktuelle Karte hat. Ob der ältere Teil noch läuft, ist **vermutet** nicht der Fall; nicht nachgesehen. Kandidat für `W1`.
- `SONST-R2-06` (gelesen): `48-import-html.js` und `34-fassungen.js` sind in Runde 1 stark verändert (`U1a`, `K2`, `S1`). `U1c` baut darauf auf. Wenn die Reihenfolge der Merges in Runde 1 sich ändert, ändern sich die Zeilen, nicht die Aufgabe.
- `SONST-R2-07` (gelesen): Die in `UMBAU-REGELN.md` verlangte Mindestschrift 12 px gilt für die Oberfläche, aber `.lw-ueb-marke`, `.lw-ani-marke` und `.lw-aufnahme-marke` sitzen **auf** der Seite (`.lw-seite …`). Ob sie «Papier» oder «Oberfläche» sind, ist nicht geklärt. `U2c` zählt sie als Oberfläche (so wie B); wer das anders liest, nimmt sie aus Schritt 4.
- `SONST-R2-08` (vermutet): Mehrere `IDEE-` aus Runde 2 (`IDEE-02`, `IDEE-03`) wurden von B ohne Gegenprüfung weitergegeben und von mir nicht verifiziert, nur gegen den Code gelesen. Bei `IDEE-02` stimmt die Angabe nur zur Hälfte (Tabellen sind schon im Kontext).

### Was ich nicht geprüft habe und warum
- **Nichts ausgeführt.** Kein Bau, kein Test, kein Browser, kein Playwright-Lauf: Auftrag war eine lesende Entwurfsarbeit. Alle Prüfkriterien sind daher **Entwürfe**; ob sie mit dem heutigen Code rot und nach dem Paket grün werden, muss der Test von C zeigen (Charakterisierungstests zuerst).
- **Nicht alle «gemessen»-Angaben der Quellen** habe ich wiederholt (z. B. `SONST-Q30..32` Test `t23`, `UX-06`/`UX-07` Messungen von C, `UX-08`). Sie stehen als Befund der Quelle.
- **Seitenbilder aus PDFs ohne pdf.js** (`U1b`): Ob die PDF-Werkstatt ohne `lib/` die Art `ersatz` wirklich so verhält wie beschrieben (`43-pdfwerkstatt-renderer.js:212`), habe ich nur gelesen.
- **Schreibbare Insel im festen Block** (`U2b`): Ob sie im Editor ohne Änderung an `10-editor.js` geht, ist nicht geprüft (darum Vorstudie).
- **Ob der Vault im Browser-Test mit einem eingespeisten Index arbeitet** (`U3a`): `V.grund()` verlangt Dateizugriff aus der installierten App (`31-vault-suche.js:38`). Die Testtechnik ist nicht ausprobiert.
- **Word-Export verbundener Zellen** (`U2a`): Dass `45-export-word.js` `cs`/`rs` als `gridSpan`/`vMerge` ausgibt, habe ich nicht nachgelesen (vermutet).
- **`F6`-Ring und `aria-hidden` an schreibbaren Elementen** (`A1a`, `A1b`): Verhalten von Vorlesehilfen (VoiceOver) nicht geprüft; ob die Kopien nach `aria-hidden` noch bedienbar sind, ist offen.
- **Claude-Add-in, `window.claude`, installierte Mac-App, Vault-Dateien:** nicht zugänglich (wie in `etappe-2-funde-a.md` und `-b.md`).
- **Inhalt der Zweige `origin/opus-c/k1-kern`, `…/u1a-frei-gestalten`:** nicht gelesen, nur die Commit-Titel.
- **Rohberichte von A** (`docs/etappe-2-rohberichte/`): nicht gelesen; zu A-Funden nur die Zusammenfassung `etappe-2-funde-a.md`.

### Was ich für unklar halte
- **`U2b` ist das grösste Risiko der Runde.** Wenn die Vorstudie scheitert, bleibt der Dialog (0 Verlust, aber `UX-12` Teil 1 offen). Ob der Auftraggeber das als «erledigt» ansieht, ist seine Entscheidung (Frage 5).
- **Ob «Frei gestalten» (Runde 1, `U1a`) im 162-Seiten-Dossier langsam bleibt** (`SPEC.md` Abschnitt 5, Punkt 4). Betrifft `U1c` indirekt (ein Eingang führt dorthin). Nachmessung in Welle 4.
- **Wie stark der Auftraggeber die 190-px-Leiste mag.** `SOLL-03` hängt davon ab (Frage 6).
- **Ob ein Einführen von «Datei übernehmen» als einzelner Knopf den Auftraggeber verwirrt**, wenn er die vier Menüpunkte gewohnt ist. Die Befehle bleiben über ⌘K (Frage 1).
- **Doppelklick auf Kästen und Formen** ändert eine Gewohnheit (heute Dialog). Eine Rückmeldung nach dem Ausprobieren ist sinnvoll.
- **Schwere der Funde** stuft C bei B-Funden meist eine Stufe niedriger ein (C: «B stuft … fast durchgehend eine Stufe zu hoch ein»). Ich habe die Schwere von C übernommen, nicht die von B.

---

## 7. Hinweis zu den Prüfkriterien
Alle Kriterien sind als Browser-Test oder Modell-Test gedacht (Ja/Nein). Wo sie `git grep` nennen, prüft das `pruefen.sh` oder ein Test mit `child_process`. Wo ein Kriterium nur mit einem eingeschleusten Ersatz für `window.claude` geht (`U4`), steht das beim Paket. Kein Kriterium verlangt etwas, das nur auf dem Mac des Auftraggebers sichtbar ist.

---

## 8. Fragen an den Auftraggeber (höchstens acht, jede mit Empfehlung)

**Antworten des Auftraggebers (9.12.2026, im Gespräch mit A): alle acht Fragen nach Empfehlung entschieden.**

| Frage | Entscheid |
|---|---|
| 1 | Ja: ein Knopf «Datei übernehmen», Dateiart wird erkannt, Ziehen in die Bibliothek (Variante A) |
| 2 | Ja: «Lernpfad-Dossier» verschwindet aus «Neues Dokument» (Variante A) |
| 3 | PDF-Übernahme ergibt immer ein neues Dokument (Variante A) |
| 4 | Ja: Zeilen und Spalten gehen auch bei verbundenen Zellen, keine neuen Befehle zum Verbinden oder Trennen (Variante A) |
| 5 | Ja: Doppelklick schreibt direkt auf der Seite, Dialog bleibt, mit Vorstudie; scheitert sie, bleibt der Dialog (Variante A) |
| 6 | (a) Ja: «Kasten» überall, wo der Didaktik-Kasten gemeint ist, «Baustein» nur für gespeicherte Vorlagen. (b) Ja: die rechte Leiste bleibt schmal |
| 7 | Ja: ein Feld für freie Aufträge plus Auswahl «Vorlage …» mit vier Vorlagen (Variante A) |
| 8 | Ja: Meldungen mit Knopf bleiben stehen und sind mit F6 erreichbar, kein Meldungsverlauf (Variante A) |

**Nachtrag (9.12.2026, Entscheid des Auftraggebers im Gespräch mit A, Antwort «deine empfehlungen»): Tabelle aus Excel einfügen.** In Runde 1 bleibt es bei der Lösung von `F2` (`SONST-Q17`): je Tabellenzeile ein Absatz, die Zellen durch Leerraum getrennt. Für Runde 2 ist als Wunsch vorgemerkt: Beim Einfügen einer aus Excel oder dem Web kopierten Tabelle entsteht eine echte Tabelle im Dokument. **Stand (9.12.2026): als Paket `U2d` spezifiziert (Abschnitt 3), in Konflikt-Matrix und Wellenplan aufgenommen (Abschnitt 4).** B hat gegengelesen und bestätigt: eigenes Paket, nach `U2a` (Issue #19, Kommentar 7554536157).

**Nachtrag 2 (9.12.2026, Entscheid des Auftraggebers im Gespräch mit A, Antwort «1, ja»): Lösungsseiten in der Fassung «Lernende» bei allen Wegen.** Frage von C aus PR #30: Im HTML-Export von «Original 1:1» und bei «Frei gestalten» sind die Lösungsseiten eines Lernpfads in der Fassung «Lernende» noch enthalten (von C gemeldet, von A nicht nachgemessen). Der Auftraggeber will, dass sie auch dort wegfallen. **Stand (9.12.2026): als Paket `F3b` spezifiziert (Abschnitt 3, nach `A1b`), drei Fragen dazu vom Auftraggeber beantwortet («1a. 2. a. 3. a.»); Freigabe zum Bau erteilt («ja zum bau»).** Der folgende Text ist der Stand vor der Spezifikation: Vorschlag von C (gelesen im PR, nicht geprüft): im HTML-Dossier in der Fassung «lern» die `section.page` mit der Band-Marke «LÖSUNG» entfernen; bei «Frei gestalten» die Lösungsseiten beim Import mit `fassung='lehr'` markieren. Betroffene Dateien, Aufwand und Prüfkriterien sind nicht festgelegt.

Damit gelten in den Paketen die Fassungen «nach Empfehlung»; die bedingten Kriterien in `U1c` (`UX-11`) und `U3b` (Wortregel) sind Pflicht. Die Gegenprüfung durch B liegt vor und ist eingearbeitet. Der Auftraggeber hat die Spezifikation am 9.12.2026 freigegeben. Gebaut wird nach Abschluss von Runde 1.

Die Fragen betreffen nur Stellen, an denen zwei Lesarten zu **verschiedenen Ergebnissen** führen. Wo keine Antwort kommt, gilt die jeweils vorsichtigere Lesart (heutiges Verhalten bleibt).

1. **Ein Knopf für alle Dateien?** Heute zeigt «Datei übernehmen» eine Liste (Word, PowerPoint, HTML, Projektdatei); PDFs gehen über einen eigenen Knopf «PDF-Werkstatt». *Variante A:* Ein einziger Knopf «Datei übernehmen», das Werkzeug erkennt selbst, was es ist, und man kann Dateien auch einfach auf die Bibliothek ziehen; eine PDF öffnet die PDF-Werkstatt. Die vier alten Einträge bleiben über ⌘K erreichbar. *Variante B:* Die Liste bleibt, nur das Ziehen kommt dazu. **Empfehlung: A** (weniger Knöpfe, nichts geht verloren). → `U1c`.
2. **«Neues Dokument» und «Lernpfad-Dossier»:** In «Neues Dokument» gibt es die Wahl «Lernpfad-Dossier», die nur die Dateiwahl öffnet (dasselbe wie «Datei übernehmen»). Soll sie verschwinden? *Variante A:* Ja, ein Weg weniger. *Variante B:* Sie bleibt (steht so seit dem Umbau B11). **Empfehlung: A**, weil Frage 1 denselben Weg bietet. → `U1c`.
3. **PDF ins Dokument übernehmen:** Das Ergebnis ist *Variante A:* immer ein neues Dokument in der Bibliothek (das offene Dokument bleibt, wie es ist), oder *Variante B:* es wird in das offene Dokument eingefügt. **Empfehlung: A** (einfacher, nichts im offenen Dokument kann kaputtgehen). → `U1b`.
4. **Verbundene Tabellenzellen:** Heute sperren verbundene Zellen alle Zeilen- und Spaltenbefehle. *Variante A:* Zeilen und Spalten einfügen und löschen sollen auch dann gehen, Sortieren bleibt gesperrt. *Variante B:* Zusätzlich neue Befehle «Zellen verbinden» und «Zellen trennen» (2 neue Knöpfe). **Empfehlung: A.** → `U2a`.
5. **Kästen und Formen schreiben:** Heute öffnet ein Doppelklick einen Dialog (im Code als bewusste Abweichung von Word vermerkt). *Variante A:* Doppelklick schreibt direkt auf der Seite, der Dialog bleibt über Rechtsklick und Enter. *Variante B:* Es bleibt beim Dialog. Dazu: Das ist das grösste Paket der Runde und könnte scheitern (dann bleibt der Dialog). Soll es in Runde 2 bleiben? **Empfehlung: A, in Runde 2 mit Vorstudie.** → `U2b`.
6. **Wörter und rechte Leiste:** (a) Im Band heisst es «Kasten», im Rechtsklickmenü und in Meldungen «Baustein», obwohl dasselbe gemeint ist. Soll überall «Kasten» stehen, wo der Didaktik-Kasten gemeint ist? Das Wort «Baustein» bleibt für gespeicherte Vorlagen. *Oder* es bleibt, wie es ist (deine Fachwörter). (b) Die rechte Leiste ist mit Absicht schmal (190 px, 7 Reiter nur mit Symbol). Soll sie so bleiben? **Empfehlung: (a) vereinheitlichen, (b) so lassen.** → `U3b`.
7. **Claude-Reiter, wie viel mehr?** *Variante A:* ein Feld für freie Aufträge plus eine Auswahl «Vorlage …» mit vier Vorlagen (3 neue Bedienelemente), die manuellen Wege zugeklappt. *Variante B:* nur das Feld. *Variante C:* fünf eigene Knöpfe, wie `IDEE-01` vorschlägt. *Variante D:* ein eigener Chat-Bereich (hängt an der Claude-Laufzeit, in Runde 2 nicht prüfbar und nicht enthalten). **Empfehlung: A.** Ob das «gleich viel kann wie das Claude-Add-in», kann ich nicht beurteilen. → `U4`.
8. **Meldungen mit Knopf («Bericht zeigen» usw.):** *Variante A:* Sie bleiben stehen, bis man sie schliesst, und sind mit der Tastatur (F6) erreichbar. *Variante B:* Zusätzlich ein Verlauf der letzten Meldungen (ein neuer Bedienteil). **Empfehlung: A.** → `A1b`.
