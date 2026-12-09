# Etappe 2, Welle 1: Funde von A (#4 Sicherheit, #5 Testlücken, #16 Performance)

Stand 9.12.2026, Branch `claude/quirky-cannon-tbkewm`. Orchestrator A. Diese Datei ist die Leitfassung für die Gegenprüfung #8 (B) und den Querschnitt #18 (C).

**Kennzeichnung:** **gemessen** = von A per Befehl oder im Testbrowser ausgeführt. **gelesen** = von A im Code gesehen. Alles andere ist der Befund des Subagenten und von A **nicht nachgeprüft**. Das Feld «Gegenprüfung» ist bei allen Funden offen, es gehört B.

**Wo der volle Wortlaut steht:** Jeder Fund steht im Befundformat des Plans (Ort, Schwere, Symptom und Beleg, Vorschlag) unverändert im Rohbericht des Prüfers:
- #4: `docs/etappe-2-rohberichte/a-04-sicherheit-sonnet.md` (15 Funde `SEC-`, 7 `IDEE-`, 6 `SONST-`)
- #5: `docs/etappe-2-rohberichte/a-05-testluecken-sonnet.md` (24 Funde `TEST-`, Testplan mit 17 Tests in Abschnitt 4)
- #16: `docs/etappe-2-rohberichte/a-16-performance-sonnet.md` (19 Funde `PERF-`, 8 `IDEE-`)

Die IDs `SEC-`, `TEST-` und `PERF-` sind eindeutig. `IDEE-` und `SONST-` sind je Rohbericht nummeriert und werden mit der Prüfernummer zitiert, z. B. «IDEE-03 (#16)».

## 1. Kurzfassung

- **58 Funde:** 15 Sicherheit, 24 Testlücken, 19 Performance. Von A an mindestens einer Stelle nachgeprüft: 22. Bei keinem nachgeprüften Fund war das Code-Zitat falsch. Bei einem stimmt die Schwere nicht (PERF-08).
- **Nachträge (Stand 9.12.2026):** 2 Performance-Funde aus Messungen von A (PERF-20, PERF-21, beide «hoch», Abschnitte 2.1 und 2.2) und 34 Sicherheitsfunde aus dem zweiten Durchgang (Abschnitt 4a: 7 «mittel», 27 «niedrig», keiner «hoch» oder «kritisch»). Zusammen 94 Funde. Von den 34 hat A bei 15 mindestens ein Code-Zitat gelesen, alle stimmten.
- **Sicherheit:** kein Fund «kritisch» oder «hoch». Drei «mittel»: weites Recht `full-access` ohne Trennung und ohne CSP (SEC-01), Bibliotheken ohne Prüfsummen (SEC-02), Lernpfad-Rohblöcke mit Sperrliste statt Abschottung (SEC-03).
- **Testlücken:** Im Auszug gibt es keine Tests, im privaten Repo aber 163 Testdateien (TEST-02). Speichern/Laden, Rückgängig, Import und Export sind im Auszug ungesichert (TEST-06 bis TEST-10). Der Massstab der Baseline war zu schwach (TEST-04), der Auftraggeber hat ihn erweitert.
- **Performance:** Die Baseline lief im Ruhemodus (TEST-05, gemessen). Mit voller Bewegung fällt die Bildrate im Container auf rund ein Viertel. Ursache ist gemessen der bewegte Hintergrund unter Flächen mit Unschärfe-Filter (PERF-01, PERF-02). Ob das auf dem Mac des Auftraggebers stört, ist **nicht gemessen**. Alles, was mit der Dokumentgrösse wächst (PERF-06, 07, 09, 10, 11), ist nur gelesen, weil kein grosses Dokument vorliegt.

## 2. Messungen von A zu den Performance-Funden

Umgebung wie Baseline Abschnitt 1 (Cloud-Container, Chrome headless **ohne Grafikkarte**). Skripte und Rohdaten: `docs/etappe-1-messung/glas.js`, `glas-ab.js`, `glas-lauf1.json`, `glas-lauf2.json`, `glas-ab.json`. Dokument mit 10 Seiten Text. Je zwei Läufe, beide Werte angegeben.

| Zustand | Bilder/s Bibliothek | Bilder/s Editor | Tippen je Zeichen, 200 ms Abstand | Längste Ereignisdauer beim Tippen |
|---|---|---|---|---|
| Ruhemodus (wie Baseline) | 62 / 62 | 62 / 62 | 6,7 / 4,1 ms | 96 / 88 ms |
| Volle Bewegung (`?glas=voll`) | 16 / 16 | 27 / 24 | 4,5 / 4,3 ms | 208 / 208 ms |
| Volle Bewegung, Animation angehalten (`body.lw-still`) | 45 / 46 | 61 / 62 | nicht gemessen | nicht gemessen |
| Volle Bewegung, «Deckende Flächen» (`LW.glas.setzeDeckend(true)`) | 62 / 61 | 61 / 59 | 4,4 / 4,0 ms | 64 / 88 ms |

Weitere Werte:
- Rechtschreibung laden (`LW.sprache.ladezeitRechtschreibung`): 72 bis 116 ms in 8 Läufen, ungedrosselt.
- Lange Aufgaben beim Tippen von 40 Zeichen: 0 in allen Läufen, mit 0 ms und mit 200 ms Abstand.
- Vierfach gedrosselt (Baseline 5.4): Tippen 64 bis 81 ms je Zeichen, auch im Ruhemodus. Dieser Wert enthält noch laufenden Umbruch und ist kein sauberer Tippwert.

Was daraus folgt:
- **PERF-01 und PERF-02 sind im Container bestätigt.** Ohne Unschärfe-Filter oder ohne bewegten Hintergrund ist die Bildrate wieder voll. In der Bibliothek reicht das Anhalten nicht ganz (45 statt 62), dort bleibt ein Rest.
- **Grenze:** Ohne Grafikkarte rechnet der Browser die Filter auf dem Prozessor. Die Zahlen überschätzen die Kosten auf einem Mac vermutlich stark. Sie taugen für den Vergleich im selben Lauf, nicht als Aussage über das Gerät des Auftraggebers.
- **PERF-08 ist in der Schwere nicht bestätigt:** rund 0,1 s statt der geschätzten 0,3 bis 2 s.
- **PERF-05 ist für kleine Dokumente nicht bestätigt:** auch bei menschlichem Tippabstand keine langen Aufgaben. Für grosse Dokumente offen.

### 2.1 Nachtrag: grosse Dokumente (Antwort des Auftraggebers zur Langsamkeit)

Antwort des Auftraggebers auf die Frage, wobei es langsam ist: «Bei Lernpfaddossiers mit mehreren Seiten z.b. oder bei grösseren html.»

Darauf **gemessen** (Skripte `docs/etappe-1-messung/gross.js` und `gross-profil.js`, Ruhemodus, headless Chromium ohne GPU, Stand `ziel/src` dieses Branches). Die Probedateien stammen aus dem privaten Repo und liegen nicht in diesem Repo.

| Dokument | Seiten | Öffnen/Import | Tippen je Zeichen | lange Aufgaben beim Tippen |
|---|---|---|---|---|
| Projektdatei Lernpfad-Probe (18 KB, 16 Seiten, Ersatz, kein echtes Dossier) | 16 | 0,4 s | 2,9–3,0 ms | 0 |
| Projektdatei 60 Seiten Satzspiegel (175 KB) | 60 | 0,4 s | 3,0–4,5 ms | 0 |
| HTML-Import, 103 KB, 1667 Absätze | 50 (ein Textfluss über 50 Rahmen) | 3,2 s Import, dabei eine Aufgabe von 3,1 s | **232–324 ms** | 37–55, bis 841 ms |
| HTML-Import, 5,2 MB («gross-155») | – | bricht ab: «Verlust: Seiten-ID «r1_cover» ist nicht übernehmbar» (die Probe gehört zum neueren privaten Stand) | – | – |

Profil beim Tippen von 82 Zeichen im importierten HTML (**gemessen**): 1990 ms in `F.verteile` (`10d-fluss.js:338`), davon 1893 ms Eigenzeit in `messe` (`10d-fluss.js:163`), dazu 1275 ms Browser-Arbeit (Layout). `messe` legt je Rahmen eine unsichtbare Kopie an und liest `clientHeight`, `offsetTop` und Zeilenlagen (**gelesen**). Ein kurzer Text ohne Zeilenwechsel (12 Zeichen) kostete dagegen nur rund 7 ms je Zeichen (**gemessen**): Teuer wird es, sobald sich der Umbruch ändert und der Fluss neu auf die folgenden Rahmen verteilt wird.

Folgerung von A: Das ist der erste Fund, der die erlebte Langsamkeit im Test nachstellt, ohne Glas-Bewegung. Neuer Fund **PERF-20** (Tabelle Abschnitt 4). Nicht die Seitenzahl allein ist der Auslöser (60 Seiten ohne Fluss sind schnell), sondern ein langer Textfluss über viele Rahmen, wie ihn der HTML-Import anlegt.

Grenzen: Rückgängig wurde nicht gemessen (mein Aufruf war falsch). Nur ein Lauf je Dokument. PERF-14 (Lernpfad-PDF) bleibt ungemessen.

### 2.2 Nachtrag: echtes Lernpfad-Dossier des Auftraggebers

Der Auftraggeber hat das Dossier «LS 1.05 Arbeitsdossier» als HTML geliefert (5,2 MB, 116 Seiten im Original). Die Datei liegt nicht im Repo. **Gemessen** mit denselben Skripten:

| Schritt | Wert |
|---|---|
| Import über `LW.importHtml.ausText` (der Weg der Oberfläche) | 8,0 s, dabei eine Aufgabe von 7,7 s ohne Unterbruch (die Seite reagiert so lange nicht) |
| Bis alles ruhig ist | 19,5 s, 106 lange Aufgaben, zusammen 17,2 s |
| Ergebnis | 162 Seiten, ein Textfluss über 162 Rahmen, 17 338 DOM-Knoten |
| Tippen, 200 ms Abstand | **363 ms je Zeichen**, 67 lange Aufgaben bis 693 ms |
| Tippen, 30 ms Abstand | 37 ms je Zeichen, 33 lange Aufgaben bis 306 ms |
| Speichern | 43 ms |
| `LW.lpImport.liesSync` direkt | bricht nach 26 ms ab: «Verlust: Seite 2 («karte»): Fussleiste fehlt (div.faden2) …». Der Import der Oberfläche übernimmt die Datei trotzdem (duldsamer Weg) |

Profil beim Tippen von 82 Zeichen (**gemessen**, 35,3 s gesamt):
- 24,7 s in `E.auswahl` (`10-editor.js:366`), davon 23,6 s in `intersectsNode`. `E.auswahl` geht über alle Kinder des Rahmens und fragt jedes mit `intersectsNode` (**gelesen**, Zeile 377-378). Aufgerufen wird es über `aktualisiere` der Leiste (`14d-band-zeichner.js:664`) → `LW.befehlAktiv` → `aktiv` vieler Befehle, also viele Male je Tastendruck.
- 6,0 s in `F.verteile` / `messe` (`10d-fluss.js`), wie in 2.1.
- 3,2 s Browser-Arbeit (Layout).

Folgerung von A: Die Langsamkeit, die der Auftraggeber beschreibt, ist an seinem eigenen Dossier nachgestellt. Zwei Ursachen, beide unabhängig von der Glas-Bewegung: **PERF-21** (Auswahl wird je Tastendruck viele Male neu berechnet, grösster Anteil) und **PERF-20** (Textfluss-Verteilung). Dazu der Import (PERF-13 bestätigt: 7,7 s blockiert).

## 3. Tests im privaten Repo (zu TEST-02)

Mit Zustimmung des Auftraggebers hat A das private Repo `davidbasic91-coder/lernwerkzeug` zum Lesen angehängt (Stand a0798e7). Gemessen:
- 163 Dateien `test-*.js` (17 in `werkzeuge/`, 146 in `material-bau/werkzeug/`), dazu `werkzeuge/gold/` mit den goldenen Dokumenten.
- Gegen den Code **des privaten Repos** ausgeführt: 131 laufen durch, 16 schlagen fehl (5 davon mit «kein Chrome gefunden»), 16 wurden übersprungen, weil sie Playwright nennen.
- `src/` im privaten Repo und `ziel/src/` im Auszug sind nicht gleich: `diff -rq` meldet 194 Abweichungen. Ob die Tests gegen `ziel/src` laufen, ist **nicht geprüft**.
- 29 Dateien in den zwei Testordnern enthalten `/Users/…`-Pfade. Es liegen PDFs und grosse HTML-Proben dabei.

Kopiert wurde nichts. Ob und welche Tests ins öffentliche Repo kommen, entscheidet der Auftraggeber (Rückfrage offen).

### 3.1 Nachtrag: Lauf gegen `ziel/src` (ausserhalb dieses Repos)

In einer Kopie im Scratchpad **gemessen**, je Testdatei `node`, Frist 120 s, 24 Dateien mit Browser-Bedarf nicht gestartet:

| Quelle | grün | rot | übersprungen (Browser) |
|---|---|---|---|
| privates `src` (Stand a0798e7, 5.12.2026) | 128 | 11 | 24 |
| `ziel/src` | **44** | 95 | 24 |

Grund für die 84 zusätzlich roten: Das private Repo ist weiter als der Auszug. 89 Dateien gibt es nur im privaten `src`, 105 weichen ab (**gemessen**, `diff -rq`). 54 Tests brechen ab, weil eine Datei oder ein Modul fehlt, die übrigen prüfen Funktionen, die es in `ziel/src` noch nicht gibt (z. B. `LW.normTabs`, `LW.docxExport.linkXml`).

Die 44 gegen `ziel/src` grünen Tests (536 KB, alle aus `material-bau/werkzeug/`, keine enthält `/Users/…`) decken ab: Ablage, Abschnitte, Anker, Druckbogen, Ebenen, Textfluss, Hilfslinien, HTML-Import mit Fluss, PowerPoint-Import und -Export, Lernpfad (frei, ziehen, Nachlauf), Muster, Nummerierung, Objektformate, Papierformat, Seitengestalt, Story-Modell, Umfluss, Vaults, Rückgängig-Verlauf, Word-Export und -Import. Der Auftraggeber hat die Kopie freigegeben. **42 Tests liegen unter `ziel/tests/privat/`** und sind dort grün (**gemessen**), dazu vier Gold-Probedokumente unter `ziel/werkzeuge/gold/dokumente/`. Nicht kopiert: `test-kern.js` (braucht `material/`) und `test-vaults.js` (lokaler Pfad mit Namen). Einzelheiten: `ziel/tests/privat/LIESMICH.md`.

## 4. Alle Funde mit Stand der Nachprüfung

| ID | Prüfer | Ort (erster) | Schwere laut Prüfer | Fund | Nachprüfung durch A |
|---|---|---|---|---|---|
| SEC-01 | #4 | `ziel/src/rest/00-kopf.html:8` | mittel | Weites Recht, ein Skriptraum, keine CSP | Zitat des Manifests stimmt (`00-kopf.html:8`, gelesen). Ausnutzung nicht geprüft |
| SEC-02 | #4 | `ziel/bauen.py:12-13` | mittel | Lieferkette: keine Prüfsummen, Herkunft nicht nachvollziehbar | JSZip 3.7.1 in mammoth per Suche gefunden (gemessen). Die genannte CVE nicht nachgeschlagen |
| SEC-03 | #4 | `ziel/src/js/59-lp-zeichner.js:125,133,169-198,655-658,1241` | mittel | Lernpfad-Rohblöcke: Sperrliste in der Hauptseite, ohne Isolierung | Sperrliste `59-lp-zeichner.js:125` und `48-lp-import.js:643` gelesen, Zitate stimmen. Randlücken nicht nachgestellt |
| SEC-04 | #4 | `ziel/src/js/48-lp-import.js:396,410-411` | niedrig | SVG-Symbol aus ungeprüften Attributwerten | `48-lp-import.js:396` gelesen, `nurAttrs` prüft dort nur Namen. Ausbruch nicht nachgestellt |
| SEC-05 | #4 | `ziel/src/js/00-kern.js:190-192` | niedrig | `LW.saeubern` übernimmt alle `data-*` von `<span>` und kann an einem Attributnamen scheitern | `00-kern.js:190-192` gelesen, Zitat stimmt. Fehlverhalten nicht nachgestellt |
| SEC-06 | #4 | `ziel/src/js/34-fassungen.js:269-273` | niedrig | Ids aus Dateien gehen ungeprüft in Selektoren | `34-fassungen.js:269-273` gelesen, Zitat stimmt |
| SEC-07 | #4 | `ziel/src/js/84b-mermaid.js:432-436` (Einstellungen `:161` … | niedrig | Mermaid-Vorschau hängt SVG als DOM in die Hauptseite | nicht nachgeprüft |
| SEC-08 | #4 | `ziel/src/js/96-kommentare.js:64-73,374` | niedrig | Konto-Name als Kommentar-Autor in Projektdatei und Word-Datei | nicht nachgeprüft |
| SEC-09 | #4 | `ziel/src/js/07-dossier.js:411-419` | niedrig | Export-Voreinstellung «Alles» nimmt «Nur Lehrperson»-Stellen, Notizen und Kommentare mit | nicht nachgeprüft |
| SEC-10 | #4 | `ziel/src/js/95-vorlesen.js:5,52-68,277-280` | niedrig | Vorlesen: Netzstimmen nicht ausgeschlossen, Kopfkommentar sagt das Gegenteil | nicht nachgeprüft |
| SEC-11 | #4 | `ziel/src/js/03-ablage-datei.js:9,163` | niedrig | Ablage nicht je Nutzerin getrennt (ausser im Konto-Modus) | nicht nachgeprüft |
| SEC-12 | #4 | `ziel/src/js/80-pruefregeln-daten.js:11` | niedrig | Lokaler Benutzername und Ordner in ausgelieferten Daten | Die drei Stellen kennt A aus dem Secrets-Check (Baseline 10, per Suche gemessen) |
| SEC-13 | #4 | `ziel/src/js/44-import-word.js:7,583` | niedrig | Schutz vor Zip-Bomben stützt sich auf Kopfangaben | nicht nachgeprüft |
| SEC-14 | #4 | `ziel/pruefen.sh:5` | niedrig | `pruefen.sh` schreibt in festen Pfad unter `/tmp` | nicht nachgeprüft |
| SEC-15 | #4 | `ziel/src/js/16-rahmen.js:216-224` | niedrig | Dokumentschutz und Modus «Lernende» sind keine Zugriffskontrolle | nicht nachgeprüft |
| TEST-01 | #5 | `ziel/pruefen.sh:5`, `:6-14`, `:17-47`, `:48` | hoch | `pruefen.sh` prüft nur Syntax, Klammern und einen Zähler | nicht nachgeprüft |
| TEST-02 | #5 | `13-objekte.js:95`, `13e-umfluss.js:23`, `13i-anker.js:36` … | hoch | Tests des Originals fehlen im Auszug, obwohl der Code auf sie verweist | Bestätigt und erweitert: `STAND-altes-repo.md:574` gelesen. Im privaten Repo `lernwerkzeug` liegen 163 Testdateien, 131 laufen dort durch (gemessen, siehe Abschnitt 3) |
| TEST-03 | #5 | `docs/etappe-1-messung/rauch.js:19-21`, `:40`, `ablauf2.js` … | hoch | Der «Rauchtest» ist ein Messskript ohne Pass/Fail und deckt nur den Start | nicht nachgeprüft |
| TEST-04 | #5 | `docs/etappe-1-baseline.md:128-137`, `:100-112` | hoch | Der Massstab «nicht schlechter als Baseline» berührt keinen Ablauf | Stimmt, betrifft die Baseline von A. Auftraggeber hat die Erweiterung entschieden (Baseline 6, Nachtrag) |
| TEST-05 | #5 | `ziel/src/js/03-glas.js:23-27`, `docs/etappe-1-baseline.md:80-122` | mittel | Die Baseline wurde im Ruhemodus gemessen, nicht mit der Bewegung des echten Programms | **Bestätigt (gemessen):** `navigator.webdriver` ist im Testbrowser `true`, Klasse `lw-ruhig` gesetzt. Folgen siehe Abschnitt 2 |
| TEST-06 | #5 | `ziel/src/js/04-ablage.js:404-451`, `:146-206`, `:237-246`, `:274-290` | kritisch | Speichern und Laden ohne jede Absicherung | nicht nachgeprüft |
| TEST-07 | #5 | `ziel/src/js/00-kern.js:484-607`, `:541` | hoch | Rückgängig ohne Absicherung | nicht nachgeprüft |
| TEST-08 | #5 | `12c-nummerierung.js:162`, `13i-objektformate.js:24`, `:33`, `:36` … | hoch | Überschreibketten: Ein Wrapper wird still nicht installiert, wenn der Vorgänger fehlt | nicht nachgeprüft |
| TEST-09 | #5 | `44-import-word.js:1484`, `46-import-pptx.js:449` … | hoch | Import ohne Testmaterial | nicht nachgeprüft |
| TEST-10 | #5 | `docs/etappe-1-baseline.md:109-111`, `ablauf4.js:23` | hoch | Der Export wurde nur an der Dateigrösse gemessen | nicht nachgeprüft |
| TEST-11 | #5 | `10-editor.js:1080-1105`, `00-kern.js:244`, `:185-187` … | mittel | Einfügen und Säubern ohne Tabellenprüfung | nicht nachgeprüft |
| TEST-12 | #5 | `docs/etappe-1-baseline.md:76-78` … | mittel | Seitenumbruch hängt an der Schrift, die im Testlauf fehlt | nicht nachgeprüft |
| TEST-13 | #5 | `34-fassungen.js:231`, `35-htmldossier.js:71` | mittel | Projektdatei: Das Laden lehnt die Art `htmldossier` ab | `34-fassungen.js:231` und `35-htmldossier.js:71` gelesen, Zitate stimmen. Folge nicht nachgestellt |
| TEST-14 | #5 | `06d-migrationen.js:16-34`, `06-modell.js:5`, `06-modell.js:258` | mittel | Die Migrationstabelle ist leer. Wer sie nutzt, hat keine Sicherung | nicht nachgeprüft |
| TEST-15 | #5 | ganzer Code, siehe Abschnitt 5 | mittel | Stille Fehler: Zählung | nicht nachgeprüft |
| TEST-16 | #5 | `00-kern.js:674`, `:680` | mittel | Ein werfendes `aktiv()` gilt als «aktiv», auch bei geschütztem Dokument | `00-kern.js:672-681` gelesen, Zitat stimmt. Wirkung nicht nachgestellt |
| TEST-17 | #5 | `57-bausteine.js:119-123`, `:125` | mittel | Unlesbare Bausteine-Sammlung gilt als leer, das nächste Speichern überschreibt sie | `57-bausteine.js:119-123` gelesen, Zitat stimmt. Überschreiben nicht nachgestellt |
| TEST-18 | #5 | `04-ablage.js:104`, `:215`, `:461`, `:643`, `:672`, `:691` | niedrig | Beim Aufräumen werden Löschfehler verschluckt (Waisen in der Ablage) | nicht nachgeprüft |
| TEST-19 | #5 | `59-lernpfad.js:285`, `43-pdfwerkstatt-kern.js:205` … | niedrig | Kaputte Daten werden stillschweigend weggelassen oder leer gelassen (Lernpfad, PDF-Felder, Bild) | nicht nachgeprüft |
| TEST-20 | #5 | `00-kern.js:6`, `:313`, `:707`, `:723`, `04-ablage.js:115` … | mittel | Zustand lässt sich nicht zurücksetzen | nicht nachgeprüft |
| TEST-21 | #5 | `00-kern.js:724-740`, `04-ablage.js:36-56`, `:574` … | hoch | Fünf Pfade laufen ohne `window.claude` nie | nicht nachgeprüft |
| TEST-22 | #5 | `ablauf2.js:15`, `ablauf3.js:16`, `:20`, `ablauf4.js:13` … | mittel | Kein gemeinsames «fertig»-Signal. Die Messskripte warten fest | nicht nachgeprüft |
| TEST-23 | #5 | `50-funktionen.js:11`, `:146`, `00-kern.js:694-696`, `:669-672` | niedrig | Das Funktionsverzeichnis und die Befehls-IDs werden nicht abgeglichen | nicht nachgeprüft |
| TEST-24 | #5 | `ziel/bauen.py:5-7` | niedrig | Eine Datei, die nicht in `REIHENFOLGE.json` steht, fehlt still im Ergebnis | nicht nachgeprüft |
| PERF-01 | #16 | `ziel/src/css/05-glas.css:7-19, 21` | hoch | Hintergrund bewegt sich dauernd hinter allen Glasflächen | **Bestätigt im Container (gemessen):** Animation anhalten hebt den Editor von 24-27 auf 61-62 Bilder/s. Auf einem Mac nicht gemessen |
| PERF-02 | #16 | `ziel/src/js/03-glas.js:167-220` | hoch | SVG-Lichtbrechung im Backdrop-Filter, dazu Neuaufbau der Karte bei Grössenänderung | **Bestätigt im Container (gemessen):** «Deckende Flächen» hebt Bibliothek von 16 auf 61-62 und Editor auf 59-61 Bilder/s. Kartenbau nicht gemessen |
| PERF-03 | #16 | `ziel/src/js/03-glas.js:83-114` | mittel | Mauslicht setzt vererbte Variablen auf der Platte, die das ganze Dokument enthält | `20-geruest.html:111` gelesen (`lw-ed-mitte lw-glas`). Wirkung nicht gemessen |
| PERF-04 | #16 | `ziel/src/css/05-glas.css:194-195` | mittel | Jeder Dialog filtert die ganze App | `05-glas.css:194-195` gelesen, Zitat stimmt. Wirkung nicht gemessen |
| PERF-05 | #16 | `10-editor.js:1160-1166` (80 ms nach `selectionchange` `LW.melde('a … | mittel bis hoch | Auswahl und Tippen lösen einen breiten Hörer-Fächer aus (und in der Baseline nicht gemessen) | Teilweise gemessen: Tippen mit 200 ms Abstand in 10 Seiten ergibt 4,0-6,7 ms je Zeichen und keine langen Aufgaben. Bei kleinen Dokumenten also nicht spürbar. Grosse Dokumente nicht gemessen |
| PERF-06 | #16 | - `13i-anker.js:224-225` (je `tippt` im rAF und je `doc-geaendert`) … | niedrig bei kleinen Dokumenten, mittel bis hoch bei Dossiers | Mehrere Vollscans des DOM bei jeder Auswahländerung und jedem Tastendruck | `13i-anker.js:224-225` gelesen, Zitat stimmt. Kosten nicht gemessen |
| PERF-07 | #16 | `72-uebergaenge.js:149-151`, `73-animationen.js:238-240` … | mittel | Drei gleiche MutationObserver auf `#lw-seiten`, Hilfslinien doppelt, und `LW.seite` ist linear | nicht nachgeprüft |
| PERF-08 | #16 | `98-wellen.js:9-12, 93-112, 291-301` | hoch | Erste Rechtschreibprüfung blockiert den Hauptthread | **Schwere nicht bestätigt (gemessen):** `LW.sprache.ladezeitRechtschreibung` 72-116 ms in 8 Läufen, ungedrosselt. A stuft auf «mittel» herab. Gedrosselt nicht gemessen |
| PERF-09 | #16 | `04-ablage.js:67-77, 116-124, 127-206, 274-290, 404-451, 489-521` | hoch bei Dossiers, niedrig bei kleinen Dokumenten | Speichern, Laden und Fassungen sind O(Dokument) auf dem Hauptthread | nicht nachgeprüft |
| PERF-10 | #16 | `00-kern.js:350-361, 365-376, 484-565` | mittel | `LW.aendern` bildet vor und nach jeder Änderung ein Abbild des Dokuments | nicht nachgeprüft |
| PERF-11 | #16 | `10-editor.js:266-281, 1176-1186` | mittel | Öffnen zeichnet alle Seiten, jede Kopfänderung zeichnet alle Seiten neu, und `E.rendereSeite` trägt eine Kette von Aufsätzen | `12c-nummerierung.js:164` gelesen, Zitat stimmt. Kosten nicht gemessen |
| PERF-12 | #16 | `10-editor.js:832-848, 881-896` | mittel | Zoom-Gleiten: je Bild Layout und mehrere Hörer | nicht nachgeprüft |
| PERF-13 | #16 | `48-lp-import.js:1598-1660, 238-268, 1652-1654` | hoch | HTML-Dossier-Import: alles synchron, eigener Parser, eigenes SHA-256, «Frei gestalten» pro Element mit Stilabfrage | nicht nachgeprüft |
| PERF-14 | #16 | `59-lp-pdf.js:28-32, 173-182, 186, 206-223` | mittel | PDF-Weg für Lernpfad: Schriften im SVG pro Seite als Base64, dann erneut als Data-URL | nicht nachgeprüft |
| PERF-15 | #16 | `bauen.py` (nicht gelesen) | mittel | Start: 7,9 MB Inline-Skript, Wörterbuch im Skript, Schriften doppelt angemeldet, Wartezeit auf die Laufzeit | `LW.faehigkeit` (`00-kern.js:724-740`) gelesen: kein Dauerpoll, wie #16 schreibt. Start im Artefakt nicht messbar |
| PERF-16 | #16 | `31-vault-suche.js:24-25, 286-341` | niedrig bis mittel | Vault-Einlesen (nur gelesen, nicht eingeordnet) | nicht nachgeprüft |
| PERF-17 | #16 | `60-absatzmarken.js:513-541, 625-636, 689-694` | niedrig | Absatzmarken, wenn eingeschaltet | nicht nachgeprüft |
| PERF-18 | #16 | `12c-nummerierung.js:173-182` | niedrig | Nummerierung nachführen bei jedem Lesen (nur mit `doc.nummerierungen`) | nicht nachgeprüft |
| PERF-19 | #16 | `44-import-word.js:1334` | niedrig | Kleine Leckstelle: Hörer ohne Abmeldung | nicht nachgeprüft |
| PERF-20 | A | `10d-fluss.js:163`, `:338` | hoch | Tippen in einem langen Textfluss (HTML-Import, 50 Rahmen): 232–324 ms je Zeichen, sobald der Umbruch wechselt. Die Verteilung misst die folgenden Rahmen mit erzwungenem Layout neu. Vorschlag: Verteilung beim Tippen aufschieben und bündeln, früh abbrechen, sobald ein Rahmen unverändert endet, Messkopien wiederverwenden | **gemessen** von A (Abschnitt 2.1) |
| PERF-21 | A | `10-editor.js:366-378`, `14d-band-zeichner.js:664` | hoch | Tippen im Lernpfad-Dossier (162 Seiten): 363 ms je Zeichen. 70 % der Zeit in `E.auswahl` (`intersectsNode` über alle Blöcke des Rahmens), das die Leiste je Tastendruck für viele Befehle neu aufruft. Vorschlag: Auswahl je Tastendruck einmal berechnen und zwischenspeichern (bis zur nächsten Auswahländerung), Leiste nach dem Tippen gebündelt und verzögert auffrischen, in `E.auswahl` nur vom Start- bis zum Endblock gehen statt über alle Kinder | **gemessen** von A (Abschnitt 2.2) |

## 4a. Zweiter Sicherheitsdurchgang (#4b)

Grund: Der erste Prüfer #4 hatte 96 der 153 JS-Dateien nie geöffnet. Vier Sonnet-Prüfer haben diese 96 Dateien in vier Paketen vollständig gelesen (strikt lesend, nichts ausgeführt). Rohberichte: `docs/etappe-2-rohberichte/a-04b-sicherheit-paket1-sonnet.md` bis `-paket4-sonnet.md`. Alles in dieser Tabelle ist Befund der Subagenten, ausser wo «A» steht.

Gesamtbild aller vier Pakete: **keine ausnutzbare XSS-Stelle** in den gelesenen Dateien, kein Fund «kritisch» oder «hoch». Neu ist eine Fehlerklasse, die #4 verneint hatte: Schlüssel aus dem Dokument auf gewöhnlichen Objekten (`__proto__`, `constructor`).

| ID | Paket | Ort | Schwere | Kurz | Nachprüfung durch A |
|---|---|---|---|---|---|
| SEC-21 | 1 | `06c-kaskade.js:98`, `00-kern.js:153-155` | mittel | CSS-Einschleusung über `schrift` einer Zeichenvorlage: `LW.schriftCss` filtert nicht, die lokale Funktion in `06-modell.js:559-562` schon | Zitate gelesen, stimmen. Wirkung nicht ausgeführt |
| SEC-22 | 1 | `12-text.js:302`, `:328-340`, `06c-kaskade.js:220` | niedrig | `vorlage: "__proto__"` führt zu Schreibzugriff auf `Object.prototype` (Schrift, Grösse, Farbe im Band) | `12-text.js:328-340` gelesen, stimmt. Nicht ausgeführt |
| SEC-23 | 1 | `13i-anker.js:46`, `12c-nummerierung.js:46`, `13-objekte.js:127` | niedrig | Ids mit Prototyp-Namen lassen das Zeichnen abstürzen | nicht nachgeprüft |
| SEC-24 | 1 | `13f-ebenen.js:25`, `13-objekte.js:195` u. a. | niedrig | Felder ohne Typprüfung (`ebenen: [null]`) lassen Zeichnen oder Dialog abstürzen | nicht nachgeprüft |
| SEC-25 | 1 | `13g-hilfslinien.js:71-72` | niedrig | `format.b = 1e999` gibt Endlosschleife beim Raster | Zitat gelesen, stimmt |
| SEC-26 | 1 | 25 Stellen, Liste im Rohbericht | niedrig | Ids in Selektoren (Ergänzung zu SEC-06) | nicht nachgeprüft |
| SEC-41 | 2 | `15-schau.js:348-349`, `:413-414` | mittel | F5, «Vom Anfang», «Ab dieser Folie» zeigen «Nur Lehrperson»-Inhalte und Lösungsseiten; nur der Dialog «Vorführen …» filtert. **Entscheid des Auftraggebers nötig: Absicht?** | `15-schau.js:348-349` gelesen, stimmt. Anzeige nicht ausgeführt |
| SEC-42 | 2 | `38-barrierefrei.js:61`, `:293-299` | mittel | Regex in `linkNorm` quadratisch, läuft von selbst nach dem Öffnen | Zitat gelesen. Laufzeit nicht gemessen |
| SEC-43 | 2 | `43-pdfwerkstatt-kern.js:94-101` | mittel | PDF-Namensbaum ohne Besuchsliste: präparierte PDF hängt die Werkstatt | nicht nachgeprüft |
| SEC-44 | 2 | `43-pdfwerkstatt-kern.js:307-308` | mittel | Endlosschleife in der `/Parent`-Kette beim Zusammenfügen | Zitat gelesen, stimmt |
| SEC-45 | 2 | `41-bibliothek-plus.js:212-234` | niedrig | `klasse`/`lernsituation` ungeprüft: Bibliothek zeigt keine Karten mehr | nicht nachgeprüft |
| SEC-46 | 2 | `48-lp-import-arten.js:445-519` | niedrig | Lernpfad-Import: CSS-Regex quadratisch, ohne Zwischenspeicher | nicht nachgeprüft |
| SEC-47 | 2 | `18-befehlsfeld.js:119-126`, `38-barrierefrei.js`, `36-felder.js` | niedrig | Im Modus «Lernende» lesen ⌘K, Barrierefreiheit und Felder-Übersicht das ganze Dokument | nicht nachgeprüft |
| SEC-48 | 2 | `41-bibliothek-plus.js:98` | niedrig | «Kopie für neue Klasse» entfernt Schutz und Kennwort ohne Abfrage. **Entscheid des Auftraggebers** | Zitat gelesen, stimmt |
| SEC-49 | 2 | `14i-band-befehle.js:175-187` | niedrig | wie SEC-22, weitere Schreibstellen | nicht nachgeprüft |
| SEC-50 | 2 | `30-tabellen.js:319` u. a., `17d-bereich-auswahl.js:87` | niedrig | Ids in Selektoren (Ergänzung zu SEC-06) | nicht nachgeprüft |
| SEC-51 | 2 | `00-kern.js:275-296`, `36-felder.js:250` | niedrig | Prototyp-Namen als Ids: `TypeError` in `LW.block` | nicht nachgeprüft |
| SEC-81 | 4 | `76-handzettel.js:315`, `40-export-pdf.js:1762` | mittel | `doc.sprache` ungeprüft im PDF-Katalog (pdf-lib schreibt den Wert roh). PPTX-Export prüft denselben Wert (`42-export-pptx.js:1995`) | alle drei Stellen und `setLanguage` in pdf-lib gelesen, stimmt. Wirkung im Betrachter ungeprüft |
| SEC-82 | 4 | `79-lineal.js:47`, `:70-74` | niedrig | wie SEC-22, über das Lineal | nicht nachgeprüft |
| SEC-83 | 4 | `80-pruefregeln.js:88`, `:108` | niedrig | Block-Id `__proto__` schreibt `Object.prototype.n` | Zitat gelesen, stimmt |
| SEC-84 | 4 | `89-sprache-rechtschreibung.js:57`, `:136` | niedrig | Fremdes Dokument schreibt ohne Rückfrage in die persönliche Wortliste | nicht nachgeprüft |
| SEC-85 | 4 | `79-lineal.js:265`, `:346` | niedrig | wie SEC-25, im Lineal | nicht nachgeprüft |
| SEC-86 | 4 | 9 Stellen, Liste im Rohbericht | niedrig | Laufzeit wächst quadratisch mit fremdem Text (alles vermutet) | nicht nachgeprüft |
| SEC-87 | 4 | `76-handzettel.js:339-397` | niedrig | Handzettel ohne Fassungswahl, kann Lösungen enthalten | nicht nachgeprüft |
| SEC-88 | 4 | `78-schwebe.js:208`, `:405-411` | niedrig | Schwebefenster verliert den Modus «Lernende» | nicht nachgeprüft |
| SEC-89 | 4 | `73-animationen.js:28`, `81-stilsuche.js:205` | niedrig | Ids in Selektoren (Ergänzung zu SEC-06) | nicht nachgeprüft |
| SEC-61 | 3 | `52-fussnoten.js:126`, `67b-musteransicht.js:22,49,137`, `67b-muster.js:124,145`, `68-designs.js:93` | niedrig | Schlüssel aus dem Dokument (`__proto__`) schreiben auf `Object.prototype` (Fussnote, Musterseite, Designfarben). Kein Weg zu Code-Ausführung gefunden | `52-fussnoten.js:126` und `68-designs.js:93` gelesen, stimmen. Nicht ausgeführt |
| SEC-62 | 3 | `59-lernpfad.js:182` | mittel | Id des Hauptrahmens einer Lernpfad-Seite kommt ungeprüft aus der Projektdatei. Sie kann `lw-dialoge` und `lw-toasts` verdecken: Dialoge und Meldungen landen in der Seite und sind nicht bedienbar (Wirkung vermutet) | Zitat, `02-ui.js:94,304`, `34-fassungen.js:266` und die Reihenfolge im Gerüst (`20-geruest.html:113,154,156`) gelesen, stimmt. Nicht ausgeführt |
| SEC-63 | 3 | `59-lp-export.js:340`, `59-lernpfad.js:180`, `62-formen.js:501`, `58-werkzeugleiste.js:424-427` | niedrig | Nachschlagetabellen mit Namen aus dem Dokument: Word-/PowerPoint-Export bricht ab oder ein Block verschwindet still | `59-lp-export.js:340` gelesen, stimmt |
| SEC-64 | 3 | `59-lp-export.js:110` | niedrig | Regex quadratisch bei langen `<br>`-Ketten: Fenster friert beim Word-/PowerPoint-Export eines Lernpfads ein (Laufzeit vermutet) | Zitat gelesen, stimmt. Nicht gemessen |
| SEC-65 | 3 | `59-lp-export.js:457-467` | niedrig | Rohes Dossier-HTML wird ins Hauptdokument übernommen und zurückgeschrieben; ob der Browser dabei ein fremdes Bild lädt, ist unklar | `:464` gelesen, stimmt. Nicht ausgeführt |
| SEC-66 | 3 | `58-werkzeugleiste.js:439`, `59-lernpfad.js:483`, `59-lp-suchen.js:43,44` | niedrig | Ids in Selektoren (Ergänzung zu SEC-06) | nicht nachgeprüft |
| SEC-67 | 3 | `59-lp-export.js:326-335,430-435`, `59-lernpfad.js:17-22` | niedrig | Rekursion über Lernpfad-Daten ohne Tiefengrenze | nicht nachgeprüft |
| SEC-68 | 3 | `57-bausteine.js:343-346` | niedrig | Bausteine-Fenster öffnet sich im Modus «Lernende» und zeigt Vorschautext von Lehrperson-Bausteinen (gehört zur Frage von SEC-41, SEC-87) | Zitat gelesen, stimmt |

Paket 3 (25 Dateien, darunter die Lernpfad-Nachbarn von SEC-03) meldet: Export nach Word und PowerPoint enthält keinen aktiven Inhalt, der PDF-Weg und die Suche sind ohne Befund, das Dossier-CSS wird gefiltert. Zwei Hinweise daraus gehen als Kandidaten an die Priorisierung, beide **nicht nachgeprüft**: Lernpfad-Bilder zeigen nach «Projektdatei öffnen» vermutlich ins Leere (SONST-61), und die Seitenvorlage «Lösung · Anhang» wird im Modus «Lernende» und im Export nicht ausgeblendet (SONST-62, gehört zur Frage von SEC-41).

Gemeinsamer Vorschlag aller vier Prüfer (IDEE-21, IDEE-61, IDEE-81): **eine zentrale Eingangsprüfung** für fremde Dokumente nach `LW.migriere` (Ids nach `^[\w-]{1,64}$` ohne Prototyp-Namen, `sprache` gegen das PPTX-Muster, `format`/`raender` als endliche Zahlen in Grenzen, `block.vorlage` nur auf eigene Vorlagen, `vorlagen[*].schrift` gefiltert, Listenlängen begrenzt). Sie schlösse SEC-06, 21 bis 26, 45, 49 bis 51, 61 bis 63, 66, 81 bis 83, 85 und 89 an einer Stelle. Dazu ein Test «feindliche Projektdatei» in Etappe 4 (IDEE-23, IDEE-82).

Abdeckung nach dem zweiten Durchgang: Pakete 1 und 2 melden alle 51 Dateien als ganz gelesen, Paket 3 24 von 25 und Paket 4 19 von 20 (je eine Datentabelle teilweise). Die 40 Dateien, die #4 nur teilweise gelesen hat, bleiben teilweise gelesen.

## 5. Hinweise von B aus Ü3a (Issue #7), von A eingeordnet

| Hinweis von B | Ergebnis |
|---|---|
| `SONST-05`: `71-referent.js:142` setzt `lt.innerHTML = info.html` ungesäubert | **Von A nicht bestätigt (gelesen):** `info.html` kommt aus `LW.notizen.loesungen` (`70-notizen.js:32-45`), das `LW.kasten.teile` aufruft. Dort läuft die Lösung durch `rein()` (`59-kasten.js:24-25`, `:71`), das `LW.saeubern` aufruft. #4 hatte die Stelle nicht eigens genannt |
| `ARCH-07`: vier verschiedene Bereiniger | Deckt sich mit SEC-03 (Sperrliste im Lernpfad-Zeichner gegen Positivliste `LW.saeubern`). Die übrigen zwei von A nicht geprüft |
| `ARCH-03`: `/Users/davidbasic/…` im Produktivcode | Deckt sich mit SEC-12 und Baseline 10 |
| `SONST-03`: `H.liesSync` blockiert | Von #16 bestätigt (PERF-13, gelesen). Dauer nicht gemessen |
| `BUG-20`: Schriften je Seite neu als Base64 | Von #16 teilweise bestätigt (PERF-14): Schrift-Base64 ist zwischengespeichert, das SVG samt Schrift wird je Seite neu kodiert |
| `ARCH-04`: vier `MutationObserver` auf `#lw-seiten` | Von #16 bestätigt (PERF-07) |
| `BUG-25`: DOM-Neubau bei jedem Tastendruck | Von #16 abgewandelt bestätigt (PERF-05): je Auswahländerung und je `doc-geaendert`, nicht je Zeichen |
| `ARCH-09`: `LW.faehigkeit` pollt alle 1,5 s | **Von #16 verworfen, von A gelesen:** höchstens 15 Versuche zu 100 ms, einmal je Fähigkeit, Ergebnis gemerkt (`00-kern.js:724-740`) |

## 6. Was mir ausserdem aufgefallen ist

- `SONST` (#4, SONST-01): Die Projektdatei erlaubt als Medientyp nur PNG, JPEG, Video und Audio (`34-fassungen.js:278`), Lernpfad-Symbole sind SVG. Möglicher Verlust beim Speichern und Zurückladen. Nicht nachgeprüft, Kandidat für `BUG-`, an B und C.
- `SONST` (#16): Sechs Bibliotheken liegen als «Datei neben der Seite». Ob das Artefakt sie ausliefert, ist unklar. Fehlen sie, fallen Word, PowerPoint, Diagramme, Formeln und PDF-Vorschau aus. Deckt sich mit `BUG-03` von B (Mermaid fehlt).
- `SONST` (A): Die Messskripte unter `docs/etappe-1-messung/` haben die Adresse fest eingebaut und keinen Exit-Code (TEST-03). Sie sind Messwerkzeuge, keine Tests.
- `SONST` (A): Zwei Subagenten schlossen ihren Bericht mit einem Abschnitt «zum Speichern in die Notizen». A hat nichts davon gespeichert.
- `IDEE` (#16, IDEE-07): Messhaken im Programm und ein Menüpunkt «Leistungsbericht». Das würde das Hauptproblem dieser Prüfung lösen: Gemessen wird bisher nur im Container, nie auf dem Mac des Auftraggebers.
- `IDEE` (#16, IDEE-08): Testdokumente für Etappe 4: ein Dossier mit rund 10 000 freien Rahmen und ein Textdokument mit 100 Seiten.
- `IDEE` (#5): Die Tests des privaten Repos beschaffen, bevor neue geschrieben werden.
- Alle weiteren `IDEE-` und `SONST-` stehen in den Rohberichten (#4 Abschnitte 4 und 5, #5 Abschnitte 7 und 8, #16 Abschnitte 4 und 5).

## 7. Was ich nicht geprüft habe

- **36 der 58 Funde der ersten Welle und 19 der 34 Funde des zweiten Sicherheitsdurchgangs hat A nicht nachgeprüft.** Sie sind Befund des Subagenten. Bei den nachgeprüften hat A meist nur das Code-Zitat gelesen, nicht die behauptete Folge nachgestellt.
- **Abdeckung der Subagenten** (deren eigene Angabe): #4 hat rund 100 der 153 JS-Dateien nie geöffnet, nur mit Mustern abgesucht. #5 hat fünf JS-Dateien ganz gelesen, rund 25 in Teilen, den Rest nur über Suchtreffer. #16 hat acht JS-Dateien ganz gelesen, rund 40 in Teilen, die Export- und Importmodule ausser Lernpfad gar nicht. Der «Gesamtcheck über den ganzen Code» ist damit für keine der drei Dimensionen zeilenweise erfüllt.
- **Kein Sicherheitsfund wurde im Browser nachgestellt.** Weder die Randlücken in SEC-03 noch SEC-04, SEC-05, SEC-06.
- **Nichts auf dem Gerät des Auftraggebers:** installierte App, Grafikkarte, `window.claude`, Vault, Claude-Hilfen, Konto-Speicher.
- **Kein grosses Dokument:** PERF-06, 07, 09, 10, 11, 12 und die Import- und Exportfunde PERF-13, PERF-14 sind nicht gemessen. Es gibt kein Testmaterial im Repo.
- **Die CVE zu JSZip 3.7.1** (SEC-02) stammt aus dem Wissen des Subagenten und ist nicht nachgeschlagen.
- **Leserechte der Subagenten waren nicht technisch erzwungen.** Für #4, #5 und #16 gab es keine geladenen Agenten-Dateien, das Leseverbot stand im Auftrag. `git status` zeigte nach jedem Lauf keine fremde Änderung (gemessen). #4 hat entgegen dem Auftrag ein Gedächtnis-Werkzeug lesend aufgerufen.

## 8. Was ich für unklar halte

- Ob die Glas-Bewegung auf dem Mac des Auftraggebers die erlebte Langsamkeit erklärt. Schnelltest für ihn: «Ruhiger Modus» und «Deckende Flächen» im Hilfe-Menü, oder «Bewegung reduzieren» in macOS.
- Die Langsamkeit erlebt der Auftraggeber «bei Lernpfaddossiers mit mehreren Seiten z.b. oder bei grösseren html». Für beides ist die Ursache im Testbrowser gemessen (PERF-20, PERF-21, Abschnitte 2.1 und 2.2). Auf dem Mac des Auftraggebers ist nichts gemessen.
- Ob `F.verteile` wirklich früh abbricht, wenn die folgenden Rahmen unverändert bleiben (es gibt `opt.ab` und Zeitscheiben, **gelesen**), und warum es im Test trotzdem so teuer ist.
- Ob die Laufzeit des Artefakts die Seite abschottet und was `full-access` genau erlaubt (SEC-01).
- Ob die Tests des privaten Repos gegen `ziel/src` laufen (Abschnitt 3).
- Ob die Ablehnung der Art `htmldossier` beim Laden der Projektdatei gewollt ist (TEST-13).
- Ob eine unlesbare Bausteine-Sammlung beim nächsten Speichern wirklich überschrieben wird (TEST-17).
