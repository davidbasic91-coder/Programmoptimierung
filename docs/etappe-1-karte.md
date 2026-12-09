# Etappe 1: Karte des Lernwerkzeugs (Orchestrator A)

Stand: 9.12.2026, Branch `claude/quirky-cannon-tbkewm`, Code-Stand `main` bei `5d5fc7d`.

**Woher die Aussagen kommen:**
- Die Karte fasst die Berichte der Subagenten #1 (Struktur, Sonnet) und #2 (Abläufe, Sonnet) zusammen. Die Rohberichte liegen unverändert in `docs/etappe-1-rohberichte/`. Dort steht jede Aussage mit `Datei:Zeile`.
- **gemessen** = von A ausgeführt. **gelesen (A)** = von A selbst im Code nachgesehen. **Bericht #1 / #2** = Befund des Subagenten, von A **nicht** nachgeprüft. **vermutet** = nicht belegt.
- Was A nachgeprüft hat, steht in Abschnitt 9. Alles andere ist «nur gelesen durch den Subagenten».
- Die vollständige Liste aller 153 JS- und 81 CSS-Dateien mit Zeilen, Bytes und Kopfzeile steht in `docs/etappe-1-karte-dateien.md` (gemessen). Alle Pfade ohne Ordner liegen unter `ziel/src/js/`.

## 1. Das Programm in zehn Sätzen

1. Das Lernwerkzeug ist **eine einzige HTML-Seite** (11,46 MB), die als Claude-Artefakt und installierte App läuft. gemessen
2. `bauen.py` hängt 239 Teile in fester Reihenfolge aneinander: Kopf, 81 CSS-Dateien in einem `<style>`, Gerüst, 153 JS-Dateien in **einem** `<script>`, Ende. Kein Bundler, keine Module, kein Minifizieren. gelesen (A)
3. Aller eigener Code hängt an einem globalen Objekt **`LW`**. Daneben gibt es nur `window.einfuegenHtml`. gemessen
4. Module sprechen über **Ereignisse** (`LW.an`, `LW.melde`) und **Befehle** (`LW.befehl`, `LW.fuehreAus`) miteinander. Zur Laufzeit sind 375 Befehle angemeldet. gemessen
5. Jede Änderung am Dokument läuft durch **`LW.aendern`**. Dort sitzen Rückgängig, Sperren und die Meldung `doc-geaendert`. Bericht #1 und #2, Stellen gelesen (A)
6. Ein Dokument ist ein JSON-Objekt: Dokument → Seiten → Rahmen → Blöcke. Text, der über mehrere Rahmen fliesst, liegt in einer **Story**. Bericht #2
7. Gespeichert wird in einer von drei Unterlagen: Konto-Datenbank des Artefakts, `localStorage` des Browsers oder Dateien auf dem Mac. Kein IndexedDB. gelesen (A)
8. Zwölf Fremdbibliotheken werden erst bei Bedarf geladen. Vier davon und drei Schriften stecken als Text in der Seite. gemessen
9. Claude wird nur an einer Stelle gefragt (`90-hilfe-adapter.js`), für drei Aufträge: Grammatik, Synonyme, Übersetzen. gelesen (A) für die Stelle, Bericht #2 für den Umfang
10. Es gibt **keine automatischen Tests** im Auszug. gemessen

## 2. Aufbau der Seite

| Teil | Datei | Inhalt | Bytes |
|---|---|---|---|
| 1 | `rest/00-kopf.html` | Kopf, Manifest des Artefakts (Rechte `full-access`, `shortcuts`, `notifications`, `menu-bar`, `overlay`), `@font-face` für 8 Schriftfamilien | 6 785 |
| 2 | 81 × `css/*.css` | ein `<style>`-Block | 373 240 |
| 3 | `rest/10-nach-css.html` | schliesst `<style>` und `<head>` | 16 |
| 4 | `rest/20-geruest.html` | `<body>`: Symbolvorrat, Kopf, vier Ansichten, Statusleiste, Anker für Dialoge, Menüs, Meldungen | 15 399 |
| 5 | `rest/30-daten.html` | zwei JSON-Blöcke: 68 Funktionen (W1 bis P30) und rund 568 englische Befehle eines Vorbildprogramms («DesignCraft») | 45 790 |
| 6 | 153 × `js/*.js` | ein `<script>`-Block | 7 926 000 |
| 7 | `rest/90-ende.html` | 4 Bibliotheken und 3 Schriften als `<script type="text/plain">` | 3 094 717 |

Bytes gemessen, Inhalt gelesen (A) für Teil 1, 3, 7, sonst Bericht #1.

**Folge für die Prüfer:** Alle JS-Dateien teilen sich ein Skript. Ein Syntaxfehler in einer Datei bricht den ganzen Start ab (vermutet, Bericht #1). `pruefen.sh` fängt das mit `node --check` je Datei ab.

**Start (Bericht #1 und #2, Stelle `99-start.js` gelesen (A)):** `99-start.js` ruft `LW.start()` → `16-rahmen.js:674` bindet Tasten und Knöpfe, meldet `start`, zeigt die Ansicht «Bibliothek» und wartet auf die Ablage (`A.bereit`). Die Ablage fragt die Laufzeit des Artefakts nach `db`, `user`, `desktop`. Ohne `window.claude` wartet `LW.faehigkeit` bis zu 1,5 s (15 × 100 ms, gelesen (A), `00-kern.js:735`). Im Artefakt gilt je Fähigkeit eine Frist von 12 s.

## 3. Modulgruppen

Zuordnung von Subagent #1 nach Kopfkommentar jeder Datei. A hat geprüft: 153 Zeilen, Reihenfolge und Zeilenzahlen stimmen mit dem Repo überein (gemessen). Die Zuordnung selbst ist eine Deutung. Die Tabelle aller Dateien mit Gruppe steht im Rohbericht #1, Abschnitt 2b.

| Kürzel | Gruppe | Dateien | Zeilen | Zweck | Wichtigste Dateien |
|---|---|---|---|---|---|
| KE | Kern | 6 | 1 950 | Namensraum, Ereignisse, Rückgängig, Befehle, Bausteine der Oberfläche, Glas-Design, Start | `00-kern`, `02-ui`, `03-glas`, `99-start` |
| AB | Ablage und App | 6 | 3 210 | Speichern, Fassungen, Bibliothek, Desktop-App, Vault-Suche | `04-ablage`, `03-ablage-datei`, `20-app`, `31-vault-suche`, `34-fassungen`, `41-bibliothek-plus` |
| MO | Datenmodell | 8 | 2 786 | Dokument, Formatvorlagen, Story, Kaskade, Migration, Medien, Feld | `06-modell`, `06b-story`, `06c-kaskade`, `06d-migrationen` |
| ED | Editor und Text | 16 | 7 071 | Seiten zeichnen, Tippen, Textfluss, Formate, Tabellen, Suchen, Lineal | `10-editor`, `10d-fluss`, `12-text`, `30-tabellen` |
| OB | Objekte und Zeichnen | 19 | 8 599 | Rahmen, Formen, Ebenen, Hilfslinien, Anker, Bilder, Schaubilder, Werkzeugleiste | `13-objekte`, `62-formen`, `60-bilder`, `58-werkzeugleiste` |
| BA | Menüband | 9 | 4 154 | Band nach Office-Art mit Reitern, Kontextreitern, Überlauf | `14c-band-daten`, `14d-band-zeichner`, `14f-band-praesentation` |
| OF | Rahmen der Oberfläche | 15 | 4 823 | Ansichten, Kopf, Seitenleiste, Panel rechts, Bereiche, Befehlsfeld, Statusleiste | `16-rahmen`, `17-panel`, `17b-bereiche`, `11-seiten` |
| DB | Dossier-Bausteine | 9 | 3 242 | Felder, Seriendruck, Barrierefreiheit, Kopf-/Fusszeile, Fussnoten, Verzeichnisse, Verweise, Lehr-/Lernfassung, Bausteine | `55-verweise`, `37-serie`, `56-fassung`, `57-bausteine` |
| IE | Import und Export | 10 | 10 922 | PDF, Word, PowerPoint, HTML, PDF-Werkstatt, Handzettel | `45-export-word`, `42-export-pptx`, `40-export-pdf`, `44-import-word`, `48-import-html` |
| LP | Lernpfad-Dossiers | 13 | 7 775 | HTML-Dossier 1:1, Lernpfad-Import, «Frei gestalten», Kasten, Zeichner | `48-lp-import`, `59-lp-zeichner`, `49-lp-frei`, `59-lernpfad`, `35-htmldossier` |
| PR | Präsentation | 14 | 4 885 | Vorführen, Folien, Master, Muster, Referent, Übergänge, Animationen, Aufnahme, Beamer | `15-schau`, `71-referent`, `77-aufnahme`, `73-animationen` |
| VD | Vorlagen und Designs | 5 | 1 332 | Designs, Vorlagenpakete, Seitenvorlagen | `68b-vorlagenpakete`, `68c-vorlagenpakete-daten` |
| SP | Sprache | 9 | 30 671 | Silbentrennung, Rechtschreibung (Hunspell als WASM), Autokorrektur, Vorlesen. Davon 27 929 Zeilen Wörterbuchdaten | `87-sprache-daten`, `89-sprache-rechtschreibung`, `95-vorlesen` |
| HI | Claude-Hilfen | 3 | 1 036 | Einzige Stelle, die Claude fragt | `90-hilfe-adapter`, `91-hilfe-auftraege`, `92-hilfe` |
| PF | Prüfregeln | 3 | 2 403 | Regeltabelle, Prüfung auf freiem Text und für Lernpfad | `80-pruefregeln`, `80-pruefregeln-lp` |
| GR | Grafik | 4 | 1 530 | Diagramme (Chart.js), Mermaid, Formeln (MathJax) | `84-diagramme`, `84b-mermaid`, `85-formeln` |
| UE | Überarbeiten und Schutz | 3 | 2 256 | Vergleichen, Kommentare, Dokumentschutz | `93-vergleich`, `96-kommentare`, `97-schutz` |
| MA | Material | 1 | 1 548 | Fenster «Material» | `98b-material` |

Zeilen je Gruppe von A per Skript aus der Zuordnung gerechnet (gemessen, Summe 100 193).

**Richtung der Abhängigkeiten (Bericht #1):** KE ist die Basis. MO liefert die Datenform. ED und OB zeichnen und ändern nur über `LW.aendern`. BA, OF und DB sind Oberflächen über den Befehlen. IE, LP, PR, SP, HI, PF, GR und UE hängen sich über Befehle und Ereignisse an.

## 4. Kernmechanismen

| Mechanismus | Wo definiert | Wie benutzt | Stand |
|---|---|---|---|
| Namensraum `LW` | `00-kern.js:4` | Jede Datei ist eine Funktion, die sofort läuft, und hängt ihren Teil an `LW` (394 Einträge zur Laufzeit) | gelesen (A), gemessen |
| Ereignisse | `00-kern.js:11-18` | `LW.an(name, fn)`, `LW.melde(name, daten)`. Keine Abmeldung, keine zentrale Namensliste. 58 verschiedene Namen gemeldet, 48 gehört (Mustersuche). Am meisten gehört: `doc-geladen` (50 Stellen), `doc-geaendert` (43), `start` (30) | gelesen (A), gemessen (Anhang) |
| Befehle | `00-kern.js:667-693` | `LW.befehl(id, def)`, `LW.fuehreAus(id)`. 321 Stellen im Quelltext, 375 Befehle zur Laufzeit. Band, Menüs und das Befehlsfeld (Strg+K) rufen Befehle auf | gelesen (A), gemessen |
| Rückgängig | `00-kern.js:313`, `484-565` | `LW.aendern(titel, fn, opt)` nimmt ein Abbild vorher und nachher und speichert nur geänderte Seiten. Höchstens 200 Schritte, nur im Arbeitsspeicher. 203 Aufrufstellen | Bericht #1 und #2, Zählung gemessen |
| Zustand | `00-kern.js:6` | `LW.zustand` mit `doc`, `ansicht`, `modus`, `seitenId`, `zoom`. Module schreiben direkt hinein, es gibt keine Zugriffsfunktionen | gelesen (A), Bericht #1 |
| Ansichten und Modi | `16-rahmen.js:6`, `:217` | Ansichten `bibliothek`, `editor`, `funktionen`, `export`. Modi `bearbeiten`, `lernende` | Bericht #1 |
| Blocktypen, Rahmentypen | `00-kern.js:698`, `13-objekte.js:29` | Anmeldestellen: `LW.blocktyp` (z. B. `bild`, `feld`, `kasten`, `lp`), `LW.rahmentyp` (`bild`, `form`, `medium`, `zeichnung`) | Bericht #1 |
| Bereiche rechts | `17b-bereiche.js` | `LW.bereiche.registriere(…)` | Bericht #1 |
| Nachladen | `00-kern.js:708-720` | `LW.ladeSkript(url)`: zuerst aus dem Eingebetteten, sonst `<script src>` | gelesen (A), gemessen |
| Fähigkeiten des Artefakts | `00-kern.js:724-740` | `LW.faehigkeit(name)` über `window.claude.use`. Namen: `db`, `user`, `desktop`, `assets`, `downloads`, `sample` | gelesen (A), Bericht #2 |

### Nachträgliches Überschreiben von Funktionen

Viele Module ersetzen eine Funktion eines früheren Moduls und rufen die alte darin auf. Wer aussen liegt, bestimmt allein die Reihenfolge in `REIHENFOLGE.json`.

| Funktion | Ersetzt in | Stand |
|---|---|---|
| `E.rendereSeite` (Seite zeichnen) | Original `10-editor.js:182`. Ersetzt in `12b-autofit.js:168`, `12c-nummerierung.js:162`, `13i-objektformate.js:24`, `30-tabellen.js:534`, `67b-muster.js:330`, `21b-seitengestalt.js:60`, dazu `97-schutz.js:482` (nicht aktiv, siehe unten) | gelesen (A). #1 hatte `13i-objektformate.js` nicht |
| `LW.aendern` | Original `00-kern.js:484`. Ersetzt in `96-kommentare.js:174`, dazu `97-schutz.js:438` (nicht aktiv) | gelesen (A) |
| `LW.migriere` | `06b-story.js:394`, `06d-migrationen.js:36` | Bericht #1 |
| `E.syncAusDom` | `12c-nummerierung.js:175`, `59-lernpfad.js:497`, `70-notizen.js:84` | Bericht #1 |
| Weitere | `E.zeichne`, `LW.neueSeite`, `LW.layoutAnwenden`, `LW.hintergrund`, `LW.medienIds`, `LW.formatSetzen`, `O.einfuegen`, `LW.seiteVerschieben`, Funktionen der Fassung, einzelne Befehle | Bericht #1, Tabelle im Rohbericht Abschnitt 4 |

Die Liste ist **nicht vollständig**: #1 suchte mit festen Variablennamen, A hat nur zwei Funktionen ganz nachgezählt.

**Schutz-Brücke:** `97-schutz.js:434-435` schaltet einen ganzen Block von Überschreibungen nur ein, wenn `LW.gesperrt` im Kern fehlt. Der Kern definiert `LW.gesperrt` (`00-kern.js:303`) und wird vorher geladen. Der Block `97-schutz.js:435` bis etwa `:505` läuft also nicht (gelesen (A) für die Bedingung, Folgerung).

## 5. Datenmodell und Speicherung (Bericht #2, Details im Rohbericht Abschnitt 1 und 2)

**Dokument** (`LW.zustand.doc`, angelegt in `06-modell.js:251`): `id`, `titel`, `art`, `format`, `raender`, `vorlagen`, `seiten[]`, `sprache`, `erstellt`, `geaendert`, `v`, `stories`, `fluss`. Diese Felder hat ein neues A4-Dokument zur Laufzeit (gemessen). Dazu viele optionale Felder (`master`, `muster`, `ebenen`, `serie`, `schutz`, `kommentare`, `lernpfad` …).

| Ebene | Aufbau |
|---|---|
| Arten | `dokument` (A4), `praesentation` (16:9), `htmldossier` (Original 1:1), Lernpfad-Dossier (`doc.lernpfad`, Blocktyp `lp`) |
| Seite | `{id, layout, rahmen[], notizen}` plus optionale Felder |
| Rahmen | `{id, typ, platzhalter, rolle, x, y, b, h, bloecke[]}` in mm |
| Block | `absatz`, `bild`, `tabelle`, `feld`, `kasten`, `lp`, dazu Diagramm, Formel, Schaubild, Symbol |
| Story | `doc.stories[id] = {id, bloecke[], rahmen[]}`. Bei verketteten Rahmen ist `rahmen.bloecke` nur ein Zugang zur Story. Deshalb zählt `pruefen.sh` direkte `.bloecke`-Zugriffe (364) |
| Version | `LW.MODELL_V = 3` (`06-modell.js:5`, gelesen (A)). Neue Dokumente starten mit `v: 2` (`06-modell.js:258`, gelesen (A)). Eine Migrationsstufe ist nirgends eingetragen: `LW.migriereSchritt` wird nur definiert, nie aufgerufen (gelesen (A)) |

**Speicherung:**

| Thema | Befund | Stand |
|---|---|---|
| Unterlagen | Konto-Datenbank (`data/users/<uid>`, Fristen 15 s und 20 s), `localStorage` mit Vorsilbe `lw1:`, Datei-Ablage in `~/Bau/Lernwerkzeug-Artefakt/Daten` | gelesen (A) für `04-ablage.js:20-35`, sonst Bericht #2 |
| IndexedDB | kommt im eigenen Code nicht vor | gelesen (A) |
| Format | ganzes Dokument als JSON, in Teile zu höchstens 190 000 Bytes geschnitten. Unveränderte Teile werden nicht neu geschrieben | Bericht #2 |
| Reihenfolge | Speichervorgänge laufen durch **eine** Warteschlange (`04-ablage.js:59-64`). Die Teile eines Dokuments schreibt sie zu dritt gleichzeitig (`:80`) | gelesen (A) |
| Automatisch speichern | 1,5 s nach der letzten Änderung (`16-rahmen.js:596`), dazu beim Verlassen und beim Wechsel | gelesen (A) für den Timer |
| Frühere Fassungen | höchstens alle 10 Minuten, höchstens 20 | Bericht #2 |
| Medien | Base64 in Teilen. Über 4 MB nur über die Datei-Ablage | Bericht #2 |
| Projektdatei | `.lernwerk.json`, optional mit Kennwort verschlüsselt | Bericht #2 |

## 6. Hauptabläufe (Bericht #2, Schrittfolgen im Rohbericht Abschnitt 3)

### 6.1 Dokument einfügen oder übertragen: zwölf Wege

Das ist der Schmerzpunkt «zu viele Buttons». #2 hat zwölf Wege gefunden:

| # | Weg | Was der Nutzer sieht | Ergebnis |
|---|---|---|---|
| 1 | Bibliothek, «Datei übernehmen» | Menü mit vier Einträgen: Word, PowerPoint, HTML-Dossier, Projektdatei | je ein neues Dokument. gelesen (A), `16-rahmen.js:198-208` |
| 2 | Word | Dateiwahl, Fortschritt, Bericht «Übernommen / Nicht übernommen / Gut zu wissen» | neues Dokument |
| 3 | PowerPoint | Dateiwahl, Bericht | neue Präsentation |
| 4 | HTML ohne Lernpfad | Dateiwahl, kein Zwischendialog | Text in Bausteinen |
| 5 | **HTML mit Lernpfad-Dossier** | **Dialog mit fünf Knöpfen:** «Abbrechen», «In Bausteine umwandeln», «Original 1:1», «Bearbeitbar übernehmen», «Frei gestalten» (empfohlen) | vier verschiedene Dokumentformen. gelesen (A), `48-import-html.js:719-737` |
| 6 | «Neues Dokument» → Art «Lernpfad-Dossier» | Knopf «Datei wählen …» | führt in Weg 5 |
| 7 | Text aus der Zwischenablage | Strg+V | Absätze |
| 8 | Bild aus der Zwischenablage | Strg+V | Bild |
| 9 | PDF | «PDF-Werkstatt» | PDF ansehen und bearbeiten, **kein** Weg von PDF zu einem Dokument |
| 10 | Vault-Treffer | «An der Schreibmarke einfügen», «Als Zitat einfügen» | Text oder Zitat |
| 11 | Baustein | Dialog «Bausteine» → «Einfügen» | Blöcke aus der Sammlung |
| 12 | Material | Fenster «Material» | Formen, Symbole, Bilder |

**Zu Weg 5 (gelesen (A)):** Die Wahl wird bei jedem Import neu abgefragt, ein gemerkter Standard steht dort nicht. Die vier Ergebnisse können unterschiedlich viel: «Original 1:1» hat laut Dialogtext keine Prüfregeln, keine Formatvorlagen und kein Word/PowerPoint. «In Bausteine umwandeln» verliert die Gestaltung. Den Knopftext «am Original bearbeiten» gibt es nicht. Am nächsten kommt «Original 1:1».

### 6.2 Vault

- Volltextsuche in drei Obsidian-Ordnern (BFS, Didaktik, Aufgaben), nur lesend, **nur in der installierten App** mit Dateirecht.
- Reiter «Vaults» in der rechten Leiste: Auswahl, Suchfeld, «Einlesen», höchstens 30 Treffer mit Titel, Ordner, Abschnitt, Ausschnitt. Vorschau als Abschnitt oder ganze Notiz.
- Die «Bausteine» (`57-bausteine.js`) sind ein **anderes** System mit eigener Sammlung. Eine Verbindung zwischen Vault und Bausteinen fand #2 nicht.
- Der Code sagt selbst, dass nichts davon in der echten App geprüft ist (`31-vault-suche.js:8`, Bericht #2).

### 6.3 Claude-Hilfen («Claude-Konnektor»)

| Frage | Befund |
|---|---|
| Wie wird Claude angesprochen? | Nur über `LW.faehigkeit('sample')` in `90-hilfe-adapter.js:25` (gelesen (A)). Ein Textauftrag, eine Textantwort. Höchstens 12 000 Zeichen |
| Welche Aufträge? | Drei: Grammatik, Synonyme, Übersetzen (13 Sprachen) |
| Was darf Claude ändern? | Nur Text in Absätzen und Zellen, als Vorschlag, nach Klick auf «Übernehmen» |
| Zweiter Weg | «Kontext für Claude kopieren»: Der Nutzer trägt Text von Hand zu Claude und die Antwort zurück. Tabellen sind dort ausgenommen |
| Was fehlt gegenüber einem Assistenten? | Kein Chat, keine Rückfragen, keine Werkzeuge, keine Änderung an Format, Layout, Seiten oder Objekten, kein Einfügen oder Löschen von Blöcken |
| Vergleich mit dem Add-in in Word und PowerPoint | **Nicht prüfbar**, das Add-in ist hier nicht zugänglich. Nach dem gelesenen Umfang ist die Hilfe deutlich schmaler als ein Assistent, der ein Dokument selbst bearbeitet (Folgerung von A, zu prüfen in Etappe 2) |

Im Code heisst das «Hilfe», das Wort «Konnektor» kommt nicht vor.

### 6.4 Weitere Abläufe (kurz)

| Ablauf | Kern |
|---|---|
| Anlegen | Dialog mit Titel, Art (3) und Vorlage (44 Einträge, gemessen) → `LW.neu` → Editor |
| Öffnen, Speichern | `LW.oeffne(id)` sichert zuerst das offene Dokument. Speichern läuft über den Timer. Das «Original 1:1» hat einen eigenen Speicherweg |
| Text bearbeiten | Die Seiten sind `contenteditable`. `E.syncAusDom` liest geänderte Seiten zurück ins Modell. Formatieren über `execCommand` |
| Export | Ansicht «Exportieren» mit Prüfgruppen und Sätzen «Geht verloren». Befehle `export.pdf`, `export.docx`, `export.pptx` und Varianten (gemessen: alle drei liefern eine Datei) |
| Präsentieren | Bühne `LW.schau`, Referentenansicht über ein zweites Fenster im selben Browser, Beamer und schwebendes Fenster nur in der App |

## 7. Oberfläche und CSS (Bericht #1)

**Gerüst:** Kopf (`#lw-kopf`) mit Pfad, Modus-Umschalter und Aktionen. Bühne mit vier Ansichten. Im Editor: Band oben, Seitenleiste links (Seiten, Gliederung, Ziele), Arbeitsfläche in der Mitte, Panel rechts (Eigenschaften, Hinweise, Claude-Hilfen, Vaults und weitere Bereiche), Statusleiste unten. Im leeren Editor sind 117 Schaltflächen sichtbar (gemessen).

**CSS:**
- Wertedatei `00-werte.css`: dunkles Glas für die Oberfläche, heller Stand für das Papier. Farben, Schriften, Abstände im 4-px-Raster, Radien, Bewegung, Ebenen.
- Klassen fast durchgehend mit Vorsilbe `lw-`. Zustände über `body[data-…]` (Stimmung, Ansicht, Modus).
- `!important`: 100 Vorkommen (gemessen von A. #1 zählte 74 Zeilen).
- Mehrfach vergebene Nummern bei Dateinamen (z. B. fünf `59-…`), einzelne Dateien stehen nicht an der Stelle ihrer Nummer.

## 8. Fremdbibliotheken

Tabelle mit globalen Namen und Ladeart: `docs/etappe-1-baseline.md`, Abschnitt 8 (gemessen). Versionen und Schwachstellen: Abschnitt 9 dort.

## 9. Was A nachgeprüft hat

| Aussage | Quelle | Ergebnis |
|---|---|---|
| Dateitabelle: 153 Dateien, Reihenfolge, Zeilenzahlen | #1 | stimmt (gemessen) |
| Versionen Chart.js, JSZip, PptxGenJS, pdf.js, MathJax-Zusatz | #3 | stimmt (gemessen) |
| Kein Testordner, keine Paketdateien | #3 | stimmt (gemessen) |
| `lib/mermaid.min.js` fehlt | #1, #3 | stimmt (gemessen, 404) |
| Kein IndexedDB | #2 | stimmt |
| `A.merke('zuletzt')` wird geschrieben, nie gelesen | #2 | stimmt: drei Schreibstellen, kein Leser |
| `LW.migriereSchritt` wird nie aufgerufen | #2 (als Stichprobe gemeldet) | stimmt über alle Dateien |
| `MODELL_V = 3`, neue Dokumente `v: 2` | #2 | stimmt |
| Dialog Lernpfad-Dossier mit fünf Knöpfen | #2 | stimmt |
| Menü «Datei übernehmen» mit vier Einträgen | #2 | stimmt |
| Claude nur über `faehigkeit('sample')` | #2 | stimmt für die Aufrufstelle |
| `localStorage` mit `lw1:`, Fristen 15 s/20 s | #2 | stimmt |
| Speichern 1,5 s nach Änderung | #1, #2 | stimmt |
| Eine Warteschlange, drei Teile gleichzeitig | #1 und #2 (schienen sich zu widersprechen) | beide stimmen, siehe Abschnitt 5 |
| `drop` im Editor verhindert | #2 | stimmt. Der `drop`-Hörer in `11-seiten.js:81` sortiert Seiten, er nimmt keine Dateien an |
| Schutz-Brücke nicht aktiv | #1 (vermutet) | Bedingung bestätigt |
| `#lw-schiene` im Code, nicht im Gerüst | #1 | stimmt: 4 Stellen in `16-rahmen.js`, 0 im Gerüst |
| Handzettel holt Inter per `fetch` | #1 | stimmt, `76-handzettel.js:155` |
| docx 9.16.0 | #1 | steht so im Kommentar `45-export-word.js:24`, in der Datei nicht gefunden |
| `E.rendereSeite` fünfmal ersetzt | #1 | **unvollständig**: sechs aktive Stellen, `13i-objektformate.js:24` fehlte |
| `!important` 74 Treffer | #1 | **abweichend**: 100 Vorkommen |

Nicht nachgeprüft: alles Übrige, vor allem die Abläufe Export, Präsentieren, Vault, Rückgängig im Detail, die optionalen Felder des Datenmodells und die Gruppenzuordnung der Dateien.

## 10. Wo es sich für die Prüfer lohnt hinzusehen

Keine Funde, nur Hinweise. Zuordnung als Vorschlag.

| Hinweis | Für | Quelle |
|---|---|---|
| Zwölf Einfügewege, Dialog mit fünf Knöpfen, vier Dokumentformen mit unterschiedlichem Können, kein gemerkter Standard | #17 | #2, gelesen (A) |
| Vault und Bausteine sind zwei getrennte Systeme. Vault läuft nur in der App | #17 | #2 |
| Claude-Hilfen: drei Aufträge, zwei getrennte Wege, Tabellen einmal drin und einmal nicht | #17, #7 | #2 |
| Überschreibketten hängen an der Ladereihenfolge und sind nirgends beschrieben | #7 | #1, gelesen (A) |
| Toter Code: Schutz-Brücke, `#lw-schiene`, `A.merke('zuletzt')`, `LW.migriereSchritt` | #7 | #1, #2, gelesen (A) |
| Mehrdeutige Wörter: «Fassung» (2 Bedeutungen), «Dossier» (3), «Baustein» (3) | #17, #7 | #2 |
| Zwei Speicherwege (Kern-Timer und «Original 1:1») | #6 | #2 |
| Temporäres Umstellen von `LW.zustand.modus`, `d.seiten`, `doc.master` mit `try/finally` | #6 | #1 |
| Material-Fenster sagt «Ziehe die Datei auf die Seite», der Editor verhindert `drop` | #6, #17 | #2 |
| Start wartet der Reihe nach auf Fähigkeiten, je bis 12 s | #16 | #2 |
| 27 % der Seite Wörterbuch, 27 % eingebettete Bibliotheken und Schriften | #16 | gemessen |
| Eingebettete Schriften werden zusätzlich als Datei angefragt (404). `76-handzettel.js:155` holt Inter per `fetch` statt über `LW.holeDatei` | #16, #6 | gemessen, gelesen (A) |
| pdf.js per `import()`: Ob das im Artefakt geht, ist offen | #6 | #1, vermutet |
| Der Code nennt sich an mehreren Stellen selbst «ungeprüft»: Vault, Datei-Ablage, App-Anschluss, Beamer, Schwebe, Referenten-Kopplung | #5, #17 | #2 |
| Feste Pfade auf dem Mac (`~/Bau/Lernwerkzeug-Artefakt`, `~/Desktop/BFS/…`) | #4, #7 | #1 |
| Rechte des Artefakts: `full-access` | #4 | #1 |
| Externe Verbindungen: kein `XMLHttpRequest`, kein `WebSocket`. `fetch` nur für Medien, Schrift und Material. Liste im Rohbericht #2, Abschnitt 5 | #4 | #2 |
| Daten des Vorbildprogramms (568 englische Befehle) liegen in der Seite | #16, #7 | #1 |

## 11. Was mir ausserdem aufgefallen ist

- `SONST`: `01-lib-eingebettet.js:1` nennt ein Skript `bauen-einbetten.py`. Es fehlt im Auszug. `rest/90-ende.html` ist damit ein fertiges Erzeugnis, das von Hand nicht nachgebaut werden kann. Zwei der vier eingebetteten Bibliotheken (`fontkit`, `pdf-lib`) sind nicht zeichengleich mit `original/lib/` (gemessen). Ob das nur die Maskierung ist, habe ich nicht geklärt.
- `SONST`: Kommentare verweisen auf Dokumente, die im Auszug fehlen (`docs/GLAS.md`, `docs/AUFBAU.md`, `docs/LERNPFAD-SPEZ.md` und weitere, Bericht #1).
- `SONST`: Das Funktionsverzeichnis führt Buch über «echt oder gespielt» je Funktion (`LW.echt`). Ob es noch stimmt, ist offen. Für #17 wäre es ein Einstieg in den Soll-Ist-Abgleich.
- `IDEE`: Die Wahl im Dialog «Lernpfad-Dossier übernehmen» merken oder aus dem Inhalt ableiten und nur bei Bedarf fragen. Das trifft den Wunsch «automatisch ablaufen». Kosten und Machbarkeit sind nicht geprüft.
- `IDEE`: Vault-Treffer als Bausteine ablegen können, damit die beiden Systeme zusammenfinden.

## 12. Was ich nicht geprüft habe

- Das Verhalten in der installierten App: Vault, Claude-Hilfen, Datei-Ablage, Konto-Speicher, Beamer.
- Den Inhalt der meisten Dateien. #1 las von über 140 Dateien nur den Kopfkommentar. Die Zwecksätze geben wieder, was der Code über sich sagt.
- Die Soll-Dateien in `ziel/soll/` gegen den Code. Das ist Aufgabe von #17.
- CSS über Zählungen hinaus.
- Ob die Gruppenzuordnung für die Arbeit in Etappe 2 trägt.

## 13. Was ich für unklar halte

- Ob beim Start das zuletzt offene Dokument geöffnet werden soll (es wird gemerkt, aber nie gelesen).
- Wo die Marke `#lw-beamer=` beim Start ausgewertet wird (#2 fand die Stelle nicht).
- Ob «am Original bearbeiten» in den Worten des Auftraggebers der Knopf «Original 1:1» ist.
- Ob Dateien per Ziehen auf die Seite gelangen sollen.
- Ob `LW.echt` und die Funktionsnummern noch gepflegt sind.
