<!-- Rohbericht von Subagent #1 (Sonnet), unverändert. Befund des Subagenten. Was A nachgeprüft hat, steht in docs/etappe-1-karte.md. -->

# Bericht a-karte-struktur (Etappe 1): Struktur und Architektur von `ziel/`

Gekennzeichnet wird so:
- **gelesen** = im Code gesehen, mit `Datei:Zeile`.
- **vermutet** = nicht belegt.
- Gemessen habe ich nichts, ich habe nichts ausgeführt.
- Zeilenzahlen kommen aus einer Grep-Zählung (`^`). Die Summen stimmen mit den Messwerten der Leitung überein: JS 100 193 Zeilen in 153 Dateien, CSS 4 170 Zeilen in 81 Dateien (gelesen).
- Die «Zweck»-Sätze der Tabelle stammen aus dem Kopfkommentar (`Z.1ff`) der jeweiligen Datei. Den Funktionsrumpf habe ich nur dort geprüft, wo unten eine Zeile genannt ist.
- Die Reihenfolge in `src/REIHENFOLGE.json` hat 240 Zeilen. Davon sind 239 Einträge: Kopf, 81 CSS, 3 HTML-Teile, 153 JS, Ende. Die Zahl der Leitung stimmt (gelesen, `REIHENFOLGE.json:1-241`).

---

## 1. Überblick: Wie wird aus `src/` die Seite?

**Bauen** (gelesen, `ziel/bauen.py`):
- Z.5-9: `bauen.py` liest `REIHENFOLGE.json` und fügt alle 239 Teile mit `"\n"` zu **einer** `neu/index.html` zusammen. Es gibt kein Bündeln, kein Minifizieren und keine Module.
- Z.7-8: Es prüft nur, dass im JS kein `</script` vorkommt.
- Z.12-13: `original/lib` und `original/schriften` werden nach `neu/lib` und `neu/schriften` kopiert, wenn es sie dort noch nicht gibt.
- Z.15-26: Optional werden `lib-neu/`, `schriften-neu/`, `material/` und `material-bau/verzeichnis/*.json` mitgenommen. Keiner dieser Ordner liegt in `ziel/` (Glob).
- Z.27: Ausgabe ist die Bytezahl plus SHA-256.

**Aufbau der Seite** (gelesen):

| Teil | Datei | Inhalt |
|---|---|---|
| 1 | `rest/00-kopf.html` | `<!DOCTYPE>`, `<html lang="de-CH">`, `<head>`, Favicon (Data-URL), `claude-artifacts-manifest` (Z.8, Rechte `full-access`, `shortcuts`, `notifications`, `menu-bar`, `overlay`), `<style>` mit `@font-face` für 8 Schriftfamilien (Z.11-31) |
| 2 | 81 × `css/*.css` | im selben `<style>`-Block |
| 3 | `rest/10-nach-css.html` | nur `</style></head>` |
| 4 | `rest/20-geruest.html` (158 Z.) | `<body>`: SVG-Symbolvorrat (`<symbol id="s-…">`, Z.2-57), Raum-Hintergrund, Gerüst, Dialog-, Menü- und Toast-Anker |
| 5 | `rest/30-daten.html` (3 Z.) | zwei JSON-Blöcke: `lw-daten-funktionen` (68 Funktionen W1…P30 mit Stand je Vergleichsprogramm) und `lw-daten-dc-befehle` (englische Befehlsliste von «DesignCraft», ein InDesign-Vorbild). Die Zeile 3 öffnet `<script>`. |
| 6 | 153 × `js/*.js` | ein einziger Inline-`<script>`-Block |
| 7 | `rest/90-ende.html` (42 Z., 3 MB) | beginnt mit `</script>`. Danach 7 Blöcke `<script type="text/plain" data-url=… data-enc=…>` mit eingebetteten Bibliotheken und Schriften, dann `</body></html>` |

**Eingebettet** (gelesen, `90-ende.html:2,4,17,34,38,39,40`) sind nur diese 7 Teile:
- `fontkit.umd.min.js`
- `jszip.min.js`
- `pdf-lib.min.js`
- `pptxgen.bundle.js`
- `InterVariable.woff2`
- `InterVariable-Italic.woff2`
- `Questrial-Regular.ttf`

Alle anderen Bibliotheken liegen als Nebendateien in `lib/` und werden bei Bedarf geladen (Abschnitt 7).

**Wichtig für Prüfer** (gelesen): Weil alle JS-Dateien in einem Skript stehen, bricht ein Syntaxfehler in einer einzigen Datei den ganzen Start ab (vermutet für die Folge, gelesen für die Struktur). `pruefen.sh:5` prüft jede JS-Datei mit `node --check`. Ausgeführt ist es nicht (`README.md:33`).

**Start** (gelesen):
1. Jede Datei ist eine IIFE `(function(){'use strict'; var LW = window.LW …})()`. Nur `00-kern.js:4` legt `window.LW` an. Top-Level-`var` oder `function` gibt es ausser in `86-sprache-lib.js` und `87-sprache-daten.js` nirgends. Dort habe ich es nicht geprüft.
2. `99-start.js:3-7` ruft `LW.start()` bei `DOMContentLoaded` oder sofort, wenn das Dokument schon geladen ist. Bei einem Fehler schreibt es «Das Werkzeug konnte nicht starten: …» an den Anfang des `body`.
3. `LW.start` ist `start` in `16-rahmen.js:674-731`. Es setzt `data-modus="bearbeiten"` und bindet Modus-Knöpfe, Sprungmarke und Tastenkürzel. Dann folgen `LW.melde('start')`, `LW.zeigeAnsicht('bibliothek')` und «Die Ablage wird geöffnet …». Nach `A.bereit` zeichnet es die Bibliothek und meldet `'bereit'`.
4. `20-app.js` startet nicht selbst. Es hängt sich an die Desktop-App (`claude.use('desktop')`, `20-app.js:1`, `:467`). `20-app.js:3` sagt selbst: «Nichts hier ist in der echten App geprüft; getestet ist nur mit einem Nachbau (tests/test_app.py)». Dieser Test liegt nicht in `ziel/`.

---

## 2. Schichten und Modulgruppen: alle 153 JS-Dateien

### 2a. Gruppenübersicht

| Kürzel | Gruppe | Dateien | Zweck | Beleg |
|---|---|---|---|---|
| KE | Kern | 6 | Namensraum, Ereignisse, Rückgängig, Befehle, UI-Bausteine, Glas-Design, Symbole, Start | `00-kern.js:1`, `02-ui.js:1`, `03-glas.js:1-15`, `99-start.js:1` |
| AB | Ablage und App-Anschluss | 6 | Speichern (Konto-DB, Browser, Datei), Fassungen, Desktop-App, Vault-Suche, Bibliothek | `04-ablage.js:1-56`, `03-ablage-datei.js:1` |
| MO | Datenmodell | 8 | Dokument, Formatvorlagen, Story, Kaskade, Migration, Abschnitte, Medien, Feld | `06-modell.js:1`, `06b-story.js:1`, `06d-migrationen.js:1-11` |
| ED | Editor und Textwerkzeuge | 16 | Seiten zeichnen, Tippen, Fluss, Text- und Absatzformat, Tabellen, Suchen, Zählen | `10-editor.js:1` |
| OB | Objekte und Zeichnen | 19 | Rahmen, Formen, Ebenen, Hilfslinien, Anker, Bilder, Symbole, Werkzeugleiste | `13-objekte.js:1-4` |
| BA | Menüband | 9 | Office-ähnliches Band mit Reitern, Kontextreitern, Überlauf, Tastenhinweisen | `14c-band-daten.js:1-30` |
| OF | Rahmen und Oberfläche | 15 | Ansichten, Kopf, Seitenleiste, Panel, Bereiche, Befehlsfeld, Zoom, Statusleiste, Funktionsverzeichnis | `16-rahmen.js:1`, `17b-bereiche.js:1-3` |
| DB | Dossier-Bausteine | 9 | Felder, Seriendruck, Barrierefreiheit, Kopf-/Fusszeile, Fussnoten, Verzeichnisse, Verweise, Fassungen, Bausteine | `07-dossier.js:1-4` |
| IE | Import und Export | 10 | PDF, PowerPoint, Word, HTML, PDF-Werkstatt, Handzettel | je `Z.1` |
| LP | Lernpfad-Dossiers | 13 | HTML-Dossier 1:1, Lernpfad-Import, Bearbeiten, Kasten-Bausteine, Zeichner, PDF, Suchen | `59-lernpfad.js:1`, `35-htmldossier.js:1` |
| PR | Präsentation | 14 | Vorführen, Folien, Master, Muster, Notizen, Referent, Übergänge, Animationen, Medien, Zeichnen, Aufnahme | `15-schau.js:1-3`, `66-folien.js:1` |
| VD | Vorlagen und Designs | 5 | Designs, Vorlagenpakete (Daten), 16 Seitenvorlagen | `68b-vorlagenpakete.js:1`, `69-seitenvorlagen.js:1` |
| SP | Sprache | 9 | Silbentrennung, Rechtschreibung (Hunspell/WASM), Autokorrektur, Stilsuche, Wellen, Vorlesen | `88-sprache.js:1`, `89-sprache-rechtschreibung.js:1` |
| HI | Claude-Hilfen | 3 | Einzige Stelle, die Claude fragt (Grammatik, Synonyme, Übersetzen) | `90-hilfe-adapter.js:1-5` |
| PF | Prüfregeln | 3 | Regeltabelle, Prüfung auf freiem Text, Prüfung für Lernpfad | `80-pruefregeln.js:1` |
| GR | Grafik | 4 | Diagramme (Chart.js), Mermaid, Formeln (MathJax) | `83-grafik.js:1` |
| UE | Überarbeiten und Schutz | 3 | Dokumente vergleichen, Kommentare, Schutz | je `Z.1` |
| MA | Material | 1 | Fenster «Material», Schwebe-Auswahl | `98b-material.js:1` |
| | **Summe** | **153** | | |

### 2b. Alle 153 Dateien in Ladereihenfolge (`REIHENFOLGE.json`)

Die Nummer ist die Position unter den JS-Dateien. «Z.» steht für Zeilen.

| Nr | Datei | Z. | Gr. | Zweck (Kopfkommentar `Z.1ff`) |
|---|---|---|---|---|
| 1 | 00-kern.js | 808 | KE | Namensraum `LW`, Ereignisse, Rückgängig, Befehle, Fehlertexte, Inline-HTML säubern, Blocktypen, Skript-Nachladen, Download |
| 2 | 00b-zitat-einfuegen.js | 899 | ED | Eigene Fremdherkunft: `window.einfuegenHtml(html, {…})` (Zitat einfügen), früh geladen, merkt die Schreibmarke |
| 3 | 01-lib-eingebettet.js | 97 | KE | Liest die in `90-ende.html` eingebetteten Bibliotheken und Schriften (`LW.eingebettet`, `LW.holeDatei`), meldet Inter und Questrial an |
| 4 | 02-ui.js | 531 | KE | Bausteine der Oberfläche: Element, Knopf, Dialog, Menü, Toast, Bericht, Fortschritt |
| 5 | 03-ablage-datei.js | 230 | AB | Dateien statt Datenbank als Unterlage für `LW.ablage` (nur in der App mit Recht «Dateien») |
| 6 | 03-glas.js | 419 | KE | Verhalten des Glas-Designs: ruhig/deckend, Stimmung, gleitende Markierung, Seitenbereich fixieren/zuklappen |
| 7 | 04-ablage.js | 695 | AB | Dokumente dauerhaft speichern (Konto-DB, sonst Browser, sonst Datei), Fassungen, Medien, Sammlungen |
| 8 | 05-symbole.js | 88 | KE | Liniensymbole für Band und andere |
| 9 | 06-modell.js | 669 | MO | Dokument anlegen, Formatvorlagen, Layouts, Listen-Nummern, Farben, Migration Stufe 1/2 |
| 10 | 06b-story.js | 400 | MO | Story-Modell: Text verketteter Rahmen liegt in `doc.stories[id].bloecke` |
| 11 | 06c-kaskade.js | 578 | MO | Formatvorlagen-Kaskade («basiert auf») als reine Funktion |
| 12 | 06d-migrationen.js | 166 | MO | Migrationstabelle für bestehende Dokumente, Invarianten, Trockenlauf |
| 13 | 07-dossier.js | 528 | MO | Grundlagen fürs Dossier: Überschriften, Fussnoten, Abbildungen, Verweistexte, Fassungs-Filter; keine Oberfläche |
| 14 | 08-medien.js | 187 | MO | Bilder laden, verkleinern, in der Ablage halten; Blocktyp `bild` |
| 15 | 09-feld.js | 64 | MO | Blocktyp `feld` (Ausfüllfeld), nur Darstellung |
| 16 | 10-editor.js | 1189 | ED | Seiten zeichnen, direktes Schreiben, DOM↔Modell, Auswahl, Zoom, Überlauf-Hinweis (`LW.editor`) |
| 17 | 10d-fluss.js | 670 | ED | Text fliesst absatzweise durch eine Kette verketteter Rahmen |
| 18 | 07b-abschnitte.js | 194 | MO | Abschnitte als Marke im Text |
| 19 | 10b-zitat-anbindung.js | 49 | ED | `LW.einfuegenHtml`: bindet `window.einfuegenHtml` an den Editor an (gelesen, ganze Datei) |
| 20 | 10c-ferne-seiten.js | 57 | ED | Seiten weit ausserhalb des Sichtfelds bekommen Klasse `lw-fern` (`content-visibility`) |
| 21 | 11-seiten.js | 686 | OF | Seitenbereich links: Umschalter Seiten/Gliederung/Ziele, Seitenkarten, Lernziele, Seiten anlegen, kopieren |
| 22 | 11b-bogen.js | 194 | ED | Druckbogen (Doppelseiten) |
| 23 | 12-text.js | 668 | ED | Zeichenformat, Textmarker, Formatvorlagen, Format übertragen, Listen |
| 24 | 12c-nummerierung.js | 442 | ED | Nummerierung als Definition mit Ebenen und Instanz |
| 25 | 12b-autofit.js | 242 | ED | AutoFit für Textrahmen («Text verkleinern», «Form an Text») |
| 26 | 13-objekte.js | 1328 | OB | Objekte auf der Seite: Rahmentypen (`LW.rahmentyp`), Auswahl, Verschieben, Grösse, Reihenfolge, Sprünge (`LW.objekte`) |
| 27 | 13h-gruppen.js | 115 | OB | Gruppe drehen, skalieren, spiegeln |
| 28 | 13b-fuehrungslinien.js | 370 | OB | Intelligente Führungslinien |
| 29 | 13c-rahmenstil.js | 367 | OB | Rahmen gestalten: Füllung, Kontur, Ecken, Deckkraft, Innenabstand |
| 30 | 13i-objektformate.js | 334 | OB | Objekt-, Tabellen- und Zellenformate |
| 31 | 13d-ketten.js | 261 | OB | Textrahmen mit der Maus verketten, Schreiben über die Rahmengrenze |
| 32 | 13e-umfluss.js | 364 | OB | Textumfluss um Objekte |
| 33 | 13f-ebenen.js | 255 | OB | Ebenen als Schicht über alle Seiten; hängt sich in `13-objekte.js` ein (`:201-221`) |
| 34 | 13g-hilfslinien.js | 384 | OB | Hilfslinien und Raster; Haken `rastQuellen` in `13-objekte.js` (`:274`) |
| 35 | 13i-anker.js | 471 | OB | Verankerte Objekte (am Absatz) |
| 36 | 14-band.js | 520 | BA | Funktionsdaten (68 Funktionen aus JSON), Befehlsdaten, Band-Klappe, Verlaufsknöpfe, `LW.bandHilfen` |
| 37 | 14i-band-befehle.js | 204 | BA | Fehlende Zeichen-, Absatz- und Bandbefehle |
| 38 | 14c-band-daten.js | 833 | BA | Datenformat und Reiterzuordnung (`LW.BAND_O`, `LW.bandO_T`, `LW.bandO_G`) |
| 39 | 14d-band-zeichner.js | 834 | BA | Zeichner für das Menüband |
| 40 | 14e-band-kontext.js | 357 | BA | Kontextreiter |
| 41 | 14f-band-katalog.js | 250 | BA | Vorschau-Kataloge im Band |
| 42 | 14f-band-praesentation.js | 691 | BA | Präsentationsreiter wie PowerPoint |
| 43 | 14g-band-ueberlauf.js | 307 | BA | Band-Überlauf mit Priorität bei schmalem Fenster |
| 44 | 14h-band-tastenhinweise.js | 158 | BA | Alt-Tastenhinweise über Reitern und Knöpfen |
| 45 | 15-schau.js | 456 | PR | Vorführ-Bühne; Pakete hängen sich ein (Ansicht, Ablauf, Übergang, Leiste, Menü, Tasten) (`:1-30`) |
| 46 | 16-rahmen.js | 732 | OF | Ansichten, obere Leiste, Bibliothek, Autospeichern, Statuszeile, Tastenkürzel, **`LW.start`** |
| 47 | 16b-schnellzugriff.js | 242 | OF | Schnellzugriffsleiste links im Kopf |
| 48 | 17b-bereiche.js | 358 | OF | Register `LW.bereiche`: andockbare, einklappbare Bereiche rechts, Stapeln |
| 49 | 17-panel.js | 654 | OF | Panel rechts (Eigenschaften, Hinweise, Claude, Vaults), Export-Ansicht, Rechtsklick-Menü |
| 50 | 17c-bereich-formatvorlagen.js | 224 | OF | Bereich «Formatvorlagen» (registriert in `LW.bereiche`) |
| 51 | 17d-bereich-auswahl.js | 430 | OF | Bereich «Auswahl» |
| 52 | 17e-bereich-verlauf.js | 103 | OF | Bereich «Verlauf» (Rückgängig-Liste) |
| 53 | 18-befehlsfeld.js | 220 | OF | Befehle und Suche (⌘K) |
| 54 | 19-zoomleiste.js | 116 | OF | Untere Leiste der Dokumentfläche (Zoom) |
| 55 | 19b-statusleiste.js | 227 | OF | Statusleiste wie Word (Seitenzahl, Sprache, Ansicht, Zoomregler) |
| 56 | 19c-bereichssprung.js | 129 | OF | Bereichssprung mit F6 |
| 57 | 20-app.js | 481 | AB | Anschluss an die Desktop-App: feste Ordner, Sicherung, Drucken, Mitteilungen, App-Menü, Installieren |
| 58 | 30-tabellen.js | 710 | ED | Tabellen: einfügen, Tab-Sprung, Zeilen/Spalten, Kopfzeile, Sortieren, Teilen |
| 59 | 31-vault-suche.js | 946 | AB | Volltextsuche in drei Obsidian-Vaults (Markdown) auf dem Mac, nur lesend |
| 60 | 32-suchen.js | 400 | ED | Suchen und Ersetzen (Custom Highlight API) |
| 61 | 33-zaehlen.js | 157 | ED | Wörter und Zeichen zählen |
| 62 | 34-fassungen.js | 488 | AB | Sichern, frühere Fassungen, Projektdatei speichern und laden |
| 63 | 35-htmldossier.js | 203 | LP | Lernpfad-Dossier im Original (1:1) behalten, zeigen, Text ändern, speichern, drucken |
| 64 | 36-felder.js | 270 | DB | Ausfüllfelder: einfügen, bearbeiten, Übersicht, Hinweise |
| 65 | 37-serie.js | 479 | DB | Seriendruck: Vorlage + Liste → je Zeile eine Kopie |
| 66 | 38-barrierefrei.js | 415 | DB | Alternativtext für Bilder, Prüfung auf Barrierefreiheit |
| 67 | 40-export-pdf.js | 2114 | IE | PDF und Broschüre (pdf-lib, fontkit; baut WOFF2 zu TrueType um) |
| 68 | 41-bibliothek-plus.js | 370 | AB | Bibliothek mit Papierkorb, Kopie für neue Klasse, Gruppieren, Filtern |
| 69 | 42-export-pptx.js | 2116 | IE | Als PowerPoint speichern (PptxGenJS, JSZip) |
| 70 | 43-pdfwerkstatt-kern.js | 387 | IE | PDF-Werkstatt, Rechenteil (nur pdf-lib) |
| 71 | 43-pdfwerkstatt-renderer.js | 229 | IE | PDF-Werkstatt, Seitenvorschau mit pdf.js oder eigenem Ersatz (`:1-24`) |
| 72 | 43-pdfwerkstatt.js | 405 | IE | PDF-Werkstatt, Oberfläche und Befehl |
| 73 | 44-import-word.js | 1599 | IE | Word-Datei (.docx) als neues Dokument übernehmen (mammoth, JSZip) |
| 74 | 45-export-word.js | 2366 | IE | Als Word-Datei speichern (docx 9.16.0, JSZip) |
| 75 | 46-import-pptx.js | 514 | IE | PowerPoint-Datei als neue Präsentation übernehmen (pptxtojson, JSZip) |
| 76 | 47-direktformat.js | 169 | ED | Direktes Formatieren (Schriftart, Grösse, Farbe), Zeilenabstand |
| 77 | 48-import-html.js | 782 | IE | HTML-Dossier als neues Dokument übernehmen (DOMParser, keine Bibliothek) |
| 78 | 48-lp-import-arten.js | 745 | LP | Bausteinarten des Lernpfad-Imports (Port aus Python-Studio) |
| 79 | 48-lp-import.js | 1668 | LP | Lernpfad-Dossier (HTML aus dem Generator) ins Studio-Modell übernehmen |
| 80 | 49-lp-frei.js | 1267 | LP | Dossier «Frei gestalten»: jedes Element ein frei beweglicher Rahmen |
| 81 | 49-beamer.js | 305 | PR | «Beamer einrichten» (Wunschfunktion, Vorbau) |
| 82 | 50-funktionen.js | 157 | OF | Ansicht «Funktionsverzeichnis» (68 Funktionen, 568 DesignCraft-Befehle) |
| 83 | 51-kopffuss.js | 299 | DB | Kopf- und Fusszeile mit Seitenzahl |
| 84 | 52-fussnoten.js | 221 | DB | Fussnoten |
| 85 | 53-verzeichnis.js | 208 | DB | Inhalts-, Stichwort- und Abbildungsverzeichnis |
| 86 | 54-navigation.js | 254 | OF | Gliederung im Seitenbereich (Überschriften, Suche, Sprung, Abschnitte verschieben) |
| 87 | 54b-navigation-suchen.js | 291 | OF | Reiter «Suchen» im Navigationsbereich links |
| 88 | 55-verweise.js | 631 | DB | Links, Sprünge, Querverweise, Stichworte, Bildbeschriftung |
| 89 | 56-fassung.js | 365 | DB | Lehr- und Lernendenfassung zuweisen und überblicken |
| 90 | 57-bausteine.js | 354 | DB | Bausteine wiederverwenden: sichern, Sammlung, einfügen |
| 91 | 58-vorrat.js | 26 | OB | Daten: 146 Lucide-Symbole und Designs (`LW.vorrat`), «erzeugt, nicht von Hand ändern» (Zeilen sehr lang, 3 000+ Zeichen) |
| 92 | 58-werkzeugleiste.js | 740 | OB | Werkzeugleiste am linken Rand der Dokumentfläche |
| 93 | 58c-zeichenwerkzeuge.js | 352 | OB | Flyout-Untermenü und Zieh-Werkzeuge |
| 94 | 59-kasten-daten.js | 58 | LP | Tabelle der Kasten-Arten (Daten); setzt `window.LW = window.LW \|\| {}` (`:6`) |
| 95 | 59-kasten.js | 431 | LP | Baustein «Kasten» als Blocktyp `kasten` |
| 96 | 59-lernpfad.js | 526 | LP | Lernpfad-Dossier bearbeitbar im Werkzeug (`LW.lernpfad`, Blocktyp `lp`) |
| 97 | 59-lp-einfuegen.js | 695 | LP | Lernpfad: Bausteine und Seiten einfügen, Teile und Zonen |
| 98 | 59-lp-export.js | 507 | LP | Lernpfad-Dokumente in Word, PowerPoint, Suche, Sprachprüfung |
| 99 | 59-lp-pdf.js | 228 | LP | PDF-Treue für Lernpfad-Dossiers (`LW.lpPdf`) |
| 100 | 59-lp-suchen.js | 80 | LP | Lernpfad-Bausteine für Suchen/Ersetzen und Rechtschreibung |
| 101 | 59-lp-zeichner.js | 1283 | LP | Zeichner für Lernpfad-Dossiers (`LW.lpZeichner`) |
| 102 | 59-sonderbausteine.js | 84 | LP | Sonderdarstellung für Kasten-Arten (Zeitkopf, Band, Lernzielleiste, Weiter-Leiste) |
| 103 | 60-absatzmarken.js | 701 | ED | Absatzmarken (¶ ↵ · →) |
| 104 | 60-bilder.js | 689 | OB | Bilder-Werkzeug: einfügen, ersetzen, zuschneiden, drehen, Alternativtext |
| 105 | 61-spruenge.js | 321 | OB | Links und Sprungknöpfe |
| 106 | 62-formen.js | 892 | OB | Formen, Linien, Pfeile (Rahmentyp `form`) |
| 107 | 63-ausrichten.js | 157 | OB | Ausrichten, verteilen, Reihenfolge, Grösse angleichen, drehen |
| 108 | 64-symbole.js | 391 | OB | Symbole und Bausteine |
| 109 | 65-schaubild.js | 782 | OB | Schaubilder (wie SmartArt) |
| 110 | 66-folien.js | 377 | PR | Folienformat, Folienlayouts, Foliennummern |
| 111 | 67-master.js | 289 | PR | Folienmaster: Hintergrund, feste Elemente, Platzhalter |
| 112 | 67b-muster.js | 340 | PR | Mehrere Muster mit Basis, Überschreiben, Lösen, Zurücksetzen |
| 113 | 67b-musteransicht.js | 207 | PR | Musteransicht wie PowerPoint «Folienmaster» |
| 114 | 68-designs.js | 247 | VD | Designs: Galerie, eigene Farben, Anwenden in einem Schritt |
| 115 | 68b-vorlagenpakete.js | 723 | VD | Vorlagen und Designsysteme (Pakete anwenden, prüfen) |
| 116 | 68c-vorlagenpakete-daten.js | 101 | VD | Daten der Vorlagenpakete (erzeugt, nur Daten; Zeilen sehr lang) |
| 117 | 69-seitenvorlagen-daten.js | 71 | VD | Daten der 16 Seitenvorlagen |
| 118 | 69-seitenvorlagen.js | 190 | VD | Seitenvorlagen, Querformat, Schrift Century Gothic |
| 119 | 70-notizen.js | 159 | PR | Notizen unter Folie oder Seite, Lösungen der Seite |
| 120 | 71-referent.js | 328 | PR | Referentenansicht, Kopplung mit zweitem Fenster |
| 121 | 72-uebergaenge.js | 281 | PR | Folienübergänge |
| 122 | 73-animationen.js | 442 | PR | Animationen auf der Folie |
| 123 | 74-medien.js | 396 | PR | Video und Audio (Rahmentyp `medium`) |
| 124 | 75-zeichnen.js | 352 | PR | Zeichnen und Laserpunkt in der Vorführung (Rahmentyp `zeichnung`) |
| 125 | 76-handzettel.js | 410 | IE | Handzettel als PDF |
| 126 | 77-aufnahme.js | 513 | PR | Sprachaufnahme je Folie, Video der Vorführung |
| 127 | 78-schwebe.js | 440 | PR | Nur in der App: schwebendes Fenster (Notizen, Uhr, Stoppuhr), Laserpunkt, Stift |
| 128 | 79-lineal.js | 378 | ED | Lineal mit ziehbaren Einzugsmarken |
| 129 | 80-pruefregeln-daten.js | 658 | PF | Regeltabelle der Prüfregeln (Daten) |
| 130 | 80-pruefregeln-lp.js | 971 | PF | Prüfregeln für Lernpfad-Dokumente |
| 131 | 80-pruefregeln.js | 774 | PF | Prüfregeln auf freiem Text, Zeitbilanz, Lernziele-Abdeckung |
| 132 | 81-stilsuche.js | 295 | SP | Stilsuche: ß, gerade Anführungszeichen, doppelte Leerzeichen, Du-Form |
| 133 | 82-autotext.js | 198 | SP | AutoText: Kürzel → Textbaustein (Tab/F3) |
| 134 | 83-grafik.js | 168 | GR | Gemeinsamer Unterbau für Diagramme und Formeln |
| 135 | 84-diagramme.js | 595 | GR | Diagramme aus Zahlen (Chart.js) |
| 136 | 84b-mermaid.js | 532 | GR | Diagramme aus Text (Mermaid 11.17.2) |
| 137 | 85-formeln.js | 235 | GR | Formeln (MathJax) |
| 138 | 86-sprache-lib.js | 518 | SP | Bibliothekscode (hyphen, hunspell-wasm), Mini-Lader `LW.sprache.lib` |
| 139 | 87-sprache-daten.js | 27929 | SP | Daten: Trennmuster, Autokorrektur-Liste, Wörterbuch, `hunspell.wasm` als Base64 (nur Kopf gelesen, `Z.1-30`) |
| 140 | 88-sprache.js | 255 | SP | Silbentrennung, Lesbarkeit, Autokorrektur |
| 141 | 89-sprache-rechtschreibung.js | 464 | SP | Rechtschreibprüfung mit Hunspell (WASM), ohne Netz |
| 142 | 90-hilfe-adapter.js | 308 | HI | Adapter «Claude-Hilfen»: einzige Stelle, die Claude fragt (`LW.faehigkeit('sample')`) |
| 143 | 91-hilfe-auftraege.js | 160 | HI | Anfragen an Claude bauen, Antworten prüfen |
| 144 | 92-hilfe.js | 568 | HI | Grammatik prüfen, Synonyme, Übersetzen (Oberfläche) |
| 145 | 93-vergleich.js | 899 | UE | Dokumente vergleichen |
| 146 | 94-sonderzeichen.js | 115 | SP | Sonderzeichen einfügen |
| 147 | 95-vorlesen.js | 582 | SP | Vorlesen mit der Gerätestimme (`speechSynthesis`) |
| 148 | 96-kommentare.js | 830 | UE | Kommentare wie in Word; umhüllt `LW.aendern` (`:173-187`) |
| 149 | 97-schutz.js | 527 | UE | Dokument schützen; umhüllt viele Kernfunktionen (`:433-505`, siehe 4) |
| 150 | 98-wellen.js | 315 | SP | Wellenlinien unter unbekannten Wörtern (Custom Highlight API) |
| 151 | 98b-material.js | 1548 | MA | Fenster «Material», Schwebe-Auswahl; lädt `material/*.json` (`:7,370,379,614,639`) |
| 152 | 21b-seitengestalt.js | 146 | ED | Seitenfarbe und Wasserzeichen; umhüllt `E.rendereSeite` (`:57-66`) |
| 153 | 99-start.js | 7 | KE | Startet das Werkzeug (`LW.start()`) |

---

## 3. Kernmechanismen

Alle Zeilenangaben in diesem Abschnitt sind **gelesen**, soweit nicht anders vermerkt.

### Namensraum `LW`
- Definiert in `00-kern.js:4-8`: `window.LW = { version:'0.2.0', zustand:{doc, ansicht, modus, seitenId, zoom}, ui:{}, editor:{}, hinweise:{}, ablage:{} }`.
- Jedes Modul holt sich `var LW = window.LW` und hängt seine Namensräume an:
  - `LW.objekte` (`13-objekte.js:8`)
  - `LW.glas` (`03-glas.js:18`)
  - `LW.dossier` und `LW.fassung` (`07-dossier.js:7`)
  - `LW.bereiche`
  - `LW.vorrat`
  - `LW.sprache`
  - `LW.hilfe` (`90-hilfe-adapter.js:8`)
  - `LW.schau` (`15-schau.js:7`)
  - `LW.pdfwerkstatt`
  - `LW.vorlagenpakete`
- Globale Ausnahmen ausserhalb von `LW`: `window.einfuegenHtml` (`00b-zitat-einfuegen.js:898`) und `window.MathJax` (`85-formeln.js:52`).

### Ereignisse
- `LW.an(name, fn)` ist der Hörer, `LW.anZuerst` stellt ihn an die erste Stelle, `LW.melde(name, daten)` ruft alle Hörer in einer Kopie der Liste auf und fängt Fehler je Hörer ab (`00-kern.js:11-18`). Es gibt keine Abmeldung.
- Verbreitung (Grep-Zeilenzählung): `LW.melde('…')` steht in 36 Dateien (107 Zeilen). `LW.an('…')` steht in 81 Dateien (275 Zeilen).
- Wichtige Ereignisse und ihre Sender:
  - `doc-geaendert`: `00-kern.js:505,562,605` und `30-tabellen.js:407`
  - `verlauf`: `00-kern.js:610`
  - `doc-geladen`: nur `16-rahmen.js:234`
  - `start` und `bereit`: `16-rahmen.js:697,701`
  - `ansicht`: `16-rahmen.js:29`
  - `modus`: `16-rahmen.js:223`
  - `auswahl`, `zoom`, `tippt`, `hinweise`: `10-editor.js`
  - `objekt-auswahl`: `13-objekte.js`
  - `panel-reiter`: `17-panel.js`
  - `befehl` und `befehl-neu`: `00-kern.js:668,690`
  - `funktion-echt`: `00-kern.js:696`
  - `ablage-fortschritt`, `ablage-fremd`: `04-ablage.js`
- Eine zentrale Liste der Ereignisnamen habe ich nicht gefunden (vermutet: es gibt keine).

### Befehle
- Registrierung: `LW.befehl(id, {titel, aktiv, ausfuehren, kuerzel, …})` legt den Befehl in `LW.befehle[id]` ab und meldet `befehl-neu` (`00-kern.js:667-668`).
- `LW.befehlAktiv(id)` liefert `true` oder einen Grund als Satz (`:669-684`).
- `LW.fuehreAus(id, arg)` prüft, meldet `befehl`, führt aus und fängt Fehler (`:685-693`).
- Verbreitung: `LW.befehl('…` kommt in 100 Dateien vor (321 Zeilen).
- ID-Muster: `bereich.aktion`, zum Beispiel `ebene.neu`, `text.fett`, `seite.neu`, `import.docx`, `pdfwerkstatt.zeigen`.
- Befehlsfeld ⌘K: `18-befehlsfeld.js`. Kürzelliste: `16-rahmen.js:649-657`.
- Der Alt-Stand «echt oder gespielt» je Funktion (W1…P30) steht in `LW.echt` (`00-kern.js:694-696`).

### Rückgängig
- Zustand: `verlauf = {rueck:[], vor:[]}` im Kern, höchstens 200 Schritte (`00-kern.js:313-314`).
- Jede Änderung läuft durch **`LW.aendern(titel, fn, opt)`** (`:484-565`):
  - Es macht ein Abbild vor und nach der Änderung, getrennt nach Kopf, Seiten und Stories (`aufnahme`, `:350`).
  - Es speichert nur die geänderten Seiten und Blöcke als JSON-Paare.
  - Es fasst Tippen kurz zusammen (Pause unter 1 s, Schritt höchstens 3 s alt).
  - `opt.anhaengen` hängt eine Folgeänderung an den letzten Schritt.
  - Bei einem Fehler wird alles zurückgenommen.
  - Am Ende meldet es `doc-geaendert`.
- `LW.transaktion(titel, fn)` bündelt mehrere Änderungen zu einem Schritt (`:474`).
- `LW.rueckgaengig`, `LW.wiederholen`, `LW.verlaufListe`, `LW.verlaufSpringe` stehen in `:611-653`.
- Die Sperre für Modus, nurLesen und Schutz steht in `LW.gesperrt()` (`:303-310`) und in `LW.aendern` (`:489-491`).

### Zustand `LW.zustand`
- Felder aus dem Kern: `doc`, `ansicht`, `modus`, `seitenId`, `zoom`.
- Später kommen dazu: `speicher` (`16-rahmen.js:500`) und `exportFassung` (`07-dossier.js:409`, `17-panel.js:525`).
- Ansichten: `bibliothek`, `editor`, `funktionen`, `export` (`16-rahmen.js:6`). Modi: `bearbeiten`, `lernende` (`16-rahmen.js:217`).
- Dokumentarten `doc.art`: `dokument`, `praesentation`, `htmldossier`, `lernpfad` (`06-modell.js:145-155`).
- Es gibt kein Zustandsobjekt mit Zugriffsfunktionen. Module schreiben direkt, zum Beispiel `LW.zustand.seitenId = …` in mindestens 12 Dateien (gelesen, Grep).
- Das Öffnen eines Dokuments (`setzeDoc`: setzt `doc`, `seitenId`, leert den Verlauf, meldet `doc-geladen`) steht in `16-rahmen.js:227-237`, nicht im Modell (gelesen).

### Ablage und Speicher
Datenbank-Schnittstelle (`04-ablage.js`):
- Drei Unterlagen mit gleicher Schnittstelle `get/set/del` (`:20-45`): Konto-Datenbank des Artefakts (`claude.use('db')`, `data/users/<uid>`), `localStorage` mit Vorsilbe `lw1:`, und Datei-Ablage in der App (`LW.ablageDatei`, `03-ablage-datei.js`).
- `A.art` ist `konto`, `browser` oder `datei`.
- Der Eintrag ist je höchstens 190 000 Bytes gross, grosse Dokumente werden in Teile geschnitten (`:5`, `:68-77`).
- Bis zu 3 Schreibvorgänge laufen gleichzeitig (`:80`).
- API: `A.liste`, `A.laden`, `A.speichern`, `A.loeschen`, `A.inPapierkorb`, `A.fassungen`, `A.fassungSpeichern`, `A.mediumSpeichern`, `A.sammlungLaden/Speichern`, `A.wert/wertSetzen`.
- Oberflächen-Einstellungen: `A.merke/gemerkt` mit `localStorage` und Vorsilbe `lw1-ui:` (`:693-694`).

Autospeichern (`16-rahmen.js:563-596`):
- 1,5 s nach der letzten Änderung (`:596`).
- Eine Fassung etwa alle 10 Minuten (`:577`; die Konstante `FASSUNG_ALLE_MS` habe ich nicht gelesen, den Wert nennt der Text bei `:636`).
- Speichern auch bei `visibilitychange` und `beforeunload` (`:722-730`).

Fähigkeiten der Laufzeit (`LW.faehigkeit(name)`, `00-kern.js:724-740`):
- Wartet bis 1,5 s auf `window.claude.use`, antwortet sonst mit `null`.
- Benutzte Namen: `db`, `user`, `desktop`, `assets`, `downloads`, `sample`.

---

## 4. Abhängigkeiten und Erweiterungspunkte

### Abhängigkeitsrichtung (gelesen aus Köpfen, Ladereihenfolge und Aufrufen)
- KE ist die Basis. Alle anderen Gruppen rufen `LW.aendern`, `LW.befehl`, `LW.ui.*` und `LW.melde/an`.
- MO liefert die Datenform. ED und OB zeichnen sie und ändern sie nur über `LW.aendern`.
- BA, OF und DB sind Oberflächen über den Befehlen. Das Band ruft Befehle per `LW.fuehreAus('…')` (Beispiel `14-band.js:139-194`). Es fragt vorher `LW.befehle[id]` ab (`16-rahmen.js:201-209`).
- IE, LP, PR, SP, HI, PF, GR und UE hängen sich über Befehle und Hörer an.
- 17-panel prüft zur Laufzeit, ob `LW.hilfePanel` oder `LW.vaultPanel` existieren, sonst zeigt es «nicht eingebaut» (`17-panel.js:257-258`). Das Panel kennt also die Namen `claude` und `vaults` fest.

### Registrierungsstellen
Bei diesen Stellen meldet sich ein Modul an, statt überschrieben zu werden:
- `LW.befehl(id, def)`
- `LW.blocktyp(typ, def)` für `verzeichnis`, `bild`, `feld`, `kasten`, `lp` (`07-dossier.js:293`, `08-medien.js:116`, `09-feld.js:40`, `59-kasten.js:89`, `59-lernpfad.js:200`)
- `LW.rahmentyp(name, def)` für `bild`, `form`, `medium`, `zeichnung` (`13-objekte.js:29`, `62-formen.js:602`, `74-medien.js:226`, `75-zeichnen.js:86`). Es umhüllt `def.zeichne` für das Spiegeln (`13-objekte.js:20-26`).
- `LW.bereiche.registriere({id,name,symbol,zeichne,…})` in `17c:198`, `17d:404`, `17e:77`. Die Reiter des Panels kommen aus `LW.bereiche.liste('rechts')`.
- `LW.hinweise.melde(quelle, liste)` / `.alle()` / `.leeren()` (`10-editor.js:9-19`). Quellen: `ueberlauf`, `felder`, `kopffuss`, `fussnoten`, `verzeichnis`, `verweise`.
- `LW.migriereSchritt(n, fn)` (`06d-migrationen.js:16`)
- `LW.BAND_O` (Reiterdatenformat, `14c-band-daten.js:5-30`)
- `LW.schau.ansicht/ablauf/uebergang/leiste/menue` (`15-schau.js:22-30`)

### Nachträgliches Überschreiben (Muster `var alt = X; X = function(){… alt.apply(this, arguments) …}`)
Gelesen sind die Belegstellen aus einer Grep-Suche nach `…Alt|…0|…Kern|…vorher` mit `.apply/.call`. Weitere Fälle mit anderen Variablennamen kann es geben.

| Überschriebene Funktion | Umhüllt von | Beleg |
|---|---|---|
| `LW.migriere` | `06b-story.js` und `06d-migrationen.js` (zweimal umhüllt, letzter ist `06d`) | `06b-story.js:394-399`, `06d-migrationen.js:36-40` |
| `LW.aendern` | `96-kommentare.js` (und `97-schutz.js`, siehe unten) | `96-kommentare.js:173-187`, `97-schutz.js:437-444` |
| `E.rendereSeite` | `12b-autofit.js` (`rendereVor`), `12c-nummerierung.js` (`seiteVor`), `30-tabellen.js` (`rendereVor`), `67b-muster.js`, `21b-seitengestalt.js`, (`97-schutz.js`) | `12b-autofit.js:169`, `12c-nummerierung.js:163`, `30-tabellen.js:535`, `67b-muster.js:329-339`, `21b-seitengestalt.js:57-66`, `97-schutz.js:481-489` |
| `E.syncAusDom` | `12c-nummerierung.js:175`, `59-lernpfad.js:497`, `70-notizen.js:84-85` | |
| `E.zeichne` | `67b-musteransicht.js` | `:64-71` |
| `LW.neueSeite` | `12b-autofit.js:53` | |
| `LW.layoutAnwenden` | `66-folien.js` | `:15-21` |
| `LW.hintergrund`, `LW.medienIds`, `LW.formatSetzen` | `67b-muster.js` | `:286-326` |
| `O.logik.gesperrt`, `O.einfuegen` | `13f-ebenen.js` | `:201-221` |
| `LW.seiteVerschieben` | `59-lp-einfuegen.js` | `:633-635` |
| `F.hat`, `F.filtere`, Export-Funktion der Fassung | `59-kasten.js` | `:142-154` |
| `O.alsPng` | `74-medien.js` | `:220-223` |
| Bildbefehl `ausfuehren` | `55-verweise.js` | `:535` |
| Befehle `def.ausfuehren`, `def.aktiv` | `12b-autofit.js:51`, `59-lp-einfuegen.js:660` | |
| `E.domBefehl`, `O.grund`, `LW.rueckgaengig`, `LW.wiederholen`, `LW.befehlAktiv` | `97-schutz.js` («Brücke») | `:433-505` |

Folgen (gelesen):
- Die Reihenfolge der Dateien bestimmt, wer aussen und wer innen steht. `21b-seitengestalt.js` steht an Position 152 und umhüllt als letztes `E.rendereSeite`. `67b-muster.js` steht davor an Position 112.
- Diese Kettung wird nirgends beschrieben. Ein Reihenfolgefehler fällt nur zur Laufzeit auf (vermutet).

### Weitere Eingriffe
- Einhängen ohne Umschreiben: `13g-hilfslinien.js:274` («Haken `rastQuellen`»), `75-zeichnen.js:233`, `59-lp-einfuegen.js:21` («Einhängen ohne Kern-Änderung»).
- Temporäres Umschalten von `LW.zustand.modus` und anschliessend Zurückstellen in `finally`: `00-kern.js:676-680` (`befehlAktiv`), `97-schutz.js:475-477`.
- Temporäres Ändern von `d.seiten`: `67b-musteransicht.js:71` (`d.seiten = alle` in `finally`). Temporäres Setzen von `doc.master`: `67b-muster.js:334-337`.

---

## 5. CSS

**Gelesen:**
- 81 Dateien, 4 170 Zeilen. Die Zeilen sind teils sehr lang. Die Gesamtzahl bleibt trotzdem klein, die Dichte pro Zeile ist hoch.
- Ein einziger `<style>`-Block in der Seite. Es gibt kein CSS-Modul, kein `@layer`, kein `@import` (vermutet für `@layer`, nicht gesucht).
- Der Anfang jeder Datei ist `/* == NN-name.css == */`. Einige Dateien haben einen längeren Kommentar mit Verweis auf `docs/GLAS.md`.
- Die **Wertedatei** `00-werte.css` (145 Z.) hat laut Kopf zwei Welten (`:2-6`):
  1. Dunkles Glas für die Oberfläche (`:root`, `:21-116`).
  2. Hellen «Papier»-Stand für `.lw-seite, .lw-hell` (`:126-145`).
  - Inhalt: `@property` für `--m1..--m4`, `--schein`, `--x`, `--y`; Farben als `R,G,B`-Tripel (`--aussen`, `--innen`, `--sand`); Schriften (Inter, `--fs*`, `--lh*`); Abstände (`--a1..--a12`, 4-px-Raster); Radien; Tiefen (`--tiefe-1..3`); Bewegung (`--weich`, `--feder`, `--dauer*`); Ebenen (`--z-*`).
  - Die Stimmungen «Kamin» und «Nebel» überschreiben `--raum-grund` und `--m1..m4` (`:120-121`). Die Stimmung «Warmgrau» steckt in `96a`/`96b` (gelesen, nur Kopf).
- **Klassennamen:** praktisch alle mit Vorsilbe `lw-`. Von 81 Dateien haben 74 Zeilen, die mit `.lw-` beginnen (Grep). Bausteine heissen `lw-<teil>-<variante>`, zum Beispiel `lw-knopf--ghost`, `lw-glas--sand`, `lw-band-reiter`, `lw-panel-reiter`, `lw-kasten-*`, `lw-dialog--mermaid`. Ausnahme: `.am-ebene` in `60-absatzmarken.css` (9 Zeilen).
- **Zustände über `body[data-…]`:** `data-stimmung`, `data-ansicht`, `data-modus`, `data-lw-werkzeug`, `data-lw-zieht`, `data-lw-kommentare`, `data-pinsel`, `data-schutz`, `data-silbentrennung`.
- **Medienabfragen:** `print` (in 22 Dateien), `prefers-reduced-motion`, `prefers-reduced-transparency`, `forced-colors`, `prefers-contrast`, Breiten (780-1240 px) und Höhen (740-900 px) (Grep).
- **Aufbau nach Nummern** (aus `REIHENFOLGE.json` und den Dateinamen):
  - `00`, `05`: Werte und Glas.
  - `10`, `11*`: Gerüst, Kopf, Statusleiste.
  - `13*`: Objekte.
  - `20`: gemeinsame Teile (Knopf, Dialog, Menü, Toast).
  - `31-34*`: Band, Seitenleiste, Fläche, Panel.
  - `40-43`: Seite, Fluss, PDF-Werkstatt.
  - `49-52`: Beamer, Ansichten, Export.
  - `58-60`: Werkzeugleiste, Kasten, Lernpfad, Kern.
  - `68-99c`: Vorlagen, Notizen, Suchen, Sprache, Hilfe, Diagramme, Vergleich, Schutz, Bilder, Formen, Folien, Medien, Aufnahme, Kontrast, Material.
- **Dubletten bei Nummern** (gelesen):
  - zwei `11b`: `bogen` und `schnellzugriff`
  - zwei `13d`: `ketten` und `objekte-plus`
  - zwei `31`: `band` und `vaults`
  - fünf `59`: `kasten`, `lernpfad`, `lp-einfuegen`, `lp-zeichner`, `sonderbausteine`
  - zwei `60`: `absatzmarken` und `kern`
  - zwei `83`: `diagramme-formeln` und `verzeichnis-navigation`
- **Reihenfolge-Besonderheit:** `13d-objekte-plus.css` steht erst nach `60-kern.css` (Position 47 der CSS-Liste). `84b-mermaid.css` steht ganz am Ende nach `99c-material.css`.
- **`!important`:** 74 Treffer in 30 Dateien. Die meisten stehen in `05-glas.css` (10), `60-kern.css` (10), `58-werkzeugleiste.css` (8).
- **Dateigrösse:** die grössten sind `20-teile.css` (279 Z.), `05-glas.css` (224), `99c-material.css` (223), `60-kern.css` (177), `31b-band-office.css` (167).

---

## 6. Oberfläche

**Gerüst** (`rest/20-geruest.html`, gelesen):
- **Raum:** `#lw-raum` (6 `<i>` als Hintergrund, Z.58), «Zum Inhalt springen» (Z.59).
- **Kopf `#lw-kopf`** (Z.61-74):
  - Logo (`#lw-pfad` als Pfad).
  - Modus-Umschalter `#lw-modus` (Bearbeiten / Vorschau Lernende).
  - `#lw-kopf-werkzeug` und `#lw-kopf-aktion`.
- **Mitte `#lw-mitte` → `<main id="lw-buehne">`** (Z.76-137) mit vier Ansichten:
  - `#ansicht-bibliothek`
  - `#ansicht-editor`
  - `#ansicht-funktionen`
  - `#ansicht-export`
- **Editor** (Z.81-133):
  - **Band** `#lw-band` mit Verlauf, Reitern und Inhalt (Z.83-90).
  - **Vorschau-Streifen** für Lernende (Z.91-94).
  - **Körper** `.lw-ed-koerper` (Z.95-132): links Seitenleiste `#lw-seitenleiste` (Reiter Seiten / Gliederung / Ziele, `#lw-nav`, `#lw-seitenliste`, `#lw-ziele`, Breitengriff); Mitte Arbeitsfläche `#lw-arbeitsflaeche` mit `#lw-seiten` und Zoomleiste `#lw-zoomleiste`; rechts Panel `#lw-panel` (Reiter + Inhalt + Griff).
- **Statusleiste** `#lw-status` (Z.139-150): Speicherstand, Auswahl, Zähler, Ort.
- **Ränder und Anker:** `#lw-zone-rechts` (Lasche, Z.153), `#lw-dialoge`, `#lw-menues`, `#lw-toasts` (aria-live), `#lw-ansage-alarm` (Z.154-157).
- **Entfernt:** Die Schiene (Bibliothek/Editor/Export) ist weg, der Pfad im Kopf führt (Kommentar `20-geruest.html:77`). Der Code kennt sie weiter (siehe Abschnitt 8).

**Hauptbereiche und Besitzer:**

| Bereich | Besitzer | Beleg |
|---|---|---|
| Ansichten, Kopf, Pfad, Bibliothek, Speicherstand | `16-rahmen.js` | `:17-32`, `:183-215` |
| Band | `14*`, Daten in `14c`, Zeichner in `14d` | `14c-band-daten.js:5-30` |
| Seitenleiste | `11-seiten.js`, `54-navigation.js`, `54b-navigation-suchen.js` | |
| Arbeitsfläche | `10-editor.js` | |
| Panel rechts | `17-panel.js` + `17b-bereiche.js` (Register) | `17-panel.js:251-266`, `273-276` |
| Statusleiste, Zoom | `19b`, `19` | |
| Befehlsfeld ⌘K | `18-befehlsfeld.js` | |
| Export-Ansicht | `17-panel.js` (Kopf) | `:1` |
| Hilfe-Menü, Ruhiger Modus, Deckende Flächen | `16-rahmen.js` | `:617-647` |

**Ansichten und Modi** (gelesen):
- Der Wechsel läuft über `LW.zeigeAnsicht(name)` (`16-rahmen.js:17-32`): Er setzt `section.hidden`, `body[data-ansicht]` und meldet `ansicht`.
- `LW.setzeModus` schaltet `bearbeiten` und `lernende` (`:216-224`).
- Das Band zeigt nach `LW.BAND_O` die Reiter-Sätze `dokument`, `praesentation` und `kontext` (`14c-band-daten.js:5-9`).
- Die Panel-Reiter sind `Eigenschaften`, `Hinweise`, `Claude-Hilfen`, `Vaults` und weitere Bereiche aus dem Register (`17-panel.js:273-275`, ohne Register Rückfall auf die vier Standard-Reiter).

---

## 7. Fremdbibliotheken (`original/lib/`)

Gelesen (Glob + Grep). Eigener Code lädt mit `LW.ladeSkript(url)` (`00-kern.js:708-720`): erst aus dem Eingebetteten (`LW.eingebettet.fuehreAus`, `01-lib-eingebettet.js:52-62`, Inline-`<script>`, kein Blob, kein `eval`), sonst per `<script src>`.

| Bibliothek | Eingebettet in `90-ende.html`? | Geladen in | Globaler Name (gelesen/Grep) |
|---|---|---|---|
| `pdf-lib.min.js` | ja | `40-export-pdf.js:14`, `43-pdfwerkstatt-kern.js:10`, `76-handzettel.js:163` | `PDFLib` |
| `fontkit.umd.min.js` | ja | `40-export-pdf.js:15`, `76-handzettel.js:163`, `59-lp-pdf.js:13` | `fontkit` |
| `jszip.min.js` | ja | `42-export-pptx.js:1891`, `44-import-word.js:581`, `45-export-word.js:833,1583,1620,1728`, `46-import-pptx.js:25` | `JSZip` |
| `pptxgen.bundle.js` | ja | `42-export-pptx.js:15` | `PptxGenJS` |
| `chart.umd.min.js` | nein | `84-diagramme.js:2,167` | `Chart` |
| `docx.iife.js` | nein | `45-export-word.js:25,2352` | `docx` |
| `mammoth.browser.min.js` | nein | `44-import-word.js:780` | `mammoth` |
| `mathjax-tex-svg.js`, `mathjax-zusatz.js` | nein | `85-formeln.js:46,60` | `MathJax` (vorher `window.MathJax = {…}` gesetzt, `:52`) |
| `pdfjs-pdf.min.js` + `pdfjs-worker.min.js` | nein | `43-pdfwerkstatt-renderer.js:14,19` per **`import()`** (ES-Modul) | `pdfjs` (lokale Variable) |
| `pptxtojson.umd.js` | nein | `46-import-pptx.js:25` | `pptxtojson` |
| `mermaid.min.js` | nein, **und nicht in `original/lib/`** | `84b-mermaid.js:298` | `window.mermaid` |

Schriften: `InterVariable.woff2` (normal und kursiv) und `Questrial-Regular.ttf` sind eingebettet. `01-lib-eingebettet.js:76-94` meldet sie als `FontFace` an. Die übrigen Schriften der Vorlagen (Century Gothic, TeX Gyre Adventor, Source Serif 4, Zilla Slab, Atkinson Hyperlegible, Poppins, Barlow Condensed, IBM Plex Mono) stehen nur als `@font-face` mit Pfad `schriften/…` (`00-kopf.html:11-31`). `original/schriften/` enthält nur `.gitkeep`.

Sprachdaten: Hunspell-WASM und Wörterbuch stecken **in JS** (`87-sprache-daten.js`, Base64; `89-sprache-rechtschreibung.js:25-28`), nicht in `lib/`.

---

## 8. Auffälligkeiten für die Prüfer (nur Hinweise, keine Bewertung)

1. **`mermaid.min.js` fehlt.** `84b-mermaid.js:298` lädt `lib/mermaid.min.js`. Die Datei steht weder in `original/lib/` (Glob) noch kann `bauen.py:15` sie aus `lib-neu/` holen (Ordner fehlt). Der Mermaid-Dialog ist in dieser Fassung vermutlich nicht lauffähig (vermutet).
2. **Handzettel lädt Inter per `fetch`.** `76-handzettel.js:155` holt `schriften/InterVariable.woff2` direkt. Die Datei ist eingebettet und `LW.holeDatei` würde sie liefern (`01-lib-eingebettet.js:65-72`). Andere Module (`40-export-pdf.js:164,173`, `59-lp-pdf.js:25`) benutzen `LW.holeDatei`. Mit leerem `original/schriften/` kann der Handzettel scheitern (vermutet).
3. **`08-medien.js:101`** nutzt ebenfalls `fetch(`. Ich habe die Stelle nicht gelesen.
4. **`97-schutz.js`-«Brücke» ist wohl toter Code.** `97-schutz.js:434-435` aktiviert sie nur, wenn `LW.gesperrt` im Kern fehlt. Der Kern definiert es (`00-kern.js:303`). Der Teil `:433-505` läuft damit nicht (vermutet; ich habe nicht geprüft, ob `S.imKern` später überschrieben wird).
5. **Schiene ist entfernt, Code verweist noch darauf.** `16-rahmen.js:24,34,36,676,682-688` sucht `#lw-schiene`. Das Gerüst hat sie nicht (`20-geruest.html:77`). Der Code ist abgesichert (`if (schiene0)`), aber ungenutzt (gelesen).
6. **Reihenfolge nicht streng nach Nummer.** Beispiele (`REIHENFOLGE.json`): `21b-seitengestalt.js` an Position 152 nach `98b`; `10d-fluss.js` vor `07b-abschnitte.js`; `12c` vor `12b`; `13h` und `13i-objektformate` vor `13b-13g`; `14i` vor `14c`; `17b` vor `17`; `58-vorrat` vor `58-werkzeugleiste`. Mehrfache Nummern: `03`, `13i`, `14f`, `43` (3), `48` (3), `49` (2), `59` (9), `60` (2), `67b`, `69`, `80` (3). Für die Überschreibreihenfolge (Abschnitt 4) ist das relevant.
7. **Temporäre Zustandswechsel mit `try/finally`:** `LW.zustand.modus` (`00-kern.js:676-680`, `97-schutz.js:475-477`), `d.seiten` (`67b-musteransicht.js:71`), `doc.master` (`67b-muster.js:334-337`). Bei Ausnahmen ausserhalb von `finally` oder bei asynchronem Zugriff dazwischen könnte ein Zwischenstand sichtbar werden (vermutet).
8. **Direkte `.bloecke`-Zugriffe:** `pruefen.sh:15-47` zählt sie (Grundwert **364**, `werkzeuge/q01/bloecke-grundwert.txt:1`). Zugriff soll über `LW.rahmenBloecke` laufen. Die Zahl ist ein Signal für Kopplung an das Datenmodell (gelesen).
9. **Hartkodierte Pfade auf dem Mac des Auftraggebers:** `~/Bau/Lernwerkzeug-Artefakt` (`20-app.js:9`, `03-ablage-datei.js:9`, `31-vault-suche.js:21`), `~/Desktop/BFS/BFS`, `…/Didaktik`, `…/BKU1` (`31-vault-suche.js:16-18`).
10. **Verweise auf fehlende Dateien:** Die Kommentare nennen `docs/GLAS.md`, `docs/AUFBAU.md`, `docs/LERNPFAD-SPEZ.md`, `docs/KASTEN-SPEZ.md`, `docs/kasten-arten.md`, `docs/laufzeit/desktop.txt`, `docs/APP.md`, `docs/PATCH-schutz.md`, `docs/KONTRAST-MESSUNG.md`, `docs/lizenz-paket-r.md`, `docs/LIZENZ-lucide.txt` (Grep). In `Programmoptimierung/docs/` liegen nur `Vorgehensplan.md`, `antworten-nutzer.md` und Roh-/Planungsdateien (Glob). `pruefen.sh:50` verweist auf `src-original` (fehlt in `ziel/`). `01-lib-eingebettet.js:1` nennt ein Skript `bauen-einbetten.py`, das es nicht gibt. In `bauen.py` ist das Einbetten schon vorab in `src/rest/90-ende.html` geschehen.
11. **Pdf.js über `import()`** von `lib/pdfjs-pdf.min.js` (`43-pdfwerkstatt-renderer.js:19`). Das geht nur mit HTTP-Herkunft. Aus einer lokalen Datei oder dem Artefakt könnte der Ersatzleser aktiv werden (vermutet).
12. **Fremdbefehle im Datenblock:** `lw-daten-dc-befehle` in `30-daten.html:2` enthält ~568 englische InDesign-artige Befehle («DesignCraft»), die nur für das Funktionsverzeichnis gedacht sind (gelesen, Kopf von `50-funktionen.js`). Die Daten wiegen in der Seite mit (Teil von `30-daten.html`, 3 Zeilen).
13. **Sehr grosse Dateien:** `87-sprache-daten.js` (27 929 Z.), `45-export-word.js` (2 366), `42-export-pptx.js` (2 116), `40-export-pdf.js` (2 114), `48-lp-import.js` (1 668), `44-import-word.js` (1 599), `98b-material.js` (1 548), `13-objekte.js` (1 328), `59-lp-zeichner.js` (1 283), `49-lp-frei.js` (1 267), `10-editor.js` (1 189). Sehr lange Zeilen: `58-vorrat.js` (26 Z.), `68c-vorlagenpakete-daten.js` (101 Z.).
14. **Namen im Funktionsmodell:** `LW.FUNKTIONEN`, `LW.ETAPPEN`, `LW.echt` (`14-band.js:10-27`) führen eine Stand-Buchführung «echt/gespielt» mit Etappen 1-6. Ob sie noch gepflegt wird, ist unklar.
15. **Eingebaute Prüfung der Ladeabhängigkeit fehlt.** Module prüfen oft mit `if (LW.xyz)` zur Laufzeit (zum Beispiel `10b:30`, `17-panel.js:257`, `06b:395`). Eine zentrale Abhängigkeitsliste gibt es nicht (vermutet).
16. **Zwei Zeitstände von Rückgängig-Schritten** werden in Verlauf und Panel «Verlauf» angezeigt (`17e-bereich-verlauf.js`, `LW.verlaufListe`). `verlaufZeichen` (`00-kern.js:655-663`) ist nur für Tests.
17. **Tests:** `20-app.js:3` verweist auf `tests/test_app.py`, `README.md:48` auf Playwright-Tests unter `ziel/tests/`. Dieser Ordner liegt nicht in `ziel/` (Glob).

---

## 9. Nicht geprüft und Unklar

**Nicht geprüft:**
- Nicht ausgeführt: `pruefen.sh`, `bauen.py`, Browser-Start, Messungen.
- Ich habe nur den Kopfkommentar (`Z.1ff`) von 140+ Dateien gelesen. Ganz oder in grossen Teilen gelesen: `00-kern.js` (komplett), `01-lib-eingebettet.js`, `10b-zitat-anbindung.js`, `99-start.js`, `16-rahmen.js` (Z.1-80, 180-250, 560-732), `97-schutz.js` (Z.425-515), `96-kommentare.js` (Z.165-190), `06d-migrationen.js` (Z.1-60), Teile von `14-band.js`, `14c-band-daten.js`, `17b-bereiche.js`, `17-panel.js`, `20-app.js`, `13f-ebenen.js`, `21b-seitengestalt.js`, `67b-muster.js`, `15-schau.js`, `04-ablage.js`, `03-glas.js`, `13-objekte.js` und `07-dossier.js`.
- Die Zweck-Sätze der übrigen Dateien beruhen auf dem Kopf. Ob der Rumpf mehr oder weniger tut, weiss ich nicht.
- `87-sprache-daten.js` (nur Kopf), `86-sprache-lib.js` (nur Kopf), `68c-vorlagenpakete-daten.js` (nur Kopf), `58-vorrat.js` (nur Kopf), `30-daten.html` (nur Anfänge), `90-ende.html` (nur Kennzeilen).
- CSS: nur `00-werte.css` ganz, von allen anderen nur die erste Zeile plus Zählungen per Grep (`!important`, `@media`, `body[data-…]`, Klassenpräfix).
- `original/lib/`: nur Dateinamen und Nutzung im eigenen Code, nicht der Inhalt.
- `soll/*.md`, `referenz/STAND-altes-repo.md`, `docs/Vorgehensplan.md`, `docs/antworten-nutzer.md`: nicht gelesen (nur `ziel/CLAUDE.md` und `ziel/README.md`).
- Die Ereignisliste (Abschnitt 3) ist nicht vollständig. Ich habe nur Zählungen und ausgewählte Dateien gelesen.
- Die Überschreibtabelle (Abschnitt 4) kommt aus einer Grep-Suche mit festen Variablennamen. Andere Muster können fehlen.

**Unklar:**
- Ob `S.imKern` in `97-schutz.js` tatsächlich immer `true` ist (nur die Zeile `:434` gelesen).
- Ob die Funktionsverzeichnis-Buchführung (`LW.echt`, Etappen) noch gepflegt wird.
- Wo `A.bereit` (Ablage) auf `LW.ablageDatei` trifft: `LW.ablageDatei` wird in `03-ablage-datei.js` angelegt (Kopf gelesen), das Zusammenspiel mit `04-ablage.js:46-56` habe ich nicht im Detail geprüft.
- Wie `LW.hilfePanel`/`LW.vaultPanel` angelegt werden (`17-panel.js:257-258` verlangt sie, definiert habe ich sie nicht gesucht).
- Wie gross der eingebettete Teil in Bytes ist (nur der Messwert von `README.md:33`: 11 462 185 Bytes für `neu/index.html`).

Benutzte Werkzeuge: Read, Grep, Glob (der Bericht selbst geht über das vorgegebene Übergabewerkzeug SubagentHandback).
