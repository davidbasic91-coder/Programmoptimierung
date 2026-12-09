# Etappe 1: Dateiliste (Anhang zur Karte)

Erzeugt von Orchestrator A per Skript am 9.12.2026. Alle Werte **gemessen**. Die Spalte «Kopfzeile» ist der erste Kommentar der Datei im Wortlaut (gekürzt auf 150 Zeichen), also die Selbstbeschreibung des Codes und keine Prüfung.

## JS-Dateien in Ladereihenfolge (`REIHENFOLGE.json`)

| Nr. | Datei | Zeilen | Bytes | Kopfzeile |
|---|---|---|---|---|
| 1 | `00-kern.js` | 808 | 49721 | 00-kern.js: Namensraum, Ereignisse, Rückgängig, Befehle, Helfer. Besitzer: Leitung |
| 2 | `00b-zitat-einfuegen.js` | 899 | 38128 | /* == 00b-zitat-einfuegen.js: «Editor-Zitat-Einfuegen», window.einfuegenHtml(html, {vorlage,text,quelle}) -> true/false. Herkunft: David (Craft Anythi |
| 3 | `01-lib-eingebettet.js` | 97 | 5589 | 01-lib-eingebettet.js – Bibliotheken und Schriften, die bauen-einbetten.py in die index.html legt. |
| 4 | `02-ui.js` | 531 | 32385 | 02-ui.js: Bausteine der Oberfläche (Element, Dialog, Menü, Toast). Besitzer: Paket Bauteile |
| 5 | `03-ablage-datei.js` | 230 | 14379 | 03-ablage-datei.js: Dateien statt Datenbank (Unterlage «datei» für LW.ablage in 04-ablage.js). Besitzer: Paket «Ablage Datei» |
| 6 | `03-glas.js` | 419 | 28291 | 03-glas.js: Verhalten des Glas-Designs (docs/GLAS.md). Besitzer: Leitung |
| 7 | `04-ablage.js` | 695 | 46201 | 04-ablage.js: Dokumente dauerhaft speichern (Konto-Datenbank des Artefakts, sonst Browser). Besitzer: Leitung |
| 8 | `05-symbole.js` | 88 | 12675 | 05-symbole.js: Liniensymbole für das Menüband (und alle, die sie brauchen). Besitzer: Paket Band |
| 9 | `06-modell.js` | 669 | 48599 | 06-modell.js: Dokument anlegen, Formatvorlagen, Layouts, Listen-Nummern, Migration. Besitzer: Leitung |
| 10 | `06b-story.js` | 400 | 26048 | 06b-story.js: Story-Modell (K-01). Der Text eines verketteten oder fliessenden Textes liegt in doc.stories[id].bloecke; |
| 11 | `06c-kaskade.js` | 578 | 35880 | 06c-kaskade.js: Formatvorlagen-Kaskade (K-05a), «basiert auf» als reine Funktion. |
| 12 | `06d-migrationen.js` | 166 | 12072 | 06d-migrationen.js: Erhalt bestehender Dokumente (Bauplan X-06a). Besitzer: Mitarbeiter, Spur «Erhalt» |
| 13 | `07-dossier.js` | 528 | 37223 | 07-dossier.js: Grundlagen für das Dossier (Etappe 3). Besitzer: Leitung. |
| 14 | `08-medien.js` | 187 | 11088 | 08-medien.js: Bilder laden, verkleinern, in der Ablage halten; Blocktyp «bild». Besitzer: Leitung |
| 15 | `09-feld.js` | 64 | 4678 | 09-feld.js: Blocktyp «feld» (Ausfüllfeld für Lernende): nur Darstellung. Bedienung: 36-felder.js, PDF-Formular: 40-export-pdf.js. Besitzer: Leitung |
| 16 | `10-editor.js` | 1189 | 76524 | 10-editor.js: Seiten zeichnen, direktes Schreiben, DOM <-> Modell, Auswahl, Hinweis «Seite zu voll». Besitzer: Leitung |
| 17 | `10d-fluss.js` | 670 | 45926 | 10d-fluss.js: Text fliesst absatzweise durch eine Kette verketteter Rahmen (K-02b). Besitzer: Leitung |
| 18 | `07b-abschnitte.js` | 194 | 11927 | 07b-abschnitte.js: Abschnitte als Marke im Text (K-13a) |
| 19 | `10b-zitat-anbindung.js` | 49 | 2476 | 10b-zitat-anbindung.js: LW.einfuegenHtml(html, opt) -> true/false. Bindet window.einfuegenHtml (00b-zitat-einfuegen.js) an den Editor an: |
| 20 | `10c-ferne-seiten.js` | 57 | 2891 | 10c-ferne-seiten: Seiten weit ausserhalb des Sichtfelds bekommen die Klasse lw-fern (40-seite.css: content-visibility:auto), |
| 21 | `11-seiten.js` | 686 | 45957 | 11-seiten.js: Seitenbereich links (Umschalter Seiten / Gliederung / Ziele, Seitenkarten, Lernziele, Fuss), Seiten anlegen, kopieren, |
| 22 | `11b-bogen.js` | 194 | 12476 | 11b-bogen.js: Druckbogen (Doppelseiten), NF-04 / M1-5 |
| 23 | `12-text.js` | 668 | 50526 | 12-text.js: Zeichenformat, Textmarker (W21), Formatvorlagen (W17), Format übertragen (W18), Listen (W19), |
| 24 | `12c-nummerierung.js` | 442 | 27406 | 12c-nummerierung.js: Nummerierung als Definition mit Ebenen und Instanz (Runde 7, M2-B, NF-01; wie Word abstractNum/num und InDesign «Liste»). |
| 25 | `12b-autofit.js` | 242 | 14243 | 12b-autofit.js: AutoFit für Textrahmen (K-12a «Text verkleinern», K-12b «Form an Text»). Besitzer: Leitung |
| 26 | `13-objekte.js` | 1328 | 93286 | 13-objekte.js: Objekte auf der Seite (Etappe 4). Rahmentypen, Auswahl, Verschieben, Grösse, Reihenfolge, Ausrichten, Foliennummer, Sprünge. Besitzer:  |
| 27 | `13h-gruppen.js` | 115 | 7988 | 13h-gruppen.js: Gruppe als Ganzes drehen, skalieren und spiegeln, verschachtelt (K-11b). Besitzer: Mitarbeiter «Objekte» |
| 28 | `13b-fuehrungslinien.js` | 370 | 15114 | 13b-fuehrungslinien.js: Intelligente Führungslinien (Rechenlogik und Anzeige). Besitzer: Leitung |
| 29 | `13c-rahmenstil.js` | 367 | 28361 | 13c-rahmenstil.js: Rahmen gestalten (Füllung, Kontur, Ecken, Deckkraft, Innenabstand, senkrecht, Bildlage). Runde 6, Besitzer: Rahmen-Gestaltung |
| 30 | `13i-objektformate.js` | 334 | 23953 | 13i-objektformate.js: Objekt-, Tabellen- und Zellenformate (NF-03, Runde 7, M2-B Teil 2). Besitzer: Paket M2-B |
| 31 | `13d-ketten.js` | 261 | 18038 | 13d-ketten.js: Textrahmen verketten mit der Maus (K-02c) und Schreiben über die Rahmengrenze (K-02d). Besitzer: Leitung |
| 32 | `13e-umfluss.js` | 364 | 24391 | 13e-umfluss.js: Textumfluss um Objekte (K-07a Rechnen und Anzeige, K-07b Bedienung) |
| 33 | `13f-ebenen.js` | 255 | 16162 | 13f-ebenen.js: Ebenen (K-08a, K-08b). Eine Ebene ist eine Schicht über alle Seiten des Dokuments (InDesign, PowerPoint-Auswahlbereich). |
| 34 | `13g-hilfslinien.js` | 384 | 26399 | 13g-hilfslinien.js: Hilfslinien und Raster (K-10a, K-10c). |
| 35 | `13i-anker.js` | 471 | 31437 | 13i-anker.js: Verankerte Objekte (NF-02 = NK-01, Runde 7, Paket M1-3) |
| 36 | `14-band.js` | 520 | 41259 | 14-band.js: Funktionsdaten, Befehlsdaten fuer LW.bandO_T, Kontext-Symbole, Band-Klappe, Verlaufsknoepfe und LW.bandHilfen. |
| 37 | `14i-band-befehle.js` | 204 | 9499 | 14i-band-befehle.js: Fehlende Zeichen-, Absatz- und Bandbefehle (NO-04, E12, O-02). |
| 38 | `14c-band-daten.js` | 833 | 43134 | 14c-band-daten.js: Datenformat und Reiter-Zuordnung fuer das Office-Menueband (O-01, O-02). |
| 39 | `14d-band-zeichner.js` | 834 | 39378 | 14d-band-zeichner.js: Zeichner fuer das Menueband (O-01, NO-01, E12, E15). |
| 40 | `14e-band-kontext.js` | 357 | 19107 | 14e-band-kontext.js: Kontextreiter fuer das Office-Menueband (O-02, E16, E18, NO-02). |
| 41 | `14f-band-katalog.js` | 250 | 12816 | 14f-band-katalog.js: Vorschau-Kataloge im Office-Menueband (O-04). |
| 42 | `14f-band-praesentation.js` | 691 | 33383 | 14f-band-praesentation.js: Praesentationsreiter wie PowerPoint fuer das Office-Menueband (Craft-Projekt 2, Folgerunde). |
| 43 | `14g-band-ueberlauf.js` | 307 | 13339 | 14g-band-ueberlauf.js: Band-Ueberlauf mit Prioritaet bei schmalem Fenster (O-11). |
| 44 | `14h-band-tastenhinweise.js` | 158 | 5804 | 14h-band-tastenhinweise.js: Alt-Tastenhinweise ueber Reitern und Knoepfen (NO-03). |
| 45 | `15-schau.js` | 456 | 29980 | 15-schau.js: Vorführ-Bühne (Kern Etappe 5, AUFBAU §17). |
| 46 | `16-rahmen.js` | 732 | 55044 | 16-rahmen.js: Ansichten, obere Leiste, Bibliothek, automatisches Speichern, Statuszeile, Tastenkürzel. Besitzer: Paket Kopf (Glas-Umbau) |
| 47 | `16b-schnellzugriff.js` | 242 | 9363 | 16b-schnellzugriff.js: Schnellzugriffsleiste in der Kopfleiste links (O-03, E14). |
| 48 | `17b-bereiche.js` | 358 | 13883 | 17b-bereiche.js: O-07 Andockbare, einklappbare Bereiche rechts (Border-Modell). |
| 49 | `17-panel.js` | 654 | 47991 | 17-panel.js: Panel rechts (Eigenschaften, Hinweise), Export-Ansicht, Rechtsklick-Menü, Schwebeleiste. Besitzer: Paket Panel |
| 50 | `17c-bereich-formatvorlagen.js` | 224 | 10781 | 17c-bereich-formatvorlagen.js: Formatvorlagen-Bereich rechts (aus O-04, registriert in O-07 LW.bereiche). |
| 51 | `17d-bereich-auswahl.js` | 430 | 22395 | 17d-bereich-auswahl.js: O-08 Auswahlbereich (registriert in O-07 LW.bereiche). |
| 52 | `17e-bereich-verlauf.js` | 103 | 4254 | 17e-bereich-verlauf.js: NK-03 Bereich «Verlauf» (registriert in O-07 LW.bereiche, wie 17d). |
| 53 | `18-befehlsfeld.js` | 220 | 14564 | 18-befehlsfeld.js: Befehle und Suche (⌘K). Findet Befehle, die 60 Funktionen und Seiten. Besitzer: Paket Bauteile |
| 54 | `19-zoomleiste.js` | 116 | 6800 | 19-zoomleiste.js: untere Leiste der Dokumentfläche (Sandglas-Pille #lw-zoomleiste aus dem Gerüst). |
| 55 | `19b-statusleiste.js` | 227 | 10411 | 19b-statusleiste.js: Statusleiste wie Word mit Seitenzahl, Sprache, Barrierefreiheit, Ansichtsknoepfen und Zoomregler (O-10). |
| 56 | `19c-bereichssprung.js` | 129 | 6677 | 19c-bereichssprung.js: Bereichssprung mit F6 wie in Word (B4, Barrierefreiheit). |
| 57 | `20-app.js` | 481 | 35119 | 20-app.js: Anschluss an die Desktop-App (claude.use('desktop')): feste Ordner, Sicherung, Drucken, Mitteilungen, App-Menü, Installieren. |
| 58 | `30-tabellen.js` | 710 | 39859 | 30-tabellen.js: Tabellen (W20/P11): einfügen, Tab-Sprung, Zeilen/Spalten, Kopfzeile, Sortieren, Teilen mit wiederholter Kopfzeile. Besitzer: Paket Tab |
| 59 | `31-vault-suche.js` | 946 | 58653 | 31-vault-suche.js: Vault-Suche. Volltextsuche in drei Obsidian-Vaults (Markdown) auf dem Mac, nur lesend. |
| 60 | `32-suchen.js` | 400 | 19544 | 32-suchen.js: W11 Suchen und Ersetzen. Leiste oben rechts in der Arbeitsfläche, Treffer per CSS Custom Highlight API. |
| 61 | `33-zaehlen.js` | 157 | 8307 | 33-zaehlen.js: W7 Wörter und Zeichen zählen. Statuszeile und Dialog. |
| 62 | `34-fassungen.js` | 488 | 34381 | 34-fassungen.js: W15 Sichern und frühere Fassungen, Projektdatei speichern und laden. |
| 63 | `35-htmldossier.js` | 203 | 14765 | 35-htmldossier.js: Lernpfad-Dossier im Original (1:1) behalten, zeigen, Text ändern, speichern, als PDF drucken |
| 64 | `36-felder.js` | 270 | 17375 | 36-felder.js: Ausfüllfelder (W29): einfügen, bearbeiten, Übersicht, Hinweise. Besitzer: Paket «Ausfüllfelder und Seriendruck» |
| 65 | `37-serie.js` | 479 | 32287 | 37-serie.js: Seriendruck (W31): Vorlage (offenes Dokument) + Liste -> je Zeile eine Kopie mit ersetzten Platzhaltern. Besitzer: Paket «Ausfüllfelder u |
| 66 | `38-barrierefrei.js` | 415 | 29658 | 38-barrierefrei.js: Alternativtext für Bilder und Prüfung auf Barrierefreiheit (W35). Besitzer: Paket Barrierefreiheit |
| 67 | `40-export-pdf.js` | 2114 | 151717 | 40-export-pdf.js: PDF und Broschüre (W38/P28). Besitzer: Paket «PDF und Broschüre» |
| 68 | `41-bibliothek-plus.js` | 370 | 28366 | 41-bibliothek-plus.js: Bibliothek mit Papierkorb, Kopie für neue Klasse, Gruppieren und Filtern. Besitzer: Paket «Bibliothek plus» |
| 69 | `42-export-pptx.js` | 2116 | 156975 | 42-export-pptx.js: «Als PowerPoint speichern» (P27). Besitzer: Paket PowerPoint-Export |
| 70 | `43-pdfwerkstatt-kern.js` | 387 | 23286 | 43-pdfwerkstatt-kern.js: PDF-Werkstatt, Rechenteil (nur pdf-lib, ohne Oberfläche). Besitzer: Paket «pdfwerkstatt» |
| 71 | `43-pdfwerkstatt-renderer.js` | 229 | 13563 | 43-pdfwerkstatt-renderer.js: PDF-Werkstatt, Seitenvorschau über einen Adapter. Besitzer: Paket «pdfwerkstatt» |
| 72 | `43-pdfwerkstatt.js` | 405 | 32066 | 43-pdfwerkstatt.js: PDF-Werkstatt, Oberfläche und Befehl. Besitzer: Paket «pdfwerkstatt» |
| 73 | `44-import-word.js` | 1599 | 110346 | 44-import-word.js: W36 Word-Datei (.docx) als neues Dokument übernehmen. Bibliothek: mammoth (Text, Tabellen, Bilder), JSZip (Prüfung der Datei). |
| 74 | `45-export-word.js` | 2366 | 172495 | 45-export-word.js: «Als Word-Datei speichern» (export.docx). Besitzer: Paket Word speichern |
| 75 | `46-import-pptx.js` | 514 | 32646 | 46-import-pptx.js: PowerPoint-Datei (.pptx) als NEUE Präsentation übernehmen, mit ehrlichem Bericht. Paket «PowerPoint übernehmen» |
| 76 | `47-direktformat.js` | 169 | 12095 | 47-direktformat.js: Direktes Formatieren von markiertem Text (Schriftart, Schriftgrösse, Schriftfarbe) und Zeilenabstand des Absatzes. Paket «format» |
| 77 | `48-import-html.js` | 782 | 52065 | 48-import-html.js: HTML-Dossier (.html) als neues Dokument übernehmen. Keine Bibliothek: DOMParser des Browsers. |
| 78 | `48-lp-import-arten.js` | 745 | 44693 | 48-lp-import-arten.js: Bausteinarten des Lernpfad-Imports (Port von arten_a.py, arten_b.py, b_raster.py, b_navigation.py aus Davids Basic Skills Studi |
| 79 | `48-lp-import.js` | 1668 | 102422 | 48-lp-import.js: Lernpfad-Dossier (HTML aus dem Lernpfad-Generator) in das Studio-Modell übernehmen. Paket A der Lernpfad-Neubauten. |
| 80 | `49-lp-frei.js` | 1267 | 81115 | 49-lp-frei.js: Lernpfad-Dossier «Frei gestalten»: jedes Element des Dossiers wird ein eigener, frei beweglicher Rahmen (Runde 6) |
| 81 | `49-beamer.js` | 305 | 21392 | 49-beamer.js: «Beamer einrichten» (Wunschfunktion, Vorbau; Nummer: siehe EINBAU-beamer.md, Punkt 1) |
| 82 | `50-funktionen.js` | 157 | 8500 | 50-funktionen.js: Ansicht «Funktionen» (sichtbar: «Funktionsverzeichnis», erreichbar über das Hilfe-Menü und ⌘K): 68 Funktionen und 568 DesignCraft-Be |
| 83 | `51-kopffuss.js` | 299 | 18630 | 51-kopffuss.js: Kopf- und Fusszeile mit Seitenzahl (W22). Besitzer: Paket A (Etappe 3) |
| 84 | `52-fussnoten.js` | 221 | 13608 | 52-fussnoten.js: Fussnoten (W25): einfügen, Text ändern, löschen, Liste, Hinweise. Besitzer: Paket A (Etappe 3) |
| 85 | `53-verzeichnis.js` | 208 | 11976 | 53-verzeichnis.js: Inhalts-, Stichwort- und Abbildungsverzeichnis (W23): einfügen, ändern, entfernen, Hinweise. Besitzer: Paket B |
| 86 | `54-navigation.js` | 254 | 14577 | 54-navigation.js: Gliederung im Seitenbereich (W24, O-09): nur Überschriften, Suche, Sprung, Abschnitte verschieben. Besitzer: Paket Seiten |
| 87 | `54b-navigation-suchen.js` | 291 | 13013 | 54b-navigation-suchen.js: O-09 Reiter «Suchen» im Navigationsbereich links (#lw-suchen). |
| 88 | `55-verweise.js` | 631 | 39944 | 55-verweise.js: Links und Sprünge (W26), Querverweise, Stichworte, Bildbeschriftung (W27). Besitzer: Paket C (Etappe 3) |
| 89 | `56-fassung.js` | 365 | 19700 | 56-fassung.js: Lehr- und Lernendenfassung zuweisen und überblicken (W28). Besitzer: Paket D |
| 90 | `57-bausteine.js` | 354 | 22482 | 57-bausteine.js: Bausteine wiederverwenden (W30): Auswahl als Baustein sichern, Sammlung, einfügen. Besitzer: Paket D |
| 91 | `58-vorrat.js` | 26 | 46884 | 58-vorrat.js: Vorrat für Etappe 4 (erzeugt aus /etappe4-vorrat, nicht von Hand ändern). Besitzer: Leitung |
| 92 | `58-werkzeugleiste.js` | 740 | 44057 | 58-werkzeugleiste.js: Werkzeugleiste am linken Rand der Dokumentfläche (Paket W, W2: an das Studio angeglichen). |
| 93 | `58c-zeichenwerkzeuge.js` | 352 | 14882 | 58c-zeichenwerkzeuge.js: O-06 Flyout-Untermenü (Lang-Klick / Pfeil rechts) und Zieh-Werkzeuge |
| 94 | `59-kasten-daten.js` | 58 | 7504 | 59-kasten-daten: Tabelle der Kasten-Arten (Daten, kein Code). Spezifikation: docs/KASTEN-SPEZ.md. |
| 95 | `59-kasten.js` | 431 | 27244 | 59-kasten.js: Baustein «Kasten» (Merken, Schritte, Kacheln, …) als ein fester Blocktyp «kasten». Besitzer: Paket Kasten-Kern |
| 96 | `59-lernpfad.js` | 526 | 30658 | 59-lernpfad.js: Lernpfad-Dossier bearbeitbar im Werkzeug (LW.lernpfad). Paket C (Einbau). Besitzer: Paket C |
| 97 | `59-lp-einfuegen.js` | 695 | 53485 | 59-lp-einfuegen.js: Lernpfad-Dossier bearbeiten: Bausteine und Seiten einfügen, Teile und Zonen (Paket H). Besitzer: Paket H |
| 98 | `59-lp-export.js` | 507 | 28687 | 59-lp-export.js: Lernpfad-Dokumente in Word, PowerPoint, Suche und Sprachprüfung (Paket E) |
| 99 | `59-lp-pdf.js` | 228 | 15986 | 59-lp-pdf.js: PDF-Treue für Lernpfad-Dossiers (LW.lpPdf, Paket P). Spezifikation: docs/LERNPFAD-SPEZ.md |
| 100 | `59-lp-suchen.js` | 80 | 4955 | 59-lp-suchen.js: Lernpfad-Bausteine (typ 'lp') für Suchen/Ersetzen (32-suchen.js), Rechtschreibung (89-…, 98-wellen.js) |
| 101 | `59-lp-zeichner.js` | 1283 | 68282 | 59-lp-zeichner.js: Zeichner für Lernpfad-Dossiers (LW.lpZeichner), Port von web/zeichnen und web/kern/ableiten.js |
| 102 | `59-sonderbausteine.js` | 84 | 5609 | 59-sonderbausteine.js: Sonderdarstellung für die Kasten-Arten Zeitkopf (meta), Band, Lernzielleiste (lzbar), Weiter-Leiste (thfoot) |
| 103 | `60-absatzmarken.js` | 701 | 26960 | 60-absatzmarken.js: Absatzmarken (¶ Absatzende, ↵ Zeilenumbruch, · Leerzeichen, → Tab). Besitzer: Leitung |
| 104 | `60-bilder.js` | 689 | 48667 | 60-bilder.js: Bilder-Werkzeug (P12): einfügen im Text oder frei, ersetzen, zuschneiden, drehen, Verhältnis, Alternativtext, lösen/einsetzen. Besitzer: |
| 105 | `61-spruenge.js` | 321 | 24109 | 61-spruenge.js: Links und Sprungknöpfe (P15): Link/Sprung an einem Objekt, Sprungknöpfe, Liste aller Links und Sprünge. Besitzer: Paket A |
| 106 | `62-formen.js` | 892 | 68304 | 62-formen.js: Formen, Linien, Pfeile (P7). Besitzer: Paket B |
| 107 | `63-ausrichten.js` | 157 | 11023 | 63-ausrichten.js: Ausrichten, verteilen, Reihenfolge, Grösse angleichen, drehen (P8). Besitzer: Paket B |
| 108 | `64-symbole.js` | 391 | 24584 | 64-symbole.js: Symbole und Bausteine (P13). Besitzer: Paket C |
| 109 | `65-schaubild.js` | 782 | 59892 | 65-schaubild.js: Schaubilder (W32/P9, in der Art von SmartArt). Besitzer: Paket C |
| 110 | `66-folien.js` | 377 | 27508 | 66-folien.js: Folienformat (P1), Folienlayouts (P3), Foliennummern (P5). Besitzer: Paket D (Etappe 4) |
| 111 | `67-master.js` | 289 | 21906 | 67-master.js: Folienmaster (P2): Hintergrund, feste Elemente, Platzhalter der Layouts, Folie ohne Master. Besitzer: Paket E |
| 112 | `67b-muster.js` | 340 | 19879 | 67b-muster.js: Mehrere Muster mit Basis, Überschreiben, Lösen, Zurücksetzen (K-09a, K-09b). Besitzer: Kern |
| 113 | `67b-musteransicht.js` | 207 | 13137 | 67b-musteransicht.js: Musteransicht wie PowerPoint «Folienmaster» (K-09c, Entscheid E6). Besitzer: Kern |
| 114 | `68-designs.js` | 247 | 17692 | 68-designs.js: Designs (P4): Galerie, eigene Farben, Anwenden in einem Schritt, Anzeige-Variablen für dunkle Designs. Besitzer: Paket E |
| 115 | `68b-vorlagenpakete.js` | 723 | 60003 | 68b-vorlagenpakete.js: Vorlagen und Designsysteme (Runde 3, Paket «editor») |
| 116 | `68c-vorlagenpakete-daten.js` | 101 | 156829 | 68c-vorlagenpakete-daten.js: Vorlagenpakete (Runde 3, Paket «daten»). Nur Daten, kein Code. |
| 117 | `69-seitenvorlagen-daten.js` | 71 | 7089 | 69-seitenvorlagen-daten.js: die 16 Seitenvorlagen (Daten, keine Logik). Besitzer: Paket V |
| 118 | `69-seitenvorlagen.js` | 190 | 12715 | 69-seitenvorlagen.js: Seitenvorlagen (16), Querformat (Seite drehen), Schrift Century Gothic. Besitzer: Paket V |
| 119 | `70-notizen.js` | 159 | 9953 | 70-notizen.js: Notizen unter der Folie oder Seite (P19) und Lösungen der Seite. Besitzer: Paket A, erweitert von Paket N |
| 120 | `71-referent.js` | 328 | 21510 | 71-referent.js: Referentenansicht (P18) und Kopplung mit einem zweiten Fenster. Besitzer: Paket A |
| 121 | `72-uebergaenge.js` | 281 | 17966 | 72-uebergaenge.js: Folienübergänge (P20). Besitzer: Paket B (Etappe 5) |
| 122 | `73-animationen.js` | 442 | 30333 | 73-animationen.js: Animationen auf der Folie (P21). Besitzer: Paket B (Etappe 5) |
| 123 | `74-medien.js` | 396 | 27264 | 74-medien.js: Video und Audio (P14). Besitzer: Paket C (Etappe 5) |
| 124 | `75-zeichnen.js` | 352 | 21671 | 75-zeichnen.js: Zeichnen und Laserpunkt in der Vorführung (Etappe 5, Paket D). Besitzer: Paket D |
| 125 | `76-handzettel.js` | 410 | 26324 | 76-handzettel.js: Handzettel als PDF (P24). Besitzer: Paket A |
| 126 | `77-aufnahme.js` | 513 | 36538 | 77-aufnahme.js: Sprachaufnahme je Folie und Video der Vorführung (Paket F, Etappe 5, AUFBAU §17). |
| 127 | `78-schwebe.js` | 440 | 28059 | 78-schwebe.js: Nur in der installierten App: schwebendes Fenster (Notizen, Uhr, Stoppuhr) und Laserpunkt und Stift |
| 128 | `79-lineal.js` | 378 | 20958 | 79-lineal.js: Lineal ueber der Seite mit ziehbaren Einzugsmarken (O-05a/b). |
| 129 | `80-pruefregeln-daten.js` | 658 | 13456 | 80-pruefregeln-daten.js: Regeltabelle der Prüfregeln (Daten, keine Logik) |
| 130 | `80-pruefregeln-lp.js` | 971 | 66125 | 80-pruefregeln-lp.js: Prüfregeln für Lernpfad-Dokumente (Paket D) |
| 131 | `80-pruefregeln.js` | 774 | 59763 | 80-pruefregeln.js: Prüfregeln auf freiem Text, Zeitbilanz, Lernziele-Abdeckung (Paket R, Stufe 1 der Studio-Funktionen) |
| 132 | `81-stilsuche.js` | 295 | 18870 | 81-stilsuche.js: Stilsuche. Findet ß, gerade Anführungszeichen, doppelte Leerzeichen, verborgene Zeichen und Wörter der Du-Form. |
| 133 | `82-autotext.js` | 198 | 13839 | 82-autotext.js: AutoText. Kürzel -> Textbaustein, mit Tab (oder F3) an der Schreibmarke einfügen. |
| 134 | `83-grafik.js` | 168 | 9428 | 83-grafik.js: gemeinsamer Unterbau für Diagramme (W33/P10) und Formeln (W34/P16). Besitzer: Paket «Diagramme und Formeln» |
| 135 | `84-diagramme.js` | 595 | 46745 | 84-diagramme.js: Diagramme aus Zahlen (W33, P10). Besitzer: Paket «Diagramme und Formeln» |
| 136 | `84b-mermaid.js` | 532 | 48017 | 84b-mermaid.js: Diagramme aus Text mit Mermaid (Runde 2, Paket «diagramme») |
| 137 | `85-formeln.js` | 235 | 16663 | 85-formeln.js: Formeln (W34, P16). Besitzer: Paket «Diagramme und Formeln» |
| 138 | `86-sprache-lib.js` | 518 | 82331 | 86-sprache-lib.js: Bibliothekscode für das Sprachmodul, unverändert eingebettet (siehe LIZENZEN.md) |
| 139 | `87-sprache-daten.js` | 27929 | 3038902 | 87-sprache-daten.js: Daten des Sprachmoduls (erzeugt von tools/daten_einbetten.py) |
| 140 | `88-sprache.js` | 255 | 14032 | 88-sprache.js: Sprachmodul. Silbentrennung (Muster de-ch-1901), Lesbarkeit (Zählwerte, zwei belegte Formeln), Autokorrektur. |
| 141 | `89-sprache-rechtschreibung.js` | 464 | 27364 | 89-sprache-rechtschreibung.js: Rechtschreibprüfung mit Hunspell (WebAssembly) und dem Schweizer Wörterbuch. Läuft ohne Netz. |
| 142 | `90-hilfe-adapter.js` | 308 | 18870 | 90-hilfe-adapter.js: Adapter «Claude-Hilfen» (AUFBAU §13, dritter Adapter). |
| 143 | `91-hilfe-auftraege.js` | 160 | 9122 | 91-hilfe-auftraege.js: Anfragen an Claude bauen und Antworten prüfen (Grammatik, Synonyme, Übersetzen). |
| 144 | `92-hilfe.js` | 568 | 35660 | 92-hilfe.js: Grammatik prüfen, Synonyme, Übersetzen (Oberfläche). |
| 145 | `93-vergleich.js` | 899 | 49809 | 93-vergleich.js: W14 Dokumente vergleichen. Besitzer: Paket D (Etappe 6) |
| 146 | `94-sonderzeichen.js` | 115 | 9140 | 94-sonderzeichen.js: Sonderzeichen einfügen. Dialog mit Gruppen, Suche und «zuletzt benutzt». |
| 147 | `95-vorlesen.js` | 582 | 32373 | 95-vorlesen.js: Vorlesen mit der Stimme des Geräts (speechSynthesis). Besitzer: Paket B, Etappe 6. |
| 148 | `96-kommentare.js` | 830 | 53313 | 96-kommentare.js: Kommentare wie in Word (W12). Besitzer: Paket C (Etappe 6) |
| 149 | `97-schutz.js` | 527 | 28862 | 97-schutz.js: Dokument schützen (W16). Besitzer: Paket «Schützen» |
| 150 | `98-wellen.js` | 315 | 16858 | 98-wellen.js: Rechtschreibung beim Schreiben. Wellenlinien unter unbekannten Wörtern (CSS Custom Highlight API, wie 32-suchen.js). |
| 151 | `98b-material.js` | 1548 | 100489 | 98b-material.js: Material (Runde 2): Fenster «Material» und Schwebe-Auswahl (Werkzeugleiste links). Besitzer: Paket «kern» |
| 152 | `21b-seitengestalt.js` | 146 | 10502 | 21b-seitengestalt.js: Seitenfarbe und Wasserzeichen für Dokumente (Runde 7, NO-05, Paket M2-C) |
| 153 | `99-start.js` | 7 | 441 | 99-start.js: startet das Werkzeug, wenn alle Module geladen sind. Besitzer: Leitung |

## CSS-Dateien in Ladereihenfolge

| Nr. | Datei | Zeilen | Bytes |
|---|---|---|---|
| 1 | `00-werte.css` | 145 | 9722 |
| 2 | `05-glas.css` | 224 | 20003 |
| 3 | `10-rahmen.css` | 95 | 7195 |
| 4 | `11-kopf.css` | 110 | 9842 |
| 5 | `11b-schnellzugriff.css` | 24 | 1931 |
| 6 | `11c-statusleiste.css` | 48 | 3117 |
| 7 | `13b-fuehrungslinien.css` | 21 | 2532 |
| 8 | `13c-rahmenstil.css` | 14 | 1122 |
| 9 | `13d-ketten.css` | 19 | 2045 |
| 10 | `13e-umfluss.css` | 3 | 300 |
| 11 | `13f-ebenen.css` | 22 | 2035 |
| 12 | `13g-hilfslinien.css` | 33 | 3225 |
| 13 | `13i-anker.css` | 5 | 511 |
| 14 | `20-teile.css` | 279 | 28294 |
| 15 | `31-band.css` | 59 | 4644 |
| 16 | `31b-band-office.css` | 167 | 15216 |
| 17 | `31c-katalog.css` | 38 | 3460 |
| 18 | `32-seitenleiste.css` | 104 | 9911 |
| 19 | `32b-navigation-suchen.css` | 35 | 2770 |
| 20 | `33-flaeche.css` | 48 | 4358 |
| 21 | `34-panel.css` | 100 | 8418 |
| 22 | `34b-bereiche.css` | 38 | 3648 |
| 23 | `34c-auswahlbereich.css` | 38 | 3463 |
| 24 | `34e-verlauf.css` | 13 | 1435 |
| 25 | `34d-formatvorlagen.css` | 22 | 2083 |
| 26 | `31-vaults.css` | 36 | 3320 |
| 27 | `35-htmldossier.css` | 9 | 857 |
| 28 | `40-seite.css` | 88 | 7496 |
| 29 | `40b-fluss.css` | 14 | 1254 |
| 30 | `41-seitengestalt.css` | 13 | 1081 |
| 31 | `11b-bogen.css` | 11 | 1037 |
| 32 | `43-pdfwerkstatt.css` | 48 | 5356 |
| 33 | `49-beamer.css` | 9 | 741 |
| 34 | `50-ansichten.css` | 85 | 7824 |
| 35 | `52-export.css` | 59 | 4662 |
| 36 | `58-werkzeugleiste.css` | 74 | 6925 |
| 37 | `58c-flyout.css` | 18 | 2157 |
| 38 | `59-kasten.css` | 47 | 4597 |
| 39 | `59-lernpfad.css` | 9 | 733 |
| 40 | `59-lp-einfuegen.css` | 25 | 2227 |
| 41 | `59-lp-zeichner.css` | 72 | 10322 |
| 42 | `59-sonderbausteine.css` | 27 | 2653 |
| 43 | `60-absatzmarken.css` | 77 | 1601 |
| 44 | `60-kern.css` | 177 | 17521 |
| 45 | `13d-objekte-plus.css` | 39 | 3515 |
| 46 | `68b-vorlagenpakete.css` | 63 | 5965 |
| 47 | `69-seitenvorlagen.css` | 14 | 1384 |
| 48 | `70-notizen-plus.css` | 52 | 6834 |
| 49 | `71-bibliothek-plus.css` | 24 | 2481 |
| 50 | `72-suchen.css` | 35 | 2355 |
| 51 | `74-schreibhilfen.css` | 31 | 2804 |
| 52 | `79b-lineal-marken.css` | 28 | 2371 |
| 53 | `76-felder-serie.css` | 27 | 1592 |
| 54 | `78-barrierefrei.css` | 18 | 1150 |
| 55 | `79-wellen.css` | 15 | 1382 |
| 56 | `80-pruefregeln.css` | 22 | 1674 |
| 57 | `81-kopffuss-fussnoten.css` | 25 | 2276 |
| 58 | `82-hilfe.css` | 40 | 3870 |
| 59 | `83-diagramme-formeln.css` | 37 | 2530 |
| 60 | `83-verzeichnis-navigation.css` | 43 | 3733 |
| 61 | `84-kommentare.css` | 67 | 5357 |
| 62 | `85-verweise.css` | 6 | 406 |
| 63 | `86-vergleich.css` | 39 | 3500 |
| 64 | `87-fassung-bausteine.css` | 25 | 1927 |
| 65 | `88-schutz.css` | 39 | 4083 |
| 66 | `89-vorlesen.css` | 29 | 2499 |
| 67 | `90-bilder.css` | 43 | 3775 |
| 68 | `91-formen.css` | 32 | 2491 |
| 69 | `92-symbole.css` | 49 | 4346 |
| 70 | `93-folien.css` | 33 | 2623 |
| 71 | `94-master.css` | 88 | 8218 |
| 72 | `95-notizen.css` | 46 | 4210 |
| 73 | `96-bewegung.css` | 69 | 5676 |
| 74 | `97-medien.css` | 26 | 2332 |
| 75 | `98-zeichnen.css` | 31 | 3003 |
| 76 | `99-aufnahme.css` | 70 | 6874 |
| 77 | `96a-warmgrau-flaechen.css` | 32 | 2170 |
| 78 | `96b-warmgrau-knoepfe.css` | 37 | 6311 |
| 79 | `99b-kontrast.css` | 45 | 2968 |
| 80 | `99c-material.css` | 223 | 18917 |
| 81 | `84b-mermaid.css` | 26 | 1994 |

## Ereignisse (`LW.melde` und `LW.an`)

Gezählt per Mustersuche nach `LW.melde('name'` und `LW.an('name'` bzw. `LW.anZuerst`. Aufrufe mit zusammengesetztem Namen oder über eine Variable fehlen in dieser Zählung.

| Ereignis | gemeldet (Stellen) | gehört (Stellen) |
|---|---|---|
| `doc-geladen` | 1 | 50 |
| `doc-geaendert` | 4 | 43 |
| `start` | 1 | 30 |
| `auswahl` | 13 | 12 |
| `ansicht` | 1 | 23 |
| `modus` | 1 | 21 |
| `tippt` | 2 | 8 |
| `befehl-neu` | 4 | 4 |
| `schau-start` | 1 | 7 |
| `schau-ende` | 1 | 6 |
| `fluss-fertig` | 1 | 6 |
| `objekt-auswahl` | 3 | 4 |
| `panel-reiter` | 5 | 1 |
| `suchen-aktualisiert` | 5 | 1 |
| `zoom` | 2 | 4 |
| `hilfslinien` | 5 | 0 |
| `objekt-doppelklick` | 1 | 4 |
| `block-doppelklick` | 1 | 4 |
| `htmldossier-stand` | 4 | 1 |
| `schau-folie` | 0 | 5 |
| `link-klick` | 3 | 1 |
| `seiten-wahl` | 2 | 2 |
| `design-geaendert` | 2 | 2 |
| `seitenbereich` | 1 | 3 |
| `hilfe` | 4 | 0 |
| `text-gelesen` | 1 | 3 |
| `sprache-woerter` | 2 | 2 |
| `ablage-fortschritt` | 2 | 2 |
| `bereit` | 1 | 3 |
| `autotext` | 3 | 0 |
| `stimmung` | 1 | 2 |
| `gespeichert` | 1 | 2 |
| `sl-reiter` | 1 | 2 |
| `zeige-hinweise` | 2 | 1 |
| `hinweise` | 2 | 1 |
| `funktion-echt` | 1 | 1 |
| `anzeige` | 2 | 0 |
| `befehl` | 1 | 1 |
| `bereiche-neu` | 1 | 1 |
| `htmldossier-bereit` | 1 | 1 |
| `ablage-fremd` | 1 | 1 |
| `bausteine-geaendert` | 1 | 1 |
| `stichwort-doppelklick` | 1 | 1 |
| `bereiche-stapel` | 1 | 1 |
| `kopffuss-doppelklick` | 1 | 1 |
| `verweis-doppelklick` | 1 | 1 |
| `schau-ansicht` | 0 | 2 |
| `fussnote-doppelklick` | 1 | 1 |
| `verlauf` | 1 | 1 |
| `fokus-verloren` | 1 | 1 |
| `schau-schritt` | 0 | 1 |
| `wert` | 1 | 0 |
| `werkzeug` | 1 | 0 |
| `lineal` | 1 | 0 |
| `kontext` | 1 | 0 |
| `lp-baustein` | 1 | 0 |
| `ablage-uebernahme` | 1 | 0 |
| `fassung-gesetzt` | 1 | 0 |
| `schutz` | 0 | 1 |
| `lp-seite` | 1 | 0 |
| `ebenen-aktiv` | 1 | 0 |
| `nav` | 1 | 0 |

Ereignisse, die gemeldet, aber nirgends gehört werden: `ablage-uebernahme`, `anzeige`, `autotext`, `ebenen-aktiv`, `fassung-gesetzt`, `hilfe`, `hilfslinien`, `kontext`, `lineal`, `lp-baustein`, `lp-seite`, `nav`, `werkzeug`, `wert`.

Ereignisse, die gehört, aber nirgends gemeldet werden (nach dieser Zählung): `schau-ansicht`, `schau-folie`, `schau-schritt`, `schutz`.

## Weitere Zählungen

- `LW.befehl('…'` im Quelltext: 321 Stellen. Zur Laufzeit angemeldet: 375 Befehle (gemessen im Browser, Ansicht Bibliothek).
- `LW.aendern(` im Quelltext: 203 Stellen in 70 Dateien.
