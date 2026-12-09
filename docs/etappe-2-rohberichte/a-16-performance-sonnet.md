# Prüfbericht #16 (Performance), Etappe 2, Welle 1

Branch `claude/quirky-cannon-tbkewm`. Ich habe nur gelesen (Read, Grep, Glob) und nichts geändert. **gelesen** heisst: von mir im Code gesehen. **vermutet** heisst: aus dem Code geschlossen, nicht belegt. **gemessen** kann ich nichts melden. Die Zahlen aus der Nachmessung (16 und 22 Bilder/s, 77 ms je Zeichen) habe ich von der Leitung übernommen und nicht selbst erhoben.

## 0. Kurzfassung

1. Die Baseline hat die Dimensionen nicht erfasst, in denen dieses Programm teuer werden kann.
   - Sie lief im Ruhemodus (03-glas.js:27). Sie hat nur ein 10-seitiges Textdokument mit rund 1 500 Elementen gemessen.
   - Getippt wurde mit 0 bis 30 ms Abstand (ablauf2.js:22, ablauf3.js:24, glas.js:25). Alle entprellten Hörer (60 bis 400 ms) laufen dabei nur einmal am Ende. Ein Mensch tippt mit 150 bis 250 ms Abstand, dann feuern sie bei jedem Anschlag.
   - Das Programm kennt Dokumente mit rund 14 000 freien Textrahmen (Kommentar 10-editor.js:641, «Dossier LS 1.05 (Frei gestalten)»). Solche Dokumente wurden nie gemessen.
2. Der Code ist stellenweise schon sorgfältig optimiert: Zeitscheiben, `content-visibility`, Teil-Speichern, Merkzettel für `LW.block`. Die Kosten sitzen an anderen Stellen:
   - **dauernde Bewegung hinter Glas** (PERF-01 bis PERF-04),
   - **Arbeit, die mit der Dokumentgrösse wächst** (PERF-06, PERF-07, PERF-09 bis PERF-11),
   - **ein grosser synchroner Block beim ersten Öffnen** (PERF-08).
3. Zwei Hinweise von Orchestrator B stimmen nicht oder nur halb: `LW.faehigkeit` pollt nicht dauernd, und die Schrift-Base64 im PDF-Weg sind je Familie zwischengespeichert. Details in Abschnitt 4.

## 1. Befunde

Format: ID, Ort, Schwere, Beleg, Wirkung für die Nutzerin, Stand. Danach «Messung» (womit die Leitung bestätigt oder widerlegt) und «Vorschlag».

### PERF-01 Hintergrund bewegt sich dauernd hinter allen Glasflächen
- **Ort:** `ziel/src/css/05-glas.css:7-19, 21`; `ziel/src/js/03-glas.js:123-127`
- **Schwere:** hoch
- **Beleg:** «`#lw-raum i{… animation:lw-wandern 70s ease-in-out infinite alternate}`». Es gibt sechs Scheiben, vier davon 64vmax gross, zwei 30 bis 34vmax.
  - Pausiert wird erst mit `body.lw-still` nach 60 s ohne Eingabe (03-glas.js:124-127). Beim Arbeiten läuft die Bewegung also durchgehend.
  - Die Scheiben liegen unter 6 bis 8 Flächen mit `backdrop-filter` (siehe PERF-02). Jede dieser Flächen muss bei jedem Bild die Unschärfe neu rechnen, weil sich ihr Hintergrund bewegt. Das Tippen selbst ist dafür nicht nötig.
  - Die `transform`-Animation selbst läuft auf dem Compositor. Der Aufwand entsteht durch die Filter darüber.
- **Wirkung:** Alles wirkt zäh: Scrollen, Tippen, Mausbewegung, Dialoge. Das gilt besonders im Vollbild und auf grossen Bildschirmen. Tests sehen es nie, weil der Ruhemodus es abschaltet.
- **Stand:** Code **gelesen**. Wirkung **vermutet**. Die Nachmessung der Leitung (Bibliothek rund 16, Editor rund 22 Bilder/s) spricht dafür. Sie lief aber ohne GPU und mit 4-facher Drosselung. Dort wird Backdrop-Blur auf der CPU gerechnet und überschätzt die Kosten auf einem Mac stark.
- **Messung (gleiche Sitzung, gleiche Maschine, Zähler wie in `glas.js`):**
  - (a) `?glas=voll`
  - (b) wie (a), dazu `document.body.classList.add('lw-still')`. Das isoliert die Animation.
  - (c) wie (a), dazu `LW.glas.setzeDeckend(true)`. Das nimmt alle Backdrop-Filter weg.
  - (d) `html.lw-ruhig`
  - Messwerte: Bilder/s und Hauptthread-Zeit je Bild, in Bibliothek und Editor. Zusätzlich ein Trace mit Raster- und GPU-Zeit. Wenn (b) und (c) die Bilder/s annähernd auf (d) heben, ist PERF-01 bestätigt.
  - Echte Aussage nur auf dem Mac der Nutzerin, siehe Frage 4 in Abschnitt 3.
- **Vorschlag (IDEE-01, IDEE-02):** Bewegung beim Tippen und Scrollen anhalten statt erst nach 60 s. Den «Ruhigen Modus» aus dem versteckten ?-Menü (16-rahmen.js:623-625) sichtbar machen. Kosten: Der Hintergrund steht beim Arbeiten still. Das ist ein kleiner Verlust an «Lebendigkeit», aber keiner an Funktion.

### PERF-02 SVG-Lichtbrechung im Backdrop-Filter, dazu Neuaufbau der Karte bei Grössenänderung
- **Ort:** `ziel/src/js/03-glas.js:167-220`; `ziel/src/rest/20-geruest.html:61, 80, 83, 96, 115, 123, 134, 135` (`data-brechung`); `05-glas.css:33-36, 49-53, 142`; `74-schreibhilfen.css:17`
- **Schwere:** hoch (wie PERF-01, nicht getrennt bewertbar)
- **Beleg:**
  - In Chrome und Chromium-Apps (`G.kannBrechen`: `!!window.chrome`) ersetzt `G.brechung` den CSS-Filter durch `url(#lw-linseN) blur(9px) saturate(180%) brightness(.78)`. Das ist eine SVG-Verschiebungskarte (`feImage` + `feDisplacementMap`).
  - Betroffen sind im Editor Kopf, Band, Seitenleiste, rechtes Panel und Zoomleiste. In der Bibliothek ist es die ganzflächige `.lw-platte` (80), im Funktionsverzeichnis und im Export die Platten 134 und 135, solange sie sichtbar sind. Die Statuszeile und das Lineal haben einfachen `blur(14px)`.
  - Die Bibliothek hat damit eine einzige, fast bildschirmgrosse Fläche mit SVG-Filter über einem bewegten Hintergrund. Das passt zum «16 Bilder/s» in der Bibliothek.
  - Bei jeder Änderung der Grösse um mehr als 16 px (Fenster, Seitenleiste ziehen) baut `baue()` die Karte neu. Es läuft eine JS-Schleife über `w*0.5 × h*0.5` Pixel mit `Math.hypot`, danach `toDataURL` und neues Dekodieren (`03-glas.js:169-182, 204-209`). Das ist je 90 ms entprellt (:215).
- **Wirkung:** Ziehen der Seitenleiste und Verändern der Fenstergrösse ruckeln. Die Bibliothek ist dauerhaft schwer.
- **Stand:** gelesen. Wirkung vermutet.
- **Messung:** wie PERF-01, aber (c) bzw. `LW.glas.setzeDeckend(true)` entscheidet. Für den Kartenbau: `performance.now()` um `baue()`, eine Sekunde Seitenleiste ziehen. Messwert: Summe der `baue`-Dauer und Zahl der Aufrufe.
- **Vorschlag:** Nur gewöhnlichen `blur` benutzen oder die Brechung ausschliesslich bei kleinen Flächen. Kosten: Die geschliffene Glaskante verliert an Wirkung. Das ist ein bewusstes Designmerkmal, daher mit der Nutzerin klären.

### PERF-03 Mauslicht setzt vererbte Variablen auf der Platte, die das ganze Dokument enthält
- **Ort:** `ziel/src/js/03-glas.js:83-114`; `ziel/src/css/00-werte.css:15-19`; `ziel/src/rest/20-geruest.html:111`
- **Schwere:** mittel (hoch bei grossen Dossiers)
- **Beleg:**
  - Bei jedem `pointermove` startet eine rAF-Schleife `leuchte()`. Sie setzt `--lx` und `--ly` auf allen `.lw-glas` mit Abstand unter 220 px.
  - Die Variablen sind bewusst nicht registriert (00-werte.css:16-17, «bleiben unregistriert») und werden daher vererbt.
  - `<div class="lw-ed-mitte lw-glas lw-glas--tisch">` (20-geruest.html:111) enthält `#lw-seiten`. Liegt die Maus über dem Blatt, ist `fern` immer falsch. Dann wird `--lx/--ly` bei jedem Bild auf dem Vorfahren aller Seiten gesetzt.
  - Der Kommentar in 00-werte.css:15-17 (D9) und 03-glas.js:91-92 (D10) zeigen, dass die Autoren genau dieses Problem für Kinder kennen. Für die Dokumentplatte gilt die Ausnahme nicht.
  - Dazu läuft die Schleife nach dem Stillstand der Maus noch rund 50 Bilder weiter (`traege .12`, abgebrochen bei unter 0,6 px). Je Bild: `querySelectorAll('.lw-glas')` und `getBoundingClientRect` auf allen Platten.
- **Wirkung:** Mausbewegung über dem Dokument kostet in grossen Dokumenten spürbar. Die Kosten wachsen mit der Elementzahl. Kleine Dokumente merken wenig.
- **Stand:** Code gelesen. Dass Blink den Stil der Nachkommen neu rechnet, ist **vermutet**.
- **Messung:** Chrome-Trace oder CDP `Performance.getMetrics` (`RecalcStyleCount`, `RecalcStyleDuration`) vor und nach 2 s Maus-Zickzack über dem Blatt. Vergleich: 10-Seiten-Text gegen ein Dokument mit mehr als 10 000 Elementen. Dazu A/B mit `LW.glas`-Aufruf `document.querySelector('.lw-ed-mitte').classList.remove('lw-glas')` (nur für den Test).
- **Vorschlag:** `.lw-ed-mitte` von der Lichtschleife ausnehmen (hat nur `contain:paint`, kein Backdrop). Kosten: keine sichtbare, die Platte hat keine Kante mit Licht, denn `::after` wirkt auf ihr nur am Rand.

### PERF-04 Jeder Dialog filtert die ganze App
- **Ort:** `ziel/src/css/05-glas.css:194-195`; `ziel/src/js/02-ui.js:56, 59-70, 394`
- **Schwere:** mittel
- **Beleg:** `body.lw-vorn #lw-app{transform:scale(.94);filter:brightness(.6)}` mit 450 ms Übergang auf `transform` und `filter`. Jeder `ui.dialog` ruft `vorn('dialog', true)`.
- **Wirkung:** Beim Öffnen eines Dialogs wird die gesamte Oberfläche samt allen Backdrop-Flächen und dem Dokument über 450 ms als gefilterte Ebene neu gezeichnet. Dialoge öffnen sich ruckelig, besonders bei laufendem Hintergrund (PERF-01).
- **Stand:** gelesen. Wirkung vermutet.
- **Messung:** Bilder/s während «Neues Dokument» oder «Export» öffnet (rAF-Zähler 600 ms), mit `?glas=voll` gegen `html.lw-ruhig`.
- **Vorschlag:** Nur `opacity`/Abdunklung über eine Schleier-Ebene statt `filter` auf `#lw-app`. Kosten: Der «räumliche Rückzug» (94 % Grösse) entfällt oder wird nur noch als `transform` gemacht.

### PERF-05 Auswahl und Tippen lösen einen breiten Hörer-Fächer aus (und in der Baseline nicht gemessen)
- **Ort (Auswahl):** `10-editor.js:1160-1166` (80 ms nach `selectionchange` `LW.melde('auswahl')`). Hörer für `auswahl` unter anderem: `14d-band-zeichner.js:831-833` (60 ms, dann `aktualisiere` :664-694 für alle Band-Knöpfe), `19b-statusleiste.js:224-226`, `16-rahmen.js:707`, `16b-schnellzugriff.js:239-241`, `17-panel.js:625` (`planePanel` und nach 150 ms `zeigeSchwebe`), `17b-bereiche.js:349`, `33-zaehlen.js:118`, `58-werkzeugleiste.js:732-738`, `60-absatzmarken.js:689`, `79-lineal.js:362`, `13d-ketten.js:151`.
- **Ort (Tippen):** `10-editor.js:1003` (`LW.melde('tippt')`). Hörer: `12b-autofit.js:157`, `13i-anker.js:383`, `16-rahmen.js:599`, `17-panel.js:629`, `33-zaehlen.js:117`, `38-barrierefrei.js:298`, `60-absatzmarken.js:689`, `80-pruefregeln.js:584`, `98-wellen.js:292`.
- **Schwere:** mittel bis hoch
- **Beleg:**
  - `E.auswahl()` (10-editor.js:366-392) wird von mehreren dieser Hörer jeweils neu gerechnet. Es läuft über alle Kinder des Rahmens (`intersectsNode`) und bildet bei Markierung `r.toString()`. Es gibt keinen Zwischenspeicher je Ereignis.
  - Der Band-Aktualisierer ruft je Knopf `grundVon(t)` und `ged()` auf, das sind mehr als 100 sichtbare Schaltflächen laut Baseline (117).
  - Fest verdrahtet: `19b-statusleiste.js:29-76, 211-219` baut bei jedem `auswahl` und `doc-geaendert` die Ansichtsknöpfe neu (`ansichtBox.textContent = ''`, dann neue `button` mit Symbol und Hörer). `16-rahmen.js:604-616` setzt `s.textContent = t` auch bei gleichem Text. `16-rahmen.js:597` ruft bei jedem `doc-geaendert` `zeichnePfad()` auf, und das baut den Pfad im Kopf neu (:90-114), obwohl der Kommentar «die Knöpfe bleiben stehen» etwas anderes behauptet.
  - Jede dieser DOM-Änderungen liegt ausserhalb von `#lw-seiten`. Der MutationObserver auf `document.body` (03-glas.js:367-373) plant deshalb nach 60 ms `G.pflege()` (03-glas.js:224-232). Das ist `document.querySelectorAll(GLEIT)` über die ganze Seite plus `.lw-glas[data-brechung]`.
- **Wirkung:** Bei menschlichem Tempo (Anschlag alle 150 bis 250 ms) kommt nach jedem Anschlag das ganze Paket: Band neu bewerten, Status neu bauen, DOM neu absuchen, Panel neu zeichnen. Die Baseline-Zeit (1,7 bis 6,2 ms je Zeichen) erfasst das nicht, weil die Entprellung bei 0 bis 30 ms Abstand alles zusammenfasst. Ein Namensschild-Hover auf einem neu gebauten Knopf geht ausserdem verloren.
- **Stand:** gelesen. Grössenordnung vermutet.
- **Messung:** Playwright `keyboard.type(text, { delay: 200 })` in (a) 10-Seiten-Textdokument, (b) grossem Dokument. PerformanceObserver für `longtask` und `event` (INP), dazu CPU-Profil. Messwerte: Gesamtzeit der Hörer je Anschlag (Aufschlüsselung nach 14d, 19b, 17-panel, 03-glas) und `MutationObserver`-Records je Anschlag. Vergleich mit `delay: 0` zeigt die Lücke der Baseline.
- **Vorschlag (IDEE-03):** `E.auswahl()` je Tick zwischenspeichern. Statusknöpfe einmal bauen und nur Attribute setzen. Textinhalt nur schreiben, wenn er sich ändert. `G.pflege` nur bei Mutationen mit relevanten Knoten.

### PERF-06 Mehrere Vollscans des DOM bei jeder Auswahländerung und jedem Tastendruck
- **Ort und Beleg (alle gelesen):**
  - `13i-anker.js:224-225` (je `tippt` im rAF und je `doc-geaendert`): `document.querySelector('#lw-seiten p[data-anker]')`. Der Kommentar «ohne Anker kostet das nichts» stimmt nicht, denn eine Suche ohne Treffer muss alles durchsuchen.
  - `10-editor.js:1162` (je `selectionchange`): `b.querySelector('.lw-fest.ist-gewaehlt')` mit `b = #lw-seiten`, im Regelfall ohne Treffer.
  - `10d-fluss.js:322` (je `selectionchange`): `document.querySelector('#lw-seiten .lw-fortsetzung')`, im Regelfall ohne Treffer.
  - `13d-ketten.js:99, 133, 151-153` (je `selectionchange` im rAF): `querySelector('#lw-seiten .lw-kette-lage')` oder `raeume()` mit `querySelectorAll`.
  - `03-glas.js:224-232` (siehe PERF-05).
- **Schwere:** niedrig bei kleinen Dokumenten, mittel bis hoch bei Dossiers
- **Wirkung:** Pro Anschlag sind es vier bis fünf Vollscans. Bei 1 500 Elementen sind sie unmessbar. Bei 50 000 bis 100 000 Elementen (siehe Frage zur Dokumentart) wären es einige Millisekunden je Scan, also im Bereich von 10 bis 50 ms je Anschlag. Die Grössenordnung ist **vermutet**.
- **Messung:** `document.querySelectorAll('*').length` im Testdokument, dann CPU-Profil über Tippen mit `delay: 200`. Messwert: Zeit in `querySelector`/`querySelectorAll` je Anschlag (selbst gerechnet aus dem Profil).
- **Vorschlag:** Marker-Zähler statt Suche (zum Beispiel ein Modul-Flag, das beim Setzen und Entfernen der Klasse nachgeführt wird). Kosten: keine Funktionseinbusse.

### PERF-07 Drei gleiche MutationObserver auf `#lw-seiten`, Hilfslinien doppelt, und `LW.seite` ist linear
- **Ort:** `72-uebergaenge.js:149-151`, `73-animationen.js:238-240`, `77-aufnahme.js:384-386` (je `childList + subtree`, 40 ms, dann `markiere()` über alle Seiten); `33-zaehlen.js:47-48` (vierter Beobachter mit `characterData`, `attributes`); `13g-hilfslinien.js:152-175`; `00-kern.js:260-264`
- **Schwere:** mittel
- **Beleg:**
  - Jedes `markiere()` macht `querySelectorAll('.lw-seite[data-seite]')`, je Seite `LW.seite(id)` (linearer Lauf über alle Seiten, also O(Seiten²)) und `sEl.querySelector(':scope > …')`. Das ist dreimal fast identisch, ausgelöst von Mutationen (jede Seitenneuzeichnung, Enter, Formatänderung) und zusätzlich von `doc-geaendert`.
  - `13g-hilfslinien.js:175` ruft für `doc-geaendert`, `zoom` und weitere Ereignisse `H.zeichne()` sofort und zusätzlich per rAF (`plane()`) auf. `H.zeichne()` macht je Seite eine `:scope >`-Suche und entfernt und legt Beigaben neu an (`childList`-Mutationen, die die Beobachter oben wieder wecken).
  - Zu B: Der Hinweis «vier MutationObserver mit subtree auf #lw-seiten» stimmt (72, 73, 77, 33). Dazu kommt der Beobachter auf `document.body` (03-glas.js:367). `10c-ferne-seiten.js:30-36` und `11b-bogen.js:172` beobachten nur direkte Kinder und sind billig.
- **Wirkung:** Je Änderung und je Zoombild mehrere Durchläufe über alle Seiten. Bei 10 Seiten nicht spürbar.
- **Stand:** gelesen. Wirkung vermutet.
- **Messung:** Zahl der `markiere`- und `H.zeichne`-Aufrufe je Tippschritt und je Zoomgleiten (Zähler per `evaluate`), Zeit je Aufruf bei 10, 100 und 300 Seiten.
- **Vorschlag (IDEE-04):** Ein gemeinsamer Beobachter. Marken nur auf `doc-geaendert` mit `seitenIds`. Eine Map `id → Seite` statt `LW.seite`.

### PERF-08 Erste Rechtschreibprüfung blockiert den Hauptthread
- **Ort:** `98-wellen.js:9-12, 93-112, 291-301`; `89-sprache-rechtschreibung.js:21-43`; `87-sprache-daten.js` (3,04 MB)
- **Schwere:** hoch (unklar, wie lange)
- **Beleg:**
  - Standard ist an: `LW.ablage.gemerkt('wellen', true) !== false`. Bei `doc-geladen` wird `plane(300)` aufgerufen und `lauf()` ruft `lade()` über `requestIdleCallback` (Frist 1,5 s).
  - `ladeRechtschreibung` macht synchron: `atob` des WASM, Schleife `charCodeAt` über alle Bytes, WASM kompilieren (`await Hunspell(...)`), `M.FS.writeFile` mit dem rund 3 MB grossen `.dic`, `_Hunspell_create` (parst das ganze Wörterbuch auf dem Hauptthread).
  - Das passiert beim ersten Öffnen eines Dokuments im Editor, also kurz bevor die Nutzerin zu tippen beginnt. Die Dauer wird schon erfasst: `SP.ladezeitRechtschreibung` (89:37).
- **Wirkung:** Eine einmalige Pause (Hängen) kurz nach dem ersten Öffnen eines Dokuments. Die Länge ist **unklar** (Schätzung 0,3 bis 2 s, nicht belegt).
- **Stand:** gelesen. Dauer nicht bekannt.
- **Messung:** In einer frischen Sitzung ein Dokument öffnen, 3 s warten, `LW.sprache.ladezeitRechtschreibung` lesen. Dazu Long Tasks im selben Zeitraum. Gleiches mit 4-facher Drosselung. Vergleich mit `LW.ablage.merke('wellen', false)` vorab.
- **Vorschlag (IDEE-05):** WASM und Wörterbuch in einem Worker laden oder erst bei der ersten längeren Schreibpause. Das Wörterbuch kann wie die Bibliotheken als `text/plain`-Skript liegen (spart auch beim Start, siehe PERF-15). Kosten: keine, ausser kurzer Verzögerung der ersten Wellenlinien.

### PERF-09 Speichern, Laden und Fassungen sind O(Dokument) auf dem Hauptthread
- **Ort:** `04-ablage.js:67-77, 116-124, 127-206, 274-290, 404-451, 489-521`; `16-rahmen.js:592-596`
- **Schwere:** hoch bei Dossiers, niedrig bei kleinen Dokumenten
- **Beleg:**
  - Autospeichern läuft 1,5 s nach der letzten Änderung. `teileNachSeiten` → `einheiten` macht `JSON.stringify` je Seite und je Story-Block. `groesse(x)` macht für jede Einheit nochmals `new Blob([JSON.stringify(s)]).size`. `fingerabdruck` läuft Zeichen für Zeichen über jeden Teil (:116-124). Die Wiederverwendung (`fpMerke`) spart nur das Schreiben, nicht das Rechnen.
  - `A.laden` macht für jeden Teil `fingerabdruck`, dann `JSON.parse`, `LW.migriere`, später `E.zeichne` für alle Seiten.
  - `A.fassungSpeichern` (höchstens alle 10 Minuten, 16-rahmen.js:577) macht `JSON.stringify(doc)` plus `teile(text)` mit einer `Blob`-Prüfschleife (:67-77).
  - Das Format-Kommentar (10-editor.js:641) nennt ein Dossier mit 14 297 freien Textrahmen. Es gibt keine Messung mit so einem Dokument.
- **Wirkung:** Nach jeder Pause im Tippen kann das Programm für Hundert Millisekunden bis Sekunden stehen. Ob es so ist, hängt von der Dokumentgrösse ab.
- **Stand:** gelesen. Skalierung vermutet.
- **Messung:** `performance.now()` um `LW.ablage.speichern(LW.zustand.doc)` und Long Task nach einem Tippschritt, für 10 Seiten, 100 Seiten und ein synthetisches Dossier mit 10 000 freien Rahmen (Doc-Objekt per `LW.neuesDokument` und Schleife erzeugen). `LW.ablage.stat` zeigt Teile gesamt gegen geschrieben. Messwert: Hauptthread-Zeit je Speichern (unabhängig von der Schreibzeit der Ablage).
- **Vorschlag (IDEE-06):** Nur geänderte Einheiten stringifizieren und hashen (die Seiten-IDs aus `doc-geaendert` stehen bereit). Rechnen im Leerlauf. Kosten: Mehraufwand im Code, kein Funktionsverlust.

### PERF-10 `LW.aendern` bildet vor und nach jeder Änderung ein Abbild des Dokuments
- **Ort:** `00-kern.js:350-361, 365-376, 484-565`; `96-kommentare.js:173-187`
- **Schwere:** mittel
- **Beleg:**
  - `aufnahme(doc, opt.seiten)` stringifiziert den Kopf (alle Felder ausser Seiten und Stories) und je Seite. Ohne `opt.seiten` sind es alle Seiten, zweimal (vor und nach). Mit `opt.seiten` sind es nur diese Seiten, aber alle Stories, die auf ihnen einen Rahmen haben, vollständig und je Block (`storyAbbild`).
  - Bei Textfluss (Standard bei neuen Dokumenten, 16-rahmen.js:311) hängt der ganze Fliesstext in einer Story. Jeder Tippschritt (alle 400 ms) stringifiziert dann den ganzen Text des Dokuments zweimal.
  - Der Wrapper in 96-kommentare.js ruft zusätzlich `blockIds(dd)` über alle Blöcke und `raeumeKopien`, bei Änderungen ohne `seiten` also noch einmal O(Dokument).
  - Gezählt: 201 Treffer von `LW.aendern(` in 70 Dateien.
- **Wirkung:** Skaliert mit der Textmenge. Baseline: 3,6 ms (Ende) bis 6,2 ms (Anfang) je Zeichen bei 10 Seiten. Rückgängig 165 ms bei 10 Seiten. Wie es bei 100 Seiten ist, ist unbekannt.
- **Stand:** gelesen. Skalierung vermutet.
- **Messung:** `LW.aendern` per `performance.mark` einhüllen, Tippschritt und Formatbefehl bei 10, 50, 100, 200 Seiten (Textfluss an). Messwert: Zeit in `aufnahme` je Aufruf.
- **Vorschlag:** Abbild für Stories je Block nur für die tatsächlich geänderten Blöcke (die Block-IDs aus der DOM-Änderung sind bekannt). Kosten: Eingriff in den Rückgängig-Kern, deshalb erst nach Tests (Etappe 4).

### PERF-11 Öffnen zeichnet alle Seiten, jede Kopfänderung zeichnet alle Seiten neu, und `E.rendereSeite` trägt eine Kette von Aufsätzen
- **Ort:** `10-editor.js:266-281, 1176-1186`; `10c-ferne-seiten.js`; `12c-nummerierung.js:153-165`; `11-seiten.js:667-676`; `07-dossier.js:85-141, 526`
- **Schwere:** mittel (hoch bei Dossiers)
- **Beleg:**
  - `E.zeichne` baut alle Seiten (`gezeigt.seiten.forEach(... rendereSeite ...)`). `content-visibility:auto` (10c) wirkt erst danach.
  - `doc-geaendert` mit `d.kopf` oder ohne `seitenIds` führt zu `E.zeichne()` über alle Seiten. Kopf-Felder sind Formatvorlagen, Kommentare, Fussnoten und weitere. In der Seitenleiste verwirft es dazu alle Vorschaubilder (`11-seiten.js:668-669`).
  - `12c-nummerierung.js:164`: Jeder gezeichnete Seitenaufruf ruft `merkeNeu(d)` ohne Vorprüfung. Das läuft über alle Seiten, Rahmen und Blöcke (bei Fluss je Rahmen `S.anteil`). Beim Zeichnen von P Seiten ergibt sich P-mal ein Durchlauf über das ganze Dokument (quadratisch, bei Fluss mit mehr Rahmen eher kubisch). Für 150 Seiten ist das wohl klein, für Word-Importe mit mehreren hundert Seiten (bis 600 vorgesehen, 44-import-word.js:1322) könnte es Sekunden kosten (vermutet).
  - `D.vergiss` bei jedem `doc-geaendert` (07-dossier.js:526) verwirft den Index. `D.stand` rechnet ihn neu (einmal je Ereignis, danach Zwischenspeicher): O(Blöcke), je 400-ms-Tippschritt.
- **Wirkung:** Öffnen und jede Kopfänderung dauern mit der Dokumentgrösse linear bis überlinear.
- **Stand:** gelesen. Grössenordnung vermutet.
- **Messung:** `performance.now()` um `LW.oeffne(id)` bis zum nächsten rAF und um `E.zeichne`, für 10, 100, 300 Seiten und das synthetische Dossier. Messwerte: Zeit, Zahl `merkeNeu`-Aufrufe (Zähler).
- **Vorschlag:** `merkeNeu` nur bei `doc.nummerierungen`. Kopf-Änderungen, die nur Vorlagen betreffen, mit gezieltem Neuzeichnen. Kosten: Prüfen, ob jede Kopfänderung wirklich alle Seiten betrifft.

### PERF-12 Zoom-Gleiten: je Bild Layout und mehrere Hörer
- **Ort:** `10-editor.js:832-848, 881-896`; Hörer von `zoom` unter anderem `13g-hilfslinien.js:175`, `58-werkzeugleiste.js:732`, `60-absatzmarken.js:689`, `79-lineal.js:362`, `98-wellen.js:302`
- **Schwere:** mittel
- **Beleg:** Während der 480 ms setzt `wendeZoomAn` je Bild `b.style.zoom`, liest `fl.scrollHeight` und `fl.clientHeight` (erzwingt Layout), `scrollTo`, und meldet `LW.melde('zoom')`. Darunter ist `H.zeichne` mit Seitendurchlauf (PERF-07).
- **Wirkung:** Zoomknöpfe und Regler ruckeln, besonders bei vielen Seiten. Mit Ruhemodus (`ruhig`) wird gar nicht gegleitet (:884).
- **Stand:** gelesen. Wirkung vermutet.
- **Messung:** rAF-Zähler während `E.zoomGleiten(1.5)` bei 10 Seiten und bei 100 Seiten; `?glas=voll` gegen `lw-ruhig`.
- **Vorschlag:** Beim Gleiten nur `transform: scale` auf dem Behälter und erst am Ende den echten Zoom setzen. Kosten: Kleiner Eingriff in die Zoomlogik.

### PERF-13 HTML-Dossier-Import: alles synchron, eigener Parser, eigenes SHA-256, «Frei gestalten» pro Element mit Stilabfrage
- **Ort:** `48-lp-import.js:1598-1660, 238-268, 1652-1654`; `49-lp-frei.js:413-449, 460-469, 1210-1266`
- **Schwere:** hoch (einmalig je Import)
- **Beleg:**
  - `H.lies` ist nur eine Promise-Hülle (Kommentar 48-lp-import.js:10-11). `H.liesSync` macht die ganze Arbeit am Stück: eigener HTML-Parser, `cssRegeln`, SHA-256 in JS über jedes Bild, `b64Von` für jedes Bild. Wie lange das dauert, hängt von Bildern und Seitenzahl ab (nicht gemessen).
  - «Frei gestalten»: Das HTML wird in einem versteckten iframe gerendert (:427-449) mit zwei TTF-Schriften als Base64-Data-URL (:413-421). Dann wird je Seite gemessen (zwischen den Seiten gibt `warte()` Luft, :1231), je Element mit `getBoundingClientRect` und `getComputedStyle`. `drehungVon` läuft je Element die Elternkette hoch und holt dort jedes Mal `getComputedStyle(...).transform` (:460-469).
  - Danach `LW.ablage.speichern(doc)` (PERF-09) und `LW.oeffne` (PERF-11) in demselben Ablauf.
- **Wirkung:** Der Import eines grossen Dossiers kann Sekunden bis Minuten blockieren. Teilweise gibt der Fortschrittsbalken Rückmeldung, das Fenster bleibt aber zeitweise unbedienbar. Das berührt direkt die Schmerzpunkte «Langsamkeit» und «zu viele Wege zum Einfügen».
- **Stand:** gelesen. Dauer **nicht gemessen** (kein Testmaterial im Repo, Baseline-Abschnitt 5.3).
- **Messung:** Ein echtes Dossier der Nutzerin oder ein synthetisches mit 30 Seiten und 20 Bildern. Messwerte: Gesamtdauer von `LW.lpImport.liesSync` und `LW.lpFrei.uebernimm`, längster Long Task, Spitzenspeicher (`performance.memory`).
- **Vorschlag:** SHA-256 über `crypto.subtle` (asynchron und nativ). Pro Seite im Leerlauf. Kosten: Kommentar 48-lp-import.js:10-11 nennt das bereits als geplant.

### PERF-14 PDF-Weg für Lernpfad: Schriften im SVG pro Seite als Base64, dann erneut als Data-URL
- **Ort:** `59-lp-pdf.js:28-32, 173-182, 186, 206-223`
- **Schwere:** mittel (nur bei Lernpfad-PDF-Export)
- **Beleg:** Die Schrift-Base64 sind je Familienschlüssel zwischengespeichert (`faceCache`, :210-214). Aber jede Seite setzt das ganze `@font-face`-CSS (Inter mal 2 Familien mal 2 Schnitte, Questrial) in ihr SVG und codiert das SVG erneut als Base64-Data-URL (:186). Das ist je Seite mehr als 1 MB Zeichenkette, die kodiert, vom Browser dekodiert und gerendert wird.
- **Wirkung:** PDF-Export von Lernpfaden wird mit der Seitenzahl langsam. Die Baseline (2,5 s für 10 Textseiten) deckt diesen Weg nicht ab.
- **Stand:** gelesen. Dauer nicht gemessen.
- **Messung:** PDF-Export eines Lernpfad-Dossiers mit 20 und 40 Seiten. Messwerte: Zeit je Seite in `bildAusSvg`, Gesamtzeit, Spitzenspeicher.
- **Vorschlag:** Schriften als `FontFace` in das Dokument des Messframes legen statt in jedes SVG. Kosten: gering, aber der Weg ist PDF-Treue-kritisch (Test nötig).

### PERF-15 Start: 7,9 MB Inline-Skript, Wörterbuch im Skript, Schriften doppelt angemeldet, Wartezeit auf die Laufzeit
- **Ort:** `bauen.py` (nicht gelesen); `ziel/src/js/87-sprache-daten.js` (3,04 MB); `01-lib-eingebettet.js:76-96`; `00-kern.js:724-740`; `04-ablage.js:36-56`; `03-ablage-datei.js:151-194`
- **Schwere:** mittel (unklar)
- **Beleg:**
  - Alle 153 JS-Dateien liegen in einem Inline-`<script>`. Die Baseline zeigt im Ruhemodus 3 Long Tasks je Start (längste 200 bis 242 ms) und `load` bei 642 ms. Mit 4-facher Drosselung 1,6 bis 2,7 s. Das Wörterbuch (27 % der Seite) wird mit geparst, obwohl es nur bei der Rechtschreibung gebraucht wird (PERF-08).
  - `01-lib-eingebettet.js:81-93`: Inter wird mit denselben Bytes als zwei bis vier `FontFace`-Objekte angemeldet (Inter und Century Gothic, normal und kursiv) plus Questrial. Das sind `atob` mit Zeichenschleife und mehrfaches Dekodieren beim Start.
  - **Im Artefakt** (nicht in der Baseline gemessen): Die Bibliothek erscheint erst nach `A.bereit`. Dafür wartet der Start auf `claude.use('db')` und `claude.use('user')` (parallel, je bis 12 s), dann auf `claude.use('desktop')` (nacheinander), dann `ersteFrage` und `bereit(D)`. Beim allerersten Start kopiert `uebernahme` das ganze Konto Eintrag für Eintrag in den Ordner (seriell, je ein Lesen aus dem Konto plus ein Schreiben). Das passiert einmal (Marke `_uebernommen.json`) und blockiert `A.bereit`, bis es fertig ist.
  - Zu B «`LW.faehigkeit` pollt alle 1,5 s»: stimmt nicht. Es sind höchstens 15 Versuche à 100 ms je Fähigkeit, danach `null`, und das Ergebnis wird gemerkt (00-kern.js:724-740). Kein Dauerpoll.
- **Wirkung:** Beim Start im Artefakt könnte die Wartezeit auf die Laufzeit überwiegen. Das kann die Baseline nicht zeigen (kein `window.claude`).
- **Stand:** gelesen. Wirkung **unklar**.
- **Messung (headless):** `addInitScript` mit einem `window.claude`-Stub, dessen `use()` nach 0, 1, 3 s antwortet. Messwert: Zeit von Navigation bis `LW.bereit === true`. Dazu Long Tasks beim Start und Zeit in «Evaluate Script» für das Inline-Skript (Trace).
- **Vorschlag:** Wörterbuch als `text/plain`-Skript (wie die Bibliotheken). `FontFace`-Anmeldung nur einmal je Bytes. Kosten: Eingriff in die Baukette.

### PERF-16 Vault-Einlesen (nur gelesen, nicht eingeordnet)
- **Ort:** `31-vault-suche.js:24-25, 286-341`
- **Schwere:** niedrig bis mittel
- **Beleg:** Grenzen 2 MB je Datei, bis 100 000 Dateien. Ein Parallelitätswert `parallel` begrenzt die Lesevorgänge. Geparst wird auf dem Hauptthread. Aktualisierung nur über `mtime` und `size`. Nur auf Klick («Einlesen»), nur in der App.
- **Stand:** teilweise gelesen. Wirkung **unklar**. Auf dem Mac der Nutzerin messbar, hier nicht.

### PERF-17 Absatzmarken, wenn eingeschaltet
- **Ort:** `60-absatzmarken.js:513-541, 625-636, 689-694`
- **Schwere:** niedrig (nur auf Wunsch, Standard aus)
- **Beleg:** Eingeschaltet beobachtet es `documentElement` mit `subtree`, `characterData`, `attributes`, alle `scroll`, `input` und Übergänge (capture) und rendert bei jeder Mutation. Ausgeschaltet kostet es je rAF nur den Abgleich (`abgleich()` ohne Arbeit).
- **Stand:** gelesen, Wirkung vermutet.

### PERF-18 Nummerierung nachführen bei jedem Lesen (nur mit `doc.nummerierungen`)
- **Ort:** `12c-nummerierung.js:173-182`
- **Schwere:** niedrig
- **Beleg:** Nach jedem `syncAusDom` (alle 400 ms Tippen) läuft bei Dokumenten mit eigenen Nummerierungen `zaehlung(doc)` über das ganze Dokument, `LW.nummerierungDom` über alle Seiten und `merkeNeu`. Ohne `doc.nummerierungen` entfällt es.
- **Stand:** gelesen.

### PERF-19 Kleine Leckstelle: Hörer ohne Abmeldung
- **Ort:** `44-import-word.js:1334`
- **Schwere:** niedrig
- **Beleg:** `flussAbwarten` ruft bei jedem Word-Import `LW.an('fluss-fertig', …)` auf. `LW.an` kennt keine Abmeldung (00-kern.js:12), der Hörer bleibt bis zum Neuladen. Der Hörer ist billig (setzt nur `letzt`).

## 2. Hinweise von Orchestrator B, am Code eingeordnet

| Hinweis von B | Ergebnis |
|---|---|
| `48-lp-import.js:1658` `H.liesSync` blockiert | **bestätigt** (gelesen). Die Promise-Hülle ist nur Verpackung, siehe PERF-13. |
| `59-lp-pdf.js` kodiert Schriften je Seite neu als Base64 | **teilweise**. Die Font-Base64 sind je Familienschlüssel gecacht (:210-214). Jede Seite kodiert aber das ganze SVG samt Schriften erneut als Base64 (:186). PERF-14. |
| vier MutationObserver mit subtree auf `#lw-seiten` | **bestätigt**: 72, 73, 77 (identisch) und 33. Dazu `03-glas.js:367` auf `body`. PERF-07. |
| `67b-musteransicht.js` bei jedem Klick | **gelesen, aber billig**: `leiste()` (:140-143) setzt ausserhalb der Musteransicht nur `hidden` und `textContent = ''`. Ich habe nur die ersten Zeilen und die Hörer gelesen. Niedrig. |
| `16-rahmen.js` und `19b-statusleiste.js` bauen bei jedem Tastendruck das DOM neu | **bestätigt in Abwandlung**: nicht je Zeichen, sondern je `auswahl` (80 ms nach jeder Cursor-Bewegung) und je `doc-geaendert`. 19b baut Knöpfe neu, 16-rahmen baut den Pfad im Kopf neu. PERF-05. |
| `LW.faehigkeit` pollt alle 1,5 s | **verworfen** (00-kern.js:724-740): einmaliger Wartevorgang je Fähigkeit, höchstens 1,5 s, kein Dauerpoll. Im Artefakt gilt je Fähigkeit eine Frist von 12 s. PERF-15. |
| 43 Hörer `doc-geaendert`, 50 `doc-geladen`, 30 `start` | Zahlen decken sich mit meiner Liste (47 Zeilen mit `doc-geaendert`, einige mit mehreren Ereignissen). Teuer sind davon gelesen: 10-editor, 13g, 72/73/77, 07-dossier, 96-kommentare, 14d, 19b, 33, 16-rahmen. Die übrigen sind entprellt oder früh beendet. |
| `E.rendereSeite` von sechs Modulen überschrieben | bestätigt. Die teuerste Stelle ist `merkeNeu` in `12c-nummerierung.js:164`. PERF-11. |

## 3. Die drei bis fünf wahrscheinlichsten Ursachen der erlebten Langsamkeit

1. **Dauerhafte Bewegung plus Backdrop-Filter und SVG-Brechung** (PERF-01, PERF-02, PERF-03, PERF-04).
   - Begründung: Die Nachmessung zeigt mit Bewegung 16 und 22 Bilder/s gegen eine Baseline im Ruhemodus. Die Bewegung läuft immer, nur beim Testbrowser nicht. Die Wirkung betrifft alles, was die Nutzerin tut (Scrollen, Tippen, Maus, Dialoge, Bibliothek).
   - Vorbehalt: GPU-lose Umgebung. Der Effekt auf einem Mac ist kleiner, aber nicht null. Entscheidend ist der A/B-Test mit «Ruhiger Modus» und «Deckende Flächen» (Frage 4 unten).
2. **Grosse Dokumente: Arbeit, die mit der Dokumentgrösse wächst** (PERF-06, PERF-07, PERF-09, PERF-10, PERF-11).
   - Begründung: Der Code kennt Dossiers mit rund 14 000 Rahmen. Baseline und Karte messen nur Text. Speichern, Abbild, Neuzeichnen und mehrere Vollscans laufen je Änderung über das ganze Dokument.
   - Vorbehalt: Ohne Messung mit einem solchen Dossier **unklar**, wie schlimm es ist. Für kleine Textdokumente zählt es kaum.
3. **Erste Rechtschreibprüfung** (PERF-08).
   - Begründung: Sie läuft automatisch kurz nach dem ersten Öffnen eines Dokuments und rechnet synchron. Die Dauer ist nicht bekannt, `SP.ladezeitRechtschreibung` liefert sie aber sofort.
4. **Der Fächer bei jeder Cursor-Bewegung und jedem Anschlag** (PERF-05, PERF-06).
   - Begründung: Statuszeile, Pfad, Band, Panel und Beobachter werden bei jedem Anschlag neu bewertet, und die Baseline hat das mit zu schnellem Tippen nicht gesehen.
5. **Import (PERF-13) und Start im Artefakt (PERF-15).**
   - Begründung: Beides ist synchron beziehungsweise wartet auf die Laufzeit, und beides wurde nie gemessen. Der Import betrifft direkt den Schmerzpunkt «Dokumente einfügen und übertragen».

### Fragen an die Nutzerin
1. **Wobei** ist es langsam? Beim Start, beim Öffnen eines Dokuments, beim Tippen (Zeichen erscheint verspätet), beim Scrollen, Zoomen oder Mausbewegen, beim Wechsel Bibliothek und Editor, beim Öffnen von Dialogen, beim Import, beim Export oder nach einer kurzen Tipp-Pause (Speichern)?
2. **Welche Dokumente** bearbeitest du meistens? Textdokumente, Präsentationen oder Lernpfad-Dossiers (importiert, «Frei gestalten»)? Wie viele Seiten ungefähr?
3. **Wo läuft es:** in der installierten Mac-App oder im Browser? Welcher Mac (Chip, Bildschirmgrösse, externer Bildschirm)?
4. **Schnelltest in einer Minute:** Hilfe-Menü (?) → «Ruhiger Modus» einschalten. Wird es merklich schneller? Dann zusätzlich «Deckende Flächen». Welche der beiden Schalter hilft?
5. **Wie lang** ungefähr (Sekunden) und seit wann (nach einem bestimmten Update)?
6. **Hängt es** vor allem in den ersten Sekunden nach dem ersten Öffnen eines Dokuments (siehe PERF-08)?

## 4. Ideen

- **IDEE-01:** Schalter «Bewegung» (Voll, Ruhig, Aus) sichtbar machen und bei niedriger Bildrate automatisch zurückschalten. Kosten: etwas Messcode. Verlust an Funktion: keiner.
- **IDEE-02:** Hintergrund beim Tippen und Scrollen anhalten (Invertierung von `lw-still`). Verlust: beim Arbeiten steht das Licht still.
- **IDEE-03:** `E.auswahl()` einmal je Tick berechnen und allen Hörern geben.
- **IDEE-04:** Ein gemeinsamer `#lw-seiten`-Beobachter und eine Seiten-Map statt dreier Kopien und `LW.seite`.
- **IDEE-05:** Wörterbuch und WASM als `text/plain`-Skript und im Worker laden.
- **IDEE-06:** Autospeichern und Fingerabdruck nur für geänderte Einheiten, im Leerlauf.
- **IDEE-07:** Messhaken im Programm: `performance.mark` an Start, Öffnen, Speichern, Import, Export, dazu ein Menüpunkt «Leistungsbericht», der die letzten Werte zeigt. Das löst das Hauptproblem dieser Prüfung (Messung nur im Container, nicht auf dem Mac der Nutzerin).
- **IDEE-08:** Testdokumente für Etappe 4: ein synthetisches Dossier mit etwa 10 000 freien Rahmen und ein 100-seitiges Textdokument mit Textfluss. Ohne sie bleibt jeder Massstab «nicht schlechter als Baseline» für diese Fälle leer.

## 5. Was mir ausserdem aufgefallen ist

- `docs/etappe-1-baseline.md` Abschnitt 6 verweist auf einen Abschnitt 5.4 («Vergleich mit voller Bewegung»), den es in der Datei noch nicht gibt (die Datei endet bei 5.3). Die Nachmessung ist also noch nicht eingetragen.
- Der Kommentar in `13i-anker.js:225` («ohne Anker kostet das nichts») ist falsch (PERF-06). Der Kommentar in `16-rahmen.js:597` («die Knöpfe bleiben stehen») trifft auf `zeichnePfad` nicht zu (PERF-05).
- `03-glas.js:122-127`: Das Intervall alle 5 s ist billig, aber `lw-still` setzt `animation-play-state:paused` nur auf `#lw-raum i`. Übergänge und Mauslicht laufen weiter.
- `LW.docx`, `mammoth`, `pptxtojson`, `Chart`, `MathJax` und `pdfjs` sind laut Baseline-Abschnitt 8 «Datei neben der Seite». Im Artefakt gibt es diese Dateien vermutlich nicht. Das wäre ein Funktionsproblem (Word, PowerPoint, Diagramme, Formeln) und kein Leistungsproblem. Ich habe es nicht geprüft, melde es für #6 und #17.
- `E.auswahl()` hat 14 Aufrufer ohne gemeinsamen Zwischenspeicher. Das gehört auch zu den Architekturfragen von #7.

## 6. Was ich nicht geprüft habe

**Ganz gelesen:** `ziel/CLAUDE.md`, `docs/antworten-nutzer.md`, `docs/etappe-1-karte.md`, `docs/etappe-1-baseline.md`, `03-glas.js`, `05-glas.css`, `98-wellen.js`, `99-start.js`, `01-lib-eingebettet.js`, `19b-statusleiste.js`, `12b-autofit.js`, `03-ablage-datei.js`, `10c-ferne-seiten.js`.

**Teilweise gelesen (Abschnitte, keine ganzen Dateien):**
- `docs/Vorgehensplan.md` (Grep «PERF-», Abschnitte 5 und 6, Zeile zu #16)
- `docs/etappe-1-karte-dateien.md` (Zeilen 1 bis 120)
- `10-editor.js` (etwa 70 %: 180-380, 380-780, 818-910, 935-1034, 1150-1189)
- `00-kern.js` (1-80, 244-290, 290-580, 700-807)
- `04-ablage.js` (1-300, 400-530)
- `10d-fluss.js` (1-120, 300-670)
- `16-rahmen.js` (90-115, 155-180, 270-320, 560-732)
- `12c-nummerierung.js`, `60-absatzmarken.js`, `13d-ketten.js`, `13i-anker.js`, `13g-hilfslinien.js`, `14d-band-zeichner.js`, `17-panel.js`, `11-seiten.js`, `07-dossier.js`, `33-zaehlen.js`, `49-lp-frei.js`, `48-lp-import.js`, `59-lp-pdf.js`, `89-sprache-rechtschreibung.js`, `88-sprache.js`, `86-sprache-lib.js`, `87-sprache-daten.js` (nur Kopf), `31-vault-suche.js`, `20-app.js`, `96-kommentare.js`, `80-pruefregeln.js`, `38-barrierefrei.js`, `67b-musteransicht.js`, `00-werte.css` (1-40) und die Stellen in `72`, `73`, `77`, `60-bilder`, `78-schwebe`, `44-import-word`, `58-werkzeugleiste`, `16b-schnellzugriff`, `17b-bereiche`, `02-ui`, `06b-story`.

**Nur über Grep gesehen:** alle übrigen CSS-Dateien (80 von 81: Animationen, `backdrop-filter`, `will-change`, `contain`, `@property`), `rest/20-geruest.html` (nur die `lw-glas`- und `data-brechung`-Zeilen), alle `setInterval`, `requestAnimationFrame`, `MutationObserver`, `ResizeObserver`, `scroll`, `mousemove`, `selectionchange`-Stellen im ganzen Quellbaum.

**Gar nicht gelesen:** `bauen.py`, `REIHENFOLGE.json`, `rest/00-kopf.html`, `rest/30-daten.html`, `rest/90-ende.html`, `40-export-pdf.js`, `42-export-pptx.js`, `45-export-word.js`, `44-import-word.js` (ausser einer Stelle), `46-import-pptx.js`, `48-import-html.js`, `06-modell.js`, `06c-kaskade.js`, `06d-migrationen.js`, `13-objekte.js`, `62-formen.js`, `65-schaubild.js`, `30-tabellen.js`, `98b-material.js`, `95-vorlesen.js`, `15-schau.js`, `84*`, `85-formeln.js`, `14-band.js` (ausser Grep), `68*`, `69*`, `79-lineal.js`, `54*`, die Präsentationsmodule (`71`, `73` ausser der Stelle, `75`, `76`), das Fremdlib-Verzeichnis (nicht Prüfgegenstand).

**Inhaltlich nicht geprüft:**
- Alles, was nur auf dem Mac der Nutzerin oder im Artefakt läuft: Vault, Claude-Hilfen, Datei-Ablage, Konto-Speicher, Beamer.
- Speicherbedarf (Heap) und Speicherlecks ausser PERF-19.
- Netzwerk: Übertragung der 11,46 MB (gzip 3,99 MB) im Artefakt.
- Export Word und PowerPoint, und PDF ausser dem Lernpfad-Weg.
- Die tatsächliche Wirkung der CSS-Regeln auf Chrome-Versionen der App.

## 7. Was ich für unklar halte

- Ob die Glas-Bewegung auf dem Mac der Nutzerin spürbar kostet (PERF-01 bis PERF-04). Der Container hat keine GPU.
- Ob Blink bei `--lx/--ly` auf einem Vorfahren wirklich den Stil aller Nachkommen neu rechnet (PERF-03).
- Wie lang `Hunspell_create` dauert (PERF-08). Der Wert `LW.sprache.ladezeitRechtschreibung` liegt vor, wurde aber nie ausgelesen.
- Wie gross die typischen Dokumente der Nutzerin sind (Seiten, Elemente, Rahmen). Das entscheidet über PERF-06, PERF-09, PERF-10, PERF-11.
- Wie lange der Import eines echten Dossiers dauert (PERF-13).
- Ob im Artefakt beim Start die Wartezeit auf `claude.use` oder die einmalige Datei-Übernahme (PERF-15) ins Gewicht fällt.
- Ob die Baseline-Werte ohne GPU und mit 4-facher Drosselung für Aussagen zur echten Bildrate taugen. Sie taugen nur für relative Vergleiche im selben Lauf.
