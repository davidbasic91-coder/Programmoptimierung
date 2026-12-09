<!-- Rohbericht des Subagenten #4b Paket 2 (Sonnet), unverändert. Befund des Subagenten, Nachprüfung durch A siehe docs/etappe-2-funde-a.md. 696 739 Tokens, 107 Aufrufe, 21 min 22 s. -->

# Sicherheitsprüfer #4b, Paket 2 von 4: Funde (Etappe 2)

Branch `claude/quirky-cannon-tbkewm`. Strikt nur lesend (Read, Grep, Glob). **Nichts ausgeführt, nichts gemessen.** Jede Aussage ist **gelesen** (im Code gesehen) oder **vermutet** (aus dem Code geschlossen, nicht ausgeführt).

Alle 28 Dateien des Pakets (10 028 Zeilen, alle unter `/home/user/Programmoptimierung/ziel/src/js/`) habe ich **vollständig** gelesen. Zur Herkunftsverfolgung las ich zusätzlich Auszüge aus anderen Dateien (Liste in Abschnitt 8). Vorwissen waren die Abschnitte 1 bis 3 von `docs/etappe-2-rohberichte/a-04-sicherheit-sonnet.md`. SEC-01 bis SEC-15 melde ich nicht doppelt. Wo ich ergänze, steht «Ergänzung zu».

## 1. Kurzfazit

- **11 Funde: 4 mittel (SEC-41 bis SEC-44), 7 niedrig (SEC-45 bis SEC-51).** Kein «kritisch», kein «hoch».
- **Keine ausnutzbare XSS- oder Injection-Stelle im Paket gefunden.**
  - 0× `ui.el` mit `html:`.
  - 0× `innerHTML` oder `outerHTML` schreibend mit Dokumentwerten. Die einzige Schreibstelle (`41-bibliothek-plus.js:88`) geht in ein inertes `template`.
  - Stilwerte aus dem Dokument laufen immer über CSSOM-Eigenschaften (`02-ui.js:18`, `style.x = …`, `style.setProperty`). Das einzige `setAttribute('style', …)` mit berechnetem Wert (`47-direktformat.js:103`) bekommt geprüfte Werte.
  - 1× `new RegExp` mit Daten (`48-lp-import-arten.js:665`), direkt davor validiert.
  - 0 Netzstellen (`fetch`, `XMLHttpRequest`, `import(`, `postMessage`, `window.open`, `sendBeacon`, `WebSocket`, `eval`, `new Function`, `document.write`, `srcdoc`).
- **Wichtigster neuer Befund:** SEC-41. F5, «Vom Anfang» und «Ab dieser Folie» zeigen «Nur Lehrperson»-Inhalte (auch Lösungsseiten) der Klasse. Nur der Dialog «Vorführen …» filtert.
- **Vier Hänger durch präparierte Datei oder PDF:** SEC-42 (Regex beim Öffnen), SEC-43 und SEC-44 (PDF-Werkstatt), SEC-46 (Lernpfad-Import).
- **Korrektur zum Vorbericht:** a-04 Z. 72 sagt «keine Stelle für globale Verschmutzung». Das stimmt für `doc.vorlagen[id][feld] = …` nicht (SEC-49). Die Wirkung ist begrenzt.

| ID | Schwere | Kurz | Hauptdatei |
|---|---|---|---|
| SEC-41 | mittel | Vorführung per F5 zeigt «Nur Lehrperson» | `15-schau.js` |
| SEC-42 | mittel | quadratisches Regex beim automatischen Öffnen-Check | `38-barrierefrei.js` |
| SEC-43 | mittel | PDF-Werkstatt: Namensbaum ohne Besuchsliste | `43-pdfwerkstatt-kern.js` |
| SEC-44 | mittel | PDF-Werkstatt: Endlosschleife in Parent-Kette | `43-pdfwerkstatt-kern.js` |
| SEC-45 | niedrig | Bibliothek: `klasse`/`lernsituation` ungeprüft | `41-bibliothek-plus.js` |
| SEC-46 | niedrig | Lernpfad-Import: CSS-Regex quadratisch | `48-lp-import-arten.js` |
| SEC-47 | niedrig | Modus «Lernende»: ⌘K, Barrierefreiheit, Felder lesen Volldokument | `18`, `38`, `36` |
| SEC-48 | niedrig | «Kopie für neue Klasse» entfernt Schutz und Kennwort | `41-bibliothek-plus.js` |
| SEC-49 | niedrig | Prototyp-Verschmutzung über `vorlage: "__proto__"` | `14i`, `14c` |
| SEC-50 | niedrig | weitere Selektor-Verkettungen (Ergänzung zu SEC-06) | `30-tabellen.js`, `17d` |
| SEC-51 | niedrig | Prototyp-Namen als Ids/Schlüssel: `TypeError` | `36`, `30`, `00-kern` |

## 2. Befunde

### SEC-41 · Vorführung per F5, «Vom Anfang» und «Ab dieser Folie» zeigt «Nur Lehrperson»-Inhalte

- **Ort:** `ziel/src/js/15-schau.js:348-349` (Dokumentwahl), `:413-414` (Befehle), `:309` (F5), `:248-258` (Übersicht). Aufrufer ohne Fassung: `14c-band-daten.js:736-737`, `14f-band-praesentation.js:634-635`, `19b-statusleiste.js:39`, `20-app.js:431-432`, `77-aufnahme.js:186,310`.
- **Zitat:** `var doc = E.gezeigtesDoc() || d; if (opt.fassung === 'lern' && doc === d && LW.fassung && LW.fassung.hat(d)) doc = LW.fassung.filtere(d, 'lern');` · `ausfuehren: function (arg) { return S.start(Object.assign({ ab: 'anfang' }, arg || {})); }`
- **Schwere:** mittel
- **Stand:** **gelesen** (Codepfad). Anzeige im Browser nicht ausgeführt.
- **Beleg:**
  - Im Modus «Bearbeiten» ist `E.gezeigtesDoc()` das ganze Dokument (`10-editor.js:249`). Gefiltert wird nur, wenn `opt.fassung === 'lern'` übergeben wird.
  - F5, die Bandknöpfe, der Statusleisten-Knopf und das Mac-Menü übergeben keine Fassung. Nur der Dialog «Vorführen …» (`schau.zeigen`, `:425-452`) bietet die Wahl und steht auf «Nur, was Lernende sehen» (`:432`).
  - `75-zeichnen.js:346` und `71-referent.js:316` übergeben `'lern'`. `71-referent.js:305` und `77-aufnahme.js:186,310` übergeben es nicht.
  - `E.rendereSeite` blendet `fassung: 'lehr'` nicht aus, es setzt nur `data-fassung` (`10-editor.js:55,97,186`). CSS markiert das nur in `#lw-seiten` (`60-kern.css:94-99,127-128`). Für `#lw-schau` gibt es keine Regel. Lösungen in Kästen sind dagegen ausgeblendet (`70-notizen-plus.css:9`).
  - Eingebaut sind der Baustein «Lösung (nur Lehrperson)» (`57-bausteine.js:151`) und die Seitenvorlage «Lösung» mit `fassung: 'lehr'` (`69-seitenvorlagen-daten.js:61`).
- **Auslöseweg:** Die Lehrperson drückt im Modus «Bearbeiten» F5. Lösungsseiten, «Nur Lehrperson»-Rahmen, -Absätze und -Textstellen erscheinen beim Blättern und in der Übersicht (Taste G). Die Aufnahme (`77-aufnahme.js`) filmt dieselbe ungefilterte Vorführung.
- **Vorschlag:**
  - In `S.start` bei `LW.fassung.hat(d)` die Lernendenfassung als Vorgabe nehmen. Nur bei ausdrücklichem `fassung: 'alle'` alles zeigen.
  - Die gemerkte Wahl (`LW.ablage.gemerkt('schau')`) wie in `75-zeichnen.js:346` verwenden.
  - In der Leiste sichtbar machen, welche Fassung läuft.
  - **Entscheid des Auftraggebers nötig:** Ist «F5 zeigt alles» Absicht?
- **Prüfung danach:** Dokument mit Lösungsseite und «Nur Lehrperson»-Absatz. F5 und Taste G zeigen nichts davon. Der Dialog mit «Alles» zeigt es.
- **Gegenprüfung:** offen

### SEC-42 · Barrierefreiheitsprüfung: `linkNorm` ist bei langen Satzzeichenfolgen quadratisch und läuft nach dem Öffnen von selbst

- **Ort:** `ziel/src/js/38-barrierefrei.js:61` (Regex), `:246` (Aufruf), `:285` und `:293-299` (automatischer Lauf nach `doc-geladen` und `doc-geaendert`). Ebenso beim Export-Check (`B.hinweise`, `:278`).
- **Zitat:** `function linkNorm(t) { return t.toLowerCase().replace(/[.,:;!?›»«‹>…()"'„“”\s]+$/g, '').replace(…`
- **Schwere:** mittel
- **Stand:** Code **gelesen**. Laufzeit **vermutet** (bekanntes Muster «Zeichenklasse+ vor `$`», nicht ausgeführt, nicht gemessen).
- **Beleg:**
  - Das globale `[…]+$` wird an jeder Startstelle einer langen Satzzeichenfolge neu versucht und scheitert, wenn danach noch ein anderes Zeichen kommt. Das ergibt O(n²).
  - Der Linktext `lt` (`:244`) ist nicht begrenzt. `LW.saeubern` begrenzt keine Länge.
- **Auslöseweg:** Projektdatei (`34-fassungen.js:269-273` bereinigt `html`, begrenzt die Länge aber nicht) oder ein Import mit einem Link, dessen Text z. B. 300 000 Punkte und ein «x» enthält. 150 ms nach dem Öffnen (`:299`) läuft `B.pruefe`. Der Tab friert bei jedem Öffnen dieses Dokuments ein. Änderungen der letzten etwa 1,5 s (Autospeichern) gehen verloren.
- **Vorschlag:** `lt` vor `linkNorm` auf 100 Zeichen kürzen (die Liste `LINK_LEER` hat nur kurze Einträge). Alternativ das Regex durch eine Schleife ohne `$`-Rückverfolgung ersetzen.
- **Prüfung danach:** Dokument mit 300 000 Punkten und «x» im Linktext öffnen. Der Tab bleibt bedienbar.
- **Gegenprüfung:** offen

### SEC-43 · PDF-Werkstatt: Namensbaum wird ohne Besuchsliste durchsucht (Hang beim Öffnen einer präparierten PDF)

- **Ort:** `ziel/src/js/43-pdfwerkstatt-kern.js:94-101` (`suche`), `:88-103` (`benannt`), `:104-110` (`zielSeite`), `:112-129` (`lesezeichenLesen`), `:225-236` (`K.info`), `:164-174`.
- **Zitat:** `if (!k || tiefe > 12) return null; … if (kids) for (var j = 0; j < kids.size(); j++) { var r = suche(kids.lookup(j, L_.PDFDict), tiefe + 1); if (r) return r; }`
- **Schwere:** mittel
- **Stand:** Code **gelesen**. Wirkung **vermutet** (Rechnung, nicht ausgeführt).
- **Beleg:** Einzige Grenze ist Tiefe 12. Die Verzweigung ist unbegrenzt und es gibt keine Liste besuchter Knoten. Nennt `/Kids` eines Knotens sich selbst 10-mal, sind es 10¹² Aufrufe. Das `try/catch` (`:121`) fängt keine Endlosrechnung.
- **Auslöseweg:** Eine PDF hat Lesezeichen mit benanntem Ziel (`/Dest (x)`) und einen `/Names`→`/Dests`-Baum, dessen `/Kids` auf sich selbst zeigen. Beim Öffnen in der PDF-Werkstatt ruft `K.info` die Funktion `lesezeichenLesen` auf.
- **Vorschlag:** In `suche` eine Menge besuchter Refs und eine Obergrenze (z. B. 10 000 Knoten) führen. Bei Überschreitung `null` zurückgeben.
- **Prüfung danach:** Präparierte PDF mit selbstbezüglichem `/Kids` öffnen. Es erscheint ohne Verzögerung die Seite ohne Lesezeichenziel.
- **Gegenprüfung:** offen

### SEC-44 · PDF-Werkstatt, Zusammenfügen: Endlosschleife in der `/Parent`-Kette

- **Ort:** `ziel/src/js/43-pdfwerkstatt-kern.js:303-313`, Kern `:307-308`.
- **Zitat:** `var wurzel = d, wRef = an.get(j); while (wurzel.get(name('Parent'))) { wRef = wurzel.get(name('Parent')); wurzel = a.context.lookup(wRef, L_.PDFDict); }`
- **Schwere:** mittel
- **Stand:** Code **gelesen**. Wirkung **vermutet**. Ob `copyPages` Parent-Zyklen erhält, habe ich nicht geprüft (Fremdbibliothek).
- **Beleg:** Es gibt keine Zähler-, Mengen- oder Tiefengrenze. Ein Widget, dessen `/Parent` auf sich selbst oder im Kreis zeigt, hält die Schleife ewig an.
- **Auslöseweg:** «Zusammenfügen» mit einer präparierten zweiten PDF, die ein Widget mit zyklischem `/Parent` auf einer Seite hat. Der Tab hängt.
- **Vorschlag:** Schleife auf höchstens 32 Stufen begrenzen oder besuchte Refs merken. Bei Überschreitung das Widget überspringen.
- **Prüfung danach:** Zwei PDFs zusammenfügen, die zweite mit selbstbezüglichem `/Parent`. Die Werkstatt meldet einen Fehler oder überspringt das Feld.
- **Gegenprüfung:** offen

### SEC-45 · Bibliothek: ungeprüfte Kopfwerte `klasse` und `lernsituation` aus Dateien brechen die Liste ab

- **Ort:** `ziel/src/js/41-bibliothek-plus.js:212-218` (`gruppiere`), `:230-234` (`einzigartig`), `:288`. Quelle: `ziel/src/js/04-ablage.js:442-443`.
- **Zitat:** `if (!map[k]) { map[k] = []; namen.push(k); } map[k].push(e);` · `return r.sort(function (a, b) { return a.localeCompare(b, 'de'); });` · `if (doc.klasse) e.klasse = doc.klasse;`
- **Schwere:** niedrig
- **Stand:** Code **gelesen**. Wirkung **vermutet** (Sortierreihenfolge nicht geprüft).
- **Beleg:**
  - `pruefeProjekt` (`34-fassungen.js:264`) normalisiert nur `titel`. `klasse` und `lernsituation` bleiben beliebige JSON-Werte. `A.speichern` übernimmt sie unverändert ins Verzeichnis.
  - a) Der String `"__proto__"` gibt in `map` `Object.prototype` zurück (wahr). `.push` fehlt, es gibt einen `TypeError`, sobald nach Klasse oder Lernsituation gruppiert wird.
  - b) Eine Zahl oder ein Objekt hat kein `localeCompare`. Das wirft in `einzigartig` (`:233`) oder `:218`, wenn die Sortierung dieses Element als `a` bekommt.
  - `einzigartig` steht in `zeichneListe` **vor** Filterleiste und Karten (`:288`). Ein Wurf dort lässt die Bibliothek ohne Dokumentkarten stehen. Der Wert bleibt im Verzeichnis gespeichert.
- **Auslöseweg:** Eine Projektdatei mit `"klasse": 5` oder `"lernsituation": {"a":1}` importieren. Dazu muss die Bibliothek mindestens ein weiteres Dokument mit anderer Klasse enthalten.
- **Vorschlag:**
  - Beim Import und in `A.speichern` beide Felder auf einen String von höchstens 60 Zeichen normalisieren (`text60` existiert).
  - `map` und `seen` mit `Object.create(null)` anlegen.
  - `zeichneListe` in `try/catch` mit Rückfallansicht fassen.
- **Prüfung danach:** Projektdatei mit `klasse: 5` und `klasse: "__proto__"` importieren. Die Bibliothek zeigt alle Karten.
- **Gegenprüfung:** offen

### SEC-46 · Lernpfad-Import: CSS-Auswertung mit quadratischen Regex, ungecacht

- **Ort:** `ziel/src/js/48-lp-import-arten.js:445` (`styleCss`), `:448` (`cssRegelnNav`), `:486-519` (`cssWerte`), Aufruf `:526` aus `:617` (`PARSER.irb_agenda`). Mitbetroffen, ausserhalb meines Pakets: `48-lp-import.js:37` (`trim`) und `:157` (`leer`).
- **Zitat:** `re = /([^{}]+)\{([^{}]*)\}/g` · `.replace(/\/\*[\s\S]*?\*\//g, '')`
- **Schwere:** niedrig
- **Stand:** Code **gelesen**. Wirkung **vermutet**.
- **Beleg:**
  - Eine lange klammerlose Folge im `<style>` des fremden HTML-Dossiers wird an jeder Startstelle neu versucht, das ergibt O(n²). Dasselbe gilt für viele unbeendete `/*`.
  - `cssWerte` baut für jeden attributlosen `<span>` in `div.inpart` den CSS-Text über `wurzel.iter()` (alle Knoten) neu auf und rechnet das Regex erneut. `cssRegelnNav` dagegen cacht (`k.cssRegeln`).
  - Das ergibt O(Spans × (Knoten + CSS-Länge)).
  - `trim` in `48-lp-import.js:37` hat die Alternative `[\s…]+$`. Es trimmt jeden Text («a», 200 000 Leerzeichen, «b») quadratisch. Das ist **vermutet**; bitte vom Prüfer von `48-lp-import.js` gegenprüfen.
- **Auslöseweg:** «HTML-Dossier übernehmen» mit einer präparierten Datei: grosses klammerloses `<style>` plus eine Agenda mit `i > span` ohne Attribute. Der Tab friert beim Import ein. Der duldsame Modus ist laut Vorbericht (SEC-03) in der Oberfläche immer an.
- **Vorschlag:** CSS-Länge begrenzen (z. B. 500 KB ohne Datenbilder). `cssWerte` einmal pro Dokument rechnen und cachen. Regex durch eine Zeichenschleife über `{` und `}` ersetzen.
- **Gegenprüfung:** offen

### SEC-47 · Modus «Lernende»: ⌘K-Befehlsfeld, Barrierefreiheitsprüfung und Ausfüllfelder-Übersicht arbeiten auf dem Volldokument

- **Ort:** `ziel/src/js/18-befehlsfeld.js:119-126`; `ziel/src/js/38-barrierefrei.js:97-264` (`B.pruefe`), `:279-289` (laufende Hinweise), `:303-306` (Dialog); `ziel/src/js/36-felder.js:19-28`, `:183-207`, `:241-259`.
- **Zitat:** `var d = LW.zustand.doc; if (d) d.seiten.forEach(function (s, i) { … text = LW.textAus(b.html).trim() …` · `var doc = LW.zustand.doc, liste = B.pruefe(doc), dlg = null;`
- **Schwere:** niedrig
- **Stand:** **gelesen**. Die Anzeige der laufenden Hinweise für Lernende habe ich nicht geprüft.
- **Beleg:**
  - Mindestens sechs andere Module nehmen im Modus «Lernende» `E.gezeigtesDoc()`: `32-suchen.js:47`, `54-navigation.js:111`, `55-verweise.js:415`, `81-stilsuche.js:158`, `89-sprache-rechtschreibung.js:195`, `95-vorlesen.js:190`. Diese drei Stellen nicht.
  - ⌘K gilt in jedem Modus (`16-rahmen.js:662`). Der Knopf «Barrierefreiheit» (`19b-statusleiste.js:94-98`) ist im Modus «Lernende» sichtbar.
  - Das Befehlsfeld listet «Seite N: …» mit den ersten 50 Zeichen des ersten Absatzes jeder Seite und durchsucht den Text, auch bei «Nur Lehrperson»-Seiten.
  - Die Prüfung nennt Textstücke aus verborgenen Überschriften, Linktexten, Alternativtexten und Feldnamen.
- **Auslöseweg:** Das Gerät im Modus «Lernende» an Lernende geben. Dort ⌘K und «Lösung» tippen, oder auf «Barrierefreiheit» klicken.
- **Einordnung:** SEC-15 sagt, der Modus sei keine Zugriffskontrolle. Das Werkzeug hält die Trennung aber an den genannten Stellen ein. Diese drei fallen heraus.
- **Vorschlag:** In den drei Modulen `LW.zustand.modus === 'lernende' ? E.gezeigtesDoc() : LW.zustand.doc` nehmen, wie `32-suchen.js:47`.
- **Gegenprüfung:** offen

### SEC-48 · «Kopie für neue Klasse» entfernt Dokumentschutz und Kennwort ohne Abfrage

- **Ort:** `ziel/src/js/41-bibliothek-plus.js:98`, `:177` (Menüeintrag), `:351` (Befehl), Dialogtext `:118`.
- **Zitat:** `delete doc.schutz; delete doc.kommentare;` · `LW.befehl('dokument.klassenkopie', { titel: 'Kopie für neue Klasse …', auchGeschuetzt: true, aktiv: aktivOffen, …`
- **Schwere:** niedrig
- **Stand:** **gelesen**.
- **Beleg:**
  - Die Kopie enthält den ganzen Inhalt (Notizen und Lösungen bleiben ausdrücklich) ohne `schutz`, auch ohne den Kennwort-Hash.
  - Der Menüeintrag ist nur über `grundAendern()` (Modus) gesperrt.
  - `setzeFeld` desselben Moduls lehnt geschützte, nicht geöffnete Dokumente ab (`:137`, «hebe zuerst den Schutz auf»).
  - Die Kopie umgeht also den Schutz ohne Kennwort. Das ist dokumentiert («Die Kopie ist frei»), aber nicht als Umgehung erkennbar.
- **Auslöseweg:** Jede Person am Gerät im Modus «Bearbeiten». SEC-15 gilt: Der Schutz ist ohnehin keine Zugriffskontrolle.
- **Vorschlag:** Bei vorhandenem Schutz mit Kennwort zuerst die Kennwortabfrage zeigen oder den Schutz übernehmen. **Entscheid des Auftraggebers.**
- **Gegenprüfung:** offen

### SEC-49 · Prototyp-Verschmutzung über `block.vorlage = "__proto__"` (Ergänzung zu a-04 Z. 72)

- **Ort:** Schreibstellen `ziel/src/js/14i-band-befehle.js:175-176,187` und `ziel/src/js/14c-band-daten.js:260-263` (Nebenpfad). Gleiches Muster ausserhalb meines Pakets: `12-text.js:340` (Schrift, Grösse, Farbe, Zeilenabstand) und `79-lineal.js:47,70-73` (Einzug). Quellen der ungeprüften Id: `34-fassungen.js:269-273`, `12-text.js:263-266,302`.
- **Zitat:** `var ok = LW.aendern(titel, function (doc) { doc.vorlagen[id][arg.feld] = w; }, …` · `if (akt && d.vorlagen[akt]) zielGemerkt = akt;`
- **Schwere:** niedrig
- **Stand:** Pfad **gelesen**. Wirkung **vermutet** (nicht ausgeführt).
- **Beleg:**
  - `pruefeProjekt` bereinigt von einem Absatz nur `html`. `vorlage` bleibt, wie sie ist.
  - Ist die Datei so gebaut, dass sie keinen eigenen Schlüssel `__proto__` in `vorlagen` hat, ist `d.vorlagen["__proto__"]` `Object.prototype` und damit «wahr». `LW.zielVorlage()` (`12-text.js:302`) liefert `"__proto__"`.
  - Die Schreibstellen prüfen mit `!d.vorlagen[id]` und schreiben dann `Object.prototype.davor` (oder `danach`, `einzugLinks`, `einzugRechts`, `schrift`, `groesse`, `farbe`, `zeilenhoehe`).
  - Werte sind eng begrenzt (Zahl, Hex, Listenschrift). Feld und Wert wählt die bedienende Person, nicht die Datei. Es entsteht kein Skript-Pfad.
  - Danach sehen alle Objekte diese Felder. `for…in`-Schleifen (z. B. `00-kern.js:516-517`) laufen über sie. Die Folgen dieser Verschmutzung habe ich nicht verfolgt.
- **Auslöseweg:** Projektdatei mit `{"typ":"absatz","vorlage":"__proto__","html":"x"}`. Der Cursor steht im Absatz. Dann Band-Feld «Abstand davor» (oder Schrift, Grösse, Farbe) bedienen. Die Verschmutzung gilt bis zum Neuladen und wird nicht gespeichert.
- **Vorschlag:**
  - `Object.prototype.hasOwnProperty.call(d.vorlagen, id)` statt `d.vorlagen[id]`.
  - Beim Import `vorlage` auf `/^[\w-]{1,60}$/` prüfen und auf vorhandene Schlüssel beschränken.
  - `doc.vorlagen` ohne Prototyp führen (`Object.create(null)`). `idOk` und `eigenes` aus `06-modell.js:63,347` gibt es schon.
- **Prüfung danach:** Projektdatei mit `vorlage: "__proto__"` öffnen und Abstand ändern. `({}).davor` bleibt `undefined`.
- **Gegenprüfung:** offen

### SEC-50 · Weitere Selektor-Verkettungen mit Ids aus Dateien (Ergänzung zu SEC-06)

- **Ort:** `ziel/src/js/17d-bereich-auswahl.js:87`; `ziel/src/js/30-tabellen.js:319,320,508,551,627`. Nur Konstanten in `15-schau.js:47,424`.
- **Zitat:** `document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + r.id + '"]')` · `sEl.querySelector('table[data-block="' + b.id + '"]')`
- **Schwere:** niedrig
- **Stand:** **gelesen**. Wirkung **vermutet**.
- **Beleg:** Rahmen- und Block-Ids aus Projektdateien werden nur auf `typeof … === 'string'` geprüft (`34-fassungen.js:267,270`).
  - Eine Id mit `"` oder `]` wirft einen `SyntaxError`.
  - Eine Id wie `x"], [data-block="y` trifft ein anderes Element.
  - `30-tabellen.js:508` (`dekoriere`) ist durch `try/catch` (`:536`) gedeckt: die Tabellen der Seite bleiben ohne Stil. `:319,320,551,627` laufen über `LW.fuehreAus` und enden in einer Fehlermeldung. `17d:87` wirft im Klick-Handler (nur Konsole).
  - Die Folge ist Funktionsausfall, kein Skript.
- **Auslöseweg:** fremde Projektdatei mit präparierter Id, dann «Tabelle teilen», «Tabellenstil», Klick im Auswahlbereich.
- **Vorschlag:** Wie SEC-06: Ids beim Projektimport auf `/^[\w-]{1,64}$/` prüfen. In den Selektoren `CSS.escape` verwenden. Eine Fundstellenliste habe ich oben.
- **Gegenprüfung:** offen

### SEC-51 · Ids und Schlüssel mit Namen aus `Object.prototype` führen zu `TypeError` (Funktionsausfall)

- **Ort:** `ziel/src/js/00-kern.js:275-279,291-296` (`LW.block`). Aufrufer aus meinem Paket: `30-tabellen.js:389` (`LW.block(b.kopfVon)`). Daneben `36-felder.js:250` und `38-barrierefrei.js:150`.
- **Zitat:** `if (!o || d.seiten[o.si] !== o.seite || o.seite.rahmen[o.ri] !== o.rahmen) return false;` · `(namen[f.block.name] = namen[f.block.name] || []).push(f);`
- **Schwere:** niedrig
- **Stand:** **gelesen**. Wirkung **vermutet**.
- **Beleg:**
  - a) `blockOrt.karte` ist ein normales Objekt. Für `id` = `__proto__`, `constructor`, `toString` u. ä. ist `o` ein Prototyp-Eintrag. `o.seite` ist `undefined`, der Zugriff `o.seite.rahmen` wirft. `LW.block` gibt dort nicht `null` zurück. Ids kommen aus Dateien (`34-fassungen.js:270`). Die Wirkung ist ein Funktionsausfall (Band-Kontext `14e:57-58`, Tabellenkopf-Nachführung `30-tabellen.js:389`). Aufrufe in `setTimeout` (`14d:779-788`) enden ungefangen.
  - b) `36-felder.js:250`: Ein Feld mit `name: "__proto__"` oder `constructor` lässt `hinweise()` (in `setTimeout`) mit `push is not a function` abbrechen. Die Hinweise zu Ausfüllfeldern fehlen dann.
  - c) `38-barrierefrei.js:150`: Ein Folientitel «constructor» oder «toString» meldet sich fälschlich als doppelt (kosmetisch). Ähnlich `30-tabellen.js:456,525` (`AMPEL[z.ampel]`, Text «undefined undefined»).
- **Auslöseweg:** Projektdatei mit Block-Id `__proto__`, Tabelle mit `kopfVon: "__proto__"`, Feld mit `name: "constructor"`.
- **Vorschlag:** `LW.block`: `Object.create(null)` für `karte` oder `hasOwnProperty`. Dieselbe Regel für `namen`, `titelSeen`, `AMPEL`. Gemeinsame Prüfung beim Import (`idOk`, vgl. SEC-49).
- **Gegenprüfung:** offen

## 3. Rechte und Schutz: Gesamtbild (ohne weiteren Befund)

- Zentral gilt `LW.aendern` (`00-kern.js:489-491`): Modus «Bearbeiten» nötig, `doc.schutz` blockt. `LW.befehlAktiv` (`:669-684`) wertet Befehle bei Schutz wie im Modus «Lernende» aus.
- Alle Änderungen in meinem Paket gehen über `LW.aendern`, `O.aendere` oder `LW.aendereBloecke`. Die Befehle in `14i-band-befehle.js` und `47-direktformat.js` fragen `LW.gesperrt()` ab. `30-tabellen.js`, `36-felder.js`, `38-barrierefrei.js` und `21b-seitengestalt.js` prüfen Modus und `nurLesen` und verlassen sich auf `LW.aendern`.
- Die einzige Modelländerung ausserhalb von `LW.aendern` ist `kopfNachfuehren` (`30-tabellen.js:362-409`, dokumentiert). Sie läuft nur auf ein `doc-geaendert` und gleicht Kopfzeilen von Fortsetzungstabellen an.

## 4. Geprüfte Senken ohne Befund (Auswahl, mit Herkunft und Schutz)

| Stelle | Wert stammt aus | Schutz |
|---|---|---|
| `14-band.js:127` `style:{backgroundColor:e.farbe}` | Formatvorlage, Palette | CSSOM-Setter. `LW.farbe` (`06-modell.js:168-179`) liefert nur `#RRGGBB` |
| `14d-band-zeichner.js:253` `option value/text` | Schrift der Formatvorlage | Attribut und `textContent` |
| `14d-band-zeichner.js:692-695` | Textfarbe | Regex `#[0-9a-fA-F]{3,8}` |
| `14d-band-zeichner.js:737` Tooltip | `data-tipp` (Namen, Rückgängig-Titel) | `textContent` |
| `14f-band-katalog.js:65-82,179-182`, `17c:67-73` | Formatvorlagen, Designs | CSSOM-Setter. Farbe per Regex, Grösse geklemmt |
| `15-schau.js:57,72,153` | `doc.format.b/h` | CSSOM-Setter, Zahlen |
| `15-schau.js:233` | `data-link` aus Rahmen | `link-klick` → `55-verweise.js:211-243` prüft `https?:` und `mailto:` |
| `18-befehlsfeld.js:122` | Absatztext | `LW.textAus` (`template`, inert), Ausgabe als Textknoten |
| `21b-seitengestalt.js:25-29,36,50-53` | `doc.seitenfarbe`, `doc.wasserzeichen` | `LW.normWasserzeichen` (`06-modell.js:389-393`) bei jedem Lesen. Farbe strikt Hex |
| `30-tabellen.js:480-497` | Tabellen- und Zellenformat | CSSOM-Setter, `LW.farbe`, Zahlen |
| `38-barrierefrei.js` (alle Ausgaben) | Texte, Alt, Linktexte | nur `textContent`. `textVon` dient der Analyse |
| `41-bibliothek-plus.js:88` | Absatz-HTML | `template` (inert), Rückgabe entfernt nur Kommentar-Spans |
| `47-direktformat.js:97-103` | Befehlswerte, `rgbZuHex`, `SCHRIFTEN_DIREKT` | validiert. `LW.saeubern` schreibt die Spans beim Sync neu (`00-kern.js:163-169`) |
| `48-lp-import-arten.js:665` | `bimg.cls[1]` | `^bg\d+$` direkt davor (`:663`) |
| `14-band.js:336`, `14e:20`, `47:168` (`LW.glas.symbol`) | Literale | alle 12 Aufrufstellen im Quelltext sind Literale (Grep) |

Zur Datenherkunft aus fremden Lernpfad-HTML (`48-lp-import-arten.js`): Klassen sind überall auf feste Listen geprüft, Masse per `mm()` auf Zahlen, Bilder nur `data:image/…;base64`, Seitenziele über `seiteId` (`Object.create(null)`). Freie Strings (`alt`, `aria`, Texte) landen als Werte in `props`. Wie `59-lp-zeichner.js` sie zeichnet, habe ich nicht geprüft.

## 5. Dateien ohne Fund (ausdrücklich)

- **`14-band.js`:** Daten und Menühelfer. Eigene `<script type=application/json>`-Daten, Drehregler mit geklemmten Zahlen.
- **`14c-band-daten.js`:** reine Reiterbeschreibung. Die Schreibstelle `:263` ist nur Nebenpfad zu SEC-49.
- **`14d-band-zeichner.js`, `14e-band-kontext.js`, `14f-band-katalog.js`, `14f-band-praesentation.js`, `14g-band-ueberlauf.js`, `14h-band-tastenhinweise.js`:** Oberfläche. Alle Dokumentwerte laufen über `textContent` oder CSSOM-Setter.
- **`16b-schnellzugriff.js`:** nichts dokumentgebunden. Die gespeicherte Liste nimmt beliebige Befehls-IDs (nur lokale Einstellung).
- **`17b-bereiche.js`, `17c-bereich-formatvorlagen.js`, `17e-bereich-verlauf.js`:** nichts.
- **`19-zoomleiste.js`, `19b-statusleiste.js`, `19c-bereichssprung.js`:** nichts.
- **`21b-seitengestalt.js`:** nichts (siehe Abschnitt 4).
- **`33-zaehlen.js`:** nichts. Das Wort-Regex hat getrennte Segmente und ist linear.
- **`47-direktformat.js`:** nichts.

## 6. Abdeckung

Gesamt: 28 Dateien, 10 028 Zeilen, **alle ganz gelesen**. Datentabellen (nur Literale) habe ich schneller gelesen, weil keine Fremdwerte hineinfliessen: `14-band.js` L181-254 und L297-335, `14c` L276-756, `14e` L74-318, `14f-band-praesentation.js` L451-688, `18` L34-73.

Senken = Treffer des Grep-Musters (innerHTML, outerHTML, insertAdjacentHTML, `html:`, cssText, setProperty, `setAttribute('style'…)`, `style:`, `.style.x =`, `new RegExp`, `JSON.parse`, Selektor-Verkettung, `.src =`, `.href =`, `execCommand`, `localStorage`, `dataTransfer`). Jeder Treffer wurde einzeln eingeordnet. Von Hand erkannte Zusatzstellen stehen in Klammern.

| Datei | Zeilen | ganz gelesen | Senken | Ergebnis |
|---|---:|---|---:|---|
| `14-band.js` | 520 | ja | 2 | kein Fund |
| `14c-band-daten.js` | 833 | ja | 0 (+ Schreibstelle L263) | kein eigener Fund (Nebenpfad SEC-49) |
| `14d-band-zeichner.js` | 834 | ja | 4 | kein Fund |
| `14e-band-kontext.js` | 357 | ja | 0 (+ 1 Literal-Symbol) | kein Fund |
| `14f-band-katalog.js` | 250 | ja | 8 | kein Fund |
| `14f-band-praesentation.js` | 691 | ja | 3 | kein Fund |
| `14g-band-ueberlauf.js` | 307 | ja | 4 | kein Fund |
| `14h-band-tastenhinweise.js` | 158 | ja | 2 | kein Fund |
| `14i-band-befehle.js` | 204 | ja | 1 (+ Schreibstelle L187) | SEC-49 |
| `15-schau.js` | 456 | ja | 8 | SEC-41 |
| `16b-schnellzugriff.js` | 242 | ja | 0 (+ gespeicherte Befehlsliste) | kein Fund |
| `17b-bereiche.js` | 358 | ja | 6 | kein Fund |
| `17c-bereich-formatvorlagen.js` | 224 | ja | 2 | kein Fund |
| `17d-bereich-auswahl.js` | 430 | ja | 5 | SEC-50 (Z. 87) |
| `17e-bereich-verlauf.js` | 103 | ja | 0 | kein Fund |
| `18-befehlsfeld.js` | 220 | ja | 0 (+ `<style>`-Literal, `LW.textAus`) | SEC-47 |
| `19-zoomleiste.js` | 116 | ja | 2 | kein Fund |
| `19b-statusleiste.js` | 227 | ja | 1 | kein Fund |
| `19c-bereichssprung.js` | 129 | ja | 1 | kein Fund |
| `21b-seitengestalt.js` | 146 | ja | 9 | kein Fund |
| `30-tabellen.js` | 710 | ja | 10 | SEC-50, SEC-51 |
| `33-zaehlen.js` | 157 | ja | 0 (+ 1 Regex) | kein Fund |
| `36-felder.js` | 270 | ja | 0 (+ Objektschlüssel L250) | SEC-47, SEC-51 |
| `38-barrierefrei.js` | 415 | ja | 1 (+ 6 Regex) | SEC-42, SEC-47 |
| `41-bibliothek-plus.js` | 370 | ja | 2 | SEC-45, SEC-48 |
| `43-pdfwerkstatt-kern.js` | 387 | ja | 0 (+ Graphläufe) | SEC-43, SEC-44 |
| `47-direktformat.js` | 169 | ja | 2 | kein Fund |
| `48-lp-import-arten.js` | 745 | ja | 3 | SEC-46 |

Summe der Grep-Treffer: 76. HTML-Schreibstellen mit Dokumentwerten im Paket: **0**.

## 7. Was mir ausserdem aufgefallen ist

- `21b-seitengestalt.js:69-76`: `nurDokument()` prüft weder `LW.gesperrt()` noch `nurLesen`. Folgenlos: `LW.aendern` blockt `schutz`, Speichern von `nurLesen`-Dokumenten ist gesperrt (`04-ablage.js:406`).
- `14d-band-zeichner.js:253`: `SCHRIFT_TEXT[n] || n` mit Schriftname `constructor` zeigt den Funktionsquelltext als Optionstext (kosmetisch).
- `17d-bereich-auswahl.js:346`: Ziehen legt die Rahmen-Id als `text/plain` in die Ziehdaten. Ablegen ausserhalb des Programms gibt nur die interne Id weiter (harmlos).
- `30-tabellen.js:362-409` (**vermutet**): Die Kopf-Nachführung schreibt das Modell auch dann, wenn ein `doc-geaendert` ohne `LW.aendern` fällt (z. B. Rückgängig im Schutz «nur Felder»). Wirkung: Kopfzeile der Fortsetzungstabelle wird dem Original angeglichen.
- `36-felder.js`: Feldnamen aus Dateien werden nur im Dialog geprüft. Der Weg in `export.pdf-formular` (pdf-lib `createTextField`) bleibt ungeprüft, da ausserhalb des Pakets.
- `43-pdfwerkstatt-kern.js`: Info und XMP der Original-PDF bleiben beim Speichern erhalten. Nur Titel und Autor sind änderbar. Idee: in der Oberfläche darauf hinweisen.
- Idee: Die Hilfen `idOk` und `eigenes` (`06-modell.js:63,347`) gibt es. Sie auf `id`, `vorlage`, `kopfVon`, `klasse`, `lernsituation`, `fassung`, `name` beim Projektimport anwenden (zu IDEE-05 des Vorberichts) würde SEC-45, -49, -50, -51 zusammen beheben.
- Idee: In der Vorführungsleiste anzeigen, welche Fassung läuft («Lernendenfassung» oder «Alles»).

## 8. Was ich nicht geprüft habe

- **Ausführung:** Ich habe nichts gestartet und nichts gemessen. Alle Hang- und Laufzeitaussagen (SEC-42, -43, -44, -46) sind vermutet.
- **Ausserhalb des Pakets nur Auszüge gelesen** (für die Herkunft):
  - `00-kern.js` (L1-150, L150-330, L480-609, L655-808)
  - `02-ui.js` (ganz)
  - `06-modell.js` (L168-179, L300-489)
  - `07-dossier.js` (L340-435)
  - `10-editor.js` (L50-106, L176-205, L238-253)
  - `12-text.js` (L175-383)
  - `13-objekte.js` (L455-495)
  - `34-fassungen.js` (L215-295)
  - `04-ablage.js` (L425-455)
  - `55-verweise.js` (L200-250)
  - `79-lineal.js` (L38-75)
  - `03-glas.js` (L55-63)
  - `48-lp-import.js` (L196-266, L370-510)
  - `16-rahmen.js`, `17-panel.js`, `43-pdfwerkstatt.js`, `43-pdfwerkstatt-renderer.js`, CSS-Dateien: nur Grep
  - `77-aufnahme.js`, `71-referent.js`, `75-zeichnen.js`, `20-app.js`: nur die Aufrufstellen von `S.start` per Grep
- **Nicht gelesen:**
  - `59-lp-zeichner.js` und `59-lernpfad.js`: wie `props`-Werte (`aria`, `alt`, `variante`, SVG-Assets) gezeichnet werden
  - `40-export-pdf.js` und `45-export-word.js`: wie `block.name`, `doc.wasserzeichen`, `klasse` in Exporte gelangen
  - `13i-objektformate.js` (`LW.zellFormat`, `abw`): dort könnten Werte normalisiert werden
- **Fremdcode:** `lib/pdf-lib.min.js` (nicht Prüfgegenstand). Das Verhalten von `PDFDocument.load` und `copyPages` bei zyklischen Strukturen habe ich nicht geprüft.

## 9. Was ich für unklar halte

1. Ob F5 mit allem Absicht ist (SEC-41). Im Code steht kein Kommentar. Der Dialog-Standard «Nur, was Lernende sehen» spricht für die Absicht, die Fassungen zu trennen. **Rückfrage an den Auftraggeber.**
2. Ob V8 die Regex in SEC-42 und SEC-46 wirklich quadratisch ausführt und ab welcher Länge der Tab sichtbar hängt (nicht gemessen).
3. Ob `copyPages` (pdf-lib) Parent-Zyklen erhält (SEC-44) und ob `PDFDocument.load` solche Dateien schon vorher abweist.
4. SEC-45: Ob der Wurf bei einer Nicht-String-Klasse sicher eintritt. Er hängt von der Sortierreihenfolge ab.
5. SEC-47: Ob die laufenden Hinweise im Modus «Lernende» für die Lernenden sichtbar sind. Ich habe nur belegt, dass die Daten aus dem Volldokument kommen.
6. SEC-49: Welche weiteren Abläufe nach einer Verschmutzung von `Object.prototype` (`for…in` im Kern) anders laufen. Nicht verfolgt.
7. Der Vorbericht stützt sich beim DOM-Clobbering auf das Verbot von `lw-…`-Ids im Lernpfad-Bereiniger. Mein Paket sucht etwa 30 feste `lw-…`-Ids per `getElementById` (u. a. `lw-menues`, `lw-dialoge`, `lw-tipp`). Ich habe die Sperre nicht selbst nachgeprüft.
