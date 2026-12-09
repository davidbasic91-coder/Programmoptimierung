<!-- Rohbericht von Subagent #2 (Sonnet), unverändert. Befund des Subagenten. Was A nachgeprüft hat, steht in docs/etappe-1-karte.md. -->

# Karte: Datenmodell und Abläufe des Lernwerkzeugs (Etappe 1, Subagent #2)

Kennzeichnung: **gelesen** = Datei:Zeile angegeben. **vermutet** = ausdrücklich so markiert. Alle Pfade liegen unter `ziel/src/js/`. Ich habe `docs/antworten-nutzer.md` und `ziel/soll/AUFTRAG.md` zuerst gelesen. Der Nutzer nennt als wichtig:
- zu viele Einfüge- und Übernahme-Wege,
- die Darstellung der Vault-Bausteine,
- ob der Claude-Konnektor dem Add-in gleichwertig ist,
- Langsamkeit.

Es kam nichts aus dem Gedächtnis (Memory), der Index war leer.

---

## 1. Datenmodell

### 1.1 Dokument (`LW.zustand.doc`)
- **Anlegen:** `LW.neuesDokument` (06-modell.js:251-263) setzt folgende Felder:
  - `id`, `titel`, `art` (`'dokument'` oder `'praesentation'`)
  - `format {b,h}`
  - `raender {o,r,u,l}`
  - `vorlagen` (Formatvorlagen, 06-modell.js:215-230)
  - `seiten[]`, `sprache` ('de-CH'), `erstellt`, `geaendert`, `v: 2`
- **Formate** (06-modell.js:8-11): Dokument 210×297 mm, Präsentation 338,67×190,5 mm.
- **Weitere Arten**
  - `art:'htmldossier'`: Felder `html`, `seiten:[]`, `seitenZahl`, `quelle` (35-htmldossier.js:71).
  - Lernpfad-Dossier: `doc.lernpfad` (u. a. `lernpfad.medien`, 06-modell.js:274) und Blocktyp `lp` (59-lernpfad.js:7).
- **Optionale Felder** (06-modell.js:327-343, nur wenn vorhanden):
  - `nummerierungen`, `objektformate`, `bogen`, `seitenfarbe`, `wasserzeichen`.
  - `farben` und `design` (06-modell.js:164, 68-designs.js:2).
  - `stil` mit `folie/tabelle/liste/kopfFuss/kaesten/toene` (06-modell.js:182-188).
  - `master` und `layouts` (67-master.js:2).
  - `muster` (67b-muster.js:2-9).
  - `ebenen` (13f-ebenen.js:2).
  - `serie` (37-serie.js:3).
  - `schutz` (97-schutz.js:2).
  - `kopfzeile`, `fusszeile` (51-kopffuss.js:2).
  - `kommentare` (45-export-word.js:232).
  - `klasse`, `lernsituation` (04-ablage.js:442-443).
  - `migration`, `nurLesen` (06d-migrationen.js:30, 06-modell.js:431).
  - `stories` (06b-story.js:1-7).

### 1.2 Seite, Rahmen, Block
- **Seite:** `{id, layout, rahmen[], notizen}` (06-modell.js:235-248).
  - Weitere Felder: `animationen` (06-modell.js:277-289), `aufnahme` (06-modell.js:272), `muster`, `musterSeite`, `ohneMaster` (67b-muster.js:5-9), `fassung` (56-fassung.js:7), `abschnitt` (07b-abschnitte.js:5).
- **Rahmen:** `{id, typ, platzhalter, rolle, x, y, b, h, bloecke[]}` in mm (06-modell.js:291-293).
  - Rollen: `haupt`, `titel`, `inhalt`, `zusatz`, `frei` (06-modell.js:14-30, 53, 292).
  - Weitere Felder: `story`, `anker` (06-modell.js:337), `ebene`, `verborgen` (13f-ebenen.js:2), `vonMuster`, `eigen`, `geloest` (67b-muster.js:6-8), `link`, `objektformat`, `stil`.
- **Block** (`bloecke`, Zugriff Story-sicher über `LW.rahmenBloecke` und `06b-story.js`):
  - `absatz`: `{id, typ, vorlage, html, liste, ausrichtung}` (06-modell.js:232-234).
  - `bild`: `{medienId, alt, dekorativ, b, v, ausrichtung}` (06-modell.js:295-297).
  - `tabelle`: `zeilen`, `spalten`, `kopfzeilen`, Zellen `{html, cs, rs, weg}` (57-bausteine.js:66-80).
  - `feld`: Arten `text`, `mehrzeilig`, `ankreuz`, `auswahl`, dazu `name`, `beschriftung`, `pflicht`, `wert` (09-feld.js:2-9).
  - `kasten`: `{art, titel, text, eintraege, loesung, fassung}` (59-kasten.js:3).
  - `lp`: Lernpfad-Baustein (59-lernpfad.js:7).
  - Weitere: Diagramm, Formel, Schaubild, Symbol. Das sind Blocktypen über `LW.blocktyp` (00-kern.js:698-703); ihre Felder habe ich nicht einzeln gelesen.

### 1.3 Story, Kette, Fluss
- **Story:** `doc.stories[id] = {id, bloecke[], rahmen:[Rahmen-Ids]}`.
  - Die Reihenfolge der Rahmen steht nur in `story.rahmen` (06b-story.js:1-3, 15-18).
  - Ein Rahmen ohne `story` ist seine eigene implizite Story (06b-story.js:3).
  - Bei Rahmen mit `story` ist `rahmen.bloecke` ein nicht aufzählbarer Getter/Setter, nie in JSON (06b-story.js:77-81).
  - Anteil je Rahmen misst `10d-fluss.js` (06b-story.js:7, 59-66).
- **Kette:** Verketten per Maus, Ports oben links und unten rechts (13d-ketten.js:1-8).
- **Textfluss:** neue Dokumente (`art` 'dokument', kein Lernpfad) bekommen eine Hauptstory (16-rahmen.js:311-313). Der HTML-Import tut das ebenfalls (48-import-html.js:654-659).
- **Versionspflicht:** `LW.braucheV3` ist wahr bei Stories, Mustern oder Ebenen (06b-story.js:55).

### 1.4 Fassungen (zwei verschiedene Dinge)
- **Lehr-/Lernendenfassung:** Werte `lehr`, `lern`, `alle`.
  - Sie sitzt als `span[data-lw-fassung]` im Text, `data-fassung` am Block, `block.fassung` oder `seite.fassung` (56-fassung.js:4-8, 12-13).
  - Der Export filtert über `LW.fassung.fuerExport` (40-export-pdf.js:1988-1989).
- **Frühere Fassungen (Versionen):**
  - Schlüssel `fl-<id>` und `f-<id>-<fid>-tN` (04-ablage.js:331-339, 470-474).
  - Auto-Fassung höchstens alle 10 Minuten (16-rahmen.js:488, 577-580), höchstens 20 (04-ablage.js:6) und höchstens 3-mal die Grösse des Dokuments (04-ablage.js:479).
  - Sicherungsfassungen vor einer Migration: Feld `sicherung:true`, `v` (04-ablage.js:337).

### 1.5 Folien, Master, Muster
- **Eingebaute Layouts:** `text`, `titel`, `titel-inhalt`, `nur-titel`, `zwei-inhalte`, `abschnitt`, `leer` (06-modell.js:13-30).
- **`LW.layout(doc,id)`** legt `doc.layouts[id]` und `doc.stil.folie.layouts[id].{vorlagen,platzhalter}` über die Grundlayouts (06-modell.js:33-76).
- **Master:** `doc.master = {hintergrund, elemente[]}` (67-master.js:2).
- **Weitere Muster:** `doc.muster[id] = {id, name, basis, hintergrund, elemente}` (67b-muster.js:2-9). Dazu gibt es eine Musteransicht (67b-musteransicht.js:1).

### 1.6 Versionen und Migrationen
- `LW.MODELL_V = 3` (06-modell.js:4-6).
  - Ein Dokument bleibt v2, solange es kein v3-Merkmal braucht (04-ablage.js:343-353).
  - Ist `doc.v` höher als `MODELL_V`, wird das Dokument nur gelesen (`nurLesen`, 06-modell.js:431).
- `LW.migriere` (06-modell.js:428-451): ergänzt Vorgaben für v1/v2 und bereinigt die optionalen Felder.
- `06d-migrationen.js`:
  - `LW.migriereSchritt(nach, fn)` trägt Stufen ab 3 ein (16-19).
  - Es läuft im Speicher beim Laden, nie auf der Platte (3-4).
  - Es führt `doc.migration[]` mit `{von,nach,zeit}` (30).
  - Es prüft Invarianten I1-I11 (96-121) und hat einen Trockenlauf `ablage.migration-pruefen` (124-150).
- Nach einer Umstellung wird beim ersten Speichern der Rohtext als Sicherungsfassung abgelegt (04-ablage.js:282-285, 330-341, 417).
- **Stand heute:** In den gelesenen Dateien fand ich keinen Aufruf von `LW.migriereSchritt` ausserhalb von 06d. Das ist **nur durch meine Stichproben belegt**, nicht per Grep über alle Dateien geprüft.

---

## 2. Speicherung

- **Drei Unterlagen** mit gleicher Schnittstelle `kv.get/set/del` (`A.art` = `'konto'`, `'browser'` oder `'datei'`):
  1. **Konto-Datenbank** des Artefakts: `db.collection('data/users/'+uid)`, Fristen 15 s/20 s (04-ablage.js:20-27).
  2. **Browser:** `localStorage` mit Vorsilbe `lw1:` (04-ablage.js:28-35). Der Text für den Nutzer nennt das einen «Notbehelf» (16-rahmen.js:635).
  3. **Datei-Ablage:** eine JSON-Datei je Schlüssel in `~/Bau/Lernwerkzeug-Artefakt/Daten` (03-ablage-datei.js:1-9, 61-80), atomar über `.tmp` und `rename` (50-58).
     - Voraussetzung: installierte App, `desktop.fs` und Recht `full-access` (83-91).
     - Beim ersten Start wird einmal gefragt (`ersteFrage`, 03-ablage-datei.js:208-217, `localStorage`-Merker).
     - Konto-Daten werden dabei übernommen (04-ablage.js:52-54).
- **Auswahl** (04-ablage.js:36-56): Fähigkeiten `db` und `user` → sonst Browser → danach `desktop` → Datei-Ablage.
- **IndexedDB: kein Treffer** im Quelltext (Grep ohne Treffer).
- **Schlüssel**
  - `index`: `{dokumente:{id:{titel,art,geaendert,seiten,korb?,lernpfad?,klasse?,lernsituation?}}}` (04-ablage.js:249-250, 440-446).
  - `d-<id>`: Kopf `{v, gen, teile, tg[], titel, art, geaendert, seiten}` (430-431).
  - `d-<id>-g<gen>-t<i>`: Dokumentteile (125).
  - `fl-<id>`, `f-<id>-<fid>-tN`: Fassungen.
  - `m-<mid>`, `m-<mid>-tN`, `mi`: Medien (564-566).
  - `sm-<name>`: Sammlungen, z. B. `bausteine` (656, 57-bausteine.js:2).
  - `w-<name>`: kleine Einstellungen (683-687).
- **Format der Dokumentteile**
  - Das ganze Dokument ist JSON, in Teile à höchstens 190 000 Byte geschnitten (04-ablage.js:5, 68-77).
  - Teilgrenzen liegen an Seiten und Story-Blöcken (146-205). Unveränderte Teile werden nicht neu geschrieben, Erkennung über einen Fingerabdruck (115-127, 422-426).
  - Der Kopf wird zuletzt geschrieben, alte Teile danach gelöscht (429-438). Die Schreibvorgänge laufen nacheinander (59-64).
  - Das Format ist nur vorwärts kompatibel (109-113).
- **Medien:** Base64 in Teilen; Dateien über 4 MB gehen nur über die Datei-Ablage `assets`. Videos (MP4/WebM) bis 20 MB liegen dort (04-ablage.js:571-603). Das Laden läuft über `/_blob/<id>` (617, 08-medien.js:101).
- **Auto-Speichern:** 1,5 s nach jeder Änderung (16-rahmen.js:592-598).
  - Zusätzlich beim Verlassen (`beforeunload`, 722-729) und beim Ausblenden des Tabs (730).
  - Beim Wechsel Ansicht/Dokument wird zuerst gespeichert (238-257, 279-298).
- **Konflikt:** Vergleich der Generation `gen` (04-ablage.js:410-413). Im Browser meldet das `storage`-Ereignis fremde Änderungen (386-401). «Meinen Stand behalten» legt den fremden Stand vorher als Fassung ab (366-384, 416).
- **Sicherung auf dem Mac:** Ordner `~/Bau/Lernwerkzeug-Artefakt/{Ausgabe,Sicherung}`, Abstand 60 s (20-app.js:9-17). Der Ablauf der Sicherung ist **nicht** gelesen.
- **Projektdatei:** `.lernwerk.json`, optional mit Kennwort, AES-GCM 256 und PBKDF2 mit 600 000 Runden (34-fassungen.js:1-4, 16).
- **UI-Zustand:** `localStorage` `lw1-ui:<name>` (04-ablage.js:693-694, 03-glas.js:34-35). Material-Verlauf unter `lw1-ui:material` (98b-material.js:25). Claude-Schalter: `lw-hilfe-aus` (90-hilfe-adapter.js:9, 21).
- **Papierkorb:** `index[id].korb` (04-ablage.js:252-272).
- **Rückgängig/Wiederholen:** nur im Speicher, höchstens 200 Schritte (00-kern.js:314).

---

## 3. Hauptabläufe

### a) Start bis zur ersten Anzeige
1. `99-start.js:5-7` ruft `LW.start()` beim `DOMContentLoaded` (oder sofort).
2. `start()` (16-rahmen.js:674-702):
   - hängt Klicks und Tastenkürzel ein,
   - meldet `LW.melde('start')`,
   - ruft `LW.zeigeAnsicht('bibliothek')`,
   - zeigt «Die Ablage wird geöffnet …» (700).
3. Danach `A.bereit.then(zeichneOrt; zeichneBibliothek)` (701).
4. `A.bereit` (04-ablage.js:36-56):
   - `LW.faehigkeit('db')` und `('user')` parallel,
   - dann nacheinander `faehigkeit('desktop')`, `ersteFrage`, `bereit`, bei Konto-Daten die Übernahme.
5. `LW.faehigkeit` (00-kern.js:724-740) wartet bis zu 15 × 100 ms auf `window.claude.use`, dann je Fähigkeit bis 12 s.
6. Ob beim Start das zuletzt offene Dokument geöffnet wird: `A.merke('zuletzt', id)` wird geschrieben (16-rahmen.js:283, 293, 324). Ich fand **keinen Leser** davon. **Vermutet:** Start landet immer in der Bibliothek.
7. Fenster mit Adress-Marke `#lw-beamer=<id>`: Aufbau 49-beamer.js:11, 18. Wo sie beim Start ausgewertet wird, habe ich **nicht** gefunden (siehe «Nicht geprüft»).

### b) Dokument anlegen, öffnen, speichern
- **Anlegen:** Befehl `dokument.neu` (16-rahmen.js:342-394).
  - Dialog mit Titel, Art (Dokument A4, Präsentation 16:9, «Lernpfad-Dossier») und Vorlage («Ohne Vorlage» oder Paket, gruppiert Original/Ähnlich/Kontrastierend, «Mit Vorschau wählen …»).
  - Knopf «Anlegen». Bei «Lernpfad-Dossier» heisst er «Datei wählen …» und ruft `import.html` auf (347, 372-377, 392).
  - `LW.neu` (299-329): erst alles speichern, dann `LW.neuesDokument(...)`, bei Vorlage `vorlagenpakete.aufDoc`, Textfluss, `A.speichern`, `setzeDoc`, Ansicht `editor`.
- **Öffnen:** `LW.oeffne(id)` (279-298).
  - Es sichert zuerst das offene Dokument und lädt dann über `A.laden` (04-ablage.js:274-290: Teile lesen, parsen, `LW.migriere`).
  - `art:'htmldossier'` geht an `LW.htmlDossier.zeige` (16-rahmen.js:283), sonst `setzeDoc` (230-236): Verlauf leeren, `doc-geladen` melden.
- **Speichern:**
  - `doc-geaendert` → Timer 1,5 s → `jetztSpeichern` → `A.speichern` (16-rahmen.js:592-598, 570-590). Details unter Speicherung.
  - ⌘S: `jetztSpeichern(true)` (667).
  - Das HTML-Dossier-Original speichert nur über `D.speichern` (35-htmldossier.js:98-109), nicht über den Kern-Timer (16-rahmen.js:600).

### c) Dokument einfügen oder übertragen: alle Wege

| # | Weg | Sichtbare Schaltfläche / Entscheidung | Ergebnis | Fundstelle |
|---|---|---|---|---|
| 1 | Bibliothek, Kopf «Datei übernehmen» (Menü) | Menü: «Word-Datei (.docx)», «PowerPoint-Datei (.pptx)», «HTML-Dossier (.html)», «Projektdatei des Lernwerkzeugs» | je ein **neues** Dokument | 16-rahmen.js:198-208 |
| 2 | Word | Dateiwahl, 40 MB, Fortschritt, **Berichtsdialog** «Übernommen / Nicht übernommen / Gut zu wissen» | neues Dokument (mammoth, JSZip), danach `A.speichern` und `LW.oeffne` | 44-import-word.js:1555-1597, 1541-1543 |
| 3 | PowerPoint | Dateiwahl, 40 MB, Zip-Schutz 600 MB (pptxtojson, JSZip) | neue Präsentation mit Bericht | 46-import-pptx.js:1-28, 512 |
| 4 | HTML, **kein** Lernpfad | Dateiwahl, kein Zwischendialog | `H.ausText`: Bausteine, Text auf Seiten verteilt, Textfluss, Bericht | 48-import-html.js:737, 758-761, 660-682 |
| 5 | HTML, **Lernpfad-Dossier** (erkannt an `section.page`) | **Dialog «Lernpfad-Dossier übernehmen»** mit Knöpfen: «Abbrechen», «In Bausteine umwandeln», «Original 1:1», «Bearbeitbar übernehmen», «Frei gestalten» (Hauptknopf, «empfohlen») | vier verschiedene Ergebnisse, siehe unten | 48-import-html.js:719-737; 35-htmldossier.js:65 |
| 6 | «Neues Dokument» → Art «Lernpfad-Dossier» | Knopf «Datei wählen …» | geht in Weg 5 | 16-rahmen.js:347, 372-377, 392 |
| 7 | Einfügen aus der Zwischenablage | ⌘V im Textrahmen | Absätze (Word-Erkennung), eigener Rückgängig-Schritt «Einfügen» | 10-editor.js:1080-1105 |
| 8 | Bild aus der Zwischenablage (auch aus dem Menü) | ⌘V | Bild-Werkzeug | 60-bilder.js:118 |
| 9 | PDF | Kopf «PDF-Werkstatt» | Fremde PDFs ansehen/bearbeiten, Liste **nur im Arbeitsspeicher**; «Speichern» lädt herunter, jede Änderung ist eine neue Datei | 16-rahmen.js:209; 43-pdfwerkstatt.js:1-5, 11-13 |
| 10 | Vault-Treffer | «An der Schreibmarke einfügen» / «Als Zitat einfügen» | Text oder Zitat über `LW.einfuegenHtml` | 31-vault-suche.js:696-703, 850-856 |
| 11 | Baustein | Dialog «Bausteine» → «Einfügen» | Blöcke aus der Sammlung | 57-bausteine.js:282-286 |
| 12 | Material / Web | Fenster «Material» (98b-material.js), Reiter «Im Web suchen» | Der Nutzer speichert das Bild selbst und zieht es ein (98b-material.js:1478) | 98b-material.js:1446-1479 |

- **Die vier Ergebnisse von Weg 5**
  - «Original 1:1»: `art:'htmldossier'`; `designMode` im Rahmen, Text ändern, Felder ausfüllen, Speichern und Druck (35-htmldossier.js:1-6). **Nicht** möglich: Prüfregeln, Formatvorlagen, Word/PowerPoint (48-import-html.js:734; 35-htmldossier.js:6).
  - «Bearbeitbar übernehmen»: `LW.lernpfad.uebernimm` (59-lernpfad.js), Blocktyp `lp`, mit Zeichner und Exporten (48-import-html.js:733, 742-749).
  - «Frei gestalten»: `LW.lpFrei.uebernimm` (49-lp-frei.js:1-15). Jedes Element wird ein eigener Rahmen, das Dokument hat keinen Hauptrahmen. Es wird in einem unsichtbaren Rahmen gerendert und vermessen, mit Bericht.
  - «In Bausteine umwandeln»: Textmodell wie Weg 4. Die Gestaltung geht verloren (48-import-html.js:735).
- **Beschriftungen:** «am Original bearbeiten» gibt es als Knopftext **nicht**. Die nächste Entsprechung ist «Original 1:1» (siehe oben). «Frei gestalten» steht wörtlich in 48-import-html.js:729.
- **Automatische Wahl:** Die Wahl in Weg 5 wird jedes Mal abgefragt. Ich habe **keinen** gemerkten Standard gefunden (`A.merke` wird dort nicht aufgerufen, gelesen 719-737).
- **Gemeinsamer Schluss** der Importe: `LW.ablage.speichern(d)` → `LW.oeffne(d.id)`. Bei einem Fehler `LW.ablage.loeschen(d.id)` (44-import-word.js:1541-1549; 48-import-html.js:674-681).
- **Mehrfachklick-Schutz:** `LW.einmal('import.docx' …)` (44-import-word.js:1592; 48-import-html.js:775). Die Definition von `LW.einmal` habe ich nicht gelesen.

### d) Text bearbeiten und formatieren
- Die Seiten sind `contenteditable`-Rahmen. Listener: `keydown`, `beforeinput`, `input`, `paste`, `composition*`, `dblclick`, `click`; `drop` und `dragover` werden verhindert (10-editor.js:1109-1144).
- **DOM → Modell:** `E.syncAusDom` sammelt die «schmutzigen» Seiten und liest per `leseRahmen` zurück, in einem `LW.aendern` (10-editor.js:552-581, 461).
  - Tippen wird zu einem Rückgängig-Schritt zusammengefasst: Pause unter 1 s, Schritt höchstens 3 s alt (00-kern.js:315, 534-545).
  - Danach melden `text-gelesen` (Fluss neu) und Überlaufprüfung «Seite zu voll» (10-editor.js:578-579).
- **Formatieren:**
  - `E.domBefehl(titel, fn)` arbeitet über `execCommand` im DOM und schreibt dann zurück (10-editor.js:584-594).
  - Zeichenformat, Marker, Formatvorlagen, Format übertragen, Listen: 12-text.js. Schriftart/-grösse/-farbe: 47-direktformat.js. Nummerierung: 12c-nummerierung.js.
  - Autofit: 12b-autofit.js. Rahmen gestalten: 13c-rahmenstil.js. Lineal: 79-lineal.js.
- **Band** (Menüband): Reiterdaten `LW.BAND_O {dokument, praesentation, kontext}` (14c-band-daten.js:1-25), Zeichner 14d, Kontextreiter 14e, Katalog 14f, Überlauf 14g, Alt-Tastenhinweise 14h, Befehle 14i.
- **Rechte Leiste:** Reiter `eigenschaften`, `hinweise`, `claude`, `vaults` (17-panel.js:390-399), dazu Bereiche (17b-17e).
- **Rechtschreibung:** Wellenlinien als CSS-Highlight-Bereiche, nie im Modell (98-wellen.js:1-5); Hunspell/WASM (89-sprache-rechtschreibung.js:1).

### e) Export
- Der Hauptknopf «Exportieren» öffnet die Ansicht `export` (16-rahmen.js:214, 17-panel.js:409-547).
  - Die Export-Karten zeigen je Ziel «Geht verloren»-Sätze (`LW.exportVerlust`, 17-panel.js:417-429).
  - Davor stehen Prüfgruppen: Prüfregeln, Barrierefreiheit, Verluste (17-panel.js:432-459).
- **PDF:** `export.pdf`, `export.broschuere`, `export.pdf-doppelseiten`, `export.pdf-formular`, `export.pdf-dialog` (40-export-pdf.js:2029-2050), mit pdf-lib und fontkit (14-15).
  - Ablauf `exportiere` (1983-2023): Fassung filtern, Fortschritt, `PDF.bytes`, `LW.herunterladen`, Bericht «Nicht ganz übernommen».
  - Ausgefüllte Feldwerte kommen ins PDF (1998-1999).
- **PowerPoint:** `export.pptx` (42-export-pptx.js:2071, pptxgen). **Word:** `export.docx` (45-export-word.js:2314, docx-Bibliothek, JSZip).
- **Handzettel-PDF:** 76-handzettel.js:1. **Lernpfad-Exporte:** 59-lp-export.js:1, 59-lp-pdf.js:1.
- **HTML-Dossier als Ergebnis:** Es gibt **keinen** Befehl `export.html`. Gelesen ist nur `D.herunterladen` für das «Original 1:1»-Dokument (35-htmldossier.js:122-126) und `D.drucken` (117-121). Ein Weg «Lernpfad-Dokument als HTML zurück» ist **nicht** gefunden.
- **Ablieferung:** `LW.herunterladen` (00-kern.js:769-807) nimmt der Reihe nach:
  1. App-Ordner `Ausgabe`, wenn `LW.app.da()`,
  2. Fähigkeit `downloads.save`,
  3. `<a download>` im Browser.

### f) Vault
- **Vault-Suche** (31-vault-suche.js), nur lesend (1-8):
  - Drei Vaults: BFS `~/Desktop/BFS/BFS`, Didaktik `~/Desktop/BFS/Didaktik`, Aufgaben `~/Desktop/BFS/BKU1` (15-19). Der Ordner ist änderbar und wird gemerkt.
  - **Nur in der installierten App** mit `desktop.fs` (36-42). Im Browser steht nur der Grund da (859-867).
  - Recht `full-access`: erst fragen beim Klick auf «Einlesen» (69-72, 810-814).
  - Index im Speicher, gespeichert im Ordner `Daten` (21, `speichere Index`); Markdown wird rekursiv gelesen (23-25: 8 parallel, 2 MB je Datei, 100 000 Dateien).
- **Reiter «Vaults»** in der rechten Leiste (6, 859-903):
  - Auswahl BFS/Didaktik/Aufgaben/Alle, Suchfeld, Status, «Einlesen», «Ordner ändern».
  - Trefferliste mit höchstens 30 Treffern (780), Vorschau mit Umfang «Abschnitt» oder «Ganze Notiz» (760-765).
  - Knöpfe «An der Schreibmarke einfügen» und «Als Zitat einfügen» (888, 850-856).
  - Treffer erscheinen mit Titel, Ordner, Abschnitt, Ausschnitt und «Fundstelle» (788-803).
- **Einfügen:** `V.einfuegen` → `mdZuHtml` → `ablegen` → `LW.einfuegenHtml` (31-vault-suche.js:675-703; Anbindung 10b-zitat-anbindung.js:28). Fehlt `LW.einfuegenHtml`, geht der Text nur in die Zwischenablage (685-688).
- **Befehle:** `vault.suche`, `vault.neu-einlesen`, `vault.ordner` (914-945).
- **Bausteine (57-bausteine.js):** ein anderes System.
  - Sammlung `bausteine`, `{v:1, liste:[{id,name,erstellt,bloecke,fussnoten,medien}]}` (1-5).
  - Grenzen 40 Blöcke je Baustein, 200 Bausteine (9). «Mitgeliefert» ist fest im Code (4, 311).
  - Dialog «Bausteine» mit Suche, «Auswahl als Baustein sichern», «Einfügen», «Umbenennen», «Löschen» (281-335). Befehle `bausteine.zeigen`, `baustein.speichern` (343-350).
- **Verbindung** zwischen Vault-Reiter und Bausteinen: im gelesenen Code **keine** (vermutet nicht vorhanden).

### g) Claude-Konnektor / Hilfe
- **Wie Claude angesprochen wird:** nur über `LW.faehigkeit('sample')` (90-hilfe-adapter.js:2, 25-30, 94-118).
  - Aufruf: `quelle(auftrag, {modelTier: 'quick'|'default', signal, cache})` (98-102). Das ist ein einzelner Textauftrag mit Textantwort, **ohne** Werkzeug- oder Dokumentzugriff.
  - Zugang `'sample'` nur im Modus «Bearbeiten» (36); höchstens 12 000 Zeichen je Anfrage (18); `LW_OHNE_CLAUDE` schaltet fest ab (22).
  - **Vor jedem Senden** zeigt `H.senden` den Text und den ganzen Auftrag (124-172). Gesendet wird erst beim Klick auf «An Claude senden». Es gibt keinen automatischen zweiten Versuch (123).
  - Antworten werden als JSON gelesen (`liesJson`, 81-91). Ein «ß» wird zu «ss» (58).
  - Fehlerarten (`not_granted`, `rate_limited`, `session_expired` …) bekommen deutsche Sätze (62-78).
- **Aufträge** (91-hilfe-auftraege.js):
  - **Grammatik** (18-57): nummerierte Absätze, Antwort `{fehler:[{absatz,falsch,richtig,grund}]}`; ein Vorschlag, dessen «falsch» nicht im Text steht, wird verworfen.
  - **Synonyme** (60-93): Wort plus Satz, bis 8 Synonyme.
  - **Übersetzen** (96-…): 13 Sprachen (96-101), Absätze mit Marken (fett, kursiv).
  - Schweizer Schreibweise ist als Regel in den Aufträgen (9).
- **Oberfläche** (92-hilfe.js):
  - Reiter «Claude» in der rechten Leiste mit drei Kacheln und dem Schalter «Claude-Hilfen ein» (518-539).
  - Kopfknopf «Claude-Hilfen» (16-rahmen.js:174-181).
  - Rechtsklick im Text: «Synonyme (mit Claude) …», bei Markierung auch Grammatik und Übersetzen (92-hilfe.js:552-561).
  - Befehle `hilfe.grammatik`, `hilfe.synonyme`, `hilfe.uebersetzen`, `hilfe.fenster`, `hilfe.schalter` (92-hilfe.js:146, 231, 331, 540; 90-hilfe-adapter.js:289).
- **Was Claude am Dokument ändern kann:**
  - Nur Text **innerhalb** von Absätzen und Zellen, nur als Vorschlag, nur nach Klick auf «Übernehmen», immer über `LW.aendern` (ein Rückgängig-Schritt) (92-hilfe.js:2, 95-106, 422-426).
  - Vor der Übernahme wird geprüft, ob die Stelle noch stimmt (86-91).
  - Beim Übersetzen sieht man beide Fassungen nebeneinander (507).
- **Zweiter Weg ohne Verbindung (manuell):**
  - **«Kontext für Claude kopieren»** (hilfe.kontext, 92-hilfe.js:392-406): `K.baue` erzeugt einen Text mit Anweisung, Gliederung, Formatvorlagennamen, Auswahl und allen Absätzen mit ihrer Id (90-hilfe-adapter.js:204-240).
  - Der Nutzer fügt diesen Text bei Claude ein und die Antwort (JSON-Liste `[{block, alt, neu}]`) in **«Änderungen von Claude prüfen»** (467-489). Jede Änderung wird einzeln übernommen oder verworfen, Schritt «Claude: …» (90-hilfe-adapter.js:243-286).
  - **Tabellen sind dort «nicht änderbar»** (218, 261).
- **Nicht im Code gefunden:**
  - Befehle oder Werkzeuge, die Claude selbst auslösen könnte,
  - Chatverlauf, Streaming oder Rückfragen,
  - Änderungen an Format, Layout, Seiten, Objekten, Einfügen oder Löschen von Blöcken durch Claude,
  - ein MCP- oder Konnektor-Anschluss.
- **Vergleich mit dem Add-in in Word/PowerPoint:** Das Add-in ist hier nicht zugänglich, das ist **nicht prüfbar** (so schreibt es `docs/antworten-nutzer.md` vor). Gelesen ist nur, was die Seite selbst kann (siehe oben).
- **Schriften:** «Hilfe» heisst im Code `LW.hilfe`; «Konnektor» als Wort kommt in den gelesenen Dateien nicht vor.

### h) Präsentieren (Beamer, Referent)
- **Bühne:** `LW.schau` (15-schau.js:1-30); Befehle `schau.start`, `schau.start-aktuell`, `schau.zeigen`, `schau.ende` (413-454).
  - Pakete hängen sich ein: Ablauf (Animationen 73), Übergang (72), Ansichten, Zeichnen und Laser (75), Aufnahme (77).
- **Referentenansicht:** `S.ansicht('referent', …)` (71-referent.js:27-30). Sie zeigt aktuelle und nächste Folie, Notizen mit Schriftstufen 14-40, Uhr, Stoppuhr und Lösungen (1-10, 16).
  - Befehle `referent.zeigen`, `referent.folgen` (303, 307).
  - Die Kopplung läuft über **BroadcastChannel** `lw-schau-<Dokument-ID>` zwischen zwei Fenstern **desselben Browsers** (5, 204-226).
  - Der Code selbst nennt sie «noch nicht auf allen Geräten geprüft» (15) und «nicht gebaut: Kopplung über Browsergrenzen» (10).
- **Beamer einrichten** (49-beamer.js:1-13):
  - Mittel in dieser Reihenfolge: App-Bildschirm-API, `getScreenDetails`/`window.open`, `screen.isExtended`, sonst Anleitung (21-27).
  - Es öffnet **nur auf Klick**. Befehle `beamer.einrichten`, `beamer.tauschen` (302-303). Das zweite Fenster trägt `#lw-beamer=<id>` (11).
  - Nur gegen Attrappen geprüft, am Gerät mit zwei Bildschirmen nicht (12-13).
- **Schwebendes Fenster** (Notizen, Uhr, Laser, Stift über anderen Programmen) nur in der installierten App (78-schwebe.js:1-6). Der Code nennt es «ungeprüft» (6).
- **Handzettel-PDF:** 76-handzettel.js. **Folien-Format/-Layouts/-Nummern:** 66-folien.js:1.

### i) Rückgängig/Wiederholen
- **`LW.aendern(titel, fn, opt)`** (00-kern.js:484-565) ist die einzige Schreibstelle ins Dokument.
  - Prüfungen: Modus «Bearbeiten» (489), Schutz (491), Transaktionen (474-483, 488).
  - Ablauf: Abbild vorher (`aufnahme`), `fn(doc)`, Abbild nachher. Gespeichert werden **nur geänderte Seiten** (JSON-Abbild je Seite), geänderte Story-Blöcke und der Kopf (508-532).
  - Wirft `fn`, wird alles auf den Stand vorher zurückgesetzt (498-507).
  - Danach `LW.melde('doc-geaendert', …)` (562).
- **`schritt(richtung)`** (568-607) wendet den Schritt an, mit Schutzprüfungen (574-581).
  - `LW.rueckgaengig` und `LW.wiederholen` (611-622).
  - Der Verlauf kann angezeigt werden (`LW.verlaufListe`, `LW.verlaufSpringe`, 629-639; Bereich «Verlauf» 17e).
- **Tasten:** ⌘Z, ⇧⌘Z, ⌘Y (16-rahmen.js:665-666).
- **Grenze:** Das «Original 1:1»-Dokument läuft **nicht** über `LW.aendern` (35-htmldossier.js:1-6). Ob Rückgängig dort der Browser-Rückgängig-Befehl ist, habe ich **nicht** geprüft (siehe «Nicht geprüft»).

---

## 4. Glossar (Wort, Bedeutung, Fundstelle)

| Wort | Bedeutung | Fundstelle |
|---|---|---|
| Ablage (`LW.ablage`) | Speicherschicht mit Konto/Browser/Datei als Unterlage | 04-ablage.js:1-56 |
| Anker | Objekt hängt an einem Absatz (`rahmen.anker`: inline, über, eigen) | 06-modell.js:337; 13i-anker.js:1 |
| Auswahlbereich | Rechter Bereich mit Ebenen/Objektliste | 17d-bereich-auswahl.js:1 |
| Baustein (1) | wiederverwendbarer Text aus der Sammlung `bausteine` | 57-bausteine.js:1-5 |
| Baustein (2) | Lernpfad-Baustein, Blocktyp `lp` | 59-lernpfad.js:7; 59-lp-einfuegen.js:1 |
| Baustein (3) | «Kasten» wird im Kommentar ebenfalls «Baustein» genannt | 59-kasten.js:1 |
| Bausteinart | Art eines Lernpfad-Bausteins beim Import | 48-lp-import-arten.js:1 |
| Beamer | zweiter Bildschirm / Fenster für Publikum | 49-beamer.js:1 |
| Befehl (`LW.befehl`) | benannte Handlung, aufrufbar aus Band, Menü, ⌘K | 00-kern.js:690-693 |
| Bereich | andockbarer, einklappbarer Bereich rechts (Register `LW.bereiche`) | 17b-bereiche.js:1-3 |
| Block | Inhaltseinheit (absatz, bild, tabelle, feld, kasten, lp, …) | 06-modell.js:232; 00-kern.js:698-704 |
| Bogen | Druckbogen / Doppelseiten (`doc.bogen`) | 11b-bogen.js:1-3 |
| Band | Menüband oben mit Reitern und Gruppen | 14c-band-daten.js:1-25 |
| Dossier (1) | Rechenmodul für Verzeichnisse, Fussnoten, Kopf/Fuss (`LW.dossier`) | 07-dossier.js:1-4 |
| Dossier (2) | HTML-Dossier im Original (`art:'htmldossier'`) | 35-htmldossier.js:1-6 |
| Dossier (3) | Lernpfad-Dossier (HTML aus dem Lernpfad-Generator) | 48-lp-import.js:1 |
| Fähigkeit (`LW.faehigkeit`) | Laufzeit-Dienst des Artefakts (`db`, `user`, `desktop`, `assets`, `downloads`, `sample`) | 00-kern.js:724-740 |
| Fassung (1) | Lehr- oder Lernendenfassung (`lehr`/`lern`/`alle`) | 56-fassung.js:4-13 |
| Fassung (2) | gespeicherte frühere Version eines Dokuments | 04-ablage.js:470-474; 34-fassungen.js:1 |
| Feld | Ausfüllfeld für Lernende | 09-feld.js:1-9 |
| Fluss | Text fliesst durch Kette von Rahmen | 10d-fluss.js:1 |
| Folie | Seite einer Präsentation | 66-folien.js:1 |
| Gruppe | Objekte gruppiert, drehen/skalieren | 13h-gruppen.js:1 |
| Glas | Name des Oberflächen-Designs | 03-glas.js:1 |
| Hilfe | Claude-Hilfen (Grammatik, Synonyme, Übersetzen) | 90-hilfe-adapter.js:1-6 |
| Kasten | fester Blocktyp mit Arten (Merken, Schritte, Kacheln …) | 59-kasten.js:1-3 |
| Kette | verkettete Textrahmen | 13d-ketten.js:1-8 |
| Layout | Platzhalteranordnung einer Seite/Folie | 06-modell.js:13-57 |
| Lernende (Modus) | Ansicht ohne Bearbeiten; Gegenstück «Bearbeiten» | 16-rahmen.js:216-224 |
| Lernpfad | Dossier-Art mit Teilen, Zonen, Bausteinen | 59-lernpfad.js:1; 59-lp-einfuegen.js:630 |
| Master | Folienmaster: Hintergrund und feste Elemente | 67-master.js:1-4 |
| Material | Fenster für Formen, Icons, Bilder, Farben, Web-Links | 98b-material.js:1 |
| Medien | Bilder/Videos, getrennt vom Dokument, je ID | 08-medien.js:1; 04-ablage.js:564-566 |
| Muster | Seitenmuster mit Basis, Überschreiben, Lösen | 67b-muster.js:1-13 |
| Musteransicht | Ansicht wie PowerPoint «Folienmaster» | 67b-musteransicht.js:1 |
| Notizen | Notizen unter Folie/Seite | 70-notizen.js:1 |
| Paket (Vorlagenpaket) | Vorlage mit Design (Original/ähnlich/kontrastierend) | 68b-vorlagenpakete.js:1; 16-rahmen.js:362 |
| Platzhalter | benannter Textrahmen eines Layouts | 06-modell.js:14-30 |
| Rahmen | Objekt auf Seite (Text, Bild, Form …) | 06-modell.js:291-293 |
| Referent | Referentenansicht | 71-referent.js:1-10 |
| Reiter | Band-Reiter oder Reiter in der rechten Leiste | 14c-band-daten.js:11-19; 17-panel.js:390-399 |
| Schau | Vorführ-Bühne | 15-schau.js:1-3 |
| Schwebe | schwebendes Fenster/Laser/Stift (nur App) | 78-schwebe.js:1-6 |
| Serie (Seriendruck) | Liste + Vorlage → Kopien | 37-serie.js:1-4 |
| Story | Textinhalt einer Kette (`doc.stories`) | 06b-story.js:1-7 |
| Vault | Obsidian-Ordner (BFS, Didaktik, Aufgaben), nur lesend | 31-vault-suche.js:1-8, 15-19 |
| Vorrat | Datenmodul mit Symbolen und Designs (`LW.vorrat.symbole`, `.designs`) | 58-vorrat.js:1-7 |
| Welle | Wellenlinie unter unbekannten Wörtern | 98-wellen.js:1-5 |
| Werkzeugleiste | linke Leiste mit Material-Knöpfen | 58-werkzeugleiste.js:1 |
| Zone | Bereich/Teil im Lernpfad («Teile und Zonen») | 59-lp-einfuegen.js:630 |
| Zitat | Zitatblock mit Quelle aus dem Vault | 31-vault-suche.js:660-662 |

---

## 5. Externe Verbindungen (nur aufgelistet, nicht bewertet)

Gesucht wurde in allen JS-Dateien ausser `87-sprache-daten.js`, `68c-vorlagenpakete-daten.js`, `01-lib-eingebettet.js` und `86-sprache-lib.js`.

**`fetch`**
- 08-medien.js:101: `fetch(m.url)` für Medien aus der Datei-Ablage. `url = '/_blob/<assetId>'` (04-ablage.js:617).
- 76-handzettel.js:155: `fetch('schriften/InterVariable.woff2')`.
- 98b-material.js:348 (`hole`): `material/verzeichnis.json` (370), `woerter-de-en.json` (379), `farben.json` (614), `web.json` (639); weitere Paketdateien über `holeJson` (nicht einzeln gelesen).

**Skripte nachladen**
- `LW.ladeSkript` (00-kern.js:708-720): erst aus dem Eingebetteten, sonst `<script src>`.
- Relative Pfade: `lib/jszip.min.js`, `mammoth.browser.min.js`, `pptxtojson.umd.js`, `pdf-lib.min.js`, `fontkit.umd.min.js`, `pptxgen.bundle.js`, `docx.iife.js`, `chart.umd.min.js`, `mermaid.min.js`, `mathjax-*.js`.
- `import()` der PDF.js-Datei und eines Workers (43-pdfwerkstatt-renderer.js:8, 14, 19).

**Laufzeit-Fähigkeiten** (`claude.use`)
- `db` (Konto-Datenbank): 04-ablage.js:21.
- `user`: 04-ablage.js:39, 96-kommentare.js:64.
- `assets` (Upload/Löschen von Dateien): 04-ablage.js:574, 600.
- `downloads.save`: 00-kern.js:781-783.
- `desktop` (`fs`, `permissions`, Bildschirm, Fenster): 20-app.js:467, 31-vault-suche.js:36, 04-ablage.js:50, 49-beamer.js:5-9, 78-schwebe.js:3.
- `sample` (Anfrage an Claude): 90-hilfe-adapter.js:25, 98-102, nur nach Klick.

**Weitere**
- `window.open`: 49-beamer.js:137, nur auf Klick.
- Links `target=_blank rel=noopener`: 55-verweise.js:229, 98b-material.js:878, 1473 (Nutzerklick).
- `BroadcastChannel`/`postMessage`: 71-referent.js:204-226; Kanal nur im selben Browser. Ein `window.postMessage` fand ich nicht.
- `navigator.clipboard.writeText`: 31-vault-suche.js:664, 55-verweise.js:225, 92-hilfe.js:402, 98b-material.js:551, 59-kasten.js:340.
- `iframe sandbox`: 35-htmldossier.js (CSP in Zeile 32: `default-src 'none'`), 49-lp-frei.js:430 (`allow-same-origin`).
- **Ohne Treffer:** `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`.
- **`localhost`:** nur in Adressprüfungen (55-verweise.js:64, 61-spruenge.js:49) und im Fremdcode 86-sprache-lib.js:482 (nicht ausgewertet).
- **`https://`:** sonst nur XML-Namespaces und Beispieltexte.

---

## 6. Auffälligkeiten für die Prüfer (keine Bewertung)

1. **Vier Ergebnisse für ein Lernpfad-HTML** (siehe c, Weg 5): Bausteine, Original 1:1 (eigene Art, eigener Speicherweg, eigene Ansicht, ohne Prüfregeln/Formatvorlagen/Word/PowerPoint), Bearbeitbar (`lp`-Blöcke), Frei (nur freie Rahmen, kein Hauptrahmen). Gewählt wird jedes Mal im Dialog, ein gemerkter Standard ist nicht gelesen (48-import-html.js:719-737).
2. **Mehrere Einstiege zum selben Ziel:** Kopfmenü «Datei übernehmen» (16-rahmen.js:198-208), «Neues Dokument» → «Lernpfad-Dossier» (347, 392), zudem Befehl `import.html` über Band und Befehlsfeld (14-band.js:252).
3. **Mehrdeutige Wörter:** Fassung (2 Bedeutungen), Dossier (3), Baustein (3), siehe Glossar.
4. **Zwei Speicherwege:** Kern-Timer (16-rahmen.js:592-598) gegen eigenes Speichern des Original-1:1-Dokuments (35-htmldossier.js:98-109; 16-rahmen.js:600).
5. **Start:**
   - Die Schritte sind nacheinander aufgebaut: `db`/`user` parallel, dann `desktop`, `ersteFrage`, `bereit`, bei Konto-Daten die Übernahme (04-ablage.js:36-56).
   - Wartezeiten sind fest: bis 1,5 s warten, dann 12 s je Fähigkeit (00-kern.js:728-737).
   - Die Anzeige erscheint erst nach `A.bereit` (16-rahmen.js:701).
6. **Speichern bei grossen Dokumenten:**
   - Alle Schreibvorgänge der Ablage laufen durch eine einzige Warteschlange (04-ablage.js:59-64).
   - Jedes Speichern liest den Kopf, schreibt geänderte Teile, den Kopf, löscht alte Teile, liest und schreibt `index` (409-447).
   - Das gibt es für Konto-Datenbank, Browser und Datei gleich.
   - Beim Konto-Speicher gelten Fristen von 15 s/20 s je Zugriff (23-24).
7. **Drag-and-drop im Text:** `drop` wird in den Seiten verhindert (10-editor.js:1143-1144), während das Material-Fenster dem Nutzer sagt «Ziehe die Datei dann auf die Seite» (98b-material.js:1478). Welcher andere Code ein Ablegen auf die Seite behandelt (z. B. 60-bilder.js), habe ich **nicht** gefunden.
8. **Kopfzeile:** `A.merke('zuletzt', …)` wird geschrieben (16-rahmen.js:283, 293, 324), aber ich fand keinen Leser.
9. **Claude-Hilfe:**
   - Der automatische Weg hat nur drei Aufträge (Grammatik, Synonyme, Übersetzen). Der andere Weg (Kontext kopieren, Antwort einfügen) arbeitet nur auf Absätzen.
   - Der Kontext schliesst Tabellen aus (90-hilfe-adapter.js:218, 261), die Hilfen Grammatik/Übersetzen schliessen Zellen ein (92-hilfe.js:26-27).
10. **Ungeprüft-Hinweise im Code selbst:** Vault («nichts hier ist in der echten App geprüft», 31-vault-suche.js:8), Datei-Ablage (03-ablage-datei.js:5), App-Anschluss (20-app.js:3), Beamer und Schwebe (49-beamer.js:12-13, 78-schwebe.js:6), Referenten-Kopplung (71-referent.js:15).
11. **Zwei Zählweisen:** Funktionsnummern W1…P30 (z. B. `funktion: 'W38'`, 40-export-pdf.js:2029) und Befehlsnamen laufen nebeneinander. Das Funktionsverzeichnis nennt 68 Funktionen und 568 DesignCraft-Befehle (50-funktionen.js:1).
12. **Kommentar gegen Code:** In 06-modell.js:258 steht «v: 2 (v3 erst mit Stories)», `MODELL_V` ist 3 (4).
13. **PDF:** Es gibt keinen Weg «PDF → Dokument» (nur PDF-Werkstatt mit Liste im Arbeitsspeicher, 43-pdfwerkstatt.js:5). Ob das so gewollt ist, habe ich nicht geprüft.

---

## 7. Nicht geprüft und Unklar

**Nicht geprüft** (nicht oder nur in Köpfen gelesen):
- Rumpfcode von `10-editor.js` (ausser 461, 552-594, 1075-1144), `12-text.js`, `13*-.js`, `14*-.js`, `17b-17e`, `18-befehlsfeld.js`, `19*-.js`, `30-tabellen.js`, `32-34`, `36`, `38`, `41`, `47`, `49-lp-frei.js` (ausser Kopf), `50-56`, `59-*` (ausser Köpfen und Teilen), `60-85`, `88-89`, `93-98`.
- Innere Abläufe der Exporte PDF/Word/PowerPoint (nur Befehlsebene gelesen).
- `20-app.js` (Sicherung, Menüleiste, Installieren): nur Kopf und Rechte gelesen, Ablauf nicht.
- `98b-material.js`: nur Laden, Web-Reiter und Speicher gelesen; Einfügen von Formen/Bildern nicht.
- `LW.einmal`, `LW.einfuegenHtml` (10b-zitat-anbindung.js nur Kopf), `LW.fuehreAus`, `LW.melde` (00-kern.js nur Teilbereiche).
- Auswertung der Adress-Marke `#lw-beamer=` beim Start; Ablauf von «Beamer folgt».
- Der Rückgängig-Weg im «Original 1:1»-Dokument.
- `docs/`, `ziel/index`-Gerüst (HTML/CSS), `ziel/original/lib/`, `87-sprache-daten.js`, `68c-vorlagenpakete-daten.js`, `86-sprache-lib.js`, `01-lib-eingebettet.js` (Auftrag: nicht ganz lesen).
- Ob ausser 06d weitere Migrationsstufen eingetragen sind.

**Unklar:**
- Ob und wo der Start `#lw-beamer=<id>` verarbeitet (49-beamer.js:11, 18).
- Ob `A.gemerkt('zuletzt')` irgendwo gelesen wird (Grep ohne Treffer).
- Ob «am Original bearbeiten» im Nutzersprachgebrauch dem Knopf «Original 1:1» entspricht oder einem anderen Weg (kein Wortlaut gefunden).
- Ob ein Ablegen von Dateien auf die Seite unterstützt wird (siehe Auffälligkeit 7).
- Ob die Funktionsnummern und «Echt»-Meldungen (`LW.funktionEcht`) den Stand der Oberfläche richtig abbilden (nur Stichprobe 92-hilfe.js:563-567).

**Benutzte Werkzeuge: Read, Grep, Glob.** Dazu kam ein einzelner Bash-Aufruf (`true`, ohne Zweck), den das System sofort abgelehnt hat. Er wurde nicht ausgeführt und hatte keine Wirkung. Ich habe nichts geschrieben und nichts ausgeführt.
